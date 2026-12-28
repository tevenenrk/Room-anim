import * as THREE from 'three';
import { SLONCE } from './dzungla.js';
import { szumTex } from './szum.js';

// Cieniowanie dinozaurów: słońce z cieniem i lekkim przenikaniem światła przez skórę, światło otoczenia i odbicia
// z prawdziwego widoku dżungli (jedna mała mapa sześcienna, zrobiona przy wczytywaniu), przyciemnione zagłębienia i mokre miejsca.
// Wszystko liczone jest w jednym przebiegu i z małą liczbą odczytów tekstur, żeby gogle nadążały.

// Cienie: 9 odczytów z wagami zamiast 17 – gładsze i tańsze. Dotyczy całej sceny.
{ const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = C.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'); if (a > 0 && b > a) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 tx = vec2(1.0) / shadowMapSize, uvC = shadowCoord.xy * shadowMapSize + 0.5, fc = fract(uvC), u0 = (floor(uvC) - 0.5) * tx; float zc = shadowCoord.z;
      vec3 r0 = vec3(texture2DCompare(shadowMap, u0 + vec2(-tx.x, -tx.y), zc), texture2DCompare(shadowMap, u0 + vec2(0.0, -tx.y), zc), texture2DCompare(shadowMap, u0 + vec2(tx.x, -tx.y), zc));
      vec3 r1 = vec3(texture2DCompare(shadowMap, u0 + vec2(-tx.x, 0.0), zc), texture2DCompare(shadowMap, u0, zc), texture2DCompare(shadowMap, u0 + vec2(tx.x, 0.0), zc));
      vec3 r2 = vec3(texture2DCompare(shadowMap, u0 + vec2(-tx.x, tx.y), zc), texture2DCompare(shadowMap, u0 + vec2(0.0, tx.y), zc), texture2DCompare(shadowMap, u0 + tx, zc));
      vec3 wx = vec3(1.0 - fc.x, 1.0, fc.x); shadow = (dot(r0, wx) * (1.0 - fc.y) + dot(r1, wx) + dot(r2, wx) * fc.y) * 0.25;
    ` + C.shadowmap_pars_fragment.slice(b); }

// wspólne dla obu zwierząt: otoczenie i pokój (uDach: 1 = pokój cały, 0 = rozebrany)
export const SK = { uOt: { value: null }, uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3(0.1, 0.1, 0.1)) }, uAmb: { value: 1.75 }, uOdb: { value: 1.2 }, uDach: { value: 1 }, uDet: { value: null }, uSzum: { value: null }, uSl: { value: SLONCE }, uPokS: { value: new THREE.Vector4(1.7, 0.17, 1.8, 3.1) } };      // uPokS: środek pokoju i połowy boków

// drobna skóra z bliska: kafelek z łuskami (R, G – nachylenie, B – wysokość)
function detal() {
  const n = 512, K = 26, H = new Float32Array(n * n); let s = 77; const los = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const warstwa = (K, moc, ost) => { const P = new Float32Array(K * K * 3); for (let i = 0; i < P.length; i++) P[i] = los(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * K, v = (j / n) * K, ci = u | 0, cj = v | 0; let d1 = 9, d2 = 9, w = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = (((cj + q + K) % K) * K + ((ci + p + K) % K)) * 3, x = ci + p + 0.5 + (P[k] - 0.5) * 0.8 - u, y = cj + q + 0.5 + (P[k + 1] - 0.5) * 0.8 - v, r = x * x + y * y; if (r < d1) { d2 = d1; d1 = r; w = P[k + 2]; } else if (r < d2) d2 = r; } const e = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * ost); H[j * n + i] += moc * (e * (2 - e)) * (0.65 + 0.5 * w); } };
  warstwa(K, 1, 1.9); warstwa(K * 3, 0.16, 1.4); const d = new Uint8Array(n * n * 4), h = (i, j) => H[((j + n) % n) * n + ((i + n) % n)], g = 5.2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (h(i - 1, j) - h(i + 1, j)) * g, y = (h(i, j - 1) - h(i, j + 1)) * g, l = 1 / Math.hypot(x, y, 1), k = (j * n + i) * 4; d[k] = 127.5 + 127.5 * x * l; d[k + 1] = 127.5 + 127.5 * y * l; d[k + 2] = Math.min(255, H[j * n + i] * 215); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// widok dżungli dookoła (raz, przy wczytywaniu): mapa odbić i 9 liczb na kolor opisujących miękkie światło z każdej strony
export function otoczenie(renderer, scene, widoczne, p) {
  const n = 64, rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), kam = new THREE.CubeCamera(0.3, 300, rt), byly = new Map(); kam.position.copy(p); for (const o of scene.children) { byly.set(o, o.visible); if (!o.isLight) o.visible = widoczne.includes(o); }
  const cien = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; scene.add(kam); kam.updateMatrixWorld(true); kam.update(renderer, scene); scene.remove(kam); renderer.shadowMap.enabled = cien; for (const [o, v] of byly) o.visible = v;
  const S = SK.uSH.value.map(() => [0, 0, 0]), b = new Uint16Array(n * n * 4), F = THREE.DataUtils.fromHalfFloat, d = new THREE.Vector3(); let W = 0;
  const kier = [(u, v) => d.set(1, -v, -u), (u, v) => d.set(-1, -v, u), (u, v) => d.set(u, 1, v), (u, v) => d.set(u, -1, -v), (u, v) => d.set(u, -v, 1), (u, v) => d.set(-u, -v, -1)];
  for (let f = 0; f < 6; f++) { renderer.readRenderTargetPixels(rt, 0, 0, n, n, b, f); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (2 * (i + 0.5)) / n - 1, v = (2 * (j + 0.5)) / n - 1, w = Math.pow(1 + u * u + v * v, -1.5); kier[f](u, v).normalize(); const { x, y, z } = d, B = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], k = (j * n + i) * 4; W += w; for (let q = 0; q < 9; q++) for (let c = 0; c < 3; c++) S[q][c] += Math.min(4, F(b[k + c])) * B[q] * w; } }
  // splot z kosinusem, od razu podzielony przez π: wynik to średnia jasność widziana przez powierzchnię
  const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25]; S.forEach((c, q) => SK.uSH.value[q].set(...c.map((x) => (x * 4 * Math.PI / W) * A[q]))); SK.uOt.value = rt.texture; renderer.resetState?.(); return rt;
}

const GLOWICA = `
  uniform samplerCube uOt; uniform sampler2D uSzum; uniform vec3 uSl; uniform vec4 uPokS; uniform vec3 uSH[9]; uniform float uAmb, uOdb, uDach; varying vec3 vSw;
  #ifdef SKORA
  uniform sampler2D uDet; uniform float uDetSk;
  #endif
  vec3 swOt(vec3 n){ return max(vec3(0.02), uSH[0] * 0.282095 + 0.488603 * (uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x) + 1.092548 * (uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[7] * n.x * n.z) + uSH[6] * 0.315392 * (3.0 * n.z * n.z - 1.0) + uSH[8] * 0.546274 * (n.x * n.x - n.y * n.y)); }
  vec3 zgas(vec3 c, float k){ return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, k); }`;
const SWIATLO = `
  { vec3 Vk = normalize(vViewPosition), nW = inverseTransformDirection(normal, viewMatrix), gN = normalize(vNormal); float NV = saturate(dot(normal, Vk)), ro = material.roughness;
    #if NUM_DIR_LIGHTS > 0
      vec3 L = directionalLights[0].direction, Lc = directionalLights[0].color; float ci = 1.0, NL = dot(normal, L);
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if (receiveShadow && dot(gN, L) > -0.08) { DirectionalLightShadow cs = directionalLightShadows[0]; ci = getShadow(directionalShadowMap[0], cs.shadowMapSize, cs.shadowIntensity, cs.shadowBias, cs.shadowRadius, vDirectionalShadowCoord[0]); }
      #endif
      // plamy słońca spod koron: ten sam wzór co na ziemi i roślinach, więc przesuwają się po idącym zwierzęciu
      float odl = length(max(abs(vSw.xz - uPokS.xy) - uPokS.zw, 0.0)); if (odl > 1.0) { vec2 cs = (vSw.xz - uSl.xz / uSl.y * vSw.y) * 0.052; float ko = smoothstep(0.40, 0.60, textureLod(uSzum, cs, 0.5).r * 0.7 + textureLod(uSzum, cs * 3.1, 1.0).b * 0.3); ci *= mix(1.0, 0.22 + 0.78 * mix(ko, 1.0, smoothstep(7.0, 15.0, vSw.y) * 0.8), smoothstep(1.0, 5.0, odl)); }
      ci *= smoothstep(-0.08, 0.12, dot(gN, L)); vec3 owi = vec3(0.26, 0.10, 0.05) * (1.0 + mok), cz = mix(vec3(pow(ci, 0.72), ci, ci * ci * 0.3 + ci * 0.7), vec3(ci), abs(2.0 * ci - 1.0));
      reflectedLight.directDiffuse = Lc * cz * saturate((NL + owi) / (1.0 + owi)) * BRDF_Lambert(material.diffuseColor);
      reflectedLight.directSpecular = Lc * ci * saturate(NL) * BRDF_GGX(L, Vk, normal, material) * mix(0.55, 1.0, ao);
    #endif
    float wP = smoothstep(3.9, 2.5, vSw.x) * uDach; vec3 am = zgas(swOt(nW), 0.62) * uAmb + vec3(0.60, 0.53, 0.44) * smoothstep(-0.35, 1.0, dot(nW, vec3(-0.86, 0.34, 0.38))) * smoothstep(26.0, 6.0, vSw.x);     // drugi składnik: blask odbity od jasnych ścian pokoju
    vec3 pk = vec3(0.46, 0.415, 0.36) * (0.72 + 0.28 * nW.x) + am * vec3(0.30) * smoothstep(-0.2, 1.0, nW.x); am = mix(am, pk, wP);
    vec3 al = material.diffuseColor, aoK = max(vec3(ao), ((ao * (2.0404 * al - 0.3324) + (-4.7951 * al + 0.6417)) * ao + (2.7552 * al + 0.6903)) * ao);
    reflectedLight.indirectDiffuse = am * al * aoK;
    vec3 oW = inverseTransformDirection(reflect(-Vk, normal), viewMatrix); float oZ = saturate(pow(NV + ao, exp2(-16.0 * ro - 1.0)) - 1.0 + ao); vec3 od = textureLod(uOt, oW, 1.0 + ro * 5.2).rgb * uOdb; od = mix(zgas(od, 0.7), pk * 0.9, wP * 0.8);
    #ifdef OKO
      od *= 0.62 * smoothstep(0.85, 0.15, oW.y);
    #endif
    reflectedLight.indirectSpecular = od * oZ * EnvironmentBRDF(normal, Vk, material.specularColor, material.specularF90, ro);
  }`;
// rodzaj: 'skora' (tekstury), 'twarde' (zęby i pazury, kolor w wierzchołkach), 'oko'
export function material(rodzaj, o = {}) {
  SK.uDet.value ??= detal(); SK.uSzum.value ??= szumTex(); const { orm, skala = 1, ...r } = o, m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1, ...r }); if (orm) m.roughnessMap = orm; m.defines = { ...m.defines, [rodzaj.toUpperCase()]: 1 }; m.customProgramCacheKey = () => 'dino-' + rodzaj;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SK, { uDetSk: { value: skala } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;').replace('#include <project_vertex>', '#include <project_vertex>\nvSw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let f = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + GLOWICA);
    if (rodzaj === 'skora') {
      f = f.replace('#include <roughnessmap_fragment>', 'vec3 orm = texture2D(roughnessMap, vRoughnessMapUv).rgb, det = texture2D(uDet, vNormalMapUv * uDetSk).rgb; float ao = orm.r, mok = orm.b, roughnessFactor = orm.g; det.xy = (det.xy * 2.0 - 1.0) * (1.0 - mok); diffuseColor.rgb *= mix(0.80 + 0.36 * det.z, 1.0, mok); roughnessFactor = clamp(roughnessFactor + 0.10 - 0.18 * det.z * (1.0 - mok), 0.12, 1.0); { float bl = smoothstep(0.75, 0.0, vSw.y + (det.z - 0.5) * 0.35) * (1.0 - mok); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.47, 0.35), bl * 0.7); }')      // błoto na stopach
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy = mapN.xy * normalScale + det.xy * 0.62; normal = normalize(tbn * mapN);');
    } else f = f.replace('#include <roughnessmap_fragment>', rodzaj === 'oko' ? 'float mok = 1.0, ao = 0.55 + 0.45 * smoothstep(0.75, -0.1, inverseTransformDirection(normalize(vNormal), viewMatrix).y), roughnessFactor = roughness;' : 'float mok = 0.5, ao = 0.42, roughnessFactor = roughness; diffuseColor.rgb *= vec3(0.78, 0.72, 0.60);');
    s.fragmentShader = f.replace('#include <lights_fragment_begin>', SWIATLO).replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
  }; return m;
}
