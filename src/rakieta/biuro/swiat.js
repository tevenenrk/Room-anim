import * as THREE from 'three';
import { J } from '../../jezyk.js';
import { WST } from '../../makieta/miasta.js';
import { U, Cien, WODA, mat } from '../../makieta/swiatlo.js';
import { wczytajObrys, SRODKI, KAT } from '../../makieta/arkusze.js';
import { Prenzlau, cienProsty, matCienDrobne } from '../../makieta/miasto.js';
import { Okolica, OKO_C } from '../../makieta/okolica.js';
import { createEarth, REGIONS, R_EARTH, ecef, enu, FILM, SUN_I, sunTransmittance } from '../../ziemia/earth.js';
import { createCumulus } from '../../ziemia/cumulus.js';
import { LAT, LON, NPM, NAROZNIK, naMape, doPokoju, BUD, KAT as KATP, EX, EZ, OS_RAK, SZYB, PIETRO, GRUNT } from './miejsce.js';
import { Budynek } from './budynek.js';
import { Otoczenie } from './otoczenie.js';
import { Dym } from '../rakieta.js';
import { WYS_POKOJU } from '../lot.js';
// Świat rakiety startującej z biura: Prenzlau w skali 1:1 (dane i silnik makiety), dalej prawdziwy teren 26 × 26 km, wyżej planeta.
// Miasto liczy głębię po swojemu, dlatego ma osobny obraz między niebem a pokojem.
const smooth = THREE.MathUtils.smoothstep, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], KAT_B = './assets/rakieta/biuro/', TC = [1000, -900], TP = 13000, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const POWIETRZE = `
  ${FILM}
  float airAvg(float h0, float h1, float H){ float a = exp(-h0 / H), b = exp(-h1 / H), d = h0 - h1; return abs(d) < 2.0 ? a : H * (b - a) / d; }
  vec3 mgla(vec3 col){
#ifndef BEZ_SZYBU
    { vec2 d = vM.xz - vec2(${NAROZNIK.map((v) => v.toFixed(3))}), q = vec2(dot(d, vec2(${EX.map((v) => v.toFixed(6))})), dot(d, vec2(${EZ.map((v) => v.toFixed(6))}))); if (vM.y < ${(PIETRO + GRUNT + 0.9).toFixed(2)} && q.x > 0.0 && q.y > 0.0 && q.x < ${(BUD.x1 - BUD.x0).toFixed(2)} && q.y < ${(BUD.z1 - BUD.z0).toFixed(2)}) discard; }
    if (distance(vM.xz, uSzybP) < ${(SZYB + 0.2).toFixed(1)} && vM.y < ${(PIETRO + GRUNT + 0.35).toFixed(2)}) discard;
#endif
    vec3 v = vM - vOko; float d = max(length(v), 1e-3); vec3 dir = v / d; float h0 = max(vOko.y + ${NPM}, 0.0), h1 = max(vM.y + dot(vM.xz, vM.xz) / 12742000.0 + ${NPM}, 0.0), aR = airAvg(h0, h1, 8000.0), aM = airAvg(h0, h1, 1200.0);
    vec3 br = vec3(5.802e-6, 13.558e-6, 33.1e-6), ext = (br + vec3(0.65e-6, 1.881e-6, 0.085e-6)) * aR + 4.44e-6 * aM, T = exp(-ext * d); float mu = dot(dir, uSl), pR = 0.0596831 * (1.0 + mu * mu), pM = 0.1193662 * 0.4224 * (1.0 + mu * mu) / (2.5776 * pow(max(1e-4, 1.5776 - 1.52 * mu), 1.5));
    vec3 sc = (br * aR * pR + 3.996e-6 * aM * pM) * uTs + (br * aR + 3.996e-6 * aM) * vec3(0.013, 0.017, 0.024); return film((col * vec3(0.80, 0.77, 0.72) * T + sc * (1.0 - T) / ext * ${SUN_I.toFixed(1)}) * uEkspo); }\n`;
const uni = { uTs: { value: V(1, 1, 1) }, uEkspo: { value: 1.05 }, uKryM: { value: 1 }, uCieK: { value: 0 }, uCieCh: { value: null }, uDal: { value: null }, uJez: { value: null }, uSzybP: { value: (() => { const p = naMape(OS_RAK[0], 0, OS_RAK[1]); return new THREE.Vector2(p.x, p.z); })() } };
// te same materiały co w innych trybach, tylko bez logarytmicznej głębi (w obrazie miasta głębia jest zwykła)
export function bezLog(o) { o.traverse((m) => { for (const x of [].concat(m.material || [])) { if (x.isShaderMaterial) { for (const k of ['vertexShader', 'fragmentShader']) x[k] = x[k].replace(/#include <logdepthbuf\w*>/g, ''); } else { const s0 = x.onBeforeCompile, k0 = x.customProgramCacheKey?.bind(x); x.onBeforeCompile = (s, r) => { s0?.call(x, s, r); for (const k of ['vertexShader', 'fragmentShader']) s[k] = s[k].replace(/#include <logdepthbuf\w*>/g, ''); }; x.customProgramCacheKey = () => (k0?.() || '') + 'bezlog'; } x.needsUpdate = true; } }); return o; }
async function teren() { const b = new Int16Array(await (await fetch(KAT_B + 'teren.bin')).arrayBuffer()), n = 261; return (x, z) => { const u = Math.max(0, Math.min(n - 1.001, (x - TC[0] + TP) / (2 * TP) * (n - 1))), v = Math.max(0, Math.min(n - 1.001, (z - TC[1] + TP) / (2 * TP) * (n - 1))), i = u | 0, j = v | 0, a = u - i, c = v - j, q = j * n + i; return ((b[q] * (1 - a) + b[q + 1] * a) * (1 - c) + (b[q + n] * (1 - a) + b[q + n + 1] * a) * c) / 10; }; }
const tex = async (u, renderer) => { const o = await createImageBitmap(await (await fetch(u)).blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }), t = new THREE.Texture(o); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };

export class SwiatBiura {
  constructor(renderer, tlo) {      // tlo: scena rysowana pod miastem (gwiazdy, planety, Ziemia z daleka)
    this.r = renderer; this.tlo = tlo; this.scena = new THREE.Scene(); this.scena.matrixWorldAutoUpdate = true; this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.scena.add(this.g); this.kam = new THREE.PerspectiveCamera(); this.kam.matrixAutoUpdate = this.kam.matrixWorldAutoUpdate = false; this.C = V(0, -(R_EARTH + NPM), 0); this.eye = [0, 100, 0]; this.oko = V(); this.kier = V(0, 0, -1); this.szybki = 0;
  }
  async wczytaj(info, slon, par) {
    const { r } = this, sun = [slon.x, slon.y, slon.z], H = await teren(); this.slon = slon; await wczytajObrys(); let JB; [uni.uDal.value, uni.uJez.value, JB] = await Promise.all([tex(KAT_B + 'teren.webp', r), tex(KAT_B + 'jeziora.webp', r), fetch(KAT_B + 'jeziora.bin').then((x) => x.arrayBuffer())]);
    const T = sunTransmittance(0, slon.y), pi = Math.PI; U.uSl.value.copy(slon); U.uSlK.value.setRGB(...T.map((x) => x * SUN_I / pi)); U.uNieb.value.setRGB(0.40, 0.62, 1.04); U.uZiem.value.setRGB(0.74, 0.66, 0.49); U.uHor.value.setRGB(0.95, 1.12, 1.38); U.uNoc.value = U.uOkna.value = 0; uni.uTs.value.set(...T);
    WST.uni = uni; WST.glsl = (F) => 'uniform vec3 uTs; uniform vec2 uSzybP; uniform float uEkspo, uKryM, uCieK; uniform sampler2D uCieCh;\n' + F.replace(/ {2}vec3 mgla\(vec3 c\)\{.*\n/, () => POWIETRZE).replace('float c = cienM(p, n);', 'float c = cienM(p, n); if (uCieK > 0.0 && c > 0.0) c *= 1.0 - uCieK * texture2D(uCieCh, p.xz / 30000.0 + 0.5).r;');
    // budynek z biurem jest osobnym, rozpadającym się modelem; najbliższe drzewa, latarnie i auta też stawiamy sami
    WST.bezBryl = (x, y, z) => { if (Math.abs(x - NAROZNIK[0]) > 70 || Math.abs(z - NAROZNIK[1]) > 70) return false; const [a, b] = doPokoju(x, z); return a > BUD.x0 - 0.8 && a < BUD.x1 + 0.8 && b > BUD.z0 - 0.8 && b < BUD.z1 + 0.8; }; WST.plan = Otoczenie.plan;
    WST.okolica = { uni, teren: (x, z, ok) => { const d = Math.max(Math.abs(x - OKO_C[0]), Math.abs(z - OKO_C[1])) - 2000; if (d <= 0) return ok.teren(x, z); const w = smooth(d, 0, 700), k = [Math.max(OKO_C[0] - 2000, Math.min(OKO_C[0] + 2000, x)), Math.max(OKO_C[1] - 2000, Math.min(OKO_C[1] + 2000, z))]; return (w < 1 ? ok.teren(...k) * (1 - w) : 0) + H(x, z) * w - (x * x + z * z) / (2 * R_EARTH) * w; },
      foto: `float wBr = 63.5 * smoothstep(0.5, 1.0, mk.r);
        { float br = 2000.0 - max(abs(p.x - (${OKO_C[0].toFixed(1)})), abs(p.y - (${OKO_C[1].toFixed(1)}))), we = smoothstep(0.0, 520.0, br); if (we < 1.0) { vec2 ud = vec2((p.x - (${TC[0].toFixed(1)})) / ${(2 * TP).toFixed(1)} + 0.5, 0.5 - (p.y - (${TC[1].toFixed(1)})) / ${(2 * TP).toFixed(1)}); f = mix(texture2D(uDal, ud).rgb, f, we); mk.b *= we;
          float jb = texture2D(uJez, ud).r * 127.5 - 64.0, js = max(6.0, fwidth(jb) * 0.7); w = mix(smoothstep(-js, js, jb), w, we); wBr = mix(clamp(jb, 0.0, 63.5), wBr, we); } f = mix(vec3(dot(f, vec3(0.3, 0.59, 0.11))), f, 0.80) * vec3(1.05, 1.0, 0.88); }\n`,
      koniec: ` gl_FragColor.a = uKryM * smoothstep(12300.0, 9000.0, length(vM.xz - vec2(${TC[0].toFixed(1)}, ${TC[1].toFixed(1)})));`,
      siatki: (siatka, mt) => { const R = []; for (let x = 12200; x > 2000;) { R.push(-x); x -= x > 7000 ? 520 : x > 4000 ? 250 : 125; } const W = [...R, ...Array.from({ length: 33 }, (_, i) => -2000 + i * 125), ...R.map((v) => -v).reverse()], X = W.map((v) => v + OKO_C[0]), Z = W.map((v) => v + OKO_C[1]), sr = (x, z) => Math.abs(x - OKO_C[0]) < 2000 && Math.abs(z - OKO_C[1]) < 2000, dal = (x, z) => Math.hypot(x - TC[0], z - TC[1]) > 8300, m2 = mt.clone(); m2.uniforms = mt.uniforms; m2.transparent = true; m2.depthWrite = false; siatka(X, Z, (x, z) => sr(x, z) || dal(x, z), 0.4); const o = siatka(X, Z, (x, z) => !dal(x, z), 0.4, m2); o.renderOrder = 8; this.mtTer = [mt, m2]; return o; } };
    for (const t of [uni.uDal.value, uni.uJez.value]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    info(J('Buduję Prenzlau…', 'Building Prenzlau…')); this.miasto = new Prenzlau(); this.g.add(this.miasto.g); this.cienie = []; const kol = [3, 2, 1, 0]; await Promise.all(kol.map((i) => this.miasto.wczytaj(i, r))); info(J('Buduję okolicę…', 'Building the surroundings…')); this.ok = await Okolica.wczytaj(KAT[0], r); this.g.add(this.ok.g);
    // jeziora na skraju terenu i dalej (Oberuckersee i inne): płaskie tafle z tą samą wodą co w makiecie, bo dalej jest już tylko zdjęcie Ziemi
    { const [nv, ni] = new Uint32Array(JB, 0, 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(JB, 8, nv * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(JB, 8 + nv * 12, ni), 1)); this.jez = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, v: 'void main(){ rzut(position); }', f: `${WODA} void main(){ gl_FragColor = wyjscie(woda(vM.xz, 63.5, normalize(vOko - vM), distance(vOko, vM), 1.0, vec3(0.0), 0.5)); gl_FragColor.a = uKryM; }` })); this.jez.frustumCulled = false; this.jez.renderOrder = 9; this.g.add(this.jez); }
    for (const m of this.miasto.L) { const c = new Cien(r, m.nr, m.nr ? m.ark : U, m.nr === 3 ? 3072 : 2048), p = cienProsty(SRODKI[m.nr]), md = matCienDrobne(); for (const x of [m.grunt, m.dom]) c.dodaj(x, p); c.dodaj(m.drz.cien, m.drz.matCien); for (const x of [m.auta, m.lat, m.trz, m.lodki]) c.dodaj(x, md); for (const s of this.miasto.L) if (s && s !== m) c.dodaj(s.dom, cienProsty(SRODKI[s.nr])); this.cienie.push(c); }
    for (const c of this.cienie) { c.krok(); await new Promise((z) => setTimeout(z)); }
    this.bud = new Budynek(r, this.miasto.L.find((m) => m.nr === 3).ark); this.g.add(this.bud.dol, this.bud.m, this.bud.pyl); this.oto = new Otoczenie(this.miasto, this.miasto.L.find((m) => m.nr === 3).ark, this.bud.cien); this.g.add(this.oto.g);
    // Ziemia i chmury
    const b = this.b = enu(LAT, LON); this.P0 = ecef(LAT, LON, NPM); this.mPad = new THREE.Matrix3().set(b.east[0], b.up[0], -b.north[0], b.east[1], b.up[1], -b.north[1], b.east[2], b.up[2], -b.north[2]); this.earth = createEarth({ renderer: r, region: REGIONS.europa, fine: REGIONS.pomorze, lok: { a: REGIONS.odra, b: REGIONS.uckermark, c: REGIONS.chmury }, clear: { lat: LAT, lon: LON, radiusKm: 28 }, scaled: true }); const EU = this.earth.uniforms; EU.uStars.value = 0; EU.uGlow.value = 0; this.shell = this.earth.mesh; this.tlo.add(this.shell);
    const keep = (o) => o, LU = this.LU = { uSun: { value: slon.clone() }, uTs: uni.uTs, uE: { value: V(...T.map((x) => x * SUN_I)) }, uSky: { value: V(0.05 * SUN_I, 0.08 * SUN_I, 0.14 * SUN_I) }, uEye: { value: V() }, uEyeH: { value: 10 }, uExposure: uni.uEkspo, uAirK: { value: 1 }, uShadow: { value: null }, uShadowK: { value: 0 }, uDark: { value: 0 } };
    this.chmury = createCumulus({ renderer: r, U: LU, keep, seed: 11, count: 90, near: [] }); for (const c of this.chmury.list) if (Math.hypot(c.x - 1300, c.z + 1000) < 4300 + c.R) c.R = 0.5; bezLog(this.chmury.group); this.chmury.group.traverse((o) => { if (o.isMesh) o.renderOrder += 30; }); this.g.add(this.chmury.group); this.chmury.setSun(sun); 
  }
  dym(lot) { const p = naMape(OS_RAK[0], GRUNT, OS_RAK[1]); this.dymM = new Dym(this.g, p, KATP, (t) => { lot.krok(t); return { P: lot.P.clone().addScaledVector(lot.nos, -WYS_POKOJU), n: lot.nos.clone(), h: lot.h }; }, true); this.dymM.m.renderOrder = 25; bezLog(this.dymM.m); return this.dymM; }
  toE(v) { const b = this.b; return [0, 1, 2].map((i) => b.east[i] * v[0] + b.up[i] * v[1] - b.north[i] * v[2]); }
  fromLatLon(lat, lon, h = 0) { const e = ecef(lat, lon, h), d = [0, 1, 2].map((i) => e[i] - this.P0[i]), b = this.b; return V(dot3(d, b.east), dot3(d, b.up), -dot3(d, b.north)); }
  // M: makieta → pokój, quat: jej odwrotny obrót, k: skala, eyeW: oko w pokoju, kier: kierunek patrzenia, kat: połowa stożka widzenia
  krok(dt, { M, quat, k, eyeW, kier, kat, h, ziemia, t, lot }) {
    const e0 = this.eye, EU = this.earth.uniforms, inv = (this._i ||= new THREE.Matrix4()).copy(M).invert(), o = this.oko.copy(eyeW).applyMatrix4(inv); this.shell.visible = ziemia; this.M = M; this.blisko = ziemia && h < 26000 && k > 0.999; if (!ziemia) return; e0[0] = o.x; e0[1] = o.y; e0[2] = o.z;
    const e = this.toE(e0); for (let i = 0; i < 3; i++) e[i] += this.P0[i]; const he = Math.hypot(...e) - R_EARTH, q = (this._q ||= new THREE.Quaternion()).copy(quat).invert(), w = (this._w ||= new THREE.Matrix3()).setFromMatrix4((this._m ||= new THREE.Matrix4()).makeRotationFromQuaternion(q)).premultiply(this.mPad);
    this.sun = this.toE([this.slon.x, this.slon.y, this.slon.z]); this.earth.update(eyeW, e, w, this.sun); if (EU.uHas.value.z > 0) EU.uHas.value.z = 1.05e6; EU.uEyeC.value.copy(eyeW); EU.uK.value = k; const far = he > 125e3; if (far) this.shell.position.copy(this.C).applyMatrix4(M); else this.shell.position.copy(eyeW); this.shell.scale.setScalar((far ? (R_EARTH + 100e3) * 1.006 : 90e3) * k / 50000);
    const ek = 1.05 * (1 - 0.68 * smooth(he, 9000, 55000)); EU.uExposure.value = ek; uni.uEkspo.value = ek; EU.uClear.value.w = 28000 / R_EARTH; EU.uClearK.value = smooth(he, 43000, 95000); this.earth.setDepth(!this.blisko); EU.uNoDepthNear.value = 0; this.earth.tune(dt);
    if (!this.blisko) return; const kC = 1 - smooth(he, 16000, 25000); this.LU.uEye.value.copy(o); this.LU.uEyeH.value = Math.max(he, 0); this.chmury.update(dt, e0, kC); uni.uCieK.value = this.LU.uShadowK.value; uni.uCieCh.value = this.LU.uShadow.value; const kr = 1 - smooth(he, 12000, 24000); if ((kr < 1) !== !!this.prz) { this.prz = kr < 1; this.mtTer[0].transparent = this.prz; this.mtTer[0].needsUpdate = true; } uni.uKryM.value = kr;
    this.g.matrix.copy(M); this.g.matrixWorldNeedsUpdate = true; U.uInv.value.copy(inv); U.uCzas.value += dt; const mia = this.miasto.g.visible = he < 9000; this.ok.dom.visible = this.ok.drz.g.visible = mia; this.kier.copy(kier).transformDirection(inv);
    if (mia) { this.miasto.zBliska = he < 120; this.miasto.rozdziel(o, 1000, this.kier, kat); this.ok.drz.rozdziel(o, 1000, this.kier, kat); this.miasto.krok(dt, U.uCzas.value); for (const m of this.miasto.L) if (Math.hypot(SRODKI[m.nr][0] - o.x, SRODKI[m.nr][1] - o.z, he) > 1300) m.autaC.visible = false; }      // parkujących aut z dwóch kilometrów nie widać
    this.oto.krok(h); this.bud.krok(t, lot.ciag, h); this.bud.m.visible = this.bud.dol.visible = mia; if (!mia) this.bud.pyl.visible = false;
  }
  // rzut z własnym zakresem głębi; w goglach poprawiamy na chwilę macierze obu oczu
  rysuj(kamera) {
    if (!this.blisko) return; const r = this.r, h = Math.max(0, this.eye[1] - 37), n = Math.min(60, 0.25 + h * 0.02), f = 60000, a = -(f + n) / (f - n), b = -2 * f * n / (f - n), gl = r.getContext(); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (r.xr.isPresenting) { const K = [r.xr.getCamera(), ...r.xr.getCamera().cameras], Z = K.map((c) => [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]]); for (const c of K) { c.projectionMatrix.elements[10] = a; c.projectionMatrix.elements[14] = b; } r.render(this.scena, kamera); K.forEach((c, i) => { [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]] = Z[i]; }); return; }
    const k = this.kam; k.projectionMatrix.copy(kamera.projectionMatrix); k.projectionMatrix.elements[10] = a; k.projectionMatrix.elements[14] = b; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); k.matrixWorld.copy(kamera.matrixWorld); k.matrixWorldInverse.copy(kamera.matrixWorldInverse); r.render(this.scena, k);
  }
}
