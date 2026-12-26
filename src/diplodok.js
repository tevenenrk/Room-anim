import * as THREE from 'three';
import { V, Q, X, Y, clamp, lerp, gl, zak, wrap, szum1, klatki, Sprezyna, SprezynaV, staw, obrotMiedzy } from './matma.js';
import { Dino, Noga } from './dino.js';

// Diplodok: ciężki, powolny czworonóg. Chód boczny (tył, przód tej samej strony), długa szyja prowadzona głową, ogon ciągnie się z opóźnieniem.
const _a = V(), _b = V(), _c = V(), _d = V(), _q = Q(), _q2 = Q(), B0 = V(1, 0, 0), Z0 = V(0, 0, 1);
const SR = 1.6;                                   // środek ciała (model: z = 1,6 m przed biodrami) jest punktem prowadzenia
const obr = (px, sk, rl, out = Q()) => out.setFromEuler(new THREE.Euler(px, sk, rl, 'YXZ'));
const SZ = [...Array.from({ length: 10 }, (_, i) => 'szyja' + (i + 1)), 'glowa'];

export class Diplodok extends Dino {
  constructor(gltf) {
    super(gltf, { luski: 4, promienOka: 0.045, polysk: 0.74, oko: { bialko: '#1c120c', srodek: '#8a5a2a', tecz: '#5a3516', brzeg: '#2c180a', zr: [20, 15], skora: '#3a3c36' } });
    this.pos = V(); this.yaw = 0; this.v = 0; this.vb = 0; this.om = 0; this.przod = V(0, 0, 1); this.bok = V(1, 0, 0); this.ziemia = () => 0; this.patrz = null; this.droga = this.cel = null; this.faza = 0; this.szyja = null;
    const K = this.K, mk = (pre, s, of) => { const l = s > 0 ? 'L' : 'P', q = (n) => K[pre + n + l].p0; return new Noga({ s, l, pre, przednia: pre === 'p', of, L1: q('udo').distanceTo(q('lydka')), L2: q('lydka').distanceTo(q('stopa')), dom: q('palce').clone().setY(0), kost: q('stopa').clone().sub(q('palce')), hS: q('palce').y }); };
    this.nogi = [mk('t', 1, 0), mk('p', 1, 0.25), mk('t', -1, 0.5), mk('p', -1, 0.75)]; for (const n of this.nogi) { n.dom.z -= SR; n.dom.x *= 0.86; }
    this.dl = SZ.slice(0, -1).map((n, i) => K[n].p0.distanceTo(K[SZ[i + 1]].p0)); this.zasieg = this.dl.reduce((a, b) => a + b, 0); this.C = SZ.map((n) => K[n].p0.clone());
    const f = (x, h, z) => new Sprezyna(x, h, z); this.sp = { yT: f(0, 1.1, 0.5), yP: f(0, 1.1, 0.5), bok: f(0, 0.8, 0.9), roll: f(0, 0.9, 0.75), wygiecie: f(0, 0.7, 0.9), pochyl: f(0, 0.7, 0.8), cof: f(0, 0.7, 0.9), pysk: f(0, 4, 0.8), ogY: f(0, 0.6, 0.7) };
    this.glP = new SprezynaV(V(0, 6, 8.7), 0.55, 0.95); this.glK = new SprezynaV(V(0, -0.2, 1).normalize(), 0.8, 0.9); this.og = Array.from({ length: 16 }, (_, i) => ({ y: new Sprezyna(0, 0.95 - i * 0.022, 0.26), p: new Sprezyna(0, 1.1 - i * 0.02, 0.32) })); this.oddech = 0; this.zucie = 0; this.podn = 0;
  }
  osie() { this.przod.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.bok.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  lok(p, out = V()) { const x = p.x - this.pos.x, z = p.z - this.pos.z; return out.set(x * this.bok.x + z * this.bok.z, p.y - this.pos.y, x * this.przod.x + z * this.przod.z); }
  swi(p, out = V()) { const { x, y, z } = p; return out.set(this.pos.x + x * this.bok.x + z * this.przod.x, this.pos.y + y, this.pos.z + x * this.bok.z + z * this.przod.z); }
  ustaw(x, z, yaw) { this.pos.set(x, this.ziemia(x, z), z); this.yaw = yaw; this.v = this.vb = this.om = 0; this.osie(); this.droga = this.cel = this.szyja = null; this.podn = 0; for (const n of this.nogi) { n.skrypt = null; this.idealna(n, 0, _a); _a.y = this.ziemia(_a.x, _a.z); n.ustaw(_a, yaw); } this.glP.ustaw(V(0, 6, 8.7)); this.glK.ustaw(V(0, -0.2, 1).normalize()); for (const o of this.og) { o.y.ustaw(0); o.p.ustaw(0); } }
  idz(punkty, v = 1.4, yawKon) { this.droga = { P: punkty.map((p) => V(p[0], 0, p[1])), v, yawKon, i: 0 }; this.cel = null; return this; }
  stan(x, z, yaw, v = 0.9) { this.cel = { x, z, yaw, v }; this.droga = null; return this; }
  // głowa: punkt w pokoju, kierunek pyska, szybkość; null = sama się rozgląda
  glowaDo(p, kier, f = 0.6, pysk = 0) { this.szyja = p ? { p: p.clone(), kier: kier?.clone(), f, pysk } : null; return this; }
  idealna(n, dtP, out) { const yaw = this.yaw + this.om * dtP, c = Math.cos(yaw), s = Math.sin(yaw), x = n.dom.x, z = n.dom.z; return out.set(this.pos.x + (this.przod.x * this.v + this.bok.x * this.vb) * dtP + c * x + s * z, 0, this.pos.z + (this.przod.z * this.v + this.bok.z * this.vb) * dtP - s * x + c * z); }
  // noga po zadanym torze (uderzenie stopą): K = [{ t, p: V, kat }], zd = [[t, f]]
  skrypt(nr, K, zd = [], koniec) { const n = this.nogi[nr]; n.wPow = false; n.skrypt = { K, zd, t: 0, i: 0, T: K[K.length - 1].t, koniec }; return n; }

  ruch(dt) {
    let vC = 0, vbC = 0, omC = 0; const zaj = this.nogi.some((n) => n.skrypt);
    if (this.droga) { const D = this.droga, P = D.P[D.i], dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz), ost = D.i === D.P.length - 1, e = wrap(Math.atan2(dx, dz) - this.yaw);
      if (d < (ost ? 0.5 : 3)) { if (ost) { this.cel = { x: P.x, z: P.z, yaw: D.yawKon ?? this.yaw, v: 0.8 }; this.droga = null; } else D.i++; } else { omC = clamp(e * 0.8, -0.32, 0.32); vC = D.v * clamp(1.2 - Math.abs(e) * 0.75, 0.25, 1) * (ost ? clamp(d / 3, 0.3, 1) : 1); }
    } else if (this.cel) { const C = this.cel, dx = C.x - this.pos.x, dz = C.z - this.pos.z, f = dx * this.przod.x + dz * this.przod.z, b = dx * this.bok.x + dz * this.bok.z, e = wrap(C.yaw - this.yaw); vC = Math.abs(f) < 0.05 ? 0 : clamp(f, -C.v, C.v); vbC = Math.abs(b) < 0.06 ? 0 : clamp(b * 0.8, -0.4, 0.4); omC = Math.abs(e) < 0.02 ? 0 : clamp(e * 0.8, -0.28, 0.28); }
    if (zaj) { vC *= 0.35; vbC *= 0.35; omC *= 0.35; }
    const a = 1 - Math.exp(-dt * 1.3); this.v += (vC - this.v) * a; this.vb += (vbC - this.vb) * a; this.om += (omC - this.om) * a; this.yaw += this.om * dt; this.osie(); this.pos.addScaledVector(this.przod, this.v * dt).addScaledVector(this.bok, this.vb * dt); this.pos.y += (this.ziemia(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 2);
    const pr = Math.hypot(this.v, this.vb) + Math.abs(this.om) * 1.6, krok = clamp(1.5 + pr * 0.9, 1.6, 3.0), okr = krok / Math.max(0.25, pr), zn = this.v < -0.05 ? -1 : 1; const wPow = this.nogi.filter((n) => n.wPow || n.skrypt).length;
    if (pr > 0.12) { const f0 = this.faza; this.faza = (this.faza + (dt / okr) * zn + 1) % 1; for (const n of this.nogi) { const p = zn > 0 ? (this.faza - n.of + 1) % 1 : (n.of - this.faza + 1) % 1, p0 = zn > 0 ? (f0 - n.of + 1) % 1 : (n.of - f0 + 1) % 1; if (p < p0 && !n.wPow && !n.skrypt && !this.nogi.some((m) => m !== n && m.pre === n.pre && (m.wPow || m.skrypt))) this.zacznij(n, clamp(okr * 0.3, 0.55, 1.05), okr); } }
    else if (!wPow) { let naj = null, bl = 0.22; for (const n of this.nogi) { this.idealna(n, 0, _a); const e = Math.hypot(_a.x - n.p.x, _a.z - n.p.z) + Math.abs(wrap(this.yaw - n.yaw)) * 0.6; if (e > bl) { bl = e; naj = n; } } if (naj) this.zacznij(naj, 0.95, 0); }
    for (const n of this.nogi) {
      if (n.skrypt) { const s = n.skrypt; s.t += dt; const g = (o) => klatki(s.K.map((k) => [k.t, k.p[o]]), s.t); n.p.set(g('x'), g('y'), g('z')); n.kat = klatki(s.K.map((k) => [k.t, k.kat || 0]), s.t); n.h = Math.max(0, n.p.y - this.ziemia(n.p.x, n.p.z)); while (s.i < s.zd.length && s.zd[s.i][0] <= s.t) s.zd[s.i++][1](n); if (s.t >= s.T) { n.skrypt = null; n.h = 0; n.kat = 0; s.koniec?.(n); } }
      else { n.kat = n.wPow ? klatki([[0, 0], [0.15, 0.35], [0.4, 0.75], [0.7, 0.25], [0.9, -0.12], [1, 0]], clamp(n.u)) : 0; if (n.krok(dt, this.ziemia)) this.wstrzas(n, 1); }
    }
  }
  wstrzas(n, sila) { this.sp[n.przednia ? 'yP' : 'yT'].v -= 0.2 * sila; for (const o of this.og) o.p.v += 0.04 * sila; this.naKrok?.(n.p, sila, n); }
  zacznij(n, T, okr) { this.idealna(n, T, _a); const st = Math.max(0, okr - T) / 2; _a.addScaledVector(this.przod, this.v * st).addScaledVector(this.bok, this.vb * st); const dy = this.om * (T + st) * 0.6, dx = _a.x - this.pos.x, dz = _a.z - this.pos.z, c = Math.cos(dy), s = Math.sin(dy); _a.x = this.pos.x + dx * c + dz * s; _a.z = this.pos.z - dx * s + dz * c; n.start(_a, this.yaw + this.om * T, T, n.przednia ? 0.42 : 0.34); }

  update(dt) {
    this.czas += dt; const t = this.czas, S = this.sp, K = this.K; this.ruch(dt); const pr = clamp(Math.hypot(this.v, this.vb) / 1.4), sw = (n) => (n.wPow ? Math.sin(Math.PI * clamp(n.u)) : n.skrypt ? clamp(n.h) : 0), [tL, pL, tP, pP] = this.nogi;
    this.oddech += dt * 1.15; const od = Math.sin(this.oddech);
    S.yT.krok(dt, -0.05 + 0.05 * (sw(tL) + sw(tP))); S.yP.krok(dt, -0.05 + 0.05 * (sw(pL) + sw(pP)) + this.podn * 0.25); S.bok.krok(dt, 0.14 * (sw(tP) + sw(pP) - sw(tL) - sw(pL)) + szum1(t * 0.3) * 0.03); S.roll.krok(dt, 0.045 * (sw(tL) - sw(tP) + (sw(pL) - sw(pP)) * 0.7)); S.wygiecie.krok(dt, this.om * 0.55); S.cof.krok(dt, -this.podn * 0.35);
    const mi = K.miednica, R0 = Q().setFromAxisAngle(Y, this.yaw - S.wygiecie.x * 0.5), gT = (this.ziemia(this.pos.x - this.przod.x * SR, this.pos.z - this.przod.z * SR)), gP = this.ziemia(this.pos.x + this.przod.x * SR, this.pos.z + this.przod.z * SR);
    mi.P.set(S.bok.x, 0, -SR + S.cof.x); this.swi(mi.P, mi.P); mi.P.y = gT + 3.75 + S.yT.x; const px = -Math.asin(clamp((gP + S.yP.x - gT - S.yT.x) / 3.2, -0.4, 0.4));
    mi.R.copy(R0).multiply(obr(px, 0, S.roll.x)); const wy = S.wygiecie.x / 3; this.dziecko('ledzwie', 'miednica', obr(od * 0.004, wy, -S.roll.x * 0.5)); this.dziecko('klatka', 'ledzwie', obr(0, wy, -S.roll.x * 0.5)); this.dziecko('barki', 'klatka', obr(-px * 0.25, wy, 0.045 * (sw(pL) - sw(pP)) * 0.6));
    K.klatka.S ||= V(); K.klatka.S.set(1 + 0.012 * (1 + od), 1 + 0.01 * (1 + od), 1); K.ledzwie.S ||= V(); K.ledzwie.S.set(1 + 0.014 * (1 - od), 1 + 0.01 * (1 - od), 1);
    // ---------- szyja: krzywa od barków do głowy ----------
    const C = this.C, ce = _c, ki = _d; let f = 0.45, pysk = 0; if (this.szyja) { this.lok(this.szyja.p, ce); f = this.szyja.f; pysk = this.szyja.pysk; const k = this.szyja.kier; if (k) ki.set(k.x * this.bok.x + k.z * this.bok.z, k.y, k.x * this.przod.x + k.z * this.przod.z); else ki.copy(ce).sub(_a.set(0, 5, 2)).setY(-0.6).normalize(); }
    else { const yw = szum1(t * 0.22, 3) * 0.5 + this.om * 1.6, h = 5.8 + szum1(t * 0.17, 8) * 0.7 - 0.12 * Math.sin(this.faza * Math.PI * 4) * pr; ce.set(Math.sin(yw) * 6.4, h, 2.2 + Math.cos(yw) * 6.3); ki.set(Math.sin(yw * 1.5), -0.28 + szum1(t * 0.31, 1) * 0.15, Math.cos(yw * 1.5)).normalize(); pysk = 0; }
    const g = this.glP.krok(dt, ce, f, 0.9), kd = this.glK.krok(dt, ki, f * 1.4, 0.9); this.dziecko('szyja1', 'barki'); C[0].copy(K.szyja1.P); const kon = this.swi(g, V()), od0 = _a.copy(kon).sub(C[0]), dd = od0.length(), mx = this.zasieg * 0.985; if (dd > mx) kon.copy(C[0]).addScaledVector(od0, mx / dd);
    const dirP = V(0, 0.36, 1).normalize().applyQuaternion(K.barki.R), kier = V(kd.x * this.bok.x + kd.z * this.przod.x, kd.y, kd.x * this.bok.z + kd.z * this.przod.z).normalize(), dirK = kier.clone().lerp(_b.copy(kon).sub(C[0]).normalize(), 0.45).add(V(0, 0.12, 0)).normalize(); let lo = 0.3, hi = 5.5, h = 2;
    const P = (u, H, out) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; return out.set(0, 0, 0).addScaledVector(C[0], a + b).addScaledVector(dirP, b * H).addScaledVector(kon, c + d).addScaledVector(dirK, -c * H); };
    const dlug = (H) => { let s = 0; P(0, H, _a); for (let i = 1; i <= 12; i++) { P(i / 12, H, _b); s += _a.distanceTo(_b); _a.copy(_b); } return s; }; for (let i = 0; i < 8; i++) { h = (lo + hi) / 2; if (dlug(h) < this.zasieg) lo = h; else hi = h; }
    { const N = 40, pt = []; let s = 0; const cum = [0]; for (let i = 0; i <= N; i++) { pt.push(P(i / N, h, V())); if (i) { s += pt[i].distanceTo(pt[i - 1]); cum.push(s); } } let sk = 0, j = 0; for (let i = 1; i < SZ.length; i++) { sk += this.dl[i - 1]; const w = (sk / this.zasieg) * s; while (j < N - 1 && cum[j + 1] < w) j++; C[i].lerpVectors(pt[j], pt[j + 1], clamp((w - cum[j]) / Math.max(1e-5, cum[j + 1] - cum[j]))); } }
    const n1 = SZ.length - 1; for (let it = 0; it < 3; it++) { C[n1].copy(kon); for (let i = n1 - 1; i > 0; i--) C[i].sub(C[i + 1]).setLength(this.dl[i]).add(C[i + 1]); for (let i = 1; i <= n1; i++) C[i].sub(C[i - 1]).setLength(this.dl[i - 1]).add(C[i - 1]); }
    const gK = K.glowa; _b.crossVectors(Y, kier).normalize(); obrotMiedzy(gK.R, Z0, B0, kier, _b); gK.P.copy(C[n1]); const b1 = V(1, 0, 0).applyQuaternion(K.barki.R), b2 = V(1, 0, 0).applyQuaternion(gK.R);
    for (let i = 0; i < n1; i++) { const k = K[SZ[i]]; k.P.copy(C[i]); _d.copy(K[SZ[i + 1]].p0).sub(k.p0); obrotMiedzy(k.R, _d, B0, _a.copy(C[i + 1]).sub(C[i]), _b.lerpVectors(b1, b2, (i + 1) / n1)); if (i === n1 - 1) k.R.slerp(gK.R, 0.35); }
    // żucie i ryk
    const zu = this.zucie ? this.zucie * (0.35 + 0.35 * Math.sin(t * 7)) : 0, pk = S.pysk.krok(dt, Math.max(pysk, zu)); this.dziecko('zuchwa', 'glowa', obr(lerp(-0.215, 0.2, pk), this.zucie * Math.sin(t * 3.5) * 0.05, 0, _q2));
    // ---------- ogon ----------
    const oy = S.ogY.krok(dt, this.ogonBok || 0); for (let i = 0; i < 16; i++) { const o = this.og[i], w = i / 15; o.y.krok(dt, -this.om * 0.2 * (0.5 + w) + oy * 0.1 + Math.sin(t * (0.55 + pr * 0.9) - i * 0.42) * (0.012 + 0.022 * w) * (0.7 + pr)); o.p.krok(dt, (i < 4 ? 0.02 : 0.008) + Math.sin(t * 0.8 - i * 0.35) * 0.006 * (1 + w)); this.dziecko('ogon' + (i + 1), i ? 'ogon' + i : 'miednica', obr(-o.p.x - (i ? 0 : px * 0.5), o.y.x, 0, _q2)); }
    for (const n of this.nogi) this.noga(n); this.oczyKrok(dt, this.patrz); this.zapisz();
  }
  noga(n) {
    const K = this.K, k = (x) => K[n.pre + x + n.l], h = this.pkt(n.przednia ? 'barki' : 'miednica', k('udo').p0, _a), fp = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)), fb = V(Math.cos(n.yaw), 0, -Math.sin(n.yaw)); if (n.przednia) h.y += clamp(n.h * 0.16, 0, 0.35);
    const x = (h.x - n.p.x) * fp.x + (h.z - n.p.z) * fp.z, rol = n.h > 0.02 ? 0 : clamp((x - 0.75) * 0.5, 0, 0.4), kat = n.kat + rol, R = Q().setFromAxisAngle(Y, n.yaw).multiply(_q.setFromAxisAngle(X, kat)), st = V(n.p.x, n.p.y + n.hS + Math.sin(Math.max(0, kat)) * 0.26, n.p.z), an = V(n.kost.x * 0, n.kost.y, n.kost.z).applyQuaternion(R).add(st), ko = V();
    const wys = clamp((n.h - 0.7) / 0.9), bieg = n.przednia ? fp.clone().multiplyScalar(-1 + wys * 0.9).addScaledVector(Y, wys * 1.4).addScaledVector(fb, n.s * 0.25) : fp.clone().addScaledVector(fb, n.s * 0.2); staw(ko, h, an, n.L1, n.L2, bieg); const pb = fb.clone().lerp(this.bok, 0.5).normalize(), d = (a, b) => _d.copy(k(b).p0).sub(k(a).p0), N = n.pre;
    this.odcinek(N + 'udo' + n.l, d('udo', 'lydka'), h, ko, B0, pb); this.odcinek(N + 'lydka' + n.l, d('lydka', 'stopa'), ko, an, B0, pb); const s = k('stopa'), p = k('palce'); st.copy(an).sub(V(0, n.kost.y, n.kost.z).applyQuaternion(R)); s.P.copy(an); s.R.copy(R); p.P.copy(st); p.R.copy(R);
  }
}
