import * as THREE from 'three';

// Mars z vr-cosmos (modes/globe.js, tylko skopiowany): prawdziwa mapa z Vikingów, rzeźba z lasera MOLA, cienkie chmury z cieniem i pyłowa poświata nad brzegiem.
// Mapa: kolor + (alfa) chmury; rzeźba: R, G – pochylenie terenu na wschód i na północ. Długość 0° leży na osi +X kuli, biegun północny u góry (+Y).
const POWIETRZE = [0.95, 0.62, 0.42], OTOCZKA = 1.018, POSWIATA = 0.42;
const SLON = /* glsl */`
  vec3 slonce() { vec3 s = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
    #pragma unroll_loop_start
    for (int i = 0; i < NUM_DIR_LIGHTS; i ++) { s += directionalLights[ i ].direction * dot(directionalLights[ i ].color, vec3(0.333)); }
    #pragma unroll_loop_end
    #endif
    return s; }`;
const W_DEKL = '#include <common>\nvarying vec3 vGN, vGE;', W_KOD = '#include <project_vertex>\n{ float gph = uv.x * 6.2831853; vGN = normalMatrix * normal; vGE = normalMatrix * vec3(sin(gph), 0.0, cos(gph)); }';
const wierz = (s) => s.replace('#include <common>', W_DEKL).replace('#include <project_vertex>', W_KOD);

export function mars(mapa, rzezba) {
  const m = new THREE.MeshLambertMaterial({ map: mapa, color: new THREE.Color(1.3, 1.3, 1.3) }); mapa.anisotropy = rzezba.anisotropy = 8; mapa.wrapS = rzezba.wrapS = THREE.RepeatWrapping;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRzezba: { value: rzezba }, uAir: { value: new THREE.Vector3(...POWIETRZE) } }); sh.vertexShader = wierz(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN, vGE; uniform sampler2D uRzezba; uniform vec3 uAir; vec3 gbN, gbS; float gbCl, gbMu, gbV;')
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + SLON)
      .replace('#include <map_fragment>', /* glsl */`
        gbN = normalize(vGN); vec3 gE = normalize(vGE), gNo = cross(gbN, gE), gV = normalize(vViewPosition); float sL = length(gbS = slonce()); gbS = sL > 1e-5 ? gbS / sL : gbN; gbMu = dot(gbN, gbS); gbV = clamp(dot(gbN, gV), 0.0, 1.0);
        vec2 k = vec2(0.15915494 / max(0.12, sin(vMapUv.y * PI)), 0.31830989), pv = vec2(dot(gV, gE), dot(gV, gNo)) / max(gbV, 0.35), ps = vec2(dot(gbS, gE), dot(gbS, gNo)) / max(gbMu, 0.35);
        // chmury wiszą nad gruntem: widać je z przesunięciem zależnym od oka, a cień pada obok, w stronę przeciwną do Słońca
        vec4 g0 = texture2D(map, vMapUv); gbCl = texture2D(map, vMapUv - pv * k * 0.006).a * 0.85; float cien = texture2D(map, vMapUv + ps * k * 0.007).a * 0.85;
        vec3 grunt = g0.rgb * (1.0 - 0.55 * cien * smoothstep(0.0, 0.25, gbMu)); diffuseColor.rgb *= mix(grunt, mix(grunt, vec3(0.93, 0.86, 0.82), 0.8), gbCl);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        { vec2 sl = (texture2D(uRzezba, vMapUv).rg * 2.0 - 1.0039) * 0.95 * (1.0 - gbCl); normal = normalize(normal - (gE * sl.x + gNo * sl.y) * 1.15); }`)
      .replace('#include <opaque_fragment>', /* glsl */`
        { float dzien = smoothstep(-0.12, 0.3, gbMu), brzeg = pow(1.0 - gbV, 3.0), lum = min(1.0, dot(outgoingLight, vec3(0.5)) + 0.35); outgoingLight = mix(outgoingLight, uAir * dzien * (0.75 + 0.25 * lum), clamp(0.2 * (brzeg + 0.10), 0.0, 1.0) * dzien); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'marsK';
  const a = new THREE.MeshLambertMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  a.onBeforeCompile = (sh) => {
    sh.uniforms.uAir = { value: new THREE.Vector4(...POWIETRZE, POSWIATA) }; sh.vertexShader = wierz(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN, vGE; uniform vec4 uAir;').replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + SLON)
      .replace('#include <opaque_fragment>', /* glsl */`
        { vec3 n = normalize(vGN), s = slonce(); float l = length(s); s = l > 1e-5 ? s / l : n; float a = clamp(-dot(n, normalize(vViewPosition)) / ${Math.sqrt(1 - 1 / (OTOCZKA * OTOCZKA)).toFixed(4)}, 0.0, 1.0); outgoingLight = uAir.rgb * uAir.w * a * a * a * smoothstep(-0.25, 0.35, dot(n, s)); }
        #include <opaque_fragment>`);
  };
  a.customProgramCacheKey = () => 'marsP';
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), m), p = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), a); p.scale.setScalar(OTOCZKA); p.renderOrder = 1; o.add(p); return o;
}
