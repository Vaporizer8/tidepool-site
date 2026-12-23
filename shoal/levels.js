// Shoal levels. Units are the model's: a fish keeps about 1 unit from its neighbours and notices
// others up to 6 units away. Maps are typed on a 100 × 62 grid (see the bottom). x runs right, y down.
//   n, k      fish in the school, and how many of them know where you want to go
//   start     [x, y, heading]          home  [x, y, radius]
//   rocks     [x, y, radius]...        currents [x0, y0, x1, y1, vx, vy]... (strongest mid-band)
//   food      [x, y, radius, motes]... foodPerFish: motes eaten per new fish
//   hunters   [x, y, patch radius, {speed, confusion}]
//   rival     {n, goal:[x, y], q}: fish who know a different place, and want to go there
//   tide      seconds of model time before the tide turns (the game runs at 6× model time)
//   stars     fish home for 1, 2 and 3 stars
//   route     waypoints for the test bot (tools/bot.js); not shown in the game
(function (root) {
const W = 100, H = 62;
function ring(cx, cy, r, from, to, step, size) { // rocks along an arc, for walls with gaps
  const out = [];
  for (let a = from; a <= to + 1e-9; a += step) out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), size]);
  return out;
}
function line(x0, y0, x1, y1, n, size) {
  const out = [];
  for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1); out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, size]); }
  return out;
}
const LEVELS = [
  { name: 'Follow the few', n: 30, k: 6, start: [14, 31, 0], home: [86, 31, 8], tide: 70,
    rocks: [[50, 6, 7], [56, 58, 8], [30, 54, 5]],
    text: 'Six of these thirty fish know where you want them to go. Tap or click where you want the school to swim; the six head there and the rest follow them. Bring them home to the crevice.',
    stars: [20, 27, 30], route: [[50, 31], [86, 31]] },
  { name: 'The big rock', n: 40, k: 5, start: [12, 31, 0], home: [88, 31, 8], tide: 200,
    rocks: [[50, 31, 13], [36, 14, 4], [64, 50, 5], [70, 12, 3]],
    text: 'A school that meets a rock may split down both sides. Nobody in the half without a guide knows the way, so go back for them, or lead wide so they all go round the same side.',
    stars: [28, 36, 40], route: [[30, 50], [52, 52], [74, 44], [88, 31]] },
  { name: 'Plankton', n: 25, k: 4, start: [12, 50, 0], home: [88, 50, 8], tide: 260, foodPerFish: 5,
    rocks: [[50, 50, 10], [50, 36, 6], [30, 30, 4]],
    food: [[22, 14, 5, 30], [50, 12, 5, 30], [78, 16, 5, 30]],
    text: 'Clouds of plankton. Every five motes the school eats, a young fish joins it. Stars count fish brought home, so a detour can pay.',
    stars: [25, 35, 42], route: [[22, 16], [50, 12], [78, 16], [88, 50]] },
  { name: 'Crosscurrent', n: 50, k: 5, start: [14, 54, 0], home: [86, 9, 7], tide: 170,
    rocks: [[50, 56, 5], [80, 54, 4], [20, 8, 4]],
    currents: [[0, 20, 100, 42, 0.75, 0]],
    text: 'A current runs east through the middle of the bay, almost as fast as a fish can swim. Aim upstream of home.',
    stars: [35, 45, 50], route: [[30, 48], [36, 31], [60, 16], [86, 9]] },
  { name: 'The narrows', n: 60, k: 5, start: [16, 31, Math.PI / 2], home: [88, 31, 8], tide: 300,
    rocks: [...line(52, -3, 52, 23, 6, 3.2), ...line(52, 39, 52, 65, 6, 3.2), [70, 16, 4], [72, 47, 4]],
    text: 'Sixty fish, five who know, and one gap in the reef, narrower than the school. Lead them straight at it from well back. Here a firmer pull helps more than it hurts.',
    stars: [30, 45, 56], route: [[40, 31, 5], [52, 31, 4], [64, 31, 5], [88, 31]] },
  { name: 'The hunter', n: 60, k: 6, start: [12, 31, 0], home: [90, 31, 7], tide: 280,
    rocks: [[50, 6, 6], [50, 56, 6], [30, 18, 3], [70, 46, 3]],
    hunters: [[52, 31, 16, {}]],
    text: 'A hunter keeps to the middle of the bay. It chases the fish with the fewest neighbours, and the more fish around its target, the more often it misses. Go round, or go through tight.',
    stars: [40, 47, 52], route: [[30, 40], [50, 46], [72, 38], [90, 31]] },
  { name: 'Kelp', n: 60, k: 5, start: [10, 31, 0], home: [91, 31, 6], tide: 300,
    rocks: (function () { const R = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 28; i++) { const x = 26 + r() * 50, y = 4 + r() * 54, rr = 1.2 + r() * 1.6; R.push([x, y, rr]); } return R; })(),
    text: 'A kelp forest: stalks everywhere, each one a chance for the school to come apart. Slow and steady.',
    stars: [42, 54, 60], route: [[30, 31], [50, 31], [70, 31], [91, 31]] },
  { name: 'Two minds', n: 60, k: 6, start: [16, 31, 0], home: [86, 10, 7], tide: 240,
    rival: { n: 5, goal: [84, 52], q: 0.6 },
    rocks: [[50, 31, 5], [70, 30, 3]],
    hunters: [[82, 50, 11, {}]],
    text: 'Five fish (red) are sure the school should go to the hunter\'s corner. You have six. When two groups pull apart a little, the school goes between them; when they pull far apart, the bigger group usually wins.',
    stars: [40, 50, 54], route: [[40, 28], [62, 18], [86, 10]] },
  { name: 'Few in many', n: 120, k: 4, start: [14, 46, -Math.PI / 2], home: [86, 14, 8], tide: 300,
    rocks: [[48, 34, 9], [64, 52, 5], [30, 14, 5]],
    currents: [[56, 0, 72, 62, 0, 0.45]],
    hunters: [[70, 34, 12, {}]],
    text: 'A hundred and twenty fish and four who know: one in thirty. Couzin\'s team found that the bigger the school, the smaller the share of guides it needs.',
    stars: [90, 108, 116], route: [[30, 46], [44, 50], [60, 44], [74, 22], [86, 14]] },
  { name: 'Alone', n: 80, k: 1, start: [16, 31, Math.PI], home: [88, 12, 8], tide: 300,
    rocks: [[50, 18, 6], [50, 46, 6], [72, 24, 7]],
    text: 'One fish knows. You can\'t pull it hard without losing everybody else. Be patient.',
    stars: [56, 72, 80], route: [[30, 31], [50, 31], [70, 42], [88, 32], [88, 12]] }
];
// Levels are written on a 100 × 62 grid and shrunk to 80 × 49.6 here, which makes the fish bigger
// on screen without retyping every coordinate.
const K = 0.8;
const sc = a => a.map(v => v * K);
for (const L of LEVELS) {
  L.w = W * K; L.h = H * K;
  L.start = [L.start[0] * K, L.start[1] * K, L.start[2]];
  L.home = sc(L.home);
  L.rocks = (L.rocks || []).map(sc);
  L.currents = (L.currents || []).map(c => [c[0] * K, c[1] * K, c[2] * K, c[3] * K, c[4], c[5]]);
  L.food = (L.food || []).map(f => [f[0] * K, f[1] * K, f[2] * K, f[3]]);
  L.hunters = (L.hunters || []).map(h => [h[0] * K, h[1] * K, h[2] * K, h[3]]);
  if (L.rival) L.rival.goal = sc(L.rival.goal);
  L.route = L.route.map(p => [p[0] * K, p[1] * K, p[2] && p[2] * K]);
}
const api = { LEVELS, W, H };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.SHOAL_LEVELS = api;
})(typeof window !== 'undefined' ? window : globalThis);
