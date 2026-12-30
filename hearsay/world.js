// The island: where things are, and how to walk between them.
(function (G) {
'use strict';
const W = 1800, H = 1200;
const COAST = [[330,430],[430,290],[600,215],[800,235],[980,170],[1200,150],[1400,190],[1560,300],[1620,460],[1580,620],[1480,740],[1370,830],[1240,930],[1080,985],[930,985],[820,925],[740,880],[660,850],[560,860],[450,850],[350,770],[290,650],[280,530]];
const SPOT = {quay:[650,800],bench:[765,832],office:[560,765],boathouse:[455,775],post:[600,665],shop:[730,680],pub:[860,770],well:[690,590],school:[880,615],surgery:[530,575],chapel:[1010,400],graves:[1115,430],vicarage:[900,455],
 osric:[1215,350],farm:[1300,590],field:[1410,560],crane:[1080,815],beach:[1180,905],lighthouse:[1500,345],mill:[720,390],nose:[440,365],stone:[1220,715]};
const IN = new Set(['post','shop','pub','office','boathouse','school','surgery','chapel','vicarage','osric','farm','crane','lighthouse','mill']);
const J = {j1:[660,735],j2:[790,720],j3:[790,600],j4:[1000,560],j5:[1130,640],j6:[1330,430]};
const EDGES = [['quay','j1',10],['office','j1',-8],['office','boathouse',10],['quay','bench',8],['bench','pub',-8],['j1','post',6],['j1','shop',-6],['post','well',-8],['well','shop',-8],['shop','j2',4],['j2','pub',6],['j2','j3',8],['j3','school',5],['j3','well',-5],['post','surgery',10],['surgery','nose',-30],['surgery','well',-12],
 ['well','mill',22],['mill','nose',-26],['mill','vicarage',-20],['vicarage','chapel',10],['chapel','graves',6],['graves','osric',14],['osric','j6',10],['j6','lighthouse',-14],['j6','farm',16],['farm','field',5],['school','j4',-8],['j4','vicarage',14],['j4','chapel',-10],['j4','j5',8],['j5','farm',-14],['j5','stone',12],['pub','crane',22],['crane','beach',8],['crane','stone',-16],['stone','farm',14],['school','j2',-16]];
const POS = {...SPOT, ...J}, ADJ = {}; for (const k in POS) ADJ[k] = [];
const LINES = EDGES.map(([a, b, bend]) => {
  const A = POS[a], B = POS[b], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), mx = (A[0] + B[0]) / 2 - dy / L * bend * 2, my = (A[1] + B[1]) / 2 + dx / L * bend * 2, pts = [], n = Math.max(3, Math.ceil(L / 24));
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * mx + t * t * B[0], u * u * A[1] + 2 * u * t * my + t * t * B[1]]); }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  ADJ[a].push([b, len, pts]); ADJ[b].push([a, len, pts.slice().reverse()]); return pts;
});
const cache = {};
function route(a, b) {
  const key = a + '>' + b; if (cache[key]) return cache[key];
  const D = {[a]:0}, prev = {}, done = new Set();
  for (;;) { let u = null; for (const k in D) if (!done.has(k) && (u === null || D[k] < D[u])) u = k; if (u === null || u === b) break; done.add(u);
    for (const [v, l, pts] of ADJ[u]) if (D[v] === undefined || D[u] + l < D[v]) { D[v] = D[u] + l; prev[v] = [u, pts]; } }
  let out = [], k = b; while (k !== a) { out = prev[k][1].concat(out); k = prev[k][0]; }
  return cache[key] = {pts:out, len:D[b]};
}
const nearest = (x, y) => { let k = null, m = 1e9; for (const s in POS) { const d = Math.hypot(POS[s][0] - x, POS[s][1] - y); if (d < m) { m = d; k = s; } } return k; };
Object.assign(G, {W, H, COAST, SPOT, IN, POS, LINES, route, nearest});
})(globalThis.Garrow = globalThis.Garrow || {});
