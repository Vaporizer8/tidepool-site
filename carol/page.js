// Old news: the player, the sheet music that follows it, and the two charts.
(() => {
'use strict';
const S = window.CAROL, Y = window.CAROL_SYNTH, E = window.CAROL_ENGRAVE, G = window.CAROL_GLYPHS;
const $ = id => document.getElementById(id), probe = document.createElement('span');
probe.hidden = true; document.body.append(probe);
const css = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }; // canvas can't read light-dark() itself
const built = S.MOVES.map(S.build);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const totalSecs = S.MOVES.reduce((a, m, i) => a + built[i].secs + m.gap, 0);
$('total').textContent = fmt(totalSecs);

// ---- list of movements
let cur = 0, pos = 0, playing = false; // pos in eighths
S.MOVES.forEach((m, i) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.innerHTML = `<span>${m.name}</span><small>${fmt(built[i].secs)}</small><i></i>`;
  b.addEventListener('click', () => { const was = playing; stop(); show(i); pos = 0; if (was) start(); else paint(); });
  li.append(b); $('moves').append(li);
});
const tabs = [...$('moves').querySelectorAll('button')], fills = tabs.map(b => b.querySelector('i'));

// ---- the sheet
const sheet = $('sheet'); let page = null, els = new Map(), lit = new Set(), ph = null, sysNow = -1, evOf = [];
function show(i) {
  cur = i; const m = S.MOVES[i];
  $('name').textContent = m.name; $('when').textContent = m.when[0].toUpperCase() + m.when.slice(1); $('why').textContent = m.why;
  tabs.forEach((b, k) => b.setAttribute('aria-current', k === i));
  layout();
}
function layout() {
  const w = sheet.clientWidth; if (!w) return;
  page = E.engrave(S.MOVES[cur], G, w, w < 520 ? 6.2 : 7.2);
  sheet.innerHTML = page.svg; sheet.scrollTop = 0; sysNow = -1; lit = new Set(); els = new Map();
  sheet.querySelectorAll('.n').forEach(e => els.set(+e.dataset.i, e)); ph = sheet.querySelector('.ph');
  paint();
}
function paint() {
  if (!page) return;
  const b = built[cur], u = Math.min(pos, b.total - 1e-3);
  let si = page.systems.findIndex(s => u < s.to); if (si < 0) si = page.systems.length - 1;
  const s = page.systems[si]; let x = s.pts[0][1];
  for (let i = 0; i + 1 < s.pts.length; i++) if (u >= s.pts[i][0]) { const [a, xa] = s.pts[i], [c, xc] = s.pts[i + 1]; x = xa + (xc - xa) * Math.min(1, (u - a) / (c - a)); }
  ph.setAttribute('d', `M${x.toFixed(2)} ${s.y.toFixed(2)}v${s.h.toFixed(2)}`);
  const on = new Set();
  if (playing || pos > 0) for (const e of b.events) { if (e.t > u) break; if (u < e.t + e.dur) e.ids.forEach(i => on.add(i)); }
  lit.forEach(i => { if (!on.has(i)) els.get(i)?.classList.remove('on'); });
  on.forEach(i => { if (!lit.has(i)) els.get(i)?.classList.add('on'); }); lit = on;
  if (si !== sysNow) { sysNow = si;
    const top = s.cy * page.scale, bot = (s.y + s.h) * page.scale + 10;
    if (top < sheet.scrollTop || bot > sheet.scrollTop + sheet.clientHeight) sheet.scrollTo({ top: Math.max(0, top - 6), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  fills.forEach((f, i) => { f.style.transform = `scaleX(${i === cur ? Math.min(1, b.secAt(pos) / b.secs) : 0})`; });
  $('clock').textContent = `${fmt(b.secAt(Math.min(pos, b.total)))} / ${fmt(b.secs)}`;
}
sheet.addEventListener('click', e => {
  const svg = sheet.querySelector('svg'), r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / page.scale, y = (e.clientY - r.top) / page.scale;
  let s = page.systems[0]; page.systems.forEach(q => { if (y > q.y - 1) s = q; });
  let u = s.pts[0][0]; s.pts.slice(0, -1).forEach(([t, px]) => { if (px <= x + 1) u = t; });
  const was = playing; if (was) stop(); pos = u; if (was) start(); else paint();
});

// ---- sound
let ctx = null, syn = null, t0 = 0, queue = [], qi = 0, live = [], timer = 0;
function ensure() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); syn = Y.makeSynth(ctx); } ctx.resume(); }
const listFor = i => built[i].events.concat(built[i].drums).sort((a, b) => a.t - b.t);
function open(now) { const g = syn.master.gain; g.cancelScheduledValues(now); g.setValueAtTime(0.8, now); }
function hush() {
  if (!ctx) return; const n = ctx.currentTime, g = syn.master.gain; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(0, n + 0.06);
  live.forEach(x => { try { x.stop(n + 0.08); } catch (e) {} }); live = [];
}
function start() {
  ensure(); stopPair(); const lead = 0.15; open(ctx.currentTime + 0.1);
  if (pos >= built[cur].total) pos = 0;
  t0 = ctx.currentTime + lead - built[cur].secAt(pos); queue = listFor(cur); qi = queue.findIndex(e => e.t >= pos - 1e-6); if (qi < 0) qi = queue.length;
  playing = true; $('play').textContent = '❚❚ Pause'; clearInterval(timer); timer = setInterval(pump, 40); pump(); requestAnimationFrame(frame);
}
function stop() { if (!playing) return; playing = false; clearInterval(timer); hush(); $('play').textContent = '▶ Play'; paint(); }
function pump() {
  const b = built[cur], now = ctx.currentTime;
  while (qi < queue.length) { const e = queue[qi], at = t0 + b.secAt(e.t); if (at > now + 0.4) break; if (at > now - 0.1) live.push(...syn.note(e.inst, e.midi, Math.max(at, now), b.secAt(e.t + e.dur) - b.secAt(e.t), e.gain)); qi++; }
  live = live.filter(n => !n._done);
  if (now - t0 > b.secs + S.MOVES[cur].gap) {
    if (cur + 1 < S.MOVES.length) { show(cur + 1); pos = 0; t0 = now + 0.1; queue = listFor(cur); qi = 0; }
    else { playing = false; clearInterval(timer); $('play').textContent = '▶ Play'; show(0); pos = 0; paint(); }
  }
}
function frame() { if (!playing) return; const s = ctx.currentTime - t0, b = built[cur]; pos = s <= 0 ? pos : s >= b.secs ? b.total : b.unitAt(s); paint(); requestAnimationFrame(frame); }
$('play').addEventListener('click', () => playing ? stop() : start());
$('next').addEventListener('click', () => { const was = playing; stop(); show((cur + 1) % S.MOVES.length); pos = 0; if (was) start(); else paint(); });
document.addEventListener('keydown', e => { if (e.key === ' ' && (e.target === document.body || e.target === sheet)) { e.preventDefault(); playing ? stop() : start(); } });

// ---- the whole piece into a file
function renderAll(only) {
  const sr = 44100, pick = only === undefined ? S.MOVES.map((_, i) => i) : [only], len = pick.reduce((a, i) => a + built[i].secs + S.MOVES[i].gap, 0) + 2;
  const oc = new OfflineAudioContext(2, Math.ceil(len * sr), sr), sy = Y.makeSynth(oc); let at = 0.1;
  pick.forEach(i => { const b = built[i]; listFor(i).forEach(e => sy.note(e.inst, e.midi, at + b.secAt(e.t), b.secAt(e.t + e.dur) - b.secAt(e.t), e.gain)); at += b.secs + S.MOVES[i].gap; });
  return oc.startRendering();
}
function toWav(buf) {
  const n = buf.length, dv = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, buf.sampleRate, true);
  dv.setUint32(28, buf.sampleRate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1); for (let i = 0, o = 44; i < n; i++) for (const c of [L, R]) { dv.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true); o += 2; }
  return new Blob([dv], { type: 'audio/wav' });
}
$('wav').addEventListener('click', async e => {
  const b = e.currentTarget; b.disabled = true; b.textContent = 'Rendering…';
  try { const url = URL.createObjectURL(toWav(await renderAll())), a = document.createElement('a'); a.href = url; a.download = 'old-news.wav'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4); }
  finally { b.disabled = false; b.textContent = 'Save as WAV'; }
});

// ---- charts
function fitCanvas(c) { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.font = '13px "Work Sans",sans-serif'; return [g, r.width, r.height]; }
const mir = S.fit(1, 0, 4); $('mOk').textContent = mir.ok; $('mN').textContent = mir.n;
const names = S.units(S.TUNE), homeN = names.filter(n => 'FAC'.includes(n[0])).length; $('home').textContent = Math.round(100 * homeN / names.length) + '%';
{ const c = S.fit(0, 6, 0); $('cBad').textContent = c.n - c.ok; $('cN').textContent = c.n; }

function pond() {
  const [g, W, H] = fitCanvas($('pond')), up = S.units(S.HIGH), dn = S.units(S.MIRROR), n = 49, st = x => S.pitch(x).step - S.AXIS;
  const x0 = 26, X = i => x0 + i * (W - x0 - 4) / n, Yp = s => H / 2 - s * (H / 2 - 16) / 11;
  g.strokeStyle = css('--mute'); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, H / 2); g.lineTo(W, H / 2); g.stroke(); g.fillStyle = css('--mute'); g.textBaseline = 'middle'; g.fillText('A', 6, H / 2);
  mir.clash.filter(i => i < n).forEach(i => { g.globalAlpha = 0.3; g.fillRect(X(i), Yp(st(up[i])), X(1) - X(0), Yp(st(dn[i])) - Yp(st(up[i]))); g.globalAlpha = 1; });
  [[up, '--red'], [dn, '--blue']].forEach(([a, c]) => { g.strokeStyle = css(c); g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < n; i++) { const y = Yp(st(a[i])); i ? g.lineTo(X(i) + 2, y) : g.moveTo(X(i) + 2, y); g.lineTo(X(i + 1) - 2, y); } g.stroke(); });
}

let way = 0, sel = [6, 0]; const DEL = 25, STEPS = 7;
const NAMES = ['at the same height', 'a second higher', 'a third higher', 'a fourth higher', 'a fifth higher', 'a sixth higher', 'a seventh higher'];
const cell = { x0: 34, y0: 6, w: 1, h: 1 };
function mix(t) { // blue-black through red to pale gold, so light means good
  const st = [[34, 32, 52], [112, 38, 60], [196, 74, 52], [240, 170, 84], [255, 244, 208]], k = Math.max(0, Math.min(3.999, t * 4)), i = Math.floor(k), f = k - i; return `rgb(${st[i].map((v, j) => Math.round(v + (st[i + 1][j] - v) * f)).join()})`; }
function grid() {
  const [g, W, H] = fitCanvas($('fit')); cell.w = (W - cell.x0) / DEL; cell.h = (H - 30 - cell.y0) / STEPS;
  for (let d = 0; d < DEL; d++) for (let k = 0; k < STEPS; k++) { const f = S.fit(way, d, k); g.fillStyle = mix((f.ok / f.n - 0.5) / 0.5); g.fillRect(cell.x0 + d * cell.w + 1, cell.y0 + (STEPS - 1 - k) * cell.h + 1, cell.w - 2, cell.h - 2); }
  g.fillStyle = css('--mute'); g.textBaseline = 'middle'; g.textAlign = 'right'; for (let k = 0; k < STEPS; k++) g.fillText('+' + k, cell.x0 - 8, cell.y0 + (STEPS - 0.5 - k) * cell.h);
  g.textAlign = 'center'; for (let d = 0; d < DEL; d += 6) g.fillText(d, cell.x0 + (d + 0.5) * cell.w, H - 12);
  g.strokeStyle = css('--blue'); g.lineWidth = 3; g.strokeRect(cell.x0 + sel[0] * cell.w, cell.y0 + (STEPS - 1 - sel[1]) * cell.h, cell.w, cell.h);
}
function say() {
  const f = S.fit(way, sel[0], sel[1]), what = ['The second copy', 'The upside-down copy', 'The backwards copy'][way];
  const when = sel[0] === 0 ? 'starts together with the first' : `starts ${sel[0]} eighth note${sel[0] > 1 ? 's' : ''} late`;
  $('fitSay').innerHTML = `${what} ${when}, ${NAMES[sel[1]]}. They agree in <b>${f.ok}</b> of ${f.n} moments (${Math.round(100 * f.ok / f.n)}%). <button id="pairBtn" style="min-height:36px">${pairOn ? 'Stop' : 'Hear it'}</button>`;
  $('pairBtn').onclick = () => pairOn ? stopPair() : playPair();
}
let pairOn = false, pairT = 0;
function merged(at) { const o = []; for (let i = 0, last = null; i < S.len; i++) { const m = at(i); if (last && last.m === m && last.d < 3) last.d++; else o.push(last = { m, t: i, d: 1 }); } return o; }
function playPair() {
  stop(); ensure(); hush(); const now = ctx.currentTime + 0.15, u = 0.24; open(ctx.currentTime + 0.1); pairOn = true;
  merged(i => S.inF(S.steps[i]).midi + 12).forEach(n => live.push(...syn.note('recorder', n.m, now + n.t * u, n.d * u, 0.6)));
  merged(i => S.partner(way, sel[1], i)).forEach(n => live.push(...syn.note('reed', n.m, now + (n.t + sel[0]) * u, n.d * u, 0.5)));
  clearTimeout(pairT); pairT = setTimeout(stopPair, (S.len + sel[0]) * u * 1000 + 600); say();
}
function stopPair() { if (!pairOn) return; pairOn = false; clearTimeout(pairT); hush(); say(); }
$('fit').addEventListener('click', e => { const r = $('fit').getBoundingClientRect(), d = Math.floor((e.clientX - r.left - cell.x0) / cell.w), k = STEPS - 1 - Math.floor((e.clientY - r.top - cell.y0) / cell.h);
  if (d < 0 || d >= DEL || k < 0 || k >= STEPS) return; sel = [d, k]; grid(); playPair(); });
$('fit').addEventListener('keydown', e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (m) { e.preventDefault(); stopPair(); sel = [Math.max(0, Math.min(DEL - 1, sel[0] + m[0])), Math.max(0, Math.min(STEPS - 1, sel[1] + m[1]))]; grid(); say(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pairOn ? stopPair() : playPair(); } });
$('ways').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; stopPair(); way = +b.dataset.w; [...$('ways').children].forEach(x => x.setAttribute('aria-pressed', x === b)); sel = way === 1 ? [0, 4] : way === 2 ? [19, 0] : [6, 0]; grid(); say(); });

let lastW = 0; const redraw = () => { pond(); grid(); };
new ResizeObserver(() => { const w = sheet.clientWidth; if (w !== lastW) { lastW = w; layout(); redraw(); } }).observe(sheet);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
show(0); say(); document.fonts?.ready.then(redraw);
window.__carol = { built, renderAll, show: i => { stop(); pos = 0; show(i); }, at: u => { pos = u; paint(); }, state: () => ({ cur, pos, playing, live: live.length }) };
})();
