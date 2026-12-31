// Drawing: songs as brush strokes, and the wood at first light.
(() => {
const Song = globalThis.Song, Wood = globalThis.Wood, V = globalThis.View = {};
V.col = (h, l = .76, c = .145, a = 1) => `oklch(${l} ${c} ${(((h + 78) % 360) + 360) % 360} / ${a})`;
// one song inside a box; time runs right, pitch runs up; upto = seconds already sung
V.song = (g, s, x, y, w, h, color, {upto = 1e9, secs = 3, thick = 1} = {}) => { g.save(); g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = 'round'; const k = w / secs, base = Math.max(1.6, h * .058) * thick, Y = p => y + h * (.93 - .86 * p);
  for (const q of Song.strokes(s)) { if (q.t > upto) break; const n = Math.max(5, Math.ceil(q.d * k / 2.5)), end = Math.min(1, (upto - q.t) / q.d); let px, py;
    for (let i = 0; i <= n; i++) { const u = i / n; if (u > end) break; const f = u * 7, j = Math.min(6, f | 0), r = f - j, p = q.c[j] + (q.c[j + 1] - q.c[j]) * r, X = x + (q.t + u * q.d) * k, YY = Y(p) + (q.b > .06 ? (i % 2 ? 1 : -1) * q.b * h * .075 : 0);
      if (i) { g.lineWidth = base * (.55 + .75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** .6); g.beginPath(); g.moveTo(px, py); g.lineTo(X, YY); g.stroke(); } px = X; py = YY; } }
  g.restore(); };
V.fit = c => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return {g, w: r.width, h: r.height, d}; };

// ---- the wood
const P = Wood.places, R0 = Song.rng('look'), shape = P.map(() => ({blobs: Array.from({length: 7}, (_, i) => ({a: i / 7 * 6.283 + R0() * .7, r: .42 + R0() * .2, o: .5 + R0() * .16})), s: .88 + R0() * .3, lean: R0() - .5, flip: R0() < .5 ? -1 : 1}));
const bushes = (() => { const R = Song.rng('bush'), out = []; for (let i = 0; i < 900 && out.length < 230; i++) { const x = R() * 1.5, y = R(); if (Wood.land(x, y) < 0 || Wood.land(x - .02, y) < 0 || Wood.land(x + .02, y) < 0) continue; if (P.some(p => Math.hypot(p.x - x, p.y - y) < .036)) continue; out.push({x, y, s: .3 + R() * .32, t: R()}); } return out.sort((a, b) => a.y - b.y); })();
V.shown = P.map(() => ({a: 0, h: 0}));
let ground = null, gk = '';
V.xy = (p, w, h) => [p.x / Wood.ASPECT * w, (.055 + p.y * .93) * h];
V.size = (w, h) => Math.sqrt(w * h / P.length) * .4;
const paintGround = (w, h, d) => { const c = document.createElement('canvas'); c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const R = Song.rng('ground');
  const G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#3d6664'); G.addColorStop(.5, '#2b514f'); G.addColorStop(1, '#1e3f40'); g.fillStyle = G; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { g.fillStyle = R() < .5 ? '#ffffff09' : '#00000014'; const x = R() * w, y = R() * h; g.beginPath(); g.ellipse(x, y, 3 + R() * 16, 1 + R() * 4, 0, 0, 7); g.fill(); }
  const X = x => x / Wood.ASPECT * w, Y = y => (.055 + y * .93) * h, edge = (fn, a, b) => { const o = []; for (let i = 0; i <= 80; i++) { const y = a + (b - a) * i / 80; o.push([X(fn(y)), Y(y)]); } return o; }, H = Wood.HALF, poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); };
  const river = [...edge(y => Wood.arms(y)[0] - H, -.08, 1.06), ...edge(y => Wood.arms(y)[1] + H, -.08, 1.06).reverse()], isle = f => [...edge(y => Wood.arms(y)[0] + H * f, .117, .904), ...edge(y => Wood.arms(y)[1] - H * f, .117, .904).reverse()];
  poly(river); g.strokeStyle = '#16302f'; g.lineWidth = Math.max(3, h * .012); g.lineJoin = 'round'; g.stroke(); const S = g.createLinearGradient(0, 0, 0, h); S.addColorStop(0, '#ffe0c2'); S.addColorStop(.3, '#f0c9bf'); S.addColorStop(.65, '#b9c4d2'); S.addColorStop(1, '#8fb0bd'); g.fillStyle = S; g.fill();
  g.save(); g.clip(); for (let i = 0; i < 130; i++) { const y = R() * h, x = w * (.36 + R() * .42); g.strokeStyle = R() < .6 ? '#ffffff55' : '#5b7f8c40'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + R() * 20, y); g.stroke(); } g.restore();
  // the island: only where the arms are far enough apart
  const wide = [...Array(200)].map((_, i) => i / 200).filter(y => { const [l, r] = Wood.arms(y); return r - l > 2 * H + .008; }), a = wide[0], b = wide.at(-1), I = [...edge(y => Wood.arms(y)[0] + H, a, b), ...edge(y => Wood.arms(y)[1] - H, a, b).reverse()];
  poly(I); g.strokeStyle = '#16302f'; g.stroke(); g.fillStyle = G; g.fill();
  const u = V.size(w, h); for (const b of bushes) { const [x, y] = V.xy(b, w, h), r = u * b.s; g.fillStyle = '#0c232455'; g.beginPath(); g.ellipse(x, y + r * .2, r * 1.05, r * .4, 0, 0, 7); g.fill(); g.fillStyle = ['#2f5a53', '#28504c', '#376359'][b.t * 3 | 0]; g.beginPath(); g.arc(x - r * .4, y - r * .3, r * .55, 0, 7); g.arc(x + r * .4, y - r * .3, r * .5, 0, 7); g.arc(x, y - r * .7, r * .6, 0, 7); g.fill(); }
  return c; };
V.wood = (c, w0, st, now) => { const {g, w, h, d} = V.fit(c); if (!w) return false; const key = w + 'x' + h + 'x' + d; if (key !== gk) { ground = paintGround(w, h, d); gk = key; } g.drawImage(ground, 0, 0, w, h);
  const u = V.size(w, h); let moving = false;
  // who heard whom, this spring
  if (st.lines > 0) { g.lineCap = 'round'; for (const b of w0.last) { if (!b.tutor || b.tutor.you || b.tutor.silent || w0.birds[b.at] !== b) continue; const [x0, y0] = V.xy(P[b.tutor.at], w, h), [x1, y1] = V.xy(P[b.at], w, h); g.strokeStyle = V.col(b.tutor.hue, .9, .08, .75 * st.lines); g.lineWidth = 1.6; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(x0, y0 - u * .8); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - u * 1.8, x1, y1 - u * .8); g.stroke(); } g.setLineDash([]); }
  if (st.sel != null) { const [x, y] = V.xy(P[st.sel], w, h); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y + u * .1, u * 1.15, u * .5, 0, 0, 7); g.stroke(); }
  P.forEach((p, i) => { const b = w0.birds[i], s = V.shown[i], q = shape[i], [x, y] = V.xy(p, w, h), r = u * q.s; const ta = b ? 1 : 0; if (b && s.a < .02) s.h = b.hue; if (Math.abs(ta - s.a) > .01 || (b && Math.abs(b.hue - s.h) > .5)) { s.a += (ta - s.a) * .16; if (b) s.h += (b.hue - s.h) * .16; moving = true; } else { s.a = ta; if (b) s.h = b.hue; }
    g.fillStyle = '#0a1f2088'; g.beginPath(); g.ellipse(x + r * .12, y + r * .1, r * 1.02, r * .38, 0, 0, 7); g.fill();
    g.strokeStyle = '#2a2320'; g.lineWidth = r * .2; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, y + r * .12); g.lineTo(x + q.lean * r * .1, y - r * .6); g.stroke();
    const cx = x + q.lean * r * .12, cy = y - r * 1.02, L = [.5, .63, .76], C = [.1, .125, .13], base = ['#23474a', '#2f5a57', '#3c6b64'];
    for (let k = 0; k < 3; k++) { const f = [1, .82, .52][k], ox = -k * r * .1, oy = -k * r * .13, draw = () => { g.beginPath(); for (const m of q.blobs) { const bx = cx + ox + Math.cos(m.a) * m.o * r * f, by = cy + oy + Math.sin(m.a) * m.o * r * f * .86; g.moveTo(bx + m.r * r * f, by); g.arc(bx, by, m.r * r * f, 0, 7); } g.moveTo(cx + ox + r * .6 * f, cy + oy); g.arc(cx + ox, cy + oy, r * .6 * f, 0, 7); g.fill('nonzero'); }; g.fillStyle = base[k]; draw(); if (s.a > .01) { g.fillStyle = V.col(s.h, L[k], C[k], s.a); draw(); } }
    if (s.a > .3 && b) { const sing = st.singing.find(z => z.at === i), t = sing ? (now - sing.t0) / 1000 : 0, hop = sing && !st.calm ? Math.abs(Math.sin(t * 16)) * r * .06 : 0, bx = cx, by = cy - r * .98 - hop, z = Math.max(4.4, r * .34), f = q.flip; g.save(); g.translate(bx, by); g.scale(f, 1); g.fillStyle = '#132b2c'; // a small bird, facing left or right
      g.beginPath(); g.ellipse(0, 0, z * .82, z * .56, -.45, 0, 7); g.fill(); g.beginPath(); g.moveTo(-z * .4, z * .1); g.lineTo(-z * 1.65, z * .72); g.lineTo(-z * 1.3, z * .95); g.lineTo(-z * .1, z * .5); g.fill(); g.beginPath(); g.arc(z * .55, -z * .52, z * .42, 0, 7); g.fill(); const o = sing ? .3 : .08; g.beginPath(); g.moveTo(z * .85, -z * .75); g.lineTo(z * 1.45, -z * (.62 + o)); g.lineTo(z * .95, -z * .52); g.lineTo(z * 1.4, -z * (.48 - o)); g.lineTo(z * .85, -z * .32); g.fill(); g.fillStyle = V.col(s.h, .93, .08); g.beginPath(); g.ellipse(z * .22, z * .12, z * .42, z * .34, -.5, 0, 7); g.fill(); g.restore(); } });
  // songs in the air
  for (const s of st.singing) { const t = (now - s.t0) / 1000, len = Song.length(s.song), after = Math.max(0, t - len), [x, y] = V.xy(P[s.at], w, h), gw = Math.max(92, w * .17), gh = gw * .42; const X = Math.max(4, Math.min(w - gw - 4, x - gw * len / 6)), Y = Math.max(2, y - u * 2.7 - gh) - after * 13, al = Math.max(0, 1 - after / 1.1) * (s.dim ? .72 : 1); g.globalAlpha = al; V.song(g, s.song, X, Y + .5, gw, gh, '#0b2021', {upto: t, thick: 2.3}); V.song(g, s.song, X, Y, gw, gh, V.col(s.hue, .93, .09), {upto: t}); g.globalAlpha = 1; moving = true; }
  return moving; };
V.hit = (c, ev) => { const r = c.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, u = V.size(r.width, r.height); let best = null, bd = 1e9; P.forEach((p, i) => { const [a, b] = V.xy(p, r.width, r.height), d = Math.hypot(a - x, (b - u - y) * .9); if (d < bd) { bd = d; best = i; } }); return bd < u * 2.6 ? best : null; };

// ---- every bird of every year, one dot each
V.rows = [0, 1, 2].map(l => P.filter(p => p.land === l).sort((a, b) => a.y - b.y).map(p => p.i));
V.strip = (c, w0, look) => { const {g, w, h} = V.fit(c), n = w0.hist.length, span = Math.max(100, n), cw = w / span, gap = 7, rh = (h - gap * 2) / P.length; g.clearRect(0, 0, w, h); let y = 0;
  V.rows.forEach((rows, l) => { g.fillStyle = '#1d3c3d'; g.fillRect(0, y, w, rows.length * rh); for (let t = 0; t < n; t++) rows.forEach((i, k) => { const u = w0.hist[t].hues[i]; if (u != null) { g.fillStyle = V.col(u); g.fillRect(t * cw, y + k * rh, cw + .6, rh + .6); } }); y += rows.length * rh + gap; });
  if (look != null) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(look * cw - 1.5, 1, cw + 3, h - 2); } return span; };
})();
