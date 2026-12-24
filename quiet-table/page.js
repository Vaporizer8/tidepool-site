'use strict';
const $ = id => document.getElementById(id), T = Table;
const NAME = { R: 'Rowan', C: 'Colette', H: 'Hugh' }, TOLD = { R: 'row', C: 'column', H: 'hue' };
const HUES = [['blue', '#5b8fd0'], ['red', '#d4573f'], ['yellow', '#ecbb3d'], ['green', '#6fa65c'], ['white', '#f3ece0'], ['purple', '#a466a6']];
const MARKS = [ // so that no cup is told apart by colour alone
  '<circle r="7"/>', '<path d="M-10-3.5h20v7h-20z"/>', '<path d="M0-10L10 7H-10z"/>', '<path d="M-7-7h14v14h-14z"/>', '<circle r="7.5" fill="none" stroke-width="4"/>', '<path d="M-3-10h6v7h7v6h-7v7h-6v-7h-7v-6h7z"/>'];
const HAND = '<svg viewBox="0 0 26 30" role="img" aria-label="hand up"><path fill="currentColor" d="M7 29v-6L2.5 15.6c-1-1.8 1.3-3.2 2.6-1.7L8 17V5.6c0-2 2.7-2 2.7 0V13h.7V3.4c0-2 2.8-2 2.8 0V13h.7V4.6c0-2 2.7-2 2.7 0V14h.7V8c0-1.9 2.6-1.9 2.6 0v10.5c0 2-.9 3.6-2 4.8V29z"/></svg>';
let uid = 0;
function cupSVG(hue, coin, lifted) {
  if (lifted) return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><ellipse rx="34" ry="34" fill="rgba(0,0,0,.16)"/>${coin ? '<circle r="19" fill="#d9a02c"/><circle r="19" fill="none" stroke="#fbe08a" stroke-width="3"/><path d="M0-10l3 7 7 .5-5.500 4.500 2 7L0 5l-6.500 4 2-7L-10-2.500l7-.5z" fill="#fbe08a"/>' : ''}</svg>`;
  const [, c] = hue < 0 ? [0, '#f3ece0'] : HUES[hue], id = 'g' + uid++;
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><defs><radialGradient id="${id}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient></defs>
<ellipse cx="3" cy="6" rx="37" ry="36" fill="rgba(0,0,0,.3)"/><path d="M24-22q20-12 19 4q-2 13-17 11" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
<circle r="35" fill="${c}"/><circle r="35" fill="url(#${id})"/><circle r="20" fill="${c}" stroke="rgba(0,0,0,.28)" stroke-width="3.500"/>${hue < 0 ? '' : `<g fill="#2a1a22" stroke="#2a1a22" stroke-width="0">${MARKS[hue]}</g>`}</svg>`;
}
const col = c => 'ABCDEF'[c], nm = c => col(c.c) + (c.r + 1);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const hands = (t, a) => [...t.guests].filter((_, i) => a >> i & 1).map(g => NAME[g]);
const lineOf = (g, c) => g === 'R' ? 'row ' + (c.r + 1) : g === 'C' ? 'column ' + col(c.c) : HUES[c.h][0];
const aloneIn = (g, c) => g === 'H' ? `the only ${HUES[c.h][0]} cup left` : `the only cup left in ${lineOf(g, c)}`;

// One grid of cups. opt(x) gives {cls, badge, inner, lifted}; click(r, c, x) where x is -1 on an empty place.
function draw(el, t, opt, click, o = {}) {
  const focus = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  el.style.gridTemplateColumns = `28px repeat(${t.n},minmax(0,1fr))`; el.innerHTML = '';
  const lab = (s, mine, extra) => { const d = document.createElement('div'); d.className = 'lab' + (mine ? ' mine' : ''); d.innerHTML = s + (extra || ''); el.append(d); };
  lab('');
  for (let c = 0; c < t.n; c++) lab(col(c), o.mineC === c, o.count && o.count('C', c));
  for (let r = 0; r < t.n; r++) {
    lab(r + 1, o.mineR === r, o.count && o.count('R', r));
    for (let c = 0; c < t.n; c++) {
      const x = t.cups.findIndex(q => q.r === r && q.c === c), k = t.cups[x], live = click && (x >= 0 || o.empties);
      const b = document.createElement(live ? 'button' : 'div'); b.className = 'spot'; b.dataset.k = r + ',' + c;
      const name = col(c) + (r + 1);
      if (x >= 0) {
        const p = opt(x);
        b.className += ' ' + (p.cls || ''); if (p.badge) b.dataset.b = p.badge;
        b.innerHTML = cupSVG(t.guests.includes('H') ? k.h : -1, p.coin, p.lifted) + (p.inner || '');
        b.setAttribute('aria-label', `${name}${t.guests.includes('H') ? ', ' + HUES[k.h][0] : ''}${p.badge ? ', crossed off at bell ' + p.badge : ''}${p.lifted ? p.coin ? ', the coin' : ', lifted, empty' : ''}${p.aria || ''}`);
      } else if (live) b.setAttribute('aria-label', name + ', empty');
      if (live) b.onclick = () => click(r, c, x);
      el.append(b);
    }
  }
  if (focus) { const f = el.querySelector(`[data-k="${focus}"]`); if (f) f.focus({ preventScroll: true }); }
}

// ---------- state ----------
const store = { get() { try { return JSON.parse(localStorage.getItem('quiet-table') || '[]'); } catch { return []; } }, set(v) { try { localStorage.setItem('quiet-table', JSON.stringify(v)); } catch {} } };
let solved = store.get(), mode = 'levels', level = 0;
let P = null; // the puzzle: {t, coin, heard, bell, stamp[], lifted:Set, over, name, hints, seat}
const KINDS = {
  a: { n: 5, k: [8, 10], hues: 0, bells: [2, 5] }, b: { n: 4, k: [8, 10], hues: 4, bells: [3, 5] },
  c: { n: 5, k: [11, 13], hues: 5, bells: [6, 10] }, d: { n: 5, k: [11, 13], hues: 5, bells: [3, 6], missed: true } };
function open(p, name) { P = { ...p, name, bell: 0, stamp: [], lifted: new Set(), hinted: null }; arm(false); say(intro()); render(); }
function intro() {
  if (mode === 'levels' && level === 0) return head('One bell, one hand') + 'Colette was only told the column, and at the first bell she is sure. Which cup could make her sure, and leave Rowan unsure? Cross off the others, then lift it.';
  if (mode === 'levels' && level === 1) return head('Nobody moves') + 'Bell 1: no hands. Which cups would have given somebody certainty? Tap them to cross them off, then go to the next bell.';
  if (mode === 'levels' && level === 3) return head('Hugh was told the hue') + 'The only cup of its colour would tell Hugh everything. Every colour has its own mark too.';
  if (P.heard.includes(null)) return head('You looked away') + `You missed bell ${P.heard.indexOf(null) + 1}. The guests didn't. What could have happened there?`;
  return 'Tap a cup to cross it off at the bell you are looking at. Lift a cup when you know.';
}
const head = s => `<b class="head">${s}</b>`;
function say(html, win) { $('say').innerHTML = html; $('say').classList.toggle('win', !!win); }
let armed = false;
function arm(v) { armed = v; $('lift').setAttribute('aria-pressed', v); $('know').setAttribute('aria-pressed', v); $('cloth').classList.toggle('armed', v); }

const crossedBefore = (x, b) => P.stamp[x] !== undefined && P.stamp[x] < b;
function render() {
  const t = P.t, seat = P.seat, b = P.bell;
  const cnt = $('cnt').checked && ((g, v) => `<span class="count">${t.cups.filter((c, x) => c[T.KEY[g]] === v && !crossedBefore(x, b)).length}</span>`);
  draw($('grid'), t, x => {
    const s = P.stamp[x], q = { cls: '' };
    if (s !== undefined) { q.cls = s < b ? 'off' : s === b ? 'now' : 'later'; q.badge = s + 1; }
    if (P.lifted.has(x)) { q.lifted = true; q.coin = x === P.coin; if (q.coin) { q.cls = ''; q.badge = ''; } }
    if (seat && t.cups[x][T.KEY[seat]] === t.cups[P.coin][T.KEY[seat]]) q.cls += ' mine';
    return q;
  }, (r, c, x) => tap(x), { count: cnt, mineR: seat === 'R' ? t.cups[P.coin].r : -1, mineC: seat === 'C' ? t.cups[P.coin].c : -1 });
  // the evening so far
  const shown = seat ? P.over ? P.heard.length : P.now + 1 : P.heard.length, log = $('log');
  log.style.gridTemplateColumns = `max-content repeat(${shown},minmax(32px,46px))`;
  let h = '<div class="who"><small>bell</small></div>';
  for (let i = 0; i < shown; i++) h += `<button class="bell ${i === b ? 'sel' : ''}" data-i="${i}" aria-label="Look at bell ${i + 1}"${i === b ? ' aria-current="true"' : ''}>${i + 1}</button>`;
  [...t.guests].forEach((g, j) => {
    h += `<div class="who">${NAME[g]}${seat === g ? ' (you)' : ''}<small>told the ${TOLD[g]}</small></div>`;
    for (let i = 0; i < shown; i++) {
      const a = P.heard[i], hid = seat && !P.over && i === P.now;
      const up = !hid && a !== null && a >> j & 1;
      h += `<div class="cell ${i === b ? 'sel' : ''} ${up ? 'up' : ''}">${hid ? '…' : a === null ? '<span aria-label="you missed this">?</span>' : up ? HAND : '<span aria-label="no hand">–</span>'}</div>`;
    }
  });
  log.innerHTML = h;
  log.querySelectorAll('.bell').forEach(e => e.onclick = () => goBell(+e.dataset.i));
  const sel = log.querySelector('.bell.sel'); if (sel && sel.offsetLeft + 50 > log.clientWidth + log.scrollLeft) log.scrollLeft = sel.offsetLeft - 60;
  $('title').textContent = P.name;
  $('nextBell').disabled = b >= P.heard.length - 1; $('lift').hidden = $('hint').hidden = $('clear').hidden = !!P.over;
  $('nextLevel').hidden = !P.over || (mode === 'levels' && level === LEVELS.length - 1); $('nextLevel').textContent = mode === 'levels' ? 'Next level' : 'New table';
  $('quiet').hidden = $('know').hidden = !!P.over; $('seatNew').hidden = !P.over;
  $('levels').innerHTML = LEVELS.map((l, i) => `<button class="${solved.includes(i) ? 'done' : ''} ${i === level ? 'cur' : ''}" data-i="${i}" aria-label="Level ${i + 1}, ${l.name}${solved.includes(i) ? ', solved' : ''}">${i + 1}</button>`).join('');
  $('levels').querySelectorAll('button').forEach(e => e.onclick = () => loadLevel(+e.dataset.i));
}
function goBell(i) { P.bell = i; if (P.over) say(story(i), true); render(); }
function tap(x) {
  if (P.over) return;
  if (armed) return P.seat ? claim(x) : lift(x);
  if (P.lifted.has(x)) return;
  if (P.stamp[x] === undefined) P.stamp[x] = P.bell; else delete P.stamp[x];
  P.hinted = null; render();
}

// ---------- reasons, in words ----------
// Why cup x can't give answer `heard` at bell b, when `live` cups were possible.
function reason(t, x, b, heard) {
  const e = T.evening(t, x), step = e[Math.min(b, e.length - 1)], live = b < e.length ? step.live : step.live.filter(y => step.all.get(y) === step.answer), would = T.at(e, b), c = t.cups[x], out = [];
  [...t.guests].forEach((g, i) => {
    const w = would >> i & 1, h = heard >> i & 1; if (w === h) return;
    if (w) out.push(live.length === 1 ? `every other cup would be gone by then, so ${NAME[g]} would have raised a hand` : `it was ${aloneIn(g, c)}, so ${NAME[g]} would have raised a hand`);
    else { const m = live.filter(y => t.cups[y][T.KEY[g]] === c[T.KEY[g]]).map(y => nm(t.cups[y])); out.push(`${NAME[g]} did raise a hand, but couldn't have been sure: ${list(m)}, ${m.length === 2 ? 'both' : 'all'} ${g === 'H' ? lineOf(g, c) : `in ${lineOf(g, c)}`}, were still possible`); }
  });
  return out[0];
}
// If the reason comes after the missed bell, say first what would have happened there.
function branch(t, x, b) {
  const m = P.heard.indexOf(null); if (m < 0 || m >= b) return '';
  const e = T.evening(t, x), a = T.at(e, m), who = hands(t, a), next = m + 1 < e.length ? e[m + 1].live : null;
  return `With the coin there, ${who.length ? list(who) + ' would have had a hand up' : 'nobody would have moved'} at bell ${m + 1}, the one you missed${next && next.length > 1 ? `, leaving ${list(next.map(y => nm(t.cups[y])))}` : ''}. `;
}
const cap = (lead, s) => lead ? lead + s[0].toUpperCase() + s.slice(1) : s;
const why = x => { const b = T.mismatch(P.t, x, P.heard); return `${branch(P.t, x, b)}At bell ${b + 1}, ${reason(P.t, x, b, P.heard[b])}.`; };
function story(b) {
  const t = P.t, a = P.heard[b];
  if (a === null) { const a0 = T.at(T.evening(t, P.coin), b), w = hands(t, a0); return head(`Bell ${b + 1}: the one you missed`) + `It was ${w.length ? list(w) + ' with a hand up' : 'another silence'}, as the bells after it show.`; }
  const w = hands(t, a), gone = t.cups.map((_, x) => x).filter(x => T.mismatch(t, x, P.heard) === b);
  return head(`Bell ${b + 1}: ${w.length ? list(w) + (w.length > 1 ? ' raise their hands' : ' raises a hand') : 'nobody moves'}`) +
    (gone.length ? gone.slice(0, 4).map(x => `<b>${nm(t.cups[x])}</b> is out: ${cap(branch(t, x, b), reason(t, x, b, a))}.`).join('<br>') + (gone.length > 4 ? `<br>${list(gone.slice(4).map(x => nm(t.cups[x])))} ${gone.length > 5 ? 'go' : 'goes'} for the same kind of reason.` : '') : 'This bell rules nothing out by itself.');
}

// ---------- solving ----------
function finish() { P.over = true; arm(false); P.lifted.add(P.coin); P.t.cups.forEach((_, x) => { const m = T.mismatch(P.t, x, P.heard); if (m >= 0) P.stamp[x] = m; else delete P.stamp[x]; }); }
function lift(x) {
  arm(false); P.lifted.add(x);
  if (x === P.coin) {
    if (mode === 'levels' && !solved.includes(level)) { solved.push(level); store.set(solved); }
    const wrong = P.lifted.size - 1, helped = P.hints || 0; finish(); P.bell = P.heard.length - 1;
    say(head(`The coin, under ${nm(P.t.cups[x])}`) + (wrong || helped ? '' : 'By reasoning alone. ') + 'Tap the bells to read the evening back, with every reason.', true);
  } else say(head('Nothing there') + why(x));
  render();
}
function hint() {
  const t = P.t, all = t.cups.map((_, x) => x); P.hints = (P.hints || 0) + 1;
  const bad = all.find(x => P.stamp[x] !== undefined && (m => m < 0 || m > P.stamp[x])(T.mismatch(t, x, P.heard)));
  if (bad !== undefined) { P.bell = P.stamp[bad]; delete P.stamp[bad]; say(head('One step back') + `You crossed off ${nm(t.cups[bad])} at bell ${P.bell + 1}, but at that bell it was still possible. I've put it back.`); return render(); }
  const left = all.filter(x => P.stamp[x] === undefined && x !== P.coin && !P.lifted.has(x)).sort((p, q) => T.mismatch(t, p, P.heard) - T.mismatch(t, q, P.heard));
  if (!left.length) { say(head('One cup left') + 'You have crossed off everything else. Press "Lift a cup" and take it.'); return render(); }
  const x = left[0], b = T.mismatch(t, x, P.heard); P.bell = b;
  if (P.hinted === x) { P.stamp[x] = b; P.hinted = null; say(head(`${nm(t.cups[x])} is out`) + why(x)); }
  else {
    P.hinted = x;
    const e = T.evening(t, x), d = T.at(e, b) ^ P.heard[b], g = [...t.guests].find((_, i) => d >> i & 1), m = P.heard.indexOf(null);
    say(head(`Look at bell ${b + 1}`) + (m >= 0 && m < b ? `Follow what the missed bell would have been with the coin under ${nm(t.cups[x])}, and ask what ${NAME[g]} would then have done.` : `Think about ${NAME[g]}, and ${g === 'H' ? `the ${lineOf(g, t.cups[x])} cups` : lineOf(g, t.cups[x])}.`) + ' Press Hint again for the answer.');
  }
  render();
}

// ---------- a seat at the table ----------
let streak = 0;
function newSeat() {
  const want = 2 + Math.min(3, streak >> 1), hued = streak > 0;
  for (;;) {
    const n = hued && streak > 3 ? 5 : 4, t = T.randomTable(Math.random, n, n === 5 ? 12 : hued ? 9 : 7, hued ? n : 0);
    const x = Math.random() * t.cups.length | 0, i = Math.random() * t.guests.length | 0, e = T.evening(t, x);
    const mine = e.findIndex(q => q.answer >> i & 1);
    if (mine + 1 !== want) continue;
    P = { t, coin: x, heard: e.slice(0, mine + 1).map(q => q.answer), seat: t.guests[i], gi: i, now: 0, bell: 0, stamp: [], lifted: new Set() };
    P.name = `You are ${NAME[P.seat]}`; arm(false);
    say(head(`The coin is ${P.seat === 'H' ? `under a ${lineOf('H', t.cups[x])} cup` : `in ${lineOf(P.seat, t.cups[x])}`}`) + 'The bell rings. Are you sure yet? The others are listening to your silence as closely as you are to theirs, and they never make a mistake.');
    return render();
  }
}
function keepQuiet() {
  arm(false); const a = P.heard[P.now], t = P.t;
  if (a >> P.gi & 1) {
    finish(); streak = 0; P.bell = P.now;
    say(head('You could have known') + `At this bell ${nm(t.cups[P.coin])} was ${aloneIn(P.seat, t.cups[P.coin])}, so it had to be there. Now the others take your silence to mean that it isn't.`);
    return render();
  }
  const w = hands(t, a); P.now++; P.bell = P.now;
  say(head(w.length ? `${list(w)} ${w.length > 1 ? 'raise their hands' : 'raises a hand'}` : 'Nobody moves') + (w.length ? 'So they are sure, and you were not. ' : 'You were right to stay quiet. ') + `Bell ${P.now + 1} rings. Are you sure now?`); render();
}
function claim(x) {
  const t = P.t, sure = P.heard[P.now] >> P.gi & 1, right = x === P.coin, e = T.evening(t, P.coin)[P.now];
  P.lifted.add(x);
  const others = e.live.filter(y => y !== P.coin && t.cups[y][T.KEY[P.seat]] === t.cups[P.coin][T.KEY[P.seat]]).map(y => nm(t.cups[y]));
  if (!sure) P.heard = P.heard.slice(0, P.now + 1);
  const win = sure && right; streak = win ? streak + 1 : 0; finish(); P.bell = P.now;
  say(win ? head(`The coin, under ${nm(t.cups[x])}`) + `You raised your hand at the first bell you could. ${streak > 1 ? streak + ' in a row. ' : ''}The next table waits a little longer.`
    : right ? head('Lucky') + `The coin is there, but you couldn't know yet: ${list(others)} ${others.length > 1 ? 'were' : 'was'} still possible.`
    : head('Not there') + (sure ? `You could be sure at this bell, but of ${nm(t.cups[P.coin])}.` : `It was too early to be sure. The coin was under ${nm(t.cups[P.coin])}, and ${list(others)} ${others.length > 1 ? 'were' : 'was'} still possible.`), win);
  render();
}

// ---------- set the table ----------
let S = { n: 4, guests: 'RCH', cups: [] };
function renderSet() {
  const t = S, when = t.cups.map((_, x) => T.silence(t, x) + 1), fin = when.filter(isFinite), best = fin.length ? Math.max(...fin) : 0;
  const lim = t.guests === 'RCH' ? 3 * t.n - 3 : Math.max(t.n, 2 * t.n - 4), never = when.length - fin.length;
  draw($('grid'), t, x => ({ inner: `<span class="n ${when[x] === best ? 'top' : ''}"><b>${isFinite(when[x]) ? when[x] : '∞'}</b></span>`, aria: isFinite(when[x]) ? `, first hand at bell ${when[x]}` : ', nobody ever knows' }), (r, c, x) => {
    const cups = S.cups.slice(); // a new table each time: evenings are remembered per table
    const top = S.guests === 'RCH' ? S.n - 1 : 0;
    if (x < 0) cups.push({ r, c, h: 0 }); else if (cups[x].h < top) cups[x] = { ...cups[x], h: cups[x].h + 1 }; else cups.splice(x, 1);
    S = { ...S, cups }; renderSet();
  }, { empties: true });
  $('title').textContent = 'How long can you keep them quiet?';
  say((best ? head(`First hand at bell ${best} at the latest`) : head(t.cups.length ? 'Nobody will ever know' : 'An empty table')) +
    `${best === lim ? 'That is the longest silence possible at this size.' : `The longest possible here is bell ${lim}.`}${never ? ` ${never} cup${never > 1 ? 's' : ''} marked ∞: if the coin is there, no hand ever goes up.` : ''}`, best === lim);
}

// ---------- modes ----------
function setHash(h) { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch {} }
function loadLevel(i) { level = i; const l = LEVELS[i]; open({ t: T.unpack(l), coin: l.coin, heard: l.heard }, `${i + 1}. ${l.name}`); setHash('level' + (i + 1)); }
function loadSeed(kind, seed) { $('kind').value = kind; open(T.generate(seed, KINDS[kind]), 'Table ' + seed); setHash(kind + seed); $('foot').textContent = 'The address of this page now leads to this same table.'; }
const newSeed = () => loadSeed($('kind').value, 1 + Math.floor(Math.random() * 99999));
function setMode(m, go = true) {
  mode = m; $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  const play = m === 'levels' || m === 'endless';
  $('levels').hidden = m !== 'levels'; $('endless').hidden = m !== 'endless'; $('playRow').hidden = !play; $('seatRow').hidden = m !== 'seat'; $('setRow').hidden = m !== 'set'; $('log').hidden = $('cntBox').hidden = m === 'set';
  $('foot').textContent = m === 'seat' ? 'Your cups have a gold edge. You can still tap cups to cross them off.' : m === 'set' ? 'Tap a place to put down a cup, again to change its colour, and once more to take it away. The number says at which bell the first hand goes up if the coin is there.' : '';
  if (!go) return;
  if (m === 'levels') loadLevel(level); else if (m === 'endless') newSeed(); else setHash('');
  if (m === 'seat') newSeat();
  if (m === 'set') { arm(false); if (!S.cups.length) scatter(); else renderSet(); }
}
function scatter() { const h = S.guests === 'RCH'; S = T.randomTable(Math.random, S.n, Math.round(S.n * (h ? 2.3 : 1.9)), h ? S.n : 0); renderSet(); }
$('tabs').querySelectorAll('button').forEach(b => b.onclick = () => setMode(b.dataset.m));
$('nextBell').onclick = () => goBell(P.bell + 1);
$('lift').onclick = () => { arm(!armed); if (armed) say(head('Which cup?') + 'Tap the cup you want to lift.'); };
$('hint').onclick = hint;
$('clear').onclick = () => { P.stamp = []; P.bell = 0; P.hinted = null; arm(false); say(intro()); render(); };
$('nextLevel').onclick = () => mode === 'levels' ? loadLevel(level + 1) : newSeed();
$('fresh').onclick = newSeed; $('kind').onchange = newSeed; $('cnt').onchange = render;
$('quiet').onclick = keepQuiet; $('seatNew').onclick = newSeat;
$('know').onclick = () => { arm(!armed); if (armed) say(head('Hand up') + 'Tap the cup with the coin.'); };
$('setRand').onclick = scatter; $('setClear').onclick = () => { S = { ...S, cups: [] }; renderSet(); };
$('setBest').onclick = () => { S = T.record(S.guests + S.n); renderSet(); };
$('setN').onchange = e => { S = { n: +e.target.value, guests: S.guests, cups: [] }; scatter(); };
$('setG').onchange = e => { S = { n: S.n, guests: e.target.value, cups: [] }; scatter(); };

// ---------- rows and columns as dots ----------
{
  const tables = { long: T.record('RC5'), path: { n: 5, guests: 'RC', cups: [] }, ring: { n: 5, guests: 'RC', cups: [] } };
  for (let i = 0; i < 5; i++) { tables.path.cups.push({ r: i, c: i, h: 0 }); if (i < 4) tables.path.cups.push({ r: i, c: i + 1, h: 0 }); tables.ring.cups.push({ r: i, c: i, h: 0 }, { r: i, c: (i + 1) % 5, h: 0 }); }
  let k = 0;
  const show = () => {
    const t = tables[$('gPick').value], stages = [t.cups.map((_, x) => x)];
    for (;;) { const l = stages[stages.length - 1], a = T.answers(t, l), nx = l.filter(x => !a.get(x)); if (nx.length === l.length) break; stages.push(nx); }
    const last = stages.length - 1, live = stages[k], a = T.answers(t, live), y = i => 28 + i * 51;
    draw($('gGrid'), t, x => live.includes(x) ? {} : { cls: 'off', badge: stages.findIndex(s => !s.includes(x)) });
    let s = '';
    t.cups.forEach((c, x) => { const on = live.includes(x), loose = on && a.get(x); s += `<path d="M50 ${y(c.r)}L250 ${y(c.c)}" stroke="${on ? loose ? 'var(--acc)' : 'currentColor' : 'var(--line)'}" stroke-width="${on ? 4 : 2}" ${on ? '' : 'stroke-dasharray="3 7"'} stroke-linecap="round"/>`; });
    for (let i = 0; i < 5; i++) s += `<circle cx="50" cy="${y(i)}" r="7" fill="currentColor"/><circle cx="250" cy="${y(i)}" r="7" fill="currentColor"/><text x="24" y="${y(i) + 6}" text-anchor="middle">${i + 1}</text><text x="276" y="${y(i) + 6}" text-anchor="middle">${col(i)}</text>`;
    $('gSvg').innerHTML = `<g fill="none">${s.split('<circle')[0]}</g><g font-family="Fraunces,Georgia,serif" font-size="18" font-weight="600" fill="currentColor">${s.slice(s.indexOf('<circle'))}</g>`;
    const loose = live.filter(x => a.get(x)).map(x => nm(t.cups[x]));
    $('gCap').textContent = k < last ? `${k ? `After ${k} silent bell${k > 1 ? 's' : ''}. ` : ''}${list(loose)} ${loose.length > 1 ? 'have loose ends' : 'has a loose end'} (in colour). Another silent bell snips ${loose.length > 1 ? 'them' : 'it'} off.`
      : live.length ? `${k ? `After ${k} silent bells ` : ''}${k ? 'only' : 'There is only'} a loop ${k ? 'is left' : 'here'}, and a loop has no loose ends. If the coin is under one of these cups, nobody will ever know.`
      : `After ${k} silent bells nothing is left, so a silence this long can't happen: by bell ${k} at the latest, somebody has a hand up.`;
    $('gNext').disabled = k >= last;
  };
  $('gNext').onclick = () => { k++; show(); }; $('gReset').onclick = () => { k = 0; show(); }; $('gPick').onchange = () => { k = 0; show(); };
  show();
}

function route() {
  const h = location.hash.slice(1); let m;
  if ((m = h.match(/^([a-d])(\d{1,6})$/))) { setMode('endless', false); loadSeed(m[1], +m[2]); }
  else if (h === 'seat' || h === 'set') setMode(h);
  else { m = h.match(/^level(\d+)$/); const first = LEVELS.findIndex((_, i) => !solved.includes(i)); level = m ? Math.min(LEVELS.length, Math.max(1, +m[1])) - 1 : Math.max(0, first); setMode('levels'); }
}
addEventListener('hashchange', route);
route();
