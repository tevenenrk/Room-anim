import * as THREE from 'three';
import { V, Q, clamp, rnd, gl, zak, lerp } from '../matma.js';
import { SW } from '../pokoj.js';
import { U, swiatlo } from './swiat.js';
import { GLOWA, RH } from './olbrzym.js';

// Scena z olbrzymem: kroki, palce przebijają sufit i wyrywają jego płat, przez dziurę zagląda oko, potem ręka sięga po meble i po widza.
//
// Zasady ruchu ręki:
// - ręka jest cała (dłoń, przedramię, łokieć, ramię, bark, tułów i głowa nad dachem) i przez cały czas wychodzi z tego samego ciała,
// - do pokoju wchodzi i wychodzi tylko przez dziurę w suficie: przedramię zawsze przechodzi przez jej prześwit,
// - zadaną pozę dogania sprężyście, więc nigdy nie przeskakuje ani nie pojawia się znikąd,
// - dłoń nie wchodzi w ściany, podłogę, cały sufit ani w widza: gdy któraś jej część by wystawała, cofa się cała ręka,
// - czego dotknie w pokoju, to się odrywa (kawałki sufitu, meble), a luźne rzeczy odpycha, bo palce i przedramię mają swoje bryły w fizyce,
// - przy chwytaniu dłoń opada do zetknięcia z meblem, a każdy palec zagina się, dopóki jego człon nie oprze się o mebel.

const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _u1 = V(), _u2 = V(), _u3 = V(), _m4 = new THREE.Matrix4(), _s1 = V(1, 1, 1), _q = Q();
const GORA = V(0, 1, 0), T_OKO = 16.6, T_REKA = 26.6, T_CEL = T_REKA + 3.2, DL = 8.6;
// zgięcie palców: [u nasady, człon środkowy, człon końcowy]
const PALCE = { luz: [0.18, 0.3, 0.2], prosto: [0.04, 0.12, 0.1], otwarta: [0.06, 0.28, 0.2], szpon: [0.3, 0.55, 0.4], hak: [0.3, 1.25, 0.95], zacisk: [1.15, 1.45, 1.0], lapie: [0.6, 0.7, 0.5], piesc: [1.35, 1.55, 1.15], rozcap: [-0.14, 0.14, 0.08] };
// ustawienie dłoni: palce wzdłuż `palce`, grzbiet dłoni w stronę `grzbiet`
const uklad = (palce, grzbiet, o) => { const z = _u1.copy(palce).normalize(), x = _u2.crossVectors(grzbiet, z).normalize(), y = _u3.crossVectors(z, x); return o.setFromRotationMatrix(_m4.makeBasis(x, y, z)); };

// Mebel do chwycenia: środek, wysokość i to, z której strony dłoń zmieści się z palcami (w poprzek węższego boku, byle nie w ścianę).
function opis(g, ob, P) {
  const { s, c } = ob, pts = [], wszystkie = []; let top = -1e9, dol = 1e9;
  for (const k of g.L) {
    if (k.klocki) for (const [x, y, z, a, b, d] of k.klocki) { top = Math.max(top, k.p0.y + y + b); dol = Math.min(dol, k.p0.y + y - b); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { pts.push([k.p0.x + x + sx * a, k.p0.z + z + sz * d]); wszystkie.push([k.p0.x + x + sx * a, k.p0.y + y + b, k.p0.z + z + sz * d]); } }
    else if (k.pkt) for (let i = 0; i < k.pkt.length; i += 3) { top = Math.max(top, k.p0.y + k.pkt[i + 1]); dol = Math.min(dol, k.p0.y + k.pkt[i + 1]); pts.push([k.p0.x + k.pkt[i], k.p0.z + k.pkt[i + 2]]); wszystkie.push([k.p0.x + k.pkt[i], k.p0.y + k.pkt[i + 1], k.p0.z + k.pkt[i + 2]]); }
  }
  if (pts.length < 3) return null;
  let mx = 0, mz = 0; for (const p of pts) { mx += p[0]; mz += p[1]; } mx /= pts.length; mz /= pts.length; let xx = 0, zz = 0, xz = 0; for (const p of pts) { xx += (p[0] - mx) ** 2; zz += (p[1] - mz) ** 2; xz += (p[0] - mx) * (p[1] - mz); }
  const th = 0.5 * Math.atan2(2 * xz, xx - zz); let A = [Math.cos(th), Math.sin(th)], B = [-A[1], A[0]];
  const zakres = (o) => { let a = 1e9, b = -1e9; for (const p of pts) { const t = p[0] * o[0] + p[1] * o[1]; a = Math.min(a, t); b = Math.max(b, t); } return [(a + b) / 2, (b - a) / 2]; };
  let [ca, hl] = zakres(A), [cb, hs] = zakres(B); if (hs > hl) { [A, B] = [B, A]; [ca, cb] = [cb, ca]; [hl, hs] = [hs, hl]; }
  const cx = ca * A[0] + cb * B[0], cz = ca * A[1] + cb * B[1], doDz = Math.hypot(cx - c.x, cz - c.z) + 0.01; let naj = null;
  for (const [os, hw, krotka] of [[B, hs, 1], [A, hl, 0]]) for (const zn of [1, -1]) {
    const fx = os[0] * zn, fz = os[1] * zn, zas = hw + 1.0 * s, kx = cx + fx * zas, kz = cz + fz * zas, poza = Math.max(0, P.x0 + 0.15 - kx, kx - P.x1 + 0.15, P.z0 + 0.15 - kz, kz - P.z1 + 0.15), zaDuzy = Math.max(0, hw + 0.12 * s - 1.06 * s);
    const oc = krotka * 0.3 + 0.7 * ((cx - c.x) * fx + (cz - c.z) * fz) / doDz - poza * 3 - zaDuzy * 4;      /* palce najlepiej od strony przeciwnej niż dziura, przez którą wchodzi przedramię */ if (!naj || oc > naj.oc) naj = { oc, fx, fz, hw, zaDuzy };
  }
  // dłoń ląduje na wierzchu mebla: środek i szerokość liczone z tego, co sięga najwyżej (choinka ma wąski czubek, biurko cały blat)
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of wszystkie) if (p[1] > top - 0.3) { const ta = p[0] * naj.fx + p[2] * naj.fz, tb = -p[0] * naj.fz + p[2] * naj.fx; a0 = Math.min(a0, ta); a1 = Math.max(a1, ta); b0 = Math.min(b0, tb); b1 = Math.max(b1, tb); }
  const sa = (a0 + a1) / 2, sb = (b0 + b1) / 2;
  g.srB = V(cx, top, cz); g.sr = V(sa * naj.fx - sb * naj.fz, top, sa * naj.fz + sb * naj.fx); g.top = top; g.dol = dol; g.A = A; g.B = B; g.hl = hl; g.hs = hs; g.f = V(naj.fx, 0, naj.fz); g.hw = naj.hw; g.zaDuzy = naj.zaDuzy; g.e = Math.min((a1 - a0) / 2 + 0.12 * s, 1.0 * s); return g;
}

export const OLBRZYM = {
  w_olbrzym() {
    const { P, glowa: G, ol } = this, H = P.H, s = clamp(Math.min(P.x1 - P.x0, P.z1 - P.z0) / 4.6, 0.72, 1.3), R = 1.05 * s + 0.05;
    const c = this.dz = V(clamp(G.x + 1.3 + R, P.x0 + R + 0.3, P.x1 - R - 0.3), H, clamp(G.z, P.z0 + R + 0.3, P.z1 - R - 0.3)), sufit = P.ciala.filter((k) => k.rodzaj === 'sufit' && k.rb), w = (k, r) => Math.abs(k.p0.x - c.x) < r && Math.abs(k.p0.z - c.z) < r;
    ol.skala(s, H);
    const ob = this.ob = { s, R, c, dziura: sufit.filter((k) => w(k, R)), brzeg: sufit.filter((k) => !w(k, R) && w(k, R + 0.3)), W: V(), vW: V(), q: Q(), qm: Q(), qAt: Q(), d: V(0, 1, 0), cel: { W: V(), q: Q() }, om: 3, omq: 4, kpCel: [0, 1, 2, 3, 4].map(() => [0.2, 0.3, 0.2]), predP: 3, roz: 1, rozCel: 1,
      owij: false, dot: [0, 1, 2, 3, 4].map(() => [false, false, false]), dotDlon: false, pomin: new Set(), trzym: null, spad: [], lup: null, bezKaps: 0, wolno: false, przezSufit: false, zywa: false, nowa: true, opada: false, patrz: false, koniec: false, nios: [],
      spocz: V(c.x + R + 0.3 * s, H + 1.25 * s, c.z - R - 1.3 * s), czaszka: V(c.x + R + 2.6 * s, H + 3.0 * s, c.z + 1.2 * s), cz: V(), bark0: V(), tr: new Map() };
    ob.cz.copy(ob.czaszka); ob.bark0.copy(ob.czaszka).addScaledVector(GLOWA, -s);
    // cele: największe meble przed widzem, do których ręka sięgnie przez dziurę i które zmieszczą się w dłoni
    const gr = new Map(); for (const k of P.ciala) if ((k.rodzaj === 'mebel' || k.rodzaj === 'kawalek') && k.rb && k.nazwa !== 'Lampa') { const g = gr.get(k.nazwa) || { L: [], s: V(), w: 0 }, wg = (k.r || 0.2) ** 3; g.L.push(k); g.s.addScaledVector(k.p0, wg); g.w += wg; gr.set(k.nazwa, g); }
    ob.kand = [...gr.values()].map((g) => { g.s.multiplyScalar(1 / g.w); g.R = Math.max(...g.L.map((k) => k.p0.distanceTo(g.s) + (k.r || 0.2))); return opis(g, ob, P); })
      .filter((g) => g && g.srB.x > G.x + 0.9 && Math.hypot(g.sr.x - c.x, g.sr.z - c.z) < 2.4 * s + 0.7 && Math.hypot(g.srB.x - G.x, g.srB.z - G.z) > 1.5 && g.top < H - 0.8 * s && g.R > 0.4 && !g.zaDuzy)
      .sort((a, b) => (b.R - 0.3 * Math.hypot(b.sr.x - G.x, b.sr.z - G.z)) - (a.R - 0.3 * Math.hypot(a.sr.x - G.x, a.sr.z - G.z)));
    ob.cele = []; ob.nC = Math.min(2, ob.kand.length);
    // bryły ręki w fizyce: przedramię, dwie na śródręcze i po dwie na palec; odpychają gruz i luźne meble
    if (!this.kapsOl) { const k = this.kapsOl = [P.kapsula(0.44 * s, 0.95 * s), P.kapsula(0.28 * s, 0.3 * s), P.kapsula(0.28 * s, 0.3 * s)]; for (let i = 0; i < 5; i++) { const p = i < 4 ? ol.palce[i] : ol.kciuk; k.push(P.kapsula(p.r * 0.9 * s, (p.dl[0] + p.dl[1]) * 0.42 * s), P.kapsula(p.r * 0.75 * s, p.dl[2] * 0.4 * s)); } }
    this.kapsWl = false; this.okoP = V(c.x, H + 3, c.z); this.cien.pokoj = true;
  },
  ol_cel(W, q, om, omq) { const ob = this.ob; if (W) ob.cel.W.copy(W); if (q) ob.cel.q.copy(q); if (om) ob.om = om; if (omq) ob.omq = omq; },
  ol_palce(n, kciuk = 0.8, pred = 3) { const p = PALCE[n], ob = this.ob; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) ob.kpCel[i][j] = p[j] * (i === 4 ? kciuk : 1); ob.predP = pred; },
  // rzeczy trzymane w dłoni jadą razem z nią; puszczone dostają prędkość i dalej liczy je fizyka
  ol_chwyc(L, g) {
    const ob = this.ob, RT = this.P.R.RigidBodyType, inv = _m4.copy(this.ol.dlon.matrixWorld).invert(); ob.trzym = L.filter((k) => !k.ukryte && k.rb).map((k) => { k.wolne = false; k.trzymany = true; k.rb.setBodyType(RT.KinematicPositionBased, true); return [k, new THREE.Matrix4().compose(k.p, k.q, _s1).premultiply(inv)]; });
    // pudło mebla w układzie dłoni: nie da się nim wjechać w ścianę, podłogę ani sufit; trzy kule w środku wypychają inne meble z drogi
    ob.pudlo = ob.obrys = null; if (!g) return; ob.obrys = []; for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) if (Math.max(Math.abs(a), Math.abs(b)) === 1) ob.obrys.push(V(g.srB.x + a * g.hl * g.A[0] + b * g.hs * g.B[0], (g.top + g.dol) / 2, g.srB.z + a * g.hl * g.A[1] + b * g.hs * g.B[1]).applyMatrix4(inv)); ob.pudlo = []; for (const y of [g.dol, g.top]) for (const a of [-1, 1]) for (const b of [-1, 1]) ob.pudlo.push(V(g.srB.x + a * g.hl * g.A[0] + b * g.hs * g.B[0], y, g.srB.z + a * g.hl * g.A[1] + b * g.hs * g.B[1]).applyMatrix4(inv));
  },
  ol_niesie() { const ob = this.ob; if (!ob.trzym) return; for (const [k, m] of ob.trzym) { _m4.multiplyMatrices(this.ol.dlon.matrixWorld, m).decompose(k.p, k.q, _f); k.rb.setNextKinematicTranslation(k.p); k.rb.setNextKinematicRotation(k.q); this.P.wpisz(k); } },
  ol_pusc(f) { const ob = this.ob; if (!ob.trzym) return; for (const [k] of ob.trzym) { k.trzymany = false; k.rb.setTranslation(k.p, true); k.rb.setRotation(k.q, true); const [v, om] = f(k); this.P.odczep(k, v, om); } ob.trzym = ob.pudlo = ob.obrys = null; ob.bezKaps = 0.5; },
  ol_kapsuly(wl) {
    const k = this.kapsOl, ol = this.ol; if (!wl) { if (this.kapsWl) for (const o of k) o.rb.setTranslation({ x: 0, y: -30, z: 0 }, false); this.kapsWl = false; return; } this.kapsWl = true;
    const mg = ol.g.matrixWorld, md = ol.dlon.matrixWorld; k[0].ustaw(_a.set(0, 0, -0.5).applyMatrix4(mg), _b.set(0, 0, -2.7).applyMatrix4(mg)); k[1].ustaw(_a.set(-0.26, 0, 0.3).applyMatrix4(md), _b.set(-0.26, 0, 0.95).applyMatrix4(md)); k[2].ustaw(_a.set(0.26, 0, 0.3).applyMatrix4(md), _b.set(0.26, 0, 0.95).applyMatrix4(md));
    for (let i = 0; i < 5; i++) { const p = i < 4 ? ol.palce[i] : ol.kciuk, m2 = p.s[2].matrixWorld; k[3 + i * 2].ustaw(_a.setFromMatrixPosition(p.s[0].matrixWorld), _b.setFromMatrixPosition(m2)); k[4 + i * 2].ustaw(_a.setFromMatrixPosition(m2), _b.set(0, 0, p.dl[2]).applyMatrix4(m2)); }
  },
  // jeden krok ręki: dojście do zadanej pozy, przedramię przez dziurę, odsunięcie od ścian, styk z pokojem
  ol_reka(dt) {
    const { P, ol, ob, glowa: G, dzw } = this, { s, c, R, W, vW } = ob, H = P.H, om = ob.om;
    _a.subVectors(ob.cel.W, W).multiplyScalar(om * om).addScaledVector(vW, -2 * om); vW.addScaledVector(_a, dt); W.addScaledVector(vW, dt);
    const kq = 1 - Math.exp(-ob.omq * dt); ob.qm.slerp(ob.cel.q, kq); ob.q.slerp(ob.qm, kq);
    // palce: każdy staw idzie do zadanego kąta; przy chwytaniu staje, gdy dalszy człon już się o coś oparł
    const pr = ob.predP * dt; for (let i = 0; i < 5; i++) { const k = ol.kp[i], cel = ob.kpCel[i], t = ob.dot[i]; for (let j = 0; j < 3; j++) { if (ob.owij && cel[j] > k[j] && (t[2] || (j < 2 && t[1]) || (j < 1 && t[0]))) continue; k[j] += clamp(cel[j] - k[j], -pr, pr); } }
    ob.roz += clamp(ob.rozCel - ob.roz, -2 * dt, 2 * dt); ol.ustawPalce(ob.roz);
    for (let proba = 0; proba < 2; proba++) {
      // przedramię: w stronę barku i w górę, a gdy nadgarstek jest w pokoju – przez prześwit dziury
      const d0 = _c.subVectors(ob.bark0, W).normalize().multiplyScalar(0.9); d0.y += 0.8; d0.normalize();
      if (W.y < H) { const t = (H - W.y) / Math.max(d0.y, 0.15), mg = 0.5 * s, X = _d.copy(W).addScaledVector(d0, t); X.x = clamp(X.x, c.x - R + mg, c.x + R - mg); X.z = clamp(X.z, c.z - R + mg, c.z + R - mg); X.y = H; X.sub(W).normalize().lerp(d0, zak(H - 0.6 * s, H, W.y)).normalize(); d0.copy(X); }
      if (ob.nowa) ob.d.copy(d0); else if (!proba) ob.d.lerp(d0, Math.min(1, dt * 8)).normalize(); ob.nowa = false;
      ol.uloz(W, ob.d, ob.q, ob.bark0, proba ? 0 : dt); const K = ol.kule(dt, proba > 0); if (proba || ob.wolno) break;
      // dłoń nie wchodzi w ściany, podłogę, cały sufit ani w widza
      let xp = 0, xm = 0, zp = 0, zm = 0, yp = 0, ym = 0, gx = 0, gz = 0; const m = 0.06;
      for (let n = 3; n < K.length; n++) {
        const k = K[n], p = k.p, r = k.r; if (p.y - r > H + 0.02) continue;
        if (p.y + r > H - 0.03 && !ob.przezSufit) { const ex = Math.max(0, c.x - R + r * 0.7 - p.x, p.x - (c.x + R - r * 0.7)), ez = Math.max(0, c.z - R + r * 0.7 - p.z, p.z - (c.z + R - r * 0.7)); if (ex > 0.35 || ez > 0.35) { if (p.y < H) ym = Math.max(ym, p.y + r - (H - 0.03)); else yp = Math.max(yp, H + 0.02 + r - p.y); } else { if (ex > 0) { if (p.x < c.x) xp = Math.max(xp, ex); else xm = Math.max(xm, ex); } if (ez > 0) { if (p.z < c.z) zp = Math.max(zp, ez); else zm = Math.max(zm, ez); } } }
        if (p.y > H - 0.05) continue;
        xp = Math.max(xp, P.x0 + m + r - p.x); xm = Math.max(xm, p.x + r - (P.x1 - m)); zp = Math.max(zp, P.z0 + m + r - p.z); zm = Math.max(zm, p.z + r - (P.z1 - m)); yp = Math.max(yp, 0.04 + r - p.y);
        if (Math.abs(p.y - G.y + 0.3) < 1.1) { const dx = p.x - G.x, dz = p.z - G.z, o = Math.hypot(dx, dz), brak = 0.7 + r - o; if (brak > 0 && brak > Math.hypot(gx, gz)) { gx = dx / (o + 1e-4) * brak; gz = dz / (o + 1e-4) * brak; } }
      }
      if (ob.pudlo) for (const q of ob.pudlo) { const p = _e.copy(q).applyMatrix4(ol.dlon.matrixWorld); xp = Math.max(xp, P.x0 - p.x); xm = Math.max(xm, p.x - P.x1); zp = Math.max(zp, P.z0 - p.z); zm = Math.max(zm, p.z - P.z1); yp = Math.max(yp, 0.02 - p.y); if (Math.abs(p.x - c.x) > R - 0.1 || Math.abs(p.z - c.z) > R - 0.1) ym = Math.max(ym, p.y - H); }
      if (ob.obrys) for (const q of ob.obrys) { const p = _e.copy(q).applyMatrix4(ol.dlon.matrixWorld), dx = p.x - G.x, dz = p.z - G.z, o = Math.hypot(dx, dz), brak = 0.8 - o; if (brak > 0 && brak > Math.hypot(gx, gz)) { gx = dx / (o + 1e-4) * brak; gz = dz / (o + 1e-4) * brak; } }
      const px = xp - xm + gx, py = yp - ym, pz = zp - zm + gz; if (Math.abs(px) + Math.abs(py) + Math.abs(pz) < 1e-4) break;
      W.x += px; W.y += py; W.z += pz; if (px * vW.x < 0) vW.x = 0; if (py * vW.y < 0) vW.y = 0; if (pz * vW.z < 0) vW.z = 0;
    }
    // styk: co dotyka ręki, odrywa się i leci dalej samo; cel chwytu tylko zatrzymuje palce
    const K = ol.K, tr = ob.tr; tr.clear(); for (const t of ob.dot) t[0] = t[1] = t[2] = false; ob.dotDlon = false; let nS = 0, nM = 0, gdzie = null;
    // widz w dłoni: palce stają na pionowej płycie tej grubości co on, wszystkie na tej samej głębokości, więc żaden nie zagina się przed twarzą
    if (ob.lalka) { const L = ob.lalka, nx = _a.set(0, 0, 1).applyQuaternion(ob.q), az = L.a.dot(nx); for (const k of K) if (k.i >= 0 && k.i < 4 && Math.abs(k.p.dot(nx) - az) < L.r + k.r && k.p.y > L.a.y - 0.25 && k.p.y < L.b.y + 0.3) ob.dot[k.i][k.j] = true; }
    for (const k of K) { if (k.p.y - k.r > H + 0.6) continue; P.wKuli(k.p, k.r, (b) => { if (ob.pomin.has(b)) { if (k.i >= 0) ob.dot[k.i][k.j] = true; else if (k.j >= 3) ob.dotDlon = true; } else if (!b.wolne && !b.trzymany && !b.ukryte && !tr.has(b)) tr.set(b, k); }); }
    if (ob.trzym) { const kp = ob.kP ||= { p: V(), v: vW, r: 0 }; for (const [k] of ob.trzym) { kp.p.copy(k.p); P.wBryle(k, (b) => { if (!b.wolne && !b.trzymany && !b.ukryte && (!b.pole || b.rodzaj === 'sufit') && !tr.has(b)) tr.set(b, kp); }); } }
    for (const [b, k] of tr) { _a.subVectors(b.p, k.p).normalize(); const sp = Math.min(k.v.length(), 9), pch = 0.5 + 0.25 * sp; if (P.odczep(b, V(k.v.x * 0.6 + _a.x * pch + rnd(-0.3, 0.3), k.v.y * 0.6 + _a.y * 0.4 + rnd(-0.5, 0.1), k.v.z * 0.6 + _a.z * pch + rnd(-0.3, 0.3)))) { gdzie = b.p; if (b.pole) { nS++; this.kurz(b.p.x, b.p.y - 0.05, b.p.z, 3, 0.25); } else nM++; } }
    if (nS) { P.podparcie(); dzw.graj('gruz', gdzie, rnd(0.6, 1), { ref: 3, przerwa: 0.14 }); this.wibracja(0.45, 120); if (this.raz('przebicie', 0)) { dzw.graj('pekniecie', gdzie, 1.2, { ref: 3 }); this.wibracja(0.9, 300); } }
    if (nM) dzw.graj('drewno', gdzie, rnd(0.6, 0.9), { ref: 3, przerwa: 0.25, tempo: rnd(0.7, 1) });
    ob.bezKaps -= dt; this.ol_kapsuly(ob.bezKaps <= 0); this.ol_niesie();
  },
  // głowa czuwa nisko nad dachem za dziurą i patrzy na widza; w scenie z okiem zniża się do samej dziury
  ol_glowa(dt, u) {
    const { ob, ol, glowa: G, P, dzw } = this, { s, c } = ob, H = P.H; if (u < 12.6 || ob.koniec) return;
    const w = zak(T_OKO, T_OKO + 2, u) * (1 - zak(T_REKA - 1.5, T_REKA - 0.1, u)), t = u - T_OKO, widzi = t > 4.2 && u < T_REKA - 1.4, xo = lerp(0.2, 0.03, zak(4.2, 4.6, t)), od = (RH - 0.12) * s;
    const dol = _a.set(c.x + xo * s + 0.12 * od, H + lerp(1.05, 0.95, zak(4.2, 4.6, t)) * s + 0.99 * od, c.z), cel = _b.copy(ob.czaszka).lerp(dol, w); ob.bark0.copy(cel).addScaledVector(GLOWA, -s);
    if (ob.zywa && w < 0.99) cel.addScaledVector(_c.subVectors(ol.B, ob.bark0), 0.35 * (1 - w)); ob.cz.lerp(cel, Math.min(1, dt * 4));
    const ku = _c.set(dol.x - 0.12 * od * 3, dol.y - 3 * od, dol.z).lerp(G, 1 - w), patrz = w > 0.5 ? (widzi ? G : t < 3.1 ? _d.set(c.x + 1.2 * s, 0, c.z - 1.9 * s) : _d.set(c.x - 0.3 * s, 0, c.z + 2.0 * s)) : ob.patrz && ob.zywa ? ol.zDloni(0, -0.3, 0.78, _d) : G;
    this.okoP.copy(ol.glowa(dt, ob.cz, ku, patrz, w > 0.5 ? lerp(1, 0.76, zak(4.2, 4.6, t)) : 0.85, widzi ? 0.075 : w > 0.5 ? 0.2 : 0.11));
    if (w > 0) { this.raz('widzi', T_OKO + 4.2, () => { dzw.graj('smyk', null, 0.6, { rozrzut: 0 }); this.wibracja(0.5, 200); }); this.raz('pomruk', T_OKO + 4.9, () => dzw.graj('rzezi', this.okoP, 1.3, { tempo: 0.36, ref: 5 })); this.raz('pomruk2', T_OKO + 7.4, () => dzw.graj('rzezi', this.okoP, 1.1, { tempo: 0.3, ref: 5 })); dzw.petla('oddech', 0.8 * w, this.okoP, 0.5, 5); if (widzi) dzw.petla('serce', 0.7, null, 1.4); }
  },
  k_olbrzym(dt, u) {
    const { dzw, P, glowa: G, ol, ob } = this, { s, c, R } = ob, H = P.H, KR = [3.0, 5.2, 7.2, 8.8, 10.2], j = this.wlaczone(u, 99, [[7.2, 0.12, 0.4], [8.8, 0.16, 0.6], [10.2, 0.3, 0.8], [12.1, 0.2, 0.7]]), wyrw = zak(13.35, 14.8, u), T2 = T_CEL + ob.nC * DL;
    // kroki coraz bliżej: z sufitu sypie się kurz
    KR.forEach((t, i) => this.raz('kr' + i, t, () => { dzw.graj('huk', _a.set(c.x + 9 - i * 1.6, 0, c.z + 2), 0.45 + 0.17 * i, { tempo: 0.5, ref: 7 }); this.wibracja(0.25 + 0.15 * i, 260); for (let n = 0; n < 3 + i * 2; n++) this.kurz(rnd(P.x0 + 0.5, P.x1 - 0.5), H - 0.05, rnd(P.z0 + 0.5, P.z1 - 0.5), 2, 0.12 + 0.03 * i); }));
    this.raz('jek', 11.0, () => dzw.graj('jek', c, 1, { ref: 4, tempo: 0.8 })); dzw.petla('dron', 0.4);

    // ---- palce przebijają sufit od góry, zaginają się pod nim i wyrywają płat; reszta sufitu nad dziurą sypie się do pokoju
    this.raz('o0', 11.6, () => { ob.zywa = ob.przezSufit = true; ob.W.set(c.x - 0.5 * R, H + 2.9 * s, c.z); ob.vW.set(0, 0, 0); uklad(_a.set(0.12, -1, 0), _b.set(-1, -0.12, 0), ob.q); ob.qm.copy(ob.q); this.ol_cel(ob.W, ob.q, 3, 4); this.ol_palce('prosto', 0.5, 3); ob.rozCel = ob.roz = 1.15; for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) ol.kp[i][k] = ob.kpCel[i][k]; ob.nowa = ol.nowe = ol.swieze = true; });
    this.raz('o1', 11.95, () => { ob.cel.W.y = H + 1.5 * s; ob.om = 11; });
    this.raz('o2', 12.75, () => { const x0 = c.x - 0.5 * R; ob.nios = ob.dziura.filter((k) => !k.wolne && k.p0.x > x0 - 0.1 && k.p0.x < x0 + 1.25 * s && Math.abs(k.p0.z - c.z) < 0.75 * s); ob.pomin = new Set(ob.nios); ob.owij = true; this.ol_palce('hak', 0.6, 2.4); });
    this.raz('o3', 13.35, () => {
      this.ol_chwyc(ob.nios); ob.owij = false; ob.pomin.clear(); for (const k of ob.dziura) if (!k.wolne && !k.trzymany) ob.spad.push([u + 0.1 + 0.55 * Math.abs(k.p0.x - (c.x - 0.5 * R)) / R + rnd(0.3), k]);
      uklad(_a.set(0.45, -0.9, 0), _b.set(-0.9, -0.45, 0), _q); this.ol_cel(_c.set(c.x - 0.1 * R, H + 3.2 * s, c.z), _q, 2.3, 2.5); dzw.graj('wrota', c, 1.2, { ref: 5, rozrzut: 0 }); dzw.graj('huk', c, 1.1, { ref: 5 }); this.wibracja(1, 900);
      for (const k of P.ciala) if (k.nazwa === 'Lampa' && !k.wolne && Math.abs(k.p0.x - c.x) < R + 0.3 && Math.abs(k.p0.z - c.z) < R + 0.3) P.odczep(k, V(0, -0.5, 0));
    });
    for (let i = ob.spad.length - 1; i >= 0; i--) if (ob.spad[i][0] <= u) { const k = ob.spad.splice(i, 1)[0][1]; if (P.odczep(k, V(rnd(-0.5, 0.5), rnd(-1.2, -0.2), rnd(-0.5, 0.5)))) { this.kurz(k.p0.x, H - 0.1, k.p0.z, 3, 0.28); dzw.graj('gruz', k.p0, rnd(0.5, 0.9), { ref: 2.5, przerwa: 0.12 }); } }
    if (u > 13.4 && u < 16.5) for (const k of ob.brzeg) if (!k.wolne && Math.random() < dt * 0.9) { P.odczep(k, V(rnd(-0.6, 0.6), rnd(-1, 0.3), rnd(-0.6, 0.6))); this.kurz(k.p0.x, H - 0.1, k.p0.z, 4, 0.3); dzw.graj('gruz', k.p0, rnd(0.5, 0.9), { ref: 2.5, przerwa: 0.12 }); }
    // wyrwany płat ląduje za ścianą, a ręka odsuwa się na dach obok dziury
    this.raz('o4', 14.55, () => this.ol_cel(_c.set(c.x + R + 0.5 * s, H + 2.7 * s, c.z - 0.5 * R), null, 3));
    this.raz('o5', 15.2, () => { this.ol_pusc(() => [V(rnd(3, 5), rnd(0.5, 2), rnd(-3, -1)), V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3))]); ob.przezSufit = false; uklad(_a.set(-0.96, -0.25, 0.1), GORA, _q); this.ol_cel(ob.spocz, _q, 2.2, 2.5); this.ol_palce('luz', 0.6, 2); ob.rozCel = 1; });

    // ---- ręka wraca: znad krawędzi dziury wsuwa się palcami w dół i maca po pokoju
    this.raz('r0', T_REKA, () => { uklad(_a.set(-0.15, -1, 0), _b.set(0.99, -0.15, 0), _q); this.ol_cel(_c.set(c.x + 0.2 * R, H + 2.7 * s, c.z), _q, 2.2, 2.5); this.ol_palce('szpon', 0.6, 2); ob.rozCel = 1.25; });
    this.raz('r1', T_REKA + 1.15, () => { ob.cel.W.y = H - 0.15 * s; ob.om = 2; });
    if (u > T_REKA + 1.9 && u < T_CEL) { const a = 0.55 * Math.sin((u - T_REKA - 1.9) * 2.6), ca = Math.cos(a), sa = Math.sin(a); uklad(_a.set(-0.15 * ca, -1, 0.15 * sa), _b.set(0.99 * ca, -0.15, -0.99 * sa), ob.cel.q); for (let i = 0; i < 4; i++) { ob.kpCel[i][0] = 0.3 + 0.22 * Math.sin(u * 3.1 + i * 1.4); ob.kpCel[i][1] = 0.55 + 0.25 * Math.sin(u * 2.7 + i); } }

    // ---- po kolei dwa meble: dłoń zawisa nad meblem, opada na niego, palce go obejmują, unosi i niszczy
    // mebel wybierany dopiero w chwili, gdy ręka po niego sięga: musi jeszcze stać na swoim miejscu (poprzedni rzut mógł go przewrócić)
    for (let i = ob.cele.length; i < ob.nC && u >= T_CEL + i * DL; i++) { const g = ob.kand.find((g) => !ob.cele.includes(g) && g.L.every((k) => !k.wolne && !k.ukryte)); if (g) ob.cele.push(g); else ob.nC = i; }
    ob.cele.forEach((g, i) => {
      const T = T_CEL + i * DL, t = u - T, K = 'c' + i; if (t < 0 || t >= DL) return; const kruchy = g.L.length >= 4, akcja = kruchy && (i === 0 || ob.cele[0].L.length < 4) ? 'miazdzy' : 'rzut';
      this.raz(K + 'a', T, () => { const y = Math.min(g.top + 1.0 * s, H - 0.45 * s); uklad(_a.copy(g.f).setY(-clamp((y - g.top - 0.4 * s) / (1.1 * s), 0, 0.22)), GORA, _q); g.Wn = V(g.sr.x + (g.e - 1.2 * s) * g.f.x, y, g.sr.z + (g.e - 1.2 * s) * g.f.z); this.ol_cel(g.Wn, _q, 2.3, 2.8); ob.pomin = new Set(g.L); this.ol_palce('otwarta', 0.3, 2.5); ob.rozCel = 1.3; ob.patrz = true; });
      if (!this.wyk.has(K + 'b') && t > 1.6 && (ob.W.distanceTo(g.Wn) < 0.07 * s || t > 3.0)) this.raz(K + 'b', 0, () => { ob.opada = true; ob.om = 5; });
      if (ob.opada) { if (ob.dotDlon || ob.W.y <= g.top + 0.24 * s) { ob.opada = false; ob.cel.W.copy(ob.W); ob.vW.multiplyScalar(0.15); dzw.graj('huk', g.sr, 0.7, { tempo: 0.8, ref: 4 }); dzw.graj('drewno', g.sr, 0.8, { tempo: 0.8, ref: 3 }); this.wibracja(0.5, 180); for (let n = 0; n < 3; n++) this.kurz(g.sr.x, g.top, g.sr.z, 2, 0.2); } else ob.cel.W.y = Math.max(g.top, ob.cel.W.y - 1.4 * s * dt); }
      this.raz(K + 'c', T + 3.7, () => { if (ob.opada) { ob.opada = false; ob.cel.W.copy(ob.W); } ob.owij = true; this.ol_palce('zacisk', 0.9, 2.3); ob.rozCel = 1; dzw.graj('szur', g.sr, 0.9, { ref: 3 }); });
      this.raz(K + 'd', T + 4.7, () => {
        if (g.L.some((k) => k.wolne || k.ukryte)) { g.pusty = true; ob.owij = false; ob.pomin.clear(); this.ol_palce('luz', 0.6, 2.5); return; }      /* mebel zdążył się przewrócić: ręka zamyka się na pustym */
        for (const k of P.ciala) if ((k.rodzaj === 'mebel' || k.rodzaj === 'kawalek') && k.rb && !k.wolne && !g.L.includes(k) && k.nazwa !== 'Lampa' && Math.hypot(k.p0.x - g.s.x, k.p0.z - g.s.z) < g.R && k.p0.y > g.top - 0.45 && (k.r || 0.2) < 0.6) P.odczep(k, V(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1)));      /* to, co stało na meblu, spada */
        this.ol_chwyc(g.L, g); ob.owij = false; ob.pomin.clear(); for (let n = 0; n < 5; n++) for (let k = 0; k < 3; k++) ob.kpCel[n][k] = ol.kp[n][k];
        const mg = R - 0.5 * s; g.dTop = ob.W.y - g.top; g.Wl = V(clamp(c.x + 0.3 * s + ob.W.x - g.srB.x, c.x - mg, c.x + mg), Math.min(H + 1.2 * s, ob.W.y + clamp(1.25 - g.dol, 0.5, 1.6)), clamp(c.z + ob.W.z - g.srB.z, c.z - mg, c.z + mg));
        /* w ciasnym pokoju mebel uniesiony pod dziurę ocierałby się o widza: wtedy zostaje nisko i jest wleczony */
        let blisko = 9; for (const q of ob.obrys) { _e.copy(q).applyMatrix4(ol.dlon.matrixWorld); blisko = Math.min(blisko, Math.hypot(_e.x + g.Wl.x - ob.W.x - G.x, _e.z + g.Wl.z - ob.W.z - G.z)); }
        g.nisko = blisko < 0.95; if (g.nisko) g.Wl.set(ob.W.x, Math.min(H - 0.42 * s, ob.W.y + 0.5), ob.W.z).lerp(_e.set(c.x + 0.3 * s, g.Wl.y, ob.W.z), 0.25);
        this.ol_cel(g.Wl, null, 2.1, 2); dzw.graj('drewno', g.sr, 1.1, { tempo: 0.7, ref: 3 }); this.wibracja(0.6, 200);
      });
      if (g.pusty) { /* nic do zrobienia */ } else if (akcja === 'miazdzy') {
        this.raz(K + 'e', T + 6.3, () => { this.ol_palce('piesc', 1.1, 8); dzw.graj('zgniot', ob.W, 1.2, { ref: 4, rozrzut: 0 }); });
        this.raz(K + 'f', T + 6.5, () => { const sr = ol.zDloni(0, -0.3, 0.8, V()); this.ol_pusc((k) => [_e.copy(k.p).sub(sr).normalize().multiplyScalar(rnd(1.5, 4)).add(_f.set(0, rnd(-1, 1), 0)).clone(), V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6))]); ob.bezKaps = 0.25; dzw.graj('drewno', sr, 1.2, { tempo: 0.6, ref: 4 }); dzw.graj('gruz', sr, 1, { ref: 4 }); this.wibracja(1, 500); for (let n = 0; n < 6; n++) this.kurz(sr.x, sr.y, sr.z, 3, 0.35); });
      } else {
        // zamach i rzut: w ten punkt ściany, do którego jest daleko, a tor mija widza szerokim łukiem (drugi mebel leci gdzie indziej niż pierwszy)
        this.raz(K + 'e', T + 5.9, () => {
          const sr = V(); for (const q of ob.pudlo) sr.add(_e.copy(q).applyMatrix4(ol.dlon.matrixWorld)); sr.multiplyScalar(1 / 8); let rob = 0; for (const q of ob.pudlo) { _e.copy(q).applyMatrix4(ol.dlon.matrixWorld); rob = Math.max(rob, Math.hypot(_e.x - sr.x, _e.z - sr.z)); } rob *= 0.8;
          const kand = []; for (let z = P.z0 + 0.6; z < P.z1 - 0.55; z += 0.4) kand.push(V(P.x1, 1.1, z)); for (let x = Math.max(G.x + 1.2, P.x0 + 0.6); x < P.x1 - 0.55; x += 0.4) kand.push(V(x, 1.0, P.z0), V(x, 1.0, P.z1));
          let naj = null, najW = -1e9; for (const k of kand) {
            const dx = k.x - sr.x, dz = k.z - sr.z, dal = Math.hypot(dx, dz), tt = clamp(((G.x - sr.x) * dx + (G.z - sr.z) * dz) / (dal * dal), 0, 1), bok = Math.hypot(sr.x + dx * tt - G.x, sr.z + dz * tt - G.z) - rob;
            const w = Math.min(dal, 4.5) + 0.4 * Math.min(bok, 2) - (bok < 0.75 ? 6 + (0.75 - bok) * 4 : 0) - (ob.rzut && ob.rzut.distanceTo(k) < 1.6 ? 2 : 0); if (w > najW) { najW = w; naj = k; }
          }
          ob.rzut = g.celR = naj; const dx = naj.x - sr.x, dz = naj.z - sr.z, dal = Math.hypot(dx, dz); g.kx = dx / dal; g.kz = dz / dal; g.droga = g.nisko ? Math.max(1.2 * s, dal - rob / 0.8 - 0.5) : 1.6 * s; ob.cel.W.x = g.Wl.x - g.kx * 0.6 * s; ob.cel.W.z = g.Wl.z - g.kz * 0.6 * s; ob.om = 2.8;
        });
        const kx = g.kx || 0, kz = g.kz || 0;
        this.raz(K + 'f', T + 6.6, () => { ob.cel.W.x = g.Wl.x + kx * (g.droga + 0.5); ob.cel.W.z = g.Wl.z + kz * (g.droga + 0.5); ob.cel.W.y = Math.min(ob.W.y, H + g.dTop - 0.25); ob.om = g.nisko ? 7 : 9; dzw.graj('smyk', ob.W, 0.5); });
        if (this.wyk.has(K + 'f') && ob.trzym && (((ob.W.x - g.Wl.x) * kx + (ob.W.z - g.Wl.z) * kz > (g.nisko ? g.droga - 0.25 : 0.3 * s) && ob.W.y < H + g.dTop - 0.1) || t > (g.nisko ? 7.2 : 6.95))) {
          const sr = V(); for (const q of ob.pudlo) sr.add(_e.copy(q).applyMatrix4(ol.dlon.matrixWorld)); sr.multiplyScalar(1 / 8); const cel = g.celR, kier = cel.clone().sub(sr), dal = kier.length(); kier.multiplyScalar(11 / dal);
          const L = ob.trzym.map((x) => x[0]); this.ol_pusc(() => [V(kier.x + rnd(-0.5, 0.5), kier.y + 1.2 + rnd(-0.4, 0.4), kier.z + rnd(-0.5, 0.5)), V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4))]); this.ol_palce('rozcap', 0.2, 9); ob.rozCel = 1.5; ob.lot = [u + 1.2, L, kier.clone(), false]; ob.cel.W.x = ob.W.x + kx * 0.2 * s; ob.cel.W.z = ob.W.z + kz * 0.2 * s; ob.om = 4;
        }
      }
      this.raz(K + 'h', T + 7.5, () => { uklad(_a.set(-0.2, -1, 0), _b.set(0.98, -0.2, 0), _q); this.ol_cel(_c.set(c.x, H - 0.2 * s, c.z), _q, 2.2, 2.5); this.ol_palce('luz', 0.6, 2.5); ob.rozCel = 1.1; ob.patrz = false; });
    });
    // rzucony mebel przewraca to, w co trafi po drodze
    if (ob.lot && u < ob.lot[0]) {
      const tr = ob.tr, v0 = ob.lot[2]; let mur = null; tr.clear(); for (const k of ob.lot[1]) P.wBryle(k, (b) => { if (b.wolne || b.trzymany || b.ukryte) return; if (b.pole) { if (b.rodzaj === 'sciana' && !ob.lot[3]) mur = b; } else if (!tr.has(b)) tr.set(b, k); });
      for (const [b, k] of tr) { P.odczep(b, V(v0.x * 0.55 + rnd(-0.6, 0.6), Math.abs(v0.y) * 0.3 + rnd(0.4, 1.4), v0.z * 0.55 + rnd(-0.6, 0.6))); k.rb.setLinvel({ x: v0.x * 0.8, y: Math.max(k.rb.linvel().y, 0.5), z: v0.z * 0.8 }, true); }
      if (tr.size) { v0.multiplyScalar(0.8); dzw.graj('drewno', tr.keys().next().value.p, 1, { ref: 4, przerwa: 0.2 }); this.wibracja(0.6, 150); }
      if (mur) { const p = mur.p; ob.lot[3] = true; P.przebij(p, 0.8, _e.copy(v0).multiplyScalar(0.45)); for (const k of ob.lot[1]) k.rb.setLinvel({ x: v0.x * 0.35, y: k.rb.linvel().y, z: v0.z * 0.35 }, true); dzw.graj('huk', p, 1.2, { ref: 5 }); dzw.graj('drewno', p, 1.1, { tempo: 0.7, ref: 5 }); this.wibracja(1, 380); for (let n = 0; n < 6; n++) this.kurz(p.x + rnd(-0.4, 0.4), p.y + 0.3, p.z + rnd(-0.4, 0.4), 3, 0.35); }
    }

    // ---- na koniec dłoń zawisa ukosem nad widzem, rozczapierza palce, nakrywa go od góry i wynosi przez dziurę nad dach.
    // Tam olbrzym ogląda go z bliska, po czym obraca dłoń tak, że widz ma przed sobą wieżę kościoła nad miastem.
    if (u >= T2) {
      const t = u - T2, mi = this.mi?.cale ? this.mi : null, T_L = 4.6, T_C = 8.2, T_O = 10.8, T_W = 14.6, T_K = 20.2;
      this.raz('f0', T2, () => { uklad(_a.set(-0.8, -0.6, 0), _b.set(-0.6, 0.8, 0), ob.qAt); this.ol_cel(null, ob.qAt, 2, 2.2); this.ol_palce('rozcap', 0.2, 2.5); ob.rozCel = 1.6; ob.patrz = false; });
      if (t < 3.3) { ob.cel.W.copy(G).add(_a.set(0.92, 0.38, 0).multiplyScalar(1.5 * s + 0.75)).add(_a.set(0.1, 0.2, 0)).sub(_b.set(0, -0.30 * s, 0.78 * s).applyQuaternion(ob.qAt)); for (let i = 0; i < 4; i++) { ob.kpCel[i][0] = -0.14 + 0.07 * Math.sin(t * 3 + i); ob.kpCel[i][1] = 0.14 + 0.08 * Math.sin(t * 3.4 + i * 1.7); } }
      this.raz('ryk', T2 + 2.2, () => dzw.graj('rzezi', ol.g.position, 1.4, { tempo: 0.3, ref: 5 })); dzw.petla('serce', t < T_C ? 0.9 : 0.5, null, 1.7);
      // chwyt z góry: wnętrze dłoni nad głową, palce w lewo i w dół po boku widza, nadgarstek po prawej; przód zostaje odsłonięty
      this.raz('f1', T2 + 3.3, () => { const G0 = ob.G0 = G.clone(); ob.qG = uklad(_a.set(0, 0, -1), _b.set(0, 1, 0), Q()); ob.WG = V(G0.x - 0.1 * s, G0.y + 0.32 + 0.21 * s, G0.z + 0.99 * s - 0.27); ob.wolno = true; this.ol_cel(ob.WG, ob.qG, 9, 9); ob.rozCel = 1.25; dzw.graj('wrzask', null, 0.9, { rozrzut: 0, tempo: 0.6 }); this.wibracja(1, 600); });
      this.raz('f2', T2 + 3.62, () => { ob.lalka = { r: 0.27, a: V(), b: V() }; ob.owij = true; this.ol_palce('piesc', 0.9, 5); ob.rozCel = 1; dzw.graj('zgniot', null, 0.8, { rozrzut: 0 }); dzw.graj('huk', null, 0.7, { rozrzut: 0, tempo: 0.7 }); this.wibracja(1, 350); });
      // w mgnieniu, gdy dłoń zasłania wszystko, noc nad dziurą zamienia się w prawdziwe miasto wokół pokoju
      if (t > 3.74 && t < 3.9) this.mrok = 1; this.raz('f3', T2 + 3.8, () => { if (mi) { ob.wieza = mi.poziomo(ob.G0); mi.widac = true; } });
      if (ob.G0 && t >= T_L) {
        const G0 = ob.G0, e = clamp((t - T_L) / (T_C - T_L)), cx = c.x + R + 2.6 * s - (RH * s + 3.4), wz = gl((t - T_O) / (T_W - T_O)), cy = H + 3 * s + 0.3, p = ob.pW ||= V(), q = ob.qW ||= Q();
        const ex = gl(e / 0.42), ey = 0.11 * gl(e / 0.2) + 0.89 * gl((e - 0.3) / 0.7), zh = c.z - 0.35 * s + 0.27;
        p.set(lerp(G0.x, c.x - 0.25 * s, ex) + (cx - (c.x - 0.25 * s)) * gl((e - 0.55) / 0.45), lerp(G0.y, cy, ey) + 9 * wz, lerp(G0.z, zh, ex) + (c.z + 0.4 * s - zh) * gl((e - 0.55) / 0.45));
        if (t > T_C) { p.y += 0.07 * Math.sin((t - T_C) * 1.3) * zak(T_C, T_C + 1.5, t); p.z += 0.05 * Math.sin((t - T_C) * 0.9) * zak(T_C, T_C + 1.5, t); }      /* dłoń żywej istoty nigdy nie stoi całkiem nieruchomo */
        // obrót najkrótszą drogą: z twarzą w twarz z olbrzymem ku wieży
        const W = ob.wieza, kat = W ? Math.atan2(-(W.z - p.z), W.x - p.x) : Math.PI / 2; q.setFromAxisAngle(GORA, kat * wz);
        this.ustawRig(G0, p, q); ob.q.copy(q).multiply(ob.qG); ob.qm.copy(ob.q); ob.cel.q.copy(ob.q); ob.W.copy(ob.WG).sub(G0).applyQuaternion(q).add(p); ob.cel.W.copy(ob.W); ob.vW.set(0, 0, 0);
        ob.czaszka.y = H + 3.0 * s + 5 * wz; dzw.petla('wiatr', 0.5 * zak(H, H + 2, p.y) + 0.3 * wz, null, 0.9);
        (ob.uw ||= V()).copy(t < T_O + 0.8 || !W ? (t < T_O + 0.8 ? this.okoP : _a.set(p.x, p.y, p.z - 30)) : _a.set(W.x, p.y - 4, W.z));
        this.raz('f4', T2 + T_L, () => { dzw.graj('zgrzyt', null, 0.6, { rozrzut: 0, tempo: 0.7 }); this.wibracja(0.7, 400); }); this.raz('f5', T2 + T_C + 0.4, () => dzw.graj('rzezi', this.okoP, 1.5, { tempo: 0.33, ref: 6 })); this.raz('f6', T2 + T_O, () => dzw.graj('jek', this.okoP, 0.8, { tempo: 0.6, ref: 6 }));
        this.raz('f7', T2 + T_K - 0.9, () => { this.ol_palce('piesc', 1, 1.2); ob.lalka.r = 0.2; dzw.graj('zgniot', null, 1, { rozrzut: 0, tempo: 0.8 }); this.wibracja(1, 900); });
      }
      if (ob.lalka) { const G0 = ob.G0, q = ob.qW, p = ob.pW; ob.lalka.a.set(G0.x, 0.1, G0.z); ob.lalka.b.set(G0.x, G0.y + 0.1, G0.z); if (q && t >= T_L) for (const k of [ob.lalka.a, ob.lalka.b]) k.sub(G0).applyQuaternion(q).add(p); }
      if (t > T_K) { this.mrok = 1; if (t > T_K + 0.1 && !ob.koniec) { ob.koniec = true; ob.zywa = false; ol.zero(); this.ol_kapsuly(false); dzw.petla('wiatr', 0); if (mi) mi.widac = false; } } if (t > T_K + 2.3) return this.dalej();
    }
    this.ol_glowa(dt, u); if (ob.zywa) this.ol_reka(dt);

    // światło: po wyrwaniu sufitu lampy ledwo świecą, a przez dziurę wpada zimna poświata, w której ręka rzuca cień
    const l = 0.8 * j * (1 - 0.72 * wyrw) * (u > 13 ? 0.85 + 0.15 * Math.sin(u * 7) * Math.sin(u * 2.3) : 1); this.nb.visible = u > 12 && !this.mi?.widac; SW.uLampa.value = 0.5 * l;
    if (wyrw > 0) { const Lp = _a.set(c.x + 0.3, H + 1.5, c.z); swiatlo(0, Lp, 1.0 * wyrw, 1.3 * wyrw, 1.9 * wyrw, 0.05); U.uCienS.value = 0.94; this.cien.ustaw(Lp, _b.set(c.x - 0.2, 0, c.z), 118); swiatlo(1, this.L0, 1.25 * l, 1.2 * l, 1.1 * l, 0.17); swiatlo(2, _b.set(c.x, H - 0.7, c.z), 0.5 * wyrw, 0.42 * wyrw, 0.3 * wyrw, 0.5); U.uAmbS.value.setRGB(0.4, 0.46, 0.6); } else this.sufitowe(l);
  },
};
