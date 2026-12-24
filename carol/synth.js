// Old news: the instruments, all built here from oscillators, noise and plucked-string loops.
// The same code runs live and into an OfflineAudioContext (for "Save as WAV" and for the checks).
(function (root) {
  'use strict';
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const LEVEL = { voice: 0.42, drone: 0.15, pipe: 0.17, organ: 0.2, recorder: 0.26, lute: 0.8, reed: 0.3, viol: 0.21, brass: 0.17, tuba: 0.26, box: 0.34, harp: 0.6, bell: 0.3, tabor: 0.55, boom: 0.6 };
  const SEND = { voice: 0.6, drone: 0.4, pipe: 0.35, organ: 0.55, recorder: 0.5, lute: 0.4, reed: 0.45, viol: 0.5, brass: 0.3, tuba: 0.25, box: 0.6, harp: 0.6, bell: 0.7, tabor: 0.35, boom: 0.25 };
  const PAN = { voice: 0, drone: -0.15, pipe: 0.15, organ: 0, recorder: 0.3, lute: 0, reed: -0.3, viol: 0, brass: 0.15, tuba: -0.2, box: 0, harp: 0, bell: 0.2, tabor: -0.25, boom: -0.1 };

  function makeSynth(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -8; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    // a stone room: noise that dies away in about three seconds and darkens as it goes
    const verb = ctx.createConvolver(), len = Math.floor(sr * 3), ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / sr; lp += (0.15 + 0.6 * Math.exp(-t * 2)) * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.exp(-t * 2.3) * Math.min(1, t / 0.015); }
    }
    verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.38; verb.connect(wet); wet.connect(master);
    const buses = {};
    Object.keys(LEVEL).forEach(k => {
      const g = ctx.createGain(), s = ctx.createGain(); s.gain.value = SEND[k]; g.connect(s); s.connect(verb);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = PAN[k]; g.connect(p); p.connect(master); } else g.connect(master);
      buses[k] = g;
    });

    const noise = ctx.createBuffer(1, sr, sr); { const d = noise.getChannelData(0); for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1; }
    const waves = {};
    const wave = (n, a) => waves[n] || (waves[n] = ctx.createPeriodicWave(new Float32Array(a.length + 1), Float32Array.from([0, ...a])));
    const SPECTRA = {
      organ: [1, 0.55, 0.12, 0.3, 0.03, 0.08, 0.02, 0.1],                 // an 8', a 4' and a little 2'
      recorder: [1, 0.06, 0.16, 0.02, 0.03],
      reed: [1, 0.75, 0.6, 0.5, 0.36, 0.26, 0.2, 0.14, 0.1, 0.06],
      pipe: [0.5, 0.8, 1, 0.8, 0.5, 0.45, 0.3, 0.2, 0.15, 0.1, 0.07]
    };
    // Karplus–Strong strings, computed once per pitch
    const plucks = {};
    function pluck(kind, m) {
      const key = kind + m; if (plucks[key]) return plucks[key];
      const f = hz(m), P = Math.max(8, Math.round(sr / f)), T60 = kind === 'harp' ? 3.2 : 2.2, L = Math.floor(sr * T60);
      const buf = ctx.createBuffer(1, L, sr), y = buf.getChannelData(0), ex = new Float32Array(P);
      for (let i = 0; i < P; i++) ex[i] = Math.random() * 2 - 1;
      for (let p = 0; p < (kind === 'harp' ? 4 : 2); p++) for (let i = 0; i < P; i++) ex[i] = 0.5 * (ex[i] + ex[(i + P - 1) % P]);
      const at = Math.round(P * (kind === 'harp' ? 0.5 : 0.2)); let mean = 0; // where along the string it is plucked
      for (let i = 0; i < P; i++) { y[i] = ex[i] - 0.8 * ex[(i + at) % P]; mean += y[i] / P; }
      for (let i = 0; i < P; i++) y[i] -= mean;
      const r = Math.pow(10, -3 / (T60 * f));
      for (let i = P; i < L; i++) y[i] = r * 0.5 * (y[i - P] + y[Math.max(0, i - P - 1)]);
      let pk = 0; for (let i = 0; i < L; i++) pk = Math.max(pk, Math.abs(y[i])); for (let i = 0; i < L; i++) y[i] /= pk || 1;
      return (plucks[key] = { buf, rate: f * (P + 0.5) / sr, secs: T60 }); // the averaging delays the loop by half a sample
    }
    function env(t0, t1, g, att, rel) {
      const a = ctx.createGain(), top = Math.max(t0 + att, t1); a.gain.setValueAtTime(0, t0); a.gain.linearRampToValueAtTime(g, t0 + att);
      a.gain.setValueAtTime(g, top); a.gain.setTargetAtTime(0, top, rel / 4); return a;
    }

    // start one note; t0 and dur in seconds. Returns its sources so they can be stopped.
    function note(inst, m, t0, dur, gain) {
      const out = buses[inst], f = hz(m), g = gain * LEVEL[inst], nodes = [];
      const go = (n, a, b) => { n.start(a); n.stop(b); n.onended = () => { n._done = true; }; nodes.push(n); };
      const osc = (type, freq) => { const o = ctx.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = freq; return o; };
      const vib = (o, depth, delay, rate, end) => { const l = osc('sine', rate), a = ctx.createGain(); a.gain.setValueAtTime(0, t0); a.gain.setValueAtTime(0, t0 + delay); a.gain.linearRampToValueAtTime(f * depth, t0 + delay + 0.35); l.connect(a); a.connect(o.frequency); go(l, t0, end); };
      const filt = (type, freq, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; return b; };
      if (inst === 'lute' || inst === 'harp') {
        const p = pluck(inst, m), s = ctx.createBufferSource(); s.buffer = p.buf; s.playbackRate.value = p.rate;
        const end = t0 + Math.min(p.secs / p.rate - 0.1, dur + (inst === 'harp' ? 1.8 : 0.9));
        const e = env(t0, end - 0.25, g, 0.002, 0.3); s.connect(e); e.connect(out); go(s, t0, end + 0.1);
      } else if (inst === 'box' || inst === 'bell') {
        // a clamped steel tooth rings at 1, 6.27 and 17.5 times its note; a handbell is tuned to its note and the twelfth
        const parts = inst === 'box' ? [[1, 1, 1.1], [6.267, 0.16, 0.12], [17.55, 0.05, 0.03]] : [[1, 1, 1.3], [3, 0.3, 0.5], [5.4, 0.1, 0.12]];
        parts.forEach(([k, a, tau]) => { if (f * k > sr * 0.45) return; const o = osc('sine', f * k), e = ctx.createGain(), end = t0 + tau * 5;
          e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g * a, t0 + 0.003); e.gain.setTargetAtTime(0, t0 + 0.003, tau); o.connect(e); e.connect(out); go(o, t0, end); });
      } else if (inst === 'tabor' || inst === 'boom') {
        const low = inst === 'boom', o = osc('sine', low ? 95 : 190), e = ctx.createGain();
        o.frequency.setValueAtTime(low ? 95 : 190, t0); o.frequency.exponentialRampToValueAtTime(low ? 52 : 125, t0 + 0.08);
        e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g, t0 + 0.003); e.gain.setTargetAtTime(0, t0 + 0.003, low ? 0.12 : 0.07);
        o.connect(e); e.connect(out); go(o, t0, t0 + 0.7);
        const s = ctx.createBufferSource(), b = filt('bandpass', low ? 700 : 1500, 0.8), n = ctx.createGain(); s.buffer = noise;
        n.gain.setValueAtTime(g * 0.5, t0); n.gain.setTargetAtTime(0, t0, 0.022); s.connect(b); b.connect(n); n.connect(out); go(s, t0, t0 + 0.2);
      } else if (inst === 'voice') {
        // a buzz (the vocal folds) through three resonances (a mouth saying "ah")
        const end = t0 + dur - 0.03, o = osc('sawtooth', f), e = env(t0, end, g, 0.09, 0.22);
        [[720, 5, 1], [1180, 7, 0.55], [2700, 9, 0.22]].forEach(([c, q, a]) => { const b = filt('bandpass', c, q), k = ctx.createGain(); k.gain.value = a * 1.9; o.connect(b); b.connect(k); k.connect(e); });
        const body = filt('lowpass', f * 1.5, 0.5), bg = ctx.createGain(); bg.gain.value = 0.55; o.connect(body); body.connect(bg); bg.connect(e);
        e.connect(out); vib(o, 0.006, 0.3, 5.2, end + 0.4); go(o, t0, end + 0.4);
      } else if (inst === 'drone') {
        const end = t0 + dur, lp = filt('lowpass', 1300, 0.7), e = env(t0, end, g, 0.12, 0.4);
        [-5, 4].forEach(c => { const o = osc('sawtooth', f); o.detune.value = c; o.connect(lp); go(o, t0, end + 0.5); });
        lp.connect(e); e.connect(out);
      } else if (inst === 'viol') {
        const end = t0 + dur - 0.02, lp = filt('lowpass', 900 + f * 2, 0.6), e = env(t0, end, g, 0.16, 0.4);
        [-4, 5].forEach(c => { const o = osc('sawtooth', f); o.detune.value = c; o.connect(lp); if (c > 0) vib(o, 0.003, 0.4, 4.8, end + 0.5); go(o, t0, end + 0.5); });
        lp.connect(e); e.connect(out);
      } else if (inst === 'brass' || inst === 'tuba') {
        const end = t0 + Math.min(dur * 0.86, dur - 0.02), o = osc('sawtooth', f), lp = filt('lowpass', f, 0.9), top = inst === 'brass' ? f * 5 * Math.min(1.7, 0.6 + gain) : f * 4;
        lp.frequency.setValueAtTime(f * 1.2, t0); lp.frequency.linearRampToValueAtTime(top, t0 + 0.05); lp.frequency.setTargetAtTime(top * 0.65, t0 + 0.05, 0.12);
        const e = env(t0, end, g, 0.025, 0.1); o.connect(lp); lp.connect(e); e.connect(out); go(o, t0, end + 0.2);
      } else { // organ, recorder, reed, pipe
        const end = t0 + dur - (inst === 'organ' ? 0.035 : 0.02), o = osc(wave(inst, SPECTRA[inst]), f);
        const e = env(t0, end, g, inst === 'organ' ? 0.03 : 0.035, inst === 'organ' ? 0.14 : 0.1); let head = o;
        if (inst === 'pipe') { const b = filt('peaking', 1400, 1.2); b.gain.value = 8; o.connect(b); head = b; }
        head.connect(e); e.connect(out); if (inst === 'recorder') vib(o, 0.003, 0.35, 4.6, end + 0.25); go(o, t0, end + 0.25);
        if (inst === 'organ' || inst === 'recorder') { // the little cough of air as a pipe starts to speak
          const s = ctx.createBufferSource(), b = filt('bandpass', Math.min(f * 3, 6000), 3), n = ctx.createGain(); s.buffer = noise;
          n.gain.setValueAtTime(g * 0.35, t0); n.gain.setTargetAtTime(0, t0, 0.018); s.connect(b); b.connect(n); n.connect(out); go(s, t0, t0 + 0.12);
        }
      }
      return nodes;
    }
    return { note, buses, master, ctx };
  }
  root.CAROL_SYNTH = { makeSynth, hz, INSTRUMENTS: Object.keys(LEVEL) };
})(this);
