import * as THREE from 'three';
import { mat, KONIEC, SX, SZ, U } from './swiatlo.js';

// Prenzlau: podłoże, budynki, drzewa, latarnie, auta, łódki. Dane z assets/makieta (tworzą je skrypty w narzedzia/makieta).
const bin = async (u) => (await fetch(u)).arrayBuffer(), los = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const cienProsty = () => new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position / 40.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });

function podloze(b) {
  const [nv, ni] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, 8, nv * 4), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.slice(8 + nv * 8), 0, ni), 1));
  // klasy: 0 woda, 1 asfalt, 2 krawężnik, 3 chodnik, 4 ścieżka, 5 boisko, 6 plac zabaw, 7 kwiaty, 8 plaża, 9 opaska, 10 las, 11 szuwary, 12 ogródki, 13 ogród, 14 park, 15 łąka, 16 przemysł, 17 podwórze, 18 trawa, 19 brzeg
  const KOL = [[.08, .22, .24], [.205, .21, .22], [.56, .55, .52], [.50, .475, .44], [.56, .48, .36], [.46, .27, .21], [.74, .63, .44], [.62, .30, .40], [.80, .71, .52], [.44, .42, .38], [.20, .245, .13], [.40, .40, .23], [.345, .385, .205], [.345, .405, .215], [.35, .415, .21], [.42, .445, .24], [.43, .42, .39], [.45, .43, .36], [.37, .42, .22], [.33, .28, .20]];
  const m = mat({ uni: { uKol: { value: KOL.map((c) => new THREE.Vector3(...c)) } },
    v: 'attribute vec4 pk; flat varying float vKl; void main(){ vKl = pk.w; rzut(pk.xyz / 40.0); }',
    f: `flat varying float vKl; uniform vec3 uKol[20];
      void main(){
        int k = int(vKl + 0.5); vec2 p = vM.xz, uv = naMape(p); vec3 mp = texture2D(uMapa, uv).rgb; float ao = texture2D(uNiebo, uv).r; ao = mix(0.16, 1.0, ao * ao); vec3 oko = normalize(vOko - vM); vec4 s1 = texture2D(uSzum, p * 0.031), s2 = texture2D(uSzum, p * 0.21); vec3 lampy = LAMPA * mp.g * uNoc * 2.6; float od = distance(vOko, vM);
        if (k == 0) {      // woda: głębia od brzegu, zmarszczki, odbicie nieba i Słońca
          float br = max(mp.r * 255.0 - 128.0, 0.0) * 0.5; float g = 1.0 - exp(-br * 0.075); vec3 dno = mix(vec3(0.105, 0.115, 0.058), vec3(0.010, 0.040, 0.048), g);
          vec2 w1 = texture2D(uSzum, p * 0.018 + vec2(uCzas * 0.006, uCzas * 0.004)).rb - 0.5, w2 = texture2D(uSzum, p * 0.071 - vec2(uCzas * 0.011, -uCzas * 0.007)).br - 0.5; float fala = 0.05 + 0.10 * smoothstep(0.0, 30.0, br); vec3 n = normalize(vec3((w1.x + w2.x * 0.7) * fala, 1.0, (w1.y + w2.y * 0.7) * fala));
          float sl = cien(vM, vec3(0.0, 1.0, 0.0)), nv = max(dot(n, oko), 0.0), fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 r = reflect(-oko, n), od2 = niebo(r); float brzeg = smoothstep(26.0, 3.0, br) * smoothstep(0.75, 0.15, r.y); od2 = mix(od2, (uNieb * 0.22 + uSlK * 0.05) * vec3(0.32, 0.42, 0.18), brzeg * 0.75);
          vec3 c = dno * (uSlK * max(uSl.y, 0.0) * mix(0.35, 1.0, sl) + uNieb) * mix(ao, 1.0, 0.4); c = mix(c, od2, fr * 0.95 + 0.03); float bl = max(dot(r, uSl), 0.0); c += uSlK * (pow(bl, 420.0) * 7.0 + pow(bl, 40.0) * 0.10) * sl; c += lampy * 0.35 * (0.6 + w2.x * 2.0); c = mix(c, c + (uNieb + uSlK * 0.3 * sl) * 0.16, smoothstep(1.4, 0.2, br + s2.r * 1.1)); gl_FragColor = wyjscie(c);
        } else {
          vec3 a = uKol[k]; float ziel = (k >= 10 && k <= 15 || k == 18) ? 1.0 : 0.0, n1 = mp.b - 0.5, n2 = s1.r - 0.5, n3 = s2.a - 0.5;
          if (k == 9 || k == 17) { float t = smoothstep(0.42, 0.56, s1.b + n1 * 0.7); a = mix(a, uKol[18] * 0.95, t * (k == 9 ? 0.45 : 0.75)); ziel = t * 0.7; }
          a = mix(a, a * vec3(1.22, 1.06, 0.72), ziel * clamp(n1 * 1.6 + n2, 0.0, 1.0)); a = mix(a, a * vec3(0.70, 0.82, 0.66), ziel * clamp(-n1 * 1.6 - n2, 0.0, 1.0)); a *= 1.0 + n3 * mix(0.13, 0.42, ziel) * smoothstep(900.0, 150.0, od) + n2 * 0.10;
          if (k == 14 || k == 18) a *= 1.0 + 0.045 * sign(sin(dot(p, vec2(0.83, 0.55)) * 1.55)) * smoothstep(500.0, 120.0, od) * smoothstep(0.1, -0.1, n1);      // koszona trawa
          if (k == 1) a *= 0.93 + 0.20 * smoothstep(0.45, 0.70, s1.b); if (k == 3) { vec2 q = abs(fract(p * 0.8) - 0.5); a *= 1.0 - 0.16 * smoothstep(0.44, 0.49, max(q.x, q.y)) * smoothstep(260.0, 60.0, od); } if (k == 12) { float gr = sin(dot(p, vec2(0.52, -0.85)) * 1.9); a = mix(a, vec3(0.30, 0.22, 0.13), smoothstep(0.1, 0.5, gr) * 0.55 * smoothstep(0.45, 0.6, s1.r)); }
          vec3 n = normalize(cross(dFdx(vM), dFdy(vM))); if (dot(n, oko) < 0.0) n = -n; if (k == 19) ao *= 0.7; float sl = cien(vM, k == 19 ? n : vec3(0.0, 1.0, 0.0)); gl_FragColor = wyjscie(lin(a) * swiatlo(n, ao, sl, lampy));
        }
        ${KONIEC}
      }` });
  g.setAttribute('pk', g.attributes.position); const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
}

const OKNA = `
  // okno klasyczne w polu (przęsło × piętro): rama, szyba, parapet; zwraca (szyba, rama, cień wnęki)
  float pas(float x, float a, float b, float w){ return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }`;
function bryly(b) {
  const [nv, ni] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(), o1 = 8, o2 = o1 + nv * 8, o3 = o2 + nv * 4, o4 = o3 + nv * 4, o5 = o4 + nv * 4;
  g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, o1, nv * 4), 4)); g.setAttribute('pk', g.attributes.position); g.setAttribute('uv2', new THREE.BufferAttribute(new Int16Array(b, o2, nv * 2), 2)); g.setAttribute('nm', new THREE.BufferAttribute(new Int8Array(b, o3, nv * 4), 4)); g.setAttribute('kol', new THREE.BufferAttribute(new Uint8Array(b, o4, nv * 4), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o5, ni), 1));
  const m = mat({ v: `attribute vec4 pk, nm, kol; attribute vec2 uv2; flat varying vec3 vN; flat varying vec2 vMS; varying vec3 vKo; varying vec3 vUH;
      void main(){ vN = nm.xyz / 127.0; vMS = vec2(nm.w, kol.w); vKo = kol.xyz / 255.0; vUH = vec3(uv2 / 128.0, pk.w / 40.0); rzut(pk.xyz / 40.0); }`,
    f: `flat varying vec3 vN; flat varying vec2 vMS; varying vec3 vKo; varying vec3 vUH; ${OKNA}
      float h1(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){
        vec3 n = normalize(vN), oko = normalize(vOko - vM), a = lin(vKo); a = mix(vec3(dot(a, vec3(0.30, 0.55, 0.15))), a, 0.84); int k = int(vMS.x + 0.5); float od = distance(vOko, vM), h = vUH.z, poz = 1.0 - smoothstep(0.25, 0.75, n.y), wzd = dot(vM.xz, vec2(-n.z, n.x)), blysk = 0.0; vec3 swieci = vec3(0.0); float bl = smoothstep(420.0, 90.0, od);
        vec4 s = texture2D(uSzum, mix(vM.xz, vec2(wzd, vM.y), poz) * 0.043 + vMS.y * 0.37), d = texture2D(uSzum, mix(vM.xz, vec2(wzd, vM.y), poz) * 0.33);
        float ao = mix(texture2D(uNiebo, naMape(vM.xz + n.xz * 2.2)).r, 1.0, clamp(h / 16.0, 0.0, 1.0)); ao = mix(1.0, ao, poz * 0.8 + 0.2); float lam = texture2D(uMapa, naMape(vM.xz + n.xz * 3.0)).g;
        a *= 0.90 + 0.20 * s.r;
        if (k == 3 || k == 4) { a *= 0.80 + 0.42 * s.b; float c = vM.y * 5.2, w = fwidth(c); float fu = pas(fract(c), 0.0, 0.16, 0.05) * smoothstep(0.55, 0.2, w); a = mix(a, a * 1.35 + 0.02, fu * 0.5 * poz); }
        if (k == 5) { vec4 q = texture2D(uSzum, mix(vM.xz, vec2(wzd, vM.y), poz) * 0.105); a *= 0.62 + 0.75 * d.r; a = mix(a * 0.55, a, smoothstep(0.03, 0.16, q.g)); a = mix(a, a * vec3(1.18, 0.86, 0.70), smoothstep(0.55, 0.7, q.b) * 0.6); }
        if (k == 6) { vec2 t = vUH.xy * vec2(3.6, 2.9), w = fwidth(t); float r1 = 0.5 + 0.5 * sin(t.y * 6.283), r2 = 0.5 + 0.5 * sin(t.x * 6.283); a *= mix(1.0, 0.66 + 0.46 * r1, smoothstep(0.6, 0.15, w.y)) * mix(1.0, 0.86 + 0.22 * r2, smoothstep(0.6, 0.15, w.x)); a *= 0.74 + 0.5 * s.b; a = mix(a, a * vec3(0.62, 0.70, 0.50), smoothstep(0.58, 0.80, s.r) * 0.5); }
        if (k == 7) { a *= 0.78 + 0.42 * s.r; vec2 q = abs(fract(vM.xz * 0.16) - 0.5); a *= 1.0 - 0.12 * smoothstep(0.47, 0.495, max(q.x, q.y)) * bl; }
        if (k == 8) { float t = vUH.x * 1.6 + wzd * poz, w = fwidth(t); a *= 1.0 - 0.28 * pas(fract(t), 0.0, 0.10, 0.03) * smoothstep(0.5, 0.15, w); blysk = 0.35; }
        if (k == 13) a *= 0.72 + 0.5 * texture2D(uSzum, vec2(vM.x * 0.9, vM.z * 0.9 + vM.y)).a;
        if (k == 11) { a = vec3(0.012, 0.016, 0.022); blysk = 1.0; swieci = LAMPA * 0.55 * step(0.45, h1(vec3(floor(vM * 0.21)) + vMS.y)) * uOkna * 0.75; }
        if (k == 14) { a = vec3(0.90, 0.58, 0.16); blysk = 1.0; }
        if (k <= 3 && k != 1 || k == 9 || k == 10) {
          vec2 q = vUH.xy, f = fract(q), id = floor(q), w = fwidth(q); vec4 o = k == 2 ? vec4(0.20, 0.80, 0.30, 0.80) : k == 9 ? vec4(0.06, 0.94, 0.52, 0.86) : k == 10 ? vec4(0.07, 0.93, 0.08, 0.80) : vec4(0.31, 0.69, 0.27, 0.79); float na = step(0.0, q.y);
          float st = h1(vec3(id, vMS.y)); if (k == 0 && vMS.y > 150.0) { o.xy = vec2(0.24, 0.76); }
          vec2 ww = max(w * 0.6, vec2(0.012)); float ok = pas(f.x, o.x, o.y, ww.x) * pas(f.y, o.z, o.w, ww.y) * na, sz = pas(f.x, o.x + 0.045, o.y - 0.045, ww.x) * pas(f.y, o.z + 0.04, o.w - 0.04, ww.y) * na; float sr = pas(f.x, 0.49, 0.51, ww.x * 0.8) + (k == 2 ? 0.0 : pas(f.y, o.w - 0.20, o.w - 0.165, ww.y * 0.8)); if (k == 9) sr = pas(fract(f.x * 4.0), 0.0, 0.10, ww.x * 3.0); sz *= 1.0 - clamp(sr, 0.0, 1.0) * 0.85 * smoothstep(0.10, 0.03, w.x);
          float obw = k == 0 ? pas(f.x, o.x - 0.05, o.y + 0.05, ww.x) * pas(f.y, o.z - 0.05, o.w + 0.05, ww.y) * na : 0.0; a = mix(a, a * 1.12 + 0.03, obw * (1.0 - ok) * 0.7); a *= 1.0 - 0.35 * pas(f.x, o.x - 0.04, o.y + 0.04, ww.x) * pas(f.y, o.z - 0.075, o.z - 0.03, ww.y) * na;      // parapet z cieniem
          vec3 rama = k == 3 ? vec3(0.62, 0.58, 0.50) : vec3(0.72, 0.71, 0.67); a = mix(a, rama, ok * (1.0 - sz)); vec3 szy = mix(vec3(0.020, 0.028, 0.036), vec3(0.17, 0.16, 0.14), step(0.62, h1(vec3(id.yx, vMS.y + 7.0))) * 0.55 * smoothstep(o.z, o.w, f.y)); a = mix(a, szy, sz); blysk = sz; a *= 1.0 - 0.45 * sz * smoothstep(o.w - 0.14, o.w - 0.03, f.y);
          float pali = step(st, uOkna * (k == 9 ? 0.35 : k == 10 ? 1.3 : 0.85)); vec3 bar = mix(vec3(1.0, 0.44, 0.13), vec3(1.0, 0.66, 0.34), h1(vec3(id, vMS.y + 3.0))); if (h1(vec3(id, vMS.y + 11.0)) > 0.94) bar = vec3(0.45, 0.62, 1.0); swieci = bar * sz * pali * (0.55 + 0.75 * h1(vec3(id.yx, vMS.y + 5.0))) * 0.95 * (0.75 + 0.35 * f.y);
          if (k != 2) a *= 1.0 - 0.10 * pas(fract(q.y), 0.0, 0.03, w.y + 0.01) * na;
          a *= mix(0.74, 1.0, smoothstep(0.0, 1.1, h));      // cokół
        }
        a *= 1.0 - 0.22 * poz * smoothstep(0.52, 0.75, s.b) * smoothstep(6.0, 0.0, h);
        float sl = cien(vM, n); vec3 L = swiatlo(n, ao, sl, LAMPA * lam * uNoc * 1.5 * exp(-max(h - 1.0, 0.0) * 0.16)); vec3 c = a * L + swieci;
        if (blysk > 0.0) { float fr = 0.05 + 0.95 * pow(1.0 - max(dot(n, oko), 0.0), 5.0); vec3 r = reflect(-oko, n); c += (niebo(r) * mix(0.35, 1.0, smoothstep(-0.1, 0.3, r.y)) * ao * (k == 14 ? 0.5 : fr) + uSlK * pow(max(dot(r, uSl), 0.0), k == 8 ? 24.0 : 160.0) * sl * (k == 8 ? 0.10 : 0.9)) * blysk; }
        gl_FragColor = wyjscie(c); ${KONIEC}
      }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
}

// --- drzewa: trzy poziomy szczegółu, przydzielane po odległości od oczu
function korona(poz, ziarno) {
  const g = new THREE.IcosahedronGeometry(1, poz), P = g.attributes.position, r = los(ziarno), F = Array.from({ length: 5 }, () => [r() * 6, r() * 6, r() * 6, 1.4 + r() * 2.2]), poprzez = new Map(), n = P.count, W = [], v = new THREE.Vector3();
  const wyg = (x, y, z) => { let s = 0; for (const [a, b, c, f] of F) s += Math.sin(x * f * 1.7 + a) * Math.sin(y * f * 1.9 + b) * Math.sin(z * f * 1.8 + c); return 1 + s * 0.17; };
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).normalize(); const k = wyg(v.x, v.y, v.z) * (poz > 1 ? 1 + 0.10 * Math.sin(v.x * 7 + ziarno) * Math.sin(v.y * 8 + 1) * Math.sin(v.z * 7.5) : 1); v.multiplyScalar(k); W.push([v.x, v.y, v.z]); }
  const N = W.map(() => new THREE.Vector3()), kl = (p) => p.map((x) => x.toFixed(3)).join(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < n; i += 3) { a.set(...W[i]); b.set(...W[i + 1]).sub(a); c.set(...W[i + 2]).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const q = kl(W[i + j]); if (!poprzez.has(q)) poprzez.set(q, new THREE.Vector3()); poprzez.get(q).add(b); } } for (let i = 0; i < n; i++) N[i].copy(poprzez.get(kl(W[i]))).normalize();
  const idx = [], pos = [], nor = [], mapa = new Map(); for (let i = 0; i < n; i++) { const q = kl(W[i]); let j = mapa.get(q); if (j === undefined) { j = pos.length / 4; mapa.set(q, j); pos.push(...W[i], 1); nor.push(N[i].x, N[i].y, N[i].z); } idx.push(j); }
  const bok = poz > 1 ? 6 : 3, o = pos.length / 4; for (let i = 0; i <= bok; i++) for (const y of [0, 1]) { const t = i / bok * 6.2832; pos.push(Math.cos(t), y, Math.sin(t), 0); nor.push(Math.cos(t), 0, Math.sin(t)); } for (let i = 0; i < bok; i++) { const q = o + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 4)); G.setAttribute('pk', G.attributes.position); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setIndex(idx); return G;
}
const DRZ_V = `attribute vec4 pk, iP, iQ;
  // iP: x, y, z, wysokość; iQ: promień, gatunek, ziarno, obrót. Gatunki: 0 kuliste, 1 wysokie, 2 topola, 3 iglaste, 4 krzew, 5 wierzba
  vec3 drzewo(out vec3 n){ float c = cos(iQ.w), s = sin(iQ.w), h = iP.w, r = iQ.x, g = iQ.y; vec3 p = pk.xyz; n = normal; float dol = g > 3.5 && g < 4.5 ? 0.0 : g > 2.5 && g < 3.5 ? 0.10 : g > 1.5 && g < 2.5 ? 0.08 : g > 4.5 ? 0.12 : 0.26;
    if (pk.w > 0.5) { float hy = h * (1.0 - dol) * 0.5; float u = p.y; if (g > 2.5 && g < 3.5) { p.xz *= clamp(0.62 - u * 0.62, 0.03, 1.2) * 1.15; n.y += 0.5; } else if (g < 0.5) p.xz *= 1.0 - 0.12 * u; else if (g > 4.5) p.xz *= 1.12 - 0.25 * u; p = vec3(p.x * r, h * dol + hy + u * hy, p.z * r); n = normalize(vec3(n.x / r, n.y / hy, n.z / r)); } else p = vec3(p.x * 0.022 * h, p.y * h * 0.5, p.z * 0.022 * h);
    p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; return p + iP.xyz; }`;
export class Drzewa {
  constructor(D) {
    this.D = D; const n = D.length; this.poz = new Float32Array(n * 4); this.dan = new Float32Array(n * 4); const r = los(77); D.forEach((d, i) => { this.poz.set([d[0], d[1], d[2], d[3]], i * 4); this.dan.set([d[4], d[5], d[6] / 255, r() * 6.283], i * 4); });
    this.g = new THREE.Group(); this.L = [[korona(3, 5), 420], [korona(1, 9), n], [korona(0, 3), n]].map(([G, m]) => { for (const k of ['iP', 'iQ']) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4).setUsage(THREE.DynamicDrawUsage)); return { G, m, ile: 0 }; });
    this.mat = mat({ v: `${DRZ_V} varying vec3 vN; varying vec4 vI; varying float vW; void main(){ vec3 n; vec3 p = drzewo(n); vN = n; vI = vec4(iQ.y, iQ.z, iP.w, pk.w); vW = p.y - iP.y; rzut(p); }`,
      f: `varying vec3 vN; varying vec4 vI; varying float vW;
        void main(){
          vec3 n = normalize(vN), oko = normalize(vOko - vM); float g = vI.x, s = vI.y; vec3 an = abs(n); vec2 lu = an.y > max(an.x, an.z) ? vM.xz : an.x > an.z ? vM.zy : vM.xy; vec4 l1 = texture2D(uSzum, lu * 0.115 + s), l2 = texture2D(uSzum, lu * 0.33 + s * 3.0); float od = distance(vOko, vM), bl = smoothstep(700.0, 100.0, od), al = 1.0; vec3 a;
          if (vI.w > 0.5) {
            a = g > 2.5 && g < 3.5 ? vec3(0.030, 0.066, 0.034) : mix(vec3(0.062, 0.105, 0.030), vec3(0.128, 0.165, 0.050), s); if (g < 0.5 && s > 0.955) a = vec3(0.11, 0.045, 0.040); if (g > 4.5) a = vec3(0.140, 0.170, 0.078); if (g > 3.5 && g < 4.5) a *= 0.85;
            float li = (l1.r - 0.5) * 0.7 + (l2.a - 0.5) * 0.9 * bl + (smoothstep(0.0, 0.6, l1.g) - 0.6) * 0.32; a *= max(0.25, 1.0 + li); n = normalize(n + (vec3(l1.b, l2.r, l1.a) - 0.5) * 0.9); float sk = dot(normalize(vN), oko); al = smoothstep(0.02, 0.34, sk + (l2.a - 0.42) * 0.75 * bl + (1.0 - bl) * 0.25);
          } else a = vec3(0.13, 0.095, 0.065);
          float u = clamp(vW / vI.z, 0.0, 1.0), ao = mix(0.34, 1.0, smoothstep(0.1, 0.95, u)) * mix(texture2D(uNiebo, naMape(vM.xz)).r, 1.0, 0.45 + 0.5 * u); float sl = cien(vM, n), prz = pow(max(dot(-oko, uSl), 0.0), 3.0) * 0.5 + 0.12; vec3 L = swiatlo(n, ao, sl, LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc * 1.1 * exp(-vW * 0.10)); L += uSlK * vec3(0.8, 1.0, 0.35) * prz * mix(sl, 0.5, 0.3) * vI.w * u; gl_FragColor = vec4(a * L, al); ${KONIEC}
        }`, alphaToCoverage: true, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    for (const l of this.L) { l.mesh = new THREE.Mesh(l.G, this.mat); l.mesh.frustumCulled = false; this.g.add(l.mesh); }
    // cień: wszystkie drzewa, zawsze w tej samej postaci
    const C = korona(1, 9); C.setAttribute('iP', new THREE.InstancedBufferAttribute(this.poz, 4)); C.setAttribute('iQ', new THREE.InstancedBufferAttribute(this.dan, 4)); C.instanceCount = n; this.cien = new THREE.Mesh(C); this.matCien = new THREE.ShaderMaterial({ vertexShader: DRZ_V + 'void main(){ vec3 n; gl_Position = projectionMatrix * viewMatrix * vec4(drzewo(n), 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide }); this.ost = new THREE.Vector3(1e9, 0, 0); this.jakosc = 1;
  }
  // oko w metrach miasta; mm = ile metrów miasta mieści się w metrze pokoju (1000 przy skali 1:1000)
  rozdziel(oko, mm) {
    if (oko.distanceTo(this.ost) < 0.03 * mm && this.mm === mm) return; this.ost.copy(oko); this.mm = mm; const { poz, dan, L } = this, n = this.D.length, c = [0, 0, 0], b1 = (0.26 * mm) ** 2 * this.jakosc, b2 = (1.15 * mm) ** 2 * this.jakosc, A = L.map((l) => [l.G.attributes.iP.array, l.G.attributes.iQ.array]);
    for (let i = 0; i < n; i++) { const o = i * 4, d = (poz[o] - oko.x) ** 2 + (poz[o + 1] - oko.y) ** 2 + (poz[o + 2] - oko.z) ** 2, w = poz[o + 3], kr = dan[o + 1] === 4; let p = d < b1 * (w / 9) ** 2 ? 0 : kr || d > b2 * (w / 10) ** 2 ? 2 : 1; if (p === 0 && c[0] >= L[0].m) p = 1; const q = c[p]++ * 4, [P, Q] = A[p]; P[q] = poz[o]; P[q + 1] = poz[o + 1]; P[q + 2] = poz[o + 2]; P[q + 3] = w; Q[q] = dan[o]; Q[q + 1] = dan[o + 1]; Q[q + 2] = dan[o + 2]; Q[q + 3] = dan[o + 3]; }
    L.forEach((l, i) => { l.G.instanceCount = c[i]; l.mesh.visible = c[i] > 0; for (const k of ['iP', 'iQ']) { const a = l.G.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, c[i] * 4); a.needsUpdate = true; } }); this.ile = c;
  }
}

// --- drobne bryły: wspólny materiał, kształt z prostopadłościanów
function klocki(L) { const p = [], n = [], k = [], ix = []; for (const { s, o, c, z = [1, 1], t = 0 } of L) { const g = new THREE.BoxGeometry(...s), P = g.attributes.position, N = g.attributes.normal, b = p.length / 3; for (let i = 0; i < P.count; i++) { const gora = P.getY(i) > 0; p.push(P.getX(i) * (gora ? z[0] : 1) + o[0], P.getY(i) + o[1], P.getZ(i) * (gora ? z[1] : 1) + o[2]); n.push(N.getX(i), N.getY(i), N.getZ(i)); k.push(...c, t); } for (const i of g.index.array) ix.push(i + b); } const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('kol', new THREE.Float32BufferAttribute(k, 4)); G.setIndex(ix); return G; }
// t w kolorze: 0 zwykły, 1 lakier w kolorze egzemplarza, 2 szyba, 3 światło przednie, 4 tylne, 5 klosz latarni, 6 żagiel
let matD = null; const matDrobne = () => (matD ||= mat({ v: `attribute vec4 kol, iP, iQ; varying vec4 vK; varying vec3 vN; varying float vHh; void main(){ float c = cos(iP.w), s = sin(iP.w); vec3 p = position * iQ.w, n = normal; p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; vN = n; vK = kol; if (kol.w > 0.5 && kol.w < 1.5) vK.rgb = iQ.xyz; vHh = position.y; rzut(p + iP.xyz); }`,
  f: `varying vec4 vK; varying vec3 vN; varying float vHh; void main(){ vec3 n = normalize(vN), oko = normalize(vOko - vM), a = lin(vK.rgb), sw = vec3(0.0); int t = int(vK.w + 0.5); float sl = cien(vM, n), ao = mix(0.55, 1.0, clamp(vHh * 0.6, 0.0, 1.0)); if (t == 3) sw = vec3(1.0, 0.92, 0.75) * 4.0 * uNoc; if (t == 4) sw = vec3(1.0, 0.05, 0.02) * 2.2 * uNoc; if (t == 5) sw = vec3(1.0, 0.70, 0.38) * 5.0 * uNoc;
    vec3 c = a * swiatlo(n, ao, sl, LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc * 1.4) + sw; if (t == 1 || t == 2) { vec3 r = reflect(-oko, n); c += (niebo(r) * (0.05 + 0.95 * pow(1.0 - max(dot(n, oko), 0.0), 5.0)) + uSlK * pow(max(dot(r, uSl), 0.0), 60.0) * sl * 0.5); } if (t == 6) c += a * uSlK * max(-dot(n, uSl), 0.0) * 0.4; gl_FragColor = wyjscie(c); ${KONIEC} }` }));
const drobne = (G, P, Q) => { G.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); G.setAttribute('iQ', new THREE.InstancedBufferAttribute(Q, 4)); G.instanceCount = P.length / 4; const m = new THREE.Mesh(G, matDrobne()); m.frustumCulled = false; return m; };
export const matCienDrobne = () => new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 iP, iQ; void main(){ float c = cos(iP.w), s = sin(iP.w); vec3 p = position * iQ.w; p.xz = mat2(c, s, -s, c) * p.xz; gl_Position = projectionMatrix * viewMatrix * vec4(p + iP.xyz, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });
const autoG = () => klocki([{ s: [4.3, 0.75, 1.8], o: [0, 0.72, 0], c: [1, 1, 1], z: [0.97, 0.94], t: 1 }, { s: [2.4, 0.62, 1.62], o: [-0.2, 1.38, 0], c: [0.05, 0.06, 0.08], z: [0.72, 0.86], t: 2 }, { s: [1.65, 0.05, 1.36], o: [-0.2, 1.71, 0], c: [1, 1, 1], t: 1 }, { s: [3.5, 0.4, 1.7], o: [0, 0.22, 0], c: [0.05, 0.05, 0.05] }, { s: [0.06, 0.2, 1.4], o: [2.14, 0.78, 0], c: [0.9, 0.9, 0.85], t: 3 }, { s: [0.06, 0.18, 1.5], o: [-2.14, 0.82, 0], c: [0.5, 0.05, 0.04], t: 4 }]);
const LAKIER = [[.86, .87, .88], [.62, .64, .67], [.13, .14, .16], [.10, .20, .42], [.55, .07, .07], [.30, .32, .34], [.90, .90, .88], [.16, .27, .20], [.70, .55, .30]];

export class Miasto {
  static async wczytaj(kat) { const [a, b, p] = await Promise.all([bin(kat + 'podloze.bin'), bin(kat + 'bryly.bin'), (await fetch(kat + 'plan.json')).json()]); return new Miasto(a, b, p); }
  constructor(a, b, plan) {
    this.plan = plan; this.g = new THREE.Group(); this.grunt = podloze(a); this.dom = bryly(b); this.drz = new Drzewa(plan.drzewa); this.g.add(this.grunt, this.dom, this.drz.g); const r = los(4711), kol = () => LAKIER[Math.floor(r() * LAKIER.length)];
    const A = plan.auta, P = new Float32Array(A.length * 4), Q = new Float32Array(A.length * 4); A.forEach((x, i) => { P.set([x[0], x[1], x[2], x[3]], i * 4); Q.set([...kol(), 0.94 + r() * 0.14], i * 4); }); this.auta = drobne(klocki([{ s: [4.3, 0.75, 1.8], o: [0, 0.72, 0], c: [1, 1, 1], z: [0.97, 0.94], t: 1 }, { s: [2.4, 0.62, 1.62], o: [-0.2, 1.38, 0], c: [0.05, 0.06, 0.08], z: [0.72, 0.86], t: 2 }, { s: [1.65, 0.05, 1.36], o: [-0.2, 1.71, 0], c: [1, 1, 1], t: 1 }]), P, Q);
    const L = plan.latarnie, LP = new Float32Array(L.length * 4), LQ = new Float32Array(L.length * 4); L.forEach((x, i) => { LP.set([x[0], x[1], x[2], x[3]], i * 4); LQ.set([1, 1, 1, x[4] / 7.5], i * 4); }); this.lat = drobne(klocki([{ s: [0.16, 7.5, 0.16], o: [0, 3.75, 0], c: [0.30, 0.32, 0.33], z: [0.7, 0.7] }, { s: [1.6, 0.12, 0.14], o: [0.75, 7.5, 0], c: [0.30, 0.32, 0.33] }, { s: [0.75, 0.16, 0.34], o: [1.45, 7.42, 0], c: [0.92, 0.88, 0.78], t: 5 }]), LP, LQ);
    { const Z = plan.znaki, n = Z.length, p = new Float32Array(n * 4), w = new Float32Array(n * 2), G = new THREE.InstancedBufferGeometry(); Z.forEach((z, i) => { p.set([z[0], z[1], z[2], z[3]], i * 4); w.set([z[4], z[5]], i * 2); }); G.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4)); G.setAttribute('iW', new THREE.InstancedBufferAttribute(w, 2)); G.instanceCount = n; this.znaki = new THREE.Mesh(G, mat({ v: 'attribute vec4 iP; attribute vec2 iW; void main(){ float c = cos(iP.w), s = sin(iP.w); vec2 q = position.xz * iW; rzut(vec3(iP.x + q.x * c - q.y * s, iP.y, iP.z + q.x * s + q.y * c)); }', f: `void main(){ vec3 n = vec3(0.0, 1.0, 0.0); vec3 mp = texture2D(uMapa, naMape(vM.xz)).rgb; gl_FragColor = wyjscie(vec3(0.60, 0.60, 0.57) * (0.75 + 0.4 * texture2D(uSzum, vM.xz * 0.3).a) * swiatlo(n, 0.8, cien(vM, n), LAMPA * mp.g * uNoc * 2.6)); ${KONIEC} }`, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide })); this.znaki.frustumCulled = false; this.g.add(this.znaki); }
    // łódki przy pomostach i żaglówki na jeziorze
    const B = plan.lodzie, zag = plan.jezioro.filter((_, i) => i % 45 === 7).slice(0, 8), BP = new Float32Array(B.length * 4), BQ = new Float32Array(B.length * 4); B.forEach((x, i) => { BP.set([x[0], 14.0, x[1], x[2]], i * 4); BQ.set([...(r() < 0.6 ? [0.92, 0.92, 0.90] : kol()), 0.8 + r() * 0.5], i * 4); }); const kad = [{ s: [5.4, 0.8, 1.7], o: [0, 0.3, 0], c: [1, 1, 1], z: [1.12, 1.15], t: 1 }, { s: [4.6, 0.08, 1.4], o: [0, 0.72, 0], c: [0.55, 0.38, 0.22] }]; this.lodki = drobne(klocki([...kad, { s: [1.3, 0.6, 1.2], o: [0.4, 1.0, 0], c: [0.85, 0.86, 0.86], z: [0.8, 0.8] }]), BP, BQ);
    this.zag = zag.map((p, i) => ({ x: p[0], z: p[1], k: i * 1.3, r: 9 + (i % 3) * 5, v: 0.035 + 0.01 * (i % 4) })); this.zP = new Float32Array(zag.length * 4); const zQ = new Float32Array(zag.length * 4); zag.forEach((_, i) => zQ.set([0.94, 0.94, 0.92, 1.35], i * 4)); const Z = klocki([...kad, { s: [0.12, 7.6, 0.12], o: [0.4, 4.5, 0], c: [0.7, 0.7, 0.68] }, { s: [2.9, 6.4, 0.05], o: [-1.15, 4.6, 0], c: [0.96, 0.95, 0.91], z: [0.05, 1], t: 6 }, { s: [1.7, 5.2, 0.05], o: [1.35, 3.8, 0], c: [0.96, 0.95, 0.91], z: [0.06, 1], t: 6 }]); { const q = Z.attributes.position; for (let i = 0; i < q.count; i++) { if (Math.abs(q.getY(i) - 7.8) < 0.01) q.setX(i, 0.32); if (Math.abs(q.getY(i) - 6.4) < 0.01) q.setX(i, 0.5); } } this.zagle = drobne(Z, this.zP, zQ);
    // jadące auta
    this.jada = []; for (const t of plan.trasy) { const D = [0]; for (let i = 1; i < t.p.length; i++) D.push(D[i - 1] + Math.hypot(t.p[i][0] - t.p[i - 1][0], t.p[i][2] - t.p[i - 1][2])); const l = D[D.length - 1], ile = Math.max(1, Math.round(l / (t.g ? 85 : 260))); for (let i = 0; i < ile; i++) for (const s of t.g ? [1, -1] : [i % 2 ? 1 : -1]) this.jada.push({ p: t.p, D, l, u: (i + r() * 0.6) / ile * l, s, v: t.g ? 10.5 + r() * 2 : 6 + r() * 1.5, b: t.g ? 2.1 : 1.35, i: 0 }); }
    this.jP = new Float32Array(this.jada.length * 4); const jQ = new Float32Array(this.jada.length * 4); this.jada.forEach((j, i) => jQ.set([...kol(), 1.02], i * 4)); this.ruch = drobne(autoG(), this.jP, jQ); this.g.add(this.auta, this.lat, this.lodki, this.zagle, this.ruch);
    // trzcina przy brzegu
    const T = plan.trzcina, TP = new Float32Array(T.length * 4), TQ = new Float32Array(T.length * 4), tr = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.35 + 0.12 * i; tr.push({ s: [0.22, 1.7 + (i % 3) * 0.4, 0.05], o: [Math.cos(a) * q, 0.9, Math.sin(a) * q], c: [0.47 + 0.03 * (i % 3), 0.47, 0.20], z: [0.2, 1] }); } T.forEach((x, i) => { TP.set([x[0], 14, x[1], r() * 6.28], i * 4); TQ.set([1, 1, 1, 0.8 + r() * 0.7], i * 4); }); this.trz = drobne(klocki(tr), TP, TQ); this.g.add(this.trz);
    this.ptaki(); this.krok(0, 0);
  }
  ptaki() { const n = 26, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.45, 0, 0, -0.5, 1.15, 0, -0.1, 0, 0, -0.5, 0, 0, 0.45, -1.15, 0, -0.1], 3)); const s = new Float32Array(n * 4), r = los(31); for (let i = 0; i < n; i++) s.set([r() * 6.28, 24 + r() * 26, 58 + r() * 22, 0.8 + r() * 0.5], i * 4); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.pt = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, v: 'attribute vec4 iS; void main(){ float a = iS.x + uC * 0.16 * iS.w, f = sin(uC * 9.0 * iS.w + iS.x * 7.0) * step(0.0, sin(uC * 0.7 + iS.x * 3.0)); vec3 p = position * 1.5; p.y += abs(p.x) * f * 0.7; float c = cos(-a), s = sin(-a); p.xz = mat2(c, s, -s, c) * p.xz; rzut(p + vec3(cos(a) * iS.y + 10.0 + 30.0 * sin(uC * 0.05), iS.z + 26.0 + 5.0 * sin(uC * 0.3 + iS.x), sin(a) * iS.y - 135.0 + 24.0 * cos(uC * 0.043))); }'.replace('attribute vec4 iS;', 'attribute vec4 iS; uniform float uC;'), uni: { uC: U.uCzas }, f: `void main(){ gl_FragColor = wyjscie(vec3(0.05, 0.05, 0.06) * (uNieb + uSlK * 0.4)); ${KONIEC} }` })); this.pt.frustumCulled = false; this.g.add(this.pt); }
  krok(dt, t) {
    this.jada.forEach((j, i) => { j.u += j.v * dt * j.s; if (j.u > j.l) j.u -= j.l; if (j.u < 0) j.u += j.l; const { D, p } = j; while (j.i < D.length - 2 && D[j.i + 1] < j.u) j.i++; while (j.i > 0 && D[j.i] > j.u) j.i--; const a = p[j.i], b = p[j.i + 1], l = D[j.i + 1] - D[j.i] || 1, f = (j.u - D[j.i]) / l, dx = (b[0] - a[0]) / l * j.s, dz = (b[2] - a[2]) / l * j.s, cel = Math.atan2(dz, dx); j.k ??= cel; let d = cel - j.k; d -= Math.round(d / 6.28319) * 6.28319; j.k += d * Math.min(1, dt * 5 + (dt ? 0 : 1)); const kr = Math.min(1, Math.min(j.u, j.l - j.u) / 6), o = i * 4; this.jP[o] = a[0] + (b[0] - a[0]) * f - Math.sin(j.k) * j.b; this.jP[o + 1] = a[1] + (b[1] - a[1]) * f - (1 - kr) * 3; this.jP[o + 2] = a[2] + (b[2] - a[2]) * f + Math.cos(j.k) * j.b; this.jP[o + 3] = j.k; });
    this.zag.forEach((z, i) => { const a = z.k + t * z.v; this.zP.set([z.x + Math.cos(a) * z.r, 14.0 + Math.sin(t * 0.9 + i) * 0.06, z.z + Math.sin(a) * z.r, a + 1.5708], i * 4); }); this.ruch.geometry.attributes.iP.needsUpdate = true; this.zagle.geometry.attributes.iP.needsUpdate = true;
  }
}
