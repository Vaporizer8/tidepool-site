// The wood: territories on three pieces of land, birds that live and die, and youngsters that learn by ear.
// Everything is drawn from one seed, so the same song and the same seed give the same hundred years.
(() => {
const Song = globalThis.Song, W = globalThis.Wood = {}, clamp = Song.clamp;
W.LANDS = [{id: 'west', name: 'the west bank'}, {id: 'island', name: 'the island'}, {id: 'east', name: 'the east bank'}];
W.ASPECT = 1.5; // the wood is 1.5 wide and 1 high
// the river comes in at the top, splits round the island and joins again
W.arms = y => { const mid = .84 + .07 * Math.sin(y * 4.2 + .6), open = Math.max(0, Math.sin((clamp(y, .1, .92) - .1) / .82 * Math.PI)) ** .6 * .15; return [mid - open, mid + open, open]; };
const HALF = .034; W.HALF = HALF;
W.land = (x, y) => { const [l, r, o] = W.arms(y); if (x < l - HALF) return 0; if (x > r + HALF) return 2; return o > .06 && x > l + HALF && x < r - HALF ? 1 : -1; };
W.HEAR = .235; // how far a song carries to a youngster
W.CARE = {careful: .006, ordinary: .03, sloppy: .1}; // chance, per note, of a real mistake
W.STRAY = {none: 0, few: .004, many: .06};       // chance that a youngster crosses the water

W.places = (() => { const R = Song.rng('trees'), pts = []; // evenly scattered, never crowded
  for (let tries = 0; tries < 9000; tries++) { const x = .05 + 1.4 * R(), y = .07 + .87 * R(), l = W.land(x, y); if (l < 0) continue; if (pts.every(p => Math.hypot(p.x - x, p.y - y) > (p.land === l ? .093 : .08))) pts.push({x, y, land: l}); }
  pts.sort((a, b) => a.y - b.y); pts.forEach((p, i) => p.i = i); return pts; })();
const near = W.places.map(p => W.places.filter(q => q !== p && q.land === p.land).map(q => ({i: q.i, d: Math.hypot(p.x - q.x, p.y - q.y)})).sort((a, b) => a.d - b.d));
W.near = near;

const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const which = (i, n) => i === n - 1 && n > 1 ? 'last' : ORD[i];

// ---- learning one song from another. Returns the new song and what went wrong, in words.
W.learn = (model, R, slip, others = []) => {
  let s = Song.copy(model); const slips = [], g = () => R() + R() + R() - 1.5;
  // small wobbles: nobody hits every pitch
  for (const n of s) { const up = g() * .008; n.c = n.c.map(p => p + up + g() * .004); n.d *= 1 + g() * .03; n.g *= 1 + g() * .04; }
  // real mistakes
  for (let i = 0; i < s.length; i++) if (R() < slip) { const n = s[i], w = which(i, s.length), k = R();
    if (k < .15 && (s.length < 5 ? R() < .75 : s.length === 5 && R() < .4)) { const e = Song.copy([n])[0], up = (R() < .5 ? 1 : -1) * (.06 + .1 * R()), end = R() < .5 || i === s.length - 1; e.c = e.c.map(p => p + up); e.g = .06; e.n = Math.min(e.n, 3); slips.push(end ? `sang the ${w} note again at the end, a little ${up > 0 ? 'higher' : 'lower'}` : `sang the ${w} note again, a little ${up > 0 ? 'higher' : 'lower'}`); s.splice(end ? s.length : i + 1, 0, e); if (!end) i++; else break; }
    else if (k < .15 && s.length > 2) { slips.push(`left out the ${w} note`); s.splice(i, 1); i--; }
    else if (k < .30) { const m = n.n > 1 ? (R() < .5 ? n.n - 1 : n.n + 1) : 2 + (R() * 2 | 0); slips.push(n.n > 1 ? `sang the ${w} note ${m === 1 ? 'only once' : m + ' times instead of ' + n.n}` : `sang the ${w} note ${m === 2 ? 'twice' : 'three times'}`); n.n = m; if (n.d > .2 && m > 1) n.d *= .6; }
    else if (k < .43) { slips.push(`turned the ${w} note upside down`); const m = Song.mean(n), lo = Math.min(...n.c), hi = Math.max(...n.c); if (hi - lo < .06) { slips[slips.length - 1] = `let the ${w} note slide ${R() < .5 ? 'down' : 'up'}`; const sg = slips.at(-1).endsWith('up') ? 1 : -1; n.c = n.c.map((p, j) => p + sg * (j / 7 - .5) * .28); } else n.c = n.c.map(p => 2 * m - p); }
    else if (k < .60) { const up = R() < .5; slips.push(`sang the ${w} note too ${up ? 'high' : 'low'}`); const a = (up ? 1 : -1) * (.08 + .12 * R()); n.c = n.c.map(p => p + a); }
    else if (k < .73) { const long = R() < .5; slips.push(long ? `held the ${w} note too long` : `cut the ${w} note short`); n.d *= long ? 1.8 : .55; }
    else if (k < .84 && i < s.length - 1) { slips.push(`swapped the ${w} and ${which(i + 1, s.length)} notes`); [s[i], s[i + 1]] = [s[i + 1], s[i]]; const a = s[i].g; s[i].g = s[i + 1].g; s[i + 1].g = a; i++; }
    else if (k < .89 && s.length > 3 && i < s.length - 1 && n.n === 1 && s[i + 1].n === 1) { const m = s[i + 1]; slips.push(`ran the ${w} and ${which(i + 1, s.length)} notes together`); const at = j => j < 4 ? n.c[Math.round(j * 7 / 3)] : m.c[Math.round((j - 4) * 7 / 3)]; n.c = Array.from({length: 8}, (_, j) => at(j)); n.d = Math.min(.9, n.d + m.d * .8); s.splice(i + 1, 1); }
    else if (others.length) { const o = others[R() * others.length | 0], e = o[Math.min(i, o.length - 1)]; if (Song.noteDiff(e, n) > .15) { slips.push(`took the ${w} note from another neighbour`); s[i] = Song.copy([e])[0]; if (!i) s[i].g = 0; else s[i].g = Math.max(.03, s[i].g); } } }
  // what every hatchling of this kind leans towards: clear, short notes, inside its voice, about two seconds in all
  for (const n of s) { n.b = n.b > .03 ? n.b * .52 : 0; const m = Song.mean(n);
    if (n.b) n.c = n.c.map((p, j) => p + .3 * ((n.c[Math.max(0, j - 1)] + n.c[Math.min(7, j + 1)]) / 2 - p));
    const lim = n.n > 1 ? .2 : .55; if (n.d > lim) n.d += (lim - n.d) * .4; if (n.d < .07) n.d += (.07 - n.d) * .5; if (n.n > 7) n.n--;
    if (n.g > .2) n.g += (.12 - n.g) * .4; const sh = m > .85 ? (.85 - m) * .5 : m < .15 ? (.15 - m) * .5 : 0; n.c = n.c.map(p => clamp(p + sh, 0, 1)); }
  // a rough, long note breaks up into a trill
  for (const n of s) if (n.b > .1 && n.n === 1 && n.d > .3 && R() < .4) { n.n = 3; n.d = .13; slips.push('broke a long rough note into a trill'); }
  if (s[0]) s[0].g = 0; while (s.length > Song.MAXNOTES) s.pop();
  let len = Song.length(s); if (len > 2.7) { const f = Math.max(.85, 2.7 / len); for (const n of s) { n.d *= f; n.g *= f; } }
  return {song: s, slips}; };

// ---- the years
W.create = (song, seed = 'one') => { const w = {year: 0, seed, R: Song.rng(seed), birds: Array(W.places.length).fill(null), next: 1, care: 'ordinary', copy: 'any', stray: 'few', hist: [], notes: [], last: []};
  w.founder = {id: 0, song: Song.copy(song), hue: 0, tutor: null, gen: 0, slips: [], born: 0, you: true};
  const west = W.places.filter(p => p.land === 0).sort((a, b) => Math.hypot(a.x - .42, a.y - .5) - Math.hypot(b.x - .42, b.y - .5));
  for (let k = 0; k < 3; k++) settle(w, west[k].i, w.founder, []);
  record(w); return w; };
const settle = (w, at, tutor, others, how = 'learned') => { const L = W.learn(tutor.song, w.R, tutor.you ? 0 : W.CARE[w.care], others), d = Song.diff(tutor.song, L.song);
  // the colour is inherited too, and moves as far as the song did
  const hue = tutor.hue + (L.slips.length ? (w.R() < .5 ? -1 : 1) * (14 + 190 * Math.min(.3, d)) : (w.R() - .5) * 5);
  const b = {id: w.next++, at, born: w.year, age: 0, song: L.song, slips: L.slips, tutor, gen: tutor.gen + 1, hue, how}; w.birds[at] = b; w.last.push(b); return b; };
W.settle = settle;
const heard = (w, at, pool) => near[at].filter(q => q.d < W.HEAR && w.birds[q.i] && (!pool || pool.has(w.birds[q.i].id))).map(q => ({b: w.birds[q.i], d: q.d}));
W.heard = heard;
const choose = (w, list) => { // nearer singers count for more; "most" adds a pull towards the song sung most around here
  const v = list.map(q => 1 / (.06 + q.d)); if (w.copy === 'most') { const c = list.map(q => list.reduce((s, o, j) => s + (Song.diff(q.b.song, o.b.song) < Song.SAME ? v[j] : 0), 0)); c.forEach((x, i) => v[i] *= x * x); }
  let r = w.R() * v.reduce((a, b) => a + b, 0); for (let i = 0; i < v.length; i++) if ((r -= v[i]) <= 0) return list[i].b; return list.at(-1).b; };
W.step = w => { const R = w.R; w.year++; w.last = []; w.gone = []; const living = w.birds.filter(Boolean), young = w.year <= 3;
  const lands = [0, 1, 2].map(l => W.places.some(p => p.land === l && w.birds[p.i]));
  const parents = []; for (const b of living) if (R() < .93) parents.push(b); // each pair raises about one youngster that lives to look for a place
  for (const b of living) { b.age++; if (!young && R() < .4 && living.length - w.gone.length > 2) { w.birds[b.at] = null; w.gone.push(b); } }
  const old = new Set(w.birds.filter(Boolean).map(b => b.id));
  for (let i = parents.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [parents[i], parents[j]] = [parents[j], parents[i]]; }
  for (const f of parents) { const home = W.places[f.at].land, empty = w.stray !== 'none' && lands.some(x => !x) && w.year > 3; let land = home;
    if (R() < (empty ? .012 : 0) + W.STRAY[w.stray]) { const o = [0, 1, 2].filter(l => l !== home && (!empty || !lands[l])); if (o.length) land = o[R() * o.length | 0]; }
    if (land !== home) { const free = W.places.filter(p => p.land === land && !w.birds[p.i]).sort((a, b) => Math.hypot(a.x - W.places[f.at].x, a.y - W.places[f.at].y) - Math.hypot(b.x - W.places[f.at].x, b.y - W.places[f.at].y)); if (free.length) { settle(w, free[Math.min(free.length - 1, R() * 4 | 0)].i, f, [], 'crossed'); lands[land] = true; } continue; }
    const free = near[f.at].filter(q => !w.birds[q.i]); if (!w.birds[f.at]) free.unshift({i: f.at, d: 0}); if (!free.length) continue;
    const q = free[Math.min(free.length - 1, R() ** 2 * 6 | 0)], h = heard(w, q.i, old);
    if (h.length) { const t = choose(w, h); settle(w, q.i, t, h.filter(o => o.b !== t).map(o => o.b.song)); } else settle(w, q.i, f, [], 'home'); }
  record(w); return w; };

// ---- what a piece of land sings: the song with the most birds close to it
W.common = (w, land) => { const L = w.birds.filter(b => b && (land == null || W.places[b.at].land === land)); if (!L.length) return null; let best = null, n = 0;
  for (const b of L) { let k = 0, s = 0; for (const o of L) { const d = Song.diff(b.song, o.song); if (d < Song.SAME) { k++; s += d; } } const v = k - s; if (!best || v > n) { best = b; n = v; } }
  return {bird: best, share: L.filter(o => Song.diff(best.song, o.song) < Song.SAME).length / L.length, count: L.length}; };
W.kinds = w => { const L = w.birds.filter(Boolean), reps = []; for (const b of L) if (!reps.some(r => Song.diff(r.song, b.song) < Song.SAME)) reps.push(b); return reps.length; };
const record = w => { w.hist.push({hues: w.birds.map(b => b ? b.hue : null), top: [0, 1, 2].map(l => W.common(w, l))}); };
W.line = b => { const out = []; for (let x = b; x; x = x.tutor) out.push(x); return out.reverse(); };

// ---- meddling
W.winter = w => { const L = w.birds.filter(Boolean); w.gone = []; for (const b of L) if (w.R() < .85 && L.length - w.gone.length > 3) { w.birds[b.at] = null; w.gone.push(b); } w.last = []; w.notes.push({year: w.year, what: 'a hard winter'}); w.hist.pop(); record(w); };
const newcomer = (w, at, song, what, hue) => { const f = {id: w.next++, song, hue, tutor: null, gen: 0, slips: [], born: w.year, you: what === 'you', silent: what === 'silent'}; const old = w.birds[at]; w.birds[at] = null; const b = {id: w.next++, at, born: w.year, age: 0, song: Song.copy(song), slips: [], tutor: f, gen: 1, hue, how: what}; w.birds[at] = b; w.last = [b]; w.hist.pop(); record(w); return b; };
W.teach = (w, at, song) => { w.notes.push({year: w.year, what: 'a new song'}); return newcomer(w, at, song, 'you', w.birds[at] ? w.birds[at].hue + 150 : 150); };
W.silent = w => { const L = W.places.filter(p => p.land === 1); w.gone = L.map(p => w.birds[p.i]).filter(Boolean); for (const p of L) w.birds[p.i] = null; L.sort((a, b) => Math.hypot(a.x - .85, a.y - .5) - Math.hypot(b.x - .85, b.y - .5)); w.notes.push({year: w.year, what: 'a silent start'}); return newcomer(w, L[0].i, Song.isolate(w.R), 'silent', (w.founder.hue + 180)); };
// how rough a song is, for the experiment on the island
W.rough = s => s.reduce((t, n) => t + n.b * S(n), 0) / s.reduce((t, n) => t + S(n), 0); const S = n => Song.noteLen(n);
})();
