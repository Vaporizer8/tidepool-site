// node tools/stats.js : how hard are random cairns? 100 puzzles per size.
const C = require('../game.js'), W = require('../words.js');
const trie = C.buildTrie(W.CAIRN_ALL.split(' ')), common = W.CAIRN_COMMON.split(' ');
for (const [n, h] of [[3,3],[3,4],[4,4],[4,5],[5,5],[5,6]]) {
  const N = 100, rs = []; let gw = 0, dead = 0, pos = 0, parLess = 0, firstDead = 0, firstAll = 0, ms = 0;
  for (let s = 1; s <= N; s++) {
    const g = C.generate(777000 + s * 13 + n * 100 + h, n, h, common), t0 = Date.now(), a = C.solve(g.cols, trie); ms += Date.now() - t0;
    rs.push(a.rnd[a.start]); gw += C.greedy(g.cols, a).win; dead += a.dead; pos += a.positions; parLess += a.par[a.start] < g.planted.length;
    const e = a.mv.get(a.start); firstAll += e.ms.length; firstDead += e.kids.filter(k => a.par[k] === Infinity).length;
  }
  rs.sort((a, b) => a - b);
  console.log(JSON.stringify({ size: n + 'x' + h, rndMedian: +rs[N / 2].toFixed(3), greedyWins: gw / N, deadShare: +(dead / pos).toFixed(2), firstMoves: +(firstAll / N).toFixed(1), firstDeadShare: +(firstDead / firstAll).toFixed(2), beatPlanted: parLess / N, msPerSolve: Math.round(ms / N) }));
}
