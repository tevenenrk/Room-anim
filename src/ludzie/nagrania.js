import * as THREE from 'three';
import { rozpakuj } from '../gz.js';
import { tor } from './rozped.js';

// Ruch z nagrań prawdziwych ludzi (CMU, przygotowanie: narzedzia/poligon/ruch.py).
// Co chwilę szukana jest w bazie klatka, która najlepiej pasuje do ułożenia nóg i do tego, dokąd postać ma się ruszyć; przejście między klatkami wygasza się samo.
// Na końcu stopy, które stoją, zostają przytrzymane w miejscu i dopasowane do krawężników oraz schodów.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), kat = (a) => a - Math.round(a / 6.283185307) * 6.283185307, OSY = V(0, 1, 0);
const PETLE = new Set(['spada', 'lotc', 'spad', 'kraul', 'trzyma']), NC = 27, CZ = [10, 20, 30], BL = 16;
export const NAG = { baza: null, wl: false, stopy: true, tempo: 1, sila: 1 };      // wl: ruch z nagrań włączony, stopy: przytrzymanie stóp

class Baza {
  constructor(b) {
    const dl = new DataView(b).getUint32(0, true), op = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, dl))), n0 = op.n, nk = op.kosci.length; let o = 4 + dl; const i16 = (k) => { const a = new Int16Array(b, o, k * n0); o += k * n0 * 2; return a; }, q = i16(nk * 4), h = i16(3), v = i16(3), f = i16(6), st = new Uint8Array(b, o, 2 * n0);
    this.op = op; this.nk = nk; this.kosci = op.kosci; this.fps = op.fps; const n = this.n = n0 * 2, zam = op.kosci.map((k) => op.kosci.indexOf(k.endsWith('L') && k !== 'L' ? k.slice(0, -1) + 'P' : k.endsWith('P') ? k.slice(0, -1) + 'L' : k)); this.zam = zam;
    this.q = new Int16Array(n * nk * 4); this.h = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.f = new Float32Array(n * 6); this.st = new Uint8Array(n * 2); this.kl = new Uint16Array(n);
    for (let i = 0; i < n0; i++) {      // druga połowa bazy to odbicie lustrzane
      const m = i + n0; for (let k = 0; k < nk; k++) { const a = (i * nk + k) * 4, c = (m * nk + zam[k]) * 4; for (let d = 0; d < 4; d++) { const w = q[(k * 4 + d) * n0 + i]; this.q[a + d] = w; this.q[c + d] = d === 1 || d === 2 ? -w : w; } }
      for (let d = 0; d < 3; d++) { const w = h[d * n0 + i] / op.sp, u = v[d * n0 + i] / op.sv; this.h[i * 3 + d] = w; this.h[m * 3 + d] = d ? w : -w; this.v[i * 3 + d] = u; this.v[m * 3 + d] = d === 1 ? u : -u; }
      for (let d = 0; d < 6; d++) { const w = f[d * n0 + i] / op.sp; this.f[i * 6 + d] = w; this.f[m * 6 + (d + 3) % 6] = d % 3 ? w : -w; } this.st[i * 2] = this.st[m * 2 + 1] = st[i]; this.st[i * 2 + 1] = this.st[m * 2] = st[n0 + i];
    }
    this.K = []; for (const s of [0, n0]) for (const k of op.klipy) { const e = { n: k.n, t: k.t, p: k.p || 0, w: k.w || 0, a: k.a + s, b: k.a + s + k.f, lus: s > 0, nr: this.K.length }; this.K.push(e); this.kl.fill(e.nr, e.a, e.b); } this.cechy();
  }
  cechy() {
    const { n, f, v } = this, C = this.c = new Float32Array(n * NC); for (const k of this.K) for (let i = k.a; i < k.b; i++) {
      const o = i * NC, i0 = Math.max(k.a, i - 1), i1 = Math.min(k.b - 1, i + 1), dt = (i1 - i0) / this.fps || 1; for (let d = 0; d < 6; d++) { C[o + d] = f[i * 6 + d]; C[o + 6 + d] = (f[i1 * 6 + d] - f[i0 * 6 + d]) / dt; } C[o + 12] = v[i * 3]; C[o + 13] = (this.h[i1 * 3 + 1] - this.h[i0 * 3 + 1]) / dt; C[o + 14] = v[i * 3 + 1];
      let x = 0, z = 0, a = 0, j = 0; for (let t = 1; t <= CZ[2]; t++) { const p = Math.min(k.b - 1, i + t), c = Math.cos(a), s = Math.sin(a), vx = v[p * 3] / this.fps, vz = v[p * 3 + 1] / this.fps; x += c * vx + s * vz; z += -s * vx + c * vz; if (i + t < k.b) a += v[p * 3 + 2] / this.fps; if (t === CZ[j]) { C[o + 15 + j * 2] = x; C[o + 16 + j * 2] = z; C[o + 21 + j * 2] = Math.sin(a); C[o + 22 + j * 2] = Math.cos(a); j++; } }
    }
    // jedna skala na grupę cech; W: ważność
    const GR = [[0, 6, 0.9], [6, 12, 0.9], [12, 15, 1.0], [15, 21, 1.35], [21, 27, 1.15]]; this.W = new Float32Array(NC); const uzyte = (i) => !this.K[this.kl[i]].t; for (const [a, b, w] of GR) { let s = 0, m = 0; for (let d = a; d < b; d++) { let sr = 0, kw = 0, l = 0; for (let i = 0; i < n; i += 3) if (uzyte(i)) { const x = C[i * NC + d]; sr += x; kw += x * x; l++; } s += Math.sqrt(kw / l - (sr / l) ** 2); m++; } this.W.fill(w / (s / m), a, b); }
    for (let i = 0; i < n; i++) for (let d = 0; d < NC; d++) C[i * NC + d] *= this.W[d];
    // skrzynki po 16 klatek: całe fragmenty odpadają bez liczenia
    this.S = []; this.SU = []; for (const k of this.K) if (!k.t || k.t === 3) { const e = (k.b - 5) * 3, kon = k.p ? k.a + k.p : k.b - (Math.hypot(v[e], v[e + 1]) > 1 ? 7 : 26);      /* gdzie nagranie kończy się staniem, dalszy ciąg jest nieznany, więc tam się nie skacze */
      for (let a = k.a; a < kon; a += BL) { const b = Math.min(kon, a + BL), lo = new Float32Array(NC).fill(1e9), hi = new Float32Array(NC).fill(-1e9); for (let i = a; i < b; i++) for (let d = 0; d < NC; d++) { const x = C[i * NC + d]; if (x < lo[d]) lo[d] = x; if (x > hi[d]) hi[d] = x; } (k.t ? this.SU : this.S).push({ a, b, lo, hi, k: k.nr }); } }
  }
  akro(n, lus = false) { const M = this.KA ||= new Map(), k = n + (lus ? '-' : ''); let e = M.get(k); if (e === undefined) { e = this.K.find((q) => q.t === 5 && q.n === n && q.lus === lus) || null; if (e) e.pet = PETLE.has(n); M.set(k, e); } return e; }
  // fazy lotu w biegu: od odbicia jedną nogą do postawienia drugiej. Skok z rozbiegu to taki sam krok, tylko dłuższy i wyższy, więc po lądowaniu bieg toczy się dalej od tej samej klatki
  susy() {
    if (this.SUS) return this.SUS; this.SUS = []; const { st, v, f } = this; for (const k of this.K) if (!k.t && !k.p) for (let i = k.a + 2; i < k.b - 12; i++) { if (st[i * 2] || st[i * 2 + 1] || !st[i * 2 - 2] && !st[i * 2 - 1]) continue; let j = i, s = 0, w = 0, r = 0; while (j < k.b && !st[j * 2] && !st[j * 2 + 1]) { s += Math.hypot(v[j * 3], v[j * 3 + 1]); w += Math.abs(v[j * 3 + 2]); r = Math.max(r, Math.abs(f[j * 6 + 2] - f[j * 6 + 5])); j++; } const n = j - i, z = st[i * 2 - 2] ? 0 : 1; if (j < k.b - 6 && n > 5 && n < 12 && st[j * 2 + 1 - z] && !st[j * 2 + z] && s / n > 3.5 && w / n < 0.5 && r > 0.95) this.SUS.push({ a: i - 1, b: j, z, kara: k.w * 0.3 }); i = j; } return this.SUS;
  }
  koszt(z, i) { const C = this.c, o = i * NC; let s = 0; for (let d = 0; d < NC; d++) { const x = z[d] - C[o + d]; s += x * x; } return s; }
  // z: cechy szukane (już z wagami), kara(nr klipu): upodobania osoby, od: koszt, od którego warto przeskoczyć
  szukaj(z, kara, od, S = this.S) {
    let naj = od, ni = -1; const C = this.c; for (const s of S) { const kr = kara ? kara[s.k] : 0; let l = kr; for (let d = NC - 1; d >= 0 && l < naj; d--) { const x = z[d], e = x < s.lo[d] ? s.lo[d] - x : x > s.hi[d] ? x - s.hi[d] : 0; l += e * e; } if (l >= naj) continue; for (let i = s.a; i < s.b; i++) { const o = i * NC; let t = kr; for (let d = NC - 1; d >= 0; d--) { const x = z[d] - C[o + d]; t += x * x; if (t >= naj) break; } if (t < naj) { naj = t; ni = i; } } } return ni;
  }
}
export async function wczytajNagrania(u = new URL('../../assets/ludzie/ruch.bin.gz', import.meta.url).href) { if (NAG.baza) return NAG.baza; return NAG.baza = new Baza(await rozpakuj(u)); }

const CZS = CZ.map((t) => t / 30), _eu = new THREE.Euler(), _ss = {}, _st = (vx, vz, a) => { _ss.vx = vx; _ss.vz = vz; _ss.ax = a.x; _ss.az = a.z; return _ss; };
const _q = Q(), _q1 = Q(), _q2 = Q(), _qk = Q(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _h = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), OSX = V(1, 0, 0);
const rama = (d, n, out) => { _y.copy(d).negate().normalize(); _x.copy(n).addScaledVector(_y, -n.dot(_y)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
const wek = (q, out) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), a = l > 1e-6 ? 2 * Math.atan2(l, q.w * s) / l * s : 2 * s; return out.set(q.x * a, q.y * a, q.z * a); }, zwek = (v, out) => { const a = v.length(); if (a < 1e-6) return out.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize(); const s = Math.sin(a / 2) / a; return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); };
// wygaszanie różnicy po przeskoku: tłumiona sprężyna
const gasX = (x, v, y, dt) => { const e = Math.exp(-y * dt); for (const k of ['x', 'y', 'z']) { const j = v[k] + x[k] * y, w = e * (x[k] + j * dt); v[k] = e * (v[k] - j * y * dt); x[k] = w; } };

export class Ruchacz {
  constructor(c, baza) {
    this.b = baza; const nk = baza.nk; this.i = 0; this.u = 0; this.D = Array.from({ length: nk }, V); this.DV = Array.from({ length: nk }, V); this.dh = V(); this.dhv = V(); this.R = Array.from({ length: nk }, Q); this.h = V(); this.ix = baza.kosci.map((k) => c.b.i[k]); this.t = 0; this.z = new Float32Array(NC); this.x = this.zz = 0; this.k = c.k; this.wx = this.wz = 0; this.klip = null; this.L = (c.b.B[0].U1 + c.b.B[0].U2);
    this.noga = [0, 1].map(() => ({ stoi: false, p: V(), of: V(), y: 0 })); this.obn = 0; const z = c.z || 0; this.kara = Float32Array.from(baza.K, (k) => k.w); const pol = baza.K.length / 2; if (!c.gracz) baza.K.forEach((k, i) => { const s = Math.sin((i % pol) * 78.233 + z * 12.9898) * 43758.5453; this.kara[i] += (s - Math.floor(s)) * 1.6; }); this.start = true;
  }
  klatka(i, u, R, h) {      // poza z bazy między klatkami
    const { q, nk, h: H } = this.b, k = this.b.K[this.b.kl[i]], j = Math.min(k.b - 1, i + 1); for (let b = 0; b < nk; b++) { const a = (i * nk + b) * 4, c = (j * nk + b) * 4; let x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], x1 = q[c], y1 = q[c + 1], z1 = q[c + 2], w1 = q[c + 3]; const s = x * x1 + y * y1 + z * z1 + w * w1 < 0 ? -u : u, t = 1 - u; R[b].set(x * t + x1 * s, y * t + y1 * s, z * t + z1 * s, w * t + w1 * s).normalize(); } h.set(H[i * 3] + (H[j * 3] - H[i * 3]) * u, H[i * 3 + 1] + (H[j * 3 + 1] - H[i * 3 + 1]) * u, H[i * 3 + 2] + (H[j * 3 + 2] - H[i * 3 + 2]) * u);
  }
  skocz(ni) {      // przejście do innej klatki: różnica pozy i jej prędkości zostaje jako poprawka, która szybko gaśnie
    const T = this.T ||= Array.from({ length: this.b.nk }, Q), T2 = this.T2 ||= Array.from({ length: this.b.nk }, Q), h1 = _h, k = this.b.K[this.b.kl[ni]], fps = this.b.fps; this.klatka(ni, 0, T, h1); const nast = Math.min(k.b - 1, ni + 1); this.klatka(nast, 0, T2, _e); const hv = _e.clone().sub(h1).multiplyScalar(fps);
    for (let b = 0; b < T.length; b++) { _q.copy(this.R[b]).multiply(_q1.copy(T[b]).invert()); wek(_q, this.D[b]); _q.copy(T2[b]).multiply(_q1.copy(T[b]).invert()); wek(_q, _a).multiplyScalar(fps); if (this.start) { this.D[b].set(0, 0, 0); this.DV[b].set(0, 0, 0); } else this.DV[b].copy(this.WV?.[b] || _a).sub(_a).clampLength(0, 12); } if (this.start) { this.dh.set(0, 0, 0); this.dhv.set(0, 0, 0); } else { this.dh.copy(this.h).sub(h1); this.dhv.copy(this.hV || hv).sub(hv).clampLength(0, 2); } this.i = ni; this.u = 0; this.start = false; this.skokow = (this.skokow || 0) + 1;
  }
  // vx, vz: prędkość teraz, cx, cz: prędkość, do której dąży (świat, m/s), kc: dokąd ma być zwrócona, tau: jak szybko się rozpędza
  // ruch prowadzony z zewnątrz (skoki, pływanie, spadochron: akro.js). a: { n: nazwa, t: sekundy, lus: odbicie, q: dodatkowy obrót wokół bioder }
  prowadz(dt, c, a) {
    if (a.n === 'sus') { const s = this.sus(dt, c, a); if (s) return true; a = { n: 'skokb', t: 0.12 + 0.68 * a.t }; }
    const B = this.b, kl = B.akro(a.n, a.lus); if (!kl) return false; const d = kl.b - kl.a - 1; let f = Math.max(0, a.t * B.fps); if (kl.pet) f %= d; else f = Math.min(f, d - 0.001); const nowy = this.akr !== kl; if (nowy) { this.skocz(kl.a + Math.floor(f)); this.akr = kl; this.miekko = a.miekko ?? 0.35; }
    this.i = kl.a + Math.floor(f); this.u = f - Math.floor(f); this.luz(dt, c); this.dalej(dt, c, 0);
    const q = this.aq ||= Q(), h = this.ah ||= V(); if (a.q) { q.copy(a.q); for (const r of this.R) r.premultiply(q); h.set(this.h.x, this.h.y - 0.93 / this.L, this.h.z).applyQuaternion(q); this.h.set(h.x, h.y + 0.93 / this.L, h.z); } return true;
  }
  // korzeń postaci prowadzi gra: to, o ile nagranie odsunęło się od niego w biegu, znika płynnie, a nie skokiem
  luz(dt, c) { const e = Math.exp(-dt / 0.09); this.k = kat(c.k - kat(c.k - this.k) * Math.exp(-dt / 0.05)); this.x *= e; this.zz *= e; this.osobny = null; this.t = 0; for (const n of this.noga) { n.stoi = false; n.of.multiplyScalar(e); } this.dyS = (this.dyS || 0) * e; this.obn *= e; }
  // skok z rozbiegu: a.t to 0…1 lotu. Nogi szerzej, kolano z przodu wyżej, ręce do równowagi
  sus(dt, c, a) {
    const B = this.b; let s = this.akr; if (!s?.z1) { const C = B.c, o = this.i * NC; let naj = 1e9; s = null; for (const q of B.susy()) { let k = q.kara; const p = q.a * NC; for (let d = 0; d < 12; d++) { const x = C[o + d] - C[p + d]; k += x * x; } if (k < naj) { naj = k; s = q; } } if (!s) return false; this.skocz(s.a); this.akr = this.susT = { ...s, z1: 1 }; this.miekko = 0.1; s = this.akr; }
    const u = zak(a.t), f = s.a + u * (s.b - s.a) * 0.9999; this.i = Math.floor(f); this.u = f - this.i; this.luz(dt, c); this.dalej(dt, c, 0); const m = Math.sin(Math.PI * Math.min(1, u * 1.08)) * (a.h ?? 1), I = this.IK ||= Object.fromEntries(B.kosci.map((k, j) => [k, j])), R = this.R, ob = (L, x, z = 0) => { _q.setFromEuler(_eu.set(x, 0, z)); for (const n of L) R[I[n]].premultiply(_q); };
    const P = s.z ? 'L' : 'P', T = s.z ? 'P' : 'L', zn = P === 'L' ? 1 : -1; ob(['udo' + P, 'kolano' + P, 'stopa' + P, 'noski' + P], -0.50 * m); ob(['kolano' + P, 'stopa' + P, 'noski' + P], 0.28 * m); ob(['udo' + T, 'kolano' + T, 'stopa' + T, 'noski' + T], 0.26 * m); ob(['stopa' + T, 'noski' + T], 0.25 * m); ob(['brzuch', 'klatka'], 0.10 * m); for (const [j, q] of [['L', 1], ['P', -1]]) ob(['ramie' + j, 'lokiec' + j, 'dlon' + j], (q === zn ? 0.25 : -0.35) * m, q * 0.42 * m); return true;
  }
  krok(dt, c, vx, vz, cx, cz, kc, tau, co) {
    const B = this.b, s1 = 1 / (this.L * c.skala), si = Math.sin(this.k), co_ = Math.cos(this.k); dt *= NAG.tempo; this.t -= dt; const kl = B.K[B.kl[this.i]]; let kon = !kl.p && this.i >= kl.b - (kl.t === 1 || kl.t === 2 ? 32 : 2); if (this.akr) { const s = this.akr; this.akr = null; this.osobny = null; if (s.z1) { this.i = s.b; this.u = 0; this.t = 0.12; kon = false; } else { this.miekko = 0.3; kon = true; } }
    const zm = Math.hypot(cx - (this.cx ?? cx), cz - (this.cz ?? cz)) > 0.8 || Math.abs(kat(kc - (this.kc ?? kc))) > 0.6; if (this.osobny) { if (kon) { this.osobny = null; } else { const o = this.i * 3, w = this.szyb || 1; this.dalej(dt, c, w); this.k = kat(this.k + B.v[o + 2] * w * dt); this.wsx = (this.wsx || 0) + (co_ * B.v[o] + si * B.v[o + 1]) / s1 * w * dt; this.wsz = (this.wsz || 0) + (-si * B.v[o] + co_ * B.v[o + 1]) / s1 * w * dt; return; } }
    if (this.t <= 0 || kon || zm && this.t < co - 0.05 || this.start) {
      this.t = co; this.cx = cx; this.cz = cz; this.kc = kc; const z = this.z, C = B.c, o = this.i * NC, W = B.W; for (let d = 0; d < 15; d++) z[d] = C[o + d];
      const pl = c.gracz && c.aS ? tor(_st(vx, vz, c.aS), cx, cz, CZS, 0.24 / tau, this.PL ||= []) : null, v = Math.hypot(vx, vz), ku = kat(kc - this.k), ox = -(this.x || 0), oz = -(this.zz || 0); z[12] = (co_ * vx - si * vz) * s1 * W[12]; z[14] = (si * vx + co_ * vz) * s1 * W[14]; for (let j = 0; j < 3; j++) { const t = CZ[j] / B.fps, e = tau * (1 - Math.exp(-t / tau)), w = Math.min(1, t * 1.6), px = (pl ? pl[j].x : cx * t + (vx - cx) * e) + ox * w, pz = (pl ? pl[j].z : cz * t + (vz - cz) * e) + oz * w, a = pl ? kat((c.celny ? kc : Math.hypot(pl[j].vx, pl[j].vz) > 0.5 ? Math.atan2(pl[j].vx, pl[j].vz) : Math.hypot(cx, cz) > 0.3 ? Math.atan2(cx, cz) : kc) - this.k) : ku * (1 - Math.exp(-t / 0.22)); z[15 + j * 2] = (co_ * px - si * pz) * s1 * W[15]; z[16 + j * 2] = (si * px + co_ * pz) * s1 * W[15]; z[21 + j * 2] = Math.sin(a) * W[21]; z[22 + j * 2] = Math.cos(a) * W[21]; }
      const ut = !!c.utyka && v < 2, teraz = kon || this.start || (kl.t === 3) !== ut ? 1e9 : B.koszt(z, this.i) + this.kara[B.kl[this.i]], ni = B.szukaj(z, this.kara, teraz - (kon ? 0 : 0.15 + teraz * 0.06 + (v + Math.hypot(cx, cz) < 0.15 && Math.abs(ku) < 0.25 ? 1.6 : 0)), ut ? B.SU : B.S); this.kosztT = teraz; const dn = kl.p && B.kl[ni] === kl.nr ? Math.abs(((ni - this.i) % kl.p + kl.p * 1.5) % kl.p - kl.p / 2) : Math.abs(ni - this.i); if (ni >= 0 && (dn > 4 || kon)) this.skocz(ni); else if (kon) this.i = Math.max(kl.a, kl.b - 3); 
    }
    const o = this.i * 3, av = Math.hypot(B.v[o], B.v[o + 1]) / s1, sv = Math.hypot(vx, vz), r = av > 0.35 && sv > 0.35 ? zak(sv / av, 0.82, 1.22) : 1; this.tempo = (this.tempo ?? 1) + (r - (this.tempo ?? 1)) * (1 - Math.exp(-dt / 0.1)); this.dalej(dt, c, this.tempo);
    // korzeń animacji idzie własnym krokiem, a sprężyna trzyma go blisko miejsca, w którym naprawdę jest postać
    const s = Math.sin(this.k), q = Math.cos(this.k), ax = B.v[o] / s1 * this.tempo, az = B.v[o + 1] / s1 * this.tempo; this.k = kat(this.k + B.v[o + 2] * this.tempo * dt); { const r2 = kat(kc - this.k), g = 1 - Math.exp(-dt / (c.gracz && c.aS && !c.celny ? (sv > 0.5 || Math.hypot(cx, cz) > 0.3 ? 0.085 : 0.30) : sv > 0.5 ? 0.16 : 0.45)); this.k = kat(this.k + r2 * (sv > 0.3 || Math.abs(r2) < 0.5 ? g : g * 0.4)); }
    if (dt > 0) { this.x += (q * ax + s * az - vx) * dt; this.zz += (-s * ax + q * az - vz) * dt; const f = Math.exp(-dt / (sv > 0.4 ? 0.20 : 0.35)); this.x *= f; this.zz *= f; const l = Math.hypot(this.x, this.zz), m = 0.22; if (l > m) { this.x *= m / l; this.zz *= m / l; } }
  }
  dalej(dt, c, r) {
    const B = this.b, k = B.K[B.kl[this.i]]; this.u += dt * B.fps * r; while (this.u >= 1) { this.u -= 1; if (this.i < k.b - 2) this.i++; else if (k.p) this.i -= k.p - 1; else this.u = 0; }
    const st = this.St ||= Array.from({ length: B.nk }, Q), jest = !this.start && dt > 0 && this.mam; if (jest) for (let b = 0; b < B.nk; b++) st[b].copy(this.R[b]); const hs = _d.copy(this.h); this.klatka(this.i, this.u, this.R, this.h); const y = 14 - 8.5 * (this.miekko || 0); for (let b = 0; b < B.nk; b++) { gasX(this.D[b], this.DV[b], y, dt); zwek(this.D[b], _q); this.R[b].premultiply(_q); } gasX(this.dh, this.dhv, y, dt); this.h.add(this.dh); this.miekko = Math.max(0, (this.miekko || 0) - dt / 0.9);
    if (jest) { const W = this.WV ||= Array.from({ length: B.nk }, V); for (let b = 0; b < B.nk; b++) { _q.copy(this.R[b]).multiply(_q1.copy(st[b]).invert()); wek(_q, W[b]).divideScalar(dt); } (this.hV ||= V()).copy(this.h).sub(hs).divideScalar(dt); } this.mam = true;
  }
  // wstawanie: ciało leży tak, jak opisuje c.M; ta sama poza zapisana względem nowego miejsca i kierunku staje się początkiem nagrania
  wstan(c, szyb = 1) {
    const b = c.b, B = this.b, M = c.M || new THREE.Matrix4(), mq = new THREE.Quaternion(), mp = V(), ms = V(); M.decompose(mp, mq, ms); const ry = Q().setFromAxisAngle(OSY, c.k + c.dkN), calosc = mq.clone().multiply(ry), sw = (p) => p.clone().multiplyScalar(c.skala).applyQuaternion(ry).add(c.poz).applyMatrix4(M), P = c.P, i = b.i;
    const typ = V(0, 0, 1).applyQuaternion(calosc.clone().multiply(c.R[b.i.klatka])).y > 0 ? 1 : 2, KL = B.K.filter((q) => q.t === typ), kl = KL[Math.floor(Math.random() * KL.length)]; if (!kl) return false; const T = Array.from({ length: B.nk }, Q), h = V(), i0 = kl.a; this.klatka(i0, 0, T, h); const g = V(); { let q = i.glowa; const L = []; while (b.r[q] >= 0 && q !== 0) { L.push(q); q = b.r[q]; } for (const e of L) { const rr = b.r[e], n = B.kosci.findIndex((_, j) => this.ix[j] === rr); g.add(b.p0[e].clone().sub(b.p0[rr]).applyQuaternion(n >= 0 ? T[n] : Q())); } }
    const mid = sw(P[i.udoL].clone().add(P[i.udoP]).multiplyScalar(0.5)), gl = sw(P[i.glowa]).sub(sw(P[0])), kn = kat(Math.atan2(gl.x, gl.z) - Math.atan2(g.x, g.z)), od = Q().setFromAxisAngle(OSY, -kn), L = this.L * c.skala; const w = h.clone().multiplyScalar(L).applyAxisAngle(OSY, kn); c.poz.x = mid.x - w.x; c.poz.z = mid.z - w.z;
    const ck = od.clone().multiply(calosc); for (let j = 0; j < B.nk; j++) this.R[j].copy(ck).multiply(c.R[this.ix[j]]); this.h.set(h.x, ((mid.y - c.poz.y) / c.skala - b.B[0].kostka) / this.L, h.z); this.WV = null; this.hV = null; this.mam = false; this.start = false; c.k = this.k = kn; c.dkN = c.dxN = c.dzN = 0; c.M = null; this.skocz(i0); this.osobny = kl; this.szyb = szyb; this.miekko = 1; this.x = this.zz = this.wsx = this.wsz = 0; for (const n of this.noga) { n.stoi = false; n.of.set(0, 0, 0); } this.dyS = 0; this.obn = 0; return true;
  }
  // przesunięcie z nagrania od poprzedniego pytania (tylko przy osobnych nagraniach)
  krokNagrania(p) { const x = this.wsx || 0, z = this.wsz || 0; this.wsx = this.wsz = 0; if (p) { p.x += x; p.z += z; } return [x, z]; }
  zagraj(typ, lus = false) { const k = this.b.K.find((q) => q.t === typ && q.lus === lus); if (!k) return false; this.skocz(k.a); this.osobny = k; this.x = this.zz = 0; return true; }
}

// Nakłada ruch z nagrań na gotową pozę z cialo.js. Wagi: siedzenie, celowanie, ciosy i gesty zostają takie, jak je ułożyło ciało.
export function naloz(c, dt, dal) {
  const b = c.b, r = c.ruch ||= new Ruchacz(c, NAG.baza), P = c.P, R = c.R, i = b.i, wdo = c.poza ? c.poza.d : 0, wgr = c.poza ? c.poza.g : 0, wkl = c.poza ? c.poza.k ?? wgr : 0, sd = zak(c.siad * 1.0); const wN = (1 - sd) * NAG.sila; if (wN < 0.01) { c.dkN = c.dxN = c.dzN = 0; r.start = true; r.k = c.k; return; }
  // skąd i dokąd idzie
  let vx = c.vS?.x, vz = c.vS?.z; if (vx === undefined) { const k = c.k + (c.kn || 0); vx = Math.sin(k) * c.v; vz = Math.cos(k) * c.v; } const cel = c.celS, cx = cel ? cel.x : vx, cz = cel ? cel.z : vz, tau = c.tauS || 0.25; if (Math.abs(kat(r.k - c.k)) > 2.6 && Math.hypot(vx, vz) < 0.2 && !c.gracz) r.k = c.k;
  const ak = c.akro && r.prowadz(dt, c, c.akro); if (!ak) r.krok(dt, c, vx, vz, cx, cz, c.kS ?? c.k, tau, c.gracz ? 0.10 : dal ? 0.42 : 0.26);
  const wn = wN * (1 - wdo), wt = wN * (1 - wkl), H = r.h, L = r.L, mk = (n) => R[i[n]], nag = (n) => r.R[r.b.kosci.indexOf(n)]; const I = r.IX ||= Object.fromEntries(r.b.kosci.map((k, j) => [k, j])), N = (n) => r.R[I[n]];
  // przechył: biegnący kładzie się w zakręt, wychyla do przodu, gdy rusza, i do tyłu, gdy hamuje. Obraca się całe ciało wokół stóp
  let prz = false; if (c.gracz && c.aS) { const s = Math.sin(r.k), q = Math.cos(r.k), f = ak ? 0 : 1, ab = q * c.aS.x - s * c.aS.z, ap = s * c.aS.x + q * c.aS.z, v = Math.min(1, Math.hypot(vx, vz) / 2), g = 1 - Math.exp(-dt / 0.10); r.px = (r.px || 0) + (zak(ap * 0.010, -0.09, 0.07) * f - (r.px || 0)) * g; r.pz = (r.pz || 0) + (-zak(ab * 0.030, -0.26, 0.26) * f * v - (r.pz || 0)) * g; if (Math.abs(r.px) + Math.abs(r.pz) > 0.003) { prz = true; (r.qp ||= Q()).setFromEuler(_eu.set(r.px, 0, r.pz)); for (const w of r.R) w.premultiply(r.qp); (r.h0 ||= V()).copy(r.h); r.h.applyQuaternion(r.qp); } }
  // nogi ugięte po lądowaniu i przed skokiem: tułów idzie za nimi do przodu
  const ug = !ak && c.ug > 0.01 ? c.ug : 0; if (ug) { _q.setFromAxisAngle(OSX, ug * 1.5); for (const n of ['brzuch', 'klatka']) r.R[r.b.kosci.indexOf(n)].premultiply(_q); }
  c.dkN = kat(r.k - c.k) * wn; { const s = Math.sin(c.k), q = Math.cos(c.k); c.dxN = r.x * wn; c.dzN = r.zz * wn; void s; void q; }
  const gl0 = _qk.copy(R[i.glowa]).invert().clone(), oczy = [i.okoL, i.okoP].map((e) => gl0.clone().multiply(R[e])), rece = [0, 1].map((j) => { const B = b.B[j], q = R[B.i.dlon].clone().invert(); return [B.i.palce, B.i.konce, B.i.wsk, B.i.wskk, B.i.kciuk].map((e) => [e, q.clone().multiply(R[e])]); }), szp = [0, 1].map((j) => { const B = b.B[j]; return V().copy(P[B.i.ramie]).sub(P[i.klatka]); }); void mk; void nag; void szp;
  // tułów, miednica
  const srU = b.srBiodro, udoSr = _a.copy(b.p0[i.udoL]).add(b.p0[i.udoP]).multiplyScalar(0.5).sub(b.p0[0]); _b.set(H.x * L, H.y * L + b.B[0].kostka, H.z * L); void srU; const q0 = _q2.copy(R[0]).slerp(N('miednica'), wn); _c.copy(udoSr).applyQuaternion(q0); _b.sub(_c); P[0].lerp(_b, wn); R[0].copy(q0);
  const oba = (n, w) => R[i[n]].slerp(N(n), w); oba('brzuch', wt); oba('klatka', wt); const pat = ak ? 1 : c.patrz ? 0.25 : 0.72; oba('szyja', wt * (0.4 + 0.6 * pat)); oba('glowa', wt * pat);
  for (let j = 0; j < 2; j++) { const s = j ? 'P' : 'L', B = b.B[j], h = c.H[j], w = wN * (1 - Math.max(h.g, wgr, c.wskazW > 0.01 && j === (c.wskazJ ?? 1) ? c.wskazW : 0)); for (const n of ['bark', 'ramie', 'lokiec', 'dlon']) R[B.i[n]].slerp(N(n + s), n === 'bark' ? w * (1 - wkl) : w); for (const n of ['udo', 'kolano', 'stopa', 'noski']) R[B.i[n]].slerp(N(n + s), wn); }
  // z obrotów kości nowe miejsca stawów
  const fk = (j) => { const p = b.r[j]; P[j].copy(b.p0[j]).sub(b.p0[p]).applyQuaternion(R[p]).add(P[p]); }; fk(i.brzuch); fk(i.klatka); fk(i.szyja); fk(i.glowa); R[i.okoL].copy(R[i.glowa]).multiply(oczy[0]); R[i.okoP].copy(R[i.glowa]).multiply(oczy[1]); fk(i.okoL); fk(i.okoP);
  for (let j = 0; j < 2; j++) { const B = b.B[j]; for (const n of ['bark', 'ramie', 'lokiec', 'dlon', 'udo', 'kolano', 'stopa', 'noski']) fk(B.i[n]); for (const [e, q] of rece[j]) R[e].copy(R[B.i.dlon]).multiply(q); for (const [e] of rece[j]) fk(e); }
  if (prz || ug) { const o = r.qp ? _q1.copy(r.qp).invert() : null; r.R.forEach((w, n) => { if (ug && (n === 1 || n === 2)) w.premultiply(_q.setFromAxisAngle(OSX, -ug * 1.5)); if (prz) w.premultiply(o); }); if (prz) r.h.copy(r.h0); }      // do wygładzania przejść zostaje ruch bez przechyłu
  if (wn > 0.5 && dal < 2 && (!c.M || c.pokl) && !ak) stopy(c, r, dt, wn); else for (const n of r.noga) n.stoi = false;
}
// stojąca stopa nie ślizga się, a pod każdą liczy się prawdziwa wysokość ziemi
function stopy(c, r, dt, wn) {
  const b = c.b, P = c.P, R = c.R, sk = c.skala, k = c.k + c.dkN, s = Math.sin(k), q = Math.cos(k), x0 = c.poz.x + c.dxN, z0 = c.poz.z + c.dzN, B = r.b, sty = B.st, osob = !!r.osobny; const A = [V(), V()]; let ob = 0;
  for (let j = 0; j < 2; j++) {
    const n = r.noga[j], G = b.B[j], S = P[G.i.stopa], wx = x0 + (q * S.x + s * S.z) * sk, wz = z0 + (-s * S.x + q * S.z) * sk, st = sty[r.i * 2 + j] === 1 && NAG.stopy && !osob; let gx = wx, gz = wz;
    if (st) { if (!n.stoi) { n.stoi = true; n.p.set(wx + n.of.x, 0, wz + n.of.z); } n.of.set(n.p.x - wx, 0, n.p.z - wz); const l = Math.hypot(n.of.x, n.of.z); if (l > 0.24 * sk) { if (c.gracz && c.aS && !(n.kr > 0) && Math.hypot(c.vS?.x || 0, c.vS?.z || 0) < 3.4) { if (!(r.noga[1 - j].kr > 0.35)) { n.kr = 1; n.kT = 0.19; (n.o0 ||= V()).copy(n.of); } else if (l > 0.36 * sk) n.stoi = false; } else n.stoi = false; } } else n.stoi = false;
    // stoi, a stopa została za daleko od nagrania: mały krok w miejscu, po jednej nodze
    n.pp = 0; if (n.kr > 0) { n.kr = Math.max(0, n.kr - dt / (n.kT || 0.34)); const t = 1 - n.kr; n.of.copy(n.o0).multiplyScalar(1 - t * t * (3 - 2 * t)); n.pp = Math.sin(Math.PI * t) * (0.02 + 0.22 * Math.min(0.2, n.o0.length() / sk)); n.stoi = false; } else if (st && n.stoi && (c.v || 0) < 0.15 && !(r.noga[1 - j].kr > 0) && (n.czk = Math.hypot(n.of.x, n.of.z) > 0.07 * sk ? (n.czk || 0) + dt : 0) > 0.25) { n.kr = 1; n.kT = 0.34; n.czk = 0; (n.o0 ||= V()).copy(n.of); }
    if (!n.stoi && !(n.kr > 0)) n.of.multiplyScalar(Math.exp(-dt / 0.07)); gx += n.of.x; gz += n.of.z;
    let y = 0; if (c.grunt) { const t = R[G.i.stopa], pd = _a.set(0, 0, 0.12).applyQuaternion(t), px = gx + (q * pd.x + s * pd.z) * sk, pz = gz + (-s * pd.x + q * pd.z) * sk; y = zak(Math.max(c.grunt(gx, gz), c.grunt(px, pz)) - c.poz.y, -0.45, 0.45) / sk; } n.y += (y - n.y) * (1 - Math.exp(-dt / (y > n.y ? 0.05 : 0.08)));
    // miejsce kostki w układzie postaci, bez wchodzenia czubkiem i piętą w ziemię
    const dx = (gx - x0) / sk, dz = (gz - z0) / sk; A[j].set(q * dx - s * dz, S.y + n.y, s * dx + q * dz); _a.copy(b.p0[G.i.noski]).sub(b.p0[G.i.stopa]); _a.y = -G.kostka + 0.012; _a.applyQuaternion(R[G.i.stopa]); _b.set(0, -G.kostka, G.pieta.z).applyQuaternion(R[G.i.stopa]); const nis = Math.min(_a.y, _b.y) + A[j].y - n.y; if (nis < 0) A[j].y -= nis * wn; else if (st && nis > 0) A[j].y -= Math.min(nis, 0.05) * wn; A[j].y += n.pp * wn; ob = Math.min(ob, n.y);
  }
  if (osob) { return; } r.obn += (ob - r.obn) * (1 - Math.exp(-dt / 0.09)); let dy = r.obn - (c.ug || 0) * wn; for (let j = 0; j < 2; j++) { const G = b.B[j], U = P[G.i.udo], mx = (G.U1 + G.U2) * 0.998, h2 = (A[j].x - U.x) ** 2 + (A[j].z - U.z) ** 2, dl = Math.sqrt(Math.max(0.01, mx * mx - h2)); dy = Math.min(dy, A[j].y + dl - U.y); } r.dyS = (r.dyS ?? dy) + (dy - (r.dyS ?? dy)) * (1 - Math.exp(-dt / 0.045)); for (const p of P) p.y += r.dyS;
  for (let j = 0; j < 2; j++) {
    const G = b.B[j], U = P[G.i.udo], K = P[G.i.kolano]; _a.copy(A[j]).sub(U); let d = _a.length(); const mx = (G.U1 + G.U2) * 0.9985; if (d > mx) d = mx; if (d < 0.2) d = 0.2; _a.normalize(); const a = (G.U1 ** 2 - G.U2 ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, G.U1 ** 2 - a * a)); _b.copy(K).sub(U); _b.addScaledVector(_a, -_b.dot(_a)); _c.set(0, 0, 1).applyQuaternion(R[G.i.udo]); _c.addScaledVector(_a, -_c.dot(_a)).normalize(); _b.addScaledVector(_c, 0.02).normalize();
    const u0 = _d.copy(K).sub(U).normalize().clone(), k0 = _d.copy(P[G.i.stopa]).sub(K).normalize().clone(); K.copy(U).addScaledVector(_a, a).addScaledVector(_b, h); const St = P[G.i.stopa].copy(U).addScaledVector(_a, d); _d.copy(K).sub(U).normalize(); R[G.i.udo].premultiply(_q.setFromUnitVectors(u0, _d)); _d.copy(St).sub(K).normalize(); R[G.i.kolano].premultiply(_q.setFromUnitVectors(k0, _d)); P[G.i.noski].copy(b.p0[G.i.noski]).sub(b.p0[G.i.stopa]).applyQuaternion(R[G.i.stopa]).add(St);
  }
}
void rama; void OSX;
