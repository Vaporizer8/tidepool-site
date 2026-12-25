// node stet/check.mjs : the claims the page makes about strokes, and the marking of answers.
import assert from 'node:assert';
import{strokes,cuts,index}from'./minims.js';import{SLIPS,judge}from'./desk.js';import{WORDS}from'./words.js';
for(const w of['iona','zenith','collimate']){const s=SLIPS.find(s=>s.word.toLowerCase()===w);assert.equal(strokes(s.wrote),strokes(s.read),w)}
assert.equal(strokes('minimum'),'15');
const brute=n=>n===0?1:n<0?0:brute(n-1)+2*brute(n-2)+brute(n-3);for(let n=0;n<16;n++)assert.equal(cuts(n),brute(n));
for(const s of SLIPS){assert.equal(judge(s,s.typed?'D or d':s.wrote.replace(/ſ/g,'s')),s.fate==='dele'&&!s.typed?'same':'right',s.word);assert.equal(judge(s,s.read),'same',s.word);assert.equal(judge(s,'zzz'),'new')}
const en=index(WORDS.en.split(' ')),nl=index(WORDS.nl.split(' '));
for(const[a,b]of[['unite','mute'],['superstitious','superstitions'],['inaudible','mandible'],['miniature','immature']])assert(en.same(a).includes(b),a);
for(const[a,b]of[['met','niet'],['vermeld','vernield']])assert(nl.same(a).includes(b),a);
console.log('all good');
