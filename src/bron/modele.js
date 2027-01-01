import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, KONIEC, U } from '../makieta/swiatlo.js';

// Modele broni i pięści gracza (własne projekty, przeniesione z repozytorium vr-brainstorm: src/trench/bron.js i src/arena/uzbrojenie.js). Uchwyt w początku układu, lufa wzdłuż −Z, góra +Y.
// Każda broń to kilka scalonych siatek. Profile są podane jako [f, y]: f = odległość do przodu. Światło jest to samo co w makiecie.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const los = mulberry32(4), TAU = Math.PI * 2;
function plotno(R, rys) { const c = document.createElement('canvas'); c.width = c.height = R; rys(c.getContext('2d'), R); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const tMetal = plotno(256, (c, R) => {
  c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, R, R);
  for (let i = 0; i < 2600; i++) { const j = 190 + los() * 65; c.fillStyle = `rgba(${j},${j},${j},0.35)`; c.fillRect(los() * R, los() * R, 1 + los() * 2, 1 + los() * 2); }
  for (let i = 0; i < 90; i++) { const j = los() < 0.6 ? 255 : 120; c.strokeStyle = `rgba(${j},${j},${j},${0.1 + los() * 0.25})`; c.lineWidth = 0.6; const x = los() * R, y = los() * R, a = los() * 6.3, l = 6 + los() * 34; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4); c.stroke(); }
});
const tDrewno = plotno(256, (c, R) => {
  c.fillStyle = '#c6b09a'; c.fillRect(0, 0, R, R);
  for (let i = 0; i < 230; i++) { const y = los() * R, j = 90 + los() * 110, a = 2 + los() * 7, f = los() * 6; c.strokeStyle = `rgba(${j},${j * 0.78},${j * 0.58},${0.12 + los() * 0.3})`; c.lineWidth = 0.6 + los() * 1.8; c.beginPath(); for (let x = -4; x <= R + 4; x += 8) c.lineTo(x, y + Math.sin((x / R) * TAU + f) * a * 0.35); c.stroke(); }
  for (let i = 0; i < 700; i++) { c.fillStyle = 'rgba(50,28,14,0.28)'; c.fillRect(los() * R, los() * R, 3 + los() * 7, 0.8); }
});
const PAM = new Map();
function zestaw(klucz, fn) { let z = PAM.get(klucz); if (!z) { z = fn(); PAM.set(klucz, z); } return z; }
// metal, drewno i skóra w świetle miasta; ułożenie bierze się z macierzy siatki, więc broń może wisieć przy kontrolerze albo w dłoni postaci
const ARK = ['uArk', 'uNiebo', 'uMapa', 'uObj', 'uGrunt', 'uCien', 'uCienM'], mb = (t, pol, sk) => mat({ uni: { uT: { value: t }, uPol: { value: pol }, uSk: { value: sk } }, v: `attribute vec3 color; varying vec3 vN, vK; varying vec2 vUv; void main(){ vK = color; vUv = uv; mat4 m = uInv * modelMatrix; vM = (m * vec4(position, 1.0)).xyz; vOko = (uInv * vec4(cameraPosition, 1.0)).xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  f: `uniform sampler2D uT; uniform float uPol, uSk; varying vec3 vN, vK; varying vec2 vUv; void main(){ vec3 n = normalize(vN), oko = normalize(vOko - vM), a = vK * (uSk > 0.5 ? vec3(1.0) : texture2D(uT, vUv).rgb), h = normalize(oko + uSl), r = reflect(-oko, n); vec2 q = naMape(vM.xz); float ao = mix(0.35, 1.0, texture2D(uNiebo, q).r), sl = cien(vM, n), nl = dot(n, uSl), nh = max(dot(n, h), 0.0); vec3 lam = LAMPA * texture2D(uMapa, q).g * uNoc * 1.5, c = a * swiatlo(n, ao, sl, lam);
    c += uSlK * max(nl, 0.0) * sl * uPol * (pow(nh, 60.0) * 0.55 + pow(nh, 12.0) * 0.07) + niebo(r) * ao * uPol * (0.045 + 0.55 * pow(1.0 - max(dot(n, oko), 0.0), 4.0)); if (uSk > 0.5) c += a * uSlK * vec3(0.42, 0.13, 0.07) * smoothstep(-0.45, 0.10, nl) * smoothstep(0.55, 0.0, nl) * mix(sl, 1.0, 0.25); gl_FragColor = vec4(max(c, 0.0), 1.0); ${KONIEC} }` });
export const MAT = { m: mb(tMetal, 1, 0), d: mb(tDrewno, 0.35, 0), s: mb(null, 0.12, 1) };
export const arkusz = (ark) => { if (ark === arkusz.a) return; arkusz.a = ark; for (const m of Object.values(MAT)) for (const k of ARK) m.uniforms[k] = ark?.[k] || U[k]; };
// kolimator: czerwona kropka i pierścień leżą w nieskończoności wzdłuż lufy, więc celują dokładnie także wtedy, gdy oko jest z boku okienka (osobno dla każdego oka w goglach)
const CEL = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vW; varying vec2 vP; varying mat3 vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = position.xy; vR = mat3(modelMatrix); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec3 vW; varying vec2 vP; varying mat3 vR; void main(){ vec3 d = (vW - cameraPosition) * vR; float r = length(d.xy) / max(-d.z, 1e-4), w = fwidth(r) + 1e-5; if (d.z > 0.0) r = 9.0; float k = smoothstep(0.0032 + w, 0.0032 - w * 0.3, r) + 0.55 * smoothstep(w * 1.2 + 0.0008, 0.0, abs(r - 0.021)); float br = smoothstep(0.014, 0.021, length(vP)); vec3 c = vec3(0.35, 0.45, 0.60) * (0.05 + 0.10 * br) * 0.6 + vec3(3.4, 0.22, 0.12) * k; gl_FragColor = vec4(c, clamp(0.06 + 0.12 * br + k, 0.0, 1.0)); ${KONIEC} }` });
function zCelownikiem(g, y, z, x = 0) { const m = new THREE.Mesh(zestaw('okienko', () => new THREE.CircleGeometry(0.021, 28)), CEL); m.position.set(x, y, z); m.renderOrder = 7; g.add(m); g.userData.sight = V(x, y, z); return g; }
export const K = { stal: [0.075, 0.08, 0.09], ciemny: [0.03, 0.032, 0.036], jasny: [0.33, 0.35, 0.38], mosiadz: [0.62, 0.42, 0.13], miedz: [0.5, 0.22, 0.1], oliwka: [0.09, 0.11, 0.05], guma: [0.022, 0.022, 0.024], czarny: [0.006, 0.006, 0.007], orzech: [0.2, 0.125, 0.078], buk: [0.3, 0.2, 0.125], bialy: [0.75, 0.75, 0.7], czerwony: [0.5, 0.05, 0.03], piasek: [0.32, 0.26, 0.15] };

export class Bryla {
  constructor() { this.g = { m: [], d: [], s: [] }; }
  daj(geo, kol, mat = 'm') {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), u = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { c.set(kol, i * 3); const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u[i * 2] = p.getZ(i) * 5; u[i * 2 + 1] = (ax >= ay ? p.getY(i) : p.getX(i)) * 9 + (mat === 'd' ? 0.3 : 0); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); this.g[mat].push(g); return this;
  }
  // profil boczny [f, y] rozciągnięty na szerokość w, ze ściętymi krawędziami
  prof(pkt, w, kol, mat = 'm', b = 0.0025, x = 0, gladko = 0) {
    const s = new THREE.Shape(); if (gladko) { const cv = new THREE.SplineCurve([...pkt, pkt[0]].map(([a, q]) => new THREE.Vector2(a, q))); s.setFromPoints(cv.getPoints(pkt.length * gladko).slice(0, -1)); } else s.setFromPoints(pkt.map(([a, q]) => new THREE.Vector2(a, q)));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: b > 0.004 ? 3 : 1, curveSegments: 6 });
    g.translate(0, 0, -(w - 2 * b) / 2); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, x, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)); if (gladko) g.computeVertexNormals(); return this.daj(g, kol, mat);
  }
  // bryła obrotowa wzdłuż lufy: [f, promień]
  tocz(pkt, x, y, kol, seg = 14, mat = 'm', sx = 1, sy = 1) { const g = new THREE.LatheGeometry(pkt.map(([f, r]) => new THREE.Vector2(Math.max(r, 1e-5), f)), seg).rotateX(-Math.PI / 2).scale(sx, sy, 1).translate(x, y, 0); return this.daj(g, kol, mat); }
  rura(r, f0, f1, x, y, kol, seg = 12) { return this.tocz([[f0, 0], [f0, r], [f1, r], [f1, 0]], x, y, kol, seg); }
  box(w, h, d, x, y, f, kol, mat = 'm', rx = 0, ry = 0, rz = 0) { return this.daj(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, -f), kol, mat); }
  // wkręt / kołek w poprzek broni
  kolek(r, w, y, f, kol, seg = 8, x = 0) { return this.daj(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2).translate(x, y, -f), kol); }
  drut(pkt, r, kol, n = 14, seg = 6, zam = false) { return this.daj(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pkt.map(([x, y, f]) => new THREE.Vector3(x, y, -f)), zam), n, r, seg, zam), kol); }
  szyna(y, f0, f1, w = 0.021, x = 0) { this.box(w * 0.75, 0.005, f1 - f0, x, y - 0.0035, (f0 + f1) / 2, K.ciemny); for (let f = f0 + 0.005; f < f1; f += 0.01) this.box(w, 0.0045, 0.0055, x, y + 0.001, f, K.ciemny); return this; }
  geo() { const o = {}; for (const k of ['m', 'd', 's']) if (this.g[k].length) o[k] = mergeGeometries(this.g[k]); return o; }
}
function siatki(geo) { const g = new THREE.Group(); for (const k of ['m', 'd', 's']) if (geo[k]) g.add(new THREE.Mesh(geo[k], MAT[k])); return g; }
const czesc = (B) => B.geo();
export function naboj(B, x, y, f, r, l, poc = 0.4) { const L = l * (1 - poc), s = r * 0.62; B.tocz([[f - l / 2, 0], [f - l / 2, r], [f - l / 2 + r * 0.3, r], [f - l / 2 + r * 0.4, r * 0.86], [f - l / 2 + r * 0.7, r], [f - l / 2 + L * 0.8, r * 0.94], [f - l / 2 + L, s * 1.1]], x, y, K.mosiadz, 9); B.tocz([[f - l / 2 + L, s], [f - l / 2 + L + l * poc * 0.45, s * 0.92], [f + l / 2, 0]], x, y, K.miedz, 9); return B; }
const MAGI = {
  // rakieta bazuki: głowica, korpus, dysza i stateczniki; w wyrzutni wystaje z niej sama głowica
  rakieta: () => { const B = new Bryla(); B.tocz([[0.265, 0], [0.262, 0.006], [0.21, 0.026], [0.15, 0.041], [0.10, 0.044], [0.06, 0.041], [0.03, 0.026], [-0.20, 0.026], [-0.23, 0.021], [-0.245, 0.018], [-0.24, 0]], 0, 0, K.oliwka, 18); B.tocz([[0.098, 0.0445], [0.112, 0.0445], [0.112, 0.043], [0.098, 0.043]], 0, 0, [0.62, 0.42, 0.05], 18); B.tocz([[0.268, 0], [0.266, 0.005], [0.25, 0.0115]], 0, 0, K.mosiadz, 12); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; B.box(0.003, 0.05, 0.075, Math.cos(a) * 0.043, Math.sin(a) * 0.043, -0.19, K.stal, 'm', 0, 0, a + 1.5708); } return B; },
  rifle: () => { const B = new Bryla(); B.prof([[-0.03, 0], [0.03, 0], [0.031, -0.06], [0.04, -0.12], [0.056, -0.176], [-0.002, -0.19], [-0.02, -0.125], [-0.03, -0.06]], 0.025, K.stal); for (const f of [-0.014, 0.004, 0.02]) for (const s of [-1, 1]) B.prof([[f, -0.012], [f + 0.005, -0.012], [f + 0.007, -0.07], [f + 0.021, -0.165], [f + 0.016, -0.166], [f + 0.002, -0.072]], 0.0024, K.ciemny, 'm', 0.0006, s * 0.0128); B.prof([[0.06, -0.174], [0.061, -0.183], [-0.005, -0.2], [-0.006, -0.189]], 0.029, K.ciemny); B.box(0.006, 0.012, 0.004, 0, -0.03, -0.032, K.ciemny); naboj(B, 0.003, 0.003, 0.002, 0.0056, 0.05); naboj(B, -0.004, -0.004, 0.002, 0.0056, 0.05); return B; },
  pistol: () => { const B = new Bryla(); B.prof([[-0.014, 0], [0.014, 0], [0.013, -0.108], [-0.015, -0.108]], 0.019, K.stal, 'm', 0.002); for (let i = 0; i < 5; i++) B.kolek(0.0022, 0.0196, -0.025 - i * 0.017, 0, K.czarny, 6); B.prof([[0.02, -0.108], [0.02, -0.118], [-0.018, -0.118], [-0.018, -0.108]], 0.025, K.ciemny); naboj(B, 0, 0.002, 0.001, 0.0048, 0.029, 0.42); return B; },
};
export function magMesh(type) { const g = siatki(zestaw('mag_' + type, () => czesc((MAGI[type] || MAGI.pistol)()))); g.userData.top = new THREE.Vector3(); return g; }
export function bron(typ, fn, { skok = 0, mag = null, well = null, cnt }) {
  const z = zestaw(typ, () => { const S = new Bryla(), R = new Bryla(); fn(S, R); return { s: czesc(S), r: czesc(R) }; }), g = siatki(z.s), za = siatki(z.r); g.add(za); const U = g.userData; U.zamek = za; U.skok = skok;
  if (mag) { const m = magMesh(mag); m.position.copy(well); g.add(m); U.magazyn = m; }
  void cnt; return g;
}
export function ruchBroni(mesh, zam, jestMag) { const U = mesh.userData; if (U.zamek) U.zamek.position.z = U.skok * zam; if (U.magazyn) U.magazyn.visible = jestMag; }
export const spust = (S, f, y) => { S.prof([[f + 0.004, y], [f - 0.003, y], [f - 0.002, y - 0.012], [f + 0.006, y - 0.024], [f + 0.009, y - 0.022], [f + 0.004, y - 0.011]], 0.007, K.jasny, 'm', 0.001); S.drut([[0, y + 0.002, f + 0.036], [0, y - 0.022, f + 0.036], [0, y - 0.031, f + 0.024], [0, y - 0.032, f - 0.006], [0, y - 0.025, f - 0.018], [0, y + 0.002, f - 0.022]], 0.0024, K.stal, 20, 5); };

export function rifleMesh() {
  const g = bron('rifle', (S, R) => {
    // komora zamkowa: boki, wytłoczenia, kołki, okno wyrzutowe
    S.prof([[-0.072, 0.004], [-0.072, 0.056], [-0.05, 0.07], [0.225, 0.07], [0.25, 0.062], [0.25, 0.014], [0.17, 0.004], [0.165, -0.026], [0.078, -0.026], [0.072, 0.002], [0.02, 0]], 0.044, K.stal, 'm', 0.004);
    S.prof([[-0.06, 0.062], [-0.045, 0.076], [0.205, 0.076], [0.215, 0.064]], 0.034, K.ciemny, 'm', 0.005); for (let f = 0.01; f < 0.19; f += 0.026) S.box(0.036, 0.004, 0.006, 0, 0.0745, f, K.stal);
    for (const s of [-1, 1]) { S.prof([[0.085, -0.02], [0.158, -0.02], [0.162, 0.018], [0.082, 0.018]], 0.003, K.ciemny, 'm', 0.001, s * 0.0225); for (const [f, y] of [[-0.05, 0.02], [0.03, 0.014], [0.19, 0.02], [0.235, 0.045]]) S.kolek(0.0042, 0.003, y, f, K.jasny, 10, s * 0.0225); }
    S.box(0.002, 0.021, 0.074, 0.0216, 0.049, 0.115, K.czarny); S.prof([[0.07, 0.038], [0.16, 0.038], [0.16, 0.034], [0.07, 0.034]], 0.004, K.stal, 'm', 0.001, 0.0235);
    S.prof([[0.0, 0.03], [0.034, 0.026], [0.036, 0.021], [0.0, 0.022]], 0.004, K.jasny, 'm', 0.001, -0.024); S.kolek(0.006, 0.006, 0.026, 0.0, K.stal, 10, -0.024);      // przełącznik ognia
    spust(S, 0.034, 0); S.prof([[0.074, -0.02], [0.068, -0.02], [0.066, -0.04], [0.071, -0.041]], 0.014, K.jasny, 'm', 0.001);
    // chwyt pistoletowy z nacięciami
    S.prof([[0.022, 0.004], [-0.022, 0.006], [-0.034, -0.03], [-0.05, -0.078], [-0.044, -0.09], [-0.012, -0.093], [-0.006, -0.082], [0.004, -0.045], [0.004, -0.02]], 0.031, K.orzech, 'd', 0.007); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) S.box(0.0012, 0.003, 0.026, s * 0.0156, -0.03 - i * 0.009, -0.014 - i * 0.0032, K.czarny, 'm', 0.06); S.kolek(0.004, 0.032, -0.02, -0.012, K.jasny);
    // łoże: drewno z otworami chłodzącymi, metalowe okucia
    S.prof([[0.235, 0.062], [0.29, 0.066], [0.44, 0.06], [0.462, 0.052], [0.462, 0.016], [0.44, 0.006], [0.3, -0.004], [0.245, 0.002]], 0.05, K.orzech, 'd', 0.011); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) S.prof([[0.275 + i * 0.027, 0.04], [0.288 + i * 0.027, 0.043], [0.291 + i * 0.027, 0.034], [0.278 + i * 0.027, 0.031]], 0.0015, K.czarny, 'm', 0, s * 0.025);
    S.prof([[0.228, 0.066], [0.246, 0.068], [0.246, -0.004], [0.228, 0.004]], 0.05, K.stal, 'm', 0.005); S.prof([[0.456, 0.062], [0.472, 0.058], [0.472, 0.01], [0.456, 0.004]], 0.042, K.stal, 'm', 0.006);
    // lufa, rura gazowa, muszka, urządzenie wylotowe
    S.tocz([[0.24, 0.0135], [0.47, 0.012], [0.5, 0.0095], [0.605, 0.009]], 0, 0.045, K.stal, 14); S.tocz([[0.24, 0.0085], [0.475, 0.0085], [0.5, 0.0085]], 0, 0.073, K.ciemny, 12); for (let f = 0.46; f < 0.5; f += 0.009) S.rura(0.0098, f, f + 0.0035, 0, 0.073, K.stal);
    S.prof([[0.49, 0.032], [0.53, 0.034], [0.53, 0.058], [0.52, 0.084], [0.492, 0.084]], 0.018, K.stal, 'm', 0.003); S.kolek(0.0025, 0.022, 0.04, 0.505, K.jasny); S.tocz([[0.53, 0.0035], [0.6, 0.0035]], 0, 0.028, K.ciemny, 6);
    S.prof([[0.585, 0.034], [0.612, 0.034], [0.609, 0.06], [0.588, 0.06]], 0.018, K.stal, 'm', 0.002); S.box(0.0025, 0.022, 0.003, 0, 0.07, 0.598, K.stal); for (const s of [-1, 1]) S.prof([[0.588, 0.058], [0.609, 0.058], [0.604, 0.086], [0.594, 0.086]], 0.0025, K.stal, 'm', 0.0006, s * 0.0085);
    S.tocz([[0.612, 0.009], [0.614, 0.0135], [0.624, 0.0135], [0.626, 0.0115], [0.632, 0.0115], [0.634, 0.0142], [0.655, 0.0142], [0.66, 0.0115], [0.66, 0.0052], [0.64, 0.004]], 0, 0.045, K.ciemny, 16); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; S.box(0.004, 0.003, 0.015, Math.cos(a) * 0.0138, 0.045 + Math.sin(a) * 0.0138, 0.6445, K.czarny, 'm', 0, 0, a + 1.57); }
    // kolba
    S.prof([[-0.066, 0.056], [-0.1, 0.052], [-0.2, 0.05], [-0.318, 0.048], [-0.326, 0.03], [-0.322, -0.056], [-0.306, -0.068], [-0.27, -0.06], [-0.17, -0.022], [-0.11, 0.0], [-0.066, 0.008]], 0.04, K.orzech, 'd', 0.01); S.prof([[-0.322, 0.052], [-0.336, 0.05], [-0.343, 0.0], [-0.338, -0.068], [-0.32, -0.072]], 0.043, K.guma, 'm', 0.006); for (let i = 0; i < 8; i++) S.box(0.036, 0.0016, 0.002, 0, 0.034 - i * 0.012, -0.342, K.stal);
    S.drut([[-0.012, -0.053, -0.25], [-0.012, -0.066, -0.25], [0.012, -0.066, -0.25], [0.012, -0.053, -0.25]], 0.0018, K.jasny, 12, 5); S.drut([[0.022, 0.03, 0.44], [0.034, 0.028, 0.44], [0.034, 0.028, 0.462], [0.022, 0.03, 0.462]], 0.0016, K.jasny, 12, 5); S.kolek(0.005, 0.041, 0.01, -0.2, K.jasny, 10);
    // kolimator: podstawa, obudowa, pokrętła (okienko zostaje puste)
    S.szyna(0.081, -0.02, 0.155); S.prof([[0.035, 0.083], [0.115, 0.083], [0.108, 0.091], [0.042, 0.091]], 0.027, K.ciemny, 'm', 0.002); for (const f of [0.052, 0.098]) { S.kolek(0.005, 0.035, 0.084, f, K.jasny, 6); }
    S.tocz([[0.052, 0.0215], [0.052, 0.0262], [0.06, 0.0275], [0.094, 0.0275], [0.102, 0.0262], [0.102, 0.0215], [0.052, 0.0215]], 0, 0.112, K.ciemny, 26); S.kolek(0.007, 0.012, 0.112, 0.077, K.stal, 12, 0.031); S.daj(new THREE.CylinderGeometry(0.0062, 0.0062, 0.01, 12).translate(0, 0.143, -0.077), K.stal);
    // zamek z rączką
    R.box(0.003, 0.017, 0.07, 0.0212, 0.049, 0.115, K.jasny); R.kolek(0.0035, 0.026, 0.056, 0.142, K.stal, 8, 0.033); R.daj(new THREE.SphereGeometry(0.0062, 10, 8).translate(0.046, 0.056, -0.142), K.ciemny);
  }, { skok: 0.055, mag: 'rifle', well: new THREE.Vector3(0, -0.016, -0.12), cnt: [-0.0262, 0.052, -0.12] });
  return zCelownikiem(g, 0.112, -0.075);
}

export function pistolMesh() {
  return bron('pistol', (S, R) => {
    S.prof([[-0.026, 0.038], [0.152, 0.038], [0.154, 0.024], [0.075, 0.021], [0.07, 0.012], [0.02, 0.01], [0.008, -0.03], [-0.002, -0.086], [-0.044, -0.082], [-0.034, -0.03], [-0.028, 0.01], [-0.038, 0.026]], 0.0265, K.stal, 'm', 0.003);
    for (const s of [-1, 1]) { S.prof([[0.006, 0.006], [-0.022, 0.006], [-0.028, -0.03], [-0.038, -0.076], [-0.006, -0.079], [0.002, -0.032]], 0.0055, K.orzech, 'd', 0.002, s * 0.0152); for (let i = 0; i < 7; i++) S.box(0.001, 0.0016, 0.022, s * 0.0182, -0.008 - i * 0.0088, -0.011 - i * 0.0017, K.czarny, 'm', 0.18); S.kolek(0.0032, 0.002, 0.0, -0.01, K.jasny, 10, s * 0.0182); S.kolek(0.0032, 0.002, -0.068, -0.021, K.jasny, 10, s * 0.0182); }
    spust(S, 0.032, 0.014); S.prof([[0.012, 0.034], [-0.01, 0.032], [-0.01, 0.027], [0.012, 0.028]], 0.004, K.jasny, 'm', 0.001, -0.0145); S.tocz([[0.05, 0.0062], [0.165, 0.0062], [0.17, 0.0055], [0.17, 0.0036], [0.155, 0.0034]], 0, 0.061, K.jasny, 14); S.tocz([[0.08, 0.0042], [0.16, 0.0042], [0.162, 0]], 0, 0.046, K.stal, 10);
    S.prof([[-0.028, 0.044], [-0.04, 0.062], [-0.036, 0.068], [-0.03, 0.064], [-0.018, 0.046]], 0.007, K.jasny, 'm', 0.001);
    // suwadło
    R.prof([[-0.026, 0.0395], [0.16, 0.0395], [0.164, 0.045], [0.164, 0.068], [0.156, 0.076], [-0.022, 0.077], [-0.028, 0.07]], 0.0285, K.stal, 'm', 0.004); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) R.box(0.0012, 0.025, 0.0022, s * 0.0143, 0.058, -0.02 + i * 0.0046, K.czarny, 'm', -0.15); R.box(0.0135, 0.003, 0.036, 0.0085, 0.0755, 0.07, K.czarny); R.box(0.001, 0.0155, 0.034, 0.0143, 0.066, 0.07, K.czarny); R.kolek(0.0064, 0.001, 0.061, 0.164, K.czarny);
    R.box(0.0035, 0.0065, 0.008, 0, 0.0805, 0.15, K.stal); R.box(0.0022, 0.0022, 0.001, 0, 0.0817, 0.1458, K.bialy); for (const s of [-1, 1]) { R.box(0.0065, 0.0072, 0.008, s * 0.0058, 0.0802, -0.012, K.stal); R.box(0.002, 0.002, 0.001, s * 0.0055, 0.0815, -0.0162, K.bialy); }
  }, { skok: 0.036, mag: 'pistol', well: new THREE.Vector3(0, 0.02, 0.015), cnt: [-0.0149, 0.058, -0.075, 0.62] });
}

const kolimator = (S, f, y, x = 0) => {      // okienko celownika: podstawa, obudowa, pokrętło
  S.prof([[f - 0.036, y - 0.029], [f + 0.036, y - 0.029], [f + 0.03, y - 0.021], [f - 0.03, y - 0.021]], 0.026, K.ciemny, 'm', 0.002, x);
  S.tocz([[f - 0.025, 0.02], [f - 0.025, 0.0245], [f - 0.017, 0.026], [f + 0.017, 0.026], [f + 0.025, 0.0245], [f + 0.025, 0.02], [f - 0.025, 0.02]], x, y, K.ciemny, 24); S.kolek(0.006, 0.011, y, f, K.stal, 12, x + 0.029);
};
export function pmMesh() {
  const g = bron('pm', (S, R) => {
    S.prof([[-0.07, 0.01], [-0.075, 0.062], [-0.06, 0.074], [0.27, 0.074], [0.285, 0.06], [0.285, 0.03], [0.16, 0.022], [0.15, -0.03], [0.055, -0.03], [0.05, 0.0], [0.02, 0.0]], 0.042, K.ciemny, 'm', 0.005);
    for (const s of [-1, 1]) { S.prof([[0.17, 0.034], [0.275, 0.038], [0.275, 0.062], [0.17, 0.062]], 0.004, K.stal, 'm', 0.001, s * 0.0215); for (let i = 0; i < 5; i++) S.prof([[0.182 + i * 0.018, 0.042], [0.192 + i * 0.018, 0.042], [0.19 + i * 0.018, 0.055], [0.18 + i * 0.018, 0.055]], 0.002, K.czarny, 'm', 0, s * 0.0238); for (const [f, y] of [[-0.05, 0.025], [0.035, 0.012], [0.13, 0.03]]) S.kolek(0.004, 0.003, y, f, K.jasny, 9, s * 0.0215); }
    S.box(0.002, 0.018, 0.055, 0.0208, 0.052, 0.09, K.czarny); spust(S, 0.034, 0);
    S.prof([[0.02, 0.002], [-0.022, 0.004], [-0.034, -0.03], [-0.048, -0.08], [-0.042, -0.092], [-0.01, -0.094], [-0.004, -0.08], [0.004, -0.04], [0.004, -0.02]], 0.03, K.guma, 'm', 0.007); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) S.box(0.0012, 0.003, 0.025, s * 0.0152, -0.03 - i * 0.009, -0.013 - i * 0.003, K.stal, 'm', 0.06);
    // chwyt przedni, lufa, tłumik płomienia
    S.prof([[0.225, 0.034], [0.262, 0.034], [0.258, -0.03], [0.252, -0.068], [0.232, -0.068], [0.23, -0.03]], 0.028, K.guma, 'm', 0.006); for (let i = 0; i < 5; i++) S.box(0.0285, 0.002, 0.02, 0, -0.01 - i * 0.011, 0.244, K.stal);
    S.tocz([[0.28, 0.0125], [0.33, 0.0115], [0.34, 0.0095], [0.36, 0.0095]], 0, 0.05, K.stal, 14); S.tocz([[0.352, 0.009], [0.354, 0.015], [0.405, 0.015], [0.41, 0.0125], [0.41, 0.0052], [0.39, 0.004]], 0, 0.05, K.ciemny, 16); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; S.box(0.004, 0.003, 0.03, Math.cos(a) * 0.0148, 0.05 + Math.sin(a) * 0.0148, 0.38, K.czarny, 'm', 0, 0, a + 1.57); }
    // składana kolba z rurek
    for (const s of [-1, 1]) S.drut([[s * 0.017, 0.05, -0.07], [s * 0.017, 0.049, -0.16], [s * 0.016, 0.044, -0.25]], 0.005, K.stal, 10, 7); S.prof([[-0.243, 0.066], [-0.262, 0.064], [-0.268, 0.0], [-0.262, -0.05], [-0.246, -0.05], [-0.25, 0.0]], 0.036, K.guma, 'm', 0.006);
    S.szyna(0.079, -0.05, 0.27); kolimator(S, 0.06, 0.108);
    S.prof([[0.262, 0.078], [0.27, 0.078], [0.268, 0.096], [0.264, 0.096]], 0.003, K.stal, 'm', 0.0005);
    // długi prosty magazynek jest częścią bryły stałej tylko w gnieździe — reszta to osobny magazynek
    S.prof([[0.062, -0.026], [0.142, -0.026], [0.14, -0.046], [0.066, -0.046]], 0.036, K.ciemny, 'm', 0.003);
    R.box(0.003, 0.014, 0.052, 0.0205, 0.052, 0.09, K.jasny); R.kolek(0.0034, 0.02, 0.062, 0.2, K.stal, 8, -0.028);
  }, { skok: 0.04, mag: 'rifle', well: V(0, -0.02, -0.1), cnt: [-0.0245, 0.05, -0.1] });
  g.userData.magazyn.scale.set(1, 0.95, 0.72); return zCelownikiem(g, 0.108, -0.06);
}

// ---------- bazuka: rura na ramieniu, otwarta z tyłu, z okienkiem celownika nad lufą ----------
export function bazukaMesh() {
  const g = bron('bazuka', (S) => {
    S.tocz([[0.50, 0.046], [0.50, 0.053], [0.485, 0.056], [0.46, 0.056], [0.45, 0.050], [-0.40, 0.050], [-0.43, 0.056], [-0.50, 0.068], [-0.505, 0.066], [-0.44, 0.047], [-0.40, 0.044], [0.50, 0.044]], 0, 0.085, K.oliwka, 26); S.tocz([[0.42, 0.0435], [-0.40, 0.0435]], 0, 0.085, K.czarny, 18);
    for (const f of [0.36, 0.14, -0.06, -0.30]) S.tocz([[f - 0.012, 0.050], [f - 0.012, 0.0545], [f + 0.012, 0.0545], [f + 0.012, 0.050]], 0, 0.085, K.ciemny, 24); S.tocz([[0.402, 0.0505], [0.402, 0.0512], [0.422, 0.0512], [0.422, 0.0505]], 0, 0.085, [0.62, 0.42, 0.05], 24);
    // chwyt ze spustem, przedni chwyt, poduszka na ramię
    S.prof([[-0.03, 0.036], [0.055, 0.036], [0.05, 0.004], [-0.022, 0.004]], 0.034, K.ciemny, 'm', 0.004); spust(S, 0.034, 0.004); S.prof([[0.02, 0.006], [-0.022, 0.008], [-0.034, -0.03], [-0.048, -0.08], [-0.042, -0.092], [-0.01, -0.094], [-0.004, -0.08], [0.004, -0.04], [0.004, -0.02]], 0.032, K.guma, 'm', 0.007);
    S.prof([[0.235, 0.036], [0.272, 0.036], [0.268, -0.03], [0.262, -0.068], [0.242, -0.068], [0.238, -0.03]], 0.030, K.guma, 'm', 0.006); S.prof([[-0.10, 0.040], [-0.13, 0.024], [-0.20, 0.018], [-0.27, 0.024], [-0.30, 0.040]], 0.075, K.guma, 'm', 0.008);
    // celownik na wsporniku i paski
    S.prof([[0.035, 0.085], [0.085, 0.085], [0.080, 0.178], [0.040, 0.178]], 0.012, K.ciemny, 'm', 0.002, -0.10); S.box(0.06, 0.022, 0.045, -0.074, 0.092, 0.06, K.ciemny); kolimator(S, 0.06, 0.205, -0.10); S.drut([[0.052, 0.085, 0.36], [0.075, 0.02, 0.20], [0.078, -0.01, 0.02], [0.055, 0.075, -0.30]], 0.004, K.guma, 22, 6);
  }, { mag: 'rakieta', well: V(0, 0.085, -0.40) });
  return zCelownikiem(g, 0.205, -0.06, -0.10);
}

// ---------- działko pod nosem śmigłowca ----------
export function dzialkoMesh() {
  return bron('dzialko', (S, R) => { S.prof([[-0.22, -0.09], [-0.24, 0.05], [-0.16, 0.10], [0.16, 0.09], [0.22, 0.05], [0.22, -0.07], [0.14, -0.11]], 0.20, K.ciemny, 'm', 0.02); S.daj(new THREE.CylinderGeometry(0.10, 0.12, 0.10, 20).translate(0, 0.14, 0), K.stal); for (const s of [-1, 1]) { S.box(0.025, 0.16, 0.12, s * 0.115, 0.03, 0, K.stal); S.kolek(0.03, 0.012, 0.0, 0.0, K.jasny, 14, s * 0.132); } S.tocz([[0.22, 0.052], [0.30, 0.050], [0.34, 0.036], [0.46, 0.034]], 0, 0, K.stal, 20);
    R.tocz([[0.40, 0.024], [1.06, 0.020], [1.07, 0.030], [1.20, 0.030], [1.21, 0.012], [1.10, 0.010]], 0, 0, K.ciemny, 18); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; R.box(0.010, 0.006, 0.08, Math.cos(a) * 0.029, Math.sin(a) * 0.029, 1.135, K.czarny, 'm', 0, 0, a + 1.57); } for (const f of [0.55, 0.72, 0.89]) R.tocz([[f, 0.021], [f, 0.027], [f + 0.02, 0.027], [f + 0.02, 0.021]], 0, 0, K.stal, 18); }, { skok: 0.10 });
}

// ---------- pięść: dłoń z zagiętymi palcami, kciuk i kawałek rękawa. s: 1 prawa, −1 lewa. Środek dłoni w początku układu, kostki w stronę −Z, kciuk do góry (tak trzyma się też uchwyt broni) ----------
export function piescMesh(s, skora = [0.62, 0.40, 0.29], rekaw = [0.10, 0.12, 0.16]) {
  const B = new Bryla(), kula = (r, x, y, f, sx = 1, sy = 1, sz = 1) => B.daj(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x * s, y, -f), skora, 's'), wal = (P, r) => { const c = new THREE.CatmullRomCurve3(P.map(([x, y, f]) => V(x * s, y, -f))); B.daj(new THREE.TubeGeometry(c, 14, r, 9, false), skora, 's'); for (const p of [P[0], P[P.length - 1]]) kula(r * 1.0, ...p); };
  kula(0.040, 0.012, -0.004, -0.012, 0.50, 1.02, 1.10); kula(0.034, 0.014, 0.004, 0.012, 0.52, 1.06, 0.9); for (let i = 0; i < 4; i++) { const y = 0.030 - i * 0.0205, r = 0.0106 - i * 0.0005, d = i === 3 ? -0.006 : i === 0 ? -0.002 : 0; wal([[0.020, y, 0.018 + d], [0.019, y, 0.046 + d], [-0.002, y - 0.001, 0.054 + d], [-0.019, y - 0.001, 0.042 + d], [-0.021, y - 0.002, 0.020 + d], [-0.012, y - 0.002, 0.008 + d]], r); }
  wal([[0.004, 0.030, -0.018], [-0.012, 0.040, 0.004], [-0.022, 0.034, 0.026], [-0.026, 0.020, 0.040]], 0.0112); B.tocz([[-0.045, 0.026], [-0.075, 0.027], [-0.10, 0.029]], 0.010 * s, -0.004, skora, 16, 's', 0.86, 1.05); B.tocz([[-0.070, 0.031], [-0.074, 0.036], [-0.13, 0.042], [-0.24, 0.047]], 0.010 * s, -0.004, rekaw, 18, 's', 0.92, 1.05); B.tocz([[-0.070, 0.031], [-0.0705, 0.024]], 0.010 * s, -0.004, rekaw, 18, 's', 0.92, 1.05); return siatki(B.geo());
}
