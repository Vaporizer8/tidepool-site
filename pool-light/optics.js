// Pool light: the optics, shared by the page and by Node tests.
// Units: metres. Water's refractive index for yellow light is about 1.333.
(function(root){
'use strict';
const N_WATER = 1.333;

// Snell's law in vector form. i: unit incident direction, n: unit normal facing against i.
// eta = n1/n2. Returns the refracted unit direction, or null for total internal reflection.
function refract(ix, iy, iz, nx, ny, nz, eta, out){
  const c = -(nx*ix + ny*iy + nz*iz);
  const k = 1 - eta*eta*(1 - c*c);
  if (k < 0) return null;
  const s = eta*c - Math.sqrt(k);
  out[0] = eta*ix + s*nx; out[1] = eta*iy + s*ny; out[2] = eta*iz + s*nz;
  return out;
}

// ---------- The pool: a periodic patch of water surface over a flat floor ----------
// The surface is a toy: a damped wave equation on a height grid, not real water-wave
// dispersion. The light is exact geometric optics through whatever surface is there.
function Pool(n, size){
  this.n = n; this.size = size; this.cell = size/n;
  this.h = new Float32Array(n*n); this.v = new Float32Array(n*n);
  this.gx = new Float32Array(n*n); this.gy = new Float32Array(n*n);
  this.c2 = 0.3; this.damp = 0.9985;
}
Pool.prototype.step = function(){
  const n = this.n, h = this.h, v = this.v, c2 = this.c2, d = this.damp;
  for (let y = 0; y < n; y++){
    const up = ((y+n-1)%n)*n, dn = ((y+1)%n)*n, row = y*n;
    for (let x = 0; x < n; x++){
      const l = x ? x-1 : n-1, r = x === n-1 ? 0 : x+1;
      const i = row + x;
      const lap = h[row+l] + h[row+r] + h[up+x] + h[dn+x] - 4*h[i];
      v[i] = (v[i] + c2*lap)*d;
    }
  }
  let m = 0;
  for (let i = 0; i < n*n; i++){ h[i] += v[i]; m += h[i]; }
  m /= n*n; for (let i = 0; i < n*n; i++) h[i] -= m;   // keep the mean level at zero
};
// A round dent in the surface (a drop or a fingertip). x, y in metres, depth in metres.
Pool.prototype.poke = function(x, y, radius, depth){
  const n = this.n, c = this.cell, R = Math.ceil(radius/c*2);
  const cx = x/c, cy = y/c;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++){
    const px = Math.floor(cx)+i, py = Math.floor(cy)+j;
    const dx = (px - cx)*c, dy = (py - cy)*c;
    const w = Math.exp(-(dx*dx + dy*dy)/(radius*radius));
    if (w < 1e-3) continue;
    const k = ((py%n+n)%n)*n + ((px%n+n)%n);
    this.h[k] -= depth*w;
  }
};
Pool.prototype.slopes = function(){
  const n = this.n, h = this.h, s = 1/(2*this.cell);
  for (let y = 0; y < n; y++){
    const up = ((y+n-1)%n)*n, dn = ((y+1)%n)*n, row = y*n;
    for (let x = 0; x < n; x++){
      const l = x ? x-1 : n-1, r = x === n-1 ? 0 : x+1;
      this.gx[row+x] = (h[row+r] - h[row+l])*s;
      this.gy[row+x] = (h[dn+x] - h[up+x])*s;
    }
  }
};
// Trace rays*rays sunbeams through the surface to the floor at `depth`, splatting them
// bilinearly into `floor` (fn*fn). The sun is `elev` radians above the horizon, shining
// towards +x. Each cell of floor ends up holding (light arriving)/(light on open ground),
// so a perfectly flat surface gives 1 everywhere. Returns the brightest value.
Pool.prototype.light = function(floor, fn, rays, depth, elev){
  this.slopes();
  floor.fill(0);
  const n = this.n, gx = this.gx, gy = this.gy, size = this.size;
  const ix = Math.cos(elev), iz = -Math.sin(elev);
  const out = [0,0,0], eta = 1/N_WATER;
  // Light per ray, so that a flat surface gives 1 per floor cell.
  const per = (fn*fn)/(rays*rays);
  const toF = fn/size, toG = n/rays;
  // The straight-down refracted direction for a flat surface: subtract its drift so the
  // picture doesn't slide when the sun moves (the pool is periodic anyway).
  refract(ix, 0, iz, 0, 0, 1, eta, out);
  const flatShift = depth*out[0]/(-out[2]);
  for (let ry = 0; ry < rays; ry++){
    for (let rx = 0; rx < rays; rx++){
      const ox = rx + 0.5, oy = ry + 0.5;
      const gyf = oy*toG - 0.5;
      const y0 = Math.floor(gyf), fy = gyf - y0;
      const ya = ((y0%n)+n)%n*n, yb = (((y0+1)%n)+n)%n*n;
      const gxf = ox*toG - 0.5;
      const x0 = Math.floor(gxf), fx = gxf - x0;
      const xa = ((x0%n)+n)%n, xb = (((x0+1)%n)+n)%n;
      const w00 = (1-fx)*(1-fy), w10 = fx*(1-fy), w01 = (1-fx)*fy, w11 = fx*fy;
      const sx = gx[ya+xa]*w00 + gx[ya+xb]*w10 + gx[yb+xa]*w01 + gx[yb+xb]*w11;
      const sy = gy[ya+xa]*w00 + gy[ya+xb]*w10 + gy[yb+xa]*w01 + gy[yb+xb]*w11;
      const L = 1/Math.sqrt(1 + sx*sx + sy*sy);
      if (!refract(ix, 0, iz, -sx*L, -sy*L, L, eta, out)) continue;
      const t = depth/(-out[2]);
      const wx = ox*(size/rays) + t*out[0] - flatShift;
      const wy = oy*(size/rays) + t*out[1];
      // Light hitting a tilted surface element: projected area changes with the slope,
      // which is second order; ignored like the small Fresnel losses.
      const fxp = wx*toF - 0.5, fyp = wy*toF - 0.5;
      const X0 = Math.floor(fxp), Y0 = Math.floor(fyp), ax = fxp - X0, ay = fyp - Y0;
      const Xa = ((X0%fn)+fn)%fn, Xb = (Xa+1)%fn, Ya = ((Y0%fn)+fn)%fn*fn, Yb = (((Y0+1)%fn)+fn)%fn*fn;
      floor[Ya+Xa] += per*(1-ax)*(1-ay); floor[Ya+Xb] += per*ax*(1-ay);
      floor[Yb+Xa] += per*(1-ax)*ay;     floor[Yb+Xb] += per*ax*ay;
    }
  }
  let mx = 0; for (let i = 0; i < fn*fn; i++) if (floor[i] > mx) mx = floor[i];
  return mx;
};

// ---------- The slice: one wave crest, seen side-on ----------
// Surface z = A sin(2πx/λ) (+ an optional second wave). Sun straight overhead.
// Returns floor intensity in `bins` across [0, width] at `depth` below the mean level.
function sliceSurface(waves){
  return {
    z: x => waves.reduce((s, w) => s + w.a*Math.sin(2*Math.PI*x/w.l + (w.p||0)), 0),
    dz: x => waves.reduce((s, w) => s + w.a*2*Math.PI/w.l*Math.cos(2*Math.PI*x/w.l + (w.p||0)), 0)
  };
}
// A ray entering at x: where is it after falling to depth d? (2D, sun overhead)
function sliceRay(surf, x, d){
  const s = surf.dz(x), L = 1/Math.sqrt(1 + s*s), out = [0,0,0];
  refract(0, 0, -1, -s*L, 0, L, 1/N_WATER, out);
  const z0 = surf.z(x);
  const t = (z0 + d)/(-out[2]);
  return [x + t*out[0], out[0]/(-out[2])];   // landing x, and dx/ddepth
}
function sliceFloor(surf, width, d, bins, raysN){
  const f = new Float64Array(bins), per = bins/raysN;
  for (let i = 0; i < raysN; i++){
    const x = (i + 0.5)*width/raysN;
    let X = sliceRay(surf, x, d)[0];
    X = ((X % width) + width) % width;
    f[Math.min(bins-1, Math.floor(X/width*bins))] += per;
  }
  return f;
}
// Paraxial focal depth under a crest of a sine wave: radius of curvature R = 1/(A k²);
// a single refracting surface into water focuses at n R/(n−1).
function crestFocus(a, l){
  const k = 2*Math.PI/l; return N_WATER/(N_WATER - 1)/(a*k*k);
}

// ---------- The cup: light reflected once (or twice) inside a circular wall ----------
// Unit circle centred at the origin. Returns the far intersection of the line p + t d
// (|d| = 1) with the circle, or null if it misses.
function farHit(px, py, dx, dy){
  const b = px*dx + py*dy, c = px*px + py*py - 1, disc = b*b - c;
  if (disc < 0) return null;
  const t = -b + Math.sqrt(disc);
  if (t <= 1e-9) return null;
  return [px + t*dx, py + t*dy, t];
}
function reflectOnCircle(hx, hy, dx, dy){
  const dn = dx*hx + dy*hy;            // normal is (hx, hy) on the unit circle
  return [dx - 2*dn*hx, dy - 2*dn*hy];
}
// Rays from a source. src = {x, y} for a lamp, or {dir: angle} for parallel light.
// Calls seg(x0, y0, x1, y1, bounce) for each straight piece inside the cup.
function cupRays(src, count, bounces, seg){
  for (let i = 0; i < count; i++){
    let px, py, dx, dy;
    if (src.dir !== undefined){
      dx = Math.cos(src.dir); dy = Math.sin(src.dir);
      const off = -1 + (2*i + 1)/count;            // across the cup's width
      px = -dx*2 - dy*off; py = -dy*2 + dx*off;     // start outside, travel in
    } else {
      const a = (i + 0.5)/count*2*Math.PI;
      dx = Math.cos(a); dy = Math.sin(a); px = src.x; py = src.y;
    }
    let h = farHit(px, py, dx, dy);
    if (!h) continue;
    // The incoming piece: only the part inside the cup is drawn.
    const ent = entryPoint(px, py, dx, dy);
    seg(ent[0], ent[1], h[0], h[1], 0);
    for (let b = 1; b <= bounces; b++){
      const r = reflectOnCircle(h[0], h[1], dx, dy);
      dx = r[0]; dy = r[1];
      const nh = farHit(h[0], h[1], dx, dy);
      if (!nh) break;
      seg(h[0], h[1], nh[0], nh[1], b);
      h = nh;
    }
  }
}
function entryPoint(px, py, dx, dy){
  if (px*px + py*py <= 1 + 1e-9) return [px, py];
  const b = px*dx + py*dy, c = px*px + py*py - 1, disc = b*b - c;
  const t = -b - Math.sqrt(Math.max(0, disc));
  return [px + t*dx, py + t*dy];
}
// The envelope of the once-reflected rays (the catacaustic), found by intersecting
// neighbouring rays. Returns a list of [x, y] (null breaks the line).
function cupCaustic(src, count){
  const rays = [];
  for (let i = 0; i <= count; i++){
    let px, py, dx, dy;
    if (src.dir !== undefined){
      dx = Math.cos(src.dir); dy = Math.sin(src.dir);
      const off = -1 + 2*i/count;
      px = -dx*2 - dy*off; py = -dy*2 + dx*off;
    } else {
      const a = i/count*2*Math.PI;
      dx = Math.cos(a); dy = Math.sin(a); px = src.x; py = src.y;
    }
    const h = farHit(px, py, dx, dy);
    if (!h){ rays.push(null); continue; }
    rays.push([h[0], h[1], ...reflectOnCircle(h[0], h[1], dx, dy)]);
  }
  const pts = [];
  for (let i = 0; i < count; i++){
    const a = rays[i], b = rays[i+1];
    if (!a || !b){ pts.push(null); continue; }
    // a.p + s a.d = b.p + u b.d
    const den = a[2]*b[3] - a[3]*b[2];
    if (Math.abs(den) < 1e-12){ pts.push(null); continue; }
    const s = ((b[0]-a[0])*b[3] - (b[1]-a[1])*b[2])/den;
    if (s < 0){ pts.push(null); continue; }
    const x = a[0] + s*a[2], y = a[1] + s*a[3];
    pts.push(x*x + y*y <= 1.0001 ? [x, y] : null);
  }
  return pts;
}

const api = {N_WATER, refract, Pool, sliceSurface, sliceRay, sliceFloor, crestFocus,
  farHit, reflectOnCircle, cupRays, cupCaustic};
if (typeof module !== 'undefined') module.exports = api; else root.Optics = api;
})(this);
