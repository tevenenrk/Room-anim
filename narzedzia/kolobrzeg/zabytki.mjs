// Miejsca, które warto rozpoznać z daleka: każde ma własną bryłę zamiast domu z generatora. ZABYTKI: kto() wybiera budynek z planu, rob() go buduje.
import { hala, basen, strzelnica, lucznicza, kopernik } from './sport.mjs';
import { katedra, ratusz, lontowa, wiezienna, cisnien, nmp, cerkiew, hosso } from './starowka.mjs';
import { restauracja, budka } from './bulwar.mjs';
import { molo, latarnia, baltyk, muszla, reduta, trybunaA, trybunaB, trybunaL, karuzela, marcin, krzyzowe, chrystusowy, kasa, dworzec, masztWejscia } from './morskie.mjs';
import { ZYGMUNTOWSKA } from './zygmuntowska.mjs'; import { GMACHY } from './gmachy.mjs'; import { GIERCZAK, kupiecka } from './gierczak.mjs'; import { MUZEUM } from './muzeum.mjs'; import { galeriaMolo, kram } from './deptak.mjs';
export const PUNKTY = {};
const przy = (x, z, d = 6) => (b) => Math.hypot(b.wx - x, b.wz - z) < d, nazwa = (n) => (b) => b.n?.startsWith(n);
export const ZABYTKI = [
  ...ZYGMUNTOWSKA,
  ...GMACHY, ...GIERCZAK, ...MUZEUM(przy),
  { kto: nazwa('Galeria MOLO'), rob: galeriaMolo }, { kto: przy(-601, -1200.1, 2), rob: kram([0, -1]) }, { kto: przy(-640.3, -1212.2, 2), rob: kram([1, 0]) },
  { kto: nazwa('Hala Milenium'), rob: hala }, { kto: (b) => b.pole > 3000 && Math.hypot(b.wx + 424.9, b.wz - 83.1) < 15, rob: basen }, { kto: (b) => b.kl === 'sports_hall' && Math.hypot(b.wx + 330, b.wz - 27) < 8, rob: strzelnica }, { kto: nazwa('Hala Łucznicza'), rob: lucznicza },
  { kto: (b) => b.kl === 'school' && Math.hypot(b.wx + 492, b.wz - 181) < 15, rob: kopernik },
  { kto: nazwa('Bazylika Konkat'), rob: katedra }, { kto: nazwa('Ratusz'), rob: ratusz }, { kto: nazwa('Baszta Lontowa'), rob: lontowa }, { kto: nazwa('Baszta Więzienna'), rob: wiezienna }, { kto: nazwa('Kamienica Schlieffenów'), rob: kupiecka }, { kto: nazwa('Wieża ciśnień'), rob: cisnien }, { kto: nazwa('Niepokalanego Poczęcia'), rob: nmp }, { kto: nazwa('Cerkiew'), rob: cerkiew }, { kto: nazwa('Galeria Hosso'), rob: hosso },
  { kto: nazwa('Molo Kołobrzeg'), rob: molo }, { kto: nazwa('Kasa molo'), rob: kasa }, { kto: przy(-1139, -1211.4, 3), rob: latarnia }, ...[[-1061, -1222], [-1038, -1225], [-1006, -1221], [-1081, -1223], [-1098, -1227], [-1023, -1226], [-1112, -1228]].map(([x, z]) => ({ kto: przy(x, z, 2.5), rob: restauracja })), { kto: przy(-979, -1241, 2.5), rob: budka }, { kto: nazwa('Hotel Bałtyk'), rob: baltyk }, { kto: przy(-1286, -1208, 4), rob: masztWejscia }, { kto: nazwa('Muszla koncertowa'), rob: muszla }, { kto: nazwa('Reduta Bagienna'), rob: reduta }, { kto: nazwa('Reduta Solna'), rob: reduta },
  { kto: przy(-670, -74.6, 4), rob: trybunaA }, { kto: przy(-583.8, -31.6, 4), rob: trybunaB }, { kto: (b) => b.kl === 'grandstand', rob: trybunaL }, { kto: przy(-831.4, -856.7, 2), rob: karuzela }, { kto: nazwa('Kościół pw. św. Marcina'), rob: marcin }, { kto: nazwa('Kościół pw. Podwyższenia'), rob: krzyzowe }, { kto: nazwa('Kościół Chrystusowy'), rob: chrystusowy }, { kto: (b) => b.kl === 'train_station' && b.pole > 900, rob: dworzec },
];
export { dodatki } from './drobne.mjs';
