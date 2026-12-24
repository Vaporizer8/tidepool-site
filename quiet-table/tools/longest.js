// How long can a table stay silent? node longest.js [seconds per size]
// Counts the bells until the first hand, at the coin that makes it latest.
// Two guests: every table up to swapping rows is tried for n = 3, 4, 5 (n = 6 by search).
// Three guests: every table for n = 3, simulated annealing for 4 to 6.
const T = require('../table.js');

// Bells rung when everyone stays silent as long as possible: each bell removes every cup that is alone on a line.
function rounds(g, n, hued) { // g[i] = 0 for no cup, else 1 + hue
  g = g.slice(); let k = 0;
  for (;;) {
    const c = new Int8Array(3 * n), out = [];
    for (let i = 0; i < n * n; i++) if (g[i]) { c[i / n | 0]++; c[n + i % n]++; if (hued) c[2 * n + g[i] - 1]++; }
    for (let i = 0; i < n * n; i++) if (g[i] && (c[i / n | 0] === 1 || c[n + i % n] === 1 || (hued && c[2 * n + g[i] - 1] === 1))) out.push(i);
    if (!out.length) return k;
    k++; for (const i of out) g[i] = 0;
  }
}
const show = (g, n) => { let s = ''; for (let i = 0; i < n * n; i++) s += (g[i] ? 'abcdefg'[g[i] - 1] : '.') + (i % n === n - 1 ? ' ' : ''); return s.trim(); };

function allTwo(n) {
  let best = 0, bg, tried = 0; const g = new Array(n * n).fill(0);
  (function rec(r, from) {
    if (r === n) { tried++; const k = rounds(g, n, false); if (k > best) { best = k; bg = g.slice(); } return; }
    for (let m = from; m < 1 << n; m++) { for (let c = 0; c < n; c++) g[r * n + c] = m >> c & 1; rec(r + 1, m); }
  })(0, 0);
  return { best, bg, tried };
}
function allThree(n) {
  let best = 0, bg, N = (n + 1) ** (n * n);
  for (let v = 0; v < N; v++) { const g = []; for (let i = 0, w = v; i < n * n; i++) { g.push(w % (n + 1)); w = w / (n + 1) | 0; } const k = rounds(g, n, true); if (k > best) { best = k; bg = g; } }
  return { best, bg, tried: N };
}
function anneal(n, hued, secs, seed) {
  const R = T.rng(seed), end = Date.now() + secs * 1000; let best = 0, bg, tried = 0;
  while (Date.now() < end) {
    let g = Array.from({ length: n * n }, () => R() < .5 ? 0 : 1 + (hued ? R() * n | 0 : 0)), k = rounds(g, n, hued);
    for (let i = 0, N = 60000; i < N; i++) {
      const h = g.slice(), T0 = .7 * (1 - i / N) + .08;
      for (let q = 1 + (R() * 2 | 0); q--;) h[R() * n * n | 0] = R() < .45 ? 0 : 1 + (hued ? R() * n | 0 : 0);
      const m = rounds(h, n, hued); tried++;
      if (m >= k || R() < Math.exp((m - k) / T0)) { g = h; k = m; if (k > best) { best = k; bg = g; } }
    }
  }
  return { best, bg, tried };
}
const secs = +process.argv[2] || 12, only = process.argv[3];
const jobs = { '2,3': () => allTwo(3), '2,4': () => allTwo(4), '2,5': () => allTwo(5), '2,6': () => anneal(6, false, secs, 1), '3,3': () => allThree(3), '3,4': () => anneal(4, true, secs, 2), '3,5': () => anneal(5, true, secs, 3), '3,6': () => anneal(6, true, secs, 4) };
for (const j in jobs) { if (only && only !== j) continue; const [g, n] = j.split(','), r = jobs[j](); console.log(`${g} guests, ${n}x${n}: first hand at bell ${r.best}  ${show(r.bg, +n)}  (${r.tried} tables)`); }
