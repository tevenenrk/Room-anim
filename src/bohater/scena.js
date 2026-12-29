import * as THREE from 'three';
import { V, Q, clamp, gl } from '../matma.js';
import { J } from '../jezyk.js';
import { Auto } from './auto.js';

// Tryb „Superbohater”: widz siedzi w pokoju, siła unosi go z fotela i wyrzuca przez okno, a potem lata nad Kołobrzegiem w skali 1:1.
// Po wylądowaniu może wsiąść do auta i jeździć. Przebieg jest jedną sceną scenariusza (w_bohater, k_bohater); widza przenosi ustawRig().
const Y = V(0, 1, 0), _a = V(), _b = V(), _c = V(), _d = V(), _q = Q(), _p = V(), _s = V(), _q2 = Q();
const T_START = 3.4, WODA = 14.25, STOI = 1.7, ZERO = { przod: 0, bok: 0, gora: 0, obrot: 0, gaz: 0, hamulec: 0, kier: null, turbo: 0 };

// tabliczka z podpowiedzią: wisi przed fotelem widza, więc w goglach zawsze jest na wprost siedzącego
class Napis {
  constructor(scene) { const c = this.c = document.createElement('canvas'); c.width = 1280; c.height = 420; this.x = c.getContext('2d'); this.tx = new THREE.CanvasTexture(c); this.tx.colorSpace = THREE.SRGBColorSpace; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.328), new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.mesh.renderOrder = 90; this.mesh.visible = false; this.mesh.frustumCulled = false; scene.add(this.mesh); this.t = 0; }
  pokaz(L, sek = 10) {
    const x = this.x; x.clearRect(0, 0, 1280, 420); x.fillStyle = 'rgba(8, 14, 26, 0.80)'; x.beginPath(); x.roundRect(6, 6, 1268, 408, 36); x.fill(); x.strokeStyle = 'rgba(255, 196, 70, 0.9)'; x.lineWidth = 5; x.stroke(); x.textAlign = 'center'; const h = 400 / (L.length + 0.4);
    L.forEach((t, i) => { let f = i ? Math.min(44, h * 0.56) : Math.min(62, h * 0.72); x.fillStyle = i ? '#f2f4f8' : '#ffc94a'; do x.font = `${i ? 600 : 800} ${f}px system-ui, sans-serif`; while (x.measureText(t).width > 1210 && --f > 14); x.fillText(t, 640, 14 + h * (i + 0.86)); });
    this.tx.needsUpdate = true; this.t = sek; this.mesh.visible = true; const e = document.getElementById('pod'); if (e) { e.textContent = L.join('  ·  '); e.hidden = false; }
  }
  schowaj() { this.t = 0; this.mesh.visible = false; const e = document.getElementById('pod'); if (e) e.hidden = true; }
  krok(dt, rig, G0, xr) {
    if (!this.mesh.visible) return; this.t -= dt; if (this.t <= 0) { this.schowaj(); return; } this.mesh.material.opacity = clamp(this.t / 0.7) * (xr ? 1 : 0); _p.set(G0.x + 1.25, G0.y - 0.30, G0.z); _q.setFromAxisAngle(Y, -Math.PI / 2);
    if (rig) { rig.decompose(_d, _q2, _s); _p.applyMatrix4(rig); _q.premultiply(_q2); } this.mesh.position.copy(_p); this.mesh.quaternion.copy(_q);
  }
}

export const BOHATER = {
  bohZero() { const S = this.bhS; this.P.g.visible = true; if (this.mi) { this.mi.blisko = 3; this.mi.detW = null; } if (S) { S.napis.schowaj(); if (S.auto) S.auto.g.visible = false; } this.bh = null; },
  w_bohater() {
    const P = this.P, G = this.glowa.clone(), S = this.bhS ||= { napis: new Napis(P.g.parent), auto: null }; let ok = null, naj = 1e9;
    for (const e of P.dane.elementy) if (e.typ === 'window') { const dx = e.x - G.x, d = Math.hypot(dx, e.z - G.z) + (dx < -0.3 ? 20 : 0); if (d < naj) { naj = d; ok = e; } }      /* okno najbliżej widza, ale nie za plecami */
    const o = ok ? V(ok.x, clamp(ok.y ?? 1.5, 1.35, 1.6), ok.z) : V(P.x1, 1.45, G.z), D = [[Math.abs(o.x - P.x0), -1, 0], [Math.abs(o.x - P.x1), 1, 0], [Math.abs(o.z - P.z0), 0, -1], [Math.abs(o.z - P.z1), 0, 1]].sort((a, b) => a[0] - b[0])[0], n = V(D[1], 0, D[2]); if (D[1]) o.x = D[1] < 0 ? P.x0 : P.x1; else o.z = D[2] < 0 ? P.z0 : P.z1;
    this.bh = { G0: G, o, n, faza: 0, tS: 0, p: G.clone(), v: V(), yaw: 0, ziemia: false, wAucie: false, widok: 'srodek', jest: false, y0: 0 }; this.kryje = 0; this.mrok = 0; this.cien.pokoj = true; this.nb.visible = false; void S;
  },
  // miasto wokół pokoju: okno w elewacji bloku na starówce, wieża bazyliki na wprost okna, wczesne popołudnie
  bohMiasto() {
    const b = this.bh, mi = this.mi, S = this.bhS; if (b.jest) return true; if (!mi?.cale) return false; mi.blisko = 0.12; mi.detW = [330, 130]; mi.poziomo(b.G0, 15.3, { p: b.o, n: b.n }); mi.widac = true; b.jest = true; b.y0 = mi.inv.elements[13];
    if (!S.auto) { S.auto = new Auto(); mi.g.add(S.auto.g); S.sl = new THREE.DirectionalLight(0xffffff, 1.9); S.hem = new THREE.HemisphereLight(0xffffff, 0x444444, 1.5); mi.scena.add(S.sl, S.hem); }
    const U = mi.S.U; S.sl.color.copy(U.uSlK.value); S.sl.position.copy(U.uSl.value).transformDirection(mi.M).multiplyScalar(200); S.hem.color.copy(U.uNieb.value); S.hem.groundColor.copy(U.uZiem.value); return true;
  },
  // wysokości w układzie pokoju: grunt i to, co na nim stoi
  bohMapa(x, z, out) { const e = this.mi.inv.elements; return out.set(e[0] * x + e[8] * z + e[12], 0, e[2] * x + e[10] * z + e[14]); },
  bohGruntM(X, Z) { const mi = this.mi; return mi.A.ktory(X, Z) >= 0 ? mi.miasto.wys(X, Z) : mi.ok.teren(X, Z); },
  bohGrunt(x, z) { const m = this.bohMapa(x, z, _d); return this.bohGruntM(m.x, m.z) - this.bh.y0; },
  bohSzczyt(x, z, r) { let naj = -1e9; for (const [a, c] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const m = this.bohMapa(x + a, z + c, _d), n = this.mi.ok.nad(m.x, m.z), g = this.bohGruntM(m.x, m.z) + (n > 0.75 ? n : 0); if (g > naj) naj = g; } return naj - this.bh.y0; },
  // auto: tam, gdzie sięga mapa chodzenia (ulice, place, trawniki), decyduje ona, więc da się przejechać pod koronami drzew i przez bramy; dalej wysokość zabudowy
  bohBlok(x, z) { const u = this.mi.ulice; if (u) { const o = u.odl(x, z); if (o >= 0) return o < 0.2; } return this.mi.ok.nad(x, z) > 0.9; },
  bohJezdnia(x, z) { const u = this.mi.ulice; return u && u.odl(x, z) >= 0 ? u.podl(x, z) : this.bohGruntM(x, z); },
  // najbliższe miejsce na jezdni i jej kierunek: auto czeka na ulicy, a nie na trawniku
  bohNaUlicy(x0, z0, kurs, zas = 46) {
    const u = this.mi.ulice, A = this.bhS.auto; if (!u) return null; const gr = (x, z) => this.bohJezdnia(x, z), bl = (x, z) => this.bohBlok(x, z), K = []; for (let x = -zas; x <= zas; x += 2) for (let z = -zas; z <= zas; z += 2) if (u.jezdnia(x0 + x, z0 + z) && u.odl(x0 + x, z0 + z) > 1.9) K.push([Math.hypot(x, z), x0 + x, z0 + z]); K.sort((a, b) => a[0] - b[0]);
    for (const [, x, z] of K.slice(0, 160)) { let naj = -1, ka = 0; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, s = Math.sin(a), c = Math.cos(a); let n = 0; for (const zn of [1, -1]) for (let k = 1; k <= 12 && u.jezdnia(x - s * k * 1.5 * zn, z - c * k * 1.5 * zn); k++) n++; if (n > naj) { naj = n; ka = a; } } if (naj < 8) continue; if (Math.cos(ka - kurs) < 0) ka += Math.PI; let ok = true; for (let d = 0; d <= 6 && ok; d += 0.5) ok = A.wolne(x - Math.sin(ka) * d, z - Math.cos(ka) * d, ka, gr, bl, WODA); if (ok) return [x, z, ka]; }
    return null;
  },
  bohPodp(co, xr) {
    const L = co === 'auto' ? (xr ? [J('Auto', 'The car'), J('Prawa gałka albo spusty: gaz i hamulec · gałka w bok: skręt', 'Right stick or triggers: throttle and brake · stick sideways: steer'), J('Uchwyt (grip): widok z kabiny albo zza auta · A/X: wysiądź', 'Grip: view from the cabin or from behind · A/X: get out')] : [J('Auto', 'The car'), J('W/S: gaz i hamulec · A/D: skręt', 'W/S: throttle and brake · A/D: steer'), J('V: widok z kabiny albo zza auta · F: wysiądź', 'V: view from the cabin or from behind · F: get out')])
      : co === 'laduj' ? [J('Tu auto się nie zmieści', 'No room for the car here'), J('Wyląduj na ulicy, placu albo trawniku i spróbuj jeszcze raz.', 'Land on a street, a square or a lawn and try again.')]
        : xr ? [J('Lecisz!', 'You are flying!'), J('Spust: lecisz tam, gdzie wskazuje ręka · oba spusty: szybciej', 'Trigger: fly where your hand points · both triggers: faster'), J('Prawa gałka: lot tam, gdzie patrzysz · lewa: obrót i wysokość', 'Right stick: fly where you look · left: turn and height'), J('A/X: auto (po wylądowaniu) · B/Y: koniec', 'A/X: the car (after landing) · B/Y: stop')]
          : [J('Lecisz!', 'You are flying!'), J('W/S: lot tam, gdzie patrzysz · A/D: obrót · Q/E: w bok', 'W/S: fly where you look · A/D: turn · Q/E: sideways'), J('Spacja/C: w górę i w dół · Shift: szybciej', 'Space/C: up and down · Shift: faster'), J('F: auto (po wylądowaniu) · Esc: koniec', 'F: the car (after landing) · Esc: stop')];
    this.bhS.napis.pokaz(L, co === 'laduj' ? 6 : 14);
  },
  k_bohater(dt, u) {
    const b = this.bh, P = this.P, S = this.bhS, w = this.wej || ZERO; this.sufitowe(1); this.mrok = 0; this.kryje = Math.max(this.kryje, gl(u / 1.3)); this.nb.visible = false; const jest = this.bohMiasto();
    if (b.faza === 0) {
      this.rig = null; this.raz('bw1', 1.3, () => this.dzw.graj('skrzyp', b.o, 0.5, { tempo: 0.8 })); this.dzw.petla('wiatr', 0.04 + 0.22 * gl((u - 0.8) / 2.4), null, 0.8);
      if (u > T_START) { if (jest) { b.faza = 1; b.tS = u; S.napis.schowaj(); this.dzw.graj('swist', b.G0, 0.5, { tempo: 0.7 }); } else if (!b.czeka) { b.czeka = true; S.napis.pokaz([J('Wczytuję miasto…', 'Loading the town…')], 90); } }
    }
    if (b.faza === 1) {      // unosi z fotela, niesie do okna, ściana z oknem pęka na zewnątrz, lot nad ulicę
      const t = u - b.tS, A = _a.copy(b.G0).addScaledVector(b.n, 0.3), cel = _b.copy(b.o); A.y += 0.30; this.dzw.petla('wiatr', 0.3 + 0.4 * clamp(t / 3), null, 0.9 + 0.3 * clamp(t / 3));
      if (t < 1.7) { const k = gl(t / 1.7); b.p.lerpVectors(b.G0, A, k); b.p.y += Math.sin(t * 5) * 0.012 * k; }
      else if (t < 2.7) { const k = t - 1.7; b.p.lerpVectors(A, cel, k * k * k); }
      else { const s = t - 2.7; b.p.copy(cel).addScaledVector(b.n, 7.5 * s + 7 * s * s); b.p.y += 6 * s * s; if (s >= 1) { b.v.copy(b.n).multiplyScalar(21.5); b.v.y = 12; b.faza = 2; this.bohPodp('lot', w.xr); } }
      if (!b.pekl && t > 1.7 && _c.copy(b.p).sub(b.o).dot(b.n) > -0.95) { b.pekl = true; P.przebij(b.o, 1.05, _c.copy(b.n).multiplyScalar(7.5).setY(1.2), true); this.dzw.graj('huk', b.o, 0.7); this.dzw.graj('gruz', b.o, 0.9); this.dzw.los('trzask', 3, b.o, 0.9); this.wibracja(0.9, 240); this.kurz(b.o.x, b.o.y + 0.6, b.o.z, 10, 0.3); }
      this.ustawRig(b.G0, b.p, _q.identity());
    }
    if (b.faza === 2) { if (b.wAucie) this.bohAuto(dt, w); else this.bohLot(dt, w); }
    if (b.blysk > 0) { b.blysk -= dt; this.mrok = 1; }      /* mrugnięcie przy przesiadce: widz nie widzi skoku */
    P.g.visible = b.p.distanceTo(b.G0) < 28; S.napis.krok(dt, this.rig, b.G0, w.xr);
  },
  bohLot(dt, w) {
    const b = this.bh, mi = this.mi, pat = this.patrzy; b.yaw -= w.obrot * 1.25 * dt; const pr = _a.set(pat.x, 0, pat.z); if (pr.lengthSq() < 1e-4) pr.set(1, 0, 0); pr.normalize(); const bok = _b.set(-pr.z, 0, pr.x), vt = _c.set(0, 0, 0), tur = 1 + 1.3 * w.turbo;
    if (w.kier && w.gaz > 0.03) vt.addScaledVector(w.kier, w.gaz * 42 * tur); vt.addScaledVector(pat, w.przod * 30 * tur).addScaledVector(bok, w.bok * 14); vt.y += w.gora * 16 * tur;
    if (b.ziemia) { if (vt.y > 2) b.ziemia = false; else { vt.y = 0; const h = Math.hypot(vt.x, vt.z); if (h > 7) { vt.x *= 7 / h; vt.z *= 7 / h; } } }
    b.v.lerp(vt, 1 - Math.exp(-dt / (b.ziemia ? 0.25 : 0.6)));
    // ruch z przeszkodami: przez wysoką ścianę nie przeleci, na niską wejdzie albo ją przeskoczy
    const n = Math.max(1, Math.ceil(b.v.length() * dt / 1.0)), d = dt / n; for (let i = 0; i < n; i++) { for (const o of ['x', 'z']) { const st = b.p[o]; b.p[o] += b.v[o] * d; if (this.bohSzczyt(b.p.x, b.p.z, 0.7) - (b.p.y - 0.9) > 2.2) { b.p[o] = st; b.v[o] *= -0.1; } } b.p.y += b.v.y * d; }
    const g = this.bohGrunt(b.p.x, b.p.z), woda = g + b.y0 < WODA, minY = (woda ? WODA - b.y0 - 0.7 : this.bohSzczyt(b.p.x, b.p.z, 0.5)) + STOI;
    if (b.p.y <= minY) { b.p.y += Math.min(minY - b.p.y, Math.max(9 * dt, (minY - b.p.y) * 0.3)); if (b.v.y < 0) b.v.y = 0; if (!woda && !b.ziemia && Math.hypot(b.v.x, b.v.z) < 10 && vt.y < 2) { b.ziemia = true; this.dzw.graj('krok_u1', b.p, 0.35, { tempo: 1.3 }); this.wibracja(0.4, 80); } } else if (b.p.y > minY + 0.7) b.ziemia = false;
    // granice: 1,7 km od środka okolicy i 430 m wysokości
    const m = this.bohMapa(b.p.x, b.p.z, _d), [cx, cz] = mi.okoC, X = clamp(m.x, cx - 1700, cx + 1700), Z = clamp(m.z, cz - 1700, cz + 1700); if (X !== m.x || Z !== m.z) { _d.set(X, 0, Z).applyMatrix4(mi.M); b.p.x = _d.x; b.p.z = _d.z; } if (b.p.y > 430 - b.y0) { b.p.y = 430 - b.y0; if (b.v.y > 0) b.v.y = 0; }
    mi.detW = b.p.y - g > 45 ? null : [330, 130];      /* wysoko nad miastem drobiazgi nie są potrzebne */
    const sp = b.v.length(); this.dzw.petla('wiatr', clamp(0.06 + sp / 55, 0, 0.9), null, 0.75 + sp / 70); this.ustawRig(b.G0, b.p, _q.setFromAxisAngle(Y, b.yaw)); if (w.auto) this.bohWsiadz(w);
  },
  bohWsiadz(w) {
    const b = this.bh, mi = this.mi, A = this.bhS.auto, e = mi.inv.elements, pat = this.patrzy, m = this.bohMapa(b.p.x, b.p.z, _a), gr = (x, z) => this.bohJezdnia(x, z), nad = (x, z) => this.bohBlok(x, z), fx = e[0] * pat.x + e[8] * pat.z, fz = e[2] * pat.x + e[10] * pat.z, kurs = Math.atan2(-fx, -fz);
    let cel = null; const nisko = b.p.y + b.y0 - this.bohGruntM(m.x, m.z) < 6.5; if (nisko) cel = this.bohNaUlicy(m.x, m.z, kurs); if (nisko && !cel) for (const r of [0, 3, 6, 9, 13]) { for (let i = 0; i < (r ? 10 : 1) && !cel; i++) { const a = kurs + i * 0.628, x = m.x - Math.sin(a) * r, z = m.z - Math.cos(a) * r; if (Math.abs(gr(x, z) - gr(m.x, m.z)) < 1.5 && A.wolne(x, z, kurs, gr, nad, WODA)) cel = [x, z]; } if (cel) break; }
    if (!cel) { this.bohPodp('laduj', w.xr); return; }
    A.ustaw(cel[0], gr(cel[0], cel[1]), cel[1], cel[2] ?? kurs); b.wAucie = true; b.ziemia = false; b.v.set(0, 0, 0); b.blysk = 0.22; b.widok = 'srodek'; this.patrzPoch = -0.06; this.patrzProsto = (this.patrzProsto || 0) + 1; this.dzw.graj('zaplon', b.p, 0.5, { tempo: 0.7 }); this.bohPodp('auto', w.xr);
  },
  bohAuto(dt, w) {
    const b = this.bh, mi = this.mi, A = this.bhS.auto, gr = (x, z) => this.bohJezdnia(x, z), nad = (x, z) => this.bohBlok(x, z); A.krok(dt, { gaz: clamp(w.przod + (w.gazP || 0) - w.hamulec, -1, 1), skret: clamp(w.obrot + w.bok, -1, 1) }, gr, nad, WODA);
    if (A.uderzyl > 2.5) { this.wibracja(0.8, 140); this.dzw.graj('drewno', b.p, clamp(A.uderzyl / 14, 0.25, 0.9)); } A.uderzyl = 0; if (w.widok) { b.widok = b.widok === 'srodek' ? 'tyl' : 'srodek'; b.blysk = 0.14; this.patrzPoch = b.widok === 'tyl' ? -0.24 : -0.06; this.patrzProsto = (this.patrzProsto || 0) + 1; }
    const kv = A.oko(b.widok, _a), M = mi.M.elements, fx = -Math.sin(kv), fz = -Math.cos(kv); b.p.copy(_a).applyMatrix4(mi.M); b.yaw = Math.atan2(-(M[2] * fx + M[10] * fz), M[0] * fx + M[8] * fz); this.ustawRig(b.G0, b.p, _q.setFromAxisAngle(Y, b.yaw));
    const sp = Math.abs(A.v); this.dzw.petla('wiatr', clamp(sp / 70, 0, 0.5), null, 0.7 + sp / 50); this.dzw.petla('brum', clamp(0.10 + sp / 60, 0, 0.5), null, 0.8 + sp / 22);
    if (w.auto) {      // wysiada z lewej strony i może znowu lecieć
      const s = Math.sin(A.kurs), c = Math.cos(A.kurs); let x = A.p.x - c * 1.9, z = A.p.z + s * 1.9; if (nad(x, z)) { x = A.p.x + c * 1.9; z = A.p.z - s * 1.9; } _a.set(x, gr(x, z) + STOI, z).applyMatrix4(mi.M); b.p.copy(_a); b.blysk = 0.14; b.wAucie = false; b.ziemia = true; b.v.set(0, 0, 0); A.v = 0; this.dzw.petla('brum', 0, null, 1); this.ustawRig(b.G0, b.p, _q.setFromAxisAngle(Y, b.yaw)); this.bohPodp('lot', w.xr);
    }
  },
  bohUwaga(w) { const b = this.bh; return b && b.faza < 2 ? w.copy(b.o).addScaledVector(b.n, 60) : null; },
};
