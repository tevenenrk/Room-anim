// node narzedzia/dzwieki.mjs [folder] – głosy dinozaurów liczone z modelu fizycznego, zapis do mp3 (potrzebny ffmpeg).
// Jak powstaje głos: „struny” dają nierówne impulsy (drżenie, co drugi słabszy, chwilami chaos), a potem dźwięk biegnie przez model
// gardła i paszczy – rurę o zmiennym przekroju (fale tam i z powrotem). Otwieranie paszczy zmienia rurę, więc barwa żyje razem z ruchem.
// Kilka takich zwierząt różnej wielkości naraz (niski bas jak u aligatora, ryk, wrzask, oddech) składa się na jeden wielki głos.
import fs from 'fs'; import { execFileSync } from 'child_process';
const SR = 48000, KAT = process.argv[2] || new URL('../assets/dzwieki/', import.meta.url).pathname, PI2 = Math.PI * 2; fs.mkdirSync(KAT, { recursive: true });
let z = 1; const los = () => ((z = (z * 48271) % 2147483647) / 2147483647), sz = () => los() * 2 - 1, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), gl = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lp = (f) => { let y = 0; const a = 1 - Math.exp(-PI2 * f / SR); return (x) => (y += a * (x - y)); }, hp = (f) => { const l = lp(f); return (x) => x - l(x); }, lp2 = (f) => { const a = lp(f), b = lp(f); return (x) => b(a(x)); };
const krzywa = (P) => (t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i], u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u); } return P[P.length - 1][1]; };
const dryf = (f) => { const l = lp2(f); const k = Math.sqrt(SR / f) * 0.55; return () => l(sz()) * k; };      // wolne błądzenie, mniej więcej −1..1
const nowy = (T) => new Float32Array(Math.floor(T * SR));

// głos: f0(t) Hz, dl – długość gardła w metrach, pysk(t) 0..1, moc(t), szum – udział powietrza, chaos(t) – rozchwianie strun, pol – jak mocno słabnie co drugi impuls
function glos(T, { f0, dl, pysk, moc, szum = 0.3, chaos = () => 0.2, pol = 0.4, gard = 0.55, ostro = 6, gora = 5200, strata = 0.9968 }) {
  const y = nowy(T), N = Math.max(8, Math.round((dl / 350) * SR)), R = new Float64Array(N), L = new Float64Array(N), jR = new Float64Array(N + 1), jL = new Float64Array(N + 1), S = new Float64Array(N), K = new Float64Array(N);
  let f = 0, per = 1, amp = 1, nr = 0, pop = 0; const d1 = dryf(5), d2 = dryf(30), dS = dryf(45), wsz = lp(4200), usta = lp(3000), wh = hp(22), wl = lp2(gora);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR, m = moc(t), c = chaos(t);
    if (i % 64 === 0) { const o = pysk(t); for (let k = 0; k < N; k++) { const u = k / (N - 1); S[k] = u < 0.12 ? 0.3 + 2.4 * u : u < 0.45 ? gard + 0.55 * Math.sin((u - 0.12) * 9.5) ** 2 : gard + 0.3 + (0.25 + 4.6 * o) * ((u - 0.45) / 0.55) ** 1.4; } for (let k = 1; k < N; k++) K[k] = (S[k - 1] - S[k]) / (S[k - 1] + S[k]); }
    f += (f0(t) * Math.max(0.3, 1 + 0.035 * d1() + (0.015 + 0.09 * c) * d2())) / (SR * per); if (f >= 1) { f -= 1; nr++; per = 1 + sz() * (0.015 + 0.24 * c * los()); amp = (nr % 2 ? 1 : 1 - pol * (0.5 + 0.5 * los())) * (1 - 0.6 * c * los()); }
    // impuls powietrza: powolne otwarcie, gwałtowne zamknięcie strun; razem z nim przeciska się szum
    const g = f < 0.56 ? 0.5 - 0.5 * Math.cos((Math.PI * f) / 0.56) : f < 0.70 ? Math.cos(((f - 0.56) / 0.14) * Math.PI * 0.5) : 0, x = g * amp * m, dz = x - pop; pop = x; const zr = 0.05 * x + ostro * dz + wsz(sz()) * szum * m * (0.22 + g * amp) * (0.8 + 0.4 * dS()) * 0.22;
    jR[0] = L[0] * 0.80 + zr; const war = usta(R[N - 1]); jL[N] = -(0.86 - 0.22 * pysk(t)) * war; for (let k = 1; k < N; k++) { const w = K[k] * (R[k - 1] + L[k]); jR[k] = R[k - 1] - w; jL[k] = L[k] + w; }
    for (let k = 0; k < N; k++) { R[k] = jR[k] * strata; L[k] = jL[k + 1] * strata; } y[i] = wl(wh(R[N - 1] - 0.35 * war));
  }
  return norma(y);
}
function norma(y, s = 1) { let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] *= s / (m || 1); return y; }
const rowno = (y, s = 1) => { let r = 0, n = 0; for (const v of y) if (Math.abs(v) > 1e-3) { r += v * v; n++; } const k = (0.2 * s) / Math.sqrt(r / (n || 1)); for (let i = 0; i < y.length; i++) y[i] *= k; return y; };      // ta sama średnia głośność warstw
const bez = (y, f) => { const a = hp(f), b = hp(f); for (let i = 0; i < y.length; i++) y[i] = b(a(y[i])); return y; };
const razem = (T, L) => { const y = nowy(T); for (const [w, g, t0 = 0] of L) { const p = Math.floor(t0 * SR); for (let i = 0; i < w.length && i + p < y.length; i++) y[i + p] += w[i] * g; } return y; };
const fala = (T, fn) => { const y = nowy(T); for (let i = 0; i < y.length; i++) y[i] = fn(i / SR, i); return y; };
// przestrzeń: kilka odbić od pni i skał, potem gęstniejący, ciemniejący pogłos lasu
function las(y, { ile = 0.22, dl = 1.5, ogon = 1.0 } = {}) {
  const n = y.length, w = new Float32Array(n + Math.floor(ogon * SR)), sr = new Float32Array(w.length); for (const [d, g] of [[0.031, 0.5], [0.053, 0.42], [0.087, 0.36], [0.139, 0.3], [0.211, 0.25], [0.307, 0.18]]) { const o = Math.floor(d * SR), l = lp(3600 - d * 6000); for (let i = 0; i < n; i++) sr[i + o < w.length ? i + o : 0] += l(y[i]) * g; }
  const D = [1423, 1777, 2113, 2539, 2999, 3511].map((d) => ({ b: new Float32Array(d), i: 0, l: lp(2300), g: 10 ** ((-3 * d) / (SR * dl)) })), wej = hp(90);
  for (let i = 0; i < w.length; i++) { const x = wej(sr[i]), o = D.map((d) => d.b[d.i]), s = o.reduce((a, b) => a + b, 0) / 3; let c = 0; D.forEach((d, k) => { d.b[d.i] = x * 0.4 + d.l((o[k] - s) * d.g); d.i = (d.i + 1) % d.b.length; c += k % 2 ? o[k] : -o[k]; }); w[i] = (y[i] || 0) + ile * (sr[i] + c * 0.5); }
  return w;
}
// lekkie przesterowanie jak z bardzo głośnego gardła, łagodne końce i zapis
function zapisz(nazwa, y, { przester = 1.6, gl: glosno = 0.9, kbs = 112, dol = 26 } = {}) {
  const h = hp(dol); norma(y); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(h(y[i]) * przester); norma(y, glosno); const a = Math.floor(0.004 * SR), b = Math.floor(0.06 * SR), n = y.length; for (let i = 0; i < a; i++) y[i] *= i / a; for (let i = 0; i < b; i++) y[n - 1 - i] *= i / b;
  const w = Buffer.alloc(44 + n * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) w.writeInt16LE(Math.round(clamp(y[i], -1, 1) * 32767), 44 + i * 2);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'wav', '-i', '-', '-b:a', kbs + 'k', `${KAT}/${nazwa}.mp3`], { input: w }); console.log(nazwa, (n / SR).toFixed(1) + ' s');
}

// ---------- tyranozaur ----------
function ryk(T, f, wys, ziarno) {
  z = ziarno; const o = krzywa([[0, 0.05], [0.10 * T, 0.55], [0.24 * T, 1], [0.62 * T, 0.92], [0.85 * T, 0.4], [T, 0.05]]), m = krzywa([[0, 0], [0.035 * T, 0.7], [0.16 * T, 1], [0.55 * T, 0.92], [0.80 * T, 0.45], [T, 0]]), F = krzywa(f.map(([a, b]) => [a * T, b])), trz = dryf(11);
  const bas = glos(T, { f0: (t) => 27 + 7 * m(t), dl: 1.75, pysk: (t) => o(t) * 0.5, moc: m, szum: 0.15, ostro: 2.5, chaos: () => 0.22, pol: 0.25, gora: 420 });
  const gl1 = glos(T, { f0: F, dl: 0.78, pysk: o, moc: m, szum: 0.30, gora: 2500, ostro: 3.5, chaos: (t) => 0.10 + 0.42 * gl(0.12 * T, 0.3 * T, t) * gl(0.95 * T, 0.6 * T, t), pol: 0.62 });
  const gl2 = glos(T, { f0: (t) => F(t) * 1.49 + 6, dl: 0.60, pysk: o, moc: (t) => m(t) * gl(0.05 * T, 0.2 * T, t), szum: 0.9, gora: 2600, ostro: 3.5, chaos: () => 0.42, pol: 0.75 });
  const wrz = glos(T, { f0: (t) => wys * (0.72 + 0.42 * gl(0.06 * T, 0.22 * T, t) - 0.40 * gl(0.4 * T, 0.8 * T, t)) * (1 + 0.03 * Math.sin(t * 41)), dl: 0.36, pysk: o, moc: krzywa([[0, 0], [0.07 * T, 0.2], [0.2 * T, 1], [0.42 * T, 0.75], [0.66 * T, 0.12], [0.8 * T, 0]]), szum: 1.5, chaos: () => 0.22, pol: 0.35, gora: 4200 });
  const pow = glos(T, { f0: () => 24, dl: 0.9, pysk: o, moc: krzywa([[0, 0.2], [0.1 * T, 0.5], [0.5 * T, 0.7], [0.85 * T, 0.75], [T, 0]]), szum: 9, chaos: () => 0.8, pol: 0.5, ostro: 1.5, gora: 3000 });
  const y = razem(T, [[rowno(bez(bas, 48)), 0.62], [rowno(bez(gl1, 55)), 1.15], [rowno(gl2), 0.50], [rowno(wrz), 0.60], [rowno(pow), 0.13]]); for (let i = 0; i < y.length; i++) y[i] *= 1 + 0.16 * trz(); return y;
}
const R = [[0, 58], [0.08, 88], [0.24, 128], [0.45, 118], [0.7, 78], [1, 46]], R2 = [[0, 92], [0.10, 138], [0.20, 112], [0.38, 146], [0.6, 96], [0.82, 64], [1, 42]];
zapisz('ryk1', las(ryk(4.3, R, 330, 11), { ile: 0.26, dl: 1.9, ogon: 1.3 }), { przester: 1.5, dol: 40 }); zapisz('ryk2', las(ryk(4.5, R2, 392, 29), { ile: 0.26, dl: 1.9, ogon: 1.3 }), { przester: 1.5, dol: 40 });
zapisz('rykKr', las(ryk(1.9, [[0, 84], [0.14, 142], [0.4, 118], [1, 52]], 420, 47), { ile: 0.2, dl: 1.4, ogon: 0.8 }), { przester: 1.6, dol: 40 });
// warkot: pojedyncze „pyknięcia” strun słychać osobno, jak u aligatora
for (const [n, zn, T, f] of [['warkot1', 61, 3.6, 21], ['warkot2', 73, 3.0, 25]]) { z = zn; const m = krzywa([[0, 0], [0.18 * T, 0.8], [0.45 * T, 1], [0.7 * T, 0.7], [T, 0]]), a = glos(T, { f0: (t) => f + 6 * m(t), dl: 1.5, pysk: () => 0.06, moc: m, szum: 0.25, chaos: () => 0.30, pol: 0.3, gora: 520, ostro: 3 }), b = glos(T, { f0: (t) => (f + 6 * m(t)) * 2.02, dl: 0.85, pysk: (t) => 0.10 + 0.1 * m(t), moc: m, szum: 0.9, chaos: () => 0.4, pol: 0.7, gora: 1300, ostro: 3 }); zapisz(n, las(razem(T, [[rowno(bez(a, 42)), 1], [rowno(b), 0.6]]), { ile: 0.14, dl: 1.1, ogon: 0.5 }), { przester: 1.7, gl: 0.85 }); }
// oddech i prychnięcie: samo powietrze w wielkiej rurze, z wilgotnym klekotem
{ z = 83; const T = 2.6, m = krzywa([[0, 0], [0.5, 0.8], [0.95, 0.25], [1.2, 0.12], [1.55, 1], [2.1, 0.5], [2.6, 0]]), a = glos(T, { f0: () => 19, dl: 0.95, pysk: (t) => 0.25 + 0.2 * m(t), moc: m, szum: 14, chaos: () => 0.9, pol: 0.4, ostro: 1.2, gora: 2600 }), b = glos(T, { f0: () => 23, dl: 1.3, pysk: () => 0.1, moc: (t) => m(t) * gl(1.3, 1.6, t), szum: 0.5, chaos: () => 0.6, gora: 900 }); zapisz('oddech', las(razem(T, [[rowno(a), 1], [rowno(b), 0.45]]), { ile: 0.1, dl: 0.8, ogon: 0.3 }), { przester: 1.2, gl: 0.75 }); }
{ z = 97; const T = 1.1, m = krzywa([[0, 0], [0.035, 1], [0.22, 0.55], [0.6, 0.15], [1.1, 0]]), a = glos(T, { f0: (t) => 34 - 12 * t, dl: 0.62, pysk: () => 0.35, moc: m, szum: 9, chaos: () => 0.9, pol: 0.6, ostro: 2.2, gora: 4200 }); zapisz('fuk', las(a, { ile: 0.14, dl: 0.9, ogon: 0.4 }), { przester: 1.5, gl: 0.8 }); }
// kłapnięcie: uderzenie kości o kość, zęby i mokry pysk
{ z = 101; const T = 0.7, a = lp(2600), b = lp(340), c = hp(1800), Z = Array.from({ length: 9 }, () => [los() * 0.028, 520 + los() * 1700, 30 + los() * 40, 0.3 + los() * 0.6]); zapisz('klap', las(fala(T, (t) => { let v = Math.sin(PI2 * (86 * t - 60 * t * t)) * Math.exp(-t * 17) * 1.2 + b(sz()) * 5 * Math.exp(-t * 26) + a(sz()) * 1.1 * Math.exp(-t * 75) + c(sz()) * 0.10 * Math.exp(-((t - 0.10) ** 2) * 700); for (const [t0, f, d, g] of Z) if (t > t0) v += Math.sin(PI2 * f * (t - t0)) * Math.exp(-(t - t0) * d * 2.2) * g * 0.7; return v; }), { ile: 0.2, dl: 0.7, ogon: 0.4 }), { przester: 1.6, dol: 40 }); }
// ---------- diplodok: łagodny, śpiewny pomruk z bardzo długiej szyi, w dwóch głosach ----------
for (const [n, zn, T, P] of [['zew1', 113, 5.0, [[0, 52], [0.14, 66], [0.42, 92], [0.62, 84], [1, 55]]], ['zew2', 127, 4.4, [[0, 74], [0.22, 104], [0.38, 88], [0.7, 62], [1, 50]]]]) {
  z = zn; const F = krzywa(P.map(([a, b]) => [a * T, b])), m = krzywa([[0, 0], [0.16 * T, 0.7], [0.42 * T, 1], [0.72 * T, 0.7], [T, 0]]), o = (t) => 0.10 + 0.35 * m(t), wib = (t) => 1 + 0.012 * Math.sin(PI2 * 4.6 * t) * gl(0.25 * T, 0.5 * T, t);
  const a = glos(T, { f0: (t) => F(t) * wib(t), dl: 1.55, pysk: o, moc: m, szum: 0.16, chaos: () => 0.05, pol: 0.10, gora: 1500, ostro: 4 }), b = glos(T, { f0: (t) => F(t) * 2.0 * wib(t + 0.07), dl: 1.0, pysk: o, moc: (t) => m(t) * gl(0.1 * T, 0.45 * T, t), szum: 0.25, chaos: () => 0.04, pol: 0.06, gora: 2200, ostro: 4 }), c = glos(T, { f0: () => 30, dl: 1.8, pysk: () => 0.1, moc: m, szum: 0.3, chaos: () => 0.15, pol: 0.2, gora: 420 });
  zapisz(n, las(razem(T, [[rowno(a), 1], [rowno(b), 0.34], [rowno(bez(c, 45)), 0.40]]), { ile: 0.34, dl: 2.4, ogon: 1.6 }), { przester: 1.15, gl: 0.85 }); }
// ---------- kroki: tąpnięcie, które czuć w brzuchu, uginająca się ziemia, gałązki i osypujący się tynk ----------
for (let q = 1; q <= 3; q++) { z = 131 + q * 17; const T = 1.7, a = lp2(95), b = lp(420), c = lp(1900), h = hp(500), h2 = hp(500), G = Array.from({ length: 26 }, () => [0.02 + los() ** 1.8 * 0.5, 700 + los() * 2600, 90 + los() * 200, los() * 0.32]), f1 = 50 + sz() * 4; let k = 0; zapisz('krok' + q, las(fala(T, (t) => { let v = Math.sin(PI2 * (f1 * t - 13 * t * t * Math.exp(-t))) * Math.exp(-t * 5.2) * 1.5 * Math.min(1, t * 260) + a(sz()) * 12 * Math.exp(-t * 7) + b(sz()) * 2.6 * Math.exp(-t * 19) + h(c(sz())) * 0.5 * Math.exp(-(((t - 0.06) / 0.09) ** 2)); if (los() < 0.0016 * Math.exp(-t * 3)) k = sz() * 0.55; k *= 0.985; v += h2(k) * 0.8; for (const [t0, f, d, g] of G) if (t > t0 && t < t0 + 0.05) v += Math.sin(PI2 * f * (t - t0)) * Math.exp(-(t - t0) * d) * g; return v; }), { ile: 0.16, dl: 1.2, ogon: 0.6 }), { przester: 1.5, dol: 24 }); }
// latający jaszczur
{ z = 199; const T = 1.0, m = krzywa([[0, 0], [0.08, 1], [0.6, 0.8], [1, 0]]), a = glos(T, { f0: (t) => 520 + 420 * Math.sin(Math.PI * t) + 40 * Math.sin(t * 160), dl: 0.13, pysk: (t) => 0.3 + 0.6 * m(t), moc: m, szum: 1.2, chaos: () => 0.3, pol: 0.5, gora: 8000 }); zapisz('skrzek', las(a, { ile: 0.4, dl: 2, ogon: 1.2 }), { przester: 1.5, gl: 0.7, dol: 200 }); }
