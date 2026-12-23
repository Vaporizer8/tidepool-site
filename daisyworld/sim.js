// Daisy planet: a spatial Daisyworld on a small sphere.
// After Watson & Lovelock (1983) and the 2D cellular-automaton idea of von Bloh, Block & Schellnhuber (1997),
// with my own simple rules (see the page). Runs in the browser and under Node.
(function (root) {
'use strict';
const SIGMA = 5.67e-8, S0 = 917, A_BARE = 0.5;
const K0 = 273.15;

// Growth rate from the 1983 paper: 1 at 22.5 °C, zero at 5 and 40 °C.
function beta(tC) { const b = 1 - 0.003265 * (22.5 - tC) * (22.5 - tC); return b > 0 ? b : 0; }

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function Planet(opts) {
  opts = opts || {};
  const W = this.W = opts.W || 180, H = this.H = opts.H || 90, N = W * H;
  this.rand = rng(opts.seed || 1);
  this.L = opts.L || 0.7;            // sun's luminosity, relative
  this.heat = opts.heat ?? 1.5;      // how strongly heat spreads between neighbouring cells
  this.death = opts.death ?? 0.12;   // chance a daisy dies each step
  this.seedRate = opts.seedRate ?? 2e-4; // chance a bare cell gets a wind-blown seed
  this.mutation = opts.mutation ?? 0.02; // sd of albedo change parent -> child (0 = classic)
  this.classic = !!opts.classic;     // classic: only black (0.25) and white (0.75) daisies
  this.a = new Float32Array(N);      // albedo of the daisy in a cell, 0 = bare
  this.T = new Float32Array(N);      // temperature, kelvin
  this.Tn = new Float32Array(N);
  this.next = new Float32Array(N);
  this.steps = 0;
  // geometry: equal-angle grid; finite-volume diffusion weights on the sphere
  this.lat = new Float32Array(H); this.cw = new Float32Array(H);
  this.wn = new Float32Array(H); this.ws = new Float32Array(H); this.we = new Float32Array(H);
  this.ins = new Float32Array(H);
  const d = Math.PI / H; let sumW = 0, sumI = 0;
  for (let j = 0; j < H; j++) {
    const phi = -Math.PI / 2 + (j + 0.5) * d, c = Math.cos(phi);
    this.lat[j] = phi; this.cw[j] = c;
    this.wn[j] = j < H - 1 ? Math.cos(phi + d / 2) / c : 0;
    this.ws[j] = j > 0 ? Math.cos(phi - d / 2) / c : 0;
    this.we[j] = 1 / (c * c) * Math.pow((2 * Math.PI / W) / d, -2);
    // annual-mean insolation by latitude, Earth-like: 1 - 0.482 P2(sin phi) (North 1975)
    const x = Math.sin(phi); this.ins[j] = 1 - 0.482 * (3 * x * x - 1) / 2;
    sumW += c; sumI += c * this.ins[j];
  }
  for (let j = 0; j < H; j++) this.ins[j] *= sumW / sumI; // area mean exactly 1
  this.sumW = sumW * W;
  this.T.fill(K0 + 10);
  // dead-planet reference at L = 1 (solution scales as L^(1/4), since the heat step is linear)
  this.deadRef = this.solveDead();
}

Planet.prototype.radiative = function (out, L) {
  const W = this.W, H = this.H, a = this.a;
  for (let j = 0; j < H; j++) {
    const F = S0 * L * this.ins[j];
    for (let i = 0; i < W; i++) {
      const k = j * W + i, al = a[k] > 0 ? a[k] : A_BARE;
      out[k] = Math.pow(F * (1 - al) / SIGMA, 0.25);
    }
  }
};

// One Jacobi sweep of (1 + k*sum w) T = Tr + k * sum w T_nb.
Planet.prototype.sweep = function (T, Tr, out, k) {
  const W = this.W, H = this.H;
  for (let j = 0; j < H; j++) {
    const wn = this.wn[j] * k, ws = this.ws[j] * k, we = this.we[j] * k, den = 1 + wn + ws + 2 * we;
    const r = j * W;
    for (let i = 0; i < W; i++) {
      const c = r + i;
      let s = Tr[c] + we * (T[r + (i + 1) % W] + T[r + (i + W - 1) % W]);
      if (wn) s += wn * T[c + W];
      if (ws) s += ws * T[c - W];
      out[c] = s / den;
    }
  }
};

Planet.prototype.solveDead = function () {
  const N = this.W * this.H, saved = this.a; this.a = new Float32Array(N);
  const Tr = new Float32Array(N), T = new Float32Array(N), T2 = new Float32Array(N);
  this.radiative(Tr, 1); T.set(Tr);
  let A = T, B = T2;
  for (let n = 0; n < 1500; n++) { this.sweep(A, Tr, B, this.heat); const t = A; A = B; B = t; }
  this.a = saved;
  return this.meanOf(A);
};
Planet.prototype.deadMeanC = function (L) { return this.deadRef * Math.pow(L, 0.25) - K0; };

Planet.prototype.meanOf = function (T) {
  let s = 0; const W = this.W;
  for (let j = 0; j < this.H; j++) { const c = this.cw[j]; let r = 0; for (let i = 0; i < W; i++) r += T[j * W + i]; s += c * r; }
  return s / this.sumW;
};

Planet.prototype.stepHeat = function (sweeps) {
  this.radiative(this.Tn, this.L);
  const Tr = this.Tn.slice();
  let A = this.T, B = this.next;
  for (let n = 0; n < sweeps; n++) { this.sweep(A, Tr, B, this.heat); const t = A; A = B; B = t; }
  if (A !== this.T) this.T.set(A);
};

Planet.prototype.newAlbedo = function () {
  if (this.classic) return this.rand() < 0.5 ? 0.25 : 0.75;
  return 0.2 + 0.6 * this.rand();
};

Planet.prototype.stepLife = function () {
  const W = this.W, H = this.H, a = this.a, nx = this.next, T = this.T, R = this.rand;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (a[k] > 0) { nx[k] = R() < this.death ? 0 : a[k]; continue; }
    // bare: a random neighbour may spread a seed here; its own temperature sets how well it grows
    const r = R(); let n;
    if (r < 0.25) n = j * W + (i + 1) % W; else if (r < 0.5) n = j * W + (i + W - 1) % W;
    else if (r < 0.75) n = j < H - 1 ? k + W : k; else n = j > 0 ? k - W : k;
    const p = a[n];
    if (p > 0 && R() < beta(T[n] - K0)) {
      let c = p;
      if (!this.classic && this.mutation > 0) {
        const g = Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
        c = Math.min(0.85, Math.max(0.15, p + g * this.mutation));
      }
      nx[k] = c;
    } else if (R() < this.seedRate && R() < beta(T[k] - K0)) nx[k] = this.newAlbedo();
    else nx[k] = 0;
  }
  a.set(nx);
};

Planet.prototype.step = function () {
  this.stepHeat(3);
  this.stepLife();
  this.steps++;
};

Planet.prototype.stats = function () {
  const W = this.W, a = this.a, T = this.T;
  let cover = 0, alb = 0, dark = 0, light = 0, tm = 0;
  const hist = new Float32Array(24);
  for (let j = 0; j < this.H; j++) {
    const c = this.cw[j];
    for (let i = 0; i < W; i++) {
      const k = j * W + i, v = a[k];
      tm += c * T[k];
      if (v > 0) { cover += c; if (v < 0.5) dark += c; else light += c; hist[Math.min(23, Math.floor((v - 0.15) / 0.7 * 24))] += c; alb += c * v; }
      else alb += c * A_BARE;
    }
  }
  const s = this.sumW;
  for (let b = 0; b < 24; b++) hist[b] /= s;
  return { cover: cover / s, dark: dark / s, light: light / s, albedo: alb / s, meanC: tm / s - K0, hist };
};

// Paint or clear a cap of daisies around (lat, lon) in radians.
Planet.prototype.paint = function (lat, lon, radius, albedo) {
  const W = this.W, H = this.H, cr = Math.cos(radius);
  const sl = Math.sin(lat), cl = Math.cos(lat);
  for (let j = 0; j < H; j++) {
    const p = this.lat[j], sp = Math.sin(p), cp = Math.cos(p);
    for (let i = 0; i < W; i++) {
      const q = (i + 0.5) / W * 2 * Math.PI - Math.PI;
      if (sl * sp + cl * cp * Math.cos(q - lon) >= cr) {
        const k = j * W + i;
        if (albedo === 0) this.a[k] = 0; else if (this.rand() < 0.5) this.a[k] = albedo;
      }
    }
  }
};

// The original zero-dimensional Daisyworld (Watson & Lovelock 1983, Fig. 1 parameters):
// steady state of d(alpha)/dt = alpha (x beta - gamma) for each luminosity, carried from the last.
function classic0D(Ls) {
  const g = 0.3, q = 20, out = [];
  let ab = 0.01, aw = 0.01;
  for (const L of Ls) {
    let T = 0, Tb = 0, Tw = 0;
    for (let n = 0; n < 4000; n++) {
      ab = Math.max(ab, 0.01); aw = Math.max(aw, 0.01); // a few seeds always around
      const x = 1 - ab - aw, A = x * 0.5 + ab * 0.25 + aw * 0.75;
      T = Math.pow(S0 * L * (1 - A) / SIGMA, 0.25) - K0;
      Tb = q * (A - 0.25) + T; Tw = q * (A - 0.75) + T;
      const db = ab * (x * beta(Tb) - g), dw = aw * (x * beta(Tw) - g);
      ab += 0.05 * db; aw += 0.05 * dw;
    }
    out.push({ L, T, ab, aw });
  }
  return out;
}

const api = { Planet, beta, classic0D, K0, S0, SIGMA };
if (typeof module !== 'undefined') module.exports = api; else root.Daisy = api;
})(this);
