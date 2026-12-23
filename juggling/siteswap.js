// Siteswap: the rules, with no drawing. Works in the browser (window.Siteswap) and in Node (require).
// A vanilla siteswap is a repeating list of throws t0 t1 … t(n-1). The throw made on beat i
// lands on beat i + t(i), ready to be thrown again. Hands alternate: right on even beats, left on odd.
(function (root) {
  'use strict';
  const DIG = '0123456789abcdefghijklmnopqrstuvwxyz';

  // "531", "5 3 1", "b97531" (a = 10, b = 11, …) → [5,3,1]. Returns {throws} or {error}.
  function parse(str) {
    const s = String(str).toLowerCase().replace(/[\s,]+/g, '');
    if (!s) return { error: 'Type some throws, like 531.' };
    if (s.length > 40) return { error: 'That is a long pattern. Forty throws at most.' };
    const throws = [];
    for (const ch of s) {
      const v = DIG.indexOf(ch);
      if (v < 0) return { error: `“${ch}” isn’t a throw. Use digits 0–9, and a, b, c… for 10, 11, 12…` };
      throws.push(v);
    }
    return { throws };
  }
  const fmt = t => t.map(v => DIG[v]).join('');

  // The whole diagnosis: does every beat receive exactly one ball (or none, for a 0)?
  function check(t) {
    const n = t.length, sum = t.reduce((a, b) => a + b, 0);
    const land = t.map((v, i) => (i + v) % n);            // which beat (mod n) each throw lands on
    const hits = Array.from({ length: n }, () => []);
    t.forEach((v, i) => hits[land[i]].push(i));
    const collisions = [], empty = [];
    hits.forEach((from, beat) => { if (from.length > 1) collisions.push({ beat, from }); if (!from.length) empty.push(beat); });
    const valid = collisions.length === 0;
    return { valid, n, sum, balls: valid ? sum / n : sum / n, land, hits, collisions, empty, wholeAverage: sum % n === 0 };
  }

  // Which of the next slots already hold a ball "in the air" as the pattern passes beat 0,
  // assuming it has always been running. Bit j set = a ball lands on beat j.
  function stateAt(t, beat = 0) {
    const n = t.length, H = Math.max(...t, 1);
    const st = [];
    for (let j = 0; j < H; j++) st.push(0);
    for (let k = beat - H; k < beat; k++) {
      const v = t[((k % n) + n) % n], l = k + v;
      if (l >= beat && l - beat < H) st[l - beat] = 1;
    }
    return st;
  }
  const isGround = (t, b) => stateAt(t).slice(0, b).every(x => x) && stateAt(t).slice(b).every(x => !x);
  function groundBeats(t) { // beats (0..n-1) at which the pattern passes through the ground state
    const b = t.reduce((a, c) => a + c, 0) / t.length, out = [];
    for (let i = 0; i < t.length; i++) { const s = stateAt(t, i); if (s.every((x, j) => j < b ? x : !x)) out.push(i); }
    return out;
  }

  // Count period-n patterns with exactly b balls, cyclic shifts counted as different
  // (so 531, 315 and 153 count three times). Plain search over throws with the
  // landing-beat test; used to check the formula (b+1)^n − b^n.
  function countExact(n, b) {
    const used = new Array(n).fill(false);
    let count = 0;
    const total = b * n;
    (function rec(i, left) {
      if (i === n) { if (left === 0) count++; return; }
      for (let v = 0; v <= left; v++) {
        const l = (i + v) % n;
        if (used[l]) continue;
        used[l] = true; rec(i + 1, left - v); used[l] = false;
      }
    })(0, total);
    return count;
  }
  const formula = (n, b) => Math.pow(b + 1, n) - Math.pow(b, n);

  // Smallest period: 3333 → 3, 5151 → 51.
  function primitive(t) {
    const n = t.length;
    for (let p = 1; p <= n; p++) if (n % p === 0 && t.every((v, i) => v === t[i % p])) return t.slice(0, p);
    return t;
  }
  // The rotation jugglers usually write: largest first (531, not 153).
  function canonical(t) {
    let best = t;
    for (let r = 1; r < t.length; r++) {
      const c = t.slice(r).concat(t.slice(0, r));
      for (let i = 0; i < t.length; i++) { if (c[i] !== best[i]) { if (c[i] > best[i]) best = c; break; } }
    }
    return best;
  }

  // Every pattern with b balls, period exactly n, no throw above maxH, one per rotation class.
  function list(b, n, maxH, cap = 400) {
    const out = [], seen = new Set(), used = new Array(n).fill(false), t = [];
    let stopped = false;
    (function rec(i, left) {
      if (stopped) return;
      if (i === n) {
        if (left) return;
        if (primitive(t).length !== n) return;
        const c = fmt(canonical(t));
        if (!seen.has(c)) { seen.add(c); out.push(c); if (out.length >= cap) stopped = true; }
        return;
      }
      for (let v = Math.min(maxH, left); v >= 0; v--) {
        const l = (i + v) % n;
        if (used[l]) continue;
        // the rest must still be able to make up the sum
        if (left - v > maxH * (n - i - 1)) break;
        used[l] = true; t.push(v); rec(i + 1, left - v); t.pop(); used[l] = false;
      }
    })(0, b * n);
    out.sort((a, c) => (a < c ? 1 : -1));
    return { patterns: out, capped: stopped };
  }

  // States for b balls and throws up to h: h-bit strings with b ones. Slot 0 = the ball landing now.
  function states(b, h) {
    const out = [];
    for (let m = 0; m < 1 << h; m++) { let c = 0; for (let j = 0; j < h; j++) c += (m >> j) & 1; if (c === b) out.push(m); }
    return out;
  }
  // From state m, a throw t: if slot 0 is empty you must throw 0; otherwise slot t (counted after
  // the shift) must be free. Returns the new state, or -1 if the throw would collide.
  function step(m, t, h) {
    const has = m & 1, rest = m >> 1;
    if (!has) return t === 0 ? rest : -1;
    if (t < 1 || t > h) return -1;
    if (rest & (1 << (t - 1))) return -1;
    return rest | (1 << (t - 1));
  }
  const mask = arr => arr.reduce((m, x, j) => m | (x ? 1 << j : 0), 0);

  const api = { DIG, parse, fmt, check, stateAt, isGround, groundBeats, countExact, formula, primitive, canonical, list, states, step, mask };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Siteswap = api;
})(typeof window !== 'undefined' ? window : globalThis);
