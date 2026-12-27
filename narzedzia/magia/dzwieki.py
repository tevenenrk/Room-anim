"""Dźwięki i muzyka „Magicznego pokoju”, policzone w całości tutaj (szum, filtry, struny, dzwonki). Głosy krasnoludków i wróżek: wymyślony język,
surowe próbki z Kokoro-82M (Apache 2.0) podniesione w górę. Użycie: python dzwieki.py KATALOG_Z_GLOSAMI KATALOG_WYNIKOWY"""
import sys, os, subprocess, numpy as np
from scipy import signal
SR = 44100; r = np.random.default_rng(11); we, wy = sys.argv[1:3]; os.makedirs(wy, exist_ok=True); tylko = sys.argv[3].split(',') if len(sys.argv) > 3 else None
t = lambda d: np.arange(int(SR * d)) / SR; szum = lambda n: r.standard_normal(int(n))
def filtr(x, f, typ='low', rz=2, kolo=False):
    s = signal.butter(rz, f, typ, fs=SR, output='sos')
    if not kolo: return signal.sosfilt(s, x)
    n = x.shape[-1]; return signal.sosfilt(s, np.concatenate([x, x], -1))[..., n:]
norm = lambda x, a=.9: x / (np.max(np.abs(x)) + 1e-9) * a
def poglos(x, dl, jas=5000, ile=.25, kolo=False):
    n = x.shape[-1]; m = n if kolo else n + int(SR * dl); x = np.atleast_2d(x); wyn = []
    for k in range(2): h = filtr(szum(min(m, int(SR * dl * 1.3))) * np.exp(-np.arange(min(m, int(SR * dl * 1.3))) / SR * 6.9 / dl), jas); h /= np.sqrt((h ** 2).sum()); s = x[k % len(x)]; wyn.append(np.pad(s, (0, m - n)) + ile * np.fft.irfft(np.fft.rfft(s, m if kolo else 2 * m) * np.fft.rfft(h, m if kolo else 2 * m), m if kolo else 2 * m)[:m])
    return np.array(wyn)
def zapisz(n, x, br='80k', petla=False):
    x = np.atleast_2d(x)
    if petla: x = np.concatenate([x[:, -SR // 4:], x, x[:, :SR // 4]], 1)
    d = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes(); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{wy}/{n}.mp3'], input=d); assert p.returncode == 0
    print(n, f'{x.shape[1] / SR:.2f} s', 'rms %.3f' % np.sqrt(np.mean(x ** 2)), os.path.getsize(f'{wy}/{n}.mp3') // 1024, 'KB', flush=True)
def chce(n): return tylko is None or any(n.startswith(k) for k in tylko)
mono = lambda x: x.mean(0) if x.ndim > 1 else x
# ---------- głosy ----------
if chce('glos'):
    for nr, (k, L, gora) in enumerate((('am_santa', ('hej1', 'hej2', 'ojoj', 'robota', 'hura', 'smiech', 'papa'), 1.52), ('am_puck', ('hej1', 'hej3', 'ojoj', 'robota', 'hura', 'smiech', 'papa'), 1.62), ('af_bella', ('chichot1', 'chichot2'), 1.75))):
        for f in L:
            x = np.fromfile(f'{we}/{k}/{f}.f32', '<f4'); g = np.abs(x) > .02; i, j = np.argmax(g), len(x) - np.argmax(g[::-1]); x = x[max(0, i - 400):j + 1500]; y = signal.resample(x, int(len(x) * SR / 24000 / gora)); y = filtr(y, 180, 'high'); y = norm(np.tanh(norm(y) * 1.5), .85); y = mono(poglos(y, .5 if nr < 2 else 1.4, 6000, .10 if nr < 2 else .35)); zapisz(f'glos_{f}_{nr}', norm(y, .85), '56k')
# ---------- drobne dźwięki ----------
def ud(f, d, z): x = t(d); return np.sin(2 * np.pi * f * x * (1 + .4 * np.exp(-x * 60))) * np.exp(-x * z)
def dzw(f, d=1.6, z=3.2): x = t(d); return sum(a * np.sin(2 * np.pi * f * k * x + p) * np.exp(-x * z * q) for k, a, q, p in ((1, 1, 1, 0), (2.76, .45, 2.1, 1), (5.40, .22, 3.6, 2), (8.93, .10, 5.5, 3)))
def wstaw(b, x, gdzie, a=1): i = int(gdzie * SR); n = min(len(x), len(b) - i); b[i:i + n] += a * x[:n] if n > 0 else 0
if chce('drobne'):
    for i in range(3): x = t(.12); zapisz(f'krok{i+1}', norm(filtr(szum(len(x)), 1400 + 300 * i) * np.exp(-x * 55) + .8 * ud(150 + 25 * i, .12, 42), .8), '48k')
    x = t(1.1); f = 520 + 240 * x + 60 * np.sin(x * 9); sk = np.sin(2 * np.pi * np.cumsum(f) / SR * .5); sk = filtr(np.sign(sk) * (r.random(len(x)) < .6), [700, 3200], 'band') * (np.sin(np.pi * np.minimum(1, x / 1.0)) ** 1.5); b = np.concatenate([norm(ud(820, .05, 90) + szum(int(SR * .05)) * .3, .5), sk / np.max(np.abs(sk)) * .5]); zapisz('drzwiczki', mono(poglos(b, .5, 5000, .15)), '56k')
    for i in range(3): x = t(.4); zapisz(f'kopyto{i+1}', norm(1.2 * ud(82 + 8 * i, .4, 17) + ud(310 + 40 * i, .4, 45) * .7 + filtr(szum(len(x)), 2600) * np.exp(-x * 70) * .9 + filtr(szum(len(x)), 420) * np.exp(-x * 22), .92), '56k')
    x = t(1.0); e = np.exp(-((x - .16) / .10) ** 2) + .8 * np.exp(-((x - .52) / .17) ** 2); fl = 1 + .8 * np.sin(2 * np.pi * (26 * x + 5 * x * x)); zapisz('parsk', norm(filtr(szum(len(x)), [350, 4200], 'band') * e * fl + filtr(szum(len(x)), 260) * e * fl * 2, .8), '56k')
    # głos łosia: chrapliwe, nosowe „ooouuh”
    x = t(2.0); e = np.minimum(1, x / .15) * np.minimum(1, (2.0 - x) / .5); f = 112 + 34 * np.sin(np.pi * np.minimum(1, x / 1.7)) + 3 * np.sin(x * 38) + filtr(szum(len(x)), 12) * 60; ph = 2 * np.pi * np.cumsum(f) / SR; z = signal.sawtooth(ph) + .5 * signal.sawtooth(ph * .5) + .35 * szum(len(x)); y = sum(a * filtr(z, [fo * .86, fo * 1.16], 'band') for fo, a in ((330, 1), (640, .8), (1150, .35), (2300, .15))); zapisz('ryk', norm(mono(poglos(y * e, .8, 3500, .22)), .85), '64k')
    b = np.zeros(int(SR * 1.8)); [wstaw(b, filtr(szum(int(SR * .10)), [900, 5200], 'band') * np.exp(-t(.10) * r.uniform(30, 60)), .06 + i * .27 + r.uniform(0, .05) + j * .035, r.uniform(.3, 1)) for i in range(6) for j in range(3)]; zapisz('chrup', norm(b, .7), '56k')
    x = t(.5); zapisz('strzal', norm(filtr(szum(len(x)), 1800) * np.exp(-x * 14) * 1.4 + ud(70, .5, 9) * 1.3 + filtr(szum(len(x)), 6000, 'high') * np.exp(-x * 40) * .6, .95), '64k')
    x = t(1.4); zapisz('wiezyczka', norm(filtr(signal.sawtooth(2 * np.pi * np.cumsum(90 + 60 * np.minimum(1, x * 4) + 8 * np.sin(x * 30)) / SR), 900) * np.minimum(1, x / .1) * np.minimum(1, (1.4 - x) / .15) + filtr(szum(len(x)), 1200) * .15, .5), '48k')
    for i, f in enumerate((1500, 1800, 1250)): x = t(.32); zapisz(f'mlotek{i+1}', norm(ud(f, .32, 34) * .5 + ud(f * 2.7, .32, 48) * .3 + ud(240, .32, 38) + filtr(szum(len(x)), 5200) * np.exp(-x * 110), .85), '48k')
    x = t(.9); zapisz('pila', norm(filtr(szum(len(x)), [1400, 5200], 'band') * np.abs(np.sin(np.pi * x / .45)) ** .7 * (1 + .6 * np.sign(np.sin(2 * np.pi * 95 * x))), .5), '48k')
    for i, f in enumerate((1318.5, 1568, 1760, 2093)): x = dzw(f, .7, 7); x[:int(SR * .03)] += filtr(szum(int(SR * .03)), 3000) * np.exp(-t(.03) * 160) * 1.5; zapisz(f'klik{i+1}', norm(x, .6), '48k')
    x = t(.75); f = 2350 + 130 * np.sign(np.sin(2 * np.pi * 27 * x)) * np.exp(-((x - .4) / .35) ** 4); zapisz('gwizdek', norm((np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * filtr(szum(len(x)), [1800, 3400], 'band')) * np.minimum(1, x / .02) * np.minimum(1, (.75 - x) / .05), .5), '48k')
    b = np.zeros(int(SR * 2.4)); [wstaw(b, dzw(f, 1.5, 4), i * .075, .5) for i, f in enumerate((1174.7, 1480, 1760, 2349.3, 2960, 3520, 4698.6))]; zapisz('magia', norm(poglos(b, 1.8, 9000, .5), .7), '80k')
    b = np.zeros(int(SR * 2.4)); [wstaw(b, dzw(f, 1.5, 4), i * .075, .5) for i, f in enumerate((3520, 2960, 2349.3, 1760, 1480, 1174.7, 880))]; zapisz('magia_dol', norm(poglos(b, 1.8, 9000, .5), .65), '80k')
    for i in range(2): x = t(.9); b = filtr(szum(len(x)), [300, 3000], 'band') * np.exp(-x * 9) * .8; [wstaw(b, np.sin(2 * np.pi * np.cumsum(420 + 900 * t(.05) / .05 * r.uniform(.5, 1.4)) / SR) * np.exp(-t(.05) * 60), r.uniform(.05, .7), r.uniform(.2, .7)) for _ in range(12)]; zapisz(f'plusk{i+1}', norm(b, .75), '56k')
    x = t(2.6); f0 = np.interp(x, [0, 1.2, 2.6], [300, 2600, 900]); w = szum(len(x)); y = np.zeros(len(x)); [y.__iadd__(filtr(w, [c * .7, c * 1.4], 'band') * np.exp(-(np.log2(f0 / c) / .55) ** 2)) for c in np.geomspace(250, 4000, 14)]; zapisz('swist', norm(poglos(y * np.sin(np.pi * x / 2.6) ** .8, 1.0, 7000, .3), .7), '80k')
# ---------- pętle ----------
def petla(n, d, fn, a=.7, br='72k'): zapisz(n, norm(fn(int(SR * d)), a), br, True)
if chce('petle'):
    def siln(n):
        x = np.arange(n) / SR; T_ = n / SR; f = round(27 * T_) / T_; y = sum(a * np.sin(2 * np.pi * f * k * x + p) for k, a, p in ((1, 1, 0), (2, .9, 1), (3, .7, 2), (4, .5, .4), (6, .45, 1.9), (8, .3, .2), (12, .2, 1)));
        imp = np.maximum(0, np.sin(2 * np.pi * f * 2 * x)) ** 6; return filtr(np.tanh(y * .8) + filtr(szum(n), 700, kolo=True) * imp * 5 + filtr(szum(n), 120, kolo=True) * 3, 1500, kolo=True)
    petla('silnik', 4, siln, .8)
    def gas(n):
        y = np.zeros(n); ile = 44
        for i in range(ile): p = i / ile * n / SR + r.uniform(0, .02); q = np.zeros(n); wstaw(q, dzw(r.uniform(300, 700), .25, 30) * .5 + filtr(szum(int(SR * .25)), 2600) * np.exp(-t(.25) * 45), 0, r.uniform(.4, 1)); y += np.roll(q, int(p * SR))
        for i in range(5): q = np.zeros(n); x = t(.35); wstaw(q, np.sin(2 * np.pi * np.cumsum(1500 + 500 * np.sin(x * 9) + 200 * np.sin(x * 70)) / SR) * np.sin(np.pi * x / .35) ** 2, 0, .22); y += np.roll(q, int(r.uniform(0, 1) * n))
        return y
    petla('gasienice', 3.6, gas, .7)
    def leje(n): w = szum(n); return filtr(w, 900, kolo=True) * 2.2 + filtr(w, [900, 5200], 'band', kolo=True) * (.8 + .5 * filtr(szum(n), 6, kolo=True) * 30) + filtr(szum(n), 140, kolo=True) * 5
    petla('wodospad', 5, leje, .75)
    def chlup(n):
        y = filtr(szum(n), 420, kolo=True) * (1 + 40 * np.abs(filtr(szum(n), .6, kolo=True))) * .5
        for i in range(46): d = r.uniform(.04, .16); x = t(d); f = r.uniform(280, 900); q = np.zeros(n); wstaw(q, np.sin(2 * np.pi * np.cumsum(f * (1 + r.uniform(.4, 1.6) * x / d)) / SR) * np.sin(np.pi * x / d) ** 1.5, 0, r.uniform(.05, .35)); y += np.roll(q, int(r.uniform(0, 1) * n))
        return y
    petla('woda', 8, chlup, .5)
    def janczary(n):
        y = np.zeros(n); q0 = sum(dzw(f, .4, 14) * a for f, a in ((3100, 1), (3720, .8), (4480, .8), (5350, .5), (2650, .6)))
        for i in range(16): q = np.zeros(n); wstaw(q, q0, 0, 1 if i % 4 == 0 else .45 if i % 2 == 0 else .3); y += np.roll(q, int((i / 16 * n / SR + r.uniform(0, .006)) * SR))
        return y
    petla('janczary', 2.6667, janczary, .5)
    petla('zima', 7, lambda n: filtr(szum(n), 300, kolo=True) * (1 + 60 * np.abs(filtr(szum(n), .5, kolo=True))) + filtr(szum(n), [700, 1100], 'band', kolo=True) * .5 * (30 * np.abs(filtr(szum(n), .7, kolo=True))), .5)
# ---------- muzyka ----------
NU = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def fr(n): return 440 * 2 ** ((NU[n[0]] + (1 if '#' in n else -1 if 'b' in n[1:] else 0) + 12 * (int(n[-1]) + 1) - 69) / 12)
def struna(f, d, tlum=.996, jas=.5):
    n = int(SR * d); N = max(2, int(SR / f)); x = np.zeros(n); x[:N] = filtr(szum(N), min(18000, 1500 + 9000 * jas)); a = np.zeros(N + 2); a[0] = 1; a[N] = -tlum * .5; a[N + 1] = -tlum * .5; y = signal.lfilter([1], a, x); return norm(y, 1) * np.minimum(1, (d - t(d)[:n]) / .02)
def pizz(f, d): d = min(d + .35, .9); return struna(f, d, .985, .25) * np.exp(-t(d) * 4)
def harfa(f, d): return struna(f, 2.6, .9975 if f < 500 else .996, .35)
def celesta(f, d): x = t(1.9); return (np.sin(2 * np.pi * f * x) + .35 * np.sin(2 * np.pi * 4 * f * x) * np.exp(-x * 9) + .12 * np.sin(2 * np.pi * 2 * f * x)) * np.exp(-x * 2.6) * np.minimum(1, x / .002)
def ksylofon(f, d): x = t(.5); return (np.sin(2 * np.pi * f * x) + .4 * np.sin(2 * np.pi * 3 * f * x) * np.exp(-x * 20)) * np.exp(-x * 11)
def dzwon(f, d): return dzw(f, 3.0, 1.5) * .7
def obw(d, a, z): x = t(d); return np.minimum(1, x / a) * np.minimum(1, np.maximum(0, d - x) / z)
def klarnet(f, d, st=.72): d = max(.09, d * st); x = t(d); v = 1 + .004 * np.sin(2 * np.pi * 5.2 * x) * np.minimum(1, x * 3); ph = 2 * np.pi * f * np.cumsum(v) / SR; return sum(a * np.sin(k * ph) for k, a in ((1, 1), (3, .42), (5, .24), (7, .10), (2, .06), (4, .05))) * obw(d, .018, .05) * .6
def fagot(f, d, st=.6): d = max(.1, d * st); x = t(d); ph = 2 * np.pi * f * x; y = sum(a * np.sin(k * ph + k) for k, a in ((1, .5), (2, .9), (3, 1), (4, .7), (5, .4), (6, .25), (8, .12))); return y * obw(d, .02, .05) * .32
def tuba(f, d): d = max(.12, d * .7); x = t(d); ph = 2 * np.pi * f * x * (1 - .01 * np.exp(-x * 30)); return sum(np.sin(k * ph) / k ** 1.25 for k in range(1, 8)) * obw(d, .025, .06) * .6
def smyki(f, d): d = d + .5; x = t(d); y = sum(signal.sawtooth(2 * np.pi * f * (1 + q) * x + r.uniform(0, 6) + .3 * np.sin(2 * np.pi * 5 * x + q * 900)) for q in (-.004, -.0015, .0012, .0038)); return filtr(y, 2200) * obw(d, .35, .5) * .22
def werbel(d=.16): x = t(d); return filtr(szum(len(x)), 1500, 'high') * np.exp(-x * 32) * .5 + ud(210, d, 40) * .3
def shaker(): x = t(.07); return filtr(szum(len(x)), 6000, 'high') * np.sin(np.pi * x / .07) ** 2
class Utwor:
    def __init__(s, bpm, takty, na=4): s.b = 60 / bpm; s.n = int(round(takty * na * s.b * SR)); s.m = np.zeros((2, s.n))
    def dod(s, x, kiedy, a, pan=0): i = int(round(kiedy * s.b * SR)); ix = (i + np.arange(len(x))) % s.n; g = (np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)); [np.add.at(s.m[k], ix, x * a * g[k]) for k in (0, 1)]
    def graj(s, zap, instr, a=.5, pan=0, od=0, tr=0, ludzko=.006):
        p = od
        for w in zap.replace('\n', ' ').split():
            nu, d = w.rsplit(':', 1); d = float(d)
            if nu != 'R': [s.dod(instr(fr(q) * 2 ** (tr / 12), d * s.b), p + r.uniform(0, ludzko) / s.b, a * r.uniform(.88, 1.05), pan) for q in nu.split('+')]
            p += d
        return p
    def koniec(s, n, pog=1.6, ile=.22, a=.8, br='112k'): zapisz(n, norm(np.tanh(norm(poglos(s.m, pog, 6500, ile, True), 1.1)), a), br, True)
AK = dict(G=('G2', 'D3', 'G3+B3+D4'), D=('D3', 'A2', 'F#3+A3+C4'), Am=('A2', 'E3', 'A3+C4+E4'), C=('C3', 'G2', 'G3+C4+E4'), Em=('E3', 'B2', 'G3+B3+E4'), Bm=('B2', 'F#3', 'F#3+B3+D4'))
MA = 'G4:.5 B4:.5 D5:.5 B4:.5 E5:.5 D5:.5 B4:1 A4:.5 C5:.5 E5:.5 C5:.5 D5:1 R:1 G4:.5 B4:.5 D5:.5 B4:.5 G5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4:.5 F#4:.5 G4:1 R:1 '; MB = 'E5:.75 D5:.25 C5:.5 B4:.5 A4:.5 C5:.5 E5:1 D5:.75 C5:.25 B4:.5 A4:.5 G4:.5 B4:.5 D5:1 C5:.5 C5:.5 A4:.5 A4:.5 B4:.5 B4:.5 G4:.5 G4:.5 A4:.5 B4:.5 C5:.5 C#5:.5 D5:1 R:1 '
HA, HB = ['G', 'Am', 'G', 'D'], ['Am', 'G', 'C', 'D']
def marsz(bpm, tr, mel, dod, nazwa, a):
    u = Utwor(bpm, 16); u.graj(MA + MA + MB + MA, mel, .34, -.25, tr=tr)
    if dod: u.graj(MA + MB + MA, dod, .16, .4, od=16, tr=tr + 12)
    for i, h in enumerate(HA + HA + HB + HA):
        b0, b1, ch = AK[h]; o = i * 4; u.graj(f'{b0}:1 R:1 {b1}:1 R:1', pizz if mel is klarnet else tuba, .55, 0, od=o, tr=tr); u.graj(f'R:1 {ch}:1 R:1 {ch}:1', pizz, .20, .3, od=o, tr=tr)
        for k in range(4): u.dod(shaker(), o + k + .5, .10, .5); u.dod(werbel(), o + 1 + 2 * (k % 2), .05 if mel is klarnet else .10, -.4)
        if mel is klarnet: u.graj(f'{b0}:.5 R:.5 {b0}:.5 R:.5 {b1}:.5 R:.5 {b1}:.5 R:.5', fagot, .22, -.1, od=o, tr=tr)
    u.koniec(nazwa, 1.1, .16, a)
W1 = 'F#5:2 A5:1 E5:3 D5:2 F#5:1 B4:3 G5:2 F#5:1 E5:2 D5:1 C#5:2 E5:1 A4:3 F#5:2 A5:1 E5:3 D5:2 F#5:1 B5:3 A5:2 G5:1 F#5:2 E5:1 E5:1 C#5:1 E5:1 D5:3 '; HW = 'D A Bm G Em Gm A A D A Bm G Em D A D'.split(); AW = dict(D='D3 A3 D4 F#4', A='A2 E3 C#4 E4', Bm='B2 F#3 B3 D4', G='G2 D3 G3 B3', Em='E3 B3 E4 G4', Gm='G2 D3 G3 Bb3')
def walc(bpm, nazwa, bogato, tr=0, a=.75):
    u = Utwor(bpm, 16, 3)
    if bogato: u.graj(W1, dzwon, .22, -.2, tr=tr); u.graj(W1, smyki, .55, .2, tr=tr)
    u.graj(W1, celesta, .34, .1, tr=tr + (12 if not bogato else 0))
    for i, h in enumerate(HW):
        n1, n2, n3, n4 = AW[h].split(); o = i * 3; u.graj(f'{n1}:.5 {n2}:.5 {n3}:.5 {n4}:.5 {n3}:.5 {n2}:.5', harfa, .26 if bogato else .17, -.35, od=o, tr=tr); 
        if bogato: u.graj(f'{n1}:3', smyki, .8, 0, od=o, tr=tr); u.graj(f'{n2}+{n3}+{n4}:3', smyki, .28, .3, od=o, tr=tr); [u.dod(dzw(3300, .3, 18) + dzw(4100, .3, 20) * .7, o + k, .05, .5) for k in (0, 1, 1.5, 2)]
        else: u.graj(f'R:1 {n3}+{n4}:1 {n3}+{n4}:1', celesta, .07, .4, od=o, tr=tr)
    u.koniec(nazwa, 2.4, .36, a)
if chce('marsz_krasnali'): marsz(108, 0, klarnet, None, 'marsz_krasnali', .7)
if chce('marsz_robota'): marsz(138, 2, ksylofon, klarnet, 'marsz_robota', .7)
if chce('walc_wrozek'): walc(100, 'walc_wrozek', False)
if chce('walc_choinki'): walc(126, 'walc_choinki', True, 5)
if chce('czolg_muz'):
    u = Utwor(104, 8); R1 = 'E2:.75 E2:.25 G2:.5 E2:.5 A2:.5 G2:.5 F#2:.5 E2:.5 '; R2 = 'E2:.75 E2:.25 G2:.5 E2:.5 B2:.5 Bb2:.5 A2:.5 F#2:.5 '
    u.graj((R1 + R2) * 4, tuba, .6); u.graj((R1 + R2) * 4, fagot, .3, .2, tr=12); u.graj('R:16 E4:.5 R:.5 E4:.25 F#4:.25 G4:.5 B4:.5 A4:.5 G4:.5 F#4:.5 E4:1 B3:1 E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 C5:.5 B4:.5 A4:.5 G4:.5 F#4:.5 D#4:.5 F#4:.5 E4:1 R:1', klarnet, .3, -.3)
    for k in range(32): u.dod(ud(62, .3, 14), k, .7 if k % 2 == 0 else .35); [u.dod(werbel(), k + q, g, .2) for q, g in ((.5, .22), (.75, .12))]; u.dod(werbel(), k, .2 if k % 2 else .06, .2)
    u.koniec('czolg_muz', 1.0, .15, .7)
if chce('woda_muz'):
    u = Utwor(66, 8)
    for i, (b, L) in enumerate((('F2', 'F3 C4 A4 B4 E5 B4 A4 C4'), ('F2', 'F3 C4 G4 B4 D5 B4 G4 C4'), ('D3', 'D3 A3 F4 A4 E5 A4 F4 A3'), ('G2', 'G3 D4 B4 D5 G5 D5 B4 D4'), ('F2', 'F3 C4 A4 B4 E5 B4 A4 C4'), ('E3', 'E3 B3 G4 B4 D5 B4 G4 B3'), ('A2', 'A3 E4 C5 E5 G5 E5 C5 E4'), ('G2', 'G3 D4 A4 B4 D5 B4 A4 D4'))): u.graj(' '.join(f'{x}:.5' for x in L.split()), harfa, .34, -.3 + .6 * (i % 2), od=i * 4); u.graj(f'{b}:4', smyki, .9, 0, od=i * 4); q = L.split(); u.graj(f'{q[1]}+{q[2]}+{q[4]}:4', smyki, .34, .2, od=i * 4)
    u.graj('R:2 E5:1.5 D5:.5 B4:4 R:2 A5:1.5 G5:.5 D5:4 R:2 E5:1.5 G5:.5 B5:3 A5:1 G5:4 E5:2 D5:2', celesta, .24, .2); u.koniec('woda_muz', 3.2, .45, .65)
