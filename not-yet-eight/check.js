// node not-yet-eight/check.js   Plays the game without a screen. SPOILERS: this file is the walkthrough.
'use strict';
const S=require('./story.js');const assert=require('assert');
let seen=new Set();
function run(g,lines){ // do what the page does with a list of lines, minus the talking
 const q=lines.slice();let end=false;
 while(q.length){const l=q.shift();
  assert(l.t||l.go||l.ask||l.end,'empty line '+JSON.stringify(l));
  if(l.t){assert(!/undefined|null|NaN|\[object/.test(l.t),l.t);seen.add(l.t)}
  if(l.do)l.do(g);if(l.go){g.scene=l.go[0];g.x=l.go[1]}
  if(l.end)end=true;if(l.ask&&l.pick!==undefined)q.unshift(...l.ask[l.pick][1](g));}
 return end}
// Walk to a spot, stopping at whatever is in the way. Returns the spot or null.
function reach(g,id){const s=S.spots(g).find(s=>s.id===id);if(!s)return null;
 for(const w of S.walls(g))if((g.x-w.x)*(s.x-w.x)<0&&Math.abs(s.x-w.x)>75)return null;
 g.x=s.x;for(const w of S.walls(g))if(s.id===w.from)g.x=w.x-20*Math.sign(1);
 return s}
const act=(g,id)=>{const s=reach(g,id);assert(s,'cannot reach '+id+' in '+g.scene);run(g,s.act(g))};
const sw=(g,id)=>{const s=reach(g,id);assert(s&&s.thing,'cannot reach '+id+' in '+g.scene);run(g,S.swap(g,s.thing))};
const goal=(g,p)=>assert.equal(g.f.phase,p);

{ // the dog and the stair really are in the way
 const g=S.newGame();assert(!reach(g,'bakery'));sw(g,'dog');assert(reach(g,'bakery'));
 assert(!reach(g,'school'));act(g,'house');act(g,'stair');assert.equal(g.scene,'house');
}
function solve(g,o={}){
 sw(g,'dog');                                   // shell BARK, dog SEA
 act(g,'house');sw(g,'clock');sw(g,'stair');    // shell CREAK, stair TICK
 act(g,'stair');assert.equal(g.scene,'attic');act(g,'nele');act(g,'nele');act(g,'out');act(g,'out');
 sw(g,'cock');sw(g,'vane');assert(g.f.dawn);    // shell SQUEAK
 sw(g,'gull');                                  // gull SQUEAK, shell SCREECH
 act(g,'bakery');sw(g,'kettle');act(g,'out');   // shell KETTLE
 sw(g,'mast');assert(g.f.tea);                  // mast KETTLE, shell TINK, Osk away
 assert(!S.quiet(g));sw(g,'pump');sw(g,'mast'); // mast A
 assert(S.quiet(g));act(g,'fog');sw(g,'fog');assert.equal(g.shell,'WHISTLE');
 act(g,'knocker');goal(g,'eve');assert(!g.f.open);sw(g,'knocker');act(g,'knocker');assert.equal(g.scene,'tower');
 sw(g,'cup');assert.equal(g.shell,'BELL');
 if(o.seaFirst){act(g,'bell');act(g,'out');sw(g,'dog');sw(g,'sea');act(g,'tower')}
 if(g.shell!=='BELL'){act(g,'out');sw(g,'dog');act(g,'tower')}
 sw(g,'bell');assert.equal(g.holds.bell,'BELL');act(g,'bell');
}
{const g=S.newGame();solve(g);goal(g,'seven');
 act(g,'out');act(g,'nele');sw(g,'dog');act(g,'nele');sw(g,'sea');goal(g,'night');
 // tidy up: put every sound back, following whatever is in the shell
 let n=0;while(S.home(g)<S.TOTAL&&n++<60){
  const t=Object.keys(S.THINGS).find(k=>g.shell?S.THINGS[k].own===g.shell:g.holds[k]&&S.THINGS[k].own!==g.holds[k]);
  const where={cat:'bakery',kettle:'bakery',box:'inn',clock:'house',stair:'house',piano:'school'}[t]||'quay';
  if(where!==g.scene){if(g.scene!=='quay')act(g,'out');if(where!=='quay')act(g,where)}
  sw(g,t)}
 console.log('all home:',S.home(g),'of',S.TOTAL,'after',g.swaps,'swaps; shell',g.shell);
 assert.equal(S.home(g),S.TOTAL);assert.equal(g.shell,null);console.log(S.epilogue(g).slice(-2));}
{const g=S.newGame();solve(g,{seaFirst:1});goal(g,'night');console.log('sea first: straight to eight')}

// Monkeys: press things at random for a long time. Nothing may throw, no sound may be lost or doubled,
// and from wherever the monkey ends up a patient player must still be able to finish.
function rnd(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function finish(g){ // generic player: fetch sound s and put it in thing t
 const where=t=>({cat:'bakery',kettle:'bakery',box:'inn',clock:'house',stair:'house',piano:'school',bell:'tower'}[t]||(t==='cup'&&g.f.phase!=='night'?'tower':'quay'));
 const goto=sc=>{if(g.scene===sc)return;if(g.scene==='attic')act(g,'out');if(g.scene===sc)return;if(g.scene!=='quay')act(g,'out');if(sc!=='quay'){act(g,sc)}};
 const at=t=>{goto(where(t))};
 // Never hand the bark back to the dog: it would shut the quay again. Leave it in the pump or the cock first.
 const holder=s=>Object.keys(g.holds).find(k=>g.holds[k]===s);
 const get=s=>{for(let i=0;i<9&&g.shell!==s;i++){const h=holder(s);if(h==='dog'&&g.shell==='BARK'){at('pump');sw(g,'pump')}else{at(h);sw(g,h)}}assert.equal(g.shell,s)};
 const put=(s,t)=>{for(let i=0;i<9&&g.holds[t]!==s;i++){get(s);at(t);if(g.shell===s)sw(g,t)}assert.equal(g.holds[t],s)};
 if(g.holds.dog==='BARK'&&g.f.phase!=='night'){at('dog');sw(g,'dog');at('pump');sw(g,'pump')}
 if(g.f.phase==='eve'){
  if(!g.f.dawn)put('CROW','vane');
  if(!g.f.open){
   if(g.holds.knocker!=='WHISTLE'){
    if(g.holds.fog==='WHISTLE'){
     const soft=['PURR','TICK','CREAK','DRIP','SQUEAK','A'];
     for(let i=0;i<9&&!S.quiet(g);i++){const t=S.drowning(g)[0];
      const s=soft.find(s=>!['ferry','gull','mast','sea'].some(k=>g.holds[k]===s));put(s,t)}
     assert(S.quiet(g));at('fog');sw(g,'fog')}
    put('WHISTLE','knocker')}
   act(g,'knocker')}
  put('BELL','bell');goto('tower');act(g,'bell')}
 if(g.f.phase==='seven')put('SEA','sea');
 goal(g,'night')}
let nights=0;
for(let m=0;m<3000;m++){const r=rnd(m*7919+1),g=S.newGame();const steps=r()*400|0;
 for(let i=0;i<steps;i++){const sp=S.spots(g),s=sp[r()*sp.length|0];if(!reach(g,s.id))continue;
  if(s.thing&&r()<.55)run(g,S.swap(g,s.thing));else run(g,s.act(g));
  S.hint(g);S.ear(g);
  const all=Object.values(g.holds).concat(g.shell).filter(Boolean).sort().join();
  assert.equal(all,Object.keys(S.SOUNDS).sort().join())}
 if(g.f.phase==='night')nights++;
 finish(g);S.epilogue(g).forEach(t=>assert(!/undefined|null/.test(t)))}
console.log('3000 monkeys: '+nights+' got all the way by themselves, the rest could still be finished');
console.log(seen.size+' different lines were spoken');
