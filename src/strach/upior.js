import * as THREE from 'three';
import { V, Q, clamp, rnd, gl, lerp } from '../matma.js';
import { materialS, U } from './swiat.js';
import { aimBone, solveArm, okoMat } from './kostucha.js';

// Postać z ciemności. Model „upiór” z vr-brainstorm krzyczy otwartymi ustami; tutaj usta się domykają i rozciągają w szeroki uśmiech pełen zębów (uUsm).
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _q = Q(), _q2 = Q(), _q3 = Q(), _m = new THREE.Matrix4();
const USTA = `float x = vO.x, s = x / (0.030 + 0.034 * uUsm), wn = 1.0 - s * s; if (vO.z > 0.17 && vO.y > 1.42 && vO.y < 1.56 && uUsm > 0.01) {
    float yc = 1.4665 + uUsm * 0.040 * s * s, h = (0.0165 + 0.004 * uRoz) * pow(max(wn, 0.0), 0.55), dy = (vO.y - yc) / max(h, 1e-4); vec2 ko = vec2(max(abs(x) - 0.058, 0.0), vO.y - yc);
    // bruzdy wokół uśmiechu: policzki podchodzą do góry
    float br = exp(-pow((abs(s) - 1.10 + (vO.y - yc) * 6.0) * 9.0, 2.0)) * smoothstep(-0.03, 0.0, vO.y - yc) * smoothstep(0.045, 0.01, vO.y - yc); a *= 1.0 - 0.75 * br * uUsm; a = mix(a, vec3(0.10, 0.012, 0.010), uUsm * exp(-max(abs(dy) - 1.0, 0.0) * 3.2) * step(0.0, wn) * 0.85);
    if (wn > 0.0 && abs(dy) < 1.0) { szo = 0.22; a = vec3(0.020, 0.003, 0.003); N = normalize(vN); float kr = 0.0072 * (0.75 + 0.35 * wn), g = x + (dy > 0.0 ? 0.0 : kr * 0.5), f = fract(g / kr) - 0.5, id = floor(g / kr), lo = fract(sin(id * 12.9 + (dy > 0.0 ? 3.0 : 7.0)) * 43758.5), dl = 0.82 + 0.42 * lo, v = 1.0 - abs(dy), sz = 0.47 * (1.0 - pow(clamp(v / dl, 0.0, 1.0), 2.2)); float t = smoothstep(0.03, 0.0, abs(f + (lo - 0.5) * 0.16) - sz) * step(v, dl);
      vec3 zab = mix(vec3(0.50, 0.40, 0.22), vec3(0.17, 0.09, 0.05), smoothstep(0.30, 0.0, v) * 0.9 + lo * 0.25); a = mix(a, zab * (0.75 + 0.25 * sqrt(max(0.0, 1.0 - f * f * 4.0))), t); N = normalize(N + vBok * f * 1.5 * t); ao = mix(0.5, 0.95, t); } }`;

export class Upior {
  constructor(gltf, scene, cien) {
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.root.add(gltf.scene); this.u = { uUsm: { value: 0 }, uRoz: { value: 0 }, uZnik: { value: 0 } }; const B = this.B = {};
    gltf.scene.traverse((o) => { if (o.isMesh) { const s = o.material; o.frustumCulled = false; o.material = materialS({ map: s.map, normalMap: s.normalMap, sz: 0.55, kolor: 0xd8d4cc, uni: this.u, wDekl: 'uniform float uUsm, uCzas; varying vec3 vBok;', wierz: `{ float w = uUsm * smoothstep(0.076, 0.060, abs(position.x)) * smoothstep(1.415, 1.440, position.y) * smoothstep(1.530, 1.512, position.y) * step(0.17, position.z); transformed.z = mix(transformed.z, max(transformed.z, 0.309 - 17.0 * position.x * position.x - abs(position.y - 1.485) * 0.10), w); float d = smoothstep(0.75, 0.1, position.y); transformed += normal * d * 0.012 * sin(uCzas * 1.9 + position.x * 17.0 + position.y * 6.0); }`, poSk: 'vBok = normalize(mat3(M) * (skinMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);', fDekl: 'uniform float uUsm, uRoz; varying vec3 vBok;', frag: `if (!gl_FrontFacing) ao = 0.18; ${USTA}` }); cien.dodaj(o); } if (o.isBone || o.name === 'headfront') B[o.name.replace('mixamorig', '')] = o; });
    this.root.updateMatrixWorld(true); this.spocz = Object.values(B).filter((o) => o.isBone).map((o) => [o, o.quaternion.clone(), o.position.clone()]); this.glowaL = B.Head.worldToLocal(V(0, 1.53, 0.28)); this.karkL = B.Neck.worldToLocal(V(0, 1.42, 0.12));
    const glow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.13, 'rgba(255,250,225,1)'); g.addColorStop(0.24, 'rgba(230,220,170,0.38)'); g.addColorStop(0.6, 'rgba(160,150,110,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
    this.o = [-1, 1].map((s) => { const e = new THREE.Sprite(okoMat(glow, 0xffffff, 0.09)); e.position.copy(B.Head.worldToLocal(V(s * 0.0345, 1.562, 0.272))); e.renderOrder = 30; B.Head.add(e); return e; }); this.zero();
  }
  zero() { this.root.visible = false; this.tryb = null; this.t = 0; this.faza = rnd(9); this.oczy = 1; this.usm = 0; this.przech = 0; this.przechC = 0; this.pochyl = 0; this.siegaj = 0; this.drg = 0; this.u.uUsm.value = this.u.uRoz.value = this.u.uZnik.value = 0; this.root.scale.setScalar(1.08); }
  // stoi na podłodze, twarzą do widza; poza: 0 – ręce zwisają, 1 – wyciągnięte przed siebie
  stoi(p, ku, siegaj = 0, przech = 0) { this.tryb = 'stoi'; this.root.visible = true; this.t = 0; this.root.position.set(p.x, 0, p.z); this.root.quaternion.setFromAxisAngle(_a.set(0, 1, 0), Math.atan2(ku.x - p.x, ku.z - p.z)); this.siegaj = siegaj; this.przech = this.przechC = przech; }
  // na suficie: plecami do góry, głowa najbliżej widza; p – gdzie ma być twarz
  sufit(p, ku, H) { this.tryb = 'sufit'; this.root.visible = true; this.t = 0; this.H = H; const y = _a.set(ku.x - p.x, 0, ku.z - p.z).normalize(), z = _b.set(0, -1, 0), x = _c.crossVectors(y, z); _m.makeBasis(x, y, z); this.root.quaternion.setFromRotationMatrix(_m); const s = this.root.scale.x; this.root.position.set(p.x, H - 0.27, p.z).addScaledVector(y, -1.5 * s); this.siegaj = 0; this.przech = 0; this.przechC = 0.35; }
  skok(przod) { this.tryb = 'skok'; this.t = 0; this.p0 = this.root.position.clone(); this.q0 = this.root.quaternion.clone(); this.kier = przod.clone(); this.kier.y = clamp(this.kier.y, -0.8, 0.8); this.kier.normalize(); }
  twarz(o) { return this.B.Head.localToWorld(o.copy(this.glowaL)); }
  obroc(b, ax, ay, az, kat) { _d.set(ax, ay, az).applyQuaternion(this.root.quaternion); _q.setFromAxisAngle(_d, kat); b.getWorldQuaternion(_q2).premultiply(_q); b.parent.getWorldQuaternion(_q3).invert(); b.quaternion.copy(_q3.multiply(_q2)); b.updateMatrixWorld(true); }
  krok(dt, glowa) {
    if (!this.root.visible) return; this.t += dt; const f = (this.faza += dt), { B, u } = this, R = this.root, T = this._t ??= Array.from({ length: 5 }, () => V()); if (Math.random() < dt * 0.45) this.drg = 1; this.drg *= Math.exp(-dt * 7); const dr = Math.sin(f * 61) * this.drg; u.uUsm.value += (this.usm - u.uUsm.value) * Math.min(1, dt * 5); this.przech += (this.przechC - this.przech) * Math.min(1, dt * 2.2);
    for (const [o, q, p] of this.spocz) { o.quaternion.copy(q); o.position.copy(p); }
    if (this.tryb === 'skok') { const k = clamp(this.t / 0.42), w = k * k * (1.6 - 0.6 * k), s = R.scale.x, z = _b.copy(this.kier).negate(), x = _c.crossVectors(_a.set(0, 1, 0), z).normalize(), y = _a.crossVectors(z, x); _m.makeBasis(x, y, z); _q.setFromRotationMatrix(_m); const cel = _e.copy(glowa).addScaledVector(this.kier, lerp(0.5, 0.21, k)); const K = _f.set(0, 1.53, 0.28).multiplyScalar(s).applyQuaternion(_q); cel.sub(K); R.position.lerpVectors(this.p0, cel, gl(w) * 0.4 + w * 0.6); R.quaternion.slerpQuaternions(this.q0, _q, clamp(k * 1.5)); this.usm = 1; u.uRoz.value = k; }
    R.updateMatrixWorld(true);
    if (this.tryb === 'sufit') {
      const od = Math.sin(f * 1.4), H = this.H - 0.015, l = (x, y, z, o) => R.localToWorld(o.set(x, y, z)); this.obroc(B.Spine1, 1, 0, 0, 0.05 * od + 0.06); this.obroc(B.Spine2, 0, 1, 0, 0.10 * Math.sin(f * 0.7)); this.obroc(B.Neck, 1, 0, 0, -0.35);
      [['Left', 1], ['Right', -1]].forEach(([n, s]) => { const c = l(s * 0.72, 1.62 + s * 0.1, 0, T[0]); c.y = H - 0.02; solveArm(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], c, l(s * 0.75, 1.1, 1.2, T[1])); const g = l(s * 0.55, 0.62 - s * 0.10, 0, T[2]); g.y = H - 0.09; solveArm(B[n + 'UpLeg'], B[n + 'Leg'], B[n + 'Foot'], g, l(s * 0.8, 1.1, 1.0, T[3])); });
    } else {
      const sk = this.tryb === 'skok', si = sk ? 1 : this.siegaj, od = Math.sin(f * 1.1); this.obroc(B.Hips, 0, 0, 1, 0.025 * Math.sin(f * 0.55)); this.obroc(B.Spine, 1, 0, 0, 0.10 + this.pochyl + 0.02 * od); this.obroc(B.Spine1, 0, 1, 0, 0.05 * Math.sin(f * 0.43) + dr * 0.03); this.obroc(B.Spine2, 1, 0, 0, 0.10 + this.pochyl * 0.6);
      [['Left', 1], ['Right', -1]].forEach(([n, s]) => { const c = R.localToWorld(T[0].set(s * lerp(0.33, sk ? 0.34 : 0.24, si), lerp(0.78 + 0.02 * od, sk ? 1.50 : 1.24 + s * 0.05, si) + 0.02 * Math.sin(f * 1.7 + s), lerp(0.20, sk ? 0.62 : 0.62, si) + dr * 0.02)); solveArm(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], c, R.localToWorld(T[1].set(s * 1.0, 0.7, -0.5))); });
    }
    // palce drgają jak pajęcze nogi, głowa patrzy na widza i powoli się przechyla
    for (const [n, s] of [['Left', 1], ['Right', -1]]) for (let k = 1; k <= 3; k++) { const b = B[`${n}HandMiddle${k}`]; if (b) { _q.setFromAxisAngle(_d.set(1, 0, 0), 0.30 + 0.12 * Math.sin(f * 2.3 + k + s)); b.quaternion.multiply(_q); } }
    aimBone(B.Head, this.twarz(T[4]), glowa, 1, this.tryb === 'sufit' ? 1.7 : 0.8); const os = _e.copy(glowa).sub(B.Head.getWorldPosition(_f)).normalize(); _q.setFromAxisAngle(os, this.przech + dr * 0.08); B.Head.getWorldQuaternion(_q2).premultiply(_q); B.Head.parent.getWorldQuaternion(_q3).invert(); B.Head.quaternion.copy(_q3.multiply(_q2)); B.Head.updateMatrixWorld(true);
    for (const e of this.o) { const m = this.oczy * (0.85 + 0.15 * Math.sin(f * 9.1)); e.visible = m > 0.01; e.material.opacity = Math.min(1, m); e.scale.setScalar(0.030 * (0.7 + 0.3 * m) / R.scale.x); }
  }
}

// ---------- ściekające krople: zbierają się pod sufitem, wydłużają, spadają i zostawiają plamki ----------
const NK = 26, NP = 34;
export class Krople {
  constructor(scene, H) {
    this.H = H; const g = new THREE.SphereGeometry(1, 10, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - y * 0.75; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.9); } } g.computeVertexNormals(); this.m = new THREE.InstancedMesh(g, materialS({ kolor: 0x2a0303, sz: 0.16 }), NK); this.m.frustumCulled = false; scene.add(this.m);
    const f = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2); this.pl = new THREE.InstancedMesh(f, materialS({ kolor: 0x1c0202, sz: 0.2 }), NP); this.pl.frustumCulled = false; this.pl.material.polygonOffset = true; this.pl.material.polygonOffsetFactor = this.pl.material.polygonOffsetUnits = -3; scene.add(this.pl); this.L = []; this.S = []; this.zero();
  }
  kolor(a, b) { this.m.material.uniforms.kolor.value.set(a); this.pl.material.uniforms.kolor.value.set(b); }
  zero() { this.L.length = this.S.length = 0; this.m.count = this.pl.count = 0; }
  dodaj(x, z, r = rnd(0.006, 0.011), y0 = this.H) { if (this.L.length < NK) this.L.push({ x, z, r, t: 0, y: y0, y0, v: 0, zb: rnd(0.5, 1.1) }); }
  krok(dt, blat, naUpadek) {
    for (let i = this.L.length - 1; i >= 0; i--) { const k = this.L[i]; k.t += dt; if (k.t < k.zb) { k.y = k.y0 - k.r * 1.2 * gl(k.t / k.zb); k.w = 1 + 0.9 * gl(k.t / k.zb); } else { k.v += 9.81 * dt; k.y -= k.v * dt; k.w = Math.min(2.2, 1 + k.v * 0.22); const pod = blat(k.x, k.z); if (k.y <= pod) { this.L.splice(i, 1); if (this.S.length >= NP) this.S.shift(); this.S.push({ x: k.x, y: pod + 0.004, z: k.z, r: k.r * rnd(2.0, 3.4), t: 0, k: rnd(6.28), s: rnd(0.75, 1) }); naUpadek?.(_a.set(k.x, pod, k.z), k.r); } } }
    this.L.forEach((k, i) => { const u = k.t < k.zb ? gl(k.t / k.zb) : 1; _m.makeScale(k.r * u / Math.sqrt(k.w), k.r * u * k.w, k.r * u / Math.sqrt(k.w)); _m.setPosition(k.x, k.y, k.z); this.m.setMatrixAt(i, _m); }); this.m.count = this.L.length; this.m.instanceMatrix.needsUpdate = true;
    this.S.forEach((s, i) => { s.t += dt; const r = s.r * (0.4 + 0.6 * gl(s.t / 0.12)); _m.makeRotationY(s.k).scale(_b.set(r, 1, r * s.s)); _m.setPosition(s.x, s.y + i * 2e-5, s.z); this.pl.setMatrixAt(i, _m); }); this.pl.count = this.S.length; this.pl.instanceMatrix.needsUpdate = true;
  }
}
