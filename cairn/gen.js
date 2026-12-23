// node gen.js > levels.js
// Builds the twelve levels: two of each size, getting harder. "Harder" means a player who picks
// uniformly among the legal words clears it less often (computed exactly over every position).
// From level 3 on, the greedy player (always the longest word) must get stuck.
const C = require('./game.js'), W = require('./words.js');
const trie = C.buildTrie(W.CAIRN_ALL.split(' ')), common = W.CAIRN_COMMON.split(' ');
const slots = [[3,3],[3,3],[3,4],[3,4],[4,4],[4,4],[4,5],[4,5],[5,5],[5,5],[5,6],[5,6]];
const out = [];
slots.forEach(([n, h], i) => {
  const target = 0.35 * Math.pow(0.01 / 0.35, i / (slots.length - 1));
  let best = null;
  for (let k = 0; k < (n * h > 20 ? 40 : 200); k++) {
    const seed = 1000 * (i + 1) + k, g = C.generate(seed, n, h, common), a = C.solve(g.cols, trie);
    const r = a.rnd[a.start], gr = C.greedy(g.cols, a);
    if (i >= 2 && gr.win) continue;
    const d = Math.abs(Math.log(r / target));
    if (!best || d < best.d) best = { d, cols: g.cols, planted: g.planted, par: a.par[a.start], rnd: r, greedy: gr.line, positions: a.positions, dead: a.dead };
  }
  out.push(best);
  console.error(i + 1, n + 'x' + h, best.cols.join('/'), 'par', best.par, 'rnd', best.rnd.toFixed(4), 'greedy', best.greedy.join(' '), 'dead', best.dead + '/' + best.positions);
});
console.log('// Made by gen.js. cols: each cairn bottom-up. planted: the words it was built from.\n' +
  '// par: fewest words that clear it. rnd: chance a random player clears it. greedy: the longest-word player\'s words.\nvar CAIRN_LEVELS=' +
  JSON.stringify(out.map(o => ({ cols: o.cols, planted: o.planted, par: o.par, rnd: +o.rnd.toFixed(4), greedy: o.greedy, positions: o.positions, dead: o.dead }))).replace(/\},\{/g, '},\n{') +
  ';\nif(typeof module!==\'undefined\')module.exports=CAIRN_LEVELS;');
