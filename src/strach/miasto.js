import * as THREE from 'three';
// Miasto pod pokojem: makieta w skali 1:1 widziana z 200 m, gdy pokój leży na boku, a ściana naprzeciwko jest otwarta.
// Biuro wisi nad starym miastem w Prenzlau, salon nad starówką Kołobrzegu. Silnik i dane są te same co w makietach.
// Miasto ma własny zakres głębi, dlatego rysuje się osobno, przed pokojem.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WYS = 200, DET_G = [150, 60], DET_P = [260, 90];
export class MiastoPodPokojem {
  static async wczytaj(renderer, kolobrzeg, { wszystko = !kolobrzeg } = {}) {
    if (kolobrzeg) document.documentElement.dataset.miasto = 'kolobrzeg';
    const [S, A, M, O] = await Promise.all([import('../makieta/swiatlo.js'), import('../makieta/arkusze.js'), import('../makieta/miasto.js'), import('../makieta/okolica.js')]); await A.wczytajObrys();
    const m = new MiastoPodPokojem(renderer, S, kolobrzeg); if (!kolobrzeg) m.B = await import('../rakieta/biuro/miejsce.js'); m.A = A; m.okoC = O.OKO_C; m.miasto = new M.Prenzlau(); m.g.add(m.miasto.g); const a = await m.miasto.wczytaj(0, renderer); m.ok = await O.Okolica.wczytaj(A.KAT[0], renderer); m.g.add(m.ok.g); m.g.add(O.niebo());
    const cien = (a, i) => { const c = new S.Cien(renderer, i, i ? a.ark : S.U, 2048), p = M.cienProsty(A.SRODKI[i]), md = M.matCienDrobne(); for (const x of [a.grunt, a.dom]) c.dodaj(x, p); c.dodaj(a.drz.cien, a.drz.matCien); for (const x of [a.auta, a.lat, a.trz, a.lodki]) if (x) c.dodaj(x, md); m.cienie.push(c); return c; }; m.cienie = []; cien(a, 0);
    m.miasto.det = DET_G; m.miasto.jakosc = 0.6;      // z 200 m nie widać drobiazgów: bez rynien, lukarn i balkonów
    // shadery i tekstury przygotowane od razu, żeby przy otwarciu ściany nic nie szarpnęło
    const k = new THREE.PerspectiveCamera(70, 1, 3, 9000); k.position.set(0, 300, 0); k.lookAt(0, 0, 0); k.updateMatrixWorld(true); m.ustaw(V(0, 1.2, 0)); m.widac = true; m.krok(0.016, V(0, 1.2, 0), V(1, 0, 0)); m.widac = false; try { await renderer.compileAsync(m.scena, k); } catch { /* starsza przeglądarka: skompiluje przy pierwszym obrazie */ }
    // biuro stoi 2,8 km od starego miasta, na czwartym arkuszu makiety: reszta Prenzlau doczytuje się po cichu, po jednym arkuszu
    if (wszystko) m.reszta = (async () => { for (const i of [3, 2, 1]) { await new Promise((z) => setTimeout(z, 400)); const b = await m.miasto.wczytaj(i, renderer); m.miasto.jakosc = 0.6; cien(b, i).krok(); try { await renderer.compileAsync(m.scena, k); } catch { /* jak wyżej */ } } if (kolobrzeg) try { const Um = await import('../makieta/ulice.js'); m.ulice = await Um.Ulice.wczytaj((x, z) => m.miasto.wys(x, z)); } catch (e) { console.warn('miasto: ulice', e); } m.cale = true; window.miastoCale = true; })().catch((e) => console.warn('miasto: arkusze', e)); else { m.cale = true; window.miastoCale = true; }
    return m;
  }
  constructor(renderer, S, kolobrzeg) {
    this.r = renderer; this.S = S; this.scena = new THREE.Scene(); this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.scena.add(this.g); this.M = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.oko = V(); this.kier = V(); this.widac = false; this.t = 0; this.blisko = 3;
    this.kol = !!kolobrzeg; this.nad = kolobrzeg ? [150, -40] : [75, -95];      // nad tym miejscem wisi widz: obok katedry albo kościoła Mariackiego
  }
  // pokój → miasto: „dół” miasta to oś +X pokoju, zachód jest po stronie sufitu; głowa wisi WYS metrów nad gruntem
  ustaw(glowa) {
    const [x, z] = this.nad, y = this.miasto.wys(x, z) + WYS; this.S.pora(this.godz ?? 19.9); this.eksp = this.S.pora(this.godz ?? 19.9);
    this.M.set(0, -1, 0, 0, -1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1); const c = V(x, y, z).applyMatrix4(this.M); this.M.setPosition(glowa.x - c.x, glowa.y - c.y, glowa.z - c.z); this.inv.copy(this.M).invert(); this.g.matrix.copy(this.M); this.g.matrixWorldNeedsUpdate = true; this.S.U.uInv.value.copy(this.inv); this.cienie[0].brudny = true; this.cienie[0].krok(); this.plasko = false;
  }
  // pokój → miasto bez przechylania: pokój stoi tam, gdzie naprawdę (biuro: piętro przy Brüssower Allee) albo na ostatnim piętrze bloku na starówce (salon).
  // G: głowa siedzącego widza. Zwraca cel w układzie pokoju: wieżę kościoła Mariackiego albo bazyliki.
  poziomo(G, godz = 21.1, okno = null) {
    const W = this.kol ? [171, 62, -62] : [19, 70, -135]; let cx, cz, x0, y0, z0;
    if (this.kol) { const [px, pz] = this.blok ||= this.szukajBloku(W), d = Math.hypot(W[0] - px, W[2] - pz), dx = (W[0] - px) / d, dz = (W[2] - pz) / d, nx = okno ? okno.n.x : 0, nz = okno ? okno.n.z : -1; cx = nx * dx + nz * dz; cz = nx * dz - nz * dx; x0 = px - (cx * G.x - cz * G.z); z0 = pz - (cz * G.x + cx * G.z); y0 = this.miasto.wys(px, pz) + Math.max(3, this.ok.nad(px, pz) - 2.7);
      /* okno pokoju staje w elewacji bloku: pokój przesuwa się wzdłuż kierunku okna, aż tuż za szybą zaczyna się powietrze */
      if (okno) { const wx = cx * okno.p.x - cz * okno.p.z + x0, wz = cz * okno.p.x + cx * okno.p.z + z0, wb = (t) => this.ok.nad(wx + dx * t, wz + dz * t) > 3; let t = 0; if (wb(0)) { while (t < 40 && wb(t)) t += 0.25; t -= 0.35; } else { while (t > -40 && !wb(t)) t -= 0.25; t -= 0.1; } x0 += dx * t; z0 += dz * t; } }
    else { const { EX, EZ, NAROZNIK: [NX, NZ], PIETRO } = this.B; cx = EZ[0]; cz = EZ[1]; x0 = NX + 4.384 * EX[0] + 0.36 * EZ[0]; z0 = NZ + 4.384 * EX[1] + 0.36 * EZ[1]; y0 = PIETRO; }
    this.eksp = this.S.pora(godz); this.inv.set(cx, 0, -cz, x0, 0, 1, 0, y0, cz, 0, cx, z0, 0, 0, 0, 1); this.M.copy(this.inv).invert(); this.g.matrix.copy(this.M); this.g.matrixWorldNeedsUpdate = true; this.S.U.uInv.value.copy(this.inv); for (const c of this.cienie) { c.brudny = true; c.krok(); } this.plasko = true;
    return V(...W).applyMatrix4(this.M);
  }
  // blok mieszkalny 230–330 m od bazyliki, z którego dachu widać ją ponad starówką: zawsze ten sam, bo szukanie idzie stałą kolejnością
  szukajBloku(W) { const n = (x, z) => this.ok.nad(x, z); for (const r of [280, 250, 310, 230, 330]) for (let i = 0; i < 48; i++) { const a = 2.2 + i * 0.1309, x = W[0] + r * Math.cos(a), z = W[2] + r * Math.sin(a), h = n(x, z); if (h > 11 && h < 22 && [[5, 0], [-5, 0], [0, 5], [0, -5]].every(([dx, dz]) => Math.abs(n(x + dx, z + dz) - h) < 1.5)) return [x, z]; } return [W[0] - 200, W[2] + 190]; }
  krok(dt, glowa, patrzy) {
    if (!this.widac) return; const U = this.S.U; this.t += dt; U.uCzas.value = this.t; U.uInv.value.copy(this.inv); this.oko.copy(glowa).applyMatrix4(this.inv); this.kier.copy(patrzy).transformDirection(this.inv);
    if (this.jak) this.miasto.jakosc = this.jak; this.miasto.zBliska = false; this.miasto.det = this.detW || (this.plasko ? DET_P : DET_G); this.miasto.rozdziel(this.oko, 700, this.kier, 1.0); this.ok.drz?.rozdziel(this.oko, 700, this.kier, 1.0); this.miasto.krok(dt, this.t);
  }
  rysuj(kamera) {
    const r = this.r, n = this.blisko, f = 9000, a = -(f + n) / (f - n), b = -2 * f * n / (f - n), tm = r.toneMapping, te = r.toneMappingExposure; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.eksp;
    const K = r.xr.isPresenting ? [r.xr.getCamera(), ...r.xr.getCamera().cameras] : [kamera], Z = K.map((c) => [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]]); for (const c of K) { c.projectionMatrix.elements[10] = a; c.projectionMatrix.elements[14] = b; }
    r.render(this.scena, kamera); K.forEach((c, i) => { [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]] = Z[i]; }); r.toneMapping = tm; r.toneMappingExposure = te; r.clearDepth();
  }
}
