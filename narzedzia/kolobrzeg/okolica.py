# Makieta Kołobrzegu, krok 6: okolica 4 × 4 km widziana ze śmigłowca. python okolica.py <katalog z danymi> <katalog assets/kolobrzeg>
# Teren z kafli z=14, korony z Meta CHM, kolory gruntu z klas mapy, budynki jako bryły z dachami; na północy otwarte morze. Pisze też obrys.json.
import sys, json, math, pickle, numpy as np, shapely
from shapely.geometry import Polygon, Point, box; from shapely.geometry.polygon import orient; from PIL import Image, ImageDraw; from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, zoom; from skimage.feature import peak_local_max
import zrodla as Z; from zrodla import AR, D
WY = sys.argv[2]; P = 2000; CX, CZ = AR.OKO_C; JEZ = AR.JEZ; OB = box(CX - P, CZ - P, CX + P, CZ + P); U = shapely.union_all; rng = np.random.default_rng(11); n = 2000; WNETRZE = AR.CALOSC.buffer(-1.5)
siatka = lambda n: [((g + .5) / n - .5) * 2 * P + c for g, c in zip(np.mgrid[0:n, 0:n], (CZ, CX))][::-1]; x, z = siatka(n)
def rast(L, k=1):
    im = Image.new('L', (n * k, n * k)); dr = ImageDraw.Draw(im); s = n * k / (2 * P); f = lambda q: [((a - CX + P) * s - .5, (b - CZ + P) * s - .5) for a, b in q.coords]
    for g in L:
        for p in shapely.get_parts(g):
            if p.geom_type == 'Polygon' and not p.is_empty: dr.polygon(f(p.exterior), fill=255); [dr.polygon(f(i), fill=0) for i in p.interiors]
    return np.asarray(im) > 0
pol = lambda t, kl=None: [r['g'].intersection(OB) for r in Z.warstwa(t, OB) if (kl is None or r['class'] in kl) and r['g'].geom_type.endswith('Polygon')]
wat = [r for r in Z.warstwa('water', OB) if r['g'].geom_type.endswith('Polygon') and r['class'] not in ('swimming_pool', 'bay')]; falo = U(pol('infrastructure', ('breakwater',))); morze = rast([U([r['g'].intersection(OB) for r in wat if r['class'] == 'ocean']).difference(falo)]); rz = rast([r['g'].intersection(OB) for r in wat if r['class'] != 'ocean']) & ~morze; w = morze | rz; brz = distance_transform_edt(w) * 2; print('woda km²', round(w.sum() * 4 / 1e6, 2))
A, x0, y0 = Z.teren14(); u, v = Z.merc(*Z.lonlat(x, z), 14); T = map_coordinates(A, [(v - y0) * 512 - .5, (u - x0) * 512 - .5], order=1, mode='nearest') + JEZ; T = np.where(w, JEZ, np.maximum(T, JEZ + .35)); N = Z.korony(x.ravel(), z.ravel()).reshape(x.shape); bud = [r for r in Z.warstwa('building', OB) if not r['is_underground'] and r['g'].geom_type == 'Polygon']; bm = rast([r['g'].buffer(1) for r in bud]); N[w | bm] = 0
# --- kolory
s = lambda a: (lambda q: q / q.std())(gaussian_filter(rng.standard_normal((n, n)), a)); n1, n2, n3 = s(.8), s(5), s(30); G = np.zeros((n, n, 3), np.float32); G[:] = (112, 118, 70); G *= (1 + .10 * n2 + .05 * n1)[..., None]
def maluj(m, c, zm=.08): G[m] = (np.array(c, np.float32) * (1 + zm * (.6 * n1 + .8 * n2))[..., None])[m]
for t, kl, c, zm in (('land_use', ('residential',), (124, 122, 88), .10), ('land_use', ('farmland',), (150, 142, 88), .06), ('land_use', ('meadow', 'greenfield', 'grass', 'village_green', 'golf_course'), (112, 122, 66), .08), ('land', ('grass', 'grassland', 'scrub'), (110, 118, 66), .10), ('land', ('wetland',), (104, 104, 62), .16), ('land_use', ('allotments', 'garden', 'plant_nursery'), (104, 114, 64), .18), ('land_use', ('commercial', 'retail', 'industrial', 'garages', 'construction', 'brownfield', 'railway', 'military'), (142, 138, 128), .06), ('land_use', ('cemetery', 'park', 'recreation_ground', 'camp_site'), (96, 110, 60), .10), ('land', ('forest', 'wood'), (70, 78, 44), .14), ('land', ('beach', 'sand'), (212, 194, 150), .03), ('land_use', ('pitch',), (84, 126, 66), .03), ('land_use', ('track',), (160, 76, 54), .02), ('infrastructure', ('pier', 'quay', 'breakwater', 'parking'), (138, 134, 126), .05)): maluj(rast(pol(t, kl)), c, zm)
pola = [p for q in pol('land_use', ('farmland',)) for p in shapely.get_parts(q)]
for p in pola:      # pola w pasach zasiewów
    m = rast([p]); a = rng.uniform(0, 3.14); c = np.array([(168, 154, 92), (118, 126, 64), (146, 132, 92), (132, 138, 70)][int(rng.integers(4))], np.float32); G[m] = (c * (1 + .05 * n1 + .05 * n2 + .05 * np.sin((x * math.cos(a) + z * math.sin(a)) * .35))[..., None])[m]
las = gaussian_filter((N > 4).astype(np.float32), 1.2)[..., None]; G = G * (1 - .55 * las) + np.array((66, 76, 42), np.float32) * .55 * las
SZ = dict(primary=11, secondary=9, tertiary=8, residential=6, unclassified=5.5, living_street=5, service=4, pedestrian=6, track=3, cycleway=2.6, footway=2.2, path=1.8); dr = [(r['class'], r['g']) for r in Z.warstwa('segment', OB) if r['g'].geom_type == 'LineString']
def drogi(kl, c, d=0):
    im = Image.new('L', (n * 2, n * 2)); q = ImageDraw.Draw(im)
    for k, g in dr:
        if k in kl: q.line([((a - CX + P) - .5, (b - CZ + P) - .5) for a, b in g.coords], fill=255, width=max(1, round(SZ.get(k, 3) + d)), joint='curve')
    m = np.asarray(im.resize((n, n), Image.BOX), np.float32)[..., None] / 255; return m, np.array(c, np.float32)
for kl, c, d in ((('path', 'track', 'footway', 'cycleway'), (156, 142, 114), 0), (('standard_gauge',), (112, 104, 96), 2), (('service', 'pedestrian', 'living_street'), (128, 126, 122), 0), (('primary', 'secondary', 'tertiary', 'residential', 'unclassified'), (150, 146, 138), 3), (('primary', 'secondary', 'tertiary', 'residential', 'unclassified'), (92, 93, 95), 0)): m, c = drogi(kl, c, d); G = G * (1 - m) + c * m
mokro = np.clip(1 - distance_transform_edt(~morze) * 2 / 9, 0, 1)[..., None]; G *= 1 - .3 * mokro; Image.fromarray(np.clip(np.where(w[..., None], (70, 104, 104), G), 0, 255).astype(np.uint8)).resize((3072, 3072), Image.LANCZOS).save(f'{WY}/okolica.webp', quality=78, method=6)
# mapa: R odległość od brzegu (0,5 = linia wody, 1 = 63 m w głąb), G wysokość zieleni, B 1 = woda śródlądowa, 0 = morze
sr = zoom(brz, .5, order=1, grid_mode=True, mode='nearest'); wd = zoom(w.astype(np.float32), .5, order=1, grid_mode=True, mode='nearest'); mk = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); mz = distance_transform_edt(~morze) < distance_transform_edt(~rz)
Bw = bm * 9.0; Image.merge('RGB', [mk(np.where(wd > .5, 128 + np.clip(sr * 2, 2, 127), 128 * wd * .9)), mk(np.maximum(N, Bw).reshape(1000, 2, 1000, 2).max((1, 3)) / .35), mk(np.where(mz[::2, ::2], 0, 255))]).save(f'{WY}/okolica_mapa.webp', quality=90, method=6)
# --- teren co 20 m, oczka przecięte brzegiem makiety dociągnięte do jej krawędzi
xs, zs = np.linspace(-P, P, 201) + CX, np.linspace(-P, P, 201) + CZ; gx, gz = np.meshgrid(xs, zs); wsp = [(gz - CZ) / P / 2 * n + n / 2 - .5, (gx - CX) / P / 2 * n + n / 2 - .5]; H = map_coordinates(gaussian_filter(T, 1.5), wsp, order=1, mode='nearest'); H[map_coordinates(w.astype(np.float32), wsp, order=1, mode='nearest') > .5] = JEZ
TH = [np.array(json.load(open(f'{D}/a{i}/plan.json'))['H']) for i in range(4)]
def wysA(x, z):
    i = min(range(4), key=lambda i: (max(abs(x - AR.SRODKI[i][0]) - AR.SX / 2, abs(z - AR.SRODKI[i][1]) - AR.SZ / 2), i)); u, v = np.clip((x - AR.SRODKI[i][0] + AR.SX / 2) / 10, 0, AR.SX / 10 - 1e-4), np.clip((z - AR.SRODKI[i][1] + AR.SZ / 2) / 10, 0, AR.SZ / 10 - 1e-4); a, b, h = int(u), int(v), TH[i]; u -= a; v -= b
    return h[b, a] + u * (h[b, a+1] - h[b, a]) + v * (h[b+1, a+1] - h[b, a+1]) if u >= v else h[b, a] + v * (h[b+1, a] - h[b, a]) + u * (h[b+1, a+1] - h[b+1, a])
CAL = shapely.segmentize(AR.CALOSC, 5); brzg = CAL.exterior.buffer(.3); shapely.prepare(brzg); OK_ = np.zeros((200, 200), np.uint8); DOD = []
for j in range(200):
    for i in range(200):
        c = box(xs[i], zs[j], xs[i+1], zs[j+1])
        if not AR.CALOSC.intersects(c) or AR.CALOSC.intersection(c).area < .01: continue
        OK_[j, i] = 1
        if AR.CALOSC.contains(c): continue
        f = lambda x, z: (lambda a, b: H[j, i] * (1 - a) * (1 - b) + H[j, i+1] * a * (1 - b) + H[j+1, i] * (1 - a) * b + H[j+1, i+1] * a * b)((x - xs[i]) / 20, (z - zs[j]) / 20)
        for p in shapely.get_parts(c.difference(CAL)):
            if p.geom_type != 'Polygon' or p.area < .01: continue
            for t in shapely.constrained_delaunay_triangles(p).geoms:
                q = np.array(t.exterior.coords)[:3]; q = q[::-1] if (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[1, 1] - q[0, 1]) * (q[2, 0] - q[0, 0]) > 0 else q; DOD += [(x, wysA(x, z) if brzg.contains(Point(x, z)) else f(x, z), z) for x, z in q]
KL = [pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb')) for i in range(4)]; pw = lambda n: U([shapely.affinity.translate(shapely.make_valid(k[n]).intersection(box(-AR.SX / 2 - 1, -AR.SZ / 2 - 1, AR.SX / 2 + 1, AR.SZ / 2 + 1)), *AR.SRODKI[i]) for i, k in enumerate(KL)]); WODA = pw('woda').union(pw('morze')) ; ob = np.array(shapely.segmentize(orient(AR.CALOSC, 1), 4).exterior.coords)[:-1]
json.dump(dict(zarys=AR.ZARYS, srodki=AR.SRODKI, kadry=[[[round(x, 1), round(z, 1)] for x, z in orient(k, 1).exterior.coords[:-1]] for k in AR.KADRY], brzeg=[[round(x, 2), round(z, 2), JEZ if (m := WODA.contains(Point(x, z))) else round(float(wysA(x, z)), 2), int(m)] for x, z in ob]), open(f'{WY}/obrys.json', 'w'), separators=(',', ':'))
# --- drzewa: najpierw te bliżej makiety
g = gaussian_filter(np.where(N > 3.5, N, 0), 1.0); k = peak_local_max(g, min_distance=3, threshold_abs=3.2); X, Zz = (k[:, 1] + .5) * 2 - P + CX, (k[:, 0] + .5) * 2 - P + CZ; poza = shapely.distance(shapely.points(X, Zz), AR.CALOSC); o = np.argsort(poza); o = o[poza[o] > 2]; print('drzewa', len(o)); o = o[:11000]; hh = np.clip(g[k[:, 0], k[:, 1]] * 1.15, 4, 28); wyd = distance_transform_edt(~morze)[k[:, 0], k[:, 1]] * 2 < 420
DR = np.column_stack([X, T[k[:, 0], k[:, 1]], Zz, hh, np.clip(hh * .36, 2, 6.4), np.where((rng.random(len(k)) < np.where(wyd, .6, .12)) & (hh > 7), 3, np.where(rng.random(len(k)) < .4, 1, 0)), rng.integers(0, 256, len(k))])[o].astype(np.float32); print('najdalsze', poza[o][-1])
open(f'{WY}/okolica.bin', 'wb').write(np.array([len(xs), len(zs), len(DR), len(DOD)], np.uint32).tobytes() + xs.astype(np.float32).tobytes() + zs.astype(np.float32).tobytes() + H.astype(np.float32).tobytes() + DR.tobytes() + np.array(DOD, np.float32).tobytes() + OK_.tobytes())
# --- budynki: ściany z oknami i dachy (płaski albo dwuspadowy)
W = []; TY = [[236, 226, 200], [231, 212, 176], [226, 196, 160], [214, 172, 146], [208, 214, 192], [240, 234, 222], [222, 206, 178], [200, 208, 210], [230, 218, 190]]; DA = [[146, 76, 58], [158, 84, 64], [130, 70, 56], [112, 68, 60], [92, 84, 80]]; PL = [[98, 100, 102], [116, 116, 112], [130, 126, 118]]
def tri(q3, nn, m, kol, uv, g0, zi):
    nn = np.asarray(nn, float); nn = nn / np.linalg.norm(nn); w = np.cross(np.subtract(q3[1], q3[0]), np.subtract(q3[2], q3[0]))
    if np.linalg.norm(w) < .02: return
    for k in ((0, 1, 2) if w @ nn > 0 else (0, 2, 1)): W.append([*q3[k], q3[k][1] - g0, *nn, m, *kol, zi, *uv[k]])
gb = Z.gba(); GT = shapely.STRtree([a for a, _ in gb])
for r in bud:
    p = orient(r['g'].simplify(.6), 1); a = p.area
    if WNETRZE.contains(p) or not OB.contains(p) or a < 28 or AR.CALOSC.intersection(p).area > .3 * a or len(p.exterior.coords) < 4: continue
    c = p.centroid; i, j = int((c.x - CX + P) / 2), int((c.y - CZ + P) / 2); g0 = float(T[j, i]); kl = r['class'] or ''; fl = r['num_floors']; q = GT.query(c, 'intersects'); at = gb[q[0]][1] if len(q) else None; dom = kl in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow') or a < 230 and kl in ('', 'residential', 'apartments'); hal = kl in ('industrial', 'warehouse', 'manufacture', 'hangar', 'retail', 'supermarket', 'commercial', 'sports_hall'); fl = fl or (max(1, round((at or 6) / 3.2)) if not dom else 2 if a > 80 else 1); h = r['height'] or (fl * (3 if not hal else 4.5) + .6)
    if h < 2.2: continue
    zi = int(rng.integers(1, 254)); kol = TY[int(rng.integers(len(TY)))] if not hal else [[186, 190, 190], [170, 176, 180], [200, 194, 180]][int(rng.integers(3))]; R = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4] if p.minimum_rotated_rectangle.geom_type == 'Polygon' else None; spad = R is not None and a < 520 and fl < 5 and not hal and a > 40 and a / max(p.minimum_rotated_rectangle.area, 1) > .72 and r['roof_shape'] != 'flat'
    if spad:
        e, f = R[1] - R[0], R[2] - R[1]
        if np.hypot(*e) < np.hypot(*f): R = np.roll(R, -1, 0); e, f = R[1] - R[0], R[2] - R[1]
        ob = [tuple(v) for v in R]; hd = np.hypot(*f) / 2 * .8
    else: ob = [tuple(v) for v in p.exterior.coords[:-1]]; hd = 0
    y1 = g0 + h - hd * .55 * bool(r['height']); s2 = sum(ob[k][0] * ob[(k + 1) % len(ob)][1] - ob[(k + 1) % len(ob)][0] * ob[k][1] for k in range(len(ob)))
    for k in range(len(ob)):
        A_, B_ = ob[k], ob[(k + 1) % len(ob)]; dx, dz = B_[0] - A_[0], B_[1] - A_[1]; l = math.hypot(dx, dz)
        if l < .3: continue
        nn = [dz / l, 0, -dx / l] if s2 > 0 else [-dz / l, 0, dx / l]; nb = max(1, round(l / 3.1)); okna = l > 2.2 and a > 45; q3 = [[A_[0], g0 - 1, A_[1]], [B_[0], g0 - 1, B_[1]], [B_[0], y1, B_[1]], [A_[0], y1, A_[1]]]; v0 = -1 / max(1, (y1 - g0)) * fl; uv = [[0, v0], [nb, v0], [nb, fl], [0, fl]]; m = (10 if hal and fl < 3 else 0) if okna else 1
        for t in ((0, 1, 2), (0, 2, 3)): tri([q3[o_] for o_ in t], nn, m, kol, [uv[o_] for o_ in t], g0, zi)
    if spad:
        d = DA[int(rng.integers(len(DA)))]; M1, M2 = (R[1] + R[2]) / 2, (R[3] + R[0]) / 2; yk = y1 + hd; f1 = f / np.hypot(*f); le = np.hypot(*e); sk = math.hypot(np.hypot(*f) / 2, hd)
        for A_, B_, K1, K2, zn in ((R[0], R[1], M1, M2, -1), (R[2], R[3], M2, M1, 1)):
            q3 = [[A_[0], y1, A_[1]], [B_[0], y1, B_[1]], [K1[0], yk, K1[1]], [K2[0], yk, K2[1]]]; uv = [[0, 0], [le, 0], [le, sk], [0, sk]]; nn = [f1[0] * zn * .8, 1, f1[1] * zn * .8]
            for t in ((0, 1, 2), (0, 2, 3)): tri([q3[o_] for o_ in t], nn, 6, d, [uv[o_] for o_ in t], g0, zi)
        for A_, B_, K1, zn in ((R[1], R[2], M1, 1), (R[3], R[0], M2, -1)): tri([[A_[0], y1, A_[1]], [B_[0], y1, B_[1]], [K1[0], yk, K1[1]]], [e[0] / le * zn, 0, e[1] / le * zn], 1, kol, [[0, 0]] * 3, g0, zi)
    else:
        d = PL[int(rng.integers(3))] if hal or fl > 2 or a > 520 else DA[int(rng.integers(len(DA)))]
        for t in shapely.constrained_delaunay_triangles(p).geoms: q = np.array(t.exterior.coords)[:3]; tri([[a_, y1, b_] for a_, b_ in q], [0, 1, 0], 7, d, [[a_ - c.x, b_ - c.y] for a_, b_ in q], g0, zi)
W = np.array(W, np.float32); a = np.column_stack([np.round((W[:, :3] - [CX, 0, CZ]) * 16), np.round(W[:, 3] * 40), np.round(W[:, 12:14] * 128), np.round(W[:, 4:7] * 127), W[:, 7], np.round(W[:, 8:11]), W[:, 11]]).clip(-32767, 32767).astype(np.int32); un, inv = np.unique(a, axis=0, return_inverse=True); inv = inv.reshape(-1).astype(np.uint32)
open(f'{WY}/okolica_bryly.bin', 'wb').write(np.array([len(un), len(inv), len(inv), len(inv)], np.uint32).tobytes() + un[:, :4].astype(np.int16).tobytes() + un[:, 4:6].astype(np.int16).tobytes() + un[:, 6:10].astype(np.int8).tobytes() + un[:, 10:14].astype(np.uint8).tobytes() + inv.tobytes()); print('budynki okolicy: trójkąty', len(inv) // 3, 'wierzchołki', len(un))
