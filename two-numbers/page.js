// page.js: the map, the turtles, and the coast chart.
(() => {
  const { BOX, NOISE, HOME } = Nav;
  const $ = (id) => document.getElementById(id);
  const KX = Math.cos(30 * Math.PI / 180);
  const LAND = Nav.makeLand(window.LAND);

  // ---------- colours (canvas can't read light-dark(), so resolve them on a probe) ----------
  const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
  let C = {};
  function colours() {
    for (const k of ['sea', 'land', 'landedge', 'inc', 'int', 'home', 'path', 'ok', 'warn', 'bad', 'weak', 'ink', 'mute', 'line', 'card']) {
      probe.style.color = `var(--${k})`; C[k] = getComputedStyle(probe).color;
    }
  }
  colours();
  const theme = $('theme');
  theme.onclick = () => {
    const r = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = r.dataset.theme || (dark ? 'dark' : 'light');
    r.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    colours(); baseKey = ''; drawMap(); drawCoast();
  };

  // ---------- field grids, cached by year ----------
  const grids = new Map();
  function grid(y) {
    if (!grids.has(y)) {
      if (grids.size > 6) grids.delete(grids.keys().next().value);
      grids.set(y, Nav.makeGrid(y, 0.5));
    }
    return grids.get(y);
  }

  // ---------- state ----------
  const S = { year: 2025, imp: 2025, mode: 'both', noise: 1, shade: true };
  let turtles = [], fleetMode = false, anim = 0;

  // ---------- map geometry ----------
  const map = $('map'), mx = map.getContext('2d');
  let W = 0, H = 0, dpr = 1, sc = 1;
  const px = (lon) => (lon - BOX.lon0) * KX * sc, py = (lat) => (BOX.lat1 - lat) * sc;
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = map.clientWidth; H = W / 1.42;
    map.width = Math.round(W * dpr); map.height = Math.round(H * dpr);
    sc = W / ((BOX.lon1 - BOX.lon0) * KX);
    baseKey = '';
  }

  // marching squares: calls seg(x0,y0,x1,y1) in grid coordinates for one level
  function contour(A, nx, ny, lev, seg) {
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = A[j * nx + i] - lev, b = A[j * nx + i + 1] - lev, c = A[(j + 1) * nx + i + 1] - lev, d = A[(j + 1) * nx + i] - lev;
      const pts = [];
      if ((a > 0) !== (b > 0)) pts.push([i + a / (a - b), j]);
      if ((b > 0) !== (c > 0)) pts.push([i + 1, j + b / (b - c)]);
      if ((c > 0) !== (d > 0)) pts.push([i + 1 - c / (c - d), j + 1]);
      if ((d > 0) !== (a > 0)) pts.push([i, j + 1 - d / (d - a)]);
      if (pts.length === 2) seg(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
      else if (pts.length === 4) { seg(...pts[0], ...pts[1]); seg(...pts[2], ...pts[3]); }
    }
  }
  function drawContour(ctx, g, A, lev) {
    const r = g.res;
    ctx.beginPath();
    contour(A, g.nx, g.ny, lev, (x0, y0, x1, y1) => {
      ctx.moveTo(px(BOX.lon0 + x0 * r), py(BOX.lat0 + y0 * r));
      ctx.lineTo(px(BOX.lon0 + x1 * r), py(BOX.lat0 + y1 * r));
    });
    ctx.stroke();
  }

  // places where both remembered numbers match (crossings of the two thick lines)
  function matches(g, tgt) {
    const out = [];
    for (let j = 0; j < g.ny - 1; j++) for (let i = 0; i < g.nx - 1; i++) {
      let sI = 0, sF = 0;
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const k = (j + dj) * g.nx + i + di;
        sI |= g.I[k] > tgt.I ? 1 : 2; sF |= g.F[k] > tgt.F ? 1 : 2;
      }
      if (sI !== 3 || sF !== 3) continue;
      // Newton on the grid from the cell centre
      let lat = BOX.lat0 + (j + 0.5) * g.res, lon = BOX.lon0 + (i + 0.5) * g.res, ok = false;
      for (let it = 0; it < 12; it++) {
        const v = Nav.sample(g, lat, lon), s = Nav.slopes(g, lat, lon);
        const [a, b] = s.I, [c, d] = s.F, det = a * d - b * c;
        const dI = tgt.I - v.I, dF = tgt.F - v.F;
        const dx = (d * dI - b * dF) / det, dy = (-c * dI + a * dF) / det;
        lat += dy / 110.57; lon += dx / (111.32 * Math.cos(lat * Math.PI / 180));
        if (Math.hypot(dx, dy) < 0.5) { ok = true; break; }
      }
      if (!ok || Math.abs(lat - (BOX.lat0 + (j + 0.5) * g.res)) > 1.5 || Math.abs(lon - (BOX.lon0 + (i + 0.5) * g.res)) > 1.5) continue;
      if (lat < BOX.lat0 || lat > BOX.lat1 || lon < BOX.lon0 || lon > BOX.lon1) continue;
      if (out.some(p => Nav.kmBetween(p.lat, p.lon, lat, lon) < 60)) continue;
      out.push({ lat, lon });
    }
    return out;
  }

  // ---------- base layer ----------
  const base = document.createElement('canvas'), bx = base.getContext('2d');
  let baseKey = '', curMatches = [], target = null;
  function targetFor() { return Nav.sample(grid(S.imp), HOME.lat, HOME.lon); }
  function drawBase() {
    const key = [S.year, S.imp, S.shade, W, C.sea].join('|');
    if (key === baseKey) return;
    baseKey = key;
    base.width = map.width; base.height = map.height;
    const g = grid(S.year); target = targetFor();
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bx.fillStyle = C.sea; bx.fillRect(0, 0, W, H);
    // weak-crossing shading
    if (S.shade) {
      const t = document.createElement('canvas'); t.width = g.nx; t.height = g.ny;
      const tx = t.getContext('2d'), im = tx.createImageData(g.nx, g.ny);
      const m = C.weak.match(/[\d.]+/g).map(Number);
      for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
        const lat = BOX.lat0 + j * g.res, lon = BOX.lon0 + i * g.res;
        const s = Nav.slopes(g, lat, lon);
        const sn = Math.abs(s.I[0] * s.F[1] - s.I[1] * s.F[0]) / (Math.hypot(...s.I) * Math.hypot(...s.F) + 1e-12);
        const ang = Math.asin(Math.min(1, sn)) * 180 / Math.PI;
        const a = ang >= 20 ? 0 : ang <= 5 ? 1 : (20 - ang) / 15;
        const k = ((g.ny - 1 - j) * g.nx + i) * 4;
        im.data[k] = m[0]; im.data[k + 1] = m[1]; im.data[k + 2] = m[2]; im.data[k + 3] = Math.round(255 * (m[3] ?? 1) * a);
      }
      tx.putImageData(im, 0, 0);
      bx.imageSmoothingEnabled = true;
      const r = g.res;
      bx.drawImage(t, px(BOX.lon0 - r / 2), py(BOX.lat1 + r / 2), (g.nx) * r * KX * sc, (g.ny) * r * sc);
    }
    // graticule
    bx.strokeStyle = C.line; bx.lineWidth = 0.6; bx.beginPath();
    for (let lo = -100; lo <= 0; lo += 20) { bx.moveTo(px(lo), 0); bx.lineTo(px(lo), H); }
    for (let la = 0; la <= 60; la += 20) { bx.moveTo(0, py(la)); bx.lineTo(W, py(la)); }
    bx.stroke();
    // isolines
    bx.lineWidth = 1; bx.globalAlpha = 0.75;
    bx.strokeStyle = C.inc;
    for (let l = -40; l <= 85; l += 5) drawContour(bx, g, g.I, l);
    bx.strokeStyle = C.int;
    for (let l = 20000; l <= 62500; l += 2500) drawContour(bx, g, g.F, l);
    bx.globalAlpha = 1;
    // remembered numbers, thick
    bx.lineWidth = 3;
    bx.strokeStyle = C.inc; drawContour(bx, g, g.I, target.I);
    bx.strokeStyle = C.int; drawContour(bx, g, g.F, target.F);
    // land
    bx.fillStyle = C.land; bx.strokeStyle = C.landedge; bx.lineWidth = 0.8;
    bx.beginPath();
    for (const r of window.LAND) {
      bx.moveTo(px(r[0]), py(r[1]));
      for (let k = 2; k < r.length; k += 2) bx.lineTo(px(r[k]), py(r[k + 1]));
      bx.closePath();
    }
    bx.fill(); bx.stroke();
    // labels
    bx.fillStyle = C.mute; bx.font = '11px "Work Sans",sans-serif';
    for (let la = 20; la <= 60; la += 20) bx.fillText(la + '°N', 4, py(la) - 3);
    for (let lo = -80; lo <= -20; lo += 20) bx.fillText(-lo + '°W', px(lo) + 3, H - 5);
    // matches
    curMatches = matches(g, target);
    bx.lineWidth = 2.5; bx.strokeStyle = C.ink;
    for (const m of curMatches) {
      const x = px(m.lon), y = py(m.lat), r = 6;
      bx.beginPath(); bx.moveTo(x - r, y - r); bx.lineTo(x + r, y + r); bx.moveTo(x + r, y - r); bx.lineTo(x - r, y + r); bx.stroke();
    }
    // home
    bx.fillStyle = C.home; bx.strokeStyle = '#22190a'; bx.lineWidth = 1.5;
    bx.beginPath(); bx.arc(px(HOME.lon), py(HOME.lat), 6, 0, 7); bx.fill(); bx.stroke();
  }

  // ---------- drawing ----------
  function outcome(t) {
    if (t.state === 'swimming') return 'swimming';
    if (t.state !== 'arrived') return 'lost';
    return Nav.kmBetween(t.lat, t.lon, HOME.lat, HOME.lon) < 50 ? 'home' : 'elsewhere';
  }
  function drawMap() {
    if (!W) return;
    drawBase();
    mx.setTransform(1, 0, 0, 1, 0, 0);
    mx.drawImage(base, 0, 0);
    mx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = { home: C.ok, elsewhere: C.warn, lost: C.bad, swimming: C.path };
    mx.lineWidth = fleetMode ? 1 : 2;
    mx.globalAlpha = fleetMode ? 0.45 : 0.95;
    for (const t of turtles) {
      mx.strokeStyle = C.path;
      mx.beginPath();
      const p = t.path;
      mx.moveTo(px(p[0][1]), py(p[0][0]));
      for (let k = 1; k < p.length; k++) mx.lineTo(px(p[k][1]), py(p[k][0]));
      mx.stroke();
    }
    mx.globalAlpha = 1;
    for (const t of turtles) {
      const o = outcome(t);
      mx.fillStyle = col[o];
      // start dot shows the result
      mx.beginPath(); mx.arc(px(t.path[0][1]), py(t.path[0][0]), fleetMode ? 3.2 : 4.5, 0, 7); mx.fill();
      // the turtle itself
      mx.strokeStyle = C.card; mx.lineWidth = 1.2;
      mx.beginPath(); mx.arc(px(t.lon), py(t.lat), fleetMode ? 3 : 5, 0, 7); mx.fill(); mx.stroke();
    }
  }

  // ---------- turtles ----------
  function release(lat, lon, seed) {
    const [nI, nF] = NOISE[S.noise];
    return Nav.makeTurtle({ lat, lon, target, mode: S.mode, noiseI: nI, noiseF: nF, seed });
  }
  function nearestPlace(lat, lon) {
    let best = null;
    for (const n of Coast.named) { const d = Nav.kmBetween(lat, lon, n.lat, n.lon); if (!best || d < best.d) best = { d, n }; }
    if (best.d < 90) return 'near ' + best.n.name;
    if (Math.abs(lat - 32.3) < 0.6 && Math.abs(lon + 64.8) < 0.8) return 'on Bermuda';
    if (lon < -88 && lat > 25) return 'on the Texas coast';
    return `at ${lat.toFixed(1)}°N ${(-lon).toFixed(1)}°W`;
  }
  function summary() {
    const g = { home: [], elsewhere: [], lost: [], swimming: [] };
    for (const t of turtles) g[outcome(t)].push(t);
    const day = Math.max(...turtles.map(t => t.day));
    if (!fleetMode) {
      const t = turtles[turtles.length - 1];
      const km = Nav.kmBetween(t.lat, t.lon, HOME.lat, HOME.lon);
      if (t.state === 'swimming') return `Day ${t.day}. ${Math.round(km)} km from Melbourne Beach.`;
      if (t.state === 'arrived') return km < 50 ? `Home in ${t.day} days, ${Math.round(km)} km from the beach.`
        : `After ${t.day} days its numbers match, ${nearestPlace(t.lat, t.lon)}: ${Math.round(km)} km from the beach it hatched on.`;
      return t.state === 'lost' ? `Swam off the map after ${t.day} days.` : `Still searching after two years. Its last guess was ${Math.round(t.left)} km away.`;
    }
    const n = turtles.length;
    let s = `Day ${day}. Of ${n}: <b style="color:${C.ok}">${g.home.length} home</b>, <b style="color:${C.warn}">${g.elsewhere.length} somewhere else</b>, <b style="color:${C.bad}">${g.lost.length} lost or gave up</b>`;
    s += g.swimming.length ? `, ${g.swimming.length} still swimming.` : '.';
    if (!g.swimming.length && g.home.length) {
      const d = g.home.map(t => t.day).sort((a, b) => a - b);
      s += ` Median trip home ${d[d.length >> 1]} days.`;
    }
    if (!g.swimming.length && g.elsewhere.length) {
      const la = g.elsewhere.map(t => t.lat).sort((a, b) => a - b), lo = g.elsewhere.map(t => t.lon).sort((a, b) => a - b);
      const m = [la[la.length >> 1], lo[lo.length >> 1]];
      s += ` Most of the others arrived ${nearestPlace(...m)}, ${Math.round(Nav.kmBetween(...m, HOME.lat, HOME.lon))} km from home.`;
    }
    return s;
  }
  function tick() {
    const g = grid(S.year);
    const per = fleetMode ? 6 : 2;
    let any = false;
    for (const t of turtles) for (let k = 0; k < per && t.state === 'swimming'; k++) { Nav.step(t, g, LAND); }
    any = turtles.some(t => t.state === 'swimming');
    drawMap();
    $('msg').innerHTML = summary();
    $('status').textContent = any ? `Day ${Math.max(...turtles.map(t => t.day))}` : 'Done. Tap the sea for another';
    anim = any ? requestAnimationFrame(tick) : 0;
  }
  function run() { if (!anim) anim = requestAnimationFrame(tick); }
  function clear() { turtles = []; cancelAnimationFrame(anim); anim = 0; $('status').textContent = 'Tap the sea to release a turtle'; drawMap(); }

  function where(e) {
    const r = map.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return { lat: BOX.lat1 - y / sc, lon: BOX.lon0 + x / (KX * sc) };
  }
  map.addEventListener('click', (e) => {
    const { lat, lon } = where(e);
    if (Nav.isLand(LAND, lat, lon)) { $('msg').textContent = 'That is land. Turtles hatch on it but navigate in the sea: tap the water.'; return; }
    if (fleetMode) { turtles = []; fleetMode = false; }
    if (turtles.length > 12) turtles.shift();
    turtles.push(release(lat, lon, (Math.random() * 1e9) | 0));
    $('stories').querySelectorAll('button').forEach(b => b.classList.remove('on'));
    run();
  });
  map.addEventListener('mousemove', (e) => {
    const { lat, lon } = where(e), hv = $('hover');
    if (lat < BOX.lat0 || lat > BOX.lat1 || lon < BOX.lon0 || lon > BOX.lon1) { hv.style.display = 'none'; return; }
    const g = grid(S.year), v = Nav.sample(g, lat, lon), s = Nav.slopes(g, lat, lon);
    const sn = Math.abs(s.I[0] * s.F[1] - s.I[1] * s.F[0]) / (Math.hypot(...s.I) * Math.hypot(...s.F));
    hv.style.display = 'block';
    hv.innerHTML = `${lat.toFixed(1)}°N ${(-lon).toFixed(1)}°W<br><span style="color:${C.inc}">inclination ${v.I.toFixed(1)}°</span> · <span style="color:${C.int}">${Math.round(v.F).toLocaleString('en')} nT</span><br>lines cross at ${(Math.asin(Math.min(1, sn)) * 180 / Math.PI).toFixed(0)}°`;
  });
  map.addEventListener('mouseleave', () => { $('hover').style.display = 'none'; });

  function fleet() {
    fleetMode = true;
    target = targetFor();
    turtles = Nav.fleetStarts(LAND).map(p => release(p.lat, p.lon, p.seed));
    run();
  }
  $('fleet').onclick = () => { $('stories').querySelectorAll('button').forEach(b => b.classList.remove('on')); fleet(); };
  $('clear').onclick = clear;

  // ---------- controls ----------
  function sync() {
    $('year').value = S.year; $('yearV').textContent = S.year;
    $('imp').value = S.imp; $('impV').textContent = S.imp;
    $('noise').value = S.noise; $('shade').checked = S.shade;
    $('mode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === S.mode));
  }
  let slow = 0;
  function fieldChanged() {
    clear();
    $('status').textContent = 'Computing the field…';
    clearTimeout(slow);
    slow = setTimeout(() => { drawMap(); $('status').textContent = 'Tap the sea to release a turtle'; $('msg').textContent = describe(); }, 30);
  }
  function describe() {
    const dy = S.year - S.imp;
    const n = curMatches.length;
    const m = n === 0 ? 'Nowhere on this map has both remembered numbers now.' : n === 1 ? 'One place on the map has both remembered numbers (✕).' : `${n} places on the map have both remembered numbers (✕).`;
    return (dy === 0 ? `Field of ${S.year}. ` : `Remembers ${S.imp}, swims in ${S.year}. `) + m;
  }
  for (const id of ['year', 'imp']) {
    $(id).addEventListener('input', () => { S[id] = +$(id).value; $(id + 'V').textContent = S[id]; fieldChanged(); });
  }
  $('noise').onchange = () => { S.noise = +$('noise').value; };
  $('shade').onchange = () => { S.shade = $('shade').checked; drawMap(); };
  $('mode').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.mode = b.dataset.m; sync();
  });
  const STORIES = {
    '1900': { year: 1900, imp: 1900, mode: 'both', noise: 1 },
    twin: { year: 2025, imp: 2025, mode: 'both', noise: 0 },
    coast: { year: 2025, imp: 2025, mode: 'I', noise: 1 },
    drift: { year: 2025, imp: 1990, mode: 'I', noise: 1 }
  };
  $('stories').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    Object.assign(S, STORIES[b.dataset.story]); sync();
    $('stories').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    clear(); $('status').textContent = 'Computing the field…';
    const r = map.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) map.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { drawMap(); fleet(); }, 30);
  });

  // ---------- coast chart ----------
  const cv = $('coast'), cx = cv.getContext('2d');
  const Y0 = 1900, Y1 = 2030, line = Coast.line, NY = Y1 - Y0 + 1, ND = line.length;
  let CI = null, CF = null; // [year][point]
  function coastData() {
    CI = new Float32Array(NY * ND); CF = new Float32Array(NY * ND);
    for (let y = 0; y < NY; y++) for (let k = 0; k < ND; k++) {
      const f = Field.field(line[k][0], line[k][1], Y0 + y);
      CI[y * ND + k] = f.I; CF[y * ND + k] = f.F;
    }
  }
  const named = Coast.named;
  const sel = $('beach');
  named.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n.name; if (n.name === HOME.name) o.selected = true; sel.appendChild(o); });
  // where a value sits along the coast in year index y (from the table)
  function along(A, y, v) {
    for (let k = 1; k < ND; k++) {
      const a = A[y * ND + k - 1], b = A[y * ND + k];
      if ((a - v) * (b - v) <= 0 && a !== b) return line[k - 1][2] + (v - a) / (b - a) * (line[k][2] - line[k - 1][2]);
    }
    return null;
  }
  function valueAt(A, y, d) {
    for (let k = 1; k < ND; k++) if (line[k][2] >= d) {
      const u = (d - line[k - 1][2]) / (line[k][2] - line[k - 1][2]);
      return A[y * ND + k - 1] * (1 - u) + A[y * ND + k] * u;
    }
    return A[y * ND + ND - 1];
  }
  function placeAt(d) {
    let best = named[0];
    for (const n of named) if (Math.abs(n.d - d) < Math.abs(best.d - d)) best = n;
    return best;
  }
  function drawCoast() {
    if (!CI) return;
    const w = cv.clientWidth, h = w / 1.6, dp = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dp); cv.height = Math.round(h * dp);
    cx.setTransform(dp, 0, 0, dp, 0, 0);
    const L = 112, R = 12, T = 12, B = 30;
    const X = (y) => L + (y - Y0) / (Y1 - Y0) * (w - L - R), Yd = (d) => h - B - d / Coast.length * (h - T - B);
    cx.fillStyle = C.card; cx.fillRect(0, 0, w, h);
    cx.font = '11.5px "Work Sans",sans-serif';
    // axes
    cx.strokeStyle = C.line; cx.lineWidth = 1; cx.fillStyle = C.mute;
    cx.textAlign = 'center';
    for (let y = 1900; y <= 2030; y += 20) { cx.beginPath(); cx.moveTo(X(y), T); cx.lineTo(X(y), h - B); cx.stroke(); if (w > 420 || y % 40 === 20) cx.fillText(y, X(y), h - B + 16); }
    cx.textAlign = 'right';
    const show = ['Miami Beach', 'Melbourne Beach', 'Jacksonville Beach', 'Tybee Island', 'Charleston', 'Cape Fear', 'Cape Hatteras', 'Virginia Beach'];
    for (const n of named) if (show.includes(n.name)) {
      cx.beginPath(); cx.moveTo(L, Yd(n.d)); cx.lineTo(w - R, Yd(n.d)); cx.stroke();
      cx.fillText(n.name, L - 6, Yd(n.d) + 4);
    }
    // isolines over (year, distance)
    const plot = (A, lev) => {
      cx.beginPath();
      contour(A, ND, NY, lev, (k0, y0, k1, y1) => {
        const d0 = interpD(k0), d1 = interpD(k1);
        cx.moveTo(X(Y0 + y0), Yd(d0)); cx.lineTo(X(Y0 + y1), Yd(d1));
      });
      cx.stroke();
    };
    const interpD = (k) => { const i = Math.min(ND - 2, Math.floor(k)), u = k - i; return line[i][2] * (1 - u) + line[i + 1][2] * u; };
    cx.lineWidth = 1; cx.globalAlpha = 0.6;
    cx.strokeStyle = C.inc; for (let l = 50; l <= 72; l += 0.5) plot(CI, l);
    cx.strokeStyle = C.int; for (let l = 40000; l <= 60000; l += 500) plot(CF, l);
    cx.globalAlpha = 1;
    // the turtle
    const b = named[+sel.value], hy = +$('hatch').value, gap = +$('gap').value;
    const ry = Math.min(Y1, hy + gap);
    const iy = hy - Y0;
    const vI = valueAt(CI, iy, b.d), vF = valueAt(CF, iy, b.d);
    const res = {};
    for (const [k, A, v, col] of [['I', CI, vI, C.inc], ['F', CF, vF, C.int]]) {
      cx.strokeStyle = col; cx.lineWidth = 3.5; cx.beginPath();
      let last = null, started = false;
      for (let y = hy; y <= ry; y++) {
        const d = along(A, y - Y0, v);
        if (d === null) { started = false; last = null; continue; }
        if (!started) { cx.moveTo(X(y), Yd(d)); started = true; } else cx.lineTo(X(y), Yd(d));
        last = { y, d };
      }
      cx.stroke();
      const dEnd = along(A, ry - Y0, v);
      if (dEnd !== null) {
        cx.fillStyle = col; cx.beginPath(); cx.arc(X(ry), Yd(dEnd), 5, 0, 7); cx.fill();
        res[k] = { d: dEnd - b.d, at: placeAt(dEnd) };
      } else {
        // off the coast: which end?
        const lo = A[(ry - Y0) * ND], hi = A[(ry - Y0) * ND + ND - 1];
        const north = (v - lo) * (hi - lo) > 0;
        res[k] = { off: north ? 'north' : 'south' };
      }
    }
    cx.fillStyle = C.home; cx.strokeStyle = '#22190a'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.arc(X(hy), Yd(b.d), 6, 0, 7); cx.fill(); cx.stroke();
    cx.strokeStyle = C.mute; cx.setLineDash([4, 4]); cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(X(ry), T); cx.lineTo(X(ry), h - B); cx.stroke(); cx.setLineDash([]);
    // readouts
    $('hatchV').textContent = hy;
    $('gapV').textContent = gap + ' years' + (hy + gap > Y1 ? ` (shown to ${Y1})` : '');
    for (const k of ['I', 'F']) {
      const r = res[k];
      $('miss' + k).textContent = r.off ? `off the coast` : Math.abs(r.d) < 10 ? 'still home' : `${Math.round(Math.abs(r.d))} km ${r.d > 0 ? 'north' : 'south'}`;
      $('miss' + k).title = r.off ? '' : 'near ' + r.at.name;
    }
    const fmt = (r) => r.off ? `nowhere on this coast (it has moved off the ${r.off} end)` : `near ${r.at.name}`;
    $('missNote').textContent = `In ${ry}, ${b.name}'s ${hy} inclination is ${fmt(res.I)}; its ${hy} intensity is ${fmt(res.F)}.`;
  }
  function averages() {
    const mb = named.find(n => n.name === HOME.name), tb = $('avg').querySelector('tbody');
    tb.innerHTML = '';
    for (const gap of [20, 35]) {
      const cells = [];
      for (const A of [CI, CF]) {
        let s = 0, n = 0, off = 0;
        for (let y = 1900; y + gap <= 2025; y++) {
          const v = valueAt(A, y - Y0, mb.d), d = along(A, y + gap - Y0, v);
          if (d === null) { off++; continue; }
          s += Math.abs(d - mb.d); n++;
        }
        cells.push(`${Math.round(s / n)} km` + (off ? ` <span class="note">(${off} of ${n + off} years off the coast, left out)</span>` : ''));
      }
      tb.insertAdjacentHTML('beforeend', `<tr><td>back after ${gap} years (hatched 1900–${2025 - gap})</td><td class="n">${cells[0]}</td><td class="n">${cells[1]}</td></tr>`);
    }
  }
  for (const id of ['hatch', 'gap']) $(id).addEventListener('input', drawCoast);
  sel.addEventListener('change', drawCoast);

  // ---------- start ----------
  sync();
  size();
  requestAnimationFrame(() => {
    drawMap(); $('msg').textContent = describe() + ' Tap the sea to let a turtle go.';
    setTimeout(() => { coastData(); drawCoast(); averages(); }, 50);
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); drawMap(); drawCoast(); }, 120); });
  window.__tp = { S, turtles: () => turtles, fleet, grid, matches, targetFor, coastRes: () => ({ I: $('missI').textContent, F: $('missF').textContent, note: $('missNote').textContent }) };
})();
