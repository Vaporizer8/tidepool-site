// Pool light: the page. Three pictures: the pool floor, a slice through one wave, and a cup.
'use strict';
const O = window.Optics;
const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function cssColor(id){
  const c = getComputedStyle($(id)).color.match(/[\d.]+/g).map(Number);
  return c.slice(0, 3);
}
function onScreen(el, cb){
  const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)));
  io.observe(el);
}

// ================= 1. The pool =================
const POOL_N = 128, POOL_SIZE = 1.6, FN = 256;
const pool = new O.Pool(POOL_N, POOL_SIZE);
const floorBuf = new Float32Array(FN*FN);
const albedo = new Float32Array(FN*FN*3);
const off = document.createElement('canvas'); off.width = off.height = FN;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(FN, FN);
const poolCv = $('pool'), poolCtx = poolCv.getContext('2d');
let rays = 384, depth = 1.0, elev = 60*Math.PI/180, wind = 1, rain = false;
let poolVisible = true, poolRunning = !reduceMotion, lastMax = 1;

// Floor: 20 cm tiles with thin grout, two slightly different blues, and a dark lane line.
(function makeFloor(){
  const tile = 0.2, px = POOL_SIZE/FN;
  for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++){
    const wx = (x + 0.5)*px, wy = (y + 0.5)*px;
    const tx = Math.floor(wx/tile), ty = Math.floor(wy/tile);
    const gx = wx - tx*tile, gy = wy - ty*tile;
    const grout = gx < px*1.2 || gy < px*1.2;
    const lane = ty === 3 || ty === 4 ? (Math.abs(wy - 0.8) < 0.055) : false;
    let r = 0.80, g = 0.93, b = 0.97;
    if ((tx*7 + ty*3) % 5 === 0){ r = 0.74; g = 0.89; b = 0.95; }
    if (lane){ r = 0.12; g = 0.22; b = 0.42; }
    if (grout && !lane){ r *= 0.82; g *= 0.85; b *= 0.88; }
    const i = (y*FN + x)*3; albedo[i] = r; albedo[i+1] = g; albedo[i+2] = b;
  }
})();

function seedWaves(){
  for (let i = 0; i < 40; i++) pool.poke(Math.random()*POOL_SIZE, Math.random()*POOL_SIZE, 0.03 + Math.random()*0.03, 0.006);
  for (let i = 0; i < 120; i++) pool.step();
}
seedWaves();

function windPokes(){
  // Wind: many small random dents (a toy for ripples raised by gusts).
  const n = [0, 1, 3, 7][wind];
  for (let i = 0; i < n; i++) if (Math.random() < 0.5)
    pool.poke(Math.random()*POOL_SIZE, Math.random()*POOL_SIZE, 0.025 + Math.random()*0.03, 0.0018*wind);
  if (rain && Math.random() < 0.5)
    pool.poke(Math.random()*POOL_SIZE, Math.random()*POOL_SIZE, 0.012, 0.0025);
}

function paintPool(){
  const t0 = performance.now();
  lastMax = pool.light(floorBuf, FN, rays, depth, elev);
  const dt = performance.now() - t0;
  if (dt > 28 && rays > 256) rays = 256; // slow device: fewer rays
  // Water tint: deeper water looks bluer (light goes down and back up). Cosmetic.
  const path = depth*2;
  const tr = Math.exp(-0.35*path), tg = Math.exp(-0.06*path), tb = Math.exp(-0.02*path);
  const sky = 0.22, sunW = 0.78*Math.sin(elev)*1.0 + 0.1;
  const d = img.data;
  for (let i = 0, j = 0, k = 0; i < FN*FN; i++, j += 4, k += 3){
    const L = sky + sunW*floorBuf[i];
    // soft shoulder so the brightest lines glow instead of clipping flat
    const m = L < 1 ? L : 1 + (1 - Math.exp(-(L - 1)*0.8))*0.9;
    d[j]   = Math.min(255, 255*Math.pow(albedo[k]*m*tr*0.95, 0.8));
    d[j+1] = Math.min(255, 255*Math.pow(albedo[k+1]*m*tg*0.97, 0.8));
    d[j+2] = Math.min(255, 255*Math.pow(albedo[k+2]*m*tb, 0.8));
    d[j+3] = 255;
  }
  offCtx.putImageData(img, 0, 0);
  const W = poolCv.width;
  poolCtx.imageSmoothingEnabled = true; poolCtx.imageSmoothingQuality = 'high';
  poolCtx.drawImage(off, 0, 0, W, W);
}

let frame = 0;
function poolReadout(){
  let above = 0, dark = 0;
  for (let i = 0; i < FN*FN; i++){ if (floorBuf[i] > 1) above++; if (floorBuf[i] < 0.5) dark++; }
  $('pMax').textContent = lastMax.toFixed(1) + '×';
  $('pAbove').textContent = Math.round(100*above/(FN*FN)) + '%';
  $('pDark').textContent = Math.round(100*dark/(FN*FN)) + '%';
}
function poolLoop(){
  if (poolVisible && poolRunning){
    windPokes();
    if (drag) pool.poke(drag.x, drag.y, 0.025, 0.0012);
    pool.step(); pool.step();
    paintPool();
    if (++frame % 12 === 0) poolReadout();
  }
  requestAnimationFrame(poolLoop);
}

let drag = null;
function poolXY(e){
  const r = poolCv.getBoundingClientRect();
  return {x: (e.clientX - r.left)/r.width*POOL_SIZE, y: (e.clientY - r.top)/r.height*POOL_SIZE};
}
poolCv.addEventListener('pointerdown', e => {
  poolCv.setPointerCapture(e.pointerId);
  drag = poolXY(e);
  pool.poke(drag.x, drag.y, 0.035, 0.006);
  if (!poolRunning){ pool.step(); paintPool(); poolReadout(); }
});
poolCv.addEventListener('pointermove', e => { if (drag) drag = poolXY(e); });
['pointerup', 'pointercancel'].forEach(t => poolCv.addEventListener(t, () => drag = null));

$('depth').oninput = e => { depth = +e.target.value/100; $('depthV').textContent = fmtDepth(depth); if (!poolRunning){ paintPool(); poolReadout(); } };
$('sun').oninput = e => { elev = +e.target.value*Math.PI/180; $('sunV').textContent = e.target.value + '°'; if (!poolRunning){ paintPool(); poolReadout(); } };
document.querySelectorAll('[data-wind]').forEach(b => b.onclick = () => {
  wind = +b.dataset.wind;
  document.querySelectorAll('[data-wind]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-wind]').forEach(x => x.setAttribute('aria-pressed', x === b));
});
$('rain').onclick = () => { rain = !rain; $('rain').classList.toggle('on', rain); $('rain').setAttribute('aria-pressed', rain); };
$('calm').onclick = () => { pool.h.fill(0); pool.v.fill(0); paintPool(); poolReadout(); };
$('pause').onclick = () => {
  poolRunning = !poolRunning;
  $('pause').textContent = poolRunning ? 'Pause' : 'Play';
};
if (!poolRunning) $('pause').textContent = 'Play';
function fmtDepth(d){ return d < 1 ? Math.round(d*100) + ' cm' : d.toFixed(2).replace(/0$/, '') + ' m'; }

onScreen(poolCv, v => poolVisible = v);
paintPool(); poolReadout();
requestAnimationFrame(poolLoop);

// ================= 2. The slice =================
const slCv = $('slice'), slCtx = slCv.getContext('2d');
let slA = 0.008, slL = 0.25, slD = 1.2, slTwo = false;
const SL_W = 0.75; // metres shown across

function slSurf(){
  const w = [{a: slA, l: slL, p: Math.PI/2 - 2*Math.PI*(SL_W/2)/slL}];  // a crest in the middle
  if (slTwo) w.push({a: slA*0.55, l: slL*0.37, p: 1.3});
  return O.sliceSurface(w);
}
function drawSlice(){
  const W = slCv.width, H = slCv.height;
  const ink = cssColor('cInk'), mute = cssColor('cMute'), ray = cssColor('cRay'), water = cssColor('cWater');
  const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  slCtx.clearRect(0, 0, W, H);
  const graphH = H*0.16, top = H*0.08;
  const maxD = Math.max(slD*1.12, 0.3);
  const yOf = z => top + (z/maxD)*(H - graphH - top - 10);   // z: depth below mean level
  const xOf = x => x/SL_W*W;
  const ex = 6; // surface drawn 6× taller than it is
  const surf = slSurf();
  // water
  slCtx.fillStyle = rgb(water, 1);
  slCtx.beginPath(); slCtx.moveTo(0, yOf(slD));
  for (let i = 0; i <= 200; i++){ const x = i/200*SL_W; slCtx.lineTo(xOf(x), yOf(-surf.z(x)*ex)); }
  slCtx.lineTo(W, yOf(slD)); slCtx.closePath(); slCtx.fill();
  // rays
  slCtx.save();
  slCtx.globalCompositeOperation = matchMedia('(prefers-color-scheme: dark)').matches ? 'lighter' : 'source-over';
  const nr = 220;
  slCtx.lineWidth = 1;
  slCtx.strokeStyle = rgb(ray, 0.18);
  slCtx.beginPath();
  for (let i = 0; i < nr; i++){ const x = (i + 0.5)/nr*SL_W; slCtx.moveTo(xOf(x), 0); slCtx.lineTo(xOf(x), yOf(-surf.z(x)*ex)); }
  slCtx.stroke();
  slCtx.strokeStyle = rgb(ray, 0.32);
  for (let i = -40; i < nr + 40; i++){
    const x = (i + 0.5)/nr*SL_W;
    const [X] = O.sliceRay(surf, x, slD);
    slCtx.beginPath(); slCtx.moveTo(xOf(x), yOf(-surf.z(x)*ex)); slCtx.lineTo(xOf(X), yOf(slD)); slCtx.stroke();
  }
  slCtx.restore();
  // surface line
  slCtx.strokeStyle = rgb(ink, 0.8); slCtx.lineWidth = 2; slCtx.beginPath();
  for (let i = 0; i <= 300; i++){ const x = i/300*SL_W; const y = yOf(-surf.z(x)*ex); i ? slCtx.lineTo(xOf(x), y) : slCtx.moveTo(xOf(x), y); }
  slCtx.stroke();
  // floor
  slCtx.fillStyle = rgb(mute, 0.5); slCtx.fillRect(0, yOf(slD), W, 3);
  // predicted first focus under a crest (pure sine only)
  const f = O.crestFocus(slA, slL);
  if (f < maxD && !slTwo){
    slCtx.setLineDash([5, 5]); slCtx.strokeStyle = rgb(ink, 0.55); slCtx.lineWidth = 1;
    slCtx.beginPath(); slCtx.moveTo(0, yOf(f)); slCtx.lineTo(W, yOf(f)); slCtx.stroke(); slCtx.setLineDash([]);
    slCtx.fillStyle = rgb(ink, 0.75); slCtx.font = '13px "Work Sans", sans-serif';
    slCtx.fillText('first focus under a crest', 8, yOf(f) - 5);
  }
  // floor light profile
  const bins = Math.round(W/3), N = 60000, F = new Float64Array(bins);
  const margin = 0.6;
  for (let i = 0; i < N; i++){
    const x = -margin + (i + 0.5)/N*(SL_W + 2*margin);
    const X = O.sliceRay(surf, x, slD)[0];
    if (X >= 0 && X < SL_W) F[Math.floor(X/SL_W*bins)] += 1;
  }
  const per = N/(SL_W + 2*margin)*(SL_W/bins); // rays per bin on a flat surface
  let mx = 0; for (let i = 0; i < bins; i++){ F[i] /= per; mx = Math.max(mx, F[i]); }
  const gTop = H - graphH + 6, gH = graphH - 10, cap = 8;
  slCtx.fillStyle = rgb(ray, 0.9);
  for (let i = 0; i < bins; i++){
    const h = Math.min(F[i], cap)/cap*gH;
    slCtx.fillRect(i/bins*W, gTop + gH - h, W/bins + 0.5, h);
  }
  slCtx.strokeStyle = rgb(mute, 0.6); slCtx.setLineDash([3, 4]);
  slCtx.beginPath(); slCtx.moveTo(0, gTop + gH - gH/cap); slCtx.lineTo(W, gTop + gH - gH/cap); slCtx.stroke(); slCtx.setLineDash([]);
  $('fFocus').textContent = f < 10 ? (f < 1 ? Math.round(f*100) + ' cm' : f.toFixed(2) + ' m') : 'beyond 10 m';
  $('fPeak').textContent = mx.toFixed(1) + '×';
}
function slInputs(){
  slA = +$('slA').value/1000; slL = +$('slL').value/100; slD = +$('slD').value/100; slTwo = $('slTwo').checked;
  $('slAV').textContent = (slA*1000).toFixed(1) + ' mm';
  $('slLV').textContent = Math.round(slL*100) + ' cm';
  $('slDV').textContent = fmtDepth(slD);
  drawSlice();
}
['slA', 'slL', 'slD', 'slTwo'].forEach(id => $(id).addEventListener('input', slInputs));
$('slFocus').onclick = () => {
  const f = O.crestFocus(slA, slL);
  $('slD').value = Math.max(5, Math.min(300, Math.round(f*100))); slInputs();
};

// ================= 3. The cup =================
const cupCv = $('cup'), cupCtx = cupCv.getContext('2d');
let cupSrc = {dir: 0}, cupB = 1, cupShow = false;
function cupView(){
  const W = cupCv.width, R = W*0.3;
  return {W, R, cx: W/2, cy: W/2};
}
function drawCup(){
  const {W, R, cx, cy} = cupView();
  const ink = cssColor('cInk'), mute = cssColor('cMute'), ray = cssColor('cRay'), coffee = cssColor('cCoffee'), hot = cssColor('cHot');
  const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  cupCtx.clearRect(0, 0, W, W);
  cupCtx.fillStyle = rgb(coffee, 1);
  cupCtx.beginPath(); cupCtx.arc(cx, cy, R, 0, 2*Math.PI); cupCtx.fill();
  cupCtx.save();
  cupCtx.beginPath(); cupCtx.arc(cx, cy, R, 0, 2*Math.PI); cupCtx.clip();
  cupCtx.globalCompositeOperation = 'lighter';
  const n = 1200;
  const col = [ray, hot, hot, hot];
  const sunMode = cupSrc.dir !== undefined;
  const alpha = sunMode ? [0.012, 0.045, 0.03, 0.025] : [0.03, 0.08, 0.05, 0.04];
  for (let b = 0; b <= cupB; b++){
    cupCtx.strokeStyle = rgb(col[b], alpha[b]); cupCtx.lineWidth = 1.2;
    O.cupRays(cupSrc, n, cupB, (x0, y0, x1, y1, k) => {
      if (k !== b) return;
      cupCtx.beginPath(); cupCtx.moveTo(cx + x0*R, cy + y0*R); cupCtx.lineTo(cx + x1*R, cy + y1*R); cupCtx.stroke();
    });
  }
  cupCtx.restore();
  // wall
  cupCtx.strokeStyle = rgb(ink, 0.85); cupCtx.lineWidth = 3;
  cupCtx.beginPath(); cupCtx.arc(cx, cy, R + 1.5, 0, 2*Math.PI); cupCtx.stroke();
  if (cupShow){
    const pts = O.cupCaustic(cupSrc, 1600);
    cupCtx.strokeStyle = rgb(ink, 0.9); cupCtx.lineWidth = 1.5; cupCtx.setLineDash([4, 3]);
    cupCtx.beginPath(); let pen = false;
    for (const p of pts){
      if (!p){ pen = false; continue; }
      pen ? cupCtx.lineTo(cx + p[0]*R, cy + p[1]*R) : cupCtx.moveTo(cx + p[0]*R, cy + p[1]*R);
      pen = true;
    }
    cupCtx.stroke(); cupCtx.setLineDash([]);
  }
  // source
  cupCtx.fillStyle = rgb(hot, 1); cupCtx.strokeStyle = rgb(ink, 0.9); cupCtx.lineWidth = 1.5;
  if (cupSrc.dir !== undefined){
    const dx = Math.cos(cupSrc.dir), dy = Math.sin(cupSrc.dir), sx = cx - dx*R*1.55, sy = cy - dy*R*1.55;
    cupCtx.beginPath(); cupCtx.arc(sx, sy, 13, 0, 2*Math.PI); cupCtx.fill(); cupCtx.stroke();
    for (let i = 0; i < 8; i++){
      const a = i*Math.PI/4;
      cupCtx.beginPath(); cupCtx.moveTo(sx + Math.cos(a)*17, sy + Math.sin(a)*17); cupCtx.lineTo(sx + Math.cos(a)*23, sy + Math.sin(a)*23); cupCtx.stroke();
    }
  } else {
    const sx = cx + cupSrc.x*R, sy = cy + cupSrc.y*R;
    cupCtx.beginPath(); cupCtx.arc(sx, sy, 9, 0, 2*Math.PI); cupCtx.fill(); cupCtx.stroke();
  }
  cupText();
}
function cupText(){
  let s, d;
  if (cupSrc.dir !== undefined){ d = Infinity; s = 'Sunlight (parallel rays). The bright curve is a <b>nephroid</b>; its cusp sits halfway from the centre to the wall.'; }
  else {
    d = Math.hypot(cupSrc.x, cupSrc.y);
    if (Math.abs(d - 1) < 0.02) s = 'A lamp on the rim. The curve is a <b>cardioid</b>: it closes up at the lamp, and its cusp is a third of the way from the centre to the far wall.';
    else if (d < 1) s = 'A lamp inside the cup: the light now fans out in every direction before it reaches the wall.';
    else s = 'A lamp ' + d.toFixed(1) + ' cup-radii from the centre. Between the rim and the sun, the curve slides from cardioid to nephroid.';
  }
  // the cusp on the axis, from the mirror equation 1/s + 1/s' = 2/R (paraxial)
  const sDist = d === Infinity ? Infinity : 1 + d;
  const sp = 1/(2 - 1/sDist);
  const cusp = 1 - sp;
  $('cupMsg').innerHTML = s + (cupB === 1 ? ` <span class="nowrap">Cusp: ${cusp.toFixed(2)} R from the centre.</span>` : '');
}
function cupPointer(e){
  const r = cupCv.getBoundingClientRect(), {W, R, cx, cy} = cupView();
  const x = ((e.clientX - r.left)/r.width*W - cx)/R, y = ((e.clientY - r.top)/r.height*W - cy)/R;
  if (cupSrc.dir !== undefined){ cupSrc = {dir: Math.atan2(-y, -x)}; }
  else {
    let d = Math.hypot(x, y);
    if (Math.abs(d - 1) < 0.06) d = 1; // snap to the rim
    const a = Math.atan2(y, x);
    cupSrc = {x: Math.cos(a)*d, y: Math.sin(a)*d};
  }
  drawCup();
}
let cupDrag = false;
cupCv.addEventListener('pointerdown', e => { cupDrag = true; cupCv.setPointerCapture(e.pointerId); cupPointer(e); });
cupCv.addEventListener('pointermove', e => { if (cupDrag) cupPointer(e); });
['pointerup', 'pointercancel'].forEach(t => cupCv.addEventListener(t, () => cupDrag = false));
function setCupMode(m){
  document.querySelectorAll('[data-cup]').forEach(b => { b.classList.toggle('on', b.dataset.cup === m); b.setAttribute('aria-pressed', b.dataset.cup === m); });
  if (m === 'sun') cupSrc = {dir: 0};
  if (m === 'rim') cupSrc = {x: -1, y: 0};
  if (m === 'lamp') cupSrc = {x: -2.5, y: 0};
  drawCup();
}
document.querySelectorAll('[data-cup]').forEach(b => b.onclick = () => setCupMode(b.dataset.cup));
$('cupB').oninput = e => { cupB = +e.target.value; $('cupBV').textContent = cupB === 1 ? 'once' : cupB === 2 ? 'twice' : 'three times'; drawCup(); };
$('cupShow').oninput = e => { cupShow = e.target.checked; drawCup(); };

function sizeCanvases(){
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const cv of [poolCv, slCv, cupCv]){
    const w = Math.round(cv.clientWidth*dpr), h = Math.round(cv.clientHeight*dpr);
    if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  }
  paintPool(); drawSlice(); drawCup();
}
addEventListener('resize', sizeCanvases);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { drawSlice(); drawCup(); });
sizeCanvases();
slInputs();
setCupMode('sun');
