import * as THREE from 'three';

// Dopasowanie modelu pokoju do skanu z gogli (z vr-brainstorm: reaper/mojpokoj.js i reaper/room.js).
// Świat sceny = układ pokoju. Zamiast przesuwać pokój, przesuwamy układ odniesienia gogli, więc animacje i fizyka zawsze liczą w tych samych współrzędnych.
const TAU = Math.PI * 2;
const zapis = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* brak pamięci przeglądarki */ } };
const odczyt = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
export function itemsFromXR(frame, ref) {
  const items = [], m = new THREE.Matrix4();
  if (frame.detectedPlanes) for (const pl of frame.detectedPlanes) { const pose = frame.getPose(pl.planeSpace, ref); if (!pose || !pl.polygon || pl.polygon.length < 3) continue; m.fromArray(pose.transform.matrix); items.push({ label: (pl.semanticLabel || '').toLowerCase(), pts: pl.polygon.map((p) => new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(m)), plane: true }); }
  if (frame.detectedMeshes) for (const me of frame.detectedMeshes) { const label = (me.semanticLabel || '').toLowerCase(); if (/global|invisible/.test(label)) continue; const pose = frame.getPose(me.meshSpace, ref); if (!pose || !me.vertices) continue; m.fromArray(pose.transform.matrix); const v = me.vertices, pts = []; for (let i = 0; i < v.length; i += 3) pts.push(new THREE.Vector3(v[i], v[i + 1], v[i + 2]).applyMatrix4(m)); if (pts.length > 2) items.push({ label, pts, plane: false }); }
  return items;
}
// najmniejszy prostokąt wokół podłogi
export function prostokat(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]]; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of pts) { const s = p[0] * u[0] + p[1] * u[1], t = p[0] * v[0] + p[1] * v[1]; u0 = Math.min(u0, s); u1 = Math.max(u1, s); v0 = Math.min(v0, t); v1 = Math.max(v1, t); }
    const w = u1 - u0, h = v1 - v0, s = (u0 + u1) / 2, t = (v0 + v1) / 2; if (!best || w * h < best.pole - 1e-9) best = { pole: w * h, srodek: [u[0] * s + v[0] * t, u[1] * s + v[1] * t], krotki: Math.min(w, h), dlugi: Math.max(w, h), os: w >= h ? u : v };
  }
  return best;
}
// Rozmiar podłogi mówi, który to pokój, a drzwi, okna i meble — w którą stronę jest obrócony. null = to inny pokój.
export function dopasuj(dane, items) {
  const kr = Math.min(dane.bok_x, dane.bok_z), dl = Math.max(dane.bok_x, dane.bok_z), el = []; let best = null;
  for (const it of items) {
    const typ = it.label.trim().split(/[\s_]/)[0];
    if (typ === 'floor') { const f = it.pts.map((p) => [p.x, p.z]), r = prostokat(it.plane ? f : convexHull(f)); if (!r) continue; const roz = Math.abs(r.krotki - kr) + Math.abs(r.dlugi - dl); if (Math.abs(r.krotki - kr) < 0.35 && Math.abs(r.dlugi - dl) < 0.45 && (!best || roz < best.roz)) best = { ...r, roz, y: it.pts.reduce((s, p) => s + p.y, 0) / it.pts.length }; }
    else { const c = new THREE.Box3().setFromPoints(it.pts).getCenter(new THREE.Vector3()); el.push({ typ, x: c.x, z: c.z }); }
  }
  if (!best) return null; const [mx, mz] = dane.srodek, kat = Math.atan2(best.os[0], best.os[1]) - (dane.bok_z >= dane.bok_x ? 0 : Math.PI / 2);
  const op2 = [0, Math.PI].map((d) => {
    const rot = (kat + d) % TAU, c = Math.cos(rot), s = Math.sin(rot), x = best.srodek[0] - (mx * c + mz * s), z = best.srodek[1] - (-mx * s + mz * c); let suma = 0, waga = 0;
    for (const e of el) { const dx = e.x - x, dz = e.z - z, px = dx * c - dz * s, pz = dx * s + dz * c; if (Math.abs(px - mx) > dane.bok_x / 2 + 0.4 || Math.abs(pz - mz) > dane.bok_z / 2 + 0.4) continue; const te = dane.elementy.filter((m) => m.typ === e.typ); if (!te.length) continue; const w = e.typ === 'door' || e.typ === 'window' ? 2 : 1; suma += w * Math.min(1.5, ...te.map((m) => Math.hypot(m.x - px, m.z - pz))); waga += w; }
    return { x, y: best.y, z, rot, waga, blad: waga ? suma / waga : 0 };
  }).sort((a, b) => a.blad - b.blad);
  return { opcje: op2, pewne: op2[0].waga > 0 && op2[0].blad < 0.6 && op2[1].blad - op2[0].blad > 0.15 };
}

// pochyl: dodatkowy obrót całego pokoju względem widza (tryb straszny), null = pokój stoi prosto
const poza = (u) => new THREE.Matrix4().makeRotationY(u.rot).setPosition(u.x, u.y || 0, u.z);

export class Ustawienie {
  constructor(renderer, dane, miejsce = [1.2, 0.55], { cel = [3.42, -0.385], kK = 'room-anim-korekta', kO = 'room-anim-obrot', uklad = null } = {}) { this.cel = cel; this.uklad = uklad && poza(uklad); this.kK = kK; this.kO = kO; this.r = renderer; this.dane = dane; this.miejsce = miejsce; this.kor = this.przelicz({ x: 0, z: 0, rot: 0, ...odczyt(kK, {}) }); this.obrot = odczyt(kO, 0); this.koniec(); }
  // poprawka zapisana w innym układzie tego samego pokoju (uklad: gdzie leży tamten układ); wstecz = do zapisu
  przelicz(k, wstecz) { if (!this.uklad) return k; const A = this.uklad, B = A.clone().invert(), e = (wstecz ? B.clone().multiply(poza(k)).multiply(A) : A.clone().multiply(poza(k)).multiply(B)).elements; return { x: e[12], z: e[14], rot: Math.atan2(e[8], e[10]) }; }
  koniec() { this.sesja = null; this.baza = null; this.naSkan = this.pewne = false; this.poza = null; this.wolna = null; this.zegar = 0; this.t = 0; }
  async start(sesja, ar) {
    this.koniec(); this.sesja = sesja; this.ar = ar; try { this.baza = await sesja.requestReferenceSpace('local-floor'); } catch { this.baza = await sesja.requestReferenceSpace('local'); this.bezPodlogi = true; }
    // gracz przytrzymał przycisk Meta: gogle przesunęły układ, a pokój ma zostać na swoim miejscu
    const b0 = this.baza; b0.addEventListener?.('reset', (e) => { if (this.baza !== b0) return; if (e.transform) { const m = new THREE.Matrix4().fromArray(e.transform.matrix).invert(); for (const k of ['skan', 'wolna']) if (this[k]) this[k] = new THREE.Matrix4().multiplyMatrices(m, this[k]); this.zastosuj(); } this.pilne = this.naSkan; this.zegar = 0.2; });
  }
  // stojący gdzie indziej gracz trafia przed kanapę, twarzą do telewizora
  postaw(glowa, przod) { const [px, pz] = this.miejsce, cel = Math.atan2(this.cel[0] - px, this.cel[1] - pz), rot = Math.atan2(przod.x, przod.z) - cel, c = Math.cos(rot), s = Math.sin(rot); this.wolna = poza({ x: glowa.x - (px * c + pz * s), y: this.bezPodlogi ? glowa.y - 1.65 : 0, z: glowa.z - (-px * s + pz * c), rot }); this.zastosuj(); }
  zastosuj() {
    if (!this.baza) return; const m = this.naSkan ? this.skan.clone().multiply(poza(this.kor)) : this.wolna; if (!m) return; this.poza = m; const p = new THREE.Vector3(), q = new THREE.Quaternion(); (this.pochyl ? m.clone().multiply(this.pochyl) : m).decompose(p, q, new THREE.Vector3());
    this.r.xr.setReferenceSpace(this.baza.getOffsetReferenceSpace(new XRRigidTransform({ x: p.x, y: p.y, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w })));
  }
  // co sekundę przed startem (i raz po przestawieniu układu): szukaj pokoju w skanie
  krok(frame, dt, przedStartem) {
    if (!this.baza || !frame) return; this.t += dt; this.zegar -= dt; if (this.zegar > 0) return; this.zegar = 1;
    if (this.ar && (przedStartem || this.pilne)) { const d = dopasuj(this.dane, itemsFromXR(frame, this.baza)); if (d) { const o = d.opcje[this.obrot ? 1 : 0], m = poza(o); if (!this.naSkan || this.pilne || rozne(m, this.skan)) { this.skan = m; this.naSkan = true; this.pewne = d.pewne; this.zastosuj(); } this.pilne = false; } }
    if (!this.naSkan && !this.wolna && (!this.ar || this.t > 3)) { const p = frame.getViewerPose(this.baza); if (p) { const m = new THREE.Matrix4().fromArray(p.transform.matrix), g = new THREE.Vector3().setFromMatrixPosition(m), f = new THREE.Vector3(0, 0, -1).transformDirection(m); this.postaw(g, f); } }
  }
  obroc() { this.obrot = this.obrot ? 0 : 1; zapis(this.kO, this.obrot); this.skan = null; this.naSkan = false; this.zegar = 0; }
  // ręczna poprawka: przesunięcie i obrót wokół gracza, w układzie pokoju
  popraw(dx, dz, dr, gracz) { const kr = poza({ x: gracz.x, y: 0, z: gracz.z, rot: 0 }), m = new THREE.Matrix4().makeTranslation(-dx, 0, -dz).multiply(kr).multiply(new THREE.Matrix4().makeRotationY(-dr)).multiply(kr.clone().invert()).invert(); if (this.naSkan) { const k = poza(this.kor).multiply(m), e = k.elements; this.kor = { x: e[12], z: e[14], rot: Math.atan2(e[8], e[10]) }; } else if (this.wolna) this.wolna = this.wolna.clone().multiply(m); this.zastosuj(); }
  zapisz() { if (this.naSkan) zapis(this.kK, this.przelicz(this.kor, true)); }
  bezPoprawek() { this.kor = { x: 0, z: 0, rot: 0 }; zapis(this.kK, this.kor); this.zastosuj(); }
}
function rozne(a, b) { return !b || Math.hypot(a.elements[12] - b.elements[12], a.elements[13] - b.elements[13], a.elements[14] - b.elements[14]) > 0.012 || Math.abs(a.elements[8] - b.elements[8]) > 0.006; }
