import * as THREE from 'three';
import { bin, MI } from './miasta.js';
import { ktory } from './arkusze.js';
import { mat, KONIEC } from './swiatlo.js';

// Ażurowe balustrady mostów i kładek: jedna płaszczyzna na odcinek, a pręty, kute kółka, siatkę i rury liczy shader. Z bliska widać każdy pręt, z daleka przechodzą w półprzezroczystą barwę, więc nic nie migocze.
// zapis odcinka: rodzaj, dolny punkt a (x, y, z), dolny punkt c, wysokość, metry od początku, wysokość, barwa, druga barwa
const W = 'attribute vec4 iu; attribute vec3 ka, kb; varying vec4 vU; varying vec3 vN, vA, vB; void main(){ vU = iu; vN = normal; vA = ka; vB = kb; rzut(position); }';
const F = `varying vec4 vU; varying vec3 vN, vA, vB;
  float pr(float x, float od, float r, float w){ float s = max(r, w * 0.5), d = abs(fract(x / od + 0.5) - 0.5) * od; return mix(smoothstep(s + w * 0.5, s - w * 0.5, d) * r / s, 2.0 * r / od, smoothstep(0.30, 0.75, w / od)); }      // pręty co "od", połowa grubości r; gdy piksel jest szerszy od odstępu, średnie krycie
  float ln(float y, float c, float r, float w){ float s = max(r, w * 0.5); return smoothstep(s + w * 0.5, s - w * 0.5, abs(y - c)) * r / s; }
  void main(){
    vec3 n = normalize(vN), oko = normalize(vOko - vM), a = vA; if (dot(n, oko) < 0.0) n = -n; float u = vU.x, y = vU.y, h = vU.z, wu = fwidth(u) + 1e-5, wy = fwidth(y) + 1e-5, k = 0.0; int t = int(vU.w + 0.5);
    if (t == 0 || t == 3) { k = max(pr(u, 0.13, 0.011, wu), ln(y, 0.07, 0.018, wy)); if (t == 3) { a = mod(floor(u / 1.5), 2.0) < 0.5 ? vA : vB; k = max(pr(u, 0.11, 0.024, wu), ln(y, 0.07, 0.02, wy)); } }
    else if (t == 1) { vec2 q = vec2((fract(u / 0.175 + 0.5) - 0.5) * 0.175, 0.0), g = vec2((fract(u / 0.0875) - 0.5) * 0.0875, 0.0); float w = max(wu, wy), o = 0.0; k = pr(u, 0.175, 0.010, wu); for (int i = 0; i < 2; i++) { float c = i == 0 ? 0.30 : 0.80; o = max(o, smoothstep(0.024 + w, 0.024 - w * 0.2, length(vec2(q.x, y - c)))); o = max(o, smoothstep(0.008 + w, 0.006, abs(length(vec2(abs(q.x) - 0.036, y - c - 0.045)) - 0.032))); } 
      for (int i = 0; i < 2; i++) { float c = i == 0 ? 0.095 : 0.985; o = max(o, smoothstep(0.007 + w, 0.005, abs(length(vec2(g.x, y - c)) - 0.034))); } k = max(k, o * smoothstep(0.09, 0.03, w)); k = max(k, max(max(ln(y, 0.045, 0.012, wy), ln(y, 0.145, 0.010, wy)), max(ln(y, 0.935, 0.010, wy), ln(y, 1.035, 0.012, wy)))); }
    else if (t == 2) { float d1 = u + y, d2 = u - y; k = max(pr(d1, 0.085, 0.0035, fwidth(d1)), pr(d2, 0.085, 0.0035, fwidth(d2))); }
    else if (t == 4) k = max(max(ln(y, h * 0.33, 0.020, wy), ln(y, h * 0.66, 0.020, wy)), ln(y, h - 0.03, 0.026, wy));
    else if (t == 5) { k = pr(u, 0.12, 0.010, wu) * step(y, h - 0.16); k = max(k, max(ln(y, 0.08, 0.024, wy), ln(y, h - 0.17, 0.022, wy))); }
    else if (t == 7) k = 0.24 + 0.4 * pow(1.0 - abs(dot(n, oko)), 3.0);
    else { k = pr(u, 0.10, 0.030, wu) * step(y, h - 0.20); k = max(k, max(ln(y, 0.06, 0.024, wy), ln(y, h - 0.17, 0.026, wy))); if (y > h - 0.30) a = mix(a, vec3(0.80, 0.81, 0.82), step(h - 0.21, y)); }
    if (k < 0.03) discard; a = lin(a); float sl = cien(vM, n); vec3 c = a * (swiatlo(n, 0.8, sl, LAMPA * texture2D(uMapa, naMape(vM.xz)).g * uNoc * 1.4)); gl_FragColor = vec4(wyjscie(c).rgb, clamp(k, 0.0, 1.0)); ${KONIEC} }`;
export class Azury {
  static async wczytaj(miasto) { return new Azury(JSON.parse(new TextDecoder().decode(await bin(MI.kat + 'azury.json'))).a, miasto); }
  constructor(L, miasto) {
    this.g = new THREE.Group(); const K = new Map(); for (const q of L) { const x = (q[1] + q[4]) / 2, z = (q[3] + q[6]) / 2, nr = Math.max(0, ktory(x, z)), k = nr + ':' + Math.round(x / 160) + ':' + Math.round(z / 160); if (!K.has(k)) K.set(k, { nr, L: [] }); K.get(k).L.push(q); } const M = [];
    for (const { nr, L: O } of K.values()) { const p = [], n = [], u = [], ka = [], kb = [], ix = []; for (const [t, ax, ay, az, cx, cy, cz, h, s, , ...k] of O) { const l = Math.hypot(cx - ax, cz - az) || 1, o = p.length / 3; for (const [x, y, z, a, b] of [[ax, ay, az, s, 0], [cx, cy, cz, s + l, 0], [cx, cy + h, cz, s + l, h], [ax, ay + h, az, s, h]]) { p.push(x, y, z); n.push(-(cz - az) / l, 0, (cx - ax) / l); u.push(a, b, h, t); ka.push(k[0], k[1], k[2]); kb.push(k[3], k[4], k[5]); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('iu', new THREE.Float32BufferAttribute(u, 4)); G.setAttribute('ka', new THREE.Float32BufferAttribute(ka, 3)); G.setAttribute('kb', new THREE.Float32BufferAttribute(kb, 3)); G.setIndex(ix); G.computeBoundingSphere();
      M[nr] ||= mat({ ark: miasto.L[nr].ark, side: THREE.DoubleSide, v: W, f: F, alphaToCoverage: true, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }); this.g.add(new THREE.Mesh(G, M[nr])); }
  }
}
