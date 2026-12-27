# Ludzie: siatka, ubrania, włosy, skóra i kości z danych MakeHuman (podstawowe zasoby na licencji CC0) → surowe tablice dla lod.mjs i atlas tekstur.
# python czlowiek.py <makehuman/data> <katalog roboczy> <katalog wyjściowy> [nazwy…]
import sys, os, re, json, math, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ND
MH, RO, WY = sys.argv[1:4]; ILE = sys.argv[4:]; os.makedirs(RO, exist_ok=True); os.makedirs(WY, exist_ok=True)
def siatka(p):
    z = np.load(p, allow_pickle=True); return dict(P=z['coord'].astype(np.float64), F=z['fvert'].astype(np.int64), T=z['texco'].astype(np.float64), FT=z['fuvs'].astype(np.int64), z=z)
B = siatka(f'{MH}/3dobjs/base.npz'); _s = B['z']['fgstr'].tobytes().decode(); _i = list(B['z']['fgidx']) + [len(_s)]; GR = [_s[a:b] for a, b in zip(_i, _i[1:])]; GN = np.array(GR)[B['z']['group']]
TG = np.load(f'{MH}/targets.npz', allow_pickle=True); TN = set(n.rsplit('.', 1)[0] for n in TG.files); RIG = json.load(open(f'{MH}/rigs/default.mhskel')); WG = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']; NB = len(B['P'])

# --- sylwetka: mieszanka kształtów według płci, wieku, mięśni, wagi i wzrostu (jak w MakeHuman)
def dodaj(P, n, w):
    n = 'targets/' + n
    if abs(w) < 1e-4: return
    if n not in TN: print('brak', n); return
    P[TG[n + '.index']] += TG[n + '.vector'] * 1e-3 * w
def sylwetka(plec, wiek, miesnie, waga, wzrost, prop=0.7, detale={}):
    P = B['P'].copy(); w = wiek; W = {}
    if w < 0.5: W['old'] = 0; W['baby'] = max(0, 1 - w * 5.333); W['young'] = max(0, (w - 0.1875) * 3.2); W['child'] = max(0, min(1, 5.333 * w) - W['young'])
    else: W['baby'] = W['child'] = 0; W['old'] = max(0, w * 2 - 1); W['young'] = 1 - W['old']
    tr = lambda x, n: {f'max{n}': max(0, x * 2 - 1), f'min{n}': max(0, 1 - x * 2), f'average{n}': 1 - max(0, x * 2 - 1) - max(0, 1 - x * 2)}; M, G = tr(miesnie, 'muscle'), tr(waga, 'weight')
    for a, wa in W.items():
        if wa <= 0: continue
        dodaj(P, f'macrodetails/caucasian-{plec}-{a}', wa)
        for m, wm in M.items():
            for g, wg in G.items():
                q = wa * wm * wg
                if q <= 0: continue
                dodaj(P, f'macrodetails/universal-{plec}-{a}-{m}-{g}', q); h = wzrost * 2 - 1; dodaj(P, f'macrodetails/height/{plec}-{a}-{m}-{g}-{"max" if h > 0 else "min"}height', q * abs(h))
                if a not in ('baby',): dodaj(P, f'macrodetails/proportions/{plec}-{a}-{m}-{g}-{"ideal" if prop > .5 else "uncommon"}proportions', q * abs(prop * 2 - 1))
                if plec == 'female' and a in ('young', 'old'): dodaj(P, f'breast/female-{a}-{m}-{g}-averagecup-averagefirmness', 0) if False else None
    for n, x in detale.items(): dodaj(P, n, x)
    return P

# --- dopasowanie ubrań: każdy wierzchołek leży względem trzech punktów ciała
class Ubior:
    def __init__(s, p):
        kat, n = os.path.split(p); s.n = n; s.S = siatka(f'{MH}/{p}.npz'); s.kat = f'{MH}/{kat}'; T = open(f'{MH}/{p}.mhclo').read().split('\n'); s.sk = {}; s.usun = np.zeros(NB, bool); R = []; tryb = ''
        for l in T:
            c = l.split()
            if not c or c[0][0] == '#': continue
            if c[0] in ('x_scale', 'y_scale', 'z_scale'): s.sk['xyz'.index(c[0][0])] = (int(c[1]), int(c[2]), float(c[3]))
            elif c[0] == 'verts': tryb = 'v'
            elif c[0] == 'delete_verts': tryb = 'd'
            elif not re.match(r'^-?[\d.]', c[0]): tryb = tryb if c[0] in ('material', 'vertexboneweights_file', 'uuid', 'name') else ''
            elif tryb == 'v': R.append([int(c[0])] * 3 + [1, 0, 0, 0, 0, 0] if len(c) == 1 else [int(x) for x in c[:3]] + [float(x) for x in c[3:9]])
            elif tryb == 'd':
                a = [x if x == '-' else int(x) for x in c]; i = 0
                while i < len(a):
                    if i + 2 < len(a) and a[i + 1] == '-': s.usun[a[i]:a[i + 2] + 1] = True; i += 3
                    else: s.usun[a[i]] = True; i += 1
        R = np.array(R, float); s.r = R[:, :3].astype(int); s.w = R[:, 3:6]; s.o = R[:, 6:9]; assert len(R) == len(s.S['P']), (p, len(R), len(s.S['P']))
    def ustaw(s, P):
        k = np.array([abs(P[s.sk[i][0], i] - P[s.sk[i][1], i]) / s.sk[i][2] if i in s.sk else 1.0 for i in range(3)]); return (P[s.r] * s.w[:, :, None]).sum(1) + s.o * k
    def wagi(s, W): return (W[s.r] * s.w[:, :, None]).sum(1)

# --- kości: pełny szkielet MakeHuman (twarz) i mój, z 32 kości
def stawy(P): return {n: P[v].mean(0) for n, v in RIG['joints'].items()}
MOJE = [('miednica', None, 'root'), ('brzuch', 'miednica', 'spine04'), ('klatka', 'brzuch', 'spine02'), ('szyja', 'klatka', 'neck01'), ('glowa', 'szyja', 'head')]
for s, S in (('L', 'L'), ('P', 'R')): MOJE += [(f'oko{s}', 'glowa', f'eye.{S}'), (f'bark{s}', 'klatka', f'clavicle.{S}'), (f'ramie{s}', f'bark{s}', f'upperarm01.{S}'), (f'lokiec{s}', f'ramie{s}', f'lowerarm01.{S}'), (f'dlon{s}', f'lokiec{s}', f'wrist.{S}'), (f'palce{s}', f'dlon{s}', f'finger3-1.{S}'), (f'konce{s}', f'palce{s}', f'finger3-2.{S}'), (f'wsk{s}', f'dlon{s}', f'finger2-1.{S}'), (f'wskk{s}', f'wsk{s}', f'finger2-2.{S}'), (f'kciuk{s}', f'dlon{s}', f'finger1-1.{S}'), (f'udo{s}', 'miednica', f'upperleg01.{S}'), (f'kolano{s}', f'udo{s}', f'lowerleg01.{S}'), (f'stopa{s}', f'kolano{s}', f'foot.{S}'), (f'noski{s}', f'stopa{s}', f'toe2-1.{S}')]
def moja(b):      # kość MakeHuman → moja
    n, _, s = b.partition('.'); s = {'L': 'L', 'R': 'P', '': ''}[s]
    if n in ('root', 'pelvis', 'spine05'): return 'miednica'
    if n in ('spine04', 'spine03'): return 'brzuch'
    if n in ('spine02', 'spine01', 'breast'): return 'klatka'
    if n in ('clavicle', 'shoulder01'): return 'bark' + s
    if n.startswith('neck'): return 'szyja'
    if n == 'eye': return 'oko' + s
    if n.startswith('upperarm'): return 'ramie' + s
    if n.startswith('lowerarm'): return 'lokiec' + s
    if n == 'wrist' or n.startswith('metacarpal'): return 'dlon' + s
    m = re.match(r'finger(\d)-(\d)', n)
    if m: a, c = map(int, m.groups()); return ('kciuk' if a == 1 else 'wsk' if a == 2 and c == 1 else 'wskk' if a == 2 else 'palce' if c == 1 else 'konce') + s
    if n.startswith('upperleg'): return 'udo' + s
    if n.startswith('lowerleg'): return 'kolano' + s
    if n == 'foot': return 'stopa' + s
    if n.startswith('toe'): return 'noski' + s
    return 'glowa'
KN = [k[0] for k in MOJE]; WM = np.zeros((NB, len(KN))); WD = {}
for b, L in WG.items():
    if not L: continue
    a = np.array([(int(v), w) for v, w in L], float); v = a[:, 0].astype(int); np.add.at(WM[:, KN.index(moja(b))], v, a[:, 1]); WD[b] = (v, a[:, 1])
sm = WM.sum(1); WM[sm == 0, 0] = 1; WM /= WM.sum(1)[:, None]

# --- mimika: pozy kości twarzy z biblioteki MakeHuman przeliczone na przesunięcia wierzchołków
class Mimika:
    def __init__(s):
        T = open(f'{MH}/poseunits/face-poseunits.bvh').read().split('\n'); s.k = []; st = []; i = 0
        while not T[i].startswith('MOTION'):
            c = T[i].split(); i += 1
            if not c: continue
            if c[0] in ('ROOT', 'JOINT'): s.k.append([c[1], st[-1] if st else -1, None]); ost = len(s.k) - 1
            elif c[0] == 'End': ost = -9
            elif c[0] == '{': st.append(ost)
            elif c[0] == '}': st.pop()
            elif c[0] == 'CHANNELS': s.k[ost][2] = c[2:]
        s.D = np.array([[float(x) for x in l.split()] for l in T[i + 3:] if l.strip()]); s.F = json.load(open(f'{MH}/poseunits/face-poseunits.json'))['framemapping']
    def obroty(s, kl):      # klatka → {kość: macierz}
        d = s.D[kl]; o = 0; W = {}
        for n, r, ch in s.k:
            M = np.eye(3)
            for c in ch:
                v = d[o]; o += 1
                if c.endswith('rotation'): a = math.radians(v); q, e = math.cos(a), math.sin(a); M = M @ {'X': np.array([[1, 0, 0], [0, q, -e], [0, e, q]]), 'Y': np.array([[q, 0, e], [0, 1, 0], [-e, 0, q]]), 'Z': np.array([[q, -e, 0], [e, q, 0], [0, 0, 1]])}[c[0]]
            W[n] = M
        return W
    def poza(s, P, mix):      # {nazwa: siła} → nowe położenia wierzchołków bazy
        from scipy.spatial.transform import Rotation as R
        J = stawy(P); O = {}; sp = s.obroty(0)
        for n, w in mix.items():
            for k, M in s.obroty(s.F.index(n)).items():
                v = R.from_matrix(M).as_rotvec()
                if abs(v).sum() > 1e-5: O[k] = O.get(k, 0) + v * w
        G = {}; Q = np.zeros_like(P); sw = np.zeros(len(P))
        for n in list(RIG['bones']):
            def glob(n):
                if n in G: return G[n]
                b = RIG['bones'][n]; h = J[b['head']]; M = R.from_rotvec(O[n]).as_matrix() if n in O else np.eye(3); r = b['parent']
                if r: A, t = glob(r); G[n] = (A @ M, A @ h + t - A @ M @ h)
                else: G[n] = (M, h - M @ h)
                return G[n]
            A, t = glob(n)
            if n in WD: v, w = WD[n]; Q[v] += (P[v] @ A.T + t) * w[:, None]; np.add.at(sw, v, w)
        o = sw > 0; Q[o] /= sw[o, None]; Q[~o] = P[~o]; return Q
MIM = Mimika()
SPOKOJ = dict(LeftInnerBrowUp=.42, RightInnerBrowUp=.42, LeftOuterBrowUp=.12, RightOuterBrowUp=.12, MouthLeftPullUp=.50, MouthRightPullUp=.50, LeftCheekUp=.12, RightCheekUp=.12, lowerLipUp=.55)      # rozluźniona twarz zamiast surowej
MORFY = [dict(JawDrop=.85, lowerLipDown=.35), dict(LipsKiss=.95, JawDrop=.18), dict(MouthLeftPullSide=.75, MouthRightPullSide=.75, UpperLipUp=.25, lowerLipDown=.3), dict(MouthLeftPullUp=.75, MouthRightPullUp=.75, LeftCheekUp=.45, RightCheekUp=.45, MouthLeftPullSide=.25, MouthRightPullSide=.25, lowerLipUp=.35), dict(LeftUpperLidClosed=1, RightUpperLidClosed=1, LeftLowerLidUp=.35, RightLowerLidUp=.35), dict(LeftInnerBrowUp=.8, RightInnerBrowUp=.8, LeftOuterBrowUp=.7, RightOuterBrowUp=.7)]

# --- atlas 2048 × 2048: (nazwa, wycinek źródła 0–1, miejsce w atlasie w pikselach)
AT = 2048; GLOWA = (.635, .165, 1., .87); DLONIE = (.37, .795, .77, .995)
MIEJ = dict(glowa=(GLOWA, (0, 0, 768, 1440)), ubranie=((0, 0, 1, 1), (768, 0, 1280, 1280)), cialo=((0, 0, .77, 1), (768, 1280, 592, 768)), wlosy=((0, 0, 1, 1), (1360, 1280, 688, 768)), buty=((0, 0, 1, 1), (0, 1440, 384, 384)), dlonie=(DLONIE, (0, 1824, 448, 224)), oczy=((0, 0, 1, 1), (384, 1440, 192, 192)), zeby=((0, 0, 1, 1), (576, 1440, 192, 192)), usta=((0, 0, 1, 1), (384, 1632, 384, 192)), rzesy=((0, 0, 1, 1), (448, 1840, 320, 208)))
def naAtlas(uv, m): (a, b, c, d), (x, y, w, h) = MIEJ[m]; u, v = uv[:, 0], 1 - uv[:, 1]; return np.column_stack([(x + (u - a) / (c - a) * w) / AT, (y + (v - b) / (d - b) * h) / AT])
def rozlej(A):      # kolor pod przezroczystością i obok wysp: bez ciemnych obwódek na brzegach
    A = np.asarray(A.convert('RGBA')).astype(np.float32); al = A[..., 3:] / 255; c, w = A[..., :3] * al, al.copy(); W, q = c.copy(), w.copy()
    for s in (2, 5, 12, 40): g = [ND.gaussian_filter(np.pad(x, ((0, 0), (0, 0), (0, 0))), (s, s, 0)) for x in (c, w)]; m = np.clip(1 - q, 0, 1); W += g[0] * m; q += g[1] * m
    return Image.fromarray(np.concatenate([np.clip(W / np.maximum(q, 1e-4), 0, 255), A[..., 3:]], 2).astype(np.uint8))
def bezZnaku(I, R):      # nadruk na koszulce → sama tkanina: gładkie wypełnienie z brzegu i drobna faktura z sąsiedztwa
    A = np.asarray(I.convert('RGB')).astype(np.float32); n = A.shape[0]
    for a, b, c, d in R:
        x0, y0, x1, y1 = [int(v * n) for v in (a, b, c, d)]; K = A[y0:y1, x0:x1].copy(); h, w = K.shape[:2]; u, v = np.linspace(0, 1, w)[None, :, None], np.linspace(0, 1, h)[:, None, None]; g = lambda L: ND.gaussian_filter1d(L, 12, axis=0, mode='nearest')
        l, r, t, o = g(K[:, :6].mean(1))[:, None], g(K[:, -6:].mean(1))[:, None], g(K[:6].mean(0))[None], g(K[-6:].mean(0))[None]; G = ((l * (1 - u) + r * u) + (t * (1 - v) + o * v)) / 2; s = max(8, int(.02 * n)); X = A[max(0, y0 - s * 2):y0, x0:x1]; X = X - ND.gaussian_filter(X, (6, 6, 0)); X = np.tile(np.concatenate([X, X[::-1]]), (h // (2 * s) + 2, 1, 1))[:h]; m = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); m = np.clip(m * 14, 0, 1); A[y0:y1, x0:x1] = K * (1 - m) + (G + np.clip(X, -14, 14)) * m
    return Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
ZNAKI = dict(female_casualsuit02=[(.70, .15, .885, .345)], female_casualsuit01=[(.70, .15, .885, .345)], male_casualsuit06=[(.19, .11, .30, .175), (.44, .11, .63, .205), (.72, .13, .77, .18)])
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'postacie.py')).read())

def grzywka(X, P, bok, kat):      # rozsuwa pasmo opadające na oko: obrót wokół osi głowy, tym większy, im niżej i bliżej twarzy
    J = stawy(P); g, oko = J[RIG['bones']['head']['head']], J[RIG['bones']['eye.L']['head']]; cx, cz = 0, g[2] + .05; y0, y1 = oko[1] + .62, oko[1] + .05; a = np.degrees(np.arctan2((X[:, 0] - cx) * bok, X[:, 2] - cz)); w = np.clip((y0 - X[:, 1]) / (y0 - y1), 0, 1); w = w * w * (3 - 2 * w) * kat; t = np.where(a > 0, 1 - a / 110, 1 + a / 34); d = np.radians(w * np.clip(t, 0, 1)) * bok; r = np.hypot(X[:, 0] - cx, X[:, 2] - cz); b = np.arctan2(X[:, 0] - cx, X[:, 2] - cz) + d; ok = (a > -34) & (a < 110); Y = X.copy(); el = 1 / np.sqrt((np.sin(b) / .80) ** 2 + (np.cos(b) / 1.0) ** 2) + .16; q = r + (np.minimum(r, np.maximum(el, r * .86)) - r) * np.clip(w / kat * 1.6, 0, 1); Y[ok, 0] = (cx + np.sin(b) * q)[ok]; Y[ok, 2] = (cz + np.cos(b) * q)[ok]; return Y
# usta: wyspa tekstury z wnętrzem ust i gardłem dostaje osobną barwę, a zęby to dwa gładkie łuki poprowadzone po zębach MakeHuman
def _wyspa():
    import scipy.sparse as SP; from scipy.sparse.csgraph import connected_components as CC
    T = B['FT']; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 3]]]); _, l = CC(SP.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(B['T']),) * 2)); c = B['T']; w = np.unique(l[T[(GN == 'body')][:, 0]])
    for k in w:
        v = c[np.unique(T[l[T[:, 0]] == k])]
        if v[:, 0].min() > .70 and (1 - v[:, 1]).min() > .85 and (1 - v[:, 1]).max() < 1: return (l[T[:, 0]] == k) & (GN == 'body')
    raise SystemExit('nie ma wnętrza ust')
USTA = _wyspa()
def zaslona(P):      # jak daleko z przodu leży skóra twarzy wokół ust (siatka co 1 mm); w szparze ust nic nie zasłania
    f = B['F'][(GN == 'body') & ~USTA]; c = P[f].mean(1); y0 = P[np.unique(B['F'][USTA])][:, 1]; m = (np.abs(c[:, 0]) < .7) & (c[:, 1] > y0.min() - .3) & (c[:, 1] < y0.max() + .2) & (c[:, 2] > .8); f = f[m]; Z = np.full((160, 160), np.nan); o = np.array([-.8, y0.min() - .4])
    for t in ([0, 1, 2], [0, 2, 3]):
        a = P[f[:, t]]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); a = a[n[:, 2] > .1 * np.linalg.norm(n, axis=1)]
        for q in np.linspace(0, 1, 14):
            for w in np.linspace(0, 1 - q, 14): v = a[:, 0] * (1 - q - w) + a[:, 1] * q + a[:, 2] * w; k = np.clip(((v[:, :2] - o) / .01).astype(int), 0, 159); np.fmax.at(Z, (k[:, 0], k[:, 1]), v[:, 2])
    return Z, o
def schowaj(X, zas, luz):      # nic z wnętrza ust nie może wystawać przez wargi ani brodę
    Z, o = zas; k = np.clip(((X[:, :2] - o) / .01).astype(int), 1, 158); g = np.full(len(X), np.inf)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): g = np.fmin(g, Z[k[:, 0] + a, k[:, 1] + b])
    Y = X.copy(); Y[:, 2] = np.minimum(X[:, 2], g - luz); return Y
def zeby(u, X, W):      # → położenia we wszystkich minach, ściany, uv, wagi
    import scipy.sparse as SP; from scipy.sparse.csgraph import connected_components as CC; from scipy.spatial import cKDTree
    F = u.S['F']; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]]]); _, l = CC(SP.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(X[0]),) * 2)); x = X[0]; Z = [np.where(l == k)[0] for k in np.unique(l)]; Z = [k for k in Z if np.ptp(x[k][:, 0]) < .3]; assert len(Z) == 32; PV, PF, PU, PW = [[] for _ in X], [], [], []; nb = 0
    for gora in (True, False):
        G = Z[16:] if gora else Z[:16]; zc = 1.02; os_ = np.array([0, zc]); kt = lambda k: np.arctan2(*(x[k][:, [0, 2]].mean(0) - os_)); G.sort(key=kt); pk = []
        for k in G: q = x[k][:, [0, 2]] - os_; d = q.mean(0) / np.linalg.norm(q.mean(0)); r = (q @ d).max(); pk.append([*(os_ + d * r), x[k][:, 1].min() if gora else x[k][:, 1].max()])
        pk = np.array(pk); pk = (pk + pk[::-1] * [-1, 1, 1]) / 2; n = len(pk); t0 = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pk[:, :2], axis=0), axis=1))]); gr = np.concatenate([[1.5 * t0[0] - .5 * t0[1]], (t0[1:] + t0[:-1]) / 2, [1.5 * t0[-1] - .5 * t0[-2]]]); from scipy.interpolate import PchipInterpolator as PI; C = [PI(t0, pk[:, a], extrapolate=True) for a in range(3)]
        KOL = [(z, w) for z in range(1, n - 1) for w in (0, .3, .7)] + [(n - 2, 1.0)]; t = np.array([gr[z] + (gr[z + 1] - gr[z]) * w for z, w in KOL]); u0 = np.array([z + w for z, w in KOL]); sz = np.abs(u0 - n / 2) / (n / 2 - 1); c = np.column_stack([f(t) for f in C]); ty = np.column_stack([f(t, 1) for f in C[:2]]); ty /= np.linalg.norm(ty, axis=1)[:, None]; no = np.column_stack([-ty[:, 1], ty[:, 0]]); no *= np.sign((no * (c[:, :2] - os_)).sum(1))[:, None]; styk = np.array([w in (0, 1.0) for _, w in KOL]); zn = 1 if gora else -1; wys = .098 if gora else .082
        R = [(.010, -.045, .02), (0, -.012, .03), (.018, 0, .16), (.6 * wys, .002, .55), (wys + .05, -.006, .98)]; m = len(KOL); V = []; U = []      # rzędy: (wysokość od brzegu, wysunięcie, v)
        for h, d, v in R: b = c[:, :2] + no * (d - .010 * styk - .055 * np.clip((sz - .30) / .4, 0, 1))[:, None]; V.append(np.column_stack([b[:, 0], c[:, 2] + zn * (h + .006 * styk * (h < .02)), b[:, 1]])); U.append(np.column_stack([.02 + .96 * sz, (.51 if gora else .01) + .48 * np.full(m, v)]))
        V = np.concatenate(V); U = np.concatenate(U); a = np.arange(m - 1); f = np.concatenate([np.column_stack([a + i * m, a + 1 + i * m, a + 1 + (i + 1) * m, a + (i + 1) * m]) for i in range(len(R) - 1)]); f = f if gora else f[:, ::-1]; j = np.concatenate(G); _, I = cKDTree(x[j]).query(V, k=4)
        for i, q in enumerate(X): PV[i].append(V + (q[j] - x[j])[I].mean(1))
        PF.append(f + nb); nb += len(V); PU.append(U); PW.append(W[j][I].mean(1))
    return [np.concatenate(v) for v in PV], np.concatenate(PF), np.concatenate(PU), np.concatenate(PW)
def teksturaZebow(w=384, h=384):      # u: od środka szczęki w bok (osiem zębów), v: od brzegu korony do dziąsła; dolna połowa obrazu to żuchwa
    x, y = np.meshgrid((np.arange(w) + .5) / w, 1 - (np.arange(h) + .5) / h); s = np.clip((x - .02) / .96, 0, 1) * 7; v = np.clip(((y % .5) - .01) / .48, 0, 1); k = np.abs((s % 1) * 2 - 1); S = lambda a, b, q: (lambda t: t * t * (3 - 2 * t))(np.clip((q - a) / (b - a), 0, 1)); g = lambda *c: np.array(c, float)
    A = g(236, 227, 210) * (1 - .10 * S(.35, .85, v)[..., None]) * (1 - .05 * s / 7)[..., None]; A = A * (1 - .05 * k ** 2)[..., None]; A = A + (g(205, 205, 204) - A) * (.35 * (1 - S(.05, .22, v)))[..., None]; st = S(.80, 1.0, k); A = A + (g(140, 104, 88) - A) * (.75 * st)[..., None]; gr = .70 - .07 * (1 - k ** 2) + .07 * k ** 6; dz = S(-.02, .02, v - gr); A = A + (g(172, 92, 88) - A) * dz[..., None]; A = A * (1 - g(.66, .74, .76) * S(.22, .62, s / 7)[..., None]) * np.where(y > .5, 1, .80)[..., None];      # w głębi ust i na dole ciemniej
    return Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
def teksturaUst(w=64, h=256):      # v: 1 przy wargach, 0 w gardle
    t = 1 - (np.arange(h) + .5) / h; K = np.array([(58, 16, 16), (88, 28, 27), (124, 50, 48), (156, 82, 78)], float); A = np.stack([np.interp(t, [0, .45, .85, 1], K[:, i]) for i in range(3)], 1); return Image.fromarray(np.repeat(A[:, None], w, 1).astype(np.uint8))
def brazowe(I):      # tęczówka z biblioteki jest niemal czerwona: zwykły brąz o tej samej jasności
    A = np.asarray(I).astype(np.float32); L = A @ np.array([.30, .59, .11]); m = np.clip((A[..., 0] - 1.5 * A[..., 2]) / 25, 0, 1)[..., None]; return Image.fromarray(np.clip(A * (1 - m) + (L[..., None] * np.array([1.28, .92, .64]) * 1.12) * m, 0, 255).astype(np.uint8))
def probki(P, F, T, FT, al, gest):      # gęste punkty na siatce z przezroczystością z tekstury
    W = []; 
    for t in ([0, 1, 2], [0, 2, 3]): a, u = P[F[:, t]], T[FT[:, t]]; W.append((a, u))
    a, u = np.concatenate([w[0] for w in W]), np.concatenate([w[1] for w in W]); ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) / 2; n = np.maximum(3, (ar * gest).astype(int)); i = np.repeat(np.arange(len(a)), n); r = np.random.default_rng(5).random((len(i), 2)); f = r.sum(1) > 1; r[f] = 1 - r[f]; q = lambda x: x[i, 0] + (x[i, 1] - x[i, 0]) * r[:, :1] + (x[i, 2] - x[i, 0]) * r[:, 1:]; uv = q(u); h, w = al.shape; return q(a), al[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
def mapaPolozen(P, F, FT, w, h):      # dla każdego piksela wycinka głowy: miejsce na twarzy
    M = np.full((h, w, 3), np.nan); a, b, c, d = GLOWA
    for t in ([0, 1, 2], [0, 2, 3]):
        for f, g in zip(F[:, t], FT[:, t]):
            uv = B['T'][g]; x, y = (uv[:, 0] - a) / (c - a) * w, ((1 - uv[:, 1]) - b) / (d - b) * h; x0, x1, y0, y1 = int(x.min()) - 1, int(x.max()) + 2, int(y.min()) - 1, int(y.max()) + 2
            if x1 < 0 or y1 < 0 or x0 >= w or y0 >= h or x1 - x0 > 300 or y1 - y0 > 300: continue
            X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, w)), np.arange(max(y0, 0), min(y1, h))); D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(D) < 1e-9 or not X.size: continue
            l0 = ((y[1] - y[2]) * (X + .5 - x[2]) + (x[2] - x[1]) * (Y + .5 - y[2])) / D; l1 = ((y[2] - y[0]) * (X + .5 - x[2]) + (x[0] - x[2]) * (Y + .5 - y[2])) / D; l2 = 1 - l0 - l1; m = (l0 > -.02) & (l1 > -.02) & (l2 > -.02); M[Y[m], X[m]] = l0[m][:, None] * P[f[0]] + l1[m][:, None] * P[f[1]] + l2[m][:, None] * P[f[2]]
    return M

def zakryte(P, F, tr):      # wierzchołki ciała, nad którymi w promieniu 6 cm leży ubranie; brzegi zostają z zapasem dwóch oczek
    from scipy.spatial import cKDTree; n = np.zeros_like(P); f = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); q = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], q)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; uz = np.unique(F); O = P[uz] - n[uz] * .12; D = n[uz]; k = 48; _, I = cKDTree(tr.mean(1)).query(O, k=k); A = tr[I]; e1, e2 = A[:, :, 1] - A[:, :, 0], A[:, :, 2] - A[:, :, 0]; h = np.cross(D[:, None], e2); a = (e1 * h).sum(-1); a = np.where(np.abs(a) < 1e-12, 1e-12, a); t0 = O[:, None] - A[:, :, 0]; u = (t0 * h).sum(-1) / a; c = np.cross(t0, e1); v = (D[:, None] * c).sum(-1) / a; t = (e2 * c).sum(-1) / a
    ok = ((u > -.02) & (v > -.02) & (u + v < 1.02) & (t > 0) & (t < .75)).any(1); m = np.zeros(len(P), bool); m[uz[ok]] = True; gl = m * .05
    for _ in range(2): zle = ~m[F].all(1); m2 = m.copy(); m2[F[zle].ravel()] = False; m = m2; gl += m * .055
    return m, n * gl[:, None]      # drugi wynik: o ile cofnąć skórę pod materiałem, żeby prostsze siatki się nie przebijały

def rob(naz, o):
    P0 = sylwetka(*o['cialo'], detale=o.get('detale', {})); U = [('ubranie', Ubior(f'clothes/{o["ubranie"]}/{o["ubranie"]}')), ('buty', Ubior(f'clothes/{o["buty"]}/{o["buty"]}')), ('wlosy', Ubior(f'hair/{o["wlosy"]}/{o["wlosy"]}')), ('brwi', Ubior(f'eyebrows/{o["brwi"]}/{o["brwi"]}')), ('rzesy', Ubior('eyelashes/eyelashes01/eyelashes01')), ('oczy', Ubior('eyes/low-poly/low-poly')), ('zeby', Ubior('teeth/teeth_base/teeth_base'))]
    usun = np.zeros(NB, bool)
    for n, u in U:
        if n in ('ubranie', 'buty', 'wlosy'): usun |= u.usun
    SP = {**SPOKOJ, **o.get('mina', {})}; WAR = [MIM.poza(P0, SP)] + [MIM.poza(P0, {k: SP.get(k, 0) * (.25 if i < 3 and k == 'lowerLipUp' else 1) + m.get(k, 0) for k in {**SP, **m}}) for i, m in enumerate(MORFY)]; czV, czF, czU, czW, czK = [[] for _ in WAR], [], [], [], []; nb = 0
    def dolacz(Ps, F, FT, T, W, m, kl, odrzuc=None):
        nonlocal nb
        nar = np.stack([F, FT], 2).reshape(-1, 2); q, inv = np.unique(nar, axis=0, return_inverse=True); inv = inv.reshape(-1, 4); uv = T[q[:, 1]]; mm = m(uv, inv, q[:, 0]) if callable(m) else np.full(len(F), m)
        for x in np.unique(mm):
            f = inv[mm == x]; j, g = np.unique(f, return_inverse=True); g = g.reshape(-1, 4); v = q[j, 0]
            for i, p in enumerate(Ps): czV[i].append(p[v])
            czU.append(naAtlas(uv[j], x)); czW.append(W[v]); czK.append(kl(v, uv[j], g) if callable(kl) else np.full(len(j), kl)); t = np.concatenate([g[:, [0, 1, 2]], g[:, [0, 2, 3]]]); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; czF.append(t + nb); nb += len(j)
    # ciało bez części schowanych pod ubraniem
    f = (GN == 'body') & ~USTA & ~usun[B['F']].all(1); tr = []
    for n, u in U[:2]: x = u.ustaw(WAR[0]); g = u.S['F']; tr += [x[g[:, [0, 1, 2]]], x[g[:, [0, 2, 3]]]]
    zk, cof = zakryte(WAR[0], B['F'][GN == 'body'], np.concatenate(tr)); f &= ~zk[B['F']].all(1)
    # skóra głowy pod włosami trochę niżej, żeby nie wychodziła przez prostszą siatkę włosów
    u = U[2][1]; xw = u.ustaw(WAR[0]); xw = grzywka(xw, WAR[0], *o['grzywka']) if o.get('grzywka') else xw; al = np.asarray(Image.open(f'{u.kat}/{u.n}_diffuse.png').convert('RGBA').resize((512, 512)))[..., 3] / 255.; pw, pa = probki(xw, u.S['F'], u.S['T'], u.S['FT'], al, 2500); from scipy.spatial import cKDTree; P_ = WAR[0][:NB]; sg = stawy(P0)[RIG['bones']['head']['head']]; gl = np.where((WM[:, KN.index('glowa')] > .9) & (P_[:, 1] > stawy(P0)[RIG['bones']['eye.L']['head']][1] + .35))[0]; d = cKDTree(pw[pa > .5]).query(P_[gl])[0]; k = P_[gl] - (sg + [0, .75, .05]); k /= np.linalg.norm(k, axis=1)[:, None]; cof = np.zeros_like(WAR[0]) + np.pad(cof, ((0, len(WAR[0]) - len(cof)), (0, 0))); cof[gl] += k * (np.clip((.22 - d) / .10, 0, 1) * np.clip((P_[gl, 1] - P_[gl, 1].min()) / .3, 0, 1) * .085)[:, None]
    def czesc(uv, inv, wi): c = uv[inv].mean(1); v = 1 - c[:, 1]; g = (c[:, 0] > GLOWA[0]) & (v > GLOWA[1]) & (v < GLOWA[3]); d = (c[:, 0] > DLONIE[0]) & (c[:, 0] < DLONIE[2]) & (v > DLONIE[1]) & ~g & (WAR[0][wi[inv]][:, :, 1].mean(1) > WAR[0][:NB, 1].min() + 6); return np.where(g, 'glowa', np.where(d, 'dlonie', 'cialo'))
    dolacz([w - cof for w in WAR], B['F'][f], B['FT'][f], B['T'], WM, czesc, 0)
    # wnętrze ust
    from scipy.spatial import cKDTree; ZAS = [zaslona(w) for w in WAR]; fu = B['F'][USTA]; vu = np.unique(fu); brzeg = np.intersect1d(vu, np.unique(B['F'][(GN == 'body') & ~USTA])); lz = np.zeros(NB); lz[vu] = np.minimum(.03, .5 * cKDTree(WAR[0][brzeg]).query(WAR[0][vu])[0]); XU = []
    for w, z in zip(WAR, ZAS): y = w.copy(); y[vu] = np.where((lz[vu] > 1e-6)[:, None], schowaj(w[vu], z, lz[vu]), w[vu]); XU.append(y)
    Tu = np.zeros((len(WAR[0]), 2)); Tu[:, 0] = .5; Tu[vu, 1] = np.clip(1 - cKDTree(WAR[0][brzeg]).query(WAR[0][vu])[0] / .42, .02, .98); dolacz(XU, fu, fu, Tu, WM, 'usta', 9)
    pas = stawy(P0)[RIG['bones']['spine05']['head']][1] if False else P0[RIG['joints'][RIG['bones']['root']['head']]].mean(0)[1]
    for n, u in U:
        X = [u.ustaw(p) for p in WAR]; FF, FT = u.S['F'], u.S['FT']
        if n == 'wlosy' and o.get('grzywka'): X = [grzywka(x, WAR[0], *o['grzywka']) for x in X]
        if n == 'wlosy': XW = X[0]
        if n == 'brwi': XB = X[0]; continue      # brwi są malowane na skórze
        if n == 'rzesy': ob = X[0][FF].mean(1); sy = np.array([ob[(ob[:, 0] > 0) == q][:, 1].mean() for q in (False, True)]); g = ob[:, 1] > sy[(ob[:, 0] > 0).astype(int)] - .02; FF, FT = FF[g], FT[g]      # tylko górne
        if n == 'zeby': X, FF, Tz, W = zeby(u, X, u.wagi(WM)); X = [schowaj(x, z, .012) for x, z in zip(X, ZAS)]; W = np.clip(W, 0, None); dolacz(X, FF, FF, Tz, W / W.sum(1)[:, None], 'zeby', 8); continue
        if n == 'buty' and not o.get('gole'): g = X[0][FF].mean(1)[:, 1] < X[0][:, 1].min() + 1.12; FF, FT = FF[g], FT[g]      # skarpety schowane w nogawkach
        W = u.wagi(WM); W = np.clip(W, 0, None); W /= W.sum(1)[:, None]
        if n == 'ubranie':
            # wyspy tekstury: dół (spodnie, spódnica) i góra; klasa 1 góra, 2 dół
            import scipy.sparse as SP; from scipy.sparse.csgraph import connected_components as CC
            def kl(v, uv, g): e = np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 3]]]); _, l = CC(SP.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2)); y = X[0][v, 1]; my = np.array([y[l == i].mean() for i in range(l.max() + 1)]); mn = np.array([y[l == i].min() for i in range(l.max() + 1)]); d = (my < pas) | (mn < pas - 3) & (my < pas + .6); return np.where(d[l], 2, 1) if not o.get('jeden') else np.full(len(v), 1)
            dolacz(X, FF, FT, u.S['T'], W, n, kl)
        else: dolacz(X, FF, FT, u.S['T'], W, n, dict(buty=4, wlosy=3, rzesy=6, oczy=7)[n])
    V = [np.concatenate(x) * .1 for x in czV]; F = np.concatenate(czF); Uv = np.concatenate(czU); W = np.concatenate(czW); K = np.concatenate(czK); dol = V[0][:, 1].min(); J = stawy(P0)
    for v in V: v[:, 1] -= dol
    # gładkie normalne po położeniu (szwy tekstury nie robią kantów), osobno dla każdej warstwy
    def norm(v):
        n = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); _, g = np.unique(np.column_stack([np.round(V[0] * 2e4).astype(np.int64), K]), axis=0, return_inverse=True); g = g.ravel(); A = np.zeros((g.max() + 1, 3))
        for i in range(3): np.add.at(A, g[F[:, i]], n)
        A = A[g]; return A / np.maximum(np.linalg.norm(A, axis=1), 1e-12)[:, None]
    N = norm(V[0]); so = np.argsort(-W, 1)[:, :4]; sw = np.take_along_axis(W, so, 1); sw /= sw.sum(1)[:, None]; kosci = []
    for n, r, b in MOJE: h = J[RIG['bones'][b]['head']] * .1; kosci.append([n, KN.index(r) if r else -1] + [round(float(x), 5) for x in (h[0], h[1] - dol, h[2])])
    konce = {n + s: [round(float(x), 5) for x in (J[RIG['bones'][b + '.' + S]['tail']] * .1 - [0, dol, 0])] for s, S in (('L', 'L'), ('P', 'R')) for n, b in (('dlon', 'finger3-3'), ('noski', 'toe2-3'))}; konce['glowa'] = [0, round(float(V[0][:, 1].max()), 4), 0]
    M = np.stack([v - V[0] for v in V[1:]]).astype(np.float32); MN = np.stack([norm(v) - N for v in V[1:]]).astype(np.float32) if False else None
    T = dict(poz=V[0].astype(np.float32), nor=N.astype(np.float32), uv=Uv.astype(np.float32), ki=so.astype(np.uint8), kw=sw.astype(np.float32), kl=K.astype(np.uint8), idx=F.astype(np.uint32), morf=M); np.savez(f'{RO}/{naz}.npz', **T); d = f'{RO}/{naz}'; os.makedirs(d, exist_ok=True)
    for k, a in T.items(): a.tofile(f'{d}/{k}')
    json.dump(dict(nazwa=naz, kosci=kosci, konce=konce, nv=len(V[0]), ni=len(F) * 3, plec=o['cialo'][0], wiek=o['cialo'][1], wlosy=o.get('kwlosy')), open(f'{d}/opis.json', 'w')); print(naz, 'wierz', len(V[0]), 'troj', len(F), 'wzrost', round(float(V[0][:, 1].max()), 3), {int(k): int((K[F[:, 0]] == k).sum()) for k in np.unique(K)})
    # --- tekstury
    A = Image.new('RGBA', (AT, AT), (128, 120, 110, 255)); NM = Image.new('RGB', (AT, AT), (128, 128, 255)); otw = lambda p: Image.open(p)
    def wklej(m, I, na=A, alfa=False):
        (a, b, c, d), (x, y, w, h) = MIEJ[m]; s = I.size[0]; J2 = I.crop((round(a * s), round(b * I.size[1]), round(c * s), round(d * I.size[1]))).resize((w, h), Image.LANCZOS); na.paste(J2 if alfa or na is NM else J2.convert('RGB').convert('RGBA'), (x, y))
    sk = otw(f'{MH}/skins/textures/{o["skora"]}_diffuse{o.get("sk", "")}.png').convert('RGB')
    if o.get('ton'): a = np.asarray(sk).astype(np.float32) * np.array(o['ton']); sk = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    for m in ('glowa', 'cialo', 'dlonie'): wklej(m, sk)
    # przezroczystość skóry = ile w tym miejscu widać włosów: brwi i cień przy linii włosów; barwę nadaje shader
    from scipy.spatial import cKDTree; gf = GN == 'body'; c = B['T'][B['FT']].mean(1); gf &= (c[:, 0] > GLOWA[0]) & (1 - c[:, 1] > GLOWA[1]) & (1 - c[:, 1] < GLOWA[3]); (_, (x, y, w, h)) = MIEJ['glowa']; M = mapaPolozen(WAR[0], B['F'][gf], B['FT'][gf], w, h); ok = ~np.isnan(M[..., 0]); q = M[ok]; ile = np.zeros(len(q)); u = U[3][1]; al = np.asarray(otw(f'{u.kat}/{u.n}.png').convert('RGBA'))[..., 3] / 255.; pb, pa = probki(XB, u.S['F'], u.S['T'], u.S['FT'], al, 90000); d, i = cKDTree(pb).query(q, distance_upper_bound=.09, workers=-1); m = d < .09; ile[m] = pa[i[m]] * np.clip((.085 - d[m]) / .02, 0, 1) * o.get('brwiSila', .8)
    u = U[2][1]; al = np.asarray(otw(f'{u.kat}/{u.n}_diffuse.png').convert('RGBA').resize((512, 512)))[..., 3] / 255.; pw, pa = probki(XW, u.S['F'], u.S['T'], u.S['FT'], al, 2500); d, _ = cKDTree(pw[pa > .5]).query(q, workers=-1); gl2 = q[:, 1] > stawy(P0)[RIG['bones']['eye.L']['head']][1] - .35; sz = np.random.default_rng(3).random(len(q)); ile = np.maximum(ile, np.clip((.30 - d) / .22, 0, 1) ** 1.5 * (.55 + .4 * sz) * gl2 * .85); Z = np.zeros((h, w)); Z[ok] = ile; Z = ND.gaussian_filter(Z, .8); aa = np.full((AT, AT), 255, np.uint8); aa[y:y + h, x:x + w] = 255 - np.clip(Z * 255, 0, 250); A.putalpha(Image.fromarray(aa))
    ub = otw(f'{U[0][1].kat}/{o["ubranie"]}_diffuse.png').convert('RGB'); ub = bezZnaku(ub, ZNAKI.get(o['ubranie'], [])); aop = f'{U[0][1].kat}/{o["ubranie"]}_ao.png'
    if os.path.exists(aop): ao = np.asarray(otw(aop).convert('L').resize(ub.size)).astype(np.float32) / 255; ub = Image.fromarray((np.asarray(ub) * (.35 + .65 * ao)[..., None]).astype(np.uint8))
    # między wyspami rozlewa się kolor wysp, żeby pomniejszone obrazki nie łapały tła
    uvm = np.zeros((AT, AT), bool); from PIL import ImageDraw; im = Image.new('L', (1024, 1024)); dr = ImageDraw.Draw(im); T0 = U[0][1].S
    for q in T0['T'][T0['FT']]: dr.polygon([(float(x) * 1024, float(1 - y) * 1024) for x, y in q], fill=255)
    wy = im.resize(ub.size); ub = rozlej(Image.merge('RGBA', (*ub.split(), wy))); wklej('ubranie', ub.convert('RGB'))
    wklej('buty', otw(f'{U[1][1].kat}/{o["buty"]}_diffuse.png')); h = otw(f'{U[2][1].kat}/{o["wlosy"]}_diffuse.png').convert('RGBA'); h = h.resize((1024, 1024), Image.LANCZOS); h = rozlej(h); a = np.asarray(h).astype(np.float32); L = a[..., :3].mean(2, keepdims=True); sr = (L * a[..., 3:]).sum() / a[..., 3:].sum(); L = L / sr; g = ND.gaussian_filter(L, (28, 28, 0)); ko = L / np.maximum(g, .12); L = np.clip(ko, .3, 2.2) ** .8 * np.clip(g, .25, 2) ** .35; L /= (L * a[..., 3:]).sum() / a[..., 3:].sum(); a[..., :3] = np.clip(L * 118, 0, 255); wklej('wlosy', Image.fromarray(a.astype(np.uint8)), alfa=True)      # włosy szare: barwę nadaje shader
    r = np.asarray(otw(f'{U[4][1].kat}/eyelashes01.png').convert('RGBA')).copy(); r[..., :3] = 22; wklej('rzesy', Image.fromarray(r), alfa=True)
    ok = otw(f'{MH}/eyes/materials/{o["oczy"]}_eye.png').convert('RGB'); wklej('oczy', brazowe(ok) if 'brown' in o['oczy'] else ok); wklej('zeby', teksturaZebow()); wklej('usta', teksturaUst())
    for m, u in (('ubranie', U[0][1]), ('buty', U[1][1])):
        p = f'{u.kat}/{u.n}_normal.png'
        if os.path.exists(p): wklej(m, otw(p).convert('RGB'), NM)
    A.save(f'{WY}/{naz}.webp', quality=88, method=6, alpha_quality=90, exact=True); NM.resize((1024, 1024), Image.LANCZOS).save(f'{WY}/{naz}_n.webp', quality=86, method=6); A.resize((512, 512)).convert('RGB').save(f'{RO}/{naz}.jpg')
for n, o in POSTACIE.items():
    if not ILE or n in ILE: rob(n, o)
