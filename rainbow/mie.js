// Mie scattering by a sphere with a real refractive index (water in visible light absorbs
// almost nothing over a raindrop's width). After Bohren & Huffman's BHMIE (1983).
// Works in Node (precompute) and the browser (small single-wavelength checks).
(function (root) {
'use strict';

// Refractive index of liquid water: IAPWS R9-97 (Harvey et al. 1998), λ in µm, T in °C.
function waterIndex(lamUm, tC = 10) {
  const T = tC + 273.15;
  // IAPWS density of liquid water at 1 atm (same release's companion fit, °C)
  const rho = 999.974950 * (1 - (tC - 3.983035) ** 2 * (tC + 301.797) / (522528.9 * (tC + 69.34881)));
  const r = rho / 1000, t = T / 273.15, l = lamUm / 0.589, l2 = l * l;
  const a = [0.244257733, 0.00974634476, -0.00373234996, 0.000268678472, 0.0015892057, 0.00245934259, 0.90070492, -0.0166626219];
  const UV = 0.229202, IR = 5.432937;
  const A = r * (a[0] + a[1] * r + a[2] * t + a[3] * l2 * t + a[4] / l2 + a[5] / (l2 - UV * UV) + a[6] / (l2 - IR * IR) + a[7] * r * r);
  return Math.sqrt((1 + 2 * A) / (1 - A));
}

// Coefficients a_n, b_n for size parameter x and real index m.
function coeffs(x, m) {
  const nstop = Math.round(x + 4 * Math.cbrt(x) + 2);
  const y = m * x, nmx = Math.round(Math.max(nstop, Math.abs(y))) + 15;
  const D = new Float64Array(nmx + 1);
  for (let n = nmx; n > 1; n--) D[n - 1] = n / y - 1 / (D[n] + n / y);
  const ar = new Float64Array(nstop + 1), ai = new Float64Array(nstop + 1);
  const br = new Float64Array(nstop + 1), bi = new Float64Array(nstop + 1);
  let psi0 = Math.cos(x), psi1 = Math.sin(x), chi0 = -Math.sin(x), chi1 = Math.cos(x);
  let qsca = 0;
  for (let n = 1; n <= nstop; n++) {
    const f = (2 * n - 1) / x;
    const psi = f * psi1 - psi0, chi = f * chi1 - chi0;
    // xi = psi - i chi ; xi1 = psi1 - i chi1
    const ga = D[n] / m + n / x, gb = m * D[n] + n / x;
    // a = (ga psi - psi1) / (ga xi - xi1)
    let nr = ga * psi - psi1, dr = ga * psi - psi1, di = -(ga * chi - chi1);
    let den = dr * dr + di * di;
    ar[n] = nr * dr / den; ai[n] = -nr * di / den;
    nr = gb * psi - psi1; dr = nr; di = -(gb * chi - chi1); den = dr * dr + di * di;
    br[n] = nr * dr / den; bi[n] = -nr * di / den;
    qsca += (2 * n + 1) * (ar[n] * ar[n] + ai[n] * ai[n] + br[n] * br[n] + bi[n] * bi[n]);
    psi0 = psi1; psi1 = psi; chi0 = chi1; chi1 = chi;
  }
  qsca *= 2 / (x * x);
  return { nstop, ar, ai, br, bi, qsca };
}

// Phase functions for light polarised perpendicular (p1, from S1) and parallel (p2, from S2)
// to the scattering plane at the scattering angles mu = cos θ. Each is normalised so its
// average over the sphere is 1 for unpolarised light: ∫ (p1+p2)/2 dΩ = 4π.
function phase(x, m, mus, out1, out2) {
  const c = coeffs(x, m), N = c.nstop, K = 4 / (x * x * c.qsca);
  for (let j = 0; j < mus.length; j++) {
    const mu = mus[j];
    let pim1 = 0, pi = 1, s1r = 0, s1i = 0, s2r = 0, s2i = 0;
    for (let n = 1; n <= N; n++) {
      const tau = n * mu * pi - (n + 1) * pim1;
      const fn = (2 * n + 1) / (n * (n + 1));
      s1r += fn * (c.ar[n] * pi + c.br[n] * tau); s1i += fn * (c.ai[n] * pi + c.bi[n] * tau);
      s2r += fn * (c.ar[n] * tau + c.br[n] * pi); s2i += fn * (c.ai[n] * tau + c.bi[n] * pi);
      const pn = ((2 * n + 1) * mu * pi - (n + 1) * pim1) / n;
      pim1 = pi; pi = pn;
    }
    out1[j] += K * (s1r * s1r + s1i * s1i);
    out2[j] += K * (s2r * s2r + s2i * s2i);
  }
  return c;
}

const api = { waterIndex, coeffs, phase };
if (typeof module !== 'undefined') module.exports = api; else root.Mie = api;
})(this);
