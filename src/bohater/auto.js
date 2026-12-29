import * as THREE from 'three';

// Auto bohatera: bryła liczona w kodzie (nadwozie, kabina ze słupkami, fotele, deska z kierownicą, koła).
// Układ auta: przód −Z, prawa strona +X, kierowca siedzi z lewej. Auto stoi w układzie mapy miasta (metry), więc budynki je zasłaniają.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ROZSTAW = 2.62, POL = 0.80, R = 0.33;      // rozstaw osi, pół rozstawu kół, promień koła
export const OKO = V(-0.37, 1.16, 0.12);       // oczy kierowcy

function nadwozie(lakier, ciemny, szklo, chrom) {
  const g = new THREE.Group(), prof = (P, sz, m, o = {}) => { const s = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))), e = new THREE.ExtrudeGeometry(s, { depth: sz, bevelEnabled: !o.ostry, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2, steps: 1 }); e.translate(0, 0, -sz / 2); e.rotateY(Math.PI / 2); const q = new THREE.Mesh(e, m); g.add(q); return q; };
  // profil boczny: pierwsza współrzędna to długość (przód na plusie; po obrocie przód trafia na −Z)
  const kadlub = prof([[-2.08, 0.36], [-2.12, 0.74], [-1.98, 0.86], [-1.30, 0.90], [0.80, 0.88], [1.55, 0.80], [2.02, 0.66], [2.10, 0.42], [1.95, 0.30], [-1.95, 0.30]], 1.66, lakier); void kadlub;
  const pud = (sx, sy, sz, x, y, z, m, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q; };
  // kabina: dach na czterech słupkach, szyby prawie przezroczyste
  pud(1.34, 0.05, 1.30, 0, 1.40, 0.42, lakier); for (const s of [-1, 1]) { pud(0.06, 0.62, 0.07, s * 0.70, 1.14, -0.52, lakier, -0.62); pud(0.06, 0.58, 0.07, s * 0.70, 1.15, 1.28, lakier, 0.52); pud(0.05, 0.50, 0.06, s * 0.71, 1.15, 0.42, ciemny); }
  const szyba = (w, h, x, y, z, rx, ry = 0) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), szklo); q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); g.add(q); }; szyba(1.36, 0.66, 0, 1.14, -0.54, -0.62); szyba(1.36, 0.62, 0, 1.15, 1.30, 0.52 + Math.PI);
  // wnętrze: podłoga wanny, deska, kierownica, fotele, kanapa
  pud(1.46, 0.04, 2.05, 0, 0.905, 0.30, ciemny); pud(1.44, 0.20, 0.30, 0, 0.99, -0.62, ciemny); pud(0.36, 0.10, 0.05, OKO.x, 1.07, -0.50, chrom);
  const kier = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 8, 28), ciemny); kier.position.set(OKO.x, 1.02, -0.36); kier.rotation.x = -0.42; g.add(kier); const piasta = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12).rotateX(Math.PI / 2), ciemny); kier.add(piasta); for (const a of [0, 2.1, 4.2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.02), ciemny); sp.position.set(Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0); sp.rotation.z = -a; kier.add(sp); }
  for (const s of [-1, 1]) { pud(0.46, 0.12, 0.48, s * 0.37, 0.98, 0.22, ciemny); pud(0.46, 0.56, 0.11, s * 0.37, 1.22, 0.50, ciemny, 0.16); pud(0.24, 0.17, 0.09, s * 0.37, 1.56, 0.56, ciemny, 0.1); } pud(1.30, 0.12, 0.44, 0, 0.98, 1.02, ciemny); pud(1.30, 0.44, 0.10, 0, 1.18, 1.26, ciemny, 0.2);
  // światła, zderzaki, lusterka
  const jasne = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 2.2 }), czerw = new THREE.MeshStandardMaterial({ color: 0xff2a1c, emissive: 0xff1a10, emissiveIntensity: 1.6 });
  for (const s of [-1, 1]) { pud(0.34, 0.10, 0.06, s * 0.58, 0.66, -2.07, jasne); pud(0.36, 0.09, 0.05, s * 0.56, 0.74, 2.12, czerw); pud(0.16, 0.10, 0.07, s * 0.93, 1.02, -0.50, lakier); } pud(1.70, 0.10, 0.10, 0, 0.36, -2.10, ciemny); pud(1.70, 0.10, 0.10, 0, 0.38, 2.10, ciemny); pud(1.0, 0.16, 0.04, 0, 0.52, -2.11, ciemny);
  return { g, kier };
}

export class Auto {
  constructor() {
    const lakier = new THREE.MeshStandardMaterial({ color: 0xc21812, metalness: 0.35, roughness: 0.32 }), ciemny = new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.1, roughness: 0.7 }), chrom = new THREE.MeshStandardMaterial({ color: 0xbfc4cc, metalness: 0.8, roughness: 0.3 }), szklo = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
    this.g = new THREE.Group(); const { g, kier } = nadwozie(lakier, ciemny, szklo, chrom); this.g.add(g); this.kier = kier;
    const opona = new THREE.CylinderGeometry(R, R, 0.24, 20).rotateZ(Math.PI / 2), felga = new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.25, 10).rotateZ(Math.PI / 2);
    this.kola = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([s, f]) => { const o = new THREE.Group(), k = new THREE.Group(); k.add(new THREE.Mesh(opona, ciemny), new THREE.Mesh(felga, chrom)); const ram = new THREE.Mesh(new THREE.BoxGeometry(0.26, R * 1.1, 0.05), ciemny); k.add(ram); o.add(k); o.position.set(s * POL, R, f * ROZSTAW / 2 - 0.02); this.g.add(o); return { o, k, przod: f < 0 }; });
    // plama cienia pod autem
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.cien = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.cien.position.y = 0.04; this.g.add(this.cien);
    this.p = V(); this.kurs = 0; this.v = 0; this.skr = 0; this.poch = 0; this.przech = 0; this.obrot = 0; this.q = new THREE.Quaternion(); this.kk = 0; this.g.visible = false;
  }
  ustaw(x, y, z, kurs) { this.p.set(x, y, z); this.kurs = this.kk = kurs; this.v = this.skr = this.poch = this.przech = 0; this.g.visible = true; this.uloz(); }
  uloz() { this.q.setFromEuler(new THREE.Euler(this.poch, this.kurs, this.przech, 'YXZ')); this.g.position.copy(this.p); this.g.quaternion.copy(this.q); }
  // czy auto zmieści się w tym miejscu: grunt (x, z) → wysokość, blok (x, z) → czy coś tam stoi, woda: poziom wody
  wolne(x, z, kurs, grunt, blok, woda) { const s = Math.sin(kurs), c = Math.cos(kurs), g0 = grunt(x, z); if (g0 < woda) return false; for (const [a, b] of [[0, -2.1], [0, 2.1], [-0.7, -1.9], [0.7, -1.9], [-0.7, 1.9], [0.7, 1.9], [-0.8, 0], [0.8, 0]]) { const px = x + c * a + s * b, pz = z - s * a + c * b; if (blok(px, pz) || grunt(px, pz) < woda || Math.abs(grunt(px, pz) - g0) > 1.1) return false; } return true; }
  // wej: gaz −1…1 (minus hamuje, potem cofa), skret −1…1 (plus w prawo)
  krok(dt, wej, grunt, blok, woda) {
    const gaz = zak(wej.gaz, -1, 1), v = this.v; let a = 0;
    if (gaz > 0.02) a = v < -0.3 ? 9 * gaz : 6.2 * gaz * (1 - zak(v / 46)); else if (gaz < -0.02) a = v > 0.4 ? 10.5 * gaz : 3.4 * gaz * (1 - zak(-v / 9));
    a -= v * 0.045 + Math.sign(v) * (Math.abs(gaz) < 0.02 ? 0.9 : 0.25); this.v += a * dt; if (Math.abs(gaz) < 0.02 && Math.abs(this.v) < 0.12) this.v = 0;
    const cel = zak(wej.skret, -1, 1) * 0.56 / (1 + Math.abs(this.v) / 11); this.skr += (cel - this.skr) * (1 - Math.exp(-dt / 0.14)); const dk = -this.v * Math.tan(this.skr) / ROZSTAW * dt, k1 = this.kurs + dk, s = Math.sin(k1), c = Math.cos(k1), nx = this.p.x - s * this.v * dt, nz = this.p.z - c * this.v * dt;
    if (this.wolne(nx, nz, k1, grunt, blok, woda)) { this.p.x = nx; this.p.z = nz; this.kurs = k1; } else if (this.wolne(this.p.x, this.p.z, k1, grunt, blok, woda) && Math.abs(this.v) < 3) { this.kurs = k1; this.v *= 0.9; } else { this.uderzyl = Math.abs(this.v); this.v *= -0.22; }
    // nachylenie od gruntu pod kołami
    const S = Math.sin(this.kurs), C = Math.cos(this.kurs), h = (a2, b) => grunt(this.p.x + C * a2 + S * b, this.p.z - S * a2 + C * b), hp = (h(-POL, -ROZSTAW / 2) + h(POL, -ROZSTAW / 2)) / 2, ht = (h(-POL, ROZSTAW / 2) + h(POL, ROZSTAW / 2)) / 2, hl = (h(-POL, -ROZSTAW / 2) + h(-POL, ROZSTAW / 2)) / 2, hr = (h(POL, -ROZSTAW / 2) + h(POL, ROZSTAW / 2)) / 2, f = 1 - Math.exp(-dt / 0.09);
    this.p.y += ((hp + ht) / 2 - this.p.y) * (1 - Math.exp(-dt / 0.06)); this.poch += (zak(Math.atan2(hp - ht, ROZSTAW), -0.16, 0.16) + a * 0.006 - this.poch) * f; this.przech += (zak(Math.atan2(hr - hl, 2 * POL), -0.12, 0.12) + this.v * this.v * Math.tan(this.skr) / ROZSTAW * 0.0045 - this.przech) * f;
    this.obrot += this.v * dt / R; for (const k of this.kola) { k.k.rotation.x = -this.obrot; if (k.przod) k.o.rotation.y = -this.skr; } this.kier.rotation.z = -this.skr * 2.6; this.uloz();
    this.kk += Math.atan2(Math.sin(this.kurs - this.kk), Math.cos(this.kurs - this.kk)) * (1 - Math.exp(-dt / 0.45));
  }
  // skąd patrzy kierowca albo kamera za autem (układ mapy): zwraca kurs widoku
  oko(widok, out) { if (widok === 'srodek') { out.copy(OKO).applyQuaternion(this.q).add(this.p); return this.kurs; } const s = Math.sin(this.kk), c = Math.cos(this.kk); out.set(this.p.x + s * 7.0, this.p.y + 2.9, this.p.z + c * 7.0); return this.kk; }
}
