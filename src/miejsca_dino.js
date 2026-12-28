import { J } from './jezyk.js';
import { opcjeBiura } from './widz.js';

// Pokoje trybu dinozaurów. Dżungla i zwierzęta są ułożone względem ściany, która pada (x = 3,42, środek wyrwy z = −0,385), dlatego Biuro przesuwa się tak, żeby jego ściana naprzeciwko lodówki stała dokładnie w tym miejscu.
const DX = 3.42 - 6.079, DZ = -0.385 + 0.48;
function przesun(sc) { const P = sc.userData.pokoj; if (!P.przesuniety) { P.przesuniety = true; P.obrys = P.obrys.map(([x, z]) => [x + DX, z + DZ]); P.srodek = [P.srodek[0] + DX, P.srodek[1] + DZ]; for (const e of P.elementy) { e.x += DX; e.z += DZ; } } sc.position.set(DX, 0, DZ); }
export const POKOJE = {
  salon: { id: 'salon', glb: './assets/salon_na_skan.glb', obszar: [-0.17, 3.57, -2.97, 3.31], start: [1.2, 1.65, 0.55], chodz: [0.25, 3.0, -2.4, 2.8], opcje: {}, miejsce: [1.2, 0.55],
    pokoj: { gruz: { mur: 12, meble: 10, dwor: 34 }, polysk: { sciany_podloga_sufit: -0.8, szafki_okna_drzwi: 0.45, wozek_biurko_drobiazgi: 0.3, kanapa_stol_dywan: 0.12, kolory: 0.8, szklo: 0.9, szklo_kolor: 0.9 } } },
  biuro: { id: 'biuro', glb: './assets/biuro_na_skan.glb', obszar: [-2.81, 3.57, -4.14, 4.33], start: [1.12 + DX, 1.25, -0.385], chodz: [-2.0, 3.0, -3.5, 3.6], opcje: { cel: [3.42, -0.385], ...opcjeBiura(DX, DZ) }, miejsce: [1.12 + DX, -0.385],
    pokoj: { przygotuj: przesun, tvZ: -0.385, gruz: { mur: 22, meble: 12, dwor: 34 }, peka: { Szafka_otwarta: 0.42, Regal_niski: 0.5, Biurko_z_monitorami: 0.5, Szafa_A: 0.6, Szafa_B: 0.6, Szafa_C: 0.62 }, polysk: { sciany_podloga_sufit: 0, szafki_okna_drzwi: 0.3, biurka_meble: 0.25, kolory: 0.7, szklo: 0.9 } },
    tekst: { opis: J('Usiądź tyłem do lodówki. Przez pierwsze pięć sekund nic się nie dzieje. Potem pada ściana naprzeciwko.', 'Sit with your back to the fridge. Nothing happens for the first five seconds. Then the wall in front of you comes down.'), siad: J('VR: usiądź tyłem do lodówki, twarzą do ściany z regałami.', 'VR: sit with your back to the fridge, facing the wall with the shelves.') } },
};
