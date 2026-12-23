// Ground: the instruments. No samples: every sound is built here from oscillators,
// filtered noise and plucked-string loops, so the same code runs live and offline.
(function (root) {
  'use strict';
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function makeSynth(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain(); master.gain.value = 0.62;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    master.connect(comp); comp.connect(ctx.destination);

    // A small hall: decaying stereo noise, slightly darker as it fades.
    const verb = ctx.createConvolver();
    const len = Math.floor(sr * 2.6), ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr, k = 0.25 + 0.7 * Math.exp(-t * 1.5);
        lp = lp + k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.exp(-t * 2.6) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      }
    }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    verb.connect(wet); wet.connect(master);

    // One bus per instrument, so each can be muted, each with its own reverb send.
    const SEND = { pizz: 0.35, bass: 0.35, cello: 0.5, pad: 0.6, flute: 0.55, clarinet: 0.5, harp: 0.6, celesta: 0.7 };
    const LEVEL = { pizz: 1.5, bass: 0.5, cello: 0.45, pad: 0.16, flute: 0.25, clarinet: 0.25, harp: 0.6, celesta: 0.32 };
    const buses = {};
    Object.keys(SEND).forEach(k => {
      const g = ctx.createGain(); g.gain.value = 1;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const PAN = { pizz: -0.1, bass: -0.1, cello: -0.3, pad: 0, flute: 0.25, clarinet: -0.25, harp: 0.35, celesta: 0.2 };
      if (pan) { pan.pan.value = PAN[k]; g.connect(pan); pan.connect(master); } else g.connect(master);
      const s = ctx.createGain(); s.gain.value = SEND[k]; g.connect(s); s.connect(verb);
      buses[k] = g;
    });

    // Plucked strings: Karplus–Strong, computed once per pitch and kept.
    // The loop length is a whole number of samples; playbackRate corrects the tuning.
    const plucks = {};
    function pluck(kind, m) {
      const key = kind + m; if (plucks[key]) return plucks[key];
      const f = hz(m), N = Math.max(8, Math.round(sr / f));
      const T60 = kind === 'harp' ? 2.8 - (m - 50) * 0.03 : 1.6 - (m - 40) * 0.02;
      const secs = Math.min(4, T60 + 0.2), L = Math.floor(sr * secs);
      const buf = ctx.createBuffer(1, L, sr), y = buf.getChannelData(0);
      // excitation: noise, smoothed more for a soft finger (pizz) than a harp nail
      const ex = new Float32Array(N); for (let i = 0; i < N; i++) ex[i] = Math.random() * 2 - 1;
      const passes = kind === 'harp' ? 1 : 4;
      for (let p = 0; p < passes; p++) for (let i = 1; i < N; i++) ex[i] = 0.5 * (ex[i] + ex[i - 1]);
      let mean = 0; for (let i = 0; i < N; i++) mean += ex[i] / N;
      for (let i = 0; i < N; i++) y[i] = ex[i] - mean;
      const r = Math.pow(10, -3 / (Math.max(0.4, T60) * (sr / N)));
      const bright = kind === 'harp' ? 0.5 : 0.5;
      for (let i = N; i < L; i++) y[i] = r * (bright * y[i - N] + (1 - bright) * y[i - N - 1 < 0 ? 0 : i - N - 1]);
      let peak = 0; for (let i = 0; i < L; i++) peak = Math.max(peak, Math.abs(y[i]));
      for (let i = 0; i < L; i++) y[i] /= peak || 1;
      // the two-point average delays the loop by half a sample, so the period is N + 0.5
      return (plucks[key] = { buf, rate: f * (N + 0.5) / sr, secs });
    }

    const WAVES = {};
    function wave(name, amps) {
      if (WAVES[name]) return WAVES[name];
      const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1);
      amps.forEach((a, i) => { im[i + 1] = a; });
      return (WAVES[name] = ctx.createPeriodicWave(re, im));
    }

    // env: attack to `g`, hold until `t1`, release over `rel`
    function env(t0, t1, g, att, rel) {
      const a = ctx.createGain(); a.gain.setValueAtTime(0, t0);
      a.gain.linearRampToValueAtTime(g, t0 + att);
      a.gain.setValueAtTime(g, Math.max(t0 + att, t1));
      a.gain.setTargetAtTime(0, Math.max(t0 + att, t1), rel / 3);
      return a;
    }
    function vibrato(osc, t0, f, depth, delay, rate) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = rate; lg.gain.setValueAtTime(0, t0);
      lg.gain.linearRampToValueAtTime(f * depth, t0 + delay + 0.4);
      lfo.connect(lg); lg.connect(osc.frequency); return lfo;
    }

    // Start one note. t0 and dur in seconds; returns the nodes so they can be stopped.
    function note(inst, m, t0, dur, gain) {
      const out = buses[inst]; const f = hz(m); const g = gain * LEVEL[inst];
      const nodes = [];
      const start = (n, a, b) => { n.start(a); n.stop(b); n.onended = () => { n._done = true; }; nodes.push(n); };
      if (inst === 'pizz' || inst === 'harp') {
        const p = pluck(inst, m), src = ctx.createBufferSource();
        src.buffer = p.buf; src.playbackRate.value = p.rate;
        const end = t0 + Math.min(p.secs / p.rate, dur + (inst === 'harp' ? 2.5 : 0.8));
        const e = env(t0, end - 0.15, g, 0.002, 0.15);
        src.connect(e); e.connect(out); start(src, t0, end + 0.3);
      } else if (inst === 'celesta') {
        const end = t0 + Math.max(dur, 1.2) + 2;
        [[1, 1, 2.2], [4, 0.25, 0.35], [2.01, 0.12, 0.9]].forEach(([k, a, tau]) => {
          const o = ctx.createOscillator(); o.frequency.value = f * k;
          const e = ctx.createGain(); e.gain.setValueAtTime(0, t0);
          e.gain.linearRampToValueAtTime(g * a, t0 + 0.004);
          e.gain.setTargetAtTime(0, t0 + 0.004, tau);
          o.connect(e); e.connect(out); start(o, t0, end);
        });
      } else if (inst === 'pad') {
        const end = t0 + dur;
        const e = env(t0, end, g, 0.5, 1.2);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.4;
        [-7, 7].forEach(c => {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c;
          o.connect(lp); start(o, t0, end + 1.6);
        });
        lp.connect(e); e.connect(out);
      } else if (inst === 'bass' || inst === 'cello') {
        const end = t0 + dur - 0.03;
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.min(2400, f * 3), t0);
        lp.frequency.linearRampToValueAtTime(Math.min(3000, f * 6), t0 + 0.15);
        lp.Q.value = 0.8;
        const e = env(t0, end, g, inst === 'bass' ? 0.09 : 0.12, 0.25);
        o.connect(lp); lp.connect(e); e.connect(out);
        const v = vibrato(o, t0, f, 0.004, 0.25, 5.1); start(o, t0, end + 0.5); start(v, t0, end + 0.5);
      } else if (inst === 'flute' || inst === 'clarinet') {
        const end = t0 + dur - 0.02;
        const o = ctx.createOscillator();
        o.setPeriodicWave(inst === 'flute' ? wave('flute', [1, 0.22, 0.07, 0.03]) : wave('clar', [1, 0.04, 0.45, 0.03, 0.26, 0.02, 0.12, 0.01, 0.06]));
        o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = inst === 'flute' ? 5000 : 2600;
        const e = env(t0, end, g, inst === 'flute' ? 0.07 : 0.05, 0.12);
        o.connect(lp); lp.connect(e); e.connect(out);
        const v = vibrato(o, t0, f, inst === 'flute' ? 0.005 : 0.002, 0.2, 5.4);
        start(o, t0, end + 0.3); start(v, t0, end + 0.3);
        if (inst === 'flute') { // a breath of noise at the start
          const nb = ctx.createBuffer(1, Math.floor(sr * 0.12), sr), d = nb.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
          const ns = ctx.createBufferSource(); ns.buffer = nb;
          const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
          const ng = ctx.createGain(); ng.gain.value = g * 0.25;
          ns.connect(bp); bp.connect(ng); ng.connect(out); start(ns, t0, t0 + 0.12);
        }
      }
      return nodes;
    }

    return { note, buses, master, ctx };
  }

  root.GROUND_SYNTH = { makeSynth, hz };
})(this);
