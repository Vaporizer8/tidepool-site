// sun.js: the sun's place for a planet on a Kepler orbit (Tidepool / analemma).
// A planet is {e, tilt (deg), peri (deg: the sun's longitude at perihelion, counted from the
// spring equinox), year (in the planet's own solar days)}.
// Returns the equation of time (fraction of a day; + means the sundial is ahead of the clock)
// and the sun's declination (deg).
(function (root) {
  const D = Math.PI / 180;
  function kepler(M, e) {
    let E = e < 0.8 ? M : Math.PI;
    for (let i = 0; i < 30; i++) {
      const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-12) break;
    }
    return E;
  }
  function wrap(x) { // to (-pi, pi]
    x = (x + Math.PI) % (2 * Math.PI);
    if (x < 0) x += 2 * Math.PI;
    return x - Math.PI;
  }
  // M in radians. parts: which effects to include.
  function sunAt(p, M, parts) {
    parts = parts || { ecc: true, tilt: true };
    const e = parts.ecc ? p.e : 0;
    const eps = parts.tilt ? p.tilt * D : 0;
    const E = kepler(M, e);
    const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    const w = p.peri * D;
    const lam = nu + w;           // true longitude of the sun
    const L = M + w;              // mean sun
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const eot = wrap(L - ra) / (2 * Math.PI);  // fraction of a day
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) / D;
    return { eot, dec, lam: ((lam / D) % 360 + 360) % 360 };
  }
  // The same, given the mean sun's longitude L (deg) instead of the mean anomaly.
  function sunFromL(p, L, parts) { return sunAt(p, (L - p.peri) * D, parts); }
  // Mean anomaly (rad) at a given true anomaly (rad).
  function meanFromTrue(nu, e) {
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
    return E - e * Math.sin(E);
  }
  // Mean longitude (deg) at the moment the true sun crosses the spring equinox (longitude 0).
  function meanLAtEquinox(p) { return meanFromTrue(-p.peri * D, p.e) / D + p.peri; }
  // Earth: mean longitude of the sun and longitude of perihelion, days d from J2000.0 (Meeus-style
  // low-precision terms). The perihelion creeps ~0.0172 deg a year against the equinox: one day of
  // calendar every ~58 years, a full turn in ~21,000 years.
  function earthL(d) { return 280.460 + 0.9856474 * d; }
  function earthPeri(d) { return 282.9404 + 4.70935e-5 * d; }
  // Altitude and azimuth (deg, azimuth from north through east) at local mean time t (hours)
  function sky(lat, dec, eotDays, t) {
    const H = (2 * Math.PI) * ((t - 12) / 24 + eotDays); // hour angle of the true sun
    const f = lat * D, d = dec * D;
    const sa = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H);
    const alt = Math.asin(Math.max(-1, Math.min(1, sa)));
    const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H));
    return { alt: alt / D, az: ((az / D) % 360 + 360) % 360 };
  }
  // Earth: J2000 mean anomaly 357.529 + 0.98560028 d; sun's longitude of perihelion 282.94 deg.
  const PLANETS = {
    earth: { name: 'Earth', e: 0.0167, tilt: 23.44, peri: 282.94, year: 365.2422 },
    mars: { name: 'Mars', e: 0.0935, tilt: 25.19, peri: 251.0, year: 668.59 }
  };
  root.Sun = { kepler, sunAt, sunFromL, meanLAtEquinox, earthL, earthPeri, sky, PLANETS, wrap };
})(typeof window !== 'undefined' ? window : globalThis);
