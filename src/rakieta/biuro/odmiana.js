import * as THREE from 'three';
import { V } from '../../matma.js';
import { J } from '../../jezyk.js';
import { T, Lot } from '../lot.js';
import { R_EARTH } from '../../ziemia/earth.js';
import { NPM, AZYMUT, OS_RAK, GRUNT, naMape } from './miejsce.js';
// Rakieta z biura w Prenzlau: wszystko, co w tym pokoju jest inne niż w Salonie.
const KR = -0.3, SUF = -1.95, SCI = -1.85;      // dokąd zostaje podłoga, sufit i ściany (widz siedzi na x = −1,55)
// model obrócony o 90° (ściana z drzwiami na +x), a szyby oddzielone od ram, żeby było przez nie widać prawdziwe miasto
function przygotuj(sc) {
  const P = sc.userData.pokoj, NA = { Sciana_N: 'Sciana_E', Sciana_S: 'Sciana_W', Sciana_E: 'Sciana_S', Sciana_W: 'Sciana_N' }, S = Object.keys(NA).map((n) => [sc.getObjectByName(n), NA[n]]); for (const [o, n] of S) o.name = n;
  const ob = (x, z) => [-z, x], Q = P.obrys.map(([x, z]) => ob(x, z)), X = Q.map((q) => q[0]), Z = Q.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z); P.obrys = [[x0, z1], [x0, z0], [x1, z0], [x1, z1]];
  { const k = sc.getObjectByName('Krzeslo_1'), c = V(4.04, 0, 1.42); k.rotation.y = -Math.PI / 2; k.position.copy(c).sub(c.clone().applyAxisAngle(V(0, 1, 0), -Math.PI / 2)); }      // krzesło widza stoi przodem do drzwi
  P.srodek = ob(...P.srodek); [P.bok_x, P.bok_z] = [P.bok_z, P.bok_x]; for (const e of P.elementy) { [e.x, e.z] = ob(e.x, e.z); }
  const L = []; for (const n of ['Sciana_N', 'Sciana_W']) sc.getObjectByName(n).traverse((o) => { if (o.isMesh && o.material.name === 'szafki_okna_drzwi') L.push(o); });
  const X0 = 928, Y0 = 1236, W = 824, H = 292, plot = document.createElement('canvas'); plot.width = W; plot.height = H; const g = plot.getContext('2d'); const atlas = L[0].material.map; g.drawImage(atlas.image, -X0, -Y0); const sk = atlas.image.width / 2048; if (sk !== 1) throw new Error('inny rozmiar atlasu');
  g.drawImage(plot, 1150 - X0, 1290 - Y0, 41, 30, 1150 - X0, 1258 - Y0, 41, 252); g.fillStyle = '#9c9488'; for (const x of [1163, 1178]) g.fillRect(x - X0, 1376 - Y0, 5, 20);      // słupek okna bez resztek zdjęcia
  const SZ = [[954, 1260, 1150, 1506], [1191, 1260, 1389, 1506], [1408, 1258, 1603, 1500], [1648, 1258, 1748, 1500]]; for (const [x0, y0, x1, y1] of SZ) { g.fillStyle = '#f1e7d4'; g.fillRect(x0 - X0 - 5, y0 - Y0 - 5, x1 - x0 + 10, y1 - y0 + 10); g.fillStyle = '#6b675f'; g.fillRect(x0 - X0 - 1, y0 - Y0 - 1, x1 - x0 + 2, y1 - y0 + 2); g.clearRect(x0 - X0, y0 - Y0, x1 - x0, y1 - y0); const q = g.createLinearGradient(x0 - X0, y0 - Y0, x1 - X0, y1 - Y0); q.addColorStop(0, 'rgba(225,238,250,0.16)'); q.addColorStop(0.45, 'rgba(225,238,250,0.05)'); q.addColorStop(1, 'rgba(225,238,250,0.11)'); g.fillStyle = q; g.fillRect(x0 - X0, y0 - Y0, x1 - x0, y1 - y0); }
  const t = new THREE.CanvasTexture(plot); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const mat = L[0].material.clone(); mat.name = 'szyby'; mat.map = t; mat.transparent = true; mat.side = THREE.DoubleSide;
  for (const o of L) { const s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, U = s.attributes.uv, A = [], B = []; for (let i = 0; i < U.count; i += 3) { let w = true; for (let k = 0; k < 3; k++) { const u = U.getX(i + k) * 2048, v = U.getY(i + k) * 2048; if (u < 931 || u > 1749 || v < 1239 || v > 1525) w = false; } (w ? B : A).push(i, i + 1, i + 2); } const cz = (I) => { const q = new THREE.BufferGeometry(); for (const [n, at] of Object.entries(s.attributes)) { const w = new at.array.constructor(I.length * at.itemSize); I.forEach((j, k) => { for (let e = 0; e < at.itemSize; e++) w[k * at.itemSize + e] = at.array[j * at.itemSize + e]; }); q.setAttribute(n, new THREE.BufferAttribute(w, at.itemSize, at.normalized)); } return q; };
    const G = cz(B), u = G.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * 2048 - X0) / W, (u.getY(i) * 2048 - Y0) / H); o.geometry = cz(A); const n = new THREE.Mesh(G, mat); o.add(n); }
  sc.rotation.y = -Math.PI / 2;
}
const SL2 = V(-0.60, 0.66, 0.46).normalize();
const plan = (pokoj, l, r) => {
  const L = [], tv = pokoj.tv, S0 = T.sciana, prawo = (k) => Math.max(...k.klocki.map((q) => q[0] + q[3])) + k.p0.x;
  for (const k of pokoj.ciala) {
    if (!k.rb) continue; const p = k.p0; let t = null, v = null;
    if (k.nazwa === 'Sciana_E') { t = S0 + Math.hypot(p.y - 1.2, p.z - tv.z) * 0.36 + r(0, 0.25); v = V(r(3.5, 7), r(0.5, 3), (p.z - tv.z) * 1.1 + r(-1, 1)); }
    else if (k.rodzaj === 'sufit') { if (p.x < SUF) continue; t = S0 + 1.0 + (4.1 - p.x) * 0.45 + r(0, 0.35); v = V(r(5.5, 8.5) + (4.1 - p.x) * 0.55, r(4, 6), (p.z - 3.04) * 1.1 + r(-1, 1)); }
    else if (k.nazwa === 'Sciana_N' || k.nazwa === 'Sciana_S') { if (p.x < SCI - p.y * 0.1) continue; t = S0 + 1.8 + (4.1 - p.x) * 0.46 + r(0, 0.4); v = V(r(0.5, 3), r(0, 2), (k.nazwa === 'Sciana_N' ? -1 : 1) * r(3, 6)); }
    else if (k.rodzaj === 'podloga') { if (p.x < KR + (p.z > 2.9 && p.z < 4.6 ? 0 : -0.12)) continue; t = S0 + 3.4 + (4.1 - p.x) * 0.58 + r(0, 0.5); v = V(r(0, 0.8), r(-1.5, 0), r(-0.6, 0.6)); }
    else if (k.klocki && prawo(k) > KR + 0.1) { t = S0 + 3.1 + Math.max(0, 4.0 - p.x) * 0.55 + r(0, 0.4); v = V(r(1.2, 2.8), r(0, 1.2), r(-0.8, 0.8)); }
    if (t !== null) L.push({ k, t, v });
  } return L.sort((a, b) => a.t - b.t);
};
export const BIURO = {
  id: 'biuro', glb: './assets/biuro_na_skan.glb', nagranie: './assets/rakieta/rozpad_biuro.bin', os: OS_RAK, miejsce: [-1.55, 1.22, 4.04], cel: [4.08, 4.04], korekta: 'room-anim-korekta-biuro', obrot: 'room-anim-obrot-biuro', srodek: [0, 0, 3.04], swiatlo: [0, 1, 3.04], stolik: [-0.77, 0.66, 3.86], tvP: [3.95, 1.9, 1.55],
  ekran: { p: [4.078, 1.92, 1.52], n: [-1, 0, 0], sz: 1.92, wy: 1.08 },
  // okno na świat jest od początku: miasto widać przez szyby jeszcze przed startem
  okna: true, straz: (x, y, z, { z0, z1 }) => x > (z < z0 + 0.02 || z > z1 - 0.02 ? SCI : KR - 0.05),
  // Słońce z południowego wschodu: oświetla z boku miasto przed widzem. Wysoko, gdy Ziemia się obraca, przechodzi tam, gdzie w Salonie
  slon: V(0.45, 0.62, 0.62).normalize(),
  slonce(t, v) { const u = THREE.MathUtils.smoothstep(t, T.obrot + 16, T.orbita + 4); v.copy(this.slon).lerp(SL2, u).normalize(); },
  pokoj: { przygotuj, pekaPodloga: -0.62, tvZ: 3.34, grunt: [[34, GRUNT - 0.5, 10, 30.2, 0.5, 60], [-28, GRUNT - 0.5, -53, 32, 0.5, 50], [-28, GRUNT - 0.5, 59, 32, 0.5, 50]], podlogaK: [-2.6, 3.04, 2, 3.2], peka: { Szafka_otwarta: 0.42, Regal_niski: 0.5, Biurko_z_monitorami: 0.5, Lodowka: 0.5 }, polysk: { sciany_podloga_sufit: 0, szafki_okna_drzwi: 0.3, biurka_meble: 0.25, kolory: 0.7, szklo: 0.9, szyby: 0.9 } },
  miasto: ['Prenzlau', J('Niemcy, Uckermark', 'Germany, Uckermark')], kurz: [-1.9, 4.0, 0.2, 5.9], plan, zamiec: { do: KR + 0.1 }, DO: 21.4, DNO: -45, lezy: true,
  sceny: (S) => S.map((s) => s[0] === T.start ? [T.start, J('Start z biura, widok na Prenzlau', 'Lift-off from the office, view of Prenzlau'), 'Start'] : s[0] === T.zero ? [T.zero, J('Zapłon, biuro i budynek się rozpadają', 'Ignition, the office and the building fall apart'), J('Zapłon', 'Ignition')] : s[0] === 0 ? [0, J('Cisza w biurze', 'Quiet office'), J('Biuro', 'Office')] : s),
  tekst: { tytul: J('Rakieta z biura', 'Office rocket'), opis: J('Odliczanie na ścianie obok drzwi, rozpad biura i całego budynku, wznoszenie nad Prenzlau, orbita, Księżyc i podróż aż po granicę widzialnego Wszechświata.', 'A countdown on the wall by the doors, the office and the whole building fall apart, a climb above Prenzlau, orbit, the Moon and a journey to the edge of the visible Universe.'), usiadz: J('Usiądź. Animacja jest pomyślana na siedząco, z krzesła obok flipcharta.', 'Sit down. The animation is made to be watched seated, from the chair next to the flipchart.'), pewne: J('Pokój pasuje do skanu. Sprawdź ściany i usiądź obok flipcharta, twarzą do drzwi.', 'The room matches the scan. Check the walls and sit next to the flipchart, facing the doors.') },
  async swiat({ renderer, swiat, slon, info, par }) { const { SwiatBiura } = await import('./swiat.js'); const W = new SwiatBiura(renderer, swiat); await W.wczytaj(info, slon, par); return W; },
  lot: () => new Lot(V(0, -(R_EARTH + NPM), 0), naMape(0, 0, 0), AZYMUT),
};
