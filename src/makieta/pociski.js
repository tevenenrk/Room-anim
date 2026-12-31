import * as THREE from 'three';

// Pociski w locie. Każdy ma prędkość, traci ją w powietrzu i opada, a broń jest przystrzelana na odległość celu, więc trafia dokładnie tam, gdzie pokazuje celownik.
// Po trafieniu: przebija cienkie rzeczy (szyba, ręka, znak), odbija się od ścian i ziemi pod małym kątem albo zostawia ślad. Bez krwi.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), los = Math.random, G = 9.81, _d = V(), _n = V(), _p = V();
// v: prędkość wylotowa m/s, op: ile prędkości ubywa na metr, lz: wielkość łuski
export const LOT = { pistolet: { v: 380, op: 0.0030, lz: 0.20 }, pm: { v: 420, op: 0.0028, lz: 0.20 }, karabin: { v: 880, op: 0.0011, lz: 0.34 }, dzialko: { v: 820, op: 0.0008, lz: 0.62 } };
const BARWA = { sciana: [0.62, 0.58, 0.52], ziemia: [0.30, 0.28, 0.25] };

export class Pociski {
  constructor(bron) { this.B = bron; this.L = []; }
  wyczysc() { for (const q of this.L) if (q.f) q.f.t = 1e9; this.L.length = 0; }
  // S: wylot, H: punkt celowania, d: kierunek po rozrzucie, znacz: czy widać smugę
  strzel(D, S, H, d, znacz) {
    const l = LOT[D.id], s = Math.min(D.zas, S.distanceTo(H)), v = d.clone().multiplyScalar(l.v), op = l.op; const T = (Math.exp(op * s) - 1) / (op * l.v);      // czas lotu do celu
    v.y += G * T * 0.5; const duze = D.id === 'dzialko', q = { D, op, v0: l.v, v, p: S.clone(), od: S.clone(), s: 0, odb: 0, e: 1, bez: null, f: znacz ? this.B.fx.pocisk(duze ? 0.035 : 0.012, duze ? [7, 3.4, 1.0] : [5, 3.3, 1.5]) : null, dl: duze ? 16 : 8 }; this.L.push(q); return q;
  }
  krok(dt) { for (let i = this.L.length - 1; i >= 0; i--) if (!this.lec(this.L[i], dt)) this.L.splice(i, 1); }
  // jeden pocisk przez dt sekund; false: koniec lotu
  lec(q, dt) {
    let t = dt; for (let k = 0; k < 6 && t > 1e-5; k++) {
      const v = q.v.length(); if (v < 60 || q.s > q.D.zas * 1.25) return this.koniec(q); const d = _d.copy(q.v).divideScalar(v), L = v * t, r = this.B.promien(q.p, d, L, q.D.promien ? 0.25 : 0.02, q.bez), s = r.typ ? r.t : L; q.p.addScaledVector(d, s); q.s += s; t -= s / v; q.v.multiplyScalar(Math.exp(-q.op * s)); q.v.y -= G * s / v; if (q.f) { q.f.b.copy(q.p); const c = Math.min(q.dl, q.p.distanceTo(q.od)); q.f.p.copy(q.p).addScaledVector(d, -c); q.f.t = 0; }
      if (!r.typ) return true; const dd = d.clone(); q.e = (v / q.v0) ** 2 * (q.sila ?? 1); this.B.uderzenie(r, q, q.p.clone(), dd); this.B.ost = r; if (!this.dalej(q, r, dd)) return this.koniec(q);
    } return true;
  }
  koniec(q) { if (q.f) q.f.t = q.f.T - 0.012; return false; }
  // co dzieje się z pociskiem po trafieniu: true, gdy leci dalej
  dalej(q, r, d) {
    if (q.D.promien) return false; const mocny = q.D.id === 'karabin', przez = (k, odch) => { q.sila = (q.sila ?? 1) * k * k; q.v.multiplyScalar(k); const v = q.v.length(); q.v.x += (los() - 0.5) * odch * v; q.v.y += (los() - 0.5) * odch * v; q.v.z += (los() - 0.5) * odch * v; q.bez = r.o; q.p.addScaledVector(d, 0.03); return q.e * k * k > 0.12; };
    if (r.typ === 'czlowiek') return r.cz === 'reka' || r.cz === 'noga' ? przez(mocny ? 0.8 : 0.55, 0.03) : mocny && przez(0.5, 0.08);
    if (r.typ === 'auto' || r.typ === 'woz') return r.kab ? przez(mocny ? 0.8 : 0.6, 0.03) : false;
    if (r.typ === 'rzecz') return mocny ? przez(0.7, 0.04) : false;
    if (!r.n || q.odb > 1) return false; const n = _n.set(r.n.x, r.n.y, r.n.z), c = -d.dot(n); if (c > (r.typ === 'woda' ? 0.16 : 0.27) || c <= 0.004 || los() < 0.15) return false;      // rykoszet tylko przy ostrym kącie
    q.odb++; const vn = q.v.dot(n); q.v.addScaledVector(n, -vn * 1.45); q.v.multiplyScalar(0.52); const v = q.v.length(); for (const k of ['x', 'y', 'z']) q.v[k] += (los() - 0.5) * 0.09 * v; const w = q.v.dot(n); if (w < v * 0.03) q.v.addScaledVector(n, v * 0.03 - w); q.sila = (q.sila ?? 1); q.bez = null; q.p.addScaledVector(n, 0.03); q.od.copy(q.p);
    if (r.typ !== 'woda') { this.B.fx.blask(q.p, 0.06, 0.09, [6, 4, 2]); for (let i = 0; i < 3; i++) this.B.fx.iskra(q.p, q.v.clone().multiplyScalar(0.02 + los() * 0.03).add(V((los() - 0.5) * 3, los() * 3, (los() - 0.5) * 3)), 0.18 + los() * 0.25, 0.008, q.p.y - 2); } this.B.graj('rykoszet', 0.5, 0.8 + los() * 0.5, q.p); return true;
  }
  // ślad na ścianie albo ziemi
  slad(p, r, duzy) { if (r.n && !duzy) this.B.fx.slad(p, r.n, 0.045 + los() * 0.03, BARWA[r.typ === 'ziemia' ? 'ziemia' : 'sciana']); }
  // łuska wylatuje w prawo i trochę do góry; p, k, praw: miejsce, kierunek lufy i prawa strona broni w metrach miasta
  luska(D, p, k, praw) { const rz = this.B.E.rozb(); if (!rz?.luska) return; const v = V().copy(praw).multiplyScalar(1.7 + los() * 0.8).addScaledVector(k, -0.3 - los() * 0.4); v.y += 1.3 + los() * 0.7; rz.luska(_p.copy(p), v, LOT[D.id].lz); if (los() < 0.7) setTimeout(() => this.B.graj('luska', 0.10, 0.85 + los() * 0.4, p), 380 + los() * 160); }
}

// Odcinki ciała: [staw, staw, promień, część, strona]. Trafienie liczone z prawdziwego ułożenia postaci w tej klatce
const ODC = [['glowa', 'glowa', 0.125, 'glowa'], ['szyja', 'brzuch', 0.155, 'tors'], ['ramieL', 'ramieP', 0.10, 'tors'], ['brzuch', 'udoL', 0.135, 'tors'], ['brzuch', 'udoP', 0.135, 'tors'], ['ramieL', 'lokiecL', 0.058, 'reka', 0], ['lokiecL', 'dlonL', 0.050, 'reka', 0], ['ramieP', 'lokiecP', 0.058, 'reka', 1], ['lokiecP', 'dlonP', 0.050, 'reka', 1], ['udoL', 'kolanoL', 0.085, 'noga', 0], ['kolanoL', 'stopaL', 0.066, 'noga', 0], ['udoP', 'kolanoP', 0.085, 'noga', 1], ['kolanoP', 'stopaP', 0.066, 'noga', 1], ['stopaL', 'noskiL', 0.045, 'noga', 0], ['stopaP', 'noskiP', 0.045, 'noga', 1]];
const STAW = [...new Set(ODC.flatMap((o) => o.slice(0, 2)))], P = Object.fromEntries(STAW.map((n) => [n, V()])), IX = { udoL: 0, udoP: 1, brzuch: 2, ramieL: 3, ramieP: 4, szyja: 5, glowa: 6, lokiecL: 7, lokiecP: 8, dlonL: 9, dlonP: 10, kolanoL: 11, kolanoP: 12, stopaL: 13, stopaP: 14, noskiL: 15, noskiP: 16 }, _u = V(), _w = V();
// q: człowiek, (o, d): promień. Zwraca { t, cz, n } najbliższego trafienia, null (pudło) albo undefined, gdy postać jest za daleko i nie ma świeżej pozy
export function wCialo(q, o, d, grub = 0) {
  const c = q.c; if (!q.raz) return undefined; if (q.tryb === 'lezy' && q.b?.x) for (const n of STAW) P[n].copy(q.b.x[IX[n]]); else { for (const n of STAW) c.pkt(n, 0, n === 'glowa' ? 0.09 : 0, n === 'glowa' ? 0.015 : 0, P[n]); if (!(Math.hypot(P.brzuch.x - c.poz.x, P.brzuch.z - c.poz.z) < 1.2)) return undefined; }
  let naj = null; const s = c.skala; for (const [a, b, r0, cz, n] of ODC) {      // najbliższe zbliżenie prostej i odcinka
    const A = P[a], r = r0 * s + grub; _u.subVectors(P[b], A); _w.subVectors(A, o); const uu = _u.dot(_u), ud = _u.dot(d), uw = _u.dot(_w), dw = d.dot(_w), m = uu - ud * ud; let k = m > 1e-9 ? zak((ud * dw - uw) / m) : 0; const t = dw + ud * k; if (t < 0.02) continue; const x = _w.x + _u.x * k - d.x * t, y = _w.y + _u.y * k - d.y * t, z = _w.z + _u.z * k - d.z * t, e = x * x + y * y + z * z; if (e > r * r) continue; const t1 = t - Math.sqrt(r * r - e); if (!naj || t1 < naj.t) naj = { t: Math.max(0.02, t1), cz, n };
  } return naj;
}
