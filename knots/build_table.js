// node build_table.js  -> table.js. Reads /tmp/knotinfo.json (see build_table.py), adds every
// composite knot up to 12 crossings, and keeps only short fingerprints of the polynomials.
const fs = require('fs'), K = require('./knot.js');
const src = JSON.parse(fs.readFileSync('/tmp/knotinfo.json'));
const mul = (p, q) => { const r = Array(p.length + q.length - 1).fill(0); p.forEach((a, i) => q.forEach((b, j) => r[i + j] += a * b)); return r; };
const P = src.map(([name, c, j, a]) => { let al = a.slice(2); if (al.reduce((x, y) => x + y, 0) < 0) al = al.map(v => -v); return { name, c, lo: j[0], j: j.slice(2), al }; });
const all = P.map(k => ({ ...k }));
(function add(cur, from) {
  for (let i = from; i < P.length; i++) {
    const k = P[i]; if (cur.c + k.c > 12) break;
    for (const m of [0, 1]) {                                 // either mirror image of each part
      const lo = m ? -(k.lo + k.j.length - 1) : k.lo, j = m ? k.j.slice().reverse() : k.j;
      const nx = { parts: [...cur.parts, k.name + (m ? '*' : '')], c: cur.c + k.c, lo: cur.lo + lo, j: mul(cur.j, j), al: mul(cur.al, k.al) };
      if (nx.parts.length > 1) {
        const plain = nx.parts.map(s => s.replace('*', '')), st = nx.parts.filter(s => s.includes('*')).length;
        let name = plain.join('#'); if (plain.every(s => s === '3_1') && plain.length === 2) name = st % 2 ? 'square' : 'granny';
        all.push({ ...nx, name });
      }
      add(nx, i);
    }
  }
})({ parts: [], c: 0, lo: 0, j: [1], al: [1] }, 0);
const by = new Map(), full = new Map();
for (const k of all) {
  const key = K.canon(k.lo + '|' + k.j.join(',')), h = K.hash(key), e = `${k.name}:${k.c}:${K.hash(k.al.join(','))}`;
  if (full.has(h) && full.get(h) !== key) throw 'collision'; full.set(h, key);
  if (!by.has(h)) by.set(h, new Set()); by.get(h).add(e);
}
fs.writeFileSync(__dirname + '/table.js', '// Made by build_table.js from KnotInfo: fingerprints of the Jones and Alexander polynomials of every knot up to 12 crossings.\nconst KNOT_TABLE=`' + [...by].map(([h, s]) => [h, ...s].join(' ')).join('\n') + '`;\nif(typeof module!=="undefined")module.exports=KNOT_TABLE;\n');
const names = new Set(all.map(k => k.name)); console.log(P.length, 'prime', names.size, 'names', all.length, 'with mirrors', by.size, 'jones', fs.statSync(__dirname + '/table.js').size, 'bytes');
for (const L of [8, 9, 10, 12]) { const g = {}; all.filter(k => k.c <= L).forEach(k => { const q = K.canon(k.lo + '|' + k.j.join(',')) + '/' + k.al; (g[q] = g[q] || new Set()).add(k.name); }); const bad = Object.values(g).filter(s => s.size > 1); console.log(L, 'ambiguous groups', bad.length, bad.slice(0, 6).map(s => [...s].join('/')).join('  ')); }
