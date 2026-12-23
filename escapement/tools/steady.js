// Steady state of an escapement clock at drive torque T: amplitude and period.
// Low-Q oscillators are simply run until they settle. For high-Q pendulums
// (time constant ~20 minutes) we shoot instead: start at amplitude A, run three
// swings, and find the A at which the swing neither grows nor shrinks.
const E = require('../esc.js');
const D = E.D2R;
const DT = +(process.env.DT || 5e-4);

function peaks(key, T, A, n, mu) {
  const c = new E.Clock(key, { T, amp: A / D, mu });
  const out = []; let prevOm = 0, guard = 0;
  while (out.length < n && guard++ < 2e6 && !c.tripped) {
    c.step(DT);
    if (prevOm > 0 && c.om <= 0) out.push(c.th);
    prevOm = c.om;
  }
  return { out, c };
}
function growth(key, T, A, mu) {
  const { out, c } = peaks(key, T, A, 3, mu);
  if (c.tripped || out.length < 3) return NaN;
  return (out[2] - out[0]) / 2;
}
function periodAt(c, cycles) {
  const ups = []; let prev = c.th, amp = 0, guard = 0;
  while (ups.length < cycles + 1 && guard++ < 4e6 && !c.tripped) {
    c.step(DT); amp = Math.max(amp, Math.abs(c.th));
    if (prev < 0 && c.th >= 0) ups.push(c.t - DT * c.th / (c.th - prev));
    prev = c.th;
  }
  return { period: (ups[ups.length - 1] - ups[0]) / (ups.length - 1), amp: amp / D, tripped: c.tripped };
}
function steady(key, T, opts = {}) {
  const d = E.DESIGNS[key], mu = opts.mu;
  if (d.Q < 200) {
    const c = new E.Clock(key, { T, mu });
    const settle = opts.settle ?? (d.osc === 'foliot' ? 120 : 8 * d.Q / Math.PI * 2);
    while (c.t < settle && !c.tripped) c.step(DT);
    return periodAt(c, opts.cycles ?? 10);
  }
  // shooting on amplitude
  let a = (opts.guess ?? d.amp) * D, ga = growth(key, T, a, mu);
  let b = a * (ga > 0 ? 1.15 : 0.87), gb = growth(key, T, b, mu);
  let k = 0;
  while (!(ga * gb < 0) && k++ < 12) { a = b; ga = gb; b = b * (gb > 0 ? 1.15 : 0.87); gb = growth(key, T, b, mu); if (isNaN(gb)) return { period: NaN, amp: NaN, tripped: true }; }
  for (let it = 0; it < 30 && Math.abs(b - a) > 1e-7; it++) {
    const m = (a + b) / 2, gm = growth(key, T, m, mu);
    if (isNaN(gm)) break;
    if (gm * ga > 0) { a = m; ga = gm; } else { b = m; gb = gm; }
  }
  const A = (a + b) / 2;
  const { c } = peaks(key, T, A, 2, mu);
  return periodAt(c, opts.cycles ?? 10);
}
module.exports = { steady };
if (require.main === module) {
  const key = process.argv[2];
  for (const T of process.argv.slice(3).map(Number)) { const t0 = Date.now(); console.log(key, T, JSON.stringify(steady(key, T)), Date.now() - t0, 'ms'); }
}
