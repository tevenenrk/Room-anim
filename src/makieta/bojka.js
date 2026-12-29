import * as THREE from 'three';
import { RUCHY, noweCele, celeRuchu, mieszajCele, GARDA } from '../ludzie/ruchy.js';
import { kat, dojdz } from '../ludzie/cialo.js';
import { U } from './swiatlo.js';
import { J } from '../jezyk.js';

// Bójki w trybie „Rozwałka”: ciosy gracza (przyciski albo prawdziwe ręce w goglach), a zaatakowany przechodzień ucieka albo się bije. Ruchy i decyzje z repozytorium vr-brainstorm (src/arena/zbir.js, src/arena/walka.js).
// Bez krwi: ciosy odrzucają głowę i tułów, a pokonany przewraca się, po chwili wstaje i odchodzi.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), los = Math.random, rnd = (a, b) => a + los() * (b - a);
const _a = V(), _b = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// serie gracza i przechodniów: [ruchy, najbliżej, najdalej, waga]
const SERIE = [['prosty_l', 'prosty_p', 'sierpowy', 'podbrodkowy'], ['prosty_l', 'prosty_p', 'kop_przod'], ['low_kick', 'prosty_p', 'sierpowy', 'kolano']], CIOSY = [[['prosty_l'], 0.6, 1.3, 3], [['prosty_l', 'prosty_p'], 0.6, 1.3, 3], [['sierpowy'], 0.5, 1.2, 2], [['low_kick'], 0.7, 1.35, 1.5], [['kop_przod'], 0.9, 1.6, 1.5], [['prosty_l', 'prosty_p', 'sierpowy'], 0.6, 1.25, 1]];
const kop = (id) => /kop|kick|kolano/.test(id), STYL = `#zyc { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 58px); width: min(240px, 46vw); height: 9px; margin-left: calc(min(240px, 46vw) / -2); border-radius: 5px; background: rgba(10, 12, 16, .7); overflow: hidden; display: none; z-index: 6; } #zyc i { display: block; height: 100%; background: linear-gradient(90deg, #d8452e, #f0b04a); } body.ranny #zyc { display: block; } body.xr #zyc { display: none !important; }`;

export class Bojka {
  constructor(E) {
    this.E = E; this.zyc = 100; this.odBolu = 9; this.lezyT = 0; this.ruch = null; this.t = 0; this.kolejka = []; this.nrS = 0; this.nrC = 0; this.odCiosu = 9; this.g = 0; this.d = 0; this.C = noweCele(); this.T = noweCele(); this.cel = null; this.blok = false; this.rana = 0; this.zeton = null; this.rk = [0, 1].map(() => ({ p: V(), v: V(), cd: 0, jest: false })); this.tikS = 0; this.wst = { x: 0, z: 0 };
    const st = document.createElement('style'); st.textContent = STYL; document.head.append(st); this.pasek = document.createElement('div'); this.pasek.id = 'zyc'; this.pasek.innerHTML = '<i></i>'; document.body.append(this.pasek);
    this.win = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { r: { value: 0 }, c: { value: 0 } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float r, c; varying vec3 v; void main(){ float k = smoothstep(0.95, 0.55, -normalize(v).z); gl_FragColor = vec4(vec3(0.30, 0.01, 0.0) * (1.0 - c), max(r * k * 0.7, c)); }' })); this.win.renderOrder = 97; this.win.frustumCulled = false; this.win.visible = false; E.scene.add(this.win);
  }
  get zajety() { return this.lezyT > 0; }
  sprzataj() { const L = this.E.ludzie; if (L) for (const o of L.O) if (o.bj) { L.zwolnij(o); L.uspokoj(o, this.E.pieszo.p.x, this.E.pieszo.p.z); } this.zyc = 100; this.lezyT = 0; this.ruch = null; this.kolejka.length = 0; this.g = 0; this.blok = false; this.rana = 0; this.win.visible = false; this.zeton = null; document.body.classList.remove('ranny'); }
  graj(co, gl, ton, p) { this.E.bron.graj(co, gl, ton, p); }

  // ---------- gracz ----------
  // najbliższy człowiek w zasięgu ręki, najchętniej przed graczem
  naprzeciw(zas = 2.4) { const { ludzie, pieszo, dotyk, kierM } = this.E; let n = null, nw = 1e9; for (const o of ludzie.O) { if (o.tryb === 'pasazer' || o.tryb === 'lezy') continue; const dx = o.c.poz.x - pieszo.p.x, dz = o.c.poz.z - pieszo.p.z, d = Math.hypot(dx, dz); if (d > zas || Math.abs(o.c.poz.y - pieszo.y) > 1.2) continue; const c = (dx * kierM.x + dz * kierM.z) / ((d || 1) * Math.hypot(kierM.x, kierM.z) || 1); if (c < (dotyk ? -0.6 : 0.1) && d > 0.9) continue; const w = d * (1.6 - 0.6 * c) * (o.bj ? 0.8 : 1); if (w < nw) { nw = w; n = o; } } return n; }
  zadaj(id) { if (this.zajety || this.kolejka.length > 1) return; if (!id) { if (this.odCiosu > 1.0 && !this.ruch) { this.nrS = (this.nrS + 1) % SERIE.length; this.nrC = 0; } const S = SERIE[this.nrS]; id = S[this.nrC++]; if (this.nrC >= S.length) { this.nrC = 0; this.nrS = (this.nrS + 1) % SERIE.length; } } if (this.ruch) this.kolejka.push(id); else this.zacznij(id); }
  zacznij(id) { this.ruch = id; this.t = 0; this.trafil = false; this.odCiosu = 0; this.cel = this.naprzeciw(); for (const o of this.E.ludzie.O) if (o.bj) o.bj.widzial = false; this.graj('swist', 0.35, 0.9 + los() * 0.3); }
  // co klatkę z bron.js, gdy gracz ma w rękach tylko pięści
  wejscie(w) { this.wj = w; this.blok = w.blok && !this.ruch; if (w.xr && !w.tyl) return; if (w.nowy || w.cios && (!this.ruch || this.t > RUCHY[this.ruch].T * 0.55) && !this.kolejka.length && this.odCiosu > 0.12) this.zadaj(); }
  krok(dt) {
    const E = this.E, { pieszo, bron, ludzie } = E, w = this.wj; this.wj = null; if (!ludzie) return; this.odCiosu += dt; this.odBolu += dt; this.tikS -= dt; if (this.zyc < 100 && this.odBolu > 4 && !this.lezyT) this.zyc = Math.min(100, this.zyc + dt * 11); this.rana = Math.max(0, this.rana - dt * 1.6);
    if (this.lezyT > 0) { this.lezyT -= dt; this.ruch = null; this.kolejka.length = 0; if (this.lezyT <= 0) { this.lezyT = 0; this.zyc = 100; this.rana = 0; for (const o of ludzie.O) if (o.bj) { ludzie.zwolnij(o); ludzie.uspokoj(o, pieszo.p.x, pieszo.p.z); } E.podpowiedz(J('Wstajesz.', 'You get up.'), 2500); } }
    const jest = pieszo?.jest && !E.woz?.w, walcza = jest && ludzie.O.some((o) => o.bj && o.tryb === 'walka' && Math.hypot(o.c.poz.x - pieszo.p.x, o.c.poz.z - pieszo.p.z) < 6);
    // ruch ciosu: krok w stronę przeciwnika przed trafieniem, trafienie w chwili wyprostu
    if (this.ruch) {
      const r = RUCHY[this.ruch]; this.t += dt * 1.12; const o = this.cel; if (o && o.tryb !== 'lezy' && jest) { const dx = o.c.poz.x - pieszo.p.x, dz = o.c.poz.z - pieszo.p.z, d = Math.hypot(dx, dz) || 1, chce = (kop(this.ruch) ? 1.12 : 0.86) + (pieszo.tyl ? 0 : 0.16); if (this.t < r.cios[1] && d > chce && !w?.xr) { const s = Math.min(d - chce, dt * 5.5); E.ulice.idz(pieszo.p, dx / d * s, dz / d * s, 0.3); } if (!this.trafil && this.t >= r.cios[0]) { this.trafil = true; if (d < (kop(this.ruch) ? 1.5 : 1.3)) this.traf(o, r.cios[3] * 26, this.ruch, dx / d, dz / d); } } else if (!this.trafil && this.t >= r.cios[0]) this.trafil = true;
      if (this.t >= r.T) { this.ruch = null; if (this.kolejka.length) this.zacznij(this.kolejka.shift()); }
    }
    if (w?.xr && jest) this.piesci(dt, w);
    // postawa: garda, gdy ktoś chce się bić albo gracz właśnie uderzał
    const piesc = bron.wl && bron.nr === 0 && jest && !this.zajety, gw = piesc && (this.odCiosu < 2.2 || walcza || this.blok || this.ruch) ? 1 : 0; this.g += (gw - this.g) * dojdz(dt, 0.09); this.d += ((gw && pieszo.v < 0.5 || this.ruch ? 1 : 0) - this.d) * dojdz(dt, 0.08); this.cele(this.T, this.ruch, this.t, this.blok, pieszo.krokow * 2, this.E.czas()); mieszajCele(this.C, this.T, dojdz(dt, 0.028), this.C);
    if (piesc && !w?.xr && !pieszo.tyl && this.g > 0.02) this.przyOku(); if (this.ruch || this.blok) this.kat = this.cel && this.cel.tryb !== 'lezy' && this.ruch ? Math.atan2(this.cel.c.poz.x - pieszo.p.x, this.cel.c.poz.z - pieszo.p.z) : undefined; else if (!gw) this.kat = undefined;
    document.body.classList.toggle('ranny', jest && this.zyc < 99.5); this.pasek.firstChild.style.width = `${zak(this.zyc, 0, 100)}%`; { const m = this.win, xr = E.xr(), r = Math.max(this.rana, zak((45 - this.zyc) / 60)), c = this.lezyT > 0 ? (pieszo.tyl ? 0.25 : 0.82) * zak(Math.min((2.8 - this.lezyT) * 3, this.lezyT * 2)) : 0; m.visible = jest && r + c > 0.01; if (m.visible) { m.material.uniforms.r.value = r; m.material.uniforms.c.value = c; if (xr) { m.position.copy(E.glowa); m.quaternion.copy(E.kameraXR().quaternion); } else { m.position.copy(E.kamera.position); m.quaternion.copy(E.kamera.quaternion); } } }
  }
  // cele pozy: garda z lekkim kołysaniem albo klatka ruchu
  cele(T, ruch, t, blok, f, cz) { if (ruch) celeRuchu(ruch, t, T); else { celeRuchu('prosty_l', 0, T); const k = Math.sin(cz * 5.1), s = Math.sin(cz * 2.55); T.h[1] += k * 0.008; T.h[0] += s * 0.012; T.L[1] += k * 0.012; T.R[1] -= k * 0.010; T.c[1] += s * 0.04; if (blok) { const B = celeRuchu('blok', RUCHY.blok.T * 0.45, this.B ??= noweCele()); mieszajCele(T, B, 1, T); } } void f; }
  // pięści na ekranie przy kamerze z oczu: dłonie z tej samej pozy, którą ma postać
  przyOku() { const { kamera, bron } = this.E, C = this.C, dol = 1 - this.g; for (const [j, k, e] of [[0, 'R', 'Re'], [1, 'L', 'Le']]) { const m = bron.pi[j], q = C[k]; void e; m.visible = true; _a.set(-q[0] * 1.15, q[1] - 0.19 - dol * 0.35, -q[2] * 0.92 - 0.06).applyQuaternion(kamera.quaternion).add(kamera.position); m.position.copy(_a); m.quaternion.copy(kamera.quaternion).multiply(_q.setFromEuler(_e.set(0.35 + zak(0.30 - q[2], 0, 0.3) * 2.2, (j ? -1 : 1) * 0.42, (C[k + 't'][0] - 1.57) * (j ? -1 : 1)))); } }
  // prawdziwe ręce w goglach
  piesci(dt, w) {
    const E = this.E, { rece, chwyty, bron, ludzie, korzen } = E; let gora = 0; rece.forEach((o, i) => { const h = this.rk[i]; h.cd -= dt; if (!o.zr) { h.jest = false; return; } const G = chwyty[i]?.visible ? chwyty[i] : o.c; G.updateMatrixWorld(true); _a.setFromMatrixPosition(G.matrixWorld); if (h.jest && dt > 0) { _b.copy(_a).sub(h.p).divideScalar(dt); h.v.lerp(_b, 0.55); } else h.v.set(0, 0, 0); h.p.copy(_a); h.jest = true; const le = o.zr.handedness === 'left', m = bron.pi[le ? 1 : 0], sp = h.v.length(); o.c.updateMatrixWorld(true); if (!w.tyl) { m.visible = true; m.position.copy(_a); m.quaternion.copy(o.c.getWorldQuaternion(_q)); }
      const gl = E.glowa; if (_a.y > gl.y - 0.36 && Math.hypot(_a.x - gl.x, _a.z - gl.z) < 0.48) gora++;
      if (w.tyl) { if (sp > 1.9 && h.cd <= 0) { h.cd = 0.3; this.zadaj(le ? 'prosty_l' : 'prosty_p'); } return; } if (sp < 1.3 || h.cd > 0) return; const p = _b.set(0, 0, -0.05).applyQuaternion(m.quaternion).add(_a).applyMatrix4(U.uInv.value).clone(), k = h.v.clone().transformDirection(U.uInv.value);
      for (const q of ludzie.O) { if (q.tryb === 'pasazer' || q.tryb === 'lezy' || Math.abs(q.c.poz.x - p.x) + Math.abs(q.c.poz.z - p.z) > 1.6) continue; for (const [n, y, R] of [['glowa', 0.08, 0.17], ['klatka', 0.10, 0.21], ['brzuch', 0.02, 0.20]]) { const s = q.c.pkt(n, 0, y, 0.02, V()).sub(p); if (s.length() > R + 0.055 || s.dot(k) < -0.02) continue; h.cd = 0.26; this.odCiosu = 0; const sila = zak((sp - 0.9) / 4.0, 0.2, 1.5); this.traf(q, sila * 24, n === 'glowa' ? (k.x * Math.cos(q.c.k) - k.z * Math.sin(q.c.k) > 0 ? 'sierpowy' : 'prosty_p') : 'kop_przod', k.x, k.z); E.puls(o, zak(0.35 + sila * 0.5), 60 + sila * 50); return; } } });
    this.blok = gora === 2; void korzen;
  }
  // cios doszedł do człowieka: ile 0–40, k: kierunek
  traf(o, ile, id, kx, kz) {
    const { ludzie, bron, pieszo } = this.E, c = o.c, l = Math.hypot(kx, kz) || 1, b0 = o.bj; kx /= l; kz /= l; const glowa = !kop(id) || id === 'kolano', p = c.pkt(glowa ? 'glowa' : 'brzuch', 0, 0.06, 0.08, V()); if (b0?.ruch === 'blok' || b0?.ruch === 'unik' || b0?.ruch === 'odchylenie') { if (b0.ruch === 'blok') { this.graj('blok', 0.6, 1, p); ile *= 0.2; o.zyc = (o.zyc ?? 100) - ile; } return; }
    this.graj('cios', 0.55 + ile * 0.012, 0.85 + los() * 0.3, p); bron.fx.pyl(p, V(kx * 0.3, -0.35, kz * 0.3), [0.20, 0.19, 0.18], 0.15); bron.znak(false); if (!this.E.xr()) navigator.vibrate?.(25); o.zyc = (o.zyc ?? 100) - ile; ludzie.grozny = { p: pieszo.p, t: 0 }; if (this.tikS <= 0) { this.tikS = 3.5; ludzie.panika(c.poz.x, c.poz.z, 11); }
    if (o.zyc <= 0) { const wal = b0?.wal; ludzie.potrac(o, kx * 3.4, kz * 3.4); o.b.w.multiplyScalar(0.7); o.lekko = true; o.lezyT = 3.4 + los() * 2; o.zyc = 60; this.graj('upadek', 0.6, 1, p); bron.znak(true); o.poWst = (q) => { if (wal && los() < 0.3 && this.wolno()) { this.wyzwij(q); return true; } return false; }; return; }
    if (!b0) { if (c.siad > 0) c.siad = 0; this.wyzwij(o, los() < 0.5); } const b = o.bj; if (!b) return; b.kolejka.length = 0; b.ruch = ile > 24 ? 'zatocz' : glowa ? (los() < 0.5 ? 'traf_glowa_l' : 'traf_glowa_p') : 'traf_brzuch'; b.t = 0; b.cd = Math.max(b.cd, 0.35 + los() * 0.5); b.vx += kx * (0.8 + ile * 0.05); b.vz += kz * (0.8 + ile * 0.05); c.chyl = (los() - 0.5) * 0.3; if (b.wal && o.zyc < 28 && los() < 0.4) b.wal = false;
  }
  wolno() { const { bron, pieszo, woz } = this.E; return bron.wl && !!pieszo?.jest && !woz?.w && !this.zajety; }
  // przechodzień staje do walki (wal) albo tylko odbiera cios i zaraz ucieka
  wyzwij(o, wal = true) { const L = this.E.ludzie; L.zwolnij(o); o.uc = null; o.unik = null; o.c.siad = 0; o.c.bieg = 0; o.c.gest.G = null; o.c.gest.do = 0; o.tryb = 'walka'; o.c.zbocze = 0; o.bj = { wal: wal && this.E.bron.nr === 0, ruch: null, t: 0, kolejka: [], cd: 0.5 + los() * 0.8, g: 0, d: 0, vx: 0, vz: 0, C: noweCele(), T: noweCele(), kat: los() * 6.28, z: los() * 9, tempo: 0.85 + los() * 0.25, sila: 0.7 + los() * 0.5, dl: 0 }; }

  // ---------- przechodzień w bójce ----------
  krokN(o, dt) {
    const E = this.E, { ludzie, pieszo, bron } = E, b = o.bj, c = o.c, p = c.poz, G = pieszo.p, dx = G.x - p.x, dz = G.z - p.z, d = Math.hypot(dx, dz) || 0.01, r = b.ruch && RUCHY[b.ruch]; o.t += dt; b.dl += dt; b.cd -= dt; if (this.zeton === o && (!b.wal || d > 4)) this.zeton = null;
    if (!this.wolno() || d > 16 || b.dl > 90) { if (!b.ruch) { const boi = bron.wl; ludzie.zwolnij(o); if (boi && d < 9 && !b.wal) o.uc = { t: 0, op: 0, v: 4 }; else ludzie.uspokoj(o, G.x, G.z); if (o.uc) o.tryb = 'idzie'; return; } } if (!b.ruch && (!b.wal || bron.nr !== 0)) { ludzie.zwolnij(o); o.tryb = 'idzie'; o.uc = { t: 0, op: 0, v: 3.8 + los() * 1.2, rece: los() < 0.3 }; ludzie.alarm ??= { x: G.x, z: G.z, ax: G.x, az: G.z, t: 0 }; ludzie.grozny = { p: G, t: 0 }; return; }
    const cios = r?.cios && !/traf|zatocz|blok|unik|odch/.test(b.ruch) ? r.cios : null; if (!cios || b.t < cios[0] * 0.8) c.k += zak(kat(Math.atan2(dx, dz) - c.k) * 8, -7, 7) * dt; let wx = 0, wz = 0, vc = 0;
    if (!b.ruch) {
      // obrona przed ciosem gracza, natarcie albo krążenie
      const atak = this.ruch && this.t < RUCHY[this.ruch].cios[0] || this.rk.some((h) => h.jest && h.v.length() > 1.6); if (atak && !b.widzial && d < 1.9) { b.widzial = true; if (los() < 0.30) this.zagraj(b, los() < 0.65 ? 'blok' : los() < 0.5 ? 'unik' : 'odchylenie'); } if (!atak) b.widzial = false; if (!this.zeton) this.zeton = o;
      if (this.zeton === o) { if (d > 1.12) { vc = d > 3 ? 4.0 : 2.0; wx = dx / d; wz = dz / d; } else if (d < 0.72) { vc = 1.3; wx = -dx / d; wz = -dz / d; } if (b.cd <= 0 && !b.ruch) { const L = CIOSY.filter((q) => d > q[1] && d < q[2]); if (L.length) { let s = L.reduce((a, q) => a + q[3], 0) * los(), w = L[0]; for (const q of L) { s -= q[3]; if (s <= 0) { w = q; break; } } b.kolejka = [...w[0]]; this.zagraj(b, b.kolejka.shift()); b.cd = rnd(0.8, 1.9); if (los() < 0.4 && ludzie.O.some((q) => q !== o && q.bj?.wal)) this.zeton = null; } } }
      else { b.kat += dt * 0.35; const R = 2.5, kx = G.x + Math.sin(b.kat) * R - p.x, kz = G.z + Math.cos(b.kat) * R - p.z, l = Math.hypot(kx, kz); if (l > 0.35) { vc = d > 5 ? 4 : 1.25; wx = kx / l; wz = kz / l; } }
    } else { const zam = cios && b.t < cios[0]; b.t += dt * (zam ? 0.72 : 1) * b.tempo; if (zam && d > (kop(b.ruch) ? 1.2 : 0.92)) { vc = 2.2; wx = dx / d; wz = dz / d; }
      if (cios && !b.trafil && b.t >= cios[0]) { b.trafil = true; const gl = E.xr() && !pieszo.tyl ? Math.hypot(E.okoM.x - p.x, E.okoM.z - p.z) : d; if (gl < (kop(b.ruch) ? 1.5 : 1.22)) { if (this.blok) { this.graj('blok', 0.6, 0.9 + los() * 0.2, G); this.zran(cios[3] * 3 * b.sila, dx, dz); } else if (!(this.ruch && los() < 0.15)) this.zran(cios[3] * 17 * b.sila, dx, dz); } else this.graj('swist', 0.3, 1, p); }
      if (b.t >= r.T) { b.ruch = null; if (b.kolejka.length) this.zagraj(b, b.kolejka.shift()); } }
    // inni uczestnicy bójki i gracz zajmują miejsce
    for (const q of ludzie.O) if (q !== o && q.bj) { const ex = p.x - q.c.poz.x, ez = p.z - q.c.poz.z, l = Math.hypot(ex, ez) || 0.01; if (l < 1) { b.vx += ex / l * (1 - l) * 6 * dt * 4; b.vz += ez / l * (1 - l) * 6 * dt * 4; } } if (d < 0.6) { b.vx -= dx / d * (0.6 - d) * 30 * dt; b.vz -= dz / d * (0.6 - d) * 30 * dt; }
    const k = dojdz(dt, b.ruch && !vc ? 0.16 : 0.10); b.vx += (wx * vc - b.vx) * k; b.vz += (wz * vc - b.vz) * k; const v = Math.hypot(b.vx, b.vz); if (v > 0.02) ludzie.ul.idz(p, b.vx * dt, b.vz * dt, 0.24); p.y += (ludzie.ul.podl(p.x, p.z) - p.y) * dojdz(dt, 0.08);
    // nogi: kroki w stronę ruchu, tyłem albo bokiem
    let kr = v > 0.15 ? kat(Math.atan2(b.vx, b.vz) - c.k) : 0; b.tylem = Math.abs(kr) > (b.tylem ? 1.35 : 1.8); if (b.tylem) kr = kat(kr + Math.PI); c.kn += (kr - c.kn) * dojdz(dt, 0.12); c.v += ((b.tylem ? -v : v) - c.v) * dojdz(dt, 0.06); c.bieg += (zak((v - 2.4) / 1.2) * (b.tylem ? 0 : 1) - c.bieg) * dojdz(dt, 0.12); c.wk = 0; const D = b.ruch || v < 0.45 ? 1 : 0; b.g += (1 - b.g) * dojdz(dt, 0.07); b.d += (D - b.d) * dojdz(dt, 0.08); this.cele(b.T, b.ruch, b.t, false, 0, this.E.czas() + b.z); mieszajCele(b.C, b.T, dojdz(dt, 0.028), b.C); (c.poza ||= {}).g = b.g; c.poza.d = b.d; c.poza.C = b.C; c.poza.k = b.g; c.mowi = 0; c.usmiech = 0; c.patrz = (b.pa ||= V()).set(G.x, pieszo.y + 1.55, G.z);
  }
  zagraj(b, id) { b.ruch = id; b.t = 0; b.trafil = false; }
  zran(ile, dx, dz, wybuch = false) { if (this.zajety) return; const { rece, puls, xr, wstrzas, podpowiedz, pieszo } = this.E; this.zyc -= ile; this.odBolu = 0; this.rana = Math.min(1, this.rana + 0.25 + ile * 0.03); if (!wybuch && ile > 5) this.graj('cios', 0.6, 0.8 + los() * 0.2, pieszo.p); wstrzas?.(zak(ile / 26)); for (const o of rece) puls(o, zak(0.3 + ile * 0.03), 90); if (!xr()) navigator.vibrate?.(40); const l = Math.hypot(dx, dz) || 1; { const s = Math.min(ile, 30) * 0.05; this.wst.x += dx / l * s; this.wst.z += dz / l * s; } if (this.zyc <= 0) { this.zyc = 0; this.lezyT = 2.8; this.kLez = Math.atan2(dx, dz); this.graj('upadek', 0.8, 1, pieszo.p); podpowiedz(J('Leżysz. Zaraz wstaniesz, a tamci dadzą Ci spokój.', 'You are down. You will get up in a moment and they will leave you alone.'), 3500); } }
  // pchnięcie gracza po ciosie, wołane przed krokiem spaceru
  pchnij(dt) { const w = this.wst, { pieszo, ulice } = this.E; if (Math.abs(w.x) + Math.abs(w.z) < 0.01) return; const f = dojdz(dt, 0.09); ulice.idz(pieszo.p, w.x * f, w.z * f, 0.3); w.x -= w.x * f; w.z -= w.z * f; }

  // ---------- postać gracza przy kamerze z tyłu ----------
  pozaPostaci() { return this.g > 0.02 ? { g: this.g, d: this.d, k: this.g, C: this.C } : null; }
  // leżenie: ciało przewraca się na plecy i wraca
  lezenie(c) { if (!this.lezyT) return false; const u = zak(Math.min((2.8 - this.lezyT) * 2.4, this.lezyT * 1.4)), f = u * u * (3 - 2 * u), M = c.M ||= new THREE.Matrix4(); _q.setFromAxisAngle(_a.set(-Math.cos(c.k), 0, Math.sin(c.k)), 1.45 * f); M.makeRotationFromQuaternion(_q); _b.copy(c.poz).applyMatrix4(M); M.setPosition(c.poz.x - _b.x, c.poz.y - _b.y + 0.12 * f, c.poz.z - _b.z); return true; }
}
void GARDA;
