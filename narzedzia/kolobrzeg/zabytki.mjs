// Miejsca, które warto rozpoznać z daleka: każde ma własną bryłę zamiast domu z generatora. ZABYTKI: kto() wybiera budynek z planu, rob() go buduje.
import { hex } from './elementy.mjs';
import { hala, basen, strzelnica, lucznicza, kopernik } from './sport.mjs';
import { katedra, ratusz, lontowa, wiezienna, nmp, cerkiew, hosso } from './starowka.mjs';
import { restauracja, budka } from './bulwar.mjs';
import { molo, latarnia, baltyk, muszla, trybunaA, trybunaB, trybunaL, karuzela, marcin, krzyzowe, chrystusowy, kasa, masztWejscia } from './morskie.mjs'; import { dworzec, peron } from './dworzec.mjs'; import { elektrownia, halaMaszyn, wiezaCisnien } from './elektrownia.mjs'; import { marina, domBosmana, pawilon, bagienna, solna, schronWWale } from './marina.mjs'; import { elewatorN, elewatorS, przybudowka, biuroPortu, halaP } from './port.mjs';
import { ZYGMUNTOWSKA } from './zygmuntowska.mjs'; import { GMACHY } from './gmachy.mjs'; import { GIERCZAK, kupiecka } from './gierczak.mjs'; import { MUZEUM } from './muzeum.mjs'; import { galeriaMolo, kram } from './deptak.mjs';
export const PUNKTY = {};
const przy = (x, z, d = 6) => (b) => Math.hypot(b.wx - x, b.wz - z) < d, nazwa = (n) => (b) => b.n?.startsWith(n);
export const ZABYTKI = [
  { kto: przy(-101.1, -155.3, 3), rob: elektrownia }, { kto: przy(-62.7, -175.6, 3), rob: halaMaszyn }, { kto: nazwa('Wieża ciśnień'), rob: wiezaCisnien },
  { kto: przy(-782.6, -457.5, 3), rob: marina }, { kto: (b) => b.kl === 'roof' && przy(-800.4, -449.2, 3)(b), rob: () => {} }, { kto: przy(-891.1, -371.4, 3), rob: domBosmana }, { kto: przy(-837.1, -328.6, 3), rob: pawilon }, { kto: przy(-923, -382.3, 3), rob: halaP({ o: 3.4, r: 4.6, kol: hex('dfe1df'), kd: hex('eef0ee'), wrota: hex('b9bfc2') }) },
  { kto: nazwa('Reduta Bagienna'), rob: bagienna }, ...[[-915.5, -463.9], [-903.2, -456.2]].map((q) => ({ kto: przy(...q, 1.5), rob: () => {} })), { kto: nazwa('Reduta Solna'), rob: solna }, { kto: przy(-749, -126.7, 2), rob: schronWWale },
  { kto: przy(-1158.9, -708.7, 3), rob: elewatorN }, { kto: przy(-1146.5, -651.3, 3), rob: elewatorS }, { kto: przy(-1134.7, -654.5, 3), rob: przybudowka }, { kto: przy(-1165.5, -743, 3), rob: biuroPortu(3) }, { kto: przy(-1170.1, -766.8, 3), rob: biuroPortu(2) },
  { kto: przy(-1004.6, -662.7, 3), rob: halaP({ o: 6.2, r: 9.6, kol: hex('8b8a80'), kd: hex('dfe2e0'), swiet: true, rama: hex('75746c') }) }, { kto: przy(-1057, -608.2, 3), rob: halaP({ o: 5.2, r: 9.4, kol: hex('aebccb'), kd: hex('f1f2f0'), rama: hex('d9dee2') }) }, { kto: przy(-1032.8, -619.2, 3), rob: halaP({ o: 4.6, r: 7.6, kol: hex('5f86b0'), kd: hex('a9b2b6') }) }, { kto: przy(-1080.3, -590.6, 3), rob: halaP({ o: 5.0, r: 8.6, kol: hex('e4e6e4'), kd: hex('eef0ee'), rama: hex('c9ced0'), wrota: hex('d8dadb') }) },
  ...ZYGMUNTOWSKA,
  ...GMACHY, ...GIERCZAK, ...MUZEUM(przy),
  { kto: nazwa('Galeria MOLO'), rob: galeriaMolo }, { kto: przy(-601, -1200.1, 2), rob: kram([0, -1]) }, { kto: przy(-640.3, -1212.2, 2), rob: kram([1, 0]) },
  { kto: nazwa('Hala Milenium'), rob: hala }, { kto: (b) => b.pole > 3000 && Math.hypot(b.wx + 424.9, b.wz - 83.1) < 15, rob: basen }, { kto: (b) => b.kl === 'sports_hall' && Math.hypot(b.wx + 330, b.wz - 27) < 8, rob: strzelnica }, { kto: nazwa('Hala Łucznicza'), rob: lucznicza },
  { kto: (b) => b.kl === 'school' && Math.hypot(b.wx + 492, b.wz - 181) < 15, rob: kopernik },
  { kto: nazwa('Bazylika Konkat'), rob: katedra }, { kto: nazwa('Ratusz'), rob: ratusz }, { kto: nazwa('Baszta Lontowa'), rob: lontowa }, { kto: nazwa('Baszta Więzienna'), rob: wiezienna }, { kto: nazwa('Kamienica Schlieffenów'), rob: kupiecka }, { kto: nazwa('Niepokalanego Poczęcia'), rob: nmp }, { kto: nazwa('Cerkiew'), rob: cerkiew }, { kto: nazwa('Galeria Hosso'), rob: hosso },
  { kto: nazwa('Molo Kołobrzeg'), rob: molo }, { kto: nazwa('Kasa molo'), rob: kasa }, { kto: przy(-1139, -1211.4, 3), rob: latarnia }, ...[[-1061, -1222], [-1038, -1225], [-1006, -1221], [-1081, -1223], [-1098, -1227], [-1023, -1226], [-1112, -1228]].map(([x, z]) => ({ kto: przy(x, z, 2.5), rob: restauracja })), { kto: przy(-979, -1241, 2.5), rob: budka }, { kto: nazwa('Hotel Bałtyk'), rob: baltyk }, { kto: przy(-1286, -1208, 4), rob: masztWejscia }, { kto: nazwa('Muszla koncertowa'), rob: muszla },
  { kto: przy(-670, -74.6, 4), rob: trybunaA }, { kto: przy(-583.8, -31.6, 4), rob: trybunaB }, { kto: (b) => b.kl === 'grandstand', rob: trybunaL }, { kto: przy(-831.4, -856.7, 2), rob: karuzela }, { kto: nazwa('Kościół pw. św. Marcina'), rob: marcin }, { kto: nazwa('Kościół pw. Podwyższenia'), rob: krzyzowe }, { kto: nazwa('Kościół Chrystusowy'), rob: chrystusowy }, { kto: (b) => b.kl === 'train_station' && b.pole > 900, rob: dworzec }, { kto: (b) => b.kl === 'roof' && przy(-110.8, -737.5, 3)(b), rob: peron }, { kto: (b) => b.kl === 'roof' && przy(-73.3, -753.5, 3)(b), rob: peron },
];
export { dodatki } from './drobne.mjs';
