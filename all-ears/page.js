// page.js: the visitor's drum, the audio clock, the controls and the charts.
(function () {
  'use strict';
  const $ = id => document.getElementById(id), { Circle, wrap, mod } = Drumming, { PLAYERS, GROOVES, partsFor } = Band;
  const scene = new Scene($('scene'), PLAYERS), order = PLAYERS.map((p, i) => i).sort((a, b) => PLAYERS[a].join - PLAYERS[b].join);
  let ctx, kit, circle = null, timer = 0, groove = 'four', hears = 'all', across = 5, coverAll = false, picked = -1, seed = (Math.random() * 1e6) | 0;
  let queue = [], nextJoin = 0, taps = [], solo = 0, note = '', noteTill = 0, ownParts = null, ghost = 0;
  const view = PLAYERS.map(() => ({ hits: 0, lastHit: -9, v: 0, soon: [] })), me = { hit: -9, edge: false }, hist = [];
  const perBeat = () => GROOVES[groove].perBeat, nameOf = i => PLAYERS[i].name;

  // ---- sound
  setTimeout(() => Sound.warm(), 60);
  function audio() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); kit = new Sound.Kit(ctx); place(); }
    return ctx.state === 'running' ? null : ctx.resume();
  }
  const late = () => ctx ? Math.min(.35, ctx.outputLatency || ctx.baseLatency || 0) : 0;   // the visitor hears this much behind the clock
  function place() {
    if (!kit) return; const c = circle || new Circle(partsFor(groove), { across });
    PLAYERS.forEach((p, i) => { const [x] = c.seatXY(i + 1), a = c.across / 2; kit.place(i, .75 * x / a, c.delay(0, i + 1) * 343); }); kit.place(8, 0, 0);
  }

  // ---- the circle
  function fresh(bpm) {
    circle = new Circle(ownParts || partsFor(groove), { loud: Band.loud, perBeat: perBeat(), across, hears, bpm, seed: seed++, on: false, t: ctx.currentTime });
    circle.p.forEach(q => { q.deaf = coverAll; }); hist.length = 0; view.forEach(v => { v.soon = []; v.lastHit = -9; });
  }
  function begin(bpm, at) {           // `at`: where in the bar we are right now, in steps
    fresh(bpm); queue = order.slice(); start0 = { t: circle.t, at }; admit(); nextJoin = circle.t + 120 / bpm; run(); ui();
  }
  let start0 = { t: 0, at: 0 };
  function admit() {
    const i = queue.shift(), on = circle.playing(), at = on.length ? circle.order(on).at : start0.at + (circle.t - start0.t) * circle.meanF();
    circle.join(i, at, on.length ? circle.meanF() : circle.stepsPerSec(circle.setBpm0));
    say(queue.length ? `${nameOf(i)} joins in with ${PLAYERS[i].plays}.` : 'That’s all eight. You can stop now and they’ll carry on. Or speed up, and see who comes along.', queue.length ? 1.5 : 7);
  }
  function everyone(bpm = 100) {      // full band at once, for the experiments
    fresh(bpm); queue = []; PLAYERS.forEach((p, i) => circle.join(i, 0)); run();
  }
  function run() { clearInterval(timer); timer = setInterval(pump, 20); pump(); }
  function stop() { clearInterval(timer); timer = 0; circle = null; queue = []; taps = []; clearTimeout(solo); view.forEach(v => { v.soon = []; }); say('', 0); picked = -1; ui(); }
  function pump() {
    if (!circle || ctx.state !== 'running') return;
    const now = ctx.currentTime, to = now + (document.hidden ? 1.8 : .07);
    if (circle.t < now - .5) circle.t = now;       // came back from a long sleep
    while (circle.t < to) {
      if (queue.length && circle.t >= nextJoin) { admit(); nextJoin += 120 / circle.bpm(); }
      for (const h of circle.run(Math.min(to, queue.length ? Math.max(nextJoin, circle.t + .001) : to))) {
        const p = PLAYERS[h.i]; kit.hit(p.voice === 'hand' && h.v >= .9 ? 'slap' : p.voice, h.t + circle.delay(0, h.i + 1), h.v, h.i); view[h.i].soon.push(h);
      }
    }
  }

  // ---- your drum
  function strike(edge) {
    const wait = audio();
    const go = () => {
      const now = ctx.currentTime; kit.hit(edge ? 'edge' : 'mine', now, .95, 8); me.hit = now; me.edge = edge; scene.ring(now, -1, .9); $('hint').classList.add('gone'); heard(now);
    };
    if (wait) wait.then(go); else go();
  }
  function heard(now) {
    const t = now - late() - .012, last = taps[taps.length - 1]; taps.push(t); if (taps.length > 3) taps.shift();
    const gap = last ? t - last : 9;
    if (circle) {
      const before = taps.length > 2 ? taps[1] - taps[0] : 9, even = gap < 1.6 && Math.abs(Math.log(gap / before)) < .2;
      const r = circle.tap(t, even ? gap : 0, perBeat() === 4 ? [1, 2, 4, 8] : [1, 3, 6]);
      if (r && r.want && !queue.length && Math.abs(r.want / circle.bpm() - 1) > .06 && !coverAll) say(r.want > circle.bpm() ? 'You’re pushing. They’re coming with you.' : 'You’re holding back, and they’re waiting for you.', 2.5);
      return;
    }
    clearTimeout(solo);
    if (last && gap > .16 && gap < 1.7) { let b = gap; while (b < .34) b *= 2; while (b > 1.1) b /= 2; const pb = perBeat(); begin(60 / b, gap / b * pb); taps = [last, t]; }
    else { taps = [t]; say('One. Tap again to set the tempo, or wait and they’ll choose one.', 4); solo = setTimeout(() => { if (!circle) begin(100, (ctx.currentTime - t) * 100 / 60 * perBeat()); }, 1250); }
  }
  const drum = $('drum');
  drum.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); drum.focus({ preventScroll: true }); const b = drum.getBoundingClientRect(), r = Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2) / (b.width / 2); strike(r > .62); });
  // a touch only counts as permission to make sound when the finger lifts
  for (const ev of ['pointerup', 'touchend']) addEventListener(ev, () => { if (ctx && ctx.state !== 'running') ctx.resume(); });
  drum.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) { if (e.repeat && e.target === drum) e.preventDefault(); return; }
    const own = e.target === drum || e.target === document.body; if (!own) return;
    if (e.key === ' ' || (e.key === 'Enter' && e.target === drum)) { e.preventDefault(); strike(e.shiftKey); }
  });

  // ---- controls
  const sizeOf = v => 2 * Math.pow(25, v / 100), posOf = m => Math.log(m / 2) / Math.log(25) * 100;
  function setSize(m) { across = m; if (circle) circle.across = m; $('sizev').textContent = (m < 9.5 ? Math.round(m * 2) / 2 : Math.round(m)) + ' m'; $('size').value = posOf(m); $('size').setAttribute('aria-valuetext', $('sizev').textContent); place(); }
  function glide(m) { const from = across, t0 = performance.now(), id = ++ghost; (function f() { if (id !== ghost) return; const k = Math.min(1, (performance.now() - t0) / 1600), e = k * k * (3 - 2 * k); setSize(from * Math.pow(m / from, e)); if (k < 1) requestAnimationFrame(f); })(); }
  function setHears(h) { hears = h; if (circle) { circle.hears = h; circle.p.forEach(q => { q.notes = []; }); } ui(); }
  function setCover(on) { coverAll = on; if (circle) circle.p.forEach(q => { q.deaf = on; q.push = 0; }); ui(); }
  function setGroove(g) { groove = g; ownParts = null; if (circle) circle.setParts(partsFor(g), perBeat()); ui(); }
  $('size').addEventListener('input', e => { ghost++; setSize(sizeOf(+e.target.value)); noteTill = 0; });
  $('groove').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGroove(b.dataset.g); });
  $('hears').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setHears(b.dataset.h); noteTill = 0; } });
  $('cover').onclick = () => { setCover(!coverAll); noteTill = 0; };
  $('start').onclick = async () => { if (circle) return stop(); $('hint').classList.add('gone'); await audio(); if (!circle) begin(100, 0); };
  function ui() {
    document.querySelectorAll('#groove button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === groove));
    document.querySelectorAll('#hears button').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === hears));
    const all = circle ? circle.p.every(q => q.deaf) : coverAll; coverAll = all;
    $('cover').setAttribute('aria-pressed', all); $('cover').textContent = all ? 'Uncover everyone’s ears' : 'Cover everyone’s ears';
    $('start').textContent = circle ? '■ Stop' : 'Start without me'; $('start').classList.toggle('go', !circle); if (!circle) $('hint').classList.remove('gone');
    seats.forEach((b, i) => b.setAttribute('aria-pressed', picked === i)); card();
  }

  // ---- drummers as buttons, and the card for one of them
  const seats = PLAYERS.map((p, i) => { const b = document.createElement('button'); b.className = 'seat'; b.setAttribute('aria-label', `${p.name}, ${p.plays}`); b.onclick = () => { picked = picked === i ? -1 : i; ui(); if (picked >= 0 && innerWidth <= 860) $('who').scrollIntoView({ block: 'nearest', behavior: scene.calm ? 'auto' : 'smooth' }); }; $('ring').append(b); return b; });
  $('ring').append(drum);
  function layout() {
    scene.size(); const d = scene.d; seats.forEach((b, i) => { const o = scene.seat(i + 1, 9), z = Math.max(44, scene.R * .42 / d); b.style.cssText = `left:${(o.x - Math.cos(o.a) * scene.R * .05) / d}px;top:${(o.y - Math.sin(o.a) * scene.R * .05) / d}px;width:${z}px;height:${z}px`; });
    const o = scene.seat(0, 9), r = scene.R * .235 / d; drum.style.cssText = `left:${o.x / d}px;top:${o.y / d - scene.R * .01 / d}px;width:${2.1 * r}px;height:${2.1 * r}px`;
  }
  new ResizeObserver(layout).observe($('ring'));
  function card() {
    const w = $('who'); if (picked < 0) { w.innerHTML = '<p class="quiet">Tap a drummer to cover only their ears, send them for a rest, or change what they play.</p>'; return; }
    const p = PLAYERS[picked], q = circle && circle.p[picked], part = q ? q.part : (ownParts || partsFor(groove))[picked], n = part.length;
    w.innerHTML = `<h3><span class="chip" style="background:${p.shawl}"></span>${p.name}, ${p.plays}</h3><div class="dots" style="grid-template-columns:repeat(${n === 16 ? 8 : 6},1fr)">${part.map((v, k) => `<button data-k="${k}" aria-pressed="${v > 0}" aria-label="Step ${k + 1}" style="--s:${v ? 9 + 9 * v : 5}px;${v ? `--dot:${p.shawl}` : ''}"></button>`).join('')}</div>` +
      (q ? `<div class="seg"><button class="tog" id="ear" aria-pressed="${q.deaf}">${q.deaf ? 'Uncover ears' : 'Cover ears'}</button><button class="tog" id="rest" aria-pressed="${q.rest || !q.on}">${q.rest || !q.on ? 'Play again' : 'Take a rest'}</button></div>` +
        (q.deaf ? `<label class="lab" for="push" style="margin-top:10px"><span>Would rather go</span><b id="pushv"></b></label><input type="range" id="push" min="-15" max="15" step="1" value="${Math.round(q.push * 100)}">` : '') : '<p class="quiet">Start the circle to cover their ears.</p>');
    w.querySelector('.dots').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; ownParts = ownParts || partsFor(groove).map(a => a.slice()); const v = part[k] ? 0 : k % perBeat() ? .7 : .9; ownParts[picked][k] = v; if (q) q.part[k] = v; card(); w.querySelector(`[data-k="${k}"]`).focus(); };
    if (!q) return;
    $('ear').onclick = () => { q.deaf = !q.deaf; if (!q.deaf) q.push = 0; noteTill = 0; ui(); $('ear').focus(); };
    $('rest').onclick = () => { if (!q.on || q.rest) { queue = queue.filter(i => i !== picked); const o = circle.playing(); circle.join(picked, o.length ? circle.order(o).at : 0, o.length ? circle.meanF() : 0); } else q.rest = true; noteTill = 0; card(); $('rest').focus(); };
    if (q.deaf) { const f = () => { const v = Math.round(q.push * 100); $('pushv').textContent = v ? Math.abs(v) + '% ' + (v > 0 ? 'faster' : 'slower') : 'as they are'; }; f(); $('push').oninput = e => { q.push = e.target.value / 100; f(); }; }
  }

  // ---- experiments
  const scenes = {
    deaf() { setCover(true); }, open() { setCover(false); }, home() { glide(5); },
    leader() { deafOne(4, .12); }, shaker() { deafOne(0, .12); },
    far() { glide(40); }, close() { glide(2); },
    twist() { setHears('near'); circle.twist(1); }, scatter() { setHears('near'); circle.scatter(); }, all() { setHears('all'); }
  };
  function deafOne(i, push) { const q = circle.p[i]; q.deaf = true; q.push = push; picked = i; }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-scene]'); if (!b) return; const s = b.dataset.scene, soft = ['open', 'home', 'all'].includes(s);
    $('hint').classList.add('gone'); await audio(); ghost++;
    if (!circle || queue.length || circle.playing().length < 8 || (circle.apart() > 40 && !soft) || Math.abs(circle.bpm() - 100) > 12 && !soft) everyone(100);
    if (!soft) { circle.p.forEach(q => { q.deaf = false; q.push = 0; }); coverAll = false; picked = -1; if (s !== 'far' && s !== 'close') setSize(5); if (s !== 'twist' && s !== 'scatter') setHears('all'); }
    noteTill = 0; scenes[s](); ui(); layout();
    const r = $('stage').getBoundingClientRect(); if (r.top < -40 || r.top > innerHeight * .4) $('stage').scrollIntoView({ behavior: scene.calm ? 'auto' : 'smooth', block: 'start' });
  });

  // ---- what's going on, in words
  function say(text, secs) { note = text; noteTill = performance.now() + secs * 1000; if (text) put(text); }
  function put(text) { if ($('say').textContent !== text) $('say').textContent = text; }
  function status() {
    if (performance.now() < noteTill) return; if (!circle) return put('Turn your sound on. One tap is enough to start them. Tap twice and they take your tempo.');
    if (queue.length) return;
    const l = circle.playing(), ap = Math.round(circle.apart() / 5) * 5, deaf = l.filter(q => q.deaf), bpm = Math.round(circle.bpm());
    if (!l.length) return put('Everyone is resting. Tap a drummer to bring them back.');
    if (l.length === 1) return put(`${nameOf(l[0].i)} plays alone.`);
    const early = hist.length > 60 ? hist[hist.length - 41].bpm : null, drift = early ? circle.bpm() - early : 0, wd = circle.hears === 'near' ? circle.goingRound() : 0;
    if (deaf.length === l.length) return put(ap < 40 ? 'Nobody can hear anybody. So far, you’d hardly know.' : ap < 130 ? `Nobody can hear anybody. They’re about ${ap} ms apart, and each is sure of the beat.` : `Rain on a roof. About ${ap} ms apart, and still nobody has noticed.`);
    if (deaf.length === 1) { const q = deaf[0], nm = nameOf(q.i), want = circle.speed(q) * 60 / circle.perBeat; return put(ap < 20 && Math.abs(want / circle.bpm() - 1) < .02 ? `They all play at ${nm}’s tempo now, ${bpm} a minute. ${nm} has no idea.` : `${nm} can’t hear the others, and holds ${Math.round(want)} beats a minute whatever they do. The rest are ${ap > 60 ? 'being pulled two ways' : 'leaning that way'}.`); }
    if (deaf.length) return put(`${deaf.length} of them can’t hear. The others are trying to follow everyone at once.`);
    if (wd) return put('It’s going round. Each of them sits comfortably between their two neighbours, and nobody agrees where the bar begins.');
    if (ap > 45) return put(ap > 300 ? 'All over the place, and each of them trying to fit in with the ones they hear.' : `They’re about ${ap} ms apart, and finding each other.`);
    if (circle.hears === 'near') return put('Each hears only the two beside them, and that’s enough to stay together.');
    if (across > 8.5 || across < 3.2 || Math.abs(drift) > 1.5) return put(across > 8.5 ? `Sound takes ${Math.round(across / .343)} ms to cross the circle. Everyone waits for what they hear, so the tempo sinks: ${bpm} a minute.` : across < 3.2 ? `So close that sound hardly takes any time. Everyone aims a touch early, and nothing holds them back: ${bpm} a minute, creeping up.` : `Settling at ${bpm} a minute.`);
    put(`Together to within ${Math.max(1, Math.round(circle.apart()))} ms or so, and nobody is in charge. Try covering some ears.`);
  }

  // ---- charts of the last minute
  function strip(cv, key, lo, hi, unit) {
    const d = Math.min(2, devicePixelRatio || 1), r = cv.getBoundingClientRect(), w = Math.round(r.width * d), h = Math.round(r.height * d); if (!w) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(cv.previousElementSibling).color, acc = getComputedStyle(document.querySelector('.cap a, footer a')).color, x0 = 34 * d, y = v => h - 8 * d - (v - lo) / (hi - lo) * (h - 20 * d);
    g.font = `${12 * d}px Figtree,sans-serif`; g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = d;
    for (const v of [lo, hi]) { g.globalAlpha = .28; g.beginPath(); g.moveTo(x0, y(v)); g.lineTo(w, y(v)); g.stroke(); g.globalAlpha = 1; g.fillText(Math.round(v), 0, y(v) + 4 * d); }
    if (hist.length < 2) return; g.strokeStyle = acc; g.lineWidth = 2 * d; g.lineJoin = 'round'; g.beginPath(); const end = hist[hist.length - 1].t; hist.forEach((q, i) => { const x = w - 2 * d - (end - q.t) / 60 * (w - x0); g[i ? 'lineTo' : 'moveTo'](x, y(Math.max(lo, Math.min(hi, q[key])))); }); g.stroke();
  }
  function charts() {
    if (circle && circle.playing().length) {
      const t = circle.t, b = circle.bpm(), a = circle.apart(); hist.push({ t, bpm: b, apart: a }); while (hist.length && t - hist[0].t > 60) hist.shift();
      $('vBpm').textContent = Math.round(b) + ' a minute'; $('vApart').textContent = a < 1000 ? Math.round(a) + ' ms' : (a / 1000).toFixed(1) + ' s';
    } else if (!circle) { $('vBpm').textContent = $('vApart').textContent = '–'; hist.length = 0; }
    const v = hist.map(q => q.bpm), lo = Math.floor((Math.min(90, ...v) - 2) / 10) * 10, hi = Math.ceil((Math.max(110, ...v) + 2) / 10) * 10, top = [50, 100, 200, 400, 800, 1600].find(m => m >= Math.max(0, ...hist.map(q => q.apart))) || 1600;
    strip($('cBpm'), 'bpm', lo, hi); strip($('cApart'), 'apart', 0, top); status();
  }
  setInterval(() => { if (!document.hidden) charts(); }, 250);

  // ---- picture
  function frame() {
    requestAnimationFrame(frame); const b = $('ring').getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) { view.forEach(v => { v.soon = v.soon.slice(-4); }); return; }
    const now = ctx ? ctx.currentTime - late() : performance.now() / 1000, c = circle;
    view.forEach((v, i) => { while (v.soon.length && v.soon[0].t <= now) { const h = v.soon.shift(); v.hits++; v.lastHit = h.t; v.v = h.v; scene.ring(h.t, i, h.v); } });
    const p = PLAYERS.map((_, i) => { const q = c && c.p[i], v = view[i]; return { on: !!q && q.on, rest: !!q && q.rest, deaf: q ? q.deaf : coverAll, at: q ? q.at - (c.t - now) * c.speed(q) : 0, hits: v.hits, lastHit: v.lastHit, v: v.v, picked: picked === i }; });
    scene.draw({ now: ctx ? now : performance.now() / 1000, across, seats: 9, n: GROOVES[groove].n, perBeat: perBeat(), live: !!c, agree: c && c.playing().length ? Math.exp(-c.apart() / 70) * (.4 + .6 * c.playing().length / 8) : 0, me: { hit: me.hit, edge: me.edge }, p });
    if (picked >= 0 && c) { const k = mod(Math.floor(p[picked].at), c.n); if (k !== frame.k) { frame.k = k; document.querySelectorAll('.dots button').forEach((x, j) => x.classList.toggle('now', j === k)); } }
  }

  // ---- the chart in the text. Rows from check.js: metres across, mean delay in ms, this circle in bpm/s, the fitted line in bpm/s
  const ROWS = [[2, 4.1, .056, .051], [5, 10.3, -.001, -.004], [10, 20.7, -.092, -.096], [15, 31, -.179, -.189], [20, 41.3, -.261, -.281], [30, 62, -.415, -.465]];
  function plot() {
    const narrow = $('chart').clientWidth < 520, W = narrow ? 340 : 640, H = 300, x0 = narrow ? 34 : 58, x1 = W - 16, y0 = 34, y1 = H - 52, X = d => x0 + d / 70 * (x1 - x0), Y = v => y0 + (1 - v) / 7 * (y1 - y0), n = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), line = d => (0.08776 - 0.008915 * d) * 10;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Change of tempo against the delay between players. Below about 10 milliseconds the tempo rises, above it the tempo falls, by nearly 5 beats a minute every ten seconds at 62 milliseconds."><text x="0" y="16" class="k">Beats a minute gained or lost in ten seconds</text>`;
    for (const v of [1, 0, -2, -4, -6]) s += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? 'var(--line)' : 'var(--mute)'}"/><text x="${x0 - 10}" y="${Y(v) + 5}" text-anchor="end">${n(v)}</text>`;
    for (const d of (narrow ? [0, 20, 40, 60] : [0, 10, 20, 30, 40, 50, 60, 70])) s += `<text x="${X(d)}" y="${y1 + 20}" text-anchor="middle">${d}</text>`;
    s += `<text x="${x1}" y="${H - 8}" text-anchor="end">${narrow ? 'ms from one player to another' : 'milliseconds for sound to get from one player to another'}</text><line x1="${X(0)}" y1="${Y(line(0))}" x2="${X(66)}" y2="${Y(line(66))}" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 5"/><text x="${X(narrow ? 34 : 43)}" y="${Y(line(narrow ? 34 : 43)) - 14}">pairs clapping, fitted</text>`;
    ROWS.forEach((r, i) => { s += `<circle cx="${X(r[1])}" cy="${Y(r[2] * 10)}" r="6" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/><text class="k" x="${X(r[1]) + (i % 5 ? -11 : 9)}" y="${Y(r[2] * 10) + (i % 5 ? 18 : -9)}" text-anchor="${i % 5 ? 'end' : 'start'}">${r[0]} m</text><circle data-i="${i}" cx="${X(r[1])}" cy="${Y(r[2] * 10)}" r="22" fill="transparent" tabindex="0" aria-label="${r[0]} metres across: ${n(+(r[2] * 10).toFixed(1))} beats a minute in ten seconds"/>`; });
    $('chart').innerHTML = s + '</svg><div class="tip"></div>';
    $('table').innerHTML = '<tr><th>Circle across</th><th>Mean delay</th><th>This circle</th><th>Clapping pairs, line</th></tr>' + ROWS.map(r => `<tr><td>${r[0]} m</td><td>${r[1]} ms</td><td>${n(+(r[2] * 10).toFixed(1))}</td><td>${n(+(r[3] * 10).toFixed(1))}</td></tr>`).join('');
    if (plot.done) return; plot.done = true; const show = e => { const tip = $('chart').lastChild; const c = e.target.closest('[data-i]'); if (!c) { tip.classList.remove('on'); return; } const r = ROWS[+c.dataset.i], b = $('chart').getBoundingClientRect(), m = c.getBoundingClientRect(); tip.innerHTML = `${r[0]} m across, ${Math.round(r[1])} ms<br>${n(+(r[2] * 10).toFixed(1))} in ten seconds`; tip.classList.add('on'); const half = tip.offsetWidth / 2; tip.style.left = Math.max(half, Math.min(b.width - half, m.x + m.width / 2 - b.x)) + 'px'; tip.style.top = m.y + m.height / 2 - b.y + 'px'; };
    for (const ev of ['pointerover', 'focusin', 'click']) $('chart').addEventListener(ev, show); for (const ev of ['pointerleave', 'focusout']) $('chart').addEventListener(ev, () => $('chart').lastChild.classList.remove('on'));
  }
  plot(); let wide = $('chart').clientWidth < 520; addEventListener('resize', () => { const n = $('chart').clientWidth < 520; if (n !== wide) { wide = n; plot(); } });
  setSize(5); layout(); ui(); charts(); requestAnimationFrame(frame);
  window.allEars = { get circle() { return circle; }, scene, strike, everyone, get ctx() { return ctx; }, get kit() { return kit; } };   // for tests
})();
