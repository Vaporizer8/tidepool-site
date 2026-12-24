// A drawing language in which any text at all is a program.
// Vowels make marks, consonants decide how the next marks come out, and every line of the text is
// read round and round until the pen is back where it started (or never will be).
// No DOM in here: runs in the browser and in Node (see check.js).
(function (root) {
'use strict';
const RAD = Math.PI / 180, TWIN = 1.5, NEST = .62, GROW = 1.05;

// letter: [short name, what it does]
const LETTERS = {
  a: ['arc', 'draws a curve, bending 60° to the left'],
  b: ['bigger', 'makes everything half as big again, until the word ends'],
  c: ['colour', 'dips the pen in the next colour'],
  d: ['diagonal', 'turns 45° left'],
  e: ['loop', 'draws a loop-the-loop, one step forward'],
  f: ['flip', 'swaps left and right from here on'],
  g: ['grow', 'makes everything 5% bigger, for good'],
  h: ['hop', 'moves one step without drawing'],
  i: ['line', 'draws a straight line, one step forward'],
  j: ['jump back', 'moves one step backwards without drawing'],
  k: ['kink', 'turns 144° left, the corner of a star'],
  l: ['left', 'turns 30° left'],
  m: ['mark', 'remembers this spot'],
  n: ['nudge', 'turns 10° left'],
  o: ['ring', 'draws a circle around the pen, which stays put'],
  p: ['paint', 'fills in what the word has drawn since the last paint'],
  q: ['quarter', 'turns 90° left'],
  r: ['right', 'turns 30° right'],
  s: ['smaller', 'makes everything a third smaller, until the word ends'],
  t: ['third', 'turns 120° left, the corner of a triangle'],
  u: ['bowl', 'draws a half circle that dips to the right, one step forward'],
  v: ['veer', 'turns 137.5° left, the angle sunflowers use'],
  w: ['wobble', 'turns a little, by a different amount every time'],
  x: ['nest', 'puts the whole word inside itself, smaller, and so on down'],
  y: ['twig', 'draws a forked twig, and the pen stays put'],
  z: ['zip back', 'goes back to the last mark, or to where the word began']
};
const TURN = {d: 45, k: 144, l: 30, n: 10, q: 90, r: -30, t: 120, v: 137.5};
const VOWELS = 'aeiouy';

// Any character that isn't a-z, a digit, a space or punctuation borrows one of the 26 letters.
function letterOf(ch) {
  const c = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace('ß', 's').replace('ø', 'o').replace('æ', 'a').replace('œ', 'o').replace('ł', 'l').replace('ı', 'i');
  if (/^[a-z]/.test(c)) return c[0];
  if (/[\p{L}\p{S}]/u.test(ch)) return String.fromCharCode(97 + ch.codePointAt(0) % 26);
  return '';
}

// text -> lines of words; a word is {times, items:[{c, at, times}]}. `at` is the index in Array.from(text).
function parse(text) {
  const lines = [[]];
  let word = null, num = '', pending = 1;
  const endWord = () => {
    if (word && word.items.length) lines[lines.length - 1].push(word);
    else if (num) pending = Math.min(99, +num);       // a number standing alone repeats the next word
    word = null; num = '';
  };
  Array.from(text).forEach((ch, at) => {
    if (ch === '\n') { endWord(); pending = 1; lines.push([]); return; }
    if (/\s/.test(ch)) { endWord(); return; }
    if (/[0-9]/.test(ch)) { num = (num + ch).slice(-4); return; }
    const c = letterOf(ch);
    if (!c) return;
    if (!word) { word = {times: pending, items: []}; pending = 1; }
    word.items.push({c, at, times: num ? Math.min(99, +num) : 1});
    num = '';
  });
  endWord();
  return lines.filter(l => l.length);
}

const CAP = 45000;      // most marks in one line of text
const N = {a: 12, e: 32, o: 60, u: 24};

function runLine(words, opt) {
  const cap = opt.cap || CAP, ops = [];
  let x = 0, y = 0, h = 90, flip = 1, colour = 0, scale = 1, count = 0, wob = 0, cut = false;
  let paths = [], pathOpen = false;
  const has = c => words.some(w => w.items.some(i => i.c === c));
  const silent = !words.some(w => w.items.some(i => VOWELS.includes(i.c)));
  const wobble = () => {            // repeatable noise, different at every use
    wob++; const s = Math.sin(wob * 127.1 + words[0].items.length * 11.7) * 43758.5453;
    return ((s - Math.floor(s)) - .5) * 50;
  };
  const turn = a => { h += a * flip; };
  const mark = (pts, at, sz, joins) => {
    ops.push({pts, col: colour, sz, at});
    if (joins && pathOpen) { const p = paths[paths.length - 1]; for (let i = 2; i < pts.length; i++) p.push(pts[i]); }
    else paths.push(pts.slice());
    pathOpen = joins;
    if (++count > cap) cut = true;
  };
  const draw = (c, at, sz) => {
    const co = Math.cos(h * RAD), si = Math.sin(h * RAD);
    const P = (f, s) => { s *= flip; return [x + sz * (f * co - s * si), y + sz * (f * si + s * co)]; };
    const pts = [];
    if (c === 'i') pts.push(x, y, ...P(1, 0));
    else if (c === 'a') for (let i = 0; i <= N.a; i++) { const t = i / N.a * Math.PI / 3; pts.push(...P(Math.sin(t), 1 - Math.cos(t))); }
    else if (c === 'e') for (let i = 0; i <= N.e; i++) { const t = i / N.e; pts.push(...P(t + .3 * Math.sin(2 * Math.PI * t), .3 * (1 - Math.cos(2 * Math.PI * t)))); }
    else if (c === 'u') for (let i = 0; i <= N.u; i++) { const t = i / N.u * Math.PI; pts.push(...P(.5 - .5 * Math.cos(t), -.5 * Math.sin(t))); }
    else if (c === 'o') { for (let i = 0; i <= N.o; i++) { const t = i / N.o * 2 * Math.PI; pts.push(...P(.5 * Math.cos(t), .5 * Math.sin(t))); } mark(pts, at, sz, false); return; }
    else if (c === 'y') { pts.push(...P(.5, 0), ...P(.93, .25)); const q = [...P(.5, 0), ...P(.93, -.25)]; mark([x, y, ...pts], at, sz, false); ops[ops.length - 1].more = q; return; }
    mark(pts, at, sz, true);
    x = pts[pts.length - 2]; y = pts[pts.length - 1];
    if (c === 'a') turn(60);
  };
  const readWord = (word, size, depth, deepest) => {
    const x0 = x, y0 = y, h0 = h, f0 = flip, stack = [], outer = paths;
    paths = []; pathOpen = false;
    for (const it of word.items) for (let n = 0; n < it.times; n++) {
      if (cut) break;
      const c = it.c;
      if (VOWELS.includes(c)) draw(c, it.at, size * scale);
      else if (TURN[c]) turn(TURN[c]);
      else if (c === 'b') size *= TWIN;
      else if (c === 's') size /= TWIN;
      else if (c === 'c') colour++;
      else if (c === 'f') flip = -flip;
      else if (c === 'g') scale *= GROW;
      else if (c === 'w') h += wobble();
      else if (c === 'h' || c === 'j') {
        const d = (c === 'h' ? 1 : -1) * size * scale, a = [x, y];
        x += d * Math.cos(h * RAD); y += d * Math.sin(h * RAD); pathOpen = false;
        if (silent) { ops.push({pts: [...a, x, y], col: colour, sz: size * scale, at: it.at, ghost: true}); if (++count > cap) cut = true; }
      }
      else if (c === 'm') stack.push([x, y, h, flip]);
      else if (c === 'z') { [x, y, h, flip] = stack.pop() || [x0, y0, h0, f0]; pathOpen = false; }
      else if (c === 'p') { if (paths.length) { ops.push({fill: paths, col: colour, sz: size * scale, at: it.at}); if (++count > cap) cut = true; } paths = []; pathOpen = false; }
      else if (c === 'x' && depth < deepest) {
        const keep = colour; colour++;
        readWord(word, size * NEST, depth + 1, deepest);
        colour = keep; pathOpen = false;
      }
    }
    paths = outer; pathOpen = false;
  };
  // how deep x goes: as deep as it can without drawing more than a few thousand marks
  const nestOf = word => {
    let k = 0; for (const i of word.items) if (i.c === 'x') k += i.times;
    return !k ? 0 : k === 1 ? 9 : Math.max(1, Math.min(8, Math.floor(Math.log(opt.nest || 2500) / Math.log(k))));
  };
  const nests = words.map(nestOf);
  const readAll = () => { words.forEach((w, i) => { for (let n = 0; n < w.times; n++) readWord(w, 1, 0, nests[i]); }); };

  const snap = () => ({x, y, h, flip, scale});
  const mod = a => { a %= 360; if (a < 0) a += 360; return a > 359.9999 || a < 1e-4 ? 0 : a; };
  const same = s => Math.hypot(s.x, s.y) < 1e-6 && mod(s.h - 90) === 0 && s.flip === 1 && Math.abs(s.scale - 1) < 1e-9;
  const snaps = [snap()];
  const wobbly = has('w'), moves = [...'aeiuyhj'].some(has);   // rings alone never go anywhere
  let kind = '', reads = 0;
  const maxReads = opt.reads || (wobbly ? 24 : 720);
  while (!kind) {
    readAll(); reads++;
    const s = snap(); snaps.push(s);
    if (cut) kind = 'cut';
    else if (!moves) kind = 'still';
    else if (same(s)) kind = 'closes';
    else if (s.scale > 40) kind = 'grows';
    else if (Math.abs(s.scale - 1) < 1e-9 && s.flip === 1 && mod(s.h - 90) === 0 && !wobbly && reads <= 2) kind = 'walks';
    else if (reads >= maxReads) kind = wobbly ? 'wobbles' : 'stops';
  }
  // the heading change of one reading (two, when the reading flips), as the pen ends up facing
  const first = snaps[1], T = first.flip === 1 ? first : snaps[2] || first;
  const net = mod(first.h - 90);
  const out = {ops, kind, reads, net: net > 180 ? net - 360 : net, flips: first.flip === -1, scale: first.scale, silent, period: T === first ? 1 : 2};

  if (kind === 'walks') {
    // It would go on for ever. Lay it out like handwriting: along the row, then the next row.
    const per = reads, dx = T.x, dy = T.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const ca = Math.cos(-ang), sa = Math.sin(-ang);
    const spin = p => { for (let i = 0; i < p.length; i += 2) { const a = p[i], b = p[i + 1]; p[i] = a * ca - b * sa; p[i + 1] = a * sa + b * ca; } };
    const eachPts = (list, f) => list.forEach(o => { if (o.fill) o.fill.forEach(f); else { f(o.pts); if (o.more) f(o.more); } });
    let b = [1e9, 1e9, -1e9, -1e9];
    const grab = p => { for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[2] = Math.max(b[2], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[3] = Math.max(b[3], p[i + 1]); } };
    eachPts(ops, spin); eachPts(ops, grab);
    const wide = b[2] - b[0], tall = Math.max(b[3] - b[1], .02), row = tall * 1.18 + .15, once = ops.length;
    let across = 1, rows = 1;
    const fits = () => (across * per + per) * rows * once / per < cap;
    // grow the page until it's about square and holds a decent stretch of the walk
    for (let g = 0; g < 60; g++) {
      const W = wide + (across - 1) * len, H = rows * row;
      if (across * rows >= (opt.alone === false ? 8 : 26) || !fits()) break;
      if (opt.alone === false || W <= H) across++; else rows++;
    }
    for (let i = 1; i <= (across * rows - 1) * per; i++) readAll();
    out.reads = across * rows * per;
    eachPts(ops.slice(once), spin);
    ops.forEach((o, i) => {
      const chunk = Math.floor(i / once), r = Math.floor(chunk / across);
      eachPts([o], p => { for (let j = 0; j < p.length; j += 2) { p[j] -= r * across * len; p[j + 1] -= r * row; } });
    });
    out.rows = rows;
  }
  // The still point the picture turns (and grows) around, when there is one.
  if (!wobbly && kind !== 'walks') {
    const a = (T.h - 90) * RAD, re = 1 - T.scale * Math.cos(a), im = -T.scale * Math.sin(a), d = re * re + im * im;
    if (d > 1e-9) out.centre = [(T.x * re + T.y * im) / d, (T.y * re - T.x * im) / d];
  }
  return out;
}

function boundsOf(ops) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const f = p => { for (let i = 0; i < p.length; i += 2) { if (p[i] < b[0]) b[0] = p[i]; if (p[i] > b[2]) b[2] = p[i]; if (p[i + 1] < b[1]) b[1] = p[i + 1]; if (p[i + 1] > b[3]) b[3] = p[i + 1]; } };
  for (const o of ops) if (o.fill) o.fill.forEach(f); else { f(o.pts); if (o.more) f(o.more); }
  return b[0] > b[2] ? null : b;
}

// Run a whole text. Lines of text are layers, laid centre on centre.
function run(text, opt = {}) {
  const lines = parse(text);
  const layers = lines.map(w => {
    // a word with several nests can outgrow the page: then nest less deeply and try again
    let r, nest = opt.nest || 2500;
    do { r = runLine(w, {...opt, nest, alone: lines.length < 2}); nest /= 5; } while (r.kind === 'cut' && nest > 3);
    return r;
  });
  const ops = [];
  layers.forEach((l, k) => {
    const b = boundsOf(l.ops), c = l.centre || (b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : [0, 0]);
    const f = p => { for (let i = 0; i < p.length; i += 2) { p[i] -= c[0]; p[i + 1] -= c[1]; } };
    l.start = ops.length;
    for (const o of l.ops) { o.layer = k; if (o.fill) o.fill.forEach(f); else { f(o.pts); if (o.more) f(o.more); } ops.push(o); }
    l.end = ops.length;
  });
  return {ops, layers, bounds: boundsOf(ops)};
}

const api = {LETTERS, TURN, VOWELS, letterOf, parse, run, boundsOf};
if (typeof module !== 'undefined') module.exports = api; else root.AnyWord = api;
})(typeof window !== 'undefined' ? window : globalThis);
