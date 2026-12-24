// The mathematics of knot diagrams. No drawing here; runs in the page and in Node.
//
// A closed curve with n crossings is passed 2n times. Number those passages 0..2n-1 along the
// curve. A "shadow" is the flat curve: for each crossing its two passages and which way they cross.
// A diagram is a shadow plus n bits. Bit i = 0 means the FIRST passage of crossing i is on top.
(function (root) {
'use strict';

// ---------- from a drawing to a shadow ----------
// pts: [[x,y],...] closed. Returns {n, a:[first passage], b:[second passage], s:[±1], x, y, ta, tb}
function shadow(pts) {
  const N = pts.length, hits = [];
  for (let i = 0; i < N; i++) {
    const p = pts[i], q = pts[(i + 1) % N], rx = q[0] - p[0], ry = q[1] - p[1];
    for (let j = i + 2; j < N; j++) {
      if (i === 0 && j === N - 1) continue;
      const u = pts[j], v = pts[(j + 1) % N];
      if (Math.max(p[0], q[0]) < Math.min(u[0], v[0]) || Math.max(u[0], v[0]) < Math.min(p[0], q[0]) ||
          Math.max(p[1], q[1]) < Math.min(u[1], v[1]) || Math.max(u[1], v[1]) < Math.min(p[1], q[1])) continue;
      const sx = v[0] - u[0], sy = v[1] - u[1], d = rx * sy - ry * sx;
      if (d === 0) continue;
      const t = ((u[0] - p[0]) * sy - (u[1] - p[1]) * sx) / d, w = ((u[0] - p[0]) * ry - (u[1] - p[1]) * rx) / d;
      if (t >= 0 && t < 1 && w >= 0 && w < 1) hits.push({ ta: i + t, tb: j + w, s: d > 0 ? 1 : -1, x: p[0] + t * rx, y: p[1] + t * ry });
    }
  }
  const n = hits.length, pass = [];
  hits.forEach((h, i) => { pass.push([h.ta, i, 0], [h.tb, i, 1]); });
  pass.sort((p, q) => p[0] - q[0]);
  const S = { n, a: Array(n), b: Array(n), s: hits.map(h => h.s), x: hits.map(h => h.x), y: hits.map(h => h.y), ta: hits.map(h => h.ta), tb: hits.map(h => h.tb), at: Array(2 * n) };
  pass.forEach(([, i, second], k) => { (second ? S.b : S.a)[i] = k; S.at[k] = i; });
  return S;
}
// The four edge-ends around crossing i, counterclockwise, starting from the incoming lower strand.
// Edge k arrives at passage k; edge k+1 leaves it. (Counterclockwise with y pointing up.)
function pd(S, bits) {
  const m = 2 * S.n;
  return S.a.map((a, i) => {
    const flip = bits >> i & 1, u = flip ? a : S.b[i], o = flip ? S.b[i] : a;
    const left = (flip ? S.s[i] : -S.s[i]) > 0;      // does the upper strand run right-to-left, seen from the lower one?
    return left ? [u, o, (u + 1) % m, (o + 1) % m] : [u, (o + 1) % m, (u + 1) % m, o];
  });
}
// +1 or -1: right- or left-handed crossing
const signs = (S, bits) => S.s.map((s, i) => bits >> i & 1 ? -s : s);
const writhe = (S, bits) => signs(S, bits).reduce((p, q) => p + q, 0);
// is the strand on top at passage k?
const isOver = (S, bits, k) => { const i = S.at[k]; return (S.a[i] === k) !== !!(bits >> i & 1); };

// Three ways to choose every crossing at once
function woven(S) { let bits = 0; for (let k = 0; k < 2 * S.n; k += 2) { const i = S.at[k]; if (S.a[i] !== k) bits |= 1 << i; } return bits; } // over, under, over ...
const laid = S => (2 ** S.n - 1) | 0;                         // every later pass lies on top: never knotted
const chance = S => Math.floor(Math.random() * 2 ** S.n);

// ---------- Jones polynomial ----------
// Laurent polynomial in t as a string "lowest|c0,c1,..."; the mirror image reads the other way round.
const mirrorKey = k => { const [lo, cs] = k.split('|'), c = cs.split(','); return -(+lo + c.length - 1) + '|' + c.reverse().join(','); };
const canon = k => { const m = mirrorKey(k); return m < k ? m : k; };
// Bracket coefficients (exponent of A -> number) and writhe to a Jones key. V(t) = (-A^3)^(-w) <D>, t = A^-4.
function toJones(get, lo, hi, w) {
  const out = []; let first = null;
  for (let T = Math.ceil((3 * w - hi) / 4); T <= Math.floor((3 * w - lo) / 4); T++) {
    const v = get(3 * w - 4 * T) * (w & 1 ? -1 : 1);
    if (first === null) { if (!v) continue; first = T; }
    out.push(v || 0);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return first + '|' + out.join(',');
}
// One diagram, up to a few dozen crossings: glue the crossings on one at a time and remember only
// how the loose ends are joined up (Kauffman's bracket, summed cleverly).
function jones(S, bits) {
  if (!S.n) return '0|1';
  const X = pd(S, bits), left = new Set(X.keys());
  let open = new Set(), states = new Map([['', new Map([[0, 1]])]]);
  while (left.size) {
    let best = -1, bv = -1;
    for (const i of left) { const v = X[i].filter(e => open.has(e)).length + (new Set(X[i]).size < 4 ? 5 : 0); if (v > bv) { bv = v; best = i; } }
    left.delete(best);
    const [a, b, c, d] = X[best], next = new Map();
    for (const [key, poly] of states) {
      for (const [sh, p1, p2] of [[1, [a, b], [c, d]], [-1, [a, d], [b, c]]]) {
        const mate = new Map(); if (key) key.split(' ').forEach(q => { const [x, y] = q.split('-').map(Number); mate.set(x, y); mate.set(y, x); });
        let loops = 0;
        for (const [x, y] of [p1, p2]) {
          if (x === y) { loops++; continue; }
          const mx = mate.get(x), my = mate.get(y);
          if (mx === y) { loops++; mate.delete(x); mate.delete(y); continue; }
          if (mx !== undefined) mate.delete(x); if (my !== undefined) mate.delete(y);
          const p = mx === undefined ? x : mx, q = my === undefined ? y : my;
          mate.set(p, q); mate.set(q, p);
        }
        const k2 = [...mate].filter(([x, y]) => x < y).sort((p, q) => p[0] - q[0]).map(p => p.join('-')).join(' ');
        let P = new Map(); for (const [e, v] of poly) P.set(e + sh, v);
        for (; loops > 0; loops--) { const Q = new Map(); for (const [e, v] of P) { Q.set(e + 2, (Q.get(e + 2) || 0) - v); Q.set(e - 2, (Q.get(e - 2) || 0) - v); } P = Q; }
        const T = next.get(k2); if (!T) next.set(k2, P); else for (const [e, v] of P) T.set(e, (T.get(e) || 0) + v);
      }
    }
    for (const e of X[best]) open.has(e) ? open.delete(e) : open.add(e);
    states = next;
  }
  // divide by one loop: <circle> = 1, but every state above counted all its loops
  const P = states.get(''), es = [...P.keys()].filter(e => P.get(e)); let hi = Math.max(...es), lo = Math.min(...es);
  const Q = new Map(), R = new Map(P);
  for (let e = hi; e > lo; e--) { const v = R.get(e) || 0; if (!v) continue; Q.set(e - 2, -v); R.set(e, 0); R.set(e - 4, (R.get(e - 4) || 0) - v); }
  return toJones(e => Q.get(e) || 0, lo + 2, hi - 2, writhe(S, bits));
}
// Every one of the 2^n ways to choose the crossings, all together.
// Cut each crossing open in one of two ways: 2^n flat pictures, each some number of plain loops. All
// 2^n knots share those same pictures and differ only in the weights, so one butterfly pass per
// crossing (as in a fast Fourier transform) turns the loop counts into every bracket at once.
function everyJones(S) {
  const n = S.n, M = 2 ** n, m = 2 * n, W = 3 * n + 1, X = pd(S, 0), F = new Int32Array(M * W);
  const pw = [[1]]; for (let k = 1; k <= n; k++) { const p = pw[k - 1], q = Array(k + 1).fill(0); p.forEach((v, j) => { q[j] -= v; q[j + 1] -= v; }); pw.push(q); }
  const par = new Int32Array(Math.max(m, 1));
  const find = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let s = 0; s < M; s++) {
    for (let k = 0; k < m; k++) par[k] = k;
    let L = m || 1;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = X[i], alt = s >> i & 1;
      let p = find(a), q = find(alt ? d : b); if (p !== q) { par[p] = q; L--; }
      p = find(c); q = find(alt ? b : d); if (p !== q) { par[p] = q; L--; }
    }
    // (-A^2 - A^-2)^(L-1): exponents -2(L-1)..2(L-1) in steps of 4; slot = (exponent + 2n) / 2
    pw[L - 1].forEach((v, j) => { F[s * W + (-(L - 1) + 2 * j + n)] = v; });
  }
  const tmp = new Int32Array(W);
  for (let i = 0; i < n; i++) for (let s = 0; s < M; s++) {
    if (s >> i & 1) continue;
    const p = s * W, q = (s | 1 << i) * W;
    for (let k = W - 1; k >= 0; k--) { const f = F[p + k], g = F[q + k], f1 = k ? F[p + k - 1] : 0, g1 = k ? F[q + k - 1] : 0; F[p + k] = f1 + g; tmp[k] = f + g1; }
    F.set(tmp, q);
  }
  const keys = Array(M);
  for (let s = 0; s < M; s++) keys[s] = toJones(e => { const k = (e + 3 * n) / 2; return k >= 0 && k < W ? F[s * W + k] : 0; }, -3 * n, 3 * n, writhe(S, s));
  return keys;
}

// ---------- colouring, and the Alexander polynomial ----------
// An arc runs from one underpass to the next. arcs[k] = arc of edge k.
function arcs(S, bits) {
  const m = 2 * S.n, arc = Array(Math.max(m, 1)).fill(0); let c = 0;
  for (let k = 0; k < m; k++) { arc[k] = c; if (!isOver(S, bits, k)) c++; }
  for (let k = 0; k < m; k++) if (arc[k] === c) arc[k] = 0;
  const rows = S.a.map((a, i) => { const u = bits >> i & 1 ? a : S.b[i], o = u === a ? S.b[i] : a; return { over: arc[o], from: arc[u], to: arc[(u + 1) % m], sign: bits >> i & 1 ? -S.s[i] : S.s[i] }; });
  return { arc, count: Math.max(c, 1), rows };
}
const P = 67108859, inv = (a, p) => { let r = 1, e = p - 2; a = ((a % p) + p) % p; while (e) { if (e & 1) r = r * a % p; a = a * a % p; e = Math.floor(e / 2); } return r; };
function detMod(M, p) {
  const n = M.length; let d = 1;
  for (let c = 0; c < n; c++) {
    let r = c; while (r < n && !M[r][c]) r++; if (r === n) return 0;
    if (r !== c) { [M[r], M[c]] = [M[c], M[r]]; d = (p - d) % p; }
    d = d * M[c][c] % p; const v = inv(M[c][c], p);
    for (let i = c + 1; i < n; i++) if (M[i][c]) { const f = M[i][c] * v % p; for (let k = c; k < n; k++) M[i][k] = (M[i][k] + (p - f) * M[c][k]) % p; }
  }
  return d;
}
function alexander(S, bits) {
  const n = S.n; if (n < 3) return '1';
  const { rows } = arcs(S, bits), ys = [];
  for (let t = 1; t <= n; t++) {
    const M = rows.slice(1).map(r => { const v = Array(n).fill(0); v[r.over] += 1 - t; v[r.sign > 0 ? r.to : r.from] += t; v[r.sign > 0 ? r.from : r.to] -= 1; return v.slice(1).map(x => ((x % P) + P) % P); });
    ys.push(detMod(M, P));
  }
  // Newton interpolation mod P on t = 1..n
  const c = ys.slice(); for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) c[i] = (c[i] - c[i - 1] + P) % P * inv(j, P) % P;
  let q = [c[n - 1]]; for (let i = n - 2; i >= 0; i--) { const r = Array(q.length + 1).fill(0); q.forEach((v, k) => { r[k + 1] = (r[k + 1] + v) % P; r[k] = (r[k] + (P - (i + 1)) * v) % P; }); r[0] = (r[0] + c[i]) % P; q = r; }
  q = q.map(v => v > P / 2 ? v - P : v); while (q.length && !q[0]) q.shift(); while (q.length && !q[q.length - 1]) q.pop();
  if (q.reduce((x, y) => x + y, 0) < 0) q = q.map(v => -v || 0);
  return q.join(',');
}
// |V(-1)|: the determinant. A diagram can be coloured with p colours exactly when the prime p divides it.
const det = key => { const [lo, cs] = key.split('|'); return Math.abs(cs.split(',').reduce((v, c, i) => v + c * ((+lo + i) & 1 ? -1 : 1), 0)); };
const smallPrime = d => { for (let p = 3; p * p <= d; p += 2) if (d % p === 0) return p; return d > 1 ? d : 0; };
// A colouring with numbers 0..p-1, not all equal: over + over = left + right (mod p) at every crossing.
function colour(S, bits, p) {
  const { rows, count } = arcs(S, bits);
  const M = rows.map(r => { const v = Array(count).fill(0); v[r.over] += 2; v[r.from]--; v[r.to]--; return v.map(x => ((x % p) + p) % p); });
  const piv = []; let r = 0;
  for (let c = 1; c < count && r < M.length; c++) {              // colour of arc 0 is fixed at 0
    let k = r; while (k < M.length && !M[k][c]) k++; if (k === M.length) continue;
    [M[k], M[r]] = [M[r], M[k]]; const v = inv(M[r][c], p); M[r] = M[r].map(x => x * v % p);
    M.forEach((row, i) => { if (i !== r && row[c]) { const f = row[c]; M[i] = row.map((x, j) => (x + (p - f) * M[r][j]) % p); } });
    piv.push(c); r++;
  }
  const free = []; for (let c = 1; c < count; c++) if (!piv.includes(c)) free.push(c);
  if (!free.length) return null;
  const col = Array(count).fill(0); col[free[0]] = 1; piv.forEach((c, i) => { col[c] = (p - M[i][free[0]]) % p; });
  return col;
}

// ---------- easy moves ----------
// Faces of the diagram, each a list of [crossing, corner]; corner j lies between ends j and j+1.
function faces(S, bits) {
  const X = pd(S, bits), at = {}, seen = new Set(), out = [];
  X.forEach((x, i) => x.forEach((e, j) => (at[e] = at[e] || []).push([i, j])));
  X.forEach((x, i) => x.forEach((_, j) => {
    let c = i, k = j; const f = [];
    while (!seen.has(c * 4 + k)) {
      seen.add(c * 4 + k); f.push([c, k]);
      const e = X[c][k], [p, q] = at[e], [c2, k2] = p[0] === c && p[1] === k ? q : p;
      c = c2; k = (k2 + 3) % 4;       // walk along the edge, then turn the same way at the far end
    }
    if (f.length) out.push(f);
  }));
  return out;
}
// Which of Reidemeister's moves could be used right away to simplify (1, 2) or to shuffle (3)?
function moves(S, bits) {
  let r1 = 0, r2 = 0, r3 = 0;
  for (const f of faces(S, bits)) {
    // the edge walked from corner [c,k] leaves c through end k: ends 0 and 2 are the lower strand
    const over = f.map(([, k]) => k & 1), into = f.map((_, i) => { const nxt = f[(i + 1) % f.length][1]; return (nxt + 1) & 1; });
    if (f.length === 1) r1++;
    if (f.length === 2 && over[0] === into[0]) r2++;
    if (f.length === 3 && f.some((_, i) => over[i] === into[i])) r3++;
  }
  return { r1, r2, r3 };
}
const alternating = (S, bits) => { for (let k = 0; k < 2 * S.n; k++) if (isOver(S, bits, k) === isOver(S, bits, (k + 1) % (2 * S.n))) return false; return true; };
// A crossing is nugatory when one face touches it twice: a twist the whole rest could turn to undo.
const reduced = (S, bits) => faces(S, bits).every(f => new Set(f.map(c => c[0])).size === f.length);

// ---------- names ----------
const hash = s => { let a = 0x811c9dc5, b = 0x1505; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b, 33) + s.charCodeAt(i) | 0; } return ((a >>> 0) * 2 ** 16 + ((b ^ b >>> 16) & 65535)).toString(36); };
let book = null;                                   // jones hash -> [[name, crossings, alexander hash], ...]
function load(table) {
  book = new Map();
  for (const line of table.split('\n')) { const [j, ...es] = line.split(' '); book.set(j, es.map(e => { const [name, c, a] = e.split(':'); return [name, +c, a]; })); }
}
// Which knots can this diagram be? A diagram with n crossings shows a knot that needs at most n, and
// the book holds every knot up to 12 (prime or tied one after the other), so for n <= 12 the true
// name is always in the answer. One name left means proved.
function identify(S, bits, key) {
  key = key || jones(S, bits);
  if (key === '0|1' && S.n <= 24) return { names: ['0_1'], proved: true, key };
  let c = (book.get(hash(canon(key))) || []).filter(e => e[1] <= S.n);
  const names = l => [...new Set(l.map(e => e[0]))];
  if (names(c).length > 1) { const a = hash(alexander(S, bits)); c = c.filter(e => e[2] === a); }
  if (names(c).length > 1 && alternating(S, bits) && reduced(S, bits)) c = c.filter(e => e[1] === S.n);
  c.sort((p, q) => p[1] - q[1]);
  return { names: names(c), proved: S.n <= 12 && names(c).length === 1, key };
}
// All 2^n at once: id[bits] into kinds, and for each the fewest crossings to flip to be free.
function census(S) {
  const keys = everyJones(S), M = keys.length, id = new Int32Array(M), kinds = [], seen = new Map(), sure = new Map();
  for (let s = 0; s < M; s++) {
    const k = keys[s], ck = canon(k); let nm = sure.get(ck);
    if (nm === undefined) {
      const l = ck === '0|1' ? [['0_1']] : (book.get(hash(ck)) || []).filter(e => e[1] <= S.n);
      nm = new Set(l.map(e => e[0])).size === 1 ? l[0][0] : null; sure.set(ck, nm);
    }
    const label = nm || identify(S, s, k).names.join(' or ') || '?';
    if (!seen.has(label)) { seen.set(label, kinds.length); kinds.push({ label, count: 0, first: s }); }
    id[s] = seen.get(label); kinds[id[s]].count++;
  }
  const dist = new Int8Array(M).fill(-1); let q = [];
  if (seen.has('0_1')) for (let s = 0; s < M; s++) if (id[s] === seen.get('0_1')) { dist[s] = 0; q.push(s); }
  while (q.length) { const r = []; for (const s of q) for (let i = 0; i < S.n; i++) { const t = s ^ 1 << i; if (dist[t] < 0) { dist[t] = dist[s] + 1; r.push(t); } } q = r; }
  return { id, kinds, dist, keys };
}

const api = { shadow, pd, signs, writhe, isOver, woven, laid, chance, jones, everyJones, mirrorKey, canon, arcs, alexander, det, smallPrime, colour, faces, moves, alternating, reduced, hash, load, identify, census };
if (typeof module !== 'undefined') module.exports = api; else root.Knot = api;
})(typeof window !== 'undefined' ? window : globalThis);
