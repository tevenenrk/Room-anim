import { J } from './jezyk.js';
import { TRYBY, SKANER, animacje, opisTrybu, WBUDOWANE, wszystkiePokoje, wybierzPokoj } from './tryby.js';
import { zdjecia } from './skaner/magazyn.js';
// Strona menu. Poziom jest w adresie (pusty: lista pokoi, #pokoj=<id>: animacje), więc działa też przycisk „wstecz” przeglądarki.
const $ = (id) => document.getElementById(id), OB = (n) => `./assets/menu/${n}.webp`, urls = []; let nr = 0, pierwszy = true;
const el = (t, o = {}, ...d) => { const e = Object.assign(document.createElement(t), o); e.append(...d); return e; };
const PLUS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M24 12v24M12 24h24"/></svg>';
const DOM = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 18 24 9l16 9v18l-16 8-16-8zM8 18l16 8 16-8M24 26v18"/></svg>';
function karta(adres, nazwa, opis, obraz, klik, uwaga) {
  const o = el('div', { className: 'ob' }), a = el('a', { className: 'k', href: adres }, o, el('div', { className: 'op' }, el('b', { textContent: nazwa }), el('span', { textContent: opis, className: uwaga ? 'uw' : '' }))); if (obraz) o.style.backgroundImage = `url("${obraz}")`; else o.innerHTML = adres === SKANER ? PLUS : DOM; if (klik) a.addEventListener('click', klik); return el('li', {}, a);
}
function pokaz(tytul, wstecz, L, stopka = [], dwa = false) { $('tytul').textContent = tytul; document.title = tytul; $('wstecz').hidden = !wstecz; if (wstecz) { $('wstecz').href = wstecz[0]; $('wstecz').textContent = '‹ ' + wstecz[1]; } $('lista').className = dwa ? 'dwa' : ''; $('lista').replaceChildren(...L); $('stopka').replaceChildren(...stopka); if (!pierwszy) { scrollTo(0, 0); $('tytul').focus({ preventScroll: true }); } pierwszy = false; }
async function rysuj() {
  const ten = ++nr, h = decodeURIComponent(location.hash.slice(1)); for (const u of urls.splice(0)) URL.revokeObjectURL(u);
  const W = new Set(WBUDOWANE.map((x) => x.id)), P = await wszystkiePokoje(); if (ten !== nr) return; const p = h.startsWith('pokoj=') && P.find((x) => x.id === h.slice(6)), przyg = (id) => `${SKANER}?pokoj=${encodeURIComponent(id)}`;
  if (p && p.model) return pokaz(p.nazwa, ['#', J('Pokoje', 'Rooms')], animacje(p.id).map((k) => karta(TRYBY[k].u, TRYBY[k].n, opisTrybu(k, p.id), OB(p.id === 'biuro' && (k === 'rakieta' || k === 'dino') ? k + '_biuro' : k), () => wybierzPokoj(p.id))), W.has(p.id) ? [] : [el('a', { className: 'p', href: przyg(p.id), textContent: p.skan ? J('Paczka, model i nazwa', 'Package, model and name') : J('Model i nazwa', 'Model and name') }), el('p', { textContent: J('Dinozaury, Rakieta i Tryb straszny działają tylko w Salonie i w Biurze, a', 'Dinosaurs, Rocket and Scary mode work only in the Living room and the Office, and') })]);
  if (p) return location.replace(przyg(p.id));
  const obr = await Promise.all(P.map(async (x) => { if (W.has(x.id)) return OB(x.id); if (!x.skan) return null; try { const Z = await zdjecia(x.id), z = Z[Math.floor(Z.length / 2)]; if (!z?.blob) return null; const u = URL.createObjectURL(z.blob); urls.push(u); return u; } catch { return null; } })); if (ten !== nr) return;
  const data = (t) => new Date(t).toLocaleDateString(J('pl-PL', 'en-GB'), { day: 'numeric', month: 'long' }), opis = (x) => W.has(x.id) ? J('Wbudowany, dokładny model.', 'Built in, a detailed model.') : !x.model ? J('Bez modelu. Dokończ przygotowanie.', 'No model yet. Finish preparing it.') : (x.zrodlo === 'automat' ? J('Prosty model ze zdjęć', 'Simple model from photos') : J('Model wczytany z pliku', 'Model loaded from a file')) + ', ' + data(x.czas);
  pokaz(J('Wybierz pokój', 'Choose a room'), null, [...P.map((x, i) => karta(x.model ? '#pokoj=' + encodeURIComponent(x.id) : przyg(x.id), x.nazwa, opis(x), obr[i], null, !x.model)), karta(SKANER, J('Nowy pokój', 'New room'), J('Zeskanuj pokój w goglach i przygotuj paczkę dla AI.', 'Scan a room in the headset and prepare the package for AI.'), null)]);
}
addEventListener('hashchange', rysuj); addEventListener('pageshow', (e) => { if (e.persisted) rysuj(); }); rysuj().then(() => { window.gotowe = 1; });
