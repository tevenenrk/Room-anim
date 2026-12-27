# Kolory gruntu Kołobrzegu (1 m na piksel) namalowane z klas podłoża: piasek mokry przy wodzie, wydma, trawniki, boiska według dyscypliny.
import numpy as np, shapely; from scipy.ndimage import gaussian_filter; from PIL import Image
def maluj(kl, rast, plan, Q, woda, wod, odw, odb, rng, WY, T):
    H, W = woda.shape; r = lambda s: (lambda a: a / a.std())(gaussian_filter(rng.standard_normal((H // 2, W // 2)), s)); n1, n2, n3 = r(1.2), r(6), r(26); G = np.zeros((H // 2, W // 2, 3), np.float32); G[:] = (102, 112, 62); d = lambda a: a[::2, ::2]
    KOL = dict(plaza=(214, 196, 152), wydma=(176, 168, 118), las=(74, 78, 46), trawa=(104, 118, 62), ogrodki=(96, 104, 58), ogrod=(98, 116, 62), park=(96, 112, 60), laka=(122, 124, 72), przemysl=(134, 130, 121), podworze=(142, 135, 122), opaska=(134, 128, 117), plac_zabaw=(190, 166, 118), boisko=(92, 126, 62), tartan=(158, 72, 52), nabrzeze=(150, 146, 136), glazy=(128, 122, 112))
    zi = {'las': .10, 'trawa': .06, 'ogrodki': .16, 'ogrod': .12, 'park': .08, 'laka': .12, 'wydma': .10, 'plaza': .025, 'podworze': .05, 'przemysl': .07}
    for n, g in kl.items():
        if n not in KOL or g.is_empty: continue
        m = d(rast(g)); z = zi.get(n, .03); c = np.array(KOL[n], np.float32) * (1 + z * (.6 * n1 + .8 * n2))[..., None]
        if z >= .06 and n != 'przemysl': c = c + np.stack([14 * np.clip(n3, 0, 2), 8 * np.clip(n3, 0, 2), -4 * np.clip(n3, 0, 2)], -1)      # przesuszone płaty
        if n == 'plaza': w = np.clip(1 - d(odw) / 9, 0, 1)[..., None]; c = c * (1 - .34 * w) + np.array([-6, -2, 6]) * w; s = np.clip((d(odw) - 28) / 30, 0, 1)[..., None] * np.clip(n2, 0, 1)[..., None]; c = c * (1 - .25 * s) + np.array(KOL['wydma']) * .25 * s
        G = np.where(m[..., None], c, G)
    for b in plan['boiska']:      # barwy nawierzchni
        p = shapely.Polygon(b['ob'][0], b['ob'][1:]); s, sp = b['s'] or '', b['sport'] or ''
        if b['k'] == 'playground': c = (196, 172, 124) if 'sand' in s else (150, 92, 70)
        elif 'sand' in s or 'beach' in sp: c = (214, 194, 146)
        elif 'grass' in s or 'soccer' in sp and 'paved' not in s: c = (86, 128, 58)
        elif b['k'] == 'track' and ('athletics' in sp or 'running' in sp): c = (166, 70, 50)
        elif 'tennis' in sp: c = (174, 92, 58)
        elif 'archery' in sp: c = (92, 122, 62)
        elif 'skate' in sp: c = (146, 144, 138)
        elif 'ice' in sp: c = (70, 112, 142)
        elif 'basketball' in sp or 'tartan' in s: c = (150, 74, 56)
        else: c = (70, 116, 84)
        m = d(rast(p.buffer(.4))); G = np.where(m[..., None], np.array(c, np.float32) * (1 + .03 * n1 + .03 * n2)[..., None], G)
        if 'soccer' in sp and p.area > 2500:      # pasy po kosiarce
            q = np.array(p.minimum_rotated_rectangle.exterior.coords); e = q[1] - q[0]; f = q[2] - q[1]; e = e if np.hypot(*e) > np.hypot(*f) else f; e = e / np.hypot(*e); z, x = np.mgrid[0:H // 2, 0:W // 2]; t = ((x - W / 4) * e[0] + (z - H / 4) * e[1]) / 11; G = np.where((m & (np.floor(t) % 2 > .5))[..., None], G * .88, G)
        if 'multi' in sp and 'ice' not in sp and p.area > 300: m2 = d(rast(p.buffer(-3))); G = np.where(m2[..., None], np.array((86, 132, 96) if 'paved' in s else (76, 116, 90), np.float32) * (1 + .03 * n1)[..., None], np.where(m[..., None], np.array((160, 72, 54), np.float32) * (1 + .03 * n1)[..., None], G))
    G *= (1 - .10 * np.clip(1 - d(odb) / 3, 0, 1))[..., None]; Image.fromarray(np.clip(G, 0, 255).astype(np.uint8)).save(f'{WY}/grunt.webp', quality=88, method=6)
