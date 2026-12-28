// Dźwięk „Magicznego pokoju”: pojedyncze odgłosy i pętle mają swoje miejsce w pokoju, muzyka gra w słuchawkach i płynnie się zmienia.
const M = './assets/magia/dzwieki/', R = './assets/rakieta/dzwieki/', ZAPAS = 0.25;
const PLIKI = { ...Object.fromEntries(['glos_hej1_0', 'glos_hej2_0', 'glos_ojoj_0', 'glos_robota_0', 'glos_hura_0', 'glos_smiech_0', 'glos_papa_0', 'glos_hej1_1', 'glos_hej3_1', 'glos_ojoj_1', 'glos_robota_1', 'glos_hura_1', 'glos_smiech_1', 'glos_papa_1', 'glos_chichot1_2', 'glos_chichot2_2', 'krok1', 'krok2', 'krok3', 'drzwiczki', 'kopyto1', 'kopyto2', 'kopyto3', 'parsk', 'ryk', 'chrup', 'strzal', 'wiezyczka', 'mlotek1', 'mlotek2', 'mlotek3', 'pila', 'klik1', 'klik2', 'klik3', 'klik4', 'gwizdek', 'magia', 'magia_dol', 'plusk1', 'plusk2', 'swist', 'silnik', 'gasienice', 'wodospad', 'woda', 'janczary', 'zima', 'marsz_krasnali', 'marsz_robota', 'walc_wrozek', 'walc_choinki', 'czolg_muz', 'woda_muz'].map((n) => [n, M])), mur: R, gruz: R, szklo: R, drewno: R };
export const MUZYKA = ['marsz_krasnali', 'czolg_muz', 'marsz_robota', 'walc_wrozek', 'woda_muz', 'walc_choinki'];
export class Dzwiek {
  constructor(pliki = PLIKI, muzyka = MUZYKA) { this.lista = pliki; this.muzy = muzyka; this.b = {}; this.p = {}; this.ost = {}; this.graja = new Set(); this.bledy = []; this.gotowe = false; this.mz = null; }
  pobierz() { return (this.pliki ||= Promise.all(Object.entries(this.lista).map(async ([n, k]) => { try { const r = await fetch(k + n + '.mp3'); if (!r.ok) throw new Error(r.status); return [n, await r.arrayBuffer()]; } catch (e) { this.bledy.push(n + ': ' + e.message); return null; } }))); }
  // grać wolno dopiero po kliknięciu
  async start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; } const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); c.resume(); const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.25; const m = c.createWaveShaper(), K = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); K[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37)); } m.curve = K; const g = c.createGain(); g.gain.value = 0.5; this.wyj = c.createGain(); this.wyj.gain.value = 0.9; this.wyj.connect(k).connect(g).connect(m).connect(c.destination); this.muz = c.createGain(); this.muz.connect(this.wyj);
    const P = await this.pobierz(); await Promise.all(P.map(async (x) => { if (!x) return; try { this.b[x[0]] = await c.decodeAudioData(x[1].slice(0)); } catch (e) { this.bledy.push(x[0] + ': ' + e.message); } })); this.gotowe = true;
  }
  get ok() { return this.gotowe && this.ctx.state === 'running'; }
  pan(p, ref) { const n = this.ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1; this.gdzie(n, p); return n; }
  gdzie(n, p) { if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z); }
  // p = null: w słuchawkach; za: punkt, za którym dźwięk ma podążać; przerwa: najkrótszy odstęp tego samego odgłosu
  graj(n, p, vol = 1, { tempo = 1, ref = 1.6, przerwa = 0.04, za = null, rozrzut = 0.05 } = {}) {
    if (!this.ok || vol < 0.01 || !this.b[n] || this.graja.size > 26) return null; const c = this.ctx, t = c.currentTime; if (t - (this.ost[n] ?? -9) < przerwa) return null; this.ost[n] = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.playbackRate.value = tempo * (1 + (Math.random() * 2 - 1) * rozrzut); g.gain.value = vol; s.connect(g); let w = g; const o = { s, za, pn: null }; if (p) { o.pn = w = this.pan(p, ref); g.connect(w); } w.connect(this.wyj); s.start(); this.graja.add(o); s.onended = () => { this.graja.delete(o); w.disconnect(); }; return o;
  }
  // losowy z ponumerowanych: los('krok', 3, …)
  los(n, ile, p, vol, o) { const k = this['_' + n] = ((this['_' + n] ?? 0) + 1 + Math.floor(Math.random() * (ile - 1))) % ile; return this.graj(n + (k + 1), p, vol, o); }
  petla(n, vol, p = null, tempo = 1, ref = 2) {
    if (!this.ok || !this.b[n]) return; let q = this.p[n]; const c = this.ctx, t = c.currentTime; if (!q) { if (vol < 0.003) return; const s = c.createBufferSource(), g = c.createGain(), b = this.b[n]; s.buffer = b; s.loop = true; s.loopStart = ZAPAS / 2; s.loopEnd = b.duration - 1.5 * ZAPAS; g.gain.value = 0; s.connect(g); let w = g; if (p) { w = this.pan(p, ref); g.connect(w); } w.connect(this.muzy.includes(n) ? this.muz : this.wyj); s.start(0, ZAPAS); q = this.p[n] = { s, g, w, pn: p ? w : null, v: 0, r: 1 }; }
    if (Math.abs(vol - q.v) > 0.004 || (vol === 0 && q.v)) { q.g.gain.setTargetAtTime(vol, t, 0.12); q.v = vol; } if (Math.abs(tempo - q.r) > 0.01) { q.s.playbackRate.setTargetAtTime(tempo, t, 0.1); q.r = tempo; } if (p && q.pn) this.gdzie(q.pn, p); q.uz = 1; if (vol < 0.003) { q.cich = (q.cich || 0) + 1; if (q.cich > 90) { q.s.stop(); q.w.disconnect(); delete this.p[n]; } } else q.cich = 0;
  }
  // muzyka: jedna naraz, płynne przejście
  muzyka(n, vol = 0.4) { this.mz = n; this.mv = vol; }
  krok(dt, glowa, przod, gora) {
    if (!this.ok) return; for (const n of this.muzy) { const q = this.p[n], cel = n === this.mz ? this.mv : 0; if (!q && !cel) continue; const v = q?.v || 0, k = v + Math.max(-dt * 0.35, Math.min(dt * 0.25, cel - v)); this.petla(n, k); } for (const [n, q] of Object.entries(this.p)) { if (!q.uz && !this.muzy.includes(n)) this.petla(n, Math.max(0, q.v - dt * 0.8)); q.uz = 0; }
    for (const o of this.graja) if (o.za && o.pn) this.gdzie(o.pn, o.za); const l = this.ctx.listener; if (l.positionX) { l.positionX.value = glowa.x; l.positionY.value = glowa.y; l.positionZ.value = glowa.z; l.forwardX.value = przod.x; l.forwardY.value = przod.y; l.forwardZ.value = przod.z; l.upX.value = gora.x; l.upY.value = gora.y; l.upZ.value = gora.z; } else { l.setPosition(glowa.x, glowa.y, glowa.z); l.setOrientation(przod.x, przod.y, przod.z, gora.x, gora.y, gora.z); }
  }
  cisza() { this.mz = null; for (const o of this.graja) { try { o.s.stop(); } catch { /* już skończył */ } } this.graja.clear(); for (const [n, q] of Object.entries(this.p)) { q.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); q.s.stop(this.ctx.currentTime + 0.8); delete this.p[n]; } }
}
