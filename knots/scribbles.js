// node scribbles.js [seed] [seconds]: how often is a random scribble knotted, if every crossing is a coin toss?
// For each random closed curve it counts all 2^n ways to choose the crossings, so only the curves are sampled.
const K = require('./knot.js'); K.load(require('./table.js'));
let seed = +process.argv[2] || 1; const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const curve = h => { const c = []; for (let k = 1; k <= h; k++) c.push([k, ...[0, 0, 0, 0].map(() => (R() - .5) / k ** .6)]); return Array.from({ length: 260 }, (_, i) => { const t = i / 260 * 2 * Math.PI; let x = 0, y = 0; for (const [k, a, b, p, q] of c) { x += a * Math.cos(k * t) + b * Math.sin(k * t); y += p * Math.cos(k * t) + q * Math.sin(k * t); } return [x, y]; }); };
const out = {}, hard = [], end = Date.now() + 1000 * (+process.argv[3] || 40);
while (Date.now() < end) {
  const pts = curve(3 + Math.floor(R() * 6)), S = K.shadow(pts), n = S.n; if (n < 3 || n > 14) continue;
  const o = out[n] = out[n] || { curves: 0, free: 0, tre: 0, fig: 0, maxflip: 0 }; if (o.curves >= 150) continue;
  const c = K.everyJones(S), M = c.length; let f = 0, t = 0, g = 0; const smooth = n > 11 || K.faces(S, 0).every(x => x.length > 1);
  for (let s = 0; s < M; s++) { const k = c[s]; if (k === '0|1') { f++; if (n < 12 && smooth) { const m = K.moves(S, s); if (!m.r1 && !m.r2 && !m.r3) hard.push([n, s, pts.map(p => p.map(v => +v.toFixed(3)))]); } } else if (k === '1|1,0,1,-1' || k === '-4|-1,1,0,1') t++; else if (k === '-2|1,-1,1,-1,1') g++; }
  o.curves++; o.free += f / M; o.tre += t / M; o.fig += g / M;
}
if (process.argv[4]) require('fs').writeFileSync(process.argv[4], JSON.stringify({ out, hard }));
for (const n in out) { const o = out[n]; console.log(n, o.curves, 'free', (o.free / o.curves).toFixed(3), 'trefoil', (o.tre / o.curves).toFixed(3), 'figure eight', (o.fig / o.curves).toFixed(3)); }
console.log('hard unknots', hard.map(h => h[0]).join(' '));
