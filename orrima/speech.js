// Orrima: a voice for the radio. Text becomes speech sounds, sounds become the movements of about twenty
// controls, and the controls drive a formant synthesiser in the style of Dennis Klatt (1980): a buzz for the
// vocal folds, five resonances in a row for the mouth, and a second set side by side for hisses and bursts.
// Runs in the page and in Node.
(function (root) {
'use strict';
const SR = 16000, FR = 80; // samples per second, samples per control frame (5 ms)
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// ---------- the sounds ----------
// vowels: start [F1,F2,F3], end [F1,F2,F3] (glides), usual length and shortest length in ms
const V = {
  IY: [[300, 2200, 2950], [280, 2270, 3000], 155, 60], IH: [[400, 1860, 2560], [420, 1780, 2560], 135, 50], EY: [[480, 1870, 2520], [340, 2120, 2650], 185, 95],
  EH: [[540, 1740, 2500], [550, 1680, 2500], 150, 70], AE: [[650, 1700, 2450], [660, 1610, 2430], 210, 85], AA: [[720, 1150, 2480], [710, 1160, 2480], 210, 90],
  AO: [[590, 920, 2480], [600, 950, 2500], 220, 95], OW: [[540, 1040, 2350], [380, 820, 2330], 210, 85], UH: [[450, 1100, 2300], [460, 1150, 2330], 150, 60],
  UW: [[330, 1150, 2250], [310, 920, 2230], 190, 70], AH: [[620, 1220, 2530], [600, 1250, 2530], 140, 60], AX: [[500, 1430, 2480], [500, 1430, 2480], 85, 45],
  ER: [[470, 1300, 1660], [430, 1330, 1640], 175, 80], AY: [[690, 1180, 2520], [390, 2000, 2620], 240, 130], AW: [[690, 1280, 2460], [430, 920, 2350], 250, 120],
  OY: [[540, 900, 2430], [370, 1920, 2560], 260, 140],
  // the five pure vowels of Orriman, and its three glides
  a: [[700, 1220, 2500], [690, 1230, 2500], 150, 75], e: [[480, 1850, 2550], [470, 1880, 2550], 145, 70], i: [[290, 2230, 2980], [285, 2250, 2990], 140, 65],
  o: [[470, 860, 2430], [450, 830, 2430], 150, 75], u: [[320, 780, 2280], [310, 760, 2280], 145, 70],
  ai: [[700, 1250, 2520], [380, 2080, 2660], 230, 130], au: [[700, 1230, 2470], [380, 830, 2340], 230, 130], ei: [[500, 1830, 2540], [310, 2180, 2750], 210, 110], oi: [[480, 880, 2430], [340, 2020, 2620], 230, 130], ou: [[500, 900, 2400], [330, 780, 2300], 200, 100]
};
// consonants: kind, [F1,F2,F3], bandwidths, how far a neighbouring vowel's start leans on the consonant (0..1), move time ms, length, shortest,
// hiss through [A2,A3,A4,A5,A6,AB] in dB
const C = {
  P: ['stop', [350, 1050, 2150], .45, 45, 85, 50, [0, 0, 0, 0, 0, 58]], B: ['stop', [200, 1000, 2150], .45, 45, 80, 50, [0, 0, 0, 0, 0, 58]],
  T: ['stop', [350, 1700, 2650], .6, 50, 80, 45, [0, 38, 48, 58, 61, 0]], D: ['stop', [200, 1700, 2650], .6, 50, 72, 42, [0, 40, 50, 58, 60, 0]],
  K: ['stop', [300, 1950, 2700], .6, 60, 85, 55, [56, 50, 45, 45, 0, 0]], G: ['stop', [200, 1950, 2700], .6, 60, 78, 50, [56, 48, 43, 43, 0, 0]],
  F: ['hiss', [340, 1100, 2080], .5, 45, 100, 65, [0, 0, 0, 0, 0, 54]], V: ['buzz', [240, 1100, 2080], .5, 45, 62, 40, [0, 0, 0, 0, 0, 48]],
  TH: ['hiss', [320, 1300, 2540], .5, 45, 90, 55, [0, 0, 0, 0, 34, 50]], DH: ['buzz', [270, 1300, 2540], .5, 40, 48, 32, [0, 0, 0, 0, 28, 44]],
  S: ['hiss', [320, 1450, 2550], .5, 45, 108, 65, [0, 0, 40, 60, 62, 0]], Z: ['buzz', [240, 1450, 2550], .5, 45, 75, 45, [0, 0, 36, 53, 55, 0]],
  SH: ['hiss', [300, 1800, 2650], .55, 50, 112, 75, [44, 60, 57, 52, 48, 0]], ZH: ['buzz', [260, 1800, 2650], .55, 50, 75, 45, [38, 54, 50, 46, 42, 0]],
  CH: ['stop', [320, 1800, 2700], .55, 50, 75, 50, [44, 59, 56, 52, 48, 0]], JH: ['stop', [220, 1800, 2700], .55, 50, 70, 45, [40, 57, 54, 50, 46, 0]],
  M: ['nose', [280, 1150, 2130], .5, 40, 72, 52, 0], N: ['nose', [280, 1550, 2500], .5, 45, 66, 42, 0], NG: ['nose', [280, 2000, 2750], .6, 55, 90, 55, 0],
  L: ['glide', [340, 1080, 2780], .75, 45, 78, 45, 0], R: ['glide', [340, 1120, 1520], .8, 55, 80, 45, 0], W: ['glide', [300, 660, 2200], .85, 55, 80, 50, 0], Y: ['glide', [270, 2180, 3000], .85, 50, 75, 42, 0],
  RR: ['tap', [350, 1320, 1850], .5, 42, 46, 36, 0], HH: ['breath', [0, 0, 0], 0, 20, 70, 38, 0]
};
const VOICELESS = new Set(['P', 'T', 'K', 'F', 'TH', 'S', 'SH', 'CH', 'HH']);
const isV = p => p in V;

// ---------- Orriman spelling: every letter always sounds the same ----------
const LET = { p: 'P', b: 'B', t: 'T', d: 'D', k: 'K', g: 'G', f: 'F', v: 'V', s: 'S', z: 'Z', m: 'M', n: 'N', l: 'L', r: 'RR', w: 'W', y: 'Y', h: 'HH' };
function orrimanWord(w) {
  const s = w.toLowerCase().replace(/[^a-z]/g, ''), o = []; let first = true;
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2);
    if (two === 'sh') { o.push(['SH', 0]); i++; continue; }
    if (['ai', 'au', 'ei', 'oi', 'ou'].includes(two)) { o.push([two, first ? 1 : 0]); first = false; i++; continue; }
    if ((two === 'ay' || two === 'ey') && !'aeiou'.includes(s[i + 2] || '-')) { o.push([two === 'ay' ? 'ai' : 'ei', first ? 1 : 0]); first = false; i++; continue; }
    if ('aeiou'.includes(s[i])) { o.push([s[i], first ? 1 : 0]); first = false; }
    else if (LET[s[i]] && !(o.length && o[o.length - 1][0] === LET[s[i]])) o.push([LET[s[i]], 0]);
  }
  return o;
}
const WEAK = new Set('ru lo sen di na e'.split(' '));
// English: a table of words in ARPAbet, made with the CMU dictionary (see tools/words.py)
const ENWEAK = new Set("a an the of to and in on at for is are was it its it's be been by from or as with that this if you your we our has have will can do i my me us he she they their them but so not there up out".split(' '));
let DICT = {};
function englishWord(w) {
  const k = w.toLowerCase().replace(/[^a-z']/g, ''), e = DICT[k];
  if (!e) return orrimanWord(k); // a word from the islands
  return e.split(' ').map(p => { const m = /^([A-Z]+)([012])?$/.exec(p); return [m[1] === 'AH' && m[2] === '0' ? 'AX' : m[1], m[2] ? (m[2] === '0' ? 0 : +m[2]) : 0]; });
}

// ---------- timing and tune ----------
// voice: f0 (Hz), range (how lively), rate, size (length of the mouth: <1 smaller head), breath 0..1, lang
const VOICE = { f0: 115, range: 1, rate: 1, size: 1, breath: 0.12, creak: 0, lang: 'or' };
function plan(text, voice) {
  const v = Object.assign({}, VOICE, voice), en = v.lang === 'en', segs = [];
  // words and pauses. A word in *stars* is said with extra weight; {n} is a pause of n tenths of a second.
  const toks = text.match(/\{\d+\}|[*\wÀ-ž'’]+|[.,;:?!…—]/g) || [], phrases = []; let cur = [];
  for (const t of toks) {
    if (/^\{/.test(t)) { if (cur.length) { phrases.push({ w: cur, end: ',', gap: 0 }); cur = []; } if (phrases.length) phrases[phrases.length - 1].gap += +t.slice(1, -1) / 10; else phrases.push({ w: [], end: ',', gap: +t.slice(1, -1) / 10 }); continue; }
    if (/^[.,;:?!…—]$/.test(t)) { if (cur.length) { phrases.push({ w: cur, end: t, gap: { ',': .16, ';': .3, ':': .26, '…': .6, '—': .25 }[t] || .42 }); cur = []; } else if (phrases.length) phrases[phrases.length - 1].gap += .15; continue; }
    const strong = t[0] === '*', w = t.replace(/[*]/g, '').replace(/’/g, "'"), k = w.toLowerCase();
    cur.push({ w, p: en ? englishWord(w) : orrimanWord(w), weak: !strong && (en ? ENWEAK.has(k) : WEAK.has(k)), strong });
  }
  if (cur.length) phrases.push({ w: cur, end: '.', gap: .3 });
  let t = 0; const f0 = [], marks = []; // f0 points: [time, factor]
  phrases.forEach((ph, pi) => {
    if (!ph.w.length) { segs.push({ p: '_', d: ph.gap / v.rate, t }); t += ph.gap / v.rate; return; }
    const last = ph.w.length - 1, final = !(',;:—'.includes(ph.end)), start = t, accents = [];
    ph.w.forEach((w, wi) => {
      const P = w.p, nv = P.filter(x => isV(x[0])).length; let vi = 0; marks.push([t, w.w]);
      P.forEach(([p, st], i) => {
        const next = P[i + 1] ? P[i + 1][0] : (ph.w[wi + 1] && ph.w[wi + 1].p[0] ? ph.w[wi + 1].p[0][0] : '_'), prev = i ? P[i - 1][0] : null;
        const lastV = wi === last && isV(p) && vi === nv - 1; let k = 1, inh, min;
        if (isV(p)) {
          [, , inh, min] = V[p];
          if (w.weak) k *= .62; else if (!st) k *= en ? .62 : .8;
          if (nv > 1) k *= .88; if (nv > 3) k *= .9;
          if (wi === last && vi === nv - 1) k *= final ? 1.45 : 1.3; else if (!w.weak && vi === nv - 1) k *= 1.02;
          if (VOICELESS.has(next) && next !== 'HH') k *= .82; else if (['Z', 'V', 'DH', 'ZH'].includes(next)) k *= 1.12;
          if (w.strong) k *= 1.2; vi++;
        } else {
          [, , , , inh, min] = C[p];
          if (w.weak || i && !P.slice(i + 1).some(x => x[1])) k *= .8;
          if ((prev && !isV(prev)) || (P[i + 1] && !isV(P[i + 1][0]))) k *= .75;
          if (wi === last && i === P.length - 1) k *= 1.25;
        }
        const d = Math.max(.028, ((inh - min) * k + min) / 1000 / v.rate);
        if (isV(p) && ((st === 1 && !w.weak) || w.strong)) accents.push([t + d * .35, w.strong ? 1.35 : 1, d]);
        // stops: a shut stretch, then the burst
        if (!isV(p) && C[p][0] === 'stop') {
          const quiet = VOICELESS.has(p), clo = d * (p === 'CH' || p === 'JH' ? .55 : .72), afterS = prev === 'S', weakEnd = next === '_' || !isV(next) && !['R', 'L', 'W', 'Y', 'RR'].includes(next);
          const rel = p === 'CH' ? .075 : p === 'JH' ? .05 : quiet ? (afterS || weakEnd ? .022 : (st || !w.weak && i === 0 ? .055 : .036)) : .014;
          segs.push({ p, part: 0, d: clo, t }); t += clo; segs.push({ p, part: 1, d: rel / Math.sqrt(v.rate), t, puff: quiet && !weakEnd && !afterS }); t += rel / Math.sqrt(v.rate);
        } else { segs.push({ p, d, t }); t += d; }
      });
    });
    // the tune of the phrase: a slow fall, a hill on every weighty word, and an ending that says whether there's more to come
    const L = t - start, r = v.range, top = 1 + .16 * r, n = accents.length;
    f0.push([start, top - .06]);
    accents.forEach(([a, g], i) => {
      const down = i / Math.max(1, n - 1 || 1), base = top - .2 * r * ((a - start) / L), h = (.17 - .07 * down) * g * r * (i === n - 1 && final ? .95 : 1);
      f0.push([a - .11, base - .05 * r], [a, base + h], [Math.min(t - .06, a + .16), base - .04 * r]);
    });
    if (ph.end === '?') f0.push([t - .16, .95], [t, 1 + .34 * r]); else if (!final) f0.push([t - .14, 1 - .1 * r], [t, 1 + .04 * r]); else f0.push([t - .13, 1 - .2 * r], [t, 1 - .3 * r]);
    segs.push({ p: '_', d: ph.gap / v.rate, t }); t += ph.gap / v.rate;
  });
  f0.sort((a, b) => a[0] - b[0]);
  return { voice: v, segs, f0, dur: t + .05, marks };
}
// Singing: [syllable, midi-like frequency in Hz, seconds] one syllable per note, in Orriman spelling
function planSong(notes, voice) {
  const v = Object.assign({}, VOICE, { breath: .1, sung: true }, voice), segs = [], f0 = [], marks = []; let t = .04;
  segs.push({ p: '_', d: t, t: 0 });
  notes.forEach(([syl, hz, dur]) => {
    if (!syl) { segs.push({ p: '_', d: dur, t }); t += dur; return; }
    const P = orrimanWord(syl), vi = Math.max(0, P.findIndex(x => isV(x[0]))); let used = 0; const ds = P.map(([p], i) => { if (i === vi) return 0; const [, , , , inh, min] = C[p] || [0, 0, 0, 0, 80, 60]; const d = Math.min(dur * .22, (min + (inh - min) * .5) / 1000 * 1.15); used += d; return d; });
    marks.push([t, syl]); f0.push([t, hz / v.f0], [t + dur - .045, hz / v.f0]);
    P.forEach(([p], i) => {
      const d = i === vi ? dur - used : ds[i];
      if (!isV(p) && C[p][0] === 'stop') { segs.push({ p, part: 0, d: d * .75, t }); segs.push({ p, part: 1, d: d * .25, t: t + d * .75, puff: false }); } else segs.push({ p, d, t }); t += d;
    });
  });
  segs.push({ p: '_', d: .12, t }); return { voice: v, segs, f0, dur: t + .15, marks };
}

// ---------- from sounds to control tracks ----------
const K = { f0: 0, av: 1, ah: 2, af: 3, F1: 4, F2: 5, F3: 6, F4: 7, B1: 8, B2: 9, B3: 10, FZ: 11, A2: 12, A3: 13, A4: 14, A5: 15, A6: 16, AB: 17, n: 18 };
const db = x => x > 0 ? Math.pow(10, (x - 60) / 20) : 0;
function tracks(pl) {
  const S = pl.segs, v = pl.voice, n = Math.ceil(pl.dur * SR / FR) + 1, T = new Float32Array(n * K.n);
  const sc = 1 / v.size, set = (f, k, x) => { T[f * K.n + k] = x; };
  const tgt = (s, end) => isV(s.p) ? V[s.p][end ? 1 : 0] : s.p === '_' ? null : s.p === 'HH' ? null : locus(s);
  function locus(s) { // k and g close further forward next to front vowels
    const f = C[s.p][1]; if (s.p !== 'K' && s.p !== 'G' && s.p !== 'NG') return f;
    const nb = S[s.i + 1] && isV(S[s.i + 1].p) ? V[S[s.i + 1].p][0] : S[s.i + 2] && isV(S[s.i + 2].p) ? V[S[s.i + 2].p][0] : S[s.i - 1] && isV(S[s.i - 1].p) ? V[S[s.i - 1].p][1] : null;
    if (!nb) return f; const F2 = nb[1] > 1500 ? Math.min(2350, nb[1] + 180) : nb[1] + 250; return [f[0], F2, Math.max(F2 + 300, 2350)];
  }
  S.forEach((s, i) => { s.i = i; });
  // steady targets for silences and h: borrowed from the neighbours
  const near = (i, d) => { for (let j = i + d; j >= 0 && j < S.length; j += d) { const g = tgt(S[j], d < 0); if (g) return g; } return [500, 1500, 2500]; };
  const A = S.map((s, i) => tgt(s, 0) || near(i, 1)), Z = S.map((s, i) => tgt(s, 1) || (s.p === '_' ? near(i, -1) : near(i, 1)));
  const fp = pl.f0; let q = 0, wob = 0;
  let si = 0;
  for (let f = 0; f < n; f++) {
    const t = f * FR / SR; while (si < S.length - 1 && t >= S[si].t + S[si].d) si++;
    const s = S[si], u = clamp((t - s.t) / s.d, 0, 1), a = A[si], z = Z[si], pr = S[si - 1], nx = S[si + 1];
    const kind = isV(s.p) ? 'vowel' : s.p === '_' ? 'rest' : C[s.p][0]; let F = [0, 1, 2].map(j => a[j] + (z[j] - a[j]) * (kind === 'vowel' ? clamp((u - .15) / .7, 0, 1) : u));
    // lean on the neighbours near the edges
    const bend = (o, dt, lead) => { // o: other segment, dt: distance in time from that edge
      if (!o || o.p === '_' || o.p === s.p) return; const os = lead ? Z[o.i] : A[o.i], here = lead ? a : z; let k, tr;
      if (kind === 'vowel' && !isV(o.p)) { if (o.p === 'HH') return; k = C[o.p][2]; tr = C[o.p][3] / 1000; }
      else if (kind !== 'vowel' && isV(o.p)) { if (kind === 'rest') return; k = 1 - (C[s.p] ? C[s.p][2] : .5); tr = Math.min(.03, s.d * .5); if (kind === 'glide') tr = Math.min(.045, s.d * .6); }
      else { k = .5; tr = isV(o.p) ? .06 : .025; }
      tr = Math.min(tr / Math.sqrt(v.rate), s.d * .55); if (dt >= tr) return; const w = (.5 + .5 * Math.cos(Math.PI * dt / tr)) * k;
      for (let j = 0; j < 3; j++) F[j] += (os[j] - here[j]) * w;
      if (kind === 'vowel') F[0] = Math.max(F[0], 230);
    };
    if (s.part !== 1) bend(pr, t - s.t, true); bend(nx, s.t + s.d - t, false);
    if (s.part === 1 && nx && isV(nx.p)) for (let j = 0; j < 3; j++) F[j] += (A[nx.i][j] - F[j]) * (.15 + .35 * u);
    let av = 0, ah = 0, af = 0, amp = null, B1 = 65, B2 = 90, B3 = 150, FZ = 270;
    const edge = Math.min(t - s.t, s.t + s.d - t), soft = clamp((t - s.t) / .02, 0, 1);
    if (kind === 'vowel') { av = 1; ah = v.breath * .5; if (F[0] > 600) B1 = 95; }
    else if (kind === 'glide') { av = .72; B1 = 75; if (s.p === 'L') { av = .6; B3 = 180; } }
    else if (kind === 'tap') { av = .3; B1 = 120; B2 = 140; }
    else if (kind === 'nose') { av = .62; B1 = 80; B2 = 220; B3 = 260; FZ = s.p === 'M' ? 480 : s.p === 'N' ? 560 : 640; F[0] = 300; }
    else if (kind === 'breath') { ah = .85 * Math.sin(Math.PI * clamp(u * .8 + .15, 0, 1)); av = pr && isV(pr.p) ? .15 : 0; B1 = 200; }
    else if (kind === 'hiss') { af = clamp(edge / .022, 0, 1); amp = C[s.p][6]; }
    else if (kind === 'buzz') { af = .7 * clamp(edge / .015, .2, 1); av = .36; amp = C[s.p][6]; B1 = 110; }
    else if (kind === 'stop') {
      amp = C[s.p][6];
      if (!s.part) { if (!VOICELESS.has(s.p) && (pr && pr.p !== '_')) { av = .16 * (1 - u * .5); F = [180, F[1], F[2]]; } }
      else { const ms = (t - s.t) * 1000, tau = s.p === 'CH' ? 45 : s.p === 'JH' ? 28 : 7; af = Math.exp(-ms / tau) * 1.15; if (s.puff) ah = .7 * clamp((ms - 4) / 8, 0, 1) * (1 - .5 * u); if (!VOICELESS.has(s.p)) av = .3 + .4 * u; B1 = s.puff ? 220 : 90; }
    }
    // a nasal nearby leaks into the vowel
    if (kind === 'vowel') { const l = (o, d) => { if (o && C[o.p] && C[o.p][0] === 'nose' && d < .05) FZ += (430 - 270) * (1 - d / .05) * .6; }; l(pr, t - s.t); l(nx, s.t + s.d - t);
      if (pr && pr.p === '_') av *= clamp((t - s.t) / .03, .1, 1); if (nx && nx.p === '_') { const g = clamp((s.t + s.d - t) / (v.sung ? .09 : .08), 0, 1); av *= g; ah = Math.max(ah * g, v.breath * (1 - g) * .8); } }
    while (q < fp.length - 2 && fp[q + 1][0] <= t) q++;
    const p0 = fp[q] || [0, 1], p1 = fp[q + 1] || p0; let w = p1[0] > p0[0] ? clamp((t - p0[0]) / (p1[0] - p0[0]), 0, 1) : 1; w = w * w * (3 - 2 * w);
    let f0 = v.f0 * (p0[1] + (p1[1] - p0[1]) * w); wob = Math.sin(t * 8.1) * .004 + Math.sin(t * 20.3 + 1) * .003;
    if (v.sung) f0 *= 1 + (v.vib == null ? .011 : v.vib) * Math.sin(2 * Math.PI * 5.2 * t + (v.f0 % 7)) * clamp((t - s.t) / .3, 0, 1); else f0 *= 1 + wob;
    set(f, K.f0, f0); set(f, K.av, av); set(f, K.ah, ah); set(f, K.af, af);
    set(f, K.F1, F[0] * (1 + (sc - 1) * .7)); set(f, K.F2, F[1] * sc); set(f, K.F3, F[2] * sc); set(f, K.F4, 3450 * Math.pow(sc, .7)); set(f, K.B1, B1 + v.breath * 40); set(f, K.B2, B2 + v.breath * 30); set(f, K.B3, B3); set(f, K.FZ, FZ);
    if (amp) for (let j = 0; j < 6; j++) set(f, K.A2 + j, db(amp[j])); else for (let j = 0; j < 6; j++) set(f, K.A2 + j, f ? T[(f - 1) * K.n + K.A2 + j] : 0);
  }
  // amplitude controls move smoothly, except where a burst should be sudden
  for (const k of [K.av, K.ah]) for (let pass = 0; pass < 2; pass++) for (let f = 1; f < n; f++) { const i = f * K.n + k; T[i] = T[i - K.n] + (T[i] - T[i - K.n]) * (T[i] < T[i - K.n] ? .62 : .55); }
  return { T, n };
}

// ---------- the synthesiser ----------
function render(pl) {
  const { T, n } = tracks(pl), N = K.n, len = Math.floor(pl.dur * SR), out = new Float32Array(len), v = pl.voice, pi = Math.PI;
  const mk = () => ({ a: 0, b: 0, c: 0, x: 0, y: 0 }), R = [mk(), mk(), mk(), mk(), mk()], NP = mk(), NZ = mk(), PA = [mk(), mk(), mk(), mk(), mk()];
  const reso = (r, f, bw) => { const e = Math.exp(-pi * bw / SR); r.c = -e * e; r.b = 2 * e * Math.cos(2 * pi * f / SR); r.a = 1 - r.b - r.c; };
  const anti = (r, f, bw) => { reso(r, f, bw); const a = 1 / r.a; r.c *= -a; r.b *= -a; r.a = a; };
  reso(NP, 270, 100); reso(R[4], Math.min(7000, 4300 * Math.pow(1 / v.size, .6)), 300);
  let seed = 12345 + Math.floor(v.f0 * 97); const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2147483648; };
  let phase = 0, jit = 0, shim = 1, tilt = 0, dc = 0, old = 0, lastn = 0, av = 0, ah = 0, af = 0; const oq = clamp(.52 + v.breath * .5, .4, .85), tl = Math.exp(-2 * pi * (v.bright || 2600) / SR);
  for (let f = 0; f < n - 1; f++) {
    const o = f * N, o2 = o + N;
    reso(R[0], T[o + K.F1], T[o + K.B1]); reso(R[1], T[o + K.F2], T[o + K.B2]); reso(R[2], T[o + K.F3], T[o + K.B3]); reso(R[3], T[o + K.F4], 250); anti(NZ, T[o + K.FZ], 100);
    reso(PA[0], Math.min(T[o + K.F2], 3000), 110); reso(PA[1], T[o + K.F3], 170); reso(PA[2], T[o + K.F4], 260); reso(PA[3], 4400, 450); reso(PA[4], 5400, 900);
    const g = [T[o + K.A2], T[o + K.A3], T[o + K.A4], T[o + K.A5], T[o + K.A6], T[o + K.AB]];
    for (let i = 0; i < FR; i++) {
      const j = f * FR + i; if (j >= len) break; const w = i / FR;
      av = T[o + K.av] + (T[o2 + K.av] - T[o + K.av]) * w; ah = T[o + K.ah] + (T[o2 + K.ah] - T[o + K.ah]) * w; af = T[o + K.af] + (T[o2 + K.af] - T[o + K.af]) * (T[o2 + K.af] > T[o + K.af] * 1.8 ? 0 : w);
      const f0 = T[o] + (T[o2] - T[o]) * w; phase += f0 * (1 + jit) / SR;
      if (phase >= 1) { phase -= 1; jit = rnd() * (.006 + v.creak * .05); shim = 1 + rnd() * (.03 + v.creak * .3); }
      const x = phase / oq; let u = 0; if (x < 1) u = 2 * x - 3 * x * x; // how fast the airflow through the folds changes
      tilt = u * (1 - tl) + tilt * tl; const nz = rnd(); const breath = nz * (x < 1 ? 1 : .55);
      let y = tilt * av * shim * 1.0 + breath * ah * .16; const ns = nz - .0 * lastn; lastn = nz;
      let q = NZ.a * y + NZ.b * NZ.x + NZ.c * NZ.y; NZ.y = NZ.x; NZ.x = y; y = q;
      q = NP.a * y + NP.b * NP.x + NP.c * NP.y; NP.y = NP.x; NP.x = q; y = q;
      for (let r = 4; r >= 0; r--) { const e = R[r]; q = e.a * y + e.b * e.x + e.c * e.y; e.y = e.x; e.x = q; y = q; }
      let h = 0; if (af > 1e-3) { const s = ns * af * (av > .1 && x >= 1 ? .5 : 1); for (let r = 0; r < 5; r++) { const e = PA[r]; q = e.a * s * PG[r] + e.b * e.x + e.c * e.y; e.y = e.x; e.x = q; h += q * g[r]; } h += s * g[5] * .11; } else for (const e of PA) { e.x *= .9; e.y *= .9; }
      y = y + h * .55; dc += (y - dc) * .012; out[j] = y - dc;
    }
  }
  let e = 0, c = 0; for (let i = 0; i < len; i++) if (Math.abs(out[i]) > .02) { e += out[i] * out[i]; c++; }
  const k = .16 / Math.sqrt(e / (c || 1) || 1); for (let i = 0; i < len; i++) { const s = out[i] * k * (v.gain || 1); out[i] = s / Math.sqrt(1 + s * s * .8); }
  return out;
}
const PG = [.25, .35, .5, .8, .75]; // evens out how loud each side-by-side resonance is

const api = { SR, V, C, plan, planSong, render, tracks, orrimanWord, setDictionary: d => { DICT = d; }, dictionary: () => DICT, VOICE };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OSpeech = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
