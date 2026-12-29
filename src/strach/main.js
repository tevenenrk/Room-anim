import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sesja, poWczytaniu, tlo, ruchMenu, kartaMenu, zgubiona } from '../przejscia.js';
import { V, clamp } from '../matma.js';
import { Pokoj, SW } from '../pokoj.js';
import { Straz } from '../straz.js';
import { Ustawienie } from '../skan.js';
import { Panel } from '../panel.js';
import { modelTrybu } from '../skaner/magazyn.js';
import { pokojTu } from '../tryby.js';
import { widz, tvBiura } from '../widz.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { J } from '../jezyk.js';
import { POKOJ, U } from './swiat.js';
import { Dzwiek } from '../magia/dzwiek.js';
import { PLIKI, MUZYKA } from './dzwieki.js';
import { Scenariusz, SCENY } from './scenariusz.js';

const $ = (id) => document.getElementById(id), par = new URLSearchParams(location.search), info = (t) => { $('stan').textContent = t; }, BOH = document.body.dataset.tryb === 'bohater', TR = BOH ? 'bohater' : 'strach';      // ta sama strona-silnik obsługuje tryb straszny i „Superbohatera”
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: par.has('test') }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); renderer.info.autoReset = false; $('app').append(renderer.domElement);
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 400); scene.add(kamera, new THREE.HemisphereLight(0xfff0dc, 0x9a8f80, 2.4));      // światło tylko dla okruchów; pokój i postacie liczą je same
const G = { gotowe: false, xr: false, ar: false, faza: 'menu', reczne: false, strona: 0 }, dzw = new Dzwiek(PLIKI, MUZYKA), panel = new Panel(BOH ? J('Superbohater', 'Superhero') : J('Tryb straszny', 'Scary mode')); scene.add(panel.mesh); const czarne = tlo(scene);
// zasłona na cały obraz: przyciemnia także widok z kamer, więc mruga „prawdziwe” światło
const mrok = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { m: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float m; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, m); }' })); mrok.frustumCulled = false; mrok.renderOrder = 900; mrok.visible = false; scene.add(mrok);
let pokoj, sc, straz, ust;
const glowa = V(1.2, 1.25, 0.25), glU = V(1.2, 1.25, 0.25), pochyl = new THREE.Matrix4(), odchyl = new THREE.Matrix4(), _mm = new THREE.Matrix4(), _mr = new THREE.Matrix4(), _qq = new THREE.Quaternion(), widok = { yaw: 0, pitch: -0.05 };

async function wczytaj() {
  const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), N = ['kostucha', 'upior']; let n = 0; const licz = (p) => p.then((x) => { info(`${J('Wczytuję…', 'Loading…')} ${Math.round((++n / 3) * 100)}%`); return x; }); info(J('Wczytuję pokój…', 'Loading the room…')); dzw.pobierz();
  const ak = pokojTu(TR), m = ak === 'salon' ? null : await modelTrybu(ak), url = m ? URL.createObjectURL(m.blob) : './assets/salon_na_skan.glb'; G.model = m?.nazwa || null; G.salon = !m; pokoj = new Pokoj(scene, { dodatki: POKOJ, ...tvBiura(m?.id) }); const [, ...gl] = await Promise.all([licz(pokoj.wczytaj(url)), ...N.map((k) => licz(ld.loadAsync(`./assets/strach/${k}.glb`)))]); const gltf = Object.fromEntries(N.map((k, i) => [k, gl[i]]));
  const wi = widz(m?.id, pokoj); sc = G.scenariusz = new Scenariusz({ scene, renderer, pokoj, gltf, dzw, wibracja, miejsce: wi.miejsce }); straz = new Straz(scene, pokoj); if (G.salon && !BOH) $('wstep').textContent = J('Usiądź na kanapie przodem do telewizora. Na początku to po prostu Twój zwykły pokój. Potem zaczyna nawalać światło.', 'Sit on the sofa facing the TV. At first it is just your ordinary room. Then the light starts to fail.'); ust = new Ustawienie(renderer, pokoj.dane, wi.miejsce, wi.opcje); glowa.set(wi.miejsce[0], 1.25, wi.miejsce[1] - (wi.patrz ? 0 : 0.3)); G.start0 = glowa.clone(); glU.copy(glowa); widok.yaw = Math.atan2(-(pokoj.x1 - glowa.x), -(pokoj.tv.z - glowa.z)); sc.naKoniec = () => { G.faza = 'menu'; pokazPanel(); $('start').textContent = J('Jeszcze raz', 'Play again'); document.body.classList.remove('gra'); };
  // rozgrzewka: wszystko rysuje się raz teraz, żeby nic nie przycięło w trakcie
  info(J('Przygotowuję obraz…', 'Preparing the picture…')); await new Promise((r) => setTimeout(r, 30)); const byl = new Map(); scene.traverse((o) => { byl.set(o, [o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); sc.rozgrzej(); const licznik = new Map(); scene.traverse((o) => { if (o.isInstancedMesh && !o.count) { licznik.set(o, 0); o.count = 1; } }); kamera.position.copy(glowa); sc.cien.byl = 1; sc.cien.krok(renderer); renderer.compile(scene, kamera); await new Promise((r) => setTimeout(r, 0)); renderer.render(scene, kamera); for (const [o, c] of licznik) o.count = c; for (const [o, [w, f]] of byl) { o.visible = w; o.frustumCulled = f; } sc.zakoncz();
  // miasto pod pokojem doczytuje się w tle; gdyby się nie udało, za ścianą zostaje szyb
  import('./miasto.js').then(({ MiastoPodPokojem }) => MiastoPodPokojem.wczytaj(renderer, BOH || G.salon, BOH ? { wszystko: true } : undefined)).then((m) => { sc.mi = m; window.miastoGotowe = true; }).catch((e) => console.warn('miasto', e));
  G.gotowe = true; info(G.model ? J('Model pokoju: ', 'Room model: ') + G.model : ''); $('start').disabled = false; document.body.classList.add('gotowe'); sprawdzXR();
}

// ---------- start i koniec ----------
function start(od = 0) { if (!G.gotowe) return; dzw.start(); if (G.reczne) { G.reczne = false; ust.zapisz(); } G.faza = 'gra'; G.strona = 0; panel.mesh.visible = false; document.body.classList.add('gra'); prosto(); sc.glowa.copy(glowa); sc.start(od); }
function prosto() { if (!G.krzywo) return; G.krzywo = false; pochyl.identity(); odchyl.identity(); ust.pochyl = null; if (G.xr) ust.zastosuj(); glowa.copy(glU); }
function przechyl() {
  const a = sc.kat, d = sc.spad || 0, R = sc.rig; if (!a && !d && !R) return prosto();
  if (R) { if (G.krzywo && G.kr && _mr.equals(R)) return; _mr.copy(R); G.kr = true; odchyl.copy(R); pochyl.copy(R).invert(); }      /* scena sama podaje, gdzie w pokoju jest przestrzeń widza */
  else { if (G.krzywo && !G.kr && a === G.ka && d === G.kd) return; G.kr = false; G.ka = a; G.kd = d; const o = sc.os; pochyl.makeTranslation(o.x, o.y, o.z).multiply(_mm.makeRotationZ(-a)).multiply(_mm.makeTranslation(-o.x - d, -o.y, -o.z)); odchyl.copy(pochyl).invert(); }
  G.krzywo = true; if (G.xr) { ust.pochyl = pochyl; ust.zastosuj(); }
}
function przerwij() { sc.zakoncz(); prosto(); G.faza = 'menu'; document.body.classList.remove('gra'); $('start').textContent = J('Start', 'Start'); pokazPanel(); }
function pokazPanel() { if (!G.xr) return; const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(); panel.mesh.position.copy(glowa).addScaledVector(f, 0.95).add(V(0, -0.12, 0)); panel.mesh.lookAt(glowa.x, glowa.y - 0.05, glowa.z); panel.mesh.visible = true; }
function menu() {
  if (G.strona === 1) { const P = []; for (let i = 0; i < SCENY.length - 1; i += 3) P.push(SCENY.slice(i, Math.min(i + 3, SCENY.length - 1)).map(([, n], j) => ({ t: n, act: 'scena' + (i + j) }))); P.push([{ t: J('◀  Wróć', '◀  Back'), act: 'wroc', kol: '#24506a' }]); panel.rysuj({ linie: [[J('Od której sceny zacząć?', 'Which scene should it start from?')]], przyciski: P }); return; }
  if (typeof G.strona === 'string') { panel.rysuj(kartaMenu(G.strona, TR)); return; }
  const L = []; if (!ust.ar) L.push([J('VR: usiądź na krześle i nie wstawaj w trakcie.', 'VR: sit on a chair and stay seated throughout.')]); else if (ust.naSkan) { L.push([J('Model leży na skanie. Sprawdź, czy ściany i meble się pokrywają.', 'The model is on the scan. Check walls and furniture line up.'), '#a6e08a']); L.push([ust.pewne ? J('Drzwi i meble też pasują.', 'Doors and furniture match too.') : J('Jeśli stoi tyłem do przodu, wybierz „Obróć o 180°”.', 'If it is back to front, choose “Turn 180°”.'), ust.pewne ? '#a6e08a' : '#ffcf8a']); } else L.push([ust.t < 3 ? J('Szukam skanu tego pokoju…', 'Looking for the scan of this room…') : J('Nie widzę skanu tego pokoju – model stoi swobodnie.', 'No scan of this room found; the model stands freely.'), '#ffcf8a']);
  L.push([G.reczne ? J('Prawa gałka: przesuń · lewa gałka: obróć', 'Right stick: move · left stick: rotate') : J('Migające światło, nagłe dźwięki, pokój się przechyla. Siedź!', 'Flickering light, sudden sounds, the room tilts. Stay seated!'), '#f2c566']);
  const P = [[{ t: '▶  START', act: 'start', duzy: 1, kol: '#7a3a14' }], [{ t: J('Wybierz scenę', 'Choose a scene'), act: 'sceny' }, ...(ust.ar ? [{ t: G.reczne ? J('Gotowe, zapisz', 'Done, save') : J('Dopasuj ręcznie', 'Adjust by hand'), act: 'reczne', kol: G.reczne ? '#8a6414' : 0 }] : [])]]; if (BOH) { P[1].shift(); if (!P[1].length) P.splice(1, 1); } if (ust.ar) P.push([{ t: J('Obróć o 180°', 'Turn 180°'), act: 'obroc' }, { t: J('Usuń poprawkę', 'Clear adjustment'), act: 'zero' }, { t: J('Zeskanuj', 'Scan'), act: 'skan' }]); P.push([...(G.przel ? [{ t: G.ar ? J('Przejdź do VR', 'Switch to VR') : J('Mój pokój', 'My room'), act: 'przelacz', kol: '#24506a' }] : []), { t: 'Menu', act: 'm:glowne' }, { t: J('Wyjdź', 'Exit'), act: 'wyjdz', kol: '#3c2a26' }]); panel.rysuj({ linie: L, przyciski: P });
}
function akcja(a) {
  if (a === 'start') start(); else if (a.startsWith('scena')) start(+a.slice(5)); else if (a === 'sceny') G.strona = 1; else if (a.startsWith('m:')) G.strona = ruchMenu(a, TR, G.ar); else if (a === 'wroc') G.strona = 0; else if (a === 'przelacz') przelacz(); else if (a === 'reczne') { G.reczne = !G.reczne; if (!G.reczne) ust.zapisz(); } else if (a === 'obroc') { if (ust.naSkan || ust.wolna) { ust.obroc(); if (!ust.skan && ust.wolna) ust.popraw(0, 0, Math.PI, V(...pokoj.dane.srodek.flatMap((x, i) => (i ? [0, x] : [x])))); } } else if (a === 'zero') ust.bezPoprawek(); else if (a === 'wyjdz') renderer.xr.getSession()?.end();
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
    dzw.start(); const [s, przel] = await sesja(ar, gotowa); G.xr = true; G.sesja = s; G.przel = przel; G.ar = ar = ar && przel; sc.zakoncz(); prosto(); G.faza = 'menu'; G.strona = 0; await ust.start(s, ar); await renderer.xr.setSession(s); if (s.supportedFrameRates?.includes?.(72)) s.updateTargetFrameRate(72).catch(() => {}); document.body.classList.add('xr'); G.klatki = 0;
    s.addEventListener('end', () => { G.xr = G.ar = false; ust.koniec(); G.reczne = false; panel.mesh.visible = false; for (const o of pady) o.promien.visible = false; document.body.classList.remove('xr', 'gra'); sc.zakoncz(); G.krzywo = true; prosto(); G.faza = 'menu'; $('start').textContent = J('Start', 'Start'); SW.uKryj.value = 1; ustawOkno(); glU.copy(G.start0); glowa.copy(glU); });
  } catch (e) { console.error(e); info(J('Nie udało się wejść w tryb gogli: ', 'Could not enter headset mode: ') + e.message); }
}
async function sprawdzXR() { const x = navigator.xr, ma = async (t) => { try { return !!(await x?.isSessionSupported(t)); } catch { return false; } }; const [ar, vr] = await Promise.all([ma('immersive-ar'), ma('immersive-vr')]); $('ar').disabled = !ar; $('vr').disabled = !vr; if (!ar && !vr) info(isSecureContext ? J('Ta przeglądarka nie obsługuje gogli. Otwórz stronę w przeglądarce na Quest albo obejrzyj podgląd.', 'This browser does not support headsets. Open the page in the Quest browser or watch the preview.') : J('Gogle działają tylko na stronie z https://', 'Headsets only work on an https:// page')); }

// ---------- komputer ----------
const kl = new Set(); let mysz = null; const ustawOkno = () => { if (renderer.xr.isPresenting) return; kamera.aspect = innerWidth / innerHeight; kamera.fov = 72; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
addEventListener('resize', ustawOkno); addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (G.faza !== 'gra') start(); } else if (e.code === 'Escape' && G.faza === 'gra') przerwij(); else if (!BOH && /^Digit[0-9]$/.test(e.code)) start((+e.code[5] + 9) % 10); kl.add(e.code); }); addEventListener('keyup', (e) => kl.delete(e.code)); addEventListener('blur', () => kl.clear());
renderer.domElement.addEventListener('pointerdown', (e) => { mysz = [e.clientX, e.clientY]; renderer.domElement.setPointerCapture(e.pointerId); }); addEventListener('pointerup', () => { mysz = null; }); addEventListener('pointermove', (e) => { if (!mysz) return; G.ruszal = performance.now(); widok.yaw += (e.clientX - mysz[0]) * 0.0032; widok.pitch = clamp(widok.pitch + (e.clientY - mysz[1]) * 0.0032, -1.4, 1.4); mysz = [e.clientX, e.clientY]; });
// stery „Superbohatera”: w goglach gałki, spusty (lot tam, gdzie wskazuje ręka) i przyciski A/X, grip; na komputerze klawisze
const WE = { przod: 0, bok: 0, gora: 0, obrot: 0, gaz: 0, gazP: 0, hamulec: 0, kier: null, turbo: 0, auto: false, widok: false, xr: false }, _kier = V(), _we = {};
function wejscie() {
  const m = (x) => (Math.abs(x) < 0.14 ? 0 : (x - Math.sign(x) * 0.14) / 0.86), raz = (k, v) => { const r = v && !_we[k]; _we[k] = v; return r; }; WE.przod = WE.bok = WE.gora = WE.obrot = WE.gaz = WE.gazP = WE.hamulec = WE.turbo = 0; WE.kier = null; let au = false, wi = false; WE.xr = renderer.xr.isPresenting;
  if (WE.xr) { let naj = 0, ile = 0; for (const o of pady) { const gp = o.zr?.gamepad; if (!gp) continue; const ax = m(gp.axes[2] || 0), ay = m(gp.axes[3] || 0), sp = gp.buttons[0]?.value || 0; if (o.zr.handedness === 'left') { WE.obrot += ax; WE.gora -= ay; WE.hamulec = sp; } else { WE.bok += ax; WE.przod -= ay; WE.gazP = sp; } if (sp > 0.5) ile++; if (sp > naj) { naj = sp; WE.kier = _kier.set(0, 0, -1).transformDirection(o.c.matrixWorld); } au ||= !!gp.buttons[4]?.pressed; wi ||= !!gp.buttons[1]?.pressed || !!gp.buttons[3]?.pressed; } WE.gaz = naj; WE.turbo = ile > 1 ? 1 : 0; }
  else { const k = (a, b) => (kl.has(a) ? 1 : 0) - (kl.has(b) ? 1 : 0); WE.przod = clamp(k('KeyW', 'KeyS') + k('ArrowUp', 'ArrowDown'), -1, 1); WE.obrot = clamp(k('KeyD', 'KeyA') + k('ArrowRight', 'ArrowLeft'), -1, 1); WE.bok = k('KeyE', 'KeyQ'); WE.gora = k('Space', 'KeyC'); WE.turbo = kl.has('ShiftLeft') || kl.has('ShiftRight') ? 1 : 0; au = kl.has('KeyF'); wi = kl.has('KeyV'); }
  WE.auto = raz('a', au); WE.widok = raz('w', wi); return WE;
}
function biurko(dt) {
  if (G.faza === 'gra' && !mysz && performance.now() - (G.ruszal || -9e9) > 5000) { const u = sc.uwaga(); if (u) { u.applyMatrix4(pochyl); const dx = u.x - glU.x, dz = u.z - glU.z, y = Math.atan2(-dx, -dz), p = clamp(Math.atan2(u.y - glU.y, Math.hypot(dx, dz)), -1.35, 1.35), k = Math.min(1, dt * (sc.fz === 3 && sc.nazwa === 'ciemnosc' ? 9 : 1.5)); if (Math.hypot(dx, dz) > 0.25) widok.yaw += Math.atan2(Math.sin(y - widok.yaw), Math.cos(y - widok.yaw)) * k; widok.pitch += (p * 0.85 - widok.pitch) * k; } }
  const f = (kl.has('KeyW') || kl.has('ArrowUp') ? 1 : 0) - (kl.has('KeyS') || kl.has('ArrowDown') ? 1 : 0), b = (kl.has('KeyD') || kl.has('ArrowRight') ? 1 : 0) - (kl.has('KeyA') || kl.has('ArrowLeft') ? 1 : 0), s = Math.sin(widok.yaw), c = Math.cos(widok.yaw), v = sc.kat || BOH ? 0 : 1.5 * dt; glU.x = clamp(glU.x + (-s * f + c * b) * v, pokoj.x0 + 0.25, pokoj.x1 - 0.4); glU.z = clamp(glU.z + (-c * f - s * b) * v, pokoj.z0 + 0.4, pokoj.z1 - 0.35);
  glowa.copy(glU).applyMatrix4(odchyl); kamera.position.copy(glowa); kamera.rotation.set(widok.pitch, widok.yaw, 0, 'YXZ'); if (G.krzywo) kamera.quaternion.premultiply(_qq.setFromRotationMatrix(odchyl));
}
$('start').onclick = () => start(); $('ar').onclick = () => wejdz(true); $('vr').onclick = () => wejdz(false); $('stop').onclick = przerwij; SCENY.slice(0, -1).forEach(([, n], i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${n}`; b.onclick = () => start(i); $('sceny').append(b); });

// Płynność ponad wszystko: gdy gogle nie wyrabiają, rzadziej odświeżamy cienie i dajemy mniej płomieni, na końcu obniżamy ostrość przy następnym wejściu.
const JAK = { p: 0, sr: 0, t: 0 }; let skalaObrazu = 0.95; try { skalaObrazu = +localStorage.getItem('room-anim-obraz-strach') || 0.95; } catch { /* prywatne okno */ } renderer.xr.setFramebufferScaleFactor(skalaObrazu);
function jakosc(ms) { if (!renderer.xr.isPresenting || G.faza !== 'gra' || ms > 120) return; JAK.t += ms / 1000; JAK.sr += (ms - JAK.sr) * 0.03; const cel = 1000 / (renderer.xr.getSession()?.frameRate || 72); if (JAK.t < 1.5 || JAK.sr <= cel * 1.12) return; JAK.t = 0; if (JAK.p < 3) { JAK.p++; sc.lekko = [1, 0.75, 0.55, 0.4][JAK.p]; if (BOH && sc.mi) sc.mi.jak = [0.6, 0.35, 0.2, 0.1][JAK.p]; } else if (skalaObrazu > 0.72) { skalaObrazu = Math.max(0.7, skalaObrazu - 0.08); JAK.t = -20; try { localStorage.setItem('room-anim-obraz-strach', skalaObrazu.toFixed(2)); } catch { /* bez zapisu */ } } }
let ost = 0, nr = 0; const roz = new THREE.Vector2(), przod = V(), gora = V();
function klatka(czas, fr) {
  jakosc(czas - ost); const dt = Math.min(0.05, Math.max(0.001, (czas - ost) / 1000)); ost = czas; if (!G.gotowe) return; nr++; renderer.info.reset();
  if (renderer.xr.isPresenting) { ust.krok(fr, dt, G.faza === 'menu'); const k = renderer.xr.getCamera(); glowa.setFromMatrixPosition(k.matrixWorld); kamera.quaternion.setFromRotationMatrix(k.matrixWorld); if (++G.klatki === 20 || (G.faza === 'menu' && !panel.mesh.visible && G.klatki > 20)) pokazPanel(); if (ust.poza !== G.pozaP) { G.pozaP = ust.poza; if (panel.mesh.visible && !G.reczne && G.faza === 'menu') { panel.mesh.visible = false; G.klatki = 17; } } else if (panel.mesh.visible && G.faza === 'menu' && zgubiona(panel.mesh, glowa, kamera.quaternion, dt, G.zgub ??= {})) pokazPanel(); rece(dt); if (panel.mesh.visible) menu(); const c0 = k.cameras?.[0]; if (c0) sc.skala = c0.viewport.w * c0.projectionMatrix.elements[5] / 2; } else { biurko(dt); sc.skala = renderer.getDrawingBufferSize(roz).y * kamera.projectionMatrix.elements[5] / 2; }
  przod.set(0, 0, -1).applyQuaternion(kamera.quaternion); if (BOH) sc.wej = wejscie(); sc.krok(dt, glowa, null, przod); przechyl(); if (BOH && sc.patrzProsto !== G.pp) { G.pp = sc.patrzProsto; widok.yaw = -Math.PI / 2; widok.pitch = sc.patrzPoch ?? -0.08; } const ciem = G.faza === 'gra' ? sc.mrok : 0; mrok.visible = ciem > 0.003; mrok.material.uniforms.m.value = ciem;
  // w menu przez model widać prawdziwy pokój, żeby sprawdzić dopasowanie; po starcie wraca zwykły widok, a model wchodzi w chwili, gdy zgaśnie światło
  const gra = G.faza === 'gra'; if (!G.ar) SW.uKryj.value = 1; else if (gra) { G.zM = Math.max(0, (G.zM ?? 0) - dt * 1.4); SW.uKryj.value = Math.max(sc.kryje, G.zM * 0.35); } else { const c = 0.35; SW.uKryj.value += (c - SW.uKryj.value) * Math.min(1, dt * 5); G.zM = 1; }
  const pel = G.xr && (!G.ar || SW.uKryj.value >= 0.999); czarne.visible = pel; if (pel !== G.pelne) { G.pelne = pel; renderer.setClearColor(0, pel ? 1 : 0); } straz.krok(G.ar && ust.naSkan && gra && !G.krzywo && SW.uKryj.value > 0.6 ? 0.75 : 0, glowa, pady.map((o) => (o.zr ? o.poz : null)));
  if (JAK.p < 2 || nr % 2 === 0) sc.przed(renderer); gora.set(0, 1, 0).applyQuaternion(kamera.quaternion); dzw.krok(dt, glowa, przod, gora);
  // miasto pod pokojem ma własny zakres głębi: najpierw ono, potem pokój
  const mi = sc.mi?.widac ? sc.mi : null; if (mi) { mi.krok(dt, glowa, przod); czarne.visible = false; renderer.autoClear = false; renderer.clear(); mi.rysuj(kamera); } renderer.render(scene, kamera); renderer.autoClear = true;
}
Object.assign(window, { GRA: { G, tik: (dt) => { przechyl(); biurko(dt); }, mrok, get sc() { return sc; }, get ust() { return ust; }, get pokoj() { return pokoj; }, THREE, V, renderer, scene, kamera, glowa, widok, klatka, start, akcja, panel, SW, U, dzw, SCENY, get straz() { return straz; }, WE } });
wczytaj().then(() => { if (!par.has('test')) renderer.setAnimationLoop(klatka); window.gotowe = 1; poWczytaniu(wejdz); }).catch((e) => { console.error(e); info(J('Nie udało się wczytać: ', 'Could not load: ') + e.message); });
