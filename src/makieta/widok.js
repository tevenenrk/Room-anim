// Co widać z danego miejsca. Dookoła patrzącego liczony jest horyzont z pełnych murów (zaslona.webp, komórki 2 m, mury zwężone o 2 m, żeby wynik był pewny także po małym kroku),
// a potem każdy kafel, drzewo czy ławka pyta tylko, czy wystaje ponad ten horyzont. Czego nie widać, tego karta nie dostaje.
const N = 512, R = []; { let r = 2; while (r < 760) { R.push(r); r += r < 70 ? 2 : r < 240 ? 4 : 8; } } const K = R.length, KR = new Uint8Array(800); for (let i = 0, k = 0; i < 800; i++) { while (k < K && R[k] < i) k++; KR[i] = k; }      // KR: ile promieni mieści się przed odległością i
const CO = Float32Array.from({ length: N }, (_, i) => Math.cos(i / N * 6.283185307)), SI = Float32Array.from({ length: N }, (_, i) => Math.sin(i / N * 6.283185307));
export class Widok {
  constructor(o, X, Z) {      // o: { data, width, height } co 2 m, X, Z: róg w metrach
    const w = this.w = o.width, h = this.h = o.height, D = o.data, A = new Uint8Array(w * h); this.X = X; this.Z = Z; for (let i = 0; i < w * h; i++) A[i] = D[i * 4];
    const B = this.M = new Float32Array(w * h); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { let m = 255; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) m = Math.min(m, A[(j + q) * w + i + p]); B[j * w + i] = m * 0.4; }
    this.H = new Float32Array(N * (K + 1)); this.wl = false; this.x = this.y = this.z = 0;
  }
  licz(o, wl = true) {      // o: oko; wl = false: wszystko uznaj za widoczne (wysoko nad miastem)
    this.wl = wl; this.x = o.x; this.y = o.y; this.z = o.z; if (!wl) return; const { H, M, w, h } = this, x = (o.x - this.X) / 2, z = (o.z - this.Z) / 2;
    for (let a = 0; a < N; a++) { const c = CO[a] / 2, s = SI[a] / 2, b = a * (K + 1); let t = -9; H[b] = -9; for (let k = 0; k < K; k++) { const r = R[k], i = (x + c * r) | 0, j = (z + s * r) | 0; if (i > 0 && j > 0 && i < w && j < h) { const y = M[j * w + i]; if (y > 0) { const q = (y - o.y) / (r + 1.5); if (q > t) t = q; } } H[b + k + 1] = t; } }
  }
  // czy widać walec: środek, promień, najwyższy punkt
  widac(x, z, r, y) {
    if (!this.wl) return true; const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < r + 5) return true; const b = Math.min(799, d - r) | 0, k = KR[b], dy = y - this.y, t = dy > 0 ? dy / (d - r) : dy / (d + r), a = Math.atan2(dz, dx) / 6.283185307 * N, e = Math.asin(Math.min(1, r / d)) / 6.283185307 * N + 1, { H } = this;
    for (let i = Math.floor(a - e); i <= a + e; i++) if (H[(((i % N) + N) % N) * (K + 1) + k] < t) return true; return false;
  }
}
// Stożek patrzenia: czy kula może być w kadrze
export const wStozku = (o, kier, kat, x, y, z, r) => { const dx = x - o.x, dy = y - o.y, dz = z - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d <= r + 1) return true; const g = kat + 0.14 + Math.asin(Math.min(1, r / d)); return g >= 3.14 || dx * kier.x + dy * kier.y + dz * kier.z > Math.cos(g) * d; };
