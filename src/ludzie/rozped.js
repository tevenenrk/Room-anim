// Rozpęd człowieka: jak szybko prędkość może dojść do tej, której chce gracz. Nogi pchają mocno na starcie i coraz słabiej w biegu, hamowanie zajmuje krok albo dwa,
// a w zakręcie ciało traci trochę prędkości, zamiast skręcać w miejscu. Tej samej reguły używa przewidywanie toru dla ruchu z nagrań (nagrania.js), więc kroki pasują do tego, co zaraz się stanie.
// S: { vx, vz, ax, az }, (cx, cz): prędkość docelowa w m/s, sk: ile razy żwawiej
export function rozped(S, cx, cz, dt, sk = 1) {
  const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, c = Math.hypot(cx, cz), f = 1 - Math.exp(-h * sk / 0.045); S.ax ??= 0; S.az ??= 0;
  for (let i = 0; i < n; i++) {
    const dx = cx - S.vx, dz = cz - S.vz, d = Math.hypot(dx, dz), v = Math.hypot(S.vx, S.vz); if (d < 0.02 && Math.hypot(S.ax, S.az) < 0.4) { S.vx = cx; S.vz = cz; S.ax = S.az = 0; break; }
    const w = v > 0.05 && d > 1e-4 ? (dx * S.vx + dz * S.vz) / (d * v) : 1, start = (2.4 + 1.5 * c) * (1 - 0.70 * Math.min(1, v / 6)), stop = 3.4 + 1.25 * v, bok = 4 + 1.3 * v, A = Math.min((w > 0 ? bok + (start - bok) * w : bok - (stop - bok) * w) * sk, d * sk / 0.13) / (d || 1);
    S.ax += (dx * A - S.ax) * f; S.az += (dz * A - S.az) * f; S.vx += S.ax * h; S.vz += S.az * h;
  }
  return S;
}
// tor na najbliższe chwile T (rosnąco, w sekundach): przesunięcie i prędkość w tych chwilach
const _s = {}; export function tor(S, cx, cz, T, sk, out) { _s.vx = S.vx; _s.vz = S.vz; _s.ax = S.ax || 0; _s.az = S.az || 0; let t = 0, x = 0, z = 0; for (let j = 0; j < T.length; j++) { const o = out[j] ||= {}; while (t < T[j] - 1e-6) { const h = Math.min(0.0334, T[j] - t), vx = _s.vx, vz = _s.vz; rozped(_s, cx, cz, h, sk); x += (vx + _s.vx) / 2 * h; z += (vz + _s.vz) / 2 * h; t += h; } o.x = x; o.z = z; o.vx = _s.vx; o.vz = _s.vz; } return out; }
