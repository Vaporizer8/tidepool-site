// Draws crossings of yarn. Each crossing is a small lit picture: the thread on top as a rounded, twisted cylinder
// that dips where it is about to go under, and the thread below showing dark in the corners.
(function (root) {
  'use strict';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const cache = new Map();
  const L = [-0.42, -0.55, 0.72]; // light from the upper left
  // height and slope of a yarn at u (0..1 along) and v (-.5...5 across); a, b: does it stay up at each end?
  function shade(u, v, a, b, warp) {
    const e0 = a ? 1 : Math.sin(Math.min(1, u * 2.4 + 0.12) * Math.PI / 2), e1 = b ? 1 : Math.sin(Math.min(1, (1 - u) * 2.4 + 0.12) * Math.PI / 2);
    const lift = Math.min(e0, e1), w = 0.36 + 0.13 * lift;
    const q = v / w;
    if (Math.abs(q) >= 1) return -1;
    let su = 0;
    if (!a && u < 0.37) su = -(1 - u / 0.37); if (!b && u > 0.63) su = (1 - (1 - u) / 0.37);
    let nv = q * 0.85, nu = su * 0.75;
    let nx = warp ? nv : nu, ny = warp ? nu : nv; const nz = Math.sqrt(Math.max(0.12, 1 - nv * nv));
    const k = Math.hypot(nx, ny, nz); nx /= k; ny /= k;
    const d = Math.max(0, nx * L[0] + ny * L[1] + nz / k * L[2]);
    const twist = 0.055 * Math.sin(2 * Math.PI * (2 * u + 1.5 * v)) + 0.03 * Math.sin(2 * Math.PI * (5 * u + 3.1 * v));
    return (0.36 + 0.78 * d + twist) * (0.72 + 0.28 * lift) * (1 - 0.35 * q ** 6);
  }
  // top: 'w' warp, 'f' weft. a,b: stays on top before/after (warp: above/below; weft: left/right).
  // under: colour of the other thread, or null when it is in another layer (then the corners stay clear).
  function sprite(s, top, a, b, col, under) {
    const key = s + top + (a ? 1 : 0) + (b ? 1 : 0) + col + under;
    let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), im = g.createImageData(s, s), A = rgb(col), B = under && rgb(under), S = s < 10 ? 3 : 2, d = im.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      let r = 0, gg = 0, bb = 0, al = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const X = (x + (i + 0.5) / S) / s, Y = (y + (j + 0.5) / S) / s, warp = top === 'w';
        let t = shade(warp ? Y : X, (warp ? X : Y) - 0.5, a, b, warp), C = A;
        if (t < 0 && B) { t = shade(warp ? X : Y, (warp ? Y : X) - 0.5, 1, 1, !warp); C = B; if (t > 0) t *= 0.45; }
        if (t < 0) { if (B) al += 0.55; continue; } // the dark hole between threads
        r += C[0] * t; gg += C[1] * t; bb += C[2] * t; al++;
      }
      const o = (y * s + x) * 4, n = Math.max(al, 1e-6);
      d[o] = Math.min(255, r / n); d[o + 1] = Math.min(255, gg / n); d[o + 2] = Math.min(255, bb / n); d[o + 3] = 255 * al / (S * S);
    }
    g.putImageData(im, 0, 0);
    if (cache.size > 6000) cache.clear();
    cache.set(key, c); return c;
  }
  // One row of cloth. up(e, p): warp on top? p counts upward, so p+1 is the row above on screen.
  function row(g, y, s, n, p, up, warp, weft, x0) {
    for (let e = 0; e < n; e++) {
      const u = up(e, p), x = x0 + e * s;
      g.drawImage(u ? sprite(s, 'w', up(e, p + 1), up(e, p - 1), warp(e), weft(p))
        : sprite(s, 'f', !up(e - 1, p), !up(e + 1, p), weft(p), warp(e)), x, y);
    }
  }
  root.Yarn = { sprite, row, rgb };
})(this);
