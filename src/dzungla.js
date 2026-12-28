import * as THREE from 'three';
import { V, clamp, gl, zak, szum1 } from './matma.js';
import { szumTex, ADD } from './szum.js';

// Prehistoryczna dżungla dookoła pokoju: teren, rośliny w paczkach (InstancedMesh), niebo z wulkanem, smugi światła i pterozaury.
export const SLONCE = V(0.70, 0.66, 0.27).normalize();
const MGLA = new THREE.Color(0xa3bba4), PI2 = Math.PI * 2;
const los = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// polana: pas, którym chodzą dinozaury, zostaje bez drzew
let X0 = -0.17, X1 = 3.57, Z0 = -2.97, Z1 = 3.31, SX = 1.7, SZ = 0.17;
// obrys pokoju z grubością ścian; wywołać przed zbudowaniem dżungli
export const ustawObszar = ([a, b, c, d]) => { [X0, X1, Z0, Z1] = [a, b, c, d]; SX = (a + b) / 2; SZ = (c + d) / 2; };
export const odPokoju = (x, z) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z0 - z, 0, z - Z1));
const polana = (x, z) => { const a = x > 2 ? Math.max(0, Math.abs(z + 0.3) - 3.6 - Math.max(0, x - 6) * 0.10) + Math.max(0, x - 24) : 9, b = Math.max(0, Math.abs(x - 12.5) - 3.4) + Math.max(0, Math.abs(z) - 26); const w = x > 8 ? Math.max(0, Math.abs(Math.atan2(z + 0.4, x - 1.5) + 0.30) - 0.13) * 20 : 9; return Math.min(a, b, w); };
export function teren(x, z) {
  const d = odPokoju(x, z), k = zak(2.5, 14, d); let y = -0.05 * zak(0, 0.4, d); y += k * (0.45 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) + 0.22 * Math.sin(x * 0.47 + z * 0.39)) + 0.03 * zak(0.5, 3, d) * Math.sin(x * 1.7 + z) * Math.sin(z * 1.9 - x * 0.6); return y + 3.2 * zak(26, 62, d) * (0.6 + 0.4 * Math.sin(Math.atan2(z, x) * 5));
}

const G2 = (a, b) => `vec2(${a.toFixed(4)}, ${b.toFixed(4)})`;
const NIEBO = `
  float fz(vec2 p){ return texture2D(szum, p).r; }
  vec3 niebo(vec3 d){
    float az = atan(d.z, d.x), el = asin(clamp(d.y, -1.0, 1.0)), s = max(0.0, dot(d, uS));
    vec3 k = mix(vec3(0.70, 0.79, 0.70), vec3(0.13, 0.34, 0.60), pow(clamp(el / 1.25, 0.0, 1.0), 0.55));
    k += vec3(1.0, 0.74, 0.42) * (pow(s, 9.0) * 0.16 + pow(s, 80.0) * 0.5) + vec3(1.0, 0.95, 0.85) * smoothstep(0.9990, 0.9996, s) * 5.0;
    vec2 c = d.xz / (d.y + 0.16) * 0.055; float n = fz(c + fz(c * 2.1) * 0.03) * 0.62 + fz(c * 2.7 + 0.3) * 0.28 + texture2D(szum, c * 7.0).a * 0.13; float o = smoothstep(0.50, 0.76, n) * smoothstep(0.03, 0.3, el);
    float g = smoothstep(0.5, 0.85, fz(c + uS.xz * 0.012) ); k = mix(k, mix(vec3(1.02, 0.99, 0.93), vec3(0.60, 0.67, 0.70), g) * (1.0 + 0.5 * pow(s, 4.0)), o * 0.88);
    // wulkan
    float a = az + 0.30, x = abs(a), h = 0.36 * pow(max(0.0, 1.0 - x / 0.62), 1.55); h = min(h, 0.315 + 0.006 * sin(a * 210.0)) + (texture2D(szum, vec2(a * 1.9, 0.2)).r - 0.5) * 0.022 * smoothstep(0.5, 0.2, x);
    { vec2 q = vec2(a - (el - 0.31) * 0.75 - (fz(vec2(el * 0.9, 0.37)) - 0.5) * 0.16, el - 0.30); float w = 0.024 + q.y * 0.36, r = 1.0 - abs(q.x) / w, n2 = fz(vec2(a * 1.3, el * 1.1)) * 0.6 + fz(vec2(a * 3.7 + 0.2, el * 3.1)) * 0.4; float dym = smoothstep(0.0, 0.55, r * (0.45 + 1.1 * n2)) * smoothstep(-0.02, 0.02, q.y) * smoothstep(0.62, 0.18, q.y); k = mix(k, mix(vec3(0.40, 0.38, 0.37), vec3(0.86, 0.80, 0.72), clamp(n2 * 1.5 - 0.35 + q.x * -3.0, 0.0, 1.0)), dym * 0.85); k += vec3(1.0, 0.33, 0.06) * exp(-max(0.0, q.y) * 38.0) * exp(-a * a * 1100.0) * 0.8 * step(-0.02, q.y); }
    if (el < h) { float r = texture2D(szum, vec2(a * 5.0 + el * 2.2 * sign(a), el * 1.1)).r, l = smoothstep(0.35, 0.65, r + a * 0.5); vec3 v = mix(vec3(0.17, 0.22, 0.25), vec3(0.42, 0.42, 0.38), l); v = mix(v, vec3(0.80, 0.85, 0.76), 0.12 + 0.55 * smoothstep(0.16, 0.0, el)); float zl = smoothstep(0.018, 0.0, abs(a - 0.012 - 0.03 * sin(el * 44.0) * (0.32 - el) * 4.0) - 0.0015) * smoothstep(0.17, 0.30, el); k = v + vec3(1.0, 0.28, 0.04) * zl * 0.75; }
    // coraz bliższe linie dżungli
    for (int i = 0; i < 4; i++) { float f = float(i), sk = 1.0 + f * 0.8, u = az / 6.28318; float hh = 0.105 - f * 0.020 + (fz(vec2(floor(sk * 2.0) * u, 0.13 + f * 0.21)) - 0.5) * 0.09; float kor = texture2D(szum, vec2(u * (10.0 + 6.0 * f), 0.4 + f * 0.17)).r, dr = texture2D(szum, vec2(u * (34.0 + 14.0 * f), el * 2.0 + f)).a; hh += (kor - 0.5) * 0.055 + (dr - 0.5) * 0.02;
      if (el < hh) { float w = (hh - el), n3 = texture2D(szum, vec2(u * (22.0 + 9.0 * f), el * (4.0 + f))).g; vec3 z = mix(vec3(0.10, 0.17, 0.08), vec3(0.32, 0.42, 0.16), smoothstep(0.035, 0.0, w) * 0.7 + n3 * 0.35); k = mix(z, vec3(0.70, 0.79, 0.68), clamp(0.66 - f * 0.17 + smoothstep(0.02, 0.10, w) * 0.22, 0.0, 0.92)); } }
    return k; }`;

export class Dzungla {
  constructor(scene) { this.g = new THREE.Group(); this.g.name = 'dzungla'; this.g.visible = false; scene.add(this.g); this.czas = 0; this.poryw = 0; this.uni = { uT: { value: 0 }, uWiatr: { value: 1 }, uS: { value: SLONCE }, uGn: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 1)) }, szum: { value: szumTex() } }; }

  rosliny(s, mapa, lisc) {
    const m = new THREE.MeshBasicMaterial({ map: mapa, side: lisc ? THREE.DoubleSide : THREE.FrontSide, alphaTest: lisc ? 0.42 : 0, fog: true });
    // brzegi liści wygładza antyaliasing obrazu (alfa jako pokrycie próbek), zamiast ząbków; alfa obrazu zostaje bez zmian
    if (lisc) Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.onBeforeCompile = (o) => {
      Object.assign(o.uniforms, this.uni); o.vertexShader = o.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 cechy; uniform float uT, uWiatr; uniform vec4 uGn[10]; uniform vec3 uS; uniform sampler2D szum; varying vec3 vL; varying float vPrz;`).replace('#include <project_vertex>', `
        vec4 w = instanceMatrix * vec4(transformed, 1.0); vec3 b = instanceMatrix[3].xyz; float wy = max(0.0, w.y - b.y), t = cechy.y, f = dot(b.xz, vec2(0.7, 0.9));
        vec2 wi = vec2(sin(uT * 0.9 + f * 0.25 + wy * 0.12), cos(uT * 0.7 + f * 0.31)) * 0.5 + vec2(sin(uT * 2.3 + w.x * 0.8 + w.y), cos(uT * 2.7 + w.z * 0.9)) * 0.35; w.xz += wi * uWiatr * (t * 0.13 + wy * wy * 0.00045); w.y += sin(uT * 1.9 + w.x * 1.1 + w.z) * 0.05 * t * uWiatr;
        #ifdef NISKIE
        for (int i = 0; i < 10; i++) { vec4 g = uGn[i]; vec2 d = w.xz - g.xz; float l = length(d), q = 1.0 - smoothstep(g.w * 0.55, g.w * 1.25, l), nad = smoothstep(-0.35, 0.25, w.y - g.y); q *= nad; w.xz += d / max(l, 0.05) * q * min(wy, 1.0) * 0.75; w.y = mix(w.y, min(w.y, max(b.y + wy * 0.22, g.y)), q); }
        #endif
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        vec3 n = normalize(mat3(instanceMatrix) * normal); float nl = dot(n, uS); ${lisc ? 'vPrz = pow(max(0.0, dot(normalize(w.xyz - cameraPosition), uS)), 3.0); float sw = max(nl, 0.0) * 0.85 + max(-nl, 0.0) * 0.5 + 0.22;' : 'vPrz = 0.0; float sw = max(nl, 0.0);'}
        vec2 cs = (w.xz - uS.xz / uS.y * w.y) * 0.052; float kor = smoothstep(0.40, 0.60, textureLod(szum, cs, 1.0).r * 0.7 + textureLod(szum, cs * 3.1, 1.0).b * 0.3); kor = mix(kor, 1.0, smoothstep(7.0, 15.0, w.y) * 0.8); vPrz *= kor;
        vec3 h = fract(sin(vec3(dot(b.xz, vec2(12.9, 78.2)), dot(b.xz, vec2(39.3, 11.1)), dot(b.xz, vec2(73.1, 52.7)))) * 4371.5); vec3 od = ${lisc ? 'mix(vec3(0.66, 0.55, 0.42), vec3(0.44, 0.58, 0.46), h.x) * (0.62 + 0.55 * h.y); od = mix(od, vec3(0.95, 0.62, 0.36) * 0.8, step(0.93, h.z) * t)' : 'vec3(0.85)'};
        float dol = mix(0.42, 1.0, smoothstep(0.0, ${lisc ? '1.1' : '2.5'}, wy));
        vL = od * dol * cechy.x * (vec3(1.0, 0.88, 0.64) * sw * 3.4 * (0.12 + 0.88 * kor) + mix(vec3(0.20, 0.25, 0.13), vec3(0.44, 0.60, 0.70), n.y * 0.5 + 0.5) * 0.85);`);
      o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vPrz;').replace('#include <opaque_fragment>', `outgoingLight = diffuseColor.rgb * vL; ${lisc ? 'outgoingLight += diffuseColor.rgb * vec3(1.7, 1.6, 0.4) * vPrz * vL.g * 0.9;' : ''}\n#include <opaque_fragment>`);
    };
    if (s) m.defines = { NISKIE: 1 }; m.customProgramCacheKey = () => 'ros' + !!s + !!lisc; return m;
  }

  zbuduj(gltf, renderer) {
    this.niebo(renderer); const M = {}, sc = gltf.scene; let ziemia; sc.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; g.setAttribute('cechy', g.attributes.color || new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1).map((x, i) => (i % 3 ? 0 : 1)), 3)); M[o.name] = o; if (o.name === 'ziemia') ziemia = o.material.map; });
    const lisc = M.paproc_L.material.map, kora = M.skala_P.material.map; for (const t of [lisc, kora, ziemia]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; } this.pokrycie(lisc);
    const mat = { L0: this.rosliny(0, lisc, 1), L1: this.rosliny(1, lisc, 1), P0: this.rosliny(0, kora, 0), P1: this.rosliny(1, kora, 0) };
    this.teren(ziemia); const r = los(4711), zajete = [], P = {};
    const KX = (X1 - X0) / 2 + 0.33, KZ = (Z1 - Z0) / 2 - 0.14, siej = (n, ile, dMin, dMax, odl, sk, war, zagl = 0) => { P[n] ||= []; let i = 0, prob = 0; while (i < ile && prob++ < ile * 60) { const a = r() * PI2, d = dMin + Math.pow(r(), 0.72) * (dMax - dMin), x = SX + Math.cos(a) * (d + KX), z = SZ + Math.sin(a) * (d + KZ); if (odPokoju(x, z) < dMin * 0.8 || !war(x, z)) continue; if (odl && zajete.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + odl)) continue; if (odl) zajete.push([x, z, odl]); const s = sk[0] + r() * (sk[1] - sk[0]); P[n].push([x, teren(x, z) - zagl * s, z, s, r() * PI2, (r() - 0.5) * 0.12]); i++; } };
    const las = (m) => (x, z) => polana(x, z) > m;
    siej('olbrzym1', 13, 7, 40, 1.9, [0.8, 1.15], las(1.6), 0.1); siej('olbrzym2', 15, 9, 46, 1.9, [0.8, 1.2], las(1.8), 0.1); siej('olbrzym1', 16, 26, 56, 1.2, [0.8, 1.3], las(0.5), 0.1); siej('drzewiasta2', 46, 22, 50, 0.7, [0.9, 1.5], las(0.2)); siej('drzewiasta1', 34, 3.2, 26, 1.1, [0.75, 1.15], las(0.9)); siej('drzewiasta2', 36, 4, 36, 1.2, [0.8, 1.2], las(1.1)); siej('sagowiec', 38, 2.2, 24, 0.8, [0.7, 1.25], las(0.4)); siej('kloda', 5, 5, 20, 1.5, [0.8, 1.1], las(0.4)); siej('skala', 22, 3, 30, 0.8, [0.3, 1.5], las(0), 0.35); siej('wielki', 100, 1.4, 20, 0.5, [0.7, 1.35], las(0.2)); siej('skrzyp', 70, 2.5, 26, 0.3, [0.7, 1.4], las(0.3)); siej('paproc', 270, 0.9, 26, 0.25, [0.6, 1.4], las(-1)); siej('kepa', 1300, 0.35, 24, 0, [0.35, 0.95], las(-1));
    // parę roślin zawsze stoi w kadrze: po bokach wyrwy
    for (const [n, x, z, s, a] of [['drzewiasta2', 8.6, -6.2, 1.05, 0.4], ['drzewiasta1', 7.4, 4.6, 1.1, 2], ['drzewiasta2', 19, -5.9, 1.25, 1], ['olbrzym2', 24, -8.4, 1.1, 1], ['olbrzym1', 20.5, 7.2, 1.15, 3], ['sagowiec', 6.2, -4.6, 1.1, 1.2], ['wielki', 5.6, 3.9, 1.2, 0.3], ['wielki', 4.6, -4.2, 1, 2], ['paproc', 4.5, 1.9, 1.1, 1], ['paproc', 5.0, -2.5, 1.2, 4], ['skrzyp', 8.0, 3.7, 1.2, 0], ['kloda', 18, -4.9, 1, 1.2]]) P[n].push([x, teren(x, z), z, s, a, 0]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), NISKIE = { paproc: 1, kepa: 1, wielki: 1, skrzyp: 1, sagowiec: 1 }; this.paczki = []; this.trojkaty = 0;
    for (const n in P) for (const cz of ['L', 'P']) { const zr = M[n + '_' + cz]; if (!zr) continue; const S = [[], [], [], []]; for (const p of P[n]) S[(Math.round(Math.atan2(p[2] - SZ, p[0] - SX) / (Math.PI / 2)) + 4) % 4].push(p);
      for (const L of S) { if (!L.length) continue; L.sort((a, b) => odPokoju(a[0], a[2]) - odPokoju(b[0], b[2])); const im = new THREE.InstancedMesh(zr.geometry, mat[cz + (NISKIE[n] ? 1 : 0)], L.length); L.forEach((p, i) => { m4.compose(V(p[0], p[1], p[2]), q.setFromEuler(e.set(p[5], p[4], p[5] * 0.7)), V(p[3], p[3] * (0.9 + 0.2 * r()), p[3])); im.setMatrixAt(i, m4); }); im.computeBoundingSphere(); im.name = n + cz; im.renderOrder = cz === 'P' ? 1 : 2; this.g.add(im); this.paczki.push(im); this.trojkaty += (zr.geometry.index.count / 3) * L.length; } }
    this.smugi(); this.pterozaury(); return this;
  }
  // mniej roślin na słabszym sprzęcie: znikają najdalsze
  gestosc(u) { for (const im of this.paczki) { im.userData.ile ??= im.count; im.count = Math.ceil(im.userData.ile * u); } }
  // zachowaj gęstość liści w mniejszych poziomach tekstury (inaczej z daleka rośliny znikają)
  pokrycie(t) { const im = t.image, W = im.width, c = document.createElement('canvas'), mm = []; let w = W; while (w >= 1) { c.width = c.height = w; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, w, w); g.drawImage(mm.length ? mm[mm.length - 1].c : im, 0, 0, w, w); const d = g.getImageData(0, 0, w, w), k = 1 + mm.length * 0.17; if (mm.length) for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.min(255, d.data[i] * k); const c2 = document.createElement('canvas'); c2.width = c2.height = w; c2.getContext('2d').putImageData(d, 0, 0); mm.push({ data: new Uint8Array(d.data.buffer), width: w, height: w, c: mm.length ? c2 : im }); w = w >> 1; }
    // kolor pod przezroczystością bierzemy z najbliższych liści, żeby nie było ciemnych obwódek
    for (const o of mm) { const d = o.data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } if (n) { r /= n; g /= n; b /= n; } for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) { d[i] = r; d[i + 1] = g; d[i + 2] = b; } }
    const dt = new THREE.DataTexture(mm[0].data, W, W, THREE.RGBAFormat); dt.colorSpace = THREE.SRGBColorSpace; dt.mipmaps = mm.map(({ data, width, height }) => ({ data, width, height })); dt.generateMipmaps = false; dt.minFilter = THREE.LinearMipmapLinearFilter; dt.magFilter = THREE.LinearFilter; dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.anisotropy = 4; dt.flipY = false; dt.needsUpdate = true; t.source = dt.source; t.isDataTexture = true; Object.assign(t, { mipmaps: dt.mipmaps, generateMipmaps: false, minFilter: dt.minFilter, needsUpdate: true }); }

  teren(mapa) {
    const R = [0, 1.5, 3, 4.2, 5.4, 6.6, 8, 9.6, 11.5, 13.5, 16, 19, 23, 28, 34, 42, 52, 66, 90], N = 72, p = [], u = [], I = []; R.forEach((d) => { for (let i = 0; i <= N; i++) { const a = (i / N) * PI2, x = SX + Math.cos(a) * d, z = SZ + Math.sin(a) * d; p.push(x, teren(x, z) - (odPokoju(x, z) < 0.05 ? 0.06 : 0), z); u.push(x / 2.6, z / 2.6); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ map: mapa }); m.onBeforeCompile = (o) => { Object.assign(o.uniforms, this.uni); o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz; vY = position.y;'); o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D szum; uniform vec3 uS; varying vec2 vXZ; varying float vY;').replace('#include <map_fragment>', `#include <map_fragment>
      { float a = texture2D(szum, vXZ * 0.043).r, b = texture2D(szum, vXZ * 0.21 + 0.3).b; diffuseColor.rgb *= 0.55 + 0.85 * a; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 1.12, 0.50), smoothstep(0.42, 0.62, b * 0.6 + a * 0.4)); vec3 dal = texture2D(map, vMapUv * 0.23).rgb; diffuseColor.rgb *= 0.75 + dal * 3.0; float od = length(vXZ - ${G2(SX, SZ)}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.15, 0.045) * (0.6 + a), smoothstep(16.0, 34.0, od)); vec2 cs = (vXZ - uS.xz / uS.y * vY) * 0.052; float kor = smoothstep(0.40, 0.60, texture2D(szum, cs).r * 0.7 + texture2D(szum, cs * 3.1).b * 0.3); kor = mix(1.0, 0.30 + 0.70 * kor, smoothstep(1.0, 5.0, length(max(abs(vXZ - ${G2(SX, SZ)}) - ${G2((X1 - X0) / 2 - 0.07, (Z1 - Z0) / 2 - 0.04)}, 0.0)))); diffuseColor.rgb *= kor; }`); };
    const o = new THREE.Mesh(g, m); o.name = 'teren'; o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = 3; this.g.add(o); this.grunt = o;
  }

  niebo(r) {
    const W = 4096, H = 1024, rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }), s = new THREE.Scene(), k = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new THREE.ShaderMaterial({ uniforms: this.uni, depthTest: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2D szum; uniform vec3 uS; varying vec2 vU; ${NIEBO} void main(){ float a = (vU.x - 0.5) * 6.28318, e = -0.14 + vU.y * 1.71; gl_FragColor = vec4(sqrt(clamp(niebo(vec3(cos(e) * cos(a), sin(e), cos(e) * sin(a))) * 0.5, 0.0, 1.0)), 1.0); }` }); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
    const xr = r.xr.enabled, tm = r.toneMapping, st = r.getRenderTarget(); r.xr.enabled = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(s, k); r.setRenderTarget(st); r.xr.enabled = xr; r.toneMapping = tm;
    const d = new THREE.Mesh(new THREE.SphereGeometry(170, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { mapa: { value: rt.texture } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + vec3(cameraPosition.x, 0.0, cameraPosition.z), 1.0); gl_Position = p; }', fragmentShader: 'uniform sampler2D mapa; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 k = texture2D(mapa, vec2(atan(d.z, d.x) / 6.28318 + 0.5, clamp((asin(d.y) + 0.14) / 1.71, 0.002, 0.998))).rgb; gl_FragColor = vec4(k * k * 2.0, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); d.frustumCulled = false; d.renderOrder = 4; d.name = 'niebo'; this.g.add(d); this.rt = rt;
  }

  smugi() {      // smugi słońca między koronami
    const p = [], u = [], g = new THREE.BufferGeometry(), r = los(99), bok = V().crossVectors(SLONCE, V(0, 1, 0)).normalize(); for (let i = 0; i < 12; i++) { const x = 6 + r() * 14, z = -9 + r() * 18, c = V(x, 0, z), h = V(x, 0, z).addScaledVector(SLONCE, 15), w = 0.35 + r() * 0.9, f = r(); const Q = [[c, -w, 0], [c, w, 0], [h, w * 0.7, 1], [c, -w, 0], [h, w * 0.7, 1], [h, -w * 0.7, 1]]; for (const [b, s, t] of Q) { p.push(b.x + bok.x * s, b.y + bok.y * s, b.z + bok.z * s); u.push(s > 0 ? 1 : 0, t, f); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv3', new THREE.Float32BufferAttribute(u, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: this.uni, vertexShader: 'attribute vec3 uv3; varying vec3 vU; varying float vD; void main(){ vU = uv3; vec4 p = viewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float uT; varying vec3 vU; varying float vD; void main(){ float a = sin(3.14159 * vU.x); a *= a * smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.5, vU.y) * (0.6 + 0.4 * sin(uT * 0.4 + vU.z * 40.0)) * smoothstep(3.0, 9.0, vD); gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * a * 0.085, 0.0); }' })); m.frustumCulled = false; m.renderOrder = 20; this.g.add(m);
  }

  pterozaury() {   // stado krążące nad lasem; skrzydła machają w shaderze
    const p = [], I = [], add = (...L) => { const b = p.length / 4; for (const q of L) p.push(...q); return b; }; for (const s of [1, -1]) { const b = add([0, 0, 0.5, 0], [0, 0, -0.7, 0], [s * 1.0, 0.05, 0.62, 0.35], [s * 0.9, 0, -0.45, 0.35], [s * 2.3, 0, 0.30, 0.8], [s * 1.9, 0, -0.35, 0.7], [s * 3.4, 0, -0.55, 1]); I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5, b + 4, b + 6, b + 5); }
    { const b = add([0, 0.16, 0.3, 0], [0.16, 0, 0.1, 0], [-0.16, 0, 0.1, 0], [0, -0.16, 0.1, 0], [0, 0, -1.2, 0], [0, 0.12, 1.15, 0], [0, 0.0, 2.3, 0], [0, 0.42, 0.75, 0], [0.09, 0.05, 1.15, 0], [-0.09, 0.05, 1.15, 0]); I.push(b, b + 1, b + 4, b, b + 4, b + 2, b + 1, b + 3, b + 4, b + 3, b + 2, b + 4, b, b + 5, b + 1, b, b + 2, b + 5, b + 1, b + 8, b + 3, b + 2, b + 3, b + 9, b + 8, b + 5, b + 6, b + 9, b + 6, b + 5, b + 8, b + 6, b + 9, b + 5, b + 7, b); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('poz', new THREE.Float32BufferAttribute(p, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(p.length / 4 * 3), 3)); g.setIndex(I); const r = los(5), f = []; for (let i = 0; i < 7; i++) f.push(r(), r(), r(), r()); g.setAttribute('los', new THREE.InstancedBufferAttribute(new Float32Array(f), 4)); g.instanceCount = 7;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.uni, vertexShader: `attribute vec4 poz, los; uniform float uT; varying float vJ; void main(){ float R = 22.0 + los.x * 26.0, w = (3.2 + los.y * 1.8) / R * (los.z > 0.3 ? 1.0 : -1.0), a = uT * w + los.y * 6.28; float szyb = smoothstep(-0.2, 0.5, sin(uT * 0.31 + los.w * 20.0)), m = sin(uT * (4.6 + los.x) + los.z * 9.0) * (0.12 + 0.5 * szyb) + 0.10;
        vec3 q = poz.xyz; float s = sign(q.x), l = abs(q.x); q.x = s * l * cos(m * poz.w); q.y += l * sin(m * (0.6 + 0.6 * poz.w)); float k = sign(w) * 0.32; q = vec3(q.x * cos(k) - q.y * sin(k), q.x * sin(k) + q.y * cos(k), q.z);
        vec3 f = vec3(-sin(a), 0.0, cos(a)) * sign(w), b = vec3(f.z, 0.0, -f.x); vec3 c = vec3(16.0 + cos(a) * R, 15.0 + los.w * 9.0 + sin(uT * 0.2 + los.x * 9.0) * 1.5, sin(a) * R * 0.9 - 2.0); vec3 p = c + b * q.x + vec3(0.0, q.y, 0.0) + f * q.z; vJ = 0.35 + 0.4 * poz.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, fragmentShader: 'varying float vJ; void main(){ gl_FragColor = vec4(mix(vec3(0.17, 0.13, 0.10), vec3(0.62, 0.58, 0.46), 0.25 + vJ * 0.35), 1.0);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 3; m.name = 'pterozaury'; this.g.add(m);
  }
  // części dinozaurów rozgarniające zarośla: [{x,y,z,r}]
  gniecenie(L) { this.uni.uGn.value.forEach((v, i) => { const q = L[i]; if (q) v.set(q.x, q.y, q.z, q.r); else v.set(0, -99, 0, 1); }); }
  krok(dt) { this.czas += dt; this.uni.uT.value = this.czas; this.poryw *= Math.exp(-dt * 1.7); this.uni.uWiatr.value = 0.8 + 0.5 * szum1(this.czas * 0.13, 3) + this.poryw; }
}
export const mgla = () => new THREE.FogExp2(MGLA, 0.0135);
