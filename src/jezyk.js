// Język strony: polski albo angielski. Wybór z adresu (?lang=en) albo zapamiętany z poprzedniej wizyty; domyślnie polski.
const KLUCZ = 'room-anim-jezyk'; let w = new URLSearchParams(location.search).get('lang'); try { if (w === 'en' || w === 'pl') localStorage.setItem(KLUCZ, w); else w = localStorage.getItem(KLUCZ); } catch { /* prywatne okno */ }
export const EN = w === 'en';
export const J = (pl, en) => (EN ? en : pl);
export function zmien() { try { localStorage.setItem(KLUCZ, EN ? 'pl' : 'en'); } catch { /* prywatne okno */ } const u = new URL(location.href); u.searchParams.set('lang', EN ? 'pl' : 'en'); location.replace(u); }
// tekst stały strony: element z data-en dostaje angielską treść; przyciski [data-jezyk] zmieniają język
document.documentElement.lang = EN ? 'en' : 'pl';
if (EN) { for (const e of document.querySelectorAll('[data-en]')) e.innerHTML = e.dataset.en; const t = document.querySelector('title'); if (t?.dataset.en) document.title = t.dataset.en; for (const a of ['title', 'aria-label']) for (const e of document.querySelectorAll(`[data-en-${a}]`)) e.setAttribute(a, e.getAttribute(`data-en-${a}`)); }
for (const e of document.querySelectorAll('[data-jezyk]')) { e.textContent = EN ? 'Polski' : 'English'; e.addEventListener('click', (z) => { z.preventDefault(); zmien(); }); }
