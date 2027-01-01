# Makieta Kołobrzegu, krok 2: podłoże (klasy, siatka trójkątów) i plan dla kolejnych kroków. python podloze.py <katalog z danymi>; arkusz w zmiennej ARK
import sys, os, json, math, pickle, numpy as np, shapely, shapely.affinity as AF
from shapely.geometry import *; from shapely.ops import linemerge; from shapely.strtree import STRtree; from scipy.ndimage import gaussian_filter, map_coordinates
import zrodla as Z, mosty as MW; from zrodla import AR, D
WY = f'{D}/a{AR.ARK}'; SX, SZ, JEZ = float(AR.SX), float(AR.SZ), AR.JEZ; RAMKA = AR.KADR_A; tu = AR.tu; OBSZ = AF.translate(RAMKA, AR.AX, AR.AZ).buffer(60); KADR = RAMKA.buffer(60)
def warstwa(t): L = Z.warstwa(t, OBSZ); [r.update(g=tu(r['g'])) for r in L]; return L
U = lambda L: shapely.union_all([g for g in L if not g.is_empty]) if len(L) else Polygon()
pol = lambda g: [p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == 'Polygon' and p.area > .3]
nazwa = Z.nazwa
# --- teren: siatka co 10 m z wysokości wypełnionych nad wodą poziomem nabrzeża
A = np.load(f'{D}/T1.npy'); X0, Z0 = np.load(f'{D}/T1o.npy'); A = gaussian_filter(A, 1.2); wys1 = lambda x, z: map_coordinates(A, [np.asarray(z, float) + AR.AZ - Z0 - .5, np.asarray(x, float) + AR.AX - X0 - .5], order=1, mode='nearest')
KROK = 10.0; NX, NZ = int(SX / KROK), int(SZ / KROK); gx, gz = np.meshgrid(np.linspace(-SX/2, SX/2, NX + 1), np.linspace(-SZ/2, SZ/2, NZ + 1)); H = wys1(gx, gz)
if AR.ARK == 2: H = np.minimum(H, 18.4 + np.clip(np.hypot(gx + 39, gz + 211.3) - 36, 0, None) * .1); H = np.where((abs(gx - 220) < 11) & (gz < -199) & (gz > -221), H - np.where(gz < -215, 1.8, np.where(gz < -205, 1.9, .5)), H); H = np.where((abs(gx - 220) < 21) & (gz > -191) & (gz < -189), np.minimum(H, 20.55), H)      # pod tarasami pomnika Zaślubin grunt schodzi pod bryłę schodów i płyt      # plac pod latarnią jest płaski; w danych wysokościowych od wschodu sterczy tam dwumetrowy garb (korony drzew i dachy)
def wys(x, z):
    u = np.clip((np.asarray(x, float) + SX/2) / KROK, 0, NX - 1e-6); v = np.clip((np.asarray(z, float) + SZ/2) / KROK, 0, NZ - 1e-6); i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
    return np.where(a >= b, H[j, i] + a * (H[j, i+1] - H[j, i]) + b * (H[j+1, i+1] - H[j, i+1]), H[j, i] + b * (H[j+1, i] - H[j, i]) + a * (H[j+1, i+1] - H[j+1, i]))
# --- warstwy mapy
lu, la, inf, seg, wat = [warstwa(t) for t in ('land_use', 'land', 'infrastructure', 'segment', 'water')]; WD = {k: tu(g) for k, g in pickle.load(open(f'{D}/woda.pkl', 'rb')).items()}
zag = lambda *k: [r['g'] for r in lu if r['class'] in k and 'Polygon' in r['g'].geom_type]; lad = lambda *k: [r['g'] for r in la if r['class'] in k and 'Polygon' in r['g'].geom_type]
STAR = tu(Polygon([(100, -265), (270, -265), (395, -170), (432, -80), (430, 140), (350, 262), (222, 285), (130, 160), (30, 60), (8, -60), (60, -170)])); shapely.prepare(STAR)      # starówka
DROGI = {'primary': 7.2, 'secondary': 7.2, 'tertiary': 6.8, 'unclassified': 5.6, 'residential': 5.6, 'living_street': 5, 'service': 3.4, 'unknown': 3, 'track': 2.6, 'pedestrian': 5, 'footway': 2.2, 'cycleway': 2.2, 'path': 1.5, 'steps': 2.4}; GL = ('primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street')
flaga = lambda r, f: any(f in (q['values'] or []) and not q['between'] for q in (r.get('road_flags') or []) + (r.get('rail_flags') or [])); drogi = [r for r in seg if r['subtype'] == 'road' and not flaga(r, 'is_tunnel') and not flaga(r, 'is_indoor') and not flaga(r, 'is_abandoned')]
# mosty i wiadukty z własnym przebiegiem: droga, która idzie górą, znika z gruntu; to, co biegnie pod spodem, zostaje
WIAD = [{**m, 'ob': tu(m['ob']), 'os': [[x - AR.AX, z - AR.AZ, y] for x, z, y in m['os']], **({'lampy': [[x - AR.AX, z - AR.AZ, *q] for x, z, *q in m['lampy']]} if 'lampy' in m else {}), **({'windy': [[x - AR.AX, z - AR.AZ, q] for x, z, q in m['windy']]} if 'windy' in m else {})} for m in MW.wiadukty(lambda x, z: wys1([x - AR.AX], [z - AR.AZ])[0])]; WIAD = [m for m in WIAD if m['ob'].intersects(KADR)]; GORA = []
for r in list(drogi) if WIAD else []:
    q = MW.na_moscie(r['g'], WIAD) if 'Line' in r['g'].geom_type else []
    if not q: continue
    GORA += [dict(k=r['class'], g=g) for g in q]; g = r['g'].difference(U([k.buffer(.05) for k in q])); drogi = [d for d in drogi if d is not r] + [{**r, 'g': k} for k in shapely.get_parts(g) if k.geom_type == 'LineString' and k.length > 1.5]
POD = U([m['ob'].buffer(.5) if m['typ'] == 'schody' else m['ob'] for m in WIAD if m['typ'] != 'kladka'])      # plac pod estakadami i pod schodami kładki jest wybrukowany
pow_ = lambda r: next((q['value'] for q in r.get('road_surface') or [] if not q.get('between')), next((q['value'] for q in r.get('road_surface') or []), None))
buf = lambda L, d=0, s=None: U([r['g'].buffer((s or DROGI.get(r['class'], 3)) / 2 + d, join_style=1, cap_style=1 if r['class'] not in ('service', 'footway', 'steps') else 2) for r in L])
kostka = lambda r: STAR.contains(r['g'].centroid) or pow_(r) == 'paving_stones' and r['class'] in ('living_street', 'service', 'residential')
jezdnie = [r for r in drogi if r['class'] in GL + ('service', 'unknown')]; morze, rzeki, staw = WD['morze'], WD['rzeki'], WD['staw']; jezd = buf(jezdnie); ruchl = buf([r for r in drogi if r['class'] in ('footway', 'pedestrian', 'cycleway', 'steps')])
strugi = U([r['g'].buffer(1.0) for r in wat if 'Line' in r['g'].geom_type and r['class'] in ('stream', 'drain')]).difference(jezd.buffer(1.2)).difference(ruchl.buffer(.5)).difference(U([rzeki, morze]).buffer(.5)); woda = U([rzeki, staw, strugi]).difference(morze)
miejsca = [r['g'] for r in inf if r['class'] == 'parking_space' and r['g'].geom_type == 'Polygon']; park = [r['g'] for r in inf if r['class'] == 'parking' and 'Polygon' in r['g'].geom_type]; tory = [r for r in seg if r['subtype'] == 'rail' and r['class'] == 'standard_gauge' and not flaga(r, 'is_abandoned')]
BRAMY_PIESZE = ('a92e1172',)      # kamienica przy Gierczak 40: obok bramy z jezdnią jest druga, dla pieszych
BUD = []; USUN = ('66a909c4',) + MW.BEZ_DOMOW      # obrysy z mapy, których w rzeczywistości nie ma: „dom” na środku placu Ratuszowego (to ogródki pod namiotami)
for b in pickle.load(open(f'{D}/bud.pkl', 'rb')):
    if str(b['id']).startswith(USUN): continue
    p = tu(b['p'])
    if p.intersects(KADR): BUD.append({**b, 'p': p, 'cz': [{**c, 'g': tu(c['g'])} for c in b['cz']]})
BOI = U([r['g'].buffer(-1) for r in lu if r['class'] in ('pitch', 'track')]); BUD = [b for b in BUD if b['kl'] or b['n'] or b['fl'] or b['p'].intersection(BOI).area < .3 * b['p'].area]      # obrysy bez opisu na boiskach to pomyłki automatu
dachy0 = U([b['p'] for b in BUD if b['kl'] not in ('roof', 'carport')]); mieszk = U(zag('residential', 'garages', 'retail', 'commercial', 'industrial', 'school', 'kindergarten', 'hospital', 'construction', 'brownfield', 'military_hospital')); trawniki = U(zag('grass', 'village_green', 'greenfield', 'recreation_ground', 'dog_park') + lad('grass')); plaza = WD['plaza'].difference(U(lad('grassland', 'scrub')))
falo = U([r['g'] for r in inf if r['class'] == 'breakwater']); nabrz = [r for r in inf if r['class'] == 'quay' and 'Line' in r['g'].geom_type]; pasNab = U([r['g'].buffer(9) for r in nabrz]); brzegP = plaza.buffer(70); wydma = U([g for g in lad('grassland') if g.intersects(brzegP)] + [r['g'] for r in la if r['class'] == 'sand' and 'Polygon' in r['g'].geom_type and False])
bruk = U([r['g'].buffer(DROGI.get(r['class'], 3) / 2, join_style=1, cap_style=1 if r['class'] != 'service' else 2) for r in jezdnie if kostka(r)]); asf = U([r['g'].buffer(DROGI.get(r['class'], 3) / 2, join_style=1, cap_style=1 if r['class'] != 'service' else 2) for r in jezdnie if not kostka(r)]); krN = U([jezd, U(park)])
dach_ziel = {'boisko': zag('pitch'), 'tartan': zag('track')}
gestosc = lambda g: g.intersection(trawniki).area / max(g.area, 1); zwarte = U([g for r in lu if r['class'] in ('residential', 'retail', 'commercial', 'school', 'hospital', 'kindergarten', 'garages') and (g := r['g']) is not None and 'Polygon' in g.geom_type and gestosc(g.buffer(0)) > .07])      # kwartały dokładnie zmapowane: gdzie nie ma trawnika, tam jest nawierzchnia
PLAC_LAT = [shapely.geometry.Point(-39, -211.3).buffer(35), shapely.affinity.rotate(shapely.box(199.7, -226, 237.7, -188.6), 4.3, origin=(218.7, -208))] if AR.ARK == 2 else []      # plac z klinkieru wokół muru fortu pod latarnią (na mapie jest tam trawnik, na zdjęciach bruk)
# plac przed galerią i wejściem na molo oraz dziedziniec muzeum przy Gierczak (na mapie trawa, na zdjęciach płyty i asfalt z wyspami trawy)
if AR.ARK == 2: PLAC_LAT += [Polygon([(x + 1100, z + 1000) for x, z in w]) for w in ([(-642.5, -1061.5), (-645, -1092), (-652, -1085), (-658, -1090), (-662, -1080), (-690, -1070.5), (-688, -1067.3)], [(-641, -1163), (-646.5, -1160), (-651, -1142), (-651, -1085), (-644, -1088), (-640, -1100)], [(-645.5, -1236), (-629.9, -1236), (-629.9, -1204), (-644.8, -1204)])]
MUZ = []
if AR.ARK == 0:
    mu = lambda L: Polygon([(195.8 - .804 * u - .597 * d, 112.8 - .597 * u + .804 * d) for u, d in L]); MUZ = [mu([(-4, 0), (43, 0), (50, 8), (50, 57), (-3, 57)]).difference(U([mu(w).buffer(-.6).buffer(.6) for w in ([(28.5, 21), (35.5, 21), (35.5, 36), (30, 36)], [(5, 20), (13, 19), (16, 27), (11, 34), (5, 33)], [(17, 22), (27, 21), (27.5, 33), (17, 33)], [(14, 37), (28, 36.5), (26, 42.5), (16, 42.5)], [(2, 46.5), (42, 46.5), (42, 58), (2, 58)])]))]
    PLAC_LAT += [Polygon([(209, 103), (199, 118.5), (212, 128), (228.6, 121), (230, 117.3), (218, 108.6)])]
KL = [('morze', morze.difference(falo)), ('woda', woda.difference(falo)), ('glazy', falo), ('bruk', bruk.difference(asf)), ('plyty', POD.difference(U([jezd.buffer(.35), buf(tory, 0, 4.2)]))), ('asfalt', U([asf, U([g for g in park if not STAR.contains(g.centroid)])] + MUZ).difference(U(miejsca))), ('plyty', U(PLAC_LAT + miejsca + zag('pedestrian', 'plaza') + [buf([r for r in drogi if r['class'] == 'pedestrian' and not STAR.contains(r['g'].centroid)], 1.6)] + [r['g'] for r in inf if r['class'] == 'platform' and 'Polygon' in r['g'].geom_type] + [g for g in park if STAR.contains(g.centroid)])), ('kraweznik', krN.buffer(.35, join_style=1).difference(krN)),
      ('chodnik', ruchl), ('tory', buf(tory, 0, 4.2)), ('sciezka', buf([r for r in drogi if r['class'] in ('path', 'track')])), ('kwiaty', U(zag('flowerbed'))), ('boisko', U(dach_ziel['boisko'])), ('tartan', U(dach_ziel['tartan'])), ('plac_zabaw', U(zag('playground'))), ('wydma', wydma), ('plaza', plaza), ('las', U(lad('wood', 'forest', 'scrub', 'shrubbery'))), ('trawa', trawniki),
      ('ogrodki', U(zag('allotments'))), ('ogrod', U(zag('garden'))), ('laka', U(zag('meadow', 'cemetery') + lad('grassland'))), ('park', U(zag('park'))), ('opaska', dachy0.buffer(1.6, join_style=2)), ('nabrzeze', pasNab), ('przemysl', U(zag('industrial', 'railway', 'marina', 'construction', 'brownfield', 'military')).difference(U(zag('park')))), ('podworze', U([zwarte, STAR, dachy0.buffer(9).buffer(-6)])), ('trawa2', RAMKA)]
if os.environ.get('DBG'): print({k: round(g.area) for k, g in KL})
zostalo = RAMKA; kl = {}
for n, g in KL:
    g = g.simplify(.10).buffer(0); q = shapely.set_precision(zostalo.intersection(g), .01); zostalo = zostalo.difference(g).buffer(0); n = 'trawa' if n == 'trawa2' else n; kl[n] = U([kl[n], q]) if n in kl else q
print('arkusz', AR.ARK, {n: round(g.area) for n, g in kl.items()})
# --- cięcie na trójkąty terenu
KOM = [t for j in range(NZ) for i in range(NX) for x0, z0 in [(-SX/2 + i * KROK, -SZ/2 + j * KROK)] for t in (Polygon([(x0, z0), (x0 + KROK, z0), (x0 + KROK, z0 + KROK)]), Polygon([(x0, z0), (x0 + KROK, z0 + KROK), (x0, z0 + KROK)]))]
drz = STRtree(KOM); poz, kla = [], []; NR = AR.KLASY.index; okr = lambda g: [p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == 'Polygon' and p.area > .004]
def dodaj(p, nr, hf):
    for t in shapely.constrained_delaunay_triangles(p).geoms:
        c = np.array(t.exterior.coords)[:3]; kr = (c[1,0]-c[0,0])*(c[2,1]-c[0,1]) - (c[1,1]-c[0,1])*(c[2,0]-c[0,0])
        if abs(kr) < .004: continue
        c = c[::-1] if kr > 0 else c; poz.extend((q[0], h, q[1]) for q, h in zip(c, hf(c[:, 0], c[:, 1]))); kla.extend([nr] * 3)
stawy = []
for p in pol(U([staw, strugi]).intersection(KADR)): e = np.array(p.exterior.segmentize(4).coords); stawy.append((p.buffer(.6), max(float(np.percentile(wys(e[:, 0], e[:, 1]), 8)) - .45, JEZ)))
def wodaH(x, z):
    h = np.full(len(x), JEZ)
    for p, y in stawy: h = np.where(shapely.intersects_xy(p, x, z), y, h)
    return h
for n, g in kl.items():
    lustro = n in ('woda', 'morze'); hf = wodaH if lustro else (lambda x, z: wys(x, z) - .10) if n in ('asfalt', 'bruk') else wys
    for p in pol(g) if lustro else [q for q in shapely.get_parts(shapely.get_parts(g)) if q.geom_type == 'Polygon' and q.area > .02]:
        if lustro and p.area > 4000: dodaj(p, NR(n), hf); continue
        for k in drz.query(p, 'intersects'):
            for w in okr(KOM[k].intersection(p)): dodaj(w, NR(n), hf)
TWARDE = U([kl[k] for k in ('nabrzeze', 'przemysl', 'chodnik', 'plyty', 'bruk', 'glazy', 'asfalt', 'podworze') if k in kl] + [r['g'].buffer(2.5) for r in nabrz]).buffer(0); MIEKKIE = U([kl[k] for k in ('plaza', 'wydma') if k in kl]).buffer(0); shapely.prepare(TWARDE); shapely.prepare(MIEKKIE)
br = 0; BRZEG = RAMKA.exterior; WODY = U([kl['morze'], kl['woda']]).buffer(0)      # ścianki od lądu do lustra; na styku z plażą prawie zerowe
for p in pol(WODY):
    for ring in [p.exterior, *p.interiors]:
        c = np.array(LineString(ring).segmentize(8).coords); h1 = wys(c[:, 0], c[:, 1]) + .02; h0 = wodaH(c[:, 0], c[:, 1]) - .5
        for a in range(len(c) - 1):
            if BRZEG.distance(Point((c[a] + c[a+1]) / 2)) < .05: continue
            o = Point((c[a] + c[a+1]) / 2).buffer(1.2); kb = 8 if MIEKKIE.intersects(o) else NR('mur') if TWARDE.intersects(o) else 19
            P = [(c[a, 0], h0[a], c[a, 1]), (c[a+1, 0], h0[a+1], c[a+1, 1]), (c[a+1, 0], h1[a+1], c[a+1, 1]), (c[a, 0], h1[a], c[a, 1])]
            for t in (0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2): poz.append(P[t]); kla.append(kb); br += 1
P = np.array(poz); K = np.array(kla, np.uint8); print('trójkąty podłoża', len(P) // 3, 'wysokości', P[:, 1].min().round(2), P[:, 1].max().round(2)); np.savez_compressed(f'{WY}/podloze.npz', P=P.astype(np.float32), K=K, H=H)
# --- budynki tego arkusza: bez nakładania, ze ścianami wspólnymi i trójkątami obrysu (także z dziedzińcami)
ob = lambda p: [[[round(x, 2), round(z, 2)] for x, z in r.coords] for r in [p.exterior, *p.interiors]]; orient = lambda p: shapely.geometry.polygon.orient(p, 1); WN = AR.CALOSC_A.buffer(-1.5, join_style=2); W0 = []
for b in sorted(BUD, key=lambda b: -b['p'].area):
    for p in pol(b['p'].intersection(WN)):
        if p.area >= 7 and not (p.area < 25 and p.area < b['p'].area * .8): W0.append({**b, 'p': p})
T = STRtree([b['p'] for b in W0]); wyn = []
for i, b in enumerate(W0):
    p = b['p']
    for k in T.query(p, 'intersects'):
        if k < i and W0[k].get('ok') and p.intersection(W0[k]['p']).area > .15 * p.area: p = p.difference(W0[k]['p'].buffer(.05, join_style=2))
    L = pol(p.simplify(.18))
    if not L or (p := max(L, key=lambda q: q.area)).area < 7: continue
    q = shapely.set_precision(p, .02); b['p'] = q if q.geom_type == 'Polygon' and not q.is_empty else p; b['ok'] = 1; wyn.append(b)
T = STRtree([b['p'] for b in wyn]); OUT = []; TR = STRtree([g for g in (U([r['g'].buffer(.1) for r in drogi if r['class'] in GL + ('pedestrian',)]),)]); osie = [(r['g'], r['class']) for r in drogi if r['class'] in GL + ('pedestrian',)]; TO = STRtree([g for g, _ in osie])
for i, b in enumerate(wyn):
    p = b['p']
    if not AR.moj(p.centroid.x, p.centroid.y): continue
    P_ = orient(p); sas = [wyn[k] for k in T.query(p.buffer(1), 'intersects') if k != i]; par = []; sash = []
    for r in [P_.exterior, *P_.interiors]:
        ex = r.coords
        for a, c in zip(ex[:-1], ex[1:]):
            l = LineString([a, c]); w = [(l.intersection(s['p'].buffer(.7, join_style=2)).length / max(l.length, .01), s) for s in sas]; m = max(w, key=lambda q: q[0], default=(0, None)); par.append(round(min(1, sum(q[0] for q in w)), 2)); sash.append(m[1]['fl'] or 1 if m[0] > .3 else 0)
    c = np.array(p.exterior.coords); h = wys(c[:, 0], c[:, 1]); mr = p.minimum_rotated_rectangle.exterior.coords; bok = sorted([math.dist(mr[0], mr[1]), math.dist(mr[1], mr[2])]); near = TO.query_nearest(p, max_distance=45); ul = [round(v, 1) for v in shapely.ops.nearest_points(osie[near[0]][0], p.centroid)[0].coords[0]] if len(near) else None
    tr = [[[round(float(x), 2), round(float(z), 2)] for x, z in np.array(t.exterior.coords)[:3]] for t in shapely.constrained_delaunay_triangles(P_).geoms]
    # przejazdy bramowe: ulica z mapy przechodzi przez dom na wylot (wejście i wyjście na obrysie, prosto); chodniki tylko w domach wskazanych ręcznie
    prz = []
    for r in drogi:
        sz = {'living_street': 4.4, 'residential': 4.4, 'pedestrian': 4.0, 'service': 3.6}.get(r['class']) or (3.0 if r['class'] == 'footway' and str(b['id']).startswith(BRAMY_PIESZE) else 0)
        if not sz or not r['g'].intersects(p): continue
        for l in shapely.get_parts(r['g'].intersection(p)):
            if l.geom_type != 'LineString' or not 4.5 < l.length < 28: continue
            a, c = shapely.Point(l.coords[0]), shapely.Point(l.coords[-1])
            if p.exterior.distance(a) < .06 and p.exterior.distance(c) < .06 and a.distance(c) > l.length * .93 and not any(math.dist(q[:2], l.coords[0]) + math.dist(q[2:4], l.coords[-1]) < 3 for q in prz): prz.append([round(v, 2) for v in (a.x, a.y, c.x, c.y, sz)])
    OUT.append(dict(id=b['id'], prz=prz, ob=ob(P_), par=par, sfl=sash, tr=tr, g0=round(float(h.min()), 2), g1=round(float(h.max()), 2), h=b['h'], fl=b['fl'], atl=b['atlas'] and round(b['atlas'], 1), dach=b['dach'], hd=b['hd'], kolD=b['kolD'], kl=b['kl'], pod=b['pod'], n=b['n'], pole=round(p.area, 1), sz=round(bok[0], 1), dl=round(bok[1], 1), c=[round(p.centroid.x, 1), round(p.centroid.y, 1)], ul=ul, star=bool(STAR.contains(p.centroid)), wx=round(p.centroid.x + AR.AX, 1), wz=round(p.centroid.y + AR.AZ, 1),
        cz=[dict(h=q['h'], y0=q['y0'], fl=q['fl'], dach=q['dach'], hd=q['hd'], ob=ob(orient(q['g'])), tr=[[[round(float(x), 2), round(float(z), 2)] for x, z in np.array(t.exterior.coords)[:3]] for t in shapely.constrained_delaunay_triangles(orient(q['g'])).geoms]) for q in b['cz']]))
linie = lambda k: [dict(k=r['class'], g=[[round(x, 2), round(z, 2)] for x, z in l.coords]) for r in inf + la if r['class'] in k for l in shapely.get_parts(r['g']) if l.geom_type == 'LineString']; punkty = lambda L, k: [dict(k=r['class'], x=round(r['g'].x, 2), z=round(r['g'].y, 2), h=r.get('height')) for r in L if r['class'] in k and r['g'].geom_type == 'Point' and RAMKA.contains(r['g'])]
# mosty: płyta z obrysu mapy, wysokość z obu przyczółków
MOSTY = []; ml = [r['g'] for r in inf if r['class'] == 'bridge' and 'Line' in r['g'].geom_type and r['g'].intersects(WODY.buffer(3))]; mp = [r['g'] for r in inf if r['class'] == 'bridge' and r['g'].geom_type == 'Polygon']
for g in [p for p in mp if p.intersection(WODY).area > 8 and not any(m['ob'].intersection(p).area > .5 * p.area for m in WIAD)] + [l.buffer(1.6, cap_style=2) for l in ml if not any(p.intersects(l) for p in mp)]:
    if not RAMKA.contains(g.centroid): continue
    os_ = max([l for l in ml if l.intersects(g)], key=lambda l: l.length, default=None)
    if os_ is None: q = np.array(g.minimum_rotated_rectangle.exterior.coords); os_ = LineString([(q[0] + q[1]) / 2, (q[2] + q[3]) / 2]) if math.dist(q[0], q[1]) < math.dist(q[1], q[2]) else LineString([(q[1] + q[2]) / 2, (q[3] + q[0]) / 2])
    a, c = np.array(os_.coords[0]), np.array(os_.coords[-1]); d = (c - a) / np.hypot(*(c - a)); y = [float(max(wys(*(e + s * d * 4)), JEZ + 1.4)) for e, s in ((a, -1), (c, 1))]; q = orient(g.simplify(.2)); n_ = np.array([-d[1], d[0]]); v_ = [float((np.array(e) - a) @ n_) for e in q.exterior.coords]; v_ = (min(v_), max(v_)); vs = sum(v_) / 2; y = [round(v + .06, 2) for v in y]; OS = MW.os_mostu(a, c, y, vs); od, typ = MW.rodzaj(g.centroid.x + AR.AX, g.centroid.y + AR.AZ); typ = typ if od < 9 else None; hw = (v_[1] - v_[0]) / 2; L_ = math.dist(a, c)
    lam = [[*(a + d * u * L_ + n_ * (vs + st * (hw - .45))).round(2).tolist(), st, 8.5, round(float(np.interp(u, [0, 1], y)), 2)] for u, st in MW.LAMPY.get(typ, [])]
    MOSTY.append(dict(typ=typ, os=OS.round(3).tolist(), v=[round(-hw, 2), round(hw, 2)], lampy=lam, ob=ob(q)[0], a=a.round(2).tolist(), c=c.round(2).tolist(), y=y, jezd=[dict(k=r['class'], g=[[round(x, 2), round(z, 2)] for x, z in l.coords]) for r in drogi for l in shapely.get_parts(r['g'].intersection(g)) if l.geom_type == 'LineString' and l.length > 3]))
for m in WIAD: P_ = m['os']; MOSTY.append({**{k: v for k, v in m.items() if k not in ('ob', 'k')}, 'ob': ob(orient(m['ob']))[0], 'a': P_[0][:2], 'c': P_[-1][:2], 'jezd': [dict(k=m['k'], g=[p[:2] for p in P_])]})
schody = [[[round(x, 2), round(z, 2)] for x, z in r['g'].coords] for r in drogi if r['class'] == 'steps' and r['g'].geom_type == 'LineString']; szyny = [[[round(x, 2), round(z, 2)] for x, z in l.coords] for r in tory for l in shapely.get_parts(r['g'].intersection(RAMKA)) if l.geom_type == 'LineString']
def pasma(p):      # falochron: narzut skarpą do korony
    D_, Y_ = [0, 2.0, 4.0, 5.4], [13.2, 14.9, 16.0, 16.3]; W = []; e = p.exterior
    for a, b in zip(D_, D_[1:] + [None]):
        g = p.buffer(-a) if a else p; g = g.difference(p.buffer(-b)) if b else g
        for q in pol(g):
            for t in shapely.constrained_delaunay_triangles(q).geoms: c = np.array(t.exterior.coords)[:3]; W.append([[round(float(x), 2), round(float(np.interp(e.distance(Point(x, z)), D_, Y_)), 2), round(float(z), 2)] for x, z in c])
    return W
surf = lambda r: r.get('surface') if isinstance(r.get('surface'), str) else None; tagi = lambda r: dict(r.get('source_tags') or []) if not isinstance(r.get('source_tags'), dict) else r['source_tags']
BOISKA = [dict(k=r['class'], ob=ob(orient(p)), s=surf(r) or tagi(r).get('surface'), sport=tagi(r).get('sport'), n=nazwa(r)) for r in lu if r['class'] in ('pitch', 'track', 'playground') for p in pol(r['g'])]; print({(b['k'], b['s'], b['sport']) for b in BOISKA})
json.dump(dict(ramka=ob(orient(RAMKA))[0][:-1], budynki=OUT, linie=linie(('wall', 'fence', 'hedge', 'retaining_wall', 'pier', 'tree_row', 'quay', 'handrail', 'guard_rail')), pomosty=[ob(orient(r['g']))[0] for r in inf if r['class'] == 'pier' and r['g'].geom_type == 'Polygon'], punkty=punkty(la, ('tree', 'shrub')) + punkty(inf, ('street_lamp', 'bench', 'crossing', 'bus_stop', 'fountain', 'artwork', 'waste_basket', 'bollard', 'communication_tower', 'viewpoint')), fontanny=[ob(orient(r['g']))[0] for r in inf if r['class'] == 'fountain' and r['g'].geom_type == 'Polygon'],
    mosty=MOSTY, przepusty=[[[round(x - AR.AX, 2), round(z - AR.AZ, 2)] for x, z in p] for p in MW.PRZEPUSTY if RAMKA.contains(Point(np.mean(p, 0) - [AR.AX, AR.AZ]))], schody=schody, szyny=szyny, boiska=BOISKA, miejsca=[ob(orient(g))[0] for g in miejsca], parkingi=[ob(orient(p))[0] for g in park for p in pol(g)], falochrony=[dict(ob=ob(orient(p)), tr=pasma(p)) for p in pol(falo.intersection(AR.CALOSC_A).simplify(.4))], drogi=[dict(k=r['class'], n=nazwa(r), p=pow_(r), g=[[round(x, 2), round(z, 2)] for x, z in r['g'].coords]) for r in drogi if r['g'].geom_type == 'LineString'], H=H.round(3).tolist()), open(f'{WY}/plan.json', 'w'))
pickle.dump(dict(kl=kl, stawy=stawy, woda=WODY, jezioro=WODY, budynki=[b['p'] for b in wyn], szuwary=Polygon(), star=STAR, mosty=[Polygon(m['ob']) for m in MOSTY], wiad=[m['ob'] for m in WIAD], falo=falo, morze=kl['morze']), open(f'{WY}/klasy.pkl', 'wb')); print('budynki', len(OUT), 'mosty', len(MOSTY), 'boiska', len(BOISKA), 'miejsca', len(miejsca))
