// node check.js : tests the geometry against known results. node check.js nets > nets.js : writes every net of the cube and tesseract.
const F = require('./four.js');
const S5 = Math.sqrt(5);
let bad = 0;
const ok = (name, got, want, tol = 0) => { const good = typeof want === 'number' && typeof got === 'number' ? Math.abs(got - want) <= tol : String(got) === String(want); if (!good) bad++; console.error(good ? 'ok  ' : 'FAIL', name, got, good ? '' : 'wanted ' + want); };

// ---- every net, by walking all spanning trees of "which cells touch" ----
function nets(n) {
  const m = 2 * n, E = [];
  for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (i >> 1 !== j >> 1) E.push([i, j]);
  const found = new Map(); let trees = 0;
  // signed permutations of the flat space, reflections included: mirror-image nets count once
  const d = n - 1, perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
  const syms = perms([...Array(d).keys()]).flatMap(p => F.signs(d).map(s => [p, s]));
  const canon = pts => syms.map(([p, s]) => {
    const q = pts.map(v => p.map((k, i) => v[k] * s[i])), lo = q[0].map((_, k) => Math.min(...q.map(v => v[k])));
    return q.map(v => v.map((x, k) => x - lo[k]).join('')).sort().join(' ');
  }).sort()[0];
  const seen = new Map();
  (function grow(i, used, comp) {
    if (used.length === m - 1) {
      trees++;
      const adj = Array.from({ length: m }, () => []); used.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
      // root at the most central cell, so the net folds up evenly
      let best = null;
      for (let r = 0; r < m; r++) {
        const par = Array(m).fill(-2), dep = Array(m).fill(0), q = [r]; par[r] = -1;
        for (const c of q) for (const e of adj[c]) if (par[e] === -2) { par[e] = c; dep[e] = dep[c] + 1; q.push(e); }
        const cost = Math.max(...dep) * 100 + dep.reduce((s, x) => s + x);
        if (!best || cost < best.cost) best = { cost, par };
      }
      const lay = F.layout(best.par, n), raw = lay.map(v => v.join()).sort().join(' ');
      let c = seen.get(raw); if (c === undefined) { c = canon(lay); seen.set(raw, c); }
      const old = found.get(c);
      if (new Set(lay.map(String)).size !== m) throw Error('net overlaps itself');
      if (!old || best.cost < old.cost) found.set(c, best);
      return;
    }
    if (E.length - i < m - 1 - used.length) return;
    const [a, b] = E[i];
    if (comp[a] !== comp[b]) grow(i + 1, [...used, E[i]], comp.map(x => x === comp[b] ? comp[a] : x));
    grow(i + 1, used, comp);
  })(0, [], [...Array(m).keys()]);
  return { trees, list: [...found.values()].sort((a, b) => a.cost - b.cost).map(x => x.par) };
}
const enc = p => p.map(x => x < 0 ? 'r' : x).join('');
const n3 = nets(3), n4 = nets(4);
ok('spanning trees of the cube', n3.trees, 384); ok('nets of the cube', n3.list.length, 11);
ok('spanning trees of the tesseract', n4.trees, 82944); ok('nets of the tesseract', n4.list.length, 261);
if (process.argv[2] === 'nets') console.log(`// Every net of the cube (${n3.list.length}) and of the tesseract (${n4.list.length}), written by check.js.\n// One character per cell: the cell it hangs from, r for the root.\nconst NETS={3:'${n3.list.map(enc).join(' ')}'.split(' '),4:'${n4.list.map(enc).join(' ')}'.split(' ')};`);
// folded shut, every net is the same box: 2^n corners, all heights 0 or 2
for (const [n, L] of [[3, n3.list], [4, n4.list]]) ok(`shut nets are boxes (${n}D)`, L.every(p => { const c = F.fold(p, n, 0).flat(); return new Set(c.map(v => v.map(x => Math.round(x)).join())).size === 2 ** n && c.every(v => v[n - 1] > -1e-9 && v[n - 1] < 2 + 1e-9); }), true);

// ---- the solids: corners, edges, cells, corners per cell ----
const facts = { tetrahedron: [4, 6, 4, 3], cube: [8, 12, 6, 4], octahedron: [6, 12, 8, 3], dodecahedron: [20, 30, 12, 5], icosahedron: [12, 30, 20, 3], rhombic: [14, 24, 12, 4], c5: [5, 10, 5, 4], c8: [16, 32, 8, 8], c16: [8, 24, 16, 4], c24: [24, 96, 24, 6], c120: [600, 1200, 120, 20], c600: [120, 720, 600, 4], tetraprism: [8, 16, 6], duoprism: [9, 18, 6, 6] };
for (const id in facts) { const s = F.get(id), f = facts[id]; ok(id, [s.verts.length, s.edges.length, s.cells.length].join(), f.slice(0, 3).join()); if (f[3]) ok(id + ' cells alike', s.cells.every(c => c.length === f[3]), true); }

// ---- adding up the slices gives the known four-dimensional volume (edge a) ----
const vol = { c5: S5 / 96, c8: 1, c16: 1 / 6, c24: 2, c120: 15 * (105 + 47 * S5) / 4, c600: 25 * (2 + S5) / 4, tetraprism: Math.SQRT2 / 12, duoprism: 3 / 16 };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const id in vol) {
  const s = F.get(id), P = F.pose(s, F.randomTurn(4, rnd)), a = F.len(s.verts[s.edges[0][0]].map((x, k) => x - s.verts[s.edges[0][1]][k]));
  const { lo, hi } = F.slice(P, 0), N = 1000; let v = 0, euler = true, most = 0;
  for (let i = 0; i < N; i++) { const m = F.measure(F.slice(P, lo + (hi - lo) * (i + 0.5) / N)); v += m.vol; most = Math.max(most, m.faces); if (id !== 'c120' && id !== 'c600' && m.corners - m.edges + m.faces !== 2) euler = false; }
  ok(id + ' volume', v * (hi - lo) / N / a ** 4 / vol[id], 1, 1e-3); ok(id + ' Euler in every slice', euler, true); console.error('     most faces in one slice', most);
}
// ---- famous slices ----
const cut = (id, kind, h) => { const m = F.measure(F.slice(F.pose(F.get(id), F.toLast(F.lead(F.get(id), kind))), h)); return JSON.stringify(m.sides) + (m.even ? ' even' : ''); };
ok('tesseract, corner first, middle: octahedron', cut('c8', 'corner', 0), '{"3":8} even');
ok('tesseract, corner first, quarter: tetrahedron', cut('c8', 'corner', 0.5), '{"3":4} even');
ok('tesseract, cell first: cube', cut('c8', 'cell', 0.1), '{"4":6} even');
ok('24-cell, cell first, middle: cuboctahedron', cut('c24', 'cell', 0), '{"3":8,"4":6} even');
ok('24-cell, corner first, middle: rhombic dodecahedron', cut('c24', 'corner', 0), '{"4":12} even');
for (const id of ['c5', 'c8', 'c16', 'c24', 'c120', 'c600']) for (const k of ['corner', 'edge', 'face', 'cell']) console.error('    ', id, k, cut(id, k, 0));

// ---- what the game says about its solids: most sides, or faces and sides per face, over many random cuts ----
for (const [id, want] of [['tetrahedron', 4], ['cube', 6], ['octahedron', 6], ['dodecahedron', 10], ['icosahedron', 12]]) {
  let most = 0; for (let i = 0; i < 20000; i++) most = Math.max(most, F.slice(F.pose(F.get(id), F.randomTurn(3, rnd)), (rnd() - 0.5) * 0.5).pieces.length);
  ok(id + ' most sides', most, want);
}
for (const id of ['c5', 'c8', 'c16', 'c24', 'tetraprism', 'duoprism']) {
  let most = 0, sides = 0, mid = 0; for (let i = 0; i < 4000; i++) { const P = F.pose(F.get(id), F.randomTurn(4, rnd)), m = F.measure(F.slice(P, (rnd() - 0.5) * 1.2)); most = Math.max(most, m.faces); sides = Math.max(sides, ...Object.keys(m.sides).map(Number), 0); mid += F.measure(F.slice(P, 0)).faces / 4000; }
  console.error('    ', id, 'most faces', most, 'most sides to a face', sides, 'faces in the middle, on average', mid.toFixed(1));
}

// ---- the hand: no turn and shift in three dimensions makes a left hand right ----
function best(A, n) {
  const B = A.map(p => [-p[0], ...p.slice(1)]), perms = n === 2 ? [[0, 1], [1, 0]] : [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  let shifted = 0, centred = 0, turns = 0;
  for (const p of perms) for (const s of F.signs(n)) {
    const M = p.map((k, i) => Array.from({ length: n }, (_, j) => j === k ? s[i] : 0)); if (F.det(M) < 0) continue; turns++;
    const C = A.map(q => F.apply(M, q)); centred = Math.max(centred, F.overlap(C, B));
    const cnt = {}; for (const c of C) for (const b of B) { const k = F.key(c.map((x, i) => x - b[i])); cnt[k] = (cnt[k] || 0) + 1; }
    shifted = Math.max(shifted, ...Object.values(cnt));
  }
  return { blocks: A.length, turns, centred, shifted };
}
console.error(best(F.handBlocks(), 3), best(F.handSquares(), 2));
console.error(bad ? bad + ' FAILED' : 'all good'); process.exitCode = bad ? 1 : 0;
