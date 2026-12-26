import * as THREE from 'three';
import { ADD } from './szum.js';

// Siatka bezpieczeństwa: prawdziwe ściany i meble nadal stoją, choć w goglach już ich nie ma. Świeci tylko tam, gdzie głowa albo dłoń jest blisko.
export class Straz {
  constructor(scene, pokoj) {
    const { x0, x1, z0, z1, H } = pokoj, P = [], N = [], lin = (a, b) => { P.push(...a, ...b); };
    for (let y = 0; y <= H + 0.01; y += H / 8) for (const [a, b] of [[[x0, y, z0], [x1, y, z0]], [[x1, y, z0], [x1, y, z1]], [[x1, y, z1], [x0, y, z1]], [[x0, y, z1], [x0, y, z0]]]) { const n = 10; for (let i = 0; i < n; i++) lin(a.map((v, k) => v + (b[k] - v) * i / n), a.map((v, k) => v + (b[k] - v) * (i + 1) / n)); }
    const pion = (x, z) => { for (let i = 0; i < 6; i++) lin([x, H * i / 6, z], [x, H * (i + 1) / 6, z]); }; for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 11) { pion(x, z0); pion(x, z1); } for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 19) { pion(x0, z); pion(x1, z); }
    // obrysy mebli na wysokości ich blatów
    const M = new Map(); for (const k of pokoj.ciala) { if ((k.rodzaj !== 'mebel' && k.rodzaj !== 'kawalek') || /Lampa|Telewizor|Dywan/.test(k.nazwa)) continue; const b = M.get(k.nazwa) || M.set(k.nazwa, new THREE.Box3()).get(k.nazwa); for (const [x, y, z, a, c, d] of k.klocki) { b.expandByPoint(new THREE.Vector3(k.p0.x + x - a, k.p0.y + y - c, k.p0.z + z - d)); b.expandByPoint(new THREE.Vector3(k.p0.x + x + a, k.p0.y + y + c, k.p0.z + z + d)); } }
    this.meble = M; for (const b of M.values()) { const { min: a, max: c } = b; for (const y of [0.03, c.y]) { const R = [[a.x, y, a.z], [c.x, y, a.z], [c.x, y, c.z], [a.x, y, c.z]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const p = R[i], q = R[(i + 1) % 4]; lin(p.map((v, k) => v + (q[k] - v) * j / 6), p.map((v, k) => v + (q[k] - v) * (j + 1) / 6)); } } for (const [x, z] of [[a.x, a.z], [c.x, a.z], [c.x, c.z], [a.x, c.z]]) lin([x, 0.03, z], [x, c.y, z]); } void N;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); this.u = { uP: { value: [0, 1, 2].map(() => new THREE.Vector3(0, -50, 0)) }, uMoc: { value: 0 } };
    this.m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...ADD, depthTest: false, uniforms: this.u, vertexShader: 'uniform vec3 uP[3]; varying float vA; void main(){ float a = 0.0; vec3 h = position - uP[0]; h.y *= 0.35; a = max(a, 1.0 - smoothstep(0.35, 0.80, length(h))); for (int i = 1; i < 3; i++) a = max(a, 1.0 - smoothstep(0.12, 0.38, distance(position, uP[i]))); vA = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uMoc; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.25, 0.85, 1.0) * vA * uMoc, 0.0); }' })); this.m.frustumCulled = false; this.m.renderOrder = 60; this.m.visible = false; scene.add(this.m);
  }
  krok(moc, glowa, rece) { this.u.uMoc.value = moc; this.m.visible = moc > 0.01; if (!this.m.visible) return; const p = this.u.uP.value; p[0].copy(glowa); for (let i = 0; i < 2; i++) if (rece[i]) p[i + 1].copy(rece[i]); else p[i + 1].set(0, -50, 0); }
}
