// Offline experiments behind the numbers on the page.   node measure.js <name> [seed …]
const Land = require('./land.js');
const [, , what, ...a] = process.argv, seeds = a.length ? a.map(Number) : [1, 2, 3];
const run = (l, Myr, f) => { const n = Math.round(Myr * 100); for (let s = 0; s < n; s++) { l.step(1e4); if (f && f(l, s) === false) break; } return l; };
const make = (seed, o = {}) => Object.assign(new Land(o.w || 240, o.d || 180, { seed, cell: o.cell }), o.set);
const R = (v, n = 2) => +v.toFixed(n);
const wet1 = l => { const s = l.sides(); let c = 0; for (const v of s) c += v; return 1 - c / l.n; };   // share of land draining to the back coast

const jobs = {
  // How does height depend on the lifting rate, and how long does a change take?
  uplift(seed) {
    for (const u of [0.25, 0.5, 1]) { const l = make(seed, { set: { uplift: u * 1e-3 } }); run(l, 5); const s = l.stats(); console.log('uplift', seed, u, 'peak', R(s.peak, 0), 'mean', R(s.mean, 0)); }
  },
  response(seed) {
    for (const [u0, u1] of [[0.25, 0.5], [0.25, 1], [0.5, 1], [1, 0.25]]) {
      const l = make(seed, { set: { uplift: u0 * 1e-3 } }); run(l, 5); const m0 = l.stats().mean; l.uplift = u1 * 1e-3; let t50 = 0, t90 = 0;
      run(l, 4, (l, s) => { const k = (l.wornRate * 1e3 - u0) / (u1 - u0); if (!t50 && k > 0.5) t50 = (s + 1) / 100; if (!t90 && k > 0.9) { t90 = (s + 1) / 100; return false; } });
      console.log('response', seed, u0, '->', u1, 'half', t50, '90%', t90, 'Myr');
    }
  },
  // Which way does the watershed move when the rain comes from one side? The same land, three skies.
  wind(seed) {
    const share = {}, line = ['wind', seed];
    for (const wind of ['even', 'back', 'front']) {
      const l = make(seed); run(l, 3); const b0 = wet1(l); l.wind = wind; run(l, 6);
      const s = l.sides(), r = [0, 0], c = [0, 0], g = [0, 0]; for (let i = 0; i < l.n; i++) { if (l.rec[i] === i) continue; r[s[i]] += l.rain[i]; c[s[i]]++; g[s[i]] += (l.water[i] - l.water[l.rec[i]]) / l.dist[i]; }
      share[wind] = wet1(l); line.push(`| ${wind}: back share ${R(b0, 3)} -> ${R(share[wind], 3)}, peak ${R(l.stats().peak, 0)}, rain back ${R(r[0] / c[0])} front ${R(r[1] / c[1])}, mean slope back ${R(g[0] / c[0], 3)} front ${R(g[1] / c[1], 3)}`);
    }
    console.log(...line);
  },
  // Hack: longest stream against basin area, over every cell bigger than 1 km².
  hack(seed) {
    const l = make(seed); run(l, 5); const L = new Float64Array(l.n);
    for (let k = l.n - 1; k >= 0; k--) { const i = l.order[k], r = l.rec[i]; if (r !== i) L[r] = Math.max(L[r], L[i] + l.dist[i]); }
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, big = 0; const bins = {};
    for (let i = 0; i < l.n; i++) { if (l.area[i] < 1e6 || l.rec[i] === i) continue; const x = Math.log(l.area[i] / 1e6), y = Math.log(L[i] / 1e3); const b = Math.floor(x / 0.5); (bins[b] = bins[b] || []).push([x, y]); }
    for (const b in bins) { const m = bins[b]; if (m.length < 5) continue; const x = m.reduce((s, p) => s + p[0], 0) / m.length, y = m.reduce((s, p) => s + p[1], 0) / m.length; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const h = (n * sxy - sx * sy) / (n * sxx - sx * sx); console.log('hack', seed, 'exponent', R(h, 3), 'coefficient', R(Math.exp((sy - h * sx) / n)), 'bins', n);
  },
  // Stop the lifting: how long do the mountains last?
  stop(seed) {
    const l = make(seed); run(l, 5); const s0 = l.stats(); l.uplift = 0; let out = [];
    run(l, 10, (l, s) => { if ([49, 99, 199, 499, 999].includes(s)) { const q = l.stats(); out.push((s + 1) / 100 + ' Myr: mean ' + R(q.mean / s0.mean, 3) + ' peak ' + R(q.peak / s0.peak, 3)); } }); console.log('stop', seed, out.join(' | '));
  },
  // Does the river network ever settle?
  settle(seed) {
    const l = make(seed); let prev = null, out = [];
    run(l, 10, (l, s) => { if ((s + 1) % 100) return; let c = 0, m = 0; if (prev) for (let i = 0; i < l.n; i++) { if (l.area[i] < 1e6) continue; m++; if (l.rec[i] !== prev[i]) c++; } if (prev) out.push(R(100 * c / m, 1)); prev = l.rec.slice(); });
    const p = l.river(l.biggestMouth()), g = l.goal(p); let e = 0; for (let k = 0; k < p.length; k++) e = Math.max(e, Math.abs(l.h[p[k]] - g[k])); console.log('settle', seed, '% of stream cells rerouted in each Myr:', out.join(' '), 'biggest gap between river and goal', R(e, 1), 'm of', R(g[g.length - 1], 0));
  },
  // On folded rock, which beds stand proud? Height against the average of the 4 km square around each cell.
  beds(seed) {
    const l = make(seed, { set: { rock: 'fold' } }); run(l, 4); const { w, d } = l, S = {};
    for (let y = 10; y < d - 10; y++) for (let x = 10; x < w - 10; x++) { let m = 0; for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) m += l.h[(y + b) * w + x + a]; const i = y * w + x, k = Land.BEDS[l.bedAt(x, y, l.h[i] - l.up[i])].name, o = S[k] = S[k] || [0, 0, 0]; o[0]++; o[1] += l.h[i] - m / 441; o[2] += l.h[i]; }
    console.log('beds', seed, Object.entries(S).map(([k, o]) => `${k}: ${R(100 * o[0] / (w - 20) / (d - 20), 0)}% of land, ${R(o[1] / o[0], 0)} m above surroundings`).join(' | '));
  },
  // Does the answer depend on the grid or the time step?
  grid(seed) {
    for (const [w, d, cell] of [[120, 90, 400], [240, 180, 200], [360, 270, 133.333]]) { const l = make(seed, { w, d, cell }); run(l, 5); const s = l.stats(); console.log('grid', seed, cell | 0, 'm peak', R(s.peak, 0), 'mean', R(s.mean, 0)); }
    const l = make(seed); for (let s = 0; s < 2000; s++) l.step(2500); const s = l.stats(); console.log('dt 2500', seed, R(s.peak, 0), R(s.mean, 0));
  },
};
for (const s of seeds) jobs[what](s);
