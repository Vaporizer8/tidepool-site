// Orrima: the radio itself. It keeps a few seconds of every station near the needle ready, mixes them the way a
// simple receiver would, and lets the static through wherever no station pushes it down.
(function (root) {
'use strict';
const A = root.OStations, O = root.Orrima, SR = 16000, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const BANDS = { mw: { lo: 520, hi: 1610, noise: .05, name: 'Medium wave' }, sw: { lo: 5950, hi: 6350, noise: .075, name: 'Short wave' } };
const REACH = 11; // kHz on either side of the needle that still gets through at all
const pass = d => 1 / (1 + Math.pow(Math.abs(d) / 5, 5)); // how much of a station d kHz away passes the filter
// The harbour and the pictures are sent on one sideband, without a carrier. To let the page shift their pitch when
// you're a little off, each sound also needs a copy with every tone turned a quarter wave.
let HT = null;
function hilbert(x) { if (!HT) { HT = []; for (let k = 1; k <= 47; k += 2) HT.push([k, 2 / (Math.PI * k) * (.54 + .46 * Math.cos(Math.PI * k / 48))]); } const n = x.length, y = new Float32Array(n); for (const [k, h] of HT) { for (let i = k; i < n; i++) y[i] += h * x[i - k]; for (let i = 0; i < n - k; i++) y[i] -= h * x[i + k]; } return y; }
function compute(part, usb) { const x = A.sound(part); return usb ? [x, hilbert(x)] : [x]; }

// how well each station comes in at this moment, 0..1
function strength(st, ms) { const alt = O.sky(ms).alt, night = clamp((4 - alt) / 10, 0, 1), base = st.day + (st.night - st.day) * night, slow = O.smooth('fade' + st.id, ms / 9000), quick = O.smooth('flut' + st.id, ms / 1700), deep = st.fade * (.35 + .65 * night); let s = base * (1 - deep * (.75 * slow + .25 * quick)); if (st.id === 'boat' && s) s *= .82 + .18 * Math.sin(ms / 1900); return s; }
const place = (st, ms) => st.f + (st.drift ? st.drift * (O.smooth('drift' + st.id, ms / 70e3) - .5) * 2 : 0);

class Receiver {
  constructor() { this.band = 'mw'; this.f = 648; this.shift = 0; this.on = false; this.volume = .8; this.ch = {}; this.jobs = new Map(); this.queue = []; this.nid = 1; this.q = 0; this.best = null; this.cache = new Map(); }
  now() { return this.ctx && this.on ? this.base + this.ctx.currentTime * 1000 : Date.now() + this.shift; }
  sync() { this.base = Date.now() + this.shift - this.ctx.currentTime * 1000; for (const k in this.ch) this.drop(k); }
  setShift(ms) { this.shift = ms; if (this.ctx) this.sync(); }
  async power(on) {
    if (on && !this.ctx) this.build(); if (!this.ctx) return; this.on = on; if (on) { await this.ctx.resume(); this.sync(); this.out.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .25); this.timer = this.timer || setInterval(() => this.tick(), 90); this.tick(); }
    else { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, .06); clearInterval(this.timer); this.timer = null; for (const k in this.ch) this.drop(k); setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 350); }
  }
  setVolume(v) { this.volume = v; if (this.on) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .04); }
  build() {
    const C = this.ctx = new (root.AudioContext || root.webkitAudioContext)(), filt = (type, f, q, g) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (g != null) b.gain.value = g; return b; };
    this.mix = C.createGain(); const hp = filt('highpass', 120, .6), lp = this.tone = filt('lowpass', 4300, .5), lp2 = filt('lowpass', 5200, .7), body = filt('peaking', 320, .8, 2.5), pres = filt('peaking', 2300, .9, 2), comp = C.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .2;
    this.out = C.createGain(); this.out.gain.value = 0; this.mix.connect(lp); lp.connect(lp2); lp2.connect(hp); hp.connect(body); body.connect(pres); pres.connect(comp); comp.connect(this.out); this.out.connect(C.destination); this.tap = lp2;
    // static: a steady hiss, and crackles from lightning a long way off
    const mk = (sec, fn) => { const b = C.createBuffer(1, SR * sec, SR), d = b.getChannelData(0); fn(d); const s = C.createBufferSource(); s.buffer = b; s.loop = true; const g = C.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.mix); s.start(); return g; };
    let p = 0; this.hiss = mk(7, d => { for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p += (w - p) * .35; d[i] = (w * .35 + p * .8) * .5; } });
    this.crack = mk(13, d => { let e = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < .00022) e = Math.pow(Math.random(), 2) * 1.6; if (e > .25 && e < 1 && Math.random() < .004) e *= 1.35; e *= .9985; d[i] = (Math.random() * 2 - 1) * e; } });
    this.whistle = C.createOscillator(); this.whistle.frequency.value = 1000; this.wg = C.createGain(); this.wg.gain.value = 0; this.whistle.connect(this.wg); this.wg.connect(this.mix); this.whistle.start();
    try { this.worker = new Worker('worker.js'); this.worker.onmessage = e => this.done(e.data.id, e.data.b); this.worker.onerror = e => { if (e.preventDefault) e.preventDefault(); this.noWorker(); }; } catch (e) { this.worker = null; }
  }
  noWorker() { if (!this.worker) return; this.worker = null; for (const [id, j] of this.jobs) this.queue.push([id, j]); this.pump(); }
  // ---- stations near the needle ----
  open(st) {
    const C = this.ctx, g = C.createGain(); g.gain.value = 0; const c = { st, g, playing: new Map() };
    if (st.usb) { // turn the pitch by the distance to the right spot: I cos - Q sin
      const sp = C.createChannelSplitter(2), a = C.createGain(), b = C.createGain(), neg = C.createGain(), wave = (re, im) => C.createPeriodicWave(Float32Array.from([0, re]), Float32Array.from([0, im]), { disableNormalization: true }); a.gain.value = 0; b.gain.value = 0; neg.gain.value = -1;
      c.inp = C.createGain(); c.inp.channelCount = 2; c.inp.channelCountMode = 'explicit'; c.inp.channelInterpretation = 'discrete'; c.inp.connect(sp); sp.connect(a, 0); sp.connect(b, 1); c.o1 = C.createOscillator(); c.o1.setPeriodicWave(wave(1, 0)); c.o2 = C.createOscillator(); c.o2.setPeriodicWave(wave(0, 1)); c.o1.connect(a.gain); c.o2.connect(b.gain); const t = C.currentTime + .02; c.o1.frequency.value = c.o2.frequency.value = 0; c.o1.start(t); c.o2.start(t); a.connect(g); b.connect(neg); neg.connect(g);
    } else { c.shelf = C.createBiquadFilter(); c.shelf.type = 'lowshelf'; c.shelf.frequency.value = 900; c.inp = c.shelf; c.shelf.connect(g); }
    g.connect(this.mix); return this.ch[st.id] = c;
  }
  drop(id) { const c = this.ch[id]; if (!c) return; delete this.ch[id]; const t = this.ctx.currentTime; c.g.gain.setTargetAtTime(0, t, .02); for (const [, s] of c.playing) if (s && s.stop) try { s.stop(t + .15); } catch (e) {} setTimeout(() => { c.g.disconnect(); if (c.o1) { c.o1.stop(); c.o2.stop(); } }, 300); for (const [k, j] of this.jobs) if (j.id === id) j.dead = true; }
  want(c, prog, part) {
    const key = part.key, hit = this.cache.get(key); c.playing.set(key, null); if (hit) { this.start(c, prog, part, hit); return; }
    const id = this.nid++, j = { id: c.st.id, c, prog, part, usb: !!c.st.usb }; this.jobs.set(id, j); if (this.worker) this.worker.postMessage({ id, part, usb: j.usb }); else { this.queue.push([id, j]); this.pump(); }
  }
  pump() { if (this.pumping) return; this.pumping = true; const go = () => { this.queue.sort((a, b) => a[1].prog.t0 + a[1].part.t * 1000 - b[1].prog.t0 - b[1].part.t * 1000); const x = this.queue.shift(); if (!x) { this.pumping = false; return; } if (!x[1].dead) this.done(x[0], compute(x[1].part, x[1].usb)); else this.jobs.delete(x[0]); setTimeout(go, 12); }; setTimeout(go, 0); }
  done(id, b) { const j = this.jobs.get(id); if (!j) return; this.jobs.delete(id); const buf = this.ctx.createBuffer(b.length, b[0].length, SR); b.forEach((x, i) => buf.copyToChannel(x, i)); this.cache.set(j.part.key, buf); if (this.cache.size > 70) this.cache.delete(this.cache.keys().next().value); if (!j.dead && this.ch[j.id] === j.c) this.start(j.c, j.prog, j.part, buf); }
  start(c, prog, part, buf) {
    const C = this.ctx, at = (prog.t0 + part.t * 1000 - this.base) / 1000, late = C.currentTime + .03 - at, s = C.createBufferSource(); if (late > buf.duration - .02) return; s.buffer = buf; let out = s; if (late > .01) { const g = C.createGain(); g.gain.setValueAtTime(0, C.currentTime); g.gain.linearRampToValueAtTime(1, C.currentTime + .07); s.connect(g); out = g; }
    out.connect(c.inp); if (late > 0) s.start(at + late, late); else s.start(at); c.playing.set(part.key, s); s.onended = () => { out.disconnect(); c.playing.set(part.key, 0); };
  }
  feed(c, ms) { // everything that starts within the next twelve seconds
    let p = A.programme(c.st.id, ms); for (let k = 0; k < 2; k++) { const u = (ms - p.t0) / 1000; for (const part of p.parts) { if (part.t > u + 12) break; if (part.t + part.dur + 1.6 < u) continue; if (!c.playing.has(part.key)) this.want(c, p, part); } if (p.t1 - ms > 12000) break; p = A.programme(c.st.id, p.t1 + 2); }
    if (c.playing.size > 400) for (const [k, v] of c.playing) if (v === 0) { c.playing.delete(k); if (c.playing.size < 300) break; }
  }
  tick() {
    if (!this.on) return; const ms = this.now(), C = this.ctx, t = C.currentTime, B = BANDS[this.band], w = O.weather(ms); let sum = 0, best = null, bestS = 0, near = null, nd = 99; const L = [];
    for (const st of A.STATIONS) { const d = place(st, ms) - this.f; if (Math.abs(d) > REACH) { if (this.ch[st.id]) this.drop(st.id); continue; }
      const c = this.ch[st.id] || this.open(st), s = strength(st, ms) * pass(d); c.s = s; c.d = d; L.push(c); sum += s * s; if (s > bestS) { bestS = s; best = c; } if (s > .02 && Math.abs(d) < Math.abs(nd)) { nd = d; near = c; } this.feed(c, ms); }
    const flick = .8 + .4 * O.smooth('noise', ms / 700), n = B.noise * flick * (1 + .5 * (w.bf > 6)), T = Math.max(.16, Math.sqrt(sum + n * n)), k = .05; this.level = Math.min(1, Math.sqrt(sum));
    for (const c of L) { c.g.gain.setTargetAtTime(c.s / T * 1.15, t, k); const off = Math.abs(c.d); if (c.st.usb) { const hz = clamp(c.d * 1000, -7000, 7000); c.o1.frequency.setValueAtTime(hz, t + .01); c.o2.frequency.setValueAtTime(hz, t + .01); } else c.shelf.gain.setTargetAtTime(off > 1.2 ? -Math.min(24, (off - 1.2) * 9) : 0, t, k); }
    this.hiss.gain.setTargetAtTime(n / T * 1.25, t, k); this.crack.gain.setTargetAtTime((.35 + (w.rain ? .5 : 0) + (w.bf > 6 ? .5 : 0)) * n / T * 4, t, k);
    const a = near && !near.st.usb ? Math.abs(nd) : 9; this.whistle.frequency.setTargetAtTime(clamp(a * 1000, 60, 7000), t, .015); this.wg.gain.setTargetAtTime(a > .25 && a < 4.5 ? .055 * near.s / T * Math.min(1, (4.5 - a) / 3) * Math.min(1, a * 2.2) : 0, t, .03);
    this.best = best && Math.abs(best.d) < (best.st.usb ? .45 : 2.6) && best.s > .1 ? best : null; // the station you're listening to
    this.q = this.best ? clamp((bestS / T - n / T * 2.2) * (1 - Math.max(0, Math.abs(this.best.d) - (this.best.st.usb ? .12 : 1)) * (this.best.st.usb ? 1.6 : .35)), 0, 1) : 0;
  }
  // hand the picture decoder what the loudspeaker is getting, with a second track that says exactly when
  listen(fn) {
    const C = this.ctx, sp = C.createScriptProcessor(4096, 2, 1), mg = C.createChannelMerger(2), n = C.sampleRate, b = C.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = i / n; const s = C.createBufferSource(); s.buffer = b; s.loop = true; const t0 = Math.ceil(C.currentTime + .1); s.start(t0);
    this.tap.connect(mg, 0, 0); s.connect(mg, 0, 1); mg.connect(sp); sp.connect(C.destination);
    sp.onaudioprocess = e => { const x = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1), i = r[0] > .95 ? 0 : 8, est = C.currentTime - 4096 / n; if (C.currentTime < t0 + 1) return; const frac = r[i] - i / n, whole = Math.round(est - frac); fn(x, whole + frac); }; // time of the first sample, by this clock
    return () => { sp.onaudioprocess = null; try { this.tap.disconnect(mg); } catch (e) {} s.stop(); mg.disconnect(); sp.disconnect(); };
  }
}
root.OReceiver = { Receiver, BANDS, compute, strength, place, hilbert, SR };
})(typeof globalThis !== 'undefined' ? globalThis : this);
