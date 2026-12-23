// The linearized Whipple bicycle, as written down in
//   J. P. Meijaard, J. M. Papadopoulos, A. Ruina & A. L. Schwab (2007),
//   "Linearized dynamics equations for the balance and steer of a bicycle:
//   a benchmark and review", Proc. R. Soc. A 463, 1955–1982 (Appendix A).
//
// State q = [phi (rear frame lean, rad), delta (steer, rad)].
//   M q'' + v C1 q' + (g K0 + v^2 K2) q = [T_phi, T_delta]
// Coordinates: x forward, y right, z DOWN (so heights are negative z).
// Works in a browser (window.Bike) and in node (module.exports).
(function (root) {
  'use strict';

  // Table 1 of the benchmark paper.
  const BENCHMARK = {
    name: 'Benchmark bicycle (2007)',
    w: 1.02, c: 0.08, lambda: Math.PI / 10, g: 9.81,
    rR: 0.3, mR: 2, IRxx: 0.0603, IRyy: 0.12,
    xB: 0.3, zB: -0.9, mB: 85, IB: [[9.2, 0, 2.4], [0, 11, 0], [2.4, 0, 2.8]],
    xH: 0.9, zH: -0.7, mH: 4, IH: [[0.05892, 0, -0.00756], [0, 0.06, 0], [-0.00756, 0, 0.00708]],
    rF: 0.35, mF: 3, IFxx: 0.1405, IFyy: 0.28,
  };

  // Table 8.1 of the supplementary material to Kooijman et al. (2011),
  // "A bicycle can be self-stable without gyroscopic or caster effects",
  // Science 332, 339–342: the experimental two-mass-skate (TMS) bicycle.
  // Tiny wheels whose spin is cancelled by counter-rotating discs (IRyy,
  // IFyy left at the measured 1.8e-5), and a trail of minus 4 mm.
  const TMS = {
    name: 'Two-mass-skate bicycle (2011)',
    w: 0.75, c: -0.004, lambda: 7 * Math.PI / 180, g: 9.81,
    rR: 0.05, mR: 0, IRxx: 0, IRyy: 1.8e-5,
    xB: 0.5044, zB: -0.4279, mB: 6.425, IB: [[0.875295, 0, 1.18665], [0, 2.59262, 0], [1.18665, 0, 1.73573]],
    xH: 0.7338, zH: -0.3022, mH: 2.412, IH: [[0.038384, 0, -0.00055657], [0, 0.038071, 0], [-0.00055657, 0, 0.00143206]],
    rF: 0.05, mF: 0, IFxx: 0, IFyy: 1.8e-5,
  };

  function clone(p) { return JSON.parse(JSON.stringify(p)); }

  // Appendix A, line by line.
  function matrices(p) {
    const { w, c, lambda: L, rR, mR, IRxx, IRyy, xB, zB, mB, IB, xH, zH, mH, IH, rF, mF, IFxx, IFyy } = p;
    const sl = Math.sin(L), cl = Math.cos(L);
    const IRzz = IRxx, IFzz = IFxx;
    const mT = mR + mB + mH + mF;
    const xT = (xB * mB + xH * mH + w * mF) / mT;
    const zT = (-rR * mR + zB * mB + zH * mH - rF * mF) / mT;
    const ITxx = IRxx + IB[0][0] + IH[0][0] + IFxx + mR * rR * rR + mB * zB * zB + mH * zH * zH + mF * rF * rF;
    const ITxz = IB[0][2] + IH[0][2] - mB * xB * zB - mH * xH * zH + mF * w * rF;
    const ITzz = IRzz + IB[2][2] + IH[2][2] + IFzz + mB * xB * xB + mH * xH * xH + mF * w * w;
    const mA = mH + mF;
    const xA = (xH * mH + w * mF) / mA;
    const zA = (zH * mH - rF * mF) / mA;
    const IAxx = IH[0][0] + IFxx + mH * (zH - zA) ** 2 + mF * (rF + zA) ** 2;
    const IAxz = IH[0][2] - mH * (xH - xA) * (zH - zA) + mF * (w - xA) * (rF + zA);
    const IAzz = IH[2][2] + IFzz + mH * (xH - xA) ** 2 + mF * (w - xA) ** 2;
    const uA = (xA - w - c) * cl - zA * sl;  // front mass ahead of the steer axis (perpendicular distance)
    const IAll = mA * uA * uA + IAxx * sl * sl + 2 * IAxz * sl * cl + IAzz * cl * cl;
    const IAlx = -mA * uA * zA + IAxx * sl + IAxz * cl;
    const IAlz = mA * uA * xA + IAxz * sl + IAzz * cl;
    const mu = c / w * cl;
    const SR = IRyy ? IRyy / rR : 0, SF = IFyy ? IFyy / rF : 0, ST = SR + SF;
    const SA = mA * uA + mu * mT * xT;
    const M = [[ITxx, IAlx + mu * ITxz], [IAlx + mu * ITxz, IAll + 2 * mu * IAlz + mu * mu * ITzz]];
    const K0 = [[mT * zT, -SA], [-SA, -SA * sl]];
    const K2 = [[0, (ST - mT * zT) / w * cl], [0, (SA + SF * sl) / w * cl]];
    const C1 = [[0, mu * ST + SF * cl + ITxz / w * cl - mu * mT * zT],
                [-(mu * ST + SF * cl), IAlz / w * cl + mu * (SA + ITzz / w * cl)]];
    return { M, C1, K0, K2, mT, xT, zT, uA, mu, SA, ST, SF };
  }

  // First-order system x' = A x with x = [phi, delta, phi', delta'].
  function stateMatrix(m, v, g) {
    const [[a, b], [c2, d]] = m.M, det = a * d - b * c2;
    const Mi = [[d / det, -b / det], [-c2 / det, a / det]];
    const K = [[g * m.K0[0][0] + v * v * m.K2[0][0], g * m.K0[0][1] + v * v * m.K2[0][1]],
               [g * m.K0[1][0] + v * v * m.K2[1][0], g * m.K0[1][1] + v * v * m.K2[1][1]]];
    const C = [[v * m.C1[0][0], v * m.C1[0][1]], [v * m.C1[1][0], v * m.C1[1][1]]];
    const MK = mul2(Mi, K), MC = mul2(Mi, C);
    return [[0, 0, 1, 0], [0, 0, 0, 1],
            [-MK[0][0], -MK[0][1], -MC[0][0], -MC[0][1]],
            [-MK[1][0], -MK[1][1], -MC[1][0], -MC[1][1]]];
  }
  function mul2(A, B) {
    return [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
            [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]];
  }

  // Eigenvalues: roots of det(M s^2 + v C1 s + gK0 + v^2 K2) = 0, a quartic.
  function charPoly(m, v, g) {
    const M = m.M, C = m.C1.map(r => r.map(x => x * v));
    const K = [[g * m.K0[0][0] + v * v * m.K2[0][0], g * m.K0[0][1] + v * v * m.K2[0][1]],
               [g * m.K0[1][0] + v * v * m.K2[1][0], g * m.K0[1][1] + v * v * m.K2[1][1]]];
    // entry (i,j) is the polynomial [K, C, M] in s (ascending)
    const e = (i, j) => [K[i][j], C[i][j], M[i][j]];
    const pm = (p, q) => { const r = [0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i + j] += p[i] * q[j]; return r; };
    const a = pm(e(0, 0), e(1, 1)), b = pm(e(0, 1), e(1, 0));
    return a.map((x, i) => x - b[i]); // ascending coefficients, degree 4
  }

  // Durand–Kerner on the monic quartic. Returns [{re, im}] x4.
  function roots(coef) {
    const n = coef.length - 1, lead = coef[n];
    const c = coef.map(x => x / lead);
    let z = []; for (let k = 0; k < n; k++) z.push([0.4 * Math.cos(2.2 * k + 0.3) * 3, 0.9 * Math.sin(2.2 * k + 0.3) * 3]);
    const ev = (x) => { let re = 1, im = 0; for (let k = n - 1; k >= 0; k--) { const r2 = re * x[0] - im * x[1] + c[k], i2 = re * x[1] + im * x[0]; re = r2; im = i2; } return [re, im]; };
    for (let it = 0; it < 500; it++) {
      let moved = 0;
      for (let i = 0; i < n; i++) {
        let [pr, pi] = ev(z[i]);
        let dr = 1, di = 0;
        for (let j = 0; j < n; j++) if (j !== i) {
          const ar = z[i][0] - z[j][0], ai = z[i][1] - z[j][1];
          const r2 = dr * ar - di * ai; di = dr * ai + di * ar; dr = r2;
        }
        const den = dr * dr + di * di || 1e-300;
        const qr = (pr * dr + pi * di) / den, qi = (pi * dr - pr * di) / den;
        z[i][0] -= qr; z[i][1] -= qi; moved = Math.max(moved, Math.abs(qr) + Math.abs(qi));
      }
      if (moved < 1e-15) break;
    }
    // polish each root with Newton on the original polynomial
    for (const r of z) for (let k = 0; k < 4; k++) {
      let pr = 1, pi = 0, dr = 0, di = 0;
      for (let j = n - 1; j >= 0; j--) {
        const ndr = dr * r[0] - di * r[1] + pr, ndi = dr * r[1] + di * r[0] + pi; dr = ndr; di = ndi;
        const npr = pr * r[0] - pi * r[1] + c[j], npi = pr * r[1] + pi * r[0]; pr = npr; pi = npi;
      }
      const den = dr * dr + di * di; if (!den) break;
      r[0] -= (pr * dr + pi * di) / den; r[1] -= (pi * dr - pr * di) / den;
    }
    return z.map(([re, im]) => ({ re, im: Math.abs(im) < 1e-9 ? 0 : im }));
  }

  function eigen(m, v, g) { return roots(charPoly(m, v, g)).sort((a, b) => b.re - a.re || b.im - a.im); }
  function maxRe(m, v, g) { return Math.max(...eigen(m, v, g).map(e => e.re)); }

  // The self-stable speed window: where every eigenvalue has a negative real part.
  // Bisects on the sign changes of the largest real part found on a scan.
  function stableWindow(m, g, vmax = 12) {
    const N = 1200, out = [];
    let prev = maxRe(m, 0, g) < 0, start = prev ? 0 : null;
    for (let i = 1; i <= N; i++) {
      const v = vmax * i / N, s = maxRe(m, v, g) < 0;
      if (s !== prev) {
        let lo = vmax * (i - 1) / N, hi = v;
        for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; ((maxRe(m, mid, g) < 0) === prev) ? lo = mid : hi = mid; }
        const edge = (lo + hi) / 2;
        if (s) start = edge; else { out.push([start, edge]); start = null; }
        prev = s;
      }
    }
    if (prev) out.push([start, Infinity]);
    return out;
  }

  // Integrate one step of the linear equations with an applied lean and steer torque (RK4).
  function step(sys, x, dt, T) {
    const A = sys.A, B = sys.Bin;
    const der = (s) => [s[2], s[3],
      A[2][0] * s[0] + A[2][1] * s[1] + A[2][2] * s[2] + A[2][3] * s[3] + B[0][0] * T[0] + B[0][1] * T[1],
      A[3][0] * s[0] + A[3][1] * s[1] + A[3][2] * s[2] + A[3][3] * s[3] + B[1][0] * T[0] + B[1][1] * T[1]];
    const k1 = der(x);
    const k2 = der(x.map((s, i) => s + dt / 2 * k1[i]));
    const k3 = der(x.map((s, i) => s + dt / 2 * k2[i]));
    const k4 = der(x.map((s, i) => s + dt * k3[i]));
    return x.map((s, i) => s + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  function system(m, v, g) {
    const A = stateMatrix(m, v, g);
    const [[a, b], [c, d]] = m.M, det = a * d - b * c;
    return { A, Bin: [[d / det, -b / det], [-c / det, a / det]], v };
  }

  const api = { BENCHMARK, TMS, clone, matrices, charPoly, roots, eigen, maxRe, stableWindow, system, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Bike = api;
})(this);
