import * as THREE from 'three';
import { U, pora, Cien, wczytajMapy } from './swiatlo.js';
import { Miasto, cienProsty, matCienDrobne } from './miasto.js';
import { przekroj, rama, tabliczka, Stol, wnetrze } from './scena.js';
import { Nazwy } from './nazwy.js';
import { Tablica } from './tablica.js';

const $ = (i) => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), gl = (x) => { x = zak(x); return x * x * (3 - 2 * x); }, par = new URLSearchParams(location.search), test = par.has('test');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: test }); const PR = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(PR); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0); $('app').append(renderer.domElement);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.7);
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(38, 1, 0.012, 30), korzen = new THREE.Group(), stol = new Stol(), pokoj = wnetrze(); scene.add(pokoj, stol.g, korzen); pokoj.traverse((o) => { o.renderOrder = 2; });
// ustawienie makiety w pokoju: środek, obrót, skala (1 m miasta = s metrów pokoju)
const M0 = { x: 0, y: 0.80, z: 0, k: 0, s: 0.001 }, M = { ...M0 }, G = { gotowe: false, xr: false, ar: false, h: par.has('h') ? +par.get('h') : 9.6, doba: false, nazwy: true, wyb: null, t: 0 };
let miasto, cien, nazwy, tablica;

function ustaw() { korzen.position.set(M.x, M.y, M.z); korzen.rotation.y = M.k; korzen.scale.setScalar(M.s); korzen.updateMatrixWorld(true); U.uInv.value.copy(korzen.matrixWorld).invert(); stol.ustaw(M.x, M.y, M.z, M.k, Math.abs(M.s - 0.001) < 1e-6 && M.y > 0.25); }
const wysokosc = (H, n = H[0].length - 1, m = H.length - 1, kr = 1000 / n) => (x, z) => { const u = zak((x + 500) / kr, 0, n - 0.001), v = zak((z + 790) / kr, 0, m - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return a >= b ? H[j][i] + a * (H[j][i + 1] - H[j][i]) + b * (H[j + 1][i + 1] - H[j][i + 1]) : H[j][i] + b * (H[j + 1][i] - H[j][i]) + a * (H[j + 1][i + 1] - H[j + 1][i]); };

async function start() {
  await wczytajMapy('./assets/makieta/', renderer); miasto = await Miasto.wczytaj('./assets/makieta/'); const wys = wysokosc(miasto.plan.H); G.wys = wys; nazwy = new Nazwy(miasto.plan, wys); korzen.add(miasto.g, przekroj(miasto.plan), rama(), tabliczka(), nazwy.g);
  cien = new Cien(renderer, korzen); const p = cienProsty(); for (const m of [miasto.grunt, miasto.dom]) cien.dodaj(m, p); const c = cien.dodaj(miasto.drz.cien, miasto.drz.matCien); c.material = miasto.drz.matCien; const md = matCienDrobne(); for (const m of [miasto.auta, miasto.lat, miasto.trz, miasto.lodki]) cien.dodaj(m, md);
  tablica = new Tablica(akcja); scene.add(tablica.mesh); ustaw(); godzina(G.h); G.gotowe = true; document.body.classList.add('gotowe'); $('stan').textContent = ''; sprawdzXR(); if (par.has('bezwstepu')) wstep = 9; renderer.setAnimationLoop(klatka);
}
function godzina(h) { G.h = h; G.eksp = pora(h); renderer.toneMappingExposure = G.eksp; const s = $('godz'); if (+s.value !== h) s.value = h; const g = Math.floor(h) % 24, m = Math.floor((h % 1) * 60); $('ile').textContent = `${String(g).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
function wybierz(l) { G.wyb = l; $('opis').classList.toggle('jest', !!l); if (l) { $('on').textContent = l.n; $('ot').textContent = l.opis; } }
function akcja(a, w) {
  if (a === 'godz') { G.doba = false; godzina(w); } else if (a === 'doba') G.doba = !G.doba; else if (a === 'nazwy') G.nazwy = !G.nazwy; else if (a === 'skala') skaluj(w); else if (a === 'przodem') przodem(); else if (a === 'wyjdz') renderer.xr.getSession()?.end(); odswiez();
}
function odswiez() { $('doba').setAttribute('aria-pressed', G.doba); $('nazwy').setAttribute('aria-pressed', G.nazwy); }

// --- ekran: krążenie wokół punktu makiety
const OK = { c: V(40, 24, 40), k: 0, p: 1.5, d: 2.9 }, CEL = { c: V(60, 26, 60), k: -0.42, p: 0.62, d: 1.95 }; let wstep = 0, ruszone = false; const start0 = () => { const a = innerWidth / innerHeight; CEL.d = a < 0.8 ? 2.5 : 1.9; OK.d = a < 0.8 ? 2.62 : 2.7; CEL.k = a < 0.8 ? -0.30 : -0.42; };
function kameraEkran(dt) {
  if (wstep < 5.2) { wstep += dt; const t = gl((wstep - 0.9) / 4.0), S = { c: V(0, 20, 0), k: 0, p: 1.553, d: OK.d0 ??= OK.d }; OK.c.lerpVectors(S.c, CEL.c, t); OK.k = CEL.k * t; OK.p = S.p + (CEL.p - S.p) * t; OK.d = S.d + (CEL.d - S.d) * t; if (ruszone) wstep = 9; }      // najpierw widok z góry jak na mapie, potem zjazd
  else { const f = Math.min(1, dt * 9); if (!ruszone && !test) CEL.k -= dt * 0.035; OK.c.lerp(CEL.c, f); OK.k += (CEL.k - OK.k) * f; OK.p += (CEL.p - OK.p) * f; OK.d *= Math.pow(CEL.d / OK.d, f); }
  const c = OK.c.clone().applyMatrix4(korzen.matrixWorld), cp = Math.cos(OK.p); kamera.position.set(c.x + Math.sin(OK.k) * cp * OK.d, c.y + Math.sin(OK.p) * OK.d, c.z + Math.cos(OK.k) * cp * OK.d); const loc = kamera.position.clone().applyMatrix4(U.uInv.value); if (Math.abs(loc.x) < 500 && Math.abs(loc.z) < 790) { const min = G.wys(loc.x, loc.z) + 4; if (loc.y < min) kamera.position.y += (min - loc.y) * M.s; } kamera.up.set(0, 1, 0); kamera.lookAt(c); if (OK.p > 1.5) { kamera.rotation.set(-Math.PI / 2, 0, 0); kamera.rotateZ(OK.k); }
  kamera.near = Math.max(0.0012, OK.d * 0.02); kamera.far = 24; kamera.updateProjectionMatrix();
}
const przesun = (dx, dy) => { const s = OK.d * 2 * Math.tan(kamera.fov * Math.PI / 360) / innerHeight / M.s, C = Math.cos(OK.k), S = Math.sin(OK.k), a = -dx * s, b = -dy * s / Math.max(0.35, Math.sin(OK.p)); CEL.c.x = zak(CEL.c.x + a * C + b * S, -490, 490); CEL.c.z = zak(CEL.c.z - a * S + b * C, -780, 780); CEL.c.y = G.wys(CEL.c.x, CEL.c.z) + 6; };
const zbliz = (f) => { CEL.d = zak(CEL.d * f, 0.07, 3.4); if (CEL.d < 0.5) CEL.p = Math.min(CEL.p, 1.45); };
{ const pal = new Map(), e = renderer.domElement; let r0 = 0, sr = null, droga = 0;
  e.addEventListener('pointerdown', (ev) => { if (!G.gotowe || G.xr) return; ruszone = true; e.setPointerCapture(ev.pointerId); pal.set(ev.pointerId, [ev.clientX, ev.clientY]); droga = 0; if (pal.size === 2) { const [a, b] = [...pal.values()]; r0 = Math.hypot(a[0] - b[0], a[1] - b[1]); sr = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } });
  e.addEventListener('pointermove', (ev) => { const p = pal.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; p[0] = ev.clientX; p[1] = ev.clientY; droga += Math.abs(dx) + Math.abs(dy); if (pal.size === 1) { if (ev.shiftKey || ev.buttons & 6) przesun(dx, dy); else { CEL.k -= dx * 0.006; CEL.p = zak(CEL.p + dy * 0.005, 0.09, 1.5); } } else if (pal.size === 2) { const [a, b] = [...pal.values()], r = Math.hypot(a[0] - b[0], a[1] - b[1]), s = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (r0 > 10) zbliz(r0 / r); przesun(s[0] - sr[0], s[1] - sr[1]); r0 = r; sr = s; } });
  const koniec = (ev) => { if (!pal.delete(ev.pointerId)) return; if (ev.type === 'pointerup' && droga < 8 && pal.size === 0) { const q = V(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2, 0.5).unproject(kamera).sub(kamera.position).normalize(); wybierz(G.nazwy ? nazwy.traf(kamera.position, q, korzen, 0.03) : null); } }; e.addEventListener('pointerup', koniec); e.addEventListener('pointercancel', koniec); e.addEventListener('contextmenu', (ev) => ev.preventDefault());
  e.addEventListener('wheel', (ev) => { ev.preventDefault(); if (!G.gotowe || G.xr) return; ruszone = true; zbliz(Math.exp(ev.deltaY * 0.0012)); }, { passive: false });
  e.addEventListener('dblclick', () => { ruszone = true; if (G.wyb) { CEL.c.copy(G.wyb.p); CEL.c.y -= 12; CEL.d = 0.38; CEL.p = 0.42; } }); }
addEventListener('keydown', (e) => { if (!G.gotowe || G.xr || /INPUT/.test(e.target.tagName)) return; const k = e.code, r = 46; if (k === 'ArrowLeft' || k === 'KeyA') przesun(r, 0); else if (k === 'ArrowRight' || k === 'KeyD') przesun(-r, 0); else if (k === 'ArrowUp' || k === 'KeyW') przesun(0, r); else if (k === 'ArrowDown' || k === 'KeyS') przesun(0, -r); else if (k === 'KeyQ') CEL.k += 0.15; else if (k === 'KeyE') CEL.k -= 0.15; else if (k === 'Equal' || k === 'NumpadAdd') zbliz(0.85); else if (k === 'Minus' || k === 'NumpadSubtract') zbliz(1.18); else if (k === 'KeyN') akcja('nazwy'); else if (k === 'Escape') wybierz(null); else return; ruszone = true; e.preventDefault(); });
$('godz').addEventListener('input', (e) => akcja('godz', +e.target.value)); $('doba').onclick = () => akcja('doba'); $('nazwy').onclick = () => akcja('nazwy'); $('zamknij').onclick = () => wybierz(null); $('leć').onclick = () => { ruszone = true; CEL.c.copy(G.wyb.p); CEL.c.y -= 12; CEL.d = innerWidth < innerHeight ? 0.5 : 0.34; CEL.p = 0.42; }; $('calosc').onclick = () => { ruszone = true; start0(); CEL.c.set(20, 24, 20); CEL.p = 0.75; };

// --- gogle
const glowa = V(), przod = V(), ray = { o: V(), k: V() }, Q = new THREE.Quaternion(), E = new THREE.Euler();
const rece = [0, 1].map((i) => { const c = renderer.xr.getController(i), l = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0022, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false })); l.renderOrder = 101; l.visible = false; c.add(l); scene.add(c); const o = { c, l, zr: null, prz: [], chwyt: false, pasek: null, uv: null }; c.addEventListener('connected', (e) => { o.zr = e.data; }); c.addEventListener('disconnected', () => { o.zr = null; o.chwyt = false; o.l.visible = false; }); c.addEventListener('selectstart', () => { if (!G.xr) return; if (o.uv) { tablica.nacisnij(o.uv, o); puls(o); } else if (G.nazwy && o.cel) { wybierz(G.wyb === o.cel ? null : o.cel); puls(o); } else chwyc(o, 'spust'); }); c.addEventListener('selectend', () => { if (tablica?.trzyma === o) tablica.trzyma = null; if (o.chwyt === 'spust') pusc(o); }); c.addEventListener('squeezestart', () => chwyc(o, 'uchwyt')); c.addEventListener('squeezeend', () => pusc(o)); return o; });
const puls = (o, m = 0.35, ms = 25) => o.zr?.gamepad?.hapticActuators?.[0]?.pulse?.(m, ms)?.catch?.(() => {});
const pozaReki = (o) => { const p = V().setFromMatrixPosition(o.c.matrixWorld), f = V(0, 0, -1).applyQuaternion(o.c.getWorldQuaternion(Q)); return { p, k: Math.atan2(-f.x, -f.z) }; };
let ch = null; function chwyc(o, typ) { if (!G.xr) return; o.chwyt = typ; nowyChwyt(); puls(o, 0.5, 30); } function pusc(o) { o.chwyt = false; nowyChwyt(); }
function nowyChwyt() { const T = rece.filter((o) => o.chwyt); if (!T.length) { ch = null; return; } const P = T.map(pozaReki), loc = (p) => p.clone().applyMatrix4(korzen.matrixWorld.clone().invert()); ch = { T, m: { ...M }, P, loc: T.length === 2 ? loc(P[0].p.clone().add(P[1].p).multiplyScalar(0.5)) : loc(P[0].p), k: T.length === 2 ? Math.atan2(P[1].p.x - P[0].p.x, P[1].p.z - P[0].p.z) : P[0].k, r: T.length === 2 ? P[0].p.distanceTo(P[1].p) : 1 }; }
function trzymaj() {      // jedna ręka przesuwa i obraca, dwie także powiększają; makieta zawsze zostaje pozioma
  if (!ch) return; const P = ch.T.map(pozaReki), dwie = P.length === 2, k = dwie ? Math.atan2(P[1].p.x - P[0].p.x, P[1].p.z - P[0].p.z) : P[0].k, c = dwie ? P[0].p.clone().add(P[1].p).multiplyScalar(0.5) : P[0].p; M.k = ch.m.k + (k - ch.k); M.s = dwie ? zak(ch.m.s * P[0].p.distanceTo(P[1].p) / Math.max(0.05, ch.r), 0.0004, 0.03) : ch.m.s; if (dwie && Math.abs(M.s / 0.001 - 1) < 0.05) M.s = 0.001; const q = ch.loc.clone().multiplyScalar(M.s).applyEuler(E.set(0, M.k, 0)); M.x = c.x - q.x; M.y = c.y - q.y; M.z = c.z - q.z; ustaw();
}
function przodem() { M.s = 0.001; M.y = M0.y; M.k = Math.atan2(-przod.x, -przod.z); const d = 0.79 + 0.42; M.x = glowa.x + Math.sin(M.k) * -d; M.z = glowa.z + Math.cos(M.k) * -d; ustaw(); tabliceObok(); }
function skaluj(s) { if (s === 1000) { przodem(); return; } M.s = 1 / s; M.k = Math.atan2(-przod.x, -przod.z); const cel = V(glowa.x + przod.x * 1.1, s === 100 ? -0.1 : s === 250 ? 0.42 : 0.62, glowa.z + przod.z * 1.1), q = V(40, 14, s === 100 ? 120 : 20).multiplyScalar(M.s).applyEuler(E.set(0, M.k, 0)); M.x = cel.x - q.x; M.y = cel.y - q.y; M.z = cel.z - q.z; ustaw(); tabliceObok(); }
function tabliceObok() { const k = Math.atan2(-przod.x, -przod.z) + 0.72, d = 0.62; tablica.mesh.position.set(glowa.x - Math.sin(k) * d, glowa.y - 0.30, glowa.z - Math.cos(k) * d); tablica.mesh.rotation.set(-0.42, k, 0, 'YXZ'); tablica.mesh.visible = true; }
function wGoglach(dt) {
  renderer.xr.updateCamera(kamera); const K = renderer.xr.getCamera(); glowa.setFromMatrixPosition(K.matrixWorld); przod.set(0, 0, -1).transformDirection(K.matrixWorld); przod.y = 0; if (przod.lengthSq() > 0.01) przod.normalize(); if (G.ustawic && ++G.kl > 12) { G.ustawic = false; przodem(); }
  trzymaj(); for (const o of rece) {
    o.uv = o.cel = null; const jest = !!o.zr && o.zr.targetRayMode !== 'gaze'; o.l.visible = jest && !o.chwyt; if (!jest) continue; o.c.updateMatrixWorld(true); ray.o.setFromMatrixPosition(o.c.matrixWorld); ray.k.set(0, 0, -1).transformDirection(o.c.matrixWorld); const t = tablica.traf(ray.o, ray.k); let dl = 0.7; if (t) { o.uv = t.uv; dl = t.d; if (tablica.trzyma === o) tablica.ciagnij(t.uv); } else if (G.nazwy) { o.cel = nazwy.traf(ray.o, ray.k, korzen, 0.035); if (o.cel) dl = ray.o.distanceTo(o.cel.p.clone().applyMatrix4(korzen.matrixWorld)); } o.l.scale.z = dl; if (o.cel !== o.byl) { o.byl = o.cel; if (o.cel) puls(o, 0.15, 12); }
    const gp = o.zr.gamepad; if (!gp) continue; const B = gp.buttons.map((b) => b.pressed), klik = (i) => B[i] && !o.prz[i]; if (klik(5)) { if (tablica.mesh.visible) tablica.mesh.visible = false; else tabliceObok(); } if (klik(4)) akcja('nazwy'); o.prz = B; const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0;
    if (Math.abs(ax) > 0.2 || Math.abs(ay) > 0.2) { if (o.zr.handedness === 'left') { if (Math.abs(ax) > 0.2) { G.doba = false; godzina(zak(G.h + ax * dt * 3.2, 5, 24)); } } else { if (Math.abs(ax) > 0.3) M.k += ax * dt * 1.1; if (Math.abs(ay) > 0.3) M.y = zak(M.y - ay * dt * 0.35, -0.6, 1.7); ustaw(); } }
  }
  tablica.rysuj({ h: G.h, doba: G.doba, nazwy: G.nazwy, skala: Math.round(1 / M.s), wyb: G.wyb, hover: rece.map((o) => o.uv).filter(Boolean) });
}
async function wejdz(tryb) {
  try { const ar = tryb === 'immersive-ar', s = await navigator.xr.requestSession(tryb, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); G.xr = true; G.ar = ar; G.kl = 0; G.ustawic = true; pokoj.visible = !ar; miasto.drz.jakosc = 0.6; miasto.drz.ost.set(1e9, 0, 0); document.body.classList.add('xr'); nazwy.roz.value = 0.030; await renderer.xr.setSession(s); if (s.supportedFrameRates?.includes?.(72)) s.updateTargetFrameRate(72).catch(() => {});
    s.addEventListener('end', () => { G.xr = G.ar = false; ch = null; for (const o of rece) { o.chwyt = false; o.l.visible = false; } tablica.mesh.visible = false; pokoj.visible = true; miasto.drz.jakosc = 1; JAK.p = 0; Object.assign(M, M0); ustaw(); document.body.classList.remove('xr'); okno(); }); }
  catch (e) { G.xr = false; $('stan').textContent = 'Nie udało się wejść: ' + (e.message || e.name); }
}
async function sprawdzXR() { const x = navigator.xr, ma = async (t) => { try { return !!(await x?.isSessionSupported(t)); } catch { return false; } }, [ar, vr] = await Promise.all([ma('immersive-ar'), ma('immersive-vr')]); $('ar').hidden = !ar; $('vr').hidden = !vr; }
$('ar').onclick = () => wejdz('immersive-ar'); $('vr').onclick = () => wejdz('immersive-vr');

// gdy gogle nie wyrabiają: najpierw prostsze drzewa z daleka, potem mocniejsze rozmycie na brzegu pola widzenia
const JAK = { sr: 14, t: 0, p: 0 }; function jakosc(ms) { if (!G.xr || ms > 120) return; JAK.t += ms / 1000; JAK.sr += (ms - JAK.sr) * 0.03; const cel = 1000 / (renderer.xr.getSession()?.frameRate || 72); if (JAK.t < 2 || JAK.sr < cel * 1.12 || JAK.p > 2) return; JAK.t = 0; JAK.p++; miasto.drz.jakosc = [0.6, 0.35, 0.2, 0.1][JAK.p]; miasto.drz.ost.set(1e9, 0, 0); if (JAK.p === 2) renderer.xr.setFoveation(1); }
let ost = 0; const okoM = V(), kierM = V();
function klatka(ms) {
  const d = ms - ost, dt = Math.min(0.05, Math.max(0, d / 1000)); ost = ms; G.t += dt; U.uCzas.value = G.t; jakosc(d); if (G.doba) godzina(G.h + dt * 0.42 > 24 ? 5 : G.h + dt * 0.42);
  if (G.xr && renderer.xr.isPresenting) wGoglach(dt); else kameraEkran(dt); kamera.updateMatrixWorld(); okoM.setFromMatrixPosition(G.xr ? renderer.xr.getCamera().matrixWorld : kamera.matrixWorld).applyMatrix4(U.uInv.value); kierM.set(0, 0, -1).transformDirection(G.xr ? renderer.xr.getCamera().matrixWorld : kamera.matrixWorld).transformDirection(U.uInv.value); miasto.drz.rozdziel(okoM, 1 / M.s, kierM, G.xr ? 1.20 : Math.atan(Math.tan(kamera.fov * Math.PI / 360) * Math.hypot(1, kamera.aspect))); miasto.krok(dt, G.t); nazwy.g.visible = G.nazwy && (G.xr || wstep > 3.6); if (nazwy.g.visible) nazwy.krok(dt, G.xr ? renderer.xr.getCamera() : kamera, korzen, G.wyb);
  G.cz = (G.cz || 0) + 1; if (!G.doba || G.cz % 3 === 0) cien.krok(); renderer.render(scene, kamera);
}
function okno() { if (G.xr) return; const a = innerWidth / innerHeight; kamera.aspect = a; kamera.fov = a < 0.8 ? 46 : 38; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (nazwy) nazwy.roz.value = nazwyRoz(); } const nazwyRoz = () => 2 * Math.tan(kamera.fov * Math.PI / 360) * (innerWidth < 700 ? 25 : 28) / innerHeight;
addEventListener('resize', okno); start0(); okno(); odswiez();
if (test) window.MAK = { THREE, G, M, OK, CEL, U, renderer, scene, kamera, korzen, akcja, wybierz, godzina, klatka, ustaw, rece, get miasto() { return miasto; }, get cien() { return cien; }, get nazwy() { return nazwy; }, get tablica() { return tablica; }, set wstep(v) { wstep = v; ruszone = true; } };
start().then(() => { nazwy.roz.value = nazwyRoz(); window.gotowe = true; }).catch((e) => { console.error(e); $('stan').textContent = 'Nie udało się wczytać makiety. Odśwież stronę.'; });
