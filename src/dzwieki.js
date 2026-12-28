import * as THREE from 'three';

// Głos tyranozaura to prawdziwe nagrania złożone w osobne odgłosy (narzedzia/ryki.py); diplodok, kroki i skrzeki są policzone modelem gardła (narzedzia/dzwieki.mjs); mur, szkło, drewno i dżungla powstają w kodzie.
const PLIKI = { ryk: ['ryk1', 'ryk2'], rykW: ['rykW'], rykD: ['rykD1', 'rykD2'], rykKr: ['rykKr'], atak: ['atak1', 'atak2'], warkot: ['warkot1', 'warkot2', 'warkot3'], pomruk: ['pomruk1', 'pomruk2'], oddech: ['oddech'], fuk: ['fuk'], fukT: ['fuk2', 'fuk'], klap: ['klap'], zew: ['zew1', 'zew2'], krok: ['krok1', 'krok2', 'krok3'], skrzek: ['skrzek'] };
const PI2 = Math.PI * 2;
export class Dzwieki {
  constructor(kamera, scena) { this.kamera = kamera; this.scena = scena; this.gotowe = false; }
  // pliki pobierają się razem z modelami, a rozpakowują po pierwszym kliknięciu
  pobierz() { return this.pliki ||= Promise.all(Object.entries(PLIKI).flatMap(([n, L]) => L.map((f) => fetch(`./assets/dzwieki/${f}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null).then((d) => [n, d])))); }
  // tworzone po pierwszym kliknięciu, bo przeglądarka inaczej nie pozwoli grać
  start() {
    if (this.sl) { if (this.ctx.state !== 'running') this.ctx.resume(); return; } this.sl = new THREE.AudioListener(); this.kamera.add(this.sl); const ctx = this.ctx = this.sl.context; ctx.resume?.(); const sr = ctx.sampleRate;
    const kom = ctx.createDynamicsCompressor(); kom.threshold.value = -14; kom.ratio.value = 5; kom.attack.value = 0.004; kom.release.value = 0.25; this.sl.setFilter(kom);
    const B = (dur, fn, szczyt = 1) => { const n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let m = 0; for (let i = 0; i < n; i++) { const v = fn(i / sr, i); d[i] = v; const a = Math.abs(v); if (a > m) m = a; } const k = szczyt / (m || 1); for (let i = 0; i < n; i++) d[i] *= k; return b; };
    const sz = () => Math.random() * 2 - 1, lp = (f) => { let y = 0; const a = 1 - Math.exp(-PI2 * f / sr); return (x) => (y += a * (x - y)); }, hp = (f) => { const l = lp(f); return (x) => x - l(x); };
    // rezonans: częstotliwość można zmieniać w trakcie
    const rez = (q) => { let a = 0, b = 0; return (x, f) => { const g = 2 * Math.sin(Math.PI * Math.min(f, sr / 6) / sr); b += g * a; const h = x - b - a / q; a += g * h; return a; }; };
    const petla = (dur, fn, szczyt) => { const z = 0.4, n = Math.floor(sr * z), b0 = B(dur + z, fn, szczyt), d = b0.getChannelData(0), N = d.length - n, b = ctx.createBuffer(1, N, sr), o = b.getChannelData(0); for (let i = 0; i < N; i++) { const w = i < n ? i / n : 1; o[i] = d[i] * Math.sqrt(w) + (i < n ? d[N + i] * Math.sqrt(1 - w) : 0); } return b; };
    const obw = (a, z) => (u) => Math.min(1, u / a) * Math.min(1, (1 - u) / z);
    this.b = {
      daleki: (() => { const n = lp(70); return B(1.8, (t) => (Math.sin(PI2 * (36 * t - 4 * t * t)) + n(sz()) * 5) * Math.min(1, t * 25) * Math.exp(-t * 3.6)); })(),
      mur: (() => { const n1 = lp(2200), n2 = lp(320), n3 = lp(90); let k = 0; return B(2.4, (t) => { if (Math.random() < 0.0045 * Math.exp(-t * 1.5)) k = (Math.random() - 0.5) * 6; k *= 0.986; return (n1(sz()) * 1.9 + n2(sz()) * 4 + n3(sz()) * 7 + n1(k) * 2.2) * (Math.exp(-t * 2.6) + 0.18 * Math.exp(-t * 1.1)) * Math.min(1, t * 160) + Math.sin(PI2 * 41 * t) * Math.exp(-t * 6) * 1.2; }); })(),
      trzask: (() => { const n = lp(3500), m = lp(500); let k = 0; return B(0.8, (t) => { if (Math.random() < 0.012 * Math.exp(-t * 5)) k = Math.random() - 0.5; k *= 0.95; return (n(sz()) * 0.6 + m(sz()) * 2) * Math.exp(-t * 11) + k * 2; }); })(),
      gruz: (() => { const n = lp(1500), m = lp(260); let k = 0; return B(0.5, (t) => { if (Math.random() < 0.004) k = sz() * 0.8; k *= 0.97; return (n(sz()) + m(sz()) * 3) * Math.exp(-t * 16) + k * Math.exp(-t * 6); }); })(),
      osuwa: (() => { const n = lp(900), m = lp(110), dr = lp(9); let k = 0; return B(4, (t) => { if (Math.random() < 0.0016 * Math.exp(-t * 0.6)) k = sz() * 3; k *= 0.985; return (n(sz()) * (0.6 + 9 * Math.abs(dr(sz()))) + m(sz()) * 5 + n(k)) * Math.min(1, t * 5) * Math.exp(-t * 0.95); }); })(),
      szklo: (() => { const h = hp(2200), T = Array.from({ length: 34 }, () => [Math.random() ** 1.7 * 0.9, 2300 + Math.random() * 6200, 9 + Math.random() * 26, 0.2 + Math.random()]); return B(1.6, (t) => { let v = h(sz()) * Math.exp(-t * 13) * 1.3; for (const [t0, f, z, a] of T) if (t > t0) v += Math.sin(PI2 * f * (t - t0)) * Math.exp(-(t - t0) * z) * a * 0.35; return v; }); })(),
      drewno: (() => { const r = rez(9), r2 = rez(7); let k = 0; return B(1.0, (t) => { if (Math.random() < 0.005 * Math.exp(-t * 3.5)) k = 1.5; k *= 0.7; return r(sz() * Math.exp(-t * 18) + k, 330) + r2(k + sz() * 0.2 * Math.exp(-t * 10), 900) * 0.8; }); })(),
      // tło dżungli: cykady, świerszcze i ptaki
      las: (() => { const h = hp(3800), l = lp(420), C = Array.from({ length: 5 }, () => [3600 + Math.random() * 2600, 17 + Math.random() * 26, Math.random() * 6, 0.25 + Math.random() * 0.5]), P = Array.from({ length: 16 }, () => [Math.random() * 9.2, 1100 + Math.random() * 2300, 0.10 + Math.random() * 0.22, Math.floor(1 + Math.random() * 4), 0.3 + Math.random() * 0.7, sz() * 900]); return petla(9.6, (t) => { let v = h(sz()) * 0.10 + l(sz()) * 0.9; for (const [f, m, q, a] of C) v += Math.sin(PI2 * f * t) * Math.max(0, Math.sin(PI2 * m * t)) ** 2 * a * 0.075 * (0.5 + 0.5 * Math.sin(t * 0.654 + q)); for (const [t0, f, d, n, a, s] of P) { const u = t - t0; if (u > 0 && u < d * n * 1.5) { const w = (u % (d * 1.5)) / d; if (w < 1) v += Math.sin(PI2 * (f * u + s * d * w * w * 0.5)) * Math.sin(Math.PI * w) * a * 0.22; } } return v; }); })(),
      wiatr: (() => { const n = lp(380), dr = lp(0.8); return petla(6, () => n(sz()) * (0.6 + 26 * Math.abs(dr(sz())))); })(),
    };
    this.pobierz().then((P) => { for (const [n, d] of P) if (d) ctx.decodeAudioData(d.slice(0)).then((b) => { (this.b[n] ||= []).push(b); }).catch(() => {}); });
    this.pula = Array.from({ length: 18 }, () => { const a = new THREE.PositionalAudio(this.sl); a.setDistanceModel('inverse'); a.setRolloffFactor(1); this.scena.add(a); return a; }); this.nr = 0; this.ost = {}; this.petle = {}; this.gotowe = true;
  }
  get ok() { return this.gotowe && this.ctx.state === 'running'; }
  // ref: odległość, do której słychać w pełni; przerwa: najkrótszy odstęp tego samego dźwięku
  graj(n, p, vol = 1, { tempo = 1, ref = 3, przerwa = 0.05, za } = {}) {
    if (!this.ok || vol < 0.01 || !this.b[n]) return null; const t = this.ctx.currentTime; if (t - (this.ost[n] ?? -9) < przerwa) return null; this.ost[n] = t; let a = this.pula.find((x) => !x.isPlaying); if (!a) { a = this.pula[this.nr = (this.nr + 1) % this.pula.length]; a.stop(); }
    let b = this.b[n]; if (Array.isArray(b)) { this.kol ||= {}; b = b[this.kol[n] = ((this.kol[n] ?? Math.floor(Math.random() * b.length)) + 1) % b.length]; } a.setBuffer(b); a.setRefDistance(ref); a.setVolume(vol); a.playbackRate = tempo * (0.94 + Math.random() * 0.12); a.position.copy(p); a.za = za || null; a.updateMatrixWorld(true); a.play(); a.t0 = t; a.kon = t + b.duration / a.playbackRate; return a;
  }
  petla(klucz, n, vol) { if (!this.ok) return; let a = this.petle[klucz]; if (!a) { a = this.petle[klucz] = new THREE.Audio(this.sl); a.setBuffer(this.b[n]); a.setLoop(true); a.setVolume(0); } a.setVolume(vol); if (vol > 0.002 && !a.isPlaying) a.play(); if (vol <= 0.002 && a.isPlaying) a.pause(); }
  // głośność głosu w tej chwili (0–1), żeby paszcza i gardło ruszały się razem z nagraniem
  obwiednia(b) { if (b.obw) return b.obw; const d = b.getChannelData(0), k = Math.floor(b.sampleRate / 40), n = Math.ceil(d.length / k), o = new Float32Array(n); let m = 1e-6; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * k; j < Math.min(d.length, (i + 1) * k); j += 3) s += d[j] * d[j]; o[i] = Math.sqrt(s / (k / 3)); m = Math.max(m, o[i]); } for (let i = 0; i < n; i++) o[i] = Math.min(1, o[i] / m * 1.25); return b.obw = o; }
  glosno(a) { if (!a || !a.isPlaying) return 0; const t = this.ctx.currentTime; if (t >= a.kon) return 0; const o = this.obwiednia(a.buffer); return o[Math.min(o.length - 1, Math.floor((t - a.t0) * a.playbackRate * 40))] || 0; }
  krok() { if (this.gotowe) for (const a of this.pula) if (a.za && a.isPlaying) a.position.copy(a.za); }
  cisza() { if (!this.gotowe) return; for (const a of this.pula) if (a.isPlaying) a.stop(); for (const a of Object.values(this.petle)) if (a.isPlaying) a.pause(); }
}
