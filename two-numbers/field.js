// field.js: Earth's main magnetic field from IGRF-14, at sea level, for any year 1900-2030.
// Needs data/igrf14.js (window.IGRF). Works in the browser and in Node (require).
(function (root) {
  const IG = root.IGRF || (typeof require !== 'undefined' ? (require('./data/igrf14.js'), root.IGRF) : null);
  const A = 6371.2;               // IGRF reference radius, km
  const WA = 6378.137, WF = 1 / 298.257223563, WB = WA * (1 - WF); // WGS84
  const D2R = Math.PI / 180;

  // Coefficients for one year: linear between the five-year epochs (the IGRF convention).
  const cache = new Map();
  function coeffs(year) {
    const key = Math.round(year * 100) / 100;
    if (cache.has(key)) return cache.get(key);
    const ep = IG.epochs;
    let y = Math.min(Math.max(key, ep[0]), ep[ep.length - 1]);
    let i = 0;
    while (i < ep.length - 2 && y >= ep[i + 1]) i++;
    const t = (y - ep[i]) / (ep[i + 1] - ep[i]);
    let N = 0;
    for (const r of IG.rows) N = Math.max(N, r[0]);
    const g = [], h = [];
    for (let n = 0; n <= N; n++) { g.push(new Float64Array(n + 1)); h.push(new Float64Array(n + 1)); }
    for (const r of IG.rows) {
      const n = r[0], m = r[1];
      const v = r[2 + i] + t * (r[3 + i] - r[2 + i]);
      if (m >= 0) g[n][m] = v; else h[n][-m] = v;
    }
    const c = { N, g, h };
    if (cache.size > 400) cache.clear();
    cache.set(key, c);
    return c;
  }

  // Field at geodetic latitude/longitude (degrees), height 0. Returns nT and degrees.
  // X north, Y east, Z down; F total; H horizontal; I inclination (+ down); D declination (+ east).
  function field(lat, lon, year) {
    const { N, g, h } = coeffs(year);
    // geodetic -> geocentric (ellipsoid surface)
    const la = lat * D2R, sl = Math.sin(la), cl = Math.cos(la);
    const a2 = WA * WA, b2 = WB * WB;
    const rho = Math.hypot(WA * cl, WB * sl);
    const r = Math.sqrt((a2 * a2 * cl * cl + b2 * b2 * sl * sl) / (rho * rho));
    const cd = rho / r, sd = (a2 - b2) / (rho * r) * cl * sl; // cos/sin of (geocentric - geodetic colatitude)
    const ct = sl * cd - cl * sd, st = cl * cd + sl * sd;     // geocentric colatitude
    const ph = lon * D2R;
    const P = [], dP = [];
    for (let n = 0; n <= N; n++) { P.push(new Float64Array(n + 1)); dP.push(new Float64Array(n + 1)); }
    P[0][0] = 1; dP[0][0] = 0;
    for (let n = 1; n <= N; n++) {
      for (let m = 0; m <= n; m++) {
        if (n === m) {
          const k = n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n));
          P[n][n] = k * st * P[n - 1][n - 1];
          dP[n][n] = k * (ct * P[n - 1][n - 1] + st * dP[n - 1][n - 1]);
        } else {
          const k = Math.sqrt(n * n - m * m);
          const k2 = n >= 2 && m <= n - 2 ? Math.sqrt((n - 1) * (n - 1) - m * m) : 0;
          const p2 = m <= n - 2 ? P[n - 2][m] : 0, d2 = m <= n - 2 ? dP[n - 2][m] : 0;
          P[n][m] = ((2 * n - 1) * ct * P[n - 1][m] - k2 * p2) / k;
          dP[n][m] = ((2 * n - 1) * (ct * dP[n - 1][m] - st * P[n - 1][m]) - k2 * d2) / k;
        }
      }
    }
    let Br = 0, Bt = 0, Bp = 0;
    const cm = [], sm = [];
    for (let m = 0; m <= N; m++) { cm.push(Math.cos(m * ph)); sm.push(Math.sin(m * ph)); }
    let ar = Math.pow(A / r, 2);
    for (let n = 1; n <= N; n++) {
      ar *= A / r;
      for (let m = 0; m <= n; m++) {
        const gc = g[n][m] * cm[m] + h[n][m] * sm[m];
        const gs = g[n][m] * sm[m] - h[n][m] * cm[m];
        Br += (n + 1) * ar * gc * P[n][m];
        Bt -= ar * gc * dP[n][m];
        Bp += ar * m * gs * P[n][m];
      }
    }
    Bp /= st;
    // geocentric north/down -> geodetic north/down
    const Xc = -Bt, Zc = -Br;
    const X = Xc * cd + Zc * sd, Z = -Xc * sd + Zc * cd, Y = Bp;
    const H = Math.hypot(X, Y), F = Math.hypot(H, Z);
    return { X, Y, Z, H, F, I: Math.atan2(Z, H) / D2R, D: Math.atan2(Y, X) / D2R };
  }

  const api = { field, coeffs, years: () => [IG.epochs[0], IG.epochs[IG.epochs.length - 1]] };
  root.Field = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
