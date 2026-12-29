import { bin, MI } from './miasta.js';

// Mapa dla aut: dokładne ściany, murki i krawędzie przy jezdniach (co 0,5 m, liczone z siatki budynków przez narzedzia/kolobrzeg/jezdnie.py), pnie drzew jako koła i drugi poziom pod estakadami.
// Mapa dla pieszych (ulice.js) ma oczka 1 m, więc przy murkach i drzewach zatrzymywała auto w pustym miejscu. Zaparkowanych aut i drobnych przedmiotów tu nie ma: to osobne bryły (zderzenia.js, rozbite.js).
// Odległości są w tej samej umowie co w fizyka.js: poniżej 0,2 coś stoi. y: wysokość auta, wybiera poziom (na wiadukcie albo pod nim).
const KP = 8, BRAK = 65535, WOLNE = 65534, ZERO = 0.06;
export class Jazda {
  static async wczytaj(ulice, miasto) { let b = null; try { b = await bin(MI.kat + 'jazda.bin'); } catch (e) { console.warn('jazda', e); } return new Jazda(ulice, miasto, b); }
  constructor(ulice, miasto, b) {
    this.ul = ulice; this.zd = this.rozb = null; if (b) { let n; [this.X, this.Z, this.nx, this.nz, n] = new Int32Array(b, 0, 5); const m = this.nx * this.nz; this.id = new Uint16Array(b, 20, m); this.T = new Int8Array(b, 20 + m * 2 + (-(m * 2) & 3), n * 1024); }
    // pnie: krzewy (gatunek 4) nie zatrzymują auta
    this.D = new Map(); for (const m of miasto.L) { if (!m?.drz) continue; const { poz, dan } = m.drz; for (let i = 0; i < poz.length; i += 4) { if (dan[i + 1] === 4) continue; const k = Math.floor(poz[i] / KP) * 4096 + Math.floor(poz[i + 2] / KP); if (!this.D.has(k)) this.D.set(k, []); this.D.get(k).push([poz[i], poz[i + 2], Math.max(0.24, Math.min(0.5, 0.017 * poz[i + 3] + 0.06)), poz[i + 1]]); } }
  }
  kom(i, j) { const a = i >> 5, c = j >> 5; if (i < 0 || j < 0 || a >= this.nx || c >= this.nz) return null; const t = this.id[c * this.nx + a]; return t === BRAK ? null : t === WOLNE ? 100 : this.T[t * 1024 + (j & 31) * 32 + (i & 31)]; }
  // metry do krawędzi muru z dokładnej mapy albo null (daleko od jezdni)
  mur(x, z) { if (!this.id) return null; const u = (x - this.X) * 2 - 0.5, v = (z - this.Z) * 2 - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = this.kom(i, j); if (p === null) return null; const q = this.kom(i + 1, j) ?? p, r = this.kom(i, j + 1) ?? p, s = this.kom(i + 1, j + 1) ?? p; return ((p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b) * 0.02; }
  pien(x, z) { let n = 9; const I = Math.floor(x / KP), J = Math.floor(z / KP), fx = x / KP - I, fz = z / KP - J; for (let i = I - (fx < 0.2); i <= I + (fx > 0.8); i++) for (let j = J - (fz < 0.2); j <= J + (fz > 0.8); j++) { const L = this.D.get(i * 4096 + j); if (L) for (const [a, b, r] of L) { const d = Math.hypot(x - a, z - b) - r; if (d < n) n = d; } } return n; }
  // piętro pod estakadą, jeśli auto jest bliżej niego niż płyty
  dol(x, z, y) { if (y === undefined || !this.ul.P2) return null; const q = this.ul.pietro(x, z); return q && Math.abs(this.ul.podl(x, z, true) - y) < Math.abs(this.ul.podl(x, z) - y) - 0.02 ? q : null; }
  grunt(x, z, y) { return this.ul.podl(x, z, !!this.dol(x, z, y)); }
  odl(x, z, y) { const q = this.dol(x, z, y); if (q) return this.ul.bil(q.od, x, z, q) * 0.05; const m = this.mur(x, z); return m === null ? this.ul.odl(x, z) : Math.min(m + ZERO, this.pien(x, z) + 0.2); }
  // zbite: czy omijać przedmioty, które jeszcze stoją (dla aut bez gracza)
  blok(x, z, y, zbite = false) { const d = this.odl(x, z, y); if (d >= 0.2) return false; if (this.dol(x, z, y) || this.mur(x, z) !== null) return true; return !this.zd?.parkowane(x, z) && !this.rozb?.przejezdne(x, z, d, zbite); }
}
