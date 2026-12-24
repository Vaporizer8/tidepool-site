'use strict';
const { TAU, NAMES, HOLY, U, leg, trace, Walker, Herd, fitness, measure, gait, tightest } = Beast;
const $ = id => document.getElementById(id);
const NEAR = [37.9, 41.1, 39.1, 40.0, 55.3, 38.8, 36.6, 65.0, 50.1, 49.9, 61.2, 7.8, 15.2];
const CUTS = [['a',-2.8,-2.8,6.7,19.4],['b',-9.7,-3.4,4.8,20],['c',-2.8,-2.8,5.4,8.9],['d',-20,-4.1,5.1,7.9],['e',-16.4,-4.2,2.9,14.5],['f',-10.3,-6.5,4.9,20],['g',-11,-9.7,16.6,20],['h',-20,-3.7,2.5,20],['i',-20,-3.7,6.3,20],['j',-20,-5.3,3.8,10.6],['k',-16.6,-3,1.7,1.7],['l',-20,-20,16,20],['m',-20,-20,7,7]];   // from tools/check.js
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- colours and canvases ----
const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
let C = {};
function colours() { for (const k of ['ink','mute','line','card','sky1','sky2','sea','foam','wet','sand','print','tube','tube2','edge','sail','acc','his']) { probe.style.color = `var(--${k})`; C[k] = getComputedStyle(probe).color; } }
const seen = new Map(), eye = new IntersectionObserver(es => es.forEach(e => seen.set(e.target.id, e.isIntersecting)), { rootMargin: '80px' });
function canvas(id) {
  const cv = $(id), g = cv.getContext('2d'), o = { cv, g, W: 0, H: 0 };
  o.fit = () => { const r = Math.min(2, devicePixelRatio || 1); o.W = cv.clientWidth; o.H = cv.clientHeight; cv.width = Math.round(o.W * r); cv.height = Math.round(o.H * r); g.setTransform(r, 0, 0, r, 0, 0); };
  eye.observe(cv); return o;
}
const beach = canvas('beach'), bench = canvas('bench'), cuts = canvas('cuts'), herdC = canvas('herd'), prog = canvas('prog');
const font = (px, w = 400) => `${w} ${px}px "Work Sans",system-ui,sans-serif`;

// ---- state ----
let rods = HOLY.slice(), pairs = 3, wind = 7, sel = 10, running = !still, spin = !still, angle = 0.6;
const w = new Walker(rods, pairs);
let prints = [], down = {}, shown = 0, stuck = 0, path = null;
const hisPath = trace(HOLY, 360);

const J = new Float64Array(14);
// one leg of the beast at crank angle t; side 1 is the mirror image
function pose(n, t, side) {
  const bad = leg(n, side ? Math.PI - t : t, J);
  if (side) for (let i = 0; i < 14; i += 2) J[i] = -J[i];
  return bad;
}
function change(n, p) {
  rods = n.slice(); pairs = p || pairs; w.set(rods, pairs); prints = []; down = {}; stuck = 0; shown = 0;
  path = trace(rods, 360);
  if (!still) running = true;
  words(); controls(); still && draw();
}

// ---- words ----
const cm = u => { const v = u * U * 100; return v < 1 ? `${(v * 10).toFixed(v < 0.1 ? 1 : 0)} mm` : `${v.toFixed(v < 10 ? 1 : 0)} cm`; };
function words() {
  const s = w.startWind();
  $('start').textContent = s < 40 ? `${s.toFixed(1)} m/s` : 'none';
  $('bob').textContent = w.ok ? cm(w.m.bob) : '–';
  $('lift').textContent = w.m ? cm(w.m.lift) : '–';
  if (!path) $('tight').textContent = 'This leg jams. Stop the crank where the red rods show, to see which two can’t meet.';
  else { const [i, q, d] = tightest(rods); $('tight').textContent = q < 40 ? `Closest to jamming: rod ${NAMES[i]}, if it were ${q.toFixed(1)}% ${d > 0 ? 'longer' : 'shorter'}.` : 'No single rod is close to jamming this leg.'; }
}
let lastSay = '';
function say() {
  let t;
  if (!path) t = 'The crank can’t go round: somewhere in the turn two rods can’t reach each other. This beast isn’t going anywhere.';
  else if (!w.ok) t = pairs === 1 ? 'With one pair of legs there’s a moment with nothing under one side, and it falls over. Add a pair.' : 'It falls over: at some point in the turn there’s no foot under one side of the body.';
  else if (!running) t = 'Paused.';
  else if (stuck > 0.7) t = w.startWind() < 40 ? `Not enough wind to get over the next step. From a standstill this one needs about ${w.startWind().toFixed(1)} m/s.` : 'Stuck. At one point in the turn its feet carry it backwards or not at all, and no wind helps.';
  else if (w.m.bob > 4) t = `It walks, but its body heaves ${cm(w.m.bob)} up and down, and the wind pays for every climb.`;
  else t = `Walking. The body stays level to within ${cm(w.m.bob)}.`;
  if (t !== lastSay) $('say').textContent = lastSay = t;
}
function controls() {
  $('windv').textContent = `${wind.toFixed(1)} m/s · ${Math.round(wind * 3.6)} km/h`;
  document.querySelectorAll('#pairs button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === pairs));
  document.querySelectorAll('#rods button').forEach((b, i) => { b.setAttribute('aria-pressed', i === sel); b.style.color = Math.abs(rods[i] - HOLY[i]) > 0.05 && i !== sel ? 'var(--acc)' : ''; });
  const d = (rods[sel] / HOLY[sel] - 1) * 100;
  $('lenl').textContent = `Rod ${NAMES[sel]}`;
  $('lenv').textContent = `${rods[sel].toFixed(1)}${Math.abs(d) > 0.05 ? ` (${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}%)` : ' (his)'}`;
  $('len').value = rods[sel];
  $('pause').textContent = running ? 'Pause' : 'Walk';
  $('turn').textContent = spin ? 'Stop the crank' : 'Turn the crank';
}

// ---- drawing a leg ----
// rod letter -> its two ends, as joint numbers (−1 is the axle)
const ENDS = { b: [0, 2], j: [1, 2], d: [0, 3], e: [2, 3], c: [0, 4], k: [1, 4], f: [3, 5], g: [4, 5], i: [4, 6], h: [5, 6], m: [-1, 1] };
function tube(g, x1, y1, x2, y2, wd, col, edge) {
  g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.strokeStyle = edge; g.lineWidth = wd + 1.6; g.stroke(); g.strokeStyle = col; g.lineWidth = wd; g.stroke();
}
function drawLeg(g, X, Y, wd, col, edge, bad) {
  const lim = bad ? bad : 7;       // only joints that could be built
  for (const r of ['m', 'j', 'b', 'e', 'd', 'k', 'c', 'g', 'f', 'i', 'h']) {
    const [p, q] = ENDS[r]; if (p >= lim || q >= lim) continue;
    const x1 = p < 0 ? 0 : J[p * 2], y1 = p < 0 ? 0 : J[p * 2 + 1];
    tube(g, X(x1, y1), Y(x1, y1), X(J[q * 2], J[q * 2 + 1]), Y(J[q * 2], J[q * 2 + 1]), wd, col, edge);
  }
}

// ---- the beach ----
const grains = Array.from({ length: 46 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, v: 0.6 + (i * 0.29) % 0.7 }));
let blow = 0;
function drawBeach() {
  const { g, W, H } = beach, S = H / 285, gy = H * 0.86, bx = W * (W < 600 ? 0.5 : 0.44), scroll = w.x * S;
  const hz = H * 0.5, shore = H * 0.66;
  let q = g.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, C.sky1); q.addColorStop(1, C.sky2); g.fillStyle = q; g.fillRect(0, 0, W, hz);
  g.fillStyle = C.sea; g.fillRect(0, hz, W, shore - hz);
  // three breakers, drifting past slower than the sand
  for (let i = 0; i < 3; i++) {
    const y = hz + (shore - hz) * (0.3 + i * 0.27), par = scroll * (0.1 + i * 0.12);
    g.strokeStyle = C.foam; g.globalAlpha = 0.35 + i * 0.25; g.lineWidth = 1 + i; g.beginPath();
    for (let x = -10; x <= W + 10; x += 6) { const u = (x + par) / (60 + i * 40), on = Math.sin(u) + Math.sin(u * 0.37 + i * 2) > 0; const yy = y + Math.sin(u * 2 + blow * 0.02) * (1 + i); on ? g.lineTo(x, yy) : g.moveTo(x, yy); }
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = C.wet; g.fillRect(0, shore, W, H * 0.05);
  q = g.createLinearGradient(0, shore + H * 0.03, 0, shore + H * 0.1); q.addColorStop(0, C.wet); q.addColorStop(1, C.sand);
  g.fillStyle = q; g.fillRect(0, shore + H * 0.03, W, H);
  // shells and sticks, so that you can see it move
  for (let i = Math.floor((scroll - bx - 40) / 90); i * 90 < scroll - bx + W + 40; i++) {
    const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, x = i * 90 + h * 60 - scroll + bx, y = H * (0.77 + 0.21 * (h * 7 % 1));
    g.fillStyle = C.print; g.beginPath(); g.ellipse(x, y, 2 + h * 4, 1 + h * 1.5, h * 3, 0, TAU); g.fill();
  }
  const depth = p => (p - (pairs - 1) / 2) * Math.min(15, 45 / pairs);      // further pairs sit up and to the right
  const ox = p => depth(p) * 0.9 * S, oy = p => -depth(p) * 0.42 * S;
  g.fillStyle = C.print;
  for (const p of prints) { const x = (p.x - w.x) * S + bx + ox(p.p); if (x > -20) { g.beginPath(); g.ellipse(x, gy + oy(p.p) + 2, 4.2 * S, 1.6 * S, 0, 0, TAU); g.fill(); } }
  // the pose
  const way = w.m ? w.m.way : -1; let th = w.th * way, height = 92, tip = 0;
  if (w.ok) { height = w.look(w.g.H, w.th); tip = w.look(w.g.tilt, w.th); }
  else if (w.g) { let s = 0; w.g.tilt.forEach((v, i) => { if (Math.abs(v) > Math.abs(w.g.tilt[s])) s = i; }); th = s * TAU / w.g.N; height = w.g.H[s]; tip = w.g.tilt[s]; }
  const c = Math.cos(tip), s = Math.sin(tip);
  const legs = [];
  for (let p = pairs - 1; p >= 0; p--) for (const side of [1, 0]) {
    let t = th + p * TAU / pairs, bad = pose(rods, t, side);
    for (let k = 1; bad && k < 180; k++) { bad = pose(rods, t + k * TAU / 360, side); if (bad) bad = pose(rods, t - k * TAU / 360, side); }
    legs.push({ p, side, bad, J: J.slice() });
  }
  if (!w.g) { let lo = 0; for (const l of legs) if (!l.bad) lo = Math.min(lo, l.J[13], l.J[11]); height = -lo || 60; }
  const X = p => (x, y) => bx + ox(p) + (x * c - y * s) * S, Y = p => (x, y) => gy + oy(p) - (height + x * s + y * c) * S;
  // shadow
  g.fillStyle = C.print; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(bx + 8 * S, gy + 3, 82 * S, 9 * S, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
  const sail = () => {
    const p = (pairs - 1) / 2, x = X(p), y = Y(p), bulge = Math.min(34, wind * 3.2);
    tube(g, x(0, 0), y(0, 0), x(0, 150), y(0, 150), 2.4 * S, C.tube, C.edge);
    g.beginPath(); g.moveTo(x(0, 146), y(0, 146)); g.quadraticCurveTo(x(bulge + 6, 108), y(bulge + 6, 108), x(0, 48), y(0, 48));
    g.quadraticCurveTo(x(bulge - 30, 60), y(bulge - 30, 60), x(-46, 52), y(-46, 52)); g.quadraticCurveTo(x(-22 + bulge, 100), y(-22 + bulge, 100), x(0, 146), y(0, 146)); g.closePath();
    g.fillStyle = C.sail; g.globalAlpha = 0.93; g.fill(); g.globalAlpha = 1; g.strokeStyle = C.edge; g.lineWidth = 1.2; g.stroke();
    tube(g, x(0, 48), y(0, 48), x(-46, 52), y(-46, 52), 1.6 * S, C.tube, C.edge);
  };
  if (!w.g) g.globalAlpha = 0.55;
  let last = -1; const mid = Math.floor((pairs - 1) / 2);
  const spine = (p, r) => { for (const u of [-1, 0, 1]) { const x = u * rods[0], y = u ? -rods[11] : 0; tube(g, X(p)(x, y), Y(p)(x, y), X(r)(x, y), Y(r)(x, y), 2.2 * S, C.tube2, C.edge); } };
  for (const l of legs) {
    if (l.p !== last) {
      if (last >= 0) spine(last, l.p);
      last = l.p;
      if (l.p === mid) sail();
      tube(g, X(l.p)(-rods[0], -rods[11]), Y(l.p)(-rods[0], -rods[11]), X(l.p)(rods[0], -rods[11]), Y(l.p)(rods[0], -rods[11]), 2 * S, C.tube2, C.edge);
    }
    J.set(l.J); drawLeg(g, X(l.p), Y(l.p), 2.1 * S, l.p === 0 ? C.tube : C.tube2, C.edge, l.bad);
  }
  g.globalAlpha = 1;
  // blown sand, at the speed of the wind over the ground minus the walk
  if (wind > 0.3) {
    g.strokeStyle = C.foam; g.globalAlpha = Math.min(0.7, wind / 14); g.lineWidth = 1; g.beginPath();
    for (const k of grains) { const span = W + 80, x = ((k.x * span + blow * k.v - scroll) % span + span) % span - 40, y = H * (0.2 + 0.78 * k.y); g.moveTo(x, y); g.lineTo(x - 2 - wind * 2.2 * k.v, y); }
    g.stroke(); g.globalAlpha = 1;
  }
}
function footprints() {
  if (!w.ok) return;
  const th = w.th * w.m.way, H = w.look(w.g.H, w.th), tip = w.look(w.g.tilt, w.th), c = Math.cos(tip), s = Math.sin(tip);
  for (let p = 0; p < pairs; p++) for (const side of [0, 1]) {
    pose(rods, th + p * TAU / pairs, side);
    const h = H + J[12] * s + J[13] * c, key = p * 2 + side;
    if (h < 0.5 && !down[key]) { down[key] = true; prints.push({ p, x: w.x + J[12] * c - J[13] * s }); }
    else if (h > 3) down[key] = false;
  }
  while (prints.length && (prints[0].x - w.x < -900 || prints.length > 400)) prints.shift();
}

// ---- the bench ----
let map = null;
function drawBench() {
  const { g, W, H } = bench; g.clearRect(0, 0, W, H);
  // room for his leg and for this one
  let x0 = -92, x1 = 24, y0 = -100, y1 = 44;
  if (path) for (let i = 0; i < path.length; i += 2) { x0 = Math.min(x0, path[i] - 8); x1 = Math.max(x1, path[i] + 8); y0 = Math.min(y0, path[i + 1] - 8); y1 = Math.max(y1, path[i + 1] + 8); }
  const S = Math.min(W / (x1 - x0), H / (y1 - y0)), cx = W / 2 - S * (x0 + x1) / 2, cy = H / 2 + S * (y0 + y1) / 2;
  const X = x => cx + S * x, Y = (x, y) => cy - S * y;
  map = { X, Y, S };
  const loop = P => { g.beginPath(); for (let s = 0; s < 360; s++) g.lineTo(X(P[s * 14 + 12]), Y(0, P[s * 14 + 13])); g.closePath(); g.stroke(); };
  let lo = Infinity; const base = path || hisPath; for (let s = 0; s < 360; s++) lo = Math.min(lo, base[s * 14 + 13]);
  g.strokeStyle = C.line; g.lineWidth = 2; g.beginPath(); g.moveTo(0, Y(0, lo)); g.lineTo(W, Y(0, lo)); g.stroke();
  g.strokeStyle = C.his; g.lineWidth = 1.6; g.setLineDash([5, 4]); loop(hisPath); g.setLineDash([]);
  if (path) { g.strokeStyle = C.acc; g.lineWidth = 2; loop(path); g.fillStyle = C.acc; for (let s = 0; s < 360; s += 10) { g.beginPath(); g.arc(X(path[s * 14 + 12]), Y(0, path[s * 14 + 13]), 2.6, 0, TAU); g.fill(); } }
  // crank circle and the frame (a and l)
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); g.arc(X(0), Y(0, 0), rods[12] * S, 0, TAU); g.stroke();
  const bad = pose(rods, angle, 0), wd = Math.max(4, 2.6 * S);
  const hot = i => i === sel, tag = [];
  const label = (r, x, y) => tag.push([r, x, y]);
  g.setLineDash([3, 4]); g.lineWidth = 2;
  for (const [i, p, q] of [[0, [0, 0], [-rods[0], 0]], [11, [-rods[0], 0], [-rods[0], -rods[11]]]]) {
    g.strokeStyle = hot(i) ? C.acc : C.mute; g.beginPath(); g.moveTo(X(p[0]), Y(0, p[1])); g.lineTo(X(q[0]), Y(0, q[1])); g.stroke();
    label(i, X((p[0] + q[0]) / 2) - (i === 11 ? 11 : 0), Y(0, (p[1] + q[1]) / 2) + (i ? 0 : -9));
  }
  g.setLineDash([]);
  const lim = bad || 7;
  if (!bad) for (const tri of [[0, 2, 3], [4, 5, 6]]) { g.beginPath(); tri.forEach(p => g.lineTo(X(J[p * 2]), Y(0, J[p * 2 + 1]))); g.fillStyle = C.his; g.globalAlpha = 0.12; g.fill(); g.globalAlpha = 1; }
  for (const r in ENDS) {
    const [p, q] = ENDS[r], i = NAMES.indexOf(r); if (p >= lim || q >= lim) continue;
    const ax = p < 0 ? 0 : J[p * 2], ay = p < 0 ? 0 : J[p * 2 + 1], ex = J[q * 2], ey = J[q * 2 + 1];
    tube(g, X(ax), Y(0, ay), X(ex), Y(0, ey), wd, hot(i) ? C.acc : C.tube, C.edge); label(i, X((ax + ex) / 2), Y(0, (ay + ey) / 2));
  }
  if (bad) {   // the two rods that should have met, each reaching for the other's end
    const pair = { 2: ['b', 'j'], 3: ['d', 'e'], 4: ['c', 'k'], 5: ['f', 'g'], 6: ['i', 'h'] }[bad];
    pair.forEach((r, u) => {
      const p = ENDS[r][0], o = ENDS[pair[1 - u]][0], i = NAMES.indexOf(r), ax = J[p * 2], ay = J[p * 2 + 1], dx = J[o * 2] - ax, dy = J[o * 2 + 1] - ay, D = Math.hypot(dx, dy);
      // too far apart: point at each other; too close: both lie the way the longer one points
      const other = rods[NAMES.indexOf(pair[1 - u])], dir = D > rods[i] + other || rods[i] > other ? 1 : -1, z = dir * rods[i] / D, off = u ? 3 : -3;
      tube(g, X(ax) + off, Y(0, ay) + off, X(ax + dx * z) + off, Y(0, ay + dy * z) + off, wd, C.acc, C.edge); label(i, X(ax + dx * z * 0.6) + off * 3, Y(0, ay + dy * z * 0.6) + off * 3);
    });
  }
  const dot = (x, y, r, c) => { g.fillStyle = c; g.strokeStyle = C.edge; g.lineWidth = 1.5; g.beginPath(); g.arc(X(x), Y(0, y), r, 0, TAU); g.fill(); g.stroke(); };
  dot(0, 0, wd * 0.8, C.ink); dot(J[0], J[1], wd * 0.8, C.ink); if (!bad) dot(J[12], J[13], wd * 0.8, C.acc);
  g.font = font(14, 600); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [i, x, y] of tag) { g.fillStyle = C.card; g.beginPath(); g.arc(x, y, 9.5, 0, TAU); g.fill(); g.strokeStyle = hot(i) ? C.acc : C.line; g.lineWidth = 1.5; g.stroke(); g.fillStyle = hot(i) ? C.acc : C.ink; g.fillText(NAMES[i], x, y - 0.5); }
  map.tag = tag;
  if (bad) { g.fillStyle = C.acc; g.font = font(15, 600); g.textAlign = 'left'; g.fillText('These two can’t meet', 8, H - 14); }
}

// ---- charts ----
function drawCuts() {
  const { g, W, H } = cuts; g.clearRect(0, 0, W, H);
  const L = 24, R = 10, T = 26, x = v => L + (W - L - R) * (v + 20) / 40, rh = (H - T - 6) / 13;
  g.font = font(13); g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const v of [-20, -10, 0, 10, 20]) { g.strokeStyle = v ? C.line : C.mute; g.lineWidth = 1; g.beginPath(); g.moveTo(x(v), T - 6); g.lineTo(x(v), H - 4); g.stroke(); g.fillStyle = C.mute; g.textAlign = v === 20 ? 'right' : v === -20 ? 'left' : 'center'; g.fillText(v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}%` : 'his', x(v), 10); }
  CUTS.forEach(([r, a, b, c, d], i) => {
    const y = T + rh * i + 4, h = rh - 8;
    g.fillStyle = C.his; g.globalAlpha = 0.28; g.fillRect(x(a), y, x(d) - x(a), h); g.globalAlpha = 1; g.fillRect(x(b), y, x(c) - x(b), h);
    g.fillStyle = C.ink; g.font = font(15, 600); g.textAlign = 'left'; g.fillText(r, 4, y + h / 2);
  });
  g.strokeStyle = C.card; g.lineWidth = 2; g.beginPath(); g.moveTo(x(0), T); g.lineTo(x(0), H - 4); g.stroke();
}
{
  let t = '<tr><th>Pairs</th><th>Body rises and falls</th><th>Push needed</th><th>Wind to start</th></tr>';
  for (let p = 1; p <= 6; p++) { const b = new Walker(HOLY, p); t += `<tr><td>${p}</td>` + (b.ok ? `<td>${(b.m.bob * U * 1000).toFixed(1)} mm</td><td>${(b.m.push * 100).toFixed(1)}%</td><td>${b.startWind().toFixed(1)} m/s</td></tr>` : '<td colspan="3">falls over</td></tr>'); }
  $('ptab').innerHTML = t;
}

// ---- breeding ----
const GENS = 60, hisScore = fitness(HOLY, 720).score;
let herd = null, breeding = false, winner = null;
function cells() { const { W, H } = herdC, nx = W < 600 ? 2 : 4, ny = 8 / nx; return { nx, ny, w: W / nx, h: H / ny }; }
function drawHerd() {
  const { g, W, H } = herdC; g.clearRect(0, 0, W, H);
  const k = cells(); g.textBaseline = 'alphabetic';
  for (let i = 0; i < 8; i++) {
    const X0 = (i % k.nx) * k.w, Y0 = Math.floor(i / k.nx) * k.h;
    g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.roundRect(X0 + 3, Y0 + 3, k.w - 6, k.h - 6, 8); g.stroke();
    const b = herd && herd.best[i]; if (!b) continue;
    if (!b.path) { b.path = trace(b.n, 90) || []; let m = [0, 0, 0, 0]; for (let q = 0; q < b.path.length; q += 2) { m = [Math.min(m[0], b.path[q], -b.path[q]), Math.max(m[1], b.path[q], -b.path[q]), Math.min(m[2], b.path[q + 1]), Math.max(m[3], b.path[q + 1])]; } b.box = m; }
    const m = b.box, S = Math.min((k.w - 24) / (m[1] - m[0]), (k.h - 36) / (m[3] - m[2])), ox = X0 + k.w / 2, oy = Y0 + 10 + m[3] * S + (k.h - 36 - S * (m[3] - m[2])) / 2;
    const X = x => ox + x * S, Y = (x, y) => oy - y * S;
    for (const sd of [1, 0]) {
      g.strokeStyle = C.acc; g.lineWidth = 1.2; g.beginPath(); for (let q = 0; q < b.path.length; q += 14) g.lineTo(X((sd ? -1 : 1) * b.path[q + 12]), Y(0, b.path[q + 13])); g.closePath(); g.stroke();
      const bad = pose(b.n, angle * 1.5 * b.m.way, sd); drawLeg(g, X, Y, 2, sd ? C.tube2 : C.tube, C.edge, bad);
    }
    g.fillStyle = C.mute; g.font = font(13); g.textAlign = 'left'; g.fillText(`score ${b.m.score.toFixed(3)}`, X0 + 10, Y0 + k.h - 11);
  }
}
function drawProg() {
  const { g, W, H } = prog; g.clearRect(0, 0, W, H);
  const L = 44, B = H - 26, T = 12, x = i => L + (W - L - 12) * i / (GENS - 1), y = v => T + (B - T) * (Math.log10(1) - Math.log10(Math.min(1, Math.max(0.01, v)))) / 2;
  g.font = font(13); g.textBaseline = 'middle';
  for (const v of [1, 0.1, 0.01]) { g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(W - 12, y(v)); g.stroke(); g.fillStyle = C.mute; g.textAlign = 'right'; g.fillText(v, L - 6, y(v)); }
  g.strokeStyle = C.his; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(L, y(hisScore)); g.lineTo(W - 12, y(hisScore)); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.his; g.textAlign = 'left'; g.fillText('Jansen’s leg', L + 6, y(hisScore) + 11);
  g.fillStyle = C.mute; g.fillText('Generation 1', L, H - 9); g.textAlign = 'right'; g.fillText(`${GENS}`, W - 12, H - 9);
  if (herd) { g.strokeStyle = C.acc; g.lineWidth = 2.4; g.beginPath(); herd.log.forEach((v, i) => g.lineTo(x(i), y(v))); g.stroke(); }
}
// the best on a fine set of angles, not only on the last generation's
function pick() { return herd.best.slice(0, 40).map(b => ({ n: b.n, m: fitness(b.n, 720) })).filter(b => b.m).sort((a, b) => a.m.score - b.m.score)[0] || null; }
function breed() {
  const t = performance.now(); let turned = false;
  while (performance.now() - t < 14) if (herd.one()) { turned = true; if (!herd.best.length || herd.gen >= GENS) break; }
  if (!turned) return;
  if (!herd.best.length) { herd = new Herd(Math.random() * 1e9); return; }
  $('take').disabled = false;
  if (herd.gen >= GENS) {
    breeding = false; winner = pick();
    $('bsay').textContent = !winner ? 'None of the finalists survives a finer check. Try again.' : winner.m.score < hisScore
      ? `Done. The best leg scores ${winner.m.score.toFixed(3)}, against ${hisScore.toFixed(3)} for Jansen’s (lower is better). On my flat beach, that is.`
      : `Done, and stuck at ${winner.m.score.toFixed(3)}, against ${hisScore.toFixed(3)} for Jansen’s (lower is better). Another 1,500 may do better.`;
  } else $('bsay').textContent = `Generation ${herd.gen} of ${GENS}. Of the first 1,500, ${herd.alive} could walk at all. Tap a leg to send it to the beach.`;
  $('breed').textContent = breeding ? 'Stop' : 'Start from 1,500 new random legs'; $('breed').setAttribute('aria-pressed', breeding);
  drawProg();
}
function toBeach(n) { change(n.map(v => +v.toFixed(2)), 3); $('beach').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); }

// ---- controls ----
for (let i = 1; i <= 6; i++) { const b = document.createElement('button'); b.textContent = i; b.onclick = () => change(rods, i); $('pairs').append(b); }
NAMES.forEach((r, i) => { const b = document.createElement('button'); b.textContent = r; b.setAttribute('aria-label', `Rod ${r}`); b.onclick = () => { sel = i; controls(); drawBench(); }; $('rods').append(b); });
const setRod = v => { const n = rods.slice(); n[sel] = Math.min(100, Math.max(3, v)); change(n); drawBench(); };
$('wind').oninput = e => { wind = +e.target.value; controls(); };
$('len').oninput = e => setRod(+e.target.value);
$('less').onclick = () => setRod(rods[sel] - HOLY[sel] * 0.01);
$('more').onclick = () => setRod(rods[sel] + HOLY[sel] * 0.01);
$('undo').onclick = () => setRod(HOLY[sel]);
$('pause').onclick = () => { running = !running; controls(); };
$('turn').onclick = () => { spin = !spin; controls(); };
$('crank').oninput = e => { spin = false; angle = e.target.value * TAU / 360; controls(); drawBench(); };
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
  const n = (b.dataset.p === 'near' ? NEAR : HOLY).slice();
  if (b.dataset.p === 'k') { n[10] *= 1.02; sel = 10; }
  if (b.dataset.p === 'e') { n[4] *= 0.9; sel = 4; }
  change(n); drawBench();
});
$('bench').onclick = e => {
  if (!map || !map.tag) return; const r = $('bench').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  let best = 40, hit = -1; for (const [i, a, b] of map.tag) { const d = Math.hypot(a - x, b - y); if (d < best) { best = d; hit = i; } }
  if (hit >= 0) { sel = hit; controls(); drawBench(); }
};
$('breed').onclick = () => { if (breeding) { breeding = false; $('breed').textContent = 'Start from 1,500 new random legs'; $('breed').setAttribute('aria-pressed', false); return; }
  herd = new Herd(Math.random() * 1e9); winner = null; breeding = true; $('take').disabled = true; $('breed').textContent = 'Stop'; $('breed').setAttribute('aria-pressed', true); $('bsay').textContent = 'Testing 1,500 random legs…'; };
$('take').onclick = () => { const b = winner || pick(); if (b) toBeach(b.n); };
$('herd').onclick = e => { const r = $('herd').getBoundingClientRect(), k = cells(), i = Math.floor((e.clientX - r.left) / k.w) + k.nx * Math.floor((e.clientY - r.top) / k.h); if (herd && herd.best[i]) toBeach(herd.best[i].n); };

// ---- the loop ----
function advance(dt) {
  if (running) {
    const x = w.x; for (let i = 0, n = Math.max(1, Math.round(dt / 0.001)); i < n; i++) w.step(wind, dt / n);
    footprints(); blow += wind * dt * 55;
    const v = (w.x - x) * U / dt; shown += (v - shown) * Math.min(1, dt * 1.5);
    stuck = Math.abs(shown) < 0.05 ? stuck + dt : 0;
    $('speed').textContent = w.ok ? `${Math.max(0, shown).toFixed(2)} m/s` : '–';
  }
  if (spin) { angle = (angle + dt * 1.3) % TAU; $('crank').value = angle * 360 / TAU; }
}
function draw() { if (seen.get('beach')) drawBeach(); if (seen.get('bench')) drawBench(); if (seen.get('herd')) drawHerd(); }
let then = 0;
function frame(t) { const dt = Math.min(0.05, (t - then) / 1000 || 0.016); then = t; advance(dt); say(); if (breeding) breed(); draw(); requestAnimationFrame(frame); }
function layout() { colours(); for (const c of [beach, bench, cuts, herdC, prog]) c.fit(); drawBeach(); drawBench(); drawCuts(); drawHerd(); drawProg(); }
addEventListener('resize', layout);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', layout);
change(HOLY, 3); layout(); requestAnimationFrame(frame);
