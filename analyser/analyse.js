// Harmonic analysis: the tide machine run backwards.
// Given hourly heights, find for each constituent the amplitude H and Greenwich phase G
// such that  h(t) ≈ Z0 + Σ f·H·cos(V(t) + u − G),  by least squares.
// Uses Tides (../tide-machine/tides.js) for V, f and u, so the answer is in the same
// form as NOAA's published constants and can be fed straight back into the machine.
(function (root) {
'use strict';
const D2R = Math.PI / 180;
// Constituents in order of priority: when two are too close in speed to separate
// with the record we have (Rayleigh criterion), the one earlier in this list wins.
const ORDER = ['M2','K1','S2','O1','N2','P1','K2','Q1','M4','SA','SSA','NU2','L2','MK3','MS4','MN4',
  'M6','2N2','MU2','J1','OO1','LAM2','S1','T2','R2','RHO','2Q1','MM','MF','MSF','M3','2MK3','2SM2','S4','M8','S6'];

// Which constituents can a record of `hours` length tell apart? A pair is separable when
// their speeds differ by at least one cycle over the record: |Δω| ≥ 360°/hours.
function choose(hours, rayleigh = 1) {
  const minGap = rayleigh * 360 / hours, picked = [], dropped = [];
  for (const n of ORDER) {
    const w = Tides.speed(n);
    if (w < minGap) { dropped.push([n, null]); continue; }               // a slower period than the record itself
    const clash = picked.find(m => Math.abs(Tides.speed(m) - w) < minGap);
    if (clash) dropped.push([n, clash]); else picked.push(n);
  }
  return { picked, dropped };
}

// times: UTC ms, heights: metres (NaN allowed for gaps). Returns { Z0, c:[[name,H,G]], resid }.
function analyse(times, heights, names) {
  const m = 1 + 2 * names.length, ATA = new Float64Array(m * m), ATy = new Float64Array(m);
  const row = new Float64Array(m), idx = names.map(n => Tides.ARG[n]);
  const rows = [];
  for (let k = 0; k < times.length; k++) {
    const y = heights[k]; if (!isFinite(y)) continue;
    const a = Tides.astro(times[k]), g = Tides.nodal(a.N, a.p);
    row[0] = 1;
    for (let j = 0; j < names.length; j++) {
      const A = idx[j], [f, u] = g[A[6]];
      const V = A[0] * a.T + A[1] * a.s + A[2] * a.h + A[3] * a.p + A[4] * a.p1 + A[5] + u;
      row[1 + 2 * j] = f * Math.cos(V * D2R); row[2 + 2 * j] = f * Math.sin(V * D2R);
    }
    for (let i = 0; i < m; i++) { ATy[i] += row[i] * y; const ri = row[i]; for (let j = i; j < m; j++) ATA[i * m + j] += ri * row[j]; }
    rows.push([k, row.slice()]);
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < i; j++) ATA[i * m + j] = ATA[j * m + i];
  const x = cholSolve(ATA, ATy, m);
  const c = names.map((n, j) => {
    const a = x[1 + 2 * j], b = x[2 + 2 * j];
    return [n, Math.hypot(a, b), ((Math.atan2(b, a) / D2R) % 360 + 360) % 360];
  });
  // Residual: what the cranks can't explain (weather, river flow, surges).
  const resid = new Float64Array(times.length).fill(NaN); let ss = 0, n = 0;
  for (const [k, r] of rows) { let fit = 0; for (let i = 0; i < m; i++) fit += r[i] * x[i]; resid[k] = heights[k] - fit; ss += resid[k] ** 2; n++; }
  return { Z0: x[0], c, resid, rms: Math.sqrt(ss / n) };
}

function cholSolve(A, b, n) {
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j];
    for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
    L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * n + j];
  }
  const y = new Float64Array(n), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k]; y[i] = s / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * x[k]; x[i] = s / L[i * n + i]; }
  return x;
}
root.Analyse = { ORDER, choose, analyse };
})(typeof window !== 'undefined' ? window : globalThis);
