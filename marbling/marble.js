// Floating ink: paper marbling as a chain of exact maps of the plane.
// Every drop of paint and every pass of a comb is a function that moves each
// point of the bath. The colours are polygons; we push their vertices through
// each map and add vertices where an edge stretches. Drops, combs and circular
// tines follow Aubrey Jaffer's "Mathematical Marbling" pages (MIT CSAIL) and
// Lu, Jaffer, Jin, Zhao & Mao, IEEE CG&A 2012. The free-hand stylus is my own
// approximation, not from those sources.
(function (root) {
'use strict';

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- the maps -------------------------------------------------------------
// Each "op" can be split into n increments that compose exactly to the whole:
// drops add r^2, shears along a fixed direction never change a point's
// distance to the tine, and rotations about C never change |P - C|.
// op.step(f) returns a map (x, y, out) -> out for fraction f of the op.

function dropMap(cx, cy, r2) {
  return function (x, y, o) {
    const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
    if (d2 < 1e-12) { o[0] = x; o[1] = y; return o; }
    const s = Math.sqrt(1 + r2 / d2);
    o[0] = cx + dx * s; o[1] = cy + dy * s; return o;
  };
}

// A comb: parallel tines through the bath, direction (mx, my), spacing sp,
// phase off. Each tine shifts P by z * u^d along M, d = distance to the tine.
// Only the nearest few tines matter (u^d dies fast), so sum those.
function combMap(mx, my, sp, off, z, u) {
  const nx = -my, ny = mx, lu = Math.log(u);
  return function (x, y, o) {
    const p = x * nx + y * ny - off;          // signed offset across tines
    const k0 = Math.floor(p / sp);
    let sh = 0;
    for (let k = k0 - 2; k <= k0 + 3; k++) {
      const d = Math.abs(p - k * sp);
      sh += Math.exp(lu * d);
    }
    sh *= z;
    o[0] = x + mx * sh; o[1] = y + my * sh; return o;
  };
}

// One straight tine (the comb with a single tooth).
function lineMap(ax, ay, mx, my, z, u) {
  const nx = -my, ny = mx, lu = Math.log(u);
  return function (x, y, o) {
    const d = Math.abs((x - ax) * nx + (y - ay) * ny);
    const sh = z * Math.exp(lu * d);
    o[0] = x + mx * sh; o[1] = y + my * sh; return o;
  };
}

// Circular tine around C at radius r: rotate P by arc z*u^d / |P-C|,
// d = | |P-C| - r |. With r = 0 it is a vortex.
function swirlMap(cx, cy, r, z, u) {
  const lu = Math.log(u);
  return function (x, y, o) {
    const dx = x - cx, dy = y - cy, h = Math.sqrt(dx * dx + dy * dy);
    if (h < 1e-9) { o[0] = x; o[1] = y; return o; }
    const a = z * Math.exp(lu * Math.abs(h - r)) / Math.max(h, 8);
    const c = Math.cos(a), s = Math.sin(a);
    o[0] = cx + dx * c - dy * s; o[1] = cy + dx * s + dy * c; return o;
  };
}

// Free-hand stylus segment A->B (my approximation: a shift along the segment
// that fades with distance from it; not area-preserving, but smooth).
function stylusMap(ax, ay, bx, by, w) {
  const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1e-9;
  return function (x, y, o) {
    let t = ((x - ax) * vx + (y - ay) * vy) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - (ax + vx * t), ey = y - (ay + vy * t);
    const f = Math.exp(-Math.sqrt(ex * ex + ey * ey) / w);
    o[0] = x + vx * f; o[1] = y + vy * f; return o;
  };
}

// ---- ops ------------------------------------------------------------------
// {kind, ..., steps} ; makeStep(op, n) gives the map for one of n equal parts.
function stepMap(op, n) {
  switch (op.kind) {
    case 'drop': return dropMap(op.x, op.y, op.r * op.r / n);
    case 'comb': return combMap(Math.cos(op.a), Math.sin(op.a), op.sp, op.off, op.z / n, op.u);
    case 'line': return lineMap(op.x, op.y, Math.cos(op.a), Math.sin(op.a), op.z / n, op.u);
    case 'swirl': return swirlMap(op.x, op.y, op.r, op.z / n, op.u);
    case 'stylus': return null; // handled by splitting the path into segments
  }
}

function opSteps(op) {
  switch (op.kind) {
    case 'drop': return Math.max(3, Math.min(14, Math.round(op.r / 6)));
    case 'comb': return 36;
    case 'line': return 20;
    case 'swirl': return 40;
    case 'stylus': return Math.max(1, op.pts.length / 2 - 1);
  }
  return 1;
}

// ---- the bath -------------------------------------------------------------
class Bath {
  constructor(w, h, bg) {
    this.w = w; this.h = h; this.bg = bg;
    this.polys = [];            // {c: colour, p: Float64Array [x0,y0,...], n}
    this.maxLen = 1.5;          // longest edge allowed after a map
    this.minLen = 0.35;         // edges shorter than this get merged
    this.verts = 0;
  }
  addCircle(x, y, r, c) {
    const n = 24, p = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      p[2 * i] = x + r * Math.cos(t); p[2 * i + 1] = y + r * Math.sin(t);
    }
    this.polys.push({ c, p, n });
    this.verts += n;
  }
  // Push every vertex through map F, refining edges that grow too long by
  // mapping the midpoint of the edge as it was before F.
  apply(F) {
    const o = [0, 0], q = [0, 0];
    const maxL2 = this.maxLen * this.maxLen, minL2 = this.minLen * this.minLen;
    const W = this.w, H = this.h;
    let total = 0;
    const keep = [];
    for (const poly of this.polys) {
      const p = poly.p, n = poly.n;
      let out = new Float64Array(Math.max(16, n * 2 + 64)), m = 0;
      const push = (x, y) => {
        if (m + 2 > out.length) { const t = new Float64Array(out.length * 2); t.set(out); out = t; }
        out[m++] = x; out[m++] = y;
      };
      // recursive refine between old (ax,ay)->(bx,by) whose images are (fx,fy),(gx,gy)
      const refine = (ax, ay, fx, fy, bx, by, gx, gy, depth) => {
        const dx = gx - fx, dy = gy - fy;
        if (depth < 9 && dx * dx + dy * dy > maxL2) {
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          F(mx, my, q); const hx = q[0], hy = q[1];
          refine(ax, ay, fx, fy, mx, my, hx, hy, depth + 1);
          push(hx, hy);
          refine(mx, my, hx, hy, bx, by, gx, gy, depth + 1);
        }
      };
      F(p[0], p[1], o);
      const x0 = o[0], y0 = o[1];
      let px = p[0], py = p[1], fx = x0, fy = y0;
      let lx = x0, ly = y0;           // last kept image
      push(x0, y0);
      let minx = x0, maxx = x0, miny = y0, maxy = y0;
      for (let i = 1; i <= n; i++) {
        const j = i % n;
        const bx = p[2 * j], by = p[2 * j + 1];
        let gx, gy;
        if (j === 0) { gx = x0; gy = y0; } else { F(bx, by, o); gx = o[0]; gy = o[1]; }
        const start = m;
        refine(px, py, fx, fy, bx, by, gx, gy, 0);
        if (j !== 0) {
          const ex = gx - lx, ey = gy - ly;
          if (m === start && ex * ex + ey * ey < minL2 && n > 8) {
            // too close to the last kept point: skip it (decimate)
          } else { push(gx, gy); lx = gx; ly = gy; }
        }
        if (m > start) { lx = out[m - 2]; ly = out[m - 1]; }
        if (gx < minx) minx = gx; if (gx > maxx) maxx = gx;
        if (gy < miny) miny = gy; if (gy > maxy) maxy = gy;
        px = bx; py = by; fx = gx; fy = gy;
      }
      poly.p = out; poly.n = m / 2;
      // forget paint pushed far off the sheet (it can't come back much)
      if (maxx < -W || minx > 2 * W || maxy < -H || miny > 2 * H) continue;
      keep.push(poly); total += poly.n;
    }
    this.polys = keep;
    this.verts = total;
    // keep the work bounded: coarsen if the outlines get very long
    if (total > 700000) this.maxLen = Math.min(4, this.maxLen * 1.15);
  }
  draw(ctx, scale) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, this.w, this.h);
    for (const poly of this.polys) {
      const p = poly.p, n = poly.n;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      for (let i = 1; i < n; i++) ctx.lineTo(p[2 * i], p[2 * i + 1]);
      ctx.closePath();
      ctx.fillStyle = poly.c;
      ctx.fill();
    }
  }
}

// ---- a player that runs a list of ops a slice at a time ------------------
class Player {
  constructor(bath) { this.bath = bath; this.ops = []; this.i = 0; this.k = 0; }
  load(ops) { this.ops = ops; this.i = 0; this.k = 0; }
  push(op) { this.ops.push(op); }
  get done() { return this.i >= this.ops.length; }
  // advance one increment; returns false when nothing is left
  tick() {
    if (this.done) return false;
    const op = this.ops[this.i], n = opSteps(op), b = this.bath;
    if (op.kind === 'drop') {
      if (this.k === 0) b.addCircle(op.x, op.y, 1e-3, op.c);
      b.apply(stepMap(op, n));
    } else if (op.kind === 'stylus') {
      const s = op.pts, j = 2 * this.k;
      if (s.length >= 4) b.apply(stylusMap(s[j], s[j + 1], s[j + 2], s[j + 3], op.w));
    } else {
      b.apply(stepMap(op, n));
    }
    if (op.kind === 'drop' && this.k === 0) op._poly = b.polys[b.polys.length - 1];
    if (++this.k >= n) { this.k = 0; this.i++; }
    return true;
  }
  // undo one increment, using each map's inverse
  untick() {
    if (this.k === 0) {
      if (this.i === 0) return false;
      this.i--; this.k = opSteps(this.ops[this.i]);
    }
    const op = this.ops[this.i], n = opSteps(op), b = this.bath;
    this.k--;
    if (op.kind === 'drop') {
      const cx = op.x, cy = op.y, r2 = op.r * op.r / n;
      b.apply(function (x, y, o) {
        const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
        const s = d2 > r2 ? Math.sqrt(1 - r2 / d2) : 1e-6;
        o[0] = cx + dx * s; o[1] = cy + dy * s; return o;
      });
      if (this.k === 0) b.polys = b.polys.filter(p => p !== op._poly);
    } else if (op.kind === 'stylus') {
      const s = op.pts, j = 2 * this.k;
      if (s.length >= 4) b.apply(stylusMap(s[j + 2], s[j + 3], s[j], s[j + 1], op.w));
    } else {
      b.apply(stepMap(Object.assign({}, op, { z: -op.z }), n));
    }
    return true;
  }
  // how far through, 0..1, counting increments
  progress() {
    let all = 0, did = 0;
    this.ops.forEach((op, j) => { const n = opSteps(op); all += n; if (j < this.i) did += n; else if (j === this.i) did += this.k; });
    return all ? did / all : 1;
  }
}

// ---- palettes and recipes -----------------------------------------------
const PALETTES = {
  ottoman: { name: 'Ottoman', bg: '#efe4cc', inks: ['#23395b', '#c98f2c', '#a33b3b', '#1d1a17', '#7d8f69', '#8fb3c9', '#e9d8b0'] },
  tidepool: { name: 'Tidepool', bg: '#e6ece6', inks: ['#0f4c5c', '#f5c400', '#ff7a8a', '#3b3226', '#5fa8a0', '#fbf7ee'] },
  sumi: { name: 'Sumi', bg: '#f1ece1', inks: ['#1b1b1f', '#2a3a5e', '#1b1b1f', '#6b2e2e'] },
  ember: { name: 'Ember', bg: '#17110f', inks: ['#e4572e', '#f3a712', '#f0e6d2', '#29335c', '#a8c686', '#7a1f1f'] }
};

function pick(R, a) { return a[Math.floor(R() * a.length)]; }

// drops until the paint would cover the sheet `cover` times over
function stoneBase(R, W, H, pal, cover, rmin, rmax) {
  const ops = [];
  for (let area = 0; area < cover * W * H;) {
    const r = rmin + (rmax - rmin) * Math.pow(R(), 2);
    ops.push({ kind: 'drop', x: W * (-0.05 + 1.1 * R()), y: H * (-0.05 + 1.1 * R()), r, c: pick(R, pal.inks) });
    area += Math.PI * r * r;
  }
  return ops;
}

// back-and-forth comb: down with tines at 2s, then up halfway between
function backAndForth(R, W, H, a, sp, z, u) {
  const off = R() * sp;
  return [
    { kind: 'comb', a, sp: 2 * sp, off, z, u },
    { kind: 'comb', a: a + Math.PI, sp: 2 * sp, off: -(off + sp), z, u }
  ];
}

const RECIPES = {
  stone: {
    name: 'Stone', note: 'Drops sprinkled on the bath, each pushing the last ones into veined stones (the Turkish battal ebru).',
    make(R, W, H, pal) { return stoneBase(R, W, H, pal, 2.2 + R() * 0.8, 20, 120); }
  },
  combed: {
    name: 'Combed', note: 'Stones first, then a comb drawn through and back between its own tracks (tarakli, “combed”, ebru).',
    make(R, W, H, pal) {
      const ops = stoneBase(R, W, H, pal, 1.5, 30, 110);
      const a = R() < 0.5 ? Math.PI / 2 : 0;
      ops.push(...backAndForth(R, W, H, a, 34 + R() * 30, 60 + R() * 40, 0.93 + R() * 0.03));
      if (R() < 0.5) ops.push(...backAndForth(R, W, H, a + Math.PI / 2, 40 + R() * 40, 50 + R() * 30, 0.94));
      return ops;
    }
  },
  fine: {
    name: 'Fine comb', note: 'Combed both ways, then a fine comb pulled across in one direction: the plumes of nonpareil papers.',
    make(R, W, H, pal) {
      const ops = stoneBase(R, W, H, pal, 1.5, 30, 100);
      ops.push(...backAndForth(R, W, H, Math.PI / 2, 45, 70, 0.94));
      ops.push(...backAndForth(R, W, H, 0, 45, 60, 0.94));
      ops.push({ kind: 'comb', a: Math.PI / 2, sp: 11 + R() * 6, off: R() * 10, z: 26 + R() * 14, u: 0.86 });
      return ops;
    }
  },
  sumi: {
    name: 'Suminagashi', note: 'Ink and clear water dropped by turns on the same spots, then a breath across the surface (the Japanese “floating ink”).',
    make(R, W, H, pal) {
      const ops = [];
      const k = 3 + Math.floor(R() * 3), centres = [];
      for (let tries = 0; centres.length < k && tries < 500; tries++) { // spread the spots out
        const c = [W * (0.12 + 0.76 * R()), H * (0.1 + 0.8 * R())];
        if (centres.every(d => Math.hypot(c[0] - d[0], c[1] - d[1]) > 260)) centres.push(c);
      }
      const rings = 2 * (14 + Math.floor(R() * 8));
      for (let j = 0; j < rings; j++) for (const [x, y] of centres) {
        const ink = j % 2 === 0;
        ops.push({ kind: 'drop', x, y, r: ink ? 22 + R() * 14 : 30 + R() * 22, c: ink ? (R() < 0.85 ? pal.inks[0] : pick(R, pal.inks)) : pal.bg });
      }
      for (let i = 0; i < 2 + Math.floor(R() * 3); i++) {
        const [x, y] = pick(R, centres);
        ops.push({ kind: 'swirl', x: x + (R() - 0.5) * 200, y: y + (R() - 0.5) * 200, r: 80 + R() * 260, z: (R() < 0.5 ? -1 : 1) * (80 + R() * 160), u: 0.99 });
      }
      ops.push({ kind: 'line', x: W / 2, y: H * R(), a: R() * Math.PI * 2, z: 60 + R() * 60, u: 0.992 });
      return ops;
    }
  },
  blossoms: {
    name: 'Blossoms', note: 'Rings dropped on a stone ground, then a stylus pulled in from around each: blossom-like, after the hatip ebru.',
    make(R, W, H, pal) {
      const ops = stoneBase(R, W, H, pal, 1.3, 30, 120);
      const n = 3 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) {
        const x = W * (0.15 + 0.7 * R()), y = H * (0.12 + 0.76 * R());
        const cols = [0, 1, 2, 3].map(() => pick(R, pal.inks));
        const rs = [70, 48, 30, 16].map(r => r * (0.8 + 0.5 * R()));
        cols.forEach((c, j) => ops.push({ kind: 'drop', x, y, r: rs[j], c }));
        const petals = 5 + Math.floor(R() * 3), R0 = Math.hypot(...rs) * 1.35, t0 = R() * 6.3;
        for (let p = 0; p < petals; p++) {
          const t = t0 + p / petals * Math.PI * 2, pts = [];
          for (let s = 0; s <= 10; s++) { const rr = R0 * (1 - s / 10 * 0.9); pts.push(x + rr * Math.cos(t), y + rr * Math.sin(t)); }
          ops.push({ kind: 'stylus', pts, w: 12 });
        }
      }
      return ops;
    }
  },
  vortex: {
    name: 'Whirlpool', note: 'Stones turned by a few circular tines, like a stick dragged round and round the tray.',
    make(R, W, H, pal) {
      const ops = stoneBase(R, W, H, pal, 1.4, 25, 110);
      const n = 2 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) ops.push({ kind: 'swirl', x: W * (0.2 + 0.6 * R()), y: H * (0.2 + 0.6 * R()), r: 0, z: (i % 2 ? -1 : 1) * (500 + R() * 500), u: 0.99 });
      if (R() < 0.5) ops.push({ kind: 'comb', a: R() * Math.PI, sp: 60, off: 0, z: 40, u: 0.95 });
      return ops;
    }
  }
};

root.Marble = { Bath, Player, RECIPES, PALETTES, rng, opSteps, stepMap, dropMap, combMap, swirlMap, lineMap, stylusMap };
if (typeof module !== 'undefined') module.exports = root.Marble;
})(typeof window !== 'undefined' ? window : globalThis);
