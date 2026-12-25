// circle.js: a circle of drummers who keep time only by listening to each other. No clock, no leader.
// Runs in the page and in Node (see check.js). Phases are in steps of the bar, times in seconds.
(function (root) {
  'use strict';
  const SOUND = 343;            // m/s
  // Chafe, Cáceres & Gurevich 2010, clapping pairs: tempo change (bpm/s) = 0.08776 - 0.008915 * delay (ms), at 90 bpm.
  const AHEAD = 0.08776 / 0.008915 / 1000 + 0.0012; // s: the delay at which nobody speeds up or slows down (9.8 ms, plus 1.2 for the model's own lateness)
  const TEMPO_GAIN = 1.5 * 0.008915 * 1000 / 90; // 1/s per s of error; the 1.5 makes the whole circle follow that line (check.js)
  const PHASE_GAIN = 1.3;                        // 1/s: how fast a drummer closes a gap (mine)
  const HAND = 0.005, CLOCK = 0.012;             // hand jitter (s) and inner-clock jitter (steps, per step) (mine)
  const MIN_BPM = 40, MAX_BPM = 190;

  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const mod = (a, n) => ((a % n) + n) % n;
  const wrap = (a, n) => mod(a + n / 2, n) - n / 2;

  class Circle {
    // parts: one array of loudnesses (0 to 1) per drummer, all of the same length. seats: drummers plus the visitor in seat 0.
    constructor(parts, opt = {}) {
      this.n = parts[0].length; this.perBeat = opt.perBeat || 4;
      this.rand = rng(opt.seed || 1);
      this.t = opt.t || 0; this.across = opt.across || 5; this.hears = opt.hears || 'all';
      this.seats = parts.length + 1; this.pending = []; this.hits = [];
      this.setBpm0 = opt.bpm || 100;
      const own = opt.own || [0.017, -0.022, 0.028, -0.013, 0.02, -0.03, 0.01, -0.017];
      this.p = parts.map((part, i) => ({
        i, part: part.slice(), loud: (opt.loud || [])[i] || 1, at: 0, last: -1, f: this.stepsPerSec(this.setBpm0),
        own: own[i % own.length], push: 0, deaf: false, on: opt.on !== false, rest: false, lastHit: -9, notes: []
      }));
    }
    stepsPerSec(bpm) { return bpm / 60 * this.perBeat; }
    gauss() { const r = this.rand; return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
    seatXY(seat) { const a = Math.PI / 2 + seat * 2 * Math.PI / this.seats, r = this.across / 2; return [r * Math.cos(a), r * Math.sin(a)]; }
    delay(a, b) { const [x, y] = this.seatXY(a), [u, v] = this.seatXY(b); return Math.hypot(x - u, y - v) / SOUND; }
    playing() { return this.p.filter(q => q.on && !q.rest); }
    // who drummer q can hear
    ears(q) {
      if (q.deaf) return [];
      const on = this.playing();
      if (this.hears === 'all' || on.length < 4) return on.filter(o => o !== q);
      const k = on.indexOf(q); if (k < 0) return on.filter(o => o !== q);
      return [on[mod(k - 1, on.length)], on[(k + 1) % on.length]];
    }
    // where the circle as a whole is in the bar, and how well it agrees (1 = perfectly)
    order(list = this.playing()) {
      let x = 0, y = 0; for (const q of list) { const a = q.at * 2 * Math.PI / this.n; x += Math.cos(a); y += Math.sin(a); }
      const m = list.length || 1; return { r: Math.hypot(x, y) / m, at: mod(Math.atan2(y, x) * this.n / 2 / Math.PI, this.n) };
    }
    // everyone has a tempo of their own. Listening hides it; with covered ears it comes out
    speed(q) { return q.f * (1 + q.own * (q.deaf ? 1.4 : 1) + q.push); }
    meanF() { const l = this.playing(); return l.length ? l.reduce((s, q) => s + this.speed(q), 0) / l.length : this.stepsPerSec(this.setBpm0); }
    bpm() { return this.meanF() * 60 / this.perBeat; }
    // typical distance of a drummer from the middle of the group, in ms
    apart() {
      const l = this.playing(), o = this.order(l); if (l.length < 2) return 0;
      return Math.sqrt(l.reduce((s, q) => s + wrap(q.at - o.at, this.n) ** 2, 0) / l.length) / this.meanF() * 1000;
    }
    // how many times the bar winds round the circle: 0 when all share one beat
    winding() {
      const l = this.playing(); let s = 0;
      l.forEach((q, k) => { s += wrap(l[(k + 1) % l.length].at - q.at, this.n); });
      return Math.round(s / this.n);
    }
    // settled into going round: every neighbour the same distance ahead, give or take a step
    goingRound() { const l = this.playing(), w = l.length > 4 ? this.winding() : 0; return w && l.every((q, k) => Math.abs(wrap(l[(k + 1) % l.length].at - q.at - w * this.n / l.length, this.n)) < 1) ? w : 0; }
    join(i, at, f) { const q = this.p[i]; q.on = true; q.rest = false; q.at = at; q.last = Math.ceil(at) - 1; q.notes = []; if (f) q.f = f; }
    twist(k = 1) { const l = this.playing(), a = this.order(l).at, f = this.meanF(); l.forEach((q, j) => { q.at = a + j * k * this.n / l.length + this.n; q.last = Math.ceil(q.at) - 1; q.f = f; q.notes = []; }); this.pending = []; }
    scatter() { for (const q of this.playing()) { q.at = this.rand() * this.n + this.n; q.last = Math.ceil(q.at) - 1; q.notes = []; } this.pending = []; }
    setParts(parts, perBeat) {
      const n = parts[0].length, k = n / this.n, f = perBeat / this.perBeat;
      this.p.forEach((q, i) => { q.part = parts[i].slice(); q.at = mod(q.at, this.n) * k; q.last = Math.ceil(q.at) - 1; q.f *= f; q.notes = []; });
      this.n = n; this.perBeat = perBeat; this.pending = [];
    }
    // the visitor taps at time t; `every` (s) is a steady gap between taps, if there is one
    tap(t, every, units) {
      const l = this.playing(); if (!l.length) return null;
      const f = this.meanF(); let want = 0;
      if (every) for (const u of units || [1, 2, 4, 8]) { const g = u / every; if (Math.abs(Math.log(g / f)) < Math.min(0.24, want ? Math.abs(Math.log(want / f)) : 9)) want = g; }
      const o = this.order(l), at = o.at + (t - this.t) * f, grid = this.perBeat === 3 ? 1 : 2;
      let gap = Math.round(at / grid) * grid - at;
      gap = Math.sign(gap) * Math.max(0, Math.abs(gap) - 0.02 * f);        // close enough is close enough
      for (const q of l) { if (q.deaf) continue; q.at += 0.4 * gap; for (const m of q.notes) if (m) m.off -= 0.4 * gap; if (want) q.f *= Math.pow(want / f, 0.4); }
      return { gap: gap / f, want: want * 60 / this.perBeat };
    }
    // run on to time T; returns the strokes made: {t, i, v, step}
    run(T, dt = 0.002) {
      const out = [], lo = this.stepsPerSec(MIN_BPM), hi = this.stepsPerSec(MAX_BPM);
      while (this.t < T) {
        const h = Math.min(dt, T - this.t + 1e-9), t1 = this.t + h;
        for (const q of this.p) {
          if (!q.on) continue;
          const v = this.speed(q); q.at += v * h;
          const s = Math.floor(q.at);
          if (s > q.last) {
            q.last = s; const loud = q.part[mod(s, this.n)];
            q.at += CLOCK * this.gauss();
            if (loud && !q.rest) {
              const t = Math.max(this.t, t1 - Math.min(h, (q.at - s) / v > 0 ? (q.at - s) / v : 0) + HAND * Math.max(-2, Math.min(2, this.gauss())));
              out.push({ t, i: q.i, v: loud, step: mod(s, this.n) }); q.lastHit = t;
              for (const k of this.p) if (k !== q && k.on) this.pending.push({ at: t + this.delay(q.i + 1, k.i + 1), from: q, to: k, step: s });
            }
          }
        }
        this.t = t1; const think = (this.tick = (this.tick || 0) + 1) % 4 === 0;
        if (this.pending.length) {
          const later = [];
          const now = [];
          for (const e of this.pending) (e.at <= t1 ? now : later).push(e);
          this.pending = later;
          for (const e of now) this.hear(e);
        }
        for (const q of this.p) if (q.on) { if (think) this.listen(q, 4 * dt); q.f = Math.max(lo, Math.min(hi, q.f)); }
      }
      return out;
    }
    // a stroke arrives: drummer k notes how far ahead of k's own place that puts its player.
    // People aim a touch early, so AHEAD is added. The note is all k ever knows about the other.
    hear(e) {
      const k = e.to; if (k.deaf) return;
      k.notes[e.from.i] = { off: e.step - (k.at - (this.t - e.at) * k.f) + AHEAD * k.f, t: this.t };
    }
    // each drummer leans, all the time, towards where the others seem to be
    listen(k, h) {
      if (k.deaf) return;
      const who = this.ears(k), near = this.hears === 'near', old = 1.6 * this.n / k.f; let sum = 0, gap = 0;
      for (const o of who) {
        const m = k.notes[o.i]; if (!m || this.t - m.t > old) continue;
        const w = near ? 1 : o.loud;               // loud players count for more, unless you only hear the two beside you
        sum += w; gap += w * Math.sin(m.off * 2 * Math.PI / this.n) * this.n / 2 / Math.PI;
      }
      if (!sum) return; gap /= sum;
      const move = PHASE_GAIN * gap * h; k.at += move; for (const m of k.notes) if (m) m.off -= move;
      k.f *= 1 + TEMPO_GAIN * gap / k.f * h;
    }
  }
  root.Drumming = { Circle, SOUND, AHEAD, TEMPO_GAIN, PHASE_GAIN, wrap, mod };
  if (typeof module !== 'undefined') module.exports = root.Drumming;
})(typeof window !== 'undefined' ? window : globalThis);
