// The hand: three small trials on an island, all done with one hand.
(() => {
'use strict';
const W = 960, H = 600;
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fit() {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.width * d * H / W);
}
addEventListener('resize', fit); fit();

// ---------- saved bests ----------
let best = {};
try { best = JSON.parse(localStorage.getItem('the-hand') || '{}'); } catch (e) { best = {}; }
function saveBest(k, v, lowerIsBetter) {
  const old = best[k];
  if (old == null || (lowerIsBetter ? v < old : v > old)) { best[k] = v; try { localStorage.setItem('the-hand', JSON.stringify(best)); } catch (e) {} return true; }
  return false;
}

// ---------- sound ----------
let ac = null;
function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; }
function tone(f, g, dur, type = 'sine', when = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), v = a.createGain();
  o.type = type; o.frequency.value = f;
  v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(g, t0 + 0.004); v.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
  o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, g, freq, when = 0) {
  const a = audio(); if (!a) return;
  const n = Math.round(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), t0 = a.currentTime + when;
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; v.gain.value = g;
  s.connect(f).connect(v).connect(a.destination); s.start(t0);
}
// A struck stone bar: the free-free bending modes (1 : 2.756 : 5.404), each with its own decay.
function ring(f, g = 0.25, when = 0) {
  tone(f, g, 2.2, 'sine', when); tone(f * 2.756, g * 0.22, 0.7, 'sine', when); tone(f * 5.404, g * 0.07, 0.25, 'sine', when);
  noise(0.03, g * 0.5, 3000, when);
}
function piper(f, when = 0) { // a soft flute for the true note
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), v = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
  o.type = 'triangle'; o.frequency.value = f; lfo.frequency.value = 5; lg.gain.value = f * 0.004;
  lfo.connect(lg).connect(o.frequency);
  v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(0.12, t0 + 0.08); v.gain.setValueAtTime(0.12, t0 + 0.8); v.gain.linearRampToValueAtTime(0, t0 + 1.1);
  o.connect(v).connect(a.destination); o.start(t0); lfo.start(t0); o.stop(t0 + 1.2); lfo.stop(t0 + 1.2);
}
const bleat = (when = 0) => { tone(rnd(330, 420), 0.05, 0.35, 'sawtooth', when); tone(rnd(330, 420) * 1.01, 0.04, 0.3, 'square', when + 0.05); };

// ---------- island view (oblique) ----------
const S = 18, HOR = 92, KY = 0.6;
const proj = (x, y, z = 0) => [W / 2 + x * S, HOR + y * S * KY - z * S];
const ISL = { cx: 0, cy: 20, rx: 25, ry: 17.5 };
const onIsland = (x, y, m = 0) => ((x - ISL.cx) / (ISL.rx - m)) ** 2 + ((y - ISL.cy) / (ISL.ry - m)) ** 2 < 1;
function toIsland(x, y, m) { // pull a point back inside the island
  const dx = (x - ISL.cx) / (ISL.rx - m), dy = (y - ISL.cy) / (ISL.ry - m), r = Math.hypot(dx, dy);
  if (r < 1) return [x, y];
  return [ISL.cx + dx / r * (ISL.rx - m) * 0.999, ISL.cy + dy / r * (ISL.ry - m) * 0.999];
}
// pointer (screen) -> ground under a hand hovering at height zh
const ground = (sx, sy, zh) => [(sx - W / 2) / S, (sy + zh * S - HOR) / (S * KY)];

let islandBg = null;
function drawIsland() {
  if (!islandBg) {
    islandBg = document.createElement('canvas'); islandBg.width = W; islandBg.height = H;
    const g = islandBg.getContext('2d');
    const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#5aa7c2'); sea.addColorStop(1, '#1f6f8f');
    g.fillStyle = sea; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5;
    for (let i = 0; i < 90; i++) { const x = Math.random() * W, y = Math.random() * H, l = rnd(8, 26); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
    const ell = (m, fill) => { const [cx, cy] = proj(ISL.cx, ISL.cy); g.beginPath(); g.ellipse(cx, cy, (ISL.rx + m) * S, (ISL.ry + m) * S * KY, 0, 0, 7); g.fillStyle = fill; g.fill(); };
    ell(2.2, '#7fc3cf'); ell(1.1, '#e9d6a3'); ell(0, '#8fbf5a');
    const [cx, cy] = proj(ISL.cx, ISL.cy);
    const grass = g.createRadialGradient(cx, cy - 40, 30, cx, cy, ISL.rx * S);
    grass.addColorStop(0, 'rgba(170,215,110,.6)'); grass.addColorStop(1, 'rgba(60,110,40,.35)');
    g.beginPath(); g.ellipse(cx, cy, ISL.rx * S, ISL.ry * S * KY, 0, 0, 7); g.fillStyle = grass; g.fill();
    for (let i = 0; i < 700; i++) {
      const x = rnd(-ISL.rx, ISL.rx), y = rnd(ISL.cy - ISL.ry, ISL.cy + ISL.ry);
      if (!onIsland(x, y, 0.8)) continue;
      const [px, py] = proj(x, y); g.strokeStyle = Math.random() < .5 ? 'rgba(60,110,40,.45)' : 'rgba(200,230,140,.4)';
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + rnd(-2, 2), py - rnd(3, 6)); g.stroke();
    }
  }
  ctx.drawImage(islandBg, 0, 0);
}
function tree(x, y, s = 1) {
  const [px, py] = proj(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(px + 10 * s, py, 22 * s, 7 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px - 3 * s, py - 26 * s, 6 * s, 26 * s);
  for (const [dx, dy, r, c] of [[0, -44, 20, '#3f7a35'], [-10, -36, 14, '#356b2d'], [10, -34, 15, '#4a8a3c'], [2, -52, 13, '#5a9a45']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px + dx * s, py + dy * s, r * s, 0, 7); ctx.fill();
  }
}
function hut(x, y, dmg = 0) {
  const [px, py] = proj(x, y), w = 2.2 * S, h = 1.6 * S;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(px + 6, py, w * .8, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9c39a'; ctx.fillRect(px - w / 2, py - h, w, h);
  ctx.fillStyle = '#5b4026'; ctx.fillRect(px - 6, py - h * .62, 12, h * .62);
  ctx.fillStyle = dmg ? '#8a6a3a' : '#b98b3e';
  ctx.beginPath(); ctx.moveTo(px - w / 2 - 8, py - h); ctx.lineTo(px + (dmg ? 10 : 0), py - h - 30 + dmg * 8); ctx.lineTo(px + w / 2 + 8, py - h); ctx.closePath(); ctx.fill();
  if (dmg) { ctx.strokeStyle = '#3a2a14'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - 4, py - h - 18); ctx.lineTo(px + 6, py - h - 8); ctx.lineTo(px, py - h - 2); ctx.stroke(); }
}
function shadow(x, y, z, r) {
  const [px, py] = proj(x, y), k = 1 / (1 + z * 0.12);
  ctx.fillStyle = `rgba(0,0,0,${0.28 * k})`; ctx.beginPath(); ctx.ellipse(px, py, r * S * (1.2 - 0.5 * k) + 2, r * S * KY * (1.2 - 0.5 * k) + 1, 0, 0, 7); ctx.fill();
}
// The hand: open, or closed around something.
function drawHand(sx, sy, closed, tilt = 0) {
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(tilt);
  ctx.fillStyle = '#f0c9a0'; ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 2;
  const fingers = closed ? [[-12, -14, 7, 9], [-4, -17, 7, 10], [4, -17, 7, 10], [12, -14, 7, 9]] : [[-13, -30, 6, 15], [-4, -35, 6, 17], [5, -34, 6, 17], [13, -28, 5.5, 14]];
  for (const [x, y, rx, ry] of fingers) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, (x / 60), 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, 0, 19, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); closed ? ctx.ellipse(-17, -4, 6, 9, -0.5, 0, 7) : ctx.ellipse(-24, -2, 6, 13, -1.0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e6b88d'; ctx.fillRect(-14, 16, 28, 20); ctx.strokeRect(-14, 16, 28, 20);
  ctx.restore();
}
function sky(text, top) { // little caption on the scene
  if (!text) return;
  ctx.font = '600 20px "Work Sans",system-ui,sans-serif'; const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(10,30,36,.78)'; const y0 = top ? 14 : H - 52; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y0, w, 36, 10); ctx.fill();
  ctx.fillStyle = '#f3f0e6'; ctx.textAlign = 'center'; ctx.fillText(text, W / 2, y0 + 24); ctx.textAlign = 'left';
}

// ---------- pointer ----------
const ptr = { x: W / 2, y: H / 2, down: false, in: false, hist: [] };
function evPos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); [ptr.x, ptr.y] = evPos(e); ptr.down = true; ptr.in = true; ptr.hist = [[performance.now(), ptr.x, ptr.y]]; audio(); scene.down && scene.down(); e.preventDefault(); });
cv.addEventListener('pointermove', e => { [ptr.x, ptr.y] = evPos(e); ptr.in = true; const t = performance.now(); ptr.hist.push([t, ptr.x, ptr.y]); while (ptr.hist.length && t - ptr.hist[0][0] > 150) ptr.hist.shift(); scene.move && scene.move(); });
cv.addEventListener('pointerup', e => { [ptr.x, ptr.y] = evPos(e); ptr.down = false; scene.up && scene.up(); });
cv.addEventListener('pointercancel', () => { ptr.down = false; scene.up && scene.up(true); });
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.in = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
function flick() { // pointer velocity over the last ~100 ms, px/s
  const h = ptr.hist, t = performance.now(); let i = 0;
  while (i < h.length - 1 && t - h[i][0] > 100) i++;
  const a = h[i], b = h[h.length - 1]; if (!a || b === a) return [0, 0];
  const dt = Math.max(16, b[0] - a[0]) / 1000; return [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt];
}

// =====================================================================
// Trial 1: Throw. Knock the stone off the pillar without hitting the hut.
// =====================================================================
const ROUNDS = [
  { name: 'The near pillar', pillar: [-3, 16, 3.5], hut: [7, 13], wind: 0, text: 'Pick up a pebble from the pile, swing, and let go. The faster you flick, the further it flies.' },
  { name: 'Behind the hut', pillar: [5, 8, 4.5], hut: [3.4, 12.2], wind: 0, text: 'The pillar stands behind a hut. Throw over the roof; the family inside would rather you didn’t throw through it.' },
  { name: 'The windy cliff', pillar: [-10, 6, 6], hut: [-4, 10], wind: 2.2, text: 'A steady wind blows along the island. Watch the flag and aim upwind.' },
];
const PILE = [0, 33.5], HZ = 2.2, G = 9.8;
const throwS = {
  key: 'throw', round: 0, throws: 0, total: 0, pebbles: [], held: false, rock: null, hutDmg: 0, msg: '', msgT: 0, done: false, finished: false,
  start(r = 0) { this.round = r; if (r === 0) this.total = 0; this.throws = 0; this.pebbles = []; this.held = false; this.hutDmg = 0; this.done = false; this.finished = false;
    const R = ROUNDS[r]; this.rock = { x: R.pillar[0], y: R.pillar[1], z: R.pillar[2] + 0.9, vx: 0, vy: 0, vz: 0, on: true, landed: false };
    this.say(''); panel(); },
  say(m, t = 2.5) { this.msg = m; this.msgT = t; },
  hand() { return ground(ptr.x, ptr.y, HZ); },
  down() { if (this.done) return; const [x, y] = this.hand(); if (Math.hypot(x - PILE[0], (y - PILE[1]) * 1.3) < 3.2) { this.held = true; noise(0.05, 0.15, 900); } else this.say('Pick up a pebble from the pile first', 1.6); },
  up() { if (!this.held) return; this.held = false;
    const [fx, fy] = flick(); const gx = fx / S, gy = fy / (S * KY);
    let sp = Math.hypot(gx, gy) * 0.07; if (sp < 2) { this.say('Dropped. Flick it to throw', 1.5); }
    const k = sp > 26 ? 26 / sp : 1; sp = Math.min(sp, 26);
    const [x, y] = this.hand(), ang = 0.6;
    const n = Math.hypot(gx, gy) || 1;
    this.pebbles.push({ x, y, z: HZ, vx: gx / n * sp * Math.cos(ang), vy: gy / n * sp * Math.cos(ang), vz: sp * Math.sin(ang), live: true, t: 0 });
    if (sp >= 2) { this.throws++; this.total++; noise(0.12, 0.12, 600); }
    panel();
  },
  update(dt) {
    const R = ROUNDS[this.round], [px, py, ph] = R.pillar;
    if (this.msgT > 0) this.msgT -= dt;
    for (const p of this.pebbles) {
      if (!p.live) continue;
      for (let s = 0; s < 8; s++) {
        const h = dt / 8; p.t += h;
        p.vx += R.wind * 0.55 * h; p.vz -= G * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        const rk = this.rock;
        if (rk.on && Math.hypot(p.x - rk.x, p.y - rk.y, p.z - rk.z) < 1.3) { // hit the stone
          rk.on = false; rk.vx = p.vx * 0.45; rk.vy = p.vy * 0.45; rk.vz = 2.5; p.vx *= -0.2; p.vy *= -0.2; noise(0.15, 0.5, 400); tone(140, 0.2, 0.3, 'triangle');
          this.say('Hit!', 2);
        }
        if (p.z < ph && Math.hypot(p.x - px, p.y - py) < 0.75) { p.vx *= -0.3; p.vy *= -0.3; noise(0.06, 0.3, 1500); this.say('Clack. That was the pillar', 1.6); p.x += p.vx * h * 3; p.y += p.vy * h * 3; }
        const [hx, hy] = R.hut;
        if (Math.abs(p.x - hx) < 1.2 && Math.abs(p.y - hy) < 1.0 && p.z < 1.6 + 1.6 * (1 - Math.abs(p.x - hx) / 1.4)) {
          p.live = false; this.hutDmg = 1; noise(0.25, 0.5, 300); this.say('Crash! “Oi! That was my roof!”', 2.6);
        }
        if (p.z <= 0) { p.z = 0; if (!onIsland(p.x, p.y)) { p.live = false; p.sea = true; noise(0.3, 0.2, 1800); } else if (p.vz < -3) { p.vz *= -0.25; p.vx *= 0.5; p.vy *= 0.5; noise(0.04, 0.15, 500); } else { p.live = false; } }
        if (!p.live) break;
      }
    }
    const rk = this.rock;
    if (!rk.on && !rk.landed) {
      rk.vz -= G * dt; rk.x += rk.vx * dt; rk.y += rk.vy * dt; rk.z += rk.vz * dt;
      if (rk.z > ph && Math.hypot(rk.x - px, rk.y - py) < 0.6) { /* still sliding off the top */ rk.vx += (rk.x - px || 0.3) * 6 * dt; rk.vy += (rk.y - py) * 6 * dt; }
      if (rk.z <= 0.5) { rk.z = 0.5; rk.landed = true; noise(0.3, 0.6, 200); tone(80, 0.3, 0.5, 'sine'); this.done = true;
        const nice = this.hutDmg ? 'Down, but the hut paid for it.' : 'Down it comes.';
        this.say(`${nice} ${this.throws} throw${this.throws === 1 ? '' : 's'}.`, 99);
        if (this.round === ROUNDS.length - 1) { this.finished = true; if (saveBest('throw', this.total, true)) this.newBest = true; }
        panel();
      }
    }
    this.pebbles = this.pebbles.filter(p => p.live || p.t < 6);
  },
  draw() {
    const R = ROUNDS[this.round];
    drawIsland();
    const items = [];
    for (const [x, y, s] of [[-17, 12, 1], [-19, 22, 1.1], [16, 9, 0.9], [18, 24, 1], [-12, 30, 0.8], [12, 31, 0.9]]) items.push([y, () => tree(x, y, s)]);
    items.push([R.hut[1], () => hut(R.hut[0], R.hut[1], this.hutDmg)]);
    const [px, py, ph] = R.pillar;
    items.push([py, () => { // pillar
      const [bx, by] = proj(px, py), [, ty] = proj(px, py, ph), w = 0.62 * S;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(bx + 12, by, w * 1.6, 7, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(bx - w, 0, bx + w, 0); g.addColorStop(0, '#9b958a'); g.addColorStop(0.4, '#cfc8ba'); g.addColorStop(1, '#7c776d');
      ctx.fillStyle = g; ctx.fillRect(bx - w, ty, w * 2, by - ty);
      ctx.fillStyle = '#e1dacb'; ctx.beginPath(); ctx.ellipse(bx, ty, w, w * KY, 0, 0, 7); ctx.fill();
      for (let k = 1; k < ph; k++) { const [, yy] = proj(px, py, k); ctx.strokeStyle = 'rgba(60,55,45,.35)'; ctx.beginPath(); ctx.moveTo(bx - w, yy); ctx.lineTo(bx + w, yy); ctx.stroke(); }
    }]);
    const rk = this.rock;
    items.push([rk.on ? py + 0.01 : rk.y, () => { if (rk.landed || !rk.on) shadow(rk.x, rk.y, rk.z, 0.7); const [x, y] = proj(rk.x, rk.y, rk.z); ctx.fillStyle = '#6f6a64'; ctx.beginPath(); ctx.ellipse(x, y, 1.0 * S, 0.85 * S, 0.2, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 5, 5, 3, 0.3, 0, 7); ctx.fill(); }]);
    items.push([PILE[1], () => { // pile of pebbles
      const [x, y] = proj(...PILE);
      for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 4 + (i % 5) * 5; ctx.fillStyle = ['#8f8a80', '#a7a195', '#77726a'][i % 3]; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 0.5 - (14 - i) * 0.6, 7, 5, a, 0, 7); ctx.fill(); }
    }]);
    for (const p of this.pebbles) if (!p.sea) items.push([p.y, () => { shadow(p.x, p.y, p.z, 0.25); const [x, y] = proj(p.x, p.y, p.z); ctx.fillStyle = '#5d5953'; ctx.beginPath(); ctx.arc(x, y - 3, 5, 0, 7); ctx.fill(); }]);
    items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
    if (R.wind) { // flag
      const [x, y] = proj(-20, 14); ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 70); ctx.stroke();
      const t = performance.now() / 300; ctx.fillStyle = '#c8402e'; ctx.beginPath(); ctx.moveTo(x, y - 70);
      for (let i = 0; i <= 6; i++) ctx.lineTo(x + i * 6, y - 70 + Math.sin(t + i) * 2 + i * 0.3);
      for (let i = 6; i >= 0; i--) ctx.lineTo(x + i * 6, y - 52 + Math.sin(t + i) * 2 + i * 0.3); ctx.fill();
    }
    if (ptr.in && !this.done) { const [x, y] = this.hand(); shadow(x, y, HZ, 0.7); drawHand(ptr.x, ptr.y, this.held); if (this.held) { ctx.fillStyle = '#5d5953'; ctx.beginPath(); ctx.arc(ptr.x, ptr.y - 6, 5, 0, 7); ctx.fill(); } }
    sky(this.msgT > 0 ? this.msg : '');
  },
  panelHTML() {
    const R = ROUNDS[this.round];
    let h = `<h3>Round ${this.round + 1} of ${ROUNDS.length}</h3><div class="lvlname">${R.name}</div><p class="lvltext">${R.text}</p>
      <div class="counts" style="margin-top:10px"><span>Throws this round</span><b>${this.throws}</b><span>Throws in all</span><b>${this.total}</b><span>Your best (3 rounds)</span><b>${best.throw ?? '–'}</b></div>`;
    if (this.done) h += this.finished ? `<p class="note">All three pillars down in ${this.total} throws.${this.newBest ? ' A new best.' : ''}</p><div class="row" style="margin-top:8px"><button data-act="throw0">Throw again</button></div>`
      : `<div class="row" style="margin-top:10px"><button data-act="next">Next pillar</button></div>`;
    else h += `<div class="row" style="margin-top:10px"><button data-act="throw0">Start over</button></div>`;
    return h;
  }
};

// =====================================================================
// Trial 2: Flock. Carry the sheep into the fold before evening.
// =====================================================================
const PEN = { x0: -19, x1: -12, y0: 9, y1: 15 }, FZ = 3, HOLD = 2.4, CARRY = 7, TIME = 100;
const inPen = (x, y) => x > PEN.x0 && x < PEN.x1 && y > PEN.y0 && y < PEN.y1;
const flockS = {
  key: 'flock', sheep: [], held: null, hx: 0, hy: 0, t: TIME, done: false, msg: '', msgT: 0, started: false,
  start() {
    this.sheep = []; this.held = null; this.t = TIME; this.done = false; this.started = false; this.newBest = false;
    const spots = [[14, 10], [17, 22], [9, 31], [-3, 31], [6, 18], [-6, 22], [19, 15], [-1, 8], [12, 26]];
    for (const [x, y] of spots) this.sheep.push({ x: x + rnd(-1, 1), y: y + rnd(-1, 1), z: 0, vz: 0, h: rnd(0, 6.3), sp: 0, state: 'graze', alarm: 0, daze: 0, penned: false, kick: 0, leg: 0 });
    const [x, y] = ground(ptr.x, ptr.y, FZ); this.hx = x; this.hy = y;
    this.say('Click a sheep to pick it up, carry it to the fold, and let go', 4); panel();
  },
  say(m, t = 2.5) { this.msg = m; this.msgT = t; },
  down() {
    if (this.done) return;
    let bestS = null, bd = 1.8;
    for (const s of this.sheep) { if (s.penned || s.z > 0.2) continue; const d = Math.hypot(s.x - this.hx, s.y - this.hy); if (d < bd) { bd = d; bestS = s; } }
    if (bestS) { this.held = bestS; bestS.state = 'held'; bestS.holdT = 0; this.started = true; bleat(); }
  },
  up() { if (this.held) this.drop(); },
  drop() { const s = this.held; this.held = null; s.state = 'fall'; s.vz = 0; },
  update(dt) {
    if (this.msgT > 0) this.msgT -= dt;
    const [tx, ty] = ground(ptr.x, ptr.y, FZ);
    if (this.held) { // carrying is slow: a sheep is heavy and kicks
      const dx = tx - this.hx, dy = ty - this.hy, d = Math.hypot(dx, dy), m = CARRY * dt;
      if (d > m) { this.hx += dx / d * m; this.hy += dy / d * m; } else { this.hx = tx; this.hy = ty; }
      const s = this.held; s.holdT += dt; s.x = this.hx; s.y = this.hy; s.z = FZ - 1.1; s.kick += dt * (8 + 14 * s.holdT / HOLD);
      if (s.holdT > HOLD) { this.drop(); bleat(); this.say('It wriggled free!', 1.6); }
    } else { this.hx = tx; this.hy = ty; }
    if (!this.done && this.started) this.t -= dt;
    const free = this.sheep.filter(s => !s.penned);
    let cx = 0, cy = 0; for (const s of free) { cx += s.x; cy += s.y; } cx /= free.length || 1; cy /= free.length || 1;
    for (const s of this.sheep) {
      if (s.state === 'held') continue;
      if (s.state === 'fall') {
        s.vz -= G * dt; s.z += s.vz * dt;
        if (s.z <= 0) { s.z = 0;
          if (!s.penned && inPen(s.x, s.y)) { s.penned = true; s.state = 'graze'; bleat(0.1); this.say(`${this.sheep.filter(q => q.penned).length} in the fold`, 1.4); }
          else { s.state = 'daze'; s.daze = 1.1; if (!onIsland(s.x, s.y, 0.5)) { [s.x, s.y] = toIsland(s.x, s.y, 0.8); noise(0.3, 0.2, 1500); this.say('Splash. It swims back to the beach', 1.6); } else noise(0.05, 0.12, 300); }
        }
        continue;
      }
      if (s.state === 'daze') { s.daze -= dt; if (s.daze <= 0) s.state = 'graze'; continue; }
      const dh = Math.hypot(s.x - this.hx, s.y - this.hy);
      if (!s.penned && dh < 4.5 && !this.held) s.alarm += dt; else s.alarm = Math.max(0, s.alarm - dt * 0.5);
      let ax = 0, ay = 0, speed;
      if (!s.penned && s.alarm > 0.35 && dh < 7) { // run from the hand's shadow
        ax = (s.x - this.hx) / dh; ay = (s.y - this.hy) / dh; speed = 5.5; s.state = 'flee';
        s.h = Math.atan2(ay, ax);
      } else {
        s.state = 'graze'; s.h += rnd(-1, 1) * dt * 2; speed = Math.random() < 0.3 ? 0.9 : 0.15;
        if (!s.penned && Math.hypot(cx - s.x, cy - s.y) > 9) { const a = Math.atan2(cy - s.y, cx - s.x); s.h += Math.sin(a - s.h) * dt; }
      }
      s.sp += (speed - s.sp) * Math.min(1, dt * 4);
      let nx = s.x + Math.cos(s.h) * s.sp * dt, ny = s.y + Math.sin(s.h) * s.sp * dt;
      if (s.penned) { if (!inPen(nx, ny) || !inPen(nx + Math.cos(s.h) * 0.6, ny)) { s.h += Math.PI * 0.7; nx = s.x; ny = s.y; } }
      else { if (inPen(nx, ny)) { s.h += Math.PI * 0.6; nx = s.x; ny = s.y; }
        if (!onIsland(nx, ny, 1.2)) { s.h = Math.atan2(ISL.cy - s.y, ISL.cx - s.x) + rnd(-0.6, 0.6); [nx, ny] = toIsland(nx, ny, 1.2); } }
      s.x = nx; s.y = ny; s.leg += s.sp * dt * 6;
    }
    const n = this.sheep.filter(s => s.penned).length;
    if (!this.done && n === this.sheep.length) { this.done = true; this.win = true; this.say(`All ${n} home with ${Math.ceil(this.t)} s to spare`, 99); this.newBest = saveBest('flock', Math.ceil(this.t), false); panel(); tone(523, .1, .6, 'triangle'); tone(659, .1, .6, 'triangle', .15); tone(784, .1, .9, 'triangle', .3); }
    if (!this.done && this.t <= 0) { this.t = 0; this.done = true; this.win = false; if (this.held) this.drop(); this.say(`Evening. ${n} of ${this.sheep.length} in the fold`, 99); panel(); }
    if (!this.done && Math.random() < dt * 0.25) bleat();
    this.tick = (this.tick || 0) + dt; if (this.tick > 0.25) { this.tick = 0; panel(); }
  },
  draw() {
    drawIsland();
    // evening light as time runs out
    const items = [];
    for (const [x, y, s] of [[-6, 13, 1], [4, 25, 0.9], [-15, 26, 1.1], [20, 19, 0.9], [8, 7, 0.8]]) items.push([y, () => tree(x, y, s)]);
    items.push([PEN.y0, () => fenceBack()]); items.push([PEN.y1, () => fenceFront()]);
    for (const s of this.sheep) items.push([s.y + (s.state === 'held' ? 100 : 0), () => this.drawSheep(s)]);
    items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
    if (ptr.in && !this.done) {
      shadow(this.hx, this.hy, FZ, 0.8); const [x, y] = proj(this.hx, this.hy, FZ);
      if (this.held) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ptr.x, ptr.y, 6, 0, 7); ctx.stroke(); }
      drawHand(x, y - 18, !!this.held, this.held ? Math.sin(this.held.kick) * 0.08 : 0);
      if (this.held) { const f = this.held.holdT / HOLD; ctx.strokeStyle = f > 0.7 ? '#ff7b62' : '#f2c14e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y - 18, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f)); ctx.stroke(); }
    }
    const dusk = clamp(1 - this.t / TIME, 0, 1);
    if (dusk > 0.5) { ctx.fillStyle = `rgba(40,20,60,${(dusk - 0.5) * 0.6})`; ctx.fillRect(0, 0, W, H); }
    sky(this.msgT > 0 ? this.msg : '');
  },
  drawSheep(s) {
    if (s.state !== 'held') shadow(s.x, s.y, s.z, 0.55);
    const [x, y0] = proj(s.x, s.y, s.z), y = s.state === 'held' ? y0 + 6 : y0;
    const dir = Math.cos(s.h) >= 0 ? 1 : -1, held = s.state === 'held';
    ctx.save(); ctx.translate(x, y); if (held) ctx.rotate(Math.sin(s.kick) * 0.25);
    ctx.strokeStyle = '#2c2a28'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) { const lx = (i < 2 ? -6 : 6) + (i % 2) * 3, sw = held ? Math.sin(s.kick * 1.7 + i) * 5 : Math.sin(s.leg + i * 1.6) * 3 * Math.min(1, s.sp); ctx.beginPath(); ctx.moveTo(lx, -6); ctx.lineTo(lx + sw, 1); ctx.stroke(); }
    ctx.fillStyle = s.state === 'daze' ? '#e8e2d2' : '#f4f1e8';
    for (const [bx, by, r] of [[-6, -11, 6], [0, -13, 7], [6, -11, 6], [-2, -8, 6], [4, -8, 6]]) { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2c2a28'; ctx.beginPath(); ctx.ellipse(dir * 12, -12, 4.5, 3.5, dir * 0.3, 0, 7); ctx.fill();
    if (s.state === 'daze') { ctx.fillStyle = '#f2c14e'; const t = performance.now() / 200; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(Math.cos(t + i * 2.1) * 9, -24 + Math.sin(t + i * 2.1) * 3, 2, 0, 7); ctx.fill(); } }
    if (s.state === 'flee') { ctx.fillStyle = '#fff'; ctx.font = '600 13px sans-serif'; ctx.fillText('!', dir * 12 - 2, -20); }
    ctx.restore();
  },
  panelHTML() {
    const n = this.sheep.filter(s => s.penned).length;
    let h = `<h3>The lost flock</h3><div class="lvlname">${n} of ${this.sheep.length} in the fold</div>
      <p class="lvltext">Sheep shy away from a hovering hand, so swoop. A held sheep kicks, and after ${HOLD} seconds it wriggles free: carry it in hops. A dropped sheep is dizzy for a moment.</p>
      <div class="counts" style="margin-top:10px"><span>Light left</span><b>${Math.ceil(this.t)} s</b><span>Your best</span><b>${best.flock != null ? best.flock + ' s spare' : '–'}</b></div>`;
    if (this.done) h += `<p class="note">${this.win ? 'Every sheep home.' + (this.newBest ? ' A new best.' : '') : 'The rest will sleep out tonight.'}</p>`;
    h += `<div class="row" style="margin-top:10px"><button data-act="flock">${this.done ? 'Again' : 'Start over'}</button></div>`;
    return h;
  }
};
function fencePost(x, y) { const [px, py] = proj(x, y); ctx.fillStyle = '#7a5532'; ctx.fillRect(px - 2, py - 22, 4, 22); }
function rail(x0, y0, x1, y1) { for (const z of [0.6, 1.0]) { const [a, b] = proj(x0, y0, z), [c, d] = proj(x1, y1, z); ctx.strokeStyle = '#94683e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); } }
function fenceBack() {
  const { x0, x1, y0, y1 } = PEN, [a, b] = proj(x0, y0), [c, d] = proj(x1, y1);
  ctx.fillStyle = 'rgba(120,150,60,.5)'; ctx.fillRect(a, b, c - a, d - b);
  for (let x = x0; x <= x1; x += 1.75) fencePost(x, y0); rail(x0, y0, x1, y0);
  for (let y = y0; y <= y1; y += 2) { fencePost(x0, y); fencePost(x1, y); } rail(x0, y0, x0, y1); rail(x1, y0, x1, y1);
}
function fenceFront() { const { x0, x1, y1 } = PEN; for (let x = x0; x <= x1; x += 1.75) fencePost(x, y1); rail(x0, y1, x1, y1); }

// =====================================================================
// Trial 3: Tune. Chip the singing stones into a scale.
// =====================================================================
const NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'], STEPS = [0, 2, 4, 5, 7, 9, 11, 12], F0 = 523.25, T0 = 0.025, TOL = 8;
const target = i => F0 * 2 ** (STEPS[i] / 12);
const BX = i => 96 + i * 108, BY = 240, PXM = 640; // bar x, bar centre y, px per metre of stone
const tuneS = {
  key: 'tune', stones: [], tool: 'hand', sel: 1, chips: 0, cracked: 0, ear: false, done: false, msg: '', msgT: 0, flash: [],
  start() {
    this.stones = []; this.chips = 0; this.cracked = 0; this.done = false; this.sel = 1; this.flash = []; this.newBest = false;
    for (let i = 0; i < 8; i++) this.stones.push(this.blank(i, i === 0 ? 0 : (Math.random() < 0.5 ? -1 : 1) * rnd(35, 140)));
    this.stones[0].locked = true;
    this.say('Strike a stone to hear it, then take the chisel to it', 3.5); panel();
  },
  blank(i, off) { const L = Stones.lengthFor(target(i) * 2 ** (off / 1200), T0); const s = Stones.make(L, T0); s.chips = []; s.lastHit = -9; s.cracked = false; s.shown = null; return s; },
  say(m, t = 2.5) { this.msg = m; this.msgT = t; },
  hit(i, soft) { const s = this.stones[i]; s.lastHit = performance.now(); this.sel = i;
    if (s.cracked) { noise(0.12, 0.4, 250); tone(Stones.freq(s) * 0.5, 0.08, 0.12, 'square'); return; }
    const f = Stones.freq(s); ring(f, soft ? 0.14 : 0.25); s.shown = Stones.cents(f, target(i)); panel(); },
  where() { // which stone and where along it is the pointer
    for (let i = 0; i < 8; i++) { const s = this.stones[i], h = s.L * PXM; if (Math.abs(ptr.x - BX(i)) < 30 && Math.abs(ptr.y - BY) < h / 2 + 10) return [i, clamp((ptr.y - (BY - h / 2)) / h, 0, 1)]; }
    return null;
  },
  down() {
    const w = this.where(); if (!w) return; const [i, u] = w, s = this.stones[i];
    if (this.tool === 'hand' || s.locked || s.cracked || this.done) { this.hit(i); if (this.tool === 'chisel' && s.locked) this.say('The first stone is already true. Tune the others to it', 2); return; }
    // the chisel
    this.chips++;
    noise(0.05, 0.4, 2500); tone(rnd(1800, 2600), 0.05, 0.05, 'square');
    if (u < 0.07 || u > 0.93) { Stones.trim(s, u < 0.5 ? 0 : 1, rnd(1.5, 3.5) / 1000); s.chips.push([u < 0.5 ? 0 : 1, 'end']); }
    else { Stones.thin(s, u, rnd(0.6, 1.4) / 1000, 0.02); s.chips.push([u, 'mid']); }
    for (let k = 0; k < 6; k++) this.flash.push({ x: BX(i) + rnd(-20, 20), y: ptr.y, vx: rnd(-80, 80), vy: rnd(-160, -40), t: 0.6 });
    if (Stones.thinnest(s) < 0.5) { s.cracked = true; this.cracked++; noise(0.4, 0.6, 400); this.say('Crack. Too much off one place; the stone has split', 3); panel(); return; }
    this.hit(i, true);
  },
  newBlank(i) { const s = this.blank(i, (Math.random() < 0.5 ? -1 : 1) * rnd(35, 140)); this.stones[i] = s; this.say('A fresh rough stone', 1.5); panel(); },
  scale(down) { const order = down ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]; order.forEach((i, k) => { const s = this.stones[i]; if (!s.cracked) ring(Stones.freq(s), 0.2, k * 0.32); setTimeout(() => { s.lastHit = performance.now(); }, k * 320); }); },
  update(dt) {
    if (this.msgT > 0) this.msgT -= dt;
    for (const f of this.flash) { f.t -= dt; f.vy += 600 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    this.flash = this.flash.filter(f => f.t > 0);
    if (!this.done && this.stones.every((s, i) => !s.cracked && Math.abs(Stones.cents(Stones.freq(s), target(i))) <= TOL)) {
      this.done = true; this.newBest = saveBest(this.ear ? 'tuneEar' : 'tune', this.chips + 10 * this.cracked, true);
      this.say('The stones are in tune. Listen', 99); setTimeout(() => this.scale(false), 400); setTimeout(() => this.scale(true), 3400); panel();
    }
  },
  draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d9c79d'); g.addColorStop(1, '#bda874'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(120,90,40,.12)'; for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.arc((i * 151) % W, (i * 97) % H, 2 + (i % 4), 0, 7); ctx.fill(); }
    // wooden frame: two rails under each stone's nodes, 22.4% from each end
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath();
      this.stones.forEach((s, i) => { const y = BY + side * 0.276 * s.L * PXM; i ? ctx.lineTo(BX(i), y) : (ctx.moveTo(BX(0) - 46, y), ctx.lineTo(BX(0), y)); });
      const s7 = this.stones[7]; ctx.lineTo(BX(7) + 46, BY + side * 0.276 * s7.L * PXM); ctx.stroke(); ctx.lineCap = 'butt';
    }
    const now = performance.now();
    for (let i = 0; i < 8; i++) {
      const s = this.stones[i], len = s.L * PXM, top = BY - len / 2, x = BX(i), age = (now - s.lastHit) / 1000;
      const shake = age < 0.4 && !s.cracked ? Math.sin(age * 120) * (0.4 - age) * 4 : 0;
      ctx.save(); ctx.translate(x + shake, 0);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.roundRect(-24, top + 8, 52, len, 7); ctx.fill();
      // stone body; shade each slice by its thickness
      const N = Stones.N;
      for (let k = 0; k < N; k++) { const th = s.t[k] / s.t0, l = 32 + th * 26; ctx.fillStyle = `hsl(${i === this.sel ? 205 : 210},${s.cracked ? 4 : 9}%,${l}%)`; ctx.fillRect(-24, top + k / N * len, 48, len / N + 0.6); }
      ctx.strokeStyle = i === this.sel ? '#f2c14e' : 'rgba(30,30,40,.5)'; ctx.lineWidth = i === this.sel ? 3 : 1.5; ctx.beginPath(); ctx.roundRect(-24, top, 48, len, 6); ctx.stroke();
      if (s.cracked) { ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, BY - 10); ctx.lineTo(-6, BY + 4); ctx.lineTo(4, BY - 6); ctx.lineTo(24, BY + 12); ctx.stroke(); }
      if (age < 1.6 && !s.cracked) { ctx.strokeStyle = `rgba(255,250,220,${0.5 * (1 - age / 1.6)})`; ctx.lineWidth = 2; for (const r of [1, 1.25]) { ctx.beginPath(); ctx.ellipse(0, BY, 34 * r + age * 30, len / 2 * r + age * 30, 0, 0, 7); ctx.stroke(); } }
      // side profile: how much stone has come off where (depth exaggerated)
      const py = 474, pw = 88; ctx.fillStyle = '#5d6168'; ctx.beginPath(); ctx.moveTo(-pw / 2, py);
      for (let k = 0; k < N; k++) ctx.lineTo(-pw / 2 + (k + 0.5) / N * pw, py - Math.max(2, 26 - (s.t0 - s.t[k]) * 1000 * 1.9));
      ctx.lineTo(pw / 2, py); ctx.closePath(); ctx.fill();
      // labels
      ctx.fillStyle = '#2b2418'; ctx.textAlign = 'center'; ctx.font = '600 22px Fraunces,Georgia,serif'; ctx.fillText(NOTES[i] + (i === 7 ? '′' : ''), 0, 518);
      ctx.font = '500 13px "Work Sans",sans-serif';
      if (s.cracked) ctx.fillText('cracked', 0, 540);
      else if (s.locked) ctx.fillText('true', 0, 540);
      else if (s.shown != null && !this.ear) {
        const c = s.shown, ok = Math.abs(c) <= TOL; ctx.fillStyle = ok ? '#2f6b2a' : '#8a3a22';
        ctx.fillText(ok ? 'in tune' : (c > 0 ? `${Math.round(c)}¢ sharp` : `${Math.round(-c)}¢ flat`), 0, 540);
        // needle
        ctx.strokeStyle = '#2b2418'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-34, 556); ctx.lineTo(34, 556); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 550); ctx.lineTo(0, 562); ctx.stroke();
        const nx = clamp(c / 100, -1, 1) * 34; ctx.fillStyle = ok ? '#2f6b2a' : '#c2412d'; ctx.beginPath(); ctx.moveTo(nx, 548); ctx.lineTo(nx - 5, 540); ctx.lineTo(nx + 5, 540); ctx.fill();
      } else if (s.shown != null) ctx.fillText('?', 0, 540);
      ctx.restore();
    }
    for (const f of this.flash) { ctx.fillStyle = `rgba(90,90,100,${f.t / 0.6})`; ctx.fillRect(f.x, f.y, 3, 3); }
    // cursor: hand or chisel, and a hint about where the chisel will bite
    if (ptr.in) {
      const w = this.where();
      if (this.tool === 'chisel') {
        if (w && !this.stones[w[0]].locked && !this.stones[w[0]].cracked) { const [i, u] = w, end = u < 0.07 || u > 0.93; ctx.fillStyle = end ? 'rgba(242,193,78,.9)' : 'rgba(108,195,220,.9)'; ctx.font = '600 13px "Work Sans",sans-serif'; ctx.textAlign = 'left'; ctx.fillText(end ? 'trim the end ↑' : 'thin here ↓', BX(i) + 30, ptr.y + 4); }
        ctx.save(); ctx.translate(ptr.x, ptr.y); ctx.rotate(-0.7); ctx.fillStyle = '#9aa1a8'; ctx.fillRect(-3, 0, 6, 22); ctx.fillStyle = '#6b4a2b'; ctx.fillRect(-5, 22, 10, 26); ctx.restore();
      } else drawHand(ptr.x + 6, ptr.y + 30, false, -0.3);
    }
    sky(this.msgT > 0 ? this.msg : '', true);
  },
  panelHTML() {
    const s = this.stones[this.sel], left = this.stones.filter((s, i) => s.cracked || Math.abs(Stones.cents(Stones.freq(s), target(i))) > TOL).length;
    let h = `<h3>Singing stones</h3><div class="lvlname">${this.done ? 'In tune' : left + ' stone' + (left === 1 ? '' : 's') + ' to tune'}</div>
      <p class="lvltext">Make a C major scale. Chip an <b>end</b> to shorten a stone and raise its note; thin the <b>middle</b> to lower it. Somewhere between, a chip does almost nothing. Thin one place too far and the stone cracks.</p>
      <div class="seg" style="margin-top:10px"><button data-act="hand" aria-pressed="${this.tool === 'hand'}">✋ Strike (H)</button><button data-act="chisel" aria-pressed="${this.tool === 'chisel'}">⛏ Chisel (C)</button></div>
      <div class="row" style="margin-top:8px"><button data-act="true">Hear the true ${NOTES[this.sel]}</button><button data-act="scale">Play the scale</button></div>
      <label class="note" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" data-act="ear" ${this.ear ? 'checked' : ''}> By ear only (hide the needle)</label>
      <div class="counts" style="margin-top:10px"><span>Chips</span><b>${this.chips}</b><span>Cracked</span><b>${this.cracked}</b><span>Best (chips, a crack costs 10)</span><b>${best.tune ?? '–'}${best.tuneEar != null ? ' · by ear ' + best.tuneEar : ''}</b></div>`;
    if (s && s.cracked) h += `<div class="row" style="margin-top:8px"><button data-act="blank">Fetch a new blank for ${NOTES[this.sel]}</button></div>`;
    h += `<div class="row" style="margin-top:10px"><button data-act="tune">${this.done ? 'New stones' : 'Start over'}</button></div>`;
    if (this.done) h += `<p class="note">${this.chips} chips, ${this.cracked} cracked.${this.newBest ? ' A new best.' : ''}</p>`;
    return h;
  }
};

// ---------- scenes, panel, loop ----------
const scenes = { throw: throwS, flock: flockS, tune: tuneS };
let scene = throwS;
function panel() { $('side').innerHTML = scene.panelHTML(); }
function go(k) {
  scene = scenes[k]; for (const b of document.querySelectorAll('[data-scene]')) b.setAttribute('aria-pressed', b.dataset.scene === k);
  scene.start(); cv.style.cursor = 'none';
  if (location.hash !== '#' + k) history.replaceState(null, '', '#' + k);
}
document.addEventListener('click', e => {
  const sb = e.target.closest('[data-scene]'); if (sb) { audio(); go(sb.dataset.scene); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.type === 'checkbox') return; audio();
  const a = b.dataset.act;
  if (a === 'next') throwS.start(throwS.round + 1);
  else if (a === 'throw0') throwS.start(0);
  else if (a === 'flock') flockS.start();
  else if (a === 'tune') tuneS.start();
  else if (a === 'hand' || a === 'chisel') { tuneS.tool = a; panel(); }
  else if (a === 'true') piper(target(tuneS.sel));
  else if (a === 'scale') tuneS.scale(false);
  else if (a === 'blank') tuneS.newBlank(tuneS.sel);
});
document.addEventListener('change', e => { if (e.target.dataset.act === 'ear') { tuneS.ear = e.target.checked; panel(); } });
addEventListener('keydown', e => {
  if (scene !== tuneS || e.target.closest('input,textarea')) return;
  if (e.key === 'c' || e.key === 'C') { tuneS.tool = 'chisel'; panel(); }
  if (e.key === 'h' || e.key === 'H') { tuneS.tool = 'hand'; panel(); }
});

let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  scene.update(dt);
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  scene.draw();
  requestAnimationFrame(frame);
}
const start = (location.hash || '').slice(1);
go(scenes[start] ? start : 'throw');
requestAnimationFrame(frame);
window.TheHand = { scenes, go, ptr }; // for testing
})();
