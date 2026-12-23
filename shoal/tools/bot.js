// Runs the test player (Shoal.Bot in sim.js) on every level for several seeds, to set each
// level's stars and check that it can be won. node shoal/tools/bot.js [level|all] [seeds] [q]
const S = require('../sim.js'), { LEVELS } = require('../levels.js');
const which = process.argv[2] || 'all', seeds = +(process.argv[3] || 8), q = +(process.argv[4] || 0.5);
function play(L, seed) {
  const w = new S.World(L, seed); w.qMe = q;
  const bot = new S.Bot(w, process.env.NAIVE ? [L.home.slice(0, 2)] : L.route);
  const maxSteps = Math.round((process.env.TIDE ? +process.env.TIDE : L.tide) / w.P.dt);
  let allHome = 0, atTide = null;
  const tideStep = Math.round(L.tide / w.P.dt);
  for (let s = 0; s < maxSteps; s++) {
    if (s === tideStep) atTide = w.count().home;
    if (s % 10 === 0) bot.tick();
    w.step();
    const c = w.count();
    allHome = c.home === c.alive && c.alive > 0 ? allHome + 1 : 0;
    if (allHome >= 15) break;
  }
  const c = w.count();
  if (atTide == null) atTide = c.home;
  return { atTide, home: c.home, alive: c.alive, caught: c.caught, born: c.born, t: Math.round(w.t) };
}
module.exports = { play };
if (require.main === module) {
  const list = which === 'all' ? LEVELS.map((L, i) => i) : [+which];
  for (const i of list) {
    const L = LEVELS[i], res = [];
    for (let s = 1; s <= seeds; s++) res.push(play(L, s * 101));
    const homes = res.map(r => r.home).sort((a, b) => a - b), tides = res.map(r => r.atTide).sort((a, b) => a - b);
    const ts = res.map(r => r.t).sort((a, b) => a - b);
    console.log(`${i + 1} ${L.name.padEnd(16)} n=${L.n} at tide ${tides.join(' ')} | eventually ${homes.join(' ')} | t median ${ts[ts.length >> 1]} | caught ${res.map(r => r.caught).join(' ')} | born ${res.map(r => r.born).join(' ')} | t ${res.map(r => r.t).join(' ')} /${L.tide} | stars ${L.stars}`);
  }
}
