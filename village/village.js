// The paper theatre: seven sheets of cut paper, one behind the other, with lamps between them.
// World units: 0..2000 across, 0..1000 down. Each sheet is drawn once in daylight colours, then tinted
// towards night; windows, lanterns, snow and everybody who moves are drawn live on top of their sheet.
(function () {
'use strict';
const $ = id => document.getElementById(id), S = window.SCENES, W = window.WINDOWS, TAU = Math.PI * 2;
const cv = $('cv'), g = cv.getContext('2d'), peek = $('peek'), pg = peek.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u);
let seed = 24; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const tone = (h, k) => { const c = rgb(h), t = k < 0 ? 0 : 255, a = Math.abs(k); return `rgb(${c.map(v => Math.round(mix(v, t, a))).join()})`; };
const NIGHT = [15, 22, 62];
const nightly = (h, a) => { const c = rgb(h); return `rgb(${c.map((v, i) => Math.round(mix(v, NIGHT[i], a))).join()})`; };

// ---------- the lie of the land ----------
const RIDGE = [[-200, 520], [60, 474], [180, 470], [420, 440], [620, 428], [1000, 440], [1300, 425], [1500, 470], [1690, 588], [1760, 602], [1900, 602], [2200, 560]];
function ridge(x) { for (let i = 1; i < RIDGE.length; i++) if (x <= RIDGE[i][0]) { const [a, b] = [RIDGE[i - 1], RIDGE[i]]; return mix(a[1], b[1], ease((x - a[0]) / (b[0] - a[0]))); } return 560; }
const START = 158, HOMEX = 1730;

const layers = [
  { id: 'sky', f: .3, y0: 0, y1: 640, q: .6, dark: .8, c: [10, 16, 56] },
  { id: 'far', f: .45, y0: 230, y1: 620, q: .8, dark: .66, c: [20, 30, 80] },
  { id: 'ridge', f: .6, y0: 250, y1: 900, dark: .66 },
  { id: 'pines', f: .72, y0: 440, y1: 940, dark: .66 },
  { id: 'back', f: .86, y0: 90, y1: 900, dark: .6 },
  { id: 'front', f: 1, y0: 430, y1: 1000, dark: .58 },
  { id: 'near', f: 1.2, y0: 380, y1: 1000, dark: .74 },
];
const X0 = -200, X1 = 2200, by = Object.fromEntries(layers.map(l => [l.id, l]));
for (const w of W) { w.w = 46; w.h = 58; w.open = 0; w.lit = false; w.at = 0; w.shake = 0; }

// ---------- cutting paper ----------
let grain;
function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 220; const q = c.getContext('2d'), im = q.createImageData(220, 220);
  for (let i = 0; i < im.data.length; i += 4) { const v = rnd() < .5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = rnd() * 17; }
  q.putImageData(im, 0, 0); q.lineWidth = .7;
  for (let i = 0; i < 90; i++) { const x = rnd() * 220, y = rnd() * 220, a = rnd() * 7; q.strokeStyle = rnd() < .5 ? 'rgba(255,255,255,.11)' : 'rgba(40,20,30,.09)'; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 7 * Math.cos(a), y + 7 * Math.sin(a), x + 13 * Math.cos(a + .6), y + 13 * Math.sin(a + .6)); q.stroke(); }
  grain = c;
}
let q, sc; // the sheet being cut, and its pixels per unit
function sheet(path, col, sh = 6, edge = .38) {
  q.save(); if (sh) { q.shadowColor = 'rgba(22,14,48,.42)'; q.shadowBlur = sh * 1.5 * sc; q.shadowOffsetX = sh * .3 * sc; q.shadowOffsetY = sh * .55 * sc; }
  q.fillStyle = col; q.fill(path); q.restore();
  if (edge) { q.save(); q.clip(path); q.strokeStyle = `rgba(255,255,255,${edge})`; q.lineWidth = 2; q.stroke(path); q.restore(); }
}
const poly = pts => { const p = new Path2D(); pts.forEach((v, i) => i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1])); p.closePath(); return p; };
const rect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
const disc = (x, y, a, b = a) => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, TAU); return p; };
const SNOW = '#f1f0fa', SNOW2 = '#dcdff2';
function land(f, bottom, step = 20) { const p = new Path2D(); p.moveTo(X0, bottom); for (let x = X0; x <= X1; x += step) p.lineTo(x, f(x)); p.lineTo(X1, bottom); p.closePath(); return p; }
// snow lying along a slope, with a scalloped lower edge
function snow(x0, y0, x1, y1, th = 9) {
  const d = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / d, uy = (y1 - y0) / d, s = ux < 0 ? -1 : 1, nx = -uy * s, ny = ux * s, n = Math.max(2, Math.round(d / 15)), p = new Path2D();
  const at = (u, o) => [x0 + ux * d * u + nx * o, y0 + uy * d * u + ny * o];
  p.moveTo(...at(0, 1)); p.quadraticCurveTo(...at(.02, -th * .7), ...at(.08, -th * .6)); p.lineTo(...at(.92, -th * .6)); p.quadraticCurveTo(...at(.98, -th * .7), ...at(1, 1));
  for (let i = n; i > 0; i--) { const dr = th * (.35 + rnd() * .9); p.quadraticCurveTo(...at((i - .5) / n, dr * 2), ...at((i - 1) / n, th * .18)); }
  p.closePath(); sheet(p, SNOW, 2.5, .8);
}
function pine(x, y, h, col, snowy = true) {
  const w = h * .32; sheet(rect(x - h * .03, y - h * .12, h * .06, h * .14), '#5b3d36', 2, 0);
  for (let i = 0; i < 4; i++) { const b = y - h * (.1 + i * .2), ww = w * (1 - i * .2), top = b - h * .36, p = new Path2D(), n = 5;
    p.moveTo(x, top); p.lineTo(x + ww, b); for (let k = 0; k < n; k++) p.quadraticCurveTo(x + ww - (k + .5) * 2 * ww / n, b + h * .035, x + ww - (k + 1) * 2 * ww / n, b); p.closePath(); sheet(p, col, 3, .22);
    if (snowy) { const m = new Path2D(), t2 = h * .16; m.moveTo(x, top - 1); m.lineTo(x + ww * .5, top + t2 * 1.1); m.quadraticCurveTo(x + ww * .25, top + t2 * .8, x + ww * .1, top + t2 * 1.25); m.quadraticCurveTo(x - ww * .16, top + t2 * .8, x - ww * .5, top + t2 * 1.1); m.closePath(); sheet(m, SNOW, 1, .6); } }
}
const smokes = [];
function chimney(l, x, y, h, col) { sheet(rect(x - 9, y - h, 18, h), col, 3); sheet(rect(x - 12, y - h - 5, 24, 7), tone(col, -.15), 2); snow(x - 13, y - h - 5, x + 13, y - h - 5, 6); smokes.push({ l, x, y: y - h - 10, ring: -9 }); }
function hole(w) { // the frame round a window; the opening itself is drawn live
  const p = shape(w, 5); sheet(p, '#f3e9d6', 3, .6);
  if (w.shape !== 'round') { sheet(rect(w.x - w.w / 2 - 9, w.y + w.h / 2 + 4, w.w + 18, 5), '#e5d8c2', 2, .4); snow(w.x - w.w / 2 - 9, w.y + w.h / 2 + 4, w.x + w.w / 2 + 9, w.y + w.h / 2 + 4, 4); }
}
function shape(w, o = 0) { const a = w.w / 2 + o, b = w.h / 2 + o, p = new Path2D();
  if (w.shape === 'round') p.ellipse(w.x, w.y, a, a, 0, 0, TAU);
  else if (w.shape === 'arch') { p.moveTo(w.x - a, w.y + b); p.lineTo(w.x - a, w.y - b + a); p.arc(w.x, w.y - b + a, a, Math.PI, 0); p.lineTo(w.x + a, w.y + b); p.closePath(); }
  else p.rect(w.x - a, w.y - b, 2 * a, 2 * b);
  return p; }
function door(x, y, w, h, col, wreath = true) { sheet(rect(x - w / 2 - 5, y - h - 5, w + 10, h + 5), '#f3e9d6', 3); sheet(rect(x - w / 2, y - h, w, h), col, 0, .25); q.strokeStyle = 'rgba(0,0,0,.18)'; q.lineWidth = 1.4; q.strokeRect(x - w / 2 + 5, y - h + 6, w - 10, h * .38); q.strokeRect(x - w / 2 + 5, y - h * .5, w - 10, h * .4);
  if (wreath) { q.save(); q.lineWidth = 5; q.strokeStyle = '#2f5d49'; q.shadowColor = 'rgba(0,0,0,.4)'; q.shadowBlur = 3 * sc; q.beginPath(); q.arc(x, y - h * .7, 9, 0, TAU); q.stroke(); q.restore(); q.fillStyle = '#c33b32'; q.fillRect(x - 3, y - h * .7 + 7, 6, 6); }
  sheet(rect(x - w / 2 - 8, y - 3, w + 16, 6), SNOW2, 2); }
function bricks(x0, y0, x1, y1, col) { q.fillStyle = tone(col, -.13); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 900; i++) q.fillRect(x0 + rnd() * (x1 - x0 - 14), y0 + Math.floor(rnd() * (y1 - y0) / 8) * 8, 13, 5); }
function gable(x0, x1, base, wall, peak, col, roof) {
  const m = (x0 + x1) / 2; sheet(poly([[x0, base], [x0, wall], [m, peak], [x1, wall], [x1, base]]), col, 9); bricks(x0 + 4, wall, x1 - 4, base, col);
  const o = 20, k = (wall - peak) / (m - x0);
  for (const s of [-1, 1]) { const e = s < 0 ? x0 - o : x1 + o, ye = wall + o * k; sheet(poly([[m, peak - 16], [e, ye - 16], [e, ye], [m, peak + 2]]), roof, 5); }
  snow(x0 - o - 2, wall + o * k - 17, m, peak - 17, 11); snow(m, peak - 17, x1 + o + 2, wall + o * k - 17, 11);
}
function stepped(x0, x1, base, wall, peak, col) {
  const m = (x0 + x1) / 2, n = 4, dx = (x1 - x0) / 2 / (n + .7), dy = (wall - peak) / n, L = [[x0, base], [x0, wall]], R = [];
  for (let i = 0; i < n; i++) { L.push([x0 + dx * (i + 1), wall - dy * i], [x0 + dx * (i + 1), wall - dy * (i + 1)]); R.unshift([x1 - dx * (i + 1), wall - dy * (i + 1)], [x1 - dx * (i + 1), wall - dy * i]); }
  sheet(poly([...L, ...R, [x1, wall], [x1, base]]), col, 9); bricks(x0 + 4, wall, x1 - 4, base, col); bricks(m - 34, peak + 30, m + 34, wall, col);
  for (let i = 0; i < n; i++) { snow(x0 + dx * i - 2, wall - dy * i, x0 + dx * (i + 1) + 1, wall - dy * i, 6); snow(x1 - dx * (i + 1) - 1, wall - dy * i, x1 - dx * i + 2, wall - dy * i, 6); }
  snow(x0 + dx * n - 2, peak, x1 - dx * n + 2, peak, 9);
}
function side(x0, x1, base, wall, peak, col, roof, inset = 40) {
  sheet(rect(x0, wall - 4, x1 - x0, base - wall + 4), col, 9);
  sheet(poly([[x0 - 16, wall], [x0 + inset, peak], [x1 - inset, peak], [x1 + 16, wall]]), roof, 6);
  q.save(); q.clip(poly([[x0 - 16, wall], [x0 + inset, peak], [x1 - inset, peak], [x1 + 16, wall]])); q.strokeStyle = tone(roof, -.18); q.lineWidth = 1.5;
  for (let y = peak + 10; y < wall; y += 11) { q.beginPath(); for (let x = x0 - 20; x < x1 + 20; x += 12) { q.moveTo(x, y); q.quadraticCurveTo(x + 6, y + 5, x + 12, y); } q.stroke(); } q.restore();
  snow(x0 + inset - 6, peak, x1 - inset + 6, peak, 15); snow(x0 - 18, wall - 1, x1 + 18, wall - 1, 8);
}
const timber = (pts, w = 6, c = '#6b4436') => { q.strokeStyle = c; q.lineWidth = w; q.lineCap = 'butt'; for (const [a, b, d, e] of pts) { q.beginPath(); q.moveTo(a, b); q.lineTo(d, e); q.stroke(); } };
function sign(x, y, draw) { q.strokeStyle = '#3a2a35'; q.lineWidth = 3; q.beginPath(); q.moveTo(x - 24, y - 20); q.lineTo(x + 14, y - 20); q.stroke(); sheet(disc(x, y, 14), '#e8c777', 4); q.save(); q.translate(x, y); q.strokeStyle = q.fillStyle = '#4a2b23'; q.lineWidth = 2.4; draw(q); q.restore(); }

const lampPosts = [[412, 872], [664, 880], [1212, 872], [1668, 880]], TREE = { x: 738, y: 880, h: 285 };
const MOON = { x: 1090, y: 150, r: 46 }, stars = [];
const CUT = {
  sky() {
    q.fillStyle = '#5a6a9c'; q.fillRect(X0, 0, X1 - X0, 640);
    const cols = ['#6b76a6', '#8480ac', '#a489ae', '#c795a8', '#e3a79b', '#f3c093'];
    cols.forEach((c, i) => { const y = 95 + i * 72, a = 26 - i * 2; sheet(land(x => y + a * Math.sin(x / (150 + i * 23) + i * 1.9) + a * .5 * Math.sin(x / 61 + i * 3.3) + 40 * Math.exp(-(((x - MOON.x) / 210) ** 2)) * (i < 2 ? 1 : 0), 640, 8), c, 9, .3); });
  },
  far() {
    sheet(poly([[X0, 620], [X0, 404], [420, 404], [420, 620]]), '#5d86a8', 4, .3);
    for (let i = 0; i < 4; i++) sheet(land(x => x < 420 ? 418 + i * 15 + 3.5 * Math.sin(x / 9 + i * 2) : 800, 620, 3), ['#6d97b5', '#5d86a8', '#507798', '#456a8b'][i], 2, .35);
    const peaks = [[300, 420], [430, 352], [520, 380], [660, 286], [760, 345], [880, 300], [1010, 352], [1170, 262], [1300, 330], [1410, 296], [1560, 366], [1700, 310], [1850, 372], [1990, 318], [2200, 380]];
    sheet(poly([[270, 620], [290, 430], ...peaks, [2200, 620]]), '#8f93bd', 9);
    peaks.forEach(([x, y], i) => { if (i % 2 === 0 || i === 0 || y > 340) return; const a = peaks[i - 1], b = peaks[i + 1], k = .42; sheet(poly([[x, y], [mix(x, b[0], k), mix(y, b[1], k)], [x + 24, y + 22], [x + 6, y + 36], [x - 14, y + 20], [mix(x, a[0], k), mix(y, a[1], k)]]), '#e9e6f4', 2, .6); });
    const p2 = [[360, 440], [560, 372], [700, 418], [830, 366], [980, 420], [1130, 380], [1260, 412], [1440, 372], [1620, 430], [1780, 388], [2000, 430], [2200, 392]]; sheet(poly([[330, 620], ...p2, [2200, 620]]), '#7a80ae', 8);
  },
  ridge() {
    const x = 112, y = ridge(112) + 4; // the lighthouse
    sheet(poly([[x - 24, y], [x - 15, y - 150], [x + 15, y - 150], [x + 24, y]]), '#f4ece0', 7);
    for (const u of [.12, .52]) sheet(poly([[x - 24 + 9 * u, y - 150 * u], [x - 24 + 9 * (u + .22), y - 150 * (u + .22)], [x + 24 - 9 * (u + .22), y - 150 * (u + .22)], [x + 24 - 9 * u, y - 150 * u]]), '#b94a41', 0, .3);
    sheet(rect(x - 20, y - 156, 40, 7), '#3b3f5e', 3); sheet(rect(x - 11, y - 180, 22, 25), '#f7dfa0', 0, .3); sheet(poly([[x - 15, y - 180], [x, y - 196], [x + 15, y - 180]]), '#b94a41', 3); snow(x - 15, y - 182, x, y - 197, 4); snow(x, y - 197, x + 15, y - 182, 4);
    sheet(land(ridge, 900, 10), '#cfd3ec', 9, .7);
    q.save(); q.setLineDash([3, 9]); q.lineCap = 'round'; q.lineWidth = 3; q.strokeStyle = 'rgba(100,106,160,.5)'; q.beginPath(); for (let s = START; s <= HOMEX; s += 10) q.lineTo(s, ridge(s) + 7); q.stroke(); q.restore();
    sheet(land(v => ridge(v) + 60 + 16 * Math.sin(v / 120), 900), '#bcc2e2', 6, .5);
    // the last house
    const b = 606; chimney('ridge', 1838, 478, 34, '#9b6158'); gable(1700, 1868, b, 512, 432, '#c98b62', '#5b4a72'); door(1734, b, 26, 46, '#3f6d72', false);
    for (let i = 0; i < 9; i++) { const fx = 1888 + i * 14; sheet(rect(fx, ridge(fx) - 18, 5, 26), '#8a6a62', 1.5); } sheet(rect(1884, 590, 128, 4), '#8a6a62', 1.5);
  },
  pines() {
    sheet(land(x => x > 1560 ? mix(560, 700, ease(clamp((x - 1560) / 160, 0, 1))) + 6 * Math.sin(x / 50) : 560 + 10 * Math.sin(x / 90), 940), '#c5cbe8', 8, .6);
    const spots = []; for (let i = 0; i < 74; i++) spots.push([X0 + 20 + i * 32 + rnd() * 18, rnd()]);
    for (const [x, r] of spots) { if (x > 1690 && x < 1895) { if (r < .55) pine(x, 735 + r * 40, 74 + r * 30, ['#4c6f78', '#41656f'][r > .3 | 0]); continue; } const gy = x > 1560 ? mix(560, 700, ease(clamp((x - 1560) / 160, 0, 1))) : 560; pine(x, gy + 22 + r * 12, 78 + r * 34, ['#4f7480', '#446a75', '#5a7f88'][(r * 3) | 0]); }
  },
  back() {
    sheet(land(x => 655 + (x > 1600 ? 55 * ease(clamp((x - 1600) / 120, 0, 1)) : 0) + 8 * Math.sin(x / 110), 900), '#d5d9f0', 8, .7);
    // house by the bakery
    chimney('back', 470, 390, 40, '#8f5a5a'); side(320, 500, 680, 432, 352, '#7fa08d', '#6a5674', 34); timber([[320, 540, 500, 540]], 5, '#5a7a69');
    // church: nave, then tower
    side(790, 1010, 690, 500, 408, '#b9adc4', '#59638f', 16);
    for (const x of [838, 890]) sheet(shape({ x, y: 566, w: 24, h: 60, shape: 'arch' }, 4), '#f0e6d6', 3);
    sheet(rect(704, 330, 112, 370), '#c8bccf', 10); bricks(708, 340, 812, 690, '#c8bccf'); sheet(rect(694, 322, 132, 12), '#e0d6e0', 4); snow(692, 322, 828, 322, 7);
    sheet(poly([[700, 318], [760, 128], [820, 318]]), '#4f5a87', 8); q.strokeStyle = 'rgba(20,20,60,.25)'; q.lineWidth = 1.4; for (let i = 1; i < 12; i++) { const y = 128 + i * 16, w = 60 * i * 16 / 190; q.beginPath(); q.moveTo(760 - w, y); q.lineTo(760 + w, y); q.stroke(); }
    snow(700, 318, 744, 178, 7); q.strokeStyle = '#e8c777'; q.lineWidth = 3; q.beginPath(); q.moveTo(760, 130); q.lineTo(760, 98); q.stroke(); q.fillStyle = '#e8c777'; q.beginPath(); q.moveTo(748, 104); q.quadraticCurveTo(762, 92, 774, 100); q.lineTo(764, 110); q.closePath(); q.fill();
    sheet(rect(704, 484, 112, 7), '#e0d6e0', 2);
    // house over the inn, house behind the cottage
    chimney('back', 1052, 398, 44, '#8f5a5a'); side(1026, 1246, 690, 434, 356, '#d6a867', '#86535c', 34); timber([[1136, 434, 1136, 560], [1026, 540, 1246, 540]], 6, '#9a6c45');
    chimney('back', 1580, 440, 34, '#7b6a80'); gable(1424, 1586, 700, 470, 384, '#8d9bbd', '#5d4a63'); 
    pine(640, 690, 120, '#3f655f'); pine(604, 696, 96, '#4a716a'); pine(1660, 720, 120, '#3f655f'); pine(2030, 720, 140, '#3f655f'); pine(60, 690, 150, '#3f655f'); pine(-20, 690, 120, '#4a716a');
  },
  front() {
    sheet(land(x => 838 + 7 * Math.sin(x / 130) - (x > 1700 ? 12 : 0), 1000), '#e6e7f6', 9, .9);
    chimney('front', 216, 612, 58, '#8d564f'); gable(170, 390, 856, 646, 512, '#c96f58', '#5d4766'); door(338, 856, 38, 70, '#33595f'); sheet(poly([[196, 748], [282, 748], [290, 758], [188, 758]]), '#f0d9a2', 4); sign(410, 702, c => { c.beginPath(); c.arc(-3.5, -1, 4, 0, TAU); c.arc(4, -1, 4, 0, TAU); c.moveTo(-3, 2); c.lineTo(3, 8); c.moveTo(3, 2); c.lineTo(-3, 8); c.stroke(); });
    stepped(432, 602, 856, 562, 462, '#d9b06a'); door(570, 856, 36, 66, '#7c3d48'); sheet(rect(432, 742, 170, 6), '#f0e2c0', 2);
    chimney('front', 944, 584, 46, '#8d564f'); side(890, 1190, 856, 654, 566, '#e9dcc4', '#7a4452', 44); timber([[890, 750, 1190, 750], [995, 656, 995, 750], [1085, 656, 1085, 750], [893, 656, 893, 856], [1187, 656, 1187, 856]]); door(1040, 856, 44, 78, '#8c3b3b'); sign(1208, 700, c => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.6 : 9, a = i * Math.PI / 5; c.lineTo(r * Math.sin(a), -r * Math.cos(a)); } c.closePath(); c.fill(); });
    stepped(1228, 1392, 856, 562, 458, '#7899a0'); door(1360, 856, 36, 66, '#d8a64a'); sheet(rect(1228, 742, 164, 6), '#dfe9e6', 2); sign(1408, 716, c => { c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.moveTo(0, -6); c.lineTo(0, 0); c.lineTo(5, 2); c.stroke(); });
    side(1430, 1650, 856, 742, 628, '#a65a4e', '#4e5b7c', 50); bricks(1434, 750, 1646, 850, '#a65a4e'); door(1540, 856, 34, 62, '#e9dcc4'); gable(1500, 1580, 736, 640, 596, '#c57a62', '#4e5b7c');
    // the pond
    sheet(disc(1800, 902, 142, 28), '#cfd6ee', 3, .9); q.save(); q.fillStyle = '#8fb4cc'; q.fill(disc(1800, 904, 130, 22)); q.restore(); q.strokeStyle = 'rgba(255,255,255,.35)'; q.lineWidth = 1.2; for (const [x, y, w] of [[1720, 898, 50], [1800, 912, 70], [1850, 896, 44]]) { q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + w / 2, y - 5, x + w, y); q.stroke(); }
    pine(TREE.x, TREE.y, TREE.h, '#2f6350'); pine(1968, 880, 170, '#35695a'); pine(120, 872, 130, '#35695a'); pine(60, 885, 180, '#2f6350');
    for (const [x, y] of lampPosts) { q.save(); q.shadowColor = 'rgba(20,14,45,.4)'; q.shadowBlur = 5 * sc; q.shadowOffsetY = 2 * sc; q.fillStyle = '#343a58'; q.fillRect(x - 2.5, y - 96, 5, 96); q.fillRect(x - 7, y - 6, 14, 6); q.fill(poly([[x - 9, y - 120], [x + 9, y - 120], [x + 6, y - 96], [x - 6, y - 96]])); q.fill(poly([[x - 12, y - 119], [x, y - 131], [x + 12, y - 119]])); q.restore(); snow(x - 12, y - 120, x, y - 131, 4); snow(x, y - 131, x + 12, y - 120, 4); }
    // the snowman, without a hat: it is drawn live, because he takes it off
    sheet(disc(844, 872, 26, 24), '#fbfaff', 5, .9); sheet(disc(844, 838, 18), '#fbfaff', 4, .9); sheet(disc(844, 812, 13), '#fbfaff', 4, .9);
    q.fillStyle = '#2c2a3d'; for (const [x, y, r] of [[840, 809, 1.7], [849, 809, 1.7], [844, 832, 2], [844, 842, 2]]) q.fill(disc(x, y, r)); sheet(poly([[845, 813], [860, 816], [845, 817]]), '#e07b2e', 1, 0); sheet(poly([[832, 820], [856, 820], [857, 826], [842, 827], [840, 842], [834, 841], [835, 826]]), '#b4392d', 2);
    timber([[828, 838, 808, 824], [812, 827, 806, 832]], 2.6, '#5b3d36');
  },
  near() {
    sheet(land(x => 944 + 14 * Math.sin(x / 170 + 1) + 26 * ease(clamp((400 - Math.abs(x - 1000)) / 400, 0, 1)) - 26 * ease(clamp((Math.abs(x - 1000) - 700) / 300, 0, 1)), 1000), '#f6f5fd', 12, 1);
    pine(-60, 990, 560, '#234c48'); pine(2110, 1000, 520, '#234c48'); pine(20, 1000, 230, '#2a5751');
    // a bush with something in it
    for (const [x, y, r] of [[128, 960, 26], [160, 950, 32], [196, 962, 25]]) sheet(disc(x, y, r, r * .85), '#2f5d55', 4, .3); snow(108, 940, 146, 925, 8); snow(140, 924, 186, 926, 10); snow(178, 940, 216, 946, 8);
    // bare branch for the owl
    q.save(); q.strokeStyle = '#4a3540'; q.lineCap = 'round'; q.shadowColor = 'rgba(20,14,45,.4)'; q.shadowBlur = 6 * sc; q.shadowOffsetY = 3 * sc;
    const br = (a, w) => { q.lineWidth = w; q.beginPath(); q.moveTo(a[0], a[1]); q.bezierCurveTo(...a.slice(2)); q.stroke(); }; br([1960, 1000, 1950, 860, 1975, 760, 1950, 640], 20); br([1956, 760, 1930, 735, 1900, 742, 1866, 728], 9); br([1952, 690, 1970, 640, 2010, 620, 2030, 590], 9); br([1950, 650, 1940, 600, 1955, 560, 1930, 520], 8); br([1900, 740, 1886, 722, 1880, 706, 1868, 700], 4); q.restore();
    snow(1862, 724, 1930, 734, 5);
  },
};

function bake() {
  smokes.length = 0; seed = 24; makeGrain();
  const base = Math.min(scale * dpr, innerWidth < 700 ? 1.25 : 1.5);
  for (const l of layers) {
    sc = base * (l.q || 1); l.s = sc; l.day = l.day || document.createElement('canvas'); l.now = l.now || document.createElement('canvas');
    l.day.width = l.now.width = Math.ceil((X1 - X0) * sc); l.day.height = l.now.height = Math.ceil((l.y1 - l.y0) * sc);
    q = l.day.getContext('2d'); q.setTransform(sc, 0, 0, sc, -X0 * sc, -l.y0 * sc); CUT[l.id](); for (const w of W) if (w.l === l.id) hole(w);
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = q.createPattern(grain, 'repeat'); q.fillRect(X0, l.y0, X1 - X0, l.y1 - l.y0); q.globalCompositeOperation = 'source-over';
    l.key = '';
  }
}
// tint one sheet for the hour, and let lit windows fall on the paper round them
function tint(l) {
  const lit = W.filter(w => w.l === l.id && w.open > 0), key = night.toFixed(3) + lit.map(w => w.n + ':' + w.open.toFixed(1)).join() + (l.id === 'back' ? finale.toFixed(1) : '');
  if (key === l.key) return; l.key = key;
  const c = l.now.getContext('2d'), s = l.s; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'copy'; c.drawImage(l.day, 0, 0);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${(l.c || NIGHT).join()},${l.dark * night})`; c.fillRect(0, 0, l.now.width, l.now.height);
  c.setTransform(s, 0, 0, s, -X0 * s, -l.y0 * s);
  const pool = (x, y, a, b, k) => { c.save(); c.translate(x, y); c.scale(a, b); const r = c.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(255,186,92,${k})`); r.addColorStop(.5, `rgba(255,160,80,${k * .35})`); r.addColorStop(1, 'rgba(255,150,80,0)'); c.fillStyle = r; c.fillRect(-1, -1, 2, 2); c.restore(); };
  for (const w of lit) { const k = night * Math.min(1, w.open); pool(w.x, w.y, 105, 105, .62 * k); if (l.id === 'front' && w.y > 760) pool(w.x, 884, 92, 26, .6 * k); if (l.id === 'ridge') pool(w.x, 622, 130, 24, .6 * k); }
  if (l.id === 'front') { const k = lampLight(); if (k) for (const [x, y] of lampPosts) { pool(x, y - 106, 120, 120, .4 * k); pool(x, y, 95, 20, .65 * k); } pool(TREE.x, TREE.y - 120, 130, 170, .28 * night * (count() / 24)); }
  if (l.id === 'back' && finale) for (const x of [838, 890]) pool(x, 566, 80, 90, .5 * finale);
}
const lampLight = () => ease(clamp((night - .3) / .25, 0, 1));

// ---------- state ----------
let dpr = 1, scale = 1, VW = 0, VH = 0, V = 2000, range = 0, kf = 1, pan = 0, panTo = 0, hover = 0, hoverTo = 0;
let T = 0, night = .1, walk = 0, walking = 0, finale = 0, finaleAt = -1, order = [], current = 0, auto = false, autoT = 0, sound = false;
const found = new Set(), fx = {};
const count = () => W.reduce((a, w) => a + w.lit, 0);
const KEY = 'tidepool-village';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ order, found: [...found] })); } catch (e) { /* private mode: nothing is kept */ } };

function layout() {
  const oldW = VW, oldH = VH; VW = cv.clientWidth; VH = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 3); cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
  scale = VH / 1000; V = VW / scale; range = Math.max(0, 1000 - V / 2); kf = Math.min(1, 100 / Math.max(100, range + 60)); pan = clamp(pan, -range, range); panTo = clamp(panTo, -range, range);
  $('hint').textContent = range > 120 ? 'Drag along the street. Tap a number.' : 'Open any numbered window.';
  if (Math.abs(oldH - VH) > 2 || !oldW) bake();
}
const offset = l => V / 2 - 1000 - (pan + hover) * (1 + (l.f - 1) * kf); // view x = world x + offset

// ---------- live drawing ----------
let halo;
{ halo = document.createElement('canvas'); halo.width = halo.height = 128; const h = halo.getContext('2d'), r = h.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,196,110,.9)'); r.addColorStop(.35, 'rgba(255,170,85,.32)'); r.addColorStop(1, 'rgba(255,150,70,0)'); h.fillStyle = r; h.fillRect(0, 0, 128, 128); }
function glow(x, y, r, a) { if (a <= .003) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.drawImage(halo, x - r, y - r, 2 * r, 2 * r); g.restore(); }
function scene(c, w, t) { // scene fills a 100 by 126 box
  const r = c.createRadialGradient(50, 55, 5, 50, 60, 85); r.addColorStop(0, '#ffe9a6'); r.addColorStop(.55, '#fbbf5c'); r.addColorStop(1, '#e3843a'); c.fillStyle = r; c.fillRect(-2, -2, 104, 130);
  S[w.s](c, t, { home: finaleAt >= 0 && finale > .3 });
}
function drawWindow(w) {
  const a = w.w / 2, b = w.h / 2, p = shape(w);
  if (w.open > 0) {
    g.save(); g.clip(p); g.translate(w.x - a, w.y - b); g.scale(w.w / 100, w.h / 126); if (w.shape === 'round') { g.translate(0, 13); }
    scene(g, w, T + w.n * 3.7); const dim = 1 - Math.min(1, w.open * 1.4); if (dim) { g.fillStyle = `rgba(30,20,50,${dim})`; g.fillRect(-5, -20, 110, 160); } g.restore();
    g.strokeStyle = 'rgba(60,30,25,.35)'; g.lineWidth = 1.6; g.stroke(p);
    glow(w.x, w.y, 74, (.2 + .3 * night) * Math.min(1, w.open) * (1 + .05 * Math.sin(T * 7 + w.n * 2)));
  }
  // the two shutters, folding back on their scored edges
  const nt = by[w.l].dark * night, th = Math.min(1, w.open) * 2.75 + (w.shake > 0 ? Math.abs(Math.sin(w.shake * 30)) * .16 * w.shake : 0), c = Math.cos(th), s = Math.sin(th), col = w.n === 24 ? '#b4392d' : ['#e9c98a', '#d98c6a', '#a9bfa8', '#c9a3b4', '#9fb6c9'][w.n % 5];
  const topY = x => w.shape === 'arch' ? -b + a - Math.sqrt(Math.max(0, a * a - x * x)) : w.shape === 'round' ? -Math.sqrt(Math.max(0, a * a - x * x)) : -b, botY = x => w.shape === 'round' ? -topY(x) : b;
  for (const d of [-1, 1]) {
    g.save(); g.translate(w.x + d * a, w.y); g.beginPath(); const N = w.shape ? 10 : 1, pts = [];
    for (let i = 0; i <= N; i++) { const u = i / N, x = -d * a * u; pts.push([x * c, topY(d * a + x) * (1 + .13 * s * u)]); }
    for (let i = N; i >= 0; i--) { const u = i / N, x = -d * a * u; pts.push([x * c, botY(d * a + x) * (1 + .13 * s * u)]); }
    pts.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.closePath();
    if (th > .02) { g.save(); g.setTransform(g.getTransform().translate(1.5, 3.5)); g.fillStyle = 'rgba(15,8,35,.3)'; g.fill(); g.restore(); }
    const lit = Math.min(1, w.open); g.fillStyle = c > 0 ? nightly(col, nt * (1 - .4 * lit)) : nightly('#fbf1dc', nt * .62 * (1 - .25 * lit)); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
    if (c > 0) { g.clip(); g.scale(Math.max(.02, c), 1); g.fillStyle = nightly('#4a2b2b', nt * .3); g.globalAlpha = .9; g.font = '600 27px Fraunces,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w.n, -d * a, w.shape === 'arch' ? 5 : 1); g.globalAlpha = .4; g.setLineDash([2.5, 2.5]); g.strokeStyle = nightly('#4a2b2b', nt * .5); g.lineWidth = 1.3; g.beginPath(); g.moveTo(-d * a, -b); g.lineTo(-d * a, b); g.stroke(); }
    g.restore();
  }
}
const walkerX = () => mix(START, HOMEX, walk);
function drawWalker() {
  if (finaleAt >= 0 && T - finaleAt > .5) return;
  const x = walkerX(), y = ridge(x) + 6, st = Math.sin(T * 9) * walking * 5, bob = Math.abs(Math.sin(T * 9)) * walking * 1.4, c = nightly('#2d3350', night * .5);
  g.save(); g.translate(x, y - bob); g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = 4.6; g.beginPath(); g.moveTo(-1, -15); g.lineTo(-st, 0); g.moveTo(1, -15); g.lineTo(st, 0); g.stroke();
  g.fillStyle = nightly('#c79a2c', night * .35); g.beginPath(); g.moveTo(-5, -34); g.lineTo(5, -34); g.lineTo(9, -11); g.lineTo(-9, -11); g.closePath(); g.fill(); // oilskins
  g.fillStyle = nightly('#e8c39e', night * .4); g.beginPath(); g.arc(1, -39, 5, 0, TAU); g.fill(); g.fillStyle = nightly('#c79a2c', night * .35); g.beginPath(); g.moveTo(-11, -38); g.quadraticCurveTo(0, -54, 8, -41); g.closePath(); g.fill();
  g.strokeStyle = nightly('#b4392d', night * .3); g.lineWidth = 3.4; g.beginPath(); g.moveTo(-4, -33.5); g.lineTo(5, -33.5); g.moveTo(-4, -33); g.quadraticCurveTo(-11, -33 + Math.sin(T * 5) * 2, -15, -29 + Math.sin(T * 5 + 1) * 3); g.stroke();
  g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); g.moveTo(3, -29); g.lineTo(13, -25); g.stroke(); const sw = Math.sin(T * 4.5) * .8 * walking; g.lineWidth = 1; g.beginPath(); g.moveTo(13, -25); g.lineTo(13 + sw, -19); g.stroke(); g.fillStyle = '#ffe7a0'; g.fillRect(10 + sw, -19, 6, 8); g.restore();
  glow(x + 13, y - 15, 62, .35 + .5 * night);
}
const flakes = Array.from({ length: 170 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 2.2, s: .5 + Math.random(), p: Math.random() * 7, k: i % 3 }));
function drawSnow(k, amount) {
  if (calm) return; g.save(); g.fillStyle = nightly('#ffffff', night * .22); const f = [.6, 1, 1.5][k], n = flakes.length * amount;
  flakes.forEach((p, i) => { if (p.k !== k || i > n) return; const y = ((p.y + T * .022 * p.s * f) % 1) * 1040 - 20, x = (((p.x * 2400 + Math.sin(T * .6 * p.s + p.p) * 22 - (pan + hover) * f * .5 + T * 6 * f) % 2400) + 2400) % 2400 - 100, r = p.r * f; g.beginPath(); for (let j = 0; j < 6; j++) { const a = T * p.s * .5 + p.p + j * Math.PI / 3; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } g.fill(); });
  g.restore();
}
function smoke(id) {
  for (const s of smokes) if (s.l === id) for (let i = 0; i < 5; i++) { const u = (T * .09 + i / 5 + s.x * .37) % 1; g.globalAlpha = .5 * Math.sin(u * Math.PI) * (1 - .4 * night); g.fillStyle = nightly('#efeaf5', night * .55); g.beginPath(); g.arc(s.x + 26 * u * u * 2 + Math.sin(u * 8 + i) * 5, s.y - u * 95, 4 + 11 * u, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
if (!stars.length) for (let i = 0; i < 120; i++) { const y = Math.pow(rnd(), 1.4) * 350; stars.push([X0 + 200 + rnd() * 2000, 8 + y, .8 + rnd() * 1.6, rnd() * 7]); }
const LIVE = {
  sky() {
    const k = ease(clamp((night - .25) / .5, 0, 1)); g.fillStyle = '#fff6d6'; for (const [x, y, r, p] of stars) { if (Math.hypot(x - MOON.x, y - MOON.y) < 80) continue; g.globalAlpha = k * (.55 + .45 * Math.sin(T * 1.3 + p * 3)); g.beginPath(); g.moveTo(x, y - r * 1.9); g.lineTo(x + r * .8, y); g.lineTo(x, y + r * 1.9); g.lineTo(x - r * .8, y); g.fill(); } g.globalAlpha = 1;
    g.save(); g.shadowColor = 'rgba(20,14,50,.4)'; g.shadowBlur = 12 * scale * dpr; g.shadowOffsetY = 5 * scale * dpr; g.fillStyle = '#fbf0d2'; g.beginPath(); g.arc(MOON.x, MOON.y, MOON.r, 0, TAU); g.fill(); g.restore(); g.fillStyle = 'rgba(214,190,150,.38)'; for (const [x, y, r] of [[-14, -10, 11], [12, 8, 14], [-8, 22, 7], [20, -18, 6]]) { g.beginPath(); g.arc(MOON.x + x, MOON.y + y, r, 0, TAU); g.fill(); } glow(MOON.x, MOON.y, 190, .16 + .22 * night);
    const u = age('moon') / 1.3; if (u < 1) { g.save(); const x = MOON.x - 130 - u * 520, y = 60 + u * 190, r = g.createLinearGradient(x, y, x + 150, y - 55); r.addColorStop(0, `rgba(255,250,220,${1 - u * u})`); r.addColorStop(1, 'rgba(255,250,220,0)'); g.strokeStyle = r; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 150, y - 55); g.stroke(); g.restore(); }
  },
  far() { if (!calm) drawSnow(0, .35 + .45 * night + .2 * finale); },
  ridge() {
    const x = 112, y = ridge(112) - 164, ph = (T / 10) % 1, spin = age('light') < 6 ? T * 2.4 : ph * TAU, f = Math.pow(Math.max(0, Math.cos(spin)), 6);
    glow(x, y, 80 + 60 * f, .35 + .5 * f);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const d of [0, Math.PI]) { const cs = Math.cos(spin + d), L = 620 * cs, a = (.08 + .22 * night) * Math.pow(Math.abs(cs), .7), r = g.createLinearGradient(x, y, x + L, y); r.addColorStop(0, `rgba(255,232,170,${a})`); r.addColorStop(1, 'rgba(255,232,170,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + L, y - 46); g.lineTo(x + L, y + 34); g.lineTo(x, y + 4); g.fill(); } g.restore();
    smoke('ridge'); drawWalker();
  },
  pines() {},
  back() {
    smoke('back');
    if (finale) for (const x of [838, 890]) { const p = shape({ x, y: 566, w: 24, h: 60, shape: 'arch' }); g.save(); g.globalAlpha = finale; g.clip(p); ['#ffcf6a', '#e8745a', '#79b7a6', '#ffcf6a', '#8d7cc0', '#e8745a', '#79b7a6', '#ffcf6a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x - 12 + (i % 2) * 12, 536 + (i >> 1) * 15, 11, 14); }); g.restore(); glow(x, 566, 70, .5 * finale); }
    else { g.fillStyle = nightly('#6e6a92', .6 * night); for (const x of [838, 890]) g.fill(shape({ x, y: 566, w: 24, h: 60, shape: 'arch' })); }
    drawSnow(1, .35 + .45 * night + .2 * finale);
  },
  front() {
    smoke('front'); const k = lampLight(); for (const [x, y] of lampPosts) { g.fillStyle = k ? `rgba(255,232,160,${.25 + .75 * k})` : 'rgba(240,230,210,.4)'; g.fill(poly([[x - 6, y - 117], [x + 6, y - 117], [x + 4, y - 99], [x - 4, y - 99]])); glow(x, y - 107, 84, .55 * k); }
    // the tree in the square keeps count
    const n = count(), cols = ['#ffd75e', '#ff8f6b', '#9fe0c0', '#ffb3d1', '#a9ccff'];
    for (let i = 0; i < 23; i++) { const u = (i + .5) / 23, y = TREE.y - TREE.h * (.1 + .78 * u), w = TREE.h * .27 * (1 - u * .86), x = TREE.x + w * Math.sin(i * 2.4), on = i < n; g.fillStyle = on ? cols[i % 5] : nightly('#c9cfd8', night * .6); g.beginPath(); g.arc(x, y, on ? 4.4 : 3, 0, TAU); g.fill(); if (on) glow(x, y, 19, .5 + .18 * Math.sin(T * 2 + i * 1.7)); }
    const s = 11 + 8 * finale, sy = TREE.y - TREE.h * 1.08; g.fillStyle = finale ? '#fff2b0' : nightly('#cdb67a', night * .5); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .42 : s, a = i * Math.PI / 5; g.lineTo(TREE.x + r * Math.sin(a), sy - r * Math.cos(a)); } g.fill(); glow(TREE.x, sy, 130, .9 * finale);
    // hat
    const h = age('snowman'), up = h < 2.6 ? Math.sin(clamp(h / 2.6, 0, 1) * Math.PI) : 0; g.save(); g.translate(844 + up * 16, 803 - up * 26); g.rotate(up * .5); g.fillStyle = nightly('#2f2d45', night * .4); g.fillRect(-15, -3, 30, 4); g.fillRect(-9, -21, 18, 19); g.fillStyle = nightly('#b4392d', night * .4); g.fillRect(-9, -8, 18, 4); g.restore();
    g.strokeStyle = nightly('#5b3d36', night * .5); g.lineWidth = 2.6; g.beginPath(); g.moveTo(860, 838); g.lineTo(mix(880, 868 + up * 8, up), mix(824, 801 - up * 26, up)); g.stroke();
    // the skater traces the figure the noon sun makes in a year
    const a = age('pond'); if (a < 26) { const P = u => { const z = u * TAU / 6.5; return [1800 + 92 * Math.sin(z) , 904 + 13 * Math.sin(2 * z) * (1 + .35 * Math.sin(z))]; }; g.save(); g.globalAlpha = Math.min(1, a * 2, (26 - a) * .7); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.7; g.beginPath(); for (let u = Math.max(0, a - 6.5); u <= a; u += .06) g.lineTo(...P(u)); g.stroke(); const [x, y] = P(a), v = Math.cos(a * TAU / 6.5) > 0 ? 1 : -1; g.translate(x, y); g.scale(v, 1); g.rotate(.13); const c = nightly('#7a2d63', night * .4); g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(0, -17); g.lineTo(2, 0); g.moveTo(0, -17); g.lineTo(-11 - 3 * Math.sin(a * 3), -7); g.moveTo(1, -29); g.lineTo(12, -24); g.moveTo(0, -29); g.lineTo(-11, -27); g.stroke(); g.fillStyle = c; g.beginPath(); g.ellipse(0, -24, 5.5, 9, .1, 0, TAU); g.fill(); g.fillStyle = nightly('#e8c39e', night * .4); g.beginPath(); g.arc(3, -37, 5, 0, TAU); g.fill(); g.fillStyle = nightly('#e8c777', night * .4); g.beginPath(); g.arc(2.6, -39, 5, Math.PI, 0); g.fill(); g.restore(); }
  },
  near() {
    // owl
    const a = age('owl'), x = 1890, y = 727, hoot = a < 3 ? Math.sin(a * 6) : 0, nk = nightly('#8a6550', night * .55); g.save(); g.translate(x, y); g.fillStyle = nk; g.beginPath(); g.ellipse(0, -23, 17 + hoot, 24, 0, 0, TAU); g.fill(); g.fillStyle = nightly('#d9bd98', night * .55); g.beginPath(); g.ellipse(0, -16, 10, 15, 0, 0, TAU); g.fill();
    g.save(); g.translate(0, -43); g.rotate(a < 3 ? Math.sin(a * 2.1) * .45 : 0); g.fillStyle = nk; g.beginPath(); g.ellipse(0, 0, 16, 13, 0, 0, TAU); g.moveTo(-15, -4); g.lineTo(-13, -19); g.lineTo(-3, -10); g.moveTo(15, -4); g.lineTo(13, -19); g.lineTo(3, -10); g.fill(); const bl = a < 3 ? 1 : (T % 5.3 < .16 ? .08 : .55); for (const d of [-1, 1]) { g.fillStyle = '#ffe28a'; g.beginPath(); g.ellipse(d * 6.4, -1, 5, 5 * bl, 0, 0, TAU); g.fill(); g.fillStyle = '#231a2c'; g.beginPath(); g.ellipse(d * 6.4 - 1, -1, 2.3, 2.3 * bl, 0, 0, TAU); g.fill(); } g.fillStyle = '#d98f35'; g.beginPath(); g.moveTo(-2, 3); g.lineTo(2, 3); g.lineTo(0, 8); g.fill(); g.restore(); g.restore();
    // fox
    const f = age('fox'); if (f < 9) { const fx0 = 170 + f * 215, hop = Math.abs(Math.sin(f * 7)) * 9, fy = 962 - 22 * ease(clamp((Math.abs(fx0 - 1000) - 500) / 400, 0, 1)) - hop, st = Math.sin(f * 14) * 8, c = nightly('#d2652d', night * .42); g.save(); g.translate(fx0, fy); g.rotate(Math.cos(f * 7) * -.06); g.strokeStyle = c; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-17, -14); g.lineTo(-17 - st, 2); g.moveTo(-13, -14); g.lineTo(-13 + st, 2); g.moveTo(15, -14); g.lineTo(15 + st, 2); g.moveTo(18, -14); g.lineTo(18 - st, 2); g.stroke(); g.fillStyle = c; g.beginPath(); g.ellipse(0, -19, 23, 8.5, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-18, -22); g.quadraticCurveTo(-46, -40, -62, -20); g.quadraticCurveTo(-42, -10, -18, -16); g.fill(); g.beginPath(); g.moveTo(16, -24); g.lineTo(23, -44); g.lineTo(29, -35); g.lineTo(35, -43); g.lineTo(36, -31); g.lineTo(49, -23); g.lineTo(28, -17); g.closePath(); g.fill(); g.fillStyle = nightly('#fff4e2', night * .3); g.beginPath(); g.moveTo(-62, -20); g.lineTo(-50, -30); g.lineTo(-49, -16); g.fill(); g.beginPath(); g.moveTo(49, -23); g.lineTo(34, -23); g.lineTo(28, -17); g.fill(); g.restore(); }
    drawSnow(2, .3 + .4 * night + .3 * finale);
  },
};
const age = k => fx[k] === undefined ? 1e9 : T - fx[k];

function render() {
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const l of layers) {
    tint(l); const o = offset(l), s = l.s, dx = (X0 + o) * scale * dpr; g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(l.now, dx, l.y0 * scale * dpr, l.now.width / s * scale * dpr, l.now.height / s * scale * dpr);
    const k = scale * dpr; g.setTransform(k, 0, 0, k, o * k, 0); LIVE[l.id](); for (const w of W) if (w.l === l.id) drawWindow(w);
  }
  if (current && !$('peekbox').hidden) { if (peek.width !== Math.round(peek.clientWidth * dpr)) { peek.width = Math.round(peek.clientWidth * dpr); peek.height = Math.round(peek.clientHeight * dpr); }
    const w = W[current - 1], k = peek.width / 100; pg.setTransform(k, 0, 0, k, 0, 0); if (w.lit) scene(pg, w, T + w.n * 3.7); else { pg.fillStyle = '#b4392d'; pg.fillRect(0, 0, 100, 130); pg.fillStyle = '#fbf1dc'; pg.font = '600 46px Fraunces,Georgia,serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText('24', 50, 62); pg.strokeStyle = 'rgba(251,241,220,.6)'; pg.setLineDash([4, 4]); pg.beginPath(); pg.moveTo(50, 0); pg.lineTo(50, 126); pg.stroke(); pg.setLineDash([]); } }
}
function step(dt) {
  T += dt; const n = count(), goal = Math.min(1, order.filter(k => k !== 24).length / 23);
  night += (clamp(.1 + .9 * n / 24, 0, 1) - night) * Math.min(1, dt * 1.6); if (Math.abs(night - clamp(.1 + .9 * n / 24, 0, 1)) < .002) night = clamp(.1 + .9 * n / 24, 0, 1);
  const v = goal - walk, sp = Math.max(.022, Math.abs(v) * .6); if (Math.abs(v) > .0004) { walk += Math.sign(v) * Math.min(Math.abs(v), sp * dt); walking = Math.min(1, walking + dt * 4); } else walking = Math.max(0, walking - dt * 4);
  for (const w of W) { if (w.lit && w.open < 1) w.open = Math.min(1, w.open + dt * 1.15); if (!w.lit && w.open > 0) w.open = Math.max(0, w.open - dt * 1.5); if (w.shake > 0) w.shake = Math.max(0, w.shake - dt); }
  pan += (panTo - pan) * Math.min(1, dt * 6); hover += (hoverTo - hover) * Math.min(1, dt * 4);
  if (goal === 1 && walk > .999 && !W[23].lit) { arrive += dt; if (arrive > .9) open(24, true); } else arrive = 0;
  if (finaleAt >= 0) finale = Math.min(1, finale + dt * .5);
  if (auto) { autoT -= dt; if (autoT <= 0) { const nx = tour.find(k => !W[k - 1].lit); if (nx) { open(nx); autoT = 2.1; } else setAuto(false); } }
}
let arrive = 0;
// when it plays itself, it lights the houses roughly from the coast to the last house
const tour = W.filter(w => w.n < 24).sort((a, b) => a.x - b.x || a.y - b.y).map(w => w.n);

// ---------- windows ----------
function lookAt(w) { if (range > 60) panTo = clamp(w.x - 1000, -range, range); }
function open(n, self) {
  const w = W[n - 1]; lookAt(w);
  if (n === 24 && !w.lit && !self) { w.shake = .7; current = 24; say('The last house', 'Dark, and nobody answers. Whoever lives here is still out on the coast road, walking by the light of the other windows.'); knock(); return; }
  if (!w.lit) { w.lit = true; order.push(n); save(); pluck(order.length - 1); if (n === 24) { finaleAt = T; finaleMusic(); } else if (w.open <= 0) w.open = .001; }
  current = n; show(w); chips();
}
function show(w) { const gone = w.after && W[23].lit; say(w.name, gone ? w.after : w.text, w.to, w.n); }
function say(name, text, to, n) {
  $('card').classList.add('on'); $('cname').textContent = name; $('ctext').textContent = text; const a = $('clink'); a.hidden = !to; if (to) { a.href = to[0]; a.textContent = `From the sketchbook: ${to[1]} →`; }
  $('peekbox').hidden = !current; const c = count(); $('cnum').textContent = n ? `Window ${n} · ${c === 24 ? 'all 24 lit' : c + ' of 24 lit'}` : '';
}
const nums = $('nums'); nums.innerHTML = W.map(w => `<button type="button" data-n="${w.n}">${w.n}</button>`).join('');
nums.addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(+b.dataset.n); });
function chips() { for (const b of nums.children) { const w = W[b.dataset.n - 1]; b.className = (w.lit ? 'lit' : '') + (current === w.n ? ' cur' : ''); b.setAttribute('aria-label', `Window ${w.n}${w.lit ? ', open: ' + w.name : ', closed'}`); } $('auto').disabled = count() >= 23; }

const SECRETS = {
  snowman: { l: 'front', x: 844, y: 838, r: 44, name: 'The snowman', text: 'Good manners, for someone with no knees.' },
  owl: { l: 'near', x: 1890, y: 695, r: 42, name: 'An owl', text: 'Has seen everybody’s windows. Will not be taking questions.' },
  pond: { l: 'front', x: 1800, y: 900, r: 100, ry: 34, name: 'A skater', text: 'Practising one figure: the lopsided eight the noon sun draws in the sky over a year.', to: ['../analemma/', 'The sun’s figure eight'] },
  moon: { l: 'sky', x: 1090, y: 150, r: 60, name: 'A shooting star', text: 'You may have one wish. The moon had nothing to do with it.' },
  light: { l: 'ridge', x: 112, y: 370, r: 58, ry: 100, name: 'The lighthouse', text: 'It can mind itself for one night. The keeper set off as soon as the relief said so, with a lantern and a tin of biscuits.', to: ['../writing/saltney-ness.html', 'Saltney Ness'] },
  fox: { l: 'near', x: 160, y: 950, r: 58, name: 'A fox', text: 'Late for something. Did not say what.' },
};
const NS = Object.keys(SECRETS).length;
function secret(k) { const s = SECRETS[k]; fx[k] = T; found.add(k); save(); current = 0; say(s.name, s.text, s.to); $('cnum').textContent = `Not in a window · ${found.size} of ${NS} found`; chips(); hidden(); bell(k === 'owl' ? 196 : 1175, now(), .12, .8); }
function hidden() { $('hidden').textContent = found.size === NS ? 'You’ve found all six things that aren’t in a window.' : found.size ? `${found.size} of ${NS} things that aren’t in a window found.` : 'Six more things to find aren’t in any window.'; }
function hit(px, py) { // css pixels
  const x = px / scale, y = py / scale, slack = 23 / scale; let best = null, bd = 1e9;
  for (const w of W) { const d = Math.hypot(w.x + offset(by[w.l]) - x, w.y - y); if (d < Math.max(w.w * .72, slack) && d < bd) { bd = d; best = w; } } if (best) return { n: best.n };
  for (const k in SECRETS) { const s = SECRETS[k], dx = (s.x + offset(by[s.l]) - x) / s.r, dy = (s.y - y) / (s.ry || s.r); if (dx * dx + dy * dy < 1) return { k }; }
  return null;
}
let drag = null;
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => { const [x, y] = at(e); drag = { x, y, p: panTo, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* synthetic event */ } });
cv.addEventListener('pointermove', e => { const [x, y] = at(e); if (e.pointerType === 'mouse' && !calm) hoverTo = (x / VW - .5) * 110; if (drag) { if (Math.abs(x - drag.x) > 8) drag.moved = true; if (drag.moved && range) { panTo = clamp(drag.p - (x - drag.x) / scale, -range, range); $('hint').classList.add('gone'); } } else cv.style.cursor = hit(x, y) ? 'pointer' : range > 60 ? 'grab' : 'default'; });
cv.addEventListener('pointerup', e => { const [x, y] = at(e), d = drag; drag = null; if (!d || d.moved || Math.abs(y - d.y) > 10) return; const h = hit(x, y); if (!h) return; $('hint').classList.add('gone'); if (h.n) { setAuto(false); open(h.n); } else secret(h.k); });
cv.addEventListener('pointercancel', () => { drag = null; }); cv.addEventListener('pointerleave', () => { hoverTo = 0; });
function setAuto(on) { auto = on; autoT = 0; $('auto').textContent = on ? 'Stop' : 'Light them for me'; $('auto').setAttribute('aria-pressed', on); }
$('auto').onclick = () => setAuto(!auto);
$('shut').onclick = () => { setAuto(false); for (const w of W) w.lit = false; order = []; found.clear(); walk = 0; finale = 0; finaleAt = -1; current = 0; for (const k in fx) delete fx[k]; quiet(); save(); chips(); hidden(); intro(); };
$('sound').onclick = () => { sound = !sound; $('sound').textContent = sound ? 'Sound: on' : 'Sound: off'; $('sound').setAttribute('aria-pressed', sound); if (sound) { audio(); if (finaleAt >= 0) finaleMusic(); else bell(784, now(), .15, 1.5); } else quiet(); };
function intro() { say('Dusk, 24 December', 'Someone has just left the lighthouse and is walking home along the hill. Every window you open gives them a little more light to see by. Open them in any order.'); $('cnum').textContent = '24 windows, all dark'; }

// ---------- sound: a music box, and six church bells ----------
let ac, out; const now = () => ac ? ac.currentTime : 0;
function audio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (!out) { out = ac.createGain(); out.gain.value = .8; const k = ac.createDynamicsCompressor(); out.connect(k); k.connect(ac.destination); } }
function quiet() { if (out) { out.gain.setTargetAtTime(0, ac.currentTime, .05); out = null; if (sound) audio(); } }
function voice(f, t, v, d, parts) { if (!sound) return; audio(); for (const [r, a, k] of parts) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * r; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + .004); e.gain.exponentialRampToValueAtTime(1e-4, t + d * k); o.connect(e); e.connect(out); o.start(t); o.stop(t + d * k + .05); } }
const box = (f, t, v = .2, d = 1.8) => voice(f, t, v, d, [[1, 1, 1], [2, .18, .6], [6.27, .16, .14]]);
const bell = (f, t, v = .16, d = 3.2) => voice(f, t, v, d, [[.5, .5, 1.3], [1, 1, .9], [1.2, .5, .7], [1.5, .25, .5], [2, .6, .45], [2.67, .2, .25]]);
function knock() { if (!sound) return; audio(); for (const d of [0, .22, .44]) voice(110, now() + d, .5, .12, [[1, 1, 1], [2.3, .5, .5]]); }
// Twenty-four notes: you hear one per window, and the whole tune at the end. [midi, beats]
const TUNE = [[67, 1], [71, 1], [74, 1], [76, 2], [71, 1], [72, 1], [71, 1], [69, 1], [74, 2], [74, 1], [67, 1], [71, 1], [74, 1], [79, 1.5], [78, .5], [76, 1], [74, .5], [72, .5], [71, .5], [69, .5], [71, .5], [66, .5], [67, 3]], BASS = [55, 60, 57, 50, 55, 52, 50, 43];
TUNE.splice(4, 1, [74, .5], [71, .5]); // makes twenty-four
const hz = m => 440 * 2 ** ((m - 69) / 12);
function pluck(i) { if (sound) { audio(); box(hz(TUNE[i % 24][0] + 12), now() + .05); } }
function plainHunt(n) { let r = Array.from({ length: n }, (_, i) => i); const rows = [r]; for (let k = 0; k < 2 * n; k++) { r = r.slice(); for (let i = k % 2; i + 1 < n; i += 2) [r[i], r[i + 1]] = [r[i + 1], r[i]]; rows.push(r); } return rows; }
function finaleMusic() {
  if (!sound) return; audio(); const b = .46; let t = now() + .8;
  const play = v => { let u = t; for (const [m, d] of TUNE) { box(hz(m + 12), u, v, 2.2); u += d * b; } BASS.forEach((m, i) => { box(hz(m + 12), t + i * 3 * b, v * .7, 2.4); if (i < 7) { box(hz(m + 19), t + (i * 3 + 1) * b, v * .3); box(hz(m + 19), t + (i * 3 + 2) * b, v * .3); } }); t += 24 * b + 1; };
  play(.2); const six = [76, 74, 72, 71, 69, 67], rows = plainHunt(6); [rows[0], ...rows, rows[0]].forEach((r, k) => { r.forEach((x, i) => bell(hz(six[x] - 5), t + i * .24, .1, 3)); t += 6 * .24 + (k % 2 ? .24 : 0); });
}

// ---------- go ----------
function restore() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.order)) { for (const n of new Set(s.order)) if (W[n - 1]) { order.push(n); W[n - 1].lit = true; W[n - 1].open = 1; } for (const k of s.found || []) if (SECRETS[k]) found.add(k); } } catch (e) { /* start fresh */ }
  if (order.length) { night = .1 + .9 * count() / 24; walk = Math.min(1, order.filter(k => k !== 24).length / 23); if (W[23].lit) { finaleAt = -10; finale = 1; } } }
restore(); intro(); if (order.length && order.length < 24) $('cnum').textContent = `Welcome back · ${order.length} of 24 lit`; else if (order.length === 24) { current = 24; show(W[23]); }
chips(); hidden(); layout(); if (range > 60) pan = panTo = -range; else pan = panTo = 0;
addEventListener('resize', layout); document.fonts && document.fonts.ready.then(() => 0);
let seen = true, last = performance.now(), hold = false; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe($('stage'));
function frame(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (!hold && (seen || auto)) { step(dt); render(); } requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__village = { hold: v => { hold = v; }, step, render, open, secret, count, W, SECRETS, screen: w => [(w.x + offset(by[w.l])) * scale, w.y * scale], state: () => ({ night, walk, finale, range, V, T, order }), TUNE, plainHunt };
})();
