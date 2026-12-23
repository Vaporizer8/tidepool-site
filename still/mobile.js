// Hang still: rules, solver and generator for hanging-mobile balance puzzles.
// A mobile is a tree. A beam hangs from its pivot and has hooks at whole-number
// distances (negative = left). Each hook holds a slot (one stone) or another beam.
// Beams and strings weigh nothing. A beam is still when sum(d * weight below) = 0.
(function (root) {
  'use strict';

  // ---- tree helpers -------------------------------------------------------
  // node: {k:'beam', hooks:[{d, drop, c}]} | {k:'slot', id, given}
  function index(tree) {
    const slots = [], beams = [];
    (function walk(n, parent) {
      if (n.k === 'slot') { n.id = slots.length; slots.push(n); return; }
      n.first = slots.length; n.id = beams.length; beams.push(n); n.parent = parent;
      for (const h of n.hooks) walk(h.c, n);
      n.last = slots.length - 1;
    })(tree, null);
    return { tree, slots, beams };
  }

  // total weight under a node; NaN if any slot is empty
  function weight(n, a) {
    if (n.k === 'slot') { const w = a[n.id]; return w ? w : NaN; }
    let s = 0; for (const h of n.hooks) s += weight(h.c, a); return s;
  }
  // weight counting empty slots as 0, for the drawing
  function partial(n, a) {
    if (n.k === 'slot') return a[n.id] || 0;
    let s = 0; for (const h of n.hooks) s += partial(h.c, a); return s;
  }
  function torque(beam, a) { let t = 0; for (const h of beam.hooks) t += h.d * partial(h.c, a); return t; }
  function full(n, a) { return !Number.isNaN(weight(n, a)); }
  function still(beam, a) { return full(beam, a) && torque(beam, a) === 0; }
  function solved(M, a) { return M.slots.every(s => a[s.id]) && M.beams.every(b => torque(b, a) === 0); }

  // ---- solver ---------------------------------------------------------------
  // Fill empty slots (in tree order) with the tray stones; count balanced fillings.
  // Pruning: a beam is checked as soon as its last slot is filled.
  function solve(M, tray, limit = 2, maxNodes = 5e6) {
    const n = M.slots.length;
    const closes = Array.from({ length: n }, () => []);
    for (const b of M.beams) closes[b.last].push(b);
    // deepest beams first so small checks fail early
    const cnt = new Map(); for (const w of tray) cnt.set(w, (cnt.get(w) || 0) + 1);
    const kinds = [...cnt.keys()].sort((x, y) => x - y);
    const a = new Array(n).fill(0);
    for (const s of M.slots) if (s.given) a[s.id] = s.given;
    const out = []; let nodes = 0, aborted = false;
    function ok(i) { for (const b of closes[i]) if (torque(b, a) !== 0) return false; return true; }
    function rec(i) {
      if (out.length >= limit || aborted) return;
      if (i === n) { out.push(a.slice()); return; }
      if (M.slots[i].given) { if (ok(i)) rec(i + 1); return; }
      for (const w of kinds) {
        const c = cnt.get(w); if (!c) continue;
        if (++nodes > maxNodes) { aborted = true; return; }
        a[i] = w; cnt.set(w, c - 1);
        if (ok(i)) rec(i + 1);
        cnt.set(w, c); a[i] = 0;
      }
    }
    rec(0);
    return { solutions: out, nodes, aborted };
  }

  // ---- random numbers --------------------------------------------------------
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  function shuffle(R, x) { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }

  // ---- geometry: stones, layout boxes ----------------------------------------
  const MAXW = 12;
  const radius = w => 0.17 + 0.075 * Math.sqrt(w);   // in hook units; bigger is heavier
  const RMAX = radius(MAXW);
  // rectangles [x0,y0,x1,y1] of everything under a node hung at (x,y) (top of its string)
  function rects(n, x, y, out) {
    if (n.k === 'slot') { out.push([x - RMAX, y - 0.02, x + RMAX, y + 2 * RMAX]); return out; }
    let lo = Infinity, hi = -Infinity;
    for (const h of n.hooks) { lo = Math.min(lo, h.d); hi = Math.max(hi, h.d); }
    out.push([x + lo - 0.1, y - 0.12, x + hi + 0.1, y + 0.12]);
    for (const h of n.hooks) { out.push([x + h.d - 0.03, y, x + h.d + 0.03, y + h.drop]); rects(h.c, x + h.d, y + h.drop, out); }
    return out;
  }
  const hit = (p, q, m) => p[0] < q[2] + m && q[0] < p[2] + m && p[1] < q[3] + m && q[1] < p[3] + m;
  // siblings must not touch each other (with a margin); checked at every beam
  function clear(n) {
    if (n.k === 'slot') return true;
    const sets = n.hooks.map(h => rects(h.c, h.d, h.drop, [[h.d - 0.03, 0.15, h.d + 0.03, h.drop]]));
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++)
      for (const p of sets[i]) for (const q of sets[j]) if (hit(p, q, 0.12)) return false;
    return n.hooks.every(h => clear(h.c));
  }
  function bounds(tree) {
    const r = rects(tree, 0, 0, []);
    let b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of r) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[2]), Math.max(b[3], p[3])];
    return b;
  }

  // ---- generator --------------------------------------------------------------
  // random partition of `total` into k positive parts
  function parts(R, total, k) {
    const cuts = shuffle(R, Array.from({ length: total - 1 }, (_, i) => i + 1)).slice(0, k - 1).sort((a, b) => a - b);
    const p = []; let prev = 0; for (const c of cuts.concat(total)) { p.push(c - prev); prev = c; } return p;
  }
  function randBeam(R, budget, depth, maxDepth, maxHooks) {
    const minK = depth >= maxDepth ? budget : 2;
    if (minK > maxHooks) return null;
    const k = ri(R, minK, Math.min(maxHooks, budget));
    const ps = parts(R, budget, k);
    if (depth >= maxDepth && ps.some(p => p > 1)) return null;
    // positions: distinct, both sides used
    const reach = Math.max(2, 4 - depth);
    const pool = [-4, -3, -2, -1, 1, 2, 3, 4].filter(d => Math.abs(d) <= reach);
    if (pool.length < k) return null;
    let ds;
    for (let t = 0; t < 30; t++) { ds = shuffle(R, pool.slice()).slice(0, k); if (ds.some(d => d < 0) && ds.some(d => d > 0)) break; ds = null; }
    if (!ds) return null;
    ds.sort((a, b) => a - b);
    const hooks = [];
    for (let i = 0; i < k; i++) {
      const c = ps[i] === 1 ? { k: 'slot', given: 0 } : randBeam(R, ps[i], depth + 1, maxDepth, maxHooks);
      if (!c) return null;
      hooks.push({ d: ds[i], drop: 0, c });
    }
    return { k: 'beam', hooks };
  }
  function setDrops(R, n) {
    if (n.k === 'slot') return;
    for (const h of n.hooks) { h.drop = h.c.k === 'slot' ? 0.5 + 0.25 * ri(R, 0, 6) : 1.0 + 0.25 * ri(R, 0, 10); setDrops(R, h.c); }
  }
  function slotCount(n) { return n.k === 'slot' ? 1 : n.hooks.reduce((s, h) => s + slotCount(h.c), 0); }

  // Choose stone weights that balance everything. Each beam: pick all child
  // totals but one (or two, if the beam's own total is fixed), solve the rest.
  function fill(R, n, T, out) {
    if (n.k === 'slot') { if (!(T >= 1 && T <= MAXW && Number.isInteger(T))) return false; out[n.id] = T; return true; }
    const k = n.hooks.length, tot = new Array(k);
    const guess = h => { const m = slotCount(h.c); return m === 1 ? ri(R, 1, MAXW) : ri(R, m * 2, m * 8); };
    if (T == null) {
      const j = Math.floor(R() * k); let s = 0;
      for (let i = 0; i < k; i++) if (i !== j) { tot[i] = guess(n.hooks[i]); s += n.hooks[i].d * tot[i]; }
      tot[j] = -s / n.hooks[j].d;
    } else {
      if (k < 2) return false;
      const ix = shuffle(R, [...Array(k).keys()]); const [p, q] = ix;
      let s = 0, m = 0;
      for (const i of ix.slice(2)) { tot[i] = guess(n.hooks[i]); s += n.hooks[i].d * tot[i]; m += tot[i]; }
      // tot[p] + tot[q] = T - m ; dp tot[p] + dq tot[q] = -s
      const dp = n.hooks[p].d, dq = n.hooks[q].d, rest = T - m;
      if (dp === dq) return false;
      tot[p] = (-s - dq * rest) / (dp - dq); tot[q] = rest - tot[p];
    }
    for (let i = 0; i < k; i++) {
      const t = tot[i], m = slotCount(n.hooks[i].c);
      if (!Number.isInteger(t) || t < m || t > m * MAXW) return false;
      if (!fill(R, n.hooks[i].c, t, out)) return false;
    }
    return true;
  }

  // Make one puzzle. opts: {slots, maxDepth, maxHooks, distinct}
  function generate(seed, opts) {
    const R = rng(seed);
    const { slots: nS, maxDepth = 3, maxHooks = 3, distinct = true, maxGivens = 2, minNodes = 0 } = opts;
    for (let attempt = 0; attempt < 4000; attempt++) {
      const tree = randBeam(R, nS, 0, maxDepth, maxHooks);
      if (!tree) { if (opts.stats) opts.stats.tree = (opts.stats.tree || 0) + 1; continue; }
      let okDrops = false;
      for (let t = 0; t < 60 && !okDrops; t++) { setDrops(R, tree); okDrops = clear(tree); }
      if (!okDrops) { if (opts.stats) opts.stats.overlap = (opts.stats.overlap || 0) + 1; continue; }
      const M = index(tree);
      let w = null;
      for (let t = 0; t < 400; t++) {
        const out = new Array(nS);
        if (fill(R, tree, null, out) && (!distinct || new Set(out).size === nS)) { w = out; break; }
      }
      if (!w) { if (opts.stats) opts.stats.weights = (opts.stats.weights || 0) + 1; continue; }
      // spare stones: weights not used, added to the tray
      const spare = [];
      for (let t = 0; spare.length < (opts.spare || 0) && t < 100; t++) {
        const x = ri(R, 1, MAXW); if (!w.includes(x) && !spare.includes(x)) spare.push(x);
      }
      // add givens until the answer is unique
      let givens = 0, res;
      for (;;) {
        const tray = w.filter((_, i) => !M.slots[i].given).concat(spare);
        res = solve(M, tray, 60, 3e6);
        if (res.aborted) break;
        if (res.solutions.length === 1) break;
        if (givens >= maxGivens) break;
        // the slot whose value differs from ours in the most other solutions
        let best = -1, bestN = -1;
        for (const s of M.slots) {
          if (s.given) continue;
          const diff = res.solutions.filter(a => a[s.id] !== w[s.id]).length;
          if (diff > bestN) { bestN = diff; best = s.id; }
        }
        M.slots[best].given = w[best]; givens++;
      }
      if (res.aborted || (res.solutions.length !== 1 && !opts.keepAmbiguous)) { if (opts.stats) opts.stats.ambiguous = (opts.stats.ambiguous || 0) + 1; continue; }
      if (res.nodes < minNodes) continue;
      const tray = w.filter((_, i) => !M.slots[i].given).concat(spare);
      return { tree, answer: w, tray: tray.slice().sort((a, b) => a - b), givens, nodes: res.nodes, attempts: attempt + 1 };
    }
    return null;
  }

  // ---- (de)serialise a level as plain JSON ------------------------------------
  function pack(n) {
    if (n.k === 'slot') return n.given ? n.given : 0;
    return n.hooks.map(h => [h.d, h.drop, pack(h.c)]);
  }
  function unpack(p) {
    if (typeof p === 'number') return { k: 'slot', given: p };
    return { k: 'beam', hooks: p.map(([d, drop, c]) => ({ d, drop, c: unpack(c) })) };
  }

  const api = { index, weight, partial, torque, full, still, solved, solve, rng, generate, pack, unpack, radius, bounds, clear, slotCount, MAXW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Mobile = api;
})(this);
