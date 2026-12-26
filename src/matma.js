import * as THREE from 'three';
// Drobna matematyka wspólna dla ruchu, fizyki i scenariusza.
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = () => new THREE.Quaternion();
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const gl = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };          // gładki start i koniec
export const zak = (a, b, x) => gl((x - a) / (b - a));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
// gładki szum w czasie, −1..1 (drgania, oddech, niepokój)
export const szum1 = (t, k = 0) => (Math.sin(t * 1.0 + k * 1.7) + Math.sin(t * 2.17 + k * 3.1) * 0.6 + Math.sin(t * 3.73 + k * 5.3) * 0.35) / 1.95;

// Sprężyna drugiego rzędu: f – częstotliwość [Hz], z – tłumienie (1 = bez kołysania). Stabilna przy każdym kroku czasu.
export class Sprezyna {
  constructor(x = 0, f = 2, z = 1) { this.x = this.c = x; this.v = 0; this.f = f; this.z = z; }
  krok(dt, cel = this.c, f = this.f, z = this.z) { this.c = cel; const w = 2 * Math.PI * f, a = 1 + 2 * dt * z * w, b = dt * w * w, d = 1 / (a + dt * b); this.v = (this.v + b * (cel - this.x)) * d; this.x += this.v * dt; return this.x; }
  ustaw(x) { this.x = this.c = x; this.v = 0; }
}
export class SprezynaV {
  constructor(x = V(), f = 2, z = 1) { this.x = x.clone(); this.c = x.clone(); this.v = V(); this.f = f; this.z = z; }
  krok(dt, cel = this.c, f = this.f, z = this.z) { this.c.copy(cel); const w = 2 * Math.PI * f, a = 1 + 2 * dt * z * w, b = dt * w * w, d = 1 / (a + dt * b); for (const k of ['x', 'y', 'z']) { this.v[k] = (this.v[k] + b * (cel[k] - this.x[k])) * d; this.x[k] += this.v[k] * dt; } return this.x; }
  ustaw(x) { this.x.copy(x); this.c.copy(x); this.v.set(0, 0, 0); }
}
// klatki kluczowe [[t, wartość], …] z łagodnym przejściem (Catmull–Rom bez przestrzeleń)
export function klatki(K, t) {
  if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] <= t) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, s = (b - a) / h, m = (j) => { if (j <= 0 || j >= n - 1) return 0; const l = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), p = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return l * p <= 0 ? 0 : (2 * l * p) / (l + p); }, m0 = m(i) * h, m1 = m(i + 1) * h, u2 = u * u, u3 = u2 * u; void s;
  return a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (-2 * u3 + 3 * u2) + m1 * (u3 - u2);
}
// zgięcie dwóch odcinków: staw środkowy między a i c; c zostaje przysunięte, gdy jest poza zasięgiem
const _d = V(), _p = V();
// Przy samym wyproście noga nie „strzela”: zgięcie maleje łagodnie, a odcinki wydłużają się najwyżej o parę procent.
export function staw(out, a, c, L1, L2, biegun) {
  _d.copy(c).sub(a); let D = _d.length() || 1e-5; _d.divideScalar(D); { const L = L1 + L2, ds = L * 0.95, z = L - ds; if (D > ds) { const s = Math.min(1.045, D / (ds + z * (1 - Math.exp((ds - D) / z)))); L1 *= s; L2 *= s; } } const mx = (L1 + L2) * 0.998, mn = Math.abs(L1 - L2) + 0.03; if (D > mx || D < mn) { D = clamp(D, mn, mx); c.copy(a).addScaledVector(_d, D); }
  const x = (D * D + L1 * L1 - L2 * L2) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); _p.copy(biegun).addScaledVector(_d, -biegun.dot(_d)); if (_p.lengthSq() < 1e-6) _p.set(0, 1, 0); _p.normalize(); return out.copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
}
// obrót przenoszący układ (kierunek d0, bok b0) na (d1, b1)
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _u = V(), _w = V(), _s = V();
const baza = (m, d, b) => { _w.copy(d).normalize(); _s.copy(b).addScaledVector(_w, -b.dot(_w)).normalize(); _u.crossVectors(_w, _s); return m.makeBasis(_s, _u, _w); };
export function obrotMiedzy(out, d0, b0, d1, b1) { baza(_m, d0, b0).transpose(); baza(_m2, d1, b1).multiply(_m); return out.setFromRotationMatrix(_m2); }
