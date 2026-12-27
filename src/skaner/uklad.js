// Układ pokoju: taki sam jak w salon_na_skan.glb. Metry, Y w górę, podłoga y = 0, ściany wzdłuż osi, ściana główna (z telewizorem albo najdłuższa) po stronie +x.
import * as THREE from 'three';
import { edgeOf, minAreaRect, openingSegment, pointInPolygon } from './geometry.js';
import { createFurniture } from './model.js';

const TYPY = { door: 'door', window: 'window' }, NAZWY_TYPOW = { desk: 'table', armchair: 'couch', wardrobe: 'storage', shelf: 'storage' };
const obroc = ([x, z], k) => [x * Math.cos(k) + z * Math.sin(k), -x * Math.sin(k) + z * Math.cos(k)];      // jak rotation.y w three.js

// zwraca macierz: układ skanu (convertScene) → układ pokoju, oraz obraca dane pokoju na miejscu
export function wyprostuj(room) {
  const r = minAreaRect(room.outline); let kat = -r.rot; const tv = room.furniture.filter((f) => f.type === 'screen').sort((a, b) => b.w * b.h - a.w * a.h)[0];
  // cztery możliwe obroty co 90°: wybieramy ten, w którym ściana główna ma x największe
  const ocena = (k) => { const P = room.outline.map((p) => obroc(p, k)), xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), bz = Math.max(...zs) - Math.min(...zs); if (tv) { const q = obroc([tv.x, tv.z], k); return q[0] - x1; } let s = bz * 10; for (const o of room.openings) { const { p0, p1 } = openingSegment(room.outline, o), a = obroc([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], k); if (a[0] > x1 - 0.15) s -= 1; } return s; };
  let best = -Infinity, bk = kat; for (let i = 0; i < 4; i++) { const k = kat + i * Math.PI / 2, o = ocena(k); if (o > best + 1e-6) { best = o; bk = k; } } kat = Math.atan2(Math.sin(bk), Math.cos(bk));
  const P = room.outline.map((p) => obroc(p, kat)), dx = -Math.min(...P.map((p) => p[0])), dz = -(Math.min(...P.map((p) => p[1])) + Math.max(...P.map((p) => p[1]))) / 2, M = new THREE.Matrix4().makeRotationY(kat).setPosition(dx, 0, dz), tr = (p) => { const q = obroc(p, kat); return [q[0] + dx, q[1] + dz]; };
  room.outline = room.outline.map(tr); for (const f of room.furniture) { [f.x, f.z] = tr([f.x, f.z]); f.rot = f.rot + kat; }
  if (room.scan.mesh) new THREE.BufferAttribute(room.scan.mesh.positions, 3).applyMatrix4(M); return M;
}
const zaokr = (v) => Math.round(v * 1000) / 1000;
// opis do extras.pokoj: z niego korzystają dopasowanie do skanu (src/skan.js) i tryby
export function opisPokoju(room) {
  const xs = room.outline.map((p) => p[0]), zs = room.outline.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), el = [];
  for (const o of room.openings) { const { p0, p1 } = openingSegment(room.outline, o); el.push({ typ: TYPY[o.type] || 'door', x: zaokr((p0[0] + p1[0]) / 2), z: zaokr((p0[1] + p1[1]) / 2), y: zaokr(o.sill + o.height / 2), szer: zaokr(o.width), wys: zaokr(o.height) }); }
  for (const f of room.furniture) el.push({ typ: NAZWY_TYPOW[f.type] || f.type, x: zaokr(f.x), z: zaokr(f.z), y: zaokr(f.y + f.h / 2), szer: zaokr(f.w), gl: zaokr(f.d), wys: zaokr(f.h), rot: zaokr(f.rot), nazwa: f.wezel || f.name });
  return { opis: 'Układ pokoju: metry, Y w górę, podłoga y=0. Ściana główna (telewizor) po stronie +x.', obrys: [[x0, z1], [x0, z0], [x1, z0], [x1, z1]].map((p) => p.map(zaokr)), obrys_dokladny: room.outline.map((p) => p.map(zaokr)), srodek: [zaokr((x0 + x1) / 2), zaokr((z0 + z1) / 2)], bok_x: zaokr(x1 - x0), bok_z: zaokr(z1 - z0), wysokosc: zaokr(room.height), elementy: el };
}
// nazwy węzłów w GLB: bez spacji i polskich znaków, powtórki z numerem
const PL = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' }, W_TYP = { table: 'Stol', desk: 'Biurko', couch: 'Kanapa', armchair: 'Fotel', chair: 'Krzeslo', bed: 'Lozko', wardrobe: 'Szafa', storage: 'Szafka', shelf: 'Regal', screen: 'Telewizor', lamp: 'Lampa_stojaca', plant: 'Roslina', fridge: 'Lodowka', washer: 'Pralka', kitchen: 'Zabudowa_kuchenna', rug: 'Dywan', other: 'Rzecz' };
export function nazwijWezly(room) { const n = {}, ile = {}; for (const f of room.furniture) ile[f.type] = (ile[f.type] || 0) + 1; for (const f of room.furniture) { n[f.type] = (n[f.type] || 0) + 1; f.wezel = (W_TYP[f.type] || 'Rzecz') + (ile[f.type] > 1 ? `_${n[f.type]}` : ''); } }
export const bezPl = (s) => s.toLowerCase().replace(/[ąćęłńóśźż]/g, (c) => PL[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pokoj';

// Czy punkt leży w bryle mebla (z zapasem m)?
export function wMeblu(f, x, y, z, m = 0) { const c = Math.cos(f.rot), s = Math.sin(f.rot), dx = x - f.x, dz = z - f.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < f.w / 2 + m && Math.abs(lz) < f.d / 2 + m && y > f.y - m && y < f.y + f.h + m; }
// odległość punktu od najbliższej ściany obrysu (dodatnia w środku pokoju)
export function odSciany(outline, x, z) { let d = Infinity, k = 0; for (let i = 0; i < outline.length; i++) { const e = edgeOf(outline, i), t = Math.max(0, Math.min(e.length, (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1])), q = Math.hypot(x - e.a[0] - e.dir[0] * t, z - e.a[1] - e.dir[1] * t); if (q < d) { d = q; k = i; } } return [pointInPolygon([x, z], outline) ? d : -d, k]; }
export { createFurniture };
