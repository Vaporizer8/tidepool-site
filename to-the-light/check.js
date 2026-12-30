// node to-the-light/check.js : does the glass really draw the picture? Everything here follows light by Snell's law.
const G = require('./glass.js'), N = 256, n = 1.49;
let bad = 0; const say = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) bad++; };
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
const soft = (d, w) => Math.max(0, Math.min(1, .5 + (w - d) * N / 2.5)); // edges about two cells wide
const pictures = {
  star: (x, y) => { let m = 9; for (let k = 0; k < 5; k++) { const a = 2 * Math.PI * k / 5 - 1.57, b = a + 4 * Math.PI / 5; m = Math.min(m, seg(x, y, .5 + .35 * Math.cos(a), .5 + .35 * Math.sin(a), .5 + .35 * Math.cos(b), .5 + .35 * Math.sin(b))); } return soft(m, .018); },
  'spot in a corner': (x, y) => soft(Math.hypot(x - .2, y - .2), .1),
  'half and half': (x, y) => soft(-x - y * .3, -.6),
  'thin line': (x, y) => soft(seg(x, y, .1, .7, .9, .2), .006),
};
const only = process.argv[2]; // one picture's name, to run them side by side
{ const g = .37, b = G.bend(g, n); say(Math.abs(G.slopeFor(b, n) - g) < 1e-9, 'slopeFor undoes bend');
  const i = Math.atan(g), t = i + Math.atan(b); say(Math.abs(n * Math.sin(i) - Math.sin(t)) < 1e-12, 'bend obeys Snell: n sin i = sin t'); }
for (const name in pictures) { if (only && only !== name) continue;
  const half = G.makeSolver(N / 2), S = G.makeSolver(N), img = new Float64Array(N * N), im2 = new Float64Array(N * N / 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { img[y * N + x] = pictures[name]((x + .5) / N, (y + .5) / N); im2[(y >> 1) * N / 2 + (x >> 1)] += img[y * N + x] / 4; }
  const t0 = Date.now(); half.setPicture(im2, .1).rough(12); S.from(half); S.setPicture(img, .1).rough(4); let steps = 0; for (const _ of S.polish()) steps++;
  say(S.err < .05, `${name}: light within ${(100 * S.err).toFixed(1)}% rms of the picture, ${steps} Newton steps, ${Date.now() - t0} ms`);
  // displacement interpolation: neighbouring rays never cross before the wall, and do cross somewhere beyond it
  const u = S.psi, at = (i, j) => u[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))]; let big = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (at(i + 1, j) + at(i - 1, j) - 2 * at(i, j)) * N * N, b = (at(i, j + 1) + at(i, j - 1) - 2 * at(i, j)) * N * N, c = (at(i + 1, j + 1) - at(i - 1, j + 1) - at(i + 1, j - 1) + at(i - 1, j - 1)) * N * N / 4; big = Math.max(big, (a + b) / 2 + Math.hypot((a - b) / 2, c)); }
  say(big < 1, `${name}: first crossing at ${(1 / big).toFixed(2)} × the distance to the wall`);
  const h = new Float64Array(N * N), ray = new Float64Array(2 * N * N), rel = [];
  for (const D of [1.5, 2, 4]) {
    rel.push(D * G.carve(S, D, n, h)); G.trace(h, N, D, n, ray); let far = 0, sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, X = (i + .5) / N - (at(i + 1, j) - at(i - 1, j)) * N / 2, Y = (j + .5) / N - (at(i, j + 1) - at(i, j - 1)) * N / 2, e = Math.hypot(ray[2 * k] - X, ray[2 * k + 1] - Y); far = Math.max(far, e); sum += e * e; }
    say(Math.sqrt(sum) / N < .002, `${name}: wall at ${D} widths, relief ${(rel[rel.length - 1] / D * 100).toFixed(2)} mm per 100 mm, rays land ${(1000 * Math.sqrt(sum) / N).toFixed(2)} thousandths off (rms), worst ${(1000 * far).toFixed(1)}`);
  }
}
process.exit(bad ? 1 : 0);
