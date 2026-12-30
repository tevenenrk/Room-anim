import * as THREE from 'three';
import { mat, KONIEC } from './swiatlo.js';

// Czasza spadochronu z komór, linki, pokrowiec na plecach i dźwięki: plusk, pęd powietrza, otwarcie czaszy.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), gl = (x) => { x = zak(x); return x * x * (3 - 2 * x); }, OY = V(0, 1, 0);
const KOM = 9, R = 5.4, KAT = 0.66, KOL = [[0.86, 0.23, 0.10], [0.86, 0.23, 0.10], [0.92, 0.90, 0.84], [0.10, 0.22, 0.42], [0.92, 0.90, 0.84]];
const material = (uni, linie) => mat({ side: THREE.DoubleSide, uni, v: `attribute vec3 kk; uniform mat4 uB; uniform float uO, uT; varying vec3 vN, vK;
  void main(){ vec3 p = position; float s = mix(0.16, 1.0, uO), f = 1.0 - uO; ${linie ? 'float w = smoothstep(0.0, 1.0, p.y / 4.0); p.x *= mix(1.0, s, w); p.y *= mix(1.0, mix(0.72, 1.0, uO), w);' : 'p.x *= s; p.y *= mix(0.72, 1.0, uO); p.z *= mix(0.55, 1.0, uO); p += normal * sin(p.x * 9.0 + p.z * 5.0 + uT * 13.0) * (0.012 + 0.16 * f);'}
    vN = mat3(uB) * normal; vK = kk; rzut((uB * vec4(p, 1.0)).xyz); }`,
  f: `varying vec3 vN, vK; void main(){ vec3 n = normalize(vN), oko = normalize(vOko - vM); float tyl = dot(n, oko) < 0.0 ? 1.0 : 0.0; if (tyl > 0.5) n = -n; vec3 a = lin(vK); float sl = cien(vM, n); vec3 c = a * swiatlo(n, 0.9, sl, LAMPA * uNoc * 0.02); c += a * uSlK * max(-dot(n, uSl), 0.0) * 0.30;      // tkanina przepuszcza trochę światła
    gl_FragColor = vec4(mgla(max(c, 0.0)), 1.0); ${KONIEC} }` });
function geometria() {
  const NX = KOM * 4, NZ = 9, p = [], k = [], ix = [], w = (u, v, dol) => { const th = u * KAT, c = 2.55 * (1 - 0.30 * u * u), gr = 0.36 * (1 - 0.35 * u * u) * (1.48 * Math.sqrt(v) - 0.63 * v - 1.76 * v * v + 1.42 * v ** 3 - 0.51 * v ** 4) * 1.9, ko = Math.abs(Math.sin((u + 1) / 2 * KOM * Math.PI)), r = R + (dol ? -0.02 : gr + 0.07 * ko * Math.sin(Math.min(1, v * 2.2) * Math.PI / 2) * (1 - v * 0.6)); return [Math.sin(th) * r, Math.cos(th) * r, c * (0.36 - v)]; };
  const plat = (dol) => { const o = p.length / 3; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const v = (j / NZ) ** 1.4 * 0.985 + 0.015; p.push(...w(i / NX * 2 - 1, v, dol)); } for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = o + j * (NX + 1) + i, b = a + NX + 1; ix.push(...(dol ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); } }; plat(false); plat(true);
  // każda komora ma jeden kolor, dlatego trójkąty nie dzielą wierzchołków; wlot z przodu zostaje ciemny
  const P = [], N = [], g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g0.setIndex(ix); g0.computeVertexNormals(); const n0 = g0.attributes.normal.array; for (let t = 0; t < ix.length; t += 3) { const sx = (p[ix[t] * 3] + p[ix[t + 1] * 3] + p[ix[t + 2] * 3]) / 3, sy = (p[ix[t] * 3 + 1] + p[ix[t + 1] * 3 + 1] + p[ix[t + 2] * 3 + 1]) / 3, u = Math.atan2(sx, sy) / KAT, q = Math.floor(zak((u + 1) / 2, 0, 0.999) * KOM), c = KOL[Math.abs(q - 4)], dol = t >= ix.length / 2 ? 0.8 : 1; for (let e = 0; e < 3; e++) { const a = ix[t + e] * 3; P.push(p[a], p[a + 1], p[a + 2]); N.push(n0[a], n0[a + 1], n0[a + 2]); k.push(c[0] * dol, c[1] * dol, c[2] * dol); } }
  for (let i = 0; i < NX; i++) { const a = w(i / NX * 2 - 1, 0.015, false), b = w((i + 1) / NX * 2 - 1, 0.015, false), c = w(i / NX * 2 - 1, 0.015, true), d = w((i + 1) / NX * 2 - 1, 0.015, true); for (const q of [a, b, c, b, d, c]) { P.push(...q); N.push(0, 0, 1); k.push(0.05, 0.05, 0.06); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('kk', new THREE.Float32BufferAttribute(k, 3));
  // linki: wiązki od ramion rozchodzą się do dolnego płata
  const L = [], LN = [], LK = [], od = (a, b, k0) => { L.push(...a, ...b); LN.push(0, 1, 0, 0, 1, 0); LK.push(...k0, ...k0); }; for (const zn of [-1, 1]) for (const [v, z] of [[0.10, 0.05], [0.42, 0.01], [0.74, -0.04]]) { const h = [zn * 0.17, 0.52, z]; od([zn * 0.17, 0.02, z * 0.4], h, [0.12, 0.12, 0.14]); for (let q = 0; q < 5; q++) { const e = w(zn * (0.08 + q * 0.22), v, true), m = h.map((x, i) => x + (e[i] - x) * 0.62); m[0] = h[0] + (e[0] - h[0]) * 0.60; od(h, m, [0.80, 0.78, 0.72]); od(m, e, [0.80, 0.78, 0.72]); if (q < 4) od(m, w(zn * (0.19 + q * 0.22), v, true), [0.80, 0.78, 0.72]); } }
  for (const zn of [-1, 1]) { const h = [zn * 0.33, 0.46, 0.16]; for (let q = 1; q < 5; q++) od(h, w(zn * (0.30 + q * 0.17), 0.99, true), [0.82, 0.60, 0.12]); }
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); l.setAttribute('normal', new THREE.Float32BufferAttribute(LN, 3)); l.setAttribute('kk', new THREE.Float32BufferAttribute(LK, 3)); return [g, l];
}
function plecak() { const g = new THREE.BoxGeometry(0.30, 0.44, 0.15, 3, 4, 2).toNonIndexed(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1 - 0.22 * (Math.abs(y) / 0.22) ** 2 - 0.12 * (Math.abs(x) / 0.15) ** 2; if (z < 0) P.setZ(i, z * f); P.setX(i, x * (1 - 0.10 * (Math.abs(y) / 0.22) ** 3)); } g.computeVertexNormals(); const k = []; for (let i = 0; i < P.count; i++) k.push(...(Math.abs(P.getY(i)) < 0.06 ? [0.62, 0.24, 0.16] : [0.17, 0.19, 0.22])); g.setAttribute('kk', new THREE.Float32BufferAttribute(k, 3)); return g; }
const _q = new THREE.Quaternion(), _a = V(), _s = V(1, 1, 1);
export class Czasza {
  constructor(korzen) { this.korzen = korzen; this.g = null; this.o = 0; this.stan = null; this.t = 0; }
  zrob() { const [g, l] = geometria(); this.uni = { uB: { value: new THREE.Matrix4() }, uO: { value: 0 }, uT: { value: 0 } }; this.uP = { uB: { value: new THREE.Matrix4() }, uO: { value: 1 }, uT: { value: 0 } }; this.g = new THREE.Group(); this.czasza = new THREE.Mesh(g, material(this.uni, false)); this.linki = new THREE.LineSegments(l, material(this.uni, true)); this.plecak = new THREE.Mesh(plecak(), material(this.uP, false)); for (const m of [this.czasza, this.linki, this.plecak]) { m.frustumCulled = false; m.visible = false; this.g.add(m); } this.korzen.add(this.g); this.p = V(); this.q = new THREE.Quaternion(); }
  otworz() { if (!this.g) this.zrob(); this.stan = 'niesie'; this.t = 0; this.o = 0; }
  pusc() { if (this.stan) { this.stan = 'opada'; this.t = 0; } }
  schowaj() { this.stan = null; if (this.g) for (const m of this.g.children) m.visible = false; }
  krok(dt, A) {
    const pl = A.st === 'spad' || A.st === 'lot' && A.zSmig; if (!this.g) { if (!pl) return; this.zrob(); } const c = A.E.ludzie?.ja?.c; this.plecak.visible = !!(pl && c && !c.M); if (this.plecak.visible) { const k = c.b.i.klatka; c.pkt('klatka', 0, 0.02, -0.17, _a); _q.setFromAxisAngle(OY, c.k + (c.dkN || 0)).multiply(c.R[k]); this.uP.uB.value.compose(_a, _q, _s); }
    this.czasza.visible = this.linki.visible = !!this.stan; if (!this.stan) return; this.t += dt; this.uni.uT.value += dt; const M = this.uni.uB.value;
    if (this.stan === 'niesie') { this.o = gl((this.t - 0.25) / 0.95); this.q.setFromAxisAngle(OY, A.hk).multiply(A.q); const P = A.P; this.p.set(0, 0.46, 0).applyQuaternion(this.q); this.p.x += P.p.x; this.p.y += P.y + 0.93; this.p.z += P.p.z; this.uni.uO.value = this.o; M.compose(this.p, this.q, _s.set(1, 1, 1)); this.v0 = A.v.clone(); }
    else { const u = this.t / 1.5; if (u >= 1) { this.stan = null; this.czasza.visible = this.linki.visible = false; return; } this.p.y -= dt * (1.2 + 3.2 * u); this.p.addScaledVector(this.v0, dt * 0.35 * (1 - u)); this.uni.uO.value = 1 - 0.75 * gl(u * 1.1); this.linki.visible = u < 0.45; M.compose(this.p, this.q, _s.set(1, Math.max(0.04, 1 - gl(u) * 0.95), 1)); _s.set(1, 1, 1); }
  }
}
// dźwięki liczone w przeglądarce
export class Halas {
  constructor(ac) { this.ac = ac; }
  szum() { const c = this.ac(); if (!c) return null; if (!this.b || this.bc !== c) { this.bc = c; const n = c.sampleRate * 2, b = this.b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = this.b; return s; }
  puf(f0, f1, dl, gl0, typ = 'lowpass', atak = 0.008) { const s = this.szum(); if (!s) return; const c = this.bc, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain(); f.type = typ; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dl); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gl0, t + atak); g.gain.exponentialRampToValueAtTime(0.0008, t + dl); s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + dl + 0.05); }
  plusk(sila) { this.puf(2600, 420, 0.35 + sila * 0.5, 0.10 + sila * 0.30, 'lowpass', 0.012); if (sila > 0.2) this.puf(260, 70, 0.30 + sila * 0.25, 0.20 * sila + 0.05); }
  odbicie() { this.puf(700, 260, 0.12, 0.05); }
  czasza() { this.puf(500, 2200, 0.35, 0.22, 'bandpass', 0.10); setTimeout(() => this.puf(900, 120, 0.45, 0.42), 330); }
  // pęd powietrza podczas spadania
  wiatr(sila) { if (!this.w) { if (sila < 0.02) return; const s = this.szum(); if (!s) return; const c = this.bc; s.loop = true; const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = 0.6; g.gain.value = 0; s.connect(f).connect(g).connect(c.destination); s.start(); this.w = { f, g }; } const t = this.bc.currentTime; if (Math.abs(sila - (this.ws ?? -1)) < 0.004) return; this.ws = sila; this.w.g.gain.setTargetAtTime(sila * 0.32, t, 0.15); this.w.f.frequency.setTargetAtTime(260 + sila * 900, t, 0.2); }
}
