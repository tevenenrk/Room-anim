# Makiety miast, krok 5: trasy jadących aut przez wszystkie arkusze. python ruch.py <katalog z a0–a3> <katalog assets/makieta>; dopisuje „trasy” do obrys.json
import sys, os, json, numpy as np, shapely, shapely.wkb as WK, pyarrow.parquet as pq
from shapely.geometry import LineString, Point; from shapely.ops import linemerge
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import arkusz as AR
D, WY = sys.argv[1:3]; TH = [np.array(json.load(open(f'{D}/a{i}/plan.json'))['H']) for i in range(4)]
def wys(x, z):
    p = Point(x, z); i = min(range(4), key=lambda i: (AR.KADRY[i].distance(p), i)); u, v = np.clip((x - AR.SRODKI[i][0] + AR.SX / 2) / 10, 0, AR.SX / 10 - 1e-4), np.clip((z - AR.SRODKI[i][1] + AR.SZ / 2) / 10, 0, AR.SZ / 10 - 1e-4); a, b, h = int(u), int(v), TH[i]; u -= a; v -= b
    return float(h[b, a] + u * (h[b, a+1] - h[b, a]) + v * (h[b+1, a+1] - h[b, a+1]) if u >= v else h[b, a] + v * (h[b+1, a] - h[b, a]) + u * (h[b+1, a+1] - h[b+1, a]))
dr = {}
for f in (f'{D}/a0/segment.parquet', f'{D}/a1/segment.parquet'):
    for r in pq.read_table(f).to_pylist():
        if r['subtype'] == 'road' and r['class'] in ('primary', 'secondary', 'tertiary', 'residential'):
            g = shapely.transform(WK.loads(r['geometry']), lambda a: np.column_stack([(a[:, 0] - AR.LON0) * AR.KX, -(a[:, 1] - AR.LAT0) * AR.KZ]))
            if g.intersects(AR.CALOSC): dr[r['id']] = (r['class'], g)
TR = []
for ks in (('primary', 'secondary', 'tertiary'), ('residential',)):
    m = linemerge([g for k, g in dr.values() if k in ks and g.geom_type == 'LineString'])
    for g in getattr(m, 'geoms', [m]):
        g = g.intersection(AR.CALOSC.buffer(-8))
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'LineString' and q.length > (120 if ks[0] == 'primary' else 170): c = np.array(q.segmentize(12).simplify(.05).segmentize(12).coords); TR.append(dict(g=int(ks[0] == 'primary'), p=[[round(float(x), 2), round(wys(x, y) - .1, 2), round(float(y), 2)] for x, y in c]))
o = json.load(open(f'{WY}/obrys.json')); o['trasy'] = TR; json.dump(o, open(f'{WY}/obrys.json', 'w'), separators=(',', ':')); print('trasy', len(TR), 'km', round(sum(LineString([(p[0], p[2]) for p in t['p']]).length for t in TR) / 1000, 1))
