import * as THREE from 'three';

// Ciało człowieka: budowa wczytanej postaci (kości w pozie spoczynkowej) i układanie pozy z kilku liczb: chód, stanie, siedzenie, gesty, wzrok.
// Układ postaci: metry, y w górę, twarz w stronę +z, L = lewa strona osoby (+x). Stopy i dłonie prowadzi odwrotna kinematyka, więc buty nie ślizgają się po ziemi.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), gl = (x) => { x = zak(x); return x * x * (3 - 2 * x); };
export const kat = (a) => a - Math.round(a / 6.283185307) * 6.283185307, mix = (a, b, t) => a + (b - a) * t, dojdz = (dt, tau) => 1 - Math.exp(-dt / tau);
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _e = new THREE.Euler(), _a = V(), _b = V(), _c = V(), _d = V(), _q = Q(), _q1 = Q(), _q2 = Q(), OSX = V(1, 0, 0), OSY = V(0, 1, 0), OSZ = V(0, 0, 1);
const rama = (d, n, out) => { _y.copy(d).negate().normalize(); _x.copy(n).addScaledVector(_y, -n.dot(_y)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }, eul = (x, y, z, out) => out.setFromEuler(_e.set(x, y, z, 'YXZ'));

export class Budowa {
  constructor(op) {
    this.op = op; this.n = op.kosci.length; this.r = op.kosci.map((k) => k[1]); this.p0 = op.kosci.map((k) => V(k[2], k[3], k[4])); this.i = {}; op.kosci.forEach((k, i) => { this.i[k[0]] = i; }); const p = (n) => this.p0[this.i[n]]; this.wys = op.konce.glowa[1]; this.oczy = p('okoL').y;
    this.B = ['L', 'P'].map((s, j) => { const zn = j ? -1 : 1, S = p('ramie' + s), E = p('lokiec' + s), W = p('dlon' + s), H = p('udo' + s), K = p('kolano' + s), A = p('stopa' + s), T = p('noski' + s), d1 = E.clone().sub(S), d2 = W.clone().sub(E), n = V().crossVectors(d1, d2).normalize(), h = p('palce' + s).clone().sub(W).normalize(), kc = p('kciuk' + s).clone().sub(W), dl = V().crossVectors(h, kc).multiplyScalar(zn).normalize(), u1 = K.clone().sub(H), u2 = A.clone().sub(K);
      return { s, zn, i: Object.fromEntries(['bark', 'ramie', 'lokiec', 'dlon', 'palce', 'konce', 'wsk', 'wskk', 'kciuk', 'udo', 'kolano', 'stopa', 'noski', 'oko'].map((k) => [k, this.i[k + s]])), L1: d1.length(), L2: d2.length(), qR: rama(d1, n, Q()).invert(), qP: rama(d2, n, Q()).invert(), osP: d2.clone().normalize(), osZg: V().crossVectors(h, dl).normalize(), osD: dl.clone(), h, U1: u1.length(), U2: u2.length(), qU: rama(u1, OSX, Q()).invert(), qK: rama(u2, OSX, Q()).invert(), kostka: A.y, staw: T.clone().sub(A), palce: V(0, 0.02, T.z - A.z), pieta: V(0, 0, -0.055), nogaX: 0.082 + (op.plec === 'male' ? 0.012 : 0) }; });
    this.noga = Math.min(...this.B.map((b) => b.U1 + b.U2)); this.biodro = p('udoL').y; this.srBiodro = this.biodro - p('miednica').y; this.reka = this.B[0].L1 + this.B[0].L2; this.szer = Math.abs(p('ramieL').x);
  }
}

// Gesty rozmowy: dłonie względem środka barków, w długościach ręki [bok, wysokość, przód], obrót dłoni, zgięcie palców
const GESTY = [
  { P: [0.30, -0.52, 0.52, 1.1, 0.25] }, { P: [0.42, -0.40, 0.50, 1.3, 0.15], L: [0.42, -0.42, 0.50, 1.3, 0.15] }, { L: [0.26, -0.50, 0.52, 1.0, 0.3] }, { P: [0.20, -0.36, 0.52, 0.3, 0.5] }, { P: [0.30, -0.50, 0.48, 0.9, 0.2], L: [0.28, -0.56, 0.44, 0.9, 0.3] }, { L: [0.48, -0.42, 0.44, 1.4, 0.1] }, { P: [0.50, -0.34, 0.46, 1.4, 0.1] }, { P: [0.10, -0.46, 0.46, 0.5, 0.7], L: [0.10, -0.50, 0.44, 0.5, 0.6] },
];
export class Cialo {
  constructor(bud, ziarno = Math.random()) {
    this.b = bud; const n = bud.n; this.P = bud.p0.map((p) => p.clone()); this.R = bud.p0.map(() => Q()); this.poz = V(); this.k = 0; this.skala = 1; this.v = 0; this.faza = ziarno; this.z = ziarno * 97; this.t = ziarno * 50; this.wk = 0; this.krok0 = 0;
    this.siad = 0; this.siedz = null;      // {h: wysokość siedziska, d: ile metrów do tyłu jest siedzisko, rozstaw}
    this.wzrok = { y: 0, p: 0, r: 0 }; this.celW = { y: 0, p: 0 }; this.oko = { y: 0, p: 0 }; this.patrz = null; this.mowi = 0; this.morf = new Float32Array(6); this.mrug = 1 + ziarno * 3; this.usmiech = 0; this.skos = 0; this.skos2 = 0; this.kolys = 1; this.bieg = 0; this.wskaz = null; this.wskazW = 0; this.macha = 0; this.gest = { t: 0, do: 0, G: null }; this.szyb = { styl: 0.85 + ((ziarno * 7.31) % 1) * 0.35, wach: (ziarno * 3.77) % 1, rece: 0.8 + ((ziarno * 5.13) % 1) * 0.5 };
    this.H = bud.B.map(() => ({ g: 0, p: V(), v: V(), tw: 0, zg: 0.35, baza: V(), pol: V() })); this.waga = ziarno > 0.5 ? 1 : -1; this.wagaT = 4 + ziarno * 8; this.wagaS = this.waga; void n;
  }
  // punkt w świecie: miejsce kości + przesunięcie w jej układzie spoczynkowym
  pkt(n, dx, dy, dz, out = V()) { this.pktL(n, dx, dy, dz, out); return this.M ? out.applyMatrix4(this.M) : out; }
  pktL(n, dx = 0, dy = 0, dz = 0, out = V()) { const i = this.b.i[n]; return out.set(dx, dy, dz).applyQuaternion(this.R[i]).add(this.P[i]).multiplyScalar(this.skala).applyAxisAngle(OSY, this.k).add(this.poz); }
  przod(out = V()) { return out.set(Math.sin(this.k), 0, Math.cos(this.k)); }
  // kierunek (w świecie) → układ postaci
  doSiebie(d) { const c = Math.cos(this.k), s = Math.sin(this.k), x = d.x * c - d.z * s, z = d.x * s + d.z * c; d.x = x; d.z = z; return d; }

  krok(dt, dal = 0) {      // dal: 0 blisko (twarz, palce), 1 dalej, 2 z daleka
    const b = this.b, i = b.i, P = this.P, R = this.R, v = this.v / this.skala, av = Math.abs(v), st = this.szyb, z = this.z; this.t += dt; const t = this.t, chod = gl(av / 0.55), ob = zak(Math.abs(this.wk) * 0.6) * (1 - chod);
    const bg = this.bieg, s = gl(this.siad), T = mix(zak(1.12 - 0.16 * (av - 1.0), 0.86, 1.25), 0.70 - 0.02 * av, bg) * (b.wys / 1.72) ** 0.5, dl = av * T; this.faza = (this.faza + (av > 0.04 || ob > 0.05 ? dt / T : 0)) % 1; if (av <= 0.04 && ob <= 0.05) { const f = this.faza * 2 % 1; if (f > 0.02 && f < 0.98) this.faza = (this.faza + dt / T * 1.2) % 1; }      // dokończ krok
    const zy = Math.max(chod, ob), stoi = (1 - zy) * (1 - s); if ((this.wagaT -= dt) < 0) { this.waga = -this.waga; this.wagaT = 5 + ((Math.sin(t * 7.7 + z) + 1) * 5); } this.wagaS += (this.waga - this.wagaS) * dojdz(dt, 0.55); const wg = this.wagaS * stoi, F = this.faza * 6.283185;
    // miednica: dwa uniesienia na krok, kołysanie na boki, obrót z nogą wykroczną
    const obnizenie = 0.012 + 0.030 * chod * zak(av / 1.4) + 0.035 * bg, H0 = b.biodro - obnizenie * b.wys / 1.72 - (0.010) * stoi, ws = (0.016 + 0.024 * bg) * chod * zak(av / 1.3); let my = H0 - Math.cos(2 * (F - 0.20)) * ws, mx = Math.cos(F - 1.9) * 0.021 * zy + wg * 0.026, mz = 0; const ry = Math.cos(F - 0.1) * -0.085 * chod * st.styl, rz = Math.cos(F - 1.9) * 0.040 * chod * st.styl + wg * 0.045, odd = Math.sin(t * 1.35 + z);
    let pochM = 0.02 * chod, pochT = 0.035 * chod * Math.min(av, 2.2) / 1.4 + 0.16 * bg + 0.02 * odd * 0.25; if (s > 0) { const S = this.siedz, sh = (S.h + 0.105) / this.skala, po = Math.sin(Math.PI * s); my = mix(my, sh, s); mz = -s * (S.d ?? 0.42) / this.skala; mx *= 1 - s; pochM = mix(pochM, S.opar ?? -0.20, s) + po * 0.35; pochT += po * 0.45 + s * (S.garb ?? 0.10); }
    eul(pochM, ry, rz, R[0]); P[0].set(mx, my - b.srBiodro, mz); const nast = (j, q) => { const r = b.r[j]; P[j].copy(b.p0[j]).sub(b.p0[r]).applyQuaternion(R[r]).add(P[r]); R[j].copy(R[r]).multiply(q); };
    const pr = this.skos; nast(i.brzuch, eul(pochT * 0.5 + pr * 0.3, -ry * 0.75, -rz * 0.65, _q)); nast(i.klatka, eul(pochT * 0.5 + pr * 0.5 - 0.02 + odd * 0.006, -ry * 1.0 + this.wzrok.y * 0.12, -rz * 0.55, _q));
    // głowa: patrzy, dokąd trzeba, szyja bierze połowę obrotu; krok jej nie kołysze
    let cy = 0, cp = 0; if (this.patrz) { _a.copy(this.patrz); if (this.M) _a.applyMatrix4(_mi.copy(this.M).invert()); _a.sub(this.pktL('glowa', 0, 0.06, 0.05, _b)); this.doSiebie(_a); cy = Math.atan2(_a.x, _a.z); cp = -Math.atan2(_a.y, Math.hypot(_a.x, _a.z)); if (Math.abs(cy) > 1.75) { cy = 0; cp = 0; } } else { cy = 0.22 * Math.sin(t * 0.31 + z) * Math.sin(t * 0.17 + z * 2) * (0.4 + 0.6 * stoi) * 1.4; cp = 0.05 + 0.05 * Math.sin(t * 0.23 + z * 3); }
    this.celW.y = zak(cy, -1.25, 1.25); this.celW.p = zak(cp, -0.55, 0.6); const kg = dojdz(dt, this.patrz ? 0.20 : 0.5), W = this.wzrok; W.y += (this.celW.y * 0.88 - W.y) * kg; W.p += (this.celW.p * 0.8 - W.p) * kg; const kiw = this.mowi * (0.035 * Math.sin(t * 3.1 + z) + 0.025 * Math.sin(t * 5.3)), prz = this.mowi * 0.045 * Math.sin(t * 1.7 + z * 2) + 0.02 * Math.sin(t * 0.7 + z);
    eul(W.p + kiw + (this.kiwa || 0), W.y + this.mowi * 0.05 * Math.sin(t * 1.3), prz - wg * 0.02, _q1); _q2.copy(R[i.klatka]).slerp(_q1, 0.5); { const r = i.klatka; P[i.szyja].copy(b.p0[i.szyja]).sub(b.p0[r]).applyQuaternion(R[r]).add(P[r]); R[i.szyja].copy(_q2); P[i.glowa].copy(b.p0[i.glowa]).sub(b.p0[i.szyja]).applyQuaternion(_q2).add(P[i.szyja]); R[i.glowa].copy(_q1); }
    if (!dal) { const O = this.oko, ko = dojdz(dt, 0.045); this.skok = (this.skok ?? 0) - dt; if (this.skok < 0) { this.skok = 0.5 + 1.6 * Math.abs(Math.sin(t * 12.9)); this.dr = [0.035 * Math.sin(t * 91), 0.025 * Math.sin(t * 77)]; } O.y += (zak(cy - W.y, -0.45, 0.45) + this.dr[0] - O.y) * ko; O.p += (zak(cp - W.p, -0.3, 0.35) + this.dr[1] - O.p) * ko; eul(O.p, O.y, 0, _q); } else _q.identity();
    nast(i.okoL, _q); nast(i.okoP, _q);
    // nogi
    for (let j = 0; j < 2; j++) {
      const B = b.B[j], zn = B.zn, fi = (this.faza + (j ? 0.5 : 0)) % 1, kr = zn * (B.nogaX - 0.022 * chod + 0.030 * stoi); let ax = kr, az = 0, ay = B.kostka, sp = 0, np = 0; const PD = 0.61 - 0.25 * bg, sr = 0.30 - 0.11 * bg, wy = zak(av / 0.7) * zy + ob * 0.35;
      if (zy > 0.001) {
        if (fi < PD) { az = (sr - fi) * dl; const p1 = fi < 0.11 ? (1 - fi / 0.11) : 0, pp = PD * 0.59, p2 = fi > pp ? (fi - pp) / (PD - pp) : 0; sp = -0.30 * wy * p1 * p1 + 0.0; np = 0.92 * wy * p2 ** 1.7; }
        else { const u = (fi - PD) / (1 - PD), z0 = (sr - PD) * dl, z1 = sr * dl, m = -dl * (1 - PD), u2 = u * u, u3 = u2 * u; az = z0 * (2 * u3 - 3 * u2 + 1) + m * 0.55 * (u3 - 2 * u2 + u) + z1 * (3 * u2 - 2 * u3) + m * 0.35 * (u3 - u2); np = wy * (0.92 * (1 - gl(u / 0.42))); sp = -0.30 * wy * gl((u - 0.45) / 0.5); ay += wy * (0.052 + 0.25 * bg) * Math.sin(Math.PI * zak(u * 1.02)) ** 1.3; }
        if (v < 0) az = -az;
        // przetoczenie: najpierw na pięcie, potem na przodostopiu
        if (sp < 0) { const c = Math.cos(sp), q = Math.sin(sp), y = B.kostka, zz = -B.pieta.z; ay += y * c - zz * q - y; az += y * q + zz * c - zz; } if (np > 0) { const c = Math.cos(np), q = Math.sin(np), y = B.kostka - 0.02, zz = -B.palce.z; ay += y * c - zz * q - y; az += y * q + zz * c - zz; }
      }
      let skr = zn * (0.10 + 0.10 * stoi); if (stoi > 0) { const luz = zak(-wg * zn); az += luz * 0.07; ax += zn * luz * 0.035; skr += zn * luz * 0.16; }
      if (s > 0) { const S = this.siedz; az = mix(az, (S.stopy ?? 0.06) + (zn * st.wach - 0.5 * st.wach) * 0.10, s); ax = mix(ax, zn * (S.rozstaw ?? (b.op.plec === 'male' ? 0.17 : 0.105)), s); if (S.podloga) ay += S.podloga * s / this.skala; } if (this.zbocze) ay += az * this.zbocze * (1 - s);
      const Hh = P[B.i.udo].copy(b.p0[B.i.udo]).sub(b.p0[0]).applyQuaternion(R[0]).add(P[0]); _a.set(ax, ay, az).sub(Hh); let d = _a.length(); const mxD = (B.U1 + B.U2) * 0.9965; if (d > mxD) { _a.multiplyScalar(mxD / d); d = mxD; } _a.divideScalar(d); const a = (B.U1 ** 2 - B.U2 ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, B.U1 ** 2 - a * a));
      _b.set(Math.sin(skr * 0.8 + ry * 0.5) + (s > 0 ? zn * s * 0.06 : 0), 0.0, Math.cos(skr * 0.8)); if (s > 0) _b.y += s * 0.9; _b.addScaledVector(_a, -_b.dot(_a)).normalize(); const Kk = P[B.i.kolano].copy(Hh).addScaledVector(_a, a).addScaledVector(_b, h), Ak = P[B.i.stopa].copy(Hh).addScaledVector(_a, d); _c.crossVectors(_b, _a); R[B.i.udo].copy(rama(_d.copy(Kk).sub(Hh), _c, _q)).multiply(B.qU); R[B.i.kolano].copy(rama(_d.copy(Ak).sub(Kk), _c, _q)).multiply(B.qK);
      eul(sp + np + (this.zbocze ? -Math.atan(this.zbocze) : 0), skr * 0.9, 0, R[B.i.stopa]); P[B.i.noski].copy(b.p0[B.i.noski]).sub(b.p0[B.i.stopa]).applyQuaternion(R[B.i.stopa]).add(Ak); R[B.i.noski].copy(R[B.i.stopa]); if (np > 0) R[B.i.noski].multiply(_q.setFromAxisAngle(OSX, -Math.min(np, 0.75) * (fi < PD ? 1 : 1 - (fi - PD) / (1 - PD))));
    }
    // ręce: baza (zwis i wymach, uda przy siedzeniu), na niej gesty
    this.gesty(dt); const K = i.klatka;
    for (let j = 0; j < 2; j++) {
      const B = b.B[j], zn = B.zn, h = this.H[j], L = b.reka, wym = Math.cos(F + (j ? Math.PI : 0) - 0.15) * -0.32 * chod * st.rece * zak(av / 1.3, 0.3, 1.25) * (1 + 0.9 * bg), unies = zak((h.g * (h.p.y + 0.9)) * 0.55), bk = B.i.bark; eul(0, -zn * wym * 0.10, zn * (-0.085 + unies * 0.50 + 0.008 * odd), _q); nast(bk, _q); const Sx = P[B.i.ramie].copy(b.p0[B.i.ramie]).sub(b.p0[bk]).applyQuaternion(R[bk]).add(P[bk]);
      const odw = 0.125 + 0.03 * (b.op.plec === 'male' ? 1 : 0), zg0 = 0.24 + chod * (0.10 + Math.max(0, wym) * 0.65) + 1.15 * bg, c1 = Math.cos(wym), s1 = Math.sin(wym); _a.set(zn * odw, -c1, s1).normalize(); _b.set(zn * (odw * 0.35), -Math.cos(wym + zg0), Math.sin(wym + zg0)).normalize(); h.baza.copy(_a).multiplyScalar(B.L1).addScaledVector(_b, B.L2); h.pol.set(zn * 0.25, 0, -1); let tw = -0.15, zp = 0.42;
      if (s > 0) { const U = P[B.i.udo], Kk = P[B.i.kolano]; _c.copy(U).lerp(Kk, 0.70 + 0.12 * (st.wach - 0.5) * zn); _c.y += 0.105; _c.x += -zn * 0.015; _c.sub(Sx); h.baza.lerp(_c, s); h.pol.set(zn * 0.55, -0.2, -0.8); tw = mix(tw, -1.25, s); zp = mix(zp, 0.22, s); }
      const cel = _c.copy(h.baza); if (h.g > 0.001) { _d.set(zn * (h.p.x * L + b.szer * 0.55), h.p.y * L, h.p.z * L); _d.x -= zn * b.szer; _d.applyQuaternion(R[K]); cel.lerp(_d, h.g); _d.set(zn * 0.75, -0.75, -0.55); h.pol.lerp(_d, h.g); tw = mix(tw, h.tw, h.g); zp = mix(zp, h.zg, h.g); }
      let wsk = 0; if (this.wskaz) this.wskO = this.wskaz; if (this.wskO && j === (this.wskazJ ?? 1)) { wsk = gl(this.wskazW); if (wsk > 0.001) { _d.copy(this.wskO); if (this.M) _d.transformDirection(_mi.copy(this.M).invert()); this.doSiebie(_d); _d.normalize(); _d.y += 0.03; cel.lerp(_d.multiplyScalar(L * 0.965), wsk); _d.set(zn * 0.6, -0.8, -0.2); h.pol.lerp(_d, wsk); tw = mix(tw, -1.2, wsk); zp = mix(zp, 1.35, wsk); } }
      let d = cel.length(); const mx = L * 0.988, mn = Math.abs(B.L1 - B.L2) + 0.12; if (d > mx) { cel.multiplyScalar(mx / d); d = mx; } else if (d < mn) { cel.multiplyScalar(mn / d); d = mn; } _a.copy(cel).divideScalar(d); const a = (B.L1 ** 2 - B.L2 ** 2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(1e-6, B.L1 ** 2 - a * a)); _b.copy(h.pol).addScaledVector(_a, -h.pol.dot(_a)).normalize();
      const E = P[B.i.lokiec].copy(Sx).addScaledVector(_a, a).addScaledVector(_b, hh), Wd = P[B.i.dlon].copy(Sx).addScaledVector(_a, d), d1 = _x.copy(E).sub(Sx).clone(), d2 = V().copy(Wd).sub(E); _c.crossVectors(d1, d2).normalize(); R[B.i.ramie].copy(rama(d1, _c, _q)).multiply(B.qR); R[B.i.lokiec].copy(rama(d2, _c, _q)).multiply(B.qP); R[B.i.dlon].copy(R[B.i.lokiec]).multiply(_q.setFromAxisAngle(B.osP, -zn * tw)); R[B.i.lokiec].multiply(_q.setFromAxisAngle(B.osP, -zn * tw * 0.45));
      if (s > 0) { const zgN = s * (1 - h.g) * (1 - wsk); R[B.i.dlon].multiply(_q.setFromAxisAngle(B.osZg, -0.55 * zgN)); }
      if (dal < 2) { const fal = this.mowi * h.g * 0.12 * Math.sin(t * 4.1 + j * 2); nast(B.i.palce, _q.setFromAxisAngle(B.osZg, zp * 0.75 + fal)); nast(B.i.konce, _q.setFromAxisAngle(B.osZg, zp * 0.95)); const z2 = wsk > 0 ? mix(zp * 0.6, -0.12, wsk) : zp * 0.6; nast(B.i.wsk, _q.setFromAxisAngle(B.osZg, z2 + fal)); nast(B.i.wskk, _q.setFromAxisAngle(B.osZg, z2)); nast(B.i.kciuk, _q.setFromAxisAngle(B.osD, -zn * (0.42 - 0.2 * h.g)).multiply(_q1.setFromAxisAngle(B.osZg, 0.25 * zp))); }
      else for (const q of [B.i.palce, B.i.konce, B.i.wsk, B.i.wskk, B.i.kciuk]) nast(q, _q.identity());
    }
    if (!dal) { this.mrug -= dt; if (this.mrug < -0.16) this.mrug = 1.4 + 3.2 * Math.abs(Math.sin(t * 3.3 + z)); const m = this.mrug < 0 ? Math.sin(-this.mrug / 0.16 * Math.PI) : 0; this.morf[4] = m; if (!this.glos) { const f = zak(this.mowi * 1.3 - 0.2), g = dojdz(dt, 0.05); this.morf[0] += (f * zak(Math.sin(t * 15.7 + z) * 0.5 + Math.sin(t * 24.1) * 0.45) * 0.6 - this.morf[0]) * g; this.morf[1] += (f * zak(Math.sin(t * 6.7 + z)) * 0.35 - this.morf[1]) * g; } this.morf[3] += (this.usmiech - this.morf[3]) * dojdz(dt, 0.25); this.morf[5] += ((this.mowi * 0.35 * (0.5 + 0.5 * Math.sin(t * 2.3 + z))) - this.morf[5]) * dojdz(dt, 0.2); }
    this.wskazW += ((this.wskaz ? 1 : 0) - this.wskazW) * dojdz(dt, 0.22);
  }
  gesty(dt) {      // podczas mówienia dłonie przechodzą z gestu w gest, w ciszy opadają
    const g = this.gest; g.t += dt; if (this.macha > 0) { this.macha -= dt; g.G = { P: [0.40 + 0.09 * Math.sin(this.t * 9), 0.20, 0.34, -1.3, 0.02] }; g.do = g.t + 0.1; } else if (g.t > g.do) { if (this.mowi > 0.15) { const n = Math.floor(Math.abs(Math.sin(this.t * 13.7 + this.z)) * GESTY.length) % GESTY.length; g.G = g.G && Math.sin(this.t * 5.1) > 0.35 ? null : GESTY[n]; g.do = g.t + 0.7 + 1.5 * Math.abs(Math.sin(this.t * 2.9)); } else { g.G = null; g.do = g.t + 0.2; } }
    ['L', 'P'].forEach((s, j) => { const h = this.H[j], C = g.G?.[s], jest = C && !(this.wskaz && j === (this.wskazJ ?? 1)) ? 1 : 0; h.g += (jest - h.g) * dojdz(dt, jest ? 0.20 : 0.34); if (h.g < 0.002) { h.g = 0; h.v.set(0, 0, 0); if (C) h.p.set(...C); return; } if (C) { const r = this.macha > 0 ? 0 : 0.035 * this.mowi; _d.set(C[0] + r * Math.sin(this.t * 3.7 + j), C[1] + r * 1.4 * Math.sin(this.t * 4.9 + j * 2), C[2]); const w = this.macha > 0 ? 22 : 9; h.v.addScaledVector(_d.sub(h.p), w * w * dt).multiplyScalar(Math.exp(-2 * w * 0.9 * dt)); h.p.addScaledVector(h.v, dt); h.tw += (C[3] - h.tw) * dojdz(dt, 0.18); h.zg += (C[4] - h.zg) * dojdz(dt, 0.18); } });
  }
  // położenie osoby osobno od kości: liczby zostają małe, więc siatka nie drży daleko od środka miasta
  miejsce(d, o) { _a.copy(this.poz); if (this.M) _a.applyMatrix4(this.M); d[o] = _a.x; d[o + 1] = _a.y; d[o + 2] = _a.z; }
  // macierze kości do wiersza tekstury: 3 teksele na kość
  zapisz(d, o) {
    const s = this.skala, ck = Math.cos(this.k) * s, sk = Math.sin(this.k) * s, { P, R, b } = this;
    for (let i = 0; i < b.n; i++) { const { x, y, z, w } = R[i], p = b.p0[i], q = P[i], m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - z * w), m02 = 2 * (x * z + y * w), m10 = 2 * (x * y + z * w), m11 = 1 - 2 * (x * x + z * z), m12 = 2 * (y * z - x * w), m20 = 2 * (x * z - y * w), m21 = 2 * (y * z + x * w), m22 = 1 - 2 * (x * x + y * y), t0 = q.x - (m00 * p.x + m01 * p.y + m02 * p.z), t1 = q.y - (m10 * p.x + m11 * p.y + m12 * p.z), t2 = q.z - (m20 * p.x + m21 * p.y + m22 * p.z);
      d[o++] = ck * m00 + sk * m20; d[o++] = ck * m01 + sk * m21; d[o++] = ck * m02 + sk * m22; d[o++] = ck * t0 + sk * t2; d[o++] = s * m10; d[o++] = s * m11; d[o++] = s * m12; d[o++] = s * t1; d[o++] = -sk * m00 + ck * m20; d[o++] = -sk * m01 + ck * m21; d[o++] = -sk * m02 + ck * m22; d[o++] = -sk * t0 + ck * t2; if (this.M) { const e = this.M.elements, q = o - 12; for (let c = 0; c < 4; c++) { const a = d[q + c], g = d[q + 4 + c], h = d[q + 8 + c]; d[q + c] = e[0] * a + e[4] * g + e[8] * h; d[q + 4 + c] = e[1] * a + e[5] * g + e[9] * h; d[q + 8 + c] = e[2] * a + e[6] * g + e[10] * h; } } }      // M: układ pojazdu, w którym ta osoba siedzi
    return o;
  }
}
