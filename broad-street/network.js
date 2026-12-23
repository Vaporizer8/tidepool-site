// Street network for Snow's map: build a graph from the digitised streets, then
// measure walking distances along it. Works in the browser and in Node.
(function (root) {
  'use strict';
  const SNAP = 0.02;        // endpoints this close (map units, ~1 m) are one junction
  const M_PER_UNIT = 54;    // about 54 m per map unit (lindbrook's estimate, 177 ft)

  // The digitised streets often stop a few metres short of the street they meet
  // (Snow drew house fronts, and a centre line ends at the kerb). Bridge a dead end
  // to the nearest street it points at, if that is within BRIDGE (about 14 m).
  const BRIDGE = 0.25;
  function build(streets) {
    const first = buildRaw(streets);
    const bridges = [];
    first.nodes.forEach((n, i) => {
      if (n.adj.length !== 1) return;
      const own = first.edges[n.adj[0]], o = first.nodes[own.u === i ? own.v : own.u];
      const ox = n.x - o.x, oy = n.y - o.y, ol = Math.hypot(ox, oy);
      let best = null;
      first.edges.forEach((E, e) => {
        if (E.u === i || E.v === i) return;
        const A = first.nodes[E.u], B = first.nodes[E.v], dx = B.x - A.x, dy = B.y - A.y;
        let t = ((n.x - A.x) * dx + (n.y - A.y) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t));
        const qx = A.x + t * dx, qy = A.y + t * dy, d = Math.hypot(qx - n.x, qy - n.y);
        if (d > BRIDGE || d < 1e-9) return;
        if (((qx - n.x) * ox + (qy - n.y) * oy) / (d * ol) < 0.7) return;   // must point at it
        if (!best || d < best.d) best = { d, q: [qx, qy] };
      });
      if (best) bridges.push({ name: '(gap)', pts: [[n.x, n.y], best.q] });
    });
    const net = buildRaw(streets.concat(bridges));
    net.bridges = bridges.length;
    return net;
  }

  function buildRaw(streets) {
    // 1. raw segments
    const segs = [];
    for (const s of streets)
      for (let i = 0; i + 1 < s.pts.length; i++)
        segs.push({ a: s.pts[i], b: s.pts[i + 1], name: s.name });
    // 2. split segments where another segment's endpoint touches their interior (T-junctions)
    const ends = [];
    for (const g of segs) { ends.push(g.a, g.b); }
    const split = [];
    for (const g of segs) {
      const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], L2 = dx * dx + dy * dy;
      const cuts = [];
      for (const p of ends) {
        const t = ((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / L2;
        if (t <= 1e-6 || t >= 1 - 1e-6) continue;
        const qx = g.a[0] + t * dx, qy = g.a[1] + t * dy;
        if (Math.hypot(p[0] - qx, p[1] - qy) < SNAP && Math.hypot(p[0] - g.a[0], p[1] - g.a[1]) > SNAP &&
            Math.hypot(p[0] - g.b[0], p[1] - g.b[1]) > SNAP) cuts.push([t, [qx, qy]]);
      }
      cuts.sort((u, v) => u[0] - v[0]);
      let prev = g.a;
      for (const [, q] of cuts) { split.push({ a: prev, b: q, name: g.name }); prev = q; }
      split.push({ a: prev, b: g.b, name: g.name });
    }
    // 3. merge endpoints into nodes (grid hash)
    const nodes = [], hash = new Map();
    const key = (x, y) => Math.round(x / SNAP) + ',' + Math.round(y / SNAP);
    function nodeAt(p) {
      const kx = Math.round(p[0] / SNAP), ky = Math.round(p[1] / SNAP);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const list = hash.get((kx + i) + ',' + (ky + j));
        if (list) for (const n of list) if (Math.hypot(nodes[n].x - p[0], nodes[n].y - p[1]) < SNAP) return n;
      }
      const id = nodes.length;
      nodes.push({ x: p[0], y: p[1], adj: [] });
      const k = key(p[0], p[1]);
      if (!hash.has(k)) hash.set(k, []);
      hash.get(k).push(id);
      return id;
    }
    const edges = [];
    for (const g of split) {
      const u = nodeAt(g.a), v = nodeAt(g.b);
      if (u === v) continue;
      const len = Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y);
      const e = edges.length;
      edges.push({ u, v, len, name: g.name });
      nodes[u].adj.push(e); nodes[v].adj.push(e);
    }
    return { nodes, edges };
  }

  // Nearest point on the network to (x, y): edge index, position t along it, and the gap.
  function snap(net, x, y) {
    let best = null;
    for (let e = 0; e < net.edges.length; e++) {
      const E = net.edges[e], A = net.nodes[E.u], B = net.nodes[E.v];
      const dx = B.x - A.x, dy = B.y - A.y;
      let t = ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy);
      t = Math.max(0, Math.min(1, t));
      const qx = A.x + t * dx, qy = A.y + t * dy, d = Math.hypot(x - qx, y - qy);
      if (!best || d < best.gap) best = { e, t, gap: d, x: qx, y: qy };
    }
    return best;
  }

  // Multi-source Dijkstra from a set of snapped sources (e.g. pumps).
  // Returns per node: dist and which source, plus prev edge for routes.
  function flood(net, sources) {
    const n = net.nodes.length, dist = new Float64Array(n).fill(Infinity),
      owner = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1);
    const heap = [];
    const push = (d, v) => { heap.push([d, v]); let i = heap.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let i = 0;
        for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
      return top; };
    const relax = (v, d, src, pe) => { if (d < dist[v]) { dist[v] = d; owner[v] = src; prev[v] = pe; push(d, v); } };
    sources.forEach((s, i) => {
      if (!s) return;
      const E = net.edges[s.e];
      relax(E.u, s.gap + s.t * E.len, i, -2 - i);
      relax(E.v, s.gap + (1 - s.t) * E.len, i, -2 - i);
    });
    while (heap.length) {
      const [d, v] = pop();
      if (d > dist[v]) continue;
      for (const e of net.nodes[v].adj) {
        const E = net.edges[e], w = E.u === v ? E.v : E.u;
        relax(w, d + E.len, owner[v], e);
      }
    }
    return { dist, owner, prev, sources };
  }

  // Walking distance from a snapped point to the nearest source, with the route as a polyline.
  function walk(net, fl, s) {
    const E = net.edges[s.e];
    let best = { d: Infinity, src: -1, via: -1 };
    const du = fl.dist[E.u] + s.t * E.len, dv = fl.dist[E.v] + (1 - s.t) * E.len;
    if (du < best.d) best = { d: du, src: fl.owner[E.u], via: E.u };
    if (dv < best.d) best = { d: dv, src: fl.owner[E.v], via: E.v };
    // a source on the same edge can be reached directly
    fl.sources.forEach((q, i) => {
      if (q && q.e === s.e) { const d = Math.abs(q.t - s.t) * E.len + q.gap;
        if (d < best.d) best = { d, src: i, via: -1, direct: q }; }
    });
    const route = [[s.x, s.y]];
    if (best.via >= 0) {
      let v = best.via;
      route.push([net.nodes[v].x, net.nodes[v].y]);
      while (fl.prev[v] >= 0) {
        const pe = net.edges[fl.prev[v]];
        v = pe.u === v ? pe.v : pe.u;
        route.push([net.nodes[v].x, net.nodes[v].y]);
      }
      const q = fl.sources[best.src];
      route.push([q.x, q.y]);
    } else if (best.direct) route.push([best.direct.x, best.direct.y]);
    best.d += s.gap;
    best.route = route;
    return best;
  }

  const api = { build, snap, flood, walk, M_PER_UNIT };
  if (typeof module !== 'undefined') module.exports = api; else root.Network = api;
})(this);
