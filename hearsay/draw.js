// The picture: a painted island seen from the south, with everybody on it.
(function (G) {
'use strict';
const {P, IDS, SPOT, IN, W, H, COAST, LINES} = G, INK = '#2b2118', TAU = Math.PI * 2;
let sd = 7; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647, seed = n => { sd = n; };
function smooth(c, pts, closed) { const n = pts.length; c.beginPath(); const m = i => { const a = pts[(i + n) % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  if (closed) { const s = m(-1); c.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = m(i); c.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); } c.closePath(); }
  else { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) c.lineTo(pts[i][0], pts[i][1]); } }
const poly = (c, p, f, s, lw) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (s !== 0) { c.strokeStyle = s || INK; c.lineWidth = lw || 1.5; c.lineJoin = 'round'; c.stroke(); } };
const disc = (c, x, y, r, f, s, lw) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = lw || 1.2; c.stroke(); } };
const line = (c, pts, s, lw) => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.strokeStyle = s || INK; c.lineWidth = lw || 1.5; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
function inside(x, y) { let r = false; for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) { const [a, b] = COAST[i], [c, d] = COAST[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; }

// ---- the ground, painted once ----
const TREES = [];
function ground(scale) {
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale; const c = cv.getContext('2d'); c.scale(scale, scale); seed(11);
  // sea, getting paler towards the shore
  c.fillStyle = '#2a6a78'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) { const x = rr() * W, y = rr() * H, l = 30 + rr() * 120; c.strokeStyle = rr() < .5 ? 'rgba(20,70,86,.16)' : 'rgba(120,180,180,.09)'; c.lineWidth = 3 + rr() * 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 5 + rr() * 10, x + l, y); c.stroke(); }
  c.lineJoin = 'round'; for (const [w, a] of [[150, .10], [104, .14], [64, .2], [30, .35]]) { smooth(c, shift(COAST, 0, 14), true); c.strokeStyle = `rgba(126,196,184,${a})`; c.lineWidth = w; c.stroke(); }
  // cliffs: the same outline, lower down
  smooth(c, shift(COAST, 0, 30), true); c.fillStyle = '#6d5a49'; c.fill(); c.save(); c.clip();
  for (let i = 0; i < 900; i++) { const x = 260 + rr() * 1400, y = 300 + rr() * 760; c.strokeStyle = rr() < .5 ? 'rgba(40,28,20,.28)' : 'rgba(214,190,150,.28)'; c.lineWidth = 1 + rr() * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr() * 6 - 3, y + 12 + rr() * 18); c.stroke(); } c.restore();
  smooth(c, shift(COAST, 0, 30), true); c.strokeStyle = 'rgba(240,250,244,.75)'; c.lineWidth = 3; c.stroke();
  // grass
  smooth(c, COAST, true); c.fillStyle = '#9fae5c'; c.fill(); c.save(); c.clip();
  const blob = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, k = .88 + rr() * .24; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); } c.fill(); };
  for (let i = 0; i < 260; i++) blob(260 + rr() * 1380, 170 + rr() * 820, 30 + rr() * 90, 14 + rr() * 34, ['rgba(126,148,66,.18)','rgba(188,190,104,.18)','rgba(92,124,64,.12)','rgba(214,196,110,.12)'][rr() * 4 | 0]);
  // moor and hills in the north
  for (const [x, y, rx, ry] of [[610, 340, 190, 80], [820, 320, 170, 62], [1240, 260, 260, 80], [440, 440, 110, 90]]) { blob(x, y, rx, ry, 'rgba(128,112,84,.20)'); blob(x - 10, y - 12, rx * .7, ry * .6, 'rgba(150,104,128,.22)'); }
  for (let i = 0; i < 260; i++) { const x = 360 + rr() * 1100, y = 215 + rr() * 170; c.fillStyle = ['rgba(150,92,130,.5)','rgba(110,120,60,.5)','rgba(176,120,150,.4)'][rr() * 3 | 0]; c.beginPath(); c.ellipse(x, y, 3 + rr() * 5, 1.5 + rr() * 2, 0, 0, TAU); c.fill(); }
  // fields round the farm
  const fields = [[[1330,470],[1455,440],[1525,520],[1500,610],[1370,640],[1340,560]], [[1150,480],[1260,450],[1290,520],[1190,560]], [[1190,575],[1275,540],[1290,640],[1230,668]], [[960,600],[1080,580],[1110,650],[990,690]], [[1010,480],[1110,480],[1130,560],[1030,545]]], fc = ['#b7bd6c','#c9b45d','#8fa04e','#d2bd68','#a5b260'];
  fields.forEach((f, k) => { poly(c, f, fc[k], 0); c.save(); c.beginPath(); f.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.clip(); if (k) for (let i = -300; i < 300; i += 9) { c.strokeStyle = 'rgba(80,76,30,.20)'; c.lineWidth = 2; c.beginPath(); c.moveTo(f[0][0] + i, f[0][1] - 60); c.lineTo(f[0][0] + i + (k % 2 ? 90 : -60), f[0][1] + 260); c.stroke(); } c.restore();
    for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 7; for (let j = 0; j < n; j++) { const t = j / n; disc(c, a[0] + (b[0] - a[0]) * t + rr() * 3, a[1] + (b[1] - a[1]) * t + rr() * 3, 3 + rr() * 2.4, ['#5d7440','#6d8447','#4f6638'][rr() * 3 | 0]); } } });
  // beach
  blob(1190, 940, 165, 62, '#e6d3a0'); blob(1165, 925, 130, 40, '#efdfb4'); for (let i = 0; i < 90; i++) disc(c, 1050 + rr() * 280, 890 + rr() * 80, .8 + rr() * 1.4, 'rgba(120,90,50,.4)');
  blob(450, 812, 80, 28, '#dfcc9b');
  // village green and square
  blob(700, 620, 74, 34, '#d9c79a'); for (let i = 0; i < 90; i++) { const a = rr() * TAU, r = Math.sqrt(rr()); c.strokeStyle = 'rgba(100,80,50,.32)'; c.lineWidth = 1; c.beginPath(); c.ellipse(700 + Math.cos(a) * r * 62, 620 + Math.sin(a) * r * 27, 5, 2.6, 0, 0, TAU); c.stroke(); }
  // paths
  for (const l of LINES) { smooth(c, l, false); c.lineCap = 'round'; c.strokeStyle = 'rgba(94,78,44,.38)'; c.lineWidth = 15; c.stroke(); } for (const l of LINES) { smooth(c, l, false); c.strokeStyle = '#dccb9c'; c.lineWidth = 11.5; c.stroke(); } for (const l of LINES) { smooth(c, l, false); c.strokeStyle = 'rgba(255,246,214,.5)'; c.lineWidth = 3; c.setLineDash([2, 13, 7, 17]); c.stroke(); c.setLineDash([]); }
  // tufts and flowers
  const clear = (x, y, d) => LINES.every(l => l.every(q => Math.hypot(q[0] - x, q[1] - y) > d)) && Object.values(SPOT).every(q => Math.hypot(q[0] - x, (q[1] - 28 - y)) > d + 34);
  for (let i = 0; i < 900; i++) { const x = 290 + rr() * 1340, y = 190 + rr() * 780; if (!inside(x, y) || !clear(x, y, 9)) continue; if (rr() < .75) { c.strokeStyle = 'rgba(66,92,40,.5)'; c.lineWidth = 1.1; for (const d of [-2.4, 0, 2.4]) { c.beginPath(); c.moveTo(x + d * .4, y); c.lineTo(x + d, y - 4 - rr() * 3); c.stroke(); } } else for (let k = 0; k < 4; k++) disc(c, x + rr() * 12, y + rr() * 7, 1.3, ['#fff6da','#f2c14e','#d9688a','#fff6da'][rr() * 4 | 0]); }
  c.restore();
  // gardens
  for (const [x, y] of [[1155, 372], [1365, 612], [845, 478], [1140, 838], [580, 602]]) { c.fillStyle = '#7b6140'; c.fillRect(x - 24, y - 8, 48, 20); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) disc(c, x - 18 + i * 12, y - 3 + j * 9, 3.6, '#8fb05a', '#54702f', 1); }
  // land edge
  smooth(c, COAST, true); c.strokeStyle = 'rgba(43,33,24,.55)'; c.lineWidth = 2.2; c.stroke();
  // the quay
  poly(c, [[590, 806], [735, 800], [742, 842], [700, 850], [700, 905], [672, 908], [670, 852], [588, 850]], '#b8ab94', INK, 2); poly(c, [[588, 850], [670, 852], [672, 908], [700, 905], [700, 850], [742, 842], [742, 858], [712, 866], [712, 922], [664, 926], [660, 868], [588, 866]], '#80735f', INK, 1.6);
  c.strokeStyle = 'rgba(60,46,30,.3)'; c.lineWidth = 1; for (let i = 0; i < 40; i++) { const x = 594 + rr() * 138, y = 806 + rr() * 34; c.strokeRect(x, y, 13, 7); }
  // graves, the Old Man, fence
  for (let i = 0; i < 13; i++) { const x = 1075 + (i % 5) * 23 + rr() * 6, y = 398 + (i / 5 | 0) * 17 + rr() * 5; if (Math.hypot(x - 1115, y - 430) < 14) continue; c.beginPath(); c.moveTo(x - 4.5, y); c.lineTo(x - 4.5, y - 9); c.arc(x, y - 9, 4.5, Math.PI, 0); c.lineTo(x + 4.5, y); c.closePath(); c.fillStyle = '#b9b5a8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); }
  for (let i = 0; i < 240; i++) { const x = 310 + rr() * 1290, y = 210 + rr() * 730; if (inside(x, y) && inside(x, y + 14) && clear(x, y, 22) && !(x > 1320 && x < 1530 && y > 430 && y < 650) && (rr() < .42 || y > 420) && !(x > 1050 && x < 1330 && y > 870)) TREES.push([x, y, 9 + rr() * 9, rr()]); }
  TREES.push([1150, 418, 17, 2]); TREES.sort((a, b) => a[1] - b[1]);
  return cv;
}
function tree(c, x, y, r, k) {
  if (k === 2) { c.fillStyle = 'rgba(30,40,20,.25)'; c.beginPath(); c.ellipse(x, y + 1, r, r * .35, 0, 0, TAU); c.fill(); poly(c, [[x - 11, y], [x - 13, y - 26], [x, y - 52], [x + 13, y - 26], [x + 11, y]], '#33502f', INK, 1.4); for (let i = 0; i < 5; i++) disc(c, x - 18 + i * 9, y + 5 + (i % 2) * 4, 3, ['#d6457f','#e8893a','#c0392b'][i % 3], INK, .8); return; }
  c.fillStyle = 'rgba(30,40,20,.22)'; c.beginPath(); c.ellipse(x + 2, y + 1, r * .9, r * .32, 0, 0, TAU); c.fill(); line(c, [[x, y], [x + 1, y - r]], '#5d4328', 2.6);
  if (k > .62) { poly(c, [[x - r * .7, y - r * .5], [x, y - r * 2.7], [x + r * .7, y - r * .5]], '#4e6b3d', 'rgba(43,33,24,.6)', 1.2); return; }
  const col = k > .3 ? '#6e8a45' : '#7f9a4d'; for (const [a, b, q] of [[-.5, -1.1, .62], [.5, -1.15, .64], [0, -1.65, .74]]) disc(c, x + a * r, y + b * r, q * r, col, 'rgba(43,33,24,.45)', 1.2); for (const [a, b, q] of [[-.5, -1.1, .56], [.5, -1.15, .58], [0, -1.65, .68]]) disc(c, x + a * r, y + b * r, q * r, col); disc(c, x - r * .2, y - r * 1.9, r * .28, 'rgba(226,226,140,.32)');
}

// ---- buildings ----
const B = {
 post:{w:66, h:32, roof:'#a8452f', wall:'#f0e2c4', door:'#b5312a'}, shop:{w:76, h:34, roof:'#59606b', wall:'#e6d8b8', door:'#3f6b4a', awn:1}, pub:{w:96, h:38, roof:'#8a5a36', wall:'#f4ead2', door:'#5e2b44', beams:1, two:1}, office:{w:58, h:32, roof:'#3c4f63', wall:'#dfe5e4', door:'#1f3a5c', flag:1},
 boathouse:{w:92, h:34, roof:'#6d5236', wall:'#a47a4c', door:'#4a3421', big:1}, school:{w:84, h:34, roof:'#7d4a3a', wall:'#e9d9b0', door:'#2f6f75', gable:1}, surgery:{w:62, h:32, roof:'#6a7d74', wall:'#f7f3e8', door:'#4c8a63', cross:1}, chapel:{w:74, h:38, roof:'#575a61', wall:'#cfc6b2', door:'#5a3a26', tower:1},
 vicarage:{w:60, h:32, roof:'#8d4b3b', wall:'#ded0ae', door:'#2b2b33'}, osric:{w:50, h:27, roof:'#b09a5a', wall:'#d8cfbc', door:'#33302c', thatch:1}, farm:{w:80, h:32, roof:'#9b4a34', wall:'#e8ddc4', door:'#6a5590'}, crane:{w:60, h:30, roof:'#4f6f86', wall:'#f3dfae', door:'#c9761f'}
};
function windowAt(c, x, y, w, h, lit, boarded) { c.fillStyle = lit ? '#ffd873' : '#4c5a62'; c.fillRect(x, y, w, h); c.strokeStyle = INK; c.lineWidth = 1.2; c.strokeRect(x, y, w, h); line(c, [[x + w / 2, y], [x + w / 2, y + h]], INK, .9); line(c, [[x, y + h / 2], [x + w, y + h / 2]], INK, .9); if (boarded) { line(c, [[x - 3, y + 1], [x + w + 3, y + h - 1]], '#b88a52', 4); line(c, [[x - 3, y + h - 1], [x + w + 3, y + 1]], '#a5763f', 4); } }
function house(c, id, o) {
  const [px, py] = SPOT[id], y = py - 9, x = px;
  if (id === 'lighthouse') { c.fillStyle = 'rgba(30,30,20,.25)'; c.beginPath(); c.ellipse(x + 8, y, 44, 10, 0, 0, TAU); c.fill(); poly(c, [[x + 12, y], [x + 12, y - 24], [x + 28, y - 38], [x + 50, y - 24], [x + 50, y]], '#e8dfcc'); poly(c, [[x + 8, y - 24], [x + 20, y - 42], [x + 44, y - 42], [x + 54, y - 24]], '#4a5b68'); windowAt(c, x + 25, y - 18, 11, 9, o.lit, o.board);
    poly(c, [[x - 24, y], [x - 16, y - 108], [x + 12, y - 108], [x + 20, y]], '#f5efe2'); for (const k of [22, 62]) { const a = k / 108 * 8, b = (k + 20) / 108 * 8; poly(c, [[x - 24 + a, y - k], [x - 24 + b, y - k - 20], [x + 20 - b, y - k - 20], [x + 20 - a, y - k]], '#b8402f', 0); } poly(c, [[x - 24, y], [x - 16, y - 108], [x + 12, y - 108], [x + 20, y]], null);
    poly(c, [[x - 21, y - 108], [x - 21, y - 113], [x + 17, y - 113], [x + 17, y - 108]], '#3b4550'); c.fillStyle = o.lamp ? '#fff2a8' : '#8fb4bd'; c.fillRect(x - 11, y - 130, 18, 17); c.strokeStyle = INK; c.strokeRect(x - 11, y - 130, 18, 17); line(c, [[x - 2, y - 130], [x - 2, y - 113]], INK, 1); poly(c, [[x - 15, y - 130], [x - 2, y - 144], [x + 11, y - 130]], '#b8402f'); poly(c, [[x - 8, y], [x - 8, y - 16], [x + 4, y - 16], [x + 4, y]], '#2f4a63'); return; }
  if (id === 'mill') { c.fillStyle = 'rgba(30,30,20,.25)'; c.beginPath(); c.ellipse(x + 5, y, 36, 9, 0, 0, TAU); c.fill(); poly(c, [[x - 28, y], [x - 18, y - 66], [x + 18, y - 66], [x + 28, y]], '#e9dfc9'); poly(c, [[x - 21, y - 66], [x, y - 90], [x + 21, y - 66]], '#5b4a6a'); poly(c, [[x - 7, y], [x - 7, y - 18], [x + 7, y - 18], [x + 7, y]], '#c98aa0'); windowAt(c, x - 5, y - 46, 10, 11, o.lit, o.board); c.save(); c.translate(x, y - 68); c.rotate(o.t * .25); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); line(c, [[0, 0], [0, -52]], '#4a3421', 2.6); c.fillStyle = 'rgba(248,240,218,.92)'; c.fillRect(1, -52, 12, 38); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(1, -52, 12, 38); for (let j = 1; j < 4; j++) line(c, [[1, -52 + j * 9.5], [13, -52 + j * 9.5]], INK, .7); } c.restore(); disc(c, x, y - 68, 3.4, '#4a3421'); return; }
  const b = B[id], w = b.w / 2, h = b.h * (b.two ? 1.45 : 1), d = 26, ov = 5;
  c.fillStyle = 'rgba(30,30,20,.24)'; c.beginPath(); c.ellipse(x + 6, y + 1, w + 9, 9, 0, 0, TAU); c.fill();
  if (b.tower) { poly(c, [[x + w - 8, y - 6], [x + w - 8, y - 84], [x + w + 20, y - 84], [x + w + 20, y - 6]], '#bfb5a0'); poly(c, [[x + w - 12, y - 84], [x + w + 6, y - 112], [x + w + 24, y - 84]], '#4d5057'); c.fillStyle = '#3a332b'; c.beginPath(); c.arc(x + w + 6, y - 68, 6, Math.PI, 0); c.lineTo(x + w + 12, y - 58); c.lineTo(x + w, y - 58); c.fill(); c.save(); c.translate(x + w + 6, y - 72); c.rotate(o.toll ? Math.sin(o.t * 5) * .6 : 0); poly(c, [[-4, 9], [-3, 2], [3, 2], [4, 9]], '#d9a93a', INK, 1); c.restore(); }
  if (!b.thatch) { const cx = x - w + 14; poly(c, [[cx, y - h - 10], [cx, y - h - d - 11], [cx + 9, y - h - d - 11], [cx + 9, y - h - 10]], '#9c7a62'); }
  poly(c, [[x - w, y], [x - w, y - h], [x + w, y - h], [x + w, y]], b.wall);
  if (b.beams) for (const k of [-w + 3, -w * .34, w * .34, w - 3]) line(c, [[x + k, y - 1], [x + k, y - h]], '#6b4a2e', 3.2);
  if (b.beams) line(c, [[x - w, y - h * .5], [x + w, y - h * .5]], '#6b4a2e', 3.2);
  poly(c, [[x - w - ov, y - h + 3], [x - w + 7, y - h - d], [x + w - 7, y - h - d], [x + w + ov, y - h + 3]], b.roof); c.save(); c.globalAlpha = .22; for (let i = 1; i < 4; i++) { const t = i / 4; line(c, [[x - w - ov + 12 * t, y - h + 3 - (d + 3) * t], [x + w + ov - 12 * t, y - h + 3 - (d + 3) * t]], '#000', 1.3); } c.restore(); line(c, [[x - w + 9, y - h - d + 1.5], [x + w - 9, y - h - d + 1.5]], 'rgba(255,240,210,.5)', 2);
  if (b.big) { poly(c, [[x - 24, y], [x - 24, y - 26], [x + 24, y - 26], [x + 24, y]], '#3b2a1b'); c.strokeStyle = '#c79a62'; c.lineWidth = 2; for (let i = -2; i < 3; i++) { c.beginPath(); c.arc(x + i * 8, y - 14, 9, .3, Math.PI - .3); c.stroke(); } }
  else { poly(c, [[x - 7, y], [x - 7, y - 21], [x + 7, y - 21], [x + 7, y]], b.door); disc(c, x + 4, y - 10, 1.2, '#f3d27a'); }
  const ww = b.big ? 10 : 12, wx = b.big ? [-w + 6, w - 16] : [-w * .62 - 6, w * .62 - 6]; for (const k of wx) windowAt(c, x + k, y - 24, ww, 12, o.lit, o.board); if (b.two) for (const k of [-w * .66 - 6, -6, w * .66 - 6]) windowAt(c, x + k, y - h + 7, 12, 11, o.lit, o.board);
  if (b.awn) { for (let i = 0; i < 9; i++) poly(c, [[x - w + 2 + i * 8, y - 30], [x - w + 10 + i * 8, y - 30], [x - w + 10.5 + i * 8, y - 22], [x - w + 1.5 + i * 8, y - 22]], i % 2 ? '#f6efdc' : '#4f8258', INK, .8); c.fillStyle = '#a9743f'; c.fillRect(x + w - 4, y - 8, 13, 9); for (let i = 0; i < 3; i++) disc(c, x + w - 1 + i * 4, y - 9, 2.6, '#d8553a'); }
  if (b.cross) { c.fillStyle = '#fff'; disc(c, x, y - h - 10, 8, '#fff', INK); c.fillStyle = '#3f8f5e'; c.fillRect(x - 1.7, y - h - 15, 3.4, 10); c.fillRect(x - 5, y - h - 11.7, 10, 3.4); }
  if (b.flag) { line(c, [[x + w - 6, y - h], [x + w - 6, y - h - 46]], '#7a6a55', 2.2); const f = Math.sin(o.t * 3) * 3; poly(c, [[x + w - 5, y - h - 45], [x + w + 12, y - h - 43 + f], [x + w + 24, y - h - 46 - f], [x + w + 24, y - h - 32 - f], [x + w + 12, y - h - 29 + f], [x + w - 5, y - h - 31]], '#1f5a8c'); line(c, [[x + w - 4, y - h - 38], [x + w + 23, y - h - 39]], '#f5efe2', 2.4); }
  if (b.gable) { poly(c, [[x - 9, y - h - d + 2], [x - 9, y - h - d - 13], [x, y - h - d - 22], [x + 9, y - h - d - 13], [x + 9, y - h - d + 2]], b.wall); disc(c, x, y - h - d - 7, 3.8, '#d9a93a', INK, 1); }
  if (id === 'pub') { line(c, [[x + w - 2, y - 44], [x + w + 18, y - 44]], INK, 2); const s = Math.sin(o.t * 1.6) * .07; c.save(); c.translate(x + w + 11, y - 44); c.rotate(s); poly(c, [[-9, 2], [9, 2], [9, 20], [-9, 20]], '#23424f'); line(c, [[-5, 17], [5, 6]], '#e8b962', 2.6); c.restore(); }
  if (id === 'post') { c.fillStyle = '#c4322b'; c.fillRect(x + w + 3, y - 16, 9, 17); c.strokeRect(x + w + 3, y - 16, 9, 17); disc(c, x + w + 7.5, y - 16, 5, '#c4322b', INK); c.fillStyle = INK; c.fillRect(x + w + 5, y - 12, 5, 1.6); }
  if (o.shut) { c.fillStyle = '#fff8e2'; c.fillRect(x - 12, y - 18, 24, 9); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(x - 12, y - 18, 24, 9); c.fillStyle = INK; c.font = '700 6.5px Vollkorn,serif'; c.textAlign = 'center'; c.fillText('ILL', x, y - 11.2); }
}

// ---- people ----
function head(c, p, x, y, r, o = {}) {
  const h = p.hair, f = o.f || 0, L = p.look;
  if (L === 'long') { c.fillStyle = h; c.beginPath(); c.ellipse(x, y + r * .4, r * 1.18, r * 1.4, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .13; c.stroke(); }
  if (L === 'bob') { c.fillStyle = h; c.beginPath(); c.roundRect(x - r * 1.18, y - r * .8, r * 2.36, r * 1.75, r * .5); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .13; c.stroke(); }
  if (L === 'plaits') for (const s of [-1, 1]) { line(c, [[x + s * r * .95, y], [x + s * r * 1.45, y + r * 1.1]], INK, r * .62); line(c, [[x + s * r * .95, y], [x + s * r * 1.45, y + r * 1.1]], h, r * .4); }
  if (L === 'bun') disc(c, x, y - r * 1.15, r * .48, h, INK, r * .13);
  disc(c, x, y, r, p.skin, INK, r * .15);
  if (L !== 'bald') { c.save(); c.beginPath(); c.arc(x, y, r * .97, 0, TAU); c.clip(); c.fillStyle = h; c.beginPath(); c.ellipse(x - f * r * .2, y - r * .78, r * 1.15, r * .62, -f * .22, 0, TAU); c.fill(); c.restore(); } else { c.fillStyle = h; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * .93, y + r * .05, r * .24, r * .42, 0, 0, TAU); c.fill(); } }
  const e = x + f * r * .28; if (o.shut) { for (const s of [-1, 1]) line(c, [[e + s * r * .34 - r * .14, y + r * .1], [e + s * r * .34 + r * .14, y + r * .1]], INK, r * .12); } else { disc(c, e - r * .34, y + r * .08, r * .115, INK); disc(c, e + r * .34, y + r * .08, r * .115, INK); }
  if (p.look === 'beard') { c.fillStyle = h; c.beginPath(); c.moveTo(x - r * .85, y + r * .2); c.quadraticCurveTo(x, y + r * .6, x + r * .85, y + r * .2); c.quadraticCurveTo(x + r * .8, y + r * 1.5, x, y + r * 1.65); c.quadraticCurveTo(x - r * .8, y + r * 1.5, x - r * .85, y + r * .2); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .1; c.stroke(); }
  else if (p.look === 'moustache') { c.fillStyle = h; c.beginPath(); c.ellipse(e, y + r * .46, r * .46, r * .17, 0, 0, TAU); c.fill(); }
  else if (o.talk) disc(c, e, y + r * .5, r * .17, '#6b2a22'); else { c.strokeStyle = INK; c.lineWidth = r * .1; c.beginPath(); c.arc(e, y + r * .32, r * .24, .4, Math.PI - .4); c.stroke(); }
  if (p.id === 'dorrit' || p.id === 'marrow') { c.strokeStyle = INK; c.lineWidth = r * .1; for (const s of [-1, 1]) { c.beginPath(); c.arc(e + s * r * .34, y + r * .08, r * .27, 0, TAU); c.stroke(); } }
  switch (p.hat) {
    case 'cap': poly(c, [[x - r, y - r * .45], [x - r * .9, y - r * 1.15], [x + r * .9, y - r * 1.15], [x + r, y - r * .45]], '#22384d', INK, r * .13); break;
    case 'peak': poly(c, [[x - r * 1.1, y - r * .55], [x - r * 1.2, y - r * 1.25], [x + r * 1.2, y - r * 1.25], [x + r * 1.1, y - r * .55]], '#f5f0e2', INK, r * .13); line(c, [[x - r * 1.05, y - r * .55], [x + r * 1.05, y - r * .55]], '#1f3a5c', r * .34); disc(c, x, y - r * .9, r * .16, '#d9a93a'); break;
    case 'souwester': c.fillStyle = '#e3ad27'; c.beginPath(); c.ellipse(x, y - r * .5, r * 1.45, r * .42, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .13; c.stroke(); c.beginPath(); c.arc(x, y - r * .55, r * .92, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); break;
    case 'beret': c.fillStyle = '#a63d40'; c.beginPath(); c.ellipse(x + r * .2, y - r * .85, r * 1.05, r * .42, -.2, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .13; c.stroke(); break;
    case 'tall': poly(c, [[x - r * .72, y - r * .6], [x - r * .66, y - r * 1.95], [x + r * .66, y - r * 1.95], [x + r * .72, y - r * .6]], '#2b2723', INK, r * .1); line(c, [[x - r * 1.2, y - r * .6], [x + r * 1.2, y - r * .6]], '#2b2723', r * .26); break;
    case 'scarf': c.fillStyle = '#c95d63'; c.beginPath(); c.arc(x, y - r * .1, r * 1.12, Math.PI * 1.02, -.02); c.quadraticCurveTo(x, y - r * .75, x - r * 1.12, y - r * .1); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .12; c.stroke(); break;
    case 'beanie': c.fillStyle = '#c2703a'; c.beginPath(); c.arc(x, y - r * .3, r * 1.02, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .13; c.stroke(); break;
    case 'straw': c.fillStyle = '#e4c877'; c.beginPath(); c.ellipse(x, y - r * .55, r * 1.65, r * .4, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = r * .12; c.stroke(); c.beginPath(); c.arc(x, y - r * .6, r * .8, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); break;
  }
}
for (const id in P) P[id].id = id;
function prop(c, k, x, y) {
  switch (k) {
    case 'soup': poly(c, [[x - 6, y - 4], [x + 6, y - 4], [x + 5, y + 4], [x - 5, y + 4]], '#c94f3d', INK, 1.1); line(c, [[x - 6, y - 5], [x + 6, y - 5]], '#f5e2b8', 2.2); break;
    case 'flowers': for (const [a, b, q] of [[-3, -8, '#fff'], [1, -10, '#f3d0dc'], [4, -7, '#fff']]) { line(c, [[x, y + 3], [x + a, y + b]], '#54702f', 1.3); disc(c, x + a, y + b, 2.8, q, INK, .8); } break;
    case 'cake': poly(c, [[x - 6, y - 5], [x + 6, y - 5], [x + 6, y + 3], [x - 6, y + 3]], '#fbeee0', INK, 1.1); line(c, [[x - 5, y - 1], [x + 5, y - 1]], '#d6457f', 1.6); disc(c, x, y - 7, 1.8, '#d8313a'); break;
    case 'gift': poly(c, [[x - 5, y - 6], [x + 5, y - 6], [x + 5, y + 3], [x - 5, y + 3]], '#4f86a8', INK, 1.1); line(c, [[x, y - 6], [x, y + 3]], '#f5e2b8', 1.6); break;
    case 'spade': line(c, [[x + 2, y + 9], [x + 3, y - 15]], '#8a5a30', 2); poly(c, [[x - 1, y - 14], [x + 7, y - 14], [x + 6, y - 23], [x, y - 23]], '#a9b3b8', INK, 1); break;
    case 'broom': line(c, [[x + 2, y + 9], [x + 3, y - 14]], '#8a5a30', 2); poly(c, [[x - 1, y - 14], [x + 7, y - 14], [x + 9, y - 23], [x - 3, y - 23]], '#d9b45a', INK, 1); break;
    case 'scope': line(c, [[x - 2, y - 11], [x + 11, y - 15]], INK, 4.6); line(c, [[x - 2, y - 11], [x + 11, y - 15]], '#d9a93a', 2.8); break;
    case 'hammer': line(c, [[x, y + 3], [x + 4, y - 8]], '#8a5a30', 2); line(c, [[x, y - 9], [x + 8, y - 7]], '#555', 4); break;
    case 'barrel': c.fillStyle = '#9a6a38'; c.beginPath(); c.ellipse(x + 3, y, 7, 8.5, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); line(c, [[x - 3, y - 3], [x + 9, y - 3]], '#555', 1.3); line(c, [[x - 3, y + 3], [x + 9, y + 3]], '#555', 1.3); break;
    case 'sack': c.fillStyle = '#d8c08a'; c.beginPath(); c.ellipse(x, y + 1, 6, 7, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); line(c, [[x - 3, y - 6], [x + 3, y - 6]], '#7a5a2a', 2); break;
    case 'rope': c.strokeStyle = '#c9a869'; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.stroke(); break;
    case 'case': poly(c, [[x - 5, y - 4], [x + 9, y - 4], [x + 9, y + 7], [x - 5, y + 7]], '#26222a', INK, 1); break;
    case 'bag': poly(c, [[x - 5, y - 3], [x + 6, y - 3], [x + 7, y + 5], [x - 6, y + 5]], '#6b3f2a', INK, 1); break;
    case 'book': poly(c, [[x - 4, y - 5], [x + 5, y - 5], [x + 5, y + 4], [x - 4, y + 4]], '#3b2f4a', INK, 1); break;
    case 'paper': poly(c, [[x - 4, y - 7], [x + 5, y - 7], [x + 5, y + 4], [x - 4, y + 4]], '#fbf4df', INK, 1); break;
    case 'biscuits': c.fillStyle = '#f5efe0'; c.beginPath(); c.ellipse(x, y, 7, 2.6, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); for (const a of [-3, 1, 4]) disc(c, x + a, y - 2, 2.3, '#c98f45', INK, .7); break;
  }
}
function person(c, id, x, y, o) {
  const p = P[id], s = p.small_ ? .74 : id === 'mabel' || id === 'fenwick' ? .94 : 1; c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(30,24,10,.28)'; c.beginPath(); c.ellipse(1, 0, 9, 3.2, 0, 0, TAU); c.fill();
  const st = o.walk ? Math.sin(o.ph) : 0, bob = o.walk ? Math.abs(Math.cos(o.ph)) * 1.6 : 0; line(c, [[-3, -9], [-3 + st * 4, -.5]], '#2c241d', 3); line(c, [[3, -9], [3 - st * 4, -.5]], '#2c241d', 3); c.translate(0, -bob);
  const wide = p.pro === 'she' && p.id !== 'marrow' && p.id !== 'pip' ? 9.5 : 8; poly(c, [[-5.5, -25], [5.5, -25], [wide, -7], [-wide, -7]], p.coat, INK, 1.3); if (id === 'pym') { c.fillStyle = '#fff'; c.fillRect(-2, -25, 4, 3); } if (id === 'tobit') line(c, [[0, -24], [0, -8]], 'rgba(43,33,24,.4)', 1); if (id === 'cuddy') for (const k of [-21, -16, -11]) disc(c, 1.5, k, 1.1, '#e9c04c'); if (id === 'wilf') poly(c, [[-4, -21], [4, -21], [6, -8], [-6, -8]], '#efe6cf', INK, .9); if (id === 'hester') poly(c, [[-4.5, -16], [4.5, -16], [7, -7.5], [-7, -7.5]], '#efe6cf', INK, .9);
  const f = o.f || 0; line(c, [[-5, -22], [-8 + (o.prop ? 3 : 0) - st * 2, -13]], p.coat, 3.4); line(c, [[5, -22], [8 + st * 2, -14]], p.coat, 3.4); disc(c, 8 + st * 2, -13, 1.9, p.skin, INK, .7);
  head(c, p, 0, -32, 7.6, {f, talk:o.talk, shut:o.shut}); if (o.prop) prop(c, o.prop, 10, -13); c.restore();
}
function goat(c, x, y, t, f) { c.save(); c.translate(x, y); c.scale(f, 1); c.fillStyle = 'rgba(30,24,10,.25)'; c.beginPath(); c.ellipse(0, 0, 12, 3, 0, 0, TAU); c.fill(); for (const k of [-7, -4, 5, 8]) line(c, [[k, -8], [k, 0]], '#5a5046', 2); c.fillStyle = '#efe9da'; c.beginPath(); c.ellipse(0, -11, 11, 6, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); const n = Math.sin(t * .7) > .2 ? 7 : 0; c.fillStyle = '#efe9da'; c.beginPath(); c.ellipse(12, -17 + n, 5, 4, .4, 0, TAU); c.fill(); c.stroke(); line(c, [[9, -20 + n], [5, -26 + n]], '#8a7a60', 2); line(c, [[11, -21 + n], [9, -27 + n]], '#8a7a60', 2); disc(c, 13, -18 + n, .9, '#c9930a'); line(c, [[14, -14 + n], [14, -9 + n]], '#cfc6b2', 2); line(c, [[-11, -13], [-14, -17]], '#efe9da', 2.4); c.restore(); }
function boat(c, x, y, col, t, land) { const b = land ? 0 : Math.sin(t * 1.4 + x) * 1.6; c.save(); c.translate(x, y + b); c.rotate(land ? .16 : Math.sin(t + x) * .03); if (!land) { c.fillStyle = 'rgba(10,40,50,.3)'; c.beginPath(); c.ellipse(0, 5, 26, 5, 0, 0, TAU); c.fill(); } poly(c, [[-25, -8], [25, -9], [18, 5], [-18, 5]], col); line(c, [[-22, -5], [22, -6]], '#f5efe2', 1.8); line(c, [[2, -8], [2, -42]], '#6a4a2a', 2.4); poly(c, [[4, -40], [4, -13], [21, -14]], '#f3e9cf', INK, 1.2); c.restore(); }
// how dark it is, 0 to 1
const dark = m => m < 430 ? Math.max(0, Math.min(1, (430 - m) / 80)) : m > 1110 ? Math.max(0, Math.min(1, (m - 1110) / 150)) : 0;
Object.assign(G, {ground, tree, house, head, person, goat, boat, dark, TREES, INK, disc, line, poly, prop});
})(globalThis.Garrow = globalThis.Garrow || {});
