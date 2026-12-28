# Makieta Kołobrzegu, krok 7: trasy jadących aut. python ruch.py <katalog z danymi> <katalog assets/kolobrzeg>; dopisuje „trasy” do obrys.json. Na mostach auta jadą po jezdni mostu.
import sys, json, numpy as np, shapely; from shapely.geometry import LineString, Point, Polygon; from shapely.ops import linemerge
import zrodla as Z, mosty as MW; from zrodla import AR, D
WY = sys.argv[2]; PL = [json.load(open(f'{D}/a{i}/plan.json')) for i in range(4)]; TH = [np.array(p['H']) for p in PL]; MO = [(Polygon(np.array(m['ob']) + AR.SRODKI[i]).buffer(1), {**m, 'os': [[x + AR.SRODKI[i][0], z + AR.SRODKI[i][1], y] for x, z, y in m['os']]}) for i, p in enumerate(PL) for m in p['mosty'] if m['typ'] not in ('kladka', 'schody')]
def wys(x, z):
    i = min(range(4), key=lambda i: (AR.KADRY[i].distance(Point(x, z)), i)); u, v = np.clip((x - AR.SRODKI[i][0] + AR.SX / 2) / 10, 0, AR.SX / 10 - 1e-4), np.clip((z - AR.SRODKI[i][1] + AR.SZ / 2) / 10, 0, AR.SZ / 10 - 1e-4); a, b, h = int(u), int(v), TH[i]; u -= a; v -= b
    y = float(h[b, a] + u * (h[b, a+1] - h[b, a]) + v * (h[b+1, a+1] - h[b, a+1]) if u >= v else h[b, a] + v * (h[b+1, a] - h[b, a]) + u * (h[b+1, a+1] - h[b+1, a]))
    for g, m in MO:
        if g.contains(Point(x, z)): return max(y, MW.wysokosc(m, x, z) + .12)
    return y
TR = []; dr = [(r['class'], r['g']) for r in Z.warstwa('segment', AR.CALOSC) if r['subtype'] == 'road' and r['g'].geom_type == 'LineString']
for ks in (('primary', 'secondary', 'tertiary'), ('residential', 'unclassified')):
    m = linemerge([g for k, g in dr if k in ks])
    for g in shapely.get_parts(m):
        for q in shapely.get_parts(g.intersection(AR.CALOSC.buffer(-8))):
            if q.geom_type == 'LineString' and q.length > (120 if ks[0] == 'primary' else 170): c = np.array(q.segmentize(12).simplify(.05).segmentize(12).coords); TR.append(dict(g=int(ks[0] == 'primary'), p=[[round(float(x), 2), round(wys(x, y) - .1, 2), round(float(y), 2)] for x, y in c]))
o = json.load(open(f'{WY}/obrys.json')); o['trasy'] = TR; json.dump(o, open(f'{WY}/obrys.json', 'w'), separators=(',', ':')); print('trasy', len(TR), 'km', round(sum(LineString([(p[0], p[2]) for p in t['p']]).length for t in TR) / 1000, 1))
