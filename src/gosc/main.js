import * as THREE from 'three';
import { sesja, poWczytaniu, tlo, rzedy, ruchMenu, kartaMenu, zgubiona } from '../przejscia.js';
import { V, clamp } from '../matma.js';
import { Pokoj, SW } from '../pokoj.js';
import { Ustawienie } from '../skan.js';
import { Panel } from '../panel.js';
import { modelTrybu } from '../skaner/magazyn.js';
import { widz, tvBiura } from '../widz.js';
import { J } from '../jezyk.js';
import { CienLampy, U } from '../magia/swiatlo.js';
import { GOSCIE } from '../rozmowa/osoby.js';
import { audio } from '../rozmowa/dzwiek.js';
import { ustawienia } from '../rozmowa/klucz.js';
import { Miejsca } from './miejsca.js';
import { Drzwi, POKOJ_G } from './drzwi.js';
import { Gosc } from './gosc.js';

// Tryb „Gość”: w prawdziwym pokoju model jest niewidoczny, ale dalej zasłania to, co za meblami, i łapie cienie, więc człowiek naprawdę „jest” w tym pokoju.
const $ = (id) => document.getElementById(id), par = new URLSearchParams(location.search), info = (t) => { $('stan').textContent = t; };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: par.has('test') }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); $('app').append(renderer.domElement);
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.05, 60); scene.add(kamera, new THREE.HemisphereLight(0xfff0dc, 0x9a8f80, 2.4));
const OPC = { kto: 'los', drzwi: -1, widac: 0, choinka: 1, swiatlo: 'auto' }, KL = 'room-anim-gosc'; try { Object.assign(OPC, JSON.parse(localStorage.getItem(KL)) || {}); } catch { /* prywatne okno */ } const zapamietaj = () => { try { localStorage.setItem(KL, JSON.stringify(OPC)); } catch { /* bez zapisu */ } };
const G = { gotowe: false, xr: false, ar: false, faza: 'menu', reczne: false, strona: 0, menuT: 0 }, panel = new Panel(J('Gość', 'Visitor')), czarne = tlo(scene); scene.add(panel.mesh); let pokoj, ust, cien, ms, dz, gosc, lampa;
const glowa = V(1.2, 1.25, 0.25), widok = { yaw: 0, pitch: -0.08 };
// znacznik miejsca, do którego można wysłać gościa
const znak = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false })); znak.renderOrder = 60; znak.visible = false; scene.add(znak);

const KTO = Object.keys(GOSCIE), nazwaG = (n) => (n === 'los' ? J('Niespodzianka', 'Surprise') : GOSCIE[n][0]);
let nast = null; const losowy = () => { const L = KTO.filter((n) => n !== G.ostatni); return L[Math.floor(Math.random() * L.length)]; };
async function szykujGoscia() { const n = OPC.kto === 'los' ? (nast && OPC.kto === nast.z ? nast.n : losowy()) : OPC.kto; nast = { n, z: OPC.kto, p: gosc.przygotuj(n) }; try { await nast.p; } catch (e) { console.warn(e); nast = null; } }

async function wczytaj() {
  info(J('Wczytuję pokój…', 'Loading the room…')); const m = par.has('salon') ? null : await modelTrybu(), url = m ? URL.createObjectURL(m.blob) : './assets/salon_na_skan.glb'; G.model = m?.nazwa || null; pokoj = new Pokoj(scene, { dodatki: POKOJ_G, ...tvBiura(m?.id) }); await pokoj.wczytaj(url); pokoj.zapiszPozy(true);
  const { x0, x1, z0, z1, H } = pokoj, l = pokoj.ciala.find((k) => k.nazwa === 'Lampa'); lampa = l ? V(l.p0.x, l.p0.y - 0.12, l.p0.z) : V((x0 + x1) / 2, H - 0.3, (z0 + z1) / 2); cien = new CienLampy(); cien.ustaw(lampa); cien.byl = 1; cien.krok(renderer); ms = new Miejsca(pokoj); dz = new Drzwi(scene, renderer, pokoj, cien);
  const wi = widz(m?.id, pokoj); ust = new Ustawienie(renderer, pokoj.dane, wi.miejsce, wi.opcje); glowa.set(ust.miejsce[0], 1.22, ust.miejsce[1]); G.start0 = glowa.clone();
  gosc = new Gosc({ scene, miejsca: ms, drzwi: dz, cien, koniec: wizytaKoniec, zmiana: () => { panel.last = ''; } }); choinka(); swiatlo();
  // które drzwi da się przejść; domyślnie te z najluźniejszym dojściem
  G.drzwi = dz.L.map((d, i) => ({ i, luz: przejscie(d) })).filter((d) => d.luz > 0.12); if (!G.drzwi.some((d) => d.i === OPC.drzwi)) OPC.drzwi = G.drzwi.slice().sort((a, b) => b.luz - a.luz)[0]?.i ?? 0; if (dz.L.length) dz.wybierz(OPC.drzwi); { const [cx, cz] = wi.patrz || [dz.d.p.x, dz.d.p.z]; widok.yaw = Math.atan2(-(cx - glowa.x), -(cz - glowa.z)); }
  info(J('Wczytuję gościa…', 'Loading the visitor…')); await szykujGoscia();
  // rozgrzewka: wszystko rysuje się raz teraz, żeby nic nie przycięło w trakcie
  info(J('Przygotowuję obraz…', 'Preparing the picture…')); await new Promise((r) => setTimeout(r, 30)); kamera.position.copy(glowa); gosc.start(nast.n, glowa); gosc.o.widac = true; gosc.c.poz.copy(dz.pkt(0.8)); gosc.c.krok(0.02, 0); gosc.tl.zapisz(); dz.ustaw(0.5); cien.stale = true; cien.krok(renderer); renderer.compile(scene, kamera); renderer.render(scene, kamera); gosc.odejdz(); dz.ustaw(0); cien.krok(renderer);
  G.gotowe = true; info(G.model ? J('Model pokoju: ', 'Room model: ') + G.model : ''); $('start').disabled = false; document.body.classList.add('gotowe'); $('kto').replaceChildren(...['los', ...KTO].map((n) => new Option(nazwaG(n), n))); $('kto').value = OPC.kto; $('kto').onchange = (e) => { OPC.kto = e.target.value; zapamietaj(); szykujGoscia(); }; opisDrzwi(); sprawdzXR();
}
function przejscie(d) { const D = ms.plan.mapa(0.06, 1.5), q = d.p.clone().addScaledVector(d.n, 0.3), L = []; for (const s of [0.3, 0.45, 0.6]) { const p = d.p.clone().addScaledVector(d.n, s); L.push(D[ms.plan.k(p.x, p.z)]); } const luz = Math.min(...L); if (luz < 0.12) return 0; const G0 = ms.drogi(q, null, Math.min(0.2, luz * 0.95)); return ms.siedzenia(G0, glowa).length ? luz + 1 : ms.dojscie(G0, glowa, 1.2) ? luz : 0; }
function nazwaDrzwi() { const j = G.drzwi.findIndex((d) => d.i === dz.nr); return `${J('Drzwi', 'Door')}: ${j + 1} ${J('z', 'of')} ${G.drzwi.length}`; }
function opisDrzwi() { const b = $('drzwi'); b.hidden = G.drzwi.length < 2; b.disabled = false; b.textContent = nazwaDrzwi(); }
function inneDrzwi() { if (!G.drzwi.length || G.faza === 'gra') return; const j = G.drzwi.findIndex((d) => d.i === dz.nr); OPC.drzwi = G.drzwi[(j + 1) % G.drzwi.length].i; zapamietaj(); dz.wybierz(OPC.drzwi); opisDrzwi(); dz.cel = 1; clearTimeout(G.zam); G.zam = setTimeout(() => { if (G.faza === 'menu') dz.cel = 0; }, 1300); if (!G.xr) widok.cel = dz.d.p; }      // wybrane drzwi na chwilę się otwierają
const maChoinke = () => pokoj?.ciala.some((k) => k.nazwa === 'Choinka');
function choinka() { if (!maChoinke()) return; for (const k of pokoj.ciala) if (k.nazwa === 'Choinka') { k.ukryte = !OPC.choinka; pokoj.wpisz(k); } ms.bez(OPC.choinka ? null : 'Choinka'); }
// w prawdziwym pokoju w dzień światło pada od okna, wieczorem z lampy; w VR model ma lampę wypieczoną w teksturach
function swiatlo() { const h = new Date().getHours(), dzien = G.ar && (OPC.swiatlo === 'dzien' || OPC.swiatlo === 'auto' && h >= 8 && h < 16), o = pokoj.dane.elementy.find((e) => e.typ === 'window'); G.dzien = dzien; if (dzien && o) { const c = V((pokoj.x0 + pokoj.x1) / 2, 0, (pokoj.z0 + pokoj.z1) / 2), p = V(o.x, Math.min(pokoj.H - 0.25, (o.y || 1.5) + 0.35), o.z); p.addScaledVector(c.sub(p).setY(0).normalize(), 0.25); cien.ustaw(p); U.uLampK.value.setRGB(0.92, 0.98, 1.05); U.uLampS.value = 1.25; U.uAmb.value.setRGB(0.62, 0.65, 0.68); } else { cien.ustaw(lampa); U.uLampK.value.setRGB(1.0, 0.86, 0.68); U.uLampS.value = 1; U.uAmb.value.setRGB(0.50, 0.45, 0.40); } }

// ---------- start i koniec ----------
async function start() {
  if (!G.gotowe || G.faza === 'gra' || G.rusza) return; audio(); if (G.reczne) { G.reczne = false; ust.zapisz(); } G.rusza = true; if (!nast || nast.z !== OPC.kto) await szykujGoscia(); else await nast.p; G.rusza = false; if (!nast || G.faza === 'gra') return; G.ostatni = nast.n; dz.cel = 0; if (dz.otw > 0) dz.ustaw(0); swiatlo(); if (!gosc.start(nast.n, glowa)) return; G.faza = 'gra'; G.strona = 0; G.menu = false; panel.mesh.visible = false; document.body.classList.add('gra'); widok.cel = null; nast = null;
}
function przerwij() { gosc.odejdz(); wizytaKoniec(); }
function wizytaKoniec() { G.faza = 'menu'; G.strona = 0; document.body.classList.remove('gra'); $('start').textContent = J('Zaproś jeszcze raz', 'Invite again'); if (OPC.kto === 'los') nast = null; szykujGoscia(); if (G.xr) pokazPanel(); }
function pokazPanel(bok = 0) { if (!G.xr) return; const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize().applyAxisAngle(V(0, 1, 0), bok); panel.mesh.position.copy(glowa).addScaledVector(f, 0.92).add(V(0, -0.14, 0)); panel.mesh.lookAt(glowa.x, glowa.y - 0.05, glowa.z); panel.mesh.visible = true; }
function menuWizyty() { G.menu = !G.menu; G.strona = 0; if (G.menu) pokazPanel(-0.62); else panel.mesh.visible = false; }
const wrocB = () => [{ t: J('◀  Wróć', '◀  Back'), act: 'wroc', kol: '#24506a' }];
function menu() {
  if (typeof G.strona === 'string') { panel.rysuj(kartaMenu(G.strona, 'gosc')); return; }
  if (G.strona === 3) { panel.rysuj({ linie: [[J('Kto ma przyjść?', 'Who should come?')]], przyciski: [...rzedy(['los', ...KTO].map((n) => ({ act: 'kto:' + n, t: nazwaG(n), kol: OPC.kto === n ? '#8a6414' : 0 })), 3), wrocB()] }); return; }
  if (G.strona === 4) { const o = J(...{ auto: ['wg godziny', 'by time of day'], dzien: ['dzień', 'day'], wieczor: ['wieczór', 'evening'] }[OPC.swiatlo]); panel.rysuj({ linie: [[J('Obraz w Twoim pokoju', 'Picture in your room')]], przyciski: [[{ t: J('Model pokoju: ', 'Room model: ') + (OPC.widac ? J('lekko widoczny', 'faint') : J('niewidoczny', 'invisible')), act: 'widac' }], [{ t: J('Światło na gościu: ', 'Light on the visitor: ') + o, act: 'swiatlo' }], ...(maChoinke() ? [[{ t: J('Choinka: ', 'Christmas tree: ') + (OPC.choinka ? J('stoi w pokoju', 'is in the room') : J('już jej nie ma', 'is gone')), act: 'choinka' }]] : []), [{ t: J('Obróć o 180°', 'Turn 180°'), act: 'obroc' }, { t: J('Usuń poprawkę', 'Clear adjustment'), act: 'zero' }], [{ t: J('Zeskanuj pokój', 'Scan the room'), act: 'skan' }, ...wrocB()]] }); return; }
  if (G.faza === 'gra') {
    const L = [[gosc.o ? `${gosc.o.imie}: ${gosc.ro.trwa ? gosc.ro.opisStanu() : J('zaraz wejdzie', 'about to come in')}` : '']], P = gosc.ro.trwa ? rzedy(gosc.szybkie().map(([t, a]) => ({ t, act: 'g:' + a, kol: a === 'wyjdz' ? '#3c2a26' : a === 'wroc' ? '#24506a' : 0 })), gosc.lista ? 3 : 2) : []; if (!gosc.lista) { L.push([J('Możesz też wskazać podłogę albo siedzisko i nacisnąć spust.', 'You can also point at the floor or a seat and pull the trigger.'), '#f2c566']); P.push([...(gosc.ro.gem ? [{ t: gosc.ro.wycisz || gosc.ro.bezMik ? J('Włącz mikrofon', 'Turn on microphone') : J('Wyłącz mikrofon', 'Mute microphone'), act: 'mik' }] : []), ...(G.ar ? [{ t: OPC.widac ? J('Ukryj model', 'Hide the model') : J('Pokaż model', 'Show the model'), act: 'widac' }] : []), { t: J('Zakończ od razu', 'End now'), act: 'przerwij', kol: '#3c2a26' }]); P.push([{ t: J('Zamknij menu', 'Close menu'), act: 'zamknij', kol: '#24506a' }]); } panel.rysuj({ linie: L, przyciski: P }); return;
  }
  const L = []; if (!ust.ar) L.push([J('VR: usiądź wygodnie i zaproś gościa.', 'VR: take a seat and invite the visitor.')]); else if (ust.naSkan) { L.push([J('Model leży na skanie. Sprawdź, czy ściany i meble się pokrywają.', 'The model is on the scan. Check walls and furniture line up.'), '#a6e08a']); if (!ust.pewne) L.push([J('Jeśli stoi tyłem do przodu, obróć go w „Obraz”.', 'If it is back to front, turn it under “Picture”.'), '#ffcf8a']); } else L.push([ust.t < 3 ? J('Szukam skanu tego pokoju…', 'Looking for the scan of this room…') : J('Nie widzę skanu tego pokoju – model stoi swobodnie.', 'No scan of this room found; the model stands freely.'), '#ffcf8a']);
  L.push([G.reczne ? J('Prawa gałka: przesuń · lewa gałka: obróć', 'Right stick: move · left stick: rotate') : ustawienia().klucz ? J('Rozmowa głosem przez Gemini jest włączona.', 'Voice conversation through Gemini is on.') : J('Bez klucza Gemini gość zna tylko przyciski.', 'Without a Gemini key the visitor only knows the buttons.'), '#f2c566']);
  const P = [[{ t: J('▶  ZAPROŚ', '▶  INVITE'), act: 'start', duzy: 1, kol: '#7a3a14' }], [{ t: J('Gość: ', 'Visitor: ') + nazwaG(OPC.kto), act: 'ktos' }, ...(G.drzwi.length > 1 ? [{ t: nazwaDrzwi(), act: 'drzwi' }] : [])]]; if (ust.ar) P.push([{ t: G.reczne ? J('Gotowe, zapisz', 'Done, save') : J('Dopasuj ręcznie', 'Adjust by hand'), act: 'reczne', kol: G.reczne ? '#8a6414' : 0 }, { t: J('Obraz', 'Picture'), act: 'obraz' }]); P.push([...(G.przel ? [{ t: G.ar ? J('Przejdź do VR', 'Switch to VR') : J('Mój pokój', 'My room'), act: 'przelacz', kol: '#24506a' }] : []), { t: 'Menu', act: 'm:pokoje' }, { t: J('Wyjdź', 'Exit'), act: 'wyjdz', kol: '#3c2a26' }]); panel.rysuj({ linie: L, przyciski: P });
}
function akcja(a) {
  if (a === 'start') start(); else if (a.startsWith('g:')) { gosc.polecenie(a.slice(2)); if (!gosc.lista && a !== 'g:wroc') { G.menu = false; panel.mesh.visible = false; } } else if (a.startsWith('kto:')) { OPC.kto = a.slice(4); zapamietaj(); G.strona = 0; $('kto').value = OPC.kto; szykujGoscia(); } else if (a === 'ktos') G.strona = 3; else if (a === 'obraz') G.strona = 4; else if (a.startsWith('m:')) G.strona = ruchMenu(a, 'gosc', G.ar); else if (a === 'wroc') G.strona = 0; else if (a === 'drzwi') inneDrzwi(); else if (a === 'mik') gosc.ro.mikrofon(); else if (a === 'zamknij') menuWizyty(); else if (a === 'przerwij') przerwij();
  else if (a === 'widac') { OPC.widac = OPC.widac ? 0 : 1; zapamietaj(); } else if (a === 'choinka') { OPC.choinka = OPC.choinka ? 0 : 1; zapamietaj(); choinka(); } else if (a === 'swiatlo') { OPC.swiatlo = { auto: 'dzien', dzien: 'wieczor', wieczor: 'auto' }[OPC.swiatlo]; zapamietaj(); swiatlo(); }
  else if (a === 'przelacz') przelacz(); else if (a === 'reczne') { G.reczne = !G.reczne; if (!G.reczne) ust.zapisz(); } else if (a === 'obroc') { if (ust.naSkan || ust.wolna) { ust.obroc(); if (!ust.skan && ust.wolna) ust.popraw(0, 0, Math.PI, V(...pokoj.dane.srodek.flatMap((x, i) => (i ? [0, x] : [x])))); } } else if (a === 'zero') ust.bezPoprawek(); else if (a === 'wyjdz') renderer.xr.getSession()?.end();
  else if (a === 'skan') { const s = renderer.xr.getSession(); if (s?.initiateRoomCapture) s.initiateRoomCapture().catch?.(() => {}); }
}

// ---------- wskazywanie miejsca ----------
// promień idzie po mapie wysokości pokoju: podłoga = „podejdź tu”, siedzisko = „usiądź tu”
function trafienie(o, k) { if (!gosc.jest || !gosc.wPokoju) return null; const p = V(); for (let t = 0.3; t < 6; t += 0.03) { p.copy(o).addScaledVector(k, t); if (p.x < pokoj.x0 || p.x > pokoj.x1 || p.z < pokoj.z0 || p.z > pokoj.z1) return null; const h = ms.w(p.x, p.z); if (p.y <= Math.max(h, 0.002)) return h < 0.05 ? { p: p.setY(0.01), rodz: 'podloga' } : h > 0.33 && h < 0.62 ? { p: p.setY(h + 0.01), rodz: 'siedzisko' } : null; } return null; }
function wyslij(t) { if (!t) return false; if (t.rodz === 'podloga') { gosc.idzTam(V(t.p.x, 0, t.p.z)); return true; } const s = gosc.miejsceObok(t.p); if (!s) return false; gosc.usiadzTam(s); return true; }
function pokazZnak(t) { znak.visible = !!t; if (t) { znak.position.copy(t.p); znak.material.color.set(t.rodz === 'podloga' ? 0xffd27a : 0x8fe0a0); } }

// ---------- gogle ----------
const kreska = () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2c566, transparent: true, opacity: 0.8, depthTest: false })); l.renderOrder = 101; l.visible = false; return l; };
const pady = [0, 1].map((i) => { const c = renderer.xr.getController(i), promien = kreska(); c.add(promien); scene.add(c); const o = { c, promien, zr: null, prz: [], poz: V(), kier: V(), trzyma: 0 }; c.addEventListener('connected', (e) => { o.zr = e.data; }); c.addEventListener('disconnected', () => { o.zr = null; }); c.addEventListener('selectstart', () => { o.trzyma = performance.now(); }); c.addEventListener('select', () => { audio(); if (panel.mesh.visible) { if (panel.hover >= 0 && o.trafia) akcja(panel.p[panel.hover].act); } else if (o.zr?.hand && performance.now() - o.trzyma > 650) menuWizyty(); else if (G.faza === 'gra') wyslij(o.cel); }); return o; });
const ray = new THREE.Raycaster();
function rece(dt) {
  let hov = -1, zn = null; for (const o of pady) {
    o.trafia = false; o.promien.visible = false; o.cel = null; if (!o.zr) continue; o.poz.setFromMatrixPosition(o.c.matrixWorld); o.kier.set(0, 0, -1).transformDirection(o.c.matrixWorld);
    if (panel.mesh.visible) { o.promien.visible = true; ray.ray.origin.copy(o.poz); ray.ray.direction.copy(o.kier); const h = ray.intersectObject(panel.mesh, false)[0]; o.promien.scale.z = h ? h.distance : 1.5; if (h) { const n = panel.traf(h.uv); if (n >= 0) { hov = n; o.trafia = true; } } } else if (G.faza === 'gra' && (o.cel = trafienie(o.poz, o.kier))) { zn = o.cel; o.promien.visible = true; o.promien.scale.z = o.poz.distanceTo(o.cel.p); }
    const gp = o.zr.gamepad; if (!gp) continue; const p = gp.buttons.map((b) => b.pressed); if (G.faza === 'gra') { if (p[5] && !o.prz[5]) menuWizyty(); if (p[4] && !o.prz[4] && gosc.ro.gem) gosc.ro.mikrofon(); } o.prz = p;
    if (G.reczne && G.faza === 'menu') { const os = [2, 3].map((i) => { const v = gp.axes[i] || 0; return Math.abs(v) > 0.2 ? v : 0; }); if (o.zr.handedness === 'left') { if (os[0]) ust.popraw(0, 0, -os[0] * 0.15 * dt, glowa); } else if (os[0] || os[1]) { const f = V(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize(), v = 0.22 * dt; ust.popraw((-f.z * os[0] - f.x * os[1]) * v, (f.x * os[0] - f.z * os[1]) * v, 0, glowa); } }
  } panel.hover = hov; pokazZnak(zn);
}
async function przelacz() { G.ar = !G.ar; G.reczne = false; panel.mesh.visible = false; await ust.start(G.sesja, G.ar); G.klatki = 0; swiatlo(); }
async function wejdz(ar, gotowa) {
  if (!G.gotowe || G.xr) return;
  try {
    audio(); const [s, przel] = await sesja(ar, gotowa); G.xr = true; G.sesja = s; G.przel = przel; G.ar = ar = ar && przel; if (gosc.jest) gosc.odejdz(); G.faza = 'menu'; G.strona = 0; G.menu = false; await ust.start(s, ar); await renderer.xr.setSession(s); if (s.supportedFrameRates?.includes?.(72)) s.updateTargetFrameRate(72).catch(() => {}); document.body.classList.remove('gra'); document.body.classList.add('xr'); G.klatki = 0; swiatlo();
    s.addEventListener('end', () => { G.xr = G.ar = false; ust.koniec(); G.reczne = false; panel.mesh.visible = znak.visible = false; for (const o of pady) o.promien.visible = false; document.body.classList.remove('xr', 'gra'); gosc.odejdz(); G.faza = 'menu'; SW.uKryj.value = 1; ustawOkno(); glowa.copy(G.start0); swiatlo(); if (!nast) szykujGoscia(); });
  } catch (e) { console.error(e); info(J('Nie udało się wejść w tryb gogli: ', 'Could not enter headset mode: ') + e.message); }
}
async function sprawdzXR() { const x = navigator.xr, ma = async (t) => { try { return !!(await x?.isSessionSupported(t)); } catch { return false; } }; const [ar, vr] = await Promise.all([ma('immersive-ar'), ma('immersive-vr')]); $('ar').disabled = !ar; $('vr').disabled = !vr; if (!ar && !vr) info(isSecureContext ? J('Ta przeglądarka nie obsługuje gogli. Otwórz stronę w przeglądarce na Quest albo obejrzyj podgląd.', 'This browser does not support headsets. Open the page in the Quest browser or watch the preview.') : J('Gogle działają tylko na stronie z https://', 'Headsets only work on an https:// page')); }

// ---------- komputer ----------
const kl = new Set(); let mysz = null; const ustawOkno = () => { if (renderer.xr.isPresenting) return; kamera.aspect = innerWidth / innerHeight; kamera.fov = innerWidth < innerHeight ? 78 : 66; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }, pole = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.closest?.('dialog');
addEventListener('resize', ustawOkno); ustawOkno(); addEventListener('keydown', (e) => { if (pole(e)) return; if (e.code === 'Escape' && G.faza === 'gra') przerwij(); else if (e.code === 'Enter' && G.faza === 'gra' && gosc.ro.trwa) { e.preventDefault(); document.querySelector('#rozm input')?.focus(); } kl.add(e.code); }); addEventListener('keyup', (e) => kl.delete(e.code)); addEventListener('blur', () => kl.clear());
const promienMyszy = (e) => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), kamera); return trafienie(ray.ray.origin, ray.ray.direction); };
renderer.domElement.addEventListener('pointerdown', (e) => { document.activeElement?.blur?.(); mysz = { x: e.clientX, y: e.clientY, d: 0 }; renderer.domElement.setPointerCapture(e.pointerId); }); renderer.domElement.addEventListener('pointerup', (e) => { if (mysz && mysz.d < 6 && G.faza === 'gra') wyslij(promienMyszy(e)); }); addEventListener('pointerup', () => { mysz = null; }); renderer.domElement.addEventListener('pointerleave', () => { znak.visible = false; });
addEventListener('pointermove', (e) => { if (!mysz) { if (e.pointerType === 'mouse' && G.gotowe && !G.xr && e.target === renderer.domElement) pokazZnak(G.faza === 'gra' ? promienMyszy(e) : null); return; } const dx = e.clientX - mysz.x, dy = e.clientY - mysz.y; mysz.d += Math.abs(dx) + Math.abs(dy); if (mysz.d < 6) return; G.ruszal = performance.now(); widok.cel = null; widok.yaw += dx * 0.0032; widok.pitch = clamp(widok.pitch + dy * 0.0032, -1.4, 1.4); mysz.x = e.clientX; mysz.y = e.clientY; });
function biurko(dt) {
  if (!mysz && performance.now() - (G.ruszal || -9e9) > 5000) { const u = G.faza === 'gra' && gosc.jest ? (gosc.o.widac && (gosc.wPokoju || gosc.c.poz.distanceTo(dz.d.p) < 1) ? gosc.c.pkt('glowa', 0, 0, 0) : dz.pkt(0, 1.25)) : widok.cel && V().copy(widok.cel).setY(1.1); if (u) { const dx = u.x - glowa.x, dy = u.z - glowa.z, y = Math.atan2(-dx, -dy) - (document.body.classList.contains('rozmawia') && innerWidth > 820 ? 0.16 : 0), p = clamp(Math.atan2(u.y - 0.12 - glowa.y, Math.hypot(dx, dy)), -0.9, 0.9), k = Math.min(1, dt * 2); widok.yaw += Math.atan2(Math.sin(y - widok.yaw), Math.cos(y - widok.yaw)) * k; widok.pitch += (p * 0.85 - widok.pitch) * k; } }
  const f = (kl.has('KeyW') || kl.has('ArrowUp') ? 1 : 0) - (kl.has('KeyS') || kl.has('ArrowDown') ? 1 : 0), b = (kl.has('KeyD') || kl.has('ArrowRight') ? 1 : 0) - (kl.has('KeyA') || kl.has('ArrowLeft') ? 1 : 0), s = Math.sin(widok.yaw), c = Math.cos(widok.yaw), v = 1.5 * dt; glowa.x = clamp(glowa.x + (-s * f + c * b) * v, pokoj.x0 + 0.25, pokoj.x1 - 0.4); glowa.z = clamp(glowa.z + (-c * f - s * b) * v, pokoj.z0 + 0.4, pokoj.z1 - 0.35); if (f || b) G.ruszal = Math.max(G.ruszal || 0, performance.now() - 3500); kamera.position.copy(glowa); kamera.rotation.set(widok.pitch, widok.yaw, 0, 'YXZ'); kamera.updateMatrixWorld();
}
$('start').onclick = start; $('ar').onclick = () => wejdz(true); $('vr').onclick = () => wejdz(false); $('stop').onclick = przerwij; $('drzwi').onclick = inneDrzwi;

// gdy gogle nie wyrabiają, przy następnym wejściu obraz ma trochę mniej punktów
let skalaObrazu = 1; try { skalaObrazu = +localStorage.getItem('room-anim-obraz-gosc') || 1; } catch { /* prywatne okno */ } renderer.xr.setFramebufferScaleFactor(skalaObrazu); const JAK = { sr: 0, t: 0 };
function jakosc(ms1) { if (!renderer.xr.isPresenting || G.faza !== 'gra' || ms1 > 120) return; JAK.t += ms1 / 1000; JAK.sr += (ms1 - JAK.sr) * 0.03; if (JAK.t < 6 || JAK.sr <= 1000 / (renderer.xr.getSession()?.frameRate || 72) * 1.12) return; JAK.t = -20; if (skalaObrazu > 0.75) { skalaObrazu = Math.max(0.75, skalaObrazu - 0.08); try { localStorage.setItem('room-anim-obraz-gosc', skalaObrazu.toFixed(2)); } catch { /* bez zapisu */ } } }
let ost = 0;
function klatka(czas, fr) {
  jakosc(czas - ost); const dt = Math.min(0.05, Math.max(0.001, (czas - ost) / 1000)); ost = czas; if (!G.gotowe) return; U.uCzas.value += dt;
  if (renderer.xr.isPresenting) { ust.krok(fr, dt, G.faza === 'menu'); const k = renderer.xr.getCamera(); glowa.setFromMatrixPosition(k.matrixWorld); kamera.matrixWorld.copy(k.matrixWorld); kamera.quaternion.setFromRotationMatrix(k.matrixWorld); if (++G.klatki === 20 || (G.faza === 'menu' && !panel.mesh.visible && G.klatki > 20)) pokazPanel(); if (ust.poza !== G.pozaP) { G.pozaP = ust.poza; if (panel.mesh.visible && !G.reczne && G.faza === 'menu') { panel.mesh.visible = false; G.klatki = 17; } } else if (panel.mesh.visible && G.faza === 'menu' && zgubiona(panel.mesh, glowa, kamera.quaternion, dt, G.zgub ??= {})) pokazPanel(); rece(dt); if (panel.mesh.visible) menu(); } else biurko(dt);
  gosc.krok(dt, glowa, kamera.matrixWorld, G.xr);
  // w menu model prześwituje, żeby sprawdzić dopasowanie; podczas wizyty znika, ale dalej zasłania i łapie cienie
  const cel = !G.ar ? 1 : G.faza === 'gra' ? (OPC.widac ? 0.14 : 0) : 0.35; if (!G.ar) SW.uKryj.value = 1; else { const d = cel - SW.uKryj.value; SW.uKryj.value = Math.abs(d) < 0.004 ? cel : SW.uKryj.value + d * Math.min(1, dt * 2.2); }
  const pel = G.xr && !G.ar; czarne.visible = pel; if (pel !== G.pelne) { G.pelne = pel; renderer.setClearColor(0, pel ? 1 : 0); } cien.krok(renderer); renderer.render(scene, kamera);
}
Object.assign(window, { GRA: { G, OPC, get gosc() { return gosc; }, get ust() { return ust; }, get pokoj() { return pokoj; }, get ms() { return ms; }, get dz() { return dz; }, get cien() { return cien; }, THREE, V, renderer, scene, kamera, glowa, widok, klatka, start, akcja, panel, SW, U, trafienie, wyslij, znak, przerwij, KTO } });
wczytaj().then(() => { if (!par.has('test')) renderer.setAnimationLoop(klatka); window.gotowe = 1; poWczytaniu(wejdz); }).catch((e) => { console.error(e); info(J('Nie udało się wczytać: ', 'Could not load: ') + e.message); });
