'use strict';
const $ = id => document.getElementById(id), n = 1.49, SIZE = 10, FLOOR = .1, VIEW = 1.16; // SIZE: glass width in cm
const FINE = 256, ROUGH = 128, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = Glass.makeSolver(FINE), rough = Glass.makeSolver(ROUGH);
let scene = { base: 'fish', text: '', strokes: [], photo: null }, tool = 'light', width = 2, coin = null, look = null, rake = false, lamp = 'far', secret = false;
let dist = 0, made = 30, relief = 0, wall, pane, dirtyWall = true, dirtyPane = true, dirtySide = true, active = rough;
const heights = { [FINE]: new Float64Array(FINE * FINE), [ROUGH]: new Float64Array(ROUGH * ROUGH) };
const say = t => { $('say').innerHTML = t; };

try { wall = Light.Wall($('wall'), Math.min(1024, Math.max(640, Math.round(innerWidth * Math.min(2, devicePixelRatio || 1)))), VIEW); pane = Light.Pane($('pane')); }
catch (e) { $('fail').hidden = false; $('fail').textContent = 'This piece needs WebGL2 with floating-point buffers, and this browser doesn’t offer them.'; }

// ---- from drawing to brightness ----
const sheet = document.createElement('canvas'); sheet.width = sheet.height = FINE * 2;
const ink = sheet.getContext('2d', { willReadFrequently: true });
const lin = Float64Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
function brightness(S) { const N = S.N; // average the 512² sheet down to N², in linear light
  const W = sheet.width, d = ink.getImageData(0, 0, W, W).data, f = W / N, out = new Float64Array(N * N);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = 4 * (y * W + x); out[((y / f) | 0) * N + ((x / f) | 0)] += .2126 * lin[d[k]] + .7152 * lin[d[k + 1]] + .0722 * lin[d[k + 2]]; }
  for (let i = 0; i < out.length; i++) out[i] /= f * f;
  S.poisson(out, out, .8); for (let i = 0; i < out.length; i++) out[i] = Math.max(0, out[i]); return out; // edges about a cell wide

}

// ---- solving, a slice per frame ----  0 idle, 1 rough (while drawing), 2 polishing
let stage = 0, rounds = 0, polisher = null, later = 0, waiting = null;
function redraw() { Pictures.paint(ink, scene); rough.setPicture(brightness(rough), FLOOR); stage = 1; rounds = 0; polisher = null; }
function solve() {
  if (!stage) return;
  if (stage === 1) {
    rough.rough(2); rounds += 2; if (!waiting) use(rough);
    if (rounds >= 10 && !pen) { stage = 2; later = 0; }
  } else if (!later) { fine.setPicture(brightness(fine), FLOOR); fine.from(rough); later = 1; }
  else if (later < 4) { fine.rough(1); later++; }
  else {
    polisher = polisher || fine.polish(); const r = polisher.next();
    if (r.done) { stage = 0; polisher = null; use(fine); if (waiting) { const f = waiting; waiting = null; f(); } }
  }
}
function use(S) {
  active = S; const h = heights[S.N]; relief = Glass.carve(S, made / SIZE, n, h);
  if (wall) { wall.set(h, S.N); pane.set(h, S.N); }
  let g = 0; const N = S.N; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, a = h[k + 1] - h[k - 1], b = h[k + N] - h[k - N], q = a * a + b * b; if (q > g) g = q; }
  $('rRelief').textContent = (relief * SIZE * 10).toFixed(1) + ' mm'; $('rSlope').textContent = Math.round(Math.atan(Math.sqrt(g) * N / 2) * 180 / Math.PI) + '°';
  dirtyWall = dirtyPane = dirtySide = true;
}

// ---- side view: one row of glass, seen from above, with the wall as a line you can drag ----
const colour = id => getComputedStyle($(id)).color, side = $('side'), sc = side.getContext('2d');
const sideX = cm => 26 + (side.clientWidth - 44) * cm / 100;
function drawSide() {
  const w = side.clientWidth, H = side.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w) return; if (side.width !== Math.round(w * dpr)) { side.width = Math.round(w * dpr); side.height = Math.round(H * dpr); }
  sc.setTransform(dpr, 0, 0, dpr, 0, 0); sc.clearRect(0, 0, w, H);
  const N = active.N, h = heights[N], row = Math.min(N - 2, Math.max(1, Math.round(N * (look ? look[1] : .42)))), m = 8, Y = v => m + v * (H - 2 * m), end = 100;
  const col = colour('cRay'); sc.lineWidth = 1; sc.strokeStyle = col; sc.globalAlpha = .5;
  for (let r = 0; r < 46; r++) { const i = Math.min(N - 2, Math.max(1, Math.round((r + .5) / 46 * N))), k = row * N + i, sx = (h[k + 1] - h[k - 1]) * N / 2, sy = (h[k + N] - h[k - N]) * N / 2, g = Math.hypot(sx, sy), q = g < 1e-9 ? 0 : Glass.bend(g, n) / g, y0 = (i + .5) / N;
    sc.beginPath(); sc.moveTo(0, Y(y0)); sc.lineTo(sideX(0), Y(y0)); sc.lineTo(sideX(dist), Y(y0 + sx * q * dist / SIZE)); sc.stroke();
    if (dist < end) { sc.globalAlpha = .13; sc.beginPath(); sc.moveTo(sideX(dist), Y(y0 + sx * q * dist / SIZE)); sc.lineTo(sideX(end), Y(y0 + sx * q * end / SIZE)); sc.stroke(); sc.globalAlpha = .5; } }
  sc.globalAlpha = 1; const gx = sideX(0);
  sc.fillStyle = colour('cGlass'); sc.beginPath(); sc.moveTo(gx - 9, Y(0)); for (let i = 0; i < N; i += 2) sc.lineTo(gx - 3 + h[row * N + i] * 60 / Math.max(.2, relief) * .12, Y((i + .5) / N)); sc.lineTo(gx - 9, Y(1)); sc.closePath(); sc.fill();
  if (!secret) { sc.strokeStyle = colour('cMute'); sc.setLineDash([3, 4]); sc.beginPath(); sc.moveTo(sideX(made), 2); sc.lineTo(sideX(made), H - 2); sc.stroke(); sc.setLineDash([]); }
  sc.strokeStyle = colour('cInk'); sc.lineWidth = 4; sc.lineCap = 'round'; sc.beginPath(); sc.moveTo(sideX(dist), 4); sc.lineTo(sideX(dist), H - 4); sc.stroke();
}
function setDist(cm, byHand) {
  dist = Math.max(0, Math.min(100, cm)); $('dist').value = dist; $('distV').textContent = dist < .3 ? 'touching' : dist.toFixed(dist < 10 && dist % 1 ? 1 : 0) + ' cm'; dirtyWall = dirtyPane = dirtySide = true;
  if (byHand) { sweep = null;
    if (secret && dist > made * .75) say(Math.abs(dist - made) < 2.5 ? 'There it is. Lay a coin on the glass, or <b>make one of your own</b> and send it back. <button id="own">Draw one</button>' : dist > made ? 'Too far. The rays have crossed, and the picture has come apart into threads. Go back a little.' : 'Something is gathering.');
    else if (!secret && scene.strokes.length + 1) say(dist < 1 ? 'Touching the glass, the light is still even.' : dist < made * .85 ? 'On the way there, no two rays have crossed yet.' : dist <= made * 1.08 ? 'This is the distance the glass was made for.' : 'Past the picture. Rays have started to cross, and the light folds into bright threads.'); }
}
let sweep = null; // an animated move of the wall: [from, to, start, duration]
const glide = (to, ms) => { if (still) { sweep = null; setDist(to); } else sweep = [dist, to, performance.now(), ms]; };

// ---- frames ----
let seen = true, tiltTo = [.42, -.3], tilt = [.42, -.3], lastSway = 0;
if (window.IntersectionObserver) new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe($('bench'));
function frame(t) {
  requestAnimationFrame(frame); if (!seen) return;
  solve();
  if (sweep) { const q = Math.min(1, (t - sweep[2]) / sweep[3]), e = q * q * (3 - 2 * q); const [a, b] = sweep; setDist(a + (b - a) * Math.max(0, e)); if (q === 1) sweep = null; }
  if (!wall) { if (dirtySide) { drawSide(); dirtySide = false; } return; }
  if (!still && t - lastSway > 33) { lastSway = t; const a = tiltTo[0] + .06 * Math.sin(t / 2300), b = tiltTo[1] + .1 * Math.sin(t / 3100); tilt[0] += (a - tilt[0]) * .12; tilt[1] += (b - tilt[1]) * .12; dirtyPane = true; }
  if (dirtyWall) { wall.draw({ n, dist: dist / SIZE, sun: lamp === 'sun' ? .00465 * dist / SIZE : 0, coin }); dirtyWall = false; overlay(); }
  if (dirtyPane) { pane.draw({ n, dist: dist / SIZE, tilt, rake, coin, look, lookR: .035 }); dirtyPane = false; }
  if (dirtySide) { drawSide(); dirtySide = false; }
}

// ---- the wall under your finger ----
const over = $('over'), oc = over.getContext('2d'); let pen = null;
const at = e => { const r = over.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * VIEW + .5, ((e.clientY - r.top) / r.height - .5) * VIEW + .5]; };
function overlay() {
  const s = over.width = over.height = Math.round(over.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!s) return; const Z = v => ((v - .5) / VIEW + .5) * s;
  if (look) { oc.strokeStyle = '#ff9d0a'; oc.lineWidth = s / 260; oc.beginPath(); oc.arc(Z(look[0]), Z(look[1]), .035 / VIEW * s, 0, 7); oc.stroke(); }
  if (pen) { oc.strokeStyle = pen.dark ? 'rgba(120,170,255,.75)' : 'rgba(255,240,200,.6)'; oc.lineWidth = s / 320; oc.beginPath(); for (let i = 0; i < pen.p.length; i += 2) oc.lineTo(Z((pen.p[i] + .5) / 256), Z((pen.p[i + 1] + .5) / 256)); oc.stroke(); }
}
const byte = v => Math.max(0, Math.min(255, Math.round(v * 256 - .5)));
function setLook(p) { look = p && p[0] > -.02 && p[0] < 1.02 && p[1] > -.02 && p[1] < 1.02 ? p : null; dirtyPane = dirtySide = true; overlay(); }
over.addEventListener('pointerdown', e => {
  if (e.button || pen) return; over.setPointerCapture(e.pointerId); const p = at(e);
  if (tool === 'point' || secret) { setLook(p); over.dataset.hold = 1; return; }
  if (Math.abs(dist - made) > .6) glide(made, 500);
  look = null; pen = { id: e.pointerId, w: width, dark: tool === 'dark', p: [byte(p[0]), byte(p[1])] }; scene.strokes.push(pen); redraw(); overlay();
});
over.addEventListener('pointermove', e => {
  const p = at(e);
  if (pen && e.pointerId === pen.id) { let any = false; for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const [x, y] = at(q).map(byte), k = pen.p.length; if (Math.hypot(x - pen.p[k - 2], y - pen.p[k - 1]) >= 2) { pen.p.push(x, y); any = true; } } if (any) { redraw(); overlay(); } }
  else if (!pen && (over.dataset.hold || e.pointerType === 'mouse')) setLook(p);
});
function lift(e) {
  delete over.dataset.hold; if (!pen || e.pointerId !== pen.id) return;
  const s = pen; pen = null; s.p = Pictures.thin(s.p); delete s.id;
  if (e.type === 'pointercancel' && s.p.length < 6) scene.strokes.pop();
  redraw(); overlay(); $('undo').disabled = !scene.strokes.length;
  if (scene.strokes.length === 1 && !s.dark) say('That light came from the rest of the wall, which is a little darker now.');
}
over.addEventListener('pointerup', lift); over.addEventListener('pointercancel', lift);
over.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pen) setLook(null); });
over.addEventListener('keydown', e => { // arrow keys move the pointer ring
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const l = look || [.5, .5]; setLook([Math.max(0, Math.min(1, l[0] + d[0] * .02)), Math.max(0, Math.min(1, l[1] + d[1] * .02))]); });

// ---- the glass under your finger ----
const pn = $('pane'); let coinDrag = false;
function coinAt(e) { const r = pn.getBoundingClientRect(), q = pane.hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width / r.height, tilt).map(v => Math.max(0, Math.min(1, v))); coin = [q[0], q[1], .11]; dirtyWall = dirtyPane = true; }
pn.addEventListener('pointerdown', e => { if (coin) { coinDrag = true; pn.setPointerCapture(e.pointerId); coinAt(e); } });
pn.addEventListener('pointermove', e => { if (coinDrag) coinAt(e); else if (e.pointerType === 'mouse' && !coin) { const r = pn.getBoundingClientRect(); tiltTo = [.42 + ((e.clientY - r.top) / r.height - .5) * .7, -.3 + ((e.clientX - r.left) / r.width - .5) * .9]; if (still) { tilt = tiltTo.slice(); dirtyPane = true; } } });
for (const k of ['pointerup', 'pointercancel']) pn.addEventListener(k, () => { coinDrag = false; });

// ---- buttons ----
const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', on(b)));
const all = q => [...document.querySelectorAll(q)];
const tips = { light: 'Drag on the wall to draw with light.', dark: 'Drag on the wall to take light away.', point: 'Touch the light to see which patch of glass sent it.' };
all('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; press(all('[data-tool]'), x => x === b); setLook(null); say(tips[tool]); });
$('thick').onclick = () => { width = width % 3 + 1; $('thick').textContent = ['', 'Thin line', 'Medium line', 'Thick line'][width]; };
$('undo').onclick = () => { scene.strokes.pop(); $('undo').disabled = !scene.strokes.length; redraw(); };
function start(o) { scene = Object.assign({ base: '', text: '', strokes: [], photo: null }, o); $('undo').disabled = true; press(all('[data-base]'), b => !scene.text && !scene.photo && b.dataset.base === scene.base); redraw(); if (Math.abs(dist - made) > .6) glide(made, 700); }
all('[data-base]').forEach(b => b.onclick = () => { start({ base: b.dataset.base }); say(b.dataset.base ? 'Draw over it if you like.' : 'Even light and a perfectly flat sheet. Draw something.'); });
$('wordform').onsubmit = e => { e.preventDefault(); const t = $('words').value.trim(); if (!t) return; const go = () => start({ text: t }); (document.fonts && document.fonts.load ? document.fonts.load('600 100px Fraunces', t) : Promise.resolve()).then(go, go); say('Your words, in glass. Try <b>Send this glass to someone</b>.'); $('words').blur(); };
$('photo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => { const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 512, 512); URL.revokeObjectURL(url); start({ photo: c }); say('Your photo, cut to a square. It stays on your device, so it can’t be sent as a link.'); };
  im.onerror = () => { URL.revokeObjectURL(url); say('That file didn’t open as a picture.'); }; im.src = url; };
$('rake').onclick = () => { rake = !rake; press([$('rake')], () => rake); $('rake').textContent = rake ? 'Back to clear glass' : 'Show its shape'; dirtyPane = true; if (rake) say('The same sheet under a lamp from the side, with its slopes made eight times steeper.'); };
$('coin').onclick = () => { coin = coin ? null : [.5, .4, .11]; press([$('coin')], () => !!coin); pn.classList.toggle('coin', !!coin); $('coin').textContent = coin ? 'Take the coin away' : 'Lay a coin on it'; dirtyWall = dirtyPane = true; if (coin) say('Drag the coin over the glass. What goes dark on the wall is where that glass was sending its light.'); };
$('dist').oninput = e => setDist(+e.target.value, true);
let grab = false; const sideTo = e => { const r = side.getBoundingClientRect(); setDist((e.clientX - r.left - 26) / (r.width - 44) * 100, true); };
side.onpointerdown = e => { grab = true; side.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') sideTo(e); }; side.onpointermove = e => { if (grab) sideTo(e); }; side.onpointerup = e => { if (grab) sideTo(e); grab = false; }; side.onpointercancel = () => { grab = false; };
side.addEventListener('click', e => e.preventDefault());
$('focus').onclick = () => { glide(made, 900); };
$('made').oninput = e => { const was = Math.abs(dist - made) < .6; made = +e.target.value; $('madeV').textContent = made + ' cm'; use(active); if (was) { sweep = null; setDist(made); } };
all('[data-lamp]').forEach(b => b.onclick = () => { lamp = b.dataset.lamp; press(all('[data-lamp]'), x => x === b); dirtyWall = true; if (lamp === 'sun') say(`The sun is half a degree wide. At ${Math.round(dist)} cm every point becomes a disc ${(dist * .0931).toFixed(1)} mm across.`); });
$('say').addEventListener('click', e => { if (e.target.id === 'own') { reveal(); start({}); say(tips.light + ' Then send it back.'); } });

// ---- sending ----
$('send').onclick = async () => {
  if (scene.photo) return say('A photo is too big for a link, so this one stays with you. Drawings and words can travel.');
  const home = /github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://vaporizer8.github.io/tidepool-site/to-the-light/', link = home + '#g=' + Pictures.pack(scene, made);
  if (link.length > 7000) return say('There’s so much drawn on this one that the link would be too long to survive most chat apps. Undo a few strokes first.');
  const text = 'I’m sending you a sheet of glass. Hold it to the light.';
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'Hold it to the light', text, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link); say('Link copied. Whoever opens it gets the glass without the picture, and has to find the right distance.'); }
  catch (e) { say('Copy this link: <input type="text" readonly id="lk" aria-label="Link to this glass" style="max-width:none;width:100%">'); $('lk').value = link; $('lk').select(); }
};
function reveal() { secret = false; for (const id of ['tools', 'madeRow']) $(id).hidden = false; $('focus').parentNode.hidden = false; $('gift').hidden = true; if (location.hash.startsWith('#g=')) history.replaceState(null, '', location.pathname + location.search); $('send').textContent = 'Send this glass to someone'; dirtySide = true; }

// ---- a solid for printing or milling: binary STL in millimetres ----
$('stl').onclick = () => {
  if (stage || active.N !== FINE) { say('One moment, still polishing.'); waiting = () => $('stl').click(); if (!stage) redraw(); return; }
  const N = FINE, h = heights[N], base = 4, mm = SIZE * 10, tris = 4 * (N - 1) * (N - 1) + 8 * (N - 1), b = new DataView(new ArrayBuffer(84 + 50 * tris)); let o = 84; b.setUint32(80, tris, true);
  const P = (i, j, top) => [i / (N - 1) * mm, j / (N - 1) * mm, top ? base + h[j * N + i] * mm : 0];
  const tri = (p, q, r) => { const u = [0, 1, 2].map(k => q[k] - p[k]), v = [0, 1, 2].map(k => r[k] - p[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; for (const w of [m.map(x => x / l), p, q, r]) for (const x of w) { b.setFloat32(o, x, true); o += 4; } o += 2; };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) for (const t of [1, 0]) { const a = P(i, j, t), c = P(i + 1, j, t), d = P(i, j + 1, t), e = P(i + 1, j + 1, t); if (t) { tri(a, c, e); tri(a, e, d); } else { tri(a, e, c); tri(a, d, e); } }
  const wallOf = (i, j, I, J) => { const a = P(i, j, 0), c = P(I, J, 0), d = P(i, j, 1), e = P(I, J, 1); tri(a, c, e); tri(a, e, d); };
  for (let k = 0; k < N - 1; k++) { wallOf(k, 0, k + 1, 0); wallOf(N - 1, k, N - 1, k + 1); wallOf(k + 1, N - 1, k, N - 1); wallOf(0, k + 1, 0, k); }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([b.buffer], { type: 'model/stl' })); a.href = url; a.download = 'hold-it-to-the-light.stl'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  say(`Saved: ${mm} × ${mm} mm, for acrylic and a wall at ${made} cm. The shaped side faces the wall.`);
};

// ---- begin ----
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { dirtySide = true; });
addEventListener('resize', () => { dirtyWall = dirtyPane = dirtySide = true; });
function begin() {
  const got = /^#g=/.test(location.hash) && Pictures.unpack(location.hash.slice(3));
  if (got) {
    secret = true; scene = Object.assign({ photo: null }, got.scene); made = got.cm;
    for (const id of ['tools', 'madeRow']) $(id).hidden = true; $('focus').parentNode.hidden = true; $('gift').hidden = false; $('send').textContent = 'Pass it on'; say('Pull the wall back, slowly.');
    waiting = () => {};
  } else { press(all('[data-base]'), b => b.dataset.base === 'fish'); say(tips.light); waiting = () => glide(made, 4200); }
  $('madeV').textContent = made + ' cm'; $('made').value = made; setDist(0);
  const go = () => redraw(); if (scene.text && document.fonts && document.fonts.load) Promise.race([document.fonts.load('600 100px Fraunces', scene.text), new Promise(r => setTimeout(r, 2500))]).then(go, go); else go();
}
addEventListener('hashchange', () => { if (/^#g=/.test(location.hash)) location.reload(); });
begin(); requestAnimationFrame(frame);
