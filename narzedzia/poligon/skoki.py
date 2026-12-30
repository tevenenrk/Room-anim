# Ruchy, których nie ma w nagraniach CMU albo które muszą pasować do wody, krawędzi i spadochronu: ułożone na tym samym szkielecie i zapisane w tym samym układzie.
# Umowa: korzeń leży 0,93 m pod biodrami także w wodzie i w powietrzu, więc przejścia między ruchami nie podrzucają ciała.
import numpy as np
from scipy.spatial.transform import Rotation as Rot
nor = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
RX = lambda a: Rot.from_euler('x', a, degrees=True).as_matrix(); RY = lambda a: Rot.from_euler('y', a, degrees=True).as_matrix(); RZ = lambda a: Rot.from_euler('z', a, degrees=True).as_matrix()
def rama(d, n): y = -nor(d); x = nor(n - y * np.dot(n, y)); return np.stack([x, y, np.cross(x, y)], -1)
ROD = dict(brzuch='miednica', klatka='brzuch', szyja='klatka', glowa='szyja')
class Szkielet:
    def __init__(s, G): s.G = G; s.kostka = G['stopaL'][1]; s.L = np.linalg.norm(G['kolanoL'] - G['udoL']) + np.linalg.norm(G['stopaL'] - G['kolanoL']); s.bio = (G['udoL'] + G['udoP']) / 2
    # B: środek bioder; M, K, S, H: obroty miednicy, klatki, szyi, głowy; rL, rP: dłoń (punkt) i łokieć (kierunek); nL, nP: kostka (punkt) i kolano (kierunek); st: obrót stopy w dół
    def poza(s, B, M, K, H, rL, rP, nL, nP, S=None, st=(0, 0), bark=(0, 0), dl=(0, 0)):
        G = s.G; O = {'miednica': M, 'klatka': K, 'brzuch': M @ Rot.from_rotvec(Rot.from_matrix(M.T @ K).as_rotvec() * .5).as_matrix(), 'glowa': H}; O['szyja'] = S if S is not None else K @ Rot.from_rotvec(Rot.from_matrix(K.T @ H).as_rotvec() * .45).as_matrix()
        P = {'miednica': np.asarray(B, float) - M @ (s.bio - G['miednica'])}
        for k in ('brzuch', 'klatka'): P[k] = P[ROD[k]] + O[ROD[k]] @ (G[k] - G[ROD[k]])
        for i, (j, zn, r, n) in enumerate((('L', 1, rL, nL), ('P', -1, rP, nP))):
            b = K @ RZ(zn * bark[i]); O['bark' + j] = b; pb = P['klatka'] + K @ (G['bark' + j] - G['klatka']); A = pb + b @ (G['ramie' + j] - G['bark' + j]); e1 = G['lokiec' + j] - G['ramie' + j]; e2 = G['dlon' + j] - G['lokiec' + j]; d1, d2 = s.ik(A, r[0], r[1], np.linalg.norm(e1), np.linalg.norm(e2)); n1 = np.cross(d1, d2); en = np.cross(e1, e2)
            O['ramie' + j] = rama(d1, n1) @ rama(e1, en).T; lo = rama(d2, n1) @ rama(e2, en).T; O['lokiec' + j] = lo; O['dlon' + j] = lo @ RZ(-zn * dl[i])
            U = P['miednica'] + M @ (G['udo' + j] - G['miednica']); u1 = G['kolano' + j] - G['udo' + j]; u2 = G['stopa' + j] - G['kolano' + j]; ox = np.array([1., 0, 0]); d1, d2 = s.ik(U, n[0], n[1], np.linalg.norm(u1), np.linalg.norm(u2)); c = np.cross(d1, d2); c = c if np.linalg.norm(c) > .12 else M @ ox
            O['udo' + j] = rama(d1, c) @ rama(u1, ox).T; O['kolano' + j] = rama(d2, c) @ rama(u2, ox).T; O['stopa' + j] = O['kolano' + j] @ RX(st[i]); O['noski' + j] = O['stopa' + j]
        return O, np.array([B[0], B[1] - s.kostka, B[2]]) / s.L
    def ik(s, A, T, pol, l1, l2):
        v = np.asarray(T, float) - A; d = np.linalg.norm(v); a = v / (d + 1e-9); d = np.clip(d, abs(l1 - l2) + .06, (l1 + l2) * .992); x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = np.sqrt(max(1e-6, l1 * l1 - x * x)); p = np.asarray(pol, float); p = nor(p - a * np.dot(p, a)); E = a * x + p * h; return nor(E), nor(a * d - E)
    def bar(s, K, B, M, zn, b=0):      # gdzie jest bark przy tej pozie
        G = s.G; j = 'L' if zn > 0 else 'P'; p = np.asarray(B, float) - M @ (s.bio - G['miednica']); br = M @ Rot.from_rotvec(Rot.from_matrix(M.T @ K).as_rotvec() * .5).as_matrix(); p = p + M @ (G['brzuch'] - G['miednica']) + br @ (G['klatka'] - G['brzuch']) + K @ (G['bark' + j] - G['klatka']); return p + K @ RZ(zn * b) @ (G['ramie' + j] - G['bark' + j])
    def bio_(s, B, M, zn): G = s.G; return np.asarray(B, float) + M @ (G['udoL' if zn > 0 else 'udoP'] - s.bio)
    def noga(s, B, M, zn, ud, ko, bok=0, dl=1.0):      # stopa z kątów: udo w przód (stopnie, względem miednicy), zgięcie kolana, odwiedzenie
        G = s.G; l1 = np.linalg.norm(G['kolanoL'] - G['udoL']); l2 = np.linalg.norm(G['stopaL'] - G['kolanoL']); U = s.bio_(B, M, zn); R = M @ RZ(zn * bok) @ RX(-ud); d1 = R @ np.array([0, -1., 0]); d2 = R @ RX(ko) @ np.array([0, -1., 0]); return U + d1 * l1 + d2 * l2 * dl, M @ RZ(zn * bok) @ RX(-ud) @ np.array([0, 0, 1.])
def klucze(u, T):      # gładkie przejście przez podane chwile; T: [(u, wartości…)…]
    from scipy.interpolate import PchipInterpolator as PI
    X = [t[0] for t in T]; Y = np.array([np.atleast_1d(np.asarray(t[1], float)) for t in T]); r = PI(X, Y, axis=0)(u); return r if r.shape[-1] > 1 else r[..., 0]
W93 = .93
# droga korzenia względem krawędzi przy wspinaniu [u, wysokość, w przód]; ta sama tabela jest w src/makieta/akro.js
WSP = [(0, -1.93, -.36), (.16, -1.86, -.35), (.50, -.98, -.33), (.70, -.50, -.10), (.86, -.14, .16), (1, 0, .30)]
def klipy(G0):
    s = Szkielet(G0); O = []; sin, cos, pi = np.sin, np.cos, np.pi
    def dodaj(n, F, okres=0): O.append((n, F, okres))
    # spadanie: ręce szukają równowagi, nogi przebierają
    F = []
    for i in range(37):
        f = i / 36 * 2 * pi; B = [0, W93, 0]; M = RX(-6) @ RZ(3 * sin(f)); K = M @ RX(12) @ RY(8 * sin(f)); H = K @ RX(16); r = []
        for zn, g in ((1, f), (-1, f + 2.5)): A = s.bar(K, B, M, zn, 14); r.append((A + np.array([zn * (.40 + .06 * cos(g)), .20 + .16 * sin(g), .10 + .20 * cos(g)]), np.array([zn * .7, -.5, -.6])))
        n = [s.noga(B, M, zn, 34 + 24 * sin(g), 56 + 22 * cos(g), 9) for zn, g in ((1, f), (-1, f + pi))]; F.append(s.poza(B, M, K, H, *r, *n, st=(22, 22), bark=(14, 14), dl=(-10, -10)))
    dodaj('spada', F, 36)
    # skok do wody na głowę: ciało proste, ręce nad głową; pochylenie nadaje gra
    F = []
    for i in range(3):
        B = [0, W93, 0]; M = RX(4); K = RX(-3); H = RX(16); r = []
        for zn in (1, -1): A = s.bar(K, B, M, zn, 26); r.append((np.array([zn * .035, A[1] + .52, .07]), np.array([zn, .1, .25])))
        F.append(s.poza(B, M, K, H, *r, *[s.noga(B, M, zn, 0, 4, -2) for zn in (1, -1)], st=(48, 48), bark=(26, 26)))
    dodaj('nur', F)
    # lot ciałem w dół (jak skoczek): brzuch do ziemi, plecy wygięte, ręce i łydki na wietrze
    F = []
    for i in range(61):
        f = i / 60 * 2 * pi; B = [0, W93, 0]; M = RX(94 + 2 * sin(f)) @ RY(3 * sin(f + 1)); K = RX(72 + 2 * sin(f)) @ RY(3 * sin(f + 1)); H = RX(34 + 3 * sin(f)); r = []
        for zn in (1, -1): g = f * 3 + zn; A = s.bar(K, B, M, zn, 6); r.append((A + np.array([zn * (.30 + .02 * sin(g)), .15 + .03 * cos(g * 1.0), .27 + .02 * sin(g)]), np.array([zn, -.05, -.25])))
        n = [s.noga(B, M, zn, -9 + 3 * sin(f * 2 + zn), 52 + 5 * sin(f * 3 + zn * 1.4), 15) for zn in (1, -1)]; F.append(s.poza(B, M, K, H, *r, *n, st=(30, 30), bark=(6, 6), dl=(-14, -14)))
    dodaj('lotc', F, 60)
    # pod spadochronem: ręce na uchwytach sterowniczych, nogi zwisają
    F = []
    for i in range(91):
        f = i / 90 * 2 * pi; B = [0, W93, 0]; M = RX(-9 + 1.5 * sin(f)); K = RX(-3 + 1.5 * sin(f)) @ RZ(1.5 * sin(f)); H = RX(6) @ RY(7 * sin(f)); r = []
        for zn in (1, -1): A = s.bar(K, B, M, zn, 16); r.append((A + np.array([zn * .13, .33 + .015 * sin(f * 2 + zn), .10]), np.array([zn * 1., -.35, .15])))
        n = [s.noga(B, M, zn, 17 + 5 * sin(f + zn * .8), 30 + 6 * sin(f + zn * .8 - .6), 4) for zn in (1, -1)]; F.append(s.poza(B, M, K, H, *r, *n, st=(24, 24), bark=(16, 16)))
    dodaj('spad', F, 90)
    # kraul: tułów kołysze się na boki, ręka nad wodą zgięta w łokciu, pod wodą ciągnie do biodra; oddech na lewą stronę
    F = []; T = 40
    TOR = [(0, (.13, -.04, .60)), (.12, (.14, -.14, .60)), (.30, (.16, -.46, .34)), (.46, (.12, -.44, -.05)), (.60, (.14, -.14, -.42)), (.68, (.20, .06, -.44)), (.82, (.36, .20, -.04)), (.93, (.24, .16, .42)), (1, (.13, -.04, .60))]
    for i in range(T + 1):
        f = i / T; kol = 27 * cos(2 * pi * (f - .30)); B = [0, W93, 0]; M = RX(86) @ RY(-kol * .55); K = RX(80) @ RY(-kol); od = max(0, sin(2 * pi * (f - .52))) ** 1.5; H = RX(62) @ RY(-10 * cos(2 * pi * (f - .3)) + 0) @ RY(52 * od); r = []
        for zn, g in ((1, f % 1), (-1, (f + .5) % 1)):
            A = s.bar(K, B, M, zn, 12); q = klucze(g, TOR); nad = klucze(g, [(0, .2), (.12, .5), (.35, .8), (.6, .9), (.74, 1.), (.9, .9), (1, .2)]); wys = .62 < g < .97; T_ = np.array([zn * q[0], A[1] * 0 + W93 + .02 + q[1], A[2] + q[2] * .92]); r.append((T_, np.array([zn * (.55 if wys else .8), nad if wys else .55, -.1])))
        n = []
        for zn in (1, -1): g = 2 * pi * 3 * f + (0 if zn > 0 else pi); n.append(s.noga(B, M, zn, 5 + 15 * sin(g), 13 + 13 * cos(g + .3), 3))
        F.append(s.poza(B, M, K, H, *r, *n, st=(46, 46), bark=(12, 12)))
    dodaj('kraul', F, T)
    # stanie w wodzie: dłonie zagarniają na boki, nogi pracują jak przy mieszaniu
    F = []
    for i in range(49):
        f = i / 48 * 2 * pi; B = [0, W93, 0]; M = RX(14); K = RX(9) @ RY(4 * sin(f)); H = RX(-2) @ RY(6 * sin(f)); r = []
        for zn in (1, -1): A = s.bar(K, B, M, zn, 4); r.append((A + np.array([zn * (.24 + .17 * sin(f)), -.20 + .05 * cos(f), .34 - .05 * sin(f)]), np.array([zn * 1., -.4, -.6])))
        n = [s.noga(B, M, zn, 44 + 10 * sin(g), 72 + 26 * cos(g), 16 + 12 * sin(g + .8)) for zn, g in ((1, f), (-1, f + pi))]; F.append(s.poza(B, M, K, H, *r, *n, st=(14, 14), dl=(-15, -15)))
    dodaj('trzyma', F, 48)
    # wspinanie: chwyt krawędzi, podciągnięcie, noga na górę, wstanie. Krawędź w (0, 0), ściana poniżej
    F = []; N = 38
    for i in range(N + 1):
        u = i / N; y, z = klucze(u, [(a, (b, c)) for a, b, c in WSP]); hh = klucze(u, [(0, .95), (.5, .93), (.70, .90), (.86, .80), (1, .93)]); B = np.array([0, y + hh, z - klucze(u, [(0, 0), (.5, .05), (.7, .10), (.86, .06), (1, 0)])]); po = klucze(u, [(0, 0), (.3, 6), (.5, 24), (.7, 56), (.86, 36), (1, 4)]); M = RX(po * .75); K = RX(po); H = RX(po * .35 - klucze(u, [(0, 26), (.5, 4), (1, 0)])); r = []; ba = klucze(u, [(0, 26), (.4, 8), (1, 0)])
        for zn in (1, -1):
            A = s.bar(K, B, M, zn, ba); chw = np.array([zn * .25, .07, .07]); wol = A + np.array([zn * .10, -.50, .06]); w = klucze(u, [(0, 0), (.76, 0), (.94, 1), (1, 1)]); r.append((chw * (1 - w) + wol * w, np.array([zn * (.55 + .3 * u), .1 - .5 * w, -.8])))
        n = []
        for zn in (1, -1):      # prawa noga pierwsza na krawędzi
            sc = np.array([zn * .10, y + .16 + .05 * zn, min(-.10, z + .16)]); gora = np.array([zn * .12, s.kostka, .24 if zn < 0 else .36]); a, b = (.50, .68) if zn < 0 else (.66, .86); w = np.clip((u - a) / (b - a), 0, 1); w = w * w * (3 - 2 * w); T_ = sc * (1 - w) + gora * w; T_[1] += .16 * sin(pi * w); T_[2] -= .10 * sin(pi * w); n.append((T_, np.array([zn * .25, .15, 1.])))
        P, h = s.poza(B, M, K, H, *r, *n, st=(klucze(u, [(0, 30), (.7, 22), (.86, 0), (1, 0)]), klucze(u, [(0, 30), (.55, 22), (.68, 0), (1, 0)])), bark=(ba, ba)); h = h - np.array([0, y, z]) / s.L; F.append((P, h))
        for j in 'LP':      # stopa na krawędzi leży płasko
            w = klucze(u, [(0, 0), (.62 if j == 'P' else .80, 0), (.70 if j == 'P' else .88, 1), (1, 1)]); P['stopa' + j] = Rot.from_rotvec(Rot.from_matrix(P['stopa' + j]).as_rotvec() * (1 - w)).as_matrix(); P['noski' + j] = P['stopa' + j]
    dodaj('wspina', F)
    # przeskok z podparciem lewej ręki: nogi idą bokiem nad przeszkodą. Dłoń 0,55 m nad korzeniem w środku ruchu
    F = []; N = 24
    for i in range(N + 1):
        u = i / N; z = -.95 + 2.05 * u; w = klucze(u, [(0, 0), (.22, .75), (.5, 1), (.75, .6), (1, 0)]); B = [-.05 * w, W93 + .03 * w, 0]; M = RX(8 + 14 * w) @ RZ(-26 * w) @ RY(-10 * w); K = RX(12 + 22 * w) @ RZ(-10 * w) @ RY(14 * w); H = RX(12 * w); r = []
        A = s.bar(K, B, M, 1, 4); ch = np.array([.30, .60, np.clip(-z, -.30, .42)]); wo = A + np.array([.14, -.34, .20 - .3 * u]); q = klucze(u, [(0, .2), (.20, 1), (.62, 1), (.85, 0), (1, 0)]); r.append((ch * q + wo * (1 - q), np.array([.7, .1, -.7]))); A = s.bar(K, B, M, -1, 4); r.append((A + np.array([-.22 - .16 * w, -.30 + .22 * w, .16 - .1 * w]), np.array([-.8, -.4, -.5])))
        a = klucze(u, [(0, 48), (.25, 66), (.5, 84), (.75, 62), (1, 24)]); b = klucze(u, [(0, 70), (.25, 84), (.5, 72), (.75, 48), (1, 16)]); c = klucze(u, [(0, -22), (.25, 40), (.5, 80), (.75, 34), (1, -8)]); d = klucze(u, [(0, 40), (.25, 96), (.5, 92), (.75, 84), (1, 48)]); n = [s.noga(B, M, 1, c, d, -14 * w), s.noga(B, M, -1, a, b, 26 * w)]; F.append(s.poza(B, M, K, H, *r, *n, st=(18, 10), bark=(4, 4)))
    dodaj('przez', F)
    return O, s
