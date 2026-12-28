import * as THREE from 'three';
import { J } from '../jezyk.js';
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
export const AZ_KATEDRY = 147;                   // azymut z platformy na molo i katedrę: tam patrzy dziura w czasie pionowego lotu

// ---------- scenariusz (sekundy) ----------
export const T = { licz: 5, zero: 10, sciana: 12.2, start: 21, obrot: 47, orbita: 84, odlot: 122, ksiezyc: 153, mars: 166, jowisz: 175, saturn: 184, uran: 192, neptun: 199, uklad: 211, gwiazdy: 226, galaktyka: 256, grupa: 275, siec: 294, granica: 322, koniec: 334 };
// [początek, nazwa, krótki podpis na pasku]
export const SCENY = [[0, J('Cisza w pokoju', 'Quiet room'), J('Pokój', 'Room')], [T.licz, J('Odliczanie', 'Countdown')], [T.zero, J('Zapłon, pokój się rozpada', 'Ignition, the room falls apart'), J('Zapłon', 'Ignition')], [T.start, J('Start z morza, widok na Kołobrzeg', 'Lift-off from the sea, view of Kołobrzeg'), 'Start'], [T.obrot, J('Obrót na zachód', 'Turning west'), J('Na zachód', 'West')], [T.orbita, J('Orbita nad Europą i Atlantykiem', 'Orbit over Europe and the Atlantic'), J('Orbita', 'Orbit')], [T.odlot, J('Zejście z orbity', 'Leaving orbit'), J('Odlot', 'Departure')], [T.ksiezyc - 9, J('Mijamy Księżyc', 'Passing the Moon'), J('Księżyc', 'Moon')], [T.mars - 4, J('Mijamy planety: prawdziwe rozmiary i orbity', 'Passing the planets: true sizes and orbits'), J('Planety', 'Planets')], [T.neptun + 5, J('Cały Układ Słoneczny', 'The whole Solar System'), J('Układ Słoneczny', 'Solar System')], [T.gwiazdy - 8, J('Między gwiazdami', 'Among the stars'), J('Gwiazdy', 'Stars')], [T.galaktyka - 9, J('Droga Mleczna', 'The Milky Way')], [T.grupa - 9, J('Galaktyki', 'Galaxies')], [T.siec - 9, J('Sieć kosmiczna, coraz większe struktury', 'The cosmic web, ever larger structures'), J('Sieć', 'Web')], [T.granica - 7, J('Granica obserwowalnego Wszechświata', 'Edge of the observable Universe'), J('Granica', 'Edge')]];
export const ZWOLNIENIA = [[T.sciana + 1.2, 0.5, 1.5], [T.ksiezyc + 1, 0.5, 2.5]];      // domyślne strefy: [chwila, prędkość, połowa długości]
const lg = Math.log10;
// ---------- Układ Słoneczny w prawdziwej skali ----------
// [nazwa, tekstura, półoś orbity w au, promień w metrach, kąt na orbicie albo { t, bok }]: te z chwilą „t” mijamy z bliska („bok” = odległość w bok w promieniach planety, minus = z lewej).
// Prawdziwe są rozmiary i odległości od Słońca; miejsca planet na orbitach są ustawione tak, żeby leżały przy drodze.
export const BOK_SLONCA = 0.86;                  // [rad] kąt między drogą rakiety a kierunkiem Ziemia–Słońce
export const PLANETY = [[J('Merkury', 'Mercury'), 'mercury', 0.387, 2.4397e6, 2.1, 0xb8a890], [J('Wenus', 'Venus'), 'venus_surface', 0.723, 6.0518e6, 4.0, 0xe8c890], [J('Ziemia', 'Earth'), null, 1, 6.371e6, 0, 0x6fa8ff], ['Mars', 'mars', 1.524, 3.3895e6, { t: T.mars, bok: -2.7 }, 0xff8a5a], [J('Jowisz', 'Jupiter'), 'jupiter', 5.203, 6.9911e7, { t: T.jowisz, bok: 2.7 }, 0xe0b890], ['Saturn', 'saturn', 9.537, 5.8232e7, { t: T.saturn, bok: -4.2 }, 0xe8d4a0], [J('Uran', 'Uranus'), 'uranus', 19.19, 2.5362e7, { t: T.uran, bok: 3.0 }, 0x9fe0e8], [J('Neptun', 'Neptune'), 'neptune', 30.07, 2.4622e7, { t: T.neptun, bok: -3.0 }, 0x6f90ff]];
export const naOrbicie = (a) => AU * (Math.cos(BOK_SLONCA) + Math.sqrt(a * a - Math.sin(BOK_SLONCA) ** 2));      // tu droga przecina orbitę o półosi a
export const WSZECHSWIAT = 4.65e10;              // promień obserwowalnego Wszechświata [lata świetlne]
const R1 = 6.771e6, lo = (d) => lg(d) - lg(R1), przeloty = PLANETY.filter((p) => p[4].t).flatMap(([, , a, r, { t, bok }]) => { const D = naOrbicie(a), b = Math.abs(bok) * r, sz = Math.min(1, (T.neptun - t) / 9 + 0.72); return [[t - 2.9 * sz, lo(D - 4 * b)], [t, lo(D + 0.8 * b)], [t + 3.2 * sz, lo(D + 7 * b)]]; });
// log10 wysokości nad plażą; po zejściu z orbity log10 odległości od środka Ziemi
const wys = gladka(krzywa([[T.start, 0], [T.start + 3, lg(8)], [T.start + 7, lg(70)], [T.start + 12, lg(230)], [T.start + 19, lg(620)], [T.obrot, lg(2400)], [T.obrot + 12, lg(22000)], [T.obrot + 24, lg(110000)], [T.orbita, lg(290000)], [T.orbita + 14, lg(400000)], [T.odlot, lg(400000)]]), 2.4, T.start);
const oddal = gladka(krzywa([[T.odlot, 0], [T.odlot + 8, lo(6.771e6 + 5e5)], [T.odlot + 16, lo(2.6e7)], [T.ksiezyc - 5, lo(D_KSIEZYCA - 9e6)], [T.ksiezyc, lo(D_KSIEZYCA + 2e6)], [T.ksiezyc + 5, lo(D_KSIEZYCA + 2.2e7)], ...przeloty,
  [T.uklad - 3, lo(1.1e13)], [T.uklad + 3, lo(2.4e13)], [T.gwiazdy - 6, lo(0.3 * LY)], [T.gwiazdy, lo(4 * LY)], [T.gwiazdy + 8, lo(45 * LY)], [T.gwiazdy + 16, lo(520 * LY)], [T.galaktyka - 6, lo(9000 * LY)], [T.galaktyka, lo(8.5e4 * LY)], [T.galaktyka + 6, lo(1.9e5 * LY)], [T.grupa - 5, lo(1.1e6 * LY)], [T.grupa, lo(3.2e6 * LY)], [T.grupa + 6, lo(1.1e7 * LY)], [T.siec, lo(1.3e8 * LY)], [T.siec + 9, lo(9e8 * LY)], [T.siec + 18, lo(6.5e9 * LY)], [T.granica - 1.3, lo(3.6e10 * LY)], [T.granica, lo(4.42e10 * LY)], [T.granica + 2.2, lo(4.3e10 * LY)], [T.koniec, lo(4.33e10 * LY)]]), 1.2);
const luk = gladka(krzywa([[T.obrot, 0], [T.obrot + 12, 0.0022], [T.obrot + 24, 0.022], [T.orbita, 0.075], [T.orbita + 11, 0.18], [T.orbita + 22, 0.37], [T.odlot - 8, 0.66], [T.odlot, 0.79], [T.odlot + 12, 0.83], [T.neptun + 2, 0.83], [T.uklad + 4, 1.42]]), 3);      // droga wzdłuż orbity [rad]
const przechZ = (az) => gladka(krzywa([[T.obrot - 8, az - 270], [T.obrot + 4, 0]]), 2.6);                                                   // obrót wokół osi: z katedry (albo z innego azymutu startu) na zachód
const kat = gladka(krzywa([[T.obrot, 90], [T.obrot + 12, 74], [T.obrot + 24, 48], [T.orbita, 33], [T.orbita + 12, 26], [T.odlot - 6, 26], [T.odlot + 9, 90]]), 3);      // nos nad horyzontem
const przegub = gladka(krzywa([[T.odlot + 4, 0], [T.odlot + 16, 90]]), 2.6);                                                   // pokój obraca się na czubku: 90° = patrzymy za rakietę
const ciag = krzywa([[T.zero, 0], [T.zero + 0.6, 1], [T.orbita - 2, 1], [T.orbita, 0], [T.odlot - 7, 0], [T.odlot - 5, 1], [T.granica, 1], [T.granica + 0.5, 0.15], [T.koniec, 0]]);
const wstrzas = krzywa([[T.zero, 0], [T.zero + 1, 1], [T.start, 0.8], [T.start + 6, 0.6], [T.obrot, 0.22], [T.orbita - 3, 0.1], [T.orbita, 0], [T.granica - 0.1, 0], [T.granica + 0.15, 0.9], [T.granica + 3.5, 0]]);

export class Lot {
  // C – środek Ziemi w układzie layer, S – punkt startu (poziom podłogi pokoju)
  constructor(C, S, az = AZ_KATEDRY) {
    this.przech = przechZ(az); this.C = C; this.S = S; this.u0 = S.clone().sub(C); this.r0 = this.u0.length(); this.u0.normalize(); this.t0 = v3(-1, 0, 0); this.t0.addScaledVector(this.u0, -this.t0.dot(this.u0)).normalize();
    this.P = v3(); this.Q = new THREE.Quaternion(); this.M = new THREE.Matrix4(); this.k = 1; this.d = 0; this.faza(0);
  }
  krok(t) {
    const s = luk(t), U = v3().copy(this.u0).multiplyScalar(Math.cos(s)).addScaledVector(this.t0, Math.sin(s)), H = v3().copy(this.t0).multiplyScalar(Math.cos(s)).addScaledVector(this.u0, -Math.sin(s));
    const wh = wys(t), h = t <= T.start ? 0 : 10 ** wh - 1, od = oddal(t); this.h = h; this.d = (this.r0 + h) * 10 ** od; this.P.copy(this.C).addScaledVector(U, this.d); this.U = U;
    const th = THREE.MathUtils.degToRad(kat(t)), n = v3().copy(U).multiplyScalar(Math.sin(th)).addScaledVector(H, Math.cos(th)), v = v3().copy(H).multiplyScalar(Math.sin(th)).addScaledVector(U, -Math.cos(th)); v.applyAxisAngle(n, -THREE.MathUtils.degToRad(this.przech(t)));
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
