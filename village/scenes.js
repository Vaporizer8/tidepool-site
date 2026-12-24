// What you see behind each pair of shutters: small shadow plays on lit tissue paper.
// Every scene draws in a box 100 wide and 126 high; t is seconds. Nothing here touches the page.
(function (root) {
'use strict';
const D = '#35180f', M = 'rgba(112,48,18,.55)', L = 'rgba(112,48,18,.28)', HOT = '#fff3c4', TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;

const ln = (g, pts, w = 3, c = D) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const po = (g, pts, c = D) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = c; g.fill(); };
const ci = (g, x, y, r, c = D) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
const el = (g, x, y, a, b, c = D, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fillStyle = c; g.fill(); };
const re = (g, x, y, w, h, c = D) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const ring = (g, x, y, r, w = 2, c = D) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const floor = g => re(g, 0, 114, 100, 12, M);

// A person: feet at (x, y), about 62·s tall. Arms are [elbow, hand] measured from the shoulder.
function person(g, x, y, s, o = {}) {
  g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s);
  const c = o.c || D, hip = o.sit ? -20 : -25;
  if (o.sit) { ln(g, [[0, hip], [13, hip + 1], [14, 0], [18, 0]], 6.5, c); }
  else if (o.dress) po(g, [[-6, -34], [6, -34], [12, -3], [-12, -3]], c), ln(g, [[-4, -4], [-4, 0]], 3.5, c), ln(g, [[4, -4], [4, 0]], 3.5, c);
  else { const k = o.step || 0; ln(g, [[-2, hip], [-4 - k, 0], [-1 - k, 0]], 5.5, c); ln(g, [[2, hip], [4 + k, 0], [7 + k, 0]], 5.5, c); }
  g.translate(0, hip); g.rotate(o.lean || 0);
  g.beginPath(); g.moveTo(-6, 2); g.quadraticCurveTo(-9, -14, -7, -23); g.quadraticCurveTo(0, -28, 7, -23); g.quadraticCurveTo(8, -12, 6, 2); g.closePath(); g.fillStyle = c; g.fill();
  re(g, -2, -29, 4, 6, c);
  g.save(); g.translate(1, -33); g.rotate(o.nod || 0); el(g, 0, 0, 6, 7, c); po(g, [[5, -1], [8, 1.4], [5, 2.4]], c);
  if (o.bun) ci(g, -6, -5, 3.6, c);
  if (o.long) el(g, -4, 4, 4, 8, c, .15);
  if (o.chef) { re(g, -5.5, -12, 11, 7, c); el(g, 0, -13, 8, 5, c); }
  if (o.cap) { el(g, 0, -4, 7, 4, c); re(g, 0, -4.6, 11, 2.4, c); }
  if (o.wester) { el(g, 0, -4, 7.5, 5, c); po(g, [[-13, 3], [-3, -6], [7, -5], [10, -2]], c); }
  if (o.phones) ring(g, 0, -1, 7.5, 2, c);
  g.restore();
  for (const a of o.arms || []) ln(g, [[0, -21], [a[0][0], a[0][1] - 21], [a[1][0], a[1][1] - 21]], 4.4, c);
  g.restore();
}
const table = (g, x0, x1, y, c = D) => { re(g, x0, y, x1 - x0, 4, c); re(g, x0 + 4, y, 3.5, 116 - y, c); re(g, x1 - 7.5, y, 3.5, 116 - y, c); };
const chair = (g, x, y, f = 1) => { ln(g, [[x - 8 * f, y - 40], [x - 7 * f, y - 19], [x - 8 * f, y]], 3); ln(g, [[x - 7 * f, y - 18], [x + 8 * f, y - 18], [x + 8 * f, y]], 3); };

// The same evenly spread rhythm the drum machine uses: k beats over n steps.
const euclid = (k, n) => Array.from({ length: n }, (_, i) => (i * k) % n < k);

// A sugar-spread of a slime mould: veins that leave the middle and head for the oats.
const oats = [[24, 40], [50, 27], [77, 42], [80, 72], [58, 92], [28, 84]];
const veins = oats.map((o, i) => { const p = []; for (let k = 0; k <= 14; k++) { const u = k / 14, w = sin(u * 9 + i * 2.1) * 5 * sin(u * Math.PI); const dx = o[0] - 50, dy = o[1] - 62, d = Math.hypot(dx, dy); p.push([50 + dx * u - dy / d * w, 62 + dy * u + dx / d * w]); } return p; });

const S = {
  baker(g, t) {
    floor(g); re(g, 6, 14, 30, 3, M); re(g, 9, 6, 8, 8, M); re(g, 21, 4, 9, 10, M);
    const k = (t * .16) % 1, sh = sin(t * 11) * 1.4;
    person(g, 34, 114, 1.12, { chef: 1, lean: .1, arms: [[[12, 5], [23 + sh, 3]], [[10, 8], [20 + sh, 5]]] });
    table(g, 14, 94, 86); re(g, 52, 76, 28, 10, D);
    const h = 4 + 15 * Math.min(1, k * 1.25), slip = k > .84 ? (k - .84) / .16 : 0;
    po(g, [[66 - h * .85 - slip * 9, 76], [66, 76 - h * (1 - slip * .55)], [66 + h * .85 + slip * 9, 76]], '#fff8dc');
    re(g, 58 + sh, 48, 15, 4);
    for (let i = 0; i < 9; i++) { const u = (t * 1.7 + i * .37) % 1; ci(g, 61 + sh + (i * 7) % 11, 53 + u * 18, .9, '#fff8dc'); }
  },
  loom(g, t) {
    floor(g); const b = (sin(t * 2.2) + 1) / 2;
    ln(g, [[38, 114], [38, 26], [92, 26], [92, 114]], 5); ln(g, [[38, 88], [92, 88]], 4);
    for (let i = 0; i < 9; i++) ln(g, [[44 + i * 5.3, 28], [44 + i * 5.3, 86]], .9, i % 2 ? D : M);
    for (let i = 0; i < 6; i++) re(g, 42, 82 - i * 4, 46, 2.4, i % 2 ? '#b4392d' : '#fff0c0');
    ln(g, [[40, 40 + b * 16], [90, 40 + b * 16]], 4.5);
    const sx = 46 + 38 * ((sin(t * 1.1) + 1) / 2); el(g, sx, 57, 6, 1.8);
    re(g, 8, 90, 22, 4); re(g, 11, 92, 3, 24); re(g, 24, 92, 3, 24);
    person(g, 18, 110, 1.05, { sit: 1, bun: 1, lean: .1 + b * .05, arms: [[[10, 2], [20, -6 + b * 11]]] });
  },
  cat(g, t, o) {
    po(g, [[0, 0], [22, 0], [10, 60], [0, 96]], L); po(g, [[100, 0], [78, 0], [90, 60], [100, 96]], L);
    re(g, 0, 104, 100, 22, D);
    g.beginPath(); g.moveTo(18, 104); g.quadraticCurveTo(16, 94, 30, 95); g.quadraticCurveTo(50, 99, 70, 95); g.quadraticCurveTo(86, 94, 82, 104); g.closePath(); g.fillStyle = '#b4392d'; g.fill();
    if (o && o.home) { el(g, 50, 97, 17, 2.6, '#7d2119'); return; }
    const w = sin(t * 1.3) + .4 * sin(t * 3.1), n = sin(t * .37) > .6 ? .22 : 0;
    g.beginPath(); g.moveTo(63, 92); g.bezierCurveTo(88, 94, 84 + w * 5, 70, 78 + w * 9, 62); g.strokeStyle = D; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
    g.beginPath(); g.moveTo(34, 97); g.bezierCurveTo(26, 74, 40, 62, 42, 50); g.lineTo(58, 50); g.bezierCurveTo(60, 62, 74, 74, 66, 97); g.closePath(); g.fillStyle = D; g.fill();
    g.save(); g.translate(50, 46); g.rotate(n); el(g, 0, 0, 13, 11); po(g, [[-13, -2], [-12, -19], [-2, -9]]); po(g, [[13, -2], [12, -19], [2, -9]]); g.restore();
  },
  piano(g, t) {
    floor(g); re(g, 50, 40, 44, 74); re(g, 42, 74, 12, 6); re(g, 44, 80, 4, 34);
    re(g, 56, 46, 32, 24, HOT); for (let i = 0; i < 10; i++) { const a = i === 4 ? sin(t * 40) * 1.1 * Math.exp(-(t % 2.4) * 1.6) : 0; ln(g, [[58.5 + i * 3.1, 46], [58.5 + i * 3.1 + a, 58], [58.5 + i * 3.1, 70]], .8); }
    po(g, [[50, 40], [94, 40], [90, 28], [54, 30]], M);
    const h = sin(t * .9) * 2;
    person(g, 27, 114, 1.18, { lean: .2, nod: .22, arms: [[[14, 1], [27, -5 + h]], [[8, 9], [17, 9]]] });
    ln(g, [[59, 53 + h], [70, 49]], 2.6);
  },
  ringers(g, t) {
    floor(g);
    [18, 50, 82].forEach((x, i) => {
      const p = t * 2.1 - i * .75, u = (sin(p) + 1) / 2, y = 34 + u * 40;
      ln(g, [[x + 6, 0], [x + 6, y + 6]], 1.6); ln(g, [[x + 6, y - 14], [x + 6, y]], 5, '#b4392d');
      g.beginPath(); g.moveTo(x + 6, y + 6); g.quadraticCurveTo(x + 15, y + 26 + 8 * (1 - u), x + 9, 100); g.strokeStyle = D; g.lineWidth = 1.4; g.stroke();
      const hy = (y - (114 - 48)) / .9;
      person(g, x - 3, 114, .9, { dress: i === 1, bun: i === 1, cap: i === 2, arms: [[[7, hy * .45 + 3], [10, hy + 2]], [[4, hy * .5 + 3], [9, hy + 6]]] });
    });
  },
  juggler(g, t) {
    floor(g); const T = .36, hx = [35, 65], hy = 68, b = t / T;
    const hand = [0, 1].map(k => { const p = (b + k) * Math.PI; return [hx[k] + sin(p) * 4 * (k ? -1 : 1), hy + cos(p) * 3]; });
    const s = 1.3, X = 50, Y = 114, sh = Y - (25 + 21) * s, a = k => [(hand[k][0] - X) / s, (hand[k][1] - sh) / s];
    person(g, X, Y, s, { nod: -.35, arms: [[[-11, 9], a(0)], [[11, 9], a(1)]] });
    for (let i = 0; i < 3; i++) { // a three-ball cascade: every ball is thrown on every third beat, to the other hand
      const n = Math.floor((b - i) / 3), u = b - i - 3 * n, from = ((i + n) % 2 + 2) % 2, to = 1 - from; let x, y;
      if (u < 2) { const f = u / 2; x = hx[from] + (hx[to] - hx[from]) * f; y = hy - 4 - 4 * 50 * f * (1 - f); } else { x = hx[to]; y = hy - 4 + 4 * sin((u - 2) * Math.PI); }
      ci(g, x, y, 4.6, ['#b4392d', '#1f6a63', '#7a2d63'][i]);
    }
  },
  mobile(g, t) {
    const a = sin(t * .5) * .09, b = sin(t * .7 + 1) * .13; ln(g, [[50, 0], [50, 22]], 1.4);
    g.save(); g.translate(50, 22); g.rotate(a); ln(g, [[-30, 0], [20, 0]], 3); g.restore();
    const l = [50 - 30 * cos(a), 22 - 30 * sin(a)], r = [50 + 20 * cos(a), 22 + 20 * sin(a)];
    ln(g, [l, [l[0], 48]], 1.2); ci(g, l[0], 57, 9, '#b4392d');
    ln(g, [r, [r[0], 56]], 1.2); g.save(); g.translate(r[0], 56); g.rotate(b); ln(g, [[-20, 0], [20, 0]], 3); g.restore();
    const p = [r[0] - 20 * cos(b), 56 - 20 * sin(b)], q = [r[0] + 20 * cos(b), 56 + 20 * sin(b)];
    ln(g, [p, [p[0], 84]], 1.2); po(g, [[p[0], 82], [p[0] + 8, 96], [p[0] - 8, 96]], '#1f6a63'); ln(g, [q, [q[0], 76]], 1.2); re(g, q[0] - 6, 76, 12, 14, '#7a2d63');
    g.beginPath(); g.moveTo(0, 126); g.lineTo(0, 104); g.quadraticCurveTo(22, 92, 40, 126); g.closePath(); g.fillStyle = D; g.fill();
  },
  clock(g, t, o) {
    floor(g); po(g, [[28, 26], [50, 6], [72, 26]]); re(g, 28, 24, 44, 40); re(g, 34, 62, 32, 44); re(g, 28, 104, 44, 12);
    ci(g, 50, 44, 16, HOT); re(g, 39, 66, 22, 36, HOT);
    const d = (o && o.now) || new Date(), m = d.getMinutes() / 60, h = (d.getHours() % 12 + m) / 12;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ln(g, [[50 + 13 * sin(a), 44 - 13 * cos(a)], [50 + 15 * sin(a), 44 - 15 * cos(a)]], 1.2); }
    ln(g, [[50, 44], [50 + 7.5 * sin(h * TAU), 44 - 7.5 * cos(h * TAU)]], 2.8); ln(g, [[50, 44], [50 + 12 * sin(m * TAU), 44 - 12 * cos(m * TAU)]], 1.8);
    const a = sin(t * Math.PI) * .24, L2 = 34; ln(g, [[50, 62], [50 + L2 * sin(a), 62 + L2 * cos(a)]], 1.6); ci(g, 50 + L2 * sin(a), 62 + L2 * cos(a), 4.6);
    person(g, 12, 114, .86, { cap: 1, nod: -.25, arms: [[[7, 6], [9, -2]]] });
  },
  bowl(g, t) {
    floor(g); table(g, 22, 98, 88);
    g.beginPath(); g.arc(62, 62, 25, -1.05, Math.PI + 1.05); g.closePath(); g.fillStyle = 'rgba(70,150,150,.55)'; g.fill(); g.strokeStyle = D; g.lineWidth = 2.4; g.stroke();
    for (let i = 0; i < 5; i++) { const a = t * .9 + i * .42, x = 62 + 15 * cos(a), y = 64 + (i % 3 - 1) * 6 + 3 * sin(a * 2), f = -sin(a) > 0 ? 1 : -1, w = Math.abs(sin(a)) * .8 + .2; el(g, x, y, 4.4 * w, 2.1, i ? D : '#e08a00'); po(g, [[x - 3 * f * w, y], [x - 7 * f * w, y - 2.6], [x - 7 * f * w, y + 2.6]], i ? D : '#e08a00'); }
    person(g, 18, 114, .98, { long: 1, lean: .1, nod: .1, arms: [[[8, 4], [17, 0]]] });
  },
  hive(g, t) {
    floor(g); const k = t % 5, kn = k < 1.4 ? Math.max(0, sin(k * 13)) * 3 : 0;
    re(g, 52, 92, 40, 4); re(g, 56, 94, 4, 22); re(g, 84, 94, 4, 22);
    g.beginPath(); g.moveTo(54, 92); g.bezierCurveTo(52, 60, 62, 50, 72, 50); g.bezierCurveTo(82, 50, 92, 60, 90, 92); g.closePath(); g.fillStyle = '#c9822a'; g.fill();
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(55 + (i > 3 ? (i - 3) * 3.4 : 0), 86 - i * 6.6); g.quadraticCurveTo(72, 90 - i * 6.6, 89 - (i > 3 ? (i - 3) * 3.4 : 0), 86 - i * 6.6); g.strokeStyle = D; g.lineWidth = 1.5; g.stroke(); }
    po(g, [[60, 54], [72, 45], [84, 54], [89, 66], [80, 62], [72, 67], [64, 62], [55, 66]], '#b4392d'); el(g, 72, 89, 5, 3);
    person(g, 26, 114, 1.14, { cap: 1, lean: .16, nod: .2, arms: [[[12, 3], [21 + kn * .5, 1]], [[4, 11], [9, 16]]] });
    ln(g, [[0, 20], [100, 20]], 2, M); for (const x of [12, 30, 88]) ln(g, [[x, 20], [x, 34], [x + 4, 38]], 2, M);
  },
  phone(g, t) {
    floor(g); re(g, 62, 30, 20, 28); ci(g, 68, 37, 2.6, HOT); ci(g, 76, 37, 2.6, HOT); po(g, [[69, 46], [75, 46], [77, 52], [67, 52]], HOT);
    const f = Math.max(0, sin(t * TAU)) * 1.5;
    g.beginPath(); g.moveTo(64, 56); g.bezierCurveTo(62, 86, 48, 80, 44, 53); g.strokeStyle = D; g.lineWidth = 1.3; g.stroke();
    person(g, 36, 114, 1.25, { dress: 1, bun: 1, nod: -.1, arms: [[[9, 5], [6, -10]], [[-9, 9], [-4, 15]]] });
    ln(g, [[41, 38], [45, 53]], 4); ln(g, [[42, 114 - f], [49, 113 - f]], 3.4);
    ring(g, 18, 30, 10, 2.4, M); const a = Math.floor(t) / 60 * TAU * 6; ln(g, [[18, 30], [18 + 7 * sin(a), 30 - 7 * cos(a)]], 1.6, M);
  },
  scope(g, t) {
    floor(g); const a = -.62 + sin(t * .25) * .1;
    for (let i = 0; i < 7; i++) ci(g, 58 + (i * 23) % 40, 8 + (i * 17) % 34, i === 2 ? 2.2 : 1.1, HOT);
    ln(g, [[58, 70], [46, 114]], 2.8); ln(g, [[58, 70], [58, 114]], 2.8); ln(g, [[58, 70], [72, 114]], 2.8);
    g.save(); g.translate(58, 68); g.rotate(a); re(g, -24, -4, 40, 8); re(g, 14, -6, 18, 12); re(g, -30, -2.5, 8, 5); g.restore();
    re(g, 12, 98, 26, 4); re(g, 15, 100, 3, 16); re(g, 32, 100, 3, 16);
    person(g, 25, 98, .82, { nod: -.12, lean: .08, arms: [[[10, 4], [17, 0]]] });
  },
  board(g, t) {
    floor(g); const k = (t * .35) % 2, l = k < 1 ? sin(k * Math.PI) : 0, r = k >= 1 ? sin((k - 1) * Math.PI) : 0;
    chair(g, 18, 114); chair(g, 82, 114, -1);
    person(g, 18, 114, 1.1, { sit: 1, bun: 1, lean: .06 + l * .1, arms: [[[9, 8], [14 + l * 9, 6 - l * 3]]] });
    person(g, 82, 114, 1.1, { sit: 1, flip: 1, lean: .06 + r * .1, arms: [[[9, 8], [14 + r * 9, 6 - r * 3]]] });
    re(g, 32, 84, 36, 3.6); re(g, 48, 86, 4, 30);
    for (let i = 0; i < 6; i++) { const on = (Math.floor(t * .35) + i) % 6 < 4; if (on) { ci(g, 36 + i * 5.6, 81.5, 2.4, i % 2 ? '#fffbe6' : '#1f6a63'); } }
    ln(g, [[50, 0], [50, 16]], 1.4); po(g, [[38, 27], [62, 27], [55, 16], [45, 16]]); 
  },
  crane(g, t) {
    floor(g); const cr = (x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); po(g, [[-5, 8], [-19, -7], [-1, 3]], '#e9a94c'); ln(g, [[-18, -6], [-23, -3]], 1.8, '#e9a94c'); po(g, [[5, 8], [19, -6], [1, 3]], '#e9a94c'); po(g, [[-7, 6], [0, 1], [7, 6], [0, 11]], '#b4392d'); po(g, [[-6, 5], [2, -17 - f], [6, 5]], '#fff6d8'); po(g, [[-2, 6], [9, -14 - f], [7, 6]], '#ffe6a8'); g.restore(); };
    [[20, 26], [50, 16], [80, 30]].forEach(([x, y], i) => { const s = sin(t * .8 + i) * 2; ln(g, [[x, 0], [x + s, y]], .9); cr(x + s, y + 14, .82, sin(t * 1.6 + i * 2) * 3); });
    chair(g, 26, 114); const k = .25 + .375 * (sin(t * 1.5) + 1);
    person(g, 26, 114, 1.12, { sit: 1, long: 1, lean: .1, nod: .2, arms: [[[11, 6], [24, 2]], [[9, 9], [20, 5]]] });
    table(g, 42, 96, 86); po(g, [[52, 85], [80, 85], [66, 85 - 14 * k]], '#fff6d8'); po(g, [[66, 85 - 14 * k], [80, 85], [66 + 10 * (1 - k), 85 - 17 * k]], '#ffdc8a');
  },
  bike(g, t) {
    floor(g); const w = sin(t * 1.4) * .035, a = t * 1.5; ring(g, 84, 20, 13, 2, M); ln(g, [[84, 0], [84, 7]], 1.4, M); ln(g, [[8, 22], [44, 22]], 2.6, M); for (const x of [14, 22, 30, 38]) ln(g, [[x, 22], [x, 32 + x % 5]], 2.2, M);
    g.save(); g.translate(50, 114); g.rotate(w); const y = -18, A = 24, B = 76;
    for (const x of [A, B]) { ring(g, x - 50, y, 17, 3); for (let i = 0; i < 6; i++) { const q = a + i * Math.PI / 6; ln(g, [[x - 50 + 16 * cos(q), y + 16 * sin(q)], [x - 50 - 16 * cos(q), y - 16 * sin(q)]], .6); } }
    ln(g, [[-26, y], [-3, y], [17, y - 28], [-12, y - 26], [-26, y]], 3); ln(g, [[-3, y], [-14, y - 33]], 3); ln(g, [[26, y], [15, y - 36], [23, y - 38]], 3); ln(g, [[-20, y - 34], [-8, y - 34]], 4.5); ci(g, -3, y, 3.6);
    g.restore();
  },
  flake(g, t) {
    ln(g, [[50, 0], [50, 14]], 1); g.save(); g.translate(50, 60); g.rotate(sin(t * .3) * .5);
    for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); ln(g, [[0, 0], [0, -42]], 4.2, '#fffdf2'); for (const [d, l] of [[14, 9], [23, 14], [32, 8]]) { ln(g, [[0, -d], [-l * .87, -d - l * .5]], 3, '#fffdf2'); ln(g, [[0, -d], [l * .87, -d - l * .5]], 3, '#fffdf2'); } }
    ci(g, 0, 0, 8, '#fffdf2'); ci(g, 0, 0, 3.4, '#e79a4a'); g.restore();
    person(g, 18, 132, .8, { long: 1, nod: -.4, arms: [[[8, -4], [14, -16]]] }); person(g, 84, 134, .7, { flip: 1, nod: -.4 });
  },
  kettle(g, t) {
    floor(g); re(g, 14, 84, 72, 32); re(g, 22, 92, 26, 16, '#e0621f'); for (let i = 0; i < 4; i++) ln(g, [[24, 95 + i * 4], [46, 95 + i * 4]], .8); ci(g, 60, 96, 2.4, HOT); ci(g, 72, 96, 2.4, HOT); re(g, 10, 80, 80, 5);
    g.beginPath(); g.moveTo(30, 80); g.bezierCurveTo(24, 58, 36, 52, 47, 52); g.bezierCurveTo(58, 52, 70, 58, 64, 80); g.closePath(); g.fillStyle = D; g.fill();
    g.beginPath(); g.arc(47, 54, 15, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = D; g.lineWidth = 3; g.stroke(); po(g, [[62, 72], [78, 55], [82, 57], [66, 79]]); ci(g, 47, 50 + sin(t * 23) * .7, 3);
    for (let i = 0; i < 6; i++) { // steam that curls off alternate sides
      const u = ((t * .28 + i / 6) % 1), n = Math.floor(t * .28 + i / 6) * 6 - i, s = n % 2 ? 1 : -1, x = 80 - u * 26 + s * (3 + 5 * u), y = 52 - u * 50, r = 2.5 + 6 * u;
      g.beginPath(); for (let k = 0; k <= 18; k++) { const q = k / 18 * TAU * 1.35, R = r * k / 18; g.lineTo(x + s * R * cos(q + t), y + R * sin(q + t)); } g.strokeStyle = `rgba(255,252,236,${.95 * (1 - u)})`; g.lineWidth = 2.2; g.stroke();
    }
  },
  dance(g, t) {
    floor(g); re(g, 74, 84, 22, 32, M); po(g, [[84, 82], [70, 58], [94, 50]], M); el(g, 82, 54, 13, 5, M, -.32); re(g, 78, 80, 14, 4, M);
    const c = cos(t * .9), x = 40 + sin(t * .45) * 7, y = 114 - Math.abs(sin(t * 1.9)) * 2, f = c > 0, s = .55 + .45 * Math.abs(c);
    g.save(); g.translate(x, y); g.scale((f ? 1 : -1) * s, 1);
    person(g, -10, 0, 1.24, { lean: .03, step: sin(t * 1.9) * 2, arms: [[[10, 6], [18, 6]]] }); person(g, 11, 0, 1.13, { flip: 1, dress: 1, bun: 1, lean: .03, arms: [[[9, 4], [16, -2]]] });
    ln(g, [[-8, -57], [4, -50], [20, -60]], 4.6); g.restore();
  },
  tree(g, t) {
    floor(g); re(g, 47, 98, 6, 14); re(g, 40, 108, 20, 8);
    for (const [y, w, h] of [[100, 34, 34], [78, 27, 32], [56, 20, 30]]) po(g, [[50 - w, y], [50, y - h - 6], [50 + w, y]], '#1d4a3c');
    const s = Math.floor(t * 3), pat = euclid(5, 8);
    for (let i = 0; i < 16; i++) { const row = [[96, 7, 27], [74, 5, 21], [52, 4, 14]], r = i < 7 ? 0 : i < 12 ? 1 : 2, j = i - [0, 7, 12][r], [y, n, w] = row[r], x = 50 - w + 2 * w * j / (n - 1), on = pat[(i + s) % 8]; ci(g, x, y - 3 + 3 * sin(j / (n - 1) * Math.PI), on ? 3 : 1.8, on ? ['#ffe26b', '#ff9a7a', '#c5f0d8'][i % 3] : '#6d7a4a'); }
    g.save(); g.translate(50, 19); po(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 3.4 : 8, a = i * Math.PI / 5; return [r * sin(a), -r * cos(a)]; }), '#fff0a0'); g.restore();
    re(g, 10, 100, 18, 16, '#b4392d'); re(g, 17.5, 100, 3, 16, HOT); re(g, 72, 105, 20, 11, '#1f6a63'); re(g, 80.5, 105, 3, 11, HOT);
  },
  nest(g, t) {
    ln(g, [[-4, 64], [50, 4], [104, 64]], 7); ln(g, [[0, 98], [100, 98]], 7); ln(g, [[24, 98], [24, 40]], 4, M); ln(g, [[78, 98], [78, 40]], 4, M);
    g.beginPath(); g.moveTo(28, 82); g.quadraticCurveTo(50, 106, 72, 82); g.quadraticCurveTo(50, 90, 28, 82); g.fillStyle = D; g.fill();
    for (let i = 0; i < 9; i++) ln(g, [[30 + i * 5, 84 + (i % 3)], [26 + i * 6, 80 + (i % 2) * 3]], 1.2);
    const u = (t * .12) % 1, x = 50 + sin(u * 14) * 10 * (1 - u), y = 30 + u * 54; g.save(); g.translate(x, y); g.rotate(cos(u * 14) * .7); el(g, 0, 0, 7, 1.7, '#5a2a18'); ln(g, [[-10, 0], [7, 0]], .7); g.restore();
  },
  mould(g, t) {
    ci(g, 50, 62, 43, D); ci(g, 50, 62, 39, '#f3d58a'); const u = Math.min(1, (t % 16) / 9);
    veins.forEach((v, i) => { const n = Math.max(0, Math.min(14, (u * 1.25 - i * .04) * 14)), k = Math.floor(n), p = v.slice(0, k + 1); if (k < 14) { const f = n - k, a = v[k], b = v[k + 1]; p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } if (p.length > 1) ln(g, p, 2.6 + .9 * sin(t * 2 - i), '#c47a00'); });
    if (u >= 1) for (let i = 0; i < 6; i += 2) ln(g, [oats[i], [(oats[i][0] + oats[(i + 1) % 6][0]) / 2 + 2, (oats[i][1] + oats[(i + 1) % 6][1]) / 2 + 3], oats[(i + 1) % 6]], 1.8, '#c47a00');
    ci(g, 50, 62, 7 + sin(t * 2), '#c47a00'); for (const o of oats) el(g, o[0], o[1], 4.4, 2.9, '#fffbe8', o[0]);
  },
  cake(g, t) {
    ci(g, 50, 62, 44, M); ci(g, 50, 62, 38, '#fff6dc'); const n = 1 + Math.floor(t * .9) % 13, G = .381966;
    const c = Array.from({ length: n }, (_, i) => (i * G) % 1).sort((a, b) => a - b), gaps = c.map((v, i) => (i + 1 < n ? c[i + 1] : c[0] + 1) - v), sizes = [...new Set(gaps.map(v => v.toFixed(5)))].sort();
    c.forEach((v, i) => { const a = v * TAU - Math.PI / 2, b = a + gaps[i] * TAU; g.beginPath(); g.moveTo(50, 62); g.arc(50, 62, 36, a, b); g.closePath(); g.fillStyle = ['#e8a04e', '#cf5b45', '#7e2f4e'][sizes.indexOf(gaps[i].toFixed(5))] || '#cf5b45'; g.fill(); g.strokeStyle = '#fff6dc'; g.lineWidth = 2; g.stroke(); });
    ci(g, 50, 62, 4, '#b4392d'); const a = ((n - 1) * G % 1) * TAU - Math.PI / 2; g.save(); g.translate(50, 62); g.rotate(a); po(g, [[8, -1.6], [36, -2.4], [40, 1.6], [8, 1.6]], '#5d6670'); re(g, 38, -2.4, 16, 4.4); g.restore();
  },
  asleep(g, t) {
    floor(g); const b = sin(t * 1.3) * 1.6; re(g, 6, 58, 5, 58); re(g, 90, 72, 5, 44); re(g, 8, 94, 84, 8);
    g.beginPath(); g.ellipse(24, 86, 14, 7, -.2, 0, TAU); g.fillStyle = '#fff6dc'; g.fill(); ci(g, 28, 80, 8.5); po(g, [[35, 77], [38.5, 79], [35, 81]]);
    g.beginPath(); g.moveTo(34, 96); g.bezierCurveTo(36, 74 - b, 50, 72 - b, 60, 78 - b * .6); g.bezierCurveTo(74, 80, 90, 80, 90, 96); g.closePath(); g.fillStyle = '#b4392d'; g.fill();
    for (let i = 0; i < 4; i++) ln(g, [[44 + i * 11, 80 - b * .5 + i], [42 + i * 12, 95]], 1, 'rgba(255,240,200,.5)');
    g.save(); g.translate(57, 74 - b); el(g, 0, 0, 10, 6, '#1f6a63'); el(g, 11, -1, 4, 3, '#1f6a63'); el(g, 5, 5, 6, 2, '#1f6a63', .6); el(g, -7, 4, 4, 1.8, '#1f6a63', -.5); g.restore();
    g.beginPath(); g.arc(72, 26, 12, .6, TAU - 1.2); g.quadraticCurveTo(66, 28, 82, 33); g.fillStyle = HOT; g.fill(); for (let i = 0; i < 3; i++) { const u = (t * .22 + i / 3) % 1; g.fillStyle = `rgba(53,24,15,${.8 * sin(u * Math.PI)})`; g.font = `italic 600 ${7 + u * 6}px Georgia,serif`; g.fillText('z', 38 + u * 12, 68 - u * 34); }
  },
  home(g, t) {
    floor(g); ln(g, [[6, 26], [30, 26]], 2.4, M); po(g, [[11, 26], [23, 26], [27, 74], [7, 74]], M); el(g, 17, 24, 9, 3.4, M);
    chair(g, 30, 114); person(g, 30, 114, 1.22, { sit: 1, lean: .05, nod: .1, arms: [[[10, 9], [19, 5]]] });
    table(g, 46, 96, 84); re(g, 68, 70, 5, 14, '#fff6dc'); const f = 1 + .12 * sin(t * 9) + .08 * sin(t * 14.3);
    g.beginPath(); g.moveTo(70.5, 70 - 15 * f); g.quadraticCurveTo(76, 64, 70.5, 69); g.quadraticCurveTo(65, 64, 70.5, 70 - 15 * f); g.fillStyle = '#fffbe0'; g.fill();
    po(g, [[50, 78], [60, 78], [58.5, 84], [51.5, 84]]); for (let i = 0; i < 2; i++) { const u = (t * .3 + i / 2) % 1; ln(g, [[53 + i * 4 + sin(u * 7) * 1.5, 76 - u * 14], [53 + i * 4 + sin(u * 7 + 1) * 1.5, 72 - u * 14]], 1.3, `rgba(255,252,236,${1 - u})`); }
    const w = sin(t * 1.3) * 3; g.beginPath(); g.moveTo(92, 83); g.bezierCurveTo(99, 84, 99, 96, 96 + w, 101); g.strokeStyle = D; g.lineWidth = 3; g.stroke();
    el(g, 85, 78, 9, 6.5); el(g, 78, 72, 5.4, 4.8); po(g, [[73, 71], [73.6, 63], [78, 68]]); po(g, [[82, 71], [82, 63], [78, 68]]);
  },
};

// n: window number. s: scene. x, y: middle of the window. l: paper layer. A caption, and the sketch it nods to.
const W = [
  { n: 1, s: 'baker', x: 238, y: 789, l: 'front', name: 'The bakery', text: 'One more sieve of icing sugar. The heap holds, and holds, and then it doesn’t. The baker blames the shelf.', to: ['../sandpile/', 'One more grain'] },
  { n: 2, s: 'loom', x: 515, y: 692, l: 'front', name: 'First floor, the weaver', text: 'A scarf that was meant to be finished by tonight. Four more inches. She has decided it is a short scarf.', to: ['../loom/', 'Over, under'] },
  { n: 3, s: 'cat', x: 1085, y: 492, l: 'back', name: 'A cat, looking out', text: 'Not this household’s cat. They are minding it while someone is away at work. It has been watching the coast road since four.', after: 'The cushion is still warm. Somebody came by for the cat.' },
  { n: 4, s: 'piano', x: 1130, y: 795, l: 'front', name: 'The inn, back parlour', text: 'The piano tuner promised five minutes, an hour ago. One string is still arguing with its neighbour.', to: ['../writing/temperament.html', 'Temperament'] },
  { n: 5, s: 'ringers', x: 760, y: 432, l: 'back', shape: 'arch', name: 'The church tower', text: 'Three ringers, warming up. They are saving the good changes for later.', to: ['../bells/', 'Ringing the changes'] },
  { n: 6, s: 'juggler', x: 1130, y: 703, l: 'front', name: 'The inn, room three', text: 'A travelling act, practising with three. The landlady has asked them to stop at three.', to: ['../juggling/', 'Juggling by numbers'] },
  { n: 7, s: 'mobile', x: 515, y: 596, l: 'front', name: 'Under the gable', text: 'It took all afternoon to hang level. Nobody in the house is allowed to sneeze.', to: ['../still/', 'Hang still'] },
  { n: 8, s: 'clock', x: 1310, y: 692, l: 'front', name: 'The clockmaker’s', text: 'The one clock in the village that is always right. Compare it with yours.', to: ['../escapement/', 'Half a tooth at a time'] },
  { n: 9, s: 'bowl', x: 1488, y: 790, l: 'front', name: 'Five fish', text: 'She is trying to work out which one is in charge. She suspects the gold one. The gold one suspects her.', to: ['../shoal/', 'Shoal'] },
  { n: 10, s: 'hive', x: 1505, y: 520, l: 'back', name: 'The bee loft', text: 'You are supposed to tell the bees the news. He knocks three times and tells them it is snowing.', to: ['../writing/heft.html', 'Heft'] },
  { n: 11, s: 'phone', x: 1592, y: 790, l: 'front', name: 'On the telephone', text: 'She isn’t talking to anyone. She has rung the speaking clock, and likes the voice.', to: ['../writing/next-tone.html', 'At the next tone'] },
  { n: 12, s: 'scope', x: 1310, y: 596, l: 'front', name: 'The clockmaker’s attic', text: 'Looking for a sleigh. Has found Jupiter instead, and isn’t sorry.', to: ['../orbits/', 'Tadpoles and horseshoes'] },
  { n: 13, s: 'board', x: 950, y: 703, l: 'front', name: 'The inn, room one', text: 'Best of three. Then best of five. It is now best of eleven, and still friendly.', to: ['../outshine/', 'Outshine'] },
  { n: 14, s: 'crane', x: 1284, y: 790, l: 'front', name: 'Folding', text: 'Paper birds, for everyone who said they didn’t want anything.', to: ['../folding/', 'Fold it flat'] },
  { n: 15, s: 'bike', x: 489, y: 790, l: 'front', name: 'The bicycle shed', text: 'Closed for the holiday, and nobody is in. The bicycle seems to be managing.', to: ['../riderless/', 'Nobody riding'] },
  { n: 16, s: 'flake', x: 226, y: 695, l: 'front', name: 'Upstairs at the bakery', text: 'Six folds, eleven snips. All six arms the same, which real ones only manage because they grew up in the same weather.', to: ['../snowflake/', 'Letters from the sky'] },
  { n: 17, s: 'kettle', x: 334, y: 695, l: 'front', name: 'The baker’s kitchen', text: 'Watch the steam: one curl to the left, one to the right. The kettle has no idea it is doing this.', to: ['../tunnel/', 'A street of eddies'] },
  { n: 18, s: 'dance', x: 1040, y: 703, l: 'front', name: 'The inn, room two', text: 'The same eight bars again and again. They haven’t noticed, or they have and don’t mind.', to: ['../ground/', 'Ground'] },
  { n: 19, s: 'tree', x: 386, y: 492, l: 'back', name: 'A tree of their own', text: 'The lights go five on, three off, spread as evenly as eight allows. Somebody in this house plays the drums.', to: ['../euclid/', 'As evenly as possible'] },
  { n: 20, s: 'nest', x: 280, y: 598, l: 'front', shape: 'round', name: 'Under the bakery roof', text: 'Empty until spring. The swifts who live here are somewhere over Africa, and have probably not landed since they left.', to: ['../aloft/', 'Aloft'] },
  { n: 21, s: 'mould', x: 1186, y: 492, l: 'back', name: 'Something in a dish', text: 'It has been given six oats for Christmas, and is going to visit all of them.', to: ['../slime-mold/', 'Slime mold garden'] },
  { n: 22, s: 'cake', x: 950, y: 795, l: 'front', name: 'The inn, kitchen', text: 'Always the same turn of the knife, however many guests. The slices come in two sizes, or three. Never four.', to: ['../three-gaps/', 'Three gaps'] },
  { n: 23, s: 'asleep', x: 1540, y: 676, l: 'front', name: 'The small bedroom', text: 'Was going to stay awake all night. The turtle has taken over the watch.', to: ['../two-numbers/', 'Two numbers home'] },
  { n: 24, s: 'home', x: 1811, y: 556, l: 'ridge', name: 'The last house', text: 'Boots off, coat on the hook, candle lit. The cat has been collected and pretends it never noticed anyone was gone. Everyone is home.', to: ['../writing/saltney-ness.html', 'Saltney Ness, a lighthouse’s story'] },
];
root.SCENES = S; root.WINDOWS = W;
})(typeof window !== 'undefined' ? window : globalThis);
