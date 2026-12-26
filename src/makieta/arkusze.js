// Makieta składa się z czterech arkuszy 1000 × 1580 m przyciętych do jednego zarysu. Wszędzie obowiązuje wspólny układ: metry, x wschód, z południe, zero w starym mieście.
export const SX = 1000, SZ = 1580, SRODKI = [[0, 0], [1000, 0], [1000, -1580], [2000, -1420]], KAT = ['./assets/makieta/', './assets/makieta/1/', './assets/makieta/2/', './assets/makieta/3/'];
export const O = { zarys: [], kadry: [], brzeg: [], trasy: [] };      // obrys.json
export const wPol = (P, x, z) => { let w = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w; };
export async function wczytajObrys() { Object.assign(O, await (await fetch(KAT[0] + 'obrys.json')).json()); }
export function ktory(x, z) {      // numer arkusza albo -1 poza makietą
  if (x >= -500 && x <= 500 && z >= -790 && z <= 790) return 0; if (x < 500 || x > 2300 || z < -2110 || z > 440) return -1; for (let i = 1; i < 4; i++) { const [a, b] = SRODKI[i]; if (Math.abs(x - a) <= 500 && Math.abs(z - b) <= 790 && wPol(O.kadry[i], x, z)) return i; } return -1;
}
const zak = (x, a, b) => Math.max(a, Math.min(b, x));
export function wysokosc(H, [ax, az]) { const n = H[0].length - 1, m = H.length - 1, kr = SX / n; return (x, z) => { const u = zak((x - ax + 500) / kr, 0, n - 0.001), v = zak((z - az + 790) / kr, 0, m - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return a >= b ? H[j][i] + a * (H[j][i + 1] - H[j][i]) + b * (H[j + 1][i + 1] - H[j][i + 1]) : H[j][i] + b * (H[j + 1][i] - H[j][i]) + a * (H[j + 1][i + 1] - H[j + 1][i]); }; }
