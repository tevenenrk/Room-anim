import { sesja, poWczytaniu, ruchMenu, kartaMenu, zgubiona } from '../przejscia.js';
import * as THREE from 'three';
import { V, clamp } from '../matma.js';
import { Pokoj, SW } from '../pokoj.js';
import { Ustawienie } from '../skan.js';
import { Straz } from '../straz.js';
import { createJourneyEarth, HUMAN } from '../ziemia/journey-earth.js';
import { R_EARTH } from '../ziemia/earth.js';
import { City } from '../miasto/godzilla/city.js';
import { kolobrzeg } from '../miasto/godzilla/kolobrzeg.js';
import { Lot, T, SCENY, ZWOLNIENIA, WYS_POKOJU, krzywa } from './lot.js';
import { Rakieta, SWIATLO, stanowisko, korony, Dym } from './rakieta.js';
import { Kosmos } from './kosmos.js';
import { platforma, pomnik, POKLAD } from './morze.js';
import { Rozpad, PylRozpadu, nagraj } from './rozpad.js';
import { Czas } from './czas.js';
import { Pasek } from './pasek.js';
import { Dzwiek } from './dzwiek.js';
import { J } from '../jezyk.js';
import { SALON } from './salon.js';
import { pokojTu } from '../tryby.js';

// Tryb rakiety. Cały obraz i dźwięk wynikają z jednej liczby: chwili na osi czasu, więc można ją dowolnie przewijać.
// Dwa obrazy jeden na drugim: najpierw świat (Kołobrzeg, Ziemia, kosmos), na nim pokój z rakietą.
const $ = (id) => document.getElementById(id), par = new URLSearchParams(location.search), test = par.has('test'), ss = THREE.MathUtils.smoothstep, info = (t) => { $('stan').textContent = t; };
const O = (par.get('pokoj') || pokojTu('rakieta')) === 'biuro' ? (await import('./biuro/odmiana.js')).BIURO : SALON; document.body.dataset.pokoj = O.id; if (O.tekst.tytul) { document.title = document.querySelector('#menu h1').textContent = O.tekst.tytul; document.querySelector('#menu p').textContent = O.tekst.opis; }      // pokój, z którego startujemy
let skala = 0.95; try { skala = +localStorage.getItem('room-anim-rakieta-obraz') || 0.95; } catch { /* prywatne okno */ }
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: test }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; $('app').append(renderer.domElement);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); renderer.xr.setFramebufferScaleFactor(skala);
const swiat = new THREE.Scene(), scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.05, 1e9), trzes = new THREE.Group(); scene.add(trzes);
const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x8a8a84, 1.7), sl = new THREE.DirectionalLight(0xfff0d8, 3.2); sl.castShadow = true; Object.assign(sl.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 2, far: 50 }); sl.shadow.mapSize.set(1536, 1536); sl.shadow.bias = -0.0008; sl.shadow.normalBias = 0.022; scene.add(hemi, sl, sl.target);
const warstwa = new THREE.Group(); warstwa.matrixAutoUpdate = false; swiat.add(warstwa);
const SLON = O.slon.clone(), RAK = V(-230, 0, -430), MIASTO = [-149, 224], NAPIS = [-172, -146];      // platforma na morzu przed molem, miasto i pomnik z napisem (układ terenu)
const MIEJSCE = V(...O.miejsce), glowa = MIEJSCE.clone(), widok = { yaw: -Math.PI / 2, pitch: -0.03 }, G = { gotowe: false, xr: false, ar: false, klatki: 0, reczne: false, start: false };
let pamiec = null; try { pamiec = localStorage; } catch { /* prywatne okno */ }
const czas = new Czas(T.koniec, ZWOLNIENIA, pamiec), dzw = new Dzwiek(), pasek = new Pasek(czas, O.sceny(SCENY), $('pasek')), pasekVR = new Pasek(czas, O.sceny(SCENY)); pasekVR.rozmiar(1024, 1.25);
let las = null, pokoj, W, lot, rak, dym, kos, miasto = null, rozpad, pyl, tv, straz, ust, stan = [];

// ---------- telewizor odlicza ----------
class Licznik {
  constructor() { this.c = document.createElement('canvas'); this.c.width = 910; this.c.height = 512; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4; this.m = new THREE.Mesh(new THREE.PlaneGeometry(EKRAN.sz, EKRAN.wy), new THREE.MeshBasicMaterial({ map: this.t })); const n = V(...EKRAN.n); this.m.position.set(...EKRAN.p).addScaledVector(n, 0.004); this.m.lookAt(this.m.position.clone().add(n)); this.n = null; trzes.add(this.m); }
  krok(t) {
    this.m.visible = t >= T.licz && t < T.sciana + 0.02; if (!this.m.visible) return; const n = t < T.zero ? String(clamp(5 - Math.floor(t - T.licz), 1, 5)) : 'IGNITION', f = n.length < 3 ? Math.floor(((t - T.licz) % 1) * 20) / 20 : 0, kl = n + f; if (kl === this.n) return; this.n = kl; const g = this.c.getContext('2d'), W = 910, H = 512, x = 610, y = 256; g.fillStyle = '#04070d'; g.fillRect(0, 0, W, H); this.t.needsUpdate = true; const zap = n === 'IGNITION'; g.textAlign = 'center';
    if (!zap) { g.lineWidth = 14; g.strokeStyle = '#1b2c47'; g.beginPath(); g.arc(x, y, 190, 0, 7); g.stroke(); g.strokeStyle = '#ff9a3c'; g.beginPath(); g.arc(x, y, 190, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f)); g.stroke(); g.fillStyle = '#9fc4e8'; g.font = '600 58px system-ui, sans-serif'; g.fillText('LAUNCH', 220, 246); g.fillText('IN', 220, 316); g.fillStyle = '#fff'; g.font = '800 270px system-ui, sans-serif'; g.fillText(n, x, 352); } else { g.fillStyle = '#ff7a26'; g.fillRect(0, 166, W, 180); g.fillStyle = '#120600'; g.font = '800 140px system-ui, sans-serif'; g.fillText(n, W / 2, 306, 860); }
  }
}
const oddech = () => new Promise((r) => setTimeout(r, 0));
Object.assign(SW, SWIATLO); if (O.tvP) SWIATLO.uTvP.value.set(...O.tvP); const EKRAN = O.ekran;
async function wczytaj() {
  dzw.pobierz(); info(J('Wczytuję pokój…', 'Loading the room…')); pokoj = new Pokoj(trzes, O.pokoj); const [, nagranie] = await Promise.all([pokoj.wczytaj(O.glb), fetch(O.nagranie).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]);
  if (par.has('nagraj')) window.nagranie = nagraj(pokoj, O); try { rozpad = new Rozpad(pokoj, window.nagranie || nagranie); } catch (e) { console.info('rozpad liczony na miejscu:', e.message); info(J('Przygotowuję rozpad pokoju…', 'Preparing the room break-up…')); await oddech(); rozpad = new Rozpad(pokoj, nagraj(pokoj, O)); } pyl = new PylRozpadu(trzes, pokoj, rozpad, O.kurz); straz = new Straz(scene, pokoj, (x, y, z) => O.straz(x, y, z, pokoj));      // tylko to, czego już nie widać, a naprawdę nadal stoi
  ust = new Ustawienie(renderer, pokoj.dane, [MIEJSCE.x, MIEJSCE.z], { cel: O.cel, kK: O.korekta, kO: O.obrot }); tv = new Licznik();
  if (O.swiat) { if (par.has('nagraj')) return; W = await O.swiat({ renderer, swiat, slon: SLON, info, par }); lot = O.lot(); rak = new Rakieta(trzes, O.os); dym = W.dym(lot); } else {
  info(J('Buduję Kołobrzeg…', 'Building Kołobrzeg…')); await oddech(); const gm = new THREE.Group(); let pomin = null; if (!par.has('bezmiasta')) {
    miasto = new City(gm, 7, kolobrzeg()); miasto.g = gm; gm.rotation.y = Math.PI; gm.traverse((o) => { const p = o.geometry?.parameters?.width; if (p === 4400) { o.visible = false; return; } if (!o.isMesh || o.isInstancedMesh) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (Math.abs(b.max.x - b.min.x - 4700) < 3) o.visible = false; });      // morze i dalekie okolice rysuje teren satelitarny
    // gdzie stoją domy dokładniejszego miasta, tam teren nie stawia drugich
    const KR = 40, M = new Map(); for (const b of miasto.buildings) { const c = Math.cos(b.kat), s = Math.sin(b.kat), w = miasto.CW || 4; for (let i = 0; i <= b.nx; i++) for (let j = 0; j <= b.nz; j++) { const u = b.x0 + i * w, v = b.z0 + j * w, k = `${Math.floor((u * c - v * s) / KR)},${Math.floor((u * s + v * c) / KR)}`; let L = M.get(k); if (!L) M.set(k, L = []); if (!L.includes(b)) L.push(b); } }
    pomin = (cx, cz, z) => { const x = -(cx - HUMAN[0] - MIASTO[0]), y = -(cz - HUMAN[1] - MIASTO[1]), L = M.get(`${Math.floor(x / KR)},${Math.floor(y / KR)}`); return !!L && L.some((b) => { const c = Math.cos(b.kat), s = Math.sin(b.kat), u = x * c + y * s - b.x0, v = y * c - x * s - b.z0, w = miasto.CW || 4; return u > -z && v > -z && u < b.nx * w + z && v < b.nz * w + z; }); };
    // przy drzewach miasta nie stawiamy drugich, płaskich, z mapy terenu
    { const D = miasto.wlasne?.drzewa, S = new Set(), K = 13; if (D) for (let i = 0; i < D.n; i++) { const a = Math.floor(D.x[i] / K), b = Math.floor(D.z[i] / K); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) S.add((a + u) * 4096 + b + v); } pomin.drzewo = (cx, cz) => S.has(Math.floor(-(cx - HUMAN[0] - MIASTO[0]) / K) * 4096 + Math.floor(-(cz - HUMAN[1] - MIASTO[1]) / K)); }
  }
  info(J('Wczytuję Ziemię…', 'Loading the Earth…')); W = createJourneyEarth({ renderer, pomin }); warstwa.add(W.pad); swiat.add(W.shell); await W.ready; const woda = W.groundAt(RAK.x, RAK.z); RAK.y = woda + POKLAD + 1.2;
  const C = W.fromLatLon(54.2013, 15.697, 0); C.addScaledVector(W.fromLatLon(54.2013, 15.697, 1000).sub(C).normalize(), -R_EARTH); lot = new Lot(C, RAK.clone().add(V(0, WYS_POKOJU, 0))); rak = new Rakieta(trzes);
  // stanowisko obrócone tak, żeby wieża stała za pokojem, a dziura w ścianie patrzyła na miasto
  lot.krok(0); const x = V(1, 0, 0).applyQuaternion(lot.Q), kat = Math.atan2(-x.z, x.x), os = V(-0.25, 0, 0.17).applyQuaternion(lot.Q); const pad = W.pad.position; stan = stanowisko(W.land, RAK.x + os.x - pad.x, RAK.y - pad.y, RAK.z + os.z - pad.z, kat); stan.push(platforma(W.land, RAK.x + os.x - pad.x, woda - pad.y, RAK.z + os.z - pad.z, kat)); { const [nx, nz] = NAPIS, dx = RAK.x - nx, dz = RAK.z - nz, l = Math.hypot(dx, dz); stan.push(pomnik(W.land, nx - pad.x, woda - pad.y, nz - pad.z, dx / l, dz / l, 19)); } for (const m of stan) m.frustumCulled = false;
  dym = new Dym(warstwa, V(RAK.x + os.x, RAK.y, RAK.z + os.z), kat, (t) => { lot.krok(t); return { P: lot.P.clone().addScaledVector(lot.nos, -WYS_POKOJU), n: lot.nos.clone(), h: lot.h }; });
  if (miasto) { gm.position.set(MIASTO[0], W.groundAt(-300, 500) + 0.5, MIASTO[1]); warstwa.add(gm); const h2 = new THREE.HemisphereLight(0xdde8f0, 0x6a6458, 1.6), s2 = new THREE.DirectionalLight(0xfff0dc, 1.9); swiat.add(h2, s2, s2.target); miasto.s = s2; las = korony(W.land, pad, RAK, x, pomin, SLON); warstwa.add(las); }
  }
  kos = new Kosmos(swiat, lot, SLON, O.miasto); kos.pkt.value = renderer.getPixelRatio();
  G.gotowe = true; const pt = pasekVR.p; G.tex = new THREE.CanvasTexture(pt); panel.material.map = G.tex; panel.material.needsUpdate = true;
  // rozgrzewka: każda scena rysuje się raz teraz, żeby potem obraz nie przycinał
  if (!par.has('szybko')) { const L = [2, 13.4, 15.5, 22, 32, 45, 60, 75, 100, 126, 138, T.ksiezyc + 3, T.mars + 2, T.jowisz + 1.5, T.saturn + 2, T.neptun + 1, T.uklad, T.gwiazdy, T.gwiazdy + 12, T.galaktyka - 8, T.galaktyka, T.grupa, T.siec, T.siec + 9, T.siec + 18, T.granica + 2]; panel.visible = straz.m.visible = true; for (let i = 0; i < L.length; i++) { info(`${J('Przygotowuję obraz…', 'Preparing the picture…')} ${Math.round((i / L.length) * 100)}%`); czas.t = L[i]; krok(0); kamera.position.copy(glowa); kamera.rotation.set(-0.05, widok.yaw, 0, 'YXZ'); rysuj(0.016); await oddech(); } panel.visible = straz.m.visible = false; }
  czas.t = 0; czas.skok++; krok(0); info(''); document.body.classList.add('gotowe'); $('start').disabled = false; sprawdzXR(); if (par.has('t')) { czas.idz(+par.get('t')); zacznij(); }
}

// ---------- stan sceny wprost z chwili na osi czasu ----------
const dzienK = krzywa([[T.zero, 0], [T.sciana, 0], [T.sciana + 3.5, 1]]), NIEBO = new THREE.Color(0.72, 0.86, 1.05), KOSMOS = new THREE.Color(0.16, 0.24, 0.42), sd = V(), sdCien = V();
let cienT = -1, nr = 0;
// drżenie: stały pomruk silników i osobne uderzenia, które szybko gasną; nic nie przeskakuje, bo zależy tylko od t
const UDERZENIA = [[T.zero + 0.75, 0.9], [T.sciana, 1.5], [T.sciana + 1.25, 0.9], [T.sciana + 2.2, 0.8], [T.sciana + 3.45, 1.2], [T.start + 0.1, 1.1], [T.granica, 1.4], [T.granica + 0.9, 0.5]];
function wstrzasnij(t, w) { let u = 0, v = 0; for (const [a, m] of UDERZENIA) { const d = t - a; if (d > 0 && d < 1.6) { const e = m * Math.exp(-d * 4.2) * ss(d, 0, 0.09); u += e * Math.sin(d * 38); v += e * Math.sin(d * 29 + 0.6); } } const n = (a, b) => Math.sin(t * a) * 0.55 + Math.sin(t * a * 1.618 + b) * 0.45, o = 0.75 + 0.25 * Math.sin(t * 2.3) * Math.sin(t * 3.7 + 1); trzes.position.set(0.0034 * w * o * n(47, 1) + 0.0035 * u, 0.0040 * w * o * n(53, 2) + 0.0042 * v, 0.0028 * w * o * n(61, 4) + 0.0012 * (u - v)); }
// żarówka traci prąd, gdy ściany zaczynają pękać
function mruga(t) { const d = t - T.zero; if (d < 0.5 || t > T.sciana + 2) return 1; const s = Math.sin(d * 31) + Math.sin(d * 47.3) + Math.sin(d * 12.7); return 1 - 0.42 * clamp((d - 0.5) * 2) * clamp((T.sciana + 2 - t) * 0.8) * ss(s, 0.2, 1.4); }
const kZ = V();
function swiatla(t, dz, pr) {
  const S = SWIATLO, mig = 0.86 + 0.09 * Math.sin(t * 37) + 0.05 * Math.sin(t * 61 + 1), od = 1 - 0.75 * ss(t, T.start + 1, T.start + 12), pow = 1 - pr, z = lot.ciag * mig * od * pow * dz;
  S.uBok.value[0].set(0.45, -0.88, -0.1).normalize(); S.uBokK.value[0].setRGB(0.62, 0.30, 0.10).multiplyScalar(z);
  kZ.copy(lot.U).negate().applyQuaternion(lot.Qi); S.uBok.value[1].copy(kZ); const r = Math.min(1, 6.5e6 / lot.d), b = pr * Math.min(1, r * r * 1.4); S.uBokK.value[1].setRGB(0.26, 0.36, 0.52).multiplyScalar(b);      // niebieskawy blask Ziemi, słabnie z odległością
  S.uOdbG.value.setRGB(0.55, 0.72, 0.98).multiplyScalar(pow).addScalar(0.015); S.uOdbD.value.setRGB(0.36, 0.38, 0.32).multiplyScalar(pow); S.uSlKier.value.copy(sd); S.uSlKol.value.setRGB(1, 0.95, 0.86).multiplyScalar(dz);
  const n = t - T.licz, f = n - Math.floor(n); if (t < T.licz || t > T.sciana) S.uTv.value.setRGB(0, 0, 0); else if (t < T.zero) S.uTv.value.setRGB(0.50, 0.62, 0.85).multiplyScalar(0.22 + 0.55 * Math.exp(-f * 5)); else S.uTv.value.setRGB(1.0, 0.42, 0.12).multiplyScalar(0.75 + 0.35 * Math.sin((t - T.zero) * 18));
}
function krok(dt) {
  czas.krok(dt); const t = czas.t; O.slonce?.(t, SLON); lot.krok(t); tv.krok(t); const ruch = rozpad.krok(t, lot.h), dr = rozpad.drzyj(t, lot.wstrzas * (1 - 0.55 * ss(t, T.sciana + 5, T.start))), dz = dzienK(t), pr = ss(Math.log10(1 + lot.h), 4.2, 5.1); pyl.krok(t, dz);
  SW.uDzien.value = dz; SW.uLampa.value = (1 - 0.55 * dz) * mruga(t); SW.uNiebo.value.copy(NIEBO).lerp(KOSMOS, pr); if (lot.d > 5e8) SW.uNiebo.value.multiplyScalar(0.8); sd.copy(SLON).applyQuaternion(lot.Qi); sl.position.copy(sd).multiplyScalar(26).add(sl.target.position.set(...O.swiatlo)); hemi.intensity = 1.7 - 1.42 * pr; sl.intensity = 3.2 + 1.9 * pr; SW.uSlonce.value = 3.2 / sl.intensity; swiatla(t, dz, pr); if (las) las.czas.value = t;
  rak.g.visible = dz > 0; rak.krok(t, lot.g, lot.ciag, ss(Math.log10(1 + lot.h), 4.3, 5.1)); dym.krok(t, V().copy(lot.P).addScaledVector(lot.nos, -WYS_POKOJU), lot.ciag, lot.h, SLON); const w = lot.wstrzas; wstrzasnij(t, w); void dr;
  // cienie w pokoju odświeżamy tylko wtedy, gdy coś się rusza albo Słońce świeci już z innej strony
  if (dz > 0 && ((ruch && nr % JAK_CIEN[JAK.p] === 0) || (sd.distanceTo(sdCien) > 0.012 && nr % 2 === 0) || Math.abs(t - cienT) > 3)) { renderer.shadowMap.needsUpdate = true; sdCien.copy(sd); cienT = t; }
}
// obraz z kamer gogli prześwituje tam, gdzie alfa < 1, a materiały świata wpisują w nią różne rzeczy: w locie alfa jest zamrożona na 1
const gl = renderer.getContext(), maska = gl.colorMask.bind(gl); let bezAlfy = false; gl.colorMask = (r, g, b, a) => maska(r, g, b, a && !bezAlfy);
const _q = new THREE.Quaternion(), JED = new THREE.Matrix4(), _i = new THREE.Matrix4(), oko = V(), okoM = V(), kierM = V(0, 0, -1), kier = V();
function rysuj(dt) {
  const t = czas.t, M = lot.macierz(), wid = O.okna ? !(G.ar && t < T.zero - 0.4) : t >= T.sciana - 0.01, ziemia = wid && lot.d < 3e10; oko.setFromMatrixPosition(kamera.matrixWorld); if (!renderer.xr.isPresenting) { kamera.updateMatrixWorld(); oko.copy(kamera.position); }
  warstwa.matrix.copy(M); warstwa.matrixWorldNeedsUpdate = true; warstwa.visible = ziemia && lot.h < 9e4 && lot.d < 7e6;
  if (O.swiat) { kier.set(0, 0, -1).transformDirection(kamera.matrixWorld); W.krok(dt, { M, quat: lot.Qi, k: lot.k, eyeW: oko, kier, kat: Math.atan(Math.tan(kamera.fov * Math.PI / 360) * Math.hypot(1, kamera.aspect)), h: lot.h, ziemia, t, lot }); } else {
  W.update(dt, { M, quat: lot.Qi, k: lot.k, eyeW: oko, sun: SLON, parentInv: JED, parentQuat: _q, visible: ziemia }); if (ziemia) { const U = W.earth.uniforms, w = ss(Math.log10(1 + lot.h), 4.6, 5.3); U.uExposure.value *= 1 - 0.18 * w; U.uCloudK.value = 1 - 0.42 * w; } W.pad.visible = warstwa.visible; for (const m of stan) m.visible = lot.h < 9000;
  if (miasto) { las.visible = lot.h < 3500; miasto.g.visible = warstwa.visible && lot.h < 2600; if (miasto.g.visible) { okoM.copy(oko).applyMatrix4(_i.copy(M).invert()); okoM.set(-(okoM.x - MIASTO[0]), okoM.y - miasto.g.position.y, -(okoM.z - MIASTO[1])); miasto.update(dt, null, okoM); { const c = miasto.wlasne?.cien; if (c) { miasto.g.updateMatrix(); c.uni.cienG.value.multiplyMatrices(M, miasto.g.matrix).invert(); } } miasto.wlasne?.update?.(dt, okoM, okoM, kierM); } miasto.s.position.copy(SLON).applyQuaternion(lot.Qi).multiplyScalar(100); }
  }
  kos.krok(lot, wid ? 1 - ss(Math.log10(1 + lot.h), 4.35, 5.0) : 1, t);
  const przez = G.ar && (naZiemi() || (O.okna && !wid)); renderer.state.buffers.color.setClear(0, 0, 0, przez ? 0 : 1, false); bezAlfy = false; maska(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (wid) { bezAlfy = true; maska(true, true, true, false); renderer.render(swiat, kamera); if (O.swiat) W.rysuj(kamera); bezAlfy = false; maska(true, true, true, true); gl.clear(gl.DEPTH_BUFFER_BIT); } renderer.render(scene, kamera);
}
const naZiemi = () => !G.start;      // przed startem: pokój półprzezroczysty, żeby sprawdzić dopasowanie do prawdziwego

// ---------- start i menu ----------
function zacznij() { if (!G.gotowe) return; dzw.start(); if (G.reczne) { G.reczne = false; ust.zapisz(); } G.start = true; document.body.classList.add('gra'); if (!czas.gra) czas.przelacz(); if (G.xr) naStolik(); }
function akcja(a) {
  if (a === 'przelacz') { if (!G.start) przelacz(); } else if (a.startsWith('m:')) G.menu = ruchMenu(a, 'rakieta', G.ar); else if (a === 'wyjdz') { if (G.xr) renderer.xr.getSession()?.end(); else menu(); } else if (a === 'reczne') { G.reczne = !G.reczne; if (!G.reczne) ust.zapisz(); } else if (a === 'obroc') { if (ust.naSkan || ust.wolna) { ust.obroc(); if (!ust.skan && ust.wolna) ust.popraw(0, 0, Math.PI, V(...O.srodek)); } } else if (a === 'zero') ust.bezPoprawek(); else if (a === 'skan') { const s = renderer.xr.getSession(); if (s?.initiateRoomCapture) s.initiateRoomCapture().catch?.(() => {}); } else if (a === 'schowaj') panel.visible = false;
}
function menu() { czas.gra = false; czas.idz(0); G.start = false; document.body.classList.remove('gra'); }
// pasek: wspólna obsługa po naciśnięciu; pierwsze „Start” zaczyna lot
function poPasku(a) { dzw.start(); if (a) akcja(a); if (!G.start && (czas.gra || czas.t > 0)) { const g = czas.gra; zacznij(); czas.gra = g; } }

// ---------- pasek na stoliku w goglach ----------
const panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthTest: false, depthWrite: false })); panel.renderOrder = 100; panel.visible = false; scene.add(panel);
const kropka = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0, depthTest: false, transparent: true })); kropka.renderOrder = 102; kropka.visible = false; scene.add(kropka); let panelSzer = 0.6;
function naStolik() { panelSzer = 0.58; panel.position.set(...O.stolik); G.dol = 0.52; panel.lookAt(glowa.x, Math.max(1.0, glowa.y), glowa.z); panel.visible = true; }
function przedOczy() { const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(); panelSzer = 0.66; G.dol = null; panel.position.copy(glowa).addScaledVector(f, 0.85).add(V(0, -0.2, 0)); panel.lookAt(glowa.x, glowa.y - 0.05, glowa.z); panel.visible = true; }
let panelT = 0;
function rysujPanel(dt) {
  if (!panel.visible) return; const p = pasekVR; panelT -= dt; if (czas.gra && !p.trzyma && p.hover === G.hovO && panelT > 0) return; panelT = 0.22; G.hovO = p.hover;
  if (G.menu) { const m = kartaMenu(G.menu, 'rakieta'); p.linie = m.linie; p.dod = m.przyciski.map((w) => w.map((b) => ({ id: b.act, t: b.t, kol: b.kol || undefined }))); } else if (!G.start) { const L = []; if (!ust.ar) L.push([O.tekst.usiadz]); else if (ust.naSkan) L.push([ust.pewne ? O.tekst.pewne : J('Pokój nałożony na skan. Jeśli stoi tyłem do przodu, wybierz „Obróć o 180°”.', 'Room placed on the scan. If it is back to front, choose “Turn 180°”.'), ust.pewne ? '#a6e08a' : '#ffcf8a']); else L.push([ust.t < 3 ? J('Szukam skanu tego pokoju…', 'Looking for the scan of this room…') : J('Nie widzę skanu tego pokoju. Model stoi wokół Ciebie, usiądź i nie chodź.', 'No scan of this room found. The model stands around you; sit down and do not walk.'), '#ffcf8a']); L.push([G.reczne ? J('Prawa gałka przesuwa, lewa obraca.', 'Right stick moves, left stick rotates.') : J('Prawdziwe meble nadal stoją, nawet gdy ich nie widać!', 'The real furniture is still there, even when you cannot see it!'), '#f2c566']); L.push([J('W locie: A pauza · B lub Y chowa pasek · prawa gałka ◀▶ przewija, ▲▼ tempo', 'In flight: A pause · B or Y hides the bar · right stick ◀▶ seeks, ▲▼ speed')]); p.linie = L; p.dod = [...(ust.ar ? [[{ id: 'reczne', t: G.reczne ? J('Gotowe, zapisz', 'Done, save') : J('Dopasuj ręcznie', 'Adjust by hand'), kol: G.reczne ? '#8a6414' : undefined }, { id: 'obroc', t: J('Obróć o 180°', 'Turn 180°') }, { id: 'zero', t: J('Usuń poprawkę', 'Clear adjustment') }, { id: 'skan', t: J('Zeskanuj pokój', 'Scan the room') }]] : []), [...(G.przel ? [{ id: 'przelacz', t: G.ar ? J('Przejdź do VR', 'Switch to VR') : J('Mój pokój', 'My room'), kol: '#24506a' }] : []), { id: 'wyjdz', t: J('Wyjdź z gogli', 'Exit headset mode'), kol: '#3c2a30' }], [{ id: 'm:glowne', t: 'Menu' }]]; } else { p.linie = []; p.dod = p.pelny ? [[{ id: 'schowaj', t: J('Schowaj pasek (B lub Y)', 'Hide the bar (B or Y)') }, { id: 'm:glowne', t: 'Menu' }, { id: 'wyjdz', t: J('Wyjdź z gogli', 'Exit headset mode'), kol: '#3c2a30' }]] : []; }
  if (p.rysuj()) { if (p.nowyRozmiar) { p.nowyRozmiar = false; G.tex.dispose(); G.tex = new THREE.CanvasTexture(p.p); G.tex.colorSpace = THREE.SRGBColorSpace; G.tex.generateMipmaps = false; G.tex.minFilter = THREE.LinearFilter; panel.material.map = G.tex; } G.tex.needsUpdate = true; } panel.scale.set(panelSzer, (panelSzer * p.H) / p.W, 1); if (G.dol !== null) panel.position.y = G.dol + panel.scale.y * 0.40;
}
// ---------- kontrolery ----------
const ray = new THREE.Raycaster(), pady = [0, 1].map((i) => { const c = renderer.xr.getController(i), l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.8, depthTest: false })); l.renderOrder = 101; l.visible = false; c.add(l); scene.add(c); const o = { c, l, zr: null, prz: [], poz: V(), uv: null }; c.addEventListener('connected', (e) => { o.zr = e.data; }); c.addEventListener('disconnected', () => { o.zr = null; o.uv = null; if (G.trzyma === o) pusc(); });
  c.addEventListener('selectstart', () => { if (!G.xr) return; dzw.start(); if (o.uv) { G.trzyma = o; poPasku(pasekVR.nacisnij(o.uv.x * pasekVR.W, (1 - o.uv.y) * pasekVR.H)); panelT = 0; puls(o, 0.3, 20); } else if (!panel.visible && !o.zr?.gamepad?.buttons?.[4]) naStolik(); }); c.addEventListener('selectend', () => { if (G.trzyma === o) pusc(); }); return o; });
function pusc() { G.trzyma = null; pasekVR.pusc(); }
function puls(o, sila, ms) { const h = o.zr?.gamepad?.hapticActuators?.[0]; if (h?.pulse) h.pulse(clamp(sila), ms).catch?.(() => {}); }
let drgT = 0;
function rece(dt) {
  let hov = null; kropka.visible = false; if (czas.gra && lot.wstrzas > 0.1 && (drgT -= dt) < 0) { drgT = 0.1; for (const o of pady) puls(o, lot.wstrzas * 0.45, 90); }
  for (const o of pady) {
    o.uv = null; o.l.visible = false; if (!o.zr) continue; o.poz.setFromMatrixPosition(o.c.matrixWorld);
    if (panel.visible) { ray.ray.origin.copy(o.poz); ray.ray.direction.set(0, 0, -1).transformDirection(o.c.matrixWorld); const h = ray.intersectObject(panel, false)[0]; o.l.visible = !!h || !G.start; o.l.scale.z = h ? h.distance : 1.2; if (h) { o.uv = h.uv.clone(); kropka.visible = true; kropka.position.copy(h.point); const b = pasekVR.traf(h.uv.x * pasekVR.W, (1 - h.uv.y) * pasekVR.H); if (b) hov = b.id; } if (G.trzyma === o && h) { pasekVR.ciagnij(h.uv.x * pasekVR.W); panelT = 0; } }
    const gp = o.zr.gamepad; if (!gp || o.zr.hand) continue; const p = gp.buttons.map((b) => b.pressed), nowy = (i) => p[i] && !o.prz[i]; if (nowy(4)) { czas.przelacz(); poPasku(null); } if (nowy(5)) { if (panel.visible && G.start) panel.visible = false; else przedOczy(); panelT = 0; } o.prz = p;
    const os = [2, 3].map((i) => { const v = gp.axes[i] || 0; return Math.abs(v) > 0.25 ? v : 0; });
    if (!G.start) { if (G.reczne) { if (o.zr.handedness === 'left') { if (os[0]) ust.popraw(0, 0, -os[0] * 0.15 * dt, glowa); } else if (os[0] || os[1]) { const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(), v = 0.22 * dt; ust.popraw((-f.z * os[0] - f.x * os[1]) * v, (f.x * os[0] - f.z * os[1]) * v, 0, glowa); } } } else if (o.zr.handedness === 'right' && (os[0] || os[1])) { if (Math.abs(os[0]) >= Math.abs(os[1])) czas.idz(czas.t + os[0] * Math.abs(os[0]) * 14 * dt); else czas.fTempo -= os[1] * 0.35 * dt; panelT = Math.min(panelT, 0.05); }
  } pasekVR.hover = hov;
}
async function przelacz() { G.ar = !G.ar; G.reczne = false; panel.visible = false; await ust.start(G.sesja, G.ar); G.klatki = 0; }
async function wejdz(ar, gotowa) {
  if (!G.gotowe || G.xr) return; try {
    dzw.start(); const [s, przel] = await sesja(ar, gotowa); G.xr = true; G.sesja = s; G.przel = przel; G.ar = ar = ar && przel; menu(); G.klatki = 0; await ust.start(s, ar); await renderer.xr.setSession(s); if (s.supportedFrameRates?.includes?.(72)) s.updateTargetFrameRate(72).catch(() => {}); document.body.classList.add('xr'); kos.pkt.value = 1.5; JAK.t = -4; JAK.sr = 0;
    s.addEventListener('end', () => { G.xr = G.ar = false; ust.koniec(); G.reczne = false; panel.visible = kropka.visible = false; for (const o of pady) o.l.visible = false; pusc(); document.body.classList.remove('xr'); menu(); SW.uKryj.value = 1; glowa.copy(MIEJSCE); kos.pkt.value = renderer.getPixelRatio(); okno(); });
  } catch (e) { console.error(e); info(J('Nie udało się wejść w tryb gogli: ', 'Could not enter headset mode: ') + e.message); }
}
async function sprawdzXR() { const x = navigator.xr, ma = async (t) => { try { return !!(await x?.isSessionSupported(t)); } catch { return false; } }, [ar, vr] = await Promise.all([ma('immersive-ar'), ma('immersive-vr')]); $('ar').disabled = !ar; $('vr').disabled = !vr; if (!ar && !vr) $('uwaga').textContent = isSecureContext ? J('Ta przeglądarka nie obsługuje gogli. Otwórz stronę w przeglądarce na Quest albo obejrzyj podgląd.', 'This browser does not support headsets. Open the page in the Quest browser or watch the preview.') : J('Gogle działają tylko na stronie z https://', 'Headsets only work on an https:// page'); }

// ---------- płynność: gdy gogle nie wyrabiają, po kolei schodzimy z rzeczy najmniej widocznych ----------
const JAK = { p: 0, sr: 0, t: 0 }, JAK_CIEN = [2, 3, 4, 5];
function jakosc(ms) {
  if (!renderer.xr.isPresenting || !czas.gra || ms > 120) return; JAK.t += ms / 1000; JAK.sr += (ms - JAK.sr) * 0.03; const cel = 1000 / (renderer.xr.getSession()?.frameRate || 72); if (JAK.t < 1.5 || JAK.sr < cel * 1.12) return; JAK.t = 0;
  if (JAK.p < 3) { JAK.p++; dym.m.geometry.instanceCount = Math.round(dym.n * [1, 0.75, 0.5, 0.4][JAK.p]); if (JAK.p === 2) renderer.xr.setFoveation(1); } else if (skala > 0.68) { skala = Math.max(0.65, skala - 0.08); JAK.t = -20; try { localStorage.setItem('room-anim-rakieta-obraz', skala.toFixed(2)); } catch { /* bez zapisu */ } renderer.xr.isPresenting || renderer.xr.setFramebufferScaleFactor(skala); }      // ostrość zmieni się przy następnym wejściu
}

// ---------- komputer i telefon ----------
let mysz = null; const el = renderer.domElement; el.addEventListener('pointerdown', (e) => { mysz = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); }); addEventListener('pointerup', () => { mysz = null; }); el.addEventListener('pointermove', (e) => { if (!mysz) return; widok.yaw += (e.clientX - mysz[0]) * 0.0032; widok.pitch = clamp(widok.pitch + (e.clientY - mysz[1]) * 0.0032, -1.5, 1.5); mysz = [e.clientX, e.clientY]; });
const pc = $('pasek'), pkt = (e) => { const r = pc.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * pasek.W, ((e.clientY - r.top) / r.height) * pasek.H]; }; pc.addEventListener('pointerdown', (e) => { pc.setPointerCapture(e.pointerId); poPasku(pasek.nacisnij(...pkt(e))); }); pc.addEventListener('pointermove', (e) => { const [x, y] = pkt(e); if (pasek.trzyma) pasek.ciagnij(x); else { pasek.hover = e.pointerType === 'mouse' ? pasek.traf(x, y)?.id || null : null; pc.style.cursor = pasek.hover ? 'pointer' : 'default'; } }); for (const n of ['pointerup', 'pointercancel']) pc.addEventListener(n, () => pasek.pusc()); pc.addEventListener('pointerleave', () => { pasek.hover = null; });
function okno() { if (renderer.xr.isPresenting) return; const a = innerWidth / innerHeight; kamera.aspect = a; kamera.fov = a < 1 ? 88 : 78; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); const sz = Math.min(innerWidth - 12, 980), W = sz < 700 && innerHeight > innerWidth * 1.1 ? 560 : 1024; pasek.rozmiar(W, (sz / W) * Math.min(2, devicePixelRatio)); pc.style.width = sz + 'px'; } addEventListener('resize', okno); okno();
addEventListener('keydown', (e) => { if (!G.gotowe || G.xr || e.target.tagName === 'BUTTON') return; const k = e.code; if (k === 'Space') { e.preventDefault(); if (!G.start) zacznij(); else czas.przelacz(); } else if (!G.start) return; else if (k === 'ArrowLeft') czas.idz(czas.t - 5); else if (k === 'ArrowRight') czas.idz(czas.t + 5); else if (k === 'ArrowUp') czas.fTempo += 0.1; else if (k === 'ArrowDown') czas.fTempo -= 0.1; else if (k === 'Escape') menu(); });
$('start').onclick = (e) => { e.target.blur(); zacznij(); }; $('ar').onclick = () => wejdz(true); $('vr').onclick = () => wejdz(false); document.addEventListener('visibilitychange', () => { if (document.hidden && !G.xr) czas.gra = false; });

let ost = 0; const przod = V(), gora = V();
function klatka(c, fr) {
  const ms = c - ost, dt = clamp(ms / 1000, 0.001, 0.05); ost = c; if (!G.gotowe) return; nr++; jakosc(ms);
  if (renderer.xr.isPresenting) {
    ust.krok(fr, dt, !G.start); renderer.xr.updateCamera(kamera); const k = renderer.xr.getCamera(); glowa.setFromMatrixPosition(k.matrixWorld); kamera.quaternion.setFromRotationMatrix(k.matrixWorld); if (++G.klatki === 20) przedOczy(); if (ust.poza !== G.poza) { G.poza = ust.poza; if (!G.start && panel.visible && !G.reczne) { panel.visible = false; G.klatki = 17; } } else if (!G.start && panel.visible && zgubiona(panel, glowa, kamera.quaternion, dt, G.zgub ??= {})) przedOczy(); rece(dt);
  } else { kamera.position.copy(MIEJSCE); kamera.rotation.set(widok.pitch, widok.yaw, 0, 'YXZ'); kamera.updateMatrixWorld(); }
  const kr = !G.ar ? 1 : !G.start ? 0.28 : czas.t < T.zero - 0.4 ? 0 : 1; SW.uKryj.value += (kr - SW.uKryj.value) * Math.min(1, dt * 6); if (kr === 1 && SW.uKryj.value > 0.995) SW.uKryj.value = 1;
  krok(dt); if (renderer.xr.isPresenting) rysujPanel(dt); else if (G.start) pasek.rysuj(); przod.set(0, 0, -1).applyQuaternion(kamera.quaternion); gora.set(0, 1, 0).applyQuaternion(kamera.quaternion); dzw.krok(czas.t, czas.gra, czas.predkosc, czas.skok, glowa, przod, gora);
  straz.krok(G.ar && ust.naSkan && G.start && czas.t > T.sciana ? 0.75 : 0, glowa, pady.map((o) => (o.zr ? o.poz : null))); rysuj(dt);
}
Object.assign(window, { RAK: { G, T, SCENY, THREE, V, renderer, swiat, scene, kamera, glowa, widok, czas, dzw, pasek, pasekVR, panel, pady, krok, rysuj, klatka, zacznij, menu, akcja, JAK, SW, warstwa, get lot() { return lot; }, get pokoj() { return pokoj; }, get miasto() { return miasto; }, get W() { return W; }, get kos() { return kos; }, get rak() { return rak; }, get rozpad() { return rozpad; }, get ust() { return ust; }, get straz() { return straz; }, get dym() { return dym; } } });
wczytaj().then(() => { window.gotowe = 1; if (!test) renderer.setAnimationLoop(klatka); poWczytaniu(wejdz); }).catch((e) => { console.error(e); info(J('Nie udało się wczytać: ', 'Could not load: ') + e.message); });
