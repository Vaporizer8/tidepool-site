// Every picture in the book, drawn in code. y points up, one unit is the width of a page.
(function () {
'use strict';
const C = { cream: '#f6ecd6', paper: '#fffaf0', ink: '#2a3142', teal: '#4d9a9e', deep: '#2f6f78', red: '#cf4f38', mustard: '#e3a834', pink: '#efb39b', skin: '#f3c9a8', green: '#8aa761', moss: '#5f7f4c', sky: '#bfdcd8', night: '#26324f', dusk: '#e8a07a', wood: '#a87448', grey: '#9aa0a4', plum: '#7a4a63' };
let S = 560; // pixels per unit
const size = v => { S = v; };
function sheet(x0, x1, y0, y1, draw, edge = 0) {
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * S); c.height = Math.round((y1 - y0) * S);
  const g = c.getContext('2d'), set = g => { g.setTransform(S, 0, 0, -S, -x0 * S, y1 * S); g.lineCap = g.lineJoin = 'round'; }; set(g); draw(g);
  let out = c;
  if (edge) { // a rim of white paper round the shape, as if it had been cut out with a little to spare
    out = document.createElement('canvas'); out.width = c.width; out.height = c.height; const h = out.getContext('2d'), e = edge * S;
    for (let k = 0; k < 20; k++) h.drawImage(c, Math.cos(k * Math.PI / 10) * e, Math.sin(k * Math.PI / 10) * e);
    h.globalCompositeOperation = 'source-in'; h.fillStyle = C.paper; h.fillRect(0, 0, c.width, c.height); h.globalCompositeOperation = 'source-over'; h.drawImage(c, 0, 0);
  }
  return { canvas: out, rect: [x0, x1, y0, y1] };
}
// little helpers
const poly = (g, f, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fillStyle = f; g.fill(); };
const line = (g, f, w, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.strokeStyle = f; g.lineWidth = w; g.stroke(); };
const circ = (g, f, x, y, r, ry = r, rot = 0) => { g.beginPath(); g.ellipse(x, y, r, ry, rot, 0, 7); g.fillStyle = f; g.fill(); };
const rect = (g, f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const shape = (g, f, fn, w, s) => { g.beginPath(); fn(g); if (f) { g.fillStyle = f; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = s || C.ink; g.stroke(); } };
const word = (g, f, t, x, y, h, o = {}) => { g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale(h / 100, -h / 100); g.font = `${o.style || '600'} 100px ${o.font || 'Fraunces, Georgia, serif'}`; g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; if (o.edge) { g.lineWidth = o.edge; g.strokeStyle = o.edgeColor || C.paper; g.strokeText(t, 0, 0); } g.fillStyle = f; g.fillText(t, 0, 0); g.restore(); };
const rnd = s => () => { s = s * 16807 % 2147483647; return s / 2147483647; };

function windowPane(g, x, y, w, h, lit) { rect(g, C.paper, x - w * .16, y - h * .1, w * 1.32, h * 1.2); rect(g, lit ? '#ffd777' : '#7fa9b0', x, y, w, h); line(g, C.paper, w * .12, [[x + w / 2, y], [x + w / 2, y + h]]); line(g, C.paper, w * .12, [[x, y + h / 2], [x + w, y + h / 2]]); }
function house(g, x, w, h, o = {}) { // stands on y0
  const y = o.y || 0, wall = o.wall || C.cream, roof = o.roof || C.red, rh = o.rh || w * .55, hh = h - rh;
  rect(g, wall, x, y, w, hh); 
  if (o.beams) { for (const k of [.02, .5, .94]) rect(g, C.wood, x + w * k, y, w * .05, hh); rect(g, C.wood, x, y + hh * .48, w, w * .05); }
  if (o.bricks) { const r = rnd(7 + Math.round(x * 100 + 200)); for (let i = 0; i < 14; i++) rect(g, 'rgba(120,60,40,.22)', x + w * .05 + r() * w * .8, y + r() * hh * .9, w * .1, w * .035); }
  if (o.step) { const n = 4, sw = w / 2 / n; g.fillStyle = wall; for (let i = 0; i < n; i++) g.fillRect(x + sw * i, y + hh - .001, w - 2 * sw * i, rh * (i + 1) / n); line(g, roof, w * .035, [].concat(...Array.from({ length: n }, (_, i) => [[x + sw * i, y + hh + rh * i / n], [x + sw * i, y + hh + rh * (i + 1) / n]]), ...Array.from({ length: n }, (_, j) => { const i = n - 1 - j; return [[x + w - sw * i, y + hh + rh * (i + 1) / n], [x + w - sw * i, y + hh + rh * i / n]]; }))); }
  else { if (o.chimney !== false) { rect(g, C.red, x + w * .7, y + hh + rh * .2, w * .12, rh * .75); rect(g, C.ink, x + w * .68, y + hh + rh * .92, w * .16, rh * .08); } poly(g, roof, [[x - w * .08, y + hh], [x + w * 1.08, y + hh], [x + w * .5, y + h]]); g.save(); g.beginPath(); g.moveTo(x - w * .08, y + hh); g.lineTo(x + w * 1.08, y + hh); g.lineTo(x + w * .5, y + h); g.clip(); for (let k = 1; k < 6; k++) line(g, 'rgba(40,20,20,.18)', w * .018, [[x - w * .1, y + hh + rh * k / 6], [x + w * 1.1, y + hh + rh * k / 6]]); g.restore(); }
  const n = o.floors || 2, fh = hh / n; for (let i = 0; i < n; i++) { const ww = w * .2, wh = fh * .48, wy = y + fh * i + fh * .3; if (i === 0) { shape(g, o.door || C.deep, g => { g.moveTo(x + w * .14, y); g.lineTo(x + w * .14, y + fh * .5); g.arc(x + w * .28, y + fh * .5, w * .14, Math.PI, 0, true); g.lineTo(x + w * .42, y); }); circ(g, C.mustard, x + w * .37, y + fh * .35, w * .018); windowPane(g, x + w * .6, wy, ww, wh, o.lit); } else for (const k of [.16, .62]) windowPane(g, x + w * k, wy, ww, wh, o.lit && (i + k * 10 | 0) % 2 === 0); }
}
function church(g, x, w, h, y = 0) { rect(g, C.paper, x, y, w, h * .5); poly(g, C.deep, [[x - w * .1, y + h * .5], [x + w * 1.1, y + h * .5], [x + w * .5, y + h]]); circ(g, C.ink, x + w / 2, y + h * .4, w * .2); circ(g, C.cream, x + w / 2, y + h * .4, w * .165); line(g, C.ink, w * .03, [[x + w * .5, y + h * .4 + w * .12], [x + w * .5, y + h * .4], [x + w * .6, y + h * .4]]); shape(g, '#7fa9b0', g => { g.moveTo(x + w * .36, y + h * .08); g.lineTo(x + w * .36, y + h * .2); g.arc(x + w * .5, y + h * .2, w * .14, Math.PI, 0, true); g.lineTo(x + w * .64, y + h * .08); }); line(g, C.ink, w * .05, [[x + w * .5, y + h], [x + w * .5, y + h * 1.13]]); line(g, C.ink, w * .05, [[x + w * .38, y + h * 1.08], [x + w * .62, y + h * 1.08]]); }
function tree(g, x, y, h, col = C.green, kind = 0) { rect(g, C.wood, x - h * .035, y, h * .07, h * .5); if (kind === 1) { for (let k = 0; k < 3; k++) poly(g, k % 2 ? col : C.moss, [[x - h * (.3 - k * .07), y + h * (.22 + k * .22)], [x + h * (.3 - k * .07), y + h * (.22 + k * .22)], [x, y + h * (.56 + k * .22)]]); } else if (kind === 2) { circ(g, col, x, y + h * .6, h * .15, h * .42); } else { circ(g, C.moss, x, y + h * .66, h * .32); circ(g, col, x - h * .06, y + h * .7, h * .27); const r = rnd(9 + Math.round(h * 999)); for (let i = 0; i < 9; i++) circ(g, 'rgba(255,255,220,.28)', x - h * .06 + (r() - .5) * h * .4, y + h * .7 + (r() - .5) * h * .4, h * .02); } }
function cat(g, x, y, h, col = C.ink) { circ(g, col, x, y + h * .32, h * .27, h * .33); circ(g, col, x + h * .05, y + h * .76, h * .2, h * .17); poly(g, col, [[x - h * .13, y + h * .8], [x - h * .1, y + h * 1.04], [x + h * .03, y + h * .88]]); poly(g, col, [[x + h * .23, y + h * .8], [x + h * .2, y + h * 1.04], [x + h * .07, y + h * .88]]); shape(g, null, g => { g.moveTo(x - h * .2, y + h * .06); g.quadraticCurveTo(x - h * .6, y, x - h * .5, y + h * .4); }, h * .09, col); circ(g, C.mustard, x - h * .02, y + h * .78, h * .035); circ(g, C.mustard, x + h * .13, y + h * .78, h * .035); }
const cloud = (g, x, y, w, f = C.paper) => { for (const [a, b, r] of [[-.34, 0, .16], [-.12, .09, .22], [.14, .06, .2], [.35, 0, .15], [0, -.02, .2]]) circ(g, f, x + a * w, y + b * w, r * w); };
function bell(g, x, y, h, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); rect(g, C.wood, -h * .06, h * .1, h * .12, h * .38); circ(g, C.wood, 0, h * .5, h * .09); shape(g, C.mustard, g => { g.moveTo(-h * .4, -h * .55); g.quadraticCurveTo(-h * .24, -h * .4, -h * .22, -h * .1); g.quadraticCurveTo(-h * .2, h * .14, 0, h * .14); g.quadraticCurveTo(h * .2, h * .14, h * .22, -h * .1); g.quadraticCurveTo(h * .24, -h * .4, h * .4, -h * .55); g.closePath(); }); circ(g, '#b57c1d', 0, -h * .58, h * .1); line(g, 'rgba(255,255,255,.55)', h * .05, [[-h * .1, 0], [-h * .14, -h * .3]]); g.restore(); }

// Ottoline Tabb, Warden of Folds. h is her height with the hat on.
function ottoline(g, x, y, h, o = {}) {
  g.save(); g.translate(x, y); g.scale(h * (o.flip ? -1 : 1), h);
  if (!o.half) { rect(g, C.ink, -.075, 0, .05, .16); rect(g, C.ink, .025, 0, .05, .16); circ(g, C.ink, -.06, .015, .045, .02); circ(g, C.ink, .06, .015, .045, .02); }
  if (o.back) line(g, C.mustard, .07, [[-.09, .55], [-.24, .4], ...(o.back)]);
  poly(g, C.mustard, [[-.1, .64], [.1, .64], [.2, .12], [-.2, .12]]); line(g, '#b57c1d', .012, [[0, .6], [0, .12]]); for (const k of [.5, .4, .3]) circ(g, C.ink, .03, k, .013);
  const arm = o.arm || [[.24, .4], [.14, .3]]; line(g, '#d3962a', .07, [[.09, .56], ...arm]); const e = arm[arm.length - 1]; circ(g, C.skin, e[0], e[1], .035);
  circ(g, C.grey, 0, .76, .125, .115); circ(g, C.skin, .01, .745, .1, .11); circ(g, C.grey, -.115, .69, .05);
  line(g, C.red, .055, [[-.09, .635], [0, .62], [.09, .635]]); line(g, C.red, .045, [[-.05, .62], [-.09, .5]]);
  poly(g, C.night, [[-.18, .82], [.18, .82], [.17, .845], [-.17, .845]]); poly(g, C.night, [[-.11, .84], [.11, .84], [.09, 1], [-.09, 1]]); rect(g, C.mustard, -.108, .845, .216, .028); circ(g, C.mustard, 0, .92, .025);
  poly(g, '#e2a884', [[.02, .765], [.075, .72], [.02, .715]]); circ(g, C.ink, -.035, .765, .013); circ(g, C.ink, .055, .77, .013); circ(g, '#eda489', -.05, .715, .02); line(g, C.ink, .008, o.mouth === 'o' ? [[.01, .685], [.03, .685]] : [[-.015, .69], [.015, .68], [.05, .692]]);
  g.restore(); return [x + e[0] * h * (o.flip ? -1 : 1), y + e[1] * h];
}
// Ivo Plume, who built the tower.
function ivo(g, x, y, h, o = {}) {
  g.save(); g.translate(x, y); g.scale(h * (o.flip ? -1 : 1), h);
  if (!o.half) { line(g, C.deep, .08, [[-.05, .4], [-.06, .06]]); line(g, C.deep, .08, [[.05, .4], [.06, .06]]); circ(g, C.wood, -.05, .02, .06, .026); circ(g, C.wood, .08, .02, .06, .026); }
  poly(g, C.paper, [[-.11, .68], [.11, .68], [.13, .36], [-.13, .36]]); for (const k of [.4, .48, .56, .64]) line(g, C.red, .028, [[-.115, k], [.115, k]]);
  const arm = o.arm || [[.23, .5], [.2, .38]]; line(g, C.red, .065, [[.1, .63], ...arm]); const e = arm[arm.length - 1]; circ(g, C.skin, e[0], e[1], .036);
  if (o.arm2) { line(g, C.red, .065, [[-.1, .63], ...o.arm2]); const f = o.arm2[o.arm2.length - 1]; circ(g, C.skin, f[0], f[1], .036); }
  circ(g, C.skin, .01, .82, .125, .13); const hair = '#8a3f22'; for (const [a, b, r] of [[-.1, .87, .06], [-.06, .94, .065], [.02, .96, .065], [.09, .93, .055], [-.13, .8, .04]]) circ(g, hair, a, b, r);
  circ(g, C.ink, -.025, .82, .015); circ(g, C.ink, .08, .825, .015); circ(g, '#eda489', -.05, .77, .024); circ(g, '#eda489', .1, .775, .022); shape(g, null, g => g.arc(.03, .785, .035, Math.PI * 1.1, Math.PI * 1.9), .011);
  g.restore(); return [x + e[0] * h * (o.flip ? -1 : 1), y + e[1] * h];
}
const folk = (g, x, y, h, col, hair, up) => { poly(g, col, [[x - h * .1, y + h * .62], [x + h * .1, y + h * .62], [x + h * .19, y], [x - h * .19, y]]); if (up) { line(g, col, h * .07, [[x - h * .08, y + h * .56], [x - h * .24, y + h * .8]]); line(g, col, h * .07, [[x + h * .08, y + h * .56], [x + h * .24, y + h * .82]]); circ(g, C.skin, x - h * .24, y + h * .82, h * .04); circ(g, C.skin, x + h * .24, y + h * .84, h * .04); } circ(g, hair, x, y + h * .81, h * .15); circ(g, C.skin, x, y + h * .77, h * .12); circ(g, C.ink, x - h * .04, y + h * .78, h * .014); circ(g, C.ink, x + h * .04, y + h * .78, h * .014); circ(g, C.ink, x, y + h * .71, h * .025, h * (up ? .03 : .008)); };

// pages: x from -1 to 1, y from -.707 to .707
function grass(g, col, dark, seed) { rect(g, col, -1, -.71, 2, 1.42); const r = rnd(seed); for (let i = 0; i < 150; i++) { const x = r() * 2 - 1, y = r() * 1.4 - .7; line(g, dark, .004, [[x - .008, y + .018], [x, y], [x + .009, y + .02]]); } for (let i = 0; i < 26; i++) { const x = r() * 2 - 1, y = r() * 1.4 - .7; circ(g, i % 3 ? C.paper : '#f2cf6a', x, y, .008); } }
function river(g, w0, w1) { const e = (s, k) => { const p = []; for (let y = -.72; y <= .73; y += .04) { const t = (y + .72) / 1.44; p.push([s * ((w0 + (w1 - w0) * t) * k) + .012 * Math.sin(y * 9), y]); } return p; }; poly(g, '#d9c590', [...e(-1, 1.18), ...e(1, 1.18).reverse()]); poly(g, C.teal, [...e(-1, 1), ...e(1, 1).reverse()]); const r = rnd(5); for (let i = 0; i < 46; i++) { const y = r() * 1.4 - .7, t = (y + .72) / 1.44, w = w0 + (w1 - w0) * t, x = (r() * 1.4 - .8) * w, l = .02 + r() * .05; shape(g, null, g => { g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + .012, x + l, y); }, .005, 'rgba(255,255,255,.5)'); } }
const bricks = (g, x0, x1, y0, y1, h, base, seed) => { rect(g, base, x0, y0, x1 - x0, y1 - y0); const r = rnd(seed); let k = 0; for (let y = y0; y < y1; y += h, k++) for (let x = x0 - (k % 2) * h * 1.1; x < x1; x += h * 2.2) { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); rect(g, `rgba(${r() < .5 ? '255,240,210' : '90,40,30'},${.05 + r() * .12})`, x + h * .08, y + h * .08, h * 2.04, h * .84); g.restore(); } };

window.Art = { C, size, sheet, poly, line, circ, rect, shape, word, rnd, windowPane, house, church, tree, cat, cloud, bell, ottoline, ivo, folk, grass, river, bricks };
})();
