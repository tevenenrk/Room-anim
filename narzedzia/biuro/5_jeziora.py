# Jeziora dla dalekiego terenu wokół Prenzlau (dane: Overture Maps, warstwa base/water, © OpenStreetMap contributors).
# Wynik: jeziora.webp – odległość od brzegu (26 × 26 km, tyle co teren), jeziora.bin – płaskie trójkąty jezior leżących dalej niż teren,
# oraz lustro Unteruckersee w teren.bin na tej samej wysokości co w makiecie. Uruchamiać w katalogu roboczym z woda.parquet.
import os, sys, numpy as np, shapely, pyarrow.parquet as pq, rasterio.features as rf
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
from rasterio.transform import from_bounds
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'rakieta', 'biuro', '')
if not os.path.exists('woda.parquet'):
    import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc
    W, S, E, N = 13.25, 52.95, 14.55, 53.68; s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY')); f = (pc.field('bbox', 'xmin') < E) & (pc.field('bbox', 'xmax') > W) & (pc.field('bbox', 'ymin') < N) & (pc.field('bbox', 'ymax') > S)
    pq.write_table(ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=base/type=water/', filesystem=s3, format='parquet').to_table(filter=f, columns=['geometry', 'subtype', 'class', 'names', 'bbox']), 'woda.parquet')
KX, KZ, LON0, LAT0 = 111320 * np.cos(np.radians(53.3123)) * 1.00336, 111267.0, 13.8563, 53.3123; TC, TP, R = (1000, -900), 13000, 6371000
J = []
for r in pq.read_table('woda.parquet').to_pylist():
    g = shapely.from_wkb(r['geometry'])
    if 'Polygon' not in g.geom_type or r['subtype'] in ('ocean', 'river', 'stream', 'canal') or r['class'] in ('wastewater', 'swimming_pool', 'river', 'stream', 'canal', 'lagoon', 'bay'): continue
    q = shapely.make_valid(shapely.transform(g, lambda a: np.c_[(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KZ]))
    if 1500 < q.area < 3e7: J.append(((r['names'] or {}).get('primary'), q))
# odległość od brzegu, dodatnia w wodzie: 1 stopień szarości = 0,5 m
n = 4096; box = shapely.box(TC[0] - TP - 200, TC[1] - TP - 200, TC[0] + TP + 200, TC[1] + TP + 200); L = [q for _, q in J if q.intersects(box)]
m = rf.rasterize([(q, 1) for q in L], (n, n), transform=from_bounds(TC[0] - TP, TC[1] + TP, TC[0] + TP, TC[1] - TP, n, n), dtype='uint8')
px = 2 * TP / n; d = (edt(m) - edt(1 - m)) * px; d = d.reshape(n // 2, 2, n // 2, 2).mean((1, 3)); Image.fromarray(np.clip(128 + d * 2, 0, 255).round().astype(np.uint8)).convert('RGB').save(A + 'jeziora.webp', lossless=True, quality=100, method=6)
print('jeziora w terenie', len(L), 'woda', m.mean(), os.path.getsize(A + 'jeziora.webp'))
# lustro Unteruckersee na 14,0 m jak w makiecie; pozostałe jeziora płaskie na swoim poziomie
b = np.fromfile(A + 'teren.bin', '<i2').reshape(261, 261).astype(float); k = np.linspace(-TP, TP, 261); X, Z = np.meshgrid(k + TC[0], k + TC[1]); poz = {}
for i, (naz, q) in enumerate(J):
    if q.area < 30000 or not q.intersects(box): continue
    w = shapely.contains_xy(q.buffer(20), X, Z)
    if w.any(): poz[i] = 140 if naz == 'Unteruckersee' else np.median(b[w]); b[shapely.contains_xy(q.buffer(60 if naz == 'Unteruckersee' else 20), X, Z)] = poz[i]
b.round().astype('<i2').tofile(A + 'teren.bin')
# jeziora na skraju terenu i dalej: płaskie wielokąty (y maleje z krzywizną Ziemi)
V, I, kolo = [], [], shapely.Point(*TC).buffer(8000)
for i, (naz, q) in enumerate(J):
    q = q.difference(kolo)
    if q.area < 25000 or q.distance(shapely.Point(*TC)) > 42000: continue
    q = q.simplify(8 if q.distance(shapely.Point(*TC)) < 20000 else 20)
    for p in getattr(q, 'geoms', [q]):
        if p.geom_type != 'Polygon' or p.area < 15000: continue
        for t in shapely.constrained_delaunay_triangles(p).geoms:
            c = np.array(t.exterior.coords)[:3]
            if (c[1, 0] - c[0, 0]) * (c[2, 1] - c[0, 1]) - (c[1, 1] - c[0, 1]) * (c[2, 0] - c[0, 0]) > 0: c = c[::-1]
            for x, z in c: V.append((x, poz.get(i, 160) / 10 + .3 - (x * x + z * z) / 2 / R, z))
V = np.array(V, np.float32); u, ix = np.unique(V.round(2), axis=0, return_inverse=True); u = u.astype('<f4'); ix = ix.reshape(-1).astype('<u4')
with open(A + 'jeziora.bin', 'wb') as f: f.write(np.array([len(u), len(ix)], '<u4').tobytes()); f.write(u.tobytes()); f.write(ix.tobytes())
print('dalekie jeziora: wierzchołków', len(u), 'trójkątów', len(ix) // 3, os.path.getsize(A + 'jeziora.bin'))
Image.fromarray(np.clip(128 + d * 2, 0, 255).astype(np.uint8)).resize((900, 900)).save('jez.jpg')
