"""Rzeźbienie z pól odległości (SDF): bryły łączone gładko jak glina, z tego siatka, UV, tekstury i wagi kości.
Układ modelu: metry, y w górę, z do przodu (nos), +x to lewa strona zwierzęcia."""
import numpy as np, json, struct, io, time
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from scipy import sparse
from scipy.sparse.linalg import splu

RDZ = [-1]      # ile rdzeni na jedno zapytanie (1 w procesach pomocniczych)
A = lambda *v: np.array(v, dtype=np.float64)
def norm(v): return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def gl(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)

def catmull(P, n):
    """gładka krzywa przez wiersze P; zwraca n próbek i parametr 0..len-1"""
    P = np.asarray(P, float); t = np.linspace(0, len(P) - 1, n); i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[:, None]
    g = lambda k: P[np.clip(k, 0, len(P) - 1)]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (-a + 3 * b - 3 * c + d) * f**3), t

class Tuba:
    """Bryła wzdłuż krzywej: wiersze [x, y, z, bok, góra, dół]; e – kanciastość przekroju; bok_os – kierunek „boku”."""
    def __init__(s, wiersze, e=2.0, os_boku=(1, 0, 0), n=260):
        W, s.t = catmull(wiersze, n); s.C = W[:, :3]; s.R = np.maximum(W[:, 3:6], 0.004); s.e = e
        T = norm(np.gradient(s.C, axis=0)); S = np.tile(A(*os_boku), (n, 1)); S = norm(S - (S * T).sum(1, keepdims=True) * T)
        s.T, s.S, s.U = T, S, np.cross(T, S); s.kr = np.linalg.norm(np.gradient(s.C, axis=0), axis=1) + 1e-9; s.drz = cKDTree(s.C); m = s.R.max() + 0.02
        s.lo, s.hi = s.C.min(0) - m, s.C.max(0) + m; s.par = None
    def rzut(s, P):
        i = s.drz.query(P, workers=RDZ[0])[1]; q = P - s.C[i]; ax = (q * s.T[i]).sum(1)
        kr = s.kr[i]; j = np.clip(i + ax / kr, 0, len(s.C) - 1.001)
        k = j.astype(int); f = (j - k)[:, None]; mx = lambda X: X[k] * (1 - f) + X[k + 1] * f
        return j, mx
    def __call__(s, P):
        j, mx = s.rzut(P); q = P - mx(s.C); T = norm(mx(s.T)); ax = (q * T).sum(1); a = (q * norm(mx(s.S))).sum(1); b = (q * norm(mx(s.U))).sum(1); R = mx(s.R)
        rb = np.where(b > 0, R[:, 1], R[:, 2]); h = np.hypot(a, b) + 1e-9
        k = ((np.abs(a) / R[:, 0])**s.e + (np.abs(b) / rb)**s.e)**(1 / s.e); d = h - h / np.maximum(k, 1e-6); d = np.where(k < 1e-4, -np.minimum(R[:, 0], rb), d)
        kon = (j < 0.002) | (j > len(s.C) - 1.004); rk = h / np.maximum(k, 1e-6); rk = np.where(k < 1e-4, np.minimum(R[:, 0], rb), rk); return np.where(kon & (np.abs(ax) > 1e-4), np.hypot(h, ax * 2) - rk, d)      # za końcem: spłaszczona półkula
    def param(s, P): j, _ = s.rzut(P); return np.interp(j, np.arange(len(s.t)), s.t)

class Elips:
    def __init__(s, c, r, obrot=None):
        s.c = A(*c); s.r = A(*r); s.M = np.eye(3) if obrot is None else obrot; m = max(r) + 0.02; s.lo, s.hi = s.c - m, s.c + m
    def __call__(s, P):
        q = (P - s.c) @ s.M; k0 = np.linalg.norm(q / s.r, axis=1); k1 = np.linalg.norm(q / s.r**2, axis=1); return np.where(k0 < 1e-6, -s.r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))

def obr(x=0, y=0, z=0):
    x, y, z = np.radians([x, y, z]); c, s = np.cos, np.sin
    return A([c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]) @ A([c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]) @ A([1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)])

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)

class Bryla:
    """lista operacji: ('+', kształt, k, etykieta) dokleja, ('-', kształt, k) wycina"""
    def __init__(s): s.op = []; s.fal = None        # fal(P) – wysokość fałd i wałków skóry dodana na gotowej bryle
    def plus(s, f, k=0.1, et=None): s.op.append(('+', f, k, et)); return f
    def minus(s, f, k=0.05): s.op.append(('-', f, k, None)); return f
    def para(s, zrob, k=0.1, et=None, znak='+'):
        for sd, li in ((1, 'L'), (-1, 'P')): s.op.append((znak, zrob(sd), k, (et + li) if et else None))
    def miesien(s, tuba, t0, t1, a0, a1, szer, wyp, k=0.05, sd=1, n=7, plask=1.0):
        """pasmo mięśnia na powierzchni tuby: od rzędu t0 do t1, kąt a (0 = na zewnątrz, 90 = przód/góra), szerokość i wypukłość"""
        W = []
        for u in np.linspace(0, 1, n):
            j = np.interp(t0 + (t1 - t0) * u, tuba.t, np.arange(len(tuba.t))); i = int(round(j)); a = np.radians(a0 + (a1 - a0) * u); br = np.sin(np.pi * np.clip(.06 + .88 * u, 0, 1)) ** .7; r = max(.012, szer * br); R = tuba.R[i]; ca, sa = np.cos(a), np.sin(a); rb = R[1] if sa > 0 else R[2]
            q = 1 / ((abs(ca) / R[0]) ** tuba.e + (abs(sa) / rb) ** tuba.e) ** (1 / tuba.e); d = q - r * plask + wyp * br; W.append([*(tuba.C[i] + (tuba.S[i] * ca * sd + tuba.U[i] * sa) * d), r, r * plask, r * plask])
        s.op.append(('+', Tuba(W, n=90), k, None))
    def __call__(s, P, etykiety=False):
        P = np.asarray(P, float); d = np.full(len(P), 9.0); et = [o[3] for o in s.op]; naj = np.full(len(P), 9.0); kto = np.full(len(P), -1)
        for i, (z, f, k, e) in enumerate(s.op):
            m = k + 0.35 if z == '+' else k * 2 + 0.06; w = np.nonzero(((P > f.lo - m) & (P < f.hi + m)).all(1))[0]
            if not len(w): continue
            v = f(P[w])
            if z == '+':
                d[w] = smin(d[w], v, k)
                if etykiety and e: l = v < naj[w]; naj[w[l]] = v[l]; kto[w[l]] = i
            else: d[w] = smax(d[w], -v, k)
        if s.fal is not None:
            w = np.nonzero(np.abs(d) < .09)[0]
            if len(w): d[w] -= s.fal(P[w])
        return (d, kto, et) if etykiety else d
    def grad(s, P, h=0.004):
        K = A([1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]); return norm(sum(k * s(P + k * h)[:, None] for k in K))

def siatka(f, lo, hi, vox, pas=None):
    """marching cubes: najpierw rzadko, dokładnie tylko przy powierzchni"""
    from skimage.measure import marching_cubes
    lo, hi = A(*lo), A(*hi); n = (np.ceil((hi - lo) / (vox * 4)).astype(int)) * 4 + 1; nc = (n - 1) // 4 + 1
    gc = np.stack(np.meshgrid(*[lo[i] + np.arange(nc[i]) * vox * 4 for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    dc = f(gc).reshape(nc).astype(np.float32); idx = np.meshgrid(*[np.arange(k) / 4 for k in n], indexing='ij')
    d = map_coordinates(dc, idx, order=1).astype(np.float32); del idx
    w = np.argwhere(np.abs(d) < (pas or vox * 7)); print('  punktów dokładnych', len(w), 'z', d.size)
    for a in range(0, len(w), 1500000): q = w[a:a + 1500000]; d[q[:, 0], q[:, 1], q[:, 2]] = f(lo + q * vox)
    V, F, _, _ = marching_cubes(d, 0.0); return lo + V * vox, F, (d, lo, vox)

def najwieksza(V, F):
    from scipy.sparse.csgraph import connected_components
    n = len(V); g = sparse.coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (n, n)); _, l = connected_components(g, False)
    k = np.bincount(l).argmax(); F = F[l[F[:, 0]] == k]; u, i = np.unique(F, return_inverse=True); return V[u], i.reshape(-1, 3)

def odchudz(V, F, ile):
    import fast_simplification as fs
    v, t = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_count=int(ile), agg=3); return np.asarray(v, float), np.asarray(t)

def przylgnij(f, V, n=3):
    for _ in range(n): V = V - f.grad(V) * np.clip(f(V), -0.03, 0.03)[:, None]
    return V

def rozmyj(V, F, W0, promien):
    """wagi kości rozlane po skórze: (M + r² L) W = M W0, więc zależą od odległości, a nie od gęstości siatki"""
    n = len(V); L = sparse.csr_matrix((n, n)); M = np.zeros(n)
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        i, j, k = F[:, a], F[:, b], F[:, c]; u, v = V[i] - V[k], V[j] - V[k]; cr = np.linalg.norm(np.cross(u, v), axis=1) + 1e-10
        ct = np.clip((u * v).sum(1) / cr, 0.01, 20) * 0.5; L = L + sparse.coo_matrix((np.r_[ct, ct, -ct, -ct], (np.r_[i, j, i, j], np.r_[i, j, j, i])), (n, n)).tocsr(); np.add.at(M, i, cr / 6)
    r = np.broadcast_to(promien, (n,)); D = sparse.diags(1 / np.maximum(1e-9, r**2)); Ms = sparse.diags(M)
    s = splu((Ms @ D + L).tocsc()); return np.maximum(0, s.solve((M / np.maximum(1e-9, r**2))[:, None] * W0))

# ---------- szum i łuski ----------
class Szum:
    def __init__(s, ziarno=1, n=64): s.n = n; s.g = np.random.default_rng(ziarno).random((n, n, n)).astype(np.float32)
    def __call__(s, P, sk): return map_coordinates(s.g, (np.asarray(P) / sk).T, order=1, mode='grid-wrap') * 2 - 1
    def fbm(s, P, sk, okt=4):
        a, w, r = 0, 1.0, 0
        for i in range(okt): r = r + w * s(P + i * 7.31, sk / 2**i); a += w; w *= 0.5
        return r / a
def luski(P, rozm, ziarno=3):
    """komórki Woronoja na powierzchni: 0 na rowku, 1 na środku łuski; drugi wynik – losowa liczba komórki"""
    Q = P / rozm[:, None] if np.ndim(rozm) else P / rozm; K = np.floor(Q).astype(np.int64); d1 = np.full(len(P), 9.0); d2 = d1.copy(); id1 = np.zeros(len(P))
    def h(k, s): x = (k[:, 0] * 73856093 ^ k[:, 1] * 19349663 ^ k[:, 2] * 83492791) + s * 7919 + ziarno * 104729; x = (x ^ (x >> 13)) * 1274126177 & 0x7fffffff; return ((x ^ (x >> 16)) & 0xffff) / 65535.0
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                k = K + A(dx, dy, dz).astype(np.int64); c = k + 0.5 + 0.42 * (np.stack([h(k, 1), h(k, 2), h(k, 3)], 1) * 2 - 1); r = np.linalg.norm(Q - c, axis=1)
                l = r < d1; d2 = np.where(l, d1, np.minimum(d2, r)); id1 = np.where(l, h(k, 4), id1); d1 = np.where(l, r, d1)
    return np.clip((d2 - d1) * 1.6, 0, 1), id1

_SZ = [Szum(20 + i) for i in range(4)]
def zmarszczki(u, v, su, sv, nr=0, wij=.35):
    """wałki skóry rozdzielone bruzdami: gęste wzdłuż u (co ok. su metrów), wydłużone wzdłuż v. Wynik ok. -1 (bruzda) .. +0.4 (grzbiet wałka)"""
    Q = np.stack([u, v, np.full(len(u), nr * 9.7)], 1); w = _SZ[(nr + 1) % 4].fbm(Q, sv * .8, 2) * wij * su * 3
    n = _SZ[nr % 4](np.stack([(u + w) / su, v / sv, np.full(len(u), nr * 3.3)], 1), 1.0) + .35 * _SZ[(nr + 2) % 4](np.stack([(u + w) / su * 2.1, v / sv * 1.7, np.full(len(u), nr * 1.3 + 5)], 1), 1.0)
    return np.minimum(1, np.abs(n) / .42) ** .55 * 1.4 - 1

# ---------- UV i wypiekanie ----------
def rozwin(V, F, waga, rozdz, margines=5):
    """xatlas; waga – ile razy gęściej teksturować trójkąty (np. głowę)"""
    import xatlas
    co = xatlas.ChartOptions(); co.max_iterations = 2; co.normal_deviation_weight = 1.2; co.max_cost = 4.0; co.max_chart_area = float(np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() / 2 * .045)
    pole = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() / 2; ile = float(np.sqrt(.70 * rozdz * rozdz / pole))
    for _ in range(4):       # układ, który mieści się w jednym kwadracie bez marnowania miejsca
        po = xatlas.PackOptions(); po.resolution = 0; po.padding = margines; po.bilinear = True; po.create_image = False; po.texels_per_unit = ile
        at = xatlas.Atlas(); at.add_mesh((V * 1.0).astype(np.float32), F.astype(np.uint32)); at.generate(co, po); m = max(at.width, at.height); print('   próba', at.width, at.height, round(ile), flush=True)
        if .96 * rozdz <= m <= rozdz: break
        ile *= rozdz / m * .985
    vm, f, uv = at[0]; uv = uv * [at.width / rozdz, at.height / rozdz]; print('  atlas', at.width, at.height, 'płaty', at.chart_count, 'wypełnienie', round(at.utilization, 2)); return vm, f.astype(np.int64), uv

def raster(uv, F, V, N, rozdz):
    """dla każdego teksela: punkt i normalna na siatce; uv z y w dół (jak w glTF)"""
    H = W = rozdz; Pp = np.zeros((H, W, 3), np.float32); Nn = np.zeros((H, W, 3), np.float32); Tt = np.zeros((H, W, 3), np.float32); ma = np.zeros((H, W), bool)
    T = uv[F] * [W, H] - 0.5; e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; d1, d2 = uv[F[:, 1]] - uv[F[:, 0]], uv[F[:, 2]] - uv[F[:, 0]]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; r = np.where(np.abs(r) < 1e-14, 1e-14, r)
    tan = norm((e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / r[:, None]); bit = norm((e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / r[:, None]); Bb = np.zeros((H, W, 3), np.float32)
    lo = np.floor(T.min(1)).astype(int); hi = np.ceil(T.max(1)).astype(int) + 1
    for k in range(len(F)):
        x0, y0 = max(0, lo[k, 0]), max(0, lo[k, 1]); x1, y1 = min(W, hi[k, 0]), min(H, hi[k, 1])
        if x1 <= x0 or y1 <= y0: continue
        a, b, c = T[k]; X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); de = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(de) < 1e-12: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / de; v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / de; w = 1 - u - v
        m = (u > -0.001) & (v > -0.001) & (w > -0.001)
        if not m.any(): continue
        i, j = Y[m], X[m]; q = np.stack([u[m], v[m], w[m]], 1); f = F[k]; Pp[i, j] = q @ V[f]; Nn[i, j] = q @ N[f]; Tt[i, j] = tan[k]; Bb[i, j] = bit[k]; ma[i, j] = True
    return Pp, Nn, Tt, Bb, ma

def rozlej(img, ma, n=12):
    """kolor poza płatami, żeby mipmapy nie łapały tła"""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~ma, return_distances=False, return_indices=True); return img[i[0], i[1]]

def normalne(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], n)
    return norm(N)

def z_siatki(g, P):
    d, lo, vox = g; return map_coordinates(d, ((P - lo) / vox).T, order=1, mode='nearest')

# ---------- zapis GLB ----------
class Glb:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version='2.0', generator='Room-anim/narzedzia'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
    def _bv(s, raw, cel=None):
        while len(s.b) % 4: s.b.append(0)
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(raw)); s.b += raw
        if cel: v['target'] = cel
        s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, typ, cel=34962, normalized=False):
        ct = {'float32': 5126, 'uint16': 5123, 'uint32': 5125, 'uint8': 5121, 'int8': 5120, 'int16': 5122}[str(a.dtype)]
        if a.ndim == 2 and (a.shape[1] * a.itemsize) % 4: a = np.concatenate([a, np.zeros((len(a), 4 // a.itemsize - a.shape[1] % (4 // a.itemsize)), a.dtype)], 1) if False else a
        d = dict(bufferView=s._bv(a.tobytes(), cel), componentType=ct, count=len(a), type=typ)
        if normalized: d['normalized'] = True
        if typ == 'VEC3' and ct == 5126: d['min'] = [float(x) for x in a.min(0)]; d['max'] = [float(x) for x in a.max(0)]
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def obraz(s, im, jak='JPEG', q=88):
        from PIL import Image
        f = io.BytesIO(); (im if isinstance(im, Image.Image) else Image.fromarray(im)).save(f, jak, quality=q, **({'subsampling': 0} if jak == 'JPEG' else {'method': 6} if jak == 'WEBP' else {}))
        s.j['images'].append(dict(bufferView=s._bv(f.getvalue()), mimeType='image/' + jak.lower())); s.j['textures'].append(dict(source=len(s.j['images']) - 1, sampler=0)); return len(s.j['textures']) - 1
    def material(s, **k): s.j['materials'].append(k); return len(s.j['materials']) - 1
    def siatka(s, nazwa, V, F, mat, N=None, uv=None, kol=None, kosci=None, wagi=None, extras=None):
        at = dict(POSITION=s.acc(V.astype(np.float32), 'VEC3'))
        if N is not None: at['NORMAL'] = s.acc(N.astype(np.float32), 'VEC3')
        if uv is not None: at['TEXCOORD_0'] = s.acc(uv.astype(np.float32), 'VEC2')
        if kol is not None: at['COLOR_0'] = s.acc(np.c_[np.clip(kol, 0, 1) * 255, np.full(len(kol), 255)].round().astype(np.uint8), 'VEC4', normalized=True)
        if kosci is not None: at['JOINTS_0'] = s.acc(kosci.astype(np.uint8), 'VEC4'); at['WEIGHTS_0'] = s.acc(wagi.astype(np.float32), 'VEC4')
        ix = F.reshape(-1); ix = s.acc(ix.astype(np.uint16 if len(V) < 65536 else np.uint32), 'SCALAR', 34963)
        s.j['meshes'].append(dict(name=nazwa, primitives=[dict(attributes=at, indices=ix, material=mat)])); n = dict(name=nazwa, mesh=len(s.j['meshes']) - 1)
        if extras: n['extras'] = extras
        s.j['nodes'].append(n); s.j['scenes'][0]['nodes'].append(len(s.j['nodes']) - 1)
    def zapisz(s, sciezka, extras=None):
        if extras: s.j['scenes'][0]['extras'] = extras
        for k in ('textures', 'images'):
            if not s.j[k]: del s.j[k]
        while len(s.b) % 4: s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4)
        open(sciezka, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(s.b)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(s.b), b'BIN\0') + bytes(s.b)); print('zapisano', sciezka, round((28 + len(j) + len(s.b)) / 1e6, 2), 'MB')

def cztery(W):
    """4 najsilniejsze kości na wierzchołek"""
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w[w < 0.01] = 0; return k, w / w.sum(1, keepdims=True)
