import * as THREE from 'three';
import { V, Q, clamp, lerp } from '../matma.js';
import { U, materialS } from './swiat.js';

// Olbrzym: cała ręka (palce, dłoń, przedramię, łokieć, ramię, bark), tułów i głowa z jednym okiem. Wszystko jest bryłami liczonymi tutaj, więc z bliska nie widać pikseli tekstury.
// Układ dłoni: nadgarstek w zerze, palce wzdłuż +Z, grzbiet dłoni +Y, kciuk po stronie +X (prawa ręka). Wymiary w jednostkach dłoni; skala() dobiera je do pokoju.
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q();
const toczona = (P, n = 14, sy = 0.86) => new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0005), z)), n).rotateX(Math.PI / 2).scale(1, sy, 1);
const czlon = (L, a, b) => toczona([[0, -a * 0.62], [a * 0.72, -a * 0.36], [a * 1.06, 0], [a * 0.9, L * 0.22], [lerp(a, b, 0.55) * 0.86, L * 0.58], [b * 1.04, L * 0.9], [b * 0.86, L + b * 0.3], [0, L + b * 0.62]]);
const SKORA = `{ float n1 = texture2D(szum, vO.xz * 0.9 + vO.y * 0.7).r, n2 = texture2D(szum, vO.zy * 2.7 + vO.x * 1.9).b, n3 = texture2D(szum, vO.xz * 9.0 + vO.y * 6.0).a, zm = texture2D(szum, vec2(vO.z * 7.5, vO.x * 0.8 + vO.y * 0.6)).g;
  a *= 0.40 + 0.8 * n1; a = mix(a, a * vec3(0.42, 0.30, 0.30), smoothstep(0.50, 0.74, n2) * 0.8); a *= 0.78 + 0.44 * n3; a *= 1.0 - 0.45 * smoothstep(0.62, 0.9, zm);
  N = normalize(N + (texture2D(szum, vO.zx * 4.3 + vO.y * 3.0).rgb - 0.5) * 0.55 + vec3(0.0, 0.0, (zm - 0.5) * 0.5)); szo = 0.55 + 0.25 * n3;
  if (vP.y > uHs) { float ks = max(dot(N, normalize(vec3(-0.35, 0.8, 0.45))), 0.0); zr += a * vec3(0.55, 0.62, 0.8) * (0.3 + 1.2 * ks) * smoothstep(uHs, uHs + 0.8, vP.y); }
  { vec3 Vs = normalize(cameraPosition - vP); float rb = pow(1.0 - max(dot(N, Vs), 0.0), 3.0); zr += a * (vec3(0.17, 0.18, 0.22) * (0.6 + 0.4 * N.y) + vec3(0.30, 0.34, 0.46) * rb); } }`;

export const LF = 3.3, LA = 3.8, RH = 2.4;      // długość przedramienia i ramienia, promień czaszki
// Tułów leży pochylony nad dachem, głową w stronę widza: X – ku lewemu barkowi, Y – wzdłuż kręgosłupa ku głowie, Z – przód klatki.
const TX = V(0, 0, 1), TY = V(-0.94, 0.34, 0).normalize(), TZ = V(-0.34, -0.94, 0).normalize();
export const GLOWA = V().addScaledVector(TX, 2.9).addScaledVector(TY, 3.0).addScaledVector(TZ, 0.8);      // środek czaszki względem prawego barku

export class Olbrzym {
  constructor(scene, cien) {
    this.uSk = { uHs: { value: 2.6 } }; this.s = 1.3;
    const sk = this.sk = materialS({ kolor: 0x6e5c46, sz: 0.62, side: THREE.FrontSide, uni: this.uSk, fDekl: 'uniform float uHs;', frag: SKORA }), paz = materialS({ kolor: 0x2b2418, sz: 0.38, side: THREE.FrontSide, frag: '{ a *= 0.6 + 0.8 * texture2D(szum, vO.xz * 6.0).r; }' });
    const g = this.g = new THREE.Group(), dlon = this.dlon = new THREE.Group(); g.add(dlon); g.visible = false; scene.add(g);
    const M = (geo, mat, rodz = dlon, rzuca = true) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; rodz.add(o); if (rzuca) cien.dodaj(o); return o; };
    // przedramię od nadgarstka do łokcia
    M(toczona([[0.30, 0.12], [0.36, 0], [0.34, -0.25], [0.45, -1.2], [0.56, -2.3], [0.54, -2.9], [0.47, -LF]], 20, 0.78), sk, g); M(new THREE.SphereGeometry(0.36, 16, 12).scale(1, 0.72, 1), sk, g).position.set(0.05, 0.02, 0.02);
    M(new THREE.SphereGeometry(0.56, 16, 12).scale(1, 0.82, 1), sk, g, false).position.set(0, 0, -LF);
    // ramię sięga od łokcia do barku, a bark siedzi w tułowiu; widać je przez dziurę w suficie
    const ram = this.ram = new THREE.Group(), tul = this.tul = new THREE.Group(); ram.visible = tul.visible = false; scene.add(ram, tul);
    M(toczona([[0.47, 0], [0.55, 0.5], [0.68, 1.8], [0.66, 2.9], [0.62, LA]], 18, 0.85), sk, ram, false); M(new THREE.SphereGeometry(1.0, 16, 12), sk, ram, false).position.set(0, 0, LA);
    tul.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(TX, TY, TZ));
    M(new THREE.SphereGeometry(1, 20, 14).scale(3.3, 3.0, 1.9), sk, tul, false).position.set(2.9, -1.8, -0.1); M(new THREE.SphereGeometry(1, 14, 10).scale(1.9, 1.5, 1.5), sk, tul, false).position.set(2.9, 1.0, 0.1); M(new THREE.SphereGeometry(1.0, 14, 10), sk, tul, false).position.set(5.8, 0, 0);
    // śródręcze: spłaszczona bryła z poduszkami od strony wnętrza dłoni
    M(new THREE.SphereGeometry(1, 22, 16).scale(0.60, 0.21, 0.66), sk).position.set(0, 0, 0.60); M(new THREE.SphereGeometry(1, 14, 10).scale(0.26, 0.16, 0.40), sk).position.set(0.34, -0.10, 0.36); M(new THREE.SphereGeometry(1, 14, 10).scale(0.22, 0.13, 0.36), sk).position.set(-0.34, -0.09, 0.42);
    // palce: mały, serdeczny, środkowy, wskazujący i kciuk; każdy to trzy człony jeden w drugim
    const P = [[-0.42, 1.08, 0.84, 0.118, -0.20], [-0.15, 1.20, 1.06, 0.135, -0.07], [0.13, 1.22, 1.16, 0.142, 0.05], [0.40, 1.16, 1.04, 0.135, 0.17]]; this.palce = [];
    const palec = (L, r, rodz) => { const s = [], dl = [0.46, 0.30, 0.24].map((k) => k * L); let p = rodz; dl.forEach((d, i) => { const o = new THREE.Group(); if (i) o.position.z = dl[i - 1]; p.add(o); M(czlon(d, r * (1 - 0.13 * i), r * (1 - 0.13 * (i + 1))), sk, o); if (i === 2) { const n = M(new THREE.SphereGeometry(1, 12, 8).scale(r * 0.66, r * 0.22, d * 0.62), paz, o); n.position.set(0, r * 0.52, d * 0.72); n.rotation.x = -0.12; } s.push(o); p = o; }); return { s, dl, r }; };
    for (const [x, z, L, r, k] of P) { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = k; dlon.add(b); this.palce.push({ b, k, ...palec(L, r, b) }); }
    { const b = new THREE.Group(); b.position.set(0.50, -0.06, 0.30); dlon.add(b); this.kciuk = { b, ...palec(0.98, 0.16, b) }; }
    this.kp = [0, 1, 2, 3, 4].map(() => [0.2, 0.2, 0.15]); this.K = Array.from({ length: 20 }, (_, n) => ({ p: V(), pp: V(), v: V(), r: 0.1, i: n < 5 ? -1 : Math.floor((n - 5) / 3), j: n < 5 ? n : (n - 5) % 3 })); this.E = V(); this.B = V();
    // głowa: gałka oka, tęczówka patrzy wzdłuż +Z; powieki to dwie czasze, dookoła twarz przechodząca w czaszkę
    const og = this.og = new THREE.Group(), R = 0.62; og.visible = false; scene.add(og); this.uOko = { uZr: { value: 0.16 }, uKrew: { value: 0.5 } };
    this.galka = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), materialS({ sz: 0.16, side: THREE.FrontSide, uni: this.uOko, fDekl: 'uniform float uZr, uKrew;', frag: `{ vec3 d = normalize(vO); float t = acos(clamp(d.z, -1.0, 1.0)), fi = atan(d.y, d.x), wl = texture2D(szum, vec2(fi * 0.9, t * 0.5)).r, w2 = texture2D(szum, vec2(fi * 2.6, 0.3 + t * 0.2)).b, T = 0.50;
      vec3 bia = vec3(0.80, 0.74, 0.60) * (0.75 + 0.3 * texture2D(szum, d.xy * 0.8).a); float zy = texture2D(szum, vec2(fi * 0.55 + t * 0.6, t * 0.9)).g, zy2 = texture2D(szum, vec2(fi * 1.7 - t, t * 2.2)).a; bia = mix(bia, vec3(0.55, 0.05, 0.03), (smoothstep(0.10, 0.02, abs(zy - 0.5)) * 0.8 + smoothstep(0.06, 0.01, abs(zy2 - 0.5)) * 0.5) * smoothstep(T, 1.5, t) * uKrew);
      vec3 tec = mix(vec3(0.95, 0.62, 0.05), vec3(0.35, 0.50, 0.08), smoothstep(uZr, T, t)) * (0.45 + 0.9 * wl) * (0.7 + 0.5 * w2); tec = mix(tec, vec3(0.04, 0.02, 0.0), smoothstep(T * 0.86, T, t) * 0.9); tec = mix(vec3(0.0), tec, smoothstep(uZr * 0.92, uZr * 1.08, t + (wl - 0.5) * 0.03));
      float wt = smoothstep(T * 1.04, T * 0.98, t); a = mix(bia, tec, wt); zr = tec * wt * 0.35; szo = 0.14; }` })); this.galka.frustumCulled = false; og.add(this.galka);
    const pow = () => { const o = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), sk); o.frustumCulled = false; og.add(o); return o; }; this.pg = pow(); this.pd = pow(); this.pd.scale.y = -1; this.sk.side = THREE.DoubleSide;
    { const r0 = R * 0.93, f0 = Math.asin(r0 / RH), geo = new THREE.RingGeometry(r0, RH, 44, 14), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x0 = p.getX(i), y0 = p.getY(i), rr = Math.hypot(x0, y0), f = lerp(f0, Math.PI / 2, (rr - r0) / (RH - r0)), r = RH * Math.sin(f), x = x0 / rr * r, y = y0 / rr * r, brew = Math.exp(-((y - 0.95) ** 2) / 0.18 - x * x / 2.4) * 0.34, wor = Math.exp(-((y + 0.85) ** 2) / 0.12 - x * x / 1.4) * 0.14; p.setXYZ(i, x, y, 0.20 * Math.exp(-((r - R) ** 2) / 0.10) + brew + wor + RH * Math.cos(f) - RH + 0.12); }
      geo.computeVertexNormals(); const o = new THREE.Mesh(geo, sk); o.frustumCulled = false; og.add(o); const tyl = new THREE.Mesh(new THREE.SphereGeometry(RH, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.15), sk); tyl.position.z = -RH + 0.12; tyl.frustumCulled = false; og.add(tyl); }
    this.mrug = 0; this.zero();
  }
  // wielkość olbrzyma dobrana do pokoju; H – wysokość sufitu (nad nim skórę oświetla księżyc)
  skala(s, H) { this.s = s; this.g.scale.setScalar(s); this.tul.scale.setScalar(s); this.og.scale.setScalar(s); this.uSk.uHs.value = H; }
  zero() { this.g.visible = this.og.visible = this.ram.visible = this.tul.visible = false; for (const k of this.kp) { k[0] = k[1] = 0.2; k[2] = 0.15; } this.ustawPalce(1); this.nowe = this.swieze = true; }
  // kąty palców z this.kp: [u nasady, środkowy, końcowy], piąty to kciuk; roz – rozstawienie palców
  ustawPalce(roz = 1) {
    this.palce.forEach((p, i) => { const [a, b, c] = this.kp[i]; p.b.rotation.set(a, p.k * roz, 0, 'YXZ'); p.s[1].rotation.x = Math.max(0, b); p.s[2].rotation.x = Math.max(0, c); });
    const [a, b, c] = this.kp[4], k = this.kciuk; k.b.rotation.set(0.25 + a * 0.55, 0.95 * (0.55 + 0.45 * roz) - a * 0.25, -0.9, 'YXZ'); k.s[1].rotation.x = b * 0.75; k.s[2].rotation.x = c * 0.7;
  }
  // Cała ręka. W: nadgarstek, d: kierunek od nadgarstka do łokcia, q: ustawienie dłoni (palce +Z, grzbiet +Y), bark0: gdzie bark chciałby być.
  // Przedramię i ramię mają stałą długość, więc bark (a z nim tułów) podąża za ręką, tak jak człowiek pochyla się, gdy sięga głębiej.
  uloz(W, d, q, bark0, dt = 0.016) {
    const g = this.g, s = this.s, E = this.E, B = this.B;
    _z.copy(d).negate().normalize(); _x.set(1, 0, 0).applyQuaternion(q); _x.addScaledVector(_z, -_x.dot(_z)); if (_x.lengthSq() < 1e-5) _x.set(0, 0, 1).addScaledVector(_z, -_z.z); _x.normalize(); _y.crossVectors(_z, _x);
    g.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); g.position.copy(W); this.dlon.quaternion.copy(g.quaternion).invert().multiply(q); g.visible = true;
    E.copy(W).addScaledVector(_z, -LF * s); _y.subVectors(bark0, E).normalize().multiplyScalar(LA * s).add(E); if (this.nowe) B.copy(_y); else B.lerp(_y, Math.min(1, dt * 5)); this.nowe = false;
    const ram = this.ram; _z.subVectors(B, E); const L = Math.max(_z.length(), 0.01); _z.multiplyScalar(1 / L); _x.set(0, 1, 0).cross(_z); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
    ram.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); ram.position.copy(E); ram.scale.set(s, s, L / LA); ram.visible = true; this.tul.position.copy(B); this.tul.visible = true; g.updateMatrixWorld(true);
  }
  // Kule do badania styku: 0–2 przedramię, 3–4 śródręcze, dalej po trzy na palec (koniec każdego członu). Każda ma położenie p, promień r i prędkość v.
  kule(dt, powt = false) {
    const K = this.K, s = this.s, sw = this.swieze; let n = 0; const daj = (m, x, y, z, r) => { const k = K[n++]; if (!powt) k.pp.copy(k.p); k.p.set(x, y, z).applyMatrix4(m); k.r = r * s; if (sw) k.pp.copy(k.p); k.v.subVectors(k.p, k.pp).divideScalar(Math.max(dt, 1e-3)); };
    const mg = this.g.matrixWorld, md = this.dlon.matrixWorld; daj(mg, 0, 0, -0.75, 0.40); daj(mg, 0, 0, -1.65, 0.47); daj(mg, 0, 0, -2.6, 0.52); daj(md, 0, -0.02, 0.38, 0.30); daj(md, 0.04, -0.02, 0.88, 0.33);
    for (let i = 0; i < 5; i++) { const p = i < 4 ? this.palce[i] : this.kciuk; daj(p.s[1].matrixWorld, 0, 0, 0, p.r * 0.95); daj(p.s[2].matrixWorld, 0, 0, 0, p.r * 0.83); daj(p.s[2].matrixWorld, 0, 0, p.dl[2], p.r * 0.7); }
    this.swieze = false; return K;
  }
  // punkt w układzie dłoni → pokój (np. środek chwytu: 0, -0.30, 0.78)
  zDloni(x, y, z, o = V()) { return o.set(x, y, z).applyMatrix4(this.dlon.matrixWorld); }
  // głowa ze środkiem czaszki w c zwrócona twarzą ku `ku`; oko patrzy na cel
  glowa(dt, c, ku, cel, otw = 1, zr = 0.16) { const p = this._gp ||= V(); _z.subVectors(ku, c).normalize(); p.copy(c).addScaledVector(_z, (RH - 0.12) * this.s); this.oko(dt, p, ku, cel, otw, zr); return p; }
  // oko wisi w p, twarzą w stronę `ku`; gałka patrzy na cel, o ile zdoła; otw 0–1. Czubek głowy wypada od strony widza, bo tułów leży za dziurą.
  oko(dt, p, ku, cel, otw = 1, zr = 0.16) {
    const og = this.og; og.visible = true; og.position.copy(p); _z.subVectors(ku, p).normalize(); _x.set(-0.5, 0.85, 0).cross(_z); if (_x.lengthSq() < 1e-4) _x.set(0, 0, 1); _x.normalize(); _y.crossVectors(_z, _x); og.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); og.updateMatrixWorld(true);
    const l = this._l ||= V(0, 0, 1), c = _x.copy(cel).applyMatrix4(_m.copy(og.matrixWorld).invert()).normalize(); c.z = Math.max(c.z, 0.72); c.normalize(); l.lerp(c, Math.min(1, dt * 9)).normalize(); this.galka.quaternion.setFromUnitVectors(_y.set(0, 0, 1), l);
    this.mrug -= dt; if (this.mrug < -0.16) this.mrug = 2.2 + Math.random() * 3.5; const m = this.mrug < 0 ? Math.sin(-this.mrug / 0.16 * Math.PI) : 0, o = clamp(otw) * (1 - m); this.pg.rotation.x = -(0.10 + 0.86 * o) + l.y * -0.5; this.pd.rotation.x = 0.08 + 0.62 * o + l.y * -0.3; this.uOko.uZr.value += (zr - this.uOko.uZr.value) * Math.min(1, dt * 5);
  }
}
// nocne niebo nad wyrwanym sufitem
export function nieboNoca() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { szum: U.szum, uCzas: U.uCzas, uJ: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D szum; uniform float uCzas, uJ; void main(){ vec3 d = normalize(vD); vec3 KS = normalize(vec3(-0.10, 0.34, -1.0)), MG = vec3(0.045, 0.055, 0.080);
      // u góry chmury gasnące ku horyzontowi, w dole morze mgły; księżyc wisi nisko, po stronie, w którą olbrzym odwraca widza
      float hor = exp(-abs(d.y) * 9.0), kd = max(dot(d, KS), 0.0); vec3 c;
      if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.16); float n = textureLod(szum, q * 0.11 + uCzas * 0.004, hor * 4.0).r * 0.65 + textureLod(szum, q * 0.31 - uCzas * 0.006, hor * 5.0).b * 0.35, ch = smoothstep(0.35, 0.75, n);
        c = mix(vec3(0.012, 0.018, 0.035), vec3(0.075, 0.09, 0.125), ch * (1.0 - hor)); c += vec3(0.30, 0.34, 0.42) * (pow(kd, 60.0) * 0.55 + pow(kd, 9.0) * 0.10) * (0.55 + 0.9 * ch) + vec3(0.95, 0.93, 0.84) * smoothstep(0.99880, 0.99905, kd) * (1.0 - 0.75 * ch); }
      else { vec2 q = d.xz / (-d.y + 0.045) * 0.9 + cameraPosition.xz * 0.02; float n = textureLod(szum, q * 0.07 + uCzas * 0.0015, hor * 4.0).r * 0.6 + textureLod(szum, q * 0.21 - uCzas * 0.002, hor * 5.0).b * 0.4, f = smoothstep(0.30, 0.78, n);
        c = mix(vec3(0.010, 0.013, 0.022), vec3(0.050, 0.060, 0.085), f); float od = max(dot(normalize(d.xz + 1e-4), normalize(KS.xz)), 0.0); c += vec3(0.16, 0.18, 0.21) * pow(od, 14.0) * f * smoothstep(0.0, -0.05, d.y) * smoothstep(-0.9, -0.1, d.y); }
      c = mix(c, MG + vec3(0.10, 0.11, 0.13) * pow(kd, 12.0), hor * 0.85); gl_FragColor = vec4(c * uJ, 1.0);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = -20; m.visible = false; return m;
}
