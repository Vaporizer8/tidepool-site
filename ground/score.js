// Ground: a passacaglia in D minor. The score, written by hand, and the code that unrolls it.
// Notes are "pitch:beats" (beats in 3/4, a quarter note = 1), "r" is a rest, "|" a barline.
// Works in the browser (window.GROUND) and in Node (module.exports) so check.js can read it.
(function (root) {
  'use strict';

  // The ground itself: eight bars that never change.
  const GROUND = 'D3:3 | C3:3 | Bb2:3 | G2:3 | Eb3:3 | F3:3 | Bb2:2 G2:1 | A2:3';

  // The harmony over it, one or two chords a bar.
  const CHORDS = [
    [['Dm', 3]], [['C', 3]], [['Bbmaj7', 3]], [['Gm7', 3]],
    [['Eb', 3]], [['F', 3]], [['Bb', 2], ['Gm6', 1]], [['Asus4', 2], ['A', 1]]
  ];
  const PCS = {
    Dm: [2, 5, 9], C: [0, 4, 7], Bbmaj7: [10, 2, 5, 9], Gm7: [7, 10, 2, 5], Eb: [3, 7, 10],
    F: [5, 9, 0], Bb: [10, 2, 5], Gm6: [7, 10, 2, 4], Asus4: [9, 2, 4], A: [9, 1, 4], D: [2, 6, 9]
  };

  // The tune. Bar 8 is the oldest move there is: a suspended D that falls to C sharp.
  const THEME = 'F4:1 A4:1 D5:1 | E5:2 D5:1 | D5:1.5 C5:.5 Bb4:1 | Bb4:2 A4:.5 G4:.5 | ' +
                'G4:2 Bb4:1 | A4:1 C5:1 F5:1 | F5:1 D5:1 E5:1 | D5:2 C#5:1';
  // A second line that mostly moves against it.
  const COUNTER = 'D4:1 C4:.5 Bb3:.5 A3:1 | C4:1 E4:1 G4:.5 F4:.5 | F4:1 D4:1 F4:1 | Bb3:1 D4:1 F4:1 | ' +
                  'Eb4:1 D4:.5 C4:.5 G3:1 | A3:1 F4:1 A4:1 | Bb4:1 F4:1 G4:1 | E4:1 G4:1 E4:1';
  // Harp: the chords spelled out, up and back down, in eighths.
  const HARP = 'A3:.5 D4:.5 F4:.5 A4:.5 F4:.5 D4:.5 | G3:.5 C4:.5 E4:.5 G4:.5 E4:.5 C4:.5 | ' +
               'Bb3:.5 D4:.5 F4:.5 A4:.5 F4:.5 D4:.5 | Bb3:.5 D4:.5 F4:.5 G4:.5 F4:.5 D4:.5 | ' +
               'Bb3:.5 Eb4:.5 G4:.5 Bb4:.5 G4:.5 Eb4:.5 | C4:.5 F4:.5 A4:.5 C5:.5 A4:.5 F4:.5 | ' +
               'Bb3:.5 D4:.5 F4:.5 Bb4:.5 G4:.5 E4:.5 | A3:.5 D4:.5 E4:.5 A4:.5 E4:.5 C#4:.5';
  // Same harp, only on the beat, for quieter turns.
  const HARP_THIN = 'A3:1 F4:1 A4:1 | G3:1 E4:1 G4:1 | Bb3:1 F4:1 A4:1 | Bb3:1 F4:1 G4:1 | ' +
                    'Bb3:1 G4:1 Bb4:1 | C4:1 A4:1 C5:1 | Bb3:1 F4:1 E4:1 | A3:1 E4:1 C#4:1';
  // A long, high line for the turn where the tune goes down to the cello.
  const DESCANT = 'F5:3 | G5:3 | A5:3 | Bb5:3 | G5:3 | A5:3 | D6:2 Bb5:1 | A5:3';
  // The bass holds D while the ground plays on top, until the last bar.
  const PEDAL = 'D2:3 | D2:3 | D2:3 | D2:3 | D2:3 | D2:3 | D2:3 | A1:3';
  // The tune remembered loudly: an octave up, with the gaps filled in.
  const CLIMAX = 'F5:.5 E5:.5 F5:.5 A5:.5 D6:1 | E6:1.5 D6:.5 C6:.5 D6:.5 | D6:1 C6:.5 Bb5:.5 A5:.5 Bb5:.5 | ' +
                 'Bb5:1 A5:.5 G5:.5 F5:.5 G5:.5 | G5:1 Bb5:1 Eb6:1 | C6:1 A5:.5 C6:.5 F6:1 | F6:1 D6:1 E6:1 | D6:2 C#6:1';
  // Fragments: the flute plays half the bars, the clarinet answers in the gaps an octave down.
  const FRAGMENT = 'r:1 A4:1 D5:1 | E5:3 | r:3 | Bb4:2 A4:1 | r:3 | A4:1 C5:1 F5:1 | r:3 | D5:2 C#5:1';
  const ANSWER   = 'r:3 | r:3 | D4:1.5 C4:.5 Bb3:1 | r:3 | G3:2 Bb3:1 | r:3 | F4:1 D4:1 E4:1 | r:3';

  // Each turn: a name, why it's there, and who plays what. [instrument, notes, gain, transpose]
  const TURNS = [
    { name: 'The ground', why: 'Eight bars of bass, plucked, on their own. It starts like the old lament bass (D, C, B flat, stepping down to A) and then refuses: it drops to G instead, and jumps up to E flat.',
      parts: [['pizz', GROUND, 0.9]] },
    { name: 'Harmony', why: 'The chords the ground implies, held by soft strings. The E flat chord in bar 5 is the one foreign colour, a Neapolitan, a half step above the home note.',
      parts: [['pizz', GROUND, 0.85], ['pad', 'chords', 0.5]] },
    { name: 'A tune', why: 'The flute. The tune rises in bar 1 and spends the rest falling back; bar 8 holds a D over an A chord and lets it sink to C sharp, which pulls you into the next turn.',
      parts: [['bass', GROUND, 0.7], ['pad', 'chords', 0.42], ['flute', THEME, 0.55]] },
    { name: 'Two lines', why: 'A clarinet joins, moving mostly against the flute: when the tune climbs, it falls. The check script found no parallel fifths or octaves between them.',
      parts: [['bass', GROUND, 0.7], ['pad', 'chords', 0.36], ['flute', THEME, 0.52], ['clarinet', COUNTER, 0.45]] },
    { name: 'The floor', why: 'The tune stops and the harp spells out every chord, so you hear what the tune was standing on.',
      parts: [['pizz', GROUND, 0.85], ['pad', 'chords', 0.3], ['harp', HARP, 0.62]] },
    { name: 'The tune, below', why: 'The cello takes the tune an octave down, inside the harmony instead of on top of it. The flute floats a slow line above.',
      parts: [['pizz', GROUND, 0.75], ['pad', 'chords', 0.3], ['cello', THEME, 0.62, -12], ['harp', HARP_THIN, 0.45], ['flute', DESCANT, 0.42]] },
    { name: 'Floor to ceiling', why: 'The ground leaves the bass for the first time and goes to the flute, two octaves up. Underneath, the bass holds one D, so every chord in bar 5 grinds against it until the A in bar 8 lets go.',
      parts: [['bass', PEDAL, 0.7], ['pad', 'chords', 0.32], ['flute', GROUND, 0.55, 24], ['cello', COUNTER, 0.5, -12], ['harp', HARP, 0.42]] },
    { name: 'Everything', why: 'Tune, counter-line, harp an octave up, strings and bass all at once. Nothing new is added; it is just the first time it is all heard together.',
      parts: [['bass', GROUND, 0.75], ['pad', 'chords', 0.42], ['flute', THEME, 0.58], ['clarinet', COUNTER, 0.48], ['harp', HARP, 0.42, 12]] },
    { name: 'Loud', why: 'The climax. The flute plays the tune an octave up with its gaps filled in; the clarinet keeps the plain tune underneath, and the bass is doubled an octave down.',
      parts: [['bass', GROUND, 0.75], ['bass', GROUND, 0.5, -12], ['pad', 'chords', 0.62], ['flute', CLIMAX, 0.6], ['clarinet', THEME, 0.62, 0, 'doubling'], ['harp', HARP, 0.62]] },
    { name: 'Fragments', why: 'Coming apart: the flute plays only every other bar of the tune, and the clarinet answers in the gaps with the missing bars, an octave down.',
      parts: [['pizz', GROUND, 0.75], ['pad', 'chords', 0.3], ['flute', FRAGMENT, 0.55], ['clarinet', ANSWER, 0.5]] },
    { name: 'The ground, last time', why: 'Celesta plays the ground high up while the bass plucks it low: the same eight bars at both ends of the range. It slows, and ends on D major, the major third a passacaglia in minor so often finishes on.',
      parts: [['pizz', GROUND, 0.7], ['pad', 'chords', 0.24], ['celesta', GROUND, 0.5, 24, 'doubling']] },
  ];
  const CODA = { name: 'Coda', beats: 6, chords: [['D', 6]],
    parts: [['pizz', 'D2:6', 0.8], ['bass', 'D3:6', 0.35], ['pad', 'chords', 0.3], ['celesta', 'F#5:6', 0.5],
            ['harp', 'D3:.25 A3:.25 D4:.25 F#4:.25 A4:.25 D5:4.75', 0.5]] };

  const BEATS_PER_TURN = 24;
  const BPM = 72, BPM_END = 48;

  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midiOf(p) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(p);
    if (!m) throw new Error('bad pitch ' + p);
    return 12 * (+m[3] + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  // "F4:1 A4:1 | ..." -> [{midi|null, start, dur, bar}], start in beats from 0.
  function parse(str) {
    const out = []; let t = 0;
    str.split('|').forEach((bar, b) => {
      const barStart = t;
      bar.trim().split(/\s+/).filter(Boolean).forEach(tok => {
        const [p, d] = tok.split(':'); const dur = +d;
        if (!(dur > 0)) throw new Error('bad duration ' + tok);
        out.push({ midi: p === 'r' ? null : midiOf(p), start: t, dur, bar: b, pos: t - barStart });
        t += dur;
      });
      out.barLengths = (out.barLengths || []).concat([t - barStart]);
    });
    out.length_ = t;
    return out;
  }

  // Close voicings that move as little as possible from one chord to the next.
  function voiceChords(chordList, lo = 53, hi = 74) {
    let prev = [62, 65, 69];
    return chordList.map(name => {
      const pcs = PCS[name];
      const opts = pcs.map(pc => { const o = []; for (let m = lo; m <= hi; m++) if (((m % 12) + 12) % 12 === pc) o.push(m); return o; });
      let best = null, bestCost = 1e9;
      (function rec(i, acc) {
        if (i === opts.length) {
          const s = acc.slice().sort((a, b) => a - b);
          if (s[s.length - 1] - s[0] > 12) return; // keep it within an octave
          let c = 0; for (const n of s) c += Math.min(...prev.map(p => Math.abs(p - n)));
          for (const p of prev) c += Math.min(...s.map(n => Math.abs(p - n)));
          if (c < bestCost) { bestCost = c; best = s; }
          return;
        }
        for (const m of opts[i]) rec(i + 1, acc.concat(m));
      })(0, []);
      prev = best; return best;
    });
  }

  // Unroll the whole piece into note events {inst, midi, beat, dur, gain, turn, ground, part}.
  function build() {
    const events = [], turnStarts = [], chordTimeline = [];
    const sections = TURNS.concat([CODA]);
    let beat0 = 0;
    const flatChords = [];
    let cb = 0;
    sections.forEach((sec, ti) => {
      const chords = sec.chords ? [sec.chords] : CHORDS;
      chords.forEach(bar => bar.forEach(([name, d]) => { flatChords.push({ name, beat: cb, dur: d, turn: ti }); cb += d; }));
    });
    const voicings = voiceChords(flatChords.map(c => c.name));
    flatChords.forEach((c, i) => { c.notes = voicings[i]; chordTimeline.push(c); });

    sections.forEach((sec, ti) => {
      const len = sec.beats || BEATS_PER_TURN;
      turnStarts.push(beat0);
      sec.parts.forEach(([inst, notes, gain, tr = 0, doubling], pi) => {
        if (notes === 'chords') {
          const mine = flatChords.filter(c => c.turn === ti);
          // hold common tones across chord changes inside a turn
          let open = {};
          mine.forEach((c, k) => {
            const next = {};
            c.notes.forEach(m => {
              if (open[m]) { open[m].dur += c.dur; next[m] = open[m]; }
              else { const e = { inst, midi: m, beat: c.beat, dur: c.dur, gain, turn: ti, part: pi }; events.push(e); next[m] = e; }
            });
            open = next;
          });
          return;
        }
        const isGround = notes === GROUND;
        parse(notes).forEach(n => {
          if (n.midi === null) return;
          events.push({ inst, midi: n.midi + tr, beat: beat0 + n.start, dur: n.dur, gain, turn: ti, part: pi, ground: isGround, doubling: !!doubling });
        });
      });
      beat0 += len;
    });
    events.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
    return { events, turnStarts, totalBeats: beat0, chords: chordTimeline, sections };
  }

  // Tempo: steady, then a ritardando over the last two bars of the last turn and the coda.
  function makeClock(totalBeats) {
    const ritStart = TURNS.length * BEATS_PER_TURN - 6;
    const bpmAt = b => b < ritStart ? BPM : Math.max(BPM_END, BPM - (BPM - BPM_END) * Math.min(1, (b - ritStart) / 9));
    const step = 1 / 16, table = [0];
    for (let b = 0; b < totalBeats + 8; b += step) table.push(table[table.length - 1] + step * 60 / bpmAt(b + step / 2));
    const secAt = b => { const i = Math.max(0, Math.min(table.length - 2, Math.floor(b / step))); return table[i] + (b - i * step) / step * (table[i + 1] - table[i]); };
    const beatAt = s => { let lo = 0, hi = table.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m] <= s) lo = m; else hi = m; } return (lo + (s - table[lo]) / (table[lo + 1] - table[lo] || 1)) * step; };
    return { secAt, beatAt, bpmAt };
  }

  const api = { GROUND, THEME, COUNTER, HARP, CLIMAX, CHORDS, PCS, TURNS, CODA, BEATS_PER_TURN, midiOf, parse, build, makeClock, voiceChords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GROUND_SCORE = api;
})(this);
