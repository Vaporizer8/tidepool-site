// node test.js: checks the engine against itself and against published facts.
const W = require('./weave.js'), assert = require('assert');
const rnd = (m, n) => Array.from({ length: m }, () => Array.from({ length: n }, () => +(Math.random() < .5)));
// 1. Three tests of "hangs together" agree: lifting (Grünbaum & Shephard), layers (Tarjan), totals (Clapham).
let apart = 0, mended = 0;
for (let i = 0; i < 40000; i++) {
  const M = rnd(1 + Math.random() * 7 | 0, 1 + Math.random() * 7 | 0), h = W.holds(M), L = W.layers(M);
  assert.equal(h, W.clapham(M).holds); assert.equal(h, L.length === 1);
  if (!h) apart++;
  // every thread of a higher layer really lies on every thread it crosses in a lower one
  const at = []; L.forEach((c, k) => c.forEach(t => at[t] = k));
  const n = M[0].length;
  M.forEach((r, p) => r.forEach((up, e) => { const a = at[e], b = at[n + p]; if (a !== b) assert.equal(up, +(a < b)); }));
  // one stitch between top and bottom makes it whole
  // (when both are real cloth; a layer of loose parallel threads needs a stitch for each thread)
  const both = c => c.some(t => t < n) && c.some(t => t >= n);
  if (!h && both(L[0]) && both(L[L.length - 1])) { const s = W.stitch(M); M[s.p][s.e] ^= 1; assert(W.holds(M), 'stitch'); mended++; }
}
console.log('three tests agree on 40000 random cloths,', apart, 'fell apart;', mended, 'of those had cloth on top and bottom, and one stitch mended every one');
// ...and stacks of two to four plain-ish cloths, shuffled together, always need just one stitch
for (let i = 0; i < 3000; i++) {
  const k = 2 + i % 3, own = Array.from({ length: k * 3 }, (_, j) => j % k);
  const sh = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const ce = sh(own), cp = sh(own), good = [];
  for (let j = 0; j < k; j++) { let g; do g = rnd(3, 3); while (!W.holds(g)); good.push(g); }
  const nth = a => { const c = {}; return a.map(x => (c[x] = (c[x] ?? -1) + 1)); }, ne = nth(ce), np = nth(cp);
  const M = cp.map((b, p) => ce.map((a, e) => a === b ? good[a][np[p]][ne[e]] : +(a < b)));
  assert.equal(W.layers(M).length, k);
  const s = W.stitch(M); M[s.p][s.e] ^= 1; assert(W.holds(M));
}
// Of all 65,536 grids of 4 x 4 where every thread goes both over and under, those that fall apart: all double plain cloth
let odd = 0;
for (let x = 0; x < 65536; x++) {
  const M = [0, 1, 2, 3].map(p => [0, 1, 2, 3].map(e => x >> (4 * p + e) & 1));
  if (W.longestFloat(M) === Infinity || W.holds(M)) continue;
  const L = W.layers(M); odd++;
  assert(L.length === 2 && L.every(c => {
    const a = c.filter(t => t < 4), b = c.filter(t => t > 3);
    return a.length === 2 && b.length === 2 && M[b[0] - 4][a[0]] === M[b[1] - 4][a[1]] && M[b[0] - 4][a[1]] === M[b[1] - 4][a[0]] && M[b[0] - 4][a[0]] !== M[b[0] - 4][a[1]];
  }));
}
assert.equal(odd, 144);
// 2. The book
for (const [k, d] of Object.entries(W.BOOK)) {
  const M = W.drawdown(d), L = W.layers(M), f = W.toDraft(M);
  console.log(k.padEnd(8), `${M[0].length}x${M.length}`, 'holds', W.holds(M), 'layers', L.length, 'float', W.longestFloat(M), 'shafts', f.shafts, 'treadles', f.treadles);
  assert.equal(W.holds(M), k !== 'double');
}
const D = W.layers(W.drawdown(W.BOOK.double));
assert.deepEqual(D, [[0, 2, 4, 6], [1, 3, 5, 7]]);
assert.equal(W.BOOK.watch.warp.length, 208);
// 3. Satins exist for 5 and 7 or more shafts, not 6 (a step coprime to n, not 1 or n-1)
const satin = n => W.straight(n).filter(s => s > 1 && s < n - 1 && W.gcd(s, n) === 1).length / 2;
assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(satin), [0, 0, 1, 0, 2, 1, 2, 1, 4, 1]);
// 4. Damask holds
const pic = rnd(100, 120).map((r, p) => r.map((_, e) => +((e - 60) ** 2 + (p - 50) ** 2 < 900)));
assert(W.holds(W.damask(pic))); console.log('damask disc: float', W.longestFloat(W.damask(pic)), 'shafts', W.toDraft(W.damask(pic)).shafts);
console.log('ok');
