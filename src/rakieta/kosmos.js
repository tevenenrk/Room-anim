import * as THREE from 'three';
import { mars } from './mars.js';
import { J } from '../jezyk.js';
import { v3, LY, AU, R_KSIEZYCA, D_KSIEZYCA, PLANETY, BOK_SLONCA, WSZECHSWIAT, naOrbicie, T } from './lot.js';
// Podróż od Ziemi po granicę obserwowalnego Wszechświata, widziana z pokoju lecącego tyłem.
// Wszystkie położenia względem środka Ziemi, w osiach układu „layer”.
//
// Gwiazdy i sieć kosmiczna są zbudowane tak samo: kilka „pięter”, każde kilka razy większe od poprzedniego. Piętro to sześcian punktów
// powtarzany wokół kamery bez końca, więc nigdy nie widać jego brzegu ani „kuli” z gwiazd, a ekran jest zawsze równo wypełniony.
// Oddalając się, przechodzimy z piętra na piętro: drobniejsze łagodnie gaśnie, a większe już tam jest i powoli się rozjaśnia.
const K = './assets/ziemia/', ss = THREE.MathUtils.smoothstep, los = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), clamp = THREE.MathUtils.clamp;
const wLog = (a, b, x) => ss(Math.log10(Math.max(x, 1e-12)), Math.log10(a), Math.log10(b)), okno = (x, a, b, c, d) => wLog(a, b, x) * (1 - wLog(c, d, x));
const LOGV = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOGF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
const KAT_MARSA = -0.62; const _obr = new THREE.Quaternion(), OSY = new THREE.Vector3(0, 1, 0), MLY = 1e6 * LY;
const KROPKA = 'varying vec3 c; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c * smoothstep(0.5, 0.06, d), 1.0); }';
// ---------- wspólne dla wszystkich galaktyk: dysk o prawdziwej grubości, zgrubienie w środku i pas pyłu ----------
// Promień idzie przez dysk krótkimi krokami; z góry wychodzi dokładnie obraz z tekstury, z boku widać jego grubość.
const GALAKTYKA = /* glsl */`
float ziarno(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// rozmycie tekstury liczone z rozstawu promieni, a nie zostawione karcie: na brzegu dysku karta zgadywała i rysowała wokół galaktyk cienki krąg
vec3 ramiona(vec2 p, vec2 gx, vec2 gy) { vec2 u = p + 0.5; if (min(u.x, u.y) < 0.0 || max(u.x, u.y) > 1.0) return vec3(0.0); return ATLAS(u); }
// o – oko, d – kierunek (układ galaktyki, średnica = 1), h – skala grubości dysku, zg – (promień zgrubienia, spłaszczenie, siła)
vec3 galaktyka(vec3 o, vec3 d, float h, vec3 zg, float pyl) {
  vec2 ddx = dFdx(d).xz, ddy = dFdy(d).xz; float dy = abs(d.y) < 1e-4 ? 1e-4 : d.y, g = 2.6 * h, a = (g - o.y) / dy, b = (-g - o.y) / dy, t0 = max(min(a, b), 0.0), t1 = max(a, b);
  vec2 oz = o.xz, dz = d.xz; float A = max(dot(dz, dz), 1e-6), B = dot(oz, dz), D = B * B - A * (dot(oz, oz) - 0.235); vec3 s = vec3(0.0);
  float tm = -o.y / dy, tau = 0.0; vec2 pt = oz + dz * tm, gpx = dFdx(pt), gpy = dFdy(pt); if (tm > 0.0 && pyl > 0.0) { vec2 q = oz + dz * tm; float r = length(q); tau = pyl * smoothstep(0.46, 0.30, r) * smoothstep(0.02, 0.10, r) * min(1.0 / abs(dy), 9.0); } float cien = exp(-tau);
  if (D > 0.0) { D = sqrt(D); t0 = max(t0, (-B - D) / A); t1 = min(t1, (-B + D) / A);
    if (t1 > t0) {
      // patrząc na dysk nie całkiem z boku, ramiona bierzemy z miejsca, w którym promień przebija jego płaszczyznę: są wtedy ostre, bez smug
      float os = tm > 0.0 ? smoothstep(0.02, 0.16, abs(dy)) * smoothstep(0.8 * h, 3.0 * h, abs(o.y)) : 0.0;
      if (os < 0.995) { float k = (t1 - t0) / float(KROKI), t = t0 + k * ziarno(gl_FragCoord.xy); for (int i = 0; i < KROKI; i++) { vec3 p = o + d * t; s += ramiona(p.xz, ddx * t, ddy * t) * exp(-abs(p.y) / h) * (t > tm ? cien : 1.0); t += k; } s *= k / (2.0 * h) * 1.08; }
      if (os > 0.0 && dot(pt, pt) < 0.235) s = mix(s, OSTRE(pt, gpx, gpy) * 0.54 * (1.0 + cien) / max(abs(dy), 0.05), os); else s *= 1.0 - os; s = s / (1.0 + 0.45 * s); } }
  // zgrubienie: kula gwiazd spłaszczona wzdłuż osi; całka gęstości wzdłuż promienia ma prosty wzór
  vec3 e = vec3(1.0, 1.0 / zg.y, 1.0) / zg.x, O = o * e, V = d * e; float v2 = dot(V, V), tc = -dot(O, V) / v2; if (tc > 0.0) { float q = dot(O, O) - tc * tc * v2; s += vec3(1.0, 0.80, 0.52) * zg.z * (exp(-q) * 0.55 + exp(-q * 9.0) * 0.9) * (tc > tm ? cien : 1.0); }
  return s;
}`;

// powtarzalny szum 512 × 512: R – obłoki, G – włókna; mapa pomniejszeń sama wygładza go z daleka
function szumKosmosu() {
  const N = 512, r = los(90210), T = new Float32Array(N * N), W = new Float32Array(N * N), d = new Uint8Array(N * N * 4), okt = (m) => { const G = new Float32Array(m * m).map(() => r()); return (x, y) => { const u = (x * m) / N, v = (y * m) / N, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), I = (i + 1) % m, J2 = (j + 1) % m; return (G[j * m + i] * (1 - p) + G[j * m + I] * p) * (1 - q) + (G[J2 * m + i] * (1 - p) + G[J2 * m + I] * p) * q; }; };
  let a = 1; for (const m of [4, 8, 16, 32, 64, 128]) { const f = okt(m), g = okt(m); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { T[y * N + x] += (f(x, y) - 0.5) * a; W[y * N + x] += (1 - Math.abs(g(x, y) * 2 - 1)) ** 2 * a; } a *= 0.62; }
  for (let i = 0; i < N * N; i++) { d[i * 4] = clamp(0.5 + T[i] * 0.75, 0, 1) * 255; d[i * 4 + 1] = clamp(W[i] / 1.55, 0, 1) * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

export class Kosmos {
  // U, prawo, gora: kierunki przy mijaniu Księżyca i planet; lot – tor lotu (kierunek na końcu jest już inny)
  constructor(scene, lot, slon, miasto = null) {
    this.pkt = { value: 1 }; this.slon = slon; this.g = new THREE.Group(); scene.add(this.g); const L = new THREE.TextureLoader(), tx = (f, kol = true) => { const t = L.load(K + f); if (kol) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }; const r = los(4711); this.tx = tx;
    const osie = (t) => { lot.krok(t); return { U: lot.U.clone(), prawo: v3(0, 0, 1).applyQuaternion(lot.Q), gora: v3(0, 1, 0).applyQuaternion(lot.Q) }; }, bl = osie(T.ksiezyc), dal = osie(T.koniec); this.dal = dal;
    this.szum = szumKosmosu(); this.niebo(r, dal); this.uklad(bl); this.gwiazdy(r, dal); this.galaktyki(r, dal); this.siec(r, dal); this.brzegi(dal);
    this.gr = { ksiezyc: this.podpis(J('Księżyc', 'Moon')), droga: this.podpis(J('Droga Mleczna', 'Milky Way')), tu: this.podpis(J('Tu jesteśmy: Słońce i Ziemia', 'We are here: the Sun and Earth')), andromeda: this.podpis(J('Galaktyka Andromedy', 'Andromeda Galaxy')), skala: this.podpis(J('Planety w prawdziwej skali są z daleka tylko kropkami', 'At true scale the planets are only dots from here')), miejsce: this.podpis(miasto?.[0] || 'Kołobrzeg', 700), miejsce2: this.podpis(miasto?.[1] || J('Polska, wybrzeże Bałtyku', 'Poland, Baltic Sea coast')), granica: this.podpis(J('Granica obserwowalnego Wszechświata', 'Edge of the observable Universe')), granica2: this.podpis(J('Dalej światło nie zdążyło jeszcze do nas dotrzeć', 'Light from beyond has not reached us yet')) };
  }
  dod(o, rodz = this.g) { o.frustumCulled = false; rodz.add(o); return o; }

  // ---------- niebo widziane z okolic Słońca: gwiazdy i pas Drogi Mlecznej ----------
  niebo(r, { U, prawo, gora }) {
    const sk = this.tlo = new THREE.Group(); this.g.add(sk); const n = 9000, P = [], C = [], c = new THREE.Color(), ng = this.ng = U.clone().multiplyScalar(Math.sin(0.68)).addScaledVector(gora.clone().multiplyScalar(0.8).addScaledVector(prawo, -0.6).normalize(), Math.cos(0.68)).normalize(), doC = this.doC = U.clone().negate().addScaledVector(ng, U.dot(ng)).normalize();
    for (let i = 0; i < n; i++) { const w = i % 3 === 0, z = w ? (r() + r() + r() - 1.5) * 0.24 : r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z), p = v3().addScaledVector(doC, q * Math.cos(a)).addScaledVector(ng, z).addScaledVector(v3().crossVectors(doC, ng), q * Math.sin(a)); P.push(p.x, p.y, p.z); c.setHSL(r() < 0.6 ? 0.6 : 0.09, 0.5 * r(), 0.8); const j = (w ? 0.2 : 0.25) + 1.1 * r() ** 7; C.push(c.r * j, c.g * j, c.b * j); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const u = { al: { value: 1 }, ps: this.pkt };
    this.mGw = this.dod(new THREE.Points(ge, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: LOGV + 'attribute vec3 color; varying vec3 c; uniform float ps, al; void main(){ c = color * al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 2.0 * ps * (0.75 + 0.6 * dot(color, vec3(0.33)));\n#include <logdepthbuf_vertex>\n}', fragmentShader: LOGF + KROPKA.replace('float d =', '\n#include <logdepthbuf_fragment>\n float d =') })), sk);
    const mapa = { value: this.tx('cosmos/pas_drogi_mlecznej.webp') }, uP = this.uPas = { m: mapa, sz: { value: this.szum }, al: { value: 1 }, ps: this.pkt };
    // pas: zdjęcie nieba daje kształt i kolor, a drobne obłoki, włókna pyłu i ziarno dochodzą z szumu, więc nic nie jest rozmyte
    this.mPas = new THREE.ShaderMaterial({ uniforms: uP, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, vertexShader: LOGV + 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + `varying vec2 v; uniform sampler2D m, sz; uniform float al;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 q = vec2(v.x, v.y * 0.1778); float sr = (v.y - 0.49) * 1.117, bl = exp(-sr * sr * 22.0), bw = exp(-sr * sr * 160.0); vec2 zn = vec2(texture2D(sz, q * 7.0).r, texture2D(sz, q * 7.0 + 0.37).r) - 0.5;
        vec3 c = texture2D(m, v + zn * vec2(0.006, 0.030)).rgb; float a = texture2D(sz, q * 11.0 + zn * 0.05).r, b = texture2D(sz, q * 34.0 + 0.2).r, e = texture2D(sz, q * 103.0 + 0.6).r, w = texture2D(sz, q * 19.0 + zn * 0.09).g, w2 = texture2D(sz, q * 53.0 + 0.4).g;
        float o = 0.40 * a + 0.34 * b + 0.26 * e; c *= mix(1.0, max(0.0, 1.0 + (o - 0.5) * 4.6), 0.35 + 0.65 * bl);
        float pyl = (smoothstep(0.50, 0.86, w) * 1.5 + smoothstep(0.55, 0.9, w2) * 0.8) * (0.25 * bl + bw); c *= exp(-pyl * vec3(0.75, 1.0, 1.35)); c *= 1.0 + 0.9 * bw;
        c = pow(max(c, 0.0), vec3(1.12)) * al; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 300.0 * step(0.002, c.g); gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
    // słabe gwiazdy pasa: tam gęściej, gdzie pas jest jaśniejszy
    { const n2 = 52000, A = new Float32Array(n2 * 4); for (let i = 0; i < n2; i++) { const l = i % 4 ? clamp(0.49 + (r() + r() + r() + r() - 2) * 0.24, 0, 1) : r(); A.set([r(), l, r(), r()], i * 4); } const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n2 * 3), 3)); gp.setAttribute('a', new THREE.BufferAttribute(A, 4));
      this.pyl = this.dod(new THREE.Points(gp, new THREE.ShaderMaterial({ uniforms: uP, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: LOGV + `attribute vec4 a; varying vec3 c; uniform sampler2D m, sz; uniform float al, ps;
        void main(){ float f = a.x * 6.2831853, h = 1.0123 + (1.0 - a.y) * 1.117; vec3 p = vec3(-cos(f) * sin(h), cos(h), sin(f) * sin(h)), k = textureLod(m, a.xy, 1.0).rgb; float j = dot(k, vec3(0.35, 0.4, 0.25)), g = textureLod(sz, vec2(a.x, a.y * 0.1778) * 11.0, 1.0).r, jest = step(a.z, clamp(j * 5.0 * smoothstep(0.30, 0.70, g), 0.03, 1.0)), s = (0.16 + 0.34 * a.w * a.w + 0.9 * pow(a.w, 24.0)) * al * 2.0; c = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.84, 0.66), fract(a.w * 37.0)) * s;
          gl_PointSize = jest < 0.5 || s < 0.01 ? 0.0 : ps * (1.25 + 0.9 * pow(a.w, 12.0)); gl_Position = jest < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(p, 1.0);\n#include <logdepthbuf_vertex>\n}`, fragmentShader: LOGF + KROPKA.replace('float d =', '\n#include <logdepthbuf_fragment>\n float d =') })), sk); }
    const pas = this.dod(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 24, 0, Math.PI * 2, 1.0123, 1.117), this.mPas), sk), x = doC.clone(), z = v3().crossVectors(x, ng); this.qMg = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, ng, z)); pas.quaternion.copy(this.qMg); this.pyl.quaternion.copy(this.qMg);
  }

  // ---------- Słońce, Księżyc, planety: prawdziwe rozmiary i odległości ----------
  uklad({ U, prawo, gora }) {
    const blask = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.12, 'rgba(255,248,225,0.75)'); q.addColorStop(0.4, 'rgba(255,225,170,0.16)'); q.addColorStop(1, 'rgba(255,210,150,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), dod = (o) => this.dod(o);
    this.slonce = dod(new THREE.Sprite(new THREE.SpriteMaterial({ map: blask, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))); this.tarcza = dod(new THREE.Mesh(new THREE.SphereGeometry(6.957e8, 48, 32), new THREE.MeshBasicMaterial({ map: this.tx('niebo/2k_sun.jpg'), color: new THREE.Color(1.6, 1.5, 1.3) })));
    this.sl = new THREE.DirectionalLight(0xffffff, 3.4); this.g.add(this.sl, this.sl.target);      // z tej strony patrzylibyśmy na nocną stronę planet, dlatego światło pada umownie z boku
    const kula = (f) => dod(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshLambertMaterial({ map: this.tx('niebo/' + f) }))), rzezba = (o, moc) => { o.material.bumpMap = o.material.map; o.material.bumpScale = moc; };
    this.ksiezyc = { o: kula('2k_moon.jpg'), p: U.clone().multiplyScalar(D_KSIEZYCA).addScaledVector(prawo, 6.6e6).addScaledVector(gora, -0.2e6), r: R_KSIEZYCA }; this.ksiezyc.o.material.emissive.set(0x05060a); rzezba(this.ksiezyc.o, 1.6);
    // płaszczyzna orbit zawiera drogę rakiety; Słońce mijamy z lewej
    const N = gora.clone(), dS = U.clone().multiplyScalar(Math.cos(BOK_SLONCA)).addScaledVector(prawo, -Math.sin(BOK_SLONCA)).normalize(); this.S = dS.clone().multiplyScalar(AU); const e1 = dS.clone().negate(), e2 = v3().crossVectors(N, e1); this.e1 = e1; this.e2 = e2; this.plan = [];
    const krop = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,0.95)'); q.addColorStop(0.6, 'rgba(255,255,255,0.25)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    for (const [n, f, a, rr, gdzie, kol] of PLANETY) {
      const P = []; for (let i = 0; i <= 360; i++) { const w = (i / 360) * Math.PI * 2; P.push(e1.clone().multiplyScalar(Math.cos(w)).addScaledVector(e2, Math.sin(w))); } const lin = dod(new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: kol, transparent: true, opacity: 0, depthWrite: false })));
      let p; if (gdzie.t) p = U.clone().multiplyScalar(naOrbicie(a)).addScaledVector(prawo, gdzie.bok * rr).sub(this.S).normalize().multiplyScalar(a * AU).add(this.S); else p = this.S.clone().addScaledVector(e1, Math.cos(gdzie) * a * AU).addScaledVector(e2, Math.sin(gdzie) * a * AU);
      const o = f === 'mars' ? dod(mars(this.tx('niebo/mars_mapa.webp'), this.tx('niebo/mars_rzezba.webp', false))) : f ? kula(`2k_${f}.jpg`) : dod(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x5c9dff }))); if (f) o.material.emissive.set(0x0c0c0e); if (f === 'mercury') rzezba(o, 0.5);
      if (f === 'mars') { const os = new THREE.Quaternion().setFromUnitVectors(OSY, N.clone().multiplyScalar(0.906).addScaledVector(prawo, 0.42).normalize()); o.userData.os = os.multiply(new THREE.Quaternion().setFromAxisAngle(OSY, KAT_MARSA)); }      // oś pochylona o 25°, przelatujemy nad Doliną Marinera i wulkanami Tharsis
      if (f === 'saturn') { const g = new THREE.RingGeometry(1.24, 2.27, 160, 1), u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (Math.hypot(q.getX(i), q.getY(i)) - 1.24) / 1.03, 0.5); const ob = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.pierscienie(), side: THREE.DoubleSide, transparent: true, depthWrite: false })); ob.rotation.x = Math.PI / 2; o.add(ob); o.userData.os = new THREE.Quaternion().setFromUnitVectors(OSY, N.clone().multiplyScalar(0.89).addScaledVector(U, 0.36).addScaledVector(prawo, 0.28).normalize()); }
      const kr = dod(new THREE.Sprite(new THREE.SpriteMaterial({ map: krop, color: kol, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }))); kr.renderOrder = 6;
      const w = p.clone().sub(this.S), kat0 = Math.atan2(w.dot(e2), w.dot(e1)); this.plan.push({ n, f, o, lin, kr, a: a * AU, p, p0: p.clone(), kat0, obieg: a ** 1.5, r: rr, e: this.podpis(n) });
    }
  }
  // pierścienie Saturna: gęstości C, B, przerwa Cassiniego, A z przerwą Enckego
  pierscienie() { const c = document.createElement('canvas'); c.width = 512; c.height = 4; const g = c.getContext('2d'), r = los(77); let s = 0; for (let i = 0; i < 512; i++) { const x = 1.24 + (i / 511) * 1.03; s = s * 0.7 + (r() - 0.5) * 0.3; let a = x < 1.53 ? 0.22 + 0.3 * (x - 1.24) : x < 1.95 ? 0.88 : x < 2.025 ? 0.05 : x < 2.21 || x > 2.222 ? 0.62 : 0.05; a = clamp(a * (1 + s * 0.8), 0, 1) * ss(i, 0, 5) * (1 - ss(i, 505, 511)); const j = x < 1.53 ? 0.6 : x < 1.95 ? 0.95 : 0.82; g.fillStyle = `rgba(${(226 * j) | 0},${(205 * j) | 0},${(168 * j) | 0},${a})`; g.fillRect(i, 0, 1, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  // ---------- gwiazdy Drogi Mlecznej: piętra po 5× większe ----------
  gwiazdy(r) {
    const n = 26000, a = new Float32Array(n * 4), b = new Float32Array(n * 3), c = new THREE.Color(); for (let i = 0; i < n; i++) { a.set([r(), r(), r(), 0.26 + 1.6 * r() ** 10 + 0.55 * r() ** 3], i * 4); c.setHSL([0.6, 0.58, 0.12, 0.08, 0.03][(r() * 5) | 0], 0.25 + 0.5 * r(), 0.8); b.set([c.r, c.g, c.b], i * 3); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); ge.setAttribute('a', new THREE.BufferAttribute(a, 4)); ge.setAttribute('b', new THREE.BufferAttribute(b, 3));
    this.gal = { value: this.tx('cosmos/droga_mleczna.webp') }; this.pietra = [6, 30, 150, 750, 3400, 15000, 64000].map((L) => {
      const u = { L: { value: L }, C: { value: v3() }, cam: { value: v3() }, al: { value: 0 }, ps: this.pkt, m: this.gal, dysk: { value: L > 2000 ? 1 : 0 } };
      const o = this.dod(new THREE.Points(ge, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fragmentShader: KROPKA, vertexShader: `attribute vec4 a; attribute vec3 b; varying vec3 c; uniform float L, al, ps, dysk; uniform vec3 C, cam; uniform sampler2D m;
        void main(){ vec3 q = (fract(a.xyz - C) - 0.5) * 2.0 * L; float w = a.y * 2.0 - 1.0; if (dysk > 0.5) q.y = -sign(w) * log(max(1.0 - abs(w), 0.004)) * 330.0 - cam.y;
          vec3 g = cam + q; float d = length(q), s = a.w * al; s *= smoothstep(L, 0.72 * L, dysk > 0.5 ? length(q.xz) : d); vec3 k = b;
          // na dużych piętrach gwiazdy leżą tam, gdzie naprawdę jest dysk i jego ramiona
          if (L > 100.0) { if (dysk < 0.5) s *= exp(-max(abs(g.y) - 200.0, 0.0) / 420.0); vec3 t = textureLod(m, g.xz / 1.2e5 + 0.5, dysk > 0.5 ? 3.0 : 5.0).rgb; float j = dot(t, vec3(0.4, 0.4, 0.3)); s *= mix(1.0, smoothstep(0.012, 0.05, j) * clamp(0.45 + j * 2.6, 0.0, 1.7), smoothstep(100.0, 3000.0, L)); }
          float bl = dysk > 0.5 ? clamp(0.5 * L / d, 0.55, 1.5) : clamp(0.36 * L / max(d, 0.02 * L), 0.0, 3.2), px = 1.25 + 1.5 * sqrt(s * bl); c = k * min(s * (0.35 + 0.8 * bl), 1.25); gl_PointSize = s < 0.01 ? 0.0 : px * ps; gl_Position = s < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(q, 1.0); }` })));
      return { L, o, u };
    });
    // cała galaktyka: dysk z grubością i 40 tysięcy gwiazd ułożonych według jej ramion
    const uG = this.uMg = { m: this.gal, sz: { value: this.szum }, al: { value: 0 }, oko: { value: v3() } }; this.dysk = this.dod(new THREE.Mesh(new THREE.BoxGeometry(1, 0.17, 1), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, defines: { KROKI: 10 }, uniforms: uG, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform sampler2D m, sz; uniform float al; uniform vec3 oko; varying vec3 p;
      // z bliska obraz galaktyki dostaje drobniejsze obłoki i włókna pyłu; z daleka same się uśredniają
      vec3 drobne(vec2 u, vec2 gx, vec2 gy) { vec2 z = textureGrad(sz, u * 13.0, gx * 13.0, gy * 13.0).rg - vec2(0.5, 0.35); u += z * 0.006; vec3 c = pow(textureGrad(m, u, gx, gy).rgb, vec3(1.06)); float a = textureGrad(sz, u * 9.0, gx * 9.0, gy * 9.0).r, b = textureGrad(sz, u * 37.0 + 0.3, gx * 37.0, gy * 37.0).r, e = textureGrad(sz, u * 143.0 + 0.7, gx * 143.0, gy * 143.0).r, w = textureGrad(sz, u * 21.0 + 0.1, gx * 21.0, gy * 21.0).g; float o = 0.24 * a + 0.38 * b + 0.38 * e - 0.5; return c * max(0.15, 1.0 + 3.1 * o) * mix(vec3(1.0), vec3(0.50, 0.36, 0.26), smoothstep(0.52, 0.90, w)) * 1.12; }` + GALAKTYKA.replace('ATLAS(u)', 'pow(textureGrad(m, u, gx, gy).rgb, vec3(1.06))').replace('OSTRE(pt', 'drobne(pt + 0.5') + 'void main(){ vec3 c = galaktyka(oko, normalize(p - oko), 0.0046, vec3(0.050, 0.62, 0.85), 0.16); c *= al; gl_FragColor = vec4(c / (1.0 + 0.35 * max(c.r, max(c.g, c.b))), 1.0);\n#include <colorspace_fragment>\n}' })));
  }

  // ---------- galaktyki: każda ma prawdziwą grubość ----------
  galaktyki(r, { U, prawo, gora }) {
    this.pAndr = U.clone().multiplyScalar(-0.35).addScaledVector(prawo, 2.1).addScaledVector(gora, 1.32); this.wezly(r); const n = 3600, P = new Float32Array(n * 3), Q = new Float32Array(n * 4), S = new Float32Array(n * 4), q = new THREE.Quaternion(), e = new THREE.Euler(), W = this.W, ga = () => (r() + r() + r() - 1.5) / 1.5;
    for (let i = 0; i < n; i++) {
      let p, s, id = (r() * 16) | 0, przy = i > 1 && i < 26; q.setFromEuler(e.set(r() * 6.28, r() * 6.28, r() * 6.28));
      if (i === 0) { p = this.pAndr.clone(); s = 0.27; id = 2; q.setFromUnitVectors(OSY, U.clone().addScaledVector(prawo, -1.5).addScaledVector(gora, 1.1).normalize()); } else if (i === 1) { p = U.clone().multiplyScalar(-0.4).addScaledVector(prawo, -1.75).addScaledVector(gora, -0.35); s = 0.09; id = 5; }
      else if (przy) { const k = i - 2, d = 1.5 * 1.21 ** k, b = d * (0.16 + 0.17 * r()), a = k * 2.4 + r(); p = U.clone().multiplyScalar(d).addScaledVector(prawo, Math.cos(a) * b).addScaledVector(gora, Math.sin(a) * b * 0.8 + 0.05 * d); s = d * (0.05 + 0.05 * r()); s = clamp(s, 0.09, 0.42 + d * 0.012); id = [2, 0, 1, 4, 3, 6, 7, 9][k % 8]; }      // te mijamy blisko drogi
      else if (i % 3 === 0) { const d = 4 + 42 * r() ** 0.6, z = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - z * z); p = v3(k * Math.cos(a) * d, z * d, k * Math.sin(a) * d); s = 0.12 + 0.25 * r() ** 2; }
      else { do { const w = (r() * W.n) | 0; p = v3(W.P[w * 3], W.P[w * 3 + 1], W.P[w * 3 + 2]).subScalar(0.5); for (const o of 'xyz') p[o] -= Math.round(p[o]); p.multiplyScalar(this.PS[0]).applyQuaternion(this.obrS[0]).add(v3(ga() * 2.5, ga() * 2.5, ga() * 2.5)); } while (p.length() < 3 || p.length() > this.PS[0] * 0.5); s = 0.10 + 0.22 * r() ** 2; }
      P.set([p.x, p.y, p.z], i * 3); Q.set([q.x, q.y, q.z, q.w], i * 4); const el = id === 10 || id === 11 || id === 12; S.set([s, el ? 1 : id > 12 ? 0.5 : 0, 0.7 + 0.6 * r(), id], i * 4);
    }
    const ge = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1); ge.index = b.index; ge.setAttribute('position', b.attributes.position); ge.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3)); ge.setAttribute('aQ', new THREE.InstancedBufferAttribute(Q, 4)); ge.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); ge.instanceCount = n;
    this.galU = { m: { value: this.tx('cosmos/galaktyki.webp') }, al: { value: 0 }, cam: { value: v3() } }; this.gala = this.dod(new THREE.Mesh(ge, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, defines: { KROKI: 6 }, uniforms: this.galU,
      vertexShader: `attribute vec3 aP; attribute vec4 aQ, aS; uniform vec3 cam; varying vec3 p, oko; varying vec4 s; vec3 ob(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
        void main(){ s = aS; p = position * vec3(1.0, aS.y > 0.75 ? 0.62 : 0.26, 1.0); vec3 D = cam - aP; oko = ob(vec4(-aQ.xyz, aQ.w), D) / aS.x; vec3 w = ob(aQ, p * aS.x) - D; float d = length(D); s.z *= smoothstep(${(this.PS[0] * 0.5).toFixed(1)}, ${(this.PS[0] * 0.3).toFixed(1)}, length(aP) * 0.6 + d * 0.25); gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `uniform sampler2D m; uniform float al; varying vec3 p, oko; varying vec4 s; vec3 at(vec2 u, vec2 gx, vec2 gy) { float i = floor(s.w + 0.5); return pow(textureGrad(m, (clamp(u, 0.012, 0.988) + vec2(mod(i, 4.0), 3.0 - floor(i / 4.0))) * 0.25, gx * 0.25, gy * 0.25).rgb, vec3(1.08)); }` + GALAKTYKA.replace('ATLAS(u)', 'at(u, gx, gy)').replace('OSTRE(', 'ramiona(') + `
        void main(){ vec3 d = normalize(p - oko), c; if (s.y > 0.75) { vec3 e = vec3(1.0, 1.0 / (0.55 + 0.1 * mod(s.w, 3.0)), 1.0), O = oko * e, V = d * e; float t = -dot(O, V) / dot(V, V), q = (dot(O, O) - t * t * dot(V, V)) * 4.0; c = vec3(1.0, 0.82, 0.58) * (0.75 * exp(-q * 22.0) + 0.30 * exp(-q * 5.0)) * smoothstep(1.0, 0.7, q); } else c = galaktyka(oko, d, s.y > 0.25 ? 0.022 : 0.008, s.y > 0.25 ? vec3(0.05, 0.8, 0.2) : vec3(0.05, 0.7, 0.85), s.y > 0.25 ? 0.05 : 0.2);
          c *= al * s.z; gl_FragColor = vec4(c / (1.0 + 0.55 * max(c.r, max(c.g, c.b))), 1.0);\n#include <colorspace_fragment>\n}` })));
  }

  // ---------- sieć kosmiczna: jeden powtarzalny wzór włókien w kilku wielkościach ----------
  wezly(r) {
    const N = 150, W = [], m = (x) => x - Math.round(x); for (let i = 0; i < N * 30 && W.length < N; i++) { const p = [r(), r(), r()]; if (W.every((q) => Math.hypot(m(p[0] - q[0]), m(p[1] - q[1]), m(p[2] - q[2])) > 0.115)) W.push(p); } const E = [], jest = new Set(); W.forEach((p, i) => { const s = W.map((q, j) => [Math.hypot(m(q[0] - p[0]), m(q[1] - p[1]), m(q[2] - p[2])), j]).sort((a, b) => a[0] - b[0]).slice(1, 5); s.forEach(([l, j], k) => { const kl = i < j ? i * 999 + j : j * 999 + i; if ((k < 3 || r() < 0.4) && !jest.has(kl)) { jest.add(kl); E.push([i, j, l]); } }); });
    const masa = W.map(() => 0.4 + r() ** 2), n = 56000, P = new Float32Array(n * 3), C = new Float32Array(n * 4), c = new THREE.Color(), ga = () => (r() + r() + r() - 1.5) / 1.5; let sum = 0; for (const e of E) sum += e[2]; let k = 0;
    for (const [i, j, l] of E) { const ile = Math.round((n * l) / sum), a = W[i], gr = 0.6 + 0.8 * r(), b = [0, 1, 2].map((o) => a[o] + m(W[j][o] - a[o])), wy = [ga() * 0.25 * l, ga() * 0.25 * l, ga() * 0.25 * l]; for (let q = 0; q < ile && k < n; q++, k++) { let t = r(); if (r() < 0.18) t = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2; const w = Math.abs(2 * t - 1), s = 0.0085 * gr * (0.5 + 0.55 * w ** 3) * (r() < 0.12 ? 2.6 : 1), f = Math.sin(t * Math.PI), g = 0.012 * Math.sin(t * 17 + i); for (let o = 0; o < 3; o++) { const x = a[o] + (b[o] - a[o]) * t + ga() * s + wy[o] * f + g * f * (o === 1 ? 1 : -0.7); P[k * 3 + o] = x - Math.floor(x); } const wz = w ** 6 * masa[t < 0.5 ? i : j]; { const m = Math.min(1, wz * 1.3); c.setRGB(0.40 + 0.60 * m, 0.34 + 0.40 * m, 0.95 - 0.45 * m); } const u = 0.42 + 0.8 * r() ** 4 + 0.35 * wz; C.set([c.r * u, c.g * u, c.b * u, 0.6 + 0.8 * r()], k * 4); } }
    // gęstość tego samego wzoru: drobniejsze piętro skupia się wzdłuż włókien większego
    const G = 48, d = new Float32Array(G ** 3); for (let i = 0; i < k; i++) { const x = Math.floor(P[i * 3] * G), y = Math.floor(P[i * 3 + 1] * G), z = Math.floor(P[i * 3 + 2] * G); d[(z % G) * G * G + (y % G) * G + (x % G)]++; } const roz = (a, s) => { const w = new Float32Array(a.length); for (let z = 0; z < G; z++) for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const q = [x, y, z], i = z * G * G + y * G + x; let v = a[i] * 2; for (const e of [-1, 1]) { q[s] = (([x, y, z][s] + e) + G) % G; v += a[q[2] * G * G + q[1] * G + q[0]]; } w[i] = v / 4; } return w; }; let e = d; for (let p = 0; p < 2; p++) for (let s = 0; s < 3; s++) e = roz(e, s); const sr = k / G ** 3, t = new THREE.Data3DTexture(new Uint8Array(e.length).map((_, i) => Math.min(255, (e[i] / sr) * 40)), G, G, G); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    this.W = { P, C, n: k, gest: t }; this.PS = [190, 1300, 9000, 1.0e5]; const el = new THREE.Euler(); this.obrS = this.PS.map(() => new THREE.Quaternion().setFromEuler(el.set(r() * 6, r() * 6, r() * 6)));
    // Ziemia leży na włóknie każdego piętra: wzór zaczyna się w środku jednego z nich
  }
  siec() {
    const { P, C, n, gest } = this.W, ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n * 3), 3)); ge.setAttribute('b', new THREE.BufferAttribute(C.slice(0, n * 4), 4));
    this.sieci = this.PS.map((Pp, i) => { const u = { P: { value: Pp }, C: { value: v3() }, D: { value: v3() }, R: { value: new THREE.Matrix3() }, Ps: { value: this.PS[Math.min(3, i + 1)] }, sk: { value: 0 }, al: { value: 0 }, ps: this.pkt, g: { value: gest }, S: { value: v3() }, gran: { value: i === 3 ? WSZECHSWIAT / 1e6 : 0 } };
      const o = this.dod(new THREE.Points(ge, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fragmentShader: KROPKA, vertexShader: `precision highp sampler3D; attribute vec4 b; varying vec3 c; uniform float P, Ps, sk, al, ps, gran; uniform vec3 C, D, S; uniform mat3 R; uniform sampler3D g;
        void main(){ vec3 q = (fract(position - C) - 0.5) * P; float d = length(q) / P, s = al * smoothstep(0.5, 0.34, d) * smoothstep(0.02, 0.09, d); if (gran > 0.0) s = al * smoothstep(gran, gran * 0.975, length(q - S));
          if (sk > 0.0) s *= mix(1.0, 0.45 + min(pow(textureLod(g, R * q / Ps + D, 0.0).r * 6.4 * 0.62, 1.6), 3.2), sk);
          c = b.rgb * s; gl_PointSize = s < 0.008 ? 0.0 : ps * b.w * clamp(0.5 / max(d, 0.05), 1.7, 4.0); gl_Position = s < 0.008 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(q, 1.0); }` })));
      return { P: Pp, o, u, q: this.obrS[i] }; });
  }

  // ---------- brzeg obserwowalnego Wszechświata: najdawniejsze światło (promieniowanie tła), w które uderzamy od środka ----------
  brzegi({ U }) {
    this.uB = { al: { value: 0 }, oko: { value: v3() }, ud: { value: U.clone() }, tu: { value: -1 } }; this.brzeg = this.dod(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.uB, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; uniform float al, tu; uniform vec3 oko, ud; float h(vec3 q){ return fract(sin(dot(q, vec3(12.9898, 78.233, 45.164))) * 43758.5453); } float n(vec3 q){ vec3 i = floor(q), f = fract(q); f *= f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
        void main(){ vec3 q = normalize(p); float d = length(p - oko), f = n(q * 17.0) * 0.30 + n(q * 41.0) * 0.38 + n(q * 97.0) * 0.32, k = acos(clamp(dot(q, ud), -1.0, 1.0)); vec3 c = mix(vec3(0.16, 0.24, 0.60), vec3(0.86, 0.48, 0.26), smoothstep(0.22, 0.78, f)); float s = 0.022 + 0.21 * smoothstep(2.7, 0.8, k) + 0.5 * exp(-d * 3.0);
          // fale po uderzeniu rozchodzą się po ścianie od miejsca, w które trafiliśmy
          if (tu > 0.0) { float w = 0.0; for (int i = 0; i < 4; i++) { float r = 0.62 * (tu - float(i) * 0.55); if (r > 0.0) { float e = (k - r) / (0.045 + 0.02 * r); w += exp(-e * e) * exp(-0.42 * r) * (1.0 - 0.2 * float(i)); } } vec3 g = q * 34.0; float hx = smoothstep(0.30, 0.02, abs(dot(sin(g), cos(g.yzx)))); s += w * (0.55 + 0.9 * hx); c = mix(c, vec3(0.55, 0.85, 1.0), clamp(w, 0.0, 0.85)); s += 0.35 * hx * exp(-tu * 0.5) * smoothstep(0.62 * tu, 0.62 * tu - 0.5, k); }
          gl_FragColor = vec4(c * s * al, 1.0); }` })));
  }

  podpis(t, waga = 500) { const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `${waga} 44px system-ui, sans-serif`; c.width = Math.ceil(g.measureText(t).width) + 24; c.height = 64; g.font = `${waga} 44px system-ui, sans-serif`; g.fillStyle = 'rgba(225,235,255,0.95)'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(t, 12, 46); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: x, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); s.userData.w = c.width / c.height; s.renderOrder = 50; s.frustumCulled = false; this.g.add(s); return s; }
  pokazPodpis(s, p, al, nad = 0.03, wlk = 0.034) { s.visible = al > 0.01; if (!s.visible) return; const d = p.length(), h = d * wlk; s.position.copy(p).add(v3(0, d * nad, 0)); s.scale.set(h * s.userData.w, h, 1); s.material.opacity = al; }

  krok(lot, dzien, t = 0) {
    const km = ss(t, T.sciana + 2.2, T.sciana + 3.4) * (1 - ss(t, T.start + 9, T.start + 11)), pm = v3(1, 0.50, 0.02).multiplyScalar(60); this.pokazPodpis(this.gr.miejsce, pm, km, 0, 0.13); this.pokazPodpis(this.gr.miejsce2, pm, km, -0.085, 0.05);      // podpis miejsca startu
    const { Qi, k, d, P, C } = lot, rel = P.clone().sub(C), po = (p, o = v3()) => o.copy(p).sub(rel).applyQuaternion(Qi).multiplyScalar(k), ly = d / LY, mly = ly / 1e6, noc = 1 - dzien;
    // niebo z okolic Słońca przechodzi w pojedyncze gwiazdy, a pas – w dysk galaktyki
    this.tlo.quaternion.copy(Qi); this.tlo.scale.setScalar(8e8); this.mGw.material.uniforms.al.value = noc * (1 - wLog(1.5, 60, ly)); this.uPas.al.value = 0.5 * noc * (1 - wLog(150, 2500, ly)); this.tlo.visible = noc > 0.01 && ly < 2500; this.mGw.visible = ly < 60;
    this.slonceIPlanety(po, d, ly, noc, Qi, k, t);
    // --- gwiazdy ---
    const cam = v3().copy(rel).divideScalar(LY).addScaledVector(this.doC, -26000).applyQuaternion(this.qMg.clone().invert()); cam.y += 60; const qG = _obr.copy(Qi).multiply(this.qMg).clone();
    for (const p of this.pietra) { const a = noc * okno(ly, p.L / (p.L > 5e4 ? 40 : 60), p.L / (p.L > 5e4 ? 9 : 7), p.L * (p.u.dysk.value ? 1.4 : 1), p.L * (p.L > 5e4 ? 22 : 5)) * (p.u.dysk.value ? 1.35 : 1.25); p.o.visible = a > 0.01; if (!p.o.visible) continue; p.u.al.value = a; p.u.cam.value.copy(cam); for (const o of 'xyz') { const x = cam[o] / (2 * p.L); p.u.C.value[o] = x - Math.floor(x); } p.o.quaternion.copy(qG); p.o.position.set(0, 0, 0); p.o.scale.setScalar(LY * k); }
    const ga = wLog(400, 9000, ly) * (1 - wLog(6e7, 4e8, ly)); this.dysk.visible = ga > 0.01; if (ga > 0.01) { this.dysk.position.copy(po(this.doC.clone().multiplyScalar(26000 * LY).addScaledVector(this.ng, -60 * LY))); this.dysk.quaternion.copy(qG); this.dysk.scale.setScalar(1.2e5 * LY * k); this.uMg.oko.value.copy(cam).divideScalar(1.2e5); this.uMg.al.value = ga * (0.20 + 1.0 * wLog(5e3, 7e4, ly)); }
    const G = this.doC.clone().multiplyScalar(26000 * LY); this.pokazPodpis(this.gr.tu, po(v3()), okno(ly, 4e4, 7e4, 1.9e5, 3e5), 0.02); this.pokazPodpis(this.gr.droga, po(G), okno(ly, 5e5, 1e6, 1.2e7, 2.4e7), 0.05);
    // --- galaktyki i sieć ---
    const gv = wLog(1.5e5, 7e5, ly) * (1 - wLog(1.5e8, 6e8, ly)); this.gala.visible = gv > 0.01; if (gv > 0.01) { const cm = v3().copy(rel).divideScalar(MLY); this.galU.cam.value.copy(cm); this.galU.al.value = gv * 2.3; this.gala.position.set(0, 0, 0); this.gala.quaternion.copy(Qi); this.gala.scale.setScalar(MLY * k); } this.pokazPodpis(this.gr.andromeda, po(this.pAndr.clone().multiplyScalar(MLY)), gv * okno(ly, 8e5, 1.6e6, 1.0e7, 1.8e7), 0.06);
    const kam = v3().copy(rel).divideScalar(MLY), stala = v3(0.5, 0.5, 0.5); this.sieci.forEach((s, i) => {
      const p = s.P, a = i === 3 ? wLog(1.1e3, 9e3, mly) : okno(mly, p / 110, p / 16, p * 0.6, p * 3.2); s.o.visible = a > 0.01; if (!s.o.visible) return; const od = s.q.clone().invert(), c = kam.clone().applyQuaternion(od).divideScalar(p).add(stala); s.u.al.value = a * [1.35, 1.9, 1.9, 1.15][i]; for (const o of 'xyz') s.u.C.value[o] = c[o] - Math.floor(c[o]);
      if (i < 3) { const n = this.sieci[i + 1], on = n.q.clone().invert(), D = kam.clone().applyQuaternion(on).divideScalar(n.P).add(stala); for (const o of 'xyz') s.u.D.value[o] = D[o] - Math.floor(D[o]); s.u.R.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(on.multiply(s.q))); s.u.sk.value = wLog(p * 0.05, p * 0.6, mly); } else s.u.S.value.copy(kam).negate().applyQuaternion(od);
      s.o.position.set(0, 0, 0); s.o.quaternion.copy(Qi).multiply(s.q); s.o.scale.setScalar(MLY * k); });
    // --- bariera ---
    const b = wLog(5e9, 2.6e10, ly); this.brzeg.visible = b > 0.01; if (b > 0.01) { const R = WSZECHSWIAT * LY; this.brzeg.position.copy(po(v3())); this.brzeg.quaternion.copy(Qi); this.brzeg.scale.setScalar(R * k); this.uB.oko.value.copy(rel).divideScalar(R); this.uB.al.value = b; this.uB.tu.value = t - T.granica; }
    const kon = ss(t, T.granica + 1.5, T.granica + 3.5), pk = v3(1, 0.36, 0).multiplyScalar(2e7); this.pokazPodpis(this.gr.granica, pk, kon, 0, 0.05); this.pokazPodpis(this.gr.granica2, pk, ss(t, T.granica + 3, T.granica + 5), -0.055, 0.034);
  }
  slonceIPlanety(po, d, ly, noc, Qi, k, t) {
    const S = po(ss(Math.log10(d), 9.6, 9.8) > 0.5 ? this.S : this.slon.clone().multiplyScalar(AU)), sd = S.length(), bliski = 1 - wLog(6e11, 6e12, d), jas = noc * (1 - wLog(0.5, 12, ly)); this.slonce.visible = jas > 0.02; this.slonce.position.copy(S); this.slonce.scale.setScalar(sd * (0.042 + 0.10 * bliski)); this.slonce.material.opacity = jas; this.slonce.renderOrder = 5; this.sl.position.copy(this.slon).applyQuaternion(Qi); this.sl.target.position.set(0, 0, 0); this.tarcza.visible = d > 5e9 && d < 3e13; this.tarcza.position.copy(S); this.tarcza.scale.setScalar(k);
    const m = this.ksiezyc, mp = po(m.p); m.o.visible = d > 6.5e6 && d < 4e10; m.o.position.copy(mp); m.o.quaternion.copy(Qi); m.o.scale.setScalar(m.r * k); const kd = mp.length() / k; this.pokazPodpis(this.gr.ksiezyc, mp, okno(kd, 1.5e7, 2.6e7, 3e8, 9e8) * (d > D_KSIEZYCA ? 1 : 0), 0.02 + (m.r / kd) * 1.1);
    const uk = wLog(2e10, 1.2e11, d) * (1 - wLog(0.004, 0.05, ly)), lat = 24 * ss(t, T.neptun + 2.5, T.uklad + 9), widac = 0.22 + 0.78 * ss(t, T.neptun + 2, T.neptun + 6); for (const q of this.plan) {
      // w widoku całego układu czas przyspiesza i planety krążą, każda w swoim prawdziwym tempie (obieg w latach = odległość^1,5)
      if (lat > 0) { const w = q.kat0 + (lat / q.obieg) * Math.PI * 2; q.p.copy(this.S).addScaledVector(this.e1, Math.cos(w) * q.a).addScaledVector(this.e2, Math.sin(w) * q.a); } else q.p.copy(q.p0);
      const p = po(q.p), od = p.length(), kat = (q.r * k) / od, wid = uk > 0.01; q.lin.visible = wid; q.lin.position.copy(S); q.lin.quaternion.copy(Qi); q.lin.scale.setScalar(q.a * k); q.lin.material.opacity = 0.7 * widac * uk * ss(q.a / d, 0.012, 0.05); q.o.visible = wid && kat > 1.5e-4 && !(q.f === null && d < 2e10); q.o.position.copy(p); q.o.quaternion.copy(Qi); if (q.o.userData.os) q.o.quaternion.multiply(q.o.userData.os); q.o.quaternion.multiply(_obr.setFromAxisAngle(OSY, t * 0.05)); q.o.scale.setScalar(q.r * k);
      // z daleka prawdziwa planeta jest mniejsza niż piksel, więc pokazuje ją kropka
      const kr = uk * (1 - ss(kat, 0.0012, 0.004)) * ss(q.a / d, 0.008, 0.03); q.kr.visible = kr > 0.01; q.kr.position.copy(p); q.kr.scale.setScalar(od * 0.011); q.kr.material.opacity = kr; const blisko = ss(kat, 0.004, 0.02) * (1 - ss(kat, 0.30, 0.45)); this.pokazPodpis(q.e, p, Math.max(blisko, uk * widac * ss(q.a / d, 0.10, 0.17) * ss(t, T.neptun + 2, T.neptun + 5)), 0.022 + kat * (q.f === 'saturn' ? 1.5 : 1.12));
    }
    this.pokazPodpis(this.gr.skala, S, ss(t, T.uklad - 4, T.uklad - 2) * (1 - ss(t, T.uklad + 4, T.uklad + 6)), 0.44, 0.04);
  }
}
