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
# proporcje czaszki tyranozaura: szeroki, wysoki tył z oczami skierowanymi w przód, przed nimi węższy, wysoki i tępo ścięty pysk
ZGORA = [[0, .00, -.12, .17, .22, .24], [0, .03, .06, .31, .285, .27], [0, .035, .24, .372, .30, .285], [0, .035, .42, .352, .295, .275], [0, .03, .56, .285, .288, .255], [0, .03, .70, .226, .268, .235], [0, .025, .88, .200, .258, .218], [0, .02, 1.06, .194, .250, .208], [0, .01, 1.21, .184, .232, .192], [0, -.004, 1.31, .168, .200, .175], [0, -.018, 1.375, .148, .165, .155], [0, -.026, 1.412, .130, .143, .145]]
def glowa(b):
    f = lambda W: [[*H(w[0], w[1], w[2]), *w[3:]] for w in W]
    b.plus(Tuba(f(ZGORA), e=2.9, n=260), 0.11, 'glowa')
    # pysk zwęża się ku górze: ścięte „ramiona” po obu stronach grzbietu nosa
    b.para(lambda s: Elips(H(s*.325, .30, 1.02), (.185, .155, .50), obr(5, 0, -s*24)), 0.09, None, '-')
    # chropowaty grzbiet nosa
    b.plus(Tuba(f([[0, .300, .58, .05, .02, .05], [0, .288, .74, .062, .028, .05], [0, .276, .92, .066, .030, .05], [0, .262, 1.08, .062, .028, .05], [0, .232, 1.22, .055, .024, .05], [0, .180, 1.33, .045, .018, .04]])), 0.05, None)
    rng = np.random.default_rng(4)
    for k in range(13): z = .64 + k * .054; y = np.interp(z, [.6, .8, 1.0, 1.17, 1.31], [.318, .312, .298, .276, .210]); b.plus(Elips(H(rng.uniform(-.034, .034), y, z), (.028 + rng.random() * .018, .017 + rng.random() * .010, .030 + rng.random() * .012)), 0.020, None)
    # kostny wał nad okiem: trójkątny róg łzowy przed okiem, guz za okiem i ostra krawędź między nimi
    b.para(lambda s: Tuba(f([[s*.112, .245, .92, .012, .012, .02], [s*.140, .262, .81, .045, .034, .06], [s*.180, .276, .70, .062, .048, .08], [s*.232, .250, .60, .064, .046, .075], [s*.286, .214, .50, .062, .042, .070], [s*.326, .182, .40, .060, .050, .075], [s*.345, .125, .31, .045, .045, .06], [s*.335, .05, .24, .02, .02, .03]]), e=2.5), 0.06, None)
    b.para(lambda s: Elips(H(s*.186, .296, .700), (.036, .046, .070), obr(-26, 0, -s*12)), 0.05, None)
    b.para(lambda s: Elips(H(s*.335, .185, .385), (.044, .046, .062)), 0.05, None)
    # kość jarzmowa pod okiem i tył żuchwy, potężne mięśnie skroni
    b.para(lambda s: Tuba(f([[s*.300, -.06, .10, .015, .015, .015], [s*.345, -.085, .24, .045, .065, .065], [s*.350, -.105, .40, .050, .062, .062], [s*.288, -.115, .56, .044, .050, .050], [s*.222, -.115, .72, .030, .036, .036], [s*.192, -.115, .88, .01, .01, .01]])), 0.055, None)
    b.para(lambda s: Tuba(f([[s*.30, .155, .56, .012, .02, .02], [s*.332, .06, .455, .026, .030, .030], [s*.340, -.03, .40, .020, .02, .02]])), 0.045, None)      # słupek za okiem
    b.para(lambda s: Elips(H(s*.27, .02, .08), (.14, .24, .20)), 0.12, None)
    b.para(lambda s: Elips(H(s*.20, .215, .14), (.13, .13, .22)), 0.10, None)
    # cienkie wargi, spod których widać zęby
    b.para(lambda s: Tuba(f([[s*.300, -.165, .38, .020, .024, .028], [s*.258, -.168, .54, .023, .027, .028], [s*.205, -.170, .74, .022, .028, .026], [s*.186, -.172, .95, .021, .027, .024], [s*.176, -.170, 1.15, .020, .025, .022], [s*.150, -.162, 1.30, .019, .023, .020], [s*.090, -.150, 1.395, .017, .020, .018], [s*.01, -.142, 1.425, .016, .017, .018]])), 0.030, None)
    b.para(lambda s: Tuba(f([[s*.250, -.118, .50, .030, .050, .050], [s*.196, -.120, .72, .036, .060, .056], [s*.166, -.122, .94, .040, .062, .056], [s*.148, -.120, 1.14, .040, .058, .052], [s*.112, -.110, 1.29, .036, .050, .050], [s*.04, -.100, 1.375, .030, .040, .044]])), 0.050, None)      # kość szczęki nad wargą, bez szczeliny
    # zagłębienia czaszki: oczodół, okno przed okiem i mniejsze przed nim, dół skroniowy, nozdrza
    b.para(lambda s: Elips(H(s*.33, .112, .60), (.080, .066, .080)), 0.035, None, '-')
    b.para(lambda s: Elips(H(s*.258, .062, .85), (.088, .100, .155), obr(10)), 0.040, None, '-')
    b.para(lambda s: Elips(H(s*.228, .030, 1.065), (.052, .052, .062)), 0.032, None, '-')
    b.para(lambda s: Elips(H(s*.415, .085, .285), (.060, .080, .070)), 0.06, None, '-')
    b.para(lambda s: Tuba(f([[s*.255, -.070, .66, .010, .010, .010], [s*.236, -.062, .80, .013, .015, .015], [s*.222, -.075, 1.0, .012, .014, .014], [s*.208, -.075, 1.2, .008, .008, .008]])), 0.040, None, '-')
    b.para(lambda s: Elips(H(s*.135, .078, 1.345), (.036, .028, .050), obr(-28, s*20)), 0.022, None, '-')
    b.para(lambda s: Tuba(f([[s*.092, .108, 1.405, .008, .008, .008], [s*.128, .122, 1.355, .015, .014, .014], [s*.158, .098, 1.295, .010, .010, .010], [s*.166, .062, 1.27, .006, .006, .006]])), 0.02, None)
    # powieka dolna i worek pod okiem
    b.para(lambda s: Tuba([[*(LU(OKO, s) + A(s*.0, -.02, .075)), .014, .016, .016], [*(LU(OKO, s) + A(s*.03, -.052, .03)), .014, .017, .017], [*(LU(OKO, s) + A(s*.035, -.052, -.03)), .014, .017, .017], [*(LU(OKO, s) + A(s*.022, -.01, -.075)), .014, .016, .016]]), 0.025, None)
    # podniebienie: wycięcie paszczy w górnej szczęce, z wargą dookoła
    b.minus(Tuba(f([[0, -.24, .22, .13, .055, .10], [0, -.24, .46, .185, .08, .14], [0, -.24, .8, .140, .065, .14], [0, -.235, 1.1, .114, .050, .14], [0, -.225, 1.3, .080, .040, .14], [0, -.215, 1.385, .035, .02, .12]]), e=2.8), 0.030)
    # żuchwa: z tyłu bardzo wysoka, z przodu tępa, z mocnym podbródkiem
    j = lambda W: [[*J(w[0], w[1], w[2]), *w[3:]] for w in W]
    b.plus(Tuba(j([[0, -.24, .0, .24, .1, .10], [0, -.27, .14, .300, .11, .15], [0, -.29, .34, .296, .095, .205], [0, -.305, .56, .236, .080, .185], [0, -.310, .78, .184, .075, .140], [0, -.310, 1.0, .166, .072, .122], [0, -.305, 1.18, .152, .070, .125], [0, -.300, 1.31, .118, .062, .110], [0, -.295, 1.375, .06, .045, .06]]), e=2.8, n=200), 0.05, 'zuchwa')
    b.minus(Tuba(j([[0, -.19, .2, .12, .1, .07], [0, -.19, .45, .175, .1, .10], [0, -.195, .75, .135, .1, .10], [0, -.20, 1.05, .118, .1, .09], [0, -.20, 1.24, .09, .1, .06], [0, -.2, 1.31, .035, .08, .03]]), e=2.8), 0.03)
    b.para(lambda s: Tuba(j([[s*.285, -.236, .40, .018, .024, .024], [s*.226, -.236, .62, .020, .025, .025], [s*.174, -.238, .88, .020, .025, .024], [s*.158, -.236, 1.08, .020, .024, .024], [s*.118, -.230, 1.24, .018, .020, .020], [s*.04, -.226, 1.335, .016, .016, .016]])), 0.028, None)
    b.para(lambda s: Tuba(j([[s*.292, -.36, .18, .02, .03, .03], [s*.288, -.385, .38, .028, .034, .034], [s*.222, -.395, .62, .02, .024, .024], [s*.180, -.385, .82, .01, .012, .012]])), 0.05, None)      # listwa kości kątowej
    b.plus(Elips(J(0, -.375, 1.17), (.090, .055, .12), obr(KAT)), 0.05, None)      # podbródek
    b.para(lambda s: Tuba([[*H(s*.29, .07, .0), .03, .06, .06], [*H(s*.295, -.06, .06), .06, .14, .13], [*H(s*.298, -.2, .15), .055, .13, .13], [*J(s*.27, -.32, .30), .038, .08, .08], [*J(s*.25, -.33, .44), .01, .02, .02]]), 0.07, None)      # żwacz
    b.para(lambda s: Tuba([[*H(s*.285, -.15, .35), .022, .05, .05], [*(H(s*.28, -.22, .31) * .5 + J(s*.28, -.2, .33) * .5), .018, .05, .05], [*J(s*.27, -.235, .38), .022, .05, .05]]), 0.05, None)  # kącik paszczy
    # język
    b.plus(Tuba(j([[0, -.270, .22, .08, .03, .05], [0, -.25, .45, .10, .035, .05], [0, -.255, .7, .088, .03, .04], [0, -.255, .92, .07, .025, .035], [0, -.262, 1.05, .04, .018, .025]]), e=2.3), 0.03, 'jezyk')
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
    # zęby jak banany: największe w połowie szczęki, nierówne, lekko w bok i do tyłu; górne zachodzą na dolne od zewnątrz
    for s in (1, -1):
        for i, z in enumerate(np.linspace(.50, 1.345, 12)):
            x = np.interp(z, [.5, .7, .95, 1.15, 1.3, 1.4], [.246, .200, .176, .166, .138, .085]); L = np.interp(z, [.5, .68, .86, 1.02, 1.18, 1.30, 1.36], [.055, .115, .165, .160, .125, .100, .080]) * (1.0, .80, 1.08, .92, 1.12, .84, 1.05, .90, 1.0, .82, 1.0, .95)[i]; y0 = np.interp(z, [.5, .8, 1.1, 1.3, 1.4], [-.168, -.172, -.172, -.164, -.150])
            q = H(s*x, y0, z); gr = .0175 + L * .062; t.rog([q, q + A(s*.010, -L*.52, .006), q + A(s*.004, -L, -L*.24)], [gr, gr * .84, .0018], KOSCZAB, NR['glowa'], 8, .74)
        for i, z in enumerate(np.linspace(.50, 1.25, 11)):
            x = np.interp(z, [.5, .8, 1.1, 1.3], [.205, .150, .134, .092]); L = np.interp(z, [.5, .8, 1.05, 1.25], [.045, .090, .110, .085]) * (1.0, .82, 1.1, .9, 1.05, .8, 1.08, .95, 1.1, .85, 1.0)[i]; R = obr(KAT)
            q = J(s*x, -.232, z); t.rog([q, q + R @ A(s*.002, L*.55, .002), q + R @ A(-s*.006, L, -L*.20)], [.0205, .0168, .0018], KOSCZAB, NR['zuchwa'], 7, .76)
    for x in (-.052, -.018, .018, .052):
        q = H(x, -.140, 1.418 - abs(x)*.5); t.rog([q, q + A(0, -.035, .004), q + A(0, -.066, -.008)], [.0145, .012, .0015], KOSCZAB, NR['glowa'], 6); q = J(x*.8, -.228, 1.318 - abs(x)*.4); R = obr(KAT); t.rog([q, q + R @ A(0, .032, 0), q + R @ A(0, .058, -.009)], [.0135, .011, .0015], KOSCZAB, NR['zuchwa'], 6)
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
