// Escapements: an oscillator (pendulum or foliot), a driven wheel, and two pallets.
// Plain JS, runs in the browser and under Node.
//
// Model
//  - The oscillator has angle th. Pendulum: th'' = -w0^2 sin th - g th' + tau.
//    Foliot: no gravity, the same damping. Everything is per unit moment of inertia.
//  - The wheel is pushed forward by a constant torque T (the weight) and has no
//    inertia of its own: at every instant it sits as far forward as the pallets
//    let it. When a tooth slides off a pallet, the wheel jumps forward until the
//    next tooth hits a pallet (the drop, heard as the tick).
//  - Contact is a tooth tip (a point) against pallet edges (lines and arcs) drawn
//    in the oscillator's frame. The contact force is found from the wheel's torque
//    balance, with Coulomb friction mu along the face, and turned into a torque on
//    the oscillator about its pivot.
// So recoil, dead locking and impulse are not programmed in: they come out of the
// pallet shapes.

(function (root) {
'use strict';
const D2R = Math.PI / 180;
const TAU = 2 * Math.PI;

function rot(p, c, a) { // rotate point p about c by angle a
  const s = Math.sin(a), co = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1];
  return [c[0] + co * x - s * y, c[1] + s * x + co * y];
}
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

// ---------- anchor-type escapements (recoil anchor and deadbeat) ----------
// Escape wheel: centre (0,0), tip radius 1, 30 teeth, turns clockwise as phi grows.
// Anchor pivot A above, placed by the tangent construction for pallets that span
// 7.5 teeth (90 degrees), so a tooth at a pallet moves straight at the pivot.
function anchorGeometry(o) {
  const N = 30, p = TAU / N, R = 1;
  const span = 7.5 * p, beta = span / 2;
  const A = [0, R / Math.cos(beta)];
  // tooth i is i pitches ahead of tooth 0 (further clockwise)
  const tip = (i, phi) => { const a = Math.PI / 2 + beta - i * p - phi; return [R * Math.cos(a), R * Math.sin(a)]; };
  const dtip = (i, phi) => { const a = Math.PI / 2 + beta - i * p - phi; return [R * Math.sin(a), -R * Math.cos(a)]; };
  const polar = q => [Math.atan2(q[1] - A[1], q[0] - A[0]), Math.hypot(q[0] - A[0], q[1] - A[1])];
  const fromPolar = (ang, r) => [A[0] + r * Math.cos(ang), A[1] + r * Math.sin(ang)];
  // tooth 0 sits at the left tangent point when phi = 0
  const w = o.lift * p / 2, d = p / 2 - w; // wheel travel during impulse, and drop
  const phi1 = -w / 2;            // entry locks tooth 0 here
  const phi2 = phi1 + w + d;      // exit locks tooth 7 here
  const tE0 = polar(tip(0, phi1)), tE1 = polar(tip(0, phi1 + w));
  const tX0 = polar(tip(7, phi2)), tX1 = polar(tip(7, phi2 + w));
  const pallets = [];
  const arcPts = (a0, a1, r, n) => { const out = []; for (let k = 0; k <= n; k++) out.push(fromPolar(a0 + (a1 - a0) * k / n, r)); return out; };
  const th = o.angles; // {uE, rE, uX, rX, lockLen}
  const width = Math.abs(tE0[1] - tE1[1]);
  if (o.dead) {
    // entry: tooth outside, pushing toward A. Locking face = arc of radius r_o
    const cE = tE0[0] - th.uE, rE = tE1[0] - th.rE;
    const rOut = tE0[1], rIn = tE1[1];
    const back = cE + th.lockLen;
    const entry = [...arcPts(back, cE, rOut, 10), ...arcPts(rE, back, rIn, 10)];
    // exit: tooth inside, pushing away from A. Locking face = arc of radius r_i
    const cX = tX0[0] - th.uX, rX = tX1[0] - th.rX;
    const xIn = tX0[1], xOut = tX1[1];
    const backX = cX - th.lockLen;
    const exit = [...arcPts(backX, cX, xIn, 10), ...arcPts(rX, backX, xOut, 10)];
    pallets.push({ pts: entry, name: 'entry' }, { pts: exit, name: 'exit' });
  } else {
    // recoil anchor: straight faces. The tooth lands at (landing angle) and leaves at
    // (release angle); beyond the landing point the face keeps a gentler slope so an
    // overswing drives the wheel backwards.
    const k = o.recoilSlope; // 1 = one flat face
    const lineFace = (a0, r0, a1, r1, ext) => { // from release (a1,r1) through landing (a0,r0) and on
      const da = a0 - a1, dr = r0 - r1;
      return [fromPolar(a1, r1), fromPolar(a0, r0), fromPolar(a0 + ext * Math.sign(da), r0 + k * dr / Math.abs(da) * ext)];
    };
    const eL = tE0[0] - th.rX, eR = tE1[0] - th.rE; // entry lands when exit releases (th = rX)
    const fE = lineFace(eL, tE0[1], eR, tE1[1], th.lockLen);
    const xL = tX0[0] - th.rE, xR = tX1[0] - th.rX;
    const fX = lineFace(xL, tX0[1], xR, tX1[1], th.lockLen);
    // close each face into a thick pallet behind it (toward/away from A)
    // the back of each pallet stays on the release radius, so a tooth that has
    // just dropped off is never caught again by the pallet swinging back
    const entry = [fE[0], fE[1], fE[2], fromPolar(polar(fE[2])[0], tE1[1])];
    const exit = [fX[0], fX[1], fX[2], fromPolar(polar(fX[2])[0], tX1[1])];
    pallets.push({ pts: entry, name: 'entry' }, { pts: exit, name: 'exit' });
  }
  return { kind: 'anchor', N, p, R, A, tip, dtip, pallets, width,
    teethNear: phi => { // the teeth that could touch a pallet
      const out = [];
      for (const i0 of [0, 7]) { const base = i0 + Math.round(((i0 === 0 ? phi1 : phi2) - phi) / p);
        for (let j = base - 1; j <= base + 1; j++) out.push(j); }
      return out;
    },
    layerOf: () => 0 };
}

// ---------- verge: crown wheel and two flags on the verge ----------
// Looking along the verge: the crown wheel's tooth tips all run along the line
// y = -e. Teeth near the top of the wheel run one way (+x), teeth near the bottom
// run the other way (-x). Each flag only meets the teeth of its own row.
function vergeGeometry(o) {
  const N = o.teeth, p = TAU / N, R = 1, e = o.e, L = o.flagLen, fw = 0.035;
  const A = [0, 0];
  const psi = (i, phi) => i * p + phi;
  const tip = (i, phi) => [-R * Math.cos(psi(i, phi)), -e];
  const dtip = (i, phi) => [R * Math.sin(psi(i, phi)), 0];
  const layerOfTooth = (i, phi) => { const s = Math.sin(psi(i, phi)); return s > 0.55 ? 1 : (s < -0.55 ? -1 : 0); };
  const flag = (ang, layer) => {
    const c = Math.cos(ang), s = Math.sin(ang), nx = -s * fw / 2, ny = c * fw / 2;
    return { pts: [[nx, ny], [L * c + nx, L * s + ny], [L * c - nx, L * s - ny], [-nx, -ny]], layer, name: layer > 0 ? 'top' : 'bottom' };
  };
  const a = o.palletAngle / 2;
  const pallets = [flag(-Math.PI / 2 + a, 1), flag(-Math.PI / 2 - a, -1)];
  return { kind: 'verge', N, p, R, A, e, L, tip, dtip, pallets, psi,
    teethNear: phi => { const out = []; for (let i = 0; i < N; i++) if (layerOfTooth(i, phi)) out.push(i); return out; },
    layerOfTooth };
}

// ---------- the four escapements ----------
const DESIGNS = {
  foliot: { name: 'Verge and foliot', osc: 'foliot', geom: () => vergeGeometry({ teeth: 15, e: 0.3, flagLen: 0.5, palletAngle: 100 * D2R }),
    amp: 30, Q: 8, mu: 0.15, T: 6 },
  verge: { name: 'Verge pendulum', osc: 'pendulum', geom: () => vergeGeometry({ teeth: 15, e: 0.3, flagLen: 0.5, palletAngle: 100 * D2R }),
    amp: 40, Q: 60, mu: 0.15, T: 2 },
  anchor: { name: 'Recoil anchor', osc: 'pendulum', geom: () => anchorGeometry({ dead: false, lift: 0.8, recoilSlope: 0.5,
      angles: { rE: 1.6 * D2R, rX: -1.6 * D2R, lockLen: 5 * D2R } }), amp: 2.5, Q: 2000, mu: 0.12, T: 2.5e-4 },
  deadbeat: { name: 'Deadbeat', osc: 'pendulum', geom: () => anchorGeometry({ dead: true, lift: 0.8,
      angles: { uE: -0.6 * D2R, rE: 1.4 * D2R, uX: 0.6 * D2R, rX: -1.4 * D2R, lockLen: 4 * D2R } }), amp: 2.1, Q: 2000, mu: 0.12, T: 2e-4 }
};

// ---------- the simulation ----------
function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

class Clock {
  constructor(key, opts = {}) {
    const d = DESIGNS[key];
    this.key = key; this.d = d; this.g = d.geom();
    this.w0 = Math.PI;                 // seconds pendulum: 2 s period when free and small
    this.gamma = this.w0 / d.Q;
    this.mu = opts.mu ?? d.mu;
    this.T = opts.T ?? d.T;
    this.th = (opts.amp ?? d.amp) * D2R; this.om = 0; this.t = 0;
    this.phi = 0; this.contact = null; this.ticks = 0; this.lastTick = null;
    this.tripped = false;
    this.setTheta(this.th);
    this.phi = this.resolve(this.th, -this.g.p / 2);
  }
  setTheta(th) {
    this.th = th; const A = this.g.A;
    this.palW = this.g.pallets.map(pl => ({ pts: pl.pts.map(q => rot(q, A, th)), layer: pl.layer, name: pl.name }));
  }
  palletsAt(th) { const A = this.g.A; return this.g.pallets.map(pl => ({ pts: pl.pts.map(q => rot(q, A, th)), layer: pl.layer, name: pl.name })); }
  // which pallet (index) a tooth tip penetrates at wheel phi, or -1
  pen(pals, phi) {
    const g = this.g;
    for (const i of g.teethNear(phi)) {
      const P = g.tip(i, phi), lay = g.kind === 'verge' ? g.layerOfTooth(i, phi) : 0;
      for (let k = 0; k < pals.length; k++) {
        if (g.kind === 'verge' && pals[k].layer !== lay) continue;
        if (inside(P, pals[k].pts)) return k;
      }
    }
    return -1;
  }
  // wheel position for oscillator angle th, starting from guess phi0
  resolve(th, phi0) {
    const pals = this.palletsAt(th), p = this.g.p;
    let lo, hi;
    if (this.pen(pals, phi0) >= 0) { // pushed back (recoil): search backward for a free position
      let d = 1e-7; lo = phi0 - d;
      while (this.pen(pals, lo) >= 0 && d < p) { d *= 2; lo = phi0 - d; }
      hi = phi0;
    } else { // free: run forward until a tooth meets a pallet
      lo = phi0; const h = p / 64; let s = 0;
      hi = lo + h;
      while (this.pen(pals, hi) < 0) { lo = hi; hi += h; if (++s > 256) { this.tripped = true; return hi; } }
    }
    for (let k = 0; k < 40 && hi - lo > 1e-12; k++) { const m = (lo + hi) / 2; if (this.pen(pals, m) >= 0) hi = m; else lo = m; }
    this._pals = pals; this._hit = this.pen(pals, hi);
    return lo;
  }
  // torque the wheel puts on the oscillator, with friction; also returns contact info
  torque(dphi_dth) {
    const g = this.g, pals = this._pals, phi = this.phi;
    let best = null;
    for (const i of g.teethNear(phi)) {
      const P = g.tip(i, phi), lay = g.kind === 'verge' ? g.layerOfTooth(i, phi) : 0;
      for (let k = 0; k < pals.length; k++) {
        if (g.kind === 'verge' && pals[k].layer !== lay) continue;
        const pts = pals[k].pts;
        for (let j = 0; j < pts.length; j++) {
          const a = pts[j], b = pts[(j + 1) % pts.length];
          const ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
          let s = ((P[0] - a[0]) * ex + (P[1] - a[1]) * ey) / l2; s = Math.max(0, Math.min(1, s));
          const dx = P[0] - a[0] - s * ex, dy = P[1] - a[1] - s * ey, dist = Math.hypot(dx, dy);
          if (!best || dist < best.dist) best = { dist, i, k, j, P, e: [ex, ey], l: Math.sqrt(l2) };
        }
      }
    }
    if (!best || best.dist > 1e-4) { this.contact = null; return 0; }
    const dP = g.dtip(best.i, phi), sp = Math.hypot(dP[0], dP[1]);
    const u = [dP[0] / sp, dP[1] / sp];
    const t = [best.e[0] / best.l, best.e[1] / best.l];
    let n = [-t[1], t[0]];
    if (n[0] * u[0] + n[1] * u[1] > 0) n = [-n[0], -n[1]]; // normal points out of the pallet, against the tooth
    const Fd = this.T / sp;
    // sliding of tooth over pallet, along the face
    const A = g.A, r = [best.P[0] - A[0], best.P[1] - A[1]];
    const vt = [u[0] * sp * dphi_dth * this.om, u[1] * sp * dphi_dth * this.om];
    const vp = [-r[1] * this.om, r[0] * this.om];
    const vrel = (vt[0] - vp[0]) * t[0] + (vt[1] - vp[1]) * t[1];
    const sgn = -Math.tanh(vrel / 2e-3); // smoothed Coulomb friction (a sharp switch chatters at this step size)
    const m = [n[0] + this.mu * sgn * t[0], n[1] + this.mu * sgn * t[1]];
    let den = m[0] * u[0] + m[1] * u[1];
    if (den > -0.05) den = -0.05;
    const N = -Fd / den;
    const F = [N * m[0], N * m[1]]; // force on tooth; the pallet gets -F
    this.contact = { tooth: best.i, pallet: best.k, P: best.P, N };
    return cross(r, [-F[0], -F[1]]);
  }
  // One step of semi-implicit Euler. If the contact force jumps during the step (a
  // drop, or a tooth reaching the corner of a pallet), the step is redone in 32
  // small steps, so events don't snap to the time grid. Without this, a verge
  // locks its period to a whole number of steps.
  step(dt) {
    const s = this._save();
    const tau0 = this._tau ?? this.torque(this._k ?? 0);
    const pal0 = this.contact ? this.contact.pallet : null;
    this._advance(dt, tau0, pal0);
    const tau1 = this.torque(this._k);
    const pal1 = this.contact ? this.contact.pallet : null;
    if (pal1 !== pal0 || Math.abs(tau1 - tau0) > 0.5 * this.T) {
      this._restore(s);
      const n = 32;
      for (let i = 0; i < n; i++) { const pal = this.contact ? this.contact.pallet : null; this._advance(dt / n, this.torque(this._k ?? 0), pal); }
      this._tau = this.torque(this._k);
    } else this._tau = tau1;
  }
  _save() { return [this.th, this.om, this.phi, this.t, this.contact, this._k, this._pals, this._hit, this.ticks, this.lastTick, this._tau]; }
  _restore(s) { [this.th, this.om, this.phi, this.t, this.contact, this._k, this._pals, this._hit, this.ticks, this.lastTick, this._tau] = s; }
  _advance(dt, tau, prevPal) {
    const grav = this.d.osc === 'pendulum' ? -this.w0 * this.w0 * Math.sin(this.th) : 0;
    this.om += dt * (grav - this.gamma * this.om + tau);
    const th0 = this.th, phi0 = this.phi;
    this.th += dt * this.om; this.t += dt;
    this.phi = this.resolve(this.th, this.phi);
    const dth = this.th - th0;
    this._k = Math.abs(dth) > 1e-14 ? (this.phi - phi0) / dth : 0;
    if (Math.abs(this.phi - phi0) > this.g.p * 0.05) this._k = 0; // a drop, not sliding
    const hit = this._hit;
    if (prevPal !== null && hit >= 0 && hit !== prevPal) { this.ticks++; this.lastTick = { t: this.t, pallet: hit, drop: this.phi - phi0 }; }
  }
}

// Run until steady and measure period and amplitude.
function measure(key, T, opts = {}) {
  const dt = opts.dt ?? 5e-4;
  const c = new Clock(key, { T, amp: opts.amp, mu: opts.mu });
  const settle = opts.settle ?? 60, cycles = opts.cycles ?? 10;
  let tEnd = settle; while (c.t < tEnd && !c.tripped) c.step(dt);
  // upward zero crossings
  const ups = []; let amp = 0, prev = c.th, n = 0;
  while (ups.length < cycles + 1 && n++ < 4e6 && !c.tripped) {
    c.step(dt); amp = Math.max(amp, Math.abs(c.th));
    if (prev < 0 && c.th >= 0) ups.push(c.t - dt * c.th / (c.th - prev));
    prev = c.th;
  }
  if (ups.length < 2) return { period: NaN, amp: amp / D2R, tripped: c.tripped };
  return { period: (ups[ups.length - 1] - ups[0]) / (ups.length - 1), amp: amp / D2R, tripped: c.tripped };
}

// exact period of a free pendulum with amplitude A (rad), in units of the small-swing period
function circular(A) { let a = 1, b = Math.cos(A / 2); for (let i = 0; i < 30; i++) { const m = (a + b) / 2; b = Math.sqrt(a * b); a = m; } return 1 / a; }

const api = { DESIGNS, Clock, measure, circular, anchorGeometry, vergeGeometry, D2R };
if (typeof module !== 'undefined') module.exports = api; else root.Esc = api;
})(typeof window !== 'undefined' ? window : globalThis);
