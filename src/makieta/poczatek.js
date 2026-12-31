import * as THREE from 'three';
import { ktory } from './arkusze.js';
import { J } from '../jezyk.js';

// Początek gry w miejscu wskazanym na makiecie: gdzie promień trafia w miasto, pinezka i najbliższe miejsce, w którym da się stanąć albo postawić śmigłowiec.
const kat = (a) => a - Math.round(a / 6.283185) * 6.283185;
function rysunek() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 176; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(64, 168, 17, 6, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(64, 168); x.bezierCurveTo(54, 128, 12, 104, 12, 62); x.arc(64, 62, 52, Math.PI, 0); x.bezierCurveTo(116, 104, 74, 128, 64, 168); x.closePath(); const g = x.createLinearGradient(20, 10, 100, 150); g.addColorStop(0, '#ff7a5c'); g.addColorStop(1, '#c22a1a'); x.fillStyle = g; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff4d6'; x.stroke(); x.fillStyle = '#fff4d6'; x.beginPath(); x.arc(64, 62, 20, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Poczatek {
  constructor({ korzen, miasto, lot }) { Object.assign(this, { korzen, miasto, lot }); this.pin = null; this.t = 0; this.a = new THREE.Vector3(); }
  wierzch(x, z) { const g = this.miasto.wys(x, z); return this.lot.ok ? g + this.lot.ok.nad(x, z) : g; }
  // pierwszy punkt miasta na promieniu (układ świata); poza makietą null
  promien(o, k, krok = 1.5) {
    const M = this.korzen.matrixWorld.clone().invert(), p = o.clone().applyMatrix4(M), d = k.clone().transformDirection(M); let t = p.y > 130 ? d.y < -1e-3 ? (130 - p.y) / d.y : 1e9 : 0; if (t > 6e4) return null; let ost = t;
    for (const kon = t + 9000; t < kon; ost = t, t += krok) { const x = p.x + d.x * t, y = p.y + d.y * t, z = p.z + d.z * t; if (y < -20 || y > 135 && d.y > 0) return null; if (ktory(x, z) < 0 || y > this.wierzch(x, z)) continue; let a = ost, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2, X = p.x + d.x * m, Z = p.z + d.z * m; if (ktory(X, Z) >= 0 && p.y + d.y * m <= this.wierzch(X, Z)) b = m; else a = m; } return new THREE.Vector3(p.x + d.x * b, p.y + d.y * b, p.z + d.z * b); } return null;
  }
  // nazwa miejsca: najbliższa ulica z planu
  nazwa(x, z) {
    let n = '', dn = 55; for (const m of this.miasto.L) for (const u of m?.plan?.ulice || []) { const g = u.g; if (!u.n || !g) continue; for (let i = 1; i < g.length; i++) { const a = g[i - 1], dx = g[i][0] - a[0], dz = g[i][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-6))), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < dn) { dn = d; n = u.n; } } } return n;
  }
  pokaz(p) { if (!p) { if (this.pin) this.pin.visible = false; return; } if (!this.pin) { this.pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: rysunek(), depthTest: false, depthWrite: false, toneMapped: false, transparent: true })); this.pin.center.set(0.5, 0.045); this.pin.renderOrder = 61; this.pin.frustumCulled = false; this.korzen.add(this.pin); } this.pin.position.copy(p); this.pin.visible = true; this.t = 0; }
  // stała wielkość na ekranie i krótki „upadek” po wbiciu
  krok(dt, kam, skala, roz) { if (!this.pin?.visible) return; this.t += dt; const d = this.a.copy(this.pin.position).applyMatrix4(this.korzen.matrixWorld).distanceTo(kam), h = roz * 1.75 * d / skala, q = Math.max(0, 1 - this.t / 0.28); this.pin.scale.set(h * 128 / 176, h, 1); this.pin.center.y = 0.045 - q * q * 0.9; }
  // najbliższe miejsce dla pieszego: wolne, nie na jezdni i nie w wodzie, a stąd da się pójść dalej; inaczej najbliższy chodnik albo ścieżka
  pieszy(x, z, ul) {
    const dobre = (a, b, r) => ul.odl(a, b) > r && !ul.jezdnia(a, b) && ul.podl(a, b) > 14.4, szukaj = (X, Z, zas, r = 0.7) => { for (let q = 0; q <= zas; q += 0.5) { const n = Math.max(1, Math.ceil(q * 6)); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, u = X + Math.cos(a) * q, w = Z + Math.sin(a) * q; if (dobre(u, w, r)) return [u, w]; } } return null; };
    const s = ul.najblizej(x, z, 60) || ul.najblizej(x, z, 1500); let m = null; if (!s || s.d < 80) m = szukaj(x, z, 14, 1.9) || szukaj(x, z, 7); if (!m && s) m = szukaj(s.x, s.z, 12, 1.9) || szukaj(s.x, s.z, 30) || szukaj(s.x, s.z, 14, 0.4) || [s.x, s.z]; if (!m) return null;
    // twarzą w stronę, w którą najdłużej jest wolna droga, najchętniej wzdłuż ulicy i z miejscem na kamerę za plecami
    const e = ul.najblizej(m[0], m[1], 60); let k = 0, naj = -1; const ku = e ? Math.atan2(-(e.e.P[e.e.P.length - 1][0] - e.e.P[0][0]), -(e.e.P[e.e.P.length - 1][1] - e.e.P[0][1])) : 0; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28319; let d = 0; while (d < 45 && ul.odl(m[0] - Math.sin(a) * d, m[1] - Math.cos(a) * d) > 0.35) d += 1; let t = 0; while (t < 4.5 && ul.odl(m[0] + Math.sin(a) * t, m[1] + Math.cos(a) * t) > 0.35) t += 0.5; const w = d + t * 5 + (e ? 14 * Math.abs(Math.cos(a - ku)) : 0); if (w > naj) { naj = w; k = a; } } return { x: m[0], z: m[1], k };
  }
  // najbliższe równe i wolne miejsce dla śmigłowca, przodem do otwartej przestrzeni; od: nie na głowie pieszego
  smiglowiec(x, z, ul, od = 0) {
    const L = this.lot, ok = (a, b) => ktory(a, b) >= 0 && Math.hypot(a - x, b - z) >= od && (!ul || ul.odl(a, b) > 1.2 && !!ul.najblizej(a, b, 60)), m = L.wolneLad(x, z, ok, 900); if (!m) return null; let k = 0, naj = 1e9; const g = L.grunt(m.x, m.z); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28319; let w = 0; for (const d of [12, 22, 36, 55, 80]) w += Math.max(0, L.szczyt(m.x - Math.sin(a) * d, m.z - Math.cos(a) * d) - g - 1) / d; if (w < naj - 1e-6) { naj = w; k = a; } } return { x: m.x, z: m.z, g, k: kat(k) };
  }
}
export const napisyP = () => ({ pieszo: J('Zacznij tu pieszo', 'Start here on foot'), smig: J('Zacznij tu śmigłowcem', 'Start here by helicopter') });
