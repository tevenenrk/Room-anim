// To, co w makiecie Kołobrzegu jest inne niż w Prenzlau: morze z falami, plaża, bruk i mur pruski (fragmenty shaderów) oraz tabliczki miejsc.
// Wstawki są puste, gdy strona pokazuje Prenzlau, więc jego shadery zostają bez zmian.
import { MI } from './miasta.js';
import { J } from '../jezyk.js';
const K = (o) => MI.morze ? o : Object.fromEntries(Object.keys(o).map((k) => [k, k === 'kol' ? [] : '']));
const MORZE = `
  // br: metry od brzegu (do 63), fale idą z północnego zachodu i łamią się na płyciźnie
  vec3 morze(vec2 p, float br, vec3 oko, float od, float ao){
    vec4 s0 = texture2D(uSzum, p * 0.0045), s1 = texture2D(uSzum, p * 0.021 + vec2(uCzas * 0.004, uCzas * 0.006)); float bl = smoothstep(900.0, 120.0, od), dal = smoothstep(3500.0, 500.0, od);
    vec3 dno = mix(vec3(0.255, 0.235, 0.150), vec3(0.060, 0.135, 0.120), smoothstep(0.0, 20.0, br + (s0.g - 0.5) * 10.0)); dno = mix(dno, vec3(0.012, 0.052, 0.066), smoothstep(12.0, 62.0, br)); dno = mix(dno, vec3(0.105, 0.155, 0.115), 0.55 * smoothstep(0.52, 0.72, s0.r) * smoothstep(63.0, 30.0, br));      // łachy piasku
    vec2 kf = vec2(0.26, 0.966); float f1 = dot(p, kf) * 0.30 - uCzas * 0.85 + s0.b * 9.0 + s1.r * 3.0, f2 = dot(p, vec2(-0.12, 0.993)) * 0.71 - uCzas * 1.35 + s1.g * 6.0, am = mix(0.25, 1.0, smoothstep(4.0, 40.0, br));
    vec2 w = (kf * cos(f1) * 0.060 + vec2(-0.12, 0.993) * cos(f2) * 0.050) * am * mix(0.25, 1.0, bl), w2 = texture2D(uSzum, p * 0.085 + vec2(uCzas * 0.013, uCzas * 0.019)).rb - 0.5, w3 = texture2D(uSzum, p.yx * 0.33 + vec2(uCzas * 0.05, -uCzas * 0.03)).ra - 0.5; w += w2 * 0.13 * dal + w3 * 0.10 * smoothstep(260.0, 30.0, od);
    if (uHel.w > 0.0) { vec2 k = p - uHel.xz; float r = length(k), m = smoothstep(26.0, 6.0, uHel.y - 14.0) * smoothstep(24.0, 9.0, r) * smoothstep(1.0, 5.0, r); w += k / max(r, 0.1) * sin(r * 3.4 - uCzas * 15.0 + w3.x * 5.0) * m * 0.16; }
    vec3 n = normalize(vec3(w.x, 1.0, w.y)), r = reflect(-oko, n); r.y = abs(r.y); float sl = cien(vM, vec3(0.0, 1.0, 0.0)), nv = max(dot(n, oko), 0.0), fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0), bs = max(dot(r, uSl), 0.0); fr = min(fr, 0.72);
    vec3 dzien = uSlK * max(uSl.y, 0.0) * mix(0.35, 1.0, sl) + uNieb, c = dno * dzien; c += vec3(0.012, 0.050, 0.045) * dzien * smoothstep(0.35, 1.0, sin(f1)) * am * bl;      // prześwitujące grzbiety
    c = mix(c, niebo(r) * 0.92, fr * 0.95 + 0.02); c += uSlK * (pow(bs, 260.0) * 4.0 + pow(bs, 30.0) * 0.10) * sl;
    // piana: grzywacze na płyciźnie, jęzor fali na piasku, pojedyncze baranki dalej
    float nr = s0.r * 7.0 + s1.b * 2.2, fz = br * 0.36 + uCzas * 0.62 + nr, gr = pow(0.5 + 0.5 * sin(fz), 7.0), sm = pow(0.5 + 0.5 * sin(fz - 0.9), 2.5) * 0.30, rw = texture2D(uSzum, p * 0.24 + w).a, rz = texture2D(uSzum, p * 0.055 - vec2(0.0, uCzas * 0.01)).g;
    float pi = (gr * smoothstep(0.30, 0.55, rz + 0.12) + sm * smoothstep(0.40, 0.70, rw)) * smoothstep(40.0, 16.0, br) * smoothstep(0.5, 4.0, br); pi = max(pi, smoothstep(2.6, 0.6, br + sin(uCzas * 0.55 + s0.g * 12.0) * 1.1) * (0.45 + 0.55 * rw)); pi = max(pi, smoothstep(0.93, 1.0, sin(f1)) * smoothstep(0.62, 0.78, rz) * 0.65 * smoothstep(20.0, 45.0, br)); pi *= mix(0.72, 1.0, bl) * (0.55 + 0.75 * rw);
    return mix(c, vec3(0.80, 0.84, 0.84) * (uSlK * max(uSl.y, 0.0) * 0.55 * sl + uNieb * 0.75), clamp(pi, 0.0, 0.92));
  }`;
export const GRUNT = K({
  // 20 morze, 21 bruk, 22 płyty, 23 tartan, 24 tory, 25 nabrzeże, 26 głazy, 27 wydma, 28 tor łuczniczy
  kol: [[.10, .24, .26], [.445, .425, .395], [.575, .545, .495], [.60, .27, .19], [.40, .365, .33], [.53, .515, .48], [.46, .44, .405], [.62, .585, .42], [.35, .48, .24]],
  wst: MORZE, morze: '} else if (k == 20) { gl_FragColor = wyjscie(morze(p, max(mp.r * 255.0 - 128.0, 0.0) * 0.5, oko, od, ao));\n        ', ziel: ' || k == 27',
  foto: `if (k >= 8 && k < 19 && k != 11 || k == 5 || k == 6 || k == 23 || k == 27) { vec3 f = texture2D(uGrunt, uv).rgb; float z = smoothstep(-0.01, 0.05, f.g - max(f.r, f.b)); a = mix(a, f, 0.94); ziel = k == 27 ? 0.6 : max(ziel, 0.6) * z; if (k == 5 || k == 23) { ziel *= 0.35; n1 *= 0.3; } } else if (k >= 20) {} else `,
  klasy: `          if (k == 21) { vec2 q = p * 2.6; float rzad = floor(q.y); q.x += 0.5 * mod(rzad, 2.0) + s1.r * 0.6; vec2 e = abs(fract(q) - 0.5); float w = max(fwidth(q.x), fwidth(q.y)); a *= 1.0 + (texture2D(uSzum, floor(q) * 0.137).a - 0.5) * 0.45 * smoothstep(0.9, 0.25, w); a *= 1.0 - 0.34 * smoothstep(0.36, 0.47, max(e.x, e.y)) * smoothstep(0.7, 0.2, w); vec2 u = abs(fract(p * 0.104 + 0.5 * n1) - 0.5); a *= 1.0 - 0.10 * smoothstep(0.455, 0.475, max(u.x, u.y)); a = mix(a, a * vec3(1.10, 0.95, 0.86), smoothstep(0.45, 0.62, s1.g)); }
          if (k == 22) { vec2 q = p * 1.05, e = abs(fract(q) - 0.5); float w = max(fwidth(q.x), fwidth(q.y)); a *= 1.0 + (texture2D(uSzum, floor(q) * 0.173).a - 0.5) * 0.26 * smoothstep(0.9, 0.3, w); a *= 1.0 - 0.22 * smoothstep(0.44, 0.49, max(e.x, e.y)) * smoothstep(0.6, 0.2, w); vec2 u = abs(fract(p * 0.095) - 0.5); a = mix(a, a * vec3(0.84, 0.76, 0.72), smoothstep(0.40, 0.42, max(u.x, u.y)) * 0.8); }
          if (k == 24) a *= 0.72 + 0.60 * texture2D(uSzum, p * 1.3).a; if (k == 25) { vec2 e = abs(fract(p * 0.2) - 0.5); a *= 1.0 - 0.20 * smoothstep(0.480, 0.495, max(e.x, e.y)) * zb; a *= 0.86 + 0.28 * s1.r; } if (k == 26) a *= 0.60 + 0.75 * s2.a;
          if (k == 8) { float od8 = max(128.0 - mp.r * 255.0, 0.0) * 0.5; a *= 1.0 + (s2.r - 0.5) * 0.10 + zia * 0.25; a *= mix(0.72, 1.0, smoothstep(1.0, 7.0, od8 + (s1.g - 0.5) * 5.0)); a = mix(a, vec3(0.32, 0.27, 0.18), 0.45 * smoothstep(0.55, 0.68, s2.g) * smoothstep(2.5, 0.0, abs(od8 - 7.5 - (s1.r - 0.5) * 6.0))); }      // mokry piasek i pas kidziny
          if (k == 27) a = mix(a, vec3(0.44, 0.47, 0.26), smoothstep(0.46, 0.62, s2.a + zia * 0.4 + n2 * 0.3) * 0.8);
`,
});
export const BRYLY = K({
  przed: 'bool szach = k == 15, kli = k == 17, bal = k == 16; if (szach) k = 0; if (kli) k = 3; ',
  mat: `        if (kli) { float c = vM.y * 5.2; vec2 b = vec2(wzd * 3.8 + 0.5 * mod(floor(c), 2.0), c); float w = max(fwidth(b.x), fwidth(b.y)), g = smoothstep(1.1, 0.35, w), z = h1(vec3(floor(b), vMS.y)); a *= mix(1.0, 0.50 + 0.95 * z, g); a = mix(a, a * vec3(1.35, 0.92, 0.80), g * step(0.80, z)); a = mix(a, a * vec3(0.72, 0.72, 0.86), smoothstep(0.50, 0.66, s.g) * 0.6); }
        if (bal) { float t = vUH.x * 8.0, w = fwidth(t), pr = mix(0.22, pas(fract(t), 0.35, 0.60, w * 0.6 + 0.02), smoothstep(0.7, 0.3, w)); pr = max(pr, max(smoothstep(0.90, 0.93, vUH.y), smoothstep(0.10, 0.07, vUH.y))); a = mix(a * 0.62, vec3(0.012, 0.012, 0.014), pr); }
`,
  okna: `          if (szach) { float b = max(1.0 - smoothstep(0.030, 0.045 + ww.x, min(f.x, 1.0 - f.x)), max(pas(f.x, 0.222, 0.272, ww.x), pas(f.x, 0.728, 0.778, ww.x))); b = max(b, max(1.0 - smoothstep(0.036, 0.052 + ww.y, min(f.y, 1.0 - f.y)), max(pas(f.y, 0.185, 0.245, ww.y), pas(f.y, 0.805, 0.855, ww.y))));
            float px = f.x < 0.25 ? f.x / 0.25 : f.x > 0.75 ? (1.0 - f.x) / 0.25 : -1.0, py = (f.y - 0.22) / 0.60, wz = h1(vec3(vMS.y, id.y, 9.0)); if (px >= 0.0 && py > 0.0 && py < 1.0 && wz > 0.25) { float l = wz > 0.6 ? abs(px - py) : min(abs(px - py), abs(1.0 - px - py)); b = max(b, smoothstep(0.17 + ww.x * 4.0, 0.12, l)); } if (py < 0.0 && f.y > 0.03 && wz > 0.45) b = max(b, smoothstep(0.075 + ww.x, 0.05, abs(abs(f.x - 0.5) - 0.13 - f.y * 0.35)));
            a = mix(a, mix(vec3(0.030, 0.019, 0.013), vec3(0.085, 0.032, 0.020), step(0.6, h1(vec3(vMS.y, 2.0, 7.0)))), b * na * (1.0 - ok)); }
`,
});
export const DALEKO = K({
  uv: ' uv.y = min(uv.y, 0.9995);',
  grunt: `if (w < 0.99) { float z = smoothstep(-0.02, 0.05, f.g - max(f.r, f.b)); vec3 al = lin(f); al *= 1.0 + (s2.a - 0.5) * mix(0.25, 0.70, z) * smoothstep(700.0, 60.0, od) + (s3.a - 0.5) * mix(0.25, 0.80, z) * smoothstep(220.0, 30.0, od) + (s1.r - 0.5) * 0.18; c = al * swiatlo(normalize(vN), 0.95, step(0.0, uSl.y), vec3(0.0)); } else `,
  woda: 'if (w > 0.01 && mk.b < 0.5) c = mix(c, morze(p, max(mk.r * 255.0 - 128.0, 0.0) * 0.5, oko, od, 1.0), w); else\n',
});
export const DALEKO_WST = MI.morze ? MORZE : '';

// Opisy: tylko to, co podają mapa i źródła wymienione w README.
export const MIEJSCA_K = [
  ['Bazylika Mariacka', J('Konkatedra Wniebowzięcia NMP, ceglany gotyk z pięcioma nawami. Szeroki blok wieżowy od zachodu ma około 42 m, a z hełmem 74 m.', 'Co-cathedral of the Assumption, five-aisled brick Gothic. The broad western tower block is about 42 m tall, 74 m with its spire.'), 3, [185, -60, 48]],
  ['Ratusz', J('Neogotycki ratusz z czerwonej cegły według projektu Karla Friedricha Schinkla, 1829–1832. Między skrzydłami stoi starsza wieża.', 'Red-brick Gothic Revival town hall designed by Karl Friedrich Schinkel, 1829–1832, with an older tower between the wings.'), 3, [316, -57, 24]],
  ['Hala Milenium', J('Hala widowiskowo-sportowa z dachem jak namiot i basen przy ulicy Łopuskiego.', 'Sports and events hall with a tent-like roof, and the swimming pool, in Łopuskiego Street.'), 3, [-358, 66, 20]],
  ['I LO im. Mikołaja Kopernika', J('Liceum w gmachu z ciemnego klinkieru, który zaprojektował Eberhard Snell (1930–1932). Nad skrzydłem jest kopuła obserwatorium.', 'Secondary school in a dark clinker building designed by Eberhard Snell (1930–1932). An observatory dome rises above the wing.'), 3, [-492, 181, 20]],
  ['Baszta Lontowa', J('Ceglana baszta, jedyna tak dobrze zachowana część średniowiecznych murów miasta.', 'Brick tower, the best-preserved part of the medieval town walls.'), 2, [322, -221, 15]],
  ['Muzeum Oręża Polskiego', J('Muzeum historii wojska przy ulicy Gierczak.', 'Museum of Polish Arms in Gierczak Street.'), 2, [162, -173, 12]], ['Skwer z fontanną', J('Fontanna na placu przy ratuszu.', 'Fountain on the square by the town hall.'), 1, [300, -37, 4]],
  ['Kościół Niepokalanego Poczęcia', J('Kościół z sygnaturką na skraju starówki.', 'Church with a small spire at the edge of the old town.'), 1, [87, 52, 20]], ['Wieża ciśnień', J('Dawna wieża ciśnień.', 'Former water tower.'), 1, [509, -111, 26]],
  ['Latarnia morska', J('Latarnia stoi na forcie u ujścia Parsęty.', 'The lighthouse stands on a fort at the mouth of the Parsęta.'), 3, [-1139, -1211, 26]], ['Molo', J('Spacerowe molo wychodzi w morze na około 200 m.', 'The pleasure pier reaches about 200 m into the sea.'), 3, [-634, -1340, 6]],
  ['Hotel Bałtyk', J('Dziewięciopiętrowy hotel przy samej plaży.', 'Nine-storey hotel right on the beach.'), 2, [-571, -1157, 30]], ['Pomnik Zaślubin z Morzem', J('Pomnik upamiętnia zaślubiny Polski z morzem w marcu 1945 roku.', 'Monument to Poland\'s Wedding to the Sea in March 1945.'), 2, [-886, -1225, 16]],
  ['Dworzec', J('Stacja kolejowa Kołobrzeg.', 'Kołobrzeg railway station.'), 2, [-105, -719, 10]], ['Port', J('Port w ujściu Parsęty.', 'Harbour at the mouth of the Parsęta.'), 2, [-1180, -1030, 6]], ['Reduta Solna', J('Dawna reduta na Wyspie Solnej.', 'Former redoubt on Salt Island.'), 1, [-770, -152, 8]], ['Reduta Bagienna', J('Dawne umocnienie, obok jest marina.', 'Former fortification, next to the marina.'), 1, [-901, -460, 8]],
  ['Stadion', J('Stadion miejski z krytymi trybunami.', 'Town stadium with covered stands.'), 1, [-630, -60, 10]], ['Muszla koncertowa', J('Amfiteatr w parku nadmorskim.', 'Open-air stage in the seaside park.'), 1, [152, -1088, 8]], ['Kościół św. Marcina', J('Kościół w części portowej miasta.', 'Church in the harbour district.'), 1, [-785, -767, 16]], ['Kościół Podwyższenia Krzyża', J('Kościół i klasztor na zachodnim brzegu Parsęty.', 'Church and friary on the west bank of the Parsęta.'), 1, [-1236, 242, 16]],
];
