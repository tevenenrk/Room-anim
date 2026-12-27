// Co już jest na zdjęciach: punkty co ~20 cm na powierzchni skanu. Pomarańczowe czekają na zdjęcie (na suficie rzadziej), po sfotografowaniu z bliska i na wprost znikają.
import * as THREE from 'three';
import { projZ } from './aparat.js';
import { wMeblu } from './uklad.js';
import { Glebia, siatkaGeo } from './glebia.js';

export class Pokrycie {
  constructor(room) {
    this.room = room; const M = room.scan.mesh, P = M.positions, I = M.indices, kom = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(); const B = 0.2, H = room.height;
    for (let t = 0; t < I.length; t += 3) {
      a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3); n.crossVectors(e.subVectors(b, a), c.clone().sub(a)); const A = n.length() / 2; if (A < 1e-6) continue; n.normalize(); const ile = Math.max(1, Math.min(400, Math.ceil(A / 0.008)));
      for (let k = 0; k < ile; k++) { let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, y = a.y + (b.y - a.y) * u + (c.y - a.y) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v; if (y > H - 0.12 && Math.abs(n.y) > 0.7) { const kl = `s${Math.round(x / 0.55)},${Math.round(z / 0.55)}`; if (!kom.has(kl)) kom.set(kl, [x, y, z, n.x, n.y, n.z]); continue; } if (y > H - 0.25) continue; const kl = `${Math.round(x / B)},${Math.round(y / B)},${Math.round(z / B)},${Math.abs(n.x) > 0.7 ? 1 : Math.abs(n.y) > 0.7 ? 2 : 3}`; if (!kom.has(kl)) kom.set(kl, [x, y, z, n.x, n.y, n.z]); }
    }
    this.p = [...kom.values()].slice(0, 9000); this.q = new Float32Array(this.p.length); this.mebel = this.p.map((p) => room.furniture.findIndex((f) => wMeblu(f, p[0], p[1], p[2], 0.08)));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p.flatMap((p) => [p[0], p[1], p[2]]), 3)); this.aq = new THREE.BufferAttribute(new Float32Array(this.p.length), 1); g.setAttribute('q', this.aq);
    this.pkt = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float q; varying float vq; uniform float t; void main(){ vq = q; vec4 m = modelViewMatrix * vec4(position, 1.0); m.z += 0.05; gl_Position = projectionMatrix * m; float s = q >= 1.0 ? 0.0 : mix(1.0, 0.55, q) * (0.9 + 0.1 * sin(t * 3.0 + position.x * 5.0)); gl_PointSize = clamp(0.03 * s * projectionMatrix[1][1] * 900.0 / gl_Position.w, 0.0, 40.0); if (q >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'varying float vq; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.08), vec3(0.45, 0.9, 0.35), vq), 0.85 * smoothstep(0.5, 0.36, r)); }' })); this.pkt.frustumCulled = false; this.pkt.renderOrder = 6;
    // niewidoczna siatka skanu: zasłania kropki za ścianą i za meblami, a przy zdjęciu służy do mapy głębi
    const sg = siatkaGeo(M); this.zasl = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 40 })); this.zasl.renderOrder = -5; this.zasl.frustumCulled = false; this.g = new THREE.Group(); this.g.add(this.zasl, this.pkt);
    this.sg = sg; this.ile = 0;
  }
  // po zdjęciu z danego miejsca: które punkty na nim widać (węższy kąt niż kamera, żeby nie liczyć brzegów)
  dodaj(renderer, m, fovH = 62) {
    const G = this.gl ||= new Glebia(renderer, this.sg), D = G.rysuj(m, projZ(fovH, G.W / G.H)).czytaj(), vp = G.vp.elements, px = m.elements[12], py = m.elements[13], pz = m.elements[14];
    this.p.forEach((p, i) => { if (this.q[i] >= 1) return; const [x, y, z] = p, w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < 0.15) return; const u = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w, v = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w; if (Math.abs(u) > 1 || Math.abs(v) > 1) return; if (w > D[Math.min(G.H - 1, ((v + 1) / 2 * G.H) | 0) * G.W + Math.min(G.W - 1, ((u + 1) / 2 * G.W) | 0)] + 0.08 + 0.04 * w) return; const dx = px - x, dy = py - y, dz = pz - z, od = Math.hypot(dx, dy, dz), wp = Math.abs(p[3] * dx + p[4] * dy + p[5] * dz) / od; this.q[i] = Math.min(1, this.q[i] + Math.min(1, 1.9 * wp / Math.max(0.6, od)) * (wp > 0.2 ? 1 : 0.3)); });
    this.licz();
  }
  licz() { let s = 0; for (let i = 0; i < this.q.length; i++) { this.aq.array[i] = this.q[i]; s += this.q[i]; } this.aq.needsUpdate = true; this.ile = this.q.length ? s / this.q.length : 0; }
  // meble, do których trzeba podejść bliżej
  braki() { const n = this.room.furniture.map(() => [0, 0]); this.mebel.forEach((f, i) => { if (f >= 0) { n[f][0] += this.q[i]; n[f][1]++; } }); return n.map(([s, c], i) => ({ f: this.room.furniture[i], q: c > 2 ? s / c : 1 })).filter((x) => x.q < 0.62).sort((a, b) => a.q - b.q); }
  koniec() { this.gl?.koniec(); this.pkt.geometry.dispose(); this.zasl.geometry.dispose(); }
}
