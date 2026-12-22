/* Tutti i suoni sono generati dal browser: nessun file audio. */
(() => {
  'use strict';
  let ctx, uscita, vol = .5, tv = null; const attivi = {};
  const avvia = () => { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); uscita = ctx.createGain(); uscita.gain.value = vol; const c = ctx.createDynamicsCompressor(); uscita.connect(c).connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const canale = (g) => { const n = ctx.createGain(); n.gain.value = 0; n.gain.linearRampToValueAtTime(g, ctx.currentTime + .8); n.connect(uscita); return n; };
  const rumore = (sec, f) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let u = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; u = (u + .03 * w) / 1.02; d[i] = f(w, u, i / d.length); } const L = ctx.sampleRate * .2 | 0; for (let i = 0; i < L; i++) { const a = i / L; d[d.length - L + i] = d[d.length - L + i] * (1 - a) + d[i] * a; } const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = sec; s.start(); return s; };
  const nota = (dest, f, t, dur, g, tipo = 'triangle', taglio = 1100) => { const o = ctx.createOscillator(), e = ctx.createGain(), l = ctx.createBiquadFilter(); o.type = tipo; o.frequency.value = f; o.detune.value = Math.random() * 10 - 5; l.type = 'lowpass'; l.frequency.value = taglio; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .02); e.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(l).connect(e).connect(dest); o.start(t); o.stop(t + dur + .05); };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const TIPI = {
    lofi() {
      const u = canale(.55), acc = [[50, 57, 60, 64, 65], [43, 55, 59, 64, 65], [48, 55, 59, 62, 64], [45, 55, 60, 64, 67]], mel = [76, 74, 72, 69, 67, 72, 74, 79], S = 60 / 74 / 2; let passo = 0, t = ctx.currentTime + .1;
      const buf = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const colpo = (t, g, f, dur, tipo) => { const s = ctx.createBufferSource(), e = ctx.createGain(), l = ctx.createBiquadFilter(); s.buffer = buf; l.type = tipo; l.frequency.value = f; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(l).connect(e).connect(u); s.start(t); s.stop(t + dur); };
      const suona = () => { while (t < ctx.currentTime + 2.4) { const k = passo % 8, a = acc[(passo >> 3) % 4], sw = passo % 2 ? S * .16 : 0; if (k === 0 || k === 5) a.slice(1).forEach((m, i) => nota(u, hz(m), t + sw + i * .012, k ? 1 : 2.2, k ? .05 : .085)); if (k === 0 || k === 3) nota(u, hz(a[0] - 12), t + sw, 1, .24, 'sine', 400); if (k === 0 || k === 5) { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(120, t + sw); o.frequency.exponentialRampToValueAtTime(42, t + sw + .12); e.gain.setValueAtTime(.4, t + sw); e.gain.exponentialRampToValueAtTime(.001, t + sw + .24); o.connect(e).connect(u); o.start(t + sw); o.stop(t + sw + .3); } if (k === 2 || k === 6) colpo(t + sw, .13, 1700, .15, 'bandpass'); colpo(t + sw, passo % 2 ? .025 : .045, 7000, .05, 'highpass'); if ((passo * 7) % 5 === 1 && (passo >> 4) % 2) nota(u, hz(mel[(passo * 3) % 8]), t + sw, .9, .06, 'sine', 2200); passo++; t += S; } };
      suona(); const id = setInterval(suona, 400); return { u, stop: () => clearInterval(id) };
    },
    pioggia() { const u = canale(.8), s = rumore(5, (w, b) => b * 1.7 + w * .045 + (Math.random() > .9996 ? w * .25 : 0)); s.connect(u); return { u, stop: () => s.stop() }; },
    vento() { const u = canale(.8), s = rumore(8, (w, b, x) => b * 3 * (.55 + .45 * Math.sin(x * Math.PI * 4))), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; s.connect(f).connect(u); return { u, stop: () => s.stop() }; },
    vinile() { const u = canale(.7), s = rumore(6, (w) => w * .009 + (Math.random() > .99985 ? w * .7 : 0)); s.connect(u); return { u, stop: () => s.stop() }; }
  };
  window.Suoni = {
    attivi, nomi: { lofi: 'Lo-fi', pioggia: 'Pioggia', vento: 'Vento', vinile: 'Vinile' },
    cambia(k, si = !attivi[k]) { if (si === !!attivi[k]) return; if (si) { avvia(); attivi[k] = TIPI[k](); } else { const a = attivi[k]; delete attivi[k]; a.u.gain.cancelScheduledValues(0); a.u.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => { a.stop(); a.u.disconnect(); }, 900); } },
    volume(v) { vol = v; if (uscita) uscita.gain.setTargetAtTime(v, ctx.currentTime, .05); },
    campana(su) { try { avvia(); (su ? [72, 76, 79, 84] : [79, 76, 72]).forEach((m, i) => { nota(uscita, hz(m), ctx.currentTime + i * .16, 1.6, .28, 'sine', 4000); nota(uscita, hz(m + 12), ctx.currentTime + i * .16, .9, .07, 'sine', 6000); }); } catch (e) { /* audio non disponibile */ } },
    // effetti brevi degli oggetti della stanza
    note(elenco, passo = .09, g = .16, tipo = 'sine') { try { avvia(); elenco.forEach((m, i) => nota(uscita, hz(m), ctx.currentTime + i * passo, .5, g, tipo, 3000)); } catch (e) { /* audio non disponibile */ } },
    soffio(sec, taglio, g) { try { avvia(); const s = rumore(sec + .25, (w, b, x) => w * Math.sin(Math.min(1, x) * Math.PI)), f = ctx.createBiquadFilter(), e = ctx.createGain(); s.loop = false; f.type = 'lowpass'; f.frequency.value = taglio; e.gain.value = g; s.connect(f).connect(e).connect(uscita); } catch (e) { /* audio non disponibile */ } },
    // tv senza segnale: fruscio continuo, ronzio di rete e qualche scarica
    fruscio(si) {
      try {
        if (!si) { if (tv) { const a = tv; tv = null; a.u.gain.cancelScheduledValues(0); a.u.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => { a.s.stop(); a.o.stop(); a.u.disconnect(); }, 400); } return; }
        if (tv) return; avvia(); const u = ctx.createGain(); u.gain.value = 0; u.gain.linearRampToValueAtTime(.5, ctx.currentTime + .15); u.connect(uscita);
        const s = rumore(4, (w, b, x) => w * (.13 + .04 * Math.sin(x * 6.283 * 3)) + (Math.random() > .9995 ? w * .6 : 0)), alto = ctx.createBiquadFilter(), basso = ctx.createBiquadFilter(), o = ctx.createOscillator(), g = ctx.createGain();
        alto.type = 'highpass'; alto.frequency.value = 500; basso.type = 'lowpass'; basso.frequency.value = 5200; s.connect(alto).connect(basso).connect(u); o.type = 'sawtooth'; o.frequency.value = 100; g.gain.value = .02; o.connect(g).connect(u); o.start(); tv = { u, s, o };
      } catch (e) { /* audio non disponibile */ }
    },
    // fusa a colpetti che seguono il respiro
    fusa() {
      try {
        avvia();
        const S = 3.6, sr = ctx.sampleRate, buf = ctx.createBuffer(1, sr * S, sr), x = buf.getChannelData(0); let fase = 0, bas = 0;
        for (let i = 0; i < x.length; i++) { const u = i / sr, dentro = u % 1.8 < .85, hzF = dentro ? 27 : 23; fase = (fase + hzF / sr) % 1; const r = u % 1.8, resp = dentro ? Math.sin(r / .85 * Math.PI) : .75 * Math.sin((r - .85) / .95 * Math.PI), col = Math.exp(-fase * 9); bas += .12 * ((Math.random() * 2 - 1) - bas); x[i] = resp * col * (Math.sin(fase / hzF * 6.283 * 145) * .55 + bas * 1.5) * Math.min(1, (S - u) * 3); }
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 700; v.gain.value = .5; s.connect(f).connect(v).connect(uscita); s.start();
      } catch (e) { /* audio non disponibile */ }
    }
  };
})();
