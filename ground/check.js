// node ground/check.js — reads the score the way a strict harmony teacher would.
// 1. every bar of every part adds up to 3 beats;
// 2. no parallel fifths or octaves between any two melodic lines (including the bass);
// 3. lists every note on a beat that isn't in the chord, so each one is a choice, not an accident.
'use strict';
const S = require('./score.js');
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nm = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
let problems = 0;

// 1. bar lengths
S.TURNS.forEach((t, ti) => t.parts.forEach(([inst, notes]) => {
  if (notes === 'chords') return;
  const p = S.parse(notes);
  p.barLengths.forEach((l, b) => { if (Math.abs(l - 3) > 1e-9) { problems++; console.log(`turn ${ti} ${inst}: bar ${b + 1} has ${l} beats`); } });
  if (p.barLengths.length !== 8) { problems++; console.log(`turn ${ti} ${inst}: ${p.barLengths.length} bars`); }
}));

const { events, chords } = S.build();
const chordAt = beat => chords.find(c => beat >= c.beat - 1e-9 && beat < c.beat + c.dur - 1e-9);
const melodic = e => e.inst !== 'pad' && e.inst !== 'harp';

// 2. parallels: for each turn, each pair of melodic parts, look at every moment both move together.
const turns = [...new Set(events.map(e => e.turn))];
let pairsChecked = 0;
turns.forEach(ti => {
  const parts = {};
  events.filter(e => e.turn === ti && melodic(e)).forEach(e => (parts[e.part] = parts[e.part] || []).push(e));
  const keys = Object.keys(parts);
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const A = parts[keys[i]], B = parts[keys[j]];
    if ((A[0].inst === B[0].inst && A[0].inst === 'bass') || A[0].doubling || B[0].doubling) continue; // octave doubling on purpose
    pairsChecked++;
    const at = (P, b) => P.find(e => b >= e.beat - 1e-9 && b < e.beat + e.dur - 1e-9);
    const onsets = [...new Set(A.concat(B).map(e => e.beat))].sort((a, b) => a - b);
    let prev = null;
    onsets.forEach(b => {
      const a = at(A, b), c = at(B, b);
      if (!a || !c) { prev = null; return; }
      const iv = Math.abs(a.midi - c.midi) % 12, perfect = iv === 0 || iv === 7;
      if (prev && perfect && prev.iv === iv && (a.midi !== prev.a || c.midi !== prev.c) && a.midi !== prev.a && c.midi !== prev.c) {
        problems++;
        console.log(`turn ${ti} beat ${b - ti * 24}: parallel ${iv ? 'fifths' : 'octaves'} ${a.inst} ${nm(prev.a)}→${nm(a.midi)} / ${c.inst} ${nm(prev.c)}→${nm(c.midi)}`);
      }
      prev = { iv, a: a.midi, c: c.midi };
    });
  }
});

// 3. notes on the beat outside the chord
const offBeat = {};
events.filter(e => melodic(e)).forEach(e => {
  const rel = e.beat - (e.turn) * 24;
  if (Math.abs(rel - Math.round(rel)) > 1e-9) return; // only notes that start on a beat
  const ch = chordAt(e.beat); if (!ch) return;
  if (!S.PCS[ch.name].includes(e.midi % 12)) {
    const k = `${S.TURNS[e.turn] ? S.TURNS[e.turn].name : 'Coda'}: bar ${Math.floor(rel / 3) + 1} beat ${rel % 3 + 1}, ${e.inst} ${nm(e.midi)} over ${ch.name}`;
    offBeat[k] = 1;
  }
});

console.log(`\n${events.length} notes, ${pairsChecked} pairs of lines checked for parallels.`);
console.log(`Notes on a beat outside the chord (${Object.keys(offBeat).length}):`);
Object.keys(offBeat).forEach(k => console.log('  ' + k));
console.log(problems ? `\n${problems} problem(s).` : '\nNo bar-length or parallel problems.');
process.exit(problems ? 1 : 0);
