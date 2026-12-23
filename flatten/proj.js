// Flat earths: map projections, rotation, Tissot distortion and Goldberg–Gott error scores.
// Angles in radians. Each projection maps (lambda, phi) in its own rotated frame to (x, y) with y up.
// Formulas: Snyder, "Map Projections: A Working Manual" (USGS 1987); Equal Earth after Šavrič,
// Patterson & Jenny (2018), coefficients as in d3-geo; Winkel tripel as the mean of Aitoff and
// equirectangular with standard parallel acos(2/pi).
'use strict';
(function () {
const PI = Math.PI, HALF = PI / 2, { sin, cos, tan, asin, acos, atan, atan2, sqrt, log, exp, abs } = Math;
const clampA = v => v > 1 ? 1 : v < -1 ? -1 : v;

// Generic Newton inverse with a numeric Jacobian, starting from a guess.
function newton(fwd, x, y, l, p, inside) {
  for (let i = 0; i < 30; i++) {
    const f = fwd(l, p), h = 1e-7;
    const fl = fwd(l + h, p), fp = fwd(l, p + h);
    const a = (fl[0] - f[0]) / h, b = (fp[0] - f[0]) / h, c = (fl[1] - f[1]) / h, d = (fp[1] - f[1]) / h;
    const ex = f[0] - x, ey = f[1] - y, det = a * d - b * c;
    if (!det) break;
    const dl = (d * ex - b * ey) / det, dp = (a * ey - c * ex) / det;
    l -= dl; p -= dp;
    if (p > HALF) p = HALF; if (p < -HALF) p = -HALF;
    if (abs(dl) < 1e-10 && abs(dp) < 1e-10) break;
  }
  if (abs(l) > PI + 1e-9) return null;
  const f = fwd(l, p);
  if (abs(f[0] - x) > 1e-6 || abs(f[1] - y) > 1e-6) return null;
  return [l, p];
}

// Azimuthal helpers: c = angular distance from centre, rho(c) the radius on the map.
function azimuthal(rho, rhoInv, cmax, rhoD) {
  return {
    kind: 'azimuthal', cmax, rho, rhoD,
    fwd(l, p) {
      const cc = clampA(cos(p) * cos(l)), c = acos(cc);
      if (c < 1e-12) return [0, 0];
      const r = rho(c), s = sin(c);
      return [r * cos(p) * sin(l) / s, r * sin(p) / s];
    },
    inv(x, y) {
      const r = sqrt(x * x + y * y);
      if (r < 1e-12) return [0, 0];
      const c = rhoInv(r);
      if (c === null || c > cmax + 1e-9) return null;
      const s = sin(c), cc = cos(c);
      return [atan2(x * s, r * cc), asin(clampA(y * s / r))];
    },
    visible(l, p) { return acos(clampA(cos(p) * cos(l))) <= cmax; }
  };
}

const MERC_MAX = 85.05113 * PI / 180, MERC_Y = log(tan(PI / 4 + MERC_MAX / 2));
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M3 = sqrt(3) / 2;
const WINK_COS = 2 / PI; // cos of the standard parallel acos(2/pi)

function aitoff(l, p) {
  const cp = cos(p), a = acos(clampA(cp * cos(l / 2)));
  const s = a < 1e-12 ? 1 : a / sin(a);
  return [2 * cp * sin(l / 2) * s, sin(p) * s];
}
function mollTheta(p) {
  if (abs(abs(p) - HALF) < 1e-12) return p > 0 ? HALF : -HALF;
  let t = p;
  for (let i = 0; i < 40; i++) {
    const d = (2 * t + sin(2 * t) - PI * sin(p)) / (2 + 2 * cos(2 * t));
    t -= d;
    if (abs(d) < 1e-12) break;
  }
  return t;
}

const P = {
  equirect: {
    name: 'Equirectangular', year: 'c. 100', kind: 'cyl',
    note: 'Latitude and longitude used straight as y and x. Every meridian keeps its true length; everything else is stretched sideways, worst near the poles.',
    fwd: (l, p) => [l, p],
    inv: (x, y) => abs(x) <= PI && abs(y) <= HALF ? [x, y] : null,
  },
  mercator: {
    name: 'Mercator', year: '1569', kind: 'cyl',
    note: 'Conformal: every small shape keeps its angles, so a compass course is a straight line. The price is area, which grows without limit toward the poles (cut here at 85°, as web maps do).',
    fwd: (l, p) => [l, log(tan(PI / 4 + Math.max(-MERC_MAX, Math.min(MERC_MAX, p)) / 2))],
    full: (l, p) => [l, log(tan(PI / 4 + p / 2))], // uncut, for the scores
    inv: (x, y) => abs(x) <= PI && abs(y) <= MERC_Y ? [x, 2 * atan(exp(y)) - HALF] : null,
    visible: (l, p) => abs(p) <= MERC_MAX,
  },
  gallpeters: {
    name: 'Gall–Peters', year: '1855 / 1973', kind: 'cyl',
    note: 'Equal-area cylinder with true scale at 45°. Areas are honest; shapes near the equator are pulled tall and thin, near the poles squashed flat.',
    fwd: (l, p) => [l * cos(PI / 4), sin(p) / cos(PI / 4)],
    inv: (x, y) => { const l = x / cos(PI / 4), s = y * cos(PI / 4); return abs(l) <= PI && abs(s) <= 1 ? [l, asin(s)] : null; },
  },
  mollweide: {
    name: 'Mollweide', year: '1805', kind: 'pseudo',
    note: 'Equal-area, in an ellipse twice as wide as tall. Parallels are straight, meridians are half-ellipses, so shapes shear toward the edges.',
    fwd: (l, p) => { const t = mollTheta(p); return [2 * Math.SQRT2 / PI * l * cos(t), Math.SQRT2 * sin(t)]; },
    inv: (x, y) => {
      if (abs(y) > Math.SQRT2) return null;
      const t = asin(y / Math.SQRT2), c = cos(t);
      const l = c < 1e-12 ? 0 : PI * x / (2 * Math.SQRT2 * c);
      if (abs(l) > PI) return null;
      return [l, asin(clampA((2 * t + sin(2 * t)) / PI))];
    },
  },
  equalearth: {
    name: 'Equal Earth', year: '2018', kind: 'pseudo',
    note: 'Equal-area, with straight parallels and gently curved meridians, made in 2018 as a friendlier answer to Gall–Peters.',
    fwd: (l, p) => {
      const t = asin(M3 * sin(p)), t2 = t * t, t6 = t2 * t2 * t2;
      return [l * cos(t) / (M3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
    },
    inv: (x, y) => {
      let t = y, t2 = t * t, t6 = t2 * t2 * t2;
      for (let i = 0; i < 20; i++) {
        const fy = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)) - y, fp = A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2);
        const d = fy / fp; t -= d; t2 = t * t; t6 = t2 * t2 * t2;
        if (abs(d) < 1e-12) break;
      }
      const s = sin(t) / M3;
      if (abs(s) > 1) return null;
      const l = M3 * x * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)) / cos(t);
      return abs(l) <= PI + 1e-9 ? [l, asin(s)] : null;
    },
  },
  winkel: {
    name: 'Winkel tripel', year: '1921', kind: 'pseudo',
    note: 'A compromise: the average of Aitoff and an equirectangular map. Nothing is exact, nothing is terrible. National Geographic\u2019s world maps since 1998.',
    fwd: (l, p) => { const a = aitoff(l, p); return [(a[0] + l * WINK_COS) / 2, (a[1] + p) / 2]; },
    inv(x, y, guess) {
      if (abs(y) > HALF + 1e-9) return null;
      // quick reject outside the outline, from a table of the edge (x at lambda = pi) by height
      const E = this.edge || (this.edge = (() => { const t = []; for (let i = 0; i <= 400; i++) { const f = this.fwd(PI, HALF * i / 400); t.push(f); } return t; })());
      const ay = abs(y); let lo = 0, hi = 400;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (E[m][1] < ay) lo = m; else hi = m; }
      if (abs(x) > Math.max(E[lo][0], E[hi][0]) + 1e-3) return null;
      if (guess) { const q = newton(this.fwd, x, y, guess[0], guess[1]); if (q) return q; }
      return newton(this.fwd, x, y, x / ((1 + WINK_COS) / 2) * 0.9, y);
    },
  },
  ortho: Object.assign(azimuthal(c => sin(c), r => r <= 1 ? asin(r) : null, HALF, c => cos(c)), {
    name: 'Orthographic', year: 'c. 150 BC', note: 'The globe as seen from far away. Only half the world fits, and the edges are foreshortened to nothing.' }),
  stereo: Object.assign(azimuthal(c => 2 * tan(c / 2), r => 2 * atan(r / 2), 2.2, c => 1 / (cos(c / 2) * cos(c / 2))), {
    name: 'Stereographic', year: 'c. 150 BC', note: 'Conformal and azimuthal: every circle on the globe stays a circle on the map. Area swells fast away from the centre (cut here at 126°).' }),
  aeqd: Object.assign(azimuthal(c => c, r => r <= PI ? r : null, PI, () => 1), {
    name: 'Azimuthal equidistant', year: '11th c.', note: 'Every distance and direction from the centre is true, so the whole world fits in a disc whose rim is one point: the antipode. The UN emblem uses a polar version.' }),
  laea: Object.assign(azimuthal(c => 2 * sin(c / 2), r => r <= 2 ? 2 * asin(r / 2) : null, PI, c => cos(c / 2)), {
    name: 'Lambert azimuthal', year: '1772', note: 'Equal-area and azimuthal: the whole world in a disc with honest areas. Shapes tear apart toward the rim, which is the antipode.' }),
  gnomonic: Object.assign(azimuthal(c => tan(c), r => atan(r), 65 * PI / 180, c => 1 / (cos(c) * cos(c))), {
    name: 'Gnomonic', year: 'c. 550 BC', note: 'Every great circle is a straight line: rule a line and you have the shortest route. Less than half the world fits (cut here at 65°).' }),
};
for (const k in P) { P[k].id = k; if (!P[k].visible) P[k].visible = () => true; }

// Rotation: bring geographic (lon, lat) to a frame centred on (lon0, lat0), then turn by roll.
function rotator(lon0, lat0, roll) {
  const cb = cos(lat0), sb = sin(lat0), cg = cos(roll || 0), sg = sin(roll || 0);
  return {
    fwd(l, p) {
      l -= lon0;
      const cp = cos(p), x = cp * cos(l), y = cp * sin(l), z = sin(p);
      const x1 = x * cb + z * sb, z1 = -x * sb + z * cb;
      const y2 = y * cg - z1 * sg, z2 = y * sg + z1 * cg;
      return [atan2(y2, x1), asin(clampA(z2))];
    },
    inv(l, p) {
      const cp = cos(p), x1 = cp * cos(l), y2 = cp * sin(l), z2 = sin(p);
      const y = y2 * cg + z2 * sg, z1 = -y2 * sg + z2 * cg;
      const x = x1 * cb - z1 * sb, z = x1 * sb + z1 * cb;
      let lon = atan2(y, x) + lon0;
      if (lon > PI) lon -= 2 * PI; if (lon < -PI) lon += 2 * PI;
      return [lon, asin(clampA(z))];
    }
  };
}

// Tissot: semi-axes a >= b of the indicatrix at (l, p) in the projection's own frame.
function tissot(pr, l, p) {
  if (pr.rhoD) {
    // azimuthal: radial scale rho'(c), scale across rho(c)/sin(c) (exact, also near the antipode)
    const c = acos(clampA(cos(p) * cos(l)));
    const r1 = abs(pr.rhoD(c)), r2 = c < 1e-9 ? r1 : pr.rho(c) / sin(c);
    if (!isFinite(r2)) return null;
    return { a: Math.max(r1, r2), b: Math.min(r1, r2), s: r1 * r2 };
  }
  const h = 1e-5;
  if (cos(p) < 1e-6) return null;
  // one-sided differences that step away from the poles and from the cut at lambda = ±pi
  const sp = p + h > HALF ? -1 : 1, sl = l + h > PI ? -1 : 1, cp = cos(p);
  const f0 = pr.fwd(l, p), fl = pr.fwd(l + sl * h, p), fp = pr.fwd(l, p + sp * h);
  const xl = sl * (fl[0] - f0[0]) / h / cp, yl = sl * (fl[1] - f0[1]) / h / cp;
  const xp = sp * (fp[0] - f0[0]) / h, yp = sp * (fp[1] - f0[1]) / h;
  const H2 = xp * xp + yp * yp, K2 = xl * xl + yl * yl, s = abs(xl * yp - yl * xp);
  const A = sqrt(Math.max(H2 + K2 + 2 * s, 0)), B = sqrt(Math.max(H2 + K2 - 2 * s, 0));
  return { a: (A + B) / 2, b: (A - B) / 2, s };
}

// Goldberg & Gott (2007) isotropy I, area A and distance D errors by Monte Carlo over the
// sphere (uniform points; random pairs for D). Same seed every time so the table is stable.
function scores(pr, n) {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const q = pr.full ? { fwd: pr.full } : pr, vis = pr.full ? () => true : pr.visible;
  const la = [], li = [];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p = asin(2 * rnd() - 1), l = (2 * rnd() - 1) * PI;
    pts.push([l, p]);
    if (!vis(l, p)) continue;
    const t = tissot(q, l, p);
    if (!t || !(t.b > 0) || !isFinite(t.a)) continue;
    li.push(log(t.a / t.b)); la.push(log(t.a * t.b));
  }
  const rms = (arr, centre) => { const m = centre ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; return sqrt(arr.reduce((s, v) => s + (v - m) * (v - m), 0) / arr.length); };
  const ld = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [l1, p1] = pts[i], [l2, p2] = pts[i + 1];
    if (!vis(l1, p1) || !vis(l2, p2)) continue;
    const g = acos(clampA(sin(p1) * sin(p2) + cos(p1) * cos(p2) * cos(l1 - l2)));
    const a = q.fwd(l1, p1), b = q.fwd(l2, p2), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (g > 1e-9 && d > 1e-12) ld.push(log(d / g));
  }
  return { I: rms(li, false), A: rms(la, true), D: rms(ld, true), shown: li.length / n };
}

window.Flat = { P, rotator, tissot, scores, newton };
})();
