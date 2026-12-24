// Flat earths: the bench. Maps are drawn pixel by pixel (inverse projection, then a lookup in an
// equirectangular raster of the countries); lines and the carried country are drawn forward.
'use strict';
(function () {
const { P, rotator, tissot, scores } = window.Flat;
const D2R = Math.PI / 180, R_EARTH = 6371.0088;
const $ = id => document.getElementById(id);
const ORDER = ['mercator', 'equirect', 'gallpeters', 'mollweide', 'equalearth', 'winkel', 'ortho', 'stereo', 'aeqd', 'laea', 'gnomonic'];
const C = window.COUNTRIES;
const byKey = {}; C.forEach((c, i) => { byKey[c.k] = i; });

// ---------- colours ----------
let col = {};
function readColours() {
  document.querySelectorAll('#probe i').forEach(el => {
    const m = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
    col[el.dataset.c] = m.slice(0, 3);
  });
}
const css = (c, a) => a === undefined ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const dark = () => (col.bg0 = col.card) && (col.card[0] + col.card[1] + col.card[2] < 300);

// ---------- country raster (equirectangular, ids) ----------
const TW = 2048, TH = 1024;
const tex = new Uint8Array(TW * TH);
(function buildTexture() {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  C.forEach((c, i) => {
    g.fillStyle = `rgb(${i + 1},0,0)`;
    g.beginPath();
    for (const r of c.r) {
      for (let j = 0; j < r.length; j += 2) {
        const x = (r[j] / 10 + 180) / 360 * TW, y = (90 - r[j + 1] / 10) / 180 * TH;
        j ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
    }
    g.fill('evenodd');
  });
  const d = g.getImageData(0, 0, TW, TH).data;
  // edge pixels are blended (and their red rounded), so they borrow a solid neighbour's id
  for (let i = 0; i < TW * TH; i++) tex[i] = d[i * 4 + 3] === 255 ? d[i * 4] : 0;
  for (let i = TW; i < TW * (TH - 1); i++) {
    const a = d[i * 4 + 3]; if (a === 255 || a < 100) continue;
    for (const j of [i - 1, i + 1, i - TW, i + TW]) if (d[j * 4 + 3] === 255) { tex[i] = d[j * 4]; break; }
  }
})();
function idAt(lon, lat) {
  let x = Math.floor((lon / D2R + 180) / 360 * TW), y = Math.floor((90 - lat / D2R) / 180 * TH);
  if (x >= TW) x -= TW; if (x < 0) x += TW; if (y >= TH) y = TH - 1; if (y < 0) y = 0;
  return tex[y * TW + x];
}

// ---------- state ----------
const S = { proj: 'mercator', lon0: 0, lat0: 0, shade: 'plain', tis: true, grat: true, tool: 'turn',
  carry: null, route: null };
let rot = rotator(0, 0, 0);
const cv = $('map'), g = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, scale = 1, cx = 0, cy = 0;

function bounds(pr) {
  if (pr.kind === 'azimuthal') { const r = Math.hypot(...pr.fwd(0, Math.min(pr.cmax, Math.PI - 1e-6))); const rr = pr.cmax >= Math.PI - 1e-6 ? Math.hypot(...pr.fwd(0, -Math.PI / 2 + 1e-9).map((v, i) => v)) : r; return [Math.max(r, rr) || r, Math.max(r, rr) || r]; }
  let xm = 0, ym = 0;
  for (let i = 0; i <= 90; i++) {
    const p = -Math.PI / 2 + Math.PI * i / 90;
    if (!pr.visible(0, p)) continue;
    const a = pr.fwd(Math.PI, p), b = pr.fwd(0, p);
    xm = Math.max(xm, Math.abs(a[0])); ym = Math.max(ym, Math.abs(b[1]));
  }
  return [xm, ym];
}
// azimuthal outline radius: rho at cmax measured along a meridian of the projection frame
function azR(pr) { return Math.hypot(...pr.fwd(0, Math.min(pr.cmax, Math.PI / 2))) * (pr.cmax > Math.PI / 2 + 1e-9 ? 1 : 1); }
function extent(pr) {
  if (pr.kind === 'azimuthal') {
    // fwd(l, 0) with l = cmax sits on the rim
    const r = pr.cmax >= Math.PI - 1e-9 ? Math.hypot(...pr.fwd(Math.PI - 1e-7, 0)) : Math.hypot(...pr.fwd(pr.cmax, 0));
    return [r, r];
  }
  return bounds(pr);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = cv.clientWidth;
  layout();
}
// the canvas takes the map's own shape, within limits
function layout() {
  const pr = P[S.proj], [xm, ym] = extent(pr);
  const h = Math.round(Math.max(W * 0.5, Math.min((W - 16) * ym / xm + 16, window.innerHeight * 0.8, 640)));
  if (h !== H || cv.width !== Math.round(W * dpr)) {
    H = h; cv.style.height = H + 'px';
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  scale = Math.min((W - 16) / (2 * xm), (H - 16) / (2 * ym));
  cx = W / 2; cy = H / 2;
}

// ---------- per-projection pixel cache ----------
const cache = new Map();
function pixelCache(res) {
  const key = S.proj + '|' + W + '|' + H + '|' + res;
  if (cache.has(key)) return cache.get(key);
  const pr = P[S.proj], w = Math.ceil(W / res), h = Math.ceil(H / res);
  const L = new Float32Array(w * h), Pp = new Float32Array(w * h), area = new Float32Array(w * h), ang = new Float32Array(w * h);
  // reference area scale: geometric mean over the sphere (as in the scorecard)
  const ref = refArea(pr);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    const x = ((i + 0.5) * res - cx) / scale, y = (cy - (j + 0.5) * res) / scale;
    const q = pr.inv(x, y, i > 0 && !isNaN(L[k - 1]) ? [L[k - 1], Pp[k - 1]] : null);
    if (!q || !pr.visible(q[0], q[1])) { L[k] = NaN; continue; }
    L[k] = q[0]; Pp[k] = q[1];
  }
  // distortion on a coarser grid, then spread
  const st = 2;
  for (let j = 0; j < h; j += st) for (let i = 0; i < w; i += st) {
    const k = j * w + i; if (isNaN(L[k])) continue;
    const t = tissot(pr, L[k], Pp[k]);
    const av = t ? Math.log2(t.a * t.b / ref) : 0, om = t && t.a > 0 ? 2 * Math.asin(Math.min(1, (t.a - t.b) / (t.a + t.b))) : 0;
    for (let dj = 0; dj < st && j + dj < h; dj++) for (let di = 0; di < st && i + di < w; di++) { const kk = k + dj * w + di; area[kk] = av; ang[kk] = om; }
  }
  const c = { w, h, res, L, P: Pp, area, ang, ids: new Uint8Array(w * h), ref };
  if (cache.size > 8) cache.delete(cache.keys().next().value);
  cache.set(key, c);
  return c;
}
const refs = {};
function refArea(pr) {
  if (refs[pr.id]) return refs[pr.id];
  let s = 0, n = 0, seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 6000; i++) {
    const p = Math.asin(2 * rnd() - 1), l = (2 * rnd() - 1) * Math.PI;
    if (!pr.visible(l, p)) continue;
    const t = tissot(pr, l, p); if (!t || !(t.b > 0)) continue;
    s += Math.log(t.a * t.b); n++;
  }
  return (refs[pr.id] = Math.exp(s / n));
}

// colour ramps
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
const BLUE = [59, 111, 196], RED = [212, 85, 58], CREAM = [236, 228, 208], PURPLE = [126, 64, 170];
function ramp(t) { return t < 0 ? mix(col.land, BLUE, Math.pow(-t, 0.8)) : mix(col.land, RED, Math.pow(t, 0.8)); }
function areaColour(v, land) {
  // v = log2 of area scale relative to the map's average; ±3 (1/8x to 8x) is full colour
  const c = ramp(Math.max(-1, Math.min(1, v / 3)));
  return land ? c : mix(c, col.sea, 0.62);
}
function angleColour(om, land) {
  const c = mix(col.land, PURPLE, Math.pow(Math.min(1, om / (D2R * 90)), 0.7));
  return land ? c : mix(c, col.sea, 0.62);
}

const off = document.createElement('canvas'), og = off.getContext('2d');
function renderRaster(res) {
  const c = pixelCache(res), { w, h, L, P: Pp, ids } = c;
  if (off.width !== w || off.height !== h) { off.width = w; off.height = h; }
  const img = og.createImageData(w, h), d = img.data;
  const sea = col.sea, land = col.land, offc = col.card, coast = col.coast;
  for (let k = 0; k < w * h; k++) {
    if (isNaN(L[k])) { ids[k] = 255; continue; }
    const q = rot.inv(L[k], Pp[k]);
    ids[k] = idAt(q[0], q[1]);
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, o = k * 4, id = ids[k];
    let cc;
    if (id === 255) { d[o] = offc[0]; d[o + 1] = offc[1]; d[o + 2] = offc[2]; d[o + 3] = 255; continue; }
    const isLand = id > 0;
    if (S.shade === 'area') cc = areaColour(c.area[k], isLand);
    else if (S.shade === 'angle') cc = angleColour(c.ang[k], isLand);
    else cc = isLand ? land : sea;
    // coast and borders: id changes to the right or below
    const r = i + 1 < w ? ids[k + 1] : id, b = j + 1 < h ? ids[k + w] : id;
    if ((r !== id && r !== 255) || (b !== id && b !== 255)) {
      const coastal = (r === 0 || b === 0 || id === 0);
      cc = mix(cc, coast, coastal ? 0.75 : 0.35);
    }
    d[o] = cc[0]; d[o + 1] = cc[1]; d[o + 2] = cc[2]; d[o + 3] = 255;
  }
  og.putImageData(img, 0, 0);
}

// ---------- forward drawing of lines ----------
const pr = () => P[S.proj];
function project(lon, lat) {
  const q = rot.fwd(lon, lat), p = pr();
  if (!p.visible(q[0], q[1])) return null;
  const f = p.fwd(q[0], q[1]);
  if (!isFinite(f[0]) || !isFinite(f[1])) return null;
  return [cx + f[0] * scale, cy - f[1] * scale, q[0]];
}
// draws a polyline of [lon, lat] (radians); breaks at the cut and outside the map
function polyline(pts, close) {
  const jump = Math.max(W, H) * 0.25;
  let prev = null, out = [], seg = [];
  const n = pts.length + (close ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = pts[i % pts.length], s = project(a[0], a[1]);
    if (!s || (prev && (Math.abs(s[2] - prev[2]) > Math.PI || Math.hypot(s[0] - prev[0], s[1] - prev[1]) > jump))) {
      if (seg.length > 1) out.push(seg); seg = [];
    }
    if (s) seg.push(s);
    prev = s;
  }
  if (seg.length > 1) out.push(seg);
  return out;
}
function strokeSegs(segs) {
  g.beginPath();
  for (const s of segs) { g.moveTo(s[0][0], s[0][1]); for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]); }
  g.stroke();
}
function densify(a, b, stepDeg) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / (stepDeg * D2R)));
  const o = []; for (let i = 0; i < n; i++) o.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return o;
}
let gratLines = null;
function graticule() {
  if (gratLines) return gratLines;
  gratLines = [];
  for (let lon = -180; lon < 180; lon += 15) gratLines.push(densify([lon * D2R, -90 * D2R], [lon * D2R, 90 * D2R], 1).concat([[lon * D2R, 90 * D2R]]));
  for (let lat = -75; lat <= 75; lat += 15) gratLines.push(densify([-180 * D2R, lat * D2R], [180 * D2R, lat * D2R], 1).concat([[180 * D2R, lat * D2R]]));
  return gratLines;
}
// small circle of angular radius r around (lon, lat)
function smallCircle(lon, lat, r, n) {
  const o = [], cl = Math.cos(lat), sl = Math.sin(lat);
  for (let i = 0; i < n; i++) {
    const az = 2 * Math.PI * i / n;
    const p = Math.asin(sl * Math.cos(r) + cl * Math.sin(r) * Math.cos(az));
    const l = lon + Math.atan2(Math.sin(az) * Math.sin(r) * cl, Math.cos(r) - sl * Math.sin(p));
    o.push([l, p]);
  }
  return o;
}
const TIS_R = 500 / R_EARTH;
let tisCircles = null;
function tissots() {
  if (tisCircles) return tisCircles;
  tisCircles = [];
  for (let lat = -60; lat <= 60; lat += 30) for (let lon = -165; lon < 180; lon += 30)
    tisCircles.push(smallCircle(lon * D2R, lat * D2R, TIS_R, 48));
  return tisCircles;
}

function outline() {
  const p = pr();
  g.beginPath();
  if (p.kind === 'azimuthal') {
    const [r] = extent(p);
    g.arc(cx, cy, r * scale, 0, 2 * Math.PI);
  } else {
    const n = 180;
    for (let i = 0; i <= n; i++) { const lat = -Math.PI / 2 + Math.PI * i / n; let f = p.fwd(Math.PI, lat); if (!p.visible(0, lat)) f = p.fwd(Math.PI, Math.sign(lat) * 85.05113 * D2R); i ? g.lineTo(cx + f[0] * scale, cy - f[1] * scale) : g.moveTo(cx + f[0] * scale, cy - f[1] * scale); }
    for (let i = n; i >= 0; i--) { const lat = -Math.PI / 2 + Math.PI * i / n; let f = p.fwd(-Math.PI, lat); if (!p.visible(0, lat)) f = p.fwd(-Math.PI, Math.sign(lat) * 85.05113 * D2R); g.lineTo(cx + f[0] * scale, cy - f[1] * scale); }
    g.closePath();
  }
  g.stroke();
}

// ---------- carried country ----------
function toVec(l, p) { return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; }
function toLL(v) { return [Math.atan2(v[1], v[0]), Math.asin(Math.max(-1, Math.min(1, v[2])))]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function rodrigues(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), kv = cross(k, v), kd = dot(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
}
function ringsLL(i) { return C[i].r.map(r => { const o = []; for (let j = 0; j < r.length; j += 2) o.push([r[j] / 10 * D2R, r[j + 1] / 10 * D2R]); return o; }); }
// Move a country over the globe so its centre lands on (lon, lat), keeping north up at its centre
// (as if slid along a meridian, then along a parallel): its size and shape on the globe don't change.
function carryTo(i, lon, lat) {
  const c = C[i], from = rotator(c.c[0] * D2R, c.c[1] * D2R, 0), to = rotator(lon, lat, 0);
  const home = ringsLL(i);
  const moved = home.map(r => r.map(([l, p]) => { const q = from.fwd(l, p); return to.inv(q[0], q[1]); }));
  S.carry = { i, lon, lat, home, moved };
}
// polygon on screen: returns {segs, area, closed}
function screenPoly(rings) {
  let area = 0, closed = true; const all = [];
  for (const r of rings) {
    const dense = [];
    for (let j = 0; j < r.length; j++) { const a = r[j], b = r[(j + 1) % r.length]; dense.push(...densify(a, unwrapTo(a, b), 1)); }
    const segs = polyline(dense, true);
    if (segs.length !== 1) { closed = false; all.push(...segs); continue; }
    const s = segs[0]; all.push(s);
    let A = 0; for (let j = 0; j < s.length; j++) { const p = s[j], q = s[(j + 1) % s.length]; A += p[0] * q[1] - q[0] * p[1]; }
    area += Math.abs(A) / 2;
  }
  return { segs: all, area, closed };
}
function unwrapTo(a, b) { let l = b[0]; while (l - a[0] > Math.PI) l -= 2 * Math.PI; while (l - a[0] < -Math.PI) l += 2 * Math.PI; return [l, b[1]]; }

// ---------- route ----------
function gcPoints(a, b, n) {
  const A = toVec(...a), B = toVec(...b), om = Math.acos(Math.max(-1, Math.min(1, dot(A, B))));
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (om < 1e-9) { o.push(a); continue; }
    const s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om);
    o.push(toLL([A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2]));
  }
  return { pts: o, km: om * R_EARTH };
}
const psi = p => Math.log(Math.tan(Math.PI / 4 + Math.max(-1.5703, Math.min(1.5703, p)) / 2));
function rhumbPoints(a, b, n) {
  let dl = b[0] - a[0]; if (dl > Math.PI) dl -= 2 * Math.PI; if (dl < -Math.PI) dl += 2 * Math.PI;
  const p1 = psi(a[1]), p2 = psi(b[1]), dp = b[1] - a[1], dps = p2 - p1;
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, ps = p1 + dps * t, lat = 2 * Math.atan(Math.exp(ps)) - Math.PI / 2;
    o.push([a[0] + dl * t, Math.abs(dps) < 1e-12 ? a[1] : lat]);
  }
  const q = Math.abs(dps) > 1e-12 ? dp / dps : Math.cos(a[1]);
  const km = Math.sqrt(dp * dp + q * q * dl * dl) * R_EARTH;
  const bearing = (Math.atan2(dl, dps) / D2R + 360) % 360;
  return { pts: o, km, bearing };
}
function gcBearing(a, b) {
  const y = Math.sin(b[0] - a[0]) * Math.cos(b[1]), x = Math.cos(a[1]) * Math.sin(b[1]) - Math.sin(a[1]) * Math.cos(b[1]) * Math.cos(b[0] - a[0]);
  return (Math.atan2(y, x) / D2R + 360) % 360;
}

// ---------- draw ----------
let carryInfo = null;
function draw(res) {
  res = res || 1;
  renderRaster(res);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = css(col.card); g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = res > 1;
  g.drawImage(off, 0, 0, off.width * res, off.height * res);
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (S.grat) { g.strokeStyle = css(col.grid, 0.45); g.lineWidth = 0.7; for (const l of graticule()) strokeSegs(polyline(l, false)); }
  if (S.tis) {
    for (const c of tissots()) {
      const sp = screenPoly([c]);
      g.fillStyle = css(col.tis, 0.42); g.strokeStyle = css(col.tis, 0.95); g.lineWidth = 1;
      if (sp.closed) { g.beginPath(); const s = sp.segs[0]; g.moveTo(s[0][0], s[0][1]); for (const p of s) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); g.stroke(); }
      else strokeSegs(sp.segs);
    }
  }
  carryInfo = null;
  if (S.carry) {
    const home = screenPoly(S.carry.home), moved = screenPoly(S.carry.moved);
    g.setLineDash([4, 4]); g.strokeStyle = css(col.ink, 0.7); g.lineWidth = 1.2; strokeSegs(home.segs); g.setLineDash([]);
    g.fillStyle = css(col.carry, 0.5); g.strokeStyle = css(col.carry); g.lineWidth = 1.6;
    if (moved.closed || moved.area > 0) {
      g.beginPath();
      for (const s of moved.segs) { g.moveTo(s[0][0], s[0][1]); for (const p of s) g.lineTo(p[0], p[1]); g.closePath(); }
      if (moved.closed) g.fill('evenodd');
    }
    strokeSegs(moved.segs);
    carryInfo = { home, moved };
  }
  if (S.route && S.route.length) {
    const [a, b] = S.route;
    if (b) {
      const gc = gcPoints(a, b, 400), rh = rhumbPoints(a, b, 400);
      g.lineWidth = 2.6;
      g.strokeStyle = css(col.rh); strokeSegs(polyline(rh.pts, false));
      g.strokeStyle = css(col.gc); strokeSegs(polyline(gc.pts, false));
    }
    for (const p of S.route) {
      const s = project(p[0], p[1]); if (!s) continue;
      g.fillStyle = css(col.card); g.strokeStyle = css(col.ink); g.lineWidth = 2;
      g.beginPath(); g.arc(s[0], s[1], 6, 0, 2 * Math.PI); g.fill(); g.stroke();
    }
  }
  g.strokeStyle = css(col.mute, 0.8); g.lineWidth = 1; outline();
  if (res === 1) readout();
}

// ---------- readout ----------
let hover = null;
const fmtKm = v => v >= 1e6 ? (v / 1e6).toFixed(2) + ' million km²' : Math.round(v).toLocaleString('en') + ' km²';
const fmtLL = (l, p) => `${Math.abs(p / D2R).toFixed(1)}° ${p >= 0 ? 'N' : 'S'}, ${Math.abs(l / D2R).toFixed(1)}° ${l >= 0 ? 'E' : 'W'}`;
function times(v) { return v >= 10 ? v.toFixed(0) + '×' : v >= 1 ? v.toFixed(2) + '×' : v.toFixed(2) + '×'; }
function readout() {
  const el = $('read'); let h = '';
  if (S.tool === 'carry') {
    if (carryInfo) {
      const c = C[S.carry.i], home = carryInfo.home, mv = carryInfo.moved;
      const under = idAt(S.carry.lon, S.carry.lat);
      h = `<b>${c.n}</b>, ${fmtKm(c.a)} on the globe (from its outline). `;
      if (home.closed && mv.closed && home.area > 0) h += `Drawn here at <b>${times(mv.area / home.area)}</b> the size it is drawn at home.`;
      else h += `It is cut by the map’s edge here, so its drawn size can’t be compared.`;
      if (under && under - 1 !== S.carry.i) h += ` It is sitting on ${C[under - 1].n}${C[under - 1].a ? ' (' + fmtKm(C[under - 1].a) + ')' : ''}.`;
    } else h = 'Grab a country and drag it. Its copy keeps its true size on the globe.';
  } else if (S.tool === 'route') {
    if (S.route && S.route[1]) {
      const [a, b] = S.route, gc = gcPoints(a, b, 2), rh = rhumbPoints(a, b, 2);
      h = `<span class="gc">Great circle ${Math.round(gc.km).toLocaleString('en')} km</span>, starting on a bearing of ${gcBearing(a, b).toFixed(0)}°. <span class="rh">Rhumb line ${Math.round(rh.km).toLocaleString('en')} km</span> on a steady ${rh.bearing.toFixed(0)}°, ${((rh.km / gc.km - 1) * 100).toFixed(rh.km / gc.km - 1 < 0.1 ? 1 : 0)}% longer. Drag a pin to move it.`;
    } else h = S.route && S.route[0] ? 'Now click where to go.' : 'Click where to start.';
  }
  if (hover) {
    const q = hover;
    const t = tissot(pr(), q.l, q.p), ref = refArea(pr());
    const id = idAt(q.lon, q.lat);
    let s = `${id ? '<b>' + C[id - 1].n + '</b>' : 'Sea'}, ${fmtLL(q.lon, q.lat)}. `;
    if (t && t.b > 0) {
      const ar = t.a * t.b / ref, om = 2 * Math.asin(Math.min(1, (t.a - t.b) / (t.a + t.b))) / D2R;
      s += `Area drawn at <b>${times(ar)}</b> this map’s average; angles bent by up to <b>${om < 0.05 ? '0' : om.toFixed(om < 10 ? 1 : 0)}°</b>.`;
    }
    h = h ? h + '<br>' + s : s;
  }
  el.innerHTML = h || 'Drag to turn the globe under the map. Point anywhere to read its distortion.';
}

// ---------- interaction ----------
function pointerGeo(ev) {
  const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  const q = pr().inv((x - cx) / scale, (cy - y) / scale);
  if (!q || !pr().visible(q[0], q[1])) return null;
  const g2 = rot.inv(q[0], q[1]);
  return { l: q[0], p: q[1], lon: g2[0], lat: g2[1], x, y };
}
let drag = null, raf = 0, pendingRes = 1;
function schedule(res) { pendingRes = res; if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(pendingRes); }); }
function setRot() { rot = rotator(S.lon0, S.lat0, 0); }
cv.addEventListener('pointerdown', ev => {
  cv.setPointerCapture(ev.pointerId);
  const q = pointerGeo(ev);
  if (S.tool === 'turn') { drag = { kind: 'turn', x: ev.clientX, y: ev.clientY, lon0: S.lon0, lat0: S.lat0 }; cv.style.cursor = 'grabbing'; return; }
  if (!q) return;
  if (S.tool === 'carry') {
    let onCopy = false;
    if (S.carry) { const c = toVec(q.lon, q.lat), m = toVec(S.carry.lon, S.carry.lat); onCopy = insideMoved(q.x, q.y); }
    if (!onCopy) {
      const id = idAt(q.lon, q.lat);
      if (!id || C[id - 1].k === 'ATA') { readout(); return; }
      S.carry = null; carryTo(id - 1, C[id - 1].c[0] * D2R, C[id - 1].c[1] * D2R);
    }
    // keep the grab offset: move the centroid by the pointer's motion on the sphere
    drag = { kind: 'carry', start: [q.lon, q.lat], c0: [S.carry.lon, S.carry.lat] };
    schedule(1);
  } else if (S.tool === 'route') {
    const r = S.route || [];
    let pin = -1;
    r.forEach((p, i) => { const s = project(p[0], p[1]); if (s && Math.hypot(s[0] - q.x, s[1] - q.y) < 16) pin = i; });
    if (pin < 0) {
      if (r.length >= 2 || !S.route) S.route = [[q.lon, q.lat]], pin = 0;
      else { S.route.push([q.lon, q.lat]); pin = 1; }
    }
    drag = { kind: 'pin', pin };
    schedule(1);
  }
});
function insideMoved(x, y) {
  if (!carryInfo) return false;
  let ins = false;
  for (const s of carryInfo.moved.segs) for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
    const a = s[i], b = s[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
  }
  return ins;
}
cv.addEventListener('pointermove', ev => {
  if (drag && drag.kind === 'turn') {
    const k = 1 / scale;
    S.lon0 = drag.lon0 - (ev.clientX - drag.x) * k;
    S.lat0 = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, drag.lat0 + (ev.clientY - drag.y) * k));
    if (S.lon0 > Math.PI) S.lon0 -= 2 * Math.PI; if (S.lon0 < -Math.PI) S.lon0 += 2 * Math.PI;
    setRot(); hover = null; schedule(2); return;
  }
  const q = pointerGeo(ev);
  if (drag && q && drag.kind === 'carry') {
    // rotate the original centroid by the rotation that takes start -> now
    const a = toVec(...drag.start), b = toVec(q.lon, q.lat), c = toVec(...drag.c0);
    let k = cross(a, b); const s = Math.hypot(...k);
    let nc = c;
    if (s > 1e-12) { k = k.map(v => v / s); nc = rodrigues(c, k, Math.atan2(s, dot(a, b))); }
    const ll = toLL(nc);
    carryTo(S.carry.i, ll[0], ll[1]); hover = null; schedule(1); return;
  }
  if (drag && q && drag.kind === 'pin') { S.route[drag.pin] = [q.lon, q.lat]; hover = null; schedule(1); return; }
  hover = q; if (!drag) readout();
});
const end = () => { if (drag) { drag = null; cv.style.cursor = ''; schedule(1); } };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
cv.addEventListener('pointerleave', () => { if (!drag) { hover = null; readout(); } });
cv.addEventListener('keydown', ev => {
  const st = 5 * D2R;
  const m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[ev.key];
  if (!m) return;
  ev.preventDefault();
  S.lon0 += m[0]; S.lat0 = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, S.lat0 + m[1]));
  setRot(); schedule(1);
});

// ---------- controls ----------
function setProj(id) {
  S.proj = id; layout();
  document.querySelectorAll('#projs button').forEach(b => b.classList.toggle('cur', b.dataset.p === id));
  const p = P[id];
  $('pnote').innerHTML = `<b>${p.name}</b> (${p.year}). ${p.note}`;
  document.querySelectorAll('#tab tbody tr').forEach(tr => tr.classList.toggle('cur', tr.dataset.p === id));
  drawKey(); drawChart(); schedule(1);
}
const projBox = $('projs');
ORDER.forEach(id => { const b = document.createElement('button'); b.textContent = P[id].name; b.dataset.p = id; b.onclick = () => setProj(id); projBox.appendChild(b); });
function seg(box, attr, fn) { box.querySelectorAll('button').forEach(b => b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('cur', x === b)); fn(b.dataset[attr]); }); }
function setTool(t) {
  S.tool = t; cv.className = t === 'turn' ? '' : t;
  document.querySelectorAll('#tools button').forEach(x => x.classList.toggle('cur', x.dataset.t === t));
  if (t !== 'carry') S.carry = null;
  if (t !== 'route') S.route = null;
  schedule(1);
}
seg($('tools'), 't', setTool);
seg($('shades'), 's', s => { S.shade = s; drawKey(); schedule(1); });
$('tis').onchange = e => { S.tis = e.target.checked; schedule(1); };
$('grat').onchange = e => { S.grat = e.target.checked; schedule(1); };
$('reset').onclick = () => { S.lon0 = 0; S.lat0 = 0; setRot(); schedule(1); };
function drawKey() {
  const key = $('key'); key.hidden = S.shade === 'plain';
  if (key.hidden) return;
  const kc = $('keyc'), kg = kc.getContext('2d');
  for (let i = 0; i < kc.width; i++) {
    const t = i / (kc.width - 1);
    const c = S.shade === 'area' ? areaColour((t * 2 - 1) * 3, true) : angleColour(t * 90 * D2R, true);
    kg.fillStyle = css(c.map(Math.round)); kg.fillRect(i, 0, 1, kc.height);
  }
  $('keyt').textContent = S.shade === 'area' ? '⅛× · average · 8× area' : '0° … 90° of angle bent';
}
document.querySelectorAll('#carryTry button').forEach(b => b.onclick = () => {
  const [k, lon, lat, p] = b.dataset.c.split(','); setTool('carry'); setProj(p);
  S.lon0 = 0; S.lat0 = 0; setRot();
  carryTo(byKey[k], +lon * D2R, +lat * D2R); schedule(1);
  $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.querySelectorAll('#routeTry button').forEach(b => b.onclick = () => {
  const v = b.dataset.r.split(','); setTool('route'); setProj(v[4]);
  const a = [+v[0] * D2R, +v[1] * D2R], c = [+v[2] * D2R, +v[3] * D2R];
  S.route = [a, c];
  if (v[4] === 'mercator') { S.lon0 = 0; S.lat0 = 0; }
  else { const m = gcPoints(a, c, 2).pts[1]; S.lon0 = v[4] === 'aeqd' ? a[0] : m[0]; S.lat0 = v[4] === 'aeqd' ? a[1] : m[1]; }
  setRot(); schedule(1);
  $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ---------- scorecard ----------
const SC = {};
const chart = $('chart'), cg = chart.getContext('2d');
let chartPts = [];
const taken = [];
function putName(t, x, y, w) {
  if (w < 480) {
    const l = cg.measureText(t).width, x0 = cg.textAlign === 'right' ? x - l : cg.textAlign === 'center' ? x - l / 2 : x, b = [x0, y - 10, x0 + l, y + 3];
    if (x0 < 44 || x0 + l > w || y > chart.clientHeight - 42 || taken.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return;
    taken.push(b);
  }
  cg.fillText(t, x, y);
}
function drawChart() {
  const r = chart.getBoundingClientRect(); if (!r.width) return;
  const w = r.width, h = r.height, d = Math.min(window.devicePixelRatio || 1, 2);
  chart.width = Math.round(w * d); chart.height = Math.round(h * d);
  cg.setTransform(d, 0, 0, d, 0, 0);
  const L = 44, B = 40, T = 14, Rr = 14, xmax = 1.6, ymax = 1.1;
  const X = v => L + v / xmax * (w - L - Rr), Y = v => h - B - v / ymax * (h - B - T);
  cg.font = '12px "Work Sans",sans-serif'; cg.fillStyle = css(col.mute); cg.strokeStyle = css(col.line); cg.lineWidth = 1;
  for (let v = 0; v <= xmax + 1e-9; v += 0.4) { cg.beginPath(); cg.moveTo(X(v), T); cg.lineTo(X(v), h - B); cg.stroke(); cg.textAlign = 'center'; cg.fillText(v.toFixed(1), X(v), h - B + 15); }
  for (let v = 0; v <= ymax + 1e-9; v += 0.2) { cg.beginPath(); cg.moveTo(L, Y(v)); cg.lineTo(w - Rr, Y(v)); cg.stroke(); cg.textAlign = 'right'; cg.fillText(v.toFixed(1), L - 6, Y(v) + 4); }
  cg.textAlign = 'center'; cg.fillText('shape error (isotropy) →', (L + w - Rr) / 2, h - 8);
  cg.save(); cg.translate(13, (T + h - B) / 2); cg.rotate(-Math.PI / 2); cg.fillText('area error →', 0, 0); cg.restore();
  // the globe
  cg.fillStyle = css(col.acc); cg.beginPath(); cg.arc(X(0), Y(0), 5, 0, 7); cg.fill();
  cg.textAlign = 'left'; cg.fillText('globe', X(0) + 8, Y(0) - 6);
  chartPts = []; taken.length = 0;
  // the current map's name goes first; on a narrow screen a name that would land on another is left out
  for (const id of [S.proj, ...ORDER.filter(o => o !== S.proj)]) {
    const s = SC[id]; if (!s) continue;
    const x = X(s.I), y = Y(s.A), cur = id === S.proj;
    cg.fillStyle = cur ? css(col.carry) : css(col.ink, 0.85);
    cg.beginPath(); cg.arc(x, y, cur ? 6 : 4.5, 0, 7); cg.fill();
    cg.font = (cur ? '600 ' : '') + '12px "Work Sans",sans-serif';
    const lab = { equalearth: ['right', -6, -10], mollweide: ['center', 0, 18], gallpeters: ['left', 6, -10], laea: ['right', 4, -12], ortho: ['right', -8, 14], stereo: ['left', 8, -8], mercator: ['left', 8, 14] }[id];
    const right = x > w - 110;
    const [al, dx, dy] = lab || [right ? 'right' : 'left', right ? -8 : 8, -8];
    cg.textAlign = al;
    putName(P[id].name + (s.shown < 0.99 ? '*' : ''), x + dx, y + dy, w);
    chartPts.push({ id, x, y });
  }
  drawDoubles(X, Y);
}
function drawDoubles(X, Y) {
  cg.strokeStyle = css(col.ink, 0.85); cg.lineWidth = 1.5; cg.font = '12px "Work Sans",sans-serif'; cg.fillStyle = css(col.mute);
  for (const [id, name] of DOUBLE) {
    const s = SC2[id]; if (!s) continue;
    const x = X(s.I), y = Y(s.A);
    cg.beginPath(); cg.arc(x, y, 4.5, 0, 7); cg.stroke();
    const lab = { laea: ['center', 0, 18], aeqd: ['left', 8, 4], stereo: ['left', 8, 4] }[id];
    cg.textAlign = lab[0]; putName(name, x + lab[1], y + lab[2], chart.clientWidth);
  }
}
chart.addEventListener('click', ev => {
  const r = chart.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  let best = null, bd = 24;
  for (const p of chartPts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
  if (best) { setProj(best.id); $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
const PUB = { equirect: [0.51, 0.41, 0.449], mercator: [0, 0.84, 0.440], winkel: [0.49, 0.22, 0.374] };
// Goldberg & Gott's double-sided maps: one hemisphere of an azimuthal map on each face of a disc
const DOUBLE = [['laea', 'Lambert, two-sided', [0.36, 0]], ['aeqd', 'Equidistant, two-sided', [0.239, 0.129]], ['stereo', 'Stereographic, two-sided', [0, 0.39]]];
const SC2 = {};
function fillTable() {
  const tb = document.querySelector('#tab tbody'); tb.innerHTML = '';
  for (const id of ORDER) {
    const s = SC[id]; if (!s) continue;
    const tr = document.createElement('tr'); tr.dataset.p = id; if (id === S.proj) tr.className = 'cur';
    const f = v => v < 0.005 ? '0' : v.toFixed(2);
    tr.innerHTML = `<td>${P[id].name}${s.shown < 0.99 ? '*' : ''}</td><td>${f(s.I)}</td><td>${f(s.A)}</td><td>${f(s.D)}</td>`;
    tr.style.cursor = 'pointer'; tr.onclick = () => { setProj(id); $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    tb.appendChild(tr);
    if (PUB[id]) {
      const t2 = document.createElement('tr');
      t2.innerHTML = `<td class="pub">&nbsp;&nbsp;Goldberg & Gott</td>` + PUB[id].map(v => `<td class="pub">${v === 0 ? '0' : v.toFixed(v === PUB[id][2] ? 3 : 2)}</td>`).join('');
      tb.appendChild(t2);
    }
  }
}
function fillDoubles() {
  const tb = document.querySelector('#tab tbody');
  const hd = document.createElement('tr'); hd.innerHTML = '<th colspan="4" style="text-align:left;padding-top:14px">Printed on both sides of a disc, one hemisphere per side</th>'; tb.appendChild(hd);
  for (const [id, name, pub] of DOUBLE) {
    const s = SC2[id], f = v => v < 0.005 ? '0' : v.toFixed(3);
    const tr = document.createElement('tr'); tr.innerHTML = `<td>${name}</td><td>${f(s.I)}</td><td>${f(s.A)}</td><td></td>`; tb.appendChild(tr);
    const t2 = document.createElement('tr'); t2.innerHTML = `<td class="pub">&nbsp;&nbsp;Goldberg & Gott</td>` + pub.map(v => `<td class="pub">${v}</td>`).join('') + '<td class="pub"></td>'; tb.appendChild(t2);
  }
}
function computeScores() {
  const todo = ORDER.slice();
  const step = () => {
    const id = todo.shift(); if (!id) {
      for (const [k] of DOUBLE) { const p = P[k]; SC2[k] = scores(Object.assign({}, p, { visible: (l, q) => Math.cos(q) * Math.cos(l) >= 0 }), 160000); }
      fillDoubles(); drawChart();
      $('scNote').innerHTML = '* Orthographic, stereographic and gnomonic can’t show the whole globe; their scores are for the part they show (half, about four fifths, and about a third). Grey rows are Goldberg and Gott’s published values; hollow dots are the two-sided maps. Mercator’s scores use the uncut map. Click a row or a dot to show that map.';
      return;
    }
    SC[id] = scores(P[id], 160000);
    fillTable(); drawChart();
    setTimeout(step, 30);
  };
  setTimeout(step, 400);
}

// ---------- start ----------
readColours();
resize();
setProj('mercator');
computeScores();
let rt = 0;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { cache.clear(); resize(); drawChart(); schedule(1); }, 120); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); drawKey(); drawChart(); schedule(1); });
window.FlatApp = { S, setProj, setTool, carryTo, byKey, draw, setRot: () => setRot(), get scale() { return scale; } };
})();
