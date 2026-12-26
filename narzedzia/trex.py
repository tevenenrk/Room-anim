"""Tyranozaur: 12,3 m długości, biodra 3,2 m nad ziemią. Bryła, kości, zęby."""
from rzezba import *
from rzezba import _SZ

GL = A(0, 4.32, 3.50)            # staw głowy
ZW = A(0, -0.17, 0.10)           # zawias żuchwy względem GL
KAT = 24                         # rozwarcie paszczy w pozie spoczynkowej (stopnie)
def H(x, y, z): return GL + A(x, y, z)
def J(x, y, z):                  # punkt żuchwy (podany dla zamkniętej paszczy) w pozie spoczynkowej
    return GL + ZW + obr(KAT) @ (A(x, y, z) - ZW)

NOGA = dict(biodro=A(0.36, 3.12, 0.02), kolano=A(0.56, 2.12, 0.78), kostka=A(0.50, 1.02, -0.12), palce=A(0.50, 0.24, 0.26))
REKA = dict(bark=A(0.50, 2.92, 2.18), lokiec=A(0.60, 2.52, 1.98), dlon=A(0.55, 2.36, 2.30))
LU = lambda v, sd: v * A(sd, 1, 1)

KOSCI = [('miednica', (0, 3.25, 0)), ('ledzwie', (0, 3.28, 0.75)), ('klatka', (0, 3.25, 1.5)), ('szyja1', (0, 3.42, 2.25)), ('szyja2', (0, 3.68, 2.66)), ('szyja3', (0, 3.98, 2.98)), ('szyja4', (0, 4.2, 3.24)), ('glowa', tuple(GL)), ('zuchwa', tuple(GL + ZW)), ('jezyk', tuple(J(0, -0.27, 0.45)))]
OGON = [(0, 3.27, -0.75 - 0.62 * k) for k in range(10)]
KOSCI += [(f'ogon{k+1}', p) for k, p in enumerate(OGON)]
for sd, l in ((1, 'L'), (-1, 'P')):
    KOSCI += [('udo' + l, tuple(LU(NOGA['biodro'], sd))), ('lydka' + l, tuple(LU(NOGA['kolano'], sd))), ('stopa' + l, tuple(LU(NOGA['kostka'], sd))), ('palce' + l, tuple(LU(NOGA['palce'], sd))), ('czubki' + l, tuple(LU(NOGA['palce'], sd) + A(0, -0.12, 0.38)))]
for sd, l in ((1, 'L'), (-1, 'P')):
    KOSCI += [('ramie' + l, tuple(LU(REKA['bark'], sd))), ('przedramie' + l, tuple(LU(REKA['lokiec'], sd))), ('dlon' + l, tuple(LU(REKA['dlon'], sd)))]
OKO = H(0.262, 0.112, 0.60)
for sd, l in ((1, 'L'), (-1, 'P')): KOSCI += [('powieka' + l, tuple(LU(OKO, sd)))]
MIEKKIE = [('podgardle', (0, 3.74, 3.20), (.30, .30, .34), .8), ('brzuch', (0, 2.42, 1.15), (.62, .50, .95), .75)]      # kości miękkich części: środek, zasięg, siła
KOSCI += [(n, c) for n, c, *_ in MIEKKIE]
NR = {k: i for i, (k, _) in enumerate(KOSCI)}

# palce stóp: kierunek w bok, długość, promień
PALCE = [(-27, 0.66, 0.13), (2, 0.82, 0.14), (31, 0.64, 0.125)]
def palec(sd, kat, dl, r, b=None):
    m = LU(NOGA['palce'], sd); k = np.radians(kat) * sd; d = A(np.sin(k), 0, np.cos(k)); q = lambda t, y: m + d * t + A(0, y - m[1], 0)
    return [q(-0.05, 0.2), q(0.12, 0.17), q(dl * 0.45, 0.125), q(dl * 0.62, 0.135), q(dl * 0.85, 0.085), q(dl, 0.07)], d

def bryla():
    b = Bryla()
    # tułów z ogonem i szyją
    TL = b.plus(Tuba([[0, 3.42, -7.0, .02, .02, .02], [0, 3.36, -6.1, .055, .07, .07], [0, 3.30, -5.0, .11, .14, .15], [0, 3.27, -3.8, .19, .25, .27], [0, 3.27, -2.6, .31, .38, .42], [0, 3.29, -1.5, .43, .50, .56], [0, 3.32, -0.6, .47, .56, .66], [0, 3.32, 0.2, .50, .58, .74], [0, 3.24, 0.95, .64, .62, .98], [0, 3.18, 1.6, .71, .66, 1.05], [0, 3.26, 2.12, .62, .62, .88], [0, 3.48, 2.52, .46, .53, .64], [0, 3.82, 2.84, .36, .43, .48], [0, 4.12, 3.12, .315, .37, .40], [0, 4.30, 3.44, .27, .33, .34], [0, 4.33, 3.66, .22, .25, .27]], e=2.15, n=420), 0.1, 'tulow'); b.TL = TL
    # grzbiet: wyrostki kręgów pod skórą, mięśnie karku, brzuch, mostek, mięsień ogonowo-udowy
    b.plus(Tuba([[0, 3.42, -4.4, .02, .02, .02], [0, 3.62, -2.6, .05, .06, .06], [0, 3.86, -0.8, .07, .08, .1], [0, 3.93, 0.3, .08, .07, .1], [0, 3.88, 1.4, .08, .07, .1], [0, 3.93, 2.1, .08, .07, .1], [0, 4.05, 2.6, .04, .04, .04]]), 0.22, 'tulow')
    b.para(lambda s: Tuba([[s*.22, 3.55, 1.7, .10, .10, .10], [s*.18, 3.90, 2.45, .15, .15, .18], [s*.15, 4.20, 2.95, .14, .13, .17], [s*.16, 4.38, 3.35, .12, .1, .12], [s*.17, 4.44, 3.72, .09, .08, .1]]), 0.12, None)
    b.para(lambda s: Tuba([[s*.2, 3.02, 2.45, .16, .2, .2], [s*.17, 3.45, 2.92, .13, .16, .16], [s*.16, 3.88, 3.3, .11, .13, .13], [s*.2, 4.12, 3.62, .09, .1, .1]]), 0.12, None)
    b.plus(Elips((0, 2.52, 1.25), (.50, .46, .95)), 0.3, 'tulow')
    b.plus(Tuba([[0, 2.62, 0.35, .16, .1, .16], [0, 2.4, 0.0, .11, .1, .12], [0, 2.52, -.35, .1, .1, .1]]), 0.25, None)      # kość łonowa
    # mięśnie szyi, karku, grzbietu i ogona
    for s in (1, -1):
        b.miesien(TL, 8.6, 14.2, 38, 52, .15, .028, .06, s); b.miesien(TL, 9.2, 14.6, 4, 16, .13, .03, .05, s); b.miesien(TL, 9.6, 14.2, -30, -36, .13, .028, .05, s); b.miesien(TL, 10.2, 13.8, -68, -70, .09, .02, .05, s)
        b.miesien(TL, 7.2, 1.6, 48, 50, .15, .02, .07, s); b.miesien(TL, 6.6, 1.8, -8, -4, .17, .025, .07, s); b.miesien(TL, 6.4, 2.2, -50, -44, .14, .018, .07, s); b.miesien(TL, 9.9, 7.4, 30, 55, .2, .03, .09, s)
    b.para(lambda s: Tuba([[s*.26, 2.98, .0, .22, .3, .3], [s*.25, 3.02, -.9, .22, .30, .30], [s*.18, 3.08, -2.0, .16, .22, .22], [s*.1, 3.14, -3.2, .08, .1, .1]]), 0.16, None)
    # żebra lekko widoczne
    for k in range(6):
        z = 1.0 + k * 0.2; b.para(lambda s, z=z, k=k: Tuba([[s*.40, 3.60, z + .1, .02, .03, .03], [s*.645, 3.2, z, .03, .045, .045], [s*.60, 2.78, z - .1, .025, .04, .04], [s*.42, 2.45, z - .14, .02, .02, .02]], os_boku=(0, 0, 1)), 0.13, None) if False else None
    # nogi
    def noga(s):
        g = {k: LU(v, s) for k, v in NOGA.items()}; bi, ko, ks, pa = g['biodro'], g['kolano'], g['kostka'], g['palce']; o = lambda p, dx, dy, dz, *r: [p[0] + s*dx, p[1] + dy, p[2] + dz, *r]
        return dict(
            udo=Tuba([o(bi, .02, .42, -.10, .16, .32, .32), o(bi, .08, .12, 0, .29, .60, .58), o(bi*.6 + ko*.4, .08, 0, -.05, .30, .52, .53), o(bi*.25 + ko*.75, .03, 0, -.05, .255, .37, .40), o(ko, 0, .0, .0, .195, .235, .25)], e=2.1),
            lydka=Tuba([o(ko, 0, .05, .02, .18, .2, .2), o(ko*.78 + ks*.22, .03, 0, -.04, .215, .22, .33), o(ko*.52 + ks*.48, .02, 0, -.03, .18, .18, .27), o(ko*.22 + ks*.78, 0, 0, 0, .122, .135, .165), o(ks, 0, 0, 0, .125, .15, .145)]),
            srod=Tuba([o(ks, 0, .03, -.03, .12, .145, .14), o(ks*.6 + pa*.4, 0, 0, 0, .125, .125, .12), o(ks*.25 + pa*.75, 0, 0, 0, .14, .13, .12), o(pa, 0, -.02, 0.02, .175, .145, .145)]),
            sciegno=Tuba([o(ko*.6 + ks*.4, 0, -.05, -.22, .05, .05, .05), o(ks, 0, .06, -.13, .045, .04, .04), o(ks*.5 + pa*.5, 0, 0, -.1, .045, .04, .04), o(pa, 0, -.04, -.12, .06, .05, .05)]),
            lon=Tuba([o(bi, .02, .30, .30, .12, .2, .2), o(bi*.7 + ko*.3, .08, .12, .22, .17, .26, .26), o(bi*.25 + ko*.75, .02, .10, .10, .16, .2, .2), o(ko, .0, .06, .02, .12, .14, .14)]))
    for s, l in ((1, 'L'), (-1, 'P')):
        n = noga(s); b.plus(n['udo'], 0.16, 'udo' + l); b.plus(n['lon'], 0.24, None); b.plus(n['lydka'], 0.10, 'lydka' + l); b.plus(n['srod'], 0.07, 'stopa' + l); b.plus(n['sciegno'], 0.07, None)
        U, L_ = n['udo'], n['lydka']
        for a in ((.2, 3.8, 78, 58, .19, .026), (.2, 3.0, 14, 40, .25, .020), (.6, 3.9, -30, -14, .17, .030), (1.1, 3.9, -76, -52, .19, .022), (1.2, 3.8, 125, 118, .15, .018)): b.miesien(U, *a, .10, s)
        for a in ((.15, 2.7, -38, -72, .125, .034), (.15, 2.6, -140, -108, .12, .03), (.3, 3.2, 30, 62, .085, .02), (.4, 3.3, 100, 88, .07, .016)): b.miesien(L_, *a, .06, s)
        b.plus(Elips(LU(NOGA['kolano'], s) + A(s*.0, .0, .1), (.12, .15, .12)), 0.1, None); b.plus(Elips(LU(NOGA['kostka'], s) + A(s*.09, .0, .0), (.045, .07, .07)), 0.06, None); b.plus(Elips(LU(NOGA['kostka'], s) + A(-s*.09, .0, .0), (.045, .07, .07)), 0.06, None)
        for i, (k, dl, r) in enumerate(PALCE):
            q, d = palec(s, k, dl, r); rr = [r*1.0, r*1.0, r*.92, r*1.0, r*.78, r*.45]; bo = np.cross(A(0, 1, 0), d)
            b.plus(Tuba([[*p, R, R*.95, min(R, p[1] - .005)] for p, R in zip(q, rr)], os_boku=bo), 0.05, 'palce' + l)
        b.plus(Elips(LU(NOGA['palce'], s) + A(0, -.14, 0.0), (.17, .095, .19)), 0.06, 'palce' + l)
        # ostroga (palec I)
        b.plus(Tuba([[*(LU(NOGA['palce'], s) + A(-s*.09, .1, -.06)), .05, .05, .05], [*(LU(NOGA['palce'], s) + A(-s*.15, -.02, -.13)), .042, .042, .042], [*(LU(NOGA['palce'], s) + A(-s*.16, -.1, -.17)), .025, .025, .025]]), 0.05, None)
        # ręka
        r = {k: LU(v, s) for k, v in REKA.items()}; ba, lo, dl = r['bark'], r['lokiec'], r['dlon']
        b.plus(Elips(ba + A(-s*.05, .1, -.05), (.17, .28, .26)), 0.14, None); b.plus(Tuba([[*(ba + A(-s*.02, .55, -.42)), .05, .1, .1], [*(ba + A(s*.03, .3, -.2)), .1, .17, .15], [*(ba + A(s*.03, .04, 0)), .11, .14, .14], [*(ba*.55 + lo*.45), .09, .1, .1]]), .07, None); b.plus(Tuba([[*(ba + A(-s*.3, -.28, .3)), .05, .08, .08], [*(ba + A(-s*.12, -.16, .16)), .1, .14, .14], [*(ba*.7 + lo*.3), .08, .09, .09]]), .08, None)
        b.plus(Tuba([[*(ba), .1, .12, .12], [*(ba*.5 + lo*.5), .088, .1, .1], [*lo, .066, .07, .07]]), 0.09, 'ramie' + l)
        b.plus(Tuba([[*lo, .062, .066, .066], [*(lo*.6 + dl*.4), .068, .07, .07], [*dl, .045, .045, .045]]), 0.04, 'przedramie' + l)
        for i in (-1, 1): p = dl + A(s*.0, 0, .0); b.plus(Tuba([[*p, .04, .036, .036], [*(p + A(i*.035, -.05, .06)), .032, .03, .03], [*(p + A(i*.05, -.12, .10)), .022, .022, .022]]), 0.03, 'dlon' + l)
    glowa(b); b.NOGI = [[noga(s)[k] for k in ('udo', 'lydka', 'srod')] for s in (1, -1)]; b.fal = lambda P: faldy(b, P); return b

def faldy(b, P):
    """żebra pod skórą, wałki na szyi, w pachwinie, na ogonie i przy stawach"""
    TL = b.TL; j, mx = TL.rzut(P); C = mx(TL.C); q = P - C; s = C[:, 2]; ax = np.abs(P[:, 0]); kat = np.arctan2(q[:, 1], ax); dl = kat * mx(TL.R)[:, 0]; h = np.zeros(len(P))
    tul = gl(.30, .10, TL(P))
    zb = gl(.55, .9, s) * gl(2.15, 1.75, s) * gl(-.95, -.45, kat) * gl(.95, .4, kat); f = (s + q[:, 1] * .16) / .19; h += tul * zb * .0062 * (1 + .9 * _SZ[0].fbm(P, .5, 2)) * (np.cos(2 * np.pi * f) - .3)
    w = zmarszczki(s + np.abs(kat) * .10, dl, .105, .55, 0); h += tul * w * .017 * gl(1.9, 2.5, s) * gl(3.75, 3.3, s) * (.55 + .45 * gl(.3, -.7, kat))
    w = zmarszczki(s - q[:, 1] * .45, dl, .15, .7, 1); h += tul * w * .012 * (gl(.95, .5, s) * gl(-.35, .1, s) + .5 * gl(1.7, 2.1, s) * gl(2.6, 2.2, s))
    w = zmarszczki(s, dl, .17, .8, 2); h += tul * w * .009 * gl(-.4, -1.0, s) * gl(-6.2, -4.5, s)
    w = zmarszczki(q[:, 1] * .8 + s * .3, s, .16, .6, 3); h += tul * w * .008 * gl(.4, .9, s) * gl(2.3, 1.8, s)
    for N in b.NOGI:
        m = np.nonzero((P[:, 1] < 3.3) & (P[:, 0] * N[0].C[0, 0] > -.02))[0]
        if not len(m): continue
        p = P[m]; D = np.stack([t(p) for t in N], 1); i = D.argmin(1); hh = np.zeros(len(m))
        for k, t in enumerate(N):
            z = np.nonzero(i == k)[0]
            if not len(z): continue
            jj, mm = t.rzut(p[z]); L = np.linalg.norm(np.diff(t.C, axis=0), axis=1).sum(); u = jj / (len(t.C) - 1); r = p[z] - mm(t.C); a = np.arctan2((r * norm(mm(t.U))).sum(1), (r * norm(mm(t.S))).sum(1)); st = [gl(.62, .95, u), np.maximum(gl(.22, .0, u), gl(.75, 1, u)), np.maximum(gl(.3, 0, u), .55)][k]
            hh[z] = zmarszczki(u * L, a * mm(t.R)[:, 0], (.12, .085, .06)[k], .4, k + 1) * (.013, .010, .007)[k] * (.25 + .75 * st) * gl(.2, .06, D[z, k])
        h[m] += hh * gl(.05, .25, p[:, 1])
    return h * np.where(P[:, 2] > 3.5, gl(3.85, 3.5, P[:, 2]), 1)

# ---------- głowa ----------
ZGORA = [[0, .00, -.10, .19, .22, .24], [0, .03, .12, .315, .28, .25], [0, .05, .32, .37, .285, .25], [0, .06, .47, .34, .275, .245], [0, .055, .62, .262, .27, .235], [0, .04, .82, .205, .262, .215], [0, .03, 1.02, .19, .25, .208], [0, .01, 1.2, .178, .225, .188], [0, -.02, 1.34, .152, .185, .157], [0, -.045, 1.43, .108, .125, .125], [0, -.06, 1.47, .05, .06, .07]]
def glowa(b):
    f = lambda W: [[*H(w[0], w[1], w[2]), *w[3:]] for w in W]
    b.plus(Tuba(f(ZGORA), e=2.6, n=240), 0.13, 'glowa')
    # guzowaty grzbiet nosa, rogi łzowe i zaoczodołowe, łuk jarzmowy, tył czaszki
    b.plus(Tuba(f([[0, .315, .60, .05, .02, .05], [0, .297, .8, .055, .025, .05], [0, .272, 1.0, .06, .028, .05], [0, .212, 1.17, .055, .025, .05], [0, .128, 1.31, .045, .02, .04]])), 0.05, None)
    rng = np.random.default_rng(4)
    for k in range(11): z = .66 + k * .062; y = np.interp(z, [.6, .8, 1.0, 1.17, 1.31], [.322, .31, .29, .225, .138]); b.plus(Elips(H(rng.uniform(-.03, .03), y, z), (.03 + rng.random() * .016, .022, .034)), 0.022, None)
    b.para(lambda s: Tuba(f([[s*.10, .235, .84, .012, .012, .012], [s*.16, .255, .76, .035, .03, .04], [s*.215, .262, .66, .055, .042, .055], [s*.272, .232, .56, .062, .04, .055], [s*.312, .20, .46, .062, .045, .055], [s*.335, .16, .34, .04, .034, .045], [s*.31, .11, .26, .012, .012, .012]])), 0.05, None)
    b.para(lambda s: Elips(H(s*.185, .305, .675), (.045, .062, .075), obr(-22)), 0.045, None)
    b.para(lambda s: Elips(H(s*.275, .205, .47), (.045, .045, .07)), 0.05, None)
    b.para(lambda s: Tuba(f([[s*.28, -.05, .12, .015, .015, .015], [s*.30, -.08, .26, .045, .06, .06], [s*.315, -.105, .42, .046, .056, .056], [s*.25, -.112, .62, .035, .042, .042], [s*.185, -.115, .82, .01, .01, .01]])), 0.06, None)
    b.para(lambda s: Elips(H(s*.25, .01, .10), (.14, .22, .19)), 0.13, None)
    b.para(lambda s: Elips(H(s*.20, .20, .16), (.12, .13, .2)), 0.10, None)       # mięsień skroniowy
    # wargi: miękki wałek nad zębami, dziąsło i bruzdy przy pysku
    b.para(lambda s: Tuba(f([[s*.268, -.148, .40, .022, .026, .03], [s*.232, -.146, .55, .026, .03, .032], [s*.196, -.142, .8, .026, .032, .032], [s*.172, -.142, 1.05, .025, .03, .03], [s*.142, -.14, 1.25, .024, .028, .028], [s*.085, -.13, 1.385, .022, .024, .024], [s*.01, -.125, 1.425, .02, .02, .022]])), 0.035, None)
    b.para(lambda s: Tuba(f([[s*.24, -.055, .62, .012, .012, .012], [s*.226, -.04, .75, .016, .018, .018], [s*.208, -.05, .95, .014, .016, .016], [s*.19, -.045, 1.15, .010, .010, .010]])), 0.045, None, '-')
    # oczodół, okna przedoczodołowe, dół skroniowy, nozdrza
    b.para(lambda s: Elips(H(s*.33, .112, .60), (.075, .07, .078)), 0.045, None, '-')
    b.para(lambda s: Elips(H(s*.255, .065, .83), (.065, .095, .14), obr(12)), 0.08, None, '-')
    b.para(lambda s: Elips(H(s*.41, .09, .30), (.055, .085, .075)), 0.08, None, '-')
    b.para(lambda s: Elips(H(s*.14, .06, 1.345), (.03, .026, .042), obr(-30)), 0.03, None, '-')
    b.para(lambda s: Tuba(f([[s*.11, .088, 1.40, .006, .006, .006], [s*.137, .098, 1.35, .012, .012, .012], [s*.152, .075, 1.30, .006, .006, .006]])), 0.02, None)
    # powieka dolna i worek pod okiem
    b.para(lambda s: Tuba([[*(LU(OKO, s) + A(s*.0, -.02, .075)), .014, .016, .016], [*(LU(OKO, s) + A(s*.03, -.052, .03)), .014, .017, .017], [*(LU(OKO, s) + A(s*.035, -.052, -.03)), .014, .017, .017], [*(LU(OKO, s) + A(s*.022, -.01, -.075)), .014, .016, .016]]), 0.025, None)
    # podniebienie: wycięcie paszczy w górnej szczęce, z wargą dookoła
    b.minus(Tuba(f([[0, -.22, .24, .12, .055, .10], [0, -.22, .5, .165, .08, .14], [0, -.215, .8, .142, .08, .14], [0, -.205, 1.1, .122, .07, .14], [0, -.2, 1.3, .092, .055, .14], [0, -.2, 1.39, .045, .03, .12]]), e=2.8), 0.035)
    # żuchwa
    j = lambda W: [[*J(w[0], w[1], w[2]), *w[3:]] for w in W]
    b.plus(Tuba(j([[0, -.24, .0, .235, .1, .09], [0, -.27, .16, .285, .11, .11], [0, -.29, .38, .268, .095, .15], [0, -.30, .62, .212, .085, .145], [0, -.30, .88, .172, .08, .118], [0, -.295, 1.1, .15, .08, .095], [0, -.285, 1.27, .125, .08, .085], [0, -.275, 1.37, .07, .055, .06], [0, -.27, 1.39, .03, .03, .03]]), e=2.7, n=200), 0.05, 'zuchwa')
    b.minus(Tuba(j([[0, -.19, .2, .12, .1, .07], [0, -.19, .45, .165, .1, .10], [0, -.195, .75, .128, .1, .10], [0, -.20, 1.05, .108, .1, .09], [0, -.20, 1.24, .08, .1, .06], [0, -.2, 1.32, .035, .08, .03]]), e=2.8), 0.03)
    b.para(lambda s: Tuba(j([[s*.262, -.232, .40, .02, .026, .026], [s*.206, -.228, .62, .024, .028, .028], [s*.166, -.226, .88, .024, .028, .028], [s*.146, -.222, 1.08, .023, .026, .026], [s*.10, -.218, 1.26, .02, .022, .022], [s*.03, -.218, 1.345, .018, .018, .018]])), 0.03, None)
    b.plus(Elips(J(0, -.37, 1.12), (.075, .05, .13), obr(KAT)), 0.05, None)      # podbródek
    b.para(lambda s: Tuba([[*H(s*.27, .06, .0), .03, .06, .06], [*H(s*.27, -.06, .06), .06, .13, .12], [*H(s*.272, -.2, .16), .05, .12, .12], [*J(s*.25, -.3, .32), .035, .07, .07], [*J(s*.24, -.31, .44), .01, .02, .02]]), 0.07, None)      # żwacz
    b.para(lambda s: Tuba([[*H(s*.255, -.13, .37), .022, .05, .05], [*(H(s*.25, -.2, .33) * .5 + J(s*.25, -.2, .35) * .5), .018, .05, .05], [*J(s*.245, -.23, .4), .022, .05, .05]]), 0.05, None)  # kącik paszczy
    # język
    b.plus(Tuba(j([[0, -.265, .22, .08, .03, .05], [0, -.25, .45, .10, .035, .05], [0, -.255, .7, .088, .03, .04], [0, -.255, .92, .07, .025, .035], [0, -.262, 1.05, .04, .018, .025]]), e=2.3), 0.03, 'jezyk')
    # podgardle
    b.plus(Tuba([[*J(0, -.33, .5), .13, .06, .05], [*J(0, -.33, .15), .17, .1, .1], [0, 3.95, 3.34, .19, .16, .16], [0, 3.55, 2.98, .16, .12, .14], [0, 3.2, 2.75, .05, .05, .05]]), 0.12, None)

# ---------- twarde części: zęby, pazury, oczy ----------
class Twarde:
    def __init__(s): s.V, s.F, s.C, s.B, s.n = [], [], [], [], 0
    def rog(s, os_, promienie, kolory, kosc, seg=8, splaszcz=1.0, bok=None):
        """zakrzywiony stożek przez punkty osi"""
        P, _ = catmull(os_, len(os_) * 2 + 1); r = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(promienie)), promienie); K = np.stack([np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(kolory)), np.array(kolory)[:, c]) for c in range(3)], 1)
        T = norm(np.gradient(P, axis=0)); B = A(1, 0, 0) if bok is None else bok; o = s.n
        for i in range(len(P)):
            u = norm(B - (B @ T[i]) * T[i]); v = np.cross(T[i], u)
            for k in range(seg): a = k / seg * 2 * np.pi; s.V.append(P[i] + u * np.cos(a) * r[i] * splaszcz + v * np.sin(a) * r[i]); s.C.append(K[i]); s.B.append(kosc)
        for i in range(len(P) - 1):
            for k in range(seg): a, c = o + i*seg + k, o + i*seg + (k+1) % seg; s.F += [[a, c, a + seg], [c, c + seg, a + seg]]
        s.n += len(P) * seg
    def gotowe(s):
        V, F = np.array(s.V), np.array(s.F); return V, F, normalne(V, F), np.array(s.C), np.array(s.B)
KOSCZAB = [(.50, .40, .26), (.80, .72, .54), (.93, .88, .74)]; PAZUR = [(.10, .085, .07), (.17, .14, .11), (.32, .27, .2)]

def twarde():
    t = Twarde(); rng = np.random.default_rng(7)
    # zęby górne: różnej długości, wychylone w bok, zakrzywione do tyłu
    for s in (1, -1):
        for i, z in enumerate(np.linspace(.50, 1.33, 13)):
            x = np.interp(z, [.5, .8, 1.1, 1.3, 1.4], [.207, .172, .148, .118, .07]); L = np.interp(z, [.5, .7, .95, 1.1, 1.25, 1.35], [.05, .095, .125, .10, .085, .06]) * rng.uniform(.75, 1.15); y0 = np.interp(z, [.5, .8, 1.1, 1.3, 1.4], [-.155, -.15, -.15, -.15, -.135])
            q = H(s*x, y0, z); t.rog([q, q + A(s*.006, -L*.55, .004), q + A(s*.0, -L, -L*.28)], [.0215, .0175, .0015], KOSCZAB, NR['glowa'], 7, .72)
        for i, z in enumerate(np.linspace(.48, 1.27, 12)):
            x = np.interp(z, [.5, .8, 1.1, 1.3], [.185, .143, .126, .085]); L = np.interp(z, [.5, .8, 1.1, 1.27], [.04, .075, .085, .06]) * rng.uniform(.75, 1.1); R = obr(KAT)
            q = J(s*x, -.225, z); t.rog([q, q + R @ A(s*.004, L*.55, .002), q + R @ A(-s*.004, L, -L*.22)], [.019, .0155, .0015], KOSCZAB, NR['zuchwa'], 7, .75)
    for x in (-.045, -.015, .015, .045):
        q = H(x, -.13, 1.405 - abs(x)*.5); t.rog([q, q + A(0, -.03, .003), q + A(0, -.055, -.006)], [.013, .011, .0015], KOSCZAB, NR['glowa'], 6); q = J(x*.8, -.225, 1.325 - abs(x)*.4); R = obr(KAT); t.rog([q, q + R @ A(0, .028, 0), q + R @ A(0, .05, -.008)], [.012, .01, .0015], KOSCZAB, NR['zuchwa'], 6)
    # pazury
    for s, l in ((1, 'L'), (-1, 'P')):
        for k, dl, r in PALCE: q, d = palec(s, k, dl, r); e = q[-1]; t.rog([e - d*.06 + A(0, .012, 0), e + d*.055 + A(0, .008, 0), e + d*.15 + A(0, -.045, 0)], [r*.5, r*.43, .004], PAZUR, NR['czubki' + l], 8, .85, np.cross(A(0, 1, 0), d))
        p = LU(NOGA['palce'], s) + A(-s*.16, -.1, -.17); t.rog([p + A(0, .02, .015), p + A(0, -.03, -.012), p + A(0, -.075, .0)], [.024, .018, .002], PAZUR, NR['stopa' + l], 6)
        dl = LU(REKA['dlon'], s)
        for i in (-1, 1): p = dl + A(i*.05, -.12, .10); t.rog([p + A(-i*.004, .02, -.01), p + A(i*.006, -.045, .025), p + A(i*.004, -.10, .012)], [.021, .017, .002], PAZUR, NR['dlon' + l], 6)
    return t.gotowe()

if __name__ == '__main__':
    import sys; from podglad import podglad
    b = bryla(); t0 = time.time(); V, F, g = siatka(b, (-1.0, -0.06, -7.1), (1.0, 5.0, 5.2), 0.02 if len(sys.argv) < 3 else float(sys.argv[2])); V, F = najwieksza(V, F); print(len(V), len(F), time.time() - t0)
    tw = twarde(); podglad(sys.argv[1], [(V, F, (.45, .4, .34)), (tw[0], tw[1], (.85, .8, .65))], [dict(oko=(12, 3.6, 5.5), cel=(0, 2.7, -1.1), mm=33), dict(oko=(2.2, 4.6, 7.6), cel=(0, 4.2, 3.9), mm=70), dict(oko=(3.4, 4.45, 4.3), cel=(0, 4.2, 4.1), mm=60), dict(oko=(-4, 2.2, 11), cel=(0, 2.7, 0), mm=45)])
