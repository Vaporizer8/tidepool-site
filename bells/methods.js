// Change ringing engine: place notation -> changes -> rows.
// A row is an array of bell numbers (1 = treble); a change swaps adjacent bells
// except at the "places" listed, so each bell moves at most one position.
(function (root) {
'use strict';
const SYM = '1234567890ET';
// Expand place notation such as "-16-16-16,12" into a list of changes.
// Each change is a Set of places (1-based); an empty set is a cross ("x").
// A comma joins palindromic halves: "A,B" means pal(A) then pal(B), where
// pal(L) = L followed by L reversed without its last change (CCCBR framework, App. A).
function parse(pn) {
  const pal = s => {
    const L = [];
    for (const tok of s.replace(/-/g, 'x').replace(/x/gi, '.x.').split('.')) {
      if (!tok) continue;
      L.push(tok === 'x' ? new Set() : new Set([...tok].map(c => SYM.indexOf(c.toUpperCase()) + 1)));
    }
    return L;
  };
  const parts = pn.split(',');
  if (parts.length === 1) return pal(parts[0]);
  const out = [];
  for (const p of parts) { const L = pal(p); out.push(...L, ...L.slice(0, -1).reverse()); }
  return out;
}
function apply(row, places) {
  const r = row.slice(), n = r.length;
  for (let i = 0; i < n;) {
    if (places.has(i + 1) || i + 1 >= n || places.has(i + 2)) { i++; continue; }
    [r[i], r[i + 1]] = [r[i + 1], r[i]]; i += 2;
  }
  return r;
}
const rounds = n => Array.from({ length: n }, (_, i) => i + 1);
const same = (a, b) => a.every((x, i) => x === b[i]);
// A method: name, stage, notation, and its calls (which replace changes at the end of a lead).
// Calls: { bob: [...notation for the last k changes], single: [...] }
const METHODS = [
  { name: 'Plain Hunt Doubles', stage: 5, pn: '5.1.5.1.5.1.5.1.5.1', hunt: true },
  { name: 'Plain Hunt Minor', stage: 6, pn: 'x16x16x16x16x16x16', hunt: true },
  { name: 'Plain Bob Doubles', stage: 5, pn: '5.1.5.1.5,125', calls: { '-': ['145'], s: ['123'] } },
  { name: 'Grandsire Doubles', stage: 5, pn: '3,1.5.1.5.1', calls: { '-': ['3', '1'], s: ['3', '123'] } },
  { name: 'Stedman Doubles', stage: 5, pn: '3.1.5.3.1.3,1' },
  { name: 'Plain Bob Minor', stage: 6, pn: '-16-16-16,12', calls: { '-': ['14'], s: ['1234'] } },
  { name: 'Cambridge Surprise Minor', stage: 6, pn: '-36-14-12-36-14-56,12', calls: { '-': ['14'], s: ['1234'] } },
  { name: 'Grandsire Triples', stage: 7, pn: '3,1.7.1.7.1.7.1', calls: { '-': ['3', '1'], s: ['3', '123'] } },
  { name: 'Plain Bob Major', stage: 8, pn: '-18-18-18-18,12', calls: { '-': ['14'], s: ['1234'] } },
];
// Ring leads from rounds. `calling` is a string, one character per lead: '.', '-' (bob) or 's' (single).
// With no calling, rings the plain course (until rounds come back).
function ring(m, calling) {
  const lead = parse(m.pn), n = m.stage, rows = [rounds(n)], calls = [];
  let row = rounds(n);
  const leads = calling ? calling.length : 1000;
  for (let L = 0; L < leads; L++) {
    const c = calling ? calling[L] : '.';
    let ch = lead;
    if (c !== '.' && m.calls && m.calls[c]) {
      const k = m.calls[c].length;
      ch = lead.slice(0, lead.length - k).concat(parse(m.calls[c].join('.')));
      calls.push({ row: rows.length - 1 + lead.length - k + 1, call: c });
    }
    for (const p of ch) { row = apply(row, p); rows.push(row); }
    if (!calling && same(row, rounds(n))) break;
  }
  return { rows, calls, leadLength: lead.length };
}
// Truth: every row before the final rounds is different.
function truth(rows) {
  const seen = new Map();
  for (let i = 0; i < rows.length - 1; i++) {
    const k = rows[i].join('');
    if (seen.has(k)) return { true: false, first: seen.get(k), again: i };
    seen.set(k, i);
  }
  return { true: true, distinct: seen.size };
}
root.Bells = { SYM, parse, apply, rounds, METHODS, ring, truth };
})(typeof window !== 'undefined' ? window : globalThis);
