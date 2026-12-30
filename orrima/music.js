// Orrima: the country's music, and every other noise it makes.
// All of it is tuned to one thing: the foghorn at Kez. A horn sounds a row of harmonics, and the seven that fall
// between its eighth and its sixteenth (8 9 10 11 12 13 14) are the notes of the Orriman scale.
(function (root) {
'use strict';
const node = typeof module !== 'undefined' && module.exports, O = node ? require('./country.js') : root.Orrima, SP = node ? require('./speech.js') : root.OSpeech;
const SR = 16000, H8 = 293.66, HARM = [8, 9, 10, 11, 12, 13, 14], TAU = Math.PI * 2;
const hz = d => H8 * HARM[((d % 7) + 7) % 7] / 8 * Math.pow(2, Math.floor(d / 7));

// ---------- instruments ----------
const tables = {}, TL = 1024;
const amp = {
  reed: (n, f) => Math.pow(n, -.75) * (n % 2 ? 1 : .8) * (1 + 1.2 * Math.exp(-Math.pow((n * f - 1500) / 700, 2))), fiddle: (n, f) => 1 / n * (1 + 1.5 * Math.exp(-Math.pow((n * f - 500) / 160, 2)) + 1.8 * Math.exp(-Math.pow((n * f - 2300) / 700, 2))),
  horn: (n, f) => Math.exp(-n * .42) * (n > 1 ? 1.2 : 1), brass: (n, f) => Math.exp(-n * .2), organ: n => ({ 1: 1, 2: .6, 3: .12, 4: .35, 6: .12, 8: .15 })[n] || 0, flute: n => ({ 1: 1, 2: .16, 3: .08, 4: .02 })[n] || 0,
  choira: (n, f) => vow(n * f, [700, 1150, 2600]) / Math.pow(n, .35), choiro: (n, f) => vow(n * f, [460, 850, 2500]) / Math.pow(n, .35), choiru: (n, f) => vow(n * f, [330, 760, 2300]) / Math.pow(n, .4), saw: n => 1 / n, bass: n => Math.exp(-n * .5), sine: n => n === 1 ? 1 : 0 };
function vow(f, F) { return F.reduce((s, c, i) => s + [1, .6, .22][i] / (1 + Math.pow((f - c) / (90 + 35 * i), 2)), .05); }
function table(kind, f) {
  const band = Math.round(Math.log2(f) * 6), key = kind + band; if (tables[key]) return tables[key];
  const t = new Float32Array(TL + 1), f0 = Math.pow(2, band / 6), N = Math.min(60, Math.floor(6800 / f0)); let e = 0, r = O.rng(kind);
  for (let n = 1; n <= N; n++) { const a = amp[kind](n, f0), ph = kind.startsWith('choir') || kind === 'fiddle' ? r() * TAU : 0; e += a * a; for (let i = 0; i <= TL; i++) t[i] += a * Math.sin(TAU * n * i / TL + ph); }
  e = Math.sqrt(e / 2) || 1; for (let i = 0; i <= TL; i++) t[i] /= e; return tables[key] = t;
}
// attack, release, level, vibrato depth, vibrato rate, detuned copies in cents
const TONE = {
  reed: [.03, .07, .5, .0015, 5, [-7, 6]], fiddle: [.06, .1, .5, .006, 5.4, [0]], fiddles: [.16, .3, .45, .004, 4.9, [-8, 0, 7], 'fiddle'], horn: [.07, .16, .7, .002, 4.6, [0]], brass: [.04, .1, .45, .002, 5, [-3, 4]], organ: [.03, .1, .5, 0, 5, [0, 3]], flute: [.05, .1, .6, .004, 4.7, [0]],
  choira: [.12, .3, .5, .005, 5.1, [-13, -4, 6, 14]], choiro: [.14, .35, .5, .005, 4.8, [-12, -5, 5, 13]], choiru: [.18, .4, .5, .004, 4.6, [-11, -3, 4, 12]], pad: [.5, .9, .4, .002, .3, [-9, 0, 8], 'saw'], lead: [.01, .08, .4, .004, 6, [-5, 5], 'saw'], drone: [.4, .6, .5, .001, .2, [-3, 3], 'reed'] };
function noiseGen(seed) { let s = O.hash(seed) | 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return s / 2147483648; }; }
function note(buf, inst, f, t, dur, g, seed) {
  const i0 = Math.max(0, Math.floor(t * SR)), L = buf.length;
  if (TONE[inst]) {
    const [at, re, lev, vd, vr, cents, kind] = TONE[inst], T = table(kind || inst, f), n = Math.min(L - i0, Math.floor((dur + re * 2.2) * SR)), nd = dur * SR, A = g * lev * .32 / Math.sqrt(cents.length); let lp = 0, nz = inst === 'flute' || inst === 'fiddle' ? noiseGen(t + inst) : null;
    cents.forEach((c, ci) => { let ph = (ci * .37 + .1) % 1; const df = f * Math.pow(2, c / 1200) / SR, vr2 = vr * (1 + ci * .07); lp = 0;
      for (let i = 0; i < n; i++) { const s = i / SR; let e = i < at * SR ? s / at : 1; if (i > nd) e *= Math.exp(-(i - nd) / SR / re * 2.6);
        ph += df * (vd ? 1 + vd * Math.sin(TAU * vr2 * s + ci) * Math.min(1, s / .35) : 1); ph -= ph | 0; const x = ph * TL, k = x | 0; let y = T[k] + (T[k + 1] - T[k]) * (x - k);
        if (inst === 'horn') { const b = .45 + .55 * Math.min(1, s / .12); lp += (y - lp) * b; y = lp; } else if (inst === 'pad' || inst === 'lead') { const b = inst === 'pad' ? .12 + .08 * Math.sin(s * .9 + f) : .1 + .5 * Math.exp(-s * 5); lp += (y - lp) * b; y = lp * 1.4; }
        if (nz && !ci) y += nz() * (inst === 'flute' ? .07 + .35 * Math.exp(-s * 30) : .05 + .3 * Math.exp(-s * 40)); buf[i0 + i] += y * e * A; } });
  } else if (inst === 'pluck' || inst === 'bass' || inst === 'harp') {
    const P = SR / f, N = Math.max(4, Math.round(P)), rate = N / P, n = Math.min(L - i0, Math.floor(SR * (inst === 'harp' ? 3 : inst === 'bass' ? 1.3 : 1.5))), d = new Float32Array(N), r = noiseGen(inst + Math.round(f)), k = inst === 'bass' ? .5 : .5, loss = Math.pow(10, -3 / ((inst === 'harp' ? 3.5 : 1.6) * f)); let p = 0;
    for (let i = 0; i < N; i++) d[i] = r(); for (let q = 0; q < (inst === 'bass' ? 7 : inst === 'harp' ? 3 : 1); q++) for (let i = 0; i < N; i++) d[i] = (d[i] + d[(i + 1) % N]) / 2; let m = 0, e = 0; for (const x of d) m += x / N; for (let i = 0; i < N; i++) { d[i] -= m; e += d[i] * d[i]; } e = Math.sqrt(e / N) || 1; const A = g * .3 / e;
    let pos = 0, y0 = 0, y1 = 0; const adv = rate * (N + .5) / N; // read a little off-speed so the note is exactly in tune
    for (let i = 0; i < n; i++) { pos += adv; while (pos >= 1) { pos -= 1; y0 = y1; y1 = d[p]; const q = (p + 1) % N; d[p] = loss * (d[p] * (1 - k) + d[q] * k); p = q; } const y = y0 + (y1 - y0) * pos; buf[i0 + i] += y * A * (i > dur * SR ? Math.exp(-(i - dur * SR) / SR / .25) : 1) * Math.min(1, i / 24) * Math.min(1, (n - i) / 400); }
  } else if (inst === 'bell' || inst === 'bowl' || inst === 'glock') {
    const M = inst === 'bell' ? [[.5, .35, 3], [1, .8, 2.4], [1.19, .35, 1.6], [1.5, .3, 1.2], [2, .7, 1.1], [2.67, .25, .5], [4.1, .18, .25]] : inst === 'bowl' ? [[1, 1, 3.2], [2.71, .3, 1.4], [5.1, .1, .5]] : [[1, 1, .7], [2.76, .35, .25], [5.4, .15, .1]];
    for (const [r, a, tau] of M) { const w = TAU * f * r / SR; if (f * r > 7000) continue; const n = Math.min(L - i0, Math.floor(tau * 4.5 * SR)); const beat = inst === 'bowl' ? .0016 : 0; for (let i = 0; i < n; i++) buf[i0 + i] += Math.sin(w * i) * (beat ? .7 + .3 * Math.cos(w * beat * i) : 1) * a * g * .2 * Math.exp(-i / SR / tau) * Math.min(1, i / (inst === 'bowl' ? 300 : 30)); }
  } else { // drums
    const nz = noiseGen(inst + (seed || 0) + t), n = Math.min(L - i0, Math.floor(SR * .6)); let ph = 0, lp = 0, hp = 0;
    const [f0, f1, tau, na, nt, cut] = { drum: [130, 62, .16, .25, .02, .3], tap: [420, 300, .035, .6, .025, .5], stamp: [90, 48, .1, .5, .05, .12], shaker: [0, 0, .01, .5, .035, .95], kick: [150, 45, .2, .15, .008, .5], hat: [0, 0, .01, .5, .03, 1], snare: [200, 160, .06, .7, .09, .8], knock: [260, 180, .05, .3, .015, .3] }[inst] || [200, 100, .1, .3, .03, .5];
    for (let i = 0; i < n; i++) { const s = i / SR; ph += (f1 + (f0 - f1) * Math.exp(-s / .035)) / SR; const w = nz(); lp += (w - lp) * cut; hp += (lp - hp) * .3; buf[i0 + i] += (f0 ? Math.sin(TAU * ph) * Math.exp(-s / tau) : 0) * g * .5 * Math.min(1, i / 16) + (cut > .7 ? lp - hp : lp) * na * Math.exp(-s / nt) * g * .8; }
  }
}
function room(buf, wet, size) { // a small echo chamber: four combs and two all-passes
  const n = buf.length, o = new Float32Array(n), k = size || 1;
  for (const [d, g] of [[.0297, .8], [.0371, .78], [.0411, .76], [.0437, .74]]) { const D = Math.floor(d * k * SR), z = new Float32Array(D); let p = 0, lp = 0; for (let i = 0; i < n; i++) { const y = z[p]; lp += (y - lp) * .45; z[p] = buf[i] + lp * g * (k > 1.2 ? 1.12 : 1); o[i] += y * .25; if (++p >= D) p = 0; } }
  for (const d of [.005, .0017]) { const D = Math.floor(d * SR), z = new Float32Array(D); let p = 0; for (let i = 0; i < n; i++) { const y = z[p], x = o[i] + y * .6; z[p] = x; o[i] = y - x * .6; if (++p >= D) p = 0; } }
  for (let i = 0; i < n; i++) buf[i] = buf[i] * (1 - wet * .4) + o[i] * wet;
}

// ---------- composing ----------
// Rhythm cells for a bar, in eighths. Orriman tunes go in fives and sevens as easily as in fours.
const CELLS = { 5: [[3, 2], [2, 3], [2, 1, 2], [1, 1, 1, 2], [3, 1, 1], [1, 2, 2]], 7: [[3, 2, 2], [2, 1, 2, 2], [3, 4], [1, 1, 1, 2, 2], [3, 2, 1, 1], [2, 1, 2, 1, 1]], 8: [[2, 2, 2, 2], [3, 3, 2], [1, 1, 2, 2, 2], [2, 1, 1, 2, 2], [4, 2, 2], [3, 1, 2, 2]], 6: [[3, 3], [2, 1, 3], [2, 1, 2, 1], [1, 1, 1, 3], [6]], 10: [[4, 4, 2], [4, 2, 4], [2, 2, 4, 2], [6, 4]] };
const GOOD = [[0, 2, 4, 6], [4, 6, 1]]; // 8:10:12:14 and 12:14:18, the two chords everything leans on
const near = (d, ch) => { let b = d, m = 99; for (let k = d - 4; k <= d + 4; k++) if (ch.includes(((k % 7) + 7) % 7)) { const q = Math.abs(k - d) + (k > d ? .1 : 0); if (q < m) { m = q; b = k; } } return b; };
function phrase(r, bars, meter, from, to, end, chords) { // a line that travels from one height to another
  const out = [], cell = r.pick(CELLS[meter]), cell2 = r.pick(CELLS[meter]); let d = from;
  for (let b = 0; b < bars; b++) {
    const last = b === bars - 1, c = last ? (meter > 5 ? [meter - 2, 2] : [meter]) : b % 2 ? cell2 : cell, ch = GOOD[chords[b % chords.length]]; let p = 0;
    c.forEach((len, i) => { const goal = from + (to - from) * (b + p / meter) / bars; let nd;
      if (last) nd = i ? null : end; else if (i === 0) nd = near(Math.round(goal + r.range(-1.2, 1.2)), ch); else { nd = d + (r.chance(.75) ? (goal > d ? 1 : goal < d - 1 ? -1 : r.pick([-1, 1])) : r.pick([-2, 2, 0])); if (len >= 2) nd = near(nd, ch); }
      if (nd !== null) { out.push([nd, b * meter + p, len]); d = nd; } p += len; });
  }
  return out;
}
const shift = (ph, by) => ph.map(([d, t, l]) => [d, t + by, l]);
// A tune: the first half floods (rises), the second half ebbs (falls). Everyone in Orrima will tell you this is the only way.
function tune(seed, meter, o) {
  o = o || {}; const r = O.rng(seed), lo = o.low || 0, hi = lo + (o.span || 7), bars = o.bars || 4, ch = [0, 0, 1, 0];
  const a = phrase(r, bars, meter, lo, lo + 4, lo + 4, ch), a2 = a.slice(0, Math.ceil(a.length * .6)).concat(phrase(r, bars, meter, lo + 1, lo + 5, hi - 3 + 0, ch).filter(x => x[1] >= meter * Math.ceil(bars * .6)));
  const b = phrase(r, bars, meter, hi, lo + 3, lo + 4, [0, 1, 1, 0]), b2 = phrase(r, bars, meter, hi - 1, lo, lo, [0, 1, 0, 0]);
  a2.forEach(n => { if (n[1] >= meter * (bars - 1)) n[0] = lo + 4; }); const L = bars * meter;
  return { a: a.concat(shift(a2, L)), b: b.concat(shift(b2, L)), L: 2 * L, chords: { a: [0, 0, 1, 0, 0, 0, 1, 0], b: [0, 1, 1, 0, 0, 1, 0, 0] } };
}

const TITLES = [['Rulo na omu', 'Tide at night'], ['Keya na hoba', 'A gull in the house'], ['Belu lo, belu ru', 'Boat out, boat in'], ['Shay kiza', 'Cold tea'], ['Tamu ema', 'Mother’s hands'], ['Tavo lenu', 'The long road'], ['Aya na tavo', 'Sun on the road'], ['Mishi zo sana', 'The bad cat'], ['Teva belu', 'Two boats'], ['Sefa na lum', 'Snow on the sea'], ['Mumo ru', 'Fog coming'], ['Yumi e keya', 'The moon and the gull'], ['Zuma ememe', 'Grandmother’s soup'], ['Hesha kez', 'North wind'], ['Olma solu', 'The only tree'], ['Kapo zo sen', 'The door won’t stay shut'], ['Veli ayi', 'The yellow bicycle'], ['Bey lo', 'The sheep has gone'], ['Lani mo', 'My friend'], ['Ena wolu', 'Day of waves']];
const title = seed => TITLES[O.hash('title' + seed) % TITLES.length];

// Each style turns a seed into a list of notes [instrument, Hz, start, length, loudness], in seconds.
function piece(style, seed, len) {
  const r = O.rng(style + seed), N = [], sing = []; let T = 0; const add = (i, d, t, l, g) => N.push([i, hz(d), t, l, g]);
  if (style === 'dance') {
    const meter = r.pick([7, 7, 5, 8, 6]), e = { 5: .2, 7: .172, 8: .158, 6: .185 }[meter] * r.range(.95, 1.08), tn = tune(seed, meter), lead = r.pick([['reed', 'fiddle'], ['fiddle', 'reed'], ['flute', 'fiddle'], ['reed', 'pluck']]), strong = { 5: [0, 3], 7: [0, 3, 5], 8: [0, 3, 6], 6: [0, 3] }[meter];
    const parts = ['a', 'a', 'b', 'b'], reps = Math.max(1, Math.round((len || 90) / (4 * tn.L * e)));
    for (let k = 0; k < 4; k++) if (strong.length) strong.forEach((s, i) => add(i ? 'tap' : 'stamp', 0, (k * meter + s) * e, .1, i ? .3 : .6)); T = 4 * meter * e;
    for (let q = 0; q < reps; q++) parts.forEach((p, pi) => {
      const full = q > 0 || pi > 0; tn[p].forEach(([d, t, l], i) => { const at = T + t * e; add(lead[q % 2], d, at, l * e * .88, .75); if (l >= 3 && r.chance(.45)) { add(lead[q % 2], d + 1, at + e, e * .3, .5); } if (full && q % 2 === (pi > 1 ? 1 : 0)) add(lead[1 - q % 2], d - 7, at, l * e * .8, .38); if (q > 1 && l > 1) add('pluck', d + 7, at, .3, .3); });
      for (let b = 0; b < tn.L / meter; b++) { const c = GOOD[tn.chords[p][b % 8]], bt = T + b * meter * e; strong.forEach((s, i) => { add('bass', c[i ? (b % 2 ? 2 : 1) % c.length : 0] - 14, bt + s * e, e * 1.8, .85); if (full) { add('reed', c[1], bt + (s + 1) * e, e * .5, .16); add('reed', c[2 % c.length] + (c[2 % c.length] < c[1] ? 7 : 0), bt + (s + 1) * e, e * .5, .16); } add(i ? 'tap' : 'stamp', 0, bt + s * e, .1, i ? .28 : .55); }); if (q) for (let s = 1; s < meter; s += 2) add('shaker', 0, bt + s * e, .05, .16); }
      T += tn.L * e; });
    add('bass', -14, T, 1, .9); add(lead[(reps - 1) % 2], 0, T, .7, .7); add('stamp', 0, T, .1, .7); T += 1.4;
  } else if (style === 'consort') {
    const tn = tune(seed, 10, { bars: 2, span: 7 }), e = r.range(.3, .37), all = tn.a.concat(shift(tn.b, tn.L)), L = 2 * tn.L, lag = r.pick([10, 5, 20]), tm = r.pick(['fiddles', 'fiddles', 'flute', 'choiru']), reps = Math.max(1, Math.round((len || 110) / (L * e)));
    for (let q = 0; q < reps; q++) { all.forEach(([d, t, l]) => { const at = T + t * e, last = q === reps - 1; add(tm, d, at, l * e, .55); if (q > 0 && !(last && t + lag >= L)) add('fiddles', d - 7, at + lag * e, l * e, .45); if (q > 1 && l > 2) add('harp', d + 7, at, 1.5, .25); });
      for (let b = 0; b < L / 10; b++) { const c = GOOD[[0, 0, 1, 0, 1, 1, 0, 0][b % 8]]; add('fiddles', c[0] - 14, T + b * 10 * e, 9.7 * e, .5); if (q) add('fiddles', c[1] - 7, T + b * 10 * e, 9.7 * e, .22); } T += L * e; }
    add('fiddles', 0, T, 2.4, .5); add('fiddles', 4 - 7, T, 2.4, .4); add('fiddles', -14, T, 2.4, .5); T += 4;
  } else if (style === 'bowls') {
    const reps = Math.max(4, Math.round((len || 120) / 9)); let d = r.pick([0, 2, 4]);
    for (let q = 0; q < reps; q++) { const w = 8.2 + r.range(-.8, 1.4), c = GOOD[r.chance(.68) ? 0 : 1]; add('drone', -14 + (r.chance(.3) ? 4 : 0), T, w + .6, .28); const n = 2 + r.int(4); for (let i = 0; i < n; i++) { d = near(O.clamp(d + r.pick([-2, -1, 1, 2, 3]), -2, 11), c); add(r.chance(.7) ? 'bowl' : 'harp', d, T + w * (i + r.range(0, .5)) / n, 3, .55 - .05 * i); } if (r.chance(.4)) add('choiru', near(c[1], c), T + 1.5, w - 3, .22); T += w; }
    add('bowl', 0, T, 3, .6); add('bowl', -7, T, 3, .5); T += 5;
  } else if (style === 'choir') {
    const VO = ['choiro', 'choira', 'choiru', 'choira'], B = Math.max(8, Math.round((len || 90) / 4.6 / 4) * 4), tn = tune(seed, 8, { bars: 4 }), top = tn.a.concat(shift(tn.b, tn.L)).filter(x => x[1] % 4 === 0), e = .42; let k = 0;
    while (T < B * 4.4) { const [d, t, l] = top[k % top.length], c = GOOD[(k >> 1) % 4 === 1 ? 1 : 0], hold = (k % 4 === 3 ? 8 : 4) * e, v = VO[(k >> 2) % 4], hi = near(d, c); add(v, hi, T, hold * .94, .6); add(v, near(hi - 2, c) === hi ? near(hi - 3, c) : near(hi - 2, c), T, hold * .94, .42); add(v, near(hi - 5, c), T, hold * .94, .42); add(v, c[0] - 14, T, hold * .94, .6); T += hold + (k % 4 === 3 ? .5 : 0); k++; }
    add('choira', 0, T, 3.5, .55); add('choira', 2, T, 3.5, .4); add('choira', -3, T, 3.5, .4); add('choira', -14, T, 3.5, .6); T += 5;
  } else if (style === 'horns') {
    const reps = Math.max(3, Math.round((len || 60) / 13)); for (let q = 0; q < reps; q++) { const ph = phrase(r, 2, 8, r.pick([-3, 0]), 4 + r.int(4), r.pick([0, 4]), [0, 0]), e = .27; ph.forEach(([d, t, l]) => { const h = near(d, GOOD[0]); add('horn', h, T + t * e, l * e * .95, .8); add('horn', h, T + t * e + 5.1, l * e * .95, .2); if (q % 2) add('brass', near(h - 2, GOOD[0]), T + t * e, l * e * .9, .3); }); add('horn', -14, T, 4.4, .35); T += 11.5 + r() * 2; } T += 1;
  } else if (style === 'boat') { // what no boat plays at night
    const b = r.range(.27, .33), roots = r.pick([[0, 0, 4, 4], [0, 4, 0, 1], [0, 0, 0, 4]]), pat = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => r.chance(.72) ? r.pick([0, 0, 2, 4, 6, 7]) : null), bars = Math.max(8, Math.round((len || 150) / (5 * b) / 4) * 4), tn = tune(seed, 10, { bars: 4 }), mel = tn.a.concat(shift(tn.b, tn.L));
    for (let q = 0; q < bars; q++) { const t = T + q * 5 * b, rt = roots[(q >> 1) % 4], late = q >= 4, thick = q >= 8 && q < bars - 4, br = q % 16 >= 12;
      if (!br) { [0, 1.5, 3].forEach(s => add('kick', 0, t + s * b, .1, .9)); if (late) [1, 3.5].forEach(s => add('snare', 0, t + s * b, .1, .3)); } for (let s = 0; s < 10; s++) { if (late) add('hat', 0, t + s * b / 2, .05, s % 2 ? .2 : .1); const p = pat[(s + q * 3) % 10]; if (p !== null && (q > 1 || s < 5)) add('lead', rt + p, t + s * b / 2, b * .4, .3 + .12 * Math.sin(q * .6)); }
      [0, 1.5, 3, 4].forEach((s, i) => add('bass', rt - 14 + (i === 3 ? 4 : 0), t + s * b, b * 1.2, 1)); if (thick) { const c = near(rt, GOOD[0]); [0, 2, 4].forEach(k => add('pad', c + k, t, 5 * b, .22)); } }
    mel.forEach(([d, t, l]) => { const at = T + 8 * 5 * b + t * b / 2; if (at < T + (bars - 4) * 5 * b) add('flute', d + 7, at, l * b / 2, .4); }); T += bars * 5 * b + 1.5;
  } else if (style === 'record') { // Ema Doli only has one record
    const tn = tune('ema doli', 6), e = .21; ['a', 'b', 'a'].forEach(p => { tn[p].forEach(([d, t, l]) => { add('brass', d, T + t * e, l * e * .9, .6); add('reed', d - 5, T + t * e, l * e * .8, .25); }); for (let b = 0; b < tn.L / 6; b++) { const c = GOOD[tn.chords[p][b % 8]]; add('brass', c[0] - 14, T + b * 6 * e, e * 2, .7); [2, 4].forEach(s => { add('reed', c[1], T + (b * 6 + s) * e, e, .25); add('reed', c[2 % c.length], T + (b * 6 + s) * e, e, .25); }); } T += tn.L * e; }); T += 1;
  } else if (style === 'interval') { // the notes of the horn, climbing out of the sea and stepping back
    [[0, 0], [2, .55], [4, 1.1], [6, 1.65], [4, 2.75], [1, 3.3], [0, 3.85]].forEach(([d, t]) => { add('bell', d, t, 2, .7); add('bowl', d - 7, t, 2, .25); }); T = 7;
  } else if (style === 'row' || style === 'anthem' || style === 'count') return song(style, seed, len);
  N.sort((a, b) => a[2] - b[2]); return { dur: T, notes: N, sing, room: { bowls: [.5, 2], choir: [.5, 1.9], consort: [.3, 1.4], horns: [.55, 2.2], interval: [.4, 1.6], dance: [.14, 1], boat: [.12, 1.2], record: [.1, .8] }[style] };
}
const VERSES = [ // each: call, answer, and what they mean
  [['lum ru lum lo', 'mo sen mo sen', 'The sea comes, the sea goes. I am still here, still here.'], ['be lu lo na mu mo', 'mo sen mo sen', 'The boat goes out into the fog. I am still here, still here.'], ['a ya lo o mu ru', 'mo sen mo sen', 'The sun goes, the night comes. I am still here, still here.'], ['be lu ru shi la ru', 'vi sen vi sen', 'The boat comes in, the fish come in. You are still here, still here.']],
  [['ke na he sha', 'a ya lo a ya lo', 'Where is the wind? In the west, in the west.'], ['ke na shi la', 'na lum na lum', 'Where are the fish? In the sea, in the sea.'], ['ke na e ma', 'na ho ba na ho ba', 'Where is mother? At the house, at the house.'], ['ke na mo mo', 'zo ho ba zo ho ba', 'Where are we? Not at the house, not at the house.']],
  [['ta mu ki za', 'li ga ki za', 'Cold hand, cold rope.'], ['shay ha ma', 'zo shay zo shay', 'Warm tea? No tea, no tea.'], ['pi shi ru', 'mo sen na be lu', 'Rain coming. I stay in the boat.'], ['go ma ru', 'shay ru shay ru', 'The harbour is coming. Tea is coming, tea is coming.']]];
const COUNT = [['mi bey na ta vo', 'One sheep on the road.'], ['te va bey na ta vo', 'Two sheep on the road.'], ['o lu bey na lum', 'Three sheep in the sea.'], ['lum ru bey lo', 'The sea comes in, the sheep go out.'], ['gan bey na ho ba', 'Four sheep in the house!'], ['e ma ru bey lo', 'Mother comes in, the sheep go out.']];
const ANTHEM = [[['di', 4, 3], ['ma', 6, 2], ['o', 4, 1], ['rri', 7, 4]], [['di', 7, 2], ['ma', 6, 2], ['mo', 4, 4]], [['lum', 2, 2], ['ru', 4, 4]], [['lum', 1, 2], ['lo', 0, 4]], [['mo', 0, 3], ['sen', 4, 5]], [['mo', 2, 3], ['sen', 0, 7]]];
const ANTHEM_EN = ['Here is the dry land,', 'here is my land.', 'The sea comes in,', 'the sea goes out.', 'I am still here,', 'I am still here.'];
const SINGERS = [{ f0: 130, size: 1, range: 1 }, { f0: 122, size: 1.05 }, { f0: 210, size: .87, breath: .16 }, { f0: 225, size: .84, breath: .2 }];
function song(style, seed) {
  const r = O.rng(style + seed), N = [], sing = [], caps = []; let T = 0; const add = (i, d, t, l, g) => N.push([i, hz(d), t, l, g]);
  const line = (sy, ds, t, who, g, up) => who.forEach((w, i) => { const low = SINGERS[w].f0 < 180; sing.push({ t: t + (i ? .012 * i : 0), g: g / Math.sqrt(who.length), voice: SINGERS[w], notes: sy.map((s, k) => [s, hz(ds[k][0] + (low ? -7 : 0) + (up || 0)) * (1 + (i - 1) * .002), ds[k][1]]) }); });
  if (style === 'anthem') {
    const b = .5; for (let v = 0; v < 2; v++) ANTHEM.forEach((ph, i) => { const t = T; let s = 0; const ds = ph.map(([, d, l]) => [d, l * b]); line(ph.map(x => x[0]), ds, t, v ? [0, 1, 2, 3] : [0, 2], .8); ph.forEach(([, d, l]) => { add(v ? 'brass' : 'organ', d, t + s * b, l * b * .97, .4); add('organ', near(d - 2, GOOD[0]), t + s * b, l * b * .97, .3); if (v) add('horn', near(d - 5, GOOD[0]), t + s * b, l * b * .97, .4); s += l; }); add('organ', i === 3 ? -10 : -14, t, s * b, .6); if (v) add('drum', 0, t, .2, .6); caps.push([t, s * b, ph.map(x => x[0]).join(' ').replace('o rri', 'orri'), ANTHEM_EN[i]]); T += s * b + .35; }); T += 2.5;
  } else if (style === 'count') {
    const e = .24, base = [0, 2, 4, 4, 2, 1, 0]; COUNT.forEach(([l, en], i) => { const sy = l.split(' '), ds = sy.map((_, k) => [k === sy.length - 1 ? [4, 4, 6, 0, 7, 0][i] : base[(k + i) % 7] + (i % 3), k === sy.length - 1 ? 3 * e : e]), d = ds.reduce((s, x) => s + x[1], 0); [0, 1].forEach(rep => { const kids = rep ? [2, 3] : [3]; line(sy, ds, T, kids, .7, 0); let s = 0; ds.forEach(([dd, dl]) => { add('glock', dd + 7, T + s, dl, .3); s += dl; }); add('pluck', -7, T, .4, .5); add('pluck', -3, T + 2 * e, .4, .4); caps.push([T, d, words(l), en]); T += Math.ceil(d / e / 2) * 2 * e; }); }); T += 1;
  } else {
    const e = r.range(.235, .27), v = VERSES[O.hash(seed) % 3], tn = [0, 1].map(k => phrase(r, 2, 5, k ? 5 : 0, k ? 1 : 4, k ? 0 : 4, [0, 0]).map(x => x[0])), order = v.concat(v.length > 3 && r.chance(.5) ? [v[0]] : []);
    const fit = (sy, up) => { const n = sy.length, src = tn[up], total = 10; let ls = sy.map(() => 1), left = total - n; ls[n - 1] += Math.min(3, left); left = total - ls.reduce((a, b) => a + b, 0); for (let i = 0; left > 0; i = (i + 2) % (n - 1 || 1)) { ls[i]++; left--; } return sy.map((_, i) => [i === n - 1 ? (up ? 0 : 4) : src[Math.floor(i / n * src.length)], ls[i] * e]); };
    const stroke = (t, bars) => { for (let b = 0; b < bars; b++) { add('drum', 0, t + b * 5 * e, .2, .8); add('knock', 0, t + (b * 5 + 3) * e, .1, .3); add('shaker', 0, t + (b * 5 + 1) * e, .3, .25); } };
    stroke(0, 2); add('drone', -14, 0, 10 * e, .35); T = 10 * e;
    order.forEach(([call, ans, en], i) => { const c = call.split(' '), a = ans.split(' '), lead = i % 2 ? 2 : 0; line(c, fit(c, 0), T, [lead], .85); line(a, fit(a, 1), T + 10 * e, [0, 1, 2, 3], 1); stroke(T, 4); add('drone', -14, T, 20 * e, .35); if (i > 1) add('horn', -7 + 4, T + 10 * e, 9 * e, .22); const [e1, e2] = split(en); caps.push([T, 10 * e, words(call), e1], [T + 10 * e, 10 * e, words(ans), e2]); T += 20 * e; if (i % 2) { const f = tune(seed + i, 5, { bars: 2 }); f.a.forEach(([d, t, l]) => { if (t < 20) add('fiddle', d, T + t * e, l * e * .9, .45); }); stroke(T, 4); add('drone', -14, T, 20 * e, .35); T += 20 * e; } }); T += 1.5;
  }
  N.sort((a, b) => a[2] - b[2]); return { dur: T, notes: N, sing, caps, room: style === 'anthem' ? [.35, 1.7] : [.18, 1.1] };
}
const split = en => { const i = en.search(/[.?!] /); return i < 0 ? [en, ''] : [en.slice(0, i + 1), en.slice(i + 2)]; };
const W2 = 'ayalo belu mumo aya omu shila kena hesha ema hoba momo tamu kiza liga hama pishi goma teva tavo olu lani'.split(' ');
function words(s) { let o = s; for (const w of W2) { const y = SPL[w] || (SPL[w] = w.match(/[^aeiou]*[aeiou]+(?:n(?![aeiou]))?/g).join(' ')); o = o.replace(new RegExp('\\b' + y + '\\b', 'g'), w); } return o; }
const SPL = {};

// ---------- noises ----------
const FX = {
  sea(b, p, r, nz) { let l1 = 0, l2 = 0, l3 = 0; const w = p.rough == null ? .4 : p.rough; for (let i = 0; i < b.length; i++) { const t = (p.at || 0) + i / SR, s = Math.pow(.5 + .5 * Math.sin(TAU * t / 8.3 + Math.sin(t * .21) * 1.4), 2.2), s2 = Math.pow(.5 + .5 * Math.sin(TAU * t / 5.7 + 2), 3), x = nz(); l1 += (x - l1) * (.04 + .22 * s); l2 += (x - l2) * .02; l3 += (l1 - l3) * .012; b[i] = ((l1 - l3) * (.25 + 1.0 * s + .5 * s2 * w) + l2 * (.5 + w)) * .55; } },
  wind(b, p, r, nz) { let x1 = 0, y1 = 0, l = 0; for (let i = 0; i < b.length; i++) { const t = (p.at || 0) + i / SR, f = 380 + 170 * Math.sin(t * .7) + 110 * Math.sin(t * 1.9 + 1), a = .5 + .3 * Math.sin(t * .53) + .2 * Math.sin(t * 1.37), q = 2 * Math.sin(Math.PI * f / SR), n = nz(); l += q * x1; const h = n * .25 - l - .12 * x1; x1 += q * h; b[i] = x1 * a * .5; } },
  rain(b, p, r, nz) { let l = 0, d = 0; for (let i = 0; i < b.length; i++) { const x = nz(); l += (x - l) * .5; if (r() < .0016) d = r() * .9; d *= .93; b[i] = (x - l) * .09 + d * nz() * .35; } },
  horn(b, p) { const L = b.length / SR, d = Math.min(p.len || 3.4, L - .4); [2, 3, 4, 5, 6, 8].forEach((h, k) => note(b, 'brass', H8 / 8 * h, 0, d - .5, [.9, .55, .35, .2, .16, .08][k] * 1.4)); note(b, 'horn', H8 / 8 * 1.5, d - .5, .45, 1.2); room(b, .5, 2.4); },
  tick(b, p, r, nz) { for (let k = 0; k < b.length / SR; k++) { const i0 = k * SR; for (let i = 0; i < 500 && i0 + i < b.length; i++) b[i0 + i] += (Math.sin(i * (k % 2 ? .62 : .75)) * .5 + nz() * .4) * Math.exp(-i / (k % 2 ? 60 : 80)) * .35; } },
  kettle(b, p, r, nz) { let l = 0, ph = 0, ph2 = 0; const L = b.length; for (let i = 0; i < L; i++) { const u = i / L, x = nz(); l += (x - l) * (.05 + .3 * u); const a = Math.max(0, u - .45) * 1.6, off = u > .93 ? (1 - u) / .07 : 1; ph += (1650 + 700 * Math.min(1, a * 1.6) + 25 * Math.sin(i * .003)) / SR; ph2 += 2 * (1650 + 700 * a) / SR; b[i] = (l * .25 * (.3 + u) + Math.sin(TAU * ph) * a * .22 + Math.sin(TAU * ph2) * a * .05) * off; } },
  sheep(b, p, r) { const v = { f0: 210 + r.range(-50, 90), size: 1.05, range: .5, breath: .3, creak: .8 }; const n = Math.floor(b.length / SR / 3.4) + 1; for (let k = 0; k < n; k++) { const pl = SP.planSong([['be', v.f0 * r.range(.8, 1.3), r.range(.5, .9)]], Object.assign({}, v, { vib: .045 })), x = SP.render(pl), i0 = Math.floor((k * 3.4 + r() * 2) * SR), g = r.range(.15, .5); for (let i = 0; i < x.length && i0 + i < b.length; i++) b[i0 + i] += x[i] * g * (1 + .7 * Math.sin(i / SR * TAU * 9)); } room(b, .15); },
  snore(b, p, r, nz) { let l = 0, y1 = 0, x1 = 0; const per = 4.6; for (let i = 0; i < b.length; i++) { const t = ((p.at || 0) + i / SR) % per, inn = t < 1.7 ? Math.sin(Math.PI * t / 1.7) : 0, out = t > 2.1 && t < 3.9 ? Math.sin(Math.PI * (t - 2.1) / 1.8) : 0, x = nz(), fl = .5 + .5 * Math.sign(Math.sin(TAU * 27 * t)); const f = inn ? 520 : 900, q = 2 * Math.sin(Math.PI * f / SR); l += q * x1; const h = x * (inn * (.25 + .75 * fl) * .6 + out * .22) - l - .35 * x1; x1 += q * h; b[i] = x1 * .5; } },
  gulls(b, p, r) { const n = 1 + Math.floor(b.length / SR / 2.5); for (let k = 0; k < n; k++) { const t0 = r() * (b.length / SR - 1.5), m = 1 + r.int(4), g = r.range(.05, .2), f = r.range(900, 1300); for (let j = 0; j < m; j++) { let ph = 0; const L = .28 * SR, i0 = Math.floor((t0 + j * .36) * SR); for (let i = 0; i < L && i0 + i < b.length; i++) { const u = i / L, ff = f * (1 + .7 * Math.sin(Math.PI * Math.min(1, u * 1.4)) - .3 * u); ph += ff / SR; b[i0 + i] += (Math.sin(TAU * ph) + .6 * Math.sin(2 * TAU * ph) + .4 * Math.sin(3 * TAU * ph)) * Math.sin(Math.PI * u) * g; } } } room(b, .3, 1.8); },
  engine(b, p, r, nz) { let l = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, k = (t * 7.4) % 1; l += (nz() - l) * .12; b[i] = (Math.sin(TAU * 58 * t + 2 * Math.sin(TAU * 7.4 * t)) * Math.exp(-k * 5) * .5 + l * Math.exp(-k * 8) * .9 + l * .15) * .6; } },
  pips(b, p) { for (let k = 0; k < 6; k++) { const L = (k === 5 ? .5 : .1) * SR, i0 = k * SR; for (let i = 0; i < L && i0 + i < b.length; i++) b[i0 + i] = Math.sin(TAU * H8 * 3 * i / SR) * .32 * Math.min(1, i / 60, (L - i) / 60); } },
  second(b, p) { // the time station: a tick for every second, none for the last, a long note on the minute
    for (let k = 0; k < p.n; k++) { const s = p.from + k; if (s % 60 === 59) continue; const long = s % 60 === 0, L = (long ? .6 : .012) * SR, i0 = k * SR; for (let i = 0; i < L && i0 + i < b.length; i++) b[i0 + i] = Math.sin(TAU * H8 * (long ? 3 : 4) * i / SR) * (long ? .32 : .4) * Math.min(1, i / 20, (L - i) / 20); } },
  morse(b, p) { const dot = p.dot || .1; for (const [t, l] of morse(p.code, dot)) for (let i = 0, i0 = Math.floor(t * SR); i < l * SR && i0 + i < b.length; i++) b[i0 + i] = Math.sin(TAU * (p.f || H8 * 2) * i / SR) * .4 * Math.min(1, i / 80, (l * SR - i) / 80); },
  tone(b, p) { for (let i = 0; i < b.length; i++) b[i] = Math.sin(TAU * p.f * i / SR) * .35 * Math.min(1, i / 100, (b.length - i) / 100); },
  door(b, p, r, nz) { let ph = 0; for (let i = 0; i < .7 * SR && i < b.length; i++) { const u = i / SR; ph += (300 + 240 * Math.sin(u * 9) + 90 * nz()) / SR; b[i] += (ph % 1 - .5) * .1 * Math.sin(Math.PI * u / .7); } note(b, 'stamp', 100, .75, .1, 1); note(b, 'knock', 100, .8, .1, .7); room(b, .2); },
  crackle(b, p, r, nz) { let d = 0, l = 0; for (let i = 0; i < b.length; i++) { if (r() < .0011) d = r() * r() * 1.3; d *= .8; const x = nz(); l += (x - l) * .3; const spin = (i / SR) % 1.8; b[i] = d * x + (x - l) * .02 + (spin < .004 ? x * .35 : 0); } },
  cup(b, p) { note(b, 'glock', 2100, .05, .1, .5); note(b, 'glock', 2650, .22, .1, .3); note(b, 'tap', 0, .4, .1, .3); },
  static(b, p, r, nz) { for (let i = 0; i < b.length; i++) b[i] = nz() * .12; },
  bark(b, p, r) { [0, .32].concat(r.chance(.5) ? [.9] : []).forEach(t => { const x = SP.render(SP.planSong([['wau', 260, .14]], { f0: 260, size: .9, creak: 1, breath: .5 })), i0 = Math.floor(t * SR); for (let i = 0; i < x.length && i0 + i < b.length; i++) b[i0 + i] += x[i] * .8; }); room(b, .15); }
};
const CODE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
function morse(text, dot) { const o = []; let t = .05; for (const ch of text) { if (ch === ' ') { t += 4 * dot; continue; } for (const c of CODE[ch]) { const l = (c === '.' ? 1 : 3) * dot; o.push([t, l]); t += l + dot; } t += 2 * dot; } o.end = t; return o; }

// ---------- turning one part of a programme into sound ----------
function mixInto(b, x, t, g) { const i0 = Math.floor(t * SR); for (let i = Math.max(0, -i0); i < x.length && i0 + i < b.length; i++) b[i0 + i] += x[i] * g; }
function render(p) {
  let b;
  if (p.kind === 'say') { b = SP.render(SP.plan(p.say, p.voice)); if (p.room) { const c = new Float32Array(b.length + SR * .5); c.set(b); room(c, p.room, 1.2); b = c; } }
  else if (p.kind === 'notes') { const tail = p.room ? 1.6 : .8; b = new Float32Array(Math.ceil((p.dur + tail) * SR)); for (const n of p.notes) note(b, n[0], n[1], n[2], n[3], n[4]); for (const s of p.sing || []) mixInto(b, SP.render(SP.planSong(s.notes, s.voice)), s.t, s.g); if (p.room) room(b, p.room[0], p.room[1]); const f = .25 * SR; for (let i = 0; i < f; i++) b[b.length - 1 - i] *= i / f; let pk = 0; for (let i = 0; i < b.length; i++) { const x = b[i] * .95; b[i] = x / Math.sqrt(1 + x * x); } }
  else { b = new Float32Array(Math.ceil(p.dur * SR)); const r = O.rng(p.name + (p.seed || 0)); FX[p.name](b, p, r, noiseGen(p.name + (p.seed || 0))); }
  const g = p.g == null ? 1 : p.g, fi = (p.fade || 0) * SR, L = b.length; if (g !== 1 || fi) for (let i = 0; i < L; i++) b[i] *= g * (fi ? Math.min(1, i / fi, (L - i) / fi) : 1);
  return b;
}
// Cut a long piece into parts of a few seconds, so nothing has to be computed long before it's heard
function cut(pc, size) {
  size = size || 5; const o = [], n = Math.max(1, Math.ceil(pc.dur / size)); for (let k = 0; k < n; k++) o.push({ t: k * size, dur: Math.min(size, pc.dur - k * size), kind: 'notes', notes: [], sing: [], room: pc.room });
  const at = t => Math.min(n - 1, Math.floor(t / size + 1e-6)); for (const x of pc.notes) { const k = at(x[2]); o[k].notes.push([x[0], x[1], x[2] - k * size, x[3], x[4]]); o[k].dur = Math.max(o[k].dur, x[2] - k * size + x[3]); }
  for (const s of pc.sing || []) { const k = at(s.t), d = s.notes.reduce((q, x) => q + x[2], .3); o[k].sing.push(Object.assign({}, s, { t: s.t - k * size })); o[k].dur = Math.max(o[k].dur, s.t - k * size + d); }
  return o.filter(x => x.notes.length || x.sing.length);
}

const api = { SR, H8, hz, piece, cut, render, room, note, title, TITLES, morse, FX, tune, words, VERSES };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OMusic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
