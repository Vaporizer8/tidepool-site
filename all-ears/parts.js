// parts.js: who sits in the circle and what each one plays. Two grooves: 16 steps (four to a beat) and 12 (three to a beat).
(function (root) {
  'use strict';
  const S = (n, o) => { const a = Array(n).fill(0); for (const k in o) a[k] = o[k]; return a; };
  // seats run clockwise from the visitor's left. `join` is the order in which they come in.
  const PLAYERS = [
    { name: 'Noor', plays: 'the shaker', voice: 'shaker', loud: 0.7, join: 1, shawl: '#e8b64c', hair: '#2a1c18', skin: '#c98d62' },
    { name: 'Bram', plays: 'the middle drum', voice: 'mid', loud: 1.1, join: 5, shawl: '#3f8f8a', hair: '#c9954a', skin: '#edc3a0' },
    { name: 'Ife', plays: 'the bell', voice: 'bell', loud: 1, join: 2, shawl: '#d4503e', hair: '#17110f', skin: '#7a4a30' },
    { name: 'Saar', plays: 'the clap', voice: 'clap', loud: 1, join: 4, shawl: '#8fb3d9', hair: '#8b4a2b', skin: '#f0cbb0' },
    { name: 'Tomás', plays: 'the big drum', voice: 'deep', loud: 1.8, join: 0, shawl: '#7b5bb0', hair: '#3a2a20', skin: '#d9a57c' },
    { name: 'Mei', plays: 'the wood block', voice: 'wood', loud: 0.9, join: 6, shawl: '#f08a5d', hair: '#120e12', skin: '#eac09a' },
    { name: 'Kofi', plays: 'the hand drum', voice: 'hand', loud: 1.2, join: 3, shawl: '#5fa35a', hair: '#1a1210', skin: '#5f3a26' },
    { name: 'Wil', plays: 'the jingles', voice: 'jingle', loud: 0.7, join: 7, shawl: '#d86fa0', hair: '#d8d4cc', skin: '#edc9b4' }
  ];
  const GROOVES = {
    four: { n: 16, perBeat: 4, parts: {
      deep: S(16, { 0: 1, 6: .75, 10: .85 }),
      shaker: Array.from({ length: 16 }, (_, i) => [.8, .3, .55, .35][i % 4]),
      bell: S(16, { 0: .9, 3: .55, 6: .7, 8: .85, 11: .55, 14: .7 }),
      hand: S(16, { 2: .5, 3: .8, 4: .95, 7: .55, 10: .5, 11: .8, 12: .95, 14: .55, 15: .6 }),
      clap: S(16, { 4: .85, 12: .9 }),
      mid: S(16, { 3: .5, 7: .75, 8: .9, 13: .6, 14: .8 }),
      wood: S(16, { 2: .7, 5: .6, 9: .7, 12: .6, 15: .5 }),
      jingle: S(16, { 2: .5, 6: .8, 10: .5, 14: .8 }) } },
    twelve: { n: 12, perBeat: 3, parts: {
      deep: S(12, { 0: 1, 5: .6, 6: .85 }),
      shaker: Array.from({ length: 12 }, (_, i) => [.8, .35, .5][i % 3]),
      bell: S(12, { 0: .9, 2: .6, 4: .7, 5: .55, 7: .7, 9: .8, 11: .6 }),
      hand: S(12, { 2: .6, 3: .95, 5: .7, 8: .6, 9: .95, 11: .7 }),
      clap: S(12, { 3: .85, 9: .9 }),
      mid: S(12, { 4: .6, 5: .8, 8: .7, 10: .6, 11: .9 }),
      wood: S(12, { 0: .7, 4: .6, 8: .6 }),
      jingle: S(12, { 1: .5, 4: .6, 7: .5, 10: .7 }) } }
  };
  const partsFor = g => PLAYERS.map(p => GROOVES[g].parts[p.voice]);
  root.Band = { PLAYERS, GROOVES, partsFor, loud: PLAYERS.map(p => p.loud) };
  if (typeof module !== 'undefined') module.exports = root.Band;
})(typeof window !== 'undefined' ? window : globalThis);
