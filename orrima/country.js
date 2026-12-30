// Orrima itself: its clock, map, sun, moon, tides, weather and words.
// Everything is worked out from the time, so everybody who tunes in at one moment finds the same country.
(function (root) {
'use strict';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, D2R = Math.PI / 180, HOUR = 36e5, DAY = 864e5;
const LAT = 55.3, LON = 5;            // sea, on every other chart
const OFFSET = 20 * 60e3;             // five degrees east is twenty minutes ahead of Greenwich
// repeatable chance
function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ h >>> 16) >>> 0; }
function rng(seed) { let a = hash(seed); const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n); f.pick = a => a[Math.floor(f() * a.length)]; f.range = (a, b) => a + (b - a) * f(); f.chance = p => f() < p;
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; return f; }
const smooth = (seed, x) => { const i = Math.floor(x), u = x - i, w = u * u * (3 - 2 * u), a = hash(seed + i) / 4294967296, b = hash(seed + (i + 1)) / 4294967296; return a + (b - a) * w; };

// ---------- the clock ----------
const local = ms => { const l = ms + OFFSET, day = Math.floor(l / DAY), s = (l - day * DAY) / 1000; return { day, s, h: Math.floor(s / 3600), m: Math.floor(s / 60) % 60, sec: Math.floor(s) % 60, date: new Date(day * DAY) }; };
const utcOf = (day, s) => day * DAY + s * 1000 - OFFSET;
const hhmm = s => { s = Math.round(s / 60) * 60; return String(Math.floor(s / 3600) % 24).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0'); };

// ---------- the sun and moon (the real ones; low-precision formulas, good to a few tenths of a degree) ----------
function sky(ms) {
  const d = ms / DAY - 10957.5, g = (357.529 + .98560028 * d) * D2R, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D2R, e = (23.439 - 3.6e-7 * d) * D2R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15 * D2R, H = gmst + LON * D2R - ra;
  const alt = Math.asin(Math.sin(LAT * D2R) * Math.sin(dec) + Math.cos(LAT * D2R) * Math.cos(dec) * Math.cos(H)) / D2R;
  const l0 = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * D2R, D = (297.85 + 12.190749 * d) * D2R; // moon: mean longitude, anomaly, elongation
  const lm = l0 + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + .658 * Math.sin(2 * D) - .186 * Math.sin(g);
  const elong = (((lm - L / D2R) % 360) + 360) % 360;
  return { alt, elong, lit: (1 - Math.cos(elong * D2R)) / 2 };
}
function sunTimes(day) { let up = null, down = null, p = sky(utcOf(day, 0)).alt; for (let s = 300; s <= 86400; s += 300) { const a = sky(utcOf(day, s)).alt; if (p < -.83 && a >= -.83) up = s - 300 * (a + .83) / (a - p); if (p >= -.83 && a < -.83) down = s - 300 * (-.83 - a) / (p - a); p = a; } return { up, down }; }

// ---------- tides: the Moon's and the Sun's pull at the right speeds, with heights made up for each harbour ----------
const HARBOURS = { Telva: [1.05, .34, .2, 0], Dolgoma: [.9, .3, .17, -1.1], Kezma: [.72, .25, .14, -2.3], Molama: [1.3, .42, .25, 1.6] };
function tide(h, ms) {
  const [m2, s2, n2, lag] = HARBOURS[h], t = ms - lag * HOUR, d = t / DAY - 10957.5, T = ((t / DAY) % 1) * 360 + LON;
  const s = 218.316 + 13.176396 * d, hh = 280.466 + .985647 * d, p = 83.353 + .111404 * d;
  return 1.8 + m2 * Math.cos((2 * (T + hh - s) + 90) * D2R) + s2 * Math.cos((2 * T + 50) * D2R) + n2 * Math.cos((2 * (T + hh - s) - (s - p) + 60) * D2R) + .09 * Math.cos((T + hh + 40) * D2R);
}
function turns(h, from, hours) { // high and low waters
  const o = [], st = 6e5; let a = tide(h, from - st), b = tide(h, from);
  for (let t = from + st; t < from + hours * HOUR; t += st) { const c = tide(h, t); if ((b > a && b >= c) || (b < a && b <= c)) { const k = .5 * (a - c) / (a - 2 * b + c); o.push({ t: t - st + k * st, z: b, high: b > a }); } a = b; b = c; }
  return o;
}

// ---------- weather: lows and highs that drift past, and the wind they make ----------
function systems(ms) {
  const o = [], hrs = ms / HOUR, season = .5 + .5 * Math.cos(2 * Math.PI * ((ms / DAY - 10957) / 365.25 - .03));
  for (let k = Math.floor(hrs / 41) - 4; k <= Math.floor(hrs / 41) + 1; k++) { const r = rng('low' + k), t0 = k * 41 + r.range(0, 26), age = hrs - t0, v = r.range(24, 44), y0 = r.range(-650, 800), vy = r.range(-3, 7), dep = r.range(9, 24) * (.6 + .75 * season), R = r.range(330, 620), life = Math.exp(-Math.pow((age - 52) / 36, 2)); o.push({ x: -1700 + v * age, y: y0 + vy * age, dp: -dep * life, R, id: k }); }
  for (let k = Math.floor(hrs / 97) - 3; k <= Math.floor(hrs / 97) + 1; k++) { const r = rng('high' + k), age = hrs - k * 97 - r.range(0, 50), life = Math.exp(-Math.pow((age - 90) / 62, 2)); o.push({ x: -1300 + r.range(11, 19) * age, y: r.range(-700, 500), dp: r.range(9, 21) * life, R: r.range(520, 800), id: 'h' + k }); }
  return o;
}
const pressureOf = (sy, x, y) => { let p = 1011 + y * -.0045; for (const s of sy) { const dx = x - s.x, dy = y - s.y; p += s.dp * Math.exp(-(dx * dx + dy * dy) / (2 * s.R * s.R)); } return p; };
const pressure = (ms, x, y) => pressureOf(systems(ms), x || 0, y || 0);
const beaufort = v => { const B = [.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7]; let i = 0; while (i < 12 && v >= B[i]) i++; return i; };
function weather(ms, x, y) {
  x = x || 0; y = y || 0; const sy = systems(ms), p = pressureOf(sy, x, y), gx = (pressureOf(sy, x + 20, y) - pressureOf(sy, x - 20, y)) / 40, gy = (pressureOf(sy, x, y + 20) - pressureOf(sy, x, y - 20)) / 40;
  // hPa per km to metres per second at 55° north; friction slows it by a third and turns it 18° towards the low
  const c = 672 * .66, ux = -gy * c, uy = gx * c, a = 18 * D2R; let wx = ux * Math.cos(a) - uy * Math.sin(a), wy = ux * Math.sin(a) + uy * Math.cos(a);
  const g = 1 + .22 * (smooth('gust', ms / HOUR / 2.3) - .5); wx *= g; wy *= g;
  const v = Math.hypot(wx, wy), from = (Math.atan2(-wx, -wy) / D2R + 360) % 360, bf = beaufort(v), s = sky(ms), l = local(ms);
  const wet = clamp((1010 - p) / 16 + 1.3 * (smooth('front', ms / HOUR / 7 + x / 300) - .55), 0, 1);
  const yr = Math.cos(2 * Math.PI * ((l.day - 10957) - 225) / 365.25), temp = 9.2 + 6.6 * yr + 1.4 * Math.sin((l.s / 3600 - 9) / 24 * 2 * Math.PI) - 2.4 * Math.cos(from * D2R) * clamp(v / 10, 0, 1) - 1.2 * wet;
  const mist = clamp((5.2 - v) / 3, 0, 1) * clamp(smooth('damp', ms / HOUR / 11 + y / 200) * 1.7 - .55, 0, 1);
  return { p, v, from, bf, rain: wet > .42, wet, snow: wet > .42 && temp < 1.2, temp, fog: mist > .3, mist, alt: s.alt };
}
const DIRS = [['kez', 'north'], ['kez ayaru', 'northeast'], ['ayaru', 'east'], ['mola ayaru', 'southeast'], ['mola', 'south'], ['mola ayalo', 'southwest'], ['ayalo', 'west'], ['kez ayalo', 'northwest']];
const dir = a => DIRS[Math.round(a / 45) % 8];

// ---------- the map: kilometres east and north of the middle ----------
const ISLANDS = [
  { id: 'Telva', en: 'the main island', at: [-1, 1], pts: [[-13, 3], [-11, 8], [-6, 10], [-2, 8], [1, 11], [6, 12], [11, 8], [13, 2], [10, -2], [11, -7], [7, -10], [4, -6], [0, -9], [-5, -11], [-10, -8], [-9, -3], [-13, -1]] },
  { id: 'Kezma', en: 'North Island', at: [7, 32], pts: [[-5, 0], [-3, 4], [1, 5], [5, 3], [4, -1], [1, -4], [-3, -3]] },
  { id: 'Beyma', en: 'Sheep Island', at: [-33, 9], pts: [[-4, 1], [-2, 5], [2, 6], [5, 2], [4, -3], [0, -5], [-4, -3]] },
  { id: 'Molama', en: 'South Island', at: [-8, -31], pts: [[-8, 2], [-3, 4], [2, 3], [8, 5], [9, 0], [4, -3], [-1, -5], [-7, -3]] },
  { id: 'Ninima', en: 'the Small One', at: [30, -10], pts: [[-1.6, .4], [-.4, 1.8], [1.5, 1.2], [1.8, -.8], [0, -1.8], [-1.4, -1.2]] }
];
const PLACES = { Telva: [11, -3], Dolgoma: [-13, 0], Kezma: [6, 29], Beyma: [-29, 7], Molama: [-3, -28], Ninima: [30, -10] };
const LIGHTS = [ // name, where, morse, seconds between flashes, what its light does
  { id: 'Kez', at: [8, 37], code: 'KEZ' }, { id: 'Ninima', at: [31, -9], code: 'NI' }, { id: 'Mola', at: [-10, -36], code: 'MOL' }, { id: 'Beyma', at: [-37, 10], code: 'BEY' }, { id: 'Telva', at: [12, -4], code: 'TEL' }];
const AREAS = [ // read out in this order, clockwise from the north
  { id: 'Keza', en: 'north waters', at: [0, 62] }, { id: 'Tishalum', en: 'Herring Sea', at: [48, 45] }, { id: 'Ayaru', en: 'east waters', at: [66, 0] }, { id: 'Wolumou', en: 'Big Waves', at: [48, -45] },
  { id: 'Mola', en: 'south waters', at: [0, -64] }, { id: 'Gobolum', en: 'Cod Sea', at: [-50, -45] }, { id: 'Ayalo', en: 'west waters', at: [-68, 0] }, { id: 'Shulum', en: 'Quiet Sea', at: [-48, 45] }];

// ---------- things that are true today, for every station ----------
function facts(ms) {
  const { day, s } = local(ms), r = rng('facts' + day), now = weather(ms), later = weather(ms + 9 * HOUR);
  const noon = weather(utcOf(day, 43200)), boats = clamp(Math.round(31 - noon.bf * 3.1 + r.range(-3, 3)), 0, 34);
  const price = k => { const w = d => 22 + 10 * smooth('price' + k, d / 6) + (weather(utcOf(d, 43200)).bf > 6 ? 6 : 0) + 3 * smooth('p' + k, d); const a = Math.round(w(day)), b = Math.round(w(day - 1)); return { now: a, was: b, way: a > b ? 'ru' : a < b ? 'lo' : 'sen' }; };
  const bike = Object.keys(PLACES)[hash('bike' + Math.floor(day / 1)) % 6], bikeWas = Object.keys(PLACES)[hash('bike' + Math.floor(day - 1)) % 6];
  const ferry = id => { const [x, y] = PLACES[id], w = weather(ms, x * 1.2, y * 1.2); return w.bf >= 8 ? 'storm' : w.fog ? 'fog' : 'ok'; };
  return { day, s, now, later, boats, tisha: price('tisha'), gobo: price('gobo'), bewa: price('bewa'), bike, bikeWas, sheep: 214 + (hash('sheep' + day) % 7) - 3, lostSheep: hash('sheep' + day) % 7 < 3 ? 3 - hash('sheep' + day) % 7 : 0, ferry, episode: ((day - 20817) % 12 + 12) % 12 };
}

const api = { hash, rng, smooth, clamp, local, utcOf, hhmm, sky, sunTimes, tide, turns, HARBOURS, systems, pressure, pressureOf, weather, beaufort, DIRS, dir, ISLANDS, PLACES, LIGHTS, AREAS, facts, LAT, LON, OFFSET, HOUR, DAY };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Orrima = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
