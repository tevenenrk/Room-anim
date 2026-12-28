# Makieta Prenzlau: szyldy sklepów, tabliczki z nazwami ulic na skrzyżowaniach i znaki przy przejściach, w całym mieście. python szyldy.py <katalog z danymi> <assets/makieta>
# Nazwy i położenie lokali oraz ulic pochodzą z mapy (piesi.json), wygląd jest zmyślony. Format taki jak w narzedzia/kolobrzeg/szyldy.py, tabliczki i znaki są niemieckie.
import os, sys, re, json, gzip, math, difflib, pickle; os.environ.setdefault('MIASTO', 'prenzlau'); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kolobrzeg'))
import shapely, shapely.affinity; from shapely.geometry import Point, LineString; from shapely.strtree import STRtree
import zrodla as Z; from zrodla import AR, D
WY = sys.argv[2]; PI = json.loads(gzip.open(f'{WY}/piesi.json.gz').read()); BU = []
for i in range(4): BU += [g for g in shapely.get_parts(shapely.affinity.translate(shapely.union_all(pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['budynki']), *AR.SRODKI[i])) if g.geom_type == 'Polygon']
ZAB = [any(Point(x, z).within(g.buffer(3)) for _, r, x, z, _ in PI['m'] if r in ('christian_place_of_worship', 'museum', 'historic_site')) for g in BU]
KN = PI['kl']; E = [([PI['n'][a]] + [[p[j] / 10, p[j + 1] / 10] for j in range(0, len(p), 2)] + [PI['n'][b]], KN[k], PI['naz'][u], a, b) for a, b, k, u, p in PI['e']]
CH = STRtree([LineString(e[0]) for e in E if e[1] not in ('road', 'service', 'cycleway')]); chod = lambda p: CH.geometries[CH.nearest(p)].distance(p)
JEZ = {'primary': 7, 'secondary': 7, 'tertiary': 6.5, 'residential': 5.5, 'unclassified': 5.5, 'living_street': 4.5, 'service': 3.5}; BT = STRtree(BU)
AUT = [(g, JEZ[q['class']], q['class']) for q in Z.warstwa('segment', AR.CALOSC) if q['subtype'] == 'road' and q['class'] in JEZ for g in [q['g']] if g.geom_type == 'LineString']; AT = STRtree([a[0] for a in AUT])
wolne = lambda x, z, m=.7: AR.CALOSC.contains(Point(x, z)) and not any(BU[k].distance(Point(x, z)) < m for k in BT.query(Point(x, z).buffer(m + .1))) and not any(AUT[k][0].distance(Point(x, z)) < AUT[k][1] / 2 + .45 for k in AT.query(Point(x, z).buffer(5)))
S = []; BEZ = {'park', 'historic_site', 'town_hall', 'christian_place_of_worship', 'parking', 'atm', 'beach', 'zoo', 'high_school', 'college_university', 'police_station', 'music_venue', 'martial_arts_club', 'social_club', 'sports_and_recreation', 'religious_organization'}
JEDZ = ('restaurant', 'cafe', 'coffee', 'bistro', 'bar', 'lounge', 'pub', 'bakery', 'ice_cream', 'pizza', 'butcher', 'food')
def skroc(n):
    n = re.sub(r'\s+', ' ', n).strip(); c = re.search(r'["„”]([^"„”]{3,})["„”]', n)
    if len(n) > 24 and c: n = c.group(1)
    n = re.sub(r'\b(Dipl\.-[a-z]+\.|Inh\. .*|Fil\. .*|GmbH.*|e\.K\..*|eG.*|e\.V\..*|E\.v\..*|GbR.*|Handelsgesellschaft.*)', '', n).strip(' .,-&')
    for s in (' - ', ' – ', ', ', ' Prenzlau', ' Filiale', ' Marken-Discount'):
        if len(n) > 14 and s in n and len(n.split(s)[0]) > 3: n = n.split(s)[0]
    while len(n) > 28 and ' ' in n: n = n.rsplit(' ', 1)[0]
    while ' ' in n and n.rsplit(' ', 1)[1].lower() in ('im', 'und', 'u', '&', 'mit', 'der', 'von', 'zum', 'für'): n = n.rsplit(' ', 1)[0]
    return n.strip(' .,-"')
styl = lambda r, n='': 1 if any(k in r for k in JEDZ) else 6 if r == 'pharmacy' else 3 if any(k in r for k in ('clothing', 'jewelry', 'shoe', 'bridal', 'eyewear')) else 4 if any(k in r for k in ('bank', 'mobile_phone', 'hotel', 'grocery', 'discount', 'department', 'post_office')) else 0
zajete, byly = {}, set()
DUZE = ('grocery_store', 'discount_store', 'shopping', 'building_supply_store', 'department_store')
for n, r, x, z, a in sorted(PI['m'], key=lambda m: m[1] not in DUZE):
    p = Point(x, z); t = 'Zahnarztpraxis' if r == 'dental_clinic' else skroc(n); DAL = 45 if r in DUZE else 14      # gabinety bez nazwisk
    if r in BEZ or re.match(r'(Herr |Frau |Dr\.|Friedrichstraße|Funkturm|ATR )', n) or len(t) < 2 or r != 'dental_clinic' and any(difflib.SequenceMatcher(None, t.lower(), q).ratio() > .8 for q in byly): continue
    naj = None
    for k in sorted(BT.query(p.buffer(DAL + 2)), key=lambda k: BU[k].distance(p))[:2]:
        if BU[k].distance(p) > DAL or ZAB[k]: continue
        c = list(shapely.geometry.polygon.orient(BU[k], 1).exterior.coords)      # na zewnątrz jest (dz, −dx)
        for j in range(len(c) - 1):
            (ax, az), (bx, bz) = c[j], c[j + 1]; l = math.hypot(bx - ax, bz - az)
            if l < 2.6: continue
            tx, tz = (bx - ax) / l, (bz - az) / l; nx, nz = tz, -tx; u = max(0, min(l, (x - ax) * tx + (z - az) * tz)); mx, mz = ax + tx * u, az + tz * u
            if any(BU[q].contains(Point(mx + nx * 1.6, mz + nz * 1.6)) for q in BT.query(Point(mx, mz).buffer(2))): continue
            oc = math.hypot(mx - x, mz - z) + .7 * chod(Point(mx + nx * 2, mz + nz * 2)) + (4 if l < 4 else 0)
            if naj is None or oc < naj[0]: naj = (oc, k, j, ax, az, tx, tz, nx, nz, l, u)
    if not naj: continue
    _, k, j, ax, az, tx, tz, nx, nz, l, u = naj; w = min(max(1.6, .23 * len(t) + .8), l - .5, 4.8); h = .6 if w > 2 else .5; u = max(w / 2 + .25, min(l - w / 2 - .25, u)); Zj = zajete.setdefault((k, j), [])
    for prz in (0, 1, -1, 2, -2, 3, -3, 4, -4):
        uu = u + prz * (w + .3)
        if w / 2 + .2 <= uu <= l - w / 2 - .2 and all(abs(uu - q[0]) > (w + q[1]) / 2 + .15 for q in Zj): break
    else: continue
    Zj.append((uu, w)); byly.add(t.lower()); st = styl(r, n); mx, mz = ax + tx * uu, az + tz * uu; k = round(math.atan2(nz, nx), 3); S.append([0, round(mx + nx * .1, 2), 3.12, round(mz + nz * .1, 2), k, round(w, 2), h, t, st])
    if st == 1 and wolne(mx + nx * 2.3, mz + nz * 2.3, .8): S.append([3, round(mx + nx * 2.3 + tx * (w / 2 + .5), 2), 0, round(mz + nz * 2.3 + tz * (w / 2 + .5), 2), k, .58, .95, t, st])
# --- tabliczki ulic: na skrzyżowaniach różnych ulic, równolegle do swojej ulicy
W = {}
for P, kl, n, a, b in E:
    if n: W.setdefault(a, []).append((n, P)); W.setdefault(b, []).append((n, P[::-1]))
tab = []; ile = 0
for v, L in sorted(W.items()):
    if len({n for n, _ in L}) < 2: continue
    for n in sorted({n for n, _ in L}):
        P = max((P for m, P in L if m == n), key=lambda P: LineString(P).length); g = LineString(P)
        if g.length < 6 or any(m == n and math.hypot(P[0][0] - q[0], P[0][1] - q[1]) < 110 for m, q in tab): continue
        q0, q1 = g.interpolate(3), g.interpolate(min(g.length, 12)); dx, dz = q1.x - q0.x, q1.y - q0.y; l = math.hypot(dx, dz) or 1; dx /= l; dz /= l; ok = False
        for bok in (2.4, 3.4, 4.6, 1.7, 5.8):
            for st in (1, -1):
                for wz in (0, 2.5, 5):
                    x, z = q0.x + dx * wz - dz * st * bok, q0.y + dz * wz + dx * st * bok
                    if not ok and wolne(x, z, .5) and all(math.hypot(x - o[1], z - o[3]) > 1.4 for o in S if o[0] in (1, 2)): S.append([1, round(x, 2), 2.55, round(z, 2), round(math.atan2(dz, dx) + math.pi / 2, 3), round(max(.75, .082 * len(n) + .2), 2), .24, n, 1]); ok = True
        if ok: tab.append((n, P[0])); ile += 1
# --- Zeichen 350 przy pasach, po prawej stronie jadących
zn = 0
for q in Z.warstwa('infrastructure', AR.CALOSC):
    if q['class'] != 'crossing' or q['g'].geom_type != 'Point': continue
    p = q['g']; T = dict(q.get('source_tags') or [])
    if T.get('crossing') in ('traffic_signals', 'unmarked', 'informal') or T.get('crossing:markings') in ('no', 'dots'): continue
    k = [j for j in AT.query(p.buffer(6)) if AUT[j][2] != 'service']
    if not k: continue
    g, sz, _ = AUT[min(k, key=lambda j: AUT[j][0].distance(p))]; u = g.project(p); a, b = g.interpolate(max(0, u - 2)), g.interpolate(min(g.length, u + 2)); dx, dz = b.x - a.x, b.y - a.y; l = math.hypot(dx, dz)
    if l < .5: continue
    dx, dz = dx / l, dz / l
    for st in (1, -1):
        qx, qz = p.x - dz * st * (sz / 2 + .9) - dx * st * 2.2, p.y + dx * st * (sz / 2 + .9) - dz * st * 2.2
        if wolne(qx, qz, .5) and all(math.hypot(qx - o[1], qz - o[3]) > 3 for o in S if o[0] in (1, 2)): S.append([2, round(qx, 2), 2.5, round(qz, 2), round(math.atan2(-dz * st, -dx * st), 3), .6, .6, 'Z350', 0]); zn += 1
json.dump(dict(s=S), gzip.open(f'{WY}/szyldy.json.gz', 'wt', compresslevel=9), ensure_ascii=False, separators=(',', ':')); print('szyldy', sum(q[0] == 0 for q in S), 'potykacze', sum(q[0] == 3 for q in S), 'tabliczki', ile, 'różnych', len({m for m, _ in tab}), 'znaki', zn); print([q[7] for q in S if q[0] == 0])
