// Proof check, run with: node bells/prove.js
// Rings every plain course and every extent used on the page and checks that no row repeats.
require('./methods.js');
const EXTENTS = { 'Plain Bob Doubles': '...-...-...-', 'Grandsire Doubles': '.-.-.s.-.-.s',
  'Plain Bob Minor': '....-....s....-.-..s'.repeat(3) };
for (const m of Bells.METHODS) {
  const r = Bells.ring(m);
  console.log(`${m.name}: lead ${r.leadLength}, plain course ${r.rows.length - 1}, lead head ${r.rows[r.leadLength].join('')}, ${Bells.truth(r.rows).true ? 'true' : 'FALSE'}`);
}
for (const [name, calling] of Object.entries(EXTENTS)) {
  const m = Bells.METHODS.find(x => x.name === name), r = Bells.ring(m, calling), t = Bells.truth(r.rows);
  console.log(`${name} extent: ${r.rows.length - 1} rows, ends ${r.rows.at(-1).join('')}, ${t.true ? 'true, ' + t.distinct + ' distinct' : 'FALSE'}`);
}
