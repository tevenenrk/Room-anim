import { SRODKI, ktory } from './arkusze.js';
import { OKO_C } from './okolica.js';

// Kolizje z prawdziwą siatką miasta: dachy, murki, barierki, nabrzeża. Mapa chodzenia (ulice.js) zna tylko chodniki, a tutaj da się stanąć na wszystkim, co widać.
// Trójkąty układane są w kwadraty 32 m z oczkami 2 m dopiero wtedy, gdy gracz jest w pobliżu.
const BL = 32, OC = 2, NO = BL / OC, WODA = new Set([0, 20, 28]), zak = (x, a, b) => Math.max(a, Math.min(b, x));
export class Kolizje {
  // pudla(x, z, r): lista { x, z, c, s, hx, hz, y0, y1 } rzeczy spoza siatki (auta, ławki, kosze); pnie(x, z, r): lista [x, z] drzew
  constructor({ miasto, lot, pudla, pnie }) { Object.assign(this, { miasto, lot, pudla, pnie }); this.K = new Map(); this.D = []; this.w = { y: 0, woda: false, ny: 1, pudlo: false }; }
  blok(i, j) {
    const k = i * 65536 + j; let b = this.K.get(k); if (b) { b.uz = ++this.licz; return b; } b = this.zbuduj(i * BL, j * BL); b.uz = this.licz = (this.licz || 0) + 1; this.K.set(k, b); if (this.K.size > 130) { let n = null; for (const [q, e] of this.K) if (!n || e.uz < n[1]) n = [q, e.uz]; this.K.delete(n[0]); } return b;
  }
  // przygotowanie okolicy zawczasu: najwyżej jeden kwadrat na wywołanie
  naprzod(x, z, r = 26) { const i0 = Math.floor((x - r) / BL), i1 = Math.floor((x + r) / BL), j0 = Math.floor((z - r) / BL), j1 = Math.floor((z + r) / BL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!this.K.has(i * 65536 + j)) { this.blok(i, j); return false; } return true; }
  zbuduj(x0, z0) {
    const T = [], F = [], Z = [], x1 = x0 + BL, z1 = z0 + BL, zr = [];
    const siatka = (P, J, a, e, sk, px, pz, rodz, src) => {
      for (let i = a; i < e; i += 3) {
        const A = J[i], B = J[i + 1], C = J[i + 2]; if (A === B || B === C || A === C) continue; const a4 = A * 4, b4 = B * 4, c4 = C * 4, ax = P[a4] / sk + px, bx = P[b4] / sk + px, cx = P[c4] / sk + px; if (ax < x0 && bx < x0 && cx < x0 || ax > x1 && bx > x1 && cx > x1) continue;
        const az = P[a4 + 2] / sk + pz, bz = P[b4 + 2] / sk + pz, cz = P[c4 + 2] / sk + pz; if (az < z0 && bz < z0 && cz < z0 || az > z1 && bz > z1 && cz > z1) continue; T.push(ax, P[a4 + 1] / sk, az, bx, P[b4 + 1] / sk, bz, cx, P[c4 + 1] / sk, cz); F.push(rodz ? (WODA.has(P[a4 + 3]) ? 2 : 1) : 0); Z.push(src, i);
      } };
    const S = new Set(); for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x0 + BL / 2, z0 + BL / 2]]) S.add(ktory(x, z)); let poza = S.delete(-1);
    for (const nr of S) { const m = this.miasto.L[nr]; if (!m) { poza = true; continue; } const [px, pz] = SRODKI[nr], D = this.D[nr] ??= m.gruntD ? new Set(m.gruntD.userData.K) : null; for (const [o, rodz] of [[m.dom, 0], [m.gruntD, 1], [m.grunt, 1]]) { if (!o) continue; const { nb, A, C, B, K } = o.userData, P = o.geometry.attributes.position.array, J = o.geometry.index.array; zr.push(J); const src = zr.length - 1; for (let k = 0; k < nb; k++) { if (o === m.grunt && D?.has(K[k])) continue; const b = k * 5; if (Math.abs(B[b] - x0 - BL / 2) > B[b + 2] + BL / 2 || Math.abs(B[b + 1] - z0 - BL / 2) > B[b + 2] + BL / 2) continue; siatka(P, J, A[k], A[k] + C[2][k], 40, px, pz, rodz, src); } } }
    if (poza) { const o = this.lot.ok?.dom; if (o) { zr.push(o.geometry.index.array); for (const w of o.children) { const B = w.userData.B; if (B.min.x > x1 || B.max.x < x0 || B.min.z > z1 || B.max.z < z0) continue; siatka(o.geometry.attributes.position.array, o.geometry.index.array, w.userData.a, w.userData.a + w.userData.n[2], 16, OKO_C[0], OKO_C[1], 0, zr.length - 1); } } }
    const n = F.length, t = new Float32Array(T), N = new Float32Array(n), ile = new Uint32Array(NO * NO + 1), za = new Uint8Array(n * 4); for (let i = 0; i < n; i++) {
      const o = i * 9, ux = t[o + 3] - t[o], uy = t[o + 4] - t[o + 1], uz = t[o + 5] - t[o + 2], vx = t[o + 6] - t[o], vy = t[o + 7] - t[o + 1], vz = t[o + 8] - t[o + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; N[i] = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
      const c = (v, w) => zak(Math.floor((v - w) / OC), 0, NO - 1); za[i * 4] = c(Math.min(t[o], t[o + 3], t[o + 6]), x0); za[i * 4 + 1] = c(Math.max(t[o], t[o + 3], t[o + 6]), x0); za[i * 4 + 2] = c(Math.min(t[o + 2], t[o + 5], t[o + 8]), z0); za[i * 4 + 3] = c(Math.max(t[o + 2], t[o + 5], t[o + 8]), z0); for (let a = za[i * 4]; a <= za[i * 4 + 1]; a++) for (let b = za[i * 4 + 2]; b <= za[i * 4 + 3]; b++) ile[b * NO + a + 1]++; }
    for (let k = 0; k < NO * NO; k++) ile[k + 1] += ile[k]; const w = ile.slice(), L = new Uint32Array(ile[NO * NO]); for (let i = 0; i < n; i++) for (let a = za[i * 4]; a <= za[i * 4 + 1]; a++) for (let b = za[i * 4 + 2]; b <= za[i * 4 + 3]; b++) L[w[b * NO + a]++] = i;
    return { t, N, F: Uint8Array.from(F), Z: Uint32Array.from(Z), zr, ile, L, poza, x0, z0 };
  }
  // f(blok, numer trójkąta) dla oczek dotykających prostokąta; rozbite przedmioty (puste trójkąty) pomija
  wokol(x0, z0, x1, z1, f) { const a0 = Math.floor(x0 / OC), a1 = Math.floor(x1 / OC), b0 = Math.floor(z0 / OC), b1 = Math.floor(z1 / OC); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const i = Math.floor(a / NO), j = Math.floor(b / NO), B = this.blok(i, j), k = (b - j * NO) * NO + a - i * NO; for (let q = B.ile[k]; q < B.ile[k + 1]; q++) { const t = B.L[q], J = B.zr[B.Z[t * 2]], s = B.Z[t * 2 + 1]; if (J[s] !== J[s + 1]) f(B, t); } } }
  // najwyższa powierzchnia pod punktem, nie wyżej niż gora; null, gdy nic tam nie ma
  dno(x, z, gora, bezP = false) {
    let naj = -1e9, F = 0, n = 1, pu = false; this.wokol(x, z, x, z, (B, i) => { if (B.N[i] < 0.30) return; const t = B.t, o = i * 9, x0 = t[o], z0 = t[o + 2], ux = t[o + 3] - x0, uz = t[o + 5] - z0, vx = t[o + 6] - x0, vz = t[o + 8] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) return; const px = x - x0, pz = z - z0, a = (px * vz - pz * vx) / d, b = (ux * pz - uz * px) / d; if (a < -1e-3 || b < -1e-3 || a + b > 1.002) return; const y = t[o + 1] + (t[o + 4] - t[o + 1]) * a + (t[o + 7] - t[o + 1]) * b; if (y <= gora && y > naj) { naj = y; F = B.F[i]; n = B.N[i]; } });
    const g = this.lot.grunt(x, z); if (ktory(x, z) < 0) { if (g <= gora && g > naj) { naj = g; F = g < 14.25 ? 2 : 1; n = 1; } } else if (naj < g - 1.5 && F !== 2 && g <= gora) { naj = g; F = 1; n = 1; }      /* dziura w siatce: wysokość z mapy terenu */
    if (!bezP) for (const p of this.pudla(x, z, 4)) { if (p.y1 > gora || p.y1 <= naj) continue; const dx = x - p.x, dz = z - p.z; if (Math.abs(p.c * dx + p.s * dz) < p.hx && Math.abs(-p.s * dx + p.c * dz) < p.hz) { naj = p.y1; F = 0; n = 1; pu = true; } }
    if (naj < -1e8) return null; const w = this.w; w.y = naj; w.woda = F === 2; w.ny = n; w.pudlo = pu; return w;
  }
  // wysokość samej ziemi; undefined, gdy tego kwadratu jeszcze nie ma (zapisuje się w kolejce), null nad wodą
  teren(x, z, gora) { const i = Math.floor(x / BL), j = Math.floor(z / BL); if (!this.K.has(i * 65536 + j)) { this.brak = [i, j]; return undefined; } const w = this.dno(x, z, gora, true); return w && !w.woda ? w.y : null; }
  // wysokość pod kołem auta: g z mapy chodzenia, y obecna wysokość auta. Na stromiznach widoczna siatka odbiega od mapy nawet o metr. undefined: kwadrat jeszcze niegotowy
  kolo(x, z, g, y, zap = 0.55) { const h = this.teren(x, z, Math.max(g, y !== undefined && Math.abs(y - g) < 1.6 ? y : g) + zap); return h === undefined ? h : h === null || h < g - 1.6 ? g : h; }
  teren2(x, z, gora) { const i = Math.floor(x / BL), j = Math.floor(z / BL); if (!this.K.has(i * 65536 + j)) { this.brak ||= [i, j]; return null; } return this.dno(x, z, gora, true); }
  dorob() { if (this.brak) { this.blok(...this.brak); this.brak = null; } }
  // podłoga pod stopami: środek i cztery punkty obok, żeby nie spadać w szpary i stać na krawędzi
  podloga(x, z, gora, r = 0.16) { let y = -1e9, woda = false, ny = 1, sr = false; for (let i = 0; i < 5; i++) { const w = this.dno(x + (i === 1 ? r : i === 2 ? -r : 0), z + (i === 3 ? r : i === 4 ? -r : 0), gora); if (!w) continue; if (w.y > y + 0.01) { if (w.woda && y > -1e8 && !woda && w.y - y < 0.3) continue; y = w.y; woda = w.woda; ny = w.ny; } if (!i) sr = w.woda; } return y < -1e8 ? null : { y, woda: woda && sr, ny }; }
  // najniższy strop między y0 i y1
  strop(x, z, y0, y1) { let naj = 1e9; this.wokol(x, z, x, z, (B, i) => { if (B.N[i] < 0.30 || B.F[i]) return; const t = B.t, o = i * 9, x0 = t[o], z0 = t[o + 2], ux = t[o + 3] - x0, uz = t[o + 5] - z0, vx = t[o + 6] - x0, vz = t[o + 8] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) return; const px = x - x0, pz = z - z0, a = (px * vz - pz * vx) / d, b = (ux * pz - uz * px) / d; if (a < 0 || b < 0 || a + b > 1) return; const y = t[o + 1] + (t[o + 4] - t[o + 1]) * a + (t[o + 7] - t[o + 1]) * b; if (y > y0 && y < y1 && y < naj) naj = y; }); return naj < 1e8 ? naj : null; }
  // wypycha koło o promieniu r z tego, co sięga powyżej progu nad y; wys: do jakiej wysokości sięga ciało. Zwraca kierunek najmocniejszego wypchnięcia albo null
  wypchnij(p, y, r = 0.28, prog = 0.42, wys = 1.7) {
    let kx = 0, kz = 0, byl = false; for (let it = 0; it < 4; it++) {
      let gl = 0, nx = 0, nz = 0; const x = p.x, z = p.z, yd = y + prog, yg = y + wys;
      this.wokol(x - r, z - r, x + r, z + r, (B, i) => {
        if (B.N[i] > 0.82 || B.F[i] === 2) return; const t = B.t, o = i * 9, ya = t[o + 1], yb = t[o + 4], yc = t[o + 7]; if (ya < yd && yb < yd && yc < yd || ya > yg && yb > yg && yc > yg) return;
        // odcinek trójkąta w pasie wysokości [yd, yg] rzutowany z góry: najbliższy punkt brzegu
        let W = PA, n = 0; const wst = (a, b, c) => { W[n * 3] = a; W[n * 3 + 1] = b; W[n * 3 + 2] = c; n++; }; wst(t[o], ya, t[o + 2]); wst(t[o + 3], yb, t[o + 5]); wst(t[o + 6], yc, t[o + 8]); n = tnij(W, n, PB, yd, 1); if (n < 2) return; n = tnij(PB, n, PC, yg, -1); if (n < 2) return; W = PC;
        for (let a = 0; a < n; a++) { const b = (a + 1) % n, ax = W[a * 3], az = W[a * 3 + 2], ux = W[b * 3] - ax, uz = W[b * 3 + 2] - az, l = ux * ux + uz * uz, q = l > 1e-12 ? zak(((x - ax) * ux + (z - az) * uz) / l, 0, 1) : 0, dx = x - ax - ux * q, dz = z - az - uz * q, d = Math.hypot(dx, dz); if (r - d > gl) { gl = r - d; if (d > 1e-4) { nx = dx / d; nz = dz / d; } else { const m = Math.sqrt(l) || 1; nx = -uz / m; nz = ux / m; } } } });
      for (const q of this.pudla(x, z, 4)) { if (q.y1 < yd || q.y0 > yg) continue; const dx = x - q.x, dz = z - q.z, a = q.c * dx + q.s * dz, b = -q.s * dx + q.c * dz, qa = zak(a, -q.hx, q.hx), qb = zak(b, -q.hz, q.hz), d = Math.hypot(a - qa, b - qb); let g = r - d, ex, ez; if (g <= gl) continue; if (d > 1e-4) { ex = (a - qa) / d; ez = (b - qb) / d; } else { const u = q.hx - Math.abs(a), v = q.hz - Math.abs(b); if (u < v) { ex = Math.sign(a) || 1; ez = 0; g = u + r; } else { ex = 0; ez = Math.sign(b) || 1; g = v + r; } g = Math.min(g, 0.3); } gl = g; nx = q.c * ex - q.s * ez; nz = q.s * ex + q.c * ez; }
      for (const [a, b, h] of this.pnie(x, z, r + 0.22)) { if (h < yd) continue; const dx = x - a, dz = z - b, d = Math.hypot(dx, dz) || 1e-3, g = r + 0.20 - d; if (g > gl) { gl = g; nx = dx / d; nz = dz / d; } }
      if (gl < 1e-4) break; p.x += nx * (gl + 5e-4); p.z += nz * (gl + 5e-4); if (!byl) { kx = nx; kz = nz; byl = true; } } return byl ? { x: kx, z: kz } : null;
  }
  // co stoi na drodze: kolejne odcinki po 0,1 m w pasie o szerokości 2·pol. h: wierzch tego, co wyrasta z podłogi, nad: spód najbliższej rzeczy wyżej, woda: czy na dole jest woda
  profil(x, z, dx, dz, y, dl = 3.2, pol = 0.16) {
    const n = Math.round(dl * 10), I = Array.from({ length: n }, () => []), ex = x + dx * dl, ez = z + dz * dl, m = pol + 0.05; this.wokol(Math.min(x, ex) - m, Math.min(z, ez) - m, Math.max(x, ex) + m, Math.max(z, ez) + m, (B, i) => {
      const t = B.t, o = i * 9; for (let q = 0; q < 3; q++) { const a = t[o + q * 3] - x, b = t[o + q * 3 + 2] - z; PA[q * 3] = a * dx + b * dz; PA[q * 3 + 1] = -a * dz + b * dx; PA[q * 3 + 2] = t[o + q * 3 + 1]; } let k = tnij(PA, 3, PB, -pol, 1); if (k) k = tnij(PB, k, PC, pol, -1); if (!k) return; let s0 = 1e9, s1 = -1e9; for (let q = 0; q < k; q++) { s0 = Math.min(s0, PC[q * 3]); s1 = Math.max(s1, PC[q * 3]); } const w = B.F[i];
      for (let b = Math.max(0, Math.floor(s0 * 10)); b <= Math.min(n - 1, Math.floor(s1 * 10)); b++) { let c = tnij0(PC, k, PD, b / 10, 1); if (c) c = tnij0(PD, c, PE, b / 10 + 0.1, -1); if (!c) continue; let lo = 1e9, hi = -1e9; for (let q = 0; q < c; q++) { const v = PE[q * 3 + 2]; if (v < lo) lo = v; if (v > hi) hi = v; } I[b].push([lo, hi, w]); } });
    for (const p of this.pudla((x + ex) / 2, (z + ez) / 2, dl / 2 + 4)) for (let b = 0; b < n; b++) { const s = b / 10 + 0.05, a = x + dx * s - p.x, c = z + dz * s - p.z; if (Math.abs(p.c * a + p.s * c) < p.hx + 0.05 && Math.abs(-p.s * a + p.c * c) < p.hz + 0.05) I[b].push([p.y0, p.y1, 0]); }
    return I.map((L, b) => { const s = b / 10 + 0.05, gx = x + dx * s, gz = z + dz * s; if (ktory(gx, gz) < 0) { const g = this.lot.grunt(gx, gz); L.push([g, g, g < 14.25 ? 2 : 1]); } L.sort((a, c) => a[0] - c[0]); let h = null, woda = false, nad = 99; for (const [lo, hi, w] of L) { if (h === null || lo <= h + 1.45 || h < y - 0.5 && lo < y + 1.2) { if (h === null || hi >= h) { h = Math.max(h ?? -1e9, hi); woda = w === 2; } } else { nad = lo; break; } } return { s, h: h ?? this.lot.grunt(gx, gz), nad, woda }; });
  }
  // odległość do pierwszej powierzchni na odcinku z a w stronę d (jednostkowy), najdalej L
  promien(a, d, L) {
    let naj = L; const ex = a.x + d.x * L, ez = a.z + d.z * L, n = Math.max(1, Math.ceil(Math.hypot(ex - a.x, ez - a.z) / 1.9)); const byly = new Set(); for (let i = 0; i <= n; i++) { const x = a.x + (ex - a.x) * i / n, z = a.z + (ez - a.z) * i / n; this.wokol(x - 0.3, z - 0.3, x + 0.3, z + 0.3, (B, k) => {
      const kl = B.x0 * 1e7 + B.z0 * 1e4 + k; if (byly.has(kl)) return; byly.add(kl); const t = B.t, o = k * 9, x0 = t[o], y0 = t[o + 1], z0 = t[o + 2], ux = t[o + 3] - x0, uy = t[o + 4] - y0, uz = t[o + 5] - z0, vx = t[o + 6] - x0, vy = t[o + 7] - y0, vz = t[o + 8] - z0, px = d.y * vz - d.z * vy, py = d.z * vx - d.x * vz, pz = d.x * vy - d.y * vx, e = ux * px + uy * py + uz * pz; if (Math.abs(e) < 1e-9) return; const sx = a.x - x0, sy = a.y - y0, sz = a.z - z0, u = (sx * px + sy * py + sz * pz) / e; if (u < 0 || u > 1) return; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d.x * qx + d.y * qy + d.z * qz) / e; if (v < 0 || u + v > 1) return; const s = (vx * qx + vy * qy + vz * qz) / e; if (s > 0.02 && s < naj) { naj = s; const l = Math.hypot(px, py, pz) || 1, N = this.pn ||= { x: 0, y: 1, z: 0 }; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = Math.hypot(nx, ny, nz) || 1, zn = nx * d.x + ny * d.y + nz * d.z > 0 ? -1 : 1; N.x = nx / m * zn; N.y = ny / m * zn; N.z = nz / m * zn; this.pF = B.F[k]; void l; } }); } return naj;
  }
  // ile metrów od punktu a w stronę d ma już gotową siatkę; pierwszy brakujący kwadrat trafia do kolejki
  gotowe(a, d, L) { for (let s = 0; s <= L; s += 3) { const x = a.x + d.x * s, z = a.z + d.z * s; for (const [u, v] of [[-0.4, -0.4], [0.4, 0.4]]) { const i = Math.floor((x + u) / BL), j = Math.floor((z + v) / BL); if (!this.K.has(i * 65536 + j)) { this.brak ||= [i, j]; return Math.max(0, s - 3.5); } } } return L; }
}
// przycięcie wielokąta (trójki liczb) płaszczyzną: tnij według drugiej współrzędnej, tnij0 według pierwszej; zn 1 zostawia większe
const PA = new Float64Array(48), PB = new Float64Array(48), PC = new Float64Array(48), PD = new Float64Array(48), PE = new Float64Array(48);
const tnijO = (os) => (W, n, O, v, zn) => { let m = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = (i + 1) % n * 3, da = (W[a + os] - v) * zn, db = (W[b + os] - v) * zn; if (da >= 0) { O[m * 3] = W[a]; O[m * 3 + 1] = W[a + 1]; O[m * 3 + 2] = W[a + 2]; m++; } if (da >= 0 !== db >= 0) { const f = da / (da - db); O[m * 3] = W[a] + (W[b] - W[a]) * f; O[m * 3 + 1] = W[a + 1] + (W[b + 1] - W[a + 1]) * f; O[m * 3 + 2] = W[a + 2] + (W[b + 2] - W[a + 2]) * f; m++; } } return m; };
const tnij = tnijO(1), tnij0 = tnijO(0);
