// node mind-your-head/check.js : is the paper really paper? Every mechanism must keep its lengths at every angle,
// stay between the pages, and shut flat.
const F = require('./fold.js'), { at, sub, len, dot, add, mul } = F, R = Math.PI / 180, dist = (a, b) => len(sub(a, b));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } }, near = (a, b, m, e = 1e-6) => ok(Math.abs(a - b) < e, `${m}: ${a} vs ${b}`);
const inside = (h, p, m) => { const q = sub(p, h.o), a = dot(q, F.cross(h.e, h.l)), b = dot(q, F.cross(h.r, h.e)); ok(a > -1e-6 && b > -1e-6, m + ' goes through a page'); };
for (let th = 1; th <= 180; th += .5) {
  const h = F.spine((90 + th / 2) * R, (90 - th / 2) * R);
  for (const [d, a, b] of [[-1, 72, 90], [1, 72, 90], [-1, 80, 90], [1, 50, 50], [-1, 60, 75]]) {
    const v = F.vfold(h, .1, d, a * R, b * R), u = v.crease.e;
    near(len(u), 1, 'crease length'); near(dot(u, mul(v.L.X, -1)), Math.cos(b * R), 'left panel angle'); near(dot(u, v.R.X), Math.cos(b * R), 'right panel angle');
    inside(h, add(v.L.o, u), 'V-fold');
  }
  for (const [a, b, c, d] of [[.4, .4, .4, .4], [.3, .2, .5, .6], [.2, .4, .4, .2]]) {
    const p = F.parallel(h, a, b, c, d); near(dist(at(p.L, -c, 0), at(F.pages(h).L, -a, 0)), 0, 'left foot'); near(dist(at(p.R, d, 0), at(F.pages(h).R, b, 0)), 0, 'right foot');
    inside(h, p.L.o, 'parallel fold'); ok(!p.stretched, 'stretched');
    if (th === 1) near(dist(p.L.o, add(h.o, mul(h.m, a + c))), 0, 'shuts flat', .02);
  }
}
// the cutting table: a step on a step on a step, a mouth, a stand-up shape, a window
const ops = [{ k: 'box', f: 0, s0: -80, s1: 80, a: 60, b: 40 }, { k: 'box', f: 1, s0: -40, s1: 40, a: 20, b: 20 }, { k: 'box', f: 2, s0: 45, s1: 75, a: 15, b: 15 }, { k: 'flag', f: 2, side: 1, pts: [[-20, -70], [0, -70], [0, -50], [-20, -50]] }, { k: 'win', pts: [[70, 0], [80, 0], [80, 20], [70, 20]] }];
const mouth = [{ k: 'lips', f: 0, lo: 40, hi: 30, pts: [[-40, 0], [-20, 8], [0, -6], [20, 8], [40, 0]] }, { k: 'box', f: 2, s0: -30, s1: -15, a: 6, b: 6 }];
for (const [name, set] of [['steps', ops], ['mouth', mouth]]) {
  const S = new F.Sheet(); for (const o of set) { const no = S.apply(o); ok(!no, name + ': ' + no); } ok(S.shake() === 0, name + ': paper fell out');
  for (let th = 2; th <= 180; th += 2) { const h = F.spine((90 + th / 2) * R, (90 - th / 2) * R), P = F.pages(h), T = S.place(P.L, P.R);
    for (const f of S.folds) for (const s of [f.s0, f.s1]) { const q = F.global(f, 0, s); near(dist(at(T[f.L], ...q), at(T[f.R], ...q)), 0, `${name}: fold tears at ${th}`, 1e-6); }
    for (const t of T) { near(len(t.X), 1, 'stretched'); near(dot(t.X, t.Y), 0, 'sheared'); }
    if (th === 180) for (const t of T) near(dist(at(t, 30, 40), [30, 40, 0]), 0, name + ' lies flat when open', 1e-6);
  }
  const back = F.unpack(F.pack(set, true, 'hé')); ok(JSON.stringify(back.ops) === JSON.stringify(set) && back.words === 'hé' && back.turn, name + ' survives a link');
  const l = S.lines(); console.log(name, 'cuts', l.cut.length, 'valley', l.valley.length, 'mountain', l.mountain.length, 'sticks out', S.sticksOut());
}
const loose = new F.Sheet([{ k: 'win', pts: [[20, 0], [60, 0], [60, 5], [20, 5]] }, { k: 'win', pts: [[20, 40], [60, 40], [60, 35], [20, 35]] }, { k: 'win', pts: [[20, 0], [25, 0], [25, 40], [20, 40]] }, { k: 'win', pts: [[60, 0], [55, 0], [55, 40], [60, 40]] }]);
near(loose.fell, 30 * 30, 'a square cut loose falls out', 5);
// the tower: how far does it stick out of the shut book? (page 210 mm tall is 1.414 units)
const T = require('./tower.js'); console.log('tower sticks out', (T.out * 148.5).toFixed(1), 'mm =', (T.out * 148.5 / 25.4).toFixed(2), 'inch');
console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
