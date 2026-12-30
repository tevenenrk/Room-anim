import { J } from '../jezyk.js';
import { MI } from './miasta.js';
import { UST, zapiszUst } from './ustawienia.js';

// Dwie wersje makiety (Kołobrzeg i Prenzlau). Nowa: ruch z nagrań, upadki na prawach fizyki, dokładne auta, skoki, pływanie i spadochron. Poprzednia: ruch liczony i prostsze auta, jak przed zmianami.
// Wybór jest w Ustawieniach i na stronie gra.html, a ?wersja=stara albo ?wersja=nowa w adresie ustawia go raz. Zmiana wczytuje stronę od nowa, dzięki czemu stara wersja nie niesie nic z nowej.
// Bezpiecznik: w czasie gry w nowej wersji leży znacznik, który znika przy zwykłym wyjściu. Jeśli został, strona padła: za pierwszym razem pytamy, za drugim z rzędu sama włącza się poprzednia.
const KP = 'makieta-proba', KW = 'makieta-wroc', czyt = (m, k) => { try { return JSON.parse(window[m].getItem(k)); } catch { return null; } }, pisz = (m, k, w) => { try { if (w == null) window[m].removeItem(k); else window[m].setItem(k, JSON.stringify(w)); } catch { /* bez pamięci */ } };
export const WER = { ma: !!MI.nowa, nowa: false, pyta: false, padla: false };
if (WER.ma) {
  const a = new URL(location.href), w = a.searchParams.get('wersja'); if (w) { UST.nowa = w !== 'stara'; zapiszUst(); pisz('localStorage', KP, null); a.searchParams.delete('wersja'); history.replaceState(history.state, '', a); }
  const p = czyt('localStorage', KP); if (p?.gra && UST.nowa) { if (p.n >= 1) { UST.nowa = false; zapiszUst(); WER.padla = true; pisz('localStorage', KP, null); } else { WER.pyta = true; pisz('localStorage', KP, { n: p.n + 1 }); } }
}
WER.nowa = !!MI.poligon || WER.ma && UST.nowa;
const pilnuj = WER.ma && WER.nowa; let gra = false; const znak = (w) => { const n = czyt('localStorage', KP)?.n || 0; pisz('localStorage', KP, w ? { n, gra: true } : null); };
// gra ruszyła albo się skończyła
export function wGrze(w) { if (!pilnuj || gra === w) return; gra = w; znak(w && !document.hidden); }
if (pilnuj) { addEventListener('pagehide', () => znak(false)); document.addEventListener('visibilitychange', () => { if (gra) znak(!document.hidden); }); }
// zmiana wersji: strona od nowa, a gracz wraca tam, gdzie stał
export function zmienWersje(nowa, gdzie = null) { UST.nowa = nowa; zapiszUst(); pisz('localStorage', KP, null); gra = false; pisz('sessionStorage', KW, gdzie); location.reload(); }
export function skad() { const w = czyt('sessionStorage', KW); pisz('sessionStorage', KW, null); return w; }
// błąd powtarzany klatka po klatce: ratuj() decyduje, co dalej (main.js)
export function pilnujBledow(ratuj) { if (!pilnuj) return; let n = 0, t0 = 0, juz = false; const licz = () => { const t = performance.now(); if (t - t0 > 6000) { t0 = t; n = 0; } if (++n > 40 && !juz) { juz = true; ratuj(); } }; addEventListener('error', (e) => { if (e.error) licz(); }); }
// pasek na górze strony po awarii
export function pasek(zmien) {
  if (!WER.pyta && !WER.padla) return; const d = document.createElement('div'); d.setAttribute('role', 'status'); d.id = 'werP'; d.style.cssText = 'position:fixed;left:50%;top:max(66px,calc(env(safe-area-inset-top) + 58px));transform:translateX(-50%);z-index:25;box-sizing:border-box;width:min(520px,calc(100vw - 24px));padding:12px 16px;border-radius:14px;background:rgba(16,20,28,.96);border:1px solid #6b5a32;font-size:15px;line-height:1.4';
  d.innerHTML = `<div>${WER.padla ? J('Nowa wersja dwa razy z rzędu się wysypała, więc włączyła się poprzednia. Nową włączysz z powrotem w Ustawieniach.', 'The new version crashed twice in a row, so the previous one is on. You can switch back in Settings.') : J('Ostatnio gra zamknęła się nagle. Jeśli to się powtarza, włącz poprzednią wersję.', 'The game closed suddenly last time. If it keeps happening, switch to the previous version.')}</div><div style="display:flex;gap:8px;margin-top:10px"></div>`;
  const b = (t, f) => { const q = document.createElement('button'); q.textContent = t; q.addEventListener('click', () => { d.remove(); f?.(); }); d.lastChild.append(q); }; if (WER.pyta) b(J('Włącz poprzednią', 'Use the previous one'), zmien); b(WER.pyta ? J('Zostaw nową', 'Keep the new one') : J('Rozumiem', 'OK')); document.body.append(d);
}
