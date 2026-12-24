// Painting the marks from lang.js on a canvas.
(function (root) {
'use strict';
// paper, then six inks. `mix` is how paint overlaps: dark inks multiply, light ones screen.
const PAPERS = {
  rockpool: {paper: '#f4ecd8', ink: ['#173f4c', '#d2452d', '#e0a100', '#2f8f83', '#7a4a8c', '#d9738a'], mix: 'multiply'},
  night: {paper: '#0c1b26', ink: ['#f3e6c4', '#ff8a5c', '#5ec4d6', '#f5c400', '#e67fa6', '#8fd694'], mix: 'screen'},
  riso: {paper: '#fbf7ef', ink: ['#2b4acb', '#ff4f5e', '#ffb000', '#00937b', '#ff7fb2', '#38383d'], mix: 'multiply'},
  slate: {paper: '#2d3a36', ink: ['#f6f3e8', '#f2c0b8', '#f4e3a1', '#b9dcc9', '#b8d3ec', '#d9c5ea'], mix: 'screen'}
};
// Fit a result into w x h: returns {k, ox, oy, base, crowd}
function fit(res, w, h, pad) {
  const b = res.bounds || [-1, -1, 1, 1], bw = Math.max(b[2] - b[0], .3), bh = Math.max(b[3] - b[1], .3);
  const k = Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bh, Math.min(w, h) * .85);
  const v = {k, ox: w / 2 - k * (b[0] + b[2]) / 2, oy: h / 2 + k * (b[1] + b[3]) / 2, base: Math.min(w, h)};
  v.crowd = crowding(res, v);
  // many painted shapes on top of each other would go black, so each gets thinner paint
  v.wash = Math.max(.14, Math.min(.62, .62 * Math.sqrt(12 / (1 + res.ops.filter(o => o.fill).length))));
  return v;
}
function trace(g, p, v, from, frac) {
  const n = p.length / 2, last = frac === undefined ? n - 1 : (n - 1) * frac;
  g.moveTo(v.ox + v.k * p[0], v.oy - v.k * p[1]);
  for (let i = 1; i <= Math.ceil(last); i++) {
    const t = Math.min(1, last - i + 1), a = 2 * (i - 1), b = 2 * i;
    g.lineTo(v.ox + v.k * (p[a] + (p[b] - p[a]) * t), v.oy - v.k * (p[a + 1] + (p[b + 1] - p[a + 1]) * t));
  }
}
// Line width: thicker for bigger marks, and thinner all over when the lines would otherwise blot.
function crowding(res, v) {
  if (res.len === undefined) {
    res.len = 0;
    for (const o of res.ops) if (o.pts) { const p = o.pts; for (let i = 2; i < p.length; i += 2) res.len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); }
  }
  const ink = res.len * v.k * v.base * .006;
  return Math.max(.22, Math.min(1, .5 * v.base * v.base / (ink + 1)));
}
function widthOf(o, v) {
  return Math.max(.5, v.crowd * Math.max(v.base * .0018, Math.min(v.base * .0085, o.sz * v.k * .045 + v.base * .0012)));
}
function paint(g, ops, from, to, v, pal, frac) {
  g.lineCap = g.lineJoin = 'round';
  for (let i = from; i < to; i++) {
    const o = ops[i], ink = pal.ink[o.col % pal.ink.length];
    g.beginPath();
    if (o.fill) {
      for (const p of o.fill) trace(g, p, v);
      g.globalCompositeOperation = pal.mix; g.globalAlpha = v.wash; g.fillStyle = ink; g.fill('nonzero');
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      continue;
    }
    const f = i === to - 1 ? frac : undefined;
    trace(g, o.pts, v, 0, f); if (o.more && f === undefined) trace(g, o.more, v);
    g.strokeStyle = ink; g.lineWidth = widthOf(o, v);
    if (o.ghost) { g.setLineDash([g.lineWidth, g.lineWidth * 3]); g.globalAlpha = .7; }
    g.stroke();
    if (o.ghost) { g.setLineDash([]); g.globalAlpha = 1; }
  }
}
function picture(canvas, res, pal, pad) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  g.fillStyle = pal.paper; g.fillRect(0, 0, w, h);
  paint(g, res.ops, 0, res.ops.length, fit(res, w, h, pad === undefined ? w * .08 : pad), pal);
}
root.AnyWordDraw = {PAPERS, fit, trace, paint, picture};
})(window);
