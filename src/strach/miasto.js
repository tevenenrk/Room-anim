import * as THREE from 'three';
// Miasto pod pokojem: makieta w skali 1:1 widziana z 200 m, gdy pokój leży na boku, a ściana naprzeciwko jest otwarta.
// Biuro wisi nad starym miastem w Prenzlau, salon nad starówką Kołobrzegu. Silnik i dane są te same co w makietach.
// Miasto ma własny zakres głębi, dlatego rysuje się osobno, przed pokojem.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WYS = 200;
export class MiastoPodPokojem {
  static async wczytaj(renderer, kolobrzeg) {
    if (kolobrzeg) document.documentElement.dataset.miasto = 'kolobrzeg';
    const [S, A, M, O] = await Promise.all([import('../makieta/swiatlo.js'), import('../makieta/arkusze.js'), import('../makieta/miasto.js'), import('../makieta/okolica.js')]); await A.wczytajObrys();
    const m = new MiastoPodPokojem(renderer, S, kolobrzeg); m.miasto = new M.Prenzlau(); m.g.add(m.miasto.g); const a = await m.miasto.wczytaj(0, renderer); m.ok = await O.Okolica.wczytaj(A.KAT[0], renderer); m.g.add(m.ok.g); m.g.add(O.niebo());
    const c = new S.Cien(renderer, 0, S.U, 2048), p = M.cienProsty(A.SRODKI[0]), md = M.matCienDrobne(); for (const x of [a.grunt, a.dom]) c.dodaj(x, p); c.dodaj(a.drz.cien, a.drz.matCien); for (const x of [a.auta, a.lat, a.trz, a.lodki]) if (x) c.dodaj(x, md); m.cien = c;
    m.miasto.det = [150, 60]; m.miasto.jakosc = 0.6;      // z 200 m nie widać drobiazgów: bez rynien, lukarn i balkonów
    // shadery i tekstury przygotowane od razu, żeby przy otwarciu ściany nic nie szarpnęło
    const k = new THREE.PerspectiveCamera(70, 1, 3, 9000); k.position.set(0, 300, 0); k.lookAt(0, 0, 0); k.updateMatrixWorld(true); m.ustaw(V(0, 1.2, 0)); m.widac = true; m.krok(0.016, V(0, 1.2, 0), V(1, 0, 0)); m.widac = false; try { await renderer.compileAsync(m.scena, k); } catch { /* starsza przeglądarka: skompiluje przy pierwszym obrazie */ }
    return m;
  }
  constructor(renderer, S, kolobrzeg) {
    this.r = renderer; this.S = S; this.scena = new THREE.Scene(); this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.scena.add(this.g); this.M = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.oko = V(); this.kier = V(); this.widac = false; this.t = 0;
    this.nad = kolobrzeg ? [150, -40] : [75, -95];      // nad tym miejscem wisi widz: obok katedry albo kościoła Mariackiego
  }
  // pokój → miasto: „dół” miasta to oś +X pokoju, zachód jest po stronie sufitu; głowa wisi WYS metrów nad gruntem
  ustaw(glowa) {
    const [x, z] = this.nad, y = this.miasto.wys(x, z) + WYS; this.S.pora(this.godz ?? 19.9); this.eksp = this.S.pora(this.godz ?? 19.9);
    this.M.set(0, -1, 0, 0, -1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1); const c = V(x, y, z).applyMatrix4(this.M); this.M.setPosition(glowa.x - c.x, glowa.y - c.y, glowa.z - c.z); this.inv.copy(this.M).invert(); this.g.matrix.copy(this.M); this.g.matrixWorldNeedsUpdate = true; this.S.U.uInv.value.copy(this.inv); this.cien.brudny = true; this.cien.krok();
  }
  krok(dt, glowa, patrzy) {
    if (!this.widac) return; const U = this.S.U; this.t += dt; U.uCzas.value = this.t; U.uInv.value.copy(this.inv); this.oko.copy(glowa).applyMatrix4(this.inv); this.kier.copy(patrzy).transformDirection(this.inv);
    this.miasto.zBliska = false; this.miasto.rozdziel(this.oko, 700, this.kier, 1.0); this.ok.drz?.rozdziel(this.oko, 700, this.kier, 1.0); this.miasto.krok(dt, this.t);
  }
  rysuj(kamera) {
    const r = this.r, n = 3, f = 9000, a = -(f + n) / (f - n), b = -2 * f * n / (f - n), tm = r.toneMapping, te = r.toneMappingExposure; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.eksp;
    const K = r.xr.isPresenting ? [r.xr.getCamera(), ...r.xr.getCamera().cameras] : [kamera], Z = K.map((c) => [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]]); for (const c of K) { c.projectionMatrix.elements[10] = a; c.projectionMatrix.elements[14] = b; }
    r.render(this.scena, kamera); K.forEach((c, i) => { [c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]] = Z[i]; }); r.toneMapping = tm; r.toneMappingExposure = te; r.clearDepth();
  }
}
