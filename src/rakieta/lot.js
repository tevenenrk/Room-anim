import * as THREE from 'three';
// Tor lotu i ustawienie pokoju. Układ „layer” (z vr-cosmos): metry, (0,0,0) = wejście na molo, −z = północ, +x = wschód, y = góra.
// Pokój stoi na czubku rakiety: +x pokoju = dziura po ścianie z telewizorem, +y pokoju = nos rakiety.
const clamp = THREE.MathUtils.clamp, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// gładka krzywa przez klatki kluczowe [czas, wartość] (monotoniczna, bez przestrzeleń)
export function krzywa(K) {
  const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (t) => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; };
}
// średnia z krótkiego okna: znikają skoki przyspieszenia w klatkach kluczowych, a kształt krzywej zostaje
const WAGI = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((x) => [x, (1 + Math.cos(Math.PI * x)) / 8]);
const gladka = (f, okno, od = -1e9) => (t) => { const w = okno * (1 - Math.exp(-Math.max(0, (t - od) * 0.45) / okno)); let s = 0; for (const [x, k] of WAGI) if (k > 1e-9) s += k * f(t + x * w); return s; };
export const LY = 9.4607e15, R_KSIEZYCA = 1.7374e6, D_KSIEZYCA = 3.844e8, AU = 1.496e11;
export const WYS_POKOJU = 70.7;                  // podłoga pokoju nad płytą startową (stół 6 m + rakieta)
export const AZ_KATEDRY = 153;                   // azymut z plaży na katedrę: tam patrzy dziura w czasie pionowego lotu

// ---------- scenariusz (sekundy) ----------
export const T = { licz: 5, zero: 10, sciana: 12.2, start: 21, obrot: 47, orbita: 84, odlot: 122, ksiezyc: 153, uklad: 178, gwiazdy: 198, galaktyka: 216, grupa: 234, siec: 250, koniec: 272 };
// [początek, nazwa, krótki podpis na pasku]
export const SCENY = [[0, 'Cisza w pokoju', 'Pokój'], [T.licz, 'Odliczanie'], [T.zero, 'Zapłon, pokój się rozpada', 'Zapłon'], [T.start, 'Start, widok na katedrę', 'Start'], [T.obrot, 'Obrót na zachód', 'Na zachód'], [T.orbita, 'Orbita nad Europą i Atlantykiem', 'Orbita'], [T.odlot, 'Zejście z orbity', 'Odlot'], [T.ksiezyc - 9, 'Mijamy Księżyc', 'Księżyc'], [T.uklad - 9, 'Układ Słoneczny', 'Planety'], [T.gwiazdy - 8, 'Sąsiednie gwiazdy', 'Gwiazdy'], [T.galaktyka - 9, 'Droga Mleczna', 'Droga Mleczna'], [T.grupa - 9, 'Galaktyki', 'Galaktyki'], [T.siec - 9, 'Sieć kosmiczna', 'Sieć'], [T.koniec - 12, 'Granica widzialnego Wszechświata', 'Granica']];
export const ZWOLNIENIA = [[T.sciana + 1.2, 0.5, 1.5], [T.ksiezyc + 1, 0.5, 2.5]];      // domyślne strefy: [chwila, prędkość, połowa długości]
const lg = Math.log10;
// log10 wysokości nad plażą; po zejściu z orbity log10 odległości od środka Ziemi
const wys = gladka(krzywa([[T.start, 0], [T.start + 3, lg(8)], [T.start + 7, lg(70)], [T.start + 12, lg(230)], [T.start + 19, lg(620)], [T.obrot, lg(2400)], [T.obrot + 12, lg(22000)], [T.obrot + 24, lg(110000)], [T.orbita, lg(290000)], [T.orbita + 14, lg(400000)], [T.odlot, lg(400000)]]), 2.4, T.start);
const oddal = gladka(krzywa([[T.odlot, 0], [T.odlot + 8, lg(6.771e6 + 5e5) - lg(6.771e6)], [T.odlot + 16, lg(2.6e7) - lg(6.771e6)], [T.ksiezyc - 5, lg(D_KSIEZYCA - 9e6) - lg(6.771e6)], [T.ksiezyc, lg(D_KSIEZYCA + 2e6) - lg(6.771e6)], [T.ksiezyc + 6, lg(D_KSIEZYCA + 2.2e7) - lg(6.771e6)], [T.ksiezyc + 11, lg(1.3e11) - lg(6.771e6)], [T.uklad, lg(2.6e12) - lg(6.771e6)], [T.uklad + 7, lg(1.15e13) - lg(6.771e6)], [T.gwiazdy - 5, lg(2 * LY) - lg(6.771e6)], [T.gwiazdy + 4, lg(60 * LY) - lg(6.771e6)], [T.galaktyka - 8, lg(3000 * LY) - lg(6.771e6)], [T.galaktyka, lg(8.5e4 * LY) - lg(6.771e6)], [T.galaktyka + 6, lg(1.9e5 * LY) - lg(6.771e6)], [T.grupa, lg(3.2e6 * LY) - lg(6.771e6)], [T.grupa + 5, lg(8e6 * LY) - lg(6.771e6)], [T.siec, lg(3e8 * LY) - lg(6.771e6)], [T.koniec - 8, lg(9.5e10 * LY) - lg(6.771e6)], [T.koniec, lg(1.45e11 * LY) - lg(6.771e6)]]), 1.6);
const luk = gladka(krzywa([[T.obrot, 0], [T.obrot + 12, 0.0022], [T.obrot + 24, 0.022], [T.orbita, 0.075], [T.orbita + 11, 0.18], [T.orbita + 22, 0.37], [T.odlot - 8, 0.66], [T.odlot, 0.79], [T.odlot + 12, 0.83]]), 3);      // droga wzdłuż orbity [rad]
const przech = gladka(krzywa([[T.obrot - 8, -117], [T.obrot + 4, 0]]), 2.6);                                                   // obrót wokół osi: z katedry na zachód
const kat = gladka(krzywa([[T.obrot, 90], [T.obrot + 12, 74], [T.obrot + 24, 48], [T.orbita, 33], [T.orbita + 12, 26], [T.odlot - 6, 26], [T.odlot + 9, 90]]), 3);      // nos nad horyzontem
const przegub = gladka(krzywa([[T.odlot + 4, 0], [T.odlot + 16, 90]]), 2.6);                                                   // pokój obraca się na czubku: 90° = patrzymy za rakietę
const ciag = krzywa([[T.zero, 0], [T.zero + 0.6, 1], [T.orbita - 2, 1], [T.orbita, 0], [T.odlot - 7, 0], [T.odlot - 5, 1], [T.koniec - 14, 1], [T.koniec, 0.6]]);
const wstrzas = krzywa([[T.zero, 0], [T.zero + 1, 1], [T.start, 0.8], [T.start + 6, 0.6], [T.obrot, 0.22], [T.orbita - 3, 0.1], [T.orbita, 0]]);

export class Lot {
  // C – środek Ziemi w układzie layer, S – punkt startu (poziom podłogi pokoju)
  constructor(C, S) {
    this.C = C; this.S = S; this.u0 = S.clone().sub(C); this.r0 = this.u0.length(); this.u0.normalize(); this.t0 = v3(-1, 0, 0); this.t0.addScaledVector(this.u0, -this.t0.dot(this.u0)).normalize();
    this.P = v3(); this.Q = new THREE.Quaternion(); this.M = new THREE.Matrix4(); this.k = 1; this.d = 0; this.faza(0);
  }
  krok(t) {
    const s = luk(t), U = v3().copy(this.u0).multiplyScalar(Math.cos(s)).addScaledVector(this.t0, Math.sin(s)), H = v3().copy(this.t0).multiplyScalar(Math.cos(s)).addScaledVector(this.u0, -Math.sin(s));
    const wh = wys(t), h = t <= T.start ? 0 : 10 ** wh - 1, od = oddal(t); this.h = h; this.d = (this.r0 + h) * 10 ** od; this.P.copy(this.C).addScaledVector(U, this.d); this.U = U;
    const th = THREE.MathUtils.degToRad(kat(t)), n = v3().copy(U).multiplyScalar(Math.sin(th)).addScaledVector(H, Math.cos(th)), v = v3().copy(H).multiplyScalar(Math.sin(th)).addScaledVector(U, -Math.cos(th)); v.applyAxisAngle(n, -THREE.MathUtils.degToRad(przech(t)));
    const g = this.g = THREE.MathUtils.degToRad(przegub(t)), x = v3().copy(v).multiplyScalar(Math.cos(g)).addScaledVector(n, -Math.sin(g)), y = v3().copy(n).multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g)), z = v3().crossVectors(x, y);
    this.Q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.Qi = this.Q.clone().invert(); this.nos = n;
    this.k = Math.min(1, 2e7 / this.d); this.ciag = ciag(t); this.wstrzas = wstrzas(t); return this;
  }
  faza(t) { return this.krok(t); }
  // punkt układu layer → pokój (w skali k)
  doPokoju(p, o = v3()) { return o.copy(p).sub(this.P).applyQuaternion(this.Qi).multiplyScalar(this.k); }
  macierz() { const m = this.M.makeRotationFromQuaternion(this.Qi).scale(v3(this.k, this.k, this.k)), p = this.doPokoju(v3()); m.setPosition(p); return m; }
}
export { clamp, v3 };
