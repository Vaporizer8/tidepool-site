// Slow water: a block of land, lifted from below and carved by its own rivers.
// Runs in the page and in Node (measure.js).
//   dh/dt = uplift − K · hardness · Q^m · slope       (stream power law, n = 1, m = 1/2)
// Q is runoff gathered from everything upstream. Solved implicitly from the sea upward
// (Braun & Willett 2013), in the order a priority flood (Barnes et al. 2014) visits the cells,
// so lakes get a level and an outlet for free.
(function (root) {
'use strict';
const M = 0.5, K0 = 5e-6;            // K0 in 1/yr for runoff in m²·(rain ÷ average rain)
const TALUS = 0.7;                   // steepest slope that stands (35°)
const DX8 = [1, 1, 0, -1, -1, -1, 0, 1], DY8 = [0, 1, 1, 1, 0, -1, -1, -1];

function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Land {
  // w × d cells of `cell` metres. Rows 0 and d−1 are coast; the left and right sides are cuts through the block.
  constructor(w = 240, d = 180, o = {}) {
    this.w = w; this.d = d; this.cell = o.cell || 200; const n = this.n = w * d;
    this.h = new Float32Array(n);      // surface height, m
    this.up = new Float32Array(n);     // how far the rock under each cell has been lifted, m
    this.water = new Float32Array(n);  // level after filling hollows: h, or the lake or sea surface
    this.rec = new Int32Array(n);      // the cell this one drains to
    this.dist = new Float32Array(n);
    this.q = new Float64Array(n);      // runoff, m² of average rain
    this.area = new Float64Array(n);   // plain upstream area, m²
    this.rain = new Float32Array(n).fill(1);
    this.wear = new Float32Array(n);   // how fast each cell is wearing down now, m/yr
    this.order = new Int32Array(n); this.seen = new Uint8Array(n);
    this.heapK = new Float64Array(n + 1); this.heapV = new Int32Array(n + 1);
    this.uplift = 1e-3; this.wet = 1; this.wind = 'even'; this.sea = 0; this.rock = 'one';
    this.reset(o.seed || 1);
  }
  reset(seed = this.seed) {
    this.seed = seed; this.t = 0; const r = rng(seed), { w, d, n } = this;
    // a low, bumpy plain, a few metres above the sea
    const gx = 9, gy = 7, lat = Array.from({ length: gx * gy }, r);
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const u = x / w * (gx - 1), v = y / d * (gy - 1), i = u | 0, j = v | 0, a = u - i, b = v - j;
      const s = (1 - b) * ((1 - a) * lat[j * gx + i] + a * lat[j * gx + i + 1]) + b * ((1 - a) * lat[(j + 1) * gx + i] + a * lat[(j + 1) * gx + i + 1]);
      this.h[y * w + x] = this.sea + 4 + 14 * s + 5 * r();
    }
    this.up.fill(0); this.wear.fill(0); this.wornRate = 0;
    this.route();
  }
  // ---- rock: which bed is at depth z under a cell, and how easily it wears ----
  bedAt(x, y, z) {
    if (this.rock === 'one') return 0;
    if (this.rock === 'core') {
      const a = (x / this.w - 0.5) / 0.2, b = (y / this.d - 0.42) / 0.2;
      return a * a + b * b < 1 ? 5 : 0;
    }
    let s = z;
    const X = x * this.cell, Y = y * this.cell;
    if (this.rock === 'tilt') s = z - Y * 0.12;
    else if (this.rock === 'fold') s = z + 1000 * Math.sin((X * 0.93 + Y * 0.36) / 14000 * 2 * Math.PI) + X * 0.035 - Y * 0.05;
    const p = this.rock === 'fold' ? 2600 : 900;
    s = ((s % p) + p) % p / p;
    return s < 0.2 ? 4 : s < 0.45 ? 1 : s < 0.6 ? 2 : s < 0.8 ? 1 : 3;
  }
  soft(i) { return Land.BEDS[this.bedAt(i % this.w, (i / this.w) | 0, this.h[i] - this.up[i])].k; }

  // ---- rain: even, or carried in by a wind that loses water as it climbs ----
  makeRain() {
    const { w, d, rain, water, cell } = this;
    if (this.wind === 'even') { rain.fill(this.wet); return; }
    const from0 = this.wind === 'back', L = 60000;
    let tot = 0;
    if (!this.vap) { this.vap = new Float32Array(w); this.tmp = new Float32Array(w); }
    const vap = this.vap.fill(1), tmp = this.tmp;
    for (let s = 0; s < d; s++) {
      const y = from0 ? s : d - 1 - s, yp = from0 ? Math.max(0, y - 3) : Math.min(d - 1, y + 3);
      for (let x = 0; x < w; x++) {
        let a = 0, b = 0;           // smooth over a few cells: air doesn't feel every gully
        for (let k = -4; k <= 4; k += 2) { const xx = Math.min(w - 1, Math.max(0, x + k)); a += water[y * w + xx]; b += water[yp * w + xx]; }
        const climb = Math.max(0, (a - b) / 5 / (3 * cell));
        const f = Math.min(0.2, cell / L * (1 + 40 * climb)), p = vap[x] * f;
        vap[x] -= p; rain[y * w + x] = p; tot += p;
      }
      // the wind mixes sideways
      for (let x = 0; x < w; x++) tmp[x] = 0.5 * vap[x] + 0.25 * (vap[x ? x - 1 : 0] + vap[x < w - 1 ? x + 1 : x]);
      vap.set(tmp);
    }
    // same total rain as an even sky, only shared out differently
    const c = this.wet * this.n / tot; for (let i = 0; i < this.n; i++) rain[i] *= c;
  }

  // ---- where does the water go? ----
  route() {
    const { w, d, n, h, water, rec, dist, order, seen, heapK, heapV, sea, cell } = this;
    seen.fill(0); let size = 0, cnt = 0;
    const push = (k, v) => { let i = ++size; while (i > 1) { const p = i >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; };
    const pop = () => { const v = heapV[1], k = heapK[size], u = heapV[size--]; let i = 1;
      for (;;) { let c = i * 2; if (c > size) break; if (c < size && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; }
      heapK[i] = k; heapV[i] = u; return v; };
    for (let x = 0; x < w; x++) for (const i of [x, (d - 1) * w + x]) { h[i] = sea; water[i] = sea; rec[i] = i; dist[i] = cell; seen[i] = 1; push(sea, i); }
    const diag = cell * Math.SQRT2;
    while (size) {
      const i = pop(); order[cnt++] = i; const x = i % w, y = (i / w) | 0, wi = water[i];
      // cells on dry land drain down the steepest way; cells under a lake keep the way the flood came in
      if (rec[i] !== i && h[i] >= wi) {
        let best = 0, bj = rec[i], bd = dist[i];
        for (let k = 0; k < 8; k++) { const X = x + DX8[k], Y = y + DY8[k]; if (X < 0 || X >= w || Y < 0 || Y >= d) continue;
          const j = Y * w + X; if (seen[j] !== 2) continue; const l = k & 1 ? diag : cell, s = (wi - water[j]) / l; if (s > best) { best = s; bj = j; bd = l; } }
        rec[i] = bj; dist[i] = bd;
      }
      seen[i] = 2;
      for (let k = 0; k < 8; k++) { const X = x + DX8[k], Y = y + DY8[k]; if (X < 0 || X >= w || Y < 0 || Y >= d) continue;
        const j = Y * w + X; if (seen[j]) continue; seen[j] = 1; rec[j] = i; dist[j] = k & 1 ? diag : cell; water[j] = Math.max(h[j], wi); push(water[j], j); }
    }
    this.makeRain();
    const { q, area, rain } = this, c2 = cell * cell;
    for (let i = 0; i < n; i++) { area[i] = c2; q[i] = c2 * rain[i]; }
    for (let k = n - 1; k >= 0; k--) { const i = order[k], r = rec[i]; if (r !== i) { q[r] += q[i]; area[r] += area[i]; } }
  }

  // ---- one step of dt years ----
  step(dt = 10000) {
    const { n, h, up, water, rec, dist, order, q, sea, wear } = this, lift = this.uplift * dt;
    let worn = 0, land = 0;
    for (let k = 0; k < n; k++) {
      const i = order[k], r = rec[i];
      wear[i] = 0;
      if (r === i) { h[i] = sea; up[i] += lift; wear[i] = this.uplift; continue; }     // the coast stays at the sea
      const h0 = h[i] + lift, soft = this.soft(i); up[i] += lift;
      let v = h0;
      if (h[i] >= water[i] - 1e-3 && h0 > sea) {               // not under a lake or the sea
        const base = Math.max(h[r], sea);
        if (h0 > base) {
          const f = K0 * soft * Math.sqrt(q[i]) * dt / dist[i];
          v = (h0 + f * base) / (1 + f);
          const cap = base + TALUS * dist[i]; if (v > cap) v = cap;
        }
        worn += h0 - v; land++; wear[i] = (h0 - v) / dt;
      }
      h[i] = v;
    }
    this.t += dt;
    this.wornRate = land ? worn / land / dt : 0;               // m/yr, averaged over dry land
    this.route();
  }

  // Push the ground up (or down) in a soft-edged circle. The rock moves with it.
  push(cx, cy, radius, dz) {
    const { w, d, h, up } = this;
    for (let y = Math.max(1, Math.floor(cy - radius)); y <= Math.min(d - 2, cy + radius); y++) for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(w - 1, cx + radius); x++) {
      const r2 = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius); if (r2 >= 1) continue;
      const i = y * w + x, a = dz * (1 - r2) ** 2; h[i] += a; up[i] += a;
    }
  }

  // ---- reading the land ----
  // From a cell: down to the sea, and up the biggest branch to the divide.
  river(i) {
    const { rec, q, w, d } = this, down = [i]; let j = i;
    while (rec[j] !== j) { j = rec[j]; down.push(j); }
    const path = down.reverse(); j = i;
    for (;;) { const x = j % w, y = (j / w) | 0; let b = -1, bq = 0;
      for (let k = 0; k < 8; k++) { const X = x + DX8[k], Y = y + DY8[k]; if (X < 0 || X >= w || Y < 0 || Y >= d) continue; const m = Y * w + X; if (rec[m] === j && m !== j && q[m] > bq) { bq = q[m]; b = m; } }
      if (b < 0) break; path.push(b); j = b; }
    return path;                      // from the mouth to the source
  }
  // The profile this river is heading for: every reach just steep enough to wear down as fast as it rises.
  goal(path) {
    const out = new Float32Array(path.length); out[0] = this.sea;
    for (let k = 1; k < path.length; k++) { const i = path[k], s = Math.min(TALUS, this.uplift / (K0 * this.soft(i) * Math.sqrt(this.q[i]))); out[k] = out[k - 1] + s * this.dist[i]; }
    return out;
  }
  biggestMouth() { let b = 0, m = 0; for (let x = 0; x < this.w; x++) for (const i of [x, (this.d - 1) * this.w + x]) if (this.area[i] > m) { m = this.area[i]; b = i; } return b; }
  // Which coast each cell drains to (0 back, 1 front).
  sides() { const s = new Uint8Array(this.n); for (let k = 0; k < this.n; k++) { const i = this.order[k], r = this.rec[i]; s[i] = r === i ? (i >= this.w ? 1 : 0) : s[r]; } return s; }
  stats() { let m = -1e9, s = 0; for (let i = 0; i < this.n; i++) { const v = this.h[i] - this.sea; if (v > m) m = v; s += v; } return { peak: m, mean: s / this.n }; }
}
// Beds: k multiplies how easily the rock wears.
Land.BEDS = [
  { name: 'plain rock', k: 1 }, { name: 'shale', k: 1.6 }, { name: 'limestone', k: 0.9 },
  { name: 'siltstone', k: 1.2 }, { name: 'hard sandstone', k: 0.2 }, { name: 'granite', k: 0.25 }];
Land.K0 = K0; Land.TALUS = TALUS;
root.Land = Land; if (typeof module !== 'undefined') module.exports = Land;
})(typeof window !== 'undefined' ? window : globalThis);
