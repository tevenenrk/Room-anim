# Makieta Prenzlau: podział na arkusze i zarys całości. Każdy skrypt liczy jeden arkusz we własnym układzie (środek arkusza = 0,0);
# numer arkusza podaje zmienna środowiskowa ARK. Arkusz 0 to stare miasto, 1–3 to dalsza część miasta na północny wschód.
import os, math, json
from shapely.geometry import Polygon, box
from shapely.affinity import translate
SX, SZ = 1000, 1580; LON0, LAT0 = 13.85630, 53.31230; KX = 111320 * math.cos(math.radians(LAT0)) * 1.00336; KZ = 111267.0
SRODKI = [(0, 0), (1000, 0), (1000, -1580), (2000, -1420)]; ARK = int(os.environ.get('ARK', '0')); AX, AZ = SRODKI[ARK]
# zarys makiety (metry w układzie całości: x wschód, z południe): stare miasto i obszar wyrysowany na mapie
ZARYS = [[500,434],[500,790],[-500,790],[-500,-790],[500,-790],[566,-790],[584,-819],[759,-1029],[891,-1255],[1005,-1432],[1186,-1666],[1402,-1898],[1561,-2004],[1726,-2070],[1898,-2097],[2090,-2083],[2248,-2079],[2269,-2073],[2280,-2059],[2283,-2039],[2264,-1493],[2205,-1356],[2043,-1193],[1885,-984],[1725,-824],[1426,-579],[1246,-452],[1035,-257],[977,-99],[888,27],[740,159],[605,294]]
CALOSC = Polygon(ZARYS); KADRY = []
for x, z in SRODKI: k = box(x - SX/2, z - SZ/2, x + SX/2, z + SZ/2).intersection(CALOSC); KADRY.append(k.difference(KADRY[-1]) if len(KADRY) == 3 else k)
KADRY = [max(getattr(k, 'geoms', [k]), key=lambda q: q.area) for k in KADRY]
def tu(g): return translate(g, -AX, -AZ)      # z układu całości do układu arkusza
KADR_A = tu(KADRY[ARK]); CALOSC_A = tu(CALOSC)
LONA, LATA = LON0 + AX / KX, LAT0 - AZ / KZ      # środek arkusza
def moj(x, z): return min(range(4), key=lambda i: (KADRY[i].distance(__import__('shapely').Point(x + AX, z + AZ)), i)) == ARK      # do którego arkusza należy budynek o takim środku
if __name__ == '__main__':
    for i, k in enumerate(KADRY): print(i, SRODKI[i], round(k.area / 1e6, 3), 'km²', [round(v) for v in k.bounds], len(k.exterior.coords))
    print(round(sum(k.area for k in KADRY) / 1e6, 3), round(CALOSC.area / 1e6, 3))
