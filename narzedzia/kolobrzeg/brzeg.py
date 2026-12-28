# Złączenia arkuszy, część druga: odległość od brzegu (czerwony kanał mapa.webp). Każdy arkusz liczył ją tylko ze swojego kawałka wody,
# i nie widział brzegu za swoją granicą, więc w porcie, na styku arkuszy, głębia urywała się prostą kreską. Tu liczy się raz dla wszystkich czterech arkuszy naraz
# i poprawia tylko te miejsca, gdzie arkusz się mylił (blisko brzegu zostaje dokładniejsza wartość z kroku „swiatlo”). python brzeg.py <assets/kolobrzeg> (raz, po szwy.py)
import sys, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
W = sys.argv[1]; K = ['', '1/', '2/', '3/']; SR = [(0, 0), (0, -1000), (-1100, -1000), (-1100, 0)]; SX, SZ = 1100, 1000; X0, Z0 = -1650, -1500
I = [np.array(Image.open(f'{W}/{k}mapa.webp').convert('RGB')) for k in K]; h, w = I[0].shape[:2]; assert (w, h) == (SX, SZ)
gdzie = [(slice(z - SZ // 2 - Z0, z + SZ // 2 - Z0), slice(x - SX // 2 - X0, x + SX // 2 - X0)) for x, z in SR]; R = np.zeros((2 * SZ, 2 * SX), 'f4')
for i, g in zip(I, gdzie): R[g] = i[..., 0]
woda = R >= 128; wod = distance_transform_edt(woda); odw = distance_transform_edt(~woda); N = np.where(woda, 128 + np.clip(wod - .5, 0, 63) * 2, 128 - np.clip(odw - .5, 0, 63) * 2)
P = np.where(np.abs(N - R) > 3, N, R); print('poprawione piksele', int((P != R).sum()), 'największa różnica', float(np.abs(P - R).max()))
for k, i, g in zip(K, I, gdzie):
    if (P[g] != i[..., 0]).any(): i[..., 0] = np.clip(P[g] + .5, 0, 255).astype('u1'); Image.fromarray(i).save(f'{W}/{k}mapa.webp', quality=92, method=6)
