(() => {
'use strict';
const {LETTERS, VOWELS, letterOf, run} = AnyWord, {PAPERS, fit, trace, paint, picture} = AnyWordDraw;
const $ = id => document.getElementById(id), box = $('text'), paper = $('paper'), pen = $('pen');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const names = Object.keys(PAPERS);
let ink = 0, res = null, view = null, shown = 0, sel = -1, raf = 0, stripAt = {}, lit = null;
const pal = () => PAPERS[names[ink]];

// ---- the big sheet
function size() {
  const px = Math.round(paper.clientWidth * Math.min(2, devicePixelRatio || 1)) || 600;
  if (paper.width !== px) { for (const c of [paper, pen]) { c.width = px; c.height = px; } return true; }
}
function blank() { const g = paper.getContext('2d'); g.fillStyle = pal().paper; g.fillRect(0, 0, paper.width, paper.height); shown = 0; }
function showTo(n) {              // draw the first n marks, adding to what is there when possible
  if (n < shown) blank();
  if (n > shown) paint(paper.getContext('2d'), res.ops, shown, n, view, pal());
  shown = n;
}
function penAt(i, frac) {
  const g = pen.getContext('2d'); g.clearRect(0, 0, pen.width, pen.height);
  const o = i >= 0 && res.ops[i];
  light(o ? o.at : -1);
  if (!o) return;
  const p = o.fill ? o.fill[o.fill.length - 1] : o.pts;
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = pal().ink[o.col % 6]; g.lineWidth = Math.max(2, pen.width * .005);
  if (!o.fill) { g.beginPath(); trace(g, p, view, 0, frac); g.stroke(); }
  const q = (p.length / 2 - 1) * (o.fill ? 1 : frac), a = Math.min(Math.floor(q), p.length / 2 - 2), t = q - a;
  g.beginPath(); g.arc(view.ox + view.k * (p[2 * a] + (p[2 * a + 2] - p[2 * a]) * t), view.oy - view.k * (p[2 * a + 1] + (p[2 * a + 3] - p[2 * a + 1]) * t), pen.width * .011, 0, 7);
  g.fillStyle = pal().ink[0]; g.fill(); g.strokeStyle = pal().paper; g.lineWidth = pen.width * .004; g.stroke();
}
function light(at) {
  const b = stripAt[at] || null;
  if (b === lit) return;
  if (lit) lit.classList.remove('on');
  if ((lit = b)) b.classList.add('on');
}
function halt() { cancelAnimationFrame(raf); raf = 0; $('play').textContent = 'Draw it slowly'; }
function finish() { halt(); showTo(res.ops.length); penAt(-1); $('scrub').value = 1000; }
// Marks drawn after t seconds: slow at first so the letters can be followed, then faster and faster.
function play(slow) {
  halt(); size(); view = fit(res, paper.width, paper.height, paper.width * .07); blank();
  const n = res.ops.length; if (!n) return;
  const rate = slow ? 2.2 : 14, long = slow ? 14 : 2.6;
  // m(t) = rate*t + (n - rate*long) (t/long)^3 when that is positive
  const total = n <= rate * long ? n / rate : long, extra = Math.max(0, n - rate * total);
  let t0 = 0;
  $('play').textContent = 'Finish';
  const step = now => {
    t0 = t0 || now;
    const t = Math.min((now - t0) / 1000, total), m = Math.min(n, rate * t + extra * (t / total) ** 3);
    if (t >= total) return finish();
    showTo(Math.floor(m)); penAt(Math.floor(m), m % 1);
    $('scrub').value = m / n * 1000;
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
$('play').onclick = () => raf ? finish() : play(true);
$('scrub').oninput = e => {
  halt(); const m = e.target.value / 1000 * res.ops.length;
  if (m >= res.ops.length) return finish();
  showTo(Math.floor(m)); penAt(Math.floor(m), m % 1);
};

// ---- the letters of the text, each a button
const chars = () => Array.from(box.value);
function strip() {
  const s = $('strip'); s.textContent = ''; stripAt = {}; lit = null;
  chars().forEach((ch, i) => {
    const c = letterOf(ch);
    if (ch === '\n') { const d = document.createElement('i'); d.className = 'br'; s.append(d); return; }
    if (!c) { const d = document.createElement('i'); if (/\d/.test(ch)) { d.className = 'num'; d.textContent = ch; } else if (/\s/.test(ch)) d.className = 'gap'; else return; s.append(d); return; }
    const b = document.createElement('button');
    b.textContent = c; if (VOWELS.includes(c)) b.className = 'v';
    b.setAttribute('aria-pressed', i === sel); b.setAttribute('aria-label', `${c}, ${LETTERS[c][0]}`);
    b.onclick = () => { sel = sel === i ? -1 : i; strip(); after(); };
    s.append(b); stripAt[i] = b;
  });
}
const deg = a => (Math.abs(a) < .05 ? 0 : Math.abs(Math.round(a * 10) / 10)) + '°';
const side = a => a < 0 ? ' to the right' : ' to the left';
function reason(l) {
  if (l.kind === 'still') return 'Nothing in this moves the pen, so it draws on one spot and is done.';
  if (l.kind === 'cut') return 'This one is too much for the page, so it stops partway.';
  if (l.kind === 'wobbles') return `The w turns a different amount at every reading, so this never settles. It stops after ${l.reads}.`;
  if (l.kind === 'grows') return `Every reading leaves the pen turned ${deg(l.net)} and everything ${Math.round((l.scale - 1) * 100)}% bigger, so it spirals outwards. It stops after ${l.reads} readings.`;
  if (l.kind === 'walks') return (l.flips ? 'The f flips every other reading, and the two turns cancel.' : 'All the turns in this cancel out.') + ' The pen ends up facing the way it started but further along, so it would walk on for ever.' + (l.rows > 1 ? ' The page wraps it into rows, like writing.' : '');
  if (l.reads === 1) return 'One reading brings the pen back to where it began, facing the same way. There is nothing more to draw.';
  if (l.flips) return `The f flips every other reading. The pen is back where it began after ${l.reads}.`;
  const turns = Math.round(Math.abs(l.net) * l.reads / 360);
  return `One reading leaves the pen turned ${deg(l.net)}${side(l.net)}. ${l.reads} × ${deg(l.net)} is ${turns === 1 ? 'one full turn' : turns + ' full turns'}, so after ${l.reads} readings it is back where it began.`;
}
function tell() {
  const says = $('says'), c = sel >= 0 && letterOf(chars()[sel] || '');
  says.textContent = '';
  if (c) {
    const b = document.createElement('b'); b.textContent = c + ', ' + LETTERS[c][0];
    const out = document.createElement('button'); out.textContent = 'Take it out'; out.style.marginLeft = '8px';
    out.onclick = () => { const a = chars(); a.splice(sel, 1); sel = -1; put(a.join('')); };
    says.append(b, ` ${LETTERS[c][1]}. `, out);
  } else says.textContent = box.value.trim() ? 'Tap a letter to see what it does and what could stand in its place.' : 'An empty page. Any text at all will draw something.';
  const why = $('why'); why.textContent = '';
  if (!res.layers.length) return;
  if (res.layers.every(l => l.silent)) why.append('There is no vowel here, so the pen moves without drawing. The dots show where it went. ');
  if (res.layers.length === 1) why.append(reason(res.layers[0]));
  else res.layers.forEach((l, i) => { const d = document.createElement('div'); d.textContent = `Layer ${i + 1}: ${reason(l)}`; d.style.marginBottom = '8px'; why.append(d); });
}

// ---- contact sheets, filled in a few pictures at a time
const jobs = {};
function sheet(id, items, onPick) {
  const el = $(id), run_ = jobs[id] = {}, old = el.children;
  while (old.length > items.length) el.lastChild.remove();
  while (old.length < items.length) { const b = document.createElement('button'); b.append(document.createElement('canvas'), document.createElement('span')); el.append(b); }
  items.forEach((it, i) => {
    const b = old[i], s = b.lastChild; s.textContent = ''; b.classList.toggle('same', !!it.same);
    if (it.head) { const h = document.createElement('b'); h.textContent = it.head; s.append(h); }
    s.append(it.label); b.onclick = () => onPick(it.text);
  });
  let i = 0;
  const more = () => {
    if (jobs[id] !== run_) return;
    const t = performance.now();
    while (i < items.length && performance.now() - t < 14) {
      const c = old[i].firstChild; if (c.width !== 208) c.width = c.height = 208;
      picture(c, run(items[i].text, {nest: 250, cap: 5000}), pal(), 16); i++;
    }
    if (i < items.length) setTimeout(more, 0);
  };
  more();
}
let nextTimer = 0;
function neighbours() {
  const a = chars(), swap = sel >= 0 && letterOf(a[sel] || '');
  $('nextH').textContent = swap ? `Something else instead of ${swap}` : 'One letter further';
  $('nextP').textContent = swap ? 'The same text with that one letter changed, for all twenty-six. Tap one to take it.' : 'What the picture becomes with each letter added at the end. Tap one to add it.';
  sheet('next', Object.keys(LETTERS).map(c => {
    const b = a.slice(); if (swap) b[sel] = c; else b.push(c);
    return {text: b.join(''), head: c, label: LETTERS[c][0], same: swap === c};
  }), t => { put(t, true); });
}
function after() { tell(); clearTimeout(nextTimer); nextTimer = setTimeout(neighbours, 160); }

// ---- changing the text
const code = () => encodeURIComponent(box.value.replace(/ /g, '_').replace(/\n/g, '~')) + '.'.repeat(ink);
function update(animate) {
  box.style.height = 'auto'; box.style.height = box.scrollHeight + 4 + 'px';
  if (sel >= 0 && !letterOf(chars()[sel] || '')) sel = -1;
  res = run(box.value);
  strip(); halt(); size();
  view = fit(res, paper.width, paper.height, paper.width * .07); blank();
  if (animate && !still) play(false); else finish();
  try { history.replaceState(null, '', '#' + code()); } catch (e) {}
  after(); judge();
}
function put(t, keep) { if (!keep) sel = -1; box.value = Array.from(t).slice(0, 160).join(''); update(true); }
function pick(t) { put(t); $('stage').scrollIntoView({behavior: still ? 'auto' : 'smooth', block: 'start'}); }
box.oninput = () => { sel = -1; update(false); };

names.forEach((n, i) => {
  const b = document.createElement('button'); b.className = 'sw'; b.setAttribute('aria-label', `Paper: ${n}`); b.title = n;
  for (const c of [PAPERS[n].paper, PAPERS[n].ink[1], PAPERS[n].ink[0], PAPERS[n].ink[2]]) { const s = document.createElement('i'); s.style.cssText = `background:${c};min-height:21px`; b.append(s); }
  b.onclick = () => { ink = i; papers(); update(false); wall(); goal(); };
  $('papers').append(b);
});
const papers = () => [...$('papers').children].forEach((b, i) => b.setAttribute('aria-pressed', i === ink));
$('link').onclick = async e => {
  const here = /^https?:/.test(location.protocol) && !/claude/.test(location.hostname) ? location.href.split('#')[0] : 'https://vaporizer8.github.io/tidepool-site/any-word/index.html';
  const url = here + '#' + code(), b = e.currentTarget;
  try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy link', 1500); }
  catch (_) { const p = $('says'); p.textContent = url; p.style.overflowWrap = 'anywhere'; getSelection().selectAllChildren(p); }
};
$('keep').onclick = () => {
  const c = document.createElement('canvas'); c.width = c.height = 1600; picture(c, res, pal(), 120);
  const u = c.toDataURL('image/png'); $('save').querySelector('img').src = u; $('dl').href = u;
  $('save').hidden = false; $('shut').focus();
};
$('shut').onclick = () => { $('save').hidden = true; $('keep').focus(); };
$('save').onclick = e => { if (e.target === $('save')) $('shut').click(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('save').hidden) $('shut').click(); });

// ---- sets of words
const THEMES = {
  'Made on purpose': ['ik', 'imlxzrxz', 'hopzcvg', 'atatpcl', 'imlxzrxzll', 'aaaaaapccll', 'uupfcr', 'atatpzxcl', 'eyxn', 'ismxzqxt', 'hiqiqiqipcl', 'copil', 'gik', 'gatatpcv', 'atatpcl\nhhopcl', 'imwlxzwrxz'],
  'Nice by accident': ['tidepool', 'amsterdam', 'picture', 'octopus', 'christmas', 'hello', 'peace', 'zebra', 'limpet', 'anemone', 'hoopla', 'gelukkig', 'time', 'joy', 'claude', 'merry christmas'],
  'Days': 'monday tuesday wednesday thursday friday saturday sunday'.split(' '),
  'Dagen': 'maandag dinsdag woensdag donderdag vrijdag zaterdag zondag'.split(' '),
  'Months': 'january february march april may june july august september october november december'.split(' '),
  'Numbers': 'one two three four five six seven eight nine ten eleven twelve'.split(' '),
  'Planets': 'mercury venus earth mars jupiter saturn uranus neptune'.split(' '),
  'Sea animals': 'crab squid whale seal shrimp dolphin urchin mussel barnacle starfish eel lobster'.split(' ')
};
let theme = 'Made on purpose';
for (const t in THEMES) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { theme = t; wall(); }; $('themes').append(b); }
function wall() {
  [...$('themes').children].forEach(b => b.setAttribute('aria-pressed', b.textContent === theme));
  sheet('wall', THEMES[theme].map(w => ({text: w, label: w.replace('\n', ' / ')})), pick);
}
let bag = [];
$('lucky').onclick = () => {
  if (!bag.length) bag = [...new Set([...THEMES['Nice by accident'], ...THEMES['Made on purpose'], ...THEMES['Sea animals'], ...KINDS.flatMap(k => k[3])])].sort(() => Math.random() - .5);
  put(bag.pop());
};

// ---- copy the picture
const GOALS = [
  ['it', 'Two letters. One draws a straight line, the other turns a corner of this very shape. It is also a word.'],
  ['a', 'One letter is enough, and there are two that work.'],
  ['ik', 'Two letters again. Look for the corner of a star.'],
  ['ohl', 'Three letters: a mark, a move without drawing, a turn. There are twelve rings, so the turn is a twelfth of a circle.'],
  ['uf', 'Two letters. A dip, and then the same dip with left and right swapped.'],
  ['gil', 'Three letters. A twelve-sided shape that never closes, because everything keeps growing.'],
  ['atatl', 'Five letters. A petal is two curves with a sharp turn after each. Then turn a little for the next petal.'],
  ['imlxzrxz', 'Eight letters. A trunk, then: remember the spot, turn left, the whole thing again but smaller, go back, turn right, the whole thing again, go back.']
];
let at = 0, hinted = false; const done = new Set();
// two pictures match when each one's thin lines lie inside the other's thick ones
const MASK = 90;
function mask(r, wide) {
  const c = document.createElement('canvas'); c.width = c.height = MASK; const g = c.getContext('2d', {willReadFrequently: true}), v = fit(r, MASK, MASK, 7);
  g.lineWidth = wide; g.lineCap = g.lineJoin = 'round';
  for (const o of r.ops) if (o.pts && !o.ghost) { g.beginPath(); trace(g, o.pts, v); if (o.more) trace(g, o.more, v); g.stroke(); }
  const d = g.getImageData(0, 0, MASK, MASK).data, m = []; for (let i = 3; i < d.length; i += 4) m.push(d[i]); return m;
}
function inside(a, b) { let n = 0, k = 0; a.forEach((v, i) => { if (v > 130) { n++; if (b[i] > 60) k++; } }); return n ? k / n : 0; }
function matches(a, b) {
  return a.ops.some(o => o.fill) === b.ops.some(o => o.fill) && inside(mask(a, 1.4), mask(b, 4)) > .985 && inside(mask(b, 1.4), mask(a, 4)) > .985;
}
let goalRes = null;
function goal() {
  goalRes = run(GOALS[at][0]); const c = $('target'); c.width = c.height = 400; picture(c, goalRes, pal(), 32); note();
}
function note() {
  const ok = done.has(at);
  $('task').textContent = `Picture ${at + 1} of ${GOALS.length}. ` + (ok ? (done.size === GOALS.length ? 'Copied. That was the last one: you can write in this now.' : 'Copied!') : hinted ? GOALS[at][1] : 'What would you write?');
}
function judge() {
  if (done.has(at) || !res.ops.length || !goalRes) return;
  if (matches(res, goalRes)) { done.add(at); note(); const w = $('says'); w.textContent = `That copies picture ${at + 1}. The next one is further down.`; }
}
$('hint').onclick = () => { hinted = true; note(); };
$('skip').onclick = () => { at = (at + 1) % GOALS.length; hinted = false; goal(); };
$('up').onclick = () => { $('stage').scrollIntoView({block: 'start'}); box.focus({preventScroll: innerWidth > 820}); };

// ---- the dictionary (20,000 words from the wordfreq package, sorted by what run() says of them)
const KINDS = [
  ['65%', 'close', 'like a rosette or a polygon', ['your', 'only', 'back', 'love', 'america', 'kitchen', 'please', 'question']],
  ['17%', 'grow', 'because there is a g in them', ['great', 'thing', 'nothing', 'evening', 'night', 'gingerbread']],
  ['9%', 'walk away', 'and never come back', ['home', 'house', 'family', 'music', 'you', 'coffee']],
  ['6%', 'wobble', 'because there is a w', ['water', 'winter', 'snowflake', 'always', 'window']],
  ['3%', 'stay put', 'drawing on one spot', ['moon', 'food', 'world', 'top', 'good']]
];
for (const [n, name, what, words] of KINDS) {
  const d = document.createElement('div'), l = document.createElement('span'), w = document.createElement('span');
  l.className = 'n'; l.textContent = n + ' '; const s = document.createElement('small'); s.textContent = name + ', ' + what; l.append(s);
  w.className = 'w'; for (const x of words) { const b = document.createElement('button'); b.textContent = x; b.onclick = () => pick(x); w.append(b); }
  d.append(l, w); $('kinds').append(d);
}

for (const part of ['The words that close need twelve readings more often than any other number (', ['people', 'school', 'party'], '). A k together with a v is the slowest pair, because nothing bigger than half a degree goes evenly into 144°, 137.5° and a full turn: ', ['kevin', 'vodka', 'invoke'], ' each need 720.']) {
  if (typeof part === 'string') { $('folds').append(part); continue; }
  part.forEach((w, i) => { const a = document.createElement('a'); a.href = '#' + w; a.textContent = w; a.onclick = e => { e.preventDefault(); pick(w); }; $('folds').append(a, i < part.length - 1 ? ', ' : ''); });
}

for (const c in LETTERS) {
  const d = document.createElement('div'), t = document.createElement('dt'), e = document.createElement('dd'), b = document.createElement('b');
  if (VOWELS.includes(c)) d.className = 'v';
  t.textContent = c; b.textContent = LETTERS[c][0]; e.append(b, ' ' + LETTERS[c][1]); d.append(t, e); $('letters').append(d);
}

function fromHash() {
  let h = location.hash.slice(1); if (!h) return false;
  try { h = decodeURIComponent(h); } catch (e) { return false; }
  const dots = /\.*$/.exec(h)[0].length; ink = dots % names.length;
  box.value = Array.from(h.slice(0, h.length - dots).replace(/_/g, ' ').replace(/~/g, '\n')).slice(0, 160).join(''); return true;
}
addEventListener('hashchange', () => { if (location.hash.slice(1) !== code() && fromHash()) { sel = -1; papers(); update(true); wall(); goal(); } });
addEventListener('resize', () => { if (paper.width !== Math.round(paper.clientWidth * Math.min(2, devicePixelRatio || 1))) { halt(); size(); view = fit(res, paper.width, paper.height, paper.width * .07); blank(); finish(); } });
if (!fromHash()) box.value = 'octopus';
papers(); goal(); update(true); wall();
document.fonts && document.fonts.ready.then(() => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 4 + 'px'; });
})();
