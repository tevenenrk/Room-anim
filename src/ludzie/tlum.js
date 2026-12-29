import * as THREE from 'three';
import { Budowa } from './cialo.js';

// Rysowanie ludzi: pozy wszystkich osób leżą w jednej małej teksturze (wiersz = osoba), a każda postać ma cztery poziomy szczegółu na wspólnych wierzchołkach.
const BAZA = new URL('../../assets/ludzie/', import.meta.url).href, MAX = 72, NK = 33, SZER = NK * 3 + 6;
async function rozpakuj(u) { const o = await fetch(u); if (!o.ok) throw new Error(u + ' ' + o.status); return new Response(o.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
async function obraz(u, srgb, an = 4) { const o = await fetch(u); if (!o.ok) throw new Error(u); const b = await createImageBitmap(await o.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(b); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = an; t.needsUpdate = true; return t; }
export const OBSADA = ['adam', 'marek', 'stanislaw', 'piotr', 'jozef', 'tomasz', 'ola', 'kasia', 'ewa', 'halina', 'marta', 'anna'];

export const WIERZ_L = `attribute vec4 pk, nn, ki, kw; attribute float iW, im; uniform highp sampler2D uKosci, uMorf; uniform vec4 uRoz; varying vec2 vU; varying vec3 vN; flat varying int vKl; flat varying vec4 vK1, vK2, vK3; varying float vMy;
  vec3 osoba(out vec3 n){ int w = int(iW + 0.5); vec3 p = pk.xyz * 65535.0 * uRoz.w + uRoz.xyz, no = nn.xyz; vKl = int(pk.w * 65535.0 + 0.5);
    #ifdef MIMIKA
    if (im > 0.5) { int m = int(im + 0.5) - 1; vec4 a = texelFetch(uKosci, ivec2(${NK * 3 + 3}, w), 0), b = texelFetch(uKosci, ivec2(${NK * 3 + 4}, w), 0); float W[6]; W[0] = a.x; W[1] = a.y; W[2] = a.z; W[3] = a.w; W[4] = b.x; W[5] = b.y; for (int i = 0; i < 6; i++) { if (W[i] < 0.003) continue; int t = m * 6 + i; p += W[i] * texelFetch(uMorf, ivec2(t % 192, t / 192), 0).xyz; } }
    #endif
    vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0); for (int j = 0; j < 4; j++) { float g = kw[j]; if (g < 0.004) continue; int i = int(ki[j] + 0.5) * 3; r0 += g * texelFetch(uKosci, ivec2(i, w), 0); r1 += g * texelFetch(uKosci, ivec2(i + 1, w), 0); r2 += g * texelFetch(uKosci, ivec2(i + 2, w), 0); }
    vK1 = texelFetch(uKosci, ivec2(${NK * 3}, w), 0); vK2 = texelFetch(uKosci, ivec2(${NK * 3 + 1}, w), 0); vK3 = texelFetch(uKosci, ivec2(${NK * 3 + 2}, w), 0); float sw = 1.0 / dot(kw, vec4(1.0)); vec4 q = vec4(p, 1.0) * sw; n = vec3(dot(r0.xyz, no), dot(r1.xyz, no), dot(r2.xyz, no)); vMy = p.y; return vec3(dot(r0, q), dot(r1, q), dot(r2, q)) + texelFetch(uKosci, ivec2(${NK * 3 + 5}, w), 0).xyz; }`;
// kolor, szorstkość i normalna w miejscu piksela. Klasy: 0 skóra, 1 góra, 2 dół, 3 włosy, 4 buty, 6 rzęsy, 7 oczy, 8 zęby, 9 wnętrze ust
export const PIX_L = `uniform sampler2D uSkora, uNorma; uniform float uZnorm; varying vec2 vU; varying vec3 vN; flat varying int vKl; flat varying vec4 vK1, vK2, vK3; varying float vMy;
  vec3 osobaPix(vec3 P, out vec3 N, out float szor, out float skora, out float al){ vec4 t = texture2D(uSkora, vU); vec3 a = t.rgb; al = 1.0; N = normalize(vN); if (!gl_FrontFacing) N = -N; szor = 0.82; skora = 0.0; float l = dot(a, vec3(0.30, 0.59, 0.11));
    if (vKl == 0) { a = mix(vK3.rgb * 0.75, a, t.a); skora = t.a; szor = 0.50; } else if (vKl == 1) a = mix(a, vK1.rgb * l * 1.9, vK1.a); else if (vKl == 2) a = mix(a, vK2.rgb * l * 1.9, vK2.a); else if (vKl == 3) { a *= vK3.rgb * 4.0; al = clamp((t.a - 0.38) / max(fwidth(t.a), 0.001) + 0.5, 0.0, 1.0); szor = 0.42; } else if (vKl == 6) { al = clamp((t.a - 0.35) / max(fwidth(t.a), 0.001) + 0.5, 0.0, 1.0); a *= 0.5; } else if (vKl == 7) szor = 0.06; else if (vKl == 8) { szor = 0.32; a *= 0.62; } else if (vKl == 9) szor = 0.7; else szor = 0.55;
    if (uZnorm > 0.0 && vKl < 6) { vec3 dx = dFdx(P), dy = dFdy(P); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 q1 = cross(dy, N), q0 = cross(N, dx), T = q1 * ux.x + q0 * uy.x, B = q1 * ux.y + q0 * uy.y; float de = max(dot(T, T), dot(B, B)), sk = de == 0.0 ? 0.0 : inversesqrt(de); vec3 n = texture2D(uNorma, vU).xyz * 2.0 - 1.0; N = normalize(T * n.x * sk * uZnorm + B * n.y * sk * uZnorm + N * n.z); } return a; }
  vec3 wUstach(vec3 k, vec3 a){ return vKl == 9 ? a * dot(k, vec3(0.33)) * 9.0 : k; }`;      // wnętrze ust: bez połysku, jasność z otoczenia

// głębia do mapy cieni
export const matCienO = ({ uni }) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni, vertexShader: `${WIERZ_L.replace(/varying vec2 vU;.*?varying float vMy;/s, 'vec2 vU; vec3 vN; int vKl; vec4 vK1, vK2, vK3; float vMy;')} void main(){ vec3 n; gl_Position = projectionMatrix * viewMatrix * vec4(osoba(n), 1.0); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });

class Postac {
  static async wczytaj(n, duze = false) { const [b, m, no] = await Promise.all([rozpakuj(BAZA + n + '.bin.gz'), obraz(BAZA + n + (duze ? '' : '_1k') + '.webp', true, 8), obraz(BAZA + n + '_n.webp', false)]); return new Postac(n, b, m, no); }
  constructor(n, b, mapa, norma) {
    const dl = new DataView(b).getUint32(0, true), op = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, dl))), o0 = 4 + dl, T = { poz: Uint16Array, nor: Int8Array, uv: Uint16Array, ki: Uint8Array, kw: Uint8Array, mw: Uint16Array, md: Int16Array, i0: Uint16Array, i1: Uint16Array, i2: Uint16Array, i3: Uint16Array }, D = {}; for (const k in op.dane) D[k] = new T[k](b, o0 + op.dane[k][0], op.dane[k][1]);
    this.n = n; this.op = op; this.bud = new Budowa(op); malyPalec(D, op, this.bud); this.mapa = { value: mapa }; this.mapa2 = { value: mapa }; this.norma = { value: norma }; this.roz = { value: new THREE.Vector4(...op.lo, op.sk) }; const at = { pk: new THREE.BufferAttribute(D.poz, 4, true), nn: new THREE.BufferAttribute(D.nor, 4, true), uv: new THREE.BufferAttribute(D.uv, 2, true), ki: new THREE.BufferAttribute(D.ki, 4), kw: new THREE.BufferAttribute(D.kw, 4, true) };
    const im = new Float32Array(op.nv); D.mw.forEach((w, i) => { im[w] = i + 1; }); at.im = new THREE.BufferAttribute(im, 1); { const ile = D.mw.length * 6, h = Math.ceil(ile / 192), t = new Float32Array(192 * h * 4); for (let i = 0; i < ile; i++) for (let a = 0; a < 3; a++) t[i * 4 + a] = D.md[i * 3 + a] / 20000; this.morf = { value: new THREE.DataTexture(t, 192, h, THREE.RGBAFormat, THREE.FloatType) }; this.morf.value.needsUpdate = true; }
    const ix = [0, 1, 2, 3].map((l) => new THREE.BufferAttribute(D['i' + l], 1)); this.L = [[], [], [], []]; this.siatka = (l) => { const g = new THREE.InstancedBufferGeometry(); for (const k in at) if (k !== 'im' || l === 0) g.setAttribute(k, at[k]); g.setAttribute('position', at.pk); g.setIndex(ix[l]); const w = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iW', w); g.instanceCount = 0; return { g, w, n: 0 }; };
  }
  async ostra() { if (this.ost) return; this.ost = true; try { this.mapa2.value = await obraz(BAZA + this.n + '.webp', true, 8); } catch { this.ost = false; } }      // pełna tekstura dla rozmówcy
}
// Mały palec ma własny staw 3 cm bliżej nadgarstka niż środkowy, a dzieli z nim kości: przy zaciśniętej dłoni jego koniec by się oderwał, więc idzie za kością „palce”.
function malyPalec(D, op, bud) {
  const I = Object.fromEntries(op.kosci.map((k, i) => [k[0], i])), r = new THREE.Vector3(); for (const B of bud.B) { const s = B.s, K = bud.p0[I['konce' + s]], P = bud.p0[I['palce' + s]], f = K.clone().sub(P), pip = f.length(); f.normalize(); const w = r.copy(bud.p0[I['wsk' + s]]).sub(P).dot(B.osZg), ko = I['konce' + s], pa = I['palce' + s];
    for (let v = 0; v < op.nv; v++) for (let j = 0; j < 4; j++) { if (D.ki[v * 4 + j] !== ko) continue; r.set(D.poz[v * 4], D.poz[v * 4 + 1], D.poz[v * 4 + 2]).multiplyScalar(op.sk); r.x += op.lo[0] - K.x; r.y += op.lo[1] - K.y; r.z += op.lo[2] - K.z; const a = r.dot(f) / pip * 2.8, b = -r.dot(B.osZg) / w * 2.39; if (b > (a < 1.4 ? 2.75 : 3.4) && a < 1.8) D.ki[v * 4 + j] = pa; } }
}
export class Tlum {
  // material({uni, dal, gr}) → materiał sceny (gr: numer grupy, np. arkusza miasta z własnym światłem); progi = odległości przejścia na prostszą siatkę
  constructor(material, { progi = [4.5, 14, 38], cien = null, maks = 2 } = {}) { this.mf = material; this.progi = progi; this.mk = cien; this.maks = maks; this.g = new THREE.Group(); this.gc = new THREE.Group(); this.P = {}; this.osoby = []; this.d = new Float32Array(SZER * MAX * 4); this.t = new THREE.DataTexture(this.d, SZER, MAX, THREE.RGBAFormat, THREE.FloatType); this.t.needsUpdate = true; this.kosci = { value: this.t }; }
  async wczytaj(n, duze) { if (this.P[n]) return this.P[n]; const p = await Postac.wczytaj(n, duze); return this.P[n] ||= p; }
  siatka(p, i, gr) { const L = p.L[i]; if (L[gr]) return L[gr]; const l = L[gr] = p.siatka(i), uni = { uKosci: this.kosci, uMorf: p.morf, uRoz: p.roz, uSkora: i ? p.mapa : p.mapa2, uNorma: p.norma, uZnorm: { value: i < 2 ? 1 : 0 } }; l.m = new THREE.Mesh(l.g, this.mf({ uni, dal: i, gr })); if (!i) l.m.material.defines = { ...l.m.material.defines, MIMIKA: 1 }; l.m.frustumCulled = false; l.m.renderOrder = 2; this.g.add(l.m); if (this.mk) { l.c = new THREE.Mesh(l.g, p.mc ||= this.mk({ uni })); l.c.frustumCulled = false; this.gc.add(l.c); } return l; }
  // osoba: {p: Postac, c: Cialo, kol: [góra, dół, włosy], widac, od: odległość od oka, gr: grupa}
  zapisz() {
    const kazda = (f) => { for (const k in this.P) for (const L of this.P[k].L) for (const l of L) if (l) f(l); }; kazda((l) => { l.n = 0; }); let w = 0, pierwsze = 0; const S = SZER * 4, d = this.d, L = this.osoby.filter((o) => o.widac).sort((a, b) => a.od - b.od); for (const o of L) { if (w >= MAX) break; let q = o.c.zapisz(d, w * S); for (const c of o.kol) for (let i = 0; i < 4; i++) d[q++] = c[i]; for (let i = 0; i < 6; i++) d[q++] = o.c.morf[i]; q += 2; o.c.miejsce(d, q);
      let l = o.od < this.progi[0] ? 0 : o.od < this.progi[1] ? 1 : o.od < this.progi[2] ? 2 : 3; if (l === 0 && pierwsze++ >= this.maks) l = 1; o.lod = l; const g = this.siatka(o.p, l, o.gr || 0); g.w.array[g.n++] = w; w++; }
    kazda((l) => { l.g.instanceCount = l.n; l.m.visible = l.n > 0; if (l.c) l.c.visible = l.n > 0; if (l.n) { l.w.clearUpdateRanges(); l.w.addUpdateRange(0, l.n); l.w.needsUpdate = true; } }); if (w) { this.t.clearUpdateRanges?.(); this.t.needsUpdate = true; } this.ile = w;
  }
}
// ubarwienie: zamiana koloru ubrań (barwa, siła) i włosy
export const barwy = (p, r) => { const w = p.op.wlosy, G = [[.75, .18, .15], [.16, .32, .55], [.86, .84, .78], [.20, .36, .24], [.78, .58, .22], [.30, .30, .33], [.55, .35, .52], [.30, .55, .58], [.88, .62, .56], [.12, .13, .17]], D = [[.20, .26, .40], [.13, .14, .17], [.48, .42, .32], [.30, .31, .33], [.34, .25, .19]], lin = (c) => c.map((x) => x ** 2.2), g = lin(G[Math.floor(r() * G.length)]), d = lin(D[Math.floor(r() * D.length)]), j = 0.8 + r() * 0.45; return [[...g, r() < 0.78 ? 0.92 : 0], [...d, r() < 0.5 ? 0.85 : 0], [w[0] * j, w[1] * j, w[2] * j, 1]]; };
