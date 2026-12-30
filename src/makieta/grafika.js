import * as THREE from 'three';
import { U } from './swiatlo.js';
import { SRODKI } from './arkusze.js';
import { MI } from './miasta.js';
import { matCienDrobne } from './miasto.js';
import { drzewoG, drzewoCien } from './drzewa.js';

// Lepsza grafika makiety na ekranie telefonu i komputera (w goglach wyłączona). Cztery części:
// Bliski – ostra mapa cieni wokół patrzącego, liczona tylko po przejściu kilku metrów; Otoczenie – mały obraz ulicy odbijany w szybach;
// Lampy – najbliższe latarnie jako prawdziwe źródła światła i ich poświata; Obraz – przyciemnienie zakamarków, poświata nocą, wyostrzenie.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a, b) => Math.max(a, Math.min(b, x));

// Ta sama siatka miasta co na ekranie, ale z własnym wyborem bloków: na ekranie liczą się bloki w kadrze, tutaj te, które rzucają cień albo się odbijają.
function kopia(mesh, material) {
  const { nb } = mesh.userData, o = new THREE.Mesh(mesh.geometry, material); o.frustumCulled = false; o.matrixAutoUpdate = false;
  Object.assign(o, { isBatchedMesh: true, _multiDrawInstances: null, _multiDrawStarts: new Int32Array(nb), _multiDrawCounts: new Int32Array(nb), _multiDrawCount: 0, _colorsTexture: null, colorTexture: null, _matricesTexture: null, _indirectTexture: null }); o.userData = mesh.userData; return o;
}
function wybor(o, q, f) { const { nb, A, C, B } = o.userData, S = o._multiDrawStarts, L = o._multiDrawCounts, il = C[q]; let n = 0; for (let k = 0; k < nb; k++) { const b = k * 5; if (il[k] && f(B[b], (B[b + 3] + B[b + 4]) / 2, B[b + 1], Math.hypot(B[b + 2], (B[b + 4] - B[b + 3]) / 2))) { S[n] = A[k] * 4; L[n++] = il[k]; } } o._multiDrawCount = n; o.visible = n > 0; }
const matCienia = (sk, [x, z]) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uP: { value: V(x, 0, z) } }, vertexShader: `uniform vec3 uP; void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position / ${sk.toFixed(1)} + uP, 1.0); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
function bezXR(r, f) { const xr = r.xr.enabled, rt = r.getRenderTarget(), ac = r.autoClear; r.xr.enabled = false; r.autoClear = true; f(); r.setRenderTarget(rt); r.xr.enabled = xr; r.autoClear = ac; }

// drzewa wybrane z listy arkuszy do wspólnego bufora
class Gaj {
  constructor(miasto, G, material, m) { this.miasto = miasto; this.m = m; for (const k of ['iP', 'iQ']) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4).setUsage(THREE.DynamicDrawUsage)); this.G = G; this.o = new THREE.Mesh(G, material); this.o.frustumCulled = false; this.o.matrixAutoUpdate = false; }
  wybierz(c, f) {
    const K = []; for (const a of this.miasto.L) if (a) { const { poz, dan } = a.drz; for (let i = 0; i < poz.length; i += 4) { const h = poz[i + 3]; if (f(poz[i], poz[i + 1] + h * 0.55, poz[i + 2], h * 0.62)) K.push([(poz[i] - c.x) ** 2 + (poz[i + 2] - c.z) ** 2, poz, dan, i]); } }
    if (K.length > this.m) K.sort((a, b) => a[0] - b[0]); const n = Math.min(K.length, this.m), P = this.G.attributes.iP, Q = this.G.attributes.iQ; for (let j = 0; j < n; j++) { const [, p, d, i] = K[j]; for (let e = 0; e < 4; e++) { P.array[j * 4 + e] = p[i + e]; Q.array[j * 4 + e] = d[i + e]; } } P.needsUpdate = Q.needsUpdate = true; this.G.instanceCount = n; this.o.visible = n > 0;
  }
}

class Bliski {
  constructor(r, miasto, zbl, szyldy, n) {
    this.r = r; this.n = n; const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.d = d;
    this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900); this.scena = new THREE.Scene(); this.scena.matrixWorldAutoUpdate = false; this.K = []; this.I = []; this.c = V(1e9); this.s = V(); this.zn = -1;
    const md = matCienDrobne(), dodaj = (m, w) => { m.frustumCulled = false; m.matrixAutoUpdate = false; this.scena.add(m); w.push(m); };
    for (const a of miasto.L) { dodaj(kopia(a.dom, matCienia(40, SRODKI[a.nr])), this.K); this.K[this.K.length - 1].userData2 = a.dom; for (const g of [a.auta, a.lat]) for (const m of g.children) if (m.userData.dal !== undefined) { const q = new THREE.Mesh(m.geometry, md); q.userData = { B: m.userData.B }; dodaj(q, this.I); } }
    const dr = zbl.C.find((c) => c.rzeczy); if (dr) for (const { o, sr } of dr.S) dodaj(kopia(o, matCienia(1, sr)), this.K); if (szyldy) for (const m of szyldy.siatki || []) if (m) { const q = new THREE.Mesh(m.geometry, matCienia(1, [0, 0])); dodaj(q, []); }
    const kula = new THREE.IcosahedronGeometry(1, 1), nk = kula.attributes.position.count, w = new Float32Array(nk * 4); for (let i = 0; i < nk; i++) w.set([kula.attributes.position.getX(i), kula.attributes.position.getY(i), kula.attributes.position.getZ(i), 1], i * 4); const sr = new THREE.BufferGeometry(); sr.setAttribute('position', new THREE.BufferAttribute(w, 4)); sr.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(kula.attributes.position.array), 3)); sr.setIndex([...Array(nk).keys()]); this.gaj = new Gaj(miasto, drzewoG({ ile: 190, rozm: 0.30, srodek: sr, gal: 4, bok: 6 }), drzewoCien(), 110); this.scena.add(this.gaj.o);
  }
  // oko i ruch w metrach miasta; nad: wysokość oka nad ziemią, zn: numer stanu rozbitych rzeczy. true, gdy mapa była liczona
  krok(oko, ruch, nad, zn, leniwie) {
    const s = U.uSl.value; if (nad > 85 || s.y < 0.045) { U.uBliW.value = 0; this.c.x = 1e9; return false; } const R = nad < 9 ? 48 : nad < 30 ? 72 : 120, cel = V(oko.x + zak(ruch.x * 1.3, -16, 16), oko.y - Math.min(nad, 40), oko.z + zak(ruch.z * 1.3, -16, 16)), d = Math.hypot(cel.x - this.c.x, cel.z - this.c.z), sl = s.distanceToSquared(this.s) > 1e-7;
    if (R === this.R && d < R * 0.17 && zn === this.zn && (!sl || leniwie)) return false; this.R = R; this.zn = zn; this.s.copy(s); this.c.copy(cel); const k = this.kam; k.position.copy(cel).addScaledVector(s, 520); k.up.set(0, 1, 0); k.lookAt(cel); k.updateMatrixWorld(true); const e = k.matrixWorld.elements, inv = k.matrixWorldInverse.copy(k.matrixWorld).invert(), q = V().applyMatrix4(inv), t = 2 * R / this.n; q.x = Math.round(q.x / t) * t - q.x; q.y = Math.round(q.y / t) * t - q.y;      // o całe piksele, żeby krawędzie nie drgały
    k.left = -R - q.x; k.right = R - q.x; k.bottom = -R - q.y; k.top = R - q.y; k.near = 1; k.far = 540 + R * 1.7; k.updateProjectionMatrix(); const { x: X, y: Y, z: Z } = cel, w = (x, y, z, r) => { x -= X; y -= Y; z -= Z; const l = x * s.x + y * s.y + z * s.z; return l > -R * 1.7 - r && l < 515 && Math.abs(x * e[0] + y * e[1] + z * e[2]) < R + r && Math.abs(x * e[4] + y * e[5] + z * e[6]) < R + r; };
    for (const m of this.K) wybor(m, 2, w); for (const m of this.I) { const b = m.userData.B; m.visible = b.distanceToPoint(cel) < R * 1.6; } this.gaj.wybierz(cel, w);
    U.uBliM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.00005, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(inv); U.uBliW.value = 1; bezXR(this.r, () => { this.r.setRenderTarget(this.rt); this.r.render(this.scena, k); }); U.uBli.value = this.d; return true;
  }
}

// Obraz ulicy wokół patrzącego w sześciu małych ścianach sześcianu; jedna ściana na klatkę, od nowa po przejściu 7 m
class Otoczenie {
  constructor(r, miasto, n) {
    this.r = r; this.miasto = miasto; this.rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); const cc = new THREE.CubeCamera(0.3, 900, this.rt); cc.coordinateSystem = r.coordinateSystem; cc.updateCoordinateSystem(); this.cc = cc; this.f = 6; this.c = V(1e9); this.scena = new THREE.Scene(); this.scena.matrixWorldAutoUpdate = false;
    const W = { uSl: U.uSl, uSlK: U.uSlK, uNieb: U.uNieb, uZiem: U.uZiem, uHor: U.uHor, uNoc: U.uNoc, uOkna: U.uOkna }, L = `uniform vec3 uSl, uSlK, uNieb, uZiem, uHor; uniform float uNoc, uOkna; vec3 lin(vec3 c){ return c * c * (c * 0.305306 + 0.682171) + c * 0.012522878; } vec3 sw(vec3 n){ return uSlK * max(dot(n, uSl), 0.0) * 0.75 + mix(uZiem, uNieb, n.y * 0.5 + 0.5) * 0.75 + vec3(1.0, 0.6, 0.27) * uNoc * 0.08; }`;
    this.K = miasto.L.filter(Boolean).map((a) => { const [x, z] = SRODKI[a.nr], o = kopia(a.dom, new THREE.ShaderMaterial({ uniforms: { ...W, uP: { value: V(x, 0, z) } }, vertexShader: 'attribute vec4 nm, kol; attribute vec2 uv2; uniform vec3 uP; varying vec3 vK, vN; varying vec2 vU; varying float vM; void main(){ vK = kol.xyz / 255.0; vN = nm.xyz; vM = nm.w; vU = uv2 / 128.0; gl_Position = projectionMatrix * viewMatrix * vec4(position / 40.0 + uP, 1.0); }',
      fragmentShader: `${L} varying vec3 vK, vN; varying vec2 vU; varying float vM; void main(){ int k = int(vM + 0.5); vec3 a = lin(vK), sz = vec3(0.0); vec2 f = fract(vU); if (k == 11) a = vec3(0.02); if ((k <= 3 && k != 1 || k == 9 || k == 10) && vU.y > 0.0) { float o = step(0.28, f.x) * step(f.x, 0.72) * step(0.27, f.y) * step(f.y, 0.8); if (k == 9 || k == 10) o = step(0.07, f.x) * step(f.x, 0.93) * step(0.1, f.y) * step(f.y, 0.86); a = mix(a, vec3(0.03, 0.035, 0.04), o); float h = fract(sin(dot(floor(vU), vec2(12.9, 78.2))) * 43758.5); sz = vec3(1.0, 0.6, 0.3) * o * step(h, uOkna * 0.85) * 0.7; } gl_FragColor = vec4(a * sw(normalize(vN)) + sz, 1.0); }` })); this.scena.add(o); return o; });
    const g = miasto.L[0].drz.cien.geometry, G = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) if (k !== 'iP' && k !== 'iQ') G.setAttribute(k, g.attributes[k]); G.setIndex(g.index); const mt = miasto.L[0].drz.matCien.clone(); Object.assign(mt.uniforms, W); mt.vertexShader = mt.vertexShader.replace('void main(){ vec3 n;', 'varying vec3 vN; varying float vG; void main(){ vec3 n;').replace(/\}\s*$/, ' vN = n; vG = pk.w; }'); mt.fragmentShader = `${L} varying vec3 vN; varying float vG; void main(){ gl_FragColor = vec4((vG > 0.5 ? vec3(0.085, 0.125, 0.040) : vec3(0.08, 0.06, 0.045)) * sw(normalize(vN)), 1.0); }`; this.gaj = new Gaj(miasto, G, mt, 70); this.scena.add(this.gaj.o);
    this.tlo = new THREE.Mesh(new THREE.SphereGeometry(700, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: W, vertexShader: 'varying vec3 vR; void main(){ vR = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: `${L} varying vec3 vR; void main(){ vec3 r = normalize(vR); vec3 c = mix(uHor, uNieb * 0.95, pow(clamp(r.y, 0.0, 1.0), 0.45)); if (r.y < 0.0) c = vec3(0.22, 0.21, 0.20) * sw(vec3(0.0, 1.0, 0.0)); gl_FragColor = vec4(c, 1.0); }` })); this.tlo.renderOrder = -1; this.tlo.frustumCulled = false; this.tlo.matrixAutoUpdate = false; this.scena.add(this.tlo);
  }
  krok(oko, nad) {
    if (nad > 45) { U.uOtoW.value = 0; this.c.x = 1e9; this.f = 6; return; } const sl = this.h !== U.uSlK.value.r + U.uNoc.value; if (this.f >= 6) { if (oko.distanceTo(this.c) < 7 && !sl) return; this.h = U.uSlK.value.r + U.uNoc.value; this.f = 0; this.n = oko.clone(); this.n.y += 1.2; const c = this.n; for (const m of this.K) wybor(m, 0, (x, y, z, r) => Math.hypot(x - c.x, z - c.z) < 130 + r); this.gaj.wybierz(c, (x, y, z, r) => Math.hypot(x - c.x, z - c.z) < 75 + r); this.tlo.matrixWorld.makeTranslation(c.x, c.y, c.z); this.cc.position.copy(c); this.cc.updateMatrixWorld(true); }
    const i = this.f++; bezXR(this.r, () => { this.rt.texture.generateMipmaps = i === 5; this.r.setRenderTarget(this.rt, i); this.r.render(this.scena, this.cc.children[i]); }); if (this.f === 6) { this.c.copy(this.n); U.uOto.value = this.rt.texture; U.uOtoC.value.copy(this.n); U.uOtoW.value = 1; }
  }
}

class Lampy {
  constructor(miasto, rozb) {
    this.g = new THREE.Group(); this.ost = V(1e9); const L = this.L = []; for (const a of miasto.L) for (const [x, y, z, k, h] of a.plan.latarnie) { const s = h / 7.5; L.push([x + Math.cos(k) * 1.45 * s, y + 7.3 * s, z + Math.sin(k) * 1.45 * s, 1.5, 1]); }
    // latarnie starówki i bulwaru są częścią brył; poznać je po wysokości i grubości słupa
    if (MI.morze) for (const o of rozb.L) { if (o.r !== 'bryla') continue; const h = o.y1 - o.y0, w = 2 * Math.max(o.hx, o.hz), y = o.y0; if (o.nr === 0 && h > 4.2 && h < 4.34) { if (w > 0.9) for (const q of [-0.55, 0.55]) L.push([o.x + Math.cos(0.6) * q, y + 3.72, o.z + Math.sin(0.6) * q, 0.62, 0.8, o]); else L.push([o.x, y + 3.75, o.z, 1, 0.8, o]); } else if ((o.nr === 1 || o.nr === 2) && h > 4.4 && h < 4.7) L.push([o.x, y + h - 0.3, o.z, 1.1, 0.9, o]); }
    const n = L.length, P = new Float32Array(n * 4); L.forEach((l, i) => P.set([l[0], l[1], l[2], l[4]], i * 4)); this.P = new THREE.InstancedBufferAttribute(P, 4); const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.setAttribute('iP', this.P); G.instanceCount = n;
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uNoc: U.uNoc, uMgla: U.uMgla }, vertexShader: 'attribute vec4 iP; uniform float uNoc; varying vec2 vU; varying float vS; void main(){ vU = position.xy; vec4 v = modelViewMatrix * vec4(iP.xyz, 1.0); float d = -v.z; vS = smoothstep(0.05, 0.5, uNoc) * step(0.01, iP.w) * smoothstep(1200.0, 300.0, d) * smoothstep(0.6, 2.5, d); float r = 1.15 * iP.w + d * 0.011; v.z += min(0.6, d * 0.1); v.xy += position.xy * r; gl_Position = vS > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'varying vec2 vU; varying float vS; void main(){ float r = length(vU), a = max(1.0 - r, 0.0); gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * (a * a * a * 0.55 + pow(a, 9.0) * 0.7) * vS, 0.0); }' })); this.m.frustumCulled = false; this.m.renderOrder = 9; this.g.add(this.m); this.zn = -1;
  }
  krok(oko, zn) {
    this.g.visible = U.uNoc.value > 0.05; if (!this.g.visible || zn === this.zn && oko.distanceToSquared(this.ost) < 0.6) return; this.ost.copy(oko); if (zn !== this.zn) { this.zn = zn; this.L.forEach((l, i) => { this.P.array[i * 4 + 3] = l[5]?.stan ? 0 : l[4]; }); this.P.needsUpdate = true; }
    const N = []; for (const l of this.L) { const d = Math.hypot(l[0] - oko.x, l[1] - oko.y, l[2] - oko.z); if (d < 62 && !l[5]?.stan) N.push([d, l]); } N.sort((a, b) => a[0] - b[0]); const gr = N.length > 8 ? N[8][0] : 62; U.uLam.value.forEach((v, i) => { const q = N[i]; if (!q) v.set(0, 0, 0, 0); else { const t = zak((gr - q[0]) / (gr * 0.3), 0, 1); v.set(q[1][0], q[1][1], q[1][2], q[1][3] * t); } });      // najdalsza z ósemki wchodzi łagodnie
  }
}

const PELNY = 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const GLEB = 'uniform highp sampler2D uGl; uniform vec4 uKam; float gleb(vec2 u){ float z = texture2D(uGl, u).r * 2.0 - 1.0; return uKam.x * uKam.y * 2.0 / (uKam.y + uKam.x - z * (uKam.y - uKam.x)); }';
class Obraz {
  constructor(r) {
    this.r = r; this.w = 0; this.scena = new THREE.Scene(); this.kam = new THREE.Camera(); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.q = new THREE.Mesh(G); this.q.frustumCulled = false; this.scena.add(this.q);
    const m = (uni, f) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: uni, vertexShader: PELNY, fragmentShader: 'varying vec2 vU; ' + f }), K = { value: new THREE.Vector4(0.07, 13000, 1, 1) }, gl = { value: null }, px = { value: new THREE.Vector2() }; this.K = K; this.gl = gl; this.px = px;
    // zakamarki: ile otoczenia w promieniu ok. 0,9 m zasłania dany punkt
    this.mA = m({ uGl: gl, uKam: K, uPx: px }, `${GLEB} uniform vec2 uPx; vec3 P(vec2 u, float z){ return vec3((u * 2.0 - 1.0) * uKam.zw * z, z); }
      void main(){ float z = gleb(vU); if (z > 110.0) { gl_FragColor = vec4(1.0); return; } vec3 p = P(vU, z); vec2 dx = vec2(uPx.x, 0.0), dy = vec2(0.0, uPx.y); vec3 a = P(vU + dx, gleb(vU + dx)) - p, b = p - P(vU - dx, gleb(vU - dx)), c = P(vU + dy, gleb(vU + dy)) - p, d = p - P(vU - dy, gleb(vU - dy)); vec3 ex = abs(a.z) < abs(b.z) ? a : b, ey = abs(c.z) < abs(d.z) ? c : d, n = normalize(cross(ey, ex));
        float R = mix(0.75, 2.6, smoothstep(8.0, 60.0, z)), rp = min(R / (z * uKam.w * 2.0), 0.22), f = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832, s = 0.0; float as = uPx.x / uPx.y;
        for (int i = 0; i < 9; i++) { float t = (float(i) + 0.5) / 9.0, k = f + t * 15.08; vec2 u = vU + vec2(cos(k) * as, sin(k)) * t * rp; vec3 v = P(u, gleb(u)) - p; float vv = dot(v, v), vn = dot(v, n) - 0.012 * z * 0.12 - 0.008, w = max(1.0 - vv / (R * R), 0.0); s += w * max(vn, 0.0) / (sqrt(vv) + 0.02); }
        float ao = clamp(1.0 - s * 0.46, 0.0, 1.0); ao = mix(ao, 1.0, smoothstep(60.0, 110.0, z)); float g = clamp(z / 128.0, 0.0, 0.9999) * 255.0; gl_FragColor = vec4(ao, floor(g) / 255.0, fract(g), 1.0); }`);
    this.mB = m({ uT: { value: null }, uK: { value: new THREE.Vector2() } }, `uniform sampler2D uT; uniform vec2 uK; void main(){ vec4 c = texture2D(uT, vU); float z = (c.g * 255.0 + c.b) / 255.0 * 128.0, s = c.r * 1.2, w = 1.2; for (int i = -2; i <= 2; i++) { if (i == 0) continue; vec4 q = texture2D(uT, vU + uK * float(i)); float zq = (q.g * 255.0 + q.b) / 255.0 * 128.0, k = max(0.0, 1.0 - abs(zq - z) / (0.06 * z + 0.05)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.gba); }`);
    this.mJ = m({ uT: { value: null }, uK: { value: new THREE.Vector2() }, uPr: { value: 0.6 } }, `uniform sampler2D uT; uniform vec2 uK; uniform float uPr; void main(){ vec3 c = (texture2D(uT, vU + uK * vec2(-1.0, -1.0)).rgb + texture2D(uT, vU + uK * vec2(1.0, -1.0)).rgb + texture2D(uT, vU + uK * vec2(-1.0, 1.0)).rgb + texture2D(uT, vU + uK).rgb) * 0.25; c *= c; gl_FragColor = vec4(c * smoothstep(uPr, 1.0, max(c.r, max(c.g, c.b))), 1.0); }`);
    this.mR = m({ uT: { value: null }, uK: { value: new THREE.Vector2() } }, `uniform sampler2D uT; uniform vec2 uK; void main(){ gl_FragColor = vec4(texture2D(uT, vU).rgb * 0.227 + (texture2D(uT, vU + uK * 1.385).rgb + texture2D(uT, vU - uK * 1.385).rgb) * 0.316 + (texture2D(uT, vU + uK * 3.231).rgb + texture2D(uT, vU - uK * 3.231).rgb) * 0.0705, 1.0); }`);
    this.mK = m({ uT: { value: null }, uA: { value: null }, uJ: { value: null }, uGl: gl, uKam: K, uPx: { value: new THREE.Vector2() }, uAw: { value: 1 }, uJw: { value: 0 }, uNoc: U.uNoc }, `${GLEB} uniform sampler2D uT, uA, uJ; uniform vec2 uPx; uniform float uAw, uJw, uNoc;
      void main(){ vec3 c = texture2D(uT, vU).rgb, m = c; vec3 a = texture2D(uT, vU + vec2(uPx.x, 0.0)).rgb, b = texture2D(uT, vU - vec2(uPx.x, 0.0)).rgb, d = texture2D(uT, vU + vec2(0.0, uPx.y)).rgb, e = texture2D(uT, vU - vec2(0.0, uPx.y)).rgb, mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e))); c = clamp(c + (c - (a + b + d + e) * 0.25) * 0.42, mn - 0.02, mx + 0.02);
        if (uAw > 0.0) { float z = gleb(vU); if (z < 110.0) { vec2 q = uPx * 1.0; float s = 0.0, w = 0.0001; for (int i = 0; i < 4; i++) { vec4 t = texture2D(uA, vU + q * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0)); float zq = (t.g * 255.0 + t.b) / 255.0 * 128.0, k = max(0.001, 1.0 - abs(zq - z) / (0.05 * z + 0.08)); s += t.r * k; w += k; } float ao = mix(1.0, s / w, uAw), l = dot(c, vec3(0.3, 0.55, 0.15)); c *= mix(vec3(ao), vec3(pow(ao, 0.80), pow(ao, 0.92), ao), 1.0) * mix(1.0, 1.0 + (1.0 - ao) * 0.35, smoothstep(0.65, 1.0, l)); } }
        if (uJw > 0.0) c += texture2D(uJ, vU).rgb * uJw * (1.0 - c * 0.6);
        c = clamp(c, 0.0, 1.0); float l = dot(c, vec3(0.25, 0.60, 0.15)); c = mix(vec3(l), c, 1.07); vec3 k = c * c * (3.0 - 2.0 * c); c = pow(mix(c, k, 0.26), vec3(0.955)); vec2 v = vU - 0.5; c *= 1.0 - dot(v, v) * 0.22; c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`);
  }
  cel(w, h, uni) { return new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...uni }); }
  rozmiar(w, h) {
    if (w === this.w && h === this.h) return; this.zwolnij(); this.w = w; this.h = h; const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    // udaje cel gogli: materiały liczą kolor tak samo jak wprost na ekran, więc te same shadery służą obu drogom
    const t = this.A = this.cel(w, h, { depthBuffer: true, depthTexture: d, samples: 4, colorSpace: THREE.SRGBColorSpace }); t.texture.internalFormat = 'RGBA8'; t.isXRRenderTarget = true; const a = Math.ceil(w / 2), b = Math.ceil(h / 2), c = Math.ceil(w / 4), e = Math.ceil(h / 4); this.S = [this.cel(a, b, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), this.cel(a, b, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })]; this.J = [this.cel(c, e), this.cel(c, e)]; this.px.value.set(1 / a, 1 / b); this.mK.uniforms.uPx.value.set(1 / w, 1 / h);
  }
  zwolnij() { for (const t of [this.A, ...(this.S || []), ...(this.J || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.A = this.S = this.J = null; this.w = 0; }
  krok(m, cel) { this.q.material = m; this.r.setRenderTarget(cel); this.r.render(this.scena, this.kam); }
  rysuj(scene, kamera, ao) {
    const r = this.r, s = r.getDrawingBufferSize(new THREE.Vector2()); this.rozmiar(s.x, s.y); r.setRenderTarget(this.A); r.render(scene, kamera); const xr = r.xr.enabled, ac = r.autoClear; r.xr.enabled = false; r.autoClear = false; this.gl.value = this.A.depthTexture; const t = Math.tan(kamera.fov * Math.PI / 360); this.K.value.set(kamera.near, kamera.far, t * kamera.aspect, t); const { mA, mB, mJ, mR, mK } = this, [a, b] = this.S, [c, d] = this.J;
    if (ao) { this.krok(mA, a); mB.uniforms.uT.value = a.texture; mB.uniforms.uK.value.set(this.px.value.x, 0); this.krok(mB, b); mB.uniforms.uT.value = b.texture; mB.uniforms.uK.value.set(0, this.px.value.y); this.krok(mB, a); }
    const noc = U.uNoc.value, j = noc > 0.04 ? 0.75 * Math.min(1, noc * 1.5) : 0; if (j) { mJ.uniforms.uT.value = this.A.texture; mJ.uniforms.uK.value.set(1 / this.w, 1 / this.h); mJ.uniforms.uPr.value = 0.42; this.krok(mJ, c); for (const q of [1, 2.2]) { mR.uniforms.uT.value = c.texture; mR.uniforms.uK.value.set(q * 4 / this.w, 0); this.krok(mR, d); mR.uniforms.uT.value = d.texture; mR.uniforms.uK.value.set(0, q * 4 / this.h); this.krok(mR, c); } }
    mK.uniforms.uT.value = this.A.texture; mK.uniforms.uA.value = a.texture; mK.uniforms.uJ.value = c.texture; mK.uniforms.uAw.value = ao ? 1 : 0; mK.uniforms.uJw.value = j; this.krok(mK, null); r.xr.enabled = xr; r.autoClear = ac;
  }
}

export class Grafika {
  static async wczytaj({ renderer, miasto, zbl, szyldy, rozb, korzen, telefon }) { const g = new Grafika(); Object.assign(g, { r: renderer, miasto, rozb, korzen, telefon }); const chwila = () => new Promise((q) => setTimeout(q, 20)); g.bl = new Bliski(renderer, miasto, zbl, szyldy, telefon ? 2048 : 3072); await chwila(); g.ot = new Otoczenie(renderer, miasto, telefon ? 96 : 160); await chwila(); g.la = new Lampy(miasto, rozb); korzen.add(g.la.g); g.la.g.visible = false; g.ob = new Obraz(renderer); await chwila(); await g.szykuj(); return g; }
  // shadery powstają w czasie wczytywania, żeby pierwsze wejście na ulicę nie szarpało
  async szykuj() { const { r, bl, ot, ob } = this, na = async (cel, sc, k) => { const rt = r.getRenderTarget(); r.setRenderTarget(cel); const q = r.compileAsync(sc, k); r.setRenderTarget(rt); await q.catch(() => {}); }, sc = (L) => { const s = new THREE.Scene(); for (const m of L) s.add(new THREE.Mesh(ob.q.geometry, m)); return s; }, cel = ob.cel(4, 4); await na(bl.rt, bl.scena, bl.kam); await na(ot.rt, ot.scena, ot.cc.children[0]); await na(cel, sc([ob.mA, ob.mB, ob.mJ, ob.mR]), ob.kam); await na(null, sc([ob.mK]), ob.kam); cel.dispose(); }
  constructor() { this.ladna = true; try { this.ladna = localStorage.getItem('makieta-grafika') !== 'szybka'; } catch { /* brak pamięci */ } this.p = 0; this.nr = 0; this.ruch = V(); this.ost = V(); this.dobra = true; }
  ustaw(l) { this.ladna = l; this.p = 0; try { localStorage.setItem('makieta-grafika', l ? 'ladna' : 'szybka'); } catch { /* brak pamięci */ } if (!l) this.wylacz(); }
  wylacz() { U.uGra.value = U.uBliW.value = U.uOtoW.value = 0; this.la.g.visible = false; this.bl.c.x = this.ot.c.x = 1e9; this.ot.f = 6; this.ob.zwolnij(); this.wl = false; }
  // raz na klatkę, zanim powstanie obraz; jest: czy patrzymy z lotu albo z ulicy na ekranie
  krok(dt, oko, nad, jest, doba) {
    const wl = jest && this.ladna; if (!wl) { if (this.wl) this.wylacz(); return; } this.wl = true; this.nr++; U.uGra.value = 1; if (dt > 0) { this.ruch.lerp(this.ost.subVectors(oko, this.ost).multiplyScalar(1 / dt), 0.08); if (this.ruch.lengthSq() > 3600) this.ruch.set(0, 0, 0); } this.ost.copy(oko); const zn = this.rozb.ile * 1000 + this.rozb.zbite.length;
    this.la.krok(oko, zn); if (!this.bl.krok(oko, this.ruch, nad, zn, doba && this.nr % 4 !== 0) && this.p < 3 && (!doba || this.nr % 3 === 0)) this.ot.krok(oko, nad); else if (this.p >= 3) U.uOtoW.value = 0;
  }
  rysuj(scene, kamera) {
    if (!this.wl || !this.dobra || this.p >= 4) return false; this.ob.rysuj(scene, kamera, this.p < 2); if (this.spr === undefined || this.spr < 3) { this.spr = (this.spr || 0) + 1; const gl = this.r.getContext(), e = gl.getError(); if (e && e !== gl.CONTEXT_LOST_WEBGL) { console.warn('obraz: błąd karty', e); this.dobra = false; this.r.setRenderTarget(null); this.ob.zwolnij(); return false; } } return true;
  }
}
