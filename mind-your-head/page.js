(function () {
'use strict';
const $ = i => document.getElementById(i), PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), still = matchMedia('(prefers-reduced-motion:reduce)').matches, gl = { keep: /[?&]keep/.test(location.search) };
// ---- the story. [text, what is only said when the page is halfway] ----
const TALE = [
 ['<p class="big">This book has seven pages. Drag it open, and don’t hurry: a page you stop halfway is the best part.</p>'],
 ['<p>This is Little Crease, on the river Gutter.</p><p>Every evening the sky comes down and everybody folds flat until the book is opened again. Nobody minds. It’s how they sleep.</p>', 'The church always leans over first, to say goodnight to the houses.'],
 ['<p>Ottoline Tabb is the Warden of Folds. When it’s nearly time she goes out with her bell, and calls.</p><p>Shut the page halfway and open it again, a few times. That’s her calling.</p>', '“MIND YOUR HEADS!”'],
 ['<p>The road across the Gutter lies flat all day, and boats with tall masts have to wait. When the sky is halfway down the road lifts in the middle, and they slip under.</p><p>Nobody designed it that way. It’s just what roads do here in the evening.</p>', 'There goes the <i>Obtuse Angel</i>, with eleven crates of glue.'],
 ['<p>There is one rule in Little Crease, and Ottoline looks after it: nothing may stick out. What sticks out gets rained on, or bent, or sat on by a cat.</p><p>This spring Ivo Plume built a tower. Ottoline measured it, and then she measured the top bit, which was still in its box.</p><p>“That will be an inch and a quarter too tall,” she said.</p><p>“I know,” said Ivo.</p>', 'She measured it again on a slant. It was still an inch and a quarter.'],
 ['<p>They sat on a roof and watched the sky get lower.</p><p>“Everybody’s seen it come down,” said Ivo. “Nobody’s ever seen what’s there when it <i>has</i>.”</p><p>Ottoline had been Warden for thirty-one years. She said it was probably nothing. She had been wondering about it for thirty.</p>', '“Breathe in,” said Ottoline.'],
 ['<p>The next evening she gave her bell to the baker, put on her good scarf, and climbed Ivo’s stairs with a flask of tea.</p><p>“I’ve come to inspect it,” she said. “From the top.”</p>', 'The stairs folded up behind her. That settled that.'],
 ['<p>There is room for two at the top, if one of them holds the tea.</p><p>Far below, the baker rang the bell. “Mind your heads!” shouted everybody in Little Crease.</p><p>And Ottoline Tabb, for once, did not.</p><p class="big">Now shut the book. Gently.</p>', '“Here it comes,” said Ivo.'],
 []
];
const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], MIN = { 5: 'Five', 10: 'Ten', 15: 'A quarter', 20: 'Twenty', 25: 'Twenty-five' };
function clock(d = new Date()) { let m = Math.round(d.getMinutes() / 5) * 5, h = d.getHours(); if (m === 60) { m = 0; h++; } const hr = NUM[(m > 30 ? h + 1 : h) % 12]; return m === 0 ? hr[0].toUpperCase() + hr.slice(1) + ' o’clock' : m === 30 ? 'Half past ' + hr : m < 30 ? `${MIN[m]} past ${hr}` : `${MIN[60 - m]} to ${hr}`; }
function ending() { const h = new Date().getHours(), t = clock(), late = h >= 21 || h < 6; return `<p>“Oh,” said Ivo.</p><p>“There’s <i>more</i>,” said Ottoline.</p><p>They looked at the table. They looked at the ceiling. Then they looked at you, and Ottoline found the clock behind you and read it twice.</p><p>“${t}${late ? ' at night' : ''},” she said, “and ${late ? 'they’re not even folded' : 'nobody has told them to mind their head'}.”</p><p class="big">“Wave,” said Ivo.</p>`; }

// ---- the book ----
let B = null; try { B = new Book($('book'), gl); } catch (e) { console.log(e.message); $('noGl').hidden = false; }
const heard = new Set(); let shownK = -1, shownH = null, goal = null, drag = null, vel = 0, dirty = true, awake = 0, blink = 0, wasEnd = false;
const near = t => clamp(Math.round(t), 0, 8);
function tell() {
  const k = near(B ? B.t : 0), half = B && k > 0 && k < 8 && B.opening(k) < PI * .8 && B.opening(k) > PI * .25 && !(goal && goal.auto); if (half) heard.add(k);
  if (k !== shownK) { shownK = k; $('tale').innerHTML = k === 8 ? ending() : TALE[k][0]; $('where').textContent = k === 0 ? 'Shut' : k === 8 ? 'Shut, more or less' : `Page ${k} of 7`; $('prev').disabled = k === 0; $('next').textContent = k === 0 ? 'Open the book' : k === 7 ? 'Shut the book' : k === 8 ? 'Read it again' : 'Turn the page'; shownH = null; }
  const h = k > 0 && k < 8 && heard.has(k) ? TALE[k][1] : ''; if (h !== shownH) { shownH = h; $('half').innerHTML = h; $('half').classList.toggle('on', !!h); }
}
function go(t) { if (!B) return; if (still) { B.t = t; goal = null; dirty = true; tell(); return; } goal = { from: B.t, to: t, t: 0, d: 1.1 + 1.1 * Math.min(2.5, Math.abs(t - B.t)), auto: true }; }
$('next').onclick = () => { const k = near(B.t); go(k === 8 ? 0 : goal ? Math.min(8, Math.round(goal.to) + 1) : Math.min(8, k + 1)); };
$('prev').onclick = () => go(Math.max(0, (goal ? Math.round(goal.to) : near(B.t)) - 1));
if (B) {
  const c = B.P.cv; c.tabIndex = 0;
  c.addEventListener('pointerdown', e => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, t: B.t }; goal = null; c.setPointerCapture(e.pointerId); c.classList.add('held'); });
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect();
    if (drag && e.pointerId === drag.id) { const dx = (e.clientX - drag.x) / r.width; B.t = clamp(drag.t - dx * 1.9, 0, 8); B.t = clamp(B.t, Math.ceil(drag.t - 1.001), Math.floor(drag.t + 1.001)); dirty = true; tell(); }
    else if (e.pointerType === 'mouse') { B.goalYaw = ((e.clientX - r.left) / r.width - .5) * .5; }
    if (B.t > 7.5) { const p = B.P.project([-.44, .82, 0]), x = (e.clientX - r.left) / r.width - p[0], y = (e.clientY - r.top) / r.height - p[1], q = Math.hypot(x, y) || 1, a = Math.min(1, q * 5); B.look = [x / q * a, -y / q * a]; } });
  const end = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; c.classList.remove('held'); const n = near(B.t); if (Math.abs(B.t - n) < .13 && B.t !== n) goal = { from: B.t, to: n, t: 0, d: .35 }; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', () => { B.goalYaw = 0; });
  c.addEventListener('keydown', e => { const s = { ArrowRight: .06, ArrowLeft: -.06 }[e.key]; if (s) { goal = null; B.t = clamp(Math.round((B.t + s) * 50) / 50, 0, 8); dirty = true; tell(); e.preventDefault(); } if (e.key === 'PageDown' || e.key === 'PageUp') { $(e.key === 'PageDown' ? 'next' : 'prev').click(); e.preventDefault(); } });
}
// ---- paper noises, made from filtered hiss ----
let ac = null, hiss, tone, on = false;
$('sound').onclick = () => { on = !on; $('sound').setAttribute('aria-pressed', on); $('sound').textContent = on ? 'Sound on' : 'Sound off'; if (on && !ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let g = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < .004) g = .3 + Math.random(); g *= .9985; d[i] = (Math.random() * 2 - 1) * (.25 + g); } const s = ac.createBufferSource(); s.buffer = b; s.loop = true; tone = ac.createBiquadFilter(); tone.type = 'bandpass'; tone.frequency.value = 2600; tone.Q.value = .6; hiss = ac.createGain(); hiss.gain.value = 0; s.connect(tone).connect(hiss).connect(ac.destination); s.start(); } if (ac) on ? ac.resume() : ac.suspend(); };
function thump() { if (!on || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + .12); g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .22); }
function ding() { if (!on || !ac) return; const t = ac.currentTime; for (const [f, a, d] of [[1180, .1, 1.1], [2390, .06, .7], [3510, .035, .45], [4930, .02, .3]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } }

// ---- the one rule: a cross-section you can break ----
const R = { a: 80, b: 55, th: 1.75, T: null, c: 0, d: 0, run: true, ph: 0 };
(function () {
  const cv = $('rule'), g = cv.getContext('2d'), css = n => getComputedStyle($(n)).color; let hold = null, V = {};
  const pt = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];
  R.solve = th => { const A = pt(R.a, -th / 2), Bp = pt(R.b, th / 2), dx = Bp[0] - A[0], dy = Bp[1] - A[1], n = Math.hypot(dx, dy); if (n < Math.abs(R.c - R.d) || n > R.c + R.d) return null; const x = (n * n + R.c * R.c - R.d * R.d) / (2 * n), y = Math.sqrt(Math.max(0, R.c * R.c - x * x)), u = [dx / n, dy / n]; return { A, B: Bp, T: [A[0] + u[0] * x - u[1] * y, A[1] + u[1] * x + u[0] * y] }; };
  const set = T => { const A = pt(R.a, -1.75 / 2), Bp = pt(R.b, 1.75 / 2); R.c = Math.hypot(T[0] - A[0], T[1] - A[1]); R.d = Math.hypot(T[0] - Bp[0], T[1] - Bp[1]); const e = R.a + R.c - R.b - R.d; if (Math.abs(e) < 4) { R.c -= e / 2; R.d += e / 2; } };
  const say = () => { const e = R.a + R.c - R.b - R.d, n = v => Math.round(v), L = n(R.a) + n(R.c), Q = L - n(e); $('ruleSay').innerHTML = `Left: ${n(R.a)} + ${n(R.c)} = <b>${L} mm</b>. Right: ${n(R.b)} + ${Q - n(R.b)} = <b>${Q} mm</b>. ` + (Math.abs(e) < .5 ? 'Equal, so it shuts flat.' : `${n(Math.abs(e))} mm of difference, so ${Math.abs(R.c - R.d) > Math.abs(R.a - R.b) ? 'the book jams before it shuts.' : 'there is a bulge left between the pages.'}`); };
  R.draw = () => { const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const k = Math.min(w / 330, h / 215), ox = w / 2, oy = h - 22; V = { k, ox, oy }; const S = p => [ox + p[0] * k, oy - p[1] * k], ln = (c, lw, ...p) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.map(S).forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); };
    let s = R.solve(R.th), th = R.th; const mute = css('cMute'), acc = css('cAcc'), ink = css('cInk'); ln(mute, 5, pt(150, -th / 2), [0, 0], pt(150, th / 2)); if (s) { ln(acc, 4, s.A, s.T, s.B); for (const [p, id] of [[s.A, 'a'], [s.B, 'b'], [s.T, 'T']]) { const q = S(p); g.beginPath(); g.arc(...q, 8, 0, 7); g.fillStyle = id === 'T' ? acc : ink; g.fill(); } } R.last = s; };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - V.ox) / V.k, (V.oy - (e.clientY - r.top)) / V.k]; };
  cv.addEventListener('pointerdown', e => { R.ph = 0; R.th = 1.75; R.dirty = true; const s = R.solve(1.75); if (!s) return; const p = pos(e); let m = 1e9; for (const k of ['A', 'B', 'T']) { const d = Math.hypot(p[0] - s[k][0], p[1] - s[k][1]); if (d < m) { m = d; hold = k; } } if (m > 60) hold = null; else { R.keep = s.T; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (!hold) return; const p = pos(e); if (hold === 'T') { const y = Math.max(p[1], Math.abs(p[0]) / Math.tan(1.75 / 2) + 8), r = Math.hypot(p[0], y), f = Math.min(1, 165 / r); R.keep = [p[0] * f, y * f]; } else R[hold.toLowerCase()] = clamp(Math.hypot(...p), 20, 130); set(R.keep); say(); R.dirty = true; });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { if (hold) { hold = null; R.ph = 0; } });
  R.tick = dt => { if (hold || still) { if (R.dirty) { R.dirty = false; R.draw(); } return; } R.ph += dt; const u = (1 - Math.cos(Math.max(0, R.ph - .6) * 1.1)) / 2; let th = 1.75 - (1.75 - .01) * u; let lo = th; if (!R.solve(th)) { lo = 1.75; for (let q = 1.75; q > th; q -= .01) { if (!R.solve(q)) break; lo = q; } } R.th = lo; R.draw(); };
  set([-6, 128]); R.c = R.b; R.d = R.a; say(); R.draw(); addEventListener('resize', () => R.dirty = true); $('ruleOff').onclick = () => { R.d = R.a - 14; R.ph = 0; say(); R.dirty = true; }; $('ruleOn').onclick = () => { R.a = 80; R.b = 55; R.c = 55; R.d = 80; R.ph = 0; say(); R.dirty = true; };
})();

// ---- the cutting table ----
const T = new Bench({ still, gl }); window.__t = T; window.__b = B;
const press = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', on(b)));
const HOW = { box: 'Drag a rectangle across a fold. It gets two cuts and three folds, and those are folds you can use again.', lips: 'Draw one line across a fold. That single cut becomes a mouth. Teeth are welcome.', flag: 'Start on a red ridge and stretch away from it. The shape keeps standing when the paper bends.', win: 'Draw round a piece and it falls out.', ink: 'Draw on the paper. It’s printed too.' };
function tool(t) { T.tool = t; press('[data-tool]', b => b.dataset.tool === t); $('how').textContent = HOW[t]; $('shapes').hidden = t !== 'flag'; $('inks').hidden = t !== 'ink'; if (t === 'flag') $('how').textContent = T.shape === 'free' ? 'Draw an outline that starts and ends on a red ridge. It keeps standing when the paper bends.' : HOW.flag; }
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => tool(b.dataset.tool));
document.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => { T.shape = b.dataset.shape; press('[data-shape]', x => x === b); tool('flag'); });
Bench.INK.forEach((c, i) => { const b = document.createElement('button'); b.className = 'dot'; b.style.background = c; b.setAttribute('aria-label', ['Dark', 'Red', 'Yellow', 'Teal', 'Green'][i] + ' pen'); b.setAttribute('aria-pressed', i === 0); b.onclick = () => { T.color = i; [...$('inks').children].forEach(x => x.setAttribute('aria-pressed', x === b)); }; $('inks').append(b); });
T.shape = 'house'; press('[data-shape]', b => b.dataset.shape === 'house'); tool('box');
$('undo').onclick = () => { const o = T.ops.pop(); if (o) T.redoList.push(o); T.rebuild(); }; $('redo').onclick = () => { const o = T.redoList.pop(); if (o) { T.ops.push(o); T.rebuild(); if (o.k !== 'ink') T.pop(); } };
$('turn').onclick = () => { T.turn = !T.turn; T.paint(); T.cover(); T.keep(); };
document.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { const x = Bench.EX[b.dataset.ex](); T.load(x.ops, x.turn); if (x.ops.length) T.pop(); });
$('words').oninput = () => { T.words = $('words').value; T.cover(); T.keep(); if (T.th > 30 && !still) T.play(0, .7); };
$('print').onclick = () => { $('sheet').innerHTML = T.svg(); window.print(); $('sent').textContent = 'If nothing happened, save the SVG and print that at 100%.'; };
$('svg').onclick = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([T.svg()], { type: 'image/svg+xml' })); a.href = u; a.download = 'pop-up-card.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
$('send').onclick = async () => { const home = /github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://vaporizer8.github.io/tidepool-site/mind-your-head/', link = home + '#c=' + Fold.pack(T.ops, T.turn, T.words); try { await navigator.clipboard.writeText(link); $('sent').textContent = 'Link copied. The whole card is in the link, so nothing is stored anywhere. It arrives shut.'; } catch (e) { $('sent').textContent = link; } };
const got = /^#c=/.test(location.hash) && Fold.unpack(location.hash.slice(3));
if (got) { T.load(got.ops, got.turn, got.words); T.th = 0; T.shown(); $('gift').hidden = false; document.querySelector('.bench').classList.add('got'); $('openIt').onclick = () => { T.play(100, 3.2); $('card3').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); $('gift').hidden = true; history.replaceState(null, '', location.pathname + location.search); }; requestAnimationFrame(() => $('table').scrollIntoView()); }
else { let k = null; try { k = Fold.unpack(localStorage.getItem('popup-card') || ''); } catch (e) { } if (k && k.ops.length) { T.load(k.ops, k.turn, k.words); T.shown(); } else { const x = Bench.EX.street(); T.load(x.ops, x.turn, ''); T.shown(); } }
addEventListener('hashchange', () => { if (/^#c=/.test(location.hash)) location.reload(); });
document.fonts && document.fonts.load && Promise.all(['600 40px Fraunces', 'italic 400 40px Fraunces', '600 40px "Work Sans"'].map(f => document.fonts.load(f))).then(() => { if (B) { B.refont(); dirty = true; } T.cover(); }).catch(() => 0);

// ---- one clock for everything, asleep when out of sight ----
const seen = new Map(), io = new IntersectionObserver(es => es.forEach(e => { seen.set(e.target, e.isIntersecting); if (e.isIntersecting) { dirty = true; T.dirty = true; R.dirty = true; } }), { rootMargin: '80px' }); for (const e of [$('book'), $('card3'), $('rule')]) io.observe(e);
addEventListener('resize', () => { dirty = true; T.dirty = true; T.paint(); });
let last = 0, lt = 0; function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (B && (seen.get($('book')) || goal)) {
    if (goal) { goal.t += dt; const u = clamp(goal.t / goal.d), v = u * u * (3 - 2 * u); B.t = goal.from + (goal.to - goal.from) * v; if (u >= 1) { B.t = goal.to; goal = null; } dirty = true; tell(); }
    const y = B.goalYaw || 0; if (Math.abs(y - B.yaw) > .002) { B.yaw += (y - B.yaw) * Math.min(1, dt * 5); dirty = true; }
    const sp = Math.abs(B.t - lt) / Math.max(dt, .001); if (hiss && ac.state === 'running') { hiss.gain.setTargetAtTime(Math.min(.16, sp * .09), ac.currentTime, .05); tone.frequency.setTargetAtTime(1700 + 1500 * Math.min(1.5, sp), ac.currentTime, .05); }
    for (let k = 0; k <= 8; k++) if ((lt - k) * (B.t - k) < 0 || (B.t === k && lt !== k)) { if (k === 0 || k === 8 || Math.abs(B.t - lt) > .004) thump(); }
    if (B.t !== lt && B.t > 1.2 && B.t < 2.8 && Math.floor(B.opening(2) * 2.2) !== Math.floor((lt < 2 ? clamp(lt - 1) * PI : PI - clamp(lt - 2) * PI) * 2.2)) ding();
    lt = B.t;
    if (B.t > 7.4) { awake += dt; const b = awake % 3.7 < .13, w = awake % 6 > 1 && awake % 6 < 3.4 ? Math.sin(awake * 9) : 0, key = [b, Math.round(w * 4), ...B.look.map(v => Math.round(v * 6))].join(); if (key !== blink) { blink = key; B.peek(b, w * .5 + .5); dirty = true; } }
    if (dirty || B.P.size()) { dirty = false; B.P.size(); B.draw(); B.tidy(); }
  }
  if (seen.get($('card3'))) T.tick(dt); if (seen.get($('rule'))) R.tick(dt);
}
tell(); requestAnimationFrame(frame);
})();
