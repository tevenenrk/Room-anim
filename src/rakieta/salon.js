import { V } from '../matma.js';
import { J } from '../jezyk.js';
// Rakieta z Salonu: start z morza przy Kołobrzegu. Drugi pokój (biuro w Prenzlau) opisuje biuro/odmiana.js, z tymi samymi polami.
export const SALON = {
  id: 'salon', glb: './assets/salon_na_skan.glb', nagranie: './assets/rakieta/rozpad.bin', miejsce: [0.72, 1.22, -0.30], cel: [3.42, -0.385], korekta: 'room-anim-korekta', obrot: 'room-anim-obrot', srodek: [1.7, 0, 0.17], swiatlo: [1.2, 1, 0.1], stolik: [1.50, 0.66, -0.48],
  // Odliczanie wyświetla się dokładnie na ekranie telewizora ze skanu: ten sam prostokąt i pochylenie, więc bryła telewizora zostaje bez zmian.
  ekran: { p: [3.2666, 1.4053, -0.385], n: [-0.9743, -0.2249, 0], sz: 0.885, wy: 0.498 }, slon: V(-0.60, 0.66, 0.46).normalize(),      // Słońce z południowego zachodu
  pokoj: { pekaPodloga: 1.72, peka: { Dywan: 0.36, Telewizor: 0 }, polysk: { sciany_podloga_sufit: -0.8, szafki_okna_drzwi: 0.45, wozek_biurko_drobiazgi: 0.3, kanapa_stol_dywan: 0.12, kolory: 0.8, szklo: 0.9, szklo_kolor: 0.9 } },
  straz: (x, y, z, { z0, z1 }) => x > (z < z0 + 0.02 || z > z1 - 0.02 ? 0.4 : 1.9), sceny: (S) => S,
  tekst: { usiadz: J('Usiądź. Animacja jest pomyślana na siedząco, z miejsca na kanapie.', 'Sit down. The animation is made to be watched seated, from the sofa.'), pewne: J('Pokój pasuje do skanu. Sprawdź ściany i usiądź na kanapie.', 'The room matches the scan. Check the walls and sit on the sofa.') },
};
