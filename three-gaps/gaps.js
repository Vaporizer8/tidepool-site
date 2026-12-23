// Three gaps: the maths behind the page. Plain JS, works in the browser and in node.
// N points: k·α mod 1 for k = 0 … N−1, measured in turns (1 = a full circle).
(function (root) {
  const frac = x => x - Math.floor(x);
  const EPS = 1e-9;

  // The N gaps around the circle. Each gap runs counter-clockwise from point `a` to point `b`.
  // Returns {order, gaps:[{a,b,start,len,kind}], lengths:[{len,count}]} with lengths sorted small → large.
  function gaps(alpha, N) {
    const order = [];
    for (let k = 0; k < N; k++) order.push(k);
    const pos = order.map(k => frac(k * alpha));
    order.sort((i, j) => pos[i] - pos[j]);
    const out = [];
    for (let s = 0; s < N; s++) {
      const a = order[s], b = order[(s + 1) % N];
      let len = pos[b] - pos[a];
      if (s === N - 1) len += 1;
      out.push({ a, b, start: pos[a], len });
    }
    const lengths = [];
    for (const g of out) {
      let f = lengths.find(L => Math.abs(L.len - g.len) < EPS);
      if (!f) { f = { len: g.len, count: 0 }; lengths.push(f); }
      f.count++;
    }
    lengths.sort((x, y) => x.len - y.len);
    for (const g of out) g.kind = lengths.findIndex(L => Math.abs(L.len - g.len) < EPS);
    return { pos, order, gaps: out, lengths };
  }

  // Slide a gap (a, b) backwards: (a−1, b−1), (a−2, b−2), … It stays an empty gap of the same
  // length until one end reaches point 0 ("home"), or the slid arc would swallow the last
  // point N−1 ("stuck"). Returns the list of steps and how it ended.
  function slideHome(alpha, N, a, b) {
    const steps = [[a, b]];
    const len = frac(b * alpha - a * alpha);
    while (a > 0 && b > 0) {
      const a2 = a - 1, b2 = b - 1;
      // Does point N−1 sit strictly inside the arc from a2 to b2 (counter-clockwise)?
      const d = frac((N - 1) * alpha - a2 * alpha);
      if (d > EPS && d < len - EPS) return { steps, end: 'stuck', len };
      a = a2; b = b2; steps.push([a, b]);
    }
    return { steps, end: a === 0 ? 'left' : 'right', len };
  }

  // Continued fraction of α in (0,1) and its convergents p/q.
  function contFrac(alpha, terms = 12) {
    const a = [];
    let x = alpha;
    for (let i = 0; i < terms; i++) {
      const ai = Math.floor(x + 1e-12);
      a.push(ai);
      const r = x - ai;
      if (r < 1e-9) break;
      x = 1 / r;
      if (x > 1e7) break;
    }
    const conv = [];
    let p0 = 1, q0 = 0, p1 = a[0], q1 = 1;
    conv.push([p1, q1]);
    for (let i = 1; i < a.length; i++) {
      const p2 = a[i] * p1 + p0, q2 = a[i] * q1 + q0;
      conv.push([p2, q2]);
      p0 = p1; q0 = q1; p1 = p2; q1 = q2;
    }
    return { a, conv };
  }

  // Seeds of a Vogel sunflower: seed k at angle k·α turns, radius c·√k.
  function sunflower(alpha, N) {
    const s = [];
    for (let k = 0; k < N; k++) {
      const t = 2 * Math.PI * frac(k * alpha), r = Math.sqrt(k + 0.5);
      s.push([r * Math.cos(t), r * Math.sin(t)]);
    }
    return s;
  }

  const api = { frac, gaps, slideHome, contFrac, sunflower, EPS };
  if (typeof module !== 'undefined') module.exports = api; else root.Gaps = api;
})(this);
