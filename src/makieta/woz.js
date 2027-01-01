import * as THREE from 'three';
import { Auto } from '../bohater/auto.js';
import * as S from './swiatlo.js';
import { ktory } from './arkusze.js';

// Auto na wezwanie: podjeżdża jezdnią pod gracza, potem można wsiąść i jeździć. Bryła i jazda: src/bohater/auto.js, zderzenia z innymi autami: zderzenia.js.
// stan: null (nie ma), 'jedzie' (podjeżdża po wyznaczonej drodze), 'stoi' (czeka), w === true: gracz siedzi w środku.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), zak = (x, a, b) => Math.max(a, Math.min(b, x)), kat = (a) => Math.atan2(Math.sin(a), Math.cos(a)), WODA = 14.25, KR = 2, ZAS = 92;
export class Woz {
  constructor({ korzen, ulice, miasto, cien }) {
    this.ul = ulice; this.miasto = miasto; this.zd = null; this.jz = null; this.A = new Auto(S); this.A.g.traverse((o) => { o.frustumCulled = false; }); cien?.add(this.A.bylaCienia()); korzen.add(this.A.g); this.korzen = korzen; this.stan = null; this.w = false; this.widok = 'srodek'; this.ogl = { k: 0, p: 0 }; this.oko = V(); this.droga = null;
    this.grunt = (x, z, y) => this.jz ? this.jz.grunt(x, z, y) : this.ul.podl(x, z); this.kol = null; this.kola = (x, z, y) => { const g = this.grunt(x, z, y), h = this.kol?.kolo(x, z, g, y); return h === undefined ? g : h; };      /* dokładna wysokość pod kołem */ this.stoi = (x, z) => { const d = this.ul.odl(x, z); return d < 0.2 && !this.rozb?.przejezdne(x, z, d) || !!this.zd?.zajete(x, z); };      // lampa czy słupek nie zatrzyma auta, ściana i drzewo tak
    this.blok = (x, z, y) => { if (this.jz) return this.jz.blok(x, z, y); const d = this.ul.odl(x, z); return d < 0.2 && !this.zd?.parkowane(x, z) && !this.rozb?.przejezdne(x, z, d); }; this.odl = (x, z, y) => this.jz ? this.jz.odl(x, z, y) : this.ul.odl(x, z);      // zaparkowane auto to nie ściana, tylko bryła, którą można pchnąć
  }
  get jest() { return !!this.stan; }
  get p() { return this.A.p; }
  // drzwi kierowcy: w aucie gracza osobne skrzydło, w ukradzionym to samo pole co w autach z ulicy
  drzwiK(k) { if (this.skor) this.skor.dL = k; else this.A.drzwi(k); this.otw = k > 0.02; }
  schowaj() { this.A.drzwi(0); this.stan = null; this.w = false; this.droga = null; this.zyc = 100; this.spal = false; this.A.g.visible = false; this.A.napraw(); this.A.uloz(); }
  // lakier: kolor z listy aut na ulicy (sRGB) albo własny czerwony
  // ukradzione auto zachowuje swój wygląd: z zewnątrz rysuje je lista aut z ulicy, a w kabinie widać wnętrze auta gracza
  /* zyc: ile auto jeszcze wytrzyma (uszkodzenia.js) */
  skorupa(a, W) { const b = this.A.b; this.zyc = a ? Math.max(30, a.zyc ?? 100) : 100; this.spal = false; this.skor = a ? { typ: a.typ, kol: a.kol0 || a.kol, z0: a.z0, zb: 'gracz', cia: b, wgn: null, liv: a.liv || 0 } : null; b.hl = W?.hl ?? 2.12; b.hw = W?.hw ?? 0.90; }
  wyglad(auta) {
    const s = this.skor, A = this.A, jest = !!s && A.g.visible, z = jest && (!this.w || this.widok === 'tyl'); if (z !== this.zewn) { this.zewn = z; A.nad.visible = A.cien.visible = !z; for (const k of A.kola) k.o.visible = !z; } if (A.cm && z) A.cm.visible = false; if (auta) auta.gracz = z ? s : null; if (!z) return; s.x = A.p.x; s.y = A.p.y; s.z = A.p.z; s.k = -A.kurs - Math.PI / 2; s.nx = Math.tan(A.poch); s.nz = Math.tan(A.przech); s.vv = A.v; s.pusto = true; s.awar = this.alarm > 0 && this.w ? 1 : 0; let w = null; for (const q of A.wgn) if (!w || q.gl > w.gl) w = q; s.wgn = w ? { x: -w.z, z: w.x, gl: w.gl, k: Math.atan2(w.kx, -w.kz) } : null;
  }
  lakier(kol) { if (!kol) this.skorupa(null); this.kol = kol || null; const l = this.A.M.W.uLak.value; this.lak0 ??= l.clone(); if (kol) l.set(...kol.map((c) => c ** 2.2)); else l.copy(this.lak0); }
  // czy auto może stać w tym miejscu w którymś kierunku
  miesci(x, z, kurs) { return this.A.wolne(x, z, kurs, this.grunt, this.stoi, WODA); }
  // droga pod gracza: fala po kratce 2 m od miejsca postoju, po jezdni (blisko celu także po placu); auto startuje 45–75 m dalej, za rogiem, jeśli się da
  wezwij(px, pz) {
    const u = this.ul, N = Math.floor(ZAS / KR), n = 2 * N + 1, wolna = (x, z) => u.odl(x, z) > 1.45 && u.podl(x, z) > WODA && !this.rozb?.blisko(x, z, 1.25), C = [];
    // kandydaci na miejsce postoju: najpierw cokolwiek wolnego 4–8 m od gracza, potem najbliższa jezdnia
    for (const jezd of [false, true]) { let jest = false; for (let r = 4; r <= (jezd ? 30 : 8) && !jest; r += 2) for (let i = 0; i < 16 && !jest; i++) { const a = i / 16 * 6.2832, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; if (wolna(x, z) && (!jezd || u.jezdnia(x, z))) { C.push([x, z]); jest = true; } } }
    let naj = null; for (const cel of C) { const w = this.fala(cel, N, n, wolna); if (!naj || w.najd > naj.najd) naj = w; if (w.najd >= 24) break; } if (!naj) return false; const { cel, Rd, start, najd } = naj, poz = (i) => [cel[0] + (i % n - N) * KR, cel[1] + (Math.floor(i / n) - N) * KR];
    const P = []; for (let i = start; i >= 0; i = Rd[i]) P.push(poz(i));
    // wygładzenie łamanej (dwa razy ścinanie rogów)
    let L = P; for (let k = 0; k < 2 && L.length > 2; k++) { const M = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; M.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } M.push(L[L.length - 1]); L = M; }
    const A = this.A; A.napraw(); this.lakier(null); this.alarm = 0; const k0 = L.length > 1 ? Math.atan2(-(L[1][0] - L[0][0]), -(L[1][1] - L[0][1])) : 0; A.ustaw(L[0][0], this.grunt(L[0][0], L[0][1]), L[0][1], k0); this.droga = { L, i: 0, v: 0 }; this.stan = L.length > 3 ? 'jedzie' : 'stoi'; this.w = false; this.dl = najd; return true;
  }
  fala(cel, N, n, wolna) {
    const u = this.ul, D = new Float32Array(n * n).fill(-1), Rd = new Int32Array(n * n).fill(-1), K = new Int32Array(n * n), poz = (i) => [cel[0] + (i % n - N) * KR, cel[1] + (Math.floor(i / n) - N) * KR]; let g = 0, o = 0; const i0 = N * n + N; D[i0] = 0; K[o++] = i0; let start = i0, najd = 0;
    while (g < o) { const i = K[g++], ix = i % n, iz = Math.floor(i / n), d = D[i]; if (d > 75) continue; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const jx = ix + a, jz = iz + b; if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue; const j = jz * n + jx; if (D[j] >= 0) continue; const [x, z] = poz(j), bl = Math.hypot(x - cel[0], z - cel[1]) < 16; if (!wolna(x, z) || !(u.jezdnia(x, z) || bl)) continue; D[j] = d + KR * Math.hypot(a, b); Rd[j] = i; K[o++] = j; if (u.jezdnia(x, z) && D[j] > najd && D[j] <= 75) { najd = D[j]; start = j; } } }
    return { cel, Rd, start, najd };
  }
  // podjeżdżanie: auto trzyma się łamanej, hamuje przed końcem i przed graczem na drodze
  jedz(dt, gx, gz) {
    const A = this.A, d = this.droga, L = d.L; let reszta = 0; while (d.i < L.length - 1 && Math.hypot(L[d.i + 1][0] - A.p.x, L[d.i + 1][1] - A.p.z) < 2.2) d.i++; for (let i = d.i; i < L.length - 1; i++) reszta += Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); const c = L[Math.min(L.length - 1, d.i + 5)], dx = c[0] - A.p.x, dz = c[1] - A.p.z, od = Math.hypot(dx, dz);
    const s = Math.sin(A.kurs), cs = Math.cos(A.kurs), wx = gx - A.p.x, wz = gz - A.p.z, przed = -(wx * s + wz * cs), bokiem = Math.abs(wx * cs - wz * s), stoj = przed > 0 && przed < 5.5 && bokiem < 1.6;
    const vc = stoj ? 0 : Math.min(9, Math.sqrt(2 * 2.6 * Math.max(0, reszta + od - 0.4)) + 0.25); d.v += zak(vc - d.v, -7 * dt, 3.2 * dt); if (d.i >= L.length - 2 && od < 1.2) { d.v = 0; this.stan = 'stoi'; this.droga = null; A.v = 0; this.dojechal?.(); return; }
    if (od > 0.01) { const dk = kat(Math.atan2(-dx, -dz) - A.kurs); A.kurs += zak(dk, -1.6 * dt, 1.6 * dt) * Math.min(1, d.v / 1.5 + 0.15); } const k = A.kurs; A.p.x += -Math.sin(k) * d.v * dt; A.p.z += -Math.cos(k) * d.v * dt; A.osadz(dt, this.kola); A.v = d.v; A.obrot += d.v * dt / 0.335; A.b.zawieszenie(dt); A.swiatla(vc < d.v - 0.05 ? 1 : 0, 0); A.uloz();
  }
  // wej: gaz, skret (−1…1); gdy nikt nie siedzi, auto podjeżdża albo stoi. gx, gz: gdzie stoi gracz
  krok(dt, wej, gx, gz) {
    if (!this.stan) return; const A = this.A; if (this.w) { A.krok(dt, wej, this.grunt, this.blok, WODA, { odl: this.odl, inni: this.zd ? (b) => this.zd.gracz(b) : null, kola: this.kola }); } else if (this.stan === 'jedzie') this.jedz(dt, gx, gz); else if (A.luz > 0) { A.luz -= dt; A.luzem(dt, this.grunt, this.blok, WODA, this.odl, this.kola); if (Math.hypot(A.b.vx, A.b.vz) > 0.1) A.luz = 1; } A.arkusz(this.miasto?.L[Math.max(0, ktory(A.p.x, A.p.z))]?.ark);
  }
  // silnik: dwa piłokształtne tony przez filtr; ac to AudioContext śmigłowca. dal: metry od słuchającego
  glos(ac, dal) {
    if (!ac) return; if (!this.gz) { try { const g = ac.createGain(), f = ac.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 320; this.os = [1, 1.51].map((m) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42 * m; o.connect(f); o.start(); return [o, m]; }); f.connect(g); g.connect(ac.destination); this.gz = g; this.fz = f; } catch { return; } }
    const t = ac.currentTime, v = Math.abs(this.A.v), bieg = v < 9 ? v / 9 : v < 20 ? (v - 9) / 11 : (v - 20) / 26, cz = 38 + 46 * zak(bieg, 0, 1) + v * 0.6, gl = this.stan ? (this.w ? 0.05 + zak(v / 60, 0, 0.05) : this.stan === 'jedzie' ? 0.07 * zak(12 / Math.max(6, dal), 0, 1) : 0) : 0; for (const [o, m] of this.os) o.frequency.setTargetAtTime(cz * m, t, 0.06); this.fz.frequency.setTargetAtTime(260 + v * 22, t, 0.1); this.gz.gain.setTargetAtTime(gl, t, 0.15);
  }
  // punkty, które zajmuje auto (dla ruchu ulicznego)
  punkty(T) { if (!this.stan) return; const s = Math.sin(this.A.kurs), c = Math.cos(this.A.kurs); for (const q of [-1.6, 0, 1.6]) T.push({ x: this.A.p.x + s * q, z: this.A.p.z + c * q }); }
  // drzwi kierowcy (lewa strona)
  drzwi(o = 1.7) { const s = Math.sin(this.A.kurs), c = Math.cos(this.A.kurs); return [this.A.p.x - c * o, this.A.p.z + s * o]; }
  // oko i kurs patrzenia (układ miasta)
  patrz(dt) { return this.A.oko(this.widok, this.oko); }
}
