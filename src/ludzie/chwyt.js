import * as THREE from 'three';
import { rama } from './cialo.js';

// Trzymanie broni po ułożeniu całej postaci: najpierw liczy się miejsce broni, potem ręce sięgają do chwytu i łoża. Dzięki temu dłonie zawsze leżą na broni, także w biegu z nagrań.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q(), _q1 = Q(), _q2 = Q();
const uklad = (h, d, q) => { _x.copy(h).normalize(); _y.copy(d).addScaledVector(_x, -d.dot(_x)).normalize(); _z.crossVectors(_x, _y); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
// dłoń w układzie broni (lufa −z, góra +y): h kierunek palców, d wnętrze dłoni, s środek chwytu
export const PRAWA = { h: V(0, -0.46, -0.89), d: V(-1, 0.05, 0), s: V(0, -0.028, 0.008), dl: 0.072, gr: 0.026 };
export const LEWA_L = { h: V(0.66, 0.10, -0.74), d: V(0.42, 0.90, 0.1), s: V(0, -0.022, 0), dl: 0.070, gr: 0.030 };
export const LEWA_P = { h: V(0.30, -0.52, -0.80), d: V(0.95, 0.1, 0.30), s: V(-0.014, -0.045, -0.016), dl: 0.070, gr: 0.038 };

// miejsce broni z gotowej dłoni: gdy ręka idzie swoim torem (pistolet w biegu), broń leży w niej tak samo
export function bronZDloni(c, U, pp, qq) { const b = c.b, B = b.B[1], q0 = uklad(U.h, U.d, _q).clone(), q1 = uklad(B.h, B.osD, _q1).invert(); qq.copy(c.R[B.i.dlon]).multiply(q0.multiply(q1).invert()); nadgarstek(U, _a); return pp.copy(c.P[B.i.dlon]).sub(_a.applyQuaternion(qq)); }
const nadgarstek = (U, out) => { _b.copy(U.h).normalize(); _c.copy(U.d).addScaledVector(_b, -U.d.dot(_b)).normalize(); return out.copy(U.s).addScaledVector(_b, -U.dl).addScaledVector(_c, -U.gr); };
// j: 0 lewa, 1 prawa; p, q: broń w układzie postaci; pol: gdzie idzie łokieć; w: waga; zg: zgięcie palców, wsk: palec wskazujący
export function siegnij(c, j, U, p, q, pol, w, zg = 1.25, wsk = 0.45) {
  if (w < 0.002) return; const b = c.b, B = b.B[j], I = B.i, { P, R } = c, cel = nadgarstek(U, V()).applyQuaternion(q).add(p), hq = q.clone().multiply(uklad(U.h, U.d, _q)).multiply(uklad(B.h, B.osD, _q1).invert());
  const fk = (n) => { const r = b.r[n]; P[n].copy(b.p0[n]).sub(b.p0[r]).applyQuaternion(R[r]).add(P[r]); }, S = V().copy(P[I.ramie]);
  // bark wychyla się za dłonią, gdy jest daleko
  { const u = _a.copy(S).sub(P[I.bark]).normalize(), t = _b.copy(cel).sub(P[I.bark]).normalize(), l = cel.distanceTo(S) / (B.L1 + B.L2), k = zak((l - 0.62) * 1.1, 0, 0.42) * w; _q2.setFromUnitVectors(u, t); _q.identity().slerp(_q2, k * 0.5); R[I.bark].premultiply(_q); fk(I.ramie); S.copy(P[I.ramie]); }
  const d = _a.copy(cel).sub(S), l = zak(d.length(), Math.abs(B.L1 - B.L2) + 0.02, (B.L1 + B.L2) * 0.995); d.normalize(); const a = (B.L1 ** 2 - B.L2 ** 2 + l * l) / (2 * l), h = Math.sqrt(Math.max(1e-5, B.L1 ** 2 - a * a)), n = _b.copy(pol).addScaledVector(d, -pol.dot(d)).normalize(), E = V().copy(S).addScaledVector(d, a).addScaledVector(n, h), D = V().copy(S).addScaledVector(d, l), d1 = E.clone().sub(S), d2 = D.clone().sub(E), os = V().crossVectors(d1, d2).normalize();
  const r1 = rama(d1, os, Q()).multiply(B.qR), r2 = rama(d2, os, Q()).multiply(B.qP); { const r = _q.copy(r2).invert().multiply(hq), t = 2 * Math.atan2(r.x * B.osP.x + r.y * B.osP.y + r.z * B.osP.z, r.w), k = t - Math.round(t / 6.283185) * 6.283185; r2.multiply(_q1.setFromAxisAngle(B.osP, k * 0.5)); }
  R[I.ramie].slerp(r1, w); R[I.lokiec].slerp(r2, w); fk(I.lokiec); fk(I.dlon); R[I.dlon].slerp(hq, w); if (w > 0.98) P[I.dlon].copy(cel).lerp(D, cel.distanceTo(D) > 0.03 ? 1 : 0);
  palce(c, j, w, zg, wsk);
}
export function palce(c, j, w, zg, wsk) {
  const b = c.b, B = b.B[j], I = B.i, { P, R } = c, k = (n, r, q) => { _q2.copy(R[r]).multiply(q); R[n].slerp(_q2, w); P[n].copy(b.p0[n]).sub(b.p0[b.r[n]]).applyQuaternion(R[b.r[n]]).add(P[b.r[n]]); };
  k(I.palce, I.dlon, _q.setFromAxisAngle(B.osZg, zg)); k(I.konce, I.palce, _q.setFromAxisAngle(B.osZg, zg * 1.05)); k(I.wsk, I.dlon, _q.setFromAxisAngle(B.osZg, wsk)); k(I.wskk, I.wsk, _q.setFromAxisAngle(B.osZg, wsk * 1.4)); k(I.kciuk, I.dlon, _q.setFromAxisAngle(B.osD, -B.zn * 0.35).multiply(_q1.setFromAxisAngle(B.osZg, 0.5)));
}
