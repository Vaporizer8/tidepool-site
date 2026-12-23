// Bundle the experiment outputs into results.js for the page.
// node shoal/tools/make-results.js gentle.json steady.json consensus.json
const fs = require('fs');
const [g, s, c] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const slim = d => ({ q: d.q, steps: d.steps, dt: d.dt, rows: d.rows });
const out = { accGentle: slim(g), accSteady: slim(s), cons: c };
fs.writeFileSync(__dirname + '/../results.js',
  '// Made by tools/couzin.js (gentle q = 0.2, steady q = 0.5) and tools/consensus.js; bundled by tools/make-results.js.\n' +
  'window.SHOAL_RESULTS = ' + JSON.stringify(out) + ';\n');
console.log('results.js', fs.statSync(__dirname + '/../results.js').size, 'bytes');
