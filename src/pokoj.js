import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import RAPIER from '../vendor/rapier/rapier.mjs';
const JEDN = { x: 0, y: 0, z: 0, w: 1 };
import { V, Q, clamp, rnd } from './matma.js';

// Prawdziwy pokój (salon_na_skan.glb), który da się rozwalić. Ściany i sufit są pocięte na komórki Woronoja razem ze wszystkim,
// co na nich wisi, więc przed uderzeniem wyglądają dokładnie tak jak w modelu. Meble to osobne bryły, część też pęka.
// Każdy kawałek ma numer ciała; położenia wszystkich ciał siedzą w jednej małej teksturze, więc cały pokój to kilkanaście poleceń rysowania.

const OTWOR = /door|window|opening/, GRUB = 0.15, MAX = 1536, SZER = 128;      // SZER tekseli = 64 ciała w wierszu
const losuj = (() => { let s = 20241; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const los = (a, b) => a + losuj() * (b - a);      // ten sam podział przy każdym wczytaniu, inaczej nagranie rozpadu nie pasuje do kawałków

// ---------- wspólne światło pokoju ----------
// Tekstury mają wypieczone światło lampy. Dzień to dodatek: słońce z cieniami i poświata nieba wpadająca przez dziury.
export const SW = { uLampa: { value: 1 }, uDzien: { value: 0 }, uDziury: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -50, 0, 0.001)) }, uNiebo: { value: new THREE.Color(0.80, 0.98, 0.86) }, uSlonce: { value: 1 }, uKryj: { value: 1 }, uNar0: { value: new THREE.Vector3(-99, -99, -99) }, uNar1: { value: new THREE.Vector3(99, 99, 99) } };      // uNar0, uNar1: narożniki pokoju, do przyciemnienia kątów
const poza = { value: null };
const WIERZ = `attribute float cialo; uniform highp sampler2D uPoza; varying vec3 vSwiat; vec4 pozaP, pozaQ; vec3 obrocQ(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void wczytajPoze(){ int i = int(cialo + 0.5) * 2; ivec2 t = ivec2(i % ${SZER}, i / ${SZER}); pozaP = texelFetch(uPoza, t, 0); pozaQ = texelFetch(uPoza, t + ivec2(1, 0), 0); }\n`;
// dodatkowe światło (tryb rakiety): łuna silników, blask Ziemi, poświata telewizora, odbicie nieba i Słońca w gładkich powierzchniach
const DOD_DEKL = 'uniform vec3 uBok[2], uBokK[2], uTv, uTvP, uOdbG, uOdbD, uSlKier, uSlKol; uniform float uPolysk;\n', DOD = `
      { float gl = uPolysk; if (gl < 0.0) gl = -gl * smoothstep(0.8, 0.95, nS.y) * step(vSwiat.y, 0.2);
      if (gl > 0.0 && uDzien > 0.0) { vec3 Vv = normalize(cameraPosition - vSwiat), R = reflect(-Vv, nS); float nv = max(dot(nS, Vv), 0.0), fr = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
      float ot = smoothstep(-0.25, 0.45, R.x + max(R.y, 0.0) * 0.6) * min(o * 1.6, 1.0), sw = clamp(dot(reflectedLight.directDiffuse, vec3(1.2)) / (dot(alb, vec3(1.0)) + 0.02), 0.0, 1.0);
      dod += gl * (fr * ot * mix(uOdbD, uOdbG, smoothstep(-0.12, 0.3, R.y)) + sw * uSlKol * (0.5 * pow(max(dot(R, uSlKier), 0.0), 140.0) + 0.10 * pow(max(dot(R, uSlKier), 0.0), 18.0))); }
      for (int i = 0; i < 2; i++) if (uBokK[i].g > 0.0) { float w = dot(nS, uBok[i]) * 0.5 + 0.5; dod += alb * uBokK[i] * w * w; }
      if (uTv.g > 0.0) { vec3 dT = uTvP - vSwiat; tv = alb * uTv * max(dot(nS, normalize(dT)), 0.0) * smoothstep(0.05, 0.4, dT.x) / (1.0 + 0.9 * dot(dT, dT)); } }`;
// cień Słońca liczymy tylko tam, gdzie Słońce może padać; wynik jest ten sam, a w pokoju większość powierzchni to pomija
const SLONCE_TANIO = THREE.ShaderChunk.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && uDzien > 0.0 && dot( geometryNormal, directLight.direction ) > 0.0 )');
// R: dodatki innego trybu do tego samego shadera (woda, otwory w ścianach, cień lampy)
function zCialem(m, swiatlo, polysk, R) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uPoza = poza; s.vertexShader = WIERZ + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = obrocQ(pozaQ, position) * (pozaP.w > 1.5 ? (fract(cialo + 0.1) > 0.2 ? 0.0 : 1.0) : pozaP.w) + pozaP.xyz; vSwiat = transformed;').replace('void main() {', 'void main() { wczytajPoze();');
    if (!swiatlo) return; Object.assign(s.uniforms, SW); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = obrocQ(pozaQ, normal);');
    const ma = polysk !== undefined; if (ma) s.uniforms.uPolysk = { value: polysk }; s.fragmentShader = (ma ? DOD_DEKL : '') + 'varying vec3 vSwiat; uniform float uLampa, uDzien, uSlonce, uKryj; uniform vec3 uNar0, uNar1; uniform vec4 uDziury[4]; uniform vec3 uNiebo;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', SLONCE_TANIO).replace('#include <opaque_fragment>', `{ vec3 nS = inverseTransformDirection(normal, viewMatrix);
      // kąty pokoju są ciemniejsze, tak jak przy prawdziwym świetle odbitym: liczy się odległość od drugiej najbliższej płaszczyzny (pierwszą jest ta, na której leży punkt)
      { vec3 dn = min(vSwiat - uNar0, uNar1 - vSwiat); float d1 = min(dn.x, min(dn.y, dn.z)), d2 = min(max(dn.x, dn.y), min(max(dn.x, dn.z), max(dn.y, dn.z))); if (d1 > -0.05) diffuseColor.rgb *= 0.80 + 0.20 * smoothstep(0.0, 0.55, d2 + max(d1 - 0.04, 0.0) * 1.5) * mix(0.9, 1.0, smoothstep(0.0, 0.3, d1 + (dn.y - d1) * 0.5)); }
      vec3 alb = diffuseColor.rgb; float o = 0.0;
      if (uDzien > 0.0) for (int i = 0; i < 4; i++) { if (uDziury[i].w < 0.01) continue; vec3 d = uDziury[i].xyz - vSwiat; float A = uDziury[i].w, r = dot(d, d); o += A * (dot(nS, d) / sqrt(r + 1e-4) * 0.45 + 0.55) / (3.1416 * r + A); }
      vec3 dod = alb * uNiebo * min(o, 1.1) * 0.98 + reflectedLight.directDiffuse * uSlonce, tv = vec3(0.0); ${ma ? DOD : ''} outgoingLight = alb * uLampa + tv + uDzien * dod; outgoingLight = mix(outgoingLight, 1.0 - exp(-outgoingLight * 1.22), uDzien); }
      ${R ? R.swiatlo : ''}
      #include <opaque_fragment>`).replace('#include <dithering_fragment>', R ? R.koniec : 'gl_FragColor *= uKryj;');      // uKryj < 1: przez model widać obraz z kamer
    if (R) { Object.assign(s.uniforms, R.uni); s.vertexShader = s.vertexShader.replace('void main() {', R.wDekl + 'void main() {' + R.wKod); s.fragmentShader = s.fragmentShader.replace('void main() {', R.dekl + 'void main() {' + R.poczatek + R.przed); R.dopisz?.(s); }
  };
  m.customProgramCacheKey = () => 'pokoj' + !!swiatlo + (polysk !== undefined) + !!R; return m;
}

// ---------- cięcie wielokątów ----------
// wierzchołek: [x,y,z, nx,ny,nz, u,v]; płaszczyzna: [nx,ny,nz,d], zostaje n·p ≤ d
function tnij(P, pl) {
  const w = [], n = P.length; let a = P[n - 1], da = a[0] * pl[0] + a[1] * pl[1] + a[2] * pl[2] - pl[3];
  for (let i = 0; i < n; i++) { const b = P[i], db = b[0] * pl[0] + b[1] * pl[1] + b[2] * pl[2] - pl[3]; if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); w.push(a.map((x, k) => x + (b[k] - x) * t)); } if (db <= 0) w.push(b); a = b; da = db; } return w;
}
// komórki Woronoja w prostokącie [u0,u1]×[v0,v1]
function komorki(S, u0, u1, v0, v1) {
  return S.map((s, i) => { let P = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; const bl = S.map((q, j) => [Math.hypot(q[0] - s[0], q[1] - s[1]), j]).sort((a, b) => a[0] - b[0]).slice(1, 24);
    for (const [, j] of bl) { const q = S[j], nx = q[0] - s[0], ny = q[1] - s[1], d = (q[0] * q[0] + q[1] * q[1] - s[0] * s[0] - s[1] * s[1]) / 2; P = tnij2(P, nx, ny, d); if (P.length < 3) break; } return P; }).filter((P) => P.length >= 3);
}
function tnij2(P, nx, ny, d) { const w = [], n = P.length; if (!n) return P; let a = P[n - 1], da = a[0] * nx + a[1] * ny - d; for (const b of P) { const db = b[0] * nx + b[1] * ny - d; if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); w.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } if (db <= 0) w.push(b); a = b; da = db; } return w; }
const pole = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const srodek = (P) => { let x = 0, y = 0, A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; } return [x / (3 * A), y / (3 * A)]; };

class Skladacz { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  wielokat(P, id, s) { for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { this.p.push(q[0] - s.x, q[1] - s.y, q[2] - s.z); this.n.push(q[3], q[4], q[5]); this.u.push(q[6], q[7]); this.c.push(id); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('cialo', new THREE.Float32BufferAttribute(this.c, 1)); return g; } }

// cegła i beton w przełomie ściany
function murTex(beton) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = (a, b) => a + losuj() * (b - a); let h = 0; g.fillStyle = beton ? '#8d8a83' : '#8b857a'; g.fillRect(0, 0, 256, 256);
  if (!beton) for (let w = 0; w < 4; w++) for (let k = -1; k < 3; k++) { const x = k * 128 + (w % 2) * 64 + 3, y = w * 64 + 3; g.fillStyle = `rgb(${(112 + 34 * (h = losuj())) | 0},${(58 + 20 * h) | 0},${(43 + 14 * h) | 0})`; g.fillRect(x, y, 121, 57); g.fillStyle = 'rgba(60,24,14,0.25)'; g.fillRect(x, y + 48, 121, 9); }
  for (let i = 0; i < 2600; i++) { const s = r(1, beton ? 5 : 3); g.fillStyle = losuj() < 0.5 ? `rgba(30,22,18,${r(0.05, 0.3)})` : `rgba(240,228,210,${r(0.04, 0.22)})`; g.fillRect(r(0, 256), r(0, 256), s, s); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const PEKA = { Telewizor: 0.3, Kallax: 0.42, Stolik_kawowy: 0.36, Stol: 0.42, Kanapa: 0.72, Regal_narozny: 0.5, Witryna: 0.46, Biurko_dzieciece: 0.45, Polka_kostka: 0.4 };
const GEST = { Kanapa: 90, Choinka: 60, Pufa: 60, Wozek: 90, Dywan: 40 };

export class Pokoj {
  constructor(scene, { pekaPodloga = 0, peka = {}, polysk = null, gruz = null, dodatki = null, przygotuj = null, tvZ, grunt = null, podlogaK = null } = {}) { Object.assign(this, { przygotuj, tvZ, grunt, podlogaK });      // przygotuj(scena): zmiany w modelu przed cięciem; grunt, podlogaK: bryły podłoża i podłogi dla fizyki
    this.polysk = polysk; this.dodatki = dodatki; this.gruz = gruz;      // gruz: { mur, meble, dwor } – ile kawałków może zostać na ziemi
          // polysk: { materiał: 0–1 }, liczba ujemna = tylko podłoga
     this.pekaPodloga = pekaPodloga; this.peka = { ...PEKA, ...peka };      // x, od którego podłoga też jest pocięta na kawałki (0 = cała)
    this.g = new THREE.Group(); this.g.name = 'pokoj'; scene.add(this.g); this.ciala = []; this.pylKolejka = []; this.trzymane = []; this.rozbiteM2 = 0; this.czas = 0; this.reszta = 0; this.opoznione = []; }

  async wczytaj(url) {
    const { pekaPodloga } = this; await RAPIER.init(); const gltf = await new GLTFLoader().loadAsync(url), sc = gltf.scene; this.przygotuj?.(sc); sc.updateMatrixWorld(true); this.dane = sc.userData.pokoj; const [[x0, z1], [, z0], [x1]] = this.dane.obrys, H = this.dane.wysokosc; Object.assign(this, { x0, x1, z0, z1, H }); SW.uNar0.value.set(x0, 0, z0); SW.uNar1.value.set(x1, H, z1);
    this.sklad = new Map(); this.matMap = new Map(); this.cegla = murTex(false); this.beton = murTex(true); const cg = { name: 'cegla', map: this.cegla, side: THREE.FrontSide }, bt = { name: 'beton', map: this.beton, side: THREE.FrontSide };
    this.nowe('podloga', V(), 'stale');
    const grupa = (n) => sc.getObjectByName(n), troj = (o) => { const wy = []; o?.traverse((m) => { if (!m.isMesh) return; if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, u = m.geometry.attributes.uv, ix = m.geometry.index, a = V(), b = V(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), T = []; const ile = ix ? ix.count : p.count; for (let i = 0; i < ile; i += 3) T.push([0, 1, 2].map((k) => { const j = ix ? ix.getX(i + k) : i + k; a.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(n, j).applyMatrix3(nm); return [a.x, a.y, a.z, b.x, b.y, b.z, u ? u.getX(j) : 0, u ? u.getY(j) : 0]; })); wy.push([m.material, T]); }); return wy; };
    for (const [m, T] of troj(grupa('Podloga'))) for (const t of T) { const w = pekaPodloga ? tnij(t, [1, 0, 0, pekaPodloga]) : t; if (w.length > 2) this.skl(m).wielokat(w, 0, V()); }
    // ---------- ściany i sufit ----------
    const gesto = (u, v, a) => a.some(([p, q, r, s]) => u > p && u < r && v > q && v < s), siew = (u0, u1, v0, v1, d0, d1, okno) => { const S = []; let prob = 0; while (prob++ < 9000) { const u = u0 + losuj() * (u1 - u0), v = v0 + losuj() * (v1 - v0), d = gesto(u, v, okno) ? d1 : d0; if (S.every((q) => Math.hypot(q[0] - u, q[1] - v) > d)) S.push([u, v]); } return S; };
    const ekr = this.dane.elementy.filter((e) => e.typ === 'screen').sort((a, b) => b.x - a.x)[0], reg = this.dane.elementy.filter((e) => e.typ === 'storage' && e.x > x1 - 0.6)[0], tv = { z: this.tvZ ?? clamp((ekr || reg || { z: (z0 + z1) / 2 }).z, z0 + 1.2, z1 - 1.2) }; this.tv = V(x1, 1.2, tv.z);      // bez telewizora: ściana nad regałem albo jej środek
    const SC = [ { n: 'Sciana_E', os: 0, w: x1, zn: 1, r: [z0 - 0.03, z1 + 0.03, 0, H + 0.02], okno: [[tv.z - 1.15, 0.2, tv.z + 1.15, H]] }, { n: 'Sciana_W', os: 0, w: x0, zn: -1, r: [z0 - 0.03, z1 + 0.03, 0, H + 0.02], okno: [] }, { n: 'Sciana_N', os: 2, w: z0, zn: -1, r: [x0 - 0.03, x1 + 0.03, 0, H + 0.02], okno: [] }, { n: 'Sciana_S', os: 2, w: z1, zn: 1, r: [x0 - 0.03, x1 + 0.03, 0, H + 0.02], okno: [] }, { n: 'Sufit', os: 1, w: H, zn: 1, r: [x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03], okno: [[x1 - 1.35, tv.z - 1.15, x1, tv.z + 1.15]] } ];
    if (pekaPodloga) SC.push({ n: 'Podloga', os: 1, w: 0, zn: -1, r: [pekaPodloga, x1 + 0.03, z0 - 0.03, z1 + 0.03], okno: [], dolna: 1 });
    for (const s of SC) {
      const siatki = troj(grupa(s.n)), d3 = (u, v, g) => (s.os === 0 ? V(s.w + s.zn * g, v, u) : s.os === 2 ? V(u, v, s.w + s.zn * g) : V(u, s.w + s.zn * g, v)), plask = (nu, nv, d) => (s.os === 0 ? [0, nv, nu, d] : s.os === 2 ? [nu, nv, 0, d] : [nu, 0, nv, d]), uv = (t) => (s.os === 0 ? [t[2], t[1]] : s.os === 2 ? [t[0], t[1]] : [t[0], t[2]]);
      let K = komorki(siew(...s.r, s.os === 1 ? 0.40 : 0.37, 0.225, s.okno), ...s.r);
      // otwory drzwi i okien: komórki przecięte wzdłuż ich krawędzi, w środku bez muru
      const otw = this.dane.elementy.filter((e) => e.szer && OTWOR.test(e.typ) && s.os !== 1 && Math.abs((s.os === 0 ? e.x : e.z) - s.w) < 0.05).map((e) => { const u = s.os === 0 ? e.z : e.x; return [u - e.szer / 2, u + e.szer / 2, Math.max(0, e.y - e.wys / 2), e.y + e.wys / 2]; });
      const pelne = siatki.some(([m]) => m.name === 'sciany_podloga_sufit'), lite = siatki.filter(([m]) => !pelne || m.name === 'sciany_podloga_sufit').flatMap(([, T]) => T).filter((t) => t.every((q) => Math.abs(q[s.os] - s.w) < 0.03)).map((t) => t.map(uv)), wTr = (t, x, y) => { let z = 0; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], c = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])); if (!c) continue; if (!z) z = c; else if (z !== c) return false; } return true; };
      for (const [a, b, c, d] of otw) K = K.flatMap((P) => { let r = P; const w = []; for (const [nx, ny, q] of [[1, 0, a], [-1, 0, -b], [0, 1, c], [0, -1, -d]]) { const zew = tnij2(r, nx, ny, q); if (zew.length > 2 && Math.abs(pole(zew)) > 5e-5) w.push(zew); r = tnij2(r, -nx, -ny, -q); if (r.length < 3) break; } if (r.length > 2 && Math.abs(pole(r)) > 5e-5) w.push(r); return w; });
      for (const P of K) {
        if (pole(P) < 0) P.reverse(); const c = srodek(P), gr = s.os === 1 ? 0.17 : GRUB, S = d3(c[0], c[1], gr / 2), mur = s.os === 1 || lite.some((t) => wTr(t, c[0], c[1])), k = this.nowe(s.n, S, s.dolna ? 'podloga' : s.os === 1 ? 'sufit' : 'sciana', { pole: pole(P), mur, dol: Math.min(...P.map((q) => q[1])) < 0.06 && s.os !== 1, P2: P, normal: d3(0, 0, 1).sub(d3(0, 0, 0)) });
        const pl = P.map((a, i) => { const b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0]; return [plask(nx, ny, nx * a[0] + ny * a[1] + 0.0012 * Math.hypot(nx, ny))]; })      // 1 mm zakładki, żeby między kawałkami nie było widać rys
        , bb = [Math.min(...P.map((q) => q[0])), Math.max(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[1]))];
        for (const [m, T] of siatki) for (const t of T) { const q = t.map(uv); if (Math.max(q[0][0], q[1][0], q[2][0]) < bb[0] || Math.min(q[0][0], q[1][0], q[2][0]) > bb[1] || Math.max(q[0][1], q[1][1], q[2][1]) < bb[2] || Math.min(q[0][1], q[1][1], q[2][1]) > bb[3]) continue; let w = t; for (const [p] of pl) { w = tnij(w, p); if (w.length < 3) break; } if (w.length > 2) { this.skl(m).wielokat(w, k.id, S); if (!mur) for (const v of w) { const g = (v[s.os] - s.w) * s.zn; k.g0 = Math.min(k.g0 ?? g, g); k.g1 = Math.max(k.g1 ?? g, g); } } }
        const pkt = []; if (mur) {
          const M = this.skl(s.os === 1 ? bt : cg), od = s.zn > 0 === (s.os !== 2 ? s.os === 1 : true), N = d3(0, 0, 1).sub(d3(0, 0, 0)); void od;
          const w = (u, v, g, n, a, b) => { const q = d3(u, v, g); return [q.x, q.y, q.z, n.x, n.y, n.z, a, b]; }, scian = (L, n, kryj = true) => { const e1 = V(L[1][0] - L[0][0], L[1][1] - L[0][1], L[1][2] - L[0][2]), e2 = V(L[2][0] - L[0][0], L[2][1] - L[0][1], L[2][2] - L[0][2]); if (e1.cross(e2).dot(n) < 0) L.reverse(); M.wielokat(L, k.id + (kryj ? 0.25 : 0), S); };
          scian(P.map((q) => w(q[0], q[1], gr, N, q[0] * 2, q[1] / 0.3)), N, false); const tl = N.clone().negate(); scian(P.map((q) => w(q[0], q[1], 0.006, tl, q[0] * 2, q[1] / 0.3)), tl);
          P.forEach((a, i) => { const b = P[(i + 1) % P.length], q0 = d3(a[0], a[1], 0), q1 = d3(b[0], b[1], 0), n = q1.clone().sub(q0).cross(N).normalize(); if (n.dot(q0.clone().sub(d3(c[0], c[1], 0))) < 0) n.negate(); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), po = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]); const t = (q, g, x) => (po ? [x * 2, g / 0.3 + 0.03] : [g * 2, q[1] / 0.3]); scian([w(a[0], a[1], 0.004, n, ...t(a, 0, 0)), w(b[0], b[1], 0.004, n, ...t(b, 0, l)), w(b[0], b[1], gr, n, ...t(b, gr, l)), w(a[0], a[1], gr, n, ...t(a, gr, 0))], n); });
        }
        const g0 = mur ? 0 : k.g0 ?? 0, g1 = mur ? gr : Math.max((k.g1 ?? 0.05), (k.g0 ?? 0) + 0.03); for (const q of P) for (const g of [g0, g1]) { const v = d3(c[0] + (q[0] - c[0]) * 0.96, c[1] + (q[1] - c[1]) * 0.96, g).sub(S); pkt.push(v.x, v.y, v.z); } k.pkt = new Float32Array(pkt); k.gest = mur ? 1500 : 350;
      }
    }
    // ---------- meble i lampa ----------
    for (const o of [...(grupa('Meble')?.children || []), grupa('Lampa')].filter(Boolean)) {
      const T = troj(o); if (!T.some(([, t]) => t.length)) continue; const pudlo = new THREE.Box3(); for (const [, t] of T) for (const q of t) for (const v of q) pudlo.expandByPoint(V(v[0], v[1], v[2])); const d = this.peka[o.name], roz = pudlo.getSize(V());
      if (!d) { const S = pudlo.getCenter(V()), k = this.nowe(o.name, S, 'mebel', { gest: GEST[o.name] || 220 }); for (const [m, t] of T) for (const q of t) this.skl(m).wielokat(q, k.id, S); k.klocki = this.klocki(T, S, pudlo); if (o.name === 'Choinka') { const h = pudlo.getSize(V()); k.klocki = [0.07, 0.24, 0.42, 0.60, 0.78, 0.93].map((u) => [0, (u - 0.5) * h.y, 0, Math.max(0.05, h.x * 0.46 * (1 - u)), h.y * 0.085, Math.max(0.05, h.z * 0.46 * (1 - u))]); } continue; }
      // pękający mebel: przestrzenne komórki Woronoja
      const P = []; for (let i = 0; i < 4000 && P.length < 16; i++) { const p = V(los(pudlo.min.x, pudlo.max.x), los(pudlo.min.y, pudlo.max.y), los(pudlo.min.z, pudlo.max.z)); if (P.every((q) => q.distanceTo(p) > d)) P.push(p); } void roz;
      P.forEach((s, i) => { const pl = P.map((q, j) => { if (i === j) return null; const n = q.clone().sub(s); return [n.x, n.y, n.z, (q.lengthSq() - s.lengthSq()) / 2]; }).filter(Boolean), czesci = [], b = new THREE.Box3(); for (const [m, t] of T) for (const q of t) { let w = q; for (const p of pl) { w = tnij(w, p); if (w.length < 3) break; } if (w.length > 2) { czesci.push([m, w]); for (const v of w) b.expandByPoint(V(v[0], v[1], v[2])); } } if (!czesci.length) return; const S = b.getCenter(V()), k = this.nowe(o.name, S, 'kawalek', { gest: o.name === 'Kanapa' ? 110 : 260 }); for (const [m, w] of czesci) this.skl(m).wielokat(w, k.id, S); const h = b.getSize(V()).multiplyScalar(0.47); k.klocki = [[0, 0, 0, Math.max(0.012, h.x), Math.max(0.012, h.y), Math.max(0.012, h.z)]]; });
    }
    this.kr = 1 / 60; this.sr = 0; this.zbudujSiatki(); this.zbudujFizyke(); this.sasiedzi(); this.zapiszPozy(true); this.swiat.step(); return this;
  }
  skl(m) { const k = m.name; if (!this.sklad.has(k)) { this.sklad.set(k, new Skladacz()); this.matMap.set(k, m); } return this.sklad.get(k); }
  nowe(nazwa, p, rodzaj, o = {}) { const k = { id: this.ciala.length, nazwa, rodzaj, p: p.clone(), q: Q(), p0: p.clone(), wolne: false, ukryte: false, r: 0, ...o }; if (k.id >= MAX) throw new Error('za dużo kawałków'); this.ciala.push(k); return k; }
  // mebel w całości: siatka słupków 22 cm przybliża jego kształt dla fizyki
  klocki(T, S, b) {
    const n = 0.22, nx = Math.max(1, Math.ceil((b.max.x - b.min.x) / n)), nz = Math.max(1, Math.ceil((b.max.z - b.min.z) / n)), h = new Map(); const sx = (b.max.x - b.min.x) / nx, sz = (b.max.z - b.min.z) / nz;
    for (const [, t] of T) for (const q of t) { const e = Math.max(1, Math.ceil(Math.max(Math.hypot(q[0][0] - q[1][0], q[0][2] - q[1][2]), Math.hypot(q[0][0] - q[2][0], q[0][2] - q[2][2])) / 0.15)); for (let i = 0; i <= e; i++) for (let j = 0; j <= e - i; j++) { const u = i / e, v = j / e, w = 1 - u - v, p = [0, 1, 2].map((k) => q[0][k] * w + q[1][k] * u + q[2][k] * v), a = clamp(Math.floor((p[0] - b.min.x) / sx), 0, nx - 1), c = clamp(Math.floor((p[2] - b.min.z) / sz), 0, nz - 1), kl = a * 100 + c, s = h.get(kl); if (s) { s[0] = Math.min(s[0], p[1]); s[1] = Math.max(s[1], p[1]); } else h.set(kl, [p[1], p[1]]); } }
    const wy = [...h].map(([k, [y0, y1]]) => [b.min.x + (Math.floor(k / 100) + 0.5) * sx - S.x, (y0 + y1) / 2 - S.y, b.min.z + ((k % 100) + 0.5) * sz - S.z, sx * 0.48, Math.max(0.01, (y1 - y0) / 2), sz * 0.48]); return wy.length > 40 ? [[0, 0, 0, (b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2]] : wy;
  }
  zbudujSiatki() {
    this.poz = new Float32Array(SZER * Math.ceil((MAX * 2) / SZER) * 4); this.tex = new THREE.DataTexture(this.poz, SZER, Math.ceil((MAX * 2) / SZER), THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; poza.value = this.tex; this.siatki = [];
    for (const [n, s] of this.sklad) {
      const z = this.matMap.get(n), prz = !!z.transparent, m = zCialem(new THREE.MeshLambertMaterial({ map: z.map, side: z.side ?? THREE.FrontSide, transparent: prz, opacity: z.opacity ?? 1, alphaTest: z.alphaTest || 0, depthWrite: !prz, toneMapped: false, fog: false, color: z.color || 0xffffff }), true, this.polysk ? this.polysk[n] ?? 0 : undefined, this.dodatki); if (z.map) z.map.anisotropy = 8; m.shadowSide = THREE.DoubleSide;
      const o = new THREE.Mesh(s.geo(), m); o.name = n; o.frustumCulled = false; o.receiveShadow = !prz; o.castShadow = !prz && n !== 'wycinanki'; o.renderOrder = prz ? 5 : -2; if (o.castShadow) o.customDepthMaterial = zCialem(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: z.alphaTest ? z.map : null, alphaTest: z.alphaTest || 0, side: THREE.DoubleSide }), false); this.g.add(o); this.siatki.push(o);
    }
    this.sklad = null;
  }
  zbudujFizyke() {
    const w = this.swiat = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60; w.integrationParameters.numSolverIterations = 3; this.R = RAPIER; const st = (x, y, z, a, b, c, tarcie = 0.8) => w.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(tarcie)); if (this.podlogaK) { const [x, z, a, c] = this.podlogaK; st(x, -0.09, z, a, 0.09, c); for (const q of this.grunt || []) st(...q); } else if (this.pekaPodloga) st(this.pekaPodloga - 3, -0.09, 0.17, 3, 0.09, 3.1); else st(0, -0.5, 0, 60, 0.5, 60);
    for (const k of this.ciala) {
      if (k.rodzaj === 'stale') continue; k.rb = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(k.p.x, k.p.y, k.p.z).setLinearDamping(0.05).setAngularDamping(0.35).setCcdEnabled(false)); k.kol = [];
      if (k.pkt) { const d = RAPIER.ColliderDesc.convexHull(k.pkt); if (d) k.kol.push(w.createCollider(d.setDensity(k.gest).setFriction(0.75).setRestitution(0.08), k.rb)); for (let i = 0; i < k.pkt.length; i += 3) k.r = Math.max(k.r, Math.hypot(k.pkt[i], k.pkt[i + 1], k.pkt[i + 2])); }
      else for (const [x, y, z, a, b, c] of k.klocki) { k.kol.push(w.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setDensity(k.gest).setFriction(0.7).setRestitution(0.1), k.rb)); k.r = Math.max(k.r, Math.hypot(Math.abs(x) + a, Math.abs(y) + b, Math.abs(z) + c)); }
    }
    this.gracz = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -20, 0)); w.createCollider(RAPIER.ColliderDesc.capsule(0.62, 0.45).setFriction(0.1), this.gracz); this.kin = [];
  }
  // ruchoma część dinozaura: kapsuła między dwoma punktami, spycha meble i gruz
  kapsula(r, pol) { const rb = this.swiat.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -30, 0)); this.swiat.createCollider(RAPIER.ColliderDesc.capsule(pol, r).setFriction(0.6), rb); const o = { rb, r, pol, ustaw: (a, b) => { const c = a.clone().add(b).multiplyScalar(0.5), q = Q().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), t = rb.translation(); if (Math.hypot(t.x - c.x, t.y - c.y, t.z - c.z) > 1.2) { rb.setTranslation(c, true); rb.setRotation(q, true); } rb.setNextKinematicTranslation(c); rb.setNextKinematicRotation(q); } }; this.kin.push(o); return o; }
  // co dotyka kuli o środku p i promieniu r: f(k) dla każdej bryły pokoju (mebel, kawałek ściany lub sufitu), której kształt ją przecina
  wKuli(p, r, f) {
    const m = this.poUchwycie ||= new Map(this.ciala.filter((k) => k.rb).map((k) => [k.rb.handle, k])), b = this._kula ||= new RAPIER.Ball(1); b.radius = r;
    this.swiat.intersectionsWithShape(p, JEDN, b, (c) => { const k = m.get(c.parent()?.handle); if (k) f(k); return true; });
  }
  // to samo dla bryły ciała k w jej obecnym położeniu (każda z jej brył z osobna)
  wBryle(k, f) {
    const m = this.poUchwycie ||= new Map(this.ciala.filter((k) => k.rb).map((k) => [k.rb.handle, k]));
    for (const c of k.kol) this.swiat.intersectionsWithShape(c.translation(), c.rotation(), c.shape, (d) => { const l = m.get(d.parent()?.handle); if (l && l !== k) f(l); return true; });
  }
  sasiedzi() {
    const K = this.ciala.filter((k) => k.rodzaj === 'sciana' || k.rodzaj === 'sufit'), R = 0.045; const wierz = K.map((k) => { const w = []; for (let i = 0; i < k.pkt.length; i += 3) w.push(V(k.pkt[i], k.pkt[i + 1], k.pkt[i + 2]).divideScalar(0.96).add(k.p0)); return w; });
    K.forEach((k) => { k.sas = []; }); for (let i = 0; i < K.length; i++) for (let j = 0; j < i; j++) { if (K[i].p0.distanceTo(K[j].p0) > K[i].r + K[j].r + 0.12) continue; const lim = K[i].nazwa === K[j].nazwa ? R : 0.3; let ok = false; for (const a of wierz[i]) { for (const b of wierz[j]) if (a.distanceTo(b) < lim) { ok = true; break; } if (ok) break; } if (ok) { K[i].sas.push(K[j]); K[j].sas.push(K[i]); } } this.murK = K;
  }

  // ---------- niszczenie ----------
  odczep(k, v, om) {
    if (k.wolne || !k.rb) return false; k.wolne = true; this.odKtorej(k); if (k.sas) for (const s of k.sas) if (!s.odsl) { s.odsl = true; this.poz[s.id * 8 + 3] = 1; } k.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true); if (v) k.rb.setLinvel(v, true); if (om) k.rb.setAngvel(om, true); else k.rb.setAngvel({ x: rnd(-2, 2), y: rnd(-2, 2), z: rnd(-2, 2) }, true);
    if (k.pole) { this.rozbiteM2 += k.pole; this.brudne = true; if (k.mur) this.pylKolejka.push(k); if (k.rodzaj === 'sufit') for (const l of this.ciala) if (l.nazwa === 'Lampa' && !l.wolne && Math.hypot(l.p.x - k.p.x, l.p.z - k.p.z) < 0.35) { this.odczep(l, V(0, 0.2, 0)); this.naLampa?.(); } } return true;
  }
  // uderzenie: p – punkt, r – zasięg, kier – kierunek pchnięcia (m/s), rozrzut – losowość; meble: czy ruszać meble
  uderz(p, r, kier, { rozrzut = 1.2, meble = true, tylko, promien = 1.5 } = {}) {
    let n = 0; const d = V(), v = V(); for (const k of this.ciala) {
      if (!k.rb || k.trzymany || (tylko && !tylko(k))) continue; const mb = k.rodzaj === 'mebel' || k.rodzaj === 'kawalek'; if (mb && !meble) continue; d.copy(k.p).sub(p); const od = Math.max(0, d.length() - k.r * (mb ? 0.75 : 0.55)); if (od > r) continue; const s = 1 - 0.65 * (od / r); d.normalize();
      v.copy(kier).multiplyScalar(s).addScaledVector(d, promien * s); v.x += rnd(-rozrzut, rozrzut); v.y += rnd(-rozrzut, rozrzut) * 0.7; v.z += rnd(-rozrzut, rozrzut);
      if (!k.wolne) { this.odczep(k, v); n++; } else { const l = k.rb.linvel(), m = mb ? 0.7 : 0.5; k.rb.setLinvel({ x: l.x + v.x * m, y: l.y + Math.max(0, v.y) * m, z: l.z + v.z * m }, true); }
    }
    if (n) this.naPekniecie?.(p, n); this.podparcie(); return n;
  }
  // meble w całości mogą się odtąd przesuwać pod naporem gruzu
  uwolnijMeble() { for (const k of this.ciala) if (k.rodzaj === 'mebel' && k.nazwa !== 'Lampa' && !k.wolne) { k.wolne = true; this.odKtorej(k); k.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, false); k.rb.sleep(); } }
  // lampa kołysze się na kablu, dopóki wisi
  kolysz(a, b) { const k = this.lampa ||= this.ciala.find((x) => x.nazwa === 'Lampa'); if (!k || k.wolne) return; const g = V(k.p0.x, this.H, k.p0.z); k.q.setFromEuler(new THREE.Euler(a, 0, b)); k.p.copy(k.p0).sub(g).applyQuaternion(k.q).add(g); const i = k.id * 8, P = this.poz; P[i] = k.p.x; P[i + 1] = k.p.y; P[i + 2] = k.p.z; P[i + 4] = k.q.x; P[i + 5] = k.q.y; P[i + 6] = k.q.z; P[i + 7] = k.q.w; this.tex.needsUpdate = true; }
  // część ciała dinozaura przechodząca przez mur sama go wyłamuje
  przebij(p, r, v, meble = false) { const d = V(); let n = 0; for (const k of this.ciala) { if (k.wolne || !k.rb || k.trzymany) continue; if (k.pole ? false : !(meble && k.rodzaj === 'kawalek')) continue; d.copy(k.p).sub(p); if (d.length() - k.r * 0.6 > r) continue; d.normalize(); this.odczep(k, V(v.x * 0.8 + d.x * 0.8 + rnd(-0.6, 0.6), v.y * 0.6 + rnd(-0.4, 0.8), v.z * 0.8 + d.z * 0.8 + rnd(-0.6, 0.6))); n++; } if (n) { this.naPekniecie?.(p, n); this.podparcie(); } return n; }
  // co nie ma oparcia, spada: ściana musi łączyć się z podłogą, sufit – ze ścianą (najwyżej kilka kawałków wysięgu)
  podparcie(wysieg = 7) {
    if (!this.brudne) return; this.brudne = false; const od = new Map(), kol = []; for (const k of this.murK) if (!k.wolne && k.dol) { od.set(k, 0); kol.push(k); }
    for (let i = 0; i < kol.length; i++) { const k = kol[i], h = od.get(k); for (const s of k.sas) { if (s.wolne) continue; if (k.rodzaj === 'sufit' && s.rodzaj === 'sciana') continue; const nh = s.rodzaj === 'sufit' ? h + 1 : 0; if (nh > wysieg || (od.has(s) && od.get(s) <= nh)) continue; od.set(s, nh); kol.push(s); } }
    for (const k of this.murK) if (!k.wolne && !od.has(k) && !k.spada) { k.spada = true; this.opoznione.push([this.czas + rnd(0.05, 0.9), k]); }
  }
  // złap w paszczę najbliższe kawałki (ściana, sufit albo mebel)
  zlap(p, r, ile, kosc, filtr) {
    const L = this.ciala.filter((k) => k.rb && !k.trzymany && (!filtr || filtr(k))).map((k) => [Math.max(0, k.p.distanceTo(p) - k.r * 0.5), k]).filter(([d]) => d < r).sort((a, b) => a[0] - b[0]).slice(0, ile).map((x) => x[1]); const qi = kosc.R.clone().invert();
    for (const k of L) { const byl = k.wolne; if (!byl) this.odczep(k); k.trzymany = true; k.rb.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); for (const c of k.kol) c.setEnabled(false); this.trzymane.push({ k, kosc, p: k.p.clone().sub(kosc.P).applyQuaternion(qi), q: qi.clone().multiply(k.q), pp: k.p.clone(), v: V(), t: 0 }); } this.podparcie(); return L;
  }
  pusc(v0 = V(), mnoz = 1) { for (const t of this.trzymane) { const k = t.k; k.trzymany = false; this.odKtorej(k); k.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true); for (const c of k.kol) c.setEnabled(true); k.rb.setLinvel(t.v.clone().multiplyScalar(mnoz).add(v0).clampLength(0, 14), true); k.rb.setAngvel({ x: rnd(-4, 4), y: rnd(-4, 4), z: rnd(-4, 4) }, true); } this.trzymane.length = 0; }

  krok(dt, glowaGracza) {
    this.czas += dt; for (let i = this.opoznione.length - 1; i >= 0; i--) if (this.opoznione[i][0] <= this.czas) { const k = this.opoznione.splice(i, 1)[0][1]; if (this.odczep(k, V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)))) this.naSpada?.(k); } this.podparcie();
    if (glowaGracza) this.gracz.setNextKinematicTranslation({ x: glowaGracza.x, y: Math.max(1.07, glowaGracza.y - 0.65), z: glowaGracza.z });
    for (const t of this.trzymane) { const k = t.k; k.p.copy(t.p).applyQuaternion(t.kosc.R).add(t.kosc.P); k.q.copy(t.kosc.R).multiply(t.q); if (t.t++ && dt > 0) t.v.lerp(V().copy(k.p).sub(t.pp).divideScalar(dt), 0.4); t.pp.copy(k.p); k.rb.setNextKinematicTranslation(k.p); k.rb.setNextKinematicRotation(k.q); }
    this.reszta = Math.min(0.05, this.reszta + dt); let wydane = 0; while (this.reszta >= this.kr) { const t = performance.now(); this.swiat.step(); this.reszta -= this.kr; this.pobierz(); const ile = performance.now() - t; this.sr += (ile - this.sr) * (ile > this.sr ? 0.2 : 0.04); wydane += ile;
      if (wydane + ile > 6 && this.reszta >= this.kr) { this.reszta = this.kr * 0.99; break; } }      // ciężka chwila: gruz zwalnia o ułamek sekundy, obraz nie staje
    // gdy gogle nie nadążają z fizyką, liczymy ją rzadziej; ruch i tak jest wygładzany między krokami
    const ch = this.sr > 4.5 ? 1 / 40 : this.sr < 2 ? 1 / 60 : this.kr; if (ch !== this.kr) this.swiat.timestep = this.kr = ch; this.sprzataj(dt); this.zapiszPozy();
  }
  // porządek w pokoju: na podłodze leży najwyżej parę brył muru i trochę szczątków mebli. Co ponad to, rozsypuje się w pył –
  // najpierw to, co leży najbliżej środka, więc zostaje rumosz pod ścianami, a pokój dalej widać.
  sprzataj(dt) {
    const G = this.gruz; if (!G) return; for (const k of this.ciala) if (k.sk !== undefined && !k.ukryte && !k.leci) { k.sk -= dt * 2.6; k.zm = true; if (k.sk <= 0) { k.sk = 0; k.ukryte = true; } }
    if ((this.doSprz = (this.doSprz ?? 0) - dt) > 0) return; this.doSprz = 0.12; const L = [[], [], []], sx = (this.x0 + this.x1) / 2, sz = (this.z0 + this.z1) / 2;
    for (const k of this.ciala) { if (!k.wolne || k.trzymany || k.ukryte || k.sk !== undefined || !(k.pole || k.rodzaj === 'kawalek')) continue; const u = k.a.distanceToSquared(k.b) < 1e-4 || k.spi > 0; k.spok = u ? (k.spok || 0) + 1 : 0; if (k.spok < 3 && !k.trafil) continue; const w = k.p.x < this.x1 + 0.15 && k.p.x > this.x0 - 0.1 && k.p.z > this.z0 - 0.1 && k.p.z < this.z1 + 0.1; L[!w ? 2 : k.pole ? 0 : 1].push([Math.hypot((k.p.x - sx) / 1.9, (k.p.z - sz) / 2.8) - k.r * 0.8, k]); }
    [G.mur, G.meble, G.dwor].forEach((ile, i) => { const l = L[i]; if (l.length > ile) for (const [, k] of l.sort((a, b) => a[0] - b[0]).slice(0, Math.min(5, l.length - ile))) { k.sk = 1; for (const c of k.kol) c.setEnabled(false); k.rb.setBodyType(RAPIER.RigidBodyType.Fixed, false); this.naKruszenie?.(k); } });
  }
  // położenia po kroku fizyki: a – poprzednie, b – bieżące
  pobierz() { for (const k of this.ciala) { if (!k.wolne || k.trzymany || k.ukryte) continue; const s = k.rb.isSleeping(); if (s && k.spi > 1) continue; k.spi = s ? (k.spi || 0) + 1 : 0; const p = k.rb.translation(), q = k.rb.rotation(); if (!k.trafil && p.y < 0.35 && k.b.y > p.y - 0.02 && k.rb.linvel().y > -1) { k.trafil = true; this.naUpadek?.(k); } k.a.copy(k.b); k.qa.copy(k.qb); k.b.set(p.x, p.y, p.z); k.qb.set(q.x, q.y, q.z, q.w); k.zm = true; } }
  odKtorej(k) { k.a ||= V(); k.b ||= V(); k.qa ||= Q(); k.qb ||= Q(); k.a.copy(k.p); k.b.copy(k.p); k.qa.copy(k.q); k.qb.copy(k.q); k.spi = 0; k.zm = true; }
  zapiszPozy(wsz) {
    let zm = false; const P = this.poz, u = clamp(this.reszta / this.kr); for (const k of this.ciala) { if (!wsz) { if (!k.wolne || (!k.trzymany && !k.zm)) continue; if (!k.trzymany) { k.p.lerpVectors(k.a, k.b, u); k.q.slerpQuaternions(k.qa, k.qb, u); if (k.spi > 1) k.zm = false; } } const i = k.id * 8; P[i] = k.p.x; P[i + 1] = k.p.y; P[i + 2] = k.p.z; P[i + 3] = k.ukryte ? 0 : k.sas && !k.wolne && !k.odsl ? 2 : k.sk ?? 1;     // 2: przełom schowany, dopóki sąsiad stoi
      P[i + 4] = k.q.x; P[i + 5] = k.q.y; P[i + 6] = k.q.z; P[i + 7] = k.q.w; zm = true; } if (zm) this.tex.needsUpdate = true;
  }
  // dziury wpuszczające światło: środek ciężkości rozbitych pól na ścianie E, suficie i pozostałych ścianach
  swiatlo() { this.dziuryA ||= [0, 0, 0, 0]; let nS = 0, wS = 0; for (const k of this.murK) if (k.rodzaj === 'sufit') { nS++; if (k.wolne) wS++; } this.dziuraDachu = Math.min(1, (wS / Math.max(1, nS)) * 1.25); const G = [[], [], [], []]; for (const k of this.murK) if (k.wolne) G[k.nazwa === 'Sciana_E' ? 0 : k.rodzaj === 'sufit' ? 1 : k.nazwa === 'Sciana_N' || k.nazwa === 'Sciana_W' ? 2 : 3].push(k); G.forEach((L, i) => { const v = SW.uDziury.value[i]; let a = 0, x = 0, y = 0, z = 0; for (const k of L) { a += k.pole; x += k.p0.x * k.pole; y += k.p0.y * k.pole; z += k.p0.z * k.pole; } this.dziuryA[i] = a; if (a > 0) v.set(x / a, y / a, z / a, a); else v.set(0, -50, 0, 0.001); }); }
  // ---------- odbudowa i latające meble ----------
  // kawałek przestaje słuchać fizyki i lata tak, jak każe scenariusz (k.p, k.q, k.sk = wielkość)
  unies(k) { if (k.leci) return k; k.leci = k.trzymany = k.wolne = true; k.spada = false; if (k.ukryte) { k.ukryte = false; k.sk = 0; } else k.sk ??= 1; k.rb.setBodyType(RAPIER.RigidBodyType.Fixed, false); for (const c of k.kol) c.setEnabled(false); return k; }
  // …i wraca dokładnie na swoje miejsce; przełomy sąsiadów znów się chowają
  odloz(k) { k.leci = k.trzymany = k.wolne = k.ukryte = k.spada = k.trafil = false; k.sk = undefined; k.spok = k.spi = 0; k.p.copy(k.p0); k.q.identity(); k.rb.setTranslation(k.p0, false); k.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false); for (const c of k.kol) c.setEnabled(true); for (const s of [k, ...(k.sas || [])]) { if (s.sas) s.odsl = s.sas.some((x) => x.wolne); this.wpisz(s); } }
  wpisz(k) { const i = k.id * 8, P = this.poz; P[i] = k.p.x; P[i + 1] = k.p.y; P[i + 2] = k.p.z; P[i + 3] = k.ukryte ? 0 : k.sas && !k.wolne && !k.odsl ? 2 : k.sk ?? 1; P[i + 4] = k.q.x; P[i + 5] = k.q.y; P[i + 6] = k.q.z; P[i + 7] = k.q.w; this.tex.needsUpdate = true; }
  // cały pokój od nowa
  odNowa() { this.pusc(); this.opoznione.length = 0; for (const k of this.ciala) { if (!k.rb) continue; k.ukryte = k.wolne = k.odsl = k.spada = k.trafil = k.spi = k.trzymany = k.leci = false; k.sk = undefined; k.spok = 0; k.p.copy(k.p0); k.q.identity(); k.rb.setBodyType(RAPIER.RigidBodyType.Fixed, true); k.rb.setTranslation(k.p0, true); k.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); k.rb.setLinvel({ x: 0, y: 0, z: 0 }, false); k.rb.setAngvel({ x: 0, y: 0, z: 0 }, false); for (const c of k.kol) c.setEnabled(true); } for (const o of this.kin) o.rb.setTranslation({ x: 0, y: -30, z: 0 }, false); this.rozbiteM2 = 0; this.pylKolejka.length = 0; this.brudne = false; this.reszta = 0; this.swiat.step(); this.zapiszPozy(true); this.swiatlo(); }
}
