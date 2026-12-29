import * as THREE from 'three';
import { mat, KONIEC } from '../makieta/swiatlo.js';

// Efekty strzałów i wybuchów: dym, kurz, ogień, błysk i smugi pocisków w jednej siatce. Współrzędne to metry miasta.
// Kolor z mnożoną przezroczystością: blask ma alfę 0, więc tylko dodaje światło, a dym zasłania.
const N = 220, DYM = 0, BLASK = 1, SMUGA = 2, los = Math.random, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Efekty {
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2), H = new THREE.InstancedBufferGeometry(); H.setAttribute('position', q.attributes.position); H.setIndex(q.index); this.A = {}; for (const k of ['iA', 'iB', 'iC']) H.setAttribute(k, this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); H.instanceCount = 0;
    this.m = new THREE.Mesh(H, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      v: `attribute vec4 iA, iB, iC; varying vec2 vQ; varying vec4 vK; varying float vT, vR; void main(){ vQ = position.xy; vK = iC; vT = iB.w; vR = iA.w + iA.x; vec3 oko = (uInv * vec4(cameraPosition, 1.0)).xyz, p;
        if (iB.w > 1.5) { vec3 d = iB.xyz - iA.xyz; float l = length(d); d /= max(l, 1e-4); vec3 s = normalize(cross(d, oko - iA.xyz - d * dot(oko - iA.xyz, d) + vec3(1e-5))); float w = max(iA.w, distance(oko, iA.xyz) * 0.0011); p = mix(iA.xyz, iB.xyz, position.y * 0.5 + 0.5) + s * position.x * w; }
        else { vec3 z = normalize(oko - iA.xyz), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x); float c = cos(iB.x), t = sin(iB.x); vec2 r = mat2(c, t, -t, c) * position.xy * iA.w; p = iA.xyz + x * r.x + y * r.y; } rzut(p); }`,
      f: `varying vec2 vQ; varying vec4 vK; varying float vT, vR; float sz(vec2 p){ return texture2D(uSzum, p).r; } void main(){ if (vT > 1.5) { float a = (1.0 - vQ.x * vQ.x) * smoothstep(-1.0, 0.6, vQ.y); gl_FragColor = vec4(vK.rgb * a, a * vK.a); ${KONIEC} return; }
        float r = length(vQ); if (r > 1.0) discard; if (vT > 0.5) { float a = pow(1.0 - r, 1.8); gl_FragColor = vec4(vK.rgb * a, a * vK.a); ${KONIEC} return; }
        float s = sz(vQ * 0.16 + fract(vR * 7.31)) * 0.65 + sz(vQ * 0.41 + fract(vR * 3.7)) * 0.35, a = vK.a * smoothstep(1.0, 0.25, r + (0.5 - s) * 0.9); if (a < 0.004) discard; vec3 c = vK.rgb * (uSlK * 0.30 + mix(uZiem, uNieb, 0.62) * 0.9 + LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc) * (0.72 + 0.5 * s + 0.16 * vQ.y); gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} }` })); this.m.frustumCulled = false; this.m.renderOrder = 9; this.m.visible = false; this.L = []; this._k = V();
  }
  daj(o) { if (this.L.length >= N) this.L.shift(); o.t = 0; o.k0 = los() * 6.28; o.wk ??= (los() - 0.5) * 1.6; this.L.push(o); return o; }
  // p: miejsce, v: prędkość, T: czas życia, s0 → s1: promień, kol, a: krycie, g: opadanie (ujemne unosi)
  dym(p, v, T, s0, s1, kol, a = 0.5, op = {}) { this.daj({ typ: DYM, p: p.clone(), v: v ? v.clone() : V(), T, s0, s1, kol, a, g: op.g ?? -0.4, op: op.op ?? 2.2, od: op.od || 0 }); }
  blask(p, T, s, kol, op = {}) { this.daj({ typ: BLASK, p: p.clone(), v: V(), T, s0: s, s1: op.s1 ?? s * 1.25, kol, a: 0, g: 0, op: 0, od: op.od || 0 }); }
  // pocisk świetlny: odcinek długości dl lecący od a do b
  smuga(a, b, v, dl, w, kol) { const l = a.distanceTo(b); if (l < 1) return; this.daj({ typ: SMUGA, p: a.clone(), b: b.clone(), k: b.clone().sub(a).divideScalar(l), l, vv: v, dl: Math.min(dl, l), T: (l + dl) / v, s0: w, kol, a: 0 }); }
  strzal(p, k, r = 1) { this.blask(p, 0.045, 0.075 * r, [4.2, 2.5, 1.0]); this.blask(this._k.copy(p).addScaledVector(k, 0.09 * r), 0.04, 0.05 * r, [3.6, 2.0, 0.7]); this.dym(this._k.copy(p).addScaledVector(k, 0.12), V(k.x * 1.6, 0.5, k.z * 1.6), 0.55, 0.04 * r, 0.26 * r, [0.62, 0.62, 0.64], 0.22, { op: 3 }); }
  pyl(p, n, kol, r = 1) { for (let i = 0; i < 2; i++) this.dym(p, V(n.x * 1.6 + (los() - 0.5) * 1.2, n.y * 1.5 + 0.5 + los() * 0.6, n.z * 1.6 + (los() - 0.5) * 1.2), 0.5 + los() * 0.4, 0.05 * r, (0.24 + los() * 0.16) * r, kol, 0.45, { g: 0.6, op: 4 }); }
  wybuch(p, r = 1) {
    this.blask(p, 0.16, 3.4 * r, [16, 9, 3.6], { s1: 5.5 * r }); for (let i = 0; i < 11; i++) { const a = los() * 6.28, h = los(), q = V(p.x + Math.cos(a) * 0.8 * r, p.y + h * 1.0 * r, p.z + Math.sin(a) * 0.8 * r); this.blask(q, 0.28 + los() * 0.34, (0.7 + los() * 0.7) * r, [6.5, 2.2 + los(), 0.4], { od: los() * 0.12, s1: 1.7 * r }); }
    for (let i = 0; i < 18; i++) { const a = los() * 6.28, s = 1.5 + los() * 4.5; this.dym(p, V(Math.cos(a) * s, 1.4 + los() * 4.6, Math.sin(a) * s), 1.6 + los() * 2.2, 0.6 * r, (1.7 + los() * 1.7) * r, i % 3 ? [0.10, 0.10, 0.11] : [0.30, 0.27, 0.24], 0.75, { g: -1.1, op: 1.7, od: 0.05 + los() * 0.10 }); }
  }
  // dym i ogień z uszkodzonego auta: wołane raz na kilka klatek
  pozar(p, ogien) { this.dym(p, V((los() - 0.5) * 0.5, 1.4 + los() * 0.8, (los() - 0.5) * 0.5), 1.8 + los() * 1.4, 0.22, 1.0 + los() * 0.6, ogien ? [0.06, 0.06, 0.065] : [0.42, 0.42, 0.43], ogien ? 0.62 : 0.34, { g: -0.9, op: 0.5 }); if (ogien) this.blask(V(p.x + (los() - 0.5) * 0.7, p.y + los() * 0.35, p.z + (los() - 0.5) * 0.7), 0.30 + los() * 0.2, 0.34 + los() * 0.2, [3.6, 1.15, 0.2], { s1: 0.10 }); }
  krok(dt) {
    const { iA, iB, iC } = this.A; let n = 0; for (let i = this.L.length - 1; i >= 0; i--) { const o = this.L[i]; o.t += dt; if (o.t > o.T + (o.od || 0)) this.L.splice(i, 1); }
    for (const o of this.L) {
      const t = o.t - (o.od || 0); if (t < 0) continue; const u = t / o.T, q = n * 4; if (o.typ === SMUGA) { const c = Math.min(o.l, t * o.vv + o.dl * 0.3), d = Math.max(0, t * o.vv - o.dl * 0.7), k = o.k; iA.array.set([o.p.x + k.x * d, o.p.y + k.y * d, o.p.z + k.z * d, o.s0], q); iB.array.set([o.p.x + k.x * c, o.p.y + k.y * c, o.p.z + k.z * c, 2], q); iC.array.set([...o.kol, 0], q); n++; continue; }
      if (o.typ === DYM) { const f = Math.exp(-o.op * dt); o.v.x *= f; o.v.z *= f; o.v.y = o.v.y * f - o.g * dt; o.p.addScaledVector(o.v, dt); } const s = o.s0 + (o.s1 - o.s0) * (o.typ === DYM ? 1 - (1 - u) ** 2 : u), w = o.typ === DYM ? Math.min(1, u * 9) * (1 - u) ** 1.2 : (1 - u) ** 1.5; iA.array.set([o.p.x, o.p.y, o.p.z, s], q); iB.array.set([o.k0 + o.wk * t, 0, 0, o.typ], q); if (o.typ === DYM) iC.array.set([...o.kol, o.a * w], q); else iC.array.set([o.kol[0] * w, o.kol[1] * w, o.kol[2] * w, 0], q); n++;
    }
    this.m.geometry.instanceCount = n; this.m.visible = n > 0; if (n) for (const k in this.A) { const a = this.A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}

// Dźwięki liczone w przeglądarce: strzał = szum przez filtr + niski łomot + trzask (z repozytorium vr-brainstorm, src/trench/audio.js), ciosy, przeładowanie, wybuch.
export class Dzwieki {
  constructor() { this.B = null; this.ost = {}; }
  przygotuj(c) {
    if (this.B || !c) return; const sr = c.sampleRate, b = (T, f) => { const q = c.createBuffer(1, Math.ceil(sr * T), sr), d = q.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) { d[i] = f(i / sr); m = Math.max(m, Math.abs(d[i])); } const n = Math.min(400, d.length); for (let i = 0; i < d.length; i++) d[i] = d[i] / (m || 1) * Math.min(1, (d.length - i) / n); return q; }, lp = (cz) => { let y = 0; const a = 1 - Math.exp(-6.283 * cz / sr); return () => (y += a * (Math.random() * 2 - 1 - y)); }, S = Math.sin, P = 6.28319;
    const strzal = (T, cz, lom, zan, tr) => { const n = lp(cz), n2 = lp(cz * 0.25); return b(T, (t) => Math.tanh((n() * 2.6 * Math.exp(-t * zan) + n2() * 2.2 * Math.exp(-t * zan * 0.45) + S(P * lom * t * (1 - t * 0.5)) * 1.1 * Math.exp(-t * zan * 1.1) + (t < 0.0025 ? (Math.random() * 2 - 1) * 2 * tr : 0)) * 1.7)); };
    this.B = { pistolet: strzal(0.5, 3600, 130, 13, 0.8), pm: strzal(0.36, 4300, 150, 17, 0.9), karabin: strzal(0.62, 4200, 95, 10, 1), dzialko: strzal(0.7, 2600, 66, 8, 0.9), wybuch: strzal(2.8, 900, 40, 1.9, 0.6),
      klik: b(0.05, (t) => (t < 0.004 ? Math.random() * 2 - 1 : 0) + S(P * 2400 * t) * Math.exp(-t * 300) * 0.6), magout: b(0.2, (t) => (t < 0.005 ? (Math.random() * 2 - 1) * 0.8 : 0) + S(P * 900 * t) * Math.exp(-t * 60) * 0.4 + (t > 0.06 ? S(P * 1800 * (t - 0.06)) * Math.exp(-(t - 0.06) * 120) * 0.3 : 0)), magin: b(0.24, (t) => { const k = (u) => (u > 0 && u < 0.006 ? Math.random() * 2 - 1 : 0) + (u > 0 ? S(P * 1400 * u) * Math.exp(-u * 160) * 0.5 : 0); return k(t) * 0.8 + k(t - 0.11); }),
      blacha: b(0.32, (t) => (S(P * 1250 * t) * 0.5 + S(P * 1870 * t) * 0.35 + (Math.random() - 0.5) * 0.7 * Math.exp(-t * 60)) * Math.exp(-t * 14)), kurz: (() => { const n = lp(1800); return b(0.28, (t) => n() * Math.exp(-t * 18)); })(), trafiony: (() => { const n = lp(900); return b(0.26, (t) => n() * 2.2 * Math.exp(-t * 26) + S(P * 110 * t) * Math.exp(-t * 30) * 0.5); })(),
      cios: (() => { const n = lp(2200); return b(0.24, (t) => n() * 2.6 * Math.exp(-t * 34) + S(P * (150 - t * 420) * t) * Math.exp(-t * 20) * 0.9); })(), blok: (() => { const n = lp(1500); return b(0.16, (t) => n() * 2 * Math.exp(-t * 42) + S(P * 210 * t) * Math.exp(-t * 36) * 0.4); })(), swist: (() => { const n = lp(1700), m = lp(500); return b(0.24, (t) => (n() - m()) * Math.sin(Math.PI * Math.min(1, t / 0.24)) ** 2); })(), upadek: (() => { const n = lp(500); return b(0.4, (t) => n() * 2.4 * Math.exp(-t * 12) + S(P * (84 - t * 90) * t) * Math.exp(-t * 11)); })(), znak: b(0.09, (t) => (S(P * 3100 * t) * 0.5 + S(P * 4650 * t) * 0.3) * Math.exp(-t * 70)) };
  }
  // dal: metry od słuchającego, bok: −1…1 lewo–prawo
  graj(c, co, gl = 1, ton = 1, dal = 0, bok = 0) {
    if (!c || c.state !== 'running') return; this.przygotuj(c); const t = c.currentTime, g0 = gl / (1 + dal * 0.055); if (g0 < 0.012 || t - (this.ost[co] ?? -1) < 0.03) return; this.ost[co] = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.B[co]; s.playbackRate.value = ton; g.gain.value = g0; let k = s; if (dal > 25) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, 9000 / (1 + dal * 0.05)); k.connect(f); k = f; } k.connect(g); k = g; if (bok && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, bok)); k.connect(p); k = p; } k.connect(c.destination); s.start(t + Math.min(0.5, dal / 340));
  }
}
