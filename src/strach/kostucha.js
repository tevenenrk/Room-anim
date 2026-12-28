import * as THREE from 'three';
import { materialS, U } from './swiat.js';
import { zrobKose, Smuga } from './kosa.js';

// Kostucha z trybu „Kostucha” (vr-brainstorm): ten sam model, kosa i ruchy, tylko światło liczy wspólny materiał tego trybu.
// Wychodzi, podchodzi, bierze zamach i rozpada się w żar tuż przed cięciem.
export const POSES = {
  carry: { px: -0.3, py: 1.02, pz: 0.16, pitch: 0.1, yaw: -Math.PI / 2, lh: 0 },
  windup: { px: -0.42, py: 1.78, pz: 0.08, pitch: Math.PI / 2 - 0.5, yaw: -2.3, lh: 1 },
};
export const SWING = { px: -0.1, pz: 0.4 };
const MODEL_SCALE = 1.15;
const GRIP2 = 0.3;                     // druga dłoń na drzewcu (m od pivotu)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
// obrót kości tak, by kierunek (kość → childWorld) wskazywał desiredWorld; k = ułamek obrotu
export function aimBone(bone, childWorld, desiredWorld, k = 1, maxAng = Math.PI) {
  bone.getWorldPosition(_a);
  const from = _b.subVectors(childWorld, _a).normalize(), to = _c.subVectors(desiredWorld, _a).normalize();
  _q.setFromUnitVectors(from, to);
  const ang = 2 * Math.acos(Math.min(1, Math.abs(_q.w)));
  const f = Math.min(k, ang > 1e-5 ? maxAng / ang : 1);
  if (f < 1) _q.slerp(_q3.identity(), 1 - f);
  bone.getWorldQuaternion(_q2);
  _q2.premultiply(_q);
  bone.parent.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(_q2));
  bone.updateMatrixWorld(true);
}
// IK dwóch kości (ramię–przedramię) z biegunem łokcia
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3(), _D = new THREE.Vector3(), _P = new THREE.Vector3(), _E = new THREE.Vector3();
export function solveArm(upper, lower, hand, target, pole) {
  const A = upper.getWorldPosition(_A), B = lower.getWorldPosition(_B), C = hand.getWorldPosition(_C), l1 = A.distanceTo(B), l2 = B.distanceTo(C), d = _D.subVectors(target, A), dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3); d.normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pd = _P.subVectors(pole, A); pd.addScaledVector(d, -pd.dot(d)); if (pd.lengthSq() < 1e-6) pd.set(0, -1, 0); pd.normalize();
  aimBone(upper, B, _E.copy(A).addScaledVector(d, x).addScaledVector(pd, h)); aimBone(lower, hand.getWorldPosition(_C), _E.copy(A).addScaledVector(d, dist));
}
export const lerpPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };


export class Kostucha {
  constructor(gltf, scene, cien, cz) {
    this.cz = cz; this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.pivot = new THREE.Group(); this.root.add(this.pivot); this.uZnik = { value: 0 }; this.ped = { value: new THREE.Vector3() }; this.uGn = { value: 0 }; const wsp = { uZnik: this.uZnik }, stare = [];
    const k = zrobKose(); this.pivot.add(k.g); this.smuga = new Smuga(); this.smuga.ukryj(); scene.add(this.smuga.mesh);
    k.g.traverse((o) => { if (!o.isMesh) return; const m = o.material, ost = o === k.ostrze; stare.push(m); o.material = materialS({ map: m.map, kolor: m.color.getHex(), sz: ost ? 0.24 : m.metalness > 0.5 ? 0.35 : 0.75, uni: { ...wsp, uRuny: { value: m.emissiveMap || null }, uGn: this.uGn }, fDekl: ost ? 'uniform sampler2D uRuny; uniform float uGn;' : '', frag: ost ? 'zr += texture2D(uRuny, vU).rgb * uGn;' : '' }); o.frustumCulled = false; cien.dodaj(o); }); for (const m of stare) m.dispose();
    const m = gltf.scene, B = this.B = {}; m.scale.setScalar(MODEL_SCALE); this.root.updateMatrixWorld(true); const kop = this.root.matrixWorld.clone().invert(); this.root.add(m); this.model = m;
    m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const s = o.material; o.material = materialS({ map: s.map, normalMap: s.normalMap, sz: 0.62, uni: { ...wsp, ped: this.ped }, wDekl: 'uniform vec3 ped; uniform float uCzas;', wierz: '', poSk: '{ float dol = smoothstep(0.95, 0.05, position.y) * smoothstep(0.02, 0.16, length(position.xz)); vec2 q = position.xz * 7.0; float f = sin(uCzas * 1.7 + position.y * 6.0 + q.x) * 0.6 + sin(uCzas * 2.9 - position.y * 9.0 + q.y * 1.3) * 0.4; vP += vN * f * 0.018 * dol - ped * dol * dol * (0.75 + 0.25 * f); }', frag: 'if (!gl_FrontFacing) ao = 0.10;' }); cien.dodaj(o); } if (o.isBone || o.name === 'headfront') B[o.name.replace('mixamorig', '')] = o; });
    this.root.updateMatrixWorld(true); this.eyeSprites = [];
    const glow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.1, 'rgba(255,190,90,1)'); g.addColorStop(0.26, 'rgba(255,90,20,0.55)'); g.addColorStop(0.55, 'rgba(255,40,0,0.14)'); g.addColorStop(1, 'rgba(255,30,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })(); this.glow = glow;
    for (const sx of [-1, 1]) { const w = m.localToWorld(new THREE.Vector3(sx * 0.036 + 0.002, 1.503, 0.15)), e = new THREE.Group(); e.position.copy(B.Head.worldToLocal(w)); e.position.z += 0.02; B.Head.add(e); const sp = new THREE.Sprite(okoMat(glow)); sp.renderOrder = 30; e.add(sp); this.eyeSprites.push(sp); sp.userData.s = sx; }
    this.popraw(m); this.spocz = Object.values(B).filter((o) => o.isBone).map((o) => [o, o.quaternion.clone()]);
    this.nogi = ['Left', 'Right'].map((n) => { const f = B[n + 'Foot'], p = f.getWorldPosition(new THREE.Vector3()).applyMatrix4(kop), q = f.getWorldQuaternion(new THREE.Quaternion()).premultiply(this.root.getWorldQuaternion(new THREE.Quaternion()).invert()); return { u: B[n + 'UpLeg'], l: B[n + 'Leg'], f, p, q }; });
    this.zero();
  }
  zero() { this.root.visible = false; this.smuga.ukryj(); this.pose = { ...POSES.carry }; this.walk = this.twist = this.breath = this.ww = this.gniew = this.wskaz = this.przechyl = this.przechylC = this.zgarb = this.dymi = this.dymAcc = 0; this.oczy = 1; this.lookAt = this.viewer = null; this.uZnik.value = this.uGn.value = 0; this._ost = null; this.ped.value.set(0, 0, 0); }
  scytheLocal(x, y, z, out) { return out.set(x, y, z).applyQuaternion(this.pivot.quaternion).add(this.pivot.position); }
  // Luźna szata była w modelu przyklejona na sztywno do dłoni i przy zamachu sterczała jak deska.
  // Tkanina dalej od ręki idzie więc z tułowiem, a rękaw przy ręce — z ręką.
  popraw(m) {
    const B = this.B, v = new THREE.Vector3(), q = new THREE.Vector3(), S = (a, b) => [B[a].getWorldPosition(new THREE.Vector3()), B[b].getWorldPosition(new THREE.Vector3())], odc = (p, [a, b]) => { const d = q.subVectors(b, a), t = THREE.MathUtils.clamp(((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / d.lengthSq(), 0, 1); return Math.hypot(p.x - a.x - d.x * t, p.y - a.y - d.y * t, p.z - a.z - d.z * t); };
    m.traverse((o) => {
      if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight, K = o.skeleton.bones, nr = (n) => K.indexOf(B[n]), hip = nr('Hips'), pas = nr('Spine'), pie = nr('Spine2');
      const str = K.map((b) => { let x = b; while (x && x !== m) { if (x === B.LeftArm) return 0; if (x === B.RightArm) return 1; x = x.parent; } return -1; }), kon = [0, 1].map((k) => { const s = k ? 'Right' : 'Left'; return [S(s + 'Arm', s + 'ForeArm'), S(s + 'ForeArm', s + 'Hand'), S(s + 'Hand', s + 'HandMiddle3')]; });
      const nog = new Map(); for (const s of ['Left', 'Right']) { const g = S(s + 'Leg', s + 'Foot'), st = S(s + 'Foot', s + 'Toe_End'), gol = nr(s + 'Leg'); for (const [n, f] of [['UpLeg', 0], ['Leg', 0], ['Foot', 1], ['ToeBase', 1], ['Toe_End', 1]]) nog.set(nr(s + n), { g: n === 'UpLeg' ? S(s + 'UpLeg', s + 'Leg') : g, s: st, gol, stopa: f }); for (const n of s === 'Left' ? ['Bone_013', 'Bone_012'] : ['Bone_008', 'Bone_007']) nog.set(nr(n), { g, s: st, gol, stopa: 0 }); }
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); let zab = 0; const y = v.y / MODEL_SCALE;
        for (let j = 0; j < 4; j++) { const b = SI.getComponent(i, j), w = SW.getComponent(i, j), s = str[b]; if (s < 0 || !w) continue; const [g, p, d] = kon[s], od = Math.min(odc(v, g), odc(v, p), odc(v, d)), k = THREE.MathUtils.smoothstep(od, 0.075, 0.19); zab += w * k; SW.setComponent(i, j, w * (1 - k)); }
        // tkanina przyklejona do stóp idzie z goleniem, a dalej od nogi — częściowo z biodrami
        for (let j = 0; j < 4; j++) { const b = SI.getComponent(i, j), w = SW.getComponent(i, j), q2 = nog.get(b); if (!q2 || !w) continue; const od = Math.min(odc(v, q2.g), odc(v, q2.s)), k = THREE.MathUtils.smoothstep(od, 0.06, 0.13); if (q2.stopa) SI.setComponent(i, j, k > 0.5 ? q2.gol : b); else { const u = w * THREE.MathUtils.smoothstep(od, 0.08, 0.2) * 0.55; zab += u; SW.setComponent(i, j, w - u); } }
        if (zab < 0.004) continue; const cel = y < 0.95 ? hip : y < 1.12 ? pas : pie; let slot = -1, mn = 9; for (let j = 0; j < 4; j++) { if (SI.getComponent(i, j) === cel) { slot = j; break; } const w = SW.getComponent(i, j); if (w < mn) { mn = w; slot = j; } }
        if (SI.getComponent(i, slot) === cel) SW.setComponent(i, slot, SW.getComponent(i, slot) + zab); else { SI.setComponent(i, slot, cel); SW.setComponent(i, slot, zab); } let sum = 0; for (let j = 0; j < 4; j++) sum += SW.getComponent(i, j); for (let j = 0; j < 4; j++) SW.setComponent(i, j, SW.getComponent(i, j) / sum);
      }
      SI.needsUpdate = SW.needsUpdate = true;
    });
  }
  // obrót kości wokół osi podanej w układzie postaci
  obroc(b, ax, ay, az, kat) { if (Math.abs(kat) < 1e-4 || !b) return; _d.set(ax, ay, az).applyQuaternion(this.root.quaternion); _q.setFromAxisAngle(_d, kat); b.getWorldQuaternion(_q2).premultiply(_q); b.parent.getWorldQuaternion(_q3).invert(); b.quaternion.copy(_q3.multiply(_q2)); b.updateMatrixWorld(true); }
  updateModel(dt, moving) {
    const B = this.B, T = this._t ??= Array.from({ length: 6 }, () => new THREE.Vector3()), br = this.breath;
    this.ww += ((moving ? 1 : 0) - this.ww) * Math.min(1, dt * 3.2); const ww = this.ww;
    for (const [o, q] of this.spocz) o.quaternion.copy(q);
    // chód: stopy stoją w miejscu na podłodze, a ciało przechodzi nad nimi; lewa noga lekko powłóczy
    const cyk = this.walk / (Math.PI * 2), KROK = 1, FS = 0.6, fala = Math.sin(this.walk), odd = Math.sin(br * 1.25);
    this.model.position.set(fala * 0.03 * ww, (-0.022 - 0.014 * Math.cos(this.walk * 2)) * ww - 0.01 + odd * 0.004, 0);
    this.root.updateMatrixWorld(true);
    this.obroc(B.Hips, 0, 1, 0, -Math.cos(this.walk) * 0.1 * ww);
    this.obroc(B.Spine, 1, 0, 0, 0.07 + 0.06 * ww + (this.zgarb || 0)); this.obroc(B.Spine1, 0, 1, 0, this.twist + Math.cos(this.walk) * 0.15 * ww); this.obroc(B.Spine2, 1, 0, 0, 0.05 + odd * 0.022); this.obroc(B.Spine2, 0, 0, 1, -fala * 0.035 * ww);
    this.nogi.forEach((n, k) => {
      let c = cyk + k * 0.5; c -= Math.floor(c); let z, y = 0, p = 0; const zas = KROK * FS;
      if (c < FS) { const t = c / FS; z = zas * (0.5 - t); p = t < 0.12 ? -0.28 * (1 - t / 0.12) : t > 0.72 ? ((t - 0.72) / 0.28) ** 2 * 0.42 : 0; y = p > 0 ? p * 0.13 : -p * 0.02; }
      else { const t = (c - FS) / (1 - FS), e = t * t * (3 - 2 * t); z = zas * (e - 0.5); y = Math.sin(Math.PI * t) * (k ? 0.085 : 0.05) + (1 - t) ** 3 * 0.055; p = 0.42 * (1 - e) ** 2 - 0.28 * e * e; }
      const cel = this.root.localToWorld(T[0].set(n.p.x * (0.9 + 0.1 * (1 - ww)), n.p.y + y * ww, n.p.z + (z - 0.06) * ww + (k ? -0.05 : 0.06) * (1 - ww))), bieg = this.root.localToWorld(T[1].set(n.p.x * 1.3, 0.7, 2));
      solveArm(n.u, n.l, n.f, cel, bieg);
      _q.copy(this.root.quaternion); _q2.setFromAxisAngle(_d.set(1, 0, 0), p * ww); _q.multiply(_q2).multiply(n.q); n.f.parent.getWorldQuaternion(_q3).invert(); n.f.quaternion.copy(_q3.multiply(_q)); n.f.updateMatrixWorld(true);
    });
    // głowa: patrzy na gracza, z drobnym drganiem i przechyłem
    if (this.lookAt) aimBone(B.Head, B.headfront.getWorldPosition(T[0]), this.lookAt, 0.85, 0.95); else this.obroc(B.Head, 1, 0, 0, 0.25);
    this.przechyl = (this.przechyl || 0) + ((this.przechylC || 0) - (this.przechyl || 0)) * Math.min(1, dt * 1.8); this.obroc(B.Head, 0, 0, 1, this.przechyl + Math.sin(br * 0.63) * 0.03);
    // ręce: prawa na kosie, lewa zwisa, wskazuje gracza albo też chwyta drzewce
    const pr = this.root.localToWorld(T[1].set(-0.6, 0.9, -0.35)), pl = this.root.localToWorld(T[2].set(0.6, 0.9, -0.35)), piv = this.root.localToWorld(T[0].copy(this.pivot.position));
    solveArm(B.RightArm, B.RightForeArm, B.RightHand, piv, pr);
    const lh = this.pose.lh, ws = (this.wskaz || 0) * (1 - lh);
    if (ws < 0.99 && lh < 0.99) { this.obroc(B.LeftArm, 1, 0, 0, (Math.cos(this.walk) * 0.16 * ww + 0.02) * (1 - ws) * (1 - lh)); this.obroc(B.LeftForeArm, 1, 0, 0, (-0.24 + odd * 0.03) * (1 - ws) * (1 - lh)); }
    if (ws > 0.01 && this.lookAt) { const b = B.LeftArm.getWorldPosition(T[3]), c = T[4].copy(this.lookAt); c.y -= 0.12; c.sub(b).normalize().multiplyScalar(0.56).add(b); c.y += Math.sin(br * 2.1) * 0.012; const cur = B.LeftHand.getWorldPosition(T[5]).lerp(c, ws); solveArm(B.LeftArm, B.LeftForeArm, B.LeftHand, cur, pl); }
    if (lh > 0.01) { const grip = this.root.localToWorld(this.scytheLocal(0, GRIP2, 0, T[3])), cur = B.LeftHand.getWorldPosition(T[4]); solveArm(B.LeftArm, B.LeftForeArm, B.LeftHand, cur.lerp(grip, lh), pl); }
    // palce: prawa dłoń zaciśnięta na drzewcu; lewa luźna, wskazująca albo zaciśnięta
    for (const [st, z] of [['Right', 0.95], ['Left', Math.max(lh * 0.95, 0.22 * (1 - ws))]]) for (const p of ['Middle', 'Pinky']) for (let k = 1; k <= 3; k++) { const b = B[`${st}Hand${p}${k}`]; if (b) { _q.setFromAxisAngle(_d.set(1, 0, 0), (p === 'Pinky' && st === 'Left' ? Math.max(z, ws * 0.8) : z) * (k === 1 ? 0.8 : 0.95)); b.quaternion.multiply(_q); } }
    // żar w oczach: przygasa, gdy głowa się odwraca
    const fl = 0.86 + 0.14 * Math.sin(br * 23) * Math.sin(br * 7.3); let pat = 1, bok = 0;
    if (this.viewer) { const hp = B.Head.getWorldPosition(T[0]), hf = B.headfront.getWorldPosition(T[1]).sub(hp).normalize(), v = T[2].copy(this.viewer).sub(hp).normalize(); pat = hf.dot(v); bok = hf.z * v.x - hf.x * v.z; }
    for (const s of this.eyeSprites) { const o = THREE.MathUtils.smoothstep(pat - Math.max(0, -bok * s.userData.s) * 0.55, 0.18, 0.5) * (this.oczy ?? 1); s.scale.setScalar(0.062 * fl * (1 + 0.35 * (this.gniew || 0))); s.material.opacity = o; s.visible = o > 0.01; }
  }
  krok(dt, moving) {
    this.breath += dt; const p = this.pose, P = this.root.position; this.pivot.position.set(p.px, p.py, p.pz); this.pivot.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); this.pivot.updateMatrix(); this.root.updateMatrixWorld(true); this.updateModel(dt, moving);
    const L = this._ost ??= P.clone(), v = _d.subVectors(P, L); L.copy(P); v.y = 0; const pr = dt > 0 ? v.length() / dt : 0; if (pr > 0.01 && pr < 3) v.multiplyScalar(0.09 / dt); else v.set(0, 0, 0); this.ped.value.lerp(v, Math.min(1, dt * 4)); this.uGn.value += (this.gniew * (1.5 + 0.5 * Math.sin(this.breath * 9)) - this.uGn.value) * Math.min(1, dt * 3);
    if (this.dymi > 0.01) { this.dymAcc += dt * 26 * this.dymi; while (this.dymAcc >= 1) { this.dymAcc--; const a = Math.random() * 6.283, r = 0.1 + Math.random() * 0.3, wys = Math.random() < 0.72 ? 0.05 + Math.random() * 0.22 : 0.3 + Math.random() * 1.2; this.cz.dodaj({ x: P.x + Math.cos(a) * r, y: P.y + wys, z: P.z + Math.sin(a) * r, vx: Math.cos(a) * 0.12, vy: 0.02 + Math.random() * 0.05, vz: Math.sin(a) * 0.12, life: 1.6 + Math.random() * 2, s: 0.26 + Math.random() * 0.2, typ: 2, r: 0.012, g: 0.012, b: 0.018, a: 0.19, unos: 0.015, opor: 0.5, wzrost: 1.6, miota: 0.25 }); } }
  }
}
// żar w oczodołach: zasłania go pokój, ale nie własna twarz (oczodoły są głębokie)
export function okoMat(map, color = 0xffffff, przod = 0.13) { const mt = new THREE.SpriteMaterial({ map, color, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, transparent: true, fog: false }); mt.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', `{ vec4 bl = projectionMatrix * (mvPosition + vec4(0.0, 0.0, ${przod.toFixed(3)}, 0.0)); gl_Position.z = bl.z / bl.w * gl_Position.w; }\n#include <logdepthbuf_vertex>`); }; mt.customProgramCacheKey = () => 'oko' + przod; return mt; }
