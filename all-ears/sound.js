// sound.js: every drum in the circle, worked out sample by sample (runs in Node too). Skins are sums of the
// ways a round membrane can ring, with a pitch that sags after the stroke; bell and jingles are clashing partials.
(function (root) {
  'use strict';
  const SKIN = [[1, 1, 1], [1.593, .55, .62], [2.136, .3, .42], [2.296, .22, .4], [2.653, .16, .3], [2.918, .1, .26], [3.6, .07, .2]];
  function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; }; }
  // band-limited noise burst added to d: lo/hi in Hz, attack and decay in seconds
  function hiss(d, sr, r, o) {
    const a = Math.exp(-2 * Math.PI * o.hi / sr), b = Math.exp(-2 * Math.PI * o.lo / sr), s = Math.floor((o.at || 0) * sr);
    let x = 0, x2 = 0, y = 0;
    for (let i = s; i < d.length; i++) {
      const t = (i - s) / sr, e = (t < o.up ? t / o.up : Math.exp(-(t - o.up) / o.fall)); if (t > o.up && e < 1e-4) break;
      x = a * x + (1 - a) * r(); x2 = a * x2 + (1 - a) * x; y = b * y + (1 - b) * x2; d[i] += o.v * (x2 - y) * e;
    }
  }
  function skin(d, sr, r, f, fall, sag, bright, v = 1) {
    for (const [m, g, q] of SKIN) {
      let ph = 0; const amp = v * g * (m === 1 ? 1 : bright) * (1 + .15 * r()), tau = fall * q, fm = f * m * (1 + .004 * r());
      for (let i = 0; i < d.length; i++) { const t = i / sr, e = Math.exp(-t / tau); if (e < 1e-4) break; ph += 2 * Math.PI * fm * (1 + sag * Math.exp(-t / .028)) / sr; d[i] += amp * Math.min(1, t / .0012) * e * Math.sin(ph); }
    }
  }
  function metal(d, sr, r, fs, fall, v) {
    for (const [f, g, q] of fs) { const w = 2 * Math.PI * f * (1 + .001 * r()) / sr, ph = r() * 3; for (let i = 0; i < d.length; i++) { const e = Math.exp(-i / sr / (fall * q)); if (e < 1e-4) break; d[i] += v * g * Math.min(1, i / sr / .0008) * e * Math.sin(w * i + ph); } }
  }
  const V = {
    deep: [1.3, .95, (d, s, r) => { skin(d, s, r, 68, .4, .5, .95); hiss(d, s, r, { lo: 200, hi: 1500, up: .001, fall: .014, v: 2.4 }); }],
    mid: [.8, .72, (d, s, r) => { skin(d, s, r, 118, .24, .22, .75); hiss(d, s, r, { lo: 300, hi: 2600, up: .001, fall: .01, v: 1.1 }); }],
    hand: [.5, .55, (d, s, r) => { skin(d, s, r, 226, .15, .1, .9); hiss(d, s, r, { lo: 700, hi: 4500, up: .0008, fall: .012, v: 1.5 }); }],
    slap: [.35, .6, (d, s, r) => { skin(d, s, r, 342, .055, .06, 1.6, .7); hiss(d, s, r, { lo: 1300, hi: 7000, up: .0006, fall: .022, v: 3.4 }); }],
    bell: [.9, .3, (d, s, r) => metal(d, s, r, [[803, 1, 1], [1187, .8, .8], [2140, .4, .45], [2981, .3, .3], [4417, .2, .18]], .19, 1)],
    wood: [.2, .54, (d, s, r) => { metal(d, s, r, [[1080, 1, 1], [2790, .45, .5], [4300, .15, .3]], .026, 1); hiss(d, s, r, { lo: 900, hi: 6000, up: .0005, fall: .004, v: 1 }); }],
    clap: [.4, .62, (d, s, r) => { for (const [at, v] of [[0, 1], [.009, .8], [.021, 1.1]]) hiss(d, s, r, { at: at * (1 + .2 * r()), lo: 700, hi: 2600, up: .0008, fall: at > .02 ? .055 : .006, v: 3 * v }); }],
    shaker: [.16, .33, (d, s, r) => { hiss(d, s, r, { lo: 4500, hi: 11000, up: .022, fall: .024, v: 3 }); }],
    jingle: [.45, .36, (d, s, r) => { hiss(d, s, r, { lo: 5000, hi: 12000, up: .002, fall: .03, v: 1.6 }); metal(d, s, r, [[5230, .3, 1], [6410, .34, .9], [7830, .28, .8], [9120, .2, .6]], .1, .6); }],
    // the visitor's drum: the middle booms, the edge cracks
    mine: [1, .95, (d, s, r) => { skin(d, s, r, 88, .3, .35, .7); hiss(d, s, r, { lo: 250, hi: 3000, up: .0008, fall: .012, v: 1.8 }); }],
    edge: [.5, .8, (d, s, r) => { skin(d, s, r, 262, .11, .08, 1.3, .8); hiss(d, s, r, { lo: 900, hi: 6500, up: .0006, fall: .018, v: 2.8 }); }]
  };
  function make(name, sr, take = 0) {
    const [len, peak, fn] = V[name], d = new Float32Array(Math.ceil(len * sr)); fn(d, sr, rng(take * 977 + name.length * 31 + 7));
    let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const fade = Math.floor(.01 * sr);
    for (let i = 0; i < d.length; i++) d[i] *= peak / m * Math.min(1, (d.length - i) / fade);
    return d;
  }
  // a dry outdoor space: a few scattered echoes that die within half a second
  function space(sr) { const n = Math.floor(.55 * sr), out = [new Float32Array(n), new Float32Array(n)]; out.forEach((d, c) => { const r = rng(5 + c); let y = 0; for (let i = 0; i < n; i++) { y += .35 * (r() - y); d[i] = i < .009 * sr ? 0 : y * Math.exp(-i / sr / .1); } }); return out; }

  const SR = 44100, raw = {};
  const take = (name, k) => raw[name + k] || (raw[name + k] = make(name, SR, k));
  function warm() { for (const n of Object.keys(V)) for (let k = 0; k < 3; k++) take(n, k); }

  class Kit {
    constructor(ctx, out) {
      this.ctx = ctx; this.b = {};
      const comp = this.comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .16;
      this.bus = ctx.createGain(); this.bus.gain.value = .92; this.bus.connect(comp); comp.connect(out || ctx.destination);
      const ir = ctx.createBuffer(2, Math.floor(.55 * ctx.sampleRate), ctx.sampleRate); space(ctx.sampleRate).forEach((d, c) => ir.copyToChannel(d, c));
      const cv = ctx.createConvolver(); cv.buffer = ir; this.wet = ctx.createGain(); this.wet.gain.value = .2; this.wet.connect(cv); cv.connect(this.bus);
      this.ch = []; this.turn = 0;
    }
    buf(name) {
      return this.b[name] || (this.b[name] = [0, 1, 2].map(k => { const d = take(name, k), b = this.ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }));
    }
    // one channel per seat: pan and dullness follow where the player sits. dist in metres
    place(i, pan, dist) {
      const c = this.ctx; let h = this.ch[i];
      if (!h) { h = this.ch[i] = { g: c.createGain(), lp: c.createBiquadFilter(), pan: c.createStereoPanner ? c.createStereoPanner() : null }; h.lp.type = 'lowpass'; h.g.connect(h.lp); const last = h.pan ? h.lp.connect(h.pan) : h.lp; last.connect(this.bus); last.connect(this.wet); }
      h.g.gain.value = 1 / (1 + dist / 45); h.lp.frequency.value = 16000 / (1 + dist / 35); if (h.pan) h.pan.pan.value = pan;
    }
    hit(name, t, v, i) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), set = this.buf(name);
      s.buffer = set[this.turn++ % 3]; s.playbackRate.value = 1 + .012 * Math.sin(this.turn * 2.4); g.gain.value = Math.pow(v, 1.4);
      s.connect(g); g.connect(this.ch[i] ? this.ch[i].g : this.bus); s.start(Math.max(t, this.ctx.currentTime)); return s;
    }
  }
  root.Sound = { make, warm, Kit, names: Object.keys(V) };
  if (typeof module !== 'undefined') module.exports = root.Sound;
})(typeof window !== 'undefined' ? window : globalThis);
