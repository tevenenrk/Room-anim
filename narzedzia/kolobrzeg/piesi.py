# Makieta Kołobrzegu, krok 8b: mapa chodzenia i sieć chodników. python piesi.py <katalog z danymi> <katalog assets/kolobrzeg> (po chod.py dla arkuszy 0–3)
# chod.bin.gz: siatka 1 m: odległość od najbliższej przeszkody (int8, 0,05 m, ujemna w środku) i wysokość podłogi nad terenem (uint8, 0,05 m), np. na molo i mostach
# piesi.json.gz: węzły i odcinki chodników z nazwami ulic, miejsca (nazwa, rodzaj, położenie), osoby stojące i ławki
import sys, json, gzip, pickle, collections, numpy as np, shapely, shapely.affinity
from scipy import ndimage as ND; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from rasterio.features import rasterize; from rasterio.transform import Affine
import zrodla as Z; from zrodla import AR, D
WY = sys.argv[2]; KX, KZ = AR.SX // 2, AR.SZ // 2; X0, Z0, X1, Z1 = min(s[0] for s in AR.SRODKI) - KX, min(s[1] for s in AR.SRODKI) - KZ, max(s[0] for s in AR.SRODKI) + KX, max(s[1] for s in AR.SRODKI) + KZ; W, H = (X1 - X0) * 2, (Z1 - Z0) * 2; F = np.zeros((H, W), np.float32); B = np.ones((H, W), bool); C = np.zeros((H, W), np.uint8); G = np.zeros((H, W), np.float32); BU = []; PO = np.zeros((H, W), np.uint8); ZP = np.zeros((H, W), bool)
for i in range(4):
    q = np.load(f'{D}/chod{i}.npz'); x, z = int((AR.SRODKI[i][0] - KX - X0) * 2), int((AR.SRODKI[i][1] - KZ - Z0) * 2); s = (slice(z, z + AR.SZ * 2), slice(x, x + AR.SX * 2)); F[s], B[s], C[s], G[s] = q['F'], q['Z'], q['C'], q['G']; PO[s], ZP[s] = (q['POD'], q['ZP']) if 'POD' in q else (0, False); k = pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb')); BU += [(shapely.affinity.translate(p, *AR.SRODKI[i]), 1) for p in k['budynki']]
PRZ = AR.MIASTO == 'prenzlau'
if PRZ:      # makieta nie jest prostokątem: siatka przycięta do zarysu
    a, b, c, d = [int(v) for v in (AR.CALOSC.bounds[0] - X0, AR.CALOSC.bounds[1] - 1 - Z0, AR.CALOSC.bounds[2] + 1 - X0, AR.CALOSC.bounds[3] - Z0)]; a -= a % 2; b -= b % 2; c += c % 2; d += d % 2; s = (slice(b * 2, d * 2), slice(a * 2, c * 2)); F, B, C, G = F[s], B[s], C[s], G[s]; X0, Z0, W, H = X0 + a, Z0 + b, (c - a) * 2, (d - b) * 2; B = B | (rasterize([(AR.CALOSC.buffer(-.6), 1)], out_shape=(H, W), transform=Affine(.5, 0, X0, 0, .5, Z0), fill=0, dtype='uint8') == 0)
# wspólne składowe: przejście do sąsiedniej komórki, gdy różnica podłogi < 0,33 m
nr = np.arange(W * H, dtype=np.int32).reshape(H, W); ok = ~B; a = ok[:, 1:] & ok[:, :-1] & (np.abs(F[:, 1:] - F[:, :-1]) < .33); b = ok[1:] & ok[:-1] & (np.abs(F[1:] - F[:-1]) < .33)
u = np.concatenate([nr[:, 1:][a], nr[1:][b]]); v = np.concatenate([nr[:, :-1][a], nr[:-1][b]]); _, L = connected_components(coo_matrix((np.ones(len(u), np.int8), (u, v)), shape=(W * H,) * 2), directed=False); L = L.reshape(H, W); roz = np.bincount(L[ok]); gl = roz.argmax(); print('główna składowa', round(roz[gl] / 4e4, 1), 'ha; wolne razem', round(ok.sum() / 4e4, 1), 'ha')
bud = rasterize(BU, out_shape=(H, W), transform=Affine(.5, 0, X0, 0, .5, Z0), fill=0, dtype='uint8').astype(bool); duze = np.isin(L, np.nonzero(roz > 600)[0]) & ok & ~bud; wolne = (L == gl) & ok | duze
SD = ND.distance_transform_edt(wolne) * .5 - ND.distance_transform_edt(~wolne) * .5; SD -= np.sign(SD) * .25
def mniej(A): return (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
sd = np.clip(np.round(mniej(np.clip(SD, -1.2, 4.0)) / .05), -24, 80).astype(np.int8); fl = np.where(wolne, F - G, np.nan); w = np.stack([fl[::2, ::2], fl[1::2, ::2], fl[::2, 1::2], fl[1::2, 1::2]]); podl = np.nanmean(np.where(np.isnan(w).all(0), 0, w), 0)
# podłoga w zajętych komórkach: z najbliższej wolnej, żeby krawędź pomostu nie opadała
wl = ~np.isnan(w).all(0); _, (iy, ix) = ND.distance_transform_edt(~wl, return_indices=True); podl = podl[iy, ix] * (ND.distance_transform_edt(~wl) < 3); fo = np.clip(np.round(podl / .05), 0, 255).astype(np.uint8)
kl = np.where(mniej((C == 1).astype(np.float32)) > .5, 1, C[1::2, 1::2]).astype(np.uint8); kl[kl == 1] = np.where(mniej((C == 1).astype(np.float32))[kl == 1] > .5, 1, 2)      # 1 jezdnia, 2 bruk i chodnik, 3 zieleń, 4 piasek
open(f'{WY}/chod.bin.gz', 'wb').write(gzip.compress(np.array([X0, Z0, W // 2, H // 2], np.int32).tobytes() + sd.tobytes() + fo.tobytes() + kl.tobytes(), 9))
# pod.bin.gz: przejścia pod estakadami i kładką: prostokąty z mapą odległości od przeszkód na poziomie gruntu i maską (1 obok płyty, 2 pod nią)
if PO.any() and not PRZ:
    lb, nn = ND.label(ND.binary_dilation(PO > 0, iterations=8)); wp = np.where(PO > 0, ~ZP, wolne); czo, dane = [], []
    for o in ND.find_objects(lb):
        a, b, c, d = o[0].start // 2, -(-o[0].stop // 2), o[1].start // 2, -(-o[1].stop // 2); s = (slice(max(0, a * 2 - 12), b * 2 + 12), slice(max(0, c * 2 - 12), d * 2 + 12)); e = ND.distance_transform_edt(wp[s]) * .5 - ND.distance_transform_edt(~wp[s]) * .5; e -= np.sign(e) * .25; r = (slice(a * 2 - s[0].start, b * 2 - s[0].start), slice(c * 2 - s[1].start, d * 2 - s[1].start)); q = PO[a * 2:b * 2, c * 2:d * 2]
        czo.append([X0 + c, Z0 + a, d - c, b - a]); dane.append(np.clip(np.round(mniej(np.clip(e[r], -1.2, 4.0)) / .05), -24, 80).astype(np.int8).tobytes() + np.max(np.stack([q[::2, ::2], q[1::2, ::2], q[::2, 1::2], q[1::2, 1::2]]), 0).tobytes())
    open(f'{WY}/pod.bin.gz', 'wb').write(gzip.compress(np.array([len(czo)] + sum(czo, []), np.int32).tobytes() + b''.join(dane), 9)); print('przejścia dołem', czo)
def sdf(p): x, z = (p[:, 0] - X0) * 2 - .5, (p[:, 1] - Z0) * 2 - .5; return ND.map_coordinates(SD, [z, x], order=1, mode='nearest')
def popraw(p):      # odsuwa punkty od ścian
    p = p.copy()
    for _ in range(24):
        d = sdf(p); m = d < .55
        if not m.any(): break
        e = .6; g = np.column_stack([sdf(p + [e, 0]) - sdf(p - [e, 0]), sdf(p + [0, e]) - sdf(p - [0, e])]); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]; p[m] += (g * np.clip(.6 - d, .1, .5)[:, None])[m]
    return p, sdf(p)
PIESZE = dict(footway=1, pedestrian=1, path=1.15, steps=1.3, living_street=1.05, residential=1.25, service=1.35, track=1.3, unclassified=1.5, cycleway=1.25, tertiary=2.6, secondary=4, primary=5, unknown=1.5); OK = AR.CALOSC.buffer(-4); wez, KR = {}, []; naz = {}; nN = []
S = [r for r in Z.warstwa('segment', OK) if r['subtype'] == 'road' and r['class'] in PIESZE and r['g'].geom_type == 'LineString']; ulice = [(Z.nazwa(r), r['g']) for r in S if Z.nazwa(r)]; drz = shapely.STRtree([g for _, g in ulice])
def nazwij(r, g):
    n = Z.nazwa(r)
    if not n:
        m = g.interpolate(.5, normalized=True); j = drz.query(m.buffer(22)); L = sorted((ulice[k][1].distance(m), ulice[k][0]) for k in j); n = L[0][1] if L else ''
    if n not in naz: naz[n] = len(nN); nN.append(n)
    return naz[n]
zle = 0
for r in S:
    c = np.array(r['g'].coords); g = r['g']; od = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); at = sorted({int(np.abs(od / od[-1] - q['at']).argmin()): q['connector_id'] for q in r['connectors']}.items())
    for (i, n1), (j, n2) in zip(at, at[1:]):
        if i == j: continue
        l = shapely.LineString(c[i:j + 1])
        if not OK.contains(l): continue
        p = np.array(l.segmentize(1.2).coords); q, d = popraw(p); prz = np.linalg.norm(q - p, axis=1)
        w = np.array(shapely.LineString(q).segmentize(.5).coords) if len(q) > 1 and shapely.LineString(q).length > .5 else q; fh = F[np.clip(((w[:, 1] - Z0) * 2).astype(int), 0, H - 1), np.clip(((w[:, 0] - X0) * 2).astype(int), 0, W - 1)]
        if (d < .22).any() or prz.max() > 5 or np.nanmax(np.abs(np.diff(fh)), initial=0) > .62: zle += 1; continue      # ściana na drodze albo przejście pod pomostem
        KR.append((n1, n2, r['class'], r.get('subclass') or '', nazwij(r, l), q, float(np.linalg.norm(np.diff(q, axis=0), axis=1).sum())))
# węzeł leży w średniej końców swoich odcinków
KO = collections.defaultdict(list)
for n1, n2, *_, q, l in KR: KO[n1].append(q[0]); KO[n2].append(q[-1])
id_ = {k: i for i, k in enumerate(KO)}; N = popraw(np.array([np.mean(v, 0) for v in KO.values()]))[0]; E = []
for n1, n2, k, s, n, q, l in KR:
    q[0], q[-1] = N[id_[n1]], N[id_[n2]]; dobry = None
    for tol in (.18, .05, 0):      # po uproszczeniu sprawdzone jeszcze raz; gdy zahacza o ścianę, zostaje dokładniejszy przebieg
        w = np.array(shapely.LineString(q).simplify(tol).coords) if tol and len(q) > 2 else q; ge = shapely.LineString(w).segmentize(.5) if np.ptp(w, 0).max() > .05 else None
        if ge is None: dobry = w; break
        v = np.array(ge.coords); fh = F[np.clip(((v[:, 1] - Z0) * 2).astype(int), 0, H - 1), np.clip(((v[:, 0] - X0) * 2).astype(int), 0, W - 1)]
        if sdf(v).min() >= .14 and np.nanmax(np.abs(np.diff(fh)), initial=0) <= .62: dobry = w; break
    if dobry is None: zle += 1; continue
    E.append([id_[n1], id_[n2], k, s, n, dobry, l])
_, sk = connected_components(coo_matrix((np.ones(len(E)), ([e[0] for e in E], [e[1] for e in E])), shape=(len(N),) * 2), directed=False); g = np.bincount([sk[e[0]] for e in E], [e[6] for e in E]); gg = g.argmax(); E = [e for e in E if sk[e[0]] == gg]; print('odcinki', len(E), 'odrzucone', zle, 'km', round(g[gg] / 1000, 1), 'poza główną siecią km', round((g.sum() - g[gg]) / 1000, 1))
uz = sorted({n for e in E for n in e[:2]}); nn = {n: i for i, n in enumerate(uz)}; KL = ['footway', 'sidewalk', 'crosswalk', 'pedestrian', 'path', 'steps', 'living_street', 'residential', 'service', 'cycleway', 'road']
def klasa(k, s): return KL.index(s if s in ('sidewalk', 'crosswalk') else k if k in KL else 'road' if k in ('tertiary', 'secondary', 'primary') else 'service')
# miejsca: bez danych kontaktowych i bez gabinetów osób prywatnych
TAK = {'food_and_drink', 'shopping', 'cultural_and_historic', 'arts_and_entertainment', 'geographic_entities', 'sports_and_recreation'}; DOD = {'hotel', 'hospital', 'pharmacy', 'atm', 'bank', 'bank_or_credit_union', 'post_office', 'parking', 'school', 'high_school', 'college_university', 'train_station', 'bus_station', 'gas_station', 'tourist_information_center', 'library', 'police_station', 'fire_station', 'town_hall', 'spa', 'marina', 'ferry_service', 'taxi_service', 'dental_clinic'}; M = {}
for r in Z.warstwa('place', AR.CALOSC):
    t = r.get('taxonomy') or {}; h = t.get('hierarchy') or []; n = Z.nazwa(r)
    if not n or r['confidence'] < .6 or r.get('operating_status') == 'permanently_closed' or not h or not (h[0] in TAK or t['primary'] in DOD) or t['primary'] in ('sport_league',): continue
    a = ((r.get('addresses') or [{}])[0].get('freeform') or '')[:40]; k = n.lower().strip()
    if k in M and M[k][5] >= r['confidence']: continue
    M[k] = [n[:60], t['primary'], round(r['g'].x), round(r['g'].y), a, r['confidence']]
# ludzie stojący na placach i plaży oraz ławki (z budynki.mjs): [x, y, z, obrót, …]; ławka tylko z wolnym miejscem przed nią
OS, LA = [], []
for i in range(4):
    q = json.load(open(f'{D}/a{i}/ludziki.json')); OS += q['osoby']; LA += q['lawki']
if OS: p = np.array([[o[0], o[2]] for o in OS]); OS = [o for o, d in zip(OS, sdf(p)) if d > .2]
if LA: p = np.array([[l[0] - np.sin(l[3]) * .75, l[2] + np.cos(l[3]) * .75] for l in LA]); LA = [l for l, d in zip(LA, sdf(p)) if d > .05]
print('stojący', len(OS), 'ławki', len(LA))
json.dump(dict(o=OS, l=LA, kl=KL, n=[[round(float(v), 1) for v in N[i]] for i in uz], naz=nN, e=[[nn[a], nn[b], klasa(k, s), n, [round(float(v) * 10) for v in q[1:-1].ravel()]] for a, b, k, s, n, q, l in E], m=[v[:5] for v in M.values()]), gzip.open(f'{WY}/piesi.json.gz', 'wt', compresslevel=9), ensure_ascii=False, separators=(',', ':')); print('węzły', len(uz), 'miejsca', len(M))
np.save(f'{D}/sdf.npy', SD.astype(np.float32))
from PIL import Image; Im = np.zeros((H, W, 3), np.uint8); Im[wolne] = (210, 210, 205); Im[wolne & (C == 1)] = (150, 150, 160); Im[wolne & ~(L == gl)] = (230, 200, 120); Im[(F - G > .3) & wolne] = (120, 200, 230); Im = Image.fromarray(Im)
from PIL import ImageDraw; dr = ImageDraw.Draw(Im); KOL = [(200, 40, 40), (220, 90, 30), (250, 0, 200), (160, 0, 160), (120, 80, 0), (0, 0, 0), (0, 90, 200), (0, 140, 90), (90, 160, 0), (120, 120, 0), (80, 80, 80)]
for a, b, k, s, n, q, l in E: dr.line([((x - X0) * 2, (z - Z0) * 2) for x, z in q], fill=KOL[klasa(k, s)], width=3)
Im.save(f'{D}/piesi.png')
