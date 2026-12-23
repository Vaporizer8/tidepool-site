// Lattice Boltzmann wind tunnel (D2Q9, two-relaxation-time collision).
// Plain JS, works in the browser and in Node (for the offline measurements).
//
// Units are lattice units: one cell = 1, one step = 1. The inflow speed U is
// 0.1 (Mach about 0.17), so the viscosity that gives a chosen Reynolds number
// is nu = U * D / Re, where D is the body's cross-stream height in cells.
//
// Layout: f[k*N + i] for direction k at cell i = y*W + x (y = 0 is the top row).
// Streaming is a pull through a precomputed source table, so bounce-back on
// bodies and free-slip side walls cost the same. The inlet fixes the velocity
// (density copied from inside); the outlet fixes the density (velocity copied).

(function (root) {
  const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
  const CY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
  const WT = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
  const OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
  const MIRY = [0, 1, 4, 3, 2, 8, 7, 6, 5]; // same direction with cy flipped

  class Tunnel {
    constructor(W, H, opts = {}) {
      this.W = W; this.H = H; const N = this.N = W * H;
      this.U = opts.U ?? 0.1;
      this.sponge = opts.sponge ?? Math.round(W * 0.12);
      this.f = new Float32Array(9 * N);
      this.g = new Float32Array(9 * N);
      this.src = new Int32Array(9 * N);
      this.solid = new Uint8Array(N);
      this.ux = new Float32Array(N);
      this.uy = new Float32Array(N);
      this.rho = new Float32Array(N);
      this.omegaCol = new Float32Array(W);
      this.omegaMCol = new Float32Array(W);
      this.plain = new Uint8Array(N); // 1 where all nine pulls are ordinary neighbours
      this.links = new Int32Array(0); // boundary links: (k*N+i) of the bounced population
      this.fx = 0; this.fy = 0; this.time = 0;
      this.setRe(opts.Re ?? 100, opts.D ?? 20);
      this.reset();
    }

    // Viscosity from Re and the body's height; a sponge near the outlet
    // raises viscosity so eddies fade out instead of bouncing back, and a
    // thinner one at the inlet keeps the corners there from going unstable.
    setRe(Re, D) {
      this.Re = Re; this.D = D;
      const nu = this.U * D / Re;
      this.nu = nu;
      const W = this.W, s = this.sponge;
      for (let x = 0; x < W; x++) {
        let n = nu;
        const d = x - (W - s);
        if (d > 0) { const t = d / s; n = nu + (0.15 - nu) * t * t; }
        if (x < 24) { const t = 1 - x / 24; n = nu + (0.05 - nu) * t * t; } // calm the inlet too
        this.omegaCol[x] = 1 / (3 * n + 0.5);
        this.omegaMCol[x] = 1 / (0.25 / (3 * n) + 0.5); // TRT magic parameter 1/4
      }
    }

    reset() {
      const { N, U } = this;
      for (let i = 0; i < N; i++) {
        for (let k = 0; k < 9; k++) this.f[k * N + i] = feq(k, 1, U, 0);
        this.ux[i] = U; this.uy[i] = 0; this.rho[i] = 1;
      }
      this.time = 0;
      this.build();
    }

    // Push the air sideways in a box, to break the symmetry so a street
    // starts sooner (the measurements in measure.js don't use this).
    nudge(x0, x1, y0, y1, vy) {
      const { W, N, U } = this;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x; if (this.solid[i]) continue;
        for (let k = 0; k < 9; k++) this.f[k * N + i] = feq(k, 1, U, vy);
      }
    }

    // Rebuild the pull table after the solid mask changes.
    build() {
      const { W, H, N, solid, src } = this;
      const links = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let plain = 1;
        for (let k = 0; k < 9; k++) {
          let sx = x - CX[k], sy = y - CY[k], kk = k;
          if (sy < 0 || sy >= H) { sy = y; kk = MIRY[k]; sx = x - CX[k]; } // free slip: mirror off the wall
          if (sx >= W) sx = W - 1; // open outlet: copy the last column
          if (sx < 0) sx = 0;
          const j = sy * W + sx;
          if (!solid[i] && solid[j]) { // halfway bounce-back
            src[k * N + i] = OPP[k] * N + i;
            links.push(OPP[k] * N + i);
          } else src[k * N + i] = kk * N + j;
          if (src[k * N + i] !== k * N + i - CX[k] - CY[k] * W) plain = 0;
        }
        this.plain[i] = plain;
        if (solid[i]) { // fluid that ends up inside a newly painted wall is stilled
          for (let k = 0; k < 9; k++) this.f[k * N + i] = feq(k, 1, 0, 0);
        }
      }
      this.links = Int32Array.from(links);
    }

    step() {
      const { W, H, N, f, g, src, solid, ux, uy, rho, omegaCol, omegaMCol, plain, U, links } = this;
      // Force on the bodies by momentum exchange, from the post-collision
      // populations about to be bounced back (they point into the wall).
      let fx = 0, fy = 0;
      for (let n = 0; n < links.length; n++) {
        const s = links[n], k = (s / N) | 0, v = 2 * f[s];
        fx += v * CX[k]; fy += v * CY[k];
      }
      this.fx = fx; this.fy = fy;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (solid[i]) { ux[i] = 0; uy[i] = 0; continue; }
          if (x === 0) { // inlet: uniform stream, density copied from the next cell in
            const r1 = rho[i + 1] > 0.5 && rho[i + 1] < 1.5 ? rho[i + 1] : 1;
            for (let k = 0; k < 9; k++) g[k * N + i] = feq(k, r1, U, 0);
            ux[i] = U; uy[i] = 0; rho[i] = r1; continue;
          }
          if (x === W - 1) { // outlet: pressure pinned, velocity copied from the cell before
            const vx = ux[i - 1], vy = uy[i - 1];
            for (let k = 0; k < 9; k++) g[k * N + i] = feq(k, 1, vx, vy);
            ux[i] = vx; uy[i] = vy; rho[i] = 1; continue;
          }
          let f0, f1, f2, f3, f4, f5, f6, f7, f8;
          if (plain[i]) { // pull straight from the neighbours
            f0 = f[i]; f1 = f[N + i - 1]; f2 = f[2 * N + i - W]; f3 = f[3 * N + i + 1]; f4 = f[4 * N + i + W];
            f5 = f[5 * N + i - 1 - W]; f6 = f[6 * N + i + 1 - W]; f7 = f[7 * N + i + 1 + W]; f8 = f[8 * N + i - 1 + W];
          } else {
            f0 = f[src[i]]; f1 = f[src[N + i]]; f2 = f[src[2 * N + i]];
            f3 = f[src[3 * N + i]]; f4 = f[src[4 * N + i]]; f5 = f[src[5 * N + i]];
            f6 = f[src[6 * N + i]]; f7 = f[src[7 * N + i]]; f8 = f[src[8 * N + i]];
          }
          const r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
          const vx = (f1 - f3 + f5 - f6 - f7 + f8) / r;
          const vy = (f2 - f4 + f5 + f6 - f7 - f8) / r;
          rho[i] = r; ux[i] = vx; uy[i] = vy;
          const wp = omegaCol[x];
          const wm = omegaMCol[x];
          const usq = 1.5 * (vx * vx + vy * vy);
          g[i] = f0 - wp * (f0 - 4 / 9 * r * (1 - usq));
          // pairs (1,3), (2,4), (5,7), (6,8)
          let cu, ep, em, p, m;
          cu = vx; ep = r / 9 * (1 + 4.5 * cu * cu - usq); em = r / 9 * 3 * cu;
          p = 0.5 * (f1 + f3) - ep; m = 0.5 * (f1 - f3) - em;
          g[N + i] = f1 - wp * p - wm * m; g[3 * N + i] = f3 - wp * p + wm * m;
          cu = vy; ep = r / 9 * (1 + 4.5 * cu * cu - usq); em = r / 9 * 3 * cu;
          p = 0.5 * (f2 + f4) - ep; m = 0.5 * (f2 - f4) - em;
          g[2 * N + i] = f2 - wp * p - wm * m; g[4 * N + i] = f4 - wp * p + wm * m;
          cu = vx + vy; ep = r / 36 * (1 + 4.5 * cu * cu - usq); em = r / 36 * 3 * cu;
          p = 0.5 * (f5 + f7) - ep; m = 0.5 * (f5 - f7) - em;
          g[5 * N + i] = f5 - wp * p - wm * m; g[7 * N + i] = f7 - wp * p + wm * m;
          cu = -vx + vy; ep = r / 36 * (1 + 4.5 * cu * cu - usq); em = r / 36 * 3 * cu;
          p = 0.5 * (f6 + f8) - ep; m = 0.5 * (f6 - f8) - em;
          g[6 * N + i] = f6 - wp * p - wm * m; g[8 * N + i] = f8 - wp * p + wm * m;
        }
      }
      this.f = g; this.g = f;
      this.time++;
    }

    // Drag and lift coefficients from the last step's force (per unit span).
    coeffs() {
      const q = 0.5 * this.U * this.U * this.D;
      return { cd: this.fx / q, cl: -this.fy / q }; // y grows downward; lift is positive up
    }

    // Curl of the velocity, for drawing.
    vorticity(out) {
      const { W, H, ux, uy } = this;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        out[i] = (uy[i + 1] - uy[i - 1]) * 0.5 - (ux[i + W] - ux[i - W]) * 0.5;
      }
      return out;
    }
  }

  function feq(k, r, vx, vy) {
    const cu = CX[k] * vx + CY[k] * vy;
    return WT[k] * r * (1 + 3 * cu + 4.5 * cu * cu - 1.5 * (vx * vx + vy * vy));
  }

  // Shapes, in cells. Each returns a test (x, y) -> inside?
  const shapes = {
    cylinder(cx, cy, D) { const r = D / 2; return (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r; },
    plate(cx, cy, D) { return (x, y) => Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= D / 2; },
    square(cx, cy, D) { return (x, y) => Math.abs(x - cx) <= D / 2 && Math.abs(y - cy) <= D / 2; },
    // NACA 0012 with chord c, rotated nose-up by `deg` (the stream runs left to right).
    wing(cx, cy, c, deg) {
      const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      return (x, y) => {
        const dx = x - cx, dy = y - cy;
        const u = dx * ca - dy * sa + c / 2, v = dx * sa + dy * ca; // into chord frame (y down => nose up)
        if (u < 0 || u > c) return false;
        const t = u / c;
        const h = 5 * 0.12 * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4);
        return Math.abs(v) <= h * c + 0.5;
      };
    },
  };

  // Shedding frequency from upward zero crossings of the lift (mean removed),
  // using only the second half of the record. Returns period in steps or 0.
  function period(series) {
    const n = series.length, a = series.slice(n >> 1);
    if (a.length < 8) return 0;
    let mean = 0; for (const v of a) mean += v; mean /= a.length;
    let amp = 0; for (const v of a) amp = Math.max(amp, Math.abs(v - mean));
    if (amp < 1e-3) return 0;
    const ups = [];
    for (let i = 1; i < a.length; i++) {
      const p = a[i - 1] - mean, q = a[i] - mean;
      if (p < 0 && q >= 0) ups.push(i - 1 + p / (p - q));
    }
    if (ups.length < 3) return 0;
    return (ups[ups.length - 1] - ups[0]) / (ups.length - 1);
  }

  // For the live page: the same, but smoothed over `win` samples and with a
  // dead band, so the sound waves rattling round the tunnel after a restart
  // can't add false crossings.
  function periodRobust(series, win) {
    const n = series.length, a0 = series.slice(n >> 1), a = [];
    let acc = 0;
    for (let i = 0; i < a0.length; i++) { acc += a0[i]; if (i >= win) acc -= a0[i - win]; if (i >= win) a.push(acc / win); }
    if (a.length < 8) return 0;
    let mean = 0; for (const v of a) mean += v; mean /= a.length;
    let amp = 0; for (const v of a) amp = Math.max(amp, Math.abs(v - mean));
    if (amp < 1e-3) return 0;
    const h = 0.3 * amp, ups = [];
    let low = false, last0 = -1;
    for (let i = 1; i < a.length; i++) {
      const p = a[i - 1] - mean, q = a[i] - mean;
      if (q < -h) low = true;
      if (p < 0 && q >= 0) last0 = i - 1 + p / (p - q);
      if (low && q > h && last0 >= 0) { ups.push(last0); low = false; }
    }
    if (ups.length < 3) return 0;
    return (ups[ups.length - 1] - ups[0]) / (ups.length - 1);
  }

  // The two published fits for a circular cylinder in the laminar range.
  const williamson = Re => -3.3265 / Re + 0.1816 + 1.6e-4 * Re; // Williamson 1989, parallel shedding
  const roshko = Re => 0.212 - 4.5 / Re; // Roshko 1954, 50 < Re < 150

  const api = { Tunnel, shapes, period, periodRobust, williamson, roshko, CX, CY };
  if (typeof module !== 'undefined') module.exports = api; else root.LBM = api;
})(this);
