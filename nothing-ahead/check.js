/* node nothing-ahead/check.js : re-measures the numbers quoted on the page. */
const T=require('./traffic.js'),K=T.KMH;
let bad=0;const ok=(name,got,test)=>{if(!test)bad++;console.log(test?'ok  ':'FAIL',name,'→',got)};
const f=(x,d=1)=>+x.toFixed(d);
function free(n,seed,secs=600){const r=new T.Ring(n,seed);let on=null,gap=9,un=0,lp=null,top=0,c=0,sl=0,m=0,low=99;
  while(r.t<secs){r.step();for(let i=0;i<n;i++)gap=Math.min(gap,r.gap(i));const mn=Math.min(...r.v);if(on===null&&mn<6/K)on=r.t;
    if(r.t>secs-200){low=Math.min(low,mn);const p=r.phase();if(lp!==null){let d=p-lp;d-=2*Math.PI*Math.round(d/2/Math.PI);un+=d}lp=p;top+=Math.max(...r.v);c++;sl+=r.slow();m+=r.mean()}}
  return{on,gap,wave:un/2/Math.PI*r.L/200*K,top:top/c*K,slow:sl/c,mean:m/c*K,low:low*K}}
const S=[1,2,3,4,5,6,7,8];
const a=S.map(s=>free(22,s));const av=k=>a.reduce((q,r)=>q+r[k],0)/a.length;
ok('22 cars start at (km/h)',f(T.wish(230/22-4)*K),1);
ok('22 cars: seconds to a jam, 8 runs',a.map(r=>r.on&&Math.round(r.on)).join(' '),a.every(r=>r.on));
ok('jam speed (km/h)',f(av('wave')),Math.abs(av('wave')+21)<2);
ok('fastest car',f(av('top')),Math.abs(av('top')-41)<1.5);
ok('average in the jam',f(av('mean')),Math.abs(av('mean')-25)<1);
ok('cars below 10 km/h',f(av('slow')),1);ok('slowest car',f(Math.min(...a.map(r=>r.low))),1);
ok('smallest gap, no collision (m)',f(Math.min(...a.map(r=>r.gap)),2),a.every(r=>r.gap>0));
for(const n of [18,19,20])ok(n+' cars: jams in 8 runs of 10 min',S.map(s=>free(n,s).on?1:0).join(''),1);
for(const n of [26,28])ok(n+' cars: smallest gap',f(Math.min(...S.map(s=>free(n,s).gap)),2),S.every(s=>free(n,s).gap>0));
function drive(n,U,seed){const r=new T.Ring(n,seed,230*n/22);while(r.t<180)r.step();r.me=0;r.hold=U/K;let k=0,calm=null,sl=0,c=0,m=0,gap=9;
  while(r.t<900){r.step();for(let i=0;i<n;i++)gap=Math.min(gap,r.gap(i));if(r.spread()<1.25&&Math.min(...r.v)>10/K&&r.t>190)k++;else k=0;if(calm===null&&k>=100)calm=r.t-180;if(r.t>500){sl+=r.slow();m+=r.mean();c++}}
  return{calm,slow:sl/c,mean:m/c*K,gap}}
for(const U of [20,24,25,26,27,28,30]){const d=S.map(s=>drive(22,U,s));ok(`you hold ${U}: seconds to calm / average / slow cars`,d.map(x=>x.calm?Math.round(x.calm):'-').join(' ')+' / '+f(d.reduce((q,x)=>q+x.mean,0)/8)+' / '+f(d.reduce((q,x)=>q+x.slow,0)/8,2),d.every(x=>x.gap>0))}
for(const n of [44,88])for(const U of [24,26]){const d=[1,2,3].map(s=>drive(n,U,s));ok(`${n} cars, you hold ${U}: slow cars later on`,d.map(x=>f(x.slow)).join(' '),1)}
for(const sp of [40,50,60,70,80,90])for(const every of [0,50,25,15,10,5]){const q=T.road({speed:sp/K,every});const e=q.V[q.V.length-1];let m=q.n-1;while(m>40&&e[m]<=q.low[m]+1/K)m--;const L=q.low.slice(1,m+1);
  ok(`motorway ${sp}, 1 in ${every||'∞'}: cars/h, first to stop, lowest, last ten`,[Math.round(q.perHour),q.low.findIndex(u=>u<.5),f(Math.min(...L)*K,0),f(Math.min(...L.slice(-10))*K,0)].join(', '),1)}
const q=T.road();const pos=k=>{let c=0,s=0;for(let i=1;i<q.n;i++){const w=(q.speed-q.V[k][i])**2;c+=w;s+=w*q.X[k][i]}return s/c};
ok('motorway jam moves (km/h)',f((pos(295)-pos(180))/115*K),1);
process.exit(bad?1:0);
