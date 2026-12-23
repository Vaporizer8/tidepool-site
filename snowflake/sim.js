// Gravner–Griffeath snow crystal model (Physica D 237, 2008), two-dimensional version.
// Every site of a hexagonal lattice holds four numbers:
//   a: 1 if the site is part of the crystal
//   b: boundary mass (a quasi-liquid film on the crystal's edge)
//   c: crystal mass (ice)
//   d: diffusive mass (water vapour)
// One step is: diffusion, freezing, attachment, melting, and optional noise.
// Sites are stored in axial coordinates (i, j) on an S x S array; the six neighbours of
// k = j*S + i are k±1, k±S, k+1-S and k-1+S. Only sites inside a hexagon of radius R are
// simulated; the ring just outside it is a vapour reservoir held at the current density ρ.
(function (root) {
  'use strict';

  function Crystal(R, params) {
    this.R = R;
    this.S = 2 * R + 5;
    const S = this.S, N = S * S;
    this.N = N;
    this.a = new Uint8Array(N);
    this.n = new Uint8Array(N);      // number of attached neighbours
    this.b = new Float32Array(N);
    this.c = new Float32Array(N);
    this.d = new Float32Array(N);
    this.d2 = new Float32Array(N);
    this.inside = new Uint8Array(N); // 1 inside the simulated hexagon, 2 on the reservoir ring
    this.dist = new Uint16Array(N);  // hex distance from the centre
    this.ctr = (R + 2) * S + (R + 2);
    this.nb = [1, -1, S, -S, 1 - S, S - 1];
    const cx = R + 2;
    const cells = [];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const q = i - cx, r = j - cx;
      const h = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      const k = j * S + i;
      this.dist[k] = Math.min(h, 65535);
      if (h <= R) { this.inside[k] = 1; cells.push(k); }
      else if (h === R + 1) this.inside[k] = 2;
    }
    // Cells sorted by distance from the centre, so a step only visits the disc that matters.
    cells.sort((x, y) => this.dist[x] - this.dist[y]);
    this.cells = Int32Array.from(cells);
    this.ringEnd = new Int32Array(R + 2); // ringEnd[h] = index in cells after the last cell at distance h
    for (let t = 0, h = 0; h <= R; h++) {
      while (t < cells.length && this.dist[cells[t]] <= h) t++;
      this.ringEnd[h] = t;
    }
    this.setParams(params);
    this.reset();
  }

  Crystal.prototype.setParams = function (p) {
    this.p = Object.assign({ rho: 0.5, beta: 1.4, alpha: 0.1, theta: 0.05, kappa: 0.01, mu: 0.01, gamma: 0.0001, sigma: 0 }, this.p || {}, p);
  };

  Crystal.prototype.reset = function (seed) {
    const { a, n, b, c, d, N, inside, ctr, nb } = this;
    a.fill(0); n.fill(0); b.fill(0); c.fill(0);
    const rho = this.p.rho;
    for (let k = 0; k < N; k++) d[k] = inside[k] ? rho : 0;
    this.t = 0;
    this.radius = 0;
    this.rand = mulberry32(seed || 1);
    this.attach(ctr);
    c[ctr] = 1; d[ctr] = 0;
    this.history = [{ t: 0, rho }];
  };

  Crystal.prototype.attach = function (k) {
    this.a[k] = 1;
    const nb = this.nb, n = this.n;
    for (let e = 0; e < 6; e++) n[k + nb[e]]++;
    const h = this.dist[k];
    if (h > this.radius) this.radius = h;
  };

  // Change the vapour density mid-growth by scaling the vapour everywhere, as in the paper's
  // "changing environment" runs (e.g. vapour dropping by 40% at a given time).
  Crystal.prototype.setRho = function (rho) {
    const old = this.p.rho;
    if (rho === old) return;
    const f = old > 0 ? rho / old : 0;
    const { d, cells } = this;
    for (let t = 0; t < cells.length; t++) d[cells[t]] *= f;
    if (old <= 0) for (let t = 0; t < cells.length; t++) if (!this.a[cells[t]] && !this.n[cells[t]]) d[cells[t]] = rho;
    this.p.rho = rho;
    this.history.push({ t: this.t, rho });
  };

  Crystal.prototype.done = function () { return this.radius >= this.R - 3; };

  Crystal.prototype.step = function () {
    const { a, n, b, c, d, d2, nb, cells, inside, R } = this;
    const { rho, beta, alpha, theta, kappa, mu, gamma, sigma } = this.p;
    const n0 = nb[0], n1 = nb[1], n2 = nb[2], n3 = nb[3], n4 = nb[4], n5 = nb[5];
    // Vapour far from the crystal is still uniform at ρ, so only the disc out to a margin
    // past the crystal needs diffusing. The margin grows like the diffusion front, √t.
    const reach = Math.min(R, this.radius + 8 + Math.ceil(2.5 * Math.sqrt(this.t + 1)));
    const end = this.ringEnd[reach];
    // Reservoir ring at the edge of the simulated disc.
    if (reach === R) {
      // nothing: cells with inside===2 already hold ρ (refreshed below)
    }
    // 1. Diffusion: average over the site and its six neighbours; crystal neighbours reflect.
    for (let t = 0; t < end; t++) {
      const k = cells[t];
      if (a[k]) { d2[k] = 0; continue; }
      const dk = d[k];
      if (n[k] === 0) {
        d2[k] = (dk + d[k + n0] + d[k + n1] + d[k + n2] + d[k + n3] + d[k + n4] + d[k + n5]) * (1 / 7);
      } else {
        let s = dk;
        for (let e = 0; e < 6; e++) { const m = k + nb[e]; s += a[m] ? dk : d[m]; }
        d2[k] = s * (1 / 7);
      }
    }
    for (let t = 0; t < end; t++) { const k = cells[t]; d[k] = d2[k]; }
    // Cells just beyond the diffused disc are untouched vapour; at the outer edge, the reservoir.
    if (reach === R) this.refreshRing(rho);

    // 2. Freezing: at boundary sites a fraction κ of the vapour becomes ice, the rest boundary mass.
    const bEnd = this.ringEnd[Math.min(R, this.radius + 1)];
    for (let t = 0; t < bEnd; t++) {
      const k = cells[t];
      if (a[k] || n[k] === 0) continue;
      const dk = d[k];
      b[k] += (1 - kappa) * dk;
      c[k] += kappa * dk;
      d[k] = 0;
    }

    // 3. Attachment, decided for all sites first and then applied.
    const fresh = this._fresh || (this._fresh = new Int32Array(this.N));
    let nf = 0;
    for (let t = 0; t < bEnd; t++) {
      const k = cells[t];
      if (a[k]) continue;
      const m = n[k];
      if (m === 0) continue;
      let go = false;
      if (m <= 2) go = b[k] >= beta;
      else if (m === 3) {
        if (b[k] >= 1) go = true;
        else if (b[k] >= alpha) {
          const s = d[k] + d[k + n0] + d[k + n1] + d[k + n2] + d[k + n3] + d[k + n4] + d[k + n5];
          go = s < theta;
        }
      } else go = true;
      if (go) fresh[nf++] = k;
    }
    for (let q = 0; q < nf; q++) {
      const k = fresh[q];
      c[k] += b[k]; b[k] = 0; d[k] = 0;
      this.attach(k);
    }

    // 4. Melting: boundary mass and a little crystal mass at the boundary go back to vapour.
    const mEnd = this.ringEnd[Math.min(R, this.radius + 1)];
    for (let t = 0; t < mEnd; t++) {
      const k = cells[t];
      if (a[k] || n[k] === 0) continue;
      const bk = b[k], ck = c[k];
      d[k] += mu * bk + gamma * ck;
      b[k] = bk - mu * bk;
      c[k] = ck - gamma * ck;
    }

    // 5. Noise (optional): each vapour value is nudged up or down by a factor 1 ± σ.
    if (sigma > 0) {
      const rnd = this.rand;
      for (let t = 0; t < end; t++) {
        const k = cells[t];
        if (a[k]) continue;
        d[k] *= rnd() < 0.5 ? 1 + sigma : 1 - sigma;
      }
    }
    this.t++;
  };

  Crystal.prototype.refreshRing = function (rho) {
    const { inside, d, N } = this;
    if (!this.ring) { const r = []; for (let k = 0; k < N; k++) if (inside[k] === 2) r.push(k); this.ring = Int32Array.from(r); }
    const ring = this.ring;
    for (let q = 0; q < ring.length; q++) d[ring[q]] = rho;
  };

  // Total mass (b + c + d) inside the disc, for checking that a step conserves it.
  Crystal.prototype.mass = function () {
    let s = 0; const { b, c, d, cells } = this;
    for (let t = 0; t < cells.length; t++) { const k = cells[t]; s += b[k] + c[k] + d[k]; }
    return s;
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const api = { Crystal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Snow = api;
})(this);
