# Złączenia arkuszy: światło nieba (niebo.webp) i blask lamp (zielony kanał mapa.webp) i ziarno gruntu ze zdjęcia (niebieski) każdy arkusz liczy tylko ze swoich drzew i lamp, więc na granicy powstawała prosta krawędź.
# Tu w pasie 10 m po obu stronach przechodzą płynnie we wspólną wartość: ciemniejsze niebo, jaśniejsza lampa, średnie ziarno. python szwy.py <assets/kolobrzeg> (raz, po kroku „swiatlo”)
import os, sys, numpy as np
from PIL import Image
W = sys.argv[1]; K = ['', '1/', '2/', '3/']; KX = [(3, 0), (2, 1)]; KZ = [(1, 0), (2, 3)]      # pary: zachodni–wschodni, północny–południowy
ZAKR = {}      # wspólny kawałek granicy, gdy arkusze są przesunięte: (od, do) w ułamkach długości każdego z pary
if os.environ.get('MIASTO') == 'prenzlau': KX = [(0, 1), (2, 3), (1, 3)]; KZ = [(2, 1)]; p = 160 / 1580; ZAKR = {(2, 3): (p, 1, 0, 1 - p), (1, 3): (0, p, 1 - p, 1)}
def zszyj(L, f, n):
    for os, pary in ((1, KX), (0, KZ)):
        for a, b in pary:
            A, B = (np.swapaxes(L[i], 0, 1) if os else L[i] for i in (a, b)); z = ZAKR.get((a, b), (0, 1, 0, 1)); m = A.shape[1]; A = A[:, round(z[0] * m):round(z[1] * m)]; B = B[:, round(z[2] * m):round(z[3] * m)]; w = (1 - np.arange(n) / n)[:, None]; p, q = A[-n:][::-1].copy(), B[:n].copy(); m = f(p, q); A[-n:] = (p + w * (m - p))[::-1]; B[:n] = q + w * (m - q)
I = [np.array(Image.open(f'{W}/{k}niebo.webp').convert('RGB')).astype('f4') for k in K]; N = [i[..., 0].copy() for i in I]; zszyj(N, np.minimum, 20)
for k, n in zip(K, N): Image.fromarray(np.clip(n + .5, 0, 255).astype('u1')).convert('RGB').save(f'{W}/{k}niebo.webp', quality=90, method=6)
I = [np.array(Image.open(f'{W}/{k}mapa.webp').convert('RGB')).astype('f4') for k in K]; N = [i[..., 1].copy() for i in I]; zszyj(N, np.maximum, 10); Z = [i[..., 2].copy() for i in I]; zszyj(Z, lambda p, q: (p + q) / 2, 24)
for k, i, n, z in zip(K, I, N, Z): i[..., 1] = n; i[..., 2] = z; Image.fromarray(np.clip(i + .5, 0, 255).astype('u1')).save(f'{W}/{k}mapa.webp', quality=92, method=6)
print('zszyte')
