import * as THREE from 'three';
import { V, Q, clamp, lerp, gl, wrap, rnd, Sprezyna, szum1 } from '../matma.js';
import { Gromada } from './postac.js';

// Krasnoludki: chód, machanie, młotki, wiosła. Każdy ma swój rytm, wzrost i kolory; czapka i broda kołyszą się na sprężynach.
export const WZR = 0.30; const PI = Math.PI;
const CZ = [0xb01818, 0xc23a12, 0x9c1430, 0x1f5a2a, 0xb8860f, 0xa81c1c, 0x1d4a7c, 0xc04a18, 0x8a1a4a], PL = [0x28508c, 0x2f6a34, 0x7a3a20, 0x6a2a6a, 0x8c2020, 0x2a6a6a, 0x8a6a1a, 0x3a4a80, 0x4a7030], BR = [0xffffff, 0xd8d0c4, 0xc08a4a, 0xf4efe6, 0x8a5a34, 0xffffff, 0xe0b070, 0xc9c4bc, 0xa8603a];
const lin = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
export class Krasnale {
  constructor(gltf, N = 9) { this.gr = new Gromada(gltf, N, { gran: 0.6, meszek: 0.7 }); this.o = this.gr.o; this.o.forEach((o, i) => { o.nr = i; o.kol[0].copy(lin(CZ[i % 9], 1.5)); o.kol[1].copy(lin(PL[i % 9], 1.5)); o.kol[2].copy(lin(BR[i % 9])); o.wz = WZR * [1, 0.93, 1.05, 0.9, 0.98, 1.08, 0.88, 0.96, 1.02][i % 9]; o.faza = i * 0.37; o.skala = o.wz; o.widac = false; o.a = {}; o.yaw = 0; o.v = 0; o.gest = null; o.gt = 0; o.cz = [new Sprezyna(0, 2.4, 0.22), new Sprezyna(0, 2.0, 0.2)]; o.br = new Sprezyna(0, 2.8, 0.3); o.gY = new Sprezyna(0, 1.8, 0.9); o.gP = new Sprezyna(0, 1.8, 0.9); o.pp = V(); o.lad = 0; }); }
  schowaj() { for (const o of this.o) { o.widac = false; o.gest = null; o.sx = o.sy = 1; o.przyklej = null; o.niesie = 0; } this.gr.zapisz(); }
  gest(o, n, czas = 2) { o.gest = n; o.gt = 0; o.gc = czas; }
  // poza jednego krasnoludka: v – prędkość (wysokości ciała na sekundę), patrz – punkt, na który patrzy
  poza(o, dt, { v = 0, patrz = null } = {}) {
    o.zero(); const K = o.K, a = (n) => K[n].o; o.v += (v - o.v) * Math.min(1, dt * 8); const w = o.v / o.wz, ruch = clamp(w / 1.2); o.faza += dt * w * 0.62; const f = o.faza * 2 * PI, s = Math.sin(f), c = Math.cos(f), t = (o.czas = (o.czas || o.nr * 1.7) + dt), od = Math.sin(t * 1.9 + o.nr);
    // nogi: krótkie, energiczne kroki
    const A = 0.62 * ruch; for (const [l, z] of [['L', 1], ['P', -1]]) { const sf = Math.sin(f * 1 + (z > 0 ? 0 : PI)), cf = Math.cos(f + (z > 0 ? 0 : PI)); a('udo' + l)[0] = -sf * A; a('lydka' + l)[0] = Math.max(0, cf) * 1.05 * A + 0.06 * ruch; a('stopa' + l)[0] = clamp(sf * A * 0.7 - Math.max(0, cf) * 0.3 * A, -0.5, 0.6); }
    K.biodra.d.y = (Math.abs(c) * 0.020 - 0.016) * ruch + od * 0.0025; K.biodra.d.x = s * 0.012 * ruch; a('biodra')[2] = -s * 0.07 * ruch; a('biodra')[1] = s * 0.12 * ruch; a('klatka')[1] = -s * 0.26 * ruch; a('klatka')[0] = 0.07 * ruch + od * 0.012; a('klatka')[2] = s * 0.05 * ruch;
    // ręce opuszczone wzdłuż boków, machają przy marszu
    for (const [l, z] of [['L', 1], ['P', -1]]) { const m = Math.sin(f + (z > 0 ? 0 : PI)); a('ramie' + l)[2] = -z * (0.42 - 0.02 * od); a('ramie' + l)[0] = m * 0.75 * ruch; a('przedramie' + l)[0] = -0.25 - 0.55 * ruch; a('przedramie' + l)[2] = -z * 0.10; }
    // głowa patrzy na cel
    let gy = Math.sin(t * 0.43 + o.nr * 2) * 0.35, gp = 0; if (patrz) { const dx = patrz.x - o.poz.x, dz = patrz.z - o.poz.z, d = Math.hypot(dx, dz); gy = clamp(wrap(Math.atan2(dx, dz) - o.yaw), -1.25, 1.25); gp = clamp(-Math.atan2(patrz.y - o.poz.y - o.wz * 0.56, d), -0.95, 0.5); } gy = o.gY.krok(dt, gy); gp = o.gP.krok(dt, gp); a('glowa')[1] = gy * 0.72; a('glowa')[0] = gp * 0.72 + 0.03 * Math.sin(f * 2) * ruch; a('klatka')[1] += gy * 0.28; a('klatka')[0] += gp * 0.22;
    if (o.gest) { o.gt += dt; const g = GESTY[o.gest]; g?.(o, a, K, o.gt, Math.min(gl(o.gt / 0.25), o.gc > 90 ? 1 : gl((o.gc - o.gt) / 0.3)), t); if (o.gt > o.gc) o.gest = null; }
    // czapka i broda: bezwładność
    const pr = o._pv || (o._pv = V()), dv = dt > 0 ? (o.v - pr.x) / dt : 0; pr.x = o.v; const dy = dt > 0 ? wrap(o.yaw - (o._py ?? o.yaw)) / dt : 0; o._py = o.yaw; const kl = Math.sin(f * 2) * 0.16 * ruch + a('klatka')[0] * 0.3; o.cz[0].krok(dt, clamp(-dv * 0.25 + kl, -0.6, 0.6)); o.cz[1].krok(dt, clamp(-dy * 0.12 + s * 0.12 * ruch, -0.6, 0.6)); for (const [n, q] of [['czapka1', 0.35], ['czapka2', 0.7], ['czapka3', 1.0]]) { a(n)[0] += o.cz[0].x * q; a(n)[2] += o.cz[1].x * q; } a('broda1')[0] = -0.4 * gp + o.br.krok(dt, Math.sin(f * 2) * 0.08 * ruch); a('broda2')[0] = o.br.x * 1.5;
    // przyklęk i rozciągnięcie przy podskoku
    o.q.setFromAxisAngle(Yo, o.yaw); if (o.przech) o.q.multiply(_q.setFromAxisAngle(Zo, o.przech)); if (o.pad) o.q.multiply(_q.setFromAxisAngle(Xo, o.pad)); o.licz();
  }
}
const Yo = V(0, 1, 0), Zo = V(0, 0, 1), Xo = V(1, 0, 0), _q = Q();
// s – siła gestu 0…1 (łagodne wejście i wyjście)
const GESTY = {
  macha(o, a, K, t, s) { a('ramieP')[2] = lerp(a('ramieP')[2], -1.85, s); a('ramieP')[0] = lerp(a('ramieP')[0], -0.15, s); a('przedramieP')[2] = s * (-0.35 + 0.45 * Math.sin(t * 11)); a('przedramieP')[0] = 0; a('klatka')[2] += s * 0.06 * Math.sin(t * 11); },
  oburacz(o, a, K, t, s) { for (const [l, z] of [['L', 1], ['P', -1]]) { a('ramie' + l)[2] = lerp(a('ramie' + l)[2], z * 1.9, s); a('przedramie' + l)[2] = z * s * (0.3 + 0.35 * Math.sin(t * 10 + z)); a('przedramie' + l)[0] = 0; } K.biodra.d.y += s * 0.09 * Math.abs(Math.sin(t * 5)); a('udoL')[0] += -0.3 * s * Math.abs(Math.sin(t * 5)); },
  salut(o, a, K, t, s) { a('ramieP')[2] = lerp(a('ramieP')[2], -1.0, s); a('ramieP')[0] = lerp(a('ramieP')[0], -0.5, s); a('przedramieP')[2] = -1.55 * s; a('przedramieP')[0] = -0.75 * s; a('klatka')[0] -= 0.08 * s; },
  mlotek(o, a, K, t, s) { const f = ((t * 2.1 + o.nr * 0.31) % 1), u = f < 0.6 ? gl(f / 0.6) : 1 - gl((f - 0.6) / 0.16); o.uderz = f > 0.70 && (o._pf ?? 1) <= 0.70; o._pf = f; a('ramieP')[0] = lerp(a('ramieP')[0], -0.75 - 1.35 * u, s); a('ramieP')[2] = lerp(a('ramieP')[2], 0.20, s); a('przedramieP')[0] = s * (-0.35 - 0.9 * u); a('ramieL')[0] = lerp(a('ramieL')[0], -1.15, s); a('ramieL')[2] = lerp(a('ramieL')[2], -0.35, s); a('przedramieL')[0] = -0.35 * s; a('klatka')[0] += s * (0.12 - 0.16 * u); a('klatka')[1] += s * 0.14 * u; },
  dyryguje(o, a, K, t, s) { const m = Math.sin(t * 7.2), n = Math.sin(t * 3.6); a('ramieP')[0] = lerp(a('ramieP')[0], -1.3 + 0.45 * m, s); a('ramieP')[2] = lerp(a('ramieP')[2], -0.35 + 0.4 * n, s); a('przedramieP')[0] = -0.4 * s; a('ramieL')[0] = lerp(a('ramieL')[0], -1.0 - 0.4 * m, s); a('ramieL')[2] = lerp(a('ramieL')[2], 0.35 + 0.35 * n, s); a('przedramieL')[0] = -0.5 * s; K.biodra.d.y += 0.012 * s * Math.abs(m); },
  niesie(o, a, K, t, s) { for (const [l, z] of [['L', 1], ['P', -1]]) { a('ramie' + l)[2] = lerp(a('ramie' + l)[2], z * 0.55, s); a('ramie' + l)[0] = lerp(a('ramie' + l)[0], -2.75, s); a('przedramie' + l)[0] = -0.25 * s; a('przedramie' + l)[2] = 0; } },
  lapieSie(o, a, K, t, s) { for (const [l, z] of [['L', 1], ['P', -1]]) { a('ramie' + l)[2] = lerp(a('ramie' + l)[2], -z * 0.1, s); a('ramie' + l)[0] = lerp(a('ramie' + l)[0], -2.35, s); a('przedramie' + l)[2] = -z * 1.1 * s; a('przedramie' + l)[0] = -0.6 * s; } a('glowa')[2] += 0.16 * s * Math.sin(t * 6); a('klatka')[0] -= 0.05 * s; },
  smieje(o, a, K, t, s) { a('ramieP')[0] = lerp(a('ramieP')[0], -0.5, s); a('ramieP')[2] = lerp(a('ramieP')[2], 0.4, s); a('ramieL')[0] = lerp(a('ramieL')[0], -0.5, s); a('ramieL')[2] = lerp(a('ramieL')[2], -0.4, s); a('przedramieP')[0] = a('przedramieL')[0] = -1.3 * s; a('klatka')[0] += s * (-0.12 + 0.05 * Math.sin(t * 19)); a('glowa')[0] -= 0.25 * s; K.klatka.d.y += 0.006 * s * Math.sin(t * 19); },
  siedzi(o, a, K, t, s) { for (const [l, z] of [['L', 1], ['P', -1]]) { a('udo' + l)[0] = -1.45 * s; a('udo' + l)[1] = z * 0.22 * s; a('lydka' + l)[0] = (o.dynda ? 1.25 + 0.3 * Math.sin(t * 2.3 + z * 1.4 + o.nr) : 0.25) * s; a('stopa' + l)[0] = 0; } K.biodra.d.y = -0.06 * s; },
  wiosluje(o, a, K, t, s) { GESTY.siedzi(o, a, K, t, s); const f = t * 2.6, u = Math.sin(f), w = Math.cos(f); a('klatka')[0] = s * (0.05 - 0.30 * u); for (const [l, z] of [['L', 1], ['P', -1]]) { a('ramie' + l)[0] = lerp(a('ramie' + l)[0], -1.05 - 0.35 * u, s); a('ramie' + l)[2] = lerp(a('ramie' + l)[2], -z * 0.15 + 0.12 * w * z, s); a('przedramie' + l)[0] = s * (-0.55 + 0.5 * u); } },
  trzyma(o, a, K, t, s) { a('ramieP')[0] = lerp(a('ramieP')[0], -1.15 + 0.05 * Math.sin(t * 2), s); a('ramieP')[2] = lerp(a('ramieP')[2], 0.12, s); a('przedramieP')[0] = -0.55 * s; },
};
