import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, Q, clamp, rnd, gl } from '../matma.js';
import { U, materialS } from './swiat.js';

// Pająki: jedna siatka na wszystkie, nogi porusza shader wierzchołków według przebytej drogi. Chodzą po podłodze, ścianach, suficie i blatach,
// biegną zrywami i zastygają – tak jak prawdziwe.
const N = 150, _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _q = Q(), _s = V();
// ciało w metrach dla pająka o rozstawie nóg 1; przód = +Z, grzbiet = +Y; noga: x wzdłuż nogi 0–1, y i z grubość
function siatka() {
  const kula = (r, sx, sy, sz, x, y, z, w = 8, h = 6) => { const g = new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z); g.setAttribute('aN', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(-1), 4)); return g; }, L = [kula(0.13, 0.86, 0.80, 1.18, 0, 0.135, -0.155, 11, 8), kula(0.085, 0.95, 0.62, 1.15, 0, 0.11, 0.055), kula(0.022, 1, 1, 1.4, 0.022, 0.095, 0.155, 6, 5), kula(0.022, 1, 1, 1.4, -0.022, 0.095, 0.155, 6, 5)];
  for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(1, 1, 1, 4, 7, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([[1.05, 0.35, -0.38, -0.98][k], s, (k + (s > 0 ? 1 : 0)) % 2, [0.5, 0.45, 0.43, 0.54][k]], i * 4); g.setAttribute('aN', new THREE.BufferAttribute(a, 4)); L.push(g); }
  return mergeGeometries(L.map((g) => { g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
}
const NOGI = `if (aN.x > -1.5 && aN.w > 0.0) { float t = position.x, f = fract(aI.x + aN.z * 0.5), po = f < 0.6 ? 0.5 - f / 0.6 : (f - 0.6) / 0.4 - 0.5, un = f < 0.6 ? 0.0 : sin((f - 0.6) / 0.4 * 3.1416); un *= aI.y; po *= aI.y;
      float kat = aN.x + po * 0.42 + sin(uCzas * 7.0 + aI.x * 20.0 + aN.x * 9.0) * 0.05 * aI.z; vec3 kier = vec3(cos(kat) * aN.y, 0.0, sin(kat)); float dl = aN.w * (1.0 - 0.55 * aI.w), r = mix(0.0135, 0.0045, t);
      float x = t < 0.36 ? t / 0.36 * 0.30 : t < 0.74 ? 0.30 + (t - 0.36) / 0.38 * 0.52 : 0.82 + (t - 0.74) / 0.26 * 0.18; float y = t < 0.36 ? mix(0.11, 0.30, t / 0.36) : t < 0.74 ? mix(0.30, 0.115, (t - 0.36) / 0.38) : mix(0.115, 0.0, (t - 0.74) / 0.26); y = y * (1.0 + 0.7 * aI.w) + un * 0.11 * t; x += (1.0 - smoothstep(0.0, 0.03, abs(t - 0.36))) * 0.01;
      vec3 bok = vec3(-kier.z, 0.0, kier.x); transformed = kier * (0.055 + x * dl) + vec3(0.0, y, 0.03) + (vec3(0.0, 1.0, 0.0) * position.y + bok * position.z) * r; objectNormal = normalize(vec3(0.0, 1.0, 0.0) * normal.y + bok * normal.z); }`;

export class Pajaki {
  constructor(scene, cien, pokoj) {
    this.P = pokoj; const g = siatka(); this.stan = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', this.stan); const o = { sz: 0.42, kolor: 0x1a1512, wDekl: 'attribute vec4 aN, aI; uniform float uCzas; varying float vNoga;', wierz: `vNoga = aN.w > 0.0 ? position.x : -1.0; ${NOGI}`, fDekl: 'varying float vNoga;', frag: 'if (vNoga < 0.0) { float w = texture2D(szum, vO.xz * 5.0 + vO.y).a; a *= 0.55 + 0.9 * w; a += vec3(0.10, 0.05, 0.02) * smoothstep(0.03, 0.0, abs(abs(vO.x) - 0.035)) * step(vO.z, -0.05) * step(0.17, vO.y); if (vO.z > 0.10 && vO.y > 0.115 && abs(vO.x) < 0.05) { a = vec3(0.01); szo = 0.12; } } else a *= mix(1.25, 0.6, smoothstep(0.0, 0.4, abs(fract(vNoga * 3.0) - 0.5)));' };
    this.m = new THREE.InstancedMesh(g, materialS(o), N); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m); cien.dodaj(this.m, new THREE.ShaderMaterial({ uniforms: U, colorWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aN, aI; uniform float uCzas; void main(){ vec3 transformed = position, objectNormal = normal; ${NOGI} gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(transformed, 1.0); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' }));
    // nitka, na której opuszcza się największy
    this.nic = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 4).translate(0, 0.5, 0), materialS({ kolor: 0xb8b8b0, sz: 0.3 })); this.nic.visible = false; this.nic.frustumCulled = false; scene.add(this.nic); this.L = []; this.blaty();
  }
  // blaty, po których da się chodzić, i skrzynki mebli, które pająk na podłodze omija
  blaty() { const E = this.P.dane.elementy; this.B = E.filter((e) => e.typ === 'table' || /Biurko|Stol/.test(e.nazwa || '')).map((e) => ({ x0: e.x - e.szer / 2 + 0.05, x1: e.x + e.szer / 2 - 0.05, z0: e.z - e.gl / 2 + 0.05, z1: e.z + e.gl / 2 - 0.05, y: e.nazwa === 'Stol' ? 0.78 : e.nazwa === 'Stolik' ? 0.46 : 0.745 })); this.pelne = E.filter((e) => e.typ === 'storage' || /Lodowka|Skrzynia|Drukarka|Kontener/.test(e.nazwa || '')).map((e) => [e.x - e.szer / 2 - 0.05, e.x + e.szer / 2 + 0.05, e.z - e.gl / 2 - 0.05, e.z + e.gl / 2 + 0.05, e.y + e.wys / 2]); }
  zero() { this.L.length = 0; this.m.count = 0; this.nic.visible = false; }
  dodaj(p, n, kier, sk, o = {}) { if (this.L.length >= N) return null; const k = { p: p.clone(), n: n.clone(), d: kier.clone().addScaledVector(n, -kier.dot(n)).normalize(), sk, v: 0, vc: 0, s: rnd(1), t: rnd(0.2, 1.2), sz: rnd(0.55, 1.15), nm: n.clone(), kr: 0, zw: 0, wiek: 0, ...o }; this.L.push(k); return k; }
  // skąd wychodzą: szpary pod szafami, drzwi, kratka w suficie, narożniki, spod biurek
  wysyp(glowa) {
    const { x0, x1, z0, z1, H } = this.P, S = [], gora = V(0, 1, 0), dol = V(0, -1, 0), od = (n, t0, t1, f) => { for (let i = 0; i < n; i++) S.push([rnd(t0, t1), f]); };
    od(28, 0.5, 11, () => this.dodaj(V(x1 - 0.52, 0, rnd(0.2, 3.0)), gora, V(-1, 0, rnd(-0.7, 0.7)), rnd(0.09, 0.20)));
    od(16, 3, 13, () => this.dodaj(V(3.34 + rnd(-0.38, 0.38), 0, z0 + 0.03), gora, V(rnd(-0.6, 0.4), 0, 1), rnd(0.09, 0.19))); od(12, 5, 14, () => this.dodaj(V(5.25 + rnd(-0.38, 0.38), 0, z0 + 0.03), gora, V(rnd(-1, 0), 0, 1), rnd(0.09, 0.21)));
    od(16, 6, 17, () => { const a = rnd(6.283); this.dodaj(V(2.7 + Math.cos(a) * 0.14, H, -0.6 + Math.sin(a) * 0.14), dol, V(Math.cos(a), 0, Math.sin(a)), rnd(0.09, 0.19)); });
    od(12, 8, 18, () => this.dodaj(V(x1, H - rnd(0.02, 0.25), rnd(-3.6, -1.2)), V(-1, 0, 0), V(0, -1, rnd(-0.6, 0.6)), rnd(0.09, 0.22)));
    od(12, 10, 20, () => this.dodaj(V(rnd(2.6, 5.6), rnd(0.02, 0.3), z0), V(0, 0, 1), V(rnd(-0.6, 0.6), 1, 0), rnd(0.09, 0.19)));
    this.B.forEach((b, i) => od(i < 1 ? 4 : 5, 7, 19, () => this.dodaj(V(rnd(b.x0, b.x1), b.y, Math.random() < 0.5 ? b.z0 : b.z1), gora, V(rnd(-1, 1), 0, rnd(-1, 1)), rnd(0.09, 0.19), { blat: b })));
    od(10, 12, 22, () => this.dodaj(V(x0 + 0.62, 0, -0.48 + rnd(-0.9, 0.9)), gora, V(1, 0, rnd(-0.5, 0.5)), rnd(0.09, 0.19)));
    // duży z naprzeciwka i ten na nitce tuż przed twarzą
    S.push([13, () => { this.duzy = this.dodaj(V(x1 - 0.55, 0, -0.9), gora, V(-1, 0, 0), 0.52, { sz: 0.42, duzy: 1 }); }]); const ng = V(glowa.x + 0.62, H, glowa.z - 0.10); S.push([19, () => { this.zwis = this.dodaj(ng, V(0, -1, 0), V(-1, 0, 0), 0.20, { zwis: 1, sz: 0 }); }]); S.push([26, () => this.dodaj(V(glowa.x + 0.4, H, glowa.z + 0.75), dol, V(1, 0, -0.5), 0.17)]);
    this.kol = S.sort((a, b) => a[0] - b[0]);
  }
  krok(dt, u, glowa, ucieczka = 0) {
    while (this.kol?.length && this.kol[0][0] <= u) this.kol.shift()[1](); const { x0, x1, z0, z1, H } = this.P, st = this.stan.array; let i = 0;
    for (const k of this.L) {
      k.wiek += dt; const r = 0.004;
      if (k.zwis) { // na nitce: zjeżdża, zatrzymuje się na wysokości oczu, przebiera nogami, potem czmycha w górę
        const w = k.wiek, cel = ucieczka > 0 ? 0 : H - glowa.y + 0.02, d = clamp(w < 6 ? gl(w / 6) * cel : cel + Math.sin(w * 0.9) * 0.05 - (w > 10.5 ? gl((w - 10.5) / 1.1) * cel * 0.94 : 0), 0.03, H - 0.4); k.zy = d; const kol = Math.sin(w * 1.7) * 0.05, kol2 = Math.cos(w * 1.3) * 0.035; _b.copy(k.p); _b.y = H - d; _b.x += kol * d * 0.5; _b.z += kol2 * d * 0.5; _a.copy(k.p); this.nic.visible = d > 0.06; this.nic.position.copy(_b); _c.subVectors(_a, _b); this.nic.scale.set(1, _c.length(), 1); this.nic.quaternion.setFromUnitVectors(_s.set(0, 1, 0), _c.normalize());
        k.kr = Math.min(1, w); const ob = w * 0.55; _c.set(Math.sin(ob) * 0.5 - 1, 0.35, Math.cos(ob) * 0.5).normalize(); _q.setFromUnitVectors(_s.set(0, 0, -1), _a.set(0, 1, 0)); const q2 = Q().setFromAxisAngle(_s.set(0, 1, 0), -Math.PI / 2 + Math.sin(ob) * 0.7); _q.premultiply(q2); _m.compose(_b, _q, _s.setScalar(k.sk)); this.m.setMatrixAt(i, _m); st.set([w * 0.35, 0.55, 1, 0.42 + 0.2 * Math.sin(w * 2.1)], i * 4); i++; continue; }
      // zryw i bezruch
      if ((k.t -= dt) < 0) { k.bieg = !k.bieg; k.t = k.bieg ? rnd(0.25, 1.4) : rnd(0.15, k.duzy ? 1.6 : 1.0); k.vc = k.bieg ? k.sz * (0.35 + k.sk * 3.2) * rnd(0.7, 1.3) : 0; k.skr = rnd(-1, 1) * 2.2; }
      if (ucieczka > 0) k.vc = Math.max(k.vc, 1.1); k.v += (k.vc - k.v) * Math.min(1, dt * 14); const od = _a.set(glowa.x, 0, glowa.z).sub(k.p).setY(0).length(), krag = k.duzy ? 0.95 : 0.55;
      // ku widzowi, ale nie bliżej niż na wyciągnięcie ręki
      _a.set(glowa.x - k.p.x, Math.abs(k.n.y) < 0.5 ? (k.p.y > 1.5 ? -0.6 : 0.2) : 0, glowa.z - k.p.z); if (od < krag || ucieczka > 0) _a.multiplyScalar(-1); _a.addScaledVector(k.n, -_a.dot(k.n)); if (_a.lengthSq() > 1e-4) { _a.normalize(); const skos = _b.crossVectors(k.d, _a).dot(k.n), w = clamp((od < krag ? 5 : 1.1) * skos * 2 + (k.skr || 0), -6, 6) * (k.v > 0.02 ? 1 : 0.25); k.d.applyAxisAngle(k.n, w * dt); }
      if (k.n.y > 0.5 && !k.blat) for (const [a, b, c, d, wy] of this.pelne) if (k.p.y < wy && k.p.x > a && k.p.x < b && k.p.z > c && k.p.z < d && k.wiek > 1.2) { const l = k.p.x - a, p = b - k.p.x, g = k.p.z - c, t = d - k.p.z, mn = Math.min(l, p, g, t); if (mn === l) k.p.x = a; else if (mn === p) k.p.x = b; else if (mn === g) k.p.z = c; else k.p.z = d; k.d.applyAxisAngle(k.n, 2.4 * dt * 6); }
      const krok = k.v * dt; k.p.addScaledVector(k.d, krok); k.s += krok / (k.sk * 0.62);
      if (k.blat) { const b = k.blat; if (k.p.x < b.x0 || k.p.x > b.x1) { k.p.x = clamp(k.p.x, b.x0, b.x1); k.d.x *= -1; } if (k.p.z < b.z0 || k.p.z > b.z1) { k.p.z = clamp(k.p.z, b.z0, b.z1); k.d.z *= -1; } }
      else for (const [o, w, n] of [['x', x0, 1], ['x', x1, -1], ['y', 0, 1], ['y', H, -1], ['z', z0, 1], ['z', z1, -1]]) { if (Math.abs(k.n[o]) > 0.5 || (k.p[o] - w) * n > r) continue; k.p[o] = w; _a.copy(k.n); k.n.set(0, 0, 0); k.n[o] = n; k.d.addScaledVector(k.n, -k.d.dot(k.n)).addScaledVector(_a, 1.2).normalize(); break; }      // narożnik: wchodzi na sąsiednią płaszczyznę
      k.nm.lerp(k.n, Math.min(1, dt * 12)).normalize(); k.d.addScaledVector(k.n, -k.d.dot(k.n)).normalize(); const wys = Math.min(1, k.wiek / 0.35); _c.copy(k.d).addScaledVector(k.nm, -k.d.dot(k.nm)).normalize(); _b.crossVectors(k.nm, _c); _m.makeBasis(_b, k.nm, _c); _m.scale(_s.setScalar(k.sk * wys)); _a.copy(k.p).addScaledVector(k.n, 0.002); _m.setPosition(_a); this.m.setMatrixAt(i, _m); st.set([k.s, Math.min(1, k.v * 5 + 0.05), k.duzy ? 1 : 0.6, 0], i * 4); i++;
    }
    this.m.count = i; this.m.instanceMatrix.needsUpdate = true; this.stan.needsUpdate = true;
  }
}
