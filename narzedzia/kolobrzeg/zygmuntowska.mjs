// Ulica Zygmuntowska (dawny Haberlingplatz): domy odtworzone według zdjęć z fotopolska.eu (2015–2026), a nie z generatora.
// Po stronie Parsęty rząd dwunastu domów z lat 20. (nr 14→3): dwie kondygnacje, czerwona mansarda z lukarnami, wysoki szczyt nad środkiem,
// trzy wieżowce 15–17 i Karczma Solna (24). Po stronie Kanału Drzewnego rzędy 30–37 i 41–45, długi dom 46 z pasami cegły, przedszkole (38),
// pawilon (40) i wieżowce 29 oraz 40a. Obrysy i wysokości z mapy; podziały ścian, barwy i szczyty na oko ze zdjęć. Numery przypisane po kolejności w rzędzie.
import { M, hex, jas, mix, zak, bok, cz, SZKLO, BIEL, GRAFIT } from './elementy.mjs';
const OS = [[-590.9, -322.1], [-449.1, -210.4], [-199.5, -24.6]], CZERW = jas(mix(hex('a04a33'), hex('6f5a50'), 0.18), 0.9), CIEMNY = hex('6e3a33'), COK = hex('8d867b'), CEG = hex('8a4a3b'), PAPA = hex('66686a'), ZIEL = hex('3d5c33');
const SZARY = hex('9d978a'), BIALY = hex('dedacd'), BRAZ = hex('978a74'), ZOLTY = hex('eadfae'), LOSOS = hex('e09a80'), ROZ = hex('ecd3c2'), CZERWONY = hex('d9705c'), OCHRA = hex('d9b26a'), BLEKIT = hex('b9cbd6'), ZOLC = hex('ecd58a'), BEZ = hex('d8c8a8');
const doOsi = (x, z) => { let w = null; for (let i = 0; i < OS.length - 1; i++) { const a = OS[i], c = OS[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz), t = zak(((x - a[0]) * dx + (z - a[1]) * dz) / l / l), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(x - q[0], z - q[1]); if (!w || d < w.d) w = { d, q, t: [dx / l, dz / l] }; } return w; };
// bok o normalnej n, w odległości off od środka c, długi na 2·pol
const kraw = (c, n, pol, off) => { const t = [-n[1], n[0]]; return bok([c[0] + n[0] * off - t[0] * pol, c[1] + n[1] * off - t[1] * pol], [c[0] + n[0] * off + t[0] * pol, c[1] + n[1] * off + t[1] * pol]); };
// prostokąt domu ustawiony do ulicy: front patrzy na jezdnię; wolny[0], wolny[1]: czy szczyt przy początku i końcu frontu stoi bez sąsiada
function rama(b, E) {
  const o = doOsi(b.wx, b.wz), t = o.t, s = Math.sign((o.q[0] - b.wx) * -t[1] + (o.q[1] - b.wz) * t[0]) || 1, f = [-t[1] * s, t[0] * s], tt = [-f[1], f[0]]; let u0 = 1e9, u1 = -1e9, d0 = 1e9, d1 = -1e9;
  for (const p of b.ob[0]) { const u = (p[0] - b.wx) * tt[0] + (p[1] - b.wz) * tt[1], d = (p[0] - b.wx) * f[0] + (p[1] - b.wz) * f[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  const c = [b.wx + tt[0] * (u0 + u1) / 2 + f[0] * (d0 + d1) / 2, b.wz + tt[1] * (u0 + u1) / 2 + f[1] * (d0 + d1) / 2], L = u1 - u0, D = d1 - d0, wolny = (n) => { let w = 0, z = 0; for (const e of E) if (e.n[0] * n[0] + e.n[1] * n[1] > 0.8) { w += e.l * (1 - e.par); z += e.l * e.par; } return w >= z; };
  return { c, L, D, f, tt, front: kraw(c, f, L / 2, D / 2), tyl: kraw(c, [-f[0], -f[1]], L / 2, D / 2), kon: [kraw(c, [-tt[0], -tt[1]], D / 2, L / 2), kraw(c, tt, D / 2, L / 2)], wolny: [wolny([-tt[0], -tt[1]]), wolny(tt)] };
}
// połać dachu: u wzdłuż pierwszej krawędzi, v w poprzek (metry), tak jak w dachach z generatora
function polac(S, P, hint, kd, md = M.DACH) { const a = P[0], q = P[1], l = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) || 1, e = [(q[0] - a[0]) / l, (q[1] - a[1]) / l, (q[2] - a[2]) / l]; S.pol(P, hint, kd, md, P.map((p) => { const d = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], u = d[0] * e[0] + d[1] * e[1] + d[2] * e[2]; return [u, Math.hypot(d[0] - u * e[0], d[1] - u * e[1], d[2] - u * e[2])]; })); }
const komin = (S, p, y0, y1, k) => S.skrz(p[0], p[2], y0, y1, 0.36, 0.3, k, CEG, M.CEGLA0, hex('5d5550'), M.GLADKIE);

// dom w rzędzie. o: kol barwa tynku, fl kondygnacje, szczyt 'trojkat' | 'luk' | 'wieza' | 'brak', ile (liczba szczytów), mans (dach mansardowy), kd dachówka, akc barwa płycin, pasy (pasy cegły między oknami), bal (balkon), cokol
function szereg(RZ, b, g, o = {}) {
  const { S, boki } = RZ, E = boki(b), F = rama(b, E), { L, D, front, tyl } = F, fl = o.fl || 2, fh = 3.0, cok = o.cokol ?? 1.1, y0 = g + cok, okap = y0 + fl * fh, mans = o.mans !== false, hm = mans ? 2.7 : 0, ins = mans ? 0.95 : 0, ov = 0.35, kol = o.kol || SZARY, kd = o.kd || CZERW, dol = b.g0 - 0.8, tg = mans ? 0.62 : 0.78, yb = okap + hm, yr = yb + (D / 2 - ins) * tg, tanM = mans ? hm / (ins + ov) : tg, ck = o.pasy ? CEG : jas(kol, 0.7);
  for (const e of E) { if (e.l < 0.08) continue; S.mur(e, 0, e.l, dol, y0, ck, o.pasy ? M.CEGLA0 : M.SLEPA); if (e.par > 0.6 || e.l < 2.2) { S.mur(e, 0, e.l, y0, okap, kol, M.SLEPA); continue; } const prz = Math.max(1, Math.round(e.l / 2.6)); S.mur(e, 0, e.l, y0, okap, kol, M.TYNK, prz, 0, fl);
    if (o.pasy && e.l > 5) S.z(1, () => { for (let p = 0; p < fl; p++) for (let i = 1; i < prz; i++) { const u = i / prz * e.l, w = Math.min(0.62, e.l / prz * 0.24); S.pl(e, u - w, u + w, y0 + p * fh + 0.95, y0 + p * fh + 2.4, 0.02, CEG, M.CEGLA0, [0, 2 * w / 1.2, 0, 1.45 / 1.2]); } }); }
  // dach: dolna, stroma połać mansardy i górna, łagodna; przy wolnym szczycie mansarda zawija się na bok
  const W = F.wolny, strony = [[front, W[0], W[1]], [tyl, W[1], W[0]]];
  for (const [e, a0, a1] of strony) { const n = e.n, P = (u, d, y) => S.P(e, u, d, y), h0 = a0 ? D / 2 - ins : 0, h1 = a1 ? D / 2 - ins : 0;
    if (mans) polac(S, [P(a0 ? -ov : 0, ov, okap), P(L + (a1 ? ov : 0), ov, okap), P(L - (a1 ? ins : 0), -ins, yb), P(a0 ? ins : 0, -ins, yb)], [n[0], 0.4, n[1]], kd);
    polac(S, [P(mans ? (a0 ? ins : 0) : (a0 ? -ov : 0), mans ? -ins : ov, mans ? yb : okap - ov * tg), P(L - (mans ? (a1 ? ins : 0) : (a1 ? -ov : 0)), mans ? -ins : ov, mans ? yb : okap - ov * tg), P(L - (mans && a1 ? ins + h1 : 0), -D / 2, yr), P(mans && a0 ? ins + h0 : 0, -D / 2, yr)], [n[0], 1, n[1]], kd);
    S.z(1, () => S.be(e, 0, L, okap - 0.22, okap + 0.02, 0, ov, jas(BIALY, 0.97))); }
  F.kon.forEach((e, i) => { const P = (u, d, y) => S.P(e, u, d, y), n = e.n; if (W[i] && mans) { polac(S, [P(-ov, ov, okap), P(D + ov, ov, okap), P(D - ins, -ins, yb), P(ins, -ins, yb)], [n[0], 0.4, n[1]], kd); polac(S, [P(ins, -ins, yb), P(D - ins, -ins, yb), P(D / 2, -D / 2, yr)], [n[0], 1, n[1]], kd); S.z(1, () => S.be(e, 0, D, okap - 0.22, okap + 0.02, 0, ov, jas(BIALY, 0.97))); }
    else { S.pol([P(0, 0, okap), P(D, 0, okap), P(D - ins, 0, yb), P(D / 2, 0, yr), P(ins, 0, yb)], [n[0], 0, n[1]], kol, M.SLEPA); if (W[i] && yr - okap > 2.6) S.z(1, () => S.okno(e, D / 2, okap + 0.5, 1.1, 1.3, { podz: 2 })); } });
  // szczyty nad frontem: ryzalit w licu ściany, wyżej trójkąt, łuk albo wieżyczka z własnym daszkiem wchodzącym w dach
  const typ = o.szczyt || 'trojkat', ile = typ === 'brak' ? 0 : o.ile || 1, hw = Math.min(o.hw || 2.7, L * 0.24 / ile + 0.4), srodki = ile === 1 ? [o.u ?? 0.5] : [0.27, 0.73], zajete = [];
  for (const us of srodki) { const uc = us * L, fz = cz(front, uc - hw, uc + hw, 0.14), w = 2 * hw, P = (u, d, y) => S.P(fz, u, d, y), n = fz.n, pr = w > 4.4 ? 3 : 2, yt = typ === 'wieza' ? yb + 0.9 : yb; zajete.push([uc - hw - 0.9, uc + hw + 0.9]);
    S.mur(fz, 0, w, y0, okap, kol, M.TYNK, pr, 0, fl); S.mur(fz, 0, w, okap, yt, kol, M.TYNK, pr, 0, (yt - okap) / fh); for (const u of [0, w]) S.pol([P(u, 0, y0), P(u, -0.14 - ins, y0), P(u, -0.14 - ins, yt), P(u, 0, yt)], [fz.t[0] * (u ? 1 : -1), 0, fz.t[1] * (u ? 1 : -1)], kol, M.SLEPA);
    if (typ === 'wieza') { const wy = yt + hw * 0.95, s = [P(-ov, ov, yt), P(w + ov, ov, yt), P(w + ov, -w - ov, yt), P(-ov, -w - ov, yt)], t = P(hw, -hw, wy); for (let i = 0; i < 4; i++) polac(S, [s[i], s[(i + 1) % 4], t], [0, 1, 0], kd); S.pol([P(0, -w, yb), P(w, -w, yb), P(w, -w, yt), P(0, -w, yt)], [-n[0], 0, -n[1]], kol, M.SLEPA); continue; }
    const tgG = typ === 'luk' ? 0 : 1.15, yp = typ === 'luk' ? yb + hw * 0.92 : yb + hw * tgG, luk = typ === 'luk' ? Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [hw - hw * Math.cos(a), yb + hw * 0.92 * Math.sin(a)]; }) : [[0, yb], [hw, yp], [w, yb]];
    S.pol(luk.map(([u, y]) => P(u, 0, y)), [n[0], 0, n[1]], kol, M.SLEPA); S.z(1, () => { S.okno(fz, hw, yb + (yp - yb) * 0.22, Math.min(1.2, hw * 0.5), (yp - yb) * 0.36, { podz: 2 }); if (typ === 'luk') S.pl(fz, 0, w, yb - 0.12, yb + 0.06, 0.05, jas(BIALY, 0.98)); });
    const tl = D / 2 + 0.14; for (let i = 0; i < luk.length - 1; i++) { const [ua, ya] = luk[i], [ub, yc] = luk[i + 1], lewy = i < (luk.length - 1) / 2, o0 = typ === 'luk' ? 0 : (lewy ? -0.3 : 0), o1 = typ === 'luk' ? 0 : (lewy ? 0 : 0.3); polac(S, [P(ua + o0, 0.3, ya + o0 * tgG), P(ub + o1, 0.3, yc - o1 * tgG), P(ub + o1, -tl, yc - o1 * tgG), P(ua + o0, -tl, ya + o0 * tgG)], [(lewy ? -1 : 1) * fz.t[0], 1, (lewy ? -1 : 1) * fz.t[1]], kd); }
    S.pol(luk.map(([u, y]) => P(u, -tl, y)), [-n[0], 0, -n[1]], kol, M.SLEPA);
    S.z(2, () => { for (let i = 0; i < 4; i++) S.be(fz, hw - 0.8, hw + 0.8, g - 0.3, g + (y0 - g) * (4 - i) / 4, 0, 0.5 + i * 0.3, COK); S.pl(fz, hw - 0.5, hw + 0.5, y0, y0 + 2.25, 0.05, hex('5b4231')); S.be(fz, hw - 0.95, hw + 0.95, y0 + 2.4, y0 + 2.55, 0, 0.9, jas(kol, 0.9)); });
    if (o.akc) S.z(1, () => { for (let p = 0; p < fl; p++) S.pl(fz, 0.25, w - 0.25, y0 + p * fh + 2.45, y0 + p * fh + 2.95, 0.03, o.akc); }); }
  const wolneU = (u, r) => u - r > 0.3 && u + r < L - 0.3 && !zajete.some(([a, c]) => u + r > a && u - r < c);
  S.z(1, () => { if (mans) { const yo = okap + ov * tanM, n = Math.max(2, Math.round(L / 3.4)); for (const [e, zaj] of [[front, true], [tyl, false]]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * L; if (zaj ? wolneU(u, 0.85) : u > 1 && u < L - 1) S.lukarna(e, u, 0.28, 1.45, 1.45, yo, tanM, { kol: BIALY, dach: kd, szczyt: false }); } }
    if (o.bal !== false && fl >= 2) { const u = [zajete[0] ? zajete[0][0] - 1.5 : L * 0.3, zajete.length ? zajete[zajete.length - 1][1] + 1.5 : L * 0.7].find((v) => wolneU(v, 1.3)); if (u !== undefined) S.balkon(front, u, 2.5, 1.15, y0 + fh, { typ: 'pelny', kol: jas(kol, 0.88), tlo: mix(kol, SZKLO, 0.3) }); }
    for (const us of L > 11 ? [0.22, 0.78] : [0.5]) { const p = S.P(front, us * L, -D / 2 + (mans ? 0.5 : 0.7), 0); komin(S, p, yr - 1.0, yr + 0.85, front.k); } });
  // ogródek od ulicy: żywopłot z przerwą na wejście
  if (o.zywoplot !== false) S.z(2, () => { const gdzie = zajete.length ? (zajete[0][0] + zajete[0][1]) / 2 : L / 2; for (const [a, c] of [[0.4, gdzie - 1.2], [gdzie + 1.2, L - 0.4]]) { if (c - a < 1.5) continue; const p = S.P(front, (a + c) / 2, 3.6, 0); S.skrz(p[0], p[2], g - 0.15, g + 0.95, (c - a) / 2, 0.32, front.k, ZIEL, M.GLADKIE, jas(ZIEL, 1.12), M.GLADKIE); } });
}

// wieżowiec z wielkiej płyty: od południa pasy balkonów, od północy same okna, szczyty ślepe ze wzorem z kwadratów. o: kol, akc (płyty balkonów), wzor
function wiezowiec(RZ, b, g, o = {}) {
  const { S, boki, plaski } = RZ, E = boki(b), fl = 12, fh = 2.8, cok = 0.9, y0 = g + cok, okap = y0 + fl * fh, h1 = okap + 0.6, kol = o.kol || hex('e4e2dc'), akc = o.akc || hex('8a8f93'), dol = b.g0 - 0.8, Lm = Math.max(...E.map((e) => e.par > 0.6 ? 0 : e.l));
  plaski(b, h1, PAPA);
  for (const e of E) { if (e.l < 0.08) continue; S.mur(e, 0, e.l, dol, y0, jas(kol, 0.7), M.SLEPA); const dlugi = e.l > Lm * 0.45 && e.par < 0.6 && e.l > 6;
    if (!dlugi) { S.mur(e, 0, e.l, y0, h1, kol, M.SLEPA); if (e.par < 0.5 && e.l > 5 && o.wzor !== false) S.z(1, () => { for (let p = 2; p < fl; p += 2) { const u = e.l * (0.3 + 0.4 * ((p * 7 % 5) / 4)); S.pl(e, u - 0.6, u + 0.6, y0 + p * fh + 0.5, y0 + p * fh + 1.7, 0.02, jas(akc, 1.05)); } }); continue; }
    const prz = Math.max(2, Math.round(e.l / 3)); S.mur(e, 0, e.l, y0, okap, kol, M.PLYTA, prz, 0, fl); S.mur(e, 0, e.l, okap, h1, kol, M.SLEPA);
    if (e.n[1] > 0.2 || e.n[0] < -0.75) S.z(1, () => { for (const [a, c] of e.l > 16 ? [[0.06, 0.46], [0.54, 0.94]] : [[0.1, 0.9]]) { const u0 = a * e.l, u1 = c * e.l; for (let p = 1; p < fl; p++) { const y = y0 + p * fh; S.be(e, u0, u1, y - 0.14, y, 0, 1.25, hex('d2cfc6')); S.pl(e, u0, u1, y, y + 1.05, 1.25, akc, M.GLADKIE); } for (const u of [u0, (u0 + u1) / 2, u1]) S.pol([S.P(e, u, 0, y0 + fh), S.P(e, u, 1.25, y0 + fh), S.P(e, u, 1.25, okap), S.P(e, u, 0, okap)], [e.t[0], 0, e.t[1]], jas(kol, 0.93), M.GLADKIE), S.pol([S.P(e, u, 0, y0 + fh), S.P(e, u, 1.25, y0 + fh), S.P(e, u, 1.25, okap), S.P(e, u, 0, okap)], [-e.t[0], 0, -e.t[1]], jas(kol, 0.93), M.GLADKIE); } }); }
  S.z(1, () => { const e = E.reduce((a, c) => c.l > a.l ? c : a); S.skrz(b.c[0], b.c[1], h1 - 0.4, h1 + 2.3, 3.0, 2.2, e.k, jas(kol, 0.92), M.SLEPA, PAPA, M.PAPA); });
}

// karczma: parterowa, z jasnych bali, ciemnoczerwone ramy okien, wielki ciemny dach
function karczma(RZ, b, g) {
  const { S, boki, skosny, plaski } = RZ, E = boki(b), kol = hex('d6d3c8'), okap = g + 3.0, dol = b.g0 - 0.8, kd = hex('4c4b4d'), D = skosny(b, E, okap, { nach: 0.95, hrMax: 5.6, typ: 'hipped', kd, kolS: kol }); if (!D) plaski(b, okap + 0.4, PAPA);
  for (const e of E) { if (e.l < 0.08) continue; S.mur(e, 0, e.l, dol, okap, kol, M.SLEPA); if (e.l > 3.5 && e.par < 0.5) S.z(1, () => { const n = Math.max(1, Math.round(e.l / 3.2)); for (let i = 0; i < n; i++) S.okno(e, (i + 0.5) / n * e.l, g + 0.9, 1.25, 1.3, { ram: hex('7a2e2a'), podz: 2 }); for (let i = 0; i <= n; i++) S.pl(e, zak(i / n * e.l, 0.1, e.l - 0.1) - 0.09, zak(i / n * e.l, 0.1, e.l - 0.1) + 0.09, g, okap, 0.04, hex('7a2e2a')); for (let y = g + 0.35; y < okap; y += 0.42) S.pl(e, 0, e.l, y, y + 0.03, 0.015, jas(kol, 0.72)); }); }
}

// dom wolnostojący z dachem z generatora: o: fl, kol, kd, typ, nach, hrMax, plyciny [barwy]
function dom(RZ, b, g, o = {}) {
  const { S, boki, skosny, plaski } = RZ, E = boki(b), fl = o.fl || 2, fh = 3.0, y0 = g + 0.5, okap = y0 + fl * fh, kol = o.kol || BIALY, dol = b.g0 - 0.8, D = skosny(b, E, okap, { nach: o.nach || 0.6, hrMax: o.hrMax || 4, typ: o.typ || 'hipped', kd: o.kd || CZERW, kolS: kol }); if (!D) plaski(b, okap + 0.4, PAPA); let nr = 0;
  for (const e of E) { if (e.l < 0.08) continue; S.mur(e, 0, e.l, dol, y0, jas(kol, 0.7), M.SLEPA); if (e.par > 0.6 || e.l < 2.2) { S.mur(e, 0, e.l, y0, okap, kol, M.SLEPA); continue; } const prz = Math.max(1, Math.round(e.l / 2.8)); S.mur(e, 0, e.l, y0, okap, kol, M.TYNK, prz, 0, fl);
    if (o.plyciny && e.l > 7) { const c = o.plyciny[nr++ % o.plyciny.length]; S.z(1, () => { const u = e.l * 0.5; S.pl(e, u - 1.6, u + 1.6, y0 + fh + 0.2, okap - 0.2, 0.03, c); for (const a of [-0.7, 0.7]) S.okno(e, u + a, y0 + fh + 1.0, 0.9, 0.9, { podz: 0 }); }); } }
}

// pawilon handlowy: parter, płaski dach, biały z zielonym pasem
function pawilon(RZ, b, g) {
  const { S, boki, plaski } = RZ, E = boki(b), h = g + 3.5, dol = b.g0 - 0.8; plaski(b, h + 0.3, PAPA);
  for (const e of E) { if (e.l < 0.08) continue; const wit = e.l > 5 && e.par < 0.5 && (e.ul || e.n[1] < -0.3); S.mur(e, 0, e.l, dol, g + 0.3, COK, M.SLEPA); if (wit) S.mur(e, 0, e.l, g + 0.3, g + 2.8, jas(GRAFIT, 1.4), M.WITRYNA, Math.max(1, Math.round(e.l / 4)), 0, 1); else S.mur(e, 0, e.l, g + 0.3, g + 2.8, BIALY, M.SLEPA); S.mur(e, 0, e.l, g + 2.8, h + 0.3, hex('4f8f57'), M.SLEPA); }
}

const przy = (x, z, d = 4) => (b) => Math.hypot(b.wx - x, b.wz - z) < d, R = (x, z, rob, o) => ({ kto: przy(x, z), rob: (RZ, b, g) => rob(RZ, b, g, o) });
export const ZYGMUNTOWSKA = [
  // strona Parsęty: nr 14 → 3
  R(-344, -155, szereg, { kol: SZARY }), R(-333, -146, szereg, { kol: SZARY }), R(-326, -141, szereg, { kol: BIALY }), R(-315, -133, szereg, { kol: BRAZ }), R(-304, -125, szereg, { kol: SZARY }), R(-297, -120, szereg, { kol: jas(BIALY, 0.93) }),
  R(-286, -112, szereg, { kol: ZOLTY, akc: BIALY }), R(-275, -104, szereg, { kol: LOSOS }), R(-268, -98, szereg, { kol: SZARY }), R(-260, -93, szereg, { kol: BIALY }), R(-253, -88, szereg, { kol: ROZ }), R(-242, -80, szereg, { kol: CZERWONY, fl: 3, akc: hex('9fb3a6') }),
  // strona kanału: nr 30 → 37
  R(-477, -208, szereg, { kol: SZARY, akc: BLEKIT, szczyt: 'wieza', hw: 1.7 }), R(-466, -199, szereg, { kol: SZARY, akc: OCHRA, szczyt: 'wieza', hw: 1.7, ile: 2 }), R(-454, -191, szereg, { kol: SZARY, akc: BLEKIT, szczyt: 'wieza', hw: 1.7, ile: 2 }), R(-441, -182, szereg, { kol: SZARY, szczyt: 'wieza', hw: 2.6 }),
  R(-430, -174, szereg, { kol: jas(SZARY, 1.05), szczyt: 'luk', ile: 2, hw: 1.9 }), R(-423, -168, szereg, { kol: SZARY, szczyt: 'brak' }), R(-412, -160, szereg, { kol: SZARY, szczyt: 'brak' }), R(-396, -148, szereg, { kol: SZARY }),
  // nr 41 → 45 i dom 46
  R(-322, -93, szereg, { kol: ZOLC, akc: BIALY, szczyt: 'luk', fl: 2 }), R(-308, -83, szereg, { kol: BIALY, fl: 2 }), R(-293, -72, szereg, { kol: jas(BIALY, 0.92), fl: 3 }), R(-278, -61, szereg, { kol: BEZ, fl: 3, pasy: true, szczyt: 'brak' }), R(-264, -50, szereg, { kol: jas(BEZ, 0.95), fl: 3, pasy: true }),
  R(-246, -38, szereg, { kol: BEZ, fl: 3, pasy: true, mans: false, szczyt: 'brak', kd: CIEMNY, bal: false }), R(-233, -24, szereg, { kol: BEZ, fl: 3, pasy: true, mans: false, szczyt: 'brak', kd: CIEMNY, bal: false, zywoplot: false }), R(-243, -14, szereg, { kol: BEZ, fl: 3, pasy: true, mans: false, szczyt: 'brak', kd: CIEMNY, bal: false, zywoplot: false }),
  // wieżowce: 17, 16, 15 nad Parsętą, 29 przy Solnej, 40a za pawilonem, żółty przy Łopuskiego
  ...[[-472, -259], [-462, -272]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('e6e5e0'), akc: hex('86b070') })), ...[[-421, -224], [-410, -238]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('b9b2a2'), akc: hex('a39c8d'), wzor: false })), ...[[-368, -191], [-357, -205]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('e8e7e3'), akc: hex('6487b5') })),
  ...[[-509, -209], [-520, -195]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('bdb6a6'), akc: hex('a59e8f'), wzor: false })), ...[[-366, -88], [-355, -102]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('e3d3a0'), akc: hex('cfae5c') })), ...[[-211, -62], [-200, -77]].map(([x, z]) => R(x, z, wiezowiec, { kol: hex('ead98f'), akc: hex('d9c06a') })),
  R(-555, -325, karczma), R(-471, -161, dom, { fl: 2, kol: hex('dcdcd6'), kd: hex('6f7f72'), typ: 'hipped', nach: 0.45, hrMax: 3.2, plyciny: [hex('c5503f'), hex('4f78b0')] }), R(-341, -109, pawilon),
];
