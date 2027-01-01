import * as THREE from 'three';
import { mat, KONIEC, U } from '../makieta/swiatlo.js';

// Efekty strzałów i wybuchów: dym, kurz, ogień, błysk, iskry i smugi pocisków w jednej siatce. Współrzędne to metry miasta.
// Kolor z mnożoną przezroczystością: blask ma alfę 0, więc tylko dodaje światło, a dym zasłania. Rysowane od najdalszego, więc ogień chowa się za dymem.
// OGIEN to kłąb o własnej temperaturze: najpierw świeci jak rozżarzony gaz, potem stygnie od brzegów, pęka na żarzące się szczeliny i zostaje z niego sadza.
const N = 340, DYM = 0, BLASK = 1, SMUGA = 2, OGIEN = 3, KRAG = 4, PLAMA = 5, SLAD = 6, los = Math.random, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Efekty {
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2), H = new THREE.InstancedBufferGeometry(); H.setAttribute('position', q.attributes.position); H.setIndex(q.index); this.A = {}; for (const k of ['iA', 'iB', 'iC', 'iD']) H.setAttribute(k, this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); H.instanceCount = 0;
    this.m = new THREE.Mesh(H, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      /* iA: miejsce, promień · iB: obrót, –, –, rodzaj (smuga: koniec) · iC: kolor, krycie · iD: ziarno, wiek 0…1, wysokość ziemi, żar */
      v: `attribute vec4 iA, iB, iC, iD; varying vec2 vQ; varying vec4 vK, vD; varying float vT, vS; varying vec3 vX, vY, vZ; void main(){ vQ = position.xy; vK = iC; vD = iD; vT = iB.w; vS = iA.w; vec3 oko = (uInv * vec4(cameraPosition, 1.0)).xyz, p; vX = vY = vZ = vec3(0.0, 1.0, 0.0);
        if (vT > 1.5 && vT < 2.5) { vec3 d = iB.xyz - iA.xyz; float l = length(d); d /= max(l, 1e-4); vec3 s = normalize(cross(d, oko - iA.xyz - d * dot(oko - iA.xyz, d) + vec3(1e-5))); float w = max(iA.w, distance(oko, iA.xyz) * 0.0011); p = mix(iA.xyz, iB.xyz, position.y * 0.5 + 0.5) + s * position.x * w; }
        else if (vT > 5.5) { vec3 n = iB.xyz, x = normalize(cross(abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), n)), y = cross(n, x); float od = distance(oko, iA.xyz); vY = n; p = iA.xyz + n * (0.004 + od * 0.0014) + (x * position.x + y * position.y) * iA.w; }
        else if (vT > 3.5) { float c = cos(iB.x), t = sin(iB.x); vec2 r = mat2(c, t, -t, c) * position.xy * iA.w; p = iA.xyz + vec3(r.x, 0.0, r.y); }
        else { vec3 z = normalize(oko - iA.xyz), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x); float c = cos(iB.x), t = sin(iB.x); vX = x * c + y * t; vY = y * c - x * t; vZ = z; p = iA.xyz + (vX * position.x + vY * position.y) * iA.w; } rzut(p); }`,
      f: `varying vec2 vQ; varying vec4 vK, vD; varying float vT, vS; varying vec3 vX, vY, vZ; float sz(vec2 p){ return texture2D(uSzum, p).r; }
        /* barwa żaru od ciemnej czerwieni do prawie białej */
        vec3 zar(float t){ return vec3(7.5, 1.75, 0.16) * t * t * smoothstep(0.02, 0.5, t) + vec3(3.0, 4.2, 1.7) * smoothstep(0.58, 1.10, t); }
        void main(){ if (vT > 1.5 && vT < 2.5) { float a = (1.0 - vQ.x * vQ.x) * smoothstep(-1.0, 0.6, vQ.y); gl_FragColor = vec4(vK.rgb * a, a * vK.a); ${KONIEC} return; }
        float r = length(vQ); if (r > 1.0) discard; if (vT > 0.5 && vT < 1.5) { float a = pow(1.0 - r, vD.z > -1e3 ? 3.2 : 1.8) * smoothstep(-0.02, 0.30, (vM.y - vD.z) / vS); gl_FragColor = vec4(vK.rgb * a, a * vK.a); ${KONIEC} return; }
        vec3 swi = uSlK * 0.30 + mix(uZiem, uNieb, 0.62) * 0.9 + LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc;
        if (vT > 5.5) { float s = sz(vQ * 0.22 + vD.x), k = atan(vQ.y, vQ.x), b = 0.44 + 0.34 * sz(vec2(k * 0.4 + vD.x, 0.7)), dz = smoothstep(0.24, 0.17, r + (s - 0.5) * 0.12), od = smoothstep(b + 0.10, b - 0.05, r), a = vK.a * max(od * 0.58, dz); vec3 c = mix(vK.rgb * (0.66 + 0.5 * s) * (0.75 + 0.5 * smoothstep(0.2, 0.6, r)), vec3(0.012), dz) * (swi + uSlK * 0.25 * max(dot(vY, uSl), 0.0)); gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} return; }
        if (vT > 4.5) { float s = sz(vQ * 0.35 + vD.x) * 0.6 + sz(vQ * 1.3 + vD.x * 3.0) * 0.4, k = atan(vQ.y, vQ.x), pr = sz(vec2(k * 0.55 + vD.x, 0.3)), a = vK.a * smoothstep(1.0, 0.15, r + (s - 0.5) * 0.7 + (pr - 0.5) * 0.7 * r); vec3 c = vK.rgb * swi + zar(vD.w * smoothstep(0.75, 0.0, r) * smoothstep(0.42, 0.62, s)) * 0.5; gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} return; }
        if (vT > 3.5) { float s = sz(vQ * 0.5 + vD.x), g = mix(0.30, 0.10, vD.y), a = vK.a * smoothstep(1.0, 1.0 - g * 0.4, r) * smoothstep(1.0 - g * 2.2, 1.0 - g * 0.5, r) * (0.55 + s * 0.9); gl_FragColor = vec4(mgla(vK.rgb * swi) * a, a); ${KONIEC} return; }
        float zi = smoothstep(-0.02, 0.40, (vM.y - vD.z) / vS);      /* miękkie zetknięcie z ziemią */
        if (vT > 2.5) { float u = vD.y, z = sqrt(1.0 - r * r); vec2 d = vec2(vD.x * 7.31, vD.x * 3.7), w = vec2(sz(vQ * 0.23 + d + vec2(0.0, -u * 0.22)), sz(vQ * 0.23 + d.yx + vec2(u * 0.20, 0.4))) - 0.5; vec2 q = vQ * (0.62 + 0.38 * (1.0 - z)) + w * 0.9;
          float n1 = sz(q * 0.21 + d - vec2(0.0, u * 0.10)), n2 = sz(q * 0.52 - d * 1.7 + vec2(u * 0.12, 0.0)), n3 = sz(q * 1.25 + d * 2.3), s = n1 * 0.52 + n2 * 0.31 + n3 * 0.17, h = z * 0.75 + (s - 0.5) * 1.55, a = smoothstep(0.0 + u * u * 0.40, 0.42 + u * 0.45, h) * smoothstep(0.05, 0.55, z) * vK.a * zi; if (a < 0.004) discard;
          vec3 n = normalize(vX * (vQ.x + w.x * 2.6) + vY * (vQ.y + w.y * 2.6) + vZ * (z + 0.15)); float t = vD.w * (0.40 + z * 0.42 + (s - 0.5) * 2.1); t = clamp(t - (1.0 - vD.w) * 0.16, 0.0, 1.15);
          vec3 c = vK.rgb * (uSlK * (0.10 + 0.62 * max(dot(n, uSl) * 0.7 + 0.3, 0.0)) + mix(uZiem, uNieb, n.y * 0.5 + 0.5) * 0.9 + LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc) * (0.55 + 0.75 * s) + zar(t); gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} return; }
        float s = sz(vQ * 0.16 + fract(vD.x * 7.31)) * 0.65 + sz(vQ * 0.41 + fract(vD.x * 3.7)) * 0.35, a = vK.a * zi * smoothstep(1.0, 0.25, r + (0.5 - s) * 0.9); if (a < 0.004) discard; vec3 n = vX * vQ.x + vY * vQ.y; vec3 c = vK.rgb * swi * (0.72 + 0.5 * s + 0.22 * n.y + 0.20 * dot(n, uSl)) + zar(vD.w * 0.5) * 0.12; gl_FragColor = vec4(mgla(c) * a, a); ${KONIEC} }` })); this.m.frustumCulled = false; this.m.renderOrder = 9; this.m.visible = false; this.L = []; this.sw = []; this.oko = V(); this.malo = false; this.podl = null; this._k = V();
  }
  daj(o) { if (this.L.length >= N) { const i = this.L.findIndex((q) => q.typ < PLAMA && !q.poc); this.L.splice(Math.max(0, i), 1); } o.t = 0; o.k0 = los() * 6.28; o.wk ??= (los() - 0.5) * 1.6; o.zi = los() * 9; o.zar ??= 0; o.y0 ??= -1e4; this.L.push(o); return o; }
  // p: miejsce, v: prędkość, T: czas życia, s0 → s1: promień, kol, a: krycie, g: opadanie (ujemne unosi)
  dym(p, v, T, s0, s1, kol, a = 0.5, op = {}) { return this.daj({ typ: DYM, p: p.clone(), v: v ? v.clone() : V(), T, s0, s1, kol, a, g: op.g ?? -0.4, op: op.op ?? 2.2, od: op.od || 0, y0: op.y0, wk: op.wk }); }
  // zar: ile czasu życia (0…1) kłąb jeszcze świeci
  ogien(p, v, T, s0, s1, zar, op = {}) { return this.daj({ typ: OGIEN, p: p.clone(), v: v.clone(), T, s0, s1, kol: op.kol || [0.075, 0.070, 0.068], a: op.a ?? 1, zar, g: op.g ?? -1.4, op: op.op ?? 2.4, od: op.od || 0, y0: op.y0, wk: (los() - 0.5) * 0.7 }); }
  blask(p, T, s, kol, op = {}) { this.daj({ typ: BLASK, p: p.clone(), v: V(), T, s0: s, s1: op.s1 ?? s * 1.25, kol, a: 0, g: 0, op: 0, od: op.od || 0, y0: op.y0 }); }
  // pocisk świetlny: odcinek długości dl lecący od a do b
  smuga(a, b, v, dl, w, kol) { const l = a.distanceTo(b); if (l < 1) return; this.daj({ typ: SMUGA, p: a.clone(), b: b.clone(), k: b.clone().sub(a).divideScalar(l), l, vv: v, dl: Math.min(dl, l), T: (l + dl) / v, s0: w, kol, a: 0 }); }
  // ślad po kuli na ścianie albo ziemi; najwyżej 48 naraz
  slad(p, n, r, kol) { const S = this.sl ||= []; while (S.length >= 48) S.shift().t = 1e9; const o = this.daj({ typ: SLAD, p: p.clone(), n: V(n.x, n.y, n.z), v: V(), T: 50, s0: r, s1: r, kol, a: 1, g: 0, op: 0, wk: 0 }); S.push(o); }
  // pocisk prowadzony z zewnątrz: a to koniec, b to czoło smugi; po trafieniu znika w następnej klatce
  pocisk(w, kol) { return this.daj({ typ: SMUGA, poc: true, p: V(), b: V(), v: V(), T: 9, s0: w, kol, a: 0 }); }
  // iskra: rozżarzony okruch z ciężarem, odbija się od ziemi; dymi: ciągnie za sobą smużkę dymu
  iskra(p, v, T, w, y0, dymi = 0) { this.daj({ typ: SMUGA, isk: true, p: p.clone(), v, T, s0: w, y0, dymi, dT: 0, kol: [7, 3.2, 0.9], a: 0 }); }
  strzal(p, k, r = 1) { this.blask(p, 0.045, 0.075 * r, [4.2, 2.5, 1.0]); this.blask(this._k.copy(p).addScaledVector(k, 0.09 * r), 0.04, 0.05 * r, [3.6, 2.0, 0.7]); this.dym(this._k.copy(p).addScaledVector(k, 0.12), V(k.x * 1.6, 0.5, k.z * 1.6), 0.55, 0.04 * r, 0.26 * r, [0.62, 0.62, 0.64], 0.22, { op: 3 }); }
  pyl(p, n, kol, r = 1) { for (let i = 0; i < 2; i++) this.dym(p, V(n.x * 1.6 + (los() - 0.5) * 1.2, n.y * 1.5 + 0.5 + los() * 0.6, n.z * 1.6 + (los() - 0.5) * 1.2), 0.5 + los() * 0.4, 0.05 * r, (0.24 + los() * 0.16) * r, kol, 0.45, { g: 0.6, op: 4 }); }
  wybuch(p, r = 1) {
    const m = this.malo ? 0.55 : 1, ile = (n) => Math.round(n * m), zi = this.podl?.(p.x, p.z, p.y) ?? p.y - 0.7, ny = p.y - zi < 3 ? zi : -1e4, G = V(p.x, zi, p.z), q = V(); this.sw.push({ p: V(p.x, p.y + 0.9 * r, p.z), s: 1, t: 0, T: 1.5 });
    this.blask(p, 0.12, 5 * r, [15, 10.5, 5.5], { s1: 9 * r, y0: ny }); this.blask(p, 0.7, 4 * r, [2.4, 0.80, 0.16], { s1: 8 * r, y0: ny });
    // kula ognia: środek rwie w górę, boki rozchodzą się i zostają niżej
    for (let i = 0, n = ile(15); i < n; i++) { const a = i / n * 6.283 + los() * 0.7, h = (i % 3) / 2, s = (0.35 + los() * 0.65) * (1 - h * 0.6); q.set(Math.cos(a) * s * 0.7 * r + p.x, p.y + h * 0.7 * r, Math.sin(a) * s * 0.7 * r + p.z); this.ogien(q, V(Math.cos(a) * s * 8.5 * r, (1.6 + h * 8 + los() * 1.6) * r, Math.sin(a) * s * 8.5 * r), 1.7 + los() * 1.1 + h * 0.7, (0.50 + los() * 0.35) * r, (1.7 + los() * 0.8 + h * 0.5) * r, 0.42 + los() * 0.22, { y0: ny, op: 3.4, od: los() * 0.045, g: -1.5 }); }
    // słup dymu, który długo stoi i odpływa
    for (let i = 0, n = ile(9); i < n; i++) { const a = los() * 6.28, s = los() * 1.6; q.set(p.x + Math.cos(a) * 0.5 * r, p.y + 0.5 * r, p.z + Math.sin(a) * 0.5 * r); this.ogien(q, V(Math.cos(a) * s + 0.3, 0.4 + i / n * 5.5 + los(), Math.sin(a) * s), 4.2 + los() * 3.0, 0.7 * r, (2.3 + los() * 1.4) * r, 0.10, { y0: ny, op: 1.15, od: 0.14 + los() * 0.25, g: -0.85, a: 0.85, kol: i % 3 ? [0.085, 0.082, 0.082] : [0.17, 0.155, 0.14] }); }
    if (ny > -1e3) {      // przy ziemi: fala, wieniec kurzu i osmalony ślad
      this.daj({ typ: KRAG, p: V(p.x, zi + 0.07, p.z), v: V(), T: 0.34, s0: 0.8 * r, s1: 9.5 * r, kol: [0.62, 0.58, 0.52], a: 0.5, g: 0, op: 0, wk: 0 }); if (!this.osm) this.daj({ typ: PLAMA, p: V(p.x, zi + 0.035 + los() * 0.012, p.z), v: V(), T: 45, s0: 2.1 * r, s1: 2.4 * r, kol: [0.022, 0.020, 0.019], a: 0.88, zar: 0.62, g: 0, op: 0, wk: 0 });
      for (let i = 0, n = ile(16); i < n; i++) { const a = (i + los() * 0.8) / n * 6.283, s = (9 + los() * 6) * r; q.set(G.x + Math.cos(a) * 0.9 * r, zi + 0.25 * r, G.z + Math.sin(a) * 0.9 * r); this.dym(q, V(Math.cos(a) * s, 0.5 + los() * 0.7, Math.sin(a) * s), 1.5 + los() * 1.5, 0.35 * r, (1.2 + los() * 0.7) * r, [0.40, 0.36, 0.31], 0.42, { g: -0.12, op: 3.1, y0: ny, od: los() * 0.05 }); }
    }
    for (let i = 0, n = ile(34); i < n; i++) { const a = los() * 6.283, w = los() * 1.35 + 0.08, s = (7 + los() * 15) * Math.sqrt(r); this.iskra(p, V(Math.cos(a) * Math.cos(w) * s, Math.sin(w) * s, Math.sin(a) * Math.cos(w) * s), 0.5 + los() * 1.1, 0.012 + los() * 0.012, zi); }
    for (let i = 0, n = ile(5); i < n; i++) { const a = (i + los()) / n * 6.283, w = 0.55 + los() * 0.6, s = 8 + los() * 6; this.iskra(p, V(Math.cos(a) * Math.cos(w) * s, Math.sin(w) * s, Math.sin(a) * Math.cos(w) * s), 1.3 + los() * 0.7, 0.035, zi, 0.26 / m); }
  }
  // dym i ogień z uszkodzonego auta: wołane raz na kilka klatek
  pozar(p, ogien) {
    this.dym(p, V((los() - 0.5) * 0.5, 1.4 + los() * 0.8, (los() - 0.5) * 0.5), 1.8 + los() * 1.4, 0.22, 1.0 + los() * 0.6, ogien ? [0.06, 0.06, 0.065] : [0.17, 0.17, 0.175], ogien ? 0.62 : 0.26, { g: -0.9, op: 0.5 });
    if (ogien) { this.ogien(V(p.x + (los() - 0.5) * 0.8, p.y - 0.12 + los() * 0.2, p.z + (los() - 0.5) * 0.8), V((los() - 0.5) * 0.4, 1.3 + los() * 0.9, (los() - 0.5) * 0.4), 0.75 + los() * 0.45, 0.26 + los() * 0.12, 0.42 + los() * 0.3, 0.80, { op: 0.6, g: -1.6, a: 0.8 }); if (los() < 0.15) this.iskra(p, V((los() - 0.5) * 1.5, 2 + los() * 2, (los() - 0.5) * 1.5), 0.6 + los() * 0.6, 0.008, p.y - 0.9); this.sw.push({ p: V(p.x, p.y + 0.7, p.z), s: 0.10 + los() * 0.06, t: 0, T: 0.3, og: true }); }
  }
  // światło ognia na otoczeniu: najsilniejsze w tej chwili źródło (wspólne uniformy uBl, uBlK)
  swiec(dt) { let n = null, ns = 0.012; for (let i = this.sw.length - 1; i >= 0; i--) { const s = this.sw[i]; s.t += dt; if (s.t > s.T) { this.sw.splice(i, 1); continue; } const u = s.t / s.T, w = s.og ? s.s * (1 - u * 0.5) : s.s * (0.75 * Math.exp(-s.t * 13) + 0.25 * (1 - u) ** 2 * (0.85 + 0.15 * Math.sin(s.t * 61))); s.w = w; const d = this.oko.distanceTo(s.p), k = w / (1 + d * 0.02); if (k > ns) { ns = k; n = s; } } const B = U.uBl.value; if (!n) { B.w = Math.max(0, B.w - dt * 1.5 * (B.w + 0.02)); if (B.w < 0.002) B.w = 0; return; } B.set(n.p.x, n.p.y, n.p.z, n.og ? B.w + (n.w - B.w) * Math.min(1, dt * 14) : n.w); }
  krok(dt) {
    this.swiec(dt); const { iA, iB, iC, iD } = this.A, oko = this.oko; let n = 0; for (let i = this.L.length - 1; i >= 0; i--) { const o = this.L[i]; o.t += dt; if (o.t > o.T + (o.od || 0)) this.L.splice(i, 1); }
    const W = this.W ||= []; W.length = 0; for (let i = 0, l = this.L.length; i < l; i++) { const o = this.L[i];
      if (o.isk) { o.v.y -= 9.8 * dt; o.v.multiplyScalar(Math.exp(-(o.dymi ? 0.35 : 0.9) * dt)); o.p.addScaledVector(o.v, dt); if (o.p.y < o.y0 + 0.03 && o.v.y < 0) { o.p.y = o.y0 + 0.03; o.v.y *= -0.35; o.v.x *= 0.55; o.v.z *= 0.55; } if (o.dymi && o.t > 0.1 && (o.dT -= dt * o.v.length()) <= 0 && this.L.length < N - 40) { o.dT = o.dymi; this.dym(o.p, V(0, 0.2, 0), 0.7 + los() * 0.6, 0.11, 0.36 + los() * 0.14, [0.20, 0.19, 0.185], 0.30, { g: -0.2, op: 1.5 }).zar = Math.max(0, 1 - o.t * 1.4) * 0.8; } }
      else if (o.typ !== SMUGA && o.t > (o.od || 0)) { const f = Math.exp(-o.op * dt); o.v.x *= f; o.v.z *= f; o.v.y = o.v.y * f - o.g * dt; o.p.addScaledVector(o.v, dt); }
      o.dk = o.typ >= KRAG ? 1e9 - o.typ : o.p.distanceToSquared(oko); W.push(o); }
    W.sort((a, b) => b.dk - a.dk);
    for (const o of W) {
      if (n >= N) break; const t = o.t - (o.od || 0); if (t < 0) continue; const u = t / o.T, q = n * 4;
      if (o.typ === SMUGA) { if (o.poc) { iA.array.set([o.p.x, o.p.y, o.p.z, o.s0], q); iB.array.set([o.b.x, o.b.y, o.b.z, 2], q); iC.array.set([...o.kol, 0], q); n++; continue; } if (o.isk) { const w = Math.min(1, (1 - u) * 2.2), l = 0.022; iA.array.set([o.p.x - o.v.x * l, o.p.y - o.v.y * l, o.p.z - o.v.z * l, o.s0], q); iB.array.set([o.p.x, o.p.y, o.p.z, 2], q); iC.array.set([o.kol[0] * w, o.kol[1] * w * (1 - u * 0.6), o.kol[2] * w * (1 - u), 0], q); n++; continue; } const c = Math.min(o.l, t * o.vv + o.dl * 0.3), d = Math.max(0, t * o.vv - o.dl * 0.7), k = o.k; iA.array.set([o.p.x + k.x * d, o.p.y + k.y * d, o.p.z + k.z * d, o.s0], q); iB.array.set([o.p.x + k.x * c, o.p.y + k.y * c, o.p.z + k.z * c, 2], q); iC.array.set([...o.kol, 0], q); n++; continue; }
      const T = o.typ, s = o.s0 + (o.s1 - o.s0) * (T === OGIEN ? 1 - (1 - u) ** 3.2 : T === DYM || T === KRAG ? 1 - (1 - u) ** 2 : T === PLAMA ? Math.min(1, u * 40) : u), w = T === DYM ? Math.min(1, u * 9) * (1 - u) ** 1.2 : T === OGIEN ? Math.min(1, t * 40) * Math.min(1, (1 - u) * 1.7) : T >= PLAMA ? Math.min(1, (1 - u) * 5) : T === KRAG ? (1 - u) ** 1.2 : (1 - u) ** 1.5;
      const zar = T === OGIEN ? Math.max(0, 1 - u / Math.max(o.zar, 0.01)) ** 0.75 * 1.08 : T === PLAMA ? Math.max(0, o.zar - t * 0.13) : T === DYM ? o.zar * (1 - u) ** 2 : 0;
      iA.array.set([o.p.x, o.p.y, o.p.z, s], q); if (T === SLAD) iB.array.set([o.n.x, o.n.y, o.n.z, T], q); else iB.array.set([o.k0 + o.wk * t, 0, 0, T], q); iD.array.set([o.zi, u, o.y0, zar], q); if (T === BLASK) iC.array.set([o.kol[0] * w, o.kol[1] * w, o.kol[2] * w, 0], q); else iC.array.set([...o.kol, o.a * w], q); n++;
    }
    this.m.geometry.instanceCount = n; this.m.visible = n > 0; if (n) for (const k in this.A) { const a = this.A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}

// Dźwięki liczone w przeglądarce: strzał = szum przez filtr + niski łomot + trzask (z repozytorium vr-brainstorm, src/trench/audio.js), ciosy, przeładowanie, wybuch.
export class Dzwieki {
  constructor() { this.B = null; this.ost = {}; }
  przygotuj(c) {
    if (this.F || !c) return; const sr = c.sampleRate, b = (T, f) => { const q = c.createBuffer(1, Math.ceil(sr * T), sr), d = q.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) { d[i] = f(i / sr); m = Math.max(m, Math.abs(d[i])); } const n = Math.min(400, d.length); for (let i = 0; i < d.length; i++) d[i] = d[i] / (m || 1) * Math.min(1, (d.length - i) / n); return q; }, lp = (cz) => { let y = 0; const a = 1 - Math.exp(-6.283 * cz / sr); return () => (y += a * (Math.random() * 2 - 1 - y)); }, S = Math.sin, P = 6.28319;
    const strzal = (T, cz, lom, zan, tr) => { const n = lp(cz), n2 = lp(cz * 0.25); return b(T, (t) => Math.tanh((n() * 2.6 * Math.exp(-t * zan) + n2() * 2.2 * Math.exp(-t * zan * 0.45) + S(P * lom * t * (1 - t * 0.5)) * 1.1 * Math.exp(-t * zan * 1.1) + (t < 0.0025 ? (Math.random() * 2 - 1) * 2 * tr : 0)) * 1.7)); };
    this.F = { pistolet: () => strzal(0.5, 3600, 130, 13, 0.8), pm: () => strzal(0.36, 4300, 150, 17, 0.9), karabin: () => strzal(0.62, 4200, 95, 10, 1), dzialko: () => strzal(0.7, 2600, 66, 8, 0.9), wybuch: () => strzal(2.8, 900, 40, 1.9, 0.6),
      klik: () => b(0.05, (t) => (t < 0.004 ? Math.random() * 2 - 1 : 0) + S(P * 2400 * t) * Math.exp(-t * 300) * 0.6), magout: () => b(0.2, (t) => (t < 0.005 ? (Math.random() * 2 - 1) * 0.8 : 0) + S(P * 900 * t) * Math.exp(-t * 60) * 0.4 + (t > 0.06 ? S(P * 1800 * (t - 0.06)) * Math.exp(-(t - 0.06) * 120) * 0.3 : 0)), magin: () => b(0.24, (t) => { const k = (u) => (u > 0 && u < 0.006 ? Math.random() * 2 - 1 : 0) + (u > 0 ? S(P * 1400 * u) * Math.exp(-u * 160) * 0.5 : 0); return k(t) * 0.8 + k(t - 0.11); }),
      blacha: () => b(0.32, (t) => (S(P * 1250 * t) * 0.5 + S(P * 1870 * t) * 0.35 + (Math.random() - 0.5) * 0.7 * Math.exp(-t * 60)) * Math.exp(-t * 14)), kurz: () => (() => { const n = lp(1800); return b(0.28, (t) => n() * Math.exp(-t * 18)); })(), trafiony: () => (() => { const n = lp(900); return b(0.26, (t) => n() * 2.2 * Math.exp(-t * 26) + S(P * 110 * t) * Math.exp(-t * 30) * 0.5); })(),
      rakieta: () => (() => { const n = lp(2600), m = lp(420); return b(1.5, (t) => (n() * 1.5 * Math.exp(-t * 3.4) + m() * 3.0 * Math.exp(-t * 2.2)) * Math.min(1, t * 60) + (t < 0.09 ? (Math.random() * 2 - 1) * 1.6 * Math.exp(-t * 40) : 0)); })(),
      cios: () => (() => { const n = lp(2200); return b(0.24, (t) => n() * 2.6 * Math.exp(-t * 34) + S(P * (150 - t * 420) * t) * Math.exp(-t * 20) * 0.9); })(), blok: () => (() => { const n = lp(1500); return b(0.16, (t) => n() * 2 * Math.exp(-t * 42) + S(P * 210 * t) * Math.exp(-t * 36) * 0.4); })(), rykoszet: () => b(0.42, (t) => (S(P * (2900 - 4200 * t) * t) * 0.6 + S(P * (4300 - 6100 * t) * t) * 0.25 + (Math.random() - 0.5) * 0.5 * Math.exp(-t * 90)) * Math.exp(-t * 9)), szyba: () => b(0.45, (t) => ((Math.random() - 0.5) * Math.exp(-t * 30) + S(P * 3300 * t) * 0.3 * Math.exp(-t * 16) + S(P * 5100 * t) * 0.25 * Math.exp(-t * 11) + (Math.random() < 0.02 ? (Math.random() - 0.5) * 1.6 : 0) * Math.exp(-t * 7)) * 0.9), luska: () => b(0.16, (t) => (S(P * 5200 * t) * 0.5 + S(P * 7900 * t) * 0.35) * Math.exp(-t * 46)), swist: () => (() => { const n = lp(1700), m = lp(500); return b(0.24, (t) => (n() - m()) * Math.sin(Math.PI * Math.min(1, t / 0.24)) ** 2); })(), upadek: () => (() => { const n = lp(500); return b(0.4, (t) => n() * 2.4 * Math.exp(-t * 12) + S(P * (84 - t * 90) * t) * Math.exp(-t * 11)); })(), znak: () => b(0.09, (t) => (S(P * 3100 * t) * 0.5 + S(P * 4650 * t) * 0.3) * Math.exp(-t * 70)) }; this.B = {};
  }
  // jeden bufor; liczenie wszystkich naraz zatrzymywało obraz przy pierwszym strzale, dlatego krokB() robi po jednym na klatkę
  daj(c, co) { this.przygotuj(c); return this.B[co] ||= this.F[co]?.(); }
  krokB(c) { if (!c || this.gotowe) return; this.przygotuj(c); const k = Object.keys(this.F).find((q) => !this.B[q]); if (k) this.daj(c, k); else this.gotowe = true; }
  // dal: metry od słuchającego, bok: −1…1 lewo–prawo
  graj(c, co, gl = 1, ton = 1, dal = 0, bok = 0) {
    if (!c || c.state !== 'running') return; this.daj(c, co); const t = c.currentTime, g0 = gl / (1 + dal * 0.055); if (g0 < 0.012 || t - (this.ost[co] ?? -1) < 0.03) return; this.ost[co] = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.B[co]; s.playbackRate.value = ton; g.gain.value = g0; let k = s; if (dal > 25) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, 9000 / (1 + dal * 0.05)); k.connect(f); k = f; } k.connect(g); k = g; if (bok && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, bok)); k.connect(p); k = p; } k.connect(c.destination); s.start(t + Math.min(0.5, dal / 340));
  }
}
