// node tools/build-words.js <path to wordlist-english package>  > words.js
// Builds the two word lists from SCOWL (via the wordlist-english npm package, v1.2.1).
//   ALL:    every lowercase a-z word of 3-8 letters at SCOWL sizes 10-50 (English + US + UK spellings)
//   COMMON: the 3-6 letter words at sizes 10-20, used to build puzzles so solutions are familiar
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
const read = (k, t) => JSON.parse(fs.readFileSync(path.join(dir, `${k}-words-${t}.json`), 'utf8'));
// Never shown in a generated puzzle and not accepted either: slurs and words people would rather not see.
const block = new Set(('fag fags faggot nigger niggers nigga dyke dykes kike kikes spic spics chink chinks wop wops gook gooks ' +
  'coon coons retard retards tranny slut sluts whore whores cunt cunts twat twats rape raped rapes rapist cock cocks dick dicks ' +
  'penis vagina tits titty boob boobs fuck fucks shit shits piss pissed bitch bastard wank wanker porn porno anal anus semen ' +
  'nazi nazis homo homos lesbo queer pervert crap arse arses ass asses hell damn sex sexy horny dildo cum jizz pubic poop turd').split(' '));
const all = new Set(), common = new Set();
for (const t of [10, 20, 35, 40, 50]) for (const k of ['english', 'american', 'british']) for (const w of read(k, t)) {
  if (!/^[a-z]{3,8}$/.test(w) || block.has(w)) continue;
  all.add(w);
  if (t <= 20 && w.length <= 6) common.add(w);
}
const s = a => [...a].sort().join(' ');
process.stdout.write(`// Word lists from SCOWL (wordlist.aspell.net) by Kevin Atkinson et al., via the wordlist-english npm package.\n` +
  `// See SCOWL-COPYRIGHT.txt. Built by tools/build-words.js. ${all.size} words, ${common.size} of them common.\n` +
  `var CAIRN_ALL=${JSON.stringify(s(all))};\nvar CAIRN_COMMON=${JSON.stringify(s(common))};\n` +
  `if(typeof module!=='undefined')module.exports={CAIRN_ALL,CAIRN_COMMON};\n`);
