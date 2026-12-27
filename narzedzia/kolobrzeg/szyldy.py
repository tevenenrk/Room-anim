# Makieta Kołobrzegu, krok 10: szyldy, tabliczki z nazwami ulic i znaki wzdłuż trasy spaceru. python szyldy.py <katalog z danymi> <katalog assets/kolobrzeg>
# Nazwy lokali i ich położenie z mapy (te same miejsca co w piesi.json), nazwy ulic z sieci chodników; wygląd szyldów jest zmyślony, tabliczki ulic naśladują kołobrzeskie (niebieskie, z białym polem herbu).
# szyldy.json.gz: s = [[rodzaj, x, wysokość nad chodnikiem, z, kierunek, szerokość, wysokość, napis, styl], …]; rodzaje: 0 szyld na ścianie, 1 tabliczka ulicy na słupku, 2 znak drogowy na słupku, 3 potykacz
import os, sys, re, json, gzip, math, difflib, shapely, shapely.affinity
from shapely.geometry import Point, LineString; from shapely.strtree import STRtree
import zrodla as Z; from zrodla import AR, D
WY = sys.argv[2]; TRASY = [json.load(open(f'{WY}/{n}')) for n in ('trasa.json', 'trasa2.json') if os.path.exists(f'{WY}/{n}')]; TRD = shapely.MultiLineString([q['P'] for q in TRASY])      # szyldy przy obu trasach: do ratusza i do latarni
PI = json.loads(gzip.open(f'{WY}/piesi.json.gz').read()); ZAS = 42
BU, DR, PRZ, ZAB, BR = [], [], [], [], []      # BR: bramy przejazdowe w budynkach – nad nimi nie wisi szyld
for i in range(4):
    sx, sz = AR.SRODKI[i]; P = json.load(open(f'{D}/a{i}/plan.json')); BU += [shapely.affinity.translate(shapely.Polygon(b['ob'][0], b['ob'][1:]).buffer(0), sx, sz) for b in P['budynki']]; ZAB += [bool(re.search('Ratusz|Bazylika|Kości|Baszta|Urząd|Katedra|Cerkiew|Latarnia', b['n'] or '')) for b in P['budynki']]
    DR += [(LineString([(x + sx, z + sz) for x, z in r['g']]), r['k']) for r in P['drogi'] if len(r['g']) > 1]; PRZ += [(q['x'] + sx, q['z'] + sz) for q in P['punkty'] if q['k'] == 'crossing']; BR += [(LineString([(q[0] + sx, q[1] + sz), (q[2] + sx, q[3] + sz)]), q[4]) for b in P['budynki'] for q in b.get('prz') or []]
BT = STRtree(BU); JEZ = {'primary': 7, 'secondary': 7, 'tertiary': 6.5, 'residential': 5.5, 'unclassified': 5.5, 'living_street': 4.5, 'service': 3.5}; AUT = [(g, JEZ[k]) for g, k in DR if k in JEZ]; AT = STRtree([g for g, _ in AUT])
wolne = lambda x, z, m=.7: not any(BU[k].distance(Point(x, z)) < m for k in BT.query(Point(x, z).buffer(m + .1))) and not any(AUT[k][0].distance(Point(x, z)) < AUT[k][1] / 2 + .45 for k in AT.query(Point(x, z).buffer(5)))
S = []
# --- szyldy lokali: na ścianie najbliższej miejscu, zwróconej ku ulicy
BEZ = {'park', 'historic_site', 'town_hall', 'train_station', 'christian_place_of_worship', 'parking', 'atm', 'landmark_and_historical_building', 'monument', 'fountain', 'public_plaza', 'structure_and_geography', 'beach', 'pier', 'history_museum'}
JEDZ = ('restaurant', 'cafe', 'coffee', 'diner', 'bar', 'pub', 'bakery', 'ice_cream', 'pizza', 'fish', 'burger', 'sushi', 'food')
def skroc(n):
    n = re.sub(r'\s+', ' ', n).strip(); c = re.search(r'["„”]([^"„”]{3,})["„”]', n)
    if len(n) > 24 and c: n = c.group(1)
    for s in (' - ', ' – ', ', ', '. ', ' Kołobrzeg', ' Kolobrzeg', ' w Kołobrzegu', ' W Kołobrzegu'):
        if len(n) > 14 and s in n and len(n.split(s)[0]) > 3: n = n.split(s)[0]
    while len(n) > 28 and ' ' in n: n = n.rsplit(' ', 1)[0]
    while ' ' in n and n.rsplit(' ', 1)[1].lower() in ('w', 'of', 'the', 'pod', 'i', '&', 'na', 'do', 'z', 'in', 'of the', 'dwoma', 'city'): n = n.rsplit(' ', 1)[0]
    return n.strip(' .,-"')
styl = lambda r, n='': 1 if any(k in r for k in JEDZ) else 2 if 'pharmacy' in r and 'aptek' in n.lower() else 3 if any(k in r for k in ('clothing', 'sportswear', 'jewelry', 'cosmetics', 'shoe', 'fashion')) else 4 if any(k in r for k in ('bank', 'mobile_phone', 'hotel')) else 0
zajete = {}; byly = set()
for n, r, x, z, a in PI['m']:
    p = Point(x, z)
    if math.hypot(x + 1139, z + 1211.3) < 33: continue      # fort pod latarnią ma własny napis
    if TRD.distance(p) > ZAS or r in BEZ or re.fullmatch(r'[A-Z0-9]{6,}', n) or re.match(r'(ul\.|Plac |Pomnik|Fontanna|Promenada|Oddział|Kwatery|Pkp$|Apartament)', n): continue
    t = skroc(n)
    if len(t) < 2 or any(difflib.SequenceMatcher(None, t.lower(), q).ratio() > .8 for q in byly): continue
    kand = sorted(BT.query(p.buffer(14)), key=lambda k: BU[k].distance(p))[:2]; naj = None
    for k in kand:
        if BU[k].distance(p) > 12 or ZAB[k]: continue
        c = list(shapely.geometry.polygon.orient(BU[k], 1).exterior.coords)      # przeciwnie do zegara w układzie (x, z): na zewnątrz jest (dz, −dx)
        for j in range(len(c) - 1):
            (ax, az), (bx, bz) = c[j], c[j + 1]; l = math.hypot(bx - ax, bz - az)
            if l < 2.6: continue
            tx, tz = (bx - ax) / l, (bz - az) / l; nx, nz = tz, -tx; u = max(0, min(l, (x - ax) * tx + (z - az) * tz)); mx, mz = ax + tx * u, az + tz * u
            if any(BU[q].contains(Point(mx + nx * 1.6, mz + nz * 1.6)) for q in BT.query(Point(mx, mz).buffer(2))): continue      # ściana wspólna z sąsiadem
            oc = math.hypot(mx - x, mz - z) + .35 * TRD.distance(Point(mx + nx * 2, mz + nz * 2)) + (4 if l < 4 else 0)
            if naj is None or oc < naj[0]: naj = (oc, k, j, ax, az, tx, tz, nx, nz, l, u)
    if not naj: continue
    _, k, j, ax, az, tx, tz, nx, nz, l, u = naj; w = min(max(1.6, .23 * len(t) + .8), l - .5, 4.8); h = .6 if w > 2 else .5; u = max(w / 2 + .25, min(l - w / 2 - .25, u)); Zj = zajete.setdefault((k, j), [])
    for prz in (0, 1, -1, 2, -2):      # obok siebie, nie jeden na drugim
        uu = u + prz * (w + .3)
        if w / 2 + .2 <= uu <= l - w / 2 - .2 and all(abs(uu - q[0]) > (w + q[1]) / 2 + .15 for q in Zj) and all(g.distance(Point(ax + tx * uu, az + tz * uu)) > (w + pw) / 2 + .5 for g, pw in BR): break
    else: continue
    Zj.append((uu, w)); byly.add(t.lower()); st = styl(r, n); mx, mz = ax + tx * uu, az + tz * uu
    S.append([0, round(mx + nx * .1, 2), 3.12, round(mz + nz * .1, 2), round(math.atan2(nz, nx), 3), round(w, 2), h, t, st])
    if st == 1 and wolne(mx + nx * 2.3, mz + nz * 2.3, .8): S.append([3, round(mx + nx * 2.3 + tx * (w / 2 + .5), 2), 0, round(mz + nz * 2.3 + tz * (w / 2 + .5), 2), round(math.atan2(nz, nx), 3), .58, .95, t, st])
# --- tabliczki z nazwami ulic: na początku trasy i tam, gdzie zmienia się ulica
IMIONA = {'Adama': 'A.', 'Marii': 'M.', 'Władysława': 'Wł.', 'Stanisława': 'St.', 'Edmunda': 'E.', 'Emilii': 'E.', 'Henryka': 'H.', 'Juliusza': 'J.', 'Józefa': 'J.', 'Jana': 'J.', 'Stefana': 'S.', 'Tadeusza': 'T.', 'Mikołaja': 'M.', 'Bolesława': 'B.', 'Ludwika': 'L.', 'Cypriana': 'C.', 'Fryderyka': 'F.', 'Ignacego': 'I.'}
STOPNIE = {'Podporucznika': 'ppor.', 'Podporucznik': 'ppor.', 'Generała': 'gen.', 'Kapitana': 'kpt.', 'Majora': 'mjr.', 'Księdza': 'ks.', 'Biskupa': 'bp.', 'Świętego': 'św.'}
def tabl(n):
    w = n.split()
    if w[0] in ('Plac', 'Aleja', 'Skwer', 'Bulwar', 'Rondo'): return {'Plac': 'pl. ', 'Aleja': 'al. '}.get(w[0], w[0] + ' ') + ' '.join(w[1:])
    return 'ul. ' + ' '.join(STOPNIE.get(q, IMIONA.get(q, q) if i < len(w) - 1 else q) for i, q in enumerate(w))
def slupek(s, kier, napis, strona=(1, -1)):      # s: metry od początku trasy; szuka wolnego miejsca z boku chodnika
    p = TR.interpolate(s); q = TR.interpolate(min(TR.length, s + 3)); dx, dz = q.x - p.x, q.y - p.y; l = math.hypot(dx, dz) or 1; dx, dz = dx / l, dz / l
    for bok in (2.2, 3.2, 1.6, 4.4, 5.6):
        for st in strona:
            for wz in (0, 2.5, -2.5, 5, -5):
                x, z = p.x + dx * wz + dz * st * bok * -1, p.y + dz * wz - dx * st * bok * -1
                if wolne(x, z, .9) and all(math.hypot(x - o[1], z - o[3]) > 6 for o in S if o[0] in (1, 2)): S.append([1, round(x, 2), 2.55, round(z, 2), round(kier, 3), round(max(1.1, .088 * len(napis) + .55), 2), .3, napis, 0]); return True
    return False
ile = 0
for T in TRASY:
  TR = LineString(T['P']); s = 0; pop = None
  for n, d in T['u']:
    if n and n != pop:
      a, b = TR.interpolate(min(TR.length, s + 4)), TR.interpolate(min(TR.length, s + 16)); ile += slupek(min(TR.length - 1, s + 5), math.atan2(b.y - a.y, b.x - a.x) + math.pi / 2, tabl(n))
    pop = n or pop; s += d
# --- znaki przy przejściach dla pieszych w pobliżu trasy: D-6 z obu stron jezdni, zwrócone do nadjeżdżających
zn = 0
for x, z in PRZ:
    p = Point(x, z)
    if TRD.distance(p) > 28: continue
    k = AT.query_nearest(p, max_distance=6)
    if not len(k): continue
    g, sz = AUT[k[0]]; u = g.project(p); a, b = g.interpolate(max(0, u - 2)), g.interpolate(min(g.length, u + 2)); dx, dz = b.x - a.x, b.y - a.y; l = math.hypot(dx, dz)
    if l < .5: continue
    dx, dz = dx / l, dz / l
    for st in (1, -1):      # po prawej stronie jadących, dwa metry przed pasami
        qx, qz = x - dz * st * (sz / 2 + .9) - dx * st * 2.2, z + dx * st * (sz / 2 + .9) - dz * st * 2.2
        if wolne(qx, qz, .5) and all(math.hypot(qx - o[1], qz - o[3]) > 3 for o in S if o[0] in (1, 2)): S.append([2, round(qx, 2), 2.5, round(qz, 2), round(math.atan2(-dz * st, -dx * st), 3), .6, .6, 'D-6', 0]); zn += 1
GLAZ = 18.5      # poziom gruntu pod głazem z kotwicą przy molo (bulwar.mjs)
# --- napis nad tablicami pamiątkowymi na murze fortu pod latarnią (ściana od wschodu, patrz morskie.mjs)
S.insert(0, [0, -1113.6, 2.78, -1203.15, 0.103, 5.6, .66, 'ZGINĘLI NA MORZU', 5, 18.4]); S.insert(1, [0, -646.54, .86, -1217.47, -1.371, 1.24, .46, 'BULWAR IM. J. SZYMAŃSKIEGO', 5, GLAZ])      # na początku listy: gdyby zabrakło miejsca na płótnie z napisami, ten zostaje
json.dump(dict(s=S), gzip.open(f'{WY}/szyldy.json.gz', 'wt', compresslevel=9), ensure_ascii=False, separators=(',', ':')); print('szyldy', sum(q[0] == 0 for q in S), 'potykacze', sum(q[0] == 3 for q in S), 'tabliczki', ile, 'znaki', zn)
