# Nagrania ruchu CMU (BVH) → baza klatek dla szkieletu postaci z gry: assets/ludzie/ruch.bin.gz
# Użycie: python ruch.py <katalog cmu-mocap/data> <wyjście>. Nagrania: mocap.cs.cmu.edu (wolno używać i rozpowszechniać), BVH: B. Hahne.
import sys, os, json, gzip, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skoki
import numpy as np
from multiprocessing import Pool
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import gaussian_filter1d as gau
SK = 0.05644
KOSCI = ['miednica','brzuch','klatka','szyja','glowa','barkL','ramieL','lokiecL','dlonL','barkP','ramieP','lokiecP','dlonP','udoL','kolanoL','stopaL','noskiL','udoP','kolanoP','stopaP','noskiP']
# nazwa: (typ, od, do) w sekundach; typ: 0 ruch do dobierania klatek, wyżej: osobne klipy
KLIPY = [
 # stanie i drobne przestępowanie
 ('139_02',0,0,7.8),('77_02',0,0,99),('82_08',0,0,99),
 # obrót w miejscu, chód w tył i w bok
 ('69_13',0,0,99),('69_16',0,0,99),('69_18',0,0,99),('69_36',0,0,99),('143_39',0,0,99),('143_40',0,0,99),
 # chód: ruszanie, zatrzymanie, zakręty
 ('104_19',0,0,99),('104_20',0,0,99),('104_05',0,0,99),('104_22',0,0,99),('104_27',0,0,99),('104_28',0,0,99),('104_30',0,0,99),('104_32',0,0,99),('143_32',0,0,99),('133_12',0,0,99),
 ('16_17',0,0,99),('16_19',0,0,99),('16_11',0,0,99),('16_13',0,0,99),('16_33',0,0,99),
 # trucht i bieg
 ('104_04',0,0,99),('104_06',0,0,99),('104_08',0,0,99),('104_09',0,0,99),('104_10',0,0,99),('104_37',0,0,99),('104_48',0,0,99),('104_53',0,0,99),('104_54',0,0,99),('104_55',0,0,99),('104_56',0,0,99),('104_57',0,0,99),
 ('127_03',0,0,99),('127_04',0,0,99),('127_06',0,0,99),('127_07',0,0,99),('127_08',0,0,99),('127_09',0,0,99),('127_10',0,0,99),('127_11',0,0,99),('127_12',0,0,99),('127_13',0,0,99),('127_14',0,0,99),('127_15',0,0,99),('127_16',0,0,99),('127_17',0,0,99),('127_18',0,0,99),
 ('143_01',0,0,99),('143_02',0,0,99),('143_03',0,0,99),('143_04',0,0,99),('143_42',0,0,99),('139_10',0,0,3.9),('139_12',0,0,99),('139_13',0,0,99),
 ('16_37',0,0,99),('16_39',0,0,99),('16_41',0,0,99),('16_43',0,0,99),('16_51',0,0,99),('16_53',0,0,99),('16_57',0,0,99),
 # osobne klipy: wstawanie z pleców (1) i z brzucha (2), przycięte do chwili, w której człowiek zaczyna się podnosić; 3: utykanie, dobierane tylko rannym
 ('140_08',1,1.9,99),('140_09',1,1.2,99),('113_08',1,10.5,15.2),('140_01',2,1.3,99),('140_02',2,1.9,99),('139_16',2,1.35,99),('139_17',2,1.6,99),
 # 5: skoki prowadzone przez grę (akro.js): w biegu, w miejscu, lądowanie po zeskoku, przewrót
 ('127_28',5,.40,1.75),('118_01',5,3.22,4.75),('82_02',5,10.48,11.7),('128_10',5,.75,2.55),
 ('139_19',3,.8,8),('139_20',3,.7,12),('139_22',3,.8,11),('139_23',3,1.4,12.4),
]
# równy bieg na wprost: jeden cykl (od klatki, długość) zapętlony bez szwu; KARA: nagrania, po które sięga się niechętnie (biegacz mocno ugięty w kolanach)
CYKLE = {'104_37': (7, 23), '104_48': (2, 20), '143_01': (2, 15)}; KARA = {'127': 3, '104_53': 2, '104_54': 2}
NAZWY = {'127_28': 'skokb', '118_01': 'skokm', '82_02': 'laduje', '128_10': 'przewrot'}; LOT = {'127_28': (.52, 1.20), '118_01': (3.42, 3.95)}      # lot: od, do; w tym czasie wysokość liczy gra
def petla(A, a, T):
    out = []
    for nr, x in enumerate(A):
        x = x.astype(float); y = x[a:a + T].copy()
        if nr == 0:      # obroty: różnica między końcem a początkiem rozłożona na cały cykl
            for b in range(y.shape[1]): r = Rot.from_quat(x[a + T, b]).inv() * Rot.from_quat(x[a, b]); rv = r.as_rotvec(); y[:, b] = (Rot.from_quat(y[:, b]) * Rot.from_rotvec(rv[None] * (np.arange(T) / T)[:, None])).as_quat()
        elif nr == 3: y = np.round(y)
        else: y = y + (x[a] - x[a + T])[None] * (np.arange(T) / T).reshape(-1, *[1] * (y.ndim - 1))
        if nr == 2: y[:, 2] -= y[:, 2].mean(); y[:, 0] -= y[:, 0].mean()
        out.append(np.concatenate([y] * 4))
    return out
def bvh(p, krok=4):
    L = open(p).read().split('\n'); n = []; par = []; off = []; kan = []; st = []; i = 0; kon = False; ends = {}
    while 'MOTION' not in L[i]:
        t = L[i].split()
        if t and t[0] in ('ROOT', 'JOINT'): n.append(t[1]); par.append(st[-1] if st else -1); off.append(None); kan.append([]); st.append(len(n) - 1)
        elif t and t[0] == 'End': kon = True
        elif t and t[0] == 'OFFSET':
            v = [float(x) for x in t[1:4]]
            if kon: ends[st[-1]] = v
            else: off[st[-1]] = v
        elif t and t[0] == 'CHANNELS': kan[st[-1]] = t[2:]
        elif t and t[0] == '}':
            if kon: kon = False
            else: st.pop()
        i += 1
    nf = int(L[i + 1].split()[1]); rows = L[i + 3:i + 3 + nf]; ix = [0] + list(range(1, nf, krok)); D = np.array([np.array(rows[k].split(), float) for k in ix])
    nj = len(n); F = len(ix); R = np.zeros((F, nj, 3, 3)); P = np.zeros((F, nj, 3)); c = 0
    for j in range(nj):
        k = kan[j]; loc = np.tile(np.array(off[j]), (F, 1))
        if len(k) == 6: loc = D[:, c:c + 3].copy(); c += 3; k = k[3:]
        q = Rot.from_euler(''.join(x[0] for x in k), D[:, c:c + 3], degrees=True).as_matrix(); c += 3      # wielkie litery: osie własne, w kolejności z pliku
        if par[j] < 0: R[:, j] = q; P[:, j] = loc
        else: R[:, j] = R[:, par[j]] @ q; P[:, j] = P[:, par[j]] + np.einsum('fab,fb->fa', R[:, par[j]], loc)
    return n, R, P * SK
def gl5(x, s=5):      # wygładzenie z przedłużeniem ruchu poza nagranie, żeby na końcach nie zwalniał
    x = np.asarray(x, float); one = x.ndim == 1; x = x[:, None] if one else x; m = min(12, len(x) - 1); a = (x[m] - x[0]) / m; b = (x[-1] - x[-1 - m]) / m; t = np.arange(1, 21)[:, None]; y = np.concatenate([(x[0] - t * a)[::-1], x, x[-1] + t * b]); y = gau(y, s, axis=0)[20:-20]; return y[:, 0] if one else y
nor = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def rama(d, n):      # jak rama() w cialo.js: oś y przeciwna do kości, x wzdłuż osi zgięcia
    y = -nor(d); x = nor(n - y * np.sum(n * y, -1, keepdims=True)); z = np.cross(x, y); return np.stack([x, y, z], -1)
def szkielet():
    b = gzip.open(os.path.join(os.path.dirname(__file__), '../../assets/ludzie/adam.bin.gz')).read(); l = struct.unpack('<I', b[:4])[0]; op = json.loads(b[4:4 + l]); return {k[0]: np.array(k[2:5]) for k in op['kosci']}
G0 = szkielet()
def mies(R, k0=0.5):      # część obrotu
    r = Rot.from_matrix(R).as_rotvec(); return Rot.from_rotvec(r * k0).as_matrix()
def klip(a):
    kat, (nz, typ, t0, t1) = a; s, _ = nz.split('_'); n, R, P = bvh(f'{kat}/{int(s):03d}/{nz}.bvh'); I = {k: i for i, k in enumerate(n)}; T = np.swapaxes(R[0], -1, -2); D = {k: R[1:, I[k]] @ T[I[k]] for k in n}; X = {k: P[1:, I[k]] for k in n}; F = len(P) - 1; O = {}
    L = np.mean(np.linalg.norm(X['LeftLeg'] - X['LeftUpLeg'], axis=1) + np.linalg.norm(X['LeftFoot'] - X['LeftLeg'], axis=1)); st = 'Left', 'Right'
    # stopy: gdy stoją, podeszwa ma być płaska; z tych klatek bierze się poprawka i poziom ziemi
    kos = {q: X[q + 'Foot'] for q in st}; v = {q: np.linalg.norm(np.gradient(gau(kos[q], 1, axis=0), axis=0), axis=1) * 30 for q in st}; niz = {q: np.percentile(kos[q][:, 1], 8) for q in st}; ziem = min(niz.values()); popr = {}
    for q in st:
        m = (v[q] < 0.25) & (kos[q][:, 1] < niz[q] + 0.03); m = m if m.sum() > 4 else kos[q][:, 1] < niz[q] + 0.03; u = nor(np.mean(np.einsum('fba,b->fa', D[q + 'Foot'][m], np.array([0, 1., 0])), 0)); w = np.cross(u, [0, 1, 0]); si = np.linalg.norm(w); popr[q] = Rot.from_rotvec(w / (si + 1e-9) * np.arctan2(si, u[1])).as_matrix() if si > 1e-5 else np.eye(3)
        popr[q] = popr[q].T
    O['miednica'] = D['Hips']; kl = D['Spine1']; O['klatka'] = kl; O['brzuch'] = D['Hips'] @ mies(np.swapaxes(D['Hips'], 1, 2) @ kl); O['szyja'] = D['Neck1']; O['glowa'] = D['Head']
    for q, j, zn in (('Left', 'L', 1), ('Right', 'P', -1)):
        S, E, W = X[q + 'Arm'], X[q + 'ForeArm'], X[q + 'Hand']; d1, d2 = E - S, W - E; Ra = R[1:, I[q + 'Arm']]; nl = nor(np.sum(np.einsum('fba,fb->fa', Ra, np.cross(d1, d2)), 0)); nn = np.einsum('fab,b->fa', Ra, nl); c = np.cross(d1, d2); si = np.linalg.norm(c, axis=1) / (np.linalg.norm(d1, axis=1) * np.linalg.norm(d2, axis=1)); w = np.clip((si - 0.15) / 0.35, 0, 1)[:, None]; nn = nor(nor(c) * w + nn * (1 - w))
        g = {k: G0[k + j] for k in ('ramie', 'lokiec', 'dlon', 'palce', 'kciuk', 'udo', 'kolano', 'stopa', 'noski')}; e1 = g['lokiec'] - g['ramie']; e2 = g['dlon'] - g['lokiec']; en = np.cross(e1, e2)
        O['bark' + j] = kl @ mies(np.swapaxes(kl, 1, 2) @ D[q + 'Shoulder'], 0.6); O['ramie' + j] = rama(d1, nn) @ rama(e1, en).T; lo = rama(d2, nn) @ rama(e2, en).T
        # dłoń: kierunek palców i wnętrze (w pozie T wnętrzem w dół)
        h = nor(g['palce'] - g['dlon']); dl = nor(np.cross(h, g['kciuk'] - g['dlon']) * zn); hs = np.einsum('fab,b->fa', D[q + 'Hand'], np.array([zn, 0, 0.])); ds = np.einsum('fab,b->fa', D[q + 'Hand'], np.array([0, -1., 0])); fr = lambda a, b: np.stack([nor(a), nor(b - nor(a) * np.sum(b * nor(a), -1, keepdims=True)), np.cross(nor(a), nor(b - nor(a) * np.sum(b * nor(a), -1, keepdims=True)))], -1)
        dn = fr(hs, ds) @ fr(h, dl).T; rel = Rot.from_matrix(np.swapaxes(lo, 1, 2) @ dn).as_quat(); os_ = nor(e2); tw = 2 * np.arctan2(rel[:, :3] @ os_, rel[:, 3]); tw = (tw + np.pi) % (2 * np.pi) - np.pi; tw = np.clip(tw, -1.7, 1.7); sw = Rot.from_quat(rel) * Rot.from_rotvec(-tw[:, None] * os_); sr = sw.as_rotvec(); m = np.linalg.norm(sr, axis=1, keepdims=True); sr *= np.minimum(1, 0.55 / (m + 1e-9)) * 0.7
        O['lokiec' + j] = lo @ Rot.from_rotvec(tw[:, None] * 0.45 * os_).as_matrix(); O['dlon' + j] = lo @ Rot.from_rotvec(sr).as_matrix() @ Rot.from_rotvec(tw[:, None] * os_).as_matrix()
        # noga: oś kolana stała w układzie uda
        U, K, A = X[q + 'UpLeg'], X[q + 'Leg'], X[q + 'Foot']; u1, u2 = K - U, A - K; Ru = R[1:, I[q + 'UpLeg']]; c = np.cross(u1, u2); nl = nor(np.sum(np.einsum('fba,fb->fa', Ru, c), 0)); nn = np.einsum('fab,b->fa', Ru, nl); si = np.linalg.norm(c, axis=1) / (np.linalg.norm(u1, axis=1) * np.linalg.norm(u2, axis=1)); w = np.clip((si - 0.25) / 0.4, 0, 1)[:, None]; nn = nor(nor(c) * w + nn * (1 - w)); ox = np.array([1., 0, 0])
        O['udo' + j] = rama(u1, nn) @ rama(g['kolano'] - g['udo'], ox).T; O['kolano' + j] = rama(u2, nn) @ rama(g['stopa'] - g['kolano'], ox).T; ft = D[q + 'Foot'] @ popr[q]; O['stopa' + j] = ft; tr = np.swapaxes(D[q + 'Foot'], 1, 2) @ D[q + 'ToeBase']; O['noski' + j] = ft @ mies(tr, 0.8)
    # korzeń: wygładzone miejsce i kierunek bioder oraz barków
    bio = (X['LeftUpLeg'] + X['RightUpLeg']) / 2; d = nor((X['LeftUpLeg'] - X['RightUpLeg'])) + nor(X['LeftArm'] - X['RightArm']); k = np.unwrap(np.arctan2(-d[:, 2], d[:, 0])); kg = gl5(k); rp = gl5(bio[:, [0, 2]])
    if typ in (1, 2): e = min(F, int(t1 * 30)) - 1; kg = np.full(F, kg[e]); rp = np.tile(rp[e], (F, 1))      # wstawanie: liczone od miejsca, w którym kończy na nogach
    c, s = np.cos(kg), np.sin(kg); Rk = np.zeros((F, 3, 3)); Rk[:, 0, 0] = c; Rk[:, 0, 2] = -s; Rk[:, 1, 1] = 1; Rk[:, 2, 0] = s; Rk[:, 2, 2] = c      # świat → postać (przód +z)
    Q = np.stack([Rot.from_matrix(Rk @ O[b]).as_quat() for b in KOSCI], 1); dx = bio[:, 0] - rp[:, 0]; dz = bio[:, 2] - rp[:, 1]; hp = np.stack([(c * dx - s * dz) / L, (bio[:, 1] - ziem) / L, (s * dx + c * dz) / L], 1)
    vv = np.gradient(rp, axis=0) * 30; V = np.stack([(c * vv[:, 0] - s * vv[:, 1]) / L, (s * vv[:, 0] + c * vv[:, 1]) / L, np.gradient(kg) * 30], 1)
    st_ = np.stack([((v[q] < 0.55) & (kos[q][:, 1] < niz[q] + 0.055)).astype(float) for q in st], 1); st_ = (gau(st_, 1, axis=0) > 0.5).astype(np.uint8)
    # stopy względem korzenia (do cech i przytrzymania), w długościach nogi
    fo = [];
    for q in st: a = kos[q]; dx = a[:, 0] - rp[:, 0]; dz = a[:, 2] - rp[:, 1]; fo.append(np.stack([(c * dx - s * dz) / L, (a[:, 1] - ziem) / L, (s * dx + c * dz) / L], 1))
    if nz in LOT:
        a, b = LOT[nz]; t = np.arange(1, F + 1) / 30; ar = np.where((t > a) & (t < b), .5 * 9.81 * (t - a) * (b - t), 0) / L; st0 = np.minimum(kos['Left'][:, 1], kos['Right'][:, 1]) - ziem - .10; hp[:, 1] -= ar; hp[:, 1] += gau(np.maximum(0, ar - np.maximum(0, st0) / L), 1.5)      # stopy nie schodzą poniżej poziomu, który liczy gra
    a0 = max(3, int(t0 * 30)); b0 = min(F - 3 * (typ in (0, 3)), int(t1 * 30)); sl = slice(a0, b0)
    return nz, typ, Q[sl], hp[sl], V[sl], st_[sl], np.concatenate(fo, 1)[sl], L
def main():
    kat, wy = sys.argv[1:3]
    with Pool(4) as p: W = p.map(klip, [(kat, k) for k in KLIPY])
    K = []; n = 0
    # głowa: średnio patrzy przed siebie (poza T w nagraniach jest zgadywana)
    for nz, typ, Q, hp, V, st, fo, L in W:
        if typ in (1, 2): continue
    A = []
    SK_, szk = skoki.klipy(G0); OKR = {}
    for nz, F, okres in SK_:
        n_ = len(F); Q = np.stack([np.stack([Rot.from_matrix(f[0][b]).as_quat() for b in KOSCI]) for f in F]); W.append((nz, 5, Q, np.stack([f[1] for f in F]), np.zeros((n_, 3)), np.zeros((n_, 2), np.uint8), np.zeros((n_, 6)), 1.)); OKR[nz] = okres
    for nz, typ, Q, hp, V, st, fo, L in W:
        if nz in CYKLE: Q, hp, V, st, fo = petla((Q, hp, V, st, fo), *CYKLE[nz])
        for b in (3, 4):
            r = Rot.from_quat(Q[:, b]); e = r.as_euler('YXZ'); 
            if typ in (0, 3): Q[:, b] = (r * Rot.from_euler('X', -(np.mean(e[:, 1]) - 0.03))).as_quat()
        for b in range(Q.shape[1]):      # ciągły znak, wygładzenie drgań czujników
            q = Q[:, b]; 
            for i in range(1, len(q)):
                if q[i] @ q[i - 1] < 0: q[i] = -q[i]
            sg = 0.9 if b in (8, 12) else 0.6; tr = 'wrap' if OKR.get(nz) else 'nearest'; q = np.concatenate([w := gau(q[:-1] if tr == 'wrap' else q, sg, axis=0, mode=tr)] + ([w[:1] * np.sign(np.sum(w[0] * w[-1]))] if tr == 'wrap' else [])); Q[:, b] = q / np.linalg.norm(q, axis=1, keepdims=True)
        K.append(dict(n=NAZWY.get(nz, nz), t=typ, a=n, f=len(Q), **({'p': CYKLE[nz][1]} if nz in CYKLE else {}), **{'w': w for p, w in KARA.items() if nz.startswith(p)})); n += len(Q); A.append((Q, hp, V, st, fo))
    c = [np.concatenate(x) for x in zip(*A)]; c[3] = c[3].astype(np.uint8); op = dict(kosci=KOSCI, fps=30, n=n, klipy=K, sq=8191, sp=8192, sv=2048); h = json.dumps(op).encode(); h += b' ' * ((4 - len(h) % 4) % 4)
    i16 = lambda x, s: np.clip(np.round(x * s), -32767, 32767).astype('<i2')
    # kanałami, a nie klatkami: lepiej się pakuje
    b = struct.pack('<I', len(h)) + h + i16(c[0], 8191).transpose(1, 2, 0).tobytes() + i16(c[1], 8192).T.tobytes() + i16(c[2], 2048).T.tobytes() + i16(c[4], 8192).T.tobytes() + c[3].T.tobytes()
    open(wy, 'wb').write(gzip.compress(b, 9)); print(n, 'klatek', n / 30, 's', os.path.getsize(wy) // 1024, 'KB')
    np.savez('/tmp/ruch_dbg.npz' if len(sys.argv) < 4 else sys.argv[3], Q=c[0], h=c[1], V=c[2], st=c[3], fo=c[4], K=json.dumps(K))
if __name__ == '__main__': main()
