# Makieta Prenzlau, krok 1b: ściany i dachy z brył LoD2 (GeoBasis-DE/LGB). python dachy.py <katalog roboczy>; dopisuje do plan.json pole „bryly”.
# Każda bryła: kawałki ścian (z oknami, ślepe, szczytowe), trójkąty połaci z okapem, listwy okapu i attyki, kolor dachu ze zdjęcia lotniczego.
import sys, json, math, numpy as np, shapely
from PIL import Image, ImageDraw; from shapely.geometry import Polygon, LineString, Point, box; from shapely.strtree import STRtree
D = sys.argv[1]; L = json.load(open(f'{D}/lod2.json')); plan = json.load(open(f'{D}/plan.json')); u_ = np.load(f'{D}/urzad.npz'); C, V, NN = u_['C'].astype(np.float32), u_['V'], u_['N']; TH = np.array(plan['H']); KR = 1000 / (TH.shape[1] - 1)
def wys(x, z):
    u, v = min(max((x + 500) / KR, 0), TH.shape[1] - 1.0001), min(max((z + 790) / KR, 0), TH.shape[0] - 1.0001); i, j = int(u), int(v); a, b = u - i, v - j
    return TH[j, i] + a * (TH[j, i+1] - TH[j, i]) + b * (TH[j+1, i+1] - TH[j, i+1]) if a >= b else TH[j, i] + b * (TH[j+1, i] - TH[j, i]) + a * (TH[j+1, i+1] - TH[j+1, i])
pol = lambda g, m=.02: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > m]
r2 = lambda P, n=2: [[round(float(x), n) for x in p] for p in P]
OB = [shapely.union_all([Polygon([(q[0], q[2]) for q in r]).buffer(0) for r in b['ob'] if len(r) > 2]) for b in L]
MA = [np.mean([q[1] for r in b['dach'] for q in r]) for b in L]
ZAB = {'Marienkirche', 'Mitteltorturm', 'Blindower Torturm', 'Hexenturm', 'Pulverturm', 'Seilerturm', 'Steintorturm', 'St. Nikolaikirche', 'St. Jacobi', 'Dreifaltigkeitskirche', 'Heiliggeist-Kapelle', 'ehemalige Nikolai-Kirche', 'St. Sabinen'}
zab = shapely.union_all([Polygon(b['ob'][0]).buffer(1.2) for b in plan['budynki'] if b['n'] in ZAB]); osm = plan['osm']; OG = [Polygon(o['ob']).buffer(0) for o in osm]; OT = STRtree(OG)
bierz = [i for i, g in enumerate(OB) if g.area > 4 and g.intersection(zab).area < .45 * g.area]; T = STRtree([OB[i] for i in bierz])
def trojkaty(p): return [np.array(t.exterior.coords)[:3] for t in shapely.constrained_delaunay_triangles(p).geoms]
def odsun(R, d):      # przesuwa krawędzie pierścienia (przeciwnie do zegara) na zewnątrz
    n = len(R); W = []
    for i in range(n):
        a, b, c = R[i-1], R[i], R[(i+1) % n]; e, f = b - a, c - b; l1, l2 = np.hypot(*e), np.hypot(*f); n1, n2 = np.array([e[1], -e[0]]) / l1, np.array([f[1], -f[0]]) / l2; d1, d2 = d[i-1], d[i]; X = n1[0] * n2[1] - n1[1] * n2[0]
        if abs(X) < .2: W.append(b + (n1 + n2) / 2 * max(d1, d2) if max(d1, d2) and abs(d1 - d2) < .01 else b)
        else:
            q = np.array([(d1 * n2[1] - d2 * n1[1]) / X, (n1[0] * d2 - n2[0] * d1) / X]); m = np.hypot(*q); W.append(b + q * min(1, 1.6 / max(m, 1e-6)))
    return np.array(W)
def kolor(g):
    x0, z0, x1, z1 = g.bounds; i0, i1, j0, j1 = [int(t) for t in ((x0+500)*2, (x1+500)*2 + 1, (z0+790)*2, (z1+790)*2 + 1)]; i0, j0 = max(0, i0), max(0, j0); i1, j1 = min(C.shape[1], max(i0 + 1, i1)), min(C.shape[0], max(j0 + 1, j1)); g = g.buffer(-.6) if g.buffer(-.6).area > 2 else g; im = Image.new('1', (max(1, i1-i0), max(1, j1-j0))); dr = ImageDraw.Draw(im)
    for p in pol(g): dr.polygon([((x+500)*2 - i0, (z+790)*2 - j0) for x, z in p.exterior.coords], fill=1)
    m = np.asarray(im); K = C[j0:j1, i0:i1]; m = m[:K.shape[0], :K.shape[1]]; q = K[m]; v = V[j0:j1, i0:i1][m]
    if len(q) > 6 and (v < 22).sum() > 4: q = q[v < 22]
    if not len(q): return None
    l = q.mean(1); return np.median(q[l >= np.percentile(l, 40)], 0)
W = []; st = {}
for nr, i in enumerate(bierz):
    b, ob = L[i], OB[i]; ob = max(pol(ob), key=lambda p: p.area); gz = b['ob'][0][0][1]; sas = [bierz[k] for k in T.query(ob.buffer(.6), 'intersects') if bierz[k] != i]
    # --- połacie: łączenie współpłaszczyznowych trójkątów
    GR = []; pw = lambda r: np.linalg.norm(sum(np.cross(np.subtract(r[k], r[0]), np.subtract(r[k+1], r[0])) for k in range(1, len(r) - 1))) if len(r) > 2 else 0
    for r in sorted(b['dach'], key=pw, reverse=True):      # od największych; zwichrowane połacie urząd podaje jako trójkąty, stąd luźniejszy próg dla nich
        a = np.array(r)
        if len(a) < 3: continue
        c = a.mean(0); n = np.zeros(3)
        for k in range(len(a)): p, q = a[k], a[(k+1) % len(a)]; n += np.cross(p - c, q - c)
        s = np.linalg.norm(n)
        if s < .02: continue
        n = n / s * (1 if n[1] > 0 else -1)
        if n[1] < .08: continue
        p2 = Polygon(a[:, [0, 2]]).buffer(0)
        for g in GR:
            if n @ g[0] > .9975 and abs((c - g[1]) @ g[0]) < (.45 if len(a) == 3 and n[1] < .97 else .30) and p2.distance(g[2][0]) < .05: g[2].append(p2); g[2][0] = g[2][0].union(p2); g[3] += list(a); break
        else: GR.append([n, c, [p2], list(a)])
    P = []; wsz = [shapely.union_all(g[2]) for g in GR]; drz = [g[0][1] > .97 and w.buffer(-.3).is_empty for g, w in zip(GR, wsz)]; pel = []      # drz: prawie płaskie drzazgi w szparach połaci
    for gi, (n, c, g, w_) in enumerate(GR):
        c = c + np.array([0, min(.4, max(0, max((q - c) @ n for q in w_) / n[1])), 0])      # połać lekko zwichrowana: płaszczyzna nad najwyższym punktem, żeby ściany nie wystawały
        u = shapely.union_all(g).buffer(.015, join_style=2).buffer(-.015, join_style=2)
        if n[1] < .97: u = u.union(u.buffer(.3, join_style=2).buffer(-.3, join_style=2).intersection(ob).difference(shapely.union_all([w for k, w in enumerate(wsz) if k != gi and not drz[k]]).buffer(.01))) if len(GR) > 1 else u      # wąskie szpary między zwichrowanymi trójkątami jednej połaci
        for p in pol(u.buffer(-.004).buffer(.004, join_style=2).simplify(.06), .3): P.append((n, c, p)); pel.append(drz[gi])
    P = [q for k, q in enumerate(P) if not (pel[k] and shapely.union_all([w[2] for e, w in enumerate(P) if not pel[e] and w[0][1] < .97]).intersection(q[2]).area > .7 * q[2].area)]
    if not P or max(q[1] for r in b['dach'] for q in r) - np.mean([wys(*q) for q in ob.exterior.coords]) < 1.6: continue
    caly = shapely.union_all([p for _, _, p in P]); obce = shapely.union_all([OB[k].buffer(.35, join_style=2) for k in sas]) if sas else Polygon(); dach, okapy, attyka, kpo = [], [], [], []; ymax = -1e9; kolP = []
    for n, c, p in P:
        h = lambda x, z: c[1] - (n[0] * (x - c[0]) + n[2] * (z - c[2])) / n[1]; plaski = n[1] > .993; R = np.array(shapely.geometry.polygon.orient(p, 1).exterior.coords)[:-1]; m = len(R); d = np.zeros(m); zew = np.zeros(m, bool); k = kolor(p); kolP.append((k, p.area, n[1]))
        for j in range(m):
            e = R[(j+1) % m] - R[j]; l = np.hypot(*e); q = (R[j] + R[(j+1) % m]) / 2 + np.array([e[1], -e[0]]) / l * .22; pt = Point(q); zew[j] = not caly.contains(pt) and not obce.contains(pt)
            if zew[j] and not plaski: sp = abs(h(*R[j]) - h(*R[(j+1) % m])) / l; d[j] = (.42 if sp < .12 else .22) if ob.area > 34 else .15
        ymax = max(ymax, max(h(*q) for q in R))
        if plaski and p.area > 90 and zew.any() and p.buffer(-1.7).area > .25 * p.area:
            q = pol(p.buffer(-.35, join_style=2)); w = shapely.union_all(q) if q else p
            for t in trojkaty(p.difference(w)) if q and p.difference(w).area > .1 and p.difference(w).geom_type == 'Polygon' else []: dach.append(dict(t=r2([(x, h(x, z), z) for x, z in t]), k=2))
            for w in q:
                for t in trojkaty(w): dach.append(dict(t=r2([(x, h(x, z) - .45, z) for x, z in t]), k=1))
                E = np.array(w.exterior.coords); attyka += [r2([(*a_, h(*a_)), (*b_, h(*b_))]) for a_, b_ in zip(E[:-1], E[1:])]
            continue
        Q = p
        if d.any():
            z = Polygon(odsun(R, d), [r.coords for r in p.interiors])
            if z.is_valid and z.area >= p.area * .98 and z.area < p.area * 2.5 + 8: Q = z; E = np.array(z.exterior.coords)[:-1]; okapy += [r2([(E[j][0], h(*E[j]), E[j][1]), (E[(j+1) % m][0], h(*E[(j+1) % m]), E[(j+1) % m][1])]) for j in range(m) if d[j] > 0]
        for t in trojkaty(Q): dach.append(dict(t=r2([(x, h(x, z), z) for x, z in t]), k=1 if plaski else 0, n=[round(float(q), 4) for q in n]))
    # --- kalenice i grzbiety: wspólne wypukłe krawędzie połaci (gąsiory)
    kal = []; SP = [q for q in P if q[0][1] < .985]; hh = lambda q, x, z: q[1][1] - (q[0][0] * (x - q[1][0]) + q[0][2] * (z - q[1][2])) / q[0][1]
    for e in range(len(SP)):
        for f in range(e):
            A, B = SP[e], SP[f]
            if A[2].distance(B[2]) > .3: continue
            s = A[2].exterior.intersection(B[2].buffer(.32)); X = np.array([q for w in getattr(s, 'geoms', [s]) if w.geom_type == 'LineString' for q in w.coords])
            if len(X) < 2: continue
            c0 = X.mean(0); _, _, vt = np.linalg.svd(X - c0, full_matrices=False); t = vt[0]; l = (X - c0) @ t; l0, l1 = l.min(), l.max()
            if l1 - l0 < 1.2: continue
            m = c0 + t * (l0 + l1) / 2; w = np.array([-t[1], t[0]]); w = w if A[2].distance(Point(m + w * .8)) < B[2].distance(Point(m + w * .8)) else -w; q = m + w * .8
            if hh(B, *q) - hh(A, *q) < .12: continue
            # linia przecięcia płaszczyzn, żeby gąsior leżał dokładnie na grzbiecie
            K = [];
            for a_ in (l0, l1):
                x = c0 + t * a_; g_ = lambda d: hh(A, *(x + w * d)) - hh(B, *(x + w * d)); d_ = g_(1.) - g_(0.); o = float(np.clip(-g_(0.) / d_, -.4, .4)) if abs(d_) > 1e-3 else 0; x = x + w * o; K.append((x[0], min(hh(A, *x), hh(B, *x)), x[1]))
            kal.append(dict(l=r2(K), w=[round(float(v), 3) for v in w], a=round(float(hh(A, *(m + w)) - hh(A, *m)), 3), b=round(float(hh(B, *(m - w)) - hh(B, *m)), 3)))
    # --- ściany: łączenie w płaszczyznach, podział na odcinki zasłonięte przez sąsiada, okna do wysokości okapu
    SG = []
    for r in b['sciany']:
        a = np.array(r)
        if len(a) < 3: continue
        q = a[:, [0, 2]]; dd = q[None] - q[:, None]; l = np.hypot(dd[..., 0], dd[..., 1]); j, k = np.unravel_index(l.argmax(), l.shape)
        if l[j, k] < .15: continue
        t = (q[k] - q[j]) / l[j, k]; t = t if (t[0] > 1e-6 or abs(t[0]) <= 1e-6 and t[1] > 0) else -t; nn = np.array([t[1], -t[0]]); s = Polygon([(p @ t, y) for p, y in zip(q, a[:, 1])]).buffer(0)
        for g in SG:
            if abs(t @ g[1]) > .02 or abs(q.mean(0) @ g[1] - g[2]) > .07: continue
            s2 = Polygon([(p @ g[0], y) for p, y in zip(q, a[:, 1])]).buffer(0)      # długość wzdłuż kierunku grupy, inaczej kawałki się rozjeżdżają
            if s2.distance(g[3]) < .06: s = s2; g[3] = shapely.union_all([g[3].buffer(.01, join_style=2), s.buffer(.01, join_style=2)]); break
        else: SG.append([t, nn, float(q.mean(0) @ nn), s])
    gs = [wys(*q) for q in ob.exterior.coords]; g0, g1 = min(gs), max(gs); g = (g0 + g1) / 2; dol = min(g0, gz) - .7; sciany = []
    for t, nn, off, s in SG:
        for p in pol(s.simplify(.04), .15):
            u0, y0, u1, y1 = p.bounds; f = lambda u: nn * off + t * u; m = f((u0 + u1) / 2); z = nn if not ob.contains(Point(m + nn * .12)) else -nn
            if y0 < gz + .5 and y0 > gz - 3: p = p.union(box(u0, dol, u1, y0 + .02).intersection(shapely.affinity.translate(box(u0, dol, u1, y0 + .02), 0, 0)))
            y0 = p.bounds[1]; ln = LineString([f(u0) + z * .3, f(u1) + z * .3]); zas = [k for k in sas if OB[k].buffer(.3).intersection(ln).length > .4]; ciecia = [(u0, u1, False)]
            if zas:
                c = shapely.union_all([OB[k].buffer(.3) for k in zas if MA[k] > MA[i] - 3.2]).intersection(ln); I = sorted((min(a_), max(a_)) for a_ in ([(q[0] * t[0] + q[1] * t[1]) for q in w.coords] for w in getattr(c, 'geoms', [c]) if w.geom_type == 'LineString' and w.length > .4)); ciecia = []; x = u0
                for a_, b_ in I:
                    if a_ > x + .3: ciecia.append((x, a_, False))
                    ciecia.append((max(x, a_) if a_ > x + .3 else x, min(b_, u1), True)); x = max(x, b_)
                if x < u1 - .3: ciecia.append((x, u1, False))
                elif ciecia: ciecia[-1] = (ciecia[-1][0], u1, ciecia[-1][2])
            for a_, b_, zak in ciecia:
                if b_ - a_ < .05: continue
                top = [max([q[1] for q in np.array(w.coords)] or [y0]) for w in (p.intersection(LineString([(x, -50), (x, 200)])) for x in np.linspace(a_ + .06, b_ - .06, 9)) if not w.is_empty and w.geom_type == 'LineString']
                if not top: continue
                yo = min(top); szc = max(top); okna = not zak and b_ - a_ > 1.9 and yo - max(y0, g) > 2.0; w = p.intersection(box(a_, -50, b_, 200)); cz = [(w.intersection(box(a_ - 1, -50, b_ + 1, yo)), 1), (w.intersection(box(a_ - 1, yo, b_ + 1, 200)), 0)] if okna else [(w, 0)]
                for q, o in cz:
                    for e in pol(q, .04):
                        for tr in trojkaty(e.simplify(.03)): sciany.append(dict(o=o, u=[round(a_, 2), round(b_, 2)], y=[round(yo, 2), round(y0, 2)], n=[round(float(z[0]), 3), round(float(z[1]), 3)], t=r2([(f(x)[0], y, f(x)[1]) for x, y in tr]), uu=[round(float(x), 2) for x, _ in tr]))
                if okna and szc - yo > 2.7:
                    k = top.index(szc); x = a_ + .06 + (b_ - a_ - .12) * k / max(1, len(top) - 1); q = f(x); sciany.append(dict(szczyt=r2([(q[0], yo, q[1], szc)])[0], n=[round(float(z[0]), 3), round(float(z[1]), 3)]))
    # --- kolor: najjaśniejsza (nasłoneczniona) duża połać
    kk = [(k, a, n) for k, a, n in kolP if k is not None and a > .12 * ob.area] or [(np.array([120., 112, 105]), 1, 1)]; k = max(kk, key=lambda q: q[0].mean())[0]; ja = k.mean(); cien = ja < 62
    if cien: k = k * np.array([1.18, 1.02, .80]) * 96 / max(ja, 20)
    ja = k.mean(); ch = k - ja; czer = k[0] > 1.14 * k[2] and k[0] > 1.08 * k[1]; k = ja * .62 + ch * (1.35 if czer else .35 if k[2] > k[0] else .9); mr = np.array(ob.minimum_rotated_rectangle.exterior.coords); bok = sorted([np.hypot(*(mr[1] - mr[0])), np.hypot(*(mr[2] - mr[1]))]); ws = [q for q in OT.query(ob, 'intersects') if OG[q].intersection(ob).area > .4 * ob.area]; o = osm[ws[0]] if ws else {}
    dk = (mr[1] - mr[0]) if np.hypot(*(mr[1] - mr[0])) > np.hypot(*(mr[2] - mr[1])) else (mr[2] - mr[1]); st[b['rt']] = st.get(b['rt'], 0) + 1
    W.append(dict(f=b['f'], kl=o.get('kl'), pod=o.get('pod'), fl=o.get('fl'), n=o.get('n'), rt=b['rt'], g0=round(g0, 2), g1=round(g1, 2), top=round(float(ymax), 2), pole=round(ob.area, 1), sz=round(bok[0], 1), dl=round(bok[1], 1), k=round(math.atan2(dk[1], dk[0]), 3), c=[round(ob.centroid.x, 2), round(ob.centroid.y, 2)], ob=r2(shapely.geometry.polygon.orient(ob.simplify(.1), 1).exterior.coords), sciany=sciany, dach=dach, kal=kal, okapy=okapy, attyka=attyka, kol=[int(np.clip(q, 25, 215)) for q in k], czer=bool(czer), cien=bool(cien), skos=round(float(max([1 - n for _, a, n in kk] or [0])), 3)))
plan['bryly'] = W; json.dump(plan, open(f'{D}/plan.json', 'w')); print('bryły', len(W), 'z', len(L), 'ścian', sum(len(b['sciany']) for b in W), 'połaci', sum(len(b['dach']) for b in W), 'czerwone', sum(b['czer'] for b in W), 'w cieniu', sum(b['cien'] for b in W), st)
