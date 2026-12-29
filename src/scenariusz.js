import { V, clamp, lerp, rnd, zak, gl } from './matma.js';
import { SW } from './pokoj.js';
import { teren, odPokoju } from './dzungla.js';
import { SK } from './skora.js';
import { Drgania } from './drgania.js';

// Reżyseria. Scenariusz to jedna funkcja z „yield”: liczba = tyle sekund czekaj, funkcja = czekaj, aż zwróci prawdę.
// 0–5 s cisza → kroki coraz bliżej → stopa diplodoka przebija ścianę z telewizorem i kawałek sufitu → dżungla → tyranozaur po trochu rozbiera pokój.
const NA_ZACH = -Math.PI / 2;           // przodem do pokoju

export class Scenariusz {
  constructor(o) {
    Object.assign(this, o);              // pokoj, dzungla, trex, dip, dzw, pyl, wibracja(sila, ms)
    const { trex: T, dip: D, pokoj: P } = this; this.glowa = V(1.7, 1.65, 1.4); this.stan = 'stop'; this.biuro = P.dane.obrys && P.x0 < -1; this.lampaA = V(); this.lampaV = V(); this.eksp = 1; this.zdarzenia = []; this.drg = new Drgania(P); this.zasl = [0, 0];
    T.g.visible = D.g.visible = false; const ziemia = (x, z) => (odPokoju(x, z) < 0.05 ? 0 : teren(x, z)); T.ziemia = D.ziemia = ziemia;
    D.naKrok = (p, s) => this.kroczek(p, 1.0 * s, D); T.naKrok = (p, s) => this.kroczek(p, 0.75 * s, T);
    P.naPekniecie = (p, n) => { this.dzw.graj('mur', p, clamp(0.35 + n * 0.05), { tempo: n > 12 ? 0.85 : 1.1, ref: 4, przerwa: 0.16 }); if (n > 5) this.dzw.graj('osuwa', p, clamp(n * 0.04), { ref: 3, przerwa: 0.8 }); this.wibracja(clamp(0.3 + n * 0.05), 90 + n * 8); this.sprawdzRzeczy(); };
    P.naUpadek = (k) => { const m = clamp(k.r * 2.2); this.dzw.graj(k.mur || k.pole ? 'gruz' : 'drewno', k.p, 0.25 + 0.6 * m, { tempo: 1.35 - 0.5 * m, ref: 1.6, przerwa: 0.045 }); if (k.pole && Math.random() < 0.5) this.pyl.chmura(V(k.p.x, 0.1, k.p.z), 0.24, 1, V(0, 0.2, 0), 0.28); };
    P.naKruszenie = (k) => { this.pyl.okruchy(k.p, k.pole ? 5 : 3, V(0, 0.5, 0), k.rodzaj === 'sufit' ? 2 : k.pole ? 1 : 3, 0.9, 0.011); if (Math.random() < 0.6) this.pyl.chmura(V(k.p.x, k.p.y + 0.05, k.p.z), 0.18 + k.r * 0.3, 1, V(0, 0.15, 0), 0.26); };
    P.naSpada = (k) => { this.dzw.graj('trzask', k.p, 0.6, { ref: 2, przerwa: 0.09 }); }; P.naLampa = () => { this.lampaPekla = true; this.dzw.graj('trzask', V(1.7, 2.3, 0.2), 0.8); const k = P.lampa; this.za(0.62, () => { if (!k || k.ukryte) return; k.ukryte = k.zm = true; for (const c of k.kol) c.setEnabled(false); this.pyl.okruchy(k.p, 45, V(0, 0.8, 0), 0, 1.9, 0.013); this.dzw.graj('szklo', k.p, 1, { ref: 3 }); }); };
    // części ciała, które wyłamują mur i spychają meble
    this.czT = [['glowa', 0, -0.02, 1.0, 0.30], ['glowa', 0, 0.05, 0.35, 0.40], ['szyja3', 0, 0, 0, 0.42], ['szyja1', 0, 0, 0, 0.55], ['klatka', 0, 0, 0, 0.80], ['lydkaL', 0, 0, 0, 0.36], ['lydkaP', 0, 0, 0, 0.36], ['stopaL', 0, 0, 0, 0.24], ['stopaP', 0, 0, 0, 0.24], ['palceL', 0, 0, 0.1, 0.28], ['palceP', 0, 0, 0.1, 0.28], ['ogon3', 0, 0, 0, 0.42], ['ogon5', 0, 0, 0, 0.32], ['ogon7', 0, 0, 0, 0.24], ['miednica', 0, 0, 0, 0.85]].map(([n, x, y, z, r]) => ({ n, o: V(x, y, z), r, p: V(0, -50, 0), v: V() }));
    this.czD = [['pudoL', 0.5], ['pudoP', 0.5], ['plydkaL', 0.36], ['plydkaP', 0.36], ['pstopaL', 0.32], ['pstopaP', 0.32]].map(([n, r]) => ({ n, o: V(), r, p: V(0, -50, 0), v: V() }));
    this.kapT = { glowa: P.kapsula(0.30, 0.42), L: P.kapsula(0.2, 0.42), P: P.kapsula(0.2, 0.42), sL: P.kapsula(0.2, 0.18), sP: P.kapsula(0.2, 0.18), tul: P.kapsula(0.62, 0.5) }; this.kapD = { L: P.kapsula(0.26, 0.6), P: P.kapsula(0.26, 0.6) };
  }

  start() { this.zakoncz(); this.stan = 'gra'; this.t = 0; this.czek = 0; this.bieg = this.akcja(); this.dalej(); }
  zakoncz() {
    this.stan = 'stop'; this.bieg = null; this.trex.nisko = this.trex.nis = this.trex.wysoko = this.trex.wys = this.trex.glos = 0; this.trex.glosA = null; this.pokoj.odNowa(); this.drg.czysc(); this.zasl.fill(0); this.podst.zacznij(); this.podst.koniec(); this.dzungla.poryw = 0; this.pyl.czysc(); this.dzw.cisza(); this.zdarzenia.length = 0; this.dzungla.g.visible = this.trex.g.visible = this.dip.g.visible = false; this.trexGra = this.dipGra = false; this.wyrwa = 0; this.lampaPekla = false; this.swieci = 1; this.lampaA.set(0, 0, 0); this.lampaV.set(0, 0, 0); this.znikle = {}; this.las = 0; this.dip.podn = 0; this.dip.zucie = 0; this.dip.glowaDo(null);
    SW.uLampa.value = 1; SW.uDzien.value = 0; SK.uDach.value = 1; this.pokoj.dziuraDachu = 0; this.eksp = 1; for (const c of [...this.czT, ...this.czD]) c.p.set(0, -50, 0);
  }
  dalej(w) { const r = this.bieg.next(w); if (r.done) { this.bieg = null; this.stan = 'koniec'; this.naKoniec?.(); return; } this.czek = r.value; this.czekT = 0; }
  za(t, f) { this.zdarzenia.push([this.t + t, f]); }

  // ---------- drobne efekty ----------
  // tąpnięcie: lampa, kurz, wibracja kontrolerów
  dudni(p, s) { const d = Math.max(1, p.distanceTo(this.glowa)), k = clamp(s * 3.2 / (d + 1.5)); this.lampaV.x += rnd(-1, 1) * k * 0.9; this.lampaV.z += (Math.random() < 0.5 ? -1 : 1) * k * 0.9; this.drg.uderz(p, k); this.dzungla.poryw = Math.max(this.dzungla.poryw, k * 0.5); if (k > 0.55) this.migot = Math.max(this.migot || 0, 0.12 + 0.2 * k); if (k > 0.3 && this.wyrwa && odPokoju(p.x, p.z) < 2.5) this.drg.podrzuc(p, k * 1.5); if (k > 0.18) this.pyl.sypnij(this.pokoj, k * (this.wyrwa ? 0.4 : 1)); this.wibracja(clamp(k * 1.1), 60 + 120 * k); }
  kroczek(p, s, kto) { const w = odPokoju(p.x, p.z) < 0.3; this.dzw.graj(this.wyrwa ? 'krok' : 'daleki', p, clamp(0.55 + s * 0.3), { tempo: kto === this.trex ? 1.12 : 0.85, ref: 5, przerwa: 0.1 }); this.dudni(p, s); if (kto.g.visible) this.pyl.chmura(V(p.x, p.y + 0.1, p.z), 0.35, w ? 3 : 2, V(0, 0.3, 0), 0.32, w ? undefined : [0.5, 0.42, 0.3]); if (w) this.pokoj.uderz(p, 0.42, V(0, 0.5, 0), { rozrzut: 0.8, promien: 1.3 }); }
  sprawdzRzeczy() { for (const [n, d, t] of [['Telewizor', 'szklo', 1], ['Witryna', 'szklo', 0.9], ['Kallax', 'drewno', 0.8], ['Stolik_kawowy', 'drewno', 1], ['Stol', 'drewno', 0.8], ['Regal_narozny', 'drewno', 0.95], ['Szafka_otwarta', 'drewno', 0.9], ['Regal_niski', 'drewno', 1], ['Szafa_A', 'drewno', 0.8], ['Szafa_B', 'drewno', 0.75], ['Szafa_C', 'drewno', 0.85], ['Szafa_D', 'drewno', 0.7], ['Biurko_z_monitorami', 'szklo', 0.9], ['Biurko_wschodnie', 'szklo', 1], ['Flipchart', 'drewno', 1.2]]) { if (this.znikle[n]) continue; const k = this.pokoj.ciala.find((c) => c.nazwa === n && c.wolne); if (k) { this.znikle[n] = 1; this.dzw.graj(d, k.p, 1, { tempo: t, ref: 3 }); } } }
  // głos tyranozaura: jeden naraz (nowy ucisza poprzedni), a paszcza rusza się razem z nagraniem
  gloz(n, vol = 1, o = {}) { const T = this.trex, a = this.dzw.graj(n, T.nos, vol, { ref: 6, za: T.nos, ...o }); if (!a || n === 'klap') return; const p = T.glosA; if (p && p !== a && p.isPlaying && p.t0 === T.glosT) p.gain.gain.setTargetAtTime(0, this.dzw.ctx.currentTime, 0.07); T.glosA = a; T.glosT = a.t0; }

  // ---------- co klatkę ----------
  krok(dt, glowa) {
    const { pokoj: P, trex: T, dip: D, dzungla: J } = this; this.glowa.copy(glowa); if (this.stan === 'stop') { this.pyl.krok(dt, this.skala, 0); return; } this.t += dt;
    for (let i = 0; i < this.zdarzenia.length; i++) if (this.zdarzenia[i][0] <= this.t) { const f = this.zdarzenia.splice(i--, 1)[0][1]; f(); }
    if (this.bieg) { this.czekT += dt; const c = this.czek; if (typeof c === 'number' ? this.czekT >= c : c() || this.czekT > (c.max || 14)) this.dalej(); if (this.stan === 'stop') return; }
    // lampa: wahadło i migotanie
    const a = this.lampaA, v = this.lampaV; v.addScaledVector(a, -22 * dt).multiplyScalar(Math.exp(-0.55 * dt)); a.addScaledVector(v, dt); a.x = clamp(a.x, -0.6, 0.6); a.z = clamp(a.z, -0.6, 0.6); if (this.t > 5) P.kolysz(a.x, a.z);
    if (this.migot > 0) this.migot -= dt; const lam = (this.migot > 0 ? (Math.sin(this.t * 61) + Math.sin(this.t * 37.7) > 0.2 ? 1 : 0.45) : 1) * this.swieci; SW.uLampa.value += (lam - SW.uLampa.value) * Math.min(1, dt * 30);
    if (this.trexGra) { T.glos = T.glosA && T.glosA.t0 === T.glosT ? this.dzw.glosno(T.glosA) : 0; T.update(dt); } if (this.dipGra) D.update(dt);
    if (this.wyrwa) {
      this.wyrwa += dt; SW.uDzien.value = zak(0, 1.4, this.wyrwa - 1); this.eksp = 1 + 1.1 * Math.exp(-(this.wyrwa - 1) * 1.6); this.swieci = this.lampaPekla ? 0.20 : lerp(1, 0.46, zak(0, 2.2, this.wyrwa - 1)); if (T.g.visible) this.ciala(this.czT, T, dt, true); if (this.dipTnie) this.ciala(this.czD, D, dt, false); this.pchacze();
      const G = []; if (T.g.visible) for (const c of this.czT) G.push({ x: c.p.x, y: c.p.y - c.r, z: c.p.z, r: c.r + 0.35 }); if (D.g.visible) for (const n of D.nogi) G.push({ x: n.p.x, y: n.p.y, z: n.p.z, r: 0.75 }); const dl = (q) => Math.hypot(q.x - this.glowa.x, q.z - this.glowa.z); J.gniecenie(G.filter((q) => q.y < 2).sort((x, y) => dl(x) - dl(y))); J.krok(dt);
      this.las += ((this.cicho ? 0.10 : 0.34) - this.las) * Math.min(1, dt * 0.8); this.dzw.petla('las', 'las', this.las); this.dzw.petla('wiatr', 'wiatr', 0.10);
    }
    this.zaslona(dt); this.cienie(); P.krok(dt, this.glowa); this.drg.krok(dt); let n = 0; while (P.pylKolejka.length && n++ < 9) { const k = P.pylKolejka.shift(), w = k.rb.linvel(), vv = V(w.x, w.y, w.z).multiplyScalar(0.35); if (n % 2) this.pyl.chmura(k.p, 0.34, 1, vv, 0.42); this.pyl.okruchy(k.p, 3, vv.multiplyScalar(1.6), k.rodzaj === 'sufit' ? 2 : 1); if (this.wyrwa) this.swiat = true; } if (P.pylKolejka.length > 60) P.pylKolejka.length = 60; if (this.swiat) { this.swiat = false; P.swiatlo(); }
    if (this.wyrwa) { this.doOsyp = (this.doOsyp ?? 2) - dt; if (this.doOsyp < 0) { this.doOsyp = rnd(1.2, 4); const k = P.murK[Math.floor(Math.random() * P.murK.length)]; if (!k.wolne && k.odsl) { this.pyl.okruchy(k.p, 4, V(0, -0.2, 0), 1, 0.3, 0.009); this.dzw.graj('gruz', k.p, 0.18, { tempo: 1.6, ref: 1.2 }); } } }
    SK.uDach.value += (1 - P.dziuraDachu - SK.uDach.value) * Math.min(1, dt * 1.5); this.pyl.krok(dt, this.skala, SW.uDzien.value); this.dzw.krok();
  }
  // zwierzę w dziurze zabiera światło: gdy łeb albo tułów staje w wyrwie, w pokoju robi się ciemniej
  zaslona(dt) {
    const Z = SW.uDziury.value, A = this.pokoj.dziuryA; if (!this.wyrwa || !A) return; const T = this.trex, D = this.dip; for (let i = 0; i < 2; i++) { const h = Z[i]; let s = 0; if (A[i] > 0.01) { const d = (k, r) => { const q = k.P, l = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z), z = r + Math.sqrt(A[i] / 3.14); s += 3.1 * r * r * clamp(1 - l / (z + 0.9)) * 1.8; }; if (T.g.visible) { d(T.K.glowa, 0.5); d(T.K.szyja2, 0.5); d(T.K.klatka, 0.9); } if (D.g.visible) { d(D.K.glowa, 0.3); d(D.K.plydkaP, 0.45); d(D.K.barki, 0.9); } s = clamp(s / (A[i] + 0.8)); } this.zasl[i] += (s - this.zasl[i]) * Math.min(1, dt * 7); h.w = A[i] * (1 - 0.6 * this.zasl[i]); }
  }
  cienie() {
    const C = this.podst; C.zacznij(); if (this.wyrwa) for (const [Z, stopa, dl, sz] of [[this.trex, 0.62, 2.1, 1.0], [this.dip, 0.55, 3.0, 1.5]]) { if (!Z.g.visible) continue; for (const n of Z.nogi) { const y = Z.ziemia(n.p.x, n.p.z), h = Math.max(0, n.p.y - y); C.dodaj(n.p.x, y + 0.035, n.p.z, n.yaw, stopa * (1 + h * 0.5), stopa * 1.25 * (1 + h * 0.5), 0.72 * (1 - clamp(h / 0.9))); } const m = Z.K.klatka.P, w = zak(8.5, 12.5, m.x); if (w > 0) C.dodaj(m.x - 1.0, Z.ziemia(m.x, m.z) + 0.05, m.z - 0.5, Z.yaw, sz, dl, 0.55 * w); } C.koniec();
  }
  ciala(L, dino, dt, meble) {
    const P = this.pokoj; for (const c of L) { const k = dino.K[c.n], p = V(c.o.x, c.o.y, c.o.z).applyQuaternion(k.R).add(k.P); if (c.p.y > -40 && dt > 0) c.v.lerp(p.clone().sub(c.p).divideScalar(dt).clampLength(0, 9), 0.5); c.p.copy(p); if (p.x > P.x1 + 0.55 + c.r || p.x < P.x0 - 1 || p.z < P.z0 - 1 || p.z > P.z1 + 1 || p.y > P.H + 0.4 + c.r) continue; P.przebij(p, c.r, c.v, meble && p.y < 1.4); }
  }
  pchacze() {
    const T = this.trex, D = this.dip, K = this.kapT; const q = (kap, a, b, on) => { if (on) kap.ustaw(a, b); else if (kap.rb.translation().y > -20) kap.rb.setTranslation({ x: 0, y: -30, z: 0 }, false); }, blisko = (p) => p.x < 5.2;
    const t = T.g.visible, g = t && T.pg(0, 0, 0.1), n = t && T.pg(0, -0.05, 1.05); q(K.glowa, g, n, t && blisko(n)); for (const l of ['L', 'P']) { const a = T.K['stopa' + l].P, b = T.K['palce' + l].P; q(K[l], a, b, t && blisko(b)); q(K['s' + l], b, T.K['czubki' + l].P, t && blisko(b)); } q(K.tul, T.K.klatka.P, T.K.miednica.P, t && blisko(T.K.klatka.P)); for (const l of ['L', 'P']) { const a = D.K['plydka' + l].P, b = D.K['pstopa' + l].P; q(this.kapD[l], a, b, D.g.visible && blisko(b)); }
  }

  // ---------- pomoc w reżyserii ----------
  dalekoOdGracza(p, d = 1.1) { const x = p.x - this.glowa.x, z = p.z - this.glowa.z, l = Math.hypot(x, z); if (l < d) { const k = l < 0.05 ? [1, 0] : [x / l, z / l]; p.x = this.glowa.x + k[0] * d; p.z = this.glowa.z + k[1] * d; } return p; }
  // punkt na linii wzroku gracza przez wyrwę, żeby aktor był widoczny z miejsca, w którym ktoś stoi
  wKadrze(x, y = 0, m = 3.0) { const g = this.glowa, z0 = this.pokoj.tv.z, u = (x - g.x) / Math.max(0.5, 3.42 - g.x); return V(x, y, clamp(g.z + (z0 - g.z) * u, z0 - m, z0 + m)); }
  zPrzodu(p) { return this.trex.lok(p).z; }
  stoi(max = 7) { const T = this.trex, f = () => !T.droga && (!T.cel || (Math.hypot(T.cel.x - T.pos.x, T.cel.z - T.pos.z) < 0.22 && Math.abs(Math.atan2(Math.sin(T.cel.yaw - T.yaw), Math.cos(T.cel.yaw - T.yaw))) < 0.12)); f.max = max; return f; }
  wolny() { const f = () => this.trex.wolny; f.max = 9; return f; }
  *podejdz(x, z, cel, v = 1.5) { this.trex.stan(x, z, cel ? Math.atan2(cel.x - x, cel.z - z) : NA_ZACH, v); yield this.stoi(); }
  *ryk(cel = this.glowa, T = 4.2, dz = 'ryk') { this.trex.ryk(cel, { T, naRyk: () => { this.gloz(dz, 1, { ref: 9 }); this.wibracja(0.7, 900); this.podmuch(); } }); yield this.wolny(); }
  // ryk z bliska wydmuchuje kurz z paszczy w stronę gracza i zrzuca luźny tynk
  podmuch() { const T = this.trex; for (let i = 0; i < 7; i++) this.za(i * 0.28, () => { const n = T.pg(0, -0.1, 1.3), d = V(0, 0, 1).applyQuaternion(T.K.glowa.R).multiplyScalar(3.2); this.dzungla.poryw = 1.5; for (let j = 0; j < 4; j++) this.pyl.cz.dodaj({ x: n.x + rnd(-0.12, 0.12), y: n.y - 0.1, z: n.z + rnd(-0.12, 0.12), vx: d.x * rnd(0.5, 1) + rnd(-0.4, 0.4), vy: d.y * rnd(0.5, 1) + rnd(0, 0.8), vz: d.z * rnd(0.5, 1) + rnd(-0.4, 0.4), life: rnd(0.5, 0.9), s: rnd(0.010, 0.022), typ: 3, r: 0.75, g: 0.8, b: 0.75, a: 0.5, unos: -7, opor: 0.3 }); if (n.x < 5.5) this.pyl.chmura(n.addScaledVector(d, 0.1), 0.22, 1, d, 0.15); this.dudni(n, 0.35); }); }
  *kes(cel, { szuk, ile = 1, r = 0.55, bok = 1, rzut = V(5, 4.5, 3), chwyt = 3, zDolu = 0, przechyl = 0.35 } = {}) {
    const T = this.trex, P = this.pokoj; T.gryz(cel, { chwyt: szuk ? chwyt : 0, zDolu, przechyl, rzutBok: bok, naKlap: () => { const p = T.pg(0, -0.1, 1.05); this.gloz('klap', 1, { ref: 4 }); if (szuk) { const L = P.zlap(p, r, ile, T.K.glowa, szuk); if (L.length) { this.dzw.graj('trzask', p, 1, { ref: 4 }); this.pyl.chmura(p, 0.35, 3, V(), 0.4); this.gloz('warkot', 0.8, { tempo: 1.3 }); } } P.uderz(p, 0.42, V(rnd(-1, 1), 1.0, rnd(-1, 1)), { rozrzut: 1.2 }); }, naRzut: () => { P.pusc(rzut.clone(), 0.45); this.gloz('fukT', 0.9); } }); yield this.wolny();
  }
  *cios(a, b, { r = 0.95, kier, sila = 5, T = 1.9, wyrwij = false } = {}) { const t = this.trex, P = this.pokoj; t.taran(a, b, { kier, T, naCios: () => { const n = t.pg(0, 0.05, 0.9), d = b.clone().sub(a).normalize().multiplyScalar(sila); if (wyrwij) d.set(sila * 0.95, 2.2, d.z * 0.5); P.uderz(n, r, d, { rozrzut: 1.2 }); this.dzw.graj('mur', n, 1, { ref: 5, tempo: 0.8 }); this.dudni(n, 1.4); this.pyl.chmura(n, 0.6, 5, d.multiplyScalar(0.5), 0.5); } }); this.nrC = (this.nrC || 0) + 1; if (this.nrC % 3 === 0) this.gloz('fukT', 0.8); else this.za(0.62, () => this.gloz('atak', 0.95, { ref: 7 })); yield this.wolny(); }
  // tupnięcie w środku pokoju: najpierw podchodzi, żeby noga naprawdę tam sięgnęła, potem cofa ciężar
  *tupnij(x, z, yaw = NA_ZACH, v = 1.15) { const T = this.trex, dx = Math.sin(yaw), dz = Math.cos(yaw), bx = Math.cos(yaw), bz = -Math.sin(yaw), px = x - dx * 1.25 - bx * 0.42, pz = z - dz * 1.25 - bz * 0.42; T.wysoko = 1; const n0 = T.nisko; T.nisko = 0; T.stan(px, pz, yaw, v); yield Object.assign(() => Math.hypot(T.pos.x - px, T.pos.z - pz) < 0.75, { max: 7 }); let byl = false; T.tup(1, x, z, { naTup: (p) => { byl = true; this.zgniec(p); } }); yield Object.assign(() => byl, { max: 4 }); this.gloz('pomruk', 0.9); yield this.stoi(3); yield 0.5; T.wysoko = 0; T.nisko = n0; }

  // ================= SCENARIUSZ =================
  *akcja() {
    const { pokoj: P, trex: T, dip: D, dzungla: J, dzw: A } = this, W = V(1, 0, 0), g = this.glowa, tvZ = P.tv.z;
    yield 5;                                                    // pierwsze 5 sekund: zupełnie nic
    // ---------- coś ciężkiego nadchodzi ----------
    const dal = V(19, 0, 1); for (const [prz, s] of [[0, 0.55], [1.25, 1.0], [1.2, 1.7]]) { yield prz; dal.x -= 3; A.graj('daleki', dal, 0.6 + s * 0.25, { ref: 6, tempo: 0.85 }); this.dudni(dal, 2.2 * s + 1); }
    D.ustaw(10.4, 0.12, NA_ZACH); D.patrz = null; this.dipGra = true; D.stan(6.15, 0.12, NA_ZACH, 1.5); yield 1.2; this.migot = 0.5; yield Object.assign(() => D.pos.x < 6.45, { max: 6 }); this.migot = 0.35;
    // ---------- stopa ----------
    { const n = D.nogi[3]; D.stan(6.05, 0.12, NA_ZACH, 0.6); yield Object.assign(() => !D.nogi.some((q) => q.wPow), { max: 1.6 }); const p = n.p.clone(), z = tvZ, px = Math.max(3.06, g.x + 1.25), s = (t, x, y, zz, kat) => ({ t, p: V(x, y, zz), kat });
      D.podn = 0.5; D.skrypt(3, [s(0, p.x, p.y, p.z, 0), s(0.75, p.x + 0.30, 1.15, p.z, 0.8), s(1.12, p.x + 0.22, 1.72, z, 0.45), s(1.36, 3.62, 1.62, z, -0.35), s(1.52, 3.2, 1.35, z, -0.45), s(1.85, px, 0.12, z, 0), s(1.95, px, 0.06, z, 0), s(3.3, px, 0.06, z, 0), s(3.9, px + 0.55, 0.95, z, 0.7), s(4.5, 4.4, 0.55, p.z, 0.4), s(5.0, p.x, p.y, p.z, 0)], [[1.31, () => this.wylom()], [1.42, () => P.uderz(V(3.0, P.H, tvZ - 0.05), 0.72, V(-1.2, 1.6, 0), { meble: false })], [1.86, () => { const q = V(px, 0.2, z); A.graj('krok', q, 1, { ref: 6, tempo: 0.8 }); P.uderz(q, 0.75, V(-1, 1.6, 0), { rozrzut: 1.6, promien: 2.2 }); this.dudni(q, 4); this.pyl.chmura(q, 0.5, 5, V(-1, 0.6, 0), 0.38); D.podn = -0.7; }], [3.35, () => { D.podn = 0.3; P.uderz(V(3.4, 1.0, z), 0.5, V(1.5, 0.6, 0), { meble: false }); }]], (q) => { D.wstrzas(q, 0.8); D.podn = 0; });
    }
    yield 3.0; A.graj('zew', V(5.5, 4.6, 0), 0.9, { ref: 8, tempo: 0.82 }); yield 2.3; this.dipTnie = false;
    // ---------- olbrzym cofa się, zagląda i odchodzi ----------
    D.patrz = g; D.glowaDo(V(6.5, 4.6, -0.8), V(-1, -0.3, 0.1), 0.35); D.stan(this.biuro ? 10.4 : 11.3, clamp(this.wKadrze(8).z, -1.6, 1.2), NA_ZACH, 1.35); yield Object.assign(() => D.pos.x > (this.biuro ? 9.2 : 9.6), { max: 9 });
    const pat = this.biuro ? V(3.0, 1.8, tvZ) : this.wKadrze(4.15, 1.75, 0.75); D.glowaDo(pat, V(-1, -0.05, 0.12), 0.42); D.zucie = 0; yield 3.2; A.graj('fuk', pat, 0.8, { ref: 3, tempo: 0.6 }); this.pyl.chmura(V(4.4, 1.7, tvZ), 0.2, 2, V(-1, -0.2, 0), 0.12, [0.9, 0.95, 0.95]); D.zucie = 0.55; D.glowaDo(pat.clone().add(V(0.2, 0.15, 0.35)), V(-1, 0.02, 0.35), 0.3); yield 3.6;
    D.glowaDo(V(5.2, 5.6, -4.4), V(-0.6, -0.1, -0.7), 0.3); yield 1.2; D.glowaDo(null); D.patrz = null; D.idz([[10.2, -8], [11.8, -16], [11, -30]], 1.35);   /* prosto na północ: przy skręcie w stronę (13,2; −6) przód szedł łukiem na wschód, a ogon zamiatał przez pokój */ A.graj('zew', V(10, 5, -4), 0.8, { ref: 8, tempo: 0.75 }); yield 6.5;
    // ---------- cisza, ryk w głębi lasu i kroki z prawej strony ----------
    this.cicho = true; yield 2.6; const las = V(16, 3, 26); A.graj('rykD', las, 1, { ref: 16, tempo: 0.97 }); this.dudni(V(12, 0, 6), 1.2); yield 1.2; D.idz([[11, -34]], 2.3); A.graj('skrzek', V(12, 14, 6), 0.7, { ref: 8 }); yield 1.4; A.graj('skrzek', V(18, 14, -8), 0.6, { ref: 8, tempo: 1.2 }); yield 1.6;
    // idzie wzdłuż polany za drzewami, z prawej: najpierw słychać kroki, potem wychodzi zza ściany bokiem, zatrzymuje się i dopiero wtedy odwraca się do pokoju
    T.ustaw(13.0, 22, Math.PI); T.patrz = null; T.zadyszka = 0.3; T.nisko = 0.35; this.trexGra = T.g.visible = true; const w3 = this.wKadrze(9.6), wz = clamp(w3.z, -1.2, 1.2); T.idz([[12.8, 12], [12.5, wz + 3.4], [12.1, wz + 1.2]], 2.4, Math.PI + 0.12); yield 4.2; this.gloz('pomruk', 0.8, { ref: 9 }); yield Object.assign(() => T.pos.z < 6, { max: 8 }); this.dipGra = D.g.visible = false; this.cicho = false; yield Object.assign(() => !T.droga, { max: 8 }); yield 0.9;
    // głowa nieruchomieje, potem powoli odwraca się w stronę pokoju; dopiero za nią idzie reszta ciała
    this.gloz('fukT', 0.9, { ref: 6 }); T.patrz = g; yield 1.5; this.gloz('warkot', 0.8, { ref: 7 }); T.idz([[10.9, wz + 0.1], [9.6, wz]], 1.7, Math.atan2(g.x - 9.6, g.z - wz)); yield this.stoi(9); T.nisko = 0.7;
    // ---------- 1. zauważa gracza ----------
    yield* this.podejdz(8.8, wz, g, 1.6); yield 0.4; this.gloz('pomruk', 0.9); yield 1.7; yield* this.ryk(g, 4.4);
    yield* (this.biuro ? this.rozbiorkaBiura() : this.rozbiorkaSalonu());
    this.reszta(); T.nisko = 0; yield 1.2;
    // ---------- finał: ryk nad graczem ----------
    yield* this.podejdz(Math.max(g.x + 5.0, 3.4), clamp(g.z, -0.9, 1.1), g); { const h = T.K.glowa.P.clone(), d = V(T.pos.x - g.x, 0, T.pos.z - g.z).normalize(), a = V(g.x, g.y + 0.35, g.z).addScaledVector(d, 2.75), k1 = d.clone().negate().setY(-0.12).normalize(); T.glowaPo([{ t: 0, p: h, kier: k1 }, { t: 2.0, p: a, kier: k1, kuc: 0.2 }, { t: 3.4, p: a.clone().addScaledVector(d, -0.12), kier: k1, kuc: 0.22, roll: 0.16 }, { t: 4.6, p: a, kier: k1, kuc: 0.2, roll: -0.1, pysk: 0.25 }], { f: 1.2 }); this.za(2.2, () => this.gloz('oddech', 1, { ref: 3 })); this.za(3.4, () => this.gloz('warkot', 1, { ref: 4 })); yield this.wolny(); }
    /* krok w tył i nisko: cała paszcza ma być przed oczami, a nie nad głową */ T.nisko = 0.95; yield* this.podejdz(Math.max(g.x + 6.1, 4.4), clamp(g.z, -0.9, 1.1), g, 1.3); yield* this.ryk(g, 5.4, 'rykW'); T.nisko = 0; yield 0.8;
    // ---------- odchodzi ----------
    T.patrz = null; T.idz([[9.4, 1.6], [12.2, 6.5], [12.8, 14], [12.9, 25], [14, 36]], 2.2); yield 1.5; this.gloz('warkot', 0.7); yield Object.assign(() => T.pos.z > 21, { max: 16 }); A.graj('rykD', V(16, 3, 30), 0.9, { ref: 14, tempo: 0.95 }); yield Object.assign(() => T.pos.z > 32, { max: 9 }); this.trexGra = T.g.visible = false; yield 2.5;
  }

  // ---------- Salon: tyranozaur po trochu rozbiera pokój ----------
  *rozbiorkaSalonu() {
    const { pokoj: P, trex: T, dzw: A } = this, W = V(1, 0, 0), g = this.glowa, tvZ = P.tv.z, suf = (k) => k.rodzaj === 'sufit' || k.nazwa === 'Lampa';
    // ---------- 2. wsuwa łeb przez dziurę ----------
    T.nisko = 0.95; yield* this.podejdz(7.75, tvZ, null, 1.3); { const h = T.K.glowa.P.clone(), k0 = W.clone().negate(), k1 = V(g.x - 4.5, g.y - 0.25 - 1.95, g.z - tvZ).normalize(), a = V(4.75, 2.25, tvZ), b = V(4.35, 1.85, tvZ + 0.05); T.glowaPo([{ t: 0, p: h, kier: k0 }, { t: 1.8, p: a, kier: k1, kuc: 0.15 }, { t: 2.8, p: b, kier: k1, kuc: 0.25, roll: 0.12 }, { t: 4.2, p: b.clone().add(V(-0.08, 0.05, 0.05)), kier: k1, kuc: 0.25, roll: -0.14, pysk: 0.12 }, { t: 5.2, p: b, kier: k1, kuc: 0.25, pysk: 0.22 }], { f: 1.3 }); }
    this.za(2.9, () => { this.gloz('oddech', 0.9, { ref: 3 }); }); this.za(4.0, () => { this.gloz('fukT', 1, { ref: 3, tempo: 0.9 }); const n = T.pg(0, 0, 1.4); this.pyl.chmura(n, 0.16, 3, V(-1.6, -0.4, 0.3), 0.16, [0.9, 0.95, 0.95]); }); this.za(4.4, () => this.gloz('warkot', 0.9, { ref: 4 })); yield this.wolny();
    // kłapnięcie tuż przed graczem
    { const c = V(g.x, clamp(g.y - 0.35, 0.8, 1.5), g.z), d = V(4.6, 1.9, tvZ).sub(c).setY(0).normalize(); c.addScaledVector(d, 1.0); c.x = Math.max(c.x, 2.15); yield* this.kes(c, { przechyl: 0.25 }); } yield 0.4; yield* this.ryk(g, 2.6, 'rykKr');
    // ---------- 3. rozwala mur po obu stronach dziury ----------
    yield* this.podejdz(7.7, 0.5); yield* this.cios(V(5.2, 3.0, -0.6), V(4.1, 1.95, 1.25), { r: 1.0, wyrwij: true, kier: V(-1, -0.12, 0.35).normalize() }); yield 0.3; yield* this.cios(V(5.1, 2.9, 0.4), V(4.0, 1.9, -1.75), { r: 1.0, wyrwij: true, kier: V(-1, -0.12, -0.3).normalize() }); yield 0.7;
    // ---------- 4. wyrywa kawał sufitu ----------
    yield* this.podejdz(7.1, -0.2); { const c = this.najblizszy(suf, V(2.3, P.H, -0.2)); if (c) yield* this.kes(c, { szuk: suf, ile: 5, r: 0.75, bok: 1, chwyt: 4 }); } yield 0.4; T.patrz = g; this.gloz('warkot', 0.8); yield 1.0;
    // ---------- 5. wchodzi do środka ----------
    { const c = this.dalekoOdGracza(V(2.9, 0, 0.25), 1.3); yield* this.tupnij(Math.max(c.x, 2.8), c.z); } yield* this.podejdz(6.0, -0.35, null, 1.1);
    // choinka
    T.nisko = 0.6;
    { const ch = P.ciala.find((k) => k.nazwa === 'Choinka'); if (ch) { yield* this.podejdz(6.0, -1.0, ch.p); const c = ch.p.clone().add(V(0, 0.35, 0)); yield* this.kes(c, { szuk: (k) => k === ch, ile: 1, r: 1.6, bok: -1, chwyt: 5, rzut: V(6, 5, -4) }); } }
    // okna od strony północnej
    yield* this.podejdz(5.7, -0.8, V(1.4, 0, -2.8)); yield* this.cios(V(3.4, 3.1, -1.4), V(2.2, 1.9, -1.95), { r: 1.15, kier: V(-0.45, -0.12, -1).normalize(), sila: 5.5 }); A.graj('szklo', V(1.2, 1.6, P.z0), 1, { ref: 4 }); yield 0.5; yield* this.ryk(g, 3.4);
    // ---------- 6. południowa część: stół, drzwi, sufit ----------
    yield* this.podejdz(6.2, 1.3, V(1.6, 0, 1.9)); { const c = this.najblizszy(suf, V(1.7, P.H, 1.6)); if (c) yield* this.kes(c, { szuk: suf, ile: 5, r: 0.8, bok: -1, rzut: V(5, 5, 4) }); } yield* this.cios(V(4.3, 3.1, 1.6), V(2.9, 1.75, 2.2), { r: 1.15, kier: V(-0.35, -0.2, 1).normalize(), sila: 5.5 });
    { const c = this.dalekoOdGracza(V(2.8, 0, 1.6), 1.3); yield* this.tupnij(Math.max(c.x, 2.7), c.z, Math.atan2(-4.2, 0.4)); }
    // ---------- 7. zrywa resztę dachu ----------
    yield* this.podejdz(5.6, -0.2); { const c = this.najblizszy(suf, V(1.2, P.H, 0.3)); if (c) yield* this.kes(c, { szuk: suf, ile: 6, r: 0.9, bok: 1, rzut: V(4, 6, 3) }); }
    // ściana za plecami gracza zostaje cała: to ona trzyma wrażenie, że wciąż jesteśmy w swoim pokoju
    yield* this.podejdz(5.4, 0.3, g); this.gloz('warkot', 0.8); yield 0.9;
  }
  // ---------- Biuro: pokój jest dwa razy głębszy, więc zwierzę musi wejść do środka ----------
  *rozbiorkaBiura() {
    const { pokoj: P, trex: T, dzw: A } = this, W = V(1, 0, 0), g = this.glowa, tvZ = P.tv.z, suf = (k) => k.rodzaj === 'sufit' || k.nazwa === 'Lampa';
    // ---------- wsuwa łeb przez wyrwę, coraz bliżej widza ----------
    T.nisko = 0.95; yield* this.podejdz(6.5, tvZ, null, 1.3); { const h = T.K.glowa.P.clone(), k0 = W.clone().negate(), k1 = V(g.x - 3.2, g.y - 0.25 - 1.95, g.z - tvZ).normalize(), a = V(3.6, 2.2, tvZ), b = V(2.95, 1.85, tvZ + 0.05); T.glowaPo([{ t: 0, p: h, kier: k0 }, { t: 1.8, p: a, kier: k1, kuc: 0.15 }, { t: 3.0, p: b, kier: k1, kuc: 0.25, roll: 0.12 }, { t: 4.4, p: b.clone().add(V(-0.08, 0.05, 0.05)), kier: k1, kuc: 0.25, roll: -0.14, pysk: 0.12 }, { t: 5.4, p: b, kier: k1, kuc: 0.25, pysk: 0.22 }], { f: 1.3 }); }
    this.za(3.0, () => { this.gloz('oddech', 0.9, { ref: 3 }); }); this.za(4.1, () => { this.gloz('fukT', 1, { ref: 3, tempo: 0.9 }); const n = T.pg(0, 0, 1.4); this.pyl.chmura(n, 0.16, 3, V(-1.6, -0.4, 0.3), 0.16, [0.9, 0.95, 0.95]); }); this.za(4.9, () => this.gloz('warkot', 0.9, { ref: 4 })); yield this.wolny();
    yield* this.kes(V(Math.max(g.x + 1.2, 1.15), 1.35, g.z), { przechyl: 0.25 }); yield 0.4; yield* this.ryk(g, 2.6, 'rykKr');
    // ---------- szeroka ściana: szafy z prawej, regał z lewej ----------
    yield* this.podejdz(6.4, 0.5); yield* this.cios(V(5.0, 3.0, -0.4), V(3.7, 1.95, 1.5), { r: 1.1, wyrwij: true, kier: V(-1, -0.12, 0.35).normalize() }); yield 0.2; yield* this.cios(V(4.9, 2.9, 0.4), V(3.6, 1.8, -1.9), { r: 1.1, wyrwij: true, kier: V(-1, -0.12, -0.35).normalize() }); yield 0.4;
    yield* this.podejdz(6.3, 1.7); yield* this.cios(V(5.0, 3.0, 1.2), V(3.6, 1.8, 3.0), { r: 1.15, wyrwij: true, kier: V(-1, -0.14, 0.45).normalize() }); yield 0.4;
    // ---------- kawał sufitu, potem noga w środku pokoju ----------
    yield* this.podejdz(6.0, -0.2); { const c = this.najblizszy(suf, V(1.9, P.H, -0.2)); if (c) yield* this.kes(c, { szuk: suf, ile: 6, r: 0.85, bok: 1, chwyt: 4 }); } yield 0.3; T.patrz = g; this.gloz('warkot', 0.8); yield 0.9;
    { const c = this.dalekoOdGracza(V(2.5, 0, 0.1), 1.6); yield* this.tupnij(Math.max(c.x, 1.9), c.z); } T.nisko = 0.6; yield 0.3;
    // ---------- strona drzwi (lewa) ----------
    yield* this.podejdz(4.7, -0.9, V(1.2, 0, -3.7)); yield* this.cios(V(2.9, 3.1, -2.1), V(1.75, 1.9, -3.05), { r: 1.2, kier: V(-0.55, -0.12, -1).normalize(), sila: 5.5 }); yield 0.4; yield* this.ryk(g, 3.4);
    // ---------- strona okna (prawa): sufit, mur, stół ----------
    yield* this.podejdz(4.8, 1.2, V(0.9, 0, 3.0)); { const c = this.najblizszy(suf, V(0.9, P.H, 1.9)); if (c) yield* this.kes(c, { szuk: suf, ile: 6, r: 0.85, bok: -1, rzut: V(5, 5, 4) }); } yield* this.cios(V(3.2, 3.1, 2.2), V(1.9, 1.75, 3.2), { r: 1.2, kier: V(-0.45, -0.2, 1).normalize(), sila: 5.5 });
    { const c = this.dalekoOdGracza(V(1.1, 0, 1.75), 1.6); yield* this.tupnij(c.x, c.z, Math.atan2(-4, 0.6)); }
    // ---------- reszta dachu, już nad samym widzem ----------
    yield* this.podejdz(4.3, -0.1); { const c = this.najblizszy(suf, V(0.1, P.H, -0.3)); if (c) yield* this.kes(c, { szuk: suf, ile: 7, r: 0.95, bok: 1, rzut: V(4, 6, 3) }); }
    // ściana z lodówką za plecami widza zostaje cała
    yield* this.podejdz(4.1, 0.0, g); this.gloz('warkot', 0.8); yield 0.9;
  }

  // chwila uderzenia: ściana z telewizorem i brzeg sufitu, światło dzienne wpada do pokoju
  wylom() {
    const P = this.pokoj, z = P.tv.z; this.wyrwa = 1; this.dzungla.g.visible = this.dip.g.visible = true; this.dipTnie = true; P.uderz(V(P.x1, 1.45, z), this.biuro ? 1.35 : 0.98, V(-4.4, 0.6, 0), { rozrzut: 1.7 }); if (this.biuro) P.uderz(V(P.x1, 2.2, z), 0.8, V(-3.6, 1.2, 0), { rozrzut: 1.4 }); P.uwolnijMeble(); P.swiatlo();
    this.dzw.graj('mur', V(3.2, 1.6, z), 1, { ref: 8, tempo: 0.7, przerwa: 0 }); this.dzw.graj('osuwa', V(3, 1, z), 1, { ref: 6 }); this.dudni(V(2.6, 1, z), 6); this.wibracja(1, 600); this.pyl.chmura(V(3.1, 1.5, z), 0.7, 11, V(-2.4, 0.4, 0), 0.42); this.pyl.okruchy(V(3.2, 1.6, z), 60, V(-3.4, 1, 0), 1, 2.2);
  }
  zgniec(p) { const P = this.pokoj; P.uderz(p, 0.8, V(-0.6, 1.4, 0), { rozrzut: 1.5, promien: 2.4 }); this.dzw.graj('drewno', p, 1, { ref: 3, tempo: 0.8 }); this.pyl.chmura(V(p.x, 0.2, p.z), 0.5, 6, V(0, 0.4, 0), 0.4); }
  najblizszy(f, p) { let b = null, bd = 9; for (const k of this.pokoj.murK) if (!k.wolne && f(k)) { const d = k.p.distanceTo(p); if (d < bd) { bd = d; b = k; } } return b && this.dalekoOdGracza(b.p.clone(), 0.75); }
  // osłabione resztki muru sypią się jedna po drugiej, z dala od gracza
  reszta() { const P = this.pokoj; for (const k of P.murK) if (!k.wolne && !k.spada && (k.rodzaj === 'sufit' || (k.nazwa !== 'Sciana_W' && k.p.y > 1.5 && Math.random() < 0.35))) { k.spada = true; const d = Math.hypot(k.p.x - this.glowa.x, k.p.z - this.glowa.z); P.opoznione.push([P.czas + rnd(0.3, 5) + (d < 1 ? 2 : 0), k]); } }
}
