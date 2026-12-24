// Four-dimensional solids, their slices, and their nets. Runs in the browser and under Node.
// Everything works in any number of dimensions n, so the flat twin (n = 3) uses the same code as the solid (n = 4).
(function (root) {
'use strict';
const PHI = (1 + Math.sqrt(5)) / 2;
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const len = a => Math.sqrt(dot(a, a));
const unit = a => { const l = len(a); return a.map(x => x / l); };
const apply = (M, v) => M.map(r => dot(r, v));
const mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0)));
const transpose = M => M[0].map((_, j) => M.map(r => r[j]));
const identity = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));

// ---------- convex solids ----------
// A solid is its corners plus the outward unit normals of its cells (faces when n = 3).
// Which corner is on which cell, and which corners are joined, follow from those.
function solid(id, verts, normals) {
  const n = verts[0].length;
  normals = normals.map(unit);
  const R = Math.max(...verts.map(len));
  verts = verts.map(v => v.map(x => x / R));               // corners at distance 1 at most
  const cells = normals.map(m => {
    const d = verts.map(v => dot(v, m)), top = Math.max(...d);
    return d.flatMap((x, i) => x > top - 1e-6 ? [i] : []);
  });
  const offs = normals.map((m, c) => dot(m, verts[cells[c][0]]));
  const on = verts.map(() => []);
  cells.forEach((c, k) => c.forEach(i => on[i].push(k)));
  // Two corners are joined when the cells they share have no other corner in common.
  const edges = [], cellSets = cells.map(c => new Set(c));
  for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) {
    const shared = on[i].filter(k => cellSets[k].has(j));
    if (shared.length < n - 1) continue;
    let alone = true;
    for (const v of cells[shared[0]]) if (v !== i && v !== j && shared.every(k => cellSets[k].has(v))) { alone = false; break; }
    if (alone) edges.push([i, j, shared]);
  }
  return { id, n, verts, normals, offs, cells, edges };
}

const signs = n => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, i) => (m >> i & 1) ? 1 : -1));
const axes = n => Array.from({ length: 2 * n }, (_, k) => Array.from({ length: n }, (_, i) => i === (k >> 1) ? (k & 1 ? 1 : -1) : 0));
function perms(a) {
  if (a.length < 2) return [a];
  return a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
}
const isEven = p => { let c = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) c += p[i] > p[j]; return c % 2 === 0; };
function uniq(vs) {
  const seen = new Map();
  for (const v of vs) { const k = v.map(x => (Math.round(x * 1e5) || 0)).join(); if (!seen.has(k)) seen.set(k, v); }
  return [...seen.values()];
}

// n + 1 corners, all the same distance apart, centred on the origin
function simplexVerts(n) {
  const vs = [];
  for (let i = 0; i <= n; i++) {
    const v = [];
    for (let j = 1; j <= n; j++) v.push(i < j ? -1 / Math.sqrt(2 * j * (j + 1)) : i === j ? j / Math.sqrt(2 * j * (j + 1)) : 0);
    vs.push(v);
  }
  return vs;
}
const icosaVerts = () => signs(2).flatMap(([a, b]) => [[0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]]);
function v600() {
  const vs = [...axes(4), ...signs(4).map(s => s.map(x => x / 2))];
  const base = [PHI / 2, 0.5, 1 / (2 * PHI), 0];
  for (const p of perms([0, 1, 2, 3])) if (isEven(p)) for (const s of signs(3)) {
    const v = [0, 0, 0, 0];
    p.forEach((slot, k) => { v[slot] = base[k] * (k < 3 ? s[k] : 1); });
    vs.push(v);
  }
  return vs;
}
// Centres of all the smallest triangles (n = 3) or tetrahedra (n = 4) of a triangulated solid
function simplexCentres(vs) {
  const n = vs[0].length; let d = Infinity;
  for (let j = 1; j < vs.length; j++) d = Math.min(d, len(vs[0].map((x, k) => x - vs[j][k])));
  const near = vs.map((a, i) => new Set(vs.flatMap((b, j) => i !== j && Math.abs(len(a.map((x, k) => x - b[k])) - d) < 1e-6 ? [j] : [])));
  const out = [];
  (function grow(cl, cand) {
    if (cl.length === n) { out.push(vs[0].map((_, k) => cl.reduce((s, i) => s + vs[i][k], 0) / n)); return; }
    for (const c of cand) grow([...cl, c], cand.filter(x => x > c && near[c].has(x)));
  })([], vs.map((_, i) => i));
  return out;
}
const v24 = () => uniq(perms([1, 1, 0, 0]).flatMap(p => signs(4).map(s => p.map((x, i) => x * s[i]))));
// All pairs (corner of A, corner of B); cells are a cell of one times the whole of the other.
function product(id, A, B, nA, nB) {
  const zA = A[0].map(() => 0), zB = B[0].map(() => 0);
  return solid(id, A.flatMap(a => B.map(b => [...a, ...b])), [...nA.map(m => [...m, ...zB]), ...nB.map(m => [...zA, ...m])]);
}
const neg = vs => vs.map(v => v.map(x => -x));

const makers = {
  tetrahedron: () => solid('tetrahedron', simplexVerts(3), neg(simplexVerts(3))),
  cube: () => solid('cube', signs(3), axes(3)),
  octahedron: () => solid('octahedron', axes(3), signs(3)),
  dodecahedron: () => solid('dodecahedron', simplexCentres(icosaVerts()), icosaVerts()),
  icosahedron: () => solid('icosahedron', icosaVerts(), simplexCentres(icosaVerts())),
  rhombic: () => solid('rhombic', [...signs(3), ...axes(3).map(v => v.map(x => 2 * x))],
    uniq(perms([1, 1, 0]).flatMap(p => signs(3).map(s => p.map((x, i) => x * s[i]))))),
  c5: () => solid('c5', simplexVerts(4), neg(simplexVerts(4))),
  c8: () => solid('c8', signs(4), axes(4)),
  c16: () => solid('c16', axes(4), signs(4)),
  c24: () => solid('c24', v24(), [...axes(4), ...signs(4)]),
  c120: () => solid('c120', simplexCentres(v600()), v600()),
  c600: () => solid('c600', v600(), simplexCentres(v600())),
  tetraprism: () => product('tetraprism', simplexVerts(3), [[-0.5], [0.5]], neg(simplexVerts(3)), [[-1], [1]]),
  duoprism: () => product('duoprism', simplexVerts(2), simplexVerts(2), neg(simplexVerts(2)), neg(simplexVerts(2)))
};
const cache = {};
const get = id => cache[id] || (cache[id] = makers[id]());

// ---------- turning ----------
// A rotation of n-space that carries direction d to the last axis.
function toLast(d) {
  const n = d.length, rows = [unit(d)];
  for (let i = 0; i < n && rows.length < n; i++) {
    let e = Array.from({ length: n }, (_, k) => +(k === i));
    for (const r of rows) { const p = dot(e, r); e = e.map((x, k) => x - p * r[k]); }
    if (len(e) > 0.35) rows.push(unit(e));
  }
  const M = [...rows.slice(1), rows[0]];
  if (det(M) < 0) M[0] = M[0].map(x => -x);
  return M;
}
function det(M) {
  if (M.length === 1) return M[0][0];
  return M[0].reduce((s, x, j) => s + (j % 2 ? -1 : 1) * x * det(M.slice(1).map(r => r.filter((_, k) => k !== j))), 0);
}
// Turn by angle a in the plane of axes i and j
function turn(n, i, j, a) {
  const M = identity(n), c = Math.cos(a), s = Math.sin(a);
  M[i][i] = c; M[j][j] = c; M[i][j] = -s; M[j][i] = s; return M;
}
function randomTurn(n, rnd) {
  const g = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const rows = [];
  while (rows.length < n) {
    let v = Array.from({ length: n }, g);
    for (const r of rows) { const p = dot(v, r); v = v.map((x, k) => x - p * r[k]); }
    if (len(v) > 1e-3) rows.push(unit(v));
  }
  if (det(rows) < 0) rows[0] = rows[0].map(x => -x);
  return rows;
}
// Direction to send first through the slice: a corner, or the middle of an edge, face or cell
function lead(S, kind) {
  const mean = ids => S.verts[0].map((_, k) => ids.reduce((s, i) => s + S.verts[i][k], 0) / ids.length);
  if (kind === 'corner') return S.verts[0];
  if (kind === 'edge') return mean(S.edges[0].slice(0, 2));
  if (kind === 'cell') return S.normals[0];
  // a two-dimensional face of a four-dimensional solid: the corners shared by two touching cells
  const [a, b] = S.edges[0][2];
  return mean(S.cells[a].filter(i => S.cells[b].includes(i)));
}
function pose(S, M) {
  return { S, verts: S.verts.map(v => apply(M, v)), normals: S.normals.map(m => apply(M, m)) };
}

// ---------- slicing ----------
// Cut a posed solid with the flat space (last coordinate) = h.
// Returns the corners of the cut and one piece per cell it crosses: a polygon when n = 4, a line when n = 3.
function slice(P, h) {
  const { S, verts, normals } = P, n = S.n, w = n - 1;
  const lo = Math.min(...verts.map(v => v[w])), hi = Math.max(...verts.map(v => v[w]));
  if (h <= lo + 1e-7 || h >= hi - 1e-7) return { points: [], pieces: [], lo, hi };
  h += 1.7e-7;                                              // never exactly through a corner
  const raw = S.cells.map(() => []), points = [], index = new Map();
  for (const [i, j, shared] of S.edges) {
    const a = verts[i], b = verts[j];
    if ((a[w] > h) === (b[w] > h)) continue;
    const t = (h - a[w]) / (b[w] - a[w]), p = [];
    for (let k = 0; k < w; k++) p.push(a[k] + t * (b[k] - a[k]));
    const key = p.map(x => Math.round(x * 2e4) || 0).join();
    let id = index.get(key);
    if (id === undefined) { id = points.length; points.push(p); index.set(key, id); }
    for (const c of shared) if (!raw[c].includes(id)) raw[c].push(id);
  }
  const pieces = [];
  raw.forEach((ids, c) => {
    if (ids.length < w) return;
    const m = normals[c].slice(0, w), l = len(m);
    if (l < 1e-6) return;
    const piece = { cell: c, ids, normal: m.map(x => x / l), lean: normals[c][w] };
    if (w === 3) {
      const o = [0, 1, 2].map(k => ids.reduce((s, i) => s + points[i][k], 0) / ids.length), q = piece.normal;
      let u = Math.abs(q[0]) < 0.8 ? [0, q[2], -q[1]] : [-q[2], 0, q[0]]; u = unit(u);
      const v = [q[1] * u[2] - q[2] * u[1], q[2] * u[0] - q[0] * u[2], q[0] * u[1] - q[1] * u[0]];
      const ang = i => { const d = points[i].map((x, k) => x - o[k]); return Math.atan2(dot(d, v), dot(d, u)); };
      piece.ids = ids.map(i => [ang(i), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    }
    pieces.push(piece);
  });
  return { points, pieces, lo, hi };
}
// Corners, edges, faces of a solid slice, and its volume (divergence theorem)
function measure(cut) {
  const E = new Set(); let vol = 0; const sides = {}; const lens = [];
  for (const f of cut.pieces) {
    const p = f.ids.map(i => cut.points[i]); sides[p.length] = (sides[p.length] || 0) + 1;
    f.ids.forEach((a, k) => {
      const b = f.ids[(k + 1) % f.ids.length], key = a < b ? a + ',' + b : b + ',' + a;
      if (!E.has(key)) { E.add(key); lens.push(len(cut.points[a].map((x, q) => x - cut.points[b][q]))); }
    });
    for (let k = 1; k + 1 < p.length; k++) {
      const [a, b, c] = [p[0], p[k], p[k + 1]];
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
  }
  return { corners: cut.points.length, edges: E.size, faces: cut.pieces.length, vol, sides, even: lens.length ? Math.max(...lens) / Math.min(...lens) < 1.02 : false };
}

// ---------- nets ----------
// The box in n dimensions has 2n cells, numbered like axes(n). A net is a tree saying which cell hangs from which:
// parent[c], with -1 at the root. Folded shut it is the box; opening every hinge by 90 degrees lays it flat.
const boxAxes = { 3: axes(3), 4: axes(4) };
function treeOrder(parent) {
  const out = [parent.indexOf(-1)];
  for (let i = 0; i < out.length; i++) parent.forEach((p, c) => { if (p === out[i]) out.push(c); });
  return out;
}
// The 2^(n-1) corners of every cell, with all hinges open by angle a (0 = shut, π/2 = flat).
// The root lies on the floor: the last coordinate is height above it.
function fold(parent, n, a) {
  const N = boxAxes[n], order = treeOrder(parent), T = [], c = Math.cos(a), s = Math.sin(a);
  const L = toFloor(N[order[0]]);
  for (const k of order) {
    const p = parent[k];
    if (p < 0) { T[k] = v => v; continue; }
    const np = N[p], nk = N[k], up = T[p];
    T[k] = v => {                                           // swing about the shared ridge, from nk towards np
      const x = dot(v, nk) - 1, y = dot(v, np) - 1, dx = c * x - s * y - x, dy = s * x + c * y - y;
      return up(v.map((q, i) => q + dx * nk[i] + dy * np[i]));
    };
  }
  const corners = signs(n);
  return N.map((m, k) => corners.filter(v => dot(v, m) > 0).map(v => { const q = L(T[k](v)); q[n - 1] += 1; return q; }));
}
// Swap axes so the root's outward normal points straight down.
function toFloor(m) {
  const n = m.length, i = m.findIndex(x => x), s = m[i];
  return v => { const q = v.slice(); q[i] = v[n - 1]; q[n - 1] = -s * v[i]; if (i !== n - 1 && s > 0) q[i] = -q[i]; if (i === n - 1 && s > 0) q[0] = -q[0]; return q; };
}
// Where each cell's centre lands on the grid when the net is flat
function layout(parent, n) {
  return fold(parent, n, Math.PI / 2).map(c => c[0].slice(0, n - 1).map((_, k) => Math.round(c.reduce((s, v) => s + v[k], 0) / c.length / 2)));
}

// ---------- a hand made of blocks ----------
// Unit blocks named by their low corner. The hand is turned about the point (0, 1, 2); x is thumb-to-little-finger.
function handBlocks() {
  const b = [];
  for (let x = -2; x < 2; x++) for (let z = -1; z < 2; z++) b.push([x, 0, z]);
  [[-2, 1], [-1, 2], [0, 3], [1, 2]].forEach(([x, h]) => { for (let z = 2; z < 2 + h; z++) b.push([x, 0, z]); b.push([x, 1, 1 + h]); });
  b.push([2, 0, 0], [2, 1, 0]);
  return b.map(([x, y, z]) => [x + 0.5, y - 0.5, z - 0.5]);
}
// Its flat twin: a hand cut from card
function handSquares() {
  const b = [];
  for (let x = -2; x < 2; x++) for (let y = -3; y < 0; y++) b.push([x, y]);
  [[-2, 1], [-1, 2], [0, 3], [1, 2]].forEach(([x, h]) => { for (let y = 0; y < h; y++) b.push([x, y]); });
  b.push([2, -2], [2, -1]);
  return b.map(([x, y]) => [x + 0.5, y + 0.5]);
}
const key = p => p.map(x => Math.round(x * 2)).join();
function overlap(A, B) { const s = new Set(B.map(key)); return A.filter(p => s.has(key(p))).length; }

const api = { PHI, dot, len, unit, apply, mul, transpose, identity, det, turn, toLast, randomTurn, lead, pose, get, ids: Object.keys(makers), slice, measure, axes, signs, treeOrder, fold, layout, handBlocks, handSquares, overlap, key };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Four = api;
})(typeof window !== 'undefined' ? window : globalThis);
