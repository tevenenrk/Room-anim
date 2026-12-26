import { J } from '../jezyk.js';
// Czas animacji: odtwarzanie, przewijanie, tempo i strefy zwolnień (jak w trybie Podróż w vr-cosmos, tylko na osi sekund).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), gl = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
export const TEMPO_MIN = 0.2, TEMPO_MAX = 5, RAMPA = 1.1;                 // rampa: tyle sekund animacji trwa łagodne hamowanie
const SILY = [0.8, 0.65, 0.5, 0.35, 0.25, 0.15, 0.1, 0.06], POLOWY = [0.4, 0.8, 1.5, 2.5, 4, 6, 9, 14], KLUCZ = 'room-anim-rakieta-tempo';
const json = (s, tempo) => JSON.stringify([+tempo.toFixed(3), s.map((z) => [+z.at.toFixed(2), z.f, z.half])]);
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export class Czas {
  constructor(koniec, domyslne, pamiec) {
    this.koniec = koniec; this.domyslne = domyslne; this.pamiec = pamiec; this.t = 0; this.gra = false; this.tempo = 1; this.wyb = -1; this.ciagnie = null; this.kom = null; this.skok = 0;
    this.strefy = this.kopia(); this.zapisane = json(this.strefy, 1); let s = null; try { s = JSON.parse(pamiec?.getItem(KLUCZ)); } catch { /* uszkodzony zapis albo brak pamięci: zostają domyślne */ }
    if (Array.isArray(s) && Number.isFinite(s[0]) && Array.isArray(s[1]) && s[1].every((z) => Array.isArray(z) && z.length === 3 && z.every(Number.isFinite))) { this.tempo = clamp(s[0], TEMPO_MIN, TEMPO_MAX); this.strefy = s[1].map(([at, f, half]) => ({ at: clamp(at, 0, koniec), f: clamp(f, 0.02, 1), half: clamp(half, 0.1, 30) })); this.zapisane = json(this.strefy, this.tempo); }
  }
  kopia() { return this.domyslne.map(([at, f, half]) => ({ at, f, half })); }
  mnoznik(t = this.t) { let m = 1; for (const z of this.strefy) m = Math.min(m, 1 - (1 - z.f) * (1 - gl(Math.abs(t - z.at), z.half, z.half + RAMPA))); return m; }
  get predkosc() { return this.tempo * this.mnoznik(); }
  krok(dt) { if (!this.gra) return; for (let i = 0; i < 4; i++) this.t = Math.min(this.koniec, this.t + (dt / 4) * this.predkosc); if (this.t >= this.koniec) this.gra = false; }
  przelacz() { if (!this.gra && this.t >= this.koniec) this.idz(0); this.gra = !this.gra; }
  idz(t) { this.t = clamp(t, 0, this.koniec); this.skok++; }
  ustawTempo(v) { this.tempo = clamp(Math.abs(v - 1) < 0.04 ? 1 : v, TEMPO_MIN, TEMPO_MAX); }
  get fTempo() { return Math.log(this.tempo / TEMPO_MIN) / Math.log(TEMPO_MAX / TEMPO_MIN); }
  set fTempo(f) { this.ustawTempo(TEMPO_MIN * (TEMPO_MAX / TEMPO_MIN) ** clamp(f, 0, 1)); }
  // ile sekund potrwa odcinek osi przy obecnym tempie
  trwa(a = 0, b = this.koniec) { const n = Math.max(20, Math.ceil((b - a) / 0.25)), h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += h / (this.tempo * this.mnoznik(a + (i + 0.5) * h)); return s; }
  get niezapisane() { return json(this.strefy, this.tempo) !== this.zapisane; }
  powiedz(t) { this.kom = { t, do: performance.now() + 2600 }; }
  // naciśnięcie paska: blisko strefy – wybierz ją (można ją przeciągnąć), gdzie indziej – przewiń tam
  nacisnij(f) { let b = -1, d = 0.014; this.strefy.forEach((z, i) => { const q = Math.abs(z.at / this.koniec - f); if (q < d) { d = q; b = i; } }); this.wyb = b; this.ciagnie = b >= 0 ? { f, ruszone: false } : null; if (b < 0) this.idz(f * this.koniec); }
  ciagnij(f) { const z = this.strefy[this.wyb]; if (!this.ciagnie || !z) { this.idz(f * this.koniec); return; } if (!this.ciagnie.ruszone && Math.abs(f - this.ciagnie.f) < 0.006) return; this.ciagnie.ruszone = true; z.at = clamp(f, 0, 1) * this.koniec; this.uporzadkuj(); }
  uporzadkuj() { const z = this.strefy[this.wyb]; this.strefy.sort((a, b) => a.at - b.at); this.wyb = z ? this.strefy.indexOf(z) : -1; }
  akcja(a) {
    const z = this.strefy[this.wyb], krokiem = (T, v, d) => { let i = 0; T.forEach((x, k) => { if (Math.abs(x - v) < Math.abs(T[i] - v)) i = k; }); return T[clamp(i + d, 0, T.length - 1)]; };
    if (a === 'graj') this.przelacz(); else if (a === 'wstecz') this.idz(this.t - 10); else if (a === 'naprzod') this.idz(this.t + 10); else if (a === 'poczatek') this.idz(0); else if (a === 'wolniej') this.fTempo -= 0.1; else if (a === 'szybciej') this.fTempo += 0.1; else if (a === 'normalnie') this.tempo = 1;
    else if (a === 'dodaj') { const n = this.strefy.findIndex((q) => Math.abs(q.at - this.t) < 1); if (n >= 0) { this.wyb = n; this.powiedz(J('Tu już jest zwolnienie, wybrane', 'There is already a slow-down here, selected')); } else { this.strefy.push({ at: this.t, f: 0.35, half: 1.5 }); this.wyb = this.strefy.length - 1; this.uporzadkuj(); this.powiedz(J('Dodano zwolnienie w tym miejscu', 'Slow-down added here')); } }
    else if (a === 'zapisz') { try { const j = json(this.strefy, this.tempo); this.pamiec.setItem(KLUCZ, j); this.zapisane = j; this.powiedz(J('Zapisano, zostanie po ponownym otwarciu', 'Saved, it will be kept next time')); } catch { this.powiedz(J('Przeglądarka nie pozwala zapisać', 'The browser does not allow saving')); } }
    else if (a === 'domyslne') { this.strefy = this.kopia(); this.tempo = 1; this.wyb = -1; this.powiedz(J('Przywrócono domyślne. Zapisz, żeby zostały', 'Defaults restored. Save to keep them')); }
    else if (['usun', 'slabiej', 'mocniej', 'krocej', 'dluzej'].includes(a)) { if (!z) this.powiedz(J('Najpierw wybierz zwolnienie na pasku albo dodaj nowe', 'First pick a slow-down on the bar or add a new one')); else if (a === 'usun') { this.strefy.splice(this.wyb, 1); this.wyb = -1; this.powiedz(J('Usunięto zwolnienie', 'Slow-down removed')); } else if (a === 'slabiej') z.f = krokiem(SILY, z.f, -1); else if (a === 'mocniej') z.f = krokiem(SILY, z.f, 1); else if (a === 'krocej') z.half = krokiem(POLOWY, z.half, -1); else z.half = krokiem(POLOWY, z.half, 1); }
    else return false; return true;
  }
}
