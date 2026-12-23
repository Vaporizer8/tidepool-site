// Shoal: the page. Drawing, input and the game around sim.js.
(() => {
'use strict';
const S = window.Shoal, LV = window.SHOAL_LEVELS.LEVELS;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), sea = $('sea');
const TS = 2.5; // model seconds per real second


let best = {};
try { best = JSON.parse(localStorage.getItem('shoal-best') || '{}'); } catch (e) {}
const saveBest = () => { try { localStorage.setItem('shoal-best', JSON.stringify(best)); } catch (e) {} };

let L, idx = 0, W, state = 'ready', acc = 0, last = 0, q = 0.5, fast = false, bot = null, allHome = 0;
let groups = [], fx = [], streaks = [], bg = null, scale = 1, dpr = 1, seedN = 1, endInfo = null, holding = false;

function starsFor(home, L) { return L.stars.filter(s => home >= s).length; }
function load(i) {
  idx = i; L = LV[i];
  seedN = 1000 + i * 17 + Math.floor(Math.random() * 1e6);
  W = new S.World(L, seedN); W.qMe = q;
  W.lure = { x: L.start[0] + 6 * Math.cos(L.start[2]), y: L.start[1] + 6 * Math.sin(L.start[2]) };
  state = 'ready'; acc = 0; allHome = 0; fx = []; endInfo = null; groups = W.groups();
  if (bot) bot = new S.Bot(W, L.route);
  $('lvlNum').textContent = `Level ${i + 1} of ${LV.length}`;
  $('lvlName').textContent = L.name;
  $('lvlText').textContent = L.text;
  $('homeOf').textContent = `of ${L.n} · stars at ${L.stars.join(', ')}`;
  $('banner').className = 'banner';
  history.replaceState(null, '', '#' + (i + 1));
  dots(); makeStreaks(); buildBg(); ui();
}
function dots() {
  $('dots').innerHTML = LV.map((l, i) => {
    const b = best[i], st = b != null ? starsFor(b, l) : 0;
    return `<button class="${i === idx ? 'cur' : ''}" data-i="${i}" aria-label="Level ${i + 1}${b != null ? `, best ${b} home, ${st} stars` : ''}">${i + 1}${b != null ? `<small>${'★'.repeat(st) || '·'}</small>` : ''}</button>`;
  }).join('');
}
$('dots').addEventListener('click', e => { const t = e.target.closest('button'); if (t) { load(+t.dataset.i); sea.focus(); } });

function ui() {
  const c = W.count();
  $('homeN').textContent = c.home;
  $('cAlive').textContent = c.alive; $('cCaught').textContent = c.caught; $('cBorn').textContent = c.born;
  $('cGroups').textContent = groups.length;
  const left = Math.max(0, 1 - W.t / L.tide);
  $('tbar').style.width = (left * 100).toFixed(1) + '%';
  const lost = groups.filter(g => g.inf === 0 && !g.fish.every(f => f.home)).reduce((a, g) => a + g.fish.length, 0);
  $('hudLeft').textContent = state === 'ready' ? 'Tap the water to start' : `${c.home} home${lost ? ` · ${lost} without a guide` : ''}`;
  $('pause').textContent = state === 'paused' ? 'Go on' : 'Pause';
  $('pause').disabled = state === 'over' || state === 'ready';
  $('done').disabled = state === 'over' || state === 'ready';
  $('bot').textContent = bot ? 'Stop the test player' : 'Watch the test player';
  $('fast').setAttribute('aria-pressed', fast);
}

// ---- input
function toWorld(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * L.w, y: (e.clientY - r.top) / r.height * L.h };
}
function setLure(p) {
  if (state === 'over') return;
  if (bot) { bot = null; }
  W.lure = { x: Math.max(1, Math.min(L.w - 1, p.x)), y: Math.max(1, Math.min(L.h - 1, p.y)) };
  fx.push({ type: 'lure', x: W.lure.x, y: W.lure.y, t: performance.now() });
  if (state === 'ready') state = 'play';
  ui();
}
cv.addEventListener('pointerdown', e => { holding = true; cv.setPointerCapture(e.pointerId); setLure(toWorld(e)); e.preventDefault(); });
cv.addEventListener('pointermove', e => { if (holding && state !== 'over') { const p = toWorld(e); W.lure = { x: Math.max(1, Math.min(L.w - 1, p.x)), y: Math.max(1, Math.min(L.h - 1, p.y)) }; } });
cv.addEventListener('pointerup', () => { holding = false; });
cv.addEventListener('pointercancel', () => { holding = false; });
sea.addEventListener('keydown', e => {
  const k = e.key;
  const mv = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[k];
  if (mv) { setLure({ x: W.lure.x + mv[0], y: W.lure.y + mv[1] }); e.preventDefault(); }
});
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  const k = e.key.toLowerCase();
  if (k === '1' || k === '2' || k === '3') setPull(['0.2', '0.5', '1.2'][+k - 1]);
  else if (k === ' ' && document.activeElement === sea) { togglePause(); e.preventDefault(); }
  else if (k === 'r' && !e.metaKey && !e.ctrlKey) load(idx);
  else if (k === 'f' && !e.metaKey && !e.ctrlKey) { fast = !fast; ui(); }
  else if (k === 'enter' && state === 'over' && idx < LV.length - 1) load(idx + 1);
});
function setPull(v) {
  q = +v; W.qMe = q;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === v));
}
document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => setPull(b.dataset.q)));
function togglePause() { if (state === 'play') state = 'paused'; else if (state === 'paused') state = 'play'; ui(); }
$('pause').addEventListener('click', togglePause);
$('restart').addEventListener('click', () => { load(idx); sea.focus(); });
$('fast').addEventListener('click', () => { fast = !fast; ui(); });
$('done').addEventListener('click', () => finish('called'));
$('bot').addEventListener('click', () => {
  if (bot) { bot = null; ui(); return; }
  load(idx); setPull('0.5'); bot = new S.Bot(W, L.route); state = 'play'; ui();
});
$('banner').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'next') load(idx + 1); else load(idx);
  sea.focus();
});

// ---- the game loop
function finish(why) {
  if (state === 'over') return;
  state = 'over';
  const c = W.count(), st = starsFor(c.home, L);
  const wasBot = !!bot;
  if (!wasBot && (best[idx] == null || c.home > best[idx])) { best[idx] = c.home; saveBest(); }
  const behind = c.alive - c.home;
  const head = why === 'tide' ? 'The tide has turned.' : why === 'home' ? (c.home === L.n && !c.caught ? 'Everyone home.' : 'Everyone left is home.') : why === 'none' ? 'None left.' : 'Called it.';
  const parts = [];
  if (c.caught) parts.push(`${c.caught} caught`);
  if (c.born) parts.push(`${c.born} born on the way`);
  if (behind) parts.push(`${behind} left outside`);
  const next = idx < LV.length - 1 ? `<button data-a="next">Next level</button> ` : '';
  $('banner').innerHTML = `<span class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>${head} ${c.home} of ${L.n} home.` +
    `<span class="small">${parts.join(' · ') || 'Nobody lost.'}${wasBot ? ' (That was the test player.)' : ''}${st < 3 ? ` Next star at ${L.stars[st]}.` : ''}</span>` +
    `<div>${next}<button data-a="again">Again</button></div>`;
  $('banner').className = 'banner show';
  if (bot) bot = null;
  dots(); ui();
}
function frame(now) {
  const dtReal = Math.min(0.1, (now - (last || now)) / 1000); last = now;
  if (state === 'play' || state === 'ready') {
    acc += dtReal * TS * (fast ? 3 : 1);
    let n = 0;
    while (acc >= W.P.dt && n < 40) {
      if (bot && W.steps % 10 === 0) bot.tick();
      W.step(); acc -= W.P.dt; n++;
      if (state === 'ready') W.t = 0;
      if (W.steps % 10 === 0) groups = W.groups();
      const c = W.count();
      if (state === 'play') {
        allHome = c.home === c.alive && c.alive > 0 ? allHome + 1 : 0;
        if (allHome >= 15) { finish('home'); break; }
        if (c.alive === 0) { finish('none'); break; }
        if (W.t >= L.tide) { finish('tide'); break; }
      }
    }
    for (const e of W.events) fx.push(Object.assign({ t: now }, e, { t: now }));
    W.events.length = 0;
    if (n) ui();
  }
  draw(now, state === 'play' || state === 'ready' ? acc / W.P.dt : 1);
  requestAnimationFrame(frame);
}

// ---- drawing
function resize() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.width * 0.62 * dpr);
  scale = cv.width / L.w;
  buildBg();
}
function makeStreaks() {
  streaks = [];
  if (!L.currents || !L.currents.length) return;
  const R = S.rng(5);
  for (const c of L.currents) {
    const area = (c[2] - c[0]) * (c[3] - c[1]);
    for (let i = 0; i < area / 40; i++) streaks.push({ x: c[0] + R() * (c[2] - c[0]), y: c[1] + R() * (c[3] - c[1]), c, life: R() });
  }
}
// The sea floor, rocks and home are drawn once per level and size.
function buildBg() {
  if (!L || !cv.width) return;
  const w = cv.width, h = cv.height, s = scale;
  bg = document.createElement('canvas'); bg.width = w; bg.height = h;
  const g = bg.getContext('2d');
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#0d4a57'); grd.addColorStop(0.55, '#0a3b47'); grd.addColorStop(1, '#072c37');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // Sand ripples and grains
  const R = S.rng(idx * 31 + 7);
  g.globalAlpha = 0.07; g.strokeStyle = '#bfe7e2'; g.lineWidth = 0.18 * s;
  for (let i = 0; i < 26; i++) {
    const y0 = R() * h, amp = (0.6 + R()) * s, k = (0.12 + R() * 0.08) / s, ph = R() * 6;
    g.beginPath();
    for (let x = 0; x <= w; x += 4) { const y = y0 + Math.sin(x * k + ph) * amp + x * 0.06; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 1400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(200,235,225,0.06)' : 'rgba(0,10,15,0.12)'; const r = (0.08 + R() * 0.18) * s; g.fillRect(R() * w, R() * h, r, r); }
  // Current bands: a faint lighter tint, arrows are animated
  for (const c of (L.currents || [])) {
    const x0 = c[0] * s, y0 = c[1] * s, x1 = c[2] * s, y1 = c[3] * s;
    const horiz = Math.abs(c[4]) >= Math.abs(c[5]);
    const cg = horiz ? g.createLinearGradient(0, y0, 0, y1) : g.createLinearGradient(x0, 0, x1, 0);
    cg.addColorStop(0, 'rgba(120,220,240,0)'); cg.addColorStop(0.5, 'rgba(120,220,240,0.10)'); cg.addColorStop(1, 'rgba(120,220,240,0)');
    g.fillStyle = cg; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  // Home: a dark crevice ringed with pebbles and weed
  if (L.home) {
    const [hx, hy, hr] = L.home;
    const hg = g.createRadialGradient(hx * s, hy * s, 0, hx * s, hy * s, hr * s * 1.15);
    hg.addColorStop(0, 'rgba(2,14,18,0.85)'); hg.addColorStop(0.7, 'rgba(3,20,26,0.55)'); hg.addColorStop(1, 'rgba(3,20,26,0)');
    g.fillStyle = hg; g.beginPath(); g.arc(hx * s, hy * s, hr * s * 1.15, 0, 7); g.fill();
    g.setLineDash([0.5 * s, 0.6 * s]); g.strokeStyle = 'rgba(159,227,240,0.45)'; g.lineWidth = 0.22 * s;
    g.beginPath(); g.arc(hx * s, hy * s, hr * s, 0, 7); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 26; i++) {
      const a = R() * 6.283, d = hr * (1.02 + R() * 0.25);
      g.fillStyle = `rgba(${150 + R() * 60 | 0},${140 + R() * 50 | 0},${110 + R() * 40 | 0},0.55)`;
      g.beginPath(); g.ellipse((hx + d * Math.cos(a)) * s, (hy + d * Math.sin(a)) * s, (0.35 + R() * 0.5) * s, (0.25 + R() * 0.35) * s, R() * 3, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(159,227,240,0.7)'; g.font = `600 ${Math.max(11, 1.6 * s)}px "Work Sans",sans-serif`; g.textAlign = 'center';
    g.fillText('home', hx * s, (hy + hr + 2.6) * s > h - 4 ? (hy - hr - 1.2) * s : (hy + hr + 2.4) * s);
  }
  // Rocks: soft shadow, then a lumpy body lit from the top left
  const rocks = (L.rocks || []);
  g.fillStyle = 'rgba(0,8,12,0.45)';
  for (const [x, y, r] of rocks) { g.beginPath(); g.ellipse((x + 0.6) * s, (y + 0.9) * s, (r + 0.5) * s, (r + 0.4) * s, 0, 0, 7); g.fill(); }
  for (const [x, y, r] of rocks) {
    const n = 18, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; const rr = r * (0.96 + R() * 0.1); pts.push([(x + rr * Math.cos(a)) * s, (y + rr * Math.sin(a)) * s]); }
    const rg = g.createRadialGradient((x - r * 0.35) * s, (y - r * 0.4) * s, r * 0.1 * s, x * s, y * s, r * 1.1 * s);
    rg.addColorStop(0, '#6f6a58'); rg.addColorStop(0.6, '#4a4638'); rg.addColorStop(1, '#2c2a22');
    g.fillStyle = rg; g.beginPath();
    pts.forEach((p, i) => { const q2 = pts[(i + 1) % n]; const mx = (p[0] + q2[0]) / 2, my = (p[1] + q2[1]) / 2; i ? g.quadraticCurveTo(p[0], p[1], mx, my) : g.moveTo(mx, my); });
    const p0 = pts[0], p1 = pts[1]; g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    g.fill();
    // lichen / barnacle specks
    for (let i = 0; i < r * 6; i++) {
      const a = R() * 6.283, d = r * Math.sqrt(R()) * 0.85;
      g.fillStyle = R() < 0.6 ? 'rgba(220,214,190,0.18)' : 'rgba(110,150,90,0.25)';
      g.beginPath(); g.arc((x + d * Math.cos(a)) * s, (y + d * Math.sin(a)) * s, (0.12 + R() * 0.25) * s, 0, 7); g.fill();
    }
  }
}
const LIGHT = -0.9; // direction the light comes from, for the silver flash
function fishShape(x, y, hx, hy, len, body, flash, alpha) {
  const s = scale;
  const ang = Math.atan2(hy, hx);
  ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(ang); ctx.globalAlpha = alpha;
  const L2 = len * s, Wd = len * 0.3 * s;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(L2 * 0.55, 0);
  ctx.quadraticCurveTo(L2 * 0.15, -Wd, -L2 * 0.3, -Wd * 0.25);
  ctx.lineTo(-L2 * 0.55, -Wd * 0.7); ctx.lineTo(-L2 * 0.47, 0); ctx.lineTo(-L2 * 0.55, Wd * 0.7);
  ctx.lineTo(-L2 * 0.3, Wd * 0.25);
  ctx.quadraticCurveTo(L2 * 0.15, Wd, L2 * 0.55, 0);
  ctx.fill();
  if (flash > 0.05) { ctx.globalAlpha = alpha * flash; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(L2 * 0.08, 0, L2 * 0.32, Wd * 0.5, 0, 0, 7); ctx.fill(); }
  ctx.restore();
}
function draw(now, alpha) {
  if (!bg) return;
  const s = scale, w = cv.width, h = cv.height, tt = now / 1000;
  alpha = Math.max(0, Math.min(1, alpha));
  ctx.globalAlpha = 1; ctx.drawImage(bg, 0, 0);
  // Moving light on the floor: a few soft bright patches drifting
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = ((i * 23.7 + tt * (1.2 + i * 0.3)) % (L.w + 20) - 10) * s, y = ((i * 37.1 + Math.sin(tt * 0.3 + i) * 8) % L.h) * s, r = (9 + (i % 3) * 4) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(120,200,210,0.06)'); g.addColorStop(1, 'rgba(120,200,210,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Current streaks
  if (streaks.length) {
    ctx.strokeStyle = 'rgba(190,240,250,0.35)'; ctx.lineWidth = 0.15 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const p of streaks) {
      const [vx, vy] = W.currentAt(p.x, p.y);
      const v = Math.hypot(vx, vy); if (v < 0.05) { p.x = p.c[0] + Math.random() * (p.c[2] - p.c[0]); p.y = p.c[1] + Math.random() * (p.c[3] - p.c[1]); continue; }
      if (state !== 'paused' && state !== 'over') { p.x += vx * 0.016 * TS * (fast ? 3 : 1); p.y += vy * 0.016 * TS * (fast ? 3 : 1); }
      if (p.x > p.c[2]) p.x = p.c[0]; if (p.x < p.c[0]) p.x = p.c[2]; if (p.y > p.c[3]) p.y = p.c[1]; if (p.y < p.c[1]) p.y = p.c[3];
      const l = 1.6 * v / 3;
      ctx.moveTo(p.x * s, p.y * s); ctx.lineTo((p.x - vx / v * l) * s, (p.y - vy / v * l) * s);
    }
    ctx.stroke();
  }
  // Food
  for (const m of W.food) {
    const pr = 0.22 + 0.08 * Math.sin(tt * 3 + m.ph);
    ctx.fillStyle = 'rgba(170,235,140,0.75)';
    ctx.beginPath(); ctx.arc((m.x + Math.sin(tt + m.ph) * 0.3) * s, (m.y + Math.cos(tt * 0.8 + m.ph) * 0.3) * s, pr * s, 0, 7); ctx.fill();
  }
  // Rival goal: a faint red mark, so you can see where they want to go
  if (W.rivalGoal) {
    ctx.strokeStyle = 'rgba(255,123,98,0.45)'; ctx.lineWidth = 0.25 * s; ctx.setLineDash([0.6 * s, 0.6 * s]);
    ctx.beginPath(); ctx.arc(W.rivalGoal.x * s, W.rivalGoal.y * s, 2.2 * s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  // Hunters' patches (very faint) so the player can plan
  for (const hn of W.hunters) {
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.beginPath(); ctx.arc(hn.cx * s, hn.cy * s, hn.range * s, 0, 7); ctx.fill();
  }
  // Shadows on the floor
  ctx.fillStyle = 'rgba(0,10,14,0.28)';
  ctx.beginPath();
  for (const f of W.fish) { if (!f.alive) continue; const x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha; ctx.moveTo((x + 0.9) * s, (y + 1.3) * s); ctx.arc((x + 0.6) * s, (y + 1.3) * s, 0.3 * s, 0, 7); }
  ctx.fill();
  for (const hn of W.hunters) { ctx.beginPath(); ctx.ellipse((hn.x + 1.2) * s, (hn.y + 2) * s, 1.6 * s, 0.7 * s, Math.atan2(hn.hy, hn.hx), 0, 7); ctx.fill(); }
  // Fish
  for (const f of W.fish) {
    if (!f.alive) continue;
    const x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha;
    const ang = Math.atan2(f.hy, f.hx);
    const flash = Math.pow(Math.abs(Math.cos(ang - LIGHT)), 14) * 0.85;
    const len = f.young ? 0.8 : 1.15;
    const body = f.inf === 1 ? '#f2c14e' : f.inf === 2 ? '#ff7b62' : '#8fb3bd';
    fishShape(x, y, f.hx, f.hy, len, body, flash, 1);
  }
  // Hunters
  for (const hn of W.hunters) {
    const x = hn.px + (hn.x - hn.px) * alpha, y = hn.py + (hn.y - hn.py) * alpha;
    const ang = Math.atan2(hn.hy, hn.hx), wag = Math.sin(hn.tail) * 0.35;
    ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(ang);
    const Lh = 3.4 * s, Wh = 0.85 * s;
    ctx.fillStyle = '#1f3a38';
    ctx.beginPath(); ctx.moveTo(Lh * 0.55, 0);
    ctx.quadraticCurveTo(Lh * 0.2, -Wh, -Lh * 0.32, -Wh * 0.3);
    ctx.lineTo(-Lh * 0.5, -Wh * 0.9 + wag * s); ctx.lineTo(-Lh * 0.42, wag * s * 0.5); ctx.lineTo(-Lh * 0.5, Wh * 0.9 + wag * s);
    ctx.lineTo(-Lh * 0.32, Wh * 0.3); ctx.quadraticCurveTo(Lh * 0.2, Wh, Lh * 0.55, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(160,190,150,0.35)'; ctx.lineWidth = 0.12 * s;
    for (let i = 0; i < 4; i++) { const xx = Lh * (0.25 - i * 0.13); ctx.beginPath(); ctx.moveTo(xx, -Wh * 0.6); ctx.lineTo(xx - 0.2 * s, Wh * 0.6); ctx.stroke(); }
    ctx.fillStyle = hn.mode === 'chase' ? '#ffd27a' : '#c9d6c8'; ctx.beginPath(); ctx.arc(Lh * 0.36, -Wh * 0.28, 0.16 * s, 0, 7); ctx.fill();
    ctx.restore();
  }
  // Groups with no guide: a dashed ring and a count
  if (state !== 'ready') {
    ctx.font = `600 ${Math.max(11, 1.4 * s)}px "Work Sans",sans-serif`; ctx.textAlign = 'center';
    for (const g of groups) {
      if (g.inf > 0 || g.fish.length < 2 || g.fish.every(f => f.home)) continue;
      let r = 0; for (const f of g.fish) r = Math.max(r, Math.hypot(f.x - g.x, f.y - g.y));
      r += 1.8;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.15 * s; ctx.setLineDash([0.5 * s, 0.5 * s]);
      ctx.beginPath(); ctx.arc(g.x * s, g.y * s, r * s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const ty = g.y - r - 0.8 < 2 ? g.y + r + 2 : g.y - r - 0.8;
      ctx.fillText(`${g.fish.length} without a guide`, g.x * s, ty * s);
    }
  }
  // The spot
  if (W.lure) {
    const p = 0.5 + 0.5 * Math.sin(tt * 3);
    ctx.strokeStyle = `rgba(242,193,78,${0.55 + 0.3 * p})`; ctx.lineWidth = 0.25 * s;
    ctx.beginPath(); ctx.arc(W.lure.x * s, W.lure.y * s, (1.1 + 0.25 * p) * s, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(242,193,78,0.9)'; ctx.beginPath(); ctx.arc(W.lure.x * s, W.lure.y * s, 0.28 * s, 0, 7); ctx.fill();
  }
  // Effects
  const keep = [];
  for (const e of fx) {
    const age = (now - e.t) / 1000;
    if (e.type === 'caught' && age < 1.4) {
      ctx.strokeStyle = `rgba(255,110,90,${1 - age / 1.4})`; ctx.lineWidth = 0.25 * s;
      ctx.beginPath(); ctx.arc(e.x * s, e.y * s, (0.5 + age * 3) * s, 0, 7); ctx.stroke();
      ctx.fillStyle = `rgba(255,150,130,${1 - age / 1.4})`; ctx.font = `600 ${Math.max(12, 1.5 * s)}px "Work Sans",sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('−1', e.x * s, (e.y - 1.5 - age * 1.5) * s); keep.push(e);
    } else if (e.type === 'miss' && age < 0.7) {
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.7)})`; ctx.lineWidth = 0.15 * s;
      ctx.beginPath(); ctx.arc(e.x * s, e.y * s, (0.5 + age * 4) * s, 0, 7); ctx.stroke(); keep.push(e);
    } else if (e.type === 'born' && age < 1) {
      ctx.fillStyle = `rgba(200,255,170,${1 - age})`; ctx.font = `600 ${Math.max(12, 1.4 * s)}px "Work Sans",sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('+1', e.x * s, (e.y - 1.2 - age * 1.5) * s); keep.push(e);
    } else if (e.type === 'lure' && age < 0.6) {
      ctx.strokeStyle = `rgba(242,193,78,${0.7 * (1 - age / 0.6)})`; ctx.lineWidth = 0.18 * s;
      ctx.beginPath(); ctx.arc(e.x * s, e.y * s, (1 + age * 6) * s, 0, 7); ctx.stroke(); keep.push(e);
    }
  }
  fx = keep;
  // Vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,10,14,0.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

window.addEventListener('resize', () => { resize(); });
const m = location.hash.match(/^#(\d+)$/);
load(m ? Math.max(0, Math.min(LV.length - 1, +m[1] - 1)) : 0);
resize();
requestAnimationFrame(frame);
// For tests: window.__shoal gives the world and a way to step it.
window.__shoal = { get W() { return W; }, get state() { return state; }, load, finish, setLure, groups: () => groups };
})();
