{
const L = HatLib, { px, py, H3, U, V, PLACE, Board } = L, $ = id => document.getElementById(id);
const CARD = ['#e8694a', '#f3a73c', '#8fb861', '#58aebd', '#8c82cf', '#e58ba3'], BACK = '#f6efdf', MAT = '#17403e', RULE = '#24544f', EDGE = '#10302e', RED = '#ff5a4d';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const at = (i, j) => [px(i * U[0] + j * V[0], i * U[1] + j * V[1]), py(i * U[1] + j * V[1])];
const POLY = PLACE.map(P => P.poly.map(p => [px(...p), py(p[1])]));
const colour = o => o > 5 ? BACK : CARD[o];
const pct = v => (100 * v).toFixed(v > .995 ? 1 : 0) + '%';

// A canvas that keeps itself sharp and redraws at most once a frame. View: cx, cy in the middle, s pixels per unit.
function stage(id, draw) {
  const el = $(id), g = el.getContext('2d'), S = { el, g, w: 0, h: 0, cx: 0, cy: 0, s: 20, due: false };
  S.paint = () => { if (!S.due) { S.due = true; requestAnimationFrame(() => { S.due = false; if (!S.w) return; const r = Math.min(3, devicePixelRatio || 1); g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = MAT; g.fillRect(0, 0, S.w, S.h); g.lineJoin = 'round'; draw(S, g); }); } };
  S.X = x => S.w / 2 + (x - S.cx) * S.s; S.Y = y => S.h / 2 - (y - S.cy) * S.s;
  S.un = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left - S.w / 2) / S.s + S.cx, (S.h / 2 - (e.clientY - b.top)) / S.s + S.cy]; };
  new ResizeObserver(() => { const b = el.getBoundingClientRect(), r = Math.min(3, devicePixelRatio || 1); S.w = b.width; S.h = b.height; el.width = Math.round(b.width * r); el.height = Math.round(b.height * r); if (S.fit) S.fit(); S.paint(); }).observe(el);
  return S; }
const trace = (g, S, P, x, y) => { P.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](S.X(p[0] + x), S.Y(p[1] + y))); g.closePath(); };
// Work that only starts when the reader gets near it
const near = (id, f) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: '500px' }); o.observe($(id)); };

// ---- 1. laying hats ----
{
  let board, last, pick = null, fatal = null, busy = 0, view = null;
  const unkey = c => { const n = c / 6 | 0; return [(n / 1024 | 0) - 512, n % 1024 - 512, c % 6]; };
  const kite = c => { const [i, j, k] = unkey(c), o = at(i, j); return L.kiteShape(k).map(p => [px(...p) + o[0], py(p[1]) + o[1]]); };
  const mid = c => { const q = kite(c); return [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; };
  const dead = () => [...board.rim()].filter(c => !board.options(c, 1).length);
  const st = stage('lay', (S, g) => {
    // the mat: the kites the hats are made of
    g.strokeStyle = RULE; g.lineWidth = 1; g.beginPath(); const R = Math.hypot(S.w, S.h) / 2 / S.s + 4;
    const n = Math.ceil(R / 3);
    for (let i = -n * 2; i <= n * 2; i++) for (let j = -n * 2; j <= n * 2; j++) { const [x, y] = at(i, j); if (Math.hypot(x - S.cx, y - S.cy) > R) continue;
      for (let k = 0; k < 6; k++) { const q = L.kiteShape(k); q.forEach((p, m) => { const X = S.X(px(...p) + x), Y = S.Y(py(p[1]) + y); m ? g.lineTo(X, Y) : g.moveTo(X, Y); }); } }
    g.stroke();
    for (const t of board.tiles) { const [x, y] = at(t.i, t.j); g.beginPath(); trace(g, S, POLY[t.o], x + .09, y - .13); g.fillStyle = 'rgba(4,20,19,.45)'; g.fill(); }
    for (const t of board.tiles) { const [x, y] = at(t.i, t.j); g.beginPath(); trace(g, S, POLY[t.o], x, y); g.fillStyle = colour(t.o); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 1.2; g.stroke(); }
    const c0 = board.tiles[0], m = PLACE[c0.o].kites.map(([a, b, k]) => mid(L.key(a + c0.i, b + c0.j, k))).reduce((a, b) => [a[0] + b[0] / 8, a[1] + b[1] / 8], [0, 0]);
    g.beginPath(); g.arc(S.X(m[0]), S.Y(m[1]), Math.max(3, S.s * .28), 0, 7); g.fillStyle = EDGE; g.fill();
    for (const c of dead()) { g.beginPath(); trace(g, S, kite(c), 0, 0); g.fillStyle = RED; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    const ring = (t, col) => { const [x, y] = at(t.i, t.j); g.beginPath(); trace(g, S, POLY[t.o], x, y); g.strokeStyle = col; g.lineWidth = 3.5; g.stroke(); };
    if (last) ring(last.t, '#fff'); if (fatal) ring(fatal, RED);
    if (pick !== null) { g.beginPath(); trace(g, S, kite(pick), 0, 0); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); }
  });
  function fit() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const t of board.tiles) { const [x, y] = at(t.i, t.j); for (const p of POLY[t.o]) { a = Math.min(a, p[0] + x); b = Math.max(b, p[0] + x); c = Math.min(c, p[1] + y); d = Math.max(d, p[1] + y); } }
    view = [(a + b) / 2, (c + d) / 2, Math.min(st.w / (b - a + 8), st.h / (d - c + 7), 46)]; }
  let gliding = false;
  function glide(jump) { fit(); if (jump || calm) { [st.cx, st.cy, st.s] = view; st.paint(); return; } if (gliding) return; gliding = true;
    const step = () => { const d = Math.abs(view[2] / st.s - 1) + Math.abs(view[0] - st.cx) + Math.abs(view[1] - st.cy); if (d < .01) { [st.cx, st.cy, st.s] = view; gliding = false; st.paint(); return; }
      st.cx += (view[0] - st.cx) * .16; st.cy += (view[1] - st.cy) * .16; st.s += (view[2] - st.s) * .16; st.paint(); requestAnimationFrame(step); }; step(); }
  st.fit = () => glide(true);
  function rings() { // whole rings round the first hat
    let have = new Set([board.tiles[0]]), r = 0;
    for (;;) { const next = new Set(have); for (const t of have) for (const c of t.cells) for (const d of L.NEAR[c % 6]) { const u = board.at.get(c + d); if (!u) return r; next.add(u); } have = next; r++; } }
  const say = s => $('laySay').innerHTML = s;
  let best = 0;
  function tell() { const n = board.tiles.length, f = board.tiles.filter(t => t.o > 5).length, r = rings(), d = dead().length;
    $('turn').disabled = !last || last.all.length < 2; $('undo').disabled = n < 2; $('ring').disabled = n > 220; $('ask').disabled = n < 2;
    let s = n === 1 ? 'One hat on the mat. Tap a spot beside it.' : `<b>${n} hats</b>, ${f || 'none'} flipped, ${r ? r + (r > 1 ? ' full rings' : ' full ring') : 'no full ring yet'}.`;
    if (last && last.all.length > 1) s += ` That was way ${last.n + 1} of ${last.all.length} to cover the spot you tapped.`; else if (last) s += ' That was the only hat that fits there.';
    if (d) s += ` <b>Nothing fits on the red ${d > 1 ? 'spots' : 'spot'} any more.</b> Turn this one, or take something back.`;
    else if (r > best) { s += r === 1 ? ' <b>You closed the ring.</b> The next one takes about fourteen hats.' : ' <b>Another ring closed.</b>'; best = r; }
    say(s); }
  const same = (a, b) => a.o === b.o && a.i === b.i && a.j === b.j;
  function choose(c) { // options for a spot, the ones that strand nothing first, then the snuggest
    return board.options(c).map(t => { const q = board.put({ ...t }), d = dead().length; let touch = 0; for (const x of q.cells) for (const y of L.NEAR[x % 6]) { const u = board.at.get(x + y); if (u && u !== q) touch++; } board.lift(q); return [d * 1000 - touch, t]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
  function lay(c) { const all = choose(c); if (!all.length) { say('No hat fits on that spot any more. Take one back.'); return; } last = { c, all, n: 0, t: board.put({ ...all[0] }) }; done(); }
  function turn() { if (!last || last.all.length < 2) return; board.lift(last.t); last.n = (last.n + 1) % last.all.length; last.t = board.put({ ...last.all[last.n] }); done(); }
  function lift(t) { board.lift(t); last = null; done(); }
  function done() { fatal = null; busy++; tell(); glide(); }
  function fresh() { board = new Board(); board.put({ o: 0, i: 0, j: 0 }); last = null; pick = null; best = 0; done(); }
  // Which kite is under a point?
  function under(x, y) { let c = null, b = 9;
    // at(i,j) = i·(3,√3) + j·(0,2√3)
    const I = Math.round(x / 3), K = Math.round((y - I * 3 ** .5) / (2 * 3 ** .5));
    for (let i = I - 1; i <= I + 1; i++) for (let j = K - 1; j <= K + 1; j++) for (let k = 0; k < 6; k++) { const q = L.key(i, j, k), m = mid(q), d = Math.hypot(m[0] - x, m[1] - y); if (d < b && within(x, y, kite(q))) { b = d; c = q; } }
    return c; }
  const within = (x, y, P) => { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], v = (c - a) * (y - b) - (d - b) * (x - a); if (Math.abs(v) < 1e-9) continue; if (!s) s = Math.sign(v); else if (Math.sign(v) !== s) return false; } return true; };
  st.el.addEventListener('click', e => { if (!e.detail && e.clientX === 0) return; pick = null; const [x, y] = st.un(e), c = under(x, y); if (c === null) return;
    const t = board.at.get(c); if (t) { if (last && t === last.t) turn(); else if (t === board.tiles[0]) say('That’s the hat in the middle. It stays.'); else lift(t); return; }
    const rim = board.rim(); let q = c; // a near miss counts as the closest bare spot that touches a hat
    if (!rim.has(q)) { let b = 3.2; q = null; for (const r of rim) { const m = mid(r), d = Math.hypot(m[0] - x, m[1] - y); if (d < b) { b = d; q = r; } } }
    if (q === null) say('Too far out. A new hat has to touch one that’s already there.'); else lay(q); });
  st.el.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const r = [...board.rim()].map(c => [Math.atan2(mid(c)[1] - st.cy, mid(c)[0] - st.cx), c]).sort((a, b) => b[0] - a[0]).map(x => x[1]); const n = r.indexOf(pick); pick = n < 0 ? r[0] : r[(n + (e.key === 'ArrowRight' ? 1 : r.length - 1)) % r.length]; st.paint(); }
    else if (e.key === 'Enter' || e.key === ' ') { if (pick !== null) { const p = pick; pick = null; lay(p); } else turn(); }
    else if (e.key === 'Backspace') undo(); else return; e.preventDefault(); });
  const undo = () => { if (board.tiles.length > 1) lift(board.tiles[board.tiles.length - 1]); };
  $('turn').onclick = turn; $('undo').onclick = undo; $('fresh').onclick = fresh;
  const first = n => { const b = new Board(); board.tiles.slice(0, n).forEach(t => b.put({ o: t.o, i: t.i, j: t.j })); return b; };
  const num = n => n.toLocaleString('en');
  const look = () => L.find(makeFloor(), board.tiles);
  const ahead = () => { for (const k of [3, 2, 1]) { const r = board.finish(k, 4000); if (r !== undefined) return [r, k]; } return [undefined, 1]; };
  function verdict() { const N = board.tiles.length, f = look();
    if (f) { say(`Not lost. This arrangement turns up ${f.count > 1 ? num(f.count) + ' times' : 'once'} in a floor of 54,289 hats that I know can go on for ever, so yours can too.`); return; }
    const [r, deep] = ahead();
    if (r !== null) { say(`I can’t rule it out, but I don’t like it. ${r ? `You can close ${['one more ring', 'two more rings', 'three more rings'][deep - 1]}, but` : ''} this arrangement appears nowhere in a floor of 54,289 hats, so it’s probably lost further on.`.replace('.  this', '. This')); return; }
    let a = 1, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (first(m).finish(deep, 4000) === null) b = m; else a = m; }
    fatal = board.tiles[b - 1]; const later = N - b;
    say(`Lost. ${later ? `It was already over at hat ${b}, outlined in red, and ${later === 1 ? 'one more hat has' : later + ' more hats have'} gone down since.` : 'The hat you just laid did it, the one outlined in red.'} From there, no arrangement of hats closes ${['the next ring', 'the next two rings', 'the next three rings'][deep - 1]}. <button id="rewind" style="min-height:36px;margin-left:6px">Go back to before it</button>`);
    $('rewind').onclick = () => { while (board.tiles.length >= b) board.lift(board.tiles[board.tiles.length - 1]); last = null; done(); st.el.focus({ preventScroll: true }); };
    st.paint(); }
  $('ask').onclick = verdict;
  $('ring').onclick = () => { const f = look(), rim = board.rim(); let r;
    if (f) { const F = makeFloor(), R = Math.max(...board.tiles.map(t => Math.hypot(...at(t.i - board.tiles[0].i, t.j - board.tiles[0].j)))) + f.far + 14; r = F.hats.filter(h => h.far < R).map(f.back); for (const t of r) t.cells = PLACE[t.o].kites.map(([a, b, k]) => L.key(a + t.i, b + t.j, k)); }
    else r = ahead()[0]; if (!r) { verdict(); return; }
    const add = r.filter(t => t.cells.some(c => rim.has(c))); last = null; fatal = null; const me = ++busy;
    const m = [st.cx, st.cy], ang = t => { const p = at(t.i, t.j); return Math.atan2(p[1] - m[1], p[0] - m[0]); }; add.sort((a, b) => ang(b) - ang(a));
    if (calm) { add.forEach(t => board.put({ o: t.o, i: t.i, j: t.j })); done(); return; }
    let n = 0; const go = () => { if (busy !== me) return; const t = add[n++]; board.put({ o: t.o, i: t.i, j: t.j }); glide(); if (n < add.length) setTimeout(go, Math.min(70, 1400 / add.length)); else done(); }; go(); };
  fresh();
  window.layDemo = { board: () => board, lay, choose, st, mid }; // for checks
}

// ---- the big floor, shared by the slide and the clusters ----
const W = 512; let floor = null;
function makeFloor() { if (floor) return floor; const t = L.tiling(5);
  let x = 0, y = 0; for (const h of t.hats) { [h.x, h.y] = at(h.i, h.j); x += h.x; y += h.y; } x /= t.hats.length; y /= t.hats.length;
  let c = t.hats[0], b = 1e9; for (const h of t.hats) { const d = Math.hypot(h.x - x, h.y - y); if (d < b) { b = d; c = h; } }
  const grid = new Int8Array(W * W).fill(-1), ci = c.i, cj = c.j, cx = c.x, cy = c.y;
  for (const h of t.hats) { h.i -= ci; h.j -= cj; h.x -= cx; h.y -= cy; h.k = (h.i + 256) * W + h.j + 256; grid[h.k] = h.o; h.far = Math.hypot(h.x, h.y); }
  return floor = { ...t, grid }; }

// ---- 2. sliding a copy ----
near('slide', () => {
  const F = makeFloor(), near_ = F.hats.filter(h => h.far < 110), REACH = 152, all = [];
  let off = [0, 0], spots = [];
  // Every slide that puts the grid on the grid, scored on the hats near the middle
  const ks = Int32Array.from(near_, h => h.k), os = Int8Array.from(near_, h => h.o), score = new Map();
  const hits = (i, j) => { const d = i * W + j; let m = 0; for (let n = 0; n < ks.length; n++) if (F.grid[ks[n] + d] === os[n]) m++; return m / ks.length; };
  for (let i = -52; i <= 52; i++) for (let j = -80; j <= 80; j++) { const [x, y] = at(i, j), d = Math.hypot(x, y); if (d <= REACH) { const m = hits(i, j); score.set(i * W + j, m); all.push([d, m, i, j, x, y]); } }
  all.sort((a, b) => a[0] - b[0]);
  // records: at each distance take the best slide, keep it if it beats everything shorter
  let top = .1; for (let n = 1; n < all.length;) { let m = n, b = n; while (m < all.length && all[m][0] < all[n][0] + 1e-6) { if (all[m][1] > all[b][1]) b = m; m++; } if (all[b][1] > top + .02) { top = all[b][1]; spots.push(all[b]); } n = m; }
  $('steps').innerHTML = spots.map((s, n) => `<button data-n="${n}" aria-pressed="false"><span>${s[0].toFixed(1)}</span><i style="width:${s[1] * 100}%"></i><span>${pct(s[1])}</span></button>`).join('');
  $('steps').onclick = e => { const b = e.target.closest('button'); if (b) go([spots[b.dataset.n][4], spots[b.dataset.n][5]]); };
  const nearest = ([x, y]) => { const I = Math.round(x / 3); let r = null, b = 1e9; for (let i = I - 1; i <= I + 1; i++) { const j = Math.round((y - i * 3 ** .5) / (2 * 3 ** .5)), p = at(i, j), d = Math.hypot(p[0] - x, p[1] - y); if (d < b) { b = d; r = [i, j, p, d]; } } return r; };
  const st = stage('slide', (S, g) => { const n = nearest(off), on = n[3] < .5, d = n[0] * W + n[1], mx = S.w / 2 / S.s + 5, my = S.h / 2 / S.s + 5;
    const seen = F.hats.filter(h => Math.abs(h.x) < mx && Math.abs(h.y) < my), by = Array.from({ length: 12 }, () => []), dim = [];
    // the copy moved by d covers hat h where the floor has the same hat at h − d
    for (const h of seen) (on && F.grid[h.k - d] === h.o ? by[h.o] : dim).push(h);
    const fill = (l, c) => { if (!l.length) return; g.beginPath(); for (const h of l) trace(g, S, POLY[h.o], h.x, h.y); g.fillStyle = c; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 1; g.stroke(); };
    fill(dim.filter(h => h.o < 6), '#2a5e59'); fill(dim.filter(h => h.o > 5), '#41756e'); by.forEach((l, o) => fill(l, colour(o)));
    g.beginPath(); for (const h of F.hats) { const x = h.x + off[0], y = h.y + off[1]; if (Math.abs(x) < mx && Math.abs(y) < my) trace(g, S, POLY[h.o], x, y); }
    g.strokeStyle = on ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.stroke(); });
  st.fit = () => { st.s = Math.max(6.2, Math.min(11, st.w / 78)); };
  // the map of all slides
  const map = stage('map', (S, g) => { const r = S.s * 1.7; for (const [, m, , , x, y] of all) { const v = Math.min(1, Math.sqrt(m) * 1.15); g.fillStyle = `rgb(${23 + 232 * v ** 1.5 | 0},${50 + 180 * v ** 2 | 0},${58 + 70 * v * v | 0})`; g.beginPath(); g.arc(S.X(x), S.Y(y), r * (.5 + 1.5 * m), 0, 7); g.fill(); }
    g.beginPath(); g.arc(S.X(off[0]), S.Y(off[1]), 8, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); });
  map.fit = () => { map.s = map.w / 2 / (REACH + 6); };
  function show() { const n = nearest(off), m = score.get(n[0] * W + n[1]); $('score').textContent = !n[0] && !n[1] ? '100%, but you haven’t moved' : m === undefined ? '' : pct(m);
    $('steps').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', Math.abs(Math.hypot(...n[2]) - spots[k][0]) < 1e-3 && Math.abs(m - spots[k][1]) < .03)); st.paint(); map.paint(); }
  let run = 0;
  function go(to) { const me = ++run, from = off.slice(), t0 = performance.now(), T = calm ? 1 : Math.min(1500, 220 + 24 * Math.hypot(to[0] - from[0], to[1] - from[1]));
    const f = t => { if (me !== run) return; const u = Math.min(1, Math.max(0, (t - t0) / T)), e = u * u * (3 - 2 * u); off = u === 1 ? to : [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; show(); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  const keep = p => { const d = Math.hypot(...p); return d > REACH - 3 ? p.map(v => v * (REACH - 3) / d) : p; };
  let held = null; const el = st.el;
  el.addEventListener('pointerdown', e => { if (held) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY, o: off.slice() }; run++; try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('held'); });
  el.addEventListener('pointermove', e => { if (held && e.pointerId === held.id) { off = keep([held.o[0] + (e.clientX - held.x) / st.s, held.o[1] - (e.clientY - held.y) / st.s]); show(); } });
  const drop = e => { if (held && e.pointerId === held.id) { held = null; el.classList.remove('held'); go(nearest(off)[2]); } };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
  el.addEventListener('keydown', e => { const k = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k) return; e.preventDefault(); const n = nearest(off); off = n[2]; go(keep(at(n[0] + k[0], n[1] + k[1]))); });
  map.el.addEventListener('click', e => { const p = map.un(e); let b = null, q = 1e9; for (const a of all) { const d = Math.hypot(a[4] - p[0], a[5] - p[1]) - 7 * a[1]; if (d < q) { q = d; b = a; } } go([b[4], b[5]]); }); // bright spots pull a little
  off = at(1, 0); show(); go([spots[1][4], spots[1][5]]);
  window.slideDemo = { spots, go, all };
});

// ---- 3. clusters of clusters ----
near('nest', () => {
  const F = makeFloor(), KIND = { H: '#58aebd', T: '#f6efdf', P: '#f3a73c', F: '#e8694a' }, WIDE = { '-1': 30, 0: 66, 1: 172, 2: 440 };
  let k = 0, wide = WIDE[0];
  const st = stage('nest', (S, g) => { S.s = S.w / wide; const mx = wide / 2 + 6, my = S.h / S.s / 2 + 6, seen = F.hats.filter(h => Math.abs(h.x) < mx && Math.abs(h.y) < my), by = {};
    for (const h of seen) { const c = k < 0 ? colour(h.o) : KIND[F.kinds[k][h.up[k]]]; (by[c] || (by[c] = [])).push(h); }
    for (const c in by) { g.beginPath(); for (const h of by[c]) trace(g, S, POLY[h.o], h.x, h.y); g.fillStyle = g.strokeStyle = c; g.fill(); g.lineWidth = .6; g.stroke(); }
    const a = Math.min(1, (S.s - 1.5) / 5); if (a > 0) { g.beginPath(); for (const h of seen) trace(g, S, POLY[h.o], h.x, h.y); g.strokeStyle = `rgba(16,48,46,${k < 0 ? a : a * .4})`; g.lineWidth = k < 0 ? 1.4 : 1; g.stroke(); }
    if (k >= 0) { const E = new Map(); // edges with different clusters on either side
      for (const h of seen) { const P = PLACE[h.o].poly, X = h.i * U[0] + h.j * V[0] + 2000, Y = h.i * U[1] + h.j * V[1] + 2000; for (let n = 0; n < 14; n++) { const p = P[n], q = P[(n + 1) % 14], id = (p[0] + q[0] + 2 * X) * 16384 + p[1] + q[1] + 2 * Y, o = E.get(id); if (o === undefined) E.set(id, [h, n]); else if (o[0].up[k] === h.up[k]) E.delete(id); } }
      g.beginPath(); for (const [h, n] of E.values()) { const p = POLY[h.o][n], q = POLY[h.o][(n + 1) % 14]; g.moveTo(S.X(p[0] + h.x), S.Y(p[1] + h.y)); g.lineTo(S.X(q[0] + h.x), S.Y(q[1] + h.y)); } g.strokeStyle = EDGE; g.lineWidth = Math.max(1.4, Math.min(3, S.w / 330)); g.lineCap = 'round'; g.stroke(); } });
  let run = 0; $('nestRow').onclick = e => { const b = e.target.closest('button'); if (!b) return; k = +b.dataset.k; $('nestRow').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const me = ++run, a = wide, z = WIDE[k], t0 = performance.now(), T = calm ? 1 : 1100; const f = t => { if (me !== run) return; const u = Math.min(1, Math.max(0, (t - t0) / T)), s = u * u * (3 - 2 * u); wide = a * (z / a) ** s; st.paint(); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  $('count').tBodies[0].innerHTML = [1, 2, 3, 4, 5].map(n => { const h = n === 5 ? F.hats : L.tiling(n).hats, f = h.filter(x => x.o > 5).length; return `<tr><td>${h.length.toLocaleString('en')}</td><td>${f.toLocaleString('en')}</td><td>${((h.length - f) / f).toFixed(4)}</td></tr>`; }).join('');
});

// ---- 4. the melting hat ----
near('melt', () => {
  const T = L.tiling(3).hats; let x = 0, y = 0; for (const h of T) { [h.x, h.y] = at(h.i, h.j); x += h.x / T.length; y += h.y / T.length; }
  T.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); const C = L.stretch(T), mid = C[0].reduce((s, c) => s.map((v, n) => v + c[n] / 14), [0, 0, 0, 0]);
  for (const t of C) for (let n = 0; n < 14; n++) t[n] = t[n].map((v, q) => v - mid[q]);
  let m = 1 / 3, run = 0;
  // the slider turns through a quarter circle: short sides grow while long ones shrink
  const sides = () => { const f = m * Math.PI / 2, a = m < 1e-4 ? 0 : Math.sin(f), b = m > 1 - 1e-4 ? 0 : Math.cos(f); return [a, b, Math.sqrt(8 / (2 * a * a + Math.sqrt(3) * a * b + b * b))]; }; // same area always
  const st = stage('melt', (S, g) => { const [a, b, z] = sides(), A = a * z * S.s, B = b * z * S.s, by = Array.from({ length: 12 }, () => []);
    C.forEach((t, n) => { const X = S.w / 2 + A * t[0][0] + B * t[0][2], Y = S.h / 2 - A * t[0][1] - B * t[0][3]; if (X > -9 * S.s && X < S.w + 9 * S.s && Y > -9 * S.s && Y < S.h + 9 * S.s) by[T[n].o].push(t); });
    by.forEach((l, o) => { g.beginPath(); for (const t of l) { t.forEach((c, n) => g[n ? 'lineTo' : 'moveTo'](S.w / 2 + A * c[0] + B * c[2], S.h / 2 - A * c[1] - B * c[3])); g.closePath(); } g.fillStyle = colour(o); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 1.3; g.stroke(); }); });
  st.fit = () => { st.s = Math.max(9, st.w / 72); };
  function show() { $('mix').value = m; const [a, b] = sides(), is = v => Math.abs(m - v) < .004;
    $('meltSay').textContent = is(0) ? 'The chevron: only long sides left. Four triangles, and it can make a repeating floor too.' : is(1) ? 'The comet: only short sides left. Eight triangles, and it can make a repeating floor too.' : is(.5) ? 'All sides equal. It can make a repeating floor too, if you allow flipping. See below for what happens when you don’t.' : is(1 / 3) ? 'The hat: long sides 1.732 times the short ones.' : is(2 / 3) ? 'The turtle: the same two lengths as the hat, swapped.' : `Unnamed, and it never repeats either. ${a < b ? `The hat’s long sides are now ${(b / a).toFixed(2)} times its short ones.` : `The hat’s short sides are now the longer ones, ${(a / b).toFixed(2)} times.`}`;
    $('stops').querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', is(+x.dataset.m))); st.paint(); }
  const stop = () => { run++; $('play').textContent = 'Melt it slowly'; $('play').setAttribute('aria-pressed', false); };
  $('mix').oninput = e => { stop(); m = +e.target.value; for (const v of [1 / 3, .5, 2 / 3]) if (Math.abs(m - v) < .008) m = v; show(); };
  $('stops').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; stop(); const me = run, from = m, to = +b.dataset.m, t0 = performance.now(), D = calm ? 1 : 900; const f = t => { if (me !== run) return; const u = Math.min(1, Math.max(0, (t - t0) / D)); m = from + (to - from) * u * u * (3 - 2 * u); show(); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  $('play').onclick = () => { if ($('play').getAttribute('aria-pressed') === 'true') { stop(); return; } stop(); const me = run; $('play').textContent = 'Stop'; $('play').setAttribute('aria-pressed', true);
    let f0 = Math.acos(1 - 2 * m), t0 = null; const f = t => { if (me !== run) return; if (t0 === null) t0 = t; m = (1 - Math.cos(f0 + (t - t0) / 3800)) / 2; show(); requestAnimationFrame(f); }; requestAnimationFrame(f); };
  show();
});

// ---- 5. the spectre ----
near('ghost', () => {
  const T = L.spectres(4).map(([M, odd]) => ({ p: L.SPEC.map(q => L.ap(M, q)), odd, a: ((Math.round(Math.atan2(M[3], M[0]) * 6 / Math.PI) + 24) % 12) >> 1 }));
  // look at the tile furthest from the rough edge: the edge is every side that belongs to one tile only
  const id = p => Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50), use = new Map(); for (const t of T) for (const p of t.p) { const k = id(p); use.set(k, [(use.get(k) || [0])[0] + 1, p]); }
  const lone = [...use.values()].filter(v => v[0] === 1).map(v => v[1]); let x = 0, y = 0, b = 0; for (const t of T) { const [X, Y] = t.p[0]; let d = 1e9; for (const q of lone) { const e = Math.hypot(q[0] - X, q[1] - Y); if (e < d) { d = e; if (d < b) break; } } if (d > b) { b = d; x = X; y = Y; } }
  let bend = 1, run = 0;
  const st = stage('ghost', (S, g) => { S.cx = x; S.cy = y;
    for (const t of T) { const q = t.p.map(p => [S.X(p[0]), S.Y(p[1])]); if (q.every(p => p[0] < 0 || p[0] > S.w || p[1] < 0 || p[1] > S.h)) continue;
      g.beginPath(); g.moveTo(...q[0]); for (let n = 0; n < 14; n++) { const a = q[n], b = q[(n + 1) % 14], X = b[0] - a[0], Y = b[1] - a[1], c = .5 * bend; g.bezierCurveTo(a[0] + X * .33 - Y * c, a[1] + Y * .33 + X * c, b[0] - X * .33 + Y * c, b[1] - Y * .33 - X * c, b[0], b[1]); }
      g.fillStyle = t.odd ? BACK : CARD[t.a]; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 1.4; g.stroke(); } });
  st.fit = () => { st.s = Math.max(15, st.w / 44); };
  $('bend').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('bend').querySelectorAll('button').forEach(z => z.setAttribute('aria-pressed', z === b)); const me = ++run, from = bend, to = +b.dataset.c, t0 = performance.now(), D = calm ? 1 : 700; const f = t => { if (me !== run) return; const u = Math.min(1, Math.max(0, (t - t0) / D)); bend = from + (to - from) * u; st.paint(); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
});
}
