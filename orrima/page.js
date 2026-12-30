// Orrima: the page. The dial, the knobs, the subtitles, the paper and the post.
(function () {
'use strict';
const $ = id => document.getElementById(id), O = Orrima, W = OWords, ST = OStations, F = OFax, { Receiver, BANDS, strength, place } = OReceiver, clamp = O.clamp; OSpeech.setDictionary(OEnglish);
const rx = window.orrimaRadio = new Receiver(), store = (() => { try { return JSON.parse(localStorage.getItem('orrima')) || {}; } catch (e) { return {}; } })(); for (const k of ['heard', 'secs', 'cards']) store[k] = store[k] || {};
const save = () => { try { localStorage.setItem('orrima', JSON.stringify(store)); } catch (e) {} }; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
let last = { mw: 648, sw: 6120 };

// ---------- the dial ----------
const X = f => { const B = BANDS[rx.band]; return .045 + .91 * (f - B.lo) / (B.hi - B.lo); }, Fx = x => { const B = BANDS[rx.band]; return clamp(B.lo + (x - .045) / .91 * (B.hi - B.lo), B.lo, B.hi); };
function drawDial() {
  const w = $('glass').clientWidth, h = $('glass').clientHeight, B = BANDS[rx.band], mw = rx.band === 'mw', small = w < 520, y0 = h - 52, o = []; $('dial').setAttribute('viewBox', `0 0 ${w} ${h}`);
  const st = mw ? 10 : 5, big = mw ? 100 : 50; o.push(`<path class="tk" d="M${w * .045} ${y0}H${w * .955}" stroke-width="1.5"/>`);
  for (let f = Math.ceil(B.lo / st) * st; f <= B.hi; f += st) { const x = X(f) * w, l = f % big === 0 ? 14 : f % (big / 2) === 0 ? 9 : 5; if (small && l === 5 && mw && (f / st) % 2) continue; o.push(`<path class="tk" d="M${x.toFixed(1)} ${y0}v${-l}" stroke-width="${l === 14 ? 2 : 1}"/>`); if (f % (mw ? (small ? 200 : 100) : small ? 100 : 50) === 0) o.push(`<text x="${x}" y="${y0 + 20}" text-anchor="middle" font-size="15" font-weight="600">${f}</text>`); }
  o.push(`<text x="${w * .045}" y="${h - 11}" font-size="14">${BANDS[rx.band].name}, kHz</text><text x="${w * .955}" y="${h - 11}" font-size="14" text-anchor="end">Made in Telva</text>`);
  const row = {}; ST.STATIONS.filter(s => !!s.sw === !mw && s.dial).forEach((s, i) => { const x = X(s.f) * w, y = 38 + (i % 3) * 33, fs = small ? 16 : 19, len = s.dial.length * fs * .64, a = x < len / 2 + (small ? 26 : 14) ? 'start' : x > w - len / 2 - 14 ? 'end' : 'middle', tx = a === 'start' ? x + 7 : a === 'end' ? x - 7 : x; o.push(`<path class="tk" d="M${x} ${a === 'middle' ? y + 6 : y - 14}V${y0 - 17}" stroke-width="1" opacity=".55"/><text x="${tx}" y="${y}" text-anchor="${a}" font-size="${fs}" font-weight="700" letter-spacing=".5">${s.dial}</text>`); });
  $('dial').innerHTML = o.join(''); needle();
}
const fmt = f => rx.band === 'mw' ? Math.round(f) : f.toFixed(2);
function needle() { $('needle').style.left = X(rx.f) * 100 + '%'; $('fread').textContent = fmt(rx.f) + ' kHz'; const B = BANDS[rx.band]; for (const [id, per] of [['ktune', 60], ['kfine', 2.5]]) { const k = $(id); k.firstChild.style.rotate = (rx.f / per * 360) % 360 + 'deg'; k.setAttribute('aria-valuemin', B.lo); k.setAttribute('aria-valuemax', B.hi); k.setAttribute('aria-valuenow', rx.f.toFixed(2)); } }
let glide = null; function tune(f, keep) { if (!keep) stopGlide(); const B = BANDS[rx.band]; rx.f = clamp(f, B.lo, B.hi); last[rx.band] = rx.f; needle(); if (rx.on) rx.tick(); }
function stopGlide() { cancelAnimationFrame(glide); glide = null; }
function glideTo(f, ms) { stopGlide(); const a = rx.f, t0 = performance.now(); if (calm) ms = 1; const go = t => { const u = clamp((t - t0) / ms, 0, 1), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); tune(a + (f - a) * e, true); glide = u < 1 ? requestAnimationFrame(go) : null; }; glide = requestAnimationFrame(go); }
const bandStations = () => ST.STATIONS.filter(s => !!s.sw === (rx.band === 'sw') && strength(s, rx.now()) > .05).map(s => ({ s, f: place(s, rx.now()) })).sort((a, b) => a.f - b.f);
function settle() { let b = null; for (const x of bandStations()) if (!x.s.usb && Math.abs(x.f - rx.f) < 1.7 && (!b || Math.abs(x.f - rx.f) < Math.abs(b.f - rx.f))) b = x; if (b) glideTo(b.f, 220); }
function setBand(b, f) { if (rx.band !== b) { stopGlide(); rx.band = b; rx.f = f || last[b]; document.querySelectorAll('[data-b]').forEach(e => e.setAttribute('aria-pressed', e.dataset.b === b)); drawDial(); if (rx.on) rx.tick(); } else if (f) tune(f); }
function seek(d) { const L = bandStations(); if (!L.length) return; const c = d > 0 ? L.find(x => x.f > rx.f + .9) || L[0] : [...L].reverse().find(x => x.f < rx.f - .9) || L[L.length - 1]; glideTo(c.f, 260 + Math.min(1100, Math.abs(c.f - rx.f) * (rx.band === 'mw' ? 4 : 9))); }
document.querySelectorAll('[data-b]').forEach(e => e.addEventListener('click', () => setBand(e.dataset.b))); $('up').addEventListener('click', () => seek(1)); $('down').addEventListener('click', () => seek(-1));
{ const g = $('glass'); let held = null; const at = e => { const r = g.getBoundingClientRect(); return Fx((e.clientX - r.left) / r.width); };
  g.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, f: rx.f, near: Math.abs(e.clientX - g.getBoundingClientRect().left - X(rx.f) * g.clientWidth) < 26, moved: false }; if (e.pointerType === 'mouse') g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (!held) return; if (!held.moved && Math.abs(e.clientX - held.x) < 4) return; if (!held.moved) { held.moved = true; try { g.setPointerCapture(e.pointerId); } catch (_) {} } tune(held.near ? Fx(X(held.f) + (e.clientX - held.x) / g.clientWidth) : at(e)); });
  g.addEventListener('pointerup', e => { if (held && held.moved) settle(); held = held && held.moved ? 0 : null; }); g.addEventListener('pointercancel', () => { held = null; });
  g.addEventListener('click', e => { if (held === 0) { held = null; return; } held = null; const f = at(e); let b = null; const px = (BANDS[rx.band].hi - BANDS[rx.band].lo) / .91 / g.clientWidth; for (const x of bandStations()) if (x.s.dial && Math.abs(x.f - f) < px * 26 && (!b || Math.abs(x.f - f) < Math.abs(b - f))) b = x.f; glideTo(b || f, 420); });
}
function knob(id, get, set, done) {
  const k = $(id); let a0 = null; const ang = e => { const r = k.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  k.addEventListener('pointerdown', e => { a0 = ang(e); k.setPointerCapture(e.pointerId); }); k.addEventListener('pointermove', e => { if (a0 === null) return; const a = ang(e); let d = a - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; a0 = a; set(d / 2 / Math.PI); });
  for (const n of ['pointerup', 'pointercancel']) k.addEventListener(n, () => { if (a0 !== null && done) done(); a0 = null; }); k.addEventListener('wheel', e => { e.preventDefault(); set(clamp(-e.deltaY, -60, 60) / 1500); if (done) { clearTimeout(k.t); k.t = setTimeout(done, 350); } }, { passive: false });
  k.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 8, PageDown: -8 }[e.key]; if (d) { e.preventDefault(); set(d / 60 * (id === 'kvol' ? 3 : 1)); } });
}
knob('ktune', 0, d => tune(rx.f + d * 60), settle); knob('kfine', 0, d => tune(rx.f + d * 2.5)); const vol = v => { rx.setVolume(clamp(v, 0, 1)); $('kvol').firstChild.style.rotate = -140 + rx.volume * 280 + 'deg'; $('kvol').setAttribute('aria-valuenow', Math.round(rx.volume * 100)); }; knob('kvol', 0, d => vol(rx.volume + d * 1.28)); vol(.8);
let first = true;
async function power(on) { $('power').setAttribute('aria-pressed', on); $('power').textContent = on ? 'Off' : 'Turn on'; $('set').classList.toggle('on', on); if (on && first && !hashF) { const f = rx.f; if (!calm) { tune(f - 62); setTimeout(() => glideTo(f, 2300), 250); } } first = false; await rx.power(on); }
$('power').addEventListener('click', () => power(!rx.on));

// ---------- the tuning eye ----------
const ec = $('eye').getContext('2d'); let eye = 0;
function drawEye() { const g = ec, r = 112; eye += ((rx.on ? rx.level : 0) - eye) * .16; g.clearRect(0, 0, 224, 224); g.fillStyle = '#07110f'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill(); if (rx.on) { const half = (1 - Math.min(1, eye * 1.06)) * 1.15 + .02, gr = g.createRadialGradient(r, r, 30, r, r, 104); gr.addColorStop(0, '#58f0a0'); gr.addColorStop(.7, '#2fc97c'); gr.addColorStop(1, '#0f6b45'); g.fillStyle = gr; g.beginPath(); g.moveTo(r, r); g.arc(r, r, 104, Math.PI / 2 + half, Math.PI * 2.5 - half); g.closePath(); g.fill(); } g.fillStyle = '#10100d'; g.beginPath(); g.arc(r, r, 32, 0, 7); g.fill(); g.strokeStyle = '#ffffff22'; g.lineWidth = 5; g.beginPath(); g.arc(r, r, 82, 3.6, 4.5); g.stroke(); }

// ---------- subtitles ----------
let shown = '', showOr = store.or !== false, showEn = store.en !== false;
const garble = (s, q, seed) => q > .55 ? s : [...s].map((c, i) => c === ' ' || O.hash(seed + i) / 4294967296 < q * 1.7 ? c : '·').join('');
function capNow(p, u) { let c = null; for (const x of p.caps) { if (x.t > u) break; if (u < x.t + x.d + (x.note ? .5 : 2.2)) c = x; } return c; }
function subtitles(ms) {
  const b = rx.on ? rx.best : null, l = O.local(ms); let key, html;
  if (!b) { const near = rx.on && Object.values(rx.ch).some(c => c.st.usb && Math.abs(c.d) < 3 && c.s > .05); key = 'off' + rx.on + near; html = `<p class="note">${!rx.on ? 'The set is cold. Turn it on.' : near ? 'Someone’s there, but the pitch is wrong. Turn the fine tuning slowly.' : 'Only static here.'}</p>`; }
  else { const p = ST.programme(b.st.id, ms), u = (ms - p.t0) / 1000, c = capNow(p, u), qb = Math.round(rx.q * 7) / 7; key = [b.st.id, p.t0, c && c.t, c && c.or, qb > .55 ? 1 : qb, showOr, showEn].join('|');
    if (!c) html = `<p class="note">${esc(p.en)}</p>`; else if (c.note) html = `<p class="note">${esc(cap(c.note))}</p>`;
    else { const seed = p.t0 + c.t, solo = !c.or; html = (c.or && showOr ? `<p class="or" lang="art">${c.w ? `<small class="on2" style="font-size:.6em;color:var(--mute)">${esc(c.w)}: </small>` : ''}${c.or.split(' ').map((w, i) => { const g = garble(w, qb, seed + '/' + i), m = W.look(w); return m && qb > .3 ? `<span tabindex="0" data-w="${esc(w.replace(/[^A-Za-z]/g, ''))}">${esc(g)}</span>` : esc(g); }).join(' ')}</p>` : '') + (c.en && (showEn || solo) ? `<p class="en${solo || !showOr ? ' solo' : ''}">${esc(garble(c.en, qb, seed))}</p>` : '') + (b.st.id === 'knit' && c.or && !c.en && showEn ? '<p class="en">The interpreter shrugs. They’re just numbers.</p>' : ''); } }
  if (key !== shown) { shown = key; $('line').innerHTML = html; }
  const s1 = b ? `<b>${esc(b.st.name)}</b>, ${esc(lc(b.st.en))}` : rx.on ? '' : ''; if ($('stn').innerHTML !== s1) $('stn').innerHTML = s1;
  const w = O.weather(ms), s2 = `${O.hhmm(Math.floor(l.s / 60) * 60)} in Orrima. ${w.alt > 0 ? 'Day' : w.alt > -8 ? 'Twilight' : 'Night'}, wind ${O.dir(w.from)[1]} ${w.bf}${w.fog ? ', fog' : w.snow ? ', snow' : w.rain ? ', rain' : ''}`; if ($('when').textContent !== s2) $('when').textContent = s2;
}
const cap = s => s[0].toUpperCase() + s.slice(1), lc = s => /^(Ema|Bell|No|Telva|The Overseas)/.test(s) ? s.replace(/^The /, 'the ') : s[0].toLowerCase() + s.slice(1);
const mean = e => { const w = e.target.dataset && e.target.dataset.w; if (w) $('mean').innerHTML = `<b>${esc(w.toLowerCase())}</b>: ${esc(W.look(w))}`; }; for (const n of ['click', 'pointerover', 'focusin']) $('line').addEventListener(n, mean);
const toggles = () => { $('tor').setAttribute('aria-pressed', showOr); $('ten').setAttribute('aria-pressed', showEn); store.or = showOr; store.en = showEn; save(); shown = ''; }; $('tor').addEventListener('click', () => { showOr = !showOr; if (!showOr) showEn = true; toggles(); }); $('ten').addEventListener('click', () => { showEn = !showEn; if (!showEn) showOr = true; toggles(); }); toggles();
$('words').innerHTML = ['ru', 'lo', 'sen', 'zo', 'di', 'kena', 'hesha', 'pishi', 'mumo', 'wina', 'belu', 'goma', 'ayomu', 'ahuvo', 'hama', 'shay'].map(w => `<div><dt>${w}</dt><dd>${esc(W.LEX[w])}</dd></div>`).join('');

// ---------- pictures by radio ----------
let stopFax = null, faxT0 = 0, pc = $('paper').getContext('2d'), img = pc.createImageData(600, 420), sum = new Float32Array(252000), cnt = new Uint16Array(252000), dirty = false; const PAPER = [244, 239, 223], INK = [34, 30, 26];
function blank() { sum.fill(0); cnt.fill(0); for (let i = 0; i < 252000; i++) img.data.set([...PAPER, 255], i * 4); pc.putImageData(img, 0, 0); } blank();
function fax(ms) {
  const near = rx.on && rx.band === 'sw' && Math.abs(rx.f - 6290) < 3; if (near && !stopFax) { const dec = new F.Decoder(rx.ctx.sampleRate); let at = null; stopFax = rx.listen((x, t) => { const sr = rx.ctx.sampleRate; if (at === null || Math.abs(t - at) > .01) { dec.c = 0; } at = t + x.length / sr; const c0 = dec.c, base = rx.base + t * 1000, p = ST.slot('fax', rx.now()); if (p.t0 !== faxT0) { if (base + 500 > p.t0) { blank(); faxT0 = p.t0; } }
      dec.feed(x, (g, i) => { const u = (base + ((i - c0) / sr - dec.delay) * 1000 - faxT0) / 1000 - F.HEAD; if (u < 0) return; const l = Math.floor(u / F.LINE); if (l >= F.H) return; const k = l * F.W + Math.min(F.W - 1, Math.floor((u / F.LINE - l) * F.W)); sum[k] += g; cnt[k]++; const v = sum[k] / cnt[k] / 255; img.data[k * 4] = INK[0] + (PAPER[0] - INK[0]) * v; img.data[k * 4 + 1] = INK[1] + (PAPER[1] - INK[1]) * v; img.data[k * 4 + 2] = INK[2] + (PAPER[2] - INK[2]) * v; }); dirty = true; }); }
  if (!near && stopFax) { stopFax(); stopFax = null; } if (dirty) { pc.putImageData(img, 0, 0); dirty = false; }
  if (near) { $('faxbox').hidden = false; $('pair').hidden = false; const p = ST.programme('fax', ms), u = (ms - p.t0) / 1000, L = Math.floor((u - F.HEAD) / F.LINE), nx = O.hhmm(O.local(p.t1).s), t = u < F.HEAD ? 'That warble means a picture is coming.' : L < F.H ? `Line ${L + 1} of ${F.H}. ${Math.abs(rx.f - 6290) > .06 ? 'If it’s all grey or black, the fine tuning is off.' : ''}` : `That was the whole sheet. The next one starts at ${nx}.`; $('faxh').textContent = p.sheet.info[0][0] + p.sheet.info[0].slice(1).toLowerCase() + ': ' + p.sheet.info[1]; if ($('faxp').textContent !== t) $('faxp').textContent = t; }
}
const dl = (url, name) => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); };
$('keep').addEventListener('click', () => $('paper').toBlob(b => { const u = URL.createObjectURL(b); dl(u, 'orrima-picture.png'); setTimeout(() => URL.revokeObjectURL(u), 4000); })); $('clean').addEventListener('click', blank);

// ---------- squared paper ----------
let sq = [], kday = null;
function knit(ms) { const day = O.local(ms).day; if (kday !== day) { kday = day; if (!store.knit || store.knit.day !== day) store.knit = { day, c: '.'.repeat(81) }; $('sq').innerHTML = ''; sq = []; for (let i = 0; i < 81; i++) { const b = document.createElement('button'); b.setAttribute('aria-label', `Row ${Math.floor(i / 9) + 1}, stitch ${i % 9 + 1}`); b.setAttribute('aria-pressed', store.knit.c[i] === '#'); b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); store.knit.c = sq.map(x => x.getAttribute('aria-pressed') === 'true' ? '#' : '.').join(''); save(); told(); }); $('sq').append(b); sq.push(b); } told(); }
  if ((rx.best && rx.best.st.id === 'knit') || store.knit.c.includes('#')) { $('knitbox').hidden = false; $('pair').hidden = false; } }
function told() { const { key, pic } = ST.pattern(rx.now()), ok = store.knit.c === pic.join(''); $('knitp').innerHTML = ok ? `<b style="color:var(--acc)">${cap(key)}</b>: ${esc(W.LEX[key].split(/[,(]/)[0].trim())}. That’s today’s pattern. Tomorrow there’s another.` : 'Nine by nine, she says, and then nine rows of numbers. Every row adds up to nine.'; }
$('wipe').addEventListener('click', () => { sq.forEach(b => b.setAttribute('aria-pressed', false)); store.knit.c = '.'.repeat(81); save(); told(); });

// ---------- the log and the post ----------
const HINT = { lights: 'Far left on medium wave: one letter at a time.', one: 'Medium wave, and hard to miss.', two: 'Medium wave, just past 800.', goma: 'Medium wave, and it’s in a good mood.', beyma: 'Medium wave, towards the right. Somebody’s kitchen.', boat: 'Medium wave, far right, never quite in the same place. Evenings and nights only.', time: 'Short wave. It ticks.', knit: 'Short wave, not printed on the dial. Numbers.', abroad: 'Short wave, in English.', coast: 'Short wave. They sound like ducks until you fine-tune.', fax: 'Short wave, far right. It isn’t broken.' };
let all = false, logKey = '';
function log(ms) {
  const key = ST.STATIONS.map(s => { const n = ST.slot(s.id, ms); return [s.id, n.t0, !!store.heard[s.id], (store.secs[s.id] || 0) >= 30, !!store.cards[s.id]].join(); }).join('|') + all; if (key === logKey) return; logKey = key;
  $('log').innerHTML = ST.STATIONS.map(s => { const known = all || store.heard[s.id], n = ST.slot(s.id, ms), nx = ST.slot(s.id, n.t1 + (s.id === 'one' ? 6e3 : 5)), c = store.cards[s.id]; return `<li><button class="fq" data-t="${s.id}" ${known ? '' : 'disabled'} aria-label="${known ? 'Tune to ' + s.f : 'Not found yet'}">${known ? s.f : '· · ·'}</button><div><div class="nm">${known ? `${esc(s.name)}${s.id === 'boat' ? '' : ''}` : ''}</div><div class="on2">${known ? `${esc(s.en)}. ${n.en === nx.en ? `Now: ${esc(lcf(n.en))}` : `Now: ${esc(lcf(n.en))}. At ${O.hhmm(O.local(nx.t0 + 5e3).s)}: ${esc(lcf(nx.en))}`}` : esc(HINT[s.id])}</div></div><div class="act">${c ? `<button class="thumb" data-c="${s.id}" aria-label="Card from ${esc(s.name)}">${cardOf(s.id)}</button>` : (store.secs[s.id] || 0) >= 30 ? `<button data-r="${s.id}">Write to them</button>` : ''}</div></li>`; }).join('');
}
const lcf = s => /^(Ema|Kapu|“)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const cardOf = id => { const s = ST.byId[id], c = store.cards[id], l = O.local(c.ms); return OCards.card({ id, name: s.name, f: s.f, title: c.title, time: O.hhmm(Math.floor(l.s / 60) * 60), date: l.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }), pic: id === 'knit' && store.knit && store.knit.day === l.day && store.knit.c === ST.pattern(c.ms).pic.join('') ? ST.pattern(c.ms).pic : id === 'knit' ? c.pic : null }); };
$('log').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { const s = ST.byId[b.dataset.t]; setBand(s.sw ? 'sw' : 'mw'); if (!rx.on) { hashF = true; tune(place(s, rx.now())); power(true); } else glideTo(place(s, rx.now()), 700); $('set').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); } if (b.dataset.r) report(b.dataset.r); if (b.dataset.c) showCard(b.dataset.c); });
let open = null;
function report(id) {
  const s = ST.byId[id], h = store.heard[id], right = h.title, pool = [...new Set(ST.STATIONS.filter(x => x.id !== id).map(x => x.id === 'one' ? 'Lost and found' : ST.slot(x.id, h.ms).en).concat(['Tides and ferries', 'Shipping report', 'The news in brief', 'A football match, live', 'Advice about soup']))].filter(x => x !== right && !/^(Nothing|Interval)/.test(x)), r = O.rng('q' + id + h.ms), opt = r.shuffle([right, ...r.shuffle(pool).slice(0, 2)]);
  $('dh').textContent = `Dear ${s.name},`; $('dp').textContent = `I heard you on ${s.f} kilohertz at ${O.hhmm(Math.floor(O.local(h.ms).s / 60) * 60)}. You were broadcasting…`; $('cardpic').hidden = $('dsave').hidden = true; $('opts').innerHTML = opt.map(o => `<button>${esc(o)}</button>`).join('');
  [...$('opts').children].forEach((b, i) => b.addEventListener('click', () => { if (opt[i] === right) { store.cards[id] = { ms: h.ms, title: right }; if (id === 'knit' && store.knit && store.knit.c === ST.pattern(h.ms).pic.join('')) store.cards[id].pic = ST.pattern(h.ms).pic; save(); logKey = ''; showCard(id, true); } else { $('dh').textContent = 'They wrote back'; $('dp').textContent = `“Zo. That wasn’t us. But it was kind of you to write. Listen a little longer and try again.”`; $('opts').innerHTML = ''; store.secs[id] = 10; save(); logKey = ''; } })); $('dlg').showModal();
}
function showCard(id, fresh) { open = id; $('dh').textContent = fresh ? 'There’s post' : ST.byId[id].name; $('dp').textContent = fresh ? (Object.keys(store.cards).length === 11 ? 'That’s all eleven. In Orrima they’d say: ahuvo sana, usha sana. Good radio, good ears.' : `Card ${Object.keys(store.cards).length} of 11.`) : ''; $('opts').innerHTML = ''; $('cardpic').innerHTML = cardOf(id); $('cardpic').hidden = $('dsave').hidden = false; if (!$('dlg').open) $('dlg').showModal(); }
$('dsave').addEventListener('click', () => { const u = URL.createObjectURL(new Blob([cardOf(open)], { type: 'image/svg+xml' })), i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 960; c.height = 600; c.getContext('2d').drawImage(i, 0, 0, 960, 600); dl(c.toDataURL('image/png'), `orrima-${open}.png`); URL.revokeObjectURL(u); }; i.src = u; });
$('dclose').addEventListener('click', () => $('dlg').close()); $('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('showall').addEventListener('click', () => { all = !all; $('showall').textContent = all ? 'Hide the ones I haven’t found' : 'Show me every station'; logKey = ''; });
$('link').addEventListener('click', async () => { const u = location.href.split('#')[0] + '#' + (rx.band === 'mw' ? Math.round(rx.f) : +rx.f.toFixed(2)); try { await navigator.clipboard.writeText(u); $('link').textContent = 'Copied'; } catch (e) { location.hash = u.split('#')[1]; $('link').textContent = 'It’s in the address bar'; } setTimeout(() => { $('link').textContent = 'Copy a link to this spot on the dial'; }, 2500); });

// ---------- another hour of the day ----------
function hourLabel() { const l = O.local(rx.now()); $('clab').textContent = rx.shift ? `You’re listening to a recording: today at ${O.hhmm(Math.floor(l.s / 60) * 60)}, Orriman time` : `Live, ${O.hhmm(Math.floor(l.s / 60) * 60)} Orriman time. Slide to hear another hour of today`; $('live').hidden = !rx.shift; if (!rx.shift || document.activeElement !== $('hour')) $('hour').value = Math.round(l.s / 60); }
$('hour').addEventListener('change', () => { const n = Date.now(), l = O.local(n); rx.setShift(O.utcOf(l.day, $('hour').value * 60) - n); hourLabel(); }); $('live').addEventListener('click', () => { rx.setShift(0); hourLabel(); });

// ---------- everything that happens by itself ----------
let hashF = null; { const f = parseFloat(location.hash.slice(1)); if (f) for (const b in BANDS) if (f >= BANDS[b].lo && f <= BANDS[b].hi) { setBand(b); rx.f = f; hashF = true; } }
let lastT = performance.now(); setInterval(() => { const ms = rx.now(), t = performance.now(), dt = Math.min(2, (t - lastT) / 1000); lastT = t; if (rx.on && rx.best && rx.q > .4) { const id = rx.best.st.id; store.secs[id] = (store.secs[id] || 0) + dt; if (store.secs[id] > 4 && !store.cards[id]) { const n = ST.slot(id, ms); if (!store.heard[id] || ms - n.t0 > 12e3) store.heard[id] = { ms, title: n.en }; } if (!store.heard[id] && store.secs[id] > 4) store.heard[id] = { ms, title: ST.slot(id, ms).en }; if (t % 5000 < 400) save(); } log(ms); knit(ms); hourLabel(); }, 400);
function frame() { if (rx.on || eye > .01) drawEye(); const ms = rx.now(); subtitles(ms); fax(ms); requestAnimationFrame(frame); } drawEye(); frame(); drawDial(); log(rx.now()); knit(rx.now()); hourLabel();
new ResizeObserver(drawDial).observe($('glass')); if (document.fonts) document.fonts.ready.then(drawDial); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (!document.hidden && rx.on && rx.ctx.state !== 'running') rx.ctx.resume(); });
})();
