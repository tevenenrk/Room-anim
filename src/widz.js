import { clamp } from './matma.js';

// Gdzie siedzi widz i w którą stronę patrzy. W Biurze zawsze tyłem do lodówki, przodem do ściany naprzeciwko; w innych pokojach przed ścianą z telewizorem.
// uklad: ręczna poprawka zapisuje się w układzie rakiety (pokój obrócony o 90°), więc raz dopasowane Biuro pasuje we wszystkich trybach.
const BIURO = { tvZ: -0.48, miejsce: [1.12, -0.48], cel: [6.08, -0.48] };
export const opcjeBiura = (dx = 0, dz = 0) => ({ kK: 'room-anim-korekta-biuro', kO: 'room-anim-obrot-biuro-w', uklad: { x: dx, y: 0, z: dz, rot: Math.PI / 2 } });
export const tvBiura = (id) => (id === 'biuro' ? { tvZ: BIURO.tvZ } : {});
export function widz(id, P) {
  if (id === 'biuro') return { miejsce: BIURO.miejsce, opcje: { cel: BIURO.cel, ...opcjeBiura() }, patrz: BIURO.cel };
  const m = [P.x0 + (P.x1 - P.x0) * 0.36, clamp(P.tv.z + 0.9, P.z0 + 0.6, P.z1 - 0.6)]; return { miejsce: m, opcje: {}, patrz: null };
}
