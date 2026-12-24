// app.js: the three canvases on the Tadpoles and horseshoes page.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const TAU = 2 * Math.PI;

// ---------- colours from CSS (canvas can't read light-dark() directly) ----------
const probe = $('probe');
function css(name) { probe.style.color = `var(${name})`; return getComputedStyle(probe).color; }
let COL = {};
function readColours() {
  COL = { sky: css('--sky'), ink: css('--ink'), mute: css('--mute'), grid: css('--grid'), sun: css('--sun'),
    planet: css('--planet'), acc: css('--acc'), wall: css('--wall'), band: css('--band'), lp: css('--lp'), ok: css('--ok') };
  COL.dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const m = COL.wall.match(/[\d.]+/g); COL.wallRGBA = m.map(Number); if (COL.wallRGBA.length < 4) COL.wallRGBA.push(1);
  const b = COL.band.match(/[\d.]+/g); COL.bandRGBA = b.map(Number); if (COL.bandRGBA.length < 4) COL.bandRGBA.push(1);
}
readColours();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); field.key = ''; });
const PALETTE = ['#e4572e', '#2a9d8f', '#e9a03b', '#8e6cc9', '#3a86ff', '#d1495b', '#5c9e3b', '#c77d2e'];

function fitCanvas(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  return d;
}

// ---------- the systems ----------
const SYS = {
  earth: { mu: 3.04e-6, period: 365.256, unit: 'year', big: 'Sun', small: 'Earth',
    pre: { tadpole: 0.6, horseshoe: 1.0, qs: 0.1 } },
  jupiter: { mu: 9.539e-4, period: 11.862 * 365.256, unit: 'year', big: 'Sun', small: 'Jupiter',
    pre: { tadpole: 0.6, horseshoe: 0.85, qs: 0.2 } },
  moon: { mu: 0.01215, period: 27.3217, unit: 'day', big: 'Earth', small: 'Moon',
    pre: { tadpole: 0.6, horseshoe: null, qs: null } },
  pluto: { mu: 0.1218 / 1.1218, period: 6.3872, unit: 'day', big: 'Pluto', small: 'Charon',
    pre: { tadpole: 0.6, horseshoe: null, qs: null } },
  own: { mu: 0.01, period: 365.256, unit: 'orbit', big: 'Big body', small: 'Small body',
    pre: { tadpole: 0.6, horseshoe: 1.0, qs: 0.15 } }
};

const S = {
  sysKey: 'jupiter', mu: SYS.jupiter.mu, L: null,
  parts: [], T: 0, playing: true, speed: 2, frame: 'rot', k: 1, R: 1.45, centre: 'bary',
  pending: null, sel: null
};

// ---------- mapping between the turning frame and the screen ----------
const sky = $('sky'), g = sky.getContext('2d');
let W = 0, H = 0, scale = 1, dpr = 1;
function stretchFwd(x, y) {
  if (S.k === 1) return [x, y];
  const r = Math.hypot(x, y), r2 = 1 + S.k * (r - 1);
  if (r2 <= 0 || r === 0) return null;
  return [x * r2 / r, y * r2 / r];
}
function stretchInv(x, y) {
  if (S.k === 1) return [x, y];
  const r2 = Math.hypot(x, y), r = 1 + (r2 - 1) / S.k;
  if (r2 === 0) return [0, 0];
  return [x * r / r2, y * r / r2];
}
function rot(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
function viewCentre() {
  if (S.centre === 'bary') return [0, 0];
  let p = [1 - S.mu, 0];
  if (S.frame === 'fix') p = rot(p[0], p[1], S.T);
  return stretchFwd(p[0], p[1]) || [0, 0];
}
let VC = [0, 0];
// rotating-frame point at time t -> screen px (or null)
function toScreen(x, y, t) {
  if (S.frame === 'fix') [x, y] = rot(x, y, t);
  const q = stretchFwd(x, y); if (!q) return null;
  return [W / 2 + (q[0] - VC[0]) * scale, H / 2 - (q[1] - VC[1]) * scale];
}
function fromScreen(px, py) {
  let x = (px - W / 2) / scale + VC[0], y = -(py - H / 2) / scale + VC[1];
  [x, y] = stretchInv(x, y);
  if (S.frame === 'fix') [x, y] = rot(x, y, -S.T);
  return [x, y];
}

// ---------- the forbidden zone and the Lagrange contour lines ----------
const field = { cv: document.createElement('canvas'), key: '' };
function drawField(C) {
  const f = 3 * dpr, w = Math.ceil(W / f), h = Math.ceil(H / f);
  const key = [w, h, S.mu, S.k, S.R, S.centre, S.frame, S.frame === 'fix' ? S.T : 0, C, COL.wall].join('|');
  if (key !== field.key) {
    field.key = key;
    const cv = field.cv; cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'), img = cx.createImageData(w, h), d = img.data;
    const Cs = [...new Set(S.L.map(p => p.C))].sort((a, b) => a - b);
    const band = new Int8Array(w * h), om = new Float64Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const [x, y] = fromScreen((i + 0.5) * f, (j + 0.5) * f);
      const o = 2 * Orbits.potential(S.mu, x, y);
      om[j * w + i] = o;
      let b = 0; for (const c of Cs) if (o > c) b++;
      band[j * w + i] = b;
    }
    const [wr, wg, wb, wa] = COL.wallRGBA, [br, bg, bb, ba] = COL.bandRGBA;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = j * w + i, q = 4 * n;
      if (C !== null && om[n] < C) { d[q] = wr; d[q + 1] = wg; d[q + 2] = wb; d[q + 3] = wa * 255 * 1.6; }
      const b = band[n];
      if ((i + 1 < w && band[n + 1] !== b) || (j + 1 < h && band[n + w] !== b)) {
        d[q] = br; d[q + 1] = bg; d[q + 2] = bb; d[q + 3] = Math.max(d[q + 3], ba * 255);
      }
    }
    cx.putImageData(img, 0, 0);
  }
  g.imageSmoothingEnabled = true;
  g.drawImage(field.cv, 0, 0, field.cv.width * f, field.cv.height * f);
}

// ---------- asteroids ----------
const TRAIL = 6000;
function addParticle(x, y, vx, vy, colour) {
  const p = Orbits.Particle(S.mu, x, y, vx, vy, 1e-10);
  const a = { p, C0: Orbits.jacobi(S.mu, p.s), born: S.T, tr: new Float64Array(3 * TRAIL), n: 0, head: 0,
    colour: colour || PALETTE[S.parts.length % PALETTE.length], dead: false, last: null };
  record(a, true);
  S.parts.push(a);
  if (S.parts.length > 80) S.parts.shift();
  S.sel = a;
  return a;
}
function record(a, force) {
  const s = a.p.s, t = S.T;
  if (!force && a.last) {
    const p1 = toScreenRaw(s[0], s[1], t), p0 = toScreenRaw(a.last[0], a.last[1], a.last[2]);
    const moved = p1 && p0 ? Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) : 99;
    if (moved < 1.2 * dpr && !(S.frame === 'fix' && t - a.last[2] > TAU / 90)) return;
  }
  const i = a.head; a.tr[3 * i] = s[0]; a.tr[3 * i + 1] = s[1]; a.tr[3 * i + 2] = t;
  a.head = (i + 1) % TRAIL; a.n = Math.min(TRAIL, a.n + 1); a.last = [s[0], s[1], t];
}
function toScreenRaw(x, y, t) { return toScreen(x, y, t); }
function circVel(x, y) {
  const r = Math.hypot(x + S.mu, y), w = Math.sqrt((1 - S.mu) / r) / r - 1;
  return [-w * y, w * (x + S.mu)];
}
function clearTrails() { for (const a of S.parts) { a.n = 0; a.head = 0; a.last = null; record(a, true); } field.key = ''; }

function step(dt) {
  // advance every asteroid by dt in small chunks so the trail is sampled finely
  const chunk = TAU / 60;
  let left = dt;
  const t0 = performance.now();
  while (left > 1e-12) {
    const h = Math.min(chunk, left);
    S.T += h; left -= h;
    for (const a of S.parts) {
      if (a.dead) continue;
      a.p.advance(h);
      const s = a.p.s;
      if (a.p.crashed || !isFinite(s[0]) || Math.hypot(s[0], s[1]) > 6) { a.dead = true; a.deadAt = S.T; }
      record(a, false);
    }
    if (performance.now() - t0 > 30) { break; } // keep the page responsive; time just runs slower
  }
}

// ---------- presets ----------
function preset(kind) {
  const sys = SYS[S.sysKey], mu = S.mu, s = Math.sqrt(mu), L = S.L;
  const note = $('prenote'); note.textContent = '';
  const setView = (k, R, centre) => { S.k = k; S.R = R; S.centre = centre; syncView(); };
  const autoK = v => { const opts = [1, 2, 5, 10, 20, 50, 100, 200]; let best = 1; for (const o of opts) if (o <= v) best = o; return best; };
  if (kind === 'tadpole') {
    const f = sys.pre.tadpole, r = 1 + f * s, th = Math.PI / 3;
    const x = r * Math.cos(th) - mu, y = r * Math.sin(th), v = circVel(x, y);
    setView(autoK(0.3 / (f * s)), 1.45, 'bary');
    addParticle(x, y, v[0], v[1]);
    if (mu > Orbits.GASCHEAU) note.textContent = `${sys.small} has more than 3.85% of the mass, so L4 can’t hold anything. Watch it go.`;
  } else if (kind === 'horseshoe') {
    const f = sys.pre.horseshoe;
    if (f === null) { note.textContent = `In my tries ${sys.big} and ${sys.small} kept no horseshoe: everything escaped within a few dozen orbits.`; return; }
    const r = 1 + f * s, x = -r - mu, y = 0, v = circVel(x, y);
    setView(autoK(0.3 / (f * s)), 1.45, 'bary');
    addParticle(x, y, v[0], v[1]);
    if (S.sysKey === 'jupiter') note.textContent = 'Jupiter is heavy for a horseshoe: wider ones than this escaped after about a thousand orbits in my runs.';
    if (S.sysKey === 'earth') note.textContent = 'This one takes about 490 years to go round once. Turn the speed up.';
  } else if (kind === 'qs') {
    const e = sys.pre.qs;
    if (e === null) { note.textContent = `In my tries ${sys.big} and ${sys.small} kept no quasi-moon: they crashed into ${sys.small} or escaped.`; return; }
    const rp = 1 - e, vv = Math.sqrt((1 - mu) * (1 + e) / rp);
    setView(1, Math.max(0.25, 3 * e), 'small');
    addParticle(rp - mu, 0, 0, vv - rp);
  } else if (kind === 'swarm') {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const f = sys.pre.tadpole;
    setView(autoK(0.3 / (f * s)), 1.45, 'bary');
    for (let i = 0; i < 48; i++) {
      const side = i % 2 ? 1 : -1, r = 1 + (rnd() * 2 - 1) * 1.1 * f * s, th = side * (Math.PI / 3 + (rnd() * 2 - 1) * 0.35);
      const x = r * Math.cos(th) - mu, y = r * Math.sin(th), v = circVel(x, y);
      addParticle(x, y, v[0], v[1], side > 0 ? PALETTE[0] : PALETTE[1]);
    }
    note.textContent = 'Red ones start near L4 (ahead), green near L5 (behind). Some become tadpoles, some horseshoes, and a few escape.';
  } else if (kind === 'door') {
    const rH = Math.cbrt(mu / 3), x = 1 - mu - 0.5 * rH, y = 0;
    const C = L[0].C - 0.2 * (L[0].C - L[1].C), v = Math.sqrt(Math.max(0, 2 * Orbits.potential(mu, x, y) - C));
    setView(1, Math.min(1.45, Math.max(4 * rH, 0.02)), 'small');
    addParticle(x, y, 0, -v);
    note.textContent = `It circles ${sys.small} with just enough energy to squeeze through L1, the only open door, and does so after a while.`;
  }
}

// ---------- drawing ----------
function draw() {
  dpr = fitCanvas(sky); W = sky.width; H = sky.height;
  scale = Math.min(W, H) / 2 / S.R; VC = viewCentre();
  g.fillStyle = COL.sky; g.fillRect(0, 0, W, H);
  const selC = S.pending ? S.pending.C : (S.sel && !S.sel.dead ? S.sel.C0 : null);
  drawField(selC);
  // the orbit circle of the small body
  g.strokeStyle = COL.grid; g.lineWidth = 1 * dpr; g.setLineDash([4 * dpr, 4 * dpr]);
  const ro = (1 + S.k * (1 - S.mu - 1)) * scale;
  if (ro > 0) { g.beginPath(); g.arc(W / 2 - VC[0] * scale, H / 2 + VC[1] * scale, ro, 0, TAU); g.stroke(); }
  g.setLineDash([]);
  // trails
  for (const a of S.parts) {
    if (a.n < 2) continue;
    g.strokeStyle = a.colour; g.globalAlpha = a.dead ? 0.35 : (a === S.sel ? 0.95 : 0.7); g.lineWidth = (a === S.sel ? 1.6 : 1.1) * dpr;
    g.beginPath();
    let start = (a.head - a.n + TRAIL) % TRAIL, pen = false;
    for (let m = 0; m < a.n; m++) {
      const i = (start + m) % TRAIL, p = toScreen(a.tr[3 * i], a.tr[3 * i + 1], a.tr[3 * i + 2]);
      if (!p) { pen = false; continue; }
      if (pen) g.lineTo(p[0], p[1]); else { g.moveTo(p[0], p[1]); pen = true; }
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // bodies
  const sys = SYS[S.sysKey];
  const big = toScreen(-S.mu, 0, S.T) || [W / 2 - VC[0] * scale, H / 2 + VC[1] * scale];
  g.fillStyle = COL.sun; g.beginPath(); g.arc(big[0], big[1], 9 * dpr, 0, TAU); g.fill();
  const sm = toScreen(1 - S.mu, 0, S.T);
  if (sm) { g.fillStyle = COL.planet; g.beginPath(); g.arc(sm[0], sm[1], Math.max(3, Math.min(8, 3 + 2 * Math.log10(1 + S.mu * 1e4))) * dpr, 0, TAU); g.fill(); }
  // Lagrange points
  g.font = `600 ${12 * dpr}px "Work Sans",sans-serif`; g.textAlign = 'left';
  for (const p of S.L) {
    const q = toScreen(p.x, p.y, S.T); if (!q) continue;
    g.strokeStyle = COL.lp; g.lineWidth = 1.5 * dpr; const z = 4 * dpr;
    g.beginPath(); g.moveTo(q[0] - z, q[1] - z); g.lineTo(q[0] + z, q[1] + z); g.moveTo(q[0] + z, q[1] - z); g.lineTo(q[0] - z, q[1] + z); g.stroke();
    g.fillStyle = COL.lp; g.fillText(p.name, Math.min(q[0] + 6 * dpr, W - 16 * dpr), q[1] - 6 * dpr);
  }
  // asteroids
  for (const a of S.parts) {
    if (a.dead) continue;
    const q = toScreen(a.p.s[0], a.p.s[1], S.T); if (!q) continue;
    g.fillStyle = a.colour; g.beginPath(); g.arc(q[0], q[1], (a === S.sel ? 4 : 3) * dpr, 0, TAU); g.fill();
  }
  // labels
  g.fillStyle = COL.mute; g.font = `${12 * dpr}px "Work Sans",sans-serif`;
  g.fillText(sys.big, big[0] + 12 * dpr, big[1] + 16 * dpr);
  if (sm) g.fillText(sys.small, sm[0] + 10 * dpr, sm[1] + 16 * dpr);
  g.textAlign = 'right';
  const fr = S.frame === 'rot' ? 'turning frame' : 'fixed stars';
  g.fillText(`${fr}${S.k > 1 ? `, distance from the orbit ×${S.k}` : ''}`, W - 10 * dpr, H - 10 * dpr);
  g.fillText(timeLabel(S.T), W - 10 * dpr, 18 * dpr);
  // pending launch arrow
  if (S.pending) {
    const P = S.pending, q = toScreen(P.x, P.y, S.T);
    if (q) {
      g.strokeStyle = COL.acc; g.fillStyle = COL.acc; g.lineWidth = 2 * dpr;
      g.beginPath(); g.arc(q[0], q[1], 4 * dpr, 0, TAU); g.fill();
      if (P.drag) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(P.px, P.py); g.stroke(); }
    }
  }
}
function timeLabel(t) {
  const sys = SYS[S.sysKey], orbits = t / TAU;
  if (sys.unit === 'orbit') return `${orbits.toFixed(1)} orbits`;
  const days = orbits * sys.period;
  if (sys.unit === 'day' || days < 400) return `${Math.round(days).toLocaleString('en')} days`;
  return `${(days / 365.25).toFixed(days < 3650 ? 1 : 0)} years`;
}

function info() {
  const a = S.sel, el = $('info');
  if (!a) { el.textContent = 'None yet.'; return; }
  const C = a.C0, Ls = S.L;
  const doors = Ls.map(p => `<span class="${C < p.C ? 'open' : ''}">${p.name}</span>`).join('');
  const drift = Math.abs(Orbits.jacobi(S.mu, a.p.s) - C);
  const age = timeLabelFor(S.T - a.born);
  el.innerHTML = `Jacobi constant <b>${C.toFixed(6)}</b><br>
    ${a.dead ? `<b>${a.p.crashed ? 'Hit a body' : 'Escaped'}</b> after ${timeLabelFor((a.deadAt || S.T) - a.born)}` : `Flying for ${age}`}<br>
    Doors open (dark = it has enough energy to pass):<div class="doors">${doors}</div>
    <span class="note">Jacobi drift so far: ${a.dead ? '–' : drift.toExponential(1)}</span>`;
}
function timeLabelFor(t) { return timeLabel(t); }

// ---------- controls ----------
function setSystem(key) {
  S.sysKey = key;
  if (key !== 'own') S.mu = SYS[key].mu; else S.mu = Math.pow(10, +$('mu').value);
  SYS.own.mu = key === 'own' ? S.mu : SYS.own.mu;
  S.L = Orbits.lagrange(S.mu);
  S.parts = []; S.sel = null; S.T = 0; S.k = 1; S.R = 1.45; S.centre = 'bary';
  $('ownbox').hidden = key !== 'own';
  $('prenote').textContent = '';
  syncView(); field.key = '';
}
function syncView() {
  $('stretch').value = String(S.k);
  $('centre').textContent = S.centre === 'bary' ? 'Centre on the small body' : 'Centre on the middle';
  $('frameRot').classList.toggle('on', S.frame === 'rot'); $('frameRot').setAttribute('aria-pressed', S.frame === 'rot');
  $('frameFix').classList.toggle('on', S.frame === 'fix'); $('frameFix').setAttribute('aria-pressed', S.frame === 'fix');
  clearTrails();
}
$('sys').addEventListener('change', e => setSystem(e.target.value));
$('mu').addEventListener('input', e => { S.mu = Math.pow(10, +e.target.value); $('muv').textContent = fmtMu(S.mu); setSystem('own'); });
function fmtMu(m) { return m >= 0.01 ? (100 * m).toFixed(2) + '%' : m >= 1e-4 ? (100 * m).toFixed(3) + '%' : m.toExponential(1).replace('e-', ' × 10⁻').replace(/(\d+)$/, d => d.split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')); }
$('muv').textContent = fmtMu(Math.pow(10, +$('mu').value));
document.querySelectorAll('[data-pre]').forEach(b => b.addEventListener('click', () => preset(b.dataset.pre)));
$('frameRot').addEventListener('click', () => { S.frame = 'rot'; syncView(); });
$('frameFix').addEventListener('click', () => { S.frame = 'fix'; S.centre = 'bary'; S.R = Math.max(S.R, 1.45); syncView(); });
$('stretch').addEventListener('change', e => { S.k = +e.target.value; syncView(); });
$('zin').addEventListener('click', () => { S.R /= 1.6; clearTrails(); });
$('zout').addEventListener('click', () => { S.R = Math.min(4, S.R * 1.6); clearTrails(); });
$('centre').addEventListener('click', () => { if (S.frame === 'fix') { S.frame = 'rot'; } S.centre = S.centre === 'bary' ? 'small' : 'bary'; if (S.centre === 'small' && S.R > 0.6) S.R = 0.4; if (S.centre === 'bary') S.R = Math.max(S.R, 1.45); syncView(); });
function speedFromSlider() { S.speed = Math.pow(10, +$('speed').value); $('speedv').textContent = `${S.speed < 1 ? S.speed.toFixed(2) : S.speed.toFixed(S.speed < 10 ? 1 : 0)} orbits a second`; }
$('speed').addEventListener('input', speedFromSlider); speedFromSlider();
$('pause').addEventListener('click', () => { S.playing = !S.playing; $('pause').textContent = S.playing ? 'Pause' : 'Play'; });
$('clear').addEventListener('click', () => { S.parts = []; S.sel = null; field.key = ''; $('prenote').textContent = ''; });

// tap and drag to launch
function evPos(e) { const r = sky.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
function pendingVel(P) {
  let [vx, vy] = circVel(P.x, P.y);
  if (P.drag) {
    // drag length in the true (unstretched) units of the view, times 0.5, as a push
    let dx = (P.px - P.sx) / scale * 0.5, dy = -(P.py - P.sy) / scale * 0.5;
    if (S.frame === 'fix') [dx, dy] = rot(dx, dy, -S.T);
    vx += dx; vy += dy;
  }
  return [vx, vy];
}
sky.addEventListener('pointerdown', e => {
  sky.setPointerCapture(e.pointerId);
  const [px, py] = evPos(e), [x, y] = fromScreen(px, py);
  S.pending = { x, y, sx: px, sy: py, px, py, drag: false };
  const v = pendingVel(S.pending); S.pending.C = Orbits.jacobi(S.mu, [x, y, v[0], v[1]]);
  $('hint').style.display = 'none';
});
sky.addEventListener('pointermove', e => {
  if (!S.pending) return;
  const [px, py] = evPos(e); S.pending.px = px; S.pending.py = py;
  if (Math.hypot(px - S.pending.sx, py - S.pending.sy) > 6 * dpr) S.pending.drag = true;
  const v = pendingVel(S.pending); S.pending.C = Orbits.jacobi(S.mu, [S.pending.x, S.pending.y, v[0], v[1]]);
});
sky.addEventListener('pointerup', () => {
  const P = S.pending; if (!P) return; S.pending = null;
  const r1 = Math.hypot(P.x + S.mu, P.y);
  if (r1 < 0.02) return;
  const v = pendingVel(P); addParticle(P.x, P.y, v[0], v[1]);
});
sky.addEventListener('pointercancel', () => { S.pending = null; });

// ---------- loop ----------
let lastT = performance.now(), infoTick = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (S.playing && S.parts.length && onScreen.sky) step(S.speed * TAU * dt);
  else if (S.playing && onScreen.sky) S.T += S.speed * TAU * dt;
  if (onScreen.sky) draw();
  if (onScreen.sky && (infoTick++ % 6 === 0)) info();
  if (onScreen.l4) l4Frame(dt);
  if (onScreen.moons) moonsFrame(dt);
  requestAnimationFrame(frame);
}
const onScreen = { sky: true, l4: false, moons: false, sweep: false };
const io = new IntersectionObserver(es => { for (const e of es) onScreen[e.target.dataset.k] = e.isIntersecting; if (onScreen.sweep) startSweep(); });
sky.dataset.k = 'sky'; $('l4view').dataset.k = 'l4'; $('moons').dataset.k = 'moons'; $('sweep').dataset.k = 'sweep';
[sky, $('l4view'), $('moons'), $('sweep')].forEach(c => io.observe(c));

// ---------- the four percent: one asteroid near L4 ----------
const l4c = $('l4view'), lg = l4c.getContext('2d');
const G4 = { mu: 0.0395, p: null, tr: [], maxd: 0, esc: null, L: null };
function l4Reset() {
  G4.mu = +$('gmu').value; $('gmuv').textContent = (100 * G4.mu).toFixed(2) + '%';
  G4.L = Orbits.lagrange(G4.mu)[3];
  G4.p = Orbits.Particle(G4.mu, G4.L.x + 1e-4, G4.L.y, 0, 0, 1e-11);
  G4.tr = []; G4.maxd = 0; G4.esc = null;
}
$('gmu').addEventListener('input', l4Reset);
l4Reset();
function l4Frame(dt) {
  const d = fitCanvas(l4c), w = l4c.width, h = l4c.height;
  if (G4.esc === null) {
    const target = Math.min(3000 * TAU, G4.p.t + 40 * TAU * dt), t0 = performance.now();
    while (G4.p.t < target && performance.now() - t0 < 12) {
      G4.p.advance(TAU / 40);
      const s = G4.p.s, dd = Math.hypot(s[0] - G4.L.x, s[1] - G4.L.y);
      G4.maxd = Math.max(G4.maxd, dd);
      G4.tr.push(s[0], s[1]); if (G4.tr.length > 40000) G4.tr.splice(0, 2);
      if (dd > 0.5 || G4.p.crashed) { G4.esc = G4.p.t / TAU; break; }
    }
  }
  const R = 0.75, sc = Math.min(w, h) / 2 / R, cx = G4.L.x, cy = G4.L.y - 0.2;
  const X = x => w / 2 + (x - cx) * sc, Y = y => h / 2 - (y - cy) * sc;
  lg.fillStyle = COL.sky; lg.fillRect(0, 0, w, h);
  lg.strokeStyle = COL.grid; lg.setLineDash([4 * d, 4 * d]); lg.lineWidth = d;
  lg.beginPath(); lg.arc(X(-G4.mu), Y(0), sc, 0, TAU); lg.stroke(); lg.setLineDash([]);
  lg.strokeStyle = PALETTE[0]; lg.globalAlpha = 0.75; lg.lineWidth = 0.8 * d; lg.beginPath();
  for (let i = 0; i < G4.tr.length; i += 2) { const px = X(G4.tr[i]), py = Y(G4.tr[i + 1]); i ? lg.lineTo(px, py) : lg.moveTo(px, py); }
  lg.stroke(); lg.globalAlpha = 1;
  lg.fillStyle = COL.planet; lg.beginPath(); lg.arc(X(1 - G4.mu), Y(0), 6 * d, 0, TAU); lg.fill();
  lg.fillStyle = COL.sun; lg.beginPath(); lg.arc(X(-G4.mu), Y(0), 8 * d, 0, TAU); lg.fill();
  lg.strokeStyle = COL.lp; lg.lineWidth = 1.5 * d; const z = 4 * d, q = [X(G4.L.x), Y(G4.L.y)];
  lg.beginPath(); lg.moveTo(q[0] - z, q[1] - z); lg.lineTo(q[0] + z, q[1] + z); lg.moveTo(q[0] + z, q[1] - z); lg.lineTo(q[0] - z, q[1] + z); lg.stroke();
  lg.fillStyle = COL.lp; lg.font = `600 ${12 * d}px "Work Sans",sans-serif`; lg.fillText('L4', q[0] + 7 * d, q[1] - 7 * d);
  const orb = G4.p.t / TAU;
  $('ginfo').innerHTML = G4.esc !== null
    ? `<b>Escaped</b> after ${G4.esc.toFixed(0)} orbits.`
    : `${orb.toFixed(0)} orbits, still near L4. Furthest it has wandered: <b>${G4.maxd.toFixed(G4.maxd < 0.01 ? 5 : 3)}</b>${orb >= 2999.5 ? ' (stopped at 3,000 orbits)' : ''}.`;
}

// ---------- the four percent: the sweep ----------
const sw = $('sweep'), sg = sw.getContext('2d');
const SW = { started: false, res: [], mus: [] };
for (let m = 0.0360; m <= 0.04401; m += 0.0002) SW.mus.push(+m.toFixed(4));
function startSweep() {
  if (SW.started) return; SW.started = true;
  let i = 0;
  const one = () => {
    const mu = SW.mus[i], L = Orbits.lagrange(mu)[3], p = Orbits.Particle(mu, L.x + 1e-4, L.y, 0, 0, 1e-11);
    let maxd = 0, esc = null;
    while (p.t < 3000 * TAU) {
      p.advance(0.5);
      const dd = Math.hypot(p.s[0] - L.x, p.s[1] - L.y); maxd = Math.max(maxd, dd);
      if (dd > 0.5 || p.crashed) { esc = p.t / TAU; break; }
    }
    SW.res.push({ mu, maxd, esc }); drawSweep();
    i++;
    if (i < SW.mus.length) setTimeout(one, 0);
    else {
      const lastTrap = SW.res.filter(r => r.esc === null).pop(), firstEsc = SW.res.find(r => r.esc !== null);
      $('sweepnote').textContent = `Done. The last share that held for 3,000 orbits was ${(100 * lastTrap.mu).toFixed(2)}%; the first to escape was ${(100 * firstEsc.mu).toFixed(2)}%, after ${firstEsc.esc.toFixed(0)} orbits. Click the chart to watch any one of them.`;
    }
  };
  setTimeout(one, 50);
}
function drawSweep() {
  const d = fitCanvas(sw), w = sw.width, h = sw.height;
  const ml = 46 * d, mr = 14 * d, mt = 16 * d, mb = 40 * d;
  const x0 = 0.036, x1 = 0.044, X = m => ml + (m - x0) / (x1 - x0) * (w - ml - mr);
  const Y = v => mt + (1 - v / 0.5) * (h - mt - mb);
  sg.fillStyle = COL.sky; sg.fillRect(0, 0, w, h);
  sg.font = `${11.5 * d}px "Work Sans",sans-serif`; sg.fillStyle = COL.mute; sg.strokeStyle = COL.grid; sg.lineWidth = d;
  for (let v = 0; v <= 0.5001; v += 0.1) { sg.beginPath(); sg.moveTo(ml, Y(v)); sg.lineTo(w - mr, Y(v)); sg.stroke(); sg.textAlign = 'right'; sg.fillText(v.toFixed(1), ml - 6 * d, Y(v) + 4 * d); }
  sg.textAlign = 'center';
  for (let m = 0.036; m <= 0.04401; m += 0.001) sg.fillText((100 * m).toFixed(1) + '%', X(m), h - mb + 16 * d);
  sg.fillText('small body’s share of the mass', (ml + w - mr) / 2, h - 6 * d);
  sg.save(); sg.translate(12 * d, (mt + h - mb) / 2); sg.rotate(-Math.PI / 2); sg.fillText('furthest from L4', 0, 0); sg.restore();
  // Gascheau and Sicardy lines
  const vline = (m, label, col) => { sg.strokeStyle = col; sg.setLineDash([5 * d, 4 * d]); sg.beginPath(); sg.moveTo(X(m), mt); sg.lineTo(X(m), h - mb); sg.stroke(); sg.setLineDash([]); sg.fillStyle = col; sg.textAlign = 'left'; sg.fillText(label, X(m) + 4 * d, mt + (label[0] === 'S' ? 26 : 10) * d); };
  vline(Orbits.GASCHEAU, 'Gascheau 1843', COL.lp);
  vline(0.0397, 'Sicardy ≈ 0.0397', COL.mute);
  sg.fillStyle = PALETTE[0]; sg.textAlign = 'right'; sg.fillText('● escaped', w - mr, mt + 26 * d);
  const bw = Math.max(2 * d, (X(0.0362) - X(0.036)) * 0.7);
  for (const r of SW.res) {
    if (r.esc === null) { sg.fillStyle = COL.ok; const y = Y(Math.min(0.5, r.maxd)); sg.fillRect(X(r.mu) - bw / 2, y, bw, h - mb - y); }
    else { sg.fillStyle = PALETTE[0]; sg.beginPath(); sg.arc(X(r.mu), Y(0.5), 4 * d, 0, TAU); sg.fill(); }
  }
  SW.X = X; SW.w = w;
}
sw.addEventListener('click', e => {
  if (!SW.X) return;
  const r = sw.getBoundingClientRect(), px = (e.clientX - r.left) * sw.width / r.width;
  let best = null, bd = 1e9; for (const m of SW.mus) { const dd = Math.abs(SW.X(m) - px); if (dd < bd) { bd = dd; best = m; } }
  $('gmu').value = best; l4Reset();
  $('l4view').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
addEventListener('resize', () => { if (SW.res.length) drawSweep(); });

// ---------- Janus and Epimetheus ----------
const mc = $('moons'), mg = mc.getContext('2d');
const A_KM = 151450, M_SAT = 5.6834e26, M_JAN = 1.8939e18, M_EPI = 5.25607e17;
const PERIOD_S = 0.6948 * 86400, TU = PERIOD_S / TAU; // seconds per time unit
const YEAR = 365.25 * 86400 / TU;
const MO = { nb: null, playing: true };
function moonsReset() {
  const dA = +$('da').value; $('dav').textContent = `${dA} km`;
  const mJ = M_JAN / M_SAT, mE = M_EPI / M_SAT;
  const aJ = 1 + dA / A_KM * mE / (mJ + mE), aE = 1 - dA / A_KM * mJ / (mJ + mE);
  const b = [{ m: 1, x: 0, y: 0, vx: 0, vy: 0 }, { m: mJ, x: aJ, y: 0, vx: 0, vy: Math.sqrt(1 / aJ) }, { m: mE, x: -aE, y: 0, vx: 0, vy: -Math.sqrt(1 / aE) }];
  let M = 0, X = 0, VY = 0; for (const q of b) { M += q.m; X += q.m * q.x; VY += q.m * q.vy; }
  for (const q of b) { q.x -= X / M; q.vy -= VY / M; }
  MO.nb = Orbits.NBody(b, 1e-12);
  MO.lon = [0, Math.PI]; MO.prevRaw = [0, Math.PI];
  MO.trJ = []; MO.trE = []; MO.swaps = []; MO.minSep = Infinity; MO.aJ = [Infinity, -Infinity]; MO.aE = [Infinity, -Infinity];
  MO.sign = Math.sign(osc(1) - osc(2)); MO.lastRec = -1;
}
function osc(i) {
  const s = MO.nb.s, m = MO.nb.m, dx = s[4 * i] - s[0], dy = s[4 * i + 1] - s[1], dvx = s[4 * i + 2] - s[2], dvy = s[4 * i + 3] - s[3];
  const E = (dvx * dvx + dvy * dvy) / 2 - (1 + m[i]) / Math.hypot(dx, dy);
  return -(1 + m[i]) / (2 * E);
}
$('da').addEventListener('input', moonsReset);
$('mrestart').addEventListener('click', moonsReset);
$('mpause').addEventListener('click', () => { MO.playing = !MO.playing; $('mpause').textContent = MO.playing ? 'Pause' : 'Play'; });
moonsReset();
function moonsFrame(dt) {
  const nb = MO.nb, s = nb.s;
  if (MO.playing && nb.t < 24 * YEAR) {
    const target = nb.t + 0.35 * YEAR * dt, t0 = performance.now();
    while (nb.t < target && performance.now() - t0 < 14) {
      nb.advance(0.25);
      for (const i of [1, 2]) { // unwrap each moon's longitude around Saturn
        const raw = Math.atan2(s[4 * i + 1] - s[1], s[4 * i] - s[0]);
        let d = raw - MO.prevRaw[i - 1]; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        MO.lon[i - 1] += d; MO.prevRaw[i - 1] = raw;
      }
      const a1 = osc(1), a2 = osc(2), sg2 = Math.sign(a1 - a2);
      MO.aJ = [Math.min(MO.aJ[0], a1), Math.max(MO.aJ[1], a1)]; MO.aE = [Math.min(MO.aE[0], a2), Math.max(MO.aE[1], a2)];
      MO.minSep = Math.min(MO.minSep, Math.hypot(s[4] - s[8], s[5] - s[9]));
      if (sg2 !== MO.sign) { MO.swaps.push(nb.t / YEAR); MO.sign = sg2; }
      if (nb.t - MO.lastRec > 0.004 * YEAR) {
        MO.lastRec = nb.t;
        const mJ = nb.m[1], mE = nb.m[2], ref = (mJ * MO.lon[0] + mE * MO.lon[1]) / (mJ + mE);
        MO.trJ.push(MO.lon[0] - ref, a1); MO.trE.push(MO.lon[1] - ref, a2);
        if (MO.trJ.length > 8000) { MO.trJ.splice(0, 2); MO.trE.splice(0, 2); }
      }
    }
  }
  // draw: the frame turns with the pair; radial distance from the mean orbit ×500
  const d = fitCanvas(mc), w = mc.width, h = mc.height, K = 500, R0 = Math.min(w, h) * 0.36;
  const P = (ang, a) => { const r = R0 * (1 + K * (a - 1)); return [w / 2 + r * Math.cos(ang + Math.PI / 2), h / 2 - r * Math.sin(ang + Math.PI / 2)]; };
  mg.fillStyle = COL.sky; mg.fillRect(0, 0, w, h);
  mg.strokeStyle = COL.grid; mg.lineWidth = d; mg.setLineDash([4 * d, 4 * d]); mg.beginPath(); mg.arc(w / 2, h / 2, R0, 0, TAU); mg.stroke(); mg.setLineDash([]);
  mg.fillStyle = '#d9b26a'; mg.beginPath(); mg.arc(w / 2, h / 2, 10 * d, 0, TAU); mg.fill();
  mg.strokeStyle = '#d9b26a'; mg.lineWidth = 2 * d; mg.beginPath(); mg.ellipse(w / 2, h / 2, 20 * d, 5 * d, -0.2, 0, TAU); mg.stroke();
  const trail = (tr, col) => { mg.strokeStyle = col; mg.globalAlpha = 0.7; mg.lineWidth = 1.2 * d; mg.beginPath(); for (let i = 0; i < tr.length; i += 2) { const p = P(tr[i], tr[i + 1]); i ? mg.lineTo(p[0], p[1]) : mg.moveTo(p[0], p[1]); } mg.stroke(); mg.globalAlpha = 1; };
  trail(MO.trJ, PALETTE[2]); trail(MO.trE, PALETTE[4]);
  const n = MO.trJ.length;
  if (n) {
    const pj = P(MO.trJ[n - 2], MO.trJ[n - 1]), pe = P(MO.trE[n - 2], MO.trE[n - 1]);
    mg.fillStyle = PALETTE[2]; mg.beginPath(); mg.arc(pj[0], pj[1], 7 * d, 0, TAU); mg.fill();
    mg.fillStyle = PALETTE[4]; mg.beginPath(); mg.arc(pe[0], pe[1], 5 * d, 0, TAU); mg.fill();
    mg.font = `600 ${12.5 * d}px "Work Sans",sans-serif`; mg.textAlign = 'left';
    mg.fillStyle = PALETTE[2]; mg.fillText('Janus', pj[0] + 10 * d, pj[1] + 4 * d);
    mg.fillStyle = PALETTE[4]; mg.fillText('Epimetheus', pe[0] + 9 * d, pe[1] + 4 * d);
  }
  mg.fillStyle = COL.mute; mg.font = `${12 * d}px "Work Sans",sans-serif`; mg.textAlign = 'center';
  mg.fillText('Saturn (not to scale)', w / 2, h / 2 + 24 * d);
  mg.textAlign = 'right'; mg.fillText('outside the dashed line = further from Saturn, ×500', w - 10 * d, h - 10 * d);
  mg.fillText(`${(nb.t / YEAR).toFixed(2)} years`, w - 10 * d, 18 * d);
  // readout
  const sw2 = MO.swaps, gaps = sw2.slice(1).map((t, i) => t - sw2[i]);
  const mean = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
  $('minfo').innerHTML = `Swaps: <b>${sw2.length}</b>${sw2.length ? ` (at ${sw2.map(t => t.toFixed(1)).join(', ')} years)` : ''}<br>
    Time between swaps: <b>${mean ? mean.toFixed(2) + ' years' : 'needs two swaps'}</b><br>
    Closest approach: <b>${isFinite(MO.minSep) && sw2.length ? Math.round(MO.minSep * A_KM / 100) * 100 + ' km' : '–'}</b><br>
    Janus’s orbit moved: <b>${sw2.length ? ((MO.aJ[1] - MO.aJ[0]) * A_KM).toFixed(0) + ' km' : '–'}</b><br>
    Epimetheus’s moved: <b>${sw2.length ? ((MO.aE[1] - MO.aE[0]) * A_KM).toFixed(0) + ' km' : '–'}</b>
    ${nb.t >= 24 * YEAR ? '<br>Stopped after 24 years.' : ''}`;
}

// ---------- the "who lives there" buttons ----------
document.querySelectorAll('[data-who]').forEach(b => b.addEventListener('click', () => {
  const [sys, pre] = b.dataset.who.split(':');
  if (sys === 'moons') { moonsReset(); $('moons').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  $('sys').value = sys; setSystem(sys); S.frame = 'rot'; preset(pre);
  if (pre === 'horseshoe' || pre === 'swarm') { $('speed').value = 1.3; speedFromSlider(); }
  sky.scrollIntoView({ behavior: 'smooth', block: 'center' });
}));

// start: a Jupiter tadpole so the page isn't empty
setSystem('jupiter');
preset('tadpole');
requestAnimationFrame(frame);
window.__orbits = { S, SW, MO, G4, preset, setSystem, step };
})();
