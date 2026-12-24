// Makes levels.js: node gen.js > levels.js
// Each level is the first seed that gives a table with exactly one answer and the wanted number of bells.
const T = require('./table.js');
const plan = [
  ['Two guests', { n: 3, k: [4, 5], hues: 0, bells: [1, 1] }, 3],
  ['One silence', { n: 4, k: [6, 7], hues: 0, bells: [2, 2] }, 5],
  ['Two silences', { n: 4, k: [7, 8], hues: 0, bells: [3, 3] }, 8],
  ['Hugh sits down', { n: 4, k: [7, 8], hues: 4, bells: [2, 2] }, 2],
  ['Long pause', { n: 5, k: [9, 10], hues: 0, bells: [5, 5] }, 4],
  ['Three at the table', { n: 4, k: [9, 10], hues: 4, bells: [4, 4] }, 6],
  ['The tea goes cold', { n: 5, k: [12, 13], hues: 5, bells: [6, 6] }, 7],
  ['You looked away', { n: 4, k: [8, 9], hues: 4, bells: [3, 3], missed: true }, 1],
  ['Someone coughed', { n: 5, k: [11, 12], hues: 5, bells: [4, 5], missed: true }, 2],
  ['Nine bells', { n: 5, k: [12, 13], hues: 5, bells: [9, 9] }, 9],
  ['The sugar bowl', { n: 5, k: [13, 14], hues: 5, bells: [5, 6], missed: true }, 3],
  ['The long evening', { n: 6, k: [15, 17], hues: 6, bells: [7, 9], missed: true }, 4],
];
const out = plan.map(([name, want, seed]) => {
  const p = T.generate(seed, want), f = T.fits(p.t, p.heard);
  if (f.length !== 1 || f[0] !== p.coin) throw new Error(name);
  console.error(name, p.t.cups.length + ' cups', JSON.stringify(p.heard), 'after ' + p.tries + ' tables');
  return { name, n: p.t.n, guests: p.t.guests, cups: p.t.cups.map(c => '' + c.r + c.c + c.h).join(' '), coin: p.coin, heard: p.heard };
});
console.log('// Made by gen.js. cups: row, column, hue. heard: who had a hand up at each bell (1 Rowan, 2 Colette, 4 Hugh), null = missed.');
console.log('var LEVELS = [\n' + out.map(l => '  ' + JSON.stringify(l)).join(',\n') + '\n];\nif (typeof module !== "undefined") module.exports = LEVELS;');
