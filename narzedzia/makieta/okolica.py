# Makieta Prenzlau, krok 4: okolica 4 × 4 km widziana ze śmigłowca (© GeoBasis-DE/LGB, dl-de/by-2-0).
# python okolica.py <katalog roboczy> <katalog assets/makieta>; kafle 422–425 × 5905–5908 w <katalog>/lgb jak w urzad.py
import sys, io, os, json, math, zipfile, numpy as np, pyproj, tifffile, shapely
from lxml import etree; from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter, label, binary_opening; from shapely.geometry import Polygon, Point, box; from skimage.feature import peak_local_max; from concurrent.futures import ProcessPoolExecutor
D, WY = sys.argv[1:3]; L = f'{D}/lgb'; E, N = range(422, 426), range(5905, 5909); LON0, LAT0 = 13.85630, 53.31230; KX = 111320 * math.cos(math.radians(LAT0)) * 1.00336; KZ = 111267.0; SX, SZ, P = 1000, 1580, 2000; LUSTRO = float(np.load(f'{D}/urzad.npz')['lustro']); DY = 14.0 - LUSTRO
utm = pyproj.Transformer.from_crs(4326, 25833, always_xy=True); geo = pyproj.Transformer.from_crs(25833, 4326, always_xy=True); q = [utm.transform(LON0 + a / KX, LAT0 - b / KZ) for a, b in ((0, 0), (500, 0), (0, 500))]
def kafel(a):
    t, e, n, px = a; p = zipfile.ZipFile(f'{L}/{t}_{e}-{n}.zip'); A = tifffile.imread(io.BytesIO(p.read([i for i in p.namelist() if i.endswith('.tif')][0]))); A = A[..., None] if A.ndim == 2 else np.moveaxis(A, 0, -1) if A.shape[0] < 5 else A
    k = A.shape[0] // px; return A[:px * k, :px * k].reshape(px, k, px, k, -1).astype(np.float32).mean((1, 3))
def mozaika(t, px):
    with ProcessPoolExecutor(3) as ex: K = list(ex.map(kafel, [(t, e, n, px) for n in reversed(N) for e in E]))
    return np.concatenate([np.concatenate(K[j * 4:j * 4 + 4], 1) for j in range(4)], 0)
def probka(M, x, z):      # M: mozaika od północy, 4 km
    s = M.shape[0] / 4000; ue = q[0][0] + (q[1][0] - q[0][0]) / 500 * x + (q[2][0] - q[0][0]) / 500 * z; un = q[0][1] + (q[1][1] - q[0][1]) / 500 * x + (q[2][1] - q[0][1]) / 500 * z; r = [((N[-1] + 1) * 1000 - un) * s - .5, (ue - E[0] * 1000) * s - .5]
    return np.stack([map_coordinates(M[..., c], r, order=1, mode='nearest') for c in range(M.shape[2])], -1)
siatka = lambda n: [((g + .5) / n - .5) * 2 * P for g in np.mgrid[0:n, 0:n]][::-1]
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
        if (abs(g[:, 0]).max() <= SX/2 - 1.5 and abs(g[:, 2]).max() <= SZ/2 - 1.5) or abs(c[0]) > 1960 or abs(c[2]) > 1960 or ob.area < 24 or box(-SX/2, -SZ/2, SX/2, SZ/2).intersection(ob).area > 1: continue
        if ob.geom_type != 'Polygon': ob = max(ob.geoms, key=lambda q: q.area)
        r = np.random.default_rng(int(abs(c[0] * 7 + c[2] * 13) * 10)); zi = int(r.integers(256)); g0 = g[:, 1].min(); top = max(w[:, 1].max() for w in S['RoofSurface']); hh = top - g0
        if hh < 2.2: continue
        i, j = [int(np.clip((v / P / 2 + .5) * F.shape[0], 1, F.shape[0] - 2)) for v in (c[0], c[2])]; kd = np.array(F[j-1:j+2, i-1:i+2, :3], float).reshape(-1, 3); kd = kd[np.argsort(kd.sum(1))][-4:].mean(0); ja = kd.mean(); kd = np.clip(ja + (kd - ja) * (1.5 if kd[0] > kd[2] * 1.08 else .3), 40, 205); ks = np.array(TY[int(r.integers(len(TY)))]) * r.uniform(.92, 1.03)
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
    # teren: linie siatki trafiają w krawędź makiety
    xs = np.linspace(-P, P, 201); zs = np.concatenate([np.linspace(-P, -790, 61)[:-1], np.linspace(-790, 790, 80), np.linspace(790, P, 61)[1:]]); gx, gz = np.meshgrid(xs, zs); H = map_coordinates(gaussian_filter(np.where(w, 14.0, T), 1.5), [(gz / P / 2 + .5) * 2000 - .5, (gx / P / 2 + .5) * 2000 - .5], order=1, mode='nearest')
    TH = np.array(json.load(open(f'{WY}/plan.json'))['H']); kr = (abs(gx) <= 500.1) & (abs(gz) <= 790.1); H[kr] = map_coordinates(TH, [(gz[kr] + 790) / 10, (gx[kr] + 500) / 10], order=1, mode='nearest'); wd = map_coordinates(w.astype(np.float32), [(gz / P / 2 + .5) * 2000 - .5, (gx / P / 2 + .5) * 2000 - .5], order=1, mode='nearest') > .5; H[wd] = 14.0
    # drzewa: korony z pomiaru, najpierw te bliżej makiety
    G = gaussian_filter(np.where((V > .02) & (Nn > 3.5), Nn, 0), 1.0); k = peak_local_max(G, min_distance=3, threshold_abs=3.2); X, Z = (k[:, 1] + .5) * 2 - P, (k[:, 0] + .5) * 2 - P; poza = np.hypot(np.maximum(abs(X) - 500, 0), np.maximum(abs(Z) - 790, 0)); o = np.argsort(poza); o = o[(poza[o] > 2) & (poza[o] < 1150)]; print('drzewa', len(o)); o = o[:11000]; r = np.random.default_rng(5); hh = np.clip(G[k[:, 0], k[:, 1]] * 1.15, 4, 30)
    DR = np.column_stack([X, T[k[:, 0], k[:, 1]], Z, hh, np.clip(hh * .36, 2, 6.6), np.where((r.random(len(k)) < .10) & (hh > 9), 3, np.where(r.random(len(k)) < .4, 1, 0)), r.integers(0, 256, len(k))])[o].astype(np.float32); print('najdalsze', poza[o][-1])
    open(f'{WY}/okolica.bin', 'wb').write(np.array([len(xs), len(zs), len(DR), 0], np.uint32).tobytes() + xs.astype(np.float32).tobytes() + zs.astype(np.float32).tobytes() + H.astype(np.float32).tobytes() + DR.tobytes())
    with ProcessPoolExecutor(4) as ex: W = np.concatenate(list(ex.map(bryly, [(e, n) for e in E for n in N if os.path.exists(f'{L}/lod2_{e}-{n}.zip')])))
    a = np.column_stack([np.round(W[:, :3] * 16), np.round(W[:, 3] * 40), np.round(W[:, 12:14] * 128), np.round(W[:, 4:7] * 127), W[:, 7], np.round(W[:, 8:11]), W[:, 11]]).clip(-32767, 32767).astype(np.int32); un, inv = np.unique(a, axis=0, return_inverse=True); inv = inv.reshape(-1).astype(np.uint32)
    open(f'{WY}/okolica_bryly.bin', 'wb').write(np.array([len(un), len(inv)], np.uint32).tobytes() + un[:, :4].astype(np.int16).tobytes() + un[:, 4:6].astype(np.int16).tobytes() + un[:, 6:10].astype(np.int8).tobytes() + un[:, 10:14].astype(np.uint8).tobytes() + inv.tobytes()); print('budynki: trójkąty', len(inv) // 3, 'wierzchołki', len(un))
