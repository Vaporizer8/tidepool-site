// fold.js: the maths behind "Fold it flat". Plain functions, no DOM; runs in Node too.
// Angles are in degrees. A single-vertex crease pattern is a list of crease directions
// (sorted, 0..360) and a list of assignments, 'M' or 'V', seen from the front of the paper.
(function (root) {
  const EPS = 1e-7;

  // Sector angles between consecutive creases: sector i runs from crease i to crease i+1.
  function sectors(dirs) {
    const n = dirs.length, out = [];
    for (let i = 0; i < n; i++) {
      let d = (i + 1 < n ? dirs[i + 1] : dirs[0] + 360) - dirs[i];
      out.push(d);
    }
    return out;
  }

  // Kawasaki–Justin: the alternating sum of the sector angles is zero (needs an even count).
  function alternatingSum(theta) {
    let s = 0;
    theta.forEach((t, i) => { s += i % 2 ? -t : t; });
    return s;
  }
  function kawasaki(theta) {
    return theta.length >= 2 && theta.length % 2 === 0 && Math.abs(alternatingSum(theta)) < 1e-6;
  }
  // Maekawa–Justin: mountains and valleys differ by exactly two.
  function maekawa(mv) {
    let m = 0;
    mv.forEach(c => { if (c === 'M') m++; });
    return Math.abs(m - (mv.length - m)) === 2;
  }

  // Test one assignment by pinching off ("crimping") sectors, after Bern & Hayes and
  // the big-little-big lemma. creases[k] sits between sector k-1 and sector k.
  // Returns {ok, steps, reason}. steps lists the crimps, for the page to explain.
  function flatFoldable(theta, mv) {
    const n = theta.length;
    if (n < 2 || n % 2) return { ok: false, reason: 'odd', steps: [] };
    if (!kawasaki(theta)) return { ok: false, reason: 'kawasaki', steps: [] };
    if (!maekawa(mv)) return { ok: false, reason: 'maekawa', steps: [] };
    // ring of {angle, crease-before} with original ids so we can report them
    let ring = theta.map((t, i) => ({ t, c: mv[i], id: i }));
    const steps = [];
    while (ring.length > 2) {
      const m = ring.length;
      let done = false;
      // first: any strictly smaller sector with equal creases is a contradiction
      for (let i = 0; i < m; i++) {
        const a = ring[(i + m - 1) % m], b = ring[i], c = ring[(i + 1) % m];
        if (b.t < a.t - EPS && b.t < c.t - EPS && b.c === c.c) {
          return { ok: false, reason: 'blb', sector: b.id, creases: [b.id, c.id], steps };
        }
      }
      for (let i = 0; i < m && !done; i++) {
        const a = ring[(i + m - 1) % m], b = ring[i], c = ring[(i + 1) % m];
        // sector b is bounded by crease b.c (before) and c.c (after)
        if (b.t <= a.t + EPS && b.t <= c.t + EPS && b.c !== c.c) {
          steps.push({ sector: b.id, creases: [b.id, c.id], angles: [a.t, b.t, c.t] });
          const merged = { t: a.t - b.t + c.t, c: a.c, id: a.id };
          const next = [];
          for (let j = 0; j < m; j++) {
            if (j === (i + m - 1) % m) next.push(merged);
            else if (j === i || j === (i + 1) % m) continue;
            else next.push(ring[j]);
          }
          ring = next;
          done = true;
        }
      }
      if (!done) return { ok: false, reason: 'stuck', steps };
    }
    // two sectors of 180° and two creases: they must match (one straight fold)
    if (ring[0].c !== ring[1].c) return { ok: false, reason: 'last', steps };
    return { ok: true, steps };
  }

  // Folded positions: crease k lands at P[k]; sector i runs from P[i] to P[i+1] and is
  // face-up (o = +1) for even i, face-down for odd i. All P lie within a 180° window.
  function foldedPositions(theta) {
    const P = [0];
    for (let i = 0; i < theta.length; i++) P.push(P[i] + (i % 2 ? -theta[i] : theta[i]));
    return P;
  }

  // An independent check: search for a stacking order of the sectors that obeys every
  // crease and never lets paper pass through a fold. Returns order (bottom..top) or null.
  // above(i,j) means sector i lies above sector j. Viewed from the front of sector 0.
  function layerOrder(theta, mv) {
    const n = theta.length;
    if (!kawasaki(theta)) return null;
    const P = foldedPositions(theta);
    const lo = [], hi = [];
    for (let i = 0; i < n; i++) { lo.push(Math.min(P[i], P[i + 1])); hi.push(Math.max(P[i], P[i + 1])); }
    // crease k joins sector k-1 (u) and sector k (v) at point P[k]; side: which way they go
    const cr = [];
    for (let k = 0; k < n; k++) {
      const u = (k + n - 1) % n, v = k, p = P[k] - (k === 0 ? 0 : 0);
      const side = (hi[v] > p + EPS) ? 1 : -1; // both sectors extend to this side
      // u faces up when u is even. A valley seen from u's top brings the tops together,
      // so v lands above u. If u is face down, the opposite.
      const uUp = u % 2 === 0;
      const vAbove = (mv[k] === 'V') === uUp;
      cr.push({ u, v, p, side, vAbove });
    }
    // conflicts are checked on a partial order list
    const pos = new Array(n).fill(-1);
    const order = [];
    function consistent() {
      for (const c of cr) {
        const a = pos[c.u], b = pos[c.v];
        if (a < 0 || b < 0) continue;
        if (c.vAbove ? b < a : b > a) return false;
        const lo2 = Math.min(a, b), hi2 = Math.max(a, b);
        // anything placed between them must not cover the fold point
        for (let w = 0; w < n; w++) {
          const q = pos[w];
          if (q > lo2 && q < hi2 && lo[w] < c.p - EPS && hi[w] > c.p + EPS) return false;
        }
        // folds at the same point on the same side must nest or be disjoint
        for (const d of cr) {
          if (d === c || Math.abs(d.p - c.p) > EPS || d.side !== c.side) continue;
          const x = pos[d.u], y = pos[d.v];
          if (x < 0 || y < 0) continue;
          const l3 = Math.min(x, y), h3 = Math.max(x, y);
          const in1 = l3 > lo2 && l3 < hi2, in2 = h3 > lo2 && h3 < hi2;
          if (in1 !== in2) return false;
        }
      }
      return true;
    }
    function place(i) {
      if (i === n) return true;
      for (let at = 0; at <= order.length; at++) {
        order.splice(at, 0, i);
        order.forEach((s, j) => { pos[s] = j; });
        if (consistent() && place(i + 1)) return true;
        order.splice(at, 1);
        pos[i] = -1;
        order.forEach((s, j) => { pos[s] = j; });
      }
      return false;
    }
    return place(0) ? order.slice() : null;
  }

  // Every assignment that folds, for these angles (bit k set = crease k is a mountain).
  function countAssignments(theta) {
    const n = theta.length;
    if (!kawasaki(theta) || n > 20) return { count: 0, list: [] };
    const list = [];
    for (let b = 0; b < (1 << n); b++) {
      const mv = [];
      for (let k = 0; k < n; k++) mv.push(b >> k & 1 ? 'M' : 'V');
      if (flatFoldable(theta, mv).ok) list.push(mv);
    }
    return { count: list.length, list };
  }
  function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  // Hull's sharp bounds for 2n creases: 2^n ≤ C ≤ 2·binom(2n, n−1)
  function bounds(n) { return [Math.pow(2, n / 2), 2 * binom(n, n / 2 - 1)]; }

  // ---------- Abe's trisection ----------
  // Paper: corner B at the origin, bottom edge along +x. l1 leaves B at angle th (radians).
  // l2 is the line y = 2h, l3 the line y = h, A = (0, 2h), E = (0, h).
  // Folding B onto B' = (x, h) on l3 uses the perpendicular bisector of BB' as the fold.
  function reflectAcross(pt, x, h) {
    const n = Math.hypot(x, h), ux = x / n, uy = h / n;
    const d = (pt[0] - x / 2) * ux + (pt[1] - h / 2) * uy;
    return [pt[0] - 2 * d * ux, pt[1] - 2 * d * uy];
  }
  // signed distance of A's image from l1, for a fold that sends B to (x, h)
  function abeMiss(x, h, th) {
    const a = reflectAcross([0, 2 * h], x, h);
    return Math.cos(th) * a[1] - Math.sin(th) * a[0];
  }
  // the root Abe wants: B' at angle th/3. Bisection on x between the two roots.
  function abeSolve(th, h) {
    let a = h / Math.tan(Math.min(th / 3 + 0.25, 1.5)), b = h / Math.tan(Math.max(th / 3 - 0.25, 1e-3));
    if (abeMiss(a, h, th) * abeMiss(b, h, th) > 0) { a = h * 1e-3; b = h * 60; }
    for (let i = 0; i < 100; i++) {
      const m = (a + b) / 2;
      if (abeMiss(a, h, th) * abeMiss(m, h, th) <= 0) b = m; else a = m;
    }
    return (a + b) / 2;
  }

  // ---------- the dragon strip ----------
  // Fold a strip in half n times, always the same way. Crease i (1..2^n − 1) turns
  // right when the odd part of i is 1 mod 4 and left when it is 3 mod 4. level = how many
  // times 2 divides i; the crease made by fold f (1 = first) has level n − f.
  function dragonTurns(n) {
    const N = (1 << n) - 1, turn = new Int8Array(N + 1), level = new Int8Array(N + 1);
    for (let i = 1; i <= N; i++) {
      let m = i, k = 0;
      while (!(m & 1)) { m >>= 1; k++; }
      turn[i] = (m & 3) === 1 ? 1 : -1;
      level[i] = k;
    }
    return { turn, level, N };
  }
  // points of the strip when crease i is bent by angle(i) (degrees, 0 = flat, 180 = folded)
  function stripPoints(n, angleOf) {
    const { turn, level, N } = dragonTurns(n);
    const pts = [[0, 0]];
    let h = 0, x = 0, y = 0;
    for (let i = 0; i <= N; i++) {
      if (i > 0) h += turn[i] * angleOf(level[i]) * Math.PI / 180;
      x += Math.cos(h); y += Math.sin(h);
      pts.push([x, y]);
    }
    return pts;
  }
  // checks the page reports: at 90° does any unit edge repeat, and how often is a point visited?
  function dragonCheck(n) {
    const pts = stripPoints(n, () => 90).map(p => [Math.round(p[0]), Math.round(p[1])]);
    const edges = new Set(), visits = new Map();
    let repeatedEdges = 0, maxVisits = 0;
    for (let i = 0; i < pts.length; i++) {
      const k = pts[i][0] + ',' + pts[i][1];
      const v = (visits.get(k) || 0) + 1; visits.set(k, v); if (v > maxVisits) maxVisits = v;
      if (i) {
        const a = pts[i - 1], b = pts[i];
        const e = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? a + '|' + b : b + '|' + a;
        if (edges.has(e)) repeatedEdges++; else edges.add(e);
      }
    }
    return { segments: pts.length - 1, repeatedEdges, maxVisits, points: visits.size };
  }

  const api = { sectors, alternatingSum, kawasaki, maekawa, flatFoldable, foldedPositions, layerOrder,
    countAssignments, bounds, binom, reflectAcross, abeMiss, abeSolve, dragonTurns, stripPoints, dragonCheck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Fold = api;
})(this);
