import * as THREE from 'three';
import { V, clamp } from '../matma.js';
import { T } from './lot.js';
// Rozpad pokoju. Fizyka jest policzona raz i zapisana (assets/rakieta/rozpad.bin), a tu tylko odtwarzana. Dzięki temu
// animację można cofać, zatrzymać i zwolnić, a gogle nie liczą w tym czasie zderzeń setek kawałków.
export const OD = T.zero, DO = 27, HZ = 30, DNO = -66;
const KRAWEDZ = 1.95, DYWAN = 2.2, WERSJA = 3, SKALA_Q = 32767;
const losowe = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
// ---------- kiedy i dokąd leci każdy kawałek ----------
export function plan(pokoj, odm) {
  const L = [], l = losowe(9173), r = (a, b) => a + l() * (b - a), tv = pokoj.tv; if (odm?.plan) return odm.plan(pokoj, l, r);
  for (const k of pokoj.ciala) {
    if (!k.rb) continue; const p = k.p0; let t = null, v = null;
    if (k.nazwa === 'Telewizor') { t = T.sciana + 0.5; v = V(5.2, 3.4, 0.5); }      // w całości wylatuje na zewnątrz
    else if (k.nazwa === 'Sciana_E') { const od = Math.hypot(p.y - tv.y, p.z - tv.z); t = T.sciana + od * 0.42 + r(0, 0.25); v = V(r(3.5, 7), r(0.5, 3), (p.z - tv.z) * 1.3 + r(-1, 1)); }
    else if (k.nazwa === 'Lampa') { t = T.sciana + 1.75; v = V(9, 6.5, 2); }
    else if (k.rodzaj === 'sufit') { if (p.x < 0.32) continue; t = T.sciana + 1.0 + (3.4 - p.x) * 0.85 + r(0, 0.35); v = V(r(5.5, 8.5) + (3.4 - p.x) * 0.8, r(4, 6), (p.z - 0.2) * 1.2 + r(-1, 1)); }
    else if (k.nazwa === 'Sciana_N' || k.nazwa === 'Sciana_S') { if (p.x < 0.42 - p.y * 0.1) continue; t = T.sciana + 1.8 + (3.4 - p.x) * 0.9 + r(0, 0.4); v = V(r(0.5, 3), r(0, 2), (k.nazwa === 'Sciana_N' ? -1 : 1) * r(3, 6)); }
    else if (k.rodzaj === 'podloga') { if (p.x < (p.z < -0.7 && p.z > -1.7 ? 1.8 : KRAWEDZ)) continue; t = T.sciana + 3.4 + (3.4 - p.x) * 1.7 + r(0, 0.5); v = V(r(0, 0.8), r(-1.5, 0), r(-0.6, 0.6)); }
    else if (k.nazwa === 'Dywan') { if (p.x < (p.z < -1 ? 2.0 : DYWAN)) continue; t = T.sciana + 4.3 + (3 - p.x) * 1.6 + r(0, 0.3); v = V(r(1.5, 3), r(0.4, 1.4), r(-0.6, 0.6)); }
    else if (p.x > 1.93 && k.nazwa !== 'Kanapa') { t = T.sciana + 3.3 + Math.max(0, 3.2 - p.x) * 1.5 + r(0, 0.4); v = V(r(1.2, 2.8), r(0, 1.2), r(-0.8, 0.8)); }
    if (t !== null) L.push({ k, t, v });
  } return L.sort((a, b) => a.t - b.t);
}
// odcisk palca podziału pokoju: nagranie pasuje tylko do tych samych kawałków
function odcisk(pokoj) { let s = 0; for (const k of pokoj.ciala) s = (s * 31 + Math.round(k.p0.x * 50) * 7 + Math.round(k.p0.y * 50) * 13 + Math.round(k.p0.z * 50) * 17 + 100000) % 1000000007; return s; }
// ---------- nagranie (uruchamiane w narzędziu albo awaryjnie w przeglądarce) ----------
export function nagraj(pokoj, odm) {
  const dno = odm?.DNO ?? DNO; pokoj.odNowa(); const pl = plan(pokoj, odm), n = Math.round(((odm?.DO ?? DO) - OD) * HZ) + 1, S = new Map(), od = new Map(); let i = 0; const kr = 1 / 60; pokoj.kr = kr; pokoj.swiat.timestep = kr; const zyl = new Set(pl.map((q) => q.k)), grupy = [];
  for (let f = 0; f < n; f++) {
    const t = OD + f / HZ; for (let h = 0; h < 2; h++) {
      const th = t + h * kr; while (i < pl.length && pl[i].t <= th) { const { k, v } = pl[i++]; pokoj.brudne = false; if (pokoj.odczep(k, v)) od.set(k, th); if (k.nazwa === 'Telewizor') k.rb.setAngvel({ x: 0.5, y: 0.35, z: -0.9 }, true); if (k.nazwa === 'Lampa' || k.nazwa === 'Dywan' || k.nazwa === 'Telewizor') for (const c of k.kol) { grupy.push([c, c.collisionGroups()]); c.setCollisionGroups(0); } } for (const k of pokoj.ciala) if (k.wolne && !od.has(k)) { od.set(k, th); zyl.add(k); } pokoj.brudne = false; pokoj.opoznione.length = 0;
      // nic nie zostaje na dywanie ani na stole: resztki zdmuchuje pęd powietrza
      if (th > T.sciana + 5.2 && f % 8 === 0 && h === 0) for (const k of zyl) if (k.wolne && !k.ukryte && k.p.y > -0.5 && k.p.x < (odm?.zamiec?.do ?? 3.2) && th - od.get(k) > 1.1) { const q = k.rb.linvel(); if (q.x < 3) k.rb.setLinvel({ x: 5 + (f % 5), y: Math.max(q.y, 2.6), z: k.p.z * 1.2 }, true); }
      pokoj.swiat.step();
      // części jednego mebla nachodzą na siebie i fizyka potrafi je rozepchnąć jak z procy: na początku pilnujemy prędkości
      for (const k of zyl) if (k.wolne && !k.ukryte && !k.mur && th - od.get(k) < 0.5) { const q = k.rb.linvel(), w = Math.hypot(q.x, q.y, q.z), g = k.nazwa === 'Telewizor' ? 9 : 5; if (w > g) k.rb.setLinvel({ x: q.x * g / w, y: q.y * g / w, z: q.z * g / w }, true); }
      pokoj.reszta = 0; pokoj.pobierz(); for (const k of pokoj.ciala) if (k.wolne && !k.ukryte) { k.p.copy(k.b); k.q.copy(k.qb); if (k.p.y < dno) { k.ukryte = true; k.rb.setLinvel({ x: 0, y: 0, z: 0 }, false); k.rb.sleep(); } }
    }
    for (const k of pokoj.ciala) if (k.wolne && !k.ukryte) { let s = S.get(k); if (odm?.lezy && s && k.rb.isSleeping()) continue; if (!s) S.set(k, s = { f0: f, P: [], K: [] }); s.P.push(k.p.x, k.p.y, k.p.z); s.K.push(k.q.x, k.q.y, k.q.z, k.q.w); }
  }
  // zapis: nagłówek, opis kawałków, położenia (float32), obroty (int16)
  const L = [...S].sort((a, b) => a[0].id - b[0].id), R = L.reduce((a, [, s]) => a + s.P.length / 3, 0), buf = new ArrayBuffer(16 + L.length * 16 + R * 20), d = new DataView(buf); d.setUint32(0, WERSJA, true); d.setUint32(4, odcisk(pokoj), true); d.setUint32(8, L.length, true); d.setUint32(12, R, true); let o = 16, w = 0; const P = new Float32Array(buf, 16 + L.length * 16, R * 3), K = new Int16Array(buf, 16 + L.length * 16 + R * 12, R * 4);
  for (const [k, s] of L) { const m = s.P.length / 3; d.setUint16(o, k.id, true); d.setUint16(o + 2, s.f0, true); d.setUint16(o + 4, m, true); d.setUint16(o + 6, k.ukryte ? 1 : odm?.lezy ? 2 : 0, true); d.setFloat32(o + 8, od.get(k), true); d.setUint32(o + 12, w, true); o += 16; P.set(s.P, w * 3); for (let j = 0; j < s.K.length; j++) K[w * 4 + j] = Math.round(clamp(s.K[j], -1, 1) * SKALA_Q); w += m; }
  for (const [c, g] of grupy) c.setCollisionGroups(g); pokoj.odNowa(); return buf;
}
// ---------- odtwarzanie ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _jed = new THREE.Quaternion();
export class Rozpad {
  constructor(pokoj, buf) {
    this.pokoj = pokoj; const d = new DataView(buf); if (d.getUint32(0, true) !== WERSJA || d.getUint32(4, true) !== odcisk(pokoj)) throw new Error('nagranie nie pasuje do pokoju');
    const n = d.getUint32(8, true), R = d.getUint32(12, true); this.P = new Float32Array(buf, 16 + n * 16, R * 3); this.K = new Int16Array(buf, 16 + n * 16 + R * 12, R * 4); this.L = []; const l = losowe(551), po = new Map();
    for (let i = 0, o = 16; i < n; i++, o += 16) { const k = pokoj.ciala[d.getUint16(o, true)], s = { k, f0: d.getUint16(o + 2, true), m: d.getUint16(o + 4, true), znika: d.getUint16(o + 6, true) > 0, lezy: d.getUint16(o + 6, true) === 2, t: d.getFloat32(o + 8, true), w: d.getUint32(o + 12, true), pek: k.pole ? 0.0015 + 0.0075 * l() ** 2 : 0, a: [l() - 0.5, l() - 0.5, l() - 0.5].map((x) => x * 0.02), stan: -1 }; this.L.push(s); po.set(k, s); }
    this.koniec = Math.max(...this.L.map((s) => OD + (s.f0 + s.m) / HZ)); if (this.L.some((s) => s.lezy)) this.koniec = T.start + 3.2; this.lampa = po.get(pokoj.ciala.find((k) => k.nazwa === 'Lampa'));
    // sąsiedzi pokazują przełom od chwili, gdy obok zrobi się dziura
    this.sas = []; for (const k of pokoj.murK) { if (po.has(k)) continue; const t = Math.min(...k.sas.map((q) => po.get(q)?.t ?? 1e9)); if (t < 1e8) this.sas.push({ k, t, stan: -1 }); }
    // meble drżą razem z rakietą, dopóki stoją; kawałki jednego mebla ruszają się jak całość
    const M = new Map(), nie = /Kanapa|Dywan|Telewizor|Lampa|podloga/; for (const k of pokoj.ciala) { if (k.mur || k.pole || k.rodzaj === 'stale' || nie.test(k.nazwa)) continue; const g = M.get(k.nazwa) || M.set(k.nazwa, { n: k.nazwa, L: [], c: V(0, 0, 0) }).get(k.nazwa); g.L.push(k); g.c.add(k.p0); }
    this.drg = [...M.values()].map((g) => { g.c.divideScalar(g.L.length); g.c.y = 0; const m = { Choinka: [0.0015, 0.030, 2.1], Wozek: [0.002, 0.016, 2.7], Stolik_kawowy: [0.0014, 0.0015, 7.5], Witryna: [0.001, 0.0022, 5], Regal_narozny: [0.001, 0.002, 5.5] }[g.n] || [0.003, 0.005, 6.4]; return { ...g, a: m[0], b: m[1], f: m[2] * 6.283, w: l() * 6.28, po: g.L.map((k) => po.get(k) || null) }; });
    this.stan = ''; this.podziel(new Set(this.L.filter((s) => s.znika).map((s) => s.k.id))); this.ostT = null;
  }
  // trójkąty kawałków, których na końcu już nie ma, idą na koniec siatki: po rozpadzie w ogóle się nie rysują
  podziel(Z) { for (const o of this.pokoj.siatki) { const g = o.geometry, c = g.attributes.cialo, A = [], B = []; for (let i = 0; i < c.count; i += 3) (Z.has(Math.round(c.getX(i))) ? B : A).push(i, i + 1, i + 2); g.setIndex(new THREE.BufferAttribute(new Uint32Array([...A, ...B]), 1)); o.userData.zostaje = A.length; o.userData.wszystko = c.count; } }
  drzyj(t, sila) {
    const D = this.pokoj.poz; if (sila < 0.012 || t < OD) { if (!this.drza) return false; sila = 0; } this.drza = sila > 0;
    for (const g of this.drg) { const w = g.w, f = g.f, pod = g.a * sila * Math.max(0, Math.sin(t * 57 + w) * 0.7 + Math.sin(t * 83 + w * 2) * 0.5), bx = g.b * sila * (0.6 * Math.sin(t * f + w) + 0.4 * Math.sin(t * f * 1.73 + w * 3)), bz = g.b * sila * (0.6 * Math.sin(t * f * 0.87 + w * 2) + 0.4 * Math.sin(t * f * 1.41 + w));
      for (let i = 0; i < g.L.length; i++) { const s = g.po[i], k = g.L[i]; if (s && t >= s.t) continue; const z = s ? clamp((s.t - t) * 6) : 1; _q.set(bx * z * 0.5, 0, bz * z * 0.5, 1).normalize(); const p = _v.copy(k.p0).sub(g.c).applyQuaternion(_q).add(g.c); this.pisz(D, k.id * 8, p.x, p.y + pod * z, p.z, _q, 1); } }
    this.pokoj.tex.needsUpdate = true; return true;
  }
  // wys: o ile pokój wzniósł się nad ziemię; kawałki leżące na dole zostają tam i giną w dymie
  krok(t, wys = 0) {
    if (t === this.ostT) return false; const pk = this.pokoj, D = pk.poz, przed = this.ostT; this.ostT = t; const strefa = (x) => (x === null ? -1 : x < OD ? 0 : x > this.koniec + 0.1 ? 2 : 1), a = strefa(t), b = strefa(przed); if (a === b && a !== 1) return false;
    const drz = clamp((t - T.zero - 0.5) / 1.6), F = (t - OD) * HZ - 1;      // klatka f to stan po jej przeliczeniu, czyli z chwili (f + 1) / HZ
    let zm = false, sw = false;
    for (const s of this.L) {
      const k = s.k, i = k.id * 8, p0 = k.p0; let u = F - s.f0, wid = 1; const wolny = t >= s.t;
      if (!wolny) { if (s.stan === 0 && drz === 0) continue; const e = s.pek * drz * drz, n = k.normal; let x = p0.x, y = p0.y, z = p0.z; if (n && e) { x += n.x * e; y += n.y * e; z += n.z * e; _q.setFromEuler(_e.set(s.a[0] * drz * drz, s.a[1] * drz * drz, s.a[2] * drz * drz)); } else _q.identity(); if (k.sas) wid = drz > 0 ? 1 : 2; if (s === this.lampa && drz > 0) { const am = 0.10 * drz * clamp((s.t - t) * 3); _q.setFromEuler(_e.set(am * Math.sin(t * 6.1), 0, am * Math.sin(t * 4.7 + 1))); const g = V(0, p0.y - pk.H, 0).applyQuaternion(_q); x = p0.x + g.x; y = pk.H + g.y; z = p0.z + g.z; } this.pisz(D, i, x, y, z, _q, wid); if (s.stan === 1) sw = true; s.stan = drz > 0 ? 2 : 0; k.wolne = false; zm = true; continue; }
      if (s.stan !== 1 && s.stan !== 3) sw = true; k.wolne = true;
      if (u >= s.m - 1) { if (s.stan === 3 && !(s.lezy && (wys > 0 || this.wys > 0))) continue; const j = s.w + s.m - 1; if (s.lezy) { this.obrot(j, j, 0); this.pisz(D, i, this.P[j * 3], this.P[j * 3 + 1] - wys, this.P[j * 3 + 2], _q, clamp((T.start + 3 - t) / 1.6)); s.stan = 3; zm = true; continue; } this.obrot(j, j, 0); this.pisz(D, i, this.P[j * 3], this.P[j * 3 + 1], this.P[j * 3 + 2], _q, s.znika ? 0 : 1); s.stan = 3; zm = true; continue; }
      if (u < 0) { const c = s.k.mur ? clamp((t - s.t) / Math.max(1e-3, OD + (s.f0 + 1) / HZ - s.t)) : 0, j = s.w * 3; this.obrot(s.w, s.w, 0); _q.slerp(_jed, 1 - c); this.pisz(D, i, p0.x + (this.P[j] - p0.x) * c, p0.y + (this.P[j + 1] - p0.y) * c, p0.z + (this.P[j + 2] - p0.z) * c, _q, 1); s.stan = 1; zm = true; continue; }
      // gładka krzywa przez zapisane klatki, żeby w zwolnionym tempie nie było widać skoków co 1/30 s
      const f = Math.floor(u), q = s.w + f; u -= f; const m1 = q - (f > 0 ? 1 : 0), p2 = q + 1, p3 = q + (f + 2 < s.m ? 2 : 1), u2 = u * u, u3 = u2 * u, c0 = -0.5 * u3 + u2 - 0.5 * u, c1 = 1.5 * u3 - 2.5 * u2 + 1, c2 = -1.5 * u3 + 2 * u2 + 0.5 * u, c3 = 0.5 * u3 - 0.5 * u2, P = this.P, w = (e) => P[m1 * 3 + e] * c0 + P[q * 3 + e] * c1 + P[p2 * 3 + e] * c2 + P[p3 * 3 + e] * c3; this.obrot(q, p2, u); let r = s.k.mur ? 0 : clamp(1 - (t - s.t) / 0.32); r = r * r * (3 - 2 * r); if (r > 0) _q.slerp(_jed, r); const j = s.w * 3, prz = (e, v) => w(e) + (v - P[j + e]) * r; this.pisz(D, i, prz(0, p0.x), prz(1, p0.y), prz(2, p0.z), _q, 1);      // mebel rusza z miejsca płynnie, bez skoku na starcie
      s.stan = 1; zm = true;
    }
    this.wys = wys; for (const s of this.sas) { const st = t >= s.t ? 1 : 2; if (st !== s.stan) { s.stan = st; D[s.k.id * 8 + 3] = st; zm = true; } }
    if (sw || przed === null) pk.swiatlo(); const koniec = t > this.koniec; if (koniec !== this.krotkie) { this.krotkie = koniec; for (const o of pk.siatki) { o.geometry.setDrawRange(0, koniec ? o.userData.zostaje : o.userData.wszystko); o.visible = !koniec || o.userData.zostaje > 0; } } if (zm) pk.tex.needsUpdate = true; return zm;
  }
  obrot(a, b, u) { const K = this.K; let x = K[a * 4], y = K[a * 4 + 1], z = K[a * 4 + 2], w = K[a * 4 + 3], X = K[b * 4], Y = K[b * 4 + 1], Z = K[b * 4 + 2], W = K[b * 4 + 3]; if (x * X + y * Y + z * Z + w * W < 0) { X = -X; Y = -Y; Z = -Z; W = -W; } _q.set(x + (X - x) * u, y + (Y - y) * u, z + (Z - z) * u, w + (W - w) * u).normalize(); }
  pisz(D, i, x, y, z, q, wid) { D[i] = x; D[i + 1] = y; D[i + 2] = z; D[i + 3] = wid; D[i + 4] = q.x; D[i + 5] = q.y; D[i + 6] = q.z; D[i + 7] = q.w; }
}
// ---------- pył i okruchy: położenie wprost z czasu, więc też działają wstecz ----------
export class PylRozpadu {
  constructor(rodzic, pokoj, rozpad, [kx0, kx1, kz0, kz1] = [0.2, 3.2, -2.5, 2.8]) {
    const l = losowe(77), r = (a, b) => a + l() * (b - a), A = [], B = [], C = [], H = pokoj.H; const chm = (t, p, v, s, zy, al) => { A.push(p.x, p.y, p.z, t); B.push(v.x, v.y, v.z, s); C.push(zy, al, l()); };
    for (let i = 0; i < 46; i++) chm(r(T.zero + 0.4, T.sciana + 1.5), V(r(kx0, kx1), H - 0.02, r(kz0, kz1)), V(r(-0.1, 0.1), -0.55, r(-0.1, 0.1)), r(0.10, 0.22), r(1.4, 2.6), r(0.2, 0.42));      // kurz sypiący się z sufitu
    for (const s of rozpad.L) { const k = s.k; if (!k.pole || !k.mur) continue; const n = k.normal, kie = k.rodzaj === 'podloga' ? V(0.6, -1.2, 0) : V(n.x * 2.2 + 1.2, n.y * 1.4 + 0.3, n.z * 2.2); const ile = l() < Math.min(1, k.pole * 12) ? 1 : 0; for (let i = 0; i < ile; i++) chm(s.t + r(0, 0.08), V(k.p0.x + r(-0.1, 0.1), k.p0.y + r(-0.1, 0.1), k.p0.z + r(-0.1, 0.1)), V(kie.x * r(0.4, 1.4), kie.y * r(0.4, 1.4) + r(-0.2, 0.5), kie.z * r(0.4, 1.4)), r(0.30, 0.62), r(1.6, 3.4), r(0.42, 0.85)); }
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = l() * 6.28, q = l() * 25, R = 10 + l() * 14, g = x.createRadialGradient(48 + Math.cos(a) * q, 48 + Math.sin(a) * q, 0, 48 + Math.cos(a) * q, 48 + Math.sin(a) * q, R); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); }
    const ge = new THREE.InstancedBufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); ge.setIndex([0, 1, 2, 0, 2, 3]); ge.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); ge.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); ge.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(C), 3)); ge.instanceCount = C.length / 3; this.u = { t: { value: 0 }, m: { value: new THREE.CanvasTexture(c) }, dz: { value: 0 } };
    const LV = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n', m = this.m = new THREE.Mesh(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: LV + `attribute vec4 a, b; attribute vec3 c; uniform float t; varying vec2 vu; varying float al; void main(){ float w = t - a.w, n = w / c.x; vu = position.xy * 0.5 + 0.5; if (n <= 0.0 || n >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); al = 0.0; } else { float e = (1.0 - exp(-w * 1.5)) / 1.5; vec3 p = a.xyz + b.xyz * e + vec3(1.0, 0.25, 0.0) * w * w * 0.9 * smoothstep(${(T.sciana + 0.4).toFixed(1)}, ${(T.sciana + 2).toFixed(1)}, t); float s = b.w * (0.5 + 1.9 * sqrt(n)), q = c.z * 6.28 + w * (c.z - 0.5); vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += mat2(cos(q), -sin(q), sin(q), cos(q)) * position.xy * s; al = c.y * smoothstep(0.0, 0.08, n) * pow(1.0 - n, 1.3) * smoothstep(0.25, 0.8, -mv.z); gl_Position = projectionMatrix * mv; }\n#include <logdepthbuf_vertex>\n}`,
      fragmentShader: LF + `uniform sampler2D m; uniform float dz; varying vec2 vu; varying float al; void main(){\n#include <logdepthbuf_fragment>\n float k = texture2D(m, vu).a * al * 1.5; if (k < 0.004) discard; gl_FragColor = vec4(mix(vec3(0.80, 0.72, 0.60), vec3(0.93, 0.91, 0.88), dz) * (0.86 + 0.14 * vu.y), min(k, 0.92)); }` })); m.frustumCulled = false; m.renderOrder = 30; rodzic.add(m);
    // okruchy: małe bryłki na torze rzutu ukośnego
    const N = 700, E = [], G = [], Q = []; const mur = rozpad.L.filter((s) => s.k.pole && s.k.mur); for (let i = 0; i < N; i++) { const s = mur[(l() * mur.length) | 0], k = s.k, n = k.normal; E.push(k.p0.x + r(-0.15, 0.15), k.p0.y + r(-0.15, 0.15), k.p0.z + r(-0.15, 0.15), s.t); G.push(n.x * r(1, 5) + r(0.6, 3.6), n.y * r(0, 3) + r(-0.6, 2.4), n.z * r(1, 5) + r(-1.3, 1.3), 0.008 + 0.024 * l() ** 2); const c2 = l(); Q.push(...(k.rodzaj === 'sciana' && c2 < 0.55 ? [0.50, 0.26, 0.18] : c2 < 0.75 ? [0.80, 0.77, 0.70] : [0.55, 0.54, 0.51]), l() * 20); }
    const ik = new THREE.IcosahedronGeometry(1, 0), g2 = new THREE.InstancedBufferGeometry(); g2.setAttribute('position', ik.attributes.position); g2.setAttribute('normal', ik.attributes.normal); g2.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(E), 4)); g2.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(G), 4)); g2.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); g2.instanceCount = N;
    const o = this.o = new THREE.Mesh(g2, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: LV + `attribute vec4 a, b, c; uniform float t; varying vec3 k; vec3 ob(vec3 v, float s, float q){ v.xy = mat2(cos(s), -sin(s), sin(s), cos(s)) * v.xy; v.yz = mat2(cos(q), -sin(q), sin(q), cos(q)) * v.yz; return v; } void main(){ float w = t - a.w; vec3 n = ob(normal, w * (6.0 + c.w), c.w * 3.0 + w * 5.0); k = c.rgb * (0.55 + 0.45 * max(dot(n, normalize(vec3(0.3, 0.8, -0.4))), 0.0)); if (w < 0.0 || w > 4.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0); else { vec3 p = a.xyz + b.xyz * w - vec3(0.0, 4.9 * w * w, 0.0) + ob(position * vec3(1.0, 0.7, 0.85), w * (6.0 + c.w), c.w * 3.0 + w * 5.0) * b.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }\n#include <logdepthbuf_vertex>\n}`, fragmentShader: LF + 'varying vec3 k; void main(){\n#include <logdepthbuf_fragment>\n gl_FragColor = vec4(k, 1.0); }' })); o.frustumCulled = false; rodzic.add(o);
  }
  krok(t, dzien) { this.u.t.value = t; this.u.dz.value = dzien; this.m.visible = t > T.zero && t < T.sciana + 9; this.o.visible = t > T.sciana && t < T.sciana + 11; }
}
