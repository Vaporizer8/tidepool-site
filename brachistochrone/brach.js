// Quickest way down: the maths behind the page. Works in Node and the browser.
// Coordinates in metres: x to the right, y DOWNWARDS (depth below the start A = (0,0)).
(function (root) {
  const G = 9.81;

  // The cycloid from A through B = (bx, by): x = r(φ − sin φ), y = r(1 − cos φ), φ from 0 to φB.
  // (φ − sin φ)/(1 − cos φ) rises from 0 to infinity on (0, 2π), so bisection finds φB.
  function cycloidFit(bx, by) {
    const want = bx / by;
    let lo = 1e-9, hi = 2 * Math.PI - 1e-9;
    for (let i = 0; i < 200; i++) {
      const m = (lo + hi) / 2;
      if ((m - Math.sin(m)) / (1 - Math.cos(m)) < want) lo = m; else hi = m;
    }
    const phiB = (lo + hi) / 2, r = by / (1 - Math.cos(phiB));
    // On a cycloid released from its cusp, φ grows at a steady rate √(g/r), so T = φB·√(r/g).
    return { r, phiB, T: phiB * Math.sqrt(r / G), depth: phiB > Math.PI ? 2 * r : by };
  }
  function cycloidPoints(c, n) {
    const p = [];
    for (let i = 0; i <= n; i++) {
      const f = c.phiB * i / n;
      p.push([c.r * (f - Math.sin(f)), c.r * (1 - Math.cos(f))]);
    }
    return p;
  }
  // A circle through A and B whose centre is level with A, so it also starts straight down.
  function circlePoints(bx, by, n) {
    const cx = (bx * bx + by * by) / (2 * bx), R = cx;
    const tB = Math.atan2(by, bx - cx), p = [];
    for (let i = 0; i <= n; i++) {
      const t = Math.PI + (tB - Math.PI) * i / n;
      p.push([cx + R * Math.cos(t), R * Math.sin(t)]);
    }
    p[0] = [0, 0]; p[n] = [bx, by];
    return p;
  }
  function linePoints(bx, by) { return [[0, 0], [bx, by]]; }

  // A bead sliding without friction along a polyline. On each straight piece the acceleration is constant,
  // so the time is exactly 2L/(v1 + v2), with v = √(2gy) from energy.
  function lane(pts) {
    const n = pts.length, t = [0], v = [0];
    let stall = null;
    for (let i = 1; i < n; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
      const L = Math.hypot(x2 - x1, y2 - y1);
      const v1 = v[i - 1];
      if (y2 < 0) { // can't climb above the start: find where it stops on this piece
        const a = (2 * G * y2 - v1 * v1) / (2 * L); // negative
        const s = L > 0 ? v1 * v1 / (2 * -a) : 0;
        const k = L > 0 ? s / L : 0;
        stall = { seg: i - 1, t: t[i - 1] + (a !== 0 ? v1 / -a : 0), at: [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k] };
        break;
      }
      const v2 = Math.sqrt(2 * G * y2);
      if (L === 0) { t.push(t[i - 1]); v.push(v2); continue; }
      if (v1 + v2 === 0) { stall = { seg: i - 1, t: t[i - 1], at: [x1, y1] }; break; }
      t.push(t[i - 1] + 2 * L / (v1 + v2)); v.push(v2);
    }
    return { pts, t, v, stall, T: stall ? Infinity : t[n - 1] };
  }
  // Where the bead is at time τ.
  function posAt(ln, tau) {
    const { pts, t, v, stall } = ln;
    if (stall && tau >= stall.t) return { p: stall.at, done: 'stall' };
    const last = t.length - 1;
    if (!stall && tau >= t[last]) return { p: pts[pts.length - 1], done: 'home' };
    let lo = 0, hi = last;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= tau) lo = m; else hi = m; }
    const i = lo, [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, y2 - y1);
    if (L === 0) return { p: [x1, y1] };
    const v1 = v[i], v2e = 2 * G * y2 - v1 * v1;
    const a = v2e / (2 * L);
    const dt = tau - t[i];
    const s = Math.min(L, Math.max(0, v1 * dt + a * dt * dt / 2));
    return { p: [x1 + (x2 - x1) * s / L, y1 + (y2 - y1) * s / L] };
  }

  // ---- Bending a slide by computer: x positions fixed, depths free, RProp on the exact descent time.
  function nodesX(bx, n) { const xs = []; for (let i = 0; i <= n; i++) xs.push(bx * (i / n) ** 2); return xs; }
  function timeOf(xs, ys) {
    let T = 0, vp = 0;
    for (let i = 1; i < xs.length; i++) {
      const v = Math.sqrt(2 * G * Math.max(ys[i], 0));
      T += 2 * Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]) / (vp + v);
      vp = v;
    }
    return T;
  }
  // dT/dy_j: only the two pieces that touch node j depend on it.
  function grad(xs, ys) {
    const n = xs.length - 1, g = new Float64Array(n + 1);
    const vel = ys.map(y => Math.sqrt(2 * G * Math.max(y, 0)));
    for (let i = 1; i <= n; i++) { // piece from i−1 to i
      const dx = xs[i] - xs[i - 1], dy = ys[i] - ys[i - 1], L = Math.hypot(dx, dy);
      const V = vel[i - 1] + vel[i];
      // T_i = 2L/V
      const dLdy2 = dy / L, dLdy1 = -dy / L;
      const dv2 = vel[i] > 0 ? G / vel[i] : 0, dv1 = vel[i - 1] > 0 ? G / vel[i - 1] : 0;
      g[i] += 2 * dLdy2 / V - 2 * L * dv2 / (V * V);
      g[i - 1] += 2 * dLdy1 / V - 2 * L * dv1 / (V * V);
    }
    g[0] = 0; g[n] = 0;
    return g;
  }
  function makeBender(xs, ys) {
    const n = xs.length - 1;
    return { xs, ys: ys.slice(), step: new Float64Array(n + 1).fill(0.01), prev: new Float64Array(n + 1), rounds: 0 };
  }
  function bend(b, rounds) {
    const n = b.xs.length - 1;
    for (let r = 0; r < rounds; r++) {
      const g = grad(b.xs, b.ys);
      for (let i = 1; i < n; i++) {
        const s = g[i] * b.prev[i];
        if (s > 0) b.step[i] = Math.min(b.step[i] * 1.2, 0.2);
        else if (s < 0) { b.step[i] = Math.max(b.step[i] * 0.5, 1e-9); g[i] = 0; }
        if (g[i] !== 0) b.ys[i] = Math.max(1e-6, b.ys[i] - Math.sign(g[i]) * b.step[i]);
        b.prev[i] = g[i];
      }
      b.rounds++;
    }
    return timeOf(b.xs, b.ys);
  }

  // ---- Huygens's bowl. Cycloid bowl x = r(φ − sin φ), y = r(1 + cos φ) measured UP from the bottom (φ in 0..2π).
  // Arc length from the bottom s = 4r cos(φ/2); the motion is s'' = −(g/4r)s, so every bead reaches the bottom at
  // π√(r/g), whatever its height.
  function cycloidBowlAt(r, s) { // s > 0 on the left
    const f = s >= 0 ? 2 * Math.acos(Math.min(1, s / (4 * r))) : 2 * Math.PI - 2 * Math.acos(Math.min(1, -s / (4 * r)));
    return [r * (f - Math.sin(f)) - Math.PI * r, r * (1 + Math.cos(f))];
  }
  function heightToS(r, h) { // height above the bottom → arc length on the left
    // y = r(1 + cos φ) = h  →  cos φ = h/r − 1, s = 4r cos(φ/2) = 4r √((1 + cos φ)/2) = 4r √(h/2r)
    return 4 * r * Math.sqrt(h / (2 * r));
  }
  // Circle bowl of radius R: a pendulum, θ'' = −(g/R) sin θ, by RK4.
  function pendulumStep(st, R, dt) {
    const f = (th, w) => [w, -G / R * Math.sin(th)];
    const [a1, b1] = f(st[0], st[1]);
    const [a2, b2] = f(st[0] + a1 * dt / 2, st[1] + b1 * dt / 2);
    const [a3, b3] = f(st[0] + a2 * dt / 2, st[1] + b2 * dt / 2);
    const [a4, b4] = f(st[0] + a3 * dt, st[1] + b3 * dt);
    return [st[0] + dt * (a1 + 2 * a2 + 2 * a3 + a4) / 6, st[1] + dt * (b1 + 2 * b2 + 2 * b3 + b4) / 6];
  }

  // ---- Bernoulli's light: layers of glass, speed in each set by its depth, Snell's law sin θ / v constant.
  // Returns the ray through `layers` equal layers down to depth by that lands at bx (bisection on the constant).
  function lightRay(bx, by, layers) {
    const d = by / layers, vs = [];
    for (let k = 0; k < layers; k++) vs.push(Math.sqrt(2 * G * (k + 0.5) * d));
    const trace = K => {
      const p = [[0, 0]]; let x = 0;
      for (let k = 0; k < layers; k++) {
        const s = K * vs[k];
        if (s >= 1) return null;
        x += d * s / Math.sqrt(1 - s * s);
        p.push([x, (k + 1) * d]);
      }
      return p;
    };
    let lo = 0, hi = 1 / vs[layers - 1];
    for (let i = 0; i < 100; i++) {
      const m = (lo + hi) / 2, p = trace(m);
      if (p && p[p.length - 1][0] < bx) lo = m; else hi = m;
    }
    return trace(lo);
  }

  const api = { G, cycloidFit, cycloidPoints, circlePoints, linePoints, lane, posAt, nodesX, timeOf, grad, makeBender, bend,
    cycloidBowlAt, heightToS, pendulumStep, lightRay };
  if (typeof module !== 'undefined') module.exports = api; else root.Brach = api;
})(this);
