import * as THREE from 'three';
import { V, clamp } from '../matma.js';
import { Pokoj, SW } from '../pokoj.js';
import { createJourneyEarth, HUMAN } from '../ziemia/journey-earth.js';
import { R_EARTH } from '../ziemia/earth.js';
import { City } from '../miasto/godzilla/city.js';
import { kolobrzeg } from '../miasto/godzilla/kolobrzeg.js';
import { Lot, T, SCENY, WYS_POKOJU, krzywa } from './lot.js';
import { Rakieta, stanowisko, Dym } from './rakieta.js';
import { Kosmos } from './kosmos.js';

// Tryb rakiety: SZKIELET. Dwa obrazy jeden na drugim: najpierw świat (Kołobrzeg, Ziemia, kosmos), na nim pokój z rakietą.
const $ = (id) => document.getElementById(id), par = new URLSearchParams(location.search), ss = THREE.MathUtils.smoothstep, info = (t) => { $('stan').textContent = t; };
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: par.has('test') }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.autoClear = false; renderer.setClearColor(0, 1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; $('app').append(renderer.domElement);
const swiat = new THREE.Scene(), scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.05, 1e9); swiat.matrixWorldAutoUpdate = true;
const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x8a8a84, 1.7), sl = new THREE.DirectionalLight(0xfff0d8, 3.2); sl.castShadow = true; Object.assign(sl.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 50 }); sl.shadow.mapSize.set(1536, 1536); sl.shadow.bias = -0.0008; sl.shadow.normalBias = 0.022; scene.add(hemi, sl, sl.target);
const warstwa = new THREE.Group(); warstwa.matrixAutoUpdate = false; swiat.add(warstwa);
export const SLON = V(-0.60, 0.66, 0.46).normalize();      // południowy zachód, dość wysoko: miasto oświetlone zza pleców
const RAK = V(271, 0, -40);                                // stanowisko na plaży (układ terenu)
const glowa = V(0.72, 1.22, -0.30), widok = { yaw: -Math.PI / 2, pitch: -0.03 }, S = { t: 0, gra: false, gotowe: false };
let pokoj, W, lot, rak, dym, kos, miasto, zdarz = [], licznik, wieza;

// ---------- telewizor odlicza ----------
class Licznik { constructor(tv) { this.c = document.createElement('canvas'); this.c.width = 512; this.c.height = 288; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.m = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.80).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.t })); this.m.position.set(3.195, 1.215, tv.z); this.n = null; scene.add(this.m); }
  pokaz(n) { if (n === this.n) return; this.n = n; const g = this.c.getContext('2d'); g.fillStyle = '#04070d'; g.fillRect(0, 0, 512, 288); if (n === '') { this.t.needsUpdate = true; return; } g.fillStyle = '#9fc4e8'; g.font = '600 26px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(n === 'LIFTOFF' ? '' : 'LAUNCH IN', 256, 52); g.fillStyle = n === 'LIFTOFF' ? '#ffb14a' : '#ffffff'; g.font = `800 ${n === 'LIFTOFF' ? 90 : 210}px system-ui, sans-serif`; g.fillText(n, 256, n === 'LIFTOFF' ? 175 : 245); this.t.needsUpdate = true; } }

async function wczytaj() {
  info('Wczytuję pokój…'); pokoj = new Pokoj(scene, { pekaPodloga: 1.72 }); await pokoj.wczytaj('./assets/salon_na_skan.glb'); pokoj.g.traverse((o) => { if (o.material) o.material.toneMapped = false; });
  info('Wczytuję Kołobrzeg i Ziemię…'); W = createJourneyEarth({ renderer }); warstwa.add(W.pad); swiat.add(W.shell); await W.ready; RAK.y = W.groundAt(RAK.x, RAK.z);
  const C = V(-HUMAN[0], 0, -HUMAN[1]); { const p = W.fromLatLon(54.2013, 15.697, 0), q = W.fromLatLon(54.2013, 15.697, 1000); C.copy(p).addScaledVector(q.sub(p).normalize(), -R_EARTH); }
  lot = new Lot(C, RAK.clone().add(V(0, WYS_POKOJU, 0))); rak = new Rakieta(scene); licznik = new Licznik(pokoj.tv);
  const st = stanowisko(); st.g.position.copy(RAK); warstwa.add(st.g); wieza = st.W; dym = new Dym(st.g); { lot.krok(0); const x = V(1, 0, 0).applyQuaternion(lot.Q), z = V(0, 0, 1).applyQuaternion(lot.Q); wieza.position.copy(x).multiplyScalar(-9.5).addScaledVector(z, -4.5); st.g.children.forEach((o) => { void o; }); }
  if (!par.has('bezmiasta')) { info('Buduję Kołobrzeg…'); await new Promise((r) => setTimeout(r, 20)); const g = new THREE.Group(); g.rotation.y = Math.PI; g.position.set(-149, W.groundAt(-300, 500) + 0.5, 224); warstwa.add(g); miasto = new City(g, 7, kolobrzeg()); miasto.g = g; g.traverse((o) => { const p = o.geometry?.parameters?.width; if (p === 4400) { o.visible = false; return; } if (!o.isMesh || o.isInstancedMesh) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (Math.abs(b.max.x - b.min.x - 4700) < 3) o.visible = false; });      // morze i dalekie okolice rysuje teren satelitarny
    const h2 = new THREE.HemisphereLight(0xdde8f0, 0x6a6458, 1.6), s2 = new THREE.DirectionalLight(0xfff0dc, 1.9); swiat.add(h2, s2, s2.target); miasto.s = s2; }
  lot.krok(T.koniec); kos = new Kosmos(swiat, lot.U.clone(), V(0, 0, 1).applyQuaternion(lot.Q), V(0, 1, 0).applyQuaternion(lot.Q), SLON);
  odNowa(); S.gotowe = true; info(''); document.body.classList.add('gotowe'); if (par.has('t')) { S.gra = true; skocz(+par.get('t')); }
}
// ---------- rozpad pokoju ----------
function odNowa() {
  S.t = 0; pokoj.odNowa(); zdarz = []; licznik.m.visible = true; licznik.pokaz(''); const r = (a, b) => a + Math.random() * (b - a), tv = pokoj.tv;
  for (const k of pokoj.ciala) {
    if (!k.rb) continue; const p = k.p0; let t = null, v = null;
    if (k.nazwa === 'Sciana_E' || k.nazwa === 'Telewizor') { const od = Math.hypot(p.y - tv.y, p.z - tv.z); t = T.sciana + od * 0.42 + r(0, 0.25); v = V(r(3.5, 7), r(0.5, 3), (p.z - tv.z) * 1.3 + r(-1, 1)); }
    else if (k.nazwa === 'Lampa') { t = T.sciana + 0.8; v = V(8, 4.5, 1.5); }
    else if (k.rodzaj === 'sufit') { if (p.x < 0.32) continue; t = T.sciana + 1.0 + (3.4 - p.x) * 0.85 + r(0, 0.35); v = V(r(5.5, 8.5) + (3.4 - p.x) * 0.8, r(4, 6), (p.z - 0.2) * 1.2 + r(-1, 1)); }
    else if (k.nazwa === 'Sciana_N' || k.nazwa === 'Sciana_S') { if (p.x < 0.42 - p.y * 0.1) continue; t = T.sciana + 1.8 + (3.4 - p.x) * 0.9 + r(0, 0.4); v = V(r(0.5, 3), r(0, 2), (k.nazwa === 'Sciana_N' ? -1 : 1) * r(3, 6)); }
    else if (k.rodzaj === 'podloga') { if (p.x < 1.95) continue; t = T.sciana + 3.4 + (3.4 - p.x) * 1.7 + r(0, 0.5); v = V(r(0, 0.8), r(-1.5, 0), r(-0.6, 0.6)); }
    else if (p.x > 1.93 && k.nazwa !== 'Kanapa') { t = T.sciana + 3.3 + Math.max(0, 3.2 - p.x) * 1.5 + r(0, 0.4); v = V(r(1.0, 2.6), r(0, 1), r(-0.8, 0.8)); } else if (k.nazwa === 'Dywan') { t = T.sciana + 5.2; v = V(3.6, 0.8, 0); }
    if (t !== null) zdarz.push([t, k, v]);
    if (t !== null && k.rodzaj !== 'podloga') zdarz.push([Math.max(t + 1.6, T.sciana + 5.5), k, 'podmuch']);
  } zdarz.sort((a, b) => a[0] - b[0]);
}
const dzienK = krzywa([[T.zero, 0], [T.sciana, 0], [T.sciana + 3.5, 1]]);
function krok(dt) {
  if (!S.gotowe) return; if (S.gra) S.t = Math.min(T.koniec, S.t + dt); const t = S.t; lot.krok(t);
  if (t < T.licz) licznik.pokaz(''); else if (t < T.zero) licznik.pokaz(String(Math.max(1, 5 - Math.floor(t - T.licz)))); else licznik.pokaz('LIFTOFF'); licznik.m.visible = t < T.sciana + 0.02;
  while (zdarz.length && zdarz[0][0] <= t) { const [, k, v] = zdarz.shift(); if (v === 'podmuch') { const p = k.p; if (p.y > -0.4 && p.x < 2.6) k.rb.setLinvel({ x: 6.5, y: 3.2, z: (p.z - 0.2) * 1.5 }, true); } else pokoj.odczep(k, v); } if (S.gra) { pokoj.brudne = false; pokoj.krok(dt, null); pokoj.pylKolejka.length = 0; for (const k of pokoj.ciala) if (k.wolne && !k.ukryte && k.p.y < -75) { k.ukryte = true; k.rb.setLinvel({ x: 0, y: 0, z: 0 }, false); k.rb.sleep(); k.zm = true; pokoj.poz[k.id * 8 + 3] = 0; pokoj.tex.needsUpdate = true; } }
  // światło w pokoju
  const dz = dzienK(t), wPrzestrzeni = ss(Math.log10(1 + lot.h), 4.2, 5.1); SW.uDzien.value = dz; SW.uLampa.value = 1 - 0.55 * dz; pokoj.swiatlo(); SW.uNiebo.value.setRGB(0.72, 0.86, 1.05).lerp(new THREE.Color(0.16, 0.24, 0.42), wPrzestrzeni); if (lot.d > 5e8) SW.uNiebo.value.multiplyScalar(0.8);
  const sd = SLON.clone().applyQuaternion(lot.Qi); sl.position.copy(sd).multiplyScalar(26).add(V(1.7, 1, 0)); sl.target.position.set(1.7, 1, 0); hemi.intensity = 1.7 - 1.1 * wPrzestrzeni; const pr = ss(Math.log10(1 + lot.h), 4.3, 5.1); rak.g.visible = dz > 0; rak.krok(t, lot.g, lot.ciag, pr);
  dym.u.t.value = t < T.zero ? -1 : t - T.zero;
}
const _q = new THREE.Quaternion(), JED = new THREE.Matrix4();
function rysuj() {
  const t = S.t, w = lot.wstrzas * (S.gra || par.has('test') ? 1 : 0), dr = V(Math.sin(t * 47) + Math.sin(t * 71 + 1), Math.sin(t * 53 + 2) + Math.sin(t * 83), Math.sin(t * 61 + 4)).multiplyScalar(0.0035 * w); kamera.position.add(dr); kamera.updateMatrixWorld();
  const M = lot.macierz(), wid = SW.uDzien.value > 0 || t >= T.sciana; warstwa.matrix.copy(M); warstwa.matrixWorldNeedsUpdate = true; const ziemia = lot.d < 3e10; warstwa.visible = ziemia && lot.h < 9e4 && lot.d < 7e6;
  W.update(0.016, { M, quat: lot.Qi, k: lot.k, eyeW: kamera.position, sun: SLON, parentInv: JED, parentQuat: _q, visible: ziemia }); { const U = W.earth.uniforms, w = ss(Math.log10(1 + lot.h), 4.6, 5.3); U.uExposure.value *= 1 - 0.18 * w; U.uCloudK.value = 1 - 0.42 * w; } W.pad.visible = warstwa.visible;
  if (miasto) { const og = V().copy(kamera.position).applyMatrix4(M.clone().invert()), oc = V(-(og.x + 149), og.y - miasto.g.position.y, -(og.z - 224)); miasto.g.visible = lot.h < 2600; if (miasto.g.visible) { miasto.update(0.016, null, oc); miasto.wlasne?.update?.(0.016, oc, oc, V(0, 0, -1)); } miasto.s.position.copy(SLON).applyQuaternion(lot.Qi).multiplyScalar(100); miasto.s.target.position.set(0, 0, 0); }
  kos.krok(lot, 1 - ss(Math.log10(1 + lot.h), 4.35, 5.0)); renderer.shadowMap.needsUpdate = true;
  renderer.clear(); if (wid) renderer.render(swiat, kamera); renderer.clearDepth(); renderer.render(scene, kamera); kamera.position.sub(dr);
}
function skocz(t) { const g = S.gra; S.gra = true; odNowa(); while (S.t < t - 1e-6) { const d = Math.min(1 / 60, t - S.t); if (S.t > 34) { S.t = t; krok(0); break; } krok(d); } S.gra = g; }

// ---------- komputer ----------
let mysz = null; renderer.domElement.addEventListener('pointerdown', (e) => { mysz = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { mysz = null; }); addEventListener('pointermove', (e) => { if (!mysz) return; widok.yaw += (e.clientX - mysz[0]) * 0.0032; widok.pitch = clamp(widok.pitch + (e.clientY - mysz[1]) * 0.0032, -1.5, 1.5); mysz = [e.clientX, e.clientY]; });
addEventListener('resize', () => { kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const os = $('os'); for (const [t, n] of SCENY) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { S.gra = true; skocz(t + 0.01); }; os.append(b); b.dataset.t = t; }
$('start').onclick = () => { if (!S.gotowe) return; if (S.t >= T.koniec) odNowa(); S.gra = !S.gra; $('start').textContent = S.gra ? 'Pauza' : 'Start'; }; addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); $('start').click(); } });
let ost = 0; function klatka(c) { const dt = Math.min(0.05, (c - ost) / 1000); ost = c; if (!S.gotowe) return; krok(dt); kamera.position.copy(glowa); kamera.rotation.set(widok.pitch, widok.yaw, 0, 'YXZ'); rysuj(); $('czas').textContent = `${S.t.toFixed(0)} s / ${T.koniec} s`; let a = null; for (const b of os.children) { b.classList.remove('tu'); if (+b.dataset.t <= S.t) a = b; } a?.classList.add('tu'); $('start').textContent = S.gra ? 'Pauza' : 'Start'; }
Object.assign(window, { RAK: { S, T, SCENY, THREE, V, renderer, swiat, scene, kamera, glowa, widok, krok, rysuj, skocz, SW, get lot() { return lot; }, get pokoj() { return pokoj; }, get miasto() { return miasto; }, get W() { return W; }, get kos() { return kos; }, get rak() { return rak; }, warstwa } });
wczytaj().then(() => { window.gotowe = 1; if (!par.has('test')) renderer.setAnimationLoop(klatka); }).catch((e) => { console.error(e); info('Nie udało się wczytać: ' + e.message); });
