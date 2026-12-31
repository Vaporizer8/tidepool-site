// Playing songs: near or far, left or right, one at a time or as a dawn chorus.
(() => {
const Song = globalThis.Song, A = globalThis.Air = {ctx: null, on: true}; let dry, wet, bufs = new WeakMap(), live = new Set();
A.start = () => { if (!A.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = A.ctx = new C(), master = c.createDynamicsCompressor(); A.master = c.createGain(); A.master.gain.value = .8; A.master.connect(master); master.connect(c.destination);
    dry = c.createGain(); dry.connect(A.master); // a wood answers late and dull: noise that dies away, duller as it goes
    const n = c.sampleRate * 1.7 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .55 - .47 * t; y += k * ((Math.random() * 2 - 1) - y); d[i] = i < 900 ? 0 : y * Math.exp(-5.2 * t) * .5; } }
    const v = c.createConvolver(); v.buffer = ir; wet = c.createGain(); wet.gain.value = .5; wet.connect(v); v.connect(A.master); }
  if (A.ctx.state === 'suspended') A.ctx.resume(); return A.ctx; };
const buffer = s => { let b = bufs.get(s); if (!b) { const d = Song.render(s, A.ctx.sampleRate); b = A.ctx.createBuffer(1, d.length, A.ctx.sampleRate); b.getChannelData(0).set(d); bufs.set(s, b); } return b; };
// far: 0 beside you, 1 at the other end of the wood. Resolves when the song is over, or at once if it was cut short.
A.play = (s, {pan = 0, far = 0, vol = 1, when = 0} = {}) => { const len = Song.length(s); let stop = () => {}; const p = new Promise(done => { let over = false; const fin = () => { if (!over) { over = true; live.delete(stop); done(); } }; const timer = setTimeout(fin, (when + len) * 1000);
    let g, src; if (A.on && A.start()) { const c = A.ctx, t = c.currentTime + when + .02; src = c.createBufferSource(); src.buffer = buffer(s); g = c.createGain(); g.gain.value = vol / (1 + (far * 4.2) ** 2); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 12000 / (1 + far * 2.2); const w = c.createGain(); w.gain.value = .35 + far * 2;
      let out = g; if (c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = Math.max(-.9, Math.min(.9, pan)); g.connect(q); out = q; } src.connect(lp); lp.connect(g); out.connect(dry); g.connect(w); w.connect(wet); src.start(t); }
    stop = () => { clearTimeout(timer); if (g) { g.gain.setTargetAtTime(0, A.ctx.currentTime, .02); try { src.stop(A.ctx.currentTime + .1); } catch (e) {} } fin(); }; live.add(stop); }); p.len = len; return p; };
A.hush = () => { for (const s of [...live]) s(); };

// ---- whistling into a microphone: follow the strongest pitch, cut it into notes
A.listen = async (secs, onpoint) => { const st = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}}); const c = A.start(), src = c.createMediaStreamSource(st), an = c.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0; src.connect(an);
  const f = new Float32Array(an.frequencyBinCount), bin = c.sampleRate / 1024, lo = Math.ceil(400 / bin), hi = Math.floor(4200 / bin), pts = []; let t0 = null; const began = performance.now();
  await new Promise(done => { const tick = () => { const now = performance.now(); an.getFloatFrequencyData(f); let m = lo, sum = 0; for (let i = lo; i < hi; i++) { sum += f[i]; if (f[i] > f[m]) m = i; } const mean = sum / (hi - lo);
      if (f[m] > -62 && f[m] - mean > 28) { const a = f[m - 1], b = f[m], d = f[m + 1], hz = (m + .5 * (a - d) / (a - 2 * b + d || 1)) * bin; t0 ??= now; pts.push({t: (now - t0) / 1000, hz}); onpoint(pts); }
      const el = t0 == null ? 0 : (now - t0) / 1000; if (el > secs || now - began > 9000 || (pts.length && el - pts.at(-1).t > 1.1)) done(); else setTimeout(tick, 6); }; tick(); });
  src.disconnect(); st.getTracks().forEach(t => t.stop()); return A.toLines(pts); };
A.toLines = pts => { if (pts.length < 4) return []; const up = Math.round(1 * (Song.pitch(3000) - pts.reduce((s, p) => s + Song.pitch(p.hz), 0) / pts.length) * 2) / 2; // whole octaves only
  const L = [[]]; let last = null; for (const q of pts) { const p = Song.pitch(q.hz) + up; if (last && (q.t - last.t > .036 || Math.abs(p - last.p) > .075)) L.push([]); L.at(-1).push(last = {t: q.t, p}); }
  return L.filter(l => l.length > 3 && l.at(-1).t - l[0].t > .04); };
})();
