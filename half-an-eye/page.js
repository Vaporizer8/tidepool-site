// Half an eye: the page. Optics and arithmetic live in eye.js.
(function () {
  'use strict';
  const E = window.Eye, $ = id => document.getElementById(id);
  const DEG = Math.PI / 180;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- theme ----------
  $('theme').onclick = () => {
    const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = root.dataset.theme || (dark ? 'dark' : 'light');
    root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    redrawAll();
  };
  // canvas can't read light-dark(), so let the browser resolve each colour on a probe element
  const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
  const css = name => { probe.style.color = `var(${name})`; return getComputedStyle(probe).color || '#888'; };
  const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

  // ---------- helpers ----------
  const fmtInt = x => Math.round(x).toLocaleString('en-GB');
  function fmtBig(x) {
    if (x < 1e4) return x < 10 ? x.toFixed(1) : fmtInt(x);
    if (x < 1e6) return fmtInt(x);
    if (x < 1e9) return (x / 1e6).toFixed(x < 1e7 ? 2 : 1) + ' million';
    return (x / 1e9).toFixed(1) + ' billion';
  }
  const lightI = x => Math.pow(10, 2 * x);           // slider holds log10 √I
  function lightWord(x) {
    const w = x < 1.2 ? 'deep shade' : x < 1.8 ? 'dusk' : x < 2.6 ? 'daylight' : 'bright sun';
    return w + ', √I = ' + fmtInt(Math.pow(10, x));
  }
  let seed = 12345;
  const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

  // ---------- the scene ----------
  const VW = 320, VH = 240, FOV = 100 * DEG, PXR = VW / FOV;   // pixels per radian
  const sc = document.createElement('canvas'); sc.width = VW; sc.height = VH;
  const sx = sc.getContext('2d', { willReadFrequently: true });
  function drawScene(t) {
    const g = sx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#8fd6d8'); g.addColorStop(0.55, '#2f8a96'); g.addColorStop(1, '#123f4a');
    sx.fillStyle = g; sx.fillRect(0, 0, VW, VH);
    // shafts of light
    sx.save(); sx.globalAlpha = 0.12; sx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { const x = 40 + i * 80 + 10 * Math.sin(t * 0.3 + i); sx.beginPath(); sx.moveTo(x, 0); sx.lineTo(x + 26, 0); sx.lineTo(x - 30, VH * 0.8); sx.lineTo(x - 50, VH * 0.8); sx.fill(); }
    sx.restore();
    // sand and rocks
    sx.fillStyle = '#b9a372'; sx.beginPath(); sx.moveTo(0, 190); sx.quadraticCurveTo(160, 172, 320, 192); sx.lineTo(320, 240); sx.lineTo(0, 240); sx.fill();
    sx.fillStyle = '#3b3226';
    sx.beginPath(); sx.ellipse(40, 200, 70, 46, 0, 0, Math.PI * 2); sx.fill();
    sx.beginPath(); sx.ellipse(300, 214, 60, 40, 0, 0, Math.PI * 2); sx.fill();
    sx.fillStyle = '#4c4232'; sx.beginPath(); sx.ellipse(80, 214, 40, 24, 0, 0, Math.PI * 2); sx.fill();
    // kelp
    sx.strokeStyle = '#4f7a2a'; sx.lineWidth = 5; sx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x0 = 120 + i * 22; sx.beginPath(); sx.moveTo(x0, 196);
      for (let y = 196, k = 0; y > 70; y -= 14, k++) sx.lineTo(x0 + 8 * Math.sin(t * 0.8 + k * 0.6 + i), y);
      sx.stroke();
    }
    // anemone
    sx.fillStyle = '#ff7a8a';
    sx.beginPath(); sx.ellipse(238, 194, 16, 9, 0, 0, Math.PI * 2); sx.fill();
    sx.strokeStyle = '#ff9aa6'; sx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); sx.beginPath(); sx.moveTo(238, 190); sx.lineTo(238 - 24 * Math.cos(a) + 2 * Math.sin(t + i), 190 - 18 * Math.sin(a)); sx.stroke(); }
    // a fish passing, every 12 s
    const ph = reduce ? 0.45 : (t % 12) / 9;
    if (ph < 1) {
      const fx = -70 + ph * 460, fy = 96 + 14 * Math.sin(ph * 6);
      sx.fillStyle = '#10181c';
      sx.beginPath(); sx.ellipse(fx, fy, 44, 17, 0, 0, Math.PI * 2); sx.fill();
      sx.beginPath(); sx.moveTo(fx - 38, fy); sx.lineTo(fx - 66, fy - 18); sx.lineTo(fx - 62, fy + 18); sx.fill();
      sx.beginPath(); sx.moveTo(fx - 4, fy - 14); sx.lineTo(fx + 10, fy - 30); sx.lineTo(fx + 18, fy - 12); sx.fill();
    }
  }

  // ---------- blur and noise: what one eye makes of the scene ----------
  const NPX = VW * VH;
  const chan = [new Float32Array(NPX), new Float32Array(NPX), new Float32Array(NPX)];
  const tmp = new Float32Array(Math.max(VW, VH));
  function boxLine(a, start, stride, len, r) {
    if (r <= 0) return;
    for (let i = 0; i < len; i++) tmp[i] = a[start + i * stride];
    const w = 2 * r + 1; let s = 0;
    for (let i = -r; i <= r; i++) s += tmp[Math.min(len - 1, Math.max(0, i))];
    for (let i = 0; i < len; i++) {
      a[start + i * stride] = s / w;
      s += tmp[Math.min(len - 1, i + r + 1)] - tmp[Math.max(0, i - r)];
    }
  }
  function gaussBlur(a, sigma) {
    if (sigma < 0.4) return;
    if (sigma > 3 * VW) { let m = 0; for (let i = 0; i < NPX; i++) m += a[i]; m /= NPX; a.fill(m); return; }
    const r = Math.max(1, Math.round((Math.sqrt(12 * sigma * sigma / 3 + 1) - 1) / 2));
    for (let p = 0; p < 3; p++) {
      for (let y = 0; y < VH; y++) boxLine(a, y * VW, 1, VW, r);
      for (let x = 0; x < VW; x++) boxLine(a, x, VW, VH, r);
    }
  }
  function renderView(canvas, phi, n, I, t) {
    const ctx = canvas.getContext('2d');
    drawScene(t);
    const src = sx.getImageData(0, 0, VW, VH), d = src.data;
    for (let i = 0; i < NPX; i++) { chan[0][i] = d[4 * i]; chan[1][i] = d[4 * i + 1]; chan[2][i] = d[4 * i + 2]; }
    const b = E.blur(phi, n), s = E.shape(phi);
    const sigma = isFinite(b) ? b / 2.355 * PXR : Infinity;
    for (const c of chan) gaussBlur(c, sigma);
    // photon noise: one value per receptor-sized cell, size of 1/√(photons)
    const N = E.photons(s.A, I), amp = Math.min(0.8, 1 / Math.sqrt(Math.max(N, 1e-3)));
    const cell = Math.max(2, Math.min(VW, isFinite(b) ? b * PXR : VW));
    const gw = Math.ceil(VW / cell) + 2, gh = Math.ceil(VH / cell) + 2;
    const grid = new Float32Array(gw * gh);
    for (let i = 0; i < grid.length; i++) grid[i] = gauss();
    for (let y = 0; y < VH; y++) {
      const gy = y / cell, y0 = Math.floor(gy), fy = gy - y0;
      for (let x = 0; x < VW; x++) {
        const gx = x / cell, x0 = Math.floor(gx), fx = gx - x0, j = y0 * gw + x0;
        const nz = (grid[j] * (1 - fx) + grid[j + 1] * fx) * (1 - fy) + (grid[j + gw] * (1 - fx) + grid[j + gw + 1] * fx) * fy;
        const m = 1 + amp * nz, i = y * VW + x;
        d[4 * i] = chan[0][i] * m; d[4 * i + 1] = chan[1][i] * m; d[4 * i + 2] = chan[2][i] * m;
      }
    }
    ctx.putImageData(src, 0, 0);
  }

  // ---------- cross-section ----------
  function drawEye(canvas, phi, n) {
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, dark = isDark();
    const S = 220, OX = W / 2, OY = 150;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    // water above
    ctx.fillStyle = dark ? '#0f3440' : '#cfe6e6'; ctx.fillRect(0, 0, W, OY);
    ctx.setTransform(S, 0, 0, -S, OX, OY);
    const s = E.shape(phi), lw = 1 / S;
    // body
    ctx.fillStyle = dark ? '#5a3d30' : '#d9a988'; ctx.fillRect(-2, -2, 4, 2);
    ctx.strokeStyle = dark ? '#8a6150' : '#a8775a'; ctx.lineWidth = 2 * lw; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(2, 0); ctx.stroke();
    const flat = s.P < 0.004;
    if (!flat) {
      const cy = s.R * Math.cos(s.phi);
      ctx.save(); ctx.beginPath(); ctx.rect(-2, -2, 4, 2); ctx.clip();
      ctx.fillStyle = dark ? '#16343c' : '#e6f3f2';
      ctx.beginPath(); ctx.arc(0, cy, s.R, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#1d120c'; ctx.lineWidth = 0.045;
      ctx.beginPath(); ctx.arc(0, cy, s.R + 0.04, -Math.PI / 2 - s.phi, -Math.PI / 2 + s.phi); ctx.stroke();
      ctx.strokeStyle = '#b4527c'; ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.arc(0, cy, s.R + 0.0175, -Math.PI / 2 - s.phi, -Math.PI / 2 + s.phi); ctx.stroke();
    } else {
      ctx.fillStyle = '#1d120c'; ctx.fillRect(-0.5, -0.062, 1, 0.045);
      ctx.fillStyle = '#b4527c'; ctx.fillRect(-0.5, -0.035, 1, 0.035);
    }
    // lens
    const k = (n - E.N0) / (E.NMAX - E.N0);
    if (k > 0.01 && !flat) {
      ctx.fillStyle = `rgba(250,232,170,${0.25 + 0.6 * k})`;
      ctx.strokeStyle = `rgba(160,120,40,${0.3 + 0.6 * k})`; ctx.lineWidth = 1.5 * lw;
      ctx.beginPath(); ctx.ellipse(0, 0, s.a, s.a * (0.2 + 0.8 * k), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // rays from a distant point, 12° off the axis
    const th = 12 * DEG, dx = Math.sin(th), dy = -Math.cos(th), pw = flat ? 0 : E.power(n, s.a);
    const f = pw > 1e-6 ? 1 / pw : Infinity, Fx = isFinite(f) ? f * Math.tan(th) : 0, Fy = -f;
    const cy = flat ? 0 : s.R * Math.cos(s.phi);
    ctx.strokeStyle = 'rgba(255,214,64,0.85)'; ctx.lineWidth = 1.6 * lw;
    const hits = [];
    const NR = 11;
    for (let i = 0; i < NR; i++) {
      const x0 = -s.a + 2 * s.a * (i + 0.5) / NR;
      ctx.beginPath(); ctx.moveTo(x0 - dx * 0.6 / Math.cos(th), 0.6); ctx.lineTo(x0, 0);
      let ex, ey;
      if (flat) { ex = x0; ey = 0; }
      else {
        let ux = dx, uy = dy;
        if (isFinite(f)) { ux = Fx - x0; uy = Fy; const L = Math.hypot(ux, uy); ux /= L; uy /= L; }
        // inside the circle: the single forward hit
        const px = x0, py = -cy, bq = px * ux + py * uy, cq = px * px + py * py - s.R * s.R;
        const t = -bq + Math.sqrt(Math.max(0, bq * bq - cq));
        ex = x0 + ux * t; ey = uy * t;
      }
      ctx.lineTo(ex, ey); ctx.stroke(); hits.push([ex, ey]);
    }
    ctx.fillStyle = '#ffe680';
    for (const [x, y] of hits) { ctx.beginPath(); ctx.arc(x, y, 3.2 * lw, 0, Math.PI * 2); ctx.fill(); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- section 1: the route ----------
  let k = 0, playing = false, lightX = 2;
  const pathVals = new Float64Array(E.TOTAL + 1);
  function computePath() {
    const I = lightI(lightX);
    for (let j = 0; j <= E.TOTAL; j++) { const st = E.atStep(j); pathVals[j] = Math.log10(E.pixels(st.phi, st.n, I)); }
  }
  const STAGE_TEXT = [
    'Flat patch → shallow cup. The patch starts to sink. A dent shades the receptors on one side, so the animal can begin to tell which way the light comes from.',
    'Shallow cup → hemisphere. The cup deepens. Each receptor now sees a narrower slice of the sky.',
    'Hemisphere → deep pit. The retina keeps its curve and the rim starts closing in.',
    'Deep pit → pinhole. The opening narrows to a pinhole camera: a dim, upside-down picture on the retina.',
    'Pinhole → weak lens. The clear tissue in the opening thickens into a lens with a slightly higher index.',
    'Weak lens → stronger lens. The index keeps rising and the focus moves closer to the retina; the opening widens again to let in more light.',
    'Stronger lens → focused. At index 1.52 the lens focuses on the retina: a camera eye.'];
  // On a phone a wide chart would shrink until its lettering can't be read, so it gets its own, narrower drawing size there.
  const fit = (c, W, H, w, h) => {
    const small = c.clientWidth > 0 && c.clientWidth < 520, s = small ? 2.5 : 1, a = small ? w : W, b = small ? h : H;
    if (c.width !== a * s || c.height !== b * s) { c.width = a * s; c.height = b * s; c.style.aspectRatio = a + ' / ' + b; }
    const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
    return [g, a, b, small];
  };
  function drawPathChart() {
    const [ctx, W, H, small] = fit($('pathChart'), 960, 300, 340, 190);
    const L = small ? 34 : 56, R = 14, T = 16, B = 34, pw = W - L - R, ph = H - T - B;
    ctx.clearRect(0, 0, W, H);
    const ymax = 6;
    ctx.font = `${small ? 13 : 22}px "Work Sans",sans-serif`; ctx.fillStyle = css('--mute'); ctx.strokeStyle = css('--line'); ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let e = 0; e <= ymax; e += 2) {
      const y = T + ph * (1 - e / ymax);
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke();
      ctx.fillText(e === 0 ? '1' : '10' + ['', '', '²', '', '⁴', '', '⁶'][e], L - 8, y);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    E.CUM.forEach((s, i) => {
      const x = L + pw * s / E.TOTAL;
      ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke();
      ctx.fillText(String(i + 1), x, T + ph + 6);
    });
    ctx.strokeStyle = css('--acc'); ctx.lineWidth = 3; ctx.beginPath();
    for (let j = 0; j <= E.TOTAL; j += 2) { const x = L + pw * j / E.TOTAL, y = T + ph * (1 - Math.min(ymax, pathVals[j]) / ymax); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    const x = L + pw * k / E.TOTAL, y = T + ph * (1 - Math.min(ymax, pathVals[k]) / ymax);
    ctx.fillStyle = css('--ink'); ctx.beginPath(); ctx.arc(x, y, small ? 5 : 7, 0, Math.PI * 2); ctx.fill();
    pathMap = { L, pw, W };
  }
  let pathMap = { L: 56, pw: 890, W: 960 };
  function updateRoute() {
    const st = E.atStep(k), I = lightI(lightX);
    $('kOut').textContent = fmtInt(k) + ' of 1,829';
    $('k').value = k;
    $('stageName').textContent = k >= E.TOTAL ? 'Stage 8: a focused camera eye with a graded lens.' : `Stage ${st.stage + 1} of 8. ` + STAGE_TEXT[st.stage];
    $('pixOut').textContent = fmtBig(E.pixels(st.phi, st.n, I));
    const b = E.blur(st.phi, st.n);
    $('blurOut').textContent = isFinite(b) ? (b / DEG > 100 ? 'the whole sky' : (b / DEG).toFixed(1) + '°') : 'the whole sky';
    $('chgOut').textContent = fmtBig(Math.pow(1.01, k)) + '×';
    $('genOut').textContent = fmtInt(E.generations(0.5, 0.01, 0.01, k));
    $('lightOut').textContent = lightWord(lightX);
    drawEye($('xsec'), st.phi, st.n);
    drawPathChart();
  }
  $('k').oninput = e => { k = +e.target.value; updateRoute(); };
  $('light').oninput = e => { lightX = +e.target.value; computePath(); updateRoute(); };
  $('play').onclick = () => { playing = !playing; if (playing && k >= E.TOTAL) k = 0; $('play').textContent = playing ? 'Pause' : 'Play'; };
  $('toStart').onclick = () => { k = 0; updateRoute(); };
  function chartToStep(ev) {
    const c = $('pathChart'), r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * pathMap.W;
    k = Math.round(Math.max(0, Math.min(E.TOTAL, (x - pathMap.L) / pathMap.pw * E.TOTAL))); updateRoute();
  }
  $('pathChart').addEventListener('pointerdown', ev => { chartToStep(ev); $('pathChart').setPointerCapture(ev.pointerId); });
  $('pathChart').addEventListener('pointermove', ev => { if (ev.buttons) chartToStep(ev); });
  $('pathChart').addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { k = Math.max(0, Math.min(E.TOTAL, k + (ev.key === 'ArrowRight' ? 10 : -10))); updateRoute(); ev.preventDefault(); }
  });

  // ---------- section 2: the arithmetic ----------
  function updateGen() {
    const h2 = +$('h2').value, i = Math.pow(10, +$('ii').value), V = Math.pow(10, +$('vv').value);
    $('h2Out').textContent = h2.toFixed(2);
    $('iiOut').textContent = i < 0.1 ? i.toPrecision(2) : i.toFixed(2);
    $('vvOut').textContent = (V * 100).toPrecision(2) + '%';
    const r = h2 * i * V, g = E.generations(h2, i, V);
    $('genSum').innerHTML = `${fmtInt(g)} generations<small>${(r * 100).toPrecision(2)}% better each generation</small>`;
    const cam = 550e6 / g;
    $('genNote').textContent = `At one generation a year, 550 million years since the early Cambrian would fit this ${cam >= 10 ? fmtInt(cam) : cam.toFixed(1)} times.`;
  }
  ['h2', 'ii', 'vv'].forEach(id => $(id).oninput = updateGen);
  $('genReset').onclick = () => { $('h2').value = 0.5; $('ii').value = -2; $('vv').value = -2; updateGen(); };

  // ---------- section 3: a population ----------
  const GW = 192, GH = 96, PHIMAX = 179.5 * DEG;
  const land = document.createElement('canvas'); land.width = GW; land.height = GH;
  let landLight = 2, popN = 300, sel = 0.1, mut = 1, speed = 6, running = false, gen = 0;
  let P = new Float64Array(0), Nn = new Float64Array(0), hist = [];
  const RAMP = [[8, 20, 40], [18, 70, 96], [40, 140, 140], [150, 200, 110], [250, 230, 120]];
  function ramp(t) {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
    return RAMP[i].map((v, j) => v + (RAMP[i + 1][j] - v) * f);
  }
  let landMax = 18;
  function computeLand() {
    const I = lightI(landLight), ctx = land.getContext('2d'), img = ctx.createImageData(GW, GH), vals = new Float64Array(GW * GH);
    let mx = 1;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const v = Math.log2(E.pixels((i + 0.5) / GW * PHIMAX, E.N0 + (E.NMAX - E.N0) * (1 - (j + 0.5) / GH), I));
      vals[j * GW + i] = v; if (v > mx) mx = v;
    }
    landMax = mx;
    for (let q = 0; q < GW * GH; q++) { const c = ramp(Math.sqrt(vals[q] / mx)); img.data.set([c[0], c[1], c[2], 255], 4 * q); }
    ctx.putImageData(img, 0, 0);
  }
  let LM = { L: 70, R: 16, T: 14, B: 46 };
  function drawLand() {
    const [ctx, W, H, small] = fit($('land'), 960, 540, 340, 250), fs = small ? 12 : 18;
    LM = small ? { L: 42, R: 10, T: 10, B: 38 } : { L: 70, R: 16, T: 14, B: 46 };
    const pw = W - LM.L - LM.R, ph = H - LM.T - LM.B;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(land, LM.L, LM.T, pw, ph);
    const X = phi => LM.L + pw * phi / PHIMAX, Y = n => LM.T + ph * (1 - (n - E.N0) / (E.NMAX - E.N0));
    // the route
    ctx.setLineDash([8, 6]); ctx.strokeStyle = css('--gold'); ctx.lineWidth = 2.5; ctx.beginPath();
    for (let j = 0; j <= E.TOTAL; j += 4) { const st = E.atStep(j); j ? ctx.lineTo(X(st.phi), Y(st.n)) : ctx.moveTo(X(st.phi), Y(st.n)); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = css('--gold'); ctx.font = `600 ${fs}px "Work Sans",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    E.STAGES.forEach((s, i) => { const x = X(s.phi), y = Y(s.n); ctx.beginPath(); ctx.arc(x, y, small ? 3 : 5, 0, Math.PI * 2); ctx.fill(); ctx.fillText(String(i + 1), x + (i === 0 ? 12 : 0), y - 16 > LM.T + 8 ? y - (small ? 11 : 16) : y + (small ? 12 : 18)); });
    // animals
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < P.length; i++) { ctx.beginPath(); ctx.arc(X(P[i]) + (rand() - 0.5) * 2, Y(Nn[i]) + (rand() - 0.5) * 2, small ? 1.6 : 3, 0, Math.PI * 2); ctx.fill(); }
    // axes
    ctx.fillStyle = css('--mute'); ctx.font = `${fs}px "Work Sans",sans-serif`; ctx.textBaseline = 'top';
    [[0, 'flat'], [45, '45°'], [90, 'hemisphere'], [135, '135°'], [179.5, 'closed']].forEach(([d, t]) => { ctx.textAlign = d === 0 ? 'left' : d > 170 ? 'right' : 'center'; ctx.fillText(t, X(d * DEG), H - LM.B + (small ? 5 : 8)); });
    ctx.textAlign = 'center'; ctx.fillText('how far the retina curls round →', LM.L + pw / 2, H - (small ? 15 : 20));
    ctx.save(); ctx.translate(small ? 12 : 18, LM.T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('lens index →', 0, -8); ctx.restore();
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('1.52', LM.L - 8, LM.T + 8); ctx.fillText('1.35', LM.L - 8, LM.T + ph - 8);
  }
  function drawHist() {
    const [ctx, W, H, small] = fit($('hist'), 960, 300, 340, 180), L = small ? 34 : 56, R = small ? 18 : 14, T = 14, B = small ? 26 : 34, pw = W - L - R, ph = H - T - B;
    ctx.clearRect(0, 0, W, H);
    const gmax = Math.max(500, Math.ceil(gen / 500) * 500), ymax = Math.ceil(landMax / 4) * 4;
    ctx.strokeStyle = css('--line'); ctx.fillStyle = css('--mute'); ctx.font = `${small ? 12.5 : 20}px "Work Sans",sans-serif`; ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let e = 0; e <= ymax; e += 4) { const y = T + ph * (1 - e / ymax); ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke(); ctx.fillText(String(e), L - 8, y); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let q = 0; q <= 4; q++) ctx.fillText(fmtInt(gmax * q / 4), L + pw * q / 4, T + ph + 6);
    if (hist.length < 2) return;
    ctx.strokeStyle = css('--acc'); ctx.lineWidth = 2.5; ctx.beginPath();
    const stride = Math.max(1, Math.floor(hist.length / pw));
    for (let i = 0; i < hist.length; i += stride) { const x = L + pw * i / gmax, y = T + ph * (1 - Math.min(ymax, hist[i]) / ymax); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  function resetPop(phi = 0, n = E.N0) {
    P = new Float64Array(popN).fill(phi); Nn = new Float64Array(popN).fill(n); gen = 0; hist = [meanFit()];
  }
  const fitBuf = { w: new Float64Array(0), c: new Float64Array(0) };
  function meanFit() {
    const I = lightI(landLight); let m = 0;
    for (let i = 0; i < P.length; i++) m += Math.log2(E.pixels(P[i], Nn[i], I));
    return m / P.length;
  }
  function generation() {
    const I = lightI(landLight), N = P.length;
    if (fitBuf.w.length !== N) { fitBuf.w = new Float64Array(N); fitBuf.c = new Float64Array(N); }
    let mx = -Infinity;
    for (let i = 0; i < N; i++) { const v = Math.log2(E.pixels(P[i], Nn[i], I)); fitBuf.w[i] = v; if (v > mx) mx = v; }
    let tot = 0;
    for (let i = 0; i < N; i++) { tot += Math.exp(sel * (fitBuf.w[i] - mx)); fitBuf.c[i] = tot; }
    const NP = new Float64Array(popN), NN = new Float64Array(popN);
    for (let i = 0; i < popN; i++) {
      const u = rand() * tot; let lo = 0, hi = N - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (fitBuf.c[m] < u) lo = m + 1; else hi = m; }
      let ph = P[lo] + mut * DEG * gauss(); ph = Math.abs(ph); if (ph > PHIMAX) ph = 2 * PHIMAX - ph;
      let nn = Nn[lo] + mut * 0.002 * gauss(); if (nn < E.N0) nn = 2 * E.N0 - nn; if (nn > E.NMAX) nn = 2 * E.NMAX - nn;
      NP[i] = ph; NN[i] = nn;
    }
    P = NP; Nn = NN; gen++;
    hist.push(meanFit());
  }
  function meanEye() {
    let a = 0, b = 0; for (let i = 0; i < P.length; i++) { a += P[i]; b += Nn[i]; }
    return { phi: a / P.length, n: b / P.length };
  }
  function describe(e) {
    const d = e.phi / DEG, lens = (e.n - E.N0) / (E.NMAX - E.N0);
    let t;
    if (d < 12) t = 'Still a flat patch, give or take.';
    else if (d < 70) t = 'A cup.';
    else if (d < 115) t = 'A deep cup, about a hemisphere.';
    else t = lens > 0.75 ? 'A camera eye with a lens.' : lens > 0.3 ? 'A pit with a lens on the way.' : d > 145 ? 'A pinhole eye.' : 'A deep pit closing in.';
    if (d < 70 && lens > 0.3) t += ' The lens gene has drifted up, but with no pit it does nothing.';
    return t + ` Population × s = ${fmtInt(popN * sel)}.`;
  }
  function updateEvoText() {
    $('gOut').textContent = fmtInt(gen);
    $('evoMsg').textContent = describe(meanEye());
  }
  function syncControls() {
    popN = Math.round(Math.pow(10, +$('popN').value)); sel = Math.pow(10, +$('sel').value); mut = +$('mut').value; landLight = +$('light2').value; speed = +$('speed').value;
    $('popNOut').textContent = fmtInt(popN); $('selOut').textContent = sel < 0.01 ? sel.toPrecision(2) : sel.toFixed(sel < 0.1 ? 3 : 2);
    $('mutOut').textContent = '±' + mut.toFixed(2) + '° curl, ±' + (0.002 * mut).toFixed(4) + ' index';
    $('light2Out').textContent = lightWord(landLight); $('speedOut').textContent = String(speed);
  }
  $('popN').oninput = () => { syncControls(); updateEvoText(); };
  ['sel', 'mut', 'speed'].forEach(id => $(id).oninput = () => { syncControls(); updateEvoText(); });
  $('light2').oninput = () => { syncControls(); computeLand(); drawLand(); };
  $('evo').onclick = () => { running = !running; $('evo').textContent = running ? 'Pause' : 'Run'; };
  $('evoReset').onclick = () => { resetPop(); drawLand(); drawHist(); updateEvoText(); drawEvoEye(); };
  addEventListener('resize', () => { drawPathChart(); drawLand(); drawHist(); });
  $('land').addEventListener('click', ev => {
    const c = $('land'), r = c.getBoundingClientRect(), [, W, H] = fit(c, 960, 540, 340, 250), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H;
    const pw = W - LM.L - LM.R, ph = H - LM.T - LM.B;
    const phi = Math.max(0, Math.min(PHIMAX, (x - LM.L) / pw * PHIMAX)), n = Math.max(E.N0, Math.min(E.NMAX, E.N0 + (E.NMAX - E.N0) * (1 - (y - LM.T) / ph)));
    resetPop(phi, n); drawLand(); drawHist(); updateEvoText(); drawEvoEye();
  });
  function drawEvoEye() { const e = meanEye(); drawEye($('xsec2'), e.phi, e.n); }

  // ---------- loop ----------
  const vis = { view: true, view2: false };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => vis[e.target.id] = e.isIntersecting));
    io.observe($('view')); io.observe($('view2'));
  }
  let last = 0, lastView = 0, evoDraw = 0;
  function frame(ts) {
    const t = ts / 1000;
    if (playing) {
      k = Math.min(E.TOTAL, k + Math.max(1, Math.round((ts - last) / 16)) * 2);
      if (k >= E.TOTAL) { playing = false; $('play').textContent = 'Play'; }
      updateRoute();
    }
    if (running) {
      for (let i = 0; i < speed; i++) generation();
      updateEvoText();
      if (ts - evoDraw > 60) { drawLand(); drawHist(); drawEvoEye(); evoDraw = ts; }
    }
    if (ts - lastView > 66) {
      lastView = ts;
      if (vis.view) { const st = E.atStep(k); renderView($('view'), st.phi, st.n, lightI(lightX), t); }
      if (vis.view2) { const e = meanEye(); renderView($('view2'), e.phi, e.n, lightI(landLight), t); }
    }
    last = ts;
    requestAnimationFrame(frame);
  }
  function redrawAll() { updateRoute(); drawLand(); drawHist(); drawEvoEye(); }

  // ---------- start ----------
  syncControls(); computePath(); updateGen(); computeLand(); resetPop();
  redrawAll(); updateEvoText();
  const st0 = E.atStep(0); renderView($('view'), st0.phi, st0.n, lightI(lightX), 0);
  renderView($('view2'), 0, E.N0, lightI(landLight), 0);
  requestAnimationFrame(frame);
  // for checking from a headless browser
  window.__eye = { setK: v => { k = v; updateRoute(); const st = E.atStep(k); renderView($('view'), st.phi, st.n, lightI(lightX), 3); }, gens: n => { for (let i = 0; i < n; i++) generation(); redrawAll(); updateEvoText(); const e = meanEye(); renderView($('view2'), e.phi, e.n, lightI(landLight), 3); }, state: () => ({ k, gen, mean: meanEye(), fit: hist[hist.length - 1] }), seed: s => { seed = s; } };
})();
