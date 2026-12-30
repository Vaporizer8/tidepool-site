// node orrima/check.js: a day of every station. Every word is in the word list, every programme fills its slot,
// everything makes a sound, the moon is right, and a picture survives being sent as noise.
const O = require('./country.js'), W = require('./words.js'), S = require('./speech.js'), A = require('./stations.js'), F = require('./fax.js'); S.setDictionary(require('./english.js'));
let bad = 0, n = 0, lines = 0; const fail = m => { bad++; console.log('  problem: ' + m); }, kinds = {};
const day = +process.argv[2] || O.local(Date.now()).day, shows = new Map();
for (const st of A.STATIONS) for (let ms = O.utcOf(day, 1); ms < O.utcOf(day + 1, 0);) {
  const p = A.programme(st.id, ms); n++; if (ms < p.t0 || ms >= p.t1) fail(`${st.id}: wrong programme at ${new Date(ms).toISOString()}`); let end = 0; for (const x of p.parts) end = Math.max(end, x.t + x.dur); if (p.parts.length && end < p.len * .85) fail(`${st.id} ${p.en}: silent after ${end.toFixed(0)} of ${p.len} s`);
  for (const c of p.caps) { lines++; for (const w of (c.or || '').split(/[^A-Za-z]+/)) if (w && !W.look(w)) fail(`unknown word ${w}`); if (/undefined|NaN/.test(`${c.or}${c.en}`.replace(/undefined$/, '').replace(/^undefined/, ''))) fail(`${c.or} / ${c.en}`); }
  if (!shows.has(st.id + p.en)) shows.set(st.id + p.en, p); ms = p.t1 + 1; }
for (const [k, p] of shows) p.parts.slice(0, 24).forEach(x => { const b = A.sound(x); let e = 0, m = 0; for (const v of b) { e += v * v; m = Math.max(m, Math.abs(v)); } if (!(e > 0) || m > 1.6) fail(`${k} ${x.kind}: peak ${m}`); });
const full = O.sky(Date.UTC(2026, 11, 24, 1, 28)).elong; if (Math.abs(full - 180) > 1) fail('full moon at ' + full);
{ const ms = O.utcOf(day, 43200), s = F.seaChart(ms), d = new F.Decoder(16000), r = O.rng('static'); let e = 0, c = 0; for (let t = 0; t < 60; t += 5) { const b = F.sound(s, t, 5); for (let i = 0; i < b.length; i++) b[i] += (r() - .5) * .2; d.feed(b, (g, i) => { const u = i / 16000 - d.delay - F.HEAD; if (u < 0) return; const l = Math.floor(u / F.LINE), x = Math.floor((u / F.LINE - l) * F.W); if (l >= F.H) return; e += (g > 128) !== (s.d[l * F.W + x] > 128); c++; }); } if (e / c > .03) fail('picture: ' + (e / c)); console.log(`picture through static: ${(100 - 100 * e / c).toFixed(1)}% of the spots right`); }
console.log(`${n} programmes, ${lines} lines, ${bad} problems`); process.exit(bad ? 1 : 0);
