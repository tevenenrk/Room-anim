import * as THREE from 'three';
import { V, Q, X, Y, Z, clamp, lerp, gl, rnd } from '../matma.js';
import { U, materialRzeczy, GLEBIA } from './swiatlo.js';
import { ADD, Czastki } from '../szum.js';

const _m = new THREE.Matrix4(), _q = Q(), _s = V(), _p = V(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
// bryła z kolorowych części: [geometria, kolor]
export function zloz(L) { const P = [], N = [], K = [], c = new THREE.Color(); for (const [g, h] of L) { const n = g.index ? g.toNonIndexed() : g; c.set(h); P.push(...n.attributes.position.array); N.push(...n.attributes.normal.array); for (let i = 0; i < n.attributes.position.count; i++) K.push(c.r, c.g, c.b); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return G; }
const walec = (r0, r1, h, x = 0, y = 0, z = 0, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), pudlo = (a, b, c, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(a, b, c).translate(x, y, z);

// ---------- przejścia w ścianach ----------
export class Portale {
  constructor(iskry) { this.iskry = iskry; this.p = [0, 1, 2].map(() => ({ cel: 0, x: 0, v: 0, p: V(), n: V(), rx: 1, ry: 1 })); }
  // n: kierunek do środka pokoju; n = null: otwór w suficie
  otworz(i, p, n, rx, ry) { const o = this.p[i]; o.p.copy(p); o.n.copy(n || V()); o.rx = rx; o.ry = ry; o.cel = 1; o.suf = !n; U.uPorR.value[i].set(rx, ry, o.n.x, o.n.z); }
  zamknij(i) { this.p[i].cel = 0; }
  krok(dt) { this.p.forEach((o, i) => { const w = 2 * Math.PI * 0.55; o.v += ((o.cel - o.x) * w * w - o.v * w * 1.5) * dt; o.x = Math.max(0, o.x + o.v * dt); if (!o.cel && o.x < 0.02) { o.x = 0; o.v = 0; } U.uPor.value[i].set(o.p.x, o.p.y, o.p.z, o.x);
    if (o.x > 0.02 && o.rx > 0.4 && Math.random() < dt * (o.x < 0.95 ? 60 : 7)) { const a = Math.random() * 6.283, c = Math.cos(a) * o.rx * o.x, s = Math.sin(a) * o.ry * o.x, x = o.suf ? o.p.x + c : o.p.x - o.n.z * c, z = o.suf ? o.p.z + s : o.p.z + o.n.x * c, y = o.suf ? o.p.y - 0.03 : o.p.y + s; if (y > 0) this.iskry.dodaj({ x: x + o.n.x * 0.04, y, z: z + o.n.z * 0.04, vx: o.n.x * rnd(0.05, 0.5), vy: rnd(-0.1, 0.2), vz: o.n.z * rnd(0.05, 0.5), life: rnd(0.8, 2.2), s: rnd(0.008, 0.026), typ: 3, r: 0.6, g: 0.85, b: 1, a: 0.9, unos: -0.12, opor: 0.8, miota: 0.4 }); } }); }
  zero() { for (const o of this.p) o.cel = o.x = o.v = 0; for (const v of U.uPor.value) v.set(0, -50, 0, 0); }
  get otwarte() { let m = 0; for (const o of this.p) if (o.rx > 0.4) m = Math.max(m, o.x); return m; }
}
// okrągłe drzwiczki krasnoludków
export const DRZ = { rx: 0.185, ry: 0.235 };
export class Drzwiczki {
  constructor(scene, cien, por, nr) {
    this.por = por; this.nr = nr; const g = this.g = new THREE.Group(), { rx, ry } = DRZ; const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d'); for (let i = 0; i < 6; i++) { const h = 18 + Math.random() * 10; k.fillStyle = `hsl(${h}, 48%, ${26 + Math.random() * 9}%)`; k.fillRect(i * 43, 0, 42, 256); k.strokeStyle = 'rgba(30,14,6,0.55)'; for (let j = 0; j < 7; j++) { const x = i * 43 + rnd(3, 40); k.lineWidth = rnd(0.5, 1.8); k.beginPath(); k.moveTo(x, 0); k.bezierCurveTo(x + rnd(-6, 6), 90, x + rnd(-6, 6), 170, x + rnd(-4, 4), 256); k.stroke(); } } k.fillStyle = '#1c1512'; for (const y of [62, 186]) { k.fillRect(0, y - 8, 190, 16); for (let x = 16; x < 190; x += 34) { k.fillStyle = '#6d625a'; k.beginPath(); k.arc(x, y, 4, 0, 7); k.fill(); k.fillStyle = '#1c1512'; } } k.fillStyle = '#ffcf6a'; k.beginPath(); k.moveTo(128, 148); k.bezierCurveTo(92, 120, 100, 92, 128, 108); k.bezierCurveTo(156, 92, 164, 120, 128, 148); k.fill();
    const t = new THREE.CanvasTexture(c), pl = new THREE.CylinderGeometry(1, 1, 0.02, 40); pl.rotateX(Math.PI / 2); pl.scale(rx * 1.0, ry * 1.0, 1); pl.translate(rx, 0, 0); { const u = pl.attributes.uv, p = pl.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / (2 * rx), p.getY(i) / (2 * ry) + 0.5); } this.skrz = new THREE.Group(); this.skrz.position.set(-rx, 0, 0.012); const dr = new THREE.Mesh(pl, materialRzeczy({ map: t, sz: 0.7 })), kl = new THREE.Mesh(zloz([[new THREE.SphereGeometry(0.016, 16, 12).translate(rx * 1.68, 0.0, 0.026), 0xd8a838], [walec(0.006, 0.006, 0.02, 0, 0, 0).rotateX(Math.PI / 2).translate(rx * 1.68, 0, 0.012), 0x8a6418]]), materialRzeczy({ vk: true, sz: 0.25 })); this.skrz.add(dr, kl);
    // futryna z polan i daszek ze śniegiem
    const L = []; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, x = Math.cos(a) * (rx + 0.022), y = Math.sin(a) * (ry + 0.022), b = Math.atan2(Math.cos(a) * (ry + 0.022), -Math.sin(a) * (rx + 0.022)); if (y < -ry + 0.004) continue; const l = pudlo(0.062, 0.046, 0.062, 0, 0, 0); l.rotateZ(b); l.translate(x, y, 0.008); L.push([l, [0x7a4a26, 0x6a3e1e, 0x8a5830][i % 3]]); } for (let i = 0; i < 9; i++) { const a = lerp(0.62, 2.52, i / 8), s = new THREE.SphereGeometry(rnd(0.026, 0.036), 10, 8); s.scale(1.3, 0.55, 1.1); s.translate(Math.cos(a) * (rx + 0.045), Math.sin(a) * (ry + 0.056), 0.016); L.push([s, 0xeaf3ff]); } L.push([pudlo(0.30, 0.018, 0.13, 0, -ry + 0.006, 0.055), 0x6a6460]); const ram = new THREE.Mesh(zloz(L), materialRzeczy({ vk: true, sz: 0.75 })); g.add(ram, this.skrz); g.visible = false; scene.add(g); for (const o of [dr, ram]) cien.dodaj(o, GLEBIA); this.kat = 0; this.cel = 0; this.jest = 0;
  }
  postaw(p, n) { this.p = p.clone().setY(DRZ.ry - 0.006); this.n = n.clone(); this.g.position.copy(this.p).addScaledVector(n, 0.004); this.g.rotation.y = Math.atan2(n.x, n.z); this.jest = 0.001; this.zn = false; this.kat = this.cel = 0; this.vj = 0; this.vk = 0; }
  otworz() { this.cel = -1.95; } zamknij() { this.cel = 0; } zniknij() { this.cel = 0; this.zn = true; }
  krok(dt) { if (!this.jest) return; const w = 11; this.vk += ((this.cel - this.kat) * 40 - this.vk * 7) * dt; this.kat += this.vk * dt; if (this.kat > 0.02) { this.kat = 0.02; this.vk *= -0.3; } this.skrz.rotation.y = this.kat; const c = this.zn && this.kat > -0.1 ? 0 : 1; this.vj += ((c - this.jest) * w * w - this.vj * w * 1.1) * dt; this.jest = clamp(this.jest + this.vj * dt, 0, 1.3); if (!c && this.jest < 0.05) { this.jest = 0; this.vj = 0; this.zn = false; } this.g.visible = this.jest > 0.01; this.g.scale.setScalar(Math.max(0.001, this.jest)); const o = this.por.p[this.nr], ot = this.kat < -0.02 || this.jest > 0.85; o.p.copy(this.p); o.n.copy(this.n); o.rx = DRZ.rx; o.ry = DRZ.ry; o.cel = o.x = ot && this.jest ? Math.min(1, this.jest) : 0; o.v = 0; o.suf = false; U.uPorR.value[this.nr].set(o.rx, o.ry, this.n.x, this.n.z); }
  zero() { this.jest = 0; this.kat = this.cel = 0; this.g.visible = false; this.zn = false; }
}

// ---------- narzędzia w dłoniach ----------
export class Narzedzia {
  constructor(scene, cien, N = 9) {
    const mat = materialRzeczy({ vk: true, sz: 0.4 }), M = (g) => { const m = new THREE.InstancedMesh(g, mat, N); m.count = 0; m.frustumCulled = false; scene.add(m); cien.dodaj(m, GLEBIA); return m; };
    this.r = { mlotek: M(zloz([[walec(0.006, 0.007, 0.115, 0, 0.035, 0, 8), 0x9a6a38], [pudlo(0.026, 0.030, 0.062, 0, 0.095, 0), 0x777f8a], [walec(0.017, 0.015, 0.014, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, 0.095, 0.036), 0xa8b0ba]])), latarnia: M(zloz([[new THREE.TorusGeometry(0.014, 0.0025, 6, 14).translate(0, -0.012, 0), 0x3a3230], [new THREE.ConeGeometry(0.024, 0.018, 8).translate(0, -0.034, 0), 0x3a3230], [walec(0.021, 0.021, 0.007, 0, -0.084, 0, 8), 0x3a3230], ...[0, 1, 2, 3].map((i) => [walec(0.002, 0.002, 0.044, Math.cos(i * 1.571) * 0.018, -0.063, Math.sin(i * 1.571) * 0.018, 5), 0x3a3230])])), wioslo: M(zloz([[walec(0.0055, 0.0055, 0.26, 0, -0.06, 0, 8), 0xb98a50], [new THREE.SphereGeometry(0.03, 12, 8).scale(1, 1.7, 0.22).translate(0, -0.215, 0), 0xc0392b]])) };
    this.plom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 12, 10).scale(1, 1.35, 1).translate(0, -0.063, 0), new THREE.MeshBasicMaterial({ color: 0xffd070, toneMapped: false, fog: false }), N); this.plom.count = 0; this.plom.frustumCulled = false; scene.add(this.plom); this.n = {};
  }
  zacznij() { for (const k in this.r) this.n[k] = 0; }
  // k: postać; narzędzie leży w prawej dłoni (albo podanej); zwraca miejsce
  daj(co, k, { bok = 'P', skala = 1, pion = false, q = null } = {}) { const r = this.r[co], n = this.n[co]++; if (n >= r.instanceMatrix.count) return null; const d = k.K['dlon' + bok], z = bok === 'P' ? -1 : 1; k.pkt('dlon' + bok, d.p0.x + z * 0.05, d.p0.y - 0.01, d.p0.z + 0.012, _p); if (q) _q.copy(q); else if (pion) _q.setFromAxisAngle(Y, k.yaw || 0); else k.obrot('dlon' + bok, _q).multiply(_q2.setFromAxisAngle(X, Math.PI / 2 * 0.95)); r.setMatrixAt(n, _m.compose(_p, _q, _s.setScalar(skala * (k.wz || 0.3) / 0.3))); if (co === 'latarnia') this.plom.setMatrixAt(n, _m); return _p; }
  skoncz() { for (const k in this.r) { const r = this.r[k]; r.count = this.n[k]; r.visible = r.count > 0; if (r.count) r.instanceMatrix.needsUpdate = true; } this.plom.count = this.n.latarnia; this.plom.visible = this.plom.count > 0; this.plom.instanceMatrix.needsUpdate = true; }
}
const _q2 = Q();

// ---------- konfetti ----------
export class Konfetti {
  constructor(scene, N = 240) { this.N = N; this.L = Array.from({ length: N }, () => ({ z: 0, p: V(), v: V(), k: V(), a: 0, w: 0 })); const m = this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.028, 0.017), materialRzeczy({ sz: 0.35, side: THREE.DoubleSide, swieci: 0.12 }), N), K = [0xff3b4e, 0xffc928, 0x35c46a, 0x3a8dff, 0xc958ff, 0xff8a2a, 0x35d6d0], c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, c.set(K[i % 7])); m.frustumCulled = false; m.visible = false; scene.add(m); }
  wystrzel(p, kier, sila = 5) { this.L.forEach((k) => { k.z = rnd(7, 12); k.p.copy(p); k.v.copy(kier).multiplyScalar(sila * rnd(0.35, 1.1)).add(_p.set(rnd(-1.3, 1.3), rnd(-0.6, 1.6), rnd(-1.3, 1.3))); k.k.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); k.a = rnd(0, 6); k.w = rnd(5, 13); k.f = rnd(0, 6); }); }
  krok(dt, pok, pod = 0) { let n = 0; for (let i = 0; i < this.N; i++) { const k = this.L[i]; if (k.z <= 0) { if (k.byl) { k.byl = 0; this.m.setMatrixAt(i, ZERO); n++; } continue; } n++; k.byl = 1; k.z -= dt; const d = pod + 0.004 + i * 0.00002; if (k.p.y > d) { k.v.y -= 9.8 * dt; const o = Math.exp(-2.9 * dt); k.v.multiplyScalar(o); k.f += dt * 4; k.v.x += Math.sin(k.f) * 0.9 * dt; k.v.z += Math.cos(k.f * 1.3) * 0.9 * dt; if (k.v.y < -0.75) k.v.y = -0.75; k.p.addScaledVector(k.v, dt); k.a += k.w * dt; k.p.x = clamp(k.p.x, pok.x0 + 0.02, 99); k.p.z = clamp(k.p.z, pok.z0 + 0.02, pok.z1 - 0.02); k.p.y = Math.min(k.p.y, pok.H - 0.02); if (k.p.y <= d) { k.p.y = d; k.leg = 1; } _q.setFromAxisAngle(k.k, k.a); } else { k.p.y = Math.max(k.p.y, d); _q.setFromAxisAngle(Z, k.a).premultiply(_q2.setFromAxisAngle(X, -Math.PI / 2)); } this.m.setMatrixAt(i, _m.compose(k.p, _q, _s.setScalar(Math.min(1, k.z)))); } this.m.visible = n > 0; if (n) this.m.instanceMatrix.needsUpdate = true; }
  zero() { for (const k of this.L) if (k.z > 0) k.z = 1e-6; this.m.visible = false; }
}

// ---------- światełka i poświaty ----------
export class Iskry extends Czastki {
  constructor(scene, N = 520) { super(N, 23); scene.add(this.points); }
  blysk(p, ile, kol = [1, 0.85, 0.45], { r = 0.05, v = 0.5, zycie = 1.1, s = 0.02, unos = 0.05, dv = null } = {}) { for (let i = 0; i < ile; i++) { const a = rnd(0, 6.283), h = rnd(-1, 1), q = Math.sqrt(1 - h * h), w = v * rnd(0.3, 1); this.dodaj({ x: p.x + Math.cos(a) * q * r, y: p.y + h * r, z: p.z + Math.sin(a) * q * r, vx: Math.cos(a) * q * w + (dv?.x || 0), vy: h * w + (dv?.y || 0), vz: Math.sin(a) * q * w + (dv?.z || 0), life: zycie * rnd(0.5, 1.3), s: s * rnd(0.5, 1.4), typ: 3, r: kol[0], g: kol[1], b: kol[2], a: 1, unos, opor: 1.4, miota: 0.5 }); } }
}
export class Poswiaty {      // miękkie kule światła: latarenki, lampki na choince, blask w regale
  constructor(scene, N = 72) { this.N = N; const g = new THREE.BufferGeometry(); this.a = new Float32Array(N * 4); this.k = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('d', new THREE.BufferAttribute(this.a, 4)); g.setAttribute('kol', new THREE.BufferAttribute(this.k, 3)); this.m = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { sk: { value: 800 } }, vertexShader: 'attribute vec4 d; attribute vec3 kol; uniform float sk; varying vec3 vK; void main(){ vK = kol; vec4 m = viewMatrix * vec4(d.xyz, 1.0); gl_PointSize = min(500.0, d.w * sk / max(0.1, -m.z)); vK *= smoothstep(0.1, 0.5, -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vK; void main(){ float a = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vK * (a * a * a * 0.6 + smoothstep(0.80, 1.0, a) * 0.7), 0.0); }' })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m); this.n = 0; }
  zacznij() { this.n = 0; }
  daj(p, r, R, G, B) { if (this.n >= this.N) return; const i = this.n++, j = i * 4, k = i * 3; this.a[j] = p.x; this.a[j + 1] = p.y; this.a[j + 2] = p.z; this.a[j + 3] = r; this.k[k] = R; this.k[k + 1] = G; this.k[k + 2] = B; }
  skoncz(skala) { this.m.visible = this.n > 0; this.m.material.uniforms.sk.value = skala; if (!this.n) return; const g = this.m.geometry; g.setDrawRange(0, this.n); g.attributes.d.needsUpdate = g.attributes.kol.needsUpdate = true; }
}
void gl;
