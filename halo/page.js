'use strict';
{
const H = window.Halo, { RAD, dot, dirOf } = H, $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const css = n => { const p = css.p || (css.p = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }))); p.style.color = `var(${n})`; return getComputedStyle(p).color; };

// ---- the state of the sky ----
const K = {
  plate: { tab: 'Plates', say: 'Thin plates, falling flat. They make sun dogs.' },
  column: { tab: 'Columns', say: 'Long columns, falling on their side and free to roll. They make tangent arcs.' },
  parry: { tab: 'Flat side up', say: 'Columns that don’t roll: one flat side stays on top. They make Parry arcs.' },
  any: { tab: 'Tumbling', say: 'Crystals facing every way. They make plain rings.' }
};
const mk = (p, c, r, a) => ({ plate: { amount: p[0], tilt: p[1], q: p[2] }, column: { amount: c[0], tilt: c[1], q: c[2] }, parry: { amount: r[0], tilt: r[1], q: r[2] }, any: { amount: a[0], tilt: 0, q: a[1] } });
const PRE = [
  ['winter', 'A winter morning', 14, mk([30, 1.5, .2], [0, 1, 2.5], [0, .7, 2.5], [70, 1]), 'sun', 'plate', () => [H.dogAz(14 * RAD) + .012, 14 * RAD], 'Plates and a good many tumblers: a ring with a sun dog on each side. This is the sort of sky you might really meet.'],
  ['wings', 'Wings', 21, mk([0, 1, .2], [70, .8, 2.5], [0, .7, 2.5], [30, 1]), 'sun', 'column', () => [0, 43.4 * RAD], 'Mostly columns lying on their sides. The wings on top of the ring are the upper tangent arc. Lift the sun to 29° or so and see where they go.'],
  ['overhead', 'Look straight up', 22, mk([75, .8, .3], [0, .8, 2.5], [0, .7, 2.5], [25, 1]), 'all', 'plate', () => [.0, H.czaEl(22 * RAD)], 'The whole sky at once, with the point overhead in the middle and the horizon round the edge. Plates draw a white circle through the sun, all the way round, and a small coloured arc near the top of the sky.'],
  ['parry', 'Parry, 1820', 20, mk([26, 1.2, .3], [30, .6, 2], [22, .5, 2], [22, 1]), 'sun', 'parry', () => [0, 49.4 * RAD], 'A guess at the mix behind the display William Edward Parry drew from the ice in April 1820: four kinds of crystal at once. His arc sits just above the wings.'],
  ['stockholm', 'Stockholm, 1535', 27, mk([45, 1, .35], [22, 1, 2], [0, .7, 2], [33, 1]), 'all', 'plate', () => [120 * RAD, 27 * RAD], 'White circles filled the sky over Stockholm on an April morning, and somebody had them painted. A guess at that sky, seen lying on your back.'],
  ['summer', 'High summer', 66, mk([75, .8, .2], [0, 1, 2.5], [0, .7, 2.5], [25, 1]), 'sun', 'plate', () => [0, H.chaEl(66 * RAD) + .004], 'High clouds are cold in July too. With the sun above 58°, plates draw a flat band of colour low in the sky, and the sun dogs are gone.'],
  ['plane', 'From a plane', 24, mk([55, .9, .2], [20, 1, 2.5], [0, .7, 2.5], [25, 1]), 'plane', 'plate', () => [0, -24 * RAD], 'Look down into a cloud of plates and there is a second sun under the horizon: the subsun, a plain mirror image in millions of level crystals.']
];
const VIEWS = [['sun', 'Towards the sun'], ['all', 'Whole sky'], ['plane', 'Above the clouds']];
const S = { alt: 14, mix: PRE[0][3], view: 'sun', exposure: 1, tab: 'plate', names: false, look: null };
let glSky = null, preset = 'winter';
try { glSky = window.HaloSky($('sky')); } catch (e) { console.error(e); }
if (!glSky) $('skybox').insertAdjacentHTML('beforeend', '<p class="fail">The sky needs WebGL 2 with floating-point textures, and this browser doesn’t offer them. The crystal and the turning hexagon below still work.</p>');

// ---- camera: stereographic, because it keeps circles circles ----
let cam = null, cw = 0, ch = 0;
function setCam() {
  const box = $('skybox').getBoundingClientRect(); cw = box.width; ch = box.height; const wide = cw / ch;
  let f, u, half, oy = 0;
  if (S.view === 'all') { f = [0, 0, 1]; u = [-1, 0, 0]; half = 2.13 / Math.min(1, wide); }
  else {
    let pitch = S.view === 'plane' ? 2 : wide > 1 ? 32 + Math.max(0, S.alt - 34) * .42 : 34 + Math.max(0, S.alt - 34) * .42; 
    f = dirOf(0, pitch * RAD); u = dirOf(Math.PI, (90 - pitch) * RAD); half = 2 * Math.tan((S.view === 'plane' ? 50 : wide > 1 ? 41 : 46) * RAD / 2);
  }
  const r = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
  cam = { f, r, u, sx: 1 / (half * wide), sy: 1 / half, oy };
  if (glSky) {
    const dpr = Math.min(devicePixelRatio || 1, 2), s = Math.min(dpr, Math.sqrt(1.15e6 / (cw * ch)));
    glSky.cam = cam; glSky.resize(Math.round(cw * s), Math.round(ch * s));
  }
  const o = $('over'), d = devicePixelRatio || 1; if (o.width !== Math.round(cw * d) || o.height !== Math.round(ch * d)) { o.width = Math.round(cw * d); o.height = Math.round(ch * d); }
}
const toPx = v => { const c = dot(v, cam.f), k = 2 / (1 + c); return [(k * dot(v, cam.r) * cam.sx + 1) * cw / 2, (1 - k * dot(v, cam.u) * cam.sy) * ch / 2, c]; };
const fromPx = (x, y) => {
  const X = (2 * x / cw - 1) / cam.sx, Y = (1 - 2 * y / ch) / cam.sy, q = (X * X + Y * Y) / 4;
  return [0, 1, 2].map(i => (cam.f[i] * (1 - q) + cam.r[i] * X + cam.u[i] * Y) / (1 + q));
};

// ---- labels and the ring that marks the asked-about spot ----
function around(sep, ang) { // a point sep degrees from the sun, ang from straight up, clockwise as seen
  const a = S.alt * RAD, s = dirOf(0, a), up = dirOf(Math.PI, Math.PI / 2 - a), rt = [0, -1, 0], c = Math.cos(sep * RAD), t = Math.sin(sep * RAD);
  return [0, 1, 2].map(i => c * s[i] + t * (Math.cos(ang * RAD) * up[i] + Math.sin(ang * RAD) * rt[i]));
}
function labels() {
  const a = S.alt * RAD, m = S.mix, L = [], on = (k, t) => m[k].amount > 3 && m[k].tilt <= t, loose = m.any.amount > 3 || (m.plate.amount > 3 && m.plate.tilt > 12) || (m.column.amount > 3 && m.column.tilt > 12);
  if (loose) { L.push(['22° halo', around(22.4, 232), -1, .6]); L.push(['46° halo', around(47, 68), 1, 0]); }
  if (on('plate', 12)) {
    const z = H.dogAz(a); if (S.alt < 52) { L.push(['sun dog', dirOf(z, a), -1, 0], ['sun dog', dirOf(-z, a), 1, 0]); }
    if (S.alt < 80) L.push(['parhelic circle', dirOf((S.view === 'all' ? 85 : 42) * RAD, a), S.view === 'all' ? 1 : 0, -1.2]);
    if (S.alt > 3 && S.alt < 31.5) L.push(['circumzenithal arc', dirOf(0, H.czaEl(a)), 0, -1.4]);
    if (S.alt > 58.5) L.push(['circumhorizontal arc', dirOf(0, H.chaEl(a)), 0, -1.5]);
    if (S.view === 'plane') { L.push(['subsun', dirOf(0, -a), 1, 0]); if (S.alt < 52) L.push(['sub-sun dog', dirOf(z, -a), -1, 0]); }
  }
  if (on('column', 12)) {
    if (S.alt >= 29) L.push(['circumscribed halo', around(24, 128), 1, .4]);
    else { L.push(['supralateral arc', around(47, 40), 1, 0]); L.push(['upper tangent arc', around(25, 38), 1, -.2]); if (S.view === 'plane' || S.alt > 26) L.push(['lower tangent arc', around(22, 180), 1, .8]); }
  }
  if (on('parry', 6)) { const e = H.parryEl(a).filter(x => x > a + 20 * RAD && x < Math.PI / 2).pop(); if (e) L.push(['Parry arc', dirOf(6 * RAD, e), -1, -.9]); }
  return L.filter(l => S.view === 'plane' || l[1][2] > .05);
}
function overlay() {
  const c = $('over').getContext('2d'), d = $('over').width / cw; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, cw, ch);
  if (S.names) {
    c.font = `600 ${cw < 480 ? 13 : 15}px "Work Sans",sans-serif`; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const used = [];
    for (const [t, v, side, dy] of labels()) {
      const [x, y, dep] = toPx(v); if (dep < -.3 || x < 0 || x > cw || y < 0 || y > ch) continue;
      const w = c.measureText(t).width; let tx = side > 0 ? x + 24 : side < 0 ? x - 24 - w : x - w / 2, ty = y + dy * 18; tx = clamp(tx, 6, cw - w - 6); ty = clamp(ty, 12, ch - 12);
      for (let i = 0; i < 12 && used.some(b => Math.abs(b[1] - ty) < 18 && tx < b[0] + b[2] + 6 && b[0] < tx + w + 6); i++) ty += ty > ch - 30 ? -19 : 19;
      used.push([tx, ty, w]); c.lineWidth = 4; c.strokeStyle = 'rgba(8,18,32,.8)'; c.strokeText(t, tx, ty); c.fillStyle = '#fff'; c.fillText(t, tx, ty);
    }
  }
  if (S.look) { const [x, y, dep] = toPx(S.look); if (dep > -.6) for (const [w, s] of [[4, 'rgba(8,18,32,.6)'], [1.8, '#fff']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.arc(x, y, 11, 0, 7); c.stroke(); } }
}

// ---- asking a spot in the sky who lit it ----
// Send rays from the sun until enough of them land within REACH of the spot, then sort them by route.
const REACH = 1.1, WANT = 80, R = H.rng((Date.now() ^ 0x5bd1e995) >>> 0); let ask = null, found = null, gem = null, pick = 0;
function lookAt(v) { S.look = v; ask = { got: [], tries: 0, ms: 0, t: performance.now() }; found = null; gem = null; overlay(); told('<p class="note">Asking the crystals…</p>'); $('next').disabled = true; drawGem(); }
function askSome(dt) {
  if (!ask) return; const t0 = performance.now(), near = Math.cos(REACH * RAD), a = S.alt * RAD;
  while (performance.now() - t0 < clamp(dt * .5, 9, 80) && ask.got.length < WANT) for (let i = 0; i < 400; i++) { ask.tries++; const r = H.sample(a, S.mix, R); if (r && dot(r.see, S.look) > near) ask.got.push(r); }
  ask.ms += performance.now() - t0; if (ask.got.length >= WANT || ask.ms > 2200 || (ask.ms > 300 && performance.now() - ask.t > 5000)) answer();
}
const share = () => H.KINDS.reduce((s, k) => s + S.mix[k].amount, 0);
function answer() {
  const g = {}; let tot = 0; for (const r of ask.got) { const n = H.name(r, S.alt), k = r.kind + n; (g[k] = g[k] || { name: n, kind: r.kind, w: 0, rays: [] }).rays.push(r); g[k].w += r.w; tot += r.w; }
  const best = Object.values(g).sort((x, y) => y.w - x.w)[0], tries = ask.tries, n = ask.got.length; ask = null;
  if (!best) { found = null; gem = null; $('next').disabled = true; drawGem(); const s = Math.acos(clamp(dot(S.look, dirOf(0, S.alt * RAD)), -1, 1)) / RAD; told(share() ? `<p><b>Nobody.</b> I sent ${big(tries)} rays and none came from here.${s < 21 && s > 1.5 ? ' You’re inside the ring, where the light can’t bend little enough to arrive.' : ''} Try one of the bright arcs.</p>` : '<p><b>Nobody.</b> There are no crystals in the air. Add some with “How many”.</p>'); return; }
  best.rays.sort((x, y) => x.path.length - y.path.length || y.w - x.w); found = { ...best, frac: best.w / tot, tries, n, others: Object.values(g).filter(x => x.name !== best.name).sort((x, y) => y.w - x.w) }; pick = 0; showPick();
}
const big = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : n.toLocaleString('en-US');
const told = h => { $('told').innerHTML = h; };
const KN = { plate: 'plate', column: 'column', parry: 'column with a flat side up', any: 'tumbling crystal' };
const ABOUT = {
  'sun dog': 'The sides stand upright, so this route only works beside the sun.',
  '22° halo': 'Whichever way the crystal faces, this route bends light at least 22°.',
  '46° halo': 'A side and an end make a steeper prism, so the light bends at least 46°.',
  'circumzenithal arc': 'Every plate has the same flat top, so the colours come out very clean.',
  'circumhorizontal arc': 'The same corner as the arc overhead, used in the other direction.',
  'parhelic circle': 'Light leaves an upright mirror at the height it came in, so this makes a level white line at the height of the sun.',
  'subsun': 'A level mirror, so you see the sun upside down.',
  'sun pillar': 'A level mirror, rocking a little, stretches the sun upwards.',
  'upper tangent arc': 'The columns point every way round the compass, and together they spread the top of the ring into wings.',
  'lower tangent arc': 'The same columns as the wings above, bending light the other way.',
  'circumscribed halo': 'The upper and lower tangent arcs have joined up.',
  'Parry arc': 'This column can’t roll, so its light keeps to one narrow line.',
  'supralateral arc': 'In by one kind of face and out by the other: columns doing what makes the 46° halo.',
  'infralateral arc': 'In by one kind of face and out by the other: columns doing what makes the 46° halo.',
  'sub-sun dog': 'A sun dog with one more bounce, off a flat face, which sends it below the horizon.',
  'subparhelic circle': 'An upright mirror and a level one, in either order.',
  'an unnamed bounce': 'Not every route gets a name. This light is spread thinly over the sky.'
};
function showPick() {
  gem = found.rays[pick % found.rays.length]; $('next').disabled = found.rays.length < 2; drawGem();
  const r = gem, f = k => H.isEnd(k) ? (r.kind === 'plate' ? (H.toWorld(r.F, H.NORM[k])[2] > 0 ? 'the flat top' : 'the flat bottom') : 'an end') : 'a side', a = r.path[0], b = r.path[r.path.length - 1], mid = r.path.length - 2;
  const turn = !H.isEnd(a) && !H.isEnd(b) ? Math.min((a - b + 6) % 6, (b - a + 6) % 6) : -1;
  const way = r.bounced ? `The light bounced off ${f(a)} without going in.` : `In through ${f(a)}, ${mid ? `${mid} bounce${mid > 1 ? 's' : ''} inside, ` : ''}out through ${turn === 2 ? 'the side after next' : turn === 0 ? 'the same side' : turn === 3 ? 'the opposite side' : turn === 1 ? 'the side next to it' : f(b)}.`;
  const dev = Math.acos(clamp(dot(r.out, r.d), -1, 1)) / RAD, pc = Math.round(found.frac * 100), oth = found.others.slice(0, 2).filter(o => o.w > .03);
  told(`<p><b>${found.name[0].toUpperCase() + found.name.slice(1)}</b>, from a ${KN[r.kind]}. ${way} Turned ${dev.toFixed(1)}°.</p><p>${ABOUT[found.name] || ''}</p><p class="note">${pc >= 99 ? 'All' : pc + '%'} of the light here is like this${oth.length && pc < 99 ? `; the rest is mostly ${oth.map(o => o.name).join(' and ')}` : ''}. I sent ${big(found.tries)} rays from the sun and ${found.n} landed on this spot.</p>`);
}
$('next').onclick = () => { if (found) { pick++; showPick(); } };

// ---- drawing one crystal ----
const CORNER = Array.from({ length: 6 }, (_, k) => [Math.cos((k * 60 - 30) * RAD), Math.sin((k * 60 - 30) * RAD)]);
const FACES = [...Array(6).keys()].map(k => [[k, 1], [(k + 1) % 6, 1], [(k + 1) % 6, -1], [k, -1]]).concat([[...Array(6).keys()].map(k => [k, 1]), [...Array(6).keys()].map(k => [k, -1])]);
function crystal(c, F, q, proj, ice, lit, thin) { // proj: world point -> [x, y, depth towards the viewer]
  const P = {}; for (let k = 0; k < 6; k++) for (const s of [1, -1]) P[k + ',' + s] = proj(H.toWorld(F, [CORNER[k][0], CORNER[k][1], s * q]));
  const o = proj([0, 0, 0]); c.lineJoin = 'round';
  for (const back of [true, false]) FACES.forEach((fc, i) => {
    const depth = proj(H.toWorld(F, H.NORM[i]))[2] - o[2]; if ((depth < 0) !== back) return;
    c.beginPath(); fc.forEach((v, j) => { const p = P[v[0] + ',' + v[1]]; j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath();
    const hot = lit && lit[i]; c.fillStyle = hot || ice; c.globalAlpha = hot ? .34 : back ? .06 : .08 + .12 * Math.abs(depth) / (Math.abs(depth) + 14); c.fill();
    c.globalAlpha = back ? .3 : .95; c.strokeStyle = ice; c.lineWidth = back ? 1 : thin ? 1.2 : 1.7; c.stroke(); c.globalAlpha = 1;
  });
}
let yaw = .45;
function fit(cv) { const d = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return [c, w, h]; }
function arrow(c, a, b, col, w, head) {
  c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); if (!head) return;
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [a[0] + (b[0] - a[0]) * head, a[1] + (b[1] - a[1]) * head]; c.beginPath(); c.moveTo(m[0] + 8 * Math.cos(t), m[1] + 8 * Math.sin(t)); for (const s of [2.5, -2.5]) c.lineTo(m[0] + 8 * Math.cos(t + s), m[1] + 8 * Math.sin(t + s)); c.fill();
}
function drawGem() {
  const [c, w, h] = fit($('gem')), pitch = .3, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), mute = css('--mute');
  const r = gem, s = Math.min(w * .36, h * .36) / Math.max(1, r ? r.q * .95 : 1);
  // the sun stands to the left; dragging walks round the crystal
  const proj = v => { const x = -(v[0] * cy + v[1] * sy), y = -v[0] * sy + v[1] * cy; return [w / 2 + s * x, h / 2 - s * (v[2] * cp - y * sp), s * (y * cp + v[2] * sp)]; };
  if (!r) return;
  const ice = css('--ice'), sun = css('--sun'), rgb = H.RGB[r.li].map(x => Math.round(255 * Math.pow(clamp(x / Math.max(...H.RGB[r.li]), 0, 1), 1 / 2.2))), col = `rgb(${rgb})`;
  const W = r.pts.map(p => H.toWorld(r.F, p)), far = 1.25 * w / s, A = W[0].map((x, i) => x - far * r.d[i]), Z = W[W.length - 1].map((x, i) => x + far * r.out[i]), pj = v => proj(v).slice(0, 2);
  const dark = matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const ray = (a, b, k, wd, hd) => { if (!dark && k === col) arrow(c, a, b, 'rgba(30,40,55,.55)', wd + 2, 0); arrow(c, a, b, k, wd, hd); };
  const lit = { [r.path[0]]: sun, [r.path[r.path.length - 1]]: col };
  const edge = (p, q) => { let t = 1; for (const [i, lo, hi] of [[0, 34, w - 34], [1, 26, h - 26]]) { const d = q[i] - p[i]; if (d > 1e-6) t = Math.min(t, (hi - p[i]) / d); if (d < -1e-6) t = Math.min(t, (lo - p[i]) / d); } return p.map((x, i) => x + (q[i] - x) * Math.max(0, t)); };
  const eA = edge(pj(W[0]), pj(A)), eZ = edge(pj(W[W.length - 1]), pj(Z));
  ray(eA, pj(W[0]), sun, 2.5, .3); crystal(c, r.F, r.q, proj, ice, lit);
  for (let i = 1; i < W.length; i++) ray(pj(W[i - 1]), pj(W[i]), col, 2.2, 0);
  ray(pj(W[W.length - 1]), eZ, col, 2.5, .8);
  c.font = '600 13px "Work Sans",sans-serif'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = css('--card');
  const word = (t, p, k) => { const tw = c.measureText(t).width, x = clamp(p[0] - tw / 2, 4, w - tw - 4), y = clamp(p[1] + (p[1] < h / 2 ? -13 : 15), 9, h - 9); c.strokeText(t, x, y); c.fillStyle = k; c.fillText(t, x, y); };
  word('from the sun', eA, sun); word('to your eye', eZ, css('--ink'));
}
{ let grab = null; const g = $('gem'); g.onpointerdown = e => { grab = [e.clientX, yaw]; g.setPointerCapture(e.pointerId); }; g.onpointermove = e => { if (grab) { yaw = grab[1] + (e.clientX - grab[0]) * .01; drawGem(); } }; g.onpointerup = g.onpointercancel = () => { grab = null; }; }

// ---- the crystals drifting past in the control panel ----
const flock = Array.from({ length: 9 }, (_, i) => ({ x: (i + .5) / 9, y: (i * .618) % 1, phi: i * 2.4, psi: i * 1.7, a: Math.sin(i * 9.1), e: Math.asin(((i * .37) % 1) * 2 - 1) }));
function drawFall(t) {
  const [c, w, h] = fit($('fall')), o = S.mix[S.tab], ice = css('--ice'), n = w < 330 ? 6 : 9, s = 15 / Math.pow(Math.max(o.q, .5), .55), tl = o.tilt * RAD;
  if (!o.amount) c.globalAlpha = .3;
  c.save(); if (!o.amount) c.filter = 'opacity(.35)';
  flock.slice(0, n).forEach((p, i) => {
    const y = ((p.y + t * .05) % 1) * (h + 50) - 25, x = (i + .5) / n * w + 5 * Math.sin(t * .4 + i), k = tl * 1.4 * Math.sin(t * 1.3 + i * 2.1), roll = p.psi + t * .5 * (i % 2 ? 1 : -1);
    const F = S.tab === 'plate' ? H.frame(Math.PI / 2 - k, p.phi, p.psi + t * .15) : S.tab === 'column' ? H.frame(k, p.phi, roll) : S.tab === 'parry' ? H.frame(k, p.phi, tl * Math.sin(t + i)) : H.frame(p.e + t * .3, p.phi + t * .2, roll);
    crystal(c, F, o.q, v => [x + s * v[1], y - s * (v[2] * .94 - v[0] * .34 * -1), s * (-v[0] * .94 + v[2] * .34)], ice, null, true);
  }); c.restore();
}

// ---- controls ----
const TILT = x => .1 * Math.pow(400, x / 100), TILTi = y => 100 * Math.log(y / .1) / Math.log(400); // 0.1° to 40°
const qr = k => k === 'plate' ? [.05, 1] : k === 'any' ? [.1, 6] : [1, 6], Q = (x, k) => { const [a, b] = qr(k); return a * Math.pow(b / a, x / 100); }, Qi = (y, k) => { const [a, b] = qr(k); return 100 * Math.log(y / a) / Math.log(b / a); };
const EXP = x => .12 * Math.pow(70, x / 100), EXPi = y => 100 * Math.log(y / .12) / Math.log(70);
const shape = q => q >= 1.15 ? `${q.toFixed(1)} times as long as wide` : q <= .87 ? `${(1 / q).toFixed(1)} times as wide as thick` : 'as long as wide';
$('tabs').innerHTML = H.KINDS.map(k => `<button data-k="${k}">${K[k].tab}<small></small></button>`).join('');
$('presets').innerHTML = PRE.map(p => `<button data-p="${p[0]}">${p[1]}</button>`).join('');
$('views').innerHTML = VIEWS.map(v => `<button data-v="${v[0]}">${v[1]}</button>`).join('');
function show() {
  const o = S.mix[S.tab];
  $('alt').value = S.alt; $('altO').textContent = S.alt + '°'; $('amt').value = o.amount; $('amtO').textContent = o.amount ? o.amount : 'none';
  $('tiltL').style.visibility = S.tab === 'any' ? 'hidden' : ''; if (S.tab !== 'any') { $('tilt').value = TILTi(o.tilt); $('tiltO').textContent = 'about ' + (o.tilt < 10 ? o.tilt.toFixed(1) : Math.round(o.tilt)) + '°'; }
  $('q').value = Qi(o.q, S.tab); $('qO').textContent = shape(o.q); $('exp').value = EXPi(S.exposure); $('expO').textContent = '×' + S.exposure.toFixed(1); $('kindSay').textContent = K[S.tab].say;
  for (const b of $('tabs').children) { const k = b.dataset.k; b.classList.toggle('on', k === S.tab); b.setAttribute('aria-pressed', k === S.tab); b.lastElementChild.textContent = S.mix[k].amount || 'none'; }
  for (const b of $('presets').children) { b.classList.toggle('on', b.dataset.p === preset); b.setAttribute('aria-pressed', b.dataset.p === preset); }
  for (const b of $('views').children) { b.classList.toggle('on', b.dataset.v === S.view); b.setAttribute('aria-pressed', b.dataset.v === S.view); }
  $('names').classList.toggle('on', S.names); $('names').setAttribute('aria-pressed', S.names);
}
let slow = false, later = 0, moved = true;
function changed(keep) { // the sky is different: start counting again
  slow = false; setCam(); if (glSky) glSky.clear(); moved = true; if (!keep) { preset = ''; $('say').textContent = ''; } show(); overlay(); if (calm || !visible.fall) drawFall(3);
  clearTimeout(later); if (S.look) later = setTimeout(() => lookAt(S.look), keep ? 0 : 250);
}
function load(id) {
  const p = PRE.find(x => x[0] === id) || PRE[0]; preset = p[0]; S.alt = p[2]; S.mix = JSON.parse(JSON.stringify(p[3])); S.view = p[4]; S.tab = p[5]; S.look = dirOf(...p[6]()); S.exposure = 1; $('say').textContent = p[7]; changed(true);
}
$('presets').onclick = e => { const b = e.target.closest('button'); if (b) { load(b.dataset.p); try { history.replaceState(null, '', '#' + b.dataset.p); } catch (_) {} } };
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { S.tab = b.dataset.k; show(); drawFall(3); } };
$('views').onclick = e => { const b = e.target.closest('button'); if (b) { S.view = b.dataset.v; const s = $('say').textContent, p = preset; changed(true); preset = p; $('say').textContent = s; show(); } };
$('names').onclick = () => { S.names = !S.names; show(); overlay(); };
$('alt').oninput = e => { S.alt = +e.target.value; changed(); };
$('amt').oninput = e => { S.mix[S.tab].amount = +e.target.value; changed(); };
$('tilt').oninput = e => { S.mix[S.tab].tilt = TILT(+e.target.value); changed(); };
$('q').oninput = e => { S.mix[S.tab].q = Q(+e.target.value, S.tab); changed(); };
$('exp').oninput = e => { S.exposure = EXP(+e.target.value); moved = true; show(); };
$('slow').onclick = () => { if (glSky) { glSky.clear(); slow = true; $('skybox').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } };
$('over').onclick = e => { const b = $('over').getBoundingClientRect(); lookAt(fromPx((e.clientX - b.left) * cw / b.width, (e.clientY - b.top) * ch / b.height)); };
$('over').onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m || !S.look) return; e.preventDefault(); const p = toPx(S.look); lookAt(fromPx(clamp(p[0] + m[0] * 10, 5, cw - 5), clamp(p[1] + m[1] * 10, 5, ch - 5))); };

// ---- the turning hexagon: a flat problem, one ray, two faces 60° apart ----
const N0 = H.N_MID, I0 = Math.asin(N0 * Math.sin(60 * RAD - Math.asin(1 / N0))); // the shallowest entry that still gets out
const bend = i => { const r1 = Math.asin(Math.sin(i) / N0), s = N0 * Math.sin(60 * RAD - r1); return s < 1 ? i + Math.asin(s) - 60 * RAD : NaN; };
const IM = Math.asin(N0 / 2), DM = bend(IM); let turnI = 0, spinning = false, tally = new Array(60).fill(0), landed = 0;
{ let a = IM, b = IM; while (a > I0 && bend(a) - DM < RAD) a -= .0005; while (b < Math.PI / 2 && bend(b) - DM < RAD) b += .0005; $('flat').textContent = `Over a ${Math.round((b - a) / RAD)}° turn, the bend changes by less than one degree.`; }
function drawTurn() {
  const [c, w, h] = fit($('turn')), tall = w < 620, gw = tall ? w : w * .42, gh = tall ? h * .46 : h, i = turnI, ice = css('--ice'), sun = css('--sun'), ink = css('--ink'), mute = css('--mute'), line = css('--line');
  c.font = '14px "Work Sans",sans-serif'; c.textBaseline = 'middle';
  // hexagon: light travels right; entry face normal points at 180° − i (up and left)
  const cx = gw / 2, cyy = gh / 2, s = Math.min(gw, gh) * .33, xy = v => [cx + s * v[0], cyy - s * v[1]], nA = Math.PI - i, nB = nA - 120 * RAD * 1, un = a => [Math.cos(a), Math.sin(a)];
  c.beginPath(); for (let k = 0; k < 6; k++) { const p = xy(un(nA + (30 + 60 * k) * RAD)); k ? c.lineTo(...p) : c.moveTo(...p); } c.closePath(); c.globalAlpha = .13; c.fillStyle = ice; c.fill(); c.globalAlpha = 1; c.strokeStyle = ice; c.lineWidth = 1.5; c.stroke();
  const r1 = Math.asin(Math.sin(i) / N0), D = bend(i), vA = Math.atan2(0, 1); // inside, the ray turns towards the inward normal
  const inward = nA + Math.PI, dir = inward + (((0 - inward + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * (r1 / i || 0);
  // choose the exit side the ray leans to, and an entry point that reaches it
  let best = null; for (const sg of [1, -1]) { const m = un(nA + sg * 120 * RAD), d = un(dir), n = un(nA); for (let u = -.48; u <= .48; u += .04) { const p = [H.AP * n[0] - u * n[1], H.AP * n[1] + u * n[0]]; let t = 9, f = 0; for (let k = 1; k < 6; k++) { const q = un(nA + k * 60 * RAD), cc = d[0] * q[0] + d[1] * q[1]; if (cc > 1e-6) { const tt = (H.AP - p[0] * q[0] - p[1] * q[1]) / cc; if (tt < t) { t = tt; f = k; } } } if (f === (sg > 0 ? 2 : 4)) { const e = [p[0] + t * d[0], p[1] + t * d[1]], v = -e[0] * n[1] + e[1] * n[0]; const sc = Math.abs(u) + Math.abs(e[0] * -m[1] + e[1] * m[0]); if (!best || sc < best.sc) best = { sc, p, e, m, sg }; } } }
  if (best) {
    const d = un(dir), c1 = d[0] * best.m[0] + d[1] * best.m[1], c2 = Math.sqrt(Math.max(0, 1 - N0 * N0 * (1 - c1 * c1))), o = d.map((x, k) => N0 * x + (c2 - N0 * c1) * best.m[k]);
    const P = xy(best.p), E = xy(best.e); arrow(c, [8, P[1]], P, sun, 2.5, .5); arrow(c, P, E, sun, 2.5, 0);
    c.setLineDash([4, 5]); arrow(c, E, [gw - 8, E[1]], mute, 1.2, 0); c.setLineDash([]);
    const T = 1.35, Z = [E[0] + o[0] * s * T, E[1] - o[1] * s * T]; arrow(c, E, Z, sun, 2.5, .75);
    const an = Math.atan2(o[1], o[0]); c.strokeStyle = ink; c.lineWidth = 1.5; c.beginPath(); c.arc(E[0], E[1], s * .62, Math.min(0, -an), Math.max(0, -an)); c.stroke();
    c.fillStyle = ink; c.font = '600 15px "Work Sans",sans-serif'; c.fillText((D / RAD).toFixed(1) + '°', Math.min(E[0] + s * .78, gw - 42), E[1] + (an < 0 ? 1 : -1) * s * .78 * Math.tan(Math.abs(an) / 2));
  }
  // graph: bend against turn, and the pile of landed light on the right
  c.font = '14px "Work Sans",sans-serif';
  const x0 = (tall ? 0 : gw + 16) + 40, y0 = (tall ? gh + 26 : 26), hw = Math.min(110, w * .2), x1 = w - hw - 14, y1 = h - 34, X = a => x0 + (a - I0) / (Math.PI / 2 - I0) * (x1 - x0), Y = d => y1 - (d / RAD - 15) / 33 * (y1 - y0);
  c.strokeStyle = line; c.lineWidth = 1; c.fillStyle = mute; for (const d of [20, 30, 40]) { c.beginPath(); c.moveTo(x0, Y(d * RAD)); c.lineTo(w, Y(d * RAD)); c.stroke(); c.textAlign = 'right'; c.fillText(d + '°', x0 - 6, Y(d * RAD)); } c.textAlign = 'left';
  c.fillText('how far the ray is bent', x0 - 32, y0 - 14); c.fillText(tall ? 'how the crystal is turned' : 'how the crystal is turned', x0, h - 14); c.fillText('light', x1 + 14, y0 - 14);
  const mx = Math.max(4, ...tally); tally.forEach((v, k) => { if (!v) return; const d = 15 + k * .55; c.fillStyle = sun; const a = Y((d + .55) * RAD), b = Y(d * RAD); c.fillRect(x1 + 14, a + .5, (hw - 2) * v / mx, b - a - 1); });
  c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); for (let k = 0; k <= 160; k++) { const a = I0 + 1e-4 + (Math.PI / 2 - I0 - 1e-4) * k / 160; k ? c.lineTo(X(a), Y(bend(a))) : c.moveTo(X(a), Y(bend(a))); } c.stroke();
  c.fillStyle = sun; c.strokeStyle = css('--card'); c.lineWidth = 2; c.beginPath(); c.arc(X(i), Y(D), 7, 0, 7); c.fill(); c.stroke();
  $('thO').textContent = `bent ${(D / RAD).toFixed(1)}°`;
}
const setTurn = x => { turnI = I0 + 2e-4 + (Math.PI / 2 - I0 - .02) * x; };
$('th').oninput = e => { spinning = false; $('spin').textContent = 'Let it tumble'; setTurn(e.target.value / 1000); drawTurn(); };
$('spin').onclick = () => { spinning = !spinning; $('spin').textContent = spinning ? 'Hold it still' : 'Let it tumble'; if (spinning) { tally.fill(0); landed = 0; } };
function tumble() { // many crystals at random turns; the picture shows one of them
  for (let k = 0; k < 6 && landed < 6000; k++) { const x = Math.random(); setTurn(x); const wd = Math.cos(turnI); if (Math.random() < wd) { const b = Math.floor((bend(turnI) / RAD - 15) / .55); if (b >= 0 && b < 60) tally[b]++; landed++; } }
  const x = .5 + .5 * Math.sin(performance.now() / 1400); setTurn(x); $('th').value = x * 1000; drawTurn(); if (landed >= 6000) { spinning = false; $('spin').textContent = 'Let it tumble'; }
}

// ---- the loop ----
const visible = { skybox: true, fall: false, turn: false }, io = new IntersectionObserver(es => es.forEach(e => { visible[e.target.id] = e.isIntersecting; })); for (const k in visible) io.observe($(k));
let last = 0, batch = 60000, fallT = 0, tick = 0;
const LIMIT = 260; // rays per pixel, after which the picture is as good as it gets
function loop(now) {
  requestAnimationFrame(loop); const dt = now - last; last = now; tick++; askSome(dt);
  if (glSky && visible.skybox && !document.hidden) {
    const full = LIMIT * glSky.gl.canvas.width * glSky.gl.canvas.height; let n = 0;
    if (glSky.count < full) {
      if (dt > 45) batch = Math.max(8000, batch * .7); else if (dt < 21) batch = Math.min(1.5e6, batch * 1.12);
      n = slow ? Math.min(batch, Math.max(3, glSky.count * .022)) | 0 : batch | 0; glSky.add(S, n); if (slow && n >= (batch | 0)) slow = false;
    }
    const gl = calm || slow ? 0 : 420;
    if (n || moved || (gl && tick % 2 === 0)) { const few = slow || glSky.count / (glSky.gl.canvas.width * glSky.gl.canvas.height) < .02; glSky.draw(S, { glints: share() ? gl : 0, t: (now / 9000) % 1, pt: 2.6 * glSky.gl.canvas.width / cw, sig: few && slow ? .8 : 0 }); moved = false; }
    if (tick % 6 === 0) $('rays').textContent = glSky.count ? big(glSky.count) + ' rays' : '';
  }
  if (visible.fall && !calm && tick % 2 === 0) { fallT += Math.min(.1, 2 * dt / 1000); drawFall(fallT); }
  if (spinning && visible.turn) tumble();
}
let rz = 0; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { const b = $('skybox').getBoundingClientRect(); if (Math.abs(b.width - cw) > 1 || Math.abs(b.height - ch) > 1) { setCam(); moved = true; if (glSky) glSky.clear(); } overlay(); drawGem(); drawTurn(); drawFall(fallT || 3); }, 80); }).observe(document.body);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { drawGem(); drawTurn(); drawFall(fallT || 3); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (PRE.some(p => p[0] === h)) load(h); });
$('sky').addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
window.haloPage = { S, load, changed, sky: glSky, loopOnce: n => { glSky.add(S, n); moved = true; }, get cam() { return cam; }, get found() { return found; }, toPx, fromPx };
setTurn(.12); load(location.hash.slice(1)); drawTurn(); if (!calm) slow = true; requestAnimationFrame(loop);
if (document.fonts) document.fonts.ready.then(() => { overlay(); drawGem(); drawTurn(); });
}
