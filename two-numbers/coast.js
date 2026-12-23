// coast.js: the open Atlantic coast of the south-eastern US, Miami to Virginia Beach, as a
// hand-picked line through beaches and capes (approximate positions, to about 0.1 degree),
// resampled every 5 km. Distances run north from Miami.
(function (root) {
  const PTS = [
    ['Miami Beach', 25.79, -80.13], ['Boca Raton', 26.35, -80.07], ['Jupiter Inlet', 26.94, -80.07],
    ['Fort Pierce', 27.47, -80.29], ['Melbourne Beach', 28.07, -80.56], ['Cape Canaveral', 28.46, -80.53],
    ['Daytona Beach', 29.21, -81.00], ['St. Augustine', 29.89, -81.28], ['Jacksonville Beach', 30.29, -81.39],
    ['Cumberland Island', 30.85, -81.42], ['Tybee Island', 32.00, -80.84], ['Charleston', 32.75, -79.87],
    ['Myrtle Beach', 33.69, -78.88], ['Cape Fear', 33.84, -77.96], ['Cape Lookout', 34.58, -76.53],
    ['Cape Hatteras', 35.22, -75.53], ['Oregon Inlet', 35.77, -75.52], ['Virginia Beach', 36.85, -75.97]
  ];
  const KM_LAT = 110.57, KM_LON = 111.32;
  const km = (a, b) => Math.hypot((b[1] - a[1]) * KM_LAT, (b[2] - a[2]) * KM_LON * Math.cos((a[1] + b[1]) / 2 * Math.PI / 180));
  const line = []; // [lat, lon, km from Miami]
  const named = [];
  let D = 0;
  for (let i = 0; i < PTS.length; i++) {
    named.push({ name: PTS[i][0], lat: PTS[i][1], lon: PTS[i][2], d: D });
    if (i === PTS.length - 1) { line.push([PTS[i][1], PTS[i][2], D]); break; }
    const L = km(PTS[i], PTS[i + 1]), n = Math.max(1, Math.round(L / 5));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      line.push([PTS[i][1] + u * (PTS[i + 1][1] - PTS[i][1]), PTS[i][2] + u * (PTS[i + 1][2] - PTS[i][2]), D + u * L]);
    }
    D += L;
  }
  // where along the coast a value of one number sits in a given year (null if off the coast)
  function where(Field, year, key, val) {
    let prev = null;
    for (const p of line) {
      const v = Field.field(p[0], p[1], year)[key];
      if (prev && (prev.v - val) * (v - val) <= 0 && prev.v !== v) {
        const u = (val - prev.v) / (v - prev.v);
        return { d: prev.p[2] + u * (p[2] - prev.p[2]), lat: prev.p[0] + u * (p[0] - prev.p[0]), lon: prev.p[1] + u * (p[1] - prev.p[1]) };
      }
      prev = { p, v };
    }
    return null;
  }
  const api = { line, named, length: D, where };
  root.Coast = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
