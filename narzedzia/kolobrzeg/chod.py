# Makieta Kołobrzegu, krok 8a: gdzie można chodzić. python chod.py <katalog z danymi> <katalog assets/kolobrzeg> <numer arkusza>; zapisuje <dane>/chod<i>.npz: podłoga (m) i zajęte miejsca w siatce 0,5 m.
import sys, json, gzip, pickle, numpy as np, shapely, shapely.affinity
from rasterio.features import rasterize; from rasterio.transform import Affine
import os; os.environ['ARK'] = sys.argv[3]; import zrodla as Z; from zrodla import AR, D
WY, i = sys.argv[2], int(sys.argv[3]); K = f'{WY}/' + (f'{i}/' if i else ''); sx, sz = AR.SRODKI[i]; SX, SZ, k = AR.SX, AR.SZ, 2; W, H = int(SX * k), int(SZ * k); X0, Z0 = -SX / 2, -SZ / 2
P = json.loads(gzip.open(K + 'plan.json.gz').read()); T = np.array(P['H']); kr = SX / (T.shape[1] - 1)
def wys(x, z):
    u, v = np.clip((x - X0) / kr, 0, T.shape[1] - 1.001), np.clip((z - Z0) / kr, 0, T.shape[0] - 1.001); a, b = u.astype(int), v.astype(int); u, v = u - a, v - b
    return np.where(u >= v, T[b, a] + u * (T[b, a+1] - T[b, a]) + v * (T[b+1, a+1] - T[b, a+1]), T[b, a] + v * (T[b+1, a] - T[b, a]) + u * (T[b+1, a+1] - T[b+1, a]))
# klasa gruntu
kl = pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['kl']; A = Affine(1 / k, 0, X0, 0, 1 / k, Z0); KOD = dict(opaska=2, podworze=2, przemysl=2, boisko=5, tartan=5, plac_zabaw=5, morze=0, woda=0, glazy=6, asfalt=1, bruk=1, plyty=2, kraweznik=2, chodnik=2, sciezka=2, nabrzeze=2, tory=6, plaza=4, wydma=4, **({} if AR.MIASTO == 'kolobrzeg' else dict(szuwary=0))); ks = [(g, KOD.get(n, 3)) for n, g in kl.items() if g is not None and not g.is_empty]; C = rasterize(ks, out_shape=(H, W), transform=A, fill=3, dtype='uint8')
cx, cz = np.meshgrid(X0 + (np.arange(W) + .5) / k, Z0 + (np.arange(H) + .5) / k); G = wys(cx, cz) - .1 * (C == 1); woda = C == 0; G = np.where(woda, 14.0, G).astype(np.float32)
# trójkąty brył w pasie od −1 do +9 m względem gruntu
b = gzip.open(K + 'bryly.bin.gz').read(); nv, ni = np.frombuffer(b, np.uint32, 2); V = np.frombuffer(b, np.int16, nv * 4, 16).reshape(-1, 4)[:, :3] / 40.; I = np.frombuffer(b, np.uint32, ni, 16 + nv * 20).reshape(-1, 3); t = V[I]; c = t.mean(1); g = np.minimum(wys(c[:, 0], c[:, 2]), 99); gg = np.where(g < 14, 14, g); f = (t[:, :, 1].min(1) < gg + 10.5) & (t[:, :, 1].max(1) > gg - 1.5); t = t[f]; gg = gg[f]
n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); pole = np.linalg.norm(n, axis=1) / 2; ny = n[:, 1] / np.maximum(2 * pole, 1e-9); print('arkusz', i, 'trójkątów', len(t), 'z', len(I), flush=True)
def kom(x, z): return np.clip(((z - Z0) * k).astype(int), 0, H - 1) * W + np.clip(((x - X0) * k).astype(int), 0, W - 1)
# powierzchnie poziome: gęste punkty → dla każdej komórki lista wysokości
def punkty(q, gest):
    e = np.maximum.reduce([np.linalg.norm(q[:, a] - q[:, b], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))]); m = np.clip(np.ceil(e * gest).astype(int), 1, 200)
    for u in np.unique(m):
        w = q[m == u]; a, b = np.meshgrid(np.arange(u + 1), np.arange(u + 1)); o = (a + b) <= u; a, b = a[o] / u, b[o] / u
        for s in range(0, len(w), max(1, 4000000 // len(a))): v = w[s:s + max(1, 4000000 // len(a))]; yield (v[:, None, 0] + (v[:, 1] - v[:, 0])[:, None] * a[None, :, None] + (v[:, 2] - v[:, 0])[:, None] * b[None, :, None]).reshape(-1, 3)
dz = t[np.abs(ny) > .7]      # wielkie trójkąty dzielone, żeby punkty nie leżały rzadziej niż komórki
while True:
    e = np.maximum.reduce([np.linalg.norm(dz[:, a] - dz[:, b], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))]); d = e > 60
    if not d.any(): break
    q = dz[d]; ab, bc, ca = (q[:, 0] + q[:, 1]) / 2, (q[:, 1] + q[:, 2]) / 2, (q[:, 2] + q[:, 0]) / 2; dz = np.concatenate([dz[~d], np.stack([q[:, 0], ab, ca], 1), np.stack([ab, q[:, 1], bc], 1), np.stack([ca, bc, q[:, 2]], 1), np.stack([ab, bc, ca], 1)])
ko, yy = [], []
for p in punkty(dz, 3.2): q = kom(p[:, 0], p[:, 2]); u = np.unique(np.column_stack([q, np.round(p[:, 1] * 20)]).astype(np.int64), axis=0); ko.append(u[:, 0]); yy.append(u[:, 1])
u = np.unique(np.column_stack([np.concatenate(ko), np.concatenate(yy)]), axis=0); ko, yy = u[:, 0], u[:, 1] / 20.
F = G.ravel().copy(); F[woda.ravel()] = np.nan; lad = np.nonzero(~woda.ravel())[0]; g0 = G.ravel(); m = yy > g0[ko] + .04; ko = np.concatenate([ko[m], lad]); yy = np.concatenate([yy[m], g0[lad]]); o = np.lexsort((yy, ko)); ko, yy = ko[o], yy[o]; nast = np.where(np.append(ko[1:] == ko[:-1], False), np.append(yy[1:], 0), 1e3); ok = nast - yy > 1.95; ko, yy = ko[ok], yy[ok]; pierw = np.append(True, ko[1:] != ko[:-1]); F[ko[pierw]] = yy[pierw]
# molo, mosty i pomosty: chodzi się górą, nie pod spodem
PL = json.load(open(f'{D}/a{i}/plan.json')); mo = list(shapely.get_parts(pickle.load(open(f'{D}/a{i}/klasy.pkl', 'rb'))['pomosty'])) if 'mosty' not in PL else [shapely.Polygon(m['ob']) for m in PL['mosty']] + [shapely.Polygon(q) if not isinstance(q, dict) else shapely.Polygon(q['ob']) for q in PL['pomosty']] + [shapely.affinity.translate(q, -sx, -sz) for q in (shapely.LineString([(-637, -1236), (-631.35, -1436)]).buffer(5.2, cap_style=2), shapely.box(-642, -1445, -582, -1428))]
mm = rasterize([(g.buffer(.3), 1) for g in mo], out_shape=(H, W), transform=A, fill=0, dtype='uint8').ravel().astype(bool); lim = [(shapely.Polygon(m['ob']).buffer(.3), max(q[2] for q in m['os']) + .6) for m in PL.get('mosty', []) if m.get('typ') not in ('portowy', 'schody')]      # górna granica: płyta i chodnik, bez poręczy, latarni i łuków
for m in PL.get('mosty', []):
    if m.get('typ') in ('portowy', 'schody'): lim += [(shapely.LineString([a[:2], b[:2]]).buffer(max(map(abs, m['v'])) + .3, cap_style=1 if m['typ'] == 'portowy' else 2), max(a[2], b[2]) + .3) for a, b in zip(m['os'], m['os'][1:])]
lim.sort(key=lambda q: q[1]); LI = rasterize(lim, out_shape=(H, W), transform=A, fill=20.2, dtype='float32').ravel() if lim else np.full(W * H, 20.2, np.float32); w2 = mm[ko] & (yy < LI[ko]); k2, y2 = ko[w2], yy[w2]; ost = np.append(k2[1:] != k2[:-1], True) if len(k2) else np.zeros(0, bool); F[k2[ost]] = y2[ost]
for m in PL.get('mosty', []):      # most Portowy leży na dwóch arkuszach: na styku brakuje trójkątów z sąsiedniego, więc wysokość z przebiegu osi
    if m.get('typ') != 'portowy': continue
    j = np.nonzero(rasterize([(shapely.Polygon(m['ob']).buffer(-.25), 1)], out_shape=(H, W), transform=A, fill=0, dtype='uint8').ravel())[0]; o_ = np.array(m['os']); l_ = shapely.LineString(o_[:, :2]); h_ = np.interp(shapely.line_locate_point(l_, shapely.points(cx.ravel()[j], cz.ravel()[j])), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o_[:, :2], axis=0), axis=1))]), o_[:, 2]) + .1; b_ = np.abs(np.nan_to_num(F[j], nan=0) - h_) > .5; F[j[b_]] = h_[b_]; print('uzupełniona płyta', int(b_.sum()))
# ściany, płoty, słupki: maska wysokości co 0,4 m nad gruntem
M = np.zeros(W * H, np.uint32); st = t[np.abs(ny) <= .7]; gs = gg[np.abs(ny) <= .7]
for w in range(28):
    d = st[:, :, 1] - (gs + w * .4)[:, None]; r = (d.min(1) < 0) & (d.max(1) >= 0); q, e = st[r], d[r]; K2 = []
    for a, b_ in ((0, 1), (1, 2), (2, 0)): s = (e[:, a] < 0) != (e[:, b_] < 0); f2 = np.where(s, e[:, a] / np.where(s, e[:, a] - e[:, b_], 1), np.nan); K2.append(q[:, a] + (q[:, b_] - q[:, a]) * f2[:, None])
    K2 = np.stack(K2, 1)[:, :, [0, 2]]; pi = np.nanmin(np.where(np.isnan(K2), np.inf, np.arange(3)[None, :, None]), 1)[:, 0].astype(int); pj = np.nanmax(np.where(np.isnan(K2), -np.inf, np.arange(3)[None, :, None]), 1)[:, 0].astype(int); R = np.arange(len(K2)); p0, p1 = K2[R, pi], K2[R, pj]; dl = np.linalg.norm(p1 - p0, axis=1); il = np.clip(np.ceil(dl * 5).astype(int), 1, 2000)
    j = np.repeat(R, il + 1); od = np.concatenate([[0], np.cumsum(il + 1)[:-1]]); fr = (np.arange(len(j)) - od[j]) / il[j]; x = p0[j] + (p1[j] - p0[j]) * fr[:, None]; M[np.unique(kom(x[:, 0], x[:, 1]))] |= np.uint32(1 << w)
# czy coś stoi od 0,45 do 1,75 m nad podłogą; do tego pnie, latarnie i zaparkowane auta
wz = np.nan_to_num(F - g0, nan=0); lo = np.clip(np.ceil((wz + .45) / .4), 0, 27).astype(int); Z1 = np.zeros(W * H, bool)
for q in range(4): Z1 |= ((M >> np.minimum(lo + q, 27).astype(np.uint32)) & 1).astype(bool) & (lo + q < 28)
Z1 |= np.isnan(F) | (C.ravel() == 6) & ~(mm & (wz > 1.5));      # po torach się nie chodzi, po kładce nad nimi tak
okr = [shapely.Point(d[0], d[2]).buffer(max(.28, min(.6, .03 * d[3]))) for d in P['drzewa'] if d[5] != 4] + [shapely.Point(d[0], d[2]).buffer(max(.4, d[4] * .7)) for d in P['drzewa'] if d[5] == 4] + [shapely.Point(d[0], d[2]).buffer(.25) for d in P['latarnie']]
okr += [shapely.affinity.translate(shapely.affinity.rotate(shapely.box(-2.15, -.92, 2.15, .92), a[3], origin=(0, 0), use_radians=True), a[0], a[2]) for a in P['auta']]
if AR.MIASTO == 'prenzlau': okr += [shapely.affinity.translate(shapely.affinity.rotate(shapely.box(-.85, -.3, .85, .22), k, origin=(0, 0), use_radians=True), x - AR.SRODKI[i][0], z - AR.SRODKI[i][1]) for x, y, z, k in json.load(open(f'{D}/a{i}/ludziki.json'))['lawki']]      # ławki stawia tam dopiero strona
Z1 = Z1.reshape(H, W) | rasterize([(g, 1) for g in okr], out_shape=(H, W), transform=A, fill=0, dtype='uint8', all_touched=False).astype(bool)
# drugie piętro: przejścia pod estakadami i kładką; 1 pas obok płyty, 2 pod płytą z zapasem na głowę, a obok tego przeszkody liczone od gruntu
wia = [shapely.Polygon(m['ob']) for m in PL.get('mosty', []) if m.get('typ') in ('portowy', 'kladka', 'schody')]; POD, ZP = np.zeros((H, W), np.uint8), np.zeros((H, W), bool)
if wia:
    ra = lambda g: rasterize([(g, 1)], out_shape=(H, W), transform=A, fill=0, dtype='uint8').astype(bool); u_ = shapely.union_all(wia); pl_, ob_ = ra(u_.buffer(.45)), ra(u_.buffer(3)); wz2 = wz.reshape(H, W); mx = __import__('scipy.ndimage', fromlist=['x']).maximum_filter(np.where(pl_, wz2, 0), 5); POD = np.where(pl_ & (np.where(wz2 > .3, wz2, mx) > 2.4), 2, np.where(ob_ & ~pl_ & (wz2 < .3), 1, 0)).astype(np.uint8); m0 = np.zeros(W * H, bool)
    for q in range(4): m0 |= ((M >> np.uint32(2 + q)) & 1).astype(bool)
    ZP = m0.reshape(H, W) | (C == 6) | (C == 0) | rasterize([(g, 1) for g in okr] or [(shapely.Point(-9e3, 0).buffer(1), 1)], out_shape=(H, W), transform=A, fill=0, dtype='uint8').astype(bool)
az = [shapely.LineString([(q[1] - sx, q[3] - sz), (q[4] - sx, q[6] - sz)]).buffer(.13) for u in range(4) if os.path.exists(f'{D}/a{u}/ludziki.json') for q in json.load(open(f'{D}/a{u}/ludziki.json')).get('azury', [])]      # ażurowe balustrady mostów: nie ma ich w bryłach
for m in PL.get('mosty', []):      # na szwie arkuszy most ma ścięte czoło: to nie ściana, bierze się rząd sprzed szwu
    if m.get('typ') != 'portowy': continue
    pm = rasterize([(shapely.Polygon(m['ob']).buffer(-.4), 1)], out_shape=(H, W), transform=A, fill=0, dtype='uint8').astype(bool)
    for r_, w_ in ((0, 3), (1, 3), (2, 3), (H - 1, H - 4), (H - 2, H - 4), (H - 3, H - 4)): Z1[r_] = np.where(pm[r_], Z1[r_] & Z1[w_], Z1[r_])
if az: Z1 |= rasterize([(g, 1) for g in az], out_shape=(H, W), transform=A, fill=0, dtype='uint8', all_touched=True).astype(bool)
G = np.where(woda, wys(cx, cz), G).astype(np.float32)      # strona liczy podłogę od terenu, także nad wodą
np.savez(f'{D}/chod{i}.npz', POD=POD, ZP=ZP, F=F.reshape(H, W).astype(np.float32), Z=Z1, C=C, G=G); print('arkusz', i, 'zajęte', round(Z1.mean(), 3), 'podniesione', int((np.nan_to_num(F, nan=0) - g0 > .3).sum()))
