"""python wypiecz.py trex|diplodok wyjscie.glb [rozdzielczość]  – od bryły do gotowego modelu ze skórą, kośćmi i teksturami."""
import sys, importlib; from rzezba import *
kto, wyj = sys.argv[1], sys.argv[2]; ROZ = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
M = importlib.import_module(kto); b = M.bryla(); t0 = time.time(); czas = lambda s: print(f'[{time.time()-t0:5.0f} s] {s}', flush=True)
def pam(klucz, licz):              # PAMIEC=folder: wyniki wolnych etapów (siatka, wagi, promienie) zostają między uruchomieniami
    import os, pickle; d = os.environ.get('PAMIEC'); p = d and f'{d}/{kto}_{klucz}.pkl'
    if p and os.path.exists(p): return pickle.load(open(p, 'rb'))
    x = licz()
    if p: pickle.dump(x, open(p, 'wb'), 4)
    return x
TREX = kto == 'trex'; sz = [Szum(i) for i in range(4)]

# ---------- siatka ----------
if TREX: gr = ((-1.0, -0.05, -7.2), (1.0, 5.0, 5.2), 0.018); gg = ((-.6, 3.2, 3.3), (.6, 5.0, 5.15), 0.0085); zg, yg = 3.42, 3.3; ile = (26000, 17000)
else: gr = ((-1.35, -0.05, -15.8), (1.35, 6.5, 11.2), 0.026); gg = ((-.35, 5.3, 9.6), (.35, 6.4, 11.2), 0.0065); zg, yg = 9.8, 5; ile = (32000, 9000)
class Zp:                        # stopy ścięte płasko na ziemi
    def __call__(s, P): return np.maximum(b(P), -P[:, 1])
    grad = Bryla.grad
f = Zp(); 
def etap1():
    V, F, G = siatka(f, *gr); V, F = najwieksza(V, F); czas(f'siatka {len(V)}')
    def wez(V, F, m): u, i = np.unique(F[m], return_inverse=True); return V[u], i.reshape(-1, 3)
    # głowa ma własną, gęstszą siatkę i teksturę; obie części leżą na tej samej bryle i zachodzą na siebie o parę centymetrów
    s0 = V[F].mean(1); Vc, Fc = odchudz(*wez(V, F, ~((s0[:, 2] > zg + .03) & (s0[:, 1] > yg))), ile[0])
    Vg, Fg, _ = siatka(f, *gg); s1 = Vg[Fg].mean(1); Vg, Fg = najwieksza(*wez(Vg, Fg, (s1[:, 2] > zg) & (s1[:, 1] > yg))); Vg, Fg = odchudz(Vg, Fg, ile[1]); czas(f'odchudzone {len(Fc)}+{len(Fg)}')
    Vw, Fw = odchudz(V, F, 60000); Vw = przylgnij(f, Vw, 1)      # cała, jednolita siatka tylko do rozlania wag
    return Vc, Fc, Vg, Fg, Vw, Fw, G
Vc, Fc, Vg, Fg, Vw, Fw, G = pam('siatka', etap1); czas('siatki')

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
W = pam('wagi', lambda: rozmyj(Vw, Fw, W0, R)); W /= W.sum(1, keepdims=True)
for n_, c_, r_, m_ in M.MIEKKIE: w_ = m_ * np.exp(-(((Vw - A(*c_)) / A(*r_)) ** 2).sum(1)); W *= (1 - w_)[:, None]; W[:, NR[n_]] += w_
drzW = cKDTree(Vw); czas('wagi')
def wagi(P): d, i = drzW.query(P, k=5, workers=-1); q = 1 / (d + 1e-4)**2; w = (W[i] * (q / q.sum(1, keepdims=True))[:, :, None]).sum(1); return w / w.sum(1, keepdims=True)

# ---------- kolor, łuski ----------
minus_paszcza = [o[1] for o in b.op if o[0] == '-' and isinstance(o[1], Tuba) and o[1].C[:, 0].std() < 1e-6]
jez = [o[1] for o in b.op if o[3] == 'jezyk'] if TREX else [b.op[-2][1]]
def lerp(a, c, u): return a + (np.asarray(c) - a) * u[:, None]
def kom(P, r, nr, wyd=None):
    """łuski: poduszka 0..1 z rowkiem na brzegu i losowa liczba komórki; r – średnia wielkość w metrach"""
    Q = P + sz[3].fbm(P, .22, 2)[:, None] * .012; L, i = luski(Q if wyd is None else Q * wyd, r, nr); return gl(0, .62, L), i
def skora(P, N, gl_):
    """kolor (liniowy), wysokość [m], szorstkość, „mokre” (wnętrze paszczy, nozdrza, brzeg oka)"""
    n1, n2, n3, n4 = sz[0].fbm(P, .42, 5), sz[1].fbm(P, 1.7, 4), sz[2].fbm(P, .16, 4), sz[3].fbm(P, .055, 3); gora = N[:, 1]; j, mx = b.TL.rzut(P); C = mx(b.TL.C); R = mx(b.TL.R)
    dy = (P[:, 1] - C[:, 1]) / np.where(P[:, 1] > C[:, 1], R[:, 1], R[:, 2]); s = C[:, 2]; ax = np.abs(P[:, 0]); q = P - M.GL; J = A(1, 1, 1); y = P[:, 1]
    pt = lambda p: np.linalg.norm(np.stack([ax, y, P[:, 2]], 1) - p, axis=1); oko = pt(M.OKO); lp = lambda K, c, w: lerp(K, c, np.clip(w, 0, 1)); g3 = gl(0, 1, gora) 
    if TREX:
        # ciemny grzbiet, rdzawe boki, kremowy spód; nieregularne pręgi i plamy jak u drapieżnika z lasu
        poz = dy + n1 * .42 + n2 * .22; K = lp(np.tile(A(.30, .155, .062), (len(P), 1)), A(.070, .040, .024), gl(.0, .80, poz)); K = lp(K, A(.40, .31, .195), gl(-.22, -.92, dy + n1 * .25) * .92); K = lp(K, A(.30, .15, .055), gl(.1, .5, n2) * gl(.5, -.1, poz) * .55)
        faz = s * 5.6 + n2 * 3.6 + n1 * 2.0 + np.sign(P[:, 0]) * .5 * n3 + (dy - .3) * 1.1; pr = np.sin(faz) + n1 * .9 + n3 * .35; pas = gl(.24, .66, pr) * gl(-.65, .1, dy + n1 * .5) * gl(4.1, 3.4, s) * (.72 + .5 * n2); K = lp(K, A(.020, .013, .011), pas * .92)
        obw = gl(.02, .28, pr) * (1 - gl(.30, .5, pr)) * gl(-.3, .3, dy) * gl(4.1, 3.4, s); K = lp(K, A(.42, .23, .085), obw * .55)                 # jaśniejsza obwódka pręg
        glw = gl(-.15, .3, q[:, 2]) * (y > 3.3); K = lp(K, A(.115, .068, .040), glw * .72); K = lp(K, A(.036, .026, .021), glw * gl(-.1, .5, n1 + n3 * .4) * .55); K = lp(K, A(.26, .066, .028), glw * gl(.17, .33, q[:, 1] + n3 * .05) * gl(.2, .55, q[:, 2]) * gl(1.40, .95, q[:, 2]) * .46)      # czerwony grzebień nad nosem i oczami
        K = lp(K, A(.030, .020, .016), gl(.20, .08, oko + n3 * .03) * .92); K = lp(K, A(.27, .19, .11), glw * gl(-.05, -.16, q[:, 1] + n3 * .04) * gl(-.45, -.2, N[:, 1]) * .6)
        if gl_:       # blizny po walkach na pysku
            for (c, d, dl) in (((.21, .10, .98), (0, .75, .66), .17), ((.20, .02, .90), (0, .8, .6), .13), ((.22, .16, .80), (0, .9, .43), .10), ((-.21, .05, 1.05), (0, .5, -.86), .16)):
                v = q - A(*c); d = A(*d); t = v @ d; od = np.linalg.norm(v[:, 1:] - np.outer(t, d)[:, 1:], axis=1); w = gl(.008, .001, od + np.abs(n4) * .006) * gl(-.25, .15, n3 + n4 * .5) * (np.abs(t) < dl) * (np.sign(P[:, 0]) == np.sign(c[0])); K = lp(K, A(.26, .165, .12), w * .55)
        K = lp(K, A(.030, .024, .020), gl(1.5, .25, y + n1 * .4) * .72); K = lp(K, A(.10, .072, .046), gl(.22, .02, y) * .55 * gl(-.3, .3, n3))      # ciemne nogi, przyschnięte błoto na palcach
        if not gl_: K = lp(K, A(.10, .072, .046), gl(.5, .1, y + n1 * .3) * .35)
    else:
        poz = dy + n1 * .38 + n2 * .22; K = lp(np.tile(A(.205, .175, .118), (len(P), 1)), A(.048, .072, .066), gl(-.12, .66, poz)); K = lp(K, A(.42, .355, .25), gl(-.2, -.92, dy + n1 * .25) * .92); K = lp(K, A(.25, .135, .06), gl(.05, .5, n2 + n3 * .2) * gl(.45, -.1, poz) * .42)
        # miękkie, ciemniejsze siodła na grzbiecie i drobne cętki na bokach – bez ostrych granic
        s1 = np.sin(s * 2.35 + n1 * 2.6 + n2 * 1.1); K = lp(K, A(.036, .052, .048), gl(.05, .85, s1 + n3 * .22) * gl(-.25, .55, dy + n1 * .5) * .62); K = lp(K, A(.33, .275, .175), gl(.1, .8, -s1 + n2 * .5) * gl(-.45, .05, dy) * gl(.75, .25, dy) * .42)
        plL, plI = luski(P + sz[0].fbm(P, .5, 3)[:, None] * .10, .15 if not gl_ else .05, 5); K = lp(K, A(.40, .335, .22), gl(.52, .72, plL + n3 * .12) * gl(.55, .7, plI) * gl(-.35, .1, dy + n1 * .3) * .34)
        K = lp(K, A(.050, .046, .038), gl(1.7, .2, y + n1 * .5) * .62); K = lp(K, A(.15, .11, .072), gl(.75, .05, y + n1 * .5) * .55); K = lp(K, A(.034, .030, .026), gl(.13, .05, oko + n3 * .02) * .9); K = lp(K, A(.30, .20, .12), gl(.0, .4, q[:, 2]) * (y > 5) * gl(.02, -.14, q[:, 1]) * .5)
    K = K * np.exp(n3 * .30 + n4 * .22 + n1 * .16)[:, None]
    # drobna skóra: kamyczkowate łuski różnej wielkości, rzadkie duże guzki, ostre zmarszczki między fałdami
    sk = (.0115 if TREX else .010) if gl_ else (.0165 if TREX else .026); sk = sk * (1 + .35 * n2) * np.where(y < .5, .85, 1.0)
    if TREX and gl_: sk = sk * (1 + 1.1 * gl(.12, .30, q[:, 1]) * gl(.3, .6, q[:, 2]))           # na nosie grubsze płytki
    L1, i1 = kom(P, sk, 3); h = L1 * sk * .20; L2, i2 = kom(P + .37, sk * 3.3, 9); guz = gl(.66, .74, i2) * gl(.15, .8, L2) * gl(-.3, .4, dy + n1 * .6 if not gl_ else n1 + .2); h += guz * sk * .55
    K *= (.70 + .36 * L1 + (i1 - .5) * .26)[:, None]; K = lp(K, K * 1.6 + .008, guz * .55); szo = np.full(len(P), .60) + n3 * .09 - L1 * .07 - guz * .05
    zm1, zm2 = np.abs(sz[1].fbm(P * A(1, 1.6, 1) + 3, .115 if TREX else .16, 3)), np.abs(sz[2].fbm(P * A(1, 1.3, 1) + 8, .045, 2)); w1 = gl(.10, 0, zm1); w2 = gl(.11, 0, zm2) * gl(-.1, .35, n1 + .15); gr = .35 if gl_ else 1.0
    h -= (w1 * .0052 + w2 * .0022) * gr * (1 if TREX else 1.05); K *= (1 - (.42 * w1 + .22 * w2) * gr * (1 if TREX else .62))[:, None]; szo += .10 * w1 * gr
    if b.fal is not None and not gl_: f0 = b.fal(P); K *= (1 - (.45 if TREX else .30) * gl(-.001, -.011, f0))[:, None]; K = lp(K, K * 1.25, gl(.002, .007, f0) * .5)          # brud w bruzdach, przetarte grzbiety
    # paszcza
    pm = np.min([np.abs(o(P)) for o in minus_paszcza], 0); pa = gl(.02, .006, pm) * gl_; jz = np.min([o(P) for o in jez], 0); jm = gl(.02, .008, jz) * gl_; pa = np.maximum(pa, jm)
    KP = np.tile(A(.33, .075, .065), (len(P), 1)) * np.exp(n3 * .5 + n4 * .4)[:, None]; KP = lp(KP, A(.40, .125, .105), jm * .85); KP = lp(KP, A(.045, .010, .010), gl(.62 if TREX else .3, .2, q[:, 2])); KP = lp(KP, A(.12, .03, .035), gl(.1, .5, n1) * .5); K = lerp(K, KP, pa)
    h = h * (1 - pa) + pa * (.0010 * np.sin(P[:, 2] * 110 + n3 * 6) * (1 - jm) + np.abs(n4) * .003 + jm * (i1 - .5) * .0012); szo = szo * (1 - pa) + (.24 + .1 * n4) * pa
    war = gl(.05, .018, pm) * (1 - pa) * gl_; K = lp(K, A(.075, .030, .026) if TREX else A(.13, .075, .06), war * .85); szo -= war * .2
    br = gl(.095 if TREX else .062, .07 if TREX else .045, oko) * gl_; szo -= br * .28; moc = np.clip(pa + war * .35 + br * .3, 0, 1)
    return np.clip(K, .004, 1), h, np.clip(szo, .14, .95), moc

def wypiek(v, fx, nazwa, rozdz, gl_):
    def promienie():
        vg = przylgnij(f, v, 2); vm, fu, uv = rozwin(vg, fx, 1, rozdz); vv = vg[vm]; nn, ww = f.grad(vv), wagi(vv)
        P, N, T, B, ma = raster(uv, fu, vv, nn, rozdz); czas(nazwa + ' raster'); p, n, t, bt = [x[ma].astype(float) for x in (P, N, T, B)]; n = norm(n)
        p2 = p - n * np.clip(f(p), -.03, .03)[:, None]
        ns = np.zeros_like(n); ao = np.zeros(len(p))
        for a in range(0, len(p), 700000): q = slice(a, a + 700000); ns[q] = f.grad(p2[q], .005)
        czas(nazwa + ' normalne'); sk = 1.0 if TREX else 1.5
        for r, w in ((.04, .35), (.12, .3), (.3, .25), (.7, .2)):
            r *= sk if not gl_ else (.8 if TREX else .3); ao += w * np.clip(z_siatki(G, p2 + ns * r) / r, 0, 1) if r > .07 else w * np.clip(f(p2 + ns * r) / r, 0, 1)
        return vv, fu, uv, nn, ww, P, ma, p2, n, t, bt, ns, ao
    vv, fu, uv, nn, ww, P, ma, p2, n, t, bt, ns, ao = pam(f'{nazwa}{rozdz}', promienie); p = p2
    K = np.zeros((len(p), 3)); h = np.zeros(len(p)); sz_ = np.zeros(len(p)); mk = np.zeros(len(p))
    for a in range(0, len(p), 700000): q = slice(a, a + 700000); K[q], h[q], sz_[q], mk[q] = skora(p2[q], ns[q], gl_)
    czas(nazwa + ' kolor'); ao = np.clip(ao * 1.08, 0, 1); K *= (.72 + .28 * ao)[:, None]
    Hh = np.zeros((rozdz, rozdz)); Hh[ma] = h; Hh = rozlej(Hh, ma); kr = np.zeros((rozdz, rozdz, 2)); D = [np.linalg.norm(np.where(np.linalg.norm(np.diff(P, axis=x, append=0), axis=2, keepdims=True) < .03, np.diff(P, axis=x, append=0), 0), axis=2)[ma] for x in (1, 0)]; me = [np.median(x[x > 0]) for x in D]; tm = float(np.mean(me))
    gx, gy = [(np.roll(Hh, -1, a) - np.roll(Hh, 1, a)) / (2 * float(e)) for a, e in ((1, me[0]), (0, me[1]))]; gx, gy = gx[ma], gy[ma]; print('  teksel', round(tm * 1000, 2), 'mm')
    m = norm(ns - (gx[:, None] * t + gy[:, None] * bt) * 1.0); nt = norm(np.stack([(m * t).sum(1), (m * bt).sum(1), np.maximum(.05, (m * n).sum(1))], 1))
    kol = np.zeros((rozdz, rozdz, 3)); nor = np.zeros((rozdz, rozdz, 3)); kol[ma] = K ** (1 / 2.2); nor[ma] = nt * .5 + .5; kol, nor = rozlej(kol, ma), rozlej(nor, ma)
    orm = np.zeros((rozdz, rozdz, 3)); orm[ma] = np.stack([ao, sz_, mk], 1); orm = rozlej(orm, ma); orm = orm.reshape(rozdz // 2, 2, rozdz // 2, 2, 3).mean((1, 3)); b8 = lambda x: (np.clip(x, 0, 1) * 255).round().astype(np.uint8); return vv, fu, nn, uv, ww, b8(kol), b8(nor), b8(orm), tm

g = Glb(); tw = M.twarde(); TM = {}; ROZ_ = dict(cialo=ROZ, glowa=ROZ if TREX else ROZ // 2)      # TM: ile metrów skóry mieści się w całej teksturze
def dodaj(nazwa, w):
    V_, F_, N_, uv, ww, kol, nor, orm, tm = w; k, wa = cztery(ww); a, c, o = g.obraz(kol, 'WEBP', 91), g.obraz(nor, 'JPEG', 90), g.obraz(orm, 'JPEG', 88); TM[nazwa] = tm * ROZ_[nazwa]
    m = g.material(name=nazwa, pbrMetallicRoughness=dict(baseColorTexture=dict(index=a), metallicFactor=0, roughnessFactor=1, metallicRoughnessTexture=dict(index=o)), normalTexture=dict(index=c), occlusionTexture=dict(index=o)); g.siatka(nazwa, V_, F_, m, N_, uv, None, k, wa); czas(f'{nazwa}: {len(F_)} trójkątów')
dodaj('cialo', wypiek(Vc, Fc, 'cialo', ROZ, False)); dodaj('glowa', wypiek(Vg, Fg, 'glowa', ROZ if TREX else ROZ // 2, True))
m = g.material(name='twarde', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.35)); k = np.zeros((len(tw[0]), 4), int); k[:, 0] = tw[4]; wa = np.zeros((len(tw[0]), 4)); wa[:, 0] = 1; g.siatka('twarde', tw[0], tw[1], m, tw[2], None, tw[3], k, wa)
g.zapisz(wyj, dict(kosci=[[k, [round(float(x), 4) for x in p]] for k, p in M.KOSCI], oko=[float(x) for x in M.OKO], rozwarcie=M.KAT, skala=TM)); czas('koniec')
