// orbits.js: the circular restricted three-body problem, and a small N-body
// integrator for two co-orbital moons. Plain JS, works in the browser and node.
// Units for the restricted problem: the two big bodies are 1 apart, their total
// mass is 1, one orbit takes 2π. The frame turns with them: the big body (mass
// 1−μ) sits at (−μ, 0), the small one (mass μ) at (1−μ, 0).
const Orbits = (() => {
  'use strict';

  // Accelerations in the rotating frame (Coriolis + centrifugal + gravity).
  function deriv(mu, s, out) {
    const x = s[0], y = s[1], vx = s[2], vy = s[3];
    const dx1 = x + mu, dx2 = x - 1 + mu;
    const r1 = Math.sqrt(dx1 * dx1 + y * y), r2 = Math.sqrt(dx2 * dx2 + y * y);
    const a = (1 - mu) / (r1 * r1 * r1), b = mu / (r2 * r2 * r2);
    out[0] = vx; out[1] = vy;
    out[2] = 2 * vy + x - a * dx1 - b * dx2;
    out[3] = -2 * vx + y - a * y - b * y;
  }

  // Jacobi constant: C = x² + y² + 2(1−μ)/r1 + 2μ/r2 − v². Conserved exactly.
  function jacobi(mu, s) {
    return 2 * potential(mu, s[0], s[1]) - s[2] * s[2] - s[3] * s[3];
  }
  // Effective potential Ω (half of C at zero speed).
  function potential(mu, x, y) {
    const r1 = Math.hypot(x + mu, y), r2 = Math.hypot(x - 1 + mu, y);
    return 0.5 * (x * x + y * y) + (1 - mu) / r1 + mu / r2;
  }

  // The five Lagrange points. L4/L5 are exact; L1–L3 by Newton on the x axis.
  function lagrange(mu) {
    const f = x => {
      const d1 = x + mu, d2 = x - 1 + mu;
      return x - (1 - mu) * d1 / Math.abs(d1) ** 3 - mu * d2 / Math.abs(d2) ** 3;
    };
    const solve = x => {
      for (let i = 0; i < 100; i++) {
        const h = 1e-7, fx = f(x), d = (f(x + h) - f(x - h)) / (2 * h);
        const step = fx / d; x -= step;
        if (Math.abs(step) < 1e-15) break;
      }
      return x;
    };
    const h = Math.cbrt(mu / 3); // Hill radius as the first guess
    const L1 = solve(1 - mu - h), L2 = solve(1 - mu + h), L3 = solve(-1 - 5 * mu / 12);
    const pts = [
      { name: 'L1', x: L1, y: 0 }, { name: 'L2', x: L2, y: 0 }, { name: 'L3', x: L3, y: 0 },
      { name: 'L4', x: 0.5 - mu, y: Math.sqrt(3) / 2 }, { name: 'L5', x: 0.5 - mu, y: -Math.sqrt(3) / 2 }];
    for (const p of pts) p.C = 2 * potential(mu, p.x, p.y);
    return pts;
  }

  // Gascheau's limit: L4 and L5 are linearly stable only for μ below this.
  const GASCHEAU = (1 - Math.sqrt(23 / 27)) / 2;

  // Small-oscillation frequencies at L4 (in units of the orbital frequency).
  function l4Frequencies(mu) {
    const d = 1 - 27 * mu * (1 - mu);
    if (d < 0) return null;
    return [Math.sqrt((1 + Math.sqrt(d)) / 2), Math.sqrt((1 - Math.sqrt(d)) / 2)];
  }

  // Dormand–Prince 5(4) with adaptive steps. Generic over a derivative f(s,out).
  const C2 = 1 / 5, C3 = 3 / 10, C4 = 4 / 5, C5 = 8 / 9;
  const A21 = 1 / 5, A31 = 3 / 40, A32 = 9 / 40, A41 = 44 / 45, A42 = -56 / 15, A43 = 32 / 9,
    A51 = 19372 / 6561, A52 = -25360 / 2187, A53 = 64448 / 6561, A54 = -212 / 729,
    A61 = 9017 / 3168, A62 = -355 / 33, A63 = 46732 / 5247, A64 = 49 / 176, A65 = -5103 / 18656,
    B1 = 35 / 384, B3 = 500 / 1113, B4 = 125 / 192, B5 = -2187 / 6784, B6 = 11 / 84,
    E1 = 71 / 57600, E3 = -71 / 16695, E4 = 71 / 1920, E5 = -17253 / 339200, E6 = 22 / 525, E7 = -1 / 40;
  function makeStepper(n, f) {
    const k1 = new Float64Array(n), k2 = new Float64Array(n), k3 = new Float64Array(n), k4 = new Float64Array(n),
      k5 = new Float64Array(n), k6 = new Float64Array(n), k7 = new Float64Array(n), t = new Float64Array(n),
      y5 = new Float64Array(n);
    let fsal = false;
    // Advance s in place by at most hMax; returns [h actually taken, suggested next h].
    function step(s, h, tol, hMax) {
      if (!fsal) f(s, k1);
      for (;;) {
        if (h > hMax) h = hMax;
        for (let i = 0; i < n; i++) t[i] = s[i] + h * A21 * k1[i];
        f(t, k2);
        for (let i = 0; i < n; i++) t[i] = s[i] + h * (A31 * k1[i] + A32 * k2[i]);
        f(t, k3);
        for (let i = 0; i < n; i++) t[i] = s[i] + h * (A41 * k1[i] + A42 * k2[i] + A43 * k3[i]);
        f(t, k4);
        for (let i = 0; i < n; i++) t[i] = s[i] + h * (A51 * k1[i] + A52 * k2[i] + A53 * k3[i] + A54 * k4[i]);
        f(t, k5);
        for (let i = 0; i < n; i++) t[i] = s[i] + h * (A61 * k1[i] + A62 * k2[i] + A63 * k3[i] + A64 * k4[i] + A65 * k5[i]);
        f(t, k6);
        for (let i = 0; i < n; i++) y5[i] = s[i] + h * (B1 * k1[i] + B3 * k3[i] + B4 * k4[i] + B5 * k5[i] + B6 * k6[i]);
        f(y5, k7);
        let err = 0;
        for (let i = 0; i < n; i++) {
          const e = h * (E1 * k1[i] + E3 * k3[i] + E4 * k4[i] + E5 * k5[i] + E6 * k6[i] + E7 * k7[i]);
          const sc = tol * (1 + Math.max(Math.abs(s[i]), Math.abs(y5[i])));
          err = Math.max(err, Math.abs(e) / sc);
        }
        if (err <= 1 || h < 1e-12) {
          for (let i = 0; i < n; i++) { s[i] = y5[i]; k1[i] = k7[i]; }
          fsal = true;
          const grow = err === 0 ? 5 : Math.min(5, 0.9 * Math.pow(err, -0.2));
          return [h, h * grow];
        }
        h *= Math.max(0.1, 0.9 * Math.pow(err, -0.2));
      }
    }
    return { step, reset() { fsal = false; } };
  }

  // A particle in the restricted problem. advance(dt) moves it exactly dt in time.
  function Particle(mu, x, y, vx, vy, tol = 1e-10) {
    const s = new Float64Array([x, y, vx, vy]);
    const st = makeStepper(4, (q, o) => deriv(mu, q, o));
    let h = 1e-3;
    return {
      s, t: 0, mu,
      advance(dt) {
        let left = dt;
        while (left > 1e-14) {
          const [taken, next] = st.step(s, h, tol, left);
          left -= taken; this.t += taken; h = next;
          const r2 = Math.hypot(s[0] - 1 + mu, s[1]), r1 = Math.hypot(s[0] + mu, s[1]);
          if (r1 < 1e-4 || (mu > 0 && r2 < 2e-5)) { this.crashed = true; return; }
        }
      }
    };
  }

  // From the rotating frame to the fixed (inertial) one at time t.
  function toInertial(x, y, t) {
    const c = Math.cos(t), s = Math.sin(t);
    return [x * c - y * s, x * s + y * c];
  }

  // N bodies, planar, centred on the barycentre. bodies: [{m, x, y, vx, vy}], G = 1.
  function NBody(bodies, tol = 1e-12) {
    const n = bodies.length, s = new Float64Array(4 * n), m = bodies.map(b => b.m);
    bodies.forEach((b, i) => { s[4 * i] = b.x; s[4 * i + 1] = b.y; s[4 * i + 2] = b.vx; s[4 * i + 3] = b.vy; });
    const f = (q, o) => {
      for (let i = 0; i < n; i++) { o[4 * i] = q[4 * i + 2]; o[4 * i + 1] = q[4 * i + 3]; o[4 * i + 2] = 0; o[4 * i + 3] = 0; }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const dx = q[4 * j] - q[4 * i], dy = q[4 * j + 1] - q[4 * i + 1];
        const r2 = dx * dx + dy * dy, inv = 1 / (r2 * Math.sqrt(r2));
        o[4 * i + 2] += m[j] * dx * inv; o[4 * i + 3] += m[j] * dy * inv;
        o[4 * j + 2] -= m[i] * dx * inv; o[4 * j + 3] -= m[i] * dy * inv;
      }
    };
    const st = makeStepper(4 * n, f);
    let h = 1e-3;
    return {
      s, m, t: 0,
      advance(dt) {
        let left = dt;
        while (left > 1e-14) { const [taken, next] = st.step(s, h, tol, left); left -= taken; this.t += taken; h = next; }
      }
    };
  }

  return { deriv, jacobi, potential, lagrange, GASCHEAU, l4Frequencies, Particle, NBody, toInertial, makeStepper };
})();
if (typeof module !== 'undefined') module.exports = Orbits;
