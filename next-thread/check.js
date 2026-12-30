/* node next-thread/check.js [part] : builds webs without a screen and re-measures what the page says. */
const S=require('./spider.js');let bad=0;
const ok=(n,g,t=true)=>{if(!t)bad++;console.log(t?'ok  ':'FAIL',n,'→',g)};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,f=(x,d=1)=>+x.toFixed(d);
const tick=w=>{w.step(.4);w.shake(1/120);w.shake(1/120)};
const run=(w,until=()=>false,max=12000)=>{while(!w.done&&!w.failed&&w.t<max&&!until(w))tick(w);return w};
const make=(g,seed,o={})=>new S.Web({twigs:S.GAPS[g].twigs,seed,...o});
const part=process.argv[2],on=p=>!part||part===p;
const D=180/Math.PI,seeds=[...Array(12)].map((_,i)=>i+1);
// how many sticky threads a straight line from the hub crosses
const crossings=(w,a)=>{const q={x:w.hub.x+30*Math.cos(a),y:w.hub.y+30*Math.sin(a)};let n=0,far=0;for(const e of w.edges)if(e.on&&e.k==='sticky'){const m=S.meet(w.hub,q,e.a,e.b);if(m){n++;far=Math.max(far,m[0]*30)}}return[n,far]};
const quarter=a=>Math.floor(((a*D+45+360)%360)/90); // 0 east, 1 south, 2 west, 3 north
function table(g,o){const Q=[[],[],[],[]],L=[[],[],[],[]],N=[[],[],[],[]],mins=[],joints=[],silk=[];for(const s of seeds){const w=run(make(g,s,o));if(!w.done){bad++;console.log('not finished',g,s,w.note);continue}
  const q=[0,0,0,0];w.ring().forEach(r=>q[quarter(r.a)]++);q.forEach((n,i)=>Q[i].push(n));for(let i=0;i<4;i++)for(let k=-4;k<=4;k++){const[n,far]=crossings(w,i*Math.PI/2+k*.17);N[i].push(n);L[i].push(far*10)}mins.push(w.t/60);joints.push(w.count);silk.push(w.silk())}
  const show=X=>['N',3,'W',2,'E',0,'S',1].reduce((s,x)=>s+(typeof x==='string'?' '+x+' ':f(mean(X[x]))),'');
  ok(`${g} ${JSON.stringify(o||{})}: spokes`,show(Q));ok('   length to the outermost sticky line (mm)',show(L));ok('   sticky lines crossed',show(N));
  ok('   minutes, joints, silk (m)',[f(mean(mins)),Math.min(...mins.map(m=>f(m)))+'-'+Math.max(...mins.map(m=>f(m))),f(mean(joints),0),f(mean(silk.map(s=>s.sticky))),f(mean(silk.map(s=>s.other)))].join(' / '))}
for(const g of Object.keys(S.GAPS))if(on(g))table(g);if(on('more')){table('frame',{gravity:0});table('frame',{leg:.7});table('frame',{leg:1.5})}
// Reed 1969: destroy the newest spoke again and again while she is still making spokes
if(on('reed')){const res=[];for(const s of seeds.slice(0,6)){const w=run(make('frame',s),w=>w.stage===2&&w.ring().length>16);let done=0;for(let k=0;k<20;k++){const R=w.ring(),r=R[5%R.length],a=r.a;w.kill(r.e[0]);w.check();const t=w.t;run(w,w=>w.stage>2||w.ring().some(q=>q.id>r.id&&Math.abs(q.a-a)<.12)||w.t>t+900);if(w.stage===2)done++}run(w);res.push(done+(w.done?'':'!'))}ok('20 spokes cut one after another, replaced:',res.join(' '),res.every(r=>r==='20'))}
// Hingston 1920: cut the last sticky loop just ahead of her
if(on('hingston'))for(const memory of [0,.7,1]){const D=[],later=[];for(const s of seeds)for(const wait of [250,420]){const w=run(make('frame',s,{memory}),w=>w.stage===4&&w.count>wait);if(!w.pos)continue;
  let r=w.pos.r;const dir=w.pos.dir,hit=[];let clean=null;for(let k=0;k<9;k++){const q=w.next(r,dir).q;if(k===2)clean=[r,q,w.inner(r,q),(w.sticky.get(w.key(r,q))||[]).length];if(k>=4&&k<8){const il=w.inner(r,q);for(const e of w.sticky.get(w.key(r,q))||[])if(e.on&&e.on2[q.id]===il){w.kill(e);hit.push([r,q,il,w.sticky.get(w.key(r,q)).length])}}r=q}
  if(hit.length<4)continue;w.check();run(w,w=>w.count>wait+36*9);for(const m of[1,3,6,8]){const go=([a,b,il,n])=>{const e=w.sticky.get(w.key(a,b))[n+m-1];return e?e.on2[b.id]-il+m*w.mesh(b.a):NaN},v=(go(hit[2])-go(clean))/.27;if(isFinite(v))(later[m]=later[m]||[]).push(v)}for(const[a,b,il,n]of hit.slice(1,3)){const L=w.sticky.get(w.key(a,b));if(L.length>n)D.push((L[n].on2[b.id]-(il-w.mesh(b.a)))/w.mesh(b.a))}}
  ok(`cut a loop, memory ${memory}: how far the next one bulges into the hole (0 none, 1 all)`,f(mean(D),2)+' ± '+f(Math.sqrt(mean(D.map(d=>(d-mean(D))**2))),2)+' n='+D.length);ok('   and the 1st, 3rd, 6th, 8th loop after the cut',[1,3,6,8].map(m=>later[m]?f(mean(later[m]),2):'-').join(' '))}
// random twigs and random scissors: she must finish, start over or give up, never hang
if(on('random')){const c={done:0,failed:0,other:0};let nan=0;for(let s=0;s<60;s++){const R=(k=>()=>(k=(k*16807)%2147483647)/2147483647)(s*991+7);const twigs=[];const m=3+R()*5|0;for(let i=0;i<m;i++){let x=R()*31,y=R()*31,a=R()*6.3;const p=[[x,y]];for(let j=0;j<8;j++){a+=(R()-.5)*1.2;x+=4*Math.cos(a);y+=4*Math.sin(a);p.push([x,y])}twigs.push({w:.6,p})}
  const w=new S.Web({twigs,seed:s});while(!w.done&&!w.failed&&w.t<20000){tick(w);if(s%2&&R()<.0012){const x=R()*31,y=R()*31,a=R()*6.3;w.cut({x,y},{x:x+4*Math.cos(a),y:y+4*Math.sin(a)})}}
  nan+=w.nodes.filter(n=>!isFinite(n.x+n.y)).length;c[w.done?'done':w.failed?'failed':'other']++}ok('60 random gaps, half with random cuts',JSON.stringify(c)+' broken numbers '+nan,!nan&&!c.other)}
process.exit(bad?1:0);
