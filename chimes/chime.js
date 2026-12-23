// Wind chimes: the physics and tuning that the page and the tests share.
// Everything is in SI units (metres, seconds, kilograms, hertz).
(function (root) {
  'use strict';

  // --- A free-free bar (a tube hanging by a cord) ------------------------
  // Roots of cosh(x)cos(x) = 1 give the mode numbers beta*L.
  const BETA = [4.730040745, 7.853204624, 10.995607838, 14.137165491, 17.278759657, 20.420352246];
  const SIGMA = BETA.map(b => (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b)));
  // Frequency ratios to the fundamental: (beta_n / beta_1)^2 = 1, 2.757, 5.404, 8.933, ...
  const RATIO = BETA.map(b => (b / BETA[0]) ** 2);

  // Mode shape n at fraction s along the tube (0 = top end, 1 = bottom end), scaled so the ends are +-1.
  function modeShape(n, s) {
    const b = BETA[n] * s, sg = SIGMA[n];
    // cosh and sinh grow huge; use the stable difference e^-b form for the hyperbolic part.
    const hyp = Math.cosh(b) - sg * Math.sinh(b);
    return (hyp + Math.cos(b) - sg * Math.sin(b)) / 2;
  }

  // The tube: 1 inch aluminium, 0.065 inch wall (a common chime tube).
  const TUBE = { od: 0.0254, wall: 0.001651, E: 68.9e9, rho: 2700 };
  TUBE.id = TUBE.od - 2 * TUBE.wall;
  TUBE.area = Math.PI / 4 * (TUBE.od ** 2 - TUBE.id ** 2);
  TUBE.linear = TUBE.rho * TUBE.area; // kg per metre
  // Euler-Bernoulli: f1 = (beta1 L)^2 / (2 pi L^2) * sqrt(E I / (rho A)), and I/A = (od^2 + id^2) / 16 for a tube.
  TUBE.fL2 = BETA[0] ** 2 / (2 * Math.PI) * Math.sqrt(TUBE.E / TUBE.rho * (TUBE.od ** 2 + TUBE.id ** 2) / 16);
  const lengthFor = f => Math.sqrt(TUBE.fL2 / f);
  const freqFor = L => TUBE.fL2 / (L * L);

  // --- Tunings -------------------------------------------------------------
  const midi = m => 440 * 2 ** ((m - 69) / 12);
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const noteName = f => {
    const m = 69 + 12 * Math.log2(f / 440), r = Math.round(m), c = Math.round((m - r) * 100);
    return NAMES[(r % 12 + 12) % 12] + (Math.floor(r / 12) - 1) + (c ? (c > 0 ? ' +' : ' −') + Math.abs(c) + '¢' : '');
  };
  const TUNINGS = {
    minor: { name: 'A minor pentatonic', notes: n => [69, 72, 74, 76, 79, 81, 84, 86].slice(0, n).map(midi) },
    major: { name: 'G major pentatonic', notes: n => [67, 69, 71, 74, 76, 79, 81, 83].slice(0, n).map(midi) },
    whole: { name: 'Whole tone (no home note)', notes: n => [72, 74, 76, 78, 80, 82, 84, 86].slice(0, n).map(midi) },
    harm: { name: 'Harmonics 8 to 15 of a low A', notes: n => [8, 9, 10, 11, 12, 13, 14, 15].slice(0, n).map(k => 55 * k) },
    random: { name: 'Sawn at random', notes: (n, rnd) => Array.from({ length: n }, () => freqFor(0.34 + 0.32 * rnd())).sort((a, b) => a - b) },
  };

  // --- Seeded random numbers -------------------------------------------------
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function gauss(rnd) { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); }

  // --- The chime set -----------------------------------------------------------
  // Tubes hang in a ring of radius R from a top plate. A wooden striker hangs on a cord in the middle at depth HC,
  // with a sail further down that catches the wind. Each body is a small-angle pendulum in two directions (x, z).
  const G = 9.81;
  const R = 0.105, HC = 0.24, RC = 0.042, MC = 0.06, SAIL = 0.22;
  const RT = TUBE.od / 2;
  const P = { kc: 0.6, gs: 0.6 };
  const K_TUBE = 0.22; // wind coupling (1/s); the sail catches far more wind for its mass

  function makeSet(freqs, seed) {
    const n = freqs.length;
    const tubes = freqs.map((f, i) => {
      const L = lengthFor(f), a = -Math.PI / 2 + 2 * Math.PI * (i + 0.5) / n;
      const I = TUBE.linear * L ** 3 / 3; // rod about its top end
      return {
        f, L, i, rx: R * Math.cos(a), rz: R * Math.sin(a),
        w2: 1.5 * G / L,            // physical pendulum, pivot at the top
        meff: I / (HC * HC),        // mass felt at the strike height
        s: HC / L,                  // strike point as a fraction of the length
        tx: 0, tz: 0, vx: 0, vz: 0, // angle and angular speed in x and z
        lastHit: -1,
      };
    });
    return {
      tubes, cx: 0, cz: 0, cvx: 0, cvz: 0, t: 0,
      rnd: rng(seed || 1),
      wind: { x: 0, z: 0, dir: 0.3, gust: 0, gz: 0, puffX: 0, puffZ: 0 },
      level: 0.42, // 0 = still, 1 = storm
    };
  }

  // Mean wind (m/s) for a slider level, and the size of its gusts.
  const windMean = level => 5.5 * level ** 1.2;

  function stepWind(set, dt) {
    const w = set.wind, r = set.rnd, mean = windMean(set.level);
    // Direction wanders slowly; gusts are an Ornstein-Uhlenbeck process (memory about 1.5 s).
    w.dir += 0.16 * Math.sqrt(dt) * gauss(r);
    const tau = 1.5 / (1 + mean / 2), sig = P.gs * mean + 0.1;
    w.gust += -w.gust / tau * dt + sig * Math.sqrt(2 * dt / tau) * gauss(r);
    w.gz += -w.gz / tau * dt + 0.6 * sig * Math.sqrt(2 * dt / tau) * gauss(r);
    w.puffX *= Math.exp(-dt / 0.6); w.puffZ *= Math.exp(-dt / 0.6);
    const sp = Math.max(0, mean + w.gust);
    w.x = Math.cos(w.dir) * sp - Math.sin(w.dir) * w.gz + w.puffX;
    w.z = Math.sin(w.dir) * sp + Math.cos(w.dir) * w.gz + w.puffZ;
  }

  // Advance by dt; calls onHit(tube, speed) for every striker-tube impact.
  function step(set, dt, onHit) {
    stepWind(set, dt);
    const w = set.wind;
    for (const tb of set.tubes) {
      const k = K_TUBE, c = 0.04;
      tb.vx += (-tb.w2 * tb.tx + k * (1.5 * w.x / tb.L - tb.vx) - c * tb.vx) * dt;
      tb.vz += (-tb.w2 * tb.tz + k * (1.5 * w.z / tb.L - tb.vz) - c * tb.vz) * dt;
      tb.tx += tb.vx * dt; tb.tz += tb.vz * dt;
    }
    const wc = G / HC;
    set.cvx += (-wc * set.cx + P.kc * (w.x - set.cvx)) * dt;
    set.cvz += (-wc * set.cz + P.kc * (w.z - set.cvz)) * dt;
    set.cx += set.cvx * dt; set.cz += set.cvz * dt;
    set.t += dt;
    for (const tb of set.tubes) collide(set, tb, onHit);
  }

  function collide(set, tb, onHit) {
    const px = tb.rx + tb.tx * HC, pz = tb.rz + tb.tz * HC;
    let dx = set.cx - px, dz = set.cz - pz;
    const d = Math.hypot(dx, dz), min = RC + RT;
    if (d >= min || d === 0) return;
    const nx = dx / d, nz = dz / d;
    const vrel = (set.cvx - tb.vx * HC) * nx + (set.cvz - tb.vz * HC) * nz;
    // Push apart in proportion to inverse mass.
    const im = 1 / MC + 1 / tb.meff, over = min - d;
    set.cx += nx * over * (1 / MC) / im; set.cz += nz * over * (1 / MC) / im;
    tb.tx -= nx * over * (1 / tb.meff) / im / HC; tb.tz -= nz * over * (1 / tb.meff) / im / HC;
    if (vrel >= 0) return;
    const e = 0.55, J = -(1 + e) * vrel / im;
    set.cvx += J * nx / MC; set.cvz += J * nz / MC;
    tb.vx -= J * nx / tb.meff / HC; tb.vz -= J * nz / tb.meff / HC;
    // Ignore the tiny re-contacts of a resting touch.
    if (-vrel > 0.012 && set.t - tb.lastHit > 0.03) { tb.lastHit = set.t; onHit && onHit(tb, -vrel); }
  }

  // Which partials a strike excites: each mode's amplitude at the strike point, and how long it rings.
  function partials(f1, s, speed) {
    const out = [], weight = [1, 0.75, 0.5, 0.32, 0.2, 0.12];
    const tau1 = Math.min(9, Math.max(2.5, 5 * Math.sqrt(600 / f1)));
    const loud = Math.min(1, (speed / 0.45) ** 0.8);
    for (let n = 0; n < 6; n++) {
      const f = f1 * RATIO[n];
      if (f > 15000) break;
      const a = loud * weight[n] * Math.abs(modeShape(n, s));
      out.push({ f, a, tau: tau1 / (1 + n) ** 1.7 });
    }
    return out;
  }

  const api = { P, BETA, SIGMA, RATIO, modeShape, TUBE, lengthFor, freqFor, midi, noteName, TUNINGS, rng, makeSet, step, windMean, partials, R, HC, RC, RT, SAIL };
  if (typeof module !== 'undefined') module.exports = api; else root.Chime = api;
})(this);
