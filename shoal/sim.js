// Shoal: the simulation. Plain JS, no DOM, so Node can run it (tools/bot.js, tools/couzin.js).
//
// Fish follow the rules of Couzin, Krause, Franks & Levin (2005), "Effective leadership and
// decision-making in animal groups on the move", Nature 433:513–516:
//   - if any neighbour is closer than a (the zone of repulsion), turn away from them, and nothing else;
//   - otherwise turn toward, and line up with, every neighbour closer than r;
//   - an informed fish adds a pull of weight q toward the way it prefers to go, then normalises;
//   - turn at most `turn` radians a second toward that direction, with a little Gaussian noise;
//   - swim at a constant speed.
// The paper's values are a = 1, r = 6, turning rate 2 rad/s, time step 0.2 s, noise sd 0.01 rad.
// The game adds things the paper doesn't have: rocks, currents, food, a home, and hunters.
(function (root) {
'use strict';

const PARAMS = { a: 1, r: 6, speed: 3, turn: 2, dt: 0.1, noise: 0.01, q: 0.5, blind: 0 };

function rng(seed) { // mulberry32
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(R) { let u = 0; while (u === 0) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); }

// A world. `L` is a level description (see levels.js); every field is optional, so the bare
// open-water experiments in tools/couzin.js can pass only {w, h, n, k}.
function World(L, seed) {
  this.L = L;
  this.P = Object.assign({}, PARAMS, L.params || {});
  this.R = rng(seed == null ? 1 : seed);
  this.w = L.w || 1e9; this.h = L.h || 1e9;
  this.walls = L.w != null;
  this.rocks = (L.rocks || []).map(c => ({ x: c[0], y: c[1], r: c[2] }));
  this.currents = (L.currents || []).map(c => ({ x0: c[0], y0: c[1], x1: c[2], y1: c[3], vx: c[4] * this.P.speed, vy: c[5] * this.P.speed }));
  this.home = L.home ? { x: L.home[0], y: L.home[1], r: L.home[2] } : null;
  this.lure = L.lure ? { x: L.lure[0], y: L.lure[1] } : null; // where the player's scouts want to go
  this.rivalGoal = L.rival ? { x: L.rival.goal[0], y: L.rival.goal[1] } : null;
  this.t = 0; this.steps = 0;
  this.fish = [];
  this.food = [];
  this.hunters = [];
  this.events = []; // {type:'caught'|'miss'|'born'|'ate', x, y, t} for the renderer; cleared by it
  this.caught = 0; this.born = 0; this.eaten = 0;
  const start = L.start || [0, 0, 0];
  const n = L.n || 50, k = L.k || 0, kr = L.rival ? L.rival.n : 0;
  const R = this.R;
  // Start as a loose, roughly aligned school around (sx, sy), heading `start[2]`.
  const sx = start[0], sy = start[1], h0 = start[2];
  const rad = Math.sqrt(n) * 0.75;
  for (let i = 0; i < n; i++) {
    let x, y, tries = 0;
    do {
      const ang = R() * 2 * Math.PI, d = rad * Math.sqrt(R());
      x = sx + d * Math.cos(ang); y = sy + d * Math.sin(ang);
    } while (this.inRock(x, y, 0.6) && ++tries < 50);
    const hd = L.scatter ? R() * 2 * Math.PI : h0 + (R() - 0.5) * 1.2;
    this.fish.push(this.makeFish(x, y, hd));
  }
  // Informed fish are a random subset, so you don't get to choose where they sit in the school.
  const order = this.fish.map((f, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < k && i < n; i++) this.fish[order[i]].inf = 1;
  for (let i = 0; i < kr && k + i < n; i++) this.fish[order[k + i]].inf = 2;
  // Food: each patch is a cloud of motes.
  for (const p of (L.food || [])) {
    for (let i = 0; i < p[3]; i++) {
      const ang = R() * 2 * Math.PI, d = p[2] * Math.sqrt(R());
      this.food.push({ x: p[0] + d * Math.cos(ang), y: p[1] + d * Math.sin(ang), ph: R() * 6.28 });
    }
  }
  for (const hd of (L.hunters || [])) this.hunters.push(this.makeHunter(hd));
  this.grid = new Map();
}

World.prototype.makeFish = function (x, y, hd) {
  return { x, y, px: x, py: y, hx: Math.cos(hd), hy: Math.sin(hd), inf: 0, alive: true, flee: 0, v: 1, fed: 0, home: false, nb: 0, id: this.fish.length };
};
World.prototype.makeHunter = function (h) {
  // h = [x, y, territoryRadius, options]
  const o = h[3] || {};
  return { x: h[0], y: h[1], px: h[0], py: h[1], hx: 1, hy: 0, cx: h[0], cy: h[1], range: h[2],
    speed: (o.speed || 2.2) * this.P.speed, turn: o.turn || 1.3, sight: o.sight || 14, mode: 'patrol', timer: 0,
    target: null, chase: 0, wx: h[0], wy: h[1], confusion: o.confusion == null ? 0.45 : o.confusion,
    kills: 0, tail: 0 };
};

World.prototype.inRock = function (x, y, pad) {
  for (const c of this.rocks) { const dx = x - c.x, dy = y - c.y, rr = c.r + pad; if (dx * dx + dy * dy < rr * rr) return c; }
  return null;
};

World.prototype.currentAt = function (x, y) {
  let vx = 0, vy = 0;
  for (const c of this.currents) {
    if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) continue;
    // Strongest in the middle of the band, fading to nothing at its edges.
    const across = Math.abs(c.vx) >= Math.abs(c.vy) ? (y - c.y0) / (c.y1 - c.y0) : (x - c.x0) / (c.x1 - c.x0);
    const f = Math.sin(Math.PI * across);
    vx += c.vx * f; vy += c.vy * f;
  }
  return [vx, vy];
};

World.prototype.buildGrid = function () {
  const g = this.grid; g.clear();
  const cs = this.P.r;
  for (const f of this.fish) {
    if (!f.alive) continue;
    const key = Math.floor(f.x / cs) * 73856093 ^ Math.floor(f.y / cs) * 19349663;
    let b = g.get(key); if (!b) g.set(key, b = []); b.push(f);
  }
};
World.prototype.near = function (x, y, rad, cb) {
  const cs = this.P.r, g = this.grid;
  const span = Math.ceil(rad / cs);
  const cx = Math.floor(x / cs), cy = Math.floor(y / cs);
  for (let i = cx - span; i <= cx + span; i++) for (let j = cy - span; j <= cy + span; j++) {
    const b = g.get(i * 73856093 ^ j * 19349663); if (!b) continue;
    for (const f of b) cb(f);
  }
};

// Desired direction for one fish, following the paper, then the game's extras.
World.prototype.steer = function (f) {
  const P = this.P, a2 = P.a * P.a, r2 = P.r * P.r, cosBlind = P.blind ? -Math.cos(P.blind / 2 * Math.PI / 180) : -2;
  // ro: optional separate zone of orientation (Couzin et al. 2002). Without it, every neighbour
  // between a and r both attracts and aligns, as in the 2005 paper.
  const ro2 = P.ro ? P.ro * P.ro : r2;
  let rx = 0, ry = 0, nr = 0, ox = 0, oy = 0, no = 0, ax = 0, ay = 0, na = 0;
  this.near(f.x, f.y, P.r, g => {
    if (g === f || !g.alive) return;
    const dx = g.x - f.x, dy = g.y - f.y, d2 = dx * dx + dy * dy;
    if (d2 >= r2 || d2 === 0) return;
    const d = Math.sqrt(d2);
    if ((dx * f.hx + dy * f.hy) / d < cosBlind) return; // behind, in the blind wedge
    if (d2 < a2) { rx -= dx / d; ry -= dy / d; nr++; return; }
    if (d2 < ro2) { ox += g.hx; oy += g.hy; no++; }
    if (!P.ro || d2 >= ro2) { ax += dx / d; ay += dy / d; na++; }
  });
  f.nb = nr + Math.max(no, na);
  let want = 1;
  let dx, dy;
  if (nr) { dx = rx; dy = ry; }
  else if (no || na) {
    if (no) { ox += f.hx; oy += f.hy; } // a fish counts its own heading when it lines up
    const lo = Math.hypot(ox, oy) || 1, la = Math.hypot(ax, ay) || 1;
    dx = (no ? ox / lo : 0) + (na ? ax / la : 0); dy = (no ? oy / lo : 0) + (na ? ay / la : 0);
  } else { dx = f.hx; dy = f.hy; }
  let l = Math.hypot(dx, dy);
  if (l < 1e-9) { dx = f.hx; dy = f.hy; l = 1; }
  dx /= l; dy /= l;
  // Informed fish: d' = (d + q g) / |d + q g|.
  if (f.inf) {
    const goal = f.inf === 1 ? this.lure : this.rivalGoal;
    const q = f.inf === 1 ? (this.qMe != null ? this.qMe : P.q) : (this.L.rival.q || P.q);
    if (goal) {
      let gx = goal.x - f.x, gy = goal.y - f.y; const gl = Math.hypot(gx, gy);
      if (gl > 0.3) { gx /= gl; gy /= gl; dx += q * gx; dy += q * gy; l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
    }
  }
  // Hunters: a fish that sees one close by forgets everything else and bolts away.
  let fx = 0, fy = 0, fl = false;
  for (const h of this.hunters) {
    const ex = f.x - h.x, ey = f.y - h.y, e2 = ex * ex + ey * ey;
    const R = h.mode === 'chase' ? 5 : 3;
    if (e2 < R * R) { const e = Math.sqrt(e2) || 1; fx += ex / e * (R / e); fy += ey / e * (R / e); fl = true; }
  }
  if (fl) { const fl2 = Math.hypot(fx, fy) || 1; dx = fx / fl2 + 0.3 * dx; dy = fy / fl2 + 0.3 * dy; f.flee = 0.8; }
  // Home: a fish inside the crevice slows down and keeps to it (a game rule, not the paper's).
  // Golden fish are exempt, so they can always go back out for the ones left behind.
  if (this.home && f.home && !f.inf) {
    want *= 0.5;
    const ex = this.home.x - f.x, ey = this.home.y - f.y, e = Math.hypot(ex, ey) || 1;
    const pull = 0.4 + 1.2 * e / this.home.r;
    dx += pull * ex / e; dy += pull * ey / e;
  }
  f.want = want;
  // Rocks and the edges of the map: look a little ahead and turn away from anything solid.
  let ox2 = 0, oy2 = 0;
  const look = 2.2;
  for (const c of this.rocks) {
    const ex = f.x - c.x, ey = f.y - c.y, d = Math.hypot(ex, ey) - c.r;
    if (d < look) {
      const s = (look - d) / look, e = Math.hypot(ex, ey) || 1;
      let nx = ex / e, ny = ey / e;
      // Slide round the rock instead of stopping dead: add the tangent closest to the current heading.
      let tx = -ny, ty = nx; if (tx * f.hx + ty * f.hy < 0) { tx = -tx; ty = -ty; }
      const head = -(nx * f.hx + ny * f.hy); // > 0 when heading into it
      ox2 += nx * s * 2 + tx * s * Math.max(0, head) * 2; oy2 += ny * s * 2 + ty * s * Math.max(0, head) * 2;
    }
  }
  if (this.walls) {
    const m = look;
    if (f.x < m) ox2 += (m - f.x) / m * 2; if (f.x > this.w - m) ox2 -= (f.x - this.w + m) / m * 2;
    if (f.y < m) oy2 += (m - f.y) / m * 2; if (f.y > this.h - m) oy2 -= (f.y - this.h + m) / m * 2;
  }
  dx += ox2; dy += oy2;
  return [dx, dy];
};

World.prototype.turnToward = function (o, dx, dy, rate, dt, noise) {
  const want = Math.atan2(dy, dx), cur = Math.atan2(o.hy, o.hx);
  let diff = want - cur; diff -= 2 * Math.PI * Math.round(diff / (2 * Math.PI));
  const m = rate * dt;
  let ang = cur + Math.max(-m, Math.min(m, diff));
  if (noise) ang += gauss(this.R) * noise;
  o.hx = Math.cos(ang); o.hy = Math.sin(ang);
};

World.prototype.step = function () {
  const P = this.P, dt = P.dt;
  this.buildGrid();
  const live = this.fish.filter(f => f.alive);
  const dirs = live.map(f => this.steer(f));
  for (let i = 0; i < live.length; i++) {
    const f = live[i], [dx, dy] = dirs[i];
    this.turnToward(f, dx, dy, P.turn * (f.flee > 0 ? 2 : 1), dt, P.noise);
    f.v += ((f.want == null ? 1 : f.want) - f.v) * Math.min(1, dt * 3);
    const sp = P.speed * (f.flee > 0 ? 1.5 : f.v);
    if (f.flee > 0) f.flee -= dt;
    const [cx, cy] = this.currentAt(f.x, f.y);
    f.px = f.x; f.py = f.y;
    f.x += (f.hx * sp + cx) * dt; f.y += (f.hy * sp + cy) * dt;
    this.collide(f, 0.3);
  }
  this.stepHunters(dt);
  this.stepFood();
  if (this.home) for (const f of live) { const dx = f.x - this.home.x, dy = f.y - this.home.y; f.home = f.alive && dx * dx + dy * dy < this.home.r * this.home.r; }
  this.t += dt; this.steps++;
};

World.prototype.collide = function (o, pad) {
  for (let it = 0; it < 3; it++) for (const c of this.rocks) {
    const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy), rr = c.r + pad;
    if (d < rr) { const s = rr / (d || 1); o.x = c.x + dx * s; o.y = c.y + dy * s; }
  }
  if (this.walls) { o.x = Math.max(pad, Math.min(this.w - pad, o.x)); o.y = Math.max(pad, Math.min(this.h - pad, o.y)); }
};

World.prototype.stepFood = function () {
  if (!this.food.length) return;
  const keep = [];
  for (const m of this.food) {
    let ate = null;
    this.near(m.x, m.y, 0.8, f => { if (!ate && f.alive && (f.x - m.x) ** 2 + (f.y - m.y) ** 2 < 0.64) ate = f; });
    if (!ate) { keep.push(m); continue; }
    ate.fed++; this.eaten++;
    this.events.push({ type: 'ate', x: m.x, y: m.y, t: this.t });
    // Every `foodPerFish` motes eaten by the school, one young fish joins it, beside whoever ate last.
    const per = this.L.foodPerFish || 6;
    if (this.eaten % per === 0) {
      const b = this.makeFish(ate.x - ate.hx * 0.6, ate.y - ate.hy * 0.6, Math.atan2(ate.hy, ate.hx));
      b.young = 1; this.fish.push(b); this.born++;
      this.events.push({ type: 'born', x: b.x, y: b.y, t: this.t });
    }
  }
  this.food = keep;
};

// A hunter patrols its patch of water. When fish come within sight it picks the one with the
// fewest close neighbours (the easiest to single out) and chases it. A strike only lands with
// probability 1 / (1 + confusion × neighbours): the more fish around the target, the harder it is
// to keep your eye on one. That is the "confusion effect".
World.prototype.stepHunters = function (dt) {
  for (const h of this.hunters) {
    h.px = h.x; h.py = h.y; h.tail += dt * (h.mode === 'chase' ? 14 : 6);
    let tx = h.wx, ty = h.wy, sp = h.speed * 0.45;
    if (h.mode === 'rest') {
      h.timer -= dt;
      // Drift back toward the middle of its patch.
      tx = h.cx; ty = h.cy; sp = h.speed * 0.35;
      if (h.timer <= 0) h.mode = 'patrol';
    } else if (h.mode === 'patrol') {
      if ((h.x - h.wx) ** 2 + (h.y - h.wy) ** 2 < 4 || this.R() < 0.004) {
        const ang = this.R() * 6.283, d = h.range * Math.sqrt(this.R()) * 0.8;
        h.wx = h.cx + d * Math.cos(ang); h.wy = h.cy + d * Math.sin(ang);
        if (this.inRock(h.wx, h.wy, 1)) { h.wx = h.cx; h.wy = h.cy; }
      }
      // Look for prey inside its patch (plus its sight).
      let best = null, bs = 1e9;
      this.near(h.x, h.y, h.sight, f => {
        if (!f.alive || f.home) return;
        const d = Math.hypot(f.x - h.x, f.y - h.y);
        if (d > h.sight || Math.hypot(f.x - h.cx, f.y - h.cy) > h.range + 4) return;
        const s = this.crowd(f, 2) * 3 + d * 0.15; // most alone first, then nearest
        if (s < bs) { bs = s; best = f; }
      });
      if (best) { h.mode = 'chase'; h.target = best; h.chase = 0; }
    }
    if (h.mode === 'chase') {
      const f = h.target;
      h.chase += dt;
      const away = Math.hypot(h.x - h.cx, h.y - h.cy) > h.range + 8;
      if (!f.alive || f.home || h.chase > 8 || away) { h.mode = 'rest'; h.timer = 2.5; h.target = null; }
      else {
        tx = f.x + f.hx * 1.2; ty = f.y + f.hy * 1.2; sp = h.speed;
        const d = Math.hypot(f.x - h.x, f.y - h.y);
        if (d < 0.8) {
          const n = this.crowd(f, 2);
          const p = 1 / (1 + h.confusion * n);
          if (this.R() < p) {
            f.alive = false; this.caught++; h.kills++;
            this.events.push({ type: 'caught', x: f.x, y: f.y, t: this.t, inf: f.inf });
            h.mode = 'rest'; h.timer = 5;
          } else {
            this.events.push({ type: 'miss', x: f.x, y: f.y, t: this.t });
            h.mode = 'rest'; h.timer = 1.6;
          }
          h.target = null;
        }
      }
    }
    let dx = tx - h.x, dy = ty - h.y;
    // Hunters also keep off rocks.
    for (const c of this.rocks) {
      const ex = h.x - c.x, ey = h.y - c.y, d = Math.hypot(ex, ey) - c.r;
      if (d < 2.5) { const e = Math.hypot(ex, ey) || 1, s = (2.5 - d) / 2.5 * 3; dx = dx / (Math.hypot(dx, dy) || 1) + ex / e * s; dy = dy / (Math.hypot(dx, dy) || 1) + ey / e * s; }
    }
    this.turnToward(h, dx, dy, h.turn, dt, 0);
    h.x += h.hx * sp * dt; h.y += h.hy * sp * dt;
    const [cx, cy] = this.currentAt(h.x, h.y); h.x += cx * dt * 0.5; h.y += cy * dt * 0.5;
    this.collide(h, 1);
  }
};

World.prototype.crowd = function (f, rad) {
  let n = 0; const r2 = rad * rad;
  this.near(f.x, f.y, rad, g => { if (g !== f && g.alive && (g.x - f.x) ** 2 + (g.y - f.y) ** 2 < r2) n++; });
  return n;
};

// Groups: fish closer than r to each other, joined up (union–find over the grid).
World.prototype.groups = function () {
  this.buildGrid();
  const live = this.fish.filter(f => f.alive);
  const par = new Map(); live.forEach(f => par.set(f, f));
  const find = f => { while (par.get(f) !== f) { par.set(f, par.get(par.get(f))); f = par.get(f); } return f; };
  const r2 = this.P.r * this.P.r;
  for (const f of live) this.near(f.x, f.y, this.P.r, g => {
    if (g === f || !g.alive || (g.x - f.x) ** 2 + (g.y - f.y) ** 2 >= r2) return;
    const a = find(f), b = find(g); if (a !== b) par.set(a, b);
  });
  const m = new Map();
  for (const f of live) { const k = find(f); let g = m.get(k); if (!g) m.set(k, g = { fish: [], inf: 0, rival: 0, x: 0, y: 0 }); g.fish.push(f); if (f.inf === 1) g.inf++; if (f.inf === 2) g.rival++; g.x += f.x; g.y += f.y; }
  const out = [...m.values()];
  for (const g of out) { g.x /= g.fish.length; g.y /= g.fish.length; }
  out.sort((p, q) => q.fish.length - p.fish.length);
  return out;
};

World.prototype.count = function () {
  let alive = 0, home = 0, inf = 0;
  for (const f of this.fish) if (f.alive) { alive++; if (f.home) home++; if (f.inf === 1) inf++; }
  return { alive, home, inf, start: this.L.n, caught: this.caught, born: this.born };
};


// The test player. Every second of model time it looks at the groups: if a group of fish with no
// golden fish in it has strayed, it goes back for them; otherwise it leads along the level's route,
// moving on to the next waypoint once the golden fish's group is within 10 units of this one.
function Bot(world, route) { this.w = world; this.route = route; this.wp = 0; this.mode = 'route'; this.n0 = world.fish.length; }
Bot.prototype.tick = function () {
  const w = this.w, gs = w.groups();
  const alive = gs.reduce((a, g) => a + g.fish.length, 0);
  const lead = gs.filter(g => g.inf > 0).sort((a, b) => b.inf - a.inf)[0];
  if (!lead) return;
  const stray = gs.filter(g => g.inf === 0 && g.fish.length >= Math.max(3, 0.1 * alive) && !g.fish.every(f => f.home))
    .sort((a, b) => b.fish.length - a.fish.length)[0];
  if (stray) { this.mode = 'fetch'; w.lure = { x: stray.x, y: stray.y }; return; }
  this.mode = 'route';
  const p = this.route[this.wp];
  w.lure = { x: p[0], y: p[1] };
  if (Math.hypot(lead.x - p[0], lead.y - p[1]) < (p[2] || 10) && this.wp < this.route.length - 1) this.wp++;
};

const api = { World, Bot, PARAMS, rng, gauss };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Shoal = api;
})(typeof window !== 'undefined' ? window : globalThis);
