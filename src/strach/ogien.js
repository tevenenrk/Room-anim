import * as THREE from 'three';
import { V, rnd, clamp } from '../matma.js';
import { szumTex, ZAR } from '../szum.js';
import { U, swiatlo } from './swiat.js';

// Języki ognia: każdy to jedna płaszczyzna obrócona do widza, a płomień liczy się w shaderze z przesuwającego się szumu.
const NJ = 110;
class Jezyki {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(NJ * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(NJ * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.a); g.setAttribute('aS', this.b); g.instanceCount = 0; this.g = g;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: `attribute vec4 aP; attribute vec2 aS; varying vec2 vU; varying vec2 vS; varying float vD; void main(){ vU = vec2(position.x * 2.0, position.y); vS = aS; vec3 k = cameraPosition - aP.xyz; vec3 b = normalize(vec3(k.z, 0.0, -k.x)); vec3 p = aP.xyz + b * position.x * aP.w * 1.1 + vec3(0.0, position.y * aP.w * 1.55 - aP.w * 0.12, 0.0); vD = length(k); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); vec4 q = projectionMatrix * viewMatrix * vec4(p + k / vD * min(0.40 * aP.w, vD * 0.5), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }`, fragmentShader: `varying vec2 vU, vS; varying float vD; uniform sampler2D szum; uniform float uCzas; ${ZAR}
      void main(){ float y = vU.y, s = vS.x, t = uCzas * (0.85 + 0.3 * fract(s * 7.0)); float n = texture2D(szum, vec2(vU.x * 0.26 + s, y * 0.22 - t * 0.36)).r, m = texture2D(szum, vec2(vU.x * 0.62 + s * 3.0, y * 0.52 - t * 0.75)).b; float x = vU.x + (n - 0.5) * 1.1 * y + (m - 0.5) * 0.45 * y; float sz = 0.78 * pow(max(0.0, 1.0 - y), 0.75); float k = 1.0 - abs(x) / max(sz, 0.001); if (k <= 0.0) discard; float f = clamp(k * 0.95 + (n - 0.5) * 2.1 + (m - 0.5) * 1.7 - y * 0.40 - 0.05, 0.0, 1.0) * smoothstep(0.0, 0.42, y + (m - 0.5) * 0.25) * smoothstep(1.0, 0.72, abs(vU.x)) * smoothstep(1.0, 0.8, y) * vS.y; f = smoothstep(0.08, 1.05, f); vec3 c = zar(clamp(f * 0.80, 0.0, 1.0)) * f * 1.05; gl_FragColor = vec4(c, f * 0.4); }` })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m);
  }
}
// Pożar: front ognia rozchodzi się od iskry (to samo pole liczy shader pokoju, który spopiela powierzchnie), a płomienie siedzą tam, gdzie front właśnie przechodzi.
export class Ogien {
  constructor(scene, pokoj, cz) {
    this.cz = cz; this.j = new Jezyki(scene); this.P = pokoj; const d = szumTex().image.data, n = 256, w = (v) => ((v % n) + n) % n, tx = (x, y, k) => { const a = x * n - 0.5, b = y * n - 0.5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = (u, v) => d[(w(v) * n + w(u)) * 4 + k] / 255; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; }, Z = U.uZr.value;
    this.pole = (p) => Math.hypot(p.x - Z.x, (p.y - Z.y) * 0.75, p.z - Z.z) * 0.15 + (tx((p.x + p.y * 0.6) * 0.11, (p.z - p.y * 0.4) * 0.11, 0) - 0.5) * 0.42 + (tx((p.x * 0.7 + p.y) * 0.5, (p.z + p.y * 0.8) * 0.5, 2) - 0.5) * 0.12;
    this.M = null; this.L = [V(), V(), V()]; this.mig = [1, 1, 1];
  }
  // miejsca, z których mogą strzelać płomienie: blaty, szafy, ściany, trochę podłogi; nic bliżej niż 1,1 m od widza
  punkty(glowa) {
    const { x0, x1, z0, z1, H, dane } = this.P, M = []; const dod = (x, y, z, s, w = 1) => { if (Math.hypot(x - glowa.x, z - glowa.z) > 1.15) { const p = V(x, y, z); M.push({ p, s, w, f: this.pole(p) }); } };
    for (const e of dane.elementy) { if (!e.nazwa) continue; const g = e.y + e.wys / 2, il = Math.max(4, Math.round((e.szer * e.gl + (e.szer + e.gl) * e.wys * 0.5) * 16)); for (let i = 0; i < il; i++) { const s = Math.random() < 0.45, biur = /Biurko/.test(e.nazwa); s ? dod(e.x + rnd(-0.5, 0.5) * e.szer, biur ? 0.76 : g, e.z + rnd(-0.5, 0.5) * e.gl, rnd(0.28, 0.55), 1.4) : dod(e.x + (Math.random() < 0.5 ? -0.5 : 0.5) * e.szer, rnd(0.05, 1) * (biur ? 0.75 : g), e.z + rnd(-0.5, 0.5) * e.gl, rnd(0.2, 0.42)); } }
    for (let i = 0; i < 380; i++) { const s = Math.floor(rnd(4)), y = rnd(0.05, 0.92) * H; s === 0 ? dod(x1 - 0.04, y, rnd(z0, z1), rnd(0.3, 0.6)) : s === 1 ? dod(rnd(1.6, x1), y, z0 + 0.04, rnd(0.3, 0.6)) : s === 2 ? dod(rnd(1.6, x1), y, z1 - 0.04, rnd(0.3, 0.6)) : dod(rnd(1.8, x1), 0.02, rnd(z0, z1), rnd(0.16, 0.32), 0.7); }
    for (const m of M) { m.s *= 2.5; m.z = Math.random(); m.kol = Math.random(); } M.sort((a, b) => a.kol - b.kol); this.M = M; this.acc = this.dacc = 0; this.srodek = V().copy(U.uZr.value);
  }
  zero() { this.M = null; this.j.g.instanceCount = 0; }
  // moc 0–1; front – ile już zajął ogień (to samo, co uPal)
  krok(dt, front, moc, lekko, glowa) {
    const { M, cz } = this; if (!M) return; const A = M.filter((m) => m.f < front && m.f > front - 0.95), R = Math.random; let n = 0; const { a, b, g } = this.j, W = [];
    // z daleka najpierw, żeby bliższe płomienie zasłaniały dalsze
    for (const m of A) { if (W.length >= NJ * lekko) break; W.push(m); } W.sort((p, q) => q.p.distanceToSquared(glowa) - p.p.distanceToSquared(glowa));
    for (const m of W) { const w = front - m.f, si = Math.min(1, w / 0.10) * (1 - Math.max(0, (w - 0.62) / 0.33) ** 2), od = Math.hypot(m.p.x - glowa.x, m.p.z - glowa.z), r = m.s * (0.45 + 0.75 * Math.min(1, w / 0.3)) * Math.min(1, od / 2.4); a.setXYZW(n, m.p.x, Math.min(m.p.y, this.P.H - r * 1.25), m.p.z, r); b.setXY(n, m.z * 9, si * moc); n++; } g.instanceCount = n; a.needsUpdate = b.needsUpdate = true;
    if (A.length) { this.srodek.lerp(A[Math.floor(R() * A.length)].p, Math.min(1, dt * 1.2));
      this.dacc += dt * (6 + A.length * 0.13) * moc * lekko; while (this.dacc >= 1) { this.dacc--; const m = A[Math.floor(R() * A.length)]; if (R() < 0.75) cz.dodaj({ x: m.p.x, y: m.p.y + 0.1, z: m.p.z, vx: rnd(-0.5, 0.5), vy: rnd(0.5, 1.6), vz: rnd(-0.5, 0.5), life: rnd(1, 2.6), s: rnd(0.012, 0.028), typ: 1, r: 1.9, g: 0.8, b: 0.2, unos: 0.1, miota: 2.6 }); else cz.dodaj({ x: m.p.x, y: Math.min(this.P.H - 0.55, m.p.y + m.s), z: m.p.z, vx: rnd(-0.12, 0.12), vy: rnd(0.25, 0.45), vz: rnd(-0.12, 0.12), life: rnd(1.6, 2.8), s: 0.5, typ: 2, r: 0.03, g: 0.022, b: 0.018, a: 0.26, unos: -0.05, opor: 0.6, wzrost: 1.6 }); } }
    // światło ognia: dwa ogniska wędrują za frontem i drgają
    const s = clamp(A.length / 60) * moc; for (let i = 0; i < 3; i++) { this.mig[i] += (rnd(0.62, 1.32) - this.mig[i]) * Math.min(1, dt * 11); if (A.length && R() < dt * 1.4) this.L[i].userCel = A[Math.floor(R() * A.length)].p; const c = this.L[i].userCel || this.srodek; if (!this.L[i].lengthSq()) this.L[i].copy(this.srodek); this.L[i].lerp(c, Math.min(1, dt * 1.6)); const g = s * this.mig[i] * (i ? 1.1 : 1.6); swiatlo(i, _p.set(this.L[i].x * 0.88 + 0.25, Math.max(0.55, this.L[i].y + 0.25), this.L[i].z * 0.88), 3.0 * g, 1.15 * g, 0.28 * g, 0.55); }
  }
}
const _p = V();
