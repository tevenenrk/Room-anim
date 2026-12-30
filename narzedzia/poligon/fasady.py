# Poligon, krok 2: dokładna ulica. Domy z układu dostają prawdziwą głębię: wnęki okien, ramy, parapety, opaski, gzymsy, balkony, lukarny, rynny, witryny; do tego nawierzchnia z krawężnikami.
# python fasady.py <roboczy.npz>    (dalej: swiatlo.py liczy światło i zapisuje assets/poligon/ulica.bin.gz)
import sys, math, numpy as np, uklad as U
MAT = dict(tynk=0, tynk_g=1, cegla=2, kamien=3, drewno=4, metal=5, dachowka=6, lupek=7, granit=8, plyty=9, kostka=10, asfalt=11, plotno=12, lisc=13, szyba=20, lampa=21, farba=22)
class Siatka:
    def __init__(s): s.p, s.n, s.m, s.u, s.k, s.t, s.q = [], [], [], [], [], [], []; s.ile = 0      # q: sonda światła (punkt odsunięty od krawędzi)
    def siatka(s, a, eu, ev, nu, nv, mat, kol, uv0, uvu, uvv, nor=None, kk=0):      # prostokąt a + eu·i/nu + ev·j/nv
        i, j = np.meshgrid(np.arange(nu + 1), np.arange(nv + 1)); fu, fv = (i / nu).ravel()[:, None], (j / nv).ravel()[:, None]; P = a + eu * fu + ev * fv; n = np.cross(eu, ev); l = np.linalg.norm(n)
        if l < 1e-9: return
        n = n / l if nor is None else nor; nn = np.cross(eu, ev) / l; lu, lv = np.linalg.norm(eu), np.linalg.norm(ev); du, dv = min(.04, .2 * lu / nu), min(.04, .2 * lv / nv); gu, gv = np.clip(fu * lu, du, lu - du) / lu, np.clip(fv * lv, dv, lv - dv) / lv
        s.p.append(P); s.n.append(np.tile(n, (len(P), 1))); s.m.append(np.full(len(P), MAT[mat])); s.u.append(uv0 + uvu * fu + uvv * fv); s.k.append(np.tile([*kol, kk], (len(P), 1))); s.q.append(a + eu * gu + ev * gv + nn * .006)
        o = s.ile + (j[:-1, :-1] * (nu + 1) + i[:-1, :-1]).ravel(); s.t.append(np.column_stack([o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1])); s.ile += len(P)
M = Siatka(); rng = np.random.default_rng(5)
class Dom:      # układ elewacji: u wzdłuż ściany (od lewej), v w górę, w na zewnątrz
    def __init__(s, x0, x1, z, st): s.x, s.z, s.s, s.W = (x0 if st > 0 else x1), z, st, x1 - x0
    def P(s, u, v, w): return np.array([s.x + s.s * u, v, s.z + s.s * w], float)
    def K(s, du, dv, dw): return np.array([s.s * du, dv, s.s * dw], float)
def czw(D, a, eu, ev, mat, kol, kr=.7, uv=None, nor=None, kk=0):      # a, eu, ev w układzie elewacji; uv w metrach
    lu, lv = math.hypot(*eu), math.hypot(*ev)
    if lu < 1e-4 or lv < 1e-4: return
    if uv is None:
        if abs(eu[0]) > .01 or abs(ev[0]) > .01: uv = (a[0], a[1] + a[2]), (eu[0], eu[1] + eu[2]), (ev[0], ev[1] + ev[2])
        else: uv = (a[2] + a[0], a[1]), (eu[2], eu[1]), (ev[2], ev[1])
    M.siatka(D.P(*a), D.K(*eu), D.K(*ev), max(1, math.ceil(lu / kr - .01)), max(1, math.ceil(lv / kr - .01)), mat, kol, *[np.array(q, float) for q in uv], None if nor is None else D.K(*nor) / np.linalg.norm(nor), kk)
def skrz(D, u0, v0, w0, u1, v1, w1, mat, kol, sc='plgdt', kr=1.2, kk=0):      # p przód, t tył, l lewa, r prawa (razem l), g góra, d dół
    a, b, c = u1 - u0, v1 - v0, w1 - w0
    if 'p' in sc: czw(D, (u0, v0, w1), (a, 0, 0), (0, b, 0), mat, kol, kr, kk=kk)
    if 't' in sc: czw(D, (u1, v0, w0), (-a, 0, 0), (0, b, 0), mat, kol, kr, kk=kk)
    if 'l' in sc: czw(D, (u0, v0, w0), (0, 0, c), (0, b, 0), mat, kol, kr, kk=kk); czw(D, (u1, v0, w1), (0, 0, -c), (0, b, 0), mat, kol, kr, kk=kk)
    if 'g' in sc: czw(D, (u0, v1, w1), (a, 0, 0), (0, 0, -c), mat, kol, kr, kk=kk)
    if 'd' in sc: czw(D, (u0, v0, w0), (a, 0, 0), (0, 0, c), mat, kol, kr, kk=kk)
def profil(D, u0, u1, L, mat, kol, kr=1.4, konce=True, kk=0):      # listwa: L punkty (v, w) od dołu do góry
    d = 0
    for (v0, w0), (v1, w1) in zip(L[:-1], L[1:]):
        l = math.hypot(v1 - v0, w1 - w0); czw(D, (u0, v0, w0), (u1 - u0, 0, 0), (0, v1 - v0, w1 - w0), mat, kol, kr, uv=((u0, d), (u1 - u0, 0), (0, l)), kk=kk); d += l
    if konce:
        for (v0, w0), (v1, w1) in zip(L[:-1], L[1:]):      # zamknięcie z boków paskami do ściany
            if v1 - v0 > 1e-4:
                for u, st in ((u0, -1), (u1, 1)): P = [(u, v0, 0), (u, v0, w0), (u, v1, w1), (u, v1, 0)]; P = P if st < 0 else P[::-1]; wielokat(D, P, mat, kol, kk)
def wielokat(D, P, mat, kol, kk=0, uv=None):
    Q = np.array([D.P(*p) for p in P]); c = Q.mean(0); n = np.zeros(3)
    for i in range(len(Q)): n += np.cross(Q[i] - c, Q[(i + 1) % len(Q)] - c)
    l = np.linalg.norm(n)
    if l < 1e-9: return
    n /= l; o = M.ile; M.p.append(Q); M.n.append(np.tile(n, (len(Q), 1))); M.m.append(np.full(len(Q), MAT[mat])); M.u.append(np.array([(p[0] + p[2], p[1]) for p in P] if uv is None else uv, float)); M.k.append(np.tile([*kol, kk], (len(Q), 1))); r = c - Q; r = r / np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]; M.q.append(Q + r * np.minimum(.04, .2 * np.linalg.norm(c - Q, axis=1))[:, None] + n * .006)
    M.t.append(np.array([[o, o + i, o + i + 1] for i in range(1, len(Q) - 1)]).ravel()); M.ile += len(Q)
def rura(D, P, r, mat, kol, nb=8):      # rurka po łamanej, punkty w układzie elewacji
    Q = [D.P(*p) for p in P]; dl = 0
    for a, b in zip(Q[:-1], Q[1:]):
        d = b - a; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x)
        for i in range(nb):
            t0, t1 = 2 * math.pi * i / nb, 2 * math.pi * (i + 1) / nb; e0, e1 = x * math.cos(t0) + y * math.sin(t0), x * math.cos(t1) + y * math.sin(t1); nu = max(1, math.ceil(l / 1.6))
            M.siatka(a + e1 * r, (e0 - e1) * r, d * l, 1, nu, mat, kol, np.array([i * .05, dl]), np.array([.05, 0]), np.array([0, l]), (e0 + e1) / np.linalg.norm(e0 + e1))
        dl += l
jas = lambda k, f: tuple(min(255, max(0, c * f)) for c in k)
# --- okno: rama, skrzydła, szczeblina, szyby jako osobne tafle (każda odrobinę inaczej ustawiona, więc odbicia się łamią)
RAMY = [(236, 234, 228), (232, 230, 222), (96, 66, 44), (74, 88, 78), (226, 222, 210)]
def ramka(D, u0, v0, u1, v1, sz, w1, w2, mat, kol):      # czworokątna rama: lico w1 szerokości sz i boki do środka aż do w2
    A = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; B = [(u0 + sz, v0 + sz), (u1 - sz, v0 + sz), (u1 - sz, v1 - sz), (u0 + sz, v1 - sz)]
    for i in range(4): a, b, c, d = A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]; wielokat(D, [(*a, w1), (*b, w1), (*c, w1), (*d, w1)], mat, kol); wielokat(D, [(*d, w1), (*c, w1), (*c, w2), (*d, w2)], mat, kol)
def okno(D, u0, v0, u1, v1, w, rama, typ=0, ziarno=0, slemie=.68, podz=2, mat='drewno', proste=False):
    s = .075; b = v1 - v0; vs = v0 + b * slemie if slemie else v1 - s; ramka(D, u0, v0, u1, v1, s, w + .03, w + .005, mat, rama); F = lambda p, q, r, t, w1, sc: skrz(D, p, q, w, r, t, w1, mat, rama, sc, 3)
    if slemie: F(u0 + s, vs - .04, u1 - s, vs + .04, w + .045, 'pgd')
    US = np.linspace(u0 + s, u1 - s, podz + 1); lu, lv = u1 - u0, v1 - v0; kol = (min(255, lu * 40), min(255, lv * 40), ziarno)
    for vv0, vv1 in ([(v0 + s, vs - .04)] + ([(vs + .04, v1 - s)] if slemie else [])):
        for i in range(podz):
            p, q = US[i], US[i + 1]
            if i: F(p - .035, vv0, p + .035, vv1, w + .04, 'pl')
            p2, q2, sk = p + (.035 if i else 0), q - (.035 if i < podz - 1 else 0), 0 if proste else .045
            if sk: ramka(D, p2, vv0, q2, vv1, sk, w + .012, w - .02, mat, rama)
            x0, x1, y0, y1 = p2 + sk, q2 - sk, vv0 + sk, vv1 - sk; nx, ny = rng.normal(0, .006, 2)
            if x1 > x0 and y1 > y0: czw(D, (x0, y0, w - .02), (x1 - x0, 0, 0), (0, y1 - y0, 0), 'szyba', kol, 9, uv=((x0 - u0, y0 - v0), (x1 - x0, 0), (0, y1 - y0)), nor=(nx, ny, 1), kk=typ)
def wneka(D, u0, v0, u1, v1, g, mat, kol, dol=True):      # boki, góra i dół wnęki, od lica do głębokości g
    czw(D, (u0, v0, 0), (0, 0, -g), (0, v1 - v0, 0), mat, kol, .6); czw(D, (u1, v0, -g), (0, 0, g), (0, v1 - v0, 0), mat, kol, .6); czw(D, (u0, v1, -g), (u1 - u0, 0, 0), (0, 0, g), mat, kol, .6)
    if dol: czw(D, (u0, v0, 0), (u1 - u0, 0, 0), (0, 0, -g), mat, kol, .6)
def sciana(D, v0, v1, OT, mat, kol, rowki=0, kr=.55, w=0.0):      # ściana z otworami OT (u0, v0, u1, v1); rowki: odstęp poziomych rowków
    us = sorted({0., D.W, *[o[0] for o in OT], *[o[2] for o in OT]}); vs = sorted({v0, v1, *[max(v0, min(v1, o[i])) for o in OT for i in (1, 3)]}); r = round((v1 - v0) / rowki) if rowki else 0; RW = [v0 + (v1 - v0) * i / r for i in range(1, r)] if r else []
    for a, b in zip(us[:-1], us[1:]):
        for c, d in zip(vs[:-1], vs[1:]):
            if b - a < 1e-4 or d - c < 1e-4 or any(o[0] < (a + b) / 2 < o[2] and o[1] < (c + d) / 2 < o[3] for o in OT): continue
            if not r: czw(D, (a, c, w), (b - a, 0, 0), (0, d - c, 0), mat, kol, kr); continue
            g = .022; y = c
            for q in [*[x for x in RW if c + g < x < d - g], None]:
                t = d if q is None else q - g; czw(D, (a, y, w + .035), (b - a, 0, 0), (0, t - y, 0), mat, kol, kr)
                if q is not None: czw(D, (a, t, w + .035), (b - a, 0, 0), (0, g * .7, -.035), mat, kol, 1.2); czw(D, (a, t + g * .7, w), (b - a, 0, 0), (0, g * .6, 0), mat, jas(kol, .8), 1.2); czw(D, (a, q + g * .3, w), (b - a, 0, 0), (0, g * .7, .035), mat, kol, 1.2); y = q + g
def opaska(D, u0, v0, u1, v1, styl, mat, kol, parter=False):      # obramienie okna; styl 0 opaska, 1 daszek, 2 naczółek, 3 nadproże z cegieł
    s = .15; w = .045
    if styl == 3:
        k = 9; W0, W1 = u0 - .16, u1 + .16
        for i in range(k): a, b = W0 + (W1 - W0) * i / k, W0 + (W1 - W0) * (i + 1) / k; m = ((i + .5) / k - .5); sr = i == k // 2; h = .30 + (.08 if sr else 0); skrz(D, a + .004, v1 + abs(m) * 0, .0, b - .004, v1 + h, .055 if sr else .03, 'kamien' if sr else 'cegla', kol if sr else (150, 78, 58), 'plgd', 3)
    else:
        for a, b in ((u0 - s, u0), (u1, u1 + s)): skrz(D, a, v0 - (.0 if parter else .02), 0, b, v1, w, mat, kol, 'pl', 1.2)
        skrz(D, u0 - s, v1, 0, u1 + s, v1 + s, w, mat, kol, 'plg', 1.2); czw(D, (u0, v1, 0), (u1 - u0, 0, 0), (0, 0, w), mat, kol, 1.2)
        if styl == 1: skrz(D, u0 - s, v1 + s, 0, u1 + s, v1 + s + .16, .03, mat, kol, 'pl', 2); profil(D, u0 - s - .08, u1 + s + .08, [(v1 + s + .16, 0), (v1 + s + .18, .07), (v1 + s + .23, .10), (v1 + s + .25, .17), (v1 + s + .30, .18), (v1 + s + .34, 0)], mat, kol)
        if styl == 2:
            b0, b1, h = u0 - s - .08, u1 + s + .08, v1 + s + .12; profil(D, b0, b1, [(h - .1, 0), (h - .06, .08), (h, .16), (h + .05, .16), (h + .06, .02)], mat, kol); c = (b0 + b1) / 2; t = h + .06; e = .36
            wielokat(D, [(b0, t, .05), (b1, t, .05), (c, t + e, .05)], mat, kol)
            for p, q in (((b0, t), (c, t + e)), ((c, t + e), (b1, t))): du, dv = q[0] - p[0], q[1] - p[1]; l = math.hypot(du, dv); nx, ny = -dv / l * .07, du / l * .07; czw(D, (p[0], p[1], .17), (du, dv, 0), (nx, ny, 0), mat, kol, 2, uv=((0, 0), (l, 0), (0, .07))); czw(D, (p[0] + nx, p[1] + ny, .17), (du, dv, 0), (0, 0, -.17), mat, kol, 2, uv=((0, 0), (l, 0), (0, .17))); czw(D, (p[0], p[1], .05), (du, dv, 0), (0, 0, .12), mat, kol, 2, uv=((0, 0), (l, 0), (0, .12)))
    if not parter: profil(D, u0 - s - .03, u1 + s + .03, [(v0 - .13, 0), (v0 - .11, .07), (v0 - .07, .09), (v0 - .06, .15), (v0 - .015, .15), (v0, -.12)], mat if styl != 3 else 'kamien', kol)
def tralki(D, u0, v0, w0, u1, w1, h, kol):      # balustrada od (u0, w0) do (u1, w1)
    l = math.hypot(u1 - u0, w1 - w0); n = max(2, round(l / .125)); eu = ((u1 - u0) / l, (w1 - w0) / l); r = .008
    def pret(u, w, a, b, g=r):
        for (c, s) in ((1, 0), (0, 1), (-1, 0), (0, -1)): czw(D, (u + (c - s) * g, a, w + (s + c) * g), (2 * s * g, 0, -2 * c * g), (0, b - a, 0), 'metal', kol, 9, uv=((0, 0), (.02, 0), (0, b - a)))
    for i in range(n + 1):
        t = i / n * l; u, w = u0 + eu[0] * t, w0 + eu[1] * t; pret(u, w, v0 + .08, v0 + h - .02)
    rura(D, [(u0, v0 + h, w0), (u1, v0 + h, w1)], .024, 'metal', kol, 6); rura(D, [(u0, v0 + .08, w0), (u1, v0 + .08, w1)], .013, 'metal', kol, 5); rura(D, [(u0, v0 + h - .14, w0), (u1, v0 + h - .14, w1)], .011, 'metal', kol, 5)
    for i in range(0, n, 2):      # kółka pod poręczą
        t = (i + .5) / n * l; u, w = u0 + eu[0] * t, w0 + eu[1] * t; c = v0 + h - .078; R0, R1 = .032, .048
        for k in range(6): a, b = k * math.pi / 3, (k + 1) * math.pi / 3; wielokat(D, [(u + eu[0] * R1 * math.cos(q) * 1, c + R1 * math.sin(q), w + eu[1] * R1 * math.cos(q)) for q in (a, b)] + [(u + eu[0] * R0 * math.cos(q), c + R0 * math.sin(q), w + eu[1] * R0 * math.cos(q)) for q in (b, a)], 'metal', kol)
def kwiaty(D, u0, v, w, u1, kol):      # skrzynka z roślinami
    skrz(D, u0, v, w - .1, u1, v + .17, w + .1, 'drewno', (120, 78, 52), 'pltgd', 3)
    for _ in range(int((u1 - u0) * 95)):
        u, a, s = rng.uniform(u0, u1), rng.uniform(0, 6.28), rng.uniform(.035, .07); y = v + .15 + abs(rng.normal(0, .09)); ww = w + rng.normal(0, .07); kw = rng.random() < .3 and y > v + .2; c, d = math.cos(a) * s, math.sin(a) * s; t = rng.uniform(.3, 1) * s
        k = kol if kw else (rng.uniform(50, 86), rng.uniform(96, 134), rng.uniform(34, 52)); wielokat(D, [(u - c, y, ww - d), (u + d * .7, y + t * .4, ww - c * .7), (u + c, y + t, ww + d), (u - d * .7, y + t * .7, ww + c * .7)], 'lisc', k)
def balkon(D, u0, u1, v, kol, kb):
    g = 1.05; profil(D, u0, u1, [(v - .2, 0), (v - .19, g - .1), (v - .13, g - .06), (v - .12, g), (v - .02, g), (v, g - .02), (v, 0)], 'kamien', kol, .6)
    for u in (u0 + .22, u1 - .22):
        L = [(v - .85, .04), (v - .8, .12), (v - .66, .16), (v - .5, .24), (v - .4, .42), (v - .33, .66), (v - .2, .78)]
        for (a, b), (c, d) in zip(L[:-1], L[1:]): czw(D, (u - .09, a, b), (.18, 0, 0), (0, c - a, d - b), 'kamien', kol, 2); wielokat(D, [(u - .09, a, 0), (u - .09, a, b), (u - .09, c, d), (u - .09, c, 0)], 'kamien', kol); wielokat(D, [(u + .09, c, 0), (u + .09, c, d), (u + .09, a, b), (u + .09, a, 0)], 'kamien', kol)
    e = .05; tralki(D, u0 + e, v, .02, u0 + e, g - e, 1.02, kb); tralki(D, u0 + e, v, g - e, u1 - e, g - e, 1.02, kb); tralki(D, u1 - e, v, g - e, u1 - e, .02, 1.02, kb)
def kostkag(D, L, mat, kol): [skrz(D, *q, mat, kol, 'plgd', 3) for q in L]
def lukarna(D, u, v0, w0, nach, rama, kd, ks, h=1.45, b=.62):      # w0: gdzie połać ma wysokość v0; nach: ile połać cofa się na metr wysokości
    g = lambda v: w0 - (v - v0) * nach; F = w0 + .02; t = v0 + h
    for s0, s1 in ((-1, -.72), (.72, 1)): skrz(D, u + s0 * b, v0, F - .1, u + s1 * b, t, F, 'tynk', ks, 'pl', 2)
    skrz(D, u - .72 * b, v0, F - .1, u + .72 * b, v0 + .12, F + .04, 'kamien', ks, 'pldg', 2); skrz(D, u - .72 * b, t - .14, F - .1, u + .72 * b, t, F, 'tynk', ks, 'pd', 2); okno(D, u - .72 * b, v0 + .12, u + .72 * b, t - .14, F - .1, rama, 0, int(rng.integers(256)), .66)
    wielokat(D, [(u - b, v0, g(v0)), (u - b, v0, F), (u - b, t, F), (u - b, t, g(t))], 'lupek', kd); wielokat(D, [(u + b, t, g(t)), (u + b, t, F), (u + b, v0, F), (u + b, v0, g(v0))], 'lupek', kd); e = .42; o = .12; wielokat(D, [(u - b, t, F), (u + b, t, F), (u, t + e, F)], 'tynk', ks)
    for st in (-1, 1): p = [(u + st * (b + o), t - .06, F + .12), (u, t + e + .05, F + .12), (u, t + e + .05, g(t + e)), (u + st * (b + o), t - .06, g(t))]; wielokat(D, p if st > 0 else p[::-1], 'lupek', kd, uv=[(0, 0), (0, .9), (2, .9), (1.5, 0)])
    for st in (-1, 1): p = [(u + st * (b + o), t - .06, F + .12), (u + st * (b + o), t - .14, F + .12), (u, t + e - .03, F + .12), (u, t + e + .05, F + .12)]; wielokat(D, p if st < 0 else p[::-1], 'drewno', ks)
def komin(D, u, w, v0, v1, kol=(158, 92, 72)):
    skrz(D, u - .4, v0, w - .3, u + .4, v1, w + .3, 'cegla', kol, 'plt', 1.2); skrz(D, u - .47, v1, w - .37, u + .47, v1 + .12, w + .37, 'kamien', (190, 184, 174), 'pltgd', 2)
    for d in (-.2, .2): rura(D, [(u + d, v1 + .1, w), (u + d, v1 + .5, w)], .1, 'dachowka', (166, 92, 66), 8)
BAL = [(38, 40, 42), (46, 58, 50), (52, 44, 40)]; MARKIZY = [(172, 52, 46), (44, 96, 78), (52, 82, 128), (196, 140, 52)]
def markiza(D, u0, u1, v, kol, wys=1.25):
    n = round((u1 - u0) / .28); q = (u1 - u0) / n; d = .55
    for i in range(n):
        k = kol if i % 2 else (232, 226, 212); a = u0 + i * q; czw(D, (a, v - d, wys), (q, 0, 0), (0, d, -wys + .06), 'plotno', k, .7); czw(D, (a + q, v - d - .004, wys), (-q, 0, 0), (0, d, -wys + .06), 'plotno', jas(k, .8), 2)
        P = [(a, v - d, wys + .002), (a, v - d - .15, wys + .002), (a + q * .25, v - d - .2, wys + .002), (a + q * .75, v - d - .2, wys + .002), (a + q, v - d - .15, wys + .002), (a + q, v - d, wys + .002)]; wielokat(D, P, 'plotno', k); wielokat(D, [(x, y, z - .006) for x, y, z in P[::-1]], 'plotno', jas(k, .8))
    for u in (u0 + .02, u1 - .02): rura(D, [(u, v - d, wys), (u, v - .75, .02)], .012, 'metal', (60, 62, 64), 5)
    rura(D, [(u0, v - d, wys), (u1, v - d, wys)], .018, 'metal', (60, 62, 64), 6)
# --- domy
for nr, d in enumerate(U.D):
    N = d['r'] == 'N'; D = Dom(*d['x'], U.FN if N else U.FS, 1 if N else -1); W = D.W; n, p, hp, k, e, prz = d['n'], d['p'], d['h'], d['k'], d['e'], d['prz']; par = d['par'] if N else d['par'][::-1]; bal = d['bal'] if N else tuple(prz - 1 - b for b in d['bal']); H = U.wysG(d); b = W / prz; m = d['m']; mur = 'cegla' if m == 'c' else 'tynk'; det = 'kamien' if m == 'c' else 'tynk_g'; rama = RAMY[nr % 5]; Z = lambda: int(rng.integers(256)); kd = (164, 88, 64) if d['d'] == 's' else (98, 102, 110); srodki = [b * (i + .5) for i in range(prz)]
    # parter
    OT = []; plin = .55
    for i, c in enumerate(srodki):
        if par[i] == 's': q = b / 2 - .28; OT.append((c - q, .45, c + q, p - 1.0, 's', i))
        elif par[i] == 'd': OT.append((c - .72, 0., c + .72, 3.05, 'd', i))
        else: q = min(.62, b / 2 - .5); OT.append((c - q, 1.15, c + q, 3.0, 'o', i))
    pas = p - .22; sciana(D, 0, pas, OT, mur if m != 'b' else 'tynk_g', k if m != 'b' else jas(k, .92), .44 if m == 'b' else 0); kp = (150, 144, 134) if m != 'c' else (128, 122, 114)
    us = [0.]; [us.extend([o[0] - (.2 if o[4] == 'd' else .0), o[2] + (.2 if o[4] == 'd' else .0)]) for o in OT if o[4] in 'sd']; us.append(W)
    for a, c in zip(us[::2], us[1::2]):
        if c - a > .03: profil(D, a, c, [(0, .07), (plin - .07, .07), (plin, .035), (plin, 0)], 'kamien', kp, .7)
    wl = min([o[0] - .2 for o in OT if o[4] == 's'] + [9.]); wp = min([W - o[2] - .2 for o in OT if o[4] == 's'] + [9.])      # tyle miejsca zostaje na narożniki obok witryn
    for u0, v0, u1, v1, t, i in OT:
        kt = jas(k, 1.04) if m != 'c' else k
        if t == 'o':
            wneka(D, u0, v0, u1, v1, .2, mur, kt); okno(D, u0, v0, u1, v1, -.17, rama, 0, Z()); opaska(D, u0, v0, u1, v1, 3 if m == 'c' else 0, det, e)
        elif t == 's':
            ks = [(52, 62, 58), (70, 44, 34), (40, 46, 58), (98, 84, 62)][(nr + i // 2) % 4]; g = .28; wneka(D, u0, 0, u1, v1, g, 'kamien', kp, False); skrz(D, u0, 0, -g, u1, v0, -g + .16, 'drewno', ks, 'pg', .8)
            for a, c in ((u0 + .1, (u0 + u1) / 2 - .05), ((u0 + u1) / 2 + .05, u1 - .1)): kostkag(D, [(a, .08, -g + .16, c, .13, -g + .185), (a, v0 - .12, -g + .16, c, v0 - .07, -g + .185), (a, .13, -g + .16, a + .05, v0 - .12, -g + .185), (c - .05, .13, -g + .16, c, v0 - .12, -g + .185)], 'drewno', ks)
            okno(D, u0, v0, u1, v1, -g + .05, ks, 1, Z(), .78, 2 if u1 - u0 < 3 else 3)
            skrz(D, u0 - .06, v1, 0, u1 + .06, p - .34, .09, 'drewno', ks, 'pld', 1.2); profil(D, u0 - .1, u1 + .1, [(p - .34, 0), (p - .33, .1), (p - .29, .14), (p - .26, .22), (p - .22, .22), (p - .2, 0)], 'drewno', ks)
            for a in (u0 - .16, u1 - .02): skrz(D, a, 0, 0, a + .18, v1, .06, 'drewno', ks, 'pl', 1.2); skrz(D, a - .015, 0, 0, a + .195, .2, .085, 'drewno', ks, 'plg', 1.2); skrz(D, a - .015, v1 - .14, 0, a + .195, v1, .085, 'drewno', ks, 'plgd', 1.2)
            if (nr * 3 + i) % 4 == 1: markiza(D, u0 - .1, u1 + .1, v1 - .02, MARKIZY[(nr + i) % 4])
        else:
            g = .42; kz = [(86, 52, 34), (48, 66, 56), (112, 40, 34), (62, 58, 70)][nr % 4]; wneka(D, u0, v0, u1, v1, g, mur, kt, False); czw(D, (u0, .0, .06), (u1 - u0, 0, 0), (0, .15, 0), 'granit', (150, 148, 144), 1); czw(D, (u0, .15, .06), (u1 - u0, 0, 0), (0, 0, -g - .06), 'granit', (156, 154, 150), 1)
            vt = 2.45; f = -g + .04; skrz(D, u0, vt, -g - .02, u1, vt + .1, f + .06, 'drewno', kz, 'pd', 2); okno(D, u0, vt + .1, u1, v1, -g + .02, kz, 2, Z(), 0, 3, 'drewno')
            czw(D, (u0, .15, -g - .01), (u1 - u0, 0, 0), (0, v1 - .15, 0), 'drewno', (24, 18, 14), 3)
            for a, c in ((u0, (u0 + u1) / 2 - .006), ((u0 + u1) / 2 + .006, u1)):
                czw(D, (a, .15, f), (c - a, 0, 0), (0, vt - .15, 0), 'drewno', kz, .8)
                for y0, y1 in ((.28, .88), (1.0, 1.32), (1.44, 2.32)): r = .06; q = f + .02; kostkag(D, [(a + .1, y0, f, c - .1, y0 + .035, q), (a + .1, y1 - .035, f, c - .1, y1, q), (a + .1, y0 + .035, f, a + .135, y1 - .035, q), (c - .135, y0 + .035, f, c - .1, y1 - .035, q), (a + .1 + r + .04, y0 + r + .04, f, c - .14 - r, y1 - r - .04, f + .014)], 'drewno', kz)
            c = (u0 + u1) / 2; rura(D, [(c + .06, 1.05, f + .055), (c + .06, 1.35, f + .055)], .012, 'metal', (176, 146, 84), 6); opaska(D, u0, 0, u1, v1, 1 if m != 'c' else 0, 'kamien', e, True)
            skrz(D, u1 + .24, 1.45, 0, u1 + .4, 1.75, .065, 'metal', (70, 72, 74), 'plg', 2); skrz(D, u0 - .52, 2.02, 0, u0 - .24, 2.22, .06, 'farba', (34, 60, 120), 'plg', 2)      # domofon, numer
    profil(D, 0, W, [(pas, 0), (pas + .02, .06), (pas + .08, .08), (pas + .1, .15), (pas + .18, .16), (pas + .22, .02), (p, 0)], det, e, 1.0)
    # piętra
    for f in range(1, n):
        v = p + (f - 1) * hp; OT = []
        for i, c in enumerate(srodki):
            q = min(.6, b / 2 - .42); drz = i in bal and f < n - 1 + (n < 4); OT.append((c - q, v + (.06 if drz else .88), c + q, v + hp - .62, drz, i))
        sciana(D, v, v + hp, OT, mur, k)
        for u0, v0, u1, v1, drz, i in OT:
            wneka(D, u0, v0, u1, v1, .2, mur, jas(k, 1.04) if m != 'c' else k); okno(D, u0, v0, u1, v1, -.17, rama, 0, Z(), .74 if drz else .68); st = 3 if m == 'c' else ([2, 1][(i + f) % 2] if f == 1 else 0) if m == 'b' else (1 if f == 1 else 0); opaska(D, u0, v0, u1, v1, st, det, e, drz)
            if drz: balkon(D, srodki[i] - min(b / 2 - .12, 1.35), srodki[i] + min(b / 2 - .12, 1.35), v + .06, e, BAL[nr % 3]); rng.random() < .55 and kwiaty(D, srodki[i] - .75, v + .72, .97, srodki[i] + .75, [(200, 52, 60), (214, 96, 150), (226, 196, 70)][(nr + f + i) % 3])
            elif rng.random() < .13: kwiaty(D, u0 + .06, v0 + .0, .06, u1 - .06, [(200, 52, 60), (214, 96, 150), (236, 232, 226)][(nr + i) % 3])
        if f < n - 1 and m != 't': profil(D, 0, W, [(v + hp - .06, 0), (v + hp - .04, .04), (v + hp + .04, .05), (v + hp + .06, 0)], det, e, 1.4)
    # narożniki z ciosów
    if m == 't':
        y = plin + .02; i = 0
        while y < H - .75:
            l = .52 if i % 2 else .34
            a, c = (max(.02, min(l, x)) if y < p else l for x in (wl, wp))
            if not pas - .36 < y < p: skrz(D, 0, y, 0, a, y + .33, .03 if a > .1 else -.01, det, e, 'plgd', 2); skrz(D, W - c, y, 0, W, y + .33, .03 if c > .1 else -.01, det, e, 'plgd', 2)
            y += .35; i += 1
    # gzyms: fryz, ząbki, płyta, rynna
    f0 = p + (n - 1) * hp; sciana(D, f0, H, [], mur, k); profil(D, 0, W, [(H - .56, 0), (H - .54, .07), (H - .46, .09), (H - .4, .10), (H - .4, .03)], det, e); zz = W / round(W / .3)
    for i in range(round(W / zz)): skrz(D, i * zz + .07, H - .38, .02, i * zz + .22, H - .2, .17, det if m != 'c' else 'cegla', e if m != 'c' else k, 'pld', 3)
    profil(D, 0, W, [(H - .2, 0), (H - .2, .22), (H - .15, .25), (H - .13, .40), (H - .04, .43), (H - .02, .50), (H + .04, .52), (H + .05, 0)], det, e, 1.0)
    # dach
    G = U.GL; mm = 'dachowka' if d['d'] == 's' else 'lupek'
    if d['d'] == 'p':
        skrz(D, 0, H, -.3, W, H + .55, .06, 'tynk', k, 'plgt', 1.2); czw(D, (0, H + .02, 0), (W, 0, 0), (0, 0, -G), 'granit', (120, 118, 114), 2); skrz(D, 0, H, -G, .25, H + .55, 0, 'tynk', k, 'lgp', 2); skrz(D, W - .25, H, -G, W, H + .55, 0, 'tynk', k, 'lgp', 2); profil(D, 0, W, [(H + .55, .06), (H + .56, .12), (H + .62, .12), (H + .63, -.36)], 'metal', (112, 116, 118))
        for q in (.3, .68): komin(D, W * q, -G * .55, H, H + 1.5)
    else:
        L = [(H + .05, .42), (H + 4.75, -G / 2), (H, -G - .35)] if d['d'] == 's' else [(H + .05, .2), (H + 2.75, -1.35), (H + 4.15, -G / 2), (H + 2.75, -G + 1.35), (H, -G - .1)]; dl = 0
        for (v0, w0), (v1, w1) in zip(L[:-1], L[1:]): l = math.hypot(v1 - v0, w1 - w0); czw(D, (0, v0, w0), (W, 0, 0), (0, v1 - v0, w1 - w0), mm, kd, 1.3, uv=((0, dl), (W, 0), (0, l))); dl += l
        for u, st in ((0, -1), (W, 1)): P = [(u, v, max(-G, min(0, w))) for v, w in L]; wielokat(D, P[::-1] if st > 0 else P, mur, k)
        v1, w1 = max(L); rura(D, [(0, v1, w1), (W, v1, w1)], .11, mm, jas(kd, .85), 8); L0, L1 = L[0], L[1]; na = (L0[1] - L1[1]) / (L1[0] - L0[0]); i0 = 0 if d['d'] == 'm' else 1
        for i in range(prz):
            if d['d'] == 'm' or i % 2 == nr % 2: vv = H + (.62 if d['d'] == 'm' else 1.0); lukarna(D, srodki[i], vv, L0[1] - (vv - L0[0]) * na, na, rama, (92, 96, 104), e, 1.5 if d['d'] == 'm' else 1.15, .66)
        for q in (.24, .74): komin(D, W * q + .4, -G / 2 - .9, v1 - 1.6, v1 + 1.0)
        for r in (0,): R = [(H + .06 + .075 * math.sin(t), .53 + .075 * math.cos(t)) for t in np.linspace(-math.pi, 0, 7)]; [czw(D, (0, a[0], a[1]), (W, 0, 0), (0, c[0] - a[0], c[1] - a[1]), 'metal', (136, 140, 142), 2) for a, c in zip(R[:-1], R[1:])]; [czw(D, (0, c[0], c[1] - .003 if c[1] > .53 else c[1] + .003), (W, 0, 0), (0, a[0] - c[0], a[1] - c[1]), 'metal', (100, 104, 106), 2) for a, c in zip(R[:-1], R[1:])]
        rura(D, [(.14, H - .02, .5), (.14, H - .3, .42), (.14, H - .75, .1), (.14, .28, .1), (.14, .16, .22)], .045, 'metal', (136, 140, 142), 8)
        for y in np.arange(1.4, H - 1, 2.6): skrz(D, .08, y, 0, .2, y + .05, .155, 'metal', (96, 100, 102), 'plgd', 3)
    # boki i tył
    T = Dom(*d['x'], (U.FN - G) if N else (U.FS + G), -1 if N else 1); OT = [(c - .58, (p + (f - 1) * hp if f else 0) + .95, c + .58, (p + (f - 1) * hp if f else 0) + 2.6, 0, i) for f in range(n) for i, c in enumerate(b * (np.arange(prz) + .5))]; sciana(T, 0, H, OT, mur, k, 0, 1.1)
    for u0, v0, u1, v1, _, i in OT: wneka(T, u0, v0, u1, v1, .16, mur, k); okno(T, u0, v0, u1, v1, -.14, rama, 0, Z(), 0, 2, 'drewno', True); skrz(T, u0 - .05, v0 - .05, 0, u1 + .05, v0, .07, 'metal', (130, 132, 134), 'plgd', 3)
    profil(T, 0, W, [(0, .05), (.4, .05), (.44, 0)], 'kamien', kp); profil(T, 0, W, [(H - .16, 0), (H - .14, .1), (H - .02, .3), (H, .3)], det, e)
    for x, st in ((d['x'][0], -1), (d['x'][1], 1)): B = Dom(0, G, 0, 1); B.P = (lambda x, st, z0: lambda u, v, w: np.array([x + st * w, v, z0 - st * u]))(x, st, (max(U.FN, U.FN - G) if N else U.FS + G) if st > 0 else (min(U.FN, U.FN - G) if N else U.FS)); B.K = (lambda st: lambda du, dv, dw: np.array([st * dw, dv, -st * du], float))(st); B.W = G; sciana(B, 0, H, [], mur, k, 0, 1.0)
# --- nawierzchnia: chodniki, krawężniki, rynsztok, pas postojowy z kostki, jezdnia; na krańcach przechodzi w zwykły grunt (kk = krycie)
Sw = Dom(0, 1, 0, 1); Sw.P = lambda u, v, w: np.array([u, v, w], float); Sw.K = lambda a, b, c: np.array([a, b, c], float); X0, X1 = -66., 66.
# tor do ćwiczenia ruchu, słupki i murki (te same kształty co w bryly.bin)
for a, b, c, e, h in U.TOR:
    kt = jas((178, 174, 166), rng.uniform(.94, 1.05))
    if not isinstance(h, tuple): skrz(Sw, a, 0, b, c, h, e, 'granit', kt, 'pltg', .8); continue
    h0, h1 = h[:2]; czw(Sw, (a, h0, e), (c - a, h1 - h0, 0), (0, 0, b - e), 'granit', kt, .8)
    wielokat(Sw, [(a, 0, e), (c, 0, e), (c, h1, e), (a, h0, e)] if h0 and h1 else [(a, 0, e), (c, 0, e), (c, h1, e)] if h1 else [(a, 0, e), (c, 0, e), (a, h0, e)], 'granit', kt); wielokat(Sw, [(c, 0, b), (a, 0, b), (c, h1, b)] if h1 else [(c, 0, b), (a, 0, b), (a, h0, b)], 'granit', kt)
    if h1: czw(Sw, (c, 0, e), (0, 0, b - e), (0, h1, 0), 'granit', kt, .8)
    else: czw(Sw, (a, 0, b), (0, 0, e - b), (0, h0, 0), 'granit', kt, .8)
for x, z in U.SLUP: rura(Sw, [(x, 0, z), (x, 1.1, z)], .085, 'metal', (170, 60, 40), 12); rura(Sw, [(x, .8, z), (x, .95, z)], .088, 'metal', (232, 230, 224), 12); wielokat(Sw, [(x + .085 * math.cos(t), 1.1, z - .085 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 12, False)], 'metal', (170, 60, 40))
for a, b, c, e, h in U.MURY: skrz(Sw, a, 0, b, c, h - .08, e, 'cegla', (164, 96, 72), 'plt', .6); skrz(Sw, a - .05, h - .08, b - .05, c + .05, h, e + .05, 'kamien', (196, 188, 174), 'pltgd', .8)
domy = M.ile; print('bryły: wierzchołki', domy, 'trójkąty', sum(t.size for t in M.t) // 3)
def pas(z0, z1, y, mat, kol, kx=.6, kz=.45, y1=None):
    nx, nz = round((X1 - X0) / kx), max(1, math.ceil((z1 - z0) / kz - .01)); a = np.array([X0, y, z1]); M.siatka(a, np.array([X1 - X0, 0, 0.]), np.array([0, (y1 if y1 is not None else y) - y, z0 - z1]), nx, nz, mat, kol, np.array([X0, -z1]), np.array([X1 - X0, 0]), np.array([0, z1 - z0]), np.array([0, 1., 0])); K = M.k[-1]; x = M.p[-1][:, 0]; K[:, 3] = np.clip((66 - np.abs(x)) / 4, 0, 1) * 255
for st in (1, -1):      # 1: południowy, −1: północny
    f = U.FS if st > 0 else U.FN; kr = U.ZN + st * (U.W2 + U.PARK); q = lambda a, b: (min(f - st * a, f - st * b), max(f - st * a, f - st * b)); sz = abs(f - kr)
    pas(*q(0, .55), 0, 'kostka', (132, 128, 122), .5, .28); pas(*q(.55, sz - .95), 0, 'plyty', (152, 149, 143), .5, .5); pas(*q(sz - .95, sz - .16), 0, 'kostka', (120, 116, 112), .5, .4)
    z0, z1 = sorted((kr, kr + st * .16)); n = 132
    for i in range(n):      # krawężnik z bloków metrowych: wierzch, skos i lico
        a, c = X0 + (X1 - X0) * i / n + .004, X0 + (X1 - X0) * (i + 1) / n - .004; kg = jas((168, 166, 162), rng.uniform(.88, 1.08)); o = len(M.k); sk = .02
        if st > 0: czw(Sw, (a, 0, z1), (c - a, 0, 0), (0, 0, -(z1 - z0 - sk)), 'granit', kg, 2); czw(Sw, (c, -sk, z0), (a - c, 0, 0), (0, sk, sk), 'granit', kg, 2); czw(Sw, (c, -.1, z0), (a - c, 0, 0), (0, .1 - sk, 0), 'granit', jas(kg, .9), 2)
        else: czw(Sw, (a, 0, z1 - sk), (c - a, 0, 0), (0, 0, -(z1 - z0 - sk)), 'granit', kg, 2); czw(Sw, (a, -sk, z1), (c - a, 0, 0), (0, sk, -sk), 'granit', kg, 2); czw(Sw, (a, -.1, z1), (c - a, 0, 0), (0, .1 - sk, 0), 'granit', jas(kg, .9), 2)
        for j in range(o, len(M.k)): M.k[j][:, 3] = np.clip((66 - np.abs(M.p[j][:, 0])) / 4, 0, 1) * 255
    j = U.ZN + st * U.W2; a, c = sorted((kr, kr - st * .32)); pas(a, c, -.1, 'kostka', (104, 102, 100), .7, .2); a, c = sorted((kr - st * .32, j)); pas(a, c, -.1, 'kostka', (118, 112, 106), .6, .55)
pas(U.ZN - U.W2, U.ZN + U.W2, -.1, 'asfalt', (104, 104, 106), .8, .6)
def znak(x0, z0, x1, z1): czw(Sw, (x0, -.099, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), 'farba', (226, 226, 220), 1.5)
for x in np.arange(-62, 62, 6.): (x < -17 or x > -8) and znak(x, U.ZN - .06, x + 3, U.ZN + .06)
for z in np.arange(U.ZN - U.W2 + .35, U.ZN + U.W2 - .3, 1.0): znak(-15.4, z, -11.4, z + .5)
P, N_, m, u, k, q = [np.concatenate(a) for a in (M.p, M.n, M.m, M.u, M.k, M.q)]; T = np.concatenate([t.reshape(-1, 3) for t in M.t]); dl = lambda t: t
print('razem: wierzchołki', len(P), 'trójkąty', len(T), {n: int((m == i).sum()) for n, i in MAT.items()}); np.savez(sys.argv[1], P=P.astype(np.float32), N=N_.astype(np.float32), m=m.astype(np.uint8), u=u.astype(np.float32), k=np.clip(k, 0, 255).astype(np.uint8), q=q.astype(np.float32), T=T.astype(np.uint32), domy=domy)
