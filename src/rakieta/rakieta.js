import * as THREE from 'three';
import { v3, WYS_POKOJU } from './lot.js';
// Rakieta pod pokojem (w układzie pokoju), dym na plaży i stanowisko startowe (w układzie terenu).
export const R = 1.95, OS = [-0.25, 0.17], DL = 58;                       // promień kadłuba, oś w pokoju (x, z), długość
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function poszycie() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'); g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, 1024, 2048);
  g.strokeStyle = 'rgba(60,64,72,0.35)'; g.lineWidth = 2; for (let y = 0; y < 2048; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } for (let x = 0; x < 1024; x += 128) for (let y = 0; y < 2048; y += 128) { g.beginPath(); g.moveTo(x + ((y / 128) % 2) * 64, y); g.lineTo(x + ((y / 128) % 2) * 64, y + 128); g.stroke(); }
  g.fillStyle = 'rgba(60,64,72,0.5)'; for (let y = 6; y < 2048; y += 64) for (let x = 0; x < 1024; x += 16) g.fillRect(x, y, 2, 2);
  const s = g.createLinearGradient(0, 1500, 0, 2048); s.addColorStop(0, 'rgba(40,34,30,0)'); s.addColorStop(1, 'rgba(40,34,30,0.55)'); g.fillStyle = s; g.fillRect(0, 1500, 1024, 548);
  g.fillStyle = '#b8231c'; g.fillRect(0, 300, 1024, 40); g.fillRect(0, 356, 1024, 12); g.fillStyle = '#1c1e24'; g.fillRect(0, 760, 1024, 150); g.fillStyle = '#e9e8e3'; g.font = 'bold 92px sans-serif'; for (const x of [120, 640]) g.fillText('SALON 1', x, 868);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const PLOM = `varying vec2 u; varying vec3 vN, vV; uniform float t, moc; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }`;
export class Rakieta {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); const k = this.kadlub = new THREE.Group(); this.g.add(k);             // kadlub: y w dół od podłogi pokoju, oś w (0,0)
    const b = mat(0xffffff, { map: poszycie() }), c = mat(0x24262c), m = mat(0x8c9098), dod = (g, mm, x, y, z) => { const o = new THREE.Mesh(g, mm); o.position.set(x, y, z); o.frustumCulled = false; k.add(o); return o; };
    dod(new THREE.CylinderGeometry(R, R, DL - 4, 48, 1, true), b, 0, -3.4 - (DL - 4) / 2, 0); dod(new THREE.CylinderGeometry(2.15, R, 2.6, 48, 1, true), mat(0xd8d7d2, { side: THREE.DoubleSide }), 0, -2.1, 0);      // adapter pod pokojem
    dod(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.35, 48, 1, true), m, 0, -3.5, 0); dod(new THREE.CircleGeometry(2.15, 48).rotateX(-Math.PI / 2), c, 0, -0.8, 0);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const s = dod(new THREE.BoxGeometry(0.12, 0.9, 0.12), m, Math.cos(a) * 1.95, -0.55, Math.sin(a) * 1.95); s.rotation.y = -a; }
    const pl = dod(new THREE.BoxGeometry(1.85, 0.22, 6.1), m, 1.1, -0.31, 0); pl.name = 'plyta';                        // rama pod resztą podłogi
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, f = dod(new THREE.BoxGeometry(2.6, 5.5, 0.18), c, Math.cos(a) * (R + 1), -DL + 3, Math.sin(a) * (R + 1)); f.rotation.y = -a; }
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI * 2, r = i === 8 ? 0 : 1.3; dod(new THREE.CylinderGeometry(0.28, 0.55, 1.3, 20, 1, true), mat(0x5a5552, { side: THREE.DoubleSide }), Math.cos(a) * r, -DL + 0.2 - 0.6, Math.sin(a) * r); }
    // ogień: dwa stożki dodawane do obrazu
    this.uP = { t: { value: 0 }, moc: { value: 0 }, prozn: { value: 0 } };
    const pm = (jadro) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.uP, defines: { JADRO: jadro },
      vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 u; varying vec3 vN, vV; uniform float prozn; void main(){ u = uv; vec3 p = position; p.xz *= 1.0 + prozn * (1.0 - uv.y) * 5.0; vec4 w = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w;\n#include <logdepthbuf_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\n${PLOM} uniform float prozn; void main(){\n#include <logdepthbuf_fragment>\n float l = 1.0 - u.y, brz = pow(abs(dot(normalize(vN), vV)), JADRO > 0 ? 1.2 : 2.0), f = n(vec2(u.x * 14.0, l * 9.0 - t * 16.0)) * 0.5 + n(vec2(u.x * 30.0, l * 24.0 - t * 34.0)) * 0.5; float a = brz * pow(1.0 - l, 1.4) * smoothstep(0.0, 0.02, l) * (0.55 + 0.75 * f); vec3 c = JADRO > 0 ? vec3(1.5, 1.25, 0.9) : mix(vec3(1.3, 0.62, 0.22), vec3(0.9, 0.22, 0.05), l); c = mix(c, vec3(0.55, 0.65, 1.1), prozn * 0.75); gl_FragColor = vec4(c * a * moc * (1.0 - 0.72 * prozn), 1.0); }` });
    const st = (r0, r1, l, j) => { const o = dod(new THREE.CylinderGeometry(r0, r1, l, 32, 24, true), pm(j), 0, -DL - 0.6 - l / 2, 0); o.renderOrder = 20 + j; return o; }; this.ogien = [st(1.75, 3.4, 46, 0), st(1.25, 0.7, 24, 1)];
    this.swiatlo = new THREE.PointLight(0xffa050, 0, 60, 1.6); this.swiatlo.position.set(0, -DL - 5, 0); k.add(this.swiatlo);
  }
  // g: 0 = kadłub pionowo pod podłogą, π/2 = pokój odwrócony, kadłub ciągnie się przed nami
  krok(t, g, ciag, prozn) {
    const u = g / (Math.PI / 2); this.kadlub.rotation.z = g; this.kadlub.position.set(OS[0] + 2.2 * u, -0.02 - 6.2 * Math.sin(g * 0.5) * Math.SQRT2, OS[1]); this.kadlub.getObjectByName('plyta').rotation.z = -g; this.kadlub.getObjectByName('plyta').visible = u < 0.02;
    this.uP.t.value = t % 100; this.uP.moc.value = ciag * (0.94 + 0.06 * Math.sin(t * 61)); this.uP.prozn.value = prozn; for (const o of this.ogien) o.visible = ciag > 0.01; this.swiatlo.intensity = 160 * ciag;
  }
}
// ---------- stanowisko startowe na plaży ----------
export function stanowisko(grunt) {
  const g = new THREE.Group(), bet = mat(0xa9a69e), st = mat(0xb23a2c), sz = mat(0x7d828a), dod = (ge, m, x, y, z) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); g.add(o); return o; }; void grunt;
  dod(new THREE.CylinderGeometry(17, 19, 1.6, 48), bet, 0, 0.3, 0); dod(new THREE.CylinderGeometry(4.4, 5.4, 3.4, 8, 1, true), mat(0x6b6d72, { side: THREE.DoubleSide }), 0, 2.4, 0);
  // wieża z kratownicy: za pokojem, żeby nie zasłaniała widoku
  const W = new THREE.Group(), n = 14, H = 68, a = 2.6, L = [], pr = (p, q, r = 0.13) => { const d = q.clone().sub(p), l = d.length(), ge = new THREE.CylinderGeometry(r, r, l, 5, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); L.push(ge); };
  for (let i = 0; i < n; i++) { const y0 = (i / n) * H, y1 = ((i + 1) / n) * H, r = [[-a, -a], [a, -a], [a, a], [-a, a]]; for (let k = 0; k < 4; k++) { const p = r[k], q = r[(k + 1) % 4]; pr(v3(p[0], y0, p[1]), v3(p[0], y1, p[1]), 0.2); pr(v3(p[0], y1, p[1]), v3(q[0], y1, q[1])); pr(v3(p[0], y0, p[1]), v3(q[0], y1, q[1]), 0.1); } }
  for (const ge of L) W.add(new THREE.Mesh(ge, st)); W.name = 'wieza'; g.add(W); void sz; return { g, W };
}
// ---------- dym ----------
export class Dym {
  constructor(rodzic, n = 260) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = Math.random() * 34, s = 14 + Math.random() * 20, q = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s); q.addColorStop(0, 'rgba(255,255,255,0.10)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c), ge = new THREE.InstancedBufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); ge.setIndex([0, 1, 2, 0, 2, 3]); ge.instanceCount = n; const A = new Float32Array(n * 4), B = new Float32Array(n * 4); let s = 7; const L = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) { const a = L() * 6.283, v = 6 + L() * 26; A.set([Math.cos(a) * v, 1.5 + L() * 7, Math.sin(a) * v, L()], i * 4); B.set([5 + L() * 8, L() * 6.28, 0.6 + 0.4 * L(), L()], i * 4); } ge.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); ge.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4));
    this.u = { t: { value: -1 }, m: { value: t }, gor: { value: 1 } };
    this.o = new THREE.Mesh(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec4 a, b; uniform float t; varying vec2 u; varying float al, ja; void main(){ float w = t - a.w * 11.0, z = max(w, 0.0); u = position.xy * 0.5 + 0.5; float e = 1.0 - exp(-z * 0.45); vec3 p = vec3(a.x * 2.6 * e, 1.0 + a.y * e * (0.6 + z * 0.10), a.z * 2.6 * e); float r = b.x * (0.35 + 1.9 * e + z * 0.05), c = cos(b.y + z * 0.08), s = sin(b.y + z * 0.08); al = step(0.0, w) * smoothstep(0.0, 0.6, z) * (1.0 - smoothstep(16.0, 40.0, z)) * b.z; ja = exp(-z * 0.7); vec4 q = modelViewMatrix * vec4(p, 1.0); q.xy += mat2(c, -s, s, c) * position.xy * r; gl_Position = projectionMatrix * q;\n#include <logdepthbuf_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D m; uniform float gor; varying vec2 u; varying float al, ja; void main(){\n#include <logdepthbuf_fragment>\n float k = texture2D(m, u).a; vec3 c = mix(vec3(0.70, 0.69, 0.68), vec3(0.97, 0.96, 0.94), smoothstep(0.2, 0.9, u.y)); c = mix(c, vec3(1.5, 0.85, 0.4), ja * gor); gl_FragColor = vec4(c, k * al); }` })); this.o.frustumCulled = false; this.o.renderOrder = 60; rodzic.add(this.o);
  }
}
export { WYS_POKOJU };
