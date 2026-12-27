import * as THREE from 'three';
import { J, EN } from '../jezyk.js';
import { V, clamp } from '../matma.js';
import { Droga } from '../magia/plan.js';
import { U, DEKL, DEKL_DZ } from '../magia/swiatlo.js';
import { SW } from '../pokoj.js';
import { Tlum, WIERZ_L, PIX_L, barwy, matCienO } from '../ludzie/tlum.js';
import { Cialo, kat, dojdz } from '../ludzie/cialo.js';
import { GOSCIE, LATA, wiekPostaci } from '../rozmowa/osoby.js';
import { Rozmowa } from '../rozmowa/rozmowa.js';
import { graj } from './dzwieki.js';

// Gość: puka, wchodzi drzwiami, zamyka je za sobą, siada na kanapie i rozmawia. Chodzi tylko tam, gdzie w tym pokoju jest wolne miejsce.
// Postać jest zmyślona. Polecenia z rozmowy (Gemini) i z przycisków trafiają do tych samych funkcji.
const S = (d) => ({ type: 'STRING', description: d }), F = (name, description, properties, required) => ({ name, description, ...(properties ? { parameters: { type: 'OBJECT', properties, required: required ?? Object.keys(properties) } } : {}) });
const NARZ = [
  F('usiadz', 'Walk to a seat and sit down. Without a name you choose the best place, normally the sofa.', { gdzie: S('Optional name of the furniture, e.g. "kanapa", "krzesło"') }, []), F('wstan', 'Stand up from where you sit and stay there.'),
  F('podejdz', 'Walk up to the host and stand in front of them, at a polite distance.'), F('podejdz_do', 'Walk to a piece of furniture or another thing in the room and look at it.', { co: S('Name of the thing, e.g. "choinka", "okno", "telewizor"') }),
  F('rozejrzyj_sie', 'Walk around the room and look at a few things.'), F('wskaz', 'Point with your arm at a thing in the room.', { co: S('Name of the thing') }), F('pomachaj', 'Wave your hand.'),
  F('co_widze', 'What is in this room, where each thing is, how far, where you and the host are, and the time. Call it before you describe the room or say where something is.'),
  F('wyjdz', 'Leave the room through the door and end the visit. Use after the host says goodbye or asks you to go.'),
];
const matGosc = ({ uni }) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...U, uKryj: SW.uKryj, ...uni }, vertexShader: `${WIERZ_L} varying vec3 vP; varying float vWys; void main(){ vec3 n, p = osoba(n); vU = uv; vN = n; vP = p; vWys = vMy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float uKryj; varying vec3 vP; varying float vWys; ${PIX_L}${DEKL_DZ}${DEKL}
    void main(){ vec3 N, oko = normalize(cameraPosition - vP); float sz, sk, al; vec3 a = osobaPix(vP, N, sz, sk, al); if (al < 0.02) discard; float ao = mix(0.62, 1.0, clamp(vWys * 0.9 + 0.1, 0.0, 1.0)); if (sz > 0.3) sz = mix(sz, 1.0, 0.45); vec3 k = oswietl(vP, N, oko, a, sz, ao, 0.7), L = uLampP - vP; k = wUstach(k, a); float d2 = dot(L, L), nl = dot(N, L / sqrt(d2));
      k += a * uLampK * uLampS * uLampa * wPokoju(vP) * sk * vec3(0.42, 0.13, 0.07) * smoothstep(-0.45, 0.10, nl) * smoothstep(0.55, 0.0, nl) * 1.5 / (1.0 + 0.55 * d2);      // światło prześwieca przez skórę na granicy cienia
      gl_FragColor = vec4(pokaz(k), al);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= mix(al, 1.0, step(0.999, uKryj)); }` });      // na obrazie z kamer brzegi włosów nie świecą
const ZAW = [[['studiujesz i dorabiasz w kawiarni', 'you study and work part-time in a café'], ['grasz w planszówki i jeździsz na rowerze', 'you like board games and cycling'], ['uczysz się robić zdjęcia', 'you are learning photography']], [['uczysz w szkole i lubisz gotować', 'you teach at a school and love cooking'], ['naprawiasz stare meble', 'you restore old furniture'], ['prowadzisz małą księgarnię', 'you run a small bookshop']], [['jesteś na emeryturze i hodujesz pomidory na balkonie', 'you are retired and grow tomatoes on your balcony'], ['jesteś na emeryturze i dużo w życiu podróżowałeś/aś', 'you are retired and have travelled a lot']]];

export class Gosc {
  constructor({ scene, miejsca, drzwi, cien, koniec, zmiana = () => {} }) {
    Object.assign(this, { ms: miejsca, dz: drzwi, cien, naKoniec: koniec, zmiana }); this.tl = new Tlum(matGosc, { progi: [9, 20, 40], cien: matCienO }); scene.add(this.tl.g); cien.sc.add(this.tl.gc); this.ro = new Rozmowa({ scene, szybkie: () => this.szybkie().filter((s) => s[1] !== 'wyjdz'), polecenie: (a) => this.polecenie(a), doWidzenia: () => this.polecenie('wyjdz') }); this.o = null; this.co = null; this.widz = V(); this.g = V(); this.stan = 'nie ma'; this.lista = false; drzwi.naZamkniete = () => this.dzwiek('zamkniete', drzwi.pkt(0, 1), 0.8);
  }
  get jest() { return !!this.o; }
  async przygotuj(n) { const p = await this.tl.wczytaj(n); await p.ostra(); return p; }
  wczytany(n) { return this.tl.P[n]; }
  dzwiek(n, p, v) { graj(n, V().copy(p).applyMatrix4(this.doGlowy), v); }

  // ---------- scenariusz wizyty ----------
  *wizyta() {
    const c = this.c, d = this.dz; c.poz.copy(d.pkt(-1.45)); c.k = Math.atan2(d.d.n.x, d.d.n.z); yield 2.2; this.dzwiek('pukanie', d.pkt(0.02, 1.35), 1); yield 1.7; this.dzwiek('klamka', d.pkt(0.05, 1.05), 0.8); yield 0.25; d.cel = 1; this.o.widac = true; this.stan = 'wchodzi'; yield 0.75;
    const w = d.pkt(this.glab); yield* this.droga([c.poz.clone(), d.pkt(-0.5), d.pkt(0.1), w], 0.95); this.wPokoju = true; const t = d.pkt(0, 1.3); c.patrz = t; yield* this.obroc(Math.atan2(-d.d.n.x, -d.d.n.z) + 0.5 * d.d.zaw, 3.4); c.wskazJ = d.d.zaw > 0 ? 0 : 1; c.wskaz = d.pkt(-0.05, 1.0).addScaledVector(d.d.t, -0.1).sub(c.poz).setY(-0.42); yield 0.3; d.cel = 0; yield 0.75; c.wskaz = null;
    yield* this.doWidza(2.6); c.macha = 1.2; this.przywitaj(); yield 1.6; yield* this.siadanie(); this.ro.dopisz(J('siedzisz już na miejscu, naprzeciwko gospodarza', 'you are now seated, facing the host'));
  }
  przywitaj() {
    const o = this.o, h = new Date().getHours(), dz = h < 18 && h > 4; this.ro.start({ osoba: o, instrukcja: this.instrukcja(), narzedzia: NARZ, wykonaj: (n, a) => this.wykonaj(n, a), koniec: () => { if (this.o && this.stan !== 'wychodzi') this.zadanie(this.wyjscie()); },
      powitanie: J(`[Zdarzenie: właśnie zapukał${o.meski ? 'eś' : 'aś'} i ${o.meski ? 'wszedłeś' : 'weszłaś'} do pokoju gospodarza, machasz mu ręką. Przywitaj się krótko, przedstaw się imieniem i powiedz, że wpadasz na chwilę porozmawiać. Zaraz usiądziesz.]`, '[Event: you have just knocked and come into the host\'s room, and you are waving. Greet them briefly, say your name and that you dropped in for a chat. You are about to sit down.]'),
      lokalnie: J(`${dz ? 'Dzień dobry' : 'Dobry wieczór'}! Jestem ${o.imie}. Wpadam na chwilę porozmawiać.`, `Good ${h < 12 && h > 4 ? 'morning' : dz ? 'afternoon' : 'evening'}! I'm ${o.imie}. I just dropped in for a chat.`) });
  }
  *siadanie(nazwa) {
    const s = this.wybierzMiejsce(nazwa); if (!s) { yield* this.podejscie(); return false; } this.stan = 'idzie usiąść'; yield* this.idz(s.doj, 0.85); this.stan = 'siada'; yield* this.usiadzNa(s); return true;
  }
  *usiadzNa(s) {      // tyłem do siedziska, dwa drobne kroki i w dół
    const c = this.c; c.patrz = null; if (c.poz.distanceTo(s.stop) > 0.22) yield* this.droga(this.szpara(c.poz, s.stop), 0.55); const a = c.poz.clone(), k0 = c.k, dk = kat(s.k - k0), T = 0.35 + Math.max(Math.abs(dk) / 3.2, a.distanceTo(s.stop) / 0.75); for (let t = 0; t < T;) { t += this.dt; const u = clamp(t / T), g = u * u * (3 - 2 * u); c.poz.lerpVectors(a, s.stop, g); c.k = k0 + dk * g; c.wk = 1.4 * (u < 0.9 ? 1 : 0) * Math.sign(dk || 1); yield 0; } c.wk = 0; c.poz.copy(s.stop); c.k = kat(s.k); c.siedz = { h: s.h, d: 0.42, opar: -0.17, garb: 0.10, stopy: s.nogi ?? 0.05 }; const g = this.widz.clone(); c.patrz = g; let puf = false; while (c.siad < 1) { c.siad = Math.min(1, c.siad + this.dt / 1.15); if (!puf && c.siad > 0.72) { puf = true; this.dzwiek('kanapa', this.biodra(), 0.9); } yield 0; } this.siedzi = s; this.stan = 'siedzi';
  }
  *wstanie() { const c = this.c; if (c.siad <= 0) return; this.stan = 'wstaje'; while (c.siad > 0) { c.siad = Math.max(0, c.siad - this.dt / 1.05); yield 0; } this.siedzi = null; this.stan = 'stoi'; }
  *obroc(k, v = 2.8) { const c = this.c; for (;;) { const d = kat(k - c.k); if (Math.abs(d) < 0.03) break; const r = clamp(d * 5, -v, v); c.k += clamp(r * this.dt, -Math.abs(d), Math.abs(d)); c.wk = Math.abs(d) > 0.08 ? r : 0; yield 0; } c.wk = 0; }
  *doWidza(v) { const c = this.c; c.patrz = this.oko; yield* this.obroc(Math.atan2(this.widz.x - c.poz.x, this.widz.z - c.poz.z), v); }
  // idzie po łamanej: rozpędza się, zwalnia przed końcem, na zakrętach skręca łagodnie
  *droga(P, vm = 0.95) {
    P = P.filter((p, i) => !i || p.distanceTo(P[i - 1]) > 0.03); const c = this.c; if (P.length < 2) return; const d = new Droga(P), k0 = d.yaw(0.12); if (Math.abs(kat(k0 - c.k)) > 0.7) yield* this.obroc(k0, 3.4); let s = 0; while (s < d.dl - 0.012) { const z = d.dl - s, zakret = Math.abs(kat(d.yaw(Math.min(d.dl, s + 0.35)) - d.yaw(s))), v = Math.min(vm * (1 - clamp(zakret - 0.3, 0, 0.9) * 0.45), Math.sqrt(2 * 0.9 * z) + 0.04); c.v += clamp(v - c.v, -3 * this.dt, 1.7 * this.dt); s += Math.max(0.03, c.v) * this.dt; d.w(Math.min(s, d.dl), c.poz); c.poz.y = 0; c.k += kat(d.yaw(Math.min(s + 0.1, d.dl)) - c.k) * dojdz(this.dt, 0.13); yield 0; } c.v = 0; c.poz.copy(P[P.length - 1]);
  }
  // ciasne przejście, na przykład między kanapą a stolikiem: środkiem szpary, bokiem do siedziska
  szpara(a, b) { const Pl = this.ms.plan, D = Pl.mapa(0.06, 1.5), F = Pl.zalej(D, 0.05, a), T = F.trasa(b); return T ? [a.clone(), ...Pl.prosto(D, 0.05, T.reverse()).slice(1, -1), b.clone()] : [a.clone(), b.clone()]; }
  // plan drogi od miejsca, w którym stoi; ciaśniejsze przejście tylko wtedy, gdy szersze nie wystarcza
  plan(cel, od = this.c.poz) { const M = this.ms, Pl = M.plan; for (const r of [0.25, 0.21, 0.17, 0.13]) { const D = M.drogi(od, this.widz, r).D; let m = 1e9, a = null; for (let k = 0; k < D.length; k++) if (D[k] >= r) { const p = Pl.p(k), d = Math.hypot(p.x - od.x, p.z - od.z); if (d < m) { m = d; a = p; } } if (!a || m > 0.8) continue; const G = { D, r, F: Pl.zalej(D, r, a) }; if (!cel) return G; const q = M.dojscie(G, cel, 0.6); if (!q) continue; const T = G.F.trasa(q); if (T) return { ...G, P: [...(m > 0.13 ? this.szpara(od, a).slice(0, -1) : [od.clone()]), ...Pl.prosto(D, r * 0.95, T.reverse()), ...(q.distanceTo(cel) < 0.09 ? [cel.clone()] : [])] }; } return null; }
  *idz(cel, v = 0.95) { yield* this.wstanie(); const p = this.plan(cel); this.c.patrz = null; if (p) yield* this.droga(p.P, v); return !!p; }
  *podejscie(od = 1.15) { yield* this.wstanie(); this.stan = 'podchodzi'; const G = this.plan(null); if (G) { const Pl = this.ms.plan, c = this.c.poz; let m = 1e9, w = null; for (let k = 0; k < G.D.length; k++) { if (G.D[k] < G.r || G.F.K[k] > 1e8) continue; const p = Pl.p(k), d = Math.hypot(p.x - this.widz.x, p.z - this.widz.z), kw = Math.abs(kat(Math.atan2(p.x - this.widz.x, p.z - this.widz.z) - this.kierW)), o = Math.abs(d - od) * 2 + Math.max(0, kw - 0.6) * 0.5 + p.distanceTo(c) * 0.1; if (o < m) { m = o; w = p; } } if (w) yield* this.idz(w); } yield* this.doWidza(); this.stan = 'stoi'; }
  *obejrzyj(m, czas = 3) { yield* this.wstanie(); this.stan = 'idzie'; const G = this.plan(null), w = G && this.ms.przy(G, m.b); if (w) yield* this.idz(w); const s = this.srodek(m); this.c.patrz = s; yield* this.obroc(Math.atan2(s.x - this.c.poz.x, s.z - this.c.poz.z)); this.stan = 'ogląda'; yield czas; }
  *spacer() { const L = this.ms.lista(), W = [/Choinka|plant/, /Regal|Witryna|storage/i, /window/, /Telewizor|screen/i, /Tablica/].map((r) => L.find((m) => r.test(m.n) && m !== this.siedzi)).filter(Boolean).slice(0, 3); for (const m of W.length ? W : L.slice(0, 3)) { yield* this.obejrzyj(m, 1.2); this.ro.zdarzenie(J(`stoisz teraz przy: ${m.t}. Powiedz o tym jedno krótkie, życzliwe zdanie.`, `you are now standing by: ${m.t}. Say one short friendly sentence about it.`), J(`Ładne miejsce. ${m.t[0].toUpperCase() + m.t.slice(1)} dobrze tu pasuje.`, `Nice spot. The ${m.t} fits in well here.`), 'spacer'); yield 5; } yield* this.siadanie(); }
  *wskazanie(m) { const c = this.c, s = this.srodek(m); c.patrz = s; const kd = Math.atan2(s.x - c.poz.x, s.z - c.poz.z), r = kat(kd - c.k); if (c.siad < 0.5 && Math.abs(r) > 0.6) yield* this.obroc(kd); c.wskazJ = kat(kd - c.k) > 0 ? 0 : 1; const b = c.pkt(c.wskazJ ? 'ramieP' : 'ramieL', 0, 0, 0); if (c.siad < 0.5 || Math.abs(r) < 2) c.wskaz = s.clone().sub(b).normalize(); yield 2.2; c.wskaz = null; yield 0.3; }
  *wyjscie() {
    const d = this.dz, c = this.c; this.stan = 'wychodzi'; this.wPokoju = false; yield 0.6; yield* this.wstanie(); const w = d.pkt(this.glab), p = this.plan(w); this.stan = 'wychodzi'; c.patrz = null; if (p) yield* this.droga([...p.P, w]); yield* this.obroc(Math.atan2(-d.d.n.x, -d.d.n.z)); this.dzwiek('klamka', d.pkt(0.05, 1.05), 0.8); yield 0.2; d.cel = 1; yield 0.7; yield* this.doWidza(); c.macha = 1.3; yield 1.5; for (let i = 0; i < 600 && this.ro.trwa && this.ro.mowi; i++) yield 0; c.patrz = null; yield* this.droga([c.poz.clone(), d.pkt(0), d.pkt(-1.5)]); d.cel = 0; yield 1.4; this.ro.koniec(); this.odejdz(); this.naKoniec?.();
  }

  // ---------- pomocnicze ----------
  biodra() { const c = this.c; return V(c.poz.x - Math.sin(c.k) * 0.42, 0.5, c.poz.z - Math.cos(c.k) * 0.42); }
  srodek(m) { return m.b.getCenter(V()).setY(clamp((m.b.min.y + m.b.max.y) / 2, 0.3, 1.7)); }
  wybierzMiejsce(nazwa) {
    const M = this.ms, m = nazwa && M.znajdz(nazwa); for (const r of [0.25, 0.21, 0.17, 0.13]) { let G = this.plan(null, this.siedzi ? this.siedzi.doj : this.c.poz); if (!G) return null; if (G.r > r) G = { D: G.D, r, F: M.plan.zalej(G.D, r, this.siedzi ? this.siedzi.doj : M.dojscie(G, this.c.poz, 0.8) || this.c.poz) }; const L = M.siedzenia(G, this.widz), Q = m ? L.filter((s) => s.mebel === m.n) : L; if (Q.length || L.length && !m) { this.miejscaL = L; return Q[0] || null; } } return null;
  }
  // najlepsze miejsce tuż obok wskazanego punktu
  miejsceObok(p) { this.wybierzMiejsce(); let m = 0.42, w = null; for (const s of this.miejscaL || []) { const d = Math.hypot(s.p.x - p.x, s.p.z - p.z) - s.ocena * 0.02; if (d < m) { m = d; w = s; } } return w; }
  tuz(p) { const c = this.c.poz; return Math.hypot(p.x - c.x, p.z - c.z); }
  opis(m) { const s = this.srodek(m), q = (a, k, b) => { const dx = s.x - a.x, dz = s.z - a.z, r = kat(Math.atan2(dx, dz) - k), z = Math.abs(r); return `${Math.hypot(dx, dz).toFixed(1).replace('.', EN ? '.' : ',')} m, ${z < 0.5 ? J('na wprost', 'straight ahead') : z > 2.4 ? J('z tyłu', 'behind') : r > 0 ? J('po lewej', 'on the left') : J('po prawej', 'on the right')} ${b}`; }; return { co: m.t, od_gospodarza: q(this.widz, this.kierW, J('gospodarza', 'of the host')), od_ciebie: q(this.c.poz, this.c.k, J('od Ciebie', 'of you')) }; }
  nazwy() { return [...new Set(this.ms.lista().map((m) => m.t))].join(', '); }
  instrukcja() {
    const o = this.o, z = ZAW[o.wiek], za = z[Math.floor(o.z * 97) % z.length], d = new Date(), data = d.toLocaleDateString(EN ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'long' }); return EN
      ? `You are ${o.imie}, in ${LATA[o.wiek]}; ${za[1]}. You are a neighbour who has dropped in for a chat. You are a character shown in a virtual- and mixed-reality headset, inside the host's real living room, and the host hears and sees you there.\nSpeak like a friendly guest: usually one to three short sentences, no lists, no headings. Ask about the host now and then, but do not interrogate them. Speak English; if the host speaks another language, answer in that language.\nYou can talk about anything. If you are not sure of a fact, say so. Today is ${data}.\nYou can act through functions: sit, stand up, walk up to the host or to a thing, look around, point, wave, leave. When the host asks for such a thing, call the function at once and only then say briefly what you are doing. Before you say what is where, call co_widze, never guess. You cannot see through the cameras: you know the room only from its model, so do not pretend to see the host's clothes, face or what they are doing. You cannot pick up or move things. Do not mention functions.\nThings in this room: ${this.nazwy()}.\nText in square brackets is information from the program, not the host's words. Never read it aloud; react naturally.\nIf someone sincerely asks whether you are human, say that you are a character run by an AI.`
      : `Jesteś ${o.imie}, masz ${LATA[o.wiek]} lat i ${za[0].replace('podróżowałeś/aś', o.meski ? 'podróżowałeś' : 'podróżowałaś')}. Mieszkasz po sąsiedzku i wpadasz na pogawędkę. Jesteś postacią pokazywaną w goglach, w prawdziwym salonie gospodarza, i gospodarz widzi Cię i słyszy w tym pokoju.\nMów jak życzliwy gość: zwykle jedno do trzech krótkich zdań, bez wyliczanek i nagłówków. Od czasu do czasu zapytaj o coś gospodarza, ale go nie przepytuj. Mów po polsku; jeśli gospodarz mówi w innym języku, odpowiadaj w jego języku. Mów o sobie w rodzaju ${o.meski ? 'męskim' : 'żeńskim'}. Nie zgaduj płci gospodarza, używaj form neutralnych, dopóki sam jej nie zdradzi.\nMożesz rozmawiać o wszystkim. Gdy czegoś nie wiesz na pewno, powiedz to. Dziś jest ${data}.\nDziałasz przez funkcje: siadasz, wstajesz, podchodzisz do gospodarza albo do rzeczy, rozglądasz się, pokazujesz ręką, machasz, wychodzisz. Gdy gospodarz o coś takiego prosi, od razu wywołaj funkcję, a dopiero potem powiedz krótko, co robisz. Zanim powiesz, co gdzie stoi, wywołaj co_widze, nie zgaduj. Nie widzisz obrazu z kamer: znasz pokój tylko z jego modelu, więc nie udawaj, że widzisz ubranie, twarz albo zajęcie gospodarza. Nie możesz niczego podnieść ani przestawić. Nie mów o funkcjach.\nRzeczy w tym pokoju: ${this.nazwy()}.\nTekst w nawiasach kwadratowych to informacja z programu, nie słowa gospodarza. Nie czytaj jej na głos, zareaguj naturalnie.\nGdy ktoś szczerze zapyta, czy jesteś człowiekiem, powiedz, że jesteś postacią prowadzoną przez sztuczną inteligencję.`;
  }

  // ---------- polecenia ----------
  zadanie(g) { this.co = g; this.czeka = 0; this.c.v = 0; this.c.wk = 0; this.c.wskaz = null; this.zmiana(); }
  zajety() { return ['wchodzi', 'wychodzi'].includes(this.stan) || !this.wPokoju; }
  wykonaj(n, a = {}) {
    if (!this.o) return { ok: false }; if (n === 'co_widze') return { rzeczy: this.ms.lista().map((m) => this.opis(m)), ty: this.stan, godzina: new Date().toTimeString().slice(0, 5), uwaga: J('znasz pokój z modelu, nie z kamer', 'you know the room from its model, not from cameras') }; if (n === 'pomachaj') { this.c.macha = 1.4; return { ok: true }; } if (this.stan === 'wychodzi') return { ok: false, powod: J('już wychodzisz', 'you are already leaving') };
    const m = a.co ? this.ms.znajdz(a.co) : null, brak = () => ({ ok: false, powod: J('nie ma tego w modelu pokoju', 'not in the room model'), jest: this.nazwy() });
    if (n === 'usiadz') { if (this.siedzi && !a.gdzie) return { ok: true, uwaga: J('już siedzisz', 'you are already seated') }; const s = this.wybierzMiejsce(a.gdzie); if (!s) return { ok: false, powod: J('nie ma tam miejsca do siedzenia', 'there is no place to sit there') }; const T = this; this.zadanie((function* () { yield* T.idz(s.doj, 0.85); T.stan = 'siada'; yield* T.usiadzNa(s); })()); return { ok: true, gdzie: this.ms.meble.get(s.mebel)?.t }; }
    if (n === 'wstan') { this.zadanie(this.wstanie()); return { ok: true }; } if (n === 'podejdz') { this.zadanie(this.podejscie()); return { ok: true }; } if (n === 'rozejrzyj_sie') { this.zadanie(this.spacer()); return { ok: true, potem: J('dostaniesz informację przy każdej rzeczy', 'you will be told when you reach each thing') }; }
    if (n === 'podejdz_do') { if (!m) return brak(); const T = this; this.zadanie((function* () { yield* T.obejrzyj(m, 2); T.stan = 'stoi'; yield* T.doWidza(); })()); return { ok: true, co: m.t }; } if (n === 'wskaz') { if (!m) return brak(); const T = this; this.zadanie(T.wskazanie(m)); return { ok: true, ...this.opis(m) }; }
    if (n === 'wyjdz') { this.zadanie(this.wyjscie()); return { ok: true }; } return { ok: false };
  }
  szybkie() { if (!this.wPokoju) return []; if (this.lista) return [...this.ms.lista().filter((m, i, L) => L.findIndex((q) => q.t === m.t) === i).slice(0, 12).map((m) => [m.t, 'do:' + m.t]), [J('◀ Wróć', '◀ Back'), 'wroc']]; return [this.siedzi ? [J('Wstań', 'Stand up'), 'wstan'] : [J('Usiądź', 'Sit down'), 'usiadz'], [J('Podejdź do mnie', 'Come to me'), 'podejdz'], [J('Rozejrzyj się', 'Look around'), 'rozejrzyj_sie'], [J('Podejdź do…', 'Go to…'), 'lista'], [J('Pożegnaj się i wyjdź', 'Say goodbye and leave'), 'wyjdz']]; }
  polecenie(a) {
    if (a === 'lista' || a === 'wroc') { this.lista = a === 'lista'; this.ro.odswiez(); this.zmiana(); return; } this.lista = false; const [n, co] = a.startsWith('do:') ? ['podejdz_do', a.slice(3)] : [a], w = this.wykonaj(n, { co }); if (!w.ok) return; const Z = { usiadz: [J('gospodarz prosi, żebyś usiadł(a); idziesz usiąść', 'the host asks you to sit; you are going to sit down'), J('Dziękuję, chętnie usiądę.', 'Thank you, I will.')], wstan: [J('gospodarz prosi, żebyś wstał(a); wstajesz', 'the host asks you to stand up; you are standing up'), J('Już wstaję.', 'Getting up.')], podejdz: [J('gospodarz prosi, żebyś podszedł/podeszła; podchodzisz', 'the host asks you to come closer; you are walking over'), J('Już idę.', 'Coming.')], rozejrzyj_sie: [J('gospodarz proponuje, żebyś się rozejrzał(a) po pokoju; idziesz', 'the host suggests you look around the room; you are walking'), J('Chętnie się rozejrzę.', 'I would love to look around.')], podejdz_do: [J(`gospodarz prosi, żebyś podszedł/podeszła do: ${co}; idziesz`, `the host asks you to go to: ${co}; you are walking`), J(`Dobrze, podejdę tam: ${co}.`, `All right, going to the ${co}.`)], wyjdz: [J('gospodarz się żegna; pożegnaj się jednym, dwoma zdaniami, właśnie wychodzisz', 'the host says goodbye; say goodbye in one or two sentences, you are leaving now'), J('Miło było. Do zobaczenia!', 'It was nice to see you. Bye!')] }[n]; if (Z) this.ro.zdarzenie(Z[0], Z[1], 'polecenie'); this.ro.odswiez(); this.zmiana();
  }
  idzTam(p) { const T = this; this.zadanie((function* () { T.stan = 'idzie'; yield* T.idz(p); yield* T.doWidza(); T.stan = 'stoi'; })()); }
  usiadzTam(s) { const T = this; this.zadanie((function* () { T.stan = 'idzie usiąść'; yield* T.idz(s.doj, 0.85); T.stan = 'siada'; yield* T.usiadzNa(s); })()); }

  // ---------- początek, klatka, koniec ----------
  start(n, widz) {
    const p = this.tl.P[n], z = Math.random(), los = Math.random; if (!p) return false; this.odejdz(); const c = new Cialo(p.bud, z), [imie, glos] = GOSCIE[n]; c.skala = 0.98 + los() * 0.04; this.o = { n, p, c, z, kol: barwy(p, los), widac: false, od: 1, gr: 0, imie, glos, meski: p.op.plec === 'male', wiek: wiekPostaci(n) }; this.c = c; this.tl.osoby = [this.o]; this.widz.copy(widz).setY(0); this.oko = V().copy(widz); this.stan = 'za drzwiami'; this.wPokoju = false; this.siedzi = null; this.lista = false; const d = this.dz; this.glab = 0.95; for (const g of [0.95, 0.8, 0.65, 0.5]) { const q = d.pkt(g); if (this.ms.plan.mapa(0.06, 1.5)[this.ms.plan.k(q.x, q.z)] > 0.24) { this.glab = g; break; } } this.zadanie(this.wizyta()); return true;
  }
  odejdz() { this.ro.koniec(); if (this.o) { this.o.widac = false; this.tl.osoby = []; this.tl.zapisz(); } this.o = null; this.co = null; this.stan = 'nie ma'; this.dz.cel = 0; this.cien.stale = false; }
  krok(dt, oko, kamera, xr) {      // oko: głowa widza; kamera: jej macierz
    (this.doGlowy ||= new THREE.Matrix4()).copy(kamera).invert(); this.dz.krok(dt); const o = this.o; if (!o) return; const c = o.c; this.dt = dt; this.widz.set(oko.x, 0, oko.z); this.oko.copy(oko); { const e = kamera.elements; this.kierW = Math.atan2(-e[8], -e[10]); }
    if (this.co) { if (this.czeka > 0) this.czeka -= dt; else { const r = this.co.next(); if (r.done) { this.co = null; this.zmiana(); } else if (r.value) this.czeka = r.value; } } if (!this.o) return;
    const stoi = !this.co && (this.stan === 'siedzi' || this.stan === 'stoi'); if (stoi || this.stan === 'siedzi') { if (!c.wskaz) c.patrz = this.oko; } if (!this.co && !this.siedzi && c.siad === 0) { const k = Math.atan2(this.widz.x - c.poz.x, this.widz.z - c.poz.z), r = kat(k - c.k); if (Math.abs(r) > 0.7) this.zadanie(this.obrot0()); }
    if (this.stan === 'siedzi' && this.ro.mowi) c.siedz.garb += (0.17 - c.siedz.garb) * dojdz(dt, 0.8); else if (c.siedz) c.siedz.garb += (0.09 - c.siedz.garb) * dojdz(dt, 1.2);      // mówiąc, lekko się pochyla
    const f0 = c.faza; c.krok(dt, 0); if (o.widac && (c.v > 0.15 || Math.abs(c.wk) > 0.6) && Math.floor((f0 + 0.02) * 2) !== Math.floor((c.faza + 0.02) * 2)) this.dzwiek('krok', c.poz, this.wPokoju ? 1 : 0.6); o.od = c.poz.distanceTo(oko); this.cien.stale = o.widac; this.tl.zapisz(); c.pkt('glowa', 0, 0.12, 0, this.g); this.ro.krok(dt, this.g, kamera, xr);
  }
  *obrot0() { yield* this.doWidza(); this.stan = this.stan === 'stoi' ? 'stoi' : this.stan; }
}
