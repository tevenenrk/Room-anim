// Dane miasta, które pokazuje strona: <html data-miasto="kolobrzeg"> albo Prenzlau, gdy nic nie podano. Silnik makiety i lotu jest wspólny.
import { J } from '../jezyk.js';
import { rozpakuj } from '../gz.js';
const gl = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const PRENZLAU = {
  id: 'makieta', nowa: true, nazwa: 'Prenzlau', podpis: 'Uckermark · 1 : 1000', kat: './assets/makieta/', SX: 1000, SZ: 1580, SRODKI: [[0, 0], [1000, 0], [1000, -1580], [2000, -1420]], okoC: [800, -380],
  wieza: [19, 98, -135], cienY: [10, 45], cienN: 3072, ptaki: [10, -135], kafelG: (x, z) => (x < -260 ? 0 : x < 0 ? 1 : x < 260 ? 2 : 3) + 4 * Math.max(0, Math.min(5, Math.floor((z + 790) / 260))), bliskie: 160,
  cel: [60, 26, 60], celD: 1.9, calosc: { c: [760, 24, -640], k: [0.35, -0.30], d: [5.6, 4.0] }, przesun: [-490, 2260, -2080, 780], przod: [0, 0.79], celSkali: [40, 14, 20, 120],
  nogi: [[-0.47, 0.76], [0.47, 0.76], [0.60, 0.26], [1.00, -0.24], [1.70, -0.83], [2.18, -1.40], [2.25, -2.04], [1.56, -1.97], [1.03, -1.43], [0.59, -0.79], [-0.47, -0.76]], cienStolu: [-1100, -2700, 0.9, -0.7], tabl: [0, 790], ulice: [450, 740],
  gz: true, detal: 720, ludzie: true, zaslona: [-500, -2098], spacer: { x: [50, 130], z: [-140, -60], cel: [88, -100], kurs: 0.9, min: 14.6 }, trasaP: { x: [-90, 60], z: [180, 330], cel: [20, 270], kurs: 0.6, min: 14.4 },
  trasy: [{ id: 'kosciol', plik: 'trasa.json', kr2: ['Do kościoła', 'To the church'], pl: 'znad jeziora do kościoła Mariackiego', en: 'from the lake to St Mary\'s Church', koniec: ['Koniec trasy: stoisz przed wschodnim szczytem kościoła Mariackiego.', 'End of the route: you are in front of the east gable of St Mary\'s Church.'] },
    { id: 'mury', plik: 'trasa2.json', kr2: ['Wzdłuż murów', 'Town walls'], pl: 'wzdłuż murów miejskich od Steintorturm do Stettiner Torturm', en: 'along the town walls from Steintorturm to Stettiner Torturm', koniec: ['Koniec trasy: stoisz przy wieży Stettiner Torturm.', 'End of the route: you are by the Stettiner Torturm tower.'] }],
  // z bliska: gdzie jest woda dla ptaków, brzeg dla mew, plaża i latawce, co pływa po jeziorze i jaki jeździ pociąg
  // motorówki przy pomostach i brzegach jeziora: x, z, kierunek dziobu (przesunięte tak, żeby kadłub mieścił się przy pomoście i dało się odpłynąć)
  lodzie: [[-243.1,169,2.42],[-237.7,174.6,3.99],[-246.7,165.9,2.46],[-251.7,172.4,0.89],[-235,173.3,0.91],[-240.7,181.1,0.91],[182.2,580.6,-1.27],[179.3,573.2,0.3],[175.6,582.6,-1.27],[172.6,575.2,0.3],[159.2,579.3,0.3],[155.5,588.8,-1.27],[152.5,581.4,0.3],[139.2,585.4,0.28],[173.5,633.8,0.34],[175.8,640.4,0.34],[178.6,646.7,0.34],[182,633.7,1.96],[185.2,641.1,3.53],[198.2,635.8,3.53],[175.1,617.9,5.15],[176.2,622,1.98],[187.2,612.9,3.55],[173.3,697.6,3.41],[180,696.3,3.41],[184.6,686.6,3.41],[188.5,694.9,1.84],[191.4,684.7,3.41],[193.5,692.1,3.41],[213.8,686.5,3.41],[225.1,675.4,3.41],[200.8,739.5,4.98],[197.5,725.7,4.98],[186.4,714.4,4.98],[192,705.7,4.98],[190.6,699,4.98],[141.5,465.6,0.13],[140,459.4,0.13],[134.5,466.6,0.13],[127.6,467.5,0.13],[120.7,468.4,0.13],[119.7,461.3,0.13],[105.8,463.2,0.13],[4.2,295.4,-0.86],[-1.1,300,-0.86],[-7,314.5,-0.86],[-361.4,288.2,0.06],[-361.8,281.1,0.06],[-368.4,288.7,0.06],[-378.1,286.2,3.66],[-375.3,276.6,3.66],[-381.4,292,1.57],[-203.6,157.8,-2.95],[-340.9,257.7,2.75],[-139.9,175.8,-2.55],[6.4,290.9,0.78],[-272.1,191.9,2.36],[-50.4,222.4,-2.36],[70.9,358.1,-2.16]],
  zyc: {
    woda: (x, z) => z > 205 && x < 330, plaza: (x, z) => z > 250, port: () => false, mewy: (k, x, z) => (k === 4 || k === 2) && z > 180 && x < 300, wPowietrzu: (x, z) => gl(120, 380, z) * gl(560, 260, x), mokro: 14.35, sucho: 99, namioty: 0.012,
    latawce: [[236, 470], [180, 420], [120, 455]], brzeg: (o, nad) => o.z > -120 && o.x < 700 || nad > 40,
    plywa: [['statek', 340, 0.4, -190, 610, 170, 95, null, 0.05, 0.62], ['motor', 120, 2.1, -150, 560, 120, 70, [.85, .12, .1], 0.05, 0.9], ['kuter', 420, 4.0, -230, 640, 120, 70, [.12, .35, .3], 0.05, 0.62]],
    tory: [[[951, -63], [672, -550], 0], [[672, -550], [648, -896], 0]], stacja: null, wagon: ['b3222b', 'b3222b', 'e9e8e2'], flagi: [[.80, .10, .12], [.80, .10, .12], [.10, .25, .62]],
  },
  lad: { x: [130, 330], z: [330, 520], cel: [190, 430], kurs: 0.55, min: 14.6 },
  // trasa „leć za mnie”: x, z, wysokość nad gruntem albo przeszkodami
  trasa: [[150, 470, 34], [60, 560, 26], [-110, 470, 24], [-190, 330, 34], [-120, 190, 46], [-150, 40, 52], [-90, -70, 58], [-60, -190, 62], [60, -240, 60], [130, -160, 56], [230, -210, 50], [300, -330, 60], [180, -430, 66], [10, -390, 60], [30, -260, 60], [150, -110, 50], [250, 40, 48], [420, -120, 58], [600, -430, 58], [860, -860, 56], [1090, -1230, 58], [1400, -1680, 62], [1800, -1930, 64], [2120, -1820, 62], [2060, -1450, 58], [1800, -1130, 56], [1430, -760, 56], [1060, -470, 56], [800, -150, 54], [560, 90, 50], [390, 220, 46], [300, 300, 40], [220, 400, 34]],
};
const KOLOBRZEG = {
  id: 'kolobrzeg', nowa: true, azury: true, pod: true, nazwa: 'Kołobrzeg', detal: 720, ludzie: true, spacer: { x: [225, 345], z: [-95, 25], cel: [285, -30], kurs: 0.8, min: 14.6 }, trasaP: { x: [-720, -560], z: [-1236, -1150], cel: [-655, -1205], kurs: 0.6, min: 14.9 },
  trasy: [{ id: 'ratusz', plik: 'trasa.json', kr2: ['Do ratusza', 'To town hall'], pl: 'z molo do ratusza', en: 'from the pier to the town hall', koniec: ['Koniec trasy: stoisz na placu Ratuszowym, przed fontanną i ratuszem.', 'End of the route: you are on Ratuszowy Square, in front of the fountain and the town hall.'] },
    { id: 'latarnia', plik: 'trasa2.json', kr2: ['Do latarni', 'To lighthouse'], pat: 0.3, pl: 'bulwarem z molo do latarni', en: 'along the boulevard from the pier to the lighthouse', koniec: ['Koniec trasy: stoisz pod latarnią morską, przy wejściu do portu.', 'End of the route: you are below the lighthouse, at the harbour entrance.'] }], podpis: 'Pomorze Zachodnie · 1 : 1000', kat: './assets/kolobrzeg/', gz: true, morze: true, SX: 1100, SZ: 1000, SRODKI: [[0, 0], [0, -1000], [-1100, -1000], [-1100, 0]], okoC: [-550, -500],
  wieza: [171, 90, -62], cienY: [11, 56], cienN: 4096, ptaki: [171, -62], kafelG: (x, z) => Math.max(0, Math.min(3, Math.floor((x + 550) / 280))) + 4 * Math.max(0, Math.min(5, Math.floor((z + 500) / 180))), bliskie: 240,
  cel: [-90, 24, 20], celD: 2.0, calosc: { c: [-550, 20, -420], k: [0.0, 0.32], d: [5.4, 3.3] }, przesun: [-1640, 540, -1490, 490], przod: [-140, 0.50], celSkali: [225, 18, -10, 40],
  nogi: [[-1.62, 0.47], [-0.9, 0.47], [-0.2, 0.47], [0.52, 0.47], [0.52, -0.5], [0.52, -1.47], [-0.2, -1.47], [-0.9, -1.47], [-1.62, -1.47], [-1.62, -0.5]], cienStolu: [-2550, -2500, -0.55, -0.5], tabl: [-550, 500], ulice: [1e9, 1e9], zaslona: [-1650, -1500],
  // motorówki do pływania: x, z, kierunek dziobu (miejsca przy nabrzeżach i plaży policzone z siatki miasta, sam postój zmyślony)
  radiowozy: [[123.7, -460.6], [123.9, -463.5], [123.9, -469.4], [124.0, -478.2], [124.3, -484.0], [156.6, -488.4], [161.0, -477.6]],      // auta na parkingu komendy
  lodzie: [[-339.9,-236.5,0.2],[-371.3,-37.6,-2.75],[-159.2,-124.8,-2.36],[-206.6,-129.4,0.79],[-295.9,-8.2,-2.75],[-126.1,127.6,-1.77],[-78.3,296.9,1.18],[-289.7,-198.3,0.79],[292.5,339.2,-2.55],[-36,340,-2.16],[110.9,237.6,0.59],[192.7,243.3,-2.36],[29.2,78.8,-2.36],[-187.7,39.6,-2.55],[-1438.4,-1209.5,-0.59],[-1378.1,-1303.6,-1.37],[-1390.8,-1251.8,-1.37],[-1187.1,-708.2,-1.77],[-1308.7,-1083,0.59],[-1195.7,-1223.7,-0.79],[-1253.3,-1086.2,-0.98],[-1292,-644,-1.37],[-1058,-326.6,0.98],[-885.7,-209.7,-0.79],[-785,-275.3,0.98],[-813.5,-125,-1.96],[-744.3,-1291.4,0.39],[-332.1,-1299.3,0.2],[-56,-1288.8,0],[184,-1287,0],[376,-1288.5,0],[-1048,-1316,0]],
  zyc: {
    woda: (x, z) => z > -1215, plaza: (x, z) => z < -1235, port: (x, z) => x < -900 && x > -1420 && z > -1130 && z < -330, bezPrania: [[-175, -470, 85], [-125, -365, 75], [165, -325, 75], [155, -460, 50], [160, 124, 55], [-640, -1140, 95], [-40, -255, 45]],      /* hotel, poczta, szkoła, komenda, muzeum, deptak od mola: żadnych suszarek przed wejściem */
    mewy: (k, x, z) => k === 4 && z < -1240 || k === 2 && (z < -1180 || x < -900 && x > -1250 && z < -500), wPowietrzu: (x, z) => gl(-650, -1050, z) * gl(900, 300, Math.abs(x + 550)), mokro: 14.75, sucho: 17.8, namioty: 0.055,
    latawce: [-1000, -760, -430, -60, 210, 440].map((x) => [x, -1284]), brzeg: (o, nad) => o.z < -650 || nad > 40, latarnia: true,
    plywa: [['statek', 300, -560, -560, -1462, 760, 30, null, 0.12, 1], ['motor', 74, -230, -230, -1440, 190, 34, [.85, .12, .1], 0.10, 1], ['motor', 92, 260, 260, -1452, 210, 28, [.1, .3, .7], 0.10, 1], ['kuter', 260, -1350, -1350, -1455, 230, 26, [.12, .35, .55], 0.14, 1], ['kuter', 330, 60, 60, -1478, 400, 14, [.6, .14, .1], 0.14, 1]],
    tory: [[[-276, -752], [-1173, 500], 1], [[-276, -752], [321, -722], 0], [[550, -670], [285, -729], 1, 375]], stacja: [-60, -748], flagi: [[.86, .08, .13], [.86, .08, .13], [.10, .25, .62]],
  },
  lad: { x: [-620, -420], z: [-1240, -1160], cel: [-520, -1195], kurs: 0.35, min: 14.6 },
  trasa: [[-560, -1180, 30], [-640, -1330, 30], [-800, -1370, 30], [-990, -1330, 34], [-1140, -1290, 40], [-1230, -1180, 42], [-1170, -1040, 42], [-1080, -900, 40], [-960, -740, 42], [-850, -590, 42], [-800, -440, 44], [-760, -240, 46], [-650, -60, 48], [-530, 60, 44], [-440, 190, 44], [-560, 300, 46], [-640, 200, 44], [-520, 60, 42], [-330, 160, 44], [-170, 230, 50], [20, 180, 52], [130, 70, 46], [250, 40, 46], [340, -60, 48], [300, -170, 50], [170, -160, 60], [60, -90, 56], [130, 20, 50], [280, 10, 48], [430, -110, 52], [440, -300, 52], [300, -520, 54], [120, -700, 54], [80, -900, 54], [180, -1060, 48], [60, -1180, 40], [-140, -1190, 40], [-330, -1200, 40], [-460, -1240, 34]],
};
// Wstawki innego trybu (rakieta z biura): mgiełka powietrza, teren aż po horyzont, budynki do pominięcia. Puste dla makiety.
export const WST = {};
// Poligon: mała plansza do prób (narzedzia/poligon). Jeden arkusz 240 × 240 m, ulica z domami, lądowisko, tor do ćwiczenia ruchu i plac dla auta.
const POLIGON = {
  id: 'poligon', poligon: true, pory: [8, 13, 18.67, 22.5], nazwa: 'Poligon', podpis: J('plansza do prób', 'test ground'), kat: './assets/poligon/', gz: true, SX: 240, SZ: 240, SRODKI: [[0, 0]], okoC: [0, 0], detal: 720, ludzie: true, zaslona: [-120, -120], bliskie: 200,
  wieza: [0, 46, 0], cienY: [18, 44], cienN: 4096, ptaki: [0, -30], kafelG: (x, z) => Math.max(0, Math.min(3, Math.floor((x + 120) / 60))) + 4 * Math.max(0, Math.min(3, Math.floor((z + 120) / 60))),
  cel: [0, 24, 10], celD: 0.62, calosc: { c: [0, 20, 10], k: [0, 0.32], d: [0.9, 0.62] }, przesun: [-110, 110, -110, 110], przod: [0, 0.12], celSkali: [0, 20, 0, 20], nogi: [[-0.1, 0.1], [0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]], cienStolu: [-300, -300, 0.12, 0.12], tabl: [0, 120], ulice: [120, 120],
  spacer: { x: [-44, -38], z: [28, 33], cel: [-42, 30], kurs: 2.4, min: 14 }, lad: { x: [-44, -38], z: [28, 33], cel: [-42, 30], kurs: 0.6, min: 14 }, stan: [-3, -22.6, 0.9], trasy: [],
  zyc: { woda: () => false, plaza: () => false, port: () => false, mewy: () => false, wPowietrzu: () => 0, mokro: 0, sucho: 99, namioty: 0, latawce: [], brzeg: () => false, plywa: [], tory: [], stacja: null, flagi: [[.86, .08, .13], [.10, .25, .62], [.95, .75, .1]], wagon: ['b3222b', 'b3222b', 'e9e8e2'] },
  trasa: [[-42, 30, 22], [-95, 0, 30], [-60, -70, 34], [10, -80, 34], [80, -60, 32], [100, 20, 30], [60, 90, 28], [-20, 95, 26], [-90, 80, 26]],
};
export const MI = { kolobrzeg: KOLOBRZEG, poligon: POLIGON }[document.documentElement.dataset.miasto] || PRENZLAU;
// pliki binarne są spakowane; przeglądarka gogli rozpakowuje je sama
export const bin = async (u) => { return MI.gz ? rozpakuj(u + '.gz') : (await fetch(u)).arrayBuffer(); };
