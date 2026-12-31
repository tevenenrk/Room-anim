import * as THREE from 'three';
import { WIRNIK_Y } from './smiglowiec.js';

// Śmigłowiec bez pilota: spada bezwładnie jako bryła sztywna (ciężar, obrót od wirnika ogonowego, uderzenia w dachy i ziemię), wybucha i zostaje dymiący wrak. Łopaty odlatują osobno.
// E: otoczenie z main.js, groznie(): czy wybuch ma skutki dla ludzi i aut (tylko „Rozwałka”)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), los = Math.random, zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), H = 1 / 120, WOD = 14;
const SC = V(0, 1.45, 0.2), K2 = 3.4;      // środek ciężkości i kwadrat promienia bezwładności
const PKT = [[0, 1.05, -2.8], [0, 0.55, -2.3], [0, 2.1, 6.3], [0, 3.0, 6.4], [0, 1.2, 6.2], [1.05, 0, -1.6], [-1.05, 0, -1.6], [1.05, 0, 1.3], [-1.05, 0, 1.3], [0.86, 1.6, -0.6], [-0.86, 1.6, -0.6], [0, 2.7, -0.5], [0, 3.6, 0], [0.8, 2.6, 0.8], [-0.8, 2.6, 0.8]].map((p) => V(...p).sub(SC));
const _r = V(), _n = V(), _a = V(), _b = V(), _t = V(), _q = new THREE.Quaternion(), GORA = V(0, 1, 0);

export class Wrak {
  constructor(E, groznie) { this.E = E; this.groznie = groznie; this.stan = null; this.zapas = null; }
  get jest() { return !!this.stan; }
  get spada() { return this.stan === 'spada'; }
  // maszyna lotu zostaje bez pilota
  start(lot) {
    if (this.stan) this.usun(); this.sm = lot.sm; this.lot = lot; this.stan = 'spada'; this.t = 0; this.tw = 0; this.zap = 0; this.obr = lot.obr; this.q = lot.q.clone(); this.p = SC.clone().applyQuaternion(this.q).add(lot.p); this.v = lot.v.clone(); this.w = V((los() - 0.5) * 0.3, lot.wk, (los() - 0.5) * 0.3); this.kier = los() < 0.5 ? 1 : -1; this.cisza = 0; this.dT = 0; this.sm.widok(false); this.wir = null; this.sm.uni.uWrak.value = 0;
  }
  usun() { if (!this.stan) return; const s = this.sm; if (this.wir) { this.wir = null; s.g.add(s.wir); s.wir.position.set(0, WIRNIK_Y, 0); s.wir.quaternion.identity(); } s.kr.visible = s.lop.visible = true; s.g.visible = false; s.uni.uWrak.value = 0; s.wir.visible = true; if (s !== this.lot.sm) this.zapas = s; this.stan = null; }
  // wysokość tego, na co można spaść; rośnie tylko do gora, więc spód mostu nie łapie
  ziemia(x, z, gora) { const K = this.E.ak?.()?.kol, h = K?.teren2?.(x, z, gora); if (h) return h; const g = this.lot.grunt(x, z); return { y: g < 14.25 ? WOD : this.lot.szczyt(x, z), woda: g < 14.25 }; }
  krok(dt) {
    if (!this.stan) return; const s = this.sm, E = this.E; this.t += dt; if (this.stan === 'spada') { this.obr = Math.max(0.22, this.obr - dt * 0.10); if ((this.dT -= dt) <= 0) { this.dT = 0.05; E.bron.fx.dym(_a.copy(this.p).addScaledVector(GORA, 0.9), V((los() - 0.5) * 0.8, 1, (los() - 0.5) * 0.8), 1.5 + los(), 0.35, 1.5, [0.10, 0.10, 0.105], 0.5, { g: -0.5, op: 1 }); } }
    if (this.stan !== 'spokoj') { let r = Math.min(dt, 0.1); while (r > 1e-6 && this.stan) { const h = Math.min(H, r); this.fiz(h); r -= h; } if (!this.stan) return; }
    if (this.zap > 0 && (this.zap -= dt) <= 0) this.wybuchnij(); if (this.stan === 'plonie' || this.stan === 'spokoj') this.ogien(dt); if (this.wir) this.lopaty(dt);
    s.g.quaternion.copy(this.q); s.g.position.copy(this.p).sub(_a.copy(SC).applyQuaternion(this.q)); s.g.visible = true; if (this.stan === 'spada') s.krok(dt, { obr: this.obr, przod: 0, bok: 0, gora: 0 }, this.t); s.uni.uBlysk.value = this.stan === 'spada' ? s.uni.uBlysk.value : 0; s.uni.uSlL.value.set(0, 1, 0);
    const o = E.okoM; if (this.stan === 'spokoj' && Math.hypot(this.p.x - o.x, this.p.z - o.z) > 420) this.usun();
  }
  fiz(h) {
    const v = this.v, w = this.w, p = this.p; if (this.tonie) { const c = Math.exp(-h * 2.6); v.x *= c; v.z *= c; v.y += (-1.3 - v.y) * (1 - Math.exp(-h * 2)); w.multiplyScalar(Math.exp(-h * 1.6)); p.addScaledVector(v, h); this.obroc(h); if (p.y < WOD - 4.5) this.usun(); return; }
    if (this.stan === 'spada') { const n = Math.min(1, this.t / 1.4); v.y -= 9.81 * (1 - 0.45 * Math.exp(-this.t / 0.7)) * h; w.y += (this.kier * 2.9 * n - w.y) * h * 0.9; _r.set(-1, 0, 0.35 * this.kier).applyQuaternion(this.q); w.addScaledVector(_r, h * 0.42 * n); } else v.y -= 9.81 * h;      // bez pilota maszyna wiruje i opuszcza dziób
    v.multiplyScalar(1 - Math.min(0.5, v.length() * 0.0021 * h * 4)); p.addScaledVector(v, h); this.obroc(h);
    let mocne = 0, woda = null, gl = 0, gdzie = null, ile = 0; for (const k of PKT) {
      _r.copy(k).applyQuaternion(this.q); const x = p.x + _r.x, y = p.y + _r.y, z = p.z + _r.z, Z = this.ziemia(x, z, y + (this.stan === 'spada' ? 1.6 : 0.7) + Math.max(0, -v.y) * 0.03), pen = Z.y - y; if (pen <= 0) continue; if (Z.woda) { woda ||= V(x, WOD, z); continue; }
      if (pen > 1.5 && this.stan === 'spada' && Math.hypot(v.x, v.z) > 1) _n.set(-v.x, 0, -v.z).normalize(); else { _n.copy(GORA); if (pen > gl) gl = pen; }
      _a.crossVectors(w, _r).add(v); const vn = _a.dot(_n); if (vn >= 0) continue; ile++; if (-vn > mocne) { mocne = -vn; gdzie = V(x, y + 0.3, z); } _b.crossVectors(_r, _n); const j = -(1 + (vn < -2 ? 0.22 : 0)) * vn / (1 + _b.lengthSq() / K2); v.addScaledVector(_n, j); w.addScaledVector(_b, j / K2);
      _t.copy(_a).addScaledVector(_n, -vn); const vt = _t.length(); if (vt > 0.01) { _t.divideScalar(-vt); _b.crossVectors(_r, _t); const f = Math.min(0.55 * j, vt / (1 + _b.lengthSq() / K2)); v.addScaledVector(_t, f); w.addScaledVector(_b, f / K2); }
    }
    if (gl > 0) p.y += Math.min(gl, 0.25) * 0.5; const wl = w.length(); if (wl > 7) w.multiplyScalar(7 / wl); if (ile) w.multiplyScalar(Math.exp(-h * 2.2));
    if (woda && !this.zanurz) { this.zanurz = true; const a = this.E.ak?.(), s = Math.abs(v.y); if (a) { a.wo.duzy(woda.x, woda.z, 1.4); a.ha.plusk(1); } if (s > 6) this.wybuchnij(woda, true); v.multiplyScalar(0.3); }
    if (this.zanurz && p.y < WOD + 1.4) { this.tonie = true; if (this.wir) this.sm.wir.visible = false; }
    if (this.stan === 'spada' && mocne > 0.8 && !this.zanurz) { if (mocne > 6) this.wybuchnij(gdzie); else if (!this.zap) { this.zap = 2.6; this.E.bron.graj('blacha', 1, 0.45, gdzie); this.E.rozb()?.odpryski(gdzie.x, gdzie.y, gdzie.z, 8, 0, 0, [3.2, 1.7, 0.5], 0.3); } if (this.stan === 'spada') this.stan = 'upadl'; }
    if (this.stan === 'plonie' && !this.tonie) { const u = this.t - this.tw; if (u > 5) { const c = Math.exp(-h * (u - 5) * 0.8); v.x *= c; v.z *= c; w.multiplyScalar(c); if (u > 14) this.cisza = 1; } this.cisza = v.length() < 0.5 && w.length() < 0.4 ? this.cisza + h : u > 14 && ile ? 1 : 0; if (this.cisza > 0.7) { this.stan = 'spokoj'; v.set(0, 0, 0); w.set(0, 0, 0); } }
  }
  obroc(h) { const w = this.w; _q.set(w.x * h / 2, w.y * h / 2, w.z * h / 2, 0).multiply(this.q); const q = this.q; q.set(q.x + _q.x, q.y + _q.y, q.z + _q.z, q.w + _q.w).normalize(); }
  wybuchnij(gdzie = null, woda = false) {
    if (this.stan === 'plonie' || this.stan === 'spokoj') return; const E = this.E, B = E.bron, p = gdzie?.clone() || this.p.clone(); this.stan = 'plonie'; this.tw = this.t; this.zap = 0; this.wys = p.y; p.y += 0.8;
    if (this.groznie()) { B.fala(p, 13); B.fx.wybuch(_a.copy(this.p), 1.35); } else { B.fx.wybuch(p, 1.35); B.graj('wybuch', 1, 0.9, p); E.rozb()?.odpryski(p.x, p.y, p.z, E.dotyk ? 9 : 22, 0, 0, [0.05, 0.05, 0.055], 0.9); E.ludzie?.panika?.(p.x, p.z, 48, true); E.wstrzas?.(zak(1.4 - Math.hypot(p.x - E.okoM.x, p.z - E.okoM.z) / 50)); }
    const s = this.sm; s.uni.uWrak.value = 1; s.kr.visible = false; s.lop.visible = true; const m = V(); s.g.updateMatrixWorld(true); _a.copy(SC).negate().add(_b.set(0, WIRNIK_Y, 0)).applyQuaternion(this.q).add(this.p); E.korzen.add(s.wir); s.wir.position.copy(_a); s.wir.quaternion.copy(this.q); this.wir = { v: V((los() - 0.5) * 9, 9 + los() * 5, (los() - 0.5) * 9), w: V((los() - 0.5) * 3, this.kier * 13, (los() - 0.5) * 3), t: 0 }; void m;
    if (!woda) { this.v.multiplyScalar(0.30); this.v.y = Math.abs(this.v.y) * 0.3 + 2.6; this.w.set((los() - 0.5) * 2.4, (los() - 0.5) * 3, (los() - 0.5) * 3); }
  }
  // oderwany wirnik wiruje w powietrzu i kładzie się na ziemi
  lopaty(dt) {
    const k = this.wir, g = this.sm.wir; if (k.lezy) return; k.t += dt; k.v.y -= 9.81 * dt * 0.8; g.position.addScaledVector(k.v, dt); _q.set(k.w.x * dt / 2, k.w.y * dt / 2, k.w.z * dt / 2, 0).multiply(g.quaternion); g.quaternion.set(g.quaternion.x + _q.x, g.quaternion.y + _q.y, g.quaternion.z + _q.z, g.quaternion.w + _q.w).normalize(); const Z = this.ziemia(g.position.x, g.position.z, g.position.y + 1.5);
    if (g.position.y < Z.y + 0.25) { if (Z.woda) { g.visible = false; k.lezy = true; return; } g.position.y = Z.y + 0.25; k.v.y *= -0.25; k.v.x *= 0.6; k.v.z *= 0.6; k.w.multiplyScalar(0.55); _a.copy(GORA).applyQuaternion(g.quaternion); if (_a.y < 0) _a.negate(); _q.setFromUnitVectors(_a, GORA); g.quaternion.premultiply(_q.slerp(new THREE.Quaternion(), 0.45)); if (k.t > 1 && k.v.length() < 0.8 && k.w.length() < 0.5) k.lezy = true; }
  }
  ogien(dt) { if (this.tonie) return; const w = this.t - this.tw, o = this.E.okoM; if (w > 75 || Math.hypot(o.x - this.p.x, o.z - this.p.z) > 260 || (this.dT -= dt) > 0) return; this.dT = (w < 40 ? 0.10 : 0.22) * (this.E.dotyk || this.E.xr() ? 1.6 : 1); _a.set((los() - 0.5) * 0.9, 0.2, (los() - 0.5) * 2.4).applyQuaternion(this.q).add(this.p); this.E.bron.fx.pozar(_a, w < 40); }
  // gracz nie przechodzi przez leżący wrak: zwraca przesunięcie albo null
  odsun(p, y) { if (!this.stan || this.stan === 'spada' || this.tonie || Math.abs(y - this.p.y + 1) > 2.6) return null; _r.set(0, 0, 1).applyQuaternion(this.q); const dx = p.x - this.p.x, dz = p.z - this.p.z, l = Math.hypot(_r.x, _r.z) || 1, a = zak((dx * _r.x + dz * _r.z) / l, -2.4, 5.8), r = a > 1.6 ? 0.8 : 1.5, ex = dx - _r.x / l * a, ez = dz - _r.z / l * a, d = Math.hypot(ex, ez); if (d >= r || d < 0.01) return null; return [ex / d * (r - d), ez / d * (r - d)]; }
}
