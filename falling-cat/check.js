// node falling-cat/check.js: is the total spin really zero, and are the numbers on the page right?
const C=require('./cat.js'),{D,REST,Falling,weigh,recoil,rot,mul,app,pts,roll}=C;let bad=0;
const say=(ok,...t)=>{if(!ok)bad++;console.log(ok?'ok  ':'FAIL',...t)};
const near=(name,got,want,tol)=>say(Math.abs(got-want)<=tol,name+':',got.toFixed(1),'(page says '+want+')');
const deg=c=>Math.abs(c.turn)/D;
const loop=(F,B,s=1)=>{const P=[],c=(F-B)/2,r=(F+B)/2;for(let i=0;i<=20;i++)P.push({u:0,v:F*D*i/20});for(let i=1;i<=90;i++){const a=i/45*Math.PI;P.push({u:-s*r*Math.sin(a)*D,v:(c+r*Math.cos(a))*D})}for(let i=20;i>=0;i--)P.push({u:0,v:F*D*i/20});return P};
const run=(P,x={},step)=>{const c=new Falling();if(step)c.step=step;c.to(x);c.turn=0;for(const p of P)c.to(p);return c};

// 1. two equal cylinders that bend without twisting, against the formula worked out by hand
{const J=.25,I=1,k=60,m=[],loc=[];const a=Math.sqrt((I-J/2)),b=Math.sqrt(J); // six-point rings plus end points: J about the axis, I across it
 for(let i=0;i<k;i++){const t=i/k*2*Math.PI;loc.push([0,b*Math.cos(t),b*Math.sin(t)]);m.push(1/k)}
 for(const s of [1,-1]){loc.push([s*a,0,0]);m.push(.5)}
 const at=(g,t)=>{const o=[];for(const s of [1,-1]){const h=s*g/2,R=rot(0,-Math.sin(t)*h,Math.cos(t)*h);for(const p of loc)o.push(...app(R,p))}return Float64Array.from(o)};
 for(const g of [30,60,90]){let R=C.ID,turn=0,n=720,P=at(g*D,0);for(let i=1;i<=n;i++){const Q=at(g*D,i/n*2*Math.PI),w=recoil(P,Q,m.concat(m));turn+=w[0];P=Q}
  const d=g/2*D,want=-360*(I*Math.sin(d)**2-J*Math.cos(d)*(1-Math.cos(d)))/(I*Math.sin(d)**2+J*Math.cos(d)**2);
  say(Math.abs(turn/D-want)<.1,`two cylinders, ${g}° bend: ${(turn/D).toFixed(2)}, by hand ${want.toFixed(2)}`)}}
// 2. spin of the whole cat, measured in the room after each step, against the size of the parts that cancel
{let worst=0;const c=run([]);let P=c.P,R=c.R;const Q=[...loop(116,25).map((q,i)=>({...q,tw:.6*Math.sin(i/12),f:.5+.4*Math.sin(i/9),r:.5+.4*Math.cos(i/7)}))];
 for(const q of Q){c.step=9;c.to(q);const A=new Float64Array(P.length),B=new Float64Array(P.length);let l=[0,0,0],s=0;
  for(let i=0;i<pts.length;i++){const a=app(R,[P[3*i],P[3*i+1],P[3*i+2]]),b=app(c.R,[c.P[3*i],c.P[3*i+1],c.P[3*i+2]]),x=[0,1,2].map(j=>(a[j]+b[j])/2),d=[0,1,2].map(j=>b[j]-a[j]),v=[x[1]*d[2]-x[2]*d[1],x[2]*d[0]-x[0]*d[2],x[0]*d[1]-x[1]*d[0]];v.forEach((e,j)=>{l[j]+=pts[i][4]*e});s+=pts[i][4]*Math.hypot(...v)}
  if(s>1e-9)worst=Math.max(worst,Math.hypot(...l)/s);P=c.P;R=c.R}
 say(worst<.01,'leftover spin, at worst',(worst*100).toFixed(3)+'% of what the parts carry, in coarse steps')}
// 3. path in, path back: nothing left. Finer steps: same answer.
{const P=loop(116,25).slice(0,70),c=run([...P,...P.slice().reverse()]);say(deg(c)<1e-6,'there and back leaves',deg(c).toExponential(1)+'°');
 const a=deg(run(loop(116,25),{f:.1,r:.1})),b=deg(run(loop(116,25),{f:.1,r:.1},.004));say(Math.abs(a-b)<.1,'finer steps change it by',Math.abs(a-b).toFixed(4)+'°')}
// 4. numbers quoted on the page
near('once round, legs in',deg(run(loop(116,25),{f:.1,r:.1})),163,1);
near('once round, legs out',deg(run(loop(116,25),{f:1,r:1})),99,1);
{const t=75*D;near('leg trick',deg(run([{f:0,r:1},{tw:t},{f:1,r:0},{tw:-t},{f:0,r:1},{tw:0},{f:.5,r:.5}],{f:.5,r:.5})),58,1)}
{const c=run([]);c.to({tc:1.3});for(let i=0;i<=90;i++)c.to({tp:-i/45*Math.PI});near('tail once round',deg(c),40,1)}
{let a=0,m=0;for(let i=0;i<pts.length;i++)m+=pts[i][4];near('weight of the cat, kg',m,4,1e-6)}
console.log(bad?bad+' failed':'all good');process.exit(bad?1:0);
