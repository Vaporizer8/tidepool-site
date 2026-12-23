// rhythm.js: Euclidean rhythms (Bjorklund's algorithm, after Toussaint 2005).
// Pure functions, no DOM. Works in the browser (window.Rhythm) and in Node (require).
(function (root) {
  'use strict';

  // Bjorklund's algorithm. Returns { pattern: [1,0,...], steps: [...] } where steps
  // records the groups after each round, for the explainer on the page.
  function bjorklundSteps(k, n) {
    k = Math.max(0, Math.min(k | 0, n | 0)); n = n | 0;
    if (n <= 0) return { pattern: [], steps: [] };
    if (k === 0) return { pattern: new Array(n).fill(0), steps: [] };
    let a = Array.from({ length: k }, () => [1]);
    let b = Array.from({ length: n - k }, () => [0]);
    const steps = [{ a: a.map(g => g.slice()), b: b.map(g => g.slice()) }];
    // Toussaint's walk-through always pairs at least once, so E(2,3) is x.x, not xx.
    while (b.length > 1 || (steps.length === 1 && b.length === 1)) {
      const m = Math.min(a.length, b.length);
      const na = [];
      for (let i = 0; i < m; i++) na.push(a[i].concat(b[i]));
      const rest = a.length > m ? a.slice(m) : b.slice(m);
      a = na; b = rest;
      steps.push({ a: a.map(g => g.slice()), b: b.map(g => g.slice()) });
    }
    return { pattern: a.concat(b).flat(), steps };
  }
  const bjorklund = (k, n) => bjorklundSteps(k, n).pattern;

  // The Bresenham / floor version: onsets at floor(i*n/k).
  function bresenham(k, n) {
    const p = new Array(n).fill(0);
    for (let i = 0; i < k; i++) p[Math.floor(i * n / k)] = 1;
    return p;
  }

  // Rotate so that step r of the original becomes step 0 (r > 0 moves later onsets earlier).
  function rotate(p, r) {
    const n = p.length; if (!n) return p.slice();
    r = ((r % n) + n) % n;
    return p.slice(r).concat(p.slice(0, r));
  }

  // Smallest r with rotate(a, r) == b, or -1.
  function rotationOf(a, b) {
    if (a.length !== b.length) return -1;
    const s = a.join(''), t = b.join('');
    for (let r = 0; r < a.length; r++) if (rotate(a, r).join('') === t) return r;
    return s === t ? 0 : -1;
  }

  // Gaps between successive onsets, cyclically, starting from the first onset.
  function gaps(p) {
    const on = []; p.forEach((v, i) => v && on.push(i));
    if (on.length === 0) return [];
    return on.map((x, i) => (i + 1 < on.length ? on[i + 1] : on[0] + p.length) - x);
  }

  // Sum of chord lengths between every pair of onsets on a unit circle:
  // Toussaint's and Demaine et al.'s evenness measure. Bigger is more even.
  function evenness(p) {
    const n = p.length, on = []; p.forEach((v, i) => v && on.push(i));
    let s = 0;
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++)
      s += 2 * Math.sin(Math.PI * (on[j] - on[i]) / n);
    return s;
  }

  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const lcm = (a, b) => (a && b ? a / gcd(a, b) * b : Math.max(a, b));

  // Toussaint 2005, "The Euclidean algorithm generates traditional musical rhythms".
  // The pattern given is the paper's own (as x/. strings); "rot" notes where the paper says
  // the traditional rhythm starts on a later onset.
  const NAMED = [
    { k: 2, n: 3, name: 'Afro-Cuban conga (Swing Tumbao); Latin American Cueca' },
    { k: 2, n: 5, name: 'Persian Khafif-e-ramal (13th century); Tchaikovsky’s 6th, 2nd movement' },
    { k: 3, n: 4, name: 'Colombian Cumbia; Trinidadian calypso; Persian Khalif-e-saghil' },
    { k: 3, n: 5, name: 'Romanian folk dance; Khafif-e-ramal from its second onset' },
    { k: 3, n: 7, name: 'Bulgarian Ruchenitza; Pink Floyd’s “Money”' },
    { k: 3, n: 8, name: 'Cuban tresillo; the habanera rhythm; Ewe Sohu bell' },
    { k: 4, n: 7, name: 'Bulgarian Ruchenitza' },
    { k: 4, n: 9, name: 'Turkish Aksak; Brubeck’s “Rondo a la Turk”' },
    { k: 4, n: 11, name: 'Frank Zappa’s “Outside Now”' },
    { k: 4, n: 12, name: 'Flamenco fandango clapping' },
    { k: 5, n: 6, name: 'Arab York-Samai, from its second onset' },
    { k: 5, n: 7, name: 'Arab Nawakhat' },
    { k: 5, n: 8, name: 'Cuban cinquillo; 13th-century Persian Al-saghil-al-sani' },
    { k: 5, n: 9, name: 'Arab Agsag-Samai; a Venda drum pattern; Romanian folk dance' },
    { k: 5, n: 11, name: 'Mussorgsky, Pictures at an Exhibition' },
    { k: 5, n: 12, name: 'Venda clapping (a South African children’s song)' },
    { k: 5, n: 16, name: 'Brazilian bossa nova necklace' },
    { k: 7, n: 8, name: 'Tuareg bendir frame drum (Libya)' },
    { k: 7, n: 12, name: 'West African bell; Ashanti Mpre (Ghana)' },
    { k: 7, n: 16, name: 'Brazilian samba necklace' },
    { k: 9, n: 16, name: 'Central African Republic; samba cowbell; Ngbaka-Maibo bell' },
    { k: 11, n: 24, name: 'Aka Pygmies (Central Africa)' },
    { k: 13, n: 24, name: 'Aka Pygmies of the upper Sangha' }
  ];
  // The patterns as printed in the paper, for check.js. (The text copy I read had a stray
  // seventeenth dot in E(5,16); the paper's own definition, 5 onsets in 16, is used here.)
  const PRINTED = {
    '5,13': 'x..x.x..x.x..', '3,8': 'x..x..x.', '5,8': 'x.xx.xx.', '4,12': 'x..x..x..x..',
    '2,3': 'x.x', '2,5': 'x.x..', '3,4': 'x.xx', '3,5': 'x.x.x', '3,7': 'x.x.x..', '4,7': 'x.x.x.x',
    '4,9': 'x.x.x.x..', '4,11': 'x..x..x..x.', '5,6': 'x.xxxx', '5,7': 'x.xx.xx', '5,9': 'x.x.x.x.x',
    '5,11': 'x.x.x.x.x..', '5,12': 'x..x.x..x.x.', '5,16': 'x..x..x..x..x...', '7,8': 'x.xxxxxx',
    '7,12': 'x.xx.x.xx.x.', '7,16': 'x..x.x.x..x.x.x.', '9,16': 'x.xx.x.x.xx.x.x.',
    '11,24': 'x..x.x.x.x.x..x.x.x.x.x.', '13,24': 'x.xx.x.x.x.x.xx.x.x.x.x.'
  };
  function named(k, n) { return NAMED.find(e => e.k === k && e.n === n) || null; }

  const api = { bjorklund, bjorklundSteps, bresenham, rotate, rotationOf, gaps, evenness, gcd, lcm, NAMED, PRINTED, named };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rhythm = api;
})(typeof window !== 'undefined' ? window : globalThis);
