import * as THREE from 'three';

// Bezwładne ciało: 17 punktów w stawach połączonych więzami (Verlet). Uderzenie popycha trafione miejsce, a mięśnie jeszcze przez chwilę walczą:
// człowiek zatacza się, robi krok za środkiem ciężkości, chwyta się za trafione miejsce i wyciąga ręce przed upadkiem. Potem ciało wiotczeje i układa się na ziemi, schodach albo aucie.
// Pomysł i wartości mas z repozytorium vr-brainstorm (src/character/upadek.js). Układ: metry świata, postać jak w cialo.js (przód +z, lewa +x).
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), los = Math.random, H = 1 / 120;
const N = ['bL', 'bP', 'br', 'rL', 'rP', 'sz', 'gl', 'lL', 'lP', 'dL', 'dP', 'kL', 'kP', 'sL', 'sP', 'nL', 'nP'], I = Object.fromEntries(N.map((n, i) => [n, i]));
const STAW = ['udoL', 'udoP', 'brzuch', 'ramieL', 'ramieP', 'szyja', 'glowa', 'lokiecL', 'lokiecP', 'dlonL', 'dlonP', 'kolanoL', 'kolanoP', 'stopaL', 'stopaP', 'noskiL', 'noskiP'];
const MASA = [6, 6, 9, 7, 7, 4, 5, 2.2, 2.2, 1.4, 1.4, 5, 5, 2.4, 2.4, 0.8, 0.8], W = MASA.map((m) => 1 / m), PROM = [0.115, 0.115, 0.12, 0.09, 0.09, 0.08, 0.105, 0.05, 0.05, 0.045, 0.045, 0.065, 0.065, 0.075, 0.075, 0.035, 0.035], GLOWA = V(0, 0.09, 0.015);
export const CZESC = { glowa: ['gl', 'sz'], tors: ['br', 'rL', 'rP', 'bL', 'bP'], noga: ['kL', 'kP', 'sL', 'sP'], reka: ['lL', 'lP', 'dL', 'dP'] };
const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q(), _q1 = Q(), OSX = V(1, 0, 0), OSY = V(0, 1, 0);
const osie = (gora, bok, q) => { _y.copy(gora).normalize(); _x.copy(bok).addScaledVector(_y, -bok.dot(_y)).normalize(); _z.crossVectors(_x, _y); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
const rama = (d, n, q) => { _y.copy(d).negate().normalize(); _x.copy(n).addScaledVector(_y, -n.dot(_y)); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0).addScaledVector(_y, -_y.x); _x.normalize(); _z.crossVectors(_x, _y); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };

// więzy liczone raz na budowę ciała: [a, b, najmniej, najwięcej, sztywność]
function wiezy(b, s) {
  if (b.wiezy?.s === s) return b.wiezy; const p = N.map((n, i) => b.p0[b.i[STAW[i]]].clone()); p[I.gl].add(GLOWA); for (const q of p) q.multiplyScalar(s); const L = [], d2 = (a, c) => p[I[a]].distanceTo(p[I[c]]), w = (a, c, mn = 1, mx = 1, k = 1) => L.push([I[a], I[c], d2(a, c) * mn, d2(a, c) * mx, k]), m = (a, c, mn) => L.push([I[a], I[c], mn * s, 9, 0.8]);
  w('bL', 'bP'); w('rL', 'rP', 0.94, 1.04); w('sz', 'rL', 0.9, 1.1); w('sz', 'rP', 0.9, 1.1); w('br', 'bL'); w('br', 'bP'); w('br', 'rL', 0.93, 1.05); w('br', 'rP', 0.93, 1.05); w('br', 'sz', 0.97, 1.01); w('gl', 'sz'); w('gl', 'rL', 0.76, 1.18, 0.6); w('gl', 'rP', 0.76, 1.18, 0.6); w('gl', 'br', 0.86, 1.02, 0.6);
  for (const [a, c] of [['bL', 'rL'], ['bP', 'rP'], ['bL', 'rP'], ['bP', 'rL']]) w(a, c, 0.78, 1.03, 0.5); w('sz', 'bL', 0.8, 1.02, 0.5); w('sz', 'bP', 0.8, 1.02, 0.5);
  for (const S of ['L', 'P']) { w('r' + S, 'l' + S); w('l' + S, 'd' + S); m('r' + S, 'd' + S, 0.14); w('b' + S, 'k' + S); w('k' + S, 's' + S); m('b' + S, 's' + S, 0.30); w('s' + S, 'n' + S); w('k' + S, 'n' + S, 0.88, 1.08, 0.7); m('l' + S, 'br', 0.19); m('d' + S, 'br', 0.17); m('k' + S, 'sz', 0.42); m('k' + S, 'br', 0.31); m('s' + S, 'sz', 0.68); m('s' + S, 'gl', 0.55); m('d' + S, 'gl', 0.13); }
  m('kL', 'kP', 0.13); m('sL', 'sP', 0.12); m('dL', 'dP', 0.09); m('kL', 'bP', 0.27); m('kP', 'bL', 0.27);
  const B = b.wiezy = { s, L, noga: d2('bL', 'kL') + d2('kL', 'sL'), wysB: p[I.bL].y, qB: Q(), qK: Q(), qG: Q(), st: [] }, sr = p[I.bL].clone().add(p[I.bP]).multiplyScalar(0.5); osie(_a.copy(p[I.br]).sub(sr).clone(), p[I.bL].clone().sub(p[I.bP]), B.qB).invert(); osie(p[I.sz].clone().sub(p[I.br]), p[I.rL].clone().sub(p[I.rP]), B.qK).invert(); osie(p[I.gl].clone().sub(p[I.sz]), OSX, B.qG).invert(); B.st = b.B.map((e) => rama(e.staw, OSX, Q()).invert()); return B;
}

// przesunięcie punktu i względem j o d·k: każdy dostaje część odwrotną do masy, więc pęd się nie zmienia (nic nie odlatuje od samych odruchów)
const para = (x, i, j, d, k) => { const s = W[i] + W[j]; x[i].addScaledVector(d, k * W[i] / s); x[j].addScaledVector(d, -k * W[j] / s); };
export class Bezwlad {
  // c: ciało w ostatniej pozie; op: { v: prędkość (m/s), zat: ile sekund się zatacza, ton: napięcie na początku, reka: punkt, za który się chwyta, bezNogi: 0/1 trafiona noga }
  constructor(c, op = {}) {
    const s = this.s = c.skala; this.c = c; this.B = wiezy(c.b, s); this.x = STAW.map((n, i) => c.pkt(n, 0, 0, 0)); c.pkt('glowa', GLOWA.x, GLOWA.y, GLOWA.z, this.x[I.gl]); const v = op.v || V(); this.o = this.x.map((x) => x.clone().addScaledVector(v, -H));
    this.g = N.map(() => 0); this.t = 0; this.cisza = 0; this.spi = false; this.reszta = 0; this.zat = op.zat || 0; this.T0 = this.zat; this.ton = op.ton ?? 1; this.gas = op.gas ?? 1.7; this.reka = op.reka ? op.reka.clone() : null; this.bezN = op.bezNogi ?? -1; this.krokN = { n: los() < 0.5 ? 0 : 1, t: 0, a: V(), b: V() }; this.qB = Q(); this.qK = Q(); this.bL = [0, 1].map(() => V()); this.bN = [0, 1].map(() => V()); this.pr = V(); this.luz = 0.6 + los() * 0.8;
    // odruch: ręce i nogi względem klatki i bioder, trochę inne za każdym razem
    const r = () => (los() - 0.5) * 0.16; this.odr = [[I.lL, 1, [0.36 + r(), 0.02 + r(), 0.10 + r()]], [I.lP, 1, [-0.36 + r(), 0.02 + r(), 0.10 + r()]], [I.dL, 1, [0.36 + r(), -0.08 + r(), 0.36 + r()]], [I.dP, 1, [-0.36 + r(), -0.08 + r(), 0.36 + r()]], [I.kL, 0, [0.12, -0.42, 0.13 + r()]], [I.kP, 0, [-0.12, -0.42, 0.13 + r()]], [I.sL, 0, [0.14, -0.80, -0.04 + r()]], [I.sP, 0, [-0.14, -0.80, -0.04 + r()]]].map(([i, k, p]) => [i, k, V(...p).multiplyScalar(s)]);
    this.osieC(); if (this.reka) { this.reka.sub(this.x[I.br]).applyQuaternion(_q.copy(this.qK).invert()); this.rekaN = this.reka.x > 0.02 ? 0 : 1; } this.D = null; this.doCiala(c, true); this.C = V(); this.v = V(); this.srodek();
  }
  srodek() { const x = this.x; this.C.copy(x[I.br]).add(x[I.bL]).add(x[I.bP]).divideScalar(3); return this.C; }
  osieC() { const x = this.x; osie(_a.copy(x[I.br]).addScaledVector(x[I.bL], -0.5).addScaledVector(x[I.bP], -0.5), _b.subVectors(x[I.bL], x[I.bP]), this.qB).multiply(this.B.qB); osie(_a.subVectors(x[I.sz], x[I.br]), _b.subVectors(x[I.rL], x[I.rP]), this.qK).multiply(this.B.qK); }
  // popchnięcie: punkt, pęd (kg·m/s), promień działania. Najbliższe stawy dostają najwięcej
  pchnij(p, J, r = 0.34) { let s = 0, n = 0, nd = 9; const w = this.x.map((x, i) => { const d = x.distanceTo(p), k = Math.max(0, 1 - d / r); if (d < nd) { nd = d; n = i; } s += k; return k; }); if (s < 0.05) { w[n] = 1; s = 1; } w.forEach((k, i) => { if (k) this.o[i].addScaledVector(J, -k / s / (MASA[i] + 5) * H); }); this.budz(); }
  // prędkość dla całego ciała i obrót wokół poziomej osi (wybuch)
  odrzuc(v, w = null) { const c = this.srodek().clone(); this.x.forEach((x, i) => { _a.copy(v); if (w) _a.add(_b.crossVectors(w, _c.subVectors(x, c))); this.o[i].addScaledVector(_a, -H); }); this.budz(); }
  // uderzenie autem: zderzak zabiera nogi, głowa zostaje w tyle i leci na maskę
  zderzak({ vx, vz }) { const s = Math.hypot(vx, vz), y0 = Math.min(this.x[I.sL].y, this.x[I.sP].y), bok = (los() - 0.5) * 0.25; this.x.forEach((x, i) => { const h = zak((x.y - y0) / 1.5), k = 1.02 - 0.80 * h; this.o[i].x -= (vx * k - vz * bok * h) * H; this.o[i].z -= (vz * k + vx * bok * h) * H; this.o[i].y -= (0.3 + s * 0.10) * H; }); this.budz(); }
  budz() { this.spi = false; this.cisza = 0; this.t = Math.min(this.t, 3); }
  // gr(x, z): wysokość ziemi, odl(x, z): odległość do ściany, P: auta [{ x, y, z, c, s, hl, hw, vx, vz, D }]
  krok(dt, gr, odl, P) {
    if (this.spi) return; this.reszta = Math.min(0.05, this.reszta + dt); if (this.reszta < H) return; const { x, o, g } = this, r0 = 0.05; for (let i = 0; i < 17; i++) g[i] = gr(x[i].x, x[i].z);
    while (this.reszta >= H) { this.reszta -= H; this.pod(P); }
    // ściany: punkt wraca na stronę, z której przyszedł
    if (odl) for (let i = 0; i < 17; i++) { const p = x[i], d = odl(p.x, p.z), r = PROM[i] * 0.8; if (d < 0 || d >= r) continue; const e = 0.3; let gx = odl(p.x + e, p.z) - odl(p.x - e, p.z), gz = odl(p.x, p.z + e) - odl(p.x, p.z - e); const l = Math.hypot(gx, gz); if (l < 1e-3) continue; gx /= l; gz /= l; const k = Math.min(0.12, r - d); p.x += gx * k; p.z += gz * k; const vx = p.x - o[i].x, vz = p.z - o[i].z, vn = vx * gx + vz * gz; if (vn < 0 || k > 0.02) { o[i].x = p.x - (vx - gx * vn) * 0.8 - gx * Math.max(0, -vn) * 0.15; o[i].z = p.z - (vz - gz * vn) * 0.8 - gz * Math.max(0, -vn) * 0.15; } } void r0;
    this.v.copy(x[I.br]).sub(o[I.br]).divideScalar(H); this.srodek();
  }
  pod(P) {
    const { x, o, g, s } = this; this.t += H; const t = this.t, ton = Math.exp(-t * this.gas) * this.ton; let mx = 0;
    for (let i = 0; i < 17; i++) { _a.subVectors(x[i], o[i]); const v = _a.length(); mx = Math.max(mx, i < 7 ? v / H : v / H * 0.55); _a.multiplyScalar(0.9985); if (v > 0.17) _a.multiplyScalar(0.17 / v); o[i].copy(x[i]); x[i].add(_a); x[i].y -= 9.81 * H * H; }
    this.osieC(); const bio = _d.addVectors(x[I.bL], x[I.bP]).multiplyScalar(0.5).clone(), sz = x[I.sz], pion = _z.subVectors(sz, bio).normalize().y;
    // zataczanie: biodra trzymają wysokość, a stopa bez obciążenia goni środek ciężkości
    if (t < this.zat && pion > 0.35) {
      const oparcie = x[I.sL].y - g[I.sL] < 0.16 || x[I.sP].y - g[I.sP] < 0.16 ? 1 : 0, u = t / this.zat, sila = oparcie * (1 - u * u) * zak((pion - 0.35) / 0.3), G = (g[I.sL] + g[I.sP]) / 2, cel = G + this.B.wysB * (0.965 - 0.22 * u * u), K = this.krokN, vx = (x[I.br].x - o[I.br].x) / H, vz = (x[I.br].z - o[I.br].z) / H;
      const vy = (x[I.br].y - o[I.br].y), dy = zak(zak(cel - bio.y, -0.03, 0.03) * 0.02 - vy * 0.12 + 9.81 * H * H * 0.9, 0, 0.0016) * sila; for (const i of [I.bL, I.bP, I.br, I.rL, I.rP, I.sz]) { const e = i === (this.bezN ? I.bP : I.bL) && this.bezN >= 0 ? 0.35 : 1; x[i].y += dy * e; } _a.set(bio.x - sz.x, 0, bio.z - sz.z).multiplyScalar(0.010 * sila); for (const i of [I.sz, I.gl, I.rL, I.rP]) { x[i].add(_a); o[i].addScaledVector(_a, 0.9); }
      const f = 1 - 0.7 * H * sila * 4; for (const i of [I.bL, I.bP, I.br]) { o[i].x = x[i].x - (x[i].x - o[i].x) * f; o[i].z = x[i].z - (x[i].z - o[i].z) * f; }
      if (K.t <= 0) { const cx = bio.x + vx * 0.24, cz = bio.z + vz * 0.24, d0 = Math.hypot(x[I.sL].x - cx, x[I.sL].z - cz), d1 = Math.hypot(x[I.sP].x - cx, x[I.sP].z - cz); let n = d0 > d1 ? 0 : 1; if (this.bezN === n) n = 1 - n; if (Math.hypot(vx, vz) > 0.25 || Math.max(d0, d1) > 0.42) { K.n = n; K.t = K.T = zak(0.30 - Math.hypot(vx, vz) * 0.04, 0.16, 0.30); K.a.copy(x[I.sL + n]); _a.set(n ? -0.11 : 0.11, 0, 0.02).multiplyScalar(s).applyQuaternion(this.qB); const l = zak(Math.hypot(vx, vz) * 0.30, 0, 0.55); _b.set(vx, 0, vz).normalize().multiplyScalar(l); K.b.set(bio.x + _a.x + _b.x, 0, bio.z + _a.z + _b.z); } }
      if (K.t > 0) { K.t -= H; const w = 1 - Math.max(0, K.t) / K.T, i = I.sL + K.n, y = g[i] + this.c.b.B[0].kostka * s + Math.sin(Math.PI * w) * 0.13; _a.set(K.a.x + (K.b.x - K.a.x) * w, y, K.a.z + (K.b.z - K.a.z) * w).sub(x[i]).multiplyScalar(0.30 * sila); x[i].add(_a); o[i].addScaledVector(_a, 0.92); const st = I.sL + 1 - K.n; o[st].x += (x[st].x - o[st].x) * 0.85 * sila; o[st].z += (x[st].z - o[st].z) * 0.85 * sila; } else for (const i of [I.sL, I.sP]) if (i - I.sL !== this.bezN) { o[i].x += (x[i].x - o[i].x) * 0.85 * sila; o[i].z += (x[i].z - o[i].z) * 0.85 * sila; }
    }
    // odruchy rąk i nóg; bliżej ziemi ręce wyprzedzają tułów
    if (ton > 0.02) { const spada = zak((0.9 - pion) * 2) * (this.reka ? 0.55 : 1), stoi = t < this.zat ? 1 : 0; for (const [i, k, p] of this.odr) { if (!k && (stoi || i === I.kL + this.bezN || i === I.sL + this.bezN)) continue; _a.copy(p); if (k && spada > 0) { _a.z += 0.10 * spada * s; _a.y += 0.10 * spada * s; } _a.applyQuaternion(k ? this.qK : this.qB).add(k ? sz : bio).sub(x[i]); const w = Math.min(0.2, (k ? 6 + 5 * spada : 6) * ton * H); para(x, i, k ? I.sz : I.bL + (i & 1 ? 0 : 1), _a, w); para(o, i, k ? I.sz : I.bL + (i & 1 ? 0 : 1), _a, w * 0.6); }
      if (this.reka && t < 1.5) { const i = I.dL + this.rekaN; _a.copy(this.reka); _a.z += 0.05; _a.applyQuaternion(this.qK).add(x[I.br]).sub(x[i]); const w = 0.10 * (1 - t / 1.5) * zak(t / 0.12); para(x, i, I.br, _a, w); para(o, i, I.br, _a, w * 0.8); } }
    { const i = I.gl; _a.set(0, 0.19 * s, 0.03).applyQuaternion(this.qK).add(sz).sub(x[i]); const k = 0.025 + 0.09 * ton; para(x, i, I.sz, _a, k); para(o, i, I.sz, _a, k * 0.75); }
    const L = this.B.L, zp = _z.set(0, 0, 1).applyQuaternion(this.qB).clone(), zk = _z.set(0, 0, 1).applyQuaternion(this.qK).clone(), xb = _x.set(1, 0, 0).applyQuaternion(this.qB).clone();
    if (ton < 0.12) for (let n = 0; n < 2; n++) { const h = x[I.dL + n], l = x[I.lL + n]; if (h.y - l.y > 0.10 * s) h.addScaledVector(xb, (n ? -1 : 1) * 2.6 * H * H); }      /* przedramię nie zostaje uniesione */
    // leżące ciało rozluźnia się i rozkłada: złożone nogi i tułów odsuwają się od siebie, noga zadarta do góry opada
    let zlozony = 0; const zp0 = _y.set(0, 0, 1).applyQuaternion(this.qB); if (t > this.zat + 0.25 && (pion < 0.75 || t > this.zat + 0.8) && x[I.br].y - g[I.br] < 0.55) { const sil = zak((t - this.zat - 0.25) / 0.5); for (let n = 0; n < 2; n++) { _a.subVectors(x[I.sL + n], sz); _a.y *= 0.3; const d = _a.length() || 1, br = zak((1.08 * s - d) / (0.4 * s)); zlozony = Math.max(zlozony, br); if (br > 0) { _a.multiplyScalar(1 / d); para(x, I.sL + n, I.br, _a, br * 16 * sil * H * H); para(x, I.kL + n, I.sz, _a, br * 5 * sil * H * H); } if (x[I.sL + n].y - g[I.sL + n] > 0.32 * s) x[I.sL + n].y -= 3 * H * H; } if (pion > 0.3 && t > this.zat + 0.6) { _a.set(sz.x - bio.x, 0, sz.z - bio.z); if (_a.lengthSq() < 1e-4) _a.set(zp0.x, 0, zp0.z); _a.normalize().multiplyScalar(9 * H * H); x[I.sz].add(_a); x[I.gl].add(_a); }      /* nikt nie zasypia na siedząco */ }
    let e0 = 0, e1 = 0; for (let i = 0; i < 17; i++) e0 += MASA[i] * x[i].distanceToSquared(o[i]);
    for (let it = 0; it < 8; it++) {
      for (let j = 0; j < L.length; j++) { const e = L[j], A = x[e[0]], B = x[e[1]], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, c = d < e[2] ? e[2] : d > e[3] ? e[3] : d; if (c === d) continue; const wa = W[e[0]], wb = W[e[1]], k = e[4] * (d - c) / d / (wa + wb); A.x += dx * k * wa; A.y += dy * k * wa; A.z += dz * k * wa; B.x -= dx * k * wb; B.y -= dy * k * wb; B.z -= dz * k * wb; }
      for (let n = 0; n < 2; n++) {      // kolano zgina się do przodu, łokieć do tyłu, udo nie odchodzi daleko w tył ani w bok
        const b = x[I.bL + n], k = x[I.kL + n], f = x[I.sL + n]; let w = (k.x - (b.x + f.x) / 2) * zp.x + (k.y - (b.y + f.y) / 2) * zp.y + (k.z - (b.z + f.z) / 2) * zp.z; if (w < 0.006) { w = (0.006 - w) * 0.5; k.addScaledVector(zp, w * 0.5); f.addScaledVector(zp, -w * 0.5); b.addScaledVector(zp, -w * 0.22); }
        const u = this.B.noga * 0.5; w = (k.x - b.x) * zp.x + (k.y - b.y) * zp.y + (k.z - b.z) * zp.z; if (w < -0.42 * u) para(x, I.kL + n, I.bL + n, zp, (-0.42 * u - w) * 0.4); const zn = n ? -1 : 1; w = ((k.x - b.x) * xb.x + (k.y - b.y) * xb.y + (k.z - b.z) * xb.z) * zn; if (w > 0.72 * u) para(x, I.kL + n, I.bL + n, xb, -(w - 0.72 * u) * 0.4 * zn); else if (w < -0.30 * u) para(x, I.kL + n, I.bL + n, xb, (-0.30 * u - w) * 0.4 * zn);
        const r = x[I.rL + n], l = x[I.lL + n], h = x[I.dL + n]; w = (l.x - (r.x + h.x) / 2) * zk.x + (l.y - (r.y + h.y) / 2) * zk.y + (l.z - (r.z + h.z) / 2) * zk.z; if (w > 0.02) { w = (w - 0.02) * 0.4; l.addScaledVector(zk, -w); h.addScaledVector(zk, w * 0.8); r.addScaledVector(zk, w * 0.154); }
      }
      for (let i = 0; i < 17; i++) { const m = g[i] + PROM[i] * s; if (x[i].y < m) x[i].y = m; }
    }
    // układanie więzów nie może dodać energii: inaczej złożone ciało wystrzeliwałoby jak sprężyna
    for (let i = 0; i < 17; i++) e1 += MASA[i] * x[i].distanceToSquared(o[i]); if (e1 > e0) { const f = 1 - Math.sqrt(e0 / e1); for (let i = 0; i < 17; i++) o[i].lerp(x[i], f); }
    if (P) for (const a of P) this.auto(a);
    // tarcie o ziemię: stopy trzymają mocniej, dopóki nogi są napięte
    for (let i = 0; i < 17; i++) if (x[i].y <= g[i] + PROM[i] * s + 0.003) { const f = i >= 13 ? 0.10 + 0.5 * ton : i < 7 ? 0.10 : 0.09; o[i].x += (x[i].x - o[i].x) * f; o[i].z += (x[i].z - o[i].z) * f; if (o[i].y > x[i].y) { const u = (o[i].y - x[i].y) / H; if (u > 1.2 && i < 7 && t - (this.tU ?? -1) > 0.3) { this.tU = t; this.huk = Math.min(1, u / 5); } o[i].y = x[i].y + (o[i].y - x[i].y) * 0.10; } }
    this.cisza = mx < 0.28 ? this.cisza + H : 0; if (this.cisza > (zlozony > 0.35 ? 1.6 : 0.35) && t > this.zat + 0.6 || t > 6) this.spi = true; else if (mx < 0.6 && t > this.zat + 1) for (let i = 0; i < 17; i++) o[i].lerp(x[i], 0.06);
  }
  // auto to dwa pudła: nadwozie i kabina; ciało opiera się o maskę, zsuwa się po niej i jest pchane
  auto(a) {
    const { x, o } = this; for (let i = 0; i < 17; i++) { const p = x[i], ex = p.x - a.x, ez = p.z - a.z; if (Math.abs(ex) + Math.abs(ez) > a.hl + a.hw + 0.4) continue; const lx = ex * a.c + ez * a.s, lz = -ex * a.s + ez * a.c, ly = p.y - a.y, r = PROM[i];
      for (const D of a.D) { const bx = D[0] + r - Math.abs(lx - D[3]), bz = D[1] + r - Math.abs(lz), by = D[2] + r - ly; if (bx <= 0 || bz <= 0 || by <= 0 || ly < D[4]) continue; let nx = 0, ny = 0, nz = 0, gl; if (by <= bx * 1.4 && by <= bz * 1.4 && by < 0.45) { ny = 1; gl = by; } else if (bx < bz) { nx = lx > D[3] ? 1 : -1; gl = bx; } else { nz = lz > 0 ? 1 : -1; gl = bz; }
        const wx = nx * a.c - nz * a.s, wz = nx * a.s + nz * a.c; gl = Math.min(gl, 0.12); p.x += wx * gl; p.z += wz * gl; p.y += ny * gl; const ax = a.vx * H, az = a.vz * H; let rx = p.x - o[i].x - ax, ry = p.y - o[i].y, rz = p.z - o[i].z - az; const vn = rx * wx + ry * ny + rz * wz; rx -= wx * vn; ry -= ny * vn; rz -= wz * vn; const f = 0.982, zs = ny ? (lz > 0 ? 1 : -1) * 1.1 * H * H : 0;      /* po dachu i masce zsuwa się na bok */
        o[i].x = p.x - ax - rx * f + a.s * zs; o[i].y = p.y - ry * f; o[i].z = p.z - az - rz * f - a.c * zs; break; } }
  }
  naPlecach() { return _a.set(0, 0, 1).applyQuaternion(this.qK).y > 0; }
  // punkty → kości postaci. Na początku różnica względem ostatniej pozy wygasza się w ćwierć sekundy
  doCiala(c, poczatek = false) {
    this.osieC(); const { x, B: W0 } = this, b = c.b, i = b.i, { P, R } = c, k0 = c.k + c.dkN; if (poczatek) this.R0 = R.map((r) => r.clone()); c.k = k0; c.dkN = c.dxN = c.dzN = 0; const br = _a.addVectors(x[I.bL], x[I.bP]).multiplyScalar(0.5).clone(); c.poz.set(br.x, this.g[I.br] || c.poz.y, br.z); const iy = _q1.setFromAxisAngle(OSY, -k0).clone(), s = 1 / c.skala, T = this.T ||= R.map(() => Q());
    const mied = i.miednica ?? 0; T[mied].copy(this.qB); T[i.klatka].copy(this.qK); T[i.brzuch].copy(this.qB).slerp(this.qK, 0.5); osie(_a.subVectors(x[I.gl], x[I.sz]).clone(), _b.subVectors(x[I.rL], x[I.rP]).clone(), T[i.glowa]).multiply(W0.qG); T[i.szyja].copy(this.qK).slerp(T[i.glowa], 0.5); T[i.okoL].copy(T[i.glowa]); T[i.okoP].copy(T[i.glowa]);
    for (let n = 0; n < 2; n++) {
      const e = b.B[n], A = x[I.rL + n], E = x[I.lL + n], D = x[I.dL + n], d1 = V().subVectors(E, A), d2 = V().subVectors(D, E); _c.crossVectors(d1, d2); const sn = _c.length() / (d1.length() * d2.length()), m = this.bL[n]; _d.set(-1, 0, 0).applyQuaternion(this.qK); if (!m.lengthSq()) m.copy(sn > 0.05 ? _c.normalize() : _d); else if (sn > 0.12) m.lerp(_c.normalize(), 0.4).normalize(); T[e.i.bark].copy(this.qK); rama(d1, m, T[e.i.ramie]).multiply(e.qR); rama(d2, m, T[e.i.lokiec]).multiply(e.qP); T[e.i.dlon].copy(T[e.i.lokiec]).multiply(_q.setFromAxisAngle(e.osP, n ? 0.4 : -0.4)); const zg = this.luz * 0.45; for (const q of [e.i.palce, e.i.wsk]) T[q].copy(T[e.i.dlon]).multiply(_q.setFromAxisAngle(e.osZg, zg)); T[e.i.konce].copy(T[e.i.palce]).multiply(_q); T[e.i.wskk].copy(T[e.i.wsk]).multiply(_q); T[e.i.kciuk].copy(T[e.i.dlon]);
      const Hh = x[I.bL + n], Kk = x[I.kL + n], F = x[I.sL + n], u1 = V().subVectors(Kk, Hh), u2 = V().subVectors(F, Kk); _c.crossVectors(u1, u2); const sk = _c.length() / (u1.length() * u2.length()), w = this.bN[n]; _d.set(1, 0, 0).applyQuaternion(this.qB); if (!w.lengthSq()) w.copy(_d); if (sk > 0.10) _d.lerp(_c.normalize(), 0.75); w.lerp(_d, 0.4).normalize(); rama(u1, w, T[e.i.udo]).multiply(e.qU); rama(u2, w, T[e.i.kolano]).multiply(e.qK); rama(_c.subVectors(x[I.nL + n], F).clone(), w, T[e.i.stopa]).multiply(W0.st[n]); T[e.i.noski].copy(T[e.i.stopa]);
    }
    if (poczatek) { this.D = T.map((q, j) => this.R0[j].clone().premultiply(_q.setFromAxisAngle(OSY, k0)).multiply(q.clone().invert())); } const f = poczatek ? 1 : Math.exp(-this.t / 0.11);
    for (let j = 0; j < T.length; j++) { R[j].copy(T[j]); if (f > 0.01) R[j].premultiply(_q.identity().slerp(this.D[j], f)); R[j].premultiply(iy); } const sr = _c.copy(b.p0[i.udoL]).add(b.p0[i.udoP]).multiplyScalar(0.5).sub(b.p0[mied]).applyQuaternion(R[mied]); P[mied].copy(br).sub(c.poz).applyQuaternion(iy).multiplyScalar(s).sub(sr);
    for (let j = 0; j < T.length; j++) if (b.r[j] >= 0 && j !== mied) P[j].copy(b.p0[j]).sub(b.p0[b.r[j]]).applyQuaternion(R[b.r[j]]).add(P[b.r[j]]); if (c.morf) { c.morf[4] += (0.85 * zak(this.t - 0.5) - c.morf[4]) * 0.1; c.morf[0] *= 0.9; } c.v = 0;
  }
}
