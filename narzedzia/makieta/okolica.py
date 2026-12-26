# Makieta Prenzlau, krok 4: okolica 4 × 4 km widziana ze śmigłowca (© GeoBasis-DE/LGB, dl-de/by-2-0).
# python okolica.py <katalog z podkatalogami a0–a3> <katalog assets/makieta>; kafle 422–426 × 5906–5909 w <katalog>/lgb jak w urzad.py
# Pisze też obrys.json: brzeg makiety z wysokościami i wodą (przekrój ziemi, rama, zakładka pod okolicą).
import sys, io, os, json, math, zipfile, numpy as np, pyproj, tifffile, shapely
from lxml import etree; from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter, label, binary_opening; from shapely.geometry import Polygon, Point, box; from skimage.feature import peak_local_max; from concurrent.futures import ProcessPoolExecutor
D, WY = sys.argv[1:3]; L = f'{D}/lgb'; E, N = range(422, 427), range(5906, 5910); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import arkusz as AR
LON0, LAT0, KX, KZ = AR.LON0, AR.LAT0, AR.KX, AR.KZ; P, CX, CZ = 2000, 800, -380; DY = 14.0 - 17.790000915527344; WNETRZE = AR.CALOSC.buffer(-1.5)
utm = pyproj.Transformer.from_crs(4326, 25833, always_xy=True); geo = pyproj.Transformer.from_crs(25833, 4326, always_xy=True); q = [utm.transform(LON0 + a / KX, LAT0 - b / KZ) for a, b in ((0, 0), (500, 0), (0, 500))]
def kafel(a):
    t, e, n, px = a; p = zipfile.ZipFile(f'{L}/{t}_{e}-{n}.zip'); A = tifffile.imread(io.BytesIO(p.read([i for i in p.namelist() if i.endswith('.tif')][0]))); A = A[..., None] if A.ndim == 2 else np.moveaxis(A, 0, -1) if A.shape[0] < 5 else A
    k = A.shape[0] // px; return A[:px * k, :px * k].reshape(px, k, px, k, -1).astype(np.float32).mean((1, 3))
def mozaika(t, px):
    with ProcessPoolExecutor(3) as ex: K = list(ex.map(kafel, [(t, e, n, px) for n in reversed(N) for e in E]))
    return np.concatenate([np.concatenate(K[j * len(E):(j + 1) * len(E)], 1) for j in range(len(N))], 0)
def probka(M, x, z):      # M: mozaika od północy
    s = M.shape[0] / (1000 * len(N)); ue = q[0][0] + (q[1][0] - q[0][0]) / 500 * x + (q[2][0] - q[0][0]) / 500 * z; un = q[0][1] + (q[1][1] - q[0][1]) / 500 * x + (q[2][1] - q[0][1]) / 500 * z; r = [((N[-1] + 1) * 1000 - un) * s - .5, (ue - E[0] * 1000) * s - .5]
    return np.stack([map_coordinates(M[..., c], r, order=1, mode='nearest') for c in range(M.shape[2])], -1)
siatka = lambda n: [((g + .5) / n - .5) * 2 * P + c for g, c in zip(np.mgrid[0:n, 0:n], (CZ, CX))][::-1]
def bryly(a):      # budynki jednego kafla poza kadrem makiety: trójkąty (poz, h, normalna, materiał, kolor, ziarno, uv)
    e, n = a; b_, g_ = '{http://www.opengis.net/citygml/building/1.0}', '{http://www.opengis.net/gml}'; p = zipfile.ZipFile(f'{L}/lod2_{e}-{n}.zip'); t = etree.parse(io.BytesIO(p.read([i for i in p.namelist() if i.endswith('.gml')][0]))); W = []; F = np.load(f'{D}/okolica_foto.npy', mmap_mode='r')
    def pier(w):
        a = np.array(w.text.split(), float).reshape(-1, 3); lo, la = geo.transform(a[:, 0], a[:, 1]); return np.column_stack([(np.asarray(lo) - LON0) * KX, a[:, 2] + DY, -(np.asarray(la) - LAT0) * KZ])[:-1]
    TY = [[216, 208, 192], [226, 222, 212], [205, 190, 160], [196, 176, 150], [220, 205, 170], [188, 190, 186], [170, 104, 82], [160, 92, 74], [230, 228, 222], [206, 196, 184]]
    for bi, b in enumerate(t.iter(b_ + 'Building', b_ + 'BuildingPart')):
        S = dict(WallSurface=[], RoofSurface=[], GroundSurface=[])
        for w in b.findall(f'{b_}boundedBy/*'):
            k = etree.QName(w).localname
            if k in S: S[k] += [pier(r) for r in w.iter(g_ + 'posList')]
        if not S['RoofSurface'] or not S['GroundSurface']: continue
        g = max(S['GroundSurface'], key=len); c = g.mean(0); ob = Polygon(g[:, [0, 2]]).buffer(0)
        if WNETRZE.contains(ob) or abs(c[0] - CX) > 1960 or abs(c[2] - CZ) > 1960 or ob.area < 24 or AR.CALOSC.intersection(ob).area > .3 * ob.area: continue
        if ob.geom_type != 'Polygon': ob = max(ob.geoms, key=lambda q: q.area)
        r = np.random.default_rng(int(abs(c[0] * 7 + c[2] * 13) * 10)); zi = int(r.integers(256)); g0 = g[:, 1].min(); top = max(w[:, 1].max() for w in S['RoofSurface']); hh = top - g0
        if hh < 2.2: continue
        i, j = [int(np.clip((v / P / 2 + .5) * F.shape[0], 1, F.shape[0] - 2)) for v in (c[0] - CX, c[2] - CZ)]; kd = np.array(F[j-1:j+2, i-1:i+2, :3], float).reshape(-1, 3); kd = kd[np.argsort(kd.sum(1))][-4:].mean(0); ja = kd.mean(); kd = np.clip(ja + (kd - ja) * (1.5 if kd[0] > kd[2] * 1.08 else .3), 40, 205); ks = np.array(TY[int(r.integers(len(TY)))]) * r.uniform(.92, 1.03)
        def tri(q3, nn, m, kol, uv):
            nn = nn / np.linalg.norm(nn); w = np.cross(q3[1] - q3[0], q3[2] - q3[0])
            if np.linalg.norm(w) < .02: return
            for k in ((0, 1, 2) if w @ nn > 0 else (0, 2, 1)): W.append([*q3[k], q3[k][1] - g0, *nn, m, *np.clip(kol, 0, 255), zi, *uv[k]])
        for w in S['RoofSurface']:
            m = w.mean(0); nn = sum((np.cross(w[k] - m, w[(k + 1) % len(w)] - m) for k in range(len(w))), np.zeros(3)); s = np.linalg.norm(nn)
            if s < .1: continue
            nn = nn / s * (1 if nn[1] > 0 else -1)
            if nn[1] < .1: continue
            h = lambda x, z: m[1] - (nn[0] * (x - m[0]) + nn[2] * (z - m[2])) / nn[1]; ql = math.hypot(nn[0], nn[2]); pl = Polygon(w[:, [0, 2]]).buffer(0)
            for pp in getattr(pl, 'geoms', [pl]):
                if pp.geom_type != 'Polygon' or pp.area < .4: continue
                for t3 in shapely.constrained_delaunay_triangles(pp.simplify(.1)).geoms:
                    X = np.array(t3.exterior.coords)[:3]; q3 = np.array([[x, h(x, z), z] for x, z in X]); uv = [(x - c[0], z - c[2]) if ql < .1 else ((-(x - c[0]) * nn[2] + (z - c[2]) * nn[0]) / ql, -((x - c[0]) * nn[0] + (z - c[2]) * nn[2]) / ql / nn[1]) for x, z in X]; tri(q3, nn, 6 if ql > .2 else 7, kd, uv)
        for w in S['WallSurface']:
            a2 = w[:, [0, 2]]; dd = np.hypot(*(a2[None] - a2[:, None]).transpose(2, 0, 1)); j, k = np.unravel_index(dd.argmax(), dd.shape); l = dd[j, k]
            if l < .6: continue
            tt = (a2[k] - a2[j]) / l; nn = np.array([tt[1], 0, -tt[0]]); mid = (a2[j] + a2[k]) / 2
            if ob.contains(Point(mid[0] + nn[0] * .3, mid[1] + nn[2] * .3)): nn = -nn
            pl = Polygon([((v[0] - a2[j][0]) * tt[0] + (v[2] - a2[j][1]) * tt[1], v[1]) for v in w]).buffer(0)
            if pl.is_empty: continue
            y0 = pl.bounds[1]; gg = [pl.intersection(shapely.LineString([(x, -99), (x, 300)])) for x in (.05 * l, .5 * l, .95 * l)]; yo = min([v.bounds[3] for v in gg if not v.is_empty] or [y0]); pie = max(1, round((yo - g0) / 2.95)); nb = max(1, round(l / 3.1)); okna = l > 2.2 and yo - g0 > 2.6 and ob.area > 45
            for cz, m in ((pl.intersection(box(-9, -99, l + 9, yo)), 0 if okna else 1), (pl.intersection(box(-9, yo, l + 9, 300)), 1)):
                for pp in getattr(cz, 'geoms', [cz]):
                    if pp.geom_type != 'Polygon' or pp.area < .3: continue
                    for t3 in shapely.constrained_delaunay_triangles(pp.simplify(.08)).geoms:
                        X = np.array(t3.exterior.coords)[:3]; tri(np.array([[a2[j][0] + tt[0] * u, y if y > y0 + .01 else y - .8, a2[j][1] + tt[1] * u] for u, y in X]), nn, m, ks, [(u / l * nb, (y - g0) / max(yo - g0, 1) * pie) for u, y in X])
    return np.array(W, np.float32).reshape(-1, 14)
if __name__ == '__main__':
    F = mozaika('dop', 1000); x, z = siatka(2000); C = probka(F, x, z); np.save(f'{D}/okolica_foto.npy', np.clip(C, 0, 255).astype(np.uint8)); del F
    T4, B4 = mozaika('dgm', 500), mozaika('bdom', 500); T = probka(T4, x, z)[..., 0] + DY; Nn = probka(B4, x, z)[..., 0] + DY - T; V = (C[..., 3] - C[..., 0]) / np.maximum(C[..., 3] + C[..., 0], 1)
    w = binary_opening((abs(T - 14.0) < .22) & (Nn < 1.5) & (V < .05), iterations=2); lb, n = label(w); po = np.bincount(lb.ravel()); w = (po > 2500)[lb] & (lb > 0); print('woda km²', w.sum() * 4 / 1e6)
    Image.fromarray(np.clip(C[..., :3], 0, 255).astype(np.uint8)).resize((3072, 3072), Image.LANCZOS).save(f'{WY}/okolica.webp', quality=76, method=6)
    mk = lambda a: np.clip(a.reshape(1000, 2, 1000, 2).max((1, 3)), 0, 255).astype(np.uint8); Image.merge('RGB', [Image.fromarray(mk(gaussian_filter(w * 255., .8))), Image.fromarray(mk(np.where(Nn > 1.5, Nn, 0) / .35)), Image.fromarray(mk((V * 127 + 128)))]).save(f'{WY}/okolica_mapa.webp', quality=82, method=6)
    # teren: siatka co 20 m; oczka przecięte brzegiem makiety mają własne trójkąty dociągnięte do jej krawędzi
    xs, zs = np.linspace(-P, P, 201) + CX, np.linspace(-P, P, 201) + CZ; gx, gz = np.meshgrid(xs, zs); wsp = [(gz - CZ) / P / 2 * 2000 + 999.5, (gx - CX) / P / 2 * 2000 + 999.5]; H = map_coordinates(gaussian_filter(np.where(w, 14.0, T), 1.5), wsp, order=1, mode='nearest'); wd = map_coordinates(w.astype(np.float32), wsp, order=1, mode='nearest') > .5; H[wd] = 14.0
    TH = [np.array(json.load(open(f'{D}/a{i}/plan.json'))['H']) for i in range(4)]; KP = [k.buffer(.01) for k in AR.KADRY]
    def wysA(x, z):      # wysokość gruntu makiety (te same trójkąty co podłoże)
        i = next((i for i in range(4) if KP[i].contains(Point(x, z))), None) ; i = i if i is not None else min(range(4), key=lambda i: KP[i].distance(Point(x, z))); u, v = np.clip((x - AR.SRODKI[i][0] + 500) / 10, 0, 99.9999), np.clip((z - AR.SRODKI[i][1] + 790) / 10, 0, 157.9999); a, b, h = int(u), int(v), TH[i]; u -= a; v -= b
        return h[b, a] + u * (h[b, a+1] - h[b, a]) + v * (h[b+1, a+1] - h[b, a+1]) if u >= v else h[b, a] + v * (h[b+1, a] - h[b, a]) + u * (h[b+1, a+1] - h[b+1, a])
    CAL = shapely.segmentize(AR.CALOSC, 5); brz = shapely.union_all([p.buffer(.3) for p in getattr(CAL.exterior, 'geoms', [CAL.exterior])]); shapely.prepare(brz); OK_ = np.zeros((200, 200), np.uint8); DOD = []
    for j in range(200):
        for i in range(200):
            c = box(xs[i], zs[j], xs[i+1], zs[j+1])
            if not AR.CALOSC.intersects(c): continue
            OK_[j, i] = 1
            if AR.CALOSC.contains(c): continue
            f = lambda x, z: (lambda a, b: H[j, i] * (1 - a) * (1 - b) + H[j, i+1] * a * (1 - b) + H[j+1, i] * (1 - a) * b + H[j+1, i+1] * a * b)((x - xs[i]) / 20, (z - zs[j]) / 20)
            for p in getattr(c.difference(CAL), 'geoms', [c.difference(CAL)]):
                if p.geom_type != 'Polygon' or p.area < .01: continue
                for t in shapely.constrained_delaunay_triangles(p).geoms:
                    q = np.array(t.exterior.coords)[:3]; q = q[::-1] if (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[1, 1] - q[0, 1]) * (q[2, 0] - q[0, 0]) > 0 else q; DOD += [(x, wysA(x, z) if brz.contains(Point(x, z)) else f(x, z), z) for x, z in q]
    import pickle; WODA = shapely.union_all([shapely.affinity.translate(shapely.intersection(shapely.make_valid(pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['woda']), box(-501, -791, 501, 791)), *AR.SRODKI[i]) for i in range(4)]); ob = np.array(shapely.segmentize(shapely.geometry.polygon.orient(AR.CALOSC, 1), 4).exterior.coords)[:-1]
    json.dump(dict(zarys=AR.ZARYS, srodki=AR.SRODKI, kadry=[[[round(x, 1), round(z, 1)] for x, z in shapely.geometry.polygon.orient(k, 1).exterior.coords[:-1]] for k in AR.KADRY], brzeg=[[round(x, 2), round(z, 2), 14.0 if (m := WODA.contains(Point(x, z))) else round(float(wysA(x, z)), 2), int(m)] for x, z in ob]), open(f'{WY}/obrys.json', 'w'), separators=(',', ':'))
    # drzewa: korony z pomiaru, najpierw te bliżej makiety
    G = gaussian_filter(np.where((V > .02) & (Nn > 3.5), Nn, 0), 1.0); k = peak_local_max(G, min_distance=3, threshold_abs=3.2); X, Z = (k[:, 1] + .5) * 2 - P + CX, (k[:, 0] + .5) * 2 - P + CZ; poza = shapely.distance(shapely.points(X, Z), AR.CALOSC); o = np.argsort(poza); o = o[(poza[o] > 2) & (poza[o] < 1150)]; print('drzewa', len(o)); o = o[:11000]; r = np.random.default_rng(5); hh = np.clip(G[k[:, 0], k[:, 1]] * 1.15, 4, 30)
    DR = np.column_stack([X, T[k[:, 0], k[:, 1]], Z, hh, np.clip(hh * .36, 2, 6.6), np.where((r.random(len(k)) < .10) & (hh > 9), 3, np.where(r.random(len(k)) < .4, 1, 0)), r.integers(0, 256, len(k))])[o].astype(np.float32); print('najdalsze', poza[o][-1])
    open(f'{WY}/okolica.bin', 'wb').write(np.array([len(xs), len(zs), len(DR), len(DOD)], np.uint32).tobytes() + xs.astype(np.float32).tobytes() + zs.astype(np.float32).tobytes() + H.astype(np.float32).tobytes() + DR.tobytes() + np.array(DOD, np.float32).tobytes() + OK_.tobytes())
    with ProcessPoolExecutor(4) as ex: W = np.concatenate(list(ex.map(bryly, [(e, n) for e in E for n in N if os.path.exists(f'{L}/lod2_{e}-{n}.zip')])))
    a = np.column_stack([np.round((W[:, :3] - [CX, 0, CZ]) * 16), np.round(W[:, 3] * 40), np.round(W[:, 12:14] * 128), np.round(W[:, 4:7] * 127), W[:, 7], np.round(W[:, 8:11]), W[:, 11]]).clip(-32767, 32767).astype(np.int32); un, inv = np.unique(a, axis=0, return_inverse=True); inv = inv.reshape(-1).astype(np.uint32)
    open(f'{WY}/okolica_bryly.bin', 'wb').write(np.array([len(un), len(inv), len(inv), len(inv)], np.uint32).tobytes() + un[:, :4].astype(np.int16).tobytes() + un[:, 4:6].astype(np.int16).tobytes() + un[:, 6:10].astype(np.int8).tobytes() + un[:, 10:14].astype(np.uint8).tobytes() + inv.tobytes()); print('budynki: trójkąty', len(inv) // 3, 'wierzchołki', len(un))
