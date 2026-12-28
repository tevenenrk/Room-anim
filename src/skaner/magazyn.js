import { J } from '../jezyk.js';
// Pokoje zapisane w tej przeglądarce (IndexedDB): skan, zdjęcia, kalibracja i gotowy model. Nic nie wychodzi z gogli bez Twojego kliknięcia.
const BAZA = 'room-anim-pokoje'; let ot;
const baza = () => (ot ||= new Promise((ok, zle) => { const r = indexedDB.open(BAZA, 1); r.onupgradeneeded = () => { r.result.createObjectStore('pokoje', { keyPath: 'id' }); const z = r.result.createObjectStore('zdjecia', { keyPath: ['pokoj', 'nr'] }); z.createIndex('pokoj', 'pokoj'); r.result.createObjectStore('modele', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { ot = null; zle(r.error); }; }));
const tr = async (co, tryb, f) => { const b = await baza(); return new Promise((ok, zle) => { const t = b.transaction(co, tryb), r = f(t.objectStore(co)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => zle(t.error); }); };
export const zapiszPokoj = (p) => tr('pokoje', 'readwrite', (s) => s.put(p));
export const wezPokoj = (id) => tr('pokoje', 'readonly', (s) => s.get(id));
export const pokoje = async () => ((await tr('pokoje', 'readonly', (s) => s.getAll())) || []).sort((a, b) => b.czas - a.czas);
export const zapiszZdjecie = (pokoj, nr, z) => tr('zdjecia', 'readwrite', (s) => s.put({ pokoj, nr, ...z }));
export const usunZdjecie = (pokoj, nr) => tr('zdjecia', 'readwrite', (s) => s.delete([pokoj, nr]));
export const zdjecia = async (pokoj) => ((await tr('zdjecia', 'readonly', (s) => s.index('pokoj').getAll(pokoj))) || []).sort((a, b) => a.nr - b.nr);
export async function usunPokoj(id) { for (const z of await zdjecia(id)) await usunZdjecie(id, z.nr); await tr('modele', 'readwrite', (s) => s.delete(id)); await tr('pokoje', 'readwrite', (s) => s.delete(id)); if (aktywny() === id) ustawAktywny(null); }
export const zapiszModel = (m) => tr('modele', 'readwrite', (s) => s.put(m));      // { id, nazwa, zrodlo: 'automat' | 'plik', czas, blob, dane }
export const wezModel = (id) => tr('modele', 'readonly', (s) => s.get(id));
export const usunModel = (id) => tr('modele', 'readwrite', (s) => s.delete(id));
export const modele = async () => ((await tr('modele', 'readonly', (s) => s.getAll())) || []).sort((a, b) => b.czas - a.czas);
// który model pokazują tryby: null = wbudowany salon
const KL = 'room-anim-pokoj'; export const aktywny = () => { try { return localStorage.getItem(KL) || null; } catch { return null; } }; export const ustawAktywny = (id) => { try { if (id) localStorage.setItem(KL, id); else localStorage.removeItem(KL); } catch { /* prywatne okno */ } };
// Biuro jest wbudowane tak jak Salon; dla trybów wygląda jak model wczytany z pliku
export const BIURO = { id: 'biuro', nazwa: J('Biuro', 'Office'), plik: './assets/biuro_na_skan.glb' };
export async function modelTrybu() { const id = aktywny(); if (!id) return null; if (id === BIURO.id) { const r = await fetch(BIURO.plik); return r.ok ? { ...BIURO, blob: await r.blob() } : null; } try { return (await wezModel(id)) || null; } catch { return null; } }
