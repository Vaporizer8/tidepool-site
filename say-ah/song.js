// Mouth shapes for vowels, movements for consonants, and tunes for the voice in voice.js.
(function (root) {
'use strict';
const V = typeof module !== 'undefined' && module.exports ? require('./voice.js') : root.SayAh;
// Poses found by a search (see check.js): tx, ty, tip, curl, lip, round. Targets are the average man's
// first three resonances in Peterson and Barney's 1952 measurements.
const P = {
  ee: [4.57, 7.44, 0.02, 0, 1.71, 0], ih: [4.38, 7.06, 0, 0, 1.34, 0], ay: [4.3, 6.87, 0, 0, 2.6, 0], eh: [4.08, 6.61, 0, 0, 2.19, 0],
  ae: [3.32, 4.4, 0, 0, 2.27, 0.13], ah: [2.43, 4.44, 0, 0, 2.58, 0.13], aw: [2.34, 4.75, 0, 0, 1.69, 0.62], oh: [2.57, 6.45, 0.25, 0, 1.17, 0.81],
  uh: [2.92, 6.75, 0.22, 0, 0.97, 0.9], oo: [3.11, 7.41, 0, 0, 0.36, 0.96], uu: [2.78, 5.94, 0.25, 0, 1.52, 0.16], er: [3.11, 5.75, 1, 0.99, 1.72, 0.5]
};
const VOWELS = [
  ['ee', 'beet', [270, 2290, 3010]], ['ih', 'bit', [390, 1990, 2550]], ['eh', 'bet', [530, 1840, 2480]], ['ae', 'bat', [660, 1720, 2410]], ['uu', 'but', [640, 1190, 2390]],
  ['ah', 'father', [730, 1090, 2440]], ['aw', 'bought', [570, 840, 2410]], ['uh', 'book', [440, 1020, 2240]], ['oo', 'boot', [300, 870, 2240]], ['er', 'bird', [490, 1350, 1690]]];
const NAMES = ['tx', 'ty', 'tip', 'curl', 'lip', 'round'];
const pose = v => { const o = {}; NAMES.forEach((k, i) => o[k] = P[v][i]); return o; };

// how high the tip must go, from a given pose, to leave a gap of this area behind the teeth
function tipFor(p, area) {
  let lo = 0.4, hi = 1; const front = q => { const s = V.shape(Object.assign({}, V.REST, p, { tip: q })); let m = 9; for (let i = 32; i < 41; i++) m = Math.min(m, s.area[i]); return m; };
  for (let i = 0; i < 14; i++) { const q = (lo + hi) / 2; if (front(q) > area) lo = q; else hi = q; } return hi;
}
const LEN = { d: 0.075, t: 0.1, n: 0.085, m: 0.09, z: 0.12, s: 0.14, l: 0.085, g: 0.08, k: 0.11, v: 0.085, f: 0.12, b: 0.08, p: 0.11, w: 0.09, y: 0.08, r: 0.11, h: 0.09, sh: 0.13, zh: 0.1, dh: 0.07 };
// One syllable is [midi note, beats, 'onset', 'vowel or two', 'coda']; a midi note of 0 is a rest.
function score(lines, opt) {
  opt = Object.assign({ bpm: 168, up: 0, lead: 0.35, press: 0.62 }, opt);
  const beat = 60 / opt.bpm, ev = [], marks = []; let t = opt.lead;
  const S = lines.map(l => ({ m: l[0], b: l[1], on: l[2] ? l[2].split(' ') : [], v: l[3] ? l[3].split(' ') : [], co: l[4] ? l[4].split(' ') : [], word: l[5] }));
  for (const s of S) { s.t = t; t += s.b * beat; s.end = t; }
  const put = (at, k, v) => ev.push([Math.max(0, at), k, v]), all = (at, o) => { for (const k in o) put(at, k, o[k]); };
  const sum = a => a.reduce((x, c) => x + LEN[c], 0);
  put(0, 'press', opt.press);
  // at: start, base: the vowel this consonant leans on, after: pose to return to
  function cons(c, at, base) {
    const d = LEN[c], e = at + d, b = pose(base), stay = { tip: b.tip, curl: b.curl, lip: b.lip, round: b.round, tx: b.tx, ty: b.ty };
    const voiced = 'd n m z l g v b w y r zh dh'.split(' ').includes(c);
    if (voiced) { put(at - 0.01, 'amp', 'zvg'.includes(c) || c === 'zh' || c === 'dh' ? 0.8 : 0.9); } else put(at - 0.02, 'amp', 0);
    const back = (ks, w) => ks.forEach(k => put(e - (w || 0.02), k, stay[k]));
    const tip = (a, extra) => { put(at - 0.02, 'tip', tipFor(Object.assign({}, b, extra), a)); };
    switch (c) {
      case 'd': case 't': put(at - 0.015, 'tip', 1.35); put(at - 0.02, 'curl', 0); back(['tip', 'curl'], c === 't' ? 0.035 : 0.02); break;
      case 'n': put(at - 0.015, 'tip', 1.35); put(at - 0.02, 'curl', 0); put(at - 0.03, 'nose', 0.9); put(e - 0.02, 'nose', 0); back(['tip', 'curl']); break;
      case 'l': put(at - 0.015, 'tip', 1.35); put(at - 0.02, 'curl', 0); put(at - 0.02, 'side', 1); back(['tip', 'curl']); put(e, 'side', 0); break;
      case 'm': case 'b': case 'p': put(at - 0.015, 'lip', -0.7); if (c === 'm') { put(at - 0.03, 'nose', 0.9); put(e - 0.02, 'nose', 0); } back(['lip'], c === 'p' ? 0.035 : 0.02); break;
      case 'z': case 's': { const q = { lip: 0.9, round: 0, tx: b.tx * 0.5 + 1.9, ty: Math.max(b.ty, 5.8), curl: -0.35 }; all(at - 0.03, q); tip(c === 's' ? 0.1 : 0.13, q); put(at, 'open', c === 's' ? 0.5 : 0.1); put(e - 0.02, 'open', 0); back(NAMES); break; }
      case 'sh': case 'zh': { const q = { lip: 0.8, round: 0.8, tx: 3.8, ty: 6.8, curl: 0.4 }; all(at - 0.03, q); tip(0.14, q); put(at, 'open', c === 'sh' ? 0.5 : 0.2); put(e - 0.02, 'open', 0); back(NAMES); break; }
      case 'dh': tip(0.16); put(at - 0.02, 'curl', 0); back(['tip', 'curl']); break;
      case 'g': case 'k': put(at - 0.035, 'tx', b.tx > 3.6 ? 3.7 : 3.1); put(at - 0.035, 'ty', 9.2); back(['tx', 'ty'], 0.045); break;
      case 'v': case 'f': put(at - 0.02, 'lip', 0.035); put(at - 0.02, 'round', 0); put(at, 'open', c === 'f' ? 0.5 : 0.15); put(e - 0.02, 'open', 0); back(['lip', 'round']); break;
      case 'w': all(at - 0.03, { lip: 0.16, round: 1, tx: 2.6, ty: 7.2 }); back(NAMES, 0.03); break;
      case 'y': all(at - 0.03, { tx: 4.6, ty: 7.55, lip: 1.2, tip: 0 }); back(NAMES, 0.03); break;
      case 'r': all(at - 0.03, Object.assign(pose('er'), { lip: 0.7, round: 0.8 })); back(NAMES, 0.03); break;
      case 'h': put(at, 'open', 0.75); put(e - 0.01, 'open', 0); break;
    }
    if ('tkp'.includes(c)) { put(at + 0.01, 'open', 0.5); put(e + 0.012, 'open', 0); }
    return e;
  }
  S.forEach((s, i) => {
    if (!s.m) { put(s.t, 'amp', 0); return; }
    const pre = sum(s.on), start = s.t - pre, nx = S[i + 1], stop = nx && nx.m ? s.end - sum(nx.on) : s.end - 0.06, co = sum(s.co), v = s.v;
    all(start - 0.03, pose(v[0])); put(start, 'f0', 440 * Math.pow(2, (s.m + opt.up - 69) / 12)); put(start, 'vib', 0);
    let a = start; for (const c of s.on) a = cons(c, a, v[0]);
    const hush = s.on.length && 'tkpsfh'.includes(s.on[s.on.length - 1]) || s.on[s.on.length - 1] === 'sh';
    put(a - (hush ? 0 : 0.02), 'amp', 1); marks.push([s.t, s.word || '', i]);
    if (s.b * beat > 0.6) put(s.t + 0.3, 'vib', 1);
    if (v[1]) all(Math.max(a + 0.08, stop - co - 0.2), pose(v[1]));
    let b = stop - co; for (const c of s.co) b = cons(c, b, v[v.length - 1]);
    if (!nx || !nx.m) put(stop, 'amp', 0);
  });
  ev.sort((x, y) => x[0] - y[0]);
  return { ev, end: t + 0.6, marks, beat, lead: opt.lead };
}

// "Daisy Bell", Harry Dacre, 1892: the chorus
const D3 = 50, E3 = 52, Fs = 54, G = 55, A = 57, B = 59, C4 = 60, D = 62, E = 64;
const DAISY = [
  [D, 3, 'd', 'ay ih', '', 'Dai-'], [B, 3, 'z', 'ee', '', 'sy,'], [G, 3, 'd', 'ay ih', '', 'Dai-'], [D3, 2.6, 'z', 'ee', '', 'sy,'], [0, 0.4],
  [E3, 1, 'g', 'ih', 'v', 'give'], [Fs, 1, 'm', 'ee', '', 'me'], [G, 1, 'y', 'aw', '', 'your'], [E3, 2, '', 'ae', 'n', 'an-'], [G, 1, 's', 'uu', '', 'swer,'], [D3, 5, 'd', 'oo', '', 'do.'], [0, 1],
  [A, 3, '', 'ah ih', 'm', 'I’m'], [D, 3, 'h', 'ah', 'f', 'half'], [B, 3, 'k r', 'ay ih', '', 'cra-'], [G, 2.5, 'z', 'ee', '', 'zy,'], [0, 0.5],
  [E3, 1, '', 'aw', 'l', 'all'], [Fs, 1, 'f', 'aw', '', 'for'], [G, 1, 'dh', 'uu', '', 'the'], [A, 2, 'l', 'uu', 'v', 'love'], [B, 1, '', 'uu', 'v', 'of'], [A, 4, 'y', 'oo', '', 'you.'], [0, 1],
  [B, 1, '', 'ih', 't', 'It'], [C4, 1, 'w', 'oh', 'n t', 'won’t'], [B, 1, 'b', 'ee', '', 'be'], [A, 1, '', 'uu', '', 'a'], [D, 2, 's t', 'ah ih', '', 'sty-'], [B, 1, 'l', 'ih', 'sh', 'lish'],
  [A, 1, 'm', 'ae', '', 'mar-'], [G, 3.6, 'r', 'ih', 'd zh', 'riage,'], [0, 0.4], [A, 1, '', 'ah ih', '', 'I'], [B, 2, 'k', 'ah', 'n t', 'can’t'], [G, 1, '', 'uu', '', 'af-'], [E3, 2, 'f', 'aw', 'd', 'ford'],
  [G, 1, '', 'uu', '', 'a'], [E3, 1, 'k', 'ae', '', 'car-'], [D3, 3.6, 'r', 'ih', 'd zh', 'riage.'], [0, 0.4],
  [D3, 1, 'b', 'uu', 't', 'But'], [G, 2, 'y', 'oo', 'l', 'you’ll'], [B, 1, 'l', 'uh', 'k', 'look'], [A, 1.5, 's w', 'ee', 't', 'sweet'], [0, 0.5], [G, 1, '', 'uu', '', 'u-'], [G, 2, 'p', 'aw', 'n', 'pon'], [B, 1, 'dh', 'uu', '', 'the'],
  [A, 1.5, 's', 'ee', 't', 'seat'], [0, 0.5], [B, 0.5, '', 'uu', 'v', 'of'], [C4, 0.5, '', 'uu', '', 'a'], [D, 1, 'b', 'ah ih', '', 'bi-'], [B, 1, 's', 'ih', '', 'cy-'], [G, 1, 'k', 'uu', 'l', 'cle'],
  [A, 2, 'b', 'ih', 'l t', 'built'], [D3, 1, 'f', 'aw', '', 'for'], [G, 5, 't', 'oo', '', 'two.'], [0, 1]
];
// Overtone singing: poses that lift one harmonic of a 150 Hz drone above the rest (tx, ty, tip, curl, lip, round, collar)
const HARM = {
  6: [2.76, 7.52, 0, 0.66, 2.11, 1, 0.87], 7: [3.2, 6.99, 0, 0.5, 0.98, 1, 0.52], 8: [3.02, 5.81, 0.69, 1, 1.02, 1, 0.19], 9: [3.65, 6.33, 0, 0.69, 1.31, 1, 0.27],
  10: [3.97, 5.8, 0, 0.43, 1.32, 0.98, 0.21], 11: [4.6, 4.79, 0.11, 0.34, 1.15, 0.82, 0.17], 12: [4.6, 4.99, 0.83, 0, 0.81, 0, 0.15] };
const DRONE = 150, HNAMES = NAMES.concat('collar');
const hpose = n => { const o = {}; HNAMES.forEach((k, i) => o[k] = HARM[n][i]); return o; };
// my tune, [harmonic, beats]
const WHISTLE = [[8, 1], [9, 1], [10, 1], [12, 3], [10, 1], [9, 1], [8, 2], [9, 1], [10, 1], [9, 1], [8, 1], [6, 3], [8, 1], [9, 1], [10, 1], [12, 2], [10, 1], [12, 1], [10, 1], [9, 2], [8, 1], [9, 1], [10, 0.5], [9, 0.5], [8, 4]];
function overtones() {
  const ev = [], marks = []; let t = 0.1; const b = 0.42;
  const all = (at, o) => { for (const k in o) ev.push([at, k, o[k]]); };
  all(0, { f0: DRONE, vib: 0, press: 0.8, open: 0, amp: 0.9, nose: 0, side: 0, size: 1 }); all(0, hpose(8));
  t = 1.4; WHISTLE.forEach(([h, n], i) => { all(t, hpose(h)); marks.push([t, h, i]); t += n * b; });
  ev.push([t, 'amp', 0]); return { ev, end: t + 0.5, marks };
}
// A soprano's scale, C5 to A5: an "oh" held still, or a jaw that opens so that the lowest resonance keeps up with the note
const SOPRANO = [[72, [2.72, 6.11, 0.25, 0, 1.02, 0.89]], [74, [2.66, 6.07, 0.25, 0, 1.24, 0.78]], [76, [2.63, 5.92, 0.25, 0, 1.63, 0.68]], [77, [2.64, 5.77, 0.25, 0, 1.86, 0.58]], [79, [2.64, 5.29, 0.25, 0, 2.43, 0.35]], [81, [2.65, 4.9, 0.25, 0, 2.6, 0]]];
const SOPSIZE = 0.84;
function soprano(follow) {
  const ev = [], marks = []; let t = 0.15;
  const all = (at, o) => { for (const k in o) ev.push([at, k, o[k]]); };
  all(0, { size: SOPSIZE, press: 0.6, open: 0, nose: 0, side: 0, vib: 0, collar: 0.5 }); all(0, pose('oh'));
  SOPRANO.forEach(([m, p], i) => { const d = i === SOPRANO.length - 1 ? 2 : 0.62; ev.push([t, 'f0', 440 * Math.pow(2, (m - 69) / 12)]); if (!i) ev.push([t, 'amp', 1]);
    if (follow) NAMES.forEach((k, j) => ev.push([t, k, p[j]])); marks.push([t, m, i]); t += d; if (i === SOPRANO.length - 1) ev.push([t - 1.7, 'vib', 1]); });
  ev.push([t, 'amp', 0]); ev.sort((a, b) => a[0] - b[0]); return { ev, end: t + 0.4, marks };
}
const api = { HARM, HNAMES, DRONE, hpose, WHISTLE, overtones, SOPRANO, SOPSIZE, soprano, P, VOWELS, NAMES, pose, tipFor, score, DAISY };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SayAhSong = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
