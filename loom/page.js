(function () {
'use strict';
const W = window.Weave, Y = window.Yarn, $ = id => document.getElementById(id), mod = W.mod;
const D = W.DYES, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = n => { const p = document.createElement('i'); p.style.cssText = 'position:absolute;visibility:hidden;color:var(' + n + ')'; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; };
let C = {};
const colours = () => { for (const k of ['ink', 'mute', 'line', 'card', 'acc', 'air', 'bg']) C[k] = css('--' + k); };
const fit = c => { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return r; };
const mix = (h, k) => { const [r, g, b] = Y.rgb(h); return `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`; };
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const press = (b, on) => b.setAttribute('aria-pressed', on);

// ================= the loom =================
const loom = $('loom'), lg = loom.getContext('2d');
let d, key = 'hound', ends = 64, picks = [], pos = 0, phase = 0, playing = false, hand = [], cur = null, side = 1, thrown = 0, dye = 2;
let buf = document.createElement('canvas'), bg = buf.getContext('2d'), geo = {};
const copy = x => JSON.parse(JSON.stringify(x));
const warpDye = e => D[d.warp[mod(e, d.warp.length)]];
const lifts = (tie, e) => (tie >> d.threading[mod(e, d.threading.length)]) & 1;
const upAt = (e, p) => { const k = picks[p]; return k ? lifts(k.tie, e) : -1; };
// next to an unwoven row, or at the edge, the thread turns under
const up = (e, p) => { const v = upAt(e, p); return v < 0 ? 1 - upAt(e, p - 1) : v; };

function layout() {
  const r = fit(loom), w = loom.width, h = loom.height;
  const s = Math.max(2, Math.floor((w * 0.86) / ends)), cw = s * ends;
  geo = { r, w, h, s, cw, x0: Math.round((w - cw) / 2), fell: Math.round(h * 0.45), reed: h * 0.35 };
  buf.width = cw; buf.height = h - geo.fell + 2 * s;
  repaint();
}
const drawRow = (p, y) => Y.row(bg, y, geo.s, ends, p, (e, q) => q === p ? upAt(e, p) : q > p && !picks[q] ? 1 - upAt(e, p) : q < 0 || !picks[q] ? upAt(e, p) : upAt(e, q), warpDye, q => D[picks[q].weft], 0);
function repaint() {
  bg.clearRect(0, 0, buf.width, buf.height);
  const rows = Math.ceil(buf.height / geo.s);
  for (let i = 0; i < rows && picks.length - 1 - i >= 0; i++) drawRow(picks.length - 1 - i, i * geo.s);
}
function commit(k, paint = true) {
  picks.push(k);
  if (picks.length > 1200) picks.splice(0, 400);
  if (!paint) return;
  const s = geo.s; bg.globalCompositeOperation = 'copy'; bg.drawImage(buf, 0, s); bg.globalCompositeOperation = 'source-over';
  bg.clearRect(0, 0, buf.width, 2 * s);
  drawRow(picks.length - 1, 0); if (picks.length > 1) drawRow(picks.length - 2, s);
}
const nextPick = () => { const t = d.treadling[mod(pos, d.treadling.length)], k = { t, tie: d.tie[t], weft: d.weft[mod(pos, d.weft.length)] }; pos++; return k; };
function dress(fill = true) { // new warp, new cloth
  picks = []; pos = 0; cur = null; phase = 0; hand = [];
  layout();
  if (fill) { const n = Math.ceil((geo.h - geo.fell) / geo.s) + 2; for (let i = 0; i < n; i++) commit(nextPick(), false); }
  repaint();
}
const eye = (k, lift) => geo.h * (0.262 - k * Math.min(0.026, 0.15 / d.shafts) - 0.034 * lift);

function drawLoom() {
  const g = lg, { w, h, s, cw, x0, fell, r } = geo, t = cur ? phase : 0;
  const open = cur ? ease(t / 0.2) - ease((t - 0.68) / 0.14) : 0;
  const beat = cur ? ease((t - 0.68) / 0.15) - ease((t - 0.85) / 0.15) : 0;
  const tie = cur ? cur.tie : 0, slide = cur && thrown ? s * (1 - ease((t - 0.85) / 0.15)) : 0;
  g.clearRect(0, 0, w, h);
  // cloth
  const cy = Math.round(fell - slide);
  g.fillStyle = 'rgba(0,0,0,.09)'; for (const q of [2, 4, 6]) g.fillRect(x0 - q * r, cy + q * r, cw + 2 * q * r, h);
  g.drawImage(buf, x0, cy);
  // warp behind: every thread, lowered ones darker
  const yt = Math.max(1, s * 0.62), sh = d.threading, n = sh.length;
  const threads = (which, y0, k, wd) => { // one path per colour, which is much quicker than one per thread
    const by = new Map();
    for (let e = 0; e < ends; e++) if (which(e)) { const c = warpDye(e), x = x0 + (e + 0.5) * s; if (!by.has(c)) by.set(c, new Path2D()); const q = by.get(c); q.moveTo(x, y0(e)); q.lineTo(x, cy + 1); }
    g.lineWidth = wd; for (const [c, q] of by) { g.strokeStyle = mix(c, k); g.stroke(q); }
  };
  threads(() => true, () => 0, 0.72, yt);
  // the weft and the shuttle, lying on the lowered threads
  const ry = geo.reed + (fell - geo.reed) * beat, sy = h * 0.402;
  if (cur && !thrown && t > 0.2) {
    const f = Math.min(1, (t - 0.2) / 0.46), sw = Math.min(w * 0.17, 120 * r), a = side > 0 ? x0 - sw : x0 + cw + sw, b = side > 0 ? x0 + cw + sw : x0 - sw;
    const x = a + (b - a) * f, y = Math.max(sy, ry + h * 0.02), start = side > 0 ? x0 : x0 + cw;
    g.strokeStyle = D[cur.weft]; g.lineWidth = yt; g.beginPath(); g.moveTo(start, fell); g.lineTo(start + side * s, y); g.lineTo(side > 0 ? Math.min(x, x0 + cw) : Math.max(x, x0), y); g.stroke();
    if (f < 1) {
      g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 6 * r; g.shadowOffsetY = 3 * r;
      const q = sw / 2, v = Math.max(8 * r, h * 0.017);
      g.fillStyle = '#9a6a3a'; g.beginPath(); g.moveTo(-q, 0); g.quadraticCurveTo(-q * 0.5, -v, 0, -v); g.quadraticCurveTo(q * 0.5, -v, q, 0); g.quadraticCurveTo(q * 0.5, v, 0, v); g.quadraticCurveTo(-q * 0.5, v, -q, 0); g.fill();
      g.shadowColor = 'transparent'; g.fillStyle = '#4b3018'; g.fillRect(-q * 0.5, -v * 0.5, q, v); g.fillStyle = D[cur.weft]; g.fillRect(-q * 0.42, -v * 0.42, q * 0.84, v * 0.84); g.restore();
    }
  }
  // raised warp in front of it
  if (open > 0.02) {
    g.save(); g.shadowColor = `rgba(0,0,0,${0.5 * open})`; g.shadowBlur = s > 5 ? 5 * r * open : 0; g.shadowOffsetY = 0; g.shadowOffsetX = s > 5 ? 3 * r * open : 0;
    threads(e => (tie >> sh[e % n]) & 1, e => eye(sh[e % n], open), 0.72 + 0.4 * open, yt * (1 + 0.18 * open));
    g.restore();
  }
  // shafts, back to front
  for (let k = d.shafts - 1; k >= 0; k--) {
    const l = (tie >> k) & 1 ? open : 0, y = eye(k, l), hh = h * 0.052, bar = Math.max(4 * r, h * 0.0105);
    g.strokeStyle = 'rgba(190,195,200,.55)'; g.lineWidth = Math.max(0.6, r * 0.6); g.beginPath();
    for (let e = 0; e < ends; e++) if (sh[e % n] === k) { const x = x0 + (e + 0.5) * s; g.moveTo(x, y - hh); g.lineTo(x, y + hh); }
    g.stroke();
    for (let e = 0; e < ends; e++) if (sh[e % n] === k) { g.fillStyle = warpDye(e); const x = x0 + (e + 0.5) * s, q = Math.max(1.4, Math.min(s * 0.42, 3.4 * r)); g.beginPath(); g.ellipse(x, y, q, q * 1.5, 0, 0, 7); g.fill(); g.lineWidth = 0.7 * r; g.strokeStyle = 'rgba(230,232,235,.8)'; g.stroke(); }
    for (const yy of [y - hh, y + hh]) {
      g.fillStyle = `rgb(${120 - k * 5 + 40 * l},${84 - k * 4 + 28 * l},${50 - k * 3 + 14 * l})`; g.fillRect(x0 - 16 * r, yy - bar / 2, cw + 32 * r, bar);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x0 - 16 * r, yy - bar / 2, cw + 32 * r, r);
    }
  }
  // the reed in its beater
  const top = ry - h * 0.034, bot = ry + h * 0.012, bh = h * 0.018, step = Math.max(s, 5 * r);
  g.strokeStyle = 'rgba(205,208,212,.5)'; g.lineWidth = r * 0.8; g.beginPath(); for (let x = x0; x <= x0 + cw + 1; x += step) { g.moveTo(x, top); g.lineTo(x, bot); } g.stroke();
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6 * r; g.shadowOffsetY = 3 * r;
  for (const [y, c] of [[top - bh, '#8a5f36'], [bot - bh * 0.4, '#7a5230']]) { g.fillStyle = c; g.beginPath(); g.roundRect(x0 - 24 * r, y, cw + 48 * r, bh, 3 * r); g.fill(); }
  g.restore();
  // side posts
  for (const x of [x0 - 34 * r, x0 + cw + 22 * r]) { g.fillStyle = '#5f4128'; g.fillRect(x, 0, 12 * r, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, 0, 2 * r, h); }
}

let last = 0, dirty = true;
const rate = () => 0.5 * Math.pow(30, $('speed').value / 100);
function start() { cur = hand.length ? hand.shift() : playing ? nextPick() : null; thrown = 0; phase = 0; if (cur) markDraft(); }
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!cur) start();
  if (cur && onscreen) {
    let adv = dt * (hand.length ? Math.max(4, rate()) : cur.byHand ? Math.max(1.6, rate()) : rate());
    phase += adv;
    if (!thrown && phase >= 0.84) { commit(cur); thrown = 1; side = -side; if (sound) thump(); }
    if (phase >= 1) start();
    dirty = true;
  }
  if (dirty && onscreen) { drawLoom(); dirty = false; }
  requestAnimationFrame(tick);
}
let onscreen = true;
new IntersectionObserver(e => { onscreen = e[0].isIntersecting; dirty = true; }).observe(loom);

let sound = false, ac;
function thump() {
  const t = ac.currentTime, len = 0.12, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.018));
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); n.buffer = b; f.type = 'lowpass'; f.frequency.value = 900; a.gain.value = 0.5;
  n.connect(f).connect(a).connect(ac.destination); n.start(t);
  const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.09); og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.13); o.connect(og).connect(ac.destination); o.start(t); o.stop(t + 0.14);
}

// ---- the draft ----
const dc = $('draft'), dg = dc.getContext('2d');
let dv = {};
// on a phone, show one repeat where it can be shown, so that the squares are big enough for a finger
const span = (a, b, least = 14) => { let n = W.lcm(a, b); if (n > 24) n = a; if (n > 24) return 24; while (n < least) n += W.lcm(a, b) <= 24 ? W.lcm(a, b) : a; return n; };
function drawDraft() {
  const room = $('slide').clientWidth, narrow = innerWidth < 560, least = narrow ? 8 : 14;
  const E = span(d.threading.length, d.warp.length, least), P = span(d.treadling.length, d.weft.length, least), S = d.shafts, T = d.tie.length;
  const cols = E + 0.6 + T + 0.6 + 1, rows = 1 + 0.6 + S + 0.6 + P, q = Math.max(narrow ? 17 : 0, Math.min(narrow ? 24 : 20, room / cols));
  $('slidenote').hidden = q * cols <= room + 1;
  dc.style.width = q * cols + 'px'; dc.style.height = q * rows + 'px';
  const r = fit(dc), z = q * r, g = dg;
  dv = { E, P, S, T, q, xT: E + 0.6, xW: E + 0.6 + T + 0.6, yT: 1.6, yD: 1.6 + S + 0.6 };
  g.clearRect(0, 0, dc.width, dc.height);
  const dim = D.map(c => mix(c, 0.8)); // where warp and weft are the same colour, the weft is drawn a shade darker so the weave still shows
  const box = (x, y, on, fill) => { g.fillStyle = on ? fill : C.bg; g.fillRect(x * z + 0.5, y * z + 0.5, z - 1, z - 1); };
  for (let e = 0; e < E; e++) {
    box(e, 0, 1, warpDye(e));
    for (let k = 0; k < S; k++) box(e, dv.yT + S - 1 - k, d.threading[e % d.threading.length] === k, C.ink);
  }
  for (let t = 0; t < T; t++) for (let k = 0; k < S; k++) box(dv.xT + t, dv.yT + S - 1 - k, (d.tie[t] >> k) & 1, C.acc);
  const now = cur && !cur.byHand ? mod(pos - 1, d.treadling.length) : -1;
  for (let p = 0; p < P; p++) {
    const y = dv.yD + P - 1 - p, t = d.treadling[p % d.treadling.length], wi = d.weft[p % d.weft.length], wc = D[wi];
    for (let e = 0; e < E; e++) { g.fillStyle = (d.tie[t] >> d.threading[e % d.threading.length]) & 1 ? warpDye(e) : warpDye(e) === wc ? dim[wi] : wc; g.fillRect(e * z, y * z, Math.ceil(z), Math.ceil(z)); }
    for (let k = 0; k < T; k++) box(dv.xT + k, y, k === t, p % d.treadling.length === now ? C.acc : C.ink);
    box(dv.xW, y, 1, wc);
  }
}
const markDraft = () => { drawDraft(); document.querySelectorAll('#treadles button').forEach((b, i) => { b.style.borderColor = cur && cur.t === i ? C.acc : ''; }); };
dc.addEventListener('click', ev => {
  const b = dc.getBoundingClientRect(), x = (ev.clientX - b.left) / dv.q, y = (ev.clientY - b.top) / dv.q, { E, P, S, T, xT, xW, yT, yD } = dv;
  const e = Math.floor(x), p = P - 1 - Math.floor(y - yD), k = S - 1 - Math.floor(y - yT), t = Math.floor(x - xT);
  const unroll = (f, n) => { if (d[f].length < n && n % d[f].length === 0) d[f] = Array.from({ length: n }, (_, i) => d[f][i % d[f].length]); };
  if (e >= 0 && e < E && y < 1) { unroll('warp', E); d.warp[e] = dye; changed(true); }
  else if (e >= 0 && e < E && k >= 0 && k < S) { unroll('threading', E); d.threading[e] = k; changed(true); }
  else if (t >= 0 && t < T && k >= 0 && k < S) { d.tie[t] ^= 1 << k; changed(); }
  else if (p >= 0 && p < P && t >= 0 && t < T) { unroll('treadling', P); d.treadling[p] = t; changed(); }
  else if (p >= 0 && p < P && x >= xW && x < xW + 1) { unroll('weft', P); d.weft[p] = dye; changed(); }
});
function changed(redress) {
  $('say').textContent = 'Your own cloth. ' + (redress ? 'The warp changed, so the loom was dressed again.' : 'The newest rows follow the change.');
  document.querySelectorAll('#book button').forEach(b => press(b, false));
  if (redress) dress(); else if (!playing) for (let i = 0; i < Math.max(8, d.treadling.length); i++) commit(nextPick());
  stats(); drawDraft(); dirty = true;
}
function stats() {
  const M = W.drawdown(d), L = W.layers(M), f = W.longestFloat(M), t = W.toDraft(M);
  $('stat').innerHTML = `<b>${L.length === 1 ? 'Holds together.' : L.length === 2 ? 'Falls apart into two pieces.' : `Falls apart into ${L.length} pieces.`}</b> Longest skip: ${f === Infinity ? 'endless (a thread is never woven in)' : f + (f === 1 ? ' thread' : ' threads')}. Needs ${t.shafts} shaft${t.shafts > 1 ? 's' : ''}.`;
}
function load(k, dr) {
  key = k; d = copy(dr); delete d.name;
  ends = Math.max(24, dr.ends || 64); if (innerWidth < 600) ends = ends > 100 ? ends : Math.round(ends * 0.62);
  $('size').value = ends; $('sizeOut').textContent = ends + ' threads';
  $('say').textContent = dr.say || '';
  document.querySelectorAll('#book button').forEach(b => press(b, b.dataset.k === k));
  const T = $('treadles'); T.innerHTML = '';
  d.tie.forEach((_, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', 'Treadle ' + (i + 1)); b.onclick = () => tread(i); T.append(b); });
  dress(); stats(); drawDraft(); dirty = true;
}
function tread(i) { if (i >= d.tie.length) return; if (playing) toggle(); if (hand.length < 12) hand.push({ t: i, tie: d.tie[i], weft: dye, byHand: true }); }
const toggle = () => { playing = !playing; press($('play'), playing); $('play').textContent = playing ? 'Pause' : 'Weave'; };
$('play').onclick = toggle;
$('snd').onclick = () => { sound = !sound; if (sound) { ac = ac || new AudioContext(); ac.resume(); } press($('snd'), sound); };
$('size').oninput = e => { ends = +e.target.value; $('sizeOut').textContent = ends + ' threads'; const n = picks.length; layout(); const need = Math.ceil((geo.h - geo.fell) / geo.s) + 2; if (n < need) dress(); dirty = true; };
// shown on the page as well, because some frames refuse downloads
$('save').onclick = () => { const c = document.createElement('canvas'); c.width = buf.width; c.height = Math.min(buf.height, picks.length * geo.s); c.getContext('2d').drawImage(buf, 0, 0); $('shotImg').src = $('shotGet').href = c.toDataURL('image/png'); $('shot').showModal(); };
$('shotX').onclick = () => $('shot').close();
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || !onscreen || (e.target.matches && e.target.matches('input[type=text]'))) return; if (/^[1-8]$/.test(e.key)) tread(+e.key - 1); });

D.forEach((c, i) => { const b = document.createElement('button'); b.className = 'dye'; b.style.background = c; b.setAttribute('aria-label', W.DYE_NAMES[i]); b.title = W.DYE_NAMES[i]; press(b, i === dye); b.onclick = () => { dye = i; [...$('dyes').children].forEach((x, j) => press(x, j === i)); }; $('dyes').append(b); });

function swatch(cv, dr, s, n, m) {
  cv.width = n * s; cv.height = m * s; const g = cv.getContext('2d'), M = W.drawdown(dr), P = M.length, E = M[0].length;
  for (let p = 0; p < m; p++) Y.row(g, (m - 1 - p) * s, s, n, p, (e, q) => M[mod(q, P)][mod(e, E)], e => D[dr.warp[mod(e, dr.warp.length)]], q => D[dr.weft[mod(q, dr.weft.length)]], 0);
}
for (const [k, dr] of Object.entries(W.BOOK)) {
  const b = document.createElement('button'), c = document.createElement('canvas'); b.dataset.k = k; b.append(c, dr.name);
  if (k === 'watch') swatch(c, dr, 2, 208, 148); else swatch(c, dr, 8, 34, 24);
  b.onclick = () => { load(k, dr); if (location.hash) history.replaceState(null, '', location.pathname + location.search); };
  $('book').append(b);
}

$('surprise').onclick = () => {
  const R = n => Math.floor(Math.random() * n);
  for (;;) {
    const S = Math.random() < 0.3 ? 4 : 8, half = [R(S)], len = 6 + R(6); let dir = 1;
    while (half.length < len) { if (Math.random() < 0.22) dir = -dir; half.push(mod(half[half.length - 1] + dir, S)); }
    const th = half.concat(half.slice(1, -1).reverse()), base = W.straight(S).filter(() => Math.random() < 0.45), a = R(8); let b = R(8); if (a === b) b = (b + 3) % 8;
    const x = { shafts: S, threading: th, tie: W.twill(S, base), treadling: th.slice(), warp: [a], weft: [b], ends: 72, say: 'A random cloth: a wandering threading that turns round and comes back, treadled in the same order it was threaded. Weavers call that “tromp as writ”.' };
    if (Math.random() < 0.3) { x.warp = [a, a, b, b]; x.weft = [b, b, a, a]; }
    const M = W.drawdown(x); if (W.holds(M) && W.longestFloat(M) <= 5 && W.longestFloat(M) > 1) return load('own', x);
  }
};
// a cloth in the address bar: #w-<shafts>-<threading>-<ties>-<treadling>-<warp>-<weft>
const pack = () => ['#w', d.shafts, d.threading.join(''), d.tie.map(x => x.toString(16)).join('.'), d.treadling.join(''), d.warp.join(''), d.weft.join('')].join('-');
function unpack(h) {
  const m = /^#w-([1-8])-([0-7]{1,64})-([0-9a-f]{1,2}(?:\.[0-9a-f]{1,2}){0,7})-([0-7]{1,64})-([0-7]{1,240})-([0-7]{1,240})$/.exec(h); if (!m) return null;
  const n = s => [...s].map(Number), x = { shafts: +m[1], threading: n(m[2]), tie: m[3].split('.').map(v => parseInt(v, 16)), treadling: n(m[4]), warp: n(m[5]), weft: n(m[6]), ends: m[5].length > 100 ? m[5].length : 64, say: 'A cloth someone shared with you.' };
  return x.threading.every(v => v < x.shafts) && x.treadling.every(v => v < x.tie.length) && x.tie.every(v => v < 1 << x.shafts) ? x : null;
}
$('share').onclick = async () => { history.replaceState(null, '', pack()); let ok = true; try { await navigator.clipboard.writeText(location.href); } catch (e) { ok = false; } $('share').textContent = ok ? 'Copied' : 'It’s in the address bar'; setTimeout(() => $('share').textContent = 'Copy link', 1800); };

// ================= does it hold together? =================
const gc = $('grid'), gg = gc.getContext('2d'), lc = $('lay'), ly = lc.getContext('2d');
let M, pulled = null, sorted = false, groups = [], sheets = [], open = 0, want = 1, gv = {};
const from = f => { const n = +$('gsize').value; return Array.from({ length: n }, (_, p) => Array.from({ length: n }, (_, e) => f(e, p, n) ? 1 : 0)); };
const dbl = W.drawdown(W.BOOK.double);
// three plain cloths in a stack: which layer a thread belongs to is its number mod 3
const triple = (e, p) => { const a = e % 3, b = p % 3; return a === b ? ((e - a) / 3 + (p - b) / 3) % 2 === 0 : a < b; };
// two plain cloths with their threads shuffled together: nothing in the grid gives it away
const SA = [0, 1, 1, 0, 1, 0, 0, 1], SB = [1, 0, 1, 1, 0, 0, 1, 0];
const rank = a => { const c = [0, 0]; return a.map(x => c[x]++); }, RA = rank(SA), RB = rank(SB);
const PRE = {
  'Double cloth': [8, (e, p) => dbl[p % 4][e % 4]],
  'Looks innocent': [8, (e, p) => SA[e] === SB[p] ? (RA[e] + RB[p]) % 2 === 0 : SA[e] < SB[p]],
  'Three layers': [12, triple],
  'Plain': [8, (e, p) => (e + p) % 2],
  'Satin': [5, (e, p) => (2 * p) % 5 !== e % 5]
};
for (const [n, [s, f]] of Object.entries(PRE)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { $('gsize').value = s; $('gsizeOut').textContent = s; M = from(f); pulled = null; regroup(true); mark(n); }; $('gpre').append(b); }
const mark = n => [...$('gpre').children].forEach(b => press(b, b.textContent === n));
const num = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const N = k => num[k] || k;

function regroup(anim) {
  const n = M[0].length, all = n + M.length, L = W.layers(M), hold = L.length === 1;
  if (pulled == null) groups = L;
  else { const s = W.lift(M, pulled), rest = []; for (let i = 0; i < all; i++) if (!s.has(i)) rest.push(i); groups = rest.length ? [[...s], rest] : [[...s]]; }
  const cloth = c => c.some(t => t < n) && c.some(t => t >= n), real = L.filter(cloth).length, loose = L.filter(c => !cloth(c)).reduce((a, c) => a + c.length, 0);
  if (pulled == null) {
    $('verdict').textContent = hold ? 'It holds together' : 'It falls apart';
    $('why').textContent = hold ? 'Pull any thread and the whole cloth comes with it. Try it: tap a thread’s end.'
      : real > 1 && !loose ? `It is really ${N(real)} separate cloths, one above the other. Nothing joins them.`
      : real ? `${real === 1 ? 'One cloth' : N(real)[0].toUpperCase() + N(real).slice(1) + ' cloths'}, and ${N(loose)} loose thread${loose > 1 ? 's' : ''} that ${loose > 1 ? 'were' : 'was'} never properly woven in.`
      : 'Not a cloth at all, only loose threads in a pile.';
  } else {
    const k = groups[0].length - 1, who = (pulled < n ? 'Warp' : 'Weft') + ' thread ' + (pulled < n ? pulled + 1 : pulled - n + 1);
    $('verdict').textContent = groups.length === 1 ? 'Everything comes' : k ? `${N(k)[0].toUpperCase() + N(k).slice(1)} other thread${k > 1 ? 's' : ''} come${k > 1 ? '' : 's'} too` : 'It comes away alone';
    $('why').textContent = groups.length === 1 ? `${who} brings up the whole cloth.` + (hold ? '' : ' But this cloth does fall apart: try a thread from the other layer.') : `${who} lifts everything lying on it, and everything lying on that. The other ${N(groups[1].length)} stay on the table. Tap the thread again to let go.`;
  }
  $('stitch').disabled = hold; $('stitch').style.opacity = hold ? 0.45 : 1;
  sheets = groups.map(paintSheet);
  const full = groups.length > 1 || pulled != null;
  want = full ? $('lift').value / 100 : 0;
  if (anim && !still) open = 0; if (still) open = want;
  drawGrid(); drawLay(); if (!moving) { moving = true; requestAnimationFrame(settle); }
}
let moving = false;
function settle() { open += (want - open) * 0.09; if (Math.abs(want - open) < 0.004) { open = want; moving = false; } drawLay(); if (moving) requestAnimationFrame(settle); }

const reps = () => M.length <= 6 ? 3 : M.length <= 8 ? 2 : 1;
function paintSheet(G) {
  const m = M.length, n = M[0].length, k = reps(), s = Math.max(12, Math.round(900 / (n * k + 3))), set = new Set(G), c = document.createElement('canvas'), F = 1.5;
  c.width = Math.ceil((n * k + 2 * F) * s); c.height = Math.ceil((m * k + 2 * F) * s);
  const g = c.getContext('2d'), WA = D[1], WE = D[0], hot = D[3], col = t => pulled != null && t === pulled ? hot : t < n ? WA : WE;
  const at = (e, p) => M[mod(p, m)][mod(e, n)], inn = t => set.has(t);
  for (let p = -2; p < m * k + 2; p++) for (let e = -2; e < n * k + 2; e++) {
    const out = (a, b) => a < 0 || a >= b, eo = out(e, n * k), po = out(p, m * k);
    const te = mod(e, n), tp = n + mod(p, m), hasE = inn(te) && !eo, hasP = inn(tp) && !po, x = (e + F) * s, y = (m * k - 1 - p + F) * s;
    if (hasE && hasP) {
      const u = at(e, p);
      g.drawImage(u ? Y.sprite(s, 'w', inn(n + mod(p + 1, m)) && p + 1 < m * k ? at(e, p + 1) : 1, inn(n + mod(p - 1, m)) && p > 0 ? at(e, p - 1) : 1, col(te), col(tp))
        : Y.sprite(s, 'f', inn(mod(e - 1, n)) && e > 0 ? !at(e - 1, p) : 1, inn(mod(e + 1, n)) && e + 1 < n * k ? !at(e + 1, p) : 1, col(tp), col(te)), x, y);
    } else if (hasE && (po ? p >= -F && p < m * k + F : true)) g.drawImage(Y.sprite(s, 'w', 1, 1, col(te), null), x, y);
    else if (hasP && (eo ? e >= -F && e < n * k + F : true)) g.drawImage(Y.sprite(s, 'f', 1, 1, col(tp), null), x, y);
  }
  return c;
}
function drawLay() {
  const r = fit(lc), w = lc.width, h = lc.height, g = ly; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  if (!sheets.length) return;
  const q = sheets[0], a = 0.88, b = 0.15, c = -0.4, e = 0.32, G = Math.max(1, sheets.length - 1), rise = h * (sheets.length === 1 ? 0.4 : G === 1 ? 0.46 : 0.56);
  const z = Math.min(w * 0.94 / (q.width * a - q.height * c), (h * 0.95 - rise) / (q.width * b + q.height * e));
  const ox = (w - z * (q.width * a + q.height * c)) / 2, oy = h - h * 0.025 - z * (q.width * b + q.height * e);
  for (let i = sheets.length - 1; i >= 0; i--) {
    const up = (sheets.length === 1 ? (pulled != null ? 0.45 : 0) : (sheets.length - 1 - i) / G) * rise * open;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (i < sheets.length - 1 || sheets.length === 1) { g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = (3 + 16 * open) * r; g.shadowOffsetY = (2 + 12 * open) * r; } else { g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 5 * r; g.shadowOffsetY = 3 * r; }
    g.setTransform(z * a, z * b, z * c, z * e, ox, oy - up); g.drawImage(sheets[i], 0, 0);
  }
  g.shadowColor = 'transparent'; g.setTransform(1, 0, 0, 1, 0, 0);
}
function drawGrid() {
  const m = M.length, n = M[0].length, w = gc.parentElement.clientWidth - 24, H = 1.15, q = Math.min(w / (n + H + 0.9), 430 / (m + H + 0.9), 56);
  gc.style.width = q * (n + H + 0.9) + 'px'; gc.style.height = q * (m + H + 0.9) + 'px';
  const r = fit(gc), z = q * r, g = gg, cl = W.clapham(M), RO = sorted ? cl.rows : W.straight(m), CO = sorted ? cl.cols : W.straight(n);
  gv = { q, H, RO, CO, m, n };
  g.clearRect(0, 0, gc.width, gc.height);
  const up = pulled != null ? W.lift(M, pulled) : null, X = i => (H + i) * z, Yy = j => (H + m - 1 - j) * z;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { g.fillStyle = M[RO[j]][CO[i]] ? D[1] : D[0]; g.fillRect(X(i) + 1, Yy(j) + 1, z - 2, z - 2); }
  const knob = (x, y, t, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, t < n ? z * 0.56 : z * 0.85, t < n ? z * 0.85 : z * 0.56, z * 0.2); g.fill(); g.lineWidth = r * (up && up.has(t) ? 3 : 1); g.strokeStyle = up && up.has(t) ? C.acc : C.mute; g.stroke(); if (t === pulled) { g.fillStyle = D[3]; g.fill(); } };
  for (let i = 0; i < n; i++) knob(X(i) + z * 0.22, z * 0.12, CO[i], D[1]);
  for (let j = 0; j < m; j++) knob(z * 0.12, Yy(j) + z * 0.22, n + RO[j], D[0]);
  if (sorted) {
    g.fillStyle = C.mute; g.font = `600 ${Math.min(14 * r, z * 0.45)}px "Work Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) g.fillText(M.reduce((a, R) => a + R[CO[i]], 0), X(i) + z / 2, X(m) + z * 0.45);
    for (let j = 0; j < m; j++) g.fillText(M[RO[j]].reduce((a, b) => a + b, 0), X(n) + z * 0.45, Yy(j) + z / 2);
    for (const [s, t] of cl.cuts) { if (!s || !t || s === m || t === n) continue; g.strokeStyle = C.acc; g.lineWidth = 4 * r; g.strokeRect(X(t), Yy(s - 1), (n - t) * z, s * z); g.strokeRect(X(0), Yy(m - 1), t * z, (m - s) * z); }
  }
}
gc.addEventListener('click', ev => {
  const b = gc.getBoundingClientRect(), x = (ev.clientX - b.left) / gv.q - gv.H, y = (ev.clientY - b.top) / gv.q - gv.H, i = Math.floor(x), j = gv.m - 1 - Math.floor(y);
  const ci = i >= 0 && i < gv.n, rj = j >= 0 && j < gv.m;
  if (ci && rj) { M[gv.RO[j]][gv.CO[i]] ^= 1; pulled = null; mark(''); regroup(false); }
  else if (ci && y < 0) { const t = gv.CO[i]; pulled = pulled === t ? null : t; regroup(true); }
  else if (rj && x < 0) { const t = gv.n + gv.RO[j]; pulled = pulled === t ? null : t; regroup(true); }
});
$('gsize').oninput = e => { $('gsizeOut').textContent = e.target.value; const o = M; M = from((x, y) => o[y % o.length][x % o[0].length]); pulled = null; mark(''); regroup(true); };
$('grand').onclick = () => { M = from(() => Math.random() < 0.5); pulled = null; mark(''); regroup(true); };
$('stitch').onclick = () => { const s = W.stitch(M); if (!s) return; M[s.p][s.e] ^= 1; pulled = null; mark(''); regroup(false); if (W.holds(M)) $('why').textContent = `One crossing flipped: warp thread ${s.e + 1} and weft thread ${s.p + 1}. That is enough to lock it all.`; };
$('sort').onclick = () => { sorted = !sorted; press($('sort'), sorted); drawGrid(); };
$('lift').oninput = () => regroup(false);

// results of count.js: percent of random n x n repeats that hold together
const HOLD = [[2, 12.5], [3, 19.9], [4, 34.7], [5, 52.3], [6, 68.3], [7, 80.2], [8, 88.2], [9, 93.2], [10, 96.1], [11, 97.9], [12, 98.8], [13, 99.4], [14, 99.7], [15, 99.8], [16, 99.9]];
function chart() {
  const x0 = 46, x1 = 632, y0 = 226, y1 = 22, w = (x1 - x0) / HOLD.length; let h = '';
  for (const p of [0, 25, 50, 75, 100]) { const y = y0 - p / 100 * (y0 - y1); h += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="${C.line}"/><text x="${x0 - 8}" y="${y + 4}" text-anchor="end">${p}%</text>`; }
  HOLD.forEach(([n, p], i) => { const H = p / 100 * (y0 - y1), x = x0 + i * w; h += `<rect x="${x + 5}" y="${y0 - H}" width="${w - 10}" height="${H}" rx="3" fill="${C.acc}"><title>${n} × ${n}: ${p}%</title></rect><text x="${x + w / 2}" y="${y0 + 18}" text-anchor="middle">${n}</text>`; if ([4, 8, 12].includes(n)) h += `<text x="${x + w / 2}" y="${y0 - H - 6}" text-anchor="middle" style="fill:${C.ink}">${Math.round(p)}%</text>`; });
  $('chart').innerHTML = h + `<text x="${(x0 + x1) / 2}" y="${y0 + 38}" text-anchor="middle">threads each way in the repeat</text>`;
}

// ================= Jacquard =================
const JW = 120, JH = 100, pc = $('pic'), pg = pc.getContext('2d'), jc = $('dam'), jg = jc.getContext('2d'), cc = $('cards'), cg = cc.getContext('2d');
pc.width = JW; pc.height = JH; pc.style.imageRendering = 'pixelated';
let art = 'star', J, cardsM, woven = 0, jt = 0, erase = false, jbuf = document.createElement('canvas'), jon = false;
const MOTIF = {
  star(g) {
    const limb = (x, y, a, l, w, k) => { const X = x + Math.cos(a) * l, Y1 = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y1); g.stroke(); if (k) limb(X, Y1, a + (k % 2 ? 0.16 : -0.16), l * 0.78, w * 0.72, k - 1); };
    for (let i = 0; i < 5; i++) limb(60, 51, -Math.PI / 2 + i * Math.PI * 0.4, 12, 13, 3);
    g.beginPath(); g.arc(60, 51, 10, 0, 7); g.fill();
    g.fillStyle = g.strokeStyle = '#fff'; for (let i = 0; i < 5; i++) for (let k = 1; k < 5; k++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; g.beginPath(); g.arc(60 + Math.cos(a) * k * 6.5, 51 + Math.sin(a) * k * 6.5, 1.5, 0, 7); g.fill(); }
    g.fillStyle = g.strokeStyle = '#000';
    for (const y of [6, 93]) { g.lineWidth = 2.6; g.beginPath(); for (let x = -2; x <= 122; x++) g.lineTo(x, y + 2.6 * Math.sin(x / 120 * Math.PI * 16) * (y < 50 ? 1 : -1)); g.stroke(); }
    for (const [x, y] of [[17, 24], [103, 24], [17, 77], [103, 77]]) for (const q of [9, 4.6]) { g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); }
  },
  fern(g) {
    const frond = (x, y, a, L, turn, n) => {
      for (let i = 0; i < n; i++) {
        const f = i / n, X = x + Math.cos(a) * L / n, Y1 = y + Math.sin(a) * L / n; g.lineWidth = 3.2 - 1.8 * f; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y1); g.stroke(); x = X; y = Y1; a += turn / n;
        if (f > 0.12) { const q = L * 0.3 * Math.sin(Math.PI * Math.min(1, (1 - f) * 0.72 + 0.12)); for (const k of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + k * 1.0); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(q * 0.45, -3.7, q, 0); g.quadraticCurveTo(q * 0.45, 3.7, 0, 0); g.fill(); g.restore(); } }
      }
    };
    frond(50, 101, -1.95, 100, 0.95, 12); frond(66, 101, -1.05, 74, 0.75, 10); frond(44, 101, -2.35, 52, -0.7, 8);
  },
  word(g) { const t = $('word').value || ' '; let s = 60; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = `600 ${s}px Fraunces,Georgia,serif`; while (g.measureText(t).width > 108 && --s > 10); g.fillText(t, 60, 50); for (const y of [8, 92]) for (let x = 6; x < 120; x += 12) { g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.fill(); } },
  blank() {}
};
function motif(k) { art = k; pg.fillStyle = '#fff'; pg.fillRect(0, 0, JW, JH); pg.fillStyle = pg.strokeStyle = '#000'; pg.lineCap = pg.lineJoin = 'round'; MOTIF[k](pg); $('word').hidden = k !== 'word'; document.querySelectorAll('[data-m]').forEach(b => press(b, b.dataset.m === k)); punch(); woven = still ? JH : 0; jpaint(); }
function punch() {
  const px = pg.getImageData(0, 0, JW, JH), pic = Array.from({ length: JH }, (_, p) => Array.from({ length: JW }, (_, e) => +(px.data[((JH - 1 - p) * JW + e) * 4] < 140)));
  for (let i = 0; i < px.data.length; i += 4) { const on = px.data[i] < 140; px.data[i] = on ? 24 : 244; px.data[i + 1] = on ? 72 : 239; px.data[i + 2] = on ? 84 : 228; }
  pg.putImageData(px, 0, 0);
  J = W.damask(pic);
  const k = W.toDraft(J).shafts;
  $('jstat').innerHTML = `This cloth has ${JW} warp threads and ${JH} rows, so it takes <b>${JH} cards</b>. ${k > 8 ? `On a shaft loom it would need <b>${k} shafts</b>, because the warp threads follow ${k} different paths.` : `It is simple enough for a loom with ${k} shafts.`} The woven portrait of Jacquard took about 24,000 cards.`;
}
function jpaint() {
  fit(jc); const s = Math.max(2, Math.floor(jc.width / JW)); jbuf.width = JW * s; jbuf.height = JH * s;
  jrows(0, woven); jshow(); drawCards();
}
// Shine of a smooth thread: strongest when the light comes from its side (the Kajiya-Kay hair formula).
function silk() {
  const a = $('light').value * Math.PI / 180, T = 0.87, lx = Math.sin(T) * Math.sin(a), y = -Math.sin(T) * Math.cos(a), z = Math.cos(T) + 1, k = Math.hypot(lx, y, z);
  const f = c => { const v = 0.42 + 1.05 * Math.pow(1 - c * c / (k * k), 7); return '#' + [34, 122, 132].map(q => Math.min(255, q * v | 0).toString(16).padStart(2, '0')).join(''); };
  return [f(y), f(lx)];
}
function jrows(a, b) {
  const g = jbuf.getContext('2d'), s = jbuf.width / JW, [wa, we] = silk();
  const u = (e, p) => p < 0 || p >= JH || e < 0 || e >= JW ? 0 : J[p][e];
  for (let p = Math.max(0, a); p < b; p++) Y.row(g, (JH - 1 - p) * s, s, JW, p, u, () => wa, () => we, 0);
}
function jshow() {
  const s = jbuf.width / JW, x = (jc.width - jbuf.width) / 2 | 0, y = (jc.height - jbuf.height) / 2 | 0; jg.clearRect(0, 0, jc.width, jc.height);
  const [wa] = silk(); if (woven < JH) { jg.fillStyle = wa; for (let e = 0; e < JW; e++) jg.fillRect(x + e * s + s * 0.2, 0, s * 0.55, y + (JH - woven) * s); }
  jg.drawImage(jbuf, x, y);
}
function drawCards() {
  const r = fit(cc), w = cc.width, h = cc.height, g = cg, cw = Math.min(w * 0.94, 230 * r), ch = cw * 0.6, gp = 9 * r, now = Math.min(JH - 1, woven), y0 = h * 0.36 - ch / 2, X = (w - cw) / 2; g.clearRect(0, 0, w, h);
  $('cardn').textContent = 'Card ' + (now + 1) + ' of ' + JH;
  for (let k = -2; k < 5; k++) {
    const p = now + k, y = y0 + k * (ch + gp); if (p < 0 || p >= JH || y > h || y + ch < 0) continue;
    g.strokeStyle = C.mute; g.lineWidth = 1.5 * r; for (const f of [0.08, 0.92]) { g.beginPath(); g.moveTo(X + cw * f, y - gp - 5 * r); g.lineTo(X + cw * f, y + 5 * r); g.stroke(); }
    g.fillStyle = k ? '#b59a6c' : '#e2c894'; g.beginPath(); g.roundRect(X, y, cw, ch, 4 * r); g.fill();
    const ux = cw * 0.9 / 15, uy = ch * 0.84 / 8, q = Math.min(ux, uy) * 0.36;
    g.fillStyle = '#1a130c'; g.beginPath(); for (let e = 0; e < JW; e++) if (J[p][e]) { const x = X + cw * 0.05 + (Math.floor(e / 8) + 0.5) * ux, yy = y + ch * 0.08 + (e % 8 + 0.5) * uy; g.moveTo(x + q, yy); g.arc(x, yy, q, 0, 7); } g.fill();
  }
}
let jlast = 0;
function jtick(now) { const dt = Math.min(0.1, (now - jlast) / 1000); jlast = now; if (jon && woven < JH && !drawing) { jt += dt * 14; const k = Math.min(JH - woven, Math.floor(jt)); if (k) { jt -= k; jrows(woven - 1, woven + k); woven += k; jshow(); drawCards(); } } requestAnimationFrame(jtick); }
new IntersectionObserver(e => { jon = e[0].isIntersecting; }, { threshold: 0.2 }).observe(jc);
let drawing = false, lp = null;
const at = e => { const b = pc.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * JW, (e.clientY - b.top) / b.height * JH]; };
const dab = p => { pg.strokeStyle = erase ? '#fff' : '#000'; pg.lineWidth = erase ? 9 : 5; pg.lineCap = 'round'; pg.beginPath(); pg.moveTo(...(lp || p)); pg.lineTo(p[0] + 0.01, p[1]); pg.stroke(); lp = p; };
pc.onpointerdown = e => { pc.setPointerCapture(e.pointerId); drawing = true; lp = null; dab(at(e)); };
pc.onpointermove = e => { if (drawing) dab(at(e)); };
pc.onpointerup = pc.onpointercancel = () => { if (!drawing) return; drawing = false; punch(); woven = still ? JH : 0; jpaint(); };
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => motif(b.dataset.m));
$('word').oninput = () => motif('word');
$('pen').onclick = $('rub').onclick = e => { erase = e.target.id === 'rub'; press($('pen'), !erase); press($('rub'), erase); };
$('again').onclick = () => { woven = 0; jpaint(); };
$('light').oninput = () => jpaint();

// ================= start =================
function all() { colours(); layout(); drawDraft(); drawGrid(); drawLay(); chart(); jpaint(); dirty = true; }
colours();
const shared = unpack(location.hash); if (shared) load('own', shared); else load('hound', W.BOOK.hound);
$('gsize').value = 8; $('gsizeOut').textContent = 8; M = from(PRE['Double cloth'][1]); mark('Double cloth'); regroup(true);
chart(); motif('star');
if (!still) toggle();
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(all, 120); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', all);
new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
if (document.fonts) document.fonts.ready.then(() => { drawGrid(); if (art === 'word') motif('word'); });
requestAnimationFrame(tick); requestAnimationFrame(jtick);
})();
