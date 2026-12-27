// Zdjęcia z kamer gogli podczas chodzenia po pokoju (z room-scanner i hause-scanner: photoCapture.js, przerobione).
// Przeglądarka Questa daje stronie zwykły strumień wideo: bez parametrów obiektywu i bez położenia kamery. Dlatego przy każdym zdjęciu zapisujemy
// położenie głowy w chwili klatki oraz jego historię, a obiektyw, przesunięcie kamery i opóźnienie wylicza potem kalibracja.js.
import * as THREE from 'three';
import { J } from '../jezyk.js';

export const KAMERA0 = { fovH: 74, dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, rz: 0, dt: 0 };      // punkt wyjścia do kalibracji
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p2 = new THREE.Vector3(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
export function projZ(fovH, aspekt, n = 0.05, f = 30) { const x = 1 / Math.tan(fovH * Math.PI / 360), y = x * aspekt; return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]; }
// położenie głowy z historii [t, x, y, z, qx, qy, qz, qw] w chwili t
export function pozaW(h, t, m = new THREE.Matrix4()) {
  let i = 0; while (i < h.length - 1 && h[i + 1][0] < t) i++; const a = h[i], b = h[Math.min(i + 1, h.length - 1)], k = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 0;
  return m.compose(_p.set(a[1], a[2], a[3]).lerp(_p2.set(b[1], b[2], b[3]), k), _q.set(a[4], a[5], a[6], a[7]).slerp(_q2.set(b[4], b[5], b[6], b[7]), k), _s);
}
// macierz kamery zdjęcia (kamera → układ pokoju) i jej projekcja dla danych parametrów kamery gogli
const _e = new THREE.Euler(), _off = new THREE.Matrix4();
export function kameraZdjecia(z, K, out = new THREE.Matrix4()) {
  if (z.tryb === 'xr') return out.fromArray(z.poza); if (z.hist?.length > 1) pozaW(z.hist, K.dt || 0, out); else out.fromArray(z.poza);
  _off.compose(_p.set(K.dx, K.dy, K.dz), _q.setFromEuler(_e.set(K.rx, K.ry, K.rz, 'YXZ')), _s); return out.multiply(_off);
}
export const projZdjecia = (z, K) => (z.tryb === 'xr' ? z.proj : projZ(K.fovH, z.w / z.h));

export class Aparat {
  constructor(renderer, sesja) { this.r = renderer; this.s = sesja; this.tryb = null; this.blad = ''; this.hist = []; this.v = 0; this.w = 0; this.maly = new OffscreenCanvas(96, 72); this.mctx = this.maly.getContext('2d', { willReadFrequently: true }); this.czeka = []; }
  async start(pose) {
    if (this.tryb) return true;
    if (!this.bezXR && pose?.views?.[0]?.camera && typeof XRWebGLBinding !== 'undefined') { try { this.wiaz = new XRWebGLBinding(this.s, this.r.getContext()); this.tryb = 'xr'; return true; } catch (e) { this.blad = e.message; } }
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(J('ta przeglądarka nie udostępnia kamer', 'this browser does not offer the cameras'));
      this.str = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      const v = this.wid = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, autoplay: true }); Object.assign(v.style, { position: 'fixed', left: 0, top: 0, width: '2px', height: '2px', opacity: 0, pointerEvents: 'none' }); document.body.append(v); v.srcObject = this.str; await v.play();
      const tor = this.str.getVideoTracks()[0]; this.opis = { nazwa: tor.label, ustawienia: tor.getSettings?.() || {} }; try { this.opis.kamery = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d) => d.label); } catch { /* bez listy */ }
      this.klatka = 0; const nast = (teraz, m) => { this.klatka = m.captureTime || teraz; this.maCzas = !!m.captureTime; if (this.tryb) v.requestVideoFrameCallback(nast); }; this.tryb = 'video'; v.requestVideoFrameCallback?.(nast); return true;
    } catch (e) { this.blad = e.name === 'NotAllowedError' ? J('brak zgody na kamery', 'camera permission denied') : e.message; return false; }
  }
  // co klatkę: położenie głowy w układzie skanu; z historii liczymy też prędkość
  krok(t, m) {
    m.decompose(_p, _q, _s); const h = this.hist, n = [t, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z, _q.w]; h.push(n); while (h.length > 2 && t - h[0][0] > 900) h.shift();
    let i = h.length - 1; while (i > 0 && t - h[i][0] < 120) i--; const a = h[i], dt = Math.max(0.02, (t - a[0]) / 1000); this.v = Math.hypot(n[1] - a[1], n[2] - a[2], n[3] - a[3]) / dt; this.w = 2 * Math.acos(Math.min(1, Math.abs(_q.dot(_q2.set(a[4], a[5], a[6], a[7]))))) * 180 / Math.PI / dt;
    for (const c of this.czeka.slice()) if (t - c.t > 260 || t - c.od > 500) { this.czeka.splice(this.czeka.indexOf(c), 1); c.z.hist = h.filter((q) => Math.abs(q[0] - c.t) < 280).map((q) => [Math.round((q[0] - c.t) * 10) / 10, ...q.slice(1).map((x) => Math.round(x * 1e5) / 1e5)]); if (c.z.hist.length > 1) c.z.poza = pozaW(c.z.hist, 0).toArray(); c.ok(c.z); }
  }
  ostrosc(img) { const x = this.mctx; x.drawImage(img, 0, 0, 96, 72); const d = x.getImageData(0, 0, 96, 72).data, g = new Float32Array(96 * 72); let s = 0, mx = 0; for (let i = 0; i < g.length; i++) { g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; s += g[i]; mx = Math.max(mx, g[i]); } let l = 0; for (let y = 1; y < 71; y++) for (let q = 1; q < 95; q++) { const i = y * 96 + q, e = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 96] - g[i + 96]; l += e * e; } return { ostre: Math.sqrt(l / 6580), jasno: s / g.length, czarne: s / g.length < 4 && mx < 16 }; }
  // zdjęcie z bieżącej klatki; obietnica spełnia się, gdy znamy też położenia głowy tuż po nim
  zrob(t, m, pose) {
    if (this.tryb === 'xr') return this.zrobXR(t, m, pose); const v = this.wid; if (!v?.videoWidth || v.readyState < 2) return null; const w = v.videoWidth, h = v.videoHeight, c = new OffscreenCanvas(w, h), tk = this.klatka && t - this.klatka < 400 && t - this.klatka > -50 ? this.klatka : t; c.getContext('2d').drawImage(v, 0, 0); const o = this.ostrosc(c);
    const z = { w, h, tryb: 'video', poza: m.toArray(), opozn: Math.round(t - tk), ostre: Math.round(o.ostre * 100) / 100, jasno: Math.round(o.jasno), czarne: o.czarne, v: Math.round(this.v * 100) / 100, w_kat: Math.round(this.w) }; const obraz = c.convertToBlob({ type: 'image/jpeg', quality: 0.88 }), hist = new Promise((ok) => this.czeka.push({ z, t: tk, od: t, ok }));
    return Promise.all([obraz, hist]).then(([b]) => Object.assign(z, { blob: b }));
  }
  // WebXR camera-access: tekstura kamery z dokładną pozycją (gdyby przeglądarka zaczęła ją udostępniać)
  zrobXR(t, m, pose) {
    const vw = pose?.views?.[0], tex = vw?.camera && this.wiaz.getCameraImage(vw.camera); if (!tex) return null; const gl = this.r.getContext(), W = vw.camera.width, H = vw.camera.height, fb = gl.createFramebuffer(), px = new Uint8Array(W * H * 4); let ok = false;
    try { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); ok = true; } } catch { /* tekstura nie do odczytu */ } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); this.r.resetState(); }
    if (!ok) return null; const im = new ImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); const c = new OffscreenCanvas(W, H); c.getContext('2d').putImageData(im, 0, 0); const o = this.ostrosc(c), w = _m.copy(m).multiply(new THREE.Matrix4().fromArray(pose.transform.matrix).invert()).multiply(new THREE.Matrix4().fromArray(vw.transform.matrix));
    const z = { w: W, h: H, tryb: 'xr', poza: w.toArray(), proj: Array.from(vw.projectionMatrix), opozn: 0, ostre: o.ostre, jasno: Math.round(o.jasno), czarne: o.czarne, v: this.v, w_kat: this.w, hist: [] }; return c.convertToBlob({ type: 'image/jpeg', quality: 0.88 }).then((b) => Object.assign(z, { blob: b }));
  }
  async naWideo() { this.bezXR = true; this.tryb = null; return this.start(null); }
  koniec() { this.str?.getTracks().forEach((t) => t.stop()); this.wid?.remove(); this.tryb = null; for (const c of this.czeka) c.ok(c.z); this.czeka = []; }
}
