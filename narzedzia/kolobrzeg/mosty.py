# Makieta Kołobrzegu: przebieg mostów, wiaduktów i kładki (układ całości: metry, x wschód, z południe, y = wysokość n.p.m. + 14). Używa go podloze.py, z planu czytają budynki.mjs, chod.py, ruch.py i swiatlo.py.
# Osie, obrysy, liczba stopni i położenie wind z mapy (Overture/OSM); teren nie zawiera nasypów ani estakad, więc wysokości dobrane tak, żeby estakady schodziły do gruntu na obu końcach, a kładka była nad siecią trakcyjną.
import math, numpy as np, shapely
from shapely.geometry import LineString, Polygon, Point
# który most jest który (środek osi z mapy → rodzaj); rodzaje opisuje mosty.mjs
RODZAJE = [('lopDrzewny', -239, 26), ('mlynska', 181, 321), ('kamienna', 217, 294), ('solnaParseta', -529, -447), ('kolejParseta', -540, -461), ('lopParseta', -140, -84), ('rowParseta', -137, -81), ('solnaDrzewny', -640, -224), ('kolejDrzewny', -657, -231), ('kladka1', 448, 259), ('kladka1', 232, 207), ('kladka1', -1473, 67)]
rodzaj = lambda x, z: min((math.dist((x, z), (a, b)), n) for n, a, b in RODZAJE)
LAMPY = dict(solnaParseta=[(.18, -1), (.82, -1)], solnaDrzewny=[(-.1, -1), (1.1, 1)], lopDrzewny=[(-.02, 1), (1.02, -1)])      # część długości, strona
# Most Portowy: oś jezdni od zachodu, przęsło z łukami między punktami 11 i 12
PORT = [(-901.6, -666.9), (-900.4, -661.4), (-898.4, -655.1), (-896.3, -650.3), (-893.7, -645.8), (-890.8, -641.5), (-888.1, -637.9), (-885.6, -635), (-882.3, -631.6), (-877.4, -626.8), (-870.4, -620.7), (-860, -612.3), (-777.4, -545.9), (-763.3, -534.4), (-733.5, -510.5), (-717.6, -497.6), (-711.6, -492.5), (-707.8, -489), (-704.1, -485.3), (-700.4, -481.3), (-697.2, -477.2), (-694.3, -473.2), (-692, -469.3), (-689.9, -465), (-687.8, -460), (-686.4, -455.9), (-685.5, -452.6)]
PORT_V = (-9.35, 7.45)      # krawędzie płyty w poprzek osi (ujemne: północ)
# kładka przy dworcu: płyta, trzy biegi schodów
KLAD = [(272.8, -781.1), (272.5, -776.8), (269.8, -735.3), (269.7, -733.6), (268.5, -713.9), (268.3, -711.4)]; KLAD_Y = 25.2
SCHODY = [dict(os=[(272.8, -780.6), (270.0, -804.9)], w=1.9, n=55, sp=4), dict(os=[(266.6, -713.9), (236.3, -707.0)], w=2.35, n=60, sp=4), dict(os=[(268.0, -735.5), (242.0, -736.0)], w=1.5, n=54, sp=4)]
WINDY = [(268.7, -777.1, 'przy'), (266.0, -733.8, 'przy'), (268.2, -707.6, 'na')]
BEZ_DOMOW = ('266181a4', '35e652d8')      # obrysy schodów i windy kładki, na mapie zapisane jako budynki
# ulice, pod którymi przechodzi struga: na zdjęciach widać tylko barierki po bokach (pierwsze dwie liczby: środek; potem kierunek osi drogi, długość, szerokość)
PRZEPUSTY = [((-2.8, 386.8), (-16.6, 400.2), (-7.5, 409.6), (6.3, 396.2)), ((-13.0, 376.4), (-26.8, 389.9), (-17.5, 399.4), (-3.7, 385.9)), ((211.1, 342.9), (211.9, 329.1), (206.1, 328.8), (205.3, 342.6)), ((372.3, 213.4), (360.8, 222.2), (353.3, 212.3), (364.8, 203.5)), ((194.4, 241.8), (200.6, 248.5), (206.1, 243.4), (199.9, 236.7))]

def gesto(os_, krok=3.0): return np.array(LineString(os_).segmentize(krok).coords)
def dlug(P): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))])
def normalne(P):
    d = np.diff(P[:, :2], axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; t = np.vstack([d[:1], d[:-1] + d[1:], d[-1:]]); t /= np.linalg.norm(t, axis=1)[:, None]; return np.column_stack([-t[:, 1], t[:, 0]])
def obrys(P, v0, v1): n = normalne(P); return Polygon([*(P[:, :2] + n * v0), *(P[:, :2] + n * v1)[::-1]]).buffer(0)
def os_mostu(a, c, y, v=0.0):      # zwykły most z mapy: prosto, z lekkim łukiem w pionie
    a, c = np.asarray(a, float), np.asarray(c, float); L = math.dist(a, c); t = (c - a) / L; n = np.array([-t[1], t[0]]); k = max(2, round(L / 3)); u = np.linspace(0, 1, k + 1); P = a + (c - a) * u[:, None] + n * v; return np.column_stack([P, y[0] + (y[1] - y[0]) * u + 4 * u * (1 - u) * (.5 if L > 40 else .25)])
def wysokosc(m, x, z):      # poziom płyty w punkcie; m: wpis z planu (układ dowolny, ten sam co x, z)
    P = np.array(m['os']); l = LineString(P[:, :2]); return float(np.interp(l.project(Point(x, z)), dlug(P), P[:, 2]))
def wiadukty(wys):      # wpisy w układzie całości; wys(x, z): teren
    P = gesto(PORT); s = dlug(P); i0, i1 = [int(np.argmin(np.linalg.norm(P - PORT[k], axis=1))) for k in (11, 12)]; g0, g1 = float(wys(*PORT[0])), float(wys(*PORT[-1])); q = np.arange(0, s[-1] + 1); y = np.interp(q, [0, s[i0] + 4, (s[i0] + s[i1]) / 2, s[i1] - 4, s[i1] + 42, s[-1]], [g0 + .02, 19.75, 20.35, 19.95, 19.1, g1 + .02])      # wschodnia estakada najpierw długo trzyma wysokość: pod nią przechodzi ścieżka wzdłuż rzeki
    r = np.pad(y, 40, mode='reflect', reflect_type='odd'); k = np.exp(-(np.arange(-24, 25) / 9.) ** 2 / 2); y = np.convolve(r, k / k.sum(), 'same')[40:-40]; Y = np.interp(s, q, y); W = []
    d = lambda P, Y: np.column_stack([P, Y]).round(3).tolist(); ob = obrys(P, *PORT_V); lam = []
    for j, u in enumerate(np.arange(14, s[-1] - 6, 27)):
        st = 1 if j % 2 else -1; nad = s[i0] - 3 < u < s[i1] + 3      # nad wodą świecą łuki, więc bez słupa
        p = [np.interp(u, s, P[:, c]) + normalne(P)[int(np.argmin(abs(s - u)))][c] * (PORT_V[1] - .45 if st > 0 else PORT_V[0] + .45) for c in (0, 1)]; lam.append([round(p[0], 2), round(p[1], 2), 0 if nad else st, 9.0, round(float(np.interp(u, s, Y)), 2)])
    W.append(dict(typ='portowy', ob=ob, os=d(P, Y), sr=[float(s[i0]), float(s[i1])], v=PORT_V, y=[float(Y[0]), float(Y[-1])], lampy=lam, k='primary'))
    K = gesto(KLAD); W.append(dict(typ='kladka', ob=obrys(K, -2.0, 2.0), os=d(K, np.full(len(K), KLAD_Y)), v=(-2.0, 2.0), y=[KLAD_Y] * 2, windy=[[*w] for w in WINDY], k='footway'))
    for b in SCHODY:      # bieg schodów: stopnie i spoczniki
        L = math.dist(*b['os']); a, c = map(np.array, b['os']); g = float(wys(*c)) + .05; n, sp = b['n'], b['sp']; h = (KLAD_Y - g) / n; sz = min(.34, (L - 1.0) / (n + sp * 4)); lad = (L - n * sz) / (sp + 1); O, u, y = [[0., KLAD_Y]], lad, KLAD_Y; O.append([u, y]); gr = np.array_split(np.arange(n), sp)
        for i, G in enumerate(gr): u += len(G) * sz; y -= len(G) * h; O.append([u, y]); u = min(L, u + lad); O.append([u, y])
        O = np.array(O); O = O[np.append(True, np.diff(O[:, 0]) > .01)]; P = a + (c - a) * (O[:, 0] / L)[:, None]; W.append(dict(typ='schody', ob=obrys(P, -b['w'], b['w']), os=d(P, O[:, 1]), v=(-b['w'], b['w']), y=[KLAD_Y, g], n=[len(G) for G in gr], k='steps'))
    return W
def na_moscie(l, W):      # kawałki drogi biegnące po płycie wiaduktu (zgodnie z osią), a nie pod nim
    out = []
    for m in W:
        for q in shapely.get_parts(l.intersection(m['ob'].buffer(1.2))):
            if q.geom_type != 'LineString' or q.length < 1.2: continue
            a, c = np.array(q.coords[0]), np.array(q.coords[-1]); o = LineString([p[:2] for p in m['os']]); s0, s1 = o.project(Point(a)), o.project(Point(c))
            if abs(s1 - s0) > .8 * q.length or m['typ'] == 'kladka' and q.length < 6: out.append(q)
    return out
