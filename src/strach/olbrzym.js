import * as THREE from 'three';
import { V, Q, clamp, lerp } from '../matma.js';
import { U, materialS } from './swiat.js';

// Olbrzym: ręka z palcami, przedramię i oko wielkości okna. Wszystko jest bryłami liczonymi tutaj, więc z bliska nie widać pikseli tekstury.
// Układ dłoni: nadgarstek w zerze, palce wzdłuż +Z, grzbiet dłoni +Y, kciuk po stronie +X. Wymiary w metrach (dłoń ma ponad 2 m).
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q();
const toczona = (P, n = 14, sy = 0.86) => new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0005), z)), n).rotateX(Math.PI / 2).scale(1, sy, 1);
const czlon = (L, a, b) => toczona([[0, -a * 0.62], [a * 0.72, -a * 0.36], [a * 1.06, 0], [a * 0.9, L * 0.22], [lerp(a, b, 0.55) * 0.86, L * 0.58], [b * 1.04, L * 0.9], [b * 0.86, L + b * 0.3], [0, L + b * 0.62]]);
const SKORA = `{ float n1 = texture2D(szum, vO.xz * 0.9 + vO.y * 0.7).r, n2 = texture2D(szum, vO.zy * 2.7 + vO.x * 1.9).b, n3 = texture2D(szum, vO.xz * 9.0 + vO.y * 6.0).a, zm = texture2D(szum, vec2(vO.z * 7.5, vO.x * 0.8 + vO.y * 0.6)).g;
  a *= 0.40 + 0.8 * n1; a = mix(a, a * vec3(0.42, 0.30, 0.30), smoothstep(0.50, 0.74, n2) * 0.8); a *= 0.78 + 0.44 * n3; a *= 1.0 - 0.45 * smoothstep(0.62, 0.9, zm);
  N = normalize(N + (texture2D(szum, vO.zx * 4.3 + vO.y * 3.0).rgb - 0.5) * 0.55 + vec3(0.0, 0.0, (zm - 0.5) * 0.5)); szo = 0.55 + 0.25 * n3; }`;

export class Olbrzym {
  constructor(scene, cien) {
    const sk = this.sk = materialS({ kolor: 0x6e5c46, sz: 0.62, side: THREE.FrontSide, frag: SKORA }), paz = materialS({ kolor: 0x2b2418, sz: 0.38, side: THREE.FrontSide, frag: '{ a *= 0.6 + 0.8 * texture2D(szum, vO.xz * 6.0).r; }' });
    const g = this.g = new THREE.Group(), dlon = this.dlon = new THREE.Group(); g.add(dlon); g.visible = false; g.scale.setScalar(1.3); scene.add(g); const M = (geo, mat, rodz = dlon) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; rodz.add(o); cien.dodaj(o); return o; };
    // przedramię sięga daleko poza sufit, więc nigdy nie widać, gdzie się kończy
    M(toczona([[0.30, 0.12], [0.36, 0], [0.34, -0.25], [0.46, -1.2], [0.66, -3.0], [0.80, -5.5], [0.86, -11]], 20, 0.78), sk, g); M(new THREE.SphereGeometry(0.36, 16, 12).scale(1, 0.72, 1), sk, g).position.set(0.05, 0.02, 0.02);
    // śródręcze: spłaszczona bryła z poduszkami od strony wnętrza dłoni
    M(new THREE.SphereGeometry(1, 22, 16).scale(0.60, 0.21, 0.66), sk).position.set(0, 0, 0.60); M(new THREE.SphereGeometry(1, 14, 10).scale(0.26, 0.16, 0.40), sk).position.set(0.34, -0.10, 0.36); M(new THREE.SphereGeometry(1, 14, 10).scale(0.22, 0.13, 0.36), sk).position.set(-0.34, -0.09, 0.42);
    // palce: mały, serdeczny, środkowy, wskazujący i kciuk; każdy to trzy człony jeden w drugim
    const P = [[-0.42, 1.08, 0.84, 0.118, -0.20], [-0.15, 1.20, 1.06, 0.135, -0.07], [0.13, 1.22, 1.16, 0.142, 0.05], [0.40, 1.16, 1.04, 0.135, 0.17]]; this.palce = [];
    const palec = (L, r, rodz) => { const s = [], dl = [0.46, 0.30, 0.24].map((k) => k * L); let p = rodz; dl.forEach((d, i) => { const o = new THREE.Group(); if (i) o.position.z = dl[i - 1]; p.add(o); M(czlon(d, r * (1 - 0.13 * i), r * (1 - 0.13 * (i + 1))), sk, o); if (i === 2) { const n = M(new THREE.SphereGeometry(1, 12, 8).scale(r * 0.66, r * 0.22, d * 0.62), paz, o); n.position.set(0, r * 0.52, d * 0.72); n.rotation.x = -0.12; } s.push(o); p = o; }); return s; };
    for (const [x, z, L, r, k] of P) { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = k; dlon.add(b); this.palce.push({ b, k, s: palec(L, r, b) }); }
    { const b = new THREE.Group(); b.position.set(0.50, -0.06, 0.30); dlon.add(b); this.kciuk = { b, s: palec(0.98, 0.16, b) }; }
    // oko: gałka, tęczówka patrzy wzdłuż +Z; powieki to dwie czasze, dookoła kawał twarzy
    const og = this.og = new THREE.Group(), R = 0.62; og.visible = false; og.scale.setScalar(1.65); scene.add(og); this.uOko = { uZr: { value: 0.16 }, uKrew: { value: 0.5 } };
    this.galka = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), materialS({ sz: 0.16, side: THREE.FrontSide, uni: this.uOko, fDekl: 'uniform float uZr, uKrew;', frag: `{ vec3 d = normalize(vO); float t = acos(clamp(d.z, -1.0, 1.0)), fi = atan(d.y, d.x), wl = texture2D(szum, vec2(fi * 0.9, t * 0.5)).r, w2 = texture2D(szum, vec2(fi * 2.6, 0.3 + t * 0.2)).b, T = 0.50;
      vec3 bia = vec3(0.80, 0.74, 0.60) * (0.75 + 0.3 * texture2D(szum, d.xy * 0.8).a); float zy = texture2D(szum, vec2(fi * 0.55 + t * 0.6, t * 0.9)).g, zy2 = texture2D(szum, vec2(fi * 1.7 - t, t * 2.2)).a; bia = mix(bia, vec3(0.55, 0.05, 0.03), (smoothstep(0.10, 0.02, abs(zy - 0.5)) * 0.8 + smoothstep(0.06, 0.01, abs(zy2 - 0.5)) * 0.5) * smoothstep(T, 1.5, t) * uKrew);
      vec3 tec = mix(vec3(0.95, 0.62, 0.05), vec3(0.35, 0.50, 0.08), smoothstep(uZr, T, t)) * (0.45 + 0.9 * wl) * (0.7 + 0.5 * w2); tec = mix(tec, vec3(0.04, 0.02, 0.0), smoothstep(T * 0.86, T, t) * 0.9); tec = mix(vec3(0.0), tec, smoothstep(uZr * 0.92, uZr * 1.08, t + (wl - 0.5) * 0.03));
      float wt = smoothstep(T * 1.04, T * 0.98, t); a = mix(bia, tec, wt); zr = tec * wt * 0.35; szo = 0.14; }` })); this.galka.frustumCulled = false; og.add(this.galka);
    const pow = () => { const o = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), sk); o.frustumCulled = false; og.add(o); return o; }; this.pg = pow(); this.pd = pow(); this.pd.scale.y = -1; this.sk.side = THREE.DoubleSide;
    { const geo = new THREE.RingGeometry(R * 0.93, 5.5, 44, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), brew = Math.exp(-((y - 0.95) ** 2) / 0.18 - x * x / 2.4) * 0.34, wor = Math.exp(-((y + 0.85) ** 2) / 0.12 - x * x / 1.4) * 0.14; p.setZ(i, 0.20 * Math.exp(-((r - R) ** 2) / 0.10) + brew + wor - 0.03 * r * r - 0.10); } geo.computeVertexNormals(); const o = new THREE.Mesh(geo, sk); o.frustumCulled = false; og.add(o); }
    this.mrug = 0; this.zero();
  }
  zero() { this.g.visible = this.og.visible = false; this.zgiecie(0.2, 0.2, 0.15); }
  // zgięcie trzech stawów palców (radiany), rozstaw palców i kciuk; f: osobne przesunięcie dla każdego palca
  zgiecie(a, b, c, rozstaw = 1, kciuk = a, f = null) {
    this.palce.forEach((p, i) => { const d = f ? f[i] : 0; p.b.rotation.set(a + d, p.k * rozstaw, 0, 'YXZ'); p.s[1].rotation.x = Math.max(0, b + d); p.s[2].rotation.x = Math.max(0, c + d * 0.6); });
    const k = this.kciuk; k.b.rotation.set(0.25 + kciuk * 0.55, 0.95 * (0.55 + 0.45 * rozstaw) - kciuk * 0.25, -0.9, 'YXZ'); k.s[1].rotation.x = kciuk * 0.75; k.s[2].rotation.x = kciuk * 0.7;
  }
  // W: nadgarstek, lokiec: punkt daleko za sufitem, do którego biegnie przedramię, wn: w którą stronę zwrócone jest wnętrze dłoni, beta: zgięcie nadgarstka (ujemne = palce odchylone ku grzbietowi)
  reka(W, lokiec, wn, beta = 0) {
    _z.subVectors(W, lokiec).normalize(); _y.copy(wn).addScaledVector(_z, -wn.dot(_z)).normalize().negate(); _x.crossVectors(_y, _z).normalize(); this.g.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); this.g.position.copy(W); this.dlon.rotation.x = beta; this.g.visible = true; this.g.updateMatrixWorld(true);
  }
  // punkt w układzie dłoni → pokój (np. środek chwytu: 0, -0.35, 0.9)
  zDloni(x, y, z, o = V()) { return o.set(x, y, z).applyMatrix4(this.dlon.matrixWorld); }
  // oko wisi w p, twarzą w stronę `ku`; gałka patrzy na cel, o ile zdoła; otw 0–1
  oko(dt, p, ku, cel, otw = 1, zr = 0.16) {
    const og = this.og; og.visible = true; og.position.copy(p); _z.subVectors(ku, p).normalize(); _x.set(0, 0, 1).cross(_z); if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); og.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); og.updateMatrixWorld(true);
    const l = this._l ||= V(0, 0, 1), c = _x.copy(cel).applyMatrix4(_m.copy(og.matrixWorld).invert()).normalize(); c.z = Math.max(c.z, 0.72); c.normalize(); l.lerp(c, Math.min(1, dt * 9)).normalize(); this.galka.quaternion.setFromUnitVectors(_y.set(0, 0, 1), l);
    this.mrug -= dt; if (this.mrug < -0.16) this.mrug = 2.2 + Math.random() * 3.5; const m = this.mrug < 0 ? Math.sin(-this.mrug / 0.16 * Math.PI) : 0, o = clamp(otw) * (1 - m); this.pg.rotation.x = -(0.10 + 0.86 * o) + l.y * -0.5; this.pd.rotation.x = 0.08 + 0.62 * o + l.y * -0.3; this.uOko.uZr.value += (zr - this.uOko.uZr.value) * Math.min(1, dt * 5);
  }
}

// nocne niebo nad wyrwanym sufitem
export function nieboNoca() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { szum: U.szum, uCzas: U.uCzas, uJ: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D szum; uniform float uCzas, uJ; void main(){ vec3 d = normalize(vD); vec2 q = d.xz / (abs(d.y) + 0.25); float n = texture2D(szum, q * 0.11 + uCzas * 0.004).r * 0.65 + texture2D(szum, q * 0.31 - uCzas * 0.006).b * 0.35, ch = smoothstep(0.35, 0.75, n), ks = pow(max(dot(d, normalize(vec3(-0.35, 0.8, 0.45))), 0.0), 40.0);
      vec3 c = mix(vec3(0.012, 0.018, 0.035), vec3(0.075, 0.09, 0.125), ch) + vec3(0.30, 0.34, 0.42) * ks * (1.0 - ch * 0.7); gl_FragColor = vec4(c * uJ, 1.0);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = -20; m.visible = false; return m;
}
