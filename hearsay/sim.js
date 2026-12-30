// The day itself: walking, meeting, telling, believing, and doing something about it.
// The whole state is plain data, and every throw of the dice is a hash of (seed, day, minute, who, what for).
// So two runs of the same day differ only because of what the visitor did.
(function (G) {
'use strict';
const {P, IDS, REL, SECRETS, SPOT, IN, POS, K, SCENES} = G;
const IX = Object.fromEntries(IDS.map((k, i) => [k, i]));
const DOW = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const DAWN = 350, DUSK = 1350; // 05:50 to 22:30
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
const rnd = (S, ...k) => hash(S.seed + '|' + S.day + '|' + k.join('|'));
const rel = (S, a, b) => a === b ? 1 : Math.max(-1, Math.min(1, REL[a][b].v + ((S.rel[a] || {})[b] || 0)));
const nudge = (S, a, b, d) => { if (a === b) return; (S.rel[a] = S.rel[a] || {}); S.rel[a][b] = Math.max(-1, Math.min(1, (S.rel[a][b] || 0) + d)); };
const log = (S, type, text, x) => { S.log.push({t:S.min, day:S.day, type, text, ...x}); };
const N = id => P[id].name;

function create(seed) {
  const S = {seed:String(seed), day:0, min:DAWN, nodes:[], roots:[], log:[], rel:{}, convs:[], who:{}, stock:{}, found:[], true_:[], nid:0, weather:0, diary:{}, buried:3, cakes:0};
  for (const id of IDS) S.who[id] = {id, x:SPOT[P[id].home][0], y:SPOT[P[id].home][1], at:P[id].home, path:null, bel:{}, chat:{}, err:[], cur:null, conv:null, got:{}, did:[], seen:{}, act:'asleep', ail:0};
  dawn(S); return S;
}
const GOODS = ['tea','flour','soap','candles','coffee','salt'];
function dawn(S) {
  S.min = DAWN; S.convs = []; S.log = S.log.filter(l => l.day >= S.day - 1); S.weather = rnd(S, 'wx') < .12 ? 2 : rnd(S, 'wx') < .4 ? 1 : 0;
  if (S.day === 0 || S.day % 7 === 1 || S.day % 7 === 4) for (const g of GOODS) S.stock[g] = 9;
  if (rnd(S, 'bury') < .5) S.buried = 3;
  for (const id of IDS) { const w = S.who[id], h = P[id].home; w.x = SPOT[h][0]; w.y = SPOT[h][1]; w.at = h; w.path = null; w.err = []; w.cur = null; w.conv = null; w.chat = {}; w.got = {}; w.did = []; w.seen = {}; w.ail = 0; w.act = 'asleep'; w.toldN = 0; w.slot = -1;
    for (const r in w.bel) { const b = w.bel[r]; b.conf -= b.v.no ? .3 : .12; b.told = {}; if (b.conf < .3 || S.roots[r].day < S.day - 2) delete w.bel[r]; }
    w.plan = plan(S, id); }
  S.events = todays(S);
}
// ---- where everyone means to be ----
function plan(S, id) {
  const d = S.day % 7, sun = d === 6, r = (...k) => rnd(S, id, ...k), out = [], home = P[id].home, work = P[id].work;
  const j = t => t + Math.round((r('j', t) - .5) * 24), go = (t, at, act, hard) => out.push({t:j(t), at, act, hard});
  const up = {hester:365, jory:370, tobit:380, mabel:365, cuddy:420, dorrit:425, pip:450, osric:430, linnet:480, fenwick:400}[id] || 430;
  go(up, home, 'having breakfast');
  const errand = (t, k) => { const c = ['shop','post','pub','quay','well','bench'].filter(x => x !== work); go(t, G.pick(c, r('er', k)), 'out and about'); };
  if (id === 'tobit' && !sun) { go(395, 'quay', 'getting the boat out'); go(655, 'quay', 'landing the catch'); go(760, 'shop', 'selling crab'); go(800, 'crane', 'having lunch'); go(870, 'quay', 'mending nets'); errand(985, 1); go(1050, 'crane', 'cooking'); }
  else if (id === 'pip') { if (d < 5) { go(530, 'school', 'at lessons', 1); go(720, 'well', 'playing'); go(780, 'school', 'at lessons', 1); go(905, G.pick(['quay','field','beach','bench'], r('p')), 'exploring'); } else { go(560, G.pick(['quay','field'], r('p')), 'exploring'); go(700, 'well', 'playing'); go(800, 'field', 'riding the goat'); go(920, G.pick(['bench','beach','stone'], r('p2')), 'exploring'); } go(1055, 'crane', 'having tea'); }
  else if (id === 'fenwick') { go(480, 'bench', 'watching the harbour'); go(740, 'pub', 'having the soup'); go(830, 'bench', 'watching the harbour'); if (r('v') < .4) go(960, 'school', 'telling Sunniva about stars'); }
  else if (id === 'dorrit') { go(480, 'post', 'sorting the post', 1); const c = ['shop','surgery','pub','school','office','mill','vicarage','quay','farm','crane']; go(625, G.pick(c, r('a')), 'on her round'); go(675, G.pick(c, r('b')), 'on her round'); go(730, G.pick(['bench','lighthouse'], r('c')), 'on her round'); go(805, 'post', 'behind the counter', 1); go(1020, 'well', 'taking the air'); }
  else if (id === 'hester') { go(450, 'pub', 'scrubbing the bar'); if (r('s') < .7) go(560, 'shop', 'buying lemons'); go(640, 'pub', 'behind the bar', 1); if (r('w') < .5) { go(880, G.pick(['quay','well','post'], r('w2')), 'getting some air'); go(960, 'pub', 'behind the bar', 1); } }
  else if (id === 'wilf') { go(480, 'shop', 'behind the counter', 1); go(745, 'pub', 'having lunch'); go(800, 'shop', 'behind the counter', 1); go(1025, 'well', 'taking the air'); go(1045, 'shop', 'counting the till'); }
  else if (id === 'cuddy') { go(490, 'office', 'updating the logbook'); go(570, 'quay', 'counting the boats'); go(660, G.pick(['bench','post','shop','boathouse'], r('i')), 'inspecting'); go(750, 'pub', 'having lunch'); go(810, 'office', 'writing to the mainland'); go(940, 'quay', 'counting the boats'); errand(1010, 1); }
  else if (id === 'sunniva') { if (d < 5) { go(505, 'school', 'teaching', 1); go(720, 'shop', 'buying chalk'); go(775, 'school', 'teaching', 1); go(910, G.pick(['bench','well','post'], r('q')), 'marking outdoors'); } else { go(600, 'shop', 'shopping'); go(690, 'bench', 'reading'); go(840, 'nose', 'walking'); go(930, 'well', 'reading'); } }
  else if (id === 'marrow') { go(500, 'surgery', 'seeing patients', 1); go(720, G.pick(['farm','lighthouse','crane'], r('h')), 'on house calls'); go(840, 'surgery', 'writing notes', 1); go(960, 'shop', 'buying humbugs'); }
  else if (id === 'pym') { go(490, 'chapel', 'polishing'); go(590, G.pick(['farm','crane','surgery','mill'], r('v')), 'visiting'); go(690, 'shop', 'buying biscuits'); go(760, 'vicarage', 'having lunch'); go(840, G.pick(['bench','well','quay'], r('v2')), 'being available'); }
  else if (id === 'osric') { go(500, 'graves', 'digging, in case'); go(700, 'chapel', 'ringing noon'); go(745, 'pub', 'having lunch'); go(830, 'graves', 'raking'); errand(960, 1); }
  else if (id === 'mabel') { go(385, 'field', 'milking the goat'); go(560, 'farm', 'turning the cheese'); go(650, G.pick(['shop','post','surgery'], r('m')), 'bringing cheese'); go(760, 'well', 'having a sit'); go(850, 'field', 'talking to the goat'); if (r('n') < .4) go(960, 'mill', 'leaving cheese'); }
  else if (id === 'jory') { go(430, 'boathouse', 'sanding'); if (d === 1 || d === 4) go(600, 'quay', 'meeting the ferry', 1); go(690, 'boathouse', 'varnishing'); go(750, 'pub', 'having lunch'); go(800, 'boathouse', 'planing'); errand(960, 1); go(1030, 'boathouse', 'sweeping up'); }
  else if (id === 'linnet') { go(540, G.pick(['quay','nose','stone','well','beach'], r('l')), 'sketching'); errand(700, 1); go(790, 'mill', 'painting'); go(930, G.pick(['bench','field','quay'], r('l2')), 'sketching'); }
  if (sun && id !== 'fenwick' && id !== 'marrow') { for (let i = out.length; i--;) if (out[i].t > 570 && out[i].t < 700) out.splice(i, 1); go(595, 'chapel', 'in chapel', 1); go(675, G.pick(['well','bench','graves'], r('after')), 'standing about after chapel'); }
  for (const s of SECRETS) if (s.who === id && s.days.includes(d)) { for (let i = out.length; i--;) if (out[i].t >= s.at[0] - 45 && out[i].t < s.at[1]) out.splice(i, 1); out.push({t:s.at[0] - 30, at:s.place, act:'up to something', secret:s.id, till:s.at[1]}); if (s.at[1] < 1200) out.push({t:s.at[1], at:s.at[1] < 480 ? home : G.pick(['well','bench',home], r('af')), act:'coming back'}); }
  if (id !== 'pip' && id !== 'hester') { const pub = r('pub') < {tobit:.7, fenwick:.45, marrow:.4, mabel:.4, sunniva:.6, pym:.5, linnet:.65}[id] || r('pub') < (['tobit','fenwick','marrow','mabel','sunniva','pym','linnet'].includes(id) ? 0 : .8); if (pub) { go(1150 + r('pt') * 40, 'pub', 'having a drink'); } else go(1135, home, 'at home'); }
  else go(1110, home, id === 'hester' ? 'behind the bar' : 'reading in bed', id === 'hester');
  if (id === 'fenwick') out.push({t:1225, at:'lighthouse', act:'walking home'}); else if (id !== 'hester') go(id === 'pip' ? 1200 : 1275, home, 'going to bed');
  return out.sort((a, b) => a.t - b.t);
}
// ---- small true things that happen ----
const CROSS = ['ladder','goat','rope','ham','kettle','bell','lamp','net','pig','cheese','string'];
const OWN = ['hat','cheese','kettle','rope','ladder','ham','keys','lamp','net','spoon','wig','ring','coat','bell'];
const TRUTH = {
 ILL:["{A} swallowed a crumb.","{A} breathed in some flour.","{A} was clearing {his} throat to sing."], ROW:["{A} and {B} both wanted to be the one to carry the {o}.","{A} said the {o} was green. {B} said blue."],
 LOVE:["{A} and {B} were talking about drains.","{B} was telling {A} the entire plot of a film."], FIND:["It was a milk-bottle top.","It was the lid of a sardine tin."], LEAVE:["{A} was sheltering from the wind behind the timetable.","{A} wanted to know when the lemons were coming."],
 LOST:["The {o} is behind the door, where it always is.","{A} lent the {o} to someone, and forgot."], SEA:["It was a plank.","It was a barrel with a gull on it."], OFFICIAL:["It's a calendar.","It's about somebody with the same name in another town."],
 SHORT:["There's another box of {o} at the back."], STORM:["Someone leaned on the barometer."], GOAT:["{A} fed it the {o} by accident."], FOOD:["One corner caught. It was the best corner."]};
function todays(S) {
  const ks = Object.keys(TRUTH), out = [], times = [445, 560, 700, 830, 960], n = 5; let bag = ks.map((k, i) => [rnd(S, 'bag', i), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (S.weather < 2 && bag.indexOf('STORM') < 4) bag = bag.filter(k => k !== 'STORM').concat('STORM');
  for (let i = 0; i < n; i++) out.push({t:times[i] + Math.floor(rnd(S, 'et', i) * 50), k:bag[i], tries:0});
  return out;
}
const awake = w => w.act !== 'asleep' && !w.ail;
const near = (a, b, d) => a.at && b.at ? a.at === b.at || (!IN.has(a.at) && !IN.has(b.at) && Math.hypot(a.x - b.x, a.y - b.y) < d) : (!a.at || !IN.has(a.at)) && (!b.at || !IN.has(b.at)) && Math.hypot(a.x - b.x, a.y - b.y) < d;
function tryEvent(S, e) {
  const r = (...k) => rnd(S, 'ev', e.k, S.min, ...k), W = S.who, ok = IDS.filter(i => awake(W[i]) && !W[i].conv && W[i].at);
  const order = ok.map(i => [r(i), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), mates = a => order.filter(b => b !== a && near(W[a], W[b], 130));
  const fire = (v, watch) => { v = {l:0, a:null, b:null, o:null, n:1, p:null, d:null, c:1, s:null, ...v, k:e.k}; const truth = G.cap(G.fill(G.pick(TRUTH[e.k], r('tr')), v)); const root = newRoot(S, 'event', v, truth); for (const w of watch) see(S, w, root, v, null, 'saw'); return true; };
  for (const a of order) {
    const m = mates(a), at = W[a].at, sees = m.filter(x => x !== a).slice(0, 2); if (a === 'pip' && !['SEA','FIND','ILL','GOAT'].includes(e.k)) continue;
    if (e.k === 'LOST') return fire({a, o:G.pick(OWN, r('o'))}, [a]);
    if (e.k === 'ILL' && sees.length) return fire({a, p:at}, sees);
    if ((e.k === 'ROW' || e.k === 'LOVE') && m.length > 1) { const b = m.find(x => x !== 'pip' && (e.k === 'ROW' ? rel(S, a, x) < .3 : true)); if (!b) continue; const see = m.filter(x => x !== b).slice(0, 2); if (see.length) return fire({a, b, p:at, o:e.k === 'ROW' ? G.pick(CROSS, r('o')) : null}, see); }
    if (e.k === 'FIND' && !IN.has(at) && sees.length) return fire({a, p:at}, sees);
    if (e.k === 'LEAVE' && ['quay','bench','office'].includes(at) && sees.length) return fire({a}, sees);
    if (e.k === 'SEA' && ['tobit','pip','fenwick','linnet'].includes(a) && !IN.has(at)) return fire({a}, [a]);
    if (e.k === 'OFFICIAL' && a === 'dorrit' && at === 'post') return fire({a:G.pick(IDS.filter(x => x !== 'dorrit' && x !== 'pip'), r('to'))}, [a]);
    if (e.k === 'SHORT' && at === 'shop' && a !== 'wilf') return fire({a:null, o:G.pick(GOODS, r('g'))}, [a]);
    if (e.k === 'STORM' && ['jory','tobit','fenwick','cuddy'].includes(a)) return fire({a:null}, [a]);
    if (e.k === 'GOAT' && !IN.has(at) && at !== 'field' && sees.length) return fire({a, l:1, o:G.pick(OWN, r('o'))}, sees);
    if (e.k === 'FOOD' && at === 'pub' && a !== 'hester') return fire({a:'hester', o:G.pick(['pie','stew'], r('o'))}, [a]);
  }
  return false;
}
const COLS = ['#e4572e','#2e86ab','#f2b134','#7b52ab','#3a9d5d','#d6457f','#1fa5a0','#a86b32','#5b6ee1','#94a832'];
function newRoot(S, by, v, truth, because) { const id = S.roots.length; S.roots.push({id, by, v:{...v}, truth:G.cap(truth), day:S.day, t:S.min, col:COLS[id % COLS.length], because:because == null ? null : because, acts:[], first:null}); return id; }
function node(S, x) { x.root = +x.root; const n = {id:S.nodes.length, par:null, from:null, ch:[], line:null, day:S.day, t:S.min, ...x}; S.nodes.push(n); const R = S.roots[n.root]; if (R.first == null) R.first = n.id; return n; }
// seeing it with your own eyes
function see(S, id, root, v, par, how, extra) {
  const w = S.who[id], n = node(S, {root, who:id, v:{...v, c:2}, par:par, how, ...extra}), old = w.bel[root];
  w.bel[root] = {n:n.id, v:n.v, conf:how === 'saw' ? .95 : .7, told:old ? old.told : {}, acts:old ? old.acts : {}, src:null, how, t:S.min, times:old ? old.times + 1 : 1};
  consider(S, id, root); return n;
}
function whisper(S, to, v) {
  v = {l:1, a:null, b:null, o:null, n:1, p:null, d:null, c:1, s:null, ...v};
  const root = newRoot(S, 'whisper', v, 'You made it up.'), n = node(S, {root, who:to, v, how:'whisper', line:G.cap(G.end(G.says(v)))}), w = S.who[to];
  w.bel[root] = {n:n.id, v, conf:.85, told:{}, acts:{}, src:null, how:'whisper', t:S.min, times:1};
  if (v.a === to || v.b === to) { w.bel[root].v = {...v, no:true}; }
  else consider(S, to, root);
  // somebody with a fresh secret doesn't wait behind the counter for long
  const T = IDS.filter(i => i !== to && i !== v.a && i !== v.b && awake(S.who[i])).map(i => [rel(S, to, i) - Math.hypot(S.who[i].x - w.x, S.who[i].y - w.y) / 700 + rnd(S, 'seek', i, root) * .5, i]).sort((a, b) => b[0] - a[0])[0];
  if (T) w.err.unshift({type:'seek', root, n:n.id, v:{...v}, tgt:T[1], t:S.min + 12, id:'seek' + root});
  log(S, 'whisper', `You whispered to ${N(to)}: “${G.cap(G.end(G.says(v)))}”`, {root, who:to});
  return root;
}

// ---- telling and believing ----
function bestNews(S, sp, li) {
  const w = S.who[sp]; let best = null, m = 0;
  for (const r in w.bel) { const b = w.bel[r], v = b.v; if (b.told[li] || b.src === li) continue;
    const self = v.a === sp || v.b === sp, about = v.a === li || v.b === li;
    if (self && !v.no && b.how !== 'saw') continue; if (b.conf < .38 && !(v.l > 2 && rnd(S, sp, li, r, 'weak') < .2)) continue;
    if (about && !v.no && rnd(S, sp, li, r, 'nerve') > .3) continue; if (about && v.no) continue;
    const age = (S.day - S.roots[r].day) * 1000 + S.min - b.t, s = 1 + v.l * .28 + (v.no ? -.6 : 0) + (about ? -.3 : 0) - age / 900 + rnd(S, sp, li, r, 'mood') * .7 + (b.how === 'whisper' ? 1.5 : 0);
    if (s > m) { m = s; best = r; } }
  return best;
}
function hear(S, li, sp, root, v, par, line, how) {
  const w = S.who[li], R = tag => rnd(S, 'hear', li, sp, root, S.min, tag), old = w.bel[root], h = P[li].h;
  let ch = v.ch || [], vv = {...v}; delete vv.ch; const mm = G.mangle(vv, li, sp, R); let nv = vv; if (mm) { nv = mm.v; ch = ch.concat(mm.ch); } nv = {...nv}; delete nv.leapLine;
  if (nv.a === li || nv.b === li) { if (!v.no) { w.bel[root] = {n:old && old.n != null ? old.n : par, v:{...nv, no:true}, conf:1, told:old ? old.told : {}, acts:{}, src:null, how:'self', t:S.min, times:0}; } return {kind:'self'}; }
  const n = node(S, {root, who:li, from:sp, par, v:nv, ch, line, how:how || 'told'});
  let c = .3 + .4 * h.gull + .35 * rel(S, li, sp) + .06 * nv.c - .06 * Math.max(0, nv.l - 2) - (how === 'overheard' ? .08 : 0) + (sp === 'marrow' ? .12 : 0) + (R('c') - .5) * .25;
  if (nv.no) { const self = nv.a === sp || nv.b === sp; c += sp === 'marrow' ? .15 : self ? .02 : -.1; }
  c = Math.max(.05, Math.min(.95, c));
  const set = (v, conf) => { w.bel[root] = {n:n.id, v, conf, told:old ? old.told : {}, acts:old ? old.acts : {}, src:sp, how:'told', t:S.min, times:old ? old.times + 1 : 1}; };
  if (!old) { set(nv, c); if (c >= .5) consider(S, li, root); return {kind:c >= .5 ? 'rb' : 'rd', n}; }
  if (nv.no && !old.v.no) { if (old.how === 'saw' && R('eyes') < .8 || c < .55) return {kind:'rd', n}; set(nv, c); return {kind:'rb', n}; }
  if (old.v.no && !nv.no) { if (c > old.conf + .15 && old.how !== 'self') { set(nv, c); consider(S, li, root); return {kind:'rb', n}; } old.conf -= .05; return {kind:'rd', n}; }
  const same = nv.k === old.v.k && nv.a === old.v.a && nv.b === old.v.b; old.times++;
  if (same) { const more = nv.l > old.v.l; old.conf = Math.min(.97, old.conf + .15 * c); if (more && R('m') < h.gull) { const cf = old.conf; set(nv, cf); consider(S, li, root); return {kind:'rb', n}; } consider(S, li, root); return {kind:'ra', n}; }
  if (R('sw') < h.gull * .55 && c > .5 && old.how !== 'saw') { set(nv, Math.max(c, old.conf - .1)); consider(S, li, root); return {kind:'rb', n}; }
  return {kind:'rx', n};
}
function liked(S) { return (a, r) => { if (!a) return null; const c = IDS.filter(b => b !== a && b !== 'pip' && !(a === 'pip')).map(b => [rel(S, a, b) + rel(S, b, a) + (b === 'fenwick' || a === 'fenwick' ? -.4 : 0), b]).sort((x, y) => y[0] - x[0]).slice(0, 3); return c.length ? c[Math.floor(r * c.length)][1] : null; }; }
// speaker passes one story to listener; returns the lines
function tell(S, sp, li, root, out, others) {
  const b = S.who[sp].bel[root], R = tag => rnd(S, 'tell', sp, li, root, S.min, tag), about = !b.v.no && (b.v.a === li || b.v.b === li);
  b.told[li] = 1; S.who[sp].toldN++;
  const own = b.v.a === sp || b.v.b === sp;
  if (about) {
    out.push({by:sp, root, text:G.pick(['They\'re saying ','I heard, and I\'m not asking, that ','Is it true that '], R('ab')) + G.says(b.v, sp, li) + (R('ab') > .66 ? '?' : '.')});
    const base = S.roots[root], tru = base.by === 'event' && b.v.k === base.v.k && b.v.l <= 1 && b.v.a === li;
    out.push({by:li, root, text:tru ? G.pick(['That much is true. It was nothing.','Well, a bit. Is that news?'], R('tru')) : G.pick(P[li].deny, R('dn'))});
    hear(S, li, sp, root, b.v, b.n); const no = {...b.v, no:true, c:2};
    if (!tru) { const k = hear(S, sp, li, root, no, b.n, out[out.length - 1].text); if (k.kind === 'rd') out.push({by:sp, root, text:G.pick(['That\'s just what you would say.','Of course. Of course. Our secret.','I believe you. I won\'t stop, though.'], R('su'))}); }
    return;
  }
  const t = own && b.v.no ? {v:b.v, ch:[]} : G.twist(b.v, sp, li, R, liked(S)), v = t.v, line = G.utter(v, sp, li, b.how === 'saw' ? 'saw' : b.how, b.src, R);
  out.push({by:sp, root, text:line});
  const pv = {...v, ch:t.ch}, k = hear(S, li, sp, root, pv, b.n, line), Q = P[li]; if (k.n) out[out.length - 1].node = k.n.id;
  // a story told often enough is believed by its own teller
  if (t.ch.length && !own && R('own') < .3) { const x = {...v}; delete x.leapLine; b.v = x; if (k.n) b.n = node(S, {root, who:sp, from:sp, par:b.n, v:x, ch:t.ch, how:'own', line}).id; }
  if (k.kind === 'self') { out.push({by:li, root, text:G.pick(Q.deny, R('dn2'))}); hear(S, sp, li, root, {...v, no:true, c:2, ch:[]}, b.n, out[out.length - 1].text); }
  else if (k.kind === 'rx') { const mine = S.who[li].bel[root]; const tx = G.pick(Q.rx, R('rx')) + G.says(mine.v, li, sp) + '.'; out.push({by:li, root, text:tx}); mine.told[sp] = 1; if (mine.v.a !== sp && mine.v.b !== sp) hear(S, sp, li, root, {...mine.v, ch:[]}, mine.n, tx); }
  else { out.push({by:li, root, text:G.pick(Q[k.kind], R('re'))}); if (k.n && k.n.ch.some(c => c.op === 'ear') && R('huh') < .5) out.push({by:sp, root, text:G.pick(['... Close enough.','That\'s not— never mind.','I didn\'t say that.'], R('huh2'))}); }
  for (const o of others) if (R('over' + o) < .3 && v.a !== o && v.b !== o && !S.who[o].bel[root]) { hear(S, o, sp, root, pv, b.n, line, 'overheard'); }
}
function startConv(S, a, b, lines, extra) {
  const id = S.day * 100000 + S.convs.length, n = lines.length; let t = S.min; for (const l of lines) { l.t = t; t += Math.max(1.4, Math.min(3, l.text.length / 40)); }
  const c = {id, a, b, t0:S.min, t1:t, lines, ...extra}; S.convs.push(c); S.who[a].conv = S.who[b].conv = c.id; S.who[a].chat[b] = S.who[b].chat[a] = t; return c;
}
// everyone goes through their small talk in their own order, and doesn't repeat it until it has run out
function small(S, id) { const q = P[id].small, w = S.who[id]; if (!w.used || w.used.length >= q.length) w.used = w.used ? w.used.slice(-1) : []; const c = q.map((_, i) => i).filter(i => !w.used.includes(i)), i = c[Math.floor(rnd(S, id, 'small', S.min) * c.length)]; w.used.push(i); return q[i]; }
function chat(S, a, b) {
  const R = tag => rnd(S, 'chat', a, b, S.min, tag), out = [], r = rel(S, b, a), W = S.who, others = IDS.filter(o => o !== a && o !== b && W[o].at && W[o].at === W[a].at && awake(W[o]) && !W[o].conv);
  // somebody who is supposed to be dead
  for (const [x, y] of [[a, b], [b, a]]) for (const k in W[x].bel) { const q = W[x].bel[k]; if (q.v.k === 'ILL' && q.v.l === 4 && q.v.a === y && !q.v.no && q.conf > .5) { scene(S, 'alive', x, y, out, {o:null}); q.v = {...q.v, no:true}; q.conf = .95; W[y].bel[k] = {n:q.n, v:{...q.v}, conf:1, told:{}, acts:{}, src:null, how:'self', t:S.min, times:0}; log(S, 'alive', `${G.cap(N(x))} met ${N(y)}, who was supposed to be dead.`, {root:+k, who:x}); return startConv(S, x, y, out, {root:+k}); } }
  const na = bestNews(S, a, b), nb = bestNews(S, b, a), said = na && (W[a].bel[na].how === 'whisper' || R('t1') < P[a].h.talk + .15), back = nb && nb !== na && (W[b].bel[nb].how === 'whisper' || R('t2') < P[b].h.talk);
  if (R('hi') < .5 || !said && !back) out.push({by:a, text:G.pick(G.HELLO[r > .3 ? 'warm' : r < -.15 ? 'cold' : 'mild'], R('hi2'))});
  if (said) tell(S, a, b, na, out, others);
  if (back && W[b].bel[nb]) tell(S, b, a, nb, out, others);
  if (!said && !back) { for (const x of [b, a]) out.push({by:x, text:small(S, x)}); }
  nudge(S, a, b, .01); nudge(S, b, a, .01);
  return startConv(S, a, b, out, {root:said ? +na : back ? +nb : null});
}
const NTH = ['','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','thirteenth'];
function scene(S, name, g, t, out, x) {
  const R = tag => rnd(S, 'sc', name, g, t, S.min, tag), s = G.pick(SCENES[name], R('v'));
  for (const [r, text] of s) { const me = r === 'G' ? g : t, tx = text.replace('{deny}', G.pick(P[t].deny, R('d'))).replace('{nth}', NTH[Math.min(13, x.nth || 1)]).replace(/\{O\}/g, x.O ? G.call(x.O, me) : 'your friend').replace(/\{o\}/g, x.o || 'bag'); out.push({by:me, text:G.cap(tx), root:x.root}); }
}

// ---- doing something about it ----
// type: [minutes it takes, prop in hand, what people nearby conclude]
const ACT = {
 soup:{to:1, prop:'soup', from:'home', say:'taking soup to {T}', past:'took soup to {T}'}, flowers:{to:1, prop:'flowers', from:'shop', say:'bringing flowers for {T}', past:'brought flowers for {T}'}, checkup:{to:1, prop:'bag', say:'going to examine {T}', past:'examined {T}'},
 joy:{to:1, prop:'cake', from:'home', say:'going to congratulate {T}', past:'congratulated {T}'}, gift:{to:1, prop:'gift', from:'home', say:'taking {T} a farewell present', past:'gave {T} a farewell present'}, offer:{to:1, prop:'paper', say:'going to make {T} an offer for the house', past:'offered to buy {T\'s} house'},
 peace:{to:1, prop:'biscuits', say:'bringing {T} peace and biscuits', past:'brought {T} biscuits, to make peace'}, accuse:{to:1, prop:'paper', say:'going to question {T}', past:'questioned {T}'}, tummy:{to:1, prop:'bag', from:'shop', say:'taking {T} bicarbonate of soda', past:'took {T} bicarbonate of soda'}, pry:{to:1, say:'going to have a word with {T}', past:'tried to get it out of {T}'},
 grave:{at:'graves', mins:70, prop:'spade', say:'digging a grave for {T}', past:'dug a grave for {T}'}, toll:{at:'chapel', mins:14, say:'tolling the bell for {T}', past:'tolled the bell for {T}'},
 dig:{mins:45, prop:'spade', say:'digging for treasure', past:'went digging for treasure'}, watch:{mins:40, prop:'scope', say:'watching the sea', past:'stood watching the sea'}, haul:{at:'quay', mins:40, prop:'rope', say:'hauling the boats out', past:'hauled the boats out of the water'},
 guard:{at:'home', mins:45, prop:'broom', say:'guarding {his} front door with a broom', past:'guarded {his} own front door with a broom'}, scrub:{at:'home', mins:45, prop:'broom', say:'scrubbing the front step', past:'scrubbed the front step for the inspector'}, hide:{at:'boathouse', mins:15, prop:'barrel', say:'moving a barrel somewhere quieter', past:'hid a barrel in the boathouse'},
 buy:{at:'shop', mins:6, prop:'sack', say:'stocking up on {o}', past:'stocked up on {o}'}, board:{at:'home', mins:45, prop:'hammer', say:'boarding up the windows', past:'boarded up the windows'}, fence:{at:'home', mins:40, prop:'hammer', say:'goat-proofing the cabbages', past:'goat-proofed the cabbages'}, bless:{at:'field', mins:15, prop:'book', say:'blessing the goat', past:'blessed the goat'},
 lurk:{mins:35, say:'lurking', past:'lurked'}, letter:{at:'post', mins:8, prop:'paper', say:'writing to the ministry to ask', past:'wrote to the ministry to ask'}, seek:{to:1, say:'going to tell {T}', past:'told {T}'}, bed:{at:'home', mins:9999, say:'in bed, just in case', past:'went to bed, just in case'}, stroll:{at:'nose', mins:45, say:'walking out with {T}', past:'walked out to the Nose with {T}'}, timetable:{at:'quay', mins:20, prop:'paper', say:'reading the ferry timetable', past:'read the ferry timetable'}
};
const actText = (S, id, e, key) => { const A = ACT[e.type]; return A[key].replace(/\{T\}/g, e.tgt ? N(e.tgt) : 'somebody').replace(/\{T's\}/g, e.tgt ? N(e.tgt) + '\'s' : '').replace(/\{o\}/g, e.o || 'things').replace(/\{his\}/g, {he:'his', she:'her', they:'their'}[P[id].pro]); };
function push(S, id, type, root, x) { const w = S.who[id], b = w.bel[root]; if (b) { if (b.acts[type]) return; b.acts[type] = 1; } if (w.err.length > 2) return; w.err.push({type, root:+root, n:b ? b.n : null, v:b ? {...b.v} : null, t:S.min + 4 + Math.floor(rnd(S, id, type, root, 'wait') * 45), id:id + S.day + '.' + S.min + type, ...x}); }
function consider(S, id, root) {
  const w = S.who[id], b = w.bel[root]; if (!b || b.conf < .5 || b.v.no) return;
  const v = b.v, l = v.l, R = tag => rnd(S, 'do', id, root, v.k, l, tag), A = v.a, r = A ? rel(S, id, A) : 0, child = id === 'pip', me = id === A || id === v.b;
  const go = (type, p, x) => { if (R(type) < p * (b.conf + .25)) push(S, id, type, root, x); };
  switch (v.k) {
    case 'ILL': if (me || !A) break; if (l === 4) { if (id === 'osric') go('grave', 1, {tgt:A}); else if (id === 'pym') go('toll', 1, {tgt:A}); else if (!child) go('flowers', .5, {tgt:A}); } else if (l >= 1) { if (id === 'marrow') go('checkup', .8, {tgt:A}); else if (r > 0) go('soup', .16 + .13 * l + r * .2, {tgt:A}); } break;
    case 'LOVE': if (me || !v.b || l < 2) break; { const f = R('side') < .5, T = f ? A : v.b, O = f ? v.b : A; go('joy', id === 'hester' ? 1 : .35, {tgt:T, O}); } break;
    case 'ROW': if (me || !v.b || l < 2) break; if (id === 'pym') { go('peace', 1, {tgt:A, O:v.b}); } else if (R('sides') < .5 && !b.acts.sides) { b.acts.sides = 1; const o = rel(S, id, A) > rel(S, id, v.b) ? v.b : A; nudge(S, id, o, -.2); S.roots[root].acts.push({who:id, type:'sides', text:`${N(id)} took ${o === A ? N(v.b) : N(A)}'s side`, t:S.min}); } break;
    case 'FIND': if (l < 1 || me) break; if (id !== 'marrow') go('dig', .14 + .11 * l + (child ? .3 : 0), {at:v.p && !IN.has(v.p) ? v.p : 'stone'}); break;
    case 'LEAVE': if (me || l < 2) break; if (id === 'wilf') go('offer', .9, {tgt:A}); else if (r > 0) go('gift', .3 + r * .3, {tgt:A}); break;
    case 'LOST': if (l < 2) break; if (id === 'cuddy') { const t = v.b || IDS.filter(x => x !== id && x !== A && x !== 'pip').sort((x, y) => rel(S, id, x) - rel(S, id, y))[0]; go('accuse', 1, {tgt:t}); } else if (!me && !child) go('guard', .32); break;
    case 'SEA': if (l < 1) break; if (l >= 3 && (id === 'tobit' || id === 'jory')) go('haul', .9); else go('watch', .12 + .1 * l + (child ? .4 : 0), {at:R('w') < .5 ? 'nose' : 'beach'}); break;
    case 'OFFICIAL': if (l < 2) break; if (id === 'hester') go('hide', .9); else if (id === 'cuddy') go('letter', 1); else if (!child) go('scrub', .35); break;
    case 'SHORT': if (id !== 'wilf' && !child) go('buy', .3 + .16 * l, {o:v.o || 'tea'}); break;
    case 'STORM': if (l < 2) break; if (id === 'tobit' || id === 'jory') go('haul', .8); else if (!child) go('board', .45); break;
    case 'GOAT': if (l < 2 || id === 'mabel') break; if (l >= 3 && id === 'pym') go('bless', .9); else if (!child) go('fence', .28); break;
    case 'FOOD': if (me || l < 1 || !A) break; go('tummy', .22 + .06 * l, {tgt:A}); break;
    case 'ODD': if (me || l < 1 || !A) break; if (R('b') < .35) go('pry', .3 + .1 * l, {tgt:A}); else go('lurk', .16 + .12 * l, {at:v.p || P[A].home, tgt:A}); break;
  }
}
// what it looks like to somebody passing
function conclude(S, e, id, ob) {
  const o = S.who[ob].bel[e.root], v = e.v; if (!v) return null; const up = m => o && o.v.k === v.k ? Math.min(G.top(v), Math.max(o.v.l, m)) : m, T = e.tgt;
  const b = {l:1, a:v.a, b:v.b, o:null, n:v.n || 1, p:null, d:null, c:1, s:null};
  switch (e.type) {
    case 'soup': case 'checkup': return {...b, k:'ILL', a:T, b:null, l:up(e.type === 'soup' ? 2 : 1)};
    case 'flowers': case 'grave': case 'toll': return {...b, k:'ILL', a:T, b:null, l:G.top({a:T})};
    case 'joy': return {...b, k:'LOVE', a:T, b:e.O, l:up(2)}; case 'gift': case 'offer': return {...b, k:'LEAVE', a:T, b:null, l:up(e.type === 'offer' ? 3 : 2)};
    case 'peace': return {...b, k:'ROW', a:T, b:e.O, l:up(1)}; case 'dig': return {...b, k:'FIND', a:v.a, b:null, p:e.at, l:up(2)}; case 'watch': return {...b, k:'SEA', a:v.a || id, b:null, l:up(1)};
    case 'haul': return v.k === 'SEA' ? {...b, k:'SEA', a:v.a || id, l:up(3)} : {...b, k:'STORM', a:null, l:up(2)}; case 'guard': return {...b, k:'LOST', a:v.a, b:v.b, o:v.o, l:up(2)}; case 'accuse': return {...b, k:'LOST', a:v.a === T ? null : v.a, b:T, o:v.o, l:up(3)};
    case 'scrub': return {...b, k:'OFFICIAL', a:v.a, l:up(2)}; case 'buy': return {...b, k:'SHORT', a:null, b:null, o:e.o, l:up(1)}; case 'board': return {...b, k:'STORM', a:null, l:up(2)};
    case 'fence': case 'bless': return {...b, k:'GOAT', a:v.a, o:v.o, l:up(e.type === 'bless' ? 4 : 2)}; case 'tummy': return {...b, k:'FOOD', a:T, o:v.o, l:up(1)};
    case 'bed': return {...b, k:'ILL', a:id, b:null, l:up(2)}; case 'stroll': return {...b, k:'LOVE', a:id, b:T, l:up(1)}; case 'timetable': return {...b, k:'LEAVE', a:id, b:null, l:up(1)};
  }
  return null;
}
function witness(S, id, e) {
  const w = S.who[id];
  for (const o of IDS) { const q = S.who[o]; if (o === id || o === e.tgt || q.conv || !awake(q) || q.seen[e.id] || !near(w, q, 125)) continue; q.seen[e.id] = 1; if (rnd(S, 'wit', o, e.id) > .75) continue;
    if (e.type === 'lurk' || e.type === 'hide') { const v = {k:'ODD', l:0, a:id, b:null, o:e.type === 'hide' ? 'barrel' : null, n:1, p:w.at || e.at, d:null, c:1, s:null}; if (e.odd == null) e.odd = newRoot(S, 'event', v, `${N(id)} was ${e.type === 'hide' ? 'hiding a barrel from an inspector' : 'spying on somebody else'}, because of another story.`, e.n); if (!q.bel[e.odd]) see(S, o, e.odd, v, null, 'saw'); continue; }
    const v = conclude(S, e, id, o); if (!v || v.a === o || v.b === o || !G.legal(v)) continue; const b = q.bel[e.root]; if (b && b.v.no && b.how === 'self') continue;
    if (b && !b.v.no && b.v.k === v.k && b.v.l >= v.l) { b.conf = Math.min(.98, b.conf + .2); consider(S, o, e.root); continue; }
    see(S, o, e.root, v, e.n, 'act', {via:e.type, from:id, ch:[{op:'eyes', who:o, note:`saw ${N(id)} ${actText(S, id, e, 'say')}, and drew the conclusion`}]}); }
}
const came = (S, root, text, who) => { root = +root; text = G.cap(text); if (S.true_.some(x => x.root === root)) return; S.true_.push({root, text, day:S.day, t:S.min}); log(S, 'true', text, {root, who}); };
function done(S, id, e, met) {
  const w = S.who[id], T = e.tgt && S.who[e.tgt], R = tag => rnd(S, 'done', id, e.id, tag), root = S.roots[e.root], text = actText(S, id, e, 'past'); w.did.push({type:e.type, tgt:e.tgt, text, met, o:e.o});
  root.acts.push({who:id, type:e.type, tgt:e.tgt, text:N(id) + ' ' + text, t:S.min}); log(S, 'act', G.cap(N(id)) + ' ' + text + (e.tgt && ACT[e.type].to && !met ? ', and left it at the door' : '') + '.', {root:e.root, who:id});
  if (T && ACT[e.type].to) T.got[e.type] = (T.got[e.type] || 0) + 1;
  const g = T && T.got[e.type];
  if (e.type === 'soup' && g === 3 && !T.ail && !T.err.some(x => x.type === 'bed') && e.tgt !== 'marrow' && e.tgt !== 'pip') { T.err.unshift({type:'bed', root:e.root, n:e.n, v:{k:'ILL', l:1, a:e.tgt}, t:S.min + 5, id:'bed' + e.tgt + S.day}); came(S, e.root, `After ${G.num(g)} helpings of soup, ${N(e.tgt)} began to feel ill, and went to bed.`, e.tgt); }
  if (e.type === 'joy') { nudge(S, e.tgt, e.O, .2); const n = (T.got.joy || 0) + (S.who[e.O].got.joy || 0); if (n >= 3 && S.min < 1170 && !S.true_.some(x => x.root === e.root)) { for (const [x, y] of [[e.tgt, e.O], [e.O, e.tgt]]) S.who[x].err.unshift({type:'stroll', root:e.root, n:e.n, v:{k:'LOVE', l:1, a:x, b:y}, tgt:y, t:Math.max(S.min + 10, 960), id:'str' + x + S.day}); came(S, e.root, `Congratulated ${G.num(n)} times, ${N(e.tgt)} and ${N(e.O)} thought they had better go for a walk and see.`, e.tgt); } }
  if (e.type === 'gift' && g === 3) { T.err.unshift({type:'timetable', root:e.root, n:e.n, v:{k:'LEAVE', l:1, a:e.tgt}, t:S.min + 8, id:'tt' + e.tgt + S.day}); came(S, e.root, `With ${G.num(g)} farewell presents in hand, ${N(e.tgt)} went to find out when the ferry leaves.`, e.tgt); }
  if (e.type === 'peace') { nudge(S, e.tgt, e.O, -.25); if (R('p2') < .9 && !e.second) push(S, id, 'peace', -1, {tgt:e.O, O:e.tgt, second:1, root:e.root, n:e.n, v:e.v}); else if (e.second) came(S, e.root, `${N(e.tgt)} and ${N(e.O)} had no quarrel. Now that they've each been forgiven for it, they do.`, e.tgt); }
  if (e.type === 'buy') { S.stock[e.o] = Math.max(0, (S.stock[e.o] == null ? 9 : S.stock[e.o]) - 3); if (S.stock[e.o] === 0) { came(S, e.root, `Everyone bought ${e.o} before it could run out, so it ran out.`, 'wilf'); } }
  if (e.type === 'dig' && e.at === 'stone' && S.buried > 0) { S.buried--; came(S, e.root, `${N(id)} dug by the Old Man and really did find something: ${['a good shell','two buttons','a spoon'][S.buried]}. Pip is beside herself.`, id); }
  if (e.type === 'watch' && root.acts.filter(a => a.type === 'watch').length >= 3) came(S, e.root, `So many people stared at the sea for so long that somebody did see a seal.`, id);
  const same = t => root.acts.filter(a => a.type === t).length;
  if (e.type === 'fence' && same('fence') >= 3) came(S, e.root, `With every cabbage on Garrow fenced off, the goat grew hungry, broke out, and ate the first hat it saw.`, id);
  if (e.type === 'guard' && same('guard') >= 3) came(S, e.root, `While ${G.num(same('guard'))} people guarded their front doors, a gull went in at the back of the farm and left with a whole cheese.`, id);
  if (e.type === 'board' && same('board') >= 4) came(S, e.root, `${G.num(same('board'))} houses were boarded up by nightfall, and the breeze through all those boards howled like a storm.`, id);
  if (e.type === 'letter') came(S, e.root, `Cuddy wrote to the ministry to ask if they were coming. They hadn't been. They are now.`, 'cuddy');
  if (e.type === 'tummy' && g >= 2) came(S, e.root, `Nobody ordered the ${e.v.o || 'pie'}, so it sat there until it really was off.`, e.tgt);
  if (e.type === 'accuse') { nudge(S, e.tgt, id, -.2); }
  if (e.type === 'checkup' && T) { const b = w.bel[e.root], no = {k:'ILL', l:Math.min(2, e.v.l), a:e.tgt, b:null, o:null, n:1, p:null, d:null, c:2, s:null, no:true}; if (b) { b.v = no; b.conf = .97; b.told = {}; b.t = S.min; b.how = 'saw'; } if (T.ail) { T.ail = 0; T.cur = null; T.act = 'up again'; } }
}
function setPath(S, w, place) { if (w.at === place) { w.path = null; return; } const from = w.at || G.nearest(w.x, w.y); if (from === place) { w.path = [[...POS[place]]]; w.dest = place; w.at = null; return; } const r = G.route(from, place); w.path = r.pts.map(p => [p[0], p[1]]); w.dest = place; w.at = null; }
const SPEED = {pip:36, fenwick:21, mabel:21};
function walk(S, w) {
  let d = SPEED[w.id] || 27; if (w.cur) d *= 1.15;
  while (d > 0 && w.path && w.path.length) { const [x, y] = w.path[0], l = Math.hypot(x - w.x, y - w.y); if (l <= d) { w.x = x; w.y = y; w.path.shift(); d -= l; } else { w.x += (x - w.x) / l * d; w.y += (y - w.y) / l * d; d = 0; } }
  if (w.path && !w.path.length) { w.path = null; w.at = w.dest; w.x = SPOT[w.at][0]; w.y = SPOT[w.at][1]; }
}
function live(S, id) {
  const w = S.who[id]; if (w.conv) return;
  let e = w.cur; const slot = (() => { let k = -1; for (let i = 0; i < w.plan.length; i++) if (w.plan[i].t <= S.min) k = i; return k; })(), p = w.plan[slot];
  if (w.ail) return;
  for (let i = w.err.length; i--;) if (w.err[i].type === 'seek' && w.bel[w.err[i].root] && Object.keys(w.bel[w.err[i].root].told).length) w.err.splice(i, 1);
  if (!e && w.err[0] && w.err[0].type === 'seek' && w.err[0].t <= S.min && p && p.at !== 'chapel' && !p.secret && S.min < 1230) { e = w.cur = w.err.shift(); e.stage = 1; e.t0 = S.min; }
  if (!p) return; // still in bed
  if (!e && w.err.length && !p.hard && !p.secret && S.min < 1230) { const i = w.err.findIndex(x => x.t <= S.min && !(x.type === 'buy' && (S.min < 485 || S.min > 1010))); if (i >= 0) { e = w.cur = w.err.splice(i, 1)[0]; e.stage = ACT[e.type].from && ACT[e.type].from !== 'x' ? 0 : 1; e.t0 = S.min; } }
  if (!e && w.err.length && p.hard && p.at !== 'chapel' && id !== 'pip' && S.min < 1230) { const i = w.err.findIndex(x => x.t + 40 <= S.min); if (i >= 0 && rnd(S, id, S.min, 'slip') < .04) w.err[i].t = S.min, e = w.cur = w.err.splice(i, 1)[0], e.stage = ACT[e.type].from ? 0 : 1, e.t0 = S.min; }
  if (e) {
    const A = ACT[e.type], res = pl => pl === 'home' ? P[id].home : pl; w.act = actText(S, id, e, 'say');
    if (S.min - e.t0 > 240) { w.cur = null; return; }
    if (e.stage === 0) { const f = res(A.from); if (w.at !== f) { if (!w.path || w.dest !== f) setPath(S, w, f); walk(S, w); return; } e.stage = 1; e.wait = S.min + 5; return; }
    if (e.wait > S.min) return;
    if (A.to) { const T = S.who[e.tgt];
      if (near(w, T, 40)) { if (T.conv) return; if (awake(T) && e.type === 'seek') { w.cur = null; if (w.bel[e.root] && !w.bel[e.root].told[e.tgt]) chat(S, id, e.tgt); return; } if (awake(T)) { const out = [], g = (T.got[e.type] || 0) + 1, many = SCENES[e.type + 'Many'] && g >= 3; scene(S, many ? e.type + 'Many' : e.type, id, e.tgt, out, {O:e.O, o:e.v.o || (e.v.s ? G.secret(e.v.s).o : null), nth:g, root:e.root}); w.cur = null; done(S, id, e, true); startConv(S, id, e.tgt, out, {root:e.root, act:e.type}); T.bel[e.root] = {n:e.n, v:{...e.v, no:true}, conf:1, told:{}, acts:{}, src:null, how:'self', t:S.min, times:0};
          if (e.type === 'soup' || e.type === 'joy' || e.type === 'gift' || e.type === 'accuse' || e.type === 'flowers' || e.type === 'tummy') { const b = w.bel[e.root]; if (b && (e.type === 'flowers' || rnd(S, 'cured', id, e.id) < .25)) { b.v = {...b.v, no:true}; b.conf = .8; } } return; } if (T.at === P[e.tgt].home) { w.cur = null; done(S, id, e, false); return; } }
      const goal = T.at || T.dest || P[e.tgt].home; if (w.at === goal && !near(w, T, 40)) return; if (!w.path || (w.dest !== goal && S.min % 4 === 0)) { if (w.at !== goal) setPath(S, w, goal); } walk(S, w); if (e.type !== 'seek') witness(S, id, e); return; }
    const pl = res(e.at || A.at); if (w.at !== pl) { if (!w.path || w.dest !== pl) setPath(S, w, pl); walk(S, w); if (A.prop) witness(S, id, e); return; }
    if (e.type === 'bed') { w.ail = 1; w.cur = null; w.act = 'in bed, just in case'; done(S, id, e); return; }
    if (e.end == null) e.end = S.min + A.mins; witness(S, id, e); if (S.min >= e.end || S.min > 1260) { w.cur = null; done(S, id, e); }
    return;
  }
  if (w.at !== p.at) { if (!w.path || w.dest !== p.at) setPath(S, w, p.at); w.act = 'walking'; walk(S, w); w.next = p.act; return; }
  w.act = p.act; w.next = null;
  const last = slot === w.plan.length - 1; if (last && S.min > p.t + 25 && w.at === P[id].home && id !== 'hester' && !(p.secret && S.min <= p.till)) w.act = 'asleep';
  if (p.secret && w.at === p.at) { const s = G.secret(p.secret); w.secret = s.id;
    for (const o of IDS) { const q = S.who[o]; if (o === id || q.conv || !awake(q) || q.seen[s.id] || !(near(w, q, 170) || Math.hypot(w.x - q.x, w.y - q.y) < 110 && !(q.at && IN.has(q.at)))) continue; q.seen[s.id] = 1; if (rnd(S, 'sec', o, s.id) > .3) continue; const old = S.roots.find(r => r.v.s === s.id && r.day > S.day - 3); if (old && q.bel[old.id]) continue; const v = {k:'ODD', l:0, a:id, b:null, o:s.o, n:1, p:s.place, d:null, c:2, s:s.id}; see(S, o, old && old.day === S.day ? old.id : newRoot(S, 'event', v, s.truth), v, null, 'saw'); }
  } else w.secret = null;
}
function step(S) {
  S.min++;
  for (const c of S.convs) if (!c.over && c.t1 <= S.min) { c.over = 1; for (const x of [c.a, c.b]) if (S.who[x].conv === c.id) S.who[x].conv = null; }
  for (const e of S.events) if (!e.done && S.min >= e.t && (S.min - e.t) % 5 === 0) { if (tryEvent(S, e) || ++e.tries > 40) e.done = 1; }
  for (const id of IDS) live(S, id);
  for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
    const a = S.who[IDS[i]], b = S.who[IDS[j]]; if (a.conv || b.conv || !awake(a) || !awake(b)) continue; const same = a.at && a.at === b.at; if (!same && !near(a, b, 36)) continue;
    if (same && a.at === 'chapel' && S.day % 7 === 6 && S.min > 590 && S.min < 668) continue; if ((a.secret || b.secret) && !same) continue;
    const last = a.chat[b.id]; if (last != null && S.min - last < 70) continue;
    const na = bestNews(S, a.id, b.id), nb = bestNews(S, b.id, a.id), hot = (w, r) => r ? w.bel[r].how === 'whisper' ? 1.3 : P[w.id].h.talk : 0, eager = Math.max(hot(a, na), hot(b, nb)), q = (same ? .014 : .1) + eager * (same ? .085 : .5) * (1 + .5 * rel(S, a.id, b.id));
    if (rnd(S, 'meet', a.id, b.id, S.min) < q) { const f = rnd(S, 'first', a.id, b.id, S.min) < .5; chat(S, f ? a.id : b.id, f ? b.id : a.id); }
  }
}
function night(S) { for (const id of IDS) (S.diary[id] = S.diary[id] || []).push({day:S.day, text:G.diary(S, id)}); for (const id of IDS) if (S.diary[id].length > 14) S.diary[id].shift(); }
function morning(S) { S.day++; S.nodes = S.nodes.map(n => n && S.roots[n.root].day < S.day - 2 ? null : n); dawn(S); }
// what one person would say tonight, if you asked about a story
const holders = (S, root) => IDS.filter(i => S.who[i].bel[root] && !S.who[i].bel[root].v.no && S.who[i].bel[root].conf >= .5);
function versions(S, root) { const m = {}; for (const i of holders(S, root)) { const v = {...S.who[i].bel[root].v}, t = G.cap(G.says({...v, d:null, p:v.k === 'ODD' || v.k === 'FIND' ? v.p : null})); (m[t] = m[t] || []).push(i); } return Object.entries(m).sort((a, b) => b[1].length - a[1].length); }
function lineage(S, id) { const out = []; let n = S.nodes[id]; while (n) { out.unshift(n); n = n.par == null ? null : S.nodes[n.par]; } return out; }

// ---- the diary, written at bedtime ----
G.diary = function (S, id) {
  const w = S.who[id], R = tag => rnd(S, 'diary', id, tag), out = [], q = P[id], terse = id === 'jory';
  const bs = Object.entries(w.bel).filter(([r, b]) => S.roots[r].day === S.day || b.t > 0 && b.day === S.day).sort((a, b) => (b[1].v.l + b[1].conf) - (a[1].v.l + a[1].conf)), top = bs.find(([, b]) => !b.v.no && b.v.a !== id && b.v.b !== id), no = bs.find(([, b]) => b.v.no && b.how === 'self');
  if (top) { const b = top[1], c = G.says(b.v, id); out.push(terse ? G.cap(G.end(c)) : G.pick(b.how === 'saw' ? ['Saw it myself: X.','X. I was there.'] : b.conf > .7 ? ['So X.','X. I can\'t stop thinking about it.','It seems X.','X, and nobody thought to tell me first.'] : b.conf > .5 ? ['They say X. I suppose they\'d know.','Apparently X.'] : ['They say X. I don\'t believe a word.','Somebody tried to tell me that X. Honestly.'], R('t')).replace(/^X/, G.cap(c)).replace('X', c)); }
  if (no) out.push(terse ? 'People asked things. Said no.' : G.pick(['Apparently Y. First I\'ve heard of it.','I learned today that Y. I must remember to tell myself.','Half the island thinks Y.'], R('n')).replace('Y', G.says({...no[1].v, no:false, d:null}, id)));
  const got = w.got; if (got.soup) out.push(got.soup > 2 ? `${G.cap(G.num(got.soup))} lots of soup came today. I've put a sign on the door.` : got.soup > 1 ? 'Soup, twice. No idea.' : 'Somebody brought soup. It was nice soup.'); if (got.flowers) out.push('There were lilies on my step with a very final sort of card.'); if (got.gift) out.push(got.gift > 1 ? `I've been given ${G.num(got.gift)} farewell presents. Where am I going?` : 'I was given a scarf, for a journey.'); if (got.joy) out.push('I was congratulated. I said thank you, to be safe.'); if (got.accuse) out.push('I was asked to turn out my pockets.'); if (got.offer) out.push('Wilf wants to buy my house. It isn\'t for sale. It may be damp, though.');
  if (w.did.length) { const d = w.did[Math.floor(R('d') * w.did.length)], t = d.text.replace(/ (his|her|their) /g, ' my '); out.push(G.cap(terse ? t : R('i') < .5 ? 'I ' + t + '.' : t + '.') + (terse ? '.' : d.met ? G.pick([' It was the least I could do.',' They were very brave about it.',''], R('dd')) : '')); }
  out.push(q.diary[(S.day + Math.floor(hash(S.seed + id) * 3)) % q.diary.length]);
  return out.join(' ');
};
Object.assign(G, {create, step, whisper, night, morning, rel, holders, versions, lineage, ACT, DOW, DAWN, DUSK, near, rnd, awake});
})(globalThis.Garrow = globalThis.Garrow || {});
