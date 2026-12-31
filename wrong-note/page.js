(() => {
const Song = globalThis.Song, W = globalThis.Wood, V = globalThis.View, Air = globalThis.Air, $ = id => document.getElementById(id), el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
const PLAY = '<svg class="p" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg>', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const cap = s => s[0].toUpperCase() + s.slice(1), num = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many), wait = ms => new Promise(r => setTimeout(r, ms));
let w, sel, running = false, chorus = false, look = null, token = 0, stopAt = 100, view = {singing: [], lines: 0, calm}, dirty = true;

// ---- the sheet
let sheet = {song: Song.START.wood.song, lines: null, id: 'wood'}, seed = null, drawing = null; const SECS = 3;
const hash = new URLSearchParams(location.hash.slice(1)), sent = Song.decode(hash.get('s'));
if (sent) { sheet = {song: sent, lines: null, id: 'sent'}; seed = /^\w{1,12}$/.test(hash.get('w') || '') ? hash.get('w') : null; }
let padPlay = null;
const drawPad = () => { const {g, w, h} = V.fit($('pad')); g.clearRect(0, 0, w, h); g.strokeStyle = '#12292b1c'; g.lineWidth = 1; for (const p of [0, .5, 1]) { const y = h * (.93 - .86 * p); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let s = 1; s < SECS; s++) { g.beginPath(); g.moveTo(s / SECS * w, 0); g.lineTo(s / SECS * w, h); g.stroke(); }
  if (sheet.lines) for (const l of [...sheet.lines, ...(drawing ? [drawing] : [])]) V.song(g, Song.fromLines([l]), l[0].t / SECS * w + Math.min(0, ...l.map(q => q.t - l[0].t)) / SECS * w, 0, w, h, '#12292b', {secs: SECS}); else V.song(g, sheet.song, 0, 0, w, h, '#12292b', {secs: SECS});
  if (padPlay != null) { const x = padPlay / SECS * w; g.fillStyle = '#a3391f'; g.fillRect(x - 1, 0, 2.5, h); }
  $('hint').hidden = !!(sheet.lines && sheet.lines.length) && !drawing || !!drawing || sheet.id === 'sent'; $('undo').hidden = !sheet.lines || !sheet.lines.length; $('teach').disabled = $('hear').disabled = !sheet.song.length;
  document.querySelectorAll('#presets button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === sheet.id)); };
const setLines = l => { sheet = {song: l.length ? Song.fromLines(l) : [], lines: l, id: 'own'}; seed = null; drawPad(); };
const padAt = e => { const r = $('pad').getBoundingClientRect(); return {t: Song.clamp((e.clientX - r.left) / r.width, 0, 1) * SECS, p: Song.clamp((.93 - (e.clientY - r.top) / r.height) / .86, 0, 1)}; };
$('pad').onpointerdown = e => { if (e.button) return; e.preventDefault(); if (!sheet.lines) setLines([]); if (sheet.lines.length >= Song.MAXNOTES) return say('Ten notes is as much as a small bird can remember.'); $('pad').setPointerCapture(e.pointerId); drawing = [padAt(e)]; drawPad(); };
$('pad').onpointermove = e => { if (!drawing) return; for (const q of e.getCoalescedEvents?.() || [e]) drawing.push(padAt(q)); drawPad(); };
$('pad').onpointerup = () => { if (!drawing) return; const l = drawing; drawing = null; if (l.length === 1) l.push({t: l[0].t + .1, p: l[0].p}); setLines([...sheet.lines, l]); const one = Song.fromLines([l]); Air.hush(); Air.play(one); };
$('pad').onpointercancel = () => { drawing = null; drawPad(); };
for (const [id, s] of Object.entries(Song.START)) $('presets').append(el('button', {textContent: s.name, onclick: () => { sheet = {song: s.song, lines: null, id}; seed = null; drawPad(); hearPad(); }})), $('presets').lastChild.dataset.id = id;
const sweep = (len, draw) => new Promise(done => { const t0 = performance.now(), f = () => { const t = (performance.now() - t0) / 1000; draw(t > len ? null : t); t > len ? done() : requestAnimationFrame(f); }; f(); });
const hearPad = () => { stopAll(); Air.play(sheet.song); sweep(Song.length(sheet.song), t => { padPlay = t; drawPad(); }); };
$('hear').onclick = hearPad; $('undo').onclick = () => setLines(sheet.lines.slice(0, -1));
$('whistle').hidden = !navigator.mediaDevices?.getUserMedia;
$('whistle').onclick = async () => { const b = $('whistle'); stopAll(); b.disabled = true; b.textContent = 'Listening…'; $('hint').hidden = false; $('hint').textContent = 'Whistle now, about three seconds';
  try { const l = await Air.listen(SECS - .1, pts => { const k = Air.toLines(pts); if (k.length) { sheet = {song: Song.fromLines(k), lines: k, id: 'own'}; drawPad(); } }); if (l.length) { setLines(l); if (sheet.song.length) hearPad(); } else { say('I couldn’t hear a whistle. A clear, single note works best.'); } }
  catch (e) { say('The microphone isn’t available here. Drawing works just as well.'); }
  b.disabled = false; b.textContent = 'Whistle it'; $('hint').textContent = 'Draw a song here, high notes at the top'; drawPad(); };

// ---- small helpers for talking about birds
const say = t => { $('news').textContent = t; };
const land = b => W.LANDS[W.places[b.at].land].name;
const mistakes = b => W.line(b).reduce((n, x) => n + x.slips.length, 0);
const near = () => (sel != null && w.birds[sel]) || null;
const sing = (b, o = {}) => { const s = {at: b.at, song: b.song, hue: b.hue, t0: performance.now(), dim: o.far > .25}; view.singing.push(s); return Air.play(b.song, o); };
const place = b => { const a = W.places[sel], c = W.places[b.at], d = Math.hypot(a.x - c.x, a.y - c.y); return {far: Math.min(1, d / 1.1), pan: (c.x - a.x) * 1.6}; };
const stopAll = () => { token++; Air.hush(); document.querySelectorAll('.on').forEach(e => e.classList.remove('on')); if (chorus) setChorus(false); };

// ---- beside the wood: your song and what each bank sings
const side = {}; { const box = $('side'); for (const id of ['you', 'west', 'island', 'east']) { const c = el('canvas'), t = el('p'), n = el('b'), b = el('button', {innerHTML: PLAY, onclick: async () => { stopAll(); await playRow(id); }}); const r = el('div', {className: 'now'}, n, el('span'), c, b, t); n.style.gridColumn = '1/-1'; r.children[1].remove(); side[id] = {r, c, t, n, b}; box.append(r); }
  box.append(el('div', {className: 'row'}, el('button', {textContent: 'Hear them in turn', id: 'all', onclick: async () => { stopAll(); setRun(false); const k = token; for (const id of ['you', 'west', 'island', 'east']) if (rowSong(id)) { await playRow(id); if (k !== token) return; await wait(350); if (k !== token) return; } }}), el('button', {textContent: 'Back to now', id: 'back', hidden: true, onclick: () => { look = null; dirty = true; }}))); }
const rowSong = id => { if (id === 'you') return w.founder; const h = w.hist[look ?? w.hist.length - 1].top[['west', 'island', 'east'].indexOf(id)]; return h && h.bird; };
const playRow = async id => { const b = rowSong(id); if (!b) return; const r = side[id]; r.r.classList.add('on'); const k = token, len = Song.length(b.song); Air.play(b.song); await sweep(len, t => { if (k === token) paintRow(id, t ?? 1e9); }); r.r.classList.remove('on'); };
const paintRow = (id, upto = 1e9) => { const b = rowSong(id), {g, w: a, h} = V.fit(side[id].c); g.clearRect(0, 0, a, h); if (!b) return; if (id !== 'you' || upto < 1e8) V.song(g, id === 'you' ? b.song : w.founder.song, 6, 0, a - 8, h, '#4a6766'); V.song(g, b.song, 6, 0, a - 8, h, V.col(b.hue, .86, .12), {upto}); };
const paintSide = () => { const now = look ?? w.hist.length - 1; for (const id of ['you', 'west', 'island', 'east']) { paintRow(id); const b = rowSong(id), r = side[id]; r.b.disabled = !b; if (id === 'you') { r.n.textContent = 'The song you taught'; r.b.ariaLabel = 'Hear the song you taught'; r.t.textContent = ''; r.t.hidden = true; continue; }
    const nm = {west: 'The west bank', island: 'The island', east: 'The east bank'}[id]; r.b.ariaLabel = 'Hear ' + nm.toLowerCase(); r.n.textContent = nm + (look == null ? '' : `, year ${now}`); if (!b) { r.t.textContent = 'No birds yet'; continue; }
    const h = w.hist[now].top[['west', 'island', 'east'].indexOf(id)], m = mistakes(b); r.t.textContent = `${h.count === 1 ? 'The only bird sings this' : Math.round(h.share * h.count) === h.count ? `All ${h.count} birds sing this` : `${Math.round(h.share * h.count)} of ${h.count} birds sing this`}, ${b.gen && W.line(b)[0].you && W.line(b)[0] === w.founder ? (m ? num(m, 'mistake') + ' from yours' : 'no mistakes yet') : W.line(b)[0].silent ? 'begun in silence' : 'from your second song'}`; }
  $('back').hidden = look == null; };

// ---- one bird
let stage = null;
const cardSong = (song, hue, ghost, upto) => { const c = $('card').querySelector('canvas'); if (!c) return; const {g, w: a, h} = V.fit(c); g.clearRect(0, 0, a, h); if (ghost) V.song(g, ghost, 10, 0, a - 14, h, '#4f6d6b'); if (song) V.song(g, song, 10, 0, a - 14, h, V.col(hue, .86, .12), {upto}); };
const paintCard = () => { const box = $('card'), b = near(); box.replaceChildren(); if (!b) { box.append(el('p', {textContent: w.year ? 'Nobody holds this tree at the moment. Tap another one.' : 'Tap a tree with a bird on it.', style: 'grid-column:1/-1;margin:0'})); return; }
  const t = b.tutor, first = !t.tutor, d = el('div'), from = t.you ? 'you' : t.silent ? null : `a bird ${b.how === 'crossed' ? 'across the water, on ' + land(t) : 'on ' + land(t)}`;
  d.append(el('h3', {textContent: `A bird on ${land(b)}, hatched in ${b.born ? 'year ' + b.born : 'the year before the first spring'}`}));
  let s = t.silent ? 'It has never heard another bird sing. This is what it came up with.' : `It learned its song from ${from}. ` + (b.slips.length ? `It ${b.slips.join(', and ')}.` : 'It got it right, as near as a bird can.');
  if (!first) { const m = mistakes(b), o = W.line(b)[0]; s += o.silent ? ` ${num(b.gen, 'generation')} from the bird raised in silence.` : ` Between ${o === w.founder ? 'your song' : 'your second song'} and this one lie ${num(b.gen, 'pupil')} and ${num(m, 'mistake')}.`; } d.append(el('p', {textContent: s}));
  const st = el('p', {className: 'small', id: 'stage-text', textContent: t.silent ? '' : 'The faint line is the song it learned from.'});
  d.append(el('div', {className: 'row'}, el('button', {textContent: 'Hear it', onclick: () => { stopAll(); one(b); }}), ...(t.silent ? [] : [el('button', {textContent: 'Hear it learn', onclick: () => { stopAll(); setRun(false); learn(b); }})])), st); st.style.margin = '10px 0 0';
  box.append(el('canvas'), d); cardSong(b.song, b.hue, t.silent ? null : t.song);
  // its line, back to the first teacher: only the birds that changed something
  const L = W.line(b), keep = L.filter((x, i) => !i || x.slips.length || i === L.length - 1); if (keep.length > 2) { const strip = el('div', {className: 'links'}); const cards = keep.map((x, i) => { const c = el('canvas'), k = el('button', {className: 'link', onclick: () => { stopAll(); link(x, k, c, keep[i - 1]); }}, c, el('span', {}, el('b', {textContent: !i ? (x.silent ? 'Raised in silence' : 'You') : 'Year ' + x.born}), el('br'), !i ? '' : x.slips.length ? x.slips.join(', ') : 'learned it well')); strip.append(k); return [x, k, c, keep[i - 1]]; });
    box.append(el('div', {className: 'row', style: 'grid-column:1/-1;margin-top:10px'}, el('h3', {textContent: 'How the song got here', style: 'margin:0 10px 0 0'}), el('button', {textContent: 'Play the whole line', onclick: async () => { stopAll(); setRun(false); const k = token; for (const c of cards) { await link(...c); if (k !== token) return; await wait(180); if (k !== token) return; } }})), strip);
    for (const [x, , c, p] of cards) { const {g, w: a, h} = V.fit(c); if (p) V.song(g, p.song, 5, 0, a - 8, h, '#4a6766'); V.song(g, x.song, 5, 0, a - 8, h, V.col(x.hue, .86, .12)); } } };
const link = async (x, k, c, p) => { const t = token; k.classList.add('on'); const s = k.parentNode; s.scrollTo({left: k.offsetLeft - s.offsetLeft - s.clientWidth / 2 + 86, behavior: calm ? 'auto' : 'smooth'}); Air.play(x.song); await sweep(Song.length(x.song), u => { if (t !== token) return; const {g, w: a, h} = V.fit(c); g.clearRect(0, 0, a, h); if (p) V.song(g, p.song, 5, 0, a - 8, h, '#4a6766'); V.song(g, x.song, 5, 0, a - 8, h, V.col(x.hue, .86, .12), {upto: u ?? 1e9}); }); k.classList.remove('on'); };
const one = b => { const k = token, p = sing(b); sweep(p.len, t => { if (k === token && near() === b) cardSong(b.song, b.hue, b.tutor.silent ? null : b.tutor.song, t ?? 1e9); }); return p; };
// a year of practice, in four steps
const learn = async b => { const k = token, R = Song.rng('l' + b.id), T = b.tutor.song, txt = t => { const e = $('stage-text'); if (e) e.textContent = t; };
  const wob = (s, a) => Song.copy(s).map(n => { const up = (R() - .5) * a; n.c = n.c.map(p => Song.clamp(p + up + (R() - .5) * a * .6, 0, 1)); n.d *= 1 + (R() - .5) * a * 2.4; n.g = n.g * (1 + a * 2 * R()) + (n.g ? a * .12 : 0); n.b = Math.min(1, n.b + a * .8 * R()); return n; });
  const babble = wob(Song.copy(b.song).sort(() => R() - .5).slice(0, 5).map((n, i) => ({...n, n: Math.min(n.n, 3), g: i ? .09 : 0})), .42), half = wob(b.song, .17);
  const parts = [[T, 1, 'What it hears, in its first summer.', b.tutor.hue, null], [babble, .45, 'Later: a soft babble, with everything in the wrong place.', b.hue, T], [half, .8, 'After months of practice: nearly, but different every time.', b.hue, T], [b.song, 1, b.slips.length ? `Its own song, for life. It ${b.slips.join(', and ')}, and nobody put it right.` : 'Its own song, for life.', b.hue, T]];
  for (const [s, vol, t, hue, ghost] of parts) { txt(t); Air.play(s, {vol}); await sweep(Song.length(s), u => { if (k === token) cardSong(s, hue, ghost, u ?? 1e9); }); if (k !== token) return; await wait(650); if (k !== token) return; } };

// ---- time
const setRun = on => { running = on; $('run').textContent = on ? 'Pause' : w.year ? 'Let more years pass' : 'Let a hundred years pass'; if (on) { if (w.year >= stopAt) stopAt = (Math.floor(w.year / 100) + 1) * 100; look = null; acc = 0; if (chorus) setChorus(false); follow(); } };
const spring = () => { W.step(w); look = null; view.lines = 1; dirty = true; if (sel == null || !w.birds[sel]) { const o = sel == null ? null : W.near[sel].find(q => w.birds[q.i]); if (o && !running) return; if (o && running && Math.random() < .5) sel = o.i; } };
// while years run you hear the bird in the ringed tree, over and over, as the years change it
const follow = async () => { const k = ++token; while (running && k === token) { const b = near(); if (b) await sing(b); if (k !== token) return; await wait(b ? 420 : 120); } };
const report = () => { const L = w.birds.filter(Boolean), same = L.filter(b => Song.diff(b.song, w.founder.song) < Song.SAME).length, k = W.kinds(w), a = w.hist.at(-1).top, far = a[0] && a[2] ? Song.diff(a[0].bird.song, a[2].bird.song) : null;
  return `${cap(num(w.year, 'year'))} on, ${same ? same === L.length ? 'every bird still sings something close to your song' : `${same} of ${L.length} birds ${same === 1 ? 'still sings' : 'still sing'} something close to your song` : 'nobody in the wood sings your song any more, though all of them descend from it'.replace('all of them descend', w.notes.length ? 'much of what they sing descends' : 'all they sing descends')}. ${k === 1 ? 'There is one song in the wood.' : `The wood has ${k} different songs.`}${far == null ? '' : far < Song.SAME ? ' Both banks sing alike.' : far < .5 ? ' The two banks have begun to sound different.' : ' The two banks no longer sing the same song.'}`; };
$('run').onclick = () => { if (running) { setRun(false); stopAll(); say(report()); } else { stopAll(); setRun(true); say('Now and then a youngster gets a note wrong, and the next one learns it that way.'); } };
$('next').onclick = () => { stopAll(); setRun(false); spring(); const here = sel == null ? [] : w.last.filter(x => W.places[x.at].land === W.places[sel].land), L = here.length ? here : w.last; let b = L.find(x => x.slips.length) || L[0]; if (b) { sel = b.at; const s = b.slips.length ? `This one ${b.slips.join(', and ')}.` : 'The one in the ringed tree got its song right.'; say(`${num(w.last.length, 'youngster')} found a tree this spring. ${s}`); one(b); } else say('No youngster found a tree this spring.'); };
const setChorus = on => { chorus = on; $('chorus').setAttribute('aria-pressed', on); if (on) dawn(); };
$('chorus').onclick = () => { const on = !chorus; stopAll(); setRun(false); setChorus(on); say(on ? 'You stand under the ringed tree. Tap another one to walk there.' : report()); };
const dawn = async () => { const k = ++token, last = new Map(); while (chorus && k === token) { const now = performance.now(), L = w.birds.filter(b => b && now - (last.get(b.at) || -1e9) > 5200); if (L.length && view.singing.filter(s => now - s.t0 < Song.length(s.song) * 1000).length < 6) { if (sel == null) sel = L[0].at; const v = L.map(b => 1 / (.05 + place(b).far) ** 1.3); let r = Math.random() * v.reduce((a, b) => a + b, 0), i = 0; while (i < L.length - 1 && (r -= v[i]) > 0) i++; last.set(L[i].at, now); sing(L[i], place(L[i])); } await wait(260 + Math.random() * 620); } };
$('sound').onclick = () => { Air.on = !Air.on; $('sound').textContent = Air.on ? 'Sound on' : 'Sound off'; if (!Air.on) Air.hush(); };
$('link').onclick = async () => { const u = (/^https?:$/.test(location.protocol) && !/claude/.test(location.hostname + document.referrer) ? location.href.split('#')[0] : 'https://vaporizer8.github.io/tidepool-site/wrong-note/index.html') + '#s=' + Song.encode(w.founder.song) + '&w=' + w.seed; try { await navigator.clipboard.writeText(u); say('Copied. Whoever opens it gets your song and the same hundred years.'); } catch (e) { const i = el('input', {value: u, readOnly: true, ariaLabel: 'Link to this song', style: 'width:100%;font:inherit;padding:8px'}); $('news').replaceChildren('Copy this link: ', i); i.select(); } };

const begin = (scroll) => { const keep = w ? {care: w.care, copy: w.copy, stray: w.stray} : {}; stopAll(); running = false; seed ??= Math.random().toString(36).slice(2, 8); w = W.create(sheet.song, seed); Object.assign(w, keep); seed = null; V.shown.forEach(s => s.a = 0); look = null; stopAt = 100; sel = w.last[0].at; view.lines = 0; view.singing = []; setRun(false); dirty = true; say('Three birds in an empty wood, and all they know is this one song.'); if (scroll) { $('stage').scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'}); one(w.birds[sel]); } };
$('teach').onclick = () => begin(true);

// ---- the wood itself
const go = i => { sel = i; dirty = true; const b = w.birds[i]; if (b && !running && !chorus) { stopAll(); paintCard(); cardShown = b; one(b); } };
$('wood').onclick = e => { const i = V.hit($('wood'), e); if (i != null) go(i); };
$('wood').onkeydown = e => { const D = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key]; if (e.key === 'Enter' && sel != null) return go(sel); if (!D) return; e.preventDefault(); const a = W.places[sel ?? 0]; let best = null, bd = 1e9; for (const p of W.places) { const x = p.x - a.x, y = p.y - a.y, f = x * D[0] + y * D[1], s = Math.abs(x * D[1]) + Math.abs(y * D[0]); if (f > .02 && f + 2.2 * s < bd) { bd = f + 2.2 * s; best = p; } } if (best) go(best.i); };
$('strip').onclick = e => { const r = $('strip').getBoundingClientRect(), y = Math.floor((e.clientX - r.left) / r.width * Math.max(100, w.hist.length)); if (y < w.hist.length) { setRun(false); look = y === w.hist.length - 1 ? null : y; dirty = true; stopAll(); playRow('west'); } };

// ---- knobs
const seg = (id, key, opts) => { const box = $(id), T = $(id + 'T'), set = v => { w[key] = v; [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', opts[i][0] === v)); T.textContent = opts.find(o => o[0] === v)[2]; }; for (const o of opts) box.append(el('button', {textContent: o[1], onclick: () => set(o[0])})); set(w[key]); };
$('winter').onclick = () => { stopAll(); setRun(false); const n = w.birds.filter(Boolean).length; W.winter(w); dirty = true; const m = w.birds.filter(Boolean).length; if (!near()) sel = w.birds.find(Boolean).at; say(`${n - m} of ${n} birds didn’t see the spring. Only what the other ${m} sing is left to start again from.`); $('stage').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); };
$('silent').onclick = () => { stopAll(); setRun(false); const b = W.silent(w); w.stray = 'none'; [...$('stray').children].forEach((c, i) => c.setAttribute('aria-pressed', i === 0)); $('strayT').textContent = STR[0][2]; sel = b.at; dirty = true; say('One bird on the island, and it has never heard a song. Press “Next spring” a few times, or let the years pass.'); $('stage').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); one(b); };
$('stranger').onclick = () => { if (!sheet.song.length) return; stopAll(); setRun(false); const at = sel ?? 0, b = W.teach(w, at, Song.copy(sheet.song)); dirty = true; say(`One bird on ${land(b)} now sings what’s on the sheet. Its neighbours haven’t heard anything like it.`); $('stage').scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); one(b); };
const STR = [['none', 'None', 'What starts on one bank stays there. An empty bank stays empty.'], ['few', 'A few', 'About one youngster in 250 crosses, and brings the song of its birthplace along.'], ['many', 'Many', 'Six in a hundred cross. The banks keep hearing each other.']];

// ---- the clock
let acc = 0, last = performance.now(), cardShown, stripN;
const frame = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; if (running) { acc += dt * 1.9; if (acc >= 1) { acc -= 1; spring(); if (w.year >= stopAt) { setRun(false); stopAll(); say(report()); } } }
  view.sel = sel; view.lines = Math.max(0, view.lines - dt * (running ? 2.4 : .3)); view.singing = view.singing.filter(s => (now - s.t0) / 1000 < Song.length(s.song) + 1.15);
  if (dirty) { dirty = false; $('year').textContent = w.year ? 'Year ' + w.year : 'First spring'; paintSide(); if (near() !== cardShown || !cardShown) { cardShown = near(); paintCard(); } const s = V.strip($('strip'), w, look); $('span').textContent = 'year ' + (s - 1); busy = true; }
  if (busy || view.singing.length || view.lines > 0 || view.sel !== lastSel) { busy = V.wood($('wood'), w, view, now); lastSel = sel; } requestAnimationFrame(frame); };
let busy = true, lastSel;
begin(false);
seg('care', 'care', [['careful', 'Careful', 'Six notes in a thousand go wrong.'], ['ordinary', 'Ordinary', 'Three notes in a hundred go wrong.'], ['sloppy', 'Sloppy', 'One note in ten goes wrong. Your song won’t last.']]);
seg('copy', 'copy', [['any', 'Anyone near', 'The nearest singers count most, whatever they sing.'], ['most', 'What most sing', 'A song that many neighbours share gets extra weight, so odd versions die out.']]);
seg('stray', 'stray', STR);
if (sent) say('Someone sent you this song, and the hundred years that go with it.');
drawPad(); document.fonts?.ready.then(drawPad); requestAnimationFrame(frame);
new ResizeObserver(() => { drawPad(); cardShown = null; dirty = true; }).observe(document.querySelector('main'));
window.__wrong = {get w() { return w; }, get sheet() { return sheet; }, view, get sel() { return sel; }, say: () => $('news').textContent};
})();
