// Siatka makiety: jeden worek trójkątów z materiałem na wierzchołek. Układ: metry, x wschód, y góra, z południe.
export const M = { TYNK: 0, SLEPA: 1, PLYTA: 2, CEGLA: 3, CEGLA0: 4, KAMIEN: 5, DACH: 6, PAPA: 7, BLACHA: 8, HALA: 9, WITRYNA: 10, SZYBA: 11, GLADKIE: 12, DREWNO: 13, ZLOTO: 14 };
export class Siatka {
  // det: 0 bryła widoczna zawsze, 1 detal średni (kominy, lukarny, balkony), 2 drobiazg widoczny tylko z bliska (rynny, okna dachowe, gzymsy)
  constructor() { this.v = []; this.g0 = 0; this.seed = 0; this.det = 0; this.dt = []; }
  w(p, n, c, m = M.GLADKIE, u, v) { this.v.push(p[0], p[1], p[2], p[1] - this.g0, n[0], n[1], n[2], m, c[0], c[1], c[2], this.seed, u, v); }
  // wielokąt wypukły; hint = kierunek na zewnątrz
  pol(P, hint, c, m, uv) {
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz); if (l < 0.004) return; nx /= l; ny /= l; nz /= l; const od = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0; if (od) { nx = -nx; ny = -ny; nz = -nz; }
    const n = [nx, ny, nz]; for (let i = 1; i < P.length - 1; i++) this.dt.push(this.det); for (let i = 1; i < P.length - 1; i++) for (const k of od ? [0, i + 1, i] : [0, i, i + 1]) this.w(P[k], n, c, m, uv ? uv[k][0] : 0, uv ? uv[k][1] : 0);
  }
  // trójkąty dowolnego wielokąta płaskiego na wysokości z funkcji
  sciana(a, b, y0a, y0b, y1a, y1b, c, m, o = [0, 1, 0, 1]) { const n = [b[1] - a[1], 0, a[0] - b[0]]; this.pol([[a[0], y0a, a[1]], [b[0], y0b, b[1]], [b[0], y1b, b[1]], [a[0], y1a, a[1]]], n, c, m, [[o[0], o[2]], [o[1], o[2]], [o[1], o[3]], [o[0], o[3]]]); }
  // prostopadłościan obrócony: środek podstawy, połowy boków, kąt (oś a = [cos, sin])
  skrz(x, z, y0, y1, ha, hb, k, c, m, cg = c, mg = m) {
    const C = Math.cos(k), S = Math.sin(k), R = [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]].map(([a, b]) => [x + a * C - b * S, z + a * S + b * C]);
    for (let i = 0; i < 4; i++) this.sciana(R[i], R[(i + 1) % 4], y0, y0, y1, y1, c, m); if (cg) this.pol(R.map(([a, b]) => [a, y1, b]), [0, 1, 0], cg, mg); return R;
  }
  // bryła obrotowa: profil [promień, y] od dołu
  obrot(x, z, prof, n, c, m, k0 = 0, cc = null) {
    for (let j = 0; j < prof.length - 1; j++) { const [r0, y0, mm, kol] = prof[j], [r1, y1] = prof[j + 1]; for (let i = 0; i < n; i++) { const a = k0 + i / n * 6.28319, b = k0 + (i + 1) / n * 6.28319, q = (r, y, t) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], P = r1 < 0.02 ? [q(r0, y0, a), q(r0, y0, b), [x, y1, z]] : r0 < 0.02 ? [[x, y0, z], q(r1, y1, b), q(r1, y1, a)] : [q(r0, y0, a), q(r0, y0, b), q(r1, y1, b), q(r1, y1, a)], s = (a + b) / 2, hy = Math.abs(y1 - y0) < 0.01 ? (r1 < r0 ? 1 : -1) * 9 : (r0 - r1) / Math.abs(y1 - y0); this.pol(P, [Math.cos(s), hy, Math.sin(s)], kol || c, mm ?? m); } }
  }
  // blanki na okręgu
  blanki(x, z, y, r, n, h, c, m) { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.28319; this.skrz(x + Math.cos(a) * r, z + Math.sin(a) * r, y, y + h, 0.32, 3.14 * r / n * 0.55, a, c, m); } }
  // okno ostrołukowe na ścianie: środek dołu, kierunek ściany t, normalna n, szerokość, wysokość
  ostro(x, z, y, t, n, s, h, c, m, d = 0.06, obw = null) {
    const o = (ss, hh, yy, dd, cc, mm) => { const L = [[-ss / 2, 0], [ss / 2, 0], [ss / 2, hh - ss * 0.9], [ss * 0.3, hh - ss * 0.38], [0, hh], [-ss * 0.3, hh - ss * 0.38], [-ss / 2, hh - ss * 0.9]]; this.pol(L.map(([a, b]) => [x + t[0] * a + n[0] * dd, yy + b, z + t[1] * a + n[1] * dd]), [n[0], 0, n[1]], cc, mm); };
    if (obw) o(s + 0.7, h + 0.7, y - 0.3, d * 0.5, obw, M.GLADKIE); o(s, h, y, d + 0.05, c, m);
  }
  // dach dwuspadowy na prostokącie: środek, połowa długości (kalenica wzdłuż k), połowa szerokości, okap, kalenica; szczyty w materiale ms
  dwusp(x, z, k, hl, hw, y0, y1, c, m, cs, ms, wys = 0.4) {
    const C = Math.cos(k), S = Math.sin(k), q = (a, y, b) => [x + a * C - b * S, y, z + a * S + b * C], tan = (y1 - y0) / hw, sl = Math.hypot(hw, y1 - y0);
    for (const s of [-1, 1]) this.pol([q(-hl - wys, y0 - wys * tan, s * (hw + wys)), q(hl + wys, y0 - wys * tan, s * (hw + wys)), q(hl + wys, y1, 0), q(-hl - wys, y1, 0)], [-S * s, 1, C * s], c, m, [[0, 0], [hl * 2, 0], [hl * 2, sl], [0, sl]]);
    if (cs) for (const s of [-1, 1]) this.pol([q(s * hl, y0, -hw), q(s * hl, y0, hw), q(s * hl, y1, 0)], [C * s, 0, S * s], cs, ms);
  }
  // spakowanie: pozycje int16 (0,025 m), normalna i materiał int8, kolor i ziarno uint8, uv int16 (1/128)
  pakuj() {
    const n = this.v.length / 14, mapa = new Map(), idx = new Uint32Array(n), P = [], N = [], K = [], T = []; let k = 0; const v = this.v, r = Math.round, og = (x) => Math.max(-32767, Math.min(32767, r(x)));
    for (let i = 0; i < n; i++) { const o = i * 14, a = [og(v[o] * 40), og(v[o + 1] * 40), og(v[o + 2] * 40), og(v[o + 3] * 40), r(v[o + 4] * 127), r(v[o + 5] * 127), r(v[o + 6] * 127), v[o + 7], r(v[o + 8] * 255), r(v[o + 9] * 255), r(v[o + 10] * 255), v[o + 11] & 255, og(v[o + 12] * 128), og(v[o + 13] * 128)], h = a.join(); let j = mapa.get(h); if (j === undefined) { j = k++; mapa.set(h, j); P.push(a[0], a[1], a[2], a[3]); N.push(a[4], a[5], a[6], a[7]); K.push(a[8], a[9], a[10], a[11]); T.push(a[12], a[13]); } idx[i] = j; }
    const J = new Uint32Array(n), ile = [0, 0, 0]; { let q = 0; for (const d of [0, 1, 2]) { for (let t = 0; t < n / 3; t++) if (this.dt[t] === d) { J[q++] = idx[t * 3]; J[q++] = idx[t * 3 + 1]; J[q++] = idx[t * 3 + 2]; } ile[d] = q; } }      // najpierw bryły, potem coraz drobniejsze detale
    const b = [Uint32Array.of(k, n, ile[0], ile[1]), Int16Array.from(P), Int16Array.from(T), Int8Array.from(N), Uint8Array.from(K), J].map((x) => Buffer.from(x.buffer)); return { buf: Buffer.concat(b), wierzcholki: k, trojkaty: n / 3, poziomy: ile.map((x) => x / 3) };
  }
}
export const hex = (s) => { const n = parseInt(s, 16), f = (x) => { x /= 255; return x; }; return [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)]; };
export function los(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
