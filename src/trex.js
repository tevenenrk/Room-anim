import * as THREE from 'three';
import { V, Q, X, Y, clamp, lerp, gl, zak, wrap, rnd, szum1, klatki, Sprezyna, SprezynaV, staw, obrotMiedzy } from './matma.js';
import { Dino, Noga } from './dino.js';

// Tyranozaur. Każda klatka: ciało → stopy (stoją, aż trzeba zrobić krok) → miednica → tułów i szyja dosięgają głową celu → ogon i łapy bezwładnie.
const _a = V(), _b = V(), _c = V(), _d = V(), _q = Q(), _q2 = Q(), _m = new THREE.Matrix4(), B0 = V(1, 0, 0);
const obrX = (a, q = Q()) => q.setFromAxisAngle(X, a), RAD = Math.PI / 180;
const SZ = ['szyja1', 'szyja2', 'szyja3', 'szyja4', 'glowa'];

export class Trex extends Dino {
  constructor(gltf) {
    super(gltf, { luski: 0.15, promienOka: 0.062, oko: { bialko: '#3a2412', srodek: '#ffcf4a', tecz: '#d98a16', brzeg: '#6a3208', zr: [7, 27], skora: '#33241a' } });
    this.pos = V(); this.yaw = 0; this.v = 0; this.vb = 0; this.om = 0; this.przod = V(0, 0, 1); this.bok = V(1, 0, 0);
    this.ziemia = () => 0; this.patrz = null; this.droga = null; this.cel = null; this.akcja = null; this.kolejka = [];
    this.nogi = [1, -1].map((s) => new Noga({ s, l: s > 0 ? 'L' : 'P' })); this.czasPodp = 1; this.rozstaw = 0.5;
    const k = this.K; this.L1 = k.udoL.p0.distanceTo(k.lydkaL.p0); this.L2 = k.lydkaL.p0.distanceTo(k.stopaL.p0); this.r3 = k.stopaL.p0.clone().sub(k.palceL.p0); this.L3 = Math.hypot(this.r3.y, this.r3.z); this.kat3 = Math.atan2(-this.r3.z, this.r3.y);
    this.dl = SZ.slice(0, -1).map((n, i) => k[n].p0.distanceTo(k[SZ[i + 1]].p0)); this.zasieg = this.dl.reduce((a, b) => a + b, 0);
    this.sp = { y: new Sprezyna(0, 1.7, 0.5), kuc: new Sprezyna(0, 1.6, 0.9), bok: new Sprezyna(0, 1.5, 0.85), pochyl: new Sprezyna(0, 1.4, 0.8), skret: new Sprezyna(0, 1.4, 0.8), przechyl: new Sprezyna(0, 1.6, 0.7), twist: new Sprezyna(0, 1.8, 0.8), wysun: new Sprezyna(0, 1.3, 0.9), pysk: new Sprezyna(0.05, 6, 0.75), roll: new Sprezyna(0, 2.5, 0.7), lapy: new Sprezyna(0, 2.4, 0.35), ogY: new Sprezyna(0, 0.9, 0.7), ogP: new Sprezyna(0, 0.9, 0.7) };
    this.glP = new SprezynaV(V(0, 4.3, 3.5), 1.3, 0.85); this.glK = new SprezynaV(V(0, 0, 1), 1.8, 0.8); this.szP = SZ.map((n) => k[n].p0.clone());
    this.og = Array.from({ length: 10 }, (_, i) => ({ y: new Sprezyna(0, 1.5 - i * 0.075, 0.32), p: new Sprezyna(0, 1.7 - i * 0.08, 0.38) }));
    this.oddech = 0; this.nisko = 0; this.wysoko = 0; this.wys = 0; this.glos = 0; this.nis = 0; this.zadyszka = 0.25; this.kan = {}; this.wst = 0; this.glS = 1.1; k.glowa.S = V(1.1, 1.1, 1.1); k.zuchwa.S = k.glowa.S; k.jezyk.S = k.glowa.S;
  }
  // punkt głowy z pozy spoczynkowej (głowa jest lekko powiększona względem stawu)
  pg(x, y, z, out = V(), kosc = 'glowa') { const k = this.K[kosc]; return out.set(x, y, z).multiplyScalar(this.glS).applyQuaternion(k.R).add(k.P); }
  get nos() { return this.pg(0, -0.02, 1.4, this._nos ||= V()); }

  ustaw(x, z, yaw) {
    this.pos.set(x, this.ziemia(x, z), z); this.yaw = yaw; this.v = this.vb = this.om = 0; this.hamuj = 1; this.osie(); this.droga = null; this.cel = null; this.akcja = null; this.kolejka.length = 0;
    for (const n of this.nogi) { this.idealna(n, 0, _a); _a.y = this.ziemia(_a.x, _a.z); n.ustaw(_a, yaw); } this.sp.y.ustaw(0); this.doTup = null; this._h = this._skr = undefined; for (const n of this.nogi) n.bg = n.zd = undefined; this.glP.ustaw(V(0, 4.3, 3.5)); this.glK.ustaw(V(0, 0, 1));
  }
  osie() { this.przod.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.bok.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  lok(p, out = V()) { const x = p.x - this.pos.x, z = p.z - this.pos.z; return out.set(x * this.bok.x + z * this.bok.z, p.y - this.pos.y, x * this.przod.x + z * this.przod.z); }
  swi(p, out = V()) { const { x, y, z } = p; return out.set(this.pos.x + x * this.bok.x + z * this.przod.x, this.pos.y + y, this.pos.z + x * this.bok.z + z * this.przod.z); }
  // ---------- polecenia ----------
  idz(punkty, v = 1.9, yawKon) { this.droga = { P: punkty.map((p) => V(p[0], 0, p[1])), v, yawKon, i: 0 }; this.cel = null; return this; }
  stan(x, z, yaw, v = 1.2) { this.cel = { x, z, yaw, v }; this.droga = null; return this; }
  zrob(a) { if (this.akcja) this.kolejka.push(a); else { this.akcja = a; a.t = 0; a.zd = 0; } return this; }
  get wolny() { return !this.akcja && !this.kolejka.length; }

  idealna(n, dtP, out) {
    const yaw = this.yaw + this.om * dtP, c = Math.cos(yaw), s = Math.sin(yaw), w = lerp(this.rozstaw, 0.3, clamp(this.v / 2.2)) * n.s, z = 0.14 + this.sp.wysun.x * 0.6;
    return out.set(this.pos.x + (this.przod.x * this.v + this.bok.x * this.vb) * dtP + c * w + s * z, 0, this.pos.z + (this.przod.z * this.v + this.bok.z * this.vb) * dtP - s * w + c * z);
  }
  ruch(dt) {
    let vC = 0, vbC = 0, omC = 0;
    if (this.droga) {
      const D = this.droga, P = D.P[D.i], dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz), ost = D.i === D.P.length - 1; const want = Math.atan2(dx, dz), e = wrap(want - this.yaw);
      if (d < (ost ? 0.45 : 2.2)) { if (ost) { this.cel = { x: P.x, z: P.z, yaw: D.yawKon ?? this.yaw, v: 1 }; this.droga = null; } else D.i++; }
      else { { const m = lerp(0.42, 0.75, clamp(this.v / 1.4)); omC = clamp(e * 1.3, -m, m); } vC = D.v * clamp(1.25 - Math.abs(e) * 0.9, 0.15, 1) * (ost ? clamp(d / 2.6, 0.3, 1) : 1); }
    } else if (this.cel) {
      const C = this.cel, dx = C.x - this.pos.x, dz = C.z - this.pos.z, f = dx * this.przod.x + dz * this.przod.z, b = dx * this.bok.x + dz * this.bok.z, e = wrap(C.yaw - this.yaw); vC = clamp(f * 1.4, -C.v * 0.7, C.v); vbC = clamp(b * 1.3, -C.v * 0.42, C.v * 0.42); omC = clamp(e * 1.4, -0.55, 0.55);
      if (Math.abs(f) < 0.05) vC = 0; if (Math.abs(b) < 0.05) vbC = 0; if (Math.abs(e) < 0.02) omC = 0;
    }
    const a = 1 - Math.exp(-dt * 2.4); this.v += (vC - this.v) * a; this.vb += (vbC - this.vb) * a; this.om += (omC - this.om) * (1 - Math.exp(-dt * 3));
    /* tułów nie ucieka stojącej stopie: gdy została za bardzo z tyłu albo z boku, ciało zwalnia i czeka na krok */
    let h = 1; { const s = Math.hypot(this.v, this.vb); if (s > 0.05) for (const n of this.nogi) if (!n.wPow) { this.idealna(n, 0, _a); const l = ((_a.x - n.p.x) * (this.przod.x * this.v + this.bok.x * this.vb) + (_a.z - n.p.z) * (this.przod.z * this.v + this.bok.z * this.vb)) / s, m = lerp(0.42, 0.95, clamp(Math.abs(this.v) / s * 1.2 - 0.2)); h = Math.min(h, 1 - 0.92 * zak(m, m + 0.35, l)); } this.hamuj = (this.hamuj ?? 1) + (h - (this.hamuj ?? 1)) * Math.min(1, dt * 14); h = this.hamuj; }
    this.yaw += this.om * lerp(0.4, 1, h) * dt; this.osie(); this.pos.addScaledVector(this.przod, this.v * h * dt).addScaledVector(this.bok, this.vb * h * dt);
    // ---------- kroki ----------
    const [L, P] = this.nogi, wPow = L.wPow || P.wPow, pr = Math.hypot(this.v, this.vb); this.czasPodp = wPow ? 0 : this.czasPodp + dt;
    if (!wPow && this.doTup) { this.doTup(); this.doTup = null; }
    else if (!wPow && this.czasPodp > lerp(0.16, 0.05, clamp(pr / 2.5))) {
      let naj = null, bl = 0; for (const n of this.nogi) { this.idealna(n, 0, _a); const ex = _a.x - n.p.x, ez = _a.z - n.p.z, e = Math.hypot(ex * this.przod.x + ez * this.przod.z, (ex * this.bok.x + ez * this.bok.z) * 1.45), y = Math.abs(wrap(this.yaw - n.yaw)); let b = e + y * 0.75; if (pr > 0.4 && n !== this.ostatnia) b += 0.25; if (n.zakaz) b = 0; if (b > bl) { bl = b; naj = n; } }
      const dlk = clamp(0.75 + pr * 0.5, 0.75, 1.9); if (naj && bl > (pr > 0.25 ? dlk * 0.46 : 0.3)) {
        const T = clamp(0.86 - pr * 0.13, 0.46, 0.82); this.idealna(naj, T, _a); const vx = this.przod.x * this.v + this.bok.x * this.vb, vz = this.przod.z * this.v + this.bok.z * this.vb; if (pr > 0.2) { _a.x += (vx / pr) * dlk * 0.42 * clamp(pr); _a.z += (vz / pr) * dlk * 0.42 * clamp(pr); }
        naj.start(_a, this.yaw + this.om * T * 1.2, T, lerp(0.3, 0.52, clamp(pr / 2))); naj.sila = 0.5 + 0.3 * pr; this.ostatnia = naj; }
    }
    for (const n of this.nogi) if (n.krok(dt, this.ziemia)) { this.sp.y.v -= 0.42 * n.sila; this.sp.lapy.v += 1.6 * n.sila; for (const o of this.og) o.p.v += 0.10 * n.sila; this.wst = n.sila; this.naKrok?.(n.p, n.sila, n); if (n.potem) { const f = n.potem; n.potem = null; f(n.p); } }
    this.pos.y += (this.ziemia(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 3);
  }

  update(dt) {
    this._dt = dt; this.czas += dt; const t = this.czas, S = this.sp, K = this.K; this.nis += (this.nisko - this.nis) * Math.min(1, dt * 1.1); this.wys += (this.wysoko - this.wys) * Math.min(1, dt * 1.6); this.ruch(dt);
    // ---------- akcje: kanały głowy, paszczy i ciała ----------
    const k = this.kan; Object.assign(k, { gl: null, kier: null, pysk: 0.04 + 0.05 * this.zadyszka * (1 + Math.sin(this.oddech)), roll: 0, kuc: 0, f: 1.25, fk: 1.7, ogY: 0, ogP: 0, drz: 0, zm: 0, lapy: 0 });
    if (this.akcja) { const A = this.akcja; A.t += dt * (A.tempo || 1); while (A.zdarzenia && A.zd < A.zdarzenia.length && A.zdarzenia[A.zd][0] <= A.t) A.zdarzenia[A.zd++][1](this); A.f(this, A.t, k); if (A.t >= A.T) { this.akcja = this.kolejka.shift() || null; if (this.akcja) { this.akcja.t = 0; this.akcja.zd = 0; } A.koniec?.(this); } }
    // paszcza, gardło i drżenie idą za głośnością nagrania, które właśnie słychać
    if (this.glos > 0.01) { const g = this.glos; if (this.akcja) k.pysk *= 0.80 + 0.24 * g; else { k.pysk += 0.20 * g; k.ogP += 0.1 * g; } k.drz = Math.max(k.drz * (0.5 + 0.6 * g), 0.30 * g); this.zadyszka = Math.max(this.zadyszka, 0.3 + 0.3 * g); }
    const pr = Math.hypot(this.v, this.vb), idzie = clamp(pr / 1.6), [L, P] = this.nogi, wP = L.wPow ? L : P.wPow ? P : null, sw = wP ? Math.sin(Math.PI * wP.u) : 0;
    this.oddech += dt * (1.5 + this.zadyszka * 3.2); const od = Math.sin(this.oddech) * (0.6 + this.zadyszka); this.zadyszka = Math.max(0.2, this.zadyszka - dt * 0.03);
    // domyślnie głowa patrzy na cel, czasem węszy i rozgląda się
    const cel = _c, ki = _d; if (k.gl) { this.lok(k.gl, cel); } else {
      // jak u ptaka: głowa stoi nieruchomo, potem szybko przeskakuje w nowe miejsce
      if ((this.doSkoku = (this.doSkoku ?? 1) - dt) < 0) { this.doSkoku = rnd(0.5, 1.9) * (idzie > 0.5 ? 1.5 : 1); this.skY = rnd(-1, 1) * 0.13; this.skP = rnd(-1, 1) * 0.07; this.skR = rnd(-1, 1) * 0.11; }
      let yw = 0, pt = 0.04; if (this.patrz) { this.lok(this.patrz, _a); yw = clamp(Math.atan2(_a.x, _a.z), -1.25, 1.25); pt = clamp(Math.atan2(4.2 - _a.y, Math.hypot(_a.x, _a.z)), -0.3, 0.8); } else yw = szum1(t * 0.55, 2) * 0.55 * (1 - idzie * 0.6);
      yw += (this.skY || 0) + szum1(t * 0.5, 5) * 0.03; pt += this.skP || 0; k.roll += this.skR || 0; k.f = 1.7; k.fk = 2.7; const r = 3.45 - 0.1 * idzie - 0.75 * this.wys; cel.set(Math.sin(yw * 0.62) * r, 4.28 + 0.45 * this.wys - this.nis * 1.55 - pt * (0.9 - 0.7 * this.nis) - 0.14 * idzie + szum1(t * 0.7) * 0.06 + od * 0.02, Math.cos(yw * 0.62) * r); if (!k.kier) k.kier = this.swiatKier(Math.sin(yw) * Math.cos(pt), -Math.sin(pt), Math.cos(yw) * Math.cos(pt), this._k0 ||= V()); k.roll += szum1(t * 0.6, 9) * 0.05;
    }
    if (k.drz) { cel.x += Math.sin(t * 41) * 0.022 * k.drz; cel.y += Math.sin(t * 47 + 1) * 0.018 * k.drz; k.roll += Math.sin(t * 35) * 0.035 * k.drz; }
    const g = this.glP.krok(dt, cel, k.f, 0.82); ki.set(k.kier.x * this.bok.x + k.kier.z * this.bok.z, k.kier.y, k.kier.x * this.przod.x + k.kier.z * this.przod.z); const kd = this.glK.krok(dt, ki, k.fk, 0.8);
    // ---------- miednica i tułów ----------
    const hx = g.x, hz = g.z, hy = g.y - 3.25 - S.y.x + S.kuc.x, D = Math.hypot(hx, hy, hz), el = Math.atan2(hy, Math.hypot(hx, hz)), yt = Math.atan2(hx, Math.max(0.6, hz));
    const poch = S.pochyl.krok(dt, clamp((0.295 - el) * 0.85, -0.5, 0.72) + 0.05 * idzie + clamp(-(this.v - (this._v0 ?? 0)) / Math.max(dt, 1e-3) * 0.02, -0.05, 0.05), 2.2), skr = S.skret.krok(dt, clamp(yt * 0.62, -0.62, 0.62), 2.2); this._v0 = this.v;
    S.wysun.krok(dt, clamp(D - 3.55, -0.95, 0.65), 2.4); const roz = L.p.distanceTo(P.p);
    S.kuc.krok(dt, k.kuc + clamp((2.4 - g.y) * 0.24, 0, 0.55) + Math.max(0, roz - 1.2) * 0.12, 2.2);
    S.y.krok(dt, wP ? 0.10 * sw * idzie - 0.035 : -0.02 * idzie, 1.9, 0.42); S.bok.krok(dt, wP ? -wP.s * lerp(0.17, 0.12, idzie) : 0, 1.35, 0.85);
    const fz = (n) => (n.p.x - this.pos.x) * this.przod.x + (n.p.z - this.pos.z) * this.przod.z; S.twist.krok(dt, clamp((fz(P) - fz(L)) * 0.10, -0.16, 0.16), 2.4); S.przechyl.krok(dt, (wP ? wP.s * 0.085 * sw : 0) - this.om * this.v * 0.05, 1.8);
    const mi = K.miednica, R0 = _q.setFromAxisAngle(Y, this.yaw); mi.P.set(S.bok.x, 3.25 + S.y.x - S.kuc.x, S.wysun.x - poch * 0.12); this.swi(mi.P, mi.P);
    const obr = (px, sk, rl, out = Q()) => out.setFromEuler(new THREE.Euler(px, sk, rl, 'YXZ'));
    mi.R.copy(R0).multiply(obr(poch * 0.42, S.twist.x + skr * 0.16, S.przechyl.x)); this.dziecko('ledzwie', 'miednica', obr(poch * 0.3 + od * 0.004, skr * 0.42 - S.twist.x * 0.9, -S.przechyl.x * 0.8)); this.dziecko('klatka', 'ledzwie', obr(poch * 0.28, skr * 0.42 - S.twist.x * 0.5, 0));
    const b = 0.5 + 0.5 * od; K.klatka.S ||= V(); K.klatka.S.set(1 + 0.028 * b, 1 + 0.02 * b, 1); K.ledzwie.S ||= V(); K.ledzwie.S.set(1 + 0.018 * (1 - b), 1 + 0.02 * (1 - b), 1);
    // ---------- szyja: łańcuch od klatki do stawu głowy ----------
    const C = this.szP; this.dziecko('szyja1', 'klatka'); C[0].copy(K.szyja1.P); _q2.copy(K.klatka.R); for (let i = 1; i < 5; i++) C[i].copy(K[SZ[i]].p0).sub(K[SZ[i - 1]].p0).applyQuaternion(_q2).add(C[i - 1]);
    const g1 = _a.copy(g); { const dz = g1.z - this.lok(C[0], _b).z; if (dz < 1.3) g1.z += 0.5 + 0.8 * Math.exp((dz - 1.3) / 0.8) - dz; }      // głowa nie wchodzi we własną pierś
    const koniec = this.swi(g1, V()), kg = this.swiatKier(kd.x, kd.y, kd.z, V()).normalize(), dirP = V(0, 0.52, 0.85).applyQuaternion(K.klatka.R), dirK = kg.clone().lerp(_b.copy(koniec).sub(C[0]).normalize(), 0.45).add(V(0, 0.10, 0)).normalize(); this.luk(C, this.dl, this.zasieg, koniec, dirP, dirK, this.zasieg * 1.5);
    // głowa: kierunek + przechył
    const gK = K.glowa, kier = this.swiatKier(kd.x, kd.y, kd.z, _c).normalize(); S.roll.krok(dt, k.roll); _b.crossVectors(Y, kier).normalize(); obrotMiedzy(gK.R, Z0, B0, kier, _b); gK.R.multiply(_q2.setFromAxisAngle(Z0, S.roll.x)); gK.P.copy(C[4]);
    this.szyjaKosci(SZ, C, V(1, 0, 0).applyQuaternion(K.klatka.R), gK.R, dt, 0.25);
    // żuchwa, język
    const pk = S.pysk.krok(dt, k.pysk, k.fp || 5); const zu = K.zuchwa; zu.P.copy(zu.p0).sub(gK.p0).multiplyScalar(this.glS).applyQuaternion(gK.R).add(gK.P); zu.R.copy(gK.R).multiply(obrX(lerp(-26, 21, pk) * RAD, _q2));
    const je = K.jezyk; je.P.copy(je.p0).sub(zu.p0).multiplyScalar(this.glS).applyQuaternion(zu.R).add(zu.P); je.R.copy(zu.R).multiply(obrX((-0.10 * pk + Math.sin(t * 31) * 0.05 * k.drz) * 1, _q2));
    // ---------- ogon ----------
    const oy = S.ogY.krok(dt, k.ogY - skr * 0.55), op = S.ogP.krok(dt, k.ogP + poch * 0.35);
    for (let i = 0; i < 10; i++) {
      const o = this.og[i], w = 0.4 + i / 10; o.y.krok(dt, -this.om * 0.16 * w - oy * 0.13 + Math.sin(t * (0.9 + idzie * 1.2) - i * 0.55) * (0.018 + 0.020 * idzie) * w * 1.6 - S.twist.x * (i < 3 ? 0.62 : 0.10)); o.p.krok(dt, op * 0.09 - 0.01 + Math.sin(t * 0.7 - i * 0.4) * 0.008);
      this.dziecko('ogon' + (i + 1), i ? 'ogon' + i : 'miednica', obr(-o.p.x, o.y.x, 0, _q2));
    }
    // ---------- łapy ----------
    const la = S.lapy.krok(dt, k.lapy + szum1(t * 1.1, 4) * 0.12); for (const [l, s] of [['L', 1], ['P', -1]]) { this.dziecko('ramie' + l, 'klatka', obr(-0.15 - la * 0.5 - poch * 0.3, 0, s * 0.08 + la * 0.1 * s, _q2)); this.dziecko('przedramie' + l, 'ramie' + l, obr(-0.1 + la * 0.6, 0, 0, _q2)); this.dziecko('dlon' + l, 'przedramie' + l, obr(0.2 + Math.sin(t * 1.9 + s) * 0.15 + la * 0.5, 0, 0, _q2)); }
    for (const n of this.nogi) this.noga(n);
    // miękkie części: podgardle wydyma się przy ryku, brzuch dogania ciało po każdym kroku
    const pg = this.miekkie(dt, 'podgardle', 'szyja3', 3.4, 0.28, 0.10), br = this.miekkie(dt, 'brzuch', 'klatka', 2.5, 0.24, 0.11); if (pg) { const w = 1 + 0.10 * k.drz * (0.6 + 0.4 * Math.sin(t * 23)) + 0.03 * od + 0.05 * clamp(this.lyk || 0); (pg.S ||= V()).set(w, w, 1); } if (br) (br.S ||= V()).set(1 + 0.02 * b, 1 + 0.025 * b, 1);
    this.zmruz = k.zm; this.oczyKrok(dt, this.patrz); this.zapisz();
  }
  swiatKier(x, y, z, out) { return out.set(x * this.bok.x + z * this.przod.x, y, x * this.bok.z + z * this.przod.z); }
  noga(n) {
    const K = this.K, l = n.l, h = this.pkt('miednica', K['udo' + l].p0, _a), fp = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)), fb = V(Math.cos(n.yaw), 0, -Math.sin(n.yaw)), mt = V(n.p.x, n.p.y + 0.24, n.p.z), u = n.wPow ? clamp(n.u) : 0;
    const x = (h.x - mt.x) * fp.x + (h.z - mt.z) * fp.z; let th = this.kat3 + 0.05 - 0.5 * clamp(x / 1.0, -0.7, 1.35), pal = 0; if (n.wPow) { const s = Math.sin(Math.PI * Math.min(1, u * 1.05)); th = lerp(th, 1.25, s * gl(n.h / Math.max(0.35, n.wys * 0.75))); pal = klatki([[0, 0], [0.12, 0.55], [0.35, 1.0], [0.62, 0.55], [0.85, -0.28], [1, 0]], u); }
    mt.y += Math.max(0, pal) * 0.10; const an = V(), L12 = (this.L1 + this.L2) * 0.992; const kost = (d) => an.copy(mt).addScaledVector(Y, Math.cos(th - d) * this.L3).addScaledVector(fp, -Math.sin(th - d) * this.L3).distanceTo(h) - L12; let zd = 0; if (kost(0) > 0) { let a = 0, b = clamp(th - Math.atan2(-x, h.y - mt.y), 0, 1.12); for (let i = 0; i < 9; i++) { zd = (a + b) / 2; if (kost(zd) > 0) a = zd; else b = zd; } } n.zd = lerp(n.zd ?? 0, zd, 1 - Math.exp(-this._dt * 25)); kost(n.zd);      // śródstopie prostuje się dokładnie tyle, ile brakuje nodze
   
    const pb = fb.clone().lerp(this.bok, 0.4).normalize(), ko = V(); staw(ko, h, an, this.L1, this.L2, this.zgiecie(n, h, an, pb, 1, n.s * 0.24, this._dt));
    const d = (a, b) => _d.copy(K[b + l].p0).sub(K[a + l].p0); this.odcinek('udo' + l, d('udo', 'lydka'), h, ko, B0, pb); this.odcinek('lydka' + l, d('lydka', 'stopa'), ko, an, B0, pb); this.odcinek('stopa' + l, d('stopa', 'palce'), an, mt, B0, fb);
    // mięśnie pracują: udo i łydka grubieją, gdy noga dźwiga ciężar albo mocno się zgina
    const zg = clamp(1 - h.distanceTo(an) / (this.L1 + this.L2)), nap = n.nap = lerp(n.nap ?? 0, n.wPow ? 0.25 + zg * 1.6 : 0.75 + zg, 0.12), g1 = 1 + 0.045 * nap; (K['udo' + l].S ||= V()).set(g1, 1, g1); (K['lydka' + l].S ||= V()).set(1 + 0.055 * nap, 1, 1 + 0.055 * nap);
    const pa = K['palce' + l]; pa.P.copy(mt); pa.R.setFromAxisAngle(Y, n.yaw).multiply(obrX(pal, _q)); this.dziecko('czubki' + l, pa, obrX(pal * 0.75 - n.podb * (1 - n.podb) * 0.9 * (n.wPow ? 0 : 1), _q));
  }

  // ---------- gotowe ruchy ----------
  // ryk: wdech z cofnięciem głowy, wyrzut do przodu, drżenie, powrót
  ryk(cel, { T = 4.2, naRyk } = {}) {
    const c = cel.clone(); return this.zrob({ T, zdarzenia: [[0.72, () => naRyk?.()]], koniec: (s) => { s.zadyszka = 0.8; }, f: (s, t, k) => {
      const tk = T - 0.75, d = _a.copy(c).sub(s.pos).setY(0).normalize(), P = s._r1 ||= V(), kr = s._r2 ||= V(); const w = klatki([[0, 3.35], [0.65, 2.75], [1.05, 3.75], [tk, 3.6], [T, 3.4]], t), y = klatki([[0, 4.2], [0.65, 4.75], [1.05, 3.72], [tk * 0.6, 4.0], [tk, 4.15], [T, 4.25]], t);
      const boczny = Math.sin((t - 1) * 1.9) * 0.45 * zak(1, 1.6, t) * (1 - zak(tk - 0.4, tk, t)); P.copy(s.pos).addScaledVector(d, w); P.x += d.z * boczny; P.z -= d.x * boczny; P.y = s.pos.y + y - s.nis * 1.35; k.gl = P;
      const pt = klatki([[0, 0.1], [0.65, -0.12], [1.05, 0.2], [tk, 0.06], [T, 0.12]], t); kr.copy(c).sub(P).setY(0).normalize().multiplyScalar(Math.cos(pt)); kr.y = -Math.sin(pt); k.kier = kr; k.roll = -boczny * 0.25; k.pysk = klatki([[0, 0.05], [0.6, 0.22], [0.95, 1], [tk - 0.3, 0.95], [tk + 0.25, 0.35], [T, 0.06]], t); k.drz = zak(0.9, 1.1, t) * (1 - zak(tk - 0.2, tk + 0.1, t)); k.f = 2.6; k.fk = 2.6; k.kuc = klatki([[0, 0], [0.65, -0.08], [1.1, 0.24], [tk, 0.16], [T, 0]], t); k.ogP = klatki([[0, 0], [0.7, -0.45], [1.2, 0.6], [tk, 0.35], [T, 0]], t); k.zm = 0.35 * k.drz; k.lapy = k.drz * 0.9;
    } });
  }
  // uderzenie głową po torze: kl = [{ t, p: V, kier: V, pysk, roll, kuc }], zdarzenia = [[t, f]]; tempo sprężyny f
  glowaPo(kl, { zdarzenia, f = 3.4, T, ogY = 0, koniec } = {}) {
    const tor = (n) => ['x', 'y', 'z'].map((o) => kl.map((q) => [q.t, q[n][o]])), tp = tor('p'), tk = tor('kier'), sk = (n, d) => kl.map((q) => [q.t, q[n] ?? d]), ps = sk('pysk', 0.05), rl = sk('roll', 0), ku = sk('kuc', 0), P = V(), R = V();
    return this.zrob({ T: T ?? kl[kl.length - 1].t, zdarzenia, koniec, f: (s, t, k) => { P.set(klatki(tp[0], t), klatki(tp[1], t), klatki(tp[2], t)); R.set(klatki(tk[0], t), klatki(tk[1], t), klatki(tk[2], t)).normalize(); k.gl = P; k.kier = R; k.pysk = klatki(ps, t); k.roll = klatki(rl, t); k.kuc = klatki(ku, t); k.f = f; k.fk = f; k.fp = 9; k.ogY = ogY * Math.sin(Math.PI * clamp(t / this.akcja.T)); k.zm = 0.15; } });
  }
  // kłapnięcie w punkt: zamach, wyrzut, zatrzask; chwyt = szarpanie zdobyczą na boki i odrzucenie
  gryz(cel, { chwyt = 0, naKlap, naRzut, przechyl = 0.35, zDolu = 0, rzutBok = 1 } = {}) {
    const od = this.K.glowa.P.clone(), d = cel.clone().sub(V(this.pos.x, this.pos.y + 3.9, this.pos.z)).normalize(); d.y = clamp(d.y + zDolu, -0.92, 0.7); d.normalize(); const bk = V(d.z, 0, -d.x).normalize(), st = cel.clone().addScaledVector(d, -1.18 * this.glS), zam = st.clone().addScaledVector(d, -0.62).add(V(0, 0.5, 0)).addScaledVector(bk, przechyl);
    const k0 = V(0, 0, 1).applyQuaternion(this.K.glowa.R), K = [{ t: 0, p: od, kier: k0, pysk: 0.08 }, { t: 0.62, p: zam, kier: d.clone().add(V(0, -0.12, 0)), pysk: 0.5, roll: przechyl * 0.6, kuc: 0.05 }, { t: 0.74, p: zam, kier: d, pysk: 0.95, roll: przechyl, kuc: 0.12 }, { t: 0.98, p: st, kier: d, pysk: 0.9, roll: przechyl, kuc: 0.2 }, { t: 1.06, p: st.clone().addScaledVector(d, 0.06), kier: d, pysk: chwyt ? 0.16 : 0, roll: przechyl * 0.8, kuc: 0.2 }], ev = [[1.03, () => naKlap?.()]]; let t = 1.06;
    if (chwyt) { const srod = st.clone().addScaledVector(d, -0.55).add(V(0, 0.55, 0)); for (let i = 0; i < chwyt; i++) { const s = i % 2 ? -1 : 1, w = 0.62 * (1 - i * 0.09); t += i ? 0.25 : 0.34; K.push({ t, p: srod.clone().addScaledVector(bk, s * w).add(V(0, 0.12 * (i % 2), 0)), kier: d.clone().addScaledVector(bk, s * 0.75).add(V(0, 0.15, 0)), pysk: 0.16, roll: -s * 0.35, kuc: 0.12 }); } t += 0.38; K.push({ t, p: srod.clone().addScaledVector(bk, rzutBok * 0.9).add(V(0, 0.75, 0)), kier: d.clone().addScaledVector(bk, rzutBok * 1.1).add(V(0, 0.75, 0)), pysk: 0.75, roll: -rzutBok * 0.3 }); ev.push([t - 0.1, () => naRzut?.()]); }
    t += 0.75; const dom = V(this.pos.x, this.pos.y + 4.15 - this.nis * 1.4, this.pos.z).addScaledVector(this.przod, 3.3); K.push({ t, p: dom, kier: d.clone().setY(-0.15), pysk: 0.1 }); return this.glowaPo(K, { zdarzenia: ev, f: 3.8, ogY: rzutBok });
  }
  // cios zamkniętym pyskiem / czołem z a do b
  taran(a, b, { naCios, kier, T = 1.9, pysk = 0.05 } = {}) {
    const d = kier || b.clone().sub(a).normalize(), od = this.K.glowa.P.clone(), k0 = V(0, 0, 1).applyQuaternion(this.K.glowa.R), dom = V(this.pos.x, this.pos.y + 4.2 - this.nis * 1.4, this.pos.z).addScaledVector(this.przod, 3.3);
    return this.glowaPo([{ t: 0, p: od, kier: k0 }, { t: 0.6, p: a, kier: d, pysk, kuc: 0.05 }, { t: 0.72, p: a, kier: d, pysk, kuc: 0.12 }, { t: 1.0, p: b, kier: d, pysk, kuc: 0.22 }, { t: 1.14, p: b, kier: d, pysk: pysk + 0.1, kuc: 0.22 }, { t: T, p: dom, kier: this.przod.clone().setY(-0.1), pysk: 0.12 }], { zdarzenia: [[0.94, () => naCios?.()]], f: 3.6 });
  }
  // wysokie tupnięcie wskazaną nogą w punkt; stopa nigdy nie leci dalej, niż naprawdę sięga noga
  tup(strona, x, z, { T = 1.05, wys = 1.25, sila = 2.2, naTup } = {}) { this.doTup = () => { const n = this.nogi[strona > 0 ? 0 : 1], c = this.lok(V(x, 0, z), _a), dv = this.v * (this.hamuj ?? 1) * T * 0.7; c.set(n.s * clamp(c.x * n.s, 0.2, 0.85), 0, clamp(c.z, 0.3, 1.45 + Math.max(0, dv))); this.swi(c, c).y = 0; n.start(c, this.yaw, T, wys); n.sila = sila; n.potem = naTup; this.ostatnia = n; }; return this; }      // rusza, gdy obie stopy stoją
}
const Z0 = V(0, 0, 1);
