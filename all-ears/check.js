// node all-ears/check.js : does the circle do what the page says it does? (about 15 s)
'use strict';
const { Circle, SOUND } = require('./circle.js'), B = require('./parts.js');
const mk = o => new Circle(B.partsFor(o.groove || 'four'), Object.assign({ loud: B.loud, perBeat: o.groove === 'twelve' ? 3 : 4 }, o));
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
let bad = 0; const ok = (name, good, note = '') => { if (!good) bad++; console.log((good ? 'ok   ' : 'FAIL ') + name + (note ? ': ' + note : '')); };
const meanDelay = c => { let s = 0, m = 0; for (let i = 1; i < c.seats; i++) for (let j = i + 1; j < c.seats; j++) { s += c.delay(i, j); m++; } return s / m * 1000; };

// 1. tempo change against the delay between players, beside the line Chafe et al. fitted to clapping pairs
const rows = [];
for (const across of [2, 5, 10, 15, 20, 30, 40, 50]) {
  const s = []; let d;
  for (let seed = 1; seed <= 20; seed++) { const c = mk({ across, seed, bpm: 90 }); d = meanDelay(c); c.run(5); const b = c.bpm(); c.run(15); s.push((c.bpm() - b) / 10); }
  rows.push([across, +d.toFixed(1), +avg(s).toFixed(3), +(0.08776 - 0.008915 * d).toFixed(3)]);
}
console.log('across (m), delay (ms), circle (bpm/s), fitted line (bpm/s)'); console.log(JSON.stringify(rows));
ok('tempo change follows the measured line up to 60 ms', rows.every(r => r[1] > 60 || Math.abs(r[2] - r[3]) < 0.05));

// 2. ears covered: they come apart; uncovered: they find each other
{ const A = [], C = [];
  for (let seed = 1; seed <= 20; seed++) { const c = mk({ seed }); c.run(10); C.push(c.apart()); c.p.forEach(q => { q.deaf = true; }); c.run(20); A.push(c.apart()); c.p.forEach(q => { q.deaf = false; }); c.run(25); C.push(c.apart()); }
  ok('apart when deaf for 10 s, together 5 s after', Math.min(...A) > 70 && Math.max(...C) < 25, avg(A).toFixed(0) + ' ms, then ' + avg(C).toFixed(1) + ' ms'); }

// 3. one drummer who can't hear sets the tempo, if they are loud
for (const [who, push] of [[4, .12], [4, -.12], [0, .12]]) {
  const took = []; let same = 0;
  for (let seed = 1; seed <= 12; seed++) { const c = mk({ seed }); c.run(10); const q = c.p[who]; q.deaf = true; q.push = push; let t = 10, hit = 0; for (; t < 70; t++) { c.run(t + 1); if (c.apart() < 15) { if (++hit > 3) break; } else hit = 0; } took.push(t - 13); if (Math.abs(c.bpm() / (c.speed(q) * 15) - 1) < .01) same++; }
  console.log('     ' + B.PLAYERS[who].name, 'deaf at', push * 100 + '%:', same + ' of 12 circles follow, after', took.join(' '), 's');
  if (who === 4) ok('the big drum drags the circle along', same === 12);
}

// 4. listening only to neighbours: the rhythm can go round the circle for good
{ let stay = 0, gone = 0; const clear = [];
  for (let seed = 1; seed <= 12; seed++) { const c = mk({ seed, hears: 'near' }); c.run(6); c.twist(1); c.run(66); if (c.winding() === 1) stay++; c.hears = 'all'; let t = 66; while (c.apart() > 30 && t < 200) c.run(++t); clear.push(t - 66); if (t < 200) gone++; }
  ok('one turn round the circle lasts', stay === 12); ok('and dissolves once all hear all', gone === 12, clear.join(' ') + ' s'); }
{ const h = {}; for (let seed = 1; seed <= 300; seed++) { const c = mk({ seed, hears: 'near' }); c.scatter(); c.run(40); h[c.winding()] = (h[c.winding()] || 0) + 1; } console.log('     scattered starts, neighbours only, turns round the circle:', h); ok('some scattered starts end up going round', h[1] + h[-1] > 40); }
{ let one = 0; for (let seed = 1; seed <= 60; seed++) { const c = mk({ seed }); c.scatter(); c.run(40); if (c.apart() < 20) one++; } ok('all hearing all always finds one beat', one === 60, one + ' of 60'); }

// 5. a visitor who taps faster is followed
for (const groove of ['four', 'twelve']) { const c = mk({ seed: 2, groove }); c.run(5); let t = 5; for (let i = 0; i < 28; i++) { const gap = 60 / Math.min(130, 100 + i * 2.5); t += gap; c.run(t); c.tap(t, gap, groove === 'four' ? [1, 2, 4, 8] : [1, 3, 6]); } ok('tapping up to 130 takes them along (' + groove + ')', Math.abs(c.bpm() - 130) < 2, c.bpm().toFixed(1) + ' bpm, ' + c.apart().toFixed(1) + ' ms apart'); }
process.exit(bad ? 1 : 0);
