import * as THREE from 'three';
import { V, Q, clamp, rnd, Sprezyna } from './matma.js';

// Pokój czuje ciężkie kroki: stojące meble podskakują i chwieją się, luźny gruz podryguje, cały pokój drga o parę milimetrów.
// [kiwanie w radianach, częstotliwość, tłumienie, podskok]
const TYP = { Choinka: [0.055, 1.5, 0.07, 0.3], Wozek: [0.022, 2.4, 0.10, 0.5], Witryna: [0.004, 5, 0.14, 0.5], Regal_narozny: [0.004, 5.5, 0.14, 0.4], Kallax: [0.004, 6.5, 0.16, 0.6], Stol: [0.004, 6, 0.15, 0.8], Stolik_kawowy: [0.005, 6.5, 0.15, 0.9] }, INNE = [0.012, 5.5, 0.13, 1];
const _q = Q(), _p = V();

export class Drgania {
  constructor(pokoj) {
    this.P = pokoj; const M = new Map(); for (const k of pokoj.ciala) { if (k.mur || k.pole || k.rodzaj === 'stale' || /Kanapa|Dywan|Telewizor|Lampa/.test(k.nazwa)) continue; const g = M.get(k.nazwa) || M.set(k.nazwa, { L: [], c: V() }).get(k.nazwa); g.L.push(k); g.c.add(k.p0); }
    this.G = [...M].map(([n, g]) => { const t = TYP[n] || INNE; g.c.divideScalar(g.L.length).setY(0); return { ...g, t, x: new Sprezyna(0, t[1], t[2]), z: new Sprezyna(0, t[1] * 0.93, t[2]), y: 0, vy: 0, zyje: false }; });
    this.s = [9, 11, 8].map((f) => new Sprezyna(0, f, 0.16)); this.drga = false;
  }
  // p – miejsce tąpnięcia, k – siła 0–1
  uderz(p, k) {
    if (k < 0.03) return; for (const s of this.s) s.v += rnd(0.6, 1) * (Math.random() < 0.5 ? -1 : 1) * k * 0.15; this.drga = true;
    for (const g of this.G) { const w = k / (1 + 0.12 * g.c.distanceTo(p)), d = _p.copy(g.c).sub(p).setY(0).normalize(), om = 6.283 * g.t[1] * g.t[0] * w; g.x.v += (d.z + rnd(-0.6, 0.6)) * om; g.z.v += (-d.x + rnd(-0.6, 0.6)) * om; g.vy = Math.max(g.vy, 0.42 * w * g.t[3] * rnd(0.6, 1)); g.zyje = true; }
  }
  // luźne kawałki wokół stopy podskakują; najwyżej kilka naraz, żeby fizyka nie zwolniła
  podrzuc(p, k, ile = 9) { const P = this.P; if (P.sr > 3) return; let n = 0; const st = Math.floor(Math.random() * P.ciala.length); for (let i = 0; i < P.ciala.length && n < ile; i++) { const c = P.ciala[(i + st) % P.ciala.length]; if (!c.wolne || c.trzymany || c.ukryte || c.r > 0.42 || !c.rb) continue; const d = Math.hypot(c.p.x - p.x, c.p.z - p.z); if (d > 2.6) continue; const l = c.rb.linvel(); if (Math.abs(l.y) > 0.4) continue; c.rb.setLinvel({ x: l.x, y: l.y + k * rnd(0.5, 1.3) * (1 - d / 3.2), z: l.z }, true); c.rb.setAngvel({ x: rnd(-1.5, 1.5) * k, y: 0, z: rnd(-1.5, 1.5) * k }, true); n++; } }
  czysc() { for (const s of this.s) s.ustaw(0); this.P.g.position.set(0, 0, 0); for (const g of this.G) { g.x.ustaw(0); g.z.ustaw(0); g.y = g.vy = 0; g.zyje = false; } this.drga = false; }
  krok(dt) {
    if (this.drga) { const s = this.s; let e = 0; for (const q of s) { q.krok(dt, 0); e += Math.abs(q.x) + Math.abs(q.v) * 0.02; } if (e < 2e-5) { this.drga = false; this.P.g.position.set(0, 0, 0); } else this.P.g.position.set(s[0].x, s[1].x, s[2].x).clampLength(0, 0.005); }
    const D = this.P.poz; let zm = false; for (const g of this.G) {
      if (!g.zyje) continue; g.x.krok(dt, 0); g.z.krok(dt, 0); g.vy -= 9.8 * dt; g.y += g.vy * dt; if (g.y <= 0) { g.y = 0; g.vy = g.vy < -0.08 ? -g.vy * 0.35 : 0; } if (Math.abs(g.x.x) + Math.abs(g.z.x) + (Math.abs(g.x.v) + Math.abs(g.z.v)) * 0.03 < 2e-5 && !g.y) { g.x.ustaw(0); g.z.ustaw(0); g.zyje = false; }
      _q.set(g.x.x / 2, 0, g.z.x / 2, 1).normalize(); for (const k of g.L) { if (k.wolne) continue; const i = k.id * 8; _p.copy(k.p0).sub(g.c).applyQuaternion(_q).add(g.c); D[i] = _p.x; D[i + 1] = _p.y + g.y; D[i + 2] = _p.z; D[i + 4] = _q.x; D[i + 5] = _q.y; D[i + 6] = _q.z; D[i + 7] = _q.w; zm = true; }
    } if (zm) this.P.tex.needsUpdate = true;
  }
}

// Miękki cień pod stopami i tułowiem: osadza zwierzęta na ziemi także daleko w lesie, gdzie nie sięga mapa cieni.
export class Podstawy {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(8 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(8 * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('gdzie', this.a); g.setAttribute('jak', this.b); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -30, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 gdzie, jak; varying vec3 vU; varying float vM; void main(){ vec2 p = position.xz * jak.xy; float c = cos(gdzie.w), s = sin(gdzie.w); vec4 v = viewMatrix * vec4(gdzie.x + p.x * c + p.y * s, gdzie.y, gdzie.z - p.x * s + p.y * c, 1.0); vU = vec3(position.xz, jak.z); float d = 0.0135 * v.z; vM = exp(-d * d); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec3 vU; varying float vM; void main(){ float r = 1.0 - min(1.0, dot(vU.xy, vU.xy)); gl_FragColor = vec4(0.0, 0.0, 0.0, r * r * vU.z * vM); }' })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.visible = false; scene.add(this.m);
  }
  zacznij() { this.n = 0; }
  dodaj(x, y, z, yaw, sx, sz, moc) { if (moc < 0.02 || this.n >= 8) return; this.a.setXYZW(this.n, x, y, z, yaw); this.b.setXYZW(this.n++, sx, sz, moc, 0); }
  koniec() { this.m.geometry.instanceCount = this.n; this.m.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = this.n > 0; }
}
