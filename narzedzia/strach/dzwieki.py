"""Dźwięki „Trybu strasznego”, policzone w całości tutaj (szum, filtry, rezonanse; bez żadnych nagrań).
Głos „Już czas” / „It is time” pochodzi z vr-brainstorm (syntezator mowy). Użycie: python dzwieki.py KATALOG_WYNIKOWY [nazwa,nazwa…]"""
import sys, os, subprocess, zlib, numpy as np
from scipy import signal
SR = 44100; wy = sys.argv[1]; os.makedirs(wy, exist_ok=True); tylko = sys.argv[2].split(',') if len(sys.argv) > 2 else None; r = np.random.default_rng(1)
t = lambda d: np.arange(int(SR * d)) / SR; szum = lambda n: r.standard_normal(int(n)); norm = lambda x, a=.9: x / (np.max(np.abs(x)) + 1e-9) * a; mono = lambda x: x.mean(0) if x.ndim > 1 else x
def filtr(x, f, typ='low', rz=2, kolo=False):
    s = signal.butter(rz, f, typ, fs=SR, output='sos')
    if not kolo: return signal.sosfilt(s, x)
    n = x.shape[-1]; return signal.sosfilt(s, np.concatenate([x, x], -1))[..., n:]
pas = lambda x, a, b, **k: filtr(x, [a, b], 'band', **k)
def poglos(x, dl, jas=5000, ile=.25, kolo=False):
    n = x.shape[-1]; m = n if kolo else n + int(SR * dl); x = np.atleast_2d(x); wyn = []; q = min(m, int(SR * dl * 1.3))
    for k in range(2): h = filtr(szum(q) * np.exp(-np.arange(q) / SR * 6.9 / dl), jas); h /= np.sqrt((h ** 2).sum()); N = m if kolo else 2 * m; wyn.append(np.pad(x[k % len(x)], (0, m - n)) + ile * np.fft.irfft(np.fft.rfft(x[k % len(x)], N) * np.fft.rfft(h, N), N)[:m])
    return np.array(wyn)
def zapisz(n, x, br='64k', petla=False):
    x = np.atleast_2d(x)
    if petla: x = np.concatenate([x[:, -SR // 4:], x, x[:, :SR // 4]], 1)
    else: k = int(SR * .02); x[:, -k:] *= np.linspace(1, 0, k)
    d = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes(); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{wy}/{n}.mp3'], input=d); assert p.returncode == 0
    print(n, f'{x.shape[1] / SR:.2f}s rms {np.sqrt(np.mean(x ** 2)):.3f} {os.path.getsize(f"{wy}/{n}.mp3") // 1024}KB', flush=True)
def d(nazwa, a=.85, br='64k', petla=False):      # dekorator: policz i zapisz, każdy dźwięk ma własne ziarno
    def w(f):
        global r
        if tylko is None or nazwa in tylko: r = np.random.default_rng(zlib.crc32(nazwa.encode())); zapisz(nazwa, norm(f(), a), br, petla)
        return f
    return w
def ud(f, dl, z): x = t(dl); return np.sin(2 * np.pi * f * x * (1 + .4 * np.exp(-x * 60))) * np.exp(-x * z)
def wst(b, x, kiedy, a=1): i = int(kiedy * SR); n = min(len(x), len(b) - i); b[i:i + n] += a * x[:n] if n > 0 else 0
def kol(b, x, kiedy, a=1): i = int(kiedy * SR) % len(b); ix = (np.arange(len(x)) + i) % len(b); np.add.at(b, ix, a * x)      # w pętli: ogon przechodzi na początek
def wolny(n, f, kolo=True): y = filtr(szum(n), f, kolo=kolo); return y / y.std()
def formant(z, F): return sum(a * pas(z, f / 1.12, f * 1.12) for f, a in F)
def ton(f, x=None): return np.cumsum(f) / SR * 2 * np.pi
R = lambda a, b: r.uniform(a, b)

# ---------- światło ----------
@d('brum', .6, petla=True)
def _(): n = SR * 3; x = np.arange(n) / SR; y = sum(a * np.sin(2 * np.pi * 100 * k * x + k) for k, a in ((1, 1), (2, .8), (3, .5), (4, .5), (6, .35), (9, .2), (13, .15), (20, .1))); return y * (1 + .15 * wolny(n, 6)) + pas(szum(n), 2500, 7000, kolo=True) * np.maximum(0, np.sin(2 * np.pi * 100 * x)) ** 4 * .8
for i in range(3):
    @d(f'trzask{i+1}', .85)
    def _(i=i):
        b = np.zeros(int(SR * .5))
        for k in range(3 + 2 * i): wst(b, filtr(szum(SR * .03), 2200 + 700 * i, 'high') * np.exp(-t(.03) * R(180, 500)), k * R(.012, .05), R(.4, 1))
        x = t(.4); wst(b, np.sign(np.sin(2 * np.pi * 100 * x)) * pas(szum(len(x)), 900, 6000) * np.exp(-x * 16) * .5, .01); return b
@d('zaplon', .6)
def _(): b = np.zeros(int(SR * 1.2)); [wst(b, ud(2600, .06, 90) + filtr(szum(SR * .06), 3000, 'high') * np.exp(-t(.06) * 120), k, a) for k, a in ((.0, .6), (.38, .5), (.86, 1))]; return mono(poglos(b, .5, 5000, .2))
@d('zgas', .9)
def _(): x = t(.9); return mono(poglos(ud(62, .9, 9) * 1.2 + filtr(szum(len(x)), 1800) * np.exp(-x * 60) + ud(410, .9, 40) * .4, 1.4, 2200, .35))
@d('dron', .75, '80k', True)
def _():
    n = SR * 12; x = np.arange(n) / SR; T = 12; f = lambda v: round(v * T) / T
    L = [sum(a * np.sin(2 * np.pi * f(v) * x + p * (1 + k)) * (1 + .5 * np.sin(2 * np.pi * m / T * x + p)) for v, a, p, m in ((36.7, 1, 0, 1), (38.9, .8, 1, 2), (55, .5, 2, 1), (73.4, .4, 3, 3), (77.8, .35, 4, 2), (110, .12, 5, 1), (116.5, .12, 6, 3))) for k in range(2)]
    return np.array([y + pas(szum(n), 90, 420, kolo=True) * .9 * (1 + .6 * wolny(n, .5)) for y in L])

# ---------- pająki ----------
def nozka(): x = t(.018); return pas(szum(len(x)), R(1800, 3500), R(5000, 9500)) * np.exp(-x * R(200, 420))
@d('nozki', .6, petla=True)
def _():
    n = SR * 5; b = np.zeros((2, n))
    for _ in range(150):
        s, p, ile, te = R(0, 5), R(0, 1), int(R(6, 26)), R(.018, .045)
        for k in range(ile): q = nozka() * R(.2, 1); kol(b[0], q, s + k * te * R(.8, 1.2), 1 - p); kol(b[1], q, s + k * te * R(.8, 1.2), p)
    return b
for i in range(3):
    @d(f'szmer{i+1}', .7)
    def _(i=i): b = np.zeros(int(SR * .8)); [wst(b, nozka(), k * R(.016, .024), R(.3, 1) * np.sin(np.pi * (k + 1) / 27)) for k in range(26)]; return b
@d('syk', .7)
def _(): x = t(1.5); e = np.minimum(1, x / .12) * np.exp(-np.maximum(0, x - .3) * 2.6); return pas(szum(len(x)), 2600, 9000) * e * (1 + .7 * np.sin(2 * np.pi * (34 - 9 * x) * x))

# ---------- ogień ----------
def trz(): x = t(R(.01, .05)); return pas(szum(len(x)), R(500, 2500), R(4000, 11000)) * np.exp(-x * R(120, 400))
@d('ogien', .8, '80k', True)
def _():
    n = SR * 6; b = np.array([filtr(szum(n), 240, kolo=True) * 3.2 * (1 + .35 * wolny(n, 5)) + pas(szum(n), 300, 1500, kolo=True) * .7 * (1 + .5 * wolny(n, 7)) for _ in range(2)])
    for _ in range(330): q, s, p = trz() * R(.3, 1) ** 3 * 5, R(0, 6), R(0, 1); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    return b
@d('ogien2', .8, '72k', True)
def _(): n = SR * 6; return np.array([filtr(szum(n), 90, kolo=True) * 6 * (1 + .4 * wolny(n, 2)) + pas(szum(n), 120, 600, kolo=True) * 1.2 * (1 + .6 * wolny(n, 3)) for _ in range(2)])
@d('buch', .95)
def _(): x = t(2.2); e = np.minimum(1, x / .09) * np.exp(-x * 2.1); return filtr(szum(len(x)), 420) * e * 3 + pas(szum(len(x)), 500, 2600) * np.minimum(1, x / .05) * np.exp(-x * 5) * .8 + ud(46, 2.2, 2.4) * .9

# ---------- potwór ----------
def skrzyp(dl, f0, f1, nier=.5):      # zawias: drgania „łapie i puszcza” pobudzają rezonanse drewna i metalu
    x = t(dl); n = len(x); f = np.interp(x, np.linspace(0, dl, 7), [R(f0, f1) for _ in range(7)]) * (1 + .08 * wolny(n, 9, False) * nier); z = np.zeros(n); fa = np.cumsum(f) / SR; z[np.nonzero(np.diff(np.floor(fa)))[0]] = 1; z *= 1 + .5 * szum(n); return sum(a * pas(z, v / 1.05, v * 1.05) for v, a in ((420, .8), (780, 1), (1340, .9), (2150, .7), (3300, .4)))
@d('skrzyp', .85, '72k')
def _(): dl = 4.2; x = t(dl); return mono(poglos(skrzyp(dl, 28, 130) * np.minimum(1, x / .2) * np.minimum(1, (dl - x) / .5) * (.55 + .45 * np.sin(x * 2.4) ** 2), 1.6, 3500, .3))
@d('oddech', .8, petla=True)
def _():
    n = int(SR * 4.4); b = np.zeros(n)
    for s, dl, F, a in ((.1, 1.6, ((380, 1), (900, .6), (2100, .35)), .75), (2.2, 1.9, ((260, 1.2), (620, .7), (1500, .25)), 1)): x = t(dl); g = np.maximum(0, np.sin(ton(np.full(len(x), 31.) + 9 * np.sin(x * 5)))) ** 8; kol(b, formant(szum(len(x)) * (.35 + 1.6 * g), F) * np.sin(np.pi * x / dl) ** .8, s, a)
    return b
for i in range(2):
    @d(f'krok_k{i+1}', .9)
    def _(i=i): x = t(.8); return ud(58 + 7 * i, .8, 11) + filtr(szum(len(x)), 700) * np.exp(-x * 30) + pas(szum(len(x)), 900, 3800) * np.exp(-((x - .22) / .10) ** 2) * .22
    @d(f'krok_u{i+1}', .8)
    def _(i=i): b = np.zeros(int(SR * .7)); [wst(b, filtr(szum(SR * .1), 900) * np.exp(-t(.1) * 45) + ud(120, .1, 40) * .6, k * .13 + R(0, .03), a) for k, a in ((0, 1), (1, .6), (2, .8 - .3 * i))]; return b
@d('szur', .7)
def _(): x = t(1.5); e = np.sin(np.pi * x / 1.5) ** .7; return (pas(szum(len(x)), 1400, 6500) * (1 + .7 * wolny(len(x), 25, False)) + .5 * skrzyp(1.5, 90, 260)) * e
@d('swist', .9)
def _(): x = t(.75); w = szum(len(x)); f0 = np.interp(x, [0, .24, .75], [260, 2600, 700]); y = sum(pas(w, c * .75, c * 1.33) * np.exp(-(np.log2(f0 / c) / .5) ** 2) for c in np.geomspace(250, 4200, 13)); return y * np.exp(-((x - .24) / .16) ** 2)
@d('znika', .9, '72k')
def _():
    x = t(2.4); w = szum(len(x)); f0 = np.interp(x, [0, .35, 2.4], [2800, 700, 160]); y = sum(pas(w, c * .75, c * 1.33) * np.exp(-(np.log2(f0 / c) / .6) ** 2) for c in np.geomspace(130, 4200, 14)); z = y * np.minimum(1, x / .02) * np.exp(-x * 1.7); g = signal.sawtooth(ton(150 * np.exp(-x * .9) + 6 * np.sin(x * 60))) + .5 * szum(len(x)); return poglos(norm(z) + .8 * norm(formant(g, ((500, 1), (1100, .7), (2400, .4))) * np.exp(-x * 2.2) * np.minimum(1, x / .04)), 2.2, 4000, .4)

# ---------- topnienie ----------
def babel(f, dl=.16): x = t(dl); return np.sin(ton(f * (1 + 1.6 * (x / dl) ** 2))) * np.sin(np.pi * x / dl) ** 1.5
@d('mlask', .75, '72k', True)
def _():
    n = SR * 7; b = np.array([pas(szum(n), 120, 700, kolo=True) * .35 * (1 + .8 * wolny(n, 1.5)) for _ in range(2)])
    for _ in range(75): q = babel(R(60, 330), R(.08, .4)) * R(.2, 1); s, p = R(0, 7), R(0, 1); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    for _ in range(26): dl = R(.12, .5); x = t(dl); q = pas(szum(len(x)), R(300, 700), R(1200, 2800)) * np.sin(np.pi * x / dl) ** 2 * (1 + .9 * np.sin(2 * np.pi * R(18, 45) * x)) * .7; s, p = R(0, 7), R(0, 1); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    return b
for i in range(3):
    @d(f'kap{i+1}', .8, '56k')
    def _(i=i): b = np.zeros(int(SR * .5)); wst(b, filtr(szum(SR * .012), 4000) * np.exp(-t(.012) * 300), 0, .7); wst(b, babel(620 + 170 * i, .05), .012, 1); wst(b, babel(950 + 210 * i, .035), .055, .5); return mono(poglos(b, 1.1, 5000, .35))

# ---------- przechył i przepaść ----------
def metal(dl, F, z): x = t(dl); return sum(a * np.sin(2 * np.pi * f * x * (1 + .006 * np.sin(2 * np.pi * R(.4, 1.6) * x))) * np.exp(-x * z * R(.7, 1.4)) for f, a in F)
@d('jek', .9, '80k')
def _():
    dl = 4.; x = t(dl); g = signal.sawtooth(ton(np.interp(x, [0, 1.2, 2.6, 4], [62, 84, 57, 44]) * (1 + .03 * wolny(len(x), 8, False)))) + .3 * szum(len(x)); return poglos((formant(g, ((180, 1), (330, .9), (610, .6), (1240, .35))) * np.minimum(1, x / .5) * np.minimum(1, (dl - x) / 1.2)), 2.5, 2600, .5)
@d('zgrzyt', .8, '80k', True)
def _():
    n = SR * 7; b = np.array([filtr(szum(n), 70, kolo=True) * 5 * (1 + .4 * wolny(n, 2)) for _ in range(2)])
    for _ in range(11): dl = R(1., 2.6); x = t(dl); q = norm(skrzyp(dl, 14, 70)) * np.sin(np.pi * x / dl) ** 1.2 * R(.4, 1) * .8; s, p = R(0, 7), R(.2, .8); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    return b
@d('huk', .95, '72k')
def _(): x = t(2.4); return poglos(ud(41, 2.4, 2.6) * 1.3 + ud(67, 2.4, 5) + filtr(szum(len(x)), 500) * np.exp(-x * 13) * 1.6 + metal(2.4, ((143, .3), (211, .25), (389, .15)), 3.5), 2.6, 1800, .5)
@d('wrota', .95, '96k')
def _():
    dl = 5.; x = t(dl); y = filtr(szum(len(x)), 160) * 4 * np.minimum(1, x / .15) * np.minimum(1, (dl - x) / 1.6) * (1 + .4 * wolny(len(x), 11, False)) + 1.6 * norm(skrzyp(dl, 11, 46)) * np.minimum(1, (dl - x) / 1.5) + 1.2 * norm(skrzyp(dl, 60, 170)) * np.sin(np.pi * x / dl) ** 2 * .5; wst(y, ud(38, 2, 2.4) * 2.2 + filtr(szum(SR * 2), 900) * np.exp(-t(2) * 12) * 2, 0); wst(y, ud(44, 1.4, 4) * 1.8 + filtr(szum(SR * 1.4), 700) * np.exp(-t(1.4) * 14) * 1.4, 3.2); return poglos(y, 2.8, 2400, .4)
@d('wiatr', .8, '80k', True)
def _():
    n = SR * 9; w = [szum(n) for _ in range(2)]; m = wolny(n, .35); return np.array([sum(pas(q, c * .82, c * 1.22, kolo=True) * np.exp(-(np.log2(c / (330 * 2 ** (.55 * m))) / .55) ** 2) for c in np.geomspace(90, 1700, 13)) * (1 + .25 * m) + filtr(q, 110, kolo=True) * 2 for q in w])
@d('pekniecie', .95)
def _(): b = np.zeros(int(SR * 1.2)); [wst(b, pas(szum(SR * .08), 400, 5200) * np.exp(-t(.08) * R(50, 130)), k * R(.01, .045), R(.3, 1)) for k in range(9)]; wst(b, ud(95, .8, 9), 0, 1.4); return b
@d('spadek', .85, '80k')
def _(): x = t(2.6); w = szum(len(x)); f0 = np.interp(x, [0, 1.4, 2.6], [300, 2400, 1500]); y = sum(pas(w, c * .75, c * 1.33) * np.exp(-(np.log2(f0 / c) / .7) ** 2) for c in np.geomspace(200, 4500, 13)); return poglos(y * np.minimum(1, x / .5) * np.minimum(1, (2.6 - x) / .7), 1.5, 5000, .3)

# ---------- ściany ----------
@d('kamien', .85, '80k', True)
def _():
    n = SR * 5; b = np.array([filtr(szum(n), 130, kolo=True) * 5 * (1 + .5 * wolny(n, 14)) + pas(szum(n), 250, 1800, kolo=True) * 1.0 * np.maximum(0, 1 + .9 * wolny(n, 22)) for _ in range(2)])
    for _ in range(60): q, s, p = trz() * R(.4, 1) * 1.6, R(0, 5), R(0, 1); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    return b
@d('serce', .9, petla=True)
def _(): b = np.zeros(int(SR * 1.8)); [kol(b, ud(f, .35, 15) + filtr(szum(SR * .35), 140) * np.exp(-t(.35) * 22) * 2, k, a) for k, f, a in ((.1, 52, 1), (.36, 61, .7), (1.0, 52, 1), (1.26, 61, .7))]; return b
@d('zgniot', .97, '80k')
def _():
    b = np.zeros(int(SR * 2.2)); [wst(b, pas(szum(SR * .1), R(200, 700), R(2000, 6000)) * np.exp(-t(.1) * R(35, 110)), R(0, .75) ** 1.5, R(.4, 1.2)) for _ in range(34)]; wst(b, ud(48, 1.8, 3.6) * 2.4 + filtr(szum(SR * 1.8), 420) * np.exp(-t(1.8) * 7) * 2.2, .04); x = t(.6); wst(b, pas(szum(len(x)), 300, 1500) * np.sin(np.pi * x / .6) ** 2 * (1 + .9 * np.sin(2 * np.pi * 27 * x)), .3, .9); return poglos(np.tanh(b * .8), 1.6, 2400, .3)

# ---------- postać z ciemności ----------
def gardlo(dl, f, F, chr_=.35):      # rzężenie: rzadkie, nierówne drgania fałdów głosowych przez formanty
    x = t(dl); n = len(x); f = f(x) * (1 + .10 * wolny(n, 14, False)); fa = np.cumsum(f) / SR; z = np.zeros(n); z[np.nonzero(np.diff(np.floor(fa)))[0]] = 1; z = signal.lfilter([1], [1, -.93], z * (1 + .35 * szum(n))); return formant(z + chr_ * .05 * szum(n), F)
@d('rzezi', .85, '72k')
def _(): dl = 2.6; x = t(dl); return mono(poglos(gardlo(dl, lambda x: np.interp(x, [0, .8, 2.6], [34, 24, 11]), ((560, 1), (1080, .8), (2450, .5), (3500, .25))) * np.minimum(1, x / .15) * np.minimum(1, (dl - x) / .4), 1.0, 5000, .22))
def szept(b, s, dl, fn, glos=1):
    x = t(dl); z = pas(szum(len(x)), *((3800, 9500) if glos < 0 else (250, 7000))); y = z if glos < 0 else formant(z, fn); fn_ = fn if glos >= 0 else None; void = fn_; kol(b, norm(y) * np.sin(np.pi * x / dl) ** .8, s, abs(glos))
SAM = {'a': ((760, 1), (1250, .8), (2600, .5)), 'e': ((560, 1), (1800, .8), (2550, .5)), 'i': ((310, .7), (2250, 1), (3000, .6)), 'o': ((520, 1), (880, .9), (2500, .3)), 'u': ((340, 1), (720, .9), (2300, .25))}
@d('szept1', .8, '72k')
def _(): b = np.zeros(int(SR * 2.2)); [szept(b, *q) for q in ((.05, .20, None, -.55), (.18, .30, SAM['e'], .9), (.46, .16, None, -.35), (.60, .5, SAM['i'], .9), (1.05, .22, None, -.6), (1.22, .75, SAM['a'], 1))]; return poglos(b[:int(SR * 2.1)], .9, 7000, .25)
@d('szepty', .7, '72k', True)
def _():
    n = SR * 9; b = np.zeros((2, n))
    for _ in range(95): q = np.zeros(int(SR * .5)); g = R(0, 1) < .35; dl = R(.08, .34); szept(q, 0, dl, SAM['aeiou'[int(R(0, 5))]], -R(.15, .4) if g else R(.4, 1)); s, p = R(0, 9), R(0, 1); kol(b[0], q, s, 1 - p); kol(b[1], q, s, p)
    return poglos(b, 2.0, 6000, .5, True)
@d('chichot', .8, '72k')
def _():
    b = np.zeros(int(SR * 2.2)); s = .05
    for k in range(9): dl = .115 + .012 * k; x = t(dl); f = (330 - 16 * k) * (1 + .22 * np.exp(-x * 22)); z = signal.sawtooth(ton(f)) * .6 + szum(len(x)) * .55; wst(b, norm(formant(z, ((720, 1), (1500, .8), (2900, .6)))) * np.sin(np.pi * x / dl) ** .7, s, .55 + .45 * np.sin(np.pi * (k + 1) / 10)); s += dl + .055 + .008 * k
    return mono(poglos(b, 1.2, 5000, .3))
@d('smyk', .8, '80k')
def _():
    dl = 2.6; x = t(dl); y = np.zeros((2, len(x)))
    for k, f in enumerate((1108, 1175, 1245, 1319, 1480, 2217)): q = signal.sawtooth(ton(f * (1 + .012 * x / dl + .006 * np.sin(2 * np.pi * R(6, 9) * x + k)))); y[k % 2] += q; y[1 - k % 2] += .4 * q
    return poglos(np.array([pas(q, 700, 7500) for q in y]) * np.minimum(1, x / .5) ** 2 * np.minimum(1, (dl - x) / .5), 1.6, 6500, .4)
@d('wrzask', .98, '96k')
def _():
    dl = 1.5; x = t(dl); n = len(x); y = np.zeros(n)
    for k, (f0, f1) in enumerate(((620, 1350), (655, 1180), (310, 540), (930, 2100))): f = np.interp(x, [0, .10, .8, 1.5], [f0, f1, f1 * .94, f1 * .55]) * (1 + .05 * wolny(n, 70, False)); y += signal.sawtooth(ton(f)) * (1, .8, .9, .5)[k]
    y = formant(y * (1 + .6 * wolny(n, 110, False)) + 1.2 * szum(n), ((900, 1), (1500, 1), (2700, 1.2), (3900, .9), (6200, .4))); y = np.tanh(norm(y) * 4) * np.minimum(1, x / .012) * np.minimum(1, (dl - x) / .5); wst(y, ud(45, .9, 5) * 1.0, 0); return poglos(y, 1.3, 7000, .25)
