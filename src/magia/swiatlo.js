import * as THREE from 'three';
import { V } from '../matma.js';
import { SW } from '../pokoj.js';
import { uszum } from '../szum.js';

// Wspólne światło „Magicznego pokoju”. Pokój ma światło lampy wypieczone w teksturach, więc postacie dostają je liczone tak, żeby do niego pasowały,
// a same rzucają cień z lampy na podłogę, meble i ściany – także na prawdziwe, póki model jest jeszcze przezroczysty.
const RC = 1024;
export const U = uszum({
  uCzas: { value: 0 }, uLampP: { value: V(1.75, 2.15, 0.1) }, uLampK: { value: new THREE.Color(1.0, 0.86, 0.68) }, uLampS: { value: 1 }, uAmb: { value: new THREE.Color(0.50, 0.45, 0.40) }, uPok0: { value: V() }, uPok1: { value: V(3.4, 2.5, 3) },
  uLampM: { value: new THREE.Matrix4() }, uLampT: { value: null }, uCien: { value: 0.55 }, uKsD: { value: V(0.55, 0.62, 0.56).normalize() }, uKsK: { value: new THREE.Color(0.42, 0.56, 0.95) }, uZim: { value: new THREE.Color(0.15, 0.21, 0.36) },
  uBezOt: { value: -9 }, uKaw: { value: new THREE.Vector4(-9, -9, -9, -9) }, uWoda: { value: -1 }, uMokro: { value: -1 }, uFala: { value: 1 }, uPor: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -50, 0, 0)) }, uPorR: { value: [0, 1, 2].map(() => new THREE.Vector4(1, 1, 0, 0)) }, uSwN: { value: 0 }, uSwP: { value: Array.from({ length: 6 }, () => V(0, -50, 0)) }, uSwK: { value: Array.from({ length: 6 }, () => new THREE.Color(0, 0, 0)) },
  uDziury: SW.uDziury, uNiebo: SW.uNiebo, uDzien: SW.uDzien, uLampa: SW.uLampa,
});
export const DEKL = `
uniform float uCzas, uLampS, uCien, uWoda, uMokro, uFala; uniform vec3 uLampP, uLampK, uAmb, uPok0, uPok1, uKsD, uKsK, uZim; uniform mat4 uLampM; uniform highp sampler2DShadow uLampT; uniform sampler2D szum;
uniform vec4 uPor[3], uPorR[3]; uniform int uSwN; uniform vec3 uSwP[6], uSwK[6];
// ---------- cień lampy ----------
float cienLampy(vec3 P, vec3 N){ vec4 q = uLampM * vec4(P + N * 0.018, 1.0); if (q.w < 0.12) return 1.0; vec3 s = q.xyz / q.w * 0.5 + 0.5; if (s.x < 0.004 || s.y < 0.004 || s.x > 0.996 || s.y > 0.996 || s.z > 0.9999) return 1.0;
  float r = ${(1.5 / RC).toFixed(6)}; s.z -= 0.0006; vec2 e = min(s.xy, 1.0 - s.xy); return mix(1.0, (texture(uLampT, s + vec3(r, r * 0.4, 0.0)) + texture(uLampT, s + vec3(-r * 0.4, r, 0.0)) + texture(uLampT, s + vec3(-r, -r * 0.4, 0.0)) + texture(uLampT, s + vec3(r * 0.4, -r, 0.0))) * 0.25, smoothstep(0.004, 0.13, min(e.x, e.y))); }
// ---------- woda ----------
float falaH(vec2 p){ return uFala * (sin(p.x * 3.1 + uCzas * 1.7) * 0.006 + sin(p.y * 2.3 - uCzas * 1.3 + p.x * 1.1) * 0.007 + sin((p.x + p.y) * 5.3 + uCzas * 2.6) * 0.0028); }
float kaustyka(vec2 p){ vec2 d = vec2(texture2D(szum, p * 0.21 + uCzas * 0.013).r, texture2D(szum, p * 0.23 - uCzas * 0.011).b) * 0.11; float a = texture2D(szum, p * 0.33 + d + vec2(uCzas * 0.016, uCzas * 0.009)).g, b = texture2D(szum, p * 0.41 - d + vec2(-uCzas * 0.012, uCzas * 0.015)).g; float r = 1.0 - smoothstep(0.0, 0.42, a), q = 1.0 - smoothstep(0.0, 0.42, b); return r * r * 0.30 + q * q * 0.30 + r * q * 0.75; }
vec3 podWoda(vec3 kol, vec3 P, vec3 N){ if (uMokro < 0.0) return kol; float h = uWoda + (uWoda > 0.0 ? falaH(P.xz) : 0.0);
  if (P.y > h) { float mk = 1.0 - smoothstep(uMokro - 0.02, uMokro + 0.02, P.y + texture2D(szum, P.xz * 0.6 + P.y * 0.3).r * 0.05); kol *= mix(1.0, 0.80, mk); if (uWoda > 0.02) { float b = P.y - h; kol += vec3(0.55, 0.85, 0.95) * kaustyka(P.xz + P.y * 0.6) * 0.20 * exp(-b * 1.6) * (0.5 - 0.5 * N.y) * uFala; kol = mix(kol, vec3(0.80, 0.90, 0.94), smoothstep(0.014, 0.003, b) * 0.45); } return kol; }
  float g = h - P.y; vec3 d = P - cameraPosition; float L = length(d), w = (cameraPosition.y > h ? L * g / max(0.02, cameraPosition.y - P.y) : L) * 0.8;
  kol *= mix(1.0, 0.70, smoothstep(0.0, 0.12, g)); kol += min(kol, vec3(0.45)) * kaustyka(P.xz + N.xz * P.y * 0.5) * 1.25 * (0.30 + 0.70 * max(N.y, 0.0)) * exp(-g * 0.6) * smoothstep(0.0, 0.05, g); return kol * exp(-w * vec3(0.95, 0.20, 0.13)) + vec3(0.015, 0.20, 0.27) * (1.0 - exp(-w * 0.55)) * (0.35 + 0.65 * uLampa); }
// ---------- światła magii (wróżki, latarenki, reflektory) ----------
vec3 swiatelka(vec3 P, vec3 N){ vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) { if (i >= uSwN) break; vec3 d = uSwP[i] - P; float r = dot(d, d); s += uSwK[i] * max(0.0, dot(N, d) / sqrt(r + 1e-4) * 0.75 + 0.25) / (1.0 + r * 9.0); } return s; }
float wPokoju(vec3 P){ vec3 a = smoothstep(vec3(-0.12), vec3(0.10), P - uPok0) * smoothstep(vec3(-0.12), vec3(0.10), uPok1 - P); return a.x * a.y * a.z; }
// światło na postaciach i rekwizytach
vec3 oswietl(vec3 P, vec3 N, vec3 Vv, vec3 alb, float sz, float ao, float meszek){
  float w = wPokoju(P), cs = cienLampy(P, N); vec3 L = uLampP - P; float d2 = dot(L, L); L /= sqrt(d2); float nl = dot(N, L), wr = max(0.0, (nl + 0.32) / 1.32); wr *= wr; float nv = max(dot(N, Vv), 0.0), jas = uLampS * uLampa * w;
  vec3 sw = uLampK * wr * mix(1.0, cs, smoothstep(-0.1, 0.15, nl)) * 2.7 / (1.0 + 0.55 * d2) * jas + mix(uZim * (0.65 + 0.35 * N.y), uAmb * (0.72 + 0.28 * N.y) * uLampa, w) * ao + uKsK * max(dot(N, uKsD) * 0.85 + 0.15, 0.0) * (1.0 - w);
  if (uDzien > 0.0) for (int i = 0; i < 4; i++) { if (uDziury[i].w < 0.01) continue; vec3 d = uDziury[i].xyz - P; float A = uDziury[i].w, r = dot(d, d); sw += uNiebo * uDzien * ao * A * (dot(N, d) / sqrt(r + 1e-4) * 0.5 + 0.5) / (3.1416 * r + A) * 0.8 * w; }
  sw += swiatelka(P, N) * ao; vec3 H = normalize(L + Vv); float g = 2.0 / (sz * sz * sz * sz + 0.004) - 2.0, sp = pow(max(dot(N, H), 0.0), g) * (g + 2.0) * 0.04 * max(nl, 0.0) * cs; vec3 H2 = normalize(uKsD + Vv);
  vec3 k = alb * sw + uLampK * min(sp, 6.0) * jas * 1.6 / (1.0 + 0.5 * d2) + uKsK * pow(max(dot(N, H2), 0.0), g) * (g + 2.0) * 0.03 * (1.0 - w); float fr = pow(1.0 - nv, 4.0); k += fr * mix(uZim * 1.4, uAmb * uLampa, w) * mix((1.0 - sz) * 0.5, 0.35 * dot(alb, vec3(0.5)) + 0.05, meszek) * ao; return k; }
vec3 pokaz(vec3 k){ return mix(k, 1.0 - exp(-k * 1.25), 0.72); }
`;
export const DEKL_DZ = 'uniform vec4 uDziury[4]; uniform vec3 uNiebo; uniform float uDzien, uLampa;\n';
// otwory w ścianach i suficie: owal z nierównym brzegiem; zwraca q (<1 = dziura), poza zasięgiem 9
const OTWOR = `float otwor(vec3 P){ float m = 9.0; for (int i = 0; i < 3; i++) { vec4 a = uPor[i], r = uPorR[i]; if (a.w <= 0.001) continue; vec3 d = P - a.xyz; if (P.y < 0.012) continue; bool suf = dot(r.zw, r.zw) < 0.5; vec2 u; if (suf) { if (abs(d.y) > 0.30 || P.y < uPok1.y - 0.05) continue; u = d.xz; } else { if (abs(dot(d.xz, r.zw)) > 0.42) continue; u = vec2(dot(d.xz, vec2(-r.w, r.z)), d.y); }
  float q = length(u / r.xy); if (r.x > 0.4) q += (texture2D(szum, u * 0.35 + float(i) * 0.3).r - 0.5) * 0.30 + (texture2D(szum, u * 1.3).b - 0.5) * 0.10; m = min(m, q / a.w); } return m; }`;
// dodatki do shadera pokoju (src/pokoj.js)
// uBezOt: numer ciała, którego otwory nie wycinają (choinka przelatuje przez dziurę w suficie w całości)
export const POKOJ = { uni: U, wDekl: 'uniform float uBezOt; uniform vec4 uKaw; varying float vBo, vKaw;\n', wKod: ' vBo = abs(cialo - uBezOt) < 0.3 ? 1.0 : 0.0; vKaw = ((cialo > uKaw.x && cialo < uKaw.y) || (cialo > uKaw.z && cialo < uKaw.w)) && 1.0 - abs(pozaQ.w) > 1e-6 ? 1.0 : 0.0; ', dekl: DEKL + 'varying float vBo, vKaw;\n' + OTWOR, poczatek: ' float qOt = vBo > 0.5 ? 9.0 : otwor(vSwiat); if (qOt < 1.0) discard; ',
  swiatlo: `if (vKaw > 0.5) { float cz = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); vec4 w1 = texture2D(szum, vSwiat.xy * 2.3 + vSwiat.z); outgoingLight = mix(vec3(0.50, 0.37, 0.24) * (0.55 + 0.6 * w1.a) * uLampa * (0.75 + 0.25 * inverseTransformDirection(normal, viewMatrix).y), outgoingLight, smoothstep(0.002, 0.009, cz)); }
    { vec3 nM = inverseTransformDirection(normal, viewMatrix); vec3 dL = uLampP - vSwiat; float nlM = dot(nM, normalize(dL)); csM = nlM > 0.0 ? cienLampy(vSwiat, nM) : 1.0; csM = mix(1.0, csM, uCien * smoothstep(0.0, 0.25, nlM)); outgoingLight = outgoingLight * csM + diffuseColor.rgb * swiatelka(vSwiat, nM) * 0.8;
    if (qOt < 1.6) { float sz1 = texture2D(szum, vSwiat.xy * 1.7 + vSwiat.zz * 1.3).a, br = smoothstep(1.6, 1.0, qOt); outgoingLight = mix(outgoingLight, vec3(0.62, 0.80, 0.98), smoothstep(0.55, 0.95, br + (sz1 - 0.5) * 0.9) * 0.75); outgoingLight += vec3(0.30, 0.62, 1.0) * pow(br, 6.0) * 1.8; } outgoingLight = podWoda(outgoingLight, vSwiat, nM); }`,
  przed: 'float csM = 1.0;', koniec: 'gl_FragColor = vec4(gl_FragColor.rgb * uKryj, gl_FragColor.a * uKryj + (1.0 - uKryj) * (1.0 - csM) * 0.8);' };

// Mapa cieni z lampy: tylko ruchome postacie i rekwizyty, pokój jest już oświetlony w teksturach.
export class CienLampy {
  constructor() { const t = new THREE.DepthTexture(RC, RC, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(RC, RC, { depthTexture: t, depthBuffer: true, generateMipmaps: false }); U.uLampT.value = t; this.sc = new THREE.Scene(); this.sc.matrixWorldAutoUpdate = false; this.kam = new THREE.PerspectiveCamera(142, 1, 0.16, 5.5); this.pary = []; this.nr = 0; }
  ustaw(p) { U.uLampP.value.copy(p); this.kam.position.set(p.x, p.y, p.z); this.kam.up.set(0, 0, 1); this.kam.lookAt(p.x, 0, p.z); this.kam.updateMatrixWorld(true); this.kam.updateProjectionMatrix(); U.uLampM.value.multiplyMatrices(this.kam.projectionMatrix, this.kam.matrixWorldInverse); }
  // obiekt rzuca cień: jego bliźniak z materiałem głębi rysuje się oczami lampy
  dodaj(o, mat) { const m = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, mat, o.count) : new THREE.Mesh(o.geometry, mat); if (o.isInstancedMesh) m.instanceMatrix = o.instanceMatrix; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; this.sc.add(m); this.pary.push([o, m]); return m; }
  krok(renderer) {      // stale: w scenie cieni jest coś, co rysuje się bez bliźniaka (ludzie)
    let n = this.stale ? 1 : 0; for (const [o, m] of this.pary) { let w = o.visible; for (let p = o.parent; w && p; p = p.parent) w = p.visible; m.visible = w; if (w) { n++; m.matrixWorld.copy(o.matrixWorld); if (o.isInstancedMesh) m.count = o.count; } }
    if (!n && !this.byl) return; this.byl = n; const x = renderer.xr.enabled, t = renderer.getRenderTarget(), a = renderer.autoClear; renderer.xr.enabled = false; renderer.setRenderTarget(this.rt); renderer.autoClear = false; renderer.clear(true, true, false); if (n) renderer.render(this.sc, this.kam); renderer.setRenderTarget(t); renderer.xr.enabled = x; renderer.autoClear = a;
  }
}
export const GLEBIA = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
export function swiatla(L) { let n = 0; for (const [p, r, g, b] of L) { if (n >= 6) break; U.uSwP.value[n].copy(p); U.uSwK.value[n++].setRGB(r, g, b); } U.uSwN.value = n; }

// Zwykłe rekwizyty (czołg, łódka, narzędzia…) w tym samym świetle co postacie.
export function materialRzeczy({ map = null, normalMap = null, kolor = 0xffffff, sz = 0.6, vk = false, inst = false, meszek = 0, swieci = 0, side = THREE.FrontSide, wiatr = '' } = {}) {
  const d = {}; if (map) { d.MAPA = 1; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; } if (normalMap) { d.NORM = 1; normalMap.anisotropy = 2; } if (vk) d.VK = 1;
  return new THREE.ShaderMaterial({ side, defines: d, uniforms: { ...U, mapa: { value: map }, norma: { value: normalMap }, kolor: { value: new THREE.Color(kolor) }, sz: { value: sz }, swieci: { value: swieci } }, vertexShader: `varying vec3 vP, vN; varying vec2 vU; varying vec3 vK; uniform float uCzas;
    #ifdef VK
    attribute vec3 color;
    #endif
    void main(){ vU = uv; vK = vec3(1.0); mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vK *= instanceColor;
    #endif
    #ifdef VK
      vK *= color;
    #endif
      vec3 p = position; ${wiatr} vec4 w = M * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(M) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN; varying vec2 vU; varying vec3 vK; uniform sampler2D mapa, norma; uniform vec3 kolor; uniform float sz, swieci; ${DEKL_DZ}${DEKL}
    void main(){ vec3 a = kolor * vK, N = normalize(vN); if (!gl_FrontFacing) N = -N;
    #ifdef MAPA
      a *= texture2D(mapa, vU).rgb;
    #endif
    #ifdef NORM
      vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 q1 = cross(dy, N), q0 = cross(N, dx), T = q1 * ux.x + q0 * uy.x, B = q1 * ux.y + q0 * uy.y; float de = max(dot(T, T), dot(B, B)); float sk = de == 0.0 ? 0.0 : inversesqrt(de); vec3 n = texture2D(norma, vU).xyz * 2.0 - 1.0; N = normalize(T * n.x * sk - B * n.y * sk + N * n.z);
    #endif
      vec3 k = oswietl(vP, N, normalize(cameraPosition - vP), a, sz, 1.0, ${meszek.toFixed(2)}) + a * swieci; gl_FragColor = vec4(podWoda(pokaz(k), vP, N), 1.0);
      #include <colorspace_fragment>
    }` });
}
