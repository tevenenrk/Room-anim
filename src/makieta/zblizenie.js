import * as THREE from 'three';
import { Trawa } from './trawa.js';
import { Drobiazgi } from './drobiazgi.js';
import { Zycie } from './zycie.js';

// Wszystko, co pojawia się dopiero z bliska: trawa i kwiaty, drobne przedmioty, życie na ulicach. Każda część sama decyduje, co widać z danego miejsca i z jakiej odległości.
export class Zblizenie {
  static async wczytaj(miasto, ulice, renderer, swiat = {}) { const z = new Zblizenie(miasto, ulice), C = [Trawa, Drobiazgi, Zycie], wsp = { multi: renderer.extensions.has('WEBGL_multi_draw') }; for (const K of C) { const c = await K.wczytaj(miasto, ulice, wsp); Object.assign(c, swiat); z.C.push(c); z.g.add(c.g); await new Promise((r) => setTimeout(r, 30)); } return z; }
  constructor(miasto, ulice) { this.miasto = miasto; this.ulice = ulice; this.g = new THREE.Group(); this.C = []; this.t = 0; }
  krok(dt, oko, kier, kat, jest) { this.t += dt; const nad = oko.y - this.miasto.wys(oko.x, oko.z); for (const c of this.C) { c.jakosc = this.miasto.jakosc; c.krok(oko, nad, jest, { dt, t: this.t, kier, kat, wid: this.miasto.wid }); } }
}
