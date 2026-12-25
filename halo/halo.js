// Light through six-sided ice crystals. No DOM in here, so it runs in Node as well as the page.
// World: x points at the horizon under the sun, z is up. Angles in radians unless a name says otherwise.
(function (root) {
'use strict';
const RAD = Math.PI / 180, AP = Math.sqrt(3) / 2; // crystal: corners at distance 1, sides at AP, half length q

// Refractive index of ice, Warren & Brandt (2008), 400 to 700 nm in steps of 10
const ICE = [1.3194,1.3185,1.3177,1.3170,1.3163,1.3157,1.3151,1.3145,1.3140,1.3135,1.3130,1.3126,1.3121,1.3117,1.3114,1.3110,
  1.3106,1.3103,1.3100,1.3097,1.3094,1.3091,1.3088,1.3085,1.3083,1.3080,1.3078,1.3076,1.3073,1.3071,1.3069];
const N_MID = 1.3110; // 550 nm

// Colour of each wavelength in linear sRGB, scaled so that all of them together make (1,1,1).
// CIE 1931 matching functions as fitted by Wyman, Sloan & Shirley (2013).
const lobe = (x, m, a, b) => { const t = (x - m) / (x < m ? a : b); return Math.exp(-0.5 * t * t); };
const cmf = l => [1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442, 16, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2),
  0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
  1.217 * lobe(l, 437, 11.8, 36) + 0.681 * lobe(l, 459, 26, 13.8)];
const RGB = ICE.map((_, i) => {
  const [x, y, z] = cmf(400 + 10 * i);
  return [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.2040 * y + 1.0570 * z];
});
for (let k = 0; k < 3; k++) { const m = RGB.reduce((s, c) => s + c[k], 0) / RGB.length; for (const c of RGB) c[k] /= m; }

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dirOf = (az, el) => [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];

// Faces: 0..5 are the sides (outward normal at 60° k), 6 is the top end, 7 the bottom end
const NORM = [];
for (let k = 0; k < 6; k++) NORM.push([Math.cos(k * 60 * RAD), Math.sin(k * 60 * RAD), 0]);
NORM.push([0, 0, 1], [0, 0, -1]);
const isEnd = f => f > 5;

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = R => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());

// Four ways to fall. Returns the crystal's three axes in the world: X (normal of side 0), Y, Z (the long axis).
const KINDS = ['plate', 'column', 'parry', 'any'];
function frame(e, phi, psi) {
  const ce = Math.cos(e), se = Math.sin(e), cp = Math.cos(phi), sp = Math.sin(phi), c = Math.cos(psi), s = Math.sin(psi);
  const Z = [ce * cp, ce * sp, se], e1 = [-sp, cp, 0], e2 = [-se * cp, -se * sp, ce];
  const X = [0, 1, 2].map(i => c * e2[i] + s * e1[i]), Y = [0, 1, 2].map(i => s * e2[i] - c * e1[i]);
  // Z × X = Y keeps it right-handed
  return { X, Y: [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]], Z };
}
function orient(kind, tilt, R) {
  const phi = 2 * Math.PI * R(), spin = 2 * Math.PI * R();
  if (kind === 'plate') return frame(Math.PI / 2 - Math.hypot(gauss(R), gauss(R)) * tilt, phi, spin);
  if (kind === 'column') return frame(gauss(R) * tilt, phi, spin);
  if (kind === 'parry') return frame(gauss(R) * tilt, phi, gauss(R) * tilt);
  return frame(Math.asin(2 * R() - 1), phi, spin);
}
const toLocal = (F, v) => [dot(F.X, v), dot(F.Y, v), dot(F.Z, v)];
const toWorld = (F, v) => [0, 1, 2].map(i => F.X[i] * v[0] + F.Y[i] * v[1] + F.Z[i] * v[2]);

function fresnel(ci, ct, n1, n2) {
  const a = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), b = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
  return (a * a + b * b) / 2;
}
const MAXHIT = 10;
// One ray, direction d (in the crystal's own axes), through a prism of half length q and index n.
// Returns {w: shadow area relative to the average, path: faces met, pts, out} or null if the light gets lost.
function trace(d, q, n, R) {
  const A = new Array(8); let tot = 0;
  for (let f = 0; f < 8; f++) { const c = -dot(d, NORM[f]); A[f] = c > 0 ? c * (f < 6 ? 2 * q : 3 * AP) : 0; tot += A[f]; }
  let r = R() * tot, f = 0; while (f < 7 && (r -= A[f]) > 0) f++;
  if (A[f] <= 0) return null;
  const m = NORM[f]; let p;
  if (f < 6) { const u = R() - 0.5; p = [AP * m[0] - u * m[1], AP * m[1] + u * m[0], q * (2 * R() - 1)]; }
  else { // a hexagon is three rhombi
    const k = Math.floor(3 * R()) * 120 + 30, a = R(), b = R();
    p = [a * Math.cos(k * RAD) + b * Math.cos((k + 120) * RAD), a * Math.sin(k * RAD) + b * Math.sin((k + 120) * RAD), m[2] * q];
  }
  const w = tot / ((12 * q + 6 * AP) / 4), ci = -dot(d, m), ct = Math.sqrt(1 - (1 - ci * ci) / (n * n));
  const path = [f], pts = [p];
  if (R() < fresnel(ci, ct, 1, n)) return { w, path, pts, bounced: true, out: d.map((x, i) => x + 2 * ci * m[i]) };
  let v = d.map((x, i) => x / n + (ci / n - ct) * m[i]);
  for (let h = 0; h < MAXHIT; h++) {
    let t = 1e9, g = -1;
    for (let k = 0; k < 8; k++) { const c = dot(v, NORM[k]); if (c > 1e-7 && k !== f) { const s = ((k < 6 ? AP : q) - dot(p, NORM[k])) / c; if (s < t) { t = s; g = k; } } }
    if (g < 0) return null;
    p = p.map((x, i) => x + t * v[i]); f = g; path.push(f); pts.push(p);
    const N = NORM[f], c1 = dot(v, N), s2 = n * n * (1 - c1 * c1);
    if (s2 < 1) { const c2 = Math.sqrt(1 - s2); if (R() >= fresnel(c1, c2, n, 1)) return { w, path, pts, out: v.map((x, i) => n * x + (c2 - n * c1) * N[i]) }; }
    v = v.map((x, i) => x - 2 * c1 * N[i]);
  }
  return null;
}

// One ray from the sun to the sky. mix: {plate:{amount,tilt°,q}, ...}. See: the direction you look in to catch it.
function sample(alt, mix, R) {
  let tot = 0; for (const k of KINDS) tot += mix[k].amount;
  let r = R() * tot, kind = 'any'; for (const k of KINDS) { if (mix[k].amount > 0) { kind = k; if ((r -= mix[k].amount) <= 0) break; } }
  const o = mix[kind], F = orient(kind, o.tilt * RAD, R);
  const rr = 0.267 * RAD * Math.sqrt(R()), a = 2 * Math.PI * R(), sun = dirOf(rr * Math.cos(a) / Math.cos(alt), alt + rr * Math.sin(a));
  const li = Math.min(30, Math.floor(R() * 31)), d = sun.map(x => -x), res = trace(toLocal(F, d), o.q, ICE[li], R);
  if (!res) return null;
  const out = toWorld(F, res.out);
  if (dot(out, d) > 0.99999) return null; // straight through: that's just the sun
  return { kind, F, q: o.q, tilt: o.tilt, li, d, out, see: out.map(x => -x), w: res.w, path: res.path, pts: res.pts, bounced: !!res.bounced };
}

// ---- what theory says, used for the labels and the checks ----
const minDev = (wedge, n = N_MID) => 2 * Math.asin(n * Math.sin(wedge * RAD / 2)) / RAD - wedge;
const dogAz = (alt, n = N_MID) => { const s = Math.sqrt(n * n - Math.sin(alt) ** 2) / Math.cos(alt) / 2; return s < 1 ? 2 * Math.asin(s) - 60 * RAD : NaN; };
const czaEl = (alt, n = N_MID) => { const c = Math.sqrt(n * n - Math.cos(alt) ** 2); return c < 1 ? Math.asin(c) : NaN; };
const chaEl = (alt, n = N_MID) => { const c = Math.sqrt(n * n - Math.sin(alt) ** 2); return c < 1 ? Math.acos(c) : NaN; };
// Parry columns lying square to the sun: a flat problem, in through a side and out through one 120° further round
function parryEl(alt, n = N_MID) {
  const d = [-Math.cos(alt), -Math.sin(alt)], out = [];
  for (let k = 0; k < 6; k++) for (const s of [-120, 120]) {
    const a = (90 + 60 * k) * RAD, b = a + s * RAD, m = [Math.cos(a), Math.sin(a)], N = [Math.cos(b), Math.sin(b)];
    const ci = -(d[0] * m[0] + d[1] * m[1]); if (ci <= 0) continue;
    const ct = Math.sqrt(1 - (1 - ci * ci) / (n * n)), v = d.map((x, i) => x / n + (ci / n - ct) * m[i]);
    const c1 = v[0] * N[0] + v[1] * N[1], s2 = n * n * (1 - c1 * c1); if (c1 <= 0 || s2 >= 1) continue;
    const c2 = Math.sqrt(1 - s2), o = v.map((x, i) => n * x + (c2 - n * c1) * N[i]);
    out.push(Math.atan2(-o[1], -o[0]));
  }
  return out;
}

// ---- naming a ray by the way it went ----
function name(ray, altDeg) {
  const { kind, path, tilt, see } = ray, a = path[0], b = path[path.length - 1], above = see[2] > Math.sin(altDeg * RAD);
  const loose = kind === 'any' || tilt > 12, sideHits = path.slice(1, -1).filter(f => !isEnd(f)).length, endHits = path.length - 2 - sideHits;
  const el = Math.asin(Math.max(-1, Math.min(1, see[2]))) / RAD, level = Math.abs(el - altDeg) < 3 + 2 * tilt, mirrored = Math.abs(el + altDeg) < 3 + 2 * tilt;
  if (ray.bounced || path.length < 2) {
    if (loose) return 'scattered glare';
    if (kind === 'plate') return isEnd(a) ? (see[2] < 0 ? 'subsun' : 'sun pillar') : 'parhelic circle';
    return !isEnd(a) ? (kind === 'column' ? 'sun pillar and glare' : 'glare off the flat sides') : 'parhelic circle';
  }
  const turn = !isEnd(a) && !isEnd(b) ? Math.min((a - b + 6) % 6, (b - a + 6) % 6) : -1; // 2 means a 60° wedge
  if (turn === 2 && sideHits === 0) {
    if (loose) return '22° halo';
    if (kind === 'plate') return mirrored && endHits % 2 ? 'sub-sun dog' : 'sun dog';
    if (kind === 'parry') return endHits % 2 ? 'an unnamed bounce' : 'Parry arc';
    if (endHits % 2) return 'an unnamed bounce';
    return altDeg >= 29 ? 'circumscribed halo' : above ? 'upper tangent arc' : 'lower tangent arc';
  }
  if (kind === 'plate' && !loose && isEnd(a) && isEnd(b) && !sideHits && see[2] < 0) return 'subsun';
  if (isEnd(a) !== isEnd(b) && sideHits + endHits === 0) {
    if (loose) return '46° halo';
    if (kind === 'plate') return isEnd(a) ? 'circumzenithal arc' : 'circumhorizontal arc';
    return above ? 'supralateral arc' : 'infralateral arc';
  }
  if (kind === 'plate' && !loose && level) return 'parhelic circle';
  if (kind === 'plate' && !loose && mirrored) return 'subparhelic circle';
  if (kind !== 'plate' && !loose && level) return 'parhelic circle';
  return 'an unnamed bounce';
}

root.Halo = { RAD, AP, ICE, N_MID, RGB, KINDS, NORM, MAXHIT, dot, dirOf, isEnd, rng, gauss, frame, orient, toLocal, toWorld, trace, sample, minDev, dogAz, czaEl, chaEl, parryEl, name };
if (typeof module !== 'undefined') module.exports = root.Halo;
})(typeof window !== 'undefined' ? window : globalThis);
