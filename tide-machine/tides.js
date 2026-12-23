// Harmonic tide prediction, the sum Kelvin's machine computed with pulleys:
//   height(t) = Σ f·H·cos(V(t) + u − G)
// H, G: a station's amplitude and Greenwich phase lag (NOAA, metres, GMT).
// V: the constituent's astronomical argument, from mean longitudes of the Moon (s),
//    Sun (h), lunar perigee (p) and solar perigee (p1), plus T, the Sun's hour angle + 180°.
// f, u: the 18.6-year nodal corrections (Schureman 1958), from the Moon's node N.
(function (root) {
'use strict';
const D2R = Math.PI / 180;
// [T, s, h, p, p1, offset°, nodal group]
const ARG = {
  M2:  [2,-2, 2, 0, 0,   0,'M2'], S2:  [2, 0, 0, 0, 0,   0,''],   N2:  [2,-3, 2, 1, 0,   0,'M2'],
  K1:  [1, 0, 1, 0, 0, -90,'K1'], M4:  [4,-4, 4, 0, 0,   0,'M4'], O1:  [1,-2, 1, 0, 0,  90,'O1'],
  M6:  [6,-6, 6, 0, 0,   0,'M6'], MK3: [3,-2, 3, 0, 0, -90,'MK3'],S4:  [4, 0, 0, 0, 0,   0,''],
  MN4: [4,-5, 4, 1, 0,   0,'M4'], NU2: [2,-3, 4,-1, 0,   0,'M2'], S6:  [6, 0, 0, 0, 0,   0,''],
  MU2: [2,-4, 4, 0, 0,   0,'M2'], '2N2':[2,-4, 2, 2, 0,  0,'M2'], OO1: [1, 2, 1, 0, 0, -90,'OO1'],
  LAM2:[2,-1, 0, 1, 0, 180,'M2'], S1:  [1, 0, 0, 0, 0,   0,''],   J1:  [1, 1, 1,-1, 0, -90,'J1'],
  MM:  [0, 1, 0,-1, 0,   0,'MM'], SSA: [0, 0, 2, 0, 0,   0,''],   SA:  [0, 0, 1, 0, 0,   0,''],
  MSF: [0, 2,-2, 0, 0,   0,''],   MF:  [0, 2, 0, 0, 0,   0,'MF'], RHO: [1,-3, 3,-1, 0,  90,'O1'],
  Q1:  [1,-3, 1, 1, 0,  90,'O1'], T2:  [2, 0,-1, 0, 1,   0,''],   R2:  [2, 0, 1, 0,-1, 180,''],
  '2Q1':[1,-4, 1, 2, 0, 90,'O1'], P1:  [1, 0,-1, 0, 0,  90,''],   '2SM2':[2, 2,-2, 0, 0, 0,'M2i'],
  M3:  [3,-3, 3, 0, 0,   0,'M3'], L2:  [2,-1, 2,-1, 0, 180,'L2'], '2MK3':[3,-4, 3, 0, 0, 90,'2MK3'],
  K2:  [2, 0, 2, 0, 0,   0,'K2'], M8:  [8,-8, 8, 0, 0,   0,'M8'], MS4: [4,-2, 2, 0, 0,   0,'M2'],
};
const NAMES = {
  M2:'principal lunar', S2:'principal solar', N2:'larger lunar elliptic', K1:'lunisolar diurnal',
  O1:'principal lunar diurnal', P1:'principal solar diurnal', K2:'lunisolar semidiurnal',
  Q1:'larger lunar elliptic diurnal', NU2:'larger lunar evectional', L2:'smaller lunar elliptic',
  M4:'shallow water overtide of M2', M6:'shallow water overtide', MS4:'shallow water M2+S2',
  MN4:'shallow water M2+N2', SA:'solar annual', SSA:'solar semiannual', MF:'lunisolar fortnightly',
  MM:'lunar monthly', MSF:'lunisolar synodic fortnightly', '2N2':'lunar elliptic second order',
  MU2:'variational', LAM2:'smaller lunar evectional', T2:'larger solar elliptic', R2:'smaller solar elliptic',
  J1:'smaller lunar elliptic diurnal', OO1:'lunar diurnal', RHO:'larger lunar evectional diurnal',
  '2Q1':'lunar elliptic diurnal second order', MK3:'shallow water terdiurnal', '2MK3':'shallow water terdiurnal',
  M3:'lunar terdiurnal', M8:'shallow water eighth-diurnal', S4:'shallow water overtide of S2',
  S6:'shallow water overtide of S2', S1:'solar diurnal', '2SM2':'shallow water semidiurnal',
};
// Mean longitudes in degrees at time ms (UTC milliseconds); D = days from J2000.0.
function astro(ms) {
  const D = (ms - Date.UTC(2000, 0, 1, 12)) / 864e5, Tc = D / 36525;
  const s  = 218.3164477 + 481267.88123421 * Tc - 0.0015786 * Tc * Tc;
  const h  = 280.46646 + 36000.76983 * Tc + 0.0003032 * Tc * Tc;
  const p  = 83.3532465 + 4069.0137287 * Tc - 0.0103200 * Tc * Tc;
  const N  = 125.04452 - 1934.136261 * Tc + 0.0020708 * Tc * Tc;
  const p1 = 282.93735 + 1.71946 * Tc + 0.00046 * Tc * Tc;
  const hours = ((ms / 36e5) % 24 + 24) % 24;
  return { T: 180 + 15 * hours, s, h, p, N, p1 };
}
function nodal(N, p) {
  const c = k => Math.cos(k * N * D2R), sn = k => Math.sin(k * N * D2R);
  const M2 = [1.0004 - 0.0373 * c(1) + 0.0002 * c(2), -2.14 * sn(1)];
  const K1 = [1.0060 + 0.1150 * c(1) - 0.0088 * c(2) + 0.0006 * c(3), -8.86 * sn(1) + 0.68 * sn(2) - 0.07 * sn(3)];
  const O1 = [1.0089 + 0.1871 * c(1) - 0.0147 * c(2) + 0.0014 * c(3), 10.80 * sn(1) - 1.34 * sn(2) + 0.19 * sn(3)];
  // L2 has its own correction, which depends on the lunar perigee too (Schureman eq. 213-215).
  const xi = 11.87 * sn(1) - 1.34 * sn(2) + 0.19 * sn(3), nu = 12.94 * sn(1) - 1.34 * sn(2) + 0.19 * sn(3);
  const I = Math.acos(0.91370 - 0.03569 * c(1)), t2 = Math.tan(I / 2) ** 2, P = 2 * (p - xi) * D2R;
  const iRa = Math.sqrt(1 - 12 * t2 * Math.cos(P) + 36 * t2 * t2);
  const R = Math.atan2(Math.sin(P), 1 / (6 * t2) - Math.cos(P)) / D2R;
  const g = {
    '': [1, 0], M2, K1, O1, L2: [M2[0] * iRa, 2 * xi - 2 * nu + R],
    K2: [1.0241 + 0.2863 * c(1) + 0.0083 * c(2) - 0.0015 * c(3), -17.74 * sn(1) + 0.68 * sn(2) - 0.04 * sn(3)],
    J1: [1.1029 + 0.1676 * c(1) - 0.0170 * c(2) + 0.0016 * c(3), -12.94 * sn(1) + 1.34 * sn(2) - 0.19 * sn(3)],
    OO1:[1.1027 + 0.6504 * c(1) + 0.0317 * c(2) - 0.0014 * c(3), -36.68 * sn(1) + 4.02 * sn(2) - 0.57 * sn(3)],
    MF: [1.0429 + 0.4135 * c(1) - 0.0040 * c(2), -23.74 * sn(1) + 2.68 * sn(2) - 0.38 * sn(3)],
    MM: [1.0000 - 0.1300 * c(1) + 0.0013 * c(2), 0],
    M4: [M2[0] ** 2, 2 * M2[1]], M6: [M2[0] ** 3, 3 * M2[1]], M8: [M2[0] ** 4, 4 * M2[1]],
    M3: [Math.pow(M2[0], 1.5), 1.5 * M2[1]], M2i: [M2[0], -M2[1]],
    MK3: [M2[0] * K1[0], M2[1] + K1[1]], '2MK3': [M2[0] ** 2 * K1[0], 2 * M2[1] - K1[1]],
  };
  return g;
}
// One constituent's term, in metres, and its parts (for drawing a pulley).
function terms(station, ms) {
  const a = astro(ms), g = nodal(a.N, a.p), out = [];
  for (const [name, H, G] of station.c) {
    const A = ARG[name]; if (!A || !H) continue;
    const [fN, uN] = g[A[6]];
    const V = A[0] * a.T + A[1] * a.s + A[2] * a.h + A[3] * a.p + A[4] * a.p1 + A[5];
    const phase = ((V + uN - G) % 360 + 360) % 360;
    out.push({ name, amp: fN * H, phase, value: fN * H * Math.cos(phase * D2R) });
  }
  return out;
}
function height(station, ms, only) {
  let z = 0;
  for (const t of terms(station, ms)) if (!only || only.has(t.name)) z += t.value;
  return z;
}
// Speeds in degrees per hour, from the same arguments.
const RATE = { T: 15, s: 0.5490165, h: 0.0410686, p: 0.0046418, p1: 0.0000020 };
function speed(name) { const A = ARG[name]; return A[0] * RATE.T + A[1] * RATE.s + A[2] * RATE.h + A[3] * RATE.p + A[4] * RATE.p1; }
// Highs and lows between two times, refined to the minute.
function extremes(station, t0, t1, only) {
  const step = 6 * 6e4, res = [];
  let a = height(station, t0 - step, only), b = height(station, t0, only);
  for (let t = t0; t < t1; t += step) {
    const c = height(station, t + step, only);
    if ((b > a && b >= c) || (b < a && b <= c)) {
      let best = t, bv = b;
      for (let m = -6; m <= 6; m++) { const v = height(station, t + m * 6e4, only); if (b > a ? v > bv : v < bv) { bv = v; best = t + m * 6e4; } }
      res.push({ t: best, v: bv, type: b > a ? 'H' : 'L' });
    }
    a = b; b = c;
  }
  return res;
}
root.Tides = { ARG, NAMES, astro, nodal, terms, height, extremes, speed };
})(typeof window !== 'undefined' ? window : globalThis);
