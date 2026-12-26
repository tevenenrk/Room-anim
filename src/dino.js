import * as THREE from 'three';
import { V, Q, X, Y, clamp, lerp, gl, rnd, staw, obrotMiedzy, SprezynaV } from './matma.js';
import { material } from './skora.js';

// Wspólne ciało dinozaura: siatki ze skórą, kości ustawiane wprost w układzie pokoju, oczy z powiekami i nogi,
// których stopy naprawdę stoją na ziemi (krok zaczyna się dopiero, gdy ciało odjedzie od stopy).

function teksturaOka(kol) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = kol.bialko; g.fillRect(0, 0, 128, 128);
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 46); r.addColorStop(0, kol.srodek); r.addColorStop(0.55, kol.tecz); r.addColorStop(0.9, kol.brzeg); r.addColorStop(1, '#0a0705'); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
  g.globalAlpha = 0.35; for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283 + Math.random() * 0.05; g.strokeStyle = i % 2 ? '#1a0d04' : '#ffd98a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * (34 + Math.random() * 10), 64 + Math.sin(a) * (34 + Math.random() * 10)); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#020101'; g.beginPath(); g.ellipse(64, 64, kol.zr[0], kol.zr[1], 0, 0, 7); g.fill(); g.fillStyle = kol.skora; g.fillRect(128, 0, 128, 128); g.globalAlpha = 0.3; for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(128 + Math.random() * 128, Math.random() * 128, 30, 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Dino {
  constructor(gltf, { luski = 0.16, promienOka = 0.055, oko } = {}) {
    const dane = gltf.scene.userData; this.kosci = dane.kosci.map(([n, p]) => ({ n, p0: V(...p), P: V(...p), R: Q() })); this.K = {}; for (const k of this.kosci) this.K[k.n] = k;
    // gałki oczne i powieki mają własne kości, dopisane na końcu
    this.oczy = []; for (const [l, s] of [['L', 1], ['P', -1]]) { const p = V(s * dane.oko[0], dane.oko[1], dane.oko[2]), k = { n: 'oko' + l, p0: p, P: p.clone(), R: Q(), s }; this.kosci.push(k); this.K[k.n] = k; this.oczy.push(k); }
    const B = this.kosci.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.B = B;
    this.szkielet = new THREE.Skeleton(B, this.kosci.map((k) => new THREE.Matrix4().makeTranslation(-k.p0.x, -k.p0.y, -k.p0.z)));
    this.g = new THREE.Group(); this.g.name = 'dino'; this.siatki = []; const I = new THREE.Matrix4();
    const dodaj = (geo, mat, nazwa) => { const m = new THREE.SkinnedMesh(geo, mat); m.name = nazwa; m.bind(this.szkielet, I); m.bindMode = 'detached'; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.g.add(m); this.siatki.push(m); return m; };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return; const s = o.material;
      if (s.map) { for (const t of [s.map, s.normalMap, s.roughnessMap]) t.anisotropy = 4; dodaj(o.geometry, material('skora', { map: s.map, normalMap: s.normalMap, orm: s.roughnessMap, skala: Math.round((dane.skala?.[o.name] || 4) / luski) }), o.name); }
      else dodaj(o.geometry, material('twarde', { vertexColors: true, roughness: 0.3 }), o.name);
    });
    dodaj(this.geoOczu(promienOka), material('oko', { map: teksturaOka(oko), roughness: 0.1, side: THREE.DoubleSide }), 'oczy').castShadow = false;
    this.czas = 0; this.mrug = 0; this.doMrug = 2; this.zmruz = 0; this.wzrok = V(0, 0, 1); this._a = V(); this._b = V(); this._q = Q(); this._m = new THREE.Matrix4(); this._s = V(1, 1, 1);
  }
  geoOczu(r) {
    const P = [], N = [], U = [], S = [], W = [], I = []; const nr = (n) => this.kosci.findIndex((k) => k.n === n);
    const kula = (kosc, c, R, s, powieka) => { const n = 18, m = powieka ? 8 : 14, b = P.length / 3, od = powieka ? -0.15 : 0, d = powieka ? Math.PI * 0.62 : Math.PI;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = powieka ? od + (j / m) * d : (j / m) * d, f = powieka ? (i / n) * Math.PI : (i / n) * Math.PI * 2; let v;
        if (powieka) v = V(Math.sin(f) * Math.sin(a) * s, Math.cos(a) * Math.sin(f), Math.cos(f)); else v = V(Math.cos(a) * s, Math.sin(a) * Math.sin(f), Math.sin(a) * Math.cos(f) * s);
        P.push(c.x + v.x * R, c.y + v.y * R, c.z + v.z * R); N.push(v.x, v.y, v.z); if (powieka) U.push(0.52 + 0.46 * (i / n), 0.05 + 0.9 * (j / m)); else { const q = Math.min(1, a / 1.15) * 0.36; U.push(0.25 + Math.cos(f) * q * 0.5 * 1.36, 0.5 + Math.sin(f) * q * 1.36); } S.push(kosc, 0, 0, 0); W.push(1, 0, 0, 0); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } };
    for (const o of this.oczy) { const l = o.n.slice(-1); o.r = r; const c = o.p0; kula(nr(o.n), c, r, o.s, false); kula(nr('powieka' + l), this.K['powieka' + l].p0, r * 1.1, o.s, true); }
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4)); g.setIndex(I); return g;
  }
  // punkt z pozy spoczynkowej przeniesiony przez kość
  pkt(kosc, p, out = V()) { const k = typeof kosc === 'string' ? this.K[kosc] : kosc; return out.copy(p).sub(k.p0).applyQuaternion(k.R).add(k.P); }
  // kość-dziecko: staw niesie rodzic, obrót względny r (opcjonalnie)
  dziecko(k, rodzic, r) { if (typeof k === 'string') k = this.K[k]; if (typeof rodzic === 'string') rodzic = this.K[rodzic]; k.P.copy(k.p0).sub(rodzic.p0).applyQuaternion(rodzic.R).add(rodzic.P); k.R.copy(rodzic.R); if (r) k.R.multiply(r); return k; }
  // odcinek kończyny: kość od a do b, bok – w którą stronę patrzy zawias
  odcinek(nazwa, d0, a, b, bok0, bok) { const k = this.K[nazwa]; k.P.copy(a); obrotMiedzy(k.R, d0, bok0, this._a.copy(b).sub(a), bok); return k; }
  // szyja: gładki łuk (krzywa Béziera o długości równej szyi) od pierwszego stawu C[0] do głowy; bez załamań nawet przy zwiniętej szyi
  luk(C, dl, zasieg, kon, dirP, dirK, hMax, min = 0.68, wGore = false) {
    const n1 = C.length - 1, N = 28, L = this._luk ||= { pt: Array.from({ length: N + 1 }, () => V()), cum: new Float32Array(N + 1) }, { pt, cum } = L, A = C[0]; const od = this._a.copy(kon).sub(A), dd = od.length() || 1e-3; let lo = 0.05 * zasieg; const cel = clamp(dd, zasieg * min, zasieg * 0.985); if (dd !== cel) kon.copy(A).addScaledVector(od, cel / dd);     // za blisko: głowa się odsuwa, zamiast zwijać szyję w pętlę
    // długa szyja: nadmiar długości idzie w łagodny łuk ku górze, a nie w pętlę
    const wyg = this._wyg ||= V(); if (wGore) { od.normalize(); wyg.set(0, 1, 0).addScaledVector(dirP, 0.35); wyg.addScaledVector(od, -wyg.dot(od)).normalize(); hMax = 2; lo = 0.05; }
    const licz = (h) => { let s = 0, H = h, W = 0; if (wGore) { H = 0.42 * cel * Math.min(h, 1); W = Math.max(0, h - 1) * zasieg * 1.3; } for (let i = 0; i <= N; i++) { const u = i / N, v = 1 - u, b = 3 * v * v * u, c = 3 * v * u * u, a0 = v * v * v + b, d0 = c + u * u * u; const p = pt[i]; p.x = A.x * a0 + kon.x * d0 + dirP.x * b * H - dirK.x * c * H; p.y = A.y * a0 + kon.y * d0 + dirP.y * b * H - dirK.y * c * H; p.z = A.z * a0 + kon.z * d0 + dirP.z * b * H - dirK.z * c * H; if (W) p.addScaledVector(wyg, W * 3 * u * v); if (i) s += p.distanceTo(pt[i - 1]); cum[i] = s; } return s; };
    let hi = hMax, s = 0; for (let i = 0; i < 9; i++) { const h = (lo + hi) / 2; if (licz(h) < zasieg) lo = h; else hi = h; } const hN = (lo + hi) / 2; this._h = this._h === undefined ? hN : this._h + (hN - this._h) * (1 - Math.exp(-(this._dt || 0.014) * 14)); s = licz(this._h);      // wygięcie zmienia się płynnie, nie przeskakuje między dwoma rozwiązaniami
   
    let sk = 0, j = 0; for (let i = 1; i < n1; i++) { sk += dl[i - 1]; const w = (sk / zasieg) * s; while (j < N - 1 && cum[j + 1] < w) j++; C[i].lerpVectors(pt[j], pt[j + 1], clamp((w - cum[j]) / Math.max(1e-5, cum[j + 1] - cum[j]))); }
    C[n1].copy(kon);      // kręgi leżą wprost na krzywej; chwilowe wydłużenie szyi to najwyżej parę procent
  }
  // kierunek, w którym zgina się kolano: zawsze ta sama strona osi biodro–stopa, więc nie ma chwili, w której zgięcie przeskakuje
  zgiecie(n, a, c, bok, przod, wBok, dt) { const o = this._z1 ||= V(), p = this._z2 ||= V(); o.copy(c).sub(a).normalize(); p.crossVectors(o, bok).multiplyScalar(przod).addScaledVector(bok, wBok); const b = n.bg ||= p.clone(); return b.lerp(p, 1 - Math.exp(-dt * 16)).addScaledVector(o, -b.dot(o)).normalize(); }
  // boki kolejnych kręgów szyi: przenoszone z kręgu na krąg najkrótszym obrotem, a skręt głowy rozłożony równo na całą szyję
  szyjaKosci(SZ, C, bok, R, dt, kon) {
    const n = SZ.length - 1, K = this.K, D = this._sd ||= Array.from({ length: n }, () => V()), B = this._sb ||= Array.from({ length: n }, () => V()), q = this._q; for (let i = 0; i < n; i++) D[i].copy(C[i + 1]).sub(C[i]).normalize();
    B[0].copy(bok).addScaledVector(D[0], -bok.dot(D[0])).normalize(); for (let i = 1; i < n; i++) B[i].copy(B[i - 1]).applyQuaternion(q.setFromUnitVectors(D[i - 1], D[i])).addScaledVector(D[i], -B[i].dot(D[i])).normalize();
    const e = D[n - 1], g = this._a.set(1, 0, 0).applyQuaternion(R).addScaledVector(e, -this._a.dot(e)), s = this._b.crossVectors(B[n - 1], g).dot(e); let k = Math.atan2(s, B[n - 1].dot(g)); if (this._skr !== undefined) { k = this._skr + Math.atan2(Math.sin(k - this._skr), Math.cos(k - this._skr)) * (1 - Math.exp(-dt * 12)); k = clamp(k, -2.2, 2.2); } this._skr = k;
    for (let i = 0; i < n; i++) { const kk = K[SZ[i]]; kk.P.copy(C[i]); B[i].applyQuaternion(q.setFromAxisAngle(D[i], k * (i + 1) / n)); obrotMiedzy(kk.R, this._a.copy(K[SZ[i + 1]].p0).sub(kk.p0), X, D[i], B[i]); if (i === n - 1) kk.R.slerp(R, kon); }
  }
  // miękka część ciała: wlecze się za kością-rodzicem na sprężynie i dobija z opóźnieniem
  miekkie(dt, nazwa, rodzic, f, z, maks) { const k = this.K[nazwa]; if (!k) return null; this.dziecko(k, rodzic); const s = k.spr ||= new SprezynaV(k.P, f, z); if (s.x.distanceTo(k.P) > 1.5) s.ustaw(k.P); s.krok(dt, k.P); this._a.copy(s.x).sub(k.P).clampLength(0, maks); k.P.add(this._a); return k; }
  oczyKrok(dt, patrz) {
    this.doMrug -= dt; if (this.doMrug <= 0) { this.doMrug = rnd(1.8, 6); this.mrug = 1; } this.mrug = Math.max(0, this.mrug - dt * 5.5); const zam = Math.max(this.zmruz, Math.sin(Math.PI * Math.min(1, this.mrug)));
    const g = this.K.glowa; for (const o of this.oczy) {
      this.dziecko(o, g); const l = o.n.slice(-1); this.dziecko('powieka' + l, g, this._q.setFromAxisAngle(Z1, -o.s * lerp(-1.05, 0.32, zam)));
      if (patrz) { const d = this._b.copy(patrz).sub(o.P).normalize().applyQuaternion(this._q.copy(g.R).invert()); d.x = Math.max(d.x * o.s, 0.72) * o.s; d.y = clamp(d.y, -0.35, 0.35); d.normalize(); o.lok ||= V(o.s, 0, 0); o.lok.lerp(d, Math.min(1, dt * 14)).normalize(); this._q.setFromUnitVectors(V(o.s, 0, 0), o.lok); o.R.multiply(this._q); }
    }
  }
  zapisz() { this.kosci.forEach((k, i) => this.B[i].matrixWorld.compose(k.P, k.R, k.S || this._s)); this.szkielet.update(); }
}
const Z1 = V(0, 0, 1);
// wysokość stopy w kroku: miękkie oderwanie, szybsze opadnięcie
const luk = (u) => { const v = Math.pow(u, 0.86); return Math.pow(Math.max(0, Math.sin(Math.PI * v)), v < 0.5 ? 1.7 : 1.15); };

// Noga: stopa stoi w miejscu, dopóki ciało nie odjedzie; wtedy robi krok po łuku na przewidziane miejsce.
export class Noga {
  constructor(o) { Object.assign(this, { p: V(), yaw: 0, wPow: false, u: 0, T: 0.7, od: V(), odYaw: 0, do_: V(), doYaw: 0, h: 0, wys: 0.5, wolna: 0, nacisk: 1, podb: 0 }, o); }
  ustaw(p, yaw) { this.p.copy(p); this.yaw = yaw; this.wPow = false; this.h = 0; }
  start(cel, yaw, T, wys) { this.wPow = true; this.u = 0; this.T = T; this.wys = wys; this.od.copy(this.p); this.odYaw = this.yaw; this.do_.copy(cel); this.doYaw = yaw; }
  krok(dt, ziemia) {
    if (!this.wPow) { this.podb = Math.max(0, this.podb - dt * 6); return false; }
    this.u += dt / this.T; const u = clamp(this.u), s = u < 0.12 ? 0 : gl((u - 0.12) / 0.8), y0 = this.od.y, y1 = ziemia(this.do_.x, this.do_.z);
    this.p.lerpVectors(this.od, this.do_, s); this.h = this.wys * luk(clamp((u - 0.04) / 0.96)); this.p.y = lerp(y0, y1, s) + this.h; let d = this.doYaw - this.odYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw = this.odYaw + d * s;
    if (u >= 1) { this.wPow = false; this.h = 0; this.p.y = y1; this.podb = 1; return true; } return false;
  }
}
export { V, Q, X, Y, staw };
