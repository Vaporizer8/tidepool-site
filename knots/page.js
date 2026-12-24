'use strict';
const K = Knot, L = RopeLib, $ = id => document.getElementById(id);
K.load(KNOT_TABLE);
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = n => { const e = $('probe'); e.style.color = `var(--${n})`; return getComputedStyle(e).color; };
let ink = {}; const theme = () => { for (const n of ['ink', 'mute', 'line', 'card', 'rope', 'edge', 'acc', 'free', 'k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'air']) ink[n] = css(n); };

// ---------- names ----------
const COMMON = { '0_1': 'a plain loop', '3_1': 'the trefoil', '4_1': 'the figure eight', '5_1': 'the five-pointed star knot', '5_2': 'the three-twist knot', '6_1': 'the stevedore', '7_1': 'the seven-pointed star knot', '7_4': 'the endless knot', granny: 'the granny', square: 'the square knot' };
const COUNT = [1, 0, 0, 1, 1, 2, 3, 7, 21, 49, 165, 552, 2176];
const FACT = {
  '3_1': 'The simplest knot there is.', '4_1': 'The only knot that needs four crossings. It is its own mirror image.',
  '6_1': 'Named after a dockers’ stopper knot, with its two ends joined.', '7_4': 'Redraw it squarely and it is the endless knot of Tibetan Buddhism.',
  granny: 'Two trefoils of the same hand on one rope.', square: 'Two trefoils of opposite hands on one rope. Close the ends of a reef knot and you get this.'
};
const sub = s => s.split('#').map(p => p.replace(/_(\d+)/, '<sub>$1</sub>')).join(' + ');
const label = s => s.split(' or ').map(n => n === '0_1' ? 'plain loop' : COMMON[n] ? COMMON[n].replace(/^(a|the) /, '') : sub(n)).join(' or ');
const crossOf = s => s === 'granny' || s === 'square' ? 6 : s.split('#').reduce((a, p) => a + parseInt(p), 0);
const kindColour = s => s === '0_1' ? 'free' : s === '3_1' ? 'k0' : s === '4_1' ? 'k1' : s.includes(' or ') || /^[789]|^1\d/.test(s) && !s.includes('#') ? 'k5' : s.includes('#') || s === 'granny' || s === 'square' ? 'k6' : s === '5_1' ? 'k2' : s === '5_2' ? 'k3' : 'k4';

// ---------- the drawing ----------
let pts = [], S = K.shadow([[0, 0], [1, 0], [0, 1]]), bits = 0, key = '0|1', id = null, cens = null, from = '', hot = -1;
const flat = $('flat'), paint = $('paint'), map = $('map');
function fit(cv) { const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h, s: Math.min(w, h) * .84 }; }
const toPx = (f, p) => [f.w / 2 + p[0] * f.s, f.h / 2 - p[1] * f.s];
// The curve cut into arcs, one from each underpass to the next, with a gap left at both ends
function arcPaths(f) {
  const N = pts.length, X = pts.map(p => toPx(f, p)); if (!S.n) return [{ i: 0, path: [...X, X[0]], whole: true }];
  const cum = [0]; for (let i = 0; i < N; i++) cum.push(cum[i] + Math.hypot(X[i][0] - X[(i + 1) % N][0], X[i][1] - X[(i + 1) % N][1])); const T = cum[N];
  const at = t => { const i = Math.floor(t); return cum[i] + (t - i) * (cum[i + 1] - cum[i]); };
  const pass = S.at.map((c, k) => at(S.a[c] === k ? S.ta[c] : S.tb[c])), m = pass.length, under = [];
  for (let k = 0; k < m; k++) if (!K.isOver(S, bits, k)) under.push(k);
  const gap = k => Math.min(13, .42 * Math.min(((pass[(k + 1) % m] - pass[k]) % T + T) % T || T, ((pass[k] - pass[(k + m - 1) % m]) % T + T) % T || T));
  const point = s => { s = ((s % T) + T) % T; let lo = 0, hi = N; while (hi - lo > 1) { const q = lo + hi >> 1; cum[q] <= s ? lo = q : hi = q; } const u = (s - cum[lo]) / (cum[lo + 1] - cum[lo] || 1), a = X[lo], b = X[(lo + 1) % N]; return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
  return under.map((k, j) => { const e = under[(j + 1) % under.length]; let a = pass[k] + gap(k), b = pass[e] - gap(e); if (b <= a - 1 || k === e) b += T; const n = Math.max(2, Math.ceil((b - a) / 3)); return { i: (j + 1) % under.length, path: Array.from({ length: n + 1 }, (_, q) => point(a + (b - a) * q / n)) }; });
}
const trace = (g, P) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
function drawFlat() {
  const f = fit(flat), g = f.g; g.lineJoin = 'round'; g.lineCap = 'butt';
  if (pen) { g.lineCap = 'round'; g.strokeStyle = ink.rope; g.lineWidth = 7; trace(g, pen); g.stroke(); return; }
  for (const a of arcPaths(f)) { trace(g, a.path); if (a.whole) g.closePath(); g.strokeStyle = ink.edge; g.lineWidth = 10; g.stroke(); g.strokeStyle = ink.rope; g.lineWidth = 7; g.stroke(); }
  if (hot >= 0 && hot < S.n) { const p = toPx(f, [S.x[hot], S.y[hot]]); g.beginPath(); g.arc(p[0], p[1], 20, 0, 7); g.strokeStyle = ink.acc; g.lineWidth = 2.5; g.stroke(); }
}
// Tidy a freehand line: even spacing, a little smoothing, fitted to the frame
function clean(P, N = 220) {
  let Q = L.resample(P.map(p => [p[0], p[1], 0]), N).map(p => [p[0], p[1]]);
  for (let r = 0; r < 5; r++) Q = Q.map((p, i) => [0, 1].map(k => .5 * p[k] + .25 * (Q[(i + 1) % N][k] + Q[(i + N - 1) % N][k])));
  return frame(Q);
}
function frame(Q) { const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), a = Math.min(...xs), b = Math.min(...ys), w = Math.max(...xs) - a, h = Math.max(...ys) - b, s = Math.max(w, h) || 1; return Q.map(p => [(p[0] - a - w / 2) / s, (p[1] - b - h / 2) / s]); }

function setDrawing(P, how, note) {                 // how: bits, or a function choosing them from the shadow
  const T = K.shadow(P);
  if (T.n > 24) { $('say').innerHTML = `That made ${T.n} crossings. I can handle 24, so try something looser.`; drawFlat(); return false; }
  pts = P; S = T; from = note || ''; hot = -1; cens = null; colours = []; setBits(typeof how === 'function' ? how(S) : how, note);
  return true;
}
let later = 0;
function setBits(b, note) {
  bits = b; from = note || ''; key = K.jones(S, bits); id = K.identify(S, bits, key); proof = null; colours = [];
  drawFlat(); layRope(); tell(); drawPaint();
  if (!cens && S.n <= 14 && S.n > 0) { $('mapSay').textContent = 'Counting…'; $('kinds').innerHTML = ''; clearTimeout(later); const was = S; later = setTimeout(() => { if (S !== was) return; cens = K.census(S); layMap(); drawMap(); tellMap(); }, 40); }
  else { drawMap(); tellMap(); }
}
let proof = null;                                    // what the rope found out after it settled
function tell() {
  const n = S.n, free = key === '0|1'; let h, t;
  if (free) {
    h = n ? 'Not a knot' : 'A plain loop';
    t = !n ? 'No crossings, no knot. Draw something that crosses itself.' : from === 'laid' ? 'You put each new stretch of rope on top of what was already there. Lift it off in the opposite order and nothing ever catches, so a drawing made this way is never knotted.' : from === 'trick' ? 'This one is a trap. Nothing in the drawing can be undone in one easy move, and still it is only a loop. Press “Let go”.' : `${n} crossing${n > 1 ? 's' : ''}, and all of it comes undone. Press “Let go” to watch.`;
  } else {
    const r = proof && proof.names.length ? proof : id, one = r.names.length === 1, a = r.names[0];
    if (one && r.proved) {
      h = COMMON[a] ? COMMON[a][0].toUpperCase() + COMMON[a].slice(1) : a.includes('#') ? 'Two knots on one rope'.replace('Two', a.split('#').length > 2 ? 'Three' : 'Two') : 'Knot ' + sub(a);
      if (a === '3_1') h = `The ${key === '1|1,0,1,-1' ? 'right' : 'left'}-handed trefoil`;
      const c = crossOf(a);
      t = `Really knotted: no amount of pulling will free it. ${COMMON[a] && !['granny', 'square'].includes(a) ? 'In the tables it’s ' + sub(a) + '. ' : a.includes('#') ? 'It’s ' + sub(a) + '. ' : ''}${FACT[a] || (a.includes('#') || ['granny', 'square'].includes(a) ? '' : `One of the ${COUNT[c].toLocaleString('en')} knots that need ${c} crossings.`)} ${c < n ? `You drew ${n} crossings, and ${c} would do.` : `It can’t be drawn with fewer than ${c} crossings.`}`;
      if (proof) t += ` (The rope settled it, by shaking down to ${proof.n} crossings.)`;
    } else if (r.names.length) {
      h = 'Knotted'; t = `Really knotted. ${n <= 12 ? 'It’s ' + r.names.map(sub).join(' or ') + '. My two fingerprints can’t tell those apart' : 'Its fingerprint matches ' + r.names.slice(0, 3).map(sub).join(' or ') + ', but with more than 12 crossings that isn’t proof'}. Let go of the rope: with fewer crossings I may be able to say.`;
    } else { h = 'Knotted'; t = 'Really knotted, but not in my book, which stops at 12 crossings. Let go of the rope and it may shake down to something I know.'; }
  }
  $('name').innerHTML = h; $('say').innerHTML = t;
  const w = K.writhe(S, bits), d = K.det(key);
  $('facts').innerHTML = `<span><b>${n}</b> crossings drawn</span><span>Jones polynomial <b>${poly(key)}</b></span><span>determinant <b>${d}</b></span>`;
}
const poly = k => { const [lo, cs] = k.split('|'); let s = ''; cs.split(',').forEach((c, i) => { c = +c; const e = +lo + i; if (!c) return; const a = Math.abs(c), v = e ? 't' + (e === 1 ? '' : `<sup>${String(e).replace('-', '−')}</sup>`) : ''; s += (s ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : '') + (a === 1 && v ? '' : a) + v; }); return s; };

// drawing with a finger, tapping crossings
let pen = null, down = null;
const spot = e => { const r = flat.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const near = (p, R = 24) => { const f = { w: flat.clientWidth, h: flat.clientHeight, s: Math.min(flat.clientWidth, flat.clientHeight) * .84 }; let b = -1, d = R; for (let i = 0; i < S.n; i++) { const q = toPx(f, [S.x[i], S.y[i]]), r = Math.hypot(q[0] - p[0], q[1] - p[1]); if (r < d) { d = r; b = i; } } return b; };
flat.onpointerdown = e => { down = spot(e); flat.setPointerCapture(e.pointerId); };
flat.onpointermove = e => {
  const p = spot(e);
  if (!down) { const h = e.pointerType === 'mouse' ? near(p) : -1; if (h !== hot) { hot = h; flat.style.cursor = h < 0 ? 'crosshair' : 'pointer'; drawFlat(); } return; }
  if (!pen && Math.hypot(p[0] - down[0], p[1] - down[1]) > 9) { pen = [down]; stopRope(); }
  if (pen) { for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const s = spot(q), l = pen[pen.length - 1]; if (Math.hypot(s[0] - l[0], s[1] - l[1]) > 2) pen.push(s); } drawFlat(); }
};
flat.onpointerup = flat.onpointercancel = e => {
  const p = spot(e), was = down; down = null;
  if (pen) { const P = pen; pen = null; let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (P.length < 8 || len < 120) { drawFlat(); return; } press(null); setDrawing(clean(P.map(q => [q[0], -q[1]])), K.woven); return; }
  if (!was) return; const i = near(p, 30); if (i >= 0) { press(null); setBits(bits ^ 1 << i); }
};
flat.onpointerleave = () => { if (hot >= 0 && !down) { hot = -1; drawFlat(); } };
flat.onkeydown = e => { if (!S.n) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { hot = (hot + (e.key === 'ArrowRight' ? 1 : S.n - 1) + (hot < 0 && e.key === 'ArrowLeft' ? 1 : 0)) % S.n; drawFlat(); e.preventDefault(); } if ((e.key === ' ' || e.key === 'Enter') && hot >= 0) { const h = hot; setBits(bits ^ 1 << h); hot = h; drawFlat(); e.preventDefault(); } };
function press(name) { document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === name)); }
function preset(name) { const p = KNOT_PRESETS[name], P = []; for (let i = 0; i < p.P.length; i += 2) P.push([p.P[i], p.P[i + 1]]); press(name); setDrawing(P, p.bits, name); }
function scribble() {                                // the most legible of a good number of random loops
  let best = null, score = 0;
  for (let q = 0; q < 900; q++) { const c = []; for (let k = 1; k <= 6; k++) c.push([k, ...[0, 0, 0, 0].map(() => (Math.random() - .5) / k ** .6)]);
    const F = frame(Array.from({ length: 150 }, (_, i) => { const t = i / 150 * 2 * Math.PI; let x = 0, y = 0; for (const [k, a, b, p, r] of c) { x += a * Math.cos(k * t) + b * Math.sin(k * t); y += p * Math.cos(k * t) + r * Math.sin(k * t); } return [x, y]; })), T = K.shadow(F);
    if (T.n < 6 || T.n > 11 || Math.max(...F.map(p => p[0])) < .33 || Math.max(...F.map(p => p[1])) < .33) continue;
    const dir = t => { const i = Math.floor(t), a = F[i], b = F[(i + 1) % 150], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; let g = 1;
    for (let a = 0; a < T.n; a++) { const u = dir(T.ta[a]), v = dir(T.tb[a]); g = Math.min(g, Math.abs(u[0] * v[1] - u[1] * v[0]) * .16); for (let b = 0; b < a; b++) g = Math.min(g, Math.hypot(T.x[a] - T.x[b], T.y[a] - T.y[b])); }
    if (g > score) { score = g; best = F; } if (score > .1) break; }
  if (best) { press('scribble'); setDrawing(clean(best), K.chance); }
}
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => b.dataset.p === 'scribble' ? scribble() : preset(b.dataset.p));
$('woven').onclick = () => { press(null); setBits(K.woven(S)); }; $('laid').onclick = () => { press(null); setBits(K.laid(S), 'laid'); }; $('toss').onclick = () => { press(null); setBits(K.chance(S)); };

// ---------- the rope ----------
const tube = new Tube($('rope')); let rope = null, going = false, R3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], goal = null, held = false, rad = .02, zoom = 1, seen = true, dirty = true, shakes = 0, white = 0, round = 0;
function layRope() {
  stopRope(); const old = S.n ? L.fromDrawing(pts, S, bits, key, 1) : new L.Rope(L.resample(pts.map(p => [...p, 0]), 160), 3); rope = old;
  R3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; goal = null; held = false; shakes = 0; white = 0; round = 0;
  if (!rope) { ropeSay('Two crossings sit almost on top of each other, so I can’t lay a rope there. Draw it a little looser.'); $('go').disabled = true; tube.rings = 0; dirty = true; kick(); return; }
  $('go').disabled = false; rad = tubeRadius(); zoom = fitZoom(); tube.shape(rope.x, rope.N, rad); dirty = true; ropeSay('The rope, as you drew it. Drag to turn it.'); $('go').textContent = 'Let go'; kick();
}
const tubeRadius = () => Math.max(.006, Math.min(.05, rope.room * .46));
const fitZoom = () => { let r = 0; for (let i = 0; i < 3 * rope.N; i += 3) r = Math.max(r, rope.x[i] ** 2 + rope.x[i + 1] ** 2 + rope.x[i + 2] ** 2); return .88 / (Math.sqrt(r) + .04); };
const ropeSay = t => $('ropeSay').innerHTML = t;
function stopRope() { going = false; $('go').textContent = 'Let go'; }
$('go').onclick = () => { if (!rope) return; if (going) { stopRope(); return; } if (rope.settled || done()) { layRope(); } going = true; $('go').textContent = 'Hold it'; ropeSay('Every bit of rope pushes away from every other bit. It never passes through itself.'); kick(); };
$('shake').onclick = () => { if (!rope) return; rope.shake(); shakes++; round = 0; going = true; $('go').textContent = 'Hold it'; ropeSay('Shaking…'); kick(); };
$('copy').onclick = () => { if (!rope) return; const q = [...Array(rope.N).keys()].map(i => R3.map(r => r[0] * rope.x[3 * i] + r[1] * rope.x[3 * i + 1] + r[2] * rope.x[3 * i + 2])); const xy = frame(q), v = L.view(q.map((p, i) => [...xy[i], p[2]])); press(null); setDrawing(xy, v.bits); };
const done = () => rope && rope.E < 1.003;
function finish() {
  stopRope(); const free = done(), v = L.bestView(rope.points(), 400);
  if (!held) goal = v.r;
  if (free) ropeSay(`A round loop${S.n ? `, after ${shakes ? shakes + (shakes > 1 ? ' shakes' : ' shake') : 'no shaking at all'}. It was never knotted` : ''}.`);
  else if (key === '0|1') ropeSay('It’s stuck, though I know it isn’t knotted. Try “Shake”.');
  else {
    if (v.S.n <= 12 && (!id.proved || S.n > 12)) { const k = K.jones(v.S, v.bits), r = K.identify(v.S, v.bits, k); if (r.proved) { proof = { ...r, n: v.S.n }; tell(); } }
    const best = proof || id, c = best.names.length === 1 && best.proved ? crossOf(best.names[0]) : 0;
    ropeSay(`This is as loose as it gets by itself: ${v.S.n} crossings from the best side.` + (c && v.S.n > c ? ` It could do ${c}, so give it a shake.` : c ? ' It can’t have fewer.' : ''));
  }
}
let raf = 0, last = 0;
const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
function tick(now) {
  raf = 0; const dt = Math.min(60, now - last || 16); last = now; if (!seen) return; let again = false;
  if (going && rope) {
    const t = performance.now(); let n = 0; while (n < 5 && performance.now() - t < 11) { rope.step(); n++; if (done()) round++; if (round > 90 || rope.settled || rope.steps > 2400) { finish(); break; } }
    dirty = again = true;
  }
  if (rope) { const tr = tubeRadius(), tz = fitZoom(), w = done() ? 1 : 0; if (Math.abs(tr - rad) > 1e-4 || Math.abs(tz - zoom) > 1e-3 || Math.abs(w - white) > .01) { rad = Math.min(tr, rad + (tr - rad) * .08); zoom += (tz - zoom) * .06; white += (w - white) * .05; dirty = again = true; } }
  if (goal && !held) { let e = 0; R3 = ortho(R3.map((r, i) => r.map((v, k) => { const d = goal[i][k] - v; e += d * d; return v + d * .05; }))); if (e < 1e-4) { R3 = goal; goal = null; } dirty = again = true; }
  if (dirty && tube.gl) { if (rope) tube.shape(rope.x, rope.N, rad); tube.draw(R3, zoom, white, matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark'); dirty = false; }
  if (again || going) kick();
}
function ortho(R) { const n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, a = n(R[0]); let b = R[1], d = b[0] * a[0] + b[1] * a[1] + b[2] * a[2]; b = n(b.map((v, i) => v - d * a[i])); return [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]]; }
function turn(dx, dy) { const c = Math.cos(dx), s = Math.sin(dx), d = Math.cos(dy), e = Math.sin(dy), [x, y, z] = R3; const x2 = x.map((v, i) => c * v + s * z[i]), z2 = z.map((v, i) => c * v - s * x[i]); R3 = ortho([x2, y.map((v, i) => d * v - e * z2[i]), null].map(v => v || z2)); held = true; goal = null; dirty = true; kick(); }
{ const cv = $('rope'); let p = null; cv.onpointerdown = e => { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (!p) return; turn((e.clientX - p[0]) * .01, (e.clientY - p[1]) * .01); p = [e.clientX, e.clientY]; }; cv.onpointerup = cv.onpointercancel = () => p = null;
  cv.onkeydown = e => { const m = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] }[e.key]; if (m) { turn(...m); e.preventDefault(); } }; }
new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (seen) { dirty = true; kick(); } }).observe($('rope'));

// ---------- the map of all choices ----------
const gray = i => i ^ i >> 1; let rows = 1, cols = 1, cell = 1, img = null, over = -1;
function layMap() {                                   // neighbours on the map differ in one crossing, also across the edges
  const n = S.n, a = Math.ceil(n / 2); cols = 2 ** a; rows = 2 ** (n - a);
  img = document.createElement('canvas'); img.width = cols; img.height = rows;
}
const bitsAt = (x, y) => gray(x) | gray(y) << Math.ceil(S.n / 2);
function whereIs(b) { const a = Math.ceil(S.n / 2), inv = g => { let v = 0; for (; g; g >>= 1) v ^= g; return v; }; return [inv(b & cols - 1), inv(b >> a)]; }
function drawMap() {
  const f = fit(map), g = f.g; if (!cens || S.n < 1 || S.n > 14) { map.style.height = '60px'; return; }
  const w = map.clientWidth; map.style.height = (w * rows / cols) + 'px'; const F = fit(map), s = w / cols; cell = s; const c = {};
  cens.kinds.forEach((k, i) => c[i] = ink[kindColour(k.label)]);
  const gap = s > 7 ? 1.5 : 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { F.g.fillStyle = c[cens.id[bitsAt(x, y)]]; F.g.fillRect(x * s, y * s, s - gap + (gap ? 0 : .3), s - gap + (gap ? 0 : .3)); }
  const mark = (b, col) => { const [x, y] = whereIs(b), r = Math.max(5, s * .5 + 1), X = (x + .5) * s, Y = (y + .5) * s; F.g.beginPath(); F.g.arc(X, Y, r, 0, 7); F.g.lineWidth = 5; F.g.strokeStyle = ink.card; F.g.stroke(); F.g.lineWidth = 2.5; F.g.strokeStyle = col; F.g.stroke(); };
  mark(bits, ink.ink); if (over >= 0) mark(over, ink.acc);
}
function tellMap() {
  if (S.n > 14) { $('mapSay').textContent = `With ${S.n} crossings there are ${(2 ** S.n).toLocaleString('en')} ways. The map stops at 14 crossings.`; $('kinds').innerHTML = ''; $('hop').hidden = true; return; }
  if (!S.n) { $('mapSay').textContent = 'Nothing crosses, so there is nothing to choose.'; $('kinds').innerHTML = ''; $('hop').hidden = true; return; }
  if (!cens) return; const M = cens.id.length, l = cens.kinds.map((k, i) => ({ ...k, i })).sort((a, b) => b.count - a.count), f = l.find(k => k.label === '0_1');
  $('mapSay').innerHTML = `${S.n} crossings can be chosen in <b>${M.toLocaleString('en')}</b> ways. <b>${pct(f.count / M)}</b> of them come undone.`;
  const here = cens.id[bits], top = l.slice(0, 9); if (!top.some(k => k.i === here)) top[8] = l.find(k => k.i === here); const rest = l.length - top.length;
  $('kinds').innerHTML = top.map(k => `<button data-k="${k.i}" aria-pressed="${k.i === here}"><i style="background:${ink[kindColour(k.label)]}"></i><span>${label(k.label)}</span><em>${k.count.toLocaleString('en')}</em></button>`).join('') + (rest > 0 ? `<p class="note">and ${rest} other kind${rest > 1 ? 's' : ''}</p>` : '');
  const d = cens.dist[bits]; $('hop').hidden = false; $('hopSay').innerHTML = d ? `Switch <b>${d}</b> crossing${d > 1 ? 's' : ''} in this drawing and it’s free.` : 'This one is free already.'; $('free').hidden = !d;
}
const pct = v => v >= .995 && v < 1 ? 'over 99%' : v < .01 ? 'under 1%' : Math.round(v * 100) + '%';
$('kinds').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; let best = -1, d = 99; const pop = v => { let c = 0; for (; v; v &= v - 1) c++; return c; }; cens.id.forEach((v, s) => { if (v === k) { const q = pop(s ^ bits); if (q < d && q > 0) { d = q; best = s; } } }); if (best >= 0) { press(null); setBits(best); } };
$('free').onclick = () => { if (!cens) return; let b = bits; while (cens.dist[b] > 0) for (let i = 0; i < S.n; i++) if (cens.dist[b ^ 1 << i] < cens.dist[b]) { b ^= 1 << i; break; } press(null); setBits(b); };
const cellAt = e => { const r = map.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / cell), y = Math.floor((e.clientY - r.top) / cell); return cens && x >= 0 && y >= 0 && x < cols && y < rows ? bitsAt(x, y) : -1; };
map.onpointermove = e => { const b = cellAt(e); if (b === over) return; over = b; drawMap(); $('tip').innerHTML = b >= 0 ? label(cens.kinds[cens.id[b]].label) : '&nbsp;'; };
map.onpointerleave = () => { over = -1; $('tip').innerHTML = '&nbsp;'; drawMap(); };
map.onclick = e => { const b = cellAt(e); if (b >= 0) { press(null); setBits(b); } };

// ---------- three colours ----------
let colours = [], mod = 3, brush = 0; const PAL = ['k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
function drawPaint() {
  const f = fit(paint), g = f.g; g.lineJoin = 'round'; g.lineCap = 'butt'; const A = K.arcs(S, bits); if (colours.length !== A.count) colours = Array(A.count).fill(-1);
  for (const a of arcPaths(f)) { trace(g, a.path); const c = colours[a.i]; g.strokeStyle = c < 0 ? ink.mute : ink[PAL[c]]; g.globalAlpha = c < 0 ? .45 : 1; g.lineWidth = c < 0 ? 6 : 9; g.stroke(); g.globalAlpha = 1; if (mod > 3 && c >= 0) { const p = a.path[a.path.length >> 1]; g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.fillStyle = ink.card; g.fill(); g.fillStyle = ink.ink; g.font = '600 14px "Work Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c, p[0], p[1] + 1); } }
  let bad = 0, open = 0; A.rows.forEach((r, i) => { const [o, a, b] = [colours[r.over], colours[r.from], colours[r.to]]; if (o < 0 || a < 0 || b < 0) { open++; return; } if ((2 * o - a - b) % mod) { bad++; const p = toPx(f, [S.x[i], S.y[i]]); g.beginPath(); g.arc(p[0], p[1], 19, 0, 7); g.strokeStyle = ink.ink; g.lineWidth = 2.5; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); } });
  const used = new Set(colours).size; let t;
  if (!S.n) t = 'One loop, one colour. There’s no second colour to use.'; else if (bad) t = `${bad} crossing${bad > 1 ? 's break' : ' breaks'} the rule (dashed ring).`; else if (open) t = 'Tap a stretch of rope to paint it.'; else if (used < 2) t = 'The rule holds, but with one colour it always does. Use at least two.'; else t = `<b>It works, so this rope is knotted.</b> A plain loop can never do this.`;
  $('paintSay').innerHTML = t; $('dyes').innerHTML = Array.from({ length: mod }, (_, i) => `<button class="dye" data-c="${i}" aria-pressed="${i === brush}" aria-label="Colour ${i}" style="background:${ink[PAL[i]]}">${mod > 3 ? i : ''}</button>`).join('');
}
paint.onclick = e => { const r = paint.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = -1, d = 28; for (const a of arcPaths({ w: paint.clientWidth, h: paint.clientHeight, s: Math.min(paint.clientWidth, paint.clientHeight) * .84 })) for (const p of a.path) { const q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; b = a.i; } } if (b >= 0) { colours[b] = colours[b] === brush ? -1 : brush; drawPaint(); } };
$('dyes').onclick = e => { const b = e.target.closest('button'); if (b) { brush = +b.dataset.c; drawPaint(); } };
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mod = +b.dataset.m; brush = 0; colours = []; document.querySelectorAll('[data-m]').forEach(c => c.setAttribute('aria-pressed', c === b)); $('rule').innerHTML = mod === 3 ? 'At every crossing, the three strands that meet must be <b>all the same colour or all different</b>.' : `Colours are numbers from 0 to ${mod - 1}, on a clock with ${mod} hours. At every crossing, the rope on top must be <b>halfway</b> between the two ends below: twice the top equals their sum.`; drawPaint(); });
$('solve').onclick = () => { const c = K.colour(S, bits, mod), d = K.det(key); if (c) { colours = c; drawPaint(); return; } colours = []; drawPaint(); const p = K.smallPrime(d); $('paintSay').innerHTML = key === '0|1' ? 'It can’t be done. This is a plain loop, and those never can.' : `It can’t be done with ${mod}. The determinant is ${d}, and ${mod} doesn’t divide it.${p > 7 ? ` It would take ${p} colours.` : p ? ` Try ${p}.` : ' No number of colours will work here, though the knot is real.'}`; };
$('wipe').onclick = () => { colours = []; drawPaint(); };

// ---------- the scribble count ----------
{ // from scribbles.js, seeds 1 and 2: 300 random curves for each number of crossings, every choice of crossings counted
  const D = [[3, .933, .067, 0], [4, .876, .113, .011], [5, .838, .141, .016], [6, .767, .181, .032], [7, .694, .204, .052], [8, .638, .220, .062], [9, .594, .241, .058], [10, .533, .241, .072], [11, .488, .235, .076], [12, .447, .230, .080], [13, .397, .226, .080], [14, .364, .216, .079]];
  const X = n => 44 + (n - 3) / 11 * 470, Y = v => 236 - v * 212, names = [['Comes undone', 'free'], ['Trefoil', 'k0'], ['Figure eight', 'k1'], ['Any other knot', 'k5']];
  let s = ''; for (const v of [0, .25, .5, .75, 1]) s += `<path d="M44 ${Y(v)}H514" stroke="var(--line)"/><text x="38" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
  D.forEach(([n]) => { s += `<text x="${X(n)}" y="256" text-anchor="middle">${n}</text>`; }); s += '<text x="279" y="276" text-anchor="middle">crossings in the scribble</text>';
  const st = D.map(([n, a, b, c]) => [n, 0, a, a + b, a + b + c, 1]);
  names.forEach(([, c], k) => { s += `<path d="M${st.map(d => X(d[0]) + ' ' + Y(d[k + 1])).join('L')}L${st.slice().reverse().map(d => X(d[0]) + ' ' + Y(d[k + 2])).join('L')}Z" fill="var(--${c})" stroke="var(--card)" stroke-width="2"/>`; });
  [.18, .47, .62, .82].forEach((v, k) => { const y = Y(v); s += `<rect x="522" y="${y - 9}" width="12" height="12" rx="3" fill="var(--${names[k][1]})" stroke="var(--line)"/><text x="540" y="${y + 2}" style="fill:var(--ink)">${names[k][0]}</text>`; });
  s += '<path id="cur" stroke="var(--ink)" stroke-width="1.5" d=""/><rect id="hit" x="30" y="16" width="500" height="250" fill="transparent"/>'; const sv = $('chart'); sv.innerHTML = s;
  const base = $('chartTip').innerHTML, show = e => { const r = sv.getBoundingClientRect(), n = Math.max(3, Math.min(14, Math.round(3 + ((e.clientX - r.left) / r.width * 640 - 44) / 470 * 11))), d = D[n - 3]; $('cur').setAttribute('d', `M${X(n)} 24V236`); $('chartTip').textContent = `${n} crossings: ${(d[1] * 100).toFixed(0)}% come undone, ${(d[2] * 100).toFixed(0)}% trefoil, ${(d[3] * 100).toFixed(0)}% figure eight, ${((1 - d[1] - d[2] - d[3]) * 100).toFixed(0)}% something else.`; };
  sv.onpointermove = sv.onpointerdown = show; sv.onpointerleave = () => { $('cur').setAttribute('d', ''); $('chartTip').innerHTML = base; };
  $('rows').innerHTML = D.map(d => `<tr><td>${d[0]}</td>${[d[1], d[2], d[3], 1 - d[1] - d[2] - d[3]].map(v => `<td>${(v * 100).toFixed(1)}%</td>`).join('')}</tr>`).join('');
}
const redraw = () => { theme(); drawFlat(); drawMap(); tellMap(); drawPaint(); dirty = true; kick(); };
addEventListener('resize', redraw); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw); new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
theme(); preset('trick'); kick();
if (!calmMotion) setTimeout(() => { if (from === 'trick' && !going && seen) $('go').click(); }, 1600);
