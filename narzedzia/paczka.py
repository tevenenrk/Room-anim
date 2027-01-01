#!/usr/bin/env python3
"""Paczka z samą grą (makiety miast) do wrzucenia na dowolny zwykły hosting plików.

python3 narzedzia/paczka.py <katalog wyjściowy> [kolobrzeg|makieta]   →  <katalog>/gra/ i <katalog>/gra.zip
Z nazwą miasta powstaje paczka tylko z nim: kolobrzeg.zip albo makieta.zip, bez przycisków do pozostałych miejsc.
Bierze tylko pliki, których gra używa. Nie ma w niej pokoi, README ani narzędzi.
"""
import json, os, re, shutil, sys, zipfile

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.abspath(sys.argv[1]); MIASTO = sys.argv[2] if len(sys.argv) > 2 else None; assert MIASTO in (None, 'kolobrzeg', 'makieta')
O = os.path.join(W, MIASTO or 'gra'); ZIP = O + '.zip'; NAZWA = {'kolobrzeg': 'Kołobrzeg', 'makieta': 'Prenzlau'}.get(MIASTO)
STRONY = ['gra.html', 'kolobrzeg.html', 'makieta.html', 'poligon.html']
ASSETY = ['kolobrzeg', 'makieta', 'poligon', 'ludzie', 'gra', 'menu/kolobrzeg.webp', 'menu/makieta.webp', 'menu/poligon.webp']
if MIASTO:
    STRONY = ['gra.html', MIASTO + '.html']; ASSETY = [MIASTO, 'ludzie', 'gra', f'menu/{MIASTO}.webp']
INNE = ['gra.webmanifest', 'vendor/three/LICENSE']
czyt = lambda f: open(os.path.join(R, f), encoding='utf8').read()

mapa = {}
for h in STRONY:
    m = re.search(r'<script type="importmap">(.*?)</script>', czyt(h), re.S)
    if m: mapa.update(json.loads(m.group(1))['imports'])

def sciezka(plik, s):
    if s.startswith('.'): return os.path.normpath(os.path.join(os.path.dirname(plik), s))
    for k, v in mapa.items():
        if s == k: return os.path.normpath(v)
        if k.endswith('/') and s.startswith(k): return os.path.normpath(v + s[len(k):])

pliki, kolejka = set(), list(STRONY)
while kolejka:
    f = kolejka.pop()
    if f in pliki or not os.path.isfile(os.path.join(R, f)): continue
    pliki.add(f)
    for s in re.findall(r'''(?:from\s*|import\s*\(?\s*|src=)["']([^"'\s]+)["']''', czyt(f)):
        p = sciezka(f, s)
        if p and p.endswith('js'): kolejka.append(p)
for a in ASSETY:
    p = os.path.join(R, 'assets', a)
    if os.path.isfile(p): pliki.add('assets/' + a)
    for d, _, F in os.walk(p): pliki.update(os.path.relpath(os.path.join(d, x), R) for x in F)
pliki.update(INNE)

def zamien(t, a, b):
    assert t.count(a) == 1, (t.count(a), a)
    return t.replace(a, b)

if os.path.exists(O): shutil.rmtree(O)
for f in sorted(pliki):
    c = os.path.join(O, f); os.makedirs(os.path.dirname(c), exist_ok=True); shutil.copyfile(os.path.join(R, f), c)
def popraw(f, *Z):
    t = open(os.path.join(O, f), encoding='utf8').read()
    for a, b in Z: t = zamien(t, a, b)
    open(os.path.join(O, f), 'w', encoding='utf8').write(t)
# miasta zawsze w układzie gry, a menu w goglach pokazuje same miasta
for h in STRONY[1:]:
    popraw(h, ('<script type="importmap">', "<script>{ const u = new URL(location.href); if (!u.searchParams.has('gra')) { u.searchParams.set('gra', ''); history.replaceState(null, '', u); } }</script>\n<script type=\"importmap\">"))
popraw('src/tryby.js',
       ("if (co === 'makiety') return", 'return'),
       ("rzedy: [MAKIETY.map((k) => tr(k)), wroc('m:glowne')]", "rzedy: [MAKIETY.map((k) => tr(k)), [{ t: J('Zamknij', 'Close'), act: 'm:zamknij', kol: '#24506a' }]]"))
if MIASTO:
    f = os.path.join(O, 'gra.html'); t = open(f, encoding='utf8').read()
    for m in ('kolobrzeg', 'makieta', 'poligon'):
        if m != MIASTO: t, ile = re.subn(r'\s*<li><a class="k" href="\./' + m + r'\.html\?gra">.*?</a></li>', '', t, flags=re.S); assert ile == 1, m
    t = zamien(t, 'data-en="Town models – game">Makiety – gra<', f'>{NAZWA} – gra<'); t = zamien(t, '<h1 data-en="Town models">Makiety miast</h1>', f'<h1>{NAZWA}</h1>')
    t = zamien(t, 'Kołobrzeg and Prenzlau: motion', 'Motion'); t = zamien(t, 'Kołobrzeg i Prenzlau: ruch', 'Ruch'); open(f, 'w', encoding='utf8').write(t)
    popraw('gra.webmanifest', ('"Makiety miast"', f'"{NAZWA}"'), ('"Makiety"', f'"{NAZWA}"'))
    popraw('src/tryby.js', ("MAKIETY = Object.keys(TRYBY).filter((k) => TRYBY[k].mak)", f"MAKIETY = ['{MIASTO}']"), ("linia: J('Która makieta?', 'Which model?')", "linia: 'Menu'"))
open(os.path.join(O, 'zrodla.txt'), 'w', encoding='utf8').write("""Źródła danych i modeli / Credits

Mapa / map: © OpenStreetMap contributors, Overture Maps (ODbL)
Teren / terrain: Mapterhorn; dane GUGiK; GeoBasis-DE/LGB (dl-de/by-2-0)
Drzewa / trees: Meta Canopy Height (CC BY 4.0)
Wysokości budynków / building heights: GlobalBuildingAtlas, TUM
Postacie / people: MakeHuman (CC0)
Ruch postaci / motion: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu
Biblioteka 3D / 3D library: three.js (MIT), vendor/three/LICENSE
""")
shutil.copyfile(os.path.join(O, 'gra.html'), os.path.join(O, 'index.html'))

n = b = 0; duzy = (0, '')
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, F in os.walk(O):
        for x in sorted(F):
            p = os.path.join(d, x); s = os.path.getsize(p); n += 1; b += s; duzy = max(duzy, (s, os.path.relpath(p, O))); z.write(p, os.path.relpath(p, O))
print(f'{n} plików, {b / 1e6:.1f} MB, największy {duzy[1]} {duzy[0] / 1e6:.1f} MB, zip {os.path.getsize(ZIP) / 1e6:.1f} MB')
