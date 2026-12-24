// node any-word/check.js: is the promise kept, and does the arithmetic on the page hold?
const {run} = require('./lang.js');
const gcd = (a, b) => b ? gcd(b, a % b) : a;
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
let bad = 0, kinds = {}, closed = 0;
// 1. Any text at all runs, and gives only finite numbers. Half letters, half anything in Unicode.
for (let t = 0; t < 6000; t++) {
  let s = '';
  for (let i = rnd(14); i >= 0; i--) s += t % 2 ? String.fromCharCode(97 + rnd(26)) : String.fromCodePoint([32 + rnd(95), 32 + rnd(95), 160 + rnd(12000), 0x1F300 + rnd(700)][rnd(4)]);
  const r = run(s, {nest: 100, cap: 8000});
  for (const l of r.layers) kinds[l.kind] = (kinds[l.kind] || 0) + 1;
  if (r.bounds && !r.bounds.every(Number.isFinite)) { bad++; console.log('not finite:', JSON.stringify(s)); }
}
// 2. A word that turns by D per reading closes after 360 / gcd(360, D) readings, however long it is.
for (let t = 0; t < 20000; t++) {
  let s = ''; for (let i = rnd(9); i >= 0; i--) s += 'abcdehijklmnopqrstuvyz'[rnd(22)];
  const l = run(s).layers[0];
  if (l.kind === 'still' || l.kind === 'walks') continue;
  const want = 720 / gcd(720, Math.abs(Math.round(l.net * 2)));
  closed++;
  if (l.kind !== 'closes' || (l.net ? l.reads !== want : l.reads !== 1)) { bad++; console.log('closing:', s, l.kind, l.reads, want); }
}
console.log(kinds, closed + ' closing words checked', bad ? bad + ' BAD' : 'all good');
process.exit(bad ? 1 : 0);
