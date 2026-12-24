// node test.js [n]: checks the mathematics against itself and against KnotInfo's published values.
const K = require('./knot.js'), assert = require('assert'); K.load(require('./table.js'));
let seed = 7; const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const curve = (h = 5, N = 260) => { const c = []; for (let k = 1; k <= h; k++) c.push([k, (R() - .5) / k ** .6, (R() - .5) / k ** .6, (R() - .5) / k ** .6, (R() - .5) / k ** .6]); return Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI; let x = 0, y = 0; for (const [k, a, b, p, q] of c) { x += a * Math.cos(k * t) + b * Math.sin(k * t); y += p * Math.cos(k * t) + q * Math.sin(k * t); } return [x, y]; }); };
module.exports = { curve };
if (require.main !== module) return;
// a hand-made right-handed trefoil: V = t + t^3 - t^4
const tre = Array.from({ length: 200 }, (_, i) => { const t = i / 200 * 2 * Math.PI; return [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t)]; });
let S = K.shadow(tre); assert.equal(S.n, 3); let b = K.woven(S); if (K.writhe(S, b) < 0) b ^= 7;
assert.equal(K.jones(S, b), '1|1,0,1,-1'); assert.equal(K.alexander(S, b), '1,-1,1'); assert.equal(K.identify(S, b).names[0], '3_1');
// 1. The one-at-a-time and the all-at-once Jones polynomials agree; laid-on-top is never knotted; colourings match determinants
let n1 = 0, ways = 0; const kinds = new Set();
for (let i = 0; i < 400; i++) {
  S = K.shadow(curve(2 + i % 5)); if (S.n > 12) continue;
  const all = K.everyJones(S); ways += all.length;
  for (let j = 0; j < 12; j++) { const s = K.chance(S); assert.equal(K.jones(S, s), all[s]); n1++;
    const d = K.det(all[s]), al = K.alexander(S, s).split(',').map(Number); assert.equal(Math.abs(al.reduce((x, y, k) => x + (k & 1 ? -y : y), 0)), d); assert.equal(Math.abs(al.reduce((x, y) => x + y, 0)), 1);
    for (const p of [3, 5, 7]) { const c = K.colour(S, s, p); assert.equal(!!c, d % p === 0); if (c) K.arcs(S, s).rows.forEach(r => assert.equal((2 * c[r.over] - c[r.from] - c[r.to]) % p, 0)); }
    const id = K.identify(S, s, all[s]); assert(id.names.length > 0, 'nameless'); kinds.add(id.names.join('/')); }
  assert.equal(all[K.laid(S)], '0|1');
  const w = K.woven(S); assert(S.n === 0 || K.alternating(S, w)); if (S.n && K.reduced(S, w)) assert(K.identify(S, w).names.every(x => x !== '0_1'));
}
console.log(n1, 'diagrams: both Jones routines agree, colourings match, every one named;', ways, 'diagrams censused;', kinds.size, 'different answers');
