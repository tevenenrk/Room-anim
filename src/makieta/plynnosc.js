// Limit klatek na telefonie, żeby się tak nie grzał. Ekran woła rysowanie w swoim stałym rytmie (60, 90, 120 Hz), a tu wybieramy, co które wezwanie wykorzystać:
// limit zawsze dzieli rytm ekranu bez reszty, bo nierówne odstępy szarpią bardziej niż mniejsza, ale równa liczba klatek. Komputera i gogli to nie dotyczy.
const ZNANE = [60, 72, 75, 90, 100, 120, 144, 165, 240];

// co ile wezwań rysować na ekranie o danym rytmie
export function coIle(hz, tryb) {
  if (tryb === 'maks') return 1; if (tryb === 'oszcz') return Math.max(1, Math.round(hz / 30)); if (tryb === 'spokoj') return Math.max(1, Math.round(hz / 15)); if (tryb === 'panel') return Math.max(1, Math.round(hz / 20));
  if (hz <= 62) return 1; return Math.max(1, Math.ceil(hz / 50 - 1e-6));      // zrównoważona: 60 na ekranie 60 Hz, 45 na 90 Hz, 40 na 120 Hz
}
export class Tempo {
  constructor() { this.hz = 60; this.P = []; this.poprz = 0; this.rys = -1e9; this.czysta = false; this.cel = 0; }
  // rytm ekranu z odstępów po wezwaniach, w których nic nie rysowaliśmy (tylko one nie są wydłużone pracą), i z odstępów krótszych, niż się spodziewamy
  zmierz(d) {
    if (d < 3 || d > 60 || !this.czysta && d > 750 / this.hz) return; const P = this.P; P.push(d); if (P.length < 24) return; const m = [...P].sort((a, b) => a - b)[8]; P.length = 0;
    const f = 1000 / m; let n = ZNANE[0]; for (const z of ZNANE) if (Math.abs(z / f - 1) < Math.abs(n / f - 1)) n = z; this.hz = n;
  }
  // true: to wezwanie pomijamy, na ekranie zostaje poprzedni obraz
  pomin(ms, tryb) {
    const d = ms - this.poprz; this.poprz = ms; this.zmierz(d); const T = 1000 / this.hz, n = coIle(this.hz, tryb); this.cel = n * T; if (n > 1 && ms - this.rys < (n - 0.5) * T) { this.czysta = true; return true; }
    this.czysta = false; this.rys = ms; return false;
  }
  // czas klatki bez celowego czekania: według niego gra ocenia, czy telefon nie nadąża i trzeba uprościć grafikę
  bezCzekania(ms) { return ms - Math.max(0, this.cel - 1000 / 60); }
}
