// node hearsay/check.js : runs many days and checks what the page promises.
for (const f of ['people', 'talk', 'world', 'sim']) require('./' + f + '.js');
const G = globalThis.Garrow, bad = []; let days = 0, convs = 0, lines = 0; const seen = new Set();
const fail = (w, x) => { if (!seen.has(w + x)) { seen.add(w + x); bad.push(w + ': ' + x); } };
const text = t => { lines++; if (/[{}?]\w*[}]|undefined|null|NaN|\{|\[object|\bthe the\b|\ba a\b|\bI is\b|\bI has\b|\byou is\b|\byou has\b|\byou was\b|\bthey is\b|  |\?\w|\.\.(?!\.)|,\.|somebody and somebody/.test(t.replace(/ ?\.\.\./g, ''))) fail('text', t); if (/[!?] [a-z]/.test(t) && !/”/.test(t)) fail('capital inside', t); if (!/^["“‘'A-Z.…(]/.test(t)) fail('no capital', t); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 1. days run cleanly, and nobody says anything broken
const V = [['hester',{k:'ILL',l:1,a:'wilf'}],['tobit',{k:'SEA',l:1,a:'jory'}],['dorrit',{k:'LEAVE',l:1,a:'mabel'}],['wilf',{k:'LOVE',l:1,a:'marrow',b:'jory'}],['pip',{k:'FIND',l:1,a:'osric',p:'stone'}],['mabel',{k:'SHORT',l:1,o:'tea'}],['cuddy',{k:'OFFICIAL',l:1,a:'hester'}],['pym',{k:'ROW',l:1,a:'sunniva',b:'linnet',o:'rope'}],['hester',{k:'ODD',l:1,a:'cuddy',p:'boathouse'}],['dorrit',{k:'LOST',l:1,a:'pym',o:'spoon'}],['osric',{k:'STORM',l:1}],['tobit',{k:'FOOD',l:1,a:'hester'}],['cuddy',{k:'GOAT',l:1,a:'marrow',o:'hat'}],['linnet',{k:'ILL',l:4,a:'osric'}],['sunniva',{k:'ILL',l:2,a:'pip'}]];
const tally = {}; const secrets = new Set();
for (let s = 0; s < 12; s++) { const S = G.create('check' + s);
  const watch = () => { G.step(S); for (const i of G.IDS) if (S.who[i].secret && S.who[i].at === G.secret(S.who[i].secret).place) secrets.add(S.who[i].secret); };
  for (let d = 0; d < 14; d++) { while (S.min < 540) watch(); const [to, v] = V[(s * 14 + d) % V.length], r = G.whisper(S, to, v), k = tally[v.k] = tally[v.k] || {n:0, heard:0, true_:0, acts:0};
    while (S.min < G.DUSK) watch();
    G.night(S); days++; convs += S.convs.length; k.n++; k.heard += new Set(S.nodes.filter(n => n && n.root === r).map(n => n.who)).size; k.true_ += S.true_.some(x => x.root === r); k.acts += S.roots[r].acts.length;
    for (const c of S.convs) for (const l of c.lines) text(l.text); for (const l of S.log) text(l.text); for (const i of G.IDS) text(S.diary[i].at(-1).text); for (const R of S.roots) text(R.truth);
    for (const n of S.nodes) if (n) { if (!G.legal(n.v)) fail('not allowed', JSON.stringify(n.v)); if (n.v.a === 'pip' && n.v.k === 'ILL' && n.v.l > 2) fail('Pip', 'no'); if (n.par != null && S.nodes[n.par] && n.par >= n.id) fail('order', n.id); if (n.how === 'told' && !S.nodes[n.par]) fail('no parent', n.id); }
    G.morning(S); } }
// 2. the same day twice is the same day, also after saving and loading
{ const a = G.create('twin'); while (a.min < 700) G.step(a); const b = JSON.parse(JSON.stringify(a)); while (a.min < G.DUSK) { G.step(a); G.step(b); } if (!same(a, b)) fail('replay', 'differs after save and load'); }
// 3. before a whisper is passed on, the two days are the same
{ const a = G.create('fork'); while (a.min < 600) G.step(a); const b = structuredClone(a); G.whisper(b, 'jory', {k:'ILL', l:1, a:'pym'}); G.step(a); G.step(b); if (a.convs.length !== b.convs.length) fail('fork', 'diverged at once'); }
// 4. every place can be reached from every other
for (const a in G.SPOT) for (const b in G.SPOT) if (a !== b && !(G.route(a, b).len > 0)) fail('route', a + ' ' + b);
if (secrets.size !== 14) fail('secrets', 'never seen: ' + G.SECRETS.map(s => s.id).filter(s => !secrets.has(s)));
console.log(`${days} days, ${(convs / days).toFixed(0)} conversations a day, ${lines} lines checked`);
console.table(Object.fromEntries(Object.entries(tally).map(([k, t]) => [k, {whispers:t.n, 'people reached':+(t.heard / t.n).toFixed(1), 'things done':+(t.acts / t.n).toFixed(1), 'came true':t.true_}])));
console.log(bad.length ? bad.length + ' problems\n' + bad.slice(0, 40).join('\n') : 'all good'); process.exit(bad.length ? 1 : 0);
