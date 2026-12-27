# Białe linie na boiskach, bieżniach i miejscach postojowych. Każda linia to prostokąt (x, y, z, kąt, długość, szerokość).
import math, numpy as np, shapely
def dodaj(BO, ZN, T, px, wk):
    def linia(a, b, s=.12):
        l = math.dist(a, b); x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if l > .2 and wk(x, z): ZN.append((x, float(T[px(x, z)]) + .05, z, math.atan2(b[1] - a[1], b[0] - a[0]), l, s))
    def lam(P, s=.12): [linia(a, b, s) for a, b in zip(P[:-1], P[1:])]
    for b in BO:
        p = shapely.Polygon(b['ob'][0]); sp = b['sport'] or ''
        if b['k'] == 'playground' or 'skate' in sp or 'archery' in sp: continue
        q = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e, f = q[1] - q[0], q[2] - q[1]
        if np.hypot(*e) < np.hypot(*f): q = np.roll(q, -1, 0); e, f = q[1] - q[0], q[2] - q[1]
        l, w = np.hypot(*e), np.hypot(*f); e, f, c = e / l, f / w, q.mean(0); Q = lambda a, d: tuple(c + e * a + f * d)
        if b['k'] == 'track':
            if p.area > 900 or len(b['ob']) > 1:      # tory: obrysy przesunięte do środka
                g = shapely.Polygon(b['ob'][0], b['ob'][1:])
                for k in range(0, 7):
                    h = g.buffer(-.15 - 1.22 * k)
                    for r in shapely.get_parts(h): lam(list(r.exterior.simplify(.15).segmentize(9).coords), .09) if r.geom_type == 'Polygon' and r.exterior.length > 60 else None
            continue
        if p.area < 120 or p.area / (l * w) < .8: continue
        L, W = l / 2 - .8, w / 2 - .8; ram = lambda a0, a1, d0, d1, s: lam([Q(a0, d0), Q(a1, d0), Q(a1, d1), Q(a0, d1), Q(a0, d0)], s); kolo = lambda a, d, r, s, t0=0, t1=2 * math.pi, n=14: lam([Q(a + r * math.cos(t0 + (t1 - t0) * i / n), d + r * math.sin(t0 + (t1 - t0) * i / n)) for i in range(n + 1)], s)
        if 'ice' in sp: L -= 1; W -= 1
        if 'soccer' in sp and p.area > 2500:
            L, W = min(L, 52.5), min(W, 34); s = .16; ram(-L, L, -W, W, s); linia(Q(0, -W), Q(0, W), s); kolo(0, 0, 9.15, s)
            for z in (-1, 1): ram(z * (L - 16.5), z * L, -20.2, 20.2, s) if W > 21 else None; ram(z * (L - 5.5), z * L, -9.2, 9.2, s); kolo(z * (L - 11), 0, 9.15, s, *((-.92, .92) if z < 0 else (math.pi - .92, math.pi + .92)), 6)
        elif 'tennis' in sp:
            n = max(1, round(w / 17)) if w > 24 else 1
            for i in range(n):
                d0 = (i + .5) / n * w - w / 2; g = lambda a, d: Q(a, d0 + d); A, D = 11.9, 5.5
                for a, d1, a2, d2 in ((-A, -D, A, -D), (-A, D, A, D), (-A, -4.1, A, -4.1), (-A, 4.1, A, 4.1), (-A, -D, -A, D), (A, -D, A, D), (-6.4, -4.1, -6.4, 4.1), (6.4, -4.1, 6.4, 4.1), (-6.4, 0, 6.4, 0), (0, -D, 0, D)): linia(g(a, d1), g(a2, d2), .1)
        else:
            ram(-L, L, -W, W, .12); linia(Q(0, -W), Q(0, W), .12); kolo(0, 0, min(3, W * .4), .12, n=10)
            if 'basket' in sp or 'multi' in sp:
                for z in (-1, 1): ram(z * (L - 5.8), z * L, -2.4, 2.4, .1); kolo(z * (L - 1.6), 0, min(6.5, W * .9), .1, *((-1.5, 1.5) if z < 0 else (math.pi - 1.5, math.pi + 1.5)), 9)
