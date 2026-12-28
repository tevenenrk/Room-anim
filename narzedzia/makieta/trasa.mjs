// Makieta Prenzlau: trasy spaceru. node trasa.mjs <katalog assets/makieta>
// Liczy je ta sama sieć chodników co w przeglądarce (src/makieta/ulice.js). trasa.json: znad jeziora pod kościół Mariacki, trasa2.json: wzdłuż murów od Steintorturm do Stettiner Torturm.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
const A = path.resolve(process.argv[2]) + '/';
globalThis.location = { search: '', pathname: '/makieta.html', href: 'http://x/makieta.html', hash: '' }; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { documentElement: { lang: 'pl', dataset: {} }, body: { dataset: {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
globalThis.fetch = async (u) => { const d = fs.readFileSync(A + path.basename(u)); return { ok: true, json: async () => JSON.parse(d) }; }; await (await import('../../src/makieta/arkusze.js')).wczytajObrys();
const { Ulice } = await import('../../src/makieta/ulice.js'), b = zlib.gunzipSync(fs.readFileSync(A + 'chod.bin.gz')), S = JSON.parse(zlib.gunzipSync(fs.readFileSync(A + 'piesi.json.gz'))), U = new Ulice(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), S, () => 0);
function trasa(plik, PRZEZ, cel) {
  const P = [], u = []; let l = 0;
  for (let i = 0; i < PRZEZ.length - 1; i++) { const T = U.trasa(...PRZEZ[i], ...PRZEZ[i + 1]); if (!T) throw new Error(plik + ': brak drogi na odcinku ' + i); for (const p of T.P) if (!P.length || Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 0.3) P.push(p); for (const q of T.u) { const o = u[u.length - 1]; if (o && o[0] === (q.n || '')) o[1] += q.l; else u.push([q.n || '', q.l]); } }
  for (let i = 1; i < P.length - 1;) { if (Math.hypot(P[i - 1][0] - P[i + 1][0], P[i - 1][1] - P[i + 1][1]) < 0.6) { P.splice(i, 2); i = Math.max(1, i - 1); } else i++; }      // bez ślepych odnóg do węzła i z powrotem
  const G = [P[0]]; let maly = 9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], d = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(d / 4)); l += d; for (let j = 1; j <= n; j++) { const q = [a[0] + (c[0] - a[0]) * j / n, a[1] + (c[1] - a[1]) * j / n]; G.push(q); maly = Math.min(maly, U.odl(...q)); } }
  fs.writeFileSync(A + plik, JSON.stringify({ l: Math.round(l), u: u.map(([n, d]) => [n, Math.round(d)]), P: G.map((p) => p.map((v) => +v.toFixed(1))), cel })); console.log(plik, Math.round(l), 'm, punktów', G.length, 'najbliżej przeszkody', maly.toFixed(2), 'start', G[0].map(Math.round), 'koniec', G[G.length - 1].map(Math.round), u.map(([n, d]) => `${n || '–'} ${Math.round(d)}`).join(' | '));
}
trasa('trasa.json', JSON.parse(process.env.A1 || '[[8,296],[60,-20],[62,-160]]'), [22, -137]);
trasa('trasa2.json', JSON.parse(process.env.A2 || '[[392,268],[470,-100],[456,-405],[424,-512]]'), [401.7, -544.2]);
