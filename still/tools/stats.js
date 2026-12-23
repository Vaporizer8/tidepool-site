// node tools/stats.js : how often is a random balanced mobile's answer unique?
// For each size, make random balanced mobiles (distinct stones 1-12, no givens)
// and count every way the same stones balance it.
const M = require('../mobile.js');
const rows = [];
for (const n of [3, 4, 5, 6, 7, 8]) {
  for (const spare of [0, 1]) {
    let made = 0, unique = 0, total = 0, most = 0;
    for (let s = 1; made < 150 && s < 4000; s++) {
      const p = M.generate(s * 7919 + n * 31 + spare, { slots: n, maxDepth: n < 4 ? 0 : 3, maxHooks: 4, maxGivens: 0, spare, keepAmbiguous: true });
      if (!p) continue;
      made++;
      const res = M.solve(M.index(p.tree), p.tray, 100000, 5e7);
      const c = res.solutions.length; total += c; most = Math.max(most, c); if (c === 1) unique++;
    }
    rows.push([n, spare, made, unique / made, total / made, most]);
    console.error(rows[rows.length - 1].join('\t'));
  }
}
console.log(JSON.stringify(rows));
