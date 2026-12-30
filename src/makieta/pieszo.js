import * as THREE from 'three';
import { U } from './swiatlo.js';

// Spacer po mieście w skali 1:1. Stopy stoją w punkcie p (metry miasta), świat przesuwa się względem patrzącego. W goglach liczy się też prawdziwe chodzenie po pokoju.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a, b) => Math.max(a, Math.min(b, x)), OY = V(0, 1, 0), martwa = (x) => Math.abs(x) < 0.15 ? 0 : (x - Math.sign(x) * 0.15) / 0.85;
const _kp = V(), _kd = V();
export class Pieszo {
  constructor({ korzen, ulice, scene }) {
    Object.assign(this, { korzen, ul: ulice }); this.jest = false; this.p = V(); this.k = 0; this.po = 0; this.y = 0; this.v = 0; this.H = V(); this.oko = V(); this.wys = 1.68; this.vx = this.vz = 0; this.krokow = 0; this.dol = 0; this.daleko = this.kamA = this.naStart = null;      /* dol: o ile oczy są niżej niż u stojącego (woda, spadanie); daleko, kamA: kamera poza ulicami, akro.js */
    // przyciemnienie brzegów obrazu podczas chodzenia gałką w goglach, żeby nie mdliło
    this.win = new THREE.Mesh(new THREE.SphereGeometry(0.35, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uA; varying vec3 v; void main(){ float c = -normalize(v).z; gl_FragColor = vec4(0.0, 0.0, 0.0, uA * smoothstep(0.86, 0.66, c)); }' })); this.win.renderOrder = 95; this.win.frustumCulled = false; this.win.visible = false; scene.add(this.win);
  }
  // k: kierunek patrzenia jak w śmigłowcu, przód to (−sin k, −cos k); glowa/przod: w goglach położenie głowy w pokoju
  start(x, z, k, xr, glowa, przod) { this.naStart?.(); this.jest = true; this.p.set(x, 0, z); this.p.pod = false; this.y = this.ul.podl(x, z); this.k = k; this.po = 0; this.vx = this.vz = this.v = 0; if (xr) { this.k = k - Math.atan2(-przod.x, -przod.z); this.H.set(glowa.x, 0, glowa.z); } this.ustaw(xr); }
  stop() { this.naStart?.(); this.jest = false; this.win.visible = false; }
  obrocO(a) { this.k += a; }
  // wej: przod, bok (−1…1), obrot (−1…1, na ekranie), chod: idzie zamiast biec. Gałka lub krążek wychylone do połowy też dają chód
  krok(dt, wej, xr, glowa, przod, Q) {
    let dx = 0, dz = 0; const m = Math.min(1, Math.hypot(wej.przod, wej.bok)), mc = wej.chod ? m * 0.55 : m, v = mc < 0.55 ? 1.75 * mc / 0.55 : 1.75 + ((wej.maks ?? this.maks ?? 4.9) - 1.75) * (mc - 0.55) / 0.45, l = Math.hypot(wej.przod, wej.bok) || 1; if (!xr) this.k -= wej.obrot * dt * 1.9; const kp = xr ? this.k + Math.atan2(-przod.x, -przod.z) : this.k, s = Math.sin(kp), c = Math.cos(kp), f = wej.przod / l * v, b = wej.bok / l * v, g = 1 - Math.exp(-dt / (this.tau || 0.12)); this.cx = -s * f + c * b; this.cz = -c * f - s * b; this.vx += (this.cx - this.vx) * g; this.vz += (this.cz - this.vz) * g; if (Math.hypot(this.vx, this.vz) < 0.02) this.vx = this.vz = 0; dx = this.vx * dt; dz = this.vz * dt;
    if (xr) { const hx = glowa.x - this.H.x, hz = glowa.z - this.H.z, C = Math.cos(this.k), S = Math.sin(this.k); if (Math.hypot(hx, hz) < 0.6) { dx += C * hx + S * hz; dz += -S * hx + C * hz; } this.H.set(glowa.x, 0, glowa.z); }      // krok w pokoju to krok na ulicy; ściana miasta zatrzymuje świat
    const r = dx || dz ? this.ul.idz(this.p, dx, dz, 0.30) : 0; this.v += ((dt ? r / dt : 0) - this.v) * g; this.krokow += r; const y = this.ul.podl(this.p.x, this.p.z, this.p.pod); this.y += (y - this.y) * (1 - Math.exp(-dt / 0.09)); this.p.y = this.y; this.sztuczny = Math.hypot(this.vx, this.vz);
    const w = this.win; w.visible = xr && (w.material.uniforms.uA.value = zak(w.material.uniforms.uA.value + (this.sztuczny > 0.3 ? dt * 3 : -dt * 3), 0, 0.92)) > 0.01; if (w.visible) { w.position.copy(glowa); w.quaternion.copy(Q); } this.ustaw(xr);
  }
  ustaw(xr) { const K = this.korzen; K.scale.setScalar(1); K.quaternion.setFromAxisAngle(OY, -this.k); K.position.set(-this.p.x, -this.y - this.dol, -this.p.z).applyQuaternion(K.quaternion); if (xr) K.position.add(this.H); K.updateMatrixWorld(true); U.uInv.value.copy(K.matrixWorld).invert(); this.oko.set(this.p.x, this.y + this.dol + this.wys, this.p.z); }
  // kamera za plecami na ekranie: krąży wokół głowy, a przed ścianą podjeżdża bliżej. zasl(x, y, z): czy coś tam stoi
  zaPlecami(dt, kam, zasl) {
    const s = Math.sin(this.k), c = Math.cos(this.k), po = zak(this.po - 0.10, -1.2, 0.75), cp = Math.cos(po), sp = Math.sin(po), a = this.ads || 0, H = this.wys - 0.12, bok = 0.38 + (this.zbr ? 0.16 : 0) - a * 0.08; let d = (this.kamA?.d ?? 3.3) - a * 1.7; const wz = this.kamA?.h || 0; if (this.daleko) { this.kw = (this.kw ?? 0) + (wz - (this.kw ?? 0)) * (1 - Math.exp(-dt / 0.6)); const x = this.p.x + c * bok, y = this.y + this.dol + H, z = this.p.z - s * bok; d = this.daleko(_kp.set(x, y + this.kw, z), _kd.set(s * cp, -sp, c * cp), d); const e = this.dk = d < (this.dk ?? d) ? d : (this.dk ?? d) + (d - (this.dk ?? d)) * (1 - Math.exp(-dt / 0.5)); kam.position.set(bok * Math.min(1, e), H + this.kw - sp * e, cp * e); kam.rotation.set(po - (this.kamA?.dol ? Math.atan2(Math.max(0, this.kw - 0.4), e + 2.5) : 0), 0, 0, 'YXZ'); return; } this.kw = 0; for (let q = 0.4; q <= 3.5; q += 0.2) { const y = this.y + H - sp * q, x = this.p.x + s * cp * q + c * bok * Math.min(1, q), z = this.p.z + c * cp * q - s * bok * Math.min(1, q); if (y < this.ul.podl(x, z, this.p.pod) + 0.22 || zasl(x, y, z)) { d = Math.max(0.45, q - 0.35); break; } }
    this.dk = d < (this.dk ?? d) ? d : (this.dk ?? d) + (d - (this.dk ?? d)) * (1 - Math.exp(-dt / 0.35)); const e = this.dk; kam.position.set(bok * Math.min(1, e), H - sp * e, cp * e); kam.rotation.set(po, 0, 0, 'YXZ');
  }
  // w goglach: patrzący stoi nieco wyżej za postacią; kierunek „za” idzie za głową powoli, żeby nie mdliło
  zaPlecamiXR(dt, glowa, przod, zasl) {
    const kg = Math.atan2(-przod.x, -przod.z); this.kt ??= kg; const r = Math.atan2(Math.sin(kg - this.kt), Math.cos(kg - this.kt)), ruch = this.v > 0.2; if (Math.abs(r) > 1.2 || ruch) this.kt += r * (1 - Math.exp(-dt / (Math.abs(r) > 1.2 ? 0.5 : 1.6))); const k = this.k + this.kt, s = Math.sin(k), c = Math.cos(k); let d = this.kamA?.d ? Math.min(6, this.kamA.d) : 2.6; if (this.daleko) d = Math.max(0.6, this.daleko(_kp.set(this.p.x, this.y + this.dol + 1.9, this.p.z), _kd.set(s, 0, c), d)); else for (let q = 0.5; q <= 2.8; q += 0.25) if (zasl(this.p.x + s * q, this.y + 1.9, this.p.z + c * q)) { d = Math.max(0.6, q - 0.4); break; } this.dx = (this.dx ?? d) + (d - (this.dx ?? d)) * (1 - Math.exp(-dt / 0.3));
    const K = this.korzen; K.position.x -= Math.sin(this.kt) * this.dx; K.position.z -= Math.cos(this.kt) * this.dx; K.position.y -= 0.30; K.updateMatrixWorld(true); U.uInv.value.copy(K.matrixWorld).invert();
  }
  // miejsce na chodniku najbliżej punktu (tam wychodzi się ze śmigłowca)
  wolne(x, z, r = 0.4) { for (let q = 0; q < 14; q += 0.4) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, u = x + Math.cos(a) * q, w = z + Math.sin(a) * q; if (this.ul.odl(u, w) > r) return [u, w]; } return null; }
}
export const steryPieszo = (st, xr) => {      // te same klawisze i krążki co w locie, inny sens: lewa ręka chodzi, prawa obraca
  const K = st.k, k = (...L) => L.some((q) => K.has(q)) ? 1 : 0; let przod = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), bok = k('KeyD') - k('KeyA'), obrot = k('ArrowRight', 'KeyE') - k('ArrowLeft', 'KeyQ'); przod -= st.d.l[1]; bok += st.d.l[0]; obrot += st.d.p[0]; let o = 0; if (xr) for (const z of xr) { const g = z?.gamepad; if (!g) continue; const x = martwa(g.axes[2] || 0), y = martwa(g.axes[3] || 0); if (z.handedness === 'left') { bok += x; przod -= y; } else { o = g.axes[2] || 0; if (Math.abs(y) > 0.3) przod -= y; } } else for (const p of navigator.getGamepads?.() || []) if (p?.connected && p.axes.length >= 4) { bok += martwa(p.axes[0]); przod -= martwa(p.axes[1]); obrot += martwa(p.axes[2]); break; }
  return { przod: zak(przod, -1, 1), bok: zak(bok, -1, 1), obrot: zak(obrot, -1, 1), skok: o, chod: K.has('ShiftLeft') || K.has('ShiftRight') };
};
