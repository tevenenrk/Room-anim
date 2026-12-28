import { J } from '../jezyk.js';
import { MI } from '../makieta/miasta.js';
// Kim są postacie: imię, wiek i głos Gemini dobrane do sylwetki. Wszystkie są zmyślone i dorosłe.
const IM = { m: [['Kuba', 'Bartek', 'Michał', 'Paweł', 'Dawid'], ['Marek', 'Robert', 'Darek', 'Grzegorz', 'Tomek'], ['Józef', 'Stanisław', 'Zbyszek', 'Ryszard', 'Tadeusz']], k: [['Ola', 'Kasia', 'Marta', 'Zuza', 'Natalia'], ['Ewa', 'Anna', 'Beata', 'Joanna', 'Renata'], ['Halina', 'Krystyna', 'Barbara', 'Teresa', 'Danuta']] };
// w Prenzlau przechodnie mają niemieckie imiona
const IMN = { m: [['Lukas', 'Jonas', 'Felix', 'Leon', 'Tim'], ['Thomas', 'Andreas', 'Stefan', 'Frank', 'Jens'], ['Werner', 'Günter', 'Klaus', 'Horst', 'Manfred']], k: [['Lena', 'Anna', 'Laura', 'Marie', 'Lea'], ['Sabine', 'Katrin', 'Heike', 'Anja', 'Silke'], ['Helga', 'Ingrid', 'Renate', 'Ursula', 'Christa']] };
const GL = { m: [['Puck', 'Achird', 'Umbriel'], ['Orus', 'Iapetus', 'Schedar'], ['Algieba', 'Charon', 'Rasalgethi']], k: [['Leda', 'Aoede', 'Zephyr'], ['Kore', 'Sulafat', 'Erinome'], ['Gacrux', 'Vindemiatrix', 'Achernar']] };
const WIEK = { adam: 0, piotr: 0, tomasz: 1, marek: 1, jozef: 1, stanislaw: 2, ola: 0, kasia: 0, marta: 0, ewa: 1, anna: 1, halina: 2 };
export const LATA = [J('dwadzieścia parę', 'your twenties'), J('czterdzieści parę', 'your forties'), J('siedemdziesiąt parę', 'your seventies')];
// p: Postac z tlum.js, z: ziarno 0–1
export function osoba(p, z) { const meski = p.op.plec === 'male', wiek = WIEK[p.n] ?? 1, g = meski ? 'm' : 'k', i = Math.floor(z * 9973); return { imie: (MI.morze ? IM : IMN)[g][wiek][i % 5], glos: GL[g][wiek][i % 3], meski, wiek }; }
// stałe imiona do listy gości
export const GOSCIE = { ola: ['Ola', 'Leda'], kasia: ['Kasia', 'Aoede'], marta: ['Marta', 'Zephyr'], ewa: ['Ewa', 'Kore'], anna: ['Anna', 'Sulafat'], halina: ['Halina', 'Gacrux'], adam: ['Kuba', 'Puck'], piotr: ['Michał', 'Achird'], marek: ['Marek', 'Orus'], tomasz: ['Tomek', 'Iapetus'], jozef: ['Robert', 'Charon'], stanislaw: ['Stanisław', 'Algieba'] };
export const wiekPostaci = (n) => WIEK[n] ?? 1;
