import { Pudlo, sciany, zderz, toczy, katr } from '../bohater/fizyka.js';
import { ktory } from './arkusze.js';
import { WYM } from './auta.js';

// Zderzenia aut na ulicach: auto gracza trafia w zaparkowane i jadące, one odlatują z własną masą i obrotem, wpadają na następne auta i ściany.
// Zaparkowane zostają tam, gdzie stanęły (wracają na miejsce, gdy gracz jest daleko). Jadące po chwili ruszają i wracają na swój pas, a niewidoczne wracają od razu.
// a.zb: 'leci' (rusza się po uderzeniu), 'wraca' (kierowca wraca na pas), 'stoi'; a.cia: bryła z fizyka.js
const zak = (x, a, b) => Math.max(a, Math.min(b, x)), WODA = 14.25, KR = 8;
export class Zderzenia {
  constructor({ miasto, ulice, auta, woz }) {
    Object.assign(this, { miasto, ul: ulice, auta, woz }); this.L = []; this.K = []; this.siatka = new Map(); this.n = 0; this.ud = []; this.tarcie = 0; this.brudne = false; this.rozb = null; this.ludzie = [];
    this.jz = null; this.grunt = (x, z, y) => this.jz ? this.jz.grunt(x, z, y) : this.ul.podl(x, z); const u = ulice, poza = (x, z) => x < u.X + 1 || z < u.Z + 1 || x > u.X + u.w - 1 || z > u.Z + u.h - 1;      // za mapą chodzenia nie ma ścian do sprawdzenia
    this.T = { odl: (x, z, y) => this.jz ? this.jz.odl(x, z, y) : u.odl(x, z), blok: (x, z, y) => { if (poza(x, z)) return false; if (this.jz) { if (this.jz.blok(x, z, y, true)) return true; } else { const d = u.odl(x, z); if (d < 0.2 && !this.parkowane(x, z) && !this.rozb?.przejezdne(x, z, d, true)) return true; } const g = this.grunt(x, z, y); return g < WODA || Math.abs(g - y) > 2.1; } };
  }
  // miejsca, w których mapa chodzenia ma wpisane zaparkowane auto
  spis() { const S = this.auta.St; for (; this.n < S.length; this.n++) { const a = S[this.n], o = a.org; o.c = Math.cos(o.k); o.s = Math.sin(o.k); for (let i = Math.floor((o.x - 3) / KR); i <= Math.floor((o.x + 3) / KR); i++) for (let j = Math.floor((o.z - 3) / KR); j <= Math.floor((o.z + 3) / KR); j++) { const k = i * 4096 + j; if (!this.siatka.has(k)) this.siatka.set(k, []); this.siatka.get(k).push(a); } } }
  parkowane(x, z) { const L = this.siatka.get(Math.floor(x / KR) * 4096 + Math.floor(z / KR)); if (L) for (const { org: o } of L) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c + dz * o.s) < 2.5 && Math.abs(-dx * o.s + dz * o.c) < 1.42) return true; } return false; }
  // czy stoi tu auto przesunięte zderzeniem
  zajete(x, z) { for (const a of this.L) { const b = a.cia, c = Math.cos(b.f), s = Math.sin(b.f), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c + dz * s) < b.hl + 0.2 && Math.abs(-dx * s + dz * c) < b.hw + 0.2) return true; } return false; }
  cialo(a) { const W = WYM[a.typ ??= this.auta.typ(a.z0 ??= Math.random())]; a.cia ??= new Pudlo(W); return a.cia; }
  // stan bryły z auta, które jeszcze jedzie albo stoi zwyczajnie
  wczytaj(a) { const b = this.cialo(a), v = a.stoi ? 0 : a.vv ?? a.v; b.x = a.x; b.y = a.y; b.z = a.z; b.f = a.k; b.vx = Math.cos(a.k) * v; b.vz = Math.sin(a.k) * v; b.w = b.po = b.pr = b.un = b.vpo = b.vpr = b.vun = 0; return b; }
  // auta w pobliżu punktu
  obok(x, z, r, L = [], y = this.woz.A.p.y) { for (const a of this.auta.St) if (Math.abs(a.x - x) < r && Math.abs(a.z - z) < r) L.push(a); for (const j of this.miasto.ruch.jada) if (j.x !== undefined && j.k !== undefined && Math.abs(j.x - x) < r && Math.abs(j.z - z) < r && Math.abs(j.y - y) < 3) L.push(j); return L; }
  budz(a) {
    if (a.pol) { this.policja?.uderzony(a); return; } a.cisza = 0; if (a.zb === 'leci') return; const nowe = !a.zb; a.zb = 'leci'; a.lezy = false; a.t = 0; if (!nowe) { if (a.stoi) this.kartaP(a, -60); return; } this.L.push(a); a.dy = a.stoi ? a.y - this.grunt(a.x, a.z, a.y) : 0; if (a.stoi) { this.kartaP(a, -60); this.zwolnij(a); }
  }
  // daleki model auta (i jego cień na mapie cieni): miejsce po przesunięciu, a w ruchu schowany pod ziemią
  kartaP(a, y) { a.iP.array.set([a.x, y ?? a.y, a.z, a.k], a.i * 4); a.iP.needsUpdate = true; this.brudne = true; }
  // po ruszonym aucie zostaje wolne miejsce także dla pieszych
  zwolnij(a) { const u = this.ul, o = a.org; a.mapa = []; for (let i = Math.floor(o.x - u.X - 3.2); i <= o.x - u.X + 3.2; i++) for (let j = Math.floor(o.z - u.Z - 3.2); j <= o.z - u.Z + 3.2; j++) { if (i < 0 || j < 0 || i >= u.w || j >= u.h) continue; const dx = u.X + i + 0.5 - o.x, dz = u.Z + j + 0.5 - o.z, q = j * u.w + i; if (Math.abs(dx * o.c + dz * o.s) < 2.7 && Math.abs(-dx * o.s + dz * o.c) < 1.55 && u.od[q] < 16) { a.mapa.push([q, u.od[q]]); u.od[q] = 16; } } }
  oddaj(a) { const i = this.L.indexOf(a); if (i >= 0) this.L.splice(i, 1); a.zb = null; a.lezy = false; a.wgn = null; a.awar = 0; if (a.kol0) { a.kol = a.kol0; a.kol0 = null; } if (a.typ0 !== undefined) { a.typ = a.typ0; a.typ0 = undefined; } a.spal = a.skradz = false; a.zyc = undefined; a.zapal = 0; if (a.stoi) { Object.assign(a, { x: a.org.x, y: a.org.y, z: a.org.z, k: a.org.k }); this.kartaP(a); for (const [q, v] of a.mapa || []) this.ul.od[q] = v; a.mapa = null; } }
  wszystko() { for (const a of [...this.L]) this.oddaj(a); }
  // wgniecenie auta a w punkcie (x, z), siła działa w stronę (nx, nz)
  wgniec(a, x, z, nx, nz, v) { if (v < 3) return; const b = a.cia, c = Math.cos(b.f), s = Math.sin(b.f), dx = x - b.x, dz = z - b.z, gl = zak((v - 2.2) * 0.015, 0.02, 0.24), w = a.wgn; if (w && w.gl > gl * 1.4) { w.gl = Math.min(0.26, w.gl + gl * 0.3); return; } a.wgn = { x: zak(dx * c + dz * s, -b.hl, b.hl), z: zak(-dx * s + dz * c, -b.hw, b.hw), gl: Math.max(gl, w?.gl || 0), k: Math.atan2(-nx * s + nz * c, nx * c + nz * s) }; }
  zdarzenie(v, x, y, z, nx, nz, gracz, sz = 0) { if (v > 0.8) this.ud.push({ v, x, y, z, nx, nz, gracz, sz }); }

  // przed ruchem gracza: kto jest w zasięgu
  przygotuj(dt) { this.spis(); const A = this.woz.A; this.K.length = 0; if (!this.woz.w) return; this.obok(A.p.x, A.p.z, 7 + Math.abs(A.v) * dt * 2, this.K); for (const a of this.K) if (!a.zb) this.wczytaj(a); }
  // w każdym drobnym kroku jazdy: auto gracza (b) z sąsiadami
  gracz(b) { for (const a of this.K) { const c = a.cia, dx = c.x - b.x, dz = c.z - b.z; if (dx * dx + dz * dz > 34) continue; const r = zderz(b, c); if (!r) continue; this.budz(a); if (r.v > 0.3) { const A = this.woz.A; A.wgniec(r.x, r.z, -r.nx, -r.nz, r.v * 0.8); this.wgniec(a, r.x, r.z, r.nx, r.nz, r.v); if (r.v > 4) b.oszol = Math.max(b.oszol, zak(r.v * 0.045, 0.2, 0.7)); A.wstrzas = Math.max(A.wstrzas, zak(r.v / 18, 0, 1)); this.zdarzenie(r.v, r.x, b.y, r.z, r.nx, r.nz, true); if (a.stoi && r.v > 2.5 && a.z0 * 7 % 1 < 0.6) a.alarm = 9; if (!a.stoi) a.szok = 1.2 + r.v * 0.12; } } }

  // po ruchu gracza: lot i toczenie uderzonych, zderzenia łańcuchowe, powroty. oko, kier: skąd i dokąd patrzy gracz
  krok(dt, oko, kier) {
    if (!this.L.length) return; const A = this.woz.A, n = Math.max(1, Math.min(8, Math.ceil(dt / 0.0125))), h = dt / n, R = this.L.filter((a) => a.zb === 'leci' && !(a.cisza > 0.5)); if (R.length) {
      for (const a of R) { a.ob = this.obok(a.cia.x, a.cia.z, 6.5).filter((q) => q !== a); for (const q of a.ob) if (!q.zb) this.wczytaj(q); a.cia.y = this.grunt(a.cia.x, a.cia.z, a.cia.y); }
      const gr = this.woz.stan && !this.woz.w ? A : null; if (gr) { gr.b.x = gr.p.x; gr.b.z = gr.p.z; gr.b.y = gr.p.y; gr.b.f = -gr.kurs - Math.PI / 2; }
      for (let i = 0; i < n; i++) for (const a of R) {
        const b = a.cia; if (a.cisza > 0.3 && Math.hypot(b.vx, b.vz) < 0.05) continue; toczy(b, h, a.stoi ? 5.5 : a.t > 0.5 ? 6.5 : 3); const s = sciany(b, this.T, 0.25); if (s && s.v > 0.5) { this.wgniec(a, s.x, s.z, s.nx, s.nz, s.v); this.zdarzenie(s.v, s.x, b.y, s.z, s.nx, s.nz, false); }
        for (const q of a.ob) { const dx = q.cia.x - b.x, dz = q.cia.z - b.z; if (dx * dx + dz * dz > 34) continue; const r = zderz(b, q.cia); if (!r) continue; if (r.v > 0.12 || Math.hypot(q.cia.vx, q.cia.vz) > 0.1) this.budz(q); if (r.v > 0.8) { this.wgniec(a, r.x, r.z, -r.nx, -r.nz, r.v); this.wgniec(q, r.x, r.z, r.nx, r.nz, r.v); this.zdarzenie(r.v, r.x, b.y, r.z, r.nx, r.nz, false); if (!q.stoi) q.szok = 2; } }
        if (gr) { const r = zderz(b, gr.b); if (r && r.v > 0.1) { gr.luz = 1.5; gr.p.x = gr.b.x; gr.p.z = gr.b.z; gr.wgniec(r.x, r.z, r.nx, r.nz, r.v); this.wgniec(a, r.x, r.z, -r.nx, -r.nz, r.v); this.zdarzenie(r.v, r.x, b.y, r.z, r.nx, r.nz, false); } }
      } }
    for (const a of [...this.L]) {
      if (a.skradz) { if (Math.hypot(a.org.x - oko.x, a.org.z - oko.z) > 260) this.oddaj(a); continue; } const b = a.cia; a.t += dt; if (a.zb === 'leci') { const v = Math.hypot(b.vx, b.vz); b.zawieszenie(dt); a.cisza = v < 0.06 && Math.abs(b.w) < 0.05 ? (a.cisza || 0) + dt : 0; if (a.cisza > 1.2) { if (a.stoi) { if (!a.lezy && Math.abs(b.un) + Math.abs(b.po) + Math.abs(b.pr) < 0.012) { a.lezy = true; this.kartaP(a); } } else if (a.spal) { if (!a.lezy) a.cisza = 1.3; } else if (a.cisza > 1.4 + (a.szok || 1)) { a.zb = 'wraca'; a.t = 0; a.cel = null; a.wst = 0; a.stal = 0; } } } else if (a.zb === 'wraca') { this.wracaj(a, dt); if (!a.zb) continue; }
      if (!a.lezy || a.zb === 'wraca') { a.x = b.x; a.z = b.z; a.k = b.f; const c = Math.cos(b.f), s = Math.sin(b.f), q = this.grunt(b.x, b.z, a.y), g = isFinite(q) ? q : a.y; if (a.dy) a.dy *= Math.exp(-dt * Math.hypot(b.vx, b.vz) * 0.8); a.y += (g + a.dy - a.y) * (1 - Math.exp(-dt / 0.06)); void c; void s; if (a.vv !== undefined) a.vv = Math.max(0, b.wzdl); }
      if (a.alarm > 0) a.alarm -= dt; a.awar = a.spal ? 0 : a.alarm > 0 || !a.stoi ? (a.t * 1.5 + a.z0) % 1 < 0.5 ? 1 : 0 : 0;
      // daleko albo poza widokiem wszystko wraca do zwykłego stanu
      const dx = a.x - oko.x, dz = a.z - oko.z, d = Math.hypot(dx, dz), tyl = kier && (dx * kier.x + dz * kier.z) < d * 0.2; if (a.stoi ? d > 260 || d > 170 && tyl : d > 150 || d > 45 && tyl && a.t > 3) { if (!a.stoi) { const w = this.naTrasie(a); a.u = w.u; a.k = w.k; a.ex = 0; a.vv = a.v; } this.oddaj(a); }
    }
  }
  naTrasie(a) { const R = this.miasto.ruch; let n = null; for (let d = -40; d <= 40; d += 1) { const w = R.poz(a, a.u + d), q = Math.hypot(w.x - a.cia.x, w.z - a.cia.z); if (!n || q < n.q) n = { ...w, q }; } return n; }
  // kierowca ochłonął: wraca łukiem na pas, w razie potrzeby cofa; gdy droga zajęta, czeka z awaryjnymi
  wracaj(a, dt) {
    const b = a.cia, w = this.naTrasie(a), c = Math.cos(b.f), s = Math.sin(b.f), cel = this.miasto.ruch.poz(a, w.u + a.s * zak(3.5 + w.q * 1.2, 4, 9)), dk = katr(Math.atan2(cel.z - b.z, cel.x - b.x) - b.f); if (w.q < 0.7 && Math.abs(katr(w.k - b.f)) < 0.28) { a.u = w.u; a.ex = b.x - w.x; a.ez = b.z - w.z; a.k = b.f; a.x = b.x; a.z = b.z; a.vv = Math.abs(b.wzdl); this.zdejmij(a); return; }
    if (a.wst > 0) { a.wst -= dt; if (Math.abs(dk) < 0.55) a.wst = 0; } else if (Math.abs(dk) > 1.15) a.wst = 2.6; const zn = a.wst > 0 ? -1 : 1, P = [[zn * (b.hl + 0.9), 0], [zn * (b.hl + 0.7), 0.8], [zn * (b.hl + 0.7), -0.8]].map(([l, q]) => [b.x + c * l - s * q, b.z + s * l + c * q]), sc = P.some(([x, z]) => this.T.blok(x, z, b.y)), ludz = P.some(([x, z]) => this.ludzie.some((p) => Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < 1.1)) || P.some(([x, z]) => this.L.some((q) => q !== a && Math.hypot(q.cia.x - x, q.cia.z - z) < 2));
    if (sc) { a.stal += dt; if (a.stal > 0.5) { a.wst = a.wst > 0 ? 0 : 2.2; a.stal = 0; } } let v = b.wzdl; const vc = sc || ludz ? 0 : zn > 0 ? 3.6 : -2.0; v += zak(vc - v, -6 * dt, 2.4 * dt); b.f += zak(dk * 1.8, -1, 1) * Math.abs(v) / 4.4 * dt; b.vx = Math.cos(b.f) * v; b.vz = Math.sin(b.f) * v; b.w = 0; b.x += b.vx * dt; b.z += b.vz * dt; b.y = this.grunt(b.x, b.z, b.y); sciany(b, this.T); b.zawieszenie(dt); a.obr = (a.obr || 0) + v * dt / 0.33;
  }
  zdejmij(a) { this.L.splice(this.L.indexOf(a), 1); a.zb = null; a.awar = 0; }
  // punkty zajęte przez przesunięte auta, dla ruchu ulicznego
  punkty(T) { for (const a of this.L) if (a.stoi) { const c = Math.cos(a.k), s = Math.sin(a.k); for (const q of [-1.4, 0, 1.4]) T.push({ x: a.x + c * q, z: a.z + s * q }); } }

  // --- dźwięki: uderzenie blachy (szum przez rezonanse, niski łomot, szkło), ocieranie, alarm
  graj(ac, wyj, v, dal = 0) {
    if (!ac) return; const t = ac.currentTime, gl = zak(v / 15, 0.06, 1) / (1 + dal * 0.07); if (gl < 0.03 || t - (this.tg || 0) < 0.05 && gl < (this.gg || 0) * 1.2) return; this.tg = t; this.gg = gl; wyj ||= ac.destination; if (!this.sz) { const b = this.sz = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const szum = (f, Q, typ, g, dl, od = 0) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), w = ac.createGain(); s.buffer = this.sz; s.loop = true; q.type = typ; q.frequency.value = f; q.Q.value = Q; w.gain.setValueAtTime(0, t + od); w.gain.linearRampToValueAtTime(g, t + od + 0.004); w.gain.exponentialRampToValueAtTime(0.0005, t + od + dl); s.connect(q).connect(w).connect(wyj); s.start(t + od, Math.random() * 0.8); s.stop(t + od + dl + 0.05); };
    szum(420, 0.7, 'lowpass', gl * 0.9, 0.22 + gl * 0.2); for (const [f, g] of [[610, 0.5], [1130, 0.34], [1870, 0.22]]) szum(f * (0.9 + Math.random() * 0.2), 9, 'bandpass', gl * g * 2.2, 0.16 + gl * 0.34); const o = ac.createOscillator(), w = ac.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.16); w.gain.setValueAtTime(gl * 0.8, t); w.gain.exponentialRampToValueAtTime(0.0005, t + 0.26); o.connect(w).connect(wyj); o.start(t); o.stop(t + 0.3);
    if (gl > 0.45) for (let i = 0; i < 7; i++) szum(3600 + Math.random() * 4200, 14, 'bandpass', gl * 0.35 * Math.random(), 0.05 + Math.random() * 0.09, 0.05 + Math.random() * 0.45);
  }
  // sl: 0…1 siła ocierania o ścianę, pisk: 0…1 poślizg opon, al: 0…1 głośność alarmu
  ciagle(ac, sl, pisk, al) {
    if (!ac) return; if (!this.cg) { if (sl + pisk + al < 0.02) return; if (!this.sz) this.graj(ac, null, 0.5, 9); const mk = (f, Q) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.sz || ac.createBuffer(1, 1000, ac.sampleRate); s.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = Q; g.gain.value = 0; s.connect(q).connect(g).connect(ac.destination); s.start(); return g; }, o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'square'; o.frequency.value = 880; l.type = 'square'; l.frequency.value = 2.4; lg.gain.value = 170; l.connect(lg).connect(o.frequency); g.gain.value = 0; o.connect(g).connect(ac.destination); o.start(); l.start(); this.cg = { t: mk(1500, 1.4), p: mk(1050, 7), a: g }; }
    const t = ac.currentTime; this.cg.t.gain.setTargetAtTime(sl * 0.28, t, 0.03); this.cg.p.gain.setTargetAtTime(pisk * 0.55, t, 0.05); this.cg.a.gain.setTargetAtTime(al * 0.030, t, 0.02);
  }
}
