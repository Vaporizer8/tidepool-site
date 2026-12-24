'use strict';
(() => {
const V = SayAh, S = SayAhSong, $ = id => document.getElementById(id), clamp = V.clamp;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const want = Object.assign({}, V.REST, S.pose('ah'), { f0: 120, press: 0.55, open: 0, vib: 0.5 }); // what the controls say
const now = Object.assign({}, want); // what the mouth is doing at this moment
let whisper = 0, singing = false, playing = null, level = 0, vowel = 'ah', harm = 0, songT = -1;

// ---------- sound ----------
let ctx = null, send = null, starting = null;
async function audio() {
  if (ctx) { if (ctx.state !== 'running') await ctx.resume(); return; }
  if (starting) return starting;
  starting = (async () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), wet = ctx.createGain(), verb = ctx.createConvolver();
    out.gain.value = 1.5; comp.threshold.value = -9; comp.ratio.value = 6; comp.attack.value = 0.003;
    const len = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, len, ctx.sampleRate); // a small room
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; lp += (0.5 * Math.exp(-3 * t) + 0.08) * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-6 * t) * Math.min(1, t / 0.008); } }
    verb.buffer = ir; wet.gain.value = 0.16; out.connect(comp); out.connect(verb); verb.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
    const heard = m => { level = m.level; if (playing) { songT = m.t; for (const k of V.KEYS) now[k] = m.now[k]; now.f0 = m.now.f0; now.open = m.now.open; if (m.t < 0 && playing.on) finish(); if (m.t >= 0 && playing) playing.on = true; } };
    try {
      await ctx.audioWorklet.addModule('voice.js');
      const node = new AudioWorkletNode(ctx, 'say-ah', { numberOfInputs: 0, outputChannelCount: [1] });
      node.port.onmessage = e => heard(e.data); send = m => node.port.postMessage(m); node.connect(out);
    } catch (e) { // no worklet here (an old browser, or the page opened from a folder): the same code on the page itself
      const v = new V.Voice(ctx.sampleRate), sp = ctx.createScriptProcessor(1024, 0, 1); audio.keep = sp;
      sp.onaudioprocess = ev => { const o = ev.outputBuffer.getChannelData(0); v.process(o, 0, o.length); heard({ now: v.now, t: v.score ? v.t : -1, level: v.level }); };
      send = m => { if (m.set) Object.assign(v.target, m.set); if (m.play) v.play(m.play, m.end); if (m.stop) v.stop(); }; sp.connect(out);
    }
    if (ctx.state !== 'running') await ctx.resume();
  })();
  return starting;
}
const breathing = () => ({ amp: singing ? Math.max(0, 1 - whisper * 1.15) : 0, open: singing ? whisper * 0.7 : 0 });
function push() {
  if (!send || playing) return;
  const m = Object.assign({}, want, breathing(), { side: 0 }); send({ set: m });
}
async function sing(on) {
  if (playing) finish(true);
  singing = on; $('sing').setAttribute('aria-pressed', on); $('sing').textContent = on ? 'Stop' : 'Give it breath';
  if (on) await audio(); push(); wake();
}
// play a written part: Daisy Bell, the overtone tune or the soprano's scale
async function perform(kind, part, keep) {
  if (playing) { const same = playing.kind === kind; finish(true); if (same) return; }
  if (singing) sing(false);
  playing = { kind, part, on: false }; document.querySelectorAll('[data-play]').forEach(b => { if (b.dataset.play === kind) { b.dataset.idle = b.textContent; b.textContent = 'Stop'; } });
  await audio(); if (!playing || playing.part !== part) return;
  send({ set: Object.assign({ side: 0, open: 0, amp: 0, collar: 0.5, nose: 0, size: want.size }, keep) }); send({ play: part.ev, end: part.end }); wake();
}
function finish(cut) {
  const p = playing; if (!p) return; playing = null; songT = -1; if (send) { if (cut) send({ stop: 1 }); }
  document.querySelectorAll('[data-play]').forEach(b => { if (b.dataset.idle) { b.textContent = b.dataset.idle; delete b.dataset.idle; } });
  document.querySelectorAll('.lyric b, #sopnotes b').forEach(b => b.classList.remove('on')); $('mini').hidden = true; push(); wake();
}

// ---------- drawing the head ----------
const head = $('head'), hx = head.getContext('2d'); let W = 0, H = 0, K = 30, OX = 0, OY = 0;
const css = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; }, probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
let col = {};
function colours() { for (const k of ['ink', 'mute', 'line', 'acc', 'skin', 'flesh', 'tongue', 'air', 'bone', 'card', 'bg', 'blue']) col[k] = css('--' + k); }
const X = x => OX + x * K, Y = y => OY - y * K;
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [r.width, r.height]; }
function smooth(g, P, first) { // a soft curve through points in cm
  const q = V.spline(P, 5); q.forEach((p, i) => i || !first ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])));
}
let handles = [], grab = null, grabAt = null;
function lipsOf(p) { const o = Math.max(0, p.lip), push = p.round * 1.05, top = 7.72 + 0.1 * Math.min(1, o); return { push, top, low: top - 0.82 * o, fx: 7.15 + push }; }
function drawHead(t) {
  const g = hx, p = now, l = lipsOf(p), jaw = 0.25 + 0.75 * Math.max(0, p.lip); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
  const chin = l.low - 2.55, tl = V.tongueLine(p).map(q => q.slice());
  // sound leaving the mouth
  if (level > 0.004 && !still) { g.strokeStyle = col.acc; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = ((t / 900 + i / 4) % 1); g.globalAlpha = (1 - a) * clamp(level * 6, 0.12, 0.7); g.beginPath(); const shut = p.lip < 0.03; if (shut) g.arc(X(7.6), Y(10.4), K * (0.7 + a * 2.2), 0.3, 1.3); else g.arc(X(l.fx - 0.3), Y((l.top + l.low) / 2), K * (0.7 + a * 2.6), -0.62, 0.62); g.stroke(); } g.globalAlpha = 1; }
  // the head in profile, cut down the middle
  const outline = pen => { g.beginPath(); g.moveTo(X(-3.6), Y(-2.4)); g.lineTo(X(-3.6), Y(16));
  smooth(g, [[6.6, 16], [7.25, 14.6], [7.15, 13.4], [7.65, 12.4], [8.75, 11.05], [8.7, 10.55], [7.7, 10.2], [7.3 + l.push * 0.5, 9.5], [7.3 + l.push, 8.5], [l.fx + 0.12, l.top + 0.3], [l.fx - 0.25, l.top]]);
  g.lineTo(X(6.6), Y(l.top + 0.05)); g[pen ? 'moveTo' : 'lineTo'](X(6.6), Y(l.low - 0.05));
  smooth(g, [[l.fx - 0.3, l.low], [l.fx + 0.05, l.low - 0.35], [7 + l.push * 0.7, l.low - 0.95], [7.15 + l.push * 0.2, l.low - 1.7], [6.7, chin], [5.6, chin - 0.55], [3.9, Math.min(chin - 0.2, 3.1)], [3.3, 1.2], [3.25, -0.6], [3.3, -2.4]]);
  };
  outline(true); g.strokeStyle = col.ink; g.lineWidth = 3.2; g.stroke(); outline(false); g.closePath(); g.save(); g.fillStyle = col.skin; g.fill();
  g.clip();
  // spine, for scale
  g.fillStyle = col.bone; for (let i = 0; i < 6; i++) { g.beginPath(); g.roundRect(X(-2.9), Y(8.6 - i * 1.9), K * 1.55, K * 1.45, K * 0.3); g.fill(); }
  // nose
  const up = V.WPTS; g.fillStyle = col.air; g.beginPath(); smooth(g, [[0.05, 8.3], [0.15, 9.6], [0.7, 11], [2, 12.1], [4.4, 12.6], [6.4, 11.9], [7.6, 10.85], [8.1, 10.55]], true); smooth(g, [[7.55, 10.38], [6.6, 10.75], [5, 11.05], [3, 11.05], [1.7, 10.65], [0.75, 9.75]]); g.closePath(); g.fill();
  g.strokeStyle = col.flesh; g.lineWidth = K * 0.22; for (const q of [[[2.2, 11.75], [3.8, 11.85], [5.6, 11.5]], [[2.4, 11.35], [4, 11.4], [5.8, 11.15]]]) { g.beginPath(); smooth(g, q, true); g.stroke(); }
  // the airway: everything between the roof of the mouth and the tongue
  g.fillStyle = col.air; g.beginPath(); up.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])));
  g.lineTo(X(6.62), Y(l.top + 0.03)); g.lineTo(X(l.fx), Y(l.top - 0.02)); g.lineTo(X(l.fx), Y(Math.min(l.low, l.top) + 0.0)); g.lineTo(X(6.7), Y(l.low)); g.lineTo(X(6.4), Y(tl[16][1] - 1)); g.lineTo(X(4), Y(4.2)); g.lineTo(X(1.95), Y(2)); g.lineTo(X(1.6), Y(0)); g.closePath(); g.fill();
  // tongue, with the floor of the mouth and the throat's front wall
  g.beginPath(); g.save();
  g.beginPath(); up.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.lineTo(X(6.75), Y(7.6)); g.lineTo(X(6.75), Y(chin + 0.7)); g.lineTo(X(4), Y(2)); g.lineTo(X(3), Y(-1)); g.lineTo(X(0), Y(-1)); g.closePath(); g.clip();
  g.beginPath(); smooth(g, [[0.9 + 0.35 * clamp(p.collar, 0, 2), 0], [0.75 + 0.45 * clamp(p.collar, 0, 2), 1.2]].concat(tl.slice(1, 15)), true); g.lineTo(X(6.3), Y(tl[16][1])); g.lineTo(X(6.3), Y(chin + 0.8)); g.lineTo(X(4), Y(2.6)); g.lineTo(X(2.7), Y(1)); g.lineTo(X(2.6), Y(0)); g.closePath(); g.fillStyle = col.tongue; g.fill(); g.lineWidth = 1.6; g.strokeStyle = col.ink; g.stroke();
  g.restore();
  g.strokeStyle = col.ink; g.lineWidth = 1.6; g.beginPath(); up.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.stroke();
  // soft palate: a flap that hangs away from the back of the throat when the nose is open
  const n = clamp(p.nose, 0, 1), vx = 0.18 + 0.95 * n, vy = 8.25 - 0.35 * n;
  if (n > 0.02) { g.strokeStyle = col.air; g.lineWidth = K * (0.15 + 0.75 * n); g.beginPath(); g.moveTo(X(0.75), Y(9.7)); g.lineTo(X(0.52), Y(8)); g.stroke(); }
  g.strokeStyle = col.ink; g.lineWidth = K * 0.62 + 3; g.beginPath(); g.moveTo(X(2), Y(10.35)); g.quadraticCurveTo(X(0.85 + 0.5 * n), Y(9.75), X(vx + 0.22), Y(vy + 0.35)); g.stroke(); g.strokeStyle = col.flesh; g.lineWidth = K * 0.62; g.stroke();
  g.restore();
  // teeth
  g.fillStyle = col.bone; g.strokeStyle = col.ink; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(X(6.38), Y(8.55), K * 0.36, K * 0.82, K * 0.12); g.fill(); g.stroke(); const lt = tl[16][1]; g.beginPath(); g.roundRect(X(6.32), Y(lt), K * 0.34, K * 0.8, K * 0.12); g.fill(); g.stroke();
  // vocal folds and windpipe. Drawn slowed down: a real pair opens and shuts at the pitch you hear.
  const hum = playing ? level > 0.01 : singing && whisper < 0.8, gap = hum && !still ? 0.32 * Math.max(0, Math.sin(t / 95)) : now.open > 0.05 || (singing && whisper > 0.8) ? 0.36 : 0.05;
  g.fillStyle = col.air; g.fillRect(X(0.02), Y(-0.35), K * 1.3, K * 2.05); g.fillStyle = col.acc;
  for (const s of [-1, 1]) { const m = 0.67, e = m + s * gap / 2; g.beginPath(); g.moveTo(X(m + s * 0.72), Y(0.15)); g.lineTo(X(e), Y(0)); g.lineTo(X(e), Y(-0.22)); g.lineTo(X(m + s * 0.72), Y(-0.6)); g.closePath(); g.fill(); }
  // handles
  const tipP = tl[11], T = [['tongue', p.tx, p.ty, 'tongue'], ['tip', tipP[0] - 0.15, tipP[1] - 0.12, 'tip'], ['lip', l.fx - 0.05, l.low - 0.42, 'lips'], ['nose', vx + 0.3, vy + 0.45, 'soft palate']];
  handles = T.map(q => ({ id: q[0], x: X(q[1]), y: Y(q[2]) })); g.font = `600 ${Math.max(12, K * 0.42)}px "Work Sans",sans-serif`; g.textBaseline = 'middle';
  if (!playing) T.forEach((q, i) => { const h = handles[i], on = grab === q[0]; g.beginPath(); g.arc(h.x, h.y, on ? 11 : 8, 0, 7); g.fillStyle = col.card; g.fill(); g.lineWidth = 3; g.strokeStyle = col.acc; g.stroke(); g.fillStyle = col.ink; g.textAlign = q[0] === 'nose' ? 'right' : q[0] === 'tongue' ? 'center' : 'left'; if (q[0] === 'tongue') g.fillText(q[3], h.x, h.y + 22); else g.fillText(q[3], h.x + (q[0] === 'nose' ? -K * 1.05 : 15), h.y + (q[0] === 'tip' ? -13 : 0)); });
}

// ---------- the sound picture ----------
const spec = $('spec'), sx = spec.getContext('2d'), FMAX = 5000; let tube = V.shape(now), res = [];
function drawSpec() {
  const g = sx, [w, h] = fit(spec), x0 = 6, x1 = w - 8, base = h - 24, X = f => x0 + f / FMAX * (x1 - x0), lo = -28, hi = 34, Y = d => base - (clamp(d, lo, hi) - lo) / (hi - lo) * (base - 26);
  g.clearRect(0, 0, w, h); const c = V.curve(tube, FMAX, 25), db = Array.from(c, v => 20 * Math.log10(v)); res = V.resonances(tube, FMAX, 20);
  const at = f => { const i = f / 25, j = Math.min(db.length - 2, Math.floor(i)); return db[j] + (db[j + 1] - db[j]) * (i - j); };
  g.font = '13px "Work Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col.mute; g.strokeStyle = col.line; g.lineWidth = 1;
  for (let f = 1000; f < FMAX; f += 1000) { g.beginPath(); g.moveTo(X(f), 10); g.lineTo(X(f), base); g.stroke(); g.fillText(f / 1000 + (f === 4000 ? ' kHz' : ''), X(f), h - 7); }
  g.beginPath(); g.moveTo(x0, base); g.lineTo(x1, base); g.stroke();
  const voiced = playing ? 1 : 1 - Math.min(1, whisper * 1.15), f0 = now.f0;
  const tilt = f => -6 * Math.log2(Math.max(f, 100) / 120) * 0.95; // what the buzz itself has at each frequency, as heard
  if (now.open > 0.1 || voiced < 0.9) { g.fillStyle = col.blue; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(X(0), base); db.forEach((d, i) => g.lineTo(X(i * 25), Y(d - 12))); g.lineTo(X(FMAX), base); g.fill(); g.globalAlpha = 1; }
  if (voiced > 0.05) { const bw = clamp((X(f0) - X(0)) * 0.32, 1.5, 9); let k = 0; for (let f = f0; f < FMAX; f += f0) { k++; const y = Y(at(f) + tilt(f) + 6 * Math.log2(Math.max(voiced, 0.1))); const hot = harm && playing == null && k === harm || playing && playing.kind === 'overtones' && k === playing.h; g.fillStyle = hot ? col.acc : col.blue; g.fillRect(X(f) - bw / 2, y, bw, base - y); } }
  g.strokeStyle = col.acc; g.lineWidth = 2.2; g.beginPath(); db.forEach((d, i) => i ? g.lineTo(X(i * 25), Y(d)) : g.moveTo(X(0), Y(d))); g.stroke();
  g.fillStyle = col.ink; g.font = '600 13px "Work Sans",sans-serif'; let last = -99; res.slice(0, 5).forEach((f, i) => { const x = X(f); if (f < FMAX - 60 && x - last > 20) { g.fillText('R' + (i + 1), x, Math.max(14, Y(at(f)) - 8)); last = x; } });
}

// ---------- the vowel map ----------
const map = $('map'), mx = map.getContext('2d'); let cloud = [], mw = 0, mh = 0;
const MR = { a: 230, b: 900, c: 650, d: 2600 }; // R1 downwards, R2 to the right
const px = f2 => 10 + Math.log(f2 / MR.c) / Math.log(MR.d / MR.c) * (mw - 20), py = f1 => 10 + Math.log(f1 / MR.a) / Math.log(MR.b / MR.a) * (mh - 34);
function drawMap() {
  [mw, mh] = fit(map); const g = mx, k = 1 / now.size; g.clearRect(0, 0, mw, mh); g.fillStyle = col.mute; g.globalAlpha = 0.33;
  for (const c of cloud) { const x = px(c.r[1]), y = py(c.r[0]); if (x > 2 && x < mw - 2 && y > 2 && y < mh - 24) g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); } g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 15px "Work Sans",sans-serif'; g.fillStyle = col.ink;
  for (const v of S.VOWELS) { const x = clamp(px(v[2][1]), 22, mw - 22), y = py(v[2][0]); g.fillText(v[1], x, y); }
  g.font = '13px "Work Sans",sans-serif'; g.fillStyle = col.mute; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText('← tongue back', 8, mh - 6); g.textAlign = 'right'; g.fillText('tongue forward →', mw - 8, mh - 6);
  if (res.length > 1) { const x = clamp(px(res[1] / k), 6, mw - 6), y = clamp(py(res[0] / k), 6, mh - 26); g.beginPath(); g.arc(x, y, 8, 0, 7); g.lineWidth = 3; g.strokeStyle = col.acc; g.stroke(); g.fillStyle = col.acc; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
}
const KEY6 = S.NAMES; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function probePose(p) { const s = V.shape(Object.assign({}, V.REST, p, { size: 1, nose: 0 })); let m = 9; for (let i = 8; i < V.N; i++) m = Math.min(m, s.area[i]); return m < 0.13 ? null : V.resonances(s, 3200, 32); }
function grow() { // try random mouths and see where they land
  const t = performance.now(); while (performance.now() - t < 7 && cloud.length < 700) { const p = {}; for (const k of KEY6) p[k] = V.LIMITS[k][0] + rnd() * (V.LIMITS[k][1] - V.LIMITS[k][0]); p.curl *= rnd() < 0.8 ? 0 : 1; p.tip *= rnd(); p.lip = 0.15 + p.lip * 0.94; const r = probePose(p); if (r && r.length > 1) cloud.push({ p, r }); }
  drawMap(); if (cloud.length < 700) setTimeout(grow, 30);
}
function solve(f1, f2) { // the nearest mouth we know, then small improvements
  const err = r => r && r.length > 1 ? Math.hypot(Math.log(r[0] / f1), Math.log(r[1] / f2)) : 9; let best = null, e = 9;
  for (const v in S.P) { const p = S.pose(v), q = err(probePose(p)); if (q < e) { e = q; best = p; } } for (const c of cloud) { const q = err(c.r) + 0.03; if (q < e) { e = q; best = c.p; } }
  let w = 0.12; best = Object.assign({}, best); e = err(probePose(best)); const t = performance.now(); for (let i = 0; i < 160 && e > 0.012 && performance.now() - t < 120; i++) { const p = Object.assign({}, best); for (const k of ['tx', 'ty', 'lip', 'round']) if (rnd() < 0.6) { const [a, b] = V.LIMITS[k]; p[k] = clamp(p[k] + (rnd() * 2 - 1) * w * (b - a), k === 'lip' ? 0.15 : a, b); } const q = err(probePose(p)); if (q < e) { e = q; best = p; } w *= 0.985; }
  return best;
}

// ---------- the loop ----------
let raf = 0, idle = 0, sig = '';
function wake() { idle = 0; if (!raf) raf = requestAnimationFrame(frame); }
function frame(t) {
  raf = 0; if (!playing) { let moving = 0; for (const k of V.KEYS.concat('f0')) { const d = want[k] - now[k]; now[k] += d * 0.28; moving = Math.max(moving, Math.abs(d) / (k === 'f0' ? 100 : 1)); } now.open = breathing().open; if (moving > 0.002) idle = 0; }
  if (playing) { idle = 0; mark(); }
  tube = V.shape(now, tube); drawHead(t);
  { const r = head.getBoundingClientRect(), m = $('mini'), off = !!playing && (r.bottom < 120 || r.top > innerHeight - 120); if (m.hidden === off) m.hidden = !off; // a small copy while the big one is out of sight
    if (off) { if (m.width !== 372) { m.width = 372; m.height = Math.round(372 * 18 / 14.6); } const g = m.getContext('2d'); g.clearRect(0, 0, m.width, m.height); g.drawImage(head, 0, 0, m.width, m.height); } }
  const s = V.KEYS.concat('f0').map(k => now[k].toFixed(3)).join() + whisper + harm + (playing ? playing.h : '') + spec.clientWidth; if (s !== sig) { sig = s; drawSpec(); drawMap(); say(); }
  if (singing || playing || grab || idle++ < 40) raf = requestAnimationFrame(frame);
}
function say() {
  const r = res.map(x => Math.round(x)); $('len').textContent = (tube.length).toFixed(1); $('r1').textContent = r[0] ? r[0] + ' Hz' : '—'; $('r2').textContent = r[1] ? r[1] + ' Hz' : '—';
  let near = '', e = 0.16; for (const v of S.VOWELS) { const d = Math.hypot(Math.log(res[0] * now.size / v[2][0]), Math.log(res[1] * now.size / v[2][1])); if (d < e) { e = d; near = v[1]; } }
  let shut = 9; for (let i = 8; i < V.N; i++) shut = Math.min(shut, tube.area[i]);
  $('near').textContent = shut < 0.01 ? 'Shut. No way out for the air' + (now.nose > 0.05 ? ' but the nose.' : '.') : near ? `Close to the vowel in “${near}”.` : 'Not a vowel English uses.';
}
function mark() {
  const m = playing.part.marks; let i = -1; for (let j = 0; j < m.length; j++) if (songT >= m[j][0] - 0.05) i = j;
  if (i === playing.i) return; playing.i = i; if (i < 0) return;
  if (playing.kind === 'overtones') { playing.h = m[i][1]; document.querySelectorAll('#harm button').forEach(b => b.classList.toggle('lit', +b.dataset.h === playing.h)); }
  if (playing.kind === 'daisy') document.querySelectorAll('.lyric b').forEach((b, j) => b.classList.toggle('on', j === i));
  if (playing.kind.startsWith('sop')) document.querySelectorAll('#sopnotes b').forEach((b, j) => b.classList.toggle('on', j === i));
}

// ---------- hands ----------
function hit(e) { const r = head.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null, d = 44; for (const h of handles) { const q = Math.hypot(h.x - x, h.y - y) * (h.id === 'tongue' ? 0.8 : 1); if (q < d) { d = q; b = h.id; } } return { b, x, y }; }
head.addEventListener('touchstart', e => { if (!playing && hit(e.touches[0]).b) e.preventDefault(); }, { passive: false }); // elsewhere on the head the page still scrolls
head.addEventListener('pointerdown', e => { const h = hit(e); if (!h.b || playing) return; grab = h.b; grabAt = { x: h.x, y: h.y, p: Object.assign({}, want) }; head.setPointerCapture(e.pointerId); wake(); });
head.addEventListener('pointermove', e => {
  if (!grab) { if (e.pointerType === 'mouse') head.style.cursor = !playing && hit(e).b ? 'grab' : ''; return; }
  const r = head.getBoundingClientRect(), dx = (e.clientX - r.left - grabAt.x) / K, dy = -(e.clientY - r.top - grabAt.y) / K, p = grabAt.p, L = V.LIMITS, set = (k, v) => { want[k] = clamp(v, L[k][0], L[k][1]); };
  if (grab === 'tongue') { set('tx', p.tx + dx); set('ty', p.ty + dy); } if (grab === 'tip') { set('tip', p.tip + dy / 1.9); if (want.tip > 0.3) set('curl', p.curl - dx / 1.2); }
  if (grab === 'lip') { set('lip', p.lip - dy / 0.82); set('round', p.round + dx / 1.05); } if (grab === 'nose') set('nose', p.nose + (dx - dy) / 1.1);
  changed();
});
for (const n of ['pointerup', 'pointercancel']) head.addEventListener(n, () => { grab = null; wake(); });
function changed(keep) { if (!keep) { vowel = ''; harm = 0; } syncUI(); push(); wake(); }
map.addEventListener('click', e => { if (playing) finish(true); const r = map.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, f2 = MR.c * Math.pow(MR.d / MR.c, clamp((x - 10) / (mw - 20), 0, 1)), f1 = MR.a * Math.pow(MR.b / MR.a, clamp((y - 10) / (mh - 34), 0, 1)); Object.assign(want, solve(f1, f2), { nose: 0, collar: 0.5 }); changed(); });

// ---------- controls ----------
const SL = [['tx', 'Tongue forward', 0.05], ['ty', 'Tongue up', 0.05], ['tip', 'Tip up', 0.02], ['curl', 'Tip curled back', 0.02], ['lip', 'Lips apart', 0.05], ['round', 'Lips pushed out', 0.02], ['nose', 'Nose open', 0.02], ['collar', 'Room above the folds', 0.05]];
$('sliders').innerHTML = SL.map(s => `<label class="row">${s[1]}<input type="range" data-k="${s[0]}" min="${V.LIMITS[s[0]][0]}" max="${V.LIMITS[s[0]][1]}" step="${s[2]}"></label>`).join('');
document.querySelectorAll('[data-k]').forEach(i => i.addEventListener('input', () => { if (playing) finish(true); want[i.dataset.k] = +i.value; changed(); }));
$('vowels').innerHTML = S.VOWELS.map(v => `<button data-v="${v[0]}" aria-pressed="false">${v[1]}</button>`).join('');
$('vowels').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (playing) finish(true); vowel = b.dataset.v; harm = 0; Object.assign(want, S.pose(vowel), { nose: 0, collar: 0.5 }); changed(true); if (!singing) sing(true); });
$('sing').onclick = () => sing(!singing || !!playing);
const midiName = f => { const m = Math.round(69 + 12 * Math.log2(f / 440)); return ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][m % 12] + (Math.floor(m / 12) - 1); };
$('pitch').oninput = e => { if (playing) finish(true); want.f0 = 55 * Math.pow(2, +e.target.value / 12); changed(true); };
$('press').oninput = e => { want.press = +e.target.value; changed(true); }; $('whisper').oninput = e => { whisper = +e.target.value; changed(true); }; $('size').oninput = e => { if (playing) finish(true); want.size = +e.target.value; changed(true); };
const WHO = { man: [1, 120], woman: [0.86, 205], child: [0.68, 280], giant: [1.45, 65] };
$('who').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (playing) finish(true); const [s, f] = WHO[b.dataset.w]; want.size = s; want.f0 = f; changed(true); if (!singing) sing(true); });
$('harm').innerHTML = Object.keys(S.HARM).map(n => `<button data-h="${n}">${n}</button>`).join('');
$('harm').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (playing) finish(true); harm = +b.dataset.h; vowel = ''; whisper = 0; Object.assign(want, S.hpose(harm), { nose: 0, size: 1, f0: S.DRONE, press: 0.8, vib: 0 }); changed(true); if (!singing) sing(true); });
function syncUI() {
  document.querySelectorAll('[data-k]').forEach(i => { i.value = want[i.dataset.k]; }); document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === vowel));
  document.querySelectorAll('#harm button').forEach(b => b.classList.toggle('lit', +b.dataset.h === harm)); document.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', Math.abs(WHO[b.dataset.w][0] - want.size) < 0.006 && Math.abs(WHO[b.dataset.w][1] - want.f0) < 2));
  $('pitch').value = 12 * Math.log2(want.f0 / 55); $('press').value = want.press; $('whisper').value = whisper; $('size').value = want.size; $('note').textContent = `${midiName(want.f0)}, ${Math.round(want.f0)} Hz`; if (!harm) want.vib = 0.5;
}
document.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.play; if (k === 'overtones') perform(k, S.overtones(), { size: 1 }); else if (k === 'daisy') perform(k, S.score(S.DAISY, { up: Math.round(12 * Math.log2(want.f0 / 120)) }), { open: 0 }); else perform(k, S.soprano(k === 'sop1'), { size: S.SOPSIZE });
}));
const words = S.DAISY.filter(l => l[0]).map(l => l[5]); let out = '', n = 0; for (const w of words) { out += `<b>${w}</b>` + (w.endsWith('-') ? '' : ' '); if (++n && /[.]$/.test(w) || /^zy,|^riage,|^sweet/.test(w)) out += '<br>'; } $('lyric').innerHTML = out;
{ const s0 = V.shape(Object.assign({}, V.REST, S.pose('oh'), { size: S.SOPSIZE })); $('sopnotes').innerHTML = S.SOPRANO.map(([m, p]) => { const f = 440 * Math.pow(2, (m - 69) / 12), q = Object.assign({}, V.REST, { size: S.SOPSIZE }); S.NAMES.forEach((k, i) => { q[k] = p[i]; }); const s = V.shape(q), d = 20 * Math.log10(V.response(s, f) / V.response(s0, f)); return `<b><i>${midiName(f)}</i> ${Math.round(f)} Hz<br>+${Math.max(0, d).toFixed(0)} dB</b>`; }).join(''); }

$('check').innerHTML = S.VOWELS.map(v => { const r = V.resonances(V.shape(Object.assign({}, V.REST, S.pose(v[0])))); return `<tr><td>${v[1]}</td>` + [0, 1, 2].map(i => `<td>${Math.round(r[i])}</td><td>${v[2][i]}</td>`).join('') + '</tr>'; }).join('');

function size() { [W, H] = fit(head); K = Math.min(W / 14.6, H / 18); OX = W / 2 - 2.9 * K; OY = H - 2.2 * K; sig = ''; wake(); }
colours(); syncUI(); size(); new ResizeObserver(size).observe(head); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colours(); size(); }); new MutationObserver(() => { colours(); size(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts && document.fonts.ready.then(size); setTimeout(grow, 300);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (playing) finish(true); if (singing) sing(false); } });
window.sayAhState = () => ({ want, now, res, playing: playing && playing.kind, songT, level, worklet: !audio.keep, cloud: cloud.length });
})();
