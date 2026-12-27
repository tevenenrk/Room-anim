import { J } from './jezyk.js';
import { TRYBY, MAKIETY, SKANER, animacje, wszystkiePokoje, wybierzPokoj } from './tryby.js';
import { zdjecia } from './skaner/magazyn.js';
// Strona menu. Poziom jest w adresie (#makiety, #pokoje, #pokoj=<id>), więc działa też przycisk „wstecz” przeglądarki.
const $ = (id) => document.getElementById(id), OB = (n) => `./assets/menu/${n}.webp`, urls = []; let nr = 0, pierwszy = true;
const el = (t, o = {}, ...d) => { const e = Object.assign(document.createElement(t), o); e.append(...d); return e; };
const PLUS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M24 12v24M12 24h24"/></svg>';
const DOM = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 18 24 9l16 9v18l-16 8-16-8zM8 18l16 8 16-8M24 26v18"/></svg>';
function karta(adres, nazwa, opis, obraz, klik, uwaga) {
  const o = el('div', { className: 'ob' }), a = el('a', { className: 'k', href: adres }, o, el('div', { className: 'op' }, el('b', { textContent: nazwa }), el('span', { textContent: opis, className: uwaga ? 'uw' : '' }))); if (obraz) o.style.backgroundImage = `url("${obraz}")`; else o.innerHTML = adres === SKANER ? PLUS : DOM; if (klik) a.addEventListener('click', klik); return el('li', {}, a);
}
function pokaz(tytul, wstecz, L, stopka = [], dwa = false) { $('tytul').textContent = tytul; document.title = tytul; $('wstecz').hidden = !wstecz; if (wstecz) { $('wstecz').href = wstecz[0]; $('wstecz').textContent = '‹ ' + wstecz[1]; } $('lista').className = dwa ? 'dwa' : ''; $('lista').replaceChildren(...L); $('stopka').replaceChildren(...stopka); if (!pierwszy) { scrollTo(0, 0); $('tytul').focus({ preventScroll: true }); } pierwszy = false; }
async function rysuj() {
  const ten = ++nr, h = decodeURIComponent(location.hash.slice(1)), GL = ['#', J('Menu główne', 'Main menu')]; for (const u of urls.splice(0)) URL.revokeObjectURL(u);
  if (h === 'makiety') return pokaz(J('Wybierz makietę', 'Choose a town'), GL, MAKIETY.map((k) => karta(TRYBY[k].u, TRYBY[k].n, TRYBY[k].o, OB(k))), [], true);
  if (h !== 'pokoje' && !h.startsWith('pokoj=')) return pokaz(J('Menu główne', 'Main menu'), null, [karta('#makiety', J('Makieta', 'Town model'), J('Miasto w pomniejszeniu na Twoim stole i lot nad nim śmigłowcem.', 'A miniature town on your table, and a helicopter flight over it.'), OB('kolobrzeg')), karta('#pokoje', J('Pokój', 'Room'), J('Animacje, które dzieją się w Twoim pokoju.', 'Animations that take place in your room.'), OB('salon'))], [], true);
  const P = await wszystkiePokoje(); if (ten !== nr) return; const p = h.startsWith('pokoj=') && P.find((x) => x.id === h.slice(6)), przyg = (id) => `${SKANER}?pokoj=${encodeURIComponent(id)}`;
  if (p && p.model) return pokaz(p.nazwa, ['#pokoje', J('Pokoje', 'Rooms')], animacje(p.id).map((k) => karta(TRYBY[k].u, TRYBY[k].n, TRYBY[k].o, OB(k), () => wybierzPokoj(p.id))), p.id === 'salon' ? [] : [el('a', { className: 'p', href: przyg(p.id), textContent: p.skan ? J('Paczka, model i nazwa', 'Package, model and name') : J('Model i nazwa', 'Model and name') }), el('p', { textContent: J('Dinozaury i rakieta działają tylko w Salonie.', 'Dinosaurs and Rocket work only in the Living room.') })]);
  if (p) return location.replace(przyg(p.id));
  const obr = await Promise.all(P.map(async (x) => { if (x.id === 'salon') return OB('salon'); if (!x.skan) return null; try { const Z = await zdjecia(x.id), z = Z[Math.floor(Z.length / 2)]; if (!z?.blob) return null; const u = URL.createObjectURL(z.blob); urls.push(u); return u; } catch { return null; } })); if (ten !== nr) return;
  const data = (t) => new Date(t).toLocaleDateString(J('pl-PL', 'en-GB'), { day: 'numeric', month: 'long' }), opis = (x) => x.id === 'salon' ? J('Wbudowany, dokładny model.', 'Built in, a detailed model.') : !x.model ? J('Bez modelu. Dokończ przygotowanie.', 'No model yet. Finish preparing it.') : (x.zrodlo === 'automat' ? J('Prosty model ze zdjęć', 'Simple model from photos') : J('Model wczytany z pliku', 'Model loaded from a file')) + ', ' + data(x.czas);
  pokaz(J('Wybierz pokój', 'Choose a room'), GL, [...P.map((x, i) => karta(x.model ? '#pokoj=' + encodeURIComponent(x.id) : przyg(x.id), x.nazwa, opis(x), obr[i], null, !x.model)), karta(SKANER, J('Nowy pokój', 'New room'), J('Zeskanuj pokój w goglach i przygotuj paczkę dla AI.', 'Scan a room in the headset and prepare the package for AI.'), null)]);
}
addEventListener('hashchange', rysuj); addEventListener('pageshow', (e) => { if (e.persisted) rysuj(); }); rysuj().then(() => { window.gotowe = 1; });
