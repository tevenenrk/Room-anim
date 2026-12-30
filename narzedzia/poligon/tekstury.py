# Poligon, krok 4: faktury materiałów (liczone, bez zdjęć), każda powtarza się bez szwu. Dwa paski po 12 warstw 512 × 512:
# ulica_a.webp: barwa jako mnożnik (0,5 = bez zmian), ulica_b.webp: normalna x, y i gładkość w niebieskim, ulica_c.webp: zagłębienia (fugi)
# python tekstury.py <assets/poligon>
import sys, os, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
N = 512; rng = np.random.default_rng(3); Y, X = np.mgrid[0:N, 0:N] / N
def szum(b, lo=0, an=1.0):      # szum okresowy o widmie 1/f^b; lo: najniższa częstotliwość, an: rozciągnięcie w pionie
    fx, fy = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N); f = np.hypot(fx, fy * an); f[0, 0] = 1; A = f ** (-b); A[f < lo] = 0; A[0, 0] = 0; z = np.fft.ifft2(A * np.exp(2j * np.pi * rng.random((N, N)))).real; return z / z.std()
def gl(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
roz = lambda h, s: gaussian_filter(h, s, mode='wrap')
def siatka_cegiel(nx, ny, fuga, przes=.5, drg=0.0, r=.0):      # odległość do fugi (ułamek obrazka), numer cegły
    y = Y * ny; j = np.floor(y).astype(int); x = X * nx + (j % 2) * przes; i = np.floor(x).astype(int) % nx; id_ = (j * nx + i) % (nx * ny); ox = rng.normal(0, drg, nx * ny)[id_]; oy = rng.normal(0, drg, nx * ny)[id_]; fx, fy = (x % 1 - .5 + ox) / nx, (y % 1 - .5 + oy) / ny; a, b = .5 / nx - fuga / 2, .5 / ny - fuga / 2; qx, qy = np.abs(fx) - a + r, np.abs(fy) - b + r; return -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r), id_
W = []      # warstwy: barwa (3 kanały wokół 1), wysokość w metrach, gładkość, zagłębienia, rozmiar w metrach
def dodaj(rozm, kol, h, gla, zag=None):
    kol = np.broadcast_to(kol if np.ndim(kol) == 3 else np.repeat(np.broadcast_to(kol, (N, N))[..., None], 3, 2), (N, N, 3)); W.append((rozm, kol, h, np.broadcast_to(gla, (N, N)), np.ones((N, N)) if zag is None else zag))
g1, g2, m1, m2 = szum(.2, 40), szum(.6, 14), szum(1.6), szum(2.2)
dodaj(2., 1 + .035 * m1 + .025 * g1 + .02 * g2, .0011 * roz(g1, .7) * 2 + .0012 * roz(g2, 1), .05, np.clip(1 + .10 * roz(g1, .8), .7, 1))      # 0 tynk drobny
dodaj(2., 1 + .03 * m2 + .010 * g1, .0003 * roz(g1, 1) * 2 + .0009 * szum(1.8, 3), .10)      # 1 tynk gładki
d, i = siatka_cegiel(8, 28, .0050, .5, .012, .0022); c = gl(0, .0032, d); t = rng.normal(0, 1, 224)[i]; t2 = rng.random(224)[i]; kb = np.stack([1 + .13 * t, 1 + .17 * t - .05 * (t2 > .8), 1 + .18 * t], 2) * (1 - .22 * (t2 > .9))[..., None] * (1 + .06 * g2 + .05 * g1)[..., None]; fu = np.array([1.10, 1.55, 1.75]) * (1 + .06 * g1)[..., None]
dodaj(2.08, kb * c[..., None] + fu * (1 - c[..., None]), .006 * c + .0009 * roz(g1, .8) * c + .0006 * g2, .06, .62 + .38 * c)      # 2 cegła
s = szum(1.1, 2, 3.0); dodaj(2., np.stack([1 + .06 * s + .03 * g1, 1 + .06 * s + .03 * g1, 1 + .05 * s + .03 * g1], 2), .0007 * roz(g1, .8) * 2 + .001 * roz(s, 2), .08)      # 3 piaskowiec
v = szum(1.0, 6, .06); dodaj(1., 1 + .035 * v + .015 * m1, .00025 * v, .42)      # 4 drewno malowane
dodaj(1., 1 + .05 * m1 + .03 * g2, .0001 * g2, .60)      # 5 metal
nx, ny = 8, 6; j = np.floor(Y * ny); xx = (X * nx + (j % 2) * .5); ii = (np.floor(xx) % nx + j * nx).astype(int); fx, fy = xx % 1, (Y * ny) % 1; t = rng.normal(0, 1, nx * ny)[ii]; hh = .035 * np.sin(np.pi * np.clip(fx * 1.05, 0, 1)) ** .7 + .030 * (1 - fy); zg = gl(0, .07, fx) * gl(1, .95, fx) * gl(0., .10, 1 - fy + .02)
dodaj(2., np.stack([1 + .10 * t, 1 + .12 * t, 1 + .12 * t], 2) * (1 + .05 * m1 + .05 * g1)[..., None], hh + .0006 * g1, .12, .45 + .55 * zg)      # 6 dachówka
d, i = siatka_cegiel(8, 10, .0022, .5, .01); t = rng.normal(0, 1, 80)[i]; c = gl(0, .002, d); fy = (Y * 10) % 1; dodaj(2., (1 + .13 * t + .05 * g2) * (.6 + .4 * c), .008 * (1 - fy) + .003 * c + .0008 * g2, .30, .5 + .5 * c)      # 7 łupek
z1, z2 = szum(.3, 30), szum(.4, 60); dodaj(1., 1 + .10 * np.tanh(z1 * 1.3) + .09 * np.tanh(z2), .0006 * z1, .22)      # 8 granit
d, i = siatka_cegiel(4, 4, .0035, .5, .004, .003); t = rng.normal(0, 1, 16)[i]; c = gl(0, .0028, d); dodaj(2., (1 + .07 * t + .035 * z1 + .05 * m1)[..., None] * np.array([1, 1, 1.]) * (.50 + .50 * c)[..., None], .005 * c + .0006 * z1 + .0016 * t * c, .16, .55 + .45 * c)      # 9 płyty 50 × 50
d, i = siatka_cegiel(16, 16, .0075, .5, .045, .010); t = rng.normal(0, 1, 256)[i]; t2 = rng.normal(0, 1, 256)[i]; c = gl(-.001, .010, d); dodaj(1.6, np.stack([1 + .085 * t + .02 * t2, 1 + .085 * t, 1 + .085 * t - .02 * t2], 2) * (1 + .06 * z1)[..., None] * (.42 + .58 * c)[..., None], .012 * np.sqrt(np.clip(d / .022, 0, 1)) + .0008 * g2, .20, .42 + .58 * c)      # 10 kostka
zz = rng.random((N, N)); zz = roz(zz, 1.3); zz = (zz - zz.mean()) / zz.std(); p = szum(1.9, 1); dodaj(2., 1 + .15 * np.tanh(zz) + .07 * p, .0022 * zz + .0008 * z1, .12, np.clip(1 + .16 * zz, .6, 1))      # 11 asfalt
A, Bm, C = [], [], []
for rozm, kol, h, gla, zag in W:
    q = N / rozm; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * q; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * q; n = np.stack([-gx, -gy, np.ones_like(gx)], 2); n /= np.linalg.norm(n, axis=2)[..., None]
    A.append(np.clip(kol / kol.mean((0, 1)) * .5, 0, 1)); Bm.append(np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(gla, 0, 1)], 2)); C.append(zag)
z = lambda n, a, q: (Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{sys.argv[1]}/{n}.webp', quality=q, method=6), print(n, os.path.getsize(f'{sys.argv[1]}/{n}.webp')))
z('ulica_a', np.concatenate(A)[::1], 84); z('ulica_b', np.concatenate(Bm), 88); z('ulica_c', np.concatenate(C), 70); print([w[0] for w in W])
