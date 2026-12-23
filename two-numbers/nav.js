// nav.js: a field grid, a land mask, and a turtle that only knows two numbers and a compass.
// Shared by the page and by check.js (Node).
(function (root) {
  const F = root.Field || require('./field.js');
  const BOX = { lon0: -100, lon1: 5, lat0: -2, lat1: 62 };
  const KM_LAT = 110.57, KM_LON = 111.32;

  // Inclination and intensity on a regular grid for one year (res in degrees).
  function makeGrid(year, res = 0.25) {
    const nx = Math.round((BOX.lon1 - BOX.lon0) / res) + 1, ny = Math.round((BOX.lat1 - BOX.lat0) / res) + 1;
    const I = new Float32Array(nx * ny), Fi = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const f = F.field(BOX.lat0 + j * res, BOX.lon0 + i * res, year);
      I[j * nx + i] = f.I; Fi[j * nx + i] = f.F;
    }
    return { year, res, nx, ny, I, F: Fi };
  }
  function sample(g, lat, lon) {
    let x = (lon - BOX.lon0) / g.res, y = (lat - BOX.lat0) / g.res;
    x = Math.min(Math.max(x, 0), g.nx - 1.001); y = Math.min(Math.max(y, 0), g.ny - 1.001);
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * g.nx + i;
    const b = (A) => (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + g.nx] * (1 - u) + A[k + g.nx + 1] * u) * v;
    return { I: b(g.I), F: b(g.F) };
  }

  // Land mask by scanline fill of the Natural Earth rings (even-odd per ring, OR across rings).
  function makeLand(rings, res = 0.05) {
    const nx = Math.round((BOX.lon1 - BOX.lon0) / res), ny = Math.round((BOX.lat1 - BOX.lat0) / res);
    const m = new Uint8Array(nx * ny);
    const xs = [];
    for (const r of rings) {
      let la0 = 1e9, la1 = -1e9;
      for (let k = 1; k < r.length; k += 2) { la0 = Math.min(la0, r[k]); la1 = Math.max(la1, r[k]); }
      const j0 = Math.max(0, Math.floor((la0 - BOX.lat0) / res)), j1 = Math.min(ny - 1, Math.ceil((la1 - BOX.lat0) / res));
      const n = r.length / 2;
      for (let j = j0; j <= j1; j++) {
        const yc = BOX.lat0 + (j + 0.5) * res;
        xs.length = 0;
        for (let a = 0, b = n - 1; a < n; b = a++) {
          const ya = r[2 * a + 1], yb = r[2 * b + 1];
          if ((ya > yc) !== (yb > yc)) xs.push(r[2 * a] + (yc - ya) / (yb - ya) * (r[2 * b] - r[2 * a]));
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const i0 = Math.max(0, Math.ceil((xs[k] - BOX.lon0) / res - 0.5)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - BOX.lon0) / res - 0.5));
          for (let i = i0; i <= i1; i++) m[j * nx + i] = 1;
        }
      }
    }
    return { res, nx, ny, m };
  }
  function isLand(L, lat, lon) {
    const i = Math.floor((lon - BOX.lon0) / L.res), j = Math.floor((lat - BOX.lat0) / L.res);
    if (i < 0 || j < 0 || i >= L.nx || j >= L.ny) return false;
    return L.m[j * L.nx + i] === 1;
  }

  // Seeded random numbers so a release can be replayed.
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }

  // Slopes of both numbers here, per km east and per km north (from the grid).
  function slopes(g, lat, lon) {
    const e = g.res, c = Math.cos(lat * Math.PI / 180);
    const n = sample(g, lat + e, lon), s = sample(g, lat - e, lon), E = sample(g, lat, lon + e), W = sample(g, lat, lon - e);
    const kx = 2 * e * KM_LON * c, ky = 2 * e * KM_LAT;
    return { I: [(E.I - W.I) / kx, (n.I - s.I) / ky], F: [(E.F - W.F) / kx, (n.F - s.F) / ky] };
  }

  // A turtle. It reads the two numbers here (with noise) and, generously, knows exactly how
  // they slope where it is. It remembers the two numbers of home (target). Two strategies:
  //  'both':  head for the place where both numbers match (a bicoordinate map), solved from the
  //           local slopes. Needs the two sets of isolines to cross at a decent angle.
  //  'I'/'F': one number only (Lohmann, Putman & Lohmann 2008): get onto the remembered isoline,
  //           follow it west to the coast, then walk the shore until the number matches.
  function makeTurtle(o) {
    return {
      lat: o.lat, lon: o.lon, day: 0, path: [[o.lat, o.lon]], r: rng(o.seed || 1),
      target: o.target, mode: o.mode || 'both', noiseI: o.noiseI || 0, noiseF: o.noiseF || 0,
      speed: o.speed || 40, state: 'swimming', heading: 0, close: 0, maxDays: o.maxDays || 730
    };
  }
  function water(L, a, b, c, d) { return !isLand(L, c, d) && !isLand(L, (a + c) / 2, (b + d) / 2); }
  function step(t, g, L) {
    if (t.state !== 'swimming') return;
    const v = sample(g, t.lat, t.lon);
    const rd = { I: v.I + t.noiseI * gauss(t.r), F: v.F + t.noiseF * gauss(t.r) };
    const sl = slopes(g, t.lat, t.lon);
    let dx, dy, left; // wanted move in km (east, north); left = estimated km still to go
    if (t.mode === 'both') {
      const [a, b] = sl.I, [c, d] = sl.F, det = a * d - b * c;
      const dI = t.target.I - rd.I, dF = t.target.F - rd.F;
      dx = (d * dI - b * dF) / det; dy = (-c * dI + a * dF) / det;
      left = Math.hypot(dx, dy);
    } else {
      const k = t.mode, gr = sl[k], g2 = gr[0] * gr[0] + gr[1] * gr[1];
      const e = t.target[k] - rd[k];
      const nx = e / g2 * gr[0], ny = e / g2 * gr[1], off = Math.hypot(nx, ny);
      // along the isoline, the way that points west (toward the coast)
      let tx = -gr[1], ty = gr[0]; const tn = Math.hypot(tx, ty); tx /= tn; ty /= tn;
      if (tx > 0) { tx = -tx; ty = -ty; }
      if (off >= t.speed) { dx = nx; dy = ny; }
      else { const along = Math.sqrt(t.speed * t.speed - off * off); dx = nx + along * tx; dy = ny + along * ty; }
      left = off;
    }
    t.left = left;
    let len = Math.min(t.speed, Math.hypot(dx, dy));
    if (t.mode === 'both' && len < 2) len = 2;
    const want = Math.atan2(dx, dy); // bearing, 0 = north
    const c0 = Math.cos(t.lat * Math.PI / 180);
    const go = (H, l) => [t.lat + l * Math.cos(H) / KM_LAT, t.lon + l * Math.sin(H) / (KM_LON * c0)];
    let moved = false, bumped = false;
    const H0 = want + 0.08 * gauss(t.r); // nobody swims a perfect bearing
    // creep up to the shore before turning away from it
    for (const f of [1, 0.5, 0.25]) {
      const p = go(H0, len * f);
      if (water(L, t.lat, t.lon, ...p)) { [t.lat, t.lon] = p; moved = true; bumped = f < 1; break; }
    }
    if (!moved) {
      // blocked: follow the shore. Pick a side once and keep it for a while (a bug algorithm),
      // so an island doesn't trap the turtle swimming back and forth.
      bumped = true;
      if (!(t.sideDays > 0)) t.side = 0;
      let best = null;
      for (let k = 1; k <= 12; k++) for (const sgn of t.side ? [t.side] : [1, -1]) {
        const H = want + sgn * k * 0.26, p = go(H, Math.max(len, 10));
        if (!water(L, t.lat, t.lon, ...p)) continue;
        const q = sample(g, p[0], p[1]);
        const sc = t.mode === 'both' ? Math.abs(q.I - t.target.I) / Math.hypot(...sl.I) + Math.abs(q.F - t.target.F) / Math.hypot(...sl.F)
          : Math.abs(q[t.mode] - t.target[t.mode]) / Math.hypot(...sl[t.mode]);
        const cost = (t.side ? 0 : sc) + k * 3;
        if (!best || cost < best.c) best = { c: cost, p, sgn };
      }
      if (best) { [t.lat, t.lon] = best.p; moved = true; if (!t.side) t.side = best.sgn; t.sideDays = 12; }
    }
    if (t.sideDays > 0 && !bumped) t.sideDays--;
    t.day++;
    t.path.push([t.lat, t.lon]);
    if (t.lat < BOX.lat0 || t.lat > BOX.lat1 || t.lon < BOX.lon0 || t.lon > BOX.lon1) { t.state = 'lost'; return; }
    // arrived: the numbers say home is within 15 km, three days running (one-number turtles must also be at the shore)
    if (bumped) t.lastBump = t.day;
    const ok = left < 15 && (t.mode === 'both' || t.day - (t.lastBump ?? -99) <= 3);
    t.close = ok ? t.close + 1 : 0;
    if (t.close >= 3) t.state = 'arrived';
    else if (t.day >= t.maxDays) t.state = 'gave up';
  }
  function kmBetween(a, b, c, d) {
    const x = (d - b) * KM_LON * Math.cos((a + c) / 2 * Math.PI / 180), y = (c - a) * KM_LAT;
    return Math.hypot(x, y);
  }

  // The fleet: a grid over the open Atlantic, same seeds every time.
  function fleetStarts(L) {
    const out = [];
    for (let la = 20; la <= 46; la += 3) for (let lo = -72; lo <= -15; lo += 4)
      if (!isLand(L, la, lo)) out.push({ lat: la, lon: lo, seed: la * 1000 + lo + 5000 });
    return out;
  }
  const NOISE = [[0, 0], [0.05, 25], [0.2, 100]];
  const HOME = { name: 'Melbourne Beach', lat: 28.07, lon: -80.56 };

  const api = { BOX, NOISE, HOME, fleetStarts, makeGrid, sample, slopes, makeLand, isLand, makeTurtle, step, kmBetween, rng };
  root.Nav = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
