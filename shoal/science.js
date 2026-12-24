// Shoal: the figures below the game. One fish's view, the leadership experiment and the two-minds vote.
(() => {
'use strict';
const S = window.Shoal, R = window.SHOAL_RESULTS;
const $ = id => document.getElementById(id);
const probe = $('probe');
function colour(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
let C = {};
function readColours() { for (const k of ['--ink', '--mute', '--line', '--gold', '--red', '--sea', '--card']) C[k] = colour(k); }
readColours();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColours(); drawAcc(); drawCons(); });
function fit(cv) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  return dpr;
}
const NCOL = { 10: '#e0a030', 50: '#3fa7c4', 100: '#9b6fd0', 200: '#c9544a' };

// ---- one fish's view: a small school in open water, camera on one fish
const zc = $('zonesCv'), zx = zc.getContext('2d');
let zw = null, zfocus = null, zacc = 0, zlast = 0, zvisible = false;
function zReset() {
  zw = new S.World({ n: 36, k: 0, start: [0, 0, 0.3] }, 42);
  zfocus = zw.fish[0];
  // keep the school wandering: one fish (unmarked) quietly knows a spot that moves in a circle
  zw.fish[5].inf = 1; zw.lure = { x: 0, y: 0 }; zw.qMe = 0.3;
}
zReset();
fit(zc); zDraw();
new IntersectionObserver(es => { zvisible = es[0].isIntersecting; if (zvisible) requestAnimationFrame(zFrame); }).observe(zc);
function zFrame(now) {
  if (!zvisible) return;
  const dt = Math.min(0.1, (now - (zlast || now)) / 1000); zlast = now;
  zacc += dt * 1.5;
  while (zacc >= zw.P.dt) {
    const t = zw.t * 0.05;
    zw.lure = { x: Math.cos(t) * 60, y: Math.sin(t) * 40 };
    zw.step(); zacc -= zw.P.dt;
  }
  zDraw();
  requestAnimationFrame(zFrame);
}
function zDraw() {
  const dpr = zc.width / zc.getBoundingClientRect().width || 1;
  if (Math.abs(zc.width - zc.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1)) > 2) fit(zc);
  const w = zc.width, h = zc.height, s = h / 22;
  zx.fillStyle = '#0a3b47'; zx.fillRect(0, 0, w, h);
  const f = zfocus, cx = w / 2 - f.x * s, cy = h / 2 - f.y * s;
  const X = x => cx + x * s, Y = y => cy + y * s;
  // zones
  zx.fillStyle = 'rgba(159,227,240,0.07)'; zx.beginPath(); zx.arc(X(f.x), Y(f.y), 6 * s, 0, 7); zx.fill();
  zx.strokeStyle = 'rgba(159,227,240,0.5)'; zx.lineWidth = 1.5 * dpr; zx.setLineDash([5 * dpr, 5 * dpr]);
  zx.beginPath(); zx.arc(X(f.x), Y(f.y), 6 * s, 0, 7); zx.stroke(); zx.setLineDash([]);
  zx.fillStyle = 'rgba(255,123,98,0.12)'; zx.strokeStyle = 'rgba(255,123,98,0.7)';
  zx.beginPath(); zx.arc(X(f.x), Y(f.y), 1 * s, 0, 7); zx.fill(); zx.stroke();
  // who it's paying attention to
  let rep = [], att = [];
  for (const g of zw.fish) { if (g === f) continue; const d = Math.hypot(g.x - f.x, g.y - f.y); if (d < 1) rep.push(g); else if (d < 6) att.push(g); }
  zx.lineWidth = 1.2 * dpr;
  if (rep.length) { zx.strokeStyle = 'rgba(255,123,98,0.9)'; for (const g of rep) { zx.beginPath(); zx.moveTo(X(f.x), Y(f.y)); zx.lineTo(X(g.x), Y(g.y)); zx.stroke(); } }
  else { zx.strokeStyle = 'rgba(159,227,240,0.35)'; for (const g of att) { zx.beginPath(); zx.moveTo(X(f.x), Y(f.y)); zx.lineTo(X(g.x), Y(g.y)); zx.stroke(); } }
  for (const g of zw.fish) {
    const a = Math.atan2(g.hy, g.hx);
    zx.save(); zx.translate(X(g.x), Y(g.y)); zx.rotate(a);
    zx.fillStyle = g === f ? '#ffffff' : rep.includes(g) ? '#ff9b86' : att.includes(g) ? '#bfe3ea' : '#5f8790';
    const L = 1.1 * s, W2 = 0.3 * s;
    zx.beginPath(); zx.moveTo(L * 0.55, 0); zx.quadraticCurveTo(L * 0.15, -W2, -L * 0.3, -W2 * 0.25); zx.lineTo(-L * 0.55, -W2 * 0.7); zx.lineTo(-L * 0.47, 0); zx.lineTo(-L * 0.55, W2 * 0.7); zx.lineTo(-L * 0.3, W2 * 0.25); zx.quadraticCurveTo(L * 0.15, W2, L * 0.55, 0); zx.fill();
    zx.restore();
  }
  zx.font = `600 ${13 * dpr}px "Work Sans",sans-serif`; zx.textAlign = 'left';
  zx.fillStyle = 'rgba(232,242,240,0.85)';
  zx.fillText(rep.length ? `too close to ${rep.length}: backing off, ignoring the rest` : `lining up with and drawn to ${att.length} fish`, 12 * dpr, h - 14 * dpr);
}

// ---- the leadership experiment
const ac = $('accCv'), ax = ac.getContext('2d');
let accMode = 'acc', accQ = 'gentle', mine = null;
function rowsFor(q) { return R ? (q === 'gentle' ? R.accGentle.rows : R.accSteady.rows) : []; }
function axes(g, x0, y0, x1, y1, xs, ys, xl, yl, dpr) {
  g.strokeStyle = C['--line']; g.lineWidth = dpr; g.fillStyle = C['--mute']; g.font = `${12 * dpr}px "Work Sans",sans-serif`;
  for (const [v, lab] of ys) { const y = y1 - (v - ys[0][0]) / (ys[ys.length - 1][0] - ys[0][0]) * (y1 - y0); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.textAlign = 'right'; g.fillText(lab, x0 - 6 * dpr, y + 4 * dpr); }
  const tight = (x1 - x0) / dpr < 200; // on a phone, label every other tick
  for (const [i, [v, lab]] of xs.entries()) { if (tight && i % 2) continue; const x = x0 + (v - xs[0][0]) / (xs[xs.length - 1][0] - xs[0][0]) * (x1 - x0); g.textAlign = 'center'; g.fillText(lab, x, y1 + 16 * dpr); }
  g.fillStyle = C['--mute']; g.textAlign = 'center'; g.fillText(xl, (x0 + x1) / 2, y1 + 34 * dpr);
  g.save(); g.translate(x0 - 40 * dpr, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore();
}
function drawAcc() {
  const dpr = fit(ac), w = ac.width, h = ac.height;
  ax.clearRect(0, 0, w, h);
  const x0 = 58 * dpr, x1 = w - 110 * dpr, y0 = 14 * dpr, y1 = h - 44 * dpr;
  const xmax = 0.5;
  axes(ax, x0, y0, x1, y1, [[0, '0'], [0.1, '10%'], [0.2, '20%'], [0.3, '30%'], [0.4, '40%'], [0.5, '50%']],
    [[0, '0'], [0.25, ''], [0.5, '0.5'], [0.75, ''], [1, '1']], 'share of the school that knows the way', accMode === 'acc' ? 'accuracy' : 'share still with them', dpr);
  const X = p => x0 + p / xmax * (x1 - x0), Y = v => y1 - Math.max(0, Math.min(1, v)) * (y1 - y0);
  const key = accMode === 'acc' ? 'acc' : 'lead';
  const rows = rowsFor(accQ);
  let ly = y0 + 8 * dpr;
  for (const n of [10, 50, 100, 200]) {
    const pts = rows.filter(r => r.n === n && r.k > 0).sort((a, b) => a.p - b.p);
    if (!pts.length) continue;
    ax.strokeStyle = NCOL[n]; ax.fillStyle = NCOL[n]; ax.lineWidth = 2.2 * dpr; ax.globalAlpha = n === 200 ? 0.55 : 1;
    if (n === 200) ax.setLineDash([5 * dpr, 4 * dpr]);
    ax.beginPath(); pts.forEach((r, i) => { i ? ax.lineTo(X(r.p), Y(r[key])) : ax.moveTo(X(r.p), Y(r[key])); }); ax.stroke(); ax.setLineDash([]);
    for (const r of pts) { ax.beginPath(); ax.arc(X(r.p), Y(r[key]), 3 * dpr, 0, 7); ax.fill(); }
    ax.font = `600 ${13 * dpr}px "Work Sans",sans-serif`; ax.textAlign = 'left';
    ax.fillText(`${n} fish`, x1 + 14 * dpr, ly + 4 * dpr); ly += 20 * dpr;
    ax.globalAlpha = 1;
  }
  if (mine && mine.pts.length) {
    ax.strokeStyle = C['--ink']; ax.fillStyle = C['--ink']; ax.lineWidth = 1.6 * dpr; ax.setLineDash([3 * dpr, 3 * dpr]);
    ax.beginPath(); mine.pts.forEach((r, i) => { i ? ax.lineTo(X(r.p), Y(r[key])) : ax.moveTo(X(r.p), Y(r[key])); }); ax.stroke(); ax.setLineDash([]);
    for (const r of mine.pts) { ax.beginPath(); ax.arc(X(r.p), Y(r[key]), 2.5 * dpr, 0, 7); ax.fill(); }
    ax.font = `600 ${13 * dpr}px "Work Sans",sans-serif`; ax.textAlign = 'left';
    ax.fillText(`yours (${mine.n})`, x1 + 14 * dpr, ly + 4 * dpr);
  }
}
function setSeg(sel, attr, val) { document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === val)); }
document.querySelectorAll('[data-accm]').forEach(b => b.addEventListener('click', () => { accMode = b.dataset.accm; setSeg('[data-accm]', 'accm', accMode); drawAcc(); }));
document.querySelectorAll('[data-accq]').forEach(b => b.addEventListener('click', () => { accQ = b.dataset.accq; mine = null; setSeg('[data-accq]', 'accq', accQ); drawAcc(); }));

// Run one school size live, a few repeats per share, in small slices so the page stays responsive.
let running = false;
$('accRun').addEventListener('click', () => {
  if (running) { running = false; return; }
  const n = +$('accN').value, q = accQ === 'gentle' ? 0.2 : 0.5, reps = n >= 100 ? 4 : 8, steps = 3000;
  const shares = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5].map(p => Math.max(1, Math.round(p * n))).filter((k, i, a) => a.indexOf(k) === i);
  const jobs = []; for (const k of shares) for (let r = 0; r < reps; r++) jobs.push({ k, seed: Math.floor(Math.random() * 1e9) });
  mine = { n, pts: [], acc: {} }; running = true; $('accRun').textContent = 'Stop';
  let j = 0, w = null, s = 0, x0 = null;
  const t0 = performance.now();
  function slice() {
    if (!running) { $('accRun').textContent = 'Run it yourself (one school size)'; $('accStatus').textContent = 'Stopped.'; return; }
    const until = performance.now() + 30;
    while (performance.now() < until) {
      if (!w) { const jb = jobs[j]; const h0 = Math.random() * 6.283; w = new S.World({ n, k: jb.k, start: [0, 0, h0], lure: [1e9, 0], params: { q } }, jb.seed); s = 0; }
      if (s === steps - 50) x0 = w.fish.map(f => [f.x, f.y]);
      w.step(); s++;
      if (s >= steps) {
        const g = w.groups(), jb = jobs[j];
        let cx0 = 0, cy0 = 0, cx = 0, cy = 0; w.fish.forEach((f, i) => { cx0 += x0[i][0]; cy0 += x0[i][1]; cx += f.x; cy += f.y; });
        const lead = [...g].sort((a, b) => b.inf - a.inf || b.fish.length - a.fish.length)[0];
        const a = mine.acc[jb.k] || (mine.acc[jb.k] = { dev: 0, lead: 0, m: 0 });
        a.dev += Math.abs(Math.atan2(cy - cy0, cx - cx0)); a.lead += lead.fish.length / n; a.m++;
        mine.pts = Object.keys(mine.acc).map(Number).sort((p, q2) => p - q2).map(k => ({ p: k / n, acc: 1 - mine.acc[k].dev / mine.acc[k].m / (Math.PI / 2), lead: mine.acc[k].lead / mine.acc[k].m }));
        drawAcc();
        w = null; j++;
        if (j >= jobs.length) { running = false; $('accRun').textContent = 'Run it yourself (one school size)'; $('accStatus').textContent = `Done: ${jobs.length} schools in ${((performance.now() - t0) / 1000).toFixed(0)} s.`; return; }
      }
    }
    $('accStatus').textContent = `${j} of ${jobs.length} schools…`;
    setTimeout(slice, 0);
  }
  slice();
});

// ---- two minds
const cc = $('consCv'), cx2 = cc.getContext('2d');
function drawCons() {
  if (!R) return;
  const dpr = fit(cc), w = cc.width, h = cc.height;
  cx2.clearRect(0, 0, w, h);
  const sets = R.cons.sets, gap = 70 * dpr, pw = (w - 80 * dpr - gap) / 2;
  sets.forEach((set, si) => {
    const x0 = 58 * dpr + si * (pw + gap), x1 = x0 + pw, y0 = 30 * dpr, y1 = h - 44 * dpr;
    axes(cx2, x0, y0, x1, y1, [[0, '0°'], [45, '45°'], [90, '90°'], [135, '135°'], [180, '180°']],
      [[-45, ''], [0, '0°'], [45, '45°'], [90, '90°'], [135, '135°'], [180, '180°'], [225, '']], 'how far apart the two groups want to go', si ? '' : 'where the school went', dpr);
    const X = d => x0 + d / 180 * (x1 - x0), Y = v => y1 - (v + 45) / 270 * (y1 - y0);
    // reference lines: group A's way (0°), group B's way (Δ), and halfway
    cx2.lineWidth = 1.5 * dpr;
    cx2.strokeStyle = C['--gold']; cx2.beginPath(); cx2.moveTo(X(0), Y(0)); cx2.lineTo(X(180), Y(0)); cx2.stroke();
    cx2.strokeStyle = C['--red']; cx2.beginPath(); cx2.moveTo(X(0), Y(0)); cx2.lineTo(X(180), Y(180)); cx2.stroke();
    cx2.strokeStyle = C['--mute']; cx2.setLineDash([4 * dpr, 4 * dpr]); cx2.beginPath(); cx2.moveTo(X(0), Y(0)); cx2.lineTo(X(180), Y(90)); cx2.stroke(); cx2.setLineDash([]);
    cx2.save(); cx2.beginPath(); cx2.rect(x0 - 8 * dpr, y0, x1 - x0 + 16 * dpr, y1 - y0); cx2.clip();
    for (const [d, dir, big] of set.runs) {
      let v = dir; if (v < -45) v += 360; if (v > 225) v -= 360;
      const jit = ((d * 7919 + dir * 104729) % 1000) / 1000 - 0.5;
      cx2.fillStyle = C['--ink']; cx2.globalAlpha = 0.45;
      cx2.beginPath(); cx2.arc(X(d) + jit * 9 * dpr, Y(v), 2.4 * dpr, 0, 7); cx2.fill(); cx2.globalAlpha = 1;
    }
    // the middle of the dots at each angle
    const by = {};
    for (const [d, dir] of set.runs) { let v = dir; if (v < -45) v += 360; if (v > 225) v -= 360; (by[d] = by[d] || []).push(v); }
    cx2.strokeStyle = C['--mute']; cx2.lineWidth = 3 * dpr; cx2.globalAlpha = 0.8; cx2.beginPath();
    Object.keys(by).map(Number).sort((a, b) => a - b).forEach((d, i) => { const v = by[d].sort((a, b) => a - b), m = v[v.length >> 1]; i ? cx2.lineTo(X(d), Y(m)) : cx2.moveTo(X(d), Y(m)); });
    cx2.stroke(); cx2.globalAlpha = 1; cx2.restore();
    cx2.font = `600 ${13 * dpr}px "Work Sans",sans-serif`; cx2.textAlign = 'left'; cx2.fillStyle = C['--ink'];
    cx2.fillText(`${set.n1} want 0°, ${set.n2} want the other way (of ${set.N})`, x0, 16 * dpr);
  });
}
window.addEventListener('resize', () => { drawAcc(); drawCons(); });
drawAcc(); drawCons();
})();
