// For each level: run the test player on many seeds with a long tide, then suggest a tide (a bit
// more than the time most runs need) and star thresholds from how many fish it had home by then.
// node shoal/tools/calibrate.js [seeds]
const S = require('../sim.js'), { LEVELS } = require('../levels.js');
const seeds = +(process.argv[2] || 12), LONG = 400;
const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const only = process.argv[3] != null ? +process.argv[3] : null;
for (let i = 0; i < LEVELS.length; i++) {
  if (only != null && i !== only) continue;
  const L = LEVELS[i], runs = [];
  for (let s = 1; s <= seeds; s++) {
    const w = new S.World(L, 7000 + s * 13); w.qMe = +(process.env.Q || 0.5);
    const bot = new S.Bot(w, L.route);
    const series = []; let allHome = 0, fin = LONG;
    for (let st = 0; st < LONG / w.P.dt; st++) {
      if (st % 10 === 0) { bot.tick(); series.push(w.count().home); }
      w.step();
      const c = w.count();
      allHome = c.home === c.alive && c.alive > 0 ? allHome + 1 : 0;
      if (allHome >= 15) { fin = w.t; break; }
    }
    runs.push({ series, fin, caught: w.caught, final: w.count().home });
  }
  const fins = runs.map(r => r.fin);
  const tide = process.env.USE ? L.tide : Math.max(60, Math.min(300, Math.round(pct(fins, 0.6) * 1.25 / 10) * 10));
  const at = runs.map(r => r.series[Math.min(r.series.length - 1, Math.round(tide))] ?? r.final);
  if (process.env.JSON) { console.log(JSON.stringify({ i, name: L.name, n: L.n, tide: L.tide, stars: L.stars, p25: pct(at, .25), p50: pct(at, .5), p75: pct(at, .75), finish50: pct(fins, .5), caught50: pct(runs.map(r => r.caught), .5), s: [0, 1, 2].map(j => at.filter(a => a >= L.stars[j]).length), seeds })); continue; }
  console.log(`${i + 1} ${L.name.padEnd(15)} finish p25/50/75 ${pct(fins, .25).toFixed(0)}/${pct(fins, .5).toFixed(0)}/${pct(fins, .75).toFixed(0)}  tide→${tide} (now ${L.tide})  home at tide p25/50/75/90 ${pct(at, .25)}/${pct(at, .5)}/${pct(at, .75)}/${pct(at, .9)} stars≥1/2/3: ${[0,1,2].map(j => at.filter(a => a >= L.stars[j]).length).join('/')} of ${seeds}  of ${L.n}  caught med ${pct(runs.map(r => r.caught), .5)} | now stars ${L.stars}`);
}
