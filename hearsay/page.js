// Everything the visitor touches: the moving map, the side panel, the whisper and the evening.
(function (G) {
'use strict';
const {P, IDS, SPOT, IN, K, KINDS, POS, W, H} = G, $ = s => document.querySelector(s), typo = s => String(s).replace(/(^|[\s“(])'/g, '$1‘').replace(/'/g, '’'), esc = s => typo(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hm = t => String(t / 60 | 0).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0'), nm = id => esc(P[id].name), Nm = id => G.cap(nm(id));
const KEY = 'tidepool-garrow-1', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let S, fork = null, speed = 1, acc = 0, view = {page:'island'}, follow = null, hl = null, evening = null, prev = {}, tick = 0, toldTrue = 0;

// ---- keeping the island between visits (this browser only) ----
function save() { try { localStorage.setItem(KEY, JSON.stringify({S, fork, evening:!!evening})); } catch (e) { /* a full or blocked store only means it starts afresh */ } }
function begin(fresh) {
  let d = null; if (!fresh) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
  if (d && d.S && d.S.who) { S = d.S; fork = d.fork; } else { S = G.create(new URLSearchParams(location.search).get('seed') || Math.random().toString(36).slice(2, 8)); early(); fork = null; }
  evening = null; follow = null; hl = null; toldTrue = S.true_.length; for (const i of IDS) prev[i] = [S.who[i].x, S.who[i].y]; if (S.min >= G.DUSK) dusk(true);
}
// a first visit opens when two people start talking. Later days open before dawn, because some secrets are early ones
function early() { while (S.min < 425 || S.min < 500 && !S.convs.some(v => !v.over)) G.step(S); }
// ---- the map ----
const cv = $('#map'), c = cv.getContext('2d'); let vw = 1, vh = 1, dpr = 1, cam = {x:760, y:690, z:1}, want = null, base = null, hover = null, vis = {}, hits = [];
const phone = () => innerWidth <= 860;
function size() { const r = cv.getBoundingClientRect(); vw = r.width; vh = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); }
const zmin = () => Math.min(vw / 1480, vh / 960), clampCam = () => { cam.z = Math.max(zmin(), Math.min(3, cam.z)); cam.x = Math.max(200, Math.min(W - 200, cam.x)); cam.y = Math.max(150, Math.min(H - 150, cam.y)); };
const slot = i => { const a = i * 2.4 + .7, r = 13 + (i * 7 % 5) * 5; return [Math.cos(a) * r * 1.35, Math.sin(a) * r * .62 + 8]; };
const TALL = {chapel:122, lighthouse:152, mill:128, pub:92, school:92, shop:72};
const convOf = id => S.convs.find(x => x.id === S.who[id].conv), nowLine = v => { let l = v.lines[0]; for (const q of v.lines) if (q.t <= S.min + acc) l = q; return l; };
function place(id, a) { // where on the map a person is drawn, or which building they're in
  const w = S.who[id], i = IDS.indexOf(id); if (w.at && IN.has(w.at)) return {in:w.at};
  const x = prev[id][0] + (w.x - prev[id][0]) * a, y = prev[id][1] + (w.y - prev[id][1]) * a, [ox, oy] = slot(i), k = w.at ? 1 : .32; let tx = x + ox * k, ty = y + oy * k, v = w.conv ? convOf(id) : null;
  if (v) { const o = S.who[v.a === id ? v.b : v.a], mx = (w.x + o.x) / 2, my = (w.y + o.y) / 2, q = slot(Math.min(i, IDS.indexOf(o.id))); tx = mx + q[0] * .8 + (v.a === id ? -13 : 13); ty = my + q[1] * .8; }
  const q = vis[id] = vis[id] || {x:tx, y:ty}; const f = speed === 3 ? 1 : .14; q.x += (tx - q.x) * f; q.y += (ty - q.y) * f; if (Math.hypot(tx - q.x, ty - q.y) > 160) { q.x = tx; q.y = ty; } return {x:q.x, y:q.y, talk:v};
}
function frame(t) {
  const a = Math.min(1, acc), m = S.min + a, dk = G.dark(m), D = c; clampCam();
  D.setTransform(1, 0, 0, 1, 0, 0); D.fillStyle = '#2a6a78'; D.fillRect(0, 0, cv.width, cv.height);
  const z = cam.z * dpr, X = cv.width / 2 - cam.x * z, Y = cv.height / 2 - cam.y * z; D.setTransform(z, 0, 0, z, X, Y); D.drawImage(base, 0, 0, W, H);
  // waves
  D.lineCap = 'round'; for (let i = 0; i < 46; i++) { const wx = (i * 397 % 1800), wy = (i * 263 % 1200), k = Math.sin(t * .7 + i * 1.7); if (wx > 250 && wx < 1640 && wy > 170 && wy < 1000) continue; D.strokeStyle = `rgba(220,240,232,${.10 + .16 * Math.max(0, k)})`; D.lineWidth = 2; D.beginPath(); D.moveTo(wx - 14, wy); D.quadraticCurveTo(wx - 7, wy - 5, wx, wy); D.quadraticCurveTo(wx + 7, wy - 5, wx + 14, wy); D.stroke(); }
  const list = [], inside = {}, here = {}; hits = [];
  const today = S.log.filter(l => l.day === S.day), hauled = IDS.some(i => S.who[i].did.some(d => d.type === 'haul')), dug = {}, boarded = {}; let grave = false; for (const i of IDS) { const w = S.who[i]; for (const d of w.did) { if (d.type === 'board') boarded[P[i].home] = 1; if (d.type === 'grave') grave = true; } }
  for (const r of S.roots) if (r.day === S.day) for (const q of r.acts) if (q.type === 'dig') dug.stone = (dug.stone || 0) + 1;
  for (const id of IDS) { const w = S.who[id], q = place(id, a); if (q.in) { if (w.act !== 'asleep') (inside[q.in] = inside[q.in] || []).push(id); vis[id] = null; } else { here[id] = q; list.push([q.y, 'p', id, q]); } }
  for (const k of IN) list.push([SPOT[k][1] - 9, 'h', k]); for (const q of G.TREES) list.push([q[1], 't', q]);
  list.push([SPOT.field[1] - 6 + Math.sin(t * .09) * 14, 'g']); list.push([hauled ? 822 : 880, 'b', 0], [hauled ? 836 : 902, 'b', 1], [SPOT.stone[1] - 10, 's'], [SPOT.well[1] + 4, 'w'], [SPOT.bench[1] + 2, 'c'], [845, 'k']);
  list.sort((p, q) => p[0] - q[0]);
  if (grave) { D.fillStyle = '#3a2a1c'; D.beginPath(); D.ellipse(1140, 444, 17, 7, -.1, 0, 7); D.fill(); D.fillStyle = '#7a5a3a'; D.beginPath(); D.ellipse(1166, 438, 12, 6, 0, 0, 7); D.fill(); }
  for (let i = 0; i < (dug.stone || 0); i++) { const dx = 1196 + i % 4 * 22, dy = 734 + (i / 4 | 0) * 12; D.fillStyle = '#4a3522'; D.beginPath(); D.ellipse(dx, dy, 9, 4, 0, 0, 7); D.fill(); D.fillStyle = '#86673f'; D.beginPath(); D.ellipse(dx + 9, dy - 3, 7, 4, 0, 0, 7); D.fill(); }
  for (const [, k, q, r] of list) {
    if (k === 't') { D.drawImage(TS[q[4]], q[0] - 40, q[1] - 62, 80, 72); }
    else if (k === 'h') { const lit = dk > .25 && (inside[q] || []).length > 0; G.house(D, q, {lit, t, board:boarded[q], lamp:dk > .5 || S.who.fenwick.secret === 'lamp', toll:q === 'chapel' && IDS.some(i => S.who[i].cur && S.who[i].cur.type === 'toll' && S.who[i].at === 'chapel'), shut:IDS.some(i => S.who[i].ail && P[i].home === q)});
      for (const i of IDS) if (P[i].home === q) { const got = S.who[i].got; let n = 0; for (const [g, pr] of [['soup','soup'],['flowers','flowers'],['gift','gift'],['joy','cake']]) for (let j = 0; j < Math.min(6, got[g] || 0); j++) { G.prop(D, pr, SPOT[q][0] - 20 - n % 5 * 11, SPOT[q][1] - 2 + (n / 5 | 0) * 8); n++; } } }
    else if (k === 'g') G.goat(D, SPOT.field[0] - 34 + Math.sin(t * .13) * 30, SPOT.field[1] - 6 + Math.sin(t * .09) * 14, t, Math.cos(t * .13) > 0 ? 1 : -1);
    else if (k === 'b') hauled ? G.boat(D, q ? 600 : 712, q ? 836 : 822, q ? '#2f7f86' : '#c9503a', t, true) : G.boat(D, q ? 618 : 640, q ? 902 : 936, q ? '#2f7f86' : '#c9503a', t);
    else if (k === 's') { G.poly(D, [[1206, 709], [1203, 676], [1211, 657], [1223, 654], [1231, 672], [1233, 709]], '#96928a'); D.strokeStyle = 'rgba(43,33,24,.4)'; D.beginPath(); D.moveTo(1212, 668); D.lineTo(1216, 700); D.stroke(); }
    else if (k === 'w') { G.poly(D, [[674, 592], [676, 578], [704, 578], [706, 592]], '#a89c86'); G.line(D, [[677, 580], [677, 556]], '#6b4a2e', 3); G.line(D, [[703, 580], [703, 556]], '#6b4a2e', 3); G.poly(D, [[670, 558], [690, 544], [710, 558]], '#8a4a36'); }
    else if (k === 'c') { G.line(D, [[745, 834], [745, 826]], G.INK, 2.4); G.line(D, [[787, 834], [787, 826]], G.INK, 2.4); G.line(D, [[741, 825], [791, 825]], '#8a5a30', 4); G.line(D, [[741, 816], [791, 816]], '#8a5a30', 4); }
    else if (k === 'k') { G.line(D, [[606, 846], [606, 790]], '#8c3b2e', 4); G.line(D, [[606, 792], [646, 776]], '#8c3b2e', 3.4); G.line(D, [[644, 777], [644, 800]], G.INK, 1); }
    else if (k === 'p') { const id = q, w = S.who[id], v = r.talk, l = v && nowLine(v), o = v ? S.who[v.a === id ? v.b : v.a] : null; let f = 0; if (v) f = v.a === id ? 1 : -1; else if (w.path && w.path[0]) f = Math.sign(w.path[0][0] - w.x) * .8;
      const e = w.cur, A = e && G.ACT[e.type], pr = e && e.stage && A.prop || (w.secret && {accordion:'case', apples:'sack', treasure:'spade', portraits:'paper', names:'book', yesletter:'paper', arthur:'paper', novel:'book'}[w.secret]);
      if (id === follow) { D.strokeStyle = '#ffe08a'; D.lineWidth = 2.6; D.beginPath(); D.ellipse(r.x, r.y, 15, 6, 0, 0, 7); D.stroke(); }
      G.person(D, id, r.x, r.y, {walk:!w.at && !v && speed > 0 && speed < 3, ph:t * 10 + IDS.indexOf(id), f, prop:pr, talk:l && l.by === id && Math.sin(t * 14) > 0}); hits.push([r.x, r.y - 20, id, 21]); dot(D, id, r.x, r.y - 53); }
  }
  // night, and the lamps against it
  if (dk > 0) { D.globalCompositeOperation = 'multiply'; D.fillStyle = `rgb(${255 - 177 * dk},${255 - 158 * dk},${255 - 98 * dk})`; D.setTransform(1, 0, 0, 1, 0, 0); D.fillRect(0, 0, cv.width, cv.height); D.setTransform(z, 0, 0, z, X, Y); D.globalCompositeOperation = 'lighter';
    for (const k in inside) if (inside[k].length) { const [x, y] = SPOT[k], g = D.createRadialGradient(x, y - 14, 3, x, y - 14, 76); g.addColorStop(0, `rgba(255,190,90,${.55 * dk})`); g.addColorStop(1, 'rgba(255,170,60,0)'); D.fillStyle = g; D.fillRect(x - 80, y - 94, 160, 160); }
    const an = t * .5, [lx, ly] = [SPOT.lighthouse[0] - 2, SPOT.lighthouse[1] - 130]; for (const o of [0, Math.PI]) { const g = D.createRadialGradient(lx, ly, 6, lx, ly, 620); g.addColorStop(0, `rgba(255,240,180,${.42 * dk})`); g.addColorStop(1, 'rgba(255,240,180,0)'); D.fillStyle = g; D.beginPath(); D.moveTo(lx, ly); D.lineTo(lx + Math.cos(an + o - .07) * 620, ly + Math.sin(an + o - .07) * 260); D.lineTo(lx + Math.cos(an + o + .07) * 620, ly + Math.sin(an + o + .07) * 260); D.fill(); }
    D.globalCompositeOperation = 'source-over'; }
  // who is indoors
  for (const k in inside) { const ids = inside[k], [x, y0] = SPOT[k], n = ids.length, per = Math.min(n, 5), rows = Math.ceil(n / 5), y = y0 - (TALL[k] || 78), ww = per * 21 + 10, hh = rows * 24 + 8;
    D.fillStyle = 'rgba(255,250,236,.95)'; D.strokeStyle = G.INK; D.lineWidth = 1.4; D.beginPath(); D.roundRect(x - ww / 2, y - hh, ww, hh, 9); D.fill(); D.stroke(); D.beginPath(); D.moveTo(x - 5, y - .6); D.lineTo(x, y + 7); D.lineTo(x + 5, y - .6); D.fill(); D.stroke(); D.fillRect(x - 5, y - 3, 10, 3);
    ids.forEach((id, i) => { const row = i / 5 | 0, cnt = row === rows - 1 ? n - row * 5 : 5, hx = x + (i % 5 - (cnt - 1) / 2) * 21, hy = y - hh + 17 + row * 24, v = S.who[id].conv ? convOf(id) : null, l = v && nowLine(v); if (id === follow) G.disc(D, hx, hy, 10.6, '#ffe08a'); G.head(D, P[id], hx, hy, 6.8, {talk:l && l.by === id && Math.sin(t * 14) > 0, shut:S.who[id].ail}); hits.push([hx, hy, id, 12]); here[id] = {x:hx, y:hy + 40, plate:1}; dot(D, id, hx + 6, hy - 9, .8); }); }
  // names of places, and speech, in screen pixels
  D.setTransform(dpr, 0, 0, dpr, 0, 0); const sx = x => (x - cam.x) * cam.z + vw / 2, sy = y => (y - cam.y) * cam.z + vh / 2; D.textAlign = 'center';
  if (cam.z > .55) { D.font = 'italic 14px Vollkorn,serif'; D.lineWidth = 3.4; D.lineJoin = 'round'; for (const k in LABEL) { const x = sx(SPOT[k][0]), y = sy(SPOT[k][1] + 24); D.strokeStyle = dk > .5 ? 'rgba(30,44,60,.8)' : 'rgba(247,239,220,.85)'; D.fillStyle = dk > .5 ? '#e9e2cf' : '#46382a'; D.strokeText(LABEL[k], x, y); D.fillText(LABEL[k], x, y); } }
  const said = []; for (const v of S.convs) if (!v.over && speed < 3) { const l = nowLine(v), q = here[l.by]; if (!q) continue; const mine = follow && (v.a === follow || v.b === follow) || hover && (v.a === hover || v.b === hover); said.push([mine ? 1 : 0, l, q]); }
  said.sort((p, q) => p[0] - q[0]); for (const [mine, l, q] of said) { const x = sx(q.x), y = sy(q.y - 48); if (x < -20 || x > vw + 20 || y < -20 || y > vh + 20) continue; if (mine) bubble(D, l, x, y); else { const col = l.root != null ? S.roots[l.root].col : '#9a8c74'; D.fillStyle = '#fffaec'; D.strokeStyle = G.INK; D.lineWidth = 1.2; D.beginPath(); D.roundRect(x - 13, y - 17, 26, 14, 7); D.fill(); D.stroke(); for (const k of [-6, 0, 6]) G.disc(D, x + k, y - 10 - Math.max(0, Math.sin(t * 6 - k * .4)) * 1.8, 2, col); } }
  const nq = hover || follow; if (nq && here[nq] && !S.who[nq].conv) { const q = here[nq]; D.font = '600 15px Vollkorn,serif'; const x = sx(q.x), y = sy(q.y - (q.plate ? 58 : 58)); D.lineWidth = 4; D.strokeStyle = 'rgba(255,250,236,.95)'; D.fillStyle = '#2b2118'; const n = G.cap(P[nq].name); D.strokeText(n, x, y); D.fillText(n, x, y); }
  if (follow && here[follow]) want = [here[follow].x, here[follow].y - (phone() ? 40 : 30)];
}
const LABEL = {post:'Post office', shop:'Shop', pub:'The Dry Oar', office:'Harbour office', boathouse:'Boathouse', school:'School', surgery:'Surgery', chapel:'Chapel', vicarage:'Vicarage', farm:'Farm', crane:'The Cranes', lighthouse:'Lighthouse', mill:'Old mill', osric:'Osric’s', nose:'The Nose', stone:'The Old Man', beach:'Long Beach'};
function dot(D, id, x, y, k = 1) { if (hl == null || !S.roots[hl]) return; const b = S.who[id].bel[hl]; if (!b || S.nodes[b.n] && S.nodes[b.n].day === S.day && b.t > S.min + acc) return; const yes = !b.v.no && b.conf >= .5; G.disc(D, x, y, 5.4 * k, yes ? S.roots[hl].col : '#fffaec', yes ? '#fffaec' : S.roots[hl].col, 1.8); }
function bubble(D, l, x, y) {
  D.font = '15px Vollkorn,serif'; const mw = Math.min(250, vw - 40), ws = typo(l.text).split(' '), ls = []; let cur = ''; for (const w of ws) { const n = cur ? cur + ' ' + w : w; if (D.measureText(n).width > mw && cur) { ls.push(cur); cur = w; } else cur = n; } ls.push(cur);
  const ww = Math.max(...ls.map(s => D.measureText(s).width)) + 22, hh = ls.length * 18.5 + 13, bx = Math.max(6, Math.min(vw - ww - 6, x - ww / 2)), by = Math.max(6, y - hh - 8);
  D.fillStyle = '#fffaec'; D.strokeStyle = G.INK; D.lineWidth = 1.6; D.beginPath(); D.roundRect(bx, by, ww, hh, 11); D.fill(); D.stroke(); const tx = Math.max(bx + 14, Math.min(bx + ww - 14, x)); D.beginPath(); D.moveTo(tx - 6, by + hh - 1); D.lineTo(x, by + hh + 9); D.lineTo(tx + 6, by + hh - 1); D.fill(); D.beginPath(); D.moveTo(tx - 6, by + hh); D.lineTo(x, by + hh + 9); D.lineTo(tx + 6, by + hh); D.stroke();
  D.fillStyle = '#2b2118'; D.textAlign = 'left'; ls.forEach((s, i) => D.fillText(s, bx + 11, by + 20 + i * 18.5)); D.textAlign = 'center';
}
const TS = []; function trees() { for (const q of G.TREES) { const n = document.createElement('canvas'); n.width = 200; n.height = 180; const d = n.getContext('2d'); d.scale(2.5, 2.5); d.translate(40 - q[0], 62 - q[1]); G.tree(d, ...q); q[4] = TS.push(n) - 1; } }
const FACE = {}; function portraits() { for (const id of IDS) { const n = document.createElement('canvas'); n.width = n.height = 168; const d = n.getContext('2d'); d.scale(1.68, 1.68); d.save(); d.beginPath(); d.arc(50, 50, 49, 0, 7); d.clip(); d.fillStyle = '#f0e0b8'; d.fillRect(0, 0, 100, 100); G.poly(d, [[14, 104], [24, 78], [76, 78], [86, 104]], P[id].coat, G.INK, 3); G.head(d, P[id], 50, 56, 24); d.restore(); FACE[id] = n.toDataURL(); } }
const img = (id, alt) => `<img src="${FACE[id]}" alt="${alt ? nm(id) : ''}">`;

// ---- hands on the map ----
{ const ptr = new Map(); let moved = 0, d0 = 0, z0 = 1; const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pick = (x, y) => { const wx = (x - vw / 2) / cam.z + cam.x, wy = (y - vh / 2) / cam.z + cam.y; let b = null, m = 1e9; for (const [hx, hy, id, r] of hits) { const d = Math.hypot(hx - wx, hy - wy); if (d < Math.max(r, 22 / cam.z) && d < m) { m = d; b = id; } } return b; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; if (ptr.size === 2) { const [p, q] = [...ptr.values()]; d0 = Math.hypot(p[0] - q[0], p[1] - q[1]); z0 = cam.z; } });
  cv.addEventListener('pointermove', e => { const p = at(e), o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') { hover = pick(...p); cv.classList.toggle('on', !!hover); } return; }
    ptr.set(e.pointerId, p); if (ptr.size === 1) { moved += Math.hypot(p[0] - o[0], p[1] - o[1]); if (moved > 6) { cam.x -= (p[0] - o[0]) / cam.z; cam.y -= (p[1] - o[1]) / cam.z; free = true; } } else if (ptr.size === 2) { moved = 99; const [a, b] = [...ptr.values()]; cam.z = z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / d0; clampCam(); } });
  const up = e => { if (ptr.has(e.pointerId) && e.type === 'pointerup' && moved <= 6 && ptr.size === 1) { const id = pick(...at(e)); if (id) go({page:'who', id}); else if (follow) { follow = null; } } ptr.delete(e.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = at(e), k = Math.exp(-e.deltaY * .0015), wx = (x - vw / 2) / cam.z + cam.x, wy = (y - vh / 2) / cam.z + cam.y; cam.z *= k; clampCam(); if (!follow || free) { cam.x = wx - (x - vw / 2) / cam.z; cam.y = wy - (y - vh / 2) / cam.z; } }, {passive:false});
}
let free = false;

// ---- the side panel ----
const line = (l, t) => `<div class="ln${l.root != null ? ' has' : ''}"${l.root != null ? ` style="--c:${S.roots[l.root].col}"` : ''}>${img(l.by)}<p><span class="wh">${Nm(l.by)}${t ? ', ' + t : ''}</span>${esc(l.text)}</p></div>`;
const faces = (act, sel, not = []) => `<div class="faces">${IDS.filter(i => !not.includes(i)).map(i => `<button class="face" data-${act}="${i}" aria-pressed="${i === sel}">${img(i)}${Nm(i)}</button>`).join('')}</div>`;
const plain = v => G.cap(G.end(G.says(v)));
function diff(a, b) { const A = a.split(' '), B = b.split(' '), n = A.length, m = B.length, T = Array.from({length:n + 1}, () => new Int16Array(m + 1)); for (let i = n; i--;) for (let j = m; j--;) T[i][j] = A[i] === B[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]); let i = 0, j = 0, o = [], run = []; const fl = () => { if (run.length) o.push(`<mark>${esc(run.join(' '))}</mark>`); run = []; }; while (j < m) { if (i < n && A[i] === B[j]) { fl(); o.push(esc(B[j])); i++; j++; } else if (i < n && T[i + 1][j] >= T[i][j + 1]) i++; else { run.push(B[j]); j++; } } fl(); return o.join(' '); }
const count = r => G.holders(S, r).length;
const storyBtn = r => { const q = S.roots[r], n = count(r), v = G.versions(S, r)[0]; return `<button class="st" style="--c:${q.col}" data-story="${r}"><b>${v ? esc(v[0]) : esc(plain(q.v))}</b><small>${q.by === 'whisper' ? 'Your whisper' : 'Seen'}${q.day === S.day ? ' at ' + hm(q.t) : ', ' + G.DOW[q.day % 7]}. ${n === 0 ? 'Nobody believes it now' : n === 1 ? 'One person believes it' : `${G.cap(G.num(n))} people believe it`}</small></button>`; };
const live = () => S.roots.map((r, i) => i).filter(i => IDS.some(p => S.who[p].bel[i])).sort((a, b) => (S.roots[b].by === 'whisper') - (S.roots[a].by === 'whisper') || (S.roots[b].day - S.roots[a].day) || count(b) - count(a));
const pages = {
 island() {
  const now = S.min + acc, ls = []; for (const v of S.convs) if (v.t1 > now - 45) for (const l of v.lines) if (l.t <= now) ls.push(l); ls.sort((a, b) => b.t - a.t);
  return [['a', `<h1>You didn’t hear it from me</h1><p>Fourteen people live on Garrow. They see small things, and they tell each other, and it is never quite the same thing by the time it gets round.</p><p>Tap somebody to follow them and listen in. Or whisper something to one of them, and see what it has become by evening.</p><div class="row"><button class="gold" data-whisper="1">Whisper something</button>${S.found.length ? `<button data-go="secrets">Secrets seen: ${S.found.length} of 14</button>` : ''}</div>`],
   ['b', `<h3>Who to follow</h3>${faces('who', follow)}`], ['c', live().length ? `<h3>Going round</h3>${live().slice(0, 3).map(storyBtn).join('')}` : ''],
   ['d', `<h3>Overheard just now</h3>${ls.slice(0, 5).map(l => line(l, hm(l.t))).join('') || '<p class="mute">It’s early. Somebody is about to say something.</p>'}`]];
 },
 who() {
  const id = view.id, p = P[id], w = S.who[id], now = S.min + acc, cs = S.convs.filter(v => (v.a === id || v.b === id) && v.t0 <= now).reverse(), bs = Object.entries(w.bel).filter(([, b]) => b.n != null && b.t <= now && !(b.v.no && b.how === 'self')).sort((a, b) => b[1].conf - a[1].conf), nos = Object.entries(w.bel).filter(([, b]) => b.how === 'self' && b.v.no && b.t <= now);
  const likes = IDS.filter(x => x !== id).map(x => [G.rel(S, id, x), x]).sort((a, b) => b[0] - a[0]), rel = x => G.REL[id][x[1]].why; const wm = likes.filter(x => x[0] > .3).slice(0, 3), cold = likes.filter(x => x[0] < 0).reverse();
  const act = w.conv ? 'talking to ' + nm(convOf(id).a === id ? convOf(id).b : convOf(id).a) : w.act === 'walking' ? 'on the way: ' + (w.next || 'walking') : w.act;
  return [['h', `<div class="hd">${img(id)}<div><h2>${esc(p.full)}</h2><span class="mute">${esc(p.job)}</span></div></div>`], ['n', `<p><b>Now:</b> ${esc(act)}${w.at && G.PLACES[w.at] ? ', ' + esc(G.PLACES[w.at]) : ''}.</p>`], ['p', `<p>${esc(p.about)}</p><p><b>What happens to a story here:</b> ${esc(p.does)}</p><div class="row"><button data-whisperto="${id}">Whisper to ${nm(id)}</button><button data-follow="1">${follow === id ? 'Stop following' : 'Follow'}</button></div>`],
   ['s', cs.length ? `<h3>${cs[0].over ? 'Last conversation' : 'Talking now'}</h3>${cs[0].lines.filter(l => l.t <= now).map(l => line(l)).join('')}` : ''],
   ['b', `<h3>In ${G.cap(nm(id)).replace(/s$/, 's’').replace(/([^’])$/, '$1’s')} head</h3>${bs.map(([r, b]) => `<button class="st" style="--c:${S.roots[r].col}" data-story="${r}" data-node="${b.n}"><b>${esc(G.cap(G.end(G.says(b.v, id))))}</b><small>${b.conf > .8 ? 'Quite certain' : b.conf >= .5 ? 'Believes it' : 'Doubts it'}. ${b.how === 'saw' ? 'Saw it happen' : b.how === 'whisper' ? 'You said so' : b.src ? 'Heard it from ' + nm(b.src) : 'Worked it out'}</small></button>`).join('') || '<p class="mute">Nothing but the usual.</p>'}${nos.length ? `<p class="sm mute">Has been asked about: ${nos.map(([r, b]) => esc(G.says({...b.v, no:false, d:null}, null, null))).join('; ')}.</p>` : ''}`],
   ['r', (wm.length || cold.length) ? `<h3>Friends and grudges</h3><ul>${wm.map(x => `<li>Fond of ${nm(x[1])}${rel(x) ? ': ' + esc(rel(x)) : ''}</li>`).join('')}${cold.map(x => `<li>${x[0] < -.3 ? 'Hasn’t forgiven' : 'Cool towards'} ${nm(x[1])}${rel(x) ? ': ' + esc(rel(x)) : ''}</li>`).join('')}</ul>` : ''],
   ['o', cs.length > 1 ? `<h3>Earlier today</h3>${cs.slice(1, 6).map(v => `<p class="sm mute">${hm(v.t0)}, with ${nm(v.a === id ? v.b : v.a)}</p>${v.lines.map(l => line(l)).join('')}`).join('')}` : ''],
   ['d', (S.diary[id] || []).length ? `<h3>Diary</h3>${S.diary[id].slice(-3).reverse().map(d => `<p class="diary"><b>${G.DOW[d.day % 7]}</b>${esc(d.text)}</p>`).join('')}` : '']];
 },
 stories() { const l = live(), y = l.filter(r => S.roots[r].by === 'whisper'), o = l.filter(r => S.roots[r].by !== 'whisper'); return [['a', `<h2>What’s going round</h2><p class="mute">Tap a story to see who believes it. A filled dot above somebody’s head means they do. A hollow one means they heard it and doubt it.</p>`], ['b', y.length ? `<h3>Started by you</h3>${y.map(storyBtn).join('')}` : ''], ['c', o.length ? `<h3>Started by something somebody saw</h3>${o.slice(0, 14).map(storyBtn).join('')}` : '<p>Nothing yet. Give them an hour.</p>'], ['d', `<button class="gold" data-whisper="1">Whisper something</button>`]]; },
 story() {
  const r = view.id, R = S.roots[r], vs = G.versions(S, r), first = {}; for (const n of S.nodes) if (n && n.root === r && n.how !== 'own' && !n.v.no && first[n.who] === undefined) first[n.who] = n.id;
  let sel = view.node; if (sel == null || !S.nodes[sel]) { const h = G.holders(S, r).map(i => S.who[i].bel[r].n).filter(n => n != null).sort((a, b) => G.lineage(S, b).length - G.lineage(S, a).length); sel = h[0] != null ? h[0] : R.first; }
  const path = sel != null && S.nodes[sel] ? G.lineage(S, sel) : []; let was = null;
  const steps = path.map((n, i) => { const tx = plain(n.v), html = was ? diff(was, tx) : esc(tx); was = tx; const day = n.day !== S.day ? G.DOW[n.day % 7] + ' ' : ''; const src = n.how === 'whisper' ? 'You whispered it' : n.how === 'saw' ? 'Saw it' : n.how === 'act' ? 'Drew a conclusion' : n.how === 'own' ? 'Has told it so often that it’s now true' : n.how === 'overheard' ? 'Overheard ' + nm(n.from) : 'Heard it from ' + nm(n.from);
    return `<div class="step">${img(n.who, 1)}<div><small>${Nm(n.who)}, ${day}${hm(n.t)}. ${src}</small><q>${html}</q>${n.ch.map(q => `<span class="ch">${Nm(q.who)} ${esc(q.note)}.</span>`).join('')}</div></div>`; }).join('');
  return [['a', `<h2 style="border-left:8px solid ${R.col};padding-left:12px">${esc(vs[0] ? vs[0][0] : plain(R.v))}</h2><p><b>${R.by === 'whisper' ? 'What you said:' : 'What was seen:'}</b> ${esc(plain(R.v))}<br><b>The truth:</b> ${esc(R.truth)}</p>`],
   ['v', vs.length ? `<h3>Who believes what</h3>${vs.map(([t, ids]) => `<div class="row" style="gap:2px;margin:0 0 2px">${ids.map(i => `<button class="face" style="padding:0" data-who="${i}" aria-label="${nm(i)}"><img src="${FACE[i]}" alt="" style="width:36px;height:36px"></button>`).join('')}</div><p>${esc(t)}.</p>`).join('')}` : '<p class="mute">Nobody believes it any more.</p>'],
   ['t', Object.keys(first).length > 1 ? `<h3>How it spread</h3>${tree(r, first, sel)}<p class="sm mute">Earlier on the left. A red line means it changed on the way. Tap a face to see the road it took to get there.</p>` : ''], ['p', path.length ? `<h3>How it got to ${nm(path[path.length - 1].who)}</h3>${steps}` : ''],
   ['x', R.acts.length ? `<h3>What it made people do</h3><ul>${R.acts.map(q => `<li>${hm(q.t)} ${esc(G.cap(q.text))}</li>`).join('')}</ul>` : ''], ['y', S.true_.filter(x => x.root === r).map(x => `<p class="true"><b>And then it was true.</b> ${esc(x.text)}</p>`).join('')]];
 },
 evening() { return evening ? nightPage() : [['a', `<h2>${G.DOW[S.day % 7]}, so far</h2><p>The evening page is written at 22:30, when the Dry Oar closes. It says what became of anything you whispered, what would have happened if you hadn’t, and what went into the diaries.</p><button data-sp="3">On to evening</button>`]]; },
 secrets() { return [['a', `<h2>Things nobody is supposed to see</h2><p class="mute">Everyone on Garrow does something when they think nobody’s looking. You find it by following them at the right hour. People who only pass by get it wrong.</p>`], ['b', S.found.map(s => { const q = G.secret(s); return `<div class="step">${img(q.who, 1)}<p>${esc(q.truth)}</p></div>`; }).join('') + (S.found.length < 14 ? `<p>${G.cap(G.num(14 - S.found.length))} left.</p>` : '<p>That’s all of them. You didn’t hear it from me.</p>')]]; },
 about() { return [['a', ABOUT]]; }
};
function tree(r, first, sel) {
  const ns = Object.values(first).map(i => S.nodes[i]), kids = {}, roots = []; for (const n of ns) { const p = n.par != null && S.nodes[n.par] ? S.nodes[n.par].who : null; if (p && first[p] !== undefined && first[p] !== n.id && first[p] < n.id) (kids[p] = kids[p] || []).push(n); else roots.push(n); }
  const row = {}; let k = 0; const walk = n => { const c = (kids[n.who] || []); if (!c.length) { row[n.who] = k++; return; } c.forEach(walk); row[n.who] = (row[c[0].who] + row[c[c.length - 1].who]) / 2; }; roots.sort((a, b) => a.id - b.id).forEach(walk);
  const abs = n => (n.day - S.roots[r].day) * 1000 + n.t, WW = 380, rank = ns.slice().sort((a, b) => abs(a) - abs(b) || a.id - b.id), x = n => 22 + rank.indexOf(n) / Math.max(1, ns.length - 1) * (WW - 44), rh = 34, HH = k * rh + 26, y = n => 20 + row[n.who] * rh; let s = '';
  for (const p in kids) for (const n of kids[p]) { const a = S.nodes[first[p]], ch = n.ch.length > 0; s += `<path d="M${x(a)} ${y(a)}C${(x(a) + x(n)) / 2} ${y(a)} ${(x(a) + x(n)) / 2} ${y(n)} ${x(n)} ${y(n)}" fill="none" stroke="${ch ? '#d8553a' : '#a99a7c'}" stroke-width="${ch ? 2.6 : 1.8}"/>`; }
  const on = sel != null && S.nodes[sel] ? S.nodes[sel].who : null; for (const n of ns) s += `<g class="n" data-tnode="${S.who[n.who].bel[r] && S.who[n.who].bel[r].n != null && !S.who[n.who].bel[r].v.no ? S.who[n.who].bel[r].n : n.id}" tabindex="0" role="button" aria-label="${nm(n.who)}, ${hm(n.t)}"><circle cx="${x(n)}" cy="${y(n)}" r="15" fill="${n.who === on ? '#eebc45' : 'var(--bg)'}" stroke="var(--line)"/><image href="${FACE[n.who]}" x="${x(n) - 14}" y="${y(n) - 14}" width="28" height="28"/></g>`;
  return `<svg class="tree" viewBox="0 0 ${WW} ${HH}">${s}<text x="10" y="${HH - 5}">${hm(S.nodes[roots[0].id].t)}</text><text x="${WW - 10}" y="${HH - 5}" text-anchor="end">${hm(ns.sort((a, b) => abs(b) - abs(a))[0].t)}</text></svg>`;
}
let shown = {}, onPage = '';
function render() {
  const k = view.page + (view.id ?? ''), el = $('#page'); if (k !== onPage) { el.innerHTML = ''; shown = {}; onPage = k; el.scrollTop = 0; }
  for (const [key, html] of pages[view.page]()) { let d = el.querySelector(`:scope>[data-k="${key}"]`); if (!d) { d = document.createElement('div'); d.dataset.k = key; el.append(d); } if (shown[key] !== html) { const f = d.contains(document.activeElement) ? [...d.querySelectorAll('button,[tabindex]')].indexOf(document.activeElement) : -1; d.innerHTML = html; shown[key] = html; if (f >= 0) { const b = d.querySelectorAll('button,[tabindex]')[f]; if (b) b.focus({preventScroll:true}); } } }
  const tab = {who:'island', story:'stories', secrets:'island'}[view.page] || view.page; document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.go === tab)); document.querySelectorAll('.bar [data-sp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sp === speed));
  $('#hm').textContent = hm(S.min); $('#dow').textContent = G.DOW[S.day % 7] + (S.day > 6 ? ', week ' + (1 + (S.day / 7 | 0)) : '');
}
function go(v) { view = v; if (v.page === 'who') { follow = v.id; free = false; if (cam.z < 1.15) zoomTo = phone() ? 1.25 : 1.6; } if (v.page === 'story') hl = v.id; render(); }
let zoomTo = null;
let tt = 0; function toast(h, s) { const e = $('#toast'); e.innerHTML = `<b>${h}</b>${esc(s)}`; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 5200 + s.length * 30); }

// ---- evening ----
$('#toast').addEventListener('click', () => $('#toast').classList.remove('on'));
let ghost = null, dies = null;
function dusk(again) {
  if (!again) { G.night(S); } evening = {day:S.day}; speed = 0; follow = null; ghost = null; $('#toast').classList.remove('on');
  const mine = S.roots.map((r, i) => i).filter(i => S.roots[i].by === 'whisper' && S.roots[i].day === S.day);
  if (fork && mine.length && fork.day === S.day) { ghost = structuredClone(fork); while (ghost.min < G.DUSK) G.step(ghost); }
  const got = IDS.slice().sort((a, b) => Object.values(S.who[b].got).reduce((x, y) => x + y, 0) - Object.values(S.who[a].got).reduce((x, y) => x + y, 0)); const last = view.page === 'who' ? view.id : null; dies = [...new Set([last, got[0], IDS[S.day * 5 % 14], IDS[(S.day * 3 + 7) % 14]].filter(Boolean))].slice(0, 3);
  if (mine.length) hl = mine[mine.length - 1]; view = {page:'evening'}; zoomTo = phone() ? .56 : .7; want = phone() ? [740, 660] : [930, 610]; free = false; if (!again) save(); render();
}
function nightPage() {
  const mine = S.roots.map((r, i) => i).filter(i => S.roots[i].by === 'whisper' && S.roots[i].day === S.day), real = S.roots.map((r, i) => i).filter(i => S.roots[i].by === 'event' && S.roots[i].day === S.day).map(i => [G.versions(S, i)[0], S.roots[i]]).filter(x => x[0] && x[0][0] !== G.cap(G.says(x[1].v)) && x[0][1].length > 1).sort((a, b) => b[0][1].length - a[0][1].length).slice(0, 3);
  const w = mine.map(r => { const R = S.roots[r], vs = G.versions(S, r), ns = S.nodes.filter(n => n && n.root === r && n.from && n.how !== 'own' && n.how !== 'act'), ch = S.nodes.filter(n => n && n.root === r).reduce((a, n) => a + n.ch.length, 0), to = S.nodes[R.first].who;
    return `<p class="then">At ${hm(R.t)} you told ${nm(to)}:</p><p class="big">${esc(plain(R.v))}</p><p class="then">${vs.length ? 'By closing time, ' + (vs[0][1].length === 1 ? 'one person was' : G.num(vs[0][1].length) + ' people were') + ' sure that:' : 'By closing time, nobody believed it.'}</p>${vs.length ? `<p class="big"><b>${esc(vs[0][0])}.</b></p>` : ''}${vs.length > 1 ? `<p class="sm">Also heard: ${vs.slice(1, 4).map(x => `“${esc(x[0])}”`).join(', ')}.</p>` : ''}<p class="sm mute">It was passed on ${G.num(ns.length)} times and changed ${G.num(ch)} times on the way.</p>${S.true_.filter(x => x.root === r).map(x => `<p class="true"><b>And then it was true.</b> ${esc(x.text)}</p>`).join('')}${R.acts.length ? `<ul>${R.acts.slice(0, 9).map(q => `<li>${esc(G.cap(q.text))}</li>`).join('')}${R.acts.length > 9 ? `<li>and ${G.num(R.acts.length - 9)} more</li>` : ''}</ul>` : ''}<p><button data-story="${r}">Follow its road</button></p>`; }).join('');
  let g = ''; if (ghost) { const key = l => l.type + l.text, A = S.log.filter(l => l.day === S.day && (l.type === 'act' || l.type === 'true')), B = ghost.log.filter(l => l.day === S.day && (l.type === 'act' || l.type === 'true')), a = new Set(A.map(key)), b = new Set(B.map(key)), only = B.filter(l => !a.has(key(l))), extra = A.filter(l => !b.has(key(l))).length;
    g = `<h3>If you’d said nothing</h3><p>I ran the same day again without your whisper, with the same dice. ${extra ? G.cap(G.num(extra)) + (extra === 1 ? ' thing' : ' things') + ' people did today wouldn’t have happened.' : 'People would have done just the same.'} ${only.length ? 'These would have happened instead:' : 'Nothing would have come in their place.'}</p>${only.length ? `<ul>${only.slice(0, 5).map(l => `<li>${esc(l.text)}</li>`).join('')}</ul>` : ''}`; }
  return [['a', `<h2>${G.DOW[S.day % 7]} night on Garrow</h2>${w || '<p>You kept quiet today. They managed.</p>'}`], ['g', g], ['r', real.length ? `<h3>Meanwhile</h3>${real.map(([v, R]) => `<p><span class="mute">What happened:</span> ${esc(R.truth)}<br><span class="mute">What they’re saying:</span> <b>${esc(v[0])}.</b></p>`).join('')}` : ''],
   ['d', `<h3>From the diaries</h3>${dies.map(i => `<p class="diary"><b>${Nm(i)}</b>${esc(S.diary[i][S.diary[i].length - 1].text)}</p>`).join('')}<p class="sm mute">Whose else?</p>${faces('diary', null, dies)}`], ['n', `<p style="margin-top:18px"><button class="gold" data-next="1">Next morning</button></p>`]];
}
function nextDay() { G.morning(S); fork = null; ghost = null; evening = null; while (S.min < 362) G.step(S); for (const i of IDS) prev[i] = [S.who[i].x, S.who[i].y]; toldTrue = S.true_.length; hl = null; speed = 1; view = {page:'island'}; save(); render(); }

// ---- the whisper ----
const NAMES = {ILL:'is ill', LOVE:'is in love', ROW:'had a quarrel', LEAVE:'is leaving', FIND:'found something', LOST:'lost something', ODD:'is up to something', SEA:'saw something at sea', OFFICIAL:'is being inspected', FOOD:'can’t cook', GOAT:'and the goat', SHORT:'the shop is running out', STORM:'the weather'};
const NEED = {ILL:'a', LOVE:'ab', ROW:'abo', LEAVE:'a', FIND:'ap', LOST:'ao', ODD:'ap', SEA:'a', OFFICIAL:'a', FOOD:'a', GOAT:'ao', SHORT:'o', STORM:''};
const THINGS = {ROW:['ladder','ham','rope','kettle','goat','cheese','lamp','net'], LOST:['cheese','hat','kettle','keys','ring','wig','spoon','coat'], GOAT:['hat','wig','rope','ham','net','coat'], SHORT:['tea','flour','soap','candles','coffee','salt']};
let w = null;
function openWhisper(to) { const r = Math.random, any = (...no) => { const a = IDS.filter(i => !no.includes(i) && i !== 'pip'); return a[r() * a.length | 0]; }; if (!w) { w = {k:'ILL', l:1, a:any(to), o:null, p:'stone'}; w.b = any(w.a, to); } if (to) w.to = to; if (!w.to || w.to === w.a) w.to = any(w.a, w.b); if (w.to === w.a) w.a = any(w.to, w.b); drawWhisper(); $('#dlg').showModal(); was = speed; speed = 0; }
let was = 1;
const vOf = () => { const n = NEED[w.k], v = {k:w.k, l:+w.l, a:n.includes('a') ? w.a : null, b:n.includes('b') ? w.b : null, o:n.includes('o') ? (THINGS[w.k].includes(w.o) ? w.o : THINGS[w.k][0]) : null, p:n.includes('p') ? w.p : null, n:1, d:null, c:1, s:null}; v.l = Math.min(v.l, G.top(v)); return v; };
function drawWhisper() {
  const n = NEED[w.k], no = w.k === 'LOVE' ? ['pip'] : []; if (no.includes(w.a)) w.a = IDS.find(i => i !== w.b && i !== w.to && i !== 'pip'); if (n.includes('b') && (w.b === w.a || no.includes(w.b))) w.b = IDS.find(i => i !== w.a && i !== w.to && i !== 'pip'); if (n.includes('a') && w.to === w.a || n.includes('b') && w.to === w.b) w.to = IDS.find(i => i !== w.a && i !== w.b && i !== 'pip');
  const v = vOf(), at = $('#dlg .dlg') ? $('#dlg .dlg').scrollTop : 0, fo = document.activeElement && document.activeElement.dataset ? JSON.stringify(document.activeElement.dataset) : '', sel = (key, list, cur, lab) => `<label>${lab} <select data-set="${key}">${list.map(([a, b]) => `<option value="${a}"${a === cur ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  $('#dlg').innerHTML = `<div class="dlg"><h2 id="dlgh">Whisper something</h2><p class="mute">It doesn’t have to be true. They won’t remember who said it.</p><div class="chips">${Object.keys(NAMES).map(k => `<button data-kind="${k}" aria-pressed="${k === w.k}">${n && 'SHORT STORM'.includes(k) ? esc(NAMES[k]) : '… ' + esc(NAMES[k])}</button>`).join('')}</div>
   ${n.includes('a') ? `<h3>About whom?</h3>${faces('wa', w.a, no)}` : ''}${n.includes('b') ? `<h3>And whom?</h3>${faces('wb', w.b, no.concat(w.a))}` : ''}${n.includes('o') || n.includes('p') ? `<h3>${n.includes('p') ? 'Where?' : 'What?'}</h3><div class="row">${n.includes('o') ? sel('o', THINGS[w.k].map(x => [x, x]), v.o, 'Thing') : ''}${n.includes('p') ? sel('p', Object.keys(G.PLACES).map(x => [x, G.PLACES[x]]), v.p, 'Place') : ''}</div>` : ''}
   <h3><label for="lv">How far do you want to go?</label></h3><input id="lv" type="range" min="0" max="${G.top(v)}" value="${v.l}"><div class="ends"><span>hardly anything</span><span>quite far enough</span></div><h3>Whisper it to</h3>${faces('wt', w.to, [n.includes('a') ? w.a : '', n.includes('b') ? w.b : ''])}</div>
   <div class="foot"><p class="big">“${esc(plain(v))}”</p><div class="row"><button class="gold" data-send="1">Whisper it to ${nm(w.to)}</button><button data-close="1">Keep quiet</button></div></div>`;
  $('#dlg .dlg').scrollTop = at; if (fo && fo !== '{}') { const b = [...$('#dlg').querySelectorAll('button,select')].find(x => JSON.stringify(x.dataset) === fo); if (b) b.focus({preventScroll:true}); }
}
$('#dlg').addEventListener('input', e => { if (e.target.id === 'lv') { w.l = +e.target.value; $('#dlg .big').textContent = `“${typo(plain(vOf()))}”`; } else if (e.target.dataset.set) { w[e.target.dataset.set] = e.target.value; $('#dlg .big').textContent = `“${typo(plain(vOf()))}”`; } });
$('#dlg').addEventListener('close', () => { if (!evening) speed = was || 1; render(); });
$('#dlg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { if (e.target === $('#dlg')) $('#dlg').close(); return; } const d = b.dataset; if (d.kind) { w.k = d.kind; w.l = 1; } else if (d.wa) w.a = d.wa; else if (d.wb) w.b = d.wb; else if (d.wt) w.to = d.wt; else if (d.close) return $('#dlg').close(); else if (d.send) { if (!S.roots.some(r => r.by === 'whisper' && r.day === S.day)) fork = structuredClone(S); const r = G.whisper(S, w.to, vOf()); hl = r; const to = w.to; w = null; save(); $('#dlg').close(); go({page:'who', id:to}); if (!phone()) toast(`${G.cap(P[to].name)} heard you`, 'See where it goes under Stories.'); return; } drawWhisper(); });
function tryWhisper(to) { if (evening) { toast('Too late today', 'They’re all in bed. Try again in the morning.'); return; } openWhisper(to); }

document.addEventListener('click', e => { const b = e.target.closest('button,[data-tnode]'); if (!b || b.closest('dialog')) return; const d = b.dataset;
  if (d.go) go({page:d.go}); else if (d.sp != null) { if (evening) { if (+d.sp) nextDay(); } else { speed = +d.sp; render(); } } else if (d.whisper || b.id === 'whisper') tryWhisper(); else if (d.whisperto) tryWhisper(d.whisperto); else if (d.follow) { follow = follow === view.id ? null : view.id; free = false; render(); }
  else if (d.who) go({page:'who', id:d.who}); else if (d.tnode) { view = {...view, node:+d.tnode}; render(); } else if (d.story) go({page:'story', id:+d.story, node:d.node ? +d.node : null}); else if (d.diary) { dies.push(d.diary); render(); } else if (d.next) nextDay(); else if (d.afresh) { begin(true); hl = null; speed = 1; save(); go({page:'island'}); } });
document.addEventListener('keydown', e => { if (e.target.matches('input,select') || $('#dlg').open) return; if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.tnode) { e.preventDefault(); view = {...view, node:+e.target.dataset.tnode}; render(); } else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); if (!evening) { speed = speed ? 0 : 1; render(); } } });

const ABOUT = `<h2>How it works</h2>
<p>No language model writes any of this. Every line was written beforehand, and the rest is rules.</p>
<h3>What a story is</h3><p>A story on Garrow isn’t a sentence. It’s a small record: what kind of thing, about whom, with whom, where, how many, how sure, and how bad, on a ladder of five rungs. “Wilf has a cold” is rung two of illness. Rung five is a funeral. Whoever is speaking turns the record into a sentence in their own way, and that is where it gets damaged.</p>
<p>Everybody damages it differently. Tobit’s numbers grow. Jory leaves out everything but the verb. The Reverend softens it, Osric hears a death in it, Mabel gets the person wrong. Fenwick, who worked beside a foghorn, hears “gold” when you say “a cold”, so an illness can turn into a treasure hunt between one bench and the next.</p>
<h3>Why it gets out of hand</h3><p>I expected the fun to be in the wording. It turned out to be in the soup. When people believe something, they do something about it, and everybody who sees them do it takes that as proof. Someone carries soup to Wilf, two people see the soup, and now there are three who know he’s ill. After the third pot, Wilf lies down.</p>
<p>The sociologist Robert Merton described this in 1948. In his example, a sound bank is ruined by a rumour that it is ruined, because everyone hurries to take their money out. He called it a self-fulfilling prophecy: a false idea that brings about the behaviour that makes it true.<sup>1</sup> On Garrow, try telling somebody that the shop is short of tea.</p>
<h3>What’s borrowed from real research</h3><p>In the 1940s Gordon Allport and Leo Postman had people describe a picture to one another down a line. They reported that about 70 per cent of the details were gone after five or six tellings, and named three things that happen on the way: levelling (it gets shorter), sharpening (a few details stand out), and assimilation (it bends towards what the teller already thinks).<sup>2</sup> Jory levels, Dorrit sharpens, Osric and Hester assimilate. They also warned that a laboratory isn’t a village, and neither is this: how often each islander does it is my guess, tuned until the days were interesting.</p>
<h3>If you’d said nothing</h3><p>Every chance on the island is worked out from the day, the minute and who is involved. So the page can run the same day twice, with your whisper and without, and any difference between the two is your doing.</p>
<h3>Start again</h3><p>Garrow remembers its days in this browser: diaries, grudges and who has been found out. You can also begin with a fresh island.</p><p><button data-afresh="1">A fresh island</button></p>
<h3>Sources</h3><ol class="sm"><li>Robert K. Merton, “The Self-Fulfilling Prophecy”, <i>The Antioch Review</i> 8 (1948). <a href="https://entrepreneurscommunicate.pbworks.com/f/Merton.%2BSelf%2BFulfilling%2BProfecy.pdf">Text</a>.</li><li>Gordon W. Allport and Leo Postman, “The Basic Psychology of Rumor”, <i>Transactions of the New York Academy of Sciences</i> 8 (1945). <a href="https://www.romolocapuano.com/wp-content/uploads/2018/08/AllportPostmanThe-BasicRumorOfPsychology.pdf">Text</a>.</li></ol>`;

// ---- the clock ----
let last = 0, slowR = 0;
function one() { for (const i of IDS) { prev[i][0] = S.who[i].x; prev[i][1] = S.who[i].y; } G.step(S);
  while (toldTrue < S.true_.length) { const x = S.true_[toldTrue++]; if (speed < 3) toast('A rumour just came true', x.text); }
  if (follow) { const s = S.who[follow].secret; if (s && !S.found.includes(s) && S.who[follow].at === G.secret(s).place) { S.found.push(s); toast('Nobody was supposed to see that', G.secret(s).truth); } }
  if (S.min >= G.DUSK) dusk(); }
function loop(ms) {
  const dt = Math.min(.1, (ms - last) / 1000); last = ms; let n = 0;
  if (speed && !evening) { if (speed === 3) { for (let i = 0; i < 6 && !evening; i++) one(); acc = 0; } else { const talk = follow && S.who[follow].conv; acc += dt * (speed === 2 ? 9 : talk ? .55 : 1.8); while (acc >= 1 && !evening && n++ < 4) { acc -= 1; one(); } } }
  if (zoomTo) { cam.z += (zoomTo - cam.z) * Math.min(1, dt * 4); if (Math.abs(zoomTo - cam.z) < .01) zoomTo = null; } if (want && !free) { const k = Math.min(1, dt * 3.5); cam.x += (want[0] - cam.x) * k; cam.y += (want[1] - cam.y) * k; if (!follow && Math.hypot(want[0] - cam.x, want[1] - cam.y) < 2) want = null; } else if (!follow) want = null;
  frame(calm ? 0 : ms / 1000); if (++tick % 20 === 0) render(); requestAnimationFrame(loop);
}
size(); addEventListener('resize', size); base = G.ground(phone() ? 1.3 : 2); trees(); portraits(); begin(false); cam.z = phone() ? .56 : Math.max(zmin(), .7); cam.x = phone() ? 740 : 930; cam.y = phone() ? 660 : 610; render(); addEventListener('pagehide', save);
if (document.fonts) document.fonts.load('15px Vollkorn'); requestAnimationFrame(t => { last = t; loop(t); });
window.__garrow = {get S() { return S; }, go, set speed(v) { speed = v; }, get speed() { return speed; }, cam, set hl(v) { hl = v; }, one, get evening() { return evening; }};
})(globalThis.Garrow);
