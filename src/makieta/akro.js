import * as THREE from 'three';
import { U } from './swiatlo.js';
import { rozped } from '../ludzie/rozped.js';
import { J } from '../jezyk.js';
import { UST } from './ustawienia.js';
import { Kolizje } from './kolizje.js';
import { Czasza, Halas } from './spadochron.js';
import { Plusk } from './plusk.js';
import { opisLodzi, opisPokladu, STER_U } from './lodz.js';
import { dek, szer, wierzch, odsun, wBurtach, miejsceNa, swiat, macierz } from './statki.js';

// Skoki gracza: przeskakiwanie barierek, wspinanie się, dachy, woda, skok ze śmigłowca i spadochron (tylko w nowej wersji gry).
// Na ulicy chodzi pieszo.js. Ten moduł przejmuje postać, gdy stopy odrywają się od ziemi albo gdy stoi tam, gdzie nie ma chodnika, i oddaje ją po powrocie na ulicę.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), gl = (x) => { x = zak(x); return x * x * (3 - 2 * x); }, kat = (a) => a - Math.round(a / 6.283185307) * 6.283185307, los = Math.random;
let WOD = 14; const poziom = (F) => F?.woda && F.y > 14.3 ? F.y : 14;      // tafla w miejscu gracza: jezioro, rzeka i morze mają 14, małe kanały leżą wyżej
const G = 11, SKOK = 4.05, SKOK_M = 3.25,      /* wybicie: przytrzymany przycisk 0,75 m, krótkie naciśnięcie 0,48 m */ W93 = 0.93, OX = V(1, 0, 0), OZ = V(0, 0, 1);
// droga korzenia względem krawędzi przy wspinaniu [u, wysokość, w przód]; ta sama tabela układa ruch w narzedzia/poligon/skoki.py
const WSP = [[0, -1.93, -0.36], [0.16, -1.86, -0.35], [0.50, -0.98, -0.33], [0.70, -0.50, -0.10], [0.86, -0.14, 0.16], [1, 0, 0.30]], T_WSP = 1.27;
const wsp = (u) => { for (let i = 1; i < WSP.length; i++) if (u <= WSP[i][0]) { const a = WSP[i - 1], b = WSP[i], f = gl((u - a[0]) / (b[0] - a[0])) * 0.4 + (u - a[0]) / (b[0] - a[0]) * 0.6; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; } return [0, 0.30]; };
const wspU = (rel) => { for (let i = 1; i < WSP.length; i++) if (rel <= WSP[i][1]) { const a = WSP[i - 1], b = WSP[i]; return a[0] + (b[0] - a[0]) * zak((rel - a[1]) / (b[1] - a[1] || 1)); } return 1; };
const PI_ = Math.PI, _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _a = V(), _b = V();

export class Akro {
  // E: wspólne obiekty gry (main.js: EN)
  constructor(E) {
    this.E = E; this.P = E.pieszo; this.st = 'ziemia'; this.v = V(); this.kc = 0; this.t = 0; this.kl = null; this.q = new THREE.Quaternion(); this.pud = []; this.lad = null; this.gz = this.vgz = 0; this.hz = 0.5; this.pcha = 0; this.nad = 0; this.brodzi = 0; this.glC = 0.3;
    this.kol = new Kolizje({ miasto: E.miasto, lot: E.lot, pudla: (x, z, r) => this.pudla(x, z, r), pnie: (x, z, r) => E.pnie(x, z, r) }); this.czasza = new Czasza(E.korzen); this.wo = new Plusk(E.korzen); this.ha = new Halas(() => E.ac()); this.P.naStart = () => this.sprzataj();
  }
  get zajety() { return !/^(ziemia|wolny|poklad)$/.test(this.st) || !!this.lad || !!this.wyb; }      // ręce zajęte: bez broni i bójek
  get sam() { return this.st !== 'ziemia'; }      // postać poza chodnikami: położenie liczy ten moduł
  get wPowietrzu() { return this.st === 'lot' || this.st === 'spad'; }
  // auta i drobne rzeczy jako pudła
  pudla(x, z, r) {
    const E = this.E, L = this.pud; if (this.pudK === (x * 64 | 0) + '|' + (z * 64 | 0) + '|' + r + '|' + this.nrK) return L; this.pudK = (x * 64 | 0) + '|' + (z * 64 | 0) + '|' + r + '|' + this.nrK; L.length = 0; const auto = (x, y, z, k, hl, hw) => { const c = Math.cos(k), s = Math.sin(k); L.push({ x, z, c, s, hx: hl, hz: hw, y0: y, y1: y + 0.92 }, { x: x - c * hl * 0.10, z: z - s * hl * 0.10, c, s, hx: hl * 0.50, hz: hw * 0.86, y0: y + 0.9, y1: y + 1.43 }); };
    for (const a of E.zd?.obok(x, z, r + 2.5, [], this.P.y) || []) { if (a.skradz) continue; const b = E.zd.cialo(a); if (a.zb) auto(b.x, a.y, b.z, b.f, b.hl, b.hw); else auto(a.x, a.y, a.z, a.k, b.hl, b.hw); } const w = E.woz; if (w?.jest && !w.w && Math.abs(w.p.x - x) + Math.abs(w.p.z - z) < r * 1.5 + 4) auto(w.p.x, w.p.y, w.p.z, -w.A.kurs - Math.PI / 2, w.skor ? w.A.b.hl : 2.12, w.skor ? w.A.b.hw : 0.92);
    const R = E.rozb?.(); if (R) for (const o of R.wokol(x, z, r)) if (!o.stan && o.r !== 'bryla' && o.y1 !== undefined && !(o.r === 'szyld' && o.y1 - o.y0 > 3.5)) L.push({ x: o.x, z: o.z, c: 1, s: 0, hx: o.hx, hz: o.hz, y0: o.y0, y1: o.y1 }); this.lodzie?.pudla(x, z, r, L); return L;
  }
  // zwroty dla upadku na prawach fizyki i chodu: podłoże i ruch tam, gdzie naprawdę jest postać
  grunt(x, z) { return this.brodzi > 0.02 || this.st === 'lodz' || this.st === 'hop' || this.st === 'poklad' ? this.P.y : this.sam ? this.kol.dno(x, z, this.P.y + 0.6)?.y ?? this.P.y : this.E.ulice.podl(x, z, this.P.p.pod); }
  odl(x, z) { return this.sam ? 3 : this.E.ulice.odl(x, z, this.P.p.pod); }
  idz(p, dx, dz, r) { if (this.sam && p === this.P.p) { p.x += dx; p.z += dz; this.kol.wypchnij(p, this.P.y, 0.26); return Math.hypot(dx, dz); } return this.E.ulice.idz(p, dx, dz, r); }

  // ---------- wejścia ----------
  // postawienie w dowolnym miejscu miasta (dach, dziedziniec)
  postaw(x, y, z, k) { const P = this.P; P.start(x, z, k, this.xr = this.E.xr(), this.E.glowa, this.E.przod()); P.y = P.p.y = y; this.st = 'wolny'; this.v.set(0, 0, 0); this.kl = this.lad = null; this.kc = k + Math.PI; P.dol = 0; P.ustaw(this.xr); this.oddaj(); }
  // skok ze śmigłowca w locie
  zeSmiglowca(x, y, z, v, k) { const P = this.P; P.start(x, z, k, this.xr = this.E.xr(), this.E.glowa, this.E.przod()); P.y = P.p.y = y; this.v.copy(v); this.v.y = Math.min(this.v.y, 1); this.st = 'lot'; this.jak = 'spada'; this.t = 0; this.y0 = y; this.kc = k + Math.PI; this.lad = null; this.zSmig = true; this.q.identity(); P.dol = 0; P.ustaw(this.xr); }
  sprzataj() { this.lodzie?.pusc(); if (this.lodzie) this.lodzie.pas = null; this.bp = null; this.vb = null; this.st = 'ziemia'; this.wyb = null; this.P.ugC = 0; this.brodzi = 0; this.nad = 0; this.kl = this.lad = null; this.P.dol = 0; this.P.kamA = null; this.czasza.schowaj(true); this.ha.wiatr(0); this.zSmig = false; }

  // Spacja, przycisk SKOK albo lewy kontroler
  skok() {
    const E = this.E, P = this.P; if (!P.jest || E.woz?.w || E.wsiada?.() || E.bojka()?.zajety) return; if (this.st === 'spad' || this.st === 'hop') return; if (this.st === 'lodz') { this.zLodzi(); return; } if (this.st === 'poklad') { this.skokZPokladu(); return; } if (this.st === 'plywa') { this.wyjdz(true); return; }
    if (this.st === 'lot') { if (this.t > 0.2 && this.nad > 14) this.otworz(); return; } if (this.wyb || this.st !== 'ziemia' && this.st !== 'wolny' || this.lad && this.lad.t < this.lad.stop) return; if (E.pol()?.trzyma) return;
    const [dx, dz] = this.kier(), y = P.y, v = P.v, p = P.p, dl = 3.6, W = this.kol.profil(p.x, p.z, dx, dz, y, dl), idzie = Math.hypot(P.cx || 0, P.cz || 0) > 0.3 ? 0.35 : 0, zas = 1.45 + idzie + v * 0.25; this.kc = Math.atan2(dx, dz); this.lad = null; const i0 = W.findIndex((b) => b.h > y + 0.42 && b.s <= zas && b.s > 0.12);
    // wspinanie i przeskok działają tylko wtedy, gdy przeszkoda jest dość blisko
    if (i0 >= 0) {
      let h = 0; for (let i = i0; i < Math.min(W.length, i0 + 4); i++) h = Math.max(h, Math.min(W[i].h - y, W[i0].h - y + 1.2)); const s0 = W[i0].s; let i1 = -1; for (let i = i0 + 1; i < W.length && W[i].s < s0 + 0.95; i++) if ([0, 1, 2, 3, 4].every((k) => W[i + k] && W[i + k].h < y + Math.max(0.35, h - 0.9) && W[i + k].h < y + h - 0.3)) { i1 = i; break; }
      const nad = Math.min(...W.slice(i0, (i1 < 0 ? i0 : i1) + 3).map((b) => b.nad)); if (i1 > 0 && h <= 1.5 && nad > y + h + 0.9) { this.przeskocz(dx, dz, s0 - 0.05, W[i1].s - 0.05, h, W, v); return; }
      if (h <= 2.75 && s0 < 1.55 + idzie + v * 0.2) { const e = this.krawedz(W, i0, y, 2.75); if (e) { this.wespnij(dx, dz, e.s, e.y); return; } }
    }
    // woda przed graczem i niżej: skok na głowę
    const wo = W.find((b) => b.s > 0.9 && b.woda && y - b.h > 0.7), nur = wo && !W.some((b) => b.s < wo.s && b.h > y + 0.5); if (nur) this.odbij(dx, dz, zak((wo.s + 0.55) / 0.76, Math.max(v, 2.8), 5.6), 4.2, 'nur'); else this.zamach();
  }
  // zamach przed skokiem: w miejscu ugięcie nóg i ręce w tył, w biegu krótkie dobicie do ostatniego kroku. Kto przytrzyma przycisk, skoczy wyżej
  zamach() { const b = this.P.v > 2.2; this.wyb = { t: 0, T: this.xr ? 0.05 : b ? 0.07 : 0.17, b }; this.P.ugC = this.xr ? 0 : b ? 0.07 : this.st === 'poklad' ? 0.15 : 0; if (!b) this.kcW = Math.hypot(this.P.cx || 0, this.P.cz || 0) > 0.3 ? Math.atan2(this.P.cx, this.P.cz) : this.kp() + PI_; }
  wybij() {
    const P = this.P, z = this.st === 'poklad', b = z ? this.bp : null; this.wyb = null; P.ugC = 0; if (!/^(ziemia|wolny|poklad)$/.test(this.st)) return; const [dx, dz] = this.kier(), c = Math.hypot(P.cx || 0, P.cz || 0), v = Math.hypot(P.vx, P.vz); let vx = P.vx, vz = P.vz; if (c > 0.3 && v < 1.9) { const d = Math.min(1.9, 0.9 + c * 0.4); vx += (dx * d - vx) * 0.8; vz += (dz * d - vz) * 0.8; } const vp = Math.hypot(vx, vz), bieg = vp > 2.2; if (z) { this.zejdz(); this.vb = { x: b.vx, z: b.vz }; }
    this.kc = vp > 0.6 ? Math.atan2(vx, vz) : this.kcW ?? Math.atan2(dx, dz); this.odbij(dx, dz, 0, this.E.trzymaSkok?.() ? SKOK : SKOK_M, bieg ? 'skokb' : 'skokm'); this.v.x = vx + (b?.vx || 0); this.v.z = vz + (b?.vz || 0); this.v0 = Math.max(vp, 1.9);
  }
  // krawędź, na której da się stanąć: pierwsze miejsce, gdzie przeszkoda przestaje rosnąć, a nad nią jest miejsce na człowieka
  krawedz(W, i0, y, maks) { let i = i0; while (i + 1 < W.length && W[i + 1].h > W[i].h + 0.12 && W[i].s < W[i0].s + 0.45) i++; const b = W[i], h = b.h - y; if (h > maks || h < 0.3) return null; const nad = Math.min(b.nad, W[i + 1]?.nad ?? 99, W[i + 2]?.nad ?? 99, W[i + 3]?.nad ?? 99); if (nad < b.h + 1.35) return null; for (let k = 1; k < 5; k++) if (W[i + k] && W[i + k].h > b.h + 0.5 && W[i + k].nad > 50) return null; return { s: b.s - 0.05, y: b.h }; }
  kier() { const P = this.P; let x = P.cx || 0, z = P.cz || 0; const l = Math.hypot(x, z); if (l > 0.3) return [x / l, z / l]; const k = this.kp(); return [-Math.sin(k), -Math.cos(k)]; }
  kp() { const p = this.E.przod(); return this.E.xr() ? this.P.k + Math.atan2(-p.x, -p.z) : this.P.k; }
  odbij(dx, dz, vh, vy, jak) { const P = this.P; this.st = 'lot'; this.jak = jak; this.t = 0; this.y0 = P.y; this.v.set(dx * vh, vy, dz * vh); this.zSmig = false; this.kat = 0; this.q.identity(); this.kl = null; this.ha.odbicie(); this.TA = 2 * vy / G; }
  przeskocz(dx, dz, s0, s1, h, W, v) {
    const P = this.P, sc = (s0 + s1) / 2, nisko = h < 0.72 && v > 2.4, d = sc + 1.10, bd = W.find((b) => b.s >= d - 0.05) || W[W.length - 1], y1 = bd.woda ? -99 : bd.h; this.st = 'przez'; this.t = 0; this.R = { x: P.p.x, z: P.p.z, y: P.y, dx, dz, s: 0, sc, a: sc - 0.95, b: s0 - 0.10, c: s1 + 0.10, d, yt: P.y + (nisko ? h + 0.06 : Math.max(h - 0.55, 0.20)), y1, v0: Math.max(v, 1.2), v: zak(v, 3.5, 5.0), nisko, lus: los() < 0.5 }; this.kl = null; this.ha.odbicie(); }
  wespnij(dx, dz, s, ey) {
    const P = this.P, p = P.p, ex = p.x + dx * s, ez = p.z + dz * s, rel = zak(P.y - ey, -1.93, -0.45), u = wspU(rel), [wy, wz] = wsp(u); this.st = 'wspina'; this.t = 0; this.v.set(0, 0, 0); const x = ex + dx * wz, z = ez + dz * wz; this.R = { ex, ez, ey, dx, dz, u, x0: p.x, y0: P.y, z0: p.z, x, y: ey + wy, z, T: zak(Math.max(Math.hypot(x - p.x, z - p.z) / 3.6, Math.abs(ey + wy - P.y) / 3.4), 0.10, 0.6) }; this.kc = Math.atan2(dx, dz); this.kl = null; this.lad = null; }
  wyjdz(glosno) {      // z wody na nabrzeże, pomost albo brzeg
    const P = this.P, [dx, dz] = this.kier(), m = this.lodzie?.doSkoku(P.p, dx, dz, null, 1.3); if (m) { this.plusk(0.5); this.naLodz(m, 0.95); return true; } const y = WOD - 0.6, W = this.kol.profil(P.p.x, P.p.z, dx, dz, y, 2.2), i0 = W.findIndex((b) => !b.woda && b.h > WOD + 0.25); if (i0 >= 0) { const e = this.krawedz(W, i0, y, 3.9); if (e) { this.plusk(0.5); this.wespnij(dx, dz, e.s, e.y); return true; } } if (glosno) this.E.podpowiedz(J('Podpłyń przodem do brzegu, nabrzeża albo pomostu i naciśnij jeszcze raz.', 'Swim up facing the shore, a quay or a jetty and press again.'), 4000); return false;
  }
  otworz() { if (this.st !== 'lot') return; this.st = 'spad'; this.t = 0; this.hk = this.kc; this.prz = 0; this.poch = 0; this.vprz = this.vpoch = 0; this.czasza.otworz(); this.ha.czasza(); for (const o of this.E.rece) this.E.puls(o, 0.9, 250); if (!this.E.xr()) navigator.vibrate?.(120); this.E.podpowiedz(this.E.xr() ? J('Spadochron: patrz albo skręcaj gałką tam, gdzie chcesz lecieć. Gałka w tył hamuje przed ziemią.', 'Parachute: look or turn the stick where you want to fly. Stick back brakes before landing.') : this.E.dotyk ? J('Spadochron: krążki skręcają, lewy do siebie hamuje przed ziemią.', 'Parachute: the pads steer, pull the left one back to brake before landing.') : J('Spadochron: A/D albo mysz skręca, W przyspiesza, S hamuje przed ziemią.', 'Parachute: A/D or the mouse steers, W speeds up, S brakes before landing.'), 7000); }

  // ---------- co klatkę; true, gdy postać prowadzi ten moduł ----------
  krok(dt, w, xr, glowa, przod, Q) {
    const P = this.P, E = this.E; this.xr = xr; this.nrK = (this.nrK || 0) + 1; this.t += dt; if (this.lad) { this.lad.t += dt; if (this.lad.t > this.lad.T || this.lad.t > this.lad.stop && Math.hypot(w.przod, w.bok) > 0.25) this.lad = null; } this.wo.krok(dt, innerHeight * (globalThis.devicePixelRatio || 1) * (xr ? 1.4 : 0.9)); if (this.st !== 'spad' && this.st !== 'lot') this.ha.wiatr(0); P.sprezyna(dt); if (this.wyb) { this.wyb.t += dt; if (!this.wyb.b) { w.przod *= 0.5; w.bok *= 0.5; } if (this.wyb.t >= this.wyb.T) this.wybij(); } if (this.nrK % 5 === 0) this.kol.naprzod(P.p.x, P.p.z);
    if (this.st === 'ziemia') { P.dol = 0; P.kamA = null; if (this.lad) { const s = this.lad.v ?? 0.35; w.przod *= s; w.bok *= s; } this.brzeg(dt); return false; }
    if (E.bojka()?.bz || E.bojka()?.zajety) { this.wyb = null; P.ugC = 0; this.lezy(dt); return true; }
    let dx = 0, dz = 0; if (xr) { const hx = glowa.x - P.H.x, hz = glowa.z - P.H.z, C = Math.cos(P.k), S = Math.sin(P.k); if (Math.hypot(hx, hz) < 0.6) { dx = C * hx + S * hz; dz = -S * hx + C * hz; } P.H.set(glowa.x, 0, glowa.z); } else P.k -= w.obrot * dt * 1.9;
    const x0 = P.p.x, z0 = P.p.z; this[this.st + 'K'](dt, w, dx, dz); const v = this.st === 'poklad' ? Math.hypot(this.v.x, this.v.z) : Math.hypot(P.p.x - x0 - (this.vb?.x || 0) * dt, P.p.z - z0 - (this.vb?.z || 0) * dt) / (dt || 1); P.v += (v - P.v) * (1 - Math.exp(-dt / (this.st === 'wolny' || this.st === 'poklad' ? 0.06 : 0.12))); P.p.y = P.y; P.p.pod = false; P.sztuczny = Math.hypot(this.v.x, this.v.z) + (this.wPowietrzu ? 1 : 0);
    const f = P.win; f.visible = xr && (f.material.uniforms.uA.value = zak(f.material.uniforms.uA.value + (P.sztuczny > 0.3 ? dt * 3 : -dt * 3), 0, 0.92)) > 0.01; if (f.visible) { f.position.copy(glowa); f.quaternion.copy(Q); }
    // oczy: w wodzie tuż nad powierzchnią, w locie i pod czaszą na wysokości głowy leżącego albo wiszącego ciała
    { const oczy = this.st === 'plywa' ? WOD + 0.36 + Math.max(0, this.gz * 0.4) - P.y : this.st === 'lot' && this.jak === 'lotc' ? 1.12 : this.st === 'spad' ? 1.55 : this.st === 'wspina' ? 1.45 : 1.68, cel = oczy - 1.68; P.dol = (P.dol || 0) + (cel - (P.dol || 0)) * (1 - Math.exp(-dt / 0.18)); } if (this.sam) P.ustaw(xr); return true;
  }
  ster(w, vm) { const P = this.P, m = Math.min(1, Math.hypot(w.przod, w.bok)), l = Math.hypot(w.przod, w.bok) || 1, k = this.kp(), s = Math.sin(k), c = Math.cos(k), v = vm * (w.chod ? m * 0.45 : m), f = w.przod / l * v, b = w.bok / l * v; P.cx = -s * f + c * b; P.cz = -c * f - s * b; return v; }
  obroc(k, dt, wm = 9) { const r = kat(k - this.kc); this.kc = kat(this.kc + zak(r * 9, -wm, wm) * dt); return r; }
  ustawKl(n, t, q = null, lus = false, miekko) { const a = this.kl ||= {}; if (a.n !== n) a.miekko = miekko; a.n = n; a.t = t; a.q = q; a.lus = lus; }

  // po dachach, murach, w płytkiej wodzie i w ogrodach
  wolnyK(dt, w, hx, hz) {
    const P = this.P, p = P.p, wo = this.brodzi || 0, vm = Math.min(w.maks ?? P.maks ?? 4.9, wo > 0.05 ? 3.6 - 2.0 * zak(wo / 1.0) : 9) * (this.lad ? this.lad.v ?? 0.35 : 1); this.ster(w, vm); { const m = Math.min(1, Math.hypot(w.przod, w.bok)), mc = w.chod ? m * 0.55 : m, k0 = Math.hypot(w.przod, w.bok) || 1, v = P.szyb(mc, vm, w.przod / k0, w.bok / k0), l = Math.hypot(P.cx, P.cz) || 1; P.cx *= v / l; P.cz *= v / l; }
    rozped(P, P.cx, P.cz, dt, P.zwaw(this.xr) * (wo > 0.05 ? 0.6 : 1)); this.v.set(P.vx, 0, P.vz); const xp = p.x, zp = p.z, dx = P.vx * dt + hx, dz = P.vz * dt + hz, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)); this.kl = this.lad ? this.lad.kl : null; let F = null; const gora = () => Math.max(P.y, wo > 0.05 ? WOD : -99) + 0.45;
    for (let i = 0; i < n; i++) { const x = p.x, z = p.z; p.x += dx / n; p.z += dz / n; this.kol.wypchnij(p, P.y, 0.27); F = this.kol.podloga(p.x, p.z, gora()); if (F && F.ny < 0.5 && F.y > P.y) { p.x = x; p.z = z; F = this.kol.podloga(x, z, gora()); } if (!F || F.y < P.y - (F.woda ? 1.6 : 0.5)) break; if (!F.woda) P.y0 = F.y; }
    if (dt) P.opor((p.x - xp - dx) / dt, (p.z - zp - dz) / dt, dt); P.krokow += Math.hypot(dx, dz); if (this.st !== 'wolny') return; if (this.lodzie && P.y < WOD + 5) { const b = this.lodzie.podStopami(p.x, p.z, P.y - 0.12, P.y + 0.12); if (b) { this.naPoklad(...b); return; } } if (!F || F.y < P.y - 0.5 && !(F.woda && wo > 0)) { this.spadnij(); return; }
    WOD = poziom(F); if (F.woda) { this.glT = (this.glT || 0) - dt; if (this.glT <= 0) { this.glT = 0.1; this.glC = this.glebia(p.x, p.z); } this.brodzi = wo + (this.glC - wo) * (1 - Math.exp(-dt / 0.25)); if (this.glC > 1.3 && wo < 0.05 && P.y - F.y > 0.35) { this.spadnij(); return; } if (this.brodzi > 1.12) { this.doWody(0.4); return; } P.y += (WOD - this.brodzi - P.y) * (1 - Math.exp(-dt / 0.09)); if (P.v > 0.6) { this.plT = (this.plT || 0) - dt; if (this.plT <= 0) { this.plT = 0.34; this.chlap(p.x, p.z, 0.5); } } return; }
    this.brodzi = 0; P.y += (F.y - P.y) * (1 - Math.exp(-dt / 0.07)); this.nad = 0; this.oddaj();
  }
  // ---------- łodzie ----------
  // przeskok łukiem do łodzi b albo z łodzi na brzeg (cel: funkcja zwracająca { x, y, z })
  hop(cel, po, T = 0.62) { const P = this.P; this.st = 'hop'; this.t = 0; this.lad = null; this.brodzi = 0; this.v.set(0, 0, 0); if (this.xr) { T = 0.04; this.E.mrug?.(); } /* w goglach mrugnięcie zamiast ruszania głową */ this.R = { x: P.p.x, y: P.y, z: P.p.z, cel, po, T }; this.ha.odbicie(); }
  hopK(dt) { const P = this.P, R = this.R, c = R.cel(), u = zak(this.t / R.T), e = u * u * (3 - 2 * u), h = Math.max(0.35, 0.30 + (c.y - R.y) * 0.25); P.vx = P.vz = P.cx = P.cz = 0; P.p.x = R.x + (c.x - R.x) * e; P.p.z = R.z + (c.z - R.z) * e; P.y = R.y + (c.y - R.y) * e + Math.sin(Math.PI * u) * h; if (Math.hypot(c.x - R.x, c.z - R.z) > 0.4) this.obroc(Math.atan2(c.x - R.x, c.z - R.z), dt, 12); this.ustawKl('skokm', 0.20 + 0.53 * u, null, false, 0); this.v.set((c.x - R.x) / R.T, 0, (c.z - R.z) / R.T); if (u >= 1) { this.kl = null; this.v.set(0, 0, 0); R.po(); } }
  doLodzi(b) {
    if (b.ai || b.typ && b.typ !== 'motor') { if (!/^(ziemia|wolny|plywa)$/.test(this.st)) return false; const [u, v] = this.lodzie.lok(b, this.P.p.x, this.P.p.z), m = miejsceNa(dek(b), u, v); if (!m) return false; const zw = this.st === 'plywa'; if (zw) this.plusk(0.5); this.naLodz({ lodz: b, ...m }, zw ? 0.95 : 0.66); return true; }
    return this.zaSter(b);
  }
  zaSter(b) {
    const E = this.E, L = this.lodzie, P = this.P; if (this.st !== 'ziemia' && this.st !== 'wolny' && this.st !== 'plywa' && this.st !== 'poklad') return false; if (this.st === 'poklad') this.zejdz(); const zw = this.st === 'plywa'; if (zw) this.plusk(0.5); L.wez(b); const o = {}; if (this.xr = E.xr()) P.H.set(E.glowa.x, 0, E.glowa.z); this.hop(() => L.ster(b, o), () => { this.st = 'lodz'; this.vb = null; this.t = 0; this.ox = this.oz = 0; this.bk = b.k; if (this.xr) { const h = E.przod(); P.k = -b.k - Math.PI / 2 - Math.atan2(-h.x, -h.z); } this.pk = undefined; this.bez = 9; this.ha.odbicie(); E.bron?.graj('upadek', 0.25, 0.8, P.p); b.vr += 0.35; for (const r of E.rece) E.puls(r, 0.4, 60); E.podpowiedz(opisLodzi(E.xr(), E.dotyk, E.kier?.()?.wl), 11000); }, zw ? 0.95 : 0.62); return true;
  }
  lodzK(dt, w, hx, hz) {
    const P = this.P, L = this.lodzie, b = L.w, E = this.E; if (!b) { this.spadnij(); return; } L.krok(dt, zak(w.przod, -1, 1), zak(w.bok, -1, 1)); this.krokL = true; const dk = kat(b.k - this.bk); this.bk = b.k; P.k -= dk; const xr = this.xr;
    // kamera sama wraca za łódź, gdy gracz chwilę się nie rozgląda
    if (!xr) { if (this.pk !== undefined && Math.abs(kat(P.k + dk - this.pk)) > 1e-4) this.bez = 0; else this.bez += dt; if (this.bez > 1.4 && Math.abs(b.u || 0) > 1.5) { P.k += kat(-b.k - Math.PI / 2 - P.k) * (1 - Math.exp(-dt / 0.7)); P.po += (-0.06 - P.po) * (1 - Math.exp(-dt / 1.2)); } this.pk = P.k; }
    else { const c = Math.cos(b.k), s = Math.sin(b.k); this.ox = zak(this.ox + hx * c + hz * s, -0.35, 0.25); this.oz = zak(this.oz - hx * s + hz * c, -0.6, 0.6); }
    const o = L.ster(b, this._o ||= {}, this.ox, this.oz); P.p.x = o.x; P.p.z = o.z; P.y = o.y; P.vx = P.vz = P.cx = P.cz = 0; this.kc = Math.PI / 2 - b.k; this.kl = null; this.nad = 0; this.v.set(0, 0, 0); P.kamA = { d: 9.2, h: 1.5 };
  }
  // ---------- na pokładzie: gracz stoi i chodzi w układzie łodzi, a ona go niesie ----------
  naLodz(m, T = 0.7) { if (this.xr = this.E.xr()) this.P.H.set(this.E.glowa.x, 0, this.E.glowa.z); this.hop(() => swiat(m.lodz, m.u, m.v, m.h, this._h ||= {}), () => { this.naPoklad(m.lodz, m.u, m.v, m.h); this.ha.odbicie(); this.E.bron?.graj('upadek', 0.25, 0.8, this.P.p); if (m.lodz.typ !== 'statek') m.lodz.vr += 0.3; for (const r of this.E.rece) this.E.puls(r, 0.4, 60); }, T); }
  naPoklad(b, u, v, h) { const P = this.P, E = this.E; this.st = 'poklad'; this.bp = b; this.lodzie.pas = b; this.po = { u, v, h }; this.bk = b.k; this.t = 0; this.kl = null; this.lad = null; this.brodzi = 0; this.nad = 0; this.vb = null; this.zSmig = false; this.v.set(0, 0, 0); P.vx = P.vz = 0; macierz(b); if (!this.bylP) { this.bylP = true; E.podpowiedz(opisPokladu(E.xr(), E.dotyk, E.roz?.()), 10000); } }
  zejdz() { const b = this.bp; if (b) { b.luz = Math.max(b.luz || 0, 12); this.lodzie.pas = null; this.lodzOst = b; } this.bp = null; this.P.kamA = null; return b; }
  // dokąd można przeskoczyć z pokładu w stronę patrzenia albo ruchu: inna łódź albo brzeg
  celSkoku() { const L = this.lodzie, b = this.bp, p = this.P.p, [dx, dz] = this.kier(), m = L.doSkoku(p, dx, dz, b); if (m) return m; if (Math.hypot(b.vx, b.vz) > 5) return null; const q = b.typ && b.typ !== 'motor' ? null : L.brzeg(b, 3.4, p); if (!q) return null; const ex = q[0] - p.x, ez = q[2] - p.z, l = Math.hypot(ex, ez) || 1; return (ex * dx + ez * dz) / l > 0.2 ? { brzeg: q } : null; }
  // co robi F, przycisk na ekranie albo A w goglach: ster, przeskok na inną łódź, na brzeg
  opcja() { const b = this.bp; if (!b) return null; const motor = !b.typ || b.typ === 'motor', o = this.po; if (motor && Math.hypot(o.u - STER_U, o.v) < 1.05) return { ster: b }; const c = this.celSkoku(); return c || (motor ? { ster: b } : null); }
  zrob(c) {
    const b = this.bp; if (!c || !b) return false; if (c.ster) { this.zaSter(b); return true; }
    this.zejdz(); if (c.lodz) { this.naLodz(c, 0.78); return true; } const m = c.brzeg; if (!b.ai) { b.vx = b.vz = b.w = b.moc = 0; b.org = [b.x, b.z, b.k]; b.cuma = true; /* zacumowana, nie odpłynie */ } this.hop(() => ({ x: m[0], y: m[1], z: m[2] }), () => { this.st = 'wolny'; this.t = 0; this.oddaj(); }, 0.75); return true;
  }
  skokZPokladu() { const c = this.celSkoku(); if (c) { this.zrob(c); return; } if (!this.wyb) this.zamach(); }
  pokladK(dt, w, hx, hz) {
    const P = this.P, b = this.bp, L = this.lodzie; if (!b) { this.spadnij(); return; } const D = dek(b), o = this.po; L.krok(dt); this.krokL = true; const dk = kat(b.k - this.bk); this.bk = b.k; P.k -= dk; { const c = Math.cos(dk), s = Math.sin(dk); for (const [i, j] of [['vx', 'vz'], ['ax', 'az']]) { const x = P[i], z = P[j]; P[i] = c * x - s * z; P[j] = s * x + c * z; } }
    // po upadku na prawach fizyki postać mogła wstać gdzie indziej
    { if (this.byloLezy) { this.byloLezy = false; const [u, v] = L.lok(b, P.p.x, P.p.z); if (Math.abs(u) > D.l || Math.abs(v) > szer(D, u) + 0.4) { this.zejdz(); this.spadnij(); return; } o.u = u; o.v = v; } }
    this.ster(w, Math.min(w.maks ?? P.maks ?? 4.9, D.l > 8 ? 3.4 : 2.1)); rozped(P, P.cx, P.cz, dt, P.zwaw(this.xr));
    const c = Math.cos(b.k), s = Math.sin(b.k), wx = P.vx * dt + hx, wz = P.vz * dt + hz, du = c * wx + s * wz, dv = -s * wx + c * wz, n = Math.max(1, Math.ceil(Math.hypot(du, dv) / 0.1)), u0 = o.u, v0 = o.v; for (let i = 0; i < n; i++) { const a = o.u, e = o.v; o.u += du / n; o.v += dv / n; odsun(D, o, o.h); for (const q of b.zal || []) { const p = q.c.poz, x = o.u - p.x, z = o.v - p.z, d = Math.hypot(x, z); if (Math.abs(p.y - o.h) < 1 && d < 0.36 && d > 1e-3) { o.u += x / d * (0.36 - d); o.v += z / d * (0.36 - d); } } wBurtach(D, o); const h = wierzch(D, o.u, o.v, o.h); if (h === null || h < o.h - 0.62) { o.u = a; o.v = e; break; } this.hc = h; }
    if (this.hc === undefined || Math.abs(this.hc - o.h) > 1) this.hc = wierzch(D, o.u, o.v, o.h) ?? o.h; o.h += (this.hc - o.h) * (1 - Math.exp(-dt / 0.07)); const lu = dt ? (o.u - u0) / dt : 0, lv = dt ? (o.v - v0) / dt : 0; this.v.set(c * lu - s * lv, 0, s * lu + c * lv); P.krokow += Math.hypot(o.u - u0, o.v - v0); const q = swiat(b, o.u, o.v, o.h, this._p ||= {}); P.p.x = q.x; P.p.z = q.z; P.y = q.y; macierz(b); this.kc = P.k + PI_; this.kl = null; this.nad = 0; P.kamA = { d: P.naCel || P.ads > 0.1 ? Math.min(3.3, D.kam) : D.kam, h: 0.15 };
  }
  // postać w układzie łodzi, dla ludzie.figura
  figP() { const P = this.P, b = this.bp, o = this.po, c = Math.cos(b.k), s = Math.sin(b.k), l = (x, z) => [c * x + s * z, -s * x + c * z], f = Math.min(1, P.v / (Math.hypot(P.vx, P.vz) || 1)), [vx, vz] = l(P.vx * f, P.vz * f), [cx, cz] = l(P.cx || 0, P.cz || 0), [ax, az] = l(P.ax, P.az), D = dek(b); return { M: b.M, bk: b.k, ax, az, ug: P.ug, x: o.u, y: o.h, z: o.v, vx, vz, cx, cz, k: P.k + b.k, tau: P.tau, grunt: (u, v) => wierzch(D, u, v, o.h, 0.35) ?? o.h }; }
  // puszczenie steru: gracz zostaje w łodzi, a ona płynie dalej rozpędem
  zLodzi() { const L = this.lodzie, b = L.w; if (this.st !== 'lodz' || !b) return; L.pusc(); b.moc = 0; this.P.po = zak(this.P.po, -0.5, 0.3); const p = { u: STER_U + (this.ox || 0), v: this.oz || 0 }; odsun(dek(b), p, 0.3); this.naPoklad(b, p.u, p.v, 0.30); }
  // z powrotem na chodnik: dalej prowadzi pieszo.js
  oddaj() { const P = this.P, u = this.E.ulice, p = P.p; if (this.st !== 'wolny') return; for (const pod of [false, true]) { if (pod && !u.pietro(p.x, p.z)) continue; if (u.odl(p.x, p.z, pod) > 0.33 && Math.abs(u.podl(p.x, p.z, pod) - P.y) < 0.28) { this.st = 'ziemia'; p.pod = pod; P.dol = 0; this.brodzi = 0; return; } } }
  spadnij() { const P = this.P; this.st = 'lot'; this.jak = 'krok'; this.t = 0; this.y0 = P.y; this.v.set(P.vx, 0, P.vz); this.TA = 0.5; this.brodzi = 0; this.lad = null; this.kl = null; this.q.identity(); }
  // ze zwykłego chodzenia do wody na plaży i przy niskim brzegu
  brzeg(dt) { const P = this.P, l = Math.hypot(P.cx || 0, P.cz || 0), ex = P.p.x - (this.bx ?? P.p.x), ez = P.p.z - (this.bz ?? P.p.z); this.bx = P.p.x; this.bz = P.p.z; if (l < 0.8 || P.y > WOD + 1.3 || (ex * P.cx + ez * P.cz) / l > l * dt * 0.8) { this.pcha = 0; return; } this.pcha += dt; if (this.pcha < 0.12) return; this.pcha = 0; const dx = P.cx / l, dz = P.cz / l; for (const s of [0.6, 1.1, 1.7]) { const F = this.kol.podloga(P.p.x + dx * s, P.p.z + dz * s, P.y + 0.45); if (!F || F.y < P.y - (F.woda ? 1.05 : 0.75)) return; if (F.woda) { this.st = 'wolny'; this.brodzi = 0; this.glT = 0; return; } } }
  // głębokość wody: przy łagodnym brzegu rośnie powoli, przy nabrzeżu od razu jest głęboko
  glebia(x, z) { for (const r of [0.6, 1.2, 2, 3, 4]) for (let i = 0; i < 8; i++) { const a = i * 0.7854, F = this.kol.dno(x + Math.cos(a) * r, z + Math.sin(a) * r, WOD + 0.7); if (F && !F.woda && F.y < WOD + 0.55) return 0.12 + r * 0.33; } return 2; }

  // ---------- w powietrzu ----------
  lotK(dt, w, hx, hz) {
    const P = this.P, p = P.p, v = this.v, E = this.E; const szyb = v.y < -9 || this.jak === 'lotc'; this.ster(w, szyb ? 13 : 4.2);
    if (this.jak === 'nur') v.multiplyScalar(1); else if (szyb) { const g = 1 - Math.exp(-dt / 1.6); v.x += (P.cx - v.x) * g; v.z += (P.cz - v.z) * g; } else { const c = Math.hypot(P.cx, P.cz), bx = this.vb?.x || 0, bz = this.vb?.z || 0; if (c > 0.3) { let x = v.x - bx, z = v.z - bz; const s0 = Math.hypot(x, z), m = Math.max(this.v0 ?? 1.9, s0), a = Math.min(1, 3.2 * dt / (Math.hypot(P.cx - x, P.cz - z) || 1)); x += (P.cx - x) * a; z += (P.cz - z) * a; const s = Math.hypot(x, z), q = s > m ? m / s : 1; v.x = x * q + bx; v.z = z * q + bz; } }
    v.y -= G * dt; if (v.y < 0) { const op = G / (this.jak === 'lotc' ? 46 : 54) ** 2; v.y += op * v.y * v.y * dt; } P.vx = v.x; P.vz = v.z; const yp = P.y; let dx = v.x * dt + hx, dz = v.z * dt + hz, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14)), sc = null; let dy = v.y * dt;
    if (dy > 0) { const s = this.kol.strop(p.x, p.z, P.y + 1.5, P.y + 1.85 + dy); if (s) { dy = Math.max(0, s - P.y - 1.85); v.y = Math.min(v.y, 0); } } P.y += dy; for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; const q = this.kol.wypchnij(p, P.y, 0.27, 0.32); if (q) { sc = q; const o = v.x * q.x + v.z * q.z; if (o < 0) { v.x -= q.x * o; v.z -= q.z * o; dx = v.x * dt; dz = v.z * dt; } } }
    if (v.y <= 0.5 && this.lodzie) { const b = this.lodzie.podStopami(p.x, p.z, P.y, Math.max(yp, P.y)); if (b) { this.ladNaPokladzie(b, -v.y); return; } } const F = this.pod(yp); this.nad = F ? P.y - F.y : 99; const wod = F?.woda; if (F && (wod ? P.y + 0.45 <= F.y : P.y <= F.y + 0.005) && v.y <= 0.5) { if (wod) { if (this.nad < -3) P.y = F.y - 0.5; this.doWody(-v.y); } else if (F.ny < 0.42) { v.x += (los() - 0.5) * 2; P.y = F.y + 0.01; v.y = Math.max(v.y, -3); } else this.laduj(F.y, -v.y); return; }
    // chwyt krawędzi: ktoś skacze na ścianę i sięga jej szczytu
    if (sc && v.y < 2.6 && v.y > -9 && this.jak !== 'nur') { const l = Math.hypot(P.cx, P.cz); if (l > 0.4 && (P.cx * sc.x + P.cz * sc.z) / l < -0.45) { const W = this.kol.profil(p.x, p.z, -sc.x, -sc.z, P.y, 1.2), i0 = W.findIndex((b) => b.h > P.y + 0.42), e = i0 >= 0 && this.krawedz(W, i0, P.y, 2.05); if (e) { this.wespnij(-sc.x, -sc.z, e.s, e.y); return; } } }
    // jaka poza
    const spada = this.y0 - P.y; if (this.jak !== 'nur' && this.jak !== 'lotc' && this.jak !== 'spada' && (spada > 1.3 || this.jak === 'krok' && this.t > 0.22)) this.jak = 'spada'; if (this.jak === 'spada' && this.nad > 26 && v.y < -7) this.jak = 'lotc'; if (this.jak === 'lotc' && this.nad < 9) this.jak = 'spada'; const vx = v.x - (this.vb?.x || 0), vz = v.z - (this.vb?.z || 0), pr = Math.hypot(vx, vz);
    if (this.jak === 'nur') { const c = Math.acos(zak(v.y / (v.length() || 1), -1, 1)) * zak(this.t * 5); this.kat += (Math.min(c, 2.75) - this.kat) * (1 - Math.exp(-dt / 0.10)); this.ustawKl('nur', 0, _q1.setFromAxisAngle(OX, this.kat), false, 0.2); }
    else if (this.jak === 'lotc') { const r = kat(this.kp() + Math.PI - this.kc); this.kc = kat(this.kc + zak(r * 1.6, -1.6, 1.6) * dt); const po = zak(w.przod, -1, 1) * 0.30, pr2 = zak(r * 0.6 - w.bok * 0.4, -0.5, 0.5); this.q.slerp(_q.setFromAxisAngle(OX, po).multiply(_q1.setFromAxisAngle(OZ, pr2)), 1 - Math.exp(-dt / 0.3)); this.ustawKl('lotc', this.t, this.q, false, 0.9); }
    else { if (pr > 0.8) this.obroc(Math.atan2(vx, vz), dt, 4); if (this.jak === 'spada' || this.jak === 'krok') this.ustawKl('spada', this.t + 0.2, null, false, 0.6); else { const u = zak(this.t / (this.TA || 0.8)); this.ustawKl(this.jak === 'skokb' ? 'sus' : this.jak, this.jak === 'skokb' ? u : 0.20 + 0.53 * u, null, false, 0); } }
    this.ha.wiatr(zak((-v.y - 7) / 36)); const szybko = -v.y; if (this.nad > 10 && szybko > 14 && UST.tryb !== 'rozwalka' && this.nad < Math.max(46, szybko * 1.7)) { this.otworz(); E.podpowiedz(J('Spadochron otworzył się sam. Wcześniej otworzysz go tym samym przyciskiem co skok.', 'The parachute opened by itself. You can open it earlier with the jump button.'), 7000); } if (this.jak !== 'nur') P.kamA = { d: this.jak === 'lotc' ? 4.6 : 3.6 };
  }
  // co jest pod spadającą postacią; yp: wysokość przed tym krokiem. Tafla wody liczy się także wtedy, gdy nogi są już pod nią, a pod mapę nie da się wypaść
  pod(yp) {
    const P = this.P, p = P.p, F = this.kol.podloga(p.x, p.z, Math.max(yp, P.y) + 0.30, 0.12); if (F && F.y > P.y - 0.4) return F; if (P.y < WOD + 0.1) { const w = this.kol.dno(p.x, p.z, WOD + 0.5); if (w?.woda) return { y: w.y, woda: true, ny: 1 }; } if (F) return F; const g = this.E.lot.grunt(p.x, p.z); return P.y < g + 0.3 ? { y: g, woda: g < 14.25, ny: 1 } : null;
  }
  ladNaPokladzie([b, u, w, h], vu) { const E = this.E; if (vu * vu / (2 * G) > 4.6) { this.vb = null; const q = swiat(b, u, w, h); this.laduj(q.y, vu); if (this.st === 'wolny' && !E.bojka()?.zajety) this.naPoklad(b, u, w, h); return; } E.bron?.graj('upadek', zak(0.2 + vu * 0.05), 1.0, this.P.p); if (b.typ !== 'statek') { b.vr += zak(vu * 0.06, 0, 0.5) * Math.sign(w || 1); b.vp -= vu * 0.02 * Math.sign(u); } for (const o of E.rece) E.puls(o, 0.4, 70); const x = this.v.x - b.vx, z = this.v.z - b.vz; this.naPoklad(b, u, w, h); this.P.vx = x * 0.6; this.P.vz = z * 0.6; this.P.ax = this.P.az = 0; if (!this.xr) this.P.uderz(vu); }
  laduj(y, vu) {
    const P = this.P, E = this.E, h = vu * vu / (2 * G), pr = Math.hypot(this.v.x, this.v.z), bylo = this.jak; P.y = y; P.ax = P.az = 0; if (!this.xr) P.uderz(vu); { const m = 1 - zak(vu * 0.035, 0, 0.35); P.vx = this.v.x * m; P.vz = this.v.z * m; } this.st = 'wolny'; this.vb = null; this.brodzi = 0; this.kl = null; this.q.identity(); this.nad = 0; this.zSmig = false; E.bron?.graj('upadek', zak(0.15 + h * 0.07), 1.1, P.p); if (h > 1.4) this.pyl(P.p.x, y, P.p.z, zak(h / 6, 0.3, 1.4)); for (const o of E.rece) E.puls(o, zak(0.2 + h * 0.08), 50 + h * 8); if (!E.xr() && h > 1.2) navigator.vibrate?.(Math.round(20 + h * 8)); if (h > 2) E.wstrzas?.(zak(h / 14, 0, 0.8));
    if (h > 9.5) { const b = E.bojka(); if (b) { this.P.vx = this.P.vz = 0; const V2 = V(this.v.x * 0.5, 0.5, this.v.z * 0.5); if (UST.tryb === 'rozwalka' && !UST.niesm) { b.zran((h - 5) * 9, this.v.x || 0.1, this.v.z, true); } if (!b.zajety) { b.lezyT = 2.8; b.kLez = this.kc; b.padnij({ zat: 0, ton: 0.5, v: V2 }); } E.podpowiedz(J('Za wysoko na taki skok. Nad ziemią możesz otworzyć spadochron tym samym przyciskiem.', 'Too high for that jump. In the air you can open the parachute with the same button.'), 6000); } return; }
    if (h > 4.6 && UST.tryb === 'rozwalka') E.bojka()?.zran((h - 4) * 6, this.v.x, this.v.z, true); if (h > 2.6 && pr > 1.6) { this.lad = { t: 0, T: 1.75, stop: 1.15, v: 0.75, kl: { n: 'przewrot', t: 0, miekko: 0.2 } }; } else if (h > 1.15 || bylo === 'spada') { this.lad = { t: 0, T: 0.95 + zak(h / 8, 0, 0.3), stop: 0.22 + zak(h * 0.06, 0, 0.5), v: 0.3, kl: { n: 'laduje', t: 0, miekko: 0 } }; } else if (pr < 1.2 && bylo === 'skokm') this.lad = { t: 0, T: 0.7, stop: 0.10, v: 0.7, kl: { n: 'skokm', t: 0.73, t0: 0.73 } }; this.oddaj(); }

  // ---------- przeskok i wspinanie ----------
  przezK(dt) {
    const R = this.R, P = this.P; R.v0 += (R.v - R.v0) * (1 - Math.exp(-dt / 0.14)); R.s += R.v0 * dt; const { s, a, b, c, d } = R; P.p.x = R.x + R.dx * s; P.p.z = R.z + R.dz * s; this.v.set(R.dx * R.v0, 0, R.dz * R.v0); P.vx = P.cx = this.v.x; P.vz = P.cz = this.v.z; const nizej = R.y1 < R.y - 0.6; if (s < a) { this.kl = null; return; } const y1 = nizej ? R.yt - 0.2 : R.y1; P.y = s < b ? R.y + (R.yt - R.y) * gl((s - a) / Math.max(0.1, b - a)) : s < c ? R.yt : R.yt + (y1 - R.yt) * ((s - c) / Math.max(0.1, d - c)) ** 1.6;
    if (R.nisko) this.ustawKl('sus', zak((s - a) / (d - a)), null, false, 0); else this.ustawKl('przez', zak((s - R.sc + 0.95) / 2.05) * 0.8, null, R.lus, 0.1); if (nizej && s > c + 0.15) { this.st = 'lot'; this.jak = 'spada'; this.t = 0; this.y0 = P.y; this.v.multiplyScalar(0.7); this.TA = 0.5; return; }
    if (s >= d) { this.kl = null; this.st = 'wolny'; const F = this.kol.podloga(P.p.x, P.p.z, P.y + 0.45); if (!F || F.y < P.y - 0.5) { this.spadnij(); return; } this.kol.wypchnij(P.p, P.y, 0.27); this.oddaj(); }
  }
  wspinaK(dt) {
    const R = this.R, P = this.P, p = P.p; P.vx = P.vz = 0; P.cx = P.cz = 0; if (this.t < R.T) { const u = gl(this.t / R.T); p.x = R.x0 + (R.x - R.x0) * u; p.z = R.z0 + (R.z - R.z0) * u; P.y = R.y0 + (R.y - R.y0) * u; this.ustawKl('wspina', R.u * T_WSP, null, false, 0.15); return; }
    R.u = Math.min(1, R.u + dt / 1.15); const [y, z] = wsp(R.u); p.x = R.ex + R.dx * z; p.z = R.ez + R.dz * z; P.y = R.ey + y; this.ustawKl('wspina', R.u * T_WSP); if (R.u < 1) return; this.kl = null; const F = this.kol.podloga(p.x, p.z, P.y + 0.45, 0.22); if (!F || F.y < P.y - 0.5 || F.woda) { P.vx = R.dx * 1.6; P.vz = R.dz * 1.6; this.spadnij(); this.v.y = 1.2; return; } P.y = F.y; this.st = 'wolny'; this.v.set(0, 0, 0); this.oddaj();
  }

  // ---------- woda ----------
  doWody(vu) { const P = this.P; WOD = poziom(this.kol.dno(P.p.x, P.p.z, P.y + 1.2)); if (vu > 1.5) this.plusk(zak(vu / 9, 0.25, 1.6)); this.st = 'plywa'; this.vb = null; const y = P.y + W93 - WOD; this.gz = zak(y + 0.4, -1.4, 0.3); this.vgz = -Math.min(5.5, vu * 0.42); this.hz = 0.45; this.stT = -9; this.kl = null; this.q.identity(); this.brodzi = 0; this.wy = 0; this.lad = null; this.v.multiplyScalar(0.35); this.v.y = 0; this.zSmig = false; this.t = 0; this.nad = 0; if (!this.bylaW) { this.bylaW = true; this.E.podpowiedz(this.E.xr() ? J('Płyniesz: lewa gałka. Do brzegu: podpłyń przodem i naciśnij X.', 'You are swimming: left stick. To get out swim up to the edge and press X.') : this.E.dotyk ? J('Płyniesz lewym krążkiem. Przy nabrzeżu naciśnij WYJDŹ.', 'Swim with the left pad. At the edge press CLIMB OUT.') : J('Płyniesz: W/A/S/D. Przy nabrzeżu Spacja wychodzi z wody.', 'You are swimming: W/A/S/D. At the edge Space climbs out.'), 7000); } }
  plywaK(dt, w, hx, hz) {
    const P = this.P, p = P.p, v = this.v, g = 1 - Math.exp(-dt / 0.55); this.ster(w, 2.0); v.x += (P.cx - v.x) * g; v.z += (P.cz - v.z) * g; const pr = Math.hypot(v.x, v.z), kraul = this.kr = pr > (this.kr ? 0.35 : 0.65); P.vx = v.x; P.vz = v.z; this.vgz += (-this.gz * 16 - this.vgz * 3.4) * dt; this.gz += this.vgz * dt;
    const dx = v.x * dt + hx, dz = v.z * dt + hz, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)), sx = p.x, sz = p.z; let F = null, st = false; for (let i = 0; i < n; i++) { const x = p.x, z = p.z; for (const [a, b] of [[dx / n, dz / n], [dx / n, 0], [0, dz / n]]) { p.x = x + a; p.z = z + b; const q = this.kol.wypchnij(p, WOD - 0.35, 0.30, 0.42, 1.0); F = this.kol.dno(p.x, p.z, WOD + 0.75); if (q) st = true; if (F && (F.woda || F.y < WOD + 0.45)) break; st = true; p.x = x; p.z = z; F = null; } } if (st && dt > 0) { v.x = (p.x - sx - hx) / dt; v.z = (p.z - sz - hz) / dt; }
    if (F?.woda) WOD += (poziom(F) - WOD) * (1 - Math.exp(-dt / 0.25)); if (F && !F.woda) { P.y = Math.max(F.y, WOD - 1); this.st = 'wolny'; this.kl = null; this.brodzi = 0.3; return; } this.glT = (this.glT || 0) - dt; if (this.glT <= 0) { this.glT = 0.12; const gb = this.glebia(p.x, p.z); if (gb < 0.95 && this.t > 0.6) { this.st = 'wolny'; this.brodzi = 1.0; this.glC = gb; this.kl = null; P.y = WOD - 1.0; return; } }
    // gdy gracz napiera na brzeg, postać sama się na niego wspina
    if (st) this.stT = this.t; { const c = Math.hypot(P.cx, P.cz); this.wy = c > 0.8 && this.t - (this.stT ?? -9) < 0.4 && (v.x * P.cx + v.z * P.cz) / c < 0.9 ? (this.wy || 0) + dt : 0; } if (this.wy > 0.7) { this.wy = 0; if (this.wyjdz(false)) return; }
    if (pr > 0.3) this.obroc(Math.atan2(v.x, v.z), dt, 2.6); else this.obroc(this.kp() + Math.PI, dt, 1.6); this.fz = (this.fz || 0) + dt * (kraul ? zak(pr / 1.75, 0.6, 1.15) : 1); this.hz += ((kraul ? 0.01 : 0.50) - this.hz) * (1 - Math.exp(-dt / 0.35)); P.y = WOD - W93 - this.hz + this.gz + Math.sin(this.E.czas() * 1.7) * 0.025; this.ustawKl(kraul ? 'kraul' : 'trzyma', this.fz, null, false, 0.8); this.plT = (this.plT || 0) - dt; if (this.plT <= 0) { const s = Math.sin(this.kc), c = Math.cos(this.kc); if (kraul) { this.plT = 0.33; this.nog = -(this.nog || 1); this.chlap(p.x - s * 0.95 + c * 0.12 * this.nog, p.z - c * 0.95 - s * 0.12 * this.nog, 0.45); this.wo.krople(p.x + s * 0.75 + c * 0.24 * this.nog, p.z + c * 0.75 - s * 0.24 * this.nog, 7, 0.9, 0.4, 0.018, 0.08, s * 0.5, c * 0.5); this.wo.krag(p.x + s * 0.3, p.z + c * 0.3, 0.8, 1.5, 0.4); this.ha.plusk(0.10 + los() * 0.05); } else { this.plT = 0.9; this.wo.krag(p.x, p.z, 0.85, 1.9, 0.45); } }
  }
  plusk(sila) { const p = this.P.p; this.ha.plusk(zak(sila)); this.wo.duzy(p.x, p.z, sila); }
  chlap(x, z, s, kx = 0, kz = 0) { this.wo.krople(x, z, Math.round(6 + 14 * s), 0.9 + s, 0.5, 0.022, 0.12, kx, kz); this.wo.krag(x, z, 0.5 + s * 0.6, 1.3, 0.55 * s + 0.25); }
  pyl(x, y, z, s) { const fx = this.E.bron?.fx; if (fx) for (let i = 0; i < 4; i++) { const a = i * 1.57 + los(); fx.pyl(_a.set(x + Math.cos(a) * 0.3, y + 0.05, z + Math.sin(a) * 0.3), _b.set(Math.cos(a), 0.35, Math.sin(a)), [0.30, 0.28, 0.25], s * 0.7); } }

  // ---------- spadochron ----------
  spadK(dt, w, hx, hz) {
    const P = this.P, p = P.p, v = this.v, o = zak((this.t - 0.35) / 1.0), otw = gl(o); if (!this.xr) P.k -= w.bok * dt * 1.0; const cel = this.kp() + Math.PI, r = kat(cel - this.hk), wk = zak(r * 1.5, -1.15, 1.15) * otw; this.hk = kat(this.hk + wk * dt); this.kc = this.hk; const ham = zak(-w.przod), gaz = zak(w.przod), pr = (6.6 + gaz * 3.0 - ham * 4.4) * otw, op = -(4.9 + gaz * 1.6 - ham * 1.7 + Math.abs(wk) * 0.8);
    const s = Math.sin(this.hk), c = Math.cos(this.hk), gh = 1 - Math.exp(-dt / 0.9); v.x += (s * pr - v.x) * gh; v.z += (c * pr - v.z) * gh; if (o <= 0) v.y -= G * dt * 0.7; else v.y += (op - v.y) * (1 - Math.exp(-dt / (0.35 + 0.5 * (1 - o))));
    // ciało buja się pod czaszą
    const cp = zak(-wk * 0.42, -0.5, 0.5), cq = -0.10 * gaz + 0.22 * ham + (o < 1 ? 0.5 * Math.sin(this.t * 5) * (1 - o) : 0); this.vprz += ((cp - this.prz) * 7 - this.vprz * 1.7) * dt; this.prz += this.vprz * dt; this.vpoch += ((cq - this.poch) * 7 - this.vpoch * 1.7) * dt; this.poch += this.vpoch * dt; this.q.setFromAxisAngle(OX, -this.poch).multiply(_q1.setFromAxisAngle(OZ, this.prz)); this.ustawKl('spad', this.t, this.q, false, 0.8);
    P.vx = v.x; P.vz = v.z; const yp = P.y; P.y += v.y * dt; const dx = v.x * dt + hx, dz = v.z * dt + hz, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14)); for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; const q = this.kol.wypchnij(p, P.y, 0.30, 0.30); if (q) { const d = v.x * q.x + v.z * q.z; if (d < 0) { v.x -= q.x * d * 1.4; v.z -= q.z * d * 1.4; } } } const F = this.pod(yp); this.nad = F ? P.y - F.y : 99; this.ha.wiatr(0.10 + 0.12 * gaz + zak((-v.y - 8) / 40)); P.kamA = { d: 3.6 + 7.4 * otw, h: 2.3 * otw }; 
    if (F && P.y <= F.y + (F.woda ? -0.45 : 0.005)) { this.czasza.pusc(); this.ha.wiatr(0); P.kamA = null; if (F.woda) this.doWody(3.2); else { this.jak = 'spada'; const vu = zak(-v.y, 1, 30), sz = Math.hypot(v.x, v.z); v.multiplyScalar(0.5); this.laduj(F.y, vu > 9 ? vu : 3.4); if (vu <= 9) { P.vx = v.x; P.vz = v.z; this.lad = { t: 0, T: 1.0, stop: 0.45, v: sz > 4 ? 0.6 : 0.3, kl: { n: 'laduje', t: 0, miekko: 0.2 } }; } } }
  }
  // upadek na prawach fizyki: ciało toczy się samo (bojka.js), a po wstaniu postać stoi tam, gdzie skończyła
  lezy(dt) { this.byloLezy = true; const P = this.P, F = this.kol.podloga(P.p.x, P.p.z, P.y + 0.6); this.kl = null; if (F && !F.woda) P.y += (F.y - P.y) * (1 - Math.exp(-dt / 0.12)); else if (F?.woda) { const b = this.E.bojka(); if (b.bz) { b.bz = null; b.lezyT = 0.01; } this.doWody(4); } P.vx = P.vz = P.cx = P.cz = 0; P.p.y = P.y; P.dol = 0; P.kamA = null; P.ustaw(this.xr); }

  // postać widoczna z tyłu: { akro, kc } albo null, gdy prowadzi ją zwykły chód
  dane() { if (this.st === 'poklad') return null; if (this.wyb && !this.wyb.b && !this.xr) { const k = this.klW ||= { n: 'skokm', miekko: 0 }; k.t = 0.02 + 0.18 * zak(this.wyb.t / this.wyb.T); return { akro: k, kc: null }; } const a = this.lad ? Object.assign(this.lad.kl, { t: (this.lad.kl.t0 || 0) + this.lad.t }) : this.st === 'ziemia' || this.st === 'wolny' ? null : this.kl; return a ? { akro: a, kc: this.lad && !this.sam ? null : this.kc } : null; }
  // kamera z tyłu: jak daleko można się odsunąć od punktu a w stronę d
  daleko(a, d, L) {
    let m = this.kol.promien(a, d, L + 0.35) - 0.35; if (this.bp && this.bp.typ && this.bp.typ !== 'motor') { const b = this.bp, B = dek(b).B; for (let q = 0.3; q <= m; q += 0.25) { const [u, v] = this.lodzie.lok(b, a.x + d.x * q, a.z + d.z * q), y = a.y + d.y * q - b.y; if (B.some((f) => f[5] - f[4] > 0.7 && u > f[0] - 0.15 && u < f[1] + 0.15 && v > f[2] - 0.15 && v < f[3] + 0.15 && y > f[4] && y < f[5] + 0.1)) { m = q - 0.25; break; } } } for (let q = 0.4; q <= m; q += 0.3) { const x = a.x + d.x * q, y = a.y + d.y * q, z = a.z + d.z * q, F = this.kol.dno(x, z, y); if (!F) { m = q - 0.4; break; } /* pod ziemią za nabrzeżem */ if (F.woda && y < WOD + 0.18) { m = q - 0.3; break; } }
    if (this.st === 'plywa' || this.jak === 'nur' && this.st === 'lot') { this.wzn = zak((this.wzn || 0) + (m < Math.min(L, 2.6) ? 0.10 : -0.02), 0, 3.2); this.P.kamA = { d: 3.6, h: 0.35 + this.wzn, dol: true }; } else this.wzn = 0; return Math.max(0.5, m);      // przy brzegu kamera wznosi się nad krawędź
  }
  rysuj(dt) { this.czasza.krok(dt, this); }      // po ułożeniu postaci, żeby plecak i czasza nie zostawały klatkę w tyle
  napis() { return this.st === 'spad' || this.st === 'lodz' || this.st === 'hop' ? '' : this.st === 'poklad' ? this.cs ? J('PRZE-SKOK', 'HOP') : J('SKOK', 'JUMP') : this.st === 'plywa' ? J('WYJDŹ', 'CLIMB OUT') : this.st === 'lot' && this.nad > 14 ? J('SPADO-CHRON', 'CHUTE') : J('SKOK', 'JUMP'); }
}
