# Makieta Prenzlau, krok 1: podłoże. Wejście: warstwy Overture Maps (*.parquet), urzad.npz i lod2.json z urzad.py w katalogu podanym jako argument.
# Wyjście: robocze pliki dla budynki.mjs oraz siatka podłoża. Układ: metry, x wschód, z południe, środek w (LON0, LAT0).
import sys, json, math, numpy as np, pyarrow.parquet as pq, shapely, shapely.wkb as W, shapely.affinity as AF
from shapely.geometry import *; from shapely.ops import unary_union, linemerge, triangulate; from shapely.strtree import STRtree; from shapely.prepared import prep
from scipy.ndimage import gaussian_filter, map_coordinates
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import arkusz as AR
D = sys.argv[1]; LON0, LAT0, KX, KZ = AR.LONA, AR.LATA, AR.KX, AR.KZ; SX, SZ = 1000.0, 1580.0
RAMKA = AR.KADR_A; KADR = RAMKA.buffer(60)
xz = lambda a: np.column_stack([(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KZ])
geo = lambda g: shapely.transform(W.loads(g), xz)
def warstwa(t):
    L = []
    for r in pq.read_table(f'{D}/{t}.parquet').to_pylist():
        g = geo(r['geometry'])
        if not g.is_valid: g = g.buffer(0)
        if g.intersects(KADR): r['g'] = g; L.append(r)
    return L
# --- teren
Z_ = np.load(f'{D}/urzad.npz'); A = gaussian_filter(Z_['T'], 3.0); NAD, FOTO = Z_['N'], Z_['C']      # teren urzędowy 1 m, wysokość nad gruntem, zdjęcie (co 0,5 m)
def wys0(x, z):
    return map_coordinates(A, [(np.asarray(z, float) + SZ/2) * 2 - .5, (np.asarray(x, float) + SX/2) * 2 - .5], order=1, mode='nearest')
KROK = 10.0; NX, NZ = int(SX / KROK), int(SZ / KROK); JEZ = 14.0
gx, gz = np.meshgrid(np.linspace(-SX/2, SX/2, NX+1), np.linspace(-SZ/2, SZ/2, NZ+1)); H = np.maximum(wys0(gx, gz), JEZ + .55)
import os; WZ = os.environ.get('WEZLY', f'{D}/wezly.json'); wezly = json.load(open(WZ)) if AR.ARK and os.path.exists(WZ) else {}      # wspólne węzły na krawędziach arkuszy, żeby teren się schodził
for j in range(NZ + 1):
    for i in range(NX + 1): k = f'{round(gx[j, i] + AR.AX)},{round(gz[j, i] + AR.AZ)}'; H[j, i] = wezly.setdefault(k, float(H[j, i])) if i in (0, NX) or j in (0, NZ) or k in wezly else H[j, i]
json.dump(wezly, open(WZ, 'w'))
def wys(x, z):    # wysokość na siatce trójkątów (przekątna od lewego górnego do prawego dolnego)
    u = np.clip((np.asarray(x, float) + SX/2) / KROK, 0, NX - 1e-6); v = np.clip((np.asarray(z, float) + SZ/2) / KROK, 0, NZ - 1e-6); i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
    return np.where(a >= b, H[j, i] + a * (H[j, i+1] - H[j, i]) + b * (H[j+1, i+1] - H[j, i+1]), H[j, i] + b * (H[j+1, i] - H[j, i]) + a * (H[j+1, i+1] - H[j+1, i]))
pol = lambda g: [p for p in (getattr(g, 'geoms', [g])) if p.geom_type == 'Polygon' and p.area > .3] if not g.is_empty else []
U = lambda L: unary_union([g for g in L if not g.is_empty]) if L else Polygon()
# --- warstwy mapy
wat, lu, la, inf, seg, bud, cz = [warstwa(t) for t in ('water', 'land_use', 'land', 'infrastructure', 'segment', 'building', 'building_part')]
SZER = {'Ucker': 8.5, 'Quillow': 5, 'Alter Strom': 4.5, 'Schäfergraben': 3}
nazwa = lambda r: (r.get('names') or {}).get('primary')
przy_jez = lambda g: float(np.median(wys0(*np.array(g.representative_point().coords[0])[:, None]))) < JEZ + 1.5      # inne zbiorniki leżą wyżej, na wzgórzach
jezioro = U([r['g'] for r in wat if r['g'].geom_type.endswith('Polygon') and r['subtype'] != 'pond' and r['class'] != 'wastewater' and przy_jez(r['g'])])
staw = [r['g'] for r in wat if r['g'].geom_type.endswith('Polygon') and (r['subtype'] == 'pond' or r['class'] != 'wastewater' and not przy_jez(r['g']))]
woda = U([jezioro] + staw + [r['g'].buffer(SZER.get(nazwa(r), 2) / 2, join_style=1, cap_style=2) for r in wat if 'LineString' in r['g'].geom_type and r['class'] != 'drain'])
DROGI = {'primary': 8.6, 'secondary': 7.4, 'tertiary': 6.6, 'unclassified': 5.6, 'residential': 5.4, 'living_street': 5, 'service': 3.4, 'unknown': 3, 'track': 2.6, 'pedestrian': 6, 'footway': 2.0, 'cycleway': 2.2, 'path': 1.5, 'steps': 2.2}
drogi = [r for r in seg if r['subtype'] == 'road']; tunel = lambda r: any('is_tunnel' in (f['values'] or []) for f in (r.get('road_flags') or []))
jezd = lambda L, d=0: U([r['g'].buffer(DROGI.get(r['class'], 3) / 2 + d, join_style=1, cap_style=1 if r['class'] not in ('service', 'footway') else 2) for r in L])
GL = ('primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street')
glowne = jezd([r for r in drogi if r['class'] in GL]); serwis = jezd([r for r in drogi if r['class'] in ('service', 'unknown')])
zag = lambda k: [r['g'] for r in lu if r['class'] in k and 'Polygon' in r['g'].geom_type]; lad = lambda k: [r['g'] for r in la if r['class'] in k and 'Polygon' in r['g'].geom_type]
parking = U([r['g'] for r in inf if r['class'] in ('parking', 'parking_space') and 'Polygon' in r['g'].geom_type])
LOD = json.load(open(f'{D}/lod2.json')); LG = [Polygon([(q[0], q[2]) for q in r]).buffer(0) for b in LOD for r in b['ob'] if len(r) > 2]; OBCE = [Polygon(r).buffer(0) for r in json.load(open(f'{D}/lod2_obce.json'))]; LU = U(LG + OBCE)
ZABN = ('Marienkirche', 'Mitteltorturm', 'Blindower Torturm', 'Hexenturm', 'Pulverturm', 'Seilerturm', 'Steintorturm', 'St. Nikolaikirche', 'St. Jacobi', 'Dreifaltigkeitskirche', 'Heiliggeist-Kapelle', 'ehemalige Nikolai-Kirche', 'St. Sabinen')
def nad(g):      # mediana wysokości nad gruntem w obrysie
    m = shapely.points(np.random.default_rng(3).uniform(g.bounds[:2], g.bounds[2:], (400, 2))); m = shapely.get_coordinates(m[shapely.contains(g, m)]); j = np.clip(((m[:, 1] + SZ/2) * 2).astype(int), 0, NAD.shape[0]-1); i = np.clip(((m[:, 0] + SX/2) * 2).astype(int), 0, NAD.shape[1]-1); return float(np.median(NAD[j, i])) if len(m) else 0
osmWsz = bud; bud = []      # z mapy zostają zabytki i to, czego urząd nie ma, a co widać w pomiarze wysokości
for r in osmWsz:
    if nazwa(r) in ZABN: bud.append(r)
    elif r['g'].intersection(LU).area < .25 * r['g'].area and (h := nad(r['g'])) > 2.1: r['height'] = max(h, 2.4); bud.append(r)
print('z mapy zostaje', len(bud))
asfalt = U([glowne, serwis, parking]); budynki0 = U([r['g'] for r in bud] + LG + OBCE)
kraw = asfalt.buffer(.35, join_style=1).difference(asfalt)
chodnik = U([jezd([r for r in drogi if r['class'] in GL], 2.5), jezd([r for r in drogi if r['class'] in ('footway', 'pedestrian', 'cycleway', 'steps')])] + zag(('pedestrian', 'plaza')) + [r['g'] for r in inf if r['class'] == 'platform' and 'Polygon' in r['g'].geom_type])
sciezka = jezd([r for r in drogi if r['class'] in ('path', 'track')])
pomosty = U([r['g'].buffer(1.1, cap_style=2) if 'Line' in r['g'].geom_type else r['g'] for r in inf if r['class'] == 'pier']); mosty = U([r['g'].buffer(3, cap_style=2) if 'Line' in r['g'].geom_type else r['g'] for r in inf if r['subtype'] == 'bridge'])
woda = woda.difference(U([jezd([r for r in drogi if r['class'] in GL + ('service', 'footway', 'cycleway', 'path')], .6).intersection(woda.difference(jezioro.buffer(-6)))]))
wozd = budynki0.buffer(1.6, join_style=2); podworze = budynki0.buffer(9, join_style=1).buffer(-6.5).difference(budynki0)
# klasy podłoża od najważniejszej; reszta kadru to trawnik
from skimage import measure
JM = shapely.contains_xy(jezioro.difference(pomosty.buffer(1.2)), *(np.meshgrid((np.arange(SX) + .5) - SX/2, (np.arange(SZ) + .5) - SZ/2))); FF = FOTO.astype(float); FF = (FF[::2, ::2] + FF[1::2, 1::2]) / 2; NA = (NAD[::2, ::2] + NAD[1::2, 1::2]) / 2
tm = gaussian_filter((JM & (FF[..., 0] > FF[..., 1] - 1) & (NA > .3) & (NA < 4)).astype(float), 1.3); szuw = U([Polygon([(x + .5 - SX/2, y + .5 - SZ/2) for y, x in c]).buffer(0) for c in measure.find_contours(np.pad(tm, 1)[1:-1, 1:-1], .5) if len(c) > 12]).intersection(jezioro).simplify(.5); szuw = U([p for p in pol(szuw) if p.area > 25]); print('trzcinowiska', round(szuw.area)); woda = woda.difference(szuw)
KL = [('woda', woda), ('szuwary', szuw), ('asfalt', asfalt), ('kraweznik', kraw), ('chodnik', chodnik), ('sciezka', sciezka), ('boisko', U(zag(('pitch', 'track', 'stadium')))), ('plac_zabaw', U(zag(('playground',)))), ('kwiaty', U(zag(('flowerbed',)))),
      ('plaza', U(lad(('beach', 'sand')))), ('opaska', wozd), ('las', U(lad(('wood', 'scrub', 'shrubbery', 'heath')))), ('ogrodki', U(zag(('allotments',)))), ('ogrod', U(zag(('garden', 'vineyard')))),
      ('park', U(zag(('park', 'cemetery', 'dog_park', 'theme_park')))), ('laka', U(zag(('meadow', 'farmland')) + lad(('grassland',)))), ('przemysl', U(zag(('industrial', 'commercial', 'retail', 'construction', 'brownfield', 'garages', 'school', 'kindergarten')))), ('podworze', podworze), ('trawa', RAMKA)]
zostalo = RAMKA; kl = {}
KL.insert(12, ('mokradlo', U(lad(('wetland',)))))
for n, g in KL:
    g = g.simplify(.12).buffer(0); kl[n] = shapely.set_precision(zostalo.intersection(g), .01); zostalo = zostalo.difference(g).buffer(0)
    print(n, round(kl[n].area), end='; ')
print()
# --- cięcie na trójkąty terenu
KOM = []
for j in range(NZ):
    for i in range(NX):
        x0, z0 = -SX/2 + i * KROK, -SZ/2 + j * KROK; a, b, c, d = (x0, z0), (x0 + KROK, z0), (x0 + KROK, z0 + KROK), (x0, z0 + KROK); KOM += [Polygon([a, b, c]), Polygon([a, c, d])]
drz = STRtree(KOM); poz, kla, idx = [], [], []; NR = {n: ['woda', 'asfalt', 'kraweznik', 'chodnik', 'sciezka', 'boisko', 'plac_zabaw', 'kwiaty', 'plaza', 'opaska', 'las', 'szuwary', 'ogrodki', 'ogrod', 'park', 'laka', 'przemysl', 'podworze', 'trawa'].index({'mokradlo': 'laka'}.get(n, n)) for n, _ in KL}
okr = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > .004]      # także okruchy na granicach klas: bez nich w gruncie widać szpary
def dodaj(p, nr, hf):
    T = shapely.constrained_delaunay_triangles(p)
    for t in T.geoms:
        c = np.array(t.exterior.coords)[:3]
        if abs(kr := (c[1,0]-c[0,0])*(c[2,1]-c[0,1]) - (c[1,1]-c[0,1])*(c[2,0]-c[0,0])) < .004: continue
        if kr > 0: c = c[::-1]
        y = hf(c[:, 0], c[:, 1])
        for q, h in zip(c, y): poz.append((q[0], h, q[1])); kla.append(nr)
stawy = []
for p in pol(U(staw).intersection(RAMKA)) if staw else []: e = np.array(p.exterior.segmentize(4).coords); stawy.append((p.buffer(.6), max(float(np.percentile(wys(e[:, 0], e[:, 1]), 8)) - .5, JEZ - .05)))      # każdy staw ma jedno, płaskie lustro
def wodaH(x, z):
    h = np.maximum(wys(x, z) - .9, JEZ - .05)
    for p, y in stawy: h = np.where(shapely.intersects_xy(p, x, z), y, h)
    return np.where(shapely.intersects_xy(jezBuf, x, z), JEZ, h)
jezBuf = jezioro.buffer(1.0); shapely.prepare(jezBuf)
for n, g in kl.items():
    hf = wodaH if n == 'woda' else (lambda x, z: np.full(len(x), JEZ + .12)) if n == 'szuwary' else (lambda x, z: wys(x, z) - .10) if n == 'asfalt' else wys
    for p in pol(g):
        if n == 'woda':
            for q in pol(p.simplify(.4)): 
                for k in drz.query(q, 'intersects') if q.area < 60000 else []:
                    for w in okr(KOM[k].intersection(q)): dodaj(w, NR[n], hf)
                if q.area >= 60000: dodaj(q, NR[n], hf)
            continue
        for k in drz.query(p, 'intersects'):
            for w in okr(KOM[k].intersection(p)): dodaj(w, NR[n], hf)
nk = 19
# brzegi: ścianka od lądu do lustra wody
br = 0; BRZEG = RAMKA.exterior
for p in pol(kl['woda']):
    for ring in [p.exterior, *p.interiors]:
        c = np.array(LineString(ring).segmentize(8).coords); h1 = wys(c[:, 0], c[:, 1]) + .02; h0 = wodaH(c[:, 0], c[:, 1]) - .4
        for a in range(len(c) - 1):
            if BRZEG.distance(Point((c[a] + c[a+1]) / 2)) < .05: continue
            P = [(c[a, 0], h0[a], c[a, 1]), (c[a+1, 0], h0[a+1], c[a+1, 1]), (c[a+1, 0], h1[a+1], c[a+1, 1]), (c[a, 0], h1[a], c[a, 1])]
            for t in (0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2): poz.append(P[t]); kla.append(nk); br += 1
P = np.array(poz); K = np.array(kla, np.uint8); print('trójkąty podłoża', len(P) // 3, 'wysokości', P[:, 1].min(), P[:, 1].max())
np.savez_compressed(f'{D}/podloze.npz', P=P.astype(np.float32), K=K, H=H)
# --- dane dla kolejnych kroków
ring = lambda p: [[[round(x, 2), round(z, 2)] for x, z in r.coords] for r in [p.exterior, *p.interiors]]
B = []; zajete = []
for r in sorted(bud, key=lambda r: -r['g'].area):
    g = r['g'].intersection(RAMKA.buffer(-1.5))
    if r.get('is_underground'): continue
    for p in pol(g):
        if p.area < 7 or (p.area < 25 and p.area < r['g'].area * .8): continue
        B.append(dict(p=p, r=r))
T = STRtree([b['p'] for b in B]); wyn = []
for i, b in enumerate(B):
    p = b['p']
    for k in T.query(p, 'intersects'):
        if k < i and B[k].get('ok') and p.intersection(B[k]['p']).area > .15 * p.area: p = p.difference(B[k]['p'].buffer(.05, join_style=2))
    L = pol(p.simplify(.18)); 
    if not L: continue
    p = max(L, key=lambda q: q.area)
    if p.area < 7: continue
    b['p'] = shapely.set_precision(p, .02) if shapely.set_precision(p, .02).geom_type == 'Polygon' else p; b['ok'] = 1; wyn.append(b)
T = STRtree([b['p'] for b in wyn]); OUT = []
for i, b in enumerate(wyn):
    p, r = b['p'], b['r']; ex = shapely.geometry.polygon.orient(p, 1).exterior.coords; par = []
    sas = [wyn[k]['p'] for k in T.query(p.buffer(1), 'intersects') if k != i]; su = U([s.buffer(.7, join_style=2) for s in sas])
    for a, c in zip(ex[:-1], ex[1:]): l = LineString([a, c]); par.append(round(l.intersection(su).length / max(l.length, .01), 2))
    c = np.array(p.exterior.coords); h = wys(c[:, 0], c[:, 1]); mr = p.minimum_rotated_rectangle.exterior.coords; bok = sorted([math.dist(mr[0], mr[1]), math.dist(mr[1], mr[2])])
    OUT.append(dict(id=r['id'], ob=ring(shapely.geometry.polygon.orient(p, 1)), par=par, g0=round(float(h.min()), 2), g1=round(float(h.max()), 2), h=r['height'], fl=r['num_floors'], dach=r['roof_shape'], kl=r['class'], pod=r['subtype'], n=nazwa(r), pole=round(p.area, 1), sz=round(bok[0], 1), dl=round(bok[1], 1), c=[round(p.centroid.x, 1), round(p.centroid.y, 1)]))
linie = lambda k: [dict(k=r['class'], g=[[round(x, 2), round(z, 2)] for x, z in l.coords]) for r in inf + la if r['class'] in k for l in (getattr(r['g'], 'geoms', [r['g']])) if l.geom_type == 'LineString']
punkty = lambda L, k: [dict(k=r['class'], x=round(r['g'].x, 2), z=round(r['g'].y, 2)) for r in L if r['class'] in k and r['g'].geom_type == 'Point' and RAMKA.contains(r['g'])]
OSM = [dict(ob=[[round(x, 2), round(z, 2)] for x, z in p.exterior.coords], kl=r['class'], pod=r['subtype'], fl=r['num_floors'], n=nazwa(r)) for r in osmWsz for p in pol(r['g'])]
json.dump(dict(ramka=[[round(x, 2), round(z, 2)] for x, z in shapely.geometry.polygon.orient(RAMKA, 1).exterior.coords[:-1]], osm=OSM, czesci=[dict(b=r['building_id'], h=r['height'], g=ring(shapely.geometry.polygon.orient(r['g'], 1))) for r in cz if r['height']], budynki=OUT, linie=linie(('city_wall', 'wall', 'fence', 'hedge', 'retaining_wall', 'pier', 'tree_row')), punkty=punkty(la, ('tree', 'shrub')) + punkty(inf, ('street_lamp', 'bench', 'crossing', 'bus_stop', 'fountain', 'artwork')),
    wieze=[dict(n=nazwa(r), g=ring(r['g'])) for r in inf if r['class'] == 'defensive' and 'Polygon' in r['g'].geom_type], drogi=[dict(k=r['class'], n=nazwa(r), g=[[round(x, 2), round(z, 2)] for x, z in r['g'].coords]) for r in drogi if r['g'].geom_type == 'LineString'], H=H.round(3).tolist()), open(f'{D}/plan.json', 'w'))
import pickle; pickle.dump(dict(kl=kl, stawy=stawy, woda=woda, jezioro=jezioro, budynki=[b['p'] for b in wyn] + LG + OBCE, szuwary=szuw, pomosty=pomosty, asfalt=asfalt, glowne=glowne, chodnik=chodnik), open(f'{D}/klasy.pkl', 'wb'))
print('budynki', len(OUT), 'linie', len(linie(('city_wall',))), 'wieże', [nazwa(r) for r in inf if r['class'] == 'defensive'])
