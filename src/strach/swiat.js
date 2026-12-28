import * as THREE from 'three';
import { V } from '../matma.js';
import { SW } from '../pokoj.js';
import { uszum, ZAR } from '../szum.js';

// Wspólne światło i czary „Trybu strasznego”. Pokój ma światło wypieczone w teksturach (uLampa je przygasza), reszta to cztery światła punktowe;
// pierwsze z nich rzuca cienie postaci. Wszystko liczy się w układzie pokoju, więc działa też wtedy, gdy cały pokój się przechyla.
const RC = 1024;
export const U = uszum({
  uCzas: { value: 0 }, uAmbS: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSP: { value: Array.from({ length: 4 }, () => V(0, -50, 0)) }, uSK: { value: Array.from({ length: 4 }, () => new THREE.Color(0, 0, 0)) }, uSZ: { value: new THREE.Vector4(1, 1, 1, 1) },
  uCienM: { value: new THREE.Matrix4() }, uCienT: { value: null }, uCienS: { value: 0 }, uOdc: { value: new THREE.Color(1, 1, 1) },
  uPal: { value: -1 }, uZr: { value: V(5.6, 0.9, -0.4) }, uDym: { value: 0 }, uMgla: { value: 0 }, uMglaK: { value: new THREE.Color(0.1, 0.1, 0.12) },
  uTop: { value: 0 }, uMur: { value: 0 }, uSc0: { value: V(-99, -99, -99) }, uSc1: { value: V(99, 99, 99) }, uPok0: { value: V() }, uPok1: { value: V(6, 2.7, 4) }, uPlama: { value: new THREE.Vector4(0, 0, 0, 0) }, uPlamaD: { value: V() },
  uLampa: SW.uLampa,
});
export const DEKL = `uniform float uCzas, uDym, uMgla, uCienS; uniform vec3 uAmbS, uSP[4], uSK[4], uMglaK, uOdc; uniform vec4 uSZ; uniform mat4 uCienM; uniform highp sampler2DShadow uCienT; uniform sampler2D szum;
float cienS(vec3 P, vec3 N){ if (uCienS < 0.01) return 1.0; vec4 q = uCienM * vec4(P + N * 0.025, 1.0); if (q.w <= 0.05) return 1.0; vec3 c = q.xyz / q.w * 0.5 + 0.5; if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0; c.z -= 0.0012; float s = 0.0; const float e = ${(1.6 / RC).toFixed(6)};
  s += texture(uCienT, c); s += texture(uCienT, c + vec3(e, e * 0.4, 0.0)); s += texture(uCienT, c + vec3(-e * 0.4, e, 0.0)); s += texture(uCienT, c + vec3(-e, -e * 0.4, 0.0)); s += texture(uCienT, c + vec3(e * 0.4, -e, 0.0)); return mix(1.0, s * 0.2, uCienS); }
vec3 swiatlaS(vec3 P, vec3 N, float cs){ vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { if (uSK[i].r + uSK[i].b < 0.002) continue; vec3 d = uSP[i] - P; float r = dot(d, d); vec3 k = uSK[i] * max(0.0, dot(N, d) / sqrt(r + 1e-4) * 0.82 + 0.18) / (1.0 + r * uSZ[i]); s += i == 0 ? k * cs : k; } return s; }
vec3 mglaS(vec3 k, vec3 P){ if (uDym + uMgla < 0.001) return k; vec3 d = P - cameraPosition; float L = length(d), g = max(0.0, 0.5 * (max(0.0, P.y - 1.15) + max(0.0, cameraPosition.y - 1.15))); float n = 0.65 + 0.7 * texture2D(szum, P.xz * 0.13 + vec2(uCzas * 0.013, P.y * 0.2 - uCzas * 0.02)).r; return mix(uMglaK * (0.6 + 0.4 * n), k, exp(-(uDym * g * 0.75 + uMgla) * L * n)); }
`;

// ---------- pokój: spopielenie, topnienie, zaciskające się ściany ----------
const POLE = 'float poleOgnia(vec3 p){ return distance(p * vec3(1.0, 0.75, 1.0), uZr * vec3(1.0, 0.75, 1.0)) * 0.15 + (texture2D(szum, vec2(p.x + p.y * 0.6, p.z - p.y * 0.4) * 0.11).r - 0.5) * 0.42 + (texture2D(szum, vec2(p.x * 0.7 + p.y, p.z + p.y * 0.8) * 0.5).b - 0.5) * 0.12; }';
export const POKOJ = {
  uni: U, wDekl: 'uniform float uTop, uMur, uCzas; uniform vec3 uSc0, uSc1, uPok0, uPok1; uniform sampler2D szum; varying vec3 vOrg, vNr; varying float vMeb;\n', wKod: '', poczatek: '', przed: '', koniec: 'gl_FragColor *= uKryj;',
  dekl: DEKL + ZAR + `uniform float uPal, uTop; uniform vec3 uZr, uPok0, uPok1, uPlamaD; uniform vec4 uPlama; varying vec3 vOrg, vNr; varying float vMeb; ${POLE}\n`,
  swiatlo: `{ vec3 nM = normalize(vNr) * (gl_FrontFacing ? 1.0 : -1.0), aS = diffuseColor.rgb; vec2 nu = vOrg.xy + vOrg.zz * vec2(0.73, 0.41); float mokro = 0.0; vec3 zr = vec3(0.0);
    if (uTop > 0.0) { vec4 a = texture2D(szum, nu * vec2(0.9, 0.35) + vec2(0.0, uCzas * 0.012)), b = texture2D(szum, nu * vec2(0.9, 0.35) + vec2(0.035, uCzas * 0.012)), c = texture2D(szum, nu * vec2(0.9, 0.35) + vec2(0.0, 0.035 + uCzas * 0.012)); vec3 t1 = abs(nM.y) > 0.6 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-nM.z, 0.0, nM.x)), t2 = cross(nM, t1); nM = normalize(nM + (t1 * (a.r - b.r) + t2 * (a.r - c.r)) * 3.2 * uTop); mokro = uTop; aS *= mix(1.0, 0.72 + 0.4 * a.r, uTop); }
    if (uPal > -0.5) { float q = uPal - poleOgnia(vOrg), kom = texture2D(szum, nu * 0.55).g, dr = texture2D(szum, nu * 1.7).a, w = smoothstep(-0.10, 0.05, q); aS *= mix(vec3(1.0), vec3(0.62, 0.42, 0.26), smoothstep(-0.22, -0.02, q)); aS = mix(aS, aS * 0.05 + vec3(0.008) * dr, w);
      float brz = exp(-abs(q - 0.02) * 26.0) * (0.4 + 0.9 * dr), pek = (1.0 - smoothstep(0.02, 0.13, kom)) * w * exp(-max(q - 0.05, 0.0) * 1.6) * (0.6 + 0.4 * sin(uCzas * 2.3 + dr * 16.0 + vOrg.y * 5.0)); zr = zar(clamp(brz * 0.85 + pek * 0.62, 0.0, 1.0)) * (brz + pek) * 1.3; }
    if (uPlama.w > 0.0) { vec3 d = vSwiat - uPlama.xyz; float l = dot(d, uPlamaD), dl = length(uPlamaD), u = clamp(l / (dl * dl + 1e-4), 0.0, uPlama.w); float r = length(d - uPlamaD * u) + (texture2D(szum, vSwiat.xz * 0.9).r - 0.5) * 0.30 + (texture2D(szum, vSwiat.xz * 3.1).b - 0.5) * 0.10; float p = smoothstep(0.23, 0.08, r) * (0.72 + 0.28 * texture2D(szum, vSwiat.xz * 1.3).a) * step(0.5, -nM.y) * min(1.0, uPlama.w * 4.0); aS = mix(aS, vec3(0.045, 0.006, 0.004), p); mokro = max(mokro, p * 0.35); }
    float cs = cienS(vSwiat, nM); vec3 Vw = cameraPosition - vSwiat; float odl = length(Vw); Vw /= odl;
    // drobne ziarno z bliska, żeby rozmyta tekstura ze zdjęć nie wyglądała płasko (wykładzina, tynk, płyty)
    if (odl < 3.2) aS *= 1.0 + (texture2D(szum, nu * 5.3).r + texture2D(szum, nu * 13.0).a - 1.0) * 0.13 * (1.0 - odl / 3.2) * (1.0 - vMeb * 0.5);
    outgoingLight = aS * (uLampa * uOdc + swiatlaS(vSwiat, nM, cs) * 1.15);
    // ciemne, gładkie rzeczy (ekrany, plastik, lakier) odbijają lampy i trochę pokoju
    { float gl = vMeb * smoothstep(0.16, 0.03, dot(aS, vec3(0.333))); if (gl > 0.01) { vec3 Rr = reflect(-Vw, nM); float fr = 0.05 + 0.95 * pow(1.0 - max(dot(nM, Vw), 0.0), 5.0); vec3 od = uLampa * uOdc * mix(vec3(0.20, 0.19, 0.17), vec3(0.62, 0.60, 0.55), smoothstep(-0.2, 0.7, Rr.y)) * fr;
      for (int i = 0; i < 2; i++) { vec3 L = uSP[i] - vSwiat; float r = dot(L, L); od += uSK[i] * (pow(max(dot(Rr, L / sqrt(r)), 0.0), 90.0) * 0.9 + pow(max(dot(Rr, L / sqrt(r)), 0.0), 12.0) * 0.06) / (1.0 + r * uSZ[i]) * (i == 0 ? cs : 1.0); } outgoingLight += od * gl; } }
    if (mokro > 0.01) { vec3 Vv = normalize(cameraPosition - vSwiat); for (int i = 0; i < 2; i++) { vec3 L = uSP[i] - vSwiat; float r = dot(L, L); outgoingLight += uSK[i] * pow(max(dot(nM, normalize(L / sqrt(r) + Vv)), 0.0), 60.0) * 1.4 * mokro / (1.0 + r * uSZ[i]); } outgoingLight += vec3(0.9, 0.95, 1.0) * uLampa * mokro * (0.10 * pow(1.0 - max(dot(nM, Vv), 0.0), 3.0) + 0.45 * pow(max(dot(nM, normalize(vec3(0.2, 1.0, 0.1) + Vv)), 0.0), 40.0)); }
    outgoingLight = mglaS(outgoingLight + zr, vSwiat); }`,
  dopisz(s) {
    s.vertexShader = s.vertexShader.replace('vSwiat = transformed;', `vOrg = transformed; vNr = objectNormal; vMeb = step(uMur, cialo + 0.4);
      if (uTop > 0.0) { vec3 p = transformed; float n = texture2D(szum, p.xz * 0.17 + 0.31).r, m = texture2D(szum, vec2(p.x + p.z, p.y * 0.4) * 0.35).b, t = uTop;
        if (vMeb > 0.5) { vec3 c = pozaP.xyz, d = p - c; float h = max(p.y, 0.0), k = t * (0.45 + 0.75 * n); p.y = h * (1.0 - 0.62 * k) - t * 0.16 * m * smoothstep(0.1, 0.7, h); float r = 1.0 + k * (0.75 * exp(-h * 5.0) + 0.10); p.xz = c.xz + d.xz * r + (vec2(m, n) - 0.5) * 0.30 * t * smoothstep(0.0, 0.8, h); p.y = max(p.y, 0.004 + h * 0.02); }
        else if (p.y > 0.03) { float su = smoothstep(uPok1.y - 0.25, uPok1.y, p.y), sr = smoothstep(0.0, 1.6, min(min(p.x - uPok0.x, uPok1.x - p.x), min(p.z - uPok0.z, uPok1.z - p.z))); p.y -= t * (su * (0.10 + 0.55 * n * n) * (0.25 + 0.75 * sr) + (1.0 - su) * 0.10 * m * smoothstep(0.0, 1.0, p.y)); vec2 dosr = normalize(vec2(uPok0.x + uPok1.x, uPok0.z + uPok1.z) * 0.5 - p.xz); p.xz += dosr * t * (1.0 - su) * (0.05 + 0.32 * m * m) * smoothstep(0.0, 0.5, p.y) * smoothstep(0.0, 0.7, uPok1.y - p.y); }
        transformed = p; }
      { vec3 a = max(transformed - uSc1, vec3(0.0)), b = max(uSc0 - transformed, vec3(0.0)); if (a.x + a.y + a.z + b.x + b.y + b.z > 0.0) { vec3 g = max(transformed - uPok1, vec3(0.0)), e = max(uPok0 - transformed, vec3(0.0)); transformed = clamp(transformed, uSc0, uSc1) + step(1e-6, a) * (a * 0.004 + g) - step(1e-6, b) * (b * 0.004 + e); } }
      vSwiat = transformed;`);
    // tekstura spływa po ścianach: szukamy, skąd „przyjechał” dany punkt, i czytamy kolor stamtąd
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
vec4 kolM; if (uTop > 0.001) { vec3 n0 = abs(vNr); vec2 q = vec2(vOrg.x + vOrg.z, vOrg.y * 0.12); float k1 = texture2D(szum, q * 0.55).r, k2 = texture2D(szum, q * 1.9).b, sc = vMeb > 0.5 ? 0.10 : 0.62; vec3 d = n0.y > 0.6 ? vec3(k1 - 0.5, 0.0, texture2D(szum, vOrg.xz * 0.23).b - 0.5) * uTop * (vMeb > 0.5 ? 0.05 : 0.5) : vec3(0.0, min(uTop * sc * (k1 * k1 * 1.3 + 0.35 * k2), max(0.0, uPok1.y - vOrg.y) * 0.75), 0.0);
        vec3 px = dFdx(vOrg), py = dFdy(vOrg); vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); float A = dot(px, px), B = dot(px, py), C = dot(py, py), D = A * C - B * B, e = dot(d, px), f = dot(d, py); vec2 ab = D > 1e-14 ? vec2(e * C - f * B, f * A - e * B) / D : vec2(0.0); kolM = textureGrad(map, vMapUv + ux * ab.x + uy * ab.y, ux, uy); } else kolM = texture2D(map, vMapUv); diffuseColor *= kolM;
#endif
`);
  },
};

// ---------- materiał postaci i rzeczy (także ze szkieletem) ----------
export function materialS({ map = null, normalMap = null, kolor = 0xffffff, sz = 0.7, swieci = 0, vk = false, side = THREE.DoubleSide, uni = {}, wDekl = '', wierz = '', poSk = '', fDekl = '', frag = '', koniec = '' } = {}) {
  const d = {}; if (map) { d.MAPA = 1; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; } if (normalMap) d.NORM = 1; if (vk) d.VK = 1;
  return new THREE.ShaderMaterial({ side, defines: d, uniforms: { ...U, mapa: { value: map }, norma: { value: normalMap }, kolor: { value: new THREE.Color(kolor) }, sz: { value: sz }, swieci: { value: swieci }, uTnij: { value: new THREE.Vector4(0, 0, 0, -1) }, uZnik: { value: 0 }, ...uni }, vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    varying vec3 vP, vN, vO; varying vec2 vU; varying vec3 vK;
    #ifdef VK
    attribute vec3 color;
    #endif
    ${wDekl}
    void main(){ vU = uv; vK = vec3(1.0);
    #ifdef VK
      vK = color;
    #endif
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      vO = transformed; ${wierz}
      #include <skinning_vertex>
      mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix;
    #endif
      vec4 w = M * vec4(transformed, 1.0); vP = w.xyz; vN = normalize(mat3(M) * objectNormal); ${poSk} gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `varying vec3 vP, vN, vO; varying vec2 vU; varying vec3 vK; uniform sampler2D mapa, norma; uniform vec3 kolor; uniform vec4 uTnij; uniform float sz, swieci, uZnik; ${DEKL}${ZAR}${fDekl}
    void main(){ if (dot(uTnij.xyz, vP) < uTnij.w) discard; vec3 a = kolor * vK, N = normalize(vN), zr = vec3(0.0); float szo = sz, ao = 1.0;
    #ifdef MAPA
      a *= texture2D(mapa, vU).rgb;
    #endif
    #ifdef NORM
      { vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 q1 = cross(dy, N), q0 = cross(N, dx), T = q1 * ux.x + q0 * uy.x, B = q1 * ux.y + q0 * uy.y; float de = max(dot(T, T), dot(B, B)), sk = de == 0.0 ? 0.0 : inversesqrt(de); vec3 n = texture2D(norma, vU).xyz * 2.0 - 1.0; N = normalize(T * n.x * sk - B * n.y * sk + N * n.z); }
    #endif
      if (!gl_FrontFacing) N = -N;
      ${frag}
      vec3 Vv = normalize(cameraPosition - vP); float cs = cienS(vP, N); vec3 k = a * ao * (uAmbS * uLampa_ * (0.72 + 0.28 * N.y) + swiatlaS(vP, N, cs) * 1.15);
      float g = 2.0 / (szo * szo * szo * szo + 0.004) - 2.0; for (int i = 0; i < 3; i++) { if (uSK[i].r + uSK[i].b < 0.002) continue; vec3 L = uSP[i] - vP; float r = dot(L, L); L /= sqrt(r); vec3 H = normalize(L + Vv); k += uSK[i] * min(6.0, pow(max(dot(N, H), 0.0), g) * (g + 2.0) * 0.03) * max(dot(N, L), 0.0) * ao / (1.0 + r * uSZ[i]) * (i == 0 ? cs : 1.0); }
      float fr = pow(1.0 - max(dot(N, Vv), 0.0), 4.0); k += fr * uAmbS * uLampa_ * 0.22 * ao; k += zr + a * swieci;
      if (uZnik > 0.0) { float q = texture2D(szum, vec2(vP.x + vP.z, vP.y * 0.8) * 0.55).r * 0.75 + texture2D(szum, vP.xy * 1.9 + vP.z).a * 0.25, r = q - uZnik * 1.15 + 0.08; if (r < 0.0) discard; k += zar(exp(-r * 22.0)) * exp(-r * 14.0) * 1.2; }
      gl_FragColor = vec4(mglaS(k, vP), 1.0); ${koniec}
      #include <colorspace_fragment>
    }`.replace('uniform vec3 kolor;', 'uniform vec3 kolor; uniform float uLampa;').replaceAll('uLampa_', 'uLampa') });
}

// ---------- cienie rzucane przez pierwsze światło ----------
const GLEBIA = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
export class Cien {
  constructor() { const t = new THREE.DepthTexture(RC, RC, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(RC, RC, { depthTexture: t, depthBuffer: true, generateMipmaps: false }); U.uCienT.value = t; this.sc = new THREE.Scene(); this.sc.matrixWorldAutoUpdate = false; this.kam = new THREE.PerspectiveCamera(115, 1, 0.7, 9);      /* bliżej niż 0,7 m nic nie rzuca cienia: klosz lampy nie zasłania własnego światła */ this.pary = []; this.pokoj = true; }      // pokoj: czy meble i ściany rzucają cień (nie wtedy, gdy shader pokoju je odkształca)
  dodaj(o, mat = GLEBIA, pokoj = false) { let m; if (o.isSkinnedMesh) { m = new THREE.SkinnedMesh(o.geometry, mat); m.bind(o.skeleton, o.bindMatrix); m.bindMode = o.bindMode; } else if (o.isInstancedMesh) { m = new THREE.InstancedMesh(o.geometry, mat, o.count); m.instanceMatrix = o.instanceMatrix; } else m = new THREE.Mesh(o.geometry, mat); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; this.sc.add(m); this.pary.push([o, m, pokoj]); }
  ustaw(p, cel, kat = 115) { const k = this.kam; k.fov = kat; k.position.copy(p); k.up.set(0, 1, 0); if (Math.abs(cel.x - p.x) + Math.abs(cel.z - p.z) < 0.05) k.up.set(0, 0, 1); k.lookAt(cel); k.updateMatrixWorld(true); k.updateProjectionMatrix(); U.uCienM.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); }
  krok(renderer) {
    let n = 0; if (U.uCienS.value > 0.01) for (const [o, m, pk] of this.pary) { let w = o.visible && (!pk || this.pokoj); for (let p = o.parent; w && p; p = p.parent) w = p.visible; m.visible = w; if (w) { n++; m.matrixWorld.copy(o.matrixWorld); if (o.isInstancedMesh) m.count = o.count; if (o.isSkinnedMesh) m.bindMatrixInverse.copy(o.bindMatrixInverse); } }
    if (!n && !this.byl) return; this.byl = n; const x = renderer.xr.enabled, t = renderer.getRenderTarget(), a = renderer.autoClear; renderer.xr.enabled = false; renderer.setRenderTarget(this.rt); renderer.autoClear = false; renderer.clear(true, true, false); if (n) renderer.render(this.sc, this.kam); renderer.setRenderTarget(t); renderer.xr.enabled = x; renderer.autoClear = a;
  }
}
export { GLEBIA };
// światło nr i: miejsce, kolor × moc, jak szybko słabnie z odległością
export function swiatlo(i, p, r = 0, g = 0, b = 0, z = 1) { if (p) U.uSP.value[i].copy(p); U.uSK.value[i].setRGB(r, g, b); U.uSZ.value.setComponent(i, z); }
export const zgas = () => { for (let i = 0; i < 4; i++) swiatlo(i, null); U.uCienS.value = 0; };
