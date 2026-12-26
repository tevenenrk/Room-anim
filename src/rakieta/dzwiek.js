import { krzywa, T } from './lot.js';
// Dźwięk trybu rakiety. Głośność pętli wynika wprost z miejsca na osi czasu, a pojedyncze dźwięki odzywają się,
// gdy animacja przechodzi przez ich chwilę do przodu. Po przewinięciu wszystko samo wraca na swoje miejsce.
const KAT = './assets/rakieta/dzwieki/', ZAPAS = 0.25;
const PETLE = {      // [głośność w czasie, jak mocno zwalnia razem z obrazem]
  drzenie: [krzywa([[T.zero - 0.2, 0], [T.zero + 1, 0.75], [T.sciana + 2, 0.85], [T.start, 0.35], [T.start + 12, 0.2], [T.obrot, 0.08], [T.orbita - 14, 0]]), 0.5],
  silnik: [krzywa([[T.zero, 0], [T.zero + 1.6, 0.28], [T.sciana, 0.38], [T.sciana + 2.5, 0.72], [T.start, 0.85], [T.start + 4, 1], [T.start + 20, 0.8], [T.obrot + 10, 0.36], [T.obrot + 22, 0.1], [T.orbita - 6, 0]]), 0.35],
  kadlub: [krzywa([[T.start + 14, 0], [T.obrot + 12, 0.42], [T.orbita - 2.5, 0.5], [T.orbita - 0.2, 0], [T.odlot - 7, 0], [T.odlot - 4, 0.42], [T.ksiezyc, 0.3], [T.uklad, 0.2], [T.gwiazdy, 0.12], [T.koniec, 0.07]]), 0.35],
  wiatr: [krzywa([[T.sciana + 0.2, 0], [T.sciana + 2.5, 0.32], [T.start, 0.34], [T.start + 14, 0.75], [T.obrot, 0.6], [T.obrot + 14, 0.18], [T.obrot + 24, 0]]), 0.3],
  muzyka_orbita: [krzywa([[T.orbita - 6, 0], [T.orbita + 7, 0.5], [T.odlot - 6, 0.5], [T.odlot + 8, 0.36], [T.ksiezyc, 0.3], [T.ksiezyc + 9, 0]]), 0],
  muzyka_dal: [krzywa([[T.ksiezyc - 2, 0], [T.ksiezyc + 11, 0.42], [T.uklad + 8, 0.52], [T.galaktyka, 0.62], [T.granica, 0.7], [T.koniec, 0.6]]), 0],
};
// [chwila, dźwięk, głośność, miejsce w pokoju (albo null = w słuchawkach), tempo]
const E = [T.licz, T.licz + 1, T.licz + 2, T.licz + 3, T.licz + 4].flatMap((t, i) => [[t, 'pik', 0.22, 'tv'], [t + 0.04, `glos_l${5 - i}`, 1, 'tv']]);
export const ZDARZENIA = [...E, [T.zero, 'glos_zaplon', 1, 'tv'], [T.zero + 0.75, 'zaplon', 0.85, null],
  [T.sciana, 'mur', 1, [3.4, 1.3, -0.4]], [T.sciana + 0.1, 'szklo', 0.5, [3.3, 1.2, -0.4]], [T.sciana + 0.75, 'mur', 0.7, [3.4, 1.4, 1.6], 1.12], [T.sciana + 1.25, 'mur', 0.85, [2.8, 2.6, 0.2], 0.86], [T.sciana + 1.9, 'gruz', 0.7, [2.6, 0.6, -0.6]], [T.sciana + 2.2, 'mur', 0.6, [1.9, 2.5, 0.4], 1.05], [T.sciana + 2.6, 'mur', 0.7, [2.4, 1.3, -2.6], 0.94], [T.sciana + 2.8, 'mur', 0.7, [2.4, 1.3, 2.9], 1.02], [T.sciana + 2.9, 'szklo', 0.45, [2, 1.4, -2.6], 0.9], [T.sciana + 3.45, 'mur', 0.8, [3, 0, 0], 0.76], [T.sciana + 3.6, 'drewno', 0.8, [3, 0.4, 0.2]], [T.sciana + 4, 'szklo', 0.55, [2.8, 1, -2], 1.15], [T.sciana + 4.3, 'gruz', 0.8, [2.6, 0, 0], 0.85], [T.sciana + 4.6, 'drewno', 0.7, [2.6, 0.3, 1], 0.85], [T.sciana + 5.4, 'mur', 0.5, [2.1, 0, -1], 0.9],
  [T.start, 'glos_start', 1, null], [T.start + 0.2, 'zaplon', 0.7, null, 0.85], [T.start + 9, 'glos_wieza', 0.9, null], [T.orbita - 0.1, 'glos_orbita', 0.95, null], [T.odlot - 6.4, 'glos_odlot', 0.95, null], [T.odlot - 5, 'zaplon', 0.22, null, 0.7], [T.ksiezyc - 4.6, 'przelot', 0.55, null], [T.ksiezyc - 3, 'glos_ksiezyc', 0.9, null], [T.jowisz - 0.8, 'przelot', 0.4, null, 0.8], [T.saturn - 0.8, 'przelot', 0.4, null, 0.9], [T.granica - 0.02, 'zaplon', 0.55, null, 0.55], [T.granica + 0.1, 'mur', 0.5, null, 0.5], [T.granica + 3.2, 'glos_koniec', 0.95, null]].sort((a, b) => a[0] - b[0]);
export class Dzwiek {
  constructor() { this.b = {}; this.p = {}; this.graja = new Set(); this.ost = null; this.glosnosc = 1; this.bledy = []; }
  // pliki można pobrać od razu, ale grać wolno dopiero po kliknięciu
  pobierz() { return (this.pliki ||= Promise.all([...new Set([...Object.keys(PETLE), ...ZDARZENIA.map((z) => z[1])])].map(async (n) => { try { const r = await fetch(KAT + n + '.mp3'); if (!r.ok) throw new Error(r.status); return [n, await r.arrayBuffer()]; } catch (e) { this.bledy.push(n + ': ' + e.message); return null; } }))); }
  async start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; } const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); c.resume(); const k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 6; k.attack.value = 0.004; k.release.value = 0.25; this.wyj = c.createGain(); this.wyj.gain.value = 0.85;
    // na końcu łagodne ograniczenie szczytów, żeby zapłon i walące się ściany nie trzeszczały
    const m = c.createWaveShaper(), K = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); K[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37)); } m.curve = K; const p = c.createGain(); p.gain.value = 0.5; this.wyj.connect(k).connect(p).connect(m).connect(c.destination); this.tlo = c.createGain(); this.tlo.connect(this.wyj); this.glos = c.createGain(); this.glos.gain.value = 1.7; this.glos.connect(p);      // głos idzie osobno, a tło pod nim cichnie
    for (const x of await this.pobierz()) { if (!x) continue; try { this.b[x[0]] = await c.decodeAudioData(x[1].slice(0)); } catch (e) { this.bledy.push(x[0] + ': ' + e.message); } }
    for (const n of Object.keys(PETLE)) { if (!this.b[n]) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; s.loopStart = ZAPAS / 2; s.loopEnd = ZAPAS / 2 + Math.round((this.b[n].duration - 2 * ZAPAS) * 2) / 2; g.gain.value = 0; s.connect(g).connect(this.tlo); s.start(0, ZAPAS); this.p[n] = { s, g, v: 0, r: 1 }; }
    this.gotowe = true;
  }
  zagraj([, n, vol, gdzie, tempo = 1], wolno) {
    const c = this.ctx, b = this.b[n]; if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = n.startsWith('glos') || n === 'pik' ? 1 : tempo * Math.max(0.45, Math.min(1.3, wolno ** 0.4)); g.gain.value = vol; s.connect(g); let wy = g;
    if (gdzie) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 0.8; const [x, y, z] = gdzie === 'tv' ? [3.2, 1.2, -0.385] : gdzie; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); g.connect(p); wy = p; } const mowa = n.startsWith('glos'); wy.connect(mowa ? this.glos : this.tlo); if (mowa) { const q = this.tlo.gain, od = c.currentTime; q.cancelScheduledValues(od); q.setTargetAtTime(0.24, od, 0.05); q.setTargetAtTime(1, od + b.duration, 0.35); } s.start(); this.graja.add(s); s.onended = () => { this.graja.delete(s); wy.disconnect(); };
  }
  ucisz() { for (const s of this.graja) { try { s.stop(); } catch { /* już skończył */ } } this.graja.clear(); if (this.tlo) { this.tlo.gain.cancelScheduledValues(0); this.tlo.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1); } }
  // glowa: położenie, przod i gora: kierunki patrzenia w pokoju
  krok(t, gra, predkosc, skok, glowa, przod, gora) {
    if (!this.gotowe || this.ctx.state !== 'running') { this.ost = t; this.skok = skok; return; } const c = this.ctx, teraz = c.currentTime;
    if (skok !== this.skok) { this.ucisz(); this.skok = skok; this.ost = t; } if (!gra && this.gral) this.ucisz(); this.gral = gra;
    if (gra && this.ost !== null && t > this.ost) for (const z of ZDARZENIA) if (z[0] > this.ost - (this.ost === 0 ? 1e-6 : 0) && z[0] <= t) this.zagraj(z, predkosc); this.ost = t;
    for (const [n, q] of Object.entries(this.p)) { const [f, w] = PETLE[n], v = gra ? f(t) : 0; if (Math.abs(v - q.v) > 0.004 || (v === 0 && q.v !== 0)) { q.g.gain.setTargetAtTime(v, teraz, gra ? 0.12 : t > T.koniec - 0.1 ? 1.6 : 0.15); q.v = v; } const r = w ? Math.max(0.5, Math.min(1.35, predkosc ** w)) : 1; if (Math.abs(r - q.r) > 0.01) { q.s.playbackRate.setTargetAtTime(r, teraz, 0.15); q.r = r; } }
    const l = c.listener; if (glowa) { if (l.positionX) { l.positionX.value = glowa.x; l.positionY.value = glowa.y; l.positionZ.value = glowa.z; l.forwardX.value = przod.x; l.forwardY.value = przod.y; l.forwardZ.value = przod.z; l.upX.value = gora.x; l.upY.value = gora.y; l.upZ.value = gora.z; } else { l.setPosition(glowa.x, glowa.y, glowa.z); l.setOrientation(przod.x, przod.y, przod.z, gora.x, gora.y, gora.z); } }
  }
}
