"""Głos tyranozaura z trzech nagrań z Freesound (podanych przez właściciela strony) → assets/dzwieki/*.mp3
python -I narzedzia/ryki.py <katalog z a.wav, b.wav, c.wav (mono 44,1 kHz)> <katalog wyjściowy>
a = 529462 caveboytup „t-rex-calls”, b = 89550 cgeffex „dinosaur_loud-roar2”, c = 607940 bolkmar „tyrannosaurus-rex-fight-roar-02”
Każdy głos składa się z krótkiego, ostrego początku (b, c) i długiego, żywego środka (a); ryk z daleka traci wysokie tony i wraca echem od lasu."""
import sys, os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfiltfilt, fftconvolve
SR, (WE, WY) = 44100, sys.argv[1:3]
def wez(n):
    w = wave.open(f'{WE}/{n}.wav'); return np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768.0
Z = {n: wez(n) for n in 'abc'}
def kaw(n, t0, t1, tempo=1.0, wej=0.02, wyj=0.25):
    x = Z[n][int(t0 * SR):int(t1 * SR)]; m = int(len(x) / tempo); y = np.interp(np.arange(m) * tempo, np.arange(len(x)), x); a, b = int(wej * SR), min(m, int(wyj * SR)); y[:a] *= np.linspace(0, 1, a); y[m - b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; return y / (np.sqrt((y ** 2).mean()) + 1e-9) * 0.16
def f(x, typ, hz): return sosfiltfilt(butter(2, hz, typ, fs=SR, output='sos'), x)
def miks(dl, *L):
    o = np.zeros(int(dl * SR))
    for t, x, g in L: i = int(t * SR); k = min(len(x), len(o) - i); o[i:i + k] += x[:k] * g
    return o
def pilnuj(x, rms, wyj=0.3):
    x = f(x, 'highpass', 32); b = int(wyj * SR); x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; e = np.sqrt((x ** 2).mean()); x = x / e * rms; return np.tanh(x * 1.15) / 1.15 * 0.97 if abs(x).max() > 0.9 else x
r = np.random.default_rng(3)
def las(x, dl=2.6):      # echo od ściany lasu: kilka wyraźnych odbić i długi, ciemny pogłos
    n = int(dl * SR); t = np.arange(n) / SR; h = r.standard_normal(n) * np.exp(-t * 2.3) * np.minimum(1, t * 6) * 0.010; h = f(h, 'lowpass', 1100); h[0] = 1
    for d, g in ((0.19, 0.34), (0.43, 0.26), (0.78, 0.18), (1.21, 0.10)): h[int(d * SR)] += g
    return fftconvolve(np.concatenate([x, np.zeros(n)]), h)[:len(x) + n]
G = {
    'ryk1': pilnuj(miks(3.5, (0, kaw('b', 0.18, 2.0, 0.80, 0.01, 0.9), 1.25), (0.05, kaw('a', 36.75, 40.2, 1.0, 0.25, 0.6), 0.75), (0, kaw('c', 2.55, 3.9, 0.85, 0.01, 0.6), 0.7)), 0.24, 0.5),
    'ryk2': pilnuj(miks(3.5, (0, kaw('c', 0.55, 1.75, 0.78, 0.01, 0.6), 0.9), (0.02, kaw('b', 0.18, 2.0, 0.88, 0.01, 0.8), 1.0), (0.05, kaw('a', 27.3, 30.8, 0.96, 0.2, 0.7), 0.95)), 0.24, 0.5),
    'rykW': pilnuj(miks(4.5, (0, kaw('c', 2.55, 3.9, 0.72, 0.01, 0.7), 0.8), (0, kaw('b', 0.18, 2.0, 0.72, 0.01, 1.2), 1.1), (0.1, kaw('a', 41.3, 45.8, 1.0, 0.35, 0.7), 1.05), (1.9, kaw('b', 0.25, 2.0, 0.64, 0.25, 1.2), 0.8)), 0.25, 0.6),
    'rykKr': pilnuj(miks(1.9, (0, kaw('c', 2.55, 3.9, 0.88, 0.01, 0.6), 1.0), (0, kaw('b', 0.2, 1.7, 0.95, 0.01, 0.8), 0.8)), 0.24, 0.4),
    'atak1': pilnuj(miks(1.35, (0, kaw('c', 0.55, 1.75, 0.92, 0.01, 0.5), 1.0), (0, kaw('a', 0.15, 1.55, 1.05, 0.02, 0.4), 0.45)), 0.20),
    'atak2': pilnuj(miks(1.65, (0, kaw('a', 0.15, 1.55, 0.86, 0.02, 0.4), 1.0), (0.1, kaw('c', 2.55, 3.8, 1.0, 0.02, 0.5), 0.4)), 0.20),
    'warkot1': pilnuj(kaw('a', 19.45, 21.95, 0.84, 0.08, 0.5), 0.15), 'warkot2': pilnuj(kaw('a', 22.95, 25.55, 0.88, 0.1, 0.5), 0.15), 'warkot3': pilnuj(kaw('a', 15.7, 18.4, 0.9, 0.1, 0.5), 0.15),
    'pomruk1': pilnuj(kaw('a', 4.3, 8.9, 1.0, 0.4, 0.8), 0.17), 'pomruk2': pilnuj(kaw('a', 10.5, 15.1, 0.94, 0.4, 0.8), 0.17),
    'fuk2': pilnuj(kaw('a', 2.35, 3.3, 0.9, 0.02, 0.2), 0.14, 0.15),
    'rykD1': pilnuj(las(f(miks(7.0, (0, kaw('a', 26.4, 33.2, 0.98, 0.8, 1.5), 1.0)), 'lowpass', 950)), 0.16, 1.2), 'rykD2': pilnuj(las(f(miks(4.6, (0, kaw('a', 36.7, 41.0, 0.94, 0.4, 1.2), 1.0), (0.1, kaw('b', 0.18, 2.0, 0.7, 0.05, 1.0), 0.6)), 'lowpass', 950)), 0.16, 1.2),
}
for n, x in G.items():
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k' if n.startswith('rykD') else '96k', f'{WY}/{n}.mp3'], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    print(n, round(len(x) / SR, 2), 's  szczyt', round(abs(x).max(), 2), ' rms', round(float(np.sqrt((x ** 2).mean())), 3), os.path.getsize(f'{WY}/{n}.mp3') // 1024, 'kB')
