// What a story is made of, how it is said, and all the ways it can go wrong.
// A story is a small record {k, l, a, b, o, n, p, d, c}: kind, rung on the ladder 0..4, who, with whom, thing, number,
// place, detail, certainty. Sentences are built from the record each time, by whoever happens to be speaking.
(function (G) {
'use strict';
const P = G.P;
const PLACES = {
 quay:'on the quay', bench:'on the harbour bench', office:'at the harbour office', boathouse:'in the boathouse', post:'at the post office',
 shop:'in the shop', pub:'in the Dry Oar', well:'at the well', school:'at the school', surgery:'at the surgery', chapel:'in the chapel',
 graves:'among the graves', vicarage:'at the vicarage', osric:'at Osric\'s cottage', farm:'at the farm', field:'in the goat\'s field',
 crane:'at the Cranes\'', beach:'on the beach', lighthouse:'up at the lighthouse', mill:'at the old mill', nose:'up on the Nose', stone:'by the Old Man'
};
const DETAILS = ['in {his} slippers','before breakfast','in broad daylight','without a hat','in {his} good coat','in front of the goat','with the curtains drawn','humming','with {his} boots on the wrong feet','holding a turnip','and on washing day, too','with one eyebrow up','under an umbrella, and it wasn\'t raining','eating a pear'];
const NUM = ['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const num = n => n <= 20 ? NUM[n] : n < 100 ? ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'][n / 10 | 0] + (n % 10 ? '-' + NUM[n % 10] : '') : n < 1000 ? (n < 200 ? 'a hundred' : NUM[n / 100 | 0] + ' hundred') : 'thousands of';
const an = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const at = v => v.p ? ' ' + PLACES[v.p] : '';
const who = v => v.b ? '{B}' : 'somebody';
const secret = id => G.SECRETS.find(s => s.id === id);

// Twelve kinds of story, each a ladder of five rungs from what you might see to what you might end up hearing.
const K = {
 ILL: {name:'illness', col:'#7fae5a', l:[
  v => `{A} {was} coughing${at(v)}`,
  v => `{A} {has} ${v.o || 'a cold'}`,
  v => `{A} {is} properly ill`,
  v => `{A} {is} at death's door`,
  v => `{A} {is} dead`]},
 LOVE: {name:'romance', col:'#e0688a', l:[
  v => `{A} {was} talking to ${who(v)} for a very long time${at(v)}`,
  v => `{A} {is} sweet on ${who(v)}`,
  v => `{A} and ${who(v)} are courting`,
  v => v.o === 'wed' ? `{A} {is} wed${v.b ? ', and to {B}' : ''}` : `{A} and ${who(v)} are getting married`,
  v => `{A} and ${who(v)} are eloping on Friday's ferry`]},
 ROW: {name:'quarrel', col:'#d8553a', l:[
  v => `{A} didn't agree with ${who(v)}${v.o ? ' about the {o}' : ''}`,
  v => `{A} had words with ${who(v)}${v.o ? ' over the {o}' : ''}${at(v)}`,
  v => `{A} had a shouting match with ${who(v)}${v.o ? ' over the {o}' : ''}${at(v)}`,
  v => `{A} threw ${v.o ? 'the {o}' : 'something'} at ${who(v)}${at(v)}`,
  v => `{A} and ${who(v)} are in court${v.o ? ' over the {o}' : ''}`]},
 FIND: {name:'treasure', col:'#e8b62e', l:[
  v => `{A} picked up something shiny${at(v)}`,
  v => `{A} found ${v.n > 1 ? num(v.n) + ' old coins' : 'an old coin'}${at(v)}`,
  v => v.o === 'gold' ? `{A} {has} gold${v.p ? ', and it came from ' + PLACES[v.p].replace(/^(in|on|at|up on|up at|by|among) /, '') : ''}` : `{A} found a purse of money${at(v)}`,
  v => `{A} found a chest of gold${at(v)}`,
  v => `there's a pirate's hoard${at(v)}, and {A} {has} the map`]},
 LEAVE: {name:'departure', col:'#5fa3c7', l:[
  v => `{A} {was} looking at the ferry timetable`,
  v => `{A} {is} going to the mainland for a few days`,
  v => `{A} {is} leaving Garrow`,
  v => `{A} {has} sold the house and {is} leaving for good`,
  v => `{A} {has} sold the house to a hotel company, and they'll want the rest of ours`]},
 LOST: {name:'theft', col:'#9a6cc9', l:[
  v => v.a ? `{A} can't find {his} {o}` : `there's a ${v.o || 'thing'} missing`,
  v => v.a ? `{A} {has} lost {his} {o}${at(v)}` : `a ${v.o || 'thing'} has gone missing${at(v)}`,
  v => `somebody's taken ${v.a ? '{A\'s}' : 'the'} {o}`,
  v => v.b ? (v.a && v.o ? `{B} stole {A's} {o}` : `{B} {b.has} been thieving`) : `there's a thief about${v.o ? ', and it began with ' + (v.a ? '{A\'s}' : 'the') + ' {o}' : ''}`,
  v => `there's a gang of ${num(Math.max(3, v.n || 3))} thieves on Garrow${v.b ? ', and {B} {b.is} the head of it' : ''}`]},
 SEA: {name:'sea creature', col:'#2fa39a', l:[
  v => `{A} saw something in the water`,
  v => `{A} saw ${v.n > 1 ? num(v.n) + ' ' + (v.o || 'seal') + 's' : an(v.o || 'seal')} off the point`,
  v => `{A} saw ${v.o === 'eel' ? 'an eel the size of a church' : v.o === 'snail' ? 'an enormous snail' : v.n > 1 ? num(v.n) + ' whales' : 'a whale'} off the point`,
  v => `{A} saw something with a neck, out past the point${v.n > 1 ? `, and it was ${num(v.n)} fathoms long` : ''}`,
  v => `there's a sea monster, and it nearly had {A}`]},
 OFFICIAL: {name:'inspection', col:'#6b7fd0', l:[
  v => `there's a letter with a crest on it for {A}`,
  v => `a ministry is writing to {A}`,
  v => `there's ${an(v.o || 'inspector')} coming on the ferry, about {A}`,
  v => `there's ${an(v.o || 'inspector')} coming to shut {A} down`,
  v => `the King is coming to Garrow, and he's staying with {A}`]},
 SHORT: {name:'shortage', col:'#b98545', l:[
  v => `the shop's a bit low on {o}`,
  v => `the shop's nearly out of {o}`,
  v => `there'll be no more {o} till spring`,
  v => `the ferry's stopped bringing {o}, and everything else`,
  v => `we'll be down to eating the goat by Sunday`]},
 STORM: {name:'weather', col:'#7d8fa1', l:[
  v => `the barometer's dropped a little`,
  v => `there's some wind on the way`,
  v => `there's a ${v.o || 'storm'} coming tonight`,
  v => `there's a ${v.o || 'storm'} coming that'll have the roofs off`,
  v => `Garrow will be under water by Sunday`]},
 GOAT: {name:'goat', col:'#a3a03c', l:[
  v => `the goat's got out`,
  v => `the goat ate ${v.a ? '{A\'s}' : 'somebody\'s'} {o}`,
  v => `the goat ate ${v.a ? '{A\'s}' : 'somebody\'s'} {o} and then {his} ${v.o === 'hat' ? 'boots' : 'hat'}`,
  v => `the goat's gone wild and went for {A}`,
  v => `the goat's possessed, and {A} looked it in the eye`]},
 FOOD: {name:'bad dinner', col:'#c77b3b', l:[
  v => `{A's} ${v.o || 'pie'} was a bit burnt`,
  v => `{A's} ${v.o || 'pie'} was off`,
  v => `{A's} ${v.o || 'pie'} made ${v.b ? '{B}' : 'somebody'} sick`,
  v => `{A's} ${v.o || 'pie'} has laid out ${num(Math.max(3, v.n || 3))} people`,
  v => `{A} {has} been putting poison in the ${v.o || 'pie'}`]},
 ODD: {name:'secret', col:'#8d79b5', l:[
  v => v.s ? secret(v.s).saw : `{A} {was} hanging about${at(v)} for no reason`,
  v => `{A} {is} up to something${at(v)}`,
  v => `{A} {is} hiding something${at(v)}`,
  v => `{A} {is} smuggling${v.o ? ' {o}' : ''}${v.p ? ' and keeping it ' + PLACES[v.p] : ''}`,
  v => `{A} {is} a spy`]}
};
const KINDS = Object.keys(K);

// Things that sound like other things, if you spent forty-one years beside a foghorn.
const SOUNDS = {goat:['boat','coat'],boat:['goat','coat'],coat:['goat','boat'],cheese:['bees','keys'],keys:['bees','cheese'],bees:['keys','cheese'],hat:['cat','bat'],cat:['hat','bat'],bat:['cat','hat'],
 ring:['string'],string:['ring'],ham:['jam','pram'],jam:['ham','pram'],pram:['ham','jam'],rope:['soap'],soap:['rope'],wig:['pig'],pig:['wig'],ladder:['adder'],adder:['ladder'],kettle:['medal','metal'],medal:['kettle'],
 bell:['shell'],shell:['bell'],lamp:['clamp','stamp'],clamp:['lamp'],stamp:['lamp'],net:['vet'],vet:['net'],spoon:['moon'],moon:['spoon'],
 tea:['peas'],peas:['tea','cheese'],flour:['flowers'],flowers:['flour'],coffee:['toffee'],toffee:['coffee'],candles:['sandals'],sandals:['candles'],salt:['malt'],malt:['salt'],
 pie:['eye'],eye:['pie'],stew:['shoe'],shoe:['stew'],trout:['snout'],snout:['trout'],turnips:['parsnips'],apples:['chapels'],inspector:['spectre'],storm:['swarm'],swarm:['storm'],seal:['eel','wheel'],eel:['seal']};
const heard = (a, b) => `heard “${b}” for “${a}”`;
function mishear(v, r) {
  const out = [];
  if (v.k === 'ILL' && v.l === 1 && !v.o) out.push([{...v, k:'FIND', l:2, o:'gold', p:null}, heard('a cold', 'gold')]);
  if (v.k === 'ILL' && v.l === 4) out.push([{...v, k:'LOVE', l:3, o:'wed'}, heard('dead', 'wed')]);
  if (v.k === 'LOVE' && v.l === 3) out.push([{...v, k:'ILL', l:4, o:null, b:null}, heard('wed', 'dead')]);
  if (v.k === 'LOVE' && v.l === 2 && v.b) out.push([{...v, k:'ROW', l:4, o:null}, heard('courting', 'in court')]);
  if (v.k === 'LEAVE' && (v.l === 2 || v.l === 3)) out.push([{...v, k:'LOST', l:3, a:null, b:v.a, o:null}, heard('leaving', 'thieving')]);
  if (v.k === 'FIND' && v.l === 3) out.push([{...v, k:'ILL', l:1, o:'a bad chest', p:null}, heard('a chest', 'a bad chest')]);
  if (v.k === 'SEA' && v.l === 2 && !v.o) out.push([{...v, o:'snail', n:1}, heard('whale', 'snail')]);
  let word = v.o;
  if (!word && v.k === 'SEA' && v.l === 1) word = 'seal';
  if (!word && v.k === 'OFFICIAL' && (v.l === 2 || v.l === 3)) word = 'inspector';
  if (!word && v.k === 'STORM' && (v.l === 2 || v.l === 3)) word = 'storm';
  if (!word && v.k === 'FOOD') word = 'pie';
  if (word && SOUNDS[word] && says(v).includes(word)) for (const w of SOUNDS[word]) out.push([{...v, o:w}, heard(word, w)]);
  return out.length ? out[Math.floor(r * out.length)] : null;
}

// ---- saying it ----
const PRO = {he:['he','him','his','himself'], she:['she','her','her','herself'], they:['they','them','their','themself']};
function call(id, me) {
  if (me === 'pip') { if (id === 'tobit') return 'Dad'; if (id === 'sunniva') return 'Miss Holt'; if (id === 'hester') return 'Mrs Loam'; }
  if (id === 'pym' && me === 'hester') return 'Alder';
  if (id === 'fenwick' && me === 'pip') return 'Old Fenwick';
  return P[id].name;
}
const poss = n => n + (/s$/.test(n) ? '\'' : '\'s');
function word(id, w, me, you) {
  const m = id === me ? 1 : id === you ? 2 : 3, pr = P[id].pro, they = pr === 'they';
  switch (w) {
    case 'N': return m === 1 ? 'I' : m === 2 ? 'you' : call(id, me);
    case 'Ns': return m === 1 ? 'my' : m === 2 ? 'your' : poss(call(id, me));
    case 'is': return ['am','are','is'][m - 1]; case 'was': return ['was','were','was'][m - 1]; case 'has': return ['have','have','has'][m - 1];
    case 'he': return ['I','you',PRO[pr][0]][m - 1]; case 'him': return ['me','you',PRO[pr][1]][m - 1];
    case 'his': return ['my','your',PRO[pr][2]][m - 1]; case 'self': return ['myself','yourself',PRO[pr][3]][m - 1];
    case 'hewas': return m === 3 && !they ? PRO[pr][0] + ' was' : m === 1 ? 'I was' : (m === 2 ? 'you' : 'they') + ' were';
    case 'hes': return m === 1 ? 'I\'m' : m === 2 ? 'you\'re' : they ? 'they\'re' : pr + '\'s';
  }
  return '?' + w;
}
// fill a template: {A} {is} {his} are about the subject, {B} {b.is} about the second person, {S} {S.him} about the source
function fill(t, v, me, you) {
  return t.replace(/\{([^}]+)\}/g, (_, k) => {
    if (k === 'A') return v.a ? word(v.a, 'N', me, you) : 'somebody';
    if (k === "A's") return v.a ? word(v.a, 'Ns', me, you) : 'somebody\'s';
    if (k === 'B') return v.b ? word(v.b, 'N', me, you) : 'somebody';
    if (k === "B's") return v.b ? word(v.b, 'Ns', me, you) : 'somebody\'s';
    if (k === 'S') return word(v.S, 'N', me, you);
    if (k === 'S.was') return P[v.S].pro === 'they' ? 'were' : 'was';
    if (k === 'o') return v.o || 'thing';
    if (k === 'n') return num(v.n || 1);
    if (k.startsWith('b.')) return word(v.b, k.slice(2), me, you);
    if (k.startsWith('S.')) return word(v.S, k.slice(2), me, you);
    return v.a ? word(v.a, k, me, you) : ({his:'their', he:'they', him:'them'}[k] || k);
  });
}
const cap = s => s.replace(/^(["“]?)([a-z])/, (_, q, c) => q + c.toUpperCase());
// the bare claim, as a clause: "Wilf is at death's door, in his slippers"
function says(v, me, you) {
  let s = fill(K[v.k].l[v.l](v), v, me, you);
  if (v.no) {
    s = {ILL:'{A} {is} perfectly well', LOVE:'there\'s nothing at all between {A} and ' + (v.b ? '{B}' : 'anybody'), ROW:'{A} and ' + (v.b ? '{B}' : 'whoever it was') + ' are on perfectly good terms', FIND:'{A} {has} found nothing but mud', LEAVE:'{A} {is} staying exactly where {he} ' + (v.a && P[v.a].pro === 'they' || v.a === you ? 'are' : v.a === me ? 'am' : 'is'),
      LOST:(v.b ? '{B} {b.has}' : 'nobody has') + ' stolen ' + (v.b ? 'nothing' : 'anything'), SEA:'there\'s nothing in the sea but sea', OFFICIAL:'nobody is coming about {A}', SHORT:'there\'s plenty of ' + (v.o || 'everything'), STORM:'it\'s only weather', GOAT:'the goat is fine', FOOD:'there\'s nothing wrong with {A\'s} ' + (v.o || 'cooking'), ODD:'{A} {is} not up to anything'}[v.k];
    return fill(s, v, me, you).replace(/\{B\}/g, 'somebody');
  }
  if (v.d != null && v.a) s += ', ' + fill(DETAILS[v.d], v, me, you);
  return s;
}
const end = s => /[.!?…]$/.test(s) ? s : s + '.';

// ---- changing it ----
const CONF = {dorrit:['hester','mabel'],hester:['dorrit','marrow'],wilf:['cuddy','osric','tobit'],cuddy:['wilf','tobit'],tobit:['wilf','jory'],osric:['pym','fenwick'],pym:['osric','cuddy'],fenwick:['osric','wilf'],marrow:['sunniva','hester'],sunniva:['marrow','linnet'],jory:['linnet','tobit'],linnet:['jory','sunniva'],mabel:['dorrit','hester'],pip:['jory','linnet']};
const top = v => v.a === 'pip' || v.b === 'pip' ? (v.k === 'ILL' ? 2 : 4) : 4;
const legal = v => !(v.k === 'LOVE' && (v.a === 'pip' || v.b === 'pip' || v.a === v.b || !v.a)) && v.l <= top(v) && !(v.a && v.a === v.b);
// what a teller does to a story on the way out. rnd(tag) gives a number in 0..1. Returns the new version and a list of changes.
function twist(v, sp, li, rnd, liked) {
  const h = P[sp].h; let w = {...v}; const ch = [];
  const add = (op, note) => ch.push({op, who:sp, note});
  if (v.no) return {v:w, ch};
  if (h.leap && P[sp].leap[w.k] && rnd('leap') < h.leap * (w.l < 3 ? .75 : .25)) {
    const [to, line] = P[sp].leap[w.k]; let x = null;
    if (to === 'LOVE') { const b = w.b && w.b !== 'pip' ? w.b : liked(w.a, rnd('likes')); if (w.a && b) x = {...w, k:'LOVE', l:w.k === 'LOVE' ? w.l : 1, b, o:null, s:null}; }
    else if (to === 'LOST' && w.k !== 'LOST') { if (w.a) x = {k:'LOST', l:3, a:null, b:w.a, o:null, n:1, c:w.c}; }
    else if (to === w.k) { if (w.l < 4) x = {...w, l:Math.min(4, w.l + 1)}; }
    else if (to === 'ILL') x = {...w, k:'ILL', l:2, b:null, o:null, s:null};
    else if (to === 'LEAVE') x = {...w, k:'LEAVE', l:2, b:null, o:null, s:null};
    else if (to === 'FIND') x = {...w, k:'FIND', l:2, b:null, o:null, s:null};
    else if (to === 'SEA') x = {k:'SEA', l:3, a:w.a, n:3, c:w.c, d:w.d};
    if (x && x.a !== undefined && legal(x) && (x.a || x.b)) { w = x; w.leapLine = line; add('leap', `drew a conclusion: “${line}”`); }
  }
  if (h.misname && rnd('name') < h.misname) {
    const slot = w.a && (!w.b || rnd('slot') < .65) ? 'a' : w.b ? 'b' : null;
    if (slot) { const c = CONF[w[slot]].filter(x => x !== w.a && x !== w.b && x !== li && x !== sp), x = c[Math.floor(rnd('which') * c.length)];
      if (x) { const y = {...w, [slot]:x, s:null}; if (w.s && y.l < 1) y.l = 1; if (legal(y)) { add('name', `meant ${P[w[slot]].name}, said ${P[x].name}`); w = y; } } }
  }
  if (h.num && rnd('num') < h.num && says(w).includes(num(w.n || 1)) && (w.n || 1) > 1) { const n = Math.round(w.n * (1.6 + rnd('num2') * 1.4)); add('num', `made it ${num(n)}. It was ${num(w.n)}`); w = {...w, n}; }
  else if (h.num && rnd('num') < h.num * .5 && (w.k === 'SEA' && w.l < 3 || w.k === 'FIND' && w.l === 1) && (w.n || 1) === 1 && w.o !== 'snail') { w = {...w, n:3}; add('num', 'made one into three'); }
  if (!ch.some(c => c.op === 'leap')) {
    const r = rnd('step');
    if (r < h.up * (w.l >= 3 ? .45 : 1) && w.l < top(w)) { w = {...w, l:w.l + 1}; add('up', 'made it a size bigger'); }
    else if (r > 1 - h.down && w.l > 0 && !(w.l === 1 && w.k === 'ODD')) { w = {...w, l:w.l - 1}; add('down', 'took it down a size'); if (w.o === 'wed') w.o = null; }
  }
  if (h.blame && w.k === 'LOST' && !w.b && w.l > 0 && rnd('blame') < h.blame) {
    const foes = Object.keys(G.REL[sp]).filter(x => x !== li && x !== w.a && x !== 'pip' && G.REL[sp][x].v < 0), b = foes.length ? foes[Math.floor(rnd('foe') * foes.length)] : null;
    if (b) { w = {...w, b, l:3}; add('blame', `appointed a culprit. Reason: ${G.REL[sp][b].why}`); }
  }
  if (h.detail && w.d == null && w.a && rnd('det') < h.detail) { w = {...w, d:Math.floor(rnd('det2') * DETAILS.length)}; add('detail', `added “${fill(DETAILS[w.d], w)}”`); }
  if (h.drop && rnd('drop') < h.drop && (w.d != null || w.p || (w.b && w.k !== 'LOVE' && w.k !== 'LOST'))) {
    const y = {...w, d:null, p:null}; if (w.k !== 'LOVE' && w.k !== 'LOST') y.b = null;
    if (says(y) !== says(w)) { add('drop', 'left out the rest'); w = y; }
  }
  if (w.c < 2 && rnd('sure') < .5) { w = {...w, c:w.c + 1}; }
  return {v:w, ch};
}
// what a listener does to it on the way in
function mangle(v, li, sp, rnd) {
  const h = P[li].h;
  if (v.no || !h.mishear) return null;
  // Fenwick hears people who speak up
  const loud = sp === 'sunniva' || sp === 'pip' || sp === 'dorrit' ? .6 : 1;
  if (rnd('ear') > h.mishear * loud) return null;
  const m = mishear(v, rnd('ear2'));
  return m && legal(m[0]) ? {v:m[0], ch:[{op:'ear', who:li, note:m[1]}]} : null;
}
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
// one spoken line of news
function utter(v, sp, li, how, src, rnd) {
  const q = P[sp], S = {...v, S:src}; let s = '';
  const forgot = src && rnd('forget') < q.h.forget;
  const own = v.a === sp, eye = how === 'saw' && !own;
  if (!own && rnd('op') < (eye ? .25 : .7)) s += pick(q.open, rnd('open'));
  if (eye) s += pick(q.wit, rnd('wit'));
  else if (v.c === 0) s += pick(q.unsure, rnd('uns'));
  else if (src && src !== li && (rnd('src') < .55 || forgot)) s += forgot ? pick(q.forgot, rnd('fg')) : fill(pick(q.src, rnd('src2')), S, sp, li);
  if (/[a-z]$/.test(s)) s += ' ';
  s = s.replace(/([.!?…] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
  let c = says(v, sp, li); if (/[.!?…] $/.test(s) || !s) c = cap(c);
  s += end(c);
  if (v.leapLine && rnd('ll') < .9) s += ' ' + v.leapLine;
  else if (rnd('cl') < .45) s += ' ' + pick(q.close, rnd('close'));
  return cap(s);
}

// ---- scenes: what is said when somebody acts on what they heard ----
// G gives, T receives; {deny} is T's own line. n picks by how many came before.
const SCENES = {
 soup:[[['G',"I've brought you soup. Don't get up."],['T',"I am up."],['G',"That's the spirit."],['T',"{deny}"]],
  [['G',"Leek and potato. You're to have it hot."],['T',"Why?"],['G',"Oh, you're so brave."],['T',"{deny}"]],
  [['G',"I won't ask how you are."],['T',"I'm well."],['G',"No, no. I said I won't ask."]],
  [['G',"Sip it. Don't gulp it."],['T',"What is this about?"],['G',"Nothing. Nobody has said anything. Have the soup."]]],
 soupMany:[[['G',"I've brought soup."],['T',"This is the {nth} soup. What do you all know that I don't?"],['G',"Just rest."],['T',"... I did feel a bit warm this morning."]],
  [['G',"Soup."],['T',"I've run out of bowls."],['G',"Then you'll want to keep your strength up."],['T',"Do I look pale? Be honest."],['G',"..."],['T',"You paused."]]],
 flowers:[[['G',"I just wanted to leave these on the—"],['T',"On the what?"],['G',"AAH!"],['T',"{deny}"],['G',"You were so good. ARE. You are so good."]],
  [['G',"They said it was peaceful."],['T',"What was?"],['G',"..."],['T',"Are those lilies?"],['G',"They're from Wilf's. They were two for one."]]],
 alive:[[['G',"You're dead!"],['T',"{deny}"],['G',"You look very well, considering."]],[['G',"Oh! Oh, thank heavens. We'd started on the sandwiches."],['T',"What sandwiches?"]]],
 joy:[[['G',"Congratulations! I'm so happy for you both!"],['T',"Both who?"],['G',"Oh, it's still a secret. I understand. {O} is very lucky."],['T',"{deny}"]],
  [['G',"I always said you and {O} would be good together."],['T',"Did you?"],['G',"Well, since this morning."],['T',"{O}? Really?"]],
  [['G',"When's the day? Only I've a hat to steam."],['T',"What day?"],['G',"{O} hasn't said? Then I haven't either."]]],
 gift:[[['G',"It's only a small thing. To remember us by."],['T',"Where are you going?"],['G',"Where am I— where are YOU going?"],['T',"{deny}"]],
  [['G',"I've knitted you something for the crossing."],['T',"What crossing?"],['G',"We'll miss you."],['T',"I live here."]]],
 giftMany:[[['G',"We got you a card. Everyone signed it."],['T',"That's {nth} farewell present today."],['G',"You're very loved."],['T',"Do you want me to go?"],['G',"We want what you want."],['T',"I see."]]],
 offer:[[['G',"I could take the house off your hands. Cash."],['T',"It isn't on my hands. It's round me."],['G',"Damp, though."],['T',"{deny}"]]],
 peace:[[['G',"I've brought biscuits, and I'm not taking sides."],['T',"Sides of what?"],['G',"{O} is hurting too, I'm sure."],['T',"What did {O} say about me?"]],
  [['G',"Whatever {O} did, there's forgiveness."],['T',"What did {O} do?"],['G',"I've said too much. Take a biscuit."]]],
 checkup:[[['G',"Tongue out."],['T',"I'm fine."],['G',"Yes. You are. Who told you otherwise?"],['T',"Everyone."],['G',"Everyone isn't a doctor. I'm going to say this in the shop, loudly."]],
  [['G',"Pulse, normal. Lungs, normal. Soup, excessive."],['T',"So I'm not dying?"],['G',"Not of this."]]],
 accuse:[[['G',"I'd like to know where you were when it went."],['T',"When what went?"],['G',"Interesting that you ask."],['T',"{deny}"]],
  [['G',"Turn out your pockets."],['T',"Why?"],['G',"Regulation nineteen."],['T',"{deny}"]]],
 tummy:[[['G',"I've brought bicarbonate of soda. For your customers."],['T',"What's wrong with my customers?"],['G',"You tell me."]]],
 pry:[[['G',"So. What's in the {o}?"],['T',"Nothing."],['G',"It's a lot of nothing to carry."],['T',"{deny}"]]]
};
const HELLO = {warm:["There you are!","Good to see a kind face.","I was hoping I'd run into you."], mild:["Morning.","All right?","Mind the puddle.","Well, then."], cold:["Oh. You.","I didn't see you there. I was trying not to.","I'm only stopping because it's raining somewhere."]};
Object.assign(G, {PLACES, DETAILS, K, KINDS, SCENES, HELLO, says, twist, mangle, utter, fill, cap, end, pick, call, num, legal, top, secret, SOUNDS});
})(globalThis.Garrow = globalThis.Garrow || {});
