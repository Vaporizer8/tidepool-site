// Cairn: rules, solver and generator. Works in the browser and in node.
// A puzzle is a list of cairns, each a string of letters from the bottom stone up.
// A move spells a word (3+ letters) by taking stones one at a time from the tops of the cairns.
// Clear every stone to win.
(function (root) {
'use strict';
const MINLEN = 3;

// ---------- dictionary ----------
function Trie() { this.k = {}; this.end = false; }
function buildTrie(words) {
  const t = new Trie();
  for (const w of words) {
    let n = t;
    for (const c of w) n = n.k[c] || (n.k[c] = new Trie());
    n.end = true;
  }
  return t;
}

// ---------- rules ----------
// heights h: how many stones are left on each cairn. The top of cairn i is cols[i][h[i]-1].
function encode(h, base) { let s = 0; for (let i = 0; i < h.length; i++) s += h[i] * base[i]; return s; }
function bases(cols) { const b = []; let m = 1; for (const c of cols) { b.push(m); m *= c.length + 1; } return { b, size: m }; }

// Every distinct (word, resulting heights) you can make from position h.
// Returns [{w, picks:[col...], h:[...]}]. picks is one way to take the stones (the first found).
function moves(cols, h, trie, base) {
  const out = [], seen = new Set(), hh = h.slice(), picks = [];
  (function dfs(node, word) {
    if (node.end && word.length >= MINLEN) {
      const key = word + ':' + encode(hh, base);
      if (!seen.has(key)) { seen.add(key); out.push({ w: word, picks: picks.slice(), h: hh.slice() }); }
    }
    for (let i = 0; i < cols.length; i++) {
      if (!hh[i]) continue;
      const c = cols[i][hh[i] - 1], nx = node.k[c];
      if (!nx) continue;
      hh[i]--; picks.push(i);
      dfs(nx, word + c);
      hh[i]++; picks.pop();
    }
  })(trie, '');
  return out;
}

// Full analysis of a puzzle over every reachable position.
//   par[s]   fewest words that clear position s (Infinity: stuck for good)
//   rnd[s]   chance that a player who picks uniformly among the moves clears it
//   nMoves   how many moves position s has
function solve(cols, trie) {
  const { b, size } = bases(cols);
  const par = new Float64Array(size).fill(-1), rnd = new Float64Array(size), mv = new Map();
  let positions = 0, dead = 0;
  function go(h) {
    const s = encode(h, b);
    if (par[s] >= 0) return s;
    positions++;
    if (h.every(x => x === 0)) { par[s] = 0; rnd[s] = 1; return s; }
    const ms = moves(cols, h, trie, b);
    let best = Infinity, p = 0;
    const kids = [];
    for (const m of ms) {
      const t = go(m.h);
      kids.push(t);
      if (par[t] + 1 < best) best = par[t] + 1;
      p += rnd[t];
    }
    par[s] = best; rnd[s] = ms.length ? p / ms.length : 0;
    if (best === Infinity) dead++;
    mv.set(s, { ms, kids });
    return s;
  }
  const start = go(cols.map(c => c.length));
  return { b, par, rnd, mv, start, positions, dead, enc: h => encode(h, b) };
}

// A winning line from position h: fewest words, ties broken by longer first words.
function bestLine(cols, h, an) {
  const line = []; let s = an.enc(h);
  while (an.par[s] > 0 && an.par[s] < Infinity) {
    const { ms, kids } = an.mv.get(s);
    let bi = -1;
    for (let i = 0; i < ms.length; i++) if (an.par[kids[i]] === an.par[s] - 1 && (bi < 0 || ms[i].w.length > ms[bi].w.length)) bi = i;
    line.push(ms[bi]); s = kids[bi];
  }
  return line;
}

// The greedy player: always the longest word on offer (alphabetical among equals). Does it clear?
function greedy(cols, an) {
  let s = an.start; const line = [];
  for (;;) {
    if (an.par[s] === 0) return { win: true, line };
    const e = an.mv.get(s);
    if (!e || !e.ms.length) return { win: false, line };
    let bi = 0;
    for (let i = 1; i < e.ms.length; i++) { const a = e.ms[i], c = e.ms[bi]; if (a.w.length > c.w.length || (a.w.length === c.w.length && a.w < c.w)) bi = i; }
    line.push(e.ms[bi].w); s = e.kids[bi];
  }
}

// ---------- generator ----------
function rng(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }

// Build a puzzle backwards: choose words whose lengths fill ncols × height exactly, then lay them down
// last word first, each word's last letter first, so spelling them in order takes every stone off.
function generate(seed, ncols, height, common, opt = {}) {
  const R = rng(seed), total = ncols * height;
  const byLen = {}; for (const w of common) (byLen[w.length] || (byLen[w.length] = [])).push(w);
  const maxLen = opt.maxLen || 6, minLen = opt.minLen || 3;
  for (let tries = 0; tries < 1000; tries++) {
    const words = []; let left = total;
    while (left > 0) {
      const lens = [];
      for (let L = minLen; L <= Math.min(maxLen, left); L++) if (byLen[L] && (left - L === 0 || left - L >= minLen)) lens.push(L);
      if (!lens.length) break;
      const L = lens[Math.floor(R() * lens.length)], pool = byLen[L];
      words.push(pool[Math.floor(R() * pool.length)]); left -= L;
    }
    if (left) continue;
    const cols = Array.from({ length: ncols }, () => []);
    for (let wi = words.length - 1; wi >= 0; wi--) {
      const w = words[wi];
      for (let j = w.length - 1; j >= 0; j--) {
        const open = []; for (let i = 0; i < ncols; i++) if (cols[i].length < height) open.push(i);
        cols[open[Math.floor(R() * open.length)]].push(w[j]);
      }
    }
    return { cols: cols.map(c => c.join('')), planted: words };
  }
  return null;
}

const api = { MINLEN, buildTrie, moves, solve, bestLine, greedy, generate, rng, encode, bases };
if (typeof module !== 'undefined') module.exports = api; else root.Cairn = api;
})(this);
