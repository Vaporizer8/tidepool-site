// Rerun the "two minds" experiment of Couzin et al. 2005 (their Fig. 3) with the game's fish:
// a school of N with two informed groups, n1 preferring east (0°) and n2 preferring Δ.
// For each Δ, record which way the biggest piece of the school ends up travelling.
// node shoal/tools/consensus.js [reps] [steps] > out.json   (worker threads)
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const S = require('../sim.js');
const FAR = 1e9, Q = +(process.env.Q || 0.3);
function run(N, n1, n2, delta, seed, steps) {
  const d = delta * Math.PI / 180;
  const h0 = S.rng(seed + 3)() * 2 * Math.PI;
  const w = new S.World({ n: N, k: n1, start: [0, 0, h0], lure: [FAR, 0], rival: { n: n2, goal: [FAR * Math.cos(d), FAR * Math.sin(d)], q: Q }, params: { q: Q } }, seed);
  let x0 = null;
  for (let s = 0; s < steps; s++) { if (s === steps - 50) x0 = w.fish.map(f => [f.x, f.y]); w.step(); }
  const g = w.groups()[0];
  let dx = 0, dy = 0;
  for (const f of g.fish) { dx += f.x - x0[f.id][0]; dy += f.y - x0[f.id][1]; }
  return { dir: +(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1), big: +(g.fish.length / N).toFixed(3) };
}
if (!isMainThread) {
  parentPort.postMessage(workerData.jobs.map(j => Object.assign(j, run(j.N, j.n1, j.n2, j.delta, j.seed, j.steps))));
} else {
  const reps = +(process.argv[2] || 40), steps = +(process.argv[3] || 3000);
  const N = +(process.env.N || 50), cfgs = [[N, 5, 5], [N, 6, 4]], jobs = [];
  for (const [N, n1, n2] of cfgs) for (let delta = 0; delta <= 180; delta += +(process.env.STEP || 10))
    for (let r = 0; r < reps; r++) jobs.push({ N, n1, n2, delta, seed: 500 + r * 17 + delta * 101 + n1 * 7, steps });
  const T = require('os').cpus().length, chunks = Array.from({ length: T }, () => []);
  jobs.forEach((j, i) => chunks[i % T].push(j));
  const t0 = Date.now();
  Promise.all(chunks.map(c => new Promise(res => { const w = new Worker(__filename, { workerData: { jobs: c } }); w.on('message', res); }))).then(parts => {
    const all = parts.flat();
    const out = cfgs.map(([N, n1, n2]) => ({ N, n1, n2, runs: all.filter(j => j.N === N && j.n1 === n1 && j.n2 === n2).map(j => [j.delta, j.dir, j.big]) }));
    console.error(`seconds ${(Date.now() - t0) / 1000}`);
    console.log(JSON.stringify({ steps, dt: S.PARAMS.dt, q: Q, sets: out }));
  });
}
