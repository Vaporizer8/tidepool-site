(function () {
'use strict';
const $ = id => document.getElementById(id);
const HOUR = 36e5, D2R = Math.PI / 180;
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
const css = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
let C = {};
const SHORT = { '9447130': 'Seattle', '8410140': 'Eastport', '8729840': 'Pensacola', '1612340': 'Honolulu' };
const ST = STATIONS.filter(s => RECORDS[s.id]).map(s => {
  const r = RECORDS[s.id], y = Float64Array.from(r.mm, v => v / 1000), t = new Float64Array(y.length);
  for (let i = 0; i < y.length; i++) t[i] = r.start + i * HOUR;
  let lo = Infinity, hi = -Infinity; for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return { s, t, y, lo, hi, short: SHORT[s.id] || s.name.split(',')[0] };
});
const NH = ST[0].y.length;
let showAll = false;
let st = ST.find(x => x.short === 'Seattle') || ST[0], days = 366, recStart = 0, weekStart = 24 * 150, res = null, fitAll = null;

const fmtDay = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(ms);
const per = n => { const h = 360 / Tides.speed(n); return h < 48 ? h.toFixed(2) + ' h' : (h / 24).toFixed(h > 24 * 100 ? 0 : 1) + ' days'; };
const ref = n => st.s.c.find(c => c[0] === n);
const lenHours = () => Math.min(NH, days * 24);
const label = () => days >= 366 ? 'the whole of 2024' : days === 183 ? 'six months' : days + ' days';

// ---- analysis ----
function run() {
  const L = lenHours(); recStart = Math.max(0, Math.min(recStart, NH - L));
  const t = st.t.subarray(recStart, recStart + L), y = st.y.subarray(recStart, recStart + L);
  const ch = Analyse.choose(L);
  res = Analyse.analyse(t, y, ch.picked); res.dropped = ch.dropped;
  const fake = { c: res.c };
  fitAll = new Float64Array(NH);
  for (let i = 0; i < NH; i++) fitAll[i] = res.Z0 + Tides.height(fake, st.t[i]);
  let ssIn = 0, vIn = 0, mIn = 0, ssOut = 0, nOut = 0;
  for (let i = recStart; i < recStart + L; i++) mIn += st.y[i]; mIn /= L;
  for (let i = 0; i < NH; i++) {
    const e = st.y[i] - fitAll[i];
    if (i >= recStart && i < recStart + L) { ssIn += e * e; vIn += (st.y[i] - mIn) ** 2; } else { ssOut += e * e; nOut++; }
  }
  res.rmsIn = Math.sqrt(ssIn / L); res.expl = 1 - ssIn / vIn; res.rmsOut = nOut ? Math.sqrt(ssOut / nOut) : null;
  table(); beats(); sendLink(); drawYear(); drawWeek(); readout();
}

function readout() {
  const cm = v => (v * 100).toFixed(1) + ' cm';
  let s = `${res.c.length} cranks from ${label()}. They explain <b>${(res.expl * 100).toFixed(1)}%</b> of the water’s ups and downs; leftover <b>${cm(res.rmsIn)}</b>`;
  if (res.rmsOut != null) s += `, and <b>${cm(res.rmsOut)}</b> over the rest of the year, as a forecast`;
  $('readout').innerHTML = s + '.';
}

function table() {
  const pickedSet = new Set(res.c.map(c => c[0]));
  const hiding = {}; for (const [n, by] of res.dropped) if (by) (hiding[by] = hiding[by] || []).push(n);
  const rows = res.c.filter(([n, H]) => H >= 0.005 || (ref(n) && ref(n)[1] >= 0.005)).sort((a, b) => b[1] - a[1]);
  const total = rows.length; if (!showAll) rows.splice(12);
  $('more').hidden = total <= 12; $('more').textContent = showAll ? 'Show only the biggest 12' : `Show all ${total} cranks`;
  const gone = res.dropped.filter(([n]) => ref(n) && ref(n)[1] >= 0.005);
  const max = Math.max(...rows.map(r => Math.max(r[1], ref(r[0]) ? ref(r[0])[1] : 0)), 1e-6);
  const cm = v => (v * 100).toFixed(1);
  const bar = (H, R) => `<div class="ampbar" aria-hidden="true"><i style="width:${(H / max * 100).toFixed(1)}%"></i>${R != null ? `<u style="left:calc(${(R / max * 100).toFixed(1)}% - 1px)"></u>` : ''}</div>`;
  let h = '<thead><tr><th>Crank</th><th>One cycle</th><th></th><th class="n">Size found</th><th class="n">NOAA</th><th class="n">Peak found</th><th class="n">NOAA</th><th>Note</th></tr></thead><tbody>';
  for (const [n, H, G] of rows) {
    const R = ref(n), hid = hiding[n] ? hiding[n].filter(m => ref(m) && ref(m)[1] >= 0.005) : [];
    h += `<tr><td><b>${n}</b></td><td>${per(n)}</td><td>${bar(H, R && R[1])}</td><td class="n">${cm(H)} cm</td><td class="n">${R ? cm(R[1]) + ' cm' : '–'}</td><td class="n">${G.toFixed(0)}°</td><td class="n">${R ? R[2].toFixed(0) + '°' : '–'}</td><td>${Tides.NAMES[n] || ''}${hid.length ? `; <b>also carrying ${hid.join(', ')}</b>` : ''}</td></tr>`;
  }
  for (const [n, by] of gone) {
    const R = ref(n), need = by ? (360 / Math.abs(Tides.speed(n) - Tides.speed(by)) / 24) : 360 / Tides.speed(n) / 24;
    h += `<tr class="gone"><td>${n}</td><td>${per(n)}</td><td>${bar(0, R[1])}</td><td class="n">–</td><td class="n">${cm(R[1])} cm</td><td class="n">–</td><td class="n">${R[2].toFixed(0)}°</td><td>${by ? `can’t be told from ${by} yet: needs ${need.toFixed(0)} days` : `slower than the record: needs ${need.toFixed(0)} days`}</td></tr>`;
  }
  $('found').innerHTML = h + '</tbody>';
  $('foundnote').innerHTML = `Biggest first. The blue bar is the size the analyser found from ${label()} at ${st.s.name}; the brass tick is NOAA’s published value. “Peak” is the crank’s phase, the angle it lags behind the astronomical rhythm at Greenwich. Greyed rows are cranks this record is too short to separate. Rows under 0.5&nbsp;cm are left out.`;
}

function beats() {
  const L = lenHours() / 24;
  const pairs = [['M2', 'S2'], ['K1', 'O1'], ['M2', 'N2'], ['K1', 'P1'], ['S2', 'K2']];
  let h = '<thead><tr><th>Pair</th><th>Periods</th><th class="n">They drift a full cycle apart in</th><th>With ' + label() + '</th></tr></thead><tbody>';
  for (const [a, b] of pairs) {
    const d = 360 / Math.abs(Tides.speed(a) - Tides.speed(b)) / 24;
    h += `<tr><td><b>${a}</b> and <b>${b}</b></td><td>${per(a)}, ${per(b)}</td><td class="n">${d.toFixed(1)} days</td><td>${L >= d ? 'told apart' : '<b>merged</b>'}</td></tr>`;
  }
  $('beats').innerHTML = h + '</tbody>';
}

function sendLink() {
  const list = res.c.filter(c => c[1] >= 0.0005).map(([n, H, G]) => `${n},${H.toFixed(4)},${G.toFixed(1)}`).join(';');
  const name = `${st.short} from ${days >= 366 ? 'a year' : label()}`;
  const note = `Cranks the analyser found in ${label()} of hourly measurements at NOAA station ${st.s.id} in 2024.`;
  $('send').href = '../tide-machine/index.html#c=' + encodeURIComponent([name, st.s.tz, note, list].join('|'));
}

// ---- drawing ----
function size(cv) {
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = +cv.getAttribute('height');
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [x, w, h];
}
function drawYear() {
  const cv = $('year'), [x, w, h] = size(cv), pad = 8, L = lenHours();
  x.clearRect(0, 0, w, h);
  const X = i => pad + (w - 2 * pad) * i / NH, Y = v => 14 + (h - 30) * (st.hi - v) / (st.hi - st.lo);
  x.fillStyle = C.rec; x.fillRect(X(recStart), 0, X(recStart + L) - X(recStart), h);
  x.fillStyle = C.obs;
  const per = NH / (w - 2 * pad);
  for (let px = 0; px < w - 2 * pad; px++) {
    let lo = Infinity, hi = -Infinity; const a = Math.floor(px * per), b = Math.min(NH, Math.floor((px + 1) * per) + 1);
    for (let i = a; i < b; i++) { const v = st.y[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    x.fillRect(pad + px, Y(hi), 1, Math.max(1, Y(lo) - Y(hi)));
  }
  x.strokeStyle = C.brass; x.lineWidth = 2; x.strokeRect(X(weekStart), 2, X(weekStart + 168) - X(weekStart), h - 16);
  x.fillStyle = C.mute; x.font = '12px "Work Sans",sans-serif'; x.textBaseline = 'bottom';
  for (let m = 0; m < 12; m++) { const i = (Date.UTC(2024, m, 1) - st.t[0]) / HOUR; const mn = fmtDay(Date.UTC(2024, m, 1)).split(' ')[1]; x.fillText(w < 600 ? mn[0] : mn.slice(0, 3), X(i) + 2, h - 1); }
}
function drawWeek() {
  const cv = $('week'), [x, w, h] = size(cv), padL = 70, padR = 10, top = 12, mid = h - 96, rTop = mid + 18, rBot = h - 22;
  x.clearRect(0, 0, w, h);
  const a = weekStart, b = weekStart + 168, L = lenHours();
  const X = i => padL + (w - padL - padR) * (i - a) / 168, Y = v => top + (mid - top) * (st.hi - v) / (st.hi - st.lo);
  const r0 = Math.max(a, recStart), r1 = Math.min(b, recStart + L);
  if (r1 > r0) { x.fillStyle = C.rec; x.fillRect(X(r0), 0, X(r1) - X(r0), h - 18); }
  // axes
  x.strokeStyle = C.line; x.lineWidth = 1; x.fillStyle = C.mute; x.font = '12px "Work Sans",sans-serif';
  const step = (st.hi - st.lo) > 4 ? 2 : (st.hi - st.lo) > 1.5 ? 1 : 0.25;
  x.textBaseline = 'middle'; x.textAlign = 'right';
  for (let v = Math.ceil(st.lo / step) * step; v <= st.hi; v += step) { x.beginPath(); x.moveTo(padL, Y(v)); x.lineTo(w - padR, Y(v)); x.stroke(); x.fillText((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' m', padL - 6, Y(v)); }
  x.textAlign = 'left'; x.textBaseline = 'bottom';
  const every = (w - padL - padR) / 7 < 56 ? 2 : 1;
  for (let i = a, k = 0; i <= b; i += 24, k++) { const d = st.t[0] + i * HOUR; x.beginPath(); x.moveTo(X(i), top); x.lineTo(X(i), rBot); x.stroke(); if (i < b - 24 && k % every === 0) x.fillText(fmtDay(d), X(i) + 3, h - 3); }
  x.textAlign = 'right'; x.fillText('UTC', w - padR, h - 3);
  // measured
  x.fillStyle = C.obs;
  for (let i = a; i < Math.min(b, NH); i++) { x.beginPath(); x.arc(X(i), Y(st.y[i]), 1.8, 0, 7); x.fill(); }
  // the cranks' sum, every 10 minutes
  const fake = { c: res.c };
  x.strokeStyle = C.pen; x.lineWidth = 2; x.beginPath();
  for (let k = 0; k <= 168 * 6; k++) { const i = a + k / 6, v = res.Z0 + Tides.height(fake, st.t[0] + i * HOUR); k ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)); }
  x.stroke();
  // leftover
  const rr = Math.max(0.3, ...Array.from({ length: 168 }, (_, k) => Math.abs(st.y[a + k] - fitAll[a + k]) || 0));
  const RY = v => (rTop + rBot) / 2 - (rBot - rTop) / 2 * v / rr;
  x.strokeStyle = C.line; x.beginPath(); x.moveTo(padL, RY(0)); x.lineTo(w - padR, RY(0)); x.stroke();
  x.fillStyle = C.mute; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText('leftover', padL - 6, RY(0));
  x.fillText('±' + (rr * 100).toFixed(0) + ' cm', padL - 6, rTop + 2);
  x.strokeStyle = C.res; x.lineWidth = 1.5; x.beginPath();
  for (let i = a; i < Math.min(b, NH); i++) { const v = st.y[i] - fitAll[i]; i > a ? x.lineTo(X(i), RY(v)) : x.moveTo(X(i), RY(v)); }
  x.stroke();
  x.textAlign = 'left'; x.textBaseline = 'top'; x.fillStyle = C.mute;
  if (r1 <= r0) x.fillText('Outside the analysed stretch: the blue line is a forecast.', padL + 6, top);
  else if (r0 > a || r1 < b) x.fillText('Shaded: analysed. Unshaded: forecast.', padL + 6, top);
}

// ---- controls ----
$('stations').innerHTML = ST.map((x, i) => `<button data-i="${i}">${x.short}</button>`).join('');
function markStation() { document.querySelectorAll('#stations button').forEach(b => { const on = ST[+b.dataset.i] === st; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
$('stations').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st = ST[+b.dataset.i]; markStation(); run(); } });
$('lengths').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  days = +b.dataset.d;
  document.querySelectorAll('#lengths button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  const L = lenHours(); recStart = Math.round(weekStart + 84 - L / 2); run();
});
function moveWeek(i) { weekStart = Math.max(0, Math.min(NH - 168, Math.round(i))); drawYear(); drawWeek(); }
$('year').addEventListener('click', e => {
  const r = $('year').getBoundingClientRect(), i = (e.clientX - r.left - 8) / (r.width - 16) * NH;
  moveWeek(i - 84);
  if (days < 366) { recStart = Math.round(i - lenHours() / 2); run(); }
});
$('year').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); moveWeek(weekStart + (e.key === 'ArrowRight' ? 168 : -168)); }
});

$('more').addEventListener('click', () => { showAll = !showAll; $('more').setAttribute('aria-expanded', showAll); table(); });

// ---- the check table ----
function check() {
  let h = '<thead><tr><th>Station</th>' + ['M2', 'K1', 'S2', 'O1'].map(n => `<th class="n">${n}</th>`).join('') + '<th class="n">Leftover</th></tr></thead><tbody>';
  let worstA = 0, worstG = 0, worstWhere = '';
  for (const x of ST) {
    const r = Analyse.analyse(x.t, x.y, Analyse.choose(NH).picked);
    h += `<tr><td>${x.short}</td>`;
    for (const n of ['M2', 'K1', 'S2', 'O1']) {
      const [, H, G] = r.c.find(c => c[0] === n), R = x.s.c.find(c => c[0] === n);
      const dA = (H - R[1]) * 100, dG = ((G - R[2] + 540) % 360) - 180;
      if (Math.abs(dA) > Math.abs(worstA)) { worstA = dA; worstWhere = `${x.short}’s ${n}`; }
      worstG = Math.max(worstG, Math.abs(dG));
      h += `<td class="n">${(H * 100).toFixed(1)} <span style="color:var(--mute)">vs ${(R[1] * 100).toFixed(1)}</span><br><span style="color:var(--mute)">${dG >= 0 ? '+' : '−'}${Math.abs(dG).toFixed(1)}°</span></td>`;
    }
    h += `<td class="n">${(r.rms * 100).toFixed(1)} cm</td></tr>`;
  }
  $('check').innerHTML = h + '</tbody>';
  $('checknote').innerHTML = `With a full year, the analyser’s big four cranks can be compared with the constants NOAA publishes for the same gauges. Each cell shows the size found in 2024 against NOAA’s size (cm), and below it how far the found phase is from NOAA’s. NOAA’s numbers come from their own analyses of other years, so small differences are expected. The biggest size difference is ${worstWhere}, ${Math.abs(worstA).toFixed(1)} cm, and every phase is within ${worstG.toFixed(1)}°.`;
}

// ---- draw a wave ----
const N = 512, wave = new Float64Array(N); let shape = 'square', nh = 20, coef = null, drawn = false;
function preset(s) {
  for (let i = 0; i < N; i++) {
    const u = i / N;
    wave[i] = s === 'square' ? (u < 0.5 ? 0.8 : -0.8) : s === 'saw' ? 0.8 * (2 * u - 1) : s === 'tri' ? 0.8 * (1 - 4 * Math.abs(u - 0.5)) :
      s === 'tide' ? 0.45 * Math.cos(2 * Math.PI * u + 1.2) + 0.4 * Math.cos(4 * Math.PI * u) : 0;
  }
}
function fourier() {
  coef = [];
  for (let k = 0; k <= 80; k++) {
    let a = 0, b = 0;
    for (let i = 0; i < N; i++) { const p = 2 * Math.PI * k * i / N; a += wave[i] * Math.cos(p); b += wave[i] * Math.sin(p); }
    coef.push(k ? [2 * a / N, 2 * b / N] : [a / N, 0]);
  }
}
function synth(u) { let v = coef[0][0]; for (let k = 1; k <= nh; k++) { const p = 2 * Math.PI * k * u; v += coef[k][0] * Math.cos(p) + coef[k][1] * Math.sin(p); } return v; }
function drawWave() {
  const cv = $('draw'), [x, w, h] = size(cv), pad = 14, Y = v => h / 2 - (h / 2 - pad) * v, X = u => pad + (w - 2 * pad) * u;
  x.clearRect(0, 0, w, h);
  x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.moveTo(pad, Y(0)); x.lineTo(w - pad, Y(0)); x.stroke();
  x.strokeStyle = C.obs; x.lineWidth = 3; x.beginPath();
  for (let i = 0; i <= N; i++) { const v = wave[i % N]; i ? x.lineTo(X(i / N), Y(v)) : x.moveTo(X(0), Y(v)); }
  x.stroke();
  let mx = -Infinity; x.strokeStyle = C.pen; x.lineWidth = 2; x.beginPath();
  const M = 1600; for (let j = 0; j <= M; j++) { const v = synth(j / M); mx = Math.max(mx, v); j ? x.lineTo(X(j / M), Y(v)) : x.moveTo(X(0), Y(v)); }
  x.stroke();
  if (shape === 'clear' && !drawn) { x.fillStyle = C.mute; x.font = '15px "Work Sans",sans-serif'; x.textAlign = 'center'; x.fillText(w < 500 ? 'Drag here to draw a wave' : 'Drag across this box to draw one cycle of a wave', w / 2, pad + 20); }
  // the spectrum
  const sc = $('spec'), [y, sw, sh] = size(sc), bw = (sw - 2 * pad) / 80;
  y.clearRect(0, 0, sw, sh);
  const amp = coef.slice(1).map(([a, b]) => Math.hypot(a, b)), top = Math.max(...amp, 1e-9);
  amp.forEach((A, k) => { y.fillStyle = k < nh ? C.pen : C.line; const hh = (sh - 24) * A / top; y.fillRect(pad + k * bw + 1, sh - 18 - hh, Math.max(1, bw - 2), hh); });
  y.fillStyle = C.mute; y.font = '12px "Work Sans",sans-serif'; y.textBaseline = 'bottom';
  y.fillText('1 cycle', pad, sh - 1); y.textAlign = 'right'; y.fillText('80 cycles', sw - pad, sh - 1);
  const jump = shape === 'square' || shape === 'saw';
  $('gibbs').innerHTML = jump ? `Overshoot at the jump: <b>${((mx - 0.8) / 1.6 * 100).toFixed(1)}%</b> of the jump (the limit is 8.95%)` :
    shape === 'tri' ? 'No jumps, so no ringing: the sizes fall off fast' : shape === 'tide' ? 'A smooth mixed tide: two cranks rebuild it exactly' : '';
}
function setShape(s) {
  shape = s; drawn = false; preset(s); fourier(); drawWave();
  document.querySelectorAll('#shapes button').forEach(b => { const on = b.dataset.s === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
$('shapes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setShape(b.dataset.s); });
$('nh').addEventListener('input', () => { nh = +$('nh').value; $('nhv').textContent = nh; drawWave(); });
{
  const cv = $('draw'); let last = null;
  const at = e => { const r = cv.getBoundingClientRect(), pad = 14; return [Math.max(0, Math.min(N - 1, Math.round((e.clientX - r.left - pad) / (r.width - 2 * pad) * N))), Math.max(-1, Math.min(1, (r.height / 2 - (e.clientY - r.top)) / (r.height / 2 - pad)))]; };
  const paint = e => {
    const [i, v] = at(e);
    if (last) { const [i0, v0] = last, n = Math.abs(i - i0); for (let k = 0; k <= n; k++) wave[i0 + Math.sign(i - i0) * k] = v0 + (v - v0) * (n ? k / n : 1); } else wave[i] = v;
    last = [i, v]; drawn = true;
    if (shape !== 'clear') { shape = 'clear'; document.querySelectorAll('#shapes button').forEach(b => b.classList.toggle('on', b.dataset.s === 'clear')); }
    fourier(); drawWave();
  };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); last = null; paint(e); });
  cv.addEventListener('pointermove', e => { if (e.buttons) paint(e); });
  cv.addEventListener('pointerup', () => { last = null; });
}

function colours() { C = { obs: css('--obs'), pen: css('--pen'), rec: css('--rec'), res: css('--res'), line: css('--line'), mute: css('--mute'), brass: css('--brass') }; }
function redraw() { colours(); if (res) { drawYear(); drawWeek(); } if (coef) drawWave(); }
window.addEventListener('resize', redraw);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
const themeWatch = new MutationObserver(redraw); themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

colours(); markStation(); setShape('square'); run();
setTimeout(check, 50);
window.__an = { get res() { return res; }, ST };
})();
