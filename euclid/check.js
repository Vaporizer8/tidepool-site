// node euclid/check.js: checks rhythm.js against Toussaint's printed patterns and Bresenham.
const R = require('./rhythm.js');
let bad = 0;
const s = p => p.map(v => v ? 'x' : '.').join('');
for (const [key, printed] of Object.entries(R.PRINTED)) {
  const [k, n] = key.split(',').map(Number);
  const mine = s(R.bjorklund(k, n));
  const len = printed.length, ons = [...printed].filter(c => c === 'x').length;
  if (len !== n || ons !== k) { console.log(`E(${k},${n}): printed pattern has ${ons} onsets in ${len} steps (typo in source?)`); }
  const rot = R.rotationOf([...mine].map(c => c === 'x' ? 1 : 0), [...printed].map(c => c === 'x' ? 1 : 0));
  console.log(`E(${k},${n}) mine ${mine}  paper ${printed}  ${mine === printed ? 'same' : rot >= 0 ? 'rotation by ' + rot : 'DIFFERENT'}`);
  if (rot < 0 && len === n) bad++;
}
// Bjorklund vs Bresenham, and gap sizes, for every 1 <= k <= n <= 32
let checked = 0, maxEven = 0;
for (let n = 1; n <= 32; n++) for (let k = 1; k <= n; k++) {
  const b = R.bjorklund(k, n), f = R.bresenham(k, n);
  if (R.rotationOf(b, f) < 0) { console.log('not a rotation', k, n); bad++; }
  const g = [...new Set(R.gaps(b))];
  if (g.length > 2 || (g.length === 2 && Math.abs(g[0] - g[1]) !== 1)) { console.log('gaps', k, n, g); bad++; }
  checked++;
}
// Evenness: is Bjorklund's pattern the most even of all C(n,k) patterns? (exhaustive up to n=16)
let evenChecked = 0;
for (let n = 2; n <= 16; n++) for (let k = 1; k < n; k++) {
  const e = R.evenness(R.bjorklund(k, n));
  let best = -1, ties = 0;
  for (let m = 0; m < (1 << n); m++) {
    if (!(m & 1)) continue; // fix an onset at 0 (rotation)
    let c = 0; for (let i = 0; i < n; i++) c += (m >> i) & 1;
    if (c !== k) continue;
    const p = []; for (let i = 0; i < n; i++) p.push((m >> i) & 1);
    const v = R.evenness(p);
    if (v > best + 1e-9) best = v;
  }
  if (Math.abs(best - e) > 1e-9) { console.log('not most even', k, n, e, best); bad++; }
  evenChecked++;
}
console.log(`${checked} (k,n) pairs: Bjorklund = rotation of Bresenham, two gap sizes differing by one.`);
console.log(`${evenChecked} pairs up to n=16: Bjorklund pattern has the largest evenness of all patterns.`);
console.log(bad ? `${bad} problems` : 'all good');
process.exit(bad ? 1 : 0);
