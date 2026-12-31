// node binds/check.js : a blindfolded player opens every lock in the tin, and a table of the same locks drilled more carefully.
const {Lock,make,solve,picker,YMIN,PITCH}=require('./lock.js');
let bad=0;const ok=(v,t)=>{if(!v)bad++;console.log((v?'ok   ':'FAIL ')+t)};
const tin=[{cuts:[2.34,3.1,1.58],e:[.062,.024,.1],spool:[0,0,0]},make(1,3,0),make(31,4,0),make(8,5,0),make(5,4,1),make(42,5,2)];
tin.forEach((s,i)=>{const L=solve(s,2,200);const q=[];L.events.forEach(e=>{if(e.k==='set'){const k=q.indexOf(e.i);if(k>=0)q.splice(k,1);q.push(e.i)}});ok(L.opened,`tin ${i+1}: ${L.t.toFixed(0)} s, order ${L.order().map(x=>x+1)}, set ${q.map(x=>x+1)}`)});
{const L=new Lock(tin[3]);L.T=2;for(let i=0;i<8000;i++)L.step();ok(!L.opened&&L.pins.every(p=>!p.set),'pressure alone sets nothing')}
{const L=new Lock(tin[2]);L.T=2;const go=s=>{const e=L.t+s;while(L.t<e)L.step()};const f=L.order()[0];L.xt=f*PITCH;go(.4);L.yt=YMIN;while(L.yt<5&&!L.pins[f].set){L.yt+=.03;go(.012)}ok(L.pins[f].set,'the binding pin sets');L.yt=YMIN;go(.2);ok(L.pins[f].set&&L.pins[f].zk<-.5&&L.pins[f].zd>=0,'its driver stays up and its key pin falls');L.T=0;go(.3);ok(!L.pins[f].set,'letting go drops it')}
const g=+process.argv[2];const grades=process.argv[2]?[g]:[1,.5,.25,0];
for(const q of grades){let n=0;const ts=[],gaps=[];for(let k=1;k<=20;k++){const s=make(k,4,0),m=s.e.reduce((a,b)=>a+b)/4,o=[...s.e].sort((a,b)=>a-b);for(let i=1;i<4;i++)gaps.push((o[i]-o[i-1])*q);
  const L=solve({...s,e:s.e.map(e=>m+(e-m)*q)},2,120);n+=L.opened;ts.push(L.opened?L.t:Infinity)}ts.sort((a,b)=>a-b);console.log(`grade ${q}: mean gap ${(1000*gaps.reduce((a,b)=>a+b)/gaps.length).toFixed(0)} um, opened ${n}/20, median ${ts[9].toFixed(0)} s`)}
process.exitCode=bad?1:0;
