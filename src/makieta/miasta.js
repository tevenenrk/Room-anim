// Dane miasta, które pokazuje strona: <html data-miasto="kolobrzeg"> albo Prenzlau, gdy nic nie podano. Silnik makiety i lotu jest wspólny.
import { J } from '../jezyk.js';
const PRENZLAU = {
  id: 'makieta', nazwa: 'Prenzlau', podpis: 'Uckermark · 1 : 1000', kat: './assets/makieta/', SX: 1000, SZ: 1580, SRODKI: [[0, 0], [1000, 0], [1000, -1580], [2000, -1420]], okoC: [800, -380],
  wieza: [19, 98, -135], cienY: [10, 45], cienN: 3072, ptaki: [10, -135], kafelG: (x, z) => (x < -260 ? 0 : x < 0 ? 1 : x < 260 ? 2 : 3) + 4 * Math.max(0, Math.min(5, Math.floor((z + 790) / 260))), bliskie: 160,
  cel: [60, 26, 60], celD: 1.9, calosc: { c: [760, 24, -640], k: [0.35, -0.30], d: [5.6, 4.0] }, przesun: [-490, 2260, -2080, 780], przod: [0, 0.79], celSkali: [40, 14, 20, 120],
  nogi: [[-0.47, 0.76], [0.47, 0.76], [0.60, 0.26], [1.00, -0.24], [1.70, -0.83], [2.18, -1.40], [2.25, -2.04], [1.56, -1.97], [1.03, -1.43], [0.59, -0.79], [-0.47, -0.76]], cienStolu: [-1100, -2700, 0.9, -0.7], tabl: [0, 790], ulice: [450, 740],
  lad: { x: [130, 330], z: [330, 520], cel: [190, 430], kurs: 0.55, min: 14.6 },
  // trasa „leć za mnie”: x, z, wysokość nad gruntem albo przeszkodami
  trasa: [[150, 470, 34], [60, 560, 26], [-110, 470, 24], [-190, 330, 34], [-120, 190, 46], [-150, 40, 52], [-90, -70, 58], [-60, -190, 62], [60, -240, 60], [130, -160, 56], [230, -210, 50], [300, -330, 60], [180, -430, 66], [10, -390, 60], [30, -260, 60], [150, -110, 50], [250, 40, 48], [420, -120, 58], [600, -430, 58], [860, -860, 56], [1090, -1230, 58], [1400, -1680, 62], [1800, -1930, 64], [2120, -1820, 62], [2060, -1450, 58], [1800, -1130, 56], [1430, -760, 56], [1060, -470, 56], [800, -150, 54], [560, 90, 50], [390, 220, 46], [300, 300, 40], [220, 400, 34]],
};
const KOLOBRZEG = {
  id: 'kolobrzeg', nazwa: 'Kołobrzeg', detal: 720, ludzie: true, spacer: { x: [225, 345], z: [-95, 25], cel: [285, -30], kurs: 0.8, min: 14.6 }, trasaP: { x: [-720, -560], z: [-1236, -1150], cel: [-655, -1205], kurs: 0.6, min: 14.9 },
  trasy: [{ id: 'ratusz', plik: 'trasa.json', kr2: ['Do ratusza', 'To town hall'], pl: 'z molo do ratusza', en: 'from the pier to the town hall', koniec: ['Koniec trasy: stoisz na placu Ratuszowym, przed fontanną i ratuszem.', 'End of the route: you are on Ratuszowy Square, in front of the fountain and the town hall.'] },
    { id: 'latarnia', plik: 'trasa2.json', kr2: ['Do latarni', 'To lighthouse'], pat: 0.3, pl: 'bulwarem z molo do latarni', en: 'along the boulevard from the pier to the lighthouse', koniec: ['Koniec trasy: stoisz pod latarnią morską, przy wejściu do portu.', 'End of the route: you are below the lighthouse, at the harbour entrance.'] }], podpis: 'Pomorze Zachodnie · 1 : 1000', kat: './assets/kolobrzeg/', gz: true, morze: true, SX: 1100, SZ: 1000, SRODKI: [[0, 0], [0, -1000], [-1100, -1000], [-1100, 0]], okoC: [-550, -500],
  wieza: [171, 90, -62], cienY: [11, 56], cienN: 4096, ptaki: [171, -62], kafelG: (x, z) => Math.max(0, Math.min(3, Math.floor((x + 550) / 280))) + 4 * Math.max(0, Math.min(5, Math.floor((z + 500) / 180))), bliskie: 240,
  cel: [-90, 24, 20], celD: 2.0, calosc: { c: [-550, 20, -420], k: [0.0, 0.32], d: [5.4, 3.3] }, przesun: [-1640, 540, -1490, 490], przod: [-140, 0.50], celSkali: [225, 18, -10, 40],
  nogi: [[-1.62, 0.47], [-0.9, 0.47], [-0.2, 0.47], [0.52, 0.47], [0.52, -0.5], [0.52, -1.47], [-0.2, -1.47], [-0.9, -1.47], [-1.62, -1.47], [-1.62, -0.5]], cienStolu: [-2550, -2500, -0.55, -0.5], tabl: [-550, 500], ulice: [1e9, 1e9],
  lad: { x: [-620, -420], z: [-1240, -1160], cel: [-520, -1195], kurs: 0.35, min: 14.6 },
  trasa: [[-560, -1180, 30], [-640, -1330, 30], [-800, -1370, 30], [-990, -1330, 34], [-1140, -1290, 40], [-1230, -1180, 42], [-1170, -1040, 42], [-1080, -900, 40], [-960, -740, 42], [-850, -590, 42], [-800, -440, 44], [-760, -240, 46], [-650, -60, 48], [-530, 60, 44], [-440, 190, 44], [-560, 300, 46], [-640, 200, 44], [-520, 60, 42], [-330, 160, 44], [-170, 230, 50], [20, 180, 52], [130, 70, 46], [250, 40, 46], [340, -60, 48], [300, -170, 50], [170, -160, 60], [60, -90, 56], [130, 20, 50], [280, 10, 48], [430, -110, 52], [440, -300, 52], [300, -520, 54], [120, -700, 54], [80, -900, 54], [180, -1060, 48], [60, -1180, 40], [-140, -1190, 40], [-330, -1200, 40], [-460, -1240, 34]],
};
// Wstawki innego trybu (rakieta z biura): mgiełka powietrza, teren aż po horyzont, budynki do pominięcia. Puste dla makiety.
export const WST = {};
export const MI = document.documentElement.dataset.miasto === 'kolobrzeg' ? KOLOBRZEG : PRENZLAU;
// pliki binarne Kołobrzegu są spakowane; przeglądarka gogli rozpakowuje je sama
export const bin = async (u) => { if (!MI.gz) return (await fetch(u)).arrayBuffer(); const o = await fetch(u + '.gz'); if (!o.ok) throw new Error(u + ' ' + o.status); return new Response(o.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
