// Kontrola skanu pokoju (z hause-scanner: scanCheck.js, uwagi skrócone do tego, co można poprawić w goglach).
// Zwraca uwagi oraz „dziury”, czyli niezeskanowane miejsca na podłodze.
import { polygonArea, pointInPolygon, distPointSegment, computeConflicts, edgeOf, dist } from './geometry.js';
import { J } from '../jezyk.js';

/**
 * Pokrycie podłogi siatką skanu: siatka komórek `cell` m; komórka jest „zeskanowana”,
 * jeśli trafia w nią jakikolwiek fragment trójkąta (rzut z góry).
 */
export function meshCoverage(room, cell = 0.25) {
  const mesh = room.scan && room.scan.mesh;
  const outline = room.outline;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of outline) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell)), nz = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const inside = new Uint8Array(nx * nz), hit = new Uint8Array(nx * nz);
  let insideCount = 0;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const c = [minX + (ix + 0.5) * cell, minZ + (iz + 0.5) * cell];
    // komórki przy samej ścianie pomijamy (siatka bywa tam rzadsza)
    if (pointInPolygon(c, outline) && minDistToOutline(c, outline) > cell * 0.6) { inside[iz * nx + ix] = 1; insideCount++; }
  }
  if (!mesh || !mesh.positions || !mesh.positions.length) return { available: false, coverage: 0, holes: [], cell, outsideArea: 0 };
  const P = mesh.positions;
  const I = mesh.indices && mesh.indices.length ? mesh.indices : null;
  let outside = new Set();
  const mark = (x, y, z) => {
    const ix = Math.floor((x - minX) / cell), iz = Math.floor((z - minZ) / cell);
    if (ix >= 0 && iz >= 0 && ix < nx && iz < nz) hit[iz * nx + ix] = 1;
    // siatka poza obrysem (na wysokości mebli/ścian) — obrys może być za mały
    if (y > 0.1 && y < 2.0 && !pointInPolygon([x, z], outline) && minDistToOutline([x, z], outline) > 0.5) {
      outside.add(`${Math.floor(x / 0.5)},${Math.floor(z / 0.5)}`);
    }
  };
  const triCount = I ? I.length / 3 : P.length / 9;
  for (let t = 0; t < triCount; t++) {
    const a = I ? I[t * 3] : t * 3, b = I ? I[t * 3 + 1] : t * 3 + 1, c = I ? I[t * 3 + 2] : t * 3 + 2;
    const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], B = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], C = [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]];
    const L = Math.max(Math.hypot(A[0] - B[0], A[2] - B[2]), Math.hypot(B[0] - C[0], B[2] - C[2]), Math.hypot(A[0] - C[0], A[2] - C[2]));
    const n = Math.min(40, Math.max(1, Math.ceil(L / (cell * 0.5))));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, v = j / n, w = 1 - u - v;
      mark(A[0] * w + B[0] * u + C[0] * v, A[1] * w + B[1] * u + C[1] * v, A[2] * w + B[2] * u + C[2] * v);
    }
  }
  const holes = [];
  let covered = 0;
  for (let k = 0; k < nx * nz; k++) {
    if (!inside[k]) continue;
    if (hit[k]) covered++;
    else holes.push([minX + ((k % nx) + 0.5) * cell, minZ + (Math.floor(k / nx) + 0.5) * cell]);
  }
  return { available: true, coverage: insideCount ? covered / insideCount : 1, holes, cell, outsideArea: outside.size * 0.25 };
}

function minDistToOutline(p, outline) {
  let d = Infinity;
  for (let k = 0; k < outline.length; k++) d = Math.min(d, distPointSegment(p, outline[k], outline[(k + 1) % outline.length]));
  return d;
}

/** Grupuje dziury w skupiska (sąsiednie komórki), żeby raportować sensowne obszary. */
function clusterHoles(holes, cell) {
  const key = (p) => `${Math.round(p[0] / cell)},${Math.round(p[1] / cell)}`;
  const map = new Map(holes.map((p) => [key(p), p]));
  const seen = new Set();
  const clusters = [];
  for (const [k, p] of map) {
    if (seen.has(k)) continue;
    const stack = [p], list = [];
    seen.add(k);
    while (stack.length) {
      const q = stack.pop();
      list.push(q);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = `${Math.round(q[0] / cell) + dx},${Math.round(q[1] / cell) + dz}`;
        if (map.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(map.get(nk)); }
      }
    }
    const cx = list.reduce((s, q) => s + q[0], 0) / list.length, cz = list.reduce((s, q) => s + q[1], 0) / list.length;
    clusters.push({ area: list.length * cell * cell, center: [cx, cz], cells: list.length });
  }
  return clusters.sort((a, b) => b.area - a.area);
}

/** Kontrola pokoju: { verdict: 'ok'|'warn'|'error', issues: [{ level, text, point? }], holes, cell, coverage }. */
export function checkRoom(room, { cell = 0.25 } = {}) {
  const issues = [], add = (level, text, extra = {}) => issues.push({ level, text, ...extra }), scan = room.scan || {}, area = Math.abs(polygonArea(room.outline || [])), cm = (v) => Math.round(v * 100);
  if (scan.hadFloorPlane === false) add('error', J('W skanie nie ma podłogi. Zeskanuj pokój od nowa.', 'The scan has no floor. Scan the room again.'));
  if (scan.hadCeiling === false) add('warn', J('W skanie nie ma sufitu, wysokość jest szacowana.', 'The scan has no ceiling, the height is a guess.'));
  if (scan.wallPlanes < 3) add('error', J(`W skanie jest za mało ścian (${scan.wallPlanes}).`, `Too few walls in the scan (${scan.wallPlanes}).`));
  (scan.edgeWallCoverage || []).forEach((c, i) => { const e = edgeOf(room.outline, i); if (e.length > 0.6 && c < 0.5) add('warn', J(`Ściana o długości ${cm(e.length)} cm nie została zaznaczona.`, `A wall ${cm(e.length)} cm long is not marked.`), { point: [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2] }); });
  if (area < 2) add('error', J(`Skan ma tylko ${area.toFixed(1)} m², to pewnie kawałek pokoju.`, `The scan is only ${area.toFixed(1)} m², probably part of a room.`));
  if (room.height < 2.1 || room.height > 4) add('warn', J(`Nietypowa wysokość pokoju: ${cm(room.height)} cm.`, `Unusual room height: ${cm(room.height)} cm.`));
  if (!(room.openings || []).some((o) => o.type === 'door')) add('info', J('W skanie nie ma drzwi. Dodaj je w ustawieniach przestrzeni gogli.', 'No door in the scan. Add it in the headset space setup.'));
  const cov = meshCoverage(room, cell); let holes = [];
  if (cov.available) {
    const cl = clusterHoles(cov.holes, cell).filter((c) => c.cells >= 3), pole = cl.reduce((s, c) => s + c.area, 0); holes = cl.flatMap((c) => cov.holes.filter((h) => Math.hypot(h[0] - c.center[0], h[1] - c.center[1]) < Math.sqrt(c.area) * 1.2));
    if (pole >= 0.5) add(pole > 2 ? 'error' : 'warn', J(`Niezeskanowane miejsca: ok. ${pole.toFixed(1)} m² podłogi (czerwone pola).`, `Not scanned: about ${pole.toFixed(1)} m² of floor (red squares).`), { point: cl[0].center });
    if (cov.outsideArea >= 1) add('info', J('Skan sięga poza ściany, np. przez otwarte drzwi. To nie przeszkadza.', 'The scan reaches past the walls, e.g. through an open door. That is fine.'));
  } else add('error', J('Nie ma siatki skanu. Zeskanuj pokój od nowa i zezwól na dane przestrzenne.', 'There is no scan mesh. Scan the room again and allow spatial data.'));
  const conf = computeConflicts(room);
  for (const f of room.furniture) {
    if (f.w * f.d > area * 0.4) add('warn', J(`„${f.name}” zajmuje pół pokoju, to pewnie błąd skanu.`, `“${f.name}” takes up half the room, probably a scan error.`)); if ((conf.get(f.id) || []).some((x) => x.kind === 'wall')) f.zaSciana = true;
    for (const o of room.furniture) if (o.id > f.id && dist([f.x, f.z], [o.x, o.z]) < 0.25 && Math.min(f.w * f.d * f.h, o.w * o.d * o.h) / Math.max(f.w * f.d * f.h, o.w * o.d * o.h) > 0.6 && Math.abs(f.y - o.y) < 0.15) add('warn', J(`„${f.name}” i „${o.name}” to pewnie ten sam mebel zaznaczony dwa razy.`, `“${f.name}” and “${o.name}” are probably the same piece marked twice.`));
  }
  if (!room.furniture.length) add('info', J('W skanie nie ma mebli. Warto zaznaczyć kanapę, stół, szafki i telewizor.', 'No furniture in the scan. It helps to mark the couch, table, cabinets and TV.'));
  const kol = { error: 0, warn: 1, info: 2 }; issues.sort((a, b) => kol[a.level] - kol[b.level]);
  return { verdict: issues.some((i) => i.level === 'error') ? 'error' : issues.some((i) => i.level === 'warn') ? 'warn' : 'ok', issues, holes, cell, coverage: cov.available ? cov.coverage : null };
}
