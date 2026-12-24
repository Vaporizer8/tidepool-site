// node rope-test.js [seed] [how many]: do tangles that are known not to be knots really come undone?
// Random smooth loops with 6 to 12 crossings, coin tosses at each, kept when the Jones polynomial is 1.
const K = require('./knot.js'), L = require('./rope.js');
let seed = +process.argv[2] || 1; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const curve = h => { const c = []; for (let k = 1; k <= h; k++) c.push([k, ...[0, 0, 0, 0].map(() => (Math.random() - .5) / k ** .6)]); return Array.from({ length: 260 }, (_, i) => { const t = i / 260 * 2 * Math.PI; let x = 0, y = 0; for (const [k, a, b, p, q] of c) { x += a * Math.cos(k * t) + b * Math.sin(k * t); y += p * Math.cos(k * t) + q * Math.sin(k * t); } return [x, y]; }); };
const want = +process.argv[3] || 60, by = [0, 0, 0, 0, 0, 0]; let n = 0, stuck = 0, tight = 0, slipped = 0;
while (n < want) {
  const pts = curve(4 + Math.floor(Math.random() * 4)), S = K.shadow(pts); if (S.n < 6 || S.n > 12) continue;
  const b = K.chance(S), key = K.jones(S, b); if (key !== '0|1') continue; n++;
  const xs = pts.flat(), o = L.fromDrawing(pts, S, b, key, Math.max(...xs) - Math.min(...xs)); if (!o) { tight++; continue; }
  let shakes = 0; for (;;) { while (o.steps < 2400 && !o.settled && o.E > 1.003) o.step(); if (o.E <= 1.003 || shakes === 5) break; o.shake(); shakes++; }
  const v = L.bestView(o.points(), 40); if (v.S.n <= 24 && K.jones(v.S, v.bits) !== key) slipped++;
  if (o.E <= 1.003) by[shakes]++; else stuck++;
}
console.log(`${n} tangles: free after 0..5 shakes ${by.join(' ')}, stuck ${stuck}, too tight to lay ${tight}, passed through itself ${slipped}`);
