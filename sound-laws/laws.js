// Sound laws: a tiny rule engine for the road from late Indo-European to Proto-Germanic.
// A word is an array of segments {s, acc}; each rule maps the whole word at once
// (every condition is read from the word as it stood before that rule ran).
(function (root) {
'use strict';

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'ā', 'ē', 'ī', 'ō', 'ū']);
const RESONANTS = new Set(['m', 'n', 'r', 'l', 'w', 'y']);
const VOICED_FRIC = new Set(['ƀ', 'đ', 'ǥ', 'ǥʷ', 'z']);
const VOICELESS_OBS = new Set(['p', 't', 'k', 'kʷ', 'f', 'þ', 'h', 'hʷ', 's']);
const OBSTRUENTS = new Set(['p', 't', 'k', 'kʷ', 'b', 'd', 'g', 'gʷ', 'f', 'þ', 'h', 'hʷ', 's']);
// Longest first, so 'gʷʰ' wins over 'gʷ' and 'g'.
const UNITS = ['gʷʰ', 'bʰ', 'dʰ', 'gʰ', 'kʷ', 'gʷ', 'hʷ', 'ǥʷ'];

const isVoiced = (x) => !!x && (VOWELS.has(x.s) || RESONANTS.has(x.s) || VOICED_FRIC.has(x.s));

// Parse "pat'ēr" style text: an apostrophe after a vowel marks the accent, "-" is a stem boundary.
function parse(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "'") { if (out.length) out[out.length - 1].acc = true; i++; continue; }
    if (ch === '-') { out.push({ s: '-', acc: false }); i++; continue; }
    const u = UNITS.find((u) => text.startsWith(u, i));
    if (u) { out.push({ s: u, acc: false }); i += u.length; continue; }
    out.push({ s: ch, acc: false }); i++;
  }
  return out;
}

const clone = (w) => w.map((x) => ({ s: x.s, acc: x.acc }));
// Neighbours skip the stem boundary.
function prevSeg(w, i) { for (let j = i - 1; j >= 0; j--) if (w[j].s !== '-') return w[j]; return null; }
function nextSeg(w, i) { for (let j = i + 1; j < w.length; j++) if (w[j].s !== '-') return w[j]; return null; }
function prevVowel(w, i) { for (let j = i - 1; j >= 0; j--) if (VOWELS.has(w[j].s)) return w[j]; return null; }

function mapper(table, cond) {
  return (w) => w.map((x, i) => (table[x.s] && (!cond || cond(w, i)) ? { s: table[x.s], acc: x.acc } : { s: x.s, acc: x.acc }));
}

const RULES = [
  {
    id: 'A', name: 'Voiceless stops become fricatives',
    short: 'p t k kʷ → f þ h hʷ',
    detail: 'The first step of Grimm’s law. Not after s (st, sk stay) and not as the second of two obstruents (kt → ht, the t stays).',
    run: mapper({ p: 'f', t: 'þ', k: 'h', 'kʷ': 'hʷ' }, (w, i) => { const p = prevSeg(w, i); return !(p && OBSTRUENTS.has(p.s)); })
  },
  {
    id: 'B', name: 'Voiced stops lose their voice',
    short: 'b d g gʷ → p t k kʷ',
    detail: 'The second step of Grimm’s law: Latin dēns, Dutch tand.',
    run: mapper({ b: 'p', d: 't', g: 'k', 'gʷ': 'kʷ' })
  },
  {
    id: 'C', name: 'Breathy stops become voiced fricatives',
    short: 'bʰ dʰ gʰ gʷʰ → ƀ đ ǥ ǥʷ',
    detail: 'The third step of Grimm’s law. ƀ đ ǥ are soft, buzzing b, d, g (like Dutch g or the th in “this”); Proto-Germanic is usually written with plain b d g.',
    run: mapper({ 'bʰ': 'ƀ', 'dʰ': 'đ', 'gʰ': 'ǥ', 'gʷʰ': 'ǥʷ' })
  },
  {
    id: 'D', name: 'Verner’s law',
    short: 'f þ h hʷ s → ƀ đ ǥ ǥʷ z',
    detail: 'A voiceless fricative becomes voiced between voiced sounds when the vowel before it is not accented. Never at the start of a word.',
    run: mapper({ f: 'ƀ', 'þ': 'đ', h: 'ǥ', 'hʷ': 'ǥʷ', s: 'z' }, (w, i) => {
      const p = prevSeg(w, i), n = nextSeg(w, i), v = prevVowel(w, i);
      if (!p || !v) return false;                       // word-initial, or no vowel before
      if (!isVoiced(p)) return false;                    // must follow a voiced sound
      if (n && VOICELESS_OBS.has(n.s)) return false;     // not next to a voiceless obstruent
      return !v.acc;                                     // the vowel before is unaccented
    })
  },
  {
    id: 'E', name: 'Accent moves to the first syllable',
    short: 'patḗr → pátēr',
    detail: 'Indo-European accent could fall on any syllable; Germanic fixed it on the first. That is why English stresses the start of native words.',
    run: (w) => { const o = clone(w); let first = true; for (const x of o) { if (VOWELS.has(x.s)) { x.acc = first; first = false; } else x.acc = false; } return o; }
  },
  {
    id: 'F', name: 'Short o becomes a',
    short: 'o → a',
    detail: 'Latin hostis, Proto-Germanic gastiz.',
    run: mapper({ o: 'a' })
  },
  {
    id: 'G', name: 'Long ā becomes ō',
    short: 'ā → ō',
    detail: 'Latin frāter, Proto-Germanic brōþēr, Dutch broeder.',
    run: mapper({ 'ā': 'ō' })
  }
];
const RULE = Object.fromEntries(RULES.map((r) => [r.id, r]));

// The words. 'in' is the word just before Grimm's law (laryngeals gone, ḱ merged with k,
// endings trimmed to what matters); 'pg' is the Proto-Germanic reconstruction as usually cited.
const WORDS = [
  { gloss: 'father',   in: "patē'r",   pg: 'fadēr',  en: 'father',   nl: 'vader',  far: 'Latin pater, Sanskrit pitā́', pie: '*ph₂tḗr' },
  { gloss: 'mother',   in: "mātē'r",   pg: 'mōdēr',  en: 'mother',   nl: 'moeder', far: 'Latin māter, Sanskrit mātā́', pie: '*meh₂tḗr' },
  { gloss: 'brother',  in: "bʰrā'tēr", pg: 'brōþēr', en: 'brother',  nl: 'broeder', far: 'Latin frāter, Sanskrit bhrā́tā', pie: '*bʰréh₂tēr' },
  { gloss: 'hundred',  in: "kunto'-",  pg: 'hunda-', en: 'hundred',  nl: 'honderd', far: 'Latin centum, Sanskrit śatám', pie: '*ḱm̥tóm', note: 'Proto-Germanic *hundą; the u grew in front of the old syllabic m (assimilated to n before t) before Grimm’s law.' },
  { gloss: 'foot',     in: "pō'd-",    pg: 'fōt-',   en: 'foot',     nl: 'voet',   far: 'Latin pēs, pedis', pie: '*pṓds' },
  { gloss: 'eight',    in: "oktō'",    pg: 'ahtō',   en: 'eight',    nl: 'acht',   far: 'Latin octō', pie: '*oḱtṓw', note: 'Proto-Germanic *ahtōu; the final w is left out here.' },
  { gloss: 'what',     in: "kʷo'd",    pg: 'hʷat',   en: 'what',     nl: 'wat',    far: 'Latin quod', pie: '*kʷód', note: 'Usually written *hwat.' },
  { gloss: 'tooth',    in: "do'nt-",   pg: 'tanþ-',  en: 'tooth',    nl: 'tand',   far: 'Latin dēns, dentis', pie: '*h₁dónt-' },
  { gloss: 'guest',    in: "gʰo'stis", pg: 'gastiz', en: 'guest',    nl: 'gast',   far: 'Latin hostis', pie: '*gʰóstis', note: 'English guest is shaped by Old Norse gestr; Old English had giest.' },
  { gloss: 'field',    in: "a'gros",   pg: 'akraz',  en: 'acre',     nl: 'akker',  far: 'Latin ager', pie: '*h₂éǵros' },
  { gloss: 'heart',    in: "ke'rd-",   pg: 'hert-',  en: 'heart',    nl: 'hart',   far: 'Latin cor, cordis', pie: '*ḱérd-' },
  { gloss: 'daughter', in: "dʰuktē'r", pg: 'duhtēr', en: 'daughter', nl: 'dochter', far: 'Greek thugátēr', pie: '*dʰugh₂tḗr', note: 'The g had already lost its voice before the t, so Grimm met kt.' },
  { gloss: 'yoke',     in: "yugo'-",   pg: 'juka-',  en: 'yoke',     nl: 'juk',    far: 'Latin iugum', pie: '*yugóm', note: 'Proto-Germanic *juką (y is written j).' }
];

// Proto-Germanic is cited with plain b d g; internally the fricatives keep their own letters.
const PLAIN = { 'ƀ': 'b', 'đ': 'd', 'ǥ': 'g', 'ǥʷ': 'gʷ', 'y': 'j' };
function show(w, opts = {}) {
  return w.map((x) => {
    const s = opts.fric ? x.s : (PLAIN[x.s] || x.s);
    return x.acc && opts.accent !== false ? s + '\u0301' : s;
  }).join('').normalize('NFC');
}
const key = (w) => w.map((x) => x.s).join('');
const targetKey = (word) => key(parse(word.pg.replace(/d/g, 'đ').replace(/j/g, 'y')).map((x) => ({ s: x.s === 'b' ? 'ƀ' : x.s === 'g' ? 'ǥ' : x.s })));

// Proto-Germanic b d g in these words all come from breathy stops or from Verner, so the
// target is compared in fricative spelling (b → ƀ, d → đ, g → ǥ).
function derive(word, order) {
  let w = parse(word.in);
  const steps = [{ rule: null, w }];
  for (const id of order) { w = RULE[id].run(w); steps.push({ rule: id, w }); }
  return steps;
}
function check(word, order) {
  const steps = derive(word, order);
  return { steps, out: steps[steps.length - 1].w, ok: key(steps[steps.length - 1].w) === targetKey(word) };
}
function score(order) { return WORDS.reduce((n, wd) => n + (check(wd, order).ok ? 1 : 0), 0); }

function permutations(a) {
  if (a.length <= 1) return [a.slice()];
  const out = [];
  a.forEach((x, i) => { for (const p of permutations(a.slice(0, i).concat(a.slice(i + 1)))) out.push([x].concat(p)); });
  return out;
}
// Every order that gets all words right, and the pairs every such order agrees on.
function chronology() {
  const ids = RULES.map((r) => r.id);
  const good = permutations(ids).filter((o) => score(o) === WORDS.length);
  const forced = [];
  for (const a of ids) for (const b of ids) {
    if (a !== b && good.every((o) => o.indexOf(a) < o.indexOf(b))) forced.push([a, b]);
  }
  return { total: permutations(ids).length, good, forced };
}

const api = { RULES, RULE, WORDS, parse, show, key, targetKey, derive, check, score, chronology, permutations };
if (typeof module !== 'undefined') module.exports = api; else root.SoundLaws = api;
})(this);
