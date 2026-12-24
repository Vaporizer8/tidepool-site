// The quiet table: rules, solver and generator. Runs in the page and in Node.
//
// A table is {n, cups:[{r,c,h}], guests:'RC' | 'RCH'}. The coin is under one cup.
// Rowan (R) was told its row, Colette (C) its column, Hugh (H) its hue.
// At every bell, all guests who are sure raise a hand together. Everybody sees who did.
// An answer is a bitmask: bit g is set when guest g has a hand up.
(function (root) {
'use strict';
const KEY = { R: 'r', C: 'c', H: 'h' };

// What each guest would do at one bell, for every cup in `live` (indices still possible for all to see).
function answers(t, live) {
  const g = t.guests.length, count = [];
  for (let i = 0; i < g; i++) {
    const m = {}, k = KEY[t.guests[i]];
    for (const x of live) m[t.cups[x][k]] = (m[t.cups[x][k]] || 0) + 1;
    count.push(m);
  }
  const out = new Map();
  for (const x of live) {
    let a = 0;
    for (let i = 0; i < g; i++) if (count[i][t.cups[x][KEY[t.guests[i]]]] === 1) a |= 1 << i;
    out.set(x, a);
  }
  return out;
}

// The whole evening with the coin under cup x, as a list of bells {live, all, answer}: the cups
// still possible for anyone at the table, what the guests would do for each, and what they do.
// It ends once the hands can never change again. Evenings are worked out once per table.
const memo = new WeakMap();
function evening(t, x) {
  if (!memo.has(t)) memo.set(t, []);
  const seen = memo.get(t);
  if (seen[x]) return seen[x];
  const bells = [];
  let live = t.cups.map((_, i) => i), last = -1;
  for (;;) {
    const all = answers(t, live), answer = all.get(x);
    const next = live.filter(y => all.get(y) === answer);
    const stuck = next.length === live.length;
    if (!stuck || answer !== last) bells.push({ live, all, answer });
    if (stuck) return seen[x] = bells;
    live = next; last = answer;
  }
}

// The cups that fit a heard evening. heard[b] is an answer, or null for a bell you missed.
// (Every evening is played out in full for each cup, so a missed bell needs no special care.)
function fits(t, heard) {
  return t.cups.map((_, i) => i).filter(x => mismatch(t, x, heard) < 0);
}
// First bell (from 0) at which cup x would have looked different from what was heard, or -1.
function mismatch(t, x, heard) {
  const e = evening(t, x);
  for (let b = 0; b < heard.length; b++) if (heard[b] !== null && at(e, b) !== heard[b]) return b;
  return -1;
}
// The answer at bell b. After the evening's last useful bell the same hands stay as they were.
function at(bells, b) {
  if (b < bells.length) return bells[b].answer;
  return bells[bells.length - 1].answer;
}

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (R, n) => Math.floor(R() * n);

function randomTable(R, n, k, hues) {
  const cells = Array.from({ length: n * n }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const j = pick(R, i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const cups = cells.slice(0, k).sort((a, b) => a - b).map(v => ({ r: v / n | 0, c: v % n, h: hues ? pick(R, hues) : 0 }));
  return { n, cups, guests: hues ? 'RCH' : 'RC' };
}

// A puzzle: a table, a coin and what you heard, with exactly one cup that fits.
// want: {n, k:[lo,hi], hues, bells:[lo,hi], missed:bool}
function generate(seed, want) {
  const R = rng(seed);
  for (let tries = 1; ; tries++) {
    const t = randomTable(R, want.n, want.k[0] + pick(R, want.k[1] - want.k[0] + 1), want.hues);
    if (new Set(t.cups.map(c => c.r)).size < want.n || new Set(t.cups.map(c => c.c)).size < want.n) continue;
    const good = [];
    t.cups.forEach((_, x) => {
      const p = puzzle(t, x, want, R);
      if (p) good.push(p);
    });
    if (good.length) return Object.assign(good[pick(R, good.length)], { tries });
  }
}
function puzzle(t, x, want, R) {
  const e = evening(t, x);
  let heard = e.map(b => b.answer);
  // Stop as soon as the coin is settled: later bells would tell you nothing.
  let m = 1;
  while (m <= heard.length && fits(t, heard.slice(0, m)).length > 1) m++;
  if (m > heard.length) return null;
  if (!want.missed) {
    if (m < want.bells[0] || m > want.bells[1]) return null;
    return { t, coin: x, heard: heard.slice(0, m) };
  }
  // Miss one bell. Hands never go down, so a silent bell after it would give it away for free:
  // keep it only if at least two other answers there would also agree with the bells around it.
  const opts = [];
  for (let b = 0; b < heard.length - 1; b++) {
    const before = b ? heard[b - 1] : 0, after = heard[b + 1];
    const others = new Set([...e[b].all.values()].filter(a => a !== heard[b] && (a & before) === before && (a & after) === a));
    if (others.size < 2) continue;
    const h = heard.slice(); h[b] = null;
    let q = b + 2;
    while (q <= h.length && fits(t, h.slice(0, q)).length > 1) q++;
    if (q > h.length || q < want.bells[0] || q > want.bells[1]) continue;
    opts.push(h.slice(0, q));
  }
  return opts.length ? { t, coin: x, heard: opts[pick(R, opts.length)] } : null;
}

// Bells until the first hand goes up, for cup x. Infinity if nobody ever will.
function silence(t, x) {
  const e = evening(t, x);
  const b = e.findIndex(q => q.answer);
  return b < 0 ? Infinity : b;
}

// A stored level back into a table.
function unpack(l) {
  return { n: l.n, guests: l.guests, cups: l.cups.split(' ').map(s => ({ r: +s[0], c: +s[1], h: +s[2] })) };
}
// Tables with the longest possible silence (tools/longest.js). Letters are hues, dots empty places.
const RECORDS = {
  RC3: 'a.. aa. .aa', RC4: 'a... aa.. .aa. ..aa', RC5: 'a.... aa... .aa.. ...aa ..aaa',
  RC6: 'a.a... a...a. .a.a.a ....a. ..a..a .a.a..',
  RCH3: 'cbc bba a..', RCH4: 'bad. .aad ..ba d..c', RCH5: 'e..c. ab... cdd.. ...bc ceca.',
  RCH6: 'df.... .ea.be c....d cc.b.e ...aff ..c...',
};
function record(key) {
  const rows = RECORDS[key].split(' '), cups = [];
  rows.forEach((s, r) => [...s].forEach((ch, c) => { if (ch !== '.') cups.push({ r, c, h: ch.charCodeAt(0) - 97 }); }));
  return { n: rows.length, guests: key.slice(0, -1), cups };
}

const api = { unpack, record, RECORDS,  KEY, answers, evening, fits, mismatch, at, rng, randomTable, generate, silence };
if (typeof module !== 'undefined') module.exports = api; else root.Table = api;
})(this);
