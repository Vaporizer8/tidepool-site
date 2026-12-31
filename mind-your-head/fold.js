// Paper mechanics. Every mechanism in the book and on the cutting table is worked out here, from one angle.
// The idea that makes it small: a hinge is a line with a sheet on each side, and every pop-up glued across a hinge
// makes new hinges. So a pop-up can stand on a pop-up, all the way up.
// A placed sheet is {o,X,Y}: the point (x,y) drawn on the paper sits at o + x·X + y·Y in space.
(function (root) {
'use strict';
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.sqrt(dot(a, a)), unit = a => mul(a, 1 / (len(a) || 1));
const at = (T, x, y) => add(T.o, add(mul(T.X, x), mul(T.Y, y)));

// hinge: point o, line e, and the directions l and r in which the two sheets leave it (both square to e)
function hinge(o, e, l, r) { return { o, e, l, r, m: unit(add(add(l, r), add(cross(e, l), cross(r, e)))) }; }
// the book's spine: the left and right page at angles al and ar above the table (180 and 0 is flat open)
const spine = (al, ar, z = 0) => hinge([0, 0, z], [0, 1, 0], [Math.cos(al), 0, Math.sin(al)], [Math.cos(ar), 0, Math.sin(ar)]);
const pages = h => ({ L: { o: h.o, X: mul(h.l, -1), Y: h.e }, R: { o: h.o, X: h.r, Y: h.e } });

// V-fold: glued along two lines that meet on the hinge at s. d = -1: the lines run towards -e. a = angle of each line
// with the hinge, b = angle between line and crease on the piece itself (90° stands upright on an open book).
// The crease is where two cones meet; of the two answers the one inside the book is taken.
function vfold(h, s, d, a, b = Math.PI / 2) {
  const V = add(h.o, mul(h.e, s)), l = add(mul(h.e, d * Math.cos(a)), mul(h.l, Math.sin(a))), r = add(mul(h.e, d * Math.cos(a)), mul(h.r, Math.sin(a)));
  const c = dot(l, r), p = Math.cos(b) / (1 + c), w = cross(l, r), k = Math.sqrt(Math.max(0, 1 - 2 * p * p * (1 + c))) / len(w);
  const base = mul(add(l, r), p), u1 = add(base, mul(w, k)), u2 = add(base, mul(w, -k)), u = dot(u1, h.m) > dot(u2, h.m) ? u1 : u2;
  const up = q => unit(sub(u, mul(q, dot(u, q)))), off = q => unit(sub(q, mul(u, dot(u, q))));
  return { L: { o: V, X: mul(l, -1), Y: up(l) }, R: { o: V, X: r, Y: up(r) }, crease: hinge(V, u, off(l), off(r)) };
}
// Parallel fold: feet at a and b from the hinge, sheets of length c and d that meet in a ridge.
function parallel(h, a, b, c, d) {
  const A = mul(h.l, a), B = mul(h.r, b), AB = sub(B, A), n = len(AB), x = (n * n + c * c - d * d) / (2 * n), y = Math.sqrt(Math.max(0, c * c - x * x));
  const f = unit(AB), g = cross(f, h.e), up = dot(g, h.m) < 0 ? mul(g, -1) : g; // square to AB, away from the hinge
  const T = add(add(A, mul(f, x)), mul(up, y)), o = add(h.o, T);
  return { L: { o, X: unit(sub(T, A)), Y: h.e }, R: { o, X: unit(sub(B, T)), Y: h.e }, ridge: hinge(o, h.e, unit(sub(A, T)), unit(sub(B, T))), stretched: c + d < n - 1e-9 };
}
// Floating layer: a pair of pages carried at height k by walls. Its fold opens and shuts exactly like the spine.
function layer(h, a, k) {
  const up = mul(h.m, k), g = hinge(add(h.o, up), h.e, h.l, h.r), P = pages(g);
  return { L: P.L, R: P.R, hinge: g, mid: { o: h.o, X: h.e, Y: h.m }, wl: { o: add(h.o, mul(h.l, a)), X: mul(h.e, -1), Y: h.m }, wr: { o: add(h.o, mul(h.r, a)), X: h.e, Y: h.m } };
}
// A placed sheet seen in the mirror that contains three points. This is what pushing a fold inside out does.
function mirror(T, P, Q, S) {
  const n = unit(cross(sub(Q, P), sub(S, P))), re = v => sub(v, mul(n, 2 * dot(v, n)));
  return { o: add(P, re(sub(T.o, P))), X: re(T.X), Y: re(T.Y) };
}

// ---- One sheet, cut and folded ----
// The sheet lies in millimetres, fold down the middle (x = 0). A fine grid remembers which panel each spot of paper belongs to.
const W = 148.5, H = 210, RES = 4, GW = Math.round(2 * W * RES), GH = H * RES, HOLE = 255;
const norm2 = v => { const k = Math.hypot(v[0], v[1]) || 1; return [v[0] / k, v[1] / k]; };
const mkFold = (p, e, s0, s1, L, R) => ({ p, e, n: [e[1], -e[0]], s0, s1, L, R });
const local = (F, q) => { const x = q[0] - F.p[0], y = q[1] - F.p[1]; return [x * F.n[0] + y * F.n[1], x * F.e[0] + y * F.e[1]]; };
const global = (F, n, s) => [F.p[0] + F.n[0] * n + F.e[0] * s, F.p[1] + F.n[1] * n + F.e[1] * s];

class Sheet {
  constructor(ops = []) { this.grid = new Uint8Array(GW * GH); this.reset(); for (const o of ops) this.apply(o); if (ops.length) this.shake(); }
  reset() {
    for (let y = 0; y < GH; y++) { this.grid.fill(0, y * GW, y * GW + GW / 2); this.grid.fill(1, y * GW + GW / 2, (y + 1) * GW); }
    this.rules = [null, null]; this.folds = [mkFold([0, 0], [0, 1], -H / 2, H / 2, 0, 1)]; this.cuts = []; this.fell = 0;
  }
  label(x, y) { const i = Math.floor((x + W) * RES), j = Math.floor((y + H / 2) * RES); return i < 0 || j < 0 || i >= GW || j >= GH ? HOLE : this.grid[j * GW + i]; }
  // every grid cell inside a polygon (even-odd rule)
  fill(P, fn) {
    let lo = 1e9, hi = -1e9; for (const p of P) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    const j0 = Math.max(0, Math.floor((lo + H / 2) * RES)), j1 = Math.min(GH - 1, Math.ceil((hi + H / 2) * RES));
    for (let j = j0; j <= j1; j++) {
      const y = (j + .5) / RES - H / 2, xs = [];
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] + W) * RES - .5)), i1 = Math.min(GW - 1, Math.floor((xs[k + 1] + W) * RES - .5));
        for (let i = i0; i <= i1; i++) fn(j * GW + i, (i + .5) / RES - W, y);
      }
    }
  }
  // what stops a step or a mouth here? '' if nothing does
  blocked(P, F) {
    let bad = 0, all = 0, l = 0, r = 0;
    this.fill(P, (i, x, y) => { all++; const g = this.grid[i], n = local(F, [x, y])[0]; if (n < 0 && g === F.L) l++; else if (n >= 0 && g === F.R) r++; else if (g !== HOLE) bad++; });
    return bad > all * .012 + 6 ? 'That would cut through something that is already folded.' : l < 40 || r < 40 ? 'A pop-up needs some paper on both sides of the fold.' : '';
  }
  apply(o) {
    const F = this.folds[o.f], G = this.grid;
    if (o.k === 'ink') return '';
    if (o.k === 'win') { this.fill(o.pts, i => { G[i] = HOLE; }); this.cuts.push({ pts: o.pts, closed: true }); return ''; }
    if (!F) return 'There is no fold there.';
    if (o.k === 'flag') {
      const from = o.side > 0 ? F.R : F.L, to = o.side > 0 ? F.L : F.R; let n = 0;
      this.fill(o.pts, i => { if (G[i] === from) { G[i] = to; n++; } });
      this.cuts.push({ pts: o.pts }); return n ? '' : 'There is no loose paper there.';
    }
    if (o.k === 'box') {
      const { a, b, s0, s1 } = o, P = [global(F, -a, s0), global(F, b, s0), global(F, b, s1), global(F, -a, s1)], no = this.blocked(P, F); if (no) return no;
      const id = this.rules.length, q = this.folds.length;
      this.fill(P, (i, x, y) => { if (G[i] === F.L || G[i] === F.R) G[i] = local(F, [x, y])[0] < b - a ? id : id + 1; });
      this.rules.push({ rot: F.R, via: F.L, pt: global(F, -a, 0) }, { rot: F.L, via: F.R, pt: global(F, b, 0) });
      this.folds.push(mkFold(global(F, -a, 0), F.e, s0, s1, F.L, id), mkFold(global(F, b - a, 0), F.e, s0, s1, id, id + 1), mkFold(global(F, b, 0), F.e, s0, s1, id + 1, F.R));
      this.cuts.push({ pts: [P[0], P[1]] }, { pts: [P[3], P[2]] });
      return '';
    }
    if (o.k === 'lips') {
      const p = o.pts[0], q = o.pts[o.pts.length - 1], s = local(F, p)[1]; let no = '';
      const lips = [[-1, o.lo], [1, o.hi]].filter(v => v[1] > 0).map(([d, h]) => ({ d, V: global(F, 0, s + d * h), s: s + d * h }));
      for (const m of lips) no = no || this.blocked([m.V, ...o.pts], F); if (no || !lips.length) return no || 'No room for a mouth there.';
      for (const m of lips) {
        const id = this.rules.length, L = F.L, R = F.R;
        this.fill([m.V, ...o.pts], (i, x, y) => { if (G[i] !== L && G[i] !== R) return; G[i] = local(F, [x, y])[0] < 0 ? id : id + 1; });
        for (const of of [L, R]) this.rules.push({ of, V: m.V, p, q, L, R });
        const lk = Math.hypot(p[0] - m.V[0], p[1] - m.V[1]), seg = (from, to, l, r) => { const e = norm2([to[0] - from[0], to[1] - from[1]]); return mkFold(from, e, 0, lk, l, r); };
        this.folds.push(m.d < 0 ? seg(m.V, p, L, id) : seg(p, m.V, L, id), mkFold(F.p, F.e, Math.min(s, m.s), Math.max(s, m.s), id, id + 1), m.d < 0 ? seg(m.V, q, id + 1, R) : seg(q, m.V, id + 1, R));
      }
      this.cuts.push({ pts: o.pts }); return '';
    }
    return 'Unknown cut.';
  }
  // Paper that is no longer joined to the card falls out. Pieces of one panel hang together, and folds join panels.
  shake() {
    const G = this.grid, N = GW * GH, C = new Int32Array(N), st = new Int32Array(N), size = [0], par = [0];
    for (let i = 0; i < N; i++) if (!C[i] && G[i] !== HOLE) {
      const id = size.length, g = G[i]; let n = 0, top = 0; st[top++] = i; C[i] = id;
      while (top) { const c = st[--top], x = c % GW; n++; if (x && !C[c - 1] && G[c - 1] === g) { C[c - 1] = id; st[top++] = c - 1; } if (x < GW - 1 && !C[c + 1] && G[c + 1] === g) { C[c + 1] = id; st[top++] = c + 1; } if (c >= GW && !C[c - GW] && G[c - GW] === g) { C[c - GW] = id; st[top++] = c - GW; } if (c < N - GW && !C[c + GW] && G[c + GW] === g) { C[c + GW] = id; st[top++] = c + GW; } }
      size.push(n); par.push(id);
    }
    const find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, cell = (x, y) => { const i = Math.floor((x + W) * RES), j = Math.floor((y + H / 2) * RES); return i < 0 || j < 0 || i >= GW || j >= GH ? 0 : j * GW + i; };
    for (const F of this.folds) for (let s = F.s0; s <= F.s1; s += .5) { const a = cell(...global(F, -.6, s)), b = cell(...global(F, .6, s)); if (a && b && G[a] === F.L && G[b] === F.R) par[find(C[a])] = find(C[b]); }
    const tot = {}; for (let k = 1; k < size.length; k++) tot[find(k)] = (tot[find(k)] || 0) + size[k];
    const main = +Object.keys(tot).reduce((a, b) => tot[b] > tot[a] ? b : a); let out = 0;
    for (let i = 0; i < N; i++) if (C[i] && find(C[i]) !== main) { G[i] = HOLE; out++; }
    return this.fell = out / RES / RES; // square millimetres
  }
  // place every panel, given the two pages
  place(TL, TR) {
    const T = [TL, TR];
    for (let i = 2; i < this.rules.length; i++) { const r = this.rules[i];
      if (r.of === undefined) { const { X, Y } = T[r.rot]; T.push({ o: sub(at(T[r.via], ...r.pt), add(mul(X, r.pt[0]), mul(Y, r.pt[1]))), X, Y }); }
      else T.push(mirror(T[r.of], at(T[r.L], ...r.V), at(T[r.L], ...r.p), at(T[r.R], ...r.q)));
    }
    return T;
  }
  // How far does paper stick out of the shut card, in mm, and on which side?
  sticksOut() {
    const a = .01, h = spine(Math.PI / 2 + a, Math.PI / 2 - a), P = pages(h), T = this.place(P.L, P.R), best = { mm: 0, side: '' };
    for (let j = 0; j < GH; j += 3) for (let i = 0; i < GW; i += 3) { const g = this.grid[j * GW + i]; if (g < 2 || g === HOLE) continue;
      const p = at(T[g], (i + .5) / RES - W, (j + .5) / RES - H / 2); for (const [v, side] of [[-p[2], 'at the fold'], [p[2] - W, 'at the open edge'], [p[1] - H / 2, 'at one end'], [-p[1] - H / 2, 'at one end']]) if (v > best.mm) { best.mm = v; best.side = side; } }
    for (let i = 0; i < GW; i += 3) for (let j = 0; j < GH; j += 3) { const g = this.grid[j * GW + i], x = (i + .5) / RES - W; if (g > 1) continue; const v = g ? -x : x; if (v > best.mm) { best.mm = v; best.side = 'at the fold'; } }
    if (best.mm < .8) best.mm = 0; return best;
  }
  // the lines to cut and fold, after everything that was cut away since. valley = folds towards you.
  lines() {
    const out = { cut: [], valley: [], mountain: [] }, P = pages(spine(Math.PI * .75, Math.PI * .25)), T = this.place(P.L, P.R);
    const runs = (n, pos, ok, to) => { let run = null; for (let k = 0; k <= n; k++) { const q = k < n || pos.last ? pos(k) : null; if (q && ok(k)) { if (!run) to.push(run = []); run.push(q); } else run = null; } };
    for (const F of this.folds) { const n = Math.ceil((F.s1 - F.s0) * 2) + 1, L = T[F.L], R = T[F.R], dir = add(mul(R.X, F.n[0]), mul(R.Y, F.n[1]));
      const pos = k => global(F, 0, Math.min(F.s1, F.s0 + k / 2));
      runs(n, pos, k => { const s = Math.min(F.s1 - .3, Math.max(F.s0 + .3, F.s0 + k / 2)); return this.label(...global(F, -.5, s)) === F.L && this.label(...global(F, .5, s)) === F.R; }, dot(dir, cross(L.X, L.Y)) > 0 ? out.valley : out.mountain); }
    for (const c of this.cuts) { const pts = c.closed ? [...c.pts, c.pts[0]] : c.pts, fine = [];
      for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)), n = norm2([a[1] - b[1], b[0] - a[0]]); for (let q = 0; q < m; q++) fine.push([a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m, n, k + 1 < pts.length - 0 && q === 0]); if (k + 2 === pts.length) fine.push([...b, n]); }
      runs(fine.length, k => [fine[k][0], fine[k][1]], k => { const q = fine[k], f = fine[Math.min(fine.length - 2, Math.max(1, k))], A = this.label(f[0] + f[2][0] * .45, f[1] + f[2][1] * .45), B = this.label(f[0] - f[2][0] * .45, f[1] - f[2][1] * .45); return A !== B || (k && k < fine.length - 1 && fine[k][2] !== fine[k - 1][2] && A !== HOLE); }, out.cut); }
    for (const k in out) out[k] = out[k].filter(r => r.length > 2).map(straight);
    return out;
  }
}
const straight = p => { const o = [p[0]]; for (let k = 1; k < p.length - 1; k++) { const a = o[o.length - 1], b = p[k], c = p[k + 1]; if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-6) o.push(b); } o.push(p[p.length - 1]); return o; };
// drop points a hand-drawn line can do without (Ramer, Douglas and Peucker)
function thin(p, tol) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let w = 0, m = 0; for (let i = 1; i < p.length - 1; i++) { const d = L < 1e-9 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > w) { w = d; m = i; } } return w <= tol ? [a, b] : [...thin(p.slice(0, m + 1), tol).slice(0, -1), ...thin(p.slice(m), tol)]; }

// ---- A card as a short piece of text, for links ----
// Everything is kept in quarter millimetres, so the receiver folds exactly what was sent.
const Q = 4, q4 = v => Math.round(v * Q) / Q, KINDS = ['box', 'lips', 'flag', 'win', 'ink'];
function pack(ops, turn, words = '') {
  const b = [], num = v => { v = v < 0 ? -v * 2 - 1 : v * 2; do { b.push(v & 127 | (v > 127 ? 128 : 0)); v >>>= 7; } while (v); }, mm = v => num(Math.round(v * Q));
  const pts = p => { num(p.length); let x = 0, y = 0; for (const q of p) { const a = Math.round(q[0] * Q), c = Math.round(q[1] * Q); num(a - x); num(c - y); x = a; y = c; } };
  num(1); num(turn ? 1 : 0); const w = new TextEncoder().encode(words.slice(0, 60)); num(w.length); b.push(...w); num(ops.length);
  for (const o of ops) { num(KINDS.indexOf(o.k)); if (o.k === 'box') { num(o.f); [o.s0, o.s1, o.a, o.b].forEach(mm); } else if (o.k === 'lips') { num(o.f); mm(o.lo); mm(o.hi); pts(o.pts); } else if (o.k === 'flag') { num(o.f); num(o.side); pts(o.pts); } else if (o.k === 'win') pts(o.pts); else { num(o.c); mm(o.w); pts(o.pts); } }
  let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(t) {
  try {
    const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); let i = 0;
    const num = () => { let v = 0, k = 0, c; do { if (i >= s.length || k > 28) throw 0; c = s.charCodeAt(i++); v |= (c & 127) << k; k += 7; } while (c & 128); return v & 1 ? -(v + 1) / 2 : v / 2; }, mm = () => num() / Q;
    const pts = () => { const n = num(), p = []; if (n < 1 || n > 4000) throw 0; let x = 0, y = 0; for (let k = 0; k < n; k++) p.push([(x += num()) / Q, (y += num()) / Q]); return p; };
    if (num() !== 1) return null; const turn = !!num(), wl = num(); if (wl < 0 || wl > 240) throw 0; const words = new TextDecoder().decode(Uint8Array.from(s.slice(i, i += wl), c => c.charCodeAt(0))), n = num(), ops = []; if (n < 0 || n > 400) throw 0;
    for (let k = 0; k < n; k++) { const kind = KINDS[num()]; if (kind === 'box') ops.push({ k: kind, f: num(), s0: mm(), s1: mm(), a: mm(), b: mm() }); else if (kind === 'lips') ops.push({ k: kind, f: num(), lo: mm(), hi: mm(), pts: pts() }); else if (kind === 'flag') ops.push({ k: kind, f: num(), side: num(), pts: pts() }); else if (kind === 'win') ops.push({ k: kind, pts: pts() }); else if (kind === 'ink') ops.push({ k: kind, c: num(), w: mm(), pts: pts() }); else throw 0; }
    return { ops, turn, words };
  } catch (e) { return null; }
}
const Fold = { add, sub, mul, dot, cross, len, unit, at, hinge, spine, pages, vfold, parallel, layer, mirror, Sheet, W, H, RES, GW, GH, HOLE, local, global, thin, q4, pack, unpack };
if (typeof module !== 'undefined') module.exports = Fold; else root.Fold = Fold;
})(this);
