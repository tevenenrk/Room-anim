"""python wypiecz.py trex|diplodok wyjscie.glb [rozdzielczość]  – od bryły do gotowego modelu ze skórą, kośćmi i teksturami."""
import sys, importlib; from rzezba import *
kto, wyj = sys.argv[1], sys.argv[2]; ROZ = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
M = importlib.import_module(kto); b = M.bryla(); t0 = time.time(); czas = lambda s: print(f'[{time.time()-t0:5.0f} s] {s}', flush=True)
TREX = kto == 'trex'; sz = [Szum(i) for i in range(4)]

# ---------- siatka ----------
if TREX: gr = ((-1.0, -0.05, -7.2), (1.0, 5.0, 5.2), 0.018); gg = ((-.6, 3.2, 3.3), (.6, 5.0, 5.15), 0.0085); zg, yg = 3.42, 3.3; ile = (26000, 17000)
else: gr = ((-1.35, -0.05, -15.8), (1.35, 6.5, 11.2), 0.026); gg = ((-.35, 5.3, 9.6), (.35, 6.4, 11.2), 0.0065); zg, yg = 9.8, 5; ile = (32000, 9000)
class Zp:                        # stopy ścięte płasko na ziemi
    def __call__(s, P): return np.maximum(b(P), -P[:, 1])
    grad = Bryla.grad
f = Zp(); V, F, G = siatka(f, *gr); V, F = najwieksza(V, F); czas(f'siatka {len(V)}')
def wez(V, F, m): u, i = np.unique(F[m], return_inverse=True); return V[u], i.reshape(-1, 3)
# głowa ma własną, gęstszą siatkę i teksturę; obie części leżą na tej samej bryle i zachodzą na siebie o parę centymetrów
s0 = V[F].mean(1); Vc, Fc = odchudz(*wez(V, F, ~((s0[:, 2] > zg + .03) & (s0[:, 1] > yg))), ile[0])
Vg, Fg, _ = siatka(f, *gg); s1 = Vg[Fg].mean(1); Vg, Fg = najwieksza(*wez(Vg, Fg, (s1[:, 2] > zg) & (s1[:, 1] > yg))); Vg, Fg = odchudz(Vg, Fg, ile[1]); czas(f'odchudzone {len(Fc)}+{len(Fg)}')
Vw, Fw = odchudz(V, F, 60000); Vw = przylgnij(f, Vw, 1)      # cała, jednolita siatka tylko do rozlania wag

# ---------- wagi kości ----------
NR, KO = M.NR, np.array([p for _, p in M.KOSCI]); d, kt, et = b(Vw, True); W0 = np.zeros((len(Vw), len(NR))); R = np.full(len(Vw), 50.0)
osie = [k for k, _ in M.KOSCI if k in ('miednica', 'ledzwie', 'klatka', 'barki', 'glowa') or k[:4] in ('szyj', 'ogon')]; zo = np.array([KO[NR[k]][2] for k in osie])
def os_z(P):                     # numer kości kręgosłupa: rzut na krzywą tułowia
    TL = b.TL; j, mx = TL.rzut(P); z = mx(TL.C)[:, 2]; w = np.full(len(P), NR['miednica'])
    for k, zz in zip(osie, zo):
        if zz > 0.01: w = np.where(z >= zz, NR[k], w)
    for k, zz in sorted(zip(osie, zo), key=lambda q: -q[1]):
        if zz < -0.01: w = np.where(z <= zz, NR[k], w)
    return w
for i, e in enumerate(et):
    m = np.nonzero(kt == i)[0]
    if not len(m) or e is None: continue
    if e == 'tulow': W0[m, os_z(Vw[m])] = 1; R[m] = 0.2 if TREX else 0.3
    else:
        n = NR.get(e, NR.get(e[:-1])); W0[m, n] = 1; R[m] = 0.05 if e in ('glowa', 'zuchwa', 'jezyk') else 0.07 if 'palce' in e else 0.1 if 'stopa' in e or 'dlon' in e else 0.13 if TREX else 0.2
        if 'palce' in e and TREX: q = Vw[m]; cz_ = KO[NR['czubki' + e[-1]]]; k = q[:, 2] > cz_[2]; W0[m[k]] = 0; W0[m[k], NR['czubki' + e[-1]]] = 1
if TREX: m = (kt >= 0) & np.array([et[k] == 'tulow' for k in kt]) & (Vw[:, 2] > 3.62); W0[m] = 0; W0[m, NR['glowa']] = 1
W = rozmyj(Vw, Fw, W0, R); W /= W.sum(1, keepdims=True); drzW = cKDTree(Vw); czas('wagi')
def wagi(P): d, i = drzW.query(P, k=5, workers=-1); q = 1 / (d + 1e-4)**2; w = (W[i] * (q / q.sum(1, keepdims=True))[:, :, None]).sum(1); return w / w.sum(1, keepdims=True)

# ---------- kolor, łuski ----------
minus_paszcza = [o[1] for o in b.op if o[0] == '-' and isinstance(o[1], Tuba) and o[1].C[:, 0].std() < 1e-6]
jez = [o[1] for o in b.op if o[3] == 'jezyk'] if TREX else [b.op[-2][1]]
def lerp(a, c, u): return a + (np.asarray(c) - a) * u[:, None]
def skora(P, N, gl_):
    n1, n2, n3 = sz[0].fbm(P, 9.0 if TREX else 14, 4), sz[1].fbm(P, 2.4, 4), sz[2].fbm(P, 0.5, 3); gora = N[:, 1]; j, mx = b.TL.rzut(P); C = mx(b.TL.C); dy = (P[:, 1] - C[:, 1]) / np.where(P[:, 1] > C[:, 1], mx(b.TL.R)[:, 1], mx(b.TL.R)[:, 2]); s = C[:, 2]
    pas = np.minimum(9, 0)
    if TREX:
        gor = gl(-.35, .65, dy + n2 * .35); K = lerp(np.tile(A(.44, .37, .26), (len(P), 1)), A(.215, .165, .105), gor); K = lerp(K, A(.60, .53, .41), gl(-.35, -.95, dy + n2 * .2) * gl(3.3, 2.6, s) * .8)
        pr = np.sin(s * 5.2 + n1 * 5 + np.abs(P[:, 0]) * 1.5 + n2 * 1.6); K = lerp(K, A(.085, .062, .042), gl(.25, .8, pr) * gl(-.2, .45, dy) * .8 * gl(4.0, 3.2, s))
        K = lerp(K, A(.36, .19, .09), gl(.05, .55, n2 + n1 * .5) * .35)
        q = P - M.GL; glw = gl(-.15, .25, q[:, 2]) * (q[:, 1] > -.9); K = lerp(K, A(.27, .185, .11), glw * .6); K = lerp(K, A(.40, .15, .07), glw * gl(.17, .28, q[:, 1]) * gl(.35, .6, q[:, 2]) * .65)      # rudawy grzbiet nosa
        oko = np.linalg.norm((np.abs(P) * A(1, 0, 0) + P * A(0, 1, 1)) - M.OKO, axis=1); K = lerp(K, A(.06, .042, .032), gl(.17, .07, oko) * .85)
        nogi = gl(1.5, .3, P[:, 1]); K = lerp(K, A(.16, .125, .09), nogi * .75)
    else:
        gor = gl(-.3, .6, dy + n2 * .4); K = lerp(np.tile(A(.47, .45, .38), (len(P), 1)), A(.235, .255, .235), gor); K = lerp(K, A(.62, .57, .46), gl(-.3, -.95, dy + n2 * .2) * .7)
        pr = np.sin(s * 3.1 + n1 * 6 + n2 * 1.5); K = lerp(K, A(.12, .145, .14), gl(.3, .85, pr) * gl(-.1, .5, dy) * .7); K = lerp(K, A(.42, .34, .2), gl(.1, .6, n2 + n1 * .4) * .35)
        nogi = gl(1.6, .2, P[:, 1]); K = lerp(K, A(.27, .235, .18), nogi * .7); q = P - M.GL; oko = np.linalg.norm((np.abs(P) * A(1, 0, 0) + P * A(0, 1, 1)) - M.OKO, axis=1); K = lerp(K, A(.09, .085, .07), gl(.11, .045, oko) * .8)
    K = K * (A(.74, .70, .66) if TREX else A(.70, .66, .58)) * (1 + n3 * .22 + n2 * .16)[:, None]
    # łuski: drobne na głowie i stopach, większe na tułowiu; fałdy w poprzek szyi, ogona i przy stawach
    if TREX: roz = np.where(gl_, .021, .042) * np.where(P[:, 1] < .5, .7, 1)
    else: roz = np.where(gl_, .02, .06) * np.where(P[:, 1] < .5, .7, 1)
    Lu, idk = luski(P + sz[3].fbm(P, .3, 2)[:, None] * .01, roz); h = gl(0, .55, Lu) * roz * .16
    duz, id2 = luski(P * 1.0, roz * 3.4, 9); kr = (id2 > .72); h += np.where(kr, gl(.1, .7, duz) * roz * .35, 0); K *= (0.60 + .5 * gl(0, .4, Lu) + (idk - .5) * .24)[:, None]; K = lerp(K, K.mean(1, keepdims=True) * A(1.25, 1.12, .9), np.where(kr, gl(.2, .7, duz) * .35, 0.0))
    fal = np.sin((s + sz[0].fbm(P, .9, 3) * .16 + np.abs(P[:, 0]) * .12) * (44 if TREX else 30) + n2 * 6); mf = gl(-.2, .6, sz[1].fbm(P + 3, 1.3, 2) + .25) * np.where(gl_, .25, 1.0); h += (np.abs(fal) ** .6) * (.0085 if TREX else .012) * mf; K *= (1 - .3 * mf * gl(.45, 0, np.abs(fal)))[:, None]
    zm = sz[2].fbm(P * A(1, 2.2, 1), .22, 3); h += np.abs(zm) * (.012 if TREX else .018); K *= (1 - .25 * gl(.12, 0, np.abs(zm)))[:, None]
    sz_ = np.full(len(P), .72) + n3 * .1
    # wnętrze paszczy
    pm = np.min([np.abs(o(P)) for o in minus_paszcza], 0); pa = gl(.02, .006, pm) * gl_; jz = np.min([o(P) for o in jez], 0); jm = gl(.02, .008, jz) * gl_; pa = np.maximum(pa, jm)
    m = pa > .01; KP = np.tile(A(.42, .13, .115), (len(P), 1)) * (1 + n3 * .3)[:, None]; KP = lerp(KP, A(.50, .20, .18), jm * .8); KP = lerp(KP, A(.10, .03, .03), gl(.55 if TREX else .3, .2, (P - M.GL)[:, 2])); K = lerp(K, KP, pa); h = h * (1 - pa) + pa * (.002 * np.sin((P[:, 2]) * 170) * (1 - jm) + np.abs(n3) * .004); sz_ = sz_ * (1 - pa) + .3 * pa
    if TREX: war = gl(.045, .02, pm) * (1 - pa) * gl_; K = lerp(K, A(.17, .085, .065), war * .8)
    return np.clip(K, .01, 1), h, np.clip(sz_, .1, 1)

def wypiek(v, fx, nazwa, rozdz, gl_):
    v = przylgnij(f, v, 2); vm, fu, uv = rozwin(v, fx, 1, rozdz); vv = v[vm]; nn, ww = f.grad(vv), wagi(vv)
    P, N, T, B, ma = raster(uv, fu, vv, nn, rozdz); czas(nazwa + ' raster'); p, n, t, bt = [x[ma].astype(float) for x in (P, N, T, B)]; n = norm(n)
    p2 = p - n * np.clip(f(p), -.03, .03)[:, None]
    ns = np.zeros_like(n); ao = np.zeros(len(p))
    for a in range(0, len(p), 700000): q = slice(a, a + 700000); ns[q] = f.grad(p2[q], .005)
    czas(nazwa + ' normalne'); sk = 1.0 if TREX else 1.5
    for r, w in ((.04, .35), (.12, .3), (.3, .25), (.7, .2)):
        r *= sk if not gl_ else (.8 if TREX else .3); ao += w * np.clip(z_siatki(G, p2 + ns * r) / r, 0, 1) if r > .07 else w * np.clip(f(p2 + ns * r) / r, 0, 1)
    K = np.zeros((len(p), 3)); h = np.zeros(len(p)); sz_ = np.zeros(len(p))
    for a in range(0, len(p), 700000): q = slice(a, a + 700000); K[q], h[q], sz_[q] = skora(p2[q], ns[q], np.full(len(p2[q]), gl_))
    czas(nazwa + ' kolor'); ao = np.clip(ao * 1.08, 0, 1); K *= (.32 + .68 * ao)[:, None]
    Hh = np.zeros((rozdz, rozdz)); Hh[ma] = h; Hh = rozlej(Hh, ma); kr = np.zeros((rozdz, rozdz, 2)); D = [np.linalg.norm(np.where(np.linalg.norm(np.diff(P, axis=x, append=0), axis=2, keepdims=True) < .03, np.diff(P, axis=x, append=0), 0), axis=2)[ma] for x in (1, 0)]; me = [np.median(x[x > 0]) for x in D]; tm = float(np.mean(me))
    gx, gy = [(np.roll(Hh, -1, a) - np.roll(Hh, 1, a)) / (2 * float(e)) for a, e in ((1, me[0]), (0, me[1]))]; gx, gy = gx[ma], gy[ma]; print('  teksel', round(tm * 1000, 2), 'mm')
    m = norm(ns - (gx[:, None] * t + gy[:, None] * bt) * 1.0); nt = norm(np.stack([(m * t).sum(1), (m * bt).sum(1), np.maximum(.05, (m * n).sum(1))], 1))
    kol = np.zeros((rozdz, rozdz, 3)); nor = np.zeros((rozdz, rozdz, 3)); kol[ma] = K ** (1 / 2.2); nor[ma] = nt * .5 + .5; kol, nor = rozlej(kol, ma), rozlej(nor, ma)
    sr = np.zeros((rozdz, rozdz)); sr[ma] = sz_; nor = (nor * 255).round().astype(np.uint8); kol = (np.clip(kol, 0, 1) * 255).round().astype(np.uint8); print('  połysk w paszczy:', (sz_ < .5).mean().round(3)); return vv, fu, nn, uv, ww, kol, nor

g = Glb(); tw = M.twarde()
def dodaj(nazwa, w):
    V_, F_, N_, uv, ww, kol, nor = w; k, wa = cztery(ww); a, c = g.obraz(kol, 'WEBP', 90), g.obraz(nor, 'WEBP', 92)
    m = g.material(name=nazwa, pbrMetallicRoughness=dict(baseColorTexture=dict(index=a), metallicFactor=0, roughnessFactor=.75), normalTexture=dict(index=c)); g.siatka(nazwa, V_, F_, m, N_, uv, None, k, wa); czas(f'{nazwa}: {len(F_)} trójkątów')
dodaj('cialo', wypiek(Vc, Fc, 'cialo', ROZ, False)); dodaj('glowa', wypiek(Vg, Fg, 'glowa', ROZ if TREX else ROZ // 2, True))
m = g.material(name='twarde', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.35)); k = np.zeros((len(tw[0]), 4), int); k[:, 0] = tw[4]; wa = np.zeros((len(tw[0]), 4)); wa[:, 0] = 1; g.siatka('twarde', tw[0], tw[1], m, tw[2], None, tw[3], k, wa)
g.zapisz(wyj, dict(kosci=[[k, [round(float(x), 4) for x in p]] for k, p in M.KOSCI], oko=[float(x) for x in M.OKO], rozwarcie=M.KAT)); czas('koniec')
