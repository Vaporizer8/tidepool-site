// Vibrations of a thin, flat, free plate of any outline: Ritz's method of 1909.
// The shape w(x,y) is a sum of products of Legendre polynomials. Free edges need no extra conditions
// (they come out by themselves when the energy is least), so only the region of integration changes with the outline.
// Lengths are in units of the plate's size a; frequencies come out as lambda = omega a^2 sqrt(rho h / D).
(function (root) {
'use strict';

// ---------- small numerical tools ----------
function gauss(n) { // Gauss-Legendre nodes and weights on [-1, 1]
  const x = new Float64Array(n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let z = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), d = 1;
    for (let it = 0; it < 100; it++) {
      let p0 = 1, p1 = z;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * z * p1 - (k - 1) * p0) / k];
      d = n * (z * p1 - p0) / (z * z - 1);
      const dz = p1 / d; z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    x[i] = z; w[i] = 2 / ((1 - z * z) * d * d);
  }
  return { x, w };
}
// Normalised Legendre polynomials 0..n with first and second derivatives at x, written into p, d, s.
function legendre(n, x, p, d, s) {
  p[0] = 1; d[0] = 0; s[0] = 0;
  if (n > 0) { p[1] = x; d[1] = 1; s[1] = 0; }
  for (let k = 2; k <= n; k++) {
    p[k] = ((2 * k - 1) * x * p[k - 1] - (k - 1) * p[k - 2]) / k;
    d[k] = d[k - 2] + (2 * k - 1) * p[k - 1];
    s[k] = s[k - 2] + (2 * k - 1) * d[k - 1];
  }
  for (let k = 0; k <= n; k++) { const c = Math.sqrt(k + 0.5); p[k] *= c; d[k] *= c; s[k] *= c; }
}
// Eigenvalues and vectors of a symmetric matrix (Householder, then implicit QL; after EISPACK's tred2 and tql2).
// A is an array of n Float64Array rows and is overwritten: row j of the result is the j-th eigenvector.
function eigh(A) {
  const n = A.length, d = new Float64Array(n), e = new Float64Array(n), V = A;
  // V is kept transposed relative to the textbook, so that the inner loops run along rows.
  for (let j = 0; j < n; j++) d[j] = V[j][n - 1];
  for (let i = n - 1; i > 0; i--) {
    let scale = 0, h = 0;
    for (let k = 0; k < i; k++) scale += Math.abs(d[k]);
    if (scale === 0) {
      e[i] = d[i - 1];
      for (let j = 0; j < i; j++) { d[j] = V[j][i - 1]; V[j][i] = 0; V[i][j] = 0; }
    } else {
      for (let k = 0; k < i; k++) { d[k] /= scale; h += d[k] * d[k]; }
      let f = d[i - 1], g = Math.sqrt(h); if (f > 0) g = -g;
      e[i] = scale * g; h -= f * g; d[i - 1] = f - g;
      for (let j = 0; j < i; j++) e[j] = 0;
      for (let j = 0; j < i; j++) {
        const Vj = V[j]; f = d[j]; V[i][j] = f; g = e[j] + Vj[j] * f;
        for (let k = j + 1; k < i; k++) { g += Vj[k] * d[k]; e[k] += Vj[k] * f; }
        e[j] = g;
      }
      f = 0;
      for (let j = 0; j < i; j++) { e[j] /= h; f += e[j] * d[j]; }
      const hh = f / (h + h);
      for (let j = 0; j < i; j++) e[j] -= hh * d[j];
      for (let j = 0; j < i; j++) {
        const Vj = V[j]; f = d[j]; g = e[j];
        for (let k = j; k < i; k++) Vj[k] -= f * e[k] + g * d[k];
        d[j] = Vj[i - 1]; Vj[i] = 0;
      }
    }
    d[i] = h;
  }
  for (let i = 0; i < n - 1; i++) {
    V[i][n - 1] = V[i][i]; V[i][i] = 1;
    const h = d[i + 1], Vi1 = V[i + 1];
    if (h !== 0) {
      for (let k = 0; k <= i; k++) d[k] = Vi1[k] / h;
      for (let j = 0; j <= i; j++) {
        const Vj = V[j]; let g = 0;
        for (let k = 0; k <= i; k++) g += Vi1[k] * Vj[k];
        for (let k = 0; k <= i; k++) Vj[k] -= g * d[k];
      }
    }
    for (let k = 0; k <= i; k++) Vi1[k] = 0;
  }
  for (let j = 0; j < n; j++) { d[j] = V[j][n - 1]; V[j][n - 1] = 0; }
  V[n - 1][n - 1] = 1; e[0] = 0;
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  e[n - 1] = 0;
  let f = 0, tst = 0;
  for (let l = 0; l < n; l++) {
    tst = Math.max(tst, Math.abs(d[l]) + Math.abs(e[l]));
    let m = l; while (m < n - 1 && Math.abs(e[m]) > 2.2e-16 * tst) m++;
    if (m > l) for (let it = 0; it < 60; it++) {
      let g = d[l], p = (d[l + 1] - g) / (2 * e[l]), r = Math.hypot(p, 1); if (p < 0) r = -r;
      d[l] = e[l] / (p + r); d[l + 1] = e[l] * (p + r);
      const dl1 = d[l + 1]; let h = g - d[l];
      for (let i = l + 2; i < n; i++) d[i] -= h;
      f += h; p = d[m];
      let c = 1, c2 = 1, c3 = 1, s = 0, s2 = 0; const el1 = e[l + 1];
      for (let i = m - 1; i >= l; i--) {
        c3 = c2; c2 = c; s2 = s;
        g = c * e[i]; h = c * p; r = Math.hypot(p, e[i]);
        e[i + 1] = s * r; s = e[i] / r; c = p / r;
        p = c * d[i] - s * g; d[i + 1] = h + s * (c * g + s * d[i]);
        const a = V[i], b = V[i + 1];
        for (let k = 0; k < n; k++) { const t = b[k]; b[k] = s * a[k] + c * t; a[k] = c * a[k] - s * t; }
      }
      p = -s * s2 * c3 * el1 * e[l] / dl1; e[l] = s * p; d[l] = c * p;
      if (Math.abs(e[l]) <= 2.2e-16 * tst) break;
    }
    d[l] += f; e[l] = 0;
  }
  const order = [...d.keys()].sort((a, b) => d[a] - d[b]);
  return { values: order.map(i => d[i]), vectors: order.map(i => V[i]) };
}

// ---------- outlines ----------
// Each is a closed polygon that fits the box [-0.5, 0.5]^2 (y down, as on the screen).
function curve(n, f) { return Array.from({ length: n }, (_, i) => f(2 * Math.PI * i / n)); }
function fit(poly) { // centre the outline and scale its longer side to 1
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = 1 / Math.max(x1 - x0, y1 - y0);
  return poly.map(([x, y]) => [(x - (x0 + x1) / 2) * s, (y - (y0 + y1) / 2) * s]);
}
const regular = (n, turn) => curve(n, t => [Math.sin(t + turn), -Math.cos(t + turn)]);
// Half a violin body as [height, half-width], in three stretches that meet at the pointed corners. Proportions by eye.
const VIOLIN = [
  [[0, 0], [0.008, 0.07], [0.035, 0.145], [0.085, 0.205], [0.15, 0.233], [0.21, 0.234], [0.27, 0.215], [0.315, 0.205], [0.35, 0.225]],
  [[0.35, 0.225], [0.367, 0.188], [0.405, 0.163], [0.455, 0.154], [0.505, 0.162], [0.55, 0.19], [0.582, 0.255]],
  [[0.582, 0.255], [0.615, 0.243], [0.67, 0.262], [0.73, 0.288], [0.8, 0.292], [0.87, 0.262], [0.935, 0.195], [0.985, 0.1], [1, 0]]];
function violin() {
  const side = [];
  for (const Q of VIOLIN) for (let i = 0; i + 1 < Q.length; i++) for (let k = 0; k < 5; k++) { // Catmull-Rom through the points
    const t = k / 5, b = Q[i], c = Q[i + 1], a = Q[i - 1] || b, d = Q[i + 2] || c;
    side.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  side.push([1, 0]); side[0] = [0, 0];
  return [...side.map(([y, x]) => [x, y]), ...side.slice(1, -1).reverse().map(([y, x]) => [-x, y])];
}
const SHAPES = {
  square: { name: 'Square', poly: () => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] },
  circle: { name: 'Circle', poly: () => fit(curve(180, t => [Math.cos(t), Math.sin(t)])) },
  triangle: { name: 'Triangle', poly: () => fit(regular(3, 0)) },
  hexagon: { name: 'Hexagon', poly: () => fit(regular(6, 0)) },
  violin: { name: 'Violin', poly: () => fit(violin()) },
  heart: { name: 'Heart', poly: () => fit(curve(160, t => [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))])) },
  tree: { name: 'Christmas tree', poly: () => fit([[0, 0], [0.24, 0.3], [0.13, 0.3], [0.34, 0.6], [0.2, 0.6], [0.42, 0.9], [0.09, 0.9], [0.09, 1.02], [-0.09, 1.02], [-0.09, 0.9], [-0.42, 0.9], [-0.2, 0.6], [-0.34, 0.6], [-0.13, 0.3], [-0.24, 0.3]]) },
};
// The x-intervals of the polygon at height y.
function spans(poly, y) {
  const xs = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    if ((ay <= y) !== (by <= y)) xs.push(ax + (y - ay) * (bx - ax) / (by - ay));
  }
  return xs.sort((a, b) => a - b);
}
const inside = (poly, x, y) => { let k = 0; for (const s of spans(poly, y)) if (s < x) k++; return k % 2 === 1; };

// ---------- the solver ----------
// Returns { lambda, modes, area, n } with the plate's modes (three of them rigid: up-down and two tilts), lightest first.
// Each mode is a coefficient table c[i*(n+1)+j] for P_i(2x) P_j(2y), scaled so that its mean square over the plate is 1.
function solve(poly, nu, opts = {}) {
  const n = opts.degree || 24, keep = opts.modes || 90, tol = opts.tol || 1e-9, m = n + 1;
  const idx = []; for (let t = 0; t <= n; t++) for (let i = 0; i <= t; i++) idx.push([i, t - i]);
  const N = idx.length;
  // rows of integration: break the height at the corners, or evenly when the outline is a fine curve
  let cuts = [...new Set(poly.map(p => +p[1].toFixed(9)))].sort((a, b) => a - b);
  if (cuts.length > 20) { const a = cuts[0], b = cuts[cuts.length - 1]; cuts = Array.from({ length: 21 }, (_, i) => a + (b - a) * (1 - Math.cos(Math.PI * i / 20)) / 2); }
  const gy = gauss(cuts.length > 12 ? 14 : n + 4), gx = gauss(n + 2);
  const M = Array.from({ length: N }, () => new Float64Array(N)), K = Array.from({ length: N }, () => new Float64Array(N));
  const p = new Float64Array(m), d = new Float64Array(m), s = new Float64Array(m), P = new Float64Array(m), D = new Float64Array(m), S = new Float64Array(m);
  const X = ['pp', 'ss', 'sp', 'dd'].map(() => new Float64Array(m * m));
  let area = 0;
  for (let c = 0; c + 1 < cuts.length; c++) {
    const h = (cuts[c + 1] - cuts[c]) / 2; if (h < 1e-9) continue;
    for (let q = 0; q < gy.x.length; q++) {
      const y = cuts[c] + h * (1 + gy.x[q]), wy = h * gy.w[q], xs = spans(poly, y);
      for (const t of X) t.fill(0);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const hx = (xs[k + 1] - xs[k]) / 2, mid = (xs[k + 1] + xs[k]) / 2;
        area += 2 * hx * wy;
        for (let g = 0; g < gx.x.length; g++) {
          const w = hx * gx.w[g]; legendre(n, 2 * (mid + hx * gx.x[g]), p, d, s);
          for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
            const o = i * m + j;
            X[0][o] += w * p[i] * p[j]; X[1][o] += w * s[i] * s[j]; X[2][o] += w * s[i] * p[j]; X[3][o] += w * d[i] * d[j];
          }
        }
      }
      legendre(n, 2 * y, P, D, S);
      for (let a = 0; a < N; a++) {
        const [i, k] = idx[a], Ma = M[a], Ka = K[a];
        for (let b = 0; b <= a; b++) {
          const [j, l] = idx[b], o = i * m + j, oT = j * m + i;
          Ma[b] += wy * X[0][o] * P[k] * P[l];
          // bending energy: wxx^2 + wyy^2 + 2 nu wxx wyy + 2 (1 - nu) wxy^2; each second derivative brings a factor 4
          Ka[b] += 16 * wy * (X[1][o] * P[k] * P[l] + X[0][o] * S[k] * S[l]
            + nu * (X[2][o] * P[k] * S[l] + X[2][oT] * S[k] * P[l]) + 2 * (1 - nu) * X[3][o] * D[k] * D[l]);
        }
      }
    }
  }
  for (let a = 0; a < N; a++) for (let b = 0; b < a; b++) { M[b][a] = M[a][b]; K[b][a] = K[a][b]; }
  // A basis that is orthonormal on this outline; combinations that all but vanish on the plate are dropped.
  const em = eigh(M), top = em.values[N - 1], B = [];
  for (let a = N - 1; a >= 0; a--) if (em.values[a] > tol * top) { const r = 1 / Math.sqrt(em.values[a]); B.push(em.vectors[a].map(v => v * r)); }
  const R = B.length, KB = B.map(v => { const o = new Float64Array(N); for (let a = 0; a < N; a++) { const Ka = K[a]; let t = 0; for (let b = 0; b < N; b++) t += Ka[b] * v[b]; o[a] = t; } return o; });
  const H = Array.from({ length: R }, () => new Float64Array(R));
  for (let a = 0; a < R; a++) for (let b = 0; b <= a; b++) { let t = 0; const u = B[a], v = KB[b]; for (let k = 0; k < N; k++) t += u[k] * v[k]; H[a][b] = H[b][a] = t; }
  const ek = eigh(H), lambda = [], modes = [], norm = Math.sqrt(area);
  for (let q = 0; q < Math.min(keep, R); q++) {
    lambda.push(q < 3 ? 0 : Math.sqrt(Math.max(0, ek.values[q])));
    const c = new Float64Array(m * m), v = ek.vectors[q];
    for (let a = 0; a < R; a++) for (let k = 0; k < N; k++) c[idx[k][0] * m + idx[k][1]] += v[a] * B[a][k] * norm;
    modes.push(c);
  }
  return { lambda, modes, area, n, rank: R, size: N, poly, nu };
}
// Every mode on a grid x size grid of cell centres over the box; one Float32Array per mode.
function sample(sol, size) {
  const m = sol.n + 1, L = [], d = new Float64Array(m), s = new Float64Array(m);
  for (let i = 0; i < size; i++) { const p = new Float64Array(m); legendre(sol.n, (2 * i + 1) / size - 1, p, d, s); L.push(p); }
  return sol.modes.map(c => {
    const out = new Float32Array(size * size), row = new Float64Array(m);
    for (let y = 0; y < size; y++) {
      const Py = L[y];
      for (let i = 0; i < m; i++) { let t = 0; for (let j = 0; j < m; j++) t += c[i * m + j] * Py[j]; row[i] = t; }
      for (let x = 0; x < size; x++) { const Px = L[x]; let t = 0; for (let i = 0; i < m; i++) t += row[i] * Px[i]; out[y * size + x] = t; }
    }
    return out;
  });
}
function at(sol, x, y) { // every mode at one point
  const m = sol.n + 1, p = new Float64Array(m), P = new Float64Array(m), t = new Float64Array(m);
  legendre(sol.n, 2 * x, p, t, t); legendre(sol.n, 2 * y, P, t, t);
  return Float64Array.from(sol.modes, c => { let r = 0; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) r += c[i * m + j] * p[i] * P[j]; return r; });
}

// ---------- a real plate, driven ----------
const MATERIALS = { // Young's modulus (Pa), density (kg/m3), Poisson's ratio: textbook values
  steel: { name: 'Steel', E: 200e9, rho: 7850, nu: 0.29 },
  brass: { name: 'Brass', E: 100e9, rho: 8500, nu: 0.34 },
  aluminium: { name: 'Aluminium', E: 69e9, rho: 2700, nu: 0.33 },
  glass: { name: 'Glass', E: 70e9, rho: 2500, nu: 0.22 },
};
// Hz per unit of lambda for a plate of size a and thickness h (metres).
const hertz = (mat, a, h) => h / (2 * Math.PI * a * a) * Math.sqrt(mat.E / (12 * mat.rho * (1 - mat.nu ** 2)));
// Complex amplitude of each mode when a force F shakes the plate at one point while fingers hold others still.
// freqs: mode frequencies (Hz); drive and fingers: mode values at those points; mass in kg; eta: loss factor.
function respond(freqs, drive, fingers, f, F, mass, eta) {
  const n = freqs.length, re = new Float64Array(n), im = new Float64Array(n), w2 = (2 * Math.PI * f) ** 2;
  const gr = new Float64Array(n), gi = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const wk = (2 * Math.PI * freqs[k]) ** 2, a = wk - w2, b = eta * wk, q = 1 / (mass * (a * a + b * b));
    gr[k] = a * q; gi[k] = -b * q;
  }
  const h = fingers.length, A = [];
  for (let r = 0; r < h; r++) { // the force of finger c must cancel the motion at every finger r
    const row = [];
    for (let c = 0; c <= h; c++) { const o = c < h ? fingers[c] : drive; let x = 0, y = 0; for (let k = 0; k < n; k++) { const t = fingers[r][k] * o[k]; x += t * gr[k]; y += t * gi[k]; } row.push([x, y]); }
    A.push(row);
  }
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => { const q = b[0] ** 2 + b[1] ** 2 || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
  for (let c = 0; c < h; c++) {
    let best = c; for (let r = c + 1; r < h; r++) if (Math.hypot(...A[r][c]) > Math.hypot(...A[best][c])) best = r;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < h; r++) if (r !== c) { const t = div(A[r][c], A[c][c]); for (let k = c; k <= h; k++) { const u = mul(t, A[c][k]); A[r][k] = [A[r][k][0] - u[0], A[r][k][1] - u[1]]; } }
  }
  const lam = A.map((row, c) => div(row[h], row[c]));
  for (let k = 0; k < n; k++) {
    let x = drive[k], y = 0;
    for (let c = 0; c < h; c++) { x -= lam[c][0] * fingers[c][k]; y -= lam[c][1] * fingers[c][k]; }
    re[k] = F * (x * gr[k] - y * gi[k]); im[k] = F * (x * gi[k] + y * gr[k]);
  }
  return { re, im };
}

const api = { gauss, legendre, eigh, SHAPES, MATERIALS, fit, spans, inside, solve, sample, at, hertz, respond };
if (typeof module !== 'undefined') module.exports = api; else root.Plate = api;
})(typeof window !== 'undefined' ? window : globalThis);
