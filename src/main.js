import * as THREE from 'three';
import { sesja, poWczytaniu, tlo, ruchMenu, kartaMenu, zgubiona } from './przejscia.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { V, clamp } from './matma.js';
import { Pokoj, SW } from './pokoj.js';
import { Trex } from './trex.js';
import { Diplodok } from './diplodok.js';
import { Dzungla, mgla, SLONCE, ustawObszar } from './dzungla.js';
import { Pyl } from './pyl.js';
import { Dzwieki } from './dzwieki.js';
import { Scenariusz } from './scenariusz.js';
import { Straz } from './straz.js';
import { Podstawy } from './drgania.js';
import { otoczenie, SK } from './skora.js';
import { Ustawienie } from './skan.js';
import { Panel } from './panel.js';
import { pokojTu } from './tryby.js';
import { POKOJE } from './miejsca_dino.js';
import { J } from './jezyk.js';

const $ = (id) => document.getElementById(id), par = new URLSearchParams(location.search), info = (t) => { $('stan').textContent = t; };
// Położenie słuchacza i źródeł dźwięku wystarczy liczyć co 40 ms (z vr-brainstorm: usprawnienia.js).
for (const K of [THREE.AudioListener, THREE.PositionalAudio]) { const stare = K.prototype.updateMatrixWorld, zwykle = THREE.Object3D.prototype.updateMatrixWorld; K.prototype.updateMatrixWorld = function (f) { const t = performance.now(); if (this._ost !== undefined && t - this._ost < 40 && t >= this._ost) { zwykle.call(this, f); return; } this._ost = t; stare.call(this, f); }; }

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: par.has('test') }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('app').append(renderer.domElement);
const scene = new THREE.Scene(); scene.fog = mgla(); const kamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 400); scene.add(kamera);
const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x7a7448, 2.3), sl = new THREE.DirectionalLight(0xfff0d0, 3.7); sl.target.position.set(3.2, 0.8, 0); sl.position.copy(sl.target.position).addScaledVector(SLONCE, 24); sl.castShadow = true; Object.assign(sl.shadow.camera, { left: -8.5, right: 8.5, top: 7.5, bottom: -7.5, near: 4, far: 44 }); sl.shadow.mapSize.set(1536, 1536); sl.shadow.bias = -0.0008; sl.shadow.normalBias = 0.022; const odb = new THREE.DirectionalLight(0xfff0dc, 0.95); odb.position.set(-12, 5, 4); scene.add(hemi, sl, sl.target, odb);     // odb: światło odbite od jasnych ścian, rozjaśnia pyski

const G = { gotowe: false, scenariusz: null, xr: false, ar: false, faza: 'menu', reczne: false }; const dzw = new Dzwieki(kamera, scene), panel = new Panel(); scene.add(panel.mesh); const czarne = tlo(scene);
let pokoj, dzungla, sc, straz, ust;
const MI = POKOJE[par.has('salon') ? 'salon' : par.get('pokoj') || pokojTu('dino')] || POKOJE.salon; { const [a, b, c, d] = MI.obszar; ustawObszar(MI.obszar); SK.uPokS.value.set((a + b) / 2, (c + d) / 2, (b - a) / 2 - 0.07, (d - c) / 2 - 0.04); if (MI.tekst) { $('opis').textContent = MI.tekst.opis; } }
const glowa = V(...MI.start), widok = { yaw: 0, pitch: -0.02 };

async function wczytaj() {
  const ld = new GLTFLoader(); info(J('Wczytuję pokój i dinozaury…', 'Loading the room and the dinosaurs…')); let n = 0; const licz = (p) => p.then((x) => { info(`${J('Wczytuję…', 'Loading…')} ${Math.round((++n / 4) * 100)}%`); return x; });
  // odbicia dżungli i Słońca w podłodze i meblach oraz zielony odblask liści wpadający przez wyrwę
  Object.assign(SW, { uBok: { value: [V(0.93, -0.22, 0.2).normalize(), V(0, 1, 0)] }, uBokK: { value: [new THREE.Color(0.10, 0.17, 0.06), new THREE.Color(0, 0, 0)] }, uTv: { value: new THREE.Color(0, 0, 0) }, uTvP: { value: V(3.2, 1.2, -0.385) }, uOdbG: { value: new THREE.Color(0.62, 0.80, 0.72) }, uOdbD: { value: new THREE.Color(0.15, 0.24, 0.09) }, uSlKier: { value: SLONCE }, uSlKol: { value: new THREE.Color(1, 0.90, 0.70) } });
  dzw.pobierz(); pokoj = new Pokoj(scene, MI.pokoj); const [gT, gD, gJ] = await Promise.all([licz(ld.loadAsync('./assets/tyranozaur.glb')), licz(ld.loadAsync('./assets/diplodok.glb')), licz(ld.loadAsync('./assets/dzungla.glb')), licz(pokoj.wczytaj(MI.glb))]);
  dzungla = new Dzungla(scene).zbuduj(gJ, renderer); const trex = new Trex(gT), dip = new Diplodok(gD); scene.add(trex.g, dip.g); const pyl = new Pyl(scene);
  sc = G.scenariusz = new Scenariusz({ pokoj, dzungla, trex, dip, dzw, pyl, wibracja, podst: new Podstawy(scene) }); straz = new Straz(scene, pokoj); ust = new Ustawienie(renderer, pokoj.dane, MI.miejsce, MI.opcje); sc.naKoniec = () => { G.faza = 'menu'; pokazPanel(); $('start').textContent = J('Jeszcze raz', 'Play again'); document.body.classList.remove('gra'); };
  // rozgrzewka: każda rzecz rysuje się raz teraz, żeby obraz nie przyciął w chwili uderzenia
  info(J('Przygotowuję obraz…', 'Preparing the picture…')); await new Promise((r) => setTimeout(r, 30)); sc.zakoncz(); dzungla.g.visible = trex.g.visible = dip.g.visible = true; trex.ustaw(9, -0.5, -Math.PI / 2); dip.ustaw(14, 4, -1); trex.update(0.016); dip.update(0.016); dzungla.krok?.(0.016); otoczenie(renderer, scene, [dzungla.g], V(8.5, 3.2, 0)); pyl.chmura(V(3, 1, 0), 0.3, 3); pyl.okruchy(V(3, 1, 0), 3); pyl.krok(0.05, 800, 1); sc.podst.zacznij(); sc.podst.dodaj(5, 0, 0, 0, 1, 1, 0.5); sc.podst.koniec(); straz.m.visible = panel.mesh.visible = true; const kul = []; scene.traverse((o) => { if (o.frustumCulled) { kul.push(o); o.frustumCulled = false; } });
  kamera.position.copy(glowa); renderer.shadowMap.needsUpdate = true; renderer.render(scene, kamera); for (const o of kul) o.frustumCulled = true; straz.m.visible = panel.mesh.visible = false; sc.zakoncz(); try { dzw.start(); } catch (e) { console.warn('dźwięk', e.message); } G.gotowe = true; info(''); $('start').disabled = false; document.body.classList.add('gotowe'); sprawdzXR(); if (par.has('t')) { start(); for (let t = +par.get('t'); t > 0; t -= 1 / 60) sc.krok(1 / 60, glowa); }
}

// ---------- start i koniec ----------
function start() { if (!G.gotowe) return; dzw.start(); if (G.reczne) { G.reczne = false; ust.zapisz(); } G.faza = 'gra'; panel.mesh.visible = false; document.body.classList.add('gra'); sc.start(); }
function przerwij() { sc.zakoncz(); G.faza = 'menu'; document.body.classList.remove('gra'); $('start').textContent = J('Start', 'Start'); pokazPanel(); }
function pokazPanel() { if (!G.xr) return; const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(); panel.mesh.position.copy(glowa).addScaledVector(f, 0.95).add(V(0, -0.12, 0)); panel.mesh.lookAt(glowa.x, glowa.y - 0.05, glowa.z); panel.mesh.visible = true; }
function menu() {
  if (G.strona) { panel.rysuj(kartaMenu(G.strona, 'dino')); return; }
  const L = []; if (!ust.ar) L.push([MI.tekst?.siad || J('VR: usiądź albo stań w pustym miejscu.', 'VR: sit down or stand in a clear spot.')]); else if (ust.naSkan) { L.push([J('Pokój nałożony na skan. Sprawdź, czy ściany się pokrywają.', 'Room placed on the scan. Check that the walls line up.'), '#a6e08a']); L.push([ust.pewne ? J('Meble i drzwi też pasują.', 'Furniture and doors match too.') : J('Jeśli stoi tyłem do przodu, wybierz „Obróć o 180°”.', 'If it is back to front, choose “Turn 180°”.'), ust.pewne ? '#a6e08a' : '#ffcf8a']); } else { L.push([ust.t < 3 ? J('Szukam skanu tego pokoju…', 'Looking for the scan of this room…') : J('Nie widzę skanu tego pokoju – stoi swobodnie wokół Ciebie.', 'No scan of this room found; it stands freely around you.'), '#ffcf8a']); if (ust.t > 3) L.push([J('Nie chodź: prawdziwe ściany są gdzie indziej.', 'Do not walk: the real walls are elsewhere.'), '#ff9d7a']); }
  L.push([G.reczne ? J('Prawa gałka: przesuń · lewa gałka: obróć', 'Right stick: move · left stick: rotate') : J('Zostań w miejscu. Prawdziwe meble nadal stoją!', 'Stay where you are. The real furniture is still there!'), '#f2c566']);
  const P = [[{ t: '▶  START', act: 'start', duzy: 1, kol: '#7a3a14' }]]; if (ust.ar) { P.push([{ t: G.reczne ? J('Gotowe, zapisz', 'Done, save') : J('Dopasuj ręcznie', 'Adjust by hand'), act: 'reczne', kol: G.reczne ? '#8a6414' : 0 }, { t: J('Obróć o 180°', 'Turn 180°'), act: 'obroc' }]); P.push([{ t: J('Usuń poprawkę', 'Clear adjustment'), act: 'zero' }, { t: J('Zeskanuj pokój', 'Scan the room'), act: 'skan' }]); } P.push([...(G.przel ? [{ t: G.ar ? J('Przejdź do VR', 'Switch to VR') : J('Mój pokój', 'My room'), act: 'przelacz', kol: '#24506a' }] : []), { t: J('Wyjdź', 'Exit'), act: 'wyjdz', kol: '#3c2a26' }]); P.push([{ t: 'Menu', act: 'm:pokoje' }]); panel.rysuj({ linie: L, przyciski: P });
}
function akcja(a) {
  if (a === 'start') start(); else if (a === 'przelacz') przelacz(); else if (a.startsWith('m:')) G.strona = ruchMenu(a, 'dino', G.ar); else if (a === 'reczne') { G.reczne = !G.reczne; if (!G.reczne) ust.zapisz(); } else if (a === 'obroc') { if (ust.naSkan || ust.wolna) { ust.obroc(); if (!ust.skan && ust.wolna) ust.popraw(0, 0, Math.PI, V(pokoj.dane.srodek[0], 0, pokoj.dane.srodek[1])); } } else if (a === 'zero') ust.bezPoprawek(); else if (a === 'wyjdz') renderer.xr.getSession()?.end();
  else if (a === 'skan') { const s = renderer.xr.getSession(); if (s?.initiateRoomCapture) s.initiateRoomCapture().catch?.(() => {}); }
}

// ---------- gogle ----------
const pady = [0, 1].map((i) => { const c = renderer.xr.getController(i), promien = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2c566, transparent: true, opacity: 0.8, depthTest: false, fog: false })); promien.renderOrder = 101; promien.visible = false; c.add(promien); scene.add(c); const o = { c, promien, zr: null, prz: [], poz: V() }; c.addEventListener('connected', (e) => { o.zr = e.data; }); c.addEventListener('disconnected', () => { o.zr = null; }); c.addEventListener('select', () => { if (panel.mesh.visible && panel.hover >= 0 && o.trafia) { dzw.start(); akcja(panel.p[panel.hover].act); } }); return o; });
function wibracja(sila, ms) { for (const o of pady) { const h = o.zr?.gamepad?.hapticActuators?.[0]; if (h?.pulse) h.pulse(clamp(sila), ms).catch?.(() => {}); } }
const ray = new THREE.Raycaster();
function rece(dt) {
  let hov = -1; for (const o of pady) {
    o.trafia = false; o.promien.visible = !!o.zr && panel.mesh.visible; if (!o.zr) continue; o.poz.setFromMatrixPosition(o.c.matrixWorld);
    if (panel.mesh.visible) { ray.ray.origin.copy(o.poz); ray.ray.direction.set(0, 0, -1).transformDirection(o.c.matrixWorld); const h = ray.intersectObject(panel.mesh, false)[0]; o.promien.scale.z = h ? h.distance : 1.5; if (h) { const n = panel.traf(h.uv); if (n >= 0) { hov = n; o.trafia = true; } } }
    const gp = o.zr.gamepad; if (!gp) continue; const p = gp.buttons.map((b) => b.pressed); if (p[5] && !o.prz[5] && G.faza === 'gra') przerwij(); o.prz = p;
    if (G.reczne && G.faza === 'menu') { const os = [2, 3].map((i) => { const v = gp.axes[i] || 0; return Math.abs(v) > 0.2 ? v : 0; }); if (o.zr.handedness === 'left') { if (os[0]) ust.popraw(0, 0, -os[0] * 0.15 * dt, glowa); } else if (os[0] || os[1]) { const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(), v = 0.22 * dt; ust.popraw((-f.z * os[0] - f.x * os[1]) * v, (f.x * os[0] - f.z * os[1]) * v, 0, glowa); } }
  } panel.hover = hov;
}
async function przelacz() { G.ar = !G.ar; G.reczne = false; panel.mesh.visible = false; await ust.start(G.sesja, G.ar); G.klatki = 0; }
async function wejdz(ar, gotowa) {
  if (!G.gotowe || G.xr) return;
  try {
    dzw.start(); const [s, przel] = await sesja(ar, gotowa); G.xr = true; G.sesja = s; G.przel = przel; G.ar = ar = ar && przel; sc.zakoncz(); G.faza = 'menu'; await ust.start(s, ar); await renderer.xr.setSession(s); if (s.supportedFrameRates?.includes?.(72)) s.updateTargetFrameRate(72).catch(() => {}); document.body.classList.add('xr'); G.klatki = 0;
    s.addEventListener('end', () => { G.xr = G.ar = false; ust.koniec(); G.reczne = false; panel.mesh.visible = false; for (const o of pady) o.promien.visible = false; document.body.classList.remove('xr', 'gra'); sc.zakoncz(); G.faza = 'menu'; $('start').textContent = J('Start', 'Start'); SW.uKryj.value = 1; ustawOkno(); glowa.set(...MI.start); });
  } catch (e) { console.error(e); info(J('Nie udało się wejść w tryb gogli: ', 'Could not enter headset mode: ') + e.message); }
}
async function sprawdzXR() { const x = navigator.xr, ma = async (t) => { try { return !!(await x?.isSessionSupported(t)); } catch { return false; } }; const [ar, vr] = await Promise.all([ma('immersive-ar'), ma('immersive-vr')]); $('ar').disabled = !ar; $('vr').disabled = !vr; if (!ar && !vr) info(isSecureContext ? J('Ta przeglądarka nie obsługuje gogli. Otwórz stronę w przeglądarce na Quest albo obejrzyj podgląd.', 'This browser does not support headsets. Open the page in the Quest browser or watch the preview.') : J('Gogle działają tylko na stronie z https://', 'Headsets only work on an https:// page')); }

// ---------- komputer ----------
const kl = new Set(); let mysz = null; const ustawOkno = () => { if (renderer.xr.isPresenting) return; kamera.aspect = innerWidth / innerHeight; kamera.fov = 72; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
addEventListener('resize', ustawOkno); addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (G.faza !== 'gra') start(); } else if (e.code === 'Escape' && G.faza === 'gra') przerwij(); kl.add(e.code); }); addEventListener('keyup', (e) => kl.delete(e.code)); addEventListener('blur', () => kl.clear());
renderer.domElement.addEventListener('pointerdown', (e) => { mysz = [e.clientX, e.clientY]; renderer.domElement.setPointerCapture(e.pointerId); }); addEventListener('pointerup', () => { mysz = null; }); addEventListener('pointermove', (e) => { if (!mysz) return; widok.yaw += (e.clientX - mysz[0]) * 0.0032; widok.pitch = clamp(widok.pitch + (e.clientY - mysz[1]) * 0.0032, -1.4, 1.4); mysz = [e.clientX, e.clientY]; });
widok.yaw = Math.atan2(-(3.42 - glowa.x), -(-0.385 - glowa.z));
function biurko(dt) { const f = (kl.has('KeyW') || kl.has('ArrowUp') ? 1 : 0) - (kl.has('KeyS') || kl.has('ArrowDown') ? 1 : 0), b = (kl.has('KeyD') || kl.has('ArrowRight') ? 1 : 0) - (kl.has('KeyA') || kl.has('ArrowLeft') ? 1 : 0), s = Math.sin(widok.yaw), c = Math.cos(widok.yaw), v = 1.5 * dt; glowa.x = clamp(glowa.x + (-s * f + c * b) * v, MI.chodz[0], MI.chodz[1]); glowa.z = clamp(glowa.z + (-c * f - s * b) * v, MI.chodz[2], MI.chodz[3]); kamera.position.copy(glowa); kamera.rotation.set(widok.pitch, widok.yaw, 0, 'YXZ'); }

$('start').onclick = start; $('ar').onclick = () => wejdz(true); $('vr').onclick = () => wejdz(false); $('stop').onclick = przerwij;
// Płynność ponad wszystko: gdy gogle nie wyrabiają, po kolei rzadziej odświeżamy cienie i przerzedzamy najdalsze rośliny.
const JAK = { p: 0, sr: 0, t: 0, n: 0 }, CIEN = [2, 3, 4, 5], ROSL = [1, 0.8, 0.6, 0.45]; let skalaObrazu = 0.95; try { skalaObrazu = +localStorage.getItem('room-anim-obraz') || 0.95; } catch { /* prywatne okno */ } renderer.xr.setFramebufferScaleFactor(skalaObrazu);
function jakosc(ms) {
  if (!renderer.xr.isPresenting || G.faza !== 'gra' || ms > 120) return; JAK.t += ms / 1000; JAK.sr += (ms - JAK.sr) * 0.03; const cel = 1000 / (renderer.xr.getSession()?.frameRate || 72); if (JAK.t < 1.5) return;
  if (JAK.sr > cel * 1.12) { JAK.t = 0; if (JAK.p < 3) dzungla.gestosc(ROSL[++JAK.p]); else if (skalaObrazu > 0.72) { skalaObrazu = Math.max(0.7, skalaObrazu - 0.08); JAK.t = -20; try { localStorage.setItem('room-anim-obraz', skalaObrazu.toFixed(2)); } catch { /* bez zapisu */ } } }      // ostrość obrazu zmieni się przy następnym wejściu w gogle
}
let ost = 0, nr = 0; const roz = new THREE.Vector2();
function klatka(czas, fr) {
  jakosc(czas - ost); const dt = Math.min(0.05, Math.max(0.001, (czas - ost) / 1000)); ost = czas; if (!G.gotowe) return; nr++;
  if (renderer.xr.isPresenting) { ust.krok(fr, dt, G.faza === 'menu'); const k = renderer.xr.getCamera(); glowa.setFromMatrixPosition(k.matrixWorld); kamera.quaternion.setFromRotationMatrix(k.matrixWorld); if (++G.klatki === 20 || (G.faza === 'menu' && !panel.mesh.visible && G.klatki > 20)) pokazPanel(); if (ust.poza !== G.pozaP) { G.pozaP = ust.poza; if (panel.mesh.visible && !G.reczne && G.faza === 'menu') { panel.mesh.visible = false; G.klatki = 17; } } else if (panel.mesh.visible && G.faza === 'menu' && zgubiona(panel.mesh, glowa, kamera.quaternion, dt, G.zgub ??= {})) pokazPanel(); rece(dt); if (panel.mesh.visible) menu(); const c0 = k.cameras?.[0]; if (c0) sc.skala = c0.viewport.w * c0.projectionMatrix.elements[5] / 2; } else { biurko(dt); sc.skala = renderer.getDrawingBufferSize(roz).y * kamera.projectionMatrix.elements[5] / 2; }
  // w menu przez model widać prawdziwy pokój, żeby sprawdzić dopasowanie
  const kr = !G.ar ? 1 : G.faza === 'menu' ? 0.28 : sc.wyrwa ? 1 : 0; SW.uKryj.value += (kr - SW.uKryj.value) * Math.min(1, dt * (kr === 1 && G.faza === 'gra' ? 14 : 6)); if (kr === 1 && SW.uKryj.value > 0.995) SW.uKryj.value = 1;
  sc.krok(dt, glowa); straz.krok(G.ar && ust.naSkan && sc.wyrwa ? 0.75 : 0, glowa, pady.map((o) => (o.zr ? o.poz : null))); renderer.toneMappingExposure = 1.02 * sc.eksp; czarne.visible = G.xr && (!G.ar || !!sc.wyrwa); const pel = !!sc.wyrwa || (G.xr && !G.ar); if (pel !== G.pelne) { G.pelne = pel; renderer.setClearColor(0, G.pelne ? 1 : 0); }      // dżungla zakrywa cały obraz, więc tło jest pełne
  if (SW.uDzien.value > 0 && nr % CIEN[JAK.p] === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, kamera);
}
Object.assign(window, { GRA: { G, get sc() { return sc; }, get ust() { return ust; }, THREE, V, renderer, scene, kamera, glowa, widok, klatka, start, akcja, panel, SW, SK, get straz() { return straz; }, sl } });
wczytaj().then(() => { if (!par.has('test')) renderer.setAnimationLoop(klatka); window.gotowe = 1; poWczytaniu(wejdz); }).catch((e) => { console.error(e); info(J('Nie udało się wczytać: ', 'Could not load: ') + e.message); });
