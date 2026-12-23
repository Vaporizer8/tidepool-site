'use strict';
const S = window.Siteswap;
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Colours are light-dark() pairs in CSS; resolve them through a hidden element so canvases get real colours.
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
const cssCache = new Map(); let cssStamp = 0;
const css = n => {
  const t = performance.now();
  if (t - cssStamp > 1000) { cssCache.clear(); cssStamp = t; }
  if (!cssCache.has(n)) { probe.style.color = `var(${n})`; cssCache.set(n, getComputedStyle(probe).color); }
  return cssCache.get(n);
};
const BALL = ['#e2603f', '#3c9c96', '#e8b33a', '#7a6ff0', '#d1478f', '#5aa83a', '#2f7fd8', '#c98a3a', '#8a8a96', '#b85ad6', '#2fb8a0', '#e07a2a'];

// ---------------------------------------------------------------- the engine
// Time is counted in beats. Beat k is thrown by hand k % 2 (0 = the juggler's right, drawn on the left).
// A throw of v made on beat k lands in hand (k+v) % 2 a little before beat k+v ("dwell"), and is
// thrown again on beat k+v. A 2 is simply held; a 0 is an empty beat.
function makeEngine(source, warm) {
  const E = { flights: [], landing: new Map(), k: -warm, balls: 0, log: [], dwell: 1.2, onThrow: null };
  E.process = upto => {
    while (E.k <= upto) {
      const k = E.k;
      let ball = E.landing.get(k);
      E.landing.delete(k);
      const v = source(k, ball !== undefined, E);
      if (v > 0) {
        if (ball === undefined) ball = E.balls++;
        if (E.landing.has(k + v)) throw new Error('collision at ' + (k + v));
        E.landing.set(k + v, ball);
        E.flights.push({ ball, k, v });
      }
      E.log.push({ k, v, ball });
      if (E.log.length > 400) E.log.splice(0, 100);
      if (E.onThrow && k >= 0) E.onThrow(k, v, ball);
      E.k++;
    }
    E.flights = E.flights.filter(f => f.k + f.v > upto - 2);
  };
  return E;
}
const dwellFor = (v, D) => v === 1 ? Math.min(D, 0.4) : Math.min(D, v - 0.8);

// Where hand h is at time t (beats). One cycle is two beats: thrown from the inside at the start,
// sweep out and up while empty, catch at the outside at 2 - D, scoop down and in while holding.
function handPos(h, t, D) {
  const side = h === 0 ? -1 : 1;
  let u = (t - h) % 2; if (u < 0) u += 2;
  const IN = 0.42, OUT = 1.08;
  if (u < 2 - D) {
    const p = u / (2 - D), e = p * p * (3 - 2 * p);
    return [side * (IN + (OUT - IN) * e), 0.06 * Math.sin(Math.PI * p)];
  }
  const p = (u - (2 - D)) / D, e = p * p * (3 - 2 * p);
  return [side * (OUT + (IN - OUT) * e), -0.2 * Math.sin(Math.PI * p)];
}
function ballPos(f, t, D, g) {
  const land = (f.k + f.v) % 2, from = f.k % 2;
  if (f.v === 2) return handPos(from, t, D);
  const c = f.k + f.v - dwellFor(f.v, D);
  if (t >= c) return handPos(land, t, D);
  const a = handPos(from, f.k, D), b = handPos(land, c, D), T = c - f.k, s = t - f.k;
  const vy = (b[1] - a[1]) / T + g * T / 2;
  return [a[0] + (b[0] - a[0]) * s / T, a[1] + vy * s - g * s * s / 2];
}

// ---------------------------------------------------------------- sound
let actx = null, soundOn = false;
function click(h, v) {
  if (!soundOn || !actx) return;
  const t = actx.currentTime, o = actx.createOscillator(), gn = actx.createGain();
  o.type = 'sine'; o.frequency.value = (h ? 660 : 495) * (v === 0 ? 0 : 1);
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.18, t + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(gn).connect(actx.destination); o.start(t); o.stop(t + 0.1);
}

// ---------------------------------------------------------------- the stage
const stage = $('stage'), sctx = stage.getContext('2d');
const lad = $('ladder'), lctx = lad.getContext('2d');
let mode = 'pattern';            // or 'live'
let pattern = [3], E = null, now = 0, bps = 2.6, D = 1.2, g = 1, maxV = 3, paused = false, broken = null;

function fitCanvas(c, h) {
  const r = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth;
  if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  return r;
}
function setGravity(top) {
  // heights to scale within a pattern: the tallest throw just reaches the top of the stage
  maxV = Math.max(3, top);
  const T = maxV - dwellFor(maxV, D);
  g = 8 * 1.92 / (T * T);
}

function startPattern(t) {
  pattern = t; broken = null; mode = 'pattern';
  const n = t.length;
  E = makeEngine(k => t[((k % n) + n) % n], Math.max(...t) * 3 + n * 2 + 4);
  E.dwell = D; E.process(-1);
  E.onThrow = (k, v) => click(k % 2, v);
  now = 0; setGravity(Math.max(...t));
  drawSlots();
}

// --- live mode: the next throw comes from the visitor
let liveB = 3, liveH = 5, queue = [], liveMsg = '', liveHist = [], found = [];
function liveLegal(k, v) { return v >= 1 && v <= liveH && !E.landing.has(k + v); }
function liveDefault(k) { for (let v = 1; v <= liveH + 1; v++) if (!E.landing.has(k + v)) return v; return liveH; }
function startLive() {
  mode = 'live'; broken = null; queue = []; liveHist = []; found = [];
  E = makeEngine((k, has) => {
    if (k < 0) return liveB;
    if (!has) { if (queue.length && queue[0] === 0) queue.shift(); return 0; }
    while (queue.length) {
      const v = queue.shift();
      if (liveLegal(k, v)) return v;
      flash(v === 0 ? 'A ball is arriving: that hand can’t throw a 0 now.' : `A ${S.DIG[v]} now would land on top of another ball. Skipped it.`);
      break;
    }
    return liveDefault(k);
  }, liveB * 3 + 4);
  E.dwell = D; E.process(-1);
  E.onThrow = (k, v) => { click(k % 2, v); afterLiveThrow(k, v); };
  now = 0; setGravity(liveH);
  drawSlots(); drawGraph(); updateLive();
}
function flash(m) { liveMsg = m; $('liveMsg').textContent = m; clearTimeout(flash.t); flash.t = setTimeout(() => { $('liveMsg').textContent = ''; }, 2600); }
function stateMask(fromBeat) { let m = 0; for (let j = 0; j < liveH + 1; j++) if (E.landing.has(fromBeat + j)) m |= 1 << j; return m; }
function afterLiveThrow(k, v) {
  const m = stateMask(k + 1);
  liveHist.push({ k, v, m });
  if (liveHist.length > 60) liveHist.shift();
  // did we come back to a state we were in? then the throws in between are a pattern
  for (let i = liveHist.length - 2; i >= 0 && i >= liveHist.length - 24; i--) {
    if (liveHist[i].m === m) {
      const seg = liveHist.slice(i + 1).map(x => x.v);
      const p = S.canonical(S.primitive(seg));
      if (!(p.length === 1 && p[0] === liveB)) {
        const s = S.fmt(p);
        if (found[0] !== s) { found = [s, ...found.filter(x => x !== s)].slice(0, 8); renderFound(s); }
      }
      break;
    }
  }
}
function renderFound(latest) {
  $('found').innerHTML = found.map(s => `<button class="chip" data-p="${s}" title="Watch it as a pattern">${s}</button>`).join(' ');
  $('foundMsg').textContent = `You just juggled ${latest}: you left a state and came back to it, so those throws repeat forever.`;
}
$('found').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { $('ss').value = b.dataset.p; apply(); stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); } };
function pressThrow(v) {
  if (mode !== 'live') return;
  if (queue.length >= 8) return flash('Eight throws queued is plenty.');
  queue.push(v); updateLive();
}

// ---------------------------------------------------------------- drawing the juggler
let ballsOnly = false; // used only to draw the preview's trails
function drawStage() {
  const r = fitCanvas(stage, stage.clientWidth * 0.75);
  const W = stage.width, H = stage.height;
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, W, H);
  const sc = Math.min(W / 3.2, H / 3.3), cx = W / 2, cy = H * 0.66;
  const X = x => cx + x * sc, Y = y => cy - y * sc;
  const ink = css('--ink'), mute = css('--mute'), line = css('--line');
  // floor
  sctx.strokeStyle = line; sctx.lineWidth = 2 * r;
  sctx.beginPath(); sctx.moveTo(X(-1.5), Y(-0.98)); sctx.lineTo(X(1.5), Y(-0.98)); sctx.stroke();
  const hp = [handPos(0, now, D), handPos(1, now, D)];
  if (!ballsOnly) {
  // body
  sctx.strokeStyle = mute; sctx.lineCap = 'round'; sctx.lineJoin = 'round';
  sctx.lineWidth = 10 * r * sc / 160;
  const sh = [[-0.48, 0.62], [0.48, 0.62]];
  sctx.beginPath(); sctx.moveTo(X(0), Y(0.66)); sctx.lineTo(X(0), Y(-0.55)); sctx.stroke();
  sctx.beginPath(); sctx.moveTo(X(-0.25), Y(-0.98)); sctx.lineTo(X(0), Y(-0.5)); sctx.lineTo(X(0.25), Y(-0.98)); sctx.stroke();
  sctx.beginPath(); sctx.moveTo(X(sh[0][0]), Y(sh[0][1])); sctx.lineTo(X(sh[1][0]), Y(sh[1][1])); sctx.stroke();
  sctx.beginPath(); sctx.arc(X(0), Y(0.92), 0.2 * sc, 0, 7); sctx.stroke();
  for (let h = 0; h < 2; h++) {
    const s = sh[h], p = hp[h];
    const el = [s[0] + (p[0] - s[0]) * 0.35 + (h ? 0.18 : -0.18), (s[1] + p[1]) / 2 - 0.2];
    sctx.beginPath(); sctx.moveTo(X(s[0]), Y(s[1])); sctx.lineTo(X(el[0]), Y(el[1])); sctx.lineTo(X(p[0]), Y(p[1] - 0.05)); sctx.stroke();
  }
  }
  // balls
  const br = 0.085 * sc;
  for (const f of E.flights) {
    if (!(f.k <= now && now < f.k + f.v)) continue;
    const p = ballPos(f, now, D, g);
    sctx.fillStyle = BALL[f.ball % BALL.length];
    sctx.beginPath(); sctx.arc(X(p[0]), Y(p[1] + 0.06), br, 0, 7); sctx.fill();
  }
  if (ballsOnly) return;
  // hands on top
  sctx.fillStyle = ink;
  for (const p of hp) { sctx.beginPath(); sctx.ellipse(X(p[0]), Y(p[1] - 0.03), 0.13 * sc, 0.055 * sc, 0, 0, 7); sctx.fill(); }
  // labels
  sctx.fillStyle = mute; sctx.font = `${13 * r}px "Work Sans",sans-serif`; sctx.textAlign = 'center';
  sctx.fillText('right hand', X(-1.05), Y(-0.6)); sctx.fillText('left hand', X(1.05), Y(-0.6));
  if (mode === 'pattern') {
    const n = pattern.length, k = Math.floor(now), i = ((k % n) + n) % n;
    sctx.font = `600 ${22 * r}px Fraunces,Georgia,serif`; sctx.textAlign = 'left';
    let x = 14 * r;
    pattern.forEach((v, j) => {
      sctx.fillStyle = j === i ? css('--acc') : mute;
      const s = S.DIG[v]; sctx.fillText(s, x, 30 * r); x += sctx.measureText(s).width + 5 * r;
    });
  }
}

// The ladder: time runs left to right, one row per hand, an arc for every throw.
function drawLadder() {
  const r = fitCanvas(lad, 150);
  const W = lad.width, H = lad.height;
  lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, W, H);
  const mute = css('--mute'), line = css('--line'), ink = css('--ink'), bad = css('--bad');
  const rows = [H * 0.3, H * 0.74];
  lctx.font = `${12 * r}px "Work Sans",sans-serif`;
  if (broken) return drawBroken(r, W, H, rows);
  const span = Math.max(14, maxV + 6), px = W / span, x0 = W * 0.18;
  const X = k => x0 + (k - now) * px;
  lctx.strokeStyle = line; lctx.lineWidth = 1 * r;
  for (const y of rows) { lctx.beginPath(); lctx.moveTo(0, y); lctx.lineTo(W, y); lctx.stroke(); }
  const k0 = Math.floor(now - x0 / px) - 1, k1 = Math.ceil(now + (W - x0) / px) + 1;
  // past throws from the log, future throws from the source (pattern) or the queue preview (live)
  const items = [];
  for (const e of E.log) if (e.k >= k0 - maxV && e.k <= k1) items.push(e);
  if (mode === 'pattern') {
    const n = pattern.length;
    for (let k = E.k; k <= k1; k++) items.push({ k, v: pattern[((k % n) + n) % n], ghost: true });
  }
  for (const e of items) {
    const y0 = rows[e.k % 2 === 0 ? 0 : 1];
    lctx.fillStyle = e.ghost ? mute : ink; lctx.textAlign = 'center';
    if (e.v === 0) { lctx.fillStyle = mute; lctx.fillText('0', X(e.k), y0 + (e.k % 2 ? 22 : -12) * r); continue; }
    const y1 = rows[(e.k + e.v) % 2 === 0 ? 0 : 1], xa = X(e.k), xb = X(e.k + e.v);
    lctx.strokeStyle = e.ball !== undefined ? BALL[e.ball % BALL.length] : mute;
    lctx.globalAlpha = e.ghost ? 0.45 : (e.k + e.v < now ? 0.35 : 1);
    lctx.lineWidth = 2.2 * r; lctx.beginPath(); lctx.moveTo(xa, y0);
    if (y0 === y1) { const up = y0 === rows[0] ? -1 : 1; lctx.quadraticCurveTo((xa + xb) / 2, y0 + up * Math.min(40 * r, 6 * r * e.v), xb, y1); }
    else lctx.quadraticCurveTo((xa + xb) / 2, (y0 + y1) / 2, xb, y1);
    lctx.stroke(); lctx.globalAlpha = 1;
    lctx.fillStyle = e.ghost ? mute : ink; lctx.fillText(S.DIG[e.v], xa, y0 + (e.k % 2 ? 22 : -12) * r);
  }
  for (let k = k0; k <= k1; k++) { lctx.fillStyle = line; lctx.beginPath(); lctx.arc(X(k), rows[k % 2 === 0 ? 0 : 1], 3 * r, 0, 7); lctx.fill(); }
  lctx.strokeStyle = css('--acc'); lctx.lineWidth = 2 * r; lctx.beginPath(); lctx.moveTo(X(now), 4 * r); lctx.lineTo(X(now), H - 4 * r); lctx.stroke();
}
function drawBroken(r, W, H, rows) {
  const t = broken.t, n = t.length, top = Math.max(...t);
  const k0 = -top, k1 = Math.max(3 * n, 10), span = k1 - k0 + 1, px = W / (span + 1);
  const X = k => (k - k0 + 1) * px;
  const mute = css('--mute'), line = css('--line'), ink = css('--ink'), bad = css('--bad');
  lctx.strokeStyle = line; lctx.lineWidth = r;
  for (const y of rows) { lctx.beginPath(); lctx.moveTo(0, y); lctx.lineTo(W, y); lctx.stroke(); }
  const arrive = new Map();
  for (let k = k0; k <= k1; k++) {
    const v = t[((k % n) + n) % n], y0 = rows[((k % 2) + 2) % 2];
    lctx.fillStyle = k < 0 ? mute : ink; lctx.textAlign = 'center';
    lctx.fillText(S.DIG[v], X(k), y0 + (((k % 2) + 2) % 2 ? 22 : -12) * r);
    if (!v) continue;
    arrive.set(k + v, (arrive.get(k + v) || 0) + 1);
    const y1 = rows[(((k + v) % 2) + 2) % 2], xa = X(k), xb = X(k + v);
    lctx.strokeStyle = mute; lctx.globalAlpha = k < 0 ? 0.35 : 0.8; lctx.lineWidth = 2 * r;
    lctx.beginPath(); lctx.moveTo(xa, y0);
    if (y0 === y1) { const up = y0 === rows[0] ? -1 : 1; lctx.quadraticCurveTo((xa + xb) / 2, y0 + up * Math.min(40 * r, 6 * r * v), xb, y1); }
    else lctx.quadraticCurveTo((xa + xb) / 2, (y0 + y1) / 2, xb, y1);
    lctx.stroke(); lctx.globalAlpha = 1;
  }
  for (let k = 0; k <= k1; k++) {
    const a = arrive.get(k) || 0, v = t[k % n], y = rows[k % 2];
    if (a > 1) { lctx.strokeStyle = bad; lctx.lineWidth = 3 * r; lctx.beginPath(); lctx.arc(X(k), y, 9 * r, 0, 7); lctx.stroke(); lctx.fillStyle = bad; lctx.fillText(a + ' land', X(k), y + (k % 2 ? 38 : -28) * r); }
    else if (a === 0 && v > 0) { lctx.strokeStyle = bad; lctx.setLineDash([3 * r, 3 * r]); lctx.lineWidth = 2 * r; lctx.beginPath(); lctx.arc(X(k), y, 9 * r, 0, 7); lctx.stroke(); lctx.setLineDash([]); lctx.fillStyle = bad; lctx.fillText('no ball', X(k), y + (k % 2 ? 38 : -28) * r); }
    else { lctx.fillStyle = line; lctx.beginPath(); lctx.arc(X(k), y, 3 * r, 0, 7); lctx.fill(); }
  }
}

// ---------------------------------------------------------------- slots: the state, shown live
function drawSlots() {
  const el = $('slots');
  const H = Math.max(maxV, mode === 'live' ? liveH : 0);
  const k = E.k; // next beat to be thrown
  let html = '';
  for (let j = 0; j < H; j++) {
    const b = E.landing.get(k + j);
    html += `<span class="slot${b !== undefined ? ' full' : ''}" style="${b !== undefined ? `--c:${BALL[b % BALL.length]}` : ''}" title="${j === 0 ? 'the next beat' : j + ' beats after that'}">${b !== undefined ? '' : ''}</span>`;
  }
  el.innerHTML = html;
  if (mode === 'live') { drawGraph(); updateLive(); }
}

// ---------------------------------------------------------------- live controls
function updateLive() {
  if (mode !== 'live') return;
  const k = E.k;
  // the state after everything already queued
  let m = stateMask(k), ok = true;
  for (const v of queue) { const nm = S.step(m, v, liveH); if (nm < 0) { ok = false; break; } m = nm; }
  document.querySelectorAll('#throwBtns button').forEach(b => {
    const v = +b.dataset.v;
    const legal = ok && S.step(m, v, liveH) >= 0;
    b.disabled = !legal || v > liveH;
    b.hidden = v > liveH;
  });
  $('queue').textContent = queue.length ? 'Coming up: ' + queue.map(v => S.DIG[v]).join(' ') : 'Nothing queued: the juggler keeps it going on its own.';
}

// State graph: every arrangement of liveB balls in liveH slots, around a circle.
const gr = $('graph'), gctx = gr.getContext('2d');
function drawGraph() {
  if (mode !== 'live') return;
  const r = fitCanvas(gr, gr.clientWidth);
  const W = gr.width, Hh = gr.height;
  gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.clearRect(0, 0, W, Hh);
  const st = S.states(liveB, liveH), N = st.length;
  const ground = (1 << liveB) - 1;
  // ground state at the top, then by how "excited" (spread out) a state is
  const order = st.slice().sort((a, b) => (a === ground ? -1 : b === ground ? 1 : a - b));
  const R = Math.min(W, Hh) * 0.4, cx = W / 2, cy = Hh / 2;
  const pos = new Map(order.map((m, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / N; return [m, [cx + R * Math.cos(a), cy + R * Math.sin(a)]]; }));
  const cur = stateMask(E.k) & ((1 << liveH) - 1);
  const ink = css('--ink'), mute = css('--mute'), line = css('--line'), acc = css('--acc');
  gctx.lineWidth = r;
  for (const m of st) for (let v = 0; v <= liveH; v++) {
    const nm = S.step(m, v, liveH); if (nm < 0 || nm === m) continue;
    const a = pos.get(m), b = pos.get(nm);
    gctx.strokeStyle = line; gctx.globalAlpha = 0.7; gctx.beginPath(); gctx.moveTo(a[0], a[1]); gctx.lineTo(b[0], b[1]); gctx.stroke();
  }
  gctx.globalAlpha = 1;
  // recent path
  const recent = liveHist.slice(-10);
  for (let i = 1; i < recent.length; i++) {
    const a = pos.get(recent[i - 1].m & ((1 << liveH) - 1)), b = pos.get(recent[i].m & ((1 << liveH) - 1));
    if (!a || !b) continue;
    gctx.strokeStyle = acc; gctx.globalAlpha = 0.25 + 0.75 * i / recent.length; gctx.lineWidth = 3 * r;
    gctx.beginPath(); gctx.moveTo(a[0], a[1]); gctx.lineTo(b[0], b[1]); gctx.stroke();
  }
  gctx.globalAlpha = 1;
  // edges out of the current state, labelled with their throw
  const a = pos.get(cur);
  if (a) for (let v = 0; v <= liveH; v++) {
    const nm = S.step(cur, v, liveH); if (nm < 0) continue;
    const b = pos.get(nm);
    gctx.strokeStyle = ink; gctx.lineWidth = 1.6 * r;
    if (nm === cur) {
      const lx = a[0] + (a[0] - cx) * 0.14, ly = a[1] + (a[1] - cy) * 0.14;
      gctx.beginPath(); gctx.arc(lx, ly, 14 * r, 0, 7); gctx.stroke();
      gctx.fillStyle = ink; gctx.font = `600 ${12 * r}px "Work Sans",sans-serif`; gctx.textAlign = 'center'; gctx.textBaseline = 'middle';
      gctx.fillText(S.DIG[v], lx + (a[0] - cx) * 0.06, ly + (a[1] - cy) * 0.06); continue;
    }
    gctx.beginPath(); gctx.moveTo(a[0], a[1]); gctx.lineTo(b[0], b[1]); gctx.stroke();
    const mx = a[0] + (b[0] - a[0]) * 0.32, my = a[1] + (b[1] - a[1]) * 0.32;
    gctx.fillStyle = css('--card'); gctx.beginPath(); gctx.arc(mx, my, 9 * r, 0, 7); gctx.fill();
    gctx.fillStyle = ink; gctx.font = `600 ${12 * r}px "Work Sans",sans-serif`; gctx.textAlign = 'center'; gctx.textBaseline = 'middle';
    gctx.fillText(S.DIG[v], mx, my);
  }
  // nodes: a little row of slots each
  const cw = Math.min(13 * r, (2 * Math.PI * R / N) / (liveH + 1.5)), chh = cw * 1.3;
  for (const m of st) {
    const p = pos.get(m), w = liveH * cw;
    const isCur = m === cur;
    gctx.fillStyle = css('--card'); gctx.strokeStyle = isCur ? acc : line; gctx.lineWidth = (isCur ? 3 : 1) * r;
    gctx.beginPath(); gctx.roundRect(p[0] - w / 2 - 3 * r, p[1] - chh / 2 - 3 * r, w + 6 * r, chh + 6 * r, 4 * r); gctx.fill(); gctx.stroke();
    for (let j = 0; j < liveH; j++) {
      gctx.fillStyle = (m >> j) & 1 ? (isCur ? acc : mute) : 'transparent';
      gctx.strokeStyle = line; gctx.lineWidth = r;
      gctx.beginPath(); gctx.rect(p[0] - w / 2 + j * cw + 1, p[1] - chh / 2, cw - 2, chh); gctx.fill(); gctx.stroke();
    }
  }
  gctx.textBaseline = 'alphabetic';
}

// ---------------------------------------------------------------- the pattern panel
const andList = a => a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function apply() {
  const p = S.parse($('ss').value), msg = $('verdict');
  sel = -1;
  if (p.error) { msg.innerHTML = p.error; msg.className = 'msg bad'; return; }
  const t = p.throws, c = S.check(t);
  if (c.valid && c.sum === 0) { msg.textContent = 'All zeros: an empty-handed juggler. Valid, and very restful.'; msg.className = 'msg'; return; }
  if (!c.valid) {
    broken = { t, c };
    const why = !c.wholeAverage
      ? `The throws add up to ${c.sum} over ${c.n} beats, an average of ${(c.sum / c.n).toFixed(2).replace(/\.?0+$/, '')}. A pattern’s average is its number of balls, so it has to be whole.`
      : `The average is a whole ${c.sum / c.n}, but ${c.collisions.map(x => `the throws on beats ${andList(x.from.map(i => i + 1))} (${x.from.map(i => S.DIG[t[i]]).join(', ')}) ${x.from.length > 2 ? 'all ' : 'both '}land on beat ${x.beat + 1}`).join('; ')}, and ${c.empty.length === 1 ? 'beat ' + (c.empty[0] + 1) + ' gets nothing to throw' : 'beats ' + andList(c.empty.map(b => b + 1)) + ' get nothing to throw'}.`;
    msg.innerHTML = `<b>${S.fmt(t)} can’t be juggled.</b> ${why} The ladder below shows it; the juggler carries on with ${S.fmt(pattern)}.`;
    msg.className = 'msg bad';
    renderChips(t, false);
    return;
  }
  if (Math.max(...t) > 15) { msg.textContent = 'Valid, but throws above 15 won’t fit on this stage.'; msg.className = 'msg bad'; return; }
  if (mode === 'live') setMode('pattern', true);
  startPattern(t);
  const gb = S.groundBeats(t);
  msg.innerHTML = `<b>${S.fmt(t)}</b>: ${c.balls} ball${c.balls === 1 ? '' : 's'}, repeating every ${c.n} beat${c.n === 1 ? '' : 's'}. ${gb.length ? 'You can go straight into it from a plain cascade.' : 'You can’t start it straight from a cascade; it needs a few <i>transition</i> throws first.'}`;
  msg.className = 'msg';
  renderChips(t, true);
  location.replace('#' + S.fmt(t));
}

// Click two throws to swap where they land: the move that gives siteswap its name.
let sel = -1;
function renderChips(t, live) {
  const el = $('chips');
  el.innerHTML = t.map((v, i) => `<button class="chip" data-i="${i}" ${live ? '' : 'disabled'} aria-label="Throw ${i + 1}: ${v}">${S.DIG[v]}</button>`).join('');
  $('swapMsg').textContent = live ? (t.length > 1 ? 'Tap one throw, then a later one, to swap where they land.' : 'Make the pattern longer to swap anything: try 333.') : '';
}
$('chips').onclick = e => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const i = +b.dataset.i, t = pattern.slice();
  if (sel < 0) { sel = i; b.classList.add('on'); $('swapMsg').textContent = `Now tap another throw to swap landing beats with throw ${i + 1}.`; return; }
  if (sel === i) { sel = -1; b.classList.remove('on'); $('swapMsg').textContent = 'Tap one throw, then a later one, to swap where they land.'; return; }
  let a = Math.min(sel, i), c = Math.max(sel, i); sel = -1;
  const d = c - a, na = t[c] + d, nc = t[a] - d;
  if (nc < 0) { $('swapMsg').textContent = `Swapping would make throw ${c + 1} a ${nc}: it would have to land before it was thrown. Try a pair closer together, or a higher first throw.`; renderChips(pattern, true); return; }
  t[a] = na; t[c] = nc;
  $('ss').value = S.fmt(t); apply();
  $('swapMsg').textContent = `Throw ${a + 1} now lands where throw ${c + 1} did, and the other way round: ${S.fmt(t)}. Still ${S.check(t).balls} balls; swapping never breaks a pattern.`;
};

$('ss').addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
$('go').onclick = apply;
$('presets').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { $('ss').value = b.dataset.p; apply(); } };
$('speed').oninput = e => { bps = +e.target.value; $('speedV').textContent = bps.toFixed(1); };
$('dwell').oninput = e => { D = +e.target.value; $('dwellV').textContent = (D / 2 * 100).toFixed(0) + '%'; if (E) { setGravity(mode === 'live' ? liveH : Math.max(...pattern)); } shannon(); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Play' : 'Pause'; $('pause').setAttribute('aria-pressed', paused); };
$('sound').onclick = () => {
  soundOn = !soundOn; if (soundOn && !actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  $('sound').textContent = soundOn ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', soundOn);
};

function setMode(m, quiet) {
  document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === m); b.setAttribute('aria-pressed', b.dataset.mode === m); });
  $('patternSide').hidden = m !== 'pattern'; $('liveSide').hidden = m !== 'live'; $('graphCard').hidden = m !== 'live';
  if (m === 'live' && !quiet) startLive();
  if (m === 'pattern' && !quiet) startPattern(pattern);
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('goLive').onclick = () => { setMode('live'); stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); };
$('throwBtns').innerHTML = [...Array(10).keys()].map(v => `<button data-v="${v}">${v}</button>`).join('');
$('throwBtns').onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) pressThrow(+b.dataset.v); };
function heightOptions() {
  const el = $('liveH'), lo = liveB + 1, hi = Math.min(9, liveB + 4);
  liveH = Math.min(hi, Math.max(lo, liveH));
  el.innerHTML = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map(h => `<option value="${h}"${h === liveH ? ' selected' : ''}>${h}</option>`).join('');
}
$('liveB').onchange = e => { liveB = +e.target.value; liveH = liveB + 2; heightOptions(); startLive(); };
$('liveH').onchange = e => { liveH = +e.target.value; startLive(); };
heightOptions();
$('clearQ').onclick = () => { queue = []; updateLive(); };
document.addEventListener('keydown', e => {
  if (mode !== 'live' || e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) { pressThrow(+e.key); e.preventDefault(); }
});

// ---------------------------------------------------------------- Shannon
function shannon() {
  const b = 3, Dd = D, F = b - Dd, V = 2 - Dd;
  $('shD').textContent = Dd.toFixed(2); $('shF').textContent = F.toFixed(2); $('shV').textContent = V.toFixed(2);
  $('shL').textContent = ((F + Dd) / (V + Dd)).toFixed(2); $('shR').textContent = '3 / 2 = 1.50';
  $('shRatio').textContent = (Dd / 2 * 100).toFixed(0) + '%';
  const c = $('shBar'), r = fitCanvas(c, 92), x = c.getContext('2d'), W = c.width, H = c.height;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  const u = (W - 70 * r) / 3, x0 = 62 * r;
  const bar = (y, segs, label) => {
    x.fillStyle = css('--mute'); x.font = `${12 * r}px "Work Sans",sans-serif`; x.textAlign = 'left'; x.fillText(label, 0, y + 15 * r);
    let px = x0;
    for (const [len, col, txt] of segs) {
      x.fillStyle = col; x.fillRect(px, y, len * u - 2 * r, 22 * r);
      x.fillStyle = '#fff'; x.textAlign = 'center'; if (len * u > 40 * r) x.fillText(txt, px + len * u / 2, y + 15 * r);
      px += len * u;
    }
  };
  bar(6 * r, [[Dd, BALL[0], 'held ' + Dd.toFixed(2)], [V, css('--line'), 'empty ' + V.toFixed(2)]], 'a hand');
  x.fillStyle = css('--mute');
  bar(50 * r, [[Dd, BALL[0], 'held ' + Dd.toFixed(2)], [F, BALL[1], 'flying ' + F.toFixed(2)]], 'a ball');
}

// ---------------------------------------------------------------- counting and finding
function countTable() {
  const N = 6, B = 5;
  let h = '<tr><th>balls</th>' + [...Array(N).keys()].map(i => `<th>period ${i + 1}</th>`).join('') + '</tr>';
  for (let b = 1; b <= B; b++) {
    h += `<tr><th>${b}</th>`;
    for (let n = 1; n <= N; n++) {
      const f = S.formula(n, b);
      h += `<td data-n="${n}" data-b="${b}" title="(${b + 1})^${n} − ${b}^${n}">${f.toLocaleString('en')}</td>`;
    }
    h += '</tr>';
  }
  $('count').innerHTML = h;
}
$('verify').onclick = () => {
  const cells = [...document.querySelectorAll('#count td')];
  let i = 0, ok = 0, t0 = performance.now();
  $('verify').disabled = true;
  const stepV = () => {
    const end = performance.now() + 30;
    while (i < cells.length && performance.now() < end) {
      const c = cells[i++], n = +c.dataset.n, b = +c.dataset.b;
      const found = S.countExact(n, b);
      const good = found === S.formula(n, b);
      if (good) ok++;
      c.classList.add(good ? 'ok' : 'no');
      c.textContent = found.toLocaleString('en') + (good ? ' ✓' : ' ✗');
    }
    if (i < cells.length) return requestAnimationFrame(stepV);
    $('verifyMsg').textContent = `Searched every string of throws for all ${cells.length} cells in ${Math.max(1, Math.round(performance.now() - t0))} ms: ${ok} of ${cells.length} counts match the formula exactly.`;
    $('verify').disabled = false;
  };
  stepV();
};
function finder() {
  const b = +$('fb').value, n = +$('fn').value, h = +$('fh').value;
  const res = S.list(b, n, h, 300);
  $('fhV').textContent = h;
  const el = $('flist');
  if (b * n === 0) { el.innerHTML = ''; return; }
  el.innerHTML = res.patterns.map(s => `<button class="chip" data-p="${s}">${s}</button>`).join(' ') || '<span class="note">None. Allow higher throws.</span>';
  $('fMsg').textContent = `${res.capped ? 'The first ' : ''}${res.patterns.length} pattern${res.patterns.length === 1 ? '' : 's'} with ${b} ball${b === 1 ? '' : 's'}, period exactly ${n}, no throw higher than ${S.DIG[h]}, written in the rotation that starts highest. Tap one to juggle it.`;
}
['fb', 'fn', 'fh'].forEach(id => $(id).oninput = finder);
$('flist').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { $('ss').value = b.dataset.p; setMode('pattern', true); apply(); stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); } };

// ---------------------------------------------------------------- loop
let last = performance.now(), lastBeat = null;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (!paused && !document.hidden) now += dt * bps * (reduce ? 0.5 : 1);
  E.dwell = D;
  E.process(Math.floor(now));
  if (lastBeat !== E.k) { lastBeat = E.k; drawSlots(); }
  drawStage(); drawLadder();
  requestAnimationFrame(frame);
}

// start
const fromHash = decodeURIComponent(location.hash.slice(1));
$('ss').value = fromHash && !S.parse(fromHash).error ? fromHash : '3';
startPattern([3]); apply(); if (broken) { $('ss').value = '3'; apply(); }
countTable(); finder(); shannon();
$('speed').dispatchEvent(new Event('input')); $('dwell').dispatchEvent(new Event('input'));
window.__jug = { get E() { return E; }, set now(v) { now = v; }, get now() { return now; }, pause(p) { paused = p; }, set ballsOnly(v) { ballsOnly = v; }, frame: () => { E.process(Math.floor(now)); drawSlots(); drawStage(); drawLadder(); } };
requestAnimationFrame(frame);
addEventListener('resize', () => { drawGraph(); shannon(); });
