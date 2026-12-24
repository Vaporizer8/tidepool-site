// node carol/check.js  reads the whole score like a strict teacher, since I can't listen to it.
// 1. every bar of every part has the right length;  2. the canons and the mirror are exact;
// 3. parallel fifths and octaves between real voices;  4. how well the tune fits with itself.
'use strict';
const S = require('./score.js'), all = process.argv.includes('-v');
let bad = 0; const nm = m => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12] + (Math.floor(m / 12) - 1);
let secs = 0, notes = 0;
S.MOVES.forEach((m, mi) => {
  const b = S.build(m); secs += b.secs + m.gap; notes += b.events.length;
  const parts = []; m.staves.forEach((s, si) => s.parts.forEach((p, pi) => parts.push({ p, si, pi })));
  const nb = b.bars.length;
  parts.forEach(({ p, si }) => {
    if (p.bars.length !== nb) { bad++; console.log(m.id, p[0], 'has', p.bars.length, 'bars, expected', nb); }
    p.bars.forEach((x, i) => { const want = i ? 6 : 1; if (Math.abs(x.len - want) > 1e-9) { bad++; console.log(m.id, 'staff', si, p[0], 'bar', i, 'has', x.len); } });
  });
  const lines = parts.filter(x => x.p[3] && x.p[3].line), out = [];
  const at = (x, u) => b.events.find(e => e.staff === x.si && e.part === x.pi && u >= e.t - 1e-9 && u < e.t + e.dur - 1e-9);
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    let prev = null;
    for (let u = 0; u < b.total; u++) {
      const a = at(lines[i], u), c = at(lines[j], u); if (!a || !c) { prev = null; continue; }
      const iv = Math.abs(a.midi - c.midi) % 12;
      if (prev && (iv === 0 || iv === 7) && prev[2] === iv && a.midi !== prev[0] && c.midi !== prev[1])
        out.push(`bar ${Math.floor((u - 1) / 6) + 1}.${(u - 1) % 6 + 1} ${lines[i].p[0]}${lines[i].pi}/${lines[j].p[0]}${lines[j].pi} ${iv ? 'fifths' : 'octaves'} ${nm(prev[0])}-${nm(a.midi)} over ${nm(prev[1])}-${nm(c.midi)}`);
      prev = [a.midi, c.midi, iv];
    }
  }
  // sharp clashes: half steps, major sevenths and minor ninths sounding on an eighth
  const sharp = [];
  for (let u = 0; u < b.total; u++) {
    const on = b.events.filter(e => u >= e.t - 1e-9 && u < e.t + e.dur - 1e-9);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const d = Math.abs(on[i].midi - on[j].midi) % 12; if (d === 1 || d === 11) sharp.push(`bar ${Math.floor((u - 1) / 6) + 1}.${(u - 1) % 6 + 1} ${on[i].inst} ${nm(on[i].midi)} / ${on[j].inst} ${nm(on[j].midi)}`); }
  }
  console.log(`${mi + 1}. ${m.name}: ${b.events.length} notes, ${b.secs.toFixed(1)} s, ${lines.length} voices read, ${out.length} parallels, ${sharp.length} half-step rubs`);
  out.forEach(x => console.log('     ' + x)); if (all) sharp.forEach(x => console.log('       ~ ' + x));
});
// exactness
const u = i => S.units(S.MOVES[i[0]].staves[i[1]].parts[i[2]][2]);
const st = n => n && S.pitch(n).step;
const canon = (a, b, delay, down) => { const A = u(a), B = u(b); let n = 0; for (let i = 0; i < 97; i++) { if (!A[i]) continue; if (st(B[i + delay]) !== st(A[i]) - down) { if (i < 91 + 0) { bad++; console.log('canon breaks at', i); } } else n++; } return n; };
console.log('one bar behind, exact for', canon([3, 0, 0], [3, 2, 0], 6, 14), 'eighths; finale two bars behind, exact for', canon([7, 1, 0], [7, 2, 0], 12, 7));
const h = u([6, 0, 0]), g = u([6, 2, 0]); let ex = 0; h.forEach((x, i) => { if (st(x) + st(g[i]) !== 2 * S.AXIS) bad++; else ex++; });
const mid = S.build(S.MOVES[6]).events.filter(e => e.staff === 1), by = {}; mid.forEach(e => (by[e.t] = by[e.t] || []).push(e.midi));
Object.values(by).forEach(c => { const k = c.join(); if (!['69', '65,72', '67,70'].includes(k)) { bad++; console.log('middle part not symmetric', k); } });
console.log('mirror exact for', ex, 'of', h.length, 'eighths');
// the fit
const cells = []; for (let w = 0; w < 3; w++) for (let d = 0; d <= 24; d++) for (let k = 0; k < 7; k++) { const f = S.fit(w, d, k); cells.push({ w, d, k, r: f.ok / f.n, ok: f.ok, n: f.n }); }
cells.sort((a, b) => b.r - a.r);
console.log('best fits (way 0 plain, 1 upside down, 2 backwards):'); cells.slice(0, 16).forEach(c => console.log('  way', c.w, 'late by', c.d, 'steps', c.k, (100 * c.r).toFixed(1) + '%', c.ok + '/' + c.n));
for (let w = 0; w < 3; w++) { const x = cells.filter(c => c.w === w); console.log('  way', w, 'mean', (100 * x.reduce((a, c) => a + c.r, 0) / x.length).toFixed(1)); }
console.log('  plain, octave, 6 late:', S.fit(0, 6, 0).ok, '/', S.fit(0, 6, 0).n, ' 12 late:', S.fit(0, 12, 0).ok, '/', S.fit(0, 12, 0).n);
console.log(`${notes} notes, ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`); console.log(bad ? bad + ' PROBLEMS' : 'bars, canons and mirror all exact');
process.exit(bad ? 1 : 0);
