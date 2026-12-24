// node test.js: checks the engine against the definition of knowing, the levels, and the longest silences.
const T = require('./table.js'), L = require('./levels.js'), assert = require('assert');
const R = T.rng(99); let tables = 0, bells = 0;
// By definition: at bell b a guest knows the cup if no other cup has the same clue AND would have
// given the same evening so far. Work that out for every cup at once, without any "still possible" set.
for (let i = 0; i < 4000; i++) {
  const n = 3 + (R() * 4 | 0), hues = R() < .3 ? 0 : n, t = T.randomTable(R, n, 3 + (R() * (n * n - 3) | 0), hues);
  const hist = t.cups.map(() => []); tables++;
  for (let b = 0; b < 3 * n; b++) {
    const now = t.cups.map((c, x) => [...t.guests].reduce((a, g, j) =>
      a | (t.cups.some((d, y) => y !== x && d[T.KEY[g]] === c[T.KEY[g]] && hist[y].join() === hist[x].join()) ? 0 : 1 << j), 0));
    now.forEach((a, x) => {
      assert.strictEqual(T.at(T.evening(t, x), b), a);
      if (b) assert.strictEqual(a & hist[x][b - 1], hist[x][b - 1]); // hands never go down
      hist[x].push(a); bells++;
    });
  }
  // nobody can be silent past the proved limit
  t.cups.forEach((_, x) => { const s = T.silence(t, x); if (s < Infinity) assert(s + 1 <= (hues ? 3 * n - 3 : Math.max(n, 2 * n - 4))); });
}
console.log(`${tables} random tables, ${bells} answers agree with the definition`);
for (const l of L) {
  const t = T.unpack(l); assert.deepStrictEqual(T.fits(t, l.heard), [l.coin]);
  assert(T.fits(t, l.heard.slice(0, -1)).length > 1, l.name + ' could stop a bell earlier');
}
console.log(`${L.length} levels: exactly one cup fits each`);
for (const [k, want] of Object.entries(T.RECORDS)) {
  const t = T.record(k), best = Math.max(...t.cups.map((_, x) => T.silence(t, x)).filter(isFinite)) + 1;
  assert.strictEqual(best, k.startsWith('RCH') ? 3 * t.n - 3 : Math.max(t.n, 2 * t.n - 4));
}
console.log('record tables reach the limit');
