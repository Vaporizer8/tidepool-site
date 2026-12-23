// The rules of cloth. A weave is a grid M[pick][end]: 1 where the warp thread lies on top, 0 where the weft does.
// Runs in the browser (window.Weave) and in Node (test.js, count.js).
(function (root) {
  'use strict';
  const mod = (a, n) => ((a % n) + n) % n;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const lcm = (a, b) => a / gcd(a, b) * b;

  // ---- drafts: threading[end] = shaft, tie[treadle] = bitmask of shafts it lifts, treadling[pick] = treadle ----
  function drawdown(d) {
    return d.treadling.map(t => d.threading.map(s => (d.tie[t] >> s) & 1));
  }

  // The fewest shafts are the different columns, the fewest treadles the different rows.
  function toDraft(M) {
    const cols = new Map(), rows = new Map(), threading = [], treadling = [];
    for (let e = 0; e < M[0].length; e++) {
      const k = M.map(r => r[e]).join('');
      if (!cols.has(k)) cols.set(k, cols.size);
      threading.push(cols.get(k));
    }
    const tie = [];
    for (let p = 0; p < M.length; p++) {
      const k = M[p].join('');
      if (!rows.has(k)) {
        rows.set(k, rows.size);
        let mask = 0; // only meaningful up to 31 shafts; count with .shafts beyond that
        for (let e = 0; e < M[p].length; e++) if (M[p][e] && threading[e] < 31) mask |= 1 << threading[e];
        tie.push(mask);
      }
      treadling.push(rows.get(k));
    }
    return { threading, tie, treadling, shafts: cols.size, treadles: rows.size };
  }

  // Longest run on top without being tied down, going round the repeat. Infinity: never tied down at all.
  function longestFloat(M) {
    const run = a => {
      const n = a.length; let best = 0;
      if (a.every(x => x === a[0])) return Infinity;
      for (let i = 0, c = 0; i < 2 * n; i++) { c = a[i % n] === a[mod(i - 1, n)] ? c + 1 : 1; if (i >= n) best = Math.max(best, c); }
      return best;
    };
    let w = 0;
    for (const r of M) w = Math.max(w, run(r));
    for (let e = 0; e < M[0].length; e++) w = Math.max(w, run(M.map(r => r[e])));
    return w;
  }

  // ---- does it hang together? Threads are numbered ends first (0..n-1), then picks (n..n+m-1). ----
  // Everything that lies on thread t at some crossing comes up with it.
  function onTopOf(M, t) {
    const m = M.length, n = M[0].length, out = [];
    if (t < n) { for (let p = 0; p < m; p++) if (!M[p][t]) out.push(n + p); }
    else for (let e = 0; e < n; e++) if (M[t - n][e]) out.push(e);
    return out;
  }
  // Grünbaum and Shephard's test: lift one thread and see what comes with it.
  function lift(M, t) {
    const seen = new Set([t]), todo = [t];
    while (todo.length) for (const u of onTopOf(M, todo.pop())) if (!seen.has(u)) { seen.add(u); todo.push(u); }
    return seen;
  }
  // The pieces a cloth separates into, top layer first (Tarjan's strongly connected components).
  // Loose threads lying side by side at the same height share a layer.
  function layers(M) {
    const N = M.length + M[0].length, idx = new Int32Array(N).fill(-1), low = new Int32Array(N), on = new Uint8Array(N);
    const stack = [], comps = [], compOf = new Int32Array(N);
    let k = 0;
    const go = v => {
      idx[v] = low[v] = k++; stack.push(v); on[v] = 1;
      for (const u of onTopOf(M, v)) {
        if (idx[u] < 0) { go(u); low[v] = Math.min(low[v], low[u]); }
        else if (on[u]) low[v] = Math.min(low[v], idx[u]);
      }
      if (low[v] === idx[v]) {
        const c = []; let u;
        do { u = stack.pop(); on[u] = 0; compOf[u] = comps.length; c.push(u); } while (u !== v);
        comps.push(c);
      }
    };
    for (let v = 0; v < N; v++) if (idx[v] < 0) go(v);
    const level = [];
    comps.forEach((c, i) => {
      let l = 0;
      for (const v of c) for (const u of onTopOf(M, v)) if (compOf[u] !== i) l = Math.max(l, level[compOf[u]] + 1);
      level[i] = l;
    });
    const out = [];
    comps.forEach((c, i) => { (out[level[i]] = out[level[i]] || []).push(...c); });
    return out.map(c => c.sort((a, b) => a - b));
  }
  const holds = M => {
    // strongly connected: everything can be lifted by thread 0, and thread 0 comes up with everything
    const N = M.length + M[0].length;
    if (lift(M, 0).size < N) return false;
    const F = M.map(r => r.map(x => 1 - x)); // turn the cloth over
    return lift(F, 0).size === N;
  };
  // Clapham's 1980 test: only the row and column totals are needed.
  function clapham(M) {
    const m = M.length, n = M[0].length;
    const R = M.map((r, i) => [r.reduce((a, b) => a + b, 0), i]).sort((a, b) => a[0] - b[0]);
    const C = M[0].map((_, e) => [M.reduce((a, r) => a + r[e], 0), e]).sort((a, b) => b[0] - a[0]);
    const cut = [];
    let sr = 0;
    for (let s = 0; s <= m; s++) {
      if (s) sr += R[s - 1][0];
      let sc = 0;
      for (let t = 0; t <= n; t++) {
        if (t) sc += C[t - 1][0];
        if ((s || t) && (s < m || t < n) && t * (m - s) === sc - sr) cut.push([s, t]);
      }
    }
    return { holds: !cut.length, rows: R.map(x => x[1]), cols: C.map(x => x[1]), cuts: cut };
  }
  // One extra crossing that ties the bottom piece to the top one, or null if they share no crossing.
  // If top and bottom are both real cloth (warp and weft), one is always enough: see test.js.
  function stitch(M) {
    const L = layers(M), n = M[0].length;
    if (L.length < 2) return null;
    const top = L[0], bot = L[L.length - 1];
    let best = null;
    for (const a of top) for (const b of bot) {
      if ((a < n) === (b < n)) continue;
      const e = a < n ? a : b, p = (a < n ? b : a) - n;
      const d = Math.abs(e - (n - 1) / 2) + Math.abs(p - (M.length - 1) / 2); // near the middle, where it can be seen
      if (!best || d < best.d) best = { p, e, d };
    }
    return best;
  }

  // ---- damask: warp satin where the picture is, weft satin where it isn't ----
  function damask(pic) {
    return pic.map((r, p) => r.map((on, e) => {
      const k = mod(e + 2 * p, 5);
      return on ? +(k !== 0) : +(k === 2);
    }));
  }

  // ---- the pattern book ----
  const rep = (a, k) => Array.from({ length: a.length * k }, (_, i) => a[i % a.length]);
  const bits = (...s) => s.reduce((a, x) => a | (1 << x), 0);
  const straight = n => Array.from({ length: n }, (_, i) => i);
  const twill = (n, base) => straight(n).map(i => bits(...base.map(b => (b + i) % n)));
  // Dyes: 0 undyed, 1 indigo, 2 madder, 3 weld, 4 green (weld over indigo), 5 walnut, 6 near-black, 7 pale blue
  const DYES = ['#e9dfc8', '#27406f', '#a83c2c', '#d6a531', '#356046', '#6b4a32', '#22242a', '#8fb0c4'];
  const DYE_NAMES = ['undyed', 'indigo', 'madder red', 'weld yellow', 'green', 'walnut', 'black', 'pale blue'];
  // Black Watch, a quarter of the full 416-thread sett, doubled up so that the thin lines are two threads wide.
  const half = [[1, 22], [6, 2], [1, 2], [6, 2], [1, 2], [6, 16], [4, 16], [6, 2], [4, 16], [6, 16], [1, 16], [6, 2], [1, 2]];
  const sett = half.concat(half.slice(1, -1).reverse()).flatMap(([c, k]) => rep([c], k));
  const h16 = [...straight(4), ...straight(4), 1, 0, 3, 2, 1, 0, 3, 2];
  const point8 = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1];
  const BOOK = {
    plain: { name: 'Plain weave', say: 'Over one, under one. The oldest and firmest way: no thread skips anything, so nothing can shift.', shafts: 4, threading: straight(4), tie: [bits(0, 2), bits(1, 3)], treadling: [0, 1], warp: [0], weft: [2], ends: 48 },
    hound: { name: 'Houndstooth', say: 'A plain 2/2 twill, with four dark threads and four light in both directions. The jagged tooth isn’t in the weave. The colours make it.', shafts: 4, threading: straight(4), tie: twill(4, [0, 1]), treadling: straight(4), warp: rep([6], 4).concat(rep([0], 4)), weft: rep([6], 4).concat(rep([0], 4)), ends: 64 },
    denim: { name: 'Denim', say: 'A 3/1 twill: each blue warp thread goes over three white wefts and under one. So the outside is blue and the inside is pale.', shafts: 4, threading: straight(4), tie: twill(4, [0, 1, 2]), treadling: straight(4), warp: [1], weft: [0], ends: 56 },
    herring: { name: 'Herringbone', say: 'The same 2/2 twill, but the threading turns round every eight threads and skips one shaft at the turn. The skip gives the sharp cut down each spine.', shafts: 4, threading: h16, tie: twill(4, [0, 1]), treadling: straight(4), warp: [5], weft: [0], ends: 64 },
    diamond: { name: 'Diamonds', say: 'Eight shafts threaded up and down in a point, and treadled the same way. The diagonal reflects off itself in both directions.', shafts: 8, threading: point8, tie: twill(8, [0, 1, 2, 4]), treadling: point8, warp: [1], weft: [3], ends: 70 },
    satin: { name: 'Satin', say: 'Each warp thread floats over four and ducks under one, and the ducking places are scattered so no two touch. Long floats shine, and they also snag.', shafts: 5, threading: straight(5), tie: straight(5).map(i => 31 & ~(1 << (2 * i) % 5)), treadling: straight(5), warp: [2], weft: [2], ends: 60 },
    cabin: { name: 'Log cabin', say: 'Plain weave again. Dark and light threads alternate, and every so often the order trips over itself. Upright stripes turn into lying ones with no change to the weave.', shafts: 4, threading: straight(4), tie: [bits(0, 2), bits(1, 3)], treadling: [0, 1], warp: [...rep([5, 0], 6), ...rep([0, 5], 6)], weft: [...rep([5, 0], 6), ...rep([0, 5], 6)], ends: 72 },
    watch: { name: 'Black Watch', say: 'The tartan of the Scottish regiment, at half scale, in 2/2 twill. The same colour list runs along the warp and the weft, mirrored at each end.', shafts: 4, threading: straight(4), tie: twill(4, [0, 1]), treadling: straight(4), warp: sett, weft: sett, ends: 208 },
    double: { name: 'Double cloth', say: 'Two plain cloths woven at once, one above the other. Look at the note below: this one falls apart, and it’s meant to.', shafts: 4, threading: straight(4), tie: [bits(0), bits(0, 2, 1), bits(2), bits(0, 2, 3)], treadling: straight(4), warp: [2, 0], weft: [2, 0], ends: 56 },
    swap: { name: 'Double cloth, swapped', say: 'Two plain cloths again, but every eight threads they change places, red on top here and white on top there. The swaps lock the layers, with a pocket of air in every square.', shafts: 8, threading: [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7],
      tie: [bits(0, 5, 7, 4), bits(0, 2, 1, 5), bits(2, 5, 7, 6), bits(0, 2, 3, 7), bits(4, 1, 3, 0), bits(4, 6, 5, 1), bits(6, 1, 3, 2), bits(4, 6, 7, 3)],
      treadling: [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7], warp: [2, 0], weft: [2, 0], ends: 64 }
  };

  const api = { drawdown, toDraft, longestFloat, onTopOf, lift, layers, holds, clapham, stitch, damask, twill, bits, straight, BOOK, DYES, DYE_NAMES, lcm, gcd, mod };
  if (typeof module !== 'undefined') module.exports = api; else root.Weave = api;
})(this);
