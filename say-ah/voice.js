// Say ah: a voice computed from the shape of a mouth.
// 1. shape(pose): a side view of a head. Rays cast from the roof of the mouth to the tongue give the width
//    of the airway, and the widths become the areas of 44 short pipes.
// 2. response(tube, f): what that pipe does to each frequency, worked out exactly.
// 3. Voice: the same pipe running in time. Pressure waves travel up and down it and split at every joint
//    (Kelly and Lochbaum's scheme), driven by vocal folds and by hiss wherever the air is squeezed.
// Runs in the page, in an audio worklet and in Node (check.js). Lengths are in cm, areas in cm².
(function (root) {
'use strict';
const N = 44, NN = 28, C = 35000, RHO = 0.00114, NU = 0.15;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// ---------- the head ----------
// roof of the mouth and back of the throat, from just above the vocal folds to the edge of the upper teeth
const WALL = [[0.1, 0], [0.05, 1.5], [0, 3], [0, 4.5], [0, 6], [0.02, 7.1], [0.25, 8.2], [0.8, 9.15], [1.65, 9.9], [2.75, 10.3], [3.9, 10.35], [4.9, 10.05], [5.6, 9.45], [6, 8.8], [6.3, 8.25], [6.45, 7.75]];
const FOCUS = [3.1, 6], BACK = 1.6;
function spline(P, per) {
  const o = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, u = t * t, v = u * t;
      o.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v)));
    }
  }
  o.push(P[P.length - 1]); return o;
}
const WPTS = spline(WALL, 4);
const RAYS = [];
for (let i = 0; i < WPTS.length; i += 1) {
  const [x, y] = WPTS[i]; let dx, dy;
  if (y < 6 && x < 1) { dx = 1; dy = 0; }
  else {
    dx = FOCUS[0] - x; dy = FOCUS[1] - y;
    const m = clamp((x - 2.6) / 2, 0, 1), l = Math.hypot(dx, dy); // toward the front the rays turn straight down
    dx = dx / l * (1 - m); dy = dy / l * (1 - m) - m;
  }
  const l = Math.hypot(dx, dy); RAYS.push([x, y, dx / l, dy / l]);
}

// tx, ty: middle of the tongue · tip: 0 resting, 1 touching the ridge behind the teeth · curl: tip pulled back
// lip: how far the lips are open (cm) · round: 0 spread, 1 pushed out · collar: area just above the vocal folds
// nose: opening behind the soft palate · side: 1 lets air past the sides of the tongue (for l) · size: scale of the whole head
const REST = { tx: 3.3, ty: 6.1, tip: 0.1, curl: 0, lip: 1, round: 0.3, collar: 0.5, nose: 0, side: 0, size: 1 };
const LIMITS = { tx: [2.2, 4.6], ty: [4.4, 8.6], tip: [0, 1], curl: [0, 1], lip: [0, 2.6], round: [0, 1], collar: [0.15, 2], nose: [0, 1], side: [0, 1], size: [0.45, 1.5] };
const R = 2.15, tongue = [];
function tongueLine(p) {
  const jaw = 0.25 + 0.75 * Math.max(0, p.lip), floor = 6.5 - 0.8 * jaw;
  const bx = p.tx, by = p.ty, T = tongue; T.length = 0;
  T.push([2.3, 0.2], [2.2 + 0.1 * (bx - 3.3), 1.6]);
  const rootx = clamp(bx - R * 0.92, 0.1, 9), k = [2.0 + 0.45 * (bx - 3.3), 3];
  T.push(k, [rootx * 0.75 + k[0] * 0.25, Math.max(3.6, by - 1.3)]);
  for (const a of [185, 160, 135, 112, 90, 68]) T.push([bx + R * Math.cos(a * Math.PI / 180), by + R * Math.sin(a * Math.PI / 180)]);
  // the blade runs from the front of the body to the tip
  const sx = bx + R * Math.cos(0.72), sy = by + R * Math.sin(0.72);
  const restx = clamp(bx + 2.65, 5.1, 6.1), resty = Math.min(by + 0.9, 7.35 - 0.55 * jaw + 0.25);
  const hx = 6.0 - 1.15 * p.curl, hy = 8.95 + 0.75 * p.curl;
  const e = p.tip, px = restx + (hx - restx) * e, py = resty + (hy - resty) * e;
  T.push([(sx * 0.55 + px * 0.45), (sy * 0.55 + py * 0.45) + 0.12 + 0.15 * e], [px - 0.2, py - 0.02], [px + 0.06, py - 0.22], [px - 0.25, py - 0.6]);
  T.push([Math.min(px - 0.35, 5.7), Math.min(floor, py - 0.65)], [6.2, Math.min(floor, py - 0.65)], [6.3, 7.45 - 0.75 * jaw], [6.75, 7.45 - 0.75 * jaw]);
  return T;
}
const D = new Float64Array(RAYS.length), MX = new Float64Array(RAYS.length + 1), MY = new Float64Array(RAYS.length + 1), S = new Float64Array(RAYS.length + 3), AR = new Float64Array(RAYS.length + 3);
function shape(pose, out) {
  const p = pose, T = tongueLine(p), n = RAYS.length;
  out = out || { area: new Float64Array(N), length: 17, nose: 0, ridge: 0 };
  for (let i = 0; i < n; i++) {
    const [wx, wy, dx, dy] = RAYS[i], ox = wx - dx * BACK, oy = wy - dy * BACK; let best = 3 + BACK;
    for (let j = 0; j < T.length - 1; j++) {
      const ax = T[j][0], ay = T[j][1], ex = T[j + 1][0] - ax, ey = T[j + 1][1] - ay, det = dx * ey - dy * ex;
      if (det > -1e-9 && det < 1e-9) continue;
      const t = ((ax - ox) * ey - (ay - oy) * ex) / det, u = ((ax - ox) * dy - (ay - oy) * dx) / det;
      if (u >= 0 && u <= 1 && t >= 0 && t < best) best = t;
    }
    D[i] = Math.max(0, best - BACK);
  }
  // the line down the middle of the airway, and the area at each step along it
  let s = 0; const cs = p.size;
  for (let i = 0; i < n; i++) {
    MX[i] = RAYS[i][0] + RAYS[i][2] * D[i] / 2; MY[i] = RAYS[i][1] + RAYS[i][3] * D[i] / 2;
    if (i) s += Math.min(0.62, Math.hypot(MX[i] - MX[i - 1], MY[i] - MY[i - 1]));
    S[i] = s;
    const f = clamp((RAYS[i][1] - 5) / 4, 0, 1), alpha = RAYS[i][0] < 1 ? 1.9 - 0.2 * f : 1.7;
    let a = alpha * Math.pow(D[i], 1.5);
    if (p.side > 0 && RAYS[i][0] > 4.5) a = Math.max(a, 0.42 * p.side);
    const c = clamp((s - 2) / 1.2, 0, 1); // the collar: a narrow pipe of about 2 cm above the vocal folds
    a = p.collar * (1 - c) + a * c;
    AR[i] = a;
  }
  const w = 4.3 - 3 * p.round, la = Math.PI / 4 * Math.max(0, p.lip) * w, lipLen = 0.55 + 1.15 * p.round;
  S[n] = s + 0.35; AR[n] = Math.min(la, AR[n - 1] * 0.5 + la * 0.5); S[n + 1] = s + 0.35 + lipLen; AR[n + 1] = la;
  const L = S[n + 1]; let j = 0, ridge = 0;
  for (let i = 0; i < N; i++) {
    const q = (i + 0.5) / N * L; while (j < n && S[j + 1] < q) j++;
    const t = clamp((q - S[j]) / (S[j + 1] - S[j] || 1), 0, 1);
    out.area[i] = Math.max(0.0005, AR[j] + (AR[j + 1] - AR[j]) * t) * cs * cs;
  }
  // thin squeezes can fall between two pipes: make sure the tightest spot is in there
  let m = 8; for (let i = 8; i < n + 2; i++) if (AR[i] < AR[m]) m = i;
  const mi = clamp(Math.floor(S[m] / L * N), 0, N - 1); out.area[mi] = Math.min(out.area[mi], Math.max(0.0005, AR[m] * cs * cs));
  out.length = L * cs; out.nose = p.nose * cs * cs;
  return out;
}
// the nose: narrow behind the soft palate, wide in the middle, narrow again at the nostrils
const NOSE = new Float64Array(NN); for (let i = 0; i < NN; i++) { const u = i / (NN - 1); NOSE[i] = 0.9 + 3.2 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 1.2) * (1 - 0.35 * u); }
const PORT = 22; // which pipe the nose branches from

// sound leaving a hole: a piston in a wall (Flanagan's resistance and inertance), as a first-order filter
function lipFilter(area, rate, o) {
  const a = Math.sqrt(Math.max(area, 1e-3) / Math.PI), Rr = 128 / (9 * Math.PI * Math.PI), K = 2 * rate * 8 * a / (3 * Math.PI * C);
  const d0 = K * Rr + Rr + K, d1 = -K * Rr + Rr - K;
  o.b0 = (K * Rr - Rr - K) / d0; o.b1 = (-K * Rr - Rr + K) / d0; o.a1 = d1 / d0; return o;
}
const LOSS = 0.0021;
const lossOf = a => 1 - Math.min(0.5, LOSS * Math.sqrt(3 / a) + 0.0003 / (a * a + 0.0008)); // the second part only matters in a very tight squeeze
const GLOTTIS = 0.93; // how much of a wave the vocal folds send back, on average

// ---------- the pipe's answer to a pure tone, from the same joints the running voice uses ----------
function response(tube, f, wantPhase) {
  const A = tube.area, rate = C * N / tube.length, w = 2 * Math.PI * f / rate, c = Math.cos(w), s = Math.sin(w);
  const lf = {};
  const refl = (area) => { // reflection at an open end, as a complex number
    lipFilter(area, rate, lf);
    const nr = lf.b0 + lf.b1 * c, ni = -lf.b1 * s, dr = 1 + lf.a1 * c, di = -lf.a1 * s, m = dr * dr + di * di;
    return [(nr * dr + ni * di) / m, (ni * dr - nr * di) / m];
  };
  // Work back from the lips. g is (wave coming back)/(wave going out) at the inlet of each pipe; h multiplies up the transmission.
  const back = (ar, n0, n1, end) => {
    let g = end, hr = 1, hi = 0;
    for (let i = n1 - 1; i >= n0; i--) {
      const l = lossOf(ar[i]);
      // through pipe i, there and back
      const cr = c * l, ci = -s * l;
      let r = [cr * hr - ci * hi, cr * hi + ci * hr]; hr = r[0]; hi = r[1];
      const c2 = (cr * cr - ci * ci), s2 = 2 * cr * ci; g = [g[0] * c2 - g[1] * s2, g[0] * s2 + g[1] * c2];
      if (i > n0) { // joint between i-1 and i
        const k = (ar[i - 1] - ar[i]) / (ar[i - 1] + ar[i]); // outgoing = (1+k) in / (1 + k g)
        const dr = 1 + k * g[0], di = k * g[1], m = dr * dr + di * di;
        const tr = (1 + k) * dr / m, ti = -(1 + k) * di / m;
        r = [hr * tr - hi * ti, hr * ti + hi * tr]; hr = r[0]; hi = r[1];
        const xr = k + g[0], xi = g[1]; g = [(xr * dr + xi * di) / m, (xi * dr - xr * di) / m];
      }
    }
    return { g, hr, hi };
  };
  const endL = refl(A[N - 1]); let outR, outI;
  const flow = (e, area, h) => { const xr = 1 - e[0], xi = -e[1]; return [(h.hr * xr - h.hi * xi) * area, (h.hr * xi + h.hi * xr) * area]; };
  let g, tr = 0, ti = 0;
  if (tube.nose > 0.01) {
    const m = back(A, PORT, N, endL), nz = NOSE.slice(); for (let i = 0; i < 4; i++) nz[i] = tube.nose * (1 - i / 4) + NOSE[i] * i / 4;
    const endN = refl(nz[NN - 1]), q = back(nz, 0, NN, endN), a0 = A[PORT - 1], a1 = A[PORT], a2 = nz[0];
    // admittances looking into mouth and nose
    const y = (gg, a) => { const nr = 1 - gg[0], ni = -gg[1], dr = 1 + gg[0], di = gg[1], M = dr * dr + di * di; return [a * (nr * dr + ni * di) / M, a * (ni * dr - nr * di) / M]; };
    const y1 = y(m.g, a1), y2 = y(q.g, a2), Yr = y1[0] + y2[0], Yi = y1[1] + y2[1], dr = a0 + Yr, di = Yi, M = dr * dr + di * di;
    g = [((a0 - Yr) * dr - Yi * di) / M, (-Yi * dr - (a0 - Yr) * di) / M];
    const pr = 1 + g[0], pi = g[1]; // pressure at the joint per unit incoming wave
    const part = (b, end, area) => { const er = 1 + b.g[0], ei = b.g[1], Q = er * er + ei * ei, ir = (pr * er + pi * ei) / Q, ii = (pi * er - pr * ei) / Q, F = flow(end, area, b); return [F[0] * ir - F[1] * ii, F[0] * ii + F[1] * ir]; };
    const f1 = part(m, endL, A[N - 1]), f2 = part(q, endN, nz[NN - 1]); outR = f1[0] + f2[0]; outI = f1[1] + f2[1];
    const u = back(A, 0, PORT, g); g = u.g; tr = u.hr; ti = u.hi;
  } else { const m = back(A, 0, N, endL); g = m.g; const F = flow(endL, A[N - 1], m); outR = F[0]; outI = F[1]; tr = 1; }
  const xr = outR * tr - outI * ti, xi = outR * ti + outI * tr;
  // the folds send back GLOTTIS of what returns
  const dr = 1 - GLOTTIS * g[0], di = -GLOTTIS * g[1], M = Math.sqrt(dr * dr + di * di);
  return Math.sqrt(xr * xr + xi * xi) / M / A[0]; // flow out per flow in, so 1 at very low notes
}
function curve(tube, fmax, step) { const n = Math.floor(fmax / step) + 1, o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = response(tube, i ? i * step : step / 4); o.step = step; return o; }
function resonances(tube, fmax, step) {
  step = step || 12; const y = curve(tube, fmax || 5000, step), r = [];
  for (let i = 2; i < y.length - 1; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1]) {
    const a = Math.log(y[i - 1]), b = Math.log(y[i]), c = Math.log(y[i + 1]); r.push((i + 0.5 * (a - c) / (a - 2 * b + c)) * step);
  }
  return r;
}

const HISS = 0.2, BREATH = 0.1; // loudness of the hiss at a squeeze and at the vocal folds, set against the vowels by eye on a spectrogram
// ---------- the running voice ----------
const KEYS = ['tx', 'ty', 'tip', 'curl', 'lip', 'round', 'collar', 'nose', 'side', 'size'];
const TAU = { tx: 0.03, ty: 0.03, tip: 0.014, curl: 0.022, lip: 0.018, round: 0.03, collar: 0.05, nose: 0.022, side: 0.012, size: 0.06, f0: 0.016, amp: 0.018, open: 0.014, press: 0.03, vib: 0.12 };
class Voice {
  constructor(sr) {
    this.sr = sr; this.seed = 7;
    this.target = Object.assign({}, REST, { f0: 120, amp: 0, open: 0, press: 0.5, vib: 0 });
    this.now = Object.assign({}, this.target); this.mid = Object.assign({}, this.target);
    this.tube = shape(this.now); this.areas = Float64Array.from(this.tube.area); this.step = new Float64Array(N);
    this.R = new Float64Array(N + 1); this.L = new Float64Array(N + 1); this.nR = new Float64Array(NN + 1); this.nL = new Float64Array(NN + 1);
    this.r2 = new Float64Array(N + 1); this.l2 = new Float64Array(N + 1); this.nr2 = new Float64Array(NN + 1); this.nl2 = new Float64Array(NN + 1);
    this.nz = NOSE.slice(); this.kn = new Float64Array(NN); this.gn = NOSE.map(lossOf);
    this.fm = { x: 0, y: 0 }; this.fn = { x: 0, y: 0 }; this.acc = 0; this.phase = 0; this.time = 0; this.t = 0;
    this.lastU = 0; this.y0 = 0; this.y1 = 0; this.lp = 0; this.tilt = 0; this.asp = 0; this.fr = 0; this.fr2 = 0; this.share = 1; this.jit = 0; this.dc = 0; this.dcx = 0; this.period = 1;
    this.score = null; this.next = 0; this.level = 0; this.shut = 0; this.puff = 0; this.hs = 0;
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 2147483648 - 1; }
  // score: [[time, key, value], ...] sorted by time
  play(score, end) { this.score = score; this.next = 0; this.t = 0; this.end = end; }
  stop() { this.score = null; this.target.amp = 0; this.target.open = 0; }
  control(dt) {
    if (this.score) {
      while (this.next < this.score.length && this.score[this.next][0] <= this.t) { const e = this.score[this.next++]; this.target[e[1]] = e[2]; }
      this.t += dt; if (this.t > this.end) this.score = null;
    }
    for (const k in TAU) { // two smoothing steps in a row: muscles start and stop gently
      const a = 1 - Math.exp(-dt / TAU[k]); this.mid[k] += (this.target[k] - this.mid[k]) * a; this.now[k] += (this.mid[k] - this.now[k]) * a;
    }
  }
  process(out, from, n) {
    const B = 64; for (let i = 0; i < n; i += B) this.block(out, from + i, Math.min(B, n - i));
  }
  block(out, off, n) {
    const sr = this.sr, now = this.now; this.control(n / sr);
    const tube = shape(now, this.tube), A = this.areas, R = this.R, L = this.L, r2 = this.r2, l2 = this.l2;
    const rate = C * N / tube.length, per = rate / sr, steps = Math.max(1, Math.ceil(n * per - this.acc - 1e-9));
    for (let i = 0; i < N; i++) this.step[i] = Math.pow(tube.area[i] / A[i], 1 / 8);
    // Slow air: how the push from the lungs is divided between the vocal folds and the tightest squeeze above them
    let ic = 12, ac = 1e9; for (let i = 8; i < N; i++) if (tube.area[i] < ac) { ac = tube.area[i]; ic = i; }
    const nose = tube.nose, exit = ac + Math.min(nose, 0.9), push = 3700 * Math.sqrt(0.55 + now.press * 0.9);
    const ag = 0.045 + 0.3 * now.open, sh = (exit * exit) / (exit * exit + ag * ag);
    this.share += (sh - this.share) * (1 - Math.exp(-n / sr / 0.009));
    const U = push * ag * ac / Math.sqrt(exit * exit + ag * ag), Re = 4 * U / (Math.PI * Math.sqrt(4 * Math.max(ac, 0.004) / Math.PI) * NU);
    // Hiss needs a moment to build up behind a squeeze, unless the way was shut and has just sprung open.
    const want = this.active() ? clamp((Re * Re - 2700 * 2700) / 6e7, 0, 1.3) * Math.min(1, 0.3 + 1.6 * now.open) : 0;
    if (exit < 0.004) this.shut += n / sr; else { if (this.shut > 0.02) this.puff = 1; this.shut = 0; }
    this.hs += (want - this.hs) * (want < this.hs || this.puff ? 1 : 1 - Math.exp(-n / sr / 0.016)); this.puff = 0;
    const hiss = this.hs < 1e-3 ? 0 : this.hs, hissAt = Math.min(N - 1, ic + 1);
    const voiced = now.amp * Math.pow(this.share, 0.8), breath = now.open;
    const lf = lipFilter(tube.area[N - 1], rate, {}), nf = lipFilter(NOSE[NN - 1], rate, {});
    const nz = this.nz; for (let i = 0; i < 4; i++) nz[i] = Math.max(0.0005, nose * (1 - i / 4) + NOSE[i] * i / 4);
    for (let i = 1; i < NN; i++) this.kn[i] = (nz[i - 1] - nz[i]) / (nz[i - 1] + nz[i]);
    const useNose = nose > 0.004 || this.noseRing > 1e-3; let noseRing = 0;
    const oq = clamp(0.72 - 0.26 * now.press + 0.2 * breath, 0.4, 0.92), tiltc = 1 - Math.exp(-2 * Math.PI * (1500 + 9000 * now.press * now.press) / rate);
    const aspc = 1 - Math.exp(-2 * Math.PI * 5000 / rate), nR = this.nR, nL = this.nL, nr2 = this.nr2, nl2 = this.nl2;
    const g = this.gl || (this.gl = new Float64Array(N)), k = this.kj || (this.kj = new Float64Array(N));
    const even = Math.pow(120 / Math.max(now.f0, 60), 0.8); // high notes would drown the low ones otherwise
    let lev = 0, j = 0;
    const vibr = 1 + now.vib * 0.011 * Math.sin(2 * Math.PI * 5.4 * this.time) + 0.0025 * Math.sin(this.time * 9.1) + 0.002 * Math.sin(this.time * 23.7);
    const df = now.f0 * vibr / rate, smooth = 1 - Math.exp(-2 * Math.PI * Math.min(9000, sr * 0.3) / rate);
    for (let q = 0; q < 8; q++) { // the shape moves eight times per block, in small steps
      const s0 = Math.floor(steps * q / 8), s1 = Math.floor(steps * (q + 1) / 8);
      for (let i = 0; i < N; i++) { A[i] *= this.step[i]; g[i] = lossOf(A[i]); }
      for (let i = 1; i < N; i++) k[i] = (A[i - 1] - A[i]) / (A[i - 1] + A[i]);
      const nsum = A[PORT - 1] + A[PORT] + nz[0], z0 = 1 / A[0];
      for (let st = s0; st < s1; st++) {
        // vocal folds: air flow through one opening and closing (Klatt's polynomial pulse)
        this.phase += df * (1 + this.jit); if (this.phase >= 1) { this.phase -= 1; this.jit = 0.004 * this.rnd(); this.shim = 1 + 0.03 * this.rnd(); }
        let u = 0; const x = this.phase / oq; if (x < 1) u = 6.75 * x * x * (1 - x);
        this.tilt += (u - this.tilt) * tiltc; this.tilt2 = (this.tilt2 || 0) + (this.tilt - (this.tilt2 || 0)) * Math.min(1, tiltc * 2.2);
        const w = this.rnd(); this.asp += (w - this.asp) * aspc;
        const openNow = 0.35 * breath + 0.12 * u * voiced;
        const src = this.tilt2 * voiced * even * (this.shim || 1) + (this.asp * BREATH) * openNow * (0.15 + breath) * this.share;
        const rg = 0.97 - 0.09 * u * Math.min(1, voiced) - 0.25 * breath;
        r2[0] = L[0] * rg + src * z0;
        for (let i = 1; i < N; i++) { const e = k[i] * (R[i - 1] - L[i]); l2[i - 1] = L[i] + e; r2[i] = R[i - 1] + e; }
        if (useNose) {
          const p = 2 * (A[PORT - 1] * R[PORT - 1] + A[PORT] * L[PORT] + nz[0] * nL[0]) / nsum;
          l2[PORT - 1] = p - R[PORT - 1]; r2[PORT] = p - L[PORT]; nr2[0] = p - nL[0];
          for (let i = 1; i < NN; i++) { const e = this.kn[i] * (nR[i - 1] - nL[i]); nl2[i - 1] = nL[i] + e; nr2[i] = nR[i - 1] + e; }
          const a = nR[NN - 1], b = nf.b0 * a + nf.b1 * this.fn.x - nf.a1 * this.fn.y; this.fn.x = a; this.fn.y = b; nl2[NN - 1] = b; this.un = (a - b) * nz[NN - 1];
          for (let i = 0; i < NN; i++) { nR[i] = nr2[i] * this.gn[i]; nL[i] = nl2[i] * this.gn[i]; }
          noseRing += Math.abs(nR[NN - 1]);
        } else this.un = 0;
        const a = R[N - 1], b = lf.b0 * a + lf.b1 * this.fm.x - lf.a1 * this.fm.y; this.fm.x = a; this.fm.y = b; l2[N - 1] = b;
        if (hiss) { const v = w * hiss * (0.55 + 0.45 * u * 2 * Math.min(1, voiced)) * HISS; r2[hissAt] += v; l2[hissAt - 1] -= v; } // a push, not extra air: forward on one side, back on the other
        for (let i = 0; i < N; i++) { R[i] = r2[i] * g[i]; L[i] = l2[i] * g[i]; }
        // what you hear is how fast the outflow changes, plus a little hum through the skin of the throat
        const flow = (a - b) * A[N - 1] + this.un, d = (flow - this.lastU) * rate / 9000; this.lastU = flow;
        this.lp += (d - this.lp) * smooth; this.sk = (this.sk || 0) + ((R[6] + L[6]) * 0.0016 - (this.sk || 0)) * 0.02;
        const y = this.lp + this.sk; this.y0 = this.y1; this.y1 = y;
        this.acc += 1;
        if (this.acc >= per && j < n) { this.acc -= per; const fr = 1 - this.acc; const v = this.y0 * (1 - fr) + y * fr; this.dc += (v - this.dc) * 0.0015; const o = (v - this.dc) * 0.5; out[off + j++] = o; lev += o * o; }
      }
    }
    this.noseRing = noseRing; this.level = Math.sqrt(lev / n); this.time += n / sr;
  }
  active() { return this.now.amp > 0.003 || this.now.open > 0.02; }
}

const api = { N, NN, C, REST, LIMITS, RAYS, WPTS, NOSE, PORT, tongueLine, spline, shape, response, curve, resonances, Voice, KEYS, clamp };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SayAh = api;
if (typeof registerProcessor === 'function') registerProcessor('say-ah', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.v = new Voice(sampleRate); this.n = 0;
    this.port.onmessage = e => { const m = e.data; if (m.set) Object.assign(this.v.target, m.set); if (m.play) this.v.play(m.play, m.end); if (m.stop) this.v.stop(); };
  }
  process(i, o) {
    const ch = o[0][0]; this.v.process(ch, 0, ch.length); for (let c = 1; c < o[0].length; c++) o[0][c].set(ch);
    if ((this.n = (this.n + 1) % 5) === 0) this.port.postMessage({ now: this.v.now, t: this.v.score ? this.v.t : -1, level: this.v.level });
    return true;
  }
});
})(typeof globalThis !== 'undefined' ? globalThis : this);
