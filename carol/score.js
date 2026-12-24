// Old news: eight movements on "In dulci jubilo". The score, and the code that unrolls it.
// Notes are "pitch:length" with an eighth note = 1. "|" is a barline, "r" a rest, "+" a chord,
// "~" ties a note to the next one, "@.5" changes how loudly the part plays from there on.
// Works in the browser (window.CAROL) and in Node (module.exports), so check.js can read it.
(function (root) {
  'use strict';

  // The tune as it is usually sung today.
  const TUNE = 'F4:1 | F4:2 F4:1 A4:2 Bb4:1 | C5:2 D5:1 C5:2 C5:1 | F4:2 F4:1 A4:2 Bb4:1 | C5:2 D5:1 C5:3 | ' +
    'C5:2 D5:1 C5:2 Bb4:1 | A4:3 F4:2 F4:1 | G4:2 G4:1 A4:2 G4:1 | F4:2 G4:1 A4:2 A4:1 | ' +
    'C5:2 D5:1 C5:2 Bb4:1 | A4:3 F4:2 F4:1 | G4:2 G4:1 A4:2 G4:1 | F4:2 G4:1 A4:3 | ' +
    'D4:2 D4:1 E4:2 E4:1 | F4:3 C5:3 | A4:2 A4:1 G4:2 G4:1 | F4:6';
  const WORDS = 'In dul- ci ju- bi- lo _ _ nun sin- get und seid froh! _ _ Un- sers Her- zens Won- ne leit in prae- se- pi- o _ _ ' +
    'und leuch- tet als die Son- ne ma- tris in gre- mi- o. _ _ Al- pha es et O, _ Al- pha es et O.';

  // An older shape of it, from a fifteenth-century paper manuscript. No flat in the signature: the B is natural.
  const OLD = 'F4:1 | F4:2 F4:1 A4:2 B4:1 | C5:3 C5:3 | F4:2 F4:1 A4:2 B4:1 | C5:3 C5:3 | C5:2 D5:1 C5:2 B4:1 | ' +
    'A4:3 F4:2 F4:1 | G4:2 G4:1 A4:2 G4:1 | F4:3 A4:3 | C5:2 D5:1 C5:2 B4:1 | A4:3 F4:2 F4:1 | G4:2 G4:1 A4:2 G4:1 | ' +
    'F4:3 G4:3 | D4:2 C4:1 D4:2 E4:1 | F4:6';

  // ---- pitch helpers
  const LET = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  function pitch(s) { // -> {step: diatonic number, alt, midi}
    const m = /^([A-G])(##|bb|#|b)?(-?\d)$/.exec(s);
    if (!m) throw new Error('bad pitch ' + s);
    const i = LET.indexOf(m[1]), alt = { '#': 1, '##': 2, b: -1, bb: -2 }[m[2]] || 0;
    return { step: +m[3] * 7 + i, alt, midi: 12 * (+m[3] + 1) + SEMI[i] + alt };
  }
  const natural = step => 12 * (Math.floor(step / 7) + 1) + SEMI[((step % 7) + 7) % 7];
  const shift = (p, [ds, dm]) => { const step = p.step + ds, midi = p.midi + dm; return { step, midi, alt: midi - natural(step) }; };
  // one-flat scale: the pitch on a given staff step
  const inF = step => { const alt = ((step % 7) + 7) % 7 === 6 ? -1 : 0; return { step, alt, midi: natural(step) + alt }; };
  const nameOf = p => LET[((p.step % 7) + 7) % 7] + (['bb', 'b', '', '#', '##'][p.alt + 2]) + Math.floor(p.step / 7);

  function parse(str, move) {
    const bars = []; let t = 0, g = 1;
    str.split('|').forEach(bar => {
      const out = { start: t, notes: [] };
      bar.trim().split(/\s+/).filter(Boolean).forEach(tok => {
        if (tok[0] === '@') { g = +tok.slice(1); return; }
        const m = /^(.+):([\d.]+)(~)?$/.exec(tok); if (!m) throw new Error('bad token ' + tok);
        const dur = +m[2];
        const ps = m[1] === 'r' ? [] : m[1].split('+').map(pitch).map(p => move ? shift(p, move) : p);
        out.notes.push({ ps, t, dur, tie: !!m[3], g });
        t += dur;
      });
      out.len = t - out.start; bars.push(out);
    });
    return bars;
  }

  // ---- movement 7: the tune, its reflection in the A above middle C, and a middle part that is its own reflection
  const AXIS = pitch('A4').step;
  const mapNotes = (str, f) => str.replace(/[A-G]b?\d/g, s => nameOf(f(pitch(s))));
  const HIGH = mapNotes(TUNE, p => inF(p.step + 7));
  const MIRROR = mapNotes(HIGH, p => inF(2 * AXIS - p.step));
  function rocking() {
    const u = units(TUNE), home = i => !u[i] || ['F', 'A', 'C'].includes(u[i][0]);
    const bars = ['r:1'];
    for (let b = 0; b < 16; b++) {
      let s = '';
      for (const h of [0, 3]) {
        const i = 1 + b * 6 + h;
        s += home(i) ? 'F4+C5:1 A4:1 ' : 'G4+Bb4:2 ';
        s += home(i + 2) ? 'A4:1 ' : 'G4+Bb4:1 ';
      }
      bars.push(s);
    }
    bars[16] = 'F4+C5:1 A4:1 F4+C5:1 A4:3';
    return bars.join(' | ');
  }
  // the tune cut into eighths: pitch names
  function units(str) {
    const out = [];
    parse(str).forEach(b => b.notes.forEach(n => { for (let i = 0; i < n.dur; i++) out.push(n.ps[0] ? nameOf(n.ps[0]) : null); }));
    return out;
  }

  const UP4 = [3, 5], DOWN5 = [-4, -7];
  const reps = (s, n) => Array(n).fill(s).join(' | ');

  // dyn: how loud the whole band is at the start of a bar, with straight lines in between.
  // Parts: [instrument, loudness, notes, {role, lyr, move, line}]. role 'tune' prints red, 'second' blue.
  // line: a real voice, so the checker reads it for parallel fifths and octaves.
  const MOVES = [
    { id: 'alone', dyn: [[0, 0.85], [9, 1.05], [14, 0.8]], name: 'Alone', when: '15th century', key: 0, bpm: 48, rit: 6, gap: 1.2,
      why: 'One voice, and after two lines a drone. This is the older shape of the tune, from a paper manuscript of the 1400s. I read its B as a natural, not today’s B flat, so the climb to the top sounds slightly too bright.',
      staves: [
        { clef: 'g', parts: [['voice', 0.8, OLD, { role: 'tune' }]] },
        { clef: 'f', parts: [['drone', 0.3, 'r:1 | r:6 | r:6 | r:6 | r:6 | F3:6~ | F3:6~ | F3:6~ | F3:6 | ' + reps('F3+C4:6~', 5) + ' | F3+C4:6']] }] },

    { id: 'dance', dyn: [[0, 0.85], [9, 1], [15, 1.15]], name: 'By the hand', when: 'the legend, 1328', key: 0, bpm: 96, rit: 0, gap: 1.0,
      why: 'In the story, angels take the friar by the hand and pull him into a dance. A pipe, a drone and a drum. From the ninth bar a second pipe runs along underneath in bare fourths, which a harmony teacher would cross out.',
      drum: { inst: 'tabor', bars: [1, 16], pat: [[0, 1], [2, 0.45], [3, 0.75], [4, 0.35], [5, 0.5]] },
      staves: [
        { clef: 'g', parts: [
          ['pipe', 0.6, 'F4:.5 G4:.5 | F4:2 F4:1 A4:1 G4:.5 A4:.5 B4:1 | C5:2 D5:1 C5:1.5 B4:.5 A4:.5 G4:.5 | F4:1 C4:1 F4:1 A4:1 G4:.5 A4:.5 B4:1 | C5:.5 D5:.5 E5:1 D5:1 C5:3 | ' +
            'C5:1 C5:.5 D5:.5 D5:1 C5:1 B4:.5 C5:.5 B4:1 | A4:1 B4:.5 A4:.5 G4:1 F4:2 F4:1 | G4:1 F4:.5 G4:.5 G4:1 A4:1 B4:.5 A4:.5 G4:1 | F4:1 E4:1 G4:1 A4:2 A4:1 | ' +
            'C5:.5 B4:.5 C5:1 D5:1 C5:1 D5:.5 C5:.5 B4:1 | A4:1 B4:.5 A4:.5 G4:1 F4:1 C4:1 F4:1 | G4:.5 F4:.5 G4:1 G4:1 A4:.5 B4:.5 A4:1 G4:1 | F4:1 E4:1 G4:1 A4:3 | ' +
            'D4:1 D4:.5 E4:.5 D4:1 E4:1 E4:.5 F4:.5 E4:1 | F4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:3 | A4:1 B4:.5 A4:.5 A4:1 G4:1 A4:.5 G4:.5 E4:1 | F4:3 r:3', { role: 'tune' }],
          ['pipe', 0.42, 'r:1 | ' + reps('r:6', 8) + ' | G4:.5 G4:.5 G4:1 A4:1 G4:1 A4:.5 G4:.5 G4:1 | E4:1 G4:.5 E4:.5 D4:1 C4:1 C4:1 C4:1 | D4:.5 C4:.5 D4:1 D4:1 E4:.5 G4:.5 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:3 | ' +
            'A3:1 A3:.5 C4:.5 A3:1 C4:1 C4:.5 C4:.5 C4:1 | C4:1 C4:.5 D4:.5 E4:.5 G4:.5 G4:3 | E4:1 G4:.5 E4:.5 E4:1 D4:1 E4:.5 D4:.5 C4:1 | C4:3 r:3']] },
        { clef: 'f', parts: [['drone', 0.42, 'r:1 | ' + reps('F3+C4:3 F3+C4:2 F3+C4:1', 15) + ' | F3+C4:3 r:3']] }] },

    { id: 'hymn', dyn: [[0, 0.85], [9, 1], [14, 1.15], [16, 0.9]], name: 'In four parts', when: '1533', key: -1, bpm: 58, rit: 6, gap: 1.0,
      why: 'In 1533 the carol is printed in Wittenberg, in Klug’s hymnal, and becomes something a whole church sings. The tune as most people know it now, over an organ, with my own chords. The words switch between Latin and German halfway through a line.',
      staves: [
        { clef: 'g', parts: [
          ['organ', 0.62, TUNE, { role: 'tune', lyr: WORDS, line: 1 }],
          ['organ', 0.4, 'C4:1 | C4:2 D4:1 F4:2 G4:1 | F4:3 E4:2 C4:1 | C4:2 D4:1 F4:2 G4:1 | F4:2 D4:1 E4:3 | F4:2 D4:1 F4:2 C4:1 | C4:3 D4:2 C4:1 | C4:3 C4:3 | D4:2 E4:1 F4:3 | F4:3 E4:2 C4:1 | C4:3 D4:3 | E4:2 D4:1 F4:2 E4:1 | D4:3 C#4:3 | A3:2 Bb3:1 G3:2 A3:1 | A3:2 B3:1 C4:3 | C4:2 D4:1 D4:2 E4:1 | C4:6', { line: 1 }]] },
        { clef: 'f', parts: [
          ['organ', 0.4, 'A3:1 | A3:2 Bb3:1 C4:2 D4:1 | C4:2 Bb3:1 G3:3 | A3:3 C4:2 D4:1 | C4:2 B3:1 G3:3 | A3:2 Bb3:1 A3:2 G3:1 | F3:3 F3:3 | E3:2 G3:1 F3:2 G3:1 | A3:2 C4:1 C4:3 | C4:2 Bb3:1 G3:3 | A3:3 A3:2 Bb3:1 | G3:3 C4:3 | A3:2 G3:1 E3:3 | F3:3 C3:3 | D3:3 G3:3 | F3:3 G3:2 Bb3:1 | A3:6', { line: 1 }],
          ['organ', 0.5, 'F3:1 | F3:2 D3:1 C3:2 Bb2:1 | A2:2 Bb2:1 C3:2 E3:1 | F3:2 D3:1 C3:2 Bb2:1 | A2:2 G2:1 C3:3 | F3:3 A3:2 E3:1 | F3:3 D3:3 | C3:2 E3:1 F3:2 E3:1 | D3:2 C3:1 F2:2 F3:1 | A2:2 Bb2:1 C3:2 E3:1 | F3:3 D3:3 | C3:2 Bb2:1 A2:2 C3:1 | D3:2 Bb2:1 A2:3 | F3:2 Bb2:1 C3:2 A2:1 | D3:3 E3:3 | F3:2 D3:1 Bb2:2 C3:1 | F2:6', { line: 1 }]] }] },

    { id: 'canon', dyn: [[0, 0.8], [9, 1], [14, 1.15], [17, 0.7]], name: 'One bar behind', when: 'after Bach', key: -1, bpm: 56, rit: 7, gap: 1.0,
      why: 'Bach set this tune as a canon: a second voice sings the whole of it one bar late, and it has to fit. Here the follower (blue) is two octaves down, note for note. A lute fills the space between and explains the places where the two disagree.',
      staves: [
        { clef: 'g', parts: [['recorder', 0.55, HIGH.replace(/F5:6$/, 'F5:3 r:3 | r:6'), { role: 'tune', line: 1 }]] },
        { clef: 'g', parts: [['lute', 0.55, 'r:1 | A4:.5 F4:.5 C4:.5 F4:.5 A4:.5 G4:.5 F4:.5 A4:.5 C5:.5 A4:.5 D5:.5 Bb4:.5 | C5:.5 A4:.5 F4:.5 A4:.5 Bb4:.5 F4:.5 A4:.5 F4:.5 C4:.5 F4:.5 G4:.5 E4:.5 | ' +
          'A4:.5 F4:.5 C4:.5 F4:.5 D4:.5 F4:.5 C4:.5 F4:.5 A4:.5 C5:.5 Bb4:.5 G4:.5 | A4:.5 C5:.5 A4:.5 F4:.5 D4:.5 F4:.5 C4:.5 F4:.5 A4:.5 C5:.5 G4:.5 E4:.5 | ' +
          'F4:.5 A4:.5 C5:.5 A4:.5 F4:.5 Bb4:.5 A4:.5 F4:.5 C4:.5 F4:.5 E4:.5 G4:.5 | F4:.5 E4:.5 F4:.5 A4:.5 F4:.5 D4:.5 A4:.5 F4:.5 C4:.5 F4:.5 D4:.5 F4:.5 | ' +
          'E4:.5 C#4:.5 A3:.5 C#4:.5 E4:.5 G4:.5 F4:.5 A4:.5 D4:.5 F4:.5 Bb4:.5 D4:.5 | Bb4:.5 G4:.5 D4:.5 G4:.5 E4:.5 C4:.5 F4:.5 C4:.5 F4:.5 A4:.5 E4:.5 C4:.5 | ' +
          'A4:.5 C5:.5 A4:.5 F4:.5 D4:.5 Bb4:.5 C5:.5 A4:.5 F4:.5 C4:.5 D4:.5 F4:.5 | C5:.5 A4:.5 F4:.5 A4:.5 D4:.5 F4:.5 C4:.5 F4:.5 A4:.5 F4:.5 D4:.5 F4:.5 | ' +
          'C#4:.5 E4:.5 G4:.5 E4:.5 C#4:.5 E4:.5 D4:.5 F4:.5 A4:.5 F4:.5 D4:.5 Bb4:.5 | Bb4:.5 G4:.5 D4:.5 F4:.5 E4:.5 G4:.5 C#4:.5 E4:.5 A4:.5 E4:.5 C#4:.5 E4:.5 | ' +
          'A4:.5 F4:.5 D4:.5 F4:.5 Bb4:.5 G4:.5 C5:.5 A4:.5 E4:.5 A4:.5 C5:.5 E4:.5 | D4:.5 F4:.5 A4:.5 F4:.5 D4:.5 F4:.5 G4:.5 E4:.5 C4:.5 E4:.5 G4:.5 C5:.5 | ' +
          'A4:.5 C5:.5 A4:.5 F4:.5 C4:.5 F4:.5 E4:.5 G4:.5 C5:.5 G4:.5 E4:.5 Bb4:.5 | A4:.5 F4:.5 C4:.5 F4:.5 A4:.5 C5:.5 Bb4:.5 G4:.5 E4:.5 G4:.5 Bb4:.5 E4:.5 | F4:.5 A4:.5 C5:.5 A4:.5 F4:.5 C4:.5 F4:3']] },
        { clef: 'f', parts: [['reed', 0.78, 'r:1 | r:3 r:2 F3:1 | ' + mapNotes(TUNE, p => inF(p.step - 7)).replace(/^F3:1 \| /, ''), { role: 'second', line: 1 }]] }] },

    { id: 'dark', dyn: [[0, 0.75], [5, 0.95], [8, 0.8], [10, 1.2], [12, 0.85], [14, 1.1], [16, 0.55]], name: 'The same notes', when: 'midwinter', key: -1, bpm: 38, rit: 6, gap: 1.4,
      why: 'Not one note of the tune has changed, and none has moved. But the viols underneath have decided that home is D minor. The bass slides down by half steps, and in the ninth and tenth bars it holds one D under everything.',
      staves: [
        { clef: 'g', parts: [
          ['viol', 0.66, TUNE, { role: 'tune', line: 1 }],
          ['viol', 0.4, 'D4:1 | D4:3 D4:3 | A4:2 D4:1 F4:2 Eb4:1 | D4:3 C#4:2 D4:1 | F4:2 D4:1 E4:3 | F4:2 D4:1 Eb4:2 F4:1 | E4:3 D4:3 | D4:3 D4:2 C#4:1 | D4:2 C#4:1 F4:2 F#4:1 | F#4:2 G4:1 Eb4:2 D4:1 | D4:3 D4:3 | D4:2 E4:1 D4:3 | D4:2 C#4:1 A3:3 | Bb3:3 G3:2 A3:1 | D4:3 C4:3 | D4:3 D4:2 C#4:1 | D4:6', { line: 1 }]] },
        { clef: 'f', parts: [
          ['viol', 0.4, 'A3:1 | A3:3 Bb3:3 | A3:2 G3:1 A3:3 | Bb3:2 A3:1 G3:3 | A3:2 G3:1 G3:3 | A3:2 G3:1 G3:2 F3:1 | A3:3 A3:3 | Bb3:3 F3:2 E3:1 | D3:2 E3:1 F3:2 A3:1 | A3:2 Bb3:1 A3:2 G3:1 | F#3:3 Bb3:2 A3:1 | Bb3:3 F3:2 D3:1 | D3:2 E3:1 F#3:3 | D3:3 C3:2 E3:1 | D3:3 F3:3 | F3:2 A3:1 Bb3:2 A3:1 | A3:6', { line: 1 }],
          ['viol', 0.5, 'D3:1 | D3:2 C3:1 Bb2:2 G2:1 | A2:2 Bb2:1 C3:2 F#3:1 | G3:2 F3:1 E3:3 | F3:2 B2:1 C3:3 | F3:2 E3:1 Eb3:2 D3:1 | C#3:3 C3:2 B2:1 | Bb2:3 A2:3 | Bb2:2 A2:1 D3:3 | D3:6~ | D3:6 | E3:2 C#3:1 D3:2 Bb2:1 | A2:3 D3:3 | Bb2:2 G2:1 C3:2 C#3:1 | D3:3 A2:3 | Bb2:2 F2:1 G2:2 A2:1 | D3:6', { line: 1 }]] }] },

    { id: 'news', name: 'News! News!', when: '1853', key: -2, bpm: 116, rit: 0, gap: 1.2,
      why: 'Thomas Helmore, working on an English version with John Mason Neale, misread the old notation and let in two extra beats after the third line. Neale filled them with “News! News!” Here the band falls for the misprint, and then can’t stop.',
      drum: { inst: 'boom', bars: [1, 24], skip: [8, 13, 14, 23, 24], pat: [[0, 1], [2, 0.3], [3, 0.8], [5, 0.3]] },
      staves: [
        { clef: 'g', parts: [
          ['brass', 0.62, 'F4:1 | F4:2 F4:1 A4:2 Bb4:1 | C5:2 D5:1 C5:2 C5:1 | F4:1 F4:1 F4:1 A4:2 Bb4:1 | C5:1 E5:1 D5:1 C5:3 | C5:2 D5:1 C5:2 Bb4:1 | A4:3 F4:2 r:1 | @1.5 Eb5:3 E5:3 | @1 r:3 r:2 F4:1 | ' +
            'G4:2 G4:1 A4:2 G4:1 | F4:2 G4:1 A4:2 A4:1 | C5:2 D5:1 C5:2 Bb4:1 | A4:3 F4:2 r:1 | r:6 | @.7 Eb5:1 r:2 E5:2 F4:1 | @1 G4:2 G4:1 A4:2 G4:1 | F4:2 G4:1 A4:3 | @1.4 Eb5:1 r:2 E5:1 r:2 | ' +
            '@1 D4:2 D4:1 E4:2 E4:1 | F4:3 C5:3 | @1.5 Eb5:1.5 Eb5:1.5 E5:1.5 E5:1.5 | @1 A4:2 A4:1 G4:2 G4:1 | F4:3 r:3 | @.3 Eb5:1 r:2 E5:1 r:2 | @1.5 F5:1 r:2 r:3', { role: 'tune', move: UP4 }],
          ['brass', 0.42, 'r:1 | C4:2 C4:1 F4:2 E4:1 | A4:2 Bb4:1 A4:2 A4:1 | C4:1 C4:1 C4:1 F4:2 E4:1 | A4:1 C5:1 Bb4:1 G4:3 | A4:2 Bb4:1 A4:2 G4:1 | F4:3 C4:2 r:1 | @1.8 Bb4:3 Bb4:3 | @1 r:6 | ' +
            'E4:2 E4:1 F4:2 E4:1 | D4:2 E4:1 F4:2 F4:1 | A4:2 Bb4:1 A4:2 G4:1 | F4:3 C4:2 r:1 | r:6 | @.7 Bb4:1 r:2 Bb4:2 r:1 | @1 E4:2 E4:1 F4:2 E4:1 | D4:2 E4:1 F4:3 | @1.6 Bb4:1 r:2 Bb4:1 r:2 | ' +
            '@1 Bb3:2 Bb3:1 C4:2 C4:1 | C4:3 A4:3 | @1.8 Bb4:1.5 Bb4:1.5 Bb4:1.5 Bb4:1.5 | @1 F4:2 F4:1 E4:2 E4:1 | A3:3 r:3 | @.35 Bb4:1 r:2 Bb4:1 r:2 | @1.6 A4:1 r:2 r:3', { move: UP4 }]] },
        { clef: 'f', parts: [['tuba', 0.5, 'r:1 | F3:1 r:1 A3+C4:1 C3:1 r:1 G3+Bb3:1 | F3:1 r:1 Bb3+D4:1 F3:1 r:1 A3+C4:1 | F3:1 r:1 A3+C4:1 C3:1 r:1 G3+Bb3:1 | F3:1 r:1 Bb3+D4:1 C3:1 r:1 G3+C4:1 | F3:1 r:1 Bb3+D4:1 F3:1 r:1 G3+C4:1 | F3:1 r:1 A3+C4:1 F3:2 r:1 | @1.4 Eb3+G3:3 C3+G3:3 | @1 r:6 | ' +
          'C3:1 r:1 G3+Bb3:1 F3:1 r:1 G3+Bb3:1 | D3:1 r:1 G3+C4:1 F3:1 r:1 A3+C4:1 | F3:1 r:1 Bb3+D4:1 F3:1 r:1 G3+C4:1 | F3:1 r:1 A3+C4:1 F3:2 r:1 | @1.5 Eb3+G3:3 C3+E3:3 | r:6 | @1 C3:1 r:1 G3+Bb3:1 F3:1 r:1 G3+Bb3:1 | D3:1 r:1 G3+C4:1 F3:3 | @1.3 Eb3+G3:1 r:2 C3+G3:1 r:2 | ' +
          '@1 Bb2:1 r:1 F3+Bb3:1 C3:1 r:1 G3+Bb3:1 | F3:1 r:1 A3+C4:1 F3:1 r:1 A3+C4:1 | @1.4 Eb3+G3:3 C3+G3:3 | @1 C3:1 r:1 A3+C4:1 C3:1 r:1 G3+Bb3:1 | F3:3 r:3 | r:6 | @1.5 F3+C4:1 r:2 r:3', { move: DOWN5 }]] }] },

    { id: 'mirror', dyn: [[0, 0.55], [9, 0.65], [14, 0.75], [16, 0.45]], name: 'In the pond', when: 'nobody’s idea, as far as I know', key: -1, bpm: 44, rit: 8, gap: 1.6,
      why: 'The tune on a music box (red) and the same tune upside down below it (blue): wherever one goes up a step, the other goes down a step. The A they both reflect in is the one orchestras tune to. The middle part is its own reflection too, so you could turn the whole page over.',
      staves: [
        { clef: 'g', parts: [['box', 0.6, HIGH, { role: 'tune' }]] },
        { clef: 'g', parts: [['harp', 0.26, null]] },
        { clef: 'f', parts: [['box', 0.6, MIRROR, { role: 'second' }]] }] },

    { id: 'omega', dyn: [[0, 0.55], [4, 0.65], [9, 0.9], [14, 1.3], [16, 1.25], [18, 0.95], [20, 0.8]], name: 'Alpha es et O', when: '2026', key: -1, bpm: 54, rit: 14, gap: 3,
      why: '“You are Alpha and O”, the first and the last. Everything at once: the tune on top, the tune again two bars late (blue), bells, and a bass that has been waiting to walk. Then everything stops except the voice from the beginning, singing the first line with its old B natural.',
      staves: [
        { clef: 'g', parts: [['bell', 0.34, 'r:1 | C6:1 A5:1 Bb5:1 C6:1 A5:1 Bb5:1 | A5:1 C6:1 D6:1 C6:1 A5:1 F5:1 | C6:1 A5:1 Bb5:1 C6:1 A5:1 G5:1 | A5:1 C6:1 D6:1 C6:1 G5:1 E5:1 | F5:1 A5:1 F5:1 C6:1 A5:1 G5:1 | C6:1 F5:1 A5:1 C6:1 A5:1 F5:1 | ' +
          'E5:1 G5:1 Bb5:1 C6:1 A5:1 G5:1 | A5:1 C6:1 E6:1 D6:1 A5:1 C6:1 | G5:1 C6:1 Bb5:1 A5:1 F5:1 G5:1 | C6:1 F5:1 E5:1 F5:1 A5:1 C6:1 | E6:1 C6:1 Bb5:1 A5:1 F5:1 G5:1 | A5:1 C6:1 C#6:1 D6:1 A5:1 F5:1 | ' +
          'G5:1 Bb5:1 D6:1 C6:1 A5:1 G5:1 | A5:1 F5:1 G5:1 A5:1 C6:1 F6:1 | F6:1 D6:1 A5:1 G5:1 C6:1 E6:1 | F6:1 C6:1 A5:1 C6:1 A5:1 F5:1 | C6:3 G5:2 Bb5:1 | A5:6 | r:6 | r:3 F6:3']] },
        { clef: 'g', parts: [
          ['organ', 0.66, TUNE.replace(/F4:6$/, 'F4:6~ | F4:3 E4:3 | F4:3 r:3 | r:6 | r:6'), { role: 'tune', line: 1 }],
          ['organ', 0.36, 'C4:1 | C4:2 D4:1 F4:2 G4:1 | F4:3 F4:2 C4:1 | C4:2 D4:1 F4:2 G4:1 | F4:3 E4:3 | F4:3 F4:2 D4:1 | F4:3 F4:2 D4:1 | E4:2 D4:1 F4:2 D4:1 | F4:2 C#4:1 A3:2 D4:1 | E4:2 D4:1 F4:2 D4:1 | F4:2 E4:1 D4:2 C4:1 | ' +
            'E4:2 D4:1 F4:2 D4:1 | F4:2 C#4:1 A3:3 | Bb3:3 A3:2 C4:1 | A3:2 D4:1 F4:3 | F4:3 Bb3:3 | A3:3 A3:3 | C4:3 C4:2 Bb3:1 | A3:3 r:3 | r:6 | r:6', { line: 1 }],
          ['voice', 0.8, 'r:1 | ' + reps('r:6', 17) + ' | r:3 r:2 F4:1 | F4:2 F4:1 A4:2 B4:1 | C5:6', { role: 'tune', lyr: 'In dul- ci ju- bi- lo.', hideRests: 1 }]] },
        { clef: 'f', parts: [
          ['reed', 0.5, 'r:1 | r:6 | r:3 r:2 F3:1 | ' + mapNotes(TUNE, p => inF(p.step - 7)).replace(/^F3:1 \| /, '').replace(/F3:6$/, 'F3:3 r:3 | r:6 | r:6'), { role: 'second', line: 1 }],
          ['organ', 0.6, 'F2:1 | F2:6~ | F2:6~ | F2:6 | A2:2 Bb2:1 C3:3 | A2:2 Bb2:1 F2:2 G2:1 | A2:2 F2:1 A2:2 D3:1 | C3:2 Bb2:1 F2:2 G2:1 | A2:2 E3:1 D3:2 F3:1 | E3:2 Bb2:1 F2:2 G2:1 | A2:2 C#3:1 D3:2 F3:1 | C3:2 Bb2:1 F2:2 G2:1 | A2:2 E3:1 D3:3 | ' +
            'Bb2:2 G2:1 C3:3 | D3:2 Bb2:1 A2:3 | F2:3 C3:3 | A2:3 F2:3 | C3:2 F2:1 C2:3 | F2:3 r:3 | r:6 | r:6', { line: 1 }],
          ['drone', 0.3, 'r:1 | ' + reps('r:6', 17) + ' | r:3 F3+C4:3~ | F3+C4:6~ | F3+C4:6', { hideRests: 1 }]] }] }
  ];
  MOVES[6].staves[1].parts[0][2] = rocking();

  // ---- unroll: bars per part, note events with tied notes joined, seconds for every position
  function build(m) {
    const events = [], perSec = 60 / m.bpm / 3; let total = 0, bars = null, id = 0;
    const loud = t => { const d = m.dyn; if (!d) return 1; const b = Math.max(0, (t + 5) / 6); let i = 0; while (i + 2 < d.length && b >= d[i + 1][0]) i++; const [[a, x], [z, y]] = [d[i], d[i + 1]]; return x + (y - x) * Math.min(1, (b - a) / (z - a)); };
    m.staves.forEach((st, si) => st.parts.forEach((p, pi) => {
      const [inst, gain, str, o = {}] = p, bs = parse(str, o.move);
      p.bars = bs; if (!bars) bars = bs.map(b => ({ start: b.start, len: b.len }));
      total = Math.max(total, bs[bs.length - 1].start + bs[bs.length - 1].len);
      let open = {};
      bs.forEach(b => b.notes.forEach(n => {
        n.id = id++; const next = {};
        n.ps.forEach(q => {
          let e = open[q.midi];
          if (e) { e.dur += n.dur; e.ids.push(n.id); }
          else { e = { inst, midi: q.midi, t: n.t, dur: n.dur, gain: gain * n.g * loud(n.t), staff: si, part: pi, role: o.role, line: !!o.line, ids: [n.id] }; events.push(e); }
          if (n.tie) next[q.midi] = e;
        });
        open = next;
      }));
    }));
    events.sort((a, b) => a.t - b.t || a.midi - b.midi);
    // time: steady, easing to about 60% speed over the last `rit` eighths
    const step = 0.25, table = [0];
    for (let u = 0; u < total + 1; u += step) {
      const x = m.rit ? Math.max(0, Math.min(1, (u - (total - m.rit)) / m.rit)) : 0;
      table.push(table[table.length - 1] + step * perSec / (1 - 0.4 * x));
    }
    const secAt = u => { const i = Math.max(0, Math.min(table.length - 2, Math.floor(u / step))); return table[i] + (u / step - i) * (table[i + 1] - table[i]); };
    const unitAt = s => { let lo = 0, hi = table.length - 1; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (table[k] <= s) lo = k; else hi = k; } return (lo + (s - table[lo]) / (table[lo + 1] - table[lo])) * step; };
    const drums = [];
    if (m.drum) for (let b = m.drum.bars[0]; b <= m.drum.bars[1]; b++) {
      if ((m.drum.skip || []).includes(b)) continue;
      const lastBar = b === m.drum.bars[1];
      m.drum.pat.forEach(([u, g]) => { if (!lastBar || u === 0) drums.push({ inst: m.drum.inst, t: bars[b].start + u, gain: g, dur: 1, midi: 0 }); });
    }
    return { events, drums, bars, total, secAt, unitAt, secs: secAt(total) };
  }

  // ---- how well does the tune fit with itself?
  // way: 0 as it is, 1 upside down, 2 backwards. delay in eighths, step = scale steps up.
  // A moment (one eighth) agrees unless the two notes are a second, a seventh or a tritone apart.
  const TS = units(TUNE).map(n => pitch(n).step);
  function partner(way, k, i) {
    if (i < 0 || i >= TS.length) return null;
    const F = pitch('F4').step;
    const s = way === 1 ? 2 * F - TS[i] : way === 2 ? TS[TS.length - 1 - i] : TS[i];
    return inF(s + k).midi;
  }
  function fit(way, delay, k) {
    let ok = 0, n = 0; const clash = [];
    for (let i = 0; i < TS.length; i++) {
      const b = partner(way, k, i - delay); if (b === null) continue;
      const iv = Math.abs(inF(TS[i]).midi - b) % 12; n++;
      if ([1, 2, 6, 10, 11].includes(iv)) clash.push(i); else ok++;
    }
    return { ok, n, clash };
  }

  const api = { TUNE, OLD, MOVES, HIGH, MIRROR, AXIS, build, parse, pitch, nameOf, natural, inF, units, partner, fit, len: TS.length, steps: TS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CAROL = api;
})(this);
