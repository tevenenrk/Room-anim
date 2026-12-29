# Makiety, krok 8c: dokładna mapa dla aut. MIASTO=… KOL=<dane> ARK=0 python jezdnie.py <katalog z danymi> <katalog assets/miasto> [numer arkusza | razem] (po chod.py i piesi.py)
# Mapa chodzenia ma kratkę 1 m i zapas przy ścianach, więc auto stawałoby pół metra od muru, żywopłotu i pnia. Tutaj: przekrój brył co 0,25 m, 0,4–1,5 m nad podłogą, bez pni, latarni, aut i torów.
# jazda.bin.gz: X, Z, kafli w poprzek i wzdłuż, liczba kafli z danymi (int32); numer kafla 16 m (uint16: 65535 daleko od jezdni, 65534 wolno); kafle 32 × 32 co 0,5 m: metry do przeszkody (int8 × 0,02).
# Drzewa rosnące na jezdni (błąd rozpoznania koron) są usuwane z plan.json.gz i z mapy chodzenia.
import sys, os, json, gzip, pickle, numpy as np, shapely, shapely.affinity; from scipy import ndimage as ND; from rasterio.features import rasterize; from rasterio.transform import Affine
import zrodla as Z; from zrodla import AR, D
WY, KT = sys.argv[2], sys.argv[3]; SX, SZ, k = AR.SX, AR.SZ, 4
def plik(i): return f'{WY}/' + (f'{i}/' if i else '')
def jezdnia(i): kl = pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['kl']; return shapely.union_all([g for n, g in kl.items() if n in ('asfalt', 'bruk') and g is not None and not g.is_empty])
if KT != 'razem':
    i = int(KT); K = plik(i); W, H = SX * k, SZ * k; X0, Z0 = -SX / 2, -SZ / 2; q = np.load(f'{D}/chod{i}.npz'); F, G = q['F'], q['G']; pod = np.where(np.isnan(F), G, F).repeat(2, 0).repeat(2, 1).ravel()
    b = gzip.open(K + 'bryly.bin.gz').read(); nv, ni = np.frombuffer(b, np.uint32, 2); V = np.frombuffer(b, np.int16, nv * 4, 16).reshape(-1, 4)[:, :3] / 40.; t = V[np.frombuffer(b, np.uint32, ni, 16 + nv * 20).reshape(-1, 3)]
    L = json.loads(gzip.open(f'{WY}/rozbijane.json.gz').read())[i]; c = t.mean(1); male = np.zeros(len(t), bool); o = np.argsort(c[:, 0]); cs = c[o, 0]      # drobne przedmioty rozbija rozbite.js
    for e in L:
        x, z, hx, hz, y0, y1 = [v / 100 for v in e[:6]]; x -= AR.SRODKI[i][0]; z -= AR.SRODKI[i][1]; j = o[np.searchsorted(cs, x - hx - .1):np.searchsorted(cs, x + hx + .1)]; w = t[j]
        male[j[(np.abs(w[:, :, 0] - x) < hx + .04).all(1) & (np.abs(w[:, :, 2] - z) < hz + .04).all(1) & (w[:, :, 1] > y0 - .04).all(1) & (w[:, :, 1] < y1 + .04).all(1)]] = True
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ny = np.abs(n[:, 1]) / np.maximum(np.linalg.norm(n, axis=1), 1e-9); t = t[~male & (ny < .8)]
    # poziome cięcia co 0,3 m (bezwzględnie); punkt cięcia liczy się, gdy leży 0,4–1,5 m nad podłogą swojej komórki
    M = np.zeros(W * H, bool); lo, hi = t[:, :, 1].min(1), t[:, :, 1].max(1); gora = np.nanmax(pod) + 1.6
    for y in np.arange(13.5, gora, .3):
        r = (lo < y) & (hi >= y); q_, d = t[r], t[r][:, :, 1] - y
        if not len(q_): continue
        P = []
        for a, b_ in ((0, 1), (1, 2), (2, 0)): s = (d[:, a] < 0) != (d[:, b_] < 0); f = np.where(s, d[:, a] / np.where(s, d[:, a] - d[:, b_], 1), np.nan); P.append((q_[:, a] + (q_[:, b_] - q_[:, a]) * f[:, None])[:, [0, 2]])
        P = np.stack(P, 1); ok = ~np.isnan(P[:, :, 0]); a = ok.argmax(1); b_ = 2 - ok[:, ::-1].argmax(1); R = np.arange(len(P)); p0, p1 = P[R, a], P[R, b_]; il = np.clip(np.ceil(np.linalg.norm(p1 - p0, axis=1) * 9).astype(int), 1, 4000); j = np.repeat(R, il + 1); od = np.concatenate([[0], np.cumsum(il + 1)[:-1]]); fr = (np.arange(len(j)) - od[j]) / il[j]; x = p0[j] + (p1[j] - p0[j]) * fr[:, None]
        x = x[(np.abs(x[:, 0]) < -X0) & (np.abs(x[:, 1]) < -Z0)]      # sąsiedni arkusz ma swoje bryły
        km = np.clip(((x[:, 1] - Z0) * k).astype(int), 0, H - 1) * W + np.clip(((x[:, 0] - X0) * k).astype(int), 0, W - 1); km = np.unique(km); u = y - pod[km]; M[km[(u > .4) & (u < 1.5)]] = True
    # drzewa na jezdni: pień głębiej niż 0,35 m od krawędzi i blisko osi ulicy
    J = shapely.union_all([g for g in shapely.get_parts(jezdnia(i)) if g.geom_type == 'Polygon']); osie = shapely.STRtree([shapely.affinity.translate(r['g'], -AR.SRODKI[i][0], -AR.SRODKI[i][1]) for r in Z.warstwa('segment', AR.CALOSC) if r['subtype'] == 'road' and r['class'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'trunk')])
    PL = json.loads(gzip.open(K + 'plan.json.gz').read()); shapely.prepare(J); br = J.boundary; zle = [e for e in PL['drzewa'] if J.contains(shapely.Point(e[0], e[2])) and br.distance(shapely.Point(e[0], e[2])) > .35 and len(osie.query(shapely.Point(e[0], e[2]), 'dwithin', 5.5))]
    np.savez_compressed(f'{D}/jazda{i}.npz', M=M.reshape(H, W), zle=np.array([[e[0], e[2], e[3], e[4], e[5]] for e in zle]).reshape(-1, 5)); print('arkusz', i, 'zajęte', round(M.mean(), 4), 'drzew', len(PL['drzewa']), 'na jezdni', len(zle), 'w tym krzewy', sum(e[5] == 4 for e in zle), flush=True)
else:
    KX, KZ = SX // 2, SZ // 2; X0, Z0 = min(s[0] for s in AR.SRODKI) - KX, min(s[1] for s in AR.SRODKI) - KZ; W, H = (max(s[0] for s in AR.SRODKI) + KX - X0) * 2, (max(s[1] for s in AR.SRODKI) + KZ - Z0) * 2
    M = np.zeros((H * 2, W * 2), bool); C = np.zeros((H, W), np.uint8); zle = []
    for i in range(4):
        q = np.load(f'{D}/jazda{i}.npz'); x, z = int((AR.SRODKI[i][0] - KX - X0) * 2), int((AR.SRODKI[i][1] - KZ - Z0) * 2); M[z * 2:(z + SZ * 2) * 2, x * 2:(x + SX * 2) * 2] = q['M']; C[z:z + SZ * 2, x:x + SX * 2] = np.load(f'{D}/chod{i}.npz')['C']; zle.append(q['zle'])
    J = C == 1; dj = ND.distance_transform_edt(J) * .5; TR = [dict(g=t['g'], p=[(q[0] + s[0], q[1], q[2] + s[1]) for q in t['p']]) for i, s in enumerate(AR.SRODKI[:4]) for t in json.loads(gzip.open(plik(i) + 'plan.json.gz').read())['trasy']]; pasy = []
    for t in TR:      # osie pasów ruchu co 0,2 m, tak jak jeździ po nich miasto.js
        for a, b in zip(t['p'], t['p'][1:]):
            l = np.hypot(b[0] - a[0], b[2] - a[2]); u = np.linspace(0, 1, max(2, int(l / .2) + 1)); nx, nz = -(b[2] - a[2]) / max(l, 1e-6), (b[0] - a[0]) / max(l, 1e-6); w = 2.1 if t['g'] else 1.35; pasy += [np.column_stack([a[0] + (b[0] - a[0]) * u + nx * w * s, a[2] + (b[2] - a[2]) * u + nz * w * s]) for s in (-1, 1)]
    pasy = np.concatenate(pasy); km = ((pasy - (X0, Z0)) * 4).astype(int); km = km[(km >= 0).all(1) & (km[:, 0] < W * 2) & (km[:, 1] < H * 2)]; K = np.ones(M.shape, bool); K[km[:, 1], km[:, 0]] = False; dp = ND.distance_transform_edt(K) * .25; ile = (M & (dp < 1.2)).sum(); M &= dp >= 1.2; print('zajęte na pasach ruchu', ile); del K      # końce barierek i narożniki, których dotyka pas ruchu
    PAS = {'kolobrzeg': [(-1111.8, 226.2), (-355, 151.8), (234, -771.4), (134.6, -787.9), (56.6, -800.9), (-63.6, -821), (-148, -232.9), (147.1, -316), (-269.6, -74.4), (-170.5, -873.2)]}.get(os.environ.get('MIASTO'), [])      # drzewa przy samym pasie ruchu
    for i in range(4):      # także drzewa w głębi asfaltu z dala od osi jezdni (place, szerokie skrzyżowania)
        PL = json.loads(gzip.open(plik(i) + 'plan.json.gz').read()); d = []
        for e in PL['drzewa']:
            x, z = e[0] + AR.SRODKI[i][0], e[2] + AR.SRODKI[i][1]; a, b = int((x - X0) * 2), int((z - Z0) * 2)
            if e[5] != 4 and (0 <= a < W and 0 <= b < H and dj[b, a] >= .5 or dp[b * 2, a * 2] < 1.5 or any(np.hypot(x - p, z - q) < 1.3 for p, q in PAS)): d.append([e[0], e[2], e[3], e[4], e[5]])
        print('arkusz', i, 'dodatkowo', len(d)); zle[i] = np.concatenate([zle[i], np.array(d).reshape(-1, 5)])
    L, n = ND.label(~M); pole = np.bincount(L.ravel(), minlength=n + 1); maJ = np.bincount(L[::2, ::2][J], minlength=n + 1); wolne = (pole > 9600) & (maJ > 60); wolne[0] = False; M |= ~wolne[L]; del L      # wnętrza budynków i zamknięte zakamarki też są zajęte
    sd = np.where(M, -(ND.distance_transform_edt(M).astype(np.float32) * .25 - .125), ND.distance_transform_edt(~M).astype(np.float32) * .25 - .125); sd = (sd[::2, ::2] + sd[1::2, ::2] + sd[::2, 1::2] + sd[1::2, 1::2]) / 4; bl = ND.binary_dilation(J, iterations=12); nx, nz = -(-W // 32), -(-H // 32); ID = np.full(nx * nz, 65535, np.uint16); T = []
    for z in range(nz):
        for x in range(nx):
            s = (slice(z * 32, z * 32 + 32), slice(x * 32, x * 32 + 32))
            if not bl[s].any(): continue
            v = np.full((32, 32), 127, np.int8); w = sd[s]; v[:w.shape[0], :w.shape[1]] = np.clip(np.round(w / .02), -100, 127); ID[z * nx + x] = 65534 if (w > 1.6).all() else len(T); T += [v.tobytes()] if (w <= 1.6).any() else []
    g = gzip.compress(np.array([X0, Z0, nx, nz, len(T)], np.int32).tobytes() + ID.tobytes() + b'\0' * (-ID.nbytes % 4) + b''.join(T), 9); open(f'{WY}/jazda.bin.gz', 'wb').write(g); print('kafli', len(T), 'z', nx * nz, 'plik', round(len(g) / 1e6, 2), 'MB')
    # drzewa z jezdni: znikają z planu i z mapy chodzenia (odległości wokół liczone od pozostałych przeszkód)
    cb = gzip.open(f'{WY}/chod.bin.gz').read(); xc, zc, wc, hc = np.frombuffer(cb, np.int32, 4); od = np.frombuffer(cb, np.int8, wc * hc, 16).reshape(hc, wc).copy(); ile = 0
    for i in range(4):
        if not len(zle[i]): continue
        K = plik(i); tx = gzip.open(K + 'plan.json.gz').read(); PL = json.loads(tx); u = {(round(a, 2), round(b, 2)) for a, b in zle[i][:, :2]}; n0 = len(PL['drzewa']); PL['drzewa'] = [e for e in PL['drzewa'] if (round(e[0], 2), round(e[2], 2)) not in u]; ile += n0 - len(PL['drzewa'])
        if n0 == len(PL['drzewa']): continue
        open(K + 'plan.json.gz', 'wb').write(gzip.compress(json.dumps(PL, separators=(',', ':')).encode(), 9)); inne = np.array([[e[0], e[2]] for e in PL['drzewa']])
        for a, b, h, r, t in zle[i]:
            x, z = a + AR.SRODKI[i][0], b + AR.SRODKI[i][1]; ii, jj = int(np.floor(x - xc)), int(np.floor(z - zc)); R = 9
            if not (R <= ii < wc - R and R <= jj < hc - R): continue
            q = od[jj - R:jj + R + 1, ii - R:ii + R + 1] * .05; gz, gx = np.mgrid[jj - R:jj + R + 1, ii - R:ii + R + 1] + .5; gx += xc; gz += zc; zr = (q < .55) & (np.hypot(gx - x, gz - z) > 1.75); n = np.full(q.shape, 4.)
            for zz, xx, v in zip(gz[zr], gx[zr], q[zr]): n = np.minimum(n, np.hypot(gx - xx, gz - zz) + max(v, 0))
            c = np.hypot(gx - x, gz - z) < 5; od[jj - R:jj + R + 1, ii - R:ii + R + 1] = np.where(c, np.clip(np.round(np.maximum(n, q) / .05), -24, 80), od[jj - R:jj + R + 1, ii - R:ii + R + 1]).astype(np.int8)
    open(f'{WY}/chod.bin.gz', 'wb').write(gzip.compress(cb[:16] + od.tobytes() + cb[16 + wc * hc:], 9)); print('usunięte drzewa', ile)
