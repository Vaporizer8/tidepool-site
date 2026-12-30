// Makes english.js: how to say every English word the Overseas Service can use, from the CMU Pronouncing Dictionary.
// Usage: node tools/words.js cmu.json     (cmu.json: {"word": "W ER1 D", ...})
const fs = require('fs'), path = require('path'), cmu = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const S = require('../speech.js'), A = require('../stations.js'), O = require('../country.js'), W = require('../words.js');
const EXTRA = { tenses: 'T EH1 N S AH0 Z', foghorn: 'F AA1 G HH AO2 R N', leeuwarden: 'L EY1 W AA2 R D AH0 N', tromso: 'T R AO1 M S OW0', kilohertz: 'K IH1 L AH0 HH ER2 T S', noba: 'N OW1 B AH0', orrima: 'AO1 R IH0 M AH0', orriman: 'AO1 R IH0 M AH0 N', orrimans: 'AO1 R IH0 M AH0 N Z', fog: 'F AA1 G' };
const SAY = { a: 'AH0', the: 'DH AH0', to: 'T UW0', of: 'AH1 V', and: 'AH0 N D', can: 'K AE1 N', for: 'F AO1 R', read: 'R EH1 D', wind: 'W IH1 N D', live: 'L IH1 V', our: 'AW1 ER0', island: 'AY1 L AH0 N D' };
const seen = new Set(), missing = new Set(); const add = t => t.toLowerCase().replace(/’/g, "'").split(/[^a-z']+/).forEach(w => { if (w) seen.add(w); });
for (let i = 0; i < 101; i++) add(W.enNum(i)); for (const d of O.DIRS) add(d[1]);
add('minus degrees getting warmer colder staying there and fog storm rain later clearing dry snow is not sailing the ferry to still on up down steady at the crowns calm fishing good strong rest harbour');
for (let d = 0; d < 400; d += 3) for (let h = 0; h < 24; h += 5.5) { const ms = Date.UTC(2026, 11, 30) + (d * 24 + h) * 36e5; for (const p of A.programme('abroad', ms).parts) if (p.kind === 'say' && p.voice.lang === 'en') add(p.say); }
const X = require('../scripts.js'); for (const a of [X.LESSONS, X.LETTERS, X.WALKS, X.CAL]) add(JSON.stringify(a)); X.NEWS.forEach(n => n.forEach(x => add(x[1])));
const out = {}; for (const w of [...seen].sort()) { const e = EXTRA[w] || SAY[w] || cmu[w]; if (e) out[w] = e; else missing.add(w); }
fs.writeFileSync(path.join(__dirname, '../english.js'), `// How to say the English words the Overseas Service uses. From the CMU Pronouncing Dictionary,\n// Copyright (C) 1993-2015 Carnegie Mellon University (BSD licence, see CMUDICT-LICENSE.txt). Made by tools/words.js.\n(function(r){const d=${JSON.stringify(out)};if(typeof module!=='undefined'&&module.exports)module.exports=d;else r.OEnglish=d;})(typeof globalThis!=='undefined'?globalThis:this);\n`);
console.log(Object.keys(out).length, 'words. Said with an island accent:', [...missing].join(' '));
