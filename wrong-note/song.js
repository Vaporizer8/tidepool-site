// A bird's song as data, how alike two songs are, and what they sound like. Runs in the browser and in Node.
// song = [note], note = {c: 8 pitches 0..1 (two octaves, 1500 to 6000 Hz), d: seconds, g: silence before it, n: times repeated, b: roughness 0..1}
(() => {
const S = globalThis.Song = {}, P = 8;
S.P = P; S.MAXLEN = 3; S.MAXNOTES = 10;
S.hz = p => 1500 * 2 ** (2 * p);
S.pitch = f => Math.log2(f / 1500) / 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
S.clamp = clamp;
S.rng = seed => { let a = 2166136261; for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
S.copy = s => s.map(n => ({c: n.c.slice(), d: n.d, g: n.g, n: n.n, b: n.b}));
const GAPIN = .03; // silence between repeats of one note
S.noteLen = n => n.n * n.d + (n.n - 1) * GAPIN;
S.length = s => s.reduce((t, n, i) => t + (i ? n.g : 0) + S.noteLen(n), 0);
S.mean = n => n.c.reduce((a, b) => a + b) / P;
// every single stroke of the song with its time, for drawing and for sound
S.strokes = s => { const out = []; let t = 0; s.forEach((n, i) => { if (i) t += n.g; for (let k = 0; k < n.n; k++) { out.push({t, d: n.d, c: n.c, b: n.b, i}); t += n.d + (k < n.n - 1 ? GAPIN : 0); } }); return out; };

// ---- likeness: line the notes of two songs up as well as possible, 0 = the same song, 1 = nothing in common
const noteDiff = (a, b) => { let s = 0; for (let i = 0; i < P; i++) s += (a.c[i] - b.c[i]) ** 2;
  return Math.min(1, 2.6 * Math.sqrt(s / P) + .22 * Math.abs(Math.log2(a.d / b.d)) + .16 * Math.abs(Math.log2(a.n / b.n)) + .35 * Math.abs(a.b - b.b)); };
S.noteDiff = noteDiff;
const memo = new WeakMap();
S.diff = (a, b) => { if (a === b) return 0; let m = memo.get(a); if (m && m.has(b)) return m.get(b);
  const n = a.length, k = b.length; let prev = Array.from({length: k + 1}, (_, j) => j * .8);
  for (let i = 1; i <= n; i++) { const cur = [i * .8]; for (let j = 1; j <= k; j++) cur[j] = Math.min(prev[j - 1] + noteDiff(a[i - 1], b[j - 1]), prev[j] + .8, cur[j - 1] + .8); prev = cur; }
  const v = Math.min(1, prev[k] / Math.max(n, k)); if (!m) memo.set(a, m = new WeakMap()); m.set(b, v); return v; };
S.SAME = .2; // closer than this and we call it the same song

// ---- songs to start from
const flat = (semi, d, g, n = 1) => ({c: Array(P).fill(semi / 24), d, g, n, b: 0});
const bend = (from, to, d, g, n = 1, curve = 0) => ({c: Array.from({length: P}, (_, i) => { const x = i / (P - 1); return clamp((from + (to - from) * x + curve * Math.sin(Math.PI * x)) / 24, 0, 1); }), d, g, n, b: 0});
S.START = {
  wood: {name: 'A woodland song', song: [flat(13, .34, 0), flat(8, .3, .07), bend(17, 11, .075, .07, 5), bend(6, 12, .1, .05, 3), bend(10, 19, .26, .06, 1, 3)]},
  five: {name: 'Beethoven’s Fifth', song: [flat(12, .15, 0), flat(12, .15, .06), flat(12, .15, .06), bend(8, 7.8, .8, .06)]},
  star: {name: 'Twinkle, twinkle', song: [flat(5, .22, 0), flat(5, .22, .05), flat(12, .22, .05), flat(12, .22, .05), flat(14, .22, .05), flat(14, .22, .05), flat(12, .5, .05)]},
};
// a bird that never heard a song: long, rough, uneven notes (made up, after the descriptions of isolates)
S.isolate = R => Array.from({length: 3}, (_, k) => { let p = .15 + .5 * R(); return {c: Array.from({length: P}, () => p = clamp(p + (R() - .5) * .22, .05, .85)), d: .42 + .4 * R(), g: k ? .12 + .22 * R() : 0, n: 1, b: .7 + .3 * R()}; });

// ---- a song in a link: letters only
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
S.encode = s => s.map(n => n.c.map(p => A[Math.round(clamp(p, 0, 1) * 63)]).join('') + A[clamp(Math.round(n.d / .025), 1, 63)] + A[clamp(Math.round(n.g / .015), 0, 63)] + A[n.n] + A[Math.round(n.b * 63)]).join('');
S.decode = t => { const L = P + 4; if (!t || t.length % L || t.length > L * S.MAXNOTES || /[^\w-]/.test(t)) return null; const v = i => A.indexOf(t[i]), out = [];
  for (let o = 0; o < t.length; o += L) out.push({c: Array.from({length: P}, (_, i) => v(o + i) / 63), d: Math.max(1, v(o + P)) * .025, g: o ? v(o + P + 1) * .015 : 0, n: clamp(v(o + P + 2), 1, 12), b: v(o + P + 3) / 63});
  return S.length(out) <= 4 ? out : null; };

// ---- sound: a whistle that follows the line. Roughness is a fast wobble in pitch plus breath.
S.render = (s, rate = 44100, tune = 0) => {
  const all = S.strokes(s), out = new Float32Array(Math.ceil((S.length(s) + .08) * rate)); let ph = 0, seed = 1;
  for (const k of all) { const a = Math.floor(k.t * rate), n = Math.floor(k.d * rate), att = Math.min(.018, k.d * .3) * rate, rel = Math.min(.04, k.d * .4) * rate;
    for (let i = 0; i < n && a + i < out.length; i++) { const x = i / n * (P - 1), j = Math.min(P - 2, x | 0), u = x - j;
      const c0 = k.c[Math.max(0, j - 1)], c1 = k.c[j], c2 = k.c[j + 1], c3 = k.c[Math.min(P - 1, j + 2)];
      let p = c1 + .5 * u * (c2 - c0 + u * (2 * c0 - 5 * c1 + 4 * c2 - c3 + u * (3 * (c1 - c2) + c3 - c0))); // smooth curve through the points
      const t = i / rate; p = clamp(p, -.05, 1.05) + tune + k.b * .055 * Math.sin(2 * Math.PI * 115 * t + 2 * Math.sin(2 * Math.PI * 31 * t));
      const f = S.hz(p); ph += 2 * Math.PI * f / rate; if (ph > 6.283185307) ph -= 6.283185307;
      const e = Math.min(1, i / att, (n - i) / rel), env = Math.sin(e * Math.PI / 2) ** 2 * (.86 + .14 * Math.sin(Math.PI * i / n));
      seed = Math.imul(seed, 1664525) + 1013904223 | 0; const air = seed / 2147483648;
      out[a + i] += env * (.55 * Math.sin(ph) + .05 * Math.sin(2 * ph) + (.012 + .09 * k.b) * air) * (.75 + .25 * Math.min(1, 3000 / f)); } }
  return out; };

// ---- from a hand-drawn or whistled line to notes. strokes = [[{t, p}, ...]] with t in seconds
S.fromLines = lines => {
  const N = lines.map(l => { const q = l.slice().sort((a, b) => a.t - b.t); const t0 = q[0].t, t1 = q[q.length - 1].t, d = clamp(t1 - t0, .06, 1.5);
    const at = t => { let i = 1; while (i < q.length - 1 && q[i].t < t) i++; const a = q[i - 1] || q[0], b = q[i] || a; return b.t > a.t ? a.p + (b.p - a.p) * clamp((t - a.t) / (b.t - a.t), 0, 1) : (a.p + b.p) / 2; };
    return {t: t0, d, c: Array.from({length: P}, (_, i) => clamp(at(t0 + (t1 - t0) * i / (P - 1)), 0, 1))}; }).sort((a, b) => a.t - b.t).slice(0, S.MAXNOTES);
  const out = []; let end = 0; N.forEach((n, i) => { out.push({c: n.c, d: n.d, g: i ? clamp(n.t - end, .03, .6) : 0, n: 1, b: 0}); end = Math.max(end, n.t + n.d); });
  while (S.length(out) > S.MAXLEN + .3 && out.length > 1) out.pop();
  return out; };
})();
