# Makieta Prenzlau: ulice brukowane według mapy (nawierzchnia „paving_stones”, „sett”, „cobblestone”) zapisane w przezroczystości mapa.webp: 255 asfalt, 128 bruk. python bruk.py <katalog z danymi> <assets/makieta>
import os, sys, numpy as np; os.environ.setdefault('MIASTO', 'prenzlau'); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kolobrzeg'))
import shapely, zrodla as Z; from zrodla import AR; from PIL import Image; from affine import Affine; from rasterio.features import rasterize
SZER = {'residential': 5.2, 'living_street': 4.5, 'pedestrian': 5, 'service': 3.4, 'unclassified': 5, 'tertiary': 5.5, 'secondary': 6, 'primary': 6}; B, A = [], []
for q in Z.warstwa('segment', AR.CALOSC.buffer(20)):
    if q['subtype'] != 'road' or q['class'] not in SZER: continue
    n = [r['value'] for r in q.get('road_surface') or [] if r.get('value')]; (B if n and n[0] in ('paving_stones', 'sett', 'cobblestone') else A).append(q['g'].buffer(SZER[q['class']], cap_style='flat'))
B, A = shapely.union_all(B), shapely.union_all(A); B = B.difference(A.buffer(-1.5)); print('bruk', round(B.area), 'm²')
for i, k in enumerate(('', '1/', '2/', '3/')):
    f = f'{sys.argv[2]}/{k}mapa.webp'; I = np.array(Image.open(f).convert('RGB')); h, w = I.shape[:2]; sx, sz = AR.SRODKI[i]; M = rasterize([(B, 1)], out_shape=(h * 2, w * 2), transform=Affine(AR.SX / w / 2, 0, sx - AR.SX / 2, 0, AR.SZ / h / 2, sz - AR.SZ / 2), fill=0, dtype='uint8').reshape(h, 2, w, 2).mean((1, 3))
    Image.fromarray(np.dstack([I, (255 - 127 * M).round().astype('u1')])).save(f, quality=92, method=6, exact=True); print(k or '0', round(float(M.mean()), 4), os.path.getsize(f))
