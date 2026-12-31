import { J } from './jezyk.js';
import * as MAG from './skaner/magazyn.js';
// Układ całej aplikacji: menu główne → makieta albo pokój → konkretne miasto albo pokój → animacja. Z tego korzystają strona menu (src/menu.js), przyciski „Menu” i tabliczki w goglach.
export const TRYBY = {
  dino: { n: J('Dinozaury', 'Dinosaurs'), u: './dinozaury.html', o: J('Ściana z telewizorem pada, a za nią jest dżungla.', 'The TV wall comes down and there is a jungle behind it.'), tylko: ['salon', 'biuro'], gdzie: { biuro: J('Ściana naprzeciwko lodówki pada, a za nią jest dżungla.', 'The wall opposite the fridge comes down and there is a jungle behind it.') } },
  rakieta: { n: J('Rakieta', 'Rocket'), u: './rakieta.html', o: J('Start z Kołobrzegu, orbita, Księżyc i podróż po granicę Wszechświata.', 'Launch from Kołobrzeg, orbit, the Moon and a trip to the edge of the Universe.'), tylko: ['salon', 'biuro'], gdzie: { biuro: J('Start z Prenzlau: rozpada się biuro i cały budynek, potem miasto z góry, orbita, Księżyc i granica Wszechświata.', 'Launch from Prenzlau: the office and the whole building fall apart, then the town from above, orbit, the Moon and the edge of the Universe.') } },
  magia: { n: J('Magiczny pokój', 'Magic room'), u: './magia.html', o: J('Krasnoludki, łoś, czołg, wróżki, powódź i latająca choinka.', 'Gnomes, a moose, a tank, fairies, a flood and a flying tree.') },
  gosc: { n: J('Gość', 'Visitor'), u: './gosc.html', o: J('Ktoś wchodzi drzwiami, siada na kanapie i rozmawia z Tobą.', 'Someone comes in through the door, sits on the sofa and talks with you.'), gdzie: { biuro: J('Ktoś wchodzi drzwiami, siada i rozmawia z Tobą.', 'Someone comes in through the door, sits down and talks with you.') } },
  strach: { n: J('Tryb straszny', 'Scary mode'), u: './strach.html', o: J('Światło nawala, a potem jest tylko gorzej: pająki, pożar, kostucha, olbrzym, biuro nad miastem, młot na wahadle i ktoś w ciemności.', 'The light fails and it only gets worse: spiders, fire, the reaper, a giant, the office above the town, a pendulum hammer and someone in the dark.'), tylko: ['salon', 'biuro'], gdzie: { salon: J('Światło nawala, a potem jest tylko gorzej: pająki, pożar, kostucha, olbrzym, pokój nad Kołobrzegiem, młot na wahadle i ktoś w ciemności.', 'The light fails and it only gets worse: spiders, fire, the reaper, a giant, the room above Kołobrzeg, a pendulum hammer and someone in the dark.') } },
  bohater: { n: J('Superbohater', 'Superhero'), u: './bohater.html', o: J('Coś wyrzuca Cię przez okno, a potem latasz nad Kołobrzegiem jak superbohater. Po wylądowaniu możesz wsiąść do auta i jeździć po ulicach.', 'Something throws you out through the window and then you fly over Kołobrzeg like a superhero. After landing you can get into a car and drive the streets.'), tylko: ['salon', 'biuro'] },
  kolobrzeg: { n: 'Kołobrzeg', u: './kolobrzeg.html', o: J('Morze, molo i starówka. Lot śmigłowcem, spacer i rozmowy z przechodniami.', 'The sea, the pier and the old town. Fly a helicopter, walk around and talk to people.'), mak: 1 },
  makieta: { n: 'Prenzlau', u: './makieta.html', o: J('Miasto z murami i jeziorem. Lot śmigłowcem, spacer i rozmowy z przechodniami.', 'A walled town by a lake. Fly a helicopter, walk the streets and talk to passers-by.'), mak: 1 },
  poligon: { n: J('Poligon', 'Test ground'), u: './poligon.html', o: J('Jedna ulica do prób: ruch postaci, jazda, latanie i porównanie grafiki.', 'One street for tests: character motion, driving, flying and comparing graphics.'), mak: 1 },
};
export const MAKIETY = Object.keys(TRYBY).filter((k) => TRYBY[k].mak), ANIMACJE = Object.keys(TRYBY).filter((k) => !TRYBY[k].mak), MENU = './index.html', SKANER = './skaner.html';
export const animacje = (id) => ANIMACJE.filter((k) => !TRYBY[k].tylko || TRYBY[k].tylko.includes(id)), opisTrybu = (k, id) => TRYBY[k].gdzie?.[id] || TRYBY[k].o, rzedy = (L, n) => Array.from({ length: Math.ceil(L.length / n) }, (_, i) => L.slice(i * n, i * n + n));

// Wszystkie pokoje: wbudowane (Salon i Biuro), zeskanowane (z modelem albo jeszcze bez) i wczytane z pliku.
export const SALON = { id: 'salon', nazwa: J('Salon', 'Living room'), model: true }, BIURO = { id: 'biuro', nazwa: MAG.BIURO.nazwa, model: true }, WBUDOWANE = [SALON, BIURO];
export async function wszystkiePokoje() {
  const [P, M] = await Promise.all([MAG.pokoje().catch(() => []), MAG.modele().catch(() => [])]);
  return [...WBUDOWANE, ...P.map((p) => { const m = M.find((x) => x.id === p.id); return { id: p.id, nazwa: p.nazwa, czas: p.czas, zdjec: p.zdjec, skan: true, model: !!m, zrodlo: m?.zrodlo }; }), ...M.filter((m) => !P.some((p) => p.id === m.id)).map((m) => ({ id: m.id, nazwa: m.nazwa, czas: m.czas, model: true, zrodlo: m.zrodlo }))];
}
// pokój, w którym dzieje się dany tryb: dinozaury i rakieta są ułożone pod Salon i Biuro, tryb straszny i „Superbohater” też
export const pokojTu = (k) => { const a = MAG.aktywny() || 'salon', t = TRYBY[k]?.tylko; return !t || t.includes(a) ? a : t[0]; };
export const wybierzPokoj = (id) => MAG.ustawAktywny(id === 'salon' ? null : id);
const plik = (u) => u.slice(2), tu = Object.keys(TRYBY).find((k) => [plik(TRYBY[k].u), plik(TRYBY[k].u).replace('.html', '')].some((n) => location.pathname.endsWith('/' + n)));
export const adresMenu = () => new URLSearchParams(location.search).has('gra') ? './gra.html' : MENU + (!tu ? '#pokoje' : TRYBY[tu].mak ? '#makiety' : '#pokoj=' + encodeURIComponent(pokojTu(tu)));
for (const b of document.querySelectorAll('[data-tryby]')) b.addEventListener('click', () => { location.href = adresMenu(); });

// ---------- to samo menu na tabliczce w goglach ----------
let POK = [...WBUDOWANE]; export const odswiezPokoje = async () => { POK = await wszystkiePokoje(); }; odswiezPokoje();
const NA = 4;      // tyle pokoi mieści się na jednej stronie tabliczki
// poziom: 'm:glowne' | 'm:makiety' | 'm:pokoje:<strona>' | 'm:pokoj:<id>' → { linia, rzedy: [[{ t, act, tu }]] }
export function menuGogli(poziom, ja) {
  const [, co, ...r] = poziom.split(':'), arg = r.join(':'), wroc = (act) => [{ t: J('◀  Wróć', '◀  Back'), act, kol: '#24506a' }], tr = (k, id = '') => ({ t: TRYBY[k].n, act: `m:tryb:${k}:${id}`, tu: k === ja && (!id || id === pokojTu(k)) });
  if (co === 'makiety') return { linia: J('Która makieta?', 'Which model?'), rzedy: [MAKIETY.map((k) => tr(k)), wroc('m:glowne')] };
  if (co === 'pokoje') { const L = POK.filter((p) => p.model), s = Math.min(+arg || 0, Math.ceil(L.length / NA) - 1), bez = POK.length - L.length; return { linia: bez ? J('Pokoje bez modelu dokończysz na stronie, w menu.', 'Finish rooms without a model on the page, in the menu.') : J('Który pokój?', 'Which room?'), rzedy: [...rzedy(L.slice(s * NA, s * NA + NA).map((p) => ({ t: p.nazwa, act: 'm:pokoj:' + p.id, tu: !TRYBY[ja].mak && p.id === pokojTu(ja) })), 2), [...(L.length > NA ? [{ t: J('Następne', 'More'), act: 'm:pokoje:' + ((s + 1) % Math.ceil(L.length / NA)) }] : []), { t: J('＋  Nowy pokój', '＋  New room'), act: 'm:nowy' }], wroc('m:glowne')] }; }
  if (co === 'pokoj') { const p = POK.find((x) => x.id === arg) || SALON; return { linia: J(`${p.nazwa}: wybierz animację`, `${p.nazwa}: choose an animation`), rzedy: [...rzedy(animacje(p.id).map((k) => tr(k, p.id)), 2), wroc('m:pokoje')] }; }
  return { linia: J('Menu główne', 'Main menu'), rzedy: [[{ t: J('Makieta', 'Town model'), act: 'm:makiety' }, { t: J('Pokój', 'Room'), act: 'm:pokoje' }], [{ t: J('Zamknij', 'Close'), act: 'm:zamknij', kol: '#24506a' }]] };
}
