"""Rośliny prehistorycznej dżungli: atlas liści, kora, ziemia i modele. python rosliny.py ../assets/dzungla.glb"""
import sys; from rzezba import *; from PIL import Image, ImageDraw, ImageFilter
R = np.random.default_rng(11); AT = 2048; SS = 2
atl = Image.new('RGBA', (AT * SS, AT * SS), (40, 62, 22, 0)); dr = ImageDraw.Draw(atl)
def kol(h, j=0): return tuple(int(np.clip(c * (1 + j), 0, 255)) for c in h) + (255,)
def lisc(p, kat, dl, sz, k, zylka=True, ksz=.45, ugiecie=0.0):
    """listek: dwie połówki o różnym odcieniu i nerw"""
    n = 9; t = np.linspace(0, 1, n); w = sz * np.power(np.sin(np.pi * np.power(t, ksz * 1.5 + .1)), .9); a = kat + ugiecie * t; x = np.cumsum(np.r_[0, np.cos(a[1:])]) * dl / (n - 1); y = np.cumsum(np.r_[0, np.sin(a[1:])]) * dl / (n - 1); nx, ny = -np.sin(a), np.cos(a); c = np.stack([p[0] + x, p[1] + y], 1); L = c + np.stack([nx, ny], 1) * w[:, None]; Q = c - np.stack([nx, ny], 1) * w[:, None]; s = R.uniform(-.16, .16)
    dr.polygon([tuple(q) for q in np.r_[L, c[::-1]]], fill=kol(k, s + .10)); dr.polygon([tuple(q) for q in np.r_[Q, c[::-1]]], fill=kol(k, s - .10))
    if zylka and dl > 24: dr.line([tuple(q) for q in c], fill=kol(k, .42), width=max(1, int(sz * .12)))
def ramka(x0, y0, x1, y1): return x0 * SS, y0 * SS, (x1 - x0) * SS, (y1 - y0) * SS
# A: podwójnie pierzasta paproć (nasada na dole)
x, y, w, h = ramka(0, 0, 512, 1536)
for i in range(46):
    t = i / 46; L = w * .47 * np.power(np.sin(np.pi * np.clip(t * .86 + .13, 0, 1)), .72); py = y + h * (.985 - .965 * t)
    for s in (1, -1):
        k0 = -np.pi / 2 + s * (1.18 - .35 * t); m = int(max(5, L / 17)); cx, cy = x + w / 2, py
        dr.line([(cx, cy), (cx + np.cos(k0) * L * .96, cy + np.sin(k0) * L * .96)], fill=(92, 104, 48, 255), width=5)
        for j in range(m):
            u = (j + .5) / m; q = (cx + np.cos(k0) * L * u, cy + np.sin(k0) * L * u); l = (30 + 16 * np.sin(np.pi * u)) * (1 - u * .55) * (.6 + .5 * (1 - t))
            for z in (1, -1): lisc(q, k0 + z * 1.0, l * 1.25, l * .30, (74 + 26 * u, 112 + 22 * u, 40))
dr.line([(x + w / 2, y + h), (x + w / 2, y + h * .03)], fill=(96, 84, 44, 255), width=13)
# B: sagowiec – sztywne, wąskie listki
x, y, w, h = ramka(512, 0, 1024, 1536)
for i in range(74):
    t = i / 74; L = w * .485 * np.power(np.sin(np.pi * np.clip(t * .84 + .12, 0, 1)), .55); py = y + h * (.97 - .95 * t)
    for s in (1, -1): lisc((x + w / 2, py), -np.pi / 2 + s * (1.02 - .4 * t), L, 13, (58, 98 + R.integers(-8, 12), 44), ksz=.3, ugiecie=s * -.12)
dr.line([(x + w / 2, y + h), (x + w / 2, y + h * .02)], fill=(128, 128, 62, 255), width=15)
# C: wielki liść z nerwami i rozdarciami
x, y, w, h = ramka(1024, 0, 1536, 1024)
n = 60; t = np.linspace(0, 1, n); sz = w * .46 * np.power(np.sin(np.pi * np.power(t, .78)), .62); c = np.stack([np.full(n, x + w / 2), y + h * (.93 - .9 * t)], 1)
for s in (1, -1):
    dr.polygon([tuple(q) for q in np.r_[c + np.stack([s * sz, -sz * .28], 1), c[::-1]]], fill=(62, 104, 40, 255) if s > 0 else (54, 94, 36, 255))
    for i in range(3, n - 3, 2):
        a, b = c[i], c[i] + [s * sz[i] * .985, -sz[i] * .52]; dr.line([tuple(a), tuple(b)], fill=(96, 138, 62, 255), width=5); dr.line([tuple(a + [0, 9]), tuple(b + [0, 9])], fill=(44, 80, 28, 255), width=7)
    for i in R.choice(np.arange(14, n - 8), 7, False): a, b = c[i] + [s * sz[i] * R.uniform(.35, .6), 0], c[i] + [s * sz[i] * 1.15, -sz[i] * .5]; dr.polygon([tuple(a), tuple(b + [0, -11]), tuple(b + [0, 13])], fill=(48, 80, 26, 0))
dr.line([(x + w / 2, y + h), (x + w / 2, y + h * .05)], fill=(140, 158, 86, 255), width=17)
# D: gałąź araukarii
x, y, w, h = ramka(1536, 0, 2048, 1024)
def galaz(px, py, kat, L, gl):
    n = int(L / 9); 
    if gl: 
        for i in range(2, 13): u = i / 13; 
        for i in range(1, 15):
            u = i / 15; [galaz(px + np.cos(kat) * L * u, py + np.sin(kat) * L * u, kat + s * (.95 - .3 * u), L * .43 * (1 - u * .62), 0) for s in (1, -1)]
    for i in range(n):
        u = i / n
        for s in (1, -1): lisc((px + np.cos(kat) * L * u, py + np.sin(kat) * L * u), kat + s * .72, 30 * (1 - u * .4), 5.2, (46 + 16 * u, 82 + 26 * u, 40), False, .3)
    if gl: dr.line([(px, py), (px + np.cos(kat) * L, py + np.sin(kat) * L)], fill=(84, 66, 44, 255), width=11)
galaz(x + w / 2, y + h * .995, -np.pi / 2, h * .94, 1)
# E: okółek skrzypu
x, y, w, h = ramka(1024, 1024, 1536, 1536)
for i in range(46): a = i / 46 * 2 * np.pi; lisc((x + w / 2, y + h / 2), a, w * R.uniform(.40, .48), 5, (78, 122, 52), False, .3, R.uniform(-.2, .2))
# F: kępa drobnych paproci
x, y, w, h = ramka(1536, 1024, 2048, 1536)
for i in range(26):
    a = -np.pi / 2 + R.uniform(-1.05, 1.05); L = h * R.uniform(.55, .93) * (1 - abs(a + np.pi / 2) * .22); px, py = x + w / 2 + R.uniform(-60, 60), y + h * .99; k = R.uniform(-.2, .15)
    for j in range(22):
        u = j / 22; b = a + u * .55 * np.sign(a + np.pi / 2); px += np.cos(b) * L / 22; py += np.sin(b) * L / 22; l = 62 * np.sin(np.pi * (u * .85 + .12)) + 5
        for s in (1, -1): lisc((px, py), b + s * 1.0, l, 7, tuple(v * (1 + k) for v in (72, 114, 42)), False, .35)
# G: pnącze z liśćmi (poziomo)
x, y, w, h = ramka(0, 1536, 1024, 2048)
for q in range(3):
    py = y + h * (.2 + .3 * q); P = [(x + w * i / 60, py + 22 * np.sin(i * .5 + q)) for i in range(61)]; dr.line(P, fill=(84, 68, 40, 255), width=13)
    for i in range(1, 60):
        if R.random() < .82: a = R.uniform(.5, 2.6) * R.choice([1, -1]); lisc(P[i], a, R.uniform(70, 130), R.uniform(17, 28), (66, 108, 40), True, .4)
# H: mech / drobne listki
x, y, w, h = ramka(1024, 1536, 2048, 2048)
for i in range(1500): q = (x + 20 + R.random() * (w - 40), y + 20 + R.random() * (h - 40)); lisc(q, R.uniform(0, 6.28), R.uniform(30, 60), R.uniform(7, 13), (62 + R.integers(0, 24), 96 + R.integers(0, 28), 34), False)
im = np.asarray(atl.resize((AT, AT), Image.LANCZOS)).astype(float); a = im[..., 3] / 255; rgb = rozlej(im[..., :3], a > .5); sz_ = Szum(5); yy, xx = np.mgrid[0:AT, 0:AT]; pl = sz_.fbm(np.stack([xx.ravel(), yy.ravel(), np.zeros(AT * AT)], 1), 300., 5).reshape(AT, AT); rgb *= (1 + pl * .28)[..., None]; rgb += np.clip(pl - .25, 0, 1)[..., None] * [70, 40, 0]
ATLAS = np.dstack([np.clip(rgb, 0, 255), a * 255]).round().astype(np.uint8)
def kafel(f, n, w=1.0):     # bezszwowo: szum na torusie
    v, u = np.mgrid[0:n, 0:n] / n * 2 * np.pi; return f(np.stack([np.cos(u).ravel(), np.sin(u).ravel(), np.cos(v).ravel() * w, np.sin(v).ravel() * w], 1)).reshape(n, n)
def szum4(P, sk, z=0): return Szum(z).fbm(P[:, :3], sk, 4) * .6 + Szum(z + 9).fbm(P[:, [3, 1, 0]] + 5, sk, 4) * .6
n = 512; v, u = np.mgrid[0:n, 0:n] / n; g1 = kafel(lambda P: szum4(P, .8, 1), n); g2 = kafel(lambda P: szum4(P, .25, 2), n); br = np.abs(np.sin(np.pi * (u * 14 + g1 * 2.2))) ** .6 * .6 + np.abs(np.sin(np.pi * (v * 9 + g1 * 3 + g2))) ** .4 * .4
kora = np.clip((np.array([98, 80, 60]) * (.32 + .85 * br[..., None]) * (1 + g2[..., None] * .4)) + np.clip(g1 - .05, 0, 1)[..., None] * [10, 90, 0], 0, 255).astype(np.uint8)
n = 1024; g1 = kafel(lambda P: szum4(P, 1.1, 3), n); g2 = kafel(lambda P: szum4(P, .16, 4), n); g3 = kafel(lambda P: szum4(P, .06, 6), n); zi = np.array([92, 74, 50.]) * (.8 + .5 * g2 + .45 * g3)[..., None]; me = gl(-.02, .3, g1 + g2 * .5)[..., None]; zi = zi * (1 - me) + np.array([66, 82, 34.]) * (.85 + .7 * g3 + .3 * g2)[..., None] * me
zim = Image.fromarray(np.clip(zi, 0, 255).astype(np.uint8)); d2 = ImageDraw.Draw(zim)
dr = d2
for i in range(1500): q = (R.uniform(24, n - 24), R.uniform(24, n - 24)); lisc(q, R.uniform(0, 6.28), R.uniform(12, 34), R.uniform(2.5, 6), [(104, 80, 42), (78, 58, 34), (120, 98, 50), (72, 88, 38)][R.integers(4)], True, .4)
ZIEMIA = np.asarray(zim)

# ---------- siatki ----------
UV = dict(A=(0, 0, .25, .75), B=(.25, 0, .5, .75), C=(.5, 0, .75, .5), D=(.75, 0, 1, .5), E=(.5, .5, .75, .75), F=(.75, .5, 1, .75), G=(0, .75, .5, 1), H=(.5, .75, 1, 1))
class Roslina:
    def __init__(s): s.V, s.N, s.U, s.F, s.K, s.n = [], [], [], [], [], 0
    def lisc(s, p, kier, dl, sz, uv, opad=.9, seg=5, vee=.25, jas=1.0, skret=0.0):
        """wygięty liść: dwa paski w kształcie litery V, normalna lekko „kulista”, żeby zieleń miękko łapała światło"""
        kier = norm(np.array(kier, float)); bok = norm(np.cross(kier, [0, 1, 0]) if abs(kier[1]) < .98 else np.array([1., 0, 0])); q = np.array(p, float); d = kier.copy(); x0, y0, x1, y1 = UV[uv]; o = s.n
        for i in range(seg + 1):
            t = i / seg; g = norm(np.cross(bok, d)); b2 = norm(bok * np.cos(skret * t) + g * np.sin(skret * t))
            for k, xs in enumerate((-1, 0, 1)): s.V.append(q + b2 * xs * sz / 2 + g * (abs(xs) * vee * sz / 2)); s.N.append(norm(g * .8 + np.array([0, .7, 0]) + d * .25 * t + b2 * xs * .3)); s.U.append([x0 + (x1 - x0) * (xs + 1) / 2, y1 - (y1 - y0) * (.004 + .992 * t)]); s.K.append([jas * (.55 + .5 * t), t])
            q = q + d * dl / seg; d = norm(d + np.array([0, -opad / seg, 0]) * (.4 + 1.2 * t))
        for i in range(seg):
            for k in range(2): a = o + i * 3 + k; s.F += [[a, a + 1, a + 3], [a + 1, a + 4, a + 3]]
        s.n += (seg + 1) * 3; return q
    def rura(s, W, seg=8, uvr=(2, .5), jas=1.0, faza=0):
        P = np.array([w[:3] for w in W], float); r = [w[3] for w in W]; T = norm(np.gradient(P, axis=0)); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; o = s.n
        for i in range(len(P)):
            a0 = norm(np.cross(T[i], [0, 0, 1.0])); b0 = np.cross(T[i], a0)
            for k in range(seg + 1): a = k / seg * 2 * np.pi; nn = a0 * np.cos(a) + b0 * np.sin(a); s.V.append(P[i] + nn * r[i] * (1 + .12 * np.sin(a * 3 + faza + i))); s.N.append(nn); s.U.append([k / seg * uvr[0], L[i] * uvr[1]]); s.K.append([jas, 0])
        for i in range(len(P) - 1):
            for k in range(seg): a = o + i * (seg + 1) + k; b = a + seg + 1; s.F += [[a, a + 1, b], [a + 1, b + 1, b]]
        s.n += len(P) * (seg + 1)
    def tab(s): F = np.array(s.F); V = np.array(s.V); return V, F, np.array(s.N), np.array(s.U), np.array(s.K)
def wian(r, p, n, dl, sz, uv, wzn, rozrz=.25, opad=.9, **k):
    for i in range(n): a = i / n * 2 * np.pi * 2.618 + R.uniform(-.2, .2); e = wzn + R.uniform(-rozrz, rozrz); r.lisc(p, (np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)), dl * R.uniform(.8, 1.12), sz, uv, opad * R.uniform(.8, 1.25), skret=R.uniform(-.5, .5), jas=R.uniform(.8, 1.12), **k)
def drzewiasta(h):
    l, p = Roslina(), Roslina(); kr = R.uniform(-.25, .25, 2); W = [[kr[0] * t**2 * h * .3, h * t, kr[1] * t**2 * h * .3, (.21 - .09 * t) + .1 * (t < .06)] for t in np.linspace(0, 1, 7)]; p.rura(W, 8, (2, .6)); c = np.array(W[-1][:3]); wian(l, c, 13, 2.9, 1.15, 'A', .55, .15, 1.5, seg=6); wian(l, c - [0, .05, 0], 8, 2.7, 1.1, 'A', .08, .2, 1.3, seg=5); wian(l, c - [0, .15, 0], 6, 1.8, .9, 'A', -.75, .2, .5, seg=3); return l, p
def sagowiec():
    l, p = Roslina(), Roslina(); p.rura([[0, 0, 0, .26], [0, .35, 0, .27], [0, .75, 0, .2], [0, .85, 0, .08]], 9, (2, 1.2)); wian(l, [0, .8, 0], 16, 1.7, .62, 'B', .75, .25, .9, seg=4); wian(l, [0, .74, 0], 12, 1.7, .6, 'B', .2, .15, .8, seg=4); return l, p
def paproc(): l = Roslina(); wian(l, [0, .02, 0], 7, 1.25, .52, 'A', .95, .2, 1.7, seg=4); wian(l, [0, .02, 0], 5, 1.1, .5, 'A', .4, .2, 1.1, seg=4); return l, None
def wielki(): 
    l, p = Roslina(), Roslina()
    for i in range(8): a = i * 2.4 + R.uniform(-.3, .3); e = R.uniform(.7, 1.25); d = np.array([np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)]); L = R.uniform(.7, 1.5); p.rura([[0, 0, 0, .03], [*(d * L * .5), .024], [*(d * L), .016]], 4, (1, 1)); l.lisc(d * L, norm(d + np.array([0, -.35, 0])), R.uniform(.95, 1.35), R.uniform(.55, .75), 'C', 1.5, 5, .3, R.uniform(.85, 1.1))
    return l, p
def kepa(): 
    l = Roslina()
    for i in range(4): a = i * np.pi / 4; l.lisc([-np.cos(a) * .0, 0, 0], (np.cos(a + 1.57) * .22, 1, np.sin(a + 1.57) * .22), .62, .85, 'F', .35, 2, .0)
    return l, None
def skrzyp(h):
    l, p = Roslina(), Roslina(); p.rura([[0, 0, 0, .05], [.02, h * .5, 0, .042], [.05, h, .02, .012]], 5, (1, 2)); n = int(h / .24)
    for i in range(2, n):
        t = i / n; r = .5 * np.sin(np.pi * np.clip(t * .75 + .2, 0, 1)); c = np.array([.05 * t, h * t, .02 * t]); o = l.n; x0, y0, x1, y1 = UV['E']; f = R.uniform(0, 6)
        for k in range(4): a = f + k * np.pi / 2; l.V.append(c + [np.cos(a) * r * 1.4, .16 * r + R.uniform(-.03, .03), np.sin(a) * r * 1.4]); l.N.append([np.cos(a) * .4, .9, np.sin(a) * .4]); l.U.append([[x0, y0], [x1, y0], [x1, y1], [x0, y1]][k]); l.K.append([.75 + .3 * t, t])
        l.F += [[o, o + 1, o + 2], [o, o + 2, o + 3]]; l.n += 4
    return l, p
def olbrzym(h):
    l, p = Roslina(), Roslina(); kr = R.uniform(-.04, .04, 2); f = lambda t: np.array([kr[0] * h * t * t, h * t, kr[1] * h * t * t]); p.rura([[*f(t), .62 * (1 - t * .72) + .85 * np.exp(-t * 26)] for t in (0, .02, .05, .1, .22, .4, .6, .8, .95)], 11, (4, .25))
    for i in range(5): a = i * 1.257 + .3; p.rura([[np.cos(a) * 2.0, -.15, np.sin(a) * 2.0, .10], [np.cos(a) * 1.15, .22, np.sin(a) * 1.15, .2], [np.cos(a) * .5, 1.3, np.sin(a) * .5, .24]], 6, (1, .4))
    for i in range(15):
        t = R.uniform(.42, .96); a = i * 2.4; e = R.uniform(-.05, .5); L = (1 - t) * 6 + 2.2; d = np.array([np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)]); c = f(t); p.rura([[*c, .12], [*(c + d * L * .55), .07], [*(c + d * L + [0, .25, 0]), .03]], 4, (1, .5))
        for j in range(6): u = R.uniform(.35, 1.02); b = a + R.uniform(-1.2, 1.2); l.lisc(c + d * L * u, (np.cos(b), R.uniform(-.15, .55), np.sin(b)), R.uniform(2.0, 3.1), R.uniform(1.2, 1.7), 'D', .8, 3, .3, R.uniform(.75, 1.1))
    for i in range(6): a = R.uniform(0, 6.28); t = R.uniform(.4, .75); q = f(t) + [np.cos(a) * 1.6, 0, np.sin(a) * 1.6]; pnacze(l, q, R.uniform(4, 7.5))
    return l, p
def pnacze(l, q, L):
    o = l.n; x0, y0, x1, y1 = UV['G']; b = R.uniform(0, 3.14); d = np.array([np.cos(b), 0, np.sin(b)]) * .32; r = R.integers(3); v0, v1 = y0 + (y1 - y0) * (r / 3 + .03), y0 + (y1 - y0) * ((r + 1) / 3 - .02)
    for i in range(6): t = i / 5; c = q + [.12 * np.sin(t * 5), -L * t, .12 * np.cos(t * 4)]; l.V += [c - d, c + d]; l.N += [[0, .6, .8], [0, .6, .8]]; l.U += [[x0 + (x1 - x0) * t * .98, v0], [x0 + (x1 - x0) * t * .98, v1]]; l.K += [[.8, .3 * t]] * 2
    for i in range(5): a = o + i * 2; l.F += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
    l.n += 12
def kloda():
    p, l = Roslina(), Roslina(); p.rura([[-2.6, .3, 0, .05], [-2.55, .32, 0, .36], [-.8, .34, .1, .34], [1.0, .3, 0, .3], [2.6, .26, -.15, .25], [2.65, .26, -.15, .04]], 10, (3, .5)); [l.lisc([x, .55, R.uniform(-.1, .1)], (R.uniform(-.6, .6), .8, R.uniform(-.9, .9)), .55, .3, 'A', 1.4, 3) for x in np.linspace(-2, 2, 9)]; return l, p
ROS = dict(drzewiasta1=drzewiasta(4.6), drzewiasta2=drzewiasta(6.6), sagowiec=sagowiec(), paproc=paproc(), wielki=wielki(), kepa=kepa(), skrzyp=skrzyp(3.4), olbrzym1=olbrzym(17), olbrzym2=olbrzym(23), kloda=kloda())
def skaly():
    b = Bryla(); 
    for i in range(7): b.plus(Elips(R.uniform(-.35, .35, 3) * [1, .5, 1], R.uniform(.3, .55, 3), obr(*R.uniform(0, 180, 3))), .06)
    V, F, _ = siatka(b, (-1.1, -1, -1.1), (1.1, 1, 1.1), .05); V, F = odchudz(V, F, 420); return V, F
if __name__ == '__main__':
    g = Glb(); i = g.obraz(Image.fromarray(ATLAS), 'WEBP', 88); k = g.obraz(kora, 'WEBP', 86); z = g.obraz(ZIEMIA, 'WEBP', 86); ml = g.material(name='liscie', pbrMetallicRoughness=dict(baseColorTexture=dict(index=i), metallicFactor=0), alphaMode='MASK', alphaCutoff=.5, doubleSided=True); mk = g.material(name='kora', pbrMetallicRoughness=dict(baseColorTexture=dict(index=k), metallicFactor=0)); mz = g.material(name='ziemia', pbrMetallicRoughness=dict(baseColorTexture=dict(index=z), metallicFactor=0)); s = 0
    for n, (l, p) in ROS.items():
        for r, m, d in ((l, ml, 'L'), (p, mk, 'P')):
            if r and r.n: V, F, N, U, K = r.tab(); g.siatka(n + '_' + d, V, F, m, N, U, np.c_[K, np.zeros(len(K))]); print(n, d, len(F))
    V, F = skaly(); g.siatka('skala_P', V, F, mk, normalne(V, F), V[:, [0, 2]] * .6 + V[:, [1, 1]] * .3, np.tile([1., 0, 0], (len(V), 1))); q = np.array([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1.]]); g.siatka('ziemia', q, np.array([[0, 3, 2], [0, 2, 1]]), mz, np.tile([0, 1., 0], (4, 1)), q[:, [0, 2]]); g.zapisz(sys.argv[1]); Image.fromarray(ATLAS).save(sys.argv[2]) if len(sys.argv) > 2 else None
