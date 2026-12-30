import * as THREE from 'three';
import { szumTex, bliskoTex } from '../szum.js';
import { SX, SZ, SRODKI, O } from './arkusze.js';
import { MI, WST } from './miasta.js';

// Światło makiety. Wszystko liczone w metrach miasta (1 m = 1 mm na stole), więc makietę można przesuwać i skalować bez ruszania cieni.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), K = (r, g, b) => new THREE.Color(r, g, b);
export { SX, SZ };
// Lepsza grafika na ekranie (telefon, komputer): włącza ją strona przez <html data-graf="1">. W przeglądarce gogli i w innych trybach shadery zostają takie, jak były.
export const GRAF = document.documentElement.dataset.graf === '1' && !/Quest|OculusBrowser|Pico/i.test(navigator.userAgent) && !new URLSearchParams(location.search).has('bezgraf');
function pusty() { const t = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }      // zanim powstanie prawdziwa mapa cieni
export const U = {
  uInv: { value: new THREE.Matrix4() }, uSl: { value: V(0.4, 0.8, 0.3) }, uSlK: { value: K(2.6, 2.4, 2.1) }, uNieb: { value: K(0.6, 0.75, 1) }, uZiem: { value: K(0.3, 0.27, 0.22) }, uHor: { value: K(0.8, 0.85, 0.9) }, uNoc: { value: 0 }, uOkna: { value: 0 },
  uCien: { value: null }, uCienM: { value: new THREE.Matrix4() }, uNiebo: { value: null }, uMapa: { value: null }, uSzum: { value: null }, uDet: { value: null }, uCzas: { value: 0 }, uPx: { value: 1 }, uPost: { value: new THREE.Vector4() },
  uObj: { value: null }, uMgla: { value: 0 }, uHel: { value: new THREE.Vector4() }, uHelK: { value: V(0, 0, -1) }, uArk: { value: new THREE.Vector2() }, uGrunt: { value: null }, uRuch: { value: pusty() }, uRuchM: { value: new THREE.Matrix4() }, uRuchW: { value: 0 }, uBl: { value: new THREE.Vector4() }, ...(GRAF ? { uGra: { value: 0 }, uBli: { value: pusty() }, uBliM: { value: new THREE.Matrix4() }, uBliW: { value: 0 }, uLam: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uOto: { value: null }, uOtoC: { value: new THREE.Vector3() }, uOtoW: { value: 0 } } : {}),      // światło w objętości, mgła dali, śmigłowiec (miejsce, włączony) i jego oś do cienia
};
// własne mapy arkusza: jasność nieba, światło w objętości, kolor gruntu, cień. Arkusz 0 używa wspólnych.
export const arkuszU = (i) => i === 0 ? {} : { uArk: { value: new THREE.Vector2(...SRODKI[i]) }, uNiebo: { value: null }, uMapa: { value: null }, uObj: { value: null }, uGrunt: { value: null }, uCien: { value: null }, uCienM: { value: new THREE.Matrix4() } };
// kolejne pory dnia: godzina, kierunek i barwa Słońca, niebo, odbicie od ziemi, horyzont, noc, okna, ekspozycja
const PORY = [
  [5.0, [0.86, 0.10, -0.50], [0.10, 0.12, 0.22], [0.055, 0.085, 0.17], [0.020, 0.022, 0.032], [0.10, 0.12, 0.20], 0.95, 0.10, 1.25],
  [6.2, [0.93, 0.13, -0.34], [1.9, 0.95, 0.50], [0.30, 0.38, 0.58], [0.10, 0.09, 0.09], [0.95, 0.66, 0.48], 0.30, 0.10, 1.08],
  [8.5, [0.80, 0.46, 0.10], [2.7, 2.15, 1.55], [0.50, 0.64, 0.86], [0.24, 0.21, 0.17], [0.80, 0.84, 0.88], 0, 0, 0.98],
  [12.5, [0.22, 0.80, 0.56], [2.9, 2.65, 2.25], [0.58, 0.72, 0.94], [0.31, 0.28, 0.22], [0.78, 0.86, 0.95], 0, 0, 0.94],
  [16.5, [-0.74, 0.50, 0.44], [2.9, 2.35, 1.70], [0.52, 0.64, 0.84], [0.27, 0.23, 0.18], [0.84, 0.83, 0.80], 0, 0, 0.97],
  [19.8, [-0.93, 0.19, 0.16], [2.6, 1.35, 0.62], [0.36, 0.42, 0.62], [0.16, 0.12, 0.10], [1.05, 0.70, 0.45], 0.12, 0.14, 1.28],
  [20.9, [-0.94, 0.11, 0.04], [0.65, 0.26, 0.16], [0.16, 0.20, 0.36], [0.05, 0.045, 0.055], [0.60, 0.34, 0.30], 0.70, 0.55, 1.45],
  [22.0, [-0.42, 0.62, 0.52], [0.10, 0.13, 0.22], [0.060, 0.085, 0.165], [0.018, 0.020, 0.030], [0.07, 0.09, 0.16], 1, 0.62, 1.30],
  [24.0, [-0.10, 0.74, 0.60], [0.10, 0.13, 0.22], [0.054, 0.077, 0.155], [0.016, 0.018, 0.028], [0.06, 0.08, 0.14], 1, 0.30, 1.32],
];
export function pora(h) {
  h = Math.max(5, Math.min(24, h)); let i = 0; while (i < PORY.length - 2 && PORY[i + 1][0] < h) i++; const A = PORY[i], B = PORY[i + 1], t = (h - A[0]) / (B[0] - A[0]), m = (a, b) => a + (b - a) * t, c = (o, k) => o.setRGB(m(A[k][0], B[k][0]), m(A[k][1], B[k][1]), m(A[k][2], B[k][2]));
  U.uSl.value.set(m(A[1][0], B[1][0]), m(A[1][1], B[1][1]), m(A[1][2], B[1][2])).normalize(); c(U.uSlK.value, 2); c(U.uNieb.value, 3); c(U.uZiem.value, 4); c(U.uHor.value, 5); U.uNoc.value = m(A[6], B[6]); U.uOkna.value = m(A[7], B[7]); return m(A[8], B[8]);
}
export const GLSL_V = `uniform mat4 uInv; varying vec3 vM, vOko;
  void rzut(vec3 m){ vM = m; vOko = (uInv * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * (modelViewMatrix * vec4(m, 1.0)); }`;
const GLSL_F0 = `uniform vec2 uArk; precision highp sampler2DShadow; precision highp sampler3D; uniform sampler3D uObj; uniform float uMgla; uniform vec4 uHel; uniform vec3 uHelK; uniform vec3 uSl, uSlK, uNieb, uZiem, uHor; uniform float uNoc, uOkna, uCzas; uniform sampler2DShadow uCien, uRuch; uniform mat4 uCienM, uRuchM; uniform float uRuchW; uniform sampler2D uNiebo, uMapa, uSzum, uDet; varying vec3 vM, vOko;
  vec2 naMape(vec2 p){ p -= uArk; return vec2(p.x / ${SX.toFixed(1)} + 0.5, 0.5 - p.y / ${SZ.toFixed(1)}); }
  vec3 lin(vec3 c){ return c * c * (c * 0.305306 + 0.682171) + c * 0.012522878; }
  float cienM(vec3 p, vec3 n){ if (dot(n, uSl) <= 0.0) return 0.0; vec4 q = uCienM * vec4(p + n * 0.45, 1.0); vec3 s = q.xyz; if (max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.4995) return 1.0; float d = 0.00030; return (texture(uCien, s + vec3(-d, -d * 0.4, 0.0)) + texture(uCien, s + vec3(d * 0.4, -d, 0.0)) + texture(uCien, s + vec3(d, d * 0.4, 0.0)) + texture(uCien, s + vec3(-d * 0.4, d, 0.0))) * 0.25; }
  // cień ludzi i aut w pobliżu, liczony co klatkę tylko nisko nad ulicą
  float cienR(vec3 p, vec3 n){ vec3 s = (uRuchM * vec4(p + n * 0.02, 1.0)).xyz; float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); if (e > 0.499 || s.z > 1.0) return 1.0; float d = 0.00055; return mix((texture(uRuch, s + vec3(-d, -d * 0.4, 0.0)) + texture(uRuch, s + vec3(d * 0.4, -d, 0.0)) + texture(uRuch, s + vec3(d, d * 0.4, 0.0)) + texture(uRuch, s + vec3(-d * 0.4, d, 0.0))) * 0.25, 1.0, smoothstep(0.40, 0.49, e)); }
  // cień śmigłowca liczony wprost: kadłub z belką i przejrzysty krąg wirnika
  float cien(vec3 p, vec3 n){ float c = cienM(p, n); if (uRuchW > 0.0 && c > 0.0) c *= cienR(p, n); if (uHel.w > 0.0 && c > 0.0) { vec3 k = p - uHel.xyz; float t = -dot(k, uSl); if (t > 0.0 && t < 260.0 && uSl.y > 0.05) { vec3 q = k + uSl * t; float a = dot(q, uHelK), m = 0.12 + t * 0.012, l = length(q - uHelK * a), g = a > -1.6 ? 1.0 : mix(1.0, 0.24, smoothstep(-1.6, -3.0, a)); float b = smoothstep(g + m, g - m, l) * smoothstep(-6.4 - m, -6.4 + m, a) * smoothstep(2.6 + m, 2.6 - m, a); vec2 w = k.xz + uSl.xz * ((2.0 - k.y) / uSl.y); b = max(b, 0.20 * smoothstep(5.1 + m, 5.1 - m, length(w))); c *= 1.0 - b * smoothstep(260.0, 120.0, t); } } return c; }
  // widoczność nieba z objętości: h = metry nad gruntem, n = normalna
  float obj(vec3 p, vec3 n, float h){ float l = clamp((h - 1.25) / 2.5, 0.0, 11.0), l0 = floor(l); vec3 q = vec3((p.x - uArk.x) / ${SX.toFixed(1)} + 0.5, (p.z - uArk.y) / ${SZ.toFixed(1)} + 0.5, (l + 0.5) / 12.0); vec4 o = texture(uObj, q), w = vec4(max(n.x, 0.0), max(-n.x, 0.0), max(n.z, 0.0), max(-n.z, 0.0)) + 0.12 + 0.5 * abs(n.y); return pow(dot(o, w) / dot(w, vec4(1.0)), 1.43); }
  vec3 mglaK(vec3 k){ float s = max(dot(k, uSl), 0.0); return uHor * 0.93 + uSlK * (pow(s, 6.0) * 0.07 + pow(s, 48.0) * 0.10) * smoothstep(-0.05, 0.10, uSl.y); }
  vec3 mgla(vec3 c){ if (uMgla <= 0.0) return c; vec3 k = vM - vOko; float d = length(k); return mix(c, mglaK(k / d), 1.0 - exp(-pow(d * uMgla, 1.35))); }
  vec3 niebo(vec3 r){ float h = clamp(r.y, 0.0, 1.0); return mix(uHor, uNieb * 0.95, pow(h, 0.45)); }
  // rozproszone: Słońce z cieniem, niebo z przysłanianiem, odbicie od ziemi, latarnie
  vec3 swiatlo(vec3 n, float ao, float sl, vec3 lamp){ return uSlK * max(dot(n, uSl), 0.0) * sl + mix(uZiem, uNieb, n.y * 0.5 + 0.5) * ao + uSlK * (max(uSl.y, 0.0) * (1.0 - ao) * 0.075) * vec3(1.0, 0.90, 0.72) + lamp; }
  const vec3 LAMPA = vec3(1.0, 0.60, 0.27);
  vec4 wyjscie(vec3 c){ return vec4(max(mgla(c), 0.0), 1.0); }`;
// Dodatki lepszej grafiki: ostre cienie blisko patrzącego, najbliższe latarnie, faktura i połysk powierzchni, odbicie ulicy w szybach. uGra = 0 wyłącza wszystko (gogle, „Grafika: szybka”).
// Światło wybuchu albo pożaru: jedno, najsilniejsze w tej chwili (miejsce i siła). Gdy nic się nie pali, kosztuje jedno porównanie.
export const BLYSK = `uniform vec4 uBl; vec3 blysk(vec3 n){ if (uBl.w <= 0.0) return vec3(0.0); vec3 d = uBl.xyz - vM; float r2 = dot(d, d); if (r2 > 3600.0) return vec3(0.0); float l = inversesqrt(r2 + 0.01), z = 1.0 - r2 / 3600.0; return vec3(1.0, 0.50, 0.19) * (uBl.w * 130.0 * z * z / (4.0 + r2) * max(dot(n, d) * l * 0.85 + 0.15, 0.0)); }`;
const DODATKI = BLYSK + `
  uniform float uGra, uBliW, uOtoW; uniform mat4 uBliM; uniform highp sampler2DShadow uBli; uniform vec4 uLam[8]; uniform highp samplerCube uOto; uniform vec3 uOtoC;
  float cienG(vec3 p, vec3 n){ float nl = dot(n, uSl); if (uBliW <= 0.0) return cienM(p, n); if (nl <= 0.0) return 0.0; vec3 s = (uBliM * vec4(p + n * 0.075, 1.0)).xyz; float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); if (e > 0.495 || s.z > 1.0) return cienM(p, n);
    const float d = 0.00046; float c = (texture(uBli, s + vec3(-d, -d * 0.4, 0.0)) + texture(uBli, s + vec3(d * 0.4, -d, 0.0)) + texture(uBli, s + vec3(d, d * 0.4, 0.0)) + texture(uBli, s + vec3(-d * 0.4, d, 0.0))) * 0.25 * smoothstep(0.0, 0.06, nl); return e > 0.42 ? mix(c, cienM(p, n), smoothstep(0.42, 0.495, e)) : c; }
  // jasność rysunku na powierzchni potraktowana jak wysokość: fugi i ziarno łapią światło
  vec3 relief(vec3 n, float h, float k){ vec3 a = dFdx(vM), b = dFdy(vM), r1 = cross(b, n), r2 = cross(n, a); float d = dot(a, r1); vec3 g = (dFdx(h) * r1 + dFdy(h) * r2) * (k / (abs(d) + 1e-9)) * (d < 0.0 ? -1.0 : 1.0); g *= min(1.0, 0.55 / (length(g) + 1e-5)); return normalize(n - g); }
  vec3 oto(vec3 r, vec3 zap, float od){ float w = uOtoW * smoothstep(95.0, 55.0, od); return w > 0.0 ? mix(zap, textureLod(uOto, vM - uOtoC + r * 16.0, 0.6).rgb, w) : zap; }
  vec3 polysk(vec3 n, vec3 oko, float g, float sl, float ao){ vec3 h = normalize(oko + uSl), r = reflect(-oko, n); r.y = abs(r.y); float nh = max(dot(n, h), 0.0), nv = max(dot(n, oko), 0.0); return (uSlK * (max(dot(n, uSl), 0.0) * sl * 0.16 * (pow(nh, 14.0) + 1.6 * g * pow(nh, 60.0))) + mix(uHor, uNieb, sqrt(clamp(r.y, 0.0, 1.0))) * (ao * 0.24 * pow(1.0 - nv, 4.0))) * g; }
  vec3 otocz(vec3 n, vec3 lamp){ if (uGra < 0.5) return lamp; vec3 bly = blysk(n); vec3 w = vec3(0.0); if (uNoc > 0.02) for (int i = 0; i < 8; i++) { vec4 q = uLam[i]; vec3 d = q.xyz - vM; float r2 = dot(d, d); if (q.w <= 0.0 || r2 > 900.0) continue; float l = inversesqrt(r2 + 0.01), z = 1.0 - r2 / 900.0; w += vec3(1.0, 0.64, 0.33) * (q.w * z * z / (1.0 + r2 * 0.085) * smoothstep(-0.55, 0.30, d.y * l) * max(dot(n, d) * l * 0.88 + 0.12, 0.0)); } return lamp * mix(1.0, 0.6, uNoc) + w * uNoc * 1.7 + bly; }
`;
export const GLSL_F = !GRAF ? GLSL_F0 : ((L) => L.reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error('grafika: ' + a); return s.replace(a, () => b); }, GLSL_F0))([
  ['  // cień ludzi i aut w pobliżu', DODATKI + '  // cień ludzi i aut w pobliżu'], ['float cien(vec3 p, vec3 n){ float c = cienM(p, n);', 'float cien(vec3 p, vec3 n){ float c = cienG(p, n);'],
  // niebo od strony Słońca jest jaśniejsze i cieplejsze, od ziemi odbija się więcej światła tam, gdzie jest otwarta
  ['vec3 swiatlo(vec3 n, float ao, float sl, vec3 lamp){ return uSlK', 'vec3 swiatlo(vec3 n, float ao, float sl, vec3 lamp){ lamp = otocz(n, lamp); if (uGra > 0.5) { ' + (MI.morze ? '' : 'ao = max(ao, 0.33); ') + 'float az = dot(n.xz, uSl.xz); lamp += ao * (uNieb * 0.20 * az + uSlK * (0.030 * max(az, 0.0) + 0.022 * max(uSl.y, 0.0) * (1.0 - n.y))); } return uSlK'],
]);
export const WODA = `
  // br: metry od brzegu
  vec3 woda(vec2 p, float br, vec3 oko, float od, float ao, vec3 lampy, float szr){
    float g = 1.0 - exp(-br * 0.075); vec3 dno = mix(vec3(0.105, 0.115, 0.058), vec3(0.010, 0.040, 0.048), g); vec2 po = mat2(0.80, 0.60, -0.60, 0.80) * p;
    vec2 w1 = texture2D(uSzum, po * 0.018 + vec2(uCzas * 0.006, uCzas * 0.004)).rb - 0.5, w2 = texture2D(uSzum, p * 0.071 - vec2(uCzas * 0.011, -uCzas * 0.007)).br - 0.5, w3 = texture2D(uSzum, po * 0.31 + vec2(uCzas * 0.045, uCzas * 0.031)).ra - 0.5; w2 *= mix(0.35, 1.0, smoothstep(700.0, 150.0, od)); w1 *= mix(0.30, 1.0, smoothstep(0.10, 0.75, oko.y)); w1 += w3 * 0.7 * smoothstep(240.0, 30.0, od); float fala = (0.05 + 0.10 * smoothstep(0.0, 30.0, br)) * mix(1.0, 0.30, smoothstep(350.0, 1300.0, od));
    // podmuch wirnika: kręgi na wodzie
    if (uHel.w > 0.0) { vec2 k = p - uHel.xz; float r = length(k), m = smoothstep(26.0, 6.0, uHel.y - 14.0) * smoothstep(24.0, 9.0, r) * smoothstep(1.0, 5.0, r); w1 += k / max(r, 0.1) * sin(r * 3.4 - uCzas * 15.0 + w3.x * 5.0) * m * 1.6; }
    vec3 n = normalize(vec3((w1.x + w2.x * 0.7) * fala, 1.0, (w1.y + w2.y * 0.7) * fala)); float sl = cien(vM, vec3(0.0, 1.0, 0.0)), nv = max(dot(n, oko), 0.0), fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 r = reflect(-oko, n), od2 = niebo(r); float brzeg = smoothstep(26.0, 3.0, br) * smoothstep(0.75, 0.15, r.y); od2 = mix(od2, (uNieb * 0.22 + uSlK * 0.05) * vec3(0.32, 0.42, 0.18), brzeg * 0.75);
    vec3 c = dno * (uSlK * max(uSl.y, 0.0) * mix(0.35, 1.0, sl) + uNieb) * mix(ao, 1.0, 0.4); c = mix(c, od2, fr * 0.95 + 0.03); float bl = max(dot(r, uSl), 0.0); c += uSlK * (pow(bl, 420.0) * 7.0 + pow(bl, 40.0) * 0.10) * sl; c += lampy * 0.35 * (0.6 + w2.x * 2.0); return mix(c, c + (uNieb + uSlK * 0.3 * sl) * 0.16, smoothstep(1.4, 0.2, br + szr * 1.1) * 0.45);
  }`;
export const KONIEC = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export function mat(o) { const { uni = {}, ark = {}, v, f, ...r } = o, F = WST.glsl ? [WST.glsl(GLSL_F), f.replaceAll(KONIEC, '')] : [GLSL_F, f]; return new THREE.ShaderMaterial({ uniforms: { ...U, ...ark, ...WST.uni, ...uni }, vertexShader: GLSL_V + v, fragmentShader: F[0] + F[1], ...r }); }

// Mapa cieni liczona tylko wtedy, gdy zmienia się pora dnia: miasto stoi, więc w zwykłej klatce nic nie kosztuje.
export class Cien {
  constructor(renderer, i = 0, ark = U, n = 4096) {      // i: numer arkusza, ark: jego uniformy
    this.r = renderer; this.i = i; this.ark = { uCien: U.uCien, uCienM: U.uCienM, ...ark }; const d = new THREE.DepthTexture(n, n, i ? THREE.UnsignedShortType : THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.ark.uCien.value = d; this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000); this.scena = new THREE.Scene(); this.scena.matrixWorldAutoUpdate = false; this.L = []; this.brudny = true; this.ost = V();
  }
  dodaj(mesh, material) { const m = mesh.isInstancedMesh || mesh.geometry.isInstancedBufferGeometry ? new THREE.Mesh(mesh.geometry, material) : new THREE.Mesh(mesh.geometry, material); m.frustumCulled = false; this.scena.add(m); this.L.push(m); return m; }
  krok() {      // true, gdy cień był liczony
    const s = U.uSl.value; if (!this.brudny && s.distanceToSquared(this.ost) < 1e-7) return false; this.brudny = false; this.ost.copy(s); const k = this.kam, [ax, az] = SRODKI[this.i], c = V(ax, 18, az); k.position.copy(c).addScaledVector(s, 1400); k.up.set(0, 1, 0); k.lookAt(c); k.updateMatrixWorld(true);
    // ciasne objęcie makiety w układzie światła
    const inv = k.matrixWorldInverse.copy(k.matrixWorld).invert(), b = new THREE.Box3(); for (const [x, z] of O.kadry[this.i]) for (const y of MI.cienY) b.expandByPoint(V(x, y, z).applyMatrix4(inv)); if (this.i === 0) b.expandByPoint(V(...MI.wieza).applyMatrix4(inv)); const zp = this.i ? 14 : 4; k.left = b.min.x - zp; k.right = b.max.x + zp; k.bottom = b.min.y - zp; k.top = b.max.y + zp; k.near = -b.max.z - 90; k.far = -b.min.z + 60; k.updateProjectionMatrix();
    this.ark.uCienM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.0004, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(inv);
    const r = this.r, xr = r.xr.enabled, rt = r.getRenderTarget(), ac = r.autoClear; r.xr.enabled = false; r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.scena, k); r.setRenderTarget(rt); r.xr.enabled = xr; r.autoClear = ac; return true;
  }
}
// cień tego, co się rusza: jedna mała mapa wokół patrzącego
export class CienRuchu {
  constructor(renderer, n = 1024, r = 42) { this.r = renderer; this.R = r; this.n = n; const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.d = d; this.kam = new THREE.OrthographicCamera(-r, r, r, -r, 1, 400); this.scena = new THREE.Scene(); this.scena.matrixWorldAutoUpdate = false; }
  krok(c) {      // c: środek na ziemi, metry miasta
    const s = U.uSl.value; if (s.y < 0.07) { U.uRuchW.value = 0; return; } const k = this.kam; k.position.copy(c).addScaledVector(s, 200); k.up.set(0, 1, 0); k.lookAt(c); k.updateMatrixWorld(true); const inv = k.matrixWorldInverse.copy(k.matrixWorld).invert(), q = V().applyMatrix4(inv), t = 2 * this.R / this.n; q.x = Math.round(q.x / t) * t - q.x; q.y = Math.round(q.y / t) * t - q.y; k.left = -this.R - q.x; k.right = this.R - q.x; k.bottom = -this.R - q.y; k.top = this.R - q.y; k.updateProjectionMatrix();      // przesuwanie o całe piksele, żeby krawędzie cieni nie drgały
    U.uRuchM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.00012, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(inv); U.uRuchW.value = 1; const r = this.r, xr = r.xr.enabled, rt = r.getRenderTarget(), ac = r.autoClear; r.xr.enabled = false; r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.scena, k); r.setRenderTarget(rt); r.xr.enabled = xr; r.autoClear = ac; U.uRuch.value = this.d;      // dopiero teraz, bo pusta mapa głębi psuje pierwszą klatkę
  }
}
export async function piksele(u) { const o = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = o.width; c.height = o.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(o, 0, 0); return x.getImageData(0, 0, c.width, c.height); }
// atlas 8 × 6 → tekstura 3D: 12 pięter, w kanałach cztery strony świata
function objetosc({ data: d, width: w, height: h }) { const nx = w / 8, nz = h / 6, D = new Uint8Array(nx * nz * 12 * 4); for (let q = 0; q < 4; q++) for (let l = 0; l < 12; l++) { const n = q * 12 + l, x0 = (n % 8) * nx, y0 = Math.floor(n / 8) * nz; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) D[((l * nz + j) * nx + i) * 4 + q] = d[((y0 + j) * w + x0 + i) * 4]; } const t = new THREE.Data3DTexture(D, nx, nz, 12); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
export async function obrazek(u, renderer) { const o = await createImageBitmap(await (await fetch(u)).blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(o); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; }
export async function wczytajMapy(kat, renderer, ark = U) {
  const obraz = async (n) => { const o = await createImageBitmap(await (await fetch(kat + n)).blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); return o; }, tex = (o, f) => { const t = new THREE.Texture(o); t.flipY = false; t.format = f; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  const [a, b, c, ob] = await Promise.all([obraz('niebo.webp'), obraz('mapa.webp'), obraz('grunt.webp'), piksele(kat + 'objetosc.webp')]); ark.uObj.value = objetosc(ob); ark.uGrunt.value = tex(c, THREE.RGBAFormat); ark.uNiebo.value = tex(a, THREE.RedFormat); ark.uMapa.value = tex(b, THREE.RGBAFormat); U.uSzum.value ||= szumTex(); U.uDet.value ||= bliskoTex();
}
