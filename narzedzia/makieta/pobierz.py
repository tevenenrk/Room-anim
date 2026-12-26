# Makieta Prenzlau, krok 0: pobranie warstw Overture Maps i wysokości terenu do katalogu roboczego.
# pip install pyarrow numpy pillow requests scipy "shapely>=2.1"; python pobierz.py <katalog> [wydanie Overture]
import sys, io, os, math, numpy as np, requests, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq; from PIL import Image
D = sys.argv[1]; R = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'; W, S, E, N = 13.838, 53.300, 13.880, 53.326; os.makedirs(D, exist_ok=True); s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
for th, ty in (('buildings', 'building'), ('buildings', 'building_part'), ('transportation', 'segment'), ('base', 'water'), ('base', 'land_use'), ('base', 'land'), ('base', 'infrastructure')):
    f = (pc.field('bbox', 'xmin') < E) & (pc.field('bbox', 'xmax') > W) & (pc.field('bbox', 'ymin') < N) & (pc.field('bbox', 'ymax') > S); T = ds.dataset(f'overturemaps-us-west-2/release/{R}/theme={th}/type={ty}/', filesystem=s3, format='parquet').to_table(filter=f); pq.write_table(T, f'{D}/{ty}.parquet'); print(ty, T.num_rows)
def kafel(lon, lat, z=14): n = 2**z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
x0, y0 = map(int, kafel(13.845, 53.3215)); x1, y1 = map(int, kafel(13.868, 53.303)); A = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
for y in range(y0, y1 + 1):
    for x in range(x0, x1 + 1):
        a = np.asarray(Image.open(io.BytesIO(requests.get(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/14/{x}/{y}.png', timeout=30).content)).convert('RGB')).astype(float); A[(y-y0)*256:(y-y0+1)*256, (x-x0)*256:(x-x0+1)*256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
np.savez(f'{D}/dem14.npz', A=A, x=x0, y=y0); print('teren', A.shape)
