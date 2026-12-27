// Mikrofon (16 kHz, porcje po 0,1 s) i głos rozmówcy: kolejka dźwięku ustawiona w przestrzeni, z której odczytywany jest ruch ust.
const zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)); let ctx = null;
export function audio() { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A({ latencyHint: 'interactive' }); } if (ctx.state !== 'running') ctx.resume?.().catch?.(() => {}); return ctx; }
const WATEK = `registerProcessor('mikrofon', class extends AudioWorkletProcessor {
  constructor(){ super(); this.r = sampleRate / 16000; this.f = 0; this.s = 0; this.n = 0; this.o = new Int16Array(1600); this.i = 0; this.e = 0; }
  process(W){ const a = W[0][0]; if (!a) return true; for (let i = 0; i < a.length; i++) { this.s += a[i]; this.n++; this.f += 1; if (this.f >= this.r) { this.f -= this.r; const v = Math.max(-1, Math.min(1, this.s / this.n)); this.s = 0; this.n = 0; this.e += v * v; this.o[this.i++] = v * 32767; if (this.i === 1600) { this.port.postMessage([this.o, Math.sqrt(this.e / 1600)], [this.o.buffer]); this.o = new Int16Array(1600); this.i = 0; this.e = 0; } } } return true; } });`;
let modul = null; export const mikrofonStan = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return 'prompt'; } };
export class Mikrofon {
  async start(na) {      // na(Int16Array, głośność 0–1)
    if (this.s) return; const c = audio(); if (!c || !navigator.mediaDevices?.getUserMedia) throw new Error('brak'); this.chce = true; const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); if (!this.chce) { s.getTracks().forEach((t) => t.stop()); return; } this.s = s;
    if (!modul) { const u = URL.createObjectURL(new Blob([WATEK], { type: 'text/javascript' })); modul = c.audioWorklet.addModule(u); } await modul; if (!this.s) return; this.w = c.createMediaStreamSource(s); this.p = new AudioWorkletNode(c, 'mikrofon', { numberOfOutputs: 0 }); this.p.port.onmessage = (e) => { this.glosno = e.data[1]; na(e.data[0], e.data[1]); }; this.w.connect(this.p);
  }
  stop() { this.chce = false; this.s?.getTracks().forEach((t) => t.stop()); this.w?.disconnect(); if (this.p) this.p.port.onmessage = null; this.s = this.w = this.p = null; this.glosno = 0; }
  get dziala() { return !!this.p; }
}
export class Glos {
  constructor() { const c = this.c = audio(); this.Z = new Set(); this.kon = 0; this.u = { o: 0, w: 0, s: 0 }; if (!c) return; this.g = c.createGain(); this.g.gain.value = 1.25; this.a = c.createAnalyser(); this.a.fftSize = 1024; this.a.smoothingTimeConstant = 0.3; this.pan = c.createPanner(); this.pan.panningModel = 'HRTF'; this.pan.distanceModel = 'inverse'; this.pan.refDistance = 1.4; this.pan.rolloffFactor = 0.7; this.g.connect(this.a); this.a.connect(this.pan).connect(c.destination); this.cz = new Float32Array(1024); this.wi = new Uint8Array(512); }
  dodaj(i16, rate = 24000) { const c = this.c; if (!c || !i16.length) return; const b = c.createBuffer(1, i16.length, rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = i16[i] / 32768; const s = c.createBufferSource(); s.buffer = b; s.connect(this.g); const t = Math.max(this.kon, c.currentTime + (this.kon < c.currentTime ? 0.09 : 0)); s.start(t); this.kon = t + b.duration; this.Z.add(s); s.onended = () => this.Z.delete(s); }
  przerwij() { for (const s of this.Z) { s.onended = null; try { s.stop(); } catch { /* już skończony */ } } this.Z.clear(); this.kon = 0; }
  get gra() { return !!this.c && this.kon > this.c.currentTime + 0.02; }
  // usta z dźwięku: otwarcie z głośności, zaokrąglenie i rozciągnięcie z barwy
  usta(dt) { const u = this.u, g = 1 - Math.exp(-dt / 0.045); let o = 0, w = 0, s = 0; if (this.gra) { this.a.getFloatTimeDomainData(this.cz); let e = 0; for (let i = 0; i < 1024; i += 2) e += this.cz[i] ** 2; e = Math.sqrt(e / 512); this.a.getByteFrequencyData(this.wi); const hz = this.c.sampleRate / 1024, pas = (a, b) => { let q = 0, n = 0; for (let i = Math.floor(a / hz); i < b / hz; i++) { q += this.wi[i]; n++; } return q / n / 255; }, n1 = pas(200, 700), n2 = pas(800, 1500), n3 = pas(1700, 3400); o = zak(e * 5.5 - 0.03) * (0.45 + 0.8 * zak(n2 / (n1 + 0.05))); s = zak((n3 / (n1 + 0.05) - 0.55) * 1.6) * zak(e * 9); w = zak((0.75 - n2 / (n1 + 0.05)) * 1.6) * zak(e * 9) * (1 - s); } u.o += (zak(o) - u.o) * g; u.w += (w * 0.75 - u.w) * g; u.s += (s * 0.7 - u.s) * g; return u; }
  // gdzie jest głowa rozmówcy względem głowy słuchacza (x w prawo, y w górę, z w tył)
  gdzie(v) { const p = this.pan; if (!p) return; const t = this.c.currentTime; if (p.positionX) { p.positionX.setTargetAtTime(v.x, t, 0.03); p.positionY.setTargetAtTime(v.y, t, 0.03); p.positionZ.setTargetAtTime(v.z, t, 0.03); } else p.setPosition(v.x, v.y, v.z); }
}
// Bez klucza Gemini zdania czyta głos przeglądarki, jeśli zna ten język; w przeciwnym razie zostaje sam napis.
export function czytaj(t, en, meski, na) { const S = window.speechSynthesis, V = S?.getVoices?.().filter((v) => v.lang.toLowerCase().startsWith(en ? 'en' : 'pl')) || []; if (!V.length) return false; const u = new SpeechSynthesisUtterance(t); u.voice = V.find((v) => /natural|online|google/i.test(v.name)) || V[0]; u.lang = u.voice.lang; u.pitch = meski ? 0.85 : 1.1; u.onstart = () => na(true); u.onend = u.onerror = () => na(false); S.cancel(); S.speak(u); return true; }
export const cicho = () => window.speechSynthesis?.cancel?.();
