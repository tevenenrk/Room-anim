# Makieta Prenzlau, krok 0: pobranie warstw Overture Maps do katalogu roboczego.
# pip install pyarrow; python pobierz.py <katalog> [wydanie Overture]
import sys, os, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq
D = sys.argv[1]; R = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'; W, S, E, N = 13.838, 53.300, 13.8925, 53.3345; os.makedirs(D, exist_ok=True); s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
for th, ty in (('buildings', 'building'), ('buildings', 'building_part'), ('transportation', 'segment'), ('base', 'water'), ('base', 'land_use'), ('base', 'land'), ('base', 'infrastructure')):
    f = (pc.field('bbox', 'xmin') < E) & (pc.field('bbox', 'xmax') > W) & (pc.field('bbox', 'ymin') < N) & (pc.field('bbox', 'ymax') > S); T = ds.dataset(f'overturemaps-us-west-2/release/{R}/theme={th}/type={ty}/', filesystem=s3, format='parquet').to_table(filter=f); pq.write_table(T, f'{D}/{ty}.parquet'); print(ty, T.num_rows)
