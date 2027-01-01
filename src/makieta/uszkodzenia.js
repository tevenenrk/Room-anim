import * as THREE from 'three';
import { UST } from './ustawienia.js';
import { J } from '../jezyk.js';

// Wytrzymałość auta gracza: każde mocne zderzenie i trafienie ją zmniejsza. Najpierw dymi, potem słabnie, szarpie i ściąga na bok, a na końcu silnik staje.
// W „Rozwałce” auto z zerem zapala się i po chwili wybucha. Nowe auto albo cudze auto zaczyna od siebie.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), los = Math.random, zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), _a = V();
export class Uszkodzenia {
  constructor(E, { wysiadz }) { this.E = E; this.wysiadz = wysiadz; this.odU = 9; this.dym = 0; this.t = 0; this.og = 0; }
  get w() { return this.E.woz; }
  zderzenie(v) { if (v < 3.2 || this.odU < 0.22) return; this.odU = 0; this.ran(1.15 * (v - 3) ** 1.25); }
  ran(ile) {
    const w = this.w; if (!w?.stan || w.spal || w.zyc <= 0) return; const b = w.zyc; w.zyc = Math.max(0, b - ile); const mow = (pl, en) => this.E.podpowiedz(J(pl, en), 5500), dot = this.E.dotyk, nowe = dot ? [' Nowe auto: „Przywołaj auto”.', ' New car: “Call the car”.'] : [' Nowe auto: klawisz J.', ' New car: the J key.'];
    if (w.zyc <= 0) { this.og = 0; if (this.roz && w.w) mow('Auto płonie i zaraz wybuchnie. Wysiadaj!', 'The car is on fire and about to explode. Get out!'); else mow('Silnik padł.' + nowe[0], 'The engine has died.' + nowe[1]); } else if (!w.w) return; else if (b >= 35 && w.zyc < 35) mow('Auto ledwo jedzie i ściąga na bok.' + nowe[0], 'The car can barely move and pulls to one side.' + nowe[1]); else if (b >= 60 && w.zyc < 60) mow('Spod maski idzie dym. Jeszcze kilka zderzeń i auto stanie.', 'Smoke is coming from under the bonnet. A few more crashes and the car will stop.');
  }
  get roz() { return UST.tryb === 'rozwalka'; }
  // co zostaje z gazu i skrętu
  ster(gaz, skret, v) { const z = this.w.zyc; if (z >= 60) return [gaz, skret]; if (z <= 0) return [0, skret]; const s = 1 - z / 60, rw = z < 35 && Math.sin(this.t * 7.3) + Math.sin(this.t * 11.9) > 1.05 ? 0.15 : 1; return [gaz > 0 ? gaz * (1 - 0.55 * s) * rw : gaz, zak(skret + (z < 35 ? 0.11 : 0.04) * s * zak(Math.abs(v) / 8) * (this.str ??= los() < 0.5 ? -1 : 1), -1, 1)]; }
  krok(dt) {
    this.odU += dt; this.t += dt; const w = this.w, { bron, okoM } = this.E; if (!w?.stan || !bron) return; const z = w.zyc; if (z >= 60 && !w.spal) { this.og = 0; return; } const A = w.A, s = Math.sin(A.kurs), c = Math.cos(A.kurs), pali = w.spal ? w.spalT < 24 : z <= 0 && this.roz; if (w.spal && (w.spalT += dt) > 45) return;
    if (pali && !w.spal) { this.og += dt; if (this.og > 6.5) { this.wybuch(); return; } } if (A.p.distanceToSquared(okoM) > 22500 || (this.dym -= dt) > 0) return; this.dym = (pali ? 0.08 : z < 35 ? 0.12 : 0.26) * (bron.fx.malo ? 1.5 : 1); _a.set(A.p.x - s * 1.45 + (los() - 0.5) * 0.7, A.p.y + 0.95, A.p.z - c * 1.45 + (los() - 0.5) * 0.7);
    if (pali) bron.fx.pozar(_a, 1); else bron.fx.dym(_a, V(A.b.vx * 0.25, 1.1, A.b.vz * 0.25), 1.2 + los() * 0.8, 0.14, 0.7 + los() * 0.5, z < 35 ? [0.10, 0.10, 0.105] : [0.45, 0.45, 0.46], z < 35 ? 0.42 : 0.22, { g: -0.7, op: 1.2 });
  }
  wybuch() { const w = this.w, { bron } = this.E, A = w.A, p = V(A.p.x, A.p.y + 0.6, A.p.z), wsr = w.w; w.spal = true; w.spalT = 0; w.zyc = 0; if (wsr) this.wysiadz(); w.lakier([0.05, 0.05, 0.05]); for (const [x, z] of [[0, -1.9], [0.8, -0.6], [-0.8, 0.5], [0.2, 1.9]]) { const c = Math.cos(A.kurs), s = Math.sin(A.kurs), wx = c * x + s * z, wz = -s * x + c * z, l = Math.hypot(wx, wz); A.wgniec(A.p.x + wx, A.p.z + wz, -wx / l, -wz / l, 14); } bron.fala(p, 8, w); if (wsr) this.E.bojka()?.zran(70, los() - 0.5, los() - 0.5, true); }
}
