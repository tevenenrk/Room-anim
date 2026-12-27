import { V, clamp } from '../matma.js';

// Plan pokoju dla chodzących: mapa przeszkód z prawdziwych brył mebli i drogi, które je omijają.
// Wszystko liczy się z danych modelu, więc działa też w innym, zeskanowanym pokoju.
const KR = 0.06;
export class Droga {      // gładka łamana z punktem w dowolnej odległości od początku
  constructor(P) { this.p = []; this.s = [0]; const n = P.length; for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], m = Math.max(2, Math.ceil(b.distanceTo(c) / 0.05)); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, f = (x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t2 + (-a[x] + 3 * b[x] - 3 * c[x] + d[x]) * t3); this.p.push(V(f('x'), f('y'), f('z'))); } } this.p.push(P[n - 1].clone()); for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + this.p[i].distanceTo(this.p[i - 1])); this.dl = this.s[this.s.length - 1]; }
  // punkt w odległości s; poza końcami przedłuża drogę prosto
  w(s, out = V()) { const { p, s: S } = this, n = p.length; if (s <= 0) return out.copy(p[0]).addScaledVector(this._k0 ||= p[Math.min(3, n - 1)].clone().sub(p[0]).normalize(), s); if (s >= this.dl) return out.copy(p[n - 1]).addScaledVector(this._k1 ||= p[n - 1].clone().sub(p[Math.max(0, n - 4)]).normalize(), s - this.dl); let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } return out.lerpVectors(p[a], p[b], (s - S[a]) / (S[b] - S[a] || 1)); }
  yaw(s, d = 0.12) { const a = this.w(s - d, this._a ||= V()), b = this.w(s + d, this._b ||= V()); return Math.atan2(b.x - a.x, b.z - a.z); }
  blisko(p) { let m = 9e9, k = 0; this.p.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < m) { m = d; k = i; } }); return this.s[k]; }
}
export class Plan {
  constructor(pokoj) {
    this.pk = pokoj; const { x0, x1, z0, z1 } = pokoj; this.nx = Math.ceil((x1 - x0) / KR); this.nz = Math.ceil((z1 - z0) / KR); this.B = [];
    for (const k of pokoj.ciala) { if (k.rodzaj !== 'mebel' && k.rodzaj !== 'kawalek') continue; if (/Dywan|Lampa/.test(k.nazwa)) continue; for (const [x, y, z, a, b, c] of k.klocki) this.B.push([k.nazwa, k.p0.x + x - a, k.p0.x + x + a, k.p0.y + y - b, k.p0.y + y + b, k.p0.z + z - c, k.p0.z + z + c]); }
  }
  // odległość każdej kratki od najbliższej przeszkody między wysokościami y0 i y1
  mapa(y0, y1, bez = /^$/) {
    const { nx, nz } = this, { x0, z0 } = this.pk, m = new Uint8Array(nx * nz); for (const [n, a, b, c, d, e, f] of this.B) { if (bez.test(n) || d < y0 || c > y1) continue; for (let i = Math.max(0, Math.floor((a - x0) / KR)); i <= Math.min(nx - 1, Math.floor((b - x0) / KR)); i++) for (let j = Math.max(0, Math.floor((e - z0) / KR)); j <= Math.min(nz - 1, Math.floor((f - z0) / KR)); j++) m[j * nx + i] = 1; }
    return this.odleglosci(m);
  }
  odleglosci(m) {      // m: 1 = zajęta kratka
    const { nx, nz } = this, D = new Float32Array(nx * nz).fill(9); for (let k = 0; k < D.length; k++) if (m[k]) D[k] = 0; const p = (k, q, w) => { if (D[q] + w < D[k]) D[k] = D[q] + w; }, r = KR, s = KR * 1.414;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i) p(k, k - 1, r); if (j) { p(k, k - nx, r); if (i) p(k, k - nx - 1, s); if (i < nx - 1) p(k, k - nx + 1, s); } }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (i < nx - 1) p(k, k + 1, r); if (j < nz - 1) { p(k, k + nx, r); if (i < nx - 1) p(k, k + nx + 1, s); if (i) p(k, k + nx - 1, s); } } return D;
  }
  k(x, z) { return clamp(Math.floor((z - this.pk.z0) / KR), 0, this.nz - 1) * this.nx + clamp(Math.floor((x - this.pk.x0) / KR), 0, this.nx - 1); }
  p(k) { return V(this.pk.x0 + ((k % this.nx) + 0.5) * KR, 0, this.pk.z0 + (Math.floor(k / this.nx) + 0.5) * KR); }
  // wszystkie drogi z jednego miejsca naraz (Dijkstra); przy przeszkodach drożej, więc droga trzyma się środka przejścia
  zalej(D, r, start) {
    const { nx, nz } = this, K = new Float32Array(nx * nz).fill(1e9), sk = new Int32Array(nx * nz).fill(-1), kub = [], C = 40; const wl = (k, c) => { (kub[Math.floor(c * C)] ||= []).push(k); }; const s = this.k(start.x, start.z); K[s] = 0; wl(s, 0);
    for (let b = 0; b < kub.length; b++) for (let q = 0; kub[b] && q < kub[b].length; q++) { const k = kub[b][q]; if (Math.floor(K[k] * C) !== b) continue; const i = k % nx, j = (k / nx) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= nx || c >= nz) continue; const n = c * nx + a, o = D[n]; if (o < r) continue; const w = K[k] + KR * (di && dj ? 1.414 : 1) * (1 + 1.5 * Math.max(0, 1 - (o - r) / 0.25)); if (w < K[n] - 1e-4) { K[n] = w; sk[n] = k; wl(n, w); } } }
    return { K, sk, trasa: (p) => { let k = this.k(p.x, p.z); if (K[k] > 1e8) return null; const L = []; while (k >= 0) { L.push(this.p(k)); k = sk[k]; } return L; } };
  }
  prosto(D, r, P) {      // wygładzenie: co się da, idzie prosto
    const wolne = (a, b) => { const n = Math.ceil(a.distanceTo(b) / (KR * 0.5)); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (D[this.k(x, z)] < r) return false; } return true; }; const W = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 60); while (j > i + 1 && !wolne(P[i], P[j])) j--; if (P[i].distanceTo(P[j]) > 0.5) W.push(P[i].clone().lerp(P[j], 0.5)); W.push(P[j]); i = j; } return W;
  }
  // miejsce, w którym przybysze stają przed widzem
  przedWidzem(D, r, widz, kier, od) { let m = -9, w = null; for (let k = 0; k < D.length; k++) { if (D[k] < r) continue; const p = this.p(k), dx = p.x - widz.x, dz = p.z - widz.z, d = Math.hypot(dx, dz); if (d < 0.55) continue; const c = (dx * kier.x + dz * kier.z) / d, s = c * 1.6 - Math.abs(d - od) + Math.min(D[k], r + 0.4) * 0.6; if (s > m) { m = s; w = p; } } return w; }
  // zamknięta pętla wokół widza po wolnych miejscach
  petla(D, r, widz, R = 1.15, ile = 7) { const W = D.slice(); for (let k = 0; k < W.length; k++) { const p = this.p(k); W[k] = Math.min(W[k], Math.hypot(p.x - widz.x, p.z - widz.z) - 0.5); } const pk = []; for (let i = 0; i < ile; i++) { const a = i / ile * 6.2832, x = widz.x + Math.cos(a) * R, z = widz.z + Math.sin(a) * R * 1.35; let m = 9e9, b = -1; for (let k = 0; k < W.length; k++) { if (W[k] < r) continue; const p = this.p(k), d = Math.hypot(p.x - x, p.z - z) - Math.min(0.4, W[k]) * 0.8; if (d < m) { m = d; b = k; } } if (b >= 0 && b !== pk[pk.length - 1]) pk.push(b); } if (pk.length < 3) return null; const P = []; let a = this.p(pk[0]); for (let i = 1; i <= pk.length; i++) { const b = this.p(pk[i % pk.length]), F = this.zalej(W, r, a), t = F.trasa(b); if (!t) continue; P.push(...this.prosto(W, r, t.reverse()).slice(P.length ? 1 : 0)); a = b; } return P.length > 4 ? new Droga(P) : null; }
  // najbliższe wolne miejsce o promieniu r, dalej niż od od drogi
  wolne(D, r, p, droga, od) { for (let q = r; q > 0.2; q *= 0.88) { let m = 9e9, w = null; for (let k = 0; k < D.length; k++) { if (D[k] < q) continue; const c = this.p(k), { x0, x1, z0, z1 } = this.pk; if (c.x < x0 + q || c.x > x1 - q || c.z < z0 + q || c.z > z1 - q) continue; let dd = 9; if (droga) for (let i = 0; i < droga.p.length; i += 4) dd = Math.min(dd, Math.hypot(droga.p[i].x - c.x, droga.p[i].z - c.z)); if (dd < od) continue; const d = c.distanceTo(p); if (d < m) { m = d; w = c; } } if (w) return w; } return null; }
  // miejsca na ścianach, w których da się zrobić przejście: { p: punkt na ścianie, n: kierunek do środka, s: numer ściany }
  sciany(D, r, zapas, wolneSciany = true, y1 = 0.5) {
    const { x0, x1, z0, z1, dane } = this.pk, L = []; const otw = dane.elementy.filter((e) => e.szer && /door|window|opening/.test(e.typ) && e.y - e.wys / 2 < y1 + 0.12);      // okno wysoko nad drzwiczkami nie przeszkadza
    for (let s = 0; s < 4; s++) { const os = s < 2, w = [x1, x0, z1, z0][s], n = [V(-1, 0, 0), V(1, 0, 0), V(0, 0, -1), V(0, 0, 1)][s], a = os ? z0 : x0, b = os ? z1 : x1; for (let u = a + zapas; u <= b - zapas; u += 0.08) { if (wolneSciany && otw.some((e) => Math.abs((os ? e.x : e.z) - w) < 0.1 && Math.abs((os ? e.z : e.x) - u) < e.szer / 2 + zapas)) continue; const p = os ? V(w, 0, u) : V(u, 0, w), q = p.clone().addScaledVector(n, r + 0.05); if (D[this.k(q.x, q.z)] < r) continue; L.push({ p, n, s, q }); } } return L;
  }
  // czy z głowy widać miejsce przy ścianie (nie zasłania go żaden mebel)
  widac(p, y, widz, h = 1.2) { let z = 0; for (let i = 3; i < 40; i++) { const u = i / 40, x = widz.x + (p.x - widz.x) * u, zz = widz.z + (p.z - widz.z) * u, yy = h + (y - h) * u; for (const [n, a, b, c, d, e, f] of this.B) if (x > a && x < b && yy > c && yy < d && zz > e && zz < f && !/Tablica/.test(n)) { z++; break; } } return z < 2; }
  odwroc(T) { return { ...T, droga: new Droga(T.wez.slice().reverse()), A: T.B, B: T.A, sS: T.droga.dl - T.sS, sA: T.droga.dl - T.sB, sB: T.droga.dl - T.sA }; }
  // droga: wejście w ścianie → przed widzem → wyjście w innym miejscu
  przejscie({ y0 = 0.05, y1, r, widz, kier, od, zapas, bez, wolne = true, zewn = 1.2, unikaj = null, wid = 1, prosto = 0.9 }) {
    for (let q = r; q > 0.05; q *= 0.82) {
      const D = this.mapa(y0, y1, bez), S = this.przedWidzem(D, q, widz, kier, od); if (!S) continue; const F = this.zalej(D, q, S), W = this.sciany(D, q, zapas, wolne, y1).filter((w) => F.K[this.k(w.q.x, w.q.z)] < 1e8); if (W.length < 2) continue;
      const kat = (w) => { const dx = w.p.x - widz.x, dz = w.p.z - widz.z; return (dx * kier.x + dz * kier.z) / (Math.hypot(dx, dz) || 1); }; let m = -1e9, A = null, B = null; const wd = W.map((w) => (wid > 1 && this.widac(w.p, 0.25, widz) ? 1 : 0)), ocA = W.map((w, i) => kat(w) * wid + wd[i] * wid - Math.abs(F.K[this.k(w.q.x, w.q.z)] - 2.4) * 0.25 - (unikaj && w.p.distanceTo(unikaj) < 0.9 ? 3 : 0)); const N = W.map((w, i) => [w, ocA[i], i]).sort((a, b) => b[1] - a[1]).slice(0, 40);
      for (const [a, oa] of N) { const ka = Math.atan2(a.p.z - S.z, a.p.x - S.x); for (const [ib, b] of W.entries()) { const kb = Math.atan2(b.p.z - S.z, b.p.x - S.x), r1 = Math.abs(Math.atan2(Math.sin(ka - kb), Math.cos(ka - kb))), o = oa + r1 * prosto + kat(b) * 0.3 * wid + wd[ib] * 0.5 * wid + (a.s !== b.s ? 0.3 : 0) - (a.p.distanceTo(b.p) < 1 ? 2 : 0); if (o > m) { m = o; A = a; B = b; } } }
      const ta = this.prosto(D, q * 0.95, F.trasa(A.q)), tb = this.prosto(D, q * 0.95, F.trasa(B.q).reverse()), P = [A.p.clone().addScaledVector(A.n, -zewn), A.p.clone(), ...ta, ...tb.slice(1), B.p.clone(), B.p.clone().addScaledVector(B.n, -zewn)]; const d = new Droga(P); return { wez: P, droga: d, A, B, S, sS: d.blisko(S), sA: zewn, sB: d.dl - zewn, r: q, D };
    } return null;
  }
}
