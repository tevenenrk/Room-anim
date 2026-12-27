import * as THREE from 'three';
import { J } from './jezyk.js';
import { TRYBY, SKANER, pokojTu, wybierzPokoj, menuGogli } from './tryby.js';
export { rzedy } from './tryby.js';
// Przejścia w goglach: „mój pokój” ↔ „samo VR” bez wychodzenia oraz między trybami strony.
// Sesja AR potrafi jedno i drugie (VR to po prostu pełne tło), sesja VR nie pokaże prawdziwego pokoju. Dlatego gdy się da, zawsze bierzemy AR.
const KLUCZ = 'room-anim-wejdz';
const CECHY = { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'plane-detection', 'mesh-detection'] };
const ma = async (t) => { try { return !!(await navigator.xr?.isSessionSupported(t)); } catch { return false; } };
export const wsparcie = Promise.all([ma('immersive-ar'), ma('immersive-vr')]).then(([ar, vr]) => Object.assign(stan, { ar, vr }));
const stan = { ar: false, vr: false };

// zwraca [sesja, czy da się w niej przełączać]; „gotowa” to sesja przekazana z poprzedniej strony
export async function sesja(mojPokoj, gotowa) {
  let s = gotowa; if (!s) { try { s = await navigator.xr.requestSession(stan.ar ? 'immersive-ar' : 'immersive-vr', CECHY); } catch (e) { if (mojPokoj || !stan.ar || !stan.vr) throw e; s = await navigator.xr.requestSession('immersive-vr', CECHY); } }
  document.getElementById('xr-dalej')?.remove(); return [s, !!s.environmentBlendMode && s.environmentBlendMode !== 'opaque'];
}
// Przeglądarka Questa sama przenosi sesję na następną stronę, dlatego jej tu nie kończymy.
export function przejdz(kto, mojPokoj) { try { sessionStorage.setItem(KLUCZ, JSON.stringify({ mojPokoj, sesja: stan.ar ? 'immersive-ar' : 'immersive-vr', o: Date.now() })); } catch { /* prywatne okno */ } location.href = kto === 'skaner' ? SKANER : TRYBY[kto].u; }
// Naciśnięcie w menu na tabliczce („m:…”): zwraca następny poziom albo 0, gdy menu ma zniknąć.
export function ruchMenu(act, ja, mojPokoj) {
  const [, co, k, ...r] = act.split(':'), id = r.join(':'); if (co === 'zamknij') return 0; if (co === 'nowy') { przejdz('skaner', true); return 0; }
  if (co !== 'tryb') return act; if (k === ja && (!id || id === pokojTu(k))) return 0; if (id) wybierzPokoj(id); przejdz(k, mojPokoj); return 0;
}
// treść tabliczki Panel dla danego poziomu menu
export const kartaMenu = (poziom, ja) => { const m = menuGogli(poziom, ja); return { linie: [[m.linia]], przyciski: m.rzedy.map((w) => w.map((b) => ({ t: b.t, act: b.act, kol: b.kol || (b.tu ? '#8a6414' : 0), duzy: poziom === 'm:glowne' && !b.kol ? 1 : 0 }))) }; };
export async function poWczytaniu(wejdz) {
  await wsparcie; let c = null; try { c = JSON.parse(sessionStorage.getItem(KLUCZ)); sessionStorage.removeItem(KLUCZ); } catch { /* prywatne okno */ } if (c && Date.now() - c.o > 180000) c = null;
  const dana = async () => { const s = await window.xrDana; window.xrDana = null; if (!s || s.po) return false; await wejdz(!!c?.mojPokoj, s); return true; }; addEventListener('xr-dana', dana); if (await dana() || !c) return;
  // gdy sesja nie przeszła sama, wystarczy jedno dotknięcie gdziekolwiek
  const b = document.createElement('button'); b.id = 'xr-dalej'; b.textContent = c.mojPokoj ? J('Naciśnij, żeby wrócić do swojego pokoju', 'Press to go back to your room') : J('Naciśnij, żeby wrócić do VR', 'Press to go back to VR'); b.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;height:100%;max-width:none;border:0;border-radius:0;display:flex;align-items:center;justify-content:center;background:rgba(8,12,18,.9);color:#fff;font:700 34px system-ui,sans-serif;cursor:pointer';
  b.onclick = () => { b.remove(); wejdz(c.mojPokoj); }; document.body.append(b);
}
// Tabliczka, której od dłuższej chwili nie widać (jest za plecami albo daleko), ma wrócić przed oczy: zwraca wtedy true.
const _p = new THREE.Vector3(), _f = new THREE.Vector3();
export function zgubiona(mesh, glowa, kwat, dt, st) { _p.copy(mesh.position).sub(glowa); const d = _p.length(); _f.set(0, 0, -1).applyQuaternion(kwat); st.t = d > 2.2 || _p.dot(_f) < d * 0.45 ? (st.t || 0) + dt : 0; if (st.t < 2.5) return false; st.t = 0; return true; }
// Pełne czarne tło dla „samego VR” w sesji AR: three.js zawsze czyści tam obraz do przezroczystości i przez szpary byłoby widać prawdziwy pokój.
export function tlo(scene) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }', depthTest: false, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -1000; m.visible = false; scene.add(m); return m; }
