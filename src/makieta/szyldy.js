import * as THREE from 'three';
import { mat, KONIEC } from './swiatlo.js';
import { bin, MI } from './miasta.js';
import { ktory } from './arkusze.js';

// Szyldy lokali, tabliczki z nazwami ulic, znaki i potykacze wzdłuż trasy spaceru. Położenie i napisy z szyldy.json (narzedzia/kolobrzeg/szyldy.py),
// obrazki rysowane tutaj na jednym płótnie: nazwy są prawdziwe, kroje i barwy zmyślone. Wszystko w jednej siatce na arkusz, widoczne z poziomu ulicy.
const los = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
const JEDZ = [['#3a2a1e', '#f1e3c4'], ['#1f3d2c', '#f4ecd2'], ['#5a1f1f', '#f6e7c8'], ['#f3ead6', '#5a2c1c'], ['#22303f', '#f2e9d0']], MODA = [['#111214', '#f4f4f2'], ['#f4f3ef', '#141414'], ['#2b2b30', '#e9d9b0']], FIRMA = [['#0b57a4', '#ffffff'], ['#c2185b', '#ffffff'], ['#e86a10', '#ffffff'], ['#14804a', '#ffffff'], ['#5b2a86', '#ffffff'], ['#b71c1c', '#ffffff']], ZWYKLE = [['#ece6d6', '#2a2622'], ['#d9dfe2', '#1d2a33'], ['#2d3436', '#f1f1ee'], ['#e9d8b4', '#4a2a16'], ['#f4f4f0', '#8a1f24']];
const KROJE = ['700 {}px Georgia, "Times New Roman", serif', 'italic 700 {}px Georgia, serif', '800 {}px "Helvetica Neue", Arial, sans-serif', '600 {}px "Trebuchet MS", Verdana, sans-serif', '700 {}px "Arial Narrow", Arial, sans-serif'];
function napis(c, t, x, y, w, h, kroj, kol, wyr = 'center') { let px = Math.floor(h); c.font = kroj.replace('{}', px); const m = c.measureText(t).width; if (m > w) { px = Math.max(8, Math.floor(px * w / m)); c.font = kroj.replace('{}', px); } c.fillStyle = kol; c.textAlign = wyr; c.textBaseline = 'middle'; c.fillText(t, wyr === 'center' ? x + w / 2 : x, y + 1); }
function rysuj(c, [rodz, , , , , sw, sh, t, styl], x, y, w, h) {
  const r = los(t + rodz); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (rodz === 0) {
    const [tlo, lit] = (styl === 1 ? JEDZ : styl === 3 ? MODA : styl === 4 ? FIRMA : styl === 2 ? [['#f6f8f4', '#0f7a3c']] : ZWYKLE)[Math.floor(r() * 99) % (styl === 1 ? JEDZ.length : styl === 3 ? MODA.length : styl === 4 ? FIRMA.length : styl === 2 ? 1 : ZWYKLE.length)];
    c.fillStyle = tlo; c.fillRect(x, y, w, h); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.14)'); c.fillStyle = g; c.fillRect(x, y, w, h);
    let lx = x + h * 0.3, lw = w - h * 0.6; if (styl === 2) { const k = h * 0.62, kx = x + h * 0.25, ky = y + (h - k) / 2; c.fillStyle = '#12a150'; c.fillRect(kx + k * 0.34, ky, k * 0.32, k); c.fillRect(kx, ky + k * 0.34, k, k * 0.32); lx += k + h * 0.1; lw -= k + h * 0.1; }
    if (styl === 1 && r() < 0.6) { c.strokeStyle = lit; c.globalAlpha = 0.55; c.lineWidth = Math.max(1, h * 0.03); c.strokeRect(x + h * 0.1, y + h * 0.1, w - h * 0.2, h - h * 0.2); c.globalAlpha = 1; }
    const kroj = styl === 3 ? KROJE[2] : styl === 4 ? KROJE[2 + (r() < 0.5 ? 0 : 2)] : styl === 1 ? KROJE[r() < 0.5 ? 1 : 0] : KROJE[Math.floor(r() * KROJE.length)]; napis(c, styl === 3 ? t.toUpperCase().split('').join('\u200a') : t, lx, y + h / 2, lw, h * 0.56, kroj, lit);
  } else if (rodz === 1) {      // tabliczka ulicy: niebieska, z białym polem po lewej (latarnia morska nad falami)
    const q = h * 0.14, p = h * 1.05; c.fillStyle = '#ffffff'; c.fillRect(x, y, w, h); c.fillStyle = '#1b4f9b'; c.fillRect(x + q * 0.5, y + q * 0.5, w - q, h - q); c.fillStyle = '#ffffff'; c.fillRect(x + q, y + q, p, h - 2 * q);
    const cx = x + q + p / 2, d = y + h - q * 1.6; c.fillStyle = '#c8202a'; c.beginPath(); c.moveTo(cx - h * 0.13, d); c.lineTo(cx - h * 0.08, y + h * 0.3); c.lineTo(cx + h * 0.08, y + h * 0.3); c.lineTo(cx + h * 0.13, d); c.fill(); c.fillRect(cx - h * 0.11, y + h * 0.22, h * 0.22, h * 0.07); c.fillRect(cx - h * 0.05, y + h * 0.13, h * 0.1, h * 0.1); c.strokeStyle = '#1b4f9b'; c.lineWidth = Math.max(1, h * 0.05); c.beginPath(); for (let i = 0; i <= 8; i++) c[i ? 'lineTo' : 'moveTo'](x + q + p * (0.1 + 0.8 * i / 8), d + h * 0.05 + (i % 2 ? -1 : 1) * h * 0.035); c.stroke();
    napis(c, t, x + q * 2 + p, y + h / 2, w - q * 3.4 - p, h * 0.6, '700 {}px "Helvetica Neue", Arial, sans-serif', '#ffffff', 'left');
  } else if (rodz === 2) {      // D-6: przejście dla pieszych
    c.fillStyle = '#ffffff'; c.fillRect(x, y, w, h); c.fillStyle = '#1a5fb4'; c.fillRect(x + w * 0.03, y + h * 0.03, w * 0.94, h * 0.94); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x + w * 0.5, y + h * 0.14); c.lineTo(x + w * 0.9, y + h * 0.86); c.lineTo(x + w * 0.1, y + h * 0.86); c.fill();
    c.fillStyle = '#111111'; for (let i = 0; i < 4; i++) c.fillRect(x + w * (0.26 + i * 0.13), y + h * 0.76, w * 0.07, h * 0.07); c.beginPath(); c.arc(x + w * 0.5, y + h * 0.36, w * 0.045, 0, 6.3); c.fill(); c.strokeStyle = '#111111'; c.lineCap = 'round'; c.lineWidth = w * 0.05; c.beginPath(); c.moveTo(x + w * 0.5, y + h * 0.43); c.lineTo(x + w * 0.49, y + h * 0.58); c.lineTo(x + w * 0.41, y + h * 0.74); c.moveTo(x + w * 0.49, y + h * 0.58); c.lineTo(x + w * 0.58, y + h * 0.74); c.moveTo(x + w * 0.5, y + h * 0.46); c.lineTo(x + w * 0.41, y + h * 0.56); c.moveTo(x + w * 0.5, y + h * 0.46); c.lineTo(x + w * 0.6, y + h * 0.54); c.stroke();
  } else {      // potykacz: tablica kredowa z nazwą
    c.fillStyle = '#6b4a2e'; c.fillRect(x, y, w, h); c.fillStyle = '#1c2422'; c.fillRect(x + w * 0.07, y + w * 0.07, w * 0.86, h - w * 0.14); const W = t.split(' '), L = []; for (const s of W) { if (L.length && (L[L.length - 1] + ' ' + s).length <= 11) L[L.length - 1] += ' ' + s; else L.push(s); }
    L.slice(0, 3).forEach((s, i) => napis(c, s, x + w * 0.12, y + h * (0.2 + i * 0.13), w * 0.76, h * 0.11, 'italic 700 {}px Georgia, serif', '#f3efe2')); c.strokeStyle = 'rgba(240,236,220,0.75)'; c.lineWidth = Math.max(1, h * 0.008); for (let i = 0; i < 4; i++) { const yy = y + h * (0.62 + i * 0.075), ww = w * (0.45 + 0.3 * r()); c.beginPath(); c.moveTo(x + w * 0.16, yy); c.lineTo(x + w * 0.16 + ww, yy); c.stroke(); }
  }
  c.restore();
}
const MAT = (ark, tex) => mat({ ark, uni: { uSz: { value: tex } }, side: THREE.DoubleSide,
  v: 'attribute float sw; varying vec2 vU; varying vec3 vN; varying float vS; void main(){ vU = uv; vN = normal; vS = sw; rzut(position); }',
  f: `uniform sampler2D uSz; varying vec2 vU; varying vec3 vN; varying float vS; void main(){ vec3 n = normalize(vN), oko = normalize(vOko - vM); if (dot(n, oko) < 0.0) n = -n; vec3 a = lin(texture2D(uSz, vU).rgb); float sl = cien(vM, n); vec3 c = a * swiatlo(n, 0.85, sl, LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc * 1.6) + a * vS * uNoc * 0.55; gl_FragColor = wyjscie(c); ${KONIEC} }` });
export class Szyldy {
  static async wczytaj(miasto, ulice) { const d = JSON.parse(new TextDecoder().decode(await bin(MI.kat + 'szyldy.json'))); return new Szyldy(d.s, miasto, ulice); }
  constructor(L, miasto, ulice) {
    this.g = new THREE.Group(); const N = 2048, pl = document.createElement('canvas'); pl.width = pl.height = N; const c = pl.getContext('2d'); c.fillStyle = '#202326'; c.fillRect(0, 0, N, N);
    // kolory jednolite w rogu: 0 słupek, 1 tył znaku, 2 rama szyldu
    const JEDN = ['#2a2d30', '#8d9296', '#1b1c1e', '#4a3423']; JEDN.forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 8, 0, 8, 8); }); const jedn = (i) => [(i * 8 + 4) / N, 1 - 4 / N];
    // układanie półkami: wspólny obrazek dla jednakowych napisów
    const R = new Map(); let px = 0, py = 12, wiersz = 0; const SK = [112, 210, 190, 150];
    const miejsce = (s) => { const k = s[0] + '|' + s[7] + '|' + s[8]; if (R.has(k)) return R.get(k); let w = Math.min(560, Math.ceil(s[5] * SK[s[0]])), h = Math.ceil(s[6] * SK[s[0]]); if (s[0] === 2) w = h = 128; if (px + w + 2 > N) { px = 0; py += wiersz + 2; wiersz = 0; } if (py + h + 2 > N) return null; const m = [px, py, w, h]; rysuj(c, s, ...m); px += w + 2; wiersz = Math.max(wiersz, h); R.set(k, m); return m; };
    const A = [0, 1, 2, 3].map(() => ({ p: [], n: [], u: [], s: [], i: [] }));
    const czw = (a, P, n, U, sw = 0) => { const o = a.p.length / 3; for (let k = 0; k < 4; k++) { a.p.push(...P[k]); a.n.push(...n); a.u.push(...U[k]); a.s.push(sw); } a.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const skrz = (a, x, y0, y1, z, hx, hz, k, kol) => { const C = Math.cos(k), S = Math.sin(k), q = (u, v) => [x + u * C - v * S, z + u * S + v * C], W = [q(-hx, -hz), q(hx, -hz), q(hx, hz), q(-hx, hz)], uv = [kol, kol, kol, kol]; for (let i = 0; i < 4; i++) { const p = W[i], r = W[(i + 1) % 4], nx = r[1] - p[1], nz = p[0] - r[0], l = Math.hypot(nx, nz) || 1; czw(a, [[p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y1, r[1]], [p[0], y1, p[1]]], [nx / l, 0, nz / l], uv); } czw(a, W.map((p) => [p[0], y1, p[1]]), [0, 1, 0], uv); };
    let ile = 0;
    for (const s of [...L].sort((a, b) => (a[0] === 0) - (b[0] === 0))) {      // najpierw tabliczki i znaki: gdyby zabrakło płótna, ubędzie szyldów
      const [rodz, x, dy, z, k, w, h] = s, nr = ktory(x, z); if (nr < 0) continue; const m = miejsce(s); if (!m) continue; const a = A[nr], g = ulice.podl(x, z), nx = Math.cos(k), nz = Math.sin(k), rx = nz, rz = -nx, u0 = m[0] / N, u1 = (m[0] + m[2]) / N, v1 = 1 - m[1] / N, v0 = 1 - (m[1] + m[3]) / N; ile++;
      const tabl = (cx, cy, cz, ox, oz, sw, odwr) => { const P = [[cx - rx * w / 2 + ox, cy - h / 2, cz - rz * w / 2 + oz], [cx + rx * w / 2 + ox, cy - h / 2, cz + rz * w / 2 + oz], [cx + rx * w / 2 + ox, cy + h / 2, cz + rz * w / 2 + oz], [cx - rx * w / 2 + ox, cy + h / 2, cz - rz * w / 2 + oz]]; czw(a, P, odwr ? [-nx, 0, -nz] : [nx, 0, nz], odwr ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], sw); };
      if (rodz === 0) { tabl(x, g + dy, z, nx * 0.062, nz * 0.062, 1); skrz(a, x + nx * 0.005, g + dy - h / 2 - 0.035, g + dy + h / 2 + 0.035, z + nz * 0.005, 0.05, w / 2 + 0.035, k, jedn(2)); }
      else if (rodz === 1) { tabl(x, g + dy, z, nx * 0.012, nz * 0.012, 0); tabl(x, g + dy, z, -nx * 0.012, -nz * 0.012, 0, true); skrz(a, x - rx * (w / 2 + 0.05), g, g + dy + h / 2 + 0.08, z - rz * (w / 2 + 0.05), 0.03, 0.03, k, jedn(0)); skrz(a, x, g + dy - h / 2 - 0.02, g + dy + h / 2 + 0.02, z, 0.008, w / 2 + 0.02, k, jedn(0)); }
      else if (rodz === 2) { tabl(x, g + dy, z, nx * 0.035, nz * 0.035, 0); czw(a, [[x - rx * w / 2, g + dy - h / 2, z - rz * w / 2], [x + rx * w / 2, g + dy - h / 2, z + rz * w / 2], [x + rx * w / 2, g + dy + h / 2, z + rz * w / 2], [x - rx * w / 2, g + dy + h / 2, z - rz * w / 2]].map((p) => [p[0] + nx * 0.028, p[1], p[2] + nz * 0.028]), [-nx, 0, -nz], [jedn(1), jedn(1), jedn(1), jedn(1)]); skrz(a, x, g, g + dy + h / 2, z, 0.028, 0.028, k, jedn(1)); }
      else { for (const st of [1, -1]) { const ox = rx * st * 0.2, oz = rz * st * 0.2, P = [[x + ox - nx * w / 2, g + 0.02, z + oz - nz * w / 2], [x + ox + nx * w / 2, g + 0.02, z + oz + nz * w / 2], [x + rx * st * 0.03 + nx * w / 2, g + h, z + rz * st * 0.03 + nz * w / 2], [x + rx * st * 0.03 - nx * w / 2, g + h, z + rz * st * 0.03 - nz * w / 2]]; czw(a, st > 0 ? P : [P[1], P[0], P[3], P[2]], [rx * st, 0.2, rz * st], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); } }
    }
    const tex = new THREE.CanvasTexture(pl); tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex = tex; this.ile = ile;
    A.forEach((a, nr) => { if (!a.i.length || !miasto.L[nr]) return; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); G.setAttribute('sw', new THREE.Float32BufferAttribute(a.s, 1)); G.setIndex(a.i); const m = new THREE.Mesh(G, MAT(miasto.L[nr].ark || {}, tex)); m.frustumCulled = true; G.computeBoundingSphere(); this.g.add(m); });
  }
}
