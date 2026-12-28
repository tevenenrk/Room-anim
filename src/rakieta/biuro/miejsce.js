import * as THREE from 'three';
// Gdzie naprawdę stoi biuro: Prenzlau, piętro budynku przy Brüssower Allee, narożnik od strony północno-wschodniej.
// Dwa układy, oba w metrach. „Mapa” to układ makiety Prenzlau (x wschód, z południe, zero w starym mieście, y = wysokość n.p.m. − 3,79 m).
// „Pokój” to model biura obrócony tak, żeby ściana z drzwiami była po stronie +x, tak jak telewizor w Salonie; +z idzie w głąb budynku, od ulicy.
export const LAT = 53.3123, LON = 13.8563, NPM = 3.79, PIETRO = 40.3, GRUNT = -2.95, DACH = 3.72;      // podłoga biura na mapie; grunt i dach względem niej
const l = Math.hypot(23.96, 33.19), m = Math.hypot(24.69, 17.76), NX = 2204.02, NZ = -1861.68; export const EX = [-24.69 / m, 17.76 / m], EZ = [-23.96 / l, -33.19 / l], NAROZNIK = [NX, NZ];
export const naMape = (x, y, z, o = new THREE.Vector3()) => { const a = x + 4.384, b = z + 0.36; return o.set(NX + EX[0] * a + EZ[0] * b, PIETRO + y, NZ + EX[1] * a + EZ[1] * b); };
export const doPokoju = (X, Z) => { const a = X - NX, b = Z - NZ; return [a * EX[0] + b * EX[1] - 4.384, a * EZ[0] + b * EZ[1] - 0.36]; };
export const KAT = Math.atan2(-EX[1], EX[0]);      // obrót wokół osi y: pokój → mapa
export const BUD = { x0: -4.384, x1: 26.03, z0: -0.36, z1: 40.55, pas: 6.69 };      // obrys budynku w układzie pokoju; pas biurowy od ulicy kończy się na z = pas, dalej jest hala
export const AZYMUT = 234.3;      // tam patrzy widz (przez drzwi), równolegle do ulicy
export const OS_RAK = [-2.4, 3.04], SZYB = 6;      // oś rakiety pod pokojem i promień otworu w ziemi
