// Rozmowa głosowa z Gemini Live: jedno gniazdo WebSocket, dźwięk w obie strony, wywołania poleceń i wznawianie po zerwaniu.
// Model wybierany jest przy połączeniu z listy dostępnej dla danego klucza, bo nazwy modeli zmieniają się częściej niż ta strona.
const HOST = 'generativelanguage.googleapis.com', ULUB = ['gemini-live-1', 'gemini-4-live', 'gemini-3.8-live'], NIE = /translat|transcri|duplex|thinking|image|tts|robot|avatar|embed|music/;
const blad = (kod, t) => Object.assign(new Error(t || kod), { kod }), kodBledu = (t) => /api.?key|unregistered|permission|forbidden|blocked|referer/i.test(t) ? 'klucz' : /quota|exhaust|billing|rate|credit/i.test(t) ? 'limit' : 'inny';
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }, zB64 = (t) => { const s = atob(t), u = new Uint8Array(s.length & ~1); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };

// modele do rozmowy na żywo, od najlepszego; błąd ma pole kod: klucz | limit | siec | inny
export async function modele(klucz) {
  let o; try { o = await fetch(`https://${HOST}/v1beta/models?pageSize=1000`, { headers: { 'x-goog-api-key': klucz } }); } catch { throw blad('siec'); } const d = await o.json().catch(() => ({})); if (!o.ok) throw blad(o.status === 429 ? 'limit' : kodBledu(d.error?.message || String(o.status)), d.error?.message);
  const L = (d.models || []).filter((m) => m.supportedGenerationMethods?.includes('bidiGenerateContent')).map((m) => m.name.replace(/^models\//, '')).filter((n) => !NIE.test(n)), oc = (n) => { const i = ULUB.findIndex((u) => n === u || n.startsWith(u + '-')); if (i >= 0) return 1000 - i * 10 - (n === ULUB[i] ? 0 : 1); return (parseFloat(n.match(/\d+(\.\d+)?/)?.[0]) || 0) + (/preview|exp/.test(n) ? 0 : 0.05); };
  return L.sort((a, b) => oc(b) - oc(a));
}
const stary = (m) => /gemini-(2|live-2)/.test(m), t31 = (m) => /gemini-3\.[0-7]/.test(m);      // starsze modele inaczej przyjmują tekst i polecenia

export class Gemini {
  // na: stan(s), dzwiek(Int16Array 24 kHz), mowa('ja'|'npc', tekst), przerwano(), tura(), narzedzie(nazwa, arg) → wynik, koniec(kod, opis)
  constructor({ klucz, instrukcja, narzedzia = [], glos = 'Kore', szukaj = false, na }) { Object.assign(this, { klucz, instrukcja, narzedzia, glos, szukaj, na }); this.zywy = false; this.uchwyt = null; this.dziennik = []; this.kontekst = null; this.mowi = false; this.pr = 0; }
  async polacz() {
    this.chce = true; this.na.stan('laczy'); let L; try { L = await modele(this.klucz); } catch (e) { if (e.kod === 'klucz' || e.kod === 'siec') return this.padlo(e.kod, e.message); L = []; } if (!L.length) L = [...ULUB]; this.modele = L.slice(0, 5); return this.sprobuj();
  }
  async sprobuj() {
    let ost = blad('inny'); const M = this.model ? [this.model] : this.modele; for (const m of M) for (const w of this.model ? [this.wariant] : [0, 1]) { if (!this.chce) return false; try { await this.gniazdo(m, w); this.model = m; this.wariant = w; this.pr = 0; this.na.stan('gotowe'); if (this.kontekst) this.dopisz(this.kontekst); return true; } catch (e) { ost = e; if (e.kod === 'klucz') return this.padlo('klucz', e.message); if (e.kod === 'limit') break; } }      // zły układ ustawień: druga próba bez dodatków, potem następny model
    return this.padlo(ost.kod, ost.message);
  }
  padlo(kod, opis) { this.chce = false; this.zywy = false; this.na.koniec(kod, opis); return false; }
  ustawienia(m, w) {
    const F = this.narzedzia.map((f) => (w === 0 && !stary(m) && !t31(m) ? { ...f, behavior: 'BLOCKING' } : f)), tools = F.length ? [{ functionDeclarations: F }] : []; if (this.szukaj && w === 0) tools.push({ googleSearch: {} });
    const s = { model: 'models/' + m, generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.glos } } } }, systemInstruction: { parts: [{ text: this.instrukcja + (this.dziennik.length && !this.uchwyt ? '\n\nDotychczasowa rozmowa (połączenie zostało wznowione, nie witaj się ponownie):\n' + this.dziennik.slice(-24).map(([k, t]) => (k === 'ja' ? 'Rozmówca: ' : 'Ty: ') + t).join('\n') : '') }] }, inputAudioTranscription: {}, outputAudioTranscription: {} }; if (tools.length) s.tools = tools;
    if (w === 0) { s.sessionResumption = this.uchwyt ? { handle: this.uchwyt } : {}; s.contextWindowCompression = { slidingWindow: {} }; } return s;
  }
  gniazdo(m, w) {
    return new Promise((ok, nie) => {
      const g = new WebSocket(`wss://${HOST}/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(this.klucz)}`); g.binaryType = 'arraybuffer'; let gotowe = false; const czas = setTimeout(() => { nie(blad('siec', 'timeout')); g.close(); }, 12000);
      g.onopen = () => g.send(JSON.stringify({ setup: this.ustawienia(m, w) }));
      g.onmessage = (e) => { let d; try { d = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); } catch { return; } if (d.setupComplete) { gotowe = true; clearTimeout(czas); const st = this.g; this.g = g; this.m = m; this.zywy = true; this.mowi = false; if (st && st !== g) { st.onclose = st.onmessage = null; st.close(); } ok(); } if (this.g === g) this.odbierz(d); };
      g.onclose = (e) => { clearTimeout(czas); if (!gotowe) { nie(blad(e.code === 1006 ? 'siec' : kodBledu(e.reason), e.reason)); return; } if (this.g !== g) return; this.zywy = false; this.zerwane(e); }; g.onerror = () => {};
    });
  }
  async zerwane(e) {      // wznowienie tej samej rozmowy; gdy zapamiętany stan wygasł, z zapisem dotychczasowych słów
    if (!this.chce) return; const kod = kodBledu(e.reason || ''); if (kod !== 'inny') { this.padlo(kod, e.reason); return; } if (++this.pr > 4) { this.padlo('siec', e.reason); return; } if (this.pr > 1) this.uchwyt = null; this.na.przerwano(); this.na.stan('laczy'); await new Promise((r) => setTimeout(r, 300 * 2 ** (this.pr - 1))); if (!this.chce) return; const pr = this.pr; try { await this.gniazdo(this.model, this.wariant); this.na.stan('gotowe'); setTimeout(() => { if (this.zywy && this.pr === pr) this.pr = 0; }, 8000); } catch (b) { this.zerwane({ reason: b.kod === 'klucz' ? 'api key' : b.kod === 'limit' ? 'quota' : '' }); }
  }
  async odbierz(d) {
    const s = d.serverContent; if (s) {
      if (s.interrupted) { this.mowi = false; this.na.przerwano(); } for (const p of s.modelTurn?.parts || []) if (p.inlineData?.data && /pcm/.test(p.inlineData.mimeType || 'pcm')) { this.mowi = true; this.na.dzwiek(zB64(p.inlineData.data), +(p.inlineData.mimeType?.match(/rate=(\d+)/)?.[1] || 24000)); }
      if (s.inputTranscription?.text) this.zapisz('ja', s.inputTranscription.text); if (s.outputTranscription?.text) this.zapisz('npc', s.outputTranscription.text); if (s.turnComplete || s.generationComplete) this.mowi = false; if (s.turnComplete) { this.na.tura(); this.oproznij(); }
    }
    if (d.toolCall?.functionCalls) { const R = []; for (const f of d.toolCall.functionCalls) { let o; try { o = await this.na.narzedzie(f.name, f.args || {}); } catch (e) { console.warn(f.name, e); o = { blad: 'nie udało się' }; } R.push({ ...(f.id ? { id: f.id } : {}), name: f.name, response: { output: o ?? { ok: true } } }); } this.wyslij({ toolResponse: { functionResponses: R } }); }
    if (d.sessionResumptionUpdate?.resumable && d.sessionResumptionUpdate.newHandle) this.uchwyt = d.sessionResumptionUpdate.newHandle; if (d.goAway) { this.odejdz = true; const ms = (parseFloat(d.goAway.timeLeft) || 5) * 1000; setTimeout(() => this.przelacz(), Math.max(0, ms - 1500)); if (!this.mowi) this.przelacz(); }
  }
  async przelacz() { if (!this.odejdz || !this.chce) return; this.odejdz = false; try { await this.gniazdo(this.model, this.wariant); } catch { /* stare gniazdo samo się zamknie i wtedy ruszy wznowienie */ } }      // serwer kończy połączenie: nowe, zanim stare zniknie
  zapisz(kto, t) { const o = this.dziennik.at(-1); if (o && o[0] === kto) o[1] += t; else this.dziennik.push([kto, t]); if (this.dziennik.length > 60) this.dziennik.shift(); this.na.mowa(kto, t); }
  oproznij() { if (this.odejdz) this.przelacz(); if (this.kontekst) this.dopisz(this.kontekst); }
  wyslij(o) { if (this.zywy && this.g?.readyState === 1) { this.g.send(JSON.stringify(o)); return true; } return false; }
  dzwiek(i16) { if (this.zywy && this.g.bufferedAmount < 200000) this.wyslij({ realtimeInput: { audio: { data: b64(new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength)), mimeType: 'audio/pcm;rate=16000' } } }); }
  cisza() { this.wyslij({ realtimeInput: { audioStreamEnd: true } }); }
  // tekst, na który model ma odpowiedzieć
  tekst(t) { return stary(this.m) ? this.wyslij({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } }) : this.wyslij({ realtimeInput: { text: t } }); }
  // wiadomość bez odpowiedzi (gdzie jesteśmy, co widać); czeka na ciszę, bo przerwałaby wypowiedź
  dopisz(t) { this.kontekst = t; if (!this.zywy || this.mowi || t31(this.m)) return; if (this.wyslij({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: false } })) this.kontekst = null; }
  zamknij() { this.chce = false; this.zywy = false; const g = this.g; this.g = null; if (g) { g.onclose = g.onmessage = null; g.close(1000); } }
}
