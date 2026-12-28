# Makieta Prenzlau: ławki i osoby stojące na placach dla mapy chodzenia. python ludziki.py <katalog z danymi>; zapisuje a<i>/ludziki.json
# Ławki stoją tam, gdzie podaje je mapa, i są zwrócone ku najbliższej ścieżce; kilka przy promenadzie i ludzie na placach są zmyśleni.
import os, sys, json, math, random
os.environ.setdefault('MIASTO', 'prenzlau'); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kolobrzeg'))
import shapely, zrodla as Z; from zrodla import AR, D
OK = AR.CALOSC.buffer(-3); R = random.Random(5); S = [q['g'] for q in Z.warstwa('segment', OK) if q['subtype'] == 'road' and q['g'].geom_type == 'LineString']; T = shapely.STRtree(S)
P = [json.load(open(f'{D}/a{i}/plan.json'))['H'] for i in range(4)]
def wys(i, x, z):
    H = P[i]; u, v = min(max((x - AR.SRODKI[i][0] + AR.SX / 2) / 10, 0), len(H[0]) - 1.001), min(max((z - AR.SRODKI[i][1] + AR.SZ / 2) / 10, 0), len(H) - 1.001); a, b = int(u), int(v); u -= a; v -= b
    return H[b][a] + (u * (H[b][a+1] - H[b][a]) + v * (H[b+1][a+1] - H[b][a+1]) if u >= v else v * (H[b+1][a] - H[b][a]) + u * (H[b+1][a+1] - H[b+1][a]))
ark = lambda p: next((i for i in range(4) if AR.KADRY[i].contains(p)), None); W = [dict(osoby=[], lawki=[]) for _ in range(4)]; stoi = []
def lawka(p):
    i = ark(p)
    if i is None or any(p.distance(q) < 2.2 for q in stoi): return
    g = S[T.nearest(p)]; q = g.interpolate(g.project(p)); dx, dz = q.x - p.x, q.y - p.y; l = math.hypot(dx, dz)
    if l < 1.4:      # za blisko osi ścieżki: odsuń na skraj
        a, b = g.interpolate(max(0, g.project(p) - 1)), g.interpolate(min(g.length, g.project(p) + 1)); nx, nz = -(b.y - a.y), b.x - a.x; m = math.hypot(nx, nz) or 1; dx, dz = nx / m, nz / m; p = shapely.Point(q.x - dx * 1.7, q.y - dz * 1.7); l = 1
    k = math.atan2(-dx, dz); stoi.append(p); W[i]['lawki'].append([round(p.x, 2), round(wys(i, p.x, p.y), 2), round(p.y, 2), round(k, 3)])      # przód ławki: (−sin k, cos k)
for q in Z.warstwa('infrastructure', OK):
    if q['class'] == 'bench' and q['g'].geom_type == 'Point': lawka(q['g'])
    elif q['class'] == 'bench': lawka(q['g'].centroid)
z_mapy = len(stoi)
# place i deptaki: ktoś stoi i rozmawia
for q in Z.warstwa('land_use', OK) + Z.warstwa('infrastructure', OK):
    if q['class'] in ('pedestrian', 'plaza', 'playground', 'platform', 'beach') and 'Polygon' in q['g'].geom_type:
        g = q['g'].buffer(-1.2)
        for _ in range(min(14, int(q['g'].area / 160) + 1)):
            if g.is_empty: break
            for _ in range(20):
                p = shapely.Point(R.uniform(g.bounds[0], g.bounds[2]), R.uniform(g.bounds[1], g.bounds[3]))
                if g.contains(p) and (i := ark(p)) is not None: W[i]['osoby'].append([round(p.x, 2), round(wys(i, p.x, p.y), 2), round(p.y, 2), round(R.random() * 6.28, 2), R.randrange(9), R.randrange(3), round(.92 + R.random() * .12, 2)]); break
for i in range(4): json.dump(W[i], open(f'{D}/a{i}/ludziki.json', 'w'))
print('ławki', len(stoi), 'z mapy', z_mapy, 'osoby', [len(w['osoby']) for w in W])
