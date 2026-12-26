"""Dźwięki trybu rakiety, liczone w całości tutaj (szum, filtry, sinusy). Głos: surowe próbki z Kokoro-82M (Apache 2.0) z efektem radia.
Użycie: python3 dzwieki_rakiety.py KATALOG_Z_GLOSEM KATALOG_WYNIKOWY   (głos: pliki .f32, 24 kHz, mono)"""
import sys, os, subprocess, numpy as np
from scipy import signal
SR = 44100; r = np.random.default_rng(7); we, wy = sys.argv[1:3]; os.makedirs(wy, exist_ok=True)
def t(d): return np.arange(int(SR * d)) / SR
def szum(n): return r.standard_normal(int(n))
def filtr(x, f, typ='low', rz=2, kolo=False):
    s = signal.butter(rz, f, typ, fs=SR, output='sos')
    if not kolo: return signal.sosfilt(s, x)
    n = len(x); return signal.sosfilt(s, np.concatenate([x, x]))[n:]                       # pętla: filtr „rozgrzany” poprzednim obiegiem
def norm(x, a=0.9): return x / (np.max(np.abs(x)) + 1e-9) * a
def poglos_petla(x, dl, jas=5000):                                                          # splot kołowy: ogon pogłosu wraca na początek pętli
    n = x.shape[-1]; wyj = []
    for k in range(2):
        h = szum(n) * np.exp(-np.arange(n) / SR * 6.9 / dl); h = filtr(h, jas); h /= np.sqrt(np.sum(h ** 2)); wyj.append(np.fft.irfft(np.fft.rfft(x if x.ndim == 1 else x[k]) * np.fft.rfft(h), n))
    return np.array(wyj)
def zapisz(n, x, br='96k', petla=False):
    x = np.atleast_2d(x)
    if petla: x = np.concatenate([x[:, -SR // 4:], x, x[:, :SR // 4]], 1)                   # zapas po obu stronach, bo mp3 dokłada ciszę; odtwarzacz zapętla środek
    d = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes(); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{wy}/{n}.mp3'], input=d); assert p.returncode == 0
    print(n, f'{x.shape[1] / SR:.2f} s', 'szczyt %.2f' % np.max(np.abs(x)), 'rms %.3f' % np.sqrt(np.mean(x ** 2)), os.path.getsize(f'{wy}/{n}.mp3') // 1024, 'KB')
# ---------- głos przez radio ----------
def ton(f, d=0.22): x = np.sin(2 * np.pi * f * t(d)); e = np.minimum(1, np.minimum(t(d), d - t(d)) / 0.008); return x * e * 0.16
for f in sorted(os.listdir(we)):
    if not f.endswith('.f32'): continue
    n = f[:-4]; x = np.fromfile(f'{we}/{f}', '<f4'); g = np.abs(x) > 0.02; i = np.argmax(g); j = len(x) - np.argmax(g[::-1]); x = x[max(0, i - 480):j + 1900]; x = signal.resample_poly(x, 147, 80)
    y = filtr(filtr(x, 330, 'high', 3), 3300, 'low', 4); y = norm(np.tanh(norm(y) * 2.6), 0.8); tr = filtr(filtr(szum(len(y)), 500, 'high'), 3000) * 0.010; y = y + tr
    if not n.startswith('l'): c = np.zeros(int(SR * 0.07)); y = np.concatenate([ton(2525), c, y, c, ton(2475)])
    zapisz('glos_' + n, y, '64k')
# ---------- silniki: dudnienie i trzaski fali uderzeniowej ----------
D = 9; n = int(SR * D); L = []
wsp = filtr(szum(n), 70, 'low', 3, True)
for k in range(2):
    niski = norm(wsp + 0.6 * filtr(szum(n), 55, 'low', 3, True)); sred = norm(filtr(szum(n), [60, 420], 'band', 2, True)); m = np.abs(filtr(szum(n), 14, 'low', 2, True)); m /= m.mean(); tr = np.zeros(n); q = r.integers(0, n, 900); tr[q] = r.random(900) ** 3 * 3
    e = np.exp(-np.arange(1600) / 260); e[:30] *= np.linspace(0, 1, 30); trz = np.fft.irfft(np.fft.rfft(tr) * np.fft.rfft(np.r_[e * np.sin(np.arange(1600) / SR * 2 * np.pi * 95), np.zeros(n - 1600)]), n); szor = filtr(szum(n), [300, 2600], 'band', 1, True)
    L.append(niski * 0.8 + sred * (0.35 + 0.3 * m) + norm(trz) * 0.55 + norm(szor) * 0.16 * m)
zapisz('silnik', norm(np.tanh(norm(np.array(L), 1.5)), 0.92), '112k', True)
# to samo słyszane przez kadłub, w próżni: tylko niskie drgania
x = np.array([norm(filtr(szum(n), 90, 'low', 4, True)) * 0.7 + 0.18 * sum(np.sin(2 * np.pi * round(f * D) / D * t(D) + p + k) for f, p in [(41, 0), (61.7, 1), (82.3, 2)]) for k in range(2)]); zapisz('kadlub', norm(x, 0.85), '64k', True)
# ---------- drżenie pokoju: naczynia, regały, szyby ----------
D = 6; n = int(SR * D); L = []
for k in range(2):
    y = norm(filtr(szum(n), 60, 'low', 3, True)) * 0.55
    for f, g, od in [(2300, 0.05, 0.06), (3150, 0.04, 0.05), (940, 0.09, 0.03), (520, 0.12, 0.03), (4200, 0.025, 0.08)]:
        im = np.zeros(n); q = 0
        while q < n: im[q] = r.random() ** 1.5; q += int(SR * r.uniform(0.035, 0.11))
        e = np.sin(2 * np.pi * f * r.uniform(0.97, 1.03) * t(0.3)) * np.exp(-t(0.3) / od / 0.6); y += np.fft.irfft(np.fft.rfft(im) * np.fft.rfft(np.r_[e, np.zeros(n - len(e))]), n) * g * 3
    L.append(y)
zapisz('drzenie', norm(np.array(L), 0.85), '80k', True)
# ---------- zapłon, mur, gruz, drewno, szkło ----------
T = t(6.5); L = [norm(filtr(szum(len(T)), 120, 'low', 3)) * np.minimum(1, T / 0.5) * np.exp(-T / 2.6) + norm(filtr(szum(len(T)), [90, 900], 'band')) * 0.45 * np.minimum(1, (T / 0.9) ** 2) * np.exp(-T / 1.9) + 0.8 * np.sin(2 * np.pi * (46 * T - 3 * T * T)) * np.exp(-T / 0.7) for _ in 'LP']; zapisz('zaplon', norm(np.tanh(norm(np.array(L), 1.8)), 0.92), '96k')
def stuki(d, ile, f0, f1, zan, rozk):                                                       # pojedyncze uderzenia kawałków
    y = np.zeros((2, int(SR * (d + 0.6))))
    for _ in range(ile):
        q = int(SR * d * r.random() ** rozk); f = r.uniform(f0, f1); m = t(0.35); z = szum(len(m)); e = np.exp(-m / (zan * r.uniform(0.5, 1.6))); u = (filtr(z, [f, f * 2.4], 'band', 1) + 0.5 * np.sin(2 * np.pi * f * m)) * e * r.random() ** 1.6; p = r.random(); y[0, q:q + len(m)] += u * (1 - p) ** 0.5; y[1, q:q + len(m)] += u * p ** 0.5
    return y
T = t(4.6); huk = np.array([norm(filtr(szum(len(T)), 95, 'low', 3)) * np.exp(-T / 0.75) + 0.7 * norm(filtr(szum(len(T)), [140, 1600], 'band')) * np.exp(-T / 0.42) + 0.7 * np.sin(2 * np.pi * (52 * T - 6 * T * T)) * np.exp(-T / 0.5) for _ in 'LP']); g = stuki(4, 190, 160, 900, 0.05, 1.7); zapisz('mur', norm(np.tanh(norm(huk, 1.5) + norm(g, 0.8)[:, :huk.shape[1]]), 0.92), '112k')
g = stuki(5, 260, 120, 1300, 0.045, 1.2); T = np.arange(g.shape[1]) / SR; g = norm(g) + np.array([norm(filtr(szum(len(T)), [80, 700], 'band')) * 0.35 * np.exp(-T / 2) for _ in 'LP']); zapisz('gruz', norm(np.tanh(g * 1.5), 0.85), '96k')
g = stuki(1.3, 46, 260, 1100, 0.03, 1.5); zapisz('drewno', norm(g, 0.85), '80k')
y = np.zeros((2, int(SR * 2.4)))
for _ in range(120): q = int(SR * 1.5 * r.random() ** 2.1); f = r.uniform(2100, 8200); m = t(0.5); u = np.sin(2 * np.pi * f * m) * np.exp(-m * r.uniform(9, 34)) * r.random(); p = r.random(); y[0, q:q + len(m)] += u * (1 - p); y[1, q:q + len(m)] += u * p
y += np.array([filtr(szum(y.shape[1]), 2500, 'high') * np.exp(-np.arange(y.shape[1]) / SR * 14) * 0.9 for _ in 'LP']); zapisz('szklo', norm(y, 0.8), '96k')
x = np.sin(2 * np.pi * 880 * t(0.13)) * np.minimum(1, np.minimum(t(0.13), 0.13 - t(0.13)) / 0.006); zapisz('pik', x * 0.5, '48k')
# wiatr wokół rozbitego pokoju
D = 8; n = int(SR * D); L = []
for k in range(2): m = np.abs(filtr(szum(n), 0.7, 'low', 2, True)); m /= m.max(); L.append(norm(filtr(szum(n), [120, 700], 'band', 1, True)) * (0.35 + 0.65 * m) + 0.25 * norm(filtr(szum(n), [900, 3500], 'band', 1, True)) * m)
zapisz('wiatr', norm(np.array(L), 0.8), '64k', True)
# przelot obok Księżyca: niski, miękki szum
T = t(9); e = np.exp(-((T - 4.5) / 1.9) ** 2); zapisz('przelot', norm(np.array([norm(filtr(szum(len(T)), [40, 260], 'band')) * e * (0.5 + 0.5 * np.clip((T - 2 - 0 + (k * 2 - 1) * 1.2) / 5, 0, 1)) + 0.35 * np.sin(2 * np.pi * np.cumsum(58 + 10 * np.tanh(-(T - 4.5))) / SR) * e for k in range(2)]), 0.8), '64k')
# ---------- muzyka: spokojne plamy dźwięku, zapętlone bez szwu ----------
def muzyka(akordy, takt, jas, dzwonki, pog, basy):
    n = int(SR * takt * len(akordy)); D = n / SR; T = np.arange(n) / SR; s = np.zeros((2, n))
    def nuta(f, i, dl, amp, pan):
        f = round(f * D) / D; u = ((T - i * takt + takt * 0.45) % D) / (dl * takt); e = np.where(u < 1, np.sin(np.pi * np.clip(u, 0, 1)) ** 1.4, 0)
        for k in range(2):
            for h, a in [(1, 1), (2, 0.32 * jas), (3, 0.13 * jas), (4, 0.05 * jas)]:
                for od in (-1, 1): ff = round(f * h * (1 + od * 0.0016) * D) / D; s[k] += np.sin(2 * np.pi * ff * T + r.uniform(0, 6.28)) * e * a * amp * (0.5 + 0.5 * (pan if k else -pan))
    for i, A in enumerate(akordy):
        for j, m in enumerate(A): nuta(440 * 2 ** ((m - 69) / 12), i, 1.75, 0.16, r.uniform(-0.7, 0.7))
        nuta(440 * 2 ** ((A[0] - 12 - 69) / 12), i, 1.6, 0.26 * basy, 0)
    if dzwonki:
        for i, A in enumerate(akordy):
            for j in range(dzwonki):
                m = A[r.integers(1, len(A))] + 12 * r.integers(1, 3); q = int((i + (j + r.uniform(-0.1, 0.25)) / dzwonki) * takt * SR); f = 440 * 2 ** ((m - 69) / 12); tt = t(4); u = np.sin(2 * np.pi * f * tt + 0.8 * np.sin(2 * np.pi * f * 2.01 * tt) * np.exp(-tt * 3)) * np.exp(-tt * 1.3) * np.minimum(1, tt / 0.01) * 0.10 * r.uniform(0.4, 1); p = r.uniform(0.15, 0.85); ix = (q + np.arange(len(u))) % n; s[0][ix] += u * (1 - p); s[1][ix] += u * p
    return norm(s * 0.45 + poglos_petla(s, pog) * 0.8, 0.8)
zapisz('muzyka_orbita', muzyka([[50, 57, 61, 64, 66], [47, 54, 57, 61, 64], [43, 55, 59, 62, 66], [45, 52, 59, 62, 64]], 8, 0.9, 5, 5, 0.9), '96k', True)
zapisz('muzyka_dal', muzyka([[40, 52, 55, 59, 66], [36, 52, 55, 59, 62], [45, 52, 55, 60, 64], [38, 50, 57, 60, 66], [40, 47, 55, 62, 66]], 9, 0.55, 3, 7, 1.2), '96k', True)
