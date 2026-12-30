# Poligon, krok 1: dane planszy w tych samych formatach co miasta (grunt, proste bryły, mapy światła, chodzenie, ruch, ludzie, okolica).
# python plansza.py <assets/poligon>
import sys, os, json, gzip, math, numpy as np, shapely
from shapely.geometry import box, LineString, Point, Polygon; from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
from PIL import Image; import uklad as U
WY = sys.argv[1]; os.makedirs(WY, exist_ok=True); S, Y, H2 = U.S, U.Y, U.S / 2; rng = np.random.default_rng(28)
def zap(n, b): gzip.GzipFile(f'{WY}/{n}.gz', 'wb', 9, mtime=0).write(b if isinstance(b, bytes) else json.dumps(b, separators=(',', ':'), ensure_ascii=False).encode()); print(n, os.path.getsize(f'{WY}/{n}.gz'))
def obraz(n, *k, q=90): Image.merge('RGB', [Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)) for a in (k if len(k) == 3 else k * 3)]).save(f'{WY}/{n}.webp', quality=q, method=6); print(n, os.path.getsize(f'{WY}/{n}.webp'))
siat = lambda n, r: np.meshgrid(-H2 + (np.arange(n) + .5) / r, -H2 + (np.arange(n) + .5) / r)
# --- drzewa, latarnie, auta
os_ = U.os_petli(); petla = Polygon(os_).exterior; DOMY = [box(d['x'][0], U.FN - U.GL if d['r'] == 'N' else U.FS, d['x'][1], U.FN if d['r'] == 'N' else U.FS + U.GL) for d in U.D]; zabud = shapely.union_all(DOMY)
jez = shapely.union_all([LineString(os_ + os_[:1]).buffer(U.W2), box(U.PX0, U.ZN - U.W2 - U.PARK, U.PX1, U.ZN + U.W2 + U.PARK), box(*U.PLACA), box(U.PLACA[2] - 1, 34, U.PX - 1, 41)]).buffer(1.5).buffer(-1.5)
wolno = lambda x, z, r=1.2: not zabud.buffer(r + 1.5).contains(Point(x, z)) and not jez.buffer(r + .4).contains(Point(x, z)) and not box(*U.PLACP).buffer(1.5).contains(Point(x, z)) and math.hypot(x - U.LAD[0], z - U.LAD[1]) > U.LAD[2] + 9
DRZ = []
def drzewo(x, z, h, g, r=None):
    if wolno(x, z) and all(math.hypot(x - d[0], z - d[2]) > (1.5 if g == 4 or d[5] == 4 else 5) for d in DRZ): DRZ.append((round(x, 1), Y, round(z, 1), round(h, 1), round(r or h * (.3 if g in (1, 3) else .36), 1), g, int(rng.integers(256))))
for x in np.arange(-84, 85, 13.0): drzewo(x, U.ZS + 8.2, 9 + rng.random() * 3, 0)      # aleja przy południowej ulicy
for z in np.arange(-14, 70, 12.5): drzewo(-U.PX - 8.2, z, 9 + rng.random() * 3, 1); drzewo(U.PX + 8.2, z, 9 + rng.random() * 3, 0)
for _ in range(900):      # sady za domami, zagajniki na skrajach
    x, z = rng.uniform(-116, 116, 2)
    if z < U.FN - U.GL - 4 or abs(x) > 101 or z > U.ZS + 14: drzewo(x, z, rng.uniform(6, 15), int(rng.choice([0, 1, 3, 5, 0])))
for _ in range(160):
    x, z = rng.uniform(-80, 80), rng.uniform(-6, 12); drzewo(x, z, rng.uniform(1.2, 2.2), 4) if rng.random() < .5 else (drzewo(x, z, rng.uniform(5, 9), 0) if abs(z - 3) < 4 and x < 30 else None)
LAT = []
for x in np.arange(-58, 60, 23.0): LAT += [(x, Y, U.ZN - U.W2 - U.PARK - .55, math.pi / 2, 5.5), (x + 11.5, Y, U.ZN + U.W2 + U.PARK + .55, -math.pi / 2, 5.5)]
for x in np.arange(-70, 80, 28.0): LAT.append((x, Y, U.ZS - U.W2 - .6, math.pi / 2, 7.5))
for z in (0, 26, 52): LAT += [(-U.PX - U.W2 - .6, Y, z, 0, 7.5), (U.PX + U.W2 + .6, Y, z, math.pi, 7.5)]
LAT += [(U.PLACP[0] - .8, Y, 18, 0, 4), (U.PLACP[2] + .6, Y, 26, math.pi, 4), (12, Y, 45, -math.pi / 2, 4), (-10.8, Y, U.FS + 6, 0, 4)]
AUTA = []
for st, z in ((1, U.ZN - U.W2 - 1.2), (-1, U.ZN + U.W2 + 1.2)):
    for x in np.arange(-59, 60, 6.1):
        if rng.random() < .62 and not (-16 < x < -5): AUTA.append((x + rng.uniform(-.3, .3), Y - U.JZ, z + rng.uniform(-.08, .08), (0 if st < 0 else math.pi) + rng.uniform(-.03, .03) + (math.pi if rng.random() < .1 else 0)))
for i in range(5):
    if i != 2: AUTA.append((U.PLACA[0] + 4 + i * 2.9, Y - U.JZ, U.PLACA[3] - 3.2, -math.pi / 2 + rng.uniform(-.03, .03)))      # parking na placu
print('drzewa', len(DRZ), 'latarnie', len(LAT), 'auta', len(AUTA))
# --- grunt: 1 asfalt, 2 krawężnik, 3 chodnik, 17 podwórze, 18 trawa, 14 park, 15 łąka
plansza = box(-H2, -H2, H2, H2); kraw = jez.buffer(.16, join_style=1) - jez; chod = shapely.union_all([jez.buffer(2.6), box(-64, U.FN - .2, 64, U.FS + .2), box(*U.PLACP).buffer(1.2), Point(U.LAD[0], U.LAD[1]).buffer(U.LAD[2]), box(U.LAD[0] - 1.5, 30, U.LAD[0] + 1.5, 80), box(-12.4, U.FS, -6.6, 16), box(-16.2, -56, -10.6, U.FN), box(-12, 14, 44, 16)]) - jez.buffer(.16, join_style=1)
podw = shapely.union_all([g.buffer(3.5, join_style=2) for g in DOMY]) - chod - jez.buffer(.17); trawa = box(-86, -26, 86, 74) - chod - jez.buffer(.16) - podw; laka = plansza - trawa - chod - jez.buffer(.16) - podw
P, K, I = [], [], []
def troj(g, kl, y):
    for bx in [box(a, b, a + 20, b + 20) for a in range(-120, 120, 20) for b in range(-120, 120, 20)]:
        for q in getattr(g.intersection(bx), 'geoms', [g.intersection(bx)]):
            if q.geom_type != 'Polygon' or q.area < 1e-3: continue
            for t in shapely.constrained_delaunay_triangles(q).geoms:
                c = np.array(t.exterior.coords)[:3]
                if (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) - (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) > 0: c = c[::-1]
                for x, z in c: I.append(len(P)); P.append((x, y, z)); K.append(kl)
for g, kl, y in ((jez, 1, Y - U.JZ), (kraw, 2, Y), (chod, 3, Y), (podw, 17, Y), (trawa, 18, Y), (laka, 15, Y)): troj(shapely.make_valid(g), kl, y)
for p in getattr(jez, 'geoms', [jez]):
    for r in [p.exterior, *p.interiors]:
        c = np.array(r.coords)
        for a, b in zip(c[:-1], c[1:]):
            o = len(P); P.extend([(a[0], Y - U.JZ, a[1]), (b[0], Y - U.JZ, b[1]), (b[0], Y, b[1]), (a[0], Y, a[1])]); K.extend([2] * 4); I.extend([o, o + 1, o + 2, o, o + 2, o + 3])
q = np.column_stack([np.round(np.array(P) * 40), K]).astype(np.int32); un, inv = np.unique(q, axis=0, return_inverse=True); t3 = inv.reshape(-1)[np.array(I)].reshape(-1, 3); t3 = t3[(t3[:, 0] != t3[:, 1]) & (t3[:, 1] != t3[:, 2]) & (t3[:, 0] != t3[:, 2])].astype(np.uint32)
b = np.array([len(un), t3.size], np.uint32).tobytes() + un.astype(np.int16).tobytes() + t3.tobytes(); zap('podloze.bin', b); zap('podloze_d.bin', b); print('grunt trójkąty', len(t3))
# --- proste bryły: domy (stary wygląd i cienie), tor, murki
W, IX = [], []
def sciana(pts, n, mat, kol, uv, ziarno=0):
    o = len(W)
    for (x, y, z), (u, v) in zip(pts, uv): W.append((x, y + Y, z, y, u, v, *n, mat, *kol, ziarno))
    for i in range(1, len(pts) - 1): IX.extend([o, o + i, o + i + 1])
def pros(x0, z0, x1, z1, h0, h1, mat, kol, zi=0, hb=None):      # hb: wysokość przy x0, gdy pochylnia
    a = h1 if hb is None else hb
    sciana([(x0, h0, z1), (x1, h0, z1), (x1, h1, z1), (x0, a, z1)], (0, 0, 1), mat, kol, [(0, -1)] * 4, zi); sciana([(x1, h0, z0), (x0, h0, z0), (x0, a, z0), (x1, h1, z0)], (0, 0, -1), mat, kol, [(0, -1)] * 4, zi)
    sciana([(x1, h0, z1), (x1, h0, z0), (x1, h1, z0), (x1, h1, z1)], (1, 0, 0), mat, kol, [(0, -1)] * 4, zi); sciana([(x0, h0, z0), (x0, h0, z1), (x0, a, z1), (x0, a, z0)], (-1, 0, 0), mat, kol, [(0, -1)] * 4, zi)
    sk = (h1 - a) / (x1 - x0); n = np.array([-sk, 1, 0]) / math.hypot(sk, 1); sciana([(x0, a, z1), (x1, h1, z1), (x1, h1, z0), (x0, a, z0)], n, mat, kol, [(0, 0)] * 4, zi)
for i, d in enumerate(U.D):
    x0, x1 = d['x']; f = U.FN if d['r'] == 'N' else U.FS; s = 1 if d['r'] == 'N' else -1; t = f - s * U.GL; h = U.wysG(d); m = 3 if d['m'] == 'c' else 0; k = d['k']; zi = (i * 37) % 140; p = d['p']; n = d['prz']; L = [(x0, f), (x1, f)] if s > 0 else [(x1, f), (x0, f)]; (xa, _), (xb, _) = L
    sciana([(xa, 0, f), (xb, 0, f), (xb, p, f), (xa, p, f)], (0, 0, s), 2 if 's' in d['par'] else m, k, [(0, 0), (n, 0), (n, 1), (0, 1)], zi); sciana([(xa, p, f), (xb, p, f), (xb, h, f), (xa, h, f)], (0, 0, s), m, k, [(0, 1), (n, 1), (n, d['n'] + .17), (0, d['n'] + .17)], zi)
    sciana([(xb, 0, t), (xa, 0, t), (xa, h, t), (xb, h, t)], (0, 0, -s), m, k, [(0, 0), (n, 0), (n, d['n'] + .1), (0, d['n'] + .1)], zi)
    for x, nx in ((x0, -1), (x1, 1)): zz = (f, t) if (nx > 0) == (s > 0) else (t, f); sciana([(x, 0, zz[0]), (x, 0, zz[1]), (x, h, zz[1]), (x, h, zz[0])], (nx, 0, 0), 4 if m == 3 else 1, k, [(0, -1)] * 4, zi)
    kd = (150, 78, 58) if d['d'] == 's' else (92, 96, 104); zm = (f + t) / 2
    if d['d'] == 'p': sciana([(x0, h, max(f, t)), (x1, h, max(f, t)), (x1, h, min(f, t)), (x0, h, min(f, t))], (0, 1, 0), 7, (120, 118, 114), [(0, 0)] * 4, zi)
    else:
        prof = [(f + s * .35, h), (zm, h + 4.6), (t - s * .35, h)] if d['d'] == 's' else [(f + s * .1, h), (f - s * 1.5, h + 2.7), (zm, h + 4.1), (t + s * 1.5, h + 2.7), (t - s * .1, h)]
        for (z0, y0), (z1, y1) in zip(prof[:-1], prof[1:]): v = np.array([0, abs(z1 - z0), (y1 - y0) * (-1 if z1 > z0 else 1)]); v = v / np.linalg.norm(v); l = math.hypot(z1 - z0, y1 - y0); w = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)]; w = w if z0 > z1 else w[::-1]; uv = [(0, 0), (x1 - x0, 0), (x1 - x0, l), (0, l)]; sciana(w, v, 6, kd, uv if z0 > z1 else uv[::-1], zi)
        for x, nx in ((x0, -1), (x1, 1)): g = [(x, y, z) for z, y in prof]; g = g if (nx > 0) != (s > 0) else g[::-1]; sciana(g, (nx, 0, 0), 4 if m == 3 else 1, k, [(0, -1)] * len(g), zi)
n0 = len(IX)
for a, bz, c, e, h in U.TOR: pros(a, bz, c, e, 0, h if not isinstance(h, tuple) else h[1], 7, (176, 172, 164), 9, h[0] if isinstance(h, tuple) else None)
for x, z in U.SLUP: pros(x - .09, z - .09, x + .09, z + .09, 0, 1.15, 5, (150, 60, 40), 3)
for a, bz, c, e, h in U.MURY: pros(a, bz, c, e, 0, h, 4, (160, 96, 74), 5)
W = np.array(W, float); a = np.column_stack([np.round(W[:, :3] * 40), np.round(W[:, 3] * 40), np.round(W[:, 4:6] * 128), np.round(W[:, 6:9] * 127), W[:, 9:]]).astype(np.int32); IX = np.array(IX, np.uint32)
zap('bryly.bin', np.array([len(a), len(IX), len(IX), len(IX)], np.uint32).tobytes() + a[:, :4].astype(np.int16).tobytes() + a[:, 4:6].astype(np.int16).tobytes() + a[:, 6:10].astype(np.int8).tobytes() + a[:, 10:14].astype(np.uint8).tobytes() + IX.tobytes())
# --- światło otoczenia z mapy wysokości: widoczność nieba w czterech stronach na 12 piętrach
R = 2; N = S * R; X, Z = siat(N, R); HH = np.zeros((N, N), np.float32); dom = np.zeros((N, N), bool)
for d in U.D: f, s = (U.FN, 1) if d['r'] == 'N' else (U.FS, -1); m = (X > d['x'][0]) & (X < d['x'][1]) & ((f - Z) * s > 0) & ((f - Z) * s < U.GL); dom |= m; HH[m] = (U.wysG(d) + (0 if d['d'] == 'p' else 4.4) * (1 - np.abs((f - Z) * s - U.GL / 2) / (U.GL / 2)))[m]
bry = HH.copy(); HH = np.maximum(HH, U.tor(X, Z)); HD = HH.copy()
for x, _, z, h, r, g, _ in DRZ:
    if g != 4: m = np.hypot(X - x, Z - z) < r; HD[m] = np.maximum(HD[m], h * .55)
KR = 32
def widok(hp, krok=1):      # hp: wysokość punktu nad gruntem; zwraca 4 ćwiartki nieba (ważone cosinusem nie są, sama jasność)
    out = np.zeros((4, N // krok, N // krok), np.float32); wag = np.zeros(4); yy, xx = np.mgrid[0:N:krok, 0:N:krok]; h0 = hp if np.isscalar(hp) else hp[::krok, ::krok]
    for k in range(KR):
        a = (k + .5) / KR * 2 * math.pi; c, s = math.cos(a), math.sin(a); t = np.zeros(xx.shape, np.float32); r = 1.0
        while r < 130: i, j = np.clip((xx + c * r).astype(int), 0, N - 1), np.clip((yy + s * r).astype(int), 0, N - 1); t = np.maximum(t, (HD[j, i] - h0) / (r / R)); r = r * 1.18 + .4
        v = 1 - t / np.sqrt(1 + t * t)
        for q, w in enumerate((max(c, 0), max(-c, 0), max(s, 0), max(-s, 0))): out[q] += v * w; wag[q] += w
    return out / wag[:, None, None]
nb = widok(HH + .1).mean(0); nr = edt(dom, return_distances=False, return_indices=True); nb = gaussian_filter(nb[nr[0], nr[1]], .7); obraz('niebo', nb * 255)
at = np.zeros((6 * 120, 8 * 120), np.float32); kr = 4; dk = dom[2::4, 2::4]; ni = edt(dk, return_distances=False, return_indices=True)
for l in range(12):
    v = widok(1.25 + 2.5 * l, kr); zaj = HH[2::4, 2::4] > 1.25 + 2.5 * l; ni = edt(zaj, return_distances=False, return_indices=True)
    for q in range(4): n = q * 12 + l; at[n // 8 * 120:n // 8 * 120 + 120, n % 8 * 120:n % 8 * 120 + 120] = v[q][ni[0], ni[1]]
obraz('objetosc', at * 255)
x1, z1 = siat(S, 1); lam = np.zeros((S, S))
for x, _, z, k, h in LAT: q = np.hypot(x1 - x - math.cos(k) * h * .19, z1 - z - math.sin(k) * h * .19); lam += (1 / (1 + (q / h) ** 2) ** 1.5) * np.clip(1 - q / (h * 4), 0, 1)
sz = lambda s, m: (lambda a: a / a.std() * m)(gaussian_filter(rng.standard_normal((S, S)), s)); obraz('mapa', np.zeros((S, S)), lam * 190, 128 + sz(2.2, 38) + sz(14, 34))
kol = np.zeros((S, S, 3)); pk = shapely.points(x1, z1)
for g, c in ((laka, (112, 116, 66)), (trawa, (92, 110, 60)), (podw, (146, 138, 120)), (chod, (150, 146, 138)), (jez, (92, 92, 94)), (kraw, (150, 146, 138)), (zabud, (140, 130, 120))): m = shapely.contains(g, pk); kol[m] = c
kol[kol.sum(2) == 0] = (110, 114, 70); kol *= (1 + (sz(1.1, .05) + sz(6, .06)))[..., None]; obraz('grunt', *np.moveaxis(kol, 2, 0))
# --- chodzenie i jazda
r4 = 4; x4, z4 = siat(S * r4, r4); f = shapely.contains(zabud, shapely.points(x4, z4)); o = np.where(f, -edt(f), edt(~f)) / r4
okr = [(d[0], d[2], max(.28, min(.6, .03 * d[3])) if d[5] != 4 else max(.4, d[4] * .7)) for d in DRZ] + [(l[0], l[2], .16) for l in LAT]
for x, z, r in okr: o = np.minimum(o, np.hypot(x4 - x, z4 - z) - r)
oa = o.copy()      # auta stoją osobno: są ruchome, ale piesi mają je omijać
for x, _, z, k in AUTA: c, s = math.cos(k), math.sin(k); u, v = np.abs((x4 - x) * c + (z4 - z) * s) - 2.15, np.abs(-(x4 - x) * s + (z4 - z) * c) - .92; oa = np.minimum(oa, np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0))
sr = lambda a, n: (a[n // 2 - 1::n, n // 2 - 1::n] + a[n // 2::n, n // 2 - 1::n] + a[n // 2 - 1::n, n // 2::n] + a[n // 2::n, n // 2::n]) / 4
jd = shapely.contains(jez, pk); kl = np.where(jd, 1, np.where(shapely.contains(chod, pk) | shapely.contains(podw, pk) | shapely.contains(kraw, pk) | shapely.contains(zabud, pk), 2, 3)).astype(np.uint8)
fl = np.round(U.tor(x1, z1) / .05).astype(np.uint8); zap('chod.bin', np.array([-120, -120, S, S], np.int32).tobytes() + np.round(np.clip(sr(oa, 4), -4, 4) / .05).astype(np.int8).tobytes() + fl.tobytes() + kl.tobytes())
oz = np.where(f, -edt(f), edt(~f)) / r4
for a, bz, c, e, h in U.MURY: q = np.maximum(np.maximum(a - x4, x4 - c), np.maximum(bz - z4, z4 - e)); oz = np.minimum(oz, q)
T = np.round(np.clip(sr(oz, 2), -2.5, 2.5) / .02).astype(np.int8); zap('jazda.bin', np.array([-120, -120, 15, 15, 225], np.int32).tobytes() + np.arange(225, dtype=np.uint16).tobytes() + b'\0' * (-450 % 4) + T.reshape(15, 32, 15, 32).transpose(0, 2, 1, 3).tobytes())
x2, z2 = siat(N, 2); p2 = shapely.points(x2, z2); ro = np.where(shapely.contains(laka, p2), 3, np.where(shapely.contains(trawa, p2), 1, 0)); w = np.array([0, 5, 0, 11])[ro] * np.clip((edt(ro > 0) * .5 - .25) / .7, 0, 1) * (sr(o, 2) > .12); w = np.round(w).astype(np.uint8); zap('zielen.bin', np.where(w > 0, ro * 16 + w, 0).astype(np.uint8).tobytes())
obraz('przeszkody', np.maximum(HD, 0)[::2, ::2] / .35, q=95); obraz('zaslona', np.where(bry > 3, bry + Y, 0)[::4, ::4] / .4, q=100)
# --- ludzie: sieć chodników
WE, KR_ = [], []
def w(x, z):
    for i, q in enumerate(WE):
        if math.hypot(q[0] - x, q[1] - z) < .3: return i
    WE.append([round(x, 1), round(z, 1)]); return len(WE) - 1
def e(a, b, k, u, p=()): KR_.append([w(*a), w(*b), k, u, [round(v * 10) for q in p for v in q]])
zn, zs = U.ZN - U.W2 - U.PARK - 1.8, U.ZN + U.W2 + U.PARK + 1.8; XS = [-66, -40, -13.4, -9.5, 20, 44, 66]
for a, b in zip(XS[:-1], XS[1:]): e((a, zn), (b, zn), 1, 0); e((a, zs), (b, zs), 1, 0)
for x in (-66, -9.5, 66): e((x, zn), (x, zs), 2, 0)
ob = Polygon(os_).buffer(-U.W2 - 1.5); wz = lambda L, a, b: [L.interpolate(s).coords[0] for s in np.linspace(L.project(Point(a)), L.project(Point(b)), 14)]
for (a, b), kier in (((66, zs), (70, 72.5)), 1), (((-70, 72.5), (-66, zs)), 1): c = ob.exterior; s0, s1 = c.project(Point(a)), c.project(Point(b)); s1 += c.length if (s1 < s0) else 0; dl = s1 - s0; ds = dl if dl < c.length / 2 else dl - c.length; e(a, b, 1, 1, [c.interpolate((s0 + ds * t) % c.length).coords[0] for t in np.linspace(.04, .96, 24)])
e((-70, 72.5), (U.LAD[0], 72.5), 1, 1); e((U.LAD[0], 72.5), (13, 72.5), 1, 1); e((13, 72.5), (70, 72.5), 1, 1); e((U.LAD[0], 72.5), (U.LAD[0], 42), 0, 2)
e((-9.5, zs), (-9.5, 15), 0, 2); e((-9.5, 15), (13, 15), 3, 2); e((13, 15), (34, 15), 3, 2); e((34, 15), (34, 45.5), 3, 2); e((34, 45.5), (13, 45.5), 3, 2); e((13, 45.5), (-9.5, 45.5), 3, 2); e((-9.5, 45.5), (-9.5, 15), 3, 2); e((13, 45.5), (13, 72.5), 0, 2); e((-13.4, zn), (-13.4, -55), 0, 0)
for (a, b) in zip(os_[::14], os_[14::14] + [os_[0]]): i = os_.index(a); e(a, b, 10, 0 if abs(a[1] - U.ZN) < 1 else 1, os_[i + 1:i + 14])
st = lambda x, z, k, h=1.0: [round(x, 2), Y, round(z, 2), round(k, 2), int(rng.integers(9)), int(rng.integers(2)), round(h, 2)]
O_ = [st(-24.5, U.FN + 1.0, 1.4), st(-23.3, U.FN + 1.1, 2.0, .97), st(1.2, U.FS - 1.0, -1.2, 1.03), st(-1.0, U.FN + 1.1, .9), st(20, U.FS - 1.1, -1.7, .98), st(13.5, 44.8, -1.3), st(14.6, 44.6, -2.0, 1.02), st(-8, 25, .3, 1.0), st(33, 33, 3.0, .96), st(-33, 44, -1.9, 1.02)]
LAW = [(-18, zs + 1.1, -math.pi / 2), (6, zs + 1.1, -math.pi / 2), (-36, zn - 1.1, math.pi / 2), (0, 46.6, -math.pi / 2), (8, 46.6, -math.pi / 2), (24, 46.6, -math.pi / 2), (-30, 71.2, math.pi / 2)]
MJ = []; SZ_ = []
for d in U.D:
    f, s = (U.FN, 1) if d['r'] == 'N' else (U.FS, -1); b = (d['x'][1] - d['x'][0]) / d['prz']; grupy = []; i = 0
    while i < d['prz']:
        if d['par'][i] == 's': j = i; 
        else: i += 1; continue
        while j < d['prz'] and d['par'][j] == 's': j += 1
        grupy.append((i, j)); i = j
    for nz, (i, j) in zip(d['szyld'], grupy): x = d['x'][0] + b * (i + j) / 2; MJ.append([nz, 'shop' if 'Kaw' not in nz and 'Bar' not in nz and 'Pizz' not in nz else 'cafe', round(x), round(f), 'ul. Próbna']); SZ_.append([0, round(x, 2), round(d['p'] - .62, 2), round(f + s * .17, 2), round(s * math.pi / 2, 3), round(min(b * (j - i) * .8, .34 * len(nz) + .6), 2), .52, nz, int(rng.integers(6))])
SZ_ += [[1, -66.5, 2.4, zn + 1.2, .8, 1.1, .3, 'ul. Próbna', 0], [1, 67, 2.4, zs - 1.2, -2.2, 1.1, .3, 'ul. Próbna', 0], [1, 13.8, 2.4, 71.5, 1.57, 1.5, .3, 'ul. Zapętlona', 0]]
zap('piesi.json', dict(o=O_, l=[[round(x, 2), Y, round(z, 2), round(k, 3)] for x, z, k in LAW], kl=["footway", "sidewalk", "crosswalk", "pedestrian", "path", "steps", "living_street", "residential", "service", "cycleway", "road"], n=WE, naz=['ul. Próbna', 'ul. Zapętlona', 'Plac Ćwiczeń'], e=KR_, m=MJ)); zap('szyldy.json', dict(s=SZ_))
PK = [['kosz', -20, zs + .9], ['kosz', 30, zn - .8], ['stojak', -38, zs + .8], ['skrzynka', 22, zs + .8], ['tablica', -8, 13], ['przystanek', 40, 71.8], ['kosz', 4, 46.6], ['stojak', 32.5, 40], *[['slupek', -15.4 + i * 1.3, U.FN + .5] for i in range(4)], *[['slupek', -11.6 + i * 1.4, U.FS - .5] for i in range(4)], ['ladowarka', 52, 62.8]]
zap('zycie.json', dict(punkty=PK, sklad=[], place=[], boiska=[], tory=[])); zap('rozbijane.json', [[], [], [], []])
ZNA = []
for (a, b) in zip(os_, os_[1:] + os_[:1]):
    if len(ZNA) * 5 < os_.index(a): ZNA.append([(a[0] + b[0]) / 2, Y - U.JZ + .02, (a[1] + b[1]) / 2, math.atan2(b[1] - a[1], b[0] - a[0]), 2.6, .13])
for x in (-66, -9.5, 66):
    for t in np.arange(-3, 3.1, 1.0): ZNA.append([x, Y - U.JZ + .02, U.ZN + t, 0, 3.2, .5])
for i in range(6): ZNA.append([U.PLACA[0] + 2.55 + i * 2.9, Y - U.JZ + .02, U.PLACA[3] - 3, math.pi / 2, 5, .12])
pl = [[round(float(v), 2) for v in q] for q in ZNA]; k0 = 200; tp = os_[k0:] + os_[:k0 + 1]
zap('plan.json', dict(srodek=[0, 0], znaki=pl, rozmiar=[S, S], H=[[Y] * 25] * 25, drzewa=DRZ, latarnie=[[round(float(v), 2) for v in l] for l in LAT], auta=[[round(float(v), 2) for v in l] for l in AUTA], trasy=[], lodzie=[], jezioro=[], trzcina=[], punkty={}, ulice=[dict(n='ul. Próbna', g=[[-76, U.ZN], [76, U.ZN]]), dict(n='ul. Zapętlona', g=[[-76, U.ZS], [76, U.ZS]])]))
kw = [[H2, -H2], [H2, H2], [-H2, H2], [-H2, -H2]]; br = [c for a, b in zip(kw, kw[1:] + kw[:1]) for c in ([a[0] + (b[0] - a[0]) * i / 60, Y - 0, a[1] + (b[1] - a[1]) * i / 60] for i in range(60))]
json.dump(dict(zarys=kw, srodki=[[0, 0]], kadry=[kw], brzeg=[[c[0], c[2], Y, 0] for c in br], trasy=[dict(g=0, z=1, n=5, b=1.75, v=8.0, p=[[round(x, 2), Y - U.JZ, round(z, 2)] for x, z in tp])]), open(f'{WY}/obrys.json', 'w'), separators=(',', ':'))
json.dump(dict(y=Y, jz=U.JZ, px=U.PX, zn=U.ZN, zs=U.ZS, r=U.R, w=U.W2, bok=[[U.PX0, U.ZN - U.W2 - U.PARK, U.PX1, U.ZN + U.W2 + U.PARK], list(U.PLACA), [U.PLACA[2] - 1, 34, U.PX - 1, 41]], tor=[[*q[:4], *(q[4][:2] if isinstance(q[4], tuple) else (q[4], q[4]))] for q in U.TOR], slup=U.SLUP, mury=U.MURY, pach=U.PACH), open(f'{WY}/poligon.json', 'w'), separators=(',', ':'))
# --- okolica: łąki, pola i zagajniki po horyzont, kilka domów
xs = np.linspace(-2000, 2000, 201); xx, zz = np.meshgrid(xs, xs); od = np.maximum(np.abs(xx), np.abs(zz)); fal = gaussian_filter(rng.standard_normal((201, 201)), 9); fal = fal / fal.std(); HO = Y + fal * 5 * np.clip((od - 180) / 600, 0, 1) + 14 * np.clip((od - 900) / 1100, 0, 1) ** 2; HO = np.where(od <= 140, Y, HO)
las = gaussian_filter(rng.standard_normal((1000, 1000)), 22); las = las / las.std() > 1.05; cx, cz = np.meshgrid(-2000 + (np.arange(1000) + .5) * 4, -2000 + (np.arange(1000) + .5) * 4); co = np.maximum(np.abs(cx), np.abs(cz)); las &= co > 170
def wO(x, z): u, v = (x + 2000) / 20, (z + 2000) / 20; i, j = np.minimum(u.astype(int), 199), np.minimum(v.astype(int), 199); a, b = u - i, v - j; return (HO[j, i] * (1 - a) + HO[j, i + 1] * a) * (1 - b) + (HO[j + 1, i] * (1 - a) + HO[j + 1, i + 1] * a) * b
cand = rng.uniform(-1300, 1300, (60000, 2)); i, j = ((cand[:, 0] + 2000) / 4).astype(int), ((cand[:, 1] + 2000) / 4).astype(int); mx = np.abs(cand).max(1); ok = (las[j, i] | (rng.random(len(cand)) < .012)) & (mx > 126); cand = cand[ok]; cand = cand[np.argsort(np.abs(cand).max(1))][:4200]; h = rng.uniform(7, 19, len(cand)); DO = np.column_stack([cand[:, 0], wO(cand[:, 0], cand[:, 1]), cand[:, 1], h, h * .34, rng.choice([0, 1, 3], len(cand), p=[.5, .3, .2]), rng.integers(0, 256, len(cand))]).astype(np.float32)
dz = (np.maximum(np.abs(xs[:-1] + 10)[None, :], np.abs(xs[:-1] + 10)[:, None]) < 120).astype(np.uint8)
zap('okolica.bin', np.array([201, 201, len(DO), 0], np.uint32).tobytes() + xs.astype(np.float32).tobytes() * 2 + HO.astype(np.float32).tobytes() + DO.tobytes() + dz.tobytes())
g = 1024; ax = (np.arange(g) + .5) / g * 4000 - 2000; gx, gz = np.meshgrid(ax, ax); ang = .35; u, v = gx * math.cos(ang) + gz * math.sin(ang), -gx * math.sin(ang) + gz * math.cos(ang); pu, pv = np.floor(u / 210 + .5 * (np.floor(v / 130) % 2)), np.floor(v / 130); hs = np.modf(np.abs(np.sin(pu * 12.98 + pv * 78.2) * 43758.5))[0]; pal = np.array([(118, 124, 70), (150, 140, 84), (104, 116, 62), (134, 116, 82), (126, 134, 74)]); ko = pal[(hs * 5).astype(int)].astype(float); sk = np.minimum(np.abs(np.modf(np.abs(u / 210 + .5 * (np.floor(v / 130) % 2)))[0] - .5), 1); ko *= (1 + .05 * np.sin(v * 1.4))[..., None]
bl = np.clip((np.maximum(np.abs(gx), np.abs(gz)) - 150) / 60, 0, 1)[..., None]; ko = ko * bl + np.array((112, 116, 66)) * (1 - bl); lm = np.asarray(Image.fromarray(las).resize((g, g)))[..., None]; ko = np.where(lm, (62, 74, 42), ko); nz = gaussian_filter(rng.standard_normal((g, g)), 1.5); ko *= (1 + nz / nz.std() * .05)[..., None]; obraz('okolica', *np.moveaxis(ko, 2, 0))
W, IX = [], []; Y0 = Y
for _ in range(70):
    x, z = rng.uniform(-900, 900, 2)
    if max(abs(x), abs(z)) < 190: continue
    y = float(wO(np.array([x]), np.array([z]))[0]) - Y; a, c, h = rng.uniform(8, 14), rng.uniform(7, 9), rng.uniform(4, 7); k = tuple(rng.integers(170, 230, 3)); zi = int(rng.integers(140)); x0, x1, z0, z1 = x - a / 2, x + a / 2, z - c / 2, z + c / 2; o = len(W)
    sciana([(x0, y - 1, z1), (x1, y - 1, z1), (x1, y + h, z1), (x0, y + h, z1)], (0, 0, 1), 0, k, [(0, 0), (4, 0), (4, 2), (0, 2)], zi); sciana([(x1, y - 1, z0), (x0, y - 1, z0), (x0, y + h, z0), (x1, y + h, z0)], (0, 0, -1), 0, k, [(0, 0), (4, 0), (4, 2), (0, 2)], zi)
    for xq, nx in ((x0, -1), (x1, 1)): q = [(xq, y - 1, z1), (xq, y - 1, z0), (xq, y + h, z0), (xq, y + h + 3, z), (xq, y + h, z1)]; sciana(q if nx > 0 else q[::-1], (nx, 0, 0), 1, k, [(0, -1)] * 5, zi)
    for s in (1, -1): q = [(x0, y + h, z + s * c / 2), (x1, y + h, z + s * c / 2), (x1, y + h + 3, z), (x0, y + h + 3, z)]; n = np.array([0, c / 2, 3 * s]); sciana(q if s > 0 else q[::-1], n / np.linalg.norm(n), 6, (150, 80, 60), [(0, 0), (a, 0), (a, 5), (0, 5)], zi)
    for i in range(o, len(W)): W[i] = (*W[i][:3], W[i][3] - y, *W[i][4:])
W = np.array(W, float); a = np.column_stack([np.round(W[:, :3] * 16), np.round(W[:, 3] * 40), np.round(W[:, 4:6] * 128), np.round(W[:, 6:9] * 127), W[:, 9:]]).astype(np.int32); IX = np.array(IX, np.uint32)
zap('okolica_bryly.bin', np.array([len(a), len(IX), len(IX), len(IX)], np.uint32).tobytes() + a[:, :4].astype(np.int16).tobytes() + a[:, 4:6].astype(np.int16).tobytes() + a[:, 6:10].astype(np.int8).tobytes() + a[:, 10:14].astype(np.uint8).tobytes() + IX.tobytes())
obraz('okolica_mapa', np.zeros((1000, 1000)), las * 12 / .35, np.zeros((1000, 1000)))
