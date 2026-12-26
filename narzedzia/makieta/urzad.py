# Makieta Prenzlau, krok 0b: dane urzędu geodezyjnego Brandenburgii (© GeoBasis-DE/LGB, dl-de/by-2-0).
# python urzad.py <katalog roboczy> [pobierz]; pip install pyproj lxml tifffile imagecodecs scipy shapely numpy requests
# Kafle zip w <katalog>/lgb: lod2 (bryły budynków), dgm (teren 1 m), bdom (powierzchnia), dop (zdjęcie lotnicze z podczerwienią).
# Wynik: urzad.npz (teren, wysokość nad gruntem, kolor, zieleń co 0,5 m) i lod2.json, już w układzie makiety (metry, x wschód, z południe).
import sys, os, io, json, math, zipfile, numpy as np, pyproj, tifffile
from lxml import etree; from scipy.ndimage import map_coordinates, gaussian_filter
D = sys.argv[1]; L = f'{D}/lgb'; SX, SZ, R = 1000, 1580, 2
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import arkusz as AR; from shapely.geometry import Polygon, Point
LON0, LAT0, KX, KZ = AR.LONA, AR.LATA, AR.KX, AR.KZ; LUSTRO = 17.790000915527344      # lustro jeziora zmierzone na arkuszu 0, wspólne dla wszystkich
E, N = range(422, 427), range(5905, 5910)
if 'pobierz' in sys.argv:
    import requests; os.makedirs(L, exist_ok=True); B = 'https://data.geobasis-bb.de/geobasis/daten/'
    for q, p in (('lod2', '3d_gebaeude/lod2_gml'), ('dgm', 'dgm/tif'), ('bdom', 'bdom/tif'), ('dop', 'dop/rgbi_tif')):
        for e in E:
            for n in N: open(f'{L}/{q}_{e}-{n}.zip', 'wb').write(requests.get(f'{B}{p}/{q}_33{e}-{n}.zip', timeout=600).content)
utm = pyproj.Transformer.from_crs(4326, 25833, always_xy=True); geo = pyproj.Transformer.from_crs(25833, 4326, always_xy=True)
WNETRZE = AR.CALOSC_A.buffer(-1.5)
def doM(e, n): lo, la = geo.transform(e, n); return (np.asarray(lo) - LON0) * KX, -(np.asarray(la) - LAT0) * KZ
# siatka makiety co 0,5 m w układzie urzędowym (przekształcenie jest prawie liniowe, wystarczy rzadka siatka)
gz, gx = np.mgrid[0:SZ * R, 0:SX * R]; x, z = (gx + .5) / R - SX / 2, (gz + .5) / R - SZ / 2; q = [utm.transform(LON0 + a / KX, LAT0 - b / KZ) for a, b in ((0, 0), (500, 0), (0, 500))]
UE = q[0][0] + (q[1][0] - q[0][0]) / 500 * x + (q[2][0] - q[0][0]) / 500 * z; UN = q[0][1] + (q[1][1] - q[0][1]) / 500 * x + (q[2][1] - q[0][1]) / 500 * z; del gx, gz, x, z
E, N = [range(int(a.min() // 1000), int(a.max() // 1000) + 1) for a in (UE, UN)]; print('arkusz', AR.ARK, 'kafle', list(E), list(N))
PELNY = {}
def raster(t, kan=None, wygl=0):
    W = None
    for e in E:
        for n in N:
            p = zipfile.ZipFile(f'{L}/{t}_{e}-{n}.zip'); f = [i for i in p.namelist() if i.endswith('.tif')][0]; A = tifffile.imread(io.BytesIO(p.read(f)))
            if A.ndim == 2: A = A[..., None]
            if A.shape[0] < 5: A = np.moveaxis(A, 0, -1)
            PEL = A[..., 0]; s = A.shape[0] / 1000; k = max(1, int(round(s / 4)))      # zdjęcie 0,2 m wystarcza co ok. 0,4 m
            if k > 1: A = A[:A.shape[0] // k * k, :A.shape[1] // k * k].reshape(A.shape[0] // k, k, A.shape[1] // k, k, -1).mean((1, 3)); s = A.shape[0] / 1000
            A = A.astype(np.float32)
            if t == 'bdom': PELNY[(e, n)] = PEL
            if W is None: W = np.zeros((*UE.shape, A.shape[2]), np.float32); print(t, f, A.shape, A.min(), A.max())
            m = (UE >= e * 1000) & (UE < e * 1000 + 1000) & (UN >= n * 1000) & (UN < n * 1000 + 1000)
            if not m.any(): continue
            r = [((n * 1000 + 1000) - UN[m]) * s - .5, (UE[m] - e * 1000) * s - .5]
            for c in range(A.shape[2]): W[m, c] = map_coordinates(A[..., c], r, order=1, mode='nearest')
    return W
T = raster('dgm')[..., 0]; P = raster('bdom')[..., 0]; C = raster('dop'); print('teren', np.percentile(T, [0, 5, 50, 95, 100]))
if AR.ARK == 0: i, j = int((-190 + SX/2) * R), int((560 + SZ/2) * R); print('lustro jeziora', float(np.median(T[j-40:j+40, i-40:i+40])), 'przyjęte', LUSTRO)
DY = 14.0 - LUSTRO
nd = (C[..., 3] - C[..., 0]) / np.maximum(C[..., 3] + C[..., 0], 1); np.savez_compressed(f'{D}/urzad.npz', T=(T + DY).astype(np.float32), N=(P - T).astype(np.float32), C=np.clip(C[..., :3], 0, 255).astype(np.uint8), V=(nd * 127).astype(np.int8), lustro=LUSTRO)
# powierzchnia co 0,2 m do szukania kominów i lukarn na dachach (int16, centymetry)
R5 = 5; gz, gx = np.mgrid[0:SZ * R5, 0:SX * R5].astype(np.float32); x, z = (gx + .5) / R5 - SX / 2, (gz + .5) / R5 - SZ / 2; del gx, gz
ue = q[0][0] + (q[1][0] - q[0][0]) / 500 * x + (q[2][0] - q[0][0]) / 500 * z; un = q[0][1] + (q[1][1] - q[0][1]) / 500 * x + (q[2][1] - q[0][1]) / 500 * z; del x, z; G5 = np.zeros(ue.shape, np.int16)
for (e, n), A in PELNY.items():
    m = (ue >= e * 1000) & (ue < e * 1000 + 1000) & (un >= n * 1000) & (un < n * 1000 + 1000); s = A.shape[0] / 1000
    if m.any(): G5[m] = (A[np.clip(((n * 1000 + 1000 - un[m]) * s).astype(int), 0, A.shape[0] - 1), np.clip(((ue[m] - e * 1000) * s).astype(int), 0, A.shape[1] - 1)] + DY) * 100
np.save(f'{D}/bdom02.npy', G5); del ue, un, G5; PELNY.clear()
# --- bryły
b_, g_ = '{http://www.opengis.net/citygml/building/1.0}', '{http://www.opengis.net/gml}'; W = []; OBCE = []
def pierscien(p):
    a = np.array(p.text.split(), float).reshape(-1, 3); X, Z = doM(a[:, 0], a[:, 1]); return [[round(float(u), 3), round(float(v) + DY, 3), round(float(w), 3)] for u, v, w in zip(X, a[:, 2], Z)][:-1]
for e in E:
    for n in N:
        if not os.path.exists(f'{L}/lod2_{e}-{n}.zip'): continue      # poza miastem urząd nie wydaje kafli bez budynków
        p = zipfile.ZipFile(f'{L}/lod2_{e}-{n}.zip'); t = etree.parse(io.BytesIO(p.read([i for i in p.namelist() if i.endswith('.gml')][0])))
        for b in t.iter(b_ + 'Building', b_ + 'BuildingPart'):
            S = dict(WallSurface=[], RoofSurface=[], GroundSurface=[])
            for q in b.findall(f'{b_}boundedBy/*'):
                k = etree.QName(q).localname
                if k in S: S[k] += [pierscien(r) for r in q.iter(g_ + 'posList')]
            if not S['RoofSurface'] or not S['GroundSurface']: continue
            c = np.array(S['GroundSurface'][0])[:, [0, 2]]
            if abs(c[:, 0]).min() > SX/2 + 9 or abs(c[:, 1]).min() > SZ/2 + 9 or len(c) < 3: continue
            ob = Polygon(c).buffer(0); srodek = ob.representative_point()
            if not WNETRZE.contains(ob) or not AR.moj(srodek.x, srodek.y):
                if ob.distance(AR.KADR_A) < 6 and WNETRZE.contains(ob): OBCE.append([[float(a), float(b)] for a, b in c])      # budynek sąsiedniego arkusza
                continue
            o = b if b.tag == b_ + 'Building' else next(b.iterancestors(b_ + 'Building')); W.append(dict(id=b.get(g_ + 'id'), g=o.get(g_ + 'id'), f=(b.findtext(b_ + 'function') or o.findtext(b_ + 'function') or '').split('_')[-1], rt=b.findtext(b_ + 'roofType') or '', sciany=S['WallSurface'], dach=S['RoofSurface'], ob=S['GroundSurface']))
json.dump(W, open(f'{D}/lod2.json', 'w')); json.dump(OBCE, open(f'{D}/lod2_obce.json', 'w')); print('bryły', len(W))
