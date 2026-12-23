// groups.js: the 17 wallpaper groups as coordinate triplets, their symmetry elements,
// the identification questions, and Conway's orbifold "shop". Works in the browser
// (window.WP) and in Node (module.exports), so test.js can check it all.
(function () {
'use strict';
const R3 = Math.sqrt(3) / 2;

// Lattices. a, b are the conventional cell vectors (world units, |a| = 1).
// period: a rectangle [0,W] x [0,H] that the lattice repeats on (used to tile with a canvas pattern).
const LATTICES = {
  oblique:  { a: [1, 0], b: [0.25, 0.9],  centred: false, period: [1, 3.6] },
  rect:     { a: [1, 0], b: [0, 0.72],    centred: false, period: [1, 0.72] },
  centred:  { a: [1, 0], b: [0, 1.4],     centred: true,  period: [1, 1.4] },
  square:   { a: [1, 0], b: [0, 1],       centred: false, period: [1, 1] },
  hex:      { a: [1, 0], b: [-0.5, R3],   centred: false, period: [1, 2 * R3] },
};

// General positions in the standard setting of the International Tables for Crystallography, Vol. A.
// Centred groups list the (0,0) set; the (1/2,1/2) copies are added below.
const P3 = ['x,y', '-y,x-y', '-x+y,-x'];
const GROUPS = [
  { id: 'p1',   orb: 'o',     lat: 'oblique', rot: 1, ops: ['x,y'] },
  { id: 'p2',   orb: '2222',  lat: 'oblique', rot: 2, ops: ['x,y', '-x,-y'] },
  { id: 'pm',   orb: '**',    lat: 'rect',    rot: 1, ops: ['x,y', '-x,y'] },
  { id: 'pg',   orb: 'xx',    lat: 'rect',    rot: 1, ops: ['x,y', '-x,y+1/2'] },
  { id: 'cm',   orb: '*x',    lat: 'centred', rot: 1, ops: ['x,y', '-x,y'] },
  { id: 'pmm',  orb: '*2222', lat: 'rect',    rot: 2, ops: ['x,y', '-x,-y', '-x,y', 'x,-y'] },
  { id: 'pmg',  orb: '22*',   lat: 'rect',    rot: 2, ops: ['x,y', '-x,-y', '-x+1/2,y', 'x+1/2,-y'] },
  { id: 'pgg',  orb: '22x',   lat: 'rect',    rot: 2, ops: ['x,y', '-x,-y', '-x+1/2,y+1/2', 'x+1/2,-y+1/2'] },
  { id: 'cmm',  orb: '2*22',  lat: 'centred', rot: 2, ops: ['x,y', '-x,-y', '-x,y', 'x,-y'] },
  { id: 'p4',   orb: '442',   lat: 'square',  rot: 4, ops: ['x,y', '-x,-y', '-y,x', 'y,-x'] },
  { id: 'p4m',  orb: '*442',  lat: 'square',  rot: 4, ops: ['x,y', '-x,-y', '-y,x', 'y,-x', '-x,y', 'x,-y', 'y,x', '-y,-x'] },
  { id: 'p4g',  orb: '4*2',   lat: 'square',  rot: 4, ops: ['x,y', '-x,-y', '-y,x', 'y,-x', '-x+1/2,y+1/2', 'x+1/2,-y+1/2', 'y+1/2,x+1/2', '-y+1/2,-x+1/2'] },
  { id: 'p3',   orb: '333',   lat: 'hex',     rot: 3, ops: P3 },
  { id: 'p3m1', orb: '*333',  lat: 'hex',     rot: 3, ops: [...P3, '-y,-x', '-x+y,y', 'x,x-y'] },
  { id: 'p31m', orb: '3*3',   lat: 'hex',     rot: 3, ops: [...P3, 'y,x', 'x-y,-y', '-x,-x+y'] },
  { id: 'p6',   orb: '632',   lat: 'hex',     rot: 6, ops: [...P3, '-x,-y', 'y,-x+y', 'x-y,x'] },
  { id: 'p6m',  orb: '*632',  lat: 'hex',     rot: 6, ops: [...P3, '-x,-y', 'y,-x+y', 'x-y,x', '-y,-x', '-x+y,y', 'x,x-y', 'y,x', 'x-y,-y', '-x,-x+y'] },
];
// Full international symbols, for the table.
const FULL = { p1: 'p1', p2: 'p2', pm: 'pm', pg: 'pg', cm: 'cm', pmm: 'p2mm', pmg: 'p2mg', pgg: 'p2gg', cmm: 'c2mm',
  p4: 'p4', p4m: 'p4mm', p4g: 'p4gm', p3: 'p3', p3m1: 'p3m1', p31m: 'p31m', p6: 'p6', p6m: 'p6mm' };

// "-x+y+1/2" -> [cx, cy, c]
function parseTerm(s) {
  s = s.replace(/\s/g, '');
  let cx = 0, cy = 0, c = 0;
  const re = /([+-]?)(\d+\/\d+|\d+|x|y)/g; let m;
  while ((m = re.exec(s))) {
    const sg = m[1] === '-' ? -1 : 1, v = m[2];
    if (v === 'x') cx += sg; else if (v === 'y') cy += sg;
    else { const [p, q] = v.split('/'); c += sg * (+p) / (q ? +q : 1); }
  }
  return [cx, cy, c];
}
function parseOp(str) {
  const [X, Y] = str.split(',').map(parseTerm);
  return { M: [[X[0], X[1]], [Y[0], Y[1]]], t: [X[2], Y[2]], src: str };
}

function lattice(g) { return LATTICES[g.lat]; }
// fractional -> world
function toWorld(L, f) { return [L.a[0] * f[0] + L.b[0] * f[1], L.a[1] * f[0] + L.b[1] * f[1]]; }
function toFrac(L, p) {
  const det = L.a[0] * L.b[1] - L.a[1] * L.b[0];
  return [(p[0] * L.b[1] - p[1] * L.b[0]) / det, (L.a[0] * p[1] - L.a[1] * p[0]) / det];
}

// Each op as a world-space affine map: p -> L p + t
function worldOps(g) {
  const L = lattice(g), A = [[L.a[0], L.b[0]], [L.a[1], L.b[1]]];
  const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const Ai = [[A[1][1] / det, -A[0][1] / det], [-A[1][0] / det, A[0][0] / det]];
  const mul = (P, Q) => [[P[0][0] * Q[0][0] + P[0][1] * Q[1][0], P[0][0] * Q[0][1] + P[0][1] * Q[1][1]],
                         [P[1][0] * Q[0][0] + P[1][1] * Q[1][0], P[1][0] * Q[0][1] + P[1][1] * Q[1][1]]];
  let ops = g.ops.map(parseOp);
  if (L.centred) ops = ops.concat(ops.map(o => ({ M: o.M, t: [o.t[0] + 0.5, o.t[1] + 0.5], src: o.src + ' + (½,½)' })));
  return ops.map(o => ({ L: mul(mul(A, o.M), Ai), t: toWorld(L, o.t), frac: o }));
}

// Lattice translation vectors (world) within a box of radius r cells
function latticeVectors(g, r) {
  const L = lattice(g), out = [];
  for (let n = -r; n <= r; n++) for (let m = -r; m <= r; m++) {
    out.push(toWorld(L, [n, m]));
    if (L.centred) out.push(toWorld(L, [n + 0.5, m + 0.5]));
  }
  return out;
}

const EPS = 1e-6;
// Symmetry elements of g whose position lies within box [x0,y0,x1,y1] (world units).
// Returns { rot: [{c:[x,y], n}], lines: [{p:[x,y], u:[ux,uy], mirror, glide}] }
function elements(g, box) {
  const ops = worldOps(g), L = lattice(g);
  const span = Math.max(box[2] - box[0], box[3] - box[1]);
  const r = Math.ceil(span / Math.min(Math.hypot(...L.a), Math.hypot(...L.b))) + 3;
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  const f0 = toFrac(L, [cx, cy]), n0 = Math.round(f0[0]), m0 = Math.round(f0[1]);
  const rot = new Map(), lines = new Map();
  const shortV = latticeVectors(g, 4).filter(v => Math.hypot(...v) > EPS);
  for (const o of ops) {
    const M = o.L, det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const isId = Math.abs(M[0][0] - 1) < EPS && Math.abs(M[1][1] - 1) < EPS && Math.abs(M[0][1]) < EPS && Math.abs(M[1][0]) < EPS;
    if (isId) continue;
    for (let n = n0 - r; n <= n0 + r; n++) for (let m = m0 - r; m <= m0 + r; m++) {
      const k = toWorld(L, [n, m]);
      const t = [o.t[0] + k[0], o.t[1] + k[1]];
      if (det > 0) {
        const th = Math.atan2(M[1][0], M[0][0]);
        const ord = Math.round(2 * Math.PI / Math.abs(th));
        // centre: (I - M) c = t
        const a = 1 - M[0][0], b = -M[0][1], c = -M[1][0], d = 1 - M[1][1], D = a * d - b * c;
        const p = [(d * t[0] - b * t[1]) / D, (-c * t[0] + a * t[1]) / D];
        if (p[0] < box[0] - EPS || p[0] > box[2] + EPS || p[1] < box[1] - EPS || p[1] > box[3] + EPS) continue;
        const key = Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4);
        const prev = rot.get(key);
        if (!prev || prev.n < ord) rot.set(key, { c: p, n: ord });
      } else {
        const phi = Math.atan2(M[1][0], M[0][0]) / 2;
        const u = [Math.cos(phi), Math.sin(phi)], nv = [-u[1], u[0]];
        const g0 = t[0] * u[0] + t[1] * u[1], dist = (t[0] * nv[0] + t[1] * nv[1]) / 2;
        // shortest lattice vector along u
        let P = Infinity;
        for (const v of shortV) if (Math.abs(v[0] * nv[0] + v[1] * nv[1]) < EPS) P = Math.min(P, Math.hypot(...v));
        let gl = ((g0 % P) + P) % P; if (gl > P - EPS) gl = 0;
        const isMirror = gl < EPS;
        // canonical direction in [0, pi)
        let ang = ((phi % Math.PI) + Math.PI) % Math.PI; if (ang > Math.PI - EPS) ang = 0;
        const sgn = Math.round((ang - phi) / Math.PI) % 2 === 0 ? 1 : -1;
        const dc = sgn * dist;
        // does the line cross the box?  distance from box centre
        const uu = [Math.cos(ang), Math.sin(ang)], nn = [-uu[1], uu[0]];
        const cd = cx * nn[0] + cy * nn[1] - dc;
        if (Math.abs(cd) > span) continue;
        const key = Math.round(ang * 1e4) + ':' + Math.round(dc * 1e4);
        const prev = lines.get(key);
        const glideAmt = isMirror ? 0 : Math.min(gl, P - gl);
        if (!prev) lines.set(key, { p: [nn[0] * dc, nn[1] * dc], u: uu, ang, d: dc, mirror: isMirror, glide: glideAmt, period: P });
        else if (isMirror) prev.mirror = true;
      }
    }
  }
  return { rot: [...rot.values()], lines: [...lines.values()] };
}

// Facts about a group read off its symmetry elements (used by test.js to check the decision tree)
function traits(g) {
  const els = elements(g, [-1.5, -1.5, 1.5, 1.5]);
  const maxRot = els.rot.reduce((m, r) => Math.max(m, r.n), 1);
  const mirrors = els.lines.filter(l => l.mirror), glidesOnly = els.lines.filter(l => !l.mirror);
  const onMirror = p => mirrors.some(l => Math.abs(p[0] * -l.u[1] + p[1] * l.u[0] - l.d) < 1e-6);
  const dirs = new Set(mirrors.map(l => Math.round(l.ang * 1e3)));
  const top = els.rot.filter(r => r.n === maxRot);
  return {
    maxRot,
    mirror: mirrors.length > 0,
    glideOffMirror: glidesOnly.length > 0,
    mirrorDirs: dirs.size,
    allCentresOnMirrors: els.rot.length > 0 && els.rot.every(r => onMirror(r.c)),
    topCentresOnMirrors: top.length > 0 && top.every(r => onMirror(r.c)),
  };
}

// The identification questions (a standard flowchart, e.g. Washburn & Crowe 1988, as on Wikipedia).
// Each node: {q, help, yes, no} or a leaf group id. The root asks for the smallest rotation.
const TREE = {
  1: { q: 'Can you find a mirror line?', key: 'mirror', yes: { q: 'Is there a glide line that is not a mirror?', key: 'glideOffMirror', help: 'In cm, glides run halfway between the mirrors.', yes: 'cm', no: 'pm' },
       no: { q: 'Is there a glide reflection (reflect, then slide along the same line)?', key: 'glideOffMirror', yes: 'pg', no: 'p1' } },
  2: { q: 'Can you find a mirror line?', key: 'mirror',
       yes: { q: 'Are there mirrors in two directions?', key: 'twoDirs', yes: { q: 'Do all half-turn centres lie on mirrors?', key: 'allCentresOnMirrors', yes: 'pmm', no: 'cmm' }, no: 'pmg' },
       no: { q: 'Is there a glide reflection?', key: 'glideOffMirror', yes: 'pgg', no: 'p2' } },
  3: { q: 'Can you find a mirror line?', key: 'mirror', yes: { q: 'Do all the 3-fold centres lie on mirrors?', key: 'allCentresOnMirrors', yes: 'p3m1', no: 'p31m' }, no: 'p3' },
  4: { q: 'Can you find a mirror line?', key: 'mirror', yes: { q: 'Do mirrors pass through the 4-fold centres?', key: 'topCentresOnMirrors', yes: 'p4m', no: 'p4g' }, no: 'p4' },
  6: { q: 'Can you find a mirror line?', key: 'mirror', yes: 'p6m', no: 'p6' },
};
function identify(tr) {
  let node = TREE[tr.maxRot];
  const val = k => k === 'twoDirs' ? tr.mirrorDirs >= 2 : tr[k];
  while (typeof node !== 'string') node = val(node.key) ? node.yes : node.no;
  return node;
}

// ---------- Conway's magic theorem ----------
// Features: 'o' handle $2, '*' mirror boundary $1, 'x' cross-cap $1,
// gyration n (before any *) $(n-1)/n, corner n (after a *) $(n-1)/(2n).
// A signature is { gyr:[n...], bounds:[[corner n...]...], cross:c, handles:h }.
function cost(sig) {
  let c = 2 * sig.handles + sig.cross + sig.bounds.length;
  for (const n of sig.gyr) c += (n - 1) / n;
  for (const b of sig.bounds) for (const n of b) c += (n - 1) / (2 * n);
  return c;
}
function sigString(sig) {
  const g = [...sig.gyr].sort((a, b) => b - a).join('');
  const bs = sig.bounds.map(b => '*' + [...b].sort((a, c) => c - a).join('')).join('');
  return 'o'.repeat(sig.handles) + g + bs + 'x'.repeat(sig.cross);
}
// Every signature that costs exactly $2 (Euclidean). Proves the list has 17 entries.
function enumerateTwoDollar() {
  const out = new Set(), F = 1e-9;
  const orders = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  function multisets(maxCount, budget, minIdx, unit) {
    // multisets of orders (non-increasing index) whose summed cost <= budget
    const res = [[]];
    (function rec(start, cur, spent) {
      for (let i = start; i < orders.length; i++) {
        const n = orders[i], c = unit(n);
        if (spent + c > budget + F || cur.length >= maxCount) continue;
        const nx = cur.concat(n); res.push(nx); rec(i, nx, spent + c);
      }
    })(minIdx, [], 0);
    return res;
  }
  for (let h = 0; h <= 1; h++) for (let x = 0; x <= 2; x++) for (let k = 0; k <= 2; k++) {
    const base = 2 * h + x + k; if (base > 2 + F) continue;
    for (const gyr of multisets(8, 2 - base, 0, n => (n - 1) / n)) {
      const left = 2 - base - gyr.reduce((s, n) => s + (n - 1) / n, 0);
      const cornerSets = k === 0 ? [[]] : multisets(8, left, 0, n => (n - 1) / (2 * n));
      const boundsList = k === 0 ? [[]] : k === 1 ? cornerSets.map(c => [c]) : cornerSets.flatMap(c1 => cornerSets.map(c2 => [c1, c2]));
      for (const bounds of boundsList) {
        const sig = { gyr, bounds, cross: x, handles: h };
        if (Math.abs(cost(sig) - 2) < F) out.add(sigString(sig));
      }
    }
  }
  return [...out];
}

const API = { LATTICES, GROUPS, FULL, parseOp, worldOps, latticeVectors, elements, traits, TREE, identify, cost, sigString, enumerateTwoDollar, toWorld, toFrac, lattice };
if (typeof module !== 'undefined') module.exports = API; else window.WP = API;
})();
