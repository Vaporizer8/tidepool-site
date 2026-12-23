// Echo: the rules, a solver and a level generator. Shared by the page and by gen.js (Node).
(function (root) {
  'use strict';
  // Directions: 0 up, 1 right, 2 down, 3 left. The echo mirrors left and right.
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const MIRROR = [0, 3, 2, 1];
  const NAMES = ['up', 'right', 'down', 'left'];

  // A level: {w, h, walls: Uint8Array(w*h), a, b, ga, gb} with cells as indexes y*w+x.
  function stepOne(L, p, d) {
    const x = p % L.w + DX[d], y = (p / L.w | 0) + DY[d];
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return p;
    const q = y * L.w + x;
    return L.walls[q] ? p : q;
  }

  // Move both pieces at once. Returns [a2, b2]. Pieces never share a cell or pass through each other.
  function move(L, a, b, d) {
    let na = stepOne(L, a, d), nb = stepOne(L, b, MIRROR[d]);
    if (na === b && nb === a) return [a, b];          // would swap: both bump
    if (na === nb) {                                   // same target
      if (na !== a && nb !== b) return [a, b];         // both moving in: both bump
      if (na !== a) na = a; else nb = b;               // one walks into the other, who stayed
    }
    return [na, nb];
  }

  // Breadth-first search over (a, b) pairs from the start. dist[a*n+b] = moves, -1 if unreachable.
  function bfs(L, a0, b0) {
    const n = L.w * L.h, dist = new Int16Array(n * n).fill(-1);
    const q = new Int32Array(n * n); let head = 0, tail = 0;
    dist[a0 * n + b0] = 0; q[tail++] = a0 * n + b0;
    while (head < tail) {
      const s = q[head++], a = s / n | 0, b = s % n;
      for (let d = 0; d < 4; d++) {
        const [na, nb] = move(L, a, b, d), t = na * n + nb;
        if (dist[t] < 0) { dist[t] = dist[s] + 1; q[tail++] = t; }
      }
    }
    return dist;
  }

  // Distances to the goal, by search backwards: try every state, keep the ones whose move lands
  // on a state already known. Simple fixed-point sweep; the boards are tiny (49 cells, 2401 states).
  function toGoal(L) {
    const n = L.w * L.h, N = n * n, dist = new Int16Array(N).fill(-1);
    const g = L.ga * n + L.gb; dist[g] = 0;
    // Build reverse edges once.
    const succ = new Int32Array(N * 4);
    for (let s = 0; s < N; s++) {
      const a = s / n | 0, b = s % n;
      for (let d = 0; d < 4; d++) { const [na, nb] = move(L, a, b, d); succ[s * 4 + d] = na * n + nb; }
    }
    const preds = Array.from({ length: N }, () => []);
    for (let s = 0; s < N; s++) for (let d = 0; d < 4; d++) { const t = succ[s * 4 + d]; if (t !== s) preds[t].push(s); }
    const q = [g];
    for (let i = 0; i < q.length; i++) for (const p of preds[q[i]]) if (dist[p] < 0) { dist[p] = dist[q[i]] + 1; q.push(p); }
    return dist;
  }

  // Optimal moves from (a, b): all directions that bring the goal one step closer.
  function bestMoves(L, a, b, dg) {
    const n = L.w * L.h, here = dg[a * n + b], out = [];
    if (here <= 0) return out;
    for (let d = 0; d < 4; d++) { const [na, nb] = move(L, a, b, d); if (dg[na * n + nb] === here - 1) out.push(d); }
    return out;
  }

  const man = (L, p, q) => Math.abs(p % L.w - q % L.w) + Math.abs((p / L.w | 0) - (q / L.w | 0));

  // A "hill climber" player: always takes the move that brings both pieces closest to their
  // goals (by street distance), never revisiting a position. Levels it can't solve are the
  // ones where you must walk away from the goal to get there.
  function greedy(L, limit = 300) {
    const n = L.w * L.h, seen = new Set();
    let a = L.a, b = L.b;
    for (let k = 0; k < limit; k++) {
      if (a === L.ga && b === L.gb) return k;
      seen.add(a * n + b);
      let best = null, bh = 1e9;
      for (let d = 0; d < 4; d++) {
        const [na, nb] = move(L, a, b, d);
        if (seen.has(na * n + nb)) continue;
        const h = man(L, na, L.ga) + man(L, nb, L.gb);
        if (h < bh) { bh = h; best = [na, nb]; }
      }
      if (!best) return -1;
      [a, b] = best;
    }
    return -1;
  }

  // Small seeded random generator (mulberry32).
  function rng(seed) {
    let t = seed >>> 0;
    return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t); r ^= r + Math.imul(r ^ r >>> 7, 61 | r); return ((r ^ r >>> 14) >>> 0) / 4294967296; };
  }

  // Make one candidate: random walls, random start, goal = the reachable pair farthest away.
  function candidate(w, h, density, R) {
    const n = w * h, walls = new Uint8Array(n);
    for (let i = 0; i < n; i++) walls[i] = R() < density ? 1 : 0;
    const open = []; for (let i = 0; i < n; i++) if (!walls[i]) open.push(i);
    if (open.length < 6) return null;
    const a = open[R() * open.length | 0]; let b;
    do b = open[R() * open.length | 0]; while (b === a);
    const L = { w, h, walls, a, b };
    const dist = bfs(L, a, b);
    let far = 0, picks = [];
    for (let s = 0; s < n * n; s++) {
      const ga = s / n | 0, gb = s % n;
      if (dist[s] < 0 || ga === a || gb === b || ga === gb || ga === b || gb === a) continue;
      if (dist[s] > far) { far = dist[s]; picks = [s]; } else if (dist[s] === far) picks.push(s);
    }
    if (!picks.length) return null;
    const s = picks[R() * picks.length | 0];
    L.ga = s / n | 0; L.gb = s % n; L.par = far;
    return L;
  }

  // Facts about a level that hint at how it feels to play.
  function measure(L) {
    const n = L.w * L.h, dg = toGoal(L);
    let a = L.a, b = L.b, forks = 0, steps = 0;
    while (dg[a * n + b] > 0) {
      const m = bestMoves(L, a, b, dg);
      if (m.length > 1) forks++;
      [a, b] = move(L, a, b, m[0]); steps++;
    }
    // Moves on the solution that go "uphill": street distance to the goals grows.
    let uphill = 0; a = L.a; b = L.b;
    while (dg[a * n + b] > 0) {
      const m = bestMoves(L, a, b, dg); const [na, nb] = move(L, a, b, m[0]);
      if (man(L, na, L.ga) + man(L, nb, L.gb) > man(L, a, L.ga) + man(L, b, L.gb)) uphill++;
      a = na; b = nb;
    }
    // Wasted moves: how many of the four moves from the start are bumps (nothing moves).
    return { par: steps, forks, uphill, greedy: greedy(L) };
  }

  function generate(seed, w = 7, h = 7, opts = {}) {
    const R = rng(seed), minPar = opts.minPar || 12, tries = opts.tries || 400;
    let best = null, score = -1;
    for (let t = 0; t < tries; t++) {
      const L = candidate(w, h, 0.18 + R() * 0.14, R);
      if (!L || L.par < minPar) continue;
      const m = measure(L);
      const sc = L.par + 3 * m.uphill + (m.greedy < 0 ? 8 : 0) - m.forks;
      if (sc > score) { score = sc; best = Object.assign(L, { stats: m }); }
      if (opts.quick && best) break;
    }
    return best;
  }

  // Levels are stored as text: rows of '.', '#', with A/B (pieces) and a/b (goals); '+' is
  // a goal under... never needed because generated goals avoid the starts.
  function toText(L) {
    let rows = [];
    for (let y = 0; y < L.h; y++) {
      let r = '';
      for (let x = 0; x < L.w; x++) {
        const i = y * L.w + x;
        r += i === L.a ? 'A' : i === L.b ? 'B' : i === L.ga ? 'a' : i === L.gb ? 'b' : L.walls[i] ? '#' : '.';
      }
      rows.push(r);
    }
    return rows.join('/');
  }
  function fromText(s) {
    const rows = s.split('/'), h = rows.length, w = rows[0].length, walls = new Uint8Array(w * h), L = { w, h, walls };
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      const i = y * w + x;
      if (c === '#') walls[i] = 1; else if (c === 'A') L.a = i; else if (c === 'B') L.b = i;
      else if (c === 'a') L.ga = i; else if (c === 'b') L.gb = i;
    }));
    return L;
  }

  root.Echo = { DX, DY, MIRROR, NAMES, move, bfs, toGoal, bestMoves, greedy, measure, generate, candidate, rng, toText, fromText, man };
})(typeof module !== 'undefined' ? module.exports : window);
