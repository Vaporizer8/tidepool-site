// node check.js : compares the pipes with theory, the vowels with 1952, and the running voice with the drawn curve
const V = require('./voice.js'), S = require('./song.js');
const db = x => 20 * Math.log10(x), full = (p, o) => Object.assign({}, V.REST, p, o);
{ // a straight pipe closed at one end: odd multiples of c / 4L, with the usual 0.85 r end correction for a flanged end
  const A = 3, L = 17.5, r = Math.sqrt(A / Math.PI), got = V.resonances({ area: new Float64Array(V.N).fill(A), length: L, nose: 0 }, 3000, 4), T = [1, 3, 5].map(k => k * V.C / 4 / (L + 0.85 * r));
  console.log('straight pipe', got.map((g, i) => `${g.toFixed(0)} (theory ${T[i].toFixed(0)}, ${((g / T[i] - 1) * 100).toFixed(1)}%)`).join('  '));
}
for (const [k, w, t] of S.VOWELS) { const r = V.resonances(V.shape(full(S.pose(k)))); console.log(w.padEnd(7), t.map((x, i) => `${r[i].toFixed(0)}/${x} ${((r[i] / x - 1) * 100).toFixed(0)}%`).join('  ')); }
for (const n in S.HARM) { const s = V.shape(full(S.hpose(n))), h = k => db(V.response(s, k * S.DRONE)); console.log('harmonic', n, 'above neighbours by', (h(+n) - Math.max(h(n - 1), h(+n + 1))).toFixed(1), 'dB'); }
function run(p, f0, secs, sr) { // hold a pose and record
  sr = sr || 48000; const v = new V.Voice(sr); for (const o of [v.target, v.mid, v.now]) Object.assign(o, p, { amp: 1, f0, vib: 0 }); v.areas.set(V.shape(v.now).area); const o = new Float32Array(sr * secs); v.process(o, 0, o.length); return o;
}
// The buzz is the same whatever the mouth does, so between two mouths the harmonics should differ exactly as their curves do.
const harm = (o, f0, sr) => { const n = sr, a = o.length - n, r = []; for (let k = 1; k * f0 < 4000; k++) { let e = 0; for (let q = -6; q <= 6; q++) { const w = 2 * Math.PI * (k * f0 + q) / sr; let c = 0, s = 0; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); c += h * o[a + i] * Math.cos(w * i); s += h * o[a + i] * Math.sin(w * i); } e += c * c + s * s; } r.push(10 * Math.log10(e)); } return r; };
{ const f0 = 160, sr = 48000, base = harm(run(S.pose('eh'), f0, 2), f0, sr), sb = V.shape(full(S.pose('eh')));
  for (const k of ['ee', 'ah', 'uu', 'er']) { const h = harm(run(S.pose(k), f0, 2), f0, sr), s = V.shape(full(S.pose(k))); const d = h.map((x, i) => x - base[i] - db(V.response(s, (i + 1) * f0) / V.response(sb, (i + 1) * f0))); console.log('running voice against curve,', k, 'typical difference', Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length).toFixed(1), 'dB'); } }
