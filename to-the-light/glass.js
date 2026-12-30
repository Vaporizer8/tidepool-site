/* Find the nearly flat sheet of glass whose light draws a given picture.
   Works on a unit square of N×N cell centres; runs in the page and under Node (check.js).

   A ray through glass point x lands on the wall at T(x) = x − ∇ψ(x). Light is only moved, never made, so
       picture(T(x)) · det DT(x) = 1            (the Monge–Ampère equation)
   where the picture has mean 1. Among all ways to move the light, the one that is the gradient of a convex
   function is the shortest (optimal transport), and a gradient is exactly what a surface can do: its slope
   steers the ray. So ψ is, up to a factor, the shape of the glass.

   Solver, in two stages:
   1. rough(): the back-and-forth method (Jacobs & Léger 2020). It climbs the dual problem, can't get stuck, and
      lands within about a cell, but its rays end on grid points, so the light comes out grainy.
   2. polish(): Newton on log(picture∘T · det DT) = 0, starting from a slightly smoothed stage 1. Newton alone
      only converges from nearby; a sharp edge in the picture stops it dead from a flat start. Each linear step
      is solved by BiCGSTAB, preconditioned by one cosine-transform Poisson solve.
   The edges are mirrors (∂ψ/∂n = 0), which is exact for a square sent to a square. */
(function (root) {
'use strict';

// ---- cosine transform (DCT-II and its inverse) of length n = 2^k, two real rows at a time -------------------
function DCT(n) {
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  let bits = Math.log2(n); for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; }
  const c4 = new Float64Array(n), s4 = new Float64Array(n);
  for (let k = 0; k < n; k++) { c4[k] = Math.cos(Math.PI * k / (2 * n)); s4[k] = Math.sin(Math.PI * k / (2 * n)); }
  const re = new Float64Array(n), im = new Float64Array(n);
  function fft() { // forward, in place, input already in bit-reversed order
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) for (let j = 0, k = 0; j < h; j++, k += st) {
        const a = i + j, b = a + h, c = cos[k], s = sin[k];
        const xr = re[b] * c + im[b] * s, xi = im[b] * c - re[b] * s;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  // rows a and b (offset, stride) of d, transformed together as one complex signal
  function forward(d, oa, ob, st) {
    for (let i = 0; i < n / 2; i++) {
      let r = rev[i]; re[r] = d[oa + 2 * i * st]; im[r] = d[ob + 2 * i * st];
      r = rev[n - 1 - i]; re[r] = d[oa + (2 * i + 1) * st]; im[r] = d[ob + (2 * i + 1) * st];
    }
    fft();
    for (let k = 0; k < n; k++) {
      const m = (n - k) & (n - 1);
      const ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2;
      d[oa + k * st] = ar * c4[k] + ai * s4[k]; d[ob + k * st] = br * c4[k] + bi * s4[k];
    }
  }
  const tr = new Float64Array(n), ti = new Float64Array(n);
  function inverse(d, oa, ob, st) {
    for (let k = 0; k < n; k++) {
      const a = d[oa + k * st], b = d[ob + k * st], a2 = k ? d[oa + (n - k) * st] : 0, b2 = k ? d[ob + (n - k) * st] : 0;
      // spectrum of the even-odd reordered rows: V = (X_k − i X_{n−k}) e^{iπk/2n}
      const ar = a * c4[k] + a2 * s4[k], ai = a * s4[k] - a2 * c4[k], br = b * c4[k] + b2 * s4[k], bi = b * s4[k] - b2 * c4[k];
      tr[k] = ar - bi; ti[k] = ai + br;
    }
    for (let k = 0; k < n; k++) { re[rev[k]] = tr[k]; im[rev[k]] = -ti[k]; } // conjugate trick for the inverse
    fft();
    for (let i = 0; i < n / 2; i++) {
      d[oa + 2 * i * st] = re[i] / n; d[ob + 2 * i * st] = -im[i] / n;
      d[oa + (2 * i + 1) * st] = re[n - 1 - i] / n; d[ob + (2 * i + 1) * st] = -im[n - 1 - i] / n;
    }
  }
  return { forward, inverse };
}

function makeSolver(N) {
  const M = N * N, dct = DCT(N), F = () => new Float64Array(M);
  const eig = new Float64Array(N); for (let k = 0; k < N; k++) eig[k] = (2 * Math.cos(Math.PI * k / N) - 2) * N * N;
  // solve Δu = f with mirror edges (the mean of f is dropped); or, given sigma in cells, smooth f by a Gaussian
  function poisson(f, u, sigma) {
    if (u !== f) u.set(f);
    for (let y = 0; y < N; y += 2) dct.forward(u, y * N, (y + 1) * N, 1);
    for (let x = 0; x < N; x += 2) dct.forward(u, x, x + 1, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = eig[x] + eig[y]; u[y * N + x] *= sigma ? Math.exp(e * sigma * sigma / (2 * M)) : x + y ? 1 / e : 0;
    }
    for (let x = 0; x < N; x += 2) dct.inverse(u, x, x + 1, N);
    for (let y = 0; y < N; y += 2) dct.inverse(u, y * N, (y + 1) * N, 1);
  }
  const psi = F(), pic = F(), logp = F(), f = F(), a11 = F(), a12 = F(), a22 = F(), b1 = F(), b2 = F(), scale = F();
  const r = F(), r0 = F(), p = F(), v = F(), s = F(), t = F(), ph = F(), sh = F(), d = F(), trial = F(), best = F();
  const L = i => i % N ? i - 1 : i, R = i => (i + 1) % N ? i + 1 : i;

  function sampleLog(x, y) { // bilinear log-picture and nothing beyond the edge
    let gx = x * N - .5, gy = y * N - .5;
    gx = gx < 0 ? 0 : gx > N - 1.0001 ? N - 1.0001 : gx; gy = gy < 0 ? 0 : gy > N - 1.0001 ? N - 1.0001 : gy;
    const i = gx | 0, j = gy | 0, u = gx - i, w = gy - j, q = j * N + i;
    const A = logp[q], B = logp[q + 1], C = logp[q + N], D = logp[q + N + 1];
    sampleLog.gx = ((B - A) * (1 - w) + (D - C) * w) * N; sampleLog.gy = ((C - A) * (1 - u) + (D - B) * u) * N;
    return (A * (1 - u) + B * u) * (1 - w) + (C * (1 - u) + D * u) * w;
  }
  // residual of u; returns rms, or Infinity if some patch of glass is folded over (det ≤ 0)
  function residual(u, out, linear) {
    let sum = 0, mean = 0; const N2 = N * N, h = N / 2;
    for (let y = 0; y < N; y++) {
      const up = y ? -N : 0, dn = y < N - 1 ? N : 0;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, l = x ? -1 : 0, e = x < N - 1 ? 1 : 0, c = u[i];
        const uxx = (u[i + e] + u[i + l] - 2 * c) * N2, uyy = (u[i + dn] + u[i + up] - 2 * c) * N2;
        const uxy = (u[i + dn + e] - u[i + dn + l] - u[i + up + e] + u[i + up + l]) * N2 / 4;
        const ux = (u[i + e] - u[i + l]) * h, uy = (u[i + dn] - u[i + up]) * h;
        const A = 1 - uxx, B = 1 - uyy, C = -uxy, det = A * B - C * C;
        if (!(det > 1e-4) || A <= 0) return Infinity;
        const g = Math.log(det) + sampleLog((x + .5) / N - ux, (y + .5) / N - uy);
        out[i] = g; mean += g;
        if (linear) { a11[i] = B / det; a22[i] = A / det; a12[i] = -2 * C / det; b1[i] = sampleLog.gx; b2[i] = sampleLog.gy;
          const w = (a11[i] + a22[i]) / (a11[i] * a11[i] + a22[i] * a22[i] + a12[i] * a12[i] / 2); scale[i] = w; }
      }
    }
    mean /= M; for (let i = 0; i < M; i++) { const g = out[i] - mean; sum += g * g; }
    return Math.sqrt(sum / M);
  }
  function apply(u, out) {
    const N2 = N * N, h = N / 2; let m = 0;
    for (let y = 0; y < N; y++) {
      const up = y ? -N : 0, dn = y < N - 1 ? N : 0;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, l = x ? -1 : 0, e = x < N - 1 ? 1 : 0, c = u[i];
        out[i] = (a11[i] * (u[i + e] + u[i + l] - 2 * c) * N2 + a22[i] * (u[i + dn] + u[i + up] - 2 * c) * N2
          + a12[i] * (u[i + dn + e] - u[i + dn + l] - u[i + up + e] + u[i + up + l]) * N2 / 4
          + b1[i] * (u[i + e] - u[i + l]) * h + b2[i] * (u[i + dn] - u[i + up]) * h) * scale[i];
        m += out[i];
      }
    }
    m /= M; for (let i = 0; i < M; i++) out[i] -= m;
  }
  const dot = (a, b) => { let q = 0; for (let i = 0; i < M; i++) q += a[i] * b[i]; return q; };
  function linsolve(maxit, tol) { // right-preconditioned BiCGSTAB, answer in d
    d.fill(0); let m = 0; for (let i = 0; i < M; i++) { r[i] = f[i] * scale[i]; m += r[i]; } m /= M;
    for (let i = 0; i < M; i++) { r[i] -= m; r0[i] = r[i]; }
    p.fill(0); v.fill(0); let rho = 1, al = 1, om = 1; const n0 = Math.sqrt(dot(r, r)); if (!n0) return;
    for (let k = 0; k < maxit; k++) {
      const rn = dot(r0, r); if (Math.abs(rn) < 1e-30) break;
      const be = rn / rho * al / om; rho = rn;
      for (let i = 0; i < M; i++) p[i] = r[i] + be * (p[i] - om * v[i]);
      poisson(p, ph); apply(ph, v); al = rho / dot(r0, v);
      for (let i = 0; i < M; i++) s[i] = r[i] - al * v[i];
      poisson(s, sh); apply(sh, t); om = dot(t, s) / (dot(t, t) || 1);
      for (let i = 0; i < M; i++) { d[i] += al * ph[i] + om * sh[i]; r[i] = s[i] - om * t[i]; }
      if (Math.sqrt(dot(r, r)) < tol * n0) break;
    }
  }

  // ---- stage 1: back and forth ----
  const phi = F(), chi = F(), rho = F(), ones = F().fill(1), tmp = F();
  const hull = new Int32Array(N), brk = new Float64Array(N + 1), line = new Float64Array(N);
  let sigma = 1;
  function envelope(src, o, st, dst, k0) { // dst(x) = min over q of (x−q)²/2 + k0·src(q), in cells, along one line
    let k = 0; hull[0] = 0; brk[0] = -1e30; brk[1] = 1e30;
    for (let q = 0; q < N; q++) line[q] = k0 * src[o + q * st];
    for (let q = 1; q < N; q++) {
      let z; for (;;) { const p = hull[k]; z = (line[q] + q * q / 2 - line[p] - p * p / 2) / (q - p); if (z <= brk[k] && k > 0) k--; else break; }
      k++; hull[k] = q; brk[k] = z; brk[k + 1] = 1e30;
    }
    k = 0; for (let q = 0; q < N; q++) { while (brk[k + 1] < q) k++; const e = q - hull[k]; dst[o + q * st] = e * e / 2 + line[hull[k]]; }
  }
  function ctransform(a, b) { // b(x) = min over y of |x−y|²/2 − a(y)
    for (let y = 0; y < N; y++) envelope(a, y * N, 1, tmp, -M);
    for (let x = 0; x < N; x++) envelope(tmp, x, N, b, 1);
    for (let i = 0; i < M; i++) b[i] /= M;
  }
  function push(g, m, o) { // o = the density of mass m after moving by −∇g; four rays per cell
    o.fill(0); const h = M / 2;
    for (let y = 0; y < N; y++) {
      const up = y ? -N : 0, dn = y < N - 1 ? N : 0;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, l = x ? -1 : 0, e = x < N - 1 ? 1 : 0, c = g[i], w = m[i] / 4;
        const ux = (g[i + e] - g[i + l]) * h, uy = (g[i + dn] - g[i + up]) * h, xx = (g[i + e] + g[i + l] - 2 * c) * M, yy = (g[i + dn] + g[i + up] - 2 * c) * M;
        const xy = (g[i + dn + e] - g[i + dn + l] - g[i + up + e] + g[i + up + l]) * M / 4;
        for (let q = 0; q < 4; q++) {
          const a = q & 1 ? .25 : -.25, b = q & 2 ? .25 : -.25;
          let X = x + a - ux - a * xx - b * xy, Y = y + b - uy - a * xy - b * yy;
          X = X < 0 ? 0 : X > N - 1 ? N - 1 : X; Y = Y < 0 ? 0 : Y > N - 1 ? N - 1 : Y;
          const I = X | 0, J = Y | 0, p = X - I, r = Y - J, k = J * N + I, I1 = I < N - 1 ? 1 : 0, J1 = J < N - 1 ? N : 0;
          o[k] += w * (1 - p) * (1 - r); o[k + I1] += w * p * (1 - r); o[k + J1] += w * (1 - p) * r; o[k + I1 + J1] += w * p * r;
        }
      }
    }
  }
  function climb(a, ac, target, source) { // one step up the dual, and the paper's step-size rule
    push(ac, source, rho); let g2 = 0, j0 = 0, j1 = 0;
    for (let i = 0; i < M; i++) rho[i] -= target[i];
    poisson(rho, t);
    for (let i = 0; i < M; i++) { g2 -= t[i] * rho[i]; j0 += a[i] * target[i] + ac[i] * source[i]; a[i] += sigma * t[i]; }
    ctransform(a, ac);
    for (let i = 0; i < M; i++) j1 += a[i] * target[i] + ac[i] * source[i];
    const gain = j1 - j0; if (gain < .25 * sigma * g2) sigma *= .6; else if (gain > .75 * sigma * g2) sigma *= 1.25;
  }

  const S = { N, psi, pic, poisson, err: 9,
    // picture: any non-negative N×N array; floor keeps the darkest places from asking for no light at all
    setPicture(img, floor) {
      let m = 0, top = 1; for (let i = 0; i < M; i++) { pic[i] = floor + (1 - floor) * img[i]; m += pic[i]; } m /= M;
      for (let i = 0; i < M; i++) { pic[i] /= m; if (pic[i] > top) top = pic[i]; logp[i] = Math.log(pic[i]); }
      sigma = 4 / top; S.err = 9; return S;
    },
    reset() { psi.fill(0); phi.fill(0); chi.fill(0); },
    // begin from another solver's rough answer at half the size
    from(H) { const up = a => { enlarge(a, H.N, tmp); return tmp; }; phi.set(up(H.phi)); },
    phi,
    rough(times) {
      for (let k = 0; k < times; k++) {
        ctransform(phi, chi); climb(phi, chi, pic, ones);
        ctransform(chi, phi); climb(chi, phi, ones, pic);
      }
      ctransform(phi, chi); S.smooth(1.6); return S;
    },
    smooth(cells) { poisson(chi, psi, cells); S.err = 9; },
    // one Newton step, shortened until it helps; returns the rms error in log-brightness (0.01 is about 1%)
    step(inner = 6, tol = .1) {
      const e0 = residual(psi, f, true); if (e0 === Infinity || e0 < 1e-4) return S.err = e0;
      linsolve(inner, tol);
      for (let k = 1; k > .03; k /= 2) {
        for (let i = 0; i < M; i++) trial[i] = psi[i] + k * d[i];
        const e = residual(trial, t, false); if (e < e0) { psi.set(trial); return S.err = e; }
      }
      return S.err = e0;
    },
    // Newton to the end, as a generator so that a page can spread it over frames. If one amount of smoothing gets
    // stuck, try the next, and keep the best.
    *polish(good = .02) {
      let low = Infinity;
      for (const cells of [1.6, 3, 2.2, 4.5]) {
        S.smooth(cells); let last = Infinity;
        for (let k = 0; k < 16; k++) { const e = S.step(); if (e < low) { low = e; best.set(psi); } yield low; if (e < .004 || e > .97 * last) break; last = e; }
        if (low < good) break;
      }
      psi.set(best); S.err = low;
    } };
  // log det(I − D²(ψ+δ)) + logp(x − ∇(ψ+δ)) ≈ f − (A:D²δ + b·∇δ), so δ solves A:D²δ + b·∇δ = f: a plus sign above.
  return S;
}

// cubic enlargement ×2 of an n×n array of cell-centred values, mirrored at the edges
function enlarge(a, n, o) {
  const N = 2 * n, w = [-.0703125, .8671875, .2265625, -.0234375], c = v => v < 0 ? -1 - v : v > n - 1 ? 2 * n - 1 - v : v, q = new Float64Array(n * N);
  for (let y = 0; y < n; y++) for (let x = 0; x < N; x++) { const i = x >> 1, s = x & 1 ? 1 : -1; let v = 0; for (let k = -1; k < 3; k++) v += w[k + 1] * a[y * n + c(i + s * k)]; q[y * N + x] = v; }
  for (let y = 0; y < N; y++) { const i = y >> 1, s = y & 1 ? 1 : -1; for (let x = 0; x < N; x++) { let v = 0; for (let k = -1; k < 3; k++) v += w[k + 1] * q[c(i + s * k) * N + x]; o[y * N + x] = v; } }
}
// ---- the glass itself ---------------------------------------------------------------------------------------
// Light meets the flat back squarely and leaves through the shaped front z = h. Snell's law at the front:
// sideways travel per unit of distance for a surface of slope g (positive towards the thicker side).
function bend(g, n) {
  const q = 1 / Math.sqrt(1 + g * g), sinI = g * q, sinT = n * sinI; if (sinT >= 1) return Infinity;
  return Math.tan(Math.asin(sinT) - Math.asin(sinI));
}
function slopeFor(b, n) { // inverse of bend, by Newton
  let g = b / (n - 1); for (let k = 0; k < 6; k++) { const e = 1e-5, y = bend(g, n); g -= (y - b) / ((bend(g + e, n) - y) / e); } return g;
}
/* Height map for a wall at distance D (in glass widths). The needed slopes are found exactly with Snell's law, then
   fitted with a surface by least squares (one Poisson solve), because exact slopes are not exactly a gradient.
   Thick places stand closer to the wall, so a second and third pass use the height found so far. */
function carve(S, D, n, h, passes = 3) {
  let relief = 0; h.fill(0); for (let k = 0; k < passes; k++) relief = carveOnce(S, D, n, h); return relief;
}
// slopeFor(b) / b from a table in b² (it is smooth there), because carving asks for it 400,000 times
let table = null;
function perBend(b2, n) {
  const T = 4096, top = .5; if (b2 >= top) { const b = Math.sqrt(b2); return slopeFor(b, n) / b; }
  if (!table || table.n !== n) { table = new Float64Array(T + 2); table.n = n; for (let k = 0; k < T + 2; k++) { const b = Math.sqrt(k * top / T); table[k] = k ? slopeFor(b, n) / b : 1 / (n - 1); } }
  const u = b2 / top * T, k = u | 0; return table[k] + (u - k) * (table[k + 1] - table[k]);
}
function carveOnce(S, D, n, h) {
  const N = S.N, u = S.psi, gx = S.gx || (S.gx = new Float64Array(N * N)), gy = S.gy || (S.gy = new Float64Array(N * N));
  // slopes on the faces between cells, so that their divergence matches the 5-point Laplacian
  const at = (i, j) => u[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  const fac = (q2, z) => perBend(q2 / (z * z), n) / z;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (i < N - 1) { const a = (u[k + 1] - u[k]) * N, c = (at(i, j + 1) - at(i, j - 1) + at(i + 1, j + 1) - at(i + 1, j - 1)) * N / 4; gx[k] = -a * fac(a * a + c * c, D - (h[k] + h[k + 1]) / 2); } else gx[k] = 0;
    if (j < N - 1) { const a = (u[k + N] - u[k]) * N, c = (at(i + 1, j) - at(i - 1, j) + at(i + 1, j + 1) - at(i - 1, j + 1)) * N / 4; gy[k] = -a * fac(a * a + c * c, D - (h[k] + h[k + N]) / 2); } else gy[k] = 0;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; h[k] = ((gx[k] - (i ? gx[k - 1] : 0)) + (gy[k] - (j ? gy[k - N] : 0))) * N; }
  S.poisson(h, h);
  let lo = Infinity, hi = -Infinity; for (let k = 0; k < h.length; k++) { if (h[k] < lo) lo = h[k]; if (h[k] > hi) hi = h[k]; }
  for (let k = 0; k < h.length; k++) h[k] -= lo;
  return hi - lo; // relief, in glass widths
}
// where the light through each cell centre lands on a wall at distance d, by Snell's law
function trace(h, N, d, n, out) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, sx = (h[i < N - 1 ? k + 1 : k] - h[i ? k - 1 : k]) * N / 2, sy = (h[j < N - 1 ? k + N : k] - h[j ? k - N : k]) * N / 2;
    const g = Math.hypot(sx, sy), q = g < 1e-9 ? n - 1 : bend(g, n) / g;
    out[2 * k] = (i + .5) / N + sx * q * (d - h[k]); out[2 * k + 1] = (j + .5) / N + sy * q * (d - h[k]);
  }
  return out;
}
const api = { makeSolver, DCT, bend, slopeFor, carve, trace, enlarge };
if (typeof module !== 'undefined') module.exports = api; else root.Glass = api;
})(this);
