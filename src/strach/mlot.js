import * as THREE from 'three';
import { V, clamp, rnd, gl, lerp } from '../matma.js';
import { materialS } from './swiat.js';
// Młot na wahadle. Oś wisi wysoko nad sufitem, obuch przelatuje nisko w poprzek pokoju: wpada przez jedną ścianę boczną, wypada przez drugą,
// a trzonek pruje sufit. Każdy zamach idzie bliżej widza, ostatni trafia w niego. Poza pokojem jest tylko czerń.
const _a = V(), _b = V(), _v = V(), DL = 7.2, NISKO = 0.78, KAT = 1.02, POL = 2.35, T0 = 6.0, N = 6, R = 0.36, PD = 0.56;

export class Mlot {
  constructor(scene, cien) {
    const g = this.g = new THREE.Group(); g.visible = false; scene.add(g); this.poz = V(); this.v = V();
    const stal = materialS({ kolor: 0x54575c, sz: 0.34, side: THREE.FrontSide, frag: '{ float n = texture2D(szum, vO.xy * 1.3 + vO.z * 0.7).r, r = texture2D(szum, vO.zy * 0.33 + vO.x).g, k = texture2D(szum, vO.yz * 5.0).b; a *= 0.5 + 0.75 * n; a = mix(a, vec3(0.30, 0.13, 0.06), smoothstep(0.5, 0.8, r) * 0.75); a *= 0.8 + 0.4 * k; }' });
    const ciemna = materialS({ kolor: 0x1d1c1b, sz: 0.6, side: THREE.FrontSide, frag: '{ a *= 0.6 + 0.8 * texture2D(szum, vO.xy * 2.0 + vO.z).r; }' });
    const M = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; g.add(o); cien.dodaj(o); return o; };
    // obuch: ośmiokątny kloc wzdłuż kierunku lotu, na końcach grubsze obręcze i wklęsłe od uderzeń lica
    M(new THREE.CylinderGeometry(R, R, 2 * PD, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), stal).position.y = -DL;
    for (const s of [-1, 1]) { M(new THREE.CylinderGeometry(R + 0.045, R + 0.045, 0.16, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), ciemna).position.set(0, -DL, s * (PD - 0.1)); M(new THREE.CylinderGeometry(R * 0.86, R * 0.95, 0.05, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), ciemna).position.set(0, -DL, s * (PD + 0.02)); }
    // trzonek: stalowa belka z nitowanymi nakładkami, u góry ginie w ciemności
    M(new THREE.BoxGeometry(0.15, DL - R + 0.1, 0.11).translate(0, -(DL - R + 0.1) / 2, 0), ciemna); M(new THREE.BoxGeometry(0.24, 0.5, 0.2).translate(0, -DL + R + 0.2, 0), stal);
    for (let y = 0.9; y < DL - 1; y += 1.15) M(new THREE.BoxGeometry(0.19, 0.09, 0.15).translate(0, -y, 0), stal);
  }
  zero() { this.g.visible = false; }
  // oś w (x, NISKO + DL, z), wychylenie k w płaszczyźnie YZ; pr: prędkość kątowa
  ustaw(x, z, k, pr) { const g = this.g; g.position.set(x, NISKO + DL, z); g.rotation.set(-k, 0, 0); g.visible = true; g.updateMatrixWorld(true); this.poz.set(x, NISKO + DL - DL * Math.cos(k), z + DL * Math.sin(k)); this.v.set(0, DL * Math.sin(k) * pr, DL * Math.cos(k) * pr); }
}

export const MLOT = {
  w_mlot() { const { P, glowa: G } = this; this.mK = { x0: P.x1 + 0.03, x1: G.x + 0.9, gx: G.x, oz: G.z, tr: new Set(), ost: -1 }; this.kapsMl ||= P.kapsula(R, PD - R * 0.5); this.ml.zero(); this.nb.visible = false; },
  k_mlot(dt, u) {
    const { dzw, P, glowa: G, ml } = this, m = this.mK, H = P.H, j = this.wlaczone(u, 99, [[1.4, 0.12, 0.5], [2.9, 0.2, 0.7], [4.1, 0.12, 0.5]]), kk = (u - T0) / POL;
    // zapowiedź: coś ciężkiego skrzypi nad sufitem i za ścianą, z góry sypie się kurz
    this.raz('s1', 1.2, () => { dzw.graj('zgrzyt', _a.set(m.x0 - 1, H + 2, m.oz - 5), 0.7, { tempo: 0.55, ref: 5 }); this.wibracja(0.3, 300); for (let i = 0; i < 5; i++) this.kurz(m.x0 - rnd(0.2, 1.4), H - 0.05, rnd(P.z0 + 0.4, P.z1 - 0.4), 2, 0.14); });
    this.raz('s2', 3.2, () => { dzw.graj('skrzyp', _a.set(m.x0 - 1, H + 2, m.oz - 5), 0.9, { tempo: 0.5, ref: 5 }); dzw.graj('wrota', _a.set(m.x0, 2, P.z0 - 3), 0.5, { tempo: 0.7, ref: 5 }); this.wibracja(0.4, 400); });
    dzw.petla('dron', 0.4); dzw.petla('serce', clamp(0.25 + 0.12 * (kk + 1), 0, 1), null, 1.2 + 0.08 * clamp(kk, 0, N));
    if (kk > N - 0.045) {      // ostatni zamach: obuch dochodzi do widza i w tej chwili gaśnie wszystko
      this.mrok = 1; this.raz('trafil', 0, () => { m.tK = u; ml.zero(); this.kapsMl.rb.setTranslation({ x: 0, y: -30, z: 0 }, false); dzw.graj('huk', null, 1.5, { rozrzut: 0 }); dzw.graj('zgniot', null, 1, { rozrzut: 0 }); this.wibracja(1, 900); dzw.petla('serce', 0); dzw.petla('dron', 0); });
      if (u > m.tK + 2.3) return this.dalej(); this.sufitowe(0); return;
    }
    if (kk >= -0.8) {
      const X = (i) => (i >= N ? m.gx : lerp(m.x0, m.x1, clamp(i, 0, N - 1) / (N - 1))), i0 = Math.floor(kk), f = kk - i0, x = lerp(X(i0), X(i0 + 1), gl((f - 0.3) / 0.4)), k = kk < -0.5 ? -KAT : KAT * Math.sin(Math.PI * kk), pr = kk < -0.5 ? 0 : KAT * Math.PI / POL * Math.cos(Math.PI * kk), nr = Math.round(kk);
      if (kk > N - 0.5) m.gx += (G.x - m.gx) * Math.min(1, dt * 3);
      const p0 = _b.copy(ml.poz), pierw = !ml.g.visible; ml.ustaw(x, m.oz + (kk > N - 0.5 ? (G.z - m.oz) * gl((kk - N + 0.5) / 0.3) : 0), k, pr); if (pierw) p0.copy(ml.poz);
      const p = ml.poz, v = ml.v, sz = v.length(), wPokoju = p.z > P.z0 - 0.9 && p.z < P.z1 + 0.9 && p.y < H + 1.2; _a.copy(v).normalize(); this.kapsMl.ustaw(_v.copy(p).addScaledVector(_a, -(PD - R * 0.5)), _a.multiplyScalar(PD - R * 0.5).add(p));
      // styk: obuch i trzonek odrywają wszystko, czego dotkną; w murze i w suficie zostaje wyrwa szersza od samego obucha
      const tr = m.tr; tr.clear(); let nS = 0, nM = 0, gdzie = null; const zbierz = (b) => { if (!b.wolne && !b.ukryte && !b.trzymany) tr.add(b); };
      if (wPokoju) { const n = Math.max(1, Math.ceil(p.distanceTo(p0) / 0.3)); for (let i = 1; i <= n; i++) P.wKuli(_a.lerpVectors(p0, p, i / n), R + 0.22, zbierz); }
      { const c = Math.cos(k), s = Math.sin(k), y0 = NISKO + DL; for (let d = DL - 0.7; d > 0.5; d -= 0.45) { const y = y0 - d * c; if (y > H + 0.35) break; const z = m.oz + d * s; if (z < P.z0 - 0.3 || z > P.z1 + 0.3) continue; P.wKuli(_a.set(x, y, z), 0.17, zbierz); } }
      for (const b of tr) { const mur = !!b.pole; if (P.odczep(b, V(rnd(-1.2, 1.2) - (mur ? (b.p.x > P.x1 - 0.3 ? rnd(1.5, 4) : 0) : 0.8), Math.abs(v.y) * 0.3 + rnd(0.3, mur ? 1.6 : 2.6), v.z * (mur ? 0.55 : 0.75) + rnd(-0.6, 0.6)))) { gdzie = b.p; if (mur) { nS++; if (nS < 4) this.kurz(b.p.x, b.p.y, b.p.z, 3, 0.3); } else nM++; } }
      if (nS) { P.podparcie(); dzw.graj('gruz', gdzie, rnd(0.8, 1.1), { ref: 4, przerwa: 0.12 }); dzw.graj('huk', gdzie, 0.9 + 0.08 * nr, { ref: 5, przerwa: 0.35, tempo: rnd(0.75, 0.95) }); this.wibracja(0.55 + 0.07 * nr, 160); }
      if (nM) { dzw.graj('drewno', gdzie, rnd(0.8, 1.1), { ref: 4, przerwa: 0.18, tempo: rnd(0.7, 1) }); this.wibracja(0.5, 120); }
      // świst przy każdym przelocie, coraz bliższy; w skrajnym położeniu skrzypi oś
      if (nr !== m.ost && kk > nr - 0.3 && nr >= 0) { m.ost = nr; dzw.graj('swist', _a.set(x, 1, m.oz), 0.7 + 0.1 * nr, { tempo: 0.5, ref: 3 + 0.5 * nr }); } if (Math.abs(f - 0.5) < 0.03 && kk > 0) this.raz('sk' + i0, 0, () => dzw.graj('zgrzyt', _a.set(x, H + 3, m.oz), 0.5, { tempo: 0.6, ref: 5 }));
      if (wPokoju && sz > 4 && Math.hypot(p.x - G.x, p.z - G.z) < 2.2) this.wibracja(0.35, 60);
    }
    this.sufitowe(0.8 * j);
  },
};
