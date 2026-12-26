import { mmss, RAMPA } from './czas.js';
import { J } from '../jezyk.js';
// Pasek czasu z tempem i zwolnieniami. Rysuje się na zwykłym płótnie, więc ten sam pasek jest na ekranie i na stoliku w goglach.
const K = { tlo: 'rgba(10,15,27,0.90)', rama: 'rgba(120,160,220,0.55)', przyc: '#22304c', nad: '#c9dcff', tekst: '#eef4ff', cichy: '#a9b8d8', tor: '#1a2340', gra: '#4f6fb0', strefa: '#ff8a3a', wyb: '#ffd34d', glowny: '#a8471c' };
export class Pasek {
  constructor(czas, sceny, plotno = document.createElement('canvas')) { this.c = czas; this.sceny = sceny; this.p = plotno; this.g = plotno.getContext('2d'); this.pelny = false; this.dod = []; this.linie = []; this.hover = null; this.B = []; this.W = 1024; this.ps = 1; this.ost = ''; }
  // rozmiar logiczny; na wąskim telefonie przyciski układają się w więcej rzędów
  rozmiar(W, ps = 1) { if (W === this.W && ps === this.ps) return; this.W = W; this.ps = ps; this.ost = ''; }
  uklad() {
    const W = this.W, w = W < 700, B = [], m = 16, od = 10; let y = 14; const rzad = (L, h, kol = L.length) => { for (let i = 0; i < L.length; i += kol) { const R = L.slice(i, i + kol), s = R.reduce((a, b) => a + (b.waga || 1), 0), sz = W - 2 * m - (R.length - 1) * od; let x = m; for (const b of R) { const bw = (sz * (b.waga || 1)) / s; B.push({ ...b, x, y, w: bw, h }); x += bw + od; } y += h + od; } };
    this.linie.forEach((l, i) => B.push({ napis: l[0], kol: l[1], x: m, y: y + i * 32, w: W - 2 * m, h: 32 })); if (this.linie.length) y += this.linie.length * 32 + 6;
    B.push({ id: 'os', x: 0, y, w: W, h: w ? 128 : 134, ciag: 1 }); y += (w ? 128 : 134) + 4;
    const c = this.c, tr = [{ id: 'poczatek', t: J('Od nowa', 'Restart') }, { id: 'wstecz', t: '◀ 10 s' }, { id: 'graj', t: c.gra ? J('Pauza', 'Pause') : c.t > 0 && c.t < c.koniec ? J('▶ Dalej', '▶ Resume') : '▶ Start', kol: K.glowny, waga: 1.5 }, { id: 'naprzod', t: '10 s ▶' }, { id: 'wiecej', t: this.pelny ? J('Mniej', 'Less') : w ? J('Tempo', 'Speed') : J('Tempo i zwolnienia', 'Speed and slow-downs'), waga: w ? 1 : 1.5 }]; rzad(tr, w ? 58 : 66);
    if (this.pelny) { if (w) { B.push({ id: 'tempo', x: 0, y, w: W, h: 78, ciag: 1 }); y += 84; rzad([{ id: 'wolniej', t: J('Wolniej', 'Slower') }, { id: 'normalnie', t: J('Tempo ×1', 'Speed ×1') }, { id: 'szybciej', t: J('Szybciej', 'Faster') }], 54); } else { B.push({ id: 'wolniej', t: J('Wolniej', 'Slower'), x: m, y, w: 150, h: 76 }, { id: 'tempo', x: m + 160, y, w: W - 2 * m - 480, h: 76, ciag: 1 }, { id: 'szybciej', t: J('Szybciej', 'Faster'), x: W - m - 310, y, w: 150, h: 76 }, { id: 'normalnie', t: J('Tempo ×1', 'Speed ×1'), x: W - m - 150, y, w: 150, h: 76 }); y += 86; }
      const z = c.strefy[c.wyb] ? 0 : 1; rzad([{ id: 'dodaj', t: J('Dodaj tutaj', 'Add here'), waga: w ? 1 : 1.2 }, { id: 'usun', t: J('Usuń', 'Delete'), sl: z }, { id: 'slabiej', t: J('Słabiej', 'Weaker'), sl: z }, { id: 'mocniej', t: J('Mocniej', 'Stronger'), sl: z }, { id: 'krocej', t: J('Krócej', 'Shorter'), sl: z }, { id: 'dluzej', t: J('Dłużej', 'Longer'), sl: z }, { id: 'zapisz', t: J('Zapisz', 'Save') }, { id: 'domyslne', t: J('Domyślne', 'Defaults'), waga: w ? 1 : 1.15 }], w ? 54 : 66, w ? 4 : 8); }
    for (const R of this.dod) rzad(R, w ? 54 : 62); this.H = Math.round(y + 6); return (this.B = B);
  }
  // punkt w jednostkach logicznych → przycisk
  traf(x, y) { return this.B.find((b) => b.id && x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h + 4) || null; }
  ulamek(b, x) { const kr = b.id === 'os' ? 30 : 34; return Math.max(0, Math.min(1, (x - b.x - kr) / (b.w - 2 * kr))); }
  // zwraca nazwę akcji, której pasek sam nie obsłużył
  nacisnij(x, y) { const b = this.traf(x, y); this.trzyma = null; if (!b) return null; if (b.ciag) { this.trzyma = b.id; const f = this.ulamek(b, x); if (b.id === 'os') this.c.nacisnij(f); else this.c.fTempo = f; return null; } if (b.id === 'wiecej') { this.pelny = !this.pelny; return null; } return this.c.akcja(b.id) ? null : b.id; }
  ciagnij(x) { const b = this.trzyma && this.B.find((q) => q.id === this.trzyma); if (!b) return; const f = this.ulamek(b, x); if (b.id === 'os') this.c.ciagnij(f); else this.c.fTempo = f; }
  pusc() { this.trzyma = null; this.c.ciagnie = null; }
  rysuj() {
    const c = this.c, W = this.W, w = W < 700, B = this.uklad(), H = this.H, kom = c.kom && performance.now() < c.kom.do ? c.kom.t : ''; const klucz = [W, H, this.ps, Math.round((c.t / c.koniec) * W * 1.5), Math.floor(c.t), c.gra, c.tempo.toFixed(3), c.predkosc.toFixed(2), c.wyb, JSON.stringify(c.strefy), kom, this.hover, this.pelny, JSON.stringify(this.dod), JSON.stringify(this.linie)].join('|'); if (klucz === this.ost) return false; this.ost = klucz;
    const p = this.p, g = this.g, pw = Math.round(W * this.ps), ph = Math.round(H * this.ps); if (p.width !== pw || p.height !== ph) { p.width = pw; p.height = ph; this.nowyRozmiar = true; } g.setTransform(this.ps, 0, 0, this.ps, 0, 0); g.clearRect(0, 0, W, H); g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, 22); g.fillStyle = K.tlo; g.fill(); g.strokeStyle = K.rama; g.lineWidth = 2; g.stroke();
    const tx = (t, x, y, f, kol, al = 'center', max = 1e4) => { g.fillStyle = kol; g.textAlign = al; do g.font = `600 ${f}px system-ui, sans-serif`; while (g.measureText(t).width > max && --f > 9); g.fillText(t, x, y); };
    for (const b of B) {
      if (b.napis !== undefined) { tx(b.napis, b.x + 6, b.y + 23, 22, b.kol || K.cichy, 'left', b.w - 12); continue; }
      if (b.id === 'os') { this.rysujOs(b, tx, kom, w); continue; }
      if (b.id === 'tempo') { const x0 = b.x + 34, x1 = b.x + b.w - 34, y = b.y + 54, X = x0 + (x1 - x0) * c.fTempo, x1x = x0 + (x1 - x0) * (Math.log(5) / Math.log(25)); tx(`${J("Tempo", 'Speed')} ×${String(+c.tempo.toFixed(2)).replace('.', J(',', '.'))}  ·  ${J('całość', 'total')} ${mmss(c.trwa())}`, b.x + b.w / 2, b.y + 24, 21, K.tekst, 'center', b.w - 20); g.fillStyle = K.tor; g.beginPath(); g.roundRect(x0, y - 6, x1 - x0, 12, 6); g.fill(); g.fillStyle = K.cichy; g.fillRect(x1x - 1, y - 11, 2, 22); g.fillStyle = K.gra; g.beginPath(); g.roundRect(x0, y - 6, Math.max(12, X - x0), 12, 6); g.fill(); g.fillStyle = this.hover === 'tempo' ? K.wyb : '#fff'; g.beginPath(); g.arc(X, y, 12, 0, 7); g.fill(); continue; }
      const h = this.hover === b.id; g.globalAlpha = b.sl ? 0.45 : 1; g.fillStyle = h ? K.nad : b.kol || K.przyc; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 12); g.fill(); tx(b.t, b.x + b.w / 2, b.y + b.h / 2 + 8, b.id === 'graj' ? 27 : 23, h ? '#0b1220' : K.tekst, 'center', b.w - 12); g.globalAlpha = 1;
    } return true;
  }
  rysujOs(b, tx, kom, w) {
    const c = this.c, g = this.g, x0 = b.x + 30, x1 = b.x + b.w - 30, y = b.y + 84, X = (t) => x0 + (x1 - x0) * Math.max(0, Math.min(1, t / c.koniec)), z = c.strefy[c.wyb]; let i = 0; while (i < this.sceny.length - 1 && this.sceny[i + 1][0] <= c.t + 0.01) i++;
    tx(`${mmss(c.t)} / ${mmss(c.koniec)}`, x0 - 10, b.y + 28, w ? 21 : 25, K.tekst, 'left'); const v = c.predkosc, wol = Math.abs(v - 1) > 0.02 ? `  ·  ×${v.toFixed(2).replace('.', ',')}` : ''; const tyt = kom || (z ? `Zwolnienie ${c.wyb + 1}/${c.strefy.length}: ${(1 / z.f).toFixed(1).replace('.0', '').replace('.', ',')}× wolniej, trwa ${Math.round(c.trwa(Math.max(0, z.at - z.half - RAMPA), Math.min(c.koniec, z.at + z.half + RAMPA)))} s` : this.sceny[i][1] + wol); tx(tyt + (c.niezapisane && !kom ? '  ·  niezapisane' : ''), x1 + 10, b.y + 28, w ? 19 : 23, kom ? K.wyb : z ? K.wyb : K.tekst, 'right', b.w - (w ? 170 : 220));
    g.fillStyle = K.tor; g.beginPath(); g.roundRect(x0, y - 7, x1 - x0, 14, 7); g.fill(); g.fillStyle = K.gra; g.beginPath(); g.roundRect(x0, y - 7, Math.max(14, X(c.t) - x0), 14, 7); g.fill();
    // zwolnienia: górka, wyższa = mocniejsze, szersza = dłuższe
    c.strefy.forEach((q, n) => { const a = X(q.at - q.half - RAMPA), d = X(q.at + q.half + RAMPA), ia = X(q.at - q.half), id = X(q.at + q.half), h = 9 + 26 * Math.min(1, Math.log(1 / q.f) / Math.log(1 / 0.06)), yy = y - 7; g.fillStyle = n === c.wyb ? K.wyb : K.strefa; g.beginPath(); g.moveTo(a - 2, yy); g.bezierCurveTo((a + ia) / 2, yy, (a + ia) / 2, yy - h, ia, yy - h); g.lineTo(id, yy - h); g.bezierCurveTo((id + d) / 2, yy - h, (id + d) / 2, yy, d + 2, yy); g.closePath(); g.fill(); if (n === c.wyb) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } });
    let kon = -1e9; g.fillStyle = K.cichy; this.sceny.forEach(([t, , kr]) => { const x = X(t); g.fillStyle = 'rgba(200,215,245,0.8)'; g.fillRect(x - 1, y - 7, 2, 18); if (!kr) return; g.font = `500 ${w ? 14 : 16}px system-ui, sans-serif`; const s = g.measureText(kr).width; const l = Math.max(x0 - 12, Math.min(x1 + 12 - s, x - s / 2)); if (l < kon + 9) return; kon = l + s; tx(kr, l, y + 30, w ? 14 : 16, K.cichy, 'left'); });
    g.fillStyle = this.hover === 'os' ? K.wyb : '#fff'; g.beginPath(); g.arc(X(c.t), y, 13, 0, 7); g.fill();
  }
}
