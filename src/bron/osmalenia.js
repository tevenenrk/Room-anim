import * as THREE from 'three';
import { mat, KONIEC } from '../makieta/swiatlo.js';

// Osmalone ślady po wybuchach na ścianach, dachach i ziemi. Każdy ślad to płatek siatki przyłożony do tego, co naprawdę tam stoi: wierzchołki szukają powierzchni promieniami,
// więc sadza układa się na krawężniku i gzymsie, a za rogiem domu znika. Wszystkie ślady są jedną siatką (jedno rysowanie), a po ułożeniu nic nie kosztują procesora.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), los = Math.random, NB = 11, NW = NB * NB, H = 0.9, _o = V(), _d = V(), _c = V(), OY = V(0, 1, 0), OX = V(1, 0, 0);
export class Osmalenia {
  // sciana(o, d, L): odległość do ściany albo ziemi (L, gdy pusto); gotowa(o, d, L): czy jest tam już dokładna siatka
  constructor({ sciana, gotowa, ile = 26, czas = 150 }) {
    this.sciana = sciana; this.gotowa = gotowa; this.ile = ile; this.czas = czas; this.t = 0; this.nr = 0; this.K = []; this.S = [];
    const n = ile * NW, g = this.g = new THREE.BufferGeometry(), I = []; for (const [k, m] of [['position', 3], ['aN', 3], ['aQ', 4], ['aT', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * m), m).setUsage(THREE.DynamicDrawUsage));
    for (let s = 0; s < ile; s++) for (let j = 0; j < NB - 1; j++) for (let i = 0; i < NB - 1; i++) { const a = s * NW + j * NB + i; I.push(a, a + 1, a + NB, a + 1, a + NB + 1, a + NB); } g.setIndex(I); g.attributes.aT.array.fill(-1e6);
    this.uni = { uT: { value: 0 }, uIle: { value: czas } }; this.m = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uni: this.uni,
      /* aQ: miejsce w płatku, krycie, ziarno; aT: kiedy powstał, siła */
      v: `attribute vec3 aN; attribute vec4 aQ; attribute vec2 aT; uniform float uT; varying vec3 vN; varying vec4 vQ; varying vec2 vT; void main(){ vN = aN; vQ = aQ; vT = vec2(uT - aT.x, aT.y); vec3 oko = (uInv * vec4(cameraPosition, 1.0)).xyz; float od = distance(oko, position); vec3 p = position + normalize(oko - position) * (0.006 + od * 0.0016) + aN * 0.006; rzut(p); }`,
      f: `uniform float uIle; varying vec3 vN; varying vec4 vQ; varying vec2 vT; float sz(vec2 p){ return texture2D(uSzum, p).r; } void main(){ float r = length(vQ.xy); if (r > 1.0 || vQ.z < 0.01) discard; float zy = smoothstep(uIle, uIle - 14.0, vT.x) * smoothstep(0.0, 0.25, vT.x); if (zy <= 0.0) discard;
        float s = sz(vQ.xy * 0.35 + vQ.w) * 0.6 + sz(vQ.xy * 1.3 + vQ.w * 3.0) * 0.4, k = atan(vQ.y, vQ.x), pr = sz(vec2(k * 0.55 + vQ.w, 0.3)), a = vT.y * zy * smoothstep(0.15, 0.6, vQ.z) * smoothstep(1.0, 0.15, r + (s - 0.5) * 0.7 + (pr - 0.5) * 0.7 * r); if (a < 0.004) discard;
        vec3 swi = uSlK * 0.30 + mix(uZiem, uNieb, 0.62) * 0.9 + LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc; float z = max(0.0, 0.62 - vT.x * 0.12) * smoothstep(0.75, 0.0, r) * smoothstep(0.42, 0.62, s);
        vec3 c = vec3(0.022, 0.020, 0.019) * (0.7 + 0.7 * s) * swi * (1.0 + 0.5 * max(dot(normalize(vN), uSl), 0.0)) + (vec3(7.5, 1.75, 0.16) * z * z * smoothstep(0.02, 0.5, z)) * 0.5; gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false;
  }
  // wybuch w punkcie p o promieniu śladu r: szuka ziemi pod spodem i ścian dookoła
  wybuch(p, r = 2.6) {
    const zas = r * 1.35; _o.copy(p); let t = this.sciana(_o, _d.set(0, -1, 0), zas + 0.6); if (t < zas + 0.6) this.slad(V(p.x, p.y - t, p.z), OY, r * Math.max(0.55, 1 - t / (zas + 0.6) * 0.5), 0.9);
    const L = []; for (let i = 0; i < 12; i++) { const k = i / 12 * 6.28319; _d.set(Math.cos(k), 0, Math.sin(k)); if (!this.gotowa(_o, _d, zas)) continue; const w = {}; t = this.sciana(_o, _d, zas, w); if (t < zas && w.n && Math.abs(w.n.y) < 0.5) L.push([t, V(p.x + _d.x * t, p.y, p.z + _d.z * t), V(w.n.x, w.n.y, w.n.z).normalize()]); }
    L.sort((a, b) => a[0] - b[0]); const M = []; for (const [t1, q, n] of L) { if (M.length > 1 || M.some((m) => m.dot(n) > 0.6)) continue; M.push(n); this.slad(q, n, r * (1 - t1 / zas * 0.45), 0.92 - t1 / zas * 0.4); }
  }
  slad(p, n, r, a) { this.K.push({ p, n: n.clone(), r, a, i: 0, s: -1 }); if (this.K.length > 12) this.K.shift(); }
  krok(dt) {
    this.t += dt; this.uni.uT.value = this.t; let ile = 34; while (this.K.length && ile > 0) {
      const o = this.K[0]; if (o.s < 0) { o.s = this.nr; this.nr = (this.nr + 1) % this.ile; o.x = V().crossVectors(Math.abs(o.n.y) > 0.9 ? OX : OY, o.n).normalize(); o.y = V().crossVectors(o.n, o.x); const k = los() * 6.28, c = Math.cos(k), s = Math.sin(k), x = o.x.clone(); if (Math.abs(o.n.y) > 0.9) { o.x.multiplyScalar(c).addScaledVector(o.y, s); o.y.multiplyScalar(c).addScaledVector(x, -s); } o.z = los() * 9; }
      const { position: P, aN, aQ, aT } = this.g.attributes; for (; o.i < NW && ile > 0; o.i++, ile--) {
        const u = (o.i % NB) / (NB - 1) * 2 - 1, v = Math.floor(o.i / NB) / (NB - 1) * 2 - 1, q = o.s * NW + o.i, na = Math.hypot(u, v) > 1.25; _o.copy(o.p).addScaledVector(o.x, u * o.r).addScaledVector(o.y, v * o.r).addScaledVector(o.n, H); const L = H * 2; let w = {}; let t = na ? L : this.sciana(_o, _d.copy(o.n).negate(), L, w), kr = 0; if (t < L && w.n && Math.abs(w.n.x * o.n.x + w.n.y * o.n.y + w.n.z * o.n.z) < 0.5) t = L; if (t < L) { kr = o.n.y > 0.9 ? 1 - Math.max(0, Math.abs(t - H) - 0.14) * 6 : 1 - Math.max(0, Math.abs(t - H) - 0.35) * 2; if (kr > 0 && Math.hypot(u, v) > 0.2) { _c.copy(o.p).addScaledVector(o.n, 0.5); _d.copy(_o).addScaledVector(o.n, 0.25 - t).sub(_c); const l = _d.length(); if (l > 0.3 && this.sciana(_c, _d.divideScalar(l), l) < l - 0.05) kr = 0; } } else t = H; _o.addScaledVector(o.n, -t);
        P.setXYZ(q, _o.x, _o.y, _o.z); aN.setXYZ(q, o.n.x, o.n.y, o.n.z); aQ.setXYZW(q, u, v, Math.max(0, kr), o.z); aT.setXY(q, -1e6, 0); }
      if (o.i >= NW) { /* ślad kończy się, zanim sięgnie za krawędź: wierzchołek obok pudła też gaśnie */ const z0 = []; for (let i = 0; i < NW; i++) z0.push(aQ.getZ(o.s * NW + i)); for (let i = 0; i < NW; i++) { const a = i % NB, b = Math.floor(i / NB); let m = z0[i]; for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, -1], [-1, 1]]) if (a + x >= 0 && a + x < NB && b + y >= 0 && b + y < NB) m = Math.min(m, z0[(b + y) * NB + a + x]); if (m < 0.2) aQ.setZ(o.s * NW + i, 0); }
        for (let i = 0; i < NW; i++) aT.setXY(o.s * NW + i, this.t, o.a); this.K.shift(); this.S.push(this.t); for (const A of [P, aN, aQ, aT]) { A.addUpdateRange(o.s * NW * A.itemSize, NW * A.itemSize); A.needsUpdate = true; } this.brudne = true; }
    }
    while (this.S.length && this.t - this.S[0] > this.czas) this.S.shift(); this.m.visible = this.S.length > 0;
  }
  wyczysc() { this.K.length = this.S.length = 0; this.g.attributes.aT.array.fill(-1e6); this.g.attributes.aT.clearUpdateRanges(); this.g.attributes.aT.needsUpdate = true; this.m.visible = false; }
}
