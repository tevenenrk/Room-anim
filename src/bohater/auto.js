import * as THREE from 'three';
import { Pudlo, sciany, toczy } from './fizyka.js';
import { bryla, szyby, kierownica, kolo, zacisk, cienG, bokP, szer, KIEROWCA, ROZSTAW, POL, R, OS } from './auto_model.js';
import { drzwiA } from '../makieta/drzwi.js';
import { materialy, matCieniaAuta, ILE_WG } from './auto_mat.js';

// Auto gracza: bryła z auto_model.js, wygląd z auto_mat.js, zderzenia z fizyka.js. Układ auta: przód −Z, prawa strona +X, kierowca siedzi z lewej.
// Jazda: siła na kołach, przyczepność w bok z granicą (powyżej niej auto się ślizga), zawieszenie. Ściana nie zatrzymuje auta, tylko odbija je w punkcie styku i zmienia tor jazdy.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const OKO = V(KIEROWCA[0], 1.145, KIEROWCA[1] + 0.02);       // oczy kierowcy
const ARK = ['uArk', 'uNiebo', 'uMapa', 'uObj', 'uGrunt', 'uCien', 'uCienM'], G = {}, bok = (k) => -k - Math.PI / 2;
export class Auto {
  constructor(S) {      // S: moduł światła miasta (makieta/swiatlo.js)
    G.nad ||= bryla(); G.szyby ||= szyby(); G.kier ||= kierownica(); G.kolo ||= kolo(); G.zacisk ||= zacisk(); G.cien ||= cienG(); const M = this.M = materialy(S); this.S = S; this.g = new THREE.Group(); this.nad = new THREE.Group(); this.g.add(this.nad); const szk = new THREE.Mesh(G.szyby, M.szk); szk.renderOrder = 6; this.nad.add(new THREE.Mesh(G.nad, M.nad), szk); { const D = G.drzwi ||= drzwiA(G.nad, G.szyby, bokP, szer), a = new THREE.Mesh(D.nad, M.nadD), b = new THREE.Mesh(D.szk, M.szkD); b.renderOrder = 6; this.dz = new THREE.Group(); this.dz.add(a, b); this.dz.visible = false; this.nad.add(this.dz); }
    this.kier = new THREE.Mesh(G.kier, M.nad); const kp = new THREE.Group(); kp.position.set(OKO.x, 0.905, -0.345); kp.rotation.x = -0.36; kp.add(this.kier); this.nad.add(kp); this.kier.material = M.kol;
    this.kola = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([s, f]) => { const o = new THREE.Group(), k = new THREE.Mesh(G.kolo, M.kol), st = new THREE.Group(), z = new THREE.Mesh(G.zacisk, M.kol); st.add(z); if (s < 0) st.rotation.y = Math.PI; const obr = new THREE.Group(); obr.add(k); st.add(obr); o.add(st); o.position.set(s * POL, R, f * OS); this.g.add(o); return { o, k: obr, s, przod: f < 0 }; });
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.cien = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.cien.position.y = 0.04; this.cien.renderOrder = 4; this.g.add(this.cien);
    this.b = new Pudlo({ m: 1400, hl: 2.12, hw: 0.90 }); this.p = V(); this.kurs = 0; this.skr = 0; this.poch = 0; this.przech = 0; this.obrot = 0; this.q = new THREE.Quaternion(); this.kk = 0; this.g.visible = false; this.wstrzas = 0; this.poslizg = 0; this.styki = []; this.uderzyl = 0; this.wgn = [];
  }
  // prędkość do przodu; ustawienie jej nie rusza ślizgu w bok
  get v() { return -(this.b.vx * Math.sin(this.kurs) + this.b.vz * Math.cos(this.kurs)); }
  set v(n) { const d = n - this.v; this.b.vx -= Math.sin(this.kurs) * d; this.b.vz -= Math.cos(this.kurs) * d; }
  stoj() { const b = this.b; b.vx = b.vz = b.w = 0; this.poslizg = 0; this.swiatla(0, 0); }
  ustaw(x, y, z, kurs) { this.p.set(x, y, z); this.kurs = this.kk = kurs; const b = this.b; b.vx = b.vz = b.w = b.po = b.pr = b.un = b.vpo = b.vpr = b.vun = b.oszol = 0; this.skr = this.poch = this.przech = this.wstrzas = this.poslizg = 0; this.g.visible = true; this.uloz(); }
  // mapy światła tego arkusza miasta, na którym stoi auto
  arkusz(ark) { if (ark === this.ark) return; this.ark = ark; for (const m of this.M.wszystkie) for (const k of ARK) m.uniforms[k] = ark?.[k] || this.S.U[k]; }
  // bryła, która rzuca cień; macierz to ułożenie w metrach miasta
  bylaCienia() { const m = new THREE.Mesh(G.cien, matCieniaAuta()); m.frustumCulled = false; m.material.uniforms.uB.value = this.mc = new THREE.Matrix4(); this.cm = m; this.cien.scale.set(0.86, 1, 0.94); this.cien.material.opacity = 0.8; return m; }
  uloz() {
    const b = this.b; this.q.setFromEuler(new THREE.Euler(this.poch, this.kurs, this.przech, 'YXZ')); this.g.position.copy(this.p); this.g.quaternion.copy(this.q); this.nad.rotation.set(b.po, 0, b.pr, 'YXZ'); this.nad.position.y = b.un; for (const k of this.kola) { k.o.position.y = R + Math.max(0, b.un - 0.05) + zak((k.przod ? b.po : -b.po) * 0.35 + k.s * b.pr * 0.25, -0.0, 0.09); k.k.rotation.x = -this.obrot * k.s; if (k.przod) k.o.rotation.y = -this.skr; } this.kier.rotation.z = -this.skr * 4.2; if (this.mc) { this.g.updateMatrix(); this.nad.updateMatrix(); this.mc.multiplyMatrices(this.g.matrix, this.nad.matrix); this.cm.visible = this.g.visible; }
  }
  // drzwi kierowcy: kąt otwarcia w radianach; wybita szyba
  drzwi(k, wybita = false) { this.M.W.uDz.value = k; this.M.W.uSzy.value = wybita ? 1 : 0; this.dz.visible = k > 0.01; }
  // światła: hamulec, cofanie, awaryjne
  swiatla(ham, cof, awar = 0) { this.M.W.uSwi.value.set(1, ham, cof, awar); this.M.W.uPr.value = Math.hypot(this.b.vx, this.b.vz) * 3.6; }
  // --- wgniecenia: miejsce i kierunek w układzie auta; kolejne uderzenia w to samo miejsce się dodają
  wgniec(x, z, nx, nz, v) {
    if (v < 3.5) return; const c = Math.cos(this.kurs), s = Math.sin(this.kurs), dx = x - this.p.x, dz = z - this.p.z, lx = zak(c * dx - s * dz, -0.88, 0.88), lz = zak(s * dx + c * dz, -2.08, 2.08), kx = c * nx - s * nz, kz = s * nx + c * nz, gl = zak((v - 2.5) * 0.013, 0.02, 0.20); let w = this.wgn.find((q) => Math.hypot(q.x - lx, q.z - lz) < 0.5); if (!w) { if (this.wgn.length < ILE_WG) this.wgn.push(w = { gl: 0 }); else { w = this.wgn.reduce((a, b) => (a.gl < b.gl ? a : b)); w.gl = 0; } Object.assign(w, { x: lx, z: lz, y: 0.56 }); } w.gl = Math.min(0.26, w.gl + gl); w.kx = kx; w.kz = kz; this.doKarty();
  }
  napraw() { this.wgn.length = 0; this.doKarty(); }
  doKarty() { for (let i = 0; i < ILE_WG; i++) { const w = this.wgn[i]; if (w) { this.M.wg[i].set(w.x, w.y, w.z, w.gl); this.M.wn[i].set(w.kx, -0.12, w.kz); } else this.M.wg[i].set(0, 0, 0, 0); } }
  // czy auto zmieści się w tym miejscu: grunt (x, z) → wysokość, blok (x, z) → czy coś tam stoi, woda: poziom wody
  wolne(x, z, kurs, grunt, blok, woda) { const s = Math.sin(kurs), c = Math.cos(kurs), g0 = grunt(x, z); if (g0 < woda) return false; for (const [a, b] of [[0, -2.1], [0, 2.1], [-0.7, -1.9], [0.7, -1.9], [-0.7, 1.9], [0.7, 1.9], [-0.8, 0], [0.8, 0]]) { const px = x + c * a + s * b, pz = z - s * a + c * b; if (blok(px, pz) || grunt(px, pz) < woda || Math.abs(grunt(px, pz) - g0) > 1.1) return false; } return true; }
  // wej: gaz −1…1 (minus hamuje, potem cofa), skret −1…1 (plus w prawo), reczny: hamulec ręczny; inni(b): zderzenia z innymi autami w tym kroku; odl(x, z): metry do ściany, gdy znane
  // wysokość i nachylenie od gruntu pod czterema kołami
  osadz(dt, grunt) {
    const b = this.b; const S = Math.sin(this.kurs), C = Math.cos(this.kurs), y0 = this.p.y, hh = (a2, b2) => grunt(this.p.x + C * a2 + S * b2, this.p.z - S * a2 + C * b2, y0), hp = (hh(-POL, -OS) + hh(POL, -OS)) / 2, ht = (hh(-POL, OS) + hh(POL, OS)) / 2, hl = (hh(-POL, -OS) + hh(-POL, OS)) / 2, hr = (hh(POL, -OS) + hh(POL, OS)) / 2, f = 1 - Math.exp(-dt / 0.09), py = this.p.y;
    if (Math.abs(this.v) < 60) this.p.y += this.v * Math.tan(this.poch) * dt; this.p.y += ((hp + ht) / 2 - this.p.y) * (1 - Math.exp(-dt / 0.06)); this.poch += (zak(Math.atan2(hp - ht, ROZSTAW), -0.26, 0.26) - this.poch) * f; this.przech += (zak(Math.atan2(hr - hl, 2 * POL), -0.2, 0.2) - this.przech) * f; b.vun += zak((this.p.y - py) * 5, -0.6, 0.6);
  }
  krok(dt, wej, grunt, blok, woda, { odl = null, inni = null, kola = null } = {}) {
    const b = this.b, gaz = zak(wej.gaz, -1, 1); b.x = this.p.x; b.z = this.p.z; b.y = this.p.y; b.f = bok(this.kurs); this.styki.length = 0; const T = { odl, blok: (x, z, y) => { if (blok(x, z, y)) return true; const g = grunt(x, z, y); return g < woda || Math.abs(g - y) > 2.1; } }; let ham = 0, ax = 0, ab = 0, sli = 0;
    const n = Math.max(1, Math.min(14, Math.ceil(Math.max(dt / 0.012, Math.hypot(b.vx, b.vz) * dt / 0.22)))), h = dt / n; for (let i = 0; i < n; i++) {
      const c = Math.cos(b.f), s = Math.sin(b.f); let vf = b.wzdl, vs = b.bok, a = 0; const os = b.oszol > 0; b.oszol -= h; if (gaz > 0.02) a = vf < -0.3 ? 11 * gaz : 7.6 * gaz * (1 - zak(vf / 47)) * (vf < 14 ? 1 : 0.78); else if (gaz < -0.02) a = vf > 0.4 ? 11.5 * gaz : 4.2 * gaz * (1 - zak(-vf / 10)); if (os) a *= 0.35; if (gaz * vf < -0.1) ham = 1; a -= vf * 0.045 + Math.sign(vf) * (Math.abs(gaz) < 0.02 ? 1.0 : 0.25); if (wej.reczny) { a -= Math.sign(vf) * 5.5; ham = 1; } const v1 = vf + a * h; vf = Math.abs(gaz) < 0.02 && (Math.abs(v1) < 0.12 || v1 * vf < 0) || wej.reczny && v1 * vf < 0 ? 0 : v1;
      const cel = zak(wej.skret, -1, 1) * 0.58 / (1 + Math.abs(vf) / 11.5); this.skr += (cel - this.skr) * (1 - Math.exp(-h / 0.12)); const chw = os ? 5.5 : wej.reczny ? 4.2 : Math.abs(vs) > 2.5 ? 9 : 12.5, dvs = zak(-vs / 0.05 * h, -chw * h, chw * h); vs += dvs; sli = Math.max(sli, Math.abs(vs) - 0.9);
      const wt = zak(vf * Math.tan(this.skr) / ROZSTAW, -(wej.reczny ? 2.6 : 11.5 / Math.max(3, Math.abs(vf))), wej.reczny ? 2.6 : 11.5 / Math.max(3, Math.abs(vf))) * (wej.reczny && Math.abs(vf) > 5 ? 1.5 : 1), ka = os ? 4.5 : 20; b.w += zak((wt - b.w) / 0.06 * h, -ka * h, ka * h);
      b.vx = c * vf - s * vs; b.vz = s * vf + c * vs; b.x += b.vx * h; b.z += b.vz * h; b.f += b.w * h; ax += a / n; ab += b.w * vf / n; inni?.(b); const vx0 = b.vx, vz0 = b.vz, st = sciany(b, T, 0.20); if (st) { this.styki.push(st); this.odbij(st, vx0, vz0, gaz, h); } }
    for (const st of this.styki) { this.uderzyl = Math.max(this.uderzyl, st.v); if (st.v > 4) b.oszol = Math.max(b.oszol, zak(st.v * 0.055, 0.25, 0.8)); this.wgniec(st.x, st.z, st.nx, st.nz, st.v); this.wstrzas = Math.max(this.wstrzas, zak(st.v / 16)); }
    this.p.x = b.x; this.p.z = b.z; this.kurs = -b.f - Math.PI / 2; this.poslizg = Math.max(0, sli); this.wstrzas *= Math.exp(-dt / 0.16);
    // nachylenie od gruntu pod kołami, kołysanie nadwozia od przyspieszeń
    this.osadz(dt, kola || grunt); b.zawieszenie(dt, ax, ab); this.obrot += this.v * dt / R; this.uloz(); this.swiatla(ham, gaz < -0.02 && this.v < 0.3 ? 1 : 0);
    // kamera z tyłu idzie za kierunkiem jazdy, a nie za obrotem nadwozia w poślizgu
    const sz = Math.hypot(b.vx, b.vz), cel = sz > 4 && this.v > 0 ? Math.atan2(-b.vx, -b.vz) : this.kurs, dk = Math.atan2(Math.sin(cel - this.kurs), Math.cos(cel - this.kurs)) * 0.5 + this.kurs - this.kk; this.kk += Math.atan2(Math.sin(dk), Math.cos(dk)) * (1 - Math.exp(-dt / 0.32)); this.od = (this.od ?? 6.4) + (6.0 + Math.min(1.8, sz * 0.055) - (this.od ?? 6.4)) * (1 - Math.exp(-dt / 0.5));
  }
  // jak w grach: ściana nie zatrzymuje auta, tylko kieruje je wzdłuż siebie; prosto w ścianę auto się odbija, a z gazem samo się wykręca
  odbij(st, vx0, vz0, gaz, h) {
    const b = this.b, v0 = Math.hypot(vx0, vz0), c = Math.cos(b.f), s = Math.sin(b.f), przod = v0 > 0.6 ? Math.sign(vx0 * c + vz0 * s) || 1 : gaz < 0 ? -1 : 1; let tx = -st.nz, tz = st.nx, w = vx0 * tx + vz0 * tz; const k0 = przod * (c * tx + s * tz) + this.skr * 0.3; if (Math.abs(w) < 0.6 ? k0 < 0 : w < 0) { tx = -tx; tz = -tz; } w = Math.abs(w);
    if (st.v > 1.5 && w > v0 * 0.17) { const d = Math.min(v0 * 0.76, w * 1.9) - (b.vx * tx + b.vz * tz); if (d > 0) { b.vx += tx * d; b.vz += tz * d; } } if (st.v < 1 && Math.abs(gaz) < 0.05) return; const dk = Math.atan2(Math.sin(Math.atan2(tz * przod, tx * przod) - b.f), Math.cos(Math.atan2(tz * przod, tx * przod) - b.f)), m = st.v > 1.5 ? 2.6 : 26 * h; b.w += zak(zak(dk * 6, -3.2, 3.2) - b.w, -m, m);
  }
  // auto pchnięte przez inne, gdy nikt nim nie jedzie
  luzem(dt, grunt, blok, woda, odl, kola = null) { const b = this.b; b.x = this.p.x; b.z = this.p.z; b.y = this.p.y; b.f = bok(this.kurs); const n = Math.max(1, Math.ceil(dt / 0.015)), h = dt / n; for (let i = 0; i < n; i++) { toczy(b, h, 5); sciany(b, { odl, blok: (x, z, y) => blok(x, z, y) || grunt(x, z, y) < woda || Math.abs(grunt(x, z, y) - y) > 2.1 }); } this.p.x = b.x; this.p.z = b.z; this.kurs = -b.f - Math.PI / 2; this.osadz(dt, kola || grunt); b.zawieszenie(dt); this.uloz(); }
  // skąd patrzy kierowca albo kamera za autem (układ mapy): zwraca kurs widoku
  oko(widok, out) { if (widok === 'srodek') { const b = this.b, e = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.po, 0, b.pr, 'YXZ')); out.copy(OKO).applyQuaternion(e); out.y += b.un; out.applyQuaternion(this.q).add(this.p); return this.kurs; } const s = Math.sin(this.kk), c = Math.cos(this.kk), od = this.od ?? 6.4; out.set(this.p.x + s * od, this.p.y + 2.35, this.p.z + c * od); return this.kk; }
}
