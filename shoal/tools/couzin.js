// Rerun Couzin et al. 2005 Fig. 1 in open water with the game's fish (paper rules only: no rocks,
// no home, constant speed): accuracy against the share of informed fish, for several school sizes.
// Accuracy as in the paper: 1 − (mean angle between the school's travel and the preferred
// direction) / (π/2), so 1 is always on course and 0 is random. Writes JSON to stdout.
// node shoal/tools/couzin.js [reps] [steps]   (runs in worker threads)
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../sim.js');
// Each school starts together, all heading one random way (not east); then k of them learn that
// east is where to go. Starting from a scattered cloud instead mostly measured how often a cloud
// fails to become one school at all.
function run(n, k, seed, q, steps) {
  const h0 = S.rng(seed + 1)() * 2 * Math.PI;
  const w = new S.World({ n, k, start: [0, 0, h0], lure: [1e9, 0], params: { q, dt: +(process.env.DT || 0.1), speed: +(process.env.SPEED || 3) } }, seed);
  let cx0 = 0, cy0 = 0, cx = 0, cy = 0, x0 = null;
  for (let s = 0; s < steps; s++) {
    if (s === steps - 50) { x0 = w.fish.map(f => [f.x, f.y]); for (const f of w.fish) { cx0 += f.x; cy0 += f.y; } }
    w.step();
  }
  for (const f of w.fish) { cx += f.x; cy += f.y; }
  const g = w.groups();
  // share: fish whose own track over the last 50 steps points within 30° of east
  let led = 0;
  w.fish.forEach((f, i) => { if (Math.abs(Math.atan2(f.y - x0[i][1], f.x - x0[i][0])) < Math.PI / 6) led++; });
  // the piece of the school holding most of the informed fish (the whole school if there are none)
  const lead = k ? [...g].sort((a, b) => b.inf - a.inf || b.fish.length - a.fish.length)[0] : g[0];
  let lx0 = 0, ly0 = 0, lx = 0, ly = 0;
  for (const f of lead.fish) { lx += f.x; ly += f.y; lx0 += x0[f.id][0]; ly0 += x0[f.id][1]; }
  return { dev: Math.abs(Math.atan2(cy - cy0, cx - cx0)), devLead: Math.abs(Math.atan2(ly - ly0, lx - lx0)), whole: g[0].fish.length / n, lead: lead.fish.length / n, led: led / n };
}
if (!isMainThread) {
  const { jobs } = workerData;
  parentPort.postMessage(jobs.map(j => Object.assign(j, run(j.n, j.k, j.seed, j.q, j.steps))));
} else {
  const reps = +(process.argv[2] || 100), steps = +(process.argv[3] || 3000), q = +(process.argv[4] || 0.5);
  const NS = [10, 50, 100, 200], PS = [0, 0.01, 0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5];
  const jobs = [];
  for (const n of NS) for (const p of PS) {
    const k = Math.round(p * n);
    if (p > 0 && k === 0) continue;
    if (jobs.some(j => j.n === n && j.k === k)) continue;
    for (let r = 0; r < reps; r++) jobs.push({ n, k, seed: 9000 + r * 31 + n * 7 + k, q, steps });
  }
  jobs.sort((a, b) => b.n - a.n);
  const T = require('os').cpus().length, chunks = Array.from({ length: T }, () => []);
  jobs.forEach((j, i) => chunks[i % T].push(j));
  const t0 = Date.now();
  Promise.all(chunks.map(c => new Promise(res => { const w = new Worker(__filename, { workerData: { jobs: c } }); w.on('message', res); }))).then(parts => {
    const all = parts.flat(), out = {};
    for (const j of all) {
      const key = j.n + ':' + j.k; const o = out[key] || (out[key] = { n: j.n, k: j.k, p: j.k / j.n, dev: 0, devLead: 0, whole: 0, lead: 0, led: 0, reps: 0 });
      o.dev += j.dev; o.devLead += j.devLead; o.whole += j.whole; o.lead += j.lead; o.led += j.led; o.reps++;
    }
    const rows = Object.values(out).map(o => ({ n: o.n, k: o.k, p: +o.p.toFixed(4), acc: +(1 - o.dev / o.reps / (Math.PI / 2)).toFixed(3), accLead: +(1 - o.devLead / o.reps / (Math.PI / 2)).toFixed(3), whole: +(o.whole / o.reps).toFixed(3), lead: +(o.lead / o.reps).toFixed(3), led: +(o.led / o.reps).toFixed(3), reps: o.reps }));
    rows.sort((a, b) => a.n - b.n || a.k - b.k);
    console.error(`seconds ${(Date.now() - t0) / 1000}`);
    console.log(JSON.stringify({ q, steps, dt: +(process.env.DT || 0.1), rows }));
  });
}
