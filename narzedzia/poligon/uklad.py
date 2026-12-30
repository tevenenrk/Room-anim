# Poligon: układ planszy testowej 240 × 240 m, wspólny dla wszystkich skryptów. Metry, x wschód, z południe, grunt na wysokości 20.
import math, numpy as np
S = 240; Y = 20.0; JZ = .10            # bok, grunt, jezdnia niżej niż chodnik
PX, ZN, ZS, R = 90., -30., 78., 13.    # pętla ulicy: |x| do PX, północny odcinek z = ZN (ulica z domami), południowy z = ZS, promień łuków
W2, PARK = 3.6, 2.4                    # pół jezdni, pas postojowy przy ulicy z domami
PX0, PX1 = -63., 63.                   # gdzie jest pas postojowy
CH = 3.4                               # chodnik przed domami
FN, FS = ZN - W2 - PARK - CH, ZN + W2 + PARK + CH      # lica domów: północne i południowe
GL = 11.5                              # głębokość domów
# domy: x0, x1, piętra, wysokość parteru, piętra, dach (s: spadzisty, m: łamany, p: płaski), barwa muru, barwa detalu, rodzaj muru (t: tynk, c: cegła, b: boniowany parter), parter (lista przęseł: s sklep, d drzwi, o okno, b brama), nazwy sklepów, balkony (przęsła)
D = [
  dict(r='N', x=(-62, -47.4), n=4, p=4.0, h=3.35, d='m', k=(214, 196, 158), e=(236, 228, 208), m='b', prz=4, par='osdo', szyld=['Piekarnia Kłos'], bal=(1, 2)),
  dict(r='N', x=(-47.4, -30.0), n=3, p=3.8, h=3.3, d='s', k=(166, 96, 72), e=(222, 210, 186), m='c', prz=5, par='sodos', szyld=['Kwiaty Malwa', 'Rowery 28'], bal=()),
  dict(r='N', x=(-30.0, -16.2), n=4, p=4.1, h=3.4, d='s', k=(176, 190, 178), e=(238, 236, 226), m='t', prz=4, par='ssds', szyld=['Kawiarnia Pod Dachem'], bal=(0, 3)),
  dict(r='N', x=(-10.6, 8.4), n=4, p=4.2, h=3.45, d='m', k=(206, 172, 132), e=(240, 232, 214), m='b', prz=5, par='ssdss', szyld=['Księgarnia Zakładka', 'Apteka Zielna'], bal=(1, 2, 3)),
  dict(r='N', x=(8.4, 23.4), n=3, p=3.7, h=3.2, d='s', k=(196, 204, 210), e=(240, 240, 236), m='t', prz=4, par='odoo', szyld=[], bal=(2,)),
  dict(r='N', x=(23.4, 42.4), n=5, p=3.9, h=3.0, d='p', k=(224, 220, 210), e=(150, 122, 96), m='t', prz=5, par='sdsss', szyld=['Sklep Narożny', 'Optyk Oko'], bal=(0, 1, 3, 4)),
  dict(r='N', x=(42.4, 62), n=3, p=3.9, h=3.3, d='s', k=(150, 84, 66), e=(214, 200, 176), m='c', prz=6, par='osodos', szyld=['Zegarmistrz', 'Bar Mleczny'], bal=()),
  dict(r='S', x=(-62, -44), n=3, p=3.8, h=3.25, d='s', k=(218, 206, 178), e=(240, 236, 222), m='t', prz=5, par='odooo', szyld=[], bal=(3,)),
  dict(r='S', x=(-44, -29.4), n=4, p=4.0, h=3.3, d='m', k=(188, 150, 138), e=(236, 226, 210), m='b', prz=4, par='sdss', szyld=['Lody Bałwanek'], bal=(1, 2)),
  dict(r='S', x=(-29.4, -12.4), n=4, p=3.9, h=3.3, d='s', k=(160, 176, 190), e=(238, 238, 232), m='t', prz=5, par='sodos', szyld=['Fryzjer Loczek', 'Szewc'], bal=(1, 3)),
  dict(r='S', x=(-6.6, 11.8), n=3, p=3.9, h=3.35, d='s', k=(172, 104, 80), e=(226, 214, 192), m='c', prz=5, par='osdso', szyld=['Antykwariat', 'Zabawki Miś'], bal=()),
  dict(r='S', x=(11.8, 27.6), n=5, p=4.0, h=3.2, d='m', k=(222, 202, 150), e=(242, 236, 218), m='b', prz=4, par='sdss', szyld=['Pizzeria Oliwka'], bal=(0, 1, 2, 3)),
  dict(r='S', x=(27.6, 45), n=3, p=3.8, h=3.2, d='s', k=(190, 198, 168), e=(238, 236, 222), m='t', prz=5, par='oodoo', szyld=[], bal=(1,)),
  dict(r='S', x=(45, 62), n=4, p=4.0, h=3.3, d='s', k=(206, 184, 170), e=(240, 232, 222), m='t', prz=5, par='ssdos', szyld=['Kiosk Róg', 'Krawiec Nitka'], bal=(2,)),
]
def wysG(d): return d['p'] + d['h'] * (d['n'] - 1) + .55      # gzyms nad gruntem
# tor do ćwiczenia ruchu na placu: prostopadłościany (x0, z0, x1, z1, wysokość albo (początek, koniec, oś))
SCH = [(-6 + i * .32, 20, -6 + (i + 1) * .32, 24, round(.16 * (i + 1), 3)) for i in range(8)]      # schody po 16 cm
TOR = [*SCH, (-6 + 8 * .32, 20, 1.5, 24, 1.28), (1.5, 20, 11.0, 24, (1.28, 0., 'x')),              # podest i pochylnia w dół
       *[(-6 + i * 3.2, 28, -6 + i * 3.2 + 1.9, 32, h) for i, h in enumerate((.10, .15, .20, .25, .30))],      # pięć progów coraz wyższych
       *[(-6 + (i % 7) * 1.1, 36 + (i // 7) * 1.1, -6 + (i % 7) * 1.1 + 1.1, 37.1 + (i // 7) * 1.1, round(.06 * ((i * 5 + i // 7 * 3) % 5), 2)) for i in range(28)],      # nierówne płyty
       (6, 36, 10.4, 40.4, (0., .7, 'x')), (10.4, 36, 12, 40.4, .7)]
SLUP = [(16 + i * 2.6, 22 + (i % 2) * 1.6) for i in range(6)]      # słupki do slalomu pieszo
MURY = [(16, 28, 27, 28.3, 1.05), (16, 32, 22, 32.3, .55), (30, 20, 30.3, 32, 2.2)]                  # murki: do biodra, do kolana, wysoki
PACH = [(42 + i * 7.5, 34 + (i % 2) * 5) for i in range(5)]        # pachołki do slalomu autem
LAD = (-42., 30., 11.)                 # lądowisko: środek i promień
PLACA = (36., 14., 78., 62.)           # plac asfaltowy dla auta
PLACP = (-10., 14., 34., 44.)          # plac z płyt do ćwiczenia ruchu
def os_petli(n=2.0):                   # oś pętli, punkty co n metrów, zgodnie z ruchem wskazówek zegara na mapie
    P = []; a = [((-PX + R, ZN), (PX - R, ZN)), ((PX, ZN + R), (PX, ZS - R)), ((PX - R, ZS), (-PX + R, ZS)), ((-PX, ZS - R), (-PX, ZN + R))]; sr = [(PX - R, ZN + R, -90), (PX - R, ZS - R, 0), (-PX + R, ZS - R, 90), (-PX + R, ZN + R, 180)]
    for (p, q), (cx, cz, k0) in zip(a, sr):
        l = math.dist(p, q); m = max(1, round(l / n)); P += [(p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m) for i in range(m)]
        m = max(4, round(R * math.pi / 2 / n)); P += [(cx + R * math.cos(math.radians(k0 + 90 * i / m)), cz + R * math.sin(math.radians(k0 + 90 * i / m))) for i in range(m)]
    return P
def odPetli(x, z):                     # metry od osi pętli (prostokąt z zaokrągleniami)
    cx, cz, hx, hz = 0, (ZN + ZS) / 2, PX, (ZS - ZN) / 2; qx, qz = np.abs(x - cx) - hx + R, np.abs(z - cz) - hz + R; return np.abs(np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - R)
def jezdnia(x, z):                     # < 0 na jezdni; razem z pasem postojowym, dojazdem na plac i placem asfaltowym
    k = lambda a, b, c, d: np.maximum(np.maximum(a - x, x - c), np.maximum(b - z, z - d)); return np.minimum.reduce([odPetli(x, z) - W2, k(PX0, ZN - W2 - PARK, PX1, ZN + W2 + PARK), k(*PLACA), k(PLACA[2] - 1, 34, PX - 1, 41)])
def tor(x, z):                         # wysokość toru nad gruntem
    h = np.zeros(np.broadcast(x, z).shape)
    for a, b, c, d, q in TOR:
        m = (x >= a) & (x < c) & (z >= b) & (z < d); h = np.where(m, q if not isinstance(q, tuple) else q[0] + (q[1] - q[0]) * (x - a) / (c - a), h)
    return h
