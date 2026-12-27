"""Od rzeźby (SDF) do gotowej postaci: siatka, UV, tekstury (kolor + maska barwienia, normalne, AO/szorstkość) i wagi kości.
Kości w pliku: [nazwa, numer rodzica, x, y, z]. Kanał B tekstury „orm” to maska: 1 = tkanina, którą gra barwi osobno dla każdej postaci."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from rzezba import *
t0 = time.time(); czas = lambda s: print(f'[{time.time()-t0:4.0f} s] {s}', flush=True)

class Pudlo:
    def __init__(s, c, r, k=.01, obrot=None): s.c, s.r, s.k, s.M = A(*c), A(*r), k, np.eye(3) if obrot is None else obrot; m = np.linalg.norm(r) + .02; s.lo, s.hi = s.c - m, s.c + m
    def __call__(s, P): q = np.abs((P - s.c) @ s.M) - s.r + s.k; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - s.k

def mat(lab): return lab.split(':')[0]
def kosc(lab): return lab.split(':')[1]

_F = [None]
def _praca(a): RDZ[0] = 1; t, P, h = a; return _F[0](P) if t == 'f' else Bryla.grad(_F[0], P, h) if t == 'g' else _F[0].et(P)
class Rownolegle:
    """ta sama bryła liczona na wszystkich rdzeniach"""
    def __init__(s, f): import multiprocessing as mp; _F[0] = f; s.f = f; s.p = mp.get_context('fork').Pool(os.cpu_count())
    def _r(s, t, P, h=0): P = np.asarray(P, float); return (s.f(P) if t == 'f' else Bryla.grad(s.f, P, h) if t == 'g' else s.f.et(P)) if len(P) < 4000 else s.p.map(_praca, [(t, q, h) for q in np.array_split(P, max(8, len(P) // 60000))])
    def __call__(s, P): r = s._r('f', P); return np.concatenate(r) if isinstance(r, list) else r
    def grad(s, P, h=.004): r = s._r('g', P, h); return np.concatenate(r) if isinstance(r, list) else r
    def et(s, P): r = s._r('e', P); return (np.concatenate([x[0] for x in r]), np.concatenate([x[1] for x in r]), r[0][2]) if isinstance(r, list) else r

def zrob(nazwa, b, KOSCI, skora, wyj, vox, ile, roz, promien, h=.004, tylko=False, podl=True, dowaz=None, wiele=False, ao_r=(.03, .09, .22)):
    class Zp:
        def __call__(s, P): d = b(P); return np.maximum(d, -P[:, 1]) if podl else d
        def et(s, P): return b(P, True)
    f = Rownolegle(Zp())
    lo = np.min([o[1].lo for o in b.op if o[0] == '+'], 0); hi = np.max([o[1].hi for o in b.op if o[0] == '+'], 0); V, F, G = siatka(f, lo, hi, vox)
    if not wiele: V, F = najwieksza(V, F)
    czas(f'{nazwa}: siatka {len(V)} {V.min(0).round(2)} {V.max(0).round(2)}'); V0, F0 = odchudz(V, F, ile); V0 = przylgnij(f, V0, 2)
    if tylko: return V0, F0, f.et(V0)
    Vw, Fw = odchudz(V, F, max(30000, ile * 2)); Vw = przylgnij(f, Vw, 1); d, kt, et = f.et(Vw); NR = {k[0]: i for i, k in enumerate(KOSCI)}; W0 = np.zeros((len(Vw), len(NR))); R = np.full(len(Vw), promien)
    for i, e in enumerate(et):
        m = kt == i
        if e is None or not m.any(): continue
        k = kosc(e)
        if '/' in k or k in b.osie:      # bryła wzdłuż łańcucha kości: podział według rzutu na jej oś
            L = b.osie[k]; j = b.op[i][1].param(Vw[m]); W0[np.nonzero(m)[0], [NR[L[int(np.searchsorted([g for g, _ in L], x, side='right')) - 1][1]] for x in j]] = 1
        else: W0[m, NR[k]] = 1
    W = rozmyj(Vw, Fw, W0, R); W /= np.maximum(1e-9, W.sum(1, keepdims=True))
    if dowaz: W = dowaz(Vw, W, NR); W /= W.sum(1, keepdims=True)
    drz = cKDTree(Vw)
    def wagi(P): d_, i_ = drz.query(P, k=4); q = 1 / (d_ + 1e-4)**2; return (W[i_] * (q / q.sum(1, keepdims=True))[:, :, None]).sum(1)
    vm, fu, uv = rozwin(V0, F0, 1, roz, 3); vv = V0[vm]; nn = f.grad(vv, h * 1.6); P, N, T, B, ma = raster(uv, fu, vv, nn, roz); p, n, t, bt = [x[ma].astype(float) for x in (P, N, T, B)]; n = norm(n); p = p - n * np.clip(f(p), -.02, .02)[:, None]
    ns = f.grad(p, h * .6); _, kt, _ = f.et(p); E = np.array([mat(e) if e else '' for e in et])[kt]; ao = np.zeros(len(p))
    for r, w in zip(ao_r, (.4, .35, .25)): ao += w * np.clip(f(p + ns * r) / r, 0, 1)
    ao = np.clip(ao * 1.15, 0, 1); K, wys, sz, maska = skora(p, ns, E, ao); czas(nazwa + ' kolor')
    Hh = np.zeros((roz, roz)); Hh[ma] = wys; Hh = rozlej(Hh, ma); D = [np.linalg.norm(np.diff(P, axis=x, append=0), axis=2)[ma] for x in (1, 0)]; me = [np.median(x[(x > 0) & (x < .05)]) for x in D]
    gx, gy = [((np.roll(Hh, -1, a) - np.roll(Hh, 1, a)) / (2 * float(e)))[ma] for a, e in ((1, me[0]), (0, me[1]))]; m = norm(ns - gx[:, None] * t - gy[:, None] * bt); nt = norm(np.stack([(m * t).sum(1), (m * bt).sum(1), np.maximum(.1, (m * n).sum(1))], 1))
    b8 = lambda x: (np.clip(x, 0, 1) * 255).round().astype(np.uint8); ob = []
    for x in (np.clip(K, 0, 1) ** (1 / 2.2), nt * .5 + .5, np.stack([ao, sz, maska], 1)): im = np.zeros((roz, roz, 3)); im[ma] = x; ob.append(b8(rozlej(im, ma)))
    g = Glb(); a, c, o = g.obraz(ob[0], 'WEBP', 90), g.obraz(ob[1], 'JPEG', 88), g.obraz(ob[2].reshape(roz // 2, 2, roz // 2, 2, 3).mean((1, 3)).round().astype(np.uint8), 'JPEG', 88); k, wa = cztery(wagi(vv))
    mt = g.material(name=nazwa, pbrMetallicRoughness=dict(baseColorTexture=dict(index=a), metallicFactor=0, roughnessFactor=1, metallicRoughnessTexture=dict(index=o)), normalTexture=dict(index=c)); g.siatka(nazwa, vv, fu, mt, nn, uv, None, k, wa)
    g.zapisz(wyj, dict(kosci=[[n_, r_, *[round(float(x), 4) for x in p_]] for n_, r_, p_ in KOSCI])); czas(f'{nazwa}: {len(fu)} trójkątów, teksel {np.mean(me)*1000:.2f} mm')

def lancuch(KOSCI, *w):
    """dopisuje kości: (nazwa, rodzic, punkt); zwraca listę z numerami rodziców"""
    for n, r, p in w: KOSCI.append((n, [k[0] for k in KOSCI].index(r) if r else -1, A(*p)))
def obie(KOSCI, *w):
    for s, l in ((1, 'L'), (-1, 'P')): lancuch(KOSCI, *[(n + l, (r[:-1] + l) if r and r.endswith('*') else r, (p[0] * s, p[1], p[2])) for n, r, p in w])
