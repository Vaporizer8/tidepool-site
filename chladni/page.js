'use strict';
const $ = id => document.getElementById(id), P = window.Plate;
const SIZE = 0.24, ETA = 0.006, G0 = 9.81, G = 200, MODES = 56;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- state ----------
let sol = null, grid = null, freqs = [], mass = 1, f = 440, fLo = 50, fHi = 3000, q = null, spectrum = [], peaks = [];
let drive = [0, 0], driveV = null, fingers = [], fingerV = [], tool = 'drive', own = null, drawing = null, climbAt = 0, climbing = false;
let field = new Float32Array(G * G), gx = new Float32Array(G * G), gy = new Float32Array(G * G), mask = new Uint8Array(G * G);
let thrown = 0, peakG = 0, rmsV = 0, hopping = 0, chosen = -1;
const cache = {};
const force = () => 10 ** +$('force').value;
const mat = () => P.MATERIALS[$('mat').value];

for (const [k, s] of Object.entries(P.SHAPES)) $('shape').add(new Option(s.name, k));
$('shape').add(new Option('Draw your own…', 'own'));
for (const [k, m] of Object.entries(P.MATERIALS)) $('mat').add(new Option(m.name, k));

// ---------- the plate ----------
function load(poly, key, wanted) {
  const id = key + '|' + mat().nu;
  const finish = () => {
    if (!cache[id]) { const s = P.solve(poly, mat().nu); cache[id] = { s, g: P.sample(s, G) }; }
    sol = cache[id].s; grid = cache[id].g; $('busy').textContent = '';
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) mask[y * G + x] = P.inside(poly, (x + 0.5) / G - 0.5, (y + 0.5) / G - 0.5) ? 1 : 0;
    drive = key === 'circle' ? [0, 0.44] : home(poly); // at the rim the round plate gives stars, in the middle only rings
    fingers = []; fingerV = [];
    driveV = P.at(sol, ...drive);
    retune(); scatter(); paintPlate(); thumbs();
    // start at the peak nearest a mode that shows this outline off
    const aim = freqs[(wanted ?? 24) + 2], good = peaks.reduce((b, v) => Math.abs(Math.log(v / aim)) < Math.abs(Math.log(b / aim)) ? v : b, peaks[0] ?? fLo);
    setF(good);
  };
  if (cache[id]) return finish();
  $('busy').innerHTML = '<span>Working out how this plate can bend…</span>';
  requestAnimationFrame(() => setTimeout(finish, 20));
}
function home(poly) { // the centre of mass if it lies on the plate, else the inside cell nearest to it
  let sx = 0, sy = 0, n = 0; const inn = [];
  for (let i = 0; i < G * G; i++) if (mask[i]) { const x = (i % G + 0.5) / G - 0.5, y = ((i / G | 0) + 0.5) / G - 0.5; sx += x; sy += y; n++; inn.push([x, y]); }
  sx /= n; sy /= n; if (Math.abs(sx) < 0.004) sx = 0; if (Math.abs(sy) < 0.004) sy = 0;
  return P.inside(poly, sx, sy) ? [sx, sy] : inn.reduce((b, p) => Math.hypot(p[0] - sx, p[1] - sy) < Math.hypot(b[0] - sx, b[1] - sy) ? p : b);
}
// Material or thickness changed: the shapes stay, every frequency is multiplied by the same number.
function retune() {
  const h = +$('thick').value / 1000, k = P.hertz(mat(), SIZE, h);
  freqs = sol.lambda.map(l => l * k); mass = mat().rho * h * SIZE * SIZE * sol.area;
  fLo = freqs[3] * 0.8; fHi = freqs[Math.min(freqs.length - 1, MODES + 3)];
  answer();
}
const loud = (x) => { // root-mean-square acceleration over the plate, in g, for a push of 1 N
  const r = P.respond(freqs, driveV, fingerV, x, 1, mass, ETA); let t = 0;
  for (let k = 0; k < freqs.length; k++) t += r.re[k] ** 2 + r.im[k] ** 2;
  return Math.sqrt(t) * (2 * Math.PI * x) ** 2 / G0;
};
function answer() { // the response curve and its peaks
  const n = 900, xs = Array.from({ length: n + 1 }, (_, i) => fLo * (fHi / fLo) ** (i / n));
  for (const v of freqs) if (v > fLo && v < fHi) xs.push(v);
  xs.sort((a, b) => a - b);
  spectrum = xs.map(x => [x, loud(x)]); peaks = []; const tips = [];
  for (let i = 1; i < spectrum.length - 1; i++) if (spectrum[i][1] > spectrum[i - 1][1] && spectrum[i][1] >= spectrum[i + 1][1]) {
    let a = spectrum[i - 1][0], b = spectrum[i + 1][0];
    for (let k = 0; k < 24; k++) { const c = a + (b - a) * 0.382, d = a + (b - a) * 0.618; if (loud(c) > loud(d)) b = d; else a = c; }
    const p = (a + b) / 2;
    // a real peak stands clear of its surroundings
    if (loud(p) > 1.5 * Math.min(loud(p * 0.985), loud(p * 1.015))) { peaks.push(p); tips.push([p, loud(p)]); }
  }
  spectrum.push(...tips);
  spectrum.sort((a, b) => a[0] - b[0]); specDirty = true;
}
let dirty = false, specDirty = true;
function setF(x, keep) {
  f = Math.max(fLo, Math.min(fHi, x)); dirty = true; specDirty = true; if (!keep) chosen = -1;
  $('tune').value = Math.log(f / fLo) / Math.log(fHi / fLo);
}
function compute() { // how far every spot of the plate moves at this note
  dirty = false;
  q = P.respond(freqs, driveV, fingerV, f, force(), mass, ETA);
  const re = new Float32Array(G * G), im = new Float32Array(G * G);
  let big = 0; for (let k = 0; k < freqs.length; k++) big = Math.max(big, Math.hypot(q.re[k], q.im[k]));
  for (let k = 0; k < freqs.length; k++) {
    const a = q.re[k], b = q.im[k]; if (Math.hypot(a, b) < 1e-4 * big) continue;
    const g = grid[k]; for (let i = 0; i < G * G; i++) if (mask[i]) { re[i] += a * g[i]; im[i] += b * g[i]; }
  }
  const w2 = (2 * Math.PI * f) ** 2 / G0; let n = 0, over = 0, s = 0; peakG = 0;
  for (let i = 0; i < G * G; i++) if (mask[i]) { const a = Math.hypot(re[i], im[i]) * w2; field[i] = a; n++; if (a > 1) over++; if (a > peakG) peakG = a; s += a * a; }
  thrown = over / n; rmsV = Math.sqrt(s / n) * G0 / (2 * Math.PI * f);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const i = y * G + x; if (!mask[i]) continue;
    const l = x > 0 && mask[i - 1] ? i - 1 : i, r = x < G - 1 && mask[i + 1] ? i + 1 : i, u = y > 0 && mask[i - G] ? i - G : i, d = y < G - 1 && mask[i + G] ? i + G : i;
    gx[i] = field[r] - field[l]; gy[i] = field[d] - field[u];
  }
  wave = { re, im, top: peakG / w2 };
  readout(); voice();
}
let wave = null;

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
function noteOf(x) { const m = 69 + 12 * Math.log2(x / 440), r = Math.round(m), c = Math.round((m - r) * 100); return `${NAMES[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}${Math.abs(c) < 5 ? '' : c > 0 ? `, ${c} cents sharp` : `, ${-c} cents flat`}`; }
function readout() {
  $('hz').textContent = f < 100 ? f.toFixed(1) : f.toFixed(0);
  $('note').textContent = 'About ' + noteOf(f);
  const e = []; let t = 0; for (let k = 3; k < freqs.length; k++) { const v = q.re[k] ** 2 + q.im[k] ** 2; t += v; e.push([k, v]); }
  e.sort((a, b) => b[1] - a[1]);
  const top = e.slice(0, 3).filter(x => x[1] / t > 0.05);
  $('mix').textContent = 'The blend: ' + top.map(([k, v]) => `mode ${k - 2} (${Math.round(100 * v / t)}%)`).join(', ') + '.';
  $('throw').textContent = thrown < 0.02 ? 'Too gentle here to throw any sand.' : `Sand is thrown on ${thrown > 0.98 ? 'nearly all' : Math.round(100 * thrown) + '%'} of the plate, by up to ${peakG < 10 ? peakG.toFixed(1) : Math.round(peakG)} times gravity.`;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', +b.dataset.k === chosen);
}

// ---------- sand ----------
const N = matchMedia('(max-width:820px)').matches ? 9000 : 15000, CROWD = 260;
const X = new Float32Array(N), Y = new Float32Array(N), shade = new Uint8Array(N), dust = new Uint8Array(N), seats = new Uint16Array(CROWD * CROWD);
function kinds() { const g = $('grain').value; for (let i = 0; i < N; i++) dust[i] = g === 'dust' ? 1 : g === 'both' ? i & 1 : 0; }
for (let i = 0; i < N; i++) shade[i] = Math.random() * 60;
const cell = (x, y) => (Math.min(G - 1, Math.max(0, (y + 0.5) * G | 0))) * G + Math.min(G - 1, Math.max(0, (x + 0.5) * G | 0));
function scatter() { for (let i = 0; i < N; i++) { let x, y, k = 0; do { x = Math.random() - 0.5; y = Math.random() - 0.5; } while (!mask[cell(x, y)] && ++k < 500); X[i] = x; Y[i] = y; } }
let kick = 0;
function hop() {
  seats.fill(0);
  for (let i = 0; i < N; i++) seats[((Y[i] + 0.5) * CROWD | 0) * CROWD + ((X[i] + 0.5) * CROWD | 0)]++;
  let moving = 0; const soft = 8 + 0.25 * peakG;
  for (let i = 0; i < N; i++) {
    const c = cell(X[i], Y[i]), a = field[c]; let s = 0, dx = 0, dy = 0;
    if (dust[i]) {
      const g = Math.hypot(gx[c], gy[c]), v = 0.0028 * Math.min(1, a / 3);
      if (g > 0) { dx = v * gx[c] / g; dy = v * gy[c] / g; }
      s = 0.0014 * Math.min(1, a / 2);
    } else if (a > 1) { s = 0.012 * Math.min(1, a / soft); moving++; }
    else if (a > 0.3) s = 0.0003;
    // no more than a few grains can share a spot: heaps slump
    if (seats[((Y[i] + 0.5) * CROWD | 0) * CROWD + ((X[i] + 0.5) * CROWD | 0)] > (dust[i] ? 2 : 6)) s = Math.max(s, dust[i] ? 0.0032 : 0.002);
    s += kick; if (!s && !dx && !dy) continue;
    const r = s * Math.sqrt(-2 * Math.log(1 - Math.random())), t = 6.2832 * Math.random(), x = X[i] + dx + r * Math.cos(t), y = Y[i] + dy + r * Math.sin(t);
    if (x > -0.5 && x < 0.5 && y > -0.5 && y < 0.5 && mask[cell(x, y)]) { X[i] = x; Y[i] = y; }
  }
  kick = 0; hopping = moving / N;
}

// ---------- drawing ----------
const cv = $('plate'), cx = cv.getContext('2d'), sp = $('spec'), sx = sp.getContext('2d');
const base = document.createElement('canvas'), bx = base.getContext('2d'), small = document.createElement('canvas'); small.width = small.height = G; const smx = small.getContext('2d');
let W = 0, M = 0, S = 0, still = null, frame = null;
const TONE = { steel: ['#3b444b', '#242b30'], brass: ['#7a5a1e', '#4d380f'], aluminium: ['#5b656c', '#40484e'], glass: ['#1e4a4c', '#123335'] };
const px = x => M + (x + 0.5) * S;
function outline(c, poly) { c.beginPath(); poly.forEach(([x, y], i) => i ? c.lineTo(px(x), px(y)) : c.moveTo(px(x), px(y))); c.closePath(); }
function resize() {
  const w = Math.min(1100, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)));
  if (w && w !== W) { W = w; M = Math.round(W * 0.035); S = W - 2 * M; cv.width = cv.height = base.width = base.height = W; paintPlate(); }
  const d = Math.min(2, devicePixelRatio || 1), a = Math.round(sp.clientWidth * d), b = Math.round(sp.clientHeight * d);
  if (a && (a !== sp.width || b !== sp.height)) { sp.width = a; sp.height = b; specDirty = true; }
}
function paintPlate() {
  if (!sol || !W) return;
  const [a, b] = TONE[$('mat').value];
  bx.clearRect(0, 0, W, W); bx.save(); bx.shadowColor = 'rgba(0,0,0,.4)'; bx.shadowBlur = W * 0.02; bx.shadowOffsetY = W * 0.008;
  outline(bx, sol.poly); bx.fillStyle = b; bx.fill(); bx.restore();
  bx.save(); outline(bx, sol.poly); bx.clip();
  const g = bx.createLinearGradient(0, 0, W, W); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); bx.fillStyle = g; bx.fillRect(0, 0, W, W);
  if ($('mat').value !== 'glass') for (let y = 0; y < W; y += 1.5) { bx.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`; bx.fillRect(0, y, W, 1); }
  bx.lineWidth = Math.max(2, W * 0.005); bx.strokeStyle = 'rgba(255,255,255,.22)'; outline(bx, sol.poly); bx.stroke(); bx.restore();
  still = bx.getImageData(0, 0, W, W); frame = cx.createImageData(W, W);
}
let phase = 0;
function bend() { // teal down, orange up, slowed enormously
  const im = smx.createImageData(G, G), d = im.data, c = Math.cos(phase) / wave.top, s = Math.sin(phase) / wave.top;
  for (let i = 0; i < G * G; i++) if (mask[i]) {
    const v = wave.re[i] * c + wave.im[i] * s, o = i * 4;
    if (v > 0) { d[o] = 255; d[o + 1] = 122; d[o + 2] = 50; } else { d[o] = 60; d[o + 1] = 190; d[o + 2] = 205; }
    d[o + 3] = 215 * Math.min(1, Math.abs(v)) ** 0.7;
  }
  smx.putImageData(im, 0, 0);
}
function draw() {
  if (!still) return;
  const showing = $('motion').checked && wave;
  if (showing) {
    bend(); cx.clearRect(0, 0, W, W); cx.drawImage(base, 0, 0);
    cx.save(); outline(cx, sol.poly); cx.clip(); cx.imageSmoothingEnabled = true; cx.drawImage(small, M, M, S, S); cx.restore();
    frame = cx.getImageData(0, 0, W, W);
  } else frame.data.set(still.data);
  const d = new Uint32Array(frame.data.buffer), r = W > 800 ? 3 : 2;
  for (let i = 0; i < N; i++) { // each grain is a small lit square with a shadow below it
    const x = px(X[i]) | 0, y = px(Y[i]) | 0, k = shade[i];
    const c = dust[i] ? (255 << 24 | (40 + k / 2) << 16 | (165 + k / 2) << 8 | 255) : (255 << 24 | (165 + k) << 16 | (190 + k) << 8 | (195 + k));
    const o = y * W + x; if (o + (r + 1) * W >= d.length) continue;
    for (let a = 0; a < r; a++) d[o + r * W + a + 1] = 0xff14110f;
    for (let b = 0; b < r; b++) for (let a = 0; a < r; a++) d[o + b * W + a] = c;
  }
  cx.putImageData(frame, 0, 0);
  const u = W / 680;
  cx.lineWidth = 3 * u; cx.strokeStyle = '#ff9455'; cx.fillStyle = 'rgba(20,17,12,.75)';
  cx.beginPath(); cx.arc(px(drive[0]), px(drive[1]), 9 * u, 0, 7); cx.fill(); cx.stroke();
  cx.fillStyle = '#ff9455'; cx.beginPath(); cx.arc(px(drive[0]), px(drive[1]), 3 * u, 0, 7); cx.fill();
  for (const [x, y] of fingers) { cx.fillStyle = '#f2c4a4'; cx.strokeStyle = '#5a3422'; cx.lineWidth = 2 * u; cx.beginPath(); cx.arc(px(x), px(y), 11 * u, 0, 7); cx.fill(); cx.stroke(); }
}
function drawOwn() {
  const c = getComputedStyle(document.body).color; cx.clearRect(0, 0, W, W); cx.strokeStyle = c; cx.lineWidth = W * 0.006; cx.lineJoin = 'round';
  cx.setLineDash([W * 0.012, W * 0.012]); cx.globalAlpha = 0.4; cx.strokeRect(M, M, S, S); cx.setLineDash([]); cx.globalAlpha = 1;
  if (drawing.length > 1) { cx.beginPath(); drawing.forEach(([x, y], i) => i ? cx.lineTo(px(x), px(y)) : cx.moveTo(px(x), px(y))); cx.stroke(); }
}
function drawSpec() {
  specDirty = false; const w = sp.width, h = sp.height, st = getComputedStyle(sp), d = w / sp.clientWidth;
  sx.clearRect(0, 0, w, h); if (!spectrum.length) return;
  const bar = document.createElement('i'); bar.style.color = 'var(--bar)'; sp.after(bar); const cBar = getComputedStyle(bar).color; bar.style.color = 'var(--acc)'; const cAcc = getComputedStyle(bar).color; bar.remove();
  // the slider's thumb is 16 px wide, so its travel starts and ends 8 px in
  const xo = v => 8 * d + (w - 16 * d) * Math.log(v / fLo) / Math.log(fHi / fLo), foot = h - 18 * d;
  const top = Math.max(...spectrum.map(s => s[1])), yo = v => foot - (foot - 6 * d) * Math.max(0, 1 + Math.log10(v / top) / 3);
  sx.beginPath(); sx.moveTo(xo(fLo), foot); for (const [a, b] of spectrum) sx.lineTo(xo(a), yo(b)); sx.lineTo(xo(fHi), foot); sx.closePath(); sx.fillStyle = cBar; sx.fill();
  sx.fillStyle = cAcc; sx.fillRect(xo(f) - d, 0, 2 * d, foot);
  sx.fillStyle = st.color; sx.font = `${12 * d}px "Work Sans",sans-serif`; sx.textAlign = 'center';
  let last = -99; for (const v of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) if (v > fLo && v < fHi) { const x = xo(v); if (x - last > 50 * d && x > 26 * d && x < w - 26 * d) { sx.fillText(v < 1000 ? v + ' Hz' : v / 1000 + ' kHz', x, h - 3 * d); last = x; } }
}
function thumbs() {
  const box = $('modes'); box.textContent = ''; const Z = 100, n = Math.min(MODES, freqs.length - 3); $('count').textContent = n;
  const [, dark] = TONE[$('mat').value], rgb = [1, 3, 5].map(i => parseInt(dark.slice(i, i + 2), 16));
  for (let k = 3; k < n + 3; k++) {
    const b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span'); c.width = c.height = Z;
    const x = c.getContext('2d'), im = x.createImageData(Z, Z), g = grid[k];
    for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) {
      const p = 2 * j * G + 2 * i; if (!mask[p]) continue;
      const i1 = i < Z - 1 && mask[p + 2] ? p + 2 : p - 2, j1 = j < Z - 1 && mask[p + 2 * G] ? p + 2 * G : p - 2 * G;
      const slope = Math.hypot(g[i1] - g[p], g[j1] - g[p]) || 1e-9, l = Math.max(0, Math.min(1, 1.6 - Math.abs(g[p]) / slope)), o = (j * Z + i) * 4;
      for (let q = 0; q < 3; q++) im.data[o + q] = rgb[q] + ([244, 236, 218][q] - rgb[q]) * l; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); b.dataset.k = k; b.setAttribute('aria-pressed', false); b.append(c, t); b.setAttribute('aria-label', `Mode ${k - 2}`);
    b.onclick = () => pick(k); box.append(b);
  }
  names();
}
function names() { for (const b of $('modes').children) b.lastChild.textContent = Math.round(freqs[+b.dataset.k]) + ' Hz'; }
// Put the shaker where mode k moves well and the modes with nearby notes don't.
function pick(k) {
  stopClimb(); let best = -1, at = drive; const w = freqs.map(v => 1 / (((v / freqs[k]) ** 2 - 1) ** 2 / ETA ** 2 + (v / freqs[k]) ** 4));
  for (let y = 4; y < G; y += 4) for (let x = 4; x < G; x += 4) {
    const i = y * G + x; if (!mask[i] || !mask[i - 3] || !mask[i + 3] || !mask[i - 3 * G] || !mask[i + 3 * G]) continue;
    let o = 0.02; for (let j = 0; j < freqs.length; j++) if (j !== k) o += grid[j][i] ** 2 * w[j];
    const s = grid[k][i] ** 2 / o; if (s > best) { best = s; at = [(x + 0.5) / G - 0.5, (y + 0.5) / G - 0.5]; }
  }
  fingers = []; fingerV = []; drive = at; driveV = P.at(sol, ...at); answer(); chosen = k; setF(freqs[k], true);
  const r = cv.getBoundingClientRect(); if (r.bottom < 200 || r.top > innerHeight - 200) cv.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
}

// ---------- sound ----------
let ac = null, out = null, osc = null, tone = null, hiss = null, on = false;
async function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 0.5; const lim = ac.createDynamicsCompressor(); out.connect(lim).connect(ac.destination);
    osc = ac.createOscillator(); osc.frequency.value = f; tone = ac.createGain(); tone.gain.value = 0; osc.connect(tone).connect(out); osc.start();
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() < 0.02 ? Math.random() * 2 - 1 : 0;
    const n = ac.createBufferSource(), hp = ac.createBiquadFilter(); n.buffer = b; n.loop = true; hp.type = 'highpass'; hp.frequency.value = 4000; hiss = ac.createGain(); hiss.gain.value = 0; n.connect(hp).connect(hiss).connect(out); n.start();
  }
  await ac.resume();
}
function voice() { // louder when the plate answers, softer for high notes, which the ear finds piercing
  if (!ac) return; const t = ac.currentTime;
  osc.frequency.setTargetAtTime(f, t, 0.02);
  tone.gain.setTargetAtTime(on ? 0.34 * Math.min(1, (rmsV / 0.06) ** 0.6) * Math.min(1, Math.sqrt(500 / f)) : 0, t, 0.06);
}
$('listen').onclick = async () => { on = !on; $('listen').setAttribute('aria-pressed', on); $('listen').textContent = on ? 'Sound off' : 'Sound on'; if (on) await wake(); voice(); };
function ring(x, y) { // a tap wakes every mode in proportion to how much it moves at that spot
  const v = P.at(sol, x, y), sr = 44100, len = sr * 3, d = new Float32Array(len);
  for (let k = 3; k < freqs.length; k++) {
    const w = 2 * Math.PI * freqs[k]; if (freqs[k] > 12000) break;
    const a = v[k] * v[k] / (1 + (freqs[k] / 2500) ** 2), r = Math.exp(-(0.0016 * w / 2 + 1.2) / sr), c = 2 * r * Math.cos(w / sr); let p = 0, z = a * r * Math.sin(w / sr);
    for (let i = 0; i < len; i++) { d[i] += p; const nx = c * z - r * r * p; p = z; z = nx; }
  }
  let top = 0; for (const s of d) top = Math.max(top, Math.abs(s));
  for (let i = 0; i < len; i++) d[i] *= 0.7 / top * Math.min(1, (len - i) / 2000);
  return d;
}
async function tap(x, y) {
  kick = 0.012; await wake(); const d = ring(x, y), b = ac.createBuffer(1, d.length, 44100), s = ac.createBufferSource(); b.copyToChannel(d, 0); s.buffer = b; s.connect(out); s.start();
}

// ---------- hands ----------
const where = e => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * W - M) / S - 0.5, ((e.clientY - r.top) / r.height * W - M) / S - 0.5]; };
const onPlate = (x, y) => x > -0.5 && x < 0.5 && y > -0.5 && y < 0.5 && mask[cell(x, y)];
function moveDrive(p) { if (!onPlate(...p)) return; drive = p; driveV = P.at(sol, ...p); chosen = -1; dirty = true; specLate(); }
let late = 0; const specLate = () => { clearTimeout(late); late = setTimeout(answer, 60); };
let held = -1, dragged = false;
cv.onpointerdown = e => {
  const p = where(e); cv.setPointerCapture(e.pointerId);
  if (drawing) { drawing = [p]; $('busy').textContent = ''; held = 0; return; }
  if (!sol) return; stopClimb(); dragged = false; held = -1;
  if (tool === 'tap') { if (onPlate(...p)) tap(...p); return; }
  if (tool === 'drive') { held = 100; return moveDrive(p); }
  held = fingers.findIndex(g => Math.hypot(g[0] - p[0], g[1] - p[1]) < 0.04);
  if (held < 0 && onPlate(...p)) { if (fingers.length === 4) { fingers.shift(); fingerV.shift(); } fingers.push(p); fingerV.push(P.at(sol, ...p)); held = fingers.length - 1; dragged = true; chosen = -1; dirty = true; specLate(); }
};
cv.onpointermove = e => {
  if (held < 0) return; const p = where(e);
  if (drawing) { const c = p.map(v => Math.max(-0.5, Math.min(0.5, v))), l = drawing[drawing.length - 1]; if (Math.hypot(c[0] - l[0], c[1] - l[1]) > 0.008) drawing.push(c); return; }
  if (held === 100) return moveDrive(p);
  if (!dragged && Math.hypot(fingers[held][0] - p[0], fingers[held][1] - p[1]) < 0.015) return;
  dragged = true; if (onPlate(...p)) { fingers[held] = p; fingerV[held] = P.at(sol, ...p); dirty = true; specLate(); }
};
cv.onpointerup = cv.onpointercancel = () => {
  if (drawing && held === 0) { held = -1; return finishOwn(); }
  if (held >= 0 && held < 100 && !dragged) { fingers.splice(held, 1); fingerV.splice(held, 1); dirty = true; specLate(); }
  held = -1;
};
cv.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m && sol && !drawing) { e.preventDefault(); stopClimb(); moveDrive([drive[0] + m[0] * 0.02, drive[1] + m[1] * 0.02]); } };

const ASK = '<span>Draw an outline here in one stroke. It closes itself when you let go.</span>';
function finishOwn() {
  let p = drawing; const again = why => { drawing = []; $('busy').innerHTML = `<span>${why} Try again.</span>`; };
  let len = 0; const c = [0]; const loop = [...p, p[0]]; for (let i = 1; i < loop.length; i++) c.push(len += Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  if (p.length < 8 || len < 0.5) return again('That was too small to be a plate.');
  const n = 140, r = []; for (let i = 0, j = 0; i < n; i++) { const t = len * i / n; while (c[j + 1] < t) j++; const u = (t - c[j]) / (c[j + 1] - c[j] || 1); r.push([0, 1].map(k => loop[j][k] + u * (loop[j + 1][k] - loop[j][k]))); }
  p = r.map((_, i) => [0, 1].map(k => (r[(i + n - 1) % n][k] + 2 * r[i][k] + r[(i + 1) % n][k]) / 4));
  const side = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = p[i], b = p[(i + 1) % n], d = p[j], e = p[(j + 1) % n]; if (side(a, b, d) * side(a, b, e) < 0 && side(d, e, a) * side(d, e, b) < 0) return again('The outline crosses itself.'); }
  p = P.fit(p); let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % n]; area += (a[0] * b[1] - b[0] * a[1]) / 2; });
  if (Math.abs(area) < 0.12) return again('That plate is too thin for this method.');
  own = p; drawing = null; load(p, 'own' + Math.random());
}
const DEFAULT = { square: 49, circle: 16, triangle: 34, hexagon: 14, violin: 24, heart: 22, tree: 40 }; // mode numbers
$('shape').onchange = () => { stopClimb(); drawing = null; const k = $('shape').value; if (k === 'own') { drawing = []; cv.style.touchAction = 'none'; $('busy').innerHTML = ASK; } else load(P.SHAPES[k].poly(), k, DEFAULT[k]); };
$('mat').onchange = () => { stopClimb(); if (drawing) return; const k = $('shape').value; load(k === 'own' ? own : P.SHAPES[k].poly(), k === 'own' ? 'own' + Math.random() : k, DEFAULT[k]); };
$('thick').oninput = () => { if (!sol) return; const r = f / fLo; retune(); names(); setF(fLo * r, true); };
$('force').oninput = () => { dirty = true; };
$('grain').onchange = () => { kinds(); scatter(); };
$('sprinkle').onclick = scatter;
$('tune').oninput = () => { stopClimb(); setF(fLo * (fHi / fLo) ** +$('tune').value); };
const specTune = e => { const r = sp.getBoundingClientRect(), u = (e.clientX - r.left - 8) / (r.width - 16); stopClimb(); let x = fLo * (fHi / fLo) ** Math.max(0, Math.min(1, u)); const near = peaks.reduce((b, v) => Math.abs(Math.log(v / x)) < Math.abs(Math.log(b / x)) ? v : b, 1e9); if (Math.abs(Math.log(near / x)) / Math.log(fHi / fLo) * r.width < 4) x = near; setF(x); };
sp.onpointerdown = e => { sp.setPointerCapture(e.pointerId); specTune(e); }; sp.onpointermove = e => { if (e.buttons) specTune(e); };
const step = d => { const p = d > 0 ? peaks.find(v => v > f * 1.0005) : peaks.findLast(v => v < f * 0.9995); if (p) setF(p); return !!p; };
$('next').onclick = () => { stopClimb(); step(1); }; $('prev').onclick = () => { stopClimb(); step(-1); };
$('climb').onclick = () => { if (climbing) return stopClimb(); climbing = true; $('climb').setAttribute('aria-pressed', true); $('climb').textContent = 'Stop climbing'; setF(peaks[0]); climbAt = performance.now(); };
function stopClimb() { climbing = false; $('climb').setAttribute('aria-pressed', false); $('climb').textContent = 'Climb through the notes'; }
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { tool = b.dataset.tool; cv.style.touchAction = tool === 'tap' ? 'auto' : ''; for (const c of document.querySelectorAll('[data-tool]')) c.setAttribute('aria-pressed', c === b); };

// ---------- the comparison table: numbers from check.js ----------
[[14.116, 14.117, 5.263, 5.262], [20.387, 20.392, 9.071, 9.069], [23.878, 23.883, 12.246, 12.244], [35.977, 35.986, 20.517, 20.513], [61.369, 61.384, 21.532, 21.527]]
  .forEach((r, i) => { const t = $('check').insertRow(); t.insertCell().textContent = i + 1; for (const v of r) t.insertCell().textContent = v.toFixed(3); });

let before = 0;
function loop(t) {
  requestAnimationFrame(loop); resize();
  if (cv.getBoundingClientRect().bottom < 0 && !climbing) { if (dirty && sol) compute(); if (specDirty) drawSpec(); return; }
  const dt = Math.min(50, t - before); before = t;
  if (drawing) return drawOwn();
  if (!sol) return;
  if (climbing && t - climbAt > 6000) { climbAt = t; if (!step(1)) setF(peaks[0]); }
  if (dirty) compute(); if (specDirty) drawSpec();
  hop(); if (dt > 24) hop();
  phase += dt * (calm ? 0.001 : 0.004); draw();
  if (hiss) hiss.gain.setTargetAtTime(on ? 0.5 * hopping : 0, ac.currentTime, 0.1);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { specDirty = true; });
kinds(); load(P.SHAPES.square.poly(), 'square', DEFAULT.square); requestAnimationFrame(loop);
