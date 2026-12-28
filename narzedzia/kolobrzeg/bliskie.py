# Makieta Kołobrzegu, krok 9: dane dla szczegółów z bliska. python bliskie.py <katalog z danymi> <katalog assets/kolobrzeg>
# zaslona.webp: co 2 m wysokość pełnych murów (0,4 m na stopień), czyli tego, co na pewno zasłania widok; zielen.bin.gz (na arkusz): co 0,5 m bajt = rodzaj zieleni (4 bity) i wysokość źdźbeł (4 bity)
import sys, json, gzip, pickle, numpy as np, scipy.ndimage as nd
from PIL import Image; from rasterio.features import rasterize; from rasterio.transform import Affine
import zrodla as Z; from zrodla import AR, D
WY = sys.argv[2]; SX, SZ = AR.SX, AR.SZ; b = gzip.open(f'{WY}/chod.bin.gz').read(); X, ZZ, w, h = np.frombuffer(b, np.int32, 4); od = np.frombuffer(b, np.int8, w * h, 16).reshape(h, w)
W, H = 2 * w, 2 * h; TOP = np.zeros((H, W), np.float32)
def wsp(oz, ox, hh, ww, n, m):      # wspólny prostokąt arkusza i siatki całości (makieta Prenzlau nie jest prostokątem i siatka bywa mniejsza niż arkusz)
    a, b, c, d = max(oz, 0), min(oz + hh, n), max(ox, 0), min(ox + ww, m); return (slice(a, b), slice(c, d)), (slice(a - oz, b - oz), slice(c - ox, d - ox))
# rodzaj: (kod, wysokość źdźbła 0–15)
ROD = dict(trawa=(1, 5), park=(1, 6), ogrod=(2, 6), laka=(3, 12), las=(4, 9), szuwary=(3, 15), wydma=(5, 13), kwiaty=(6, 8), opaska=(7, 5), podworze=(7, 5), ogrodki=(2, 7), mokradlo=(3, 13))
for i in range(4):
    sx, sz = AR.SRODKI[i]; K = f'{WY}/' + (f'{i}/' if i else ''); q = gzip.open(K + 'bryly.bin.gz').read(); nv, ni = np.frombuffer(q, np.uint32, 2); V = np.frombuffer(q, np.int16, nv * 4, 16).reshape(-1, 4)[:, :3] / 40.; I = np.frombuffer(q, np.uint32, ni, 16 + nv * 20).reshape(-1, 3); t = V[I].astype(np.float64); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ny = np.abs(n[:, 1]) / np.maximum(np.linalg.norm(n, axis=1), 1e-9); t = t[(ny > .25)]; t = t[np.argsort(t[:, :, 1].max(1))]
    # dachy: każdy trójkąt w swoich komórkach 0,5 m, na końcu najwyższy (kolejność rosnąca)
    x0, z0 = sx - SX / 2, sz - SZ / 2; ox, oz = int((x0 - X) * 2), int((z0 - ZZ) * 2); L = np.zeros((SZ * 2, SX * 2), np.float32)
    for T in t:
        u, v = (T[:, 0] + SX / 2) * 2 - .5, (T[:, 2] + SZ / 2) * 2 - .5; a0, a1, c0, c1 = int(max(0, np.ceil(u.min()))), int(min(SX * 2 - 1, np.floor(u.max()))), int(max(0, np.ceil(v.min()))), int(min(SZ * 2 - 1, np.floor(v.max())))
        if a1 < a0 or c1 < c0: continue
        dd = (v[1] - v[2]) * (u[0] - u[2]) + (u[2] - u[1]) * (v[0] - v[2])
        if abs(dd) < 1e-9: continue
        A, C = np.meshgrid(np.arange(a0, a1 + 1), np.arange(c0, c1 + 1)); l0 = ((v[1] - v[2]) * (A - u[2]) + (u[2] - u[1]) * (C - v[2])) / dd; l1 = ((v[2] - v[0]) * (A - u[2]) + (u[0] - u[2]) * (C - v[2])) / dd; m = (l0 >= -.01) & (l1 >= -.01) & (l0 + l1 <= 1.01); y = l0 * T[0, 1] + l1 * T[1, 1] + (1 - l0 - l1) * T[2, 1]; P = L[c0:c1 + 1, a0:a1 + 1]; P[m] = np.maximum(P[m], y[m])
    cel, zr = wsp(oz, ox, SZ * 2, SX * 2, H, W); TOP[cel] = np.maximum(TOP[cel], L[zr])
    # zieleń: rodzaj z mapy, ścięta przy krawężnikach i ścianach, tylko tam, gdzie zdjęcie jest zielone
    kl = pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['kl']; A = Affine(.5, 0, -SX / 2, 0, .5, -SZ / 2); ks = [(g, ROD[n][0]) for n, g in kl.items() if n in ROD and g is not None and not g.is_empty]; R = rasterize(ks, out_shape=(SZ * 2, SX * 2), transform=A, fill=0, dtype='uint8'); wys = np.zeros(16, np.float32)
    for n, (k, v) in ROD.items(): wys[k] = max(wys[k], v)
    e = nd.distance_transform_edt(np.pad(R > 0, 1, mode='edge'))[1:-1, 1:-1] * .5; f = np.asarray(Image.open(K + 'grunt.webp').convert('RGB'), np.float32) / 255; zi = np.clip((f[:, :, 1] - np.maximum(f[:, :, 0], f[:, :, 2]) + .012) / .05, 0, 1); zi = nd.zoom(zi, 2, order=1)[:SZ * 2, :SX * 2]; zi = np.where(np.isin(R, (4, 5, 6)), np.maximum(zi, .7), zi); o0 = np.full((SZ, SX), -1.2, np.float32); cel, zr = wsp(oz // 2, ox // 2, SZ, SX, h, w); o0[zr] = od[cel] * .05; o = nd.zoom(o0, 2, order=1)[:SZ * 2, :SX * 2]
    hh = wys[R] * np.clip((e - .25) / .7, 0, 1) * np.clip((zi - .15) / .5, 0, 1) * (o > .12); hh = np.where((R == 7) & (hh < 2.2), 0, hh); hh = np.round(np.clip(hh, 0, 15)).astype(np.uint8); G = np.where(hh > 0, R * 16 + hh, 0).astype(np.uint8); gzip.GzipFile(f'{K}zielen.bin.gz', 'wb', 9, mtime=0).write(G.tobytes()); print(i, 'zieleń', (G > 0).mean().round(3), 'dachy', len(t), flush=True)
# pełne: dach nad miejscem, do którego nie da się wejść, i to samo w całej komórce 2 m
peln = np.where(np.kron(od, np.ones((2, 2), np.int8)) < 0, TOP, 0); mn = peln.reshape(H // 4, 4, W // 4, 4).min((1, 3)); mn = np.where(mn > 16, mn - .4, 0); Image.fromarray(np.clip(mn / .4, 0, 255).astype(np.uint8)).save(f'{WY}/zaslona.webp', lossless=True, method=6); print('zasłona', mn.shape, (mn > 0).mean().round(3))
# zycie.json.gz: place zabaw i boiska [x, z, kierunek, pół długości, pół szerokości, rodzaj], tory (łamane), altany działek: miejsca, w których coś się dzieje
import shapely, shapely.ops
PL, BO, TO = [], [], []
def zmapy(i):      # Prenzlau: te same rzeczy prosto z warstw mapy (plan.json ich nie ma)
    sx, sz = AR.SRODKI[i]; p = lambda g: [[(x - sx, z - sz) for x, z in shapely.geometry.polygon.orient(g, 1).exterior.coords]]
    return dict(boiska=[dict(k=q['class'], ob=p(g), sport=dict(q.get('source_tags') or []).get('sport')) for q in Z.warstwa('land_use', AR.KADRY[i]) if q['class'] in ('pitch', 'track', 'playground') for g in shapely.get_parts(q['g']) if g.geom_type == 'Polygon'],
        szyny=[[(x - sx, z - sz) for x, z in g.coords] for q in Z.warstwa('segment', AR.KADRY[i]) if q['subtype'] == 'rail' and q['class'] == 'standard_gauge' for g in shapely.get_parts(q['g'].intersection(AR.KADRY[i])) if g.geom_type == 'LineString'])
for i in range(4):
    sx, sz = AR.SRODKI[i]; d = json.load(open(f'{D}/a{i}/plan.json')) if AR.MIASTO == 'kolobrzeg' else zmapy(i); wew = lambda x, z: abs(x) <= SX / 2 and abs(z) <= SZ / 2
    for b_ in d['boiska']:
        g = shapely.Polygon(b_['ob'][0]).buffer(0); r = np.array(g.minimum_rotated_rectangle.exterior.coords)[:4] if g.area > 5 else None
        if r is None: continue
        a, c = np.linalg.norm(r[1] - r[0]), np.linalg.norm(r[2] - r[1]); e = (r[1] - r[0]) if a >= c else (r[2] - r[1]); m = r.mean(0)
        if wew(*m): (PL if b_['k'] == 'playground' else BO).append([round(float(m[0] + sx), 1), round(float(m[1] + sz), 1), round(float(np.arctan2(e[1], e[0])), 2), round(float(max(a, c) / 2), 1), round(float(min(a, c) / 2), 1), b_.get('sport') or b_['k']])
    TO += [shapely.LineString([(x + sx, z + sz) for x, z in s]) for s in d['szyny'] if len(s) > 1]
t = shapely.ops.linemerge(shapely.unary_union([shapely.set_precision(g, .1) for g in TO])); t = list(t.geoms) if hasattr(t, 'geoms') else [t]; t = sorted((g.simplify(.15) for g in t if g.length > 60), key=lambda g: -g.length)
# skład stojący przy peronie (te same miejsca co w drobne.mjs, kolej): z bliska zasłania go dokładniejszy model
G1 = [] if AR.MIASTO == 'prenzlau' else [np.array(g) + (AR.SRODKI[1][0], AR.SRODKI[1][1]) for g in json.load(open(f'{D}/a1/plan.json'))['szyny'] if len(g) > 5]; naj = None
def wzd(g, s):
    for a, b in zip(g[:-1], g[1:]):
        l = np.hypot(*(b - a))
        if s <= l: break
        s -= l
    return a + (b - a) * (s / l), float(np.arctan2(*(b - a)[::-1]))
for g in G1:
    L = np.hypot(*np.diff(g, axis=0).T).sum()
    for s in (np.arange(0, L, 6) if L > 150 else []):
        d = np.hypot(*(wzd(g, s)[0] - (-60, -748)))
        if naj is None or d < naj[0]: naj = (d, g, s)
SK = [] if naj is None else [[round(float(p[0]), 2), round(float(p[1]), 2), round(k, 4)] for p, k in (wzd(naj[1], naj[2] + (i - 1.5) * 19.2) for i in range(4))]; print('skład', SK)
# Prenzlau: drobne rzeczy stojące tam, gdzie podaje je mapa (w Kołobrzegu są w bryłach): kosze, skrzynki pocztowe, pojemniki, stojaki, słupki, przystanki, tablice
NAZP = dict(waste_basket='kosz', post_box='skrzynka', recycling='smietniki', bicycle_parking='stojak', bollard='slupek', bus_stop='przystanek', information='tablica', fire_hydrant='zasuwa', charging_station='ladowarka')
PU = dict(punkty=[[NAZP[q['class']], round(q['g'].centroid.x, 1), round(q['g'].centroid.y, 1)] for q in Z.warstwa('infrastructure', AR.CALOSC) if q['class'] in NAZP]) if AR.MIASTO == 'prenzlau' else {}
json_ = json.dumps(dict(**PU, sklad=SK, place=PL, boiska=BO, tory=[[[round(x, 1), round(z, 1)] for x, z in g.coords] for g in t]), separators=(',', ':')); gzip.GzipFile(f'{WY}/zycie.json.gz', 'wb', 9, mtime=0).write(json_.encode()); print('place zabaw', len(PL), 'boiska', len(BO), 'tory', [(round(g.length), [round(v) for v in g.coords[0]], [round(v) for v in g.coords[-1]]) for g in t[:12]])

# azury.json.gz: ażurowe balustrady mostów i kładek (zapisane przez budynki.mjs), rysuje je src/makieta/azury.js
if AR.MIASTO == 'kolobrzeg':
    AZ = [[round(v, 3) if 0 < k < 9 else round(v, 2) for k, v in enumerate(q)] for i in range(4) for q in json.load(open(f'{D}/a{i}/ludziki.json')).get('azury', [])]
    gzip.GzipFile(f'{WY}/azury.json.gz', 'wb', 9, mtime=0).write(json.dumps(dict(a=AZ), separators=(',', ':')).encode()); print('odcinki balustrad', len(AZ))
