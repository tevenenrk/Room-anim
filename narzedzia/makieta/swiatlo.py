# Makiety miast, krok 3: drzewa, latarnie, auta, łódki, wypiekane światło otoczenia i spakowanie podłoża.
# python swiatlo.py <katalog roboczy> <katalog assets/makieta>
import sys, json, math, pickle, numpy as np, shapely
from PIL import Image, ImageDraw; from scipy.ndimage import distance_transform_edt, gaussian_filter, maximum_filter; from shapely.geometry import LineString, Point
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); sys.path.insert(1, __import__('os').path.join(sys.path[0], '..', 'kolobrzeg')); import arkusz as AR
D, WY = sys.argv[1:3]; plan = json.load(open(f'{D}/plan.json')); Q = pickle.load(open(f'{D}/klasy.pkl', 'rb')); kl = Q['kl']; SX, SZ = AR.SX, AR.SZ; KOL = AR.MIASTO == 'kolobrzeg'; R = 2; W, H = SX * R, SZ * R; rng = np.random.default_rng(1945)
d = np.load(f'{D}/podloze.npz'); P, K, TH = d['P'], d['K'], d['H']
def rast(g, wart=1):
    im = Image.new('L', (W, H)); dr = ImageDraw.Draw(im)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.is_empty: continue
        f = lambda r: [((x + SX/2) * R - .5, (z + SZ/2) * R - .5) for x, z in r.coords]
        dr.polygon(f(p.exterior), fill=wart); [dr.polygon(f(i), fill=0) for i in p.interiors]
    return np.asarray(im) > 0
gz, gx = np.mgrid[0:H, 0:W]; KR0 = SX / (TH.shape[1] - 1); u = np.clip((gx + .5) / R / KR0, 0, TH.shape[1] - 1.0001); v = np.clip((gz + .5) / R / KR0, 0, TH.shape[0] - 1.0001); i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
T = np.where(a >= b, TH[j, i] + a * (TH[j, i+1] - TH[j, i]) + b * (TH[j+1, i+1] - TH[j, i+1]), TH[j, i] + b * (TH[j+1, i] - TH[j, i]) + a * (TH[j+1, i+1] - TH[j+1, i])).astype(np.float32)
del u, v, i, j, a, b, gx, gz
woda = rast(kl['woda']) | (rast(kl['morze']) if 'morze' in kl else False); T[woda] = np.maximum(T[woda] - .8, 14.0).clip(None, None)
# --- wysokości brył z gotowej siatki
B = open(f'{WY}/bryly.bin', 'rb').read(); nv, ni = np.frombuffer(B, np.uint32, 2); p4 = np.frombuffer(B, np.int16, nv * 4, 16).reshape(-1, 4); ii = np.frombuffer(B, np.uint32, ni, 16 + nv * 20).reshape(-1, 3); X = p4[:, :3].astype(np.float32) / 40; nor = np.frombuffer(B, np.int8, nv * 4, 16 + nv * 12).reshape(-1, 4)
up = nor[ii[:, 0], 1] > 25; tr = X[ii[up]]; tr = tr[np.argsort(tr[:, :, 1].mean(1))]; im = Image.new('F', (W, H), 0); dr = ImageDraw.Draw(im)
for t in tr: dr.polygon([((q[0] + SX/2) * R - .5, (q[2] + SZ/2) * R - .5) for q in t], fill=float(t[:, 1].mean()))
bry = np.asarray(im); Z = np.maximum(T, bry); jest = bry > T + 1.2; print('zabudowane', jest.mean().round(3))
# --- drzewa: gatunek 0 kuliste, 1 wysokie, 2 topola, 3 iglaste, 4 krzew, 5 wierzba
zak = {n: rast(g) for n, g in kl.items() if not g.is_empty}; nic = np.zeros((H, W), bool); z = lambda n: zak.get(n, nic); jezd = z('asfalt') | z('kraweznik') | z('bruk'); twarde = jezd | z('chodnik') | z('sciezka') | woda | jest | z('boisko') | z('plyty') | z('tartan') | z('tory') | z('glazy') | z('plaza')
odb = distance_transform_edt(~jest) / R; odj = distance_transform_edt(~jezd) / R; odw = distance_transform_edt(~woda) / R; wod = distance_transform_edt(woda) / R; zajete = np.zeros((H, W), bool); DRZ = []
ODR = distance_transform_edt(np.pad(rast(AR.KADR_A), 1))[1:-1, 1:-1] / R      # metry do krawędzi arkusza
wew = lambda x, y, m=2.: abs(x) < SX/2 - m and abs(y) < SZ/2 - m and ODR[px(x, y)] > m
def px(x, y): return int(np.clip((y + SZ/2) * R, 0, H - 1)), int(np.clip((x + SX/2) * R, 0, W - 1))
def sadz(x, y, h, g, r=None, sila=False):
    if not wew(x, y, 2.5): return False
    j, i = px(x, y); r = r or h * .34
    if not sila and (twarde[j, i] or odb[j, i] < min(r * .75, 3) or zajete[j, i]): return False
    if jest[j, i] or woda[j, i] or odb[j, i] < 1: return False
    if jezd[j, i]: return False
    m = max(1, int(r * R * .85)); zajete[max(0, j-m):j+m+1, max(0, i-m):i+m+1] = True; DRZ.append((x, float(T[j, i]), y, h, r, g, int(rng.integers(256)))); return True
# prawdziwe drzewa: korony z różnicy powierzchni i gruntu, bez budynków, murów, pomostów i aut
from skimage.feature import peak_local_max; from skimage.segmentation import watershed; from scipy.ndimage import binary_dilation, binary_opening, sum_labels, mean as srednia
UR = np.load(f'{D}/urzad.npz'); NAD, ZIE, FOTO = UR['N'], UR['V'].astype(np.float32), UR['C'].astype(np.float32) if 'C' in UR else np.zeros((H, W, 3), np.float32); ob = nic.copy()
for g in Q['budynki']: ob |= rast(g.buffer(.9, join_style=2)) if g.area > 900 else False
im = Image.new('L', (W, H)); dr = ImageDraw.Draw(im)
for g in Q['budynki'] + Q.get('wiad', []): dr.polygon([((x + SX/2) * R - .5, (y + SZ/2) * R - .5) for x, y in g.exterior.coords], fill=255)
ob |= binary_dilation(np.asarray(im) > 0, iterations=2); im = Image.new('L', (W, H)); dr = ImageDraw.Draw(im)
for l in plan['linie']:
    if l['k'] in ('city_wall', 'pier'): dr.line([((x + SX/2) * R, (y + SZ/2) * R) for x, y in l['g']], fill=255, width=8)
ob |= np.asarray(im) > 0; Ns = gaussian_filter(np.where(ob, 0, NAD), 1.0); kor = (Ns > 2.3) & ~ob & ((ZIE > -9) | (Ns > 5)); kor = binary_opening(kor, iterations=1); G2 = gaussian_filter(np.where(kor, Ns, 0), 2.0)
sz = peak_local_max(G2, min_distance=4, threshold_abs=2.0, labels=kor.astype(int), exclude_border=False); zn = np.zeros((H, W), np.int32); zn[sz[:, 0], sz[:, 1]] = np.arange(1, len(sz) + 1); LB = watershed(-G2, zn, mask=kor); nr = np.arange(1, len(sz) + 1); pow_ = sum_labels(np.ones_like(LB), LB, nr) / R**2; zi = srednia(ZIE, LB, nr); cz = srednia(FOTO[..., 0] - FOTO[..., 1], LB, nr); wys_ = Ns[sz[:, 0], sz[:, 1]]; print('korony', len(sz), 'powierzchnia', round(kor.sum() / R**2))
for q in np.argsort(-wys_):
    j, i = sz[q]; h = float(np.clip(wys_[q] * 1.04, 2.6, 32)); r = float(np.clip(math.sqrt(pow_[q] / math.pi) * 1.08, 1.1, min(h * .47, 6.8)))
    if pow_[q] < 2.5: continue
    x, y = (i + .5) / R - SX/2, (j + .5) / R - SZ/2
    if not wew(x, y, 2) or wod[j, i] > 2.5 or jest[j, i]: continue
    sm = r / h; g = 2 if h > 13 and sm < .17 else 3 if zi[q] > 24 and h > 6 and sm < .27 and cz[q] < 2 else 5 if odw[j, i] < 9 and h < 15 and sm > .33 and rng.random() < .5 else 1 if sm < .30 else 0
    if h < 3.4: g = 4
    DRZ.append((x, float(T[j, i]), y, h, r, g, int(rng.integers(256)))); m = int(r * R * .8) + 1; zajete[max(0, j-m):j+m+1, max(0, i-m):i+m+1] = True
szum = gaussian_filter(rng.standard_normal((H // 8, W // 8)), 5); szum = np.kron(szum / szum.std(), np.ones((8, 8)))[:H, :W]
# krzewy: niska zieleń widoczna w pomiarze
ni = gaussian_filter(np.where(ob, 0, NAD), 1.2); nk = (ni > .75) & (ni <= 2.3) & ~ob & (ZIE > 6) & ~twarde & ~zajete; k2 = peak_local_max(np.where(nk & (ODR > 2), ni, 0), min_distance=5, threshold_abs=.75, exclude_border=6); k2 = k2[np.argsort(-ni[k2[:, 0], k2[:, 1]])][:2600]
for j, i in k2: DRZ.append(((i + .5) / R - SX/2, float(T[j, i]), (j + .5) / R - SZ/2, float(ni[j, i] * 1.15), float(np.clip(ni[j, i] * .75, .6, 1.6)), 4, int(rng.integers(256))))
if __import__('os').path.exists(f'{D}/sadz.json'):      # drzewka i krzewy w donicach, dopisane przez budynki.mjs (stoją na twardym, więc poza zwykłym sadzeniem)
    for x, z, dy, h, r, g in json.load(open(f'{D}/sadz.json')):
        if abs(x) < SX/2 - 1 and abs(z) < SZ/2 - 1: j, i = px(x, z); DRZ.append((x, float(T[j, i]) + dy, z, h, r, g, int(abs(x * 7 + z * 13)) % 256))
DR = np.array(DRZ); print('drzewa', len(DR), np.bincount(DR[:, 5].astype(int)))
# --- latarnie
LAT = []; bl = np.zeros((H // 8 + 1, W // 8 + 1), bool)
def lampa(x, y, k, h):
    if not wew(x, y, 5): return
    j, i = px(x, y)
    if jezd[j, i] or jest[j, i] or woda[j, i] or bl[j // 8, i // 8]: return
    bl[max(0, j // 8 - 2):j // 8 + 3, max(0, i // 8 - 2):i // 8 + 3] = True; LAT.append((x, float(T[j, i]), y, k, h))
if KOL:      # latarnie stoją tam, gdzie na mapie; te bez zaznaczenia dostawione przy ulicach
    for q in plan['punkty']:
        if q['k'] == 'street_lamp':
            b = min(((LineString(l['g']).distance(Point(q['x'], q['z'])), l) for l in plan['drogi'] if abs(l['g'][0][0] - q['x']) + abs(l['g'][0][1] - q['z']) < 400), key=lambda t: t[0] - (1.5 if t[1]['k'] in ('primary', 'tertiary') else 0), default=(9, None)); k = 0.
            if b[1]: L = LineString(b[1]['g']); e = L.interpolate(L.project(Point(q['x'], q['z']))); k = math.atan2(e.y - q['z'], e.x - q['x'])
            lampa(q['x'], q['z'], k, 4 if Q['star'].contains(Point(q['x'], q['z'])) else 7.5 if b[1] and b[1]['k'] in ('primary', 'tertiary', 'secondary') else 5.5 if b[1] and b[1]['k'] in ('residential', 'service', 'living_street') else 4)
for l in sorted(plan['drogi'], key=lambda l: {'primary': 0, 'residential': 1}.get(l['k'], 2)):
    L = LineString(l['g']); gl = l['k'] == 'primary'
    if l['k'] not in ('primary', 'residential', 'living_street', 'pedestrian', 'footway') or L.length < 14: continue
    od = {'primary': 5.2, 'residential': 3.5}.get(l['k'], 1.6);
    if KOL and l['k'] == 'footway': continue
    krok = 27 if gl else 31 if l['k'] == 'residential' else 38; st = 1
    for s in np.arange(krok * .4, L.length, krok):
        a, b = L.interpolate(s), L.interpolate(min(s + .5, L.length)); dx, dy = b.x - a.x, b.y - a.y; q = math.hypot(dx, dy)
        if q < .1: continue
        for t in ((-1, 1) if gl else (st,)): nx, ny = -dy / q * t, dx / q * t; lampa(a.x + nx * od, a.y + ny * od, math.atan2(-ny, -nx), 7.5 if gl else 5.5 if l['k'] == 'residential' else 4)
        st = -st
print('latarnie', len(LAT))
# --- auta zaparkowane i trasy jadących
LON0, LAT0, KX, KZ = AR.LONA, AR.LATA, AR.KX, AR.KZ; park = [shapely.Polygon(g) for g in plan.get('miejsca', [])]
if not KOL: import pyarrow.parquet as pq, shapely.wkb as WK
for r in [] if KOL else pq.read_table(f'{D}/infrastructure.parquet').to_pylist():
    if r['class'] in ('parking', 'parking_space'):
        g = shapely.transform(WK.loads(r['geometry']), lambda a: np.column_stack([(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KZ]))
        if g.geom_type == 'Polygon': park.append(g)
AUTA = []; pr = lambda x, y, q=0: wew(x, y, 6) and not jest[px(x, y)] and odb[px(x, y)] > 1.3
for g in park:
    q = np.array(g.minimum_rotated_rectangle.exterior.coords); e = q[1] - q[0]; f = q[2] - q[1]
    if np.hypot(*e) < np.hypot(*f): e, f, q = f, -e, np.roll(q[:-1], -1, 0)
    l, w = np.hypot(*e), np.hypot(*f); e, f = e / l, f / w; gg = g.buffer(-1.9); rz = [w / 2] if w < 9 else list(np.arange(3, w - 2, 8.2))
    if KOL:      # pojedyncze miejsce postojowe: auto wzdłuż dłuższego boku
        c = q[0] + e * l / 2 + f * w / 2
        if rng.random() < .62 and l < 9 and pr(*c): AUTA.append((c[0], float(T[px(*c)]), c[1], math.atan2(e[1], e[0]) + (math.pi if rng.random() < .5 else 0)))
        if l < 9: continue
    for y0 in rz:
        for x0 in np.arange(1.6, l - 1.2, 2.7):
            c = q[0] + e * x0 + f * y0
            if rng.random() < .5 and gg.contains(Point(c)) and pr(*c): AUTA.append((c[0], float(T[px(*c)]), c[1], math.atan2(f[1], f[0]) + (math.pi if rng.random() < .5 else 0)))
for l in plan['drogi']:
    if l['k'] != 'residential' or KOL: continue
    L = LineString(l['g'])
    for s in np.arange(8, L.length - 7, 6.2):
        if rng.random() > .3: continue
        a, b = L.interpolate(s), L.interpolate(s + .5); dx, dy = (b.x - a.x) * 2, (b.y - a.y) * 2; st = 1 if rng.random() < .8 else -1; x, y = a.x - dy * st * 2.0, a.y + dx * st * 2.0
        if pr(x, y): AUTA.append((x, float(T[px(x, y)]), y, math.atan2(dy, dx)))
if KOL and AR.ARK == 0:      # radiowozy na parkingu przy ul. Kilińskiego i na podwórzu komendy (oznaczenia dokłada strona: MI.radiowozy)
    AUTA += [(x, float(T[px(x, z)]), z, k) for x, z, k in ((123.7, -460.6, .06), (123.9, -463.5, .06), (123.9, -469.4, 3.2), (124.0, -478.2, .05), (124.3, -484.0, 3.19), (156.6, -488.4, 1.5), (161.0, -477.6, 1.45))]
print('auta', len(AUTA))
from shapely.ops import linemerge
TR = []
for ks in (('primary', 'secondary'), ('residential',)):
    m = linemerge([LineString(l['g']) for l in plan['drogi'] if l['k'] in ks])
    for g in getattr(m, 'geoms', [m]):
        g = g.intersection(AR.KADR_A.buffer(-8))
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'LineString' and q.length > (120 if ks[0] == 'primary' else 170): c = np.array(q.segmentize(12).simplify(.05).segmentize(12).coords); TR.append(dict(g=int(ks[0] == 'primary'), p=[[round(float(x), 2), round(float(T[px(x, y)]) - .1, 2), round(float(y), 2)] for x, y in c]))
print('trasy', len(TR), round(sum(len(t['p']) for t in TR)))
LODZ = []; gl = lambda x, y: wod[px(x, y)]
for l in plan['linie']:
    if l['k'] == 'pier':
        L = LineString(l['g'])
        for s in np.arange(4, L.length, 7):
            a, b = L.interpolate(s), L.interpolate(min(s + .5, L.length)); dx, dy = b.x - a.x, b.y - a.y; q = math.hypot(dx, dy)
            for t in (-1, 1):
                x, y = a.x - dy / max(q, .1) * t * 3.6, a.y + dx / max(q, .1) * t * 3.6
                if q > .1 and abs(x) < SX/2 - 10 and abs(y) < SZ/2 - 10 and gl(x, y) > 2 and not KOL and rng.random() < .5: LODZ.append((x, y, math.atan2(-dy, dx) + math.pi / 2, 0))
JW = [(float(x), float(y)) for x, y in ((rng.uniform(-SX/2 + 10, SX/2 - 10), rng.uniform(-SZ/2 + 10, 0)) if KOL else (rng.uniform(-490, 200), rng.uniform(150, 780)) for _ in range(3000)) if gl(x, y) > (62 if KOL else 45)][:400]; print('łódki przy pomostach', len(LODZ))
TRZ = []; sm = rast(Q['szuwary'])      # trzcina tam, gdzie widać ją na zdjęciu
for y0 in np.arange(-200, 788, 1.9) if sm.any() else []:
    for x0 in np.arange(-498, 498, 1.9):
        x, y = x0 + rng.uniform(-.8, .8), y0 + rng.uniform(-.8, .8)
        if sm[px(x, y)]: TRZ.append((x, y))
print('trzcina', len(TRZ))
# --- światło otoczenia: średnia widoczność nieba na mapie wysokości (drzewa częściowo przepuszczają)
Zd = Z.copy(); yy, xx = np.mgrid[-14:15, -14:15]
for x, y, zz, h, r, g, _ in DR:
    if g == 4: continue
    j, i = px(x, zz); m = int(r * R) + 1; j0, j1, i0, i1 = max(0, j-m), min(H, j+m+1), max(0, i-m), min(W, i+m+1); q = np.hypot(*np.mgrid[j0-j:j1-j, i0-i:i1-i]) < r * R; Zd[j0:j1, i0:i1] = np.where(q, np.maximum(Zd[j0:j1, i0:i1], y + h * .55), Zd[j0:j1, i0:i1])
S = np.zeros((H, W), np.float32); KIER = 16; Zs = np.pad(Zd, 128, mode='edge'); Tg = T
for k in range(KIER):
    a = (k + .37) / KIER * 2 * math.pi; hor = np.zeros((H, W), np.float32)
    for s in (1.2, 2.2, 3.6, 5.6, 8.5, 13, 20, 30, 44): dx, dz = round(math.cos(a) * s * R), round(math.sin(a) * s * R); np.maximum(hor, (Zs[128+dz:128+dz+H, 128+dx:128+dx+W] - Tg) / (math.hypot(dx, dz) / R), out=hor)
    S += 1 / (1 + hor * hor)
S /= KIER; S = np.where(jest, 1, S); m = gaussian_filter(np.where(jest, 0, S), 1.2) / np.maximum(gaussian_filter((~jest).astype(np.float32), 1.2), .02); S = np.where(jest, m, .5 * S + .5 * m)
# pod dachami nieistotne; na brzegu budynku trzyma wartość z ulicy
Image.fromarray((np.clip(S, 0, 1) ** .7 * 255).astype(np.uint8)).save(f'{WY}/niebo.webp', quality=82, method=6)
# światło w objętości: ile nieba widać z każdego punktu (co 4 m, 12 pięter po 2,5 m) w stronę wschodu, zachodu, południa i północy; ściany i korony czytają je z tekstury 3D
def objetosc():
    ny, KA = 12, 24; o = 8; mz, mx = np.arange(o // 2, H, o), np.arange(o // 2, W, o); nz, nx = len(mz), len(mx); Zm = maximum_filter(Zd, 3); Zp = np.pad(Zm, 160, mode='edge'); V4 = np.zeros((4, ny, nz, nx), np.float32); G0 = T[np.ix_(mz, mx)]; budz = np.where(jest, Z - T, 0)[np.ix_(mz, mx)]
    for l in range(ny):
        y = G0 + 1.25 + 2.5 * l; w_ = np.zeros((4, 1, 1), np.float32)
        for k in range(KA):
            a = (k + .5) / KA * 2 * math.pi; ca, sa = math.cos(a), math.sin(a); hor = np.zeros((nz, nx), np.float32)
            for s in (2.5, 4, 6, 9, 13, 18, 25, 35, 50, 70): dx, dz = round(ca * s * R), round(sa * s * R); np.maximum(hor, (Zp[np.ix_(mz + 160 + dz, mx + 160 + dx)] - y) / s, out=hor)
            wid = 1 / (1 + hor * hor)
            for q, c in enumerate((ca, -ca, sa, -sa)):
                if c > 0: V4[q, l] += wid * c; w_[q] += c
        V4[:, l] /= w_
        wn = budz > 1.25 + 2.5 * l      # wewnątrz brył: wartość z najbliższego miejsca na zewnątrz
        if wn.any(): _, (jj, ii_) = distance_transform_edt(wn, return_indices=True); V4[:, l] = V4[:, l][:, jj, ii_]
    A = np.zeros((nz * 6, nx * 8), np.uint8)
    for q in range(4):
        for l in range(ny): n = q * ny + l; j, i = n // 8, n % 8; A[j * nz:(j + 1) * nz, i * nx:(i + 1) * nx] = np.clip(V4[q, l], 0, 1) ** .7 * 255
    Image.fromarray(A).save(f'{WY}/objetosc.webp', quality=86, method=6); print('objętość', nx, ny, nz, V4.mean().round(3))
objetosc()
# przeszkody dla śmigłowca: wysokość nad gruntem co 1 m (0,35 m na stopień)
Zk = Z.copy()
for x, y, zz, h, r, g, _ in DR:
    j, i = px(x, zz); m = int(r * R) + 1; j0, j1, i0, i1 = max(0, j-m), min(H, j+m+1), max(0, i-m), min(W, i+m+1); q = np.hypot(*np.mgrid[j0-j:j1-j, i0-i:i1-i]) < r * R * .85; Zk[j0:j1, i0:i1] = np.where(q, np.maximum(Zk[j0:j1, i0:i1], y + h * .94), Zk[j0:j1, i0:i1])
Zk = np.clip((Zk - T) / .35, 0, 255); Image.fromarray(np.ceil(np.maximum(np.maximum(Zk[::2, ::2], Zk[1::2, ::2]), np.maximum(Zk[::2, 1::2], Zk[1::2, 1::2]))).astype(np.uint8)).save(f'{WY}/przeszkody.webp', lossless=True, method=6)
# mapa pomocnicza 1 m: R odległość od brzegu (woda/ląd), G światło latarń, B plamistość roślin
L2 = np.zeros((H // 2, W // 2), np.float32)
for x, y, zz, k, h in LAT + [(q[0], 0, q[1], 0, q[3]) for m in plan.get('mosty', []) for q in m.get('lampy', []) if abs(q[0]) < SX/2 and abs(q[1]) < SZ/2]:
    x += math.cos(k) * (1.6 if h > 5 else 0); zz += math.sin(k) * (1.6 if h > 5 else 0); r = h * 3.4; j, i = int(zz + SZ/2), int(x + SX/2); m = int(r); j0, j1, i0, i1 = max(0, j-m), min(H//2, j+m+1), max(0, i-m), min(W//2, i+m+1); q = np.hypot(*(np.mgrid[j0:j1, i0:i1] + .5 - np.array([zz + SZ/2, x + SX/2])[:, None, None])); L2[j0:j1, i0:i1] += (1 / (1 + (q / h) ** 2) ** 1.5) * np.clip(1 - q / r, 0, 1) * (1.0 if h > 7 else .8)
L2 *= np.clip(.35 + S[::2, ::2], 0, 1); brz = np.where(woda, 128 + np.clip(wod, 0, 63) * 2, 128 - np.clip(odw, 0, 63) * 2)[::2, ::2]
szc = gaussian_filter(rng.standard_normal((H // 2, W // 2)), 2.2); szc = szc / szc.std() * 38; sz2 = gaussian_filter(rng.standard_normal((H // 2, W // 2)), 14); sz2 = sz2 / sz2.std() * 34
Image.merge('RGB', [Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)) for q in (brz, L2 * 190, 128 + szc + sz2)]).save(f'{WY}/mapa.webp', quality=88, method=6)
# kolor gruntu ze zdjęcia lotniczego: bez koron, dachów, aut i cieni, dziury wypełnione otoczeniem
if KOL: import grunt_synt; grunt_synt.maluj(kl, rast, plan, Q, woda, wod, odw, odb, rng, WY, T)
ja = FOTO.mean(2); ok = (NAD < .8) & ~ob & ~woda & (ja > 74) & (FOTO[..., 2] < FOTO[..., 1] + 5); wag = ok.astype(np.float32); kk = [1.5, 5, 16, 60]; G = np.zeros((H, W, 3), np.float32); br = np.ones((H, W), np.float32)
for k in kk:
    m = gaussian_filter(wag, k); f = np.clip(m / (.25 if k < 60 else 1e-3), 0, 1) * br
    for c in range(3): G[..., c] += f * gaussian_filter(FOTO[..., c] * wag, k) / np.maximum(m, 1e-4)
    br -= f
if not KOL: Image.fromarray(np.clip((G[::2, ::2] + G[1::2, 1::2]) / 2, 0, 255).astype(np.uint8)).save(f'{WY}/grunt.webp', quality=84, method=6)
# --- podłoże: int16 (0,025 m) + klasa, wspólne wierzchołki
q = np.column_stack([np.round(P * 40).astype(np.int32), K]); un, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1); t3 = inv.reshape(-1, 3); ok = (t3[:, 0] != t3[:, 1]) & (t3[:, 1] != t3[:, 2]) & (t3[:, 0] != t3[:, 2]); t3 = t3[ok].astype(np.uint32)
open(f'{WY}/podloze.bin', 'wb').write(np.array([len(un), t3.size], np.uint32).tobytes() + un.astype(np.int16).tobytes() + t3.tobytes()); print('podłoże', len(un), len(t3))
o = lambda L, n=2: [[round(float(v), n) for v in q] for q in L]
# --- oznakowanie jezdni: linie przerywane na głównych, pasy na przejściach
ZN = []; TQ = lambda x, y: float(T[px(x, y)]) - .1 + .05; wk = lambda x, y: wew(x, y, 4)
wez = {}; 
for l in plan['drogi']:
    if l['k'] in ('primary', 'secondary', 'residential', 'unclassified', 'tertiary')[:5 if KOL else 4]:
        for q in (l['g'][0], l['g'][-1]): wez[tuple(q)] = wez.get(tuple(q), 0) + 1
skrz = [Point(q) for q, n in wez.items() if n > 2]; skrz = shapely.union_all(skrz).buffer(9)
prz = shapely.union_all([Point(q['x'], q['z']) for q in plan['punkty'] if q['k'] == 'crossing']).buffer(3.4)
GD = [(l, LineString(l['g'])) for l in plan['drogi'] if l['k'] in (('primary', 'secondary', 'tertiary') if KOL else ('primary', 'secondary'))]; GP = GD + [(l, LineString(l['g'])) for l in plan['drogi'] if KOL and l['k'] in ('residential', 'service', 'living_street')]
for l, L in GD:
    for s in np.arange(1.5, L.length - 1.5, 7.0):
        a, b = L.interpolate(s - 1.4), L.interpolate(s + 1.4); m = Point((a.x + b.x) / 2, (a.y + b.y) / 2)
        if wk(m.x, m.y) and not skrz.contains(m) and not prz.contains(m): ZN.append((m.x, TQ(m.x, m.y), m.y, math.atan2(b.y - a.y, b.x - a.x), 3.0, .22))
for q in plan['punkty']:
    if q['k'] != 'crossing': continue
    p0 = Point(q['x'], q['z']); naj = min(GP, key=lambda g: g[1].distance(p0), default=(0, None))[1]
    if naj is None: continue
    if naj.distance(p0) > 1.5: continue
    s = naj.project(p0); a, b = naj.interpolate(max(0, s - 1)), naj.interpolate(s + 1); dx, dy = b.x - a.x, b.y - a.y; n = math.hypot(dx, dy) or 1; dx /= n; dy /= n
    for t in np.arange(-3.6, 3.7, 1.03):
        x, y = q['x'] - dy * t, q['z'] + dx * t
        if wk(x, y): ZN.append((x, TQ(x, y), y, math.atan2(dy, dx), 3.4, .5))
if KOL: import linie_boisk; linie_boisk.dodaj(plan['boiska'], ZN, T, px, wk)
print('znaki', len(ZN))
o = lambda L, n=2: [[round(float(v), n) for v in q] for q in L]
json.dump(dict(srodek=[AR.AX, AR.AZ], znaki=o(ZN), rozmiar=[SX, SZ], H=TH.round(2).tolist(), drzewa=o(DRZ, 1), latarnie=o([q for q in LAT if not (KOL and Q['star'].contains(Point(q[0], q[2])))]), auta=o(AUTA), trasy=TR, lodzie=o(LODZ), jezioro=o(JW, 0), trzcina=o(TRZ, 1), punkty=json.load(open(f'{D}/punkty.json')), ulice=[dict(n=l['n'], g=[[round(a, 1), round(b, 1)] for a, b in l['g']]) for l in plan['drogi'] if l['n'] and l['k'] in ('primary', 'residential', 'secondary', 'pedestrian') + (('tertiary', 'living_street', 'unclassified') if KOL else ())]), open(f'{WY}/plan.json', 'w'), separators=(',', ':'), ensure_ascii=False)
