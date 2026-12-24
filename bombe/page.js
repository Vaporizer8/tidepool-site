// Every wire lit: the page. The machine, bombe and reader are in enigma.js; this file draws them.
(function () {
  'use strict';
  const E = window.Enigma;
  const $ = (id) => document.getElementById(id);
  const A = E.A;
  const root = document.documentElement;

  // ---------- colours ----------
  const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
  const col = {};
  function css(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
  function readColours() { for (const k of ['ink', 'mute', 'line', 'card', 'bg', 'acc', 'blue', 'ok', 'bad', 'lamp', 'lampoff', 'metal', 'okbg']) col[k] = css('--' + k); }
  readColours();
  const redrawAll = () => { readColours(); drawPath(); drawMenu(); drawBombe(); };
  $('theme').onclick = () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = root.dataset.theme || (dark ? 'dark' : 'light');
    root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    redrawAll();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawAll);
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

  // seeded random numbers, so a message can be reproduced from the hash
  let seed = (Math.random() * 2 ** 31) | 0;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

  // =====================================================================
  // 1. The Enigma you can type on
  // =====================================================================
  const M = { order: ['I', 'II', 'III'], rings: [0, 0, 0], pos: [0, 0, 0], start: [0, 0, 0], plugs: '', tapeIn: '', tapeOut: '', last: null };
  const LAYOUT = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];
  function buildKeys(el, cls) {
    el.innerHTML = LAYOUT.map(r => `<div>${[...r].map(c => `<span data-k="${c}" ${cls ? `role="button" tabindex="-1" aria-label="${c}"` : ''}>${c}</span>`).join('')}</div>`).join('');
  }
  buildKeys($('lamps')); buildKeys($('board'), true);
  const selHTML = (opts, v) => opts.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('');
  function buildSettings() {
    $('rotorSel').innerHTML = [0, 1, 2].map(i => `<select data-i="${i}" aria-label="Rotor ${['left', 'middle', 'right'][i]}">${selHTML(E.NAMES, M.order[i])}</select>`).join('');
    $('ringSel').innerHTML = [0, 1, 2].map(i => `<select data-i="${i}" aria-label="Ring ${['left', 'middle', 'right'][i]}">${[...A].map((c, k) => `<option value="${k}"${k === M.rings[i] ? ' selected' : ''}>${c} (${String(k + 1).padStart(2, '0')})</option>`).join('')}</select>`).join('');
    $('posSel').innerHTML = [0, 1, 2].map(i => `<div class="win"><button data-i="${i}" data-d="1" aria-label="Turn the ${['left', 'middle', 'right'][i]} rotor up">▲</button><b id="w${i}">${A[M.pos[i]]}</b><button data-i="${i}" data-d="-1" aria-label="Turn the ${['left', 'middle', 'right'][i]} rotor down">▼</button></div>`).join('');
  }
  buildSettings();
  $('rotorSel').onchange = (e) => {
    const i = +e.target.dataset.i, v = e.target.value; const j = M.order.indexOf(v);
    if (j >= 0 && j !== i) M.order[j] = M.order[i];
    M.order[i] = v; buildSettings(); clearTape();
  };
  $('ringSel').onchange = (e) => { M.rings[+e.target.dataset.i] = +e.target.value; clearTape(); };
  $('posSel').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i; M.pos[i] = E.mod(M.pos[i] + +b.dataset.d); M.start = M.pos.slice(); updWindows(); clearTape();
  };
  function cleanPlugs(s) {
    const used = new Set(), out = [];
    const letters = s.toUpperCase().replace(/[^A-Z]/g, '');
    for (let i = 0; i + 1 < letters.length; i += 2) {
      const a = letters[i], b = letters[i + 1];
      if (a === b || used.has(a) || used.has(b)) continue;
      used.add(a); used.add(b); out.push(a + b);
    }
    return out;
  }
  $('plugIn').oninput = () => { M.plugs = cleanPlugs($('plugIn').value).join(' '); clearTape(); };
  function updWindows() { for (let i = 0; i < 3; i++) $('w' + i).textContent = A[M.pos[i]]; }
  function clearTape() { M.tapeIn = ''; M.tapeOut = ''; M.last = null; showTape(); drawPath(); lightLamp(-1); }
  function showTape() {
    if (!M.tapeIn) { $('tape').innerHTML = '<i>Type here, or on your keyboard.</i>'; return; }
    const g = (s) => s.replace(/(.{5})/g, '$1 ').trim();
    $('tape').innerHTML = `${g(M.tapeIn)}<br><b>${g(M.tapeOut)}</b>`;
  }
  function lightLamp(c) {
    for (const s of $('lamps').querySelectorAll('span')) s.classList.toggle('on', s.dataset.k === A[c]);
  }
  function press(ch) {
    const c = ch.charCodeAt(0) - 65; if (c < 0 || c > 25) return;
    M.pos = E.step(M.order, M.pos); updWindows();
    const pm = E.plugMap(M.plugs);
    // record the path for the drawing
    const kk = M.pos.map((p, i) => E.mod(p - M.rings[i]));
    const p0 = pm[c];
    const fw = (name, k, x) => E.mod(E.toN(E.ROTORS[name].w)[E.mod(x + k)] - k);
    const bw = (name, k, x) => { const w = E.toN(E.ROTORS[name].w); const j = w.indexOf(E.mod(x + k)); return E.mod(j - k); };
    const r1 = fw(M.order[2], kk[2], p0), m1 = fw(M.order[1], kk[1], r1), l1 = fw(M.order[0], kk[0], m1);
    const rf = E.toN(E.REFLECTOR_B)[l1];
    const l2 = bw(M.order[0], kk[0], rf), m2 = bw(M.order[1], kk[1], l2), r2 = bw(M.order[2], kk[2], m2);
    const out = pm[r2];
    M.last = { inp: [c, p0, r1, m1, l1], back: [rf, l2, m2, r2, out] };
    M.tapeIn += ch; M.tapeOut += A[out];
    lightLamp(out); showTape(); drawPath();
    return A[out];
  }
  $('board').addEventListener('pointerdown', (e) => {
    const s = e.target.closest('span'); if (!s) return; e.preventDefault(); press(s.dataset.k);
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    // only type when the machine is on screen
    const r = $('path').getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const k = e.key.toUpperCase(); if (k.length === 1 && k >= 'A' && k <= 'Z') {
      e.preventDefault(); press(k);
      const s = $('board').querySelector(`[data-k="${k}"]`); s.classList.add('press'); setTimeout(() => s.classList.remove('press'), 120);
    }
  });
  $('reset').onclick = () => { M.pos = M.start.slice(); updWindows(); clearTape(); };
  $('vector').onclick = () => {
    M.order = ['I', 'II', 'III']; M.rings = [0, 0, 0]; M.pos = [0, 0, 0]; M.start = [0, 0, 0]; M.plugs = ''; $('plugIn').value = '';
    buildSettings(); clearTape();
    for (const ch of 'AAAAA') press(ch);
    $('vmsg').innerHTML = `Rotors I II III, rings AAA, start AAA, no plugs: AAAAA → <b class="mono">${M.tapeOut}</b>${M.tapeOut === 'BDZGO' ? ' ✓' : ' ✗'}`;
  };

  // On a phone a wide chart would shrink until its lettering can't be read, so it gets its own, narrower drawing size there.
  const fit = (c, W, H, w, h) => {
    const small = c.clientWidth > 0 && c.clientWidth < 520, s = small ? 2.5 : 1, a = small ? w : W, b = small ? h : H;
    if (c.width !== a * s || c.height !== b * s) { c.width = a * s; c.height = b * s; c.style.aspectRatio = a + ' / ' + b; }
    const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
    return [g, a, b, small];
  };
  const pathCv = $('path');
  function drawPath() {
    const [px, W, H, sm] = fit(pathCv, 960, 440, 360, 410); px.clearRect(0, 0, W, H);
    const bw = sm ? 42 : 100, bh = bw / 2, rw = sm ? 14 : 30, lead = sm ? 14 : 30, fs = sm ? 11 : 15; // box, half box, half reflector, lead-in wire
    const top = 58, dy = (H - top - 14) / 26;
    const cols = sm ? [
      { x: 36, name: 'plugs' }, { x: 104, name: 'right ' + M.order[2] }, { x: 172, name: 'mid ' + M.order[1] },
      { x: 240, name: 'left ' + M.order[0] }, { x: 328, name: 'refl. B' }] : [
      { x: 120, name: 'plugboard' }, { x: 290, name: 'right · ' + M.order[2] }, { x: 460, name: 'middle · ' + M.order[1] },
      { x: 630, name: 'left · ' + M.order[0] }, { x: 870, name: 'reflector B' }];
    const yy = (k) => top + (k + 0.5) * dy;
    px.font = `600 ${fs}px "Work Sans", sans-serif`; px.textAlign = 'center'; px.fillStyle = col.mute;
    cols.forEach(c => px.fillText(c.name, c.x + (c.name.startsWith('refl') ? 0 : bh), 22));
    // contact columns: each box is 'in' on the left side, 'out' on the right, entry plate between boxes
    px.font = `400 11px ${MONO}`;
    for (let i = 0; i < 4; i++) {
      const x = cols[i].x;
      px.fillStyle = col.bg; px.strokeStyle = col.line; px.lineWidth = 1;
      px.beginPath(); px.roundRect(x, top - 4, bw, 26 * dy + 8, 8); px.fill(); px.stroke();
    }
    px.beginPath(); px.roundRect(cols[4].x - rw, top - 4, 2 * rw, 26 * dy + 8, 8); px.fillStyle = col.bg; px.fill(); px.stroke();
    px.fillStyle = col.mute; px.textAlign = 'right';
    for (let k = 0; k < 26; k++) px.fillText(A[k], cols[0].x - 8, yy(k) + 4);
    px.textAlign = 'left';
    for (let k = 0; k < 26; k++) { for (let i = 0; i < 4; i++) { px.fillStyle = col.line; px.fillRect(cols[i].x - 2, yy(k) - 1, 4, 2); px.fillRect(cols[i].x + bw - 2, yy(k) - 1, 4, 2); } }
    // rotor windows
    px.font = `600 14px ${MONO}`; px.textAlign = 'center';
    for (let i = 1; i <= 3; i++) { px.fillStyle = col.ink; px.fillText((sm ? '' : 'window ') + A[M.pos[3 - i]], cols[i].x + bh, 41); }
    if (!M.last) {
      px.fillStyle = col.mute; px.font = `400 15px "Work Sans", sans-serif`; px.fillText('Press a key to see its path.', W / 2, top + 13 * dy);
      return;
    }
    const { inp, back } = M.last;
    const line = (pts, colr, off) => {
      px.strokeStyle = colr; px.lineWidth = 3; px.lineJoin = 'round'; px.beginPath();
      pts.forEach(([x, y], i) => i ? px.lineTo(x, y + off) : px.moveTo(x, y + off)); px.stroke();
      pts.forEach(([x, y]) => { px.fillStyle = colr; px.beginPath(); px.arc(x, y + off, 3.5, 0, 7); px.fill(); });
    };
    // forward: key at left edge -> plugboard -> right rotor -> middle -> left -> reflector
    const xs = [cols[0].x, cols[1].x, cols[2].x, cols[3].x, cols[4].x];
    const f = [[xs[0] - lead, yy(inp[0])], [xs[0], yy(inp[0])], [xs[0] + bw, yy(inp[1])], [xs[1], yy(inp[1])], [xs[1] + bw, yy(inp[2])], [xs[2], yy(inp[2])], [xs[2] + bw, yy(inp[3])], [xs[3], yy(inp[3])], [xs[3] + bw, yy(inp[4])], [xs[4] - rw, yy(inp[4])], [xs[4], yy(inp[4])], [xs[4], yy(back[0])]];
    const b = [[xs[4], yy(back[0])], [xs[4] - rw, yy(back[0])], [xs[3] + bw, yy(back[0])], [xs[3], yy(back[1])], [xs[2] + bw, yy(back[1])], [xs[2], yy(back[2])], [xs[1] + bw, yy(back[2])], [xs[1], yy(back[3])], [xs[0] + bw, yy(back[3])], [xs[0], yy(back[4])], [xs[0] - lead, yy(back[4])]];
    line(f, col.acc, -1.5); line(b, col.blue, 1.5);
    px.font = `600 15px ${MONO}`; px.textAlign = 'right';
    px.fillStyle = col.acc; px.fillText(sm ? A[inp[0]] : 'key ' + A[inp[0]], xs[0] - lead - 4, yy(inp[0]) + 5);
    px.fillStyle = col.blue; px.fillText(sm ? A[back[4]] : 'lamp ' + A[back[4]], xs[0] - lead - 4, yy(back[4]) + 5);
  }
  drawPath();
  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; drawPath(); if (I.cipher) { buildMenuLayout(); drawMenu(); drawBombe(); } });

  // =====================================================================
  // 2. Intercept and crib
  // =====================================================================
  const MESSAGES = [
    ['ANXFLOTTENCHEFXWETTERVORHERSAGEXBISKAYAXWINDXNORDWESTXSTAERKEXFUENFXSEEGANGXVIERXREGENSCHAUERXSICHTXZEHNXSEEMEILENX',
      'To the fleet commander: weather forecast Biscay. Wind northwest, force five. Sea state four. Rain showers. Visibility ten sea miles.'],
    ['WETTERVORHERSAGEXDEUTSCHEXBUCHTXWINDXSUEDWESTXSTAERKEXSECHSXABNEHMENDXSEEGANGXDREIXDIESIGXSICHTXVIERXSEEMEILENXLUFTDRUCKXSTEIGENDX',
      'Weather forecast German Bight: wind southwest, force six, easing. Sea state three. Hazy, visibility four sea miles. Air pressure rising.'],
    ['VONXFUNKSTELLEXNORDXWETTERVORHERSAGEXFUERXMORGENXFRUEHXNEBELXIMXKANALXSPAETERXAUFKLARENDXWINDXOSTXSTAERKEXZWEIXLUFTXACHTXGRADX',
      'From radio station North: weather forecast for tomorrow. Early fog in the Channel, clearing later. Wind east, force two. Air eight degrees.'],
    ['DRINGENDXWETTERVORHERSAGEXNORDSEEXSTURMWARNUNGXWINDXWESTXSTAERKEXNEUNXSCHWERERXSEEGANGXHAGELSCHAUERXSICHTXSCHLECHTXENDEX',
      'Urgent: weather forecast North Sea, storm warning. Wind west, force nine. Heavy seas. Hail showers. Visibility poor. End.'],
    ['ANXALLEXWETTERVORHERSAGEXNORWEGISCHEXKUESTEXSCHNEEFALLXWINDXNORDXSTAERKEXSIEBENXVEREISUNGSGEFAHRXSICHTXUNTERXEINERXSEEMEILEX',
      'To all: weather forecast Norwegian coast. Snowfall. Wind north, force seven. Danger of icing. Visibility under one sea mile.'],
    ['VONXGRUPPEXWESTXWETTERVORHERSAGEXZWOELFXUHRXBEWOELKTXEINZELNEXSCHAUERXWINDXSUEDXSTAERKEXDREIXSPAETERXDREHENDXAUFXWESTXSEEGANGXZWEIX',
      'From group West: weather forecast twelve o\'clock. Cloudy, scattered showers. Wind south, force three, later veering west. Sea state two.'],
  ];
  const I = { plain: '', en: '', key: null, cipher: '', states: [], crib: 'WETTERVORHERSAGE', trueAt: -1, at: 0 };
  function randomKey() {
    const order = E.ORDERS[Math.floor(rnd() * 60)];
    const rings = [0, 0, 0].map(() => Math.floor(rnd() * 26));
    const pos = [0, 0, 0].map(() => Math.floor(rnd() * 26));
    const L = [...Array(26).keys()];
    for (let i = 25; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    const plugs = []; for (let i = 0; i < 10; i++) plugs.push(A[L[2 * i]] + A[L[2 * i + 1]]);
    plugs.sort();
    return { order: order.slice(), rings, pos, plugs };
  }
  function middleMovesInCrib(states, at, len, pos) {
    const before = at > 0 ? states[at - 1] : pos; const last = states[at + len - 1];
    if (!last) return false;
    return last[1] !== before[1] || last[0] !== before[0];
  }
  let lastMsg = -1;
  function newIntercept(plainText, en) {
    stopRun();
    if (!plainText) {
      let k; do { k = Math.floor(rnd() * MESSAGES.length); } while (k === lastMsg); lastMsg = k;
      [plainText, en] = MESSAGES[k];
    }
    const crib = I.crib;
    const at = plainText.indexOf(crib);
    let key, c, tries = 0;
    do {
      key = randomKey(); c = E.crypt(key, plainText); tries++;
    } while (!$('unlucky').checked && at >= 0 && middleMovesInCrib(c.states, at, crib.length, key.pos) && tries < 200);
    Object.assign(I, { plain: plainText, en: en || '', key, cipher: c.text, states: c.states, trueAt: at, unluckyHit: at >= 0 && middleMovesInCrib(c.states, at, crib.length, key.pos) });
    I.at = 0;
    resetBombe();
    buildStrip(); setCrib(0, true);
  }
  function normalise(s) {
    return s.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS')
      .replace(/[^A-Z\s]/g, ' ').trim().replace(/\s+/g, 'X').replace(/[^A-Z]/g, '');
  }
  $('intercept').onclick = () => newIntercept();
  $('useOwn').onclick = () => {
    const p = normalise($('own').value); if (p.length < 4) return;
    newIntercept(p.slice(0, 400), '(your own message)');
    $('strip').scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  $('cribIn').addEventListener('change', () => {
    const v = normalise($('cribIn').value).slice(0, 26);
    if (v.length < 3) { $('cribIn').value = I.crib; return; }
    I.crib = v; $('cribIn').value = v;
    I.trueAt = I.plain.indexOf(v);
    I.unluckyHit = I.trueAt >= 0 && middleMovesInCrib(I.states, I.trueAt, v.length, I.key.pos);
    resetBombe(); buildStrip(); setCrib(Math.min(I.at, I.cipher.length - v.length), true);
  });

  function buildStrip() {
    const n = I.cipher.length;
    $('strip').innerHTML =
      `<div class="r ix">${[...I.cipher].map((_, i) => `<span>${i % 5 === 0 ? i + 1 : ''}</span>`).join('')}</div>` +
      `<div class="r ct">${[...I.cipher].map(ch => `<span>${ch}</span>`).join('')}</div>` +
      `<div class="r cb" id="cb">${[...I.crib].map(ch => `<span>${ch}</span>`).join('')}</div>`;
    $('cribPos').max = Math.max(0, n - I.crib.length);
    const cb = $('cb');
    let drag = null;
    cb.addEventListener('pointerdown', (e) => {
      cb.setPointerCapture(e.pointerId); cb.classList.add('drag');
      const cell = cb.firstChild.getBoundingClientRect().width;
      drag = { x: e.clientX, at: I.at, cell };
    });
    cb.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const d = Math.round((e.clientX - drag.x) / drag.cell);
      setCrib(drag.at + d);
    });
    const end = () => { drag = null; cb.classList.remove('drag'); };
    cb.addEventListener('pointerup', end); cb.addEventListener('pointercancel', end);
  }
  function fits(at) { return E.crashes(I.cipher, I.crib, at).length === 0; }
  function setCrib(at, force) {
    const max = I.cipher.length - I.crib.length;
    at = Math.max(0, Math.min(max, at));
    if (at === I.at && !force) return;
    I.at = at; $('cribPos').value = at;
    const cb = $('cb'); const cell = cb.firstChild.getBoundingClientRect().width;
    cb.style.left = (at * cell) + 'px';
    const ct = $('strip').querySelector('.ct').children;
    for (const s of ct) s.classList.remove('x');
    for (const s of cb.children) s.classList.remove('x');
    const cr = E.crashes(I.cipher, I.crib, at);
    for (const i of cr) { cb.children[i].classList.add('x'); ct[at + i].classList.add('x'); }
    let nfit = 0; for (let k = 0; k <= max; k++) if (fits(k)) nfit++;
    const v = $('verdict');
    if (cr.length) { v.className = 'verdict bad'; v.textContent = `Can't be here: ${cr.length === 1 ? 'one letter' : cr.length + ' letters'} would encrypt to ${cr.length === 1 ? 'itself' : 'themselves'}. (The crib fits at ${nfit} of ${max + 1} places.)`; }
    else { v.className = 'verdict ok'; v.textContent = `No crash at position ${at + 1}. It could be here. (The crib fits at ${nfit} of ${max + 1} places.)`; }
    // keep the crib in view
    const wrap = $('stripwrap'); const left = at * cell, right = (at + I.crib.length) * cell;
    if (left < wrap.scrollLeft || right > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = Math.max(0, left - 40);
    buildMenu();
  }
  $('cribPos').oninput = () => setCrib(+$('cribPos').value);
  $('strip').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { setCrib(I.at - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { setCrib(I.at + 1); e.preventDefault(); }
  });
  $('nextFit').onclick = () => { for (let k = I.at + 1; k <= I.cipher.length - I.crib.length; k++) if (fits(k)) return setCrib(k); };
  $('prevFit').onclick = () => { for (let k = I.at - 1; k >= 0; k--) if (fits(k)) return setCrib(k); };
  $('unlucky').onchange = () => newIntercept(I.plain, I.en);
  addEventListener('resize', () => { if (I.cipher) setCrib(I.at, true); });

  // =====================================================================
  // 3. The menu
  // =====================================================================
  let MN = null;
  function bridges(mn) {
    // edges that lie on a loop: an edge is on a loop if removing it keeps its ends connected
    const onLoop = new Set();
    mn.edges.forEach((e, k) => {
      if (e.a === e.b) { onLoop.add(k); return; }
      const adj = {}; mn.edges.forEach((f, j) => { if (j === k) return; (adj[f.a] = adj[f.a] || []).push(f.b); (adj[f.b] = adj[f.b] || []).push(f.a); });
      const seen = new Set([e.a]); const st = [e.a];
      while (st.length) { const x = st.pop(); for (const y of adj[x] || []) if (!seen.has(y)) { seen.add(y); st.push(y); } }
      if (seen.has(e.b)) onLoop.add(k);
    });
    return onLoop;
  }
  let layout = null, menuW = 960, menuH = 520;
  function buildMenuLayout() {
    const small = $('menuSvg').clientWidth < 520;
    [menuW, menuH] = small ? [400, 480] : [960, 520];
    const push = small ? 3600 : 9000, len = small ? 62 : 95;
    $('menuSvg').setAttribute('viewBox', `0 0 ${menuW} ${menuH}`);
    // force layout, seeded by letter so it is stable
    const nodes = MN.letters.map((L, i) => ({ L, x: menuW * (0.5 + 0.31 * Math.cos(i * 2.4 + L)), y: menuH * (0.5 + 0.38 * Math.sin(i * 2.4 + L)), vx: 0, vy: 0 }));
    const byL = {}; nodes.forEach(n => byL[n.L] = n);
    for (let it = 0; it < 600; it++) {
      const t = 1 - it / 600;
      for (const a of nodes) for (const b of nodes) {
        if (a === b) continue; let dx = a.x - b.x, dy = a.y - b.y; let d2 = dx * dx + dy * dy + 0.01;
        const f = push / d2; a.vx += dx * f / Math.sqrt(d2); a.vy += dy * f / Math.sqrt(d2);
      }
      for (const e of MN.edges) {
        if (e.a === e.b) continue; const a = byL[e.a], b = byL[e.b];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) + 0.01, f = (d - len) * 0.04;
        a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
      }
      for (const n of nodes) {
        n.vx += (menuW / 2 - n.x) * 0.004; n.vy += (menuH / 2 - 10 - n.y) * 0.006;
        n.x += Math.max(-20, Math.min(20, n.vx)) * t; n.y += Math.max(-20, Math.min(20, n.vy)) * t; n.vx *= 0.5; n.vy *= 0.5;
        n.x = Math.max(30, Math.min(menuW - 30, n.x)); n.y = Math.max(30, Math.min(menuH - (small ? 60 : 30), n.y));
      }
    }
    layout = byL;
  }
  function buildMenu() {
    MN = E.menu(I.cipher, I.crib, I.at);
    MN.onLoop = bridges(MN);
    buildMenuLayout();
    drawMenu();
    const main = MN.mainEdges.length;
    $('menuBig').textContent = `${MN.loops} loop${MN.loops === 1 ? '' : 's'}`;
    // a quick forecast: test 2,000 random positions of a few rotor orders and scale up
    let hits = 0, tried = 0;
    for (const oi of [0, 17, 41]) {
      const b = E.Bombe(E.ORDERS[oi], MN);
      for (let k = 0; k < 700; k++) { const p = (k * 7919 + oi * 104729) % 17576; tried++; if (b.test(Math.floor(p / 676), Math.floor(p / 26) % 26, p % 26)) hits++; }
    }
    const per = Math.round(hits / tried * 17576);
    const advice = per === 0 ? 'A test run on 2,100 positions found no stops at all: expect very few per rotor order.'
      : `A test run on 2,100 positions suggests about ${per.toLocaleString('en-GB')} false stop${per === 1 ? '' : 's'} per rotor order.`;
    $('menuMsg').innerHTML = `${MN.edges.length} links between ${MN.letters.length} letters. The biggest connected piece has ${main} links, and the bombe uses only that piece.<br>${advice}`;
    $('menuTest').innerHTML = `<b class="mono">${A[MN.test]}</b>, the best connected letter (${MN.deg[MN.test]} links). The bombe guesses what ${A[MN.test]} is plugged to.`;
    resetBombe();
  }
  function drawMenu() {
    if (!MN || !layout) return;
    const svg = $('menuSvg'); const main = new Set(MN.inMain);
    let h = '';
    // parallel edges: offset them
    const seen = {};
    MN.edges.forEach((e, k) => {
      const a = layout[e.a], b = layout[e.b];
      const key = Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b); const n = seen[key] = (seen[key] || 0) + 1;
      const loop = MN.onLoop.has(k), inMain = main.has(e.a);
      const colr = !inMain ? col.line : loop ? col.acc : col.mute;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const off = (n - 1) * 26 * (n % 2 ? 1 : -1);
      const mx = (a.x + b.x) / 2 - dy / d * off, my = (a.y + b.y) / 2 + dx / d * off;
      h += `<path d="M${a.x},${a.y} Q${2 * mx - (a.x + b.x) / 2},${2 * my - (a.y + b.y) / 2} ${b.x},${b.y}" fill="none" stroke="${colr}" stroke-width="${loop ? 3 : 2}"/>`;
      h += `<rect x="${mx - 11}" y="${my - 9}" width="22" height="17" rx="4" fill="${col.card}" stroke="${colr}"/><text class="el" x="${mx}" y="${my + 4}" text-anchor="middle" fill="${inMain ? col.ink : col.mute}">${e.i + 1}</text>`;
    });
    for (const L of MN.letters) {
      const n = layout[L], inMain = main.has(L), t = L === MN.test;
      h += `<circle cx="${n.x}" cy="${n.y}" r="17" fill="${t ? col.lamp : col.bg}" stroke="${inMain ? col.ink : col.line}" stroke-width="${t ? 3 : 1.5}"/>`;
      if (t) h += `<circle cx="${n.x}" cy="${n.y}" r="22" fill="none" stroke="${col.ink}" stroke-width="1.5"/>`;
      h += `<text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="${t ? '#1e1b16' : inMain ? col.ink : col.mute}">${A[L]}</text>`;
    }
    const key = menuW < 500 ? ['orange: links on a loop · yellow: the test letter', 'numbers: place in the crib · grey: ignored by the bombe'] : ['orange: links on a loop · numbers: place in the crib · yellow: the test letter · grey: pieces the bombe ignores'];
    key.forEach((t, k) => h += `<text class="el" x="10" y="${menuH - 10 - 18 * (key.length - 1 - k)}" fill="${col.mute}">${t}</text>`);
    svg.innerHTML = h;
  }

  // =====================================================================
  // 4. The bombe
  // =====================================================================
  const orderSel = $('orderSel');
  orderSel.innerHTML = E.ORDERS.map((o, k) => `<option value="${k}">${o.join(' – ')}</option>`).join('');
  const R = { bombe: null, orderIdx: 0, idx: 0, running: false, all: false, stops: [], tested: 0, t0: 0, cur: null, trace: null, anim: 0, raf: 0, done: new Set() };
  function resetBombe() {
    stopRun();
    R.bombe = null; R.idx = 0; R.stops = []; R.tested = 0; R.cur = null; R.trace = null; R.done = new Set(); R.ordersDone = 0;
    readState.stop = null;
    renderStops(); drawBombe(); showProg();
    $('runMsg').textContent = '';
    $('reads').innerHTML = ''; $('plugArea').hidden = true;
  }
  function ensureBombe() {
    const k = +orderSel.value;
    if (!R.bombe || R.orderIdx !== k) { R.bombe = E.Bombe(E.ORDERS[k], MN); R.orderIdx = k; R.idx = 0; }
    return R.bombe;
  }
  orderSel.onchange = () => { stopRun(); R.bombe = null; R.idx = 0; R.cur = null; R.trace = null; drawBombe(); showProg(); };
  const posOf = (i) => [Math.floor(i / 676), Math.floor(i / 26) % 26, i % 26];
  function addStop(order, orderIdx, s) {
    const b = E.Bombe(order, MN);
    const d = b.deduce(...s.pos);
    // the paper check: each surviving guess, pushed through every link of the crib
    const ok = [];
    let why = d.some(x => x.ok) ? 'links' : 'twice';
    for (const x of d) if (x.ok) { const pa = b.check(...s.pos, x.pairs); if (pa) ok.push({ hyp: x.hyp, pa }); }
    const st = { n: R.stops.length + 1, order, orderIdx, pos: s.pos, count: s.count, ok, why, read: null };
    R.stops.push(st);
    return st;
  }
  function testOne(trace) {
    const b = ensureBombe();
    if (R.idx >= 17576) return null;
    const p = posOf(R.idx++); R.tested++;
    const s = b.test(...p);
    R.cur = { pos: p, order: E.ORDERS[R.orderIdx], stop: s };
    let st = null;
    if (s) st = addStop(E.ORDERS[R.orderIdx], R.orderIdx, s);
    if (trace) R.trace = b.trace(...p, 0); else R.trace = null;
    return st;
  }
  function showProg() {
    const o = E.ORDERS[+orderSel.value].join('–');
    const posTxt = R.cur ? R.cur.pos.map(v => A[v]).join('') : '–';
    $('prog').innerHTML = `${o} · drums at ${posTxt}<br>${R.tested.toLocaleString('en-GB')} positions tested<br>${R.stops.length.toLocaleString('en-GB')} stop${R.stops.length === 1 ? '' : 's'}` + (R.all ? `<br>order ${R.ordersDone + 1} of 60` : '');
  }
  $('stepBtn').onclick = () => {
    stopRun();
    if (!R.bombe || R.orderIdx !== +orderSel.value || R.idx >= 17576) { ensureBombe(); if (R.idx >= 17576) R.idx = 0; }
    const st = testOne(true); R.anim = performance.now();
    animateTrace(); showProg();
    if (st) { renderStops(); $('runMsg').textContent = `Stop! ${st.count} of the test letter's wires lit.`; }
    else $('runMsg').textContent = R.cur && !R.cur.stop ? 'All 26 wires of the test letter lit: no plug for it can be right here. Rejected.' : '';
  };
  function animateTrace() {
    cancelAnimationFrame(R.raf);
    const tick = () => { drawBombe(); if (R.trace && performance.now() - R.anim < 2600) R.raf = requestAnimationFrame(tick); };
    tick();
  }
  function stopRun() { R.running = false; R.all = false; $('runBtn').textContent = 'Run this order'; $('runAll').textContent = 'Run all 60 orders'; }
  function run(all) {
    if (R.running) { stopRun(); showProg(); return; }
    if (all) { orderSel.value = 0; R.bombe = null; R.stops = []; R.tested = 0; R.ordersDone = 0; renderStops(); }
    ensureBombe(); if (R.idx >= 17576) { R.idx = 0; }
    R.running = true; R.all = all;
    (all ? $('runAll') : $('runBtn')).textContent = 'Pause';
    let lastStopShown = 0, lastRender = 0;
    const frame = (now) => {
      if (!R.running) return;
      const sp = $('speed').value;
      const t0 = performance.now();
      if (sp === 'watch') {
        if (!R.lastWatch || now - R.lastWatch > 900) { R.lastWatch = now; testOne(true); R.anim = now; }
      } else {
        const per = sp === 'quick' ? 40 : 1e9;
        let n = 0;
        while (R.idx < 17576 && n < per && performance.now() - t0 < 14) { testOne(false); n++; }
        if (R.cur) R.trace = null;
      }
      if (R.idx >= 17576) {
        R.done.add(R.orderIdx);
        if (R.all && R.ordersDone < 59) {
          R.ordersDone++; orderSel.value = R.ordersDone; R.bombe = null; ensureBombe();
        } else {
          const all = R.all; stopRun();
          $('runMsg').textContent = all ? `All 60 orders done: ${R.stops.length.toLocaleString('en-GB')} stops.` : `Order done: ${R.stops.filter(s => s.orderIdx === R.orderIdx).length} stops.`;
        }
      }
      drawBombe(); showProg();
      if (R.stops.length !== lastStopShown && (now - lastRender > 400 || !R.running)) { lastStopShown = R.stops.length; lastRender = now; renderStops(); }
      if (R.running) requestAnimationFrame(frame); else renderStops();
    };
    requestAnimationFrame(frame);
  }
  $('runBtn').onclick = () => run(false);
  $('runAll').onclick = () => run(true);

  const bcv = $('bombeCv');
  function drawBombe() {
    const edges = MN ? MN.mainEdges : [], n = edges.length;
    const phone = bcv.clientWidth > 0 && bcv.clientWidth < 520, rows = phone && n > 8 ? 2 : 1, per = Math.ceil(n / rows);
    const pcw = Math.min(46, 344 / Math.max(per, 1)), prr = Math.min(17, pcw * 0.36), rowH = 3 * (2 * prr + 6) + 50;
    const [bx, W, H, sm] = fit(bcv, 960, 640, 360, Math.round((rows * rowH + 48 + 12.8 * 26 + 96) / 2) * 2); bx.clearRect(0, 0, W, H);
    if (!MN) return;
    const say = (t, x, y) => { // one line on a wide screen, wrapped on a phone; returns the next line's y
      if (!sm) { bx.fillText(t, x, y); return y + 20; }
      let l = ''; for (const w of t.split(' ')) { if (l && bx.measureText(l + ' ' + w).width > W - 16) { bx.fillText(l, 8, y); y += 17; l = w; } else l = l ? l + ' ' + w : w; }
      bx.fillText(l, 8, y); return y + 18;
    };
    const pos = R.cur ? R.cur.pos : [0, 0, 0];
    // scramblers
    const cw = sm ? pcw : Math.min(64, (W - 20) / Math.max(n, 1)); const x0 = (W - cw * per) / 2;
    bx.textAlign = 'center';
    bx.font = `600 12px "Work Sans", sans-serif`; bx.fillStyle = col.mute;
    bx.fillText(`${sm ? 'One per link' : 'One scrambler per link'} · drums at ${pos.map(v => A[v]).join('')} · ${E.ORDERS[R.bombe ? R.orderIdx : +orderSel.value].join('–')}`, W / 2, 16);
    const rr = Math.min(17, cw * 0.36);
    edges.forEach((e, k) => {
      const cx = x0 + cw * (k % per + 0.5), dy = Math.floor(k / per) * rowH;
      const drums = [pos[0], pos[1], (pos[2] + e.i + 1) % 26];
      bx.fillStyle = col.metal; bx.beginPath(); bx.roundRect(cx - cw * 0.44, 26 + dy, cw * 0.88, 3 * (2 * rr + 6) + 8, 8); bx.fill();
      drums.forEach((d, j) => {
        const cy = dy + 30 + rr + 4 + j * (2 * rr + 6);
        bx.fillStyle = j === 2 ? '#e9dfc9' : '#cdbf9f'; bx.beginPath(); bx.arc(cx, cy, rr, 0, 7); bx.fill();
        bx.fillStyle = '#1e1b16'; bx.font = `600 ${Math.round(rr * 0.95)}px ${MONO}`; bx.fillText(A[d], cx, cy + rr * 0.34);
      });
      const yb = dy + 30 + 3 * (2 * rr + 6) + 22;
      bx.fillStyle = col.ink; bx.font = `600 12px ${MONO}`; bx.fillText(`${A[e.a]}${A[e.b]}`, cx, yb);
      bx.fillStyle = col.mute; bx.font = `400 11px ${MONO}`; bx.fillText(`${e.i + 1}`, cx, yb + 14);
    });
    // diagonal board grid
    const gy = sm ? rows * rowH + 48 : 200, cell = sm ? 12.8 : Math.min(15.5, (H - gy - 70) / 26); const gx = (W - cell * 26) / 2 + 12;
    let grid = null, upto = Infinity;
    if (R.trace) {
      grid = new Array(26).fill(0);
      const el = performance.now() - R.anim; const tot = R.trace.order.length;
      upto = Math.min(tot, Math.floor(tot * Math.min(1, el / 2200)) + 1);
      for (let i = 0; i < upto; i++) { const [x, y] = R.trace.order[i]; grid[x] |= 1 << y; }
    } else if (R.cur && R.cur.stop && readState.stop == null) {
      grid = null;
    }
    const main = new Set(MN.inMain);
    bx.font = `400 10px ${MONO}`;
    for (let y = 0; y < 26; y++) { bx.fillStyle = col.mute; bx.fillText(A[y].toLowerCase(), gx + cell * (y + 0.5), gy - 4); }
    for (let x = 0; x < 26; x++) {
      bx.fillStyle = main.has(x) ? col.ink : col.mute; bx.textAlign = 'right'; bx.font = `${main.has(x) ? 600 : 400} 11px ${MONO}`;
      bx.fillText(A[x], gx - 5, gy + cell * (x + 0.75)); bx.textAlign = 'center';
      for (let y = 0; y < 26; y++) {
        const on = grid && (grid[x] >> y & 1);
        bx.fillStyle = on ? col.lamp : col.lampoff;
        bx.fillRect(gx + cell * y + 1, gy + cell * x + 1, cell - 2, cell - 2);
      }
    }
    // test letter row
    const T = MN.test;
    bx.strokeStyle = col.acc; bx.lineWidth = 2; bx.strokeRect(gx - 0.5, gy + cell * T - 0.5, cell * 26 + 1, cell + 1);
    // caption
    bx.textAlign = 'left'; bx.font = `400 13px "Work Sans", sans-serif`; bx.fillStyle = col.mute;
    const capY = gy + cell * 26 + 22;
    if (R.trace) {
      const tl = grid ? popc(grid[T]) : 0;
      const next = say(`Guess: ${A[T]} is plugged to A. Lit so far: ${upto} of ${R.trace.order.length} wires; the test letter has ${tl} of 26 lit.`, gx - 20, capY);
      const fin = upto >= R.trace.order.length;
      if (fin) {
        bx.font = `600 14px "Work Sans", sans-serif`;
        const full = popc(R.trace.grid[T]) === 26;
        bx.fillStyle = full ? col.bad : col.ok;
        say(full ? 'Every wire of the test letter is lit: this position is impossible.' : 'Some wires stayed dark: the bombe stops here.', gx - 20, next);
      }
    } else if (R.running) {
      say('Running too fast to draw the current: choose "Watch each position" to see it.', gx - 20, capY);
    } else {
      say('Rows: what each letter might be plugged to. Lit: a guess that follows from the first guess.', gx - 20, capY);
    }
  }
  function popc(v) { let c = 0; while (v) { v &= v - 1; c++; } return c; }

  // =====================================================================
  // 5. Stops
  // =====================================================================
  function renderStops() {
    const tb = $('stopsTbl').querySelector('tbody');
    const list = R.stops;
    const ok = list.filter(s => s.ok.length);
    $('readAll').disabled = !ok.length || ok.every(s => s.read);
    if (!list.length) {
      tb.innerHTML = '';
      $('stopsMsg').textContent = R.tested ? 'No stops yet.' : 'Run the bombe to collect stops.';
      return;
    }
    $('stopsMsg').textContent = `${list.length.toLocaleString('en-GB')} stop${list.length === 1 ? '' : 's'}; ${ok.length} survive${ok.length === 1 ? 's' : ''} the plug check.` + (list.length > 300 ? ' Showing those first, then the first 300 of the rest.' : '');
    const show = [...ok, ...list.filter(s => !s.ok.length).slice(0, Math.max(0, 300 - ok.length))].slice(0, 400);
    tb.innerHTML = show.map(s => {
      const chk = s.ok.length ? `<span class="tag yes">passes: ${A[MN.test]} plugged to ${s.ok.map(o => A[o.hyp]).join(' or ')}</span>` : `<span class="tag no">${s.why === 'twice' ? 'a letter plugged twice' : 'fails on the other links'}</span>`;
      const rd = s.read ? (s.read.german ? `<span class="tag yes">yes (${s.read.score.toFixed(2)})</span>` : `<span class="tag no">no (${s.read.score.toFixed(2)})</span>`) : (s.ok.length ? '<span class="tag maybe">not read</span>' : '');
      return `<tr data-n="${s.n}" class="${readState.stop === s ? 'sel' : ''}"><td>${s.n}</td><td>${s.order.join(' ')}</td><td class="m">${s.pos.map(v => A[v]).join('')}</td><td>${s.count}</td><td>${chk}</td><td>${rd}</td><td>${s.ok.length ? `<button class="small" data-read="${s.n}">Read it</button>` : ''}</td></tr>`;
    }).join('');
  }
  $('stopsTbl').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-read]'); if (!b) return;
    const st = R.stops[+b.dataset.read - 1]; openStop(st, true);
  });
  // a decrypt counts as German if its letter-triple score beats this (calibrated in Node: right answers
  // score about −2.5 to −2.7, readings of false stops below −4)
  const GERMAN = -3.3;
  function readStop(st) {
    if (st.read) return st.read;
    let best = null;
    for (const o of st.ok) {
      const r = E.solveFromStop(st.order, st.pos, I.at, o.pa, I.cipher, 10);
      if (!best || r.score > best.score) best = { ...r, bombePlugs: o.pa, hyp: o.hyp };
    }
    st.read = { ...best, german: best.score > GERMAN };
    return st.read;
  }
  $('readAll').onclick = () => {
    const todo = R.stops.filter(s => s.ok.length && !s.read);
    let i = 0;
    $('readAll').disabled = true;
    const go = () => {
      const t0 = performance.now();
      while (i < todo.length && performance.now() - t0 < 30) readStop(todo[i++]);
      $('stopsMsg').textContent = `Reading ${i} of ${todo.length}…`;
      if (i < todo.length) setTimeout(go, 0);
      else {
        renderStops();
        const best = R.stops.filter(s => s.read && s.read.german);
        if (best.length) openStop(best[0], false);
      }
    };
    go();
  };

  // =====================================================================
  // 6. Reading
  // =====================================================================
  const readState = { stop: null, plugs: null, src: null, pick: -1 };
  function decHTML(text, sure) {
    // X stood for the gap between words, so show it as one
    let h = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] === 'X' ? ' ' : text[i];
      h += sure && !sure[i] ? `<i>${ch === ' ' ? '·' : ch}</i>` : ch;
    }
    return h;
  }
  function openStop(st, scroll) {
    readState.stop = st;
    renderStops();
    const r = readStop(st);
    const order = st.order;
    const pa = r.bombePlugs;
    const known = pa.filter(v => v >= 0).length;
    // stage 1: the bombe's plugs, rings at A
    const s1start = E.startFrom(order, st.pos, I.at, [0, 0, 0])[0] || st.pos;
    const d1 = E.readWith(order, [0, 0, 0], s1start, pa, I.cipher);
    const d2 = E.readWith(order, r.rings, r.start, pa, I.cipher);
    const pairsTxt = (arr) => { const out = []; for (let i = 0; i < 26; i++) if (arr[i] > i) out.push(A[i] + A[arr[i]]); return out.join(' ') || 'none'; };
    const selfTxt = (arr) => { const out = []; for (let i = 0; i < 26; i++) if (arr[i] === i) out.push(A[i]); return out.join(''); };
    $('readHead').innerHTML = `Stop ${st.n}: rotors <b>${order.join(' ')}</b>, drums at <b class="mono">${st.pos.map(v => A[v]).join('')}</b>, crib at position ${I.at + 1}. ${r.german ? '<b style="color:var(--ok)">This one reads as German.</b>' : '<b style="color:var(--bad)">This one doesn\'t read as German: probably a false stop.</b>'}`;
    $('reads').innerHTML = `
      <div class="read"><h4>1 · Plugs from the stop, rings at A</h4>
        <p>Following the surviving guess (${A[MN.test]} plugged to ${A[r.hyp]}) round the menu and through every other link of the crib gives the plugs of ${known} letters: pairs ${pairsTxt(pa)}${selfTxt(pa) ? `, unplugged ${selfTxt(pa)}` : ''}. Letters that need an unknown plug are grey.</p>
        <div class="dec">${decHTML(d1.text, d1.sure, true)}</div></div>
      <div class="read"><h4>2 · Rings found by reading the known letters</h4>
        <p>Middle ring ${A[r.rings[1]]}, fast ring ${A[r.rings[2]]} (the left ring changes nothing visible here); start position ${r.start.map(v => A[v]).join('')}.</p>
        <div class="dec">${decHTML(d2.text, d2.sure, true)}</div></div>
      <div class="read"><h4>3 · Missing plugs filled in by reading</h4>
        <p id="r3p"></p>
        <div class="dec" id="d3"></div></div>`;
    readState.plugs = r.plugs.slice();
    readState.src = r.plugs.map((v, i) => pa[i] >= 0 ? 'k' : v >= 0 ? 'g' : '');
    readState.pick = -1;
    $('plugArea').hidden = false; $('revealMsg').innerHTML = '';
    updateStage3();
    if (scroll) $('readCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function updateStage3() {
    const st = readState.stop; if (!st) return;
    const r = st.read;
    const d = E.readWith(st.order, r.rings, r.start, readState.plugs, I.cipher);
    const added = []; for (let i = 0; i < 26; i++) if (readState.src[i] === 'g' && readState.plugs[i] > i) added.push(A[i] + A[readState.plugs[i]]);
    const sc = E.trigramScore(d.text);
    $('r3p').textContent = `The reader added ${added.length ? added.join(' ') : 'nothing'}. Score ${sc.toFixed(2)} (German text scores about −2.6, gibberish below −4). X, the gap between words, is shown as a space.`;
    $('d3').innerHTML = decHTML(d.text, null, true);
    renderPlugs();
  }
  function renderPlugs() {
    const p = readState.plugs;
    $('plugs').innerHTML = [...A].map((c, i) => {
      const v = p[i]; const cls = readState.src[i] || '';
      const sub = v < 0 ? '?' : v === i ? '·' : A[v];
      return `<button class="${cls}${readState.pick === i ? ' pick' : ''}" data-i="${i}" aria-label="${c} plugged to ${v < 0 ? 'unknown' : v === i ? 'nothing' : A[v]}">${c}<small>${sub}</small></button>`;
    }).join('');
  }
  $('plugs').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i; const p = readState.plugs;
    if (readState.pick < 0) { readState.pick = i; renderPlugs(); return; }
    const j = readState.pick; readState.pick = -1;
    const unplug = (x) => { const y = p[x]; if (y >= 0 && y !== x) { p[y] = y; readState.src[y] = 'h'; } p[x] = x; readState.src[x] = 'h'; };
    if (i === j) { unplug(i); }
    else { unplug(i); unplug(j); p[i] = j; p[j] = i; readState.src[i] = readState.src[j] = 'h'; }
    updateStage3();
  };
  $('reveal').onclick = () => {
    const st = readState.stop; if (!st) return;
    const k = I.key; const r = st.read;
    const d = E.readWith(st.order, r.rings, r.start, readState.plugs, I.cipher).text;
    let ok = 0; for (let i = 0; i < d.length; i++) ok += d[i] === I.plain[i];
    const sameOrder = k.order.join() === st.order.join();
    $('revealMsg').innerHTML = `The real key: rotors <b>${k.order.join(' ')}</b>, rings <b class="mono">${k.rings.map(v => A[v]).join('')}</b>, start <b class="mono">${k.pos.map(v => A[v]).join('')}</b>, plugs <b class="mono">${k.plugs.join(' ')}</b>.<br>` +
      (sameOrder ? '' : 'This stop has the wrong rotor order. ') +
      `Your decrypt matches the original in <b>${ok} of ${d.length}</b> letters.` + (I.en ? `<br><span class="note">${I.plain.replace(/X/g, ' ').trim()}</span><br><span class="note">${I.en}</span>` : '') +
      `<br><span class="note">The left ring is never recoverable from a message this short, and the reader's ring letters can differ from the operator's while giving the same text: only the moments the rotors step are visible.</span>`;
  };
  $('cheat').onclick = () => {
    if (I.trueAt < 0) { $('readHead').textContent = 'The crib isn\'t in this message at all, so there is no real setting to jump to.'; return; }
    if (I.at !== I.trueAt) setCrib(I.trueAt, true);
    const k = I.key; const st0 = I.trueAt > 0 ? I.states[I.trueAt - 1] : k.pos;
    const core = st0.map((v, i) => E.mod(v - k.rings[i]));
    const oi = E.ORDERS.findIndex(o => o.join() === k.order.join());
    orderSel.value = oi; R.bombe = null; ensureBombe();
    const s = R.bombe.test(...core);
    R.cur = { pos: core, order: k.order, stop: s }; R.trace = R.bombe.trace(...core, 0); R.anim = performance.now() - 5000; drawBombe(); showProg();
    if (!s) { $('readHead').innerHTML = 'At the real setting the bombe <b>doesn\'t stop</b>: the middle rotor turned during the crib, so the menu doesn\'t describe the real machine. That is the unlucky case.'; return; }
    let st = R.stops.find(x => x.orderIdx === oi && x.pos.join() === core.join());
    if (!st) { st = addStop(k.order, oi, s); }
    if (!st.ok.length) { renderStops(); $('readHead').textContent = 'The real setting stops, but the plug check found no consistent guess. (This shouldn\'t happen; tell me.)'; return; }
    openStop(st, false);
  };

  // ---------- start ----------
  newIntercept();
  // start the crib on the true place's neighbourhood? No: start at the left so the reader slides it.
})();
