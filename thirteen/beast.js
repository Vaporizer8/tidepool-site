// The Jansen leg, a body standing on several of them, and a wind to push it.
// No DOM in here, so it also runs in Node (see tools/check.js).
// Units: Jansen's own (his crank is 15). y points up. The crank axle is the origin.
(function (root) {
'use strict';
const TAU = Math.PI * 2;
const NAMES = ['a','b','c','d','e','f','g','h','i','j','k','l','m'];
const HOLY = [38, 41.5, 39.3, 40.1, 55.8, 39.4, 36.7, 65.7, 49, 50, 61.9, 7.8, 15];

// Where two rods of length r1 and r2, pinned at 1 and 2, meet: on the left of the line 1→2 for
// side = 1, on the right for −1. Writes into out[o], out[o+1]; false when they can't reach.
function meet(out, o, x1, y1, r1, x2, y2, r2, side) {
  const dx = x2 - x1, dy = y2 - y1, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
  if (d < 1e-9) return false;
  const p = (r1 * r1 - r2 * r2 + d2) / (2 * d), q2 = r1 * r1 - p * p;
  if (q2 < 0) return false;
  const q = side * Math.sqrt(q2);
  out[o] = x1 + (dx * p - dy * q) / d;
  out[o + 1] = y1 + (dy * p + dx * q) / d;
  return true;
}

// Joints of the left leg at crank angle t, as x,y pairs:
// 0 fixed pivot, 1 crank pin, 2 top of the upper triangle, 3 its outer corner, 4 lower pin,
// 5 knee (outer corner of the lower triangle), 6 foot. Returns the number of the joint that can't
// be built, or 0 when the leg closes.
function leg(n, t, out) {
  const [a, b, c, d, e, f, g, h, i, j, k, l, m] = n;
  out[0] = -a; out[1] = -l;
  out[2] = m * Math.cos(t); out[3] = m * Math.sin(t);
  if (!meet(out, 4, -a, -l, b, out[2], out[3], j, 1)) return 2;
  if (!meet(out, 6, -a, -l, d, out[4], out[5], e, 1)) return 3;
  if (!meet(out, 8, -a, -l, c, out[2], out[3], k, -1)) return 4;
  if (!meet(out, 10, out[6], out[7], f, out[8], out[9], g, -1)) return 5;
  if (!meet(out, 12, out[8], out[9], i, out[10], out[11], h, 1)) return 6;
  return 0;
}

// The whole path of the joints over N crank angles, or null if the leg jams somewhere.
function trace(n, N) {
  const J = new Float64Array(N * 14), o = new Float64Array(14);
  for (let s = 0; s < N; s++) {
    if (leg(n, s * TAU / N, o)) return null;
    J.set(o, s * 14);
  }
  return J;
}

// A body on `pairs` leg pairs, their cranks spread evenly round the turn. A pair is a leg and its
// mirror image on the same crank pin. For each crank angle: which two points carry the weight, how
// high the middle of the body is, how it tips, and how far a step of the crank moves it.
// com = height of the centre of mass above the axle.
function gait(n, pairs, N, com) {
  N -= N % (2 * pairs);
  const J = trace(n, N);
  if (!J) return null;
  com = com || 0;
  const H = new Float64Array(N), tilt = new Float64Array(N), dx = new Float64Array(N), slip = new Float64Array(N), share = new Float64Array(N);
  const A = new Int32Array(N), B = new Int32Array(N);
  const P = pairs * 4, px = new Float64Array(P), py = new Float64Array(P);
  // point p at step s: pair, side and joint (foot or knee) are coded in p
  const at = (p, s) => {
    const side = p >> 1 & 1, u = (s + (p >> 2) * N / pairs) % N, q = side ? (N + N / 2 - u) % N : u, o = q * 14 + (p & 1 ? 10 : 12);
    return [side ? -J[o] : J[o], J[o + 1]];
  };
  let fallen = false;
  for (let s = 0; s < N; s++) {
    for (let p = 0; p < P; p++) { const v = at(p, s); px[p] = v[0]; py[p] = v[1]; }
    // Set it down upright on its lowest point, then let it tip toward its centre of mass, from point
    // to point, until the centre of mass is over the edge it rests on.
    let i = 0, j = -1, u = 0, L = 1, cx = 1, cy = 0;
    for (let p = 1; p < P; p++) if (py[p] < py[i]) i = p;
    const dir = px[i] <= 0 ? 1 : -1;
    for (let hops = 0; hops < P; hops++) {
      let slope = Infinity; j = -1;
      for (let p = 0; p < P; p++) {
        const ex = (px[p] - px[i]) * dir; if (ex < 1e-6) continue;
        const v = (py[p] - py[i]) / ex; if (v < slope) { slope = v; j = p; }
      }
      if (j < 0) return null;
      const ex = px[j] - px[i], ey = py[j] - py[i]; L = Math.hypot(ex, ey); cx = ex / L; cy = ey / L;
      u = -px[i] * cx + (com - py[i]) * cy;
      if (u <= L) break;
      i = j; j = -1;
    }
    if (j < 0) return null;
    // left-hand point first
    let bi = i, bj = j, sh = u / L;
    if (dir < 0) { bi = j; bj = i; sh = 1 - sh; cx = -cx; cy = -cy; }
    const bt = Math.atan2(cy, cx);
    A[s] = bi; B[s] = bj; share[s] = sh; tilt[s] = -bt;
    H[s] = (com - py[bi]) * cx + px[bi] * cy;
    if (Math.abs(bt) > 0.35) fallen = true;
  }
  // travel: the more heavily loaded foot holds, the other one drags
  const step = TAU / N;
  const ground = (p, s, r) => { const v = at(p, s), c = Math.cos(tilt[r]), z = Math.sin(tilt[r]); return v[0] * c - (v[1] - com) * z; };
  for (let s = 0; s < N; s++) {
    const r = (s + 1) % N, w = (s + N - 1) % N;
    const va = -(ground(A[s], r, r) - ground(A[s], w, w)) / (2 * step), vb = -(ground(B[s], r, r) - ground(B[s], w, w)) / (2 * step);
    const k = Math.min(1, Math.max(0, (share[s] - 0.4) / 0.2));   // hand-over around equal loads
    dx[s] = va * (1 - k) + vb * k;
    slip[s] = (1 - share[s]) * Math.abs(va - dx[s]) + share[s] * Math.abs(vb - dx[s]);
  }
  return { N, J, H, tilt, dx, slip, share, A, B, fallen, pairs, at };
}

// What a gait costs. push = the steady sideways push, as a share of the weight, that gets the beast
// over its worst moment (climbing plus dragging feet, mu = foot friction); lift = how high the foot
// swings; bob = how much the body rises and falls; stride = distance per turn of the crank.
function measure(n, g, mu) {
  const { N, H, dx, slip, J, tilt } = g, st = TAU / N;
  let hi = -Infinity, lo = Infinity, sum = 0, sl = 0, fh = -Infinity, fl = Infinity, tl = 0;
  for (let s = 0; s < N; s++) {
    hi = Math.max(hi, H[s]); lo = Math.min(lo, H[s]); sum += dx[s]; sl += slip[s]; tl = Math.max(tl, Math.abs(tilt[s]));
    const y = J[s * 14 + 13]; fh = Math.max(fh, y); fl = Math.min(fl, y);
  }
  const way = Math.sign(sum) || 1;
  let push = 0;
  for (let s = 0; s < N; s++) {
    const v = dx[s] * way, dh = Math.max(0, Math.abs(H[(s + 1) % N] - H[(s + N - 1) % N]) / (2 * st)) + mu * slip[s];
    push = Math.max(push, v > 0.5 ? dh / v : 9);
  }
  return { push, bob: hi - lo, high: (hi + lo) / 2, stride: Math.abs(sum) * st, drag: sl * st, lift: fh - fl, tilt: tl, way };
}

// ---- the wind ----
// One degree of freedom: the crank. The wind pushes a sail, the body climbs its small hills, feet
// drag, joints rub. Mass, sail and rubbing are my own round numbers, not Jansen's.
const U = 0.015, G = 9.81;             // metres per unit (hip about 1.4 m up)
const BODY = { mass: 60, sail: 4, cd: 1.2, mu: 0.5, dry: 0.03, damp: 100 };
const drag = (w, v) => 0.5 * 1.2 * BODY.cd * BODY.sail * (w - v) * Math.abs(w - v);
class Walker {
  constructor(n, pairs) { this.th = 0; this.om = 0; this.x = 0; this.set(n, pairs); }
  set(n, pairs) {
    this.n = n; this.g = gait(n, pairs, 720, 0);
    this.m = this.g && measure(n, this.g, BODY.mu);
    this.ok = !!this.g && !this.g.fallen;
    if (!this.g) this.om = 0;
  }
  // th runs so that the beast always walks to the right, whichever way its crank must turn
  look(arr, th) {
    const N = this.g.N; let q = (th * this.m.way / TAU * N) % N; if (q < 0) q += N;
    const i = Math.floor(q) % N, f = q - Math.floor(q); return arr[i] + (arr[(i + 1) % N] - arr[i]) * f;
  }
  step(w, dt) {
    if (!this.ok) return;
    const { mass, mu, dry, damp } = BODY, way = this.m.way, e = TAU / this.g.N;
    const vx = Math.max(-100, Math.min(100, this.look(this.g.dx, this.th) * way)) * U;
    const vy = (this.look(this.g.H, this.th + e) - this.look(this.g.H, this.th - e)) / (2 * e) * U;
    const v = vx * this.om, I = mass * (vx * vx + vy * vy + 0.02);
    const drive = drag(w, v) * vx - mass * G * vy - damp * v * vx;
    const rub = mass * G * (mu * this.look(this.g.slip, this.th) * U + dry * Math.abs(vx)) + 0.3;
    // dry friction can stop the crank but never turn it
    let om = this.om + drive / I * dt; const brake = rub / I * dt;
    om = Math.abs(om) <= brake ? 0 : om - Math.sign(om) * brake;
    this.om = Math.max(-8, Math.min(8, om));
    this.th += this.om * dt; this.x += vx * this.om * dt / U;
  }
  // steady wind that beats the worst moment from a standstill, m/s
  startWind() { return this.ok && this.m.push < 5 ? Math.sqrt((this.m.push + BODY.dry) * BODY.mass * G / (0.5 * 1.2 * BODY.cd * BODY.sail)) : Infinity; }
}

// ---- breeding legs ----
// Lower is better: the push needed at the worst moment, plus fines for a foot that lifts less than a
// fifth of the leg's height, a stride shorter than 1.2 heights, or a body that rocks.
function fitness(n, N) {
  const g = gait(n, 3, N, 0);
  if (!g || g.fallen) return null;
  const m = measure(n, g, BODY.mu), J = g.J, floor = -m.high * 0.9;
  for (let s = 0; s < g.N; s++) {
    if (g.A[s] & 1 || g.B[s] & 1) return null;                        // walking on its knees
    for (const o of [1, 5, 7, 9]) if (J[s * 14 + o] < floor) return null;   // joints in the sand
  }
  m.score = m.push + 3 * Math.max(0, 0.2 - m.lift / m.high) + Math.max(0, 1.2 - m.stride / m.high) + 3 * Math.max(0, m.tilt - 0.02);
  return m;
}
const GRID = [66, 78, 54, 90, 60, 102, 72];   // a different set of crank angles every generation, so
                                              // that no leg can hide a lurch between two of them
class Herd {
  constructor(seed, size, keep) {
    let a = seed | 0;
    this.r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.size = size || 1500; this.keep = keep || 100; this.gen = 0; this.best = []; this.next = []; this.made = 0; this.log = []; this.alive = 0;
  }
  // make and test one leg; true when that finished a generation
  one() {
    const r = this.r, N = GRID[this.gen % GRID.length]; let n;
    if (this.gen === 0) n = HOLY.map(() => 5 + 75 * r());
    else if (this.made < this.best.length) n = this.best[this.made].n;
    else {
      const pick = () => this.best[r() * this.best.length | 0].n, p = pick(), q = pick(), s = 0.002 + 0.08 * Math.pow(0.94, this.gen);
      n = p.map((v, k) => { let x = r() < 0.5 ? v : q[k]; if (r() < 0.5) x *= 1 + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); return Math.min(80, Math.max(3, x)); });
    }
    const m = fitness(n, N);
    if (m) this.next.push({ n, m });
    if (++this.made < this.size) return false;
    if (this.gen === 0) this.alive = this.next.length;
    this.next.sort((x, y) => x.m.score - y.m.score);
    this.best = this.next.slice(0, this.keep); this.next = []; this.made = 0;
    if (this.best.length) this.log.push(this.best[0].m.score);
    this.gen++;
    return true;
  }
}

// The rod that would jam the leg after the smallest change of length: [rod, percent], alone.
function tightest(n) {
  let best = [0, 100];
  for (let i = 0; i < 13; i++) for (const dir of [1, -1]) {
    const bad = q => { const c = n.slice(); c[i] *= 1 + dir * q / 100; return !trace(c, 720); };
    if (!bad(Math.min(best[1] < 100 ? best[1] : 40, 99))) continue;
    let lo = 0, hi = Math.min(best[1], 40);
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (bad(mid)) hi = mid; else lo = mid; }
    if (lo < Math.abs(best[1])) best = [i, lo, dir];
  }
  return best;
}

root.Beast = { tightest, U, BODY, Walker, fitness, Herd, measure, TAU, NAMES, HOLY, leg, trace, gait };
if (typeof module !== 'undefined') module.exports = root.Beast;
})(typeof window !== 'undefined' ? window : globalThis);
