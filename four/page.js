// One more way to turn: the page. The geometry is in four.js; this file draws and listens.
(function () {
'use strict';
const F = Four, $ = id => document.getElementById(id), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

// ---------- colours ----------
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe);
const col = {};
function readColours() {
  for (const k of ['ink', 'mute', 'line', 'card', 'sheet', 'grid', 'wood', 'ana', 'kata', 'edge']) {
    probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
  }
}
const rgba = (c, a = 1) => `rgba(${c.map(x => Math.round(clamp(x, 0, 255))).join()},${a})`;
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
// wood in our space, orange towards ana, blue towards kata
const tint = w => mix(col.wood, w > 0 ? col.ana : col.kata, Math.min(1, Math.abs(w)) ** 0.6);
const lit = (c, s) => c.map(x => x * s);

// ---------- a camera on a canvas ----------
const views = [];
function View(id, draw, o) {
  const cv = $(id), g = cv.getContext('2d'), v = { cv, g, yaw: o.yaw, pitch: o.pitch, dirty: true, seen: true, eye: o.eye || 7, lo: o.lo ?? -1.5, hi: o.hi ?? 1.5 };
  v.size = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    v.w = r.width; v.h = r.height;
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.lineJoin = g.lineCap = 'round';
  };
  v.aim = (scale, cx, cy) => { v.s = scale; v.cx = cx ?? v.w / 2; v.cy = cy ?? v.h / 2; v.a = [Math.cos(v.yaw), Math.sin(v.yaw), Math.cos(v.pitch), Math.sin(v.pitch)]; };
  v.cam = p => { const [c, s, cp, sp] = v.a, x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; return [x, p[2] * cp + y * sp, y * cp - p[2] * sp]; };
  v.at = p => { const q = v.cam(p), f = v.eye / (v.eye + q[2]); return [v.cx + v.s * f * q[0], v.cy - v.s * f * q[1], q[2]]; };
  v.faces = (n, p) => { const m = v.cam(n), q = v.cam(p); return m[0] * -q[0] + m[1] * -q[1] + m[2] * (-v.eye - q[2]) > 0; };
  v.light = n => { const m = v.cam(n), l = F.len(m) || 1; return 0.8 + 0.2 * (-0.35 * m[0] + 0.75 * m[1] - 0.55 * m[2]) / l; };
  v.path = pts => { g.beginPath(); pts.forEach((p, i) => { const q = v.at(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); };
  v.poly = (pts, fill, line, width = 1) => { v.path(pts); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); } };
  v.line = (a, b, line, width = 1) => { const p = v.at(a), q = v.at(b); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.strokeStyle = line; g.lineWidth = width; g.stroke(); };
  v.draw = () => { v.size(); if (!v.w) return; g.clearRect(0, 0, v.w, v.h); draw(v, g); };
  let held = null;
  const nudge = (dx, dy) => { v.yaw += dx; v.pitch = clamp(v.pitch + dy, v.lo, v.hi); v.dirty = true; };
  cv.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!held) return; nudge((e.clientX - held[0]) * -0.01, (e.clientY - held[1]) * 0.01); held = [e.clientX, e.clientY]; });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { held = null; });
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (k) { nudge(...k); e.preventDefault(); }
  });
  views.push(v); return v;
}
function sheet(v, r, alpha = 0.86) {
  v.poly([[-r, -r, 0], [r, -r, 0], [r, r, 0], [-r, r, 0]], rgba(col.sheet, alpha), rgba(col.grid), 1.2);
  for (let i = 1; i < 8; i++) { const t = -r + 2 * r * i / 8; v.line([t, -r, 0], [t, r, 0], rgba(col.grid, 0.6)); v.line([-r, t, 0], [r, t, 0], rgba(col.grid, 0.6)); }
}
// the creature in the sheet, looking at the middle
function creature(v, g, x, y, s) {
  const d = F.unit([-x, -y]), n = [-d[1], d[0]], at = (a, b) => [x + (d[0] * a + n[0] * b) * s, y + (d[1] * a + n[1] * b) * s, 0];
  v.poly([at(1.1, 0), at(-0.8, 0.7), at(-0.8, -0.7)], rgba(col.ink), null);
  const e = v.at(at(0.35, 0)); g.beginPath(); g.arc(e[0], e[1], Math.max(1.4, v.s * s * 0.16), 0, 7); g.fillStyle = rgba(col.sheet); g.fill();
}

// ---------- 1. passing through ----------
const twins = { c5: ['tetrahedron', '5-cell'], c8: ['cube', 'tesseract'], c16: ['octahedron', '16-cell'], c24: ['rhombic', '24-cell'], c120: ['dodecahedron', '120-cell'], c600: ['icosahedron', '600-cell'] };
const flatLead = { corner: 'corner', edge: 'edge', face: 'edge', cell: 'cell' };
let flat, deep, h = 0.3, playing = !still;
function setPass() {
  const id = $('shape').value, kind = $('lead').value, A = F.get(twins[id][0]), B = F.get(id);
  if (kind === 'any') { flat = F.pose(A, F.randomTurn(3, Math.random)); deep = F.pose(B, F.randomTurn(4, Math.random)); }
  else { flat = F.pose(A, F.toLast(F.lead(A, flatLead[kind]))); deep = F.pose(B, F.toLast(F.lead(B, kind))); }
  showPass();
}
const span = P => { const z = P.verts.map(v => v[P.S.n - 1]); return [Math.min(...z), Math.max(...z)]; };
const level = (P, t) => { const [a, b] = span(P); return lerp(a, b, clamp(t, 0, 1)); };
// corners of each face of a 3D solid in order round the face
function rings(P) {
  return P.S.cells.map((c, k) => {
    const n = P.normals[k], pts = c.map(i => P.verts[i]), o = [0, 1, 2].map(q => pts.reduce((s, p) => s + p[q], 0) / pts.length);
    const u = F.unit(pts[0].map((x, q) => x - o[q])), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return pts.map(p => { const d = p.map((x, q) => x - o[q]); return [Math.atan2(F.dot(d, w), F.dot(d, u)), p]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  });
}
function clip(pts, side) {                                   // keep the part of a polygon above (1) or below (-1) the sheet
  const out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], za = a[2] * side, zb = b[2] * side;
    if (za >= 0) out.push(a);
    if ((za >= 0) !== (zb >= 0)) { const t = za / (za - zb); out.push(a.map((x, k) => lerp(x, b[k], t))); }
  });
  return out;
}
function outline(cut) {                                      // pieces of a flat slice, joined into one polygon
  if (!cut.pieces.length) return [];
  const o = [0, 1].map(k => cut.points.reduce((s, p) => s + p[k], 0) / cut.points.length);
  return cut.points.slice().sort((a, b) => Math.atan2(a[1] - o[1], a[0] - o[0]) - Math.atan2(b[1] - o[1], b[0] - o[0]));
}
const v3 = View('p3', (v, g) => {
  v.aim(Math.min(v.w * 0.32, v.h * 0.4), v.w / 2, v.h * 0.52);
  const z = level(flat, h), cut = F.slice(flat, z);
  const faces = rings(flat).map((r, k) => ({ r: r.map(p => [p[0], p[1], p[2] - z]), n: flat.normals[k] }));
  const part = (side, front, a, la) => faces.forEach(f => {
    if (v.faces(f.n, f.r[0]) !== front) return;
    const p = clip(f.r, side); if (p.length > 2) v.poly(p, rgba(lit(tint(f.n[2]), v.light(f.n)), a), rgba(col.edge, la), 1);
  });
  part(-1, true, 1, 0.7);
  sheet(v, 1.2); creature(v, g, 0.35, -1.02, 0.11);
  const ring = outline(cut);
  if (ring.length) v.poly(ring.map(p => [...p, 0]), rgba(col.wood), null);
  part(1, false, 0.1, 0.18); part(1, true, 0.2, 0.4);
  for (const p of cut.pieces) v.line([...cut.points[p.ids[0]], 0], [...cut.points[p.ids[1]], 0], rgba(lit(tint(p.lean), 0.92)), 4);
}, { yaw: 0.42, pitch: 0.62, lo: 0.2, hi: 1.5 });

function drawSlice(v, P, z, opt) {
  const cut = F.slice(P, z), many = P.S.edges.length > 300, back = [], front = [];
  if (opt.ghost) for (const [i, j] of P.S.edges) {
    const a = P.verts[i], b = P.verts[j], za = a[3] - z, zb = b[3] - z, put = (p, q, c) => { (v.cam(p)[2] + v.cam(q)[2] > 0 ? back : front).push([p, q, c]); };
    if (za * zb < 0) { const t = za / (za - zb), m = a.map((x, k) => lerp(x, b[k], t)); put(a, m, za > 0 ? col.ana : col.kata); put(m, b, zb > 0 ? col.ana : col.kata); }
    else put(a, b, za + zb > 0 ? col.ana : col.kata);
  }
  const fade = many ? 0.22 : 0.62;
  back.forEach(([a, b, c]) => v.line(a, b, rgba(c, fade), many ? 0.8 : 1.6));
  for (const f of cut.pieces) {
    const p = f.ids.map(i => cut.points[i]); if (!v.faces(f.normal, p[0])) continue;
    v.poly(p, rgba(lit(opt.plain ? col.wood : tint(f.lean), v.light(f.normal))), rgba(col.edge, many ? 0.75 : 0.9), many ? 0.9 : 1.5);
  }
  front.forEach(([a, b, c]) => v.line(a, b, rgba(c, fade * 0.7), many ? 0.6 : 1.3));
  return cut;
}
const v4 = View('p4', v => {
  v.aim(Math.min(v.w, v.h) * 0.42);
  drawSlice(v, deep, level(deep, h), { ghost: $('ghost').checked });
}, { yaw: 0.6, pitch: 0.42 });

const sideNames = { 3: 'a triangle', 4: 'four sides', 5: 'a pentagon', 6: 'a hexagon', 8: 'an octagon', 10: 'a decagon' };
function nameFlat(cut) { const n = cut.pieces.length; return n ? sideNames[n] || n + ' sides' : 'nothing'; }
function nameSolid(m) {
  const k = JSON.stringify(m.sides);
  return m.even ? { '{"3":4}': 'a regular tetrahedron', '{"4":6}': 'a cube', '{"3":8}': 'a regular octahedron', '{"3":8,"4":6}': 'a cuboctahedron', '{"4":12}': 'a rhombic dodecahedron', '{"5":12}': 'a regular dodecahedron', '{"3":20}': 'a regular icosahedron' }[k]
    : { '{"3":4}': 'a tetrahedron', '{"4":6}': 'a six-sided box', '{"3":4,"6":4}': 'a tetrahedron with its corners cut off', '{"4":6,"6":2}': 'a six-sided prism', '{"4":6,"6":8}': 'an octahedron with its corners cut off' }[k];
}
function showPass() {
  $('hv').textContent = Math.round(clamp(h, 0, 1) * 100) + '%'; $('h').value = h * 1000;
  const names = twins[$('shape').value], a = F.slice(flat, level(flat, h)), m = F.measure(F.slice(deep, level(deep, h)));
  $('c3').innerHTML = `In the sheet: <b>${nameFlat(a)}</b>.<br>What it is: ${{ rhombic: 'a rhombic dodecahedron', icosahedron: 'an icosahedron', octahedron: 'an octahedron' }[names[0]] || 'a ' + names[0]}.`;
  const nm = nameSolid(m), c = `${m.faces} faces, ${m.corners} corners`;
  $('c4').innerHTML = `In the room: <b>${m.faces ? nm || c : 'nothing'}</b>${nm ? ', ' + c : ''}.<br>What it is: a ${names[1]}.`;
  v3.dirty = v4.dirty = true;
}
function setPlay(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; }
$('h').oninput = e => { setPlay(false); h = e.target.value / 1000; showPass(); };
$('play').onclick = () => setPlay(!playing);
$('shape').onchange = setPass; $('lead').onchange = setPass; $('ghost').onchange = () => { v4.dirty = true; };

// ---------- 2. folding ----------
const decode = s => [...s].map(c => c === 'r' ? -1 : +c);
const net = { 3: { i: 0 }, 4: { i: 0 } };
let shut = 0.3, rolled = 0;
function setNet(n, i) {
  const list = NETS[n], N = net[n]; N.i = (i + list.length) % list.length; N.tree = decode(list[N.i]);
  // the lamp hangs clear of the highest point the net reaches on its way
  let top = 0; for (let k = 0; k <= 40; k++) for (const c of F.fold(N.tree, n, k / 40 * Math.PI / 2)) for (const p of c) top = Math.max(top, p[n - 1]);
  N.lamp = Math.max(5.2, top * 1.45);
  $(`n${n}v`).textContent = `Net ${N.i + 1} of ${list.length}`; showFold();
}
function boxNow(n) {
  const cells = F.fold(net[n].tree, n, (1 - shut) * Math.PI / 2);
  if (!rolled) return cells;
  const a = rolled * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  const out = cells.map(q => q.map(p => { const r = p.slice(), z = p[n - 1] - 1; r[0] = p[0] * c + z * s; r[n - 1] = -p[0] * s + z * c; return r; }));
  const low = Math.min(...out.flat().map(p => p[n - 1]));   // it rolls on the floor, not through it
  out.forEach(q => q.forEach(p => { p[n - 1] -= low; }));
  return out;
}
const shade = (p, L) => { const k = L / Math.max(0.3, L - p[p.length - 1]); return p.slice(0, -1).map(x => x * k); };
const QUAD = [0, 1, 3, 2], mean = (ps, k) => ps.reduce((s, p) => s + p[k], 0) / ps.length;
const u3 = View('u3', (v, g) => {
  const cells = boxNow(3), L = net[3].lamp, sh = cells.map(c => QUAD.map(i => [...shade(c[i], L), 0]));
  const reach = Math.max(4.4, ...sh.flat().map(p => Math.max(Math.abs(p[0]), Math.abs(p[1]))) ) + 0.5;
  v.eye = reach * 5; v.aim(Math.min(v.w * 0.5, v.h * 0.66) / reach, v.w / 2, v.h * 0.5);
  sheet(v, reach * 0.95);
  g.save(); g.beginPath();
  sh.forEach(q => v.poly(q, rgba(mix(col.sheet, col.edge, 0.42), 0.55), rgba(col.edge, 0.55), 1.2)); g.restore();
  cells.map(c => { const q = QUAD.map(i => c[i]); return { q, d: v.cam([mean(q, 0), mean(q, 1), mean(q, 2)])[2], z: mean(q, 2) }; }).sort((a, b) => b.d - a.d)
    .forEach(f => v.poly(f.q, rgba(tint(f.z / 2.2), lerp(0.95, 0.5, ease(shut))), rgba(col.edge, 0.9), 1.5));
}, { yaw: 0.45, pitch: 0.75, lo: 0.25, hi: 1.55 });
const CUBE = [0, 1, 2].flatMap(b => [0, 1].map(s => { const f = [...Array(8).keys()].filter(i => (i >> b & 1) === s); return QUAD.map(k => f[k]); }));
const u4 = View('u4', v => {
  const L = net[4].lamp, cells = boxNow(4).map(c => c.map(p => ({ p: (q => [q[0], q[2], q[1]])(shade(p, L)), w: p[3] })));
  const all = cells.flat().map(x => x.p), lo = [0, 1, 2].map(k => Math.min(...all.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...all.map(p => p[k])));
  const mid = lo.map((x, k) => (x + hi[k]) / 2), reach = Math.max(3.4, ...all.map(p => F.len(p.map((x, k) => x - mid[k]))));
  v.eye = reach * 4; v.aim(Math.min(v.w, v.h) * 0.47 / reach);
  const a = lerp(0.9, 0.2, ease(clamp(shut * 1.3, 0, 1)));
  cells.flatMap(c => CUBE.map(f => { const q = f.map(i => c[i].p.map((x, k) => x - mid[k])); return { q, w: f.reduce((s, i) => s + c[i].w, 0) / 4, d: v.cam([mean(q, 0), mean(q, 1), mean(q, 2)])[2] }; }))
    .sort((x, y) => y.d - x.d).forEach(f => {
      const e1 = f.q[1].map((x, k) => x - f.q[0][k]), e2 = f.q[3].map((x, k) => x - f.q[0][k]);
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (!v.faces(n, f.q[0])) n = n.map(x => -x);
      v.poly(f.q, rgba(lit(tint(f.w / 2.2), v.light(n)), a), rgba(mix(col.edge, tint(f.w / 2.2), root.dataset.dark ? 0.75 * shut : 0.3 * shut), 0.9), 1.4);
    });
}, { yaw: 0.55, pitch: 0.3 });
function showFold() {
  if (!jobs.fold) $('doFold').textContent = shut > 0.5 ? 'Lay it flat' : 'Fold it up';
  $('fold').value = shut * 1000; $('roll').value = rolled * 1000;
  $('foldv').textContent = shut >= 1 ? 'shut' : shut <= 0 ? 'flat' : Math.round(shut * 90) + '°';
  $('rollv').textContent = Math.round(rolled * 90) + '°'; u3.dirty = u4.dirty = true;
}
const jobs = {};
function run(name, ms, step, done) {                          // one animation per part of the page
  if (still) { step(1); done && done(); return; }
  jobs[name] = { t0: performance.now(), ms, step, done };
}
$('fold').oninput = e => { delete jobs.fold; shut = e.target.value / 1000; rolled = 0; showFold(); };
$('roll').oninput = e => { delete jobs.fold; shut = 1; rolled = e.target.value / 1000; showFold(); };
$('doFold').onclick = () => { const a = shut, b = shut > 0.5 ? 0 : 1; rolled = 0; run('fold', 3200 * Math.abs(b - a) + 200, t => { shut = lerp(a, b, ease(t)); showFold(); }); };
$('doRoll').onclick = () => {
  const a = shut, first = a < 1 ? 0.45 : 0; rolled = 0;
  run('fold', first ? 5600 : 3200, t => { shut = first ? Math.min(1, lerp(a, 1, ease(clamp(t / first, 0, 1)))) : 1; rolled = ease(clamp((t - first) / (1 - first), 0, 1)); showFold(); });
};
for (const n of [3, 4]) { $(`n${n}a`).onclick = () => setNet(n, net[n].i - 1); $(`n${n}b`).onclick = () => setNet(n, net[n].i + 1); }
$('rndNet').onclick = () => { for (const n of [3, 4]) setNet(n, Math.floor(Math.random() * NETS[n].length)); if (shut > 0.6) { delete jobs.fold; shut = 0; rolled = 0; showFold(); } };
$('dali').onclick = () => { delete jobs.fold; shut = 0; rolled = 0; setNet(3, 0); setNet(4, 0); };

// ---------- 3. the other hand ----------
const card = F.handSquares(), hand = F.handBlocks();
const mirror = p => [-p[0], ...p.slice(1)], wantCard = card.map(mirror), wantHand = hand.map(mirror);
let flip = 0, turn2, turn3, twist2 = null, twist3 = null;
function resetHand() { flip = 0; turn2 = F.identity(2); turn3 = F.identity(3); twist2 = twist3 = null; delete jobs.hand; showHand(); }
// edges of a block shape where its surface bends
function creases(cells) {
  const n = cells[0].length, set = new Set(cells.map(F.key)), out = new Map();
  for (const c of cells) for (let ax = 0; ax < (n === 2 ? 1 : 3); ax++) {
    const [i, j] = n === 2 ? [0, 1] : [0, 1, 2].filter(k => k !== ax);
    if (n === 2) {
      for (const [d, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const m = c.slice(); m[d] += s; if (set.has(F.key(m))) continue; const a = c.slice(), b = c.slice(); a[d] += s / 2; b[d] += s / 2; a[1 - d] -= 0.5; b[1 - d] += 0.5; out.set(F.key(a) + F.key(b), [a, b]); }
      continue;
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const P = c.slice(), Q = c.slice(), R = c.slice(); P[i] += s; Q[j] += t; R[i] += s; R[j] += t;
      const p = set.has(F.key(P)), q = set.has(F.key(Q)), r = set.has(F.key(R));
      if ((p && !q && !r) || (q && !p && !r) || (p && q && r)) continue;
      const a = c.slice(), b = c.slice(); a[i] = b[i] += s / 2; a[j] = b[j] += t / 2; a[ax] -= 0.5; b[ax] += 0.5; out.set(F.key(a) + F.key(b), [a, b]);
    }
  }
  return [...out.values()];
}
const cardLine = creases(wantCard), handLine = creases(wantHand);
const dash = (g, on) => g.setLineDash(on ? [6, 5] : []);
const g3 = View('g3', (v, g) => {
  v.eye = 24; v.aim(Math.min(v.w * 0.1, v.h * 0.125), v.w / 2, v.h * 0.53);
  const c = Math.cos(flip * Math.PI), s = Math.sin(flip * Math.PI), R = twist2 ? twist2 : F.identity(2);
  const sq = card.map(p => { const q = F.apply(turn2, p), o = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(d => [q[0] + d[0], q[1] + d[1]]);
    return { z: q[0] * s, r: o.map(p => { const f = F.apply(R, [p[0] * c, p[1]]); return [f[0], f[1], p[0] * s]; }) }; });
  const draw = l => l.forEach(k => v.poly(k.r, rgba(tint(k.z / 2)), rgba(col.edge, 0.8), 1.2));
  draw(sq.filter(k => k.z < -1e-6)); sheet(v, 4.1, 0.82); creature(v, g, -3, -3.4, 0.4);
  if (s > 0.02) sq.forEach(k => v.poly(k.r.map(p => [p[0], p[1], 0]), rgba(col.edge, 0.16), null));
  if (s <= 1e-6) draw(sq);
  else { draw(sq.filter(k => k.z > 1e-6)); const ys = card.map(p => F.apply(turn2, p)).filter(p => p[0] === 0.5).map(p => p[1]); ys.forEach(y => v.line([0, y - 0.5, 0], [0, y + 0.5, 0], rgba(col.ink), 4)); }
  dash(g, true); cardLine.forEach(([a, b]) => v.line([...a, 0], [...b, 0], rgba(col.ink), 2.2)); dash(g, false);
}, { yaw: 0.2, pitch: 0.95, lo: 0.25, hi: 1.55 });
const SIDES = [0, 1, 2].flatMap(k => [-1, 1].map(s => { const n = [0, 0, 0]; n[k] = s; return n; }));
// fingernails: on the outside of every bent tip
const nails = new Set(hand.filter(p => p[1] > 0).map(p => F.key(p) + '/' + (p[0] > 2 ? F.key([1, 0, 0]) : F.key([0, 0, 1]))));
const g4 = View('g4', (v, g) => {
  v.eye = 22; v.aim(Math.min(v.w, v.h) * 0.112, v.w / 2, v.h / 2 + Math.min(v.w, v.h) * 0.1);
  const c = Math.cos(flip * Math.PI), s = Math.sin(flip * Math.PI), R = twist3 || F.identity(3), P = hand.map(p => F.apply(turn3, p)), set = new Set(P.map(F.key));
  const squash = p => F.apply(R, [p[0] * c, p[1], p[2]]), faces = [];
  for (const p of P) for (const n of SIDES) {
    const q = p.map((x, k) => x + n[k]); if (set.has(F.key(q))) continue;
    const k = n.findIndex(x => x), i = (k + 1) % 3, j = (k + 2) % 3;
    const r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const m = p.slice(); m[k] += n[k] / 2; m[i] += a / 2; m[j] += b / 2; return squash(m); });
    const nn = F.apply(R, [n[0] * (c < 0 ? -1 : 1), n[1], n[2]]), o = squash(p.map((x, k) => x + n[k] / 2));
    if (v.faces(nn, o)) faces.push({ r, n: nn, w: p[0] * s, d: v.cam(squash(p))[2], nail: nails.has(F.key(F.apply(F.transpose(turn3), p)) + '/' + F.key(F.apply(F.transpose(turn3), n))) });
  }
  if (s > 1e-6) for (const p of P) if (p[0] === 0.5 && set.has(F.key([-0.5, p[1], p[2]]))) {
    const r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0, p[1] + a / 2, p[2] + b / 2]);
    faces.push({ r, core: true, d: v.cam([0, p[1], p[2]])[2] });
  }
  const ghost = a => { dash(g, true); handLine.forEach(([p, q]) => v.line(p, q, rgba(col.ink, a), 1.8)); dash(g, false); };
  ghost(0.55);
  const a = lerp(1, 0.6, s);
  faces.sort((x, y) => y.d - x.d).forEach(f => f.core ? v.poly(f.r, rgba(col.ink, 0.9), rgba(col.ink), 1) : (v.poly(f.r, rgba(lit(tint(f.w / 2), v.light(f.n)), a), rgba(col.edge, 0.75), 1.2),
    f.nail && v.poly(f.r.map(p => p.map((x, k) => lerp(mean(f.r, k), x, 0.6))), 'rgba(255,248,238,.85)', rgba(col.edge, 0.6), 1)));
  ghost(0.4);
}, { yaw: Math.PI - 0.6, pitch: 0.38 });
function showHand() {
  $('flip').value = flip * 1000; $('flipv').textContent = Math.round(flip * 180) + '°';
  const at = flip <= 0 || flip >= 1, M = p => flip >= 1 ? mirror(p) : p;
  const say = (cells, T, want, noun, part) => {
    if (!at) return part;
    const k = F.overlap(cells.map(p => M(F.apply(T, p))), want);
    return k === cells.length ? `<b>It fits.</b> All ${k} ${noun} are inside the outline.` : `<b>${k} of ${cells.length}</b> ${noun} are inside the outline.`;
  };
  $('gc3').innerHTML = say(card, turn2, wantCard, 'squares', 'Over it goes. Only the heavy line is still <b>in the sheet</b>.');
  $('gc4').innerHTML = say(hand, turn3, wantHand, 'blocks', 'Over it goes. Only the solid section is still <b>in the room</b>; the rest is shadow.');
  g3.dirty = g4.dirty = true;
}
function quarter(n, i, j) {
  if (flip > 0 && flip < 1) { delete jobs.hand; flip = Math.round(flip); }
  let Q = F.turn(n, i, j, Math.PI / 2).map(r => r.map(Math.round));
  const seen = Q;                                             // a turn of what is on screen; behind the mirror it runs backwards
  if (flip === 1) { const M = F.identity(n); M[0][0] = -1; Q = F.mul(F.mul(M, Q), M); }
  if (n === 2) turn2 = F.mul(Q, turn2); else turn3 = F.mul(Q, turn3);
  run('quarter' + n, 320, t => { const T = t >= 1 ? null : F.turn(n, i, j, (ease(t) - 1) * Math.PI / 2); if (n === 2) twist2 = T; else twist3 = T; g3.dirty = g4.dirty = true; }, showHand);
  showHand();
}
$('q2').onclick = () => quarter(2, 0, 1);
document.querySelectorAll('[data-q]').forEach(b => { const [i, j] = { spin: [0, 1], tip: [1, 2], roll: [0, 2] }[b.dataset.q]; b.onclick = () => quarter(3, i, j); });
$('flip').oninput = e => { delete jobs.hand; flip = e.target.value / 1000; showHand(); };
$('doFlip').onclick = () => { const a = flip, b = flip > 0.5 ? 0 : 1; run('hand', 3600 * Math.abs(b - a) + 200, t => { flip = t >= 1 ? b : lerp(a, b, ease(t)); showHand(); }); };
$('reset').onclick = resetHand;

// ---------- 4. the game ----------
const label = { tetrahedron: 'Tetrahedron', cube: 'Cube', octahedron: 'Octahedron', dodecahedron: 'Dodecahedron', icosahedron: 'Icosahedron', c5: '5-cell', c8: 'Tesseract', c16: '16-cell', c24: '24-cell', c120: '120-cell', c600: '600-cell', tetraprism: 'Tetrahedron, stretched', duoprism: 'Triangle times triangle', ball: 'Four-dimensional ball' };
const why = {
  tetrahedron: 'Four faces, so never more than four sides, and often just three.', cube: 'Up to six sides, and opposite sides always run parallel, because the faces do.', octahedron: 'It has eight faces, but a flat cut meets at most six of them.', dodecahedron: 'Twelve faces: cuts with up to ten sides.', icosahedron: 'Twenty faces: cuts with up to twelve sides.',
  c5: 'It has five cells, so a slice can’t have more than five faces.', c8: 'Eight cells in four opposite pairs. Every face you saw had a partner lying parallel to it, there already, gone by or still to come.', c16: 'Sixteen tetrahedra. Cutting a tetrahedron gives a triangle or four sides, never more.', c24: 'Twenty-four octahedra, and cutting an octahedron gives up to six sides.',
  c120: 'A hundred and twenty dodecahedra, each cut into one of those broad faces.', c600: 'Six hundred tetrahedra. All those little faces are tetrahedra cut in passing.', tetraprism: 'A tetrahedron drawn out along ana, the way a triangle is drawn out into a prism. The two end cells are parallel, and so are the faces they leave.', duoprism: 'Six three-sided prisms in two rings of three, no two parallel. It has no twin in our space.', ball: 'Every slice of a ball is a ball. The creature in the sheet has the same trouble with circles.' };
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const G = {};
function newGame() {
  const flats = shuffle(['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron']).slice(0, 3);
  const deepOnes = [...shuffle(['c8', 'ball', 'c600', 'c5']), ...shuffle(['c16', 'c24', 'c120', 'tetraprism', 'duoprism']).slice(0, 3)];
  G.list = [...flats, ...deepOnes]; G.i = 0; G.res = []; round();
}
function round() {
  G.id = G.list[G.i]; G.flat = G.i < 3; G.done = false; G.t = 0.28;
  const pool = G.flat ? ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron'] : ['c5', 'c8', 'c16', 'c24', 'c120', 'c600', 'tetraprism', 'duoprism', 'ball'];
  G.opts = shuffle([G.id, ...shuffle(pool.filter(x => x !== G.id)).slice(0, 3)]);
  $('qt').textContent = G.flat ? `Round ${G.i + 1}. You are flat.` : `Round ${G.i + 1}. You are solid.`;
  $('say').textContent = G.flat ? 'What solid is passing through your sheet?' : G.i === 3 ? 'Back in our space. Each face you see is one cell being cut.' : 'What is passing through the room?';
  $('opts').replaceChildren(...G.opts.map(id => { const b = document.createElement('button'); b.textContent = label[id]; b.onclick = () => answer(id, b); return b; }));
  $('next').hidden = true; $('again').disabled = false; throwIt(); pips();
}
function throwIt() { G.P = G.id === 'ball' ? null : F.pose(F.get(G.id), F.randomTurn(G.flat ? 3 : 4, Math.random)); showGame(); }
function pips() { $('pips').replaceChildren(...G.list.map((_, i) => { const e = document.createElement('i'); e.className = G.res[i] === undefined ? (i === G.i ? 'now' : '') : G.res[i] ? 'y' : 'n'; return e; })); }
function answer(id) {
  if (G.done) return; G.done = true; const good = id === G.id; G.res[G.i] = good;
  [...$('opts').children].forEach((b, k) => { b.disabled = true; if (G.opts[k] === G.id) b.className = 'right'; else if (G.opts[k] === id) b.className = 'wrong'; });
  let text = (good ? 'Yes. ' : `No, it was the ${label[G.id].replace(/^[A-Z]/, c => c.toLowerCase())}. `) + why[G.id];
  if (G.i === G.list.length - 1) { const n = G.res.filter(Boolean).length; text += ` That makes ${n} of 10${n === 10 ? ', which is better than I’d expect of anyone from three dimensions' : ''}.`; $('next').textContent = 'Play again'; } else $('next').textContent = 'Next';
  $('say').textContent = text; $('next').hidden = false; pips(); showGame();
}
const qv = View('q', (v, g) => {
  const R = Math.min(v.w, v.h) * 0.42;
  if (G.id === 'ball') {
    const r = Math.sqrt(Math.max(0, 1 - (2 * G.t - 1) ** 2)) * R; if (r < 1) return;
    const s = g.createRadialGradient(v.w / 2 - r * 0.35, v.h / 2 - r * 0.45, r * 0.05, v.w / 2, v.h / 2, r);
    s.addColorStop(0, rgba(mix(col.wood, [255, 255, 255], 0.25))); s.addColorStop(1, rgba(lit(col.wood, 0.66)));
    g.beginPath(); g.arc(v.w / 2, v.h / 2, r, 0, 7); g.fillStyle = s; g.fill(); g.strokeStyle = rgba(col.edge, 0.9); g.lineWidth = 1.5; g.stroke(); return;
  }
  const z = level(G.P, G.t);
  if (G.flat) {
    const keep = [v.pitch, v.yaw]; v.pitch = Math.PI / 2; v.yaw = 0; v.eye = 1e6; v.aim(R / 1.0); [v.pitch, v.yaw] = keep;
    sheet(v, 1.15); const cut = F.slice(G.P, z), ring = outline(cut);
    if (ring.length) v.poly(ring.map(p => [...p, 0]), rgba(col.wood), null);
    for (const p of cut.pieces) v.line([...cut.points[p.ids[0]], 0], [...cut.points[p.ids[1]], 0], rgba(G.done ? tint(p.lean) : col.edge), 4);
    return;
  }
  v.eye = 7; v.aim(R); drawSlice(v, G.P, z, { ghost: G.done, plain: !G.done });
}, { yaw: 0.6, pitch: 0.4 });
function showGame() {
  $('qh').value = G.t * 1000;
  const n = G.id === 'ball' ? null : F.slice(G.P, level(G.P, G.t)).pieces.length;
  $('qhv').textContent = $('count').checked ? (n === null ? '1 round one' : `${n} ${G.flat ? 'sides' : 'faces'}`) : Math.round(G.t * 100) + '%';
  qv.dirty = true;
}
$('qh').oninput = e => { G.t = e.target.value / 1000; showGame(); };
$('again').onclick = throwIt; $('count').onchange = showGame;
$('next').onclick = () => { if (++G.i >= G.list.length) newGame(); else round(); };

// ---------- running ----------
function theme() { root.dataset.dark = ''; readColours(); if (col.card[0] > 128) delete root.dataset.dark; else root.dataset.dark = '1'; views.forEach(v => { v.dirty = true; }); }
$('theme').onclick = () => { const cur = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); root.dataset.theme = cur === 'dark' ? 'light' : 'dark'; theme(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
const seen = new IntersectionObserver(es => es.forEach(e => { const v = views.find(v => v.cv === e.target); v.seen = e.isIntersecting; if (v.seen) v.dirty = true; }));
views.forEach(v => seen.observe(v.cv));
new ResizeObserver(() => views.forEach(v => { v.dirty = true; })).observe(document.querySelector('main'));
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing && (v3.seen || v4.seen)) { h += dt * 0.1; if (h > 1.04) h = -0.04; showPass(); }
  for (const k in jobs) { const j = jobs[k], t = clamp((now - j.t0) / j.ms, 0, 1); if (t >= 1) delete jobs[k]; j.step(t); if (t >= 1 && j.done) j.done(); }
  for (const v of views) if (v.dirty && v.seen) { v.dirty = false; v.draw(); }
  requestAnimationFrame(frame);
}
readColours(); setPlay(playing); setPass(); setNet(3, 0); setNet(4, 0); resetHand(); newGame(); theme();
requestAnimationFrame(frame);
})();
