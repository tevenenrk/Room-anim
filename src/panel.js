import * as THREE from 'three';
import { J } from './jezyk.js';

// Tabliczka z przyciskami w goglach (z vr-brainstorm: hud.js).
export class Panel {
  constructor(tytul) {
    this.tytul = tytul || J('Pokój w dżungli', 'Room in the jungle');
    this.canvas = document.createElement('canvas'); this.canvas.width = 760; this.canvas.height = 700; this.ctx = this.canvas.getContext('2d'); this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62 * 700 / 760), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthTest: false, depthWrite: false, fog: false })); this.mesh.renderOrder = 100; this.mesh.visible = false; this.p = []; this.hover = -1; this.last = '';
  }
  ramka(x, y, w, h, r) { const c = this.ctx; c.beginPath(); c.roundRect(x, y, w, h, r); }
  traf(uv) { const x = uv.x * 760, y = (1 - uv.y) * 700; return this.p.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); }
  rysuj({ linie, przyciski }) {
    const k = JSON.stringify([linie, przyciski, this.hover]); if (k === this.last) return; this.last = k; const c = this.ctx; c.clearRect(0, 0, 760, 700); c.fillStyle = 'rgba(16,24,14,0.93)'; this.ramka(4, 4, 752, 692, 30); c.fill(); c.strokeStyle = 'rgba(190,150,70,0.9)'; c.lineWidth = 4; c.stroke();
    c.textAlign = 'left'; c.fillStyle = '#f2c566'; c.font = 'bold 50px Georgia, serif'; c.fillText(this.tytul, 36, 74); linie.forEach(([t, kol], i) => { let f = 25; do c.font = `${f}px system-ui, sans-serif`; while (c.measureText(t).width > 692 && --f > 15); c.fillStyle = kol || '#dfe6d2'; c.fillText(t, 36, 122 + i * 36); });
    this.p = []; let y = 122 + linie.length * 36 + 6; for (const rz of przyciski) { const w = (688 - (rz.length - 1) * 14) / rz.length, h = rz[0].duzy ? 92 : 66; rz.forEach((b, i) => { const x = 36 + i * (w + 14), n = this.p.length; this.p.push({ x, y, w, h, act: b.act }); c.fillStyle = this.hover === n ? '#f2d9a0' : b.kol || '#34422c'; this.ramka(x, y, w, h, 14); c.fill(); c.fillStyle = this.hover === n ? '#20180a' : '#f6f2e4'; let f = b.duzy ? 40 : 27; do c.font = `bold ${f}px system-ui, sans-serif`; while (c.measureText(b.t).width > w - 20 && --f > 12); c.textAlign = 'center'; c.fillText(b.t, x + w / 2, y + h / 2 + f * 0.35); c.textAlign = 'left'; }); y += h + 13; }
    this.tex.needsUpdate = true;
  }
}
