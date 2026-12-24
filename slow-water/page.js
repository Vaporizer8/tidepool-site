'use strict';
{
const $ = id => document.getElementById(id), css = n => { const p = $('probe'); p.style.color = `var(--${n})`; return getComputedStyle(p).color; };
const small = matchMedia('(max-width:560px)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const land = new Land(240, 180, { seed: 6 }), cv = $('cv'), DT = 1e4;
let view = null, playing = !calm, rate = 14, tool = 'turn', picked = null, dirty = true, redraw = true, pending = null, visible = true;
let hist = [], prof = null, brush = null, hover = null;
try { view = new View(cv, land); } catch (e) { console.warn(e.message); $('say').textContent = 'The picture of the land needs WebGL 2, which this browser doesn’t offer. The charts still work.'; }

// ---------- one step, and what to remember of it ----------
function step() {
  if (brush) { land.push(brush.x, brush.y, 16, (tool === 'raise' ? 1 : -1) * 25); land.route(); }
  land.step(DT); hist.push([land.t, land.uplift * 1e3, land.wornRate * 1e3]); if (hist.length > 500) hist.shift();
  dirty = true;
  if (pending && land.t >= pending.at) { const p = pending; pending = null; p.go(); }
}
function follow() {
  // keep to the marked river while it lives; otherwise take the biggest one
  if (picked == null || land.rec[picked] === picked || land.area[picked] < 2e6) picked = null;
  const from = picked == null ? land.biggestMouth() : picked, path = land.river(from), km = new Float32Array(path.length);
  for (let k = 1; k < path.length; k++) km[k] = km[k - 1] + land.dist[path[k]] / 1000;
  prof = { path, km, h: path.map(i => land.water[i]), goal: land.goal(path), bed: path.map(i => land.bedAt(i % land.w, (i / land.w) | 0, land.h[i] - land.up[i])) };
  if (view) { view.path = path; view.mark = hover != null && path[hover] != null ? path[hover] : null; }
}
function age(t) { return t < 1e6 ? (t / 1e3).toLocaleString('en') + (t ? ',000' : '').replace(',000', ' thousand') + ' years' : (t / 1e6).toFixed(2) + ' million years'; }
function readouts() {
  const s = land.stats(); $('time').textContent = age(land.t);
  $('peak').textContent = `highest ${Math.round(s.peak).toLocaleString('en')} m, average ${Math.round(s.mean).toLocaleString('en')} m`;
}

// ---------- charts ----------
function frame(c) { const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.font = '12.5px "Work Sans",sans-serif'; g.lineJoin = 'round'; return { g, W, H }; }
function nice(m, n) { const s = m / n, p = 10 ** Math.floor(Math.log10(s)), f = s / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
let col = {}; function colours() { for (const n of ['ink', 'mute', 'line', 'acc', 'blue', 'card']) col[n] = css(n); }
const BED = ['#b89978', '#78787f', '#dbcc9e', '#9e8561', '#c26642', '#cca8a8'];
let px = null, topShown = 1000;
function drawProf() {
  const { g, W, H } = frame($('prof')), L = 56, R = 12, T = 12, B = 34, n = prof.path.length, X1 = Math.max(1, prof.km[n - 1]);
  const lo = Math.min(land.sea, 0), want = Math.max(200, ...prof.h, ...prof.goal.slice(0, Math.ceil(n * 0.98))) * 1.05; topShown += (want - topShown) * 0.2; const hi = topShown;
  const X = v => L + v / X1 * (W - L - R), Y = v => H - B - (v - lo) / (hi - lo) * (H - T - B); px = { X, n };
  g.lineWidth = 1; g.strokeStyle = col.line; g.fillStyle = col.mute; g.textAlign = 'right'; g.textBaseline = 'middle';
  const sy = nice(hi - lo, 4); for (let v = Math.ceil(lo / sy) * sy; v < hi; v += sy) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.fillText((v || 0).toLocaleString('en').replace('-', '−') + (v + sy >= hi ? ' m' : ''), L - 6, Y(v)); }
  g.textAlign = 'center'; const sx = nice(X1, W < 420 ? 4 : 7); for (let v = 0; v <= X1; v += sx) g.fillText(v + (v + sx > X1 ? ' km' : ''), X(v), H - 8);
  for (let k = 1; k < n; k++) { g.fillStyle = BED[prof.bed[k]]; g.fillRect(X(prof.km[k - 1]), H - B + 5, X(prof.km[k]) - X(prof.km[k - 1]) + 0.6, 6); }
  const line = (a, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); for (let k = 0; k < n; k++) g[k ? 'lineTo' : 'moveTo'](X(prof.km[k]), Y(Math.min(a[k], hi * 1.2))); g.stroke(); g.setLineDash([]); };
  g.save(); g.beginPath(); g.rect(L, 0, W - L, H - B + 2); g.clip(); line(prof.goal, col.mute, 1.5, [5, 4]); line(prof.h, col.blue, 2.5, []); g.restore();
  if (hover != null && hover < n) { const x = X(prof.km[hover]), y = Y(prof.h[hover]); g.strokeStyle = col.mute; g.lineWidth = 1; g.beginPath(); g.moveTo(x, T + 34); g.lineTo(x, H - B); g.stroke(); g.fillStyle = col.blue; g.strokeStyle = col.card; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
    const i = prof.path[hover], t = [`${prof.km[hover].toFixed(1)} km from the sea, ${Math.round(prof.h[hover])} m high (dashed: ${Math.round(prof.goal[hover])} m)`, `${Land.BEDS[prof.bed[hover]].name}, drains ${(land.area[i] / 1e6).toFixed(land.area[i] < 1e7 ? 1 : 0)} km², wearing ${(land.wear[i] * 1e3).toFixed(2)} mm a year`]; g.textAlign = 'left'; g.fillStyle = col.ink; const fits = Math.max(...t.map(s => g.measureText(s).width)) < W - L - 12;
    if (fits) t.forEach((s, k) => g.fillText(s, L + 8, T + 6 + k * 17)); else { g.font = '11px "Work Sans",sans-serif'; g.fillText(`${prof.km[hover].toFixed(1)} km, ${Math.round(prof.h[hover])} m, ${Land.BEDS[prof.bed[hover]].name}`, L + 8, T + 6); } }
}
let hx = null;
function drawHist() {
  const { g, W, H } = frame($('hist')), L = 34, R = 62, T = 12, B = 34, n = hist.length; if (!n) return;
  const t1 = hist[n - 1][0], t0 = Math.min(hist[0][0], t1 - 1e6) < 0 ? 0 : Math.min(hist[0][0], t1 - 1e6), tE = Math.max(t1, t0 + 1e6); let hi = 1.2; for (const h of hist) hi = Math.max(hi, h[1] * 1.15, Math.min(h[2], 6) * 1.1);
  const X = v => L + (v - t0) / (tE - t0) * (W - L - R), Y = v => H - B - v / hi * (H - T - B);
  g.lineWidth = 1; g.strokeStyle = col.line; g.fillStyle = col.mute; g.textAlign = 'right'; g.textBaseline = 'middle'; const sy = nice(hi, 4);
  for (let v = 0; v < hi; v += sy) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.fillText(+v.toFixed(2), L - 6, Y(v)); }
  g.textAlign = 'center'; const sx = nice((tE - t0) / 1e6, 3); let last = 0; for (let v = Math.ceil(t0 / 1e6 / sx) * sx; v <= tE / 1e6 + 1e-9; v += sx) last = v; for (let v = Math.ceil(t0 / 1e6 / sx) * sx; v <= last + 1e-9; v += sx) g.fillText(+v.toFixed(1) + (Math.abs(v - last) < 1e-6 ? ' million yr' : ''), X(v * 1e6), H - 12);
  const line = (k, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); hist.forEach((h, i) => g[i ? 'lineTo' : 'moveTo'](X(h[0]), Y(Math.min(h[k], hi)))); g.stroke(); };
  line(1, col.acc, 2); line(2, col.blue, 2.5);
  const a = hist[n - 1]; let ya = Y(a[1]), yb = Y(Math.min(a[2], hi)); if (Math.abs(ya - yb) < 16) { const m = (ya + yb) / 2, s = ya <= yb ? 1 : -1; ya = m - 8 * s; yb = m + 8 * s; }
  g.textAlign = 'left'; for (const [y, c, s] of [[ya, col.acc, 'lifting'], [yb, col.blue, 'wearing']]) { g.fillStyle = c; g.fillRect(W - R + 5, y - 1, 7, 3); g.fillStyle = col.ink; g.fillText(s, W - R + 15, y); }
  if (hx != null) { const k = Math.max(0, Math.min(n - 1, Math.round((t0 + (hx - L) / (W - L - R) * (tE - t0) - hist[0][0]) / DT))), h = hist[k]; g.strokeStyle = col.mute; g.lineWidth = 1; g.beginPath(); g.moveTo(X(h[0]), T); g.lineTo(X(h[0]), H - B); g.stroke(); g.fillStyle = col.ink; g.fillText(`${(h[0] / 1e6).toFixed(2)} million yr: up ${h[1].toFixed(1)}, worn ${h[2].toFixed(2)}`, L + 6, H - B - 10); }
}
$('prof').addEventListener('pointermove', e => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left; let b = 0, bd = 1e9; prof.km.forEach((v, k) => { const d = Math.abs(px.X(v) - x); if (d < bd) { bd = d; b = k; } }); hover = b; dirty = true; });
$('prof').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = null; dirty = true; } });
$('prof').addEventListener('keydown', e => { const d = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (!d) return; e.preventDefault(); hover = Math.max(0, Math.min(prof.path.length - 1, (hover ?? 0) + d)); dirty = true; });
$('hist').addEventListener('pointermove', e => { hx = e.clientX - e.currentTarget.getBoundingClientRect().left; dirty = true; });
$('hist').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hx = null; dirty = true; } });

// ---------- the loop ----------
let last = 0, owed = 0;
function show() { follow(); readouts(); if (view) view.upload(); drawProf(); drawHist(); dirty = false; redraw = true; }
function loop(now) {
  requestAnimationFrame(loop); if (!visible) { last = now; return; }
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (playing || pending || brush) { owed = Math.min(owed + dt * (pending ? 60 : rate), 4); const t = performance.now(); while (owed >= 1 && performance.now() - t < 28) { step(); owed--; } }
  if (dirty) show();
  if (redraw && view) { view.draw(); redraw = false; }
}
function size() { const r = cv.getBoundingClientRect(), k = Math.min(small ? 1.5 : 2, devicePixelRatio || 1); cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k); redraw = dirty = true; }
new ResizeObserver(size).observe(cv);
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(document.querySelector('main > .stage'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colours(); dirty = true; });
document.fonts && document.fonts.ready.then(() => { dirty = true; });

// ---------- hands on the block ----------
let grab = null;
const at = e => { const r = cv.getBoundingClientRect(); return view && view.hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
cv.addEventListener('pointerdown', e => { if (!view) return; cv.setPointerCapture(e.pointerId); if (tool !== 'turn') { brush = at(e); return; } grab = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, moved: 0 }; });
cv.addEventListener('pointermove', e => {
  if (!view) return; if (tool !== 'turn') { if (brush) brush = at(e) || brush; return; }
  if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.moved = Math.max(grab.moved, Math.hypot(dx, dy)); if (grab.moved < 5) return;
  view.yaw = grab.yaw - dx * 0.006; if (e.pointerType !== 'touch') view.pitch = Math.max(0.2, Math.min(1.5, grab.pitch + dy * 0.005)); redraw = true;
});
const drop = e => { if (grab && grab.moved < 5 && e.type === 'pointerup') { const p = at(e); if (p) { let b = p.i, a = 0; for (let y = Math.max(0, p.y - 3); y <= Math.min(land.d - 1, p.y + 3); y++) for (let x = Math.max(0, p.x - 3); x <= Math.min(land.w - 1, p.x + 3); x++) { const i = y * land.w + x; if (land.rec[i] !== i && land.area[i] > a) { a = land.area[i]; b = i; } } picked = b; dirty = true; } } grab = null; brush = null; };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
cv.addEventListener('wheel', e => { if (!view || !e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.004)); }, { passive: false });

// ---------- controls ----------
const press = (id, v) => { for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === String(v)); };
const group = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(id, b.dataset.v); f(b.dataset.v); });
const KEYS = { 2: [['#2a6bb8', 'wearing faster than it rises'], ['#dbd9d1', 'in balance'], ['#cc7d21', 'rising faster than it wears']], 3: [['#c47a4a', 'drains to the back'], ['#468092', 'drains to the front']] };
function setMode(m) { m = +m; press('mode', m); if (view) view.mode = m; dirty = true; keys(); }
function keys() { const m = view ? view.mode : 0; let k = KEYS[m] || []; if (m === 1) { const used = land.rock === 'one' ? [0] : land.rock === 'core' ? [0, 5] : [4, 2, 3, 1]; k = used.map(b => [BED[b], Land.BEDS[b].name + (Land.BEDS[b].k < 0.5 ? ' (wears slowly)' : Land.BEDS[b].k > 1.5 ? ' (wears fast)' : '')]); } $('key').innerHTML = k.map(([c, s]) => `<span><i style="background:${c}"></i>${s}</span>`).join(''); }
function setPlay(p) { playing = p; $('play').textContent = p ? 'Pause' : 'Play'; }
function setUp(v) { land.uplift = v / 1e3; $('up').value = v; $('upO').textContent = v ? `${(+v).toFixed(1)} mm a year` : 'none'; }
function setWet(e) { land.wet = 2 ** e; $('wet').value = e; $('wetO').textContent = +e === 0 ? 'normal' : `${land.wet.toFixed(2).replace(/\.?0+$/, '')} × normal`; }
function setSea(v) { land.sea = +v; $('sea').value = v; $('seaO').textContent = +v === 0 ? 'as at the start' : `${v > 0 ? '+' : '−'}${Math.abs(v)} m`; land.route(); dirty = true; }
function setWind(v) { land.wind = v; press('wind', v); land.route(); dirty = true; }
function restart(seed, rock) { if (rock) { land.rock = rock; press('rock', rock); } land.reset(seed); hist = []; picked = null; hover = null; brush = null; keys(); dirty = true; }
group('speed', v => { rate = +v; });
group('tool', v => { tool = v; cv.classList.toggle('brush', v !== 'turn'); $('say').textContent = v === 'turn' ? '' : `Hold down on the land to push it ${v === 'raise' ? 'up' : 'down'}. Time runs while you push. ${v === 'raise' ? 'Try it across a big river: can the river keep cutting, or does it pond up and find another way?' : 'Push hard enough and you get a lake, until its outlet cuts down and drains it.'}`; });
group('mode', setMode); group('wind', v => { cancel(); setWind(v); }); group('rock', v => { cancel(); restart(land.seed, v); });
const zoom = f => { if (view) { view.zoom = Math.max(0.8, Math.min(4, view.zoom * f)); redraw = true; } };
$('in').onclick = () => zoom(1.25); $('out').onclick = () => zoom(0.8);
$('play').onclick = () => { cancel(); setPlay(!playing); };
$('fresh').onclick = () => { cancel(); restart((Math.random() * 1e6) | 0); setPlay(true); };
$('up').oninput = e => { cancel(); setUp(+e.target.value); }; $('wet').oninput = e => { cancel(); setWet(+e.target.value); }; $('sea').oninput = e => { cancel(); setSea(+e.target.value); };
function cancel() { if (pending) { pending = null; $('say').textContent = ''; } }

// ---------- experiments ----------
const TRY = {
  lift: { mode: 2, go() { setUp(3); return 'Lifting is now 3 mm a year. Orange land hasn’t caught up yet. The pale part, where the rivers are steep enough again, starts at the coasts and climbs the valleys. The ridges stay orange longest. In the river chart, the solid line peels up towards the dashed one from the left.'; } },
  drop: { mode: 2, go() { setSea(-300); return 'The sea just fell 300 metres. Each river mouth now ends in a step, and the step is walking inland: that’s the blue. It moves fastest up the biggest rivers.'; } },
  wind: { mode: 3, go() { setWind('back'); setPlay(true); return 'All the rain now comes from behind. Brown land drains to the wet back coast, blue to the dry front. This one takes patience: over the next few million years the orange side takes land from the blue. Turn the block to compare the slopes.'; } },
  stop: { mode: 0, go() { setUp(0); return 'Nothing is lifting the land now. In the lands I timed, half a million years took away 60% of the average height, but only about a quarter of the highest peak. After two million years there was a low plain.'; } },
  fold: { mode: 1, rock: 'fold', at: 0, go() { return 'The beds were folded like a rug before this land came up. Look at the cut sides to see them. As the valleys deepen, the red sandstone is left standing as ridges.'; } },
};
document.querySelector('.tries').addEventListener('click', e => {
  const b = e.target.closest('[data-try]'); if (!b) return; const t = TRY[b.dataset.try];
  setUp(1); setWet(0); setWind('even'); setSea(0); const rock = t.rock || 'one', fresh = land.rock !== rock || t.at === 0 || land.t < 1e6 || land.t > 6e6 || hist.some(h => h[1] !== 1);
  if (fresh) restart(t.rock ? 8 : 6, rock); setMode(t.mode); setPlay(true);
  const at = t.at ?? Math.max(2.5e6, land.t + 5e5), go = () => { $('say').textContent = t.go(); dirty = true; };
  if (at === 0) { pending = null; go(); } else { $('say').textContent = 'Letting the land grow old first, up to about 2.5 million years…'; pending = { at, go }; }
  document.querySelector('.stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
});

colours(); setUp(1); setWet(0); setSea(0); keys(); setPlay(playing);
if (calm) for (let s = 0; s < 150; s++) step();
size(); requestAnimationFrame(loop);
window.slow = { land, step, show, get view() { return view; }, setMode, restart, setPlay, setUp, setWind, setSea };
}
