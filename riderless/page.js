// Nobody riding: the page. The physics is in bike.js; this file draws it.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  // ---------- theme ----------
  $('theme').onclick = () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = root.dataset.theme || (dark ? 'dark' : 'light');
    root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    readColours(); drawEig(); drawWorld(); drawStrip();
  };
  const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
  const col = {};
  function css(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
  function readColours() { for (const k of ['ink', 'mute', 'line', 'card', 'ground', 'grid', 'acc', 'blue', 'ok', 'okbg', 'bg']) col[k] = css('--' + k); }
  readColours();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); drawEig(); });

  // ---------- the bicycle being simulated ----------
  const PRESETS = {
    bench: () => Bike.clone(Bike.BENCHMARK),
    nogyro: () => Object.assign(Bike.clone(Bike.BENCHMARK), { IFyy: 0, name: 'Benchmark, front wheel spin cancelled' }),
    notrail: () => Object.assign(Bike.clone(Bike.BENCHMARK), { c: 0, name: 'Benchmark with no trail' }),
    tms: () => Bike.clone(Bike.TMS),
  };
  let base = PRESETS.bench();   // the preset before the knobs
  let P = Bike.clone(base);     // with the knobs applied
  let mats = Bike.matrices(P);
  let g = 9.81;
  let v = 5;
  let sys = Bike.system(mats, v, g);
  let windowList = [];

  const knobs = { trail: null, gyro: 100, rgyro: 100, tilt: null, front: 0, rider: 0 };
  function resetKnobs() {
    knobs.trail = base.c * 100; knobs.gyro = 100; knobs.rgyro = 100; knobs.tilt = base.lambda * 180 / Math.PI; knobs.front = 0; knobs.rider = 0;
    $('kTrail').value = knobs.trail; $('kGyro').value = 100; $('kRGyro').value = 100; $('kTilt').value = knobs.tilt; $('kFront').value = 0; $('kRider').value = 0;
  }
  function applyKnobs() {
    P = Bike.clone(base);
    P.c = knobs.trail / 100;
    P.IFyy = base.IFyy * knobs.gyro / 100;
    P.IRyy = base.IRyy * knobs.rgyro / 100;
    P.lambda = knobs.tilt * Math.PI / 180;
    P.xH = base.xH + knobs.front / 100;
    P.zB = base.zB - knobs.rider / 100;
    mats = Bike.matrices(P);
    windowList = Bike.stableWindow(mats, g, 10);
    sys = Bike.system(mats, v, g);
    $('oTrail').textContent = fmt(knobs.trail, 1) + ' cm';
    $('oGyro').textContent = knobs.gyro + '%';
    $('oRGyro').textContent = knobs.rgyro + '%';
    $('oTilt').textContent = fmt(knobs.tilt, 1) + '°';
    $('oFront').textContent = (knobs.front > 0 ? '+' : '') + knobs.front + ' cm';
    $('oRider').textContent = (knobs.rider > 0 ? '+' : '') + knobs.rider + ' cm';
    $('oG').textContent = '';
    $('baseName').textContent = base.name;
    const w = windowList.filter(([a, b]) => b > 0.05);
    if (!w.length) { $('win').textContent = 'never'; $('winKmh').textContent = 'At no speed up to 10 m/s does every motion die away.'; }
    else {
      const t = w.map(([a, b]) => `${fmt(a, 2)} to ${b === Infinity ? '10+' : fmt(b, 2)} m/s`).join(', ');
      $('win').textContent = t;
      $('winKmh').textContent = w.map(([a, b]) => `${Math.round(a * 3.6)} to ${b === Infinity ? 'over 36' : Math.round(b * 3.6)} km/h`).join(', ');
    }
    describeMode(); drawEig();
  }
  const px = (cv, n) => Math.round(n * Math.max(1, 0.5 * cv.width / (cv.clientWidth || cv.width)));
  const fmt = (x, d) => x.toFixed(d).replace('-', '−');

  // ---------- simulation state ----------
  const S = { x: [0, 0, 0, 0], X: 0, Y: 0, psi: 0, t: 0, roll: 0, running: false, down: '', hist: [], track: [] };
  let camPsi = 0;
  function launch() {
    S.x = [0, 0, 0.5, 0]; S.X = 0; S.Y = 0; S.psi = 0; S.t = 0; S.roll = 0; S.down = ''; S.hist = []; S.track = [[0, 0]];
    camPsi = 0; S.running = true; lastT = null; setStatus();
  }
  function nudge(dir) {
    if (!S.running) { launch(); S.x[2] = 0.5 * dir; return; }
    S.x[2] += 0.5 * dir;
  }

  function stepSim(dt) {
    const sub = 8, h = dt / sub;
    for (let i = 0; i < sub && !S.down; i++) {
      S.x = Bike.step(sys, S.x, h, [0, 0]);
      const [phi, del, , ddel] = S.x;
      // heading and position of the rear contact point (Meijaard et al. 2007, eq. 3.1)
      S.psi += h * (v * del + P.c * ddel) * Math.cos(P.lambda) / P.w;
      S.X += h * v * Math.cos(S.psi); S.Y += h * v * Math.sin(S.psi);
      S.roll += h * v; S.t += h;
      if (Math.abs(phi) > Math.PI / 6) S.down = 'lean';
      else if (Math.abs(del) > 70 * Math.PI / 180) S.down = 'steer';
      else if (!isFinite(phi)) S.down = 'lean';
    }
    camPsi += (S.psi - camPsi) * Math.min(1, dt * 1.5);  // the camera follows the heading smoothly
    S.hist.push([S.t, S.x[0], S.x[1]]);
    while (S.hist.length && S.hist[0][0] < S.t - 8) S.hist.shift();
    const last = S.track[S.track.length - 1];
    if (Math.hypot(S.X - last[0], S.Y - last[1]) > 0.05) { S.track.push([S.X, S.Y]); if (S.track.length > 3000) S.track.shift(); }
    if (S.down) { S.running = false; setStatus(); }
  }
  function setStatus() {
    const st = $('status');
    if (S.down) {
      st.textContent = S.down === 'lean' ? `Down after ${fmt(S.t, 1)} s (leaned past 30°)` : `Down after ${fmt(S.t, 1)} s (bars swung past 70°)`;
      st.className = 'status bad';
    } else if (S.running) {
      const calm = S.t > 1.5 && Math.abs(S.x[0]) < 0.005 && Math.abs(S.x[2]) < 0.01;
      st.textContent = calm ? `Upright, ${fmt(S.t, 0)} s, ${Math.round(Math.hypot(S.X, S.Y))} m` : `Rolling, ${fmt(S.t, 1)} s`;
      st.className = calm ? 'status ok' : 'status';
    } else { st.textContent = 'Ready: press Launch'; st.className = 'status'; }
  }

  // ---------- 3D drawing of the bike ----------
  const world = $('world'), wctx = world.getContext('2d');
  function rotAxis(p, o, u, a) { // rotate p about the line through o with unit direction u by angle a
    const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2];
    const c = Math.cos(a), s = Math.sin(a), d = u[0] * x + u[1] * y + u[2] * z;
    const cx = u[1] * z - u[2] * y, cy = u[2] * x - u[0] * z, cz = u[0] * y - u[1] * x;
    return [o[0] + x * c + cx * s + u[0] * d * (1 - c), o[1] + y * c + cy * s + u[1] * d * (1 - c), o[2] + z * c + cz * s + u[2] * d * (1 - c)];
  }
  // Build the bike's lines in its own frame (x forward, y right, z down), already steered.
  function bikeGeometry(del, roll) {
    const { w, c, lambda: L, rR, rF, xB, zB, xH, zH, mB, mH } = P;
    const k = w / 1.02;
    const u = [Math.sin(L), 0, Math.cos(L)];
    const S0 = [w + c, 0, 0];
    const onAxis = (hgt) => [S0[0] - hgt * Math.tan(L), 0, -hgt];
    const steer = (p) => rotAxis(p, S0, u, del);
    const top = Math.max(2.6 * rF, -zH + 0.22 * k, -zB * 0.75);
    const crown = Math.max(rF + 0.16 * k, rF * 1.8);
    const lines = [], frontLines = [];
    const circle = (cx, cz, r, n = 36) => { const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; pts.push([cx + r * Math.cos(a), 0, cz + r * Math.sin(a)]); } return pts; };
    const spokes = (cx, cz, r, rot) => { const out = []; for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; out.push([[cx, 0, cz], [cx + r * Math.cos(a), 0, cz + r * Math.sin(a)]]); } return out; };
    const rAx = [0, 0, -rR], fAx = [w, 0, -rF];
    const headTop = onAxis(top), headLow = onAxis(crown + 0.04 * k);
    // rear frame
    lines.push({ pts: circle(0, -rR, rR), wd: 3.2 });
    for (const s of spokes(0, -rR, rR, roll / Math.max(rR, 1e-3))) lines.push({ pts: s, wd: 1, faint: true });
    lines.push({ pts: [rAx, headLow], wd: 3.4 });
    lines.push({ pts: [rAx, [xB, 0, zB * 0.92], headTop], wd: 3.4 });
    lines.push({ pts: [headLow, headTop], wd: 4.5 });
    const masses = [{ p: [xB, 0, zB], m: mB }];
    // front assembly (steered)
    const crownP = onAxis(crown);
    const fl = [];
    fl.push({ pts: circle(w, -rF, rF), wd: 3.2 });
    for (const s of spokes(w, -rF, rF, roll / Math.max(rF, 1e-3))) fl.push({ pts: s, wd: 1, faint: true });
    fl.push({ pts: [fAx, crownP], wd: 3 });
    fl.push({ pts: [crownP, onAxis(top + 0.06 * k)], wd: 3 });
    const bar = onAxis(top + 0.06 * k), hb = 0.27 * k;
    fl.push({ pts: [[bar[0] - 0.08 * k, -hb, bar[2]], [bar[0] + 0.02 * k, -hb * 0.6, bar[2]], [bar[0] + 0.02 * k, hb * 0.6, bar[2]], [bar[0] - 0.08 * k, hb, bar[2]]], wd: 3 });
    fl.push({ pts: [crownP, [xH, 0, zH]], wd: 1.5, faint: true });
    for (const l of fl) lines.push({ ...l, pts: l.pts.map(steer) });
    masses.push({ p: steer([xH, 0, zH]), m: mH, front: true });
    // the steering axis itself, dashed, down to the road
    lines.push({ pts: [onAxis(top + 0.18 * k), S0], wd: 1.2, dash: true });
    return { lines, masses, k };
  }
  function toWorld(p, phi) {
    // lean about the x axis (the line along the ground through the rear contact), then heading, then position
    const y = p[1] * Math.cos(phi) - p[2] * Math.sin(phi), z = p[1] * Math.sin(phi) + p[2] * Math.cos(phi);
    const c = Math.cos(S.psi), s = Math.sin(S.psi);
    return [S.X + p[0] * c - y * s, S.Y + p[0] * s + y * c, z];
  }
  function camera(k) {
    const kk = Math.max(k, 0.6), back = 2.6 * kk, up = 1.25 * kk, side = -2.6 * kk;
    const c = Math.cos(camPsi), s = Math.sin(camPsi);
    const ax = S.X + 0.5 * P.w * c, ay = S.Y + 0.5 * P.w * s;  // looks at the middle of the bike
    const eye = [ax - back * c - side * s, ay - back * s + side * c, -up];
    const look = [ax + 0.3 * c, ay + 0.3 * s, -0.42 * kk];
    let f = [look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]]; const fl = Math.hypot(...f); f = f.map(x => x / fl);
    const upW = [0, 0, -1];
    let r = [f[1] * upW[2] - f[2] * upW[1], f[2] * upW[0] - f[0] * upW[2], f[0] * upW[1] - f[1] * upW[0]]; const rl = Math.hypot(...r); r = r.map(x => x / rl);
    const uu = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const W = world.width, H = world.height, foc = 1.05 * W;
    return (p) => {
      const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
      const zc = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
      if (zc < 0.1) return null;
      const xc = d[0] * r[0] + d[1] * r[1] + d[2] * r[2], yc = d[0] * uu[0] + d[1] * uu[1] + d[2] * uu[2];
      return [W / 2 + foc * xc / zc, H * 0.52 - foc * yc / zc, zc];
    };
  }
  function drawWorld() {
    const W = world.width, H = world.height, ctx = wctx;
    ctx.fillStyle = col.ground; ctx.fillRect(0, 0, W, H);
    const geo = bikeGeometry(S.x[1], S.roll);
    const proj = camera(geo.k);
    // ground grid, one metre squares around the bike
    ctx.lineWidth = 1;
    const gx = Math.round(S.X), gy = Math.round(S.Y), R = 26;
    ctx.strokeStyle = col.grid;
    const seg = (a, b) => { const n = 26; let prev = null; ctx.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n; const q = proj([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]); if (q && prev) ctx.lineTo(q[0], q[1]); else if (q) ctx.moveTo(q[0], q[1]); prev = q; } ctx.stroke(); };
    // sky band above the horizon, then the grid fading with distance
    const hz = proj([S.X + 400 * Math.cos(camPsi), S.Y + 400 * Math.sin(camPsi), 0]);
    if (hz) { const gr = ctx.createLinearGradient(0, 0, 0, hz[1]); gr.addColorStop(0, col.bg); gr.addColorStop(1, col.ground); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, hz[1]); }
    for (let i = -R; i <= R; i++) {
      ctx.globalAlpha = Math.max(0.15, 1 - Math.abs(i) / R);
      seg([gx + i, gy - R], [gx + i, gy + R]); seg([gx - R, gy + i], [gx + R, gy + i]);
    }
    ctx.globalAlpha = 1;
    // track
    if (S.track.length > 1) {
      ctx.strokeStyle = col.acc; ctx.globalAlpha = .55; ctx.lineWidth = 2.5; ctx.beginPath(); let on = false;
      for (const [x, y] of S.track.concat([[S.X, S.Y]])) { const q = proj([x, y, 0]); if (!q) { on = false; continue; } on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true; }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // shadow (straight down onto the road)
    const phi = S.x[0];
    ctx.strokeStyle = col.ink; ctx.globalAlpha = .12; ctx.lineCap = 'round';
    for (const l of geo.lines) { if (l.faint || l.dash) continue; ctx.lineWidth = l.wd * 1.6; ctx.beginPath(); let on = false; for (const p of l.pts) { const w3 = toWorld(p, phi); const q = proj([w3[0] + 0.25 * w3[2], w3[1], 0]); if (!q) { on = false; continue; } on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true; } ctx.stroke(); }
    ctx.globalAlpha = 1;
    // bike: sort the masses with the lines by depth roughly (lines first, masses on top)
    for (const l of geo.lines) {
      ctx.strokeStyle = l.dash ? col.mute : col.ink; ctx.globalAlpha = l.faint ? .45 : 1; ctx.lineWidth = l.wd * scaleFor(proj, l.pts[0], phi);
      ctx.setLineDash(l.dash ? [6, 6] : []);
      ctx.beginPath(); let on = false;
      for (const p of l.pts) { const q = proj(toWorld(p, phi)); if (!q) { on = false; continue; } on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true; }
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    for (const m of geo.masses) {
      if (!m.m) continue;
      const q = proj(toWorld(m.p, phi)); if (!q) continue;
      const r = 0.03 * Math.cbrt(m.m) * 1.05 * world.width / q[2];
      ctx.fillStyle = m.front ? col.blue : col.acc; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = col.card; ctx.font = `600 ${Math.max(11, Math.min(18, r * 0.55))}px Work Sans, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (r > 22) ctx.fillText(Math.round(m.m * 10) / 10 + ' kg', q[0], q[1]);
    }
    // readout
    ctx.fillStyle = col.mute; ctx.font = `600 ${px(world, 22)}px Work Sans, sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`lean ${fmt(S.x[0] * 180 / Math.PI, 1)}°   steer ${fmt(S.x[1] * 180 / Math.PI, 1)}°`, W - 22, H - 20);
  }
  function scaleFor(proj, p, phi) { const q = proj(toWorld(p, phi)); return q ? Math.max(0.6, Math.min(2.2, 3.4 / q[2])) : 1; }

  // ---------- lean / steer strip ----------
  const strip = $('strip'), sctx = strip.getContext('2d');
  function drawStrip() {
    const W = strip.width, H = strip.height, ctx = sctx;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.fillStyle = col.mute; ctx.font = `${px(strip, 20)}px Work Sans, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('±15°', 6, 4);
    if (S.hist.length < 2) return;
    const t1 = S.t, sc = (H / 2 - 6) / (Math.PI / 12);
    for (const [i, c] of [[2, col.blue], [1, col.acc]]) {
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath();
      S.hist.forEach((h, j) => { const x = W - (t1 - h[0]) / 8 * W, y = H / 2 - Math.max(-1.1, Math.min(1.1, h[i] * sc / (H / 2 - 6))) * (H / 2 - 6); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    }
  }

  // ---------- eigenvalue chart ----------
  const eig = $('eig'), ectx = eig.getContext('2d');
  const VMAX = 10, YMAX = 10;
  function drawEig() {
    const W = eig.width, H = eig.height, ctx = ectx;
    const L = 70, Rr = 20, T = 20, B = 60;
    const X = (vv) => L + (W - L - Rr) * vv / VMAX, Y = (y) => T + (H - T - B) * (1 - (y + YMAX) / (2 * YMAX));
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = col.okbg;
    for (const [a, b] of windowList) ctx.fillRect(X(a), T, X(Math.min(b, VMAX)) - X(a), H - T - B);
    ctx.strokeStyle = col.line; ctx.lineWidth = 1.2; ctx.fillStyle = col.mute; ctx.font = `${px(eig, 20)}px Work Sans, sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let y = -YMAX; y <= YMAX; y += 5) { ctx.beginPath(); ctx.moveTo(L, Y(y)); ctx.lineTo(W - Rr, Y(y)); ctx.stroke(); ctx.fillText(String(y).replace('-', '−'), L - 10, Y(y)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let x = 0; x <= VMAX; x += 2) ctx.fillText(x, X(x), H - B + 10);
    ctx.fillText('speed (m/s)', (L + W) / 2, H - B + 34);
    ctx.save(); ctx.translate(18, (T + H - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('rate (1/s)', 0, -8); ctx.restore();
    ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(W - Rr, Y(0)); ctx.stroke();
    for (let i = 0; i <= 400; i++) {
      const vv = VMAX * i / 400, e = Bike.eigen(mats, vv, g);
      for (const z of e) {
        if (Math.abs(z.re) <= YMAX) { ctx.fillStyle = col.acc; ctx.beginPath(); ctx.arc(X(vv), Y(z.re), 3, 0, 7); ctx.fill(); }
        if (z.im > 0 && z.im <= YMAX) { ctx.strokeStyle = col.blue; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(vv), Y(z.im), 2.6, 0, 7); ctx.stroke(); }
      }
    }
    ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(X(v), T); ctx.lineTo(X(v), H - B); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = col.ink; ctx.textAlign = v > 7 ? 'right' : 'left'; ctx.textBaseline = 'top'; ctx.font = `600 ${px(eig, 20)}px Work Sans, sans-serif`;
    ctx.fillText(fmt(v, 1) + ' m/s', X(v) + (v > 7 ? -8 : 8), T + 4);
  }
  function setSpeedFromChart(e) {
    const r = eig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * eig.width;
    const vv = Math.max(0, Math.min(VMAX, (x - 70) / (eig.width - 90) * VMAX));
    setSpeed(Math.round(vv * 10) / 10);
  }
  let dragging = false;
  eig.addEventListener('pointerdown', (e) => { dragging = true; eig.setPointerCapture(e.pointerId); setSpeedFromChart(e); });
  eig.addEventListener('pointermove', (e) => { if (dragging) setSpeedFromChart(e); });
  for (const t of ['pointerup', 'pointercancel']) eig.addEventListener(t, () => { dragging = false; });
  eig.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { setSpeed(Math.min(10, v + 0.1)); e.preventDefault(); } if (e.key === 'ArrowLeft') { setSpeed(Math.max(0, v - 0.1)); e.preventDefault(); } });

  function describeMode() {
    const e = Bike.eigen(mats, v, g);
    const top = e[0];
    let t;
    if (top.re < 0) {
      const slow = Math.max(...e.map(z => z.re));
      t = `<b style="color:var(--ok)">Self-stable.</b> Every motion dies away; the slowest halves every ${fmt(Math.log(2) / -slow, 1)} s.`;
    } else {
      const dbl = Math.log(2) / top.re, osc = e.find(z => z.re > 0 && z.im);
      if (osc && osc.re >= top.re - 1e-9) t = `<b style="color:var(--bad)">Weave grows.</b> Lean and steer swing together every ${fmt(2 * Math.PI / Math.abs(osc.im), 1)} s, and the swing doubles every ${fmt(dbl, 1)} s.`;
      else if (v < 1e-9 || e.filter(z => z.re > 0).length > 1) t = `<b style="color:var(--bad)">Falls over</b> like a parked bike: the lean doubles every ${fmt(dbl, 2)} s.`;
      else t = `<b style="color:var(--bad)">Capsize.</b> No swinging: it leans slowly into a tightening spiral, the lean doubling every ${fmt(dbl, 1)} s.`;
    }
    $('mode').innerHTML = t;
  }

  // ---------- controls ----------
  function setSpeed(vv) {
    v = vv; $('v').value = vv; $('vOut').textContent = fmt(vv, 1) + ' m/s';
    sys = Bike.system(mats, v, g); describeMode(); drawEig();
  }
  $('v').addEventListener('input', () => setSpeed(+$('v').value));
  $('go').onclick = launch;
  $('nudgeL').onclick = () => nudge(-1);
  $('nudgeR').onclick = () => nudge(1);
  let slow = false;
  $('slow').onclick = () => { slow = !slow; $('slow').classList.toggle('on', slow); $('slow').setAttribute('aria-pressed', slow); };
  world.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { nudge(-1); e.preventDefault(); } if (e.key === 'ArrowRight') { nudge(1); e.preventDefault(); } if (e.key === ' ') { launch(); e.preventDefault(); } });
  // a click, not a press: a finger that only scrolls past shouldn't shove the bike
  world.addEventListener('click', (e) => { const r = world.getBoundingClientRect(); nudge(e.clientX - r.left < r.width / 2 ? -1 : 1); });
  $('preset').addEventListener('change', () => {
    base = PRESETS[$('preset').value](); resetKnobs(); applyKnobs();
    if ($('preset').value === 'tms' && (v < 2.5 || v > 6)) setSpeed(3); else setSpeed(v);
    launch();
  });
  const knobMap = { kTrail: 'trail', kGyro: 'gyro', kRGyro: 'rgyro', kTilt: 'tilt', kFront: 'front', kRider: 'rider' };
  for (const [id, k] of Object.entries(knobMap)) $(id).addEventListener('input', () => { knobs[k] = +$(id).value; applyKnobs(); });
  $('kG').addEventListener('change', () => { g = +$('kG').value; applyKnobs(); });
  $('reset').onclick = () => { resetKnobs(); $('kG').value = '9.81'; g = 9.81; applyKnobs(); };

  // ---------- loop ----------
  let lastT = null;
  function frame(now) {
    if (S.running) {
      const dt = lastT == null ? 1 / 60 : Math.min(0.05, (now - lastT) / 1000);
      stepSim(dt * (slow ? 0.25 : 1));
      setStatusThrottled(now);
    }
    lastT = now;
    drawWorld(); drawStrip();
    requestAnimationFrame(frame);
  }
  let lastStatus = 0;
  function setStatusThrottled(now) { if (now - lastStatus > 200) { lastStatus = now; setStatus(); } }

  // test hook: step the simulation without the clock
  window.__riderless = { launch, nudge, setSpeed, stepSim, S, get P() { return P; }, get windowList() { return windowList; }, drawWorld, drawStrip, setStatus,
    preset(name) { $('preset').value = name; $('preset').dispatchEvent(new Event('change')); } };

  resetKnobs(); applyKnobs(); setSpeed(5); launch();
  requestAnimationFrame(frame);
})();
