// Fold it flat: the page. The maths is in fold.js; this file draws and listens.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const TAU = Math.PI * 2, RAD = Math.PI / 180;

  // ---------- theme and colours ----------
  const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
  const col = {};
  function css(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
  function readColours() { for (const k of ['ink', 'mute', 'line', 'card', 'desk', 'front', 'back', 'mount', 'vall', 'ok', 'bad', 'gold', 'bg']) col[k] = css('--' + k); }
  readColours();
  function redrawAll() { readColours(); drawCP(); drawFolded(); drawAbe(); drawDragon(); }
  $('theme').onclick = () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = root.dataset.theme || (dark ? 'dark' : 'light');
    root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    redrawAll();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawAll);
  function alpha(c, a) { return c.replace(/^rgb\(([^)]+)\)$/, `rgba($1,${a})`); }
  function dashFor(type, s) { return type === 'M' ? [14 * s, 5 * s, 3 * s, 5 * s] : [10 * s, 7 * s]; }
  function pointerPos(cv, e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
  }

  // =====================================================================
  // 1. One vertex
  // =====================================================================
  let dirs = [], mv = [], sel = 0, res = null, valid = null;
  const cp = $('cp'), cpx = cp.getContext('2d');
  const fo = $('folded'), fox = fo.getContext('2d');
  const C = 320, HALF = 284;
  // on a phone the sheets are shown at under half their drawn size: larger letters and handles
  const big = () => innerWidth < 640 ? 1.7 : 1;

  function fromSectors(start, th) { const d = [start]; for (let i = 0; i < th.length - 1; i++) d.push(d[i] + th[i]); return d.map(x => ((x % 360) + 360) % 360); }
  function normalise() {
    const pairs = dirs.map((d, i) => ({ d: ((Math.round(d) % 360) + 360) % 360, m: mv[i], s: i === sel }));
    pairs.sort((a, b) => a.d - b.d);
    dirs = pairs.map(p => p.d); mv = pairs.map(p => p.m); sel = Math.max(0, pairs.findIndex(p => p.s));
  }
  function randomParts(k, total, min) {
    for (;;) {
      const cuts = new Set();
      while (cuts.size < k - 1) cuts.add(1 + Math.floor(Math.random() * (total - 1)));
      const c = [0, ...[...cuts].sort((a, b) => a - b), total];
      const p = c.slice(1).map((v, i) => v - c[i]);
      if (p.every(x => x >= min)) return p;
    }
  }
  function nearestValid(target) {
    const list = Fold.countAssignments(Fold.sectors(dirs)).list;
    let best = null, bd = 1e9;
    for (const a of list) { let d = 0; a.forEach((c, i) => { if (c !== target[i]) d++; }); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  function preset(name) {
    let th, start = 0, m;
    if (name === 'kite') { th = [100, 60, 80, 120]; start = 25; m = 'VMVV'; }
    else if (name === 'square') { th = [90, 90, 90, 90]; start = 0; m = 'MVVV'; }
    else if (name === 'bomb') { th = [45, 90, 45, 45, 90, 45]; start = 0; m = 'MVVMVV'; }
    else if (name === 'six') { th = [40, 50, 60, 55, 80, 75]; start = 15; m = 'VMVVMV'; }
    else if (name === 'eight') { th = Array(8).fill(45); start = 0; m = 'MVMVVVMV'; }
    else if (name === 'broken') { th = [40, 55, 55, 55, 80, 75]; start = 15; m = 'VMVVMV'; }
    else {
      const k = [2, 3, 3, 4][Math.floor(Math.random() * 4)];
      const o = randomParts(k, 180, 14), e = randomParts(k, 180, 14);
      th = []; for (let i = 0; i < k; i++) th.push(o[i], e[i]);
      start = Math.floor(Math.random() * 360); m = '';
      for (let i = 0; i < 2 * k; i++) m += Math.random() < .5 ? 'M' : 'V';
    }
    dirs = fromSectors(start, th); mv = m.split(''); sel = 0;
    normalise();
    if (name !== 'broken' && !Fold.flatFoldable(Fold.sectors(dirs), mv).ok) { const v = nearestValid(mv); if (v) mv = v.slice(); }
    update();
  }

  function update() {
    const th = Fold.sectors(dirs);
    res = Fold.flatFoldable(th, mv);
    valid = Fold.kawasaki(th) && dirs.length <= 14 ? Fold.countAssignments(th) : null;
    // Kawasaki
    let odd = 0, even = 0; th.forEach((t, i) => { if (i % 2) odd += t; else even += t; });
    const kOK = Fold.kawasaki(th);
    setMark('kMark', kOK);
    $('kText').textContent = `Sectors ${th.map(t => Math.round(t) + '°').join(', ')}. Every other one: ${even}° and ${odd}°.`;
    // Maekawa
    const M = mv.filter(c => c === 'M').length, V = mv.length - M;
    setMark('mMark', Fold.maekawa(mv));
    $('mText').textContent = `${M} mountain${M === 1 ? '' : 's'}, ${V} valle${V === 1 ? 'y' : 'ys'}: a difference of ${Math.abs(M - V)}.`;
    // big-little-big, directly on the pattern as drawn
    const n = th.length, little = [];
    let blbOK = true;
    for (let i = 0; i < n; i++) {
      const a = th[(i + n - 1) % n], b = th[i], c = th[(i + 1) % n];
      if (b < a && b < c) { const same = mv[i] === mv[(i + 1) % n]; little.push(`${b}°${same ? ' ✗' : ''}`); if (same) blbOK = false; }
    }
    setMark('bMark', blbOK);
    $('bText').textContent = little.length ? `Little sectors: ${little.join(', ')}.` : 'No sector is smaller than both its neighbours.';
    // verdict
    const v = $('verdict'), vt = $('vText');
    v.textContent = res.ok ? 'Folds flat' : 'Won’t fold flat';
    v.className = 'verdict ' + (res.ok ? 'yes' : 'no');
    const S = Fold.alternatingSum(th);
    if (res.ok) vt.textContent = `All ${n} sectors stack without passing through each other. The top layer shows the ${topFace()} of the paper.`;
    else if (res.reason === 'kawasaki') vt.textContent = `Walking round the folded point, you’d come back ${Math.abs(S)}° short of where you started, so the paper can’t close up.`;
    else if (res.reason === 'maekawa') vt.textContent = `The angles are fine, but ${M} against ${V} can’t be: the counts must differ by exactly two.`;
    else if (res.reason === 'blb') vt.textContent = `The ${th[res.sector]}° sector is smaller than both neighbours, but both its creases are ${mv[res.creases[0]] === 'M' ? 'mountains' : 'valleys'}. Its big neighbours would collide.`;
    else if (res.reason === 'last') vt.textContent = `After pinching off ${res.steps.length} little sector${res.steps.length === 1 ? '' : 's'}, the last two creases disagree, so the final straight fold can’t happen.`;
    else vt.textContent = `After pinching off ${res.steps.length} little sector${res.steps.length === 1 ? '' : 's'}, a smaller sector is left with matching creases. Its neighbours would collide.`;
    // count
    if (valid) {
      const [lo, hi] = Fold.bounds(n);
      $('count').innerHTML = `These angles fold in <b>${valid.count}</b> of the ${Math.pow(2, n).toLocaleString('en')} ways to choose mountains and valleys. Hull’s bounds for ${n} creases: ${lo} to ${hi}.`;
    } else $('count').textContent = kOK ? '' : 'Fix the angles first: with these, no choice of mountains and valleys works.';
    $('nextMV').disabled = !valid || valid.count === 0;
    // steps
    const ol = $('steps'); ol.innerHTML = '';
    if (!kOK) ol.innerHTML = `<li>Alternating sum ${even}° − ${odd}° = ${S}°, not 0°. Stop.</li>`;
    else if (res.reason === 'maekawa') ol.innerHTML = `<li>${M} mountains and ${V} valleys. Stop.</li>`;
    else {
      for (const s of res.steps) {
        const li = document.createElement('li');
        li.textContent = `${fmt(s.angles[1])} is no bigger than its neighbours (${fmt(s.angles[0])}, ${fmt(s.angles[2])}) and its creases differ. Pinch it off: one ${fmt(s.angles[0] - s.angles[1] + s.angles[2])} sector remains.`;
        ol.appendChild(li);
      }
      const li = document.createElement('li');
      if (res.ok) li.textContent = 'Two 180° halves are left with matching creases: a plain straight fold. Done.';
      else if (res.reason === 'blb') li.textContent = `${fmt(th[res.sector])} is smaller than both neighbours and its creases match. Stop.`;
      else if (res.reason === 'last') li.textContent = 'Two 180° halves are left, but their creases differ. Stop.';
      else li.textContent = 'Nothing left can be pinched off. Stop.';
      ol.appendChild(li);
    }
    drawCP(); drawFolded();
  }
  function fmt(a) { return (Math.round(a * 10) / 10) + '°'; }
  function setMark(id, ok) { const e = $(id); e.textContent = ok ? '✓' : '✗'; e.className = 'mark ' + (ok ? 'yes' : 'no'); }
  function topFace() {
    const ord = Fold.layerOrder(Fold.sectors(dirs), mv);
    return ord ? (ord[ord.length - 1] % 2 ? 'back' : 'front') : 'front';
  }

  function rayEnd(deg) {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    const t = HALF / Math.max(Math.abs(c), Math.abs(s));
    return [C + t * c, C - t * s];
  }
  function drawCP() {
    const g = cpx, W = cp.width;
    g.clearRect(0, 0, W, W);
    g.fillStyle = col.desk; g.fillRect(0, 0, W, W);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.fillStyle = col.front; g.fillRect(C - HALF, C - HALF, HALF * 2, HALF * 2);
    g.restore();
    const th = Fold.sectors(dirs), n = dirs.length;
    // shade every other sector lightly, so the two Kawasaki families show
    g.save(); g.beginPath(); g.rect(C - HALF, C - HALF, HALF * 2, HALF * 2); g.clip();
    for (let i = 0; i < n; i++) {
      const a0 = dirs[i], a1 = dirs[i] + th[i];
      let fill = null;
      if (res && res.reason === 'blb' && res.sector === i) fill = alpha(col.bad, .25);
      else if (i % 2) fill = alpha(col.ink, .045);
      if (!fill) continue;
      g.fillStyle = fill; g.beginPath(); g.moveTo(C, C); g.arc(C, C, HALF * 1.5, -a0 * RAD, -a1 * RAD, true); g.closePath(); g.fill();
    }
    g.restore();
    // sector angle labels
    const z = big();
    g.font = `600 ${z > 1 ? 27 : 19}px "Work Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const mid = dirs[i] + th[i] / 2, r = th[i] < 30 ? 118 : 86;
      g.fillStyle = col.mute;
      g.fillText(Math.round(th[i]) + '°', C + r * Math.cos(mid * RAD), C - r * Math.sin(mid * RAD));
    }
    // creases
    for (let i = 0; i < n; i++) {
      const [x, y] = rayEnd(dirs[i]);
      g.strokeStyle = mv[i] === 'M' ? col.mount : col.vall;
      g.lineWidth = i === sel ? 5 : 3.2;
      g.setLineDash(dashFor(mv[i], 1.2));
      g.beginPath(); g.moveTo(C, C); g.lineTo(x, y); g.stroke();
      g.setLineDash([]);
      const hx = C + 226 * Math.cos(dirs[i] * RAD), hy = C - 226 * Math.sin(dirs[i] * RAD);
      g.beginPath(); g.arc(hx, hy, (i === sel ? 13 : 10) * z, 0, TAU);
      g.fillStyle = i === sel ? g.strokeStyle : col.front; g.fill();
      g.lineWidth = 2.5; g.stroke();
      g.fillStyle = i === sel ? col.front : g.strokeStyle;
      g.font = `600 ${13 * z}px "Work Sans", sans-serif`;
      g.fillText(mv[i], hx, hy + 1);
    }
    g.beginPath(); g.arc(C, C, 5, 0, TAU); g.fillStyle = col.ink; g.fill();
  }

  let FX = C, FY = C;
  function polar(r, deg) { return [FX + r * Math.cos(deg * RAD), FY - r * Math.sin(deg * RAD)]; }
  // fit a wedge from angle a0 to a1 (degrees, a0 < a1) into the canvas: returns centre and radius
  function fitWedge(a0, a1, W, pad) {
    const pts = [[0, 0], [Math.cos(a0 * RAD), Math.sin(a0 * RAD)], [Math.cos(a1 * RAD), Math.sin(a1 * RAD)]];
    for (let k = Math.ceil(a0 / 90); k * 90 <= a1; k++) pts.push([Math.cos(k * 90 * RAD), Math.sin(k * 90 * RAD)]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const R = Math.min((W - 2 * pad) / (x1 - x0), (W - 2 * pad) / (y1 - y0), W * 0.62);
    return { R, cx: W / 2 - R * (x0 + x1) / 2, cy: W / 2 + R * (y0 + y1) / 2 };
  }
  function drawFolded() {
    const g = fox, W = fo.width;
    g.clearRect(0, 0, W, W);
    g.fillStyle = col.desk; g.fillRect(0, 0, W, W);
    const th = Fold.sectors(dirs), n = th.length;
    const P = Fold.foldedPositions(th);
    const base = dirs[0];
    const ang = (p) => base + p;
    const kOK = Fold.kawasaki(th);
    const order = res && res.ok ? Fold.layerOrder(th, mv) : null;
    const layer = new Array(n);
    if (order) order.forEach((s, j) => { layer[s] = j; });
    else for (let i = 0; i < n; i++) layer[i] = i;
    // fit the folded fan (or the failed walk) to the canvas
    let lo = Infinity, hi = -Infinity;
    for (const p of P) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    const fit = fitWedge(ang(lo), ang(hi), W, 46);
    FX = fit.cx; FY = fit.cy;
    const R = fit.R;
    // top view: sectors as wedges, bottom to top, faint
    if (order) {
      for (const s of order) {
        const a0 = ang(Math.min(P[s], P[s + 1])), a1 = ang(Math.max(P[s], P[s + 1]));
        g.beginPath(); g.moveTo(FX, FY); g.arc(FX, FY, R, -a0 * RAD, -a1 * RAD, true); g.closePath();
        g.fillStyle = s % 2 ? col.back : col.front; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
        g.strokeStyle = alpha(col.ink, .25); g.lineWidth = 1; g.stroke();
      }
    }
    // the ring cross-section, layers drawn apart
    const r0 = 0.3 * R, gap = Math.min(0.09 * R, 0.6 * R / Math.max(n - 1, 1));
    const rad = (s) => r0 + layer[s] * gap;
    for (let s = 0; s < n; s++) {
      const a0 = ang(P[s]), a1 = ang(P[s + 1]);
      g.beginPath(); g.arc(FX, FY, rad(s), -a0 * RAD, -a1 * RAD, a1 > a0);
      g.lineCap = 'butt';
      g.strokeStyle = alpha(col.ink, .55); g.lineWidth = 9; g.stroke();
      g.strokeStyle = s % 2 ? col.back : col.front; g.lineWidth = 6.5; g.stroke();
    }
    // folds: little U-turns joining sector k-1 and k at P[k]
    for (let k = 0; k < n; k++) {
      if (k === 0 && !kOK) continue;
      const u = (k + n - 1) % n, v = k;
      const p = ang(k === 0 ? P[n] : P[k]);
      const ru = rad(u), rv = rad(v);
      // the two sectors leave p towards dirSide; the U bulges the other way
      const vEnd = ang(P[k + 1]);
      const dirSide = Math.sign(vEnd - p) || 1;
      const [x1, y1] = polar(ru, p), [x2, y2] = polar(rv, p);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, rr = Math.hypot(x2 - x1, y2 - y1) / 2;
      const a1 = Math.atan2(y1 - my, x1 - mx);
      // tangent at p pointing to decreasing angle on screen (screen y is flipped)
      const tx = Math.sin(p * RAD) * dirSide, ty = Math.cos(p * RAD) * dirSide;
      // choose the arc direction that passes through mid + rr * t
      const ccw = (Math.cos(a1) * ty - Math.sin(a1) * tx) < 0;
      g.beginPath(); g.arc(mx, my, Math.max(rr, 1), a1, a1 + Math.PI, ccw);
      g.strokeStyle = mv[k] === 'M' ? col.mount : col.vall; g.lineWidth = 3.4; g.stroke();
    }
    // a failed walk: mark the gap where the paper doesn't meet itself
    const cap = $('foldcap');
    if (!kOK) {
      const a0 = ang(P[0]), a1 = ang(P[n]);
      const [x0, y0] = polar(r0 - 14, a0), [x1, y1] = polar(r0 + (n - 1) * gap + 14, a0);
      g.setLineDash([5, 5]); g.strokeStyle = col.bad; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
      const re = rad(n - 1) + 0;
      const [ex, ey] = polar(re, a1);
      g.beginPath(); g.arc(ex, ey, 7, 0, TAU); g.fillStyle = col.bad; g.fill();
      g.beginPath(); g.arc(FX, FY, re, -Math.min(a0, a1) * RAD, -Math.max(a0, a1) * RAD, true);
      g.strokeStyle = col.bad; g.lineWidth = 3; g.stroke();
      cap.textContent = `The walk round the point, unrolled: it misses its start by ${Math.abs(P[n])}°`;
    } else if (!order) {
      cap.textContent = 'Where the layers would go, in crease order: no stacking works';
    } else cap.textContent = 'Folded, layers drawn apart (inner ring = bottom layer)';
    g.beginPath(); g.arc(FX, FY, 5, 0, TAU); g.fillStyle = col.ink; g.fill();
  }

  // pointer on the crease pattern
  let drag = null;
  function angleAt(x, y) { return ((Math.atan2(C - y, x - C) / RAD) + 360) % 360; }
  function angDiff(a, b) { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }
  function moveCrease(k, target) {
    const n = dirs.length;
    const prev = dirs[(k + n - 1) % n], next = dirs[(k + 1) % n];
    const g1 = ((dirs[k] - prev) % 360 + 360) % 360, g2 = ((next - dirs[k]) % 360 + 360) % 360;
    let d = Math.round(angDiff(target, dirs[k]));
    d = Math.max(-(g1 - 1), Math.min(g2 - 1, d));
    if (!d) return;
    dirs[k] += d; sel = k; normalise(); update();
  }
  cp.addEventListener('pointerdown', (e) => {
    const [x, y] = pointerPos(cp, e);
    const r = Math.hypot(x - C, y - C);
    if (r < 24) return;
    const a = angleAt(x, y);
    let best = -1, bd = 1e9;
    dirs.forEach((d, i) => { const dd = Math.abs(angDiff(a, d)) * RAD * r; if (dd < bd) { bd = dd; best = i; } });
    if (best < 0 || bd > 34) return;
    drag = { k: best, x, y, moved: false };
    sel = best; cp.setPointerCapture(e.pointerId); drawCP();
  });
  cp.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = pointerPos(cp, e);
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 8) return;
    drag.moved = true;
    moveCrease(sel, angleAt(x, y));
  });
  cp.addEventListener('pointerup', () => {
    if (drag && !drag.moved) { mv[sel] = mv[sel] === 'M' ? 'V' : 'M'; update(); }
    drag = null;
  });
  cp.addEventListener('keydown', (e) => {
    const n = dirs.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') moveCrease(sel, dirs[sel] + (e.shiftKey ? 5 : 1));
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') moveCrease(sel, dirs[sel] - (e.shiftKey ? 5 : 1));
    else if (e.key === ']') { sel = (sel + 1) % n; drawCP(); }
    else if (e.key === '[') { sel = (sel + n - 1) % n; drawCP(); }
    else if (e.key === 'm' || e.key === 'M') { mv[sel] = 'M'; update(); }
    else if (e.key === 'v' || e.key === 'V') { mv[sel] = 'V'; update(); }
    else if (e.key === ' ') { mv[sel] = mv[sel] === 'M' ? 'V' : 'M'; update(); }
    else return;
    e.preventDefault();
  });
  $('preset').onchange = (e) => preset(e.target.value);
  $('addPair').onclick = () => {
    if (dirs.length >= 14) return;
    const th = Fold.sectors(dirs);
    const idx = th.map((t, i) => i).sort((a, b) => th[b] - th[a]).slice(0, 2);
    idx.forEach((i, j) => { dirs.push(dirs[i] + Math.round(th[i] / 2)); mv.push(j ? 'V' : 'M'); });
    sel = dirs.length - 1; normalise(); update();
  };
  $('delPair').onclick = () => {
    if (dirs.length <= 4) return;
    const k2 = (sel + 1) % dirs.length;
    dirs = dirs.filter((_, i) => i !== sel && i !== k2); mv = mv.filter((_, i) => i !== sel && i !== k2);
    sel = 0; normalise(); update();
  };
  $('fix').onclick = () => {
    let th = Fold.sectors(dirs);
    const S = Fold.alternatingSum(th);
    if (Math.abs(S) > 1e-9) {
      const n = dirs.length, tryOrder = [sel, ...dirs.map((_, i) => i).filter(i => i !== sel)];
      let done = false;
      for (const k of tryOrder) {
        const sign = k % 2 ? -1 : 1; // moving crease k by d changes the sum by −2·sign·d
        const d = S / (2 * sign);
        const prevT = th[(k + n - 1) % n], curT = th[k];
        if (prevT + d >= 1 && curT - d >= 1) { dirs[k] += d; sel = k; done = true; break; }
      }
      if (!done) { // scale each family back to 180°
        const ev = th.filter((_, i) => !(i % 2)), od = th.filter((_, i) => i % 2);
        const fit = (arr) => { const s = arr.reduce((a, b) => a + b, 0); const r = arr.map(t => Math.max(1, Math.round(t * 180 / s))); r[r.length - 1] += 180 - r.reduce((a, b) => a + b, 0); return r; };
        const e2 = fit(ev), o2 = fit(od), t2 = [];
        for (let i = 0; i < e2.length; i++) t2.push(e2[i], o2[i]);
        dirs = fromSectors(dirs[0], t2);
      }
      normalise();
    }
    if (!Fold.flatFoldable(Fold.sectors(dirs), mv).ok) { const v = nearestValid(mv); if (v) mv = v.slice(); }
    update();
  };
  $('nextMV').onclick = () => {
    if (!valid || !valid.count) return;
    const key = mv.join('');
    const i = valid.list.findIndex(a => a.join('') === key);
    mv = valid.list[(i + 1) % valid.list.length].slice();
    update();
  };

  // =====================================================================
  // 2. Abe's trisection
  // =====================================================================
  const ab = $('abe'), abx = ab.getContext('2d');
  const AW = 720, M0 = 56, SIDE = AW - 2 * M0;
  let theta = 60 * RAD, bx = null, solvedNote = '', anim = null;
  const hFor = (t) => Math.min(0.25, 0.75 * Math.tan(t / 3));
  const toS = (p) => [M0 + p[0] * SIDE, AW - M0 - p[1] * SIDE];
  const fromS = (x, y) => [(x - M0) / SIDE, (AW - M0 - y) / SIDE];
  function clipHalf(poly, keep) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ka = keep(a), kb = keep(b);
      if (ka >= 0) out.push(a);
      if ((ka >= 0) !== (kb >= 0)) { const t = ka / (ka - kb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    }
    return out;
  }
  function lineToEdge(p, deg) { // from p in direction deg to the square's boundary
    const c = Math.cos(deg), s = Math.sin(deg);
    let t = 1e9;
    if (c > 1e-9) t = Math.min(t, (1 - p[0]) / c); if (c < -1e-9) t = Math.min(t, -p[0] / c);
    if (s > 1e-9) t = Math.min(t, (1 - p[1]) / s); if (s < -1e-9) t = Math.min(t, -p[1] / s);
    return [p[0] + t * c, p[1] + t * s];
  }
  function polyPath(g, poly) { g.beginPath(); poly.forEach((p, i) => { const [x, y] = toS(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); }
  function drawAbe() {
    const g = abx, h = hFor(theta);
    g.clearRect(0, 0, AW, AW); g.fillStyle = col.desk; g.fillRect(0, 0, AW, AW);
    const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
    let stay = sq, flap = null, Bp = null, Ap = null, Ep = null;
    if (bx !== null) {
      Bp = [bx, h];
      const nrm = Math.hypot(bx, h), u = [bx / nrm, h / nrm], Mx = [bx / 2, h / 2];
      const side = (p) => (p[0] - Mx[0]) * u[0] + (p[1] - Mx[1]) * u[1];
      stay = clipHalf(sq, side);
      flap = clipHalf(sq, (p) => -side(p)).map(p => Fold.reflectAcross(p, bx, h));
      Ap = Fold.reflectAcross([0, 2 * h], bx, h); Ep = Fold.reflectAcross([0, h], bx, h);
    }
    g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.fillStyle = col.front; polyPath(g, stay); g.fill(); g.restore();
    // lines on the front
    const line = (p, q, c, w, dash) => { const [x1, y1] = toS(p), [x2, y2] = toS(q); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); };
    g.save(); polyPath(g, stay); g.clip();
    line([0, 0], lineToEdge([0, 0], theta), col.ink, 2.4);
    line([0, 2 * h], [1, 2 * h], col.vall, 2, [10, 7]);
    line([0, h], [1, h], col.vall, 2, [10, 7]);
    // angle arc
    const [bxs, bys] = toS([0, 0]);
    g.strokeStyle = col.mute; g.lineWidth = 1.5; g.beginPath(); g.arc(bxs, bys, 120, 0, -theta, true); g.stroke();
    g.restore();
    const z = big(), zl = z > 1 ? 1.4 : 1;
    const label = (p, t, c, dx, dy) => { const [x, y] = toS(p); g.fillStyle = c; g.font = `600 ${18 * z}px "Work Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + (dx || 0) * (Math.abs(dx) > 60 ? 1 : zl), y + (dy || 0) * (Math.abs(dy) > 60 ? 1 : zl)); };
    const l1e = lineToEdge([0, 0], theta);
    label(l1e, 'l1', col.ink, -18, 14);
    label([1, 2 * h], 'l2', col.vall, 18, 0);
    label([1, h], 'l3', col.vall, 18, 0);
    label([0, 0], 'θ', col.mute, 134 * Math.cos(theta / 2) - 0, -134 * Math.sin(theta / 2));
    // flap
    if (flap) {
      g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
      g.fillStyle = col.back; g.globalAlpha = .88; polyPath(g, flap); g.fill(); g.restore();
      g.strokeStyle = alpha(col.ink, .35); g.lineWidth = 1; polyPath(g, flap); g.stroke();
      // fold line
      const nrm = Math.hypot(bx, h), u = [bx / nrm, h / nrm], Mx = [bx / 2, h / 2], d = [-u[1], u[0]];
      const fl = clipHalf(sq, () => 1); // whole square, to clip the fold line
      void fl;
      const pA = [Mx[0] - 3 * d[0], Mx[1] - 3 * d[1]], pB = [Mx[0] + 3 * d[0], Mx[1] + 3 * d[1]];
      g.save(); g.beginPath(); g.rect(M0, M0, SIDE, SIDE); g.clip(); line(pA, pB, col.gold, 3.2); g.restore();
    }
    // points
    const dot = (p, c, r) => { const [x, y] = toS(p); g.beginPath(); g.arc(x, y, (r || 6) * zl, 0, TAU); g.fillStyle = c; g.fill(); };
    const ring = (p, c, r) => { const [x, y] = toS(p); g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); };
    if (bx === null) { dot([0, 2 * h], col.ink); dot([0, h], col.mute, 4); }
    else { ring([0, 2 * h], col.mute, 5); ring([0, h], col.mute, 3.5); }
    label([0, 2 * h], 'A', bx === null ? col.ink : col.mute, -18, 0);
    label([0, h], 'E', col.mute, -18, 0);
    if (bx === null) {
      dot([0, 0], col.ink); label([0, 0], 'B', col.ink, -18, 10);
      const [x, y] = toS([0.1, 0.02]);
      g.fillStyle = col.mute; g.font = `italic ${17 * z}px Fraunces, Georgia, serif`; g.textAlign = 'left';
      g.fillText('drag the corner B up onto l3, then along it', z > 1 ? M0 + 30 : x + 10, z > 1 ? AW - 16 : y - 26);
    } else {
      dot([0, 0], col.mute, 4); label([0, 0], 'B', col.mute, -18, 10);
      const miss = Fold.abeMiss(bx, h, theta);
      const hit = Math.abs(miss) < 1e-6;
      if (hit) {
        // trisectors
        g.save(); g.beginPath(); g.rect(M0, M0, SIDE, SIDE); g.clip();
        const a1 = Math.atan2(Bp[1], Bp[0]), a2 = Math.atan2(Ep[1], Ep[0]);
        line([0, 0], lineToEdge([0, 0], a1), col.gold, 2.6, [3, 5]);
        line([0, 0], lineToEdge([0, 0], a2), col.gold, 2.6, [3, 5]);
        g.restore();
      }
      dot(Ep, col.front, 4); label(Ep, 'E′', col.front, 0, -16);
      dot(Bp, col.front, 7); label(Bp, 'B′', col.front, 0, 20);
      dot(Ap, hit ? col.ok : col.front, 7); label(Ap, 'A′', col.front, 18, -8);
    }
  }
  function abeUpdate() {
    const h = hFor(theta), v = $('abeVerdict'), t = $('abeText');
    $('thetaV').textContent = Math.round(theta / RAD) + '°';
    if (bx === null) { v.textContent = 'Slide the corner'; v.className = 'verdict'; t.textContent = 'Drag anywhere on the sheet: the corner B follows your finger along l3, and the flap shows the back of the paper.'; drawAbe(); return; }
    let miss = Fold.abeMiss(bx, h, theta);
    // snap when close enough to a root
    if (Math.abs(miss) < 0.006 && !anim) {
      let a = Math.max(1e-4, bx - 0.03), b = bx + 0.03;
      if (Fold.abeMiss(a, h, theta) * Fold.abeMiss(b, h, theta) < 0) {
        for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (Fold.abeMiss(a, h, theta) * Fold.abeMiss(m, h, theta) <= 0) b = m; else a = m; }
        bx = (a + b) / 2; miss = 0;
      }
    }
    if (Math.abs(Fold.abeMiss(bx, h, theta)) < 1e-6) {
      const a1 = Math.atan2(h, bx) / RAD, Ep = Fold.reflectAcross([0, h], bx, h), a2 = Math.atan2(Ep[1], Ep[0]) / RAD;
      const th = theta / RAD;
      if (Math.abs(a1 - th / 3) < 0.5) {
        v.textContent = 'Trisected'; v.className = 'verdict yes';
        t.innerHTML = `A′ is on l1. The gold lines through B′ and E′ sit at <b>${a1.toFixed(2)}°</b> and <b>${a2.toFixed(2)}°</b>: θ split into three parts of ${(th / 3).toFixed(2)}°.`;
      } else {
        v.textContent = 'The other root'; v.className = 'verdict';
        t.innerHTML = `A′ is on l1 here too, but B′ sits at <b>${a1.toFixed(2)}°</b>, which is (180° + ${th}°)/3 = ${((180 + th) / 3).toFixed(2)}°. The same cubic, a different answer. Slide right for θ/3.`;
      }
    } else {
      v.textContent = 'Not yet'; v.className = 'verdict';
      t.textContent = `A′ is ${(Math.abs(miss) * 150).toFixed(1)} mm from l1 on a 15 cm sheet. Keep sliding.`;
    }
    drawAbe();
  }
  function setBxFromPointer(e) {
    const [x, y] = pointerPos(ab, e); const p = fromS(x, y);
    bx = Math.max(0.004, Math.min(1, p[0])); abeUpdate();
  }
  let abDrag = false;
  ab.addEventListener('pointerdown', (e) => { if (anim) return; abDrag = true; ab.setPointerCapture(e.pointerId); setBxFromPointer(e); });
  ab.addEventListener('pointermove', (e) => { if (abDrag) setBxFromPointer(e); });
  ab.addEventListener('pointerup', () => { abDrag = false; });
  ab.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (bx === null) bx = 0.9;
    bx = Math.max(0.004, Math.min(1, bx + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 0.02 : 0.002)));
    abeUpdate();
  });
  $('theta').oninput = (e) => { theta = +e.target.value * RAD; if (bx !== null) bx = Math.min(1, bx); abeUpdate(); };
  $('abeReset').onclick = () => { anim = null; bx = null; abeUpdate(); };
  $('abeSolve').onclick = () => {
    const h = hFor(theta), target = Fold.abeSolve(theta, h), from = bx === null ? 1 : bx, t0 = performance.now();
    anim = { from, target, t0 };
    const step = (now) => {
      if (!anim) return;
      const k = Math.min(1, (now - t0) / 1400), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      bx = from + (target - from) * e;
      if (k >= 1) { bx = target; anim = null; }
      abeUpdate();
      if (anim) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // =====================================================================
  // 3. The dragon strip
  // =====================================================================
  const dr = $('dragon'), drx = dr.getContext('2d');
  let nFolds = 10, openT = 1, oneAtATime = true, four = false, playing = null, view = null;
  function angleFn() {
    return (level) => {
      if (!oneAtATime) return 180 - 90 * openT;
      const s = nFolds - 1 - level, local = Math.max(0, Math.min(1, openT * nFolds - s));
      return 180 - 90 * local;
    };
  }
  function drawDragon() {
    const g = drx, W = dr.width, H = dr.height;
    g.clearRect(0, 0, W, H); g.fillStyle = col.desk; g.fillRect(0, 0, W, H);
    const pts = Fold.stripPoints(nFolds, angleFn());
    const copies = four ? 4 : 1;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let r = 0; r < copies; r++) for (const p of pts) {
      let [x, y] = p; for (let i = 0; i < r; i++) [x, y] = [-y, x];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const pad = 40, s = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1), (H - 2 * pad) / Math.max(y1 - y0, 1));
    const target = { s, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    if (!view || !playing) view = target;
    else { const k = 0.18; view = { s: view.s + (target.s - view.s) * k, cx: view.cx + (target.cx - view.cx) * k, cy: view.cy + (target.cy - view.cy) * k }; }
    const X = (x) => W / 2 + (x - view.cx) * view.s, Y = (y) => H / 2 - (y - view.cy) * view.s;
    const lw = Math.max(1.2, Math.min(7, view.s * 0.42));
    g.lineCap = 'round'; g.lineJoin = 'round';
    const palette = four ? [[col.mount, col.mount], [col.vall, col.vall], [col.gold, col.gold], [col.ok, col.ok]] : [[col.vall, col.mount]];
    for (let r = 0; r < copies; r++) {
      const chunks = Math.min(96, pts.length - 1);
      const per = (pts.length - 1) / chunks;
      for (let c = 0; c < chunks; c++) {
        const i0 = Math.floor(c * per), i1 = Math.floor((c + 1) * per);
        g.beginPath();
        for (let i = i0; i <= i1; i++) {
          let [x, y] = pts[i]; for (let q = 0; q < r; q++) [x, y] = [-y, x];
          i === i0 ? g.moveTo(X(x), Y(y)) : g.lineTo(X(x), Y(y));
        }
        g.strokeStyle = four ? palette[r][0] : mix(palette[0][0], palette[0][1], c / Math.max(chunks - 1, 1));
        g.lineWidth = lw; g.stroke();
      }
    }
    // the start of the strip
    g.beginPath(); g.arc(X(0), Y(0), Math.max(4, lw), 0, TAU); g.fillStyle = col.ink; g.fill();
  }
  function mix(a, b, t) {
    const pa = a.match(/[\d.]+/g).map(Number), pb = b.match(/[\d.]+/g).map(Number);
    return `rgb(${[0, 1, 2].map(i => Math.round(pa[i] + (pb[i] - pa[i]) * t)).join(',')})`;
  }
  function dragonInfo() {
    $('foldsV').textContent = nFolds;
    $('openV').textContent = Math.round(openT * 100) + '%';
    const c = Fold.dragonCheck(nFolds);
    let extra = '';
    if (four) {
      const p = Fold.stripPoints(nFolds, () => 90).map(q => [Math.round(q[0]), Math.round(q[1])]);
      const E = new Set(); let dup = 0;
      for (let r = 0; r < 4; r++) for (let i = 1; i < p.length; i++) {
        let a = p[i - 1], b = p[i]; for (let q = 0; q < r; q++) { a = [-a[1], a[0]]; b = [-b[1], b[0]]; }
        const k = [a.join(), b.join()].sort().join('|'); if (E.has(k)) dup++; else E.add(k);
      }
      extra = ` Four dragons round the start: ${E.size.toLocaleString('en')} edges, ${dup} shared.`;
    }
    $('dragonCheck').textContent = `Fully open: ${c.segments.toLocaleString('en')} segments over ${c.points.toLocaleString('en')} corners. Edges used twice: ${c.repeatedEdges}. Most visits to one corner: ${c.maxVisits}.${extra}`;
    const { turn, N } = Fold.dragonTurns(Math.min(nFolds, 6));
    let s = ''; for (let i = 1; i <= N; i++) s += turn[i] > 0 ? 'R' : 'L';
    $('seq').textContent = s + (nFolds > 6 ? ' …' : '');
  }
  $('folds').oninput = (e) => { nFolds = +e.target.value; view = null; dragonInfo(); drawDragon(); };
  $('open').oninput = (e) => { stopPlay(); openT = +e.target.value / 1000; dragonInfo(); drawDragon(); };
  $('stage').onclick = () => {
    oneAtATime = !oneAtATime;
    $('stage').textContent = oneAtATime ? 'All at once' : 'One fold at a time';
    drawDragon();
  };
  $('four').onclick = () => { four = !four; $('four').classList.toggle('on', four); $('four').setAttribute('aria-pressed', four); view = null; dragonInfo(); drawDragon(); };
  function stopPlay() { playing = null; $('play').textContent = 'Unfold'; }
  $('play').onclick = () => {
    if (playing) { stopPlay(); return; }
    const dur = oneAtATime ? Math.min(12000, 1100 * nFolds) : 5000;
    const t0 = performance.now();
    playing = { t0 }; $('play').textContent = 'Stop'; openT = 0; view = null;
    const step = (now) => {
      if (!playing) return;
      const k = Math.min(1, (now - t0) / dur);
      openT = k; $('open').value = Math.round(k * 1000);
      dragonInfo(); drawDragon();
      if (k < 1) requestAnimationFrame(step); else { stopPlay(); view = null; drawDragon(); }
    };
    requestAnimationFrame(step);
  };

  // ---------- start ----------
  preset('kite');
  abeUpdate();
  dragonInfo(); drawDragon();
})();
