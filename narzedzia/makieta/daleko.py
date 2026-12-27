# Makiety miast, krok 3b: podłoże na daleko. Te same klasy co w podloze.py, ale z uproszczonymi granicami, bez krawężników i na siatce terenu co 20 m.
# python daleko.py <katalog arkusza> <katalog assets arkusza>
import sys, os, json, pickle, numpy as np, shapely
from shapely.geometry import Polygon, box; from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import arkusz as AR
D, WY = sys.argv[1:3]; Q = pickle.load(open(f'{D}/klasy.pkl', 'rb')); kl = Q['kl']; H = np.array(json.load(open(f'{D}/plan.json'))['H'])[::2, ::2]; KR = 20.; NZ, NX = H.shape[0] - 1, H.shape[1] - 1; JEZ = 14.
NR = AR.KLASY; SX2, SZ2 = AR.SX / 2, AR.SZ / 2; NA = {'mokradlo': 'laka', 'kraweznik': 'asfalt', 'opaska': 'podworze', 'sciezka': 'chodnik', 'trawa2': 'trawa', 'plyty': 'chodnik', 'kwiaty': 'trawa'} if AR.MIASTO == 'kolobrzeg' else {'mokradlo': 'laka', 'kraweznik': 'asfalt', 'opaska': 'podworze', 'sciezka': 'chodnik'}
wsz = [(NR.index(NA.get(n, n)), p) for n, g in kl.items() for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == 'Polygon' and p.area > .01]
# wspólne krawędzie: rozcięcie wszystkich granic i złożenie obszarów na nowo
GR = [shapely.boundary(p) for _, p in wsz] + [AR.KADR_A.exterior]; KOL = AR.MIASTO == 'kolobrzeg'
L = shapely.union_all(GR, grid_size=.01) if KOL else shapely.node(shapely.geometrycollections(GR)); P = [p for p in shapely.get_parts(shapely.polygonize([L])) if p.area > .005]; T = STRtree([p for _, p in wsz]); kto = np.full(len(P), 18)
a, b = T.query([p.representative_point() for p in P], 'intersects'); 
for i, j in zip(a, b): kto[i] = wsz[j][0]
KL = sorted(set(kto.tolist())); G = [shapely.coverage_union_all([p for p, k in zip(P, kto) if k == n]) for n in KL]
if KOL:      # skrawki mniejsze niż 20 m² i paski węższe niż 1,2 m dołączone do sąsiada: z tej odległości i tak ich nie widać, a kosztują połowę trójkątów
    for _ in range(3):
        cz = [(n, q) for n, g in zip(KL, G) for q in getattr(g, 'geoms', [g]) if not q.is_empty]; dr = STRtree([q for _, q in cz]); kn = [n for n, _ in cz]; zm = 0
        for i in sorted((i for i, (n, q) in enumerate(cz) if n not in (0, 20) and (q.area < 20 or q.area < 160 and 2 * q.area / q.length < 1.2)), key=lambda i: cz[i][1].area):
            q = cz[i][1]; na = [(q.intersection(cz[j][1]).length, j) for j in dr.query(q, 'intersects') if j != i and cz[j][0] not in (0, 20)]
            if na and max(na)[0] > 0: kn[i] = kn[max(na)[1]]; zm += 1
        if not zm: break
        KL = sorted(set(kn)); G = [shapely.coverage_union_all([q for k, (_, q) in zip(kn, cz) if k == n]) for n in KL]
S = shapely.coverage_simplify(np.array(G, object), 4.2 if KOL else 2.2)
def wys(x, z):
    u = np.clip((x + SX2) / KR, 0, NX - 1e-6); v = np.clip((z + SZ2) / KR, 0, NZ - 1e-6); i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
    return np.where(a >= b, H[j, i] + a * (H[j, i+1] - H[j, i]) + b * (H[j+1, i+1] - H[j, i+1]), H[j, i] + b * (H[j+1, i] - H[j, i]) + a * (H[j+1, i+1] - H[j+1, i]))
KOM = []
for j in range(NZ):
    for i in range(NX): x0, z0 = -SX2 + i * KR, -SZ2 + j * KR; a, b, c, d = (x0, z0), (x0 + KR, z0), (x0 + KR, z0 + KR), (x0, z0 + KR); KOM += [Polygon([a, b, c]), Polygon([a, c, d])]
drz = STRtree(KOM); poz, kla = [], []; jez = Q['jezioro'].buffer(3)
for n, g in zip(KL, S):
    for p in getattr(g, 'geoms', [g]):
        if p.is_empty or p.area < 3: continue
        duza = n in (0, 20) and p.area > 60000
        for w in ([p] if duza else [q for k in drz.query(p, 'intersects') for q in getattr(KOM[k].intersection(p), 'geoms', [KOM[k].intersection(p)])]):
            if w.geom_type != 'Polygon' or w.area < .02: continue
            for t in shapely.constrained_delaunay_triangles(w).geoms:
                c = np.array(t.exterior.coords)[:3]
                if (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) - (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) > 0: c = c[::-1]
                y = wys(c[:, 0], c[:, 1])
                if n == 0:
                    y = np.maximum(y - .9, JEZ - .05)
                    for q, h in Q['stawy']: y = np.where(shapely.intersects_xy(q.buffer(2.4), c[:, 0], c[:, 1]), h, y)
                    y = np.where(shapely.intersects_xy(jez, c[:, 0], c[:, 1]), JEZ, y)
                elif n == 20: y = np.full(3, JEZ)
                elif n == 11: y = np.full(3, JEZ + .12)
                poz += [(x, h, z) for (x, z), h in zip(c, y)]; kla += [n] * 3
A = np.column_stack([np.round(np.array(poz) * 40).astype(np.int32), kla]); un, inv = np.unique(A, axis=0, return_inverse=True); t3 = inv.reshape(-1, 3); ok = (t3[:, 0] != t3[:, 1]) & (t3[:, 1] != t3[:, 2]) & (t3[:, 0] != t3[:, 2]); t3 = t3[ok].astype(np.uint32)
open(f'{WY}/podloze_d.bin', 'wb').write(np.array([len(un), t3.size], np.uint32).tobytes() + un.astype(np.int16).tobytes() + t3.tobytes()); print('podłoże na daleko: trójkąty', len(t3), 'wierzchołki', len(un))
