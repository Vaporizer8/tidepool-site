// The hat, the spectre and the tilings they make. No drawing here, so it runs in Node too.
//
// The substitution rules (which cluster goes where) follow Craig S. Kaplan's hatviz,
// https://github.com/isohedral/hatviz. Copyright (c) 2023, Craig S. Kaplan, BSD 3-Clause:
// redistribution and use in source and binary forms, with or without modification, are permitted
// provided this notice is kept, that the author's name isn't used to endorse derived work without
// permission, and with THE SOFTWARE PROVIDED "AS IS", WITHOUT ANY EXPRESS OR IMPLIED WARRANTIES;
// the copyright holder is not liable for any damages arising from its use.
(function (root) {
'use strict';
const H3 = Math.sqrt(3) / 2;
// Points are written in a triangular lattice: (x, y) means x + y/2 across, y·√3/2 up.
const px = (x, y) => x + y / 2, py = y => y * H3;
// The hat, with its long side split in two so that it has 14 edges: 8 short (1) and 6 long (√3).
const HAT = [[0,0],[-1,-1],[0,-2],[1,-2],[2,-2],[2,-1],[4,-2],[5,-1],[4,0],[3,0],[2,2],[0,3],[0,2],[-1,2]];
// Orientation o = 0..11: o % 6 turns of 60°, mirrored first when o ≥ 6.
const turn = ([x, y], o) => { if (o > 5) { x = x + y; y = -y; } for (let k = o % 6; k--;) [x, y] = [-y, x + y]; return [x, y]; };

// ---- the kites: every hat covers 8 of them ----
// The hat's first corner is a hexagon centre, and steps U and V lead to the neighbouring centres.
const U = [2, 2], V = [-2, 4];
const kiteShape = k => { // kite k of the hexagon round (0,0): centre, edge middle, corner, edge middle
  const m = (a) => turn([1, 1], a % 6), c = turn([0, 2], k % 6); return [[0, 0], m(k), c, m(k + 1)]; };
const inside = (X, Y, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > Y !== d > Y && X < (c - a) * (Y - b) / (d - b) + a) r = !r; } return r; };
const kiteCorners = (i, j, k) => kiteShape(k).map(([x, y]) => at2(x + i * U[0] + j * V[0], y + i * U[1] + j * V[1]));
const at2 = (x, y) => [px(x, y), py(y)];
function kitesUnder(poly) { // the kites [i,j,k] covered by poly: all four corners, pulled inwards, lie inside
  const P = poly.map(p => at2(...p)), out = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = 0; k < 6; k++) {
    const w = kiteCorners(i, j, k), X = (w[0][0] + w[2][0]) / 2, Y = (w[0][1] + w[2][1]) / 2;
    if (w.every(([a, b]) => inside(X * .1 + a * .9, Y * .1 + b * .9, P))) out.push([i, j, k]);
  } return out; }
// PLACE[o] = the kites under a hat in orientation o whose anchor hexagon is (0,0), and its outline.
const PLACE = [];
for (let o = 0; o < 12; o++) { // turning about a hexagon centre keeps the kites
  const poly = HAT.map(p => turn(p, o)); PLACE.push({ o, poly, kites: kitesUnder(poly) }); }

// ---- the substitution ----
const mul = (A, B) => [A[0]*B[0]+A[1]*B[3], A[0]*B[1]+A[1]*B[4], A[0]*B[2]+A[1]*B[5]+A[2], A[3]*B[0]+A[4]*B[3], A[3]*B[1]+A[4]*B[4], A[3]*B[2]+A[4]*B[5]+A[5]];
const ap = (M, p) => [M[0]*p[0]+M[1]*p[1]+M[2], M[3]*p[0]+M[4]*p[1]+M[5]];
const inv = T => { const d = T[0]*T[4]-T[1]*T[3]; return [T[4]/d, -T[1]/d, (T[1]*T[5]-T[2]*T[4])/d, -T[3]/d, T[0]/d, (T[2]*T[3]-T[0]*T[5])/d]; };
const seg = (p, q) => [q[0]-p[0], p[1]-q[1], p[0], q[1]-p[1], q[0]-p[0], p[1]];
const match = (p, q, r, s) => mul(seg(r, s), inv(seg(p, q)));
const rot = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0], tr = (x, y) => [1, 0, x, 0, 1, y];
const add = (a, b) => [a[0]+b[0], a[1]+b[1]], sub = (a, b) => [a[0]-b[0], a[1]-b[1]];
const about = (p, a) => mul(tr(p[0], p[1]), mul(rot(a), tr(-p[0], -p[1])));
const cross = (p, q, r, s) => { const d = (s[1]-r[1])*(q[0]-p[0])-(s[0]-r[0])*(q[1]-p[1]), u = ((s[0]-r[0])*(p[1]-r[1])-(s[1]-r[1])*(p[0]-r[0]))/d; return [p[0]+u*(q[0]-p[0]), p[1]+u*(q[1]-p[1])]; };
const h = H3, hatXY = HAT.filter((_, i) => i !== 3).map(([x, y]) => [px(x, y), py(y)]);
const FIRST = {
  H: { s: [[0,0],[4,0],[4.5,h],[2.5,5*h],[1.5,5*h],[-.5,h]], c: [] },
  T: { s: [[0,0],[3,0],[1.5,3*h]], c: [[[.5,0,.5,0,.5,h], 0]] },
  P: { s: [[0,0],[4,0],[3,2*h],[-1,2*h]], c: [[[.5,0,1.5,0,.5,h], 0], [mul(tr(0,2*h), mul([.5,h,0,-h,.5,0],[.5,0,0,0,.5,0])), 0]] },
  F: { s: [[0,0],[3,0],[3.5,h],[3,2*h],[-1,2*h]], c: [[[.5,0,1.5,0,.5,h], 0], [mul(tr(0,2*h), mul([.5,h,0,-h,.5,0],[.5,0,0,0,.5,0])), 0]] } };
{ const s = FIRST.H.s, g = hatXY; FIRST.H.c = [[match(g[5],g[7],s[5],s[0]),0],[match(g[9],g[11],s[1],s[2]),0],[match(g[5],g[7],s[3],s[4]),0],[mul(tr(2.5,h),mul([-.5,-h,0,h,-.5,0],[.5,0,0,0,-.5,0])),1]]; }
const RULES = [[0,0,'P',2],[1,0,'H',2],[2,0,'P',2],[3,0,'H',2],[4,4,'P',2],[0,4,'F',3],[2,4,'F',3],[4,1,3,2,'F',0],[8,3,'H',0],[9,2,'P',0],[10,2,'H',0],[11,4,'P',2],[12,0,'H',2],[13,0,'F',3],[14,2,'F',1],[15,3,'H',4],[8,2,'F',1],[17,3,'H',0],[18,2,'P',0],[19,2,'H',2],[20,4,'F',3],[20,0,'P',2],[22,0,'H',2],[23,4,'F',3],[23,0,'F',3],[16,0,'P',2],[9,4,0,2,'T',2],[4,0,'F',3]];
const MADE = { H: [0,9,16,27,26,6,1,8,10,15], P: [7,2,3,4,28], F: [21,20,22,23,24,25], T: [11] };
function grow(M) { // four clusters in, four bigger clusters out
  const I = [1,0,0,0,1,0], ch = [[I, 'H']], at = (n, i) => ap(ch[n][0], M[ch[n][1]].s[i % M[ch[n][1]].s.length]);
  for (const r of RULES) { let P, Q, t, e;
    if (r.length === 4) { [, , t, e] = r; P = at(r[0], r[1] + 1); Q = at(r[0], r[1]); }
    else { t = r[4]; e = r[5]; P = at(r[2], r[3]); Q = at(r[0], r[1]); }
    const s = M[t].s; ch.push([match(s[e], s[(e + 1) % s.length], P, Q), t]); }
  const b1 = at(8,2), b2 = at(21,2), rb = ap(about(b1, -2*Math.PI/3), b2), p72 = at(7,2), p252 = at(25,2), p62 = at(6,2), ll = cross(b1, rb, p62, p72);
  let w = ap(rot(-Math.PI/3), sub(p62, ll)); const Hs = [ll, b1, add(b1, w), at(14,2)]; w = ap(rot(-Math.PI/3), w); Hs.push(sub(Hs[3], w), p62);
  const B = add(b1, sub(Hs[4], Hs[5])), A = Hs[2], S = { H: Hs, P: [p72, add(p72, sub(b1, ll)), b1, ll], F: [b2, at(24,2), at(25,0), p252, add(p252, sub(ll, b1))], T: [B, ap(about(B, -Math.PI/3), A), A] };
  const out = {};
  for (const t in S) { const s = S[t], c = s.reduce(add).map(v => -v / s.length); out[t] = { s: s.map(p => add(p, c)), c: MADE[t].map(n => [mul(tr(c[0], c[1]), ch[n][0]), ch[n][1]]) }; }
  return out; }
const LEVELS = [FIRST];
const level = n => { while (LEVELS.length <= n) LEVELS.push(grow(LEVELS[LEVELS.length - 1])); return LEVELS[n]; };

// All hats of a level-n H cluster. Each hat: o, hexagon (i,j), up[k] = number of its level-k cluster, kind of each.
function tiling(n) {
  const hats = [], ids = new Int32Array(n + 1), kinds = Array.from({ length: n + 1 }, () => []), up = new Int32Array(n + 1), size = [];
  let base = null;
  (function walk(M, t, k) {
    up[k] = ids[k]++; kinds[k].push(t); (size[k] || (size[k] = [])).push([M, t]);
    const cl = level(k)[t];
    for (const [T, sub_] of cl.c) if (k) walk(mul(M, T), sub_, k - 1); else {
      const S = mul(M, T), q = ap(S, [0, 0]);
      hats.push({ S, flip: S[0]*S[4] - S[1]*S[3] < 0, up: Array.from(up), q }); }
  })([1,0,0,0,1,0], 'H', n);
  // Snap: undo the first hat's turn, then every hat sits on the kite lattice exactly.
  const f = hats[0], I = inv(f.S); let worst = 0;
  for (const g of hats) { const S = mul(I, g.S), a = Math.round(Math.atan2(S[3], S[0]) * 3 / Math.PI + 12) % 6;
    // S maps hat to hat; as (mirror?, turn) in our orientation code
    g.o = g.flip !== f.flip ? 6 + a : a;
    const y = S[5] / H3, x = S[2] - y / 2, rx = Math.round(x), ry = Math.round(y);
    worst = Math.max(worst, Math.abs(x - Math.round(x)), Math.abs(y - Math.round(y)));
    // solve rx,ry = i·U + j·V
    const D = U[0]*V[1] - U[1]*V[0]; g.i = (rx*V[1] - ry*V[0]) / D; g.j = (U[0]*ry - U[1]*rx) / D; }
  return { hats, kinds, clusters: size, worst, I }; }

// ---- laying hats by hand ----
const key = (i, j, k) => ((i + 512) * 1024 + j + 512) * 6 + k; // one whole number per kite, for |i|,|j| < 500
const NEAR = []; // NEAR[k] = offsets to the kites that touch kite k, at an edge or a corner
{ const id = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] / H3);
  for (let k = 0; k < 6; k++) { const me = new Set(kiteCorners(0, 0, k).map(id)), l = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let m = 0; m < 6; m++) if ((i || j || m !== k) && kiteCorners(i, j, m).some(p => me.has(id(p)))) l.push(key(i, j, m) - key(0, 0, k));
    NEAR.push(l); } }
const COVER = Array.from({ length: 6 }, () => []); // COVER[k] = the 96 ways to put a hat over kite k
for (const P of PLACE) for (const [a, b, k] of P.kites) COVER[k].push({ o: P.o, i: -a, j: -b, cells: P.kites.map(([c, d, m]) => key(c - a, d - b, m) - key(0, 0, k)) });

class Board {
  constructor() { this.at = new Map(); this.tiles = []; }
  put(t) { t.cells = PLACE[t.o].kites.map(([a, b, k]) => key(a + t.i, b + t.j, k)); for (const c of t.cells) this.at.set(c, t); this.tiles.push(t); return t; }
  lift(t) { for (const c of t.cells) this.at.delete(c); const n = this.tiles.lastIndexOf(t); if (n >= 0) this.tiles.splice(n, 1); }
  // Every hat that covers kite c without lying on another
  options(c, cap = 99) { const out = [], a = this.at; next: for (const p of COVER[c % 6]) { for (const d of p.cells) if (a.has(c + d)) continue next;
      const n = c / 6 | 0; out.push({ o: p.o, i: (n / 1024 | 0) - 512 + p.i, j: n % 1024 - 512 + p.j }); if (out.length >= cap) break; } return out; }
  // Bare kites touching a hat (all hats, or only those listed)
  rim(tiles = this.tiles) { const s = new Set(); for (const t of tiles) for (const c of t.cells) for (const d of NEAR[c % 6]) if (!this.at.has(c + d)) s.add(c + d); return s; }
  // Does this hat leave a bare kite beside it that nothing can cover?
  stuck(t) { for (const c of this.rim([t])) if (!this.options(c, 1).length) return true; return false; }
  // Try to finish `rings` whole rings round what's there. Returns the hats to add, null if impossible, undefined if it gave up.
  finish(rings, budget = 20000) { const laid = []; let left = budget;
    const go = (n, cells) => { if (--left < 0) return undefined;
      let best = null, few = 99; const rest = []; // the bare kite with the fewest ways to cover it goes first
      for (const c of cells) { if (this.at.has(c)) continue; rest.push(c); const m = this.options(c, few).length; if (m < few) { few = m; best = c; if (!m) return null; } }
      if (best === null) return n > 1 ? go(n - 1, this.rim()) : true;
      for (const t of this.options(best)) { this.put(t); laid.push(t); const r = n > 1 && this.stuck(t) ? null : go(n, rest); if (r) return r; laid.pop(); this.lift(t); if (r === undefined) return r; }
      return null; };
    const r = go(rings, this.rim()), out = laid.slice(); for (const t of laid) this.lift(t); return r ? out : r; }
}

// ---- the same tiling with other side lengths ----
// Walk along the edges and count the short and long ones apart: corner = a·A + b·B for sides a and b.
function stretch(hats) {
  const at = new Map(), K = (x, y) => x * 65536 + y, D = PLACE.map(P => P.poly.map((p, n) => { const q = P.poly[(n + 1) % 14], x = q[0] - p[0], y = q[1] - p[1], X = px(x, y), Y = py(y), l = Math.hypot(X, Y); return l < 1.5 ? [X, Y, 0, 0] : [0, 0, X / l, Y / l]; }));
  const pts = hats.map(g => PLACE[g.o].poly.map(([x, y]) => K(x + g.i * U[0] + g.j * V[0], y + g.i * U[1] + g.j * V[1])));
  const touch = new Map(); pts.forEach((l, n) => l.forEach(k => { const a = touch.get(k); a ? a.push(n) : touch.set(k, [n]); }));
  const out = new Array(hats.length), todo = [0]; at.set(pts[0][0], [0, 0, 0, 0]);
  while (todo.length) { const n = todo.pop(); if (out[n]) continue; const l = pts[n], d = D[hats[n].o], s = l.findIndex(k => at.has(k)); let c = at.get(l[s]); const mine = [];
    for (let m = 0; m < 14; m++) { const e = (s + m) % 14; if (!at.has(l[e])) at.set(l[e], c); mine[e] = at.get(l[e]); c = c.map((v, q) => v + d[e][q]); }
    out[n] = mine; for (const k of l) for (const m of touch.get(k)) if (!out[m]) todo.push(m); }
  return out; }

// ---- the spectre ----
const SPEC = [[0,0],[1,0],[1.5,-h],[1.5+h,.5-h],[1.5+h,1.5-h],[2.5+h,1.5-h],[3+h,1.5],[3,2],[3-h,1.5],[2.5-h,1.5+h],[1.5-h,1.5+h],[.5-h,1.5+h],[-h,1.5],[0,1]];
const NINE = { G: 'PD-TSXFG', D: 'XDXFSPFG', T: 'YDPFSPFG', L: 'YDXFSPFG', X: 'YDPFSYFG', P: 'YDXFSYFG', S: 'XDXFSPLG', F: 'YDYFSPFG', Y: 'YDYFSYFG' };
function spectres(n) { // [matrix, odd?] for every spectre of a level-n cluster
  let q = [3, 5, 7, 11].map(i => SPEC[i]); const lv = [];
  for (let k = 0; k < n; k++) { let T = [[1,0,0,0,1,0]], a = 0, R = T[0];
    for (const [d, f, t] of [[60,3,1],[0,2,0],[60,3,1],[60,3,1],[0,2,0],[60,3,1],[-120,3,3]]) { a += d; R = rot(a * Math.PI / 180); const o = ap(T[T.length - 1], q[f]), p = ap(R, q[t]); T.push(mul(tr(o[0] - p[0], o[1] - p[1]), R)); }
    T = T.map(m => mul([-1,0,0,0,1,0], m)); lv.push(T); q = [ap(T[6], q[2]), ap(T[5], q[1]), ap(T[3], q[2]), ap(T[0], q[1])]; }
  const out = [], twin = mul(tr(...SPEC[8]), rot(Math.PI / 6));
  (function walk(M, t, k) { if (k) [...NINE[t]].forEach((c, i) => c !== '-' && walk(mul(M, lv[k - 1][i]), c, k - 1)); else { out.push([M, false]); if (t === 'G') out.push([mul(M, twin), true]); } })([n % 2 ? -1 : 1,0,0,0,1,0], 'D', n);
  return out; }

// ---- does a patch turn up in a big floor? ----
// Turning a hat of orientation o by e (0..11, in the same code) gives this orientation:
const then = (o, e) => { const r = e > 5 ? 12 - o % 6 : o % 6, m = (o > 5) !== (e > 5); return (r + e) % 6 + (m ? 6 : 0); };
const hexTurn = (i, j, e) => { const [x, y] = turn([i * U[0] + j * V[0], i * U[1] + j * V[1]], e); return [(x * V[1] - y * V[0]) / 12, (U[0] * y - U[1] * x) / 12]; };
// All places where the patch appears, turned or mirrored. grid[(i + 256) * 512 + j + 256] = orientation, or -1.
// Returns the most central one, and a function that carries hats of the floor back onto the patch.
function find(floor, tiles) {
  let count = 0, best = null; const a = tiles[0];
  for (let e = 0; e < 12; e++) { const o = then(a.o, e), d = [], w = [];
    for (const t of tiles) { const [i, j] = hexTurn(t.i - a.i, t.j - a.j, e); d.push(i * 512 + j); w.push(then(t.o, e)); }
    for (const h of floor.hats) { if (h.o !== o) continue; let ok = true; for (let n = 1; n < d.length; n++) if (floor.grid[h.k + d[n]] !== w[n]) { ok = false; break; }
      if (ok) { count++; if (!best || h.far < best.h.far) best = { h, e }; } } }
  if (!best) return null; const { h, e } = best, back = e > 5 ? e : (6 - e) % 6;
  return { count, far: h.far, back: t => { const [i, j] = hexTurn(t.i - h.i, t.j - h.j, back); return { o: then(t.o, back), i: i + a.i, j: j + a.j }; } }; }

root.HatLib = { find, stretch, spectres, SPEC, Board, key, NEAR, COVER, HAT, H3, px, py, U, V, PLACE, turn, tiling, level, kiteShape, mul, ap, inv, rot, tr };
if (typeof module !== 'undefined') module.exports = root.HatLib;
})(typeof window !== 'undefined' ? window : globalThis);
