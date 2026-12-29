// Zderzenia aut na płaszczyźnie ulicy. Każde auto to prostokąt z prędkością (vx, vz) i obrotem w; przód patrzy w (cos f, sin f).
// Uderzenie działa w punkcie styku, więc trafione z boku auto się obraca, a otarcie o ścianę tylko zmienia tor jazdy. Nadwozie kołysze się osobno na zawieszeniu.
const zak = (x, a, b) => Math.max(a, Math.min(b, x));
export const katr = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Pudlo {
  constructor({ x = 0, y = 0, z = 0, f = 0, m = 1350, hl = 2.1, hw = 0.9 } = {}) { Object.assign(this, { x, y, z, f, m, hl, hw }); this.vx = this.vz = this.w = 0; this.po = this.pr = this.un = 0; this.vpo = this.vpr = this.vun = 0; this.I = m * (4 * hl * hl + 4 * hw * hw) / 12 * 1.05; this.oszol = 0; }
  // prędkość wzdłuż auta i w bok (plus = w prawo)
  get wzdl() { return this.vx * Math.cos(this.f) + this.vz * Math.sin(this.f); }
  get bok() { return -this.vx * Math.sin(this.f) + this.vz * Math.cos(this.f); }
  // popchnięcie w punkcie (rx, rz) od środka, w kg·m/s
  pchnij(rx, rz, jx, jz, h = 1) {
    this.vx += jx / this.m; this.vz += jz / this.m; this.w += (rx * jz - rz * jx) / this.I; const c = Math.cos(this.f), s = Math.sin(this.f), a = (jx * c + jz * s) / this.m, b = (-jx * s + jz * c) / this.m; this.vpo = zak(this.vpo + a * 0.42 * h, -2.6, 2.6); this.vpr = zak(this.vpr + b * 0.50 * h, -3.2, 3.2); this.vun = Math.min(2.4, this.vun + Math.hypot(a, b) * 0.13 * h);
  }
  // zawieszenie: pochylenie, przechył i podskok nadwozia; ax, ab: przyspieszenia wzdłuż i w bok
  zawieszenie(dt, ax = 0, ab = 0) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { this.vpo += ((zak(ax * 0.0058, -0.075, 0.06) - this.po) * 95 - this.vpo * 7) * h; this.vpr += ((zak(ab * 0.0072, -0.10, 0.10) - this.pr) * 95 - this.vpr * 7) * h; this.vun += (this.un > 0 ? -9.8 : -this.un * 160 - this.vun * 12) * h; this.po = zak(this.po + this.vpo * h, -0.24, 0.24); this.pr = zak(this.pr + this.vpr * h, -0.32, 0.32); this.un = zak(this.un + this.vun * h, -0.07, 0.5); if (this.un < 0 && this.vun < -0.9) this.vun *= -0.25; } }
}
// punkty na obrysie: narożniki i miejsca pomiędzy (część długości, część szerokości)
const OBR = []; for (const s of [-1, 1]) { for (const l of [-0.97, -0.62, -0.25, 0.25, 0.62, 0.97]) OBR.push([l, s]); OBR.push([s, -0.55], [s, 0], [s, 0.55]); }
// Ściany i drzewa. T: { blok(x, z, y) → zajęte?, odl(x, z) → metry do przeszkody albo brak }. Zwraca najsilniejszy styk { v: prędkość w ścianę, s: ślizg, x, z, nx, nz } albo null.
export function sciany(b, T, tarcie = 0.20) {
  let naj = null; const px = b.x, pz = b.z; for (let it = 0; it < 3; it++) {
    const c = Math.cos(b.f), s = Math.sin(b.f); let gl = 0, gx = 0, gz = 0, ile = 0; for (const [l, q] of OBR) {
      const rx = c * l * b.hl - s * q * b.hw, rz = s * l * b.hl + c * q * b.hw, x = b.x + rx, z = b.z + rz; if (!T.blok(x, z, b.y)) continue; ile++; let nx = 0, nz = 0, d = 0.06;
      if (T.odl) { const o = T.odl(x, z, b.y); if (o < 0.2) { d = zak(0.2 - o, 0.01, 0.9); const e = 0.45; nx = T.odl(x + e, z, b.y) - T.odl(x - e, z, b.y); nz = T.odl(x, z + e, b.y) - T.odl(x, z - e, b.y); } } if (Math.hypot(nx, nz) < 0.08) { nx = nz = 0; for (let i = 0; i < 12; i++) { const a = i * 0.5236, k = Math.cos(a), t = Math.sin(a); for (const r of [0.5, 1.1]) if (!T.blok(x + k * r, z + t * r, b.y)) { nx += k; nz += t; } } }
      let n = Math.hypot(nx, nz); if (n > 0.01) { nx /= n; nz /= n; } const dr = Math.hypot(rx, rz) || 1; if (n <= 0.01 || nx * -rx + nz * -rz < -0.35 * dr) { nx = -rx / dr; nz = -rz / dr; }
      const ux = b.vx - b.w * rz, uz = b.vz + b.w * rx, un = ux * nx + uz * nz; if (un < 0) { const rn = rx * nz - rz * nx, e = un < -2.2 ? 0.26 : 0, J = -(1 + e) * un / (1 / b.m + rn * rn / b.I), tx = -nz, tz = nx, ut = ux * tx + uz * tz, rt = rx * tz - rz * tx, F = -Math.sign(ut) * Math.min(Math.abs(ut) / (1 / b.m + rt * rt / b.I), tarcie * J); b.pchnij(rx, rz, nx * J + tx * F, nz * J + tz * F); if (!naj || -un > naj.v) naj = { v: -un, s: Math.abs(ut), x, z, nx, nz }; }
      if (d > gl) { gl = d; gx = nx; gz = nz; } }
    if (!ile) break; b.x += gx * (gl + 0.005); b.z += gz * (gl + 0.005);
  }
  if (T.blok(b.x, b.z, b.y)) { b.x = px; b.z = pz; } return naj;
}
const rogi = (b) => { const c = Math.cos(b.f), s = Math.sin(b.f); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([l, q]) => [b.x + c * l * b.hl - s * q * b.hw, b.z + s * l * b.hl + c * q * b.hw]); }, wsr = (b, x, z) => { const c = Math.cos(b.f), s = Math.sin(b.f), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) <= b.hl + 0.02 && Math.abs(-dx * s + dz * c) <= b.hw + 0.02; };
// Dwa auta: prostokąty na siebie zachodzą → rozsuwa je i wymienia pęd w punkcie styku. Zwraca { v, x, z, nx, nz } (normalna od a do b) albo null.
export function zderz(a, b, spr = 0.24, tarcie = 0.34) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (Math.hypot(a.hl, a.hw) + Math.hypot(b.hl, b.hw)) ** 2) return null; let naj = 1e9, nx = 0, nz = 0; const A = [Math.cos(a.f), Math.sin(a.f)], B = [Math.cos(b.f), Math.sin(b.f)];
  for (const [x, z] of [A, [-A[1], A[0]], B, [-B[1], B[0]]]) { const r = (o, [c, s]) => Math.abs(x * c + z * s) * o.hl + Math.abs(-x * s + z * c) * o.hw, d = dx * x + dz * z, p = r(a, A) + r(b, B) - Math.abs(d); if (p <= 0) return null; if (p < naj) { naj = p; const k = d < 0 ? -1 : 1; nx = x * k; nz = z * k; } }
  let X = 0, Z = 0, n = 0; for (const [x, z] of rogi(a)) if (wsr(b, x, z)) { X += x; Z += z; n++; } for (const [x, z] of rogi(b)) if (wsr(a, x, z)) { X += x; Z += z; n++; } if (n) { X /= n; Z /= n; } else { X = (a.x + b.x) / 2; Z = (a.z + b.z) / 2; }
  const ma = 1 / a.m, mb = 1 / b.m, k = Math.min(naj, 0.6) / (ma + mb); a.x -= nx * k * ma; a.z -= nz * k * ma; b.x += nx * k * mb; b.z += nz * k * mb; const ax = X - a.x, az = Z - a.z, bx = X - b.x, bz = Z - b.z, ux = b.vx - b.w * bz - a.vx + a.w * az, uz = b.vz + b.w * bx - a.vz - a.w * ax, un = ux * nx + uz * nz; if (un >= 0) return { v: 0, x: X, z: Z, nx, nz };
  const ra = ax * nz - az * nx, rb = bx * nz - bz * nx, J = -(1 + (un < -1.5 ? spr : 0)) * un / (ma + mb + ra * ra / a.I + rb * rb / b.I), tx = -nz, tz = nx, ut = ux * tx + uz * tz, ta = ax * tz - az * tx, tb = bx * tz - bz * tx, F = -Math.sign(ut) * Math.min(Math.abs(ut) / (ma + mb + ta * ta / a.I + tb * tb / b.I), tarcie * J), jx = nx * J + tx * F, jz = nz * J + tz * F; a.pchnij(ax, az, -jx, -jz); b.pchnij(bx, bz, jx, jz); return { v: -un, x: X, z: Z, nx, nz };
}
// auto bez kierowcy albo oszołomiony kierowca: koła toczą się wzdłuż, w bok piszczą po asfalcie. ham: hamowanie m/s²
export function toczy(b, h, ham = 3.5, chwyt = 7.2) { const c = Math.cos(b.f), s = Math.sin(b.f); let vf = b.wzdl, vs = b.bok; const p = Math.hypot(vf, vs); if (p > 0.01) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), ham * h); vs -= Math.sign(vs) * Math.min(Math.abs(vs), chwyt * h); } else vf = vs = 0; b.vx = c * vf - s * vs; b.vz = s * vf + c * vs; b.w -= Math.sign(b.w) * Math.min(Math.abs(b.w), (3.6 + 0.4 * Math.abs(b.w)) * h); b.x += b.vx * h; b.z += b.vz * h; b.f += b.w * h; }
