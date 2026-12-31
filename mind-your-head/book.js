// The book itself: seven spreads, eight stiff leaves and one number, t, that says how far you have turned.
// A leaf turns between t = i and i + 1. Whatever stands between two leaves is worked out from the angle they make.
(function () {
'use strict';
const { add, mul, at, vfold, parallel, layer, mirror, pages, spine } = Fold, A = window.Art, { C, sheet, poly, line, circ, rect, shape, word, rnd } = A;
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = v => v * v * (3 - 2 * v), LEAN = 72 * PI / 180, HY = .707, STACK = .009;
// printed on both sides: the back shows the same picture the other way round
const both = t => ({ tex: t.tex, rect: [-t.rect[0], -t.rect[1], t.rect[2], t.rect[3]] });
const two = (v, tex, x, y, o = {}) => [{ T: v.L, r: [-x, 0, 0, y], front: tex, back: both(tex), ...o }, { T: v.R, r: [0, x, 0, y], front: tex, back: both(tex), ...o }];
const piece = (w, h, draw, edge = .009) => sheet(-w, w, 0, h, draw, edge);
// ground strip with an arch in the middle, so that the river can run under the crease
const quay = (g, w, h, aw, ah, f = '#cdbb95') => { shape(g, f, g => { g.moveTo(-w, 0); g.lineTo(-w, h); g.lineTo(w, h); g.lineTo(w, 0); g.lineTo(aw, 0); g.ellipse(0, 0, aw, ah, 0, 0, PI); g.lineTo(-w, 0); }); shape(g, null, g => g.ellipse(0, 0, aw + .012, ah + .012, 0, 0, PI), .012, 'rgba(90,60,40,.4)'); };

// ---- Ivo's tower, used half built on page 4 and finished on page 7 ----
const TW = .15;
function towerWall(g, top) {
  poly(g, '#d8a27c', [[-.25, 0], [.25, 0], [TW, .22], [TW, top], [-TW, top], [-TW, .22]]); g.save(); g.beginPath(); [[-.25, 0], [.25, 0], [TW, .22], [TW, top], [-TW, top], [-TW, .22]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.clip(); A.bricks(g, -.25, .25, 0, top, .026, '#cf8f66', 11); g.restore();
  shape(g, C.deep, g => { g.moveTo(.04, 0); g.lineTo(.04, .1); g.arc(.09, .1, .05, PI, 0, true); g.lineTo(.14, 0); }); circ(g, C.mustard, .125, .07, .008);
  for (const [x, y] of [[-.1, .3], [.1, .42], [-.1, .56], [.1, .68], [-.1, .82], [.1, .93]]) if (y < top - .06) shape(g, '#2c3c52', g => { g.moveTo(x - .025, y); g.lineTo(x - .025, y + .05); g.arc(x, y + .05, .025, PI, 0, true); g.lineTo(x + .025, y); }, .01, C.paper);
  for (let y = .24; y < top; y += .26) rect(g, C.paper, -TW - .008, y, 2 * TW + .016, .014);
}
const balcony = () => sheet(-.12, .12, 0, .1, g => { rect(g, C.red, -.12, 0, .24, .1); rect(g, C.paper, -.12, .075, .24, .014); rect(g, C.paper, -.12, .01, .24, .01); for (let x = -.105; x < .12; x += .03) line(g, C.paper, .008, [[x, .015], [x, .08]]); });
const PARA = 1.16; // height of the parapet
function parapet(g, back) { poly(g, '#c07f58', [[-TW, 1.04], [TW, 1.04], [TW + .045, 1.09], [-TW - .045, 1.09]]); rect(g, '#d8a27c', -TW - .045, 1.085, 2 * TW + .09, PARA - 1.085); for (let k = 0; k < 8; k++) if (k % 2 === 0) rect(g, '#d8a27c', -TW - .045 + k * (2 * TW + .09) / 7.5, PARA - .002, .05, .026); rect(g, C.paper, -TW - .045, 1.095, 2 * TW + .09, .01); }
function flag(g, s) { line(g, C.wood, .013, [[s * .012, 1.1], [s * .012, Tower.h - .012]]); poly(g, C.red, [[s * .018, Tower.h - .016], [s * .085, Tower.h - .038], [s * .018, Tower.h - .064]]); }
// the two at the top. dir = -1 draws them as seen from behind the paper, looking out of the book at you
function topTwo(g, dir, o = {}) {
  g.save(); g.scale(dir, 1); const look = o.look || [0, 0];
  const O = [.062, 1.10], I = [.146, 1.10];
  A.ottoline(g, O[0], O[1] - .075, .285, { half: true, arm: [[.2, .42]], mouth: 'o' }); A.ivo(g, I[0], I[1] - .1, .25, { half: true, arm: o.wave !== undefined ? [[.2, .66 + o.wave * .05], [.2 + o.wave * .07, .9]] : [[.2, .5]] });
  if (o.big) { // eyes that can look about
    for (const [x, y, r] of [[O[0] - .012, O[1] + .144, .0105], [O[0] + .0165, O[1] + .1445, .0105], [I[0] - .0085, I[1] + .106, .0095], [I[0] + .0195, I[1] + .107, .0095]]) { circ(g, C.skin, x, y, r * 1.25); if (o.blink) line(g, C.ink, .0025, [[x - r * .8, y], [x + r * .8, y]]); else { circ(g, '#fff', x, y, r); g.lineWidth = .0014; g.strokeStyle = C.ink; g.stroke(); circ(g, C.ink, x + look[0] * dir * r * .42, y + look[1] * r * .42, r * .52); } } }
  g.restore();
}

const SPREADS = [
{ // 1 ------------------------------------------------ the town
  paint(g) { A.grass(g, '#a9bd77', '#7f9a55', 3); for (const s of [-1, 1]) { shape(g, '#e2d2a4', g => { g.moveTo(s * .16, -.72); g.bezierCurveTo(s * .5, -.45, s * .3, 0, s * .75, .2); g.lineTo(s * .86, .16); g.bezierCurveTo(s * .45, -.1, s * .62, -.45, s * .34, -.72); }); for (let k = 0; k < 5; k++) line(g, '#8b9f58', .012, [[s * (.62 + k * .07), -.66], [s * (.66 + k * .07), -.42]]); } A.river(g, .13, .07); A.tree(g, -.82, -.2, .001); },
  make: () => ({
    hill: piece(.82, .92, g => { circ(g, '#f0b94a', .34, .72, .13); for (let k = 0; k < 14; k++) { const a = k * PI / 7; line(g, '#f0b94a', .016, [[.34 + Math.cos(a) * .15, .72 + Math.sin(a) * .15], [.34 + Math.cos(a) * .185, .72 + Math.sin(a) * .185]]); } shape(g, '#7f9f6a', g => { g.moveTo(-.82, 0); g.lineTo(-.82, .3); g.bezierCurveTo(-.6, .56, -.3, .62, -.1, .5); g.bezierCurveTo(.15, .66, .5, .72, .82, .34); g.lineTo(.82, 0); }); shape(g, '#94b27a', g => { g.moveTo(-.82, 0); g.lineTo(-.82, .2); g.bezierCurveTo(-.5, .42, -.2, .3, 0, .36); g.bezierCurveTo(.3, .46, .6, .4, .82, .2); g.lineTo(.82, 0); }); A.church(g, -.34, .15, .3, .5); for (const [x, y, h] of [[-.62, .36, .16], [-.52, .4, .13], [.2, .5, .16], [.3, .5, .14], [.55, .44, .17], [.66, .36, .14]]) A.tree(g, x, y, h, C.moss, 1); }),
    back: piece(.78, .62, g => { quay(g, .78, .07, .06, .045); A.house(g, -.74, .2, .4, { y: .07, wall: '#e9c9a0', roof: C.plum, step: 1 }); A.house(g, -.52, .18, .46, { y: .07, wall: C.cream, roof: C.deep, floors: 3, step: 1 }); A.house(g, -.31, .22, .39, { y: .07, wall: C.pink, roof: C.red }); A.house(g, .1, .19, .45, { y: .07, wall: '#cfe0d2', roof: C.red, floors: 3, step: 1 }); A.house(g, .31, .2, .37, { y: .07, wall: '#f1d79b', roof: C.deep }); A.house(g, .54, .2, .43, { y: .07, wall: '#e3b89f', roof: C.plum, step: 1, floors: 3 }); }),
    front: piece(.74, .4, g => { quay(g, .74, .06, .075, .046); A.house(g, -.7, .23, .33, { y: .06, wall: C.cream, roof: C.red, beams: 1 }); A.house(g, -.4, .21, .28, { y: .06, wall: '#f1d79b', roof: C.plum }); A.tree(g, -.13, .055, .18); A.house(g, .17, .22, .29, { y: .06, wall: '#d5e3dd', roof: C.deep, door: C.red }); A.house(g, .46, .24, .33, { y: .06, wall: C.pink, roof: C.red, bricks: 1 }); }),
    near: piece(.7, .24, g => { quay(g, .7, .035, .09, .024, '#b9a679'); for (const [x, h, k] of [[-.62, .17, 0], [-.46, .2, 2], [-.36, .15, 0], [.4, .18, 0], [.55, .15, 1], [.64, .19, 2]]) A.tree(g, x, .03, h, C.green, k); A.folk(g, -.22, .03, .13, C.red, '#6b4630'); A.folk(g, -.14, .03, .1, C.deep, '#c98a3b'); A.folk(g, .2, .03, .13, C.mustard, C.ink); A.cat(g, .29, .03, .07); })
  }),
  pose(h, X) { const v = s => vfold(h, s, 1, LEAN); return [...two(v(.4), X.hill, .82, .92), ...two(v(.14), X.back, .78, .62), ...two(v(-.13), X.front, .74, .4), ...two(v(-.4), X.near, .7, .24)]; }
},
{ // 2 ------------------------------------------------ Ottoline calls
  paint(g) { rect(g, '#f0c987', -1, -.71, 2, 1.42); for (let k = 13; k > 0; k--) circ(g, k % 2 ? '#e9b765' : '#f3d398', 0, -.12, k * .13); for (const [t, x, y, h, r] of [['MIND', -.72, .38, .18, .2], ['YOUR', -.77, .1, .17, .08], ['HEADS!', .76, -.17, .15, -.1]]) word(g, C.red, t, x, y, h, { rot: r, edge: 16 }); for (const [x, y, s] of [[-.8, -.5, .2], [.8, -.52, .2]]) { g.save(); g.translate(x, y); A.house(g, -s / 2, s, s * 1.4, { y: 0, wall: C.cream, roof: C.deep }); g.restore(); } },
  make() { const face = g => {
      line(g, '#d3962a', .15, [[.3, .1], [.47, .2], [.47, .46]]); circ(g, C.skin, .47, .5, .06); A.bell(g, .48, .6, .3, -.25);
      shape(g, C.mustard, g => { g.moveTo(-.44, 0); g.bezierCurveTo(-.44, .22, -.24, .27, -.1, .3); g.lineTo(.1, .3); g.bezierCurveTo(.24, .27, .44, .22, .44, 0); }); line(g, '#b57c1d', .012, [[.05, 0], [.05, .2]]); circ(g, C.ink, .1, .1, .018); circ(g, C.ink, .1, .02, .018);
      circ(g, C.grey, 0, .62, .285, .29); circ(g, C.grey, -.29, .5, .09); circ(g, C.grey, .29, .5, .09); circ(g, C.skin, 0, .55, .235, .27);
      line(g, C.red, .1, [[-.2, .25], [0, .21], [.2, .25]]); line(g, C.red, .085, [[-.1, .2], [-.17, .02]]); for (const k of [-.12, 0, .12]) line(g, C.paper, .012, [[k - .02, .19], [k + .02, .27]]);
      circ(g, '#eda489', -.16, .48, .042); circ(g, '#eda489', .16, .48, .042);
      for (const s of [-1, 1]) { circ(g, '#fff', s * .1, .625, .058); g.lineWidth = .011; g.strokeStyle = C.ink; g.stroke(); circ(g, C.ink, s * .09, .62, .02); circ(g, '#fff', s * .09 + .007, .627, .006); line(g, C.grey, .018, [[s * .05, .705], [s * .15, .712]]); line(g, C.ink, .009, [[s * .157, .63], [s * .225, .65]]); }
      line(g, C.ink, .009, [[-.043, .632], [0, .645], [.043, .632]]);
      poly(g, '#5d1f2a', [[-.15, .425], [0, .56], [.15, .425], [0, .285]]); circ(g, '#d9596a', 0, .375, .06, .04);
      poly(g, C.night, [[-.42, .755], [.42, .755], [.39, .8], [-.39, .8]]); poly(g, C.night, [[-.25, .79], [.25, .79], [.21, 1.05], [-.21, 1.05]]); rect(g, C.mustard, -.248, .8, .496, .05); circ(g, C.mustard, -.1, .94, .058); word(g, C.night, 'W', -.1, .918, .065, { font: 'Fraunces, Georgia, serif' }); word(g, C.mustard, 'FOLDS', .09, .925, .05, { font: '"Work Sans", sans-serif' }); };
    return { bust: piece(.66, 1.06, face, .011), hi: sheet(-.16, .16, .415, .57, g => { poly(g, C.skin, [[-.15, .425], [0, .56], [.15, .425]]); poly(g, '#c8463f', [[-.15, .425], [-.105, .465], [-.03, .452], [0, .445], [.03, .452], [.105, .465], [.15, .425]]); poly(g, '#fff', [[-.09, .425], [.09, .425], [.075, .436], [-.075, .436]]); }), lo: sheet(-.16, .16, .28, .435, g => { poly(g, C.skin, [[-.15, .425], [0, .285], [.15, .425]]); poly(g, '#c8463f', [[-.15, .425], [-.1, .378], [0, .372], [.1, .378], [.15, .425]]); }), nose: sheet(-.06, .06, .505, .63, g => { poly(g, '#e2a884', [[-.05, .515], [0, .62], [.05, .515]]); }),
      hedge: piece(.7, .16, g => { for (let k = -7; k <= 7; k++) circ(g, k % 2 ? C.moss : C.green, k * .095, .06, .08, .075); rect(g, C.moss, -.7, 0, 1.4, .06); const r = rnd(3); for (let i = 0; i < 40; i++) circ(g, i % 3 ? '#a9c57c' : C.pink, r() * 1.36 - .68, r() * .12, .008); }) }; },
  pose(h, X) { const v = vfold(h, -.32, -1, LEAN), out = two(v, X.bust, .66, 1.06), lip = (tex, a, s, V) => { const p = [at(v.L, 0, V), at(v.L, -a, s), at(v.R, a, s)], y = [Math.min(s, V), Math.max(s, V)]; out.push({ T: mirror(v.L, ...p), r: [-a, 0, ...y], front: tex, backTint: [.75, .3, .3] }, { T: mirror(v.R, ...p), r: [0, a, ...y], front: tex, backTint: [.75, .3, .3] }); }; lip(X.hi, .15, .425, .56); lip(X.lo, .15, .425, .285); lip(X.nose, .05, .515, .62); out.push(...two(vfold(h, -.5, -1, LEAN), X.hedge, .7, .16)); return out; }
},
{ // 3 ------------------------------------------------ the bridge that only opens at dusk
  paint(g) { A.grass(g, '#c3c98a', '#97a35e', 8); A.river(g, .3, .2); for (const s of [-1, 1]) { rect(g, '#d9c9a0', s > 0 ? .5 : -1, .03, .5, .2); line(g, C.paper, .008, [[s * .52, .13], [s * 1, .13]]); } for (const [x, y] of [[-.62, -.4], [.7, -.45], [.55, .5]]) { rect(g, C.wood, x, y, .1, .07); line(g, '#7d5231', .006, [[x, y + .035], [x + .1, y + .035]]); rect(g, C.wood, x + .04, y + .07, .08, .06); } },
  make: () => ({
    road: sheet(-.48, .48, 0, .2, g => { rect(g, '#b98a5c', -.48, 0, .96, .2); for (let x = -.47; x < .48; x += .032) line(g, '#8f653d', .004, [[x, 0], [x, .2]]); rect(g, C.red, -.48, 0, .96, .022); rect(g, C.red, -.48, .178, .96, .022); for (let x = -.45; x < .48; x += .075) { circ(g, C.paper, x, .011, .008); circ(g, C.paper, x, .189, .008); } A.cat(g, -.3, .06, .08); }),
    boat: piece(.3, .64, g => { line(g, C.wood, .018, [[0, .1], [0, .62]]); poly(g, C.paper, [[.02, .57], [.02, .17], [.25, .17]]); for (const k of [.24, .33, .42]) line(g, C.red, .022, [[.022, k], [.022 + .23 * (.57 - k) / .4, k]]); poly(g, '#f1d79b', [[-.02, .5], [-.02, .17], [-.19, .17]]); poly(g, C.red, [[0, .625], [.075, .605], [0, .582]]); shape(g, C.deep, g => { g.moveTo(-.28, .13); g.lineTo(.28, .13); g.quadraticCurveTo(.24, .02, .17, 0); g.lineTo(-.19, 0); g.quadraticCurveTo(-.26, .05, -.28, .13); }); rect(g, C.paper, -.275, .108, .55, .014); word(g, C.cream, 'OBTUSE ANGEL', .0, .045, .042, { font: '"Work Sans", sans-serif' }); A.folk(g, -.2, .12, .12, C.red, C.ink); }),
    far: piece(.8, .26, g => { quay(g, .8, .03, .17, .022, '#a9b777'); A.house(g, -.76, .15, .21, { y: .03, wall: C.cream, roof: C.red }); A.house(g, -.58, .13, .17, { y: .03, wall: '#d5e3dd', roof: C.deep }); A.tree(g, -.36, .03, .18, C.green, 2); A.tree(g, -.28, .03, .14); A.tree(g, .28, .03, .19, C.green, 2); A.tree(g, .36, .03, .15); A.house(g, .5, .16, .2, { y: .03, wall: C.pink, roof: C.plum }); A.tree(g, .74, .03, .16); }),
    bank: piece(.78, .17, g => { rect(g, '#93ab63', -.78, 0, 1.56, .012); for (const [x, c, k, s] of [[-.62, C.red, '#6b4630', .15], [-.53, C.mustard, C.ink, .13], [-.44, C.plum, '#c98a3b', .15], [.46, C.deep, '#6b4630', .14], [.56, C.pink, C.ink, .15], [.67, C.green, '#8a3f22', .12]]) A.folk(g, x, .008, s, c, k, x > .5 && x < .6); })
  }),
  pose(h, X, th) { const b = parallel(h, .48, .48, .48, .48), up = mul(h.m, .006), T = q => ({ ...q, o: add(q.o, add(up, mul(h.e, .03))) }); return [...two(vfold(h, .4, -1, LEAN), X.far, .8, .26), { T: T(b.L), r: [-.48, 0, 0, .2], front: X.road, backTint: [.6, .42, .28] }, { T: T(b.R), r: [0, .48, 0, .2], front: X.road, backTint: [.6, .42, .28] }, ...two(vfold(h, -.24, -1, LEAN), X.boat, .3, .64), ...two(vfold(h, -.44, -1, LEAN), X.bank, .78, .17)]; }
},
{ // 4 ------------------------------------------------ the plan
  paint(g) { rect(g, '#dcc89a', -1, -.71, 2, 1.42); const r = rnd(21); for (let i = 0; i < 260; i++) circ(g, i % 2 ? '#cdb684' : '#e8d8b0', r() * 2 - 1, r() * 1.4 - .7, .006 + r() * .012); // the plan, pinned to the ground
    g.save(); g.translate(.62, -.3); g.rotate(-.12); rect(g, '#3f6f95', -.24, -.3, .48, .6); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .003; for (let k = -.22; k < .24; k += .04) { line(g, 'rgba(255,255,255,.18)', .003, [[k, -.3], [k, .3]]); } for (let k = -.28; k < .3; k += .04) line(g, 'rgba(255,255,255,.18)', .003, [[-.24, k], [.24, k]]); const w = '#eef6fb'; line(g, w, .007, [[-.06, -.25], [-.045, -.18], [-.045, .15], [-.065, .17], [-.065, .2], [.065, .2], [.065, .17], [.045, .15], [.045, -.18], [.06, -.25], [-.06, -.25]]); line(g, w, .005, [[0, .2], [0, .27], [.04, .255], [0, .24]]); line(g, '#ffd777', .006, [[-.2, .14], [.2, .14]]); word(g, '#ffd777', 'SKY', -.16, .15, .04, { font: '"Work Sans", sans-serif' }); word(g, w, '1¼"', .14, .175, .05); line(g, w, .004, [[.1, .14], [.1, .27]]); g.restore();
    for (const [x, y] of [[-.7, -.2], [-.55, -.27], [-.75, -.32]]) A.bricks(g, x, x + .13, y, y + .06, .02, '#cf8f66', 4); },
  make: () => ({
    town: piece(.8, .46, g => { rect(g, '#cdbb95', -.8, 0, 1.6, .03); A.house(g, -.76, .2, .36, { y: .02, wall: C.cream, roof: C.red }); A.house(g, -.53, .18, .42, { y: .02, wall: '#cfe0d2', roof: C.deep, step: 1, floors: 3 }); A.house(g, -.32, .2, .33, { y: .02, wall: '#f1d79b', roof: C.plum }); A.house(g, .12, .2, .35, { y: .02, wall: C.pink, roof: C.deep }); A.house(g, .35, .18, .42, { y: .02, wall: '#e9c9a0', roof: C.red, step: 1, floors: 3 }); A.house(g, .56, .2, .32, { y: .02, wall: '#d5e3dd', roof: C.plum }); }),
    tower: piece(.36, .99, g => { for (const s of [-1, 1]) { line(g, C.wood, .014, [[s * .22, 0], [s * .22, .92]]); for (let y = .12; y < .95; y += .2) line(g, C.wood, .014, [[s * .13, y], [s * .3, y]]); line(g, C.wood, .012, [[s * .3, 0], [s * .3, .92]]); for (let y = .12; y < .9; y += .2) line(g, C.wood, .008, [[s * .22, y], [s * .3, y + .2]]); } towerWall(g, .92); for (let k = -3; k < 3; k += 2) rect(g, '#cf8f66', k * .05, .918, .05, .03); A.cat(g, .1, .915, .075); }),
    balcony: balcony(),
    two: piece(.62, .5, g => { rect(g, '#b7a272', -.62, 0, 1.24, .014); const e = A.ottoline(g, -.36, .01, .46, { arm: [[.2, .42], [.27, .5]] }); line(g, C.mustard, .016, [[e[0], .03], [e[0], .45]]); for (let k = 0; k < 9; k++) line(g, C.ink, .004, [[e[0] - .008, .06 + k * .045], [e[0] + .004, .06 + k * .045]]); A.ivo(g, .33, .01, .34, { flip: true, arm: [[.26, .7], [.3, .9]] }); rect(g, C.wood, .43, .01, .13, .09); line(g, '#7d5231', .008, [[.43, .055], [.56, .055]]); word(g, C.cream, 'TOP BIT', .495, .02, .028, { font: '"Work Sans", sans-serif' }); })
  }),
  pose(h, X) { const v = vfold(h, Tower.s, -1, LEAN), out = [...two(vfold(h, .2, -1, LEAN), X.town, .8, .46), ...two(v, X.tower, .36, .99), ...two(vfold(h, -.52, -1, LEAN), X.two, .62, .5)]; for (const y of [.3, .56, .76]) { const p = parallel({ ...v.crease, o: at(v.L, 0, y) }, .07, .07, .115, .115); out.push({ T: p.L, r: [-.115, 0, 0, .1], front: X.balcony }, { T: p.R, r: [0, .115, 0, .1], front: X.balcony }); } return out; }
},
{ // 5 ------------------------------------------------ the sky comes down
  paint(g) { const s = g.createLinearGradient(0, -.71, 0, .71); s.addColorStop(0, '#3b4a72'); s.addColorStop(1, '#5a5a86'); g.fillStyle = s; g.fillRect(-1, -.71, 2, 1.42); const r = rnd(77); for (let i = 0; i < 60; i++) poly(g, i % 2 ? '#46557f' : '#33416a', (() => { const x = r() * 2 - 1, y = r() * 1.4 - .7, w = .06 + r() * .08; return [[x, y], [x + w, y], [x + w, y + .05], [x, y + .05]]; })()); A.river(g, .1, .06); },
  make: () => ({
    sky: piece(.76, 1.08, g => { const s = g.createLinearGradient(0, 0, 0, 1.08); s.addColorStop(0, '#e8a07a'); s.addColorStop(.32, '#b8748a'); s.addColorStop(.62, '#4a4c84'); s.addColorStop(1, '#232d50'); shape(g, s, g => { g.moveTo(-.76, 0); g.lineTo(-.76, .4); g.bezierCurveTo(-.74, .85, -.4, 1.06, 0, 1.06); g.bezierCurveTo(.4, 1.06, .74, .85, .76, .4); g.lineTo(.76, 0); }); const r = rnd(31); for (let i = 0; i < 70; i++) { const a = r() * PI, d = .55 + r() * .45, x = Math.cos(a) * d * .7, y = .3 + Math.sin(a) * d * .72; if (y > .5) circ(g, '#fff3cf', x, y, .003 + r() * .006); } circ(g, '#fbe9b4', -.36, .74, .1); circ(g, '#eed69a', -.33, .77, .022); circ(g, '#eed69a', -.39, .71, .016); circ(g, '#eed69a', -.34, .69, .01); A.cloud(g, .4, .66, .3, '#6a6596'); A.cloud(g, -.1, .5, .34, '#a0708f'); A.cloud(g, .5, .42, .36, '#d58f86'); A.cloud(g, -.55, .4, .28, '#d58f86'); }, .013),
    roofs: piece(.8, .5, g => { rect(g, '#2f3a5e', -.8, 0, 1.6, .05); A.house(g, -.78, .22, .42, { wall: '#5b5f8c', roof: '#38335c', lit: 1 }); A.house(g, -.52, .2, .48, { wall: '#6f6a90', roof: '#4a2f50', lit: 1, step: 1, floors: 3 }); A.house(g, -.28, .22, .36, { wall: '#595a86', roof: '#38335c', lit: 1 }); A.house(g, .08, .21, .39, { wall: '#6f6a90', roof: '#38335c', lit: 1 }); A.house(g, .33, .2, .47, { wall: '#5b5f8c', roof: '#4a2f50', lit: 1, step: 1, floors: 3 }); A.house(g, .56, .22, .4, { wall: '#65638d', roof: '#38335c', lit: 1 }); }),
    seat: piece(.5, .56, g => { rect(g, '#7a4a56', -.44, 0, .88, .16); for (const x of [-.36, -.18, .12, .3]) A.windowPane(g, x, .04, .07, .08, 1); poly(g, '#a84a3c', [[-.5, .15], [.5, .15], [.36, .3], [-.36, .3]]); for (let k = 0; k < 3; k++) for (let x = -.44 + k * .04; x < .44 - k * .04; x += .055) shape(g, null, g => g.arc(x + .027, .2 + k * .036, .026, PI, 0), .006, '#7d3029'); rect(g, '#7d3029', -.37, .288, .74, .022); A.ottoline(g, -.12, .27, .29, { half: true, arm: [[.22, .36], [.3, .34]] }); A.ivo(g, .13, .255, .24, { half: true, arm2: [[-.24, .5], [-.3, .72]] }); for (const [x, c] of [[-.13, C.ink], [-.08, C.ink], [.11, C.deep], [.16, C.deep]]) { line(g, c, .02, [[x, .3], [x + .005, .235]]); } rect(g, '#7a4a56', -.38, .28, .08, .14); rect(g, '#38335c', -.39, .41, .1, .02); A.cat(g, .3, .305, .1, '#1d2238'); })
  }),
  pose(h, X) { return [...two(vfold(h, .42, 1, LEAN), X.sky, .76, 1.08), ...two(vfold(h, .15, 1, LEAN), X.roofs, .8, .5), ...two(vfold(h, -.16, 1, LEAN), X.seat, .5, .56)]; }
},
{ // 6 ------------------------------------------------ the stairs
  paint(g) { A.bricks(g, -1, 1, -.71, .71, .07, '#7d6a78', 17); const s = g.createRadialGradient(0, .25, .1, 0, .1, 1); s.addColorStop(0, 'rgba(255,205,120,.45)'); s.addColorStop(1, 'rgba(30,25,60,.45)'); g.fillStyle = s; g.fillRect(-1, -.71, 2, 1.42); for (const x of [-.72, .72]) { shape(g, '#26324f', g => { g.moveTo(x - .1, .1); g.lineTo(x - .1, .35); g.arc(x, .35, .1, PI, 0, true); g.lineTo(x + .1, .1); }, .025, '#b9a8a4'); circ(g, '#fff3cf', x + .03, .37, .012); circ(g, '#fff3cf', x - .04, .27, .009); circ(g, '#fff3cf', x + .05, .2, .009); line(g, '#b9a8a4', .012, [[x, .1], [x, .45]]); } word(g, '#e9d9c4', 'UP', -.72, -.36, .16, { rot: .1 }); word(g, '#e9d9c4', '(ALSO DOWN)', -.72, -.45, .05, { rot: .1, font: '"Work Sans", sans-serif' }); },
  make: () => ({
    tread: sheet(-.46, .46, 0, .19, g => { rect(g, '#d9c3a2', -.46, 0, .92, .19); rect(g, C.red, -.17, 0, .34, .19); rect(g, C.mustard, -.17, 0, .014, .19); rect(g, C.mustard, .156, 0, .014, .19); rect(g, '#b89a72', -.46, 0, .92, .012); }),
    riser: sheet(-.46, .46, 0, .11, g => { rect(g, '#b99b78', -.46, 0, .92, .11); for (let x = -.43; x < .46; x += .1) rect(g, '#a4855f', x, .02, .07, .07); rect(g, '#b23f2c', -.17, 0, .34, .11); rect(g, C.mustard, -.17, 0, .014, .11); rect(g, C.mustard, .156, 0, .014, .11); }),
    side: sheet(0, 1, 0, 1, g => A.bricks(g, 0, 1, 0, 1, .09, '#a4855f', 5)),
    arch: piece(.32, .66, g => { shape(g, '#b9a8a4', g => { g.moveTo(-.3, 0); g.lineTo(-.3, .36); g.arc(0, .36, .3, PI, 0, true); g.lineTo(.3, 0); }); shape(g, '#2b3760', g => { g.moveTo(-.22, 0); g.lineTo(-.22, .35); g.arc(0, .35, .22, PI, 0, true); g.lineTo(.22, 0); }); for (const [x, y] of [[-.12, .45], [.06, .5], [.15, .36], [-.16, .28], [-.04, .4]]) circ(g, '#fff3cf', x, y, .007); circ(g, '#fbe9b4', .1, .43, .035); A.ivo(g, -.11, .0, .27, { arm: [[.22, .72], [.3, .92]] }); for (let k = 0; k <= 8; k++) { const a = PI * k / 8; line(g, '#8f7d82', .006, [[Math.cos(a) * .22, .355 + Math.sin(a) * .22], [Math.cos(a) * .3, .355 + Math.sin(a) * .3]]); } }),
    ott: piece(.16, .4, g => { const e = A.ottoline(g, -.01, 0, .38, { arm: [[.22, .42], [.3, .5]], arm2: 1 }); line(g, C.ink, .006, [[e[0], e[1]], [e[0], e[1] - .02]]); rect(g, '#ffd777', e[0] - .016, e[1] - .065, .032, .045); rect(g, C.ink, e[0] - .02, e[1] - .025, .04, .008); rect(g, C.ink, e[0] - .02, e[1] - .072, .04, .008); circ(g, C.teal, -.085, .15, .02, .035); rect(g, C.cream, -.097, .18, .024, .014); })
  }),
  pose(h, X) { const out = [], n = 6, D = .175, y0 = -.52, side = X.side; let top;
    for (let i = 0; i < n; i++) { const a = .46 - i * .024, k = .085 * (i + 1), y = y0 + i * D, L = layer(h, a, k), off = (T, v) => ({ ...T, o: add(T.o, mul(h.e, v)) });
      out.push({ T: off(L.L, y), r: [-a, 0, 0, D], front: X.tread, ao: .25 }, { T: off(L.R, y), r: [0, a, 0, D], front: X.tread, ao: .25 }, { T: L.mid, r: [y, y + D, 0, k], front: side }, { T: L.wl, r: [-y - D, -y, 0, k], front: side }, { T: L.wr, r: [y, y + D, 0, k], front: side });
      const v = vfold(i ? top : h, y - .001, 1, 88 * PI / 180); out.push(...two(v, X.riser, a, .087)); top = L.hinge; if (i === 2) out.push(...two(vfold(top, y + .05, 1, LEAN), X.ott, .16, .4)); }
    out.push(...two(vfold(top, .5, 1, LEAN), X.arch, .32, .66)); return out; }
},
{ // 7 ------------------------------------------------ all the way up
  paint(g) { A.grass(g, '#b9b878', '#8d9455', 14); const s = g.createLinearGradient(0, -.71, 0, .71); s.addColorStop(0, 'rgba(255,190,110,.4)'); s.addColorStop(1, 'rgba(235,130,100,.35)'); g.fillStyle = s; g.fillRect(-1, -.71, 2, 1.42); for (const q of [-1, 1]) shape(g, '#d9c9a0', g => { g.moveTo(0, -.3); g.quadraticCurveTo(q * .5, -.35, q * 1, -.1); g.lineTo(q * 1, -.2); g.quadraticCurveTo(q * .5, -.48, 0, -.42); }); },
  make: () => ({
    town: piece(.8, .46, g => { rect(g, '#7c8a68', -.8, 0, 1.6, .03); const w = ['#e6c1a0', '#d3b7a8', '#e8cf9a', '#dba98f', '#c9cdbd', '#e3bfa3']; A.house(g, -.77, .2, .36, { y: .02, wall: w[0], roof: C.red, lit: 1 }); A.house(g, -.54, .18, .42, { y: .02, wall: w[1], roof: C.deep, step: 1, floors: 3, lit: 1 }); A.house(g, -.33, .2, .33, { y: .02, wall: w[2], roof: C.plum, lit: 1 }); A.house(g, .13, .2, .35, { y: .02, wall: w[3], roof: C.deep, lit: 1 }); A.house(g, .36, .18, .42, { y: .02, wall: w[4], roof: C.red, step: 1, floors: 3, lit: 1 }); A.house(g, .57, .2, .32, { y: .02, wall: w[5], roof: C.plum, lit: 1 }); }),
    tower: piece(.36, Tower.h + .01, g => { topTwo(g, 1); flag(g, -1); towerWall(g, 1.05); parapet(g); }, .006),
    bare: piece(.36, Tower.h + .01, g => { flag(g, -1); towerWall(g, 1.05); parapet(g); }, .006),
    towerBack: sheet(-.36, .36, 0, Tower.h + .01, g => { rect(g, C.paper, -.36, 0, .72, 1.4); topTwo(g, -1); flag(g, 1); towerWall(g, 1.05); parapet(g); }),
    balcony: balcony(),
    crowd: piece(.74, .27, g => { rect(g, '#6d8557', -.74, 0, 1.48, .012); [[-.66, C.red, '#6b4630'], [-.55, C.deep, C.ink], [-.44, C.plum, '#c98a3b'], [-.2, C.mustard, C.ink], [.2, C.pink, '#8a3f22'], [.31, C.green, '#6b4630'], [.42, C.red, C.ink], [.55, C.deep, '#c98a3b'], [.65, C.mustard, '#6b4630']].forEach(([x, c, k], i) => A.folk(g, x, .008, .15 + .03 * (i * 7 % 3), c, k, i % 2 === 0)); A.folk(g, -.32, .008, .2, C.paper, C.paper); rect(g, C.paper, -.355, .165, .07, .05); circ(g, C.paper, -.32, .215, .045, .025); A.bell(g, -.255, .2, .075, -.5); })
  }),
  pose(h, X, th, B) { const v = vfold(h, Tower.s, -1, LEAN), up = B.t > 6, out = two(v, up ? X.tower : X.bare, .36, Tower.h + .01, up ? { back: X.towerBack } : {}); // nobody is up there until the page before has been turned
    if (B.peekTex && B.t > 7.4) { out[1].r = [0, .36, 0, 1.1]; out.push({ T: v.R, r: [0, .24, 1.1, Tower.h + .005], front: X.tower, back: B.peekTex }); } // their faces are redrawn as they blink
    if (th < .03) return out;
    out.push(...two(vfold(h, .2, -1, LEAN), X.town, .8, .46), ...two(vfold(h, -.52, -1, LEAN), X.crowd, .74, .27));
    for (const y of [.3, .56, .82]) { const p = parallel({ ...v.crease, o: at(v.L, 0, y) }, .07, .07, .115, .115); out.push({ T: p.L, r: [-.115, 0, 0, .1], front: X.balcony }, { T: p.R, r: [0, .115, 0, .1], front: X.balcony }); }
    return out; }
}];

const COVER = () => sheet(-1.02, 1.02, -.727, .727, g => {
  rect(g, '#a93c2c', -1.02, -.73, 2.04, 1.46); const r = rnd(6); for (let i = 0; i < 500; i++) rect(g, i % 2 ? 'rgba(255,220,190,.05)' : 'rgba(60,10,10,.06)', r() * 2.04 - 1.02, r() * 1.46 - .73, .03, .004);
  for (const s of [-1, 1]) { g.strokeStyle = '#ecc36a'; g.lineWidth = .009; g.strokeRect(s > 0 ? .1 : -.96, -.665, .86, 1.33); g.lineWidth = .003; g.strokeRect(s > 0 ? .12 : -.94, -.645, .82, 1.29); }
  const y = '#f3d48a'; word(g, y, 'MIND', .53, .39, .2); word(g, y, 'YOUR', .53, .2, .2); word(g, y, 'HEAD', .53, .01, .2); word(g, y, 'a book in which', .53, -.1, .05, { style: 'italic 400' }); word(g, y, 'everything folds flat', .53, -.155, .05, { style: 'italic 400' });
  g.save(); g.beginPath(); g.rect(.12, -.645, .82, .46); g.clip(); for (let k = 0; k < 7; k++) { const x = .13 + k * .118, h = .2 + .06 * ((k * 5) % 3); poly(g, y, [[x, -.65], [x, -.65 + h * .7], [x + .055, -.65 + h], [x + .11, -.65 + h * .7], [x + .11, -.65]]); rect(g, '#a93c2c', x + .025, -.65 + h * .4, .022, .035); rect(g, '#a93c2c', x + .063, -.65 + h * .4, .022, .035); } g.restore();
  word(g, y, 'Nothing may stick out.', -.53, .02, .055, { style: 'italic 400' }); A.bell(g, -.53, .2, .15);
});
const EDGE = () => sheet(0, 1, 0, 1, g => { rect(g, '#efe4cb', 0, 0, 1, 1); for (let k = 0; k < 14; k++) line(g, k % 3 ? '#cdbf9f' : '#a8987a', .018, [[0, k / 14 + .03], [1, k / 14 + .03]]); });

class Book {
  constructor(cv, o = {}) { this.P = new Paper(cv, o); this.t = 0; this.tex = {}; this.n = SPREADS.length; this.yaw = 0; this.look = [0, 0]; this.fixed = this.up(COVER()); this.edge = this.up(EDGE()); }
  up(a, old) { return this.P.texture(a.canvas, a.rect, old); }
  refont() { this.fixed = this.up(COVER()); for (const k in this.tex) { for (const n in this.tex[k]) this.P.free(this.tex[k][n]); delete this.tex[k]; } this.peekTex = null; }
  need(k) { // pictures are only kept for the spreads near by; the last one always, because it sticks out
    if (k < 1 || k > this.n || this.tex[k]) return false; const d = SPREADS[k - 1], X = { page: this.up(sheet(-1, 1, -HY, HY, d.paint)) }; for (const [n, a] of Object.entries(d.make())) X[n] = this.up(a); this.tex[k] = X; return true;
  }
  tidy() { for (const k in this.tex) if (Math.abs(k - this.t) > 2.2 && +k !== this.n) { for (const n in this.tex[k]) this.P.free(this.tex[k][n]); delete this.tex[k]; } }
  peek(blink, wave) { this.peekTex = this.up(sheet(-.24, 0, 1.1, Tower.h + .005, g => { topTwo(g, -1, { big: 1, blink, wave, look: this.look }); parapet(g); }), this.peekTex); }
  angles(k) { const a = clamp(this.t - k + 1) * PI, b = clamp(this.t - k) * PI; return [a, b]; }
  opening(k) { const [a, b] = this.angles(k); return a - b; }
  items() {
    const t = this.t, n = this.n, out = [], lo = Math.floor(t), Y = [0, 1, 0], page = [];
    const zr = -STACK * Math.max(0, n - 1 - t), zl = -STACK * Math.max(0, t - 1);
    const leaf = (i, z) => { const a = clamp(t - i) * PI, T = { o: [0, 0, z], X: [Math.cos(a), 0, Math.sin(a)], Y }, up = [-Math.sin(a), 0, Math.cos(a)], open = k => .5 * (1 - this.opening(k) / PI);
      const F = this.tex[i], B = this.tex[i + 1];
      out.push({ T, r: [0, 1, -HY, HY], front: F ? F.page : this.edge, back: B && B.page, ao: Math.max(F && a < PI * .999 ? open(i) : 0, B && a > .003 ? open(i + 1) : 0) });
      if (i === 0 || i === n) { const s = i === 0 ? 1 : -1, d = .013, U = { ...T, o: add(T.o, mul(up, s * d)) }, w = 1.02, hy = .727, red = [.60, .2, .15];
        out.push({ T: U, r: [0, w, -hy, hy], front: i === 0 ? this.fixed : null, back: i === n ? this.fixed : null, ...(i ? { mask: null } : {}) });
        if (i === n) out[out.length - 1].front = this.fixed; if (i === 0) out[out.length - 1].backTint = red;
        const N = mul(up, s * d); for (const y of [-hy, hy]) out.push({ T: { o: add(T.o, [0, y, 0]), X: T.X, Y: N }, r: [0, w, 0, 1], color: red }); out.push({ T: { o: add(T.o, mul(T.X, w)), X: Y, Y: N }, r: [-hy, hy, 0, 1], color: red });
        this[i ? 'cR' : 'cL'] = U.o; } };
    const lift = .016 * clamp(t - n);
    for (const i of new Set([0, n, lo - 1, lo, lo + 1, Math.ceil(t)])) if (i >= 0 && i <= n) leaf(i, i === n ? zr + lift : i === 0 && t >= 1 ? zl : 0);
    const S = (x0, x1, z) => { if (z > -.001) return; const s = x1 > 0 ? 1 : -1; for (const y of [-HY, HY]) out.push({ T: { o: [0, y, z], X: [1, 0, 0], Y: [0, 0, -z] }, r: [x0, x1, 0, 1], front: { tex: this.edge.tex, rect: [x0, x1, 0, 1] } }); out.push({ T: { o: [s, 0, z], X: [0, 1, 0], Y: [0, 0, -z] }, r: [-HY, HY, 0, 1], front: { tex: this.edge.tex, rect: [-HY, HY, 0, 1] } }); };
    S(0, 1, zr); S(-1, 0, zl);
    const sp = Fold.sub(this.cL, this.cR), sl = Fold.len(sp); out.push({ T: { o: this.cR, X: [0, 1, 0], Y: sp }, r: [-.727, .727, 0, 1], color: [.55, .18, .13] });
    for (let k = 1; k <= n; k++) { let [a, b] = this.angles(k), th = a - b; const X = this.tex[k]; if (!X) continue; const min = .012; if (th < min * 2 && k !== n) continue; if (th < min) { if (a >= PI) b = PI - min; else a = min; th = min; }
      out.push(...SPREADS[k - 1].pose(spine(a, b, k === n ? zr : 0), X, th, this)); }
    this.low = Math.min(zr, zl) - .0145; out.push({ T: { o: [0, 0, this.low], X: [1, 0, 0], Y }, r: [-9, 9, -9, 9], color: [.24, .42, .42], fog: 5, noShadow: true });
    return out;
  }
  cam() {
    const t = this.t, n = this.n, asp = this.P.cv.width / this.P.cv.height, a = ease(clamp(t)), z = ease(clamp((t - n - .2) / .8)), mix = (p, q, k) => p + (q - p) * k, m3 = (p, q, k) => p.map((v, i) => mix(v, q[i], k));
    const T = [0, .28, .2, .1, .1, .42, .5, .42, .42], k0 = Math.floor(t), tall = mix(T[k0], T[Math.min(n + 1, k0 + 1)], ease(t - k0));
    let c = m3([.5, .05, 0, 56, 1.35, 1.6], [0, .04, .17 + tall * .42, 35, 2.3, 1.42 + tall], a); c = m3(c, [-.43, .74, 0, 58, .92, .7], z); const th = clamp(this.opening(Math.max(1, Math.min(n, Math.round(t)))) / PI);
    const fov = 26 * PI / 180, el = c[3] * PI / 180, w = c[4], h = c[5] + (a * (1 - z)) * .12, d = Math.max(w / asp, h) / 2 / Math.tan(fov / 2) + (a * (1 - z)) * .5, y = this.yaw * (1 - z * .6), at = [c[0], c[1], c[2]];
    return { at, eye: [at[0] + d * Math.sin(y) * Math.cos(el), at[1] - d * Math.cos(y) * Math.cos(el), at[2] + d * Math.sin(el)], fov, mid: [0, 0, .15], span: 1.75 };
  }
  draw() { for (const k of [Math.floor(this.t), Math.ceil(this.t), Math.floor(this.t) + 1, this.n]) this.need(k); this.P.draw(this.items(), this.cam()); }
}
window.Book = Book; window.SPREADS = SPREADS;
})();
