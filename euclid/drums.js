// drums.js: six small percussion voices built from oscillators and noise (Web Audio).
// Drums.play(ctx, out, name, time, gain) schedules one hit. Works with OfflineAudioContext too.
(function (root) {
  'use strict';
  const noiseCache = new WeakMap();
  function noise(ctx) {
    let b = noiseCache.get(ctx);
    if (!b) {
      b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = b.getChannelData(0);
      let seed = 12345;
      for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) >>> 0; d[i] = seed / 2147483648 - 1; }
      noiseCache.set(ctx, b);
    }
    const s = ctx.createBufferSource(); s.buffer = b; return s;
  }
  function env(ctx, t, peak, attack, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }
  function tone(ctx, out, t, type, f0, f1, sweep, peak, decay) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
    const g = env(ctx, t, peak, 0.002, decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.05);
  }
  function hiss(ctx, out, t, type, f, q, peak, decay, delay = 0) {
    const s = noise(ctx), fl = ctx.createBiquadFilter();
    fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = env(ctx, t + delay, peak, 0.001, decay);
    s.connect(fl).connect(g).connect(out);
    s.start(t + delay, Math.random() * 0.5); s.stop(t + delay + decay + 0.05);
  }
  const VOICES = {
    // a low drum: sine falling from 150 to 48 Hz, plus a click
    low: (ctx, out, t, v) => { tone(ctx, out, t, 'sine', 150, 48, 0.12, 0.9 * v, 0.42); hiss(ctx, out, t, 'lowpass', 3000, 0.7, 0.08 * v, 0.01); },
    // a hand drum (conga-ish): short pitched body with a slap
    tom: (ctx, out, t, v) => { tone(ctx, out, t, 'sine', 260, 190, 0.05, 0.6 * v, 0.28); hiss(ctx, out, t, 'bandpass', 1800, 1.2, 0.07 * v, 0.03); },
    // a clap: three quick noise bursts and a tail
    clap: (ctx, out, t, v) => { for (let i = 0; i < 3; i++) hiss(ctx, out, t, 'bandpass', 1100, 0.9, 1.3 * v, 0.012, i * 0.011); hiss(ctx, out, t, 'bandpass', 1100, 0.9, 0.9 * v, 0.16, 0.033); },
    // a bell (agogo/cowbell-ish): two inharmonic square partials through a bandpass
    bell: (ctx, out, t, v) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4; bp.connect(out);
      for (const f of [587, 845]) tone(ctx, bp, t, 'square', f, f, 0, 0.22 * v, 0.32);
    },
    // a wood block: a short high sine
    wood: (ctx, out, t, v) => { tone(ctx, out, t, 'sine', 1250, 1150, 0.02, 0.55 * v, 0.07); tone(ctx, out, t, 'triangle', 2650, 2650, 0, 0.08 * v, 0.03); },
    // a shaker: high-passed noise, slow attack
    shaker: (ctx, out, t, v) => {
      const s = noise(ctx), fl = ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 6500;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * v, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.12);
    }
  };
  const NAMES = { low: 'Low drum', tom: 'Hand drum', clap: 'Clap', bell: 'Bell', wood: 'Wood block', shaker: 'Shaker' };
  function play(ctx, out, name, t, v = 1) { (VOICES[name] || VOICES.wood)(ctx, out, Math.max(t, ctx.currentTime), v); }
  root.Drums = { play, NAMES };
})(typeof window !== 'undefined' ? window : globalThis);
