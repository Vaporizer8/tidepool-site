// A closed rope that pushes itself apart and never passes through itself.
(function (root) {
'use strict';
const K = typeof module !== 'undefined' ? require('./knot.js') : root.Knot;

// Lift a drawing off the table: each passage sits at height +h or -h, eased in between.
function lift(pts, S, bits, N, h) {
  const m = 2 * S.n, L = [], ev = [];
  for (let i = 0; i < S.n; i++) { const up = bits >> i & 1 ? -1 : 1; ev.push([S.ta[i], up, S.x[i], S.y[i]], [S.tb[i], -up, S.x[i], S.y[i]]); }
  ev.sort((a, b) => a[0] - b[0]);
  const zAt = t => { if (!m) return 0; let k = ev.findIndex(e => e[0] > t); const b = ev[k < 0 ? 0 : k], a = ev[k < 0 ? m - 1 : (k + m - 1) % m]; const T = pts.length, span = ((b[0] - a[0]) % T + T) % T || T, u = (((t - a[0]) % T + T) % T) / span; return h * (a[1] + (b[1] - a[1]) * (1 - Math.cos(Math.PI * u)) / 2); };
  pts.forEach((p, i) => L.push([i, p[0], p[1], zAt(i)])); ev.forEach(e => L.push([e[0], e[2], e[3], e[1] * h]));
  L.sort((a, b) => a[0] - b[0]);
  return resample(L.map(p => p.slice(1)), N);
}
function resample(P, N) {
  const M = P.length, cum = [0]; for (let i = 0; i < M; i++) { const a = P[i], b = P[(i + 1) % M]; cum.push(cum[i] + Math.hypot(...a.map((v, k) => v - b[k]))); }
  const out = []; let j = 0; for (let i = 0; i < N; i++) { const s = cum[M] * i / N; while (cum[j + 1] <= s) j++; const u = (s - cum[j]) / (cum[j + 1] - cum[j]), a = P[j], b = P[(j + 1) % M]; out.push(a.map((v, k) => v + u * (b[k] - v))); }
  return out;
}
// Look at a 3D loop from above (or along rows r of a rotation): which diagram do you see?
function view(P, r) {
  const Q = r ? P.map(p => r.map(a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2])) : P, S = K.shadow(Q), M = Q.length;
  const z = t => { const i = Math.floor(t), u = t - i; return Q[i][2] * (1 - u) + Q[(i + 1) % M][2] * u; };
  let bits = 0; for (let i = 0; i < Math.min(S.n, 30); i++) if (z(S.ta[i]) < z(S.tb[i])) bits |= 1 << i;
  return { S, bits, pts: Q.map(p => [p[0], p[1]]) };
}
const rot = (th, ph, ps) => { const [c, s, d, e, f, g] = [Math.cos(th), Math.sin(th), Math.cos(ph), Math.sin(ph), Math.cos(ps), Math.sin(ps)]; const a = [c, s, 0], b = [-s * e, c * e, d], n = [s * d, -c * d, e]; return [a.map((v, i) => f * v + g * b[i]), a.map((v, i) => -g * v + f * b[i]), n]; };
// The direction with the fewest crossings; among those, the one whose crossings are best spread out.
function bestView(P, tries = 240) {
  let best = null;
  for (let i = 0; i < tries; i++) {
    const z = (i + .5) / tries, r = rot(i * 2.399963, Math.asin(z), 0), v = view(P, r); let gap = 9;
    for (let a = 0; a < v.S.n; a++) for (let b = 0; b < a; b++) gap = Math.min(gap, Math.hypot(v.S.x[a] - v.S.x[b], v.S.y[a] - v.S.y[b]));
    if (!v.S.n) { gap = 0; v.pts.forEach((p, a) => { const q = v.pts[(a + 1) % v.pts.length]; gap += p[0] * q[1] - p[1] * q[0]; }); gap = Math.abs(gap); }
    if (!best || v.S.n < best.S.n || v.S.n === best.S.n && gap > best.gap) best = { ...v, gap, r };
  }
  return best;
}

class Rope {
  constructor(P, crossings = 6) {
    const N = this.N = P.length; this.x = new Float64Array(3 * N); let L = 0; const c = [0, 0, 0];
    P.forEach((p, i) => { p.forEach((v, k) => c[k] += v / N); L += Math.hypot(...p.map((v, k) => v - P[(i + 1) % N][k])); });
    this.edge = 2 * Math.PI / N; const s = 2 * Math.PI / L;                          // total length 2 pi: a free loop becomes a circle of radius 1
    P.forEach((p, i) => p.forEach((v, k) => this.x[3 * i + k] = (v - c[k]) * s));
    this.F = new Float64Array(3 * N); this.D = new Float64Array(3 * N); this.y = new Float64Array(3 * N); this.V = new Float64Array(3 * N);
    // Smoothing kernels: the long waves of the rope get most of each push, so a big loop swings
    // away in a few steps instead of slowly diffusing (the idea of Yu, Schumacher and Crane, 2021).
    // The first favours long waves most and untangles; the second gives small knots a chance to open up.
    this.gs = [2.5, 1.5].map(e => Float64Array.from({ length: N }, (_, d) => { let v = 0; for (let k = 1; k <= N / 2; k++) v += Math.cos(2 * Math.PI * k * d / N) / k ** e; return v * 2 / N; }));
    this.thick = .3 * 2 * Math.PI / (9 * Math.max(3, crossings) + 6);                // how close two pieces may comfortably lie
    this.limit = .85 * 2 * Math.PI / (11 * Math.max(3, crossings) + 2);              // a trefoil can swell more than a big tangle
    this.bends();
    this.pairs = []; this.steps = 0; this.speed = 1; this.old = null;
    this.E = this.force(); this.gap = this.clearance();
  }
  // How sharply the rope may bend: about as tightly as it is thick
  bends() {
    const R = Math.max(.65 * this.thick, 1.1 * this.edge); this.skip = Math.max(3, Math.ceil(2.6 * R / this.edge));
    this.chord = Array.from({ length: this.skip + 1 }, (_, d) => 2 * R * Math.sin(Math.min(Math.PI / 2, d * this.edge / (2 * R))));
  }
  // Every bead pushes every other away with a force that falls off as 1/r^4
  force() {
    const { N, x, F, edge } = this, w0 = 3 * edge ** 3; let E = 0; F.fill(0);
    for (let i = 0; i < N; i++) { const a = 3 * i, xi = x[a], yi = x[a + 1], zi = x[a + 2]; let fx = 0, fy = 0, fz = 0;
      for (let j = i + 2; j < N; j++) { if (!i && j === N - 1) continue; const b = 3 * j, dx = xi - x[b], dy = yi - x[b + 1], dz = zi - x[b + 2], q = 1 / (dx * dx + dy * dy + dz * dz), e = q * Math.sqrt(q), w = w0 * e * q; E += e; fx += w * dx; fy += w * dy; fz += w * dz; F[b] -= w * dx; F[b + 1] -= w * dy; F[b + 2] -= w * dz; }
      F[a] += fx; F[a + 1] += fy; F[a + 2] += fz; }
    if (this.E0 === undefined) { this.E0 = 0; for (let d = 2; d <= N - 2; d++) this.E0 += N / 2 / (2 * Math.sin(Math.PI * d / N) * edge / (2 * Math.sin(Math.PI / N))) ** 3; }
    return E / this.E0;                                                              // 1 for a round circle, more for anything else
  }
  // Smallest distance between two pieces of rope that aren't neighbours; also lists the close pairs
  clearance() {
    const { N, x, edge, thick } = this, r0 = thick * 1.3, skip = this.skip; let m = 4 * edge * edge, room = .04; this.pairs.length = 0;
    for (let i = 0; i < N; i++) for (let j = i + 2; j < N; j++) { if (!i && j === N - 1) continue;
      const a = 3 * i, b = 3 * j, r = (x[a] - x[b]) ** 2 + (x[a + 1] - x[b + 1]) ** 2 + (x[a + 2] - x[b + 2]) ** 2, lim = Math.max(Math.sqrt(m), r0) + 2.3 * edge;
      if (r < lim * lim) { const d = seg(x, a, 3 * ((i + 1) % N), b, 3 * ((j + 1) % N)); if (d < m) m = d; if (Math.min(j - i, N - j + i) > skip) { if (d < room) room = d; if (d < r0 * r0) { const s = near1, t = near2, e = Math.sqrt(d) || 1, a2 = 3 * ((i + 1) % N), b2 = 3 * ((j + 1) % N), v = k => (x[a + k] + s * (x[a2 + k] - x[a + k]) - x[b + k] - t * (x[b2 + k] - x[b + k])) / e; this.pairs.push([a, a2, b, b2, s, t, v(0), v(1), v(2), Math.min(thick, 1.6 * e)]); } } } }
    this.room = Math.sqrt(room);                                                     // the same, but not counting the inside of a bend
    return Math.sqrt(m);
  }
  // One move. Every point of the rope moves less than a quarter of the clearance, so two pieces
  // can close less than half of the gap between them: passing through is impossible, not just unlikely.
  step() {
    const calmPhase = this.steps > 700 && this.steps <= 1300 || this.steps > 1600, g = this.gs[+calmPhase]; if (g !== this.g) { this.g = g; this.a = 0; this.oldE = 0; }
    const { N, x, y, F, D, V, edge, thick, pairs, skip, chord } = this;
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { let v = 0; for (let j = 0; j < N; j++) { const d = i - j; v += g[d < 0 ? d + N : d] * F[3 * j + k]; } D[3 * i + k] = v; }
    if (!this.a) { let big = 0; for (let i = 0; i < 3 * N; i += 3) big = Math.max(big, Math.hypot(D[i], D[i + 1], D[i + 2])); this.a = this.a0 = edge / big; }
    // push plus momentum; no bead is pushed further than half a link
    const s0 = this.a; for (let i = 0; i < 3 * N; i += 3) { const f = s0 / (1 + s0 * Math.hypot(D[i], D[i + 1], D[i + 2]) / (.5 * edge)); for (let k = i; k < i + 3; k++) y[k] = x[k] + f * D[k] + .9 * V[k]; }
    // a little stiffness, so that it bends smoothly instead of crumpling from bead to bead
for (let r = 3; r <= 9; r += 3) { V.set(y); const M = 3 * N; for (let i = 0; i < M; i++) y[i] = V[i] - .05 * (V[(i + M - 2 * r) % M] - 4 * V[(i + M - r) % M] + 6 * V[i] - 4 * V[(i + r) % M] + V[(i + 2 * r) % M]); }
    for (let it = 0; it < 14; it++) {
      // keep the length: every link back to its own length
      for (let p = 0; p < 2; p++) for (let i = p; i < N; i += 2) { const a = 3 * i, b = 3 * ((i + 1) % N), dx = y[b] - y[a], dy = y[b + 1] - y[a + 1], dz = y[b + 2] - y[a + 2], r = Math.hypot(dx, dy, dz), f = (r - edge) / r / 2; y[a] += f * dx; y[a + 1] += f * dy; y[a + 2] += f * dz; y[b] -= f * dx; y[b + 1] -= f * dy; y[b + 2] -= f * dz; }
      // no sharp bends: beads d apart along the rope stay at least as far apart as on a small circle
      for (let d = 2; d <= skip; d++) { const c = chord[d]; for (let i = 0; i < N; i++) { const a = 3 * i, b = 3 * ((i + d) % N), dx = y[b] - y[a], dy = y[b + 1] - y[a + 1], dz = y[b + 2] - y[a + 2], r = Math.hypot(dx, dy, dz); if (r >= c || r < 1e-9) continue; const f = (r - c) / r * .25; y[a] += f * dx; y[a + 1] += f * dy; y[a + 2] += f * dz; y[b] -= f * dx; y[b + 1] -= f * dy; y[b + 2] -= f * dz; } }
      // keep the thickness: pieces that lie too close push off, along the line between them
      // (measured along the direction in which they lay apart before the move, so it can't flip over)
      for (const [a, a2, b, b2, s, t, nx, ny, nz, want] of pairs) {
        const d = (y[a] + s * (y[a2] - y[a]) - y[b] - t * (y[b2] - y[b])) * nx + (y[a + 1] + s * (y[a2 + 1] - y[a + 1]) - y[b + 1] - t * (y[b2 + 1] - y[b + 1])) * ny + (y[a + 2] + s * (y[a2 + 2] - y[a + 2]) - y[b + 2] - t * (y[b2 + 2] - y[b + 2])) * nz;
        if (d >= want) continue; const f = .3 * (want - d), p = (1 - s) * f, q = s * f, u = (1 - t) * f, v = t * f;
        y[a] += p * nx; y[a + 1] += p * ny; y[a + 2] += p * nz; y[a2] += q * nx; y[a2 + 1] += q * ny; y[a2 + 2] += q * nz; y[b] -= u * nx; y[b + 1] -= u * ny; y[b + 2] -= u * nz; y[b2] -= v * nx; y[b2 + 1] -= v * ny; y[b2 + 2] -= v * nz;
      }
    }
    // slide the beads along the rope until they are evenly spaced, and set the total length right
    const cum = this.cum || (this.cum = new Float64Array(N + 1)); for (let i = 0; i < N; i++) { const a = 3 * i, b = 3 * ((i + 1) % N); cum[i + 1] = cum[i] + Math.hypot(y[b] - y[a], y[b + 1] - y[a + 1], y[b + 2] - y[a + 2]); }
    const len = cum[N], big = N * edge / len; let shift = 0; V.set(y);
    for (let i = 0; i < N; i++) shift += (cum[i] - len * i / N) / N;                   // start where the least sliding is needed
    for (let i = 0, j = 0; i < N; i++) { let q = len * i / N + shift, w = 0; if (q < 0) { q += len; } else if (q >= len) q -= len; j = 0; let hi = N; while (hi - j > 1) { w = j + hi >> 1; if (cum[w] <= q) j = w; else hi = w; } const u = (q - cum[j]) / (cum[j + 1] - cum[j] || 1), a = 3 * j, b = 3 * ((j + 1) % N); for (let k = 0; k < 3; k++) y[3 * i + k] = (V[a + k] + u * (V[b + k] - V[a + k])) * big; }
    let m = 0; for (let i = 0; i < 3 * N; i += 3) m = Math.max(m, Math.hypot(y[i] - x[i], y[i + 1] - x[i + 1], y[i + 2] - x[i + 2]));
    const s = Math.min(1, .24 * this.gap / m); for (let i = 0; i < 3 * N; i++) y[i] = x[i] + s * (y[i] - x[i]);
    for (let i = 0; i < 3 * N; i++) V[i] = y[i] - x[i];
    this.x = y; this.y = x; this.steps++;
    const was = this.gap; this.gap = this.clearance();
    // If two pieces are jammed almost flat together, arithmetic itself could slip: take the move back and lose the swing.
    if (this.gap < .02 * edge && this.gap < was) { this.x = x; this.y = y; V.fill(0); this.gap = this.clearance(); this.a *= .7; }
    this.E = this.force();
    // every 20 steps, see how far the rope really got; if that didn't pay, take gentler steps
    if (this.steps % 20 === 0) {
      if (this.old) { let d = 0; for (let i = 0; i < 3 * N; i += 3) d = Math.max(d, Math.hypot(this.x[i] - this.old[i], this.x[i + 1] - this.old[i + 1], this.x[i + 2] - this.old[i + 2])); this.speed = d; this.calm = calmPhase && d < .03 && this.steps > 240 && Math.abs(this.E - this.oldE) < .0005 * this.E ? (this.calm || 0) + 1 : 0; }
      if (this.oldE) this.a = Math.min(Math.max(this.a * (this.E > this.oldE * 1.005 ? .6 : 1.2), this.a0 * (this.steps < 700 ? .3 : .02)), this.a0 * 30);
      // once the big swings are over, let the rope swell, which opens a knot that has pulled itself tight
      if (this.speed < .15 && this.steps > 100 && this.room > .85 * this.thick && this.thick * 1.07 < this.limit && this.steps < 1600) { this.thick *= 1.07; this.bends(); this.calm = 0; }
      this.old = this.x.slice(); this.oldE = this.E;
    }
  }
  // Give it a shake: a random swing in long, slow waves. The step limit still guards every point.
  shake() {
    const { N, V, edge } = this;
    for (let k = 1; k < 7; k++) for (let c = 0; c < 3; c++) { const p = (Math.random() - .5) * edge * 1.6, q = (Math.random() - .5) * edge * 1.6; for (let i = 0; i < N; i++) V[3 * i + c] += p * Math.cos(2 * Math.PI * k * i / N) + q * Math.sin(2 * Math.PI * k * i / N); }
    this.g = null; this.steps = 0; this.calm = 0; this.old = null;
  }
  points() { return Array.from({ length: this.N }, (_, i) => [this.x[3 * i], this.x[3 * i + 1], this.x[3 * i + 2]]); }
  get settled() { return this.calm >= 4; }
}
// squared distance between segments p1q1 and p2q2 (offsets into x); near1, near2 say where along them
let near1 = 0, near2 = 0;
function seg(x, p1, q1, p2, q2) {
  const d1x = x[q1] - x[p1], d1y = x[q1 + 1] - x[p1 + 1], d1z = x[q1 + 2] - x[p1 + 2], d2x = x[q2] - x[p2], d2y = x[q2 + 1] - x[p2 + 1], d2z = x[q2 + 2] - x[p2 + 2], rx = x[p1] - x[p2], ry = x[p1 + 1] - x[p2 + 1], rz = x[p1 + 2] - x[p2 + 2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  let s = den > 1e-14 ? cl((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); }
  near1 = s; near2 = t;
  return (rx + s * d1x - t * d2x) ** 2 + (ry + s * d1y - t * d2y) ** 2 + (rz + s * d1z - t * d2z) ** 2;
}
// A rope for a drawing: enough points and height that it surely shows the same knot, and the roomiest of a few tries
function fromDrawing(pts, S, bits, key, size) {
  let best = null;
  for (const N of [160, 200, 260, 340]) {
    if (N < 12 * S.n && N < 340) continue;
    for (const h of [.02, .035, .06]) {
      const P = lift(pts, S, bits, N, h * size), v = view(P); if (v.S.n !== S.n || S.n <= 24 && K.jones(v.S, v.bits) !== key) continue;
      const r = new Rope(P, S.n); if (!best || r.E < best.E) best = r;
    }
    if (best && best.gap > .1 * best.edge) return best;
  }
  return best;
}
const api = { lift, resample, view, bestView, rot, Rope, fromDrawing };
if (typeof module !== 'undefined') module.exports = api; else root.RopeLib = api;
})(typeof window !== 'undefined' ? window : globalThis);
