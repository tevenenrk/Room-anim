// Skanowanie w goglach: 1. sprawdzenie skanu, 2. chodzenie i zdjęcia, 3. koniec. Wszystko zapisuje się od razu, więc przerwanie niczego nie kasuje.
import * as THREE from 'three';
import { J } from '../jezyk.js';
import { Panel } from '../panel.js';
import { captureScene } from './sceneCapture.js';
import { convertScene } from './scanConvert.js';
import { checkRoom } from './scanCheck.js';
import { LiveSceneOverlay } from './liveOverlay.js';
import { wyprostuj, nazwijWezly } from './uklad.js';
import { Aparat, KAMERA0, kameraZdjecia } from './aparat.js';
import { Pokrycie } from './pokrycie.js';
import * as MAG from './magazyn.js';
import { typeName } from './labels.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), MAKS = 120, KROK = 0.35, KAT = 24;
const ile = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;

export class Skanowanie {
  constructor(renderer, scene, poKoncu) {
    this.r = renderer; this.scene = scene; this.poKoncu = poKoncu; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.panel = new Panel(J('Skaner pokoju', 'Room scanner')); this.g.add(this.panel.mesh); this.glowa = V(0, 1.6, 0); this.gq = new THREE.Quaternion(); this.ray = new THREE.Raycaster();
    this.dziury = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.23, 0.23).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.55, depthWrite: false }), 600); this.dziury.count = 0; this.dziury.frustumCulled = false; this.g.add(this.dziury);
    { const c = this.hc = document.createElement('canvas'); c.width = 640; c.height = 200; this.hx = c.getContext('2d'); this.ht = new THREE.CanvasTexture(c); this.ht.colorSpace = THREE.SRGBColorSpace; this.hud = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34 * 200 / 640), new THREE.MeshBasicMaterial({ map: this.ht, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.hud.renderOrder = 90; this.hud.visible = false; this.g.add(this.hud); }
    // biała ramka na chwilę po zdjęciu
    this.blysk = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.45, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); this.blysk.scale.set(1.15, 0.86, 1); this.blysk.renderOrder = 89; this.g.add(this.blysk);
    this.pady = [0, 1].map((i) => { const c = renderer.xr.getController(i), l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2c566, transparent: true, opacity: 0.8, depthTest: false })); l.renderOrder = 101; l.visible = false; c.add(l); this.g.add(c); const o = { c, l, zr: null, prz: [] }; c.addEventListener('connected', (e) => { o.zr = e.data; }); c.addEventListener('disconnected', () => { o.zr = null; }); c.addEventListener('select', () => this.klik(o)); return o; });
  }
  async start(sesja) {
    Object.assign(this, { s: sesja, faza: 'skan', t: 0, zeg: 0, ver: '', wynik: null, room: null, zdj: [], auto: true, zajety: false, ostT: 0, panT: 0, czarne: 0, blad: '', klatki: 0, poz: null, zapisy: [], prosilem: false, malo: 0 }); this.nakl = new LiveSceneOverlay(); this.nakl.setStyle({ mesh: 0.35, planes: true, furniture: true }); this.g.add(this.nakl.group); this.g.visible = true; this.panel.mesh.visible = false; this.hud.visible = false;
    try { this.baza = await sesja.requestReferenceSpace('local-floor'); } catch { this.baza = await sesja.requestReferenceSpace('local'); } this.r.xr.setReferenceSpace(this.baza);
    // Układ „unbounded” zdejmuje w przeglądarce Questa granicę gogli (także strefę stacjonarną), więc przy zdjęciach można chodzić po całym pokoju. Współrzędne zostają te same co w local-floor: patrz krok().
    this.wolna = null; this.bezStrefy = false; try { this.wolna = await sesja.requestReferenceSpace('unbounded'); } catch { /* starsza przeglądarka: zostaje granica ustawiona w goglach */ }
    this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume?.();
  }
  koniec() { this.ap?.koniec(); this.ap = null; this.nakl?.dispose(); if (this.nakl) this.g.remove(this.nakl.group); if (this.pok) { this.scena?.remove(this.pok.g); this.g.remove(this.pok.g); this.pok.koniec(); this.pok = null; } this.dziury.count = 0; this.g.visible = false; const id = this.faza !== 'skan' && this.zdj.length ? this.id : null; Promise.allSettled(this.zapisy).then(() => this.poKoncu(id, this.gotowe)); this.gotowe = false; }
  trzask() { const c = this.ctx, t = c.currentTime, b = c.createBuffer(1, 2200, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 2200; i++) d[i] = (Math.random() * 2 - 1) * (Math.exp(-i / 160) + 0.7 * Math.exp(-Math.abs(i - 1300) / 120)); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.18; s.connect(g).connect(c.destination); s.start(t); }
  drgnij(ms = 30) { for (const o of this.pady) o.zr?.gamepad?.hapticActuators?.[0]?.pulse?.(0.4, ms)?.catch?.(() => {}); }

  // ---------- klatka ----------
  krok(czas, fr, dt) {
    if (this.wolna && !this.bezStrefy) { const q = fr.getPose(this.baza, this.wolna); if (q) { this.baza = this.wolna.getOffsetReferenceSpace(q.transform); this.r.xr.setReferenceSpace(this.baza); this.bezStrefy = true; } }
    const p = fr.getViewerPose(this.baza); this.t += dt; this.klatki++; if (!p) return; const H = new THREE.Matrix4().fromArray(p.transform.matrix); this.glowa.setFromMatrixPosition(H); this.gq.setFromRotationMatrix(H); this.przod = V(0, 0, -1).applyQuaternion(this.gq);
    if (this.faza === 'skan') this.krokSkan(fr); else this.krokFoto(czas, fr, H, p); this.rece(); if (this.klatki === 25 || (this.klatki > 25 && this.faza === 'skan' && !this.panel.mesh.visible)) this.ustawPanel(); if (this.panel.mesh.visible) this.rysujPanel(); this.blysk.material.opacity = Math.max(0, this.blysk.material.opacity - dt * 3.2); if (this.blysk.material.opacity > 0) { this.blysk.position.copy(this.glowa).addScaledVector(this.przod, 0.8); this.blysk.quaternion.copy(this.gq); } this.krokHud(dt);
  }
  krokSkan(fr) {
    this.nakl.update(fr, this.baza); this.zeg -= 1; if (this.dalej) { this.dalej = false; this.ver = ''; this.odczyt(fr); return this.doZdjec(); } if (this.zeg > 0) return; this.zeg = 72; this.odczyt(fr);
  }
  odczyt(fr) {
    let v = ''; for (const s of [fr.detectedPlanes, fr.detectedMeshes]) if (s) for (const q of s) v += Math.round(q.lastChangedTime || 0) + ','; if (!v || v === this.ver) { if (!v && this.t > 4 && !this.prosilem) { this.prosilem = true; this.nowySkan(); } return; } this.ver = v;
    try { const d = captureScene(fr, this.baza), w = convertScene(d, { viewerPoint: [this.glowa.x, this.glowa.z] }); this.wynik = { ...w, kontrola: checkRoom(w.room) }; const pl = [...(fr.detectedPlanes || [])].filter((q) => /floor/i.test(q.semanticLabel || '')).map((q) => ({ q, m: fr.getPose(q.planeSpace, this.baza) })).filter((q) => q.m).sort((a, b) => Math.hypot(a.m.transform.position.x - w.frame[12], a.m.transform.position.z - w.frame[14]) - Math.hypot(b.m.transform.position.x - w.frame[12], b.m.transform.position.z - w.frame[14]))[0]; this.podl = pl?.q || null; this.P0 = pl ? new THREE.Matrix4().fromArray(pl.m.transform.matrix) : null; const F = new THREE.Matrix4().fromArray(w.frame), m = new THREE.Matrix4(), h = this.wynik.kontrola.holes.slice(0, 600); h.forEach((q, i) => this.dziury.setMatrixAt(i, m.makeTranslation(q[0], 0.015, q[1]).premultiply(F))); this.dziury.count = h.length; this.dziury.instanceMatrix.needsUpdate = true; this.ozdob = null; } catch (e) { console.warn('skan', e); this.wynik = null; }
  }
  nowySkan() { if (!this.s.initiateRoomCapture) { this.blad = J('Ta przeglądarka nie uruchomi skanu stąd. Zrób go w ustawieniach gogli: Przestrzeń fizyczna.', 'This browser cannot start the scan here. Do it in the headset settings: Physical space.'); return; } this.s.initiateRoomCapture().then(() => { this.ver = ''; }).catch((e) => { this.blad = J('Skan się nie uruchomił. Zrób go w ustawieniach gogli: Przestrzeń fizyczna.', 'The scan did not start. Do it in the headset settings: Physical space.'); console.warn(e); }); }
  async doZdjec() {
    if (!this.wynik?.room.scan.mesh) return; const { room, frame } = this.wynik, U = wyprostuj(room); nazwijWezly(room); this.room = room; this.wP0 = U.clone().multiply(new THREE.Matrix4().fromArray(frame).invert()); this.wP = this.wP0.clone(); this.id = 'p' + Date.now(); this.faza = 'foto'; this.panel.mesh.visible = false; this.nakl.group.visible = false; this.dziury.count = 0; this.pok = new Pokrycie(room); this.pok.g.matrixAutoUpdate = false; this.g.add(this.pok.g); this.hud.visible = true; this.t = 0;
    const n = (await MAG.pokoje().catch(() => [])).length + 1; this.zapisy.push(MAG.zapiszPokoj({ id: this.id, nazwa: `${J('Pokój', 'Room')} ${n}`, czas: Date.now(), room, zdjec: 0 }).catch((e) => { this.blad = J('Brak miejsca w przeglądarce: ', 'No browser storage: ') + e.message; }));
    this.ap = new Aparat(this.r, this.s); if (!(await this.ap.start(this.pose))) this.blad = J('Kamery nie działają: ', 'The cameras do not work: ') + this.ap.blad;
  }
  krokFoto(czas, fr, H, pose) {
    this.pose = pose; if (this.podl && this.P0) { const q = fr.getPose(this.podl.planeSpace, this.baza); if (q) this.wP.fromArray(q.transform.matrix).invert().premultiply(this.P0).premultiply(this.wP0); } if (this.pok) { this.pok.g.matrix.copy(this.wP).invert(); this.pok.g.matrixWorldNeedsUpdate = true; this.pok.pkt.material.uniforms.t.value = this.t; }
    const M = H.premultiply(this.wP), a = this.ap; this.M = M; this.czas = czas; if (!a?.tryb) return; a.krok(czas, M); this.szybko = a.v > 0.45 || a.w > 38; this.szybkoT = this.szybko ? (this.szybkoT || 0) + 1 : 0; if (this.auto && !this.panel.mesh.visible && !this.zajety && czas - this.ostT > 650 && a.v < 0.35 && a.w < 26 && this.zdj.length < MAKS && this.nowe(M)) this.zdjecie(false);
  }
  nowe(M) { const e = M.elements; let m = Infinity; for (const z of this.zdj) { const d = Math.hypot(e[12] - z[0], e[13] - z[1], e[14] - z[2]), k = Math.acos(Math.max(-1, Math.min(1, -(e[8] * z[3] + e[9] * z[4] + e[10] * z[5])))) * 180 / Math.PI; m = Math.min(m, d / KROK + k / KAT); if (m < 1) return false; } return true; }
  zdjecie(reczne) {
    if (this.zajety || !this.ap?.tryb || this.zdj.length >= MAKS + 40) return; const M = this.M.clone(), p = this.ap.zrob(this.czas, M, this.pose); if (!p) return; this.zajety = true; this.ostT = this.czas;
    p.then(async (z) => {
      this.zajety = false; if (!this.ap) return; if (z.czarne) { this.czarne++; if (this.czarne === 4 && this.ap.tryb === 'xr') await this.ap.naWideo(); if (this.czarne > 6) this.blad = J('Obraz z kamer jest czarny. Sprawdź w goglach: Ustawienia → Prywatność → uprawnienia → Kamera gogli.', 'The camera image is black. Check in the headset: Settings → Privacy → permissions → Headset camera.'); return; }
      // rozmazane automatyczne zdjęcie pomijamy, ręczne zostaje
      const sr = this.sred ||= z.ostre; if (!reczne && z.ostre < sr * 0.45 && this.malo++ < 3) return; this.malo = 0; this.sred = sr * 0.9 + z.ostre * 0.1; z.reczne = reczne; this.czarne = 0; const nr = this.nr = (this.nr || 0) + 1, e = M.elements; this.zdj.push([e[12], e[13], e[14], -e[8], -e[9], -e[10], nr, this.pok.q.slice()]); this.zapisy.push(MAG.zapiszZdjecie(this.id, nr, z).catch((q) => { this.blad = J('Nie zapisało zdjęcia: ', 'Photo not saved: ') + q.message; })); this.pok.dodaj(this.r, kameraZdjecia(z, KAMERA0)); this.blysk.material.opacity = 0.9; this.trzask(); this.drgnij();
    }).catch((e) => { this.zajety = false; console.warn('zdjęcie', e); });
  }
  cofnij() { const z = this.zdj.pop(); if (!z) return; MAG.usunZdjecie(this.id, z[6]).catch(() => {}); this.pok.q.set(z[7]); this.pok.licz(); }

  // ---------- napisy i przyciski ----------
  krokHud(dt) {
    if (!this.hud.visible) return; this.hud.visible = this.faza === 'foto'; if (this.panel.mesh.visible) { this.hud.material.opacity = 0; return; } this.hud.material.opacity = 1; const d = V(0, -0.27, -0.85).applyQuaternion(this.gq).add(this.glowa); this.hud.position.lerp(d, Math.min(1, dt * 5)); if (this.hud.position.distanceTo(d) > 1) this.hud.position.copy(d); this.hud.quaternion.slerp(this.gq, Math.min(1, dt * 6)); if (this.klatki % 12) return;
    const br = this.pok?.braki().slice(0, 2).map((b) => typeName(b.f.type).split(' / ')[0].toLowerCase()) || [], n = this.zdj.length, pr = Math.round((this.pok?.ile || 0) * 100); let a = `${EN_ZDJ(n)} · ${pr}%`, b, kol = '#dfe6d2'; if (this.blad) { b = this.blad; kol = '#ff9d7a'; } else if (!this.ap?.tryb) b = J('Włączam kamery…', 'Starting the cameras…'); else if (this.szybkoT > 25) { b = J('Wolniej, zdjęcia się rozmażą', 'Slower, the photos will blur'); kol = '#ffcf8a'; } else if (n < 6) b = J('Chodź powoli i rozglądaj się', 'Walk slowly and look around'); else if (pr > 82) { b = J('Wystarczy. Naciśnij A albo X i zakończ', 'Enough. Press A or X and finish'); kol = '#a6e08a'; } else if (br.length && pr > 35) b = J('Podejdź bliżej: ', 'Get closer: ') + br.join(', '); else b = J('Patrz tam, gdzie są pomarańczowe kropki', 'Look where the orange dots are');
    const k = a + b; if (k === this.hk) return; this.hk = k; const x = this.hx; x.clearRect(0, 0, 640, 200); x.fillStyle = 'rgba(16,24,14,0.82)'; x.beginPath(); x.roundRect(4, 4, 632, 192, 28); x.fill(); x.textAlign = 'center'; x.fillStyle = '#f2c566'; x.font = 'bold 50px system-ui, sans-serif'; x.fillText(a, 320, 72); x.fillStyle = kol; let f = 32; do x.font = `${f}px system-ui, sans-serif`; while (x.measureText(b).width > 590 && --f > 15); x.fillText(b, 320, 122); x.fillStyle = '#9aa58f'; x.font = '23px system-ui, sans-serif'; x.fillText(J('spust: zdjęcie · A lub X: panel', 'trigger: photo · A or X: panel'), 320, 168); this.ht.needsUpdate = true;
  }
  ustawPanel() { const f = this.przod.clone().setY(0).normalize(), m = this.panel.mesh; m.position.copy(this.glowa).addScaledVector(f, 0.95).add(V(0, -0.12, 0)); m.lookAt(this.glowa.x, this.glowa.y - 0.05, this.glowa.z); m.visible = true; }
  rysujPanel() {
    const L = [], P = [];
    if (this.faza === 'skan') {
      const w = this.wynik; if (!w) L.push([this.blad || (this.t < 4 ? J('Szukam skanu tego pokoju…', 'Looking for the scan of this room…') : J('Nie ma skanu tego pokoju.', 'There is no scan of this room.')), '#ffcf8a']);
      else { const o = w.room.outline, xs = o.map((q) => q[0]), zs = o.map((q) => q[1]); L.push([J(`Jest skan: ${(Math.max(...xs) - Math.min(...xs)).toFixed(1)} × ${(Math.max(...zs) - Math.min(...zs)).toFixed(1)} m, ${ile(w.room.furniture.length, 'mebel', 'meble', 'mebli')}, ${ile(w.stats.doors, 'drzwi', 'drzwi', 'drzwi')}, okna: ${w.stats.windows}`, `Scan found: ${(Math.max(...xs) - Math.min(...xs)).toFixed(1)} × ${(Math.max(...zs) - Math.min(...zs)).toFixed(1)} m, furniture: ${w.room.furniture.length}, doors: ${w.stats.doors}, windows: ${w.stats.windows}`), '#a6e08a']); L.push([J('Linie mają leżeć na ścianach i meblach.', 'The lines should lie on the walls and furniture.')]); for (const i of w.kontrola.issues.slice(0, 2)) for (const s of zawin(i.text)) L.push([s, i.level === 'error' ? '#ff9d7a' : i.level === 'warn' ? '#ffcf8a' : '#dfe6d2']); if (this.blad) for (const s of zawin(this.blad)) L.push([s, '#ff9d7a']); }
      P.push([{ t: J('Dalej: zdjęcia', 'Next: photos'), act: 'foto', duzy: 1, kol: w?.room.scan.mesh ? '#7a3a14' : '#3a3a34' }], [{ t: J('Zeskanuj od nowa', 'Scan again'), act: 'skan' }, { t: J('Wyjdź', 'Exit'), act: 'wyjdz', kol: '#3c2a26' }]);
    } else {
      const br = this.pok.braki(), pr = Math.round(this.pok.ile * 100); L.push([`${EN_ZDJ(this.zdj.length)} · ${J('na zdjęciach jest', 'covered')} ${pr}% ${J('pokoju', 'of the room')}`, pr > 75 ? '#a6e08a' : '#ffcf8a']); if (br.length) for (const s of zawin(J('Warto podejść bliżej: ', 'Worth a closer look: ') + br.slice(0, 5).map((b) => typeName(b.f.type).split(' / ')[0].toLowerCase()).join(', '))) L.push([s]); if (this.blad) for (const s of zawin(this.blad)) L.push([s, '#ff9d7a']); if (!this.bezStrefy) for (const s of zawin(J('Jeśli gogle nie pozwalają odejść: ustaw w nich granicę na cały pokój zamiast stacjonarnej.', 'If the headset will not let you walk away: set its boundary to roomscale instead of stationary.'))) L.push([s, '#ffcf8a']);
      P.push([{ t: J('Gotowe, zrób model', 'Done, build the model'), act: 'gotowe', duzy: 1, kol: this.zdj.length > 5 ? '#7a3a14' : '#3a3a34' }], [{ t: J('Fotografuj dalej', 'Keep taking photos'), act: 'dalej' }, { t: this.auto ? J('Zdjęcia same: tak', 'Auto photos: on') : J('Zdjęcia same: nie', 'Auto photos: off'), act: 'auto' }], [{ t: J('Usuń ostatnie zdjęcie', 'Delete last photo'), act: 'cofnij' }, { t: J('Przerwij', 'Stop'), act: 'wyjdz', kol: '#3c2a26' }]);
    }
    this.panel.rysuj({ linie: L, przyciski: P });
  }
  akcja(a) { if (a === 'foto') { if (this.wynik?.room.scan.mesh) this.dalej = true; } else if (a === 'skan') this.nowySkan(); else if (a === 'dalej') this.panel.mesh.visible = false; else if (a === 'auto') this.auto = !this.auto; else if (a === 'cofnij') this.cofnij(); else if (a === 'gotowe') { if (this.zdj.length > 5) { this.gotowe = true; this.s.end(); } } else if (a === 'wyjdz') this.s.end(); }
  klik(o) { if (!this.g.visible || !this.s) return; if (this.panel.mesh.visible) { if (this.panel.hover >= 0 && o.trafia) this.akcja(this.panel.p[this.panel.hover].act); } else if (this.faza === 'foto') this.zdjecie(true); }
  rece() {
    let hov = -1; const m = this.panel.mesh; for (const o of this.pady) {
      o.trafia = false; o.l.visible = !!o.zr && m.visible; if (!o.zr) continue; if (m.visible) { this.ray.ray.origin.setFromMatrixPosition(o.c.matrixWorld); this.ray.ray.direction.set(0, 0, -1).transformDirection(o.c.matrixWorld); const h = this.ray.intersectObject(m, false)[0]; o.l.scale.z = h ? h.distance : 1.5; if (h) { const n = this.panel.traf(h.uv); if (n >= 0) { hov = n; o.trafia = true; } } }
      const gp = o.zr.gamepad; if (gp) { const p = gp.buttons.map((b) => b.pressed); if (((p[4] && !o.prz[4]) || (p[5] && !o.prz[5])) && this.faza === 'foto') { if (m.visible) m.visible = false; else this.ustawPanel(); } o.prz = p; }
    }
    // bez kontrolerów: spojrzenie na dłoń dalej działa przez uszczypnięcie, a panel otwiera się po dłuższym patrzeniu pod nogi
    if (this.faza === 'foto' && !m.visible && this.przod.y < -0.93) { if (++this.panT > 110) { this.panT = 0; this.ustawPanel(); } } else this.panT = 0; this.panel.hover = hov;
  }
}
const EN_ZDJ = (n) => J(ile(n, 'zdjęcie', 'zdjęcia', 'zdjęć'), n === 1 ? '1 photo' : `${n} photos`);
function zawin(t, n = 54) { const L = []; let l = ''; for (const s of t.split(' ')) { if (l && (l + ' ' + s).length > n) { L.push(l); l = s; } else l = l ? l + ' ' + s : s; } if (l) L.push(l); return L.slice(0, 3); }
