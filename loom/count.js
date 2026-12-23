// node count.js: how often does a random n x n repeat hang together? Exact to 5x5, sampled above that.
// "fair" = no thread is always on top or always underneath.
const W = require('./weave.js');
const strong = (rows, n) => { // rows as bitmasks; same double search as Weave.holds, on bits
  const m = rows.length, all = (1 << n) - 1;
  for (const flip of [0, all]) {
    let cs = 1, rs = 0, more = true;
    while (more) { more = false;
      for (let p = 0; p < m; p++) { const r = rows[p] ^ flip;
        if (!(rs >> p & 1) && (cs & ~r & all)) { rs |= 1 << p; more = true; }
        if ((rs >> p & 1) && (r & ~cs)) { cs |= r; more = true; } } }
    if (cs !== all || rs !== (1 << m) - 1) return false;
  }
  return true;
};
const fair = (rows, n) => { const all = (1 << n) - 1; let a = all, o = 0; for (const r of rows) { if (r === 0 || r === all) return false; a &= r; o |= r; } return a === 0 && o === all; };
for (let n = 2; n <= 16; n++) {
  let N = 0, h = 0, f = 0, fh = 0; const all = 1 << n;
  const see = r => { N++; const s = strong(r, n); if (s) h++; if (fair(r, n)) { f++; if (s) fh++; } };
  if (n <= 5) { const T = 2 ** (n * n), r = new Array(n); for (let x = 0; x < T; x++) { for (let p = 0; p < n; p++) r[p] = (x >>> (p * n)) & (all - 1); see(r); } }
  else for (let i = 0; i < 2e6; i++) see(Array.from({ length: n }, () => Math.random() * all | 0));
  if (n < 5) for (let i = 0; i < 300; i++) { const r = Array.from({ length: n }, () => Math.random() * all | 0); if (strong(r, n) !== W.holds(r.map(x => W.straight(n).map(e => x >> e & 1)))) throw 'mismatch'; }
  console.log(JSON.stringify({ n, exact: n <= 5, total: N, holds: h, pct: +(100 * h / N).toFixed(3), fair: f, fairFail: f - fh, fairFailPct: +(100 * (f - fh) / f).toFixed(4) }));
}
