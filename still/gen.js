// node gen.js > levels.js  : picks 12 levels of rising difficulty.
const M = require('./mobile.js');
const specs = [
  { slots: 3, maxDepth: 0, maxHooks: 3, pick: 'low' },
  { slots: 4, maxDepth: 0, maxHooks: 4, pick: 'mid' },
  { slots: 4, maxDepth: 1, maxHooks: 3, pick: 'mid' },
  { slots: 5, maxDepth: 1, maxHooks: 3, pick: 'mid' },
  { slots: 5, maxDepth: 2, maxHooks: 3, pick: 'high' },
  { slots: 6, maxDepth: 2, maxHooks: 3, pick: 'mid' },
  { slots: 6, maxDepth: 1, maxHooks: 4, pick: 'high' },
  { slots: 6, maxDepth: 2, maxHooks: 3, spare: 1, pick: 'high' },
  { slots: 7, maxDepth: 2, maxHooks: 3, pick: 'high' },
  { slots: 7, maxDepth: 3, maxHooks: 4, spare: 1, pick: 'high' },
  { slots: 8, maxDepth: 3, maxHooks: 3, pick: 'high' },
  { slots: 8, maxDepth: 3, maxHooks: 4, spare: 1, pick: 'high' },
];
const N = +process.argv[2] || 24;
const levels = [], log = [];
specs.forEach((sp, li) => {
  const cands = [];
  for (let s = 1; cands.length < N && s < N * 40; s++) {
    const p = M.generate(1000 * (li + 1) + s, sp);
    if (p && p.givens === 0 && (sp.maxDepth === 0 || M.index(p.tree).beams.length > 1)) cands.push({ seed: 1000 * (li + 1) + s, ...p });
  }
  cands.sort((a, b) => a.nodes - b.nodes);
  const c = sp.pick === 'low' ? cands[0] : sp.pick === 'mid' ? cands[cands.length >> 1] : cands[cands.length - 1];
  levels.push({ m: M.pack(c.tree), tray: c.tray, answer: c.answer });
  log.push(`${li + 1}: ${sp.slots} stones${sp.spare ? ' +1 spare' : ''}, beams ${M.index(c.tree).beams.length}, nodes ${c.nodes} (of ${cands.length}: ${cands[0].nodes}..${cands[cands.length - 1].nodes})`);
});
console.log('// made by gen.js; each level has exactly one answer (checked by mobile.js solve)\n// ' + log.join('\n// ') + '\nvar LEVELS = ' + JSON.stringify(levels) + ';\nif (typeof module !== "undefined") module.exports = LEVELS;');
