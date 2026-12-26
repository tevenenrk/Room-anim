import * as THREE from 'three';
import { V, rnd } from './matma.js';
import { Czastki } from './szum.js';

// Pył i okruchy: chmury z przełomów ścian, drobny gruz, kurz strząsany z sufitu, drobinki w słońcu.
const N = 260;
export class Pyl {
  constructor(scene) {
    this.cz = new Czastki(150, 24); scene.add(this.cz.points); this.k = Array.from({ length: N }, () => ({ z: 0, p: V(), v: V(), o: V(), w: V(), s: 0 })); this.i = 0;
    const g = new THREE.IcosahedronGeometry(1, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const h = Math.sin(a.getX(i) * 9.1 + a.getY(i) * 5.3 + a.getZ(i) * 7.7) * 0.28 + 0.9; a.setXYZ(i, a.getX(i) * h, a.getY(i) * h * 0.8, a.getZ(i) * h); } g.computeVertexNormals();
    this.m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), N); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.visible = false; scene.add(this.m); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = V(); this.jasno = 0.5; this.doDrobin = 0;
  }
  chmura(p, r = 0.4, ile = 3, v = V(), a = 0.5, kol = [0.80, 0.75, 0.66]) { const j = 0.72 + 0.28 * this.jasno; for (let i = 0; i < ile; i++) this.cz.dodaj({ x: p.x + rnd(-r, r) * 0.6, y: p.y + rnd(-r, r) * 0.6, z: p.z + rnd(-r, r) * 0.6, vx: v.x * rnd(0.2, 1) + rnd(-0.5, 0.5), vy: v.y * rnd(0.2, 1) + rnd(-0.1, 0.4), vz: v.z * rnd(0.2, 1) + rnd(-0.5, 0.5), life: rnd(1.1, 2.7), s: r * rnd(1.0, 1.9), typ: 2, r: kol[0] * j, g: kol[1] * j, b: kol[2] * j, a: a * rnd(0.6, 1), unos: -0.05, opor: 1.5, wzrost: 1.9, miota: 0.5 }); }
  okruchy(p, ile, v = V(), kol = 0, roz = 1.6, s = 0.016) { const K = [[0.86, 0.83, 0.77], [0.46, 0.25, 0.18], [0.55, 0.54, 0.51], [0.42, 0.30, 0.18]]; for (let i = 0; i < ile; i++) { const n = this.i, k = this.k[n]; this.i = (n + 1) % N; k.z = rnd(5, 9); k.p.set(p.x + rnd(-0.15, 0.15), p.y + rnd(-0.15, 0.15), p.z + rnd(-0.15, 0.15)); k.v.set(v.x * rnd(0.4, 1.3) + rnd(-roz, roz), v.y * rnd(0.4, 1.3) + rnd(-roz * 0.4, roz), v.z * rnd(0.4, 1.3) + rnd(-roz, roz)); k.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); k.s = s * rnd(0.4, 1.9); const c = K[Math.random() < 0.35 ? 0 : kol]; this.m.setColorAt(n, new THREE.Color(...c)); } this.m.instanceColor.needsUpdate = true; }
  // kurz i drobinki tynku sypiące się z sufitu
  sypnij(pokoj, sila) { for (let i = 0; i < 2 + sila * 5; i++) { const p = V(rnd(0.2, 3.2), pokoj.H - 0.03, rnd(-2.5, 2.8)); this.cz.dodaj({ x: p.x, y: p.y, z: p.z, vy: -0.25, life: rnd(1.5, 3), s: rnd(0.08, 0.2), typ: 2, r: 0.8, g: 0.77, b: 0.7, a: 0.16 + 0.12 * sila, unos: -0.35, opor: 0.8, wzrost: 2.5, miota: 0.2 }); if (Math.random() < sila) this.okruchy(p, 2, V(0, -0.2, 0), 0, 0.15, 0.006); } }
  krok(dt, skala, dzien) {
    this.jasno = 0.45 + 0.55 * dzien; if (dzien > 0.5 && (this.doDrobin -= dt) < 0) { this.doDrobin = 0.35; this.cz.dodaj({ x: rnd(0.5, 5.5), y: rnd(0.4, 2.6), z: rnd(-2.4, 2), life: rnd(4, 8), s: rnd(0.006, 0.013), typ: 3, r: 1, g: 0.9, b: 0.65, a: 0.55, unos: 0, opor: 0.2, miota: 0.12, vx: -0.05 }); }
    this.cz.update(dt, skala); let zyje = 0; for (let i = 0; i < N; i++) { const k = this.k[i]; if (k.z <= 0) { if (k.byl) { k.byl = false; this._m.makeScale(0, 0, 0); this.m.setMatrixAt(i, this._m); } else if (!k.init) { k.init = true; this._m.makeScale(0, 0, 0); this.m.setMatrixAt(i, this._m); } continue; } zyje++; k.byl = true; k.z -= dt; const y0 = k.s * 0.6; if (k.p.y > y0 || k.v.y > 0) { k.v.y -= 9.8 * dt; k.p.addScaledVector(k.v, dt); k.o.addScaledVector(k.w, dt); if (k.p.y <= y0) { k.p.y = y0; if (k.v.y < -0.8) { k.v.y *= -0.28; k.v.x *= 0.55; k.v.z *= 0.55; k.w.multiplyScalar(0.5); } else k.v.set(0, 0, 0); } } this._m.compose(k.p, this._q.setFromEuler(this._e.set(k.o.x, k.o.y, k.o.z)), this._s.setScalar(k.s * Math.min(1, k.z * 2))); this.m.setMatrixAt(i, this._m); }
    this.m.visible = zyje > 0; if (zyje || !this.zero) { this.m.instanceMatrix.needsUpdate = true; this.zero = !zyje; }
  }
  czysc() { this.cz.czysc(); for (const k of this.k) k.z = 0; }
}
