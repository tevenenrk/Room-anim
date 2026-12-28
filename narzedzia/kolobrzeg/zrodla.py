# Makiety miast (krawężniki, chodzenie, szczegóły z bliska: Kołobrzeg i Prenzlau; reszta tylko Kołobrzeg): wspólny dostęp do danych źródłowych. Układ: metry, x wschód, z południe, początek w środku arkusza 0 (narzedzia/makieta/arkusz.py).
# Mapa: Overture Maps / © autorzy OpenStreetMap; teren: Mapterhorn (dane GUGiK); korony drzew: Meta Canopy Height v2 (CC-BY-4.0); wysokości: GlobalBuildingAtlas (TUM).
import os, sys, math, numpy as np, pyarrow.parquet as pq, shapely, shapely.wkb as WK
from scipy.ndimage import map_coordinates
os.environ.setdefault('MIASTO', 'kolobrzeg'); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'makieta')); import arkusz as AR
D = os.environ.get('KOL') or sys.argv[1]
def lonlat(x, z): return AR.LON0 + np.asarray(x) / AR.KX, AR.LAT0 - np.asarray(z) / AR.KZ
def merc(lon, lat, z): n = 2 ** z; return (np.asarray(lon) + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
geo = lambda g: shapely.transform(WK.loads(g), lambda a: np.column_stack([(a[:, 0] - AR.LON0) * AR.KX, -(a[:, 1] - AR.LAT0) * AR.KZ]))
def warstwa(t, obszar):      # obiekty warstwy przecinające obszar, z geometrią w metrach pod „g”
    L = []
    for r in pq.read_table(f'{D}/{t}.parquet').to_pylist():
        g = geo(r['geometry']); g = g if g.is_valid else g.buffer(0)
        if g.intersects(obszar): r['g'] = g; L.append(r)
    return L
_t = {}
def teren16(x, z, order=1):      # wysokość n.p.m. z kafli z=16 (ok. 0,7 m na piksel)
    if 'H' not in _t: _t['H'] = np.load(f'{D}/H16.npy', mmap_mode='r'); _t['o'] = np.load(f'{D}/H16o.npy')
    H, (x0, y0, s) = _t['H'], _t['o']; u, v = merc(*lonlat(x, z), 16); return map_coordinates(H, [(v - y0) * s - .5, (u - x0) * s - .5], order=order, mode='nearest')
def teren14():      # cały obraz z=14: (tablica, x0, y0)
    import glob; from PIL import Image
    K = {tuple(map(int, os.path.basename(f)[:-5].replace('-', '_').split('_')[-2:])): f for f in glob.glob(f'{D}/t14/*.webp')}; xs, ys = [sorted({k[i] for k in K}) for i in (0, 1)]; A = np.zeros(((ys[-1] - ys[0] + 1) * 512, (xs[-1] - xs[0] + 1) * 512), np.float32)
    for (a, b), f in K.items():
        q = np.asarray(Image.open(f).convert('RGB')).astype(np.float32); A[(b - ys[0]) * 512:(b - ys[0] + 1) * 512, (a - xs[0]) * 512:(a - xs[0] + 1) * 512] = q[..., 0] * 256 + q[..., 1] + q[..., 2] / 256 - 32768
    return A, xs[0], ys[0]
def korony(x, z):      # wysokość koron drzew w metrach (rozdzielczość 1,2 m)
    import rasterio; from rasterio.windows import Window
    lon, lat = lonlat(x, z); R = 6378137.0; mx, my = np.radians(lon) * R, np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) * R
    with rasterio.open(f'{D}/chm2.tif') as f:
        t = ~f.transform; c, r = t * (mx, my); c0, r0 = int(c.min()) - 3, int(r.min()) - 3; A = f.read(1, window=Window(c0, r0, int(c.max()) - c0 + 5, int(r.max()) - r0 + 5), boundless=True, fill_value=0).astype(np.float32)
    A[A > 60] = 0; return np.clip(map_coordinates(A, [r - r0 - .5, c - c0 - .5], order=1, mode='constant'), 0, 40)
def gba():      # GlobalBuildingAtlas: [(obrys, wysokość)]
    return [(geo(r['geometry']), r['height']) for r in pq.read_table(f'{D}/gba.parquet').to_pylist() if r['height'] and r['height'] > 0]
nazwa = lambda r: (r.get('names') or {}).get('primary') if r.get('names') else None
