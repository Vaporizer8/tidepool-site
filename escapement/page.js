'use strict';
(() => {
const D = Esc.D2R, DT = 5e-4;
const KEYS = ['foliot', 'verge', 'anchor', 'deadbeat'];
const MULT = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];
const $ = id => document.getElementById(id);

// ---------- theme and colours ----------
const root = document.documentElement;
$('theme').onclick = () => { const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const cur = root.dataset.theme || (dark ? 'dark' : 'light'); root.dataset.theme = cur === 'dark' ? 'light' : 'dark'; readColours(); drawCharts(); };
const C = {};
function readColours() {
  const probe = $('probe');
  for (const n of ['bg', 'ink', 'mute', 'line', 'card', 'ground', 'grid', 'brass', 'steel', 'acc', 'c-foliot', 'c-verge', 'c-anchor', 'c-deadbeat']) {
    probe.style.color = `var(--${n})`; C[n] = getComputedStyle(probe).color;
  }
}
readColours();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); drawCharts(); });
const alpha = (col, a) => col.replace(/^rgb\(([^)]*)\)$/, `rgba($1,${a})`);

// ---------- state ----------
let key = 'anchor', mi = 5, clock, speed = 1, sound = false, actx = null;
let ups = [], lastPeak = 0, peakNow = 0, prevTh = 0, recoilBeat = 0, recoilShow = 0, phiMax = 0, lastTickSeen = 0;
const trail = [];

function sweepRow(k, m) { return Esc.SWEEP[k].find(r => r.m === m); }
function start() {
  const d = Esc.DESIGNS[key], m = MULT[mi], row = sweepRow(key, m);
  const amp = row && isFinite(row.amp) ? row.amp : d.amp;
  clock = new Esc.Clock(key, { T: d.T * m, amp });
  ups = []; peakNow = 0; lastPeak = amp * D; prevTh = clock.th; recoilBeat = 0; recoilShow = 0; phiMax = clock.phi; lastTickSeen = 0;
  trail.length = 0;
  updateSide();
}
function updateSide() {
  const m = MULT[mi], row = sweepRow(key, m);
  $('wv').textContent = '× ' + m.toFixed(2);
  document.querySelectorAll('#escs button').forEach(b => { b.classList.toggle('on', b.dataset.k === key); b.setAttribute('aria-pressed', b.dataset.k === key); });
  $('rate').textContent = row ? fmtRate(row.rate) : '–';
  $('wnote').textContent = m === 1 ? 'The clock was set right at × 1.' : 'Set right at × 1, then given this weight and left to settle (skipped ahead).';
  drawCharts();
}
function fmtRate(r) {
  if (!isFinite(r)) return '–';
  const a = Math.abs(r), dir = r > 0 ? 'fast' : 'slow';
  if (a < 0.05) return 'on time';
  if (a < 60) return `${a < 10 ? a.toFixed(1) : a.toFixed(0)} s a day ${dir}`;
  if (a < 3600) return `${(a / 60).toFixed(a < 600 ? 1 : 0)} min a day ${dir}`;
  return `${(a / 3600).toFixed(1)} h a day ${dir}`;
}
$('escs').onclick = e => { const b = e.target.closest('button'); if (!b) return; key = b.dataset.k; start(); };
$('weight').oninput = e => { mi = +e.target.value; start(); };
const SPEEDS = [1, 0.25, 0.05];
$('speed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('speed').textContent = 'Speed ' + (speed === 1 ? '1×' : speed === 0.25 ? '¼×' : '1⁄20×'); };
$('sound').onclick = () => {
  sound = !sound; $('sound').textContent = sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', sound);
  if (sound && !actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx && actx.state === 'suspended') actx.resume();
};
let noiseBuf = null;
function click(pallet, strength) {
  if (!sound || !actx) return;
  if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.05, actx.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (actx.sampleRate * 0.004)); }
  const s = actx.createBufferSource(); s.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6;
  f.frequency.value = (key === 'foliot' || key === 'verge' ? 2400 : 3400) * (pallet ? 0.85 : 1);
  const g = actx.createGain(); g.gain.value = Math.min(1, 0.6 * strength);
  s.connect(f).connect(g).connect(actx.destination); s.start();
}

// ---------- simulation loop ----------
let last = null;
function frame(now) {
  if (last === null) last = now;
  let elapsed = Math.min(0.05, (now - last) / 1000) * speed; last = now;
  const n = Math.round(elapsed / DT);
  for (let i = 0; i < n; i++) {
    clock.step(DT);
    const th = clock.th;
    if (prevTh < 0 && th >= 0) { ups.push(clock.t - DT * th / (th - prevTh)); if (ups.length > 6) ups.shift(); }
    peakNow = Math.max(peakNow, Math.abs(th));
    if (Math.sign(th) !== Math.sign(prevTh) && prevTh !== 0) { if (peakNow > 0) lastPeak = peakNow; peakNow = 0; }
    prevTh = th;
    if (clock.phi > phiMax) phiMax = clock.phi; else recoilBeat = Math.max(recoilBeat, phiMax - clock.phi);
    if (clock.ticks !== lastTickSeen) {
      lastTickSeen = clock.ticks; recoilShow = recoilBeat; recoilBeat = 0; phiMax = clock.phi;
      if (i >= n - 40 || speed < 1) click(clock.lastTick.pallet, 1); else if (i % 7 === 0) click(clock.lastTick.pallet, 0.6);
    }
  }
  if (clock.tripped) start();
  draw();
  if (frameCount++ % 10 === 0) {
    $('amp').textContent = '± ' + (lastPeak / D).toFixed(lastPeak / D < 10 ? 2 : 1) + '°';
    const beat = ups.length > 1 ? (ups[ups.length - 1] - ups[0]) / (ups.length - 1) / 2 : NaN;
    $('beat').textContent = isFinite(beat) ? beat.toFixed(4) + ' s' : '…';
    $('recoil').textContent = (recoilShow / D).toFixed(recoilShow / D < 1 ? 2 : 1) + '°';
  }
  requestAnimationFrame(frame);
}
let frameCount = 0;

// ---------- drawing the mechanism ----------
const cv = $('mech'), cx = cv.getContext('2d');
const W = cv.width, H = cv.height;
let small = false; // a phone: the picture is a third of its drawn size, so letter it larger
function toothShape(g, i, phi) {
  // a ratchet tooth with its tip leading (the wheel turns clockwise)
  const p = g.p, a = Math.PI / 2 + 7.5 * p / 2 - i * p - phi;
  const pt = (ang, r) => [r * Math.cos(ang), r * Math.sin(ang)];
  return [pt(a, 1), pt(a + 0.62 * p, 0.83), pt(a + 0.96 * p, 0.83), pt(a + 0.98 * p, 0.86)];
}
function anchorParts(S, ox, oy, lw) {
  const g = clock.g, X = q => ox + S * q[0], Y = q => oy - S * q[1];
  const A = g.A, th = clock.th;
  cx.fillStyle = alpha(C.brass, 0.9); cx.strokeStyle = C.ink; cx.lineWidth = 1.2 * lw;
  cx.beginPath();
  for (let i = 0; i > -g.N; i--) { const t = toothShape(g, i, clock.phi); t.forEach((q, k) => k || i ? cx.lineTo(X(q), Y(q)) : cx.moveTo(X(q), Y(q))); }
  cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = C.ground; cx.beginPath();
  for (let k = 0; k < 4; k++) { const a0 = -clock.phi + k * Math.PI / 2 + 0.18, a1 = a0 + Math.PI / 2 - 0.36;
    cx.moveTo(X([0.2 * Math.cos(a0), 0.2 * Math.sin(a0)]), Y([0.2 * Math.cos(a0), 0.2 * Math.sin(a0)]));
    cx.arc(ox, oy, S * 0.7, -a0, -a1, true); cx.arc(ox, oy, S * 0.2, -a1, -a0, false); cx.closePath(); }
  cx.fill();
  cx.fillStyle = C.ink; cx.beginPath(); cx.arc(ox, oy, 5, 0, 7); cx.fill();
  const pals = clock.palletsAt(th);
  cx.strokeStyle = alpha(C.steel, 0.95); cx.lineCap = 'round';
  for (const pl of pals) { const c = centroid(pl.pts); cx.lineWidth = 0.07 * S; cx.beginPath(); cx.moveTo(X(A), Y(A)); cx.lineTo(X(c), Y(c)); cx.stroke(); }
  cx.lineWidth = lw;
  for (const pl of pals) {
    cx.fillStyle = C.steel; cx.strokeStyle = C.ink; cx.beginPath();
    pl.pts.forEach((q, k) => k ? cx.lineTo(X(q), Y(q)) : cx.moveTo(X(q), Y(q))); cx.closePath(); cx.fill(); cx.stroke();
  }
  cx.fillStyle = C.ink; cx.beginPath(); cx.arc(X(A), Y(A), 6, 0, 7); cx.fill();
  if (clock.contact) { const P = clock.contact.P; cx.fillStyle = C.acc; cx.beginPath(); cx.arc(X(P), Y(P), 3 + 1.5 * lw, 0, 7); cx.fill(); }
  return pals;
}
function drawAnchor() {
  const g = clock.g, S = 165, ox = W * 0.47, oy = 345;
  const X = q => ox + S * q[0], Y = q => oy - S * q[1];
  const A = g.A, th = clock.th;
  const Lp = 3.15, bob = [A[0] + Lp * Math.sin(th), A[1] - Lp * Math.cos(th)];
  drawPendulum(X, Y, A, bob, S, th);
  const pals = anchorParts(S, ox, oy, 1);
  // magnified views of the two pallets (the anchor's own shapes, drawn 2.8 times larger)
  const M = 2.8, r = 108;
  [[0, 128, 560], [1, W - 150, 560]].forEach(([k, ix, iy]) => {
    const c0 = centroid(clock.g.pallets[k].pts);
    const sx = X(c0), sy = Y(c0);
    cx.strokeStyle = alpha(C.mute, 0.5); cx.lineWidth = 1; cx.beginPath(); cx.arc(sx, sy, r / M, 0, 7); cx.stroke();
    cx.save(); cx.beginPath(); cx.arc(ix, iy, r, 0, 7); cx.fillStyle = C.ground; cx.fill(); cx.clip();
    anchorParts(S * M, ix + (ox - sx) * M, iy + (oy - sy) * M, 1.6);
    cx.restore();
    cx.strokeStyle = C.line; cx.lineWidth = 2; cx.beginPath(); cx.arc(ix, iy, r, 0, 7); cx.stroke();
    cx.fillStyle = C.mute; cx.font = `${small ? 28 : 12.5}px "Work Sans",sans-serif`; cx.textAlign = 'center';
    cx.fillText(k ? 'exit pallet' : 'entry pallet', ix, iy + r + (small ? 26 : 16));
  });
  label('Escape wheel (30 teeth) and anchor, from the front', 18, 28);
  drawDial(W - 92, 92, 62, -clock.phi * 1, 'seconds');
}
function centroid(pts) { let x = 0, y = 0; for (const q of pts) { x += q[0]; y += q[1]; } return [x / pts.length, y / pts.length]; }
function drawPendulum(X, Y, A, bob, S, th) {
  cx.strokeStyle = alpha(C.steel, 0.55); cx.lineWidth = 6; cx.beginPath(); cx.moveTo(X(A), Y(A)); cx.lineTo(X(bob), Y(bob)); cx.stroke();
  // swing scale, true size, at the bob
  const Lp = Math.hypot(bob[0] - A[0], bob[1] - A[1]);
  cx.strokeStyle = C.mute; cx.fillStyle = C.mute; cx.lineWidth = 1; cx.font = `${small ? 27 : 12}px "Work Sans",sans-serif`; cx.textAlign = 'center';
  const ticks = key === 'anchor' || key === 'deadbeat' ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-60, -45, -30, -15, 0, 15, 30, 45, 60];
  for (const t of ticks) {
    const a = t * D, r0 = Lp + 0.08, r1 = Lp + (t % (ticks[1] - ticks[0] === 1 ? 2 : 30) === 0 ? 0.16 : 0.12);
    const p0 = [A[0] + r0 * Math.sin(a), A[1] - r0 * Math.cos(a)], p1 = [A[0] + r1 * Math.sin(a), A[1] - r1 * Math.cos(a)];
    if (Y(p0) > H - 4) continue;
    cx.beginPath(); cx.moveTo(X(p0), Y(p0)); cx.lineTo(X(p1), Y(p1)); cx.stroke();
    if (t % (ticks[1] - ticks[0] === 1 ? 2 : 30) === 0) { const p2 = [A[0] + (r1 + 0.09) * Math.sin(a), A[1] - (r1 + 0.09) * Math.cos(a)]; if (Y(p2) < H - 2 && !(small && Math.abs(t) < 4)) cx.fillText(t + '°', X(p2), Y(p2) + (small ? 12 : 4)); }
  }
  // trail of the bob
  trail.push([X(bob), Y(bob)]); if (trail.length > 90) trail.shift();
  cx.strokeStyle = alpha(C.acc, 0.35); cx.lineWidth = 2; cx.beginPath(); trail.forEach((q, k) => k ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.stroke();
  cx.fillStyle = C.brass; cx.strokeStyle = C.ink; cx.beginPath(); cx.arc(X(bob), Y(bob), 26, 0, 7); cx.fill(); cx.stroke();
}
function drawDial(x, y, r, ang, name) {
  cx.fillStyle = C.card; cx.strokeStyle = C.line; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke();
  cx.strokeStyle = C.mute;
  for (let k = 0; k < 60; k++) { const a = k / 60 * 2 * Math.PI, l = k % 5 ? 4 : 9; cx.lineWidth = k % 5 ? 1 : 2;
    cx.beginPath(); cx.moveTo(x + (r - 3) * Math.sin(a), y - (r - 3) * Math.cos(a)); cx.lineTo(x + (r - 3 - l) * Math.sin(a), y - (r - 3 - l) * Math.cos(a)); cx.stroke(); }
  cx.strokeStyle = C.acc; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + (r - 10) * Math.sin(-ang), y - (r - 10) * Math.cos(-ang)); cx.stroke();
  cx.fillStyle = C.mute; cx.font = `${small ? 27 : 12}px "Work Sans",sans-serif`; cx.textAlign = 'center'; cx.fillText(name, x, y + r + (small ? 28 : 16));
}
function label(t, x, y) {
  cx.fillStyle = C.mute; cx.font = `600 ${small ? 28 : 14}px "Work Sans",sans-serif`; cx.textAlign = 'left';
  if (!small) { cx.fillText(t, x, y); return; }
  const cut = t.lastIndexOf(',') + 1; cx.fillText(t.slice(0, cut), x, y + 8); cx.fillText(t.slice(cut).trim(), x, y + 42);
}

function crownTeeth(g) { const t = []; for (let i = 0; i < g.N; i++) { const psi = g.psi(i, clock.phi); t.push({ i, psi, z: Math.sin(psi) }); } return t; }
// Verge pendulum, seen along the verge (Huygens's layout: the pendulum swings across the picture).
// Depth along the verge (z) is shown as a small upward shift, so the two rows of teeth separate.
function drawVerge() {
  const g = clock.g, S = 190, ox = W * 0.47, oy = 230, kz = 0.42;
  const P3 = (x, y, z) => [ox + S * x, oy - S * (y + kz * z)];
  const th = clock.th, toothH = 0.2, rim = -g.e - toothH;
  const X = q => ox + S * q[0], Y = q => oy - S * q[1];
  drawPendulum(X, Y, [0, -kz * 1.3], [2.55 * Math.sin(th), -kz * 1.3 - 2.55 * Math.cos(th)], S, th);
  const teeth = crownTeeth(g);
  const drawTooth = t => {
    const a = t.psi, w = g.p * 0.42;
    const tip = P3(-Math.cos(a), -g.e, Math.sin(a));
    const b0 = P3(-Math.cos(a - w * 0.1), rim, Math.sin(a - w * 0.1)), b1 = P3(-Math.cos(a - w * 1.7), rim, Math.sin(a - w * 1.7));
    cx.beginPath(); cx.moveTo(...b0); cx.lineTo(...tip); cx.lineTo(...b1); cx.closePath(); cx.fill(); cx.stroke();
  };
  // the crown wheel's disc, nearly edge-on
  cx.fillStyle = alpha(C.brass, 0.22); cx.beginPath();
  for (let k = 0; k <= 72; k++) { const a = k / 72 * 2 * Math.PI, q = P3(-Math.cos(a), rim, Math.sin(a)); k ? cx.lineTo(...q) : cx.moveTo(...q); } cx.fill();
  cx.lineWidth = 1; cx.strokeStyle = alpha(C.ink, 0.5); cx.fillStyle = alpha(C.brass, 0.55);
  teeth.filter(t => t.z >= 0).forEach(drawTooth);
  const pals = clock.palletsAt(th);
  const flag = (pl, z) => {
    cx.fillStyle = C.steel; cx.strokeStyle = C.ink; cx.lineWidth = 1;
    const q = pl.pts, dz = 0.12;
    cx.beginPath(); cx.moveTo(...P3(q[0][0], q[0][1], z + dz)); cx.lineTo(...P3(q[1][0], q[1][1], z + dz)); cx.lineTo(...P3(q[1][0], q[1][1], z - dz)); cx.lineTo(...P3(q[0][0], q[0][1], z - dz)); cx.closePath(); cx.fill(); cx.stroke();
  };
  flag(pals[0], 0.95);
  cx.strokeStyle = C.steel; cx.lineWidth = 9; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(...P3(0, 0, 1.3)); cx.lineTo(...P3(0, 0, -1.3)); cx.stroke();
  flag(pals[1], -0.95);
  cx.lineWidth = 1; cx.strokeStyle = C.ink; cx.fillStyle = C.brass;
  teeth.filter(t => t.z < 0).forEach(drawTooth);
  if (clock.contact) { const P = clock.contact.P, z = clock.contact.pallet === 0 ? 0.95 : -0.95; cx.fillStyle = C.acc; cx.beginPath(); cx.arc(...P3(P[0], P[1], z), 5, 0, 7); cx.fill(); }
  label('Crown wheel, verge and pendulum, looking along the verge', 18, 28);
  drawDial(W - 92, 92, 62, -clock.phi, 'crown wheel');
}
// Verge and foliot, the textbook view: the crown wheel faces us, the verge stands
// in front of it, and the foliot turns on top. Depth (toward us) shows as a shift down.
function drawFoliot() {
  const g = clock.g, S = 165, ox = W * 0.47, oy = 400, ky = 0.38;
  const P3 = (x, y, z) => [ox + S * x, oy - S * (z + ky * y)];
  const th = clock.th, toothH = 0.28, back = -g.e - toothH;
  // wheel disc and spokes
  cx.fillStyle = alpha(C.brass, 0.85); cx.strokeStyle = C.ink; cx.lineWidth = 1.2;
  const ring = (r, y) => { cx.beginPath(); for (let k = 0; k <= 72; k++) { const a = k / 72 * 2 * Math.PI, q = P3(r * Math.cos(a), y, r * Math.sin(a)); k ? cx.lineTo(...q) : cx.moveTo(...q); } };
  ring(1, back); cx.fill(); cx.stroke();
  cx.fillStyle = C.ground; ring(0.8, back); cx.fill(); cx.stroke();
  cx.strokeStyle = alpha(C.brass, 0.95); cx.lineWidth = 12;
  for (let k = 0; k < 3; k++) { const a = clock.phi + k * 2 * Math.PI / 3; cx.beginPath(); cx.moveTo(...P3(0, back, 0)); cx.lineTo(...P3(-0.82 * Math.cos(a), back, 0.82 * Math.sin(a))); cx.stroke(); }
  cx.fillStyle = C.ink; cx.beginPath(); cx.arc(...P3(0, back, 0), 5, 0, 7); cx.fill();
  // teeth: they stick out of the rim toward us, leaning back from their tips
  const teeth = crownTeeth(g);
  cx.lineWidth = 1; cx.strokeStyle = C.ink; cx.fillStyle = C.brass;
  for (const t of teeth) {
    const a = t.psi, w = g.p * 0.42;
    const pt = (aa, y) => P3(-Math.cos(aa), y, Math.sin(aa));
    cx.beginPath(); cx.moveTo(...pt(a - w * 0.1, back)); cx.lineTo(...pt(a, -g.e)); cx.lineTo(...pt(a - w * 1.7, back)); cx.closePath(); cx.fill(); cx.stroke();
  }
  // flags, verge, foliot
  const pals = clock.palletsAt(th);
  const flag = (pl, z) => {
    const q = pl.pts, dz = 0.13;
    cx.fillStyle = C.steel; cx.strokeStyle = C.ink; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(...P3(q[0][0], q[0][1], z + dz)); cx.lineTo(...P3(q[1][0], q[1][1], z + dz)); cx.lineTo(...P3(q[1][0], q[1][1], z - dz)); cx.lineTo(...P3(q[0][0], q[0][1], z - dz)); cx.closePath(); cx.fill(); cx.stroke();
  };
  flag(pals[0], 0.93); flag(pals[1], -0.93);
  cx.strokeStyle = C.steel; cx.lineWidth = 9; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(...P3(0, 0, -1.25)); cx.lineTo(...P3(0, 0, 1.62)); cx.stroke();
  if (clock.contact) { const P = clock.contact.P, z = clock.contact.pallet === 0 ? 0.93 : -0.93; cx.fillStyle = C.acc; cx.beginPath(); cx.arc(...P3(P[0], P[1], z), 5, 0, 7); cx.fill(); }
  const zf = 1.62, len = 1.55, c = Math.cos(th), s = Math.sin(th);
  // swing marks on an ellipse around the foliot
  cx.strokeStyle = C.mute; cx.lineWidth = 1;
  for (const t of [-60, -45, -30, -15, 0, 15, 30, 45, 60]) for (const e of [-1, 1]) { const a2 = t * D;
    const q0 = P3(e * 1.66 * Math.cos(a2), e * 1.66 * Math.sin(a2), zf), q1 = P3(e * (t % 30 ? 1.72 : 1.8) * Math.cos(a2), e * (t % 30 ? 1.72 : 1.8) * Math.sin(a2), zf);
    cx.beginPath(); cx.moveTo(...q0); cx.lineTo(...q1); cx.stroke(); }
  cx.strokeStyle = C.steel; cx.lineWidth = 10; cx.beginPath(); cx.moveTo(...P3(-len * c, -len * s, zf)); cx.lineTo(...P3(len * c, len * s, zf)); cx.stroke();
  for (const e of [-1, 1]) { const q = P3(e * 1.3 * c, e * 1.3 * s, zf); cx.fillStyle = C.brass; cx.strokeStyle = C.ink; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(q[0], q[1], 15, 18, 0, 0, 7); cx.fill(); cx.stroke(); }
  label('Crown wheel, verge and foliot, from the front', 18, 28);
  drawDial(W - 92, 92, 62, -clock.phi, 'crown wheel');
}
function draw() {
  small = cv.clientWidth > 0 && cv.clientWidth < 520;
  cx.clearRect(0, 0, W, H);
  if (key === 'anchor' || key === 'deadbeat') drawAnchor(); else if (key === 'foliot') drawFoliot(); else drawVerge();
}

// ---------- charts ----------
const COL = k => C['c-' + k];
const NAMES = { foliot: 'Verge and foliot', verge: 'Verge pendulum', anchor: 'Recoil anchor', deadbeat: 'Deadbeat' };

const sl = v => Math.sign(v) * Math.log10(1 + Math.abs(v));
function drawCharts() { if (!C.ink) return; drawRates(); drawCirc(); }
addEventListener('resize', drawCharts);
// On a phone a wide chart would shrink until its lettering can't be read, so it gets its own, narrower drawing size there.
const fit = (c, W, H, w, h) => {
  const small = c.clientWidth > 0 && c.clientWidth < 520, s = small ? 2.5 : 1, a = small ? w : W, b = small ? h : H;
  if (c.width !== a * s || c.height !== b * s) { c.width = a * s; c.height = b * s; c.style.aspectRatio = a + ' / ' + b; }
  const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
  return [g, a, b, small];
};
// one small panel per escapement, each with its own unit: hours, minutes or seconds a day
function drawRates() {
  const [x, w, h, sm] = fit($('rates'), 960, 540, 340, 400);
  x.clearRect(0, 0, w, h);
  const pw = w / 2, ph = h / 2;
  KEYS.forEach((k, idx) => {
    const ox = (idx % 2) * pw, oy = Math.floor(idx / 2) * ph;
    const L = ox + (sm ? 58 : 74), R = ox + pw - (sm ? 12 : 18), T = oy + 34, B = oy + ph - 34;
    const rows = Esc.SWEEP[k].filter(r => isFinite(r.rate));
    const mx = Math.max(...rows.map(r => Math.abs(r.rate)));
    const [unit, div] = mx > 3 * 3600 ? ['h', 3600] : mx > 180 ? ['min', 60] : ['s', 1];
    const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); for (const f of [1, 2, 2.5, 5, 10]) if (f * p >= v) return f * p; };
    const top = nice(mx / div * 1.05), step = top / 2;
    const X = m => L + (m - 0.5) / 1.5 * (R - L), Y = v => T + (1 - (v / div + top) / (2 * top)) * (B - T);
    x.font = '600 15px "Work Sans",sans-serif'; x.fillStyle = COL(k); x.textAlign = 'left'; x.fillText(NAMES[k], sm ? ox + 8 : L, oy + 20);
    x.font = '12.5px "Work Sans",sans-serif'; x.fillStyle = C.mute; x.strokeStyle = C.grid; x.lineWidth = 1; x.textAlign = 'right';
    for (let v = -top; v <= top + 1e-9; v += step) { const y = Y(v * div); x.globalAlpha = v ? 0.55 : 1; x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke(); x.globalAlpha = 1;
      x.fillText(v ? `${v > 0 ? '+' : '−'}${+Math.abs(v).toPrecision(3)} ${unit}` : '0', L - 7, y + 4); }
    x.textAlign = 'center';
    for (const m of sm ? [0.5, 1, 2] : [0.5, 1, 1.5, 2]) x.fillText('× ' + m, X(m), B + 18);
    x.strokeStyle = COL(k); x.lineWidth = k === key ? 3.5 : 2.2; x.beginPath();
    rows.forEach((r, i) => i ? x.lineTo(X(r.m), Y(r.rate)) : x.moveTo(X(r.m), Y(r.rate))); x.stroke();
    x.fillStyle = COL(k); for (const r of rows) { x.beginPath(); x.arc(X(r.m), Y(r.rate), 3, 0, 7); x.fill(); }
    x.textAlign = 'left'; x.fillStyle = C.mute; x.fillText('fast', R - 30, T + 12); x.fillText('slow', R - 30, B - 6);
    if (k === key) { const r = sweepRow(key, MULT[mi]); if (r && isFinite(r.rate)) { x.strokeStyle = C.ink; x.lineWidth = 2; x.beginPath(); x.arc(X(r.m), Y(r.rate), 8, 0, 7); x.stroke(); } }
  });
}
// circular error on log-log axes, where it is a straight line (it grows as the square of the swing)
function drawCirc() {
  const [x, w, h, sm] = fit($('circ'), 960, 420, 340, 320);
  const L = sm ? 68 : 96, R = 20, T = 16, B = 46;
  x.clearRect(0, 0, w, h);
  const a0 = 0.5, a1 = 70, y0 = 0.1, y1 = 3 * 3600;
  const X = a => L + Math.log(a / a0) / Math.log(a1 / a0) * (w - L - R);
  const Y = v => T + (1 - Math.log(v / y0) / Math.log(y1 / y0)) * (h - T - B);
  const day = a => (Esc.circular(a * D) - 1) * 86400; // seconds a day slower than a tiny swing
  x.font = '13px "Work Sans",sans-serif'; x.fillStyle = C.mute; x.strokeStyle = C.grid; x.lineWidth = 1; x.textAlign = 'right';
  for (const [v, t] of [[0.1, '0.1 s'], [1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h']]) {
    const y = Y(v); x.beginPath(); x.moveTo(L, y); x.lineTo(w - R, y); x.stroke(); x.fillText(t, L - 8, y + 4); }
  x.textAlign = 'center';
  for (const a of sm ? [0.5, 2, 10, 50] : [0.5, 1, 2, 5, 10, 20, 50]) { x.beginPath(); x.moveTo(X(a), T); x.lineTo(X(a), h - B); x.globalAlpha = 0.4; x.stroke(); x.globalAlpha = 1; x.fillText('± ' + a + '°', X(a), h - B + 20); }
  x.fillText('swing (each side)', (L + w - R) / 2, h - 6);
  x.save(); x.translate(16, (T + h - B) / 2); x.rotate(-Math.PI / 2); x.fillText('slower per day', 0, 0); x.restore();
  x.strokeStyle = C.ink; x.lineWidth = 2; x.beginPath();
  for (let k = 0; k <= 200; k++) { const a = a0 * Math.pow(a1 / a0, k / 200); k ? x.lineTo(X(a), Y(day(a))) : x.moveTo(X(a), Y(day(a))); } x.stroke();
  const off = { verge: [-14, -12, 'right'], anchor: [10, -10, 'left'], deadbeat: [-12, 14, 'right'] };
  for (const k of ['verge', 'anchor', 'deadbeat']) {
    const rows = Esc.SWEEP[k].filter(r => isFinite(r.amp)); const lo = Math.min(...rows.map(r => r.amp)), hi = Math.max(...rows.map(r => r.amp));
    const shift = k === 'anchor' ? -7 : k === 'deadbeat' ? 7 : 0;
    x.strokeStyle = COL(k); x.lineWidth = 8; x.globalAlpha = 0.8; x.beginPath();
    for (let i = 0; i <= 30; i++) { const a = lo + (hi - lo) * i / 30, q = [X(a), Y(day(a)) + shift]; i ? x.lineTo(...q) : x.moveTo(...q); } x.stroke(); x.globalAlpha = 1;
    const [dx, dy, al] = sm && k === 'deadbeat' ? [10, 16, 'left'] : off[k], am = k === 'anchor' || (sm && k === 'deadbeat') ? hi : lo;
    x.fillStyle = COL(k); x.textAlign = al; x.font = '600 13px "Work Sans",sans-serif';
    x.fillText(sm ? NAMES[k] : NAMES[k] + `, ± ${lo.toFixed(lo < 10 ? 1 : 0)}° to ${hi.toFixed(hi < 10 ? 1 : 0)}°`, X(am) + dx, Y(day(am)) + shift + dy);
    x.font = '13px "Work Sans",sans-serif';
  }
}

// ---------- table and summary ----------
(function table() {
  // split each pendulum's change at twice the weight into circular error (from its wider swing) and the rest
  const rows = KEYS.map(k => { const s = Esc.SWEEP[k], r = m => s.find(q => q.m === m);
    const r1 = r(1), r2 = r(2);
    let circ = '–', rest = '–';
    if (Esc.DESIGNS[k].osc === 'pendulum') {
      const c = (Esc.circular(r1.amp * D) / Esc.circular(r2.amp * D) - 1) * 86400;
      circ = fmtRate(c); rest = fmtRate(r2.rate - c);
    }
    return `<tr><td>${NAMES[k]}</td><td class="n">± ${r1.amp.toFixed(r1.amp < 10 ? 2 : 1)}° → ± ${r2.amp.toFixed(r2.amp < 10 ? 2 : 1)}°</td><td class="n">${fmtRate(r(0.5).rate)}</td><td class="n">${fmtRate(r2.rate)}</td><td class="n">${circ}</td><td class="n">${rest}</td></tr>`; });
  $('tab').innerHTML = `<thead><tr><th>Escapement</th><th class="n">Swing, × 1 → × 2</th><th class="n">Half the weight</th><th class="n">Twice the weight</th><th class="n">… of which circular error</th><th class="n">… of which the escapement</th></tr></thead><tbody>${rows.join('')}</tbody>`;
})();

start();
requestAnimationFrame(frame);
})();
