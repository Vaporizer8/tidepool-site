/* node marbles/check.js : the marble machine against ordinary code, and the numbers on the page. */
const M=require('./engine.js'),P=require('./programs.js'),assert=require('assert');
let seed=7;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
function race(p,max,quiet){
  const c=M.computer(),r=M.reference(p);c.load(p);let marbles=0,cells=0,flips=0,out=[],tune=0;
  const log=(e,v)=>{if(e==='bell')tune|=1<<v;else if(e==='feed'){out.push(tune);tune=0}else flips++};
  while(!r.halted&&r.n<max){
    let end;for(let k=0;k<4;k++){assert.equal(c.beat,k);end=c.board.drop(c.hopper,log);marbles++;cells+=end.steps;
      assert(end.out?end.x===123:end.cup&&k===3,'lost marble '+JSON.stringify(end))}
    r.step();assert.equal(!end.out,r.halted);
    assert.equal(c.acc,r.acc);assert.equal(c.pc,r.pc);assert.equal(c.carry,r.c);assert.deepEqual(out,r.out);
    for(let w=0;w<16;w++)assert.equal(c.word(w),r.m[w]);
  }
  return {orders:r.n,halted:r.halted,marbles,cells,flips,out,mem:[...r.m]};
}
let orders=0;for(let i=0;i<3000;i++)orders+=race(Array.from({length:16},()=>rnd(256)),60).orders;
console.log(`3000 random memories, ${orders} orders: every switch agrees`);
for(const p of P){const r=race(M.assemble(p.rows.map(r=>r[0])),20000);console.log(p.id,JSON.stringify(r))}
const c=M.computer(),b=c.board,n={};const names=Object.keys(M.T);
b.t.forEach(t=>{n[names[t]]=(n[names[t]]||0)+1});console.log(n,'links',b.links.length);
// the sum strips, every pair
{const t=M.computer();for(const op of[5,6])for(let a=0;a<256;a++)for(let d=0;d<256;d+=1){
  t.load([op<<4|15]);t.setWord(15,d);for(let i=0;i<8;i++)t.board.s[t.L.acc[i]]=a>>i&1;
  for(let k=0;k<4;k++)t.board.drop(75);const r=op===5?a+d:a-d;assert.equal(t.acc,r&255);assert.equal(t.carry,+(r>255||r<0))}
 console.log('all 65,536 sums and 65,536 differences right')}
