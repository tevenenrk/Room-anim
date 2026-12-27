import * as THREE from 'three';
import { V, Q } from '../matma.js';
import { U, DEKL, DEKL_DZ } from './swiatlo.js';

// Postacie z kośćmi, rysowane całą gromadą jednym poleceniem: kości wszystkich osobników leżą w jednej małej teksturze (wiersz = osobnik).
const _q = Q(), _q2 = Q(), _v = V(), _e = new THREE.Euler();
export class Szkielet {
  constructor(kosci) { this.k = kosci.map(([n, r, x, y, z]) => ({ n, r, p0: V(x, y, z), P: V(x, y, z), R: Q(), o: [0, 0, 0], d: V(), s: 1 })); this.K = {}; for (const k of this.k) this.K[k.n] = k; this.poz = V(); this.q = Q(); this.skala = 1; this.widac = true; this.kol = [new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1)]; this.sx = 1; this.sy = 1; }
  zero() { for (const k of this.k) { k.o[0] = k.o[1] = k.o[2] = 0; k.d.set(0, 0, 0); k.s = 1; } return this; }
  // kąty stawów (o) → położenia i obroty kości w układzie postaci
  licz() { for (const k of this.k) { _q.setFromEuler(_e.set(k.o[0], k.o[1], k.o[2], 'YXZ')); if (k.r < 0) { k.P.copy(k.p0).add(k.d); k.R.copy(_q); } else { const r = this.k[k.r]; k.P.copy(k.p0).sub(r.p0).add(k.d).multiplyScalar(r.s).applyQuaternion(r.R).add(r.P); k.R.copy(r.R).multiply(_q); if (r.s !== 1 && k.s === 1) k.s = r.s; } } return this; }
  // punkt z pozy spoczynkowej (układ modelu) → miejsce w pokoju
  pkt(n, x, y, z, out = V()) { const k = this.K[n]; return out.set(x, y, z).sub(k.p0).multiplyScalar(k.s).applyQuaternion(k.R).add(k.P).multiply(_v.set(this.skala * this.sx, this.skala * this.sy, this.skala * this.sx)).applyQuaternion(this.q).add(this.poz); }
  obrot(n, out = Q()) { return out.copy(this.q).multiply(this.K[n].R); }
}
const WIERZ = `attribute vec4 skinIndex, skinWeight; uniform highp sampler2D uKosci; uniform int uNk; varying vec3 vP, vN, vT, vB; varying vec2 vU; varying vec3 vA, vC, vD; varying float vY; attribute vec4 tangent;
void main(){ int w = gl_InstanceID; vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0); for (int j = 0; j < 4; j++) { float g = skinWeight[j]; if (g < 0.004) continue; int i = int(skinIndex[j] + 0.5) * 3; r0 += g * texelFetch(uKosci, ivec2(i, w), 0); r1 += g * texelFetch(uKosci, ivec2(i + 1, w), 0); r2 += g * texelFetch(uKosci, ivec2(i + 2, w), 0); }
  vec4 p = vec4(position, 1.0); vP = vec3(dot(r0, p), dot(r1, p), dot(r2, p)); vN = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)); vU = uv; vY = position.y; int c = uNk * 3; vA = texelFetch(uKosci, ivec2(c, w), 0).rgb; vC = texelFetch(uKosci, ivec2(c + 1, w), 0).rgb; vD = texelFetch(uKosci, ivec2(c + 2, w), 0).rgb; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export class Gromada {
  // gran: wysokość (w pozie spoczynkowej), powyżej której maska barwienia bierze pierwszy kolor
  constructor(gltf, N, { gran = 0.6, meszek = 0.5, dodatek = '' } = {}) {
    this.kosci = gltf.scene.userData.kosci; this.nk = this.kosci.length; this.o = Array.from({ length: N }, () => new Szkielet(this.kosci)); let zr; gltf.scene.traverse((m) => { if (m.isMesh) zr = m; }); const g = new THREE.InstancedBufferGeometry(); g.index = zr.geometry.index; for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, zr.geometry.attributes[k]); g.instanceCount = 0; this.geo = g;
    this.sz = this.nk * 3 + 3; this.d = new Float32Array(this.sz * N * 4); this.t = new THREE.DataTexture(this.d, this.sz, N, THREE.RGBAFormat, THREE.FloatType); this.t.needsUpdate = true; const m = zr.material; for (const x of [m.map, m.normalMap, m.roughnessMap]) x.anisotropy = 4; const uni = { ...U, uKosci: { value: this.t }, uNk: { value: this.nk }, mapa: { value: m.map }, norma: { value: m.normalMap }, orm: { value: m.roughnessMap }, uBlask: { value: 0 } };
    const wierz = WIERZ.replace('attribute vec4 tangent;', '').replace(', vT, vB', '');
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: wierz, fragmentShader: `varying vec3 vP, vN; varying vec2 vU; varying vec3 vA, vC, vD; varying float vY; uniform sampler2D mapa, norma, orm; uniform float uBlask; ${DEKL_DZ}${DEKL}
      void main(){ vec3 N = normalize(vN), o = texture2D(orm, vU).rgb, a = texture2D(mapa, vU).rgb; float m1 = smoothstep(0.75, 0.9, o.b), m2 = smoothstep(0.25, 0.4, o.b) * (1.0 - m1); a *= mix(vec3(1.0), vY > ${gran.toFixed(3)} ? vA : vC, m1) * mix(vec3(1.0), vD, m2);
        vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 q1 = cross(dy, N), q0 = cross(N, dx), T = q1 * ux.x + q0 * uy.x, B = q1 * ux.y + q0 * uy.y; float de = max(dot(T, T), dot(B, B)), sk = de == 0.0 ? 0.0 : inversesqrt(de); vec3 n = texture2D(norma, vU).xyz * 2.0 - 1.0; N = normalize(T * n.x * sk - B * n.y * sk + N * n.z);
        vec3 k = oswietl(vP, N, normalize(cameraPosition - vP), a, max(0.12, o.g), o.r, ${meszek.toFixed(2)}); k += uBlask * a * (vA * 0.6 + 0.4); ${dodatek} gl_FragColor = vec4(podWoda(pokaz(k), vP, N), 1.0);
        #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.uni = uni; this.mc = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: wierz, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', colorWrite: false, side: THREE.DoubleSide });
  }
  zapisz() {
    let n = 0; const d = this.d, S = this.sz * 4; for (const o of this.o) { if (!o.widac) continue; let b = n++ * S; const sx = o.skala * o.sx, sy = o.skala * o.sy, qx = o.q.x, qy = o.q.y, qz = o.q.z, qw = o.q.w;
      // macierz całej postaci: obrót · skala
      const a00 = (1 - 2 * (qy * qy + qz * qz)) * sx, a01 = 2 * (qx * qy - qz * qw) * sy, a02 = 2 * (qx * qz + qy * qw) * sx, a10 = 2 * (qx * qy + qz * qw) * sx, a11 = (1 - 2 * (qx * qx + qz * qz)) * sy, a12 = 2 * (qy * qz - qx * qw) * sx, a20 = 2 * (qx * qz - qy * qw) * sx, a21 = 2 * (qy * qz + qx * qw) * sy, a22 = (1 - 2 * (qx * qx + qy * qy)) * sx;
      for (const k of o.k) { const { x, y, z, w } = k.R, s = k.s, p = k.p0, m00 = (1 - 2 * (y * y + z * z)) * s, m01 = 2 * (x * y - z * w) * s, m02 = 2 * (x * z + y * w) * s, m10 = 2 * (x * y + z * w) * s, m11 = (1 - 2 * (x * x + z * z)) * s, m12 = 2 * (y * z - x * w) * s, m20 = 2 * (x * z - y * w) * s, m21 = 2 * (y * z + x * w) * s, m22 = (1 - 2 * (x * x + y * y)) * s;
        const t0 = k.P.x - (m00 * p.x + m01 * p.y + m02 * p.z), t1 = k.P.y - (m10 * p.x + m11 * p.y + m12 * p.z), t2 = k.P.z - (m20 * p.x + m21 * p.y + m22 * p.z);
        d[b++] = a00 * m00 + a01 * m10 + a02 * m20; d[b++] = a00 * m01 + a01 * m11 + a02 * m21; d[b++] = a00 * m02 + a01 * m12 + a02 * m22; d[b++] = a00 * t0 + a01 * t1 + a02 * t2 + o.poz.x;
        d[b++] = a10 * m00 + a11 * m10 + a12 * m20; d[b++] = a10 * m01 + a11 * m11 + a12 * m21; d[b++] = a10 * m02 + a11 * m12 + a12 * m22; d[b++] = a10 * t0 + a11 * t1 + a12 * t2 + o.poz.y;
        d[b++] = a20 * m00 + a21 * m10 + a22 * m20; d[b++] = a20 * m01 + a21 * m11 + a22 * m21; d[b++] = a20 * m02 + a21 * m12 + a22 * m22; d[b++] = a20 * t0 + a21 * t1 + a22 * t2 + o.poz.z; }
      for (const c of o.kol) { d[b++] = c.r; d[b++] = c.g; d[b++] = c.b; d[b++] = 1; } }
    this.geo.instanceCount = n; this.m.visible = n > 0; if (n) this.t.needsUpdate = true; void _q2;
  }
}
