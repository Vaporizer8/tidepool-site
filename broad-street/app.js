// The pump on Broad Street: Snow's table, Snow's map, and walking distances along its streets.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const net = Network.build(SNOW.streets);
  const M = Network.M_PER_UNIT;
  const yd = (u) => Math.round(u * M / 0.9144);
  const m = (u) => Math.round(u * M);

  // ---------- colours (resolved through a probe, since canvas can't read light-dark()) ----------
  const probe = $('probe');
  function css(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
  const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  let C = {};
  // Hues for the other pumps; Broad Street always takes the accent colour.
  const HUES = [205, 135, 40, 275, 175, 320, 95, 240, 20, 155, 60, 300, 190, 110];
  function pumpColour(i, alpha) {
    const p = pumps()[i];
    if (p.name === 'Broad Street') return alpha == null ? C.acc : C.acc.replace('rgb(', 'rgba(').replace(')', `,${alpha})`);
    const h = HUES[i % HUES.length];
    const [s, l] = dark() ? [45, 62] : [42, 42];
    return `hsla(${h},${s}%,${l}%,${alpha == null ? 1 : alpha})`;
  }
  function readColours() {
    for (const k of ['ink', 'mute', 'line', 'street', 'bar', 'acc', 'route', 'paper', 'card']) C[k] = css('--' + k);
  }

  // ---------- state ----------
  const state = { mode: 'walk', version: '1854', off: new Set(), places: true, hover: null, flash: null, flashT: 0 };
  const pumps = () => (state.version === '1854' ? SNOW.pumps1854 : SNOW.pumps1855);
  const broadIndex = () => pumps().findIndex((p) => p.name === 'Broad Street');
  const PUMP_LABEL = (p) => (p.name === 'Market Place' ? 'Oxford Market' : p.name);

  // Houses: snapped once. Count bars per house.
  const barsAt = new Map();
  SNOW.deaths.forEach((d) => barsAt.set(d[2], (barsAt.get(d[2]) || 0) + 1));
  const houses = SNOW.houses.map(([a, x, y]) => {
    const s = Network.snap(net, x, y), E = net.edges[s.e], A = net.nodes[E.u], B = net.nodes[E.v];
    const L = Math.hypot(B.x - A.x, B.y - A.y);
    return { a, x, y, s, k: barsAt.get(a), dir: [(B.x - A.x) / L, (B.y - A.y) / L] };
  });
  const houseOf = new Map(houses.map((h) => [h.a, h]));

  // ---------- analysis ----------
  let A = null;   // current analysis
  function analyse() {
    const P = pumps();
    const snapped = P.map((p) => Network.snap(net, p.x, p.y));
    const live = snapped.map((s, i) => (state.off.has(i) ? null : s));
    const fl = Network.flood(net, live);
    const walkN = new Array(P.length).fill(0), crowN = new Array(P.length).fill(0);
    for (const h of houses) {
      const w = Network.walk(net, fl, h.s);
      h.walk = w.src; h.walkD = w.d;
      let bd = Infinity, bj = -1;
      P.forEach((p, j) => { if (state.off.has(j)) return; const d = Math.hypot(p.x - h.x, p.y - h.y); if (d < bd) { bd = d; bj = j; } });
      h.crow = bj;
      if (w.src >= 0) walkN[w.src] += h.k;
      if (bj >= 0) crowN[bj] += h.k;
    }
    A = { P, snapped, fl, walkN, crowN, voronoi: null };
  }

  // ---------- map drawing ----------
  const cv = $('map'), ctx = cv.getContext('2d');
  const X0 = 3.39, X1 = 19.92, Y0 = 3.23, Y1 = 18.73;
  let W = 0, H = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const pad = 6;
    sc = Math.min((W - 2 * pad) / (X1 - X0), (H - 2 * pad) / (Y1 - Y0));
    ox = (W - sc * (X1 - X0)) / 2; oy = (H - sc * (Y1 - Y0)) / 2;
    if (A) A.voronoi = null;
  }
  const tx = (x) => ox + (x - X0) * sc;
  const ty = (y) => H - oy - (y - Y0) * sc;
  const ux = (px) => (px - ox) / sc + X0;
  const uy = (py) => (H - oy - py) / sc + Y0;

  function voronoiImage() {
    const f = 3, w = Math.ceil(W / f), h = Math.ceil(H / f);
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const c = off.getContext('2d'), img = c.createImageData(w, h);
    const live = A.P.map((p, i) => (state.off.has(i) ? null : p));
    const rgb = A.P.map((_, i) => { probe.style.color = pumpColour(i); return getComputedStyle(probe).color.match(/\d+/g).map(Number); });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = ux(i * f + f / 2), y = uy(j * f + f / 2);
      if (x < X0 || x > X1 || y < Y0 || y > Y1) continue;
      let bd = Infinity, bk = -1;
      live.forEach((p, k) => { if (!p) return; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; bk = k; } });
      if (bk < 0) continue;
      const o = 4 * (j * w + i), c3 = rgb[bk];
      img.data[o] = c3[0]; img.data[o + 1] = c3[1]; img.data[o + 2] = c3[2]; img.data[o + 3] = 46;
    }
    c.putImageData(img, 0, 0);
    return off;
  }

  // Points on the street network where Broad Street and another pump are equally far on foot.
  function equalPoints() {
    const bi = broadIndex(), out = [];
    if (state.off.has(bi)) return out;
    const { dist, owner } = A.fl;
    for (const E of net.edges) {
      const ou = owner[E.u], ov = owner[E.v];
      if (ou === ov || (ou !== bi && ov !== bi)) continue;
      const s = (dist[E.v] - dist[E.u] + E.len) / 2;
      if (s < 0 || s > E.len) continue;
      const a = net.nodes[E.u], b = net.nodes[E.v], t = s / E.len;
      out.push([a.x + t * (b.x - a.x), a.y + t * (b.y - a.y)]);
    }
    return out;
  }

  function placeList() {
    const L = [];
    const pick = { 'Lion Brewery': 'Brewery', 'St James Workhouse': 'Workhouse', "St Luke's Church": 'St Luke’s', 'Karl Marx': '28 Dean St', 'John Snow': 'Snow’s home' };
    for (const l of SNOW.landmarks) if (pick[l.name]) L.push({ key: l.name, label: pick[l.name], x: l.x, y: l.y });
    const b5 = SNOW.pumps1855.find((p) => p.name === 'Broad Street');
    L.push({ key: '40 Broad Street', label: null, x: b5.x, y: b5.y });
    const b4 = pumps()[broadIndex()];
    L.push({ key: 'Broad Street pump', label: null, x: b4.x, y: b4.y });
    return L;
  }

  function draw() {
    if (!A) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    if (state.mode === 'crow') {
      if (!A.voronoi) A.voronoi = voronoiImage();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(A.voronoi, 0, 0, W, H);
    }
    // frame
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    for (const f of SNOW.frame) { ctx.beginPath(); f.pts.forEach((p, i) => (i ? ctx.lineTo(tx(p[0]), ty(p[1])) : ctx.moveTo(tx(p[0]), ty(p[1])))); ctx.stroke(); }
    // streets
    const lw = Math.max(1.6, sc * 0.07);
    ctx.lineCap = 'round'; ctx.lineWidth = lw;
    const { dist, owner } = A.fl;
    for (const E of net.edges) {
      const a = net.nodes[E.u], b = net.nodes[E.v];
      if (state.mode !== 'walk') {
        ctx.strokeStyle = C.street; ctx.beginPath(); ctx.moveTo(tx(a.x), ty(a.y)); ctx.lineTo(tx(b.x), ty(b.y)); ctx.stroke();
        continue;
      }
      const ou = owner[E.u], ov = owner[E.v];
      let t = 1;
      if (ou !== ov) t = Math.max(0, Math.min(1, (dist[E.v] - dist[E.u] + E.len) / 2 / E.len));
      const mx = a.x + t * (b.x - a.x), my = a.y + t * (b.y - a.y);
      ctx.strokeStyle = ou >= 0 ? pumpColour(ou, 0.6) : C.street;
      ctx.beginPath(); ctx.moveTo(tx(a.x), ty(a.y)); ctx.lineTo(tx(mx), ty(my)); ctx.stroke();
      if (t < 1) { ctx.strokeStyle = ov >= 0 ? pumpColour(ov, 0.6) : C.street; ctx.beginPath(); ctx.moveTo(tx(mx), ty(my)); ctx.lineTo(tx(b.x), ty(b.y)); ctx.stroke(); }
    }
    // Snow's dotted line, recomputed
    if (state.mode === 'walk') {
      ctx.fillStyle = C.ink;
      for (const [x, y] of equalPoints()) {
        ctx.beginPath(); ctx.arc(tx(x), ty(y), Math.max(2.6, sc * 0.09), 0, 7); ctx.fill();
        ctx.strokeStyle = C.paper; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    // bars
    const bl = 0.16 * sc, bw = Math.max(1.1, 0.034 * sc);
    for (const d of SNOW.deaths) {
      const h = houseOf.get(d[2]);
      const src = state.mode === 'walk' ? h.walk : state.mode === 'crow' ? h.crow : -1;
      ctx.strokeStyle = src >= 0 && src !== broadIndex() ? pumpColour(src) : C.bar;
      if (state.mode === 'plain') ctx.strokeStyle = C.bar;
      ctx.lineWidth = bw; ctx.lineCap = 'butt';
      const cx = tx(d[0]), cy = ty(d[1]), dx = h.dir[0] * bl / 2, dy = -h.dir[1] * bl / 2;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
    }
    // places
    if (state.places) {
      ctx.font = `600 ${Math.max(11, Math.min(13, sc * 0.33))}px "Work Sans",sans-serif`;
      for (const p of placeList()) {
        if (!p.label) continue;
        const x = tx(p.x), y = ty(p.y);
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill();
        const tw = ctx.measureText(p.label).width, lx = x + 8 + tw > W - 4 ? x - 8 - tw : x + 8;
        ctx.lineWidth = 3; ctx.strokeStyle = C.paper; ctx.strokeText(p.label, lx, y + 4);
        ctx.fillText(p.label, lx, y + 4);
      }
    }
    // route
    if (state.hover && state.hover.w && isFinite(state.hover.w.d)) {
      const r = state.hover.w.route;
      ctx.strokeStyle = C.route; ctx.lineWidth = Math.max(3, sc * 0.11); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(tx(state.hover.x), ty(state.hover.y));
      r.forEach((p) => ctx.lineTo(tx(p[0]), ty(p[1]))); ctx.stroke();
      ctx.fillStyle = C.route; ctx.beginPath(); ctx.arc(tx(state.hover.x), ty(state.hover.y), 5, 0, 7); ctx.fill();
    }
    // pumps
    A.P.forEach((p, i) => {
      const x = tx(p.x), y = ty(p.y), on = !state.off.has(i), big = p.name === 'Broad Street';
      const r = big ? 9 : 7;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
      ctx.fillStyle = on ? pumpColour(i) : C.paper; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = on ? C.paper : C.mute; ctx.stroke();
      if (!on) { ctx.strokeStyle = C.mute; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
      if (big || (state.hover && state.hover.pump === i)) {
        ctx.font = `600 13px "Work Sans",sans-serif`;
        const t = PUMP_LABEL(p) + ' pump' + (on ? '' : ' (no handle)');
        ctx.lineWidth = 4; ctx.strokeStyle = C.paper; ctx.strokeText(t, x + 12, y - 10);
        ctx.fillStyle = C.ink; ctx.fillText(t, x + 12, y - 10);
      }
    });
    // flash
    if (state.flash && performance.now() - state.flashT < 2400) {
      const k = (performance.now() - state.flashT) / 2400;
      ctx.strokeStyle = C.acc; ctx.lineWidth = 3; ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.arc(tx(state.flash.x), ty(state.flash.y), 14 + 30 * ((k * 3) % 1), 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
      requestAnimationFrame(draw);
    }
  }

  // ---------- side panel ----------
  const NOTES = {
    plain: 'Snow’s first map as digitised: a bar for each death, a dot for each pump.',
    walk: 'Each street is coloured by the pump that is nearest on foot. The black dots are spots equally far, on foot, from Broad Street and another pump: Snow’s dotted line, redrawn.',
    crow: 'Each area is coloured by the pump nearest in a straight line, through walls and houses.',
  };
  function panel() {
    $('modeNote').textContent = NOTES[state.mode];
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.mode));
    const rows = A.P.map((p, i) => ({ i, p, w: A.walkN[i], c: A.crowN[i] }))
      .filter((r) => r.w || r.c || state.off.has(r.i))
      .sort((a, b) => b.w - a.w || b.c - a.c);
    let html = '<tr><th>Pump</th><th>on foot</th><th>straight</th></tr>';
    for (const r of rows) {
      const off = state.off.has(r.i);
      html += `<tr class="${off ? 'off' : ''}"><td><i style="background:${off ? 'transparent' : pumpColour(r.i)}"></i>${PUMP_LABEL(r.p)}</td><td>${off ? '–' : r.w}</td><td>${off ? '–' : r.c}</td></tr>`;
    }
    html += `<tr><th>All bars</th><th>${A.walkN.reduce((a, b) => a + b, 0)}</th><th>${A.crowN.reduce((a, b) => a + b, 0)}</th></tr>`;
    $('tally').innerHTML = html;
    const bi = broadIndex();
    $('broadOff').textContent = state.off.has(bi) ? 'Put Broad Street’s handle back' : 'Take Broad Street’s handle off';
    $('broadOff').classList.toggle('on', state.off.has(bi));
  }

  function hoverText() {
    const h = state.hover;
    if (!h) return 'Point at a street, or tap one.';
    if (h.pump != null) {
      const p = A.P[h.pump], on = !state.off.has(h.pump);
      return `${PUMP_LABEL(p)} pump. Tap or click to ${on ? 'take its handle off' : 'put its handle back'}. ${on ? A.walkN[h.pump] + ' bars are nearest to it on foot.' : ''}`;
    }
    if (!h.w || !isFinite(h.w.d)) return 'Every pump has lost its handle. There is nowhere left to walk to.';
    const E = net.edges[h.s.e];
    const street = E.name === '(gap)' ? '' : E.name + ': ';
    return `${street}${m(h.w.d)} m (${yd(h.w.d)} yards) on foot to the ${PUMP_LABEL(A.P[h.w.src])} pump.` +
      (state.mode === 'crow' ? ` In a straight line the nearest is ${PUMP_LABEL(A.P[h.crow])}.` : '');
  }

  function setHover(px, py) {
    const P = A.P;
    let pump = null;
    P.forEach((p, i) => { if (Math.hypot(tx(p.x) - px, ty(p.y) - py) < 13) pump = i; });
    if (pump != null) { state.hover = { pump }; }
    else {
      const x = ux(px), y = uy(py);
      if (x < X0 || x > X1 || y < Y0 || y > Y1) { state.hover = null; }
      else {
        const s = Network.snap(net, x, y);
        if (s.gap * sc > 40) state.hover = null;
        else {
          const w = Network.walk(net, A.fl, s);
          let bd = Infinity, crow = -1;
          P.forEach((p, j) => { if (state.off.has(j)) return; const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; crow = j; } });
          state.hover = { x: s.x, y: s.y, s, w, crow };
        }
      }
    }
    $('mapRead').textContent = hoverText();
    draw();
  }

  function refresh() { analyse(); panel(); if (state.hover && state.hover.s) { const s = state.hover.s; state.hover.w = Network.walk(net, A.fl, s); } $('mapRead').textContent = hoverText(); draw(); }

  function togglePump(i) {
    if (state.off.has(i)) state.off.delete(i); else state.off.add(i);
    refresh();
  }

  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const r = cv.getBoundingClientRect(); setHover(e.clientX - r.left, e.clientY - r.top); } });
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { state.hover = null; $('mapRead').textContent = hoverText(); draw(); } });
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let hit = null;
    A.P.forEach((p, i) => { if (Math.hypot(tx(p.x) - px, ty(p.y) - py) < 13) hit = i; });
    if (hit != null) { togglePump(hit); setHover(px, py); } else setHover(px, py);
  });
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { state.mode = b.dataset.mode; panel(); $('mapRead').textContent = hoverText(); draw(); }));
  $('version').addEventListener('change', (e) => { state.version = e.target.value; state.off.clear(); state.hover = null; refresh(); });
  $('places').addEventListener('change', (e) => { state.places = e.target.checked; draw(); });
  $('broadOff').addEventListener('click', () => togglePump(broadIndex()));
  $('allOn').addEventListener('click', () => { state.off.clear(); refresh(); });
  document.querySelectorAll('.where').forEach((b) => b.addEventListener('click', () => {
    const p = placeList().find((q) => q.key === b.dataset.place);
    if (!p) return;
    state.places = true; $('places').checked = true;
    state.flash = p; state.flashT = performance.now();
    cv.scrollIntoView({ behavior: 'smooth', block: 'center' });
    draw();
  }));

  // ---------- the table of days ----------
  const dv = $('days'), dx = dv.getContext('2d');
  const days = SNOW.table.filter((r) => r[0]);
  const unknown = SNOW.table.find((r) => !r[0]);
  let showDie = false, dayHover = -1, DW = 0, DH = 0;
  const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (iso) => { const [, mo, d] = iso.split('-').map(Number); return `${d} ${MONTH[mo - 1]}`; };
  function dayGeom() {
    const L = 40, R = 14, T = 18, B = 34, n = days.length + 2;
    const bw = (DW - L - R) / n;
    return { L, R, T, B, bw, base: DH - B, top: T };
  }
  function resizeDays() { const r = dv.getBoundingClientRect(); DW = r.width; DH = r.height; dv.width = Math.round(DW * dpr); dv.height = Math.round(DH * dpr); }
  function drawDays() {
    const g = dayGeom(), col = showDie ? 2 : 1, max = 150;
    dx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dx.clearRect(0, 0, DW, DH);
    const y = (v) => g.base - (v / max) * (g.base - g.top);
    dx.font = '12px "Work Sans",sans-serif'; dx.fillStyle = C.mute; dx.strokeStyle = C.line; dx.lineWidth = 1;
    for (const v of [0, 50, 100, 150]) { dx.beginPath(); dx.moveTo(g.L, y(v)); dx.lineTo(DW - g.R, y(v)); dx.stroke(); dx.textAlign = 'right'; dx.fillText(v, g.L - 6, y(v) + 4); }
    // the handle
    const hi = days.findIndex((r) => r[0] === '1854-09-08');
    const hx = g.L + (hi + 0.5) * g.bw;
    dx.strokeStyle = C.acc; dx.setLineDash([4, 4]); dx.beginPath(); dx.moveTo(hx, g.top - 4); dx.lineTo(hx, g.base); dx.stroke(); dx.setLineDash([]);
    dx.fillStyle = C.acc; dx.textAlign = 'left'; dx.font = '600 12px "Work Sans",sans-serif';
    dx.fillText('8 Sep: handle off', hx + 6, g.top + 8);
    days.forEach((r, i) => {
      const v = r[col], x = g.L + i * g.bw;
      dx.fillStyle = i === dayHover ? C.acc : C.ink;
      dx.globalAlpha = i === dayHover ? 1 : 0.82;
      dx.fillRect(x + g.bw * 0.12, y(v), g.bw * 0.76, g.base - y(v));
    });
    if (!showDie) {
      const x = g.L + (days.length + 1) * g.bw;
      dx.globalAlpha = days.length + 1 === dayHover ? 1 : 0.35; dx.fillStyle = C.ink;
      dx.fillRect(x + g.bw * 0.12, y(unknown[1]), g.bw * 0.76, g.base - y(unknown[1]));
      dx.globalAlpha = 1; dx.fillStyle = C.mute; dx.textAlign = 'center'; dx.font = '12px "Work Sans",sans-serif';
      dx.fillText('?', x + g.bw / 2, g.base + 16);
    }
    dx.globalAlpha = 1; dx.fillStyle = C.mute; dx.textAlign = 'center'; dx.font = '12px "Work Sans",sans-serif';
    days.forEach((r, i) => { if ((DW < 420 ? ['1854-08-19', '1854-09-01', '1854-09-15'] : ['1854-08-19', '1854-08-26', '1854-09-01', '1854-09-08', '1854-09-15', '1854-09-22', '1854-09-29']).includes(r[0])) dx.fillText(fmt(r[0]), g.L + (i + 0.5) * g.bw, g.base + 16); });
  }
  function dayText() {
    if (dayHover < 0) return 'Point at a day, or tap it, to read it.';
    if (dayHover === days.length + 1) return `${unknown[1]} attacks whose date Snow couldn’t find.`;
    const r = days[dayHover];
    if (!r) return 'Point at a day, or tap it, to read it.';
    return `${fmt(r[0])} 1854: ${r[1]} fell ill, ${r[2]} died.`;
  }
  // a tap counts too, and its reading stays: a finger "leaves" the chart the moment it lifts
  const readDay = (e) => {
    const r = dv.getBoundingClientRect(), g = dayGeom();
    const i = Math.floor((e.clientX - r.left - g.L) / g.bw);
    dayHover = i >= 0 && i < days.length + 2 && i !== days.length ? i : -1;
    if (showDie && dayHover === days.length + 1) dayHover = -1;
    $('dayRead').textContent = dayText(); drawDays();
  };
  dv.addEventListener('pointermove', readDay); dv.addEventListener('click', readDay);
  dv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; dayHover = -1; $('dayRead').textContent = dayText(); drawDays(); });
  $('showAtt').addEventListener('click', () => { showDie = false; $('showAtt').classList.add('on'); $('showDie').classList.remove('on'); drawDays(); });
  $('showDie').addEventListener('click', () => { showDie = true; $('showDie').classList.add('on'); $('showAtt').classList.remove('on'); drawDays(); });

  // ---------- go ----------
  function all() { readColours(); resize(); resizeDays(); if (A) A.voronoi = null; draw(); drawDays(); }
  readColours(); analyse(); resize(); resizeDays(); panel(); draw(); drawDays();
  $('numBroad').textContent = A.walkN[broadIndex()];
  addEventListener('resize', all);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { all(); panel(); });
  if (document.fonts) document.fonts.ready.then(all);
  window.__snow = { state, get A() { return A; }, net, togglePump, setHover, tx, ty };
})();
