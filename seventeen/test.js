// node test.js : checks the group tables, the symmetry elements, the questions and the $2 shop
const W = require('./groups.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const EXPECT = { // from the Wikipedia table: highest rotation, mirrors?, glide off mirror?
  p1: [1, 0, 0], p2: [2, 0, 0], pm: [1, 1, 0], pg: [1, 0, 1], cm: [1, 1, 1], pmm: [2, 1, 0], pmg: [2, 1, 1], pgg: [2, 0, 1], cmm: [2, 1, 1],
  p4: [4, 0, 0], p4m: [4, 1, 1], p4g: [4, 1, 1], p3: [3, 0, 0], p3m1: [3, 1, 1], p31m: [3, 1, 1], p6: [6, 0, 0], p6m: [6, 1, 1] };
for (const g of W.GROUPS) {
  const ops = W.worldOps(g), lv = W.latticeVectors(g, 3);
  // closure: every product of two ops is an op up to a lattice translation
  const same = (A, B) => A.L.every((r, i) => r.every((v, j) => Math.abs(v - B.L[i][j]) < 1e-9)) &&
    lv.some(v => Math.abs(A.t[0] - B.t[0] - v[0]) < 1e-9 && Math.abs(A.t[1] - B.t[1] - v[1]) < 1e-9);
  for (const A of ops) for (const B of ops) {
    const L = [[A.L[0][0]*B.L[0][0]+A.L[0][1]*B.L[1][0], A.L[0][0]*B.L[0][1]+A.L[0][1]*B.L[1][1]], [A.L[1][0]*B.L[0][0]+A.L[1][1]*B.L[1][0], A.L[1][0]*B.L[0][1]+A.L[1][1]*B.L[1][1]]];
    const t = [A.L[0][0]*B.t[0]+A.L[0][1]*B.t[1]+A.t[0], A.L[1][0]*B.t[0]+A.L[1][1]*B.t[1]+A.t[1]];
    ok(ops.some(C => same({ L, t }, C)), g.id + ' not closed: ' + A.frac.src + ' * ' + B.frac.src);
  }
  // ops are isometries in world space
  for (const o of ops) { const M = o.L; ok(Math.abs(M[0][0]*M[0][0]+M[1][0]*M[1][0]-1) < 1e-9 && Math.abs(M[0][0]*M[0][1]+M[1][0]*M[1][1]) < 1e-9, g.id + ' op not orthogonal ' + o.frac.src); }
  const tr = W.traits(g), e = EXPECT[g.id];
  ok(tr.maxRot === e[0] && +tr.mirror === e[1] && +tr.glideOffMirror === e[2], g.id + ' traits ' + JSON.stringify(tr));
  ok(W.identify(tr) === g.id, g.id + ' identified as ' + W.identify(tr));
  ok(tr.maxRot === g.rot, g.id + ' rot');
  const els = W.elements(g, [0, 0, 1, 1]);
  console.log(g.id.padEnd(5), g.orb.padEnd(6), 'ops', String(ops.length).padStart(2), 'rot centres in unit box', els.rot.map(r => r.n).sort().join(''), 'mirrors', els.lines.filter(l => l.mirror).length, 'glides', els.lines.filter(l => !l.mirror).length, JSON.stringify(tr));
}
const two = W.enumerateTwoDollar().sort();
console.log('signatures costing exactly $2:', two.length, two.join(' '));
const orbs = W.GROUPS.map(g => g.orb).sort();
ok(two.length === 17 && two.every(s => orbs.includes(s)), 'magic theorem list ' + two.join(' ') + ' vs ' + orbs.join(' '));
console.log(bad ? bad + ' failures' : 'all good');
