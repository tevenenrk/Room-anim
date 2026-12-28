#!/usr/bin/env python3
# Uzupełnia grunt o wielokąty zagnieżdżone w kolekcjach (dawniej pomijane) i o ścianki krawężników: jezdnia leży 10 cm niżej, a z wysokości oczu widać było szparę między nią a chodnikiem. python3 krawezniki.py <dane> <katalog z podloze.bin.gz> <nr arkusza>
import sys, os, gzip, pickle, numpy as np, shapely
os.environ.setdefault('MIASTO', 'kolobrzeg'); os.environ['ARK'] = sys.argv[3]; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'makieta')); import arkusz as AR; PX, PZ = AR.SX // 2, AR.SZ // 2
D, W, i = sys.argv[1], sys.argv[2], int(sys.argv[3]); f = f'{W}/{"" if i == 0 else str(i) + "/"}podloze.bin.gz'; b = gzip.open(f).read(); nv, ni = np.frombuffer(b, np.uint32, 2); V = np.frombuffer(b, np.int16, nv * 4, 8).reshape(-1, 4).copy(); I = np.frombuffer(b, np.uint32, ni, 8 + nv * 8).reshape(-1, 3).copy()
kl = pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['kl']; J = shapely.union_all([kl[k] for k in ('asfalt', 'bruk') if k in kl]); shapely.prepare(J); ramka = AR.KADR_A
k = V[I[:, 0], 3]; e1, e2 = (V[I[:, 1]] - V[I[:, 0]]).astype(float), (V[I[:, 2]] - V[I[:, 0]]).astype(float); pole = e1[:, 0] * e2[:, 2] - e1[:, 2] * e2[:, 0]; pion = np.ptp(V[I][:, :, 1], axis=1) >= 3; stare = (k == 2) & pion & (np.abs(pole) < 1); I = I[~stare]; k = V[I[:, 0], 3]      # poprzednie ścianki precz: skrypt można powtarzać
# brakujące kawałki: te same klasy, wysokości i cięcie na trójkąty terenu co w podloze.py
NAZ = AR.KLASY; H = np.load(f'{D}/a{i}/podloze.npz')['H']; NZ, NX = H.shape[0] - 1, H.shape[1] - 1
def wys(x, z):
    u = np.clip((x + PX) / 10, 0, NX - 1e-6); v = np.clip((z + PZ) / 10, 0, NZ - 1e-6); i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
    return np.where(a >= b, H[j, i] + a * (H[j, i+1] - H[j, i]) + b * (H[j+1, i+1] - H[j, i+1]), H[j, i] + b * (H[j+1, i] - H[j, i]) + a * (H[j+1, i+1] - H[j+1, i]))
ny = []; stary = shapely.STRtree(shapely.polygons(np.concatenate([V[I][:, :, [0, 2]], V[I][:, :1, [0, 2]]], 1) / 40.)); plask = lambda g: [q for q in shapely.get_parts(shapely.get_parts(g)) if q.geom_type == 'Polygon']
for n, g in kl.items():
    n = {'mokradlo': 'laka'}.get(n, n)
    if n in ('woda', 'morze', 'szuwary'): continue
    for r in shapely.get_parts(g):
        if r.geom_type != 'MultiPolygon' and r.area > .3: continue      # drobne wielokąty też bywały pomijane
        for p in plask(r):
            if p.area < .02 or any(V[I[I_, 0], 3] == NAZ.index(n) for I_ in stary.query(p.representative_point(), 'intersects')): continue
            x0, z0, x1, z1 = p.bounds
            for a in range(int((x0 + PX) // 10), int((x1 + PX) // 10) + 1):
                for c in range(int((z0 + PZ) // 10), int((z1 + PZ) // 10) + 1):
                    x, z = a * 10 - PX, c * 10 - PZ
                    for t in ([(x, z), (x + 10, z), (x + 10, z + 10)], [(x, z), (x + 10, z + 10), (x, z + 10)]):
                        for w in plask(shapely.Polygon(t).intersection(p)):
                            for q in shapely.constrained_delaunay_triangles(w).geoms:
                                e = np.array(q.exterior.coords)[:3]; s = (e[1, 0] - e[0, 0]) * (e[2, 1] - e[0, 1]) - (e[1, 1] - e[0, 1]) * (e[2, 0] - e[0, 0])
                                if abs(s) < .004: continue
                                e = e[::-1] if s > 0 else e; y = wys(e[:, 0], e[:, 1]) - (.10 if n in ('asfalt', 'bruk') else 0); ny.append(np.column_stack([e[:, 0] * 40, y * 40, e[:, 1] * 40, np.full(3, NAZ.index(n))]))
if ny: N = np.round(np.concatenate(ny)).astype(np.int16); I = np.concatenate([I, (np.arange(len(N)) + nv).reshape(-1, 3).astype(np.uint32)]); V = np.concatenate([V, N]); nv = len(V); un, od = np.unique(V, axis=0, return_inverse=True); V = un; I = od.ravel()[I].astype(np.uint32); nv = len(V); k = V[I[:, 0], 3]
print('arkusz', i, 'dodane trójkąty', len(ny))
T = I[np.isin(k, (1, 21))]; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); trz = np.concatenate([T[:, 2], T[:, 0], T[:, 1]]); xz = V[:, [0, 2]].astype(np.int64); kod = (xz[:, 0] + 40000) * 100000 + xz[:, 1] + 40000; a, c = kod[E[:, 0]], kod[E[:, 1]]; lo, hi = np.minimum(a, c), np.maximum(a, c); _, inv, ile = np.unique(np.stack([lo, hi], 1), axis=0, return_inverse=True, return_counts=True); br = np.nonzero((ile[inv.ravel()] == 1) & (lo != hi))[0]
P, Q, R = (V[q][:, [0, 2]] / 40. for q in (E[br, 0], E[br, 1], trz[br])); d = Q - P; l = np.hypot(*d.T); n = np.stack([d[:, 1], -d[:, 0]], 1) / l[:, None]; n *= np.sign(((P - R) * n).sum(1))[:, None]; m = (P + Q) / 2 + n * .07; ok = ~shapely.contains_xy(J, m[:, 0], m[:, 1]) & shapely.contains_xy(ramka.buffer(-.02), m[:, 0], m[:, 1]) & (l > .03); br, n = br[ok], n[ok]
A, B = V[E[br, 0]].copy(), V[E[br, 1]].copy(); A[:, 3] = B[:, 3] = 2; A[:, 1] -= 1; B[:, 1] -= 1; C, F = B.copy(), A.copy(); C[:, 1] += 6; F[:, 1] += 6; d = (B - A)[:, [0, 2]]; zw = d[:, 0] * n[:, 1] - d[:, 1] * n[:, 0] < 0; o = nv + np.arange(len(br)) * 4; W4 = np.stack([A, B, C, F], 1).reshape(-1, 4); Z = np.where(zw[:, None], [[0, 1, 2, 0, 2, 3]], [[0, 2, 1, 0, 3, 2]]) + o[:, None]
V2 = np.concatenate([V, W4]); I2 = np.concatenate([I, Z.reshape(-1, 3).astype(np.uint32)]); uz, od = np.unique(I2, return_inverse=True); V2 = V2[uz]; I2 = od.reshape(-1, 3).astype(np.uint32); open(f, 'wb').write(gzip.compress(np.array([len(V2), I2.size], np.uint32).tobytes() + V2.astype(np.int16).tobytes() + I2.tobytes(), 9, mtime=0)); print('arkusz', i, 'ścianek', len(br), 'metrów', round(l[ok].sum()), 'trójkąty', len(I), '→', len(I2))
