// The cutting table: draw on a flat sheet, and the card beside it folds.
(function () {
'use strict';
const { Sheet, W, H, RES, GW, GH, HOLE, local, global, thin, q4, hinge, pages, cross, dot, add, mul } = Fold, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = i => document.getElementById(i);
const INK = ['#2a3142', '#cf4f38', '#e3a834', '#4d9a9e', '#6f9a4f'], K = 1 / W;
const SHAPES = { // outlines from -½ to ½ wide standing on the fold, and 1 high
  house: { w: .8, p: [[-.5, 0], [-.5, .6], [-.62, .6], [-.2, .87], [-.2, .97], [-.08, .97], [-.08, .94], [0, 1], [.62, .6], [.5, .6], [.5, 0]] },
  tree: { w: .75, p: [[-.09, 0], [-.09, .16], [-.5, .16], [-.24, .42], [-.4, .42], [-.17, .7], [-.28, .7], [0, 1], [.28, .7], [.17, .7], [.4, .42], [.24, .42], [.5, .16], [.09, .16], [.09, 0]] },
  heart: { w: 1, p: (() => { const p = [[-.11, 0]]; for (let k = 1; k < 40; k++) { const t = PI + k / 40 * 2 * PI, x = 16 * Math.sin(t) ** 3 / 32, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 17) / 29.2; if (y > .1) p.push([x, y]); } return p.concat([[.11, 0]]); })() },
  person: { w: .5, p: [[-.5, 0], [-.3, .5], [-.62, .82], [-.5, .9], [-.2, .66], [-.1, .68], [-.24, .8], [-.2, .94], [0, 1], [.2, .94], [.24, .8], [.1, .68], [.2, .66], [.5, .9], [.62, .82], [.3, .5], [.5, 0]] },
  cat: { w: .75, p: [[-.4, 0], [-.42, .3], [-.24, .56], [-.32, .7], [-.3, .98], [-.16, .87], [.04, .87], [.18, .98], [.2, .7], [.12, .56], [.3, .3], [.32, .12], [.44, .14], [.48, .42], [.6, .42], [.6, .1], [.5, 0]] }
};

class Bench {
  constructor(o) {
    this.o = o; this.flat = $('flat'); this.g = this.flat.getContext('2d'); this.ops = []; this.redoList = []; this.turn = true; this.tool = 'box'; this.shape = 'free'; this.color = 0; this.words = '';
    this.th = 105; this.goal = 105; this.anim = null; this.yaw = -.35; this.stroke = null; this.sheet = new Sheet();
    try { this.P = new Paper($('card3'), o.gl); } catch (e) { this.P = null; $('noGl2').hidden = false; }
    this.tint = document.createElement('canvas'); this.tint.width = GW / 2; this.tint.height = GH / 2;
    this.inkC = document.createElement('canvas'); this.inkC.width = GW; this.inkC.height = GH; this.cov = document.createElement('canvas'); this.cov.width = 1024; this.cov.height = 724;
    this.bind(); this.rebuild(); this.cover();
  }
  say(t, warn) { const e = $('verdict'); e.textContent = t; e.classList.toggle('warn', !!warn); }
  rebuild(msg) {
    const S = this.sheet; S.reset(); for (const o of this.ops) S.apply(o); if (this.ops.length) S.shake();
    // which folds are ridges? (seen from the front, with the card half open)
    const P = pages(Fold.spine(PI * .75, PI * .25)), T = S.place(P.L, P.R); for (const F of S.folds) { const L = T[F.L], R = T[F.R]; F.valley = dot(add(mul(R.X, F.n[0]), mul(R.Y, F.n[1])), cross(L.X, L.Y)) > 0; }
    this.lines = S.lines(); const w = GW / 2, h = GH / 2, g = this.tint.getContext('2d'), im = g.createImageData(w, h), tone = [[255, 252, 244], [255, 252, 244], [250, 228, 200], [214, 233, 229], [246, 214, 203], [226, 234, 204], [232, 220, 236]];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = S.grid[(GH - 1 - j * 2) * GW + i * 2], k = (j * w + i) * 4; const hole = v === HOLE, c = v < 2 ? tone[0] : tone[2 + (v - 2) % 5]; im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = hole ? 0 : 255; }
    g.putImageData(im, 0, 0);
    const c = this.inkC.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f7ecd6'; c.fillRect(0, 0, GW, GH); c.globalCompositeOperation = 'multiply'; c.drawImage(this.tint, 0, 0, GW, GH); c.globalCompositeOperation = 'source-over'; // each bent piece keeps the tint it has on the flat sheet c.setTransform(RES, 0, 0, -RES, W * RES, H / 2 * RES); this.inks(c);
    if (this.P) { this.mask = this.P.mask(S.grid, GW, GH, this.mask); this.ink = this.P.texture(this.inkC, [-W, W, -H / 2, H / 2], this.ink); }
    const out = S.sticksOut(), n = this.ops.filter(o => o.k !== 'ink').length; this.out = out;
    this.say((msg ? msg + ' ' : '') + (S.fell > 4 ? 'A loose bit fell out. Nothing was holding it. ' : '') + (!n ? 'Ottoline is waiting. Drag across the dashed fold to make your first step.' : out.mm ? `Ottoline says: ${Math.round(out.mm)} mm sticks out ${out.side} when you shut it. It’ll get rained on. Leave it if you mean it.` : 'Ottoline says: folds flat, nothing sticks out.'), out.mm > 0);
    $('undo').disabled = !this.ops.length; $('redo').disabled = !this.redoList.length; $('print').disabled = $('svg').disabled = !n; this.paint(); this.dirty = true; this.keep();
  }
  keep() { try { localStorage.setItem('popup-card', Fold.pack(this.ops, this.turn, this.words)); } catch (e) { } }
  inks(c) { c.lineCap = c.lineJoin = 'round'; for (const o of this.ops) if (o.k === 'ink') { c.strokeStyle = INK[o.c] || INK[0]; c.lineWidth = o.w; c.beginPath(); o.pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (o.pts.length === 1) c.lineTo(o.pts[0][0] + .01, o.pts[0][1]); c.stroke(); } }
  cover() { const c = this.cov.getContext('2d'), w = this.cov.width, h = this.cov.height; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#c4513a'; c.fillRect(0, 0, w, h); c.translate(w * .75, h / 2); let bw = w / 2, bh = h; if (this.turn) { c.rotate(-PI / 2); [bw, bh] = [bh, bw]; } c.strokeStyle = '#f3d48a'; c.lineWidth = 5; c.strokeRect(-bw / 2 + 26, -bh / 2 + 26, bw - 52, bh - 52); c.fillStyle = '#f3d48a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const t = this.words.trim(); if (t) { let s = 84, L; const wrap = () => { c.font = `600 ${s}px Fraunces, Georgia, serif`; const out = []; let l = ''; for (const q of t.split(/\s+/)) { if (l && c.measureText(l + ' ' + q).width > bw - 110) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } return out.concat(l); }; while ((L = wrap()).length * s * 1.15 > bh - 120 || L.some(l => c.measureText(l).width > bw - 90)) if ((s -= 4) < 20) break; L.forEach((l, i) => c.fillText(l, 0, (i - (L.length - 1) / 2) * s * 1.15)); }
    else { c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); }
    if (this.P) this.covT = this.P.texture(this.cov, [-W, W, -H / 2, H / 2], this.covT); this.dirty = true; }
  // ---- flat sheet ----
  layout() { const c = this.flat; c.style.aspectRatio = this.turn ? `${H}/${2 * W}` : `${2 * W}/${H}`; const d = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(w * (this.turn ? 2 * W / H : H / 2 / W)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return w / (this.turn ? H : 2 * W); }
  toSheet(e) { const r = this.flat.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; return this.turn ? [v * 2 * W - W, u * H - H / 2] : [u * 2 * W - W, H / 2 - v * H]; }
  paint() {
    const k = this.layout(), g = this.g, c = this.flat; if (!c.width) return; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2f5c5e'; g.fillRect(0, 0, c.width, c.height);
    if (this.turn) g.setTransform(0, k, k, 0, H / 2 * k, W * k); else g.setTransform(k, 0, 0, -k, W * k, H / 2 * k); // sheet millimetres to screen
    g.save(); g.scale(1, -1); g.drawImage(this.tint, -W, -H / 2, 2 * W, H); g.restore(); g.save(); this.inks(g); g.restore(); g.lineCap = 'butt';
    const px = Math.max(1, c.width / c.clientWidth) / k, run = (L, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w * px; g.setLineDash(dash.map(v => v * px)); for (const p of L) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); } g.setLineDash([]); };
    run(this.lines.valley, '#25727c', 1.6, [7, 5]); run(this.lines.mountain, '#b8402b', 1.6, [10, 4, 2, 4]); run(this.lines.cut, '#1d2430', 2, []);
    const s = this.stroke; if (s && s.show) { run(s.show.map(v => v.pts), s.show[0].ok === false ? '#b8402b' : '#1d2430', 2.6, []); if (s.folds) run(s.folds, '#cf4f38', 1.8, [6, 5]); }
  }
  // the fold that a drag from p to q goes across, with p and q on the two sheets it joins
  across(p, q) { let best = null; this.sheet.folds.forEach((F, f) => { const a = local(F, p), b = local(F, q); if (a[0] * b[0] >= 0) return; const s = a[1] + (b[1] - a[1]) * a[0] / (a[0] - b[0]); if (s < F.s0 || s > F.s1) return; const lp = this.sheet.label(...p), lq = this.sheet.label(...q), fits = a[0] < 0 ? (lp === F.L) + (lq === F.R) : (lp === F.R) + (lq === F.L), x = { f, F, a, b, fits }; if (!best || fits > best.fits) best = x; }); return best && best.fits === 2 ? best : null; }
  plan(final) { // turn the stroke so far into a cut, or say why not
    const s = this.stroke, p = s.pts[0], q = s.pts[s.pts.length - 1]; let no = '';
    if (this.tool === 'ink') return { op: { k: 'ink', c: this.color, w: 1.25, pts: thin(s.pts, .3).map(v => v.map(q4)) }, show: [{ pts: s.pts }] };
    if (this.tool === 'win') { const pts = thin(s.pts, .35).map(v => v.map(q4)), area = Math.abs(pts.reduce((m, a, i) => { const b = pts[(i + 1) % pts.length]; return m + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2; return { op: area > 12 ? { k: 'win', pts } : null, no: 'Draw round the piece you want to cut out.', show: [{ pts: [...s.pts, p] }] }; }
    if (this.tool === 'flag') {
      let best = null, st = SHAPES[this.shape];
      this.sheet.folds.forEach((F, f) => { const a = local(F, p), b = local(F, q); if (Math.abs(a[0]) > 9 || a[1] < F.s0 - 3 || a[1] > F.s1 + 3) return; if (!st && Math.abs(b[0]) > 9 && final) return; const m = s.pts.reduce((x, v) => { const n = local(F, v)[0]; return Math.abs(n) > Math.abs(x) ? n : x; }, 0), side = m < 0 ? -1 : 1, d = Math.abs(a[0]) + (st ? 0 : final ? Math.abs(b[0]) : 0) + (F.valley ? 6 : 0); const on = this.sheet.label(...global(F, side * 2.5, clamp(a[1], F.s0 + 1, F.s1 - 1))); if (on !== (side < 0 ? F.L : F.R)) return; if (!best || d < best.d) best = { d, f, F, a, b, m, side }; });
      if (!best) return { no: 'Start on a fold and come back to the same fold.', show: [{ pts: s.pts, ok: false }] };
      const { F, side, a, b } = best; let L;
      if (st) { const h = Math.abs(local(F, q)[0]); if (h < 6) return { no: 'Drag further away from the fold to make it taller.', show: [] }; const right = this.turn ? 1 : side; L = st.p.map(([x, y]) => [side * y * h, a[1] + x * h * st.w * (right || 1)]); }
      else { L = thin(s.pts, .35).map(v => local(F, v)).map(([n, t]) => [side * Math.max(0, n * side), t]); L[0][0] = 0; if (final) L[L.length - 1][0] = 0; }
      const pts = L.map(v => global(F, v[0], clamp(v[1], F.s0, F.s1)).map(q4)), foot = Math.abs(L[0][1] - L[L.length - 1][1]);
      no = F.valley ? 'On this fold it would poke out behind the card. Make a step first and stand it on the ridge, the red fold.' : foot < 3 && final ? 'It needs a foot: end a little further along the fold.' : '';
      return { op: no ? null : { k: 'flag', f: best.f, side, pts }, no, show: [{ pts, ok: !no }] };
    }
    const x = this.across(p, q); if (!x) return { no: this.tool === 'box' ? 'Drag from the paper on one side of a fold to the paper on the other side.' : 'Draw one line that crosses a fold.', show: [{ pts: this.tool === 'box' ? [p, [p[0], q[1]], q, [q[0], p[1]], p] : s.pts, ok: false }] };
    const { F, f, a, b } = x;
    if (this.tool === 'box') {
      let A = Math.abs(a[0] < 0 ? a[0] : b[0]), B = Math.abs(a[0] < 0 ? b[0] : a[0]); const g = v => Math.round(v / 2.5) * 2.5; A = Math.max(4, g(A)); B = Math.max(4, g(B)); let s0 = clamp(g(Math.min(a[1], b[1])), F.s0, F.s1), s1 = clamp(g(Math.max(a[1], b[1])), F.s0, F.s1); [s0, s1] = [q4(s0), q4(s1)];
      if (s1 - s0 < 4) return { no: 'Make it a bit wider.', show: [] }; const P = [global(F, -A, s0), global(F, B, s0), global(F, B, s1), global(F, -A, s1)];
      no = this.sheet.blocked(P, F); return { op: no ? null : { k: 'box', f, s0, s1, a: A, b: B }, no, show: [{ pts: [P[0], P[1]], ok: !no }, { pts: [P[3], P[2]], ok: !no }], folds: [[P[0], P[3]], [P[1], P[2]], [global(F, B - A, s0), global(F, B - A, s1)]] };
    }
    // a mouth: even out the two ends, so that both lips fold flat
    const w = Math.max(5, (Math.abs(a[0]) + Math.abs(b[0])) / 2), sm = (a[1] + b[1]) / 2, raw = thin(s.pts, .35).map(v => local(F, v)); if (raw[0][0] > 0) raw.reverse(); const l = raw[0], r = raw[raw.length - 1];
    const pts = raw.map(([n, t]) => { const k = clamp((n - l[0]) / (r[0] - l[0]), 0, 1); return global(F, n < 0 ? n * w / -l[0] : n * w / r[0], t - (l[1] + (r[1] - l[1]) * k) + sm).map(q4); });
    pts[0] = global(F, -w, sm).map(q4); pts[pts.length - 1] = global(F, w, sm).map(q4); const room = v => v < 8 ? 0 : q4(Math.min(w * 1.05, v)), hi = room(F.s1 - sm - 2), lo = room(sm - F.s0 - 2), V = [global(F, 0, sm + hi), global(F, 0, sm - lo)];
    for (const [v, k] of [[V[0], hi], [V[1], lo]]) if (k && !no) no = this.sheet.blocked([v, ...pts], F); if (!hi && !lo) no = 'There is no room for lips here.';
    return { op: no ? null : { k: 'lips', f, lo, hi, pts }, no, show: [{ pts, ok: !no }], folds: [hi && [pts[0], V[0], pts[pts.length - 1]], lo && [pts[0], V[1], pts[pts.length - 1]]].filter(Boolean) };
  }
  bind() {
    const c = this.flat, up = (e, cancel) => { const s = this.stroke; if (!s || e.pointerId !== s.id) return; this.stroke = null; let d = 0; for (const p of s.pts) d = Math.max(d, Math.hypot(p[0] - s.pts[0][0], p[1] - s.pts[0][1])); if (cancel || (d < 3 && this.tool !== 'ink')) { this.paint(); return; } this.stroke = s; const r = this.plan(true); this.stroke = null; if (r.op) { this.ops.push(r.op); this.redoList = []; this.rebuild(); if (r.op.k !== 'ink') this.pop(); } else { this.say(r.no, true); this.paint(); } };
    c.addEventListener('pointerdown', e => { if (e.button || this.stroke) return; c.setPointerCapture(e.pointerId); this.stroke = { id: e.pointerId, pts: [this.toSheet(e)] }; e.preventDefault(); });
    c.addEventListener('pointermove', e => { const s = this.stroke; if (!s || e.pointerId !== s.id) return; for (const v of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = this.toSheet(v), l = s.pts[s.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .5 && s.pts.length < 1500) s.pts.push([clamp(p[0], -W, W), clamp(p[1], -H / 2, H / 2)]); } if (s.pts.length > 1) Object.assign(s, { folds: null }, this.plan(false)); this.paint(); });
    c.addEventListener('pointerup', e => up(e)); c.addEventListener('pointercancel', e => up(e, true));
    const v = $('card3'); let grab = null; v.addEventListener('pointerdown', e => { grab = [e.clientX, this.yaw]; v.setPointerCapture(e.pointerId); }); v.addEventListener('pointermove', e => { if (grab) { this.yaw = clamp(grab[1] + (e.clientX - grab[0]) / 160, -2.6, 2.6); this.dirty = true; } }); for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, () => grab = null);
    $('open').addEventListener('input', () => { this.anim = null; this.th = +$('open').value; this.shown(); this.dirty = true; });
  }
  shown() { $('open').value = Math.round(this.th); $('openV').textContent = Math.round(this.th) + '°'; }
  pop() { if (this.o.still) { this.th = 105; this.shown(); this.dirty = true; return; } this.anim = { t: 0, keys: [[0, this.th], [.35, 176], [.45, 176], [1.5, this.turn ? 100 : 112]] }; }
  play(to, secs) { if (this.o.still) { this.th = to; this.shown(); this.dirty = true; return; } this.anim = { t: 0, keys: [[0, this.th], [secs, to]] }; }
  tick(dt) { if (this.anim) { const a = this.anim, K = a.keys; a.t += dt; let i = 0; while (i < K.length - 2 && a.t > K[i + 1][0]) i++; const u = clamp((a.t - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1); this.th = K[i][1] + (K[i + 1][1] - K[i][1]) * u * u * (3 - 2 * u); if (a.t > K[K.length - 1][0]) this.anim = null; this.shown(); this.dirty = true; } if (this.dirty) { this.dirty = false; this.draw(); } }
  // ---- folded card ----
  draw() {
    const P = this.P; if (!P || !P.cv.clientWidth) return; P.size(); const th = Math.max(1.2, this.th) * PI / 180; let h, tilt = 0;
    if (this.turn) h = hinge([0, .45, .012], [1, 0, 0], [0, -Math.cos(th), Math.sin(th)], [0, -1, 0]);
    else { const u = clamp(1 - this.th / 100, 0, 1), psi = PI / 2 * u * u * (3 - 2 * u), a = psi - th / 2, b = psi + th / 2; h = hinge([-.5 * u, .1, H * K / 2 + .003], [0, 0, 1], [Math.sin(a), -Math.cos(a), 0], [Math.sin(b), -Math.cos(b), 0]); }
    const G = pages(h), sc = T => ({ o: T.o, X: mul(T.X, K), Y: mul(T.Y, K) }), T = this.sheet.place(sc(G.L), sc(G.R)), rect = [-W, W, -H / 2, H / 2], items = T.map((t, id) => ({ T: t, r: rect, mask: this.mask, id, front: this.ink, back: id < 2 ? this.covT : null, backTint: [.93, .89, .81], ao: id < 2 ? .3 * (1 - th / PI) : 0 }));
    items.push({ T: { o: [0, 0, -.002], X: [1, 0, 0], Y: [0, 1, 0] }, r: [-9, 9, -9, 9], color: [.24, .42, .42], fog: 4.5, noShadow: true });
    const asp = P.cv.width / P.cv.height, fov = 26 * PI / 180, open = clamp(this.th / 90, 0, 1), over = clamp((this.th - 100) / 80, 0, 1), at = this.turn ? [0, .02 + over * .3, .05 + .32 * open * (1 - over)] : [0, 0, .62], w = this.turn ? 2.05 : 1.5 + over * .8, hh = this.turn ? 1.85 : 1.9, d = Math.max(w / asp, hh) / 2 / Math.tan(fov / 2) + .3, el = (this.turn ? 62 - 32 * open * (1 - over * .6) : 16) * PI / 180, y = this.yaw * (this.turn ? 1 : open * .8 + .2);
    P.draw(items, { at, eye: [at[0] + d * Math.sin(y) * Math.cos(el), at[1] - d * Math.cos(y) * Math.cos(el), at[2] + d * Math.sin(el)], fov, mid: [0, 0, .5], span: 1.7, light: this.turn ? [-.6, -.75, 1] : [-.75, -.8, .8] });
  }
  load(ops, turn, words, msg) { this.ops = ops; this.redoList = []; this.turn = turn; if (words !== undefined) { this.words = words; $('words').value = words; } this.anim = null; this.rebuild(msg); this.cover(); }
  // ---- on real paper ----
  svg() {
    const f = v => (Math.round(v * 100) / 100).toString(), path = (L, a) => L.length ? `<path d="${L.map(p => p.map((q, i) => (i ? 'L' : 'M') + f(q[0] + W) + ' ' + f(H / 2 - q[1])).join('')).join('')}" fill="none" ${a}/>` : '';
    const ink = this.ops.filter(o => o.k === 'ink').map(o => path([o.pts.length > 1 ? o.pts : [o.pts[0], [o.pts[0][0] + .01, o.pts[0][1]]]], `stroke="${INK[o.c] || INK[0]}" stroke-width="${o.w}" stroke-linecap="round" stroke-linejoin="round"`)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><rect x=".1" y=".1" width="296.8" height="209.8" fill="none" stroke="#999" stroke-width=".2"/>${ink}${path(this.lines.cut, 'stroke="#000" stroke-width=".4"')}${path(this.lines.valley, 'stroke="#1b6a75" stroke-width=".3" stroke-dasharray="3 2"')}${path(this.lines.mountain, 'stroke="#c0392b" stroke-width=".3" stroke-dasharray="4 1.5 .7 1.5"')}<g font-family="sans-serif" font-size="3" fill="#555"><path d="M7 200h9" stroke="#000" stroke-width=".4"/><text x="18" y="201">cut</text><path d="M28 200h9" stroke="#1b6a75" stroke-width=".3" stroke-dasharray="3 2"/><text x="39" y="201">fold, valley</text><path d="M62 200h9" stroke="#c0392b" stroke-width=".3" stroke-dasharray="4 1.5 .7 1.5"/><text x="73" y="201">fold, ridge</text></g></svg>`;
  }
}
// ---- things to start from ----
const EX = {
  stairs() { const ops = [], gen = (f, s0, s1, a, n) => { const id = [1 + 3 * ops.length, 3 + 3 * ops.length]; ops.push({ k: 'box', f, s0, s1, a, b: a }); if (n) for (const k of id) { const q = (s1 - s0) / 4; gen(k, s0 + q, s1 - q, a / 2, n - 1); } }; gen(0, -78, 78, 72, 3); return { ops, turn: true }; },
  street() { const ops = [], F = (n, s0, s1, a, b) => { const r = 3 * ops.filter(o => o.k === 'box').length + 2; ops.push({ k: 'box', f: 0, s0, s1, a, b }); return r; };
    const ridge = (a, b, s, h) => [b - a - h, s], put = (r, a, b, kind, s, h) => ops.push({ k: 'flag', f: r, side: -1, pts: SHAPES[kind].p.map(([x, y]) => ridge(a, b, s + x * h * SHAPES[kind].w, y * h).map(q4)) }), win = (a, b, s, h, w, t) => ops.push({ k: 'win', pts: [ridge(a, b, s, h), ridge(a, b, s + w, h), ridge(a, b, s + w, h + t), ridge(a, b, s, h + t)].map(p => p.map(q4)) });
    let r = F(0, -95, -40, 20, 70); put(r, 20, 70, 'house', -68, 58); win(20, 70, -82, 12, 8, 10); win(20, 70, -64, 12, 8, 10); win(20, 70, -73, 30, 10, 7);
    r = F(0, -35, 35, 42.5, 62.5); put(r, 42.5, 62.5, 'tree', -20, 40); put(r, 42.5, 62.5, 'person', 2, 26); put(r, 42.5, 62.5, 'cat', 22, 18);
    r = F(0, 40, 95, 32.5, 57.5); put(r, 32.5, 57.5, 'house', 67, 56); win(32.5, 57.5, 52, 11, 8, 10); win(32.5, 57.5, 72, 11, 8, 10); win(32.5, 57.5, 61, 29, 10, 7); return { ops, turn: true }; },
  mouth() { const pts = [], n = 10; for (let k = 0; k <= n; k++) { const x = -60 + 120 * k / n; pts.push([x, k === 0 || k === n ? -30 : -30 + (k % 2 ? 7 : -7)]); } const ink = (c, w, p) => ({ k: 'ink', c, w, pts: p.map(v => v.map(q4)) }), ring = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.cos(i * PI / 12), y + r * Math.sin(i * PI / 12)]);
    return { ops: [{ k: 'lips', f: 0, lo: 50, hi: 50, pts }, { k: 'lips', f: 0, lo: 0, hi: 24, pts: [[-13, 33], [13, 33]] }, ink(0, 2, ring(-45, 58, 17)), ink(0, 2, ring(45, 58, 17)), ink(0, 7, ring(-41, 56, 3.5)), ink(0, 7, ring(41, 56, 3.5)), ink(1, 4, [[-72, 82], [-50, 90], [-28, 84]]), ink(1, 4, [[72, 82], [50, 90], [28, 84]])], turn: false }; },
  year() { const a = 15, b = 85, ops = [{ k: 'box', f: 0, s0: -92.5, s1: 92.5, a, b }], P = (s, h) => [b - a - h * .8, s], D = { 2: [[0, 0], [0, 36], [24, 36], [24, 48], [0, 48], [0, 60], [36, 60], [36, 24], [12, 24], [12, 12], [36, 12], [36, 0]], 0: [[0, 0], [0, 60], [36, 60], [36, 0]], 7: [[20, 0], [24, 48], [0, 48], [0, 60], [36, 60], [36, 50], [32, 0]] };
    [2, 0, 2, 7].forEach((d, i) => { const s = -86 + i * 45.5; ops.push({ k: 'flag', f: 2, side: -1, pts: D[d].map(([x, h]) => P(s + x, h).map(q4)) }); if (!d) ops.push({ k: 'win', pts: [[12, 12], [24, 12], [24, 48], [12, 48]].map(([x, h]) => P(s + x, h).map(q4)) }); });
    for (const [x, y, r, c] of [[-115, -55, 22, 1], [-122, 20, 17, 2], [-100, 70, 19, 3], [-70, -8, 10, 1]]) for (let k = 0; k < 12; k++) { const u = k * PI / 6, q = t => [x + Math.cos(u) * r * t, y + Math.sin(u) * r * t].map(q4); ops.push({ k: 'ink', c, w: 1.5, pts: [q(.35), q(1)] }); }
    return { ops, turn: true }; },
  blank: () => ({ ops: [], turn: true })
};
window.Bench = Bench; window.Bench.EX = EX; window.Bench.SHAPES = SHAPES; window.Bench.INK = INK;
})();
