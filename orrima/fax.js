// Orrima: pictures by radio. A tiny drawing kit, today's charts, the sound they are sent as, and the way back.
// Real weather fax works like this too: every spot on the paper becomes a pitch, 1500 Hz for black and 2300 for white,
// two lines a second.
(function (root) {
'use strict';
const node = typeof module !== 'undefined' && module.exports, O = node ? require('./country.js') : root.Orrima;
const W = 600, H = 420, LINE = .5, HEAD = 10, F0 = 1500, F1 = 2300, SR = 16000, DUR = HEAD + H * LINE + 5; // 225 s
const FONT = {}; // letters five wide and five high, each row a number in base 32
'Aehvhh Buhuhu Cfgggf Duhhhu Evgugv Fvgugg Gfgjhf Hhhvhh Ie444e J722ic Khisih Lggggv Mhrlhh Nhpljh Oehhhe Puhugg Qehlid Ruhuih Sfge1u Tv4444 Uhhhhe Vhhha4 Whhlrh Xha4ah Yha444 Zv248v 0ejlpe 14c44e 2u1egv 3u1e1u 4iiv22 5vgu1u 6eguhe 7v1244 8ehehe 9ehf1e .00004'.split(' ').forEach(x => { FONT[x[0]] = [...x.slice(1)].map(c => parseInt(c, 32)); }); FONT[' '] = [0, 0, 0, 0, 0];
class Sheet {
  constructor() { this.w = W; this.h = H; this.d = new Uint8Array(W * H).fill(255); }
  dot(x, y, r, c) { x = Math.round(x); y = Math.round(y); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + .5 && x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) this.d[(y + j) * W + x + i] = c || 0; }
  line(x0, y0, x1, y1, r, dash, c) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) if (!dash || i % (2 * dash) < dash) this.dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r || 0, c); }
  poly(p, r, dash) { for (let i = 0; i < p.length - 1; i++) this.line(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], r, dash); }
  fill(p, f) { let y0 = 1e9, y1 = -1e9; for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(H - 1, y1); y++) { const xs = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(W - 1, xs[i + 1]); x++) { const c = typeof f === 'function' ? f(x, y) : f; if (c >= 0) this.d[y * W + x] = c; } } }
  oval(x, y, a, b, f, r) { const p = []; for (let i = 0; i < 48; i++) p.push([x + a * Math.cos(i / 24 * Math.PI), y + b * Math.sin(i / 24 * Math.PI)]); if (f != null) this.fill(p, f); this.poly(p.concat([p[0]]), r == null ? 1 : r); }
  text(s, x, y, k, mid, halo) { k = k || 2; s = String(s).toUpperCase(); const w = s.length * 6 * k; if (mid) x -= w / 2; x = Math.round(x); y = Math.round(y); if (halo) for (let j = -2; j < 5 * k + 2; j++) for (let i = -2; i < w; i++) if (x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) this.d[(y + j) * W + x + i] = 255; for (const ch of s) { const g = FONT[ch] || FONT[' ']; for (let c = 0; c < 5; c++) for (let r = 0; r < 5; r++) if (g[r] >> (4 - c) & 1) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const X = x + c * k + a, Y = y + r * k + b; if (X >= 0 && X < W && Y >= 0 && Y < H) this.d[Y * W + X] = 0; } x += 6 * k; } }
}
// a coast with bays in it, grown from the few corners in country.js
function coast(isl, k) {
  let p = isl.pts.map(q => q.slice()); const r = O.rng('coast' + isl.id); for (let n = 0; n < 3; n++) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], m = (r() - .5) * .34; o.push(a, [(a[0] + b[0]) / 2 - dy * m, (a[1] + b[1]) / 2 + dx * m]); }); p = o; }
  return p.map(q => [(isl.at[0] + q[0]) * (k || 1), (isl.at[1] + q[1]) * (k || 1)]);
}
const hatch = (x, y) => (x + y) % 6 === 0 ? 90 : 255;
function frame(s, title, ms) { s.poly([[4, 4], [W - 5, 4], [W - 5, H - 5], [4, H - 5], [4, 4]], 1); for (let x = 8; x < W - 8; x++) for (let y = 8; y < 34; y++) s.d[y * W + x] = 255; const l = O.local(ms); s.text(title, 16, 13, 3); s.text(O.hhmm(l.s).replace(':', '.'), W - 106, 13, 3); s.line(4, 34, W - 5, 34, 0); }
function weatherChart(ms, title) {
  const s = new Sheet(), sy = O.systems(ms), K = 3.2, cx = 300, cy = 226, X = x => cx + x / K, Y = y => cy - y / K, st = 6, nx = Math.ceil(W / st) + 1, ny = Math.ceil(H / st) + 1, g = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g.push(O.pressureOf(sy, (i * st - cx) * K, (cy - j * st) * K));
  for (const isl of O.ISLANDS) s.fill(coast(isl, 2.2).map(([x, y]) => [X(x), Y(y)]), 60);
  for (let lev = 960; lev <= 1052; lev += 4) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { // where the pressure crosses this level
    const v = [g[j * nx + i], g[j * nx + i + 1], g[(j + 1) * nx + i + 1], g[(j + 1) * nx + i]], c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], q = [];
    for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a > lev) !== (b > lev)) { const t = (lev - a) / (b - a), A = c[e], B = c[(e + 1) % 4]; q.push([(A[0] + (B[0] - A[0]) * t) * st, (A[1] + (B[1] - A[1]) * t) * st]); } }
    for (let k = 0; k + 1 < q.length; k += 2) s.line(q[k][0], q[k][1], q[k + 1][0], q[k + 1][1], lev % 20 === 0 ? 1 : 0); }
  for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) { const p = g[j * nx + i]; let hi = true, lo = true; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a || b) { const q = g[(j + b) * nx + i + a]; if (q >= p) hi = false; if (q <= p) lo = false; } if ((hi || lo) && j * st > 60 && j * st < H - 40 && i * st > 40 && i * st < W - 40) { s.text(hi ? 'H' : 'L', i * st, j * st - 12, 6, true, true); s.text(Math.round(p), i * st, j * st + 22, 2, true, true); } }
  for (let y = -500; y <= 500; y += 250) for (let x = -750; x <= 750; x += 250) { const w = O.weather(ms, x || 40, y || 60), a = w.from * Math.PI / 180, px = X(x || 40), py = Y(y || 60), dx = Math.sin(a), dy = -Math.cos(a); if (py < 50) continue; s.dot(px, py, 3); s.line(px, py, px + dx * 24, py + dy * 24, 1); let f = w.bf / 2, at = 24; while (f > .3) { const l = f >= 1 ? 10 : 5; s.line(px + dx * at, py + dy * at, px + dx * (at + 3) - dy * -l, py + dy * (at + 3) - dx * l, 1); at -= 5; f--; } }
  frame(s, title || 'AHU NU', ms); return s;
}
function seaChart(ms) {
  const s = new Sheet(), K = 3.1, cx = 300, cy = 226, X = x => cx + x * K, Y = y => cy - y * K;
  for (let i = 0; i < 8; i++) { const a = (22.5 + 45 * i) * Math.PI / 180; s.line(X(Math.sin(a) * 45), Y(Math.cos(a) * 45), X(Math.sin(a) * 130), Y(Math.cos(a) * 130), 0, 4); }
  for (const isl of O.ISLANDS) { const p = coast(isl).map(([x, y]) => [X(x), Y(y)]); s.fill(p, hatch); s.poly(p.concat([p[0]]), 1); }
  O.AREAS.forEach(a => s.text(a.id, X(a.at[0] * 1.08), Y(a.at[1] * .8) - 6, 3, true));
  O.LIGHTS.forEach(l => { const x = X(l.at[0]), y = Y(l.at[1]); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; s.line(x + 5 * Math.cos(a), y + 5 * Math.sin(a), x + 10 * Math.cos(a), y + 10 * Math.sin(a), 0); } s.dot(x, y, 3); });
  O.ISLANDS.forEach(i => s.text(i.id, X(i.at[0]) + (i.id === 'Ninima' ? 4 : 0), Y(i.at[1]) + (i.id === 'Ninima' ? 16 : i.id === 'Kezma' ? 20 : -4), 2, true, true)); s.text('N', 40, 60, 4, true); s.line(40, 122, 40, 88, 1); s.line(40, 88, 34, 98, 1); s.line(40, 88, 46, 98, 1); s.line(440, 392, 440 + 20 * K, 392, 1); s.text('20 KM', 512, 387, 2);
  frame(s, 'ORRIMA', ms); return s;
}
function treePicture(ms) { // the tree on Telva, in the state it's in at this time of year
  const s = new Sheet(), day = O.local(ms).day, yr = ((day - 10957) % 365.25 + 365.25) % 365.25, leaf = O.clamp(Math.min((yr - 105) / 40, (318 - yr) / 45), 0, 1), r = O.rng('elm'), wind = O.weather(ms), lean = -Math.sin(wind.from * Math.PI / 180) * wind.bf * .012;
  s.poly([[4, 352], [130, 345], [300, 338], [470, 346], [W - 5, 354]], 1); for (let i = 0; i < 90; i++) { const x = 14 + r() * 572, y = 358 + r() * 48; s.line(x, y, x + 3 + lean * 60, y - 7, 0); }
  const branch = (x, y, a, l, w) => { const x1 = x + Math.sin(a) * l, y1 = y - Math.cos(a) * l; s.line(x, y, x1, y1, w > 5 ? 4 : w > 3 ? 2 : w > 2 ? 1 : 0); if (l < 13) { for (let k = 0; k < 5; k++) if (r() < leaf) s.dot(x1 + (r() - .5) * 26, y1 + (r() - .5) * 22, 1 + (r() < .5 ? 1 : 0), 30); else r(); return; } const n = 2 + (r() < .35 ? 1 : 0); for (let i = 0; i < n; i++) branch(x1, y1, a * .85 + (i - (n - 1) / 2) * (.5 + r() * .35) + lean + (r() - .5) * .2, l * (.7 + r() * .14), w - 1); };
  branch(300, 340, .03, 66, 7); for (const [x, y] of [[446, 352], [478, 358], [120, 356]]) sheep(s, x, y, .5, x === 120 ? 1 : -1); frame(s, 'OLMA', ms); return s;
}
function sheep(s, x, y, k, d) { for (const l of [-26, -12, 14, 28]) s.line(x + l * k, y - 10 * k, x + l * k, y + 22 * k, Math.round(2 * k)); s.oval(x, y - 24 * k, 42 * k, 26 * k, 255, Math.round(2 * k)); for (let i = 0; i < 9; i++) s.oval(x - 30 * k + (i % 5) * 15 * k, y - (i < 5 ? 34 : 18) * k, 6 * k, 5 * k, null, 0); s.oval(x + d * 48 * k, y - 32 * k, 13 * k, 10 * k, 0, 0); }
function catPicture(ms) { // six cats at the lighthouse of Kez; how many you can see depends on the hour
  const s = new Sheet(), h = O.local(ms).h, n = 1 + O.hash('cats' + O.local(ms).day + h) % 6; s.line(4, 330, W - 5, 330, 1); s.poly([[60, 60], [60, 250], [250, 250], [250, 60], [60, 60]], 2); s.line(155, 60, 155, 250, 1); s.line(60, 155, 250, 155, 1); if (O.sky(ms).alt < 0) s.fill([[62, 62], [248, 62], [248, 248], [62, 248]], (x, y) => (x * 7 + y * 13) % 97 === 0 ? 255 : (x + y) % 2 ? 40 : 140); s.line(155, 60, 155, 250, 1); s.line(60, 155, 250, 155, 1);
  for (let i = 0; i < n; i++) cat(s, 320 + (i % 3) * 95 - (i > 2 ? 48 : 0), i > 2 ? 392 : 328, i ? .62 : 1, i % 2 ? 0 : 1); frame(s, 'MISHI KEZ', ms); return s;
}
function cat(s, x, y, k, black) { const f = black ? 0 : 255, P = (a, b) => [x + a * k, y - b * k]; s.fill([P(-34, 0), P(-32, 40), P(-16, 74), P(16, 74), P(32, 40), P(34, 0)], f); s.poly([P(-34, 0), P(-32, 40), P(-16, 74), P(16, 74), P(32, 40), P(34, 0), P(-34, 0)], 1); s.oval(x, y - 92 * k, 27 * k, 23 * k, f); for (const d of [-1, 1]) { s.fill([P(d * 25, 98), P(d * 24, 130), P(d * 6, 112)], f); s.poly([P(d * 25, 98), P(d * 24, 130), P(d * 6, 112)], 1); s.oval(x + d * 10 * k, y - 95 * k, 5 * k, 6 * k, 255, 0); s.line(x + d * 10 * k, y - 99 * k, x + d * 10 * k, y - 91 * k, 1); for (const w of [0, 6]) s.line(x + d * 12 * k, y - (84 - w) * k, x + d * 46 * k, y - (88 - w * 2) * k, 0, 0, black ? 0 : 0); } s.poly([P(34, 4), P(56, 6), P(64, 24), P(54, 34)], Math.round(4 * k)); }
const SHEETS = [['AHU NU', 'the weather map, now', ms => weatherChart(ms)], ['ORRIMA', 'the islands and the sea areas', seaChart], ['AHU RU', 'the weather map, twelve hours ahead', ms => weatherChart(ms + 12 * O.HOUR, 'AHU RU')], ['', '', ms => (O.local(ms).h % 2 ? catPicture : treePicture)(ms)]];
const sheetInfo = (k, ms) => k < 3 ? SHEETS[k] : O.local(ms).h % 2 ? ['MISHI KEZ', 'the cats at the Kez lighthouse', catPicture] : ['OLMA', 'the tree on Telva, today', treePicture];
const cache = {}; function sheet(k, ms) { const key = k + '@' + ms; if (!cache[key]) { const ks = Object.keys(cache); if (ks.length > 3) delete cache[ks[0]]; cache[key] = sheetInfo(k, ms)[2](ms); } return cache[key]; }

// the sound of the picture between t0 and t0+dur seconds after its start
function sound(s, t0, dur) {
  const n = Math.round(dur * SR), b = new Float32Array(n); let ph = 0, i0 = Math.round(t0 * SR);
  for (let i = 0; i < n; i++) { const t = (i0 + i) / SR; let f; const u = t - HEAD;
    if (t < 5) f = Math.floor(t * 600) % 2 ? F0 : F1; // "a picture is coming"
    else if (u < 0) { const p = ((u % LINE) + LINE) % LINE / LINE; f = p < .05 ? F1 : F0; } // black lines with a white edge, so you can find the margin
    else { const l = Math.floor(u / LINE); if (l >= H) f = Math.floor(t * 900) % 2 ? F0 : F1; else { const x = (u / LINE - l) * W, k = Math.min(W - 1, x | 0); f = F0 + (F1 - F0) * s.d[l * W + k] / 255; } }
    ph += f / SR; ph -= ph | 0; b[i] = Math.sin(2 * Math.PI * ph) * .3; }
  return b;
}
// The receiver: multiply by 1900 Hz, smooth, and see how fast what's left is turning
class Decoder {
  constructor(sr) { this.sr = sr; this.c = 0; const n = this.n = Math.round(sr / 1100) | 1, h = this.h = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { h[i] = .54 - .46 * Math.cos(2 * Math.PI * i / (n - 1)); s += h[i]; } for (let i = 0; i < n; i++) h[i] /= s; this.I = new Float32Array(n); this.Q = new Float32Array(n); this.k = 0; this.pi = 1; this.pq = 0; this.delay = (n - 1) / 2 / sr; }
  // feed samples; put(greyness 0..255, sample index)
  feed(x, put) { const { n, h, I, Q } = this, w = 2 * Math.PI * 1900 / this.sr; for (let j = 0; j < x.length; j++) { const a = w * this.c; I[this.k] = x[j] * Math.cos(a); Q[this.k] = -x[j] * Math.sin(a); this.k = (this.k + 1) % n; let si = 0, sq = 0; if (this.c % 2 === 0) { for (let m = 0; m < n; m++) { const z = this.k + m < n ? this.k + m : this.k + m - n; si += I[z] * h[m]; sq += Q[z] * h[m]; } const f = Math.atan2(sq * this.pi - si * this.pq, si * this.pi + sq * this.pq) * this.sr / 2 / (2 * Math.PI) + 1900; this.pi = si; this.pq = sq; put(Math.max(0, Math.min(255, (f - F0) / (F1 - F0) * 255)), this.c); } this.c++; if (this.c > this.sr * 3600) this.c -= this.sr * 3600; } }
}
const api = { W, H, LINE, HEAD, DUR, SHEETS, sheetInfo, sheet, sound, Decoder, coast, Sheet, weatherChart, seaChart, treePicture, catPicture };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OFax = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
