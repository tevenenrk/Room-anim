// Makieta Kołobrzegu: mosty, most Portowy z łukami i estakadami, kładka nad torami przy dworcu. Położenie, długość i szerokość z mapy (mosty.py), wygląd według zdjęć (Wikimedia Commons, informacje.kolobrzeg.pl); czego na zdjęciach nie widać, jest na oko.
// Balustrady to ażurowe płaszczyzny: trafiają do S.azury, a rysuje je strona (src/makieta/azury.js) – pręty, kraty i siatki liczy shader, więc nie kosztują trójkątów.
import { M, hex, jas, mix, zak, SZKLO, BIEL, GRAFIT } from './elementy.mjs'; import { belka, pret } from './morskie.mjs';
const G = M.GLADKIE, TOR = 18, BLASK = 19, BET = hex('b3aea2'), BETJ = hex('c4c1b8'), BETC = hex('86837b'), ASF = hex('55575a'), PLYTA = hex('979186'), STAL = hex('b9bfc1'), BIELST = hex('e9ebea'), CZERW = hex('8f4a40');
// rodzaje azurów: 0 pręty pionowe, 1 kuta krata, 2 siatka, 3 pręty w dwubarwnych polach, 4 rury poziome, 5 pręty z rurą pośrodku (most Portowy), 6 poręcz z dwiema rurami na schodach
const dl = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// układ mostu: s wzdłuż osi, v w poprzek (dodatnie po prawej, patrząc od a do c), d nad płytą
class Os {
  constructor(RZ, m) {
    this.RZ = RZ; this.S = RZ.S; this.m = m; const P = this.P = m.os; this.s = [0]; for (let i = 1; i < P.length; i++) this.s.push(this.s[i - 1] + dl(P[i - 1], P[i])); this.L = this.s[P.length - 1]; this.caly = m.typ !== 'portowy';
    this.n = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], u = i ? dl(P[i - 1], P[i]) : 1, w = i < P.length - 1 ? dl(P[i], P[i + 1]) : 1; let x = b[0] - a[0], z = b[1] - a[1]; if (i && i < P.length - 1) { x = (P[i][0] - a[0]) / u + (b[0] - P[i][0]) / w; z = (P[i][1] - a[1]) / u + (b[1] - P[i][1]) / w; } const l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }); [this.v0, this.v1] = m.v;
  }
  gdzie(s) { let i = 1; while (i < this.s.length - 1 && this.s[i] < s) i++; const t = (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1); return [i, t]; }
  p(s, v = 0, d = 0) { const [i, t] = this.gdzie(s), a = this.P[i - 1], b = this.P[i], f = (k) => a[k] + (b[k] - a[k]) * t; let nx = this.n[i - 1][0] * (1 - t) + this.n[i][0] * t, nz = this.n[i - 1][1] * (1 - t) + this.n[i][1] * t; const l = Math.hypot(nx, nz) || 1; return [f(0) + nx / l * v, f(2) + d, f(1) + nz / l * v]; }
  y(s) { return this.p(s)[1]; } k(s) { const [i] = this.gdzie(s), a = this.P[i - 1], b = this.P[i]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }
  tu(s) { if (this.caly) return true; const q = this.p(s); return this.RZ.wk(q[0], q[2], 0); }
  // odcinki między s0 a s1 w tym arkuszu
  *od(s0 = 0, s1 = this.L) { const K = [s0, ...this.s.filter((s) => s > s0 + 0.05 && s < s1 - 0.05), s1]; for (let i = 1; i < K.length; i++) if (this.tu((K[i - 1] + K[i]) / 2)) yield [K[i - 1], K[i]]; }
  pas(s0, s1, v0, v1, d, c, m = G, gora = 1) { for (const [a, b] of this.od(s0, s1)) this.S.pol([this.p(a, v0, d), this.p(b, v0, d), this.p(b, v1, d), this.p(a, v1, d)], [0, gora, 0], c, m, [[a - s0, 0], [b - s0, 0], [b - s0, 1], [a - s0, 1]]); }
  bok(s0, s1, v, d0, d1, c, m = G, str = Math.sign(v) || 1) { const w = (d, s) => typeof d === 'function' ? d(s) : d; for (const [a, b] of this.od(s0, s1)) { const n = this.n[this.gdzie((a + b) / 2)[0]]; this.S.pol([this.p(a, v, w(d0, a)), this.p(b, v, w(d0, b)), this.p(b, v, w(d1, b)), this.p(a, v, w(d1, a))], [n[0] * str, 0, n[1] * str], c, m, [[a, 0], [b, 0], [b, 1], [a, 1]]); } }
  // belka podłużna: przekrój v0–v1 × d0–d1
  belka(s0, s1, v0, v1, d0, d1, c, m = G, dol = true) { this.pas(s0, s1, v0, v1, d1, c, m); if (dol) this.pas(s0, s1, v0, v1, d0, jas(c, 0.72), m, -1); this.bok(s0, s1, v0, d0, d1, c, m, -1); this.bok(s0, s1, v1, d0, d1, c, m, 1); }
  // poprzeczka: w poprzek mostu od v0 do v1, szerokość w
  poprz(s, v0, v1, d0, d1, w, c, m = G) { if (!this.tu(s)) return; const a = this.p(s, v0), b = this.p(s, v1); belka(this.S, [a[0], a[2]], [b[0], b[2]], a[1] + d0, b[1] + d0, w / 2, d1 - d0, c, m); }
  skrz(s, v, y0, d1, ha, hb, c, m = G) { if (!this.tu(s)) return; const q = this.p(s, v); this.S.skrz(q[0], q[2], y0, q[1] + d1, ha, hb, this.k(s), c, m); }
  // balustrada: ażur, pochwyt i słupki
  bal(typ, s0, s1, v, h, kol, { kol2 = kol, d = 0.14, slup = 2, gr = 0.045, poch = 0.07, wyp = kol } = {}) {
    const A = this.S.azury ??= []; let u = 0; for (const [a, b] of this.od(s0, s1)) { const p = this.p(a, v, d), q = this.p(b, v, d), l = Math.hypot(q[0] - p[0], q[2] - p[2]); A.push([typ, ...p, ...q, h, u, h, ...kol, ...kol2]); u += l; this.S.g0 = p[1] - d; belka(this.S, [p[0], p[2]], [q[0], q[2]], p[1] + h - 0.03, q[1] + h - 0.03, gr, poch, wyp); }
    this.S.z(1, () => { const n = Math.max(1, Math.round((s1 - s0) / slup)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; if (!this.tu(s)) continue; const q = this.p(zak(s, s0 + 0.04, s1 - 0.04), v, d - 0.05); this.S.skrz(q[0], q[2], q[1], q[1] + h + 0.04, 0.035, 0.035, this.k(s), kol, G, null); } });
  }
  lampy(kol = STAL, h = 8.6) { for (const [x, z, st, , y] of this.m.lampy || []) { if (!st || !this.RZ.wk(x, z, 0)) continue; const s = (() => { let n = 0, d = 1e9; this.P.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; n = i; } }); return this.n[n]; })(), q = [-s[0] * st, -s[1] * st], S = this.S, w = (a, b) => [x + q[0] * a, y + b, z + q[1] * a]; S.g0 = y; S.obrot(x, z, [[0.11, y], [0.065, y + h - 0.9]], 6, kol, G); let p = w(0, h - 0.9); for (const [a, b] of [[0.12, h - 0.35], [0.5, h - 0.05], [1.3, h]]) { const r = w(a, b); pret(S, p, r, 0.05, kol); p = r; } S.skrz(...((r) => [r[0], r[2], r[1] - 0.08, r[1] + 0.05])(w(1.55, h)), 0.36, 0.13, Math.atan2(q[1], q[0]), BIEL, G); } }
}
// pasy ruchu z mapy: jezdnia, chodniki i droga rowerowa w poprzek płyty
function nawierzchnia(o, { chod = PLYTA, rower = CZERW, kr = 0.14 } = {}) {
  const { m, S } = o, a = m.a, c = m.c, L = dl(a, c), n = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L], v = (p) => (p[0] - o.P[0][0]) * n[0] + (p[1] - o.P[0][1]) * n[1], J = m.jezd.filter((j) => ['primary', 'secondary', 'tertiary', 'residential', 'service'].includes(j.k)); let ja = 1e9, jb = -1e9;
  for (const j of J) for (const p of j.g) { ja = Math.min(ja, v(p) - 3.5); jb = Math.max(jb, v(p) + 3.5); } ja = Math.max(ja, o.v0 + 1.5); jb = Math.min(jb, o.v1 - 1.5); o.pas(0, o.L, ja, jb, 0, ASF); o.pas(0, o.L, o.v0, ja - 0.18, kr, chod); o.pas(0, o.L, jb + 0.18, o.v1, kr, chod); for (const [x, y] of [[ja - 0.18, ja], [jb, jb + 0.18]]) { o.pas(0, o.L, x, y, kr + 0.01, BETJ); o.bok(0, o.L, x === jb ? jb : ja, 0, kr + 0.01, BETJ, G, x === jb ? -1 : 1); }
  S.z(1, () => { const sr = (ja + jb) / 2; for (let s = 1; s < o.L - 3; s += 7) o.pas(s, s + 3.6, sr - 0.07, sr + 0.07, 0.02, BIEL); for (const j of m.jezd) if (j.k === 'cycleway') { let w = (v(j.g[0]) + v(j.g[j.g.length - 1])) / 2; w = w < (ja + jb) / 2 ? zak(w, o.v0 + 1.4, ja - 1.3) : zak(w, jb + 1.3, o.v1 - 1.4); o.pas(0, o.L, w - 1.0, w + 1.0, kr + 0.015, rower); for (const q of [-1.08, 1.0]) o.pas(0, o.L, w + q, w + q + 0.08, kr + 0.02, BIEL); } });
  return [ja, jb];
}
// przyczółki i skarpy wzdłuż brzegu
const przyczolki = (o, c, m, gr = 1.0, dol = 10) => { for (const s of [0.5, o.L - 0.5]) { const q = o.p(s, (o.v0 + o.v1) / 2); o.S.skrz(q[0], q[2], dol, q[1] - 0.12, gr, (o.v1 - o.v0) / 2 + 0.25, o.k(s), c, m); } };
const filary = (o, S_, c, { w = 0.6, m = M.SLEPA, cok = true, zap = 1.0 } = {}) => { for (const s of S_) { const q = o.p(s, (o.v0 + o.v1) / 2), h = (o.v1 - o.v0) / 2; o.S.skrz(q[0], q[2], 8, q[1] - 0.9, w, h - zap, o.k(s), c, m); if (cok) o.S.skrz(q[0], q[2], 8, 14.6, w + 0.4, h - zap + 0.5, o.k(s), jas(c, 0.85), M.KAMIEN); } };
const spod = (o, d, c) => o.pas(0, o.L, o.v0, o.v1, -d, c, G, -1);
const dzwigary = (o, n, d0, d1, w, c) => { for (let i = 0; i < n; i++) { const v = o.v0 + 0.9 + (o.v1 - o.v0 - 1.8) * i / (n - 1); o.belka(0.6, o.L - 0.6, v - w / 2, v + w / 2, -d1, -d0, c, G); } };
const rura = (o, v, d, r, c, m = G) => o.S.z(1, () => { for (const [a, b] of o.od(0, o.L)) pret(o.S, o.p(a, v, d), o.p(b, v, d), r, c); });

// stalowy most kratowy na bocznicy portowej: nity, przewiązki, ukośne słupy na końcach
function kratownica(o, { h = 5.0, n = 8, kol = hex('8b9294'), ciemny = false } = {}) {
  const S = o.S, L = o.L, a0 = 0.4, dp = (L - 0.8) / n, w = (o.v1 - o.v0) / 2 - 0.35, vc = (o.v0 + o.v1) / 2, c = kol, c2 = jas(kol, 0.82); S.g0 = 14;
  // pomost: poprzecznice, podłużnice, mostownice
  o.pas(0, L, vc - 1.6, vc + 1.6, 0.05, hex('6b645c'), TOR); spod(o, 0.35, jas(c2, 0.6)); for (const s of [-1, 1]) { o.belka(0, L, vc + s * 0.75 - 0.12, vc + s * 0.75 + 0.12, -0.75, -0.02, c2); o.belka(0, L, vc + s * w - 0.22, vc + s * w + 0.22, -0.55, 0.05, c); o.pas(0, L, vc + s * 1.6, vc + s * (w - 0.2), 0.03, hex('7c7468'), M.DREWNO); }
  for (let i = 0; i <= n; i++) o.poprz(a0 + i * dp, vc - w, vc + w, -0.7, -0.1, 0.3, c2);
  const P = (i, s, d) => o.p(a0 + i * dp, vc + s * w, d); for (const s of [-1, 1]) {
    // pas górny i ukośne słupy końcowe
    o.belka(a0 + dp, a0 + (n - 1) * dp, vc + s * w - 0.22, vc + s * w + 0.22, h - 0.36, h, c); for (const [i, j] of [[0, 1], [n, n - 1]]) { for (const q of [-0.14, 0.14]) { const a = P(i, s, 0), b = P(j, s, h - 0.18), v = o.n[0]; pret(S, [a[0] + v[0] * q, a[1], a[2] + v[1] * q], [b[0] + v[0] * q, b[1], b[2] + v[1] * q], 0.17, c); } }
    // słupki i krzyżulce: dwie gałęzie z przewiązkami
    for (let i = 1; i < n; i++) { const a = P(i, s, 0), b = P(i, s, h - 0.3); pret(S, a, b, i % 2 ? 0.09 : 0.12, c); if (i === n - 1) continue; const [p, q] = i % 2 ? [P(i, s, h - 0.3), P(i + 1, s, 0)] : [P(i, s, 0), P(i + 1, s, h - 0.3)], v = o.n[0], g = (t, k) => [p[0] + (q[0] - p[0]) * t + v[0] * k, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + v[1] * k]; for (const k of [-0.15, 0.15]) pret(S, g(0, k), g(1, k), 0.065, c); S.z(2, () => { for (let t = 0.1; t < 0.95; t += 0.1) pret(S, g(t, -0.15), g(t, 0.15), 0.05, c); }); }
    // blachy węzłowe
    S.z(1, () => { for (let i = 0; i <= n; i++) { const e = i === 0 || i === n; const f = (d0, d1, b0, b1) => S.pol([o.p(a0 + i * dp - b0, vc + s * (w + 0.235), d0), o.p(a0 + i * dp + b0, vc + s * (w + 0.235), d0), o.p(a0 + i * dp + b1, vc + s * (w + 0.235), d1), o.p(a0 + i * dp - b1, vc + s * (w + 0.235), d1)], [o.n[0][0] * s, 0, o.n[0][1] * s], c2, G); f(-0.4, 0.75, e ? 0.9 : 0.65, 0.3); if (!e) f(h - 0.85, h - 0.02, 0.3, 0.6); } });
  }
  // stężenie górne i ramy portalowe
  for (let i = 1; i < n; i++) o.poprz(a0 + i * dp, vc - w, vc + w, h - (i === 1 || i === n - 1 ? 0.75 : 0.36), h - 0.06, 0.24, c); S.z(1, () => { for (let i = 1; i < n - 1; i++) for (const s of [-1, 1]) pret(S, P(i, s, h - 0.15), P(i + 1, -s, h - 0.15), 0.06, c); for (const i of [1, n - 1]) for (const s of [-1, 1]) pret(S, P(i, s, h - 1.7), o.p(a0 + i * dp, vc + s * (w - 1.1), h - 0.7), 0.08, c); });
  // ceglane przyczółki z jasną czapą
  for (const s of [-0.3, L + 0.3]) { const q = o.p(zak(s, 0, L), vc); S.skrz(q[0], q[2], 10, q[1] - 0.75, 1.4, w + 1.2, o.k(1), hex('7c5043'), M.CEGLA0); for (const z of [-1, 1]) { const r = o.p(zak(s, 0, L), vc + z * (w + 1.1)); S.skrz(r[0], r[2], 12, r[1] + 0.35, 1.5, 0.32, o.k(1), hex('7c5043'), M.CEGLA0); S.skrz(r[0], r[2], r[1] + 0.35, r[1] + 0.47, 1.6, 0.4, o.k(1), hex('c9c2b2'), G); } }
  if (!ciemny) for (const s of [-1, 1]) o.bal(0, 0, L, vc + s * (w + 0.75), 1.0, hex('3c5f96'), { d: 0.05, slup: 2.4 });
  if (!ciemny) for (const s of [-1, 1]) o.pas(0, L, vc + s * (w + 0.2), vc + s * (w + 0.85), 0.03, hex('8a857b'), G);
}

// most Portowy: dwa białe łuki stojące na zewnątrz płyty i pochylone do środka, wieszaki, rury i krzyżulce między łukami; estakady dojazdowe na słupach
function portowy(o) {
  const { S, m } = o, [s0, s1] = m.sr, L = s1 - s0, vc = (o.v0 + o.v1) / 2, R = 19, KARM = hex('a9202f'), n = 28, dol = 1.6, T = (s, v) => { const q = o.p(s, v); return o.RZ.ziemia(q[0], q[2]); };
  S.g0 = 16;
  // jezdnia, krawężniki, chodniki, droga rowerowa
  o.pas(0, o.L, -4.0, 4.0, 0, ASF); for (const [a, b] of [[o.v0, -4.2], [4.2, o.v1]]) o.pas(0, o.L, a, b, 0.15, hex('a39d92')); for (const s of [-1, 1]) { o.pas(0, o.L, s < 0 ? -4.2 : 4.0, s < 0 ? -4.0 : 4.2, 0.16, BETJ); o.bok(0, o.L, s * 4.0, 0, 0.16, BETJ, G, -s); }
  S.z(1, () => { o.pas(0, o.L, -6.9, -4.7, 0.165, CZERW); for (const v of [-6.98, -4.7]) o.pas(0, o.L, v, v + 0.08, 0.17, BIEL); for (const v of [-3.62, 3.5]) o.pas(0, o.L, v, v + 0.12, 0.015, BIEL); for (let s = 2; s < o.L - 4; s += 9) o.pas(s, s + 4, -0.06, 0.06, 0.015, BIEL); });
  // przęsło łukowe: stalowe belki, poprzecznice wystające spod płyty
  for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(s0, s1, v, -0.16, 0.2, BETJ, G, z); o.pas(s0, s1, Math.min(v, v - z * 0.3), Math.max(v, v - z * 0.3), 0.2, BETJ); o.belka(s0, s1, v - (z > 0 ? 0.55 : -0.05), v - (z > 0 ? 0.05 : -0.55), -1.15, -0.16, BIELST); } o.pas(s0, s1, o.v0, o.v1, -0.3, hex('9aa0a2'), G, -1); const nw = 30, W = (i) => s0 + (i + 1) / (nw + 1) * L; for (let i = 0; i < nw; i++) { const s = W(i); if (!o.tu(s)) continue; o.poprz(s, o.v0 - 0.75, o.v1 + 0.75, -0.95, -0.32, 0.34, BIELST); }
  // łuki: skrzynka wzdłuż paraboli w płaszczyźnie pochylonej do osi mostu
  const B = (o.v1 - o.v0) / 2 + 0.95, lk = (u) => 4 * u * (1 - u), A = (u, z, dn = 0, dv = 0) => { const h = R * lk(u), sp = 4 * R * (1 - 2 * u) / L, q = 1 / Math.hypot(1, sp); return o.p(s0 + u * L - sp * q * dn, vc + z * (B - 4.6 * (h / R) + dv) , h + q * dn - (lk(u) < 0.0001 ? 0 : 0)); };
  // wysokość łuku liczona od prostej między podporami, żeby pochylenie płyty go nie skrzywiało
  const pkt = (u, z, dn, dv) => { const p = A(u, z, dn, dv), s = s0 + u * L; p[1] += o.y(s0) + (o.y(s1) - o.y(s0)) * u - o.y(zak(s, 0, o.L)); return p; }, u0 = 0.018, U = [...Array(n + 1)].map((_, i) => u0 + (1 - 2 * u0) * i / n); for (const z of [-1, 1]) { if (!o.tu(s0 + L / 2)) break; const K = U.map((u) => { const g = 0.62 + 0.12 * Math.abs(2 * u - 1); return [[-0.5, g], [0.5, g], [0.5, -g], [-0.5, -g]].map(([v, d]) => pkt(u, z, d, v)); }), sr = (Q) => Q.reduce((s, p) => s.map((x, k) => x + p[k] / 4), [0, 0, 0]); for (let i = 0; i < n; i++) { const c = sr([...K[i]]), e = sr([...K[i + 1]]); for (let j = 0; j < 4; j++) { const P = [K[i][j], K[i + 1][j], K[i + 1][(j + 1) % 4], K[i][(j + 1) % 4]], f = sr(P); S.g0 = 16; S.pol(P, [f[0] - (c[0] + e[0]) / 2, f[1] - (c[1] + e[1]) / 2, f[2] - (c[2] + e[2]) / 2], BIELST, BLASK); } }
    // betonowe stopy: ścięte graniastosłupy od gruntu do początku łuku
    for (const [u, k] of [[u0, 1], [1 - u0, -1]]) { const g = K[k > 0 ? 0 : n], w = pkt(u, z), s = s0 + u * L, y0 = Math.min(T(s, vc + z * B), 16.4) - 0.8, b = (a, v, y) => { const q = o.p(s - k * a, vc + z * (B + v)); return [q[0], y, q[2]]; }, D = [b(2.0, -0.95, y0), b(2.0, 0.95, y0), b(-0.6, 0.95, y0), b(-0.6, -0.95, y0)], H = [b(1.5, -0.85, w[1] - 1.1), b(1.5, 0.85, w[1] - 1.1), b(-1.3, 0.75, w[1] - 0.9), b(-1.3, -0.75, w[1] - 0.9)], q2 = [pkt(u + k * 0.012, z, 0.95, -0.62), pkt(u + k * 0.012, z, 0.95, 0.62), pkt(u + k * 0.012, z, -0.95, 0.62), pkt(u + k * 0.012, z, -0.95, -0.62)], lo = (X, Y) => { const c = sr([...X]), e = sr([...Y]); for (let j = 0; j < 4; j++) { const P = [X[j], X[(j + 1) % 4], Y[(j + 1) % 4], Y[j]], f = sr(P); for (const t of [[P[0], P[1], P[2]], [P[0], P[2], P[3]]]) S.pol(t, [f[0] - (c[0] + e[0]) / 2, f[1] - (c[1] + e[1]) / 2, f[2] - (c[2] + e[2]) / 2], BETJ, G); } S.pol(Y, [0, 1, 0], BETJ, G); }; lo(D, H); lo(H, q2); }
    // wieszaki do końców poprzecznic
    for (let i = 0; i < nw; i++) { const s = W(i), u = (s - s0) / L, a = pkt(u, z, -0.6), b = o.p(s, z < 0 ? o.v0 - 0.6 : o.v1 + 0.6, -0.35); if (a[1] - b[1] < 1.6) continue; pret(S, b, a, 0.045, hex('c9cdcd')); } }
  if (o.tu(s0 + L / 2)) { const UR = [0.15, 0.245, 0.34, 0.44, 0.56, 0.66, 0.755, 0.85]; for (const u of UR) { const a = pkt(u, -1), b = pkt(u, 1); for (let i = 0; i < 8; i++) { const f = (t) => [Math.cos(t) * 0.24, Math.sin(t) * 0.24], t0 = i / 8 * 6.2832, t1 = (i + 1) / 8 * 6.2832, d = [Math.cos(o.k(s0 + 2)), Math.sin(o.k(s0 + 2))], q = (p, t) => { const [x, y] = f(t); return [p[0] + d[0] * x, p[1] + y, p[2] + d[1] * x]; }, tm = (t0 + t1) / 2; S.pol([q(a, t0), q(b, t0), q(b, t1), q(a, t1)], [d[0] * Math.cos(tm), Math.sin(tm), d[1] * Math.cos(tm)], BIELST, BLASK); }
      S.z(1, () => { for (const t of [0.22, 0.5, 0.78]) { const p = a.map((x, k) => x + (b[k] - x) * t); S.obrot(p[0], p[2], [[0.09, p[1] - 0.42], [0.13, p[1] - 0.24]], 6, BIEL, M.WITRYNA); } }); }
    S.z(1, () => { for (let i = 0; i < UR.length - 1; i++) if (i !== 3) for (const z of [-1, 1]) pret(S, pkt(UR[i], z), pkt(UR[i + 1], -z), 0.035, hex('c9cdcd')); }); }
  // estakady: płyta z jasną krawędzią, skrzynka pod spodem, słupy; tam, gdzie do gruntu jest blisko, pełne ściany
  for (const [a, b] of [[0, s0], [s1, o.L]]) {
    for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(a, b, v, -0.55, 0.2, BETJ, G, z); o.pas(a, b, Math.min(v, v - z * 0.3), Math.max(v, v - z * 0.3), 0.2, BETJ); o.bok(a, b, v - z * 0.3, 0.14, 0.2, BETJ, G, -z); }
    o.pas(a, b, o.v0, o.v1, -0.55, jas(BETC, 0.75), G, -1); for (const [v, z] of [[-6.4, -1], [4.5, 1]]) o.bok(a, b, v, -1.1, -0.5, jas(BETC, 0.95), G, z); o.pas(a, b, -6.4, 4.5, -1.1, jas(BETC, 0.7), G, -1);
    for (const [p, q] of o.od(a, b)) { const s = (p + q) / 2, pr = o.y(s) - T(s, vc); if (pr < dol + 0.6) for (const [v, z] of [[o.v0 + 0.2, -1], [o.v1 - 0.2, 1]]) { S.g0 = 16; o.bok(p, q, v, (s_) => Math.min(-0.5, T(s_, v) - o.y(s_) - 0.4), -0.5, BET, G, z); } }
    // ściana tam, gdzie zaczyna się przejazd pod estakadą
    const N = Math.max(1, Math.round((b - a) / 15)); let byl = null; for (let s = a + 0.5; s < b; s += 0.5) { const w = o.y(s) - T(s, vc) < dol + 0.6; if (byl !== null && w !== byl && o.tu(s)) o.poprz(s, o.v0 + 0.2, o.v1 - 0.2, T(s, vc) - o.y(s) - 0.4, -0.5, 0.4, BET); byl = w; }
    for (let i = 0; i <= N; i++) { const s = a + (b - a) * i / N, pr = o.y(s) - T(s, vc); if (pr < dol + 1.0 || !o.tu(s) || (a === 0 && i === N) || (a > 0 && i === 0)) continue; for (const v of [-4.6, 2.7]) { const q = o.p(s, v); S.g0 = T(s, v); S.obrot(q[0], q[2], [[0.55, T(s, v) - 0.4], [0.55, q[1] - 1.5]], 12, BET, G); } o.poprz(s, -6.2, 4.3, -1.55, -1.05, 1.2, BET); } }
  // podpory przęsła łukowego
  for (const s of [s0, s1]) o.poprz(s, o.v0 + 0.6, o.v1 - 0.6, -4.6, -1.15, 1.6, BET);
  // karminowe balustrady, dylatacje, przeszklony ekran na zachodniej estakadzie
  for (const v of [o.v0 + 0.16, o.v1 - 0.16]) o.bal(5, 0, o.L, v, 1.2, KARM, { d: 0.2, gr: 0.055, poch: 0.1, slup: 2 });
  S.z(1, () => { for (const s of [s0, s1]) o.pas(s - 0.15, s + 0.15, o.v0, o.v1, 0.18, GRAFIT); });
  { const v = o.v1 - 0.42, a = Math.max(4, s0 - 34), b = s0 - 5; for (const [p, q] of o.od(a, b)) { S.g0 = o.y(p); S.azury.push([7, ...o.p(p, v, 0.6), ...o.p(q, v, 0.6), 2.1, p, 2.1, ...hex('dfe9ea'), ...hex('dfe9ea')]); } o.belka(a, b, v - 0.05, v + 0.05, 2.66, 2.78, BIELST); for (let s = a; s <= b + 0.1; s += 2.9) o.skrz(s, v, o.y(s), 2.75, 0.06, 0.08, BIELST); }
  o.lampy(hex('9aa1a4'), 9);
}

// kładka nad torami przy dworcu: płyta na białych belkach, niebieskie balustrady, siatka nad siecią trakcyjną, windy
const NIEB = hex('2f62a8'), NIEBS = hex('8296a6'), SREB = hex('c8ccce');
function kladka(o) {
  const S = o.S, L = o.L, zie = (s, v = 0) => { const q = o.p(s, v); return o.RZ.ziemia(q[0], q[2]); }; S.g0 = 25.2;
  o.pas(0, L, -2, 2, 0, hex('6d6a65'), G); o.pas(0, L, -2, 2, -0.35, jas(BETC, 0.7), G, -1); for (const z of [-1, 1]) { o.belka(0, L, z * 1.96 - 0.1, z * 1.96 + 0.1, -0.85, 0.12, hex('dfe2e1')); o.belka(0, L, z * 0.9 - 0.12, z * 0.9 + 0.12, -0.8, -0.34, hex('b9bdbd')); } S.z(1, () => { for (let s = 3; s < L; s += 6) o.pas(s, s + 0.06, -1.86, 1.86, 0.012, hex('6d6b66')); });
  // słupy: pary białych rur z oczepem (drugi stoi za krawężnikiem ul. Zdrojowej)
  for (const s of [2.2, 18.2, 28.5, 47.2, 58, L - 3.2]) { S.g0 = zie(s); for (const v of [-1.3, 1.3]) { const q = o.p(s, v); S.obrot(q[0], q[2], [[0.5, zie(s, v) - 0.4], [0.5, zie(s, v) + 0.35], [0.24, zie(s, v) + 0.36], [0.24, q[1] - 1.05]], 9, hex('dfe2e1'), G); } o.poprz(s, -1.9, 1.9, -1.15, -0.82, 0.5, hex('dfe2e1')); }
  // balustrady: przerwy przy schodach i windach; wyższa siatka nad torami
  const PRZ = { [-1]: [], [1]: [] }; for (const [x, z, w] of [...(o.m.windy || []).map((w) => [w[0], w[1], 1.0]), ...o.RZ.plan.mosty.filter((q) => q.typ === 'schody').map((q) => [q.os[1][0], q.os[1][1], q.v[1] + 0.05])]) { let b = null; for (let s = 0; s <= L; s += 0.2) for (const v of [-1.85, 1.85]) { const q = o.p(s, v), d = Math.hypot(q[0] - x, q[2] - z); if (!b || d < b.d) b = { d, s, v }; } if (b.s < 0.4 || b.s > L - 0.4 && w === 1.0) continue; PRZ[Math.sign(b.v)].push([b.s - w, b.s + w]); }
  for (const z of [-1, 1]) { const K = PRZ[z].sort((a, b) => a[0] - b[0]); let a = 0; for (const [p, q] of [...K, [L, L]]) { const b = Math.min(L, p); if (b - a > 0.5) { o.bal(0, a, b, z * 1.86, 1.15, NIEB, { d: 0.06, slup: 1.9, wyp: SREB }); const c0 = Math.max(a, 9), c1 = Math.min(b, L - 11); if (c1 - c0 > 3) { (S.azury ??= []); for (const [e, f] of o.od(c0, c1)) S.azury.push([2, ...o.p(e, z * 1.93, 1.22), ...o.p(f, z * 1.93, 1.22), 1.25, e, 1.25, ...hex('9aa4aa'), ...hex('6f8294')]); S.z(1, () => { o.belka(c0, c1, z * 1.93 - 0.025, z * 1.93 + 0.025, 2.46, 2.51, NIEBS); for (let s = c0; s <= c1 + 0.01; s += (c1 - c0) / Math.round((c1 - c0) / 2.5)) { const r = o.p(s, z * 1.93); S.skrz(r[0], r[2], r[1], r[1] + 2.5, 0.03, 0.03, o.k(s), NIEBS, G, null); } }); } } a = Math.max(a, q); } }
  // balustrady czołowe
  { const s = L - 0.02, a = o.p(s, -1.9), b = o.p(s, 1.9), w = o.m.windy.some((q) => q[2] === 'na'); if (!w) S.azury.push([0, ...a, ...b, 1.15, 0, 1.15, ...NIEB, ...NIEB]); }
  // latarnie z białą kulą
  S.z(1, () => { for (let s = 6; s < L - 3; s += 12.5) kula(S, ...((q) => [q[0], q[2], q[1]])(o.p(s, (Math.round(s / 12.5) % 2 ? 1 : -1) * 1.72)), 3.0); });
  for (const [x, z, jak] of o.m.windy) winda(o, x, z, jak);
}
const kula = (S, x, z, y, h) => { S.g0 = y; S.obrot(x, z, [[0.07, y], [0.05, y + h]], 6, NIEB, G); S.obrot(x, z, [[0.07, y + h], [0.18, y + h + 0.07], [0.24, y + h + 0.22], [0.19, y + h + 0.38], [0, y + h + 0.47]], 9, hex('f3efdf'), BLASK); };
function winda(o, x, z, jak) {
  const S = o.S, g = o.RZ.ziemia(x, z), y = 25.2; let s = 0, b = 1e9; for (let t = 0; t <= o.L; t += 0.2) { const q = o.p(t), d = Math.hypot(q[0] - x, q[2] - z); if (d < b) { b = d; s = t; } } const q = o.p(s), k = Math.atan2(z - q[2], x - q[0]), C = Math.cos(k), Q = Math.sin(k), P = (a, v) => [x + C * a - Q * v, z + Q * a + C * v]; S.g0 = g;
  // betonowy trzon, wyżej szklana skrzynia w białej ramie z daszkiem
  S.skrz(x, z, g - 0.4, y - 0.1, 1.05, 1.1, k, hex('b9b6ab'), M.SLEPA); S.skrz(x, z, y - 0.1, y + 0.08, 1.15, 1.2, k, hex('b9b6ad'), G); S.skrz(x, z, y + 0.08, y + 2.7, 0.95, 1.0, k, SZKLO, M.SZYBA); for (const a of [-1, 1]) for (const v of [-1.04, 0, 1.04]) S.skrz(...P(a * 1.0, v), y + 0.08, y + 2.75, 0.05, 0.05, k, BIELST); for (const d of [0.08, 1.35, 2.62]) for (const v of [-1.04, 1.04]) S.skrz(...P(0, v), y + d, y + d + 0.1, 1.0, 0.045, k, BIELST); for (const d of [0.08, 1.35, 2.62]) S.skrz(...P(1.0, 0), y + d, y + d + 0.1, 0.045, 1.04, k, BIELST); S.skrz(x, z, y + 2.75, y + 2.95, 1.3, 1.35, k, hex('dfe2e1'), G);
  S.z(1, () => { const p = P(-1.01, 0); S.skrz(...p, y + 0.02, y + 2.15, 0.03, 0.5, k, hex('9aa4aa'), M.BLACHA); const r = P(1.07, 0); S.skrz(...r, g, g + 2.15, 0.03, 0.5, k, hex('9aa4aa'), M.BLACHA); S.skrz(...P(1.12, 0.75), g + 0.9, g + 1.2, 0.02, 0.09, k, GRAFIT, G); });
  // pomost między windą a płytą
  const d0 = 1.0, d1 = b - 1.8; if (d1 > d0 + 0.1) S.skrz(...P(-(d0 + d1) / 2, 0), y - 0.3, y - 0.005, (d1 - d0) / 2 + 0.15, 1.0, k, hex('6d6a65'), G);
}
// bieg schodów: betonowe policzki, stopnie (co drugi bieg z czerwonawą blachą), po prawej rampa dla wózków, stalowe osłony i srebrne pochwyty
function schody(o) {
  const S = o.S, P = o.P, w = o.v1, szer = w > 2; const STOP = hex('827e77'), CZOLO = hex('87837b'), BLA = hex('80493f'); for (let i = 1; i < P.length; i++) { const a = o.s[i - 1], b = o.s[i], ya = P[i - 1][2], yb = P[i][2]; S.g0 = Math.min(ya, yb) - 1.5; if (Math.abs(ya - yb) < 0.02) { o.pas(a, b, -w, w, 0, STOP); o.pas(a, b, -w, w, -0.45, jas(BETC, 0.65), G, -1); for (const z of [-1, 1]) o.bok(a, b, z * w, -0.5, 0.05, BET, G, z); continue; }
    const n = o.m.n[Math.floor(i / 2) - 1] || Math.round((ya - yb) / 0.14), r = szer ? w - 1.25 : w; for (const z of [-1, 1]) o.bok(a, b, z * w, -0.6, 0.12, BET, G, z); o.pas(a, b, -w, w, -0.55, jas(BETC, 0.65), G, -1); const blacha = Math.floor(i / 2) % 2 === 0; for (let j = 0; j < n; j++) { const p = a + (b - a) * j / n, q = a + (b - a) * (j + 1) / n, y = ya + (yb - ya) * (j + 1) / n, f = (s, v, yy) => { const e = o.p(s, v); return [e[0], yy, e[2]]; }, h = (ya - yb) / n; S.pol([f(p, -w, y), f(q, -w, y), f(q, r, y), f(p, r, y)], [0, 1, 0], blacha && j % 3 !== 1 ? BLA : STOP, G); S.pol([f(p, -w, y), f(p, r, y), f(p, r, y + h), f(p, -w, y + h)], [Math.cos(o.k(p)), 0, Math.sin(o.k(p))], CZOLO, G); }
    if (szer) { o.pas(a, b, r, w, 0.02, hex('8b877f')); o.bok(a, b, r, -0.2, 0.02, BET, G, -1); } }
  for (const z of [-1, 1]) { o.bal(6, 0, o.L, z * (w - 0.07), 1.0, NIEBS, { d: 0.12, slup: 1.8, wyp: SREB, poch: 0.055, gr: 0.03 }); } if (szer) o.bal(4, o.s[1], o.L, w - 1.32, 0.95, SREB, { d: 0.02, slup: 2.4, poch: 0.05, gr: 0.028 });
  // słupy pod wyższymi spocznikami
  for (let i = 1; i < P.length; i++) { if (Math.abs(P[i - 1][2] - P[i][2]) > 0.02) continue; const s = (o.s[i - 1] + o.s[i]) / 2, y = P[i][2], g = o.RZ.ziemia(o.p(s)[0], o.p(s)[2]); if (y - g < 1.6 || s < 0.8) continue; S.g0 = g; for (const v of [-w + 0.5, w - 0.5]) { const q = o.p(s, v); S.obrot(q[0], q[2], [[0.24, g - 0.3], [0.24, y - 0.45]], 8, BET, G); } }
  // ściana pod najniższym biegiem
  { const i = P.length - 2; if (i > 0) for (const z of [-1, 1]) o.bok(o.s[Math.max(1, i - 1)], o.s[i], z * (w - 0.1), (s) => { const q = o.p(s); return Math.min(-0.4, o.RZ.ziemia(q[0], q[2]) - q[1] - 0.2); }, -0.4, BET, G, z); }
  S.z(1, () => { for (let i = 1; i < P.length; i++) if (Math.abs(P[i - 1][2] - P[i][2]) < 0.02 && i > 1) for (const z of szer ? [-1, 1] : [1]) { const q = o.p((o.s[i - 1] + o.s[i]) / 2, z * (w - 0.18)); kula(S, q[0], q[2], P[i][2], 3.1); } });
}

const RODZ = {
  // ul. Łopuskiego nad Kanałem Drzewnym: czarna kuta balustrada, czerwony pas dla rowerów
  lopDrzewny(o) { nawierzchnia(o, { chod: hex('8f8d88') }); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, -1.0, 0.24, BETJ, G, z); o.pas(0, o.L, Math.min(v, v - z * 0.35), Math.max(v, v - z * 0.35), 0.24, BETJ); kuta(o, 0, o.L, v - z * 0.18, z); } spod(o, 0.8, jas(BETC, 0.7)); dzwigary(o, 5, 0.7, 1.35, 0.5, BETC); przyczolki(o, hex('9a948a'), M.KAMIEN); o.lampy(GRAFIT, 7.5); },
  // ul. Łopuskiego nad Parsętą: kuta balustrada z około 1900 r. z kotwicą i kłódkami, jasny krawężnik
  lopParseta(o) { nawierzchnia(o, { chod: hex('8a8986') }); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, -0.95, 0.24, BET, G, z); o.pas(0, o.L, Math.min(v, v - z * 0.35), Math.max(v, v - z * 0.35), 0.24, BET); kuta(o, 0, o.L, v - z * 0.18, z, true); } spod(o, 0.7, jas(BETC, 0.7)); dzwigary(o, 5, 0.6, 1.3, 0.5, BETC); filary(o, [o.L / 3, o.L * 2 / 3], hex('8d877b'), { m: M.KAMIEN, w: 0.8 }); przyczolki(o, hex('8d877b'), M.KAMIEN); o.lampy(GRAFIT, 7.5); },
  rowParseta(o) { const c = hex('4c5a5f'); o.pas(0, o.L, o.v0, o.v1, 0.04, hex('8c4f45')); S1(o, 0.5, c); filary(o, [o.L / 3, o.L * 2 / 3], hex('8d877b'), { w: 0.35, zap: 0.4, cok: false }); przyczolki(o, BET, M.KAMIEN, 0.8); for (const v of [o.v0 + 0.1, o.v1 - 0.1]) o.bal(0, 0, o.L, v, 1.2, c, { d: 0.05 }); },
  // ul. Młyńska: wyślizgany beton z 1948 r., wysklepiony ku podporom, rury na boku, betonowe słupki na końcach balustrady
  mlynska(o) { const c = hex('9b9689'); nawierzchnia(o, { chod: hex('99938a') }); const luk = (s) => -0.75 - 0.75 * Math.pow(Math.abs(2 * s / o.L - 1), 2.2); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, luk, 0.22, c, M.SLEPA, z); o.pas(0, o.L, Math.min(v, v - z * 0.4), Math.max(v, v - z * 0.4), 0.22, c); o.bal(0, 0.5, o.L - 0.5, v - z * 0.2, 1.05, hex('c3c6c4'), { d: 0.2, slup: 2.2 }); for (const s of [0.25, o.L - 0.25]) o.skrz(s, v - z * 0.2, o.y(s) - 0.2, 1.45, 0.24, 0.2, c, G); rura(o, v + z * 0.28, -0.35, 0.14, hex('7d4a33')); rura(o, v + z * 0.24, -0.72, 0.08, hex('6f5a4c')); } for (const [a, b] of o.od()) o.S.pol([o.p(a, o.v0, luk(a)), o.p(b, o.v0, luk(b)), o.p(b, o.v1, luk(b)), o.p(a, o.v1, luk(a))], [0, -1, 0], jas(BETC, 0.65), G); przyczolki(o, hex('8a7466'), M.CEGLA0); },
  kamienna(o) { nawierzchnia(o); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, -1.0, 0.24, BET, G, z); o.pas(0, o.L, Math.min(v, v - z * 0.35), Math.max(v, v - z * 0.35), 0.24, BET); o.bal(0, 0, o.L, v - z * 0.18, 1.1, hex('55606a'), { d: 0.24 }); } spod(o, 0.8, jas(BETC, 0.7)); dzwigary(o, 6, 0.7, 1.3, 0.5, BETC); przyczolki(o, hex('9a948a'), M.KAMIEN); filary(o, [o.L / 2], BETC, { zap: 2 }); },
  // ul. Solna nad Parsętą: niski betonowy most na dwóch szerokich filarach, balustrada w biało-niebieskie pola
  solnaParseta(o) { const c = hex('7d7a72'); nawierzchnia(o); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, -0.45, 0.22, c, M.SLEPA, z); o.pas(0, o.L, Math.min(v, v - z * 0.35), Math.max(v, v - z * 0.35), 0.22, c); o.belka(0.5, o.L - 0.5, v - (z > 0 ? 1.0 : -0.5), v - (z > 0 ? 0.5 : -1.0), -1.35, -0.45, jas(c, 0.85), M.SLEPA); o.bal(3, 0, o.L, v - z * 0.18, 1.1, hex('ecebe4'), { kol2: hex('3d72ab'), d: 0.22, wyp: hex('d9dad4') }); rura(o, v - z * 0.2, -0.75, 0.2, hex('5c5a54')); } spod(o, 0.45, jas(c, 0.6)); dzwigary(o, 6, 0.4, 1.3, 0.5, jas(c, 0.85)); filary(o, [o.L * 0.3, o.L * 0.7], c, { w: 0.9, m: M.SLEPA, zap: 1.4 }); przyczolki(o, c, M.SLEPA, 1.3); o.lampy(STAL, 9.5); },
  // ul. Solna nad Kanałem Drzewnym: jedno przęsło, białe dźwigary, niebieska belka i żółte balustrady, stożki z kostki, schody nad wodę
  solnaDrzewny(o) { const N = hex('1f58b4'), Z = hex('e8c21c'), S = o.S; nawierzchnia(o); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(-0, o.L, v, -0.62, 0.22, N, G, z); o.pas(0, o.L, Math.min(v, v - z * 0.3), Math.max(v, v - z * 0.3), 0.22, N); o.bal(0, 0, o.L, v - z * 0.15, 1.15, Z, { d: 0.22 }); o.belka(1.6, o.L - 1.6, v - (z > 0 ? 0.95 : -0.6), v - (z > 0 ? 0.6 : -0.95), -1.5, -0.62, BIELST); rura(o, v - z * 0.42, -0.95, 0.12, GRAFIT);
      for (const [s, k] of [[0, -1], [o.L, 1]]) { o.skrz(s - k * 1.3, v - z * 1.2, 11, -1.4, 0.7, 1.2, BIELST, M.SLEPA); // stożek nasypu z szarej kostki
        const q = o.p(s, v), Y = q[1] + 0.1, kk = o.k(s), r = 3.6; for (let i = 0; i < 5; i++) { const w = (t) => { const a = t / 5 * 1.5708, x = Math.cos(a) * -k * 0.2 + Math.sin(a) * 0, e = o.p(zak(s, 0, o.L), v); return [e, a]; }, f = (t, R_, y) => { const a = t / 5 * 1.5708, dx = -k * Math.cos(a) * R_, dv = z * Math.sin(a) * R_, C = Math.cos(kk), Q = Math.sin(kk); return [q[0] + C * dx - Q * dv, y, q[2] + Q * dx + C * dv]; }; S.g0 = 14; S.pol([f(i, 0.15, Y), f(i + 1, 0.15, Y), f(i + 1, r, 13.9), f(i, r, 13.9)], [Math.cos(kk) * -k + -Math.sin(kk) * z, 1.2, Math.sin(kk) * -k + Math.cos(kk) * z], hex('8f9290'), M.SLEPA); } }
      // żółte rurowe bariery na dojściach
      for (const [s, k] of [[0, -1], [o.L, 1]]) { const f = (a, y) => { const e = o.p(s, v - z * 0.15), kk = o.k(s); return [e[0] + Math.cos(kk) * k * a, e[1] + y, e[2] + Math.sin(kk) * k * a]; }; for (let i = 0; i < 3; i++) { const a = 0.35 + i * 2.6; for (const [p, q] of [[[a, -0.2], [a, 0.95]], [[a, 0.95], [a + 0.2, 1.12]], [[a + 0.2, 1.12], [a + 2.1, 1.12]], [[a + 2.1, 1.12], [a + 2.3, 0.95]], [[a + 2.3, 0.95], [a + 2.3, -0.2]], [[a, 0.55], [a + 2.3, 0.55]]]) S.z(i ? 1 : 0, () => pret(S, f(...p), f(...q), 0.045, Z)); } } }
    spod(o, 0.62, hex('8f9290')); dzwigary(o, 7, 0.6, 1.45, 0.35, BIELST); przyczolki(o, BIELST, M.SLEPA, 0.9); o.lampy(STAL, 10); },
  kolejParseta: (o) => kratownica(o), kolejDrzewny: (o) => kratownica(o, { n: 5, h: 4.7, kol: hex('5b5f5f'), ciemny: true }),
  kladka1(o) { const c = hex('55606a'); o.pas(0, o.L, o.v0, o.v1, 0, hex('a08a6e'), M.DREWNO); S1(o, 0.45, c); if (o.L > 18) filary(o, [o.L / 3, o.L * 2 / 3], BETC, { w: 0.25, zap: 0.5, cok: false }); przyczolki(o, BET, M.KAMIEN, 0.6); for (const v of [o.v0 + 0.1, o.v1 - 0.1]) o.bal(0, 0, o.L, v, 1.1, c, { d: 0.02 }); },
  portowy, kladka, schody,
};
// lekka płyta na dwóch stalowych belkach
const S1 = (o, h, c) => { o.pas(0, o.L, o.v0, o.v1, -0.14, jas(c, 0.6), G, -1); for (const z of [-1, 1]) { const v = z < 0 ? o.v0 : o.v1; o.belka(0, o.L, Math.min(v, v - z * 0.18), Math.max(v, v - z * 0.18), -h, 0.06, c); } };
// kuta krata w ramie: mocniejsze słupki, pośrodku pole z kotwicą i kłódkami zakochanych
function kuta(o, s0, s1, v, z, kotwica = false) {
  const S = o.S, C = hex('1d1f21'); o.bal(1, s0, s1, v, 1.1, C, { d: 0.24, slup: 2.1, gr: 0.035, poch: 0.06 }); for (const s of [s0 + 0.15, s1 - 0.15]) o.skrz(s, v, o.y(s) + 0.1, 1.5, 0.09, 0.09, C, G); if (!kotwica) return;
  S.z(2, () => { const s = o.L / 2, f = (a, d) => o.p(s + a, v, 0.24 + d), g = (p, q, r = 0.03) => pret(S, f(...p), f(...q), r, C); g([0, 0.15], [0, 0.85]); g([-0.16, 0.72], [0.16, 0.72]); let p = [-0.3, 0.42]; for (let i = 1; i <= 8; i++) { const t = Math.PI * (1 + i / 8), q = [Math.cos(t) * 0.3, 0.42 + Math.sin(t) * 0.3]; g(p, q); p = q; } g([-0.3, 0.42], [-0.2, 0.36]); g([0.3, 0.42], [0.2, 0.36]); let r = 7; const los = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) { const q = f((los() - 0.5) * 0.9, 0.15 + los() * 0.75); S.skrz(q[0], q[2], q[1] - 0.035, q[1] + 0.035, 0.03, 0.045, o.k(s), hex(['b08a3a', 'c0392b', '9aa1a4', '7a5a2a', '3a5a9a', 'c96a8a'][i % 6]), G); } });
}
function zwykly(o) { nawierzchnia(o); for (const [v, z] of [[o.v0, -1], [o.v1, 1]]) { o.bok(0, o.L, v, -1.0, 0.24, BET, G, z); o.pas(0, o.L, Math.min(v, v - z * 0.35), Math.max(v, v - z * 0.35), 0.24, BET); o.bal(0, 0, o.L, v - z * 0.18, 1.1, hex('55606a'), { d: 0.24 }); } spod(o, 1.0, jas(BETC, 0.7)); przyczolki(o, BET, M.KAMIEN); }

export function mosty(RZ) {
  const { S, plan, wk } = RZ; for (const m of plan.mosty) { const c = [m.ob.reduce((s, p) => s + p[0], 0) / m.ob.length, m.ob.reduce((s, p) => s + p[1], 0) / m.ob.length], o = new Os(RZ, m); if (o.caly && !wk(...c, 0)) continue; S.det = 0; S.g0 = 14; S.seed = 40; (RODZ[m.typ] || zwykly)(o); S.det = 0; RZ.licz('most ' + (m.typ || 'zwykły')); }
  // strugi pod ulicami: niski murek z betonową czapą i balustradą po obu stronach jezdni
  for (const [p0, p1, p2, p3] of plan.przepusty || []) for (const [a, c, z] of [[p0, p1, 1], [p3, p2, -1]]) { const x = (a[0] + c[0]) / 2, zz = (a[1] + c[1]) / 2; if (!wk(x, zz, 1)) continue; const g0 = RZ.ziemia(...a), g1 = RZ.ziemia(...c), l = dl(a, c), k = Math.atan2(c[1] - a[1], c[0] - a[0]); S.det = 0; S.g0 = Math.min(g0, g1); belka(S, a, c, g0 - 0.9, g1 - 0.9, 0.2, 1.08, BET, G); (S.azury ??= []).push([3, a[0], g0 + 0.18, a[1], c[0], g1 + 0.18, c[1], 1.05, 0, 1.05, ...hex('e6e6e0'), ...hex('3f74ad')]); belka(S, a, c, g0 + 1.2, g1 + 1.2, 0.04, 0.06, hex('d9dad4')); S.z(1, () => { for (let i = 0; i <= Math.round(l / 2); i++) { const t = i / Math.round(l / 2); S.skrz(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, g0 + (g1 - g0) * t, g0 + (g1 - g0) * t + 1.22, 0.035, 0.035, k, hex('d9dad4'), G, null); } }); RZ.licz('przepust'); }
}
