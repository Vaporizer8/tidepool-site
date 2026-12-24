// Numbers quoted on the page. Run: node thirteen/tools/check.js            (a few seconds)
//                              node thirteen/tools/check.js breed 1 4      (seeds 1 to 4, slower)
const B = require('../beast.js'), f = (v, d = 3) => v.toFixed(d);
if (process.argv[2] === 'breed') {
  for (let s = +process.argv[3]; s <= +process.argv[4]; s++) {
    const h = new B.Herd(s); while (h.gen < 60) { h.one(); if (h.gen === 1 && h.made === 0 && !h.best.length) break; }
    const c = h.best.slice(0, 40).map(p => ({ n: p.n, m: B.fitness(p.n, 720) })).filter(p => p.m).sort((a, b) => a.m.score - b.m.score)[0];
    console.log(s, 'turn at all', h.alive, h.log.filter((_, i) => i % 10 === 0).map(v => f(v)).join(' '));
    if (c) console.log('  ', c.n.map(v => f(v, 1)).join(' '), 'push', f(c.m.push), 'bob', f(c.m.bob), 'high', f(c.m.high, 1), 'lift', f(c.m.lift, 1), 'stride', f(c.m.stride, 0));
  }
  return;
}
const o = new Float64Array(14); B.leg(B.HOLY, 0, o);
console.log('foot at t=0', f(o[12], 2), f(o[13], 2), '(MathWorld: -43.16 -91.76)');
for (let p = 1; p <= 6; p++) { const w = new B.Walker(B.HOLY, p); console.log(p, 'pairs', w.ok, 'bob mm', w.m && f(w.m.bob * 15, 1), 'push', f(w.m.push), 'start wind', f(w.startWind(), 2)); }
for (const wind of [3, 4, 4.5, 5, 5.5, 6, 7, 8, 10, 12]) {
  const w = new B.Walker(B.HOLY, 3); for (let i = 0; i < 40000; i++) w.step(wind, 0.001);
  const x = w.x; for (let i = 0; i < 20000; i++) w.step(wind, 0.001); console.log('wind', wind, 'speed m/s', f((w.x - x) * B.U / 20));
}
// how far can each rod be cut or stretched, alone, before the leg jams / needs twice the push?
const P0 = new B.Walker(B.HOLY, 3).m.push, turns = n => !!B.trace(n, 720);
const walks = n => { const g = B.gait(n, 3, 720, 0); return !!g && !g.fallen && B.measure(n, g, 0.5).push < 2 * P0; };
const out = B.HOLY.map((v, i) => { const reach = (dir, test) => { let q = 0; while (q < 20) { const n = B.HOLY.slice(); n[i] = v * (1 + dir * (q + 0.1) / 100); if (!test(n)) break; q += 0.1; } return +(dir * q).toFixed(1); };
  return [B.NAMES[i], reach(-1, turns), reach(-1, walks), reach(1, walks), reach(1, turns)]; });
console.log(JSON.stringify(out));
// when does the foot leave the ground, against how close the crank pin is to the fixed pivot
const J = B.trace(B.HOLY, 720); let near = [1e9], fast = [0], top = [-1e9]; const inc = [];
for (let s = 0; s < 720; s++) { const d = Math.hypot(J[s*14+2]-J[s*14], J[s*14+3]-J[s*14+1]); if (d < near[0]) near = [d, s/2]; const v = Math.hypot(J[(s+1)%720*14+12]-J[s*14+12], J[(s+1)%720*14+13]-J[s*14+13])*720/B.TAU; if (v > fast[0]) fast = [v, s/2]; if (J[s*14+13] > top[0]) top = [J[s*14+13], s/2]; }
let low = 0; for (let s = 0; s < 720; s++) if (J[s*14+13] < -91.84 + 1) low++;
console.log('pin nearest', near, 'foot fastest', fast, 'foot highest', top, 'share of turn within 1 unit of ground', low/720, 'k limit', near[0] + B.HOLY[2]);
let ok = 0; const h = new B.Herd(77); for (let i = 0; i < 100000; i++) if (B.trace(B.HOLY.map(() => 5 + 75 * h.r()), 180)) ok++; console.log('random legs that turn', ok / 1e5);
