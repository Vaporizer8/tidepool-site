/* The drawings that come with the page, painted in greys on a 512-unit square (white = light), and the packing
   of a drawing into a link. */
(function (root) {
'use strict';
const TAU = Math.PI * 2;
function fish(c) {
  // two koi from above, circling
  const one = (cx, cy, r, a0, dir, size) => {
    const P = t => { const a = a0 - dir * t * 1.75, w = r + 10 * Math.sin(t * 5); return [cx + w * Math.cos(a), cy + w * Math.sin(a)]; };
    const side = t => { const [x, y] = P(t), [X, Y] = P(t + .01), l = Math.hypot(X - x, Y - y); return [-(Y - y) / l, (X - x) / l]; };
    const wide = t => size * (t < .22 ? Math.sqrt(1 - ((.22 - t) / .235) ** 2) : Math.pow(1 - (t - .22) / .82, .9)) + 1.5;
    const ribbon = (f0, f1, t0, t1, n = 40) => { c.beginPath(); for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = P(t), s = side(t); c.lineTo(p[0] + s[0] * f0(t), p[1] + s[1] * f0(t)); } for (let i = n; i >= 0; i--) { const t = t0 + (t1 - t0) * i / n, p = P(t), s = side(t); c.lineTo(p[0] + s[0] * f1(t), p[1] + s[1] * f1(t)); } c.closePath(); };
    const fin = (t, sgn, len, spread, back) => { const p = P(t), s = side(t), q = P(t + .02), L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], w = wide(t) * .85;
      const base = [p[0] + sgn * s[0] * w, p[1] + sgn * s[1] * w];
      for (let i = 0; i <= 8; i++) { const u = i / 8, a = back + spread * (u - .5), ll = len * (.78 + .3 * Math.sin(u * 2.6)); c.beginPath(); c.moveTo(...base);
        const vx = sgn * s[0] * Math.cos(a) + d[0] * Math.sin(a), vy = sgn * s[1] * Math.cos(a) + d[1] * Math.sin(a);
        c.quadraticCurveTo(base[0] + vx * ll * .5 + d[0] * 5, base[1] + vy * ll * .5 + d[1] * 5, base[0] + vx * ll + d[0] * 12, base[1] + vy * ll + d[1] * 12); c.strokeStyle = '#999'; c.lineWidth = 2.4; c.stroke(); } };
    fin(.27, 1, size * 1.75, 1.0, .5); fin(.27, -1, size * 1.75, 1.0, .5); fin(.62, 1, size * .8, .8, .8); fin(.62, -1, size * .8, .8, .8);
    { const p = P(1), q = P(1.03), L = Math.hypot(q[0] - p[0], q[1] - p[1]), an = Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (let i = -7; i <= 7; i++) { const a = an + i * .09 - dir * .15, l = size * (1.55 + .55 * Math.abs(i) / 7); c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + Math.cos(an + i * .04) * l * .5, p[1] + Math.sin(an + i * .04) * l * .5, p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); c.strokeStyle = '#a5a5a5'; c.lineWidth = 2.6; c.stroke(); } }
    ribbon(t => wide(t), t => -wide(t), 0, 1); c.fillStyle = '#e8e8e8'; c.fill();
    c.save(); c.clip();
    c.strokeStyle = '#777'; c.lineWidth = 1.8;
    for (let i = 0; i < 17; i++) { const t = .27 + i * .04, w = wide(t); for (let j = -3; j <= 3; j++) { const f = (j + (i & 1) * .5) / 3.2; if (Math.abs(f) > 1) continue; const p = P(t), s = side(t), q = P(t + .03), an = Math.atan2(q[1] - p[1], q[0] - p[0]); c.beginPath(); c.arc(p[0] + s[0] * w * f, p[1] + s[1] * w * f, size * .2, an - 1.25, an + 1.25); c.stroke(); } }
    c.restore();
    for (const sg of [1, -1]) { const p = P(.09), s = side(.09), w = wide(.09) * .72; c.beginPath(); c.arc(p[0] + sg * s[0] * w, p[1] + sg * s[1] * w, size * .1, 0, TAU); c.fillStyle = '#000'; c.fill(); }
  };
  c.lineCap = 'round';
  for (const [x, y, r] of [[256, 256, 34], [256, 256, 60]]) { c.beginPath(); c.ellipse(x, y, r, r * .96, 0, 0, TAU); c.strokeStyle = r > 40 ? '#444' : '#666'; c.lineWidth = 3; c.stroke(); }
  one(256, 256, 148, -.35, 1, 40); one(256, 256, 148, Math.PI - .35, 1, 40);
}
function dandelion(c) {
  c.lineCap = 'round'; const X = 205, Y = 190, R = 122;
  c.strokeStyle = '#ddd'; c.lineWidth = 6; c.beginPath(); c.moveTo(X, Y); c.bezierCurveTo(X + 14, 300, X - 26, 400, X + 6, 500); c.stroke();
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tuft = (x, y, a, r, g) => { for (let k = -5; k <= 5; k++) { const b = a + k * .23, l = r * (1 - .012 * k * k); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(b), y + l * Math.sin(b)); c.strokeStyle = g; c.lineWidth = 1.7; c.stroke(); } };
  for (let k = 0; k < 26; k++) { const a = k / 26 * TAU + .1; if (a > 5.55 || a < .28) continue; const r = R * (k & 1 ? .72 : .98), x = X + r * .74 * Math.cos(a), y = Y + r * .74 * Math.sin(a);
    c.beginPath(); c.moveTo(X + 14 * Math.cos(a), Y + 14 * Math.sin(a)); c.lineTo(x, y); c.strokeStyle = '#888'; c.lineWidth = 1.8; c.stroke(); tuft(x, y, a, 34, k & 1 ? '#999' : '#ddd'); }
  c.beginPath(); c.arc(X, Y, 15, 0, TAU); c.fillStyle = '#fff'; c.fill();
  for (const [x, y, a, r] of [[352, 128, -.9, 34], [418, 196, -.6, 32], [388, 62, -1.1, 30], [446, 104, -.7, 27], [345, 232, -.5, 32], [462, 290, -.4, 26]]) {
    const l = 38; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * Math.cos(a), y - l * Math.sin(a)); c.strokeStyle = '#aaa'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.ellipse(x - l * Math.cos(a), y - l * Math.sin(a), 6, 2.6, a, 0, TAU); c.fillStyle = '#fff'; c.fill(); tuft(x, y, a, r, '#ddd'); }
}
function boat(c) {
  const g = c.createRadialGradient(330, 150, 40, 330, 150, 260); g.addColorStop(0, '#4a4a4a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 512, 330);
  c.beginPath(); c.arc(330, 150, 62, 0, TAU); c.fillStyle = '#fff'; c.fill();
  c.fillStyle = '#c4c4c4'; for (const [x, y, r] of [[312, 132, 15], [345, 168, 19], [350, 124, 9], [310, 176, 8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.fillStyle = '#0a0a0a'; c.fillRect(0, 330, 512, 182);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; c.lineCap = 'round';
  for (let i = 0; i < 80; i++) { const v = i / 80, y = 337 + 165 * v ** 1.2, spread = 20 + 90 * v, x = 330 + (rnd() - .5) * 2 * spread, l = 8 + 34 * rnd() * (.4 + v); c.strokeStyle = `rgba(255,255,255,${.9 - .45 * v})`; c.lineWidth = 2 + 3 * v; c.beginPath(); c.moveTo(x - l, y); c.lineTo(x + l, y); c.stroke(); }
  for (let i = 0; i < 26; i++) { const y = 345 + 160 * rnd(), x = 30 + 200 * rnd(), l = 10 + 22 * rnd(); c.strokeStyle = '#3a3a3a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - l, y); c.lineTo(x + l, y); c.stroke(); }
  c.fillStyle = '#000'; c.fillRect(100, 322, 120, 44); c.fillStyle = '#eee'; c.beginPath(); c.moveTo(160, 170); c.quadraticCurveTo(228, 260, 222, 318); c.lineTo(166, 318); c.closePath(); c.fill(); c.fillStyle = '#999'; c.beginPath(); c.moveTo(152, 196); c.quadraticCurveTo(116, 270, 108, 318); c.lineTo(152, 318); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(92, 328); c.lineTo(236, 328); c.quadraticCurveTo(222, 362, 200, 362); c.lineTo(124, 362); c.quadraticCurveTo(100, 356, 92, 328); c.fill();
  for (const [x, y] of [[60, 60], [130, 110], [210, 50], [470, 60], [40, 200], [460, 280], [250, 120], [90, 150]]) { c.beginPath(); c.arc(x, y, 3.2, 0, TAU); c.fillStyle = '#ddd'; c.fill(); }
}
function words(c, text) {
  const lines = []; let cur = ''; const list = text.trim().split(/\s+/), max = Math.max(9, ...list.map(w => w.length), Math.ceil(Math.sqrt(text.length * 2.6)));
  for (const w of list) { if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } if (cur) lines.push(cur);
  const face = 'Fraunces,Georgia,"Times New Roman",serif'; c.font = `600 100px ${face}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.max(1, ...lines.map(l => c.measureText(l).width)), size = Math.min(190, 100 * 440 / w, 430 / (lines.length * 1.12)); c.font = `600 ${size}px ${face}`; c.fillStyle = '#fff';
  lines.forEach((l, i) => c.fillText(l, 256, 262 + (i - (lines.length - 1) / 2) * size * 1.12));
}
const list = { fish, dandelion, boat };
const WIDTH = [0, 9, 18, 40]; // thin, medium, thick in units
function paint(c, scene) {
  c.save(); c.setTransform(c.canvas.width / 512, 0, 0, c.canvas.height / 512, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512);
  if (scene.photo) c.drawImage(scene.photo, 0, 0, 512, 512); else if (list[scene.base]) list[scene.base](c);
  if (scene.text) words(c, scene.text);
  c.lineCap = c.lineJoin = 'round';
  for (const s of scene.strokes) { c.strokeStyle = s.dark ? '#000' : '#fff'; c.lineWidth = WIDTH[s.w]; const p = s.p; c.beginPath(); c.moveTo(p[0] * 2 + 1, p[1] * 2 + 1); if (p.length === 2) c.lineTo(p[0] * 2 + 1.1, p[1] * 2 + 1);
    for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i] * 2 + 1, p[i + 1] * 2 + 1, p[i] + p[i + 2] + 1, p[i + 1] + p[i + 3] + 1);
    if (p.length > 2) c.lineTo(p[p.length - 2] * 2 + 1, p[p.length - 1] * 2 + 1); c.stroke(); }
  c.restore();
}
// ---- links ----  version, base, throw in cm, text, then strokes as bytes (0…255 per axis)
const bases = ['', 'fish', 'dandelion', 'boat'];
function pack(scene, cm) {
  const t = new TextEncoder().encode(scene.text || '').slice(0, 255), b = [1, Math.max(0, bases.indexOf(scene.base)), cm, t.length, ...t];
  for (const s of scene.strokes) { const n = s.p.length / 2; b.push(s.w | (s.dark ? 8 : 0), n >> 8, n & 255, ...s.p); }
  let q = ''; for (const v of b) q += String.fromCharCode(v); return btoa(q).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(str) {
  try {
    const b = Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)); if (b[0] !== 1 || !(b[2] >= 15 && b[2] <= 100)) return null;
    let i = 4 + b[3]; const scene = { base: bases[b[1]] || '', text: new TextDecoder().decode(b.slice(4, i)), strokes: [] };
    while (i + 3 <= b.length) { const w = b[i] & 7, dark = !!(b[i] & 8), n = b[i + 1] << 8 | b[i + 2]; i += 3; if (!WIDTH[w] || !n || i + 2 * n > b.length) return null; scene.strokes.push({ w, dark, p: Array.from(b.slice(i, i + 2 * n)) }); i += 2 * n; }
    return { scene, cm: b[2] };
  } catch (e) { return null; }
}
// drop points that lie within half a unit of a straight line (Ramer–Douglas–Peucker)
function thin(p, eps = .6) {
  const n = p.length / 2, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  (function go(a, b) { if (b - a < 2) return; const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, l = Math.hypot(dx, dy) || 1; let m = 0, at = 0;
    for (let i = a + 1; i < b; i++) { const d = l > 1 ? Math.abs((p[2 * i] - ax) * dy - (p[2 * i + 1] - ay) * dx) / l : Math.hypot(p[2 * i] - ax, p[2 * i + 1] - ay); if (d > m) { m = d; at = i; } }
    if (m > eps) { keep[at] = 1; go(a, at); go(at, b); } })(0, n - 1);
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(p[2 * i], p[2 * i + 1]); return o;
}
const api = { paint, pack, unpack, thin, list, WIDTH };
if (typeof module !== 'undefined') module.exports = api; else root.Pictures = api;
})(this);
