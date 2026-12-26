# Makieta Prenzlau, krok 1c: kominy, lukarny i nadbudówki znalezione w pomiarze powierzchni co 0,2 m (bdom02.npy z urzad.py).
# To, co wystaje ponad połać z LoD2, dostaje prawdziwe miejsce, rozmiar i wysokość. python nadstawki.py <katalog roboczy>; dopisuje do brył w plan.json pola „kom”, „luk” i „nad”.
import sys, json, math, numpy as np
from scipy.ndimage import label, binary_erosion, binary_opening, median_filter, find_objects
D = sys.argv[1]; plan = json.load(open(f'{D}/plan.json')); G = np.load(f'{D}/bdom02.npy', mmap_mode='r'); R, SX, SZ = 5, 1000, 1580; st = dict(kom=0, luk=0, nad=0)
for b in plan['bryly']:
    b['kom'], b['luk'], b['nad'] = [], [], []
    if b['pole'] < 40 or b['top'] - b['g1'] < 3.2: continue
    T = [(np.array(d['t'], float), d['k']) for d in b['dach'] if d['k'] != 2]; X = np.concatenate([t for t, _ in T]); i0, i1, j0, j1 = [int(math.floor(v)) for v in ((X[:, 0].min() + SX/2) * R - 1, (X[:, 0].max() + SX/2) * R + 2, (X[:, 2].min() + SZ/2) * R - 1, (X[:, 2].max() + SZ/2) * R + 2)]
    if i0 < 0 or j0 < 0 or i1 > G.shape[1] or j1 > G.shape[0]: continue
    z, x = np.mgrid[j0:j1, i0:i1]; x = (x + .5) / R - SX/2; z = (z + .5) / R - SZ/2; Y = np.full(x.shape, -99.); NR = np.full(x.shape, -1); GR = {}
    for (A, B, C), k in T:
        e = (B[0]-A[0]) * (C[2]-A[2]) - (C[0]-A[0]) * (B[2]-A[2])
        if abs(e) < 1e-4: continue
        u = ((x-A[0]) * (C[2]-A[2]) - (C[0]-A[0]) * (z-A[2])) / e; v = ((B[0]-A[0]) * (z-A[2]) - (x-A[0]) * (B[2]-A[2])) / e; m = (u >= -.01) & (v >= -.01) & (u + v <= 1.01); y = A[1] + u * (B[1]-A[1]) + v * (C[1]-A[1]); n = np.cross(B - A, C - A); n = n / max(np.linalg.norm(n), 1e-9); n = n if n[1] > 0 else -n
        kl = tuple(np.round(n, 1)) + (round(float(n @ A) * 2),); g = GR.setdefault(kl, (len(GR), n)); w = m & (y > Y); Y[w] = y[w]; NR[w] = g[0]
    maska = Y > -50; P = np.asarray(G[j0:j1, i0:i1]) / 100.; r = P - Y; NN = {i: n for i, n in GR.values()}
    if maska.sum() < 400: continue
    for i in NN:      # każda połać względem własnej mediany: LoD2 bywa o kilkanaście cm za nisko albo za wysoko
        q = (NR == i) & maska
        if q.sum() > 60: r[q] -= np.clip(np.median(r[q]), -.8, .8)
    w = binary_erosion(maska, iterations=3); wys = np.where(w, median_filter(np.where(maska, r, 0), 3), 0); LB, n = label(wys > .34)
    for nr, ok in enumerate(find_objects(LB), 1):
        q = LB[ok] == nr; A = q.sum() / R**2
        if A < .16 or A > 70: continue
        qx, qz, qr, qp, qn = x[ok][q], z[ok][q], wys[ok][q], P[ok][q], NR[ok][q]; h = float(np.percentile(qr, 92)); gl = int(np.bincount(qn[qn >= 0]).argmax()) if (qn >= 0).any() else -1
        if gl < 0 or h > 4.5: continue
        N = NN[gl]; s = math.hypot(N[0], N[2]); waga = np.maximum(qr, .01); cx, cz = float((qx * waga).sum() / waga.sum()), float((qz * waga).sum() / waga.sum())
        if s > .25 and A >= 2.6:      # lukarna: prostokąt ustawiony wzdłuż okapu
            d = np.array([N[0], N[2]]) / s; t = np.array([-d[1], d[0]]); tan = s / N[1]; a = qx * t[0] + qz * t[1]; c = qx * d[0] + qz * d[1]; a0, a1, c0, c1 = [float(v) for v in (*np.percentile(a, [4, 96]), *np.percentile(c, [3, 97]))]; sz, gd = a1 - a0 + .25, c1 - c0 + .2
            if sz > 1.1 and gd > .9 and A / (sz * gd) > .55 and h > .55 and sz < 22:
                ym = lambda c_, a_=(a0 + a1) / 2: float(np.median(Y[ok][q] + tan * (c - c_)))      # wysokość połaci w odległości c_ wzdłuż spadku
                yf = ym(c1); prz = c > c1 - max(.8, gd * .45); yt = float(np.percentile(qp[prz], 70)); yt = min(max(yt, yf + .9), yf + 2.6)
                f = lambda a_, c_: [round(float(t[0] * a_ + d[0] * c_), 2), round(float(t[1] * a_ + d[1] * c_), 2)]
                b['luk'].append(dict(l=f(a0 - .1, c1 + .1), p=f(a1 + .1, c1 + .1), d=[round(float(v), 3) for v in d], yf=round(yf - .1 * tan, 2), yt=round(yt, 2), tan=round(tan, 3), sz=round(sz, 2))); st['luk'] += 1; continue
        if A < 4.2 and h > .42:
            mx, mz = np.ptp(qx) + .2, np.ptp(qz) + .2
            if max(mx, mz) > 3.4: continue
            y0 = float(np.median(Y[ok][q])); kat = b['k']; C_, S_ = math.cos(kat), math.sin(kat); a, c = (qx - cx) * C_ + (qz - cz) * S_, -(qx - cx) * S_ + (qz - cz) * C_; dl, sz = np.percentile(a, 95) - np.percentile(a, 5), np.percentile(c, 95) - np.percentile(c, 5)
            b['kom'].append([round(cx, 2), round(cz, 2), round(y0, 2), round(float(np.clip(h * 1.25, .7, 2.4)), 2), round(float(np.clip(dl * .55, .4, 1.5)), 2), round(float(np.clip(sz * .55, .4, 1.1)), 2)]); st['kom'] += 1; continue
        if s <= .25 and A >= 4.2 and h > .5:      # nadbudówka na płaskim dachu
            kat = b['k']; C_, S_ = math.cos(kat), math.sin(kat); a, c = qx * C_ + qz * S_, -qx * S_ + qz * C_; a0, a1, c0, c1 = *np.percentile(a, [3, 97]), *np.percentile(c, [3, 97])
            if A / max((a1 - a0 + .2) * (c1 - c0 + .2), .1) < .6: continue
            u, v = (a0 + a1) / 2, (c0 + c1) / 2; b['nad'].append([round(float(u * C_ - v * S_), 2), round(float(u * S_ + v * C_), 2), round(float(np.median(Y[ok][q])), 2), round(float(np.median(qr[qr > .5 * h])), 2), round(float(a1 - a0 + .2), 2), round(float(c1 - c0 + .2), 2)]); st['nad'] += 1
json.dump(plan, open(f'{D}/plan.json', 'w')); print('kominy, lukarny, nadbudówki', st, 'budynków z kominem', sum(bool(b['kom']) for b in plan['bryly']), 'z', len(plan['bryly']))
