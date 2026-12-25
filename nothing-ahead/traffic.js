/* Two small models of people following the car in front. No drawing here; runs in Node too.
   Ring: the "optimal velocity, follow the leader" driver, tuned to the 2008 circuit experiment.
   Road: Treiber's intelligent driver model, for a motorway lane. Metres, seconds, metres per second. */
(function(root){
'use strict';
const KMH=3.6;

/* ---------- the circuit ---------- */
const RING={L:230,len:4,vm:11.5,d0:2.3,c:2,stop:2.8,al:.6,be:18,noise:.15};
function wish(s){ // the speed a driver wants, given the gap ahead
  if(s<=RING.stop)return 0;
  const q=Math.tanh(RING.stop/RING.d0-RING.c);
  const V=RING.vm*(Math.tanh(s/RING.d0-RING.c)-q)/(1-q);
  return V<1.8?0:V; // nobody bothers to creep at walking pace
}
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

class Ring{
  constructor(n=22,seed=1,L=RING.L){this.n=n;this.L=L;this.R=rng(seed);this.t=0;
    this.x=[];this.v=[];this.a=[];this.w=[];this.tap=[];this.odo=[];
    const v0=wish(L/n-RING.len);
    for(let i=0;i<n;i++){this.x[i]=i*L/n;this.v[i]=v0;this.a[i]=0;this.w[i]=0;this.tap[i]=0;this.odo[i]=0}
    this.me=-1;this.hold=0} // me: the car that holds a chosen speed, `hold`
  gap(i){const j=(i+1)%this.n;let s=(this.x[j]-this.x[i])%this.L;if(s<=0)s+=this.L;return s-RING.len}
  gauss(){return Math.sqrt(-2*Math.log(this.R()+1e-12))*Math.cos(2*Math.PI*this.R())}
  touch(i,secs=1.2){this.tap[i]=secs}
  step(dt=.05){const {n,v,a,w}=this;
    for(let i=0;i<n;i++){const j=(i+1)%n,s=Math.max(.3,this.gap(i)),dv=v[j]-v[i];
      w[i]+=-w[i]*dt/2+RING.noise*Math.sqrt(dt)*this.gauss();
      let f=RING.al*(wish(s)-v[i])+RING.be*dv/(s*s);
      if(i===this.me)f=Math.min(f,1.2*(this.hold-v[i]));
      else if(v[i]>.5)f+=w[i];
      if(this.tap[i]>0){f=Math.min(f,-3);this.tap[i]-=dt}
      // whatever else they do, everyone brakes in time not to hit the car ahead
      if(dv<0){const need=dv*dv/(2*Math.max(.15,s-1.6));if(need>2)f=Math.min(f,-need*1.15)}
      if(s<1.6&&dv<.3)f=Math.min(f,-6);
      a[i]=Math.max(-9,Math.min(2.5,f))}
    for(let i=0;i<n;i++){const u=Math.max(0,v[i]+a[i]*dt);const d=(u+v[i])/2*dt;v[i]=u;this.x[i]=(this.x[i]+d)%this.L;this.odo[i]+=d}
    this.t+=dt}
  spread(){const m=this.mean();return Math.sqrt(this.v.reduce((q,u)=>q+(u-m)**2,0)/this.n)}
  mean(){return this.v.reduce((q,u)=>q+u,0)/this.n}
  slow(){return this.v.filter(u=>u<10/KMH).length}
  // where the jam is: the angle of the "missing speed" round the ring
  phase(){let c=0,s=0;for(let i=0;i<this.n;i++){const q=RING.vm-this.v[i],p=this.x[i]/this.L*2*Math.PI;c+=q*Math.cos(p);s+=q*Math.sin(p)}return Math.atan2(s,c)}
}

/* ---------- the motorway ---------- */
const ROAD={v0:110/KMH,T:1.2,a:.4,b:1,s0:3,len:4.5};
const PATIENT={T:2.6,near:.9,a:1,memory:40,ease:.3,close:30};
function idmGap(v,T){return ROAD.s0+v*T}
/* A lane of cars, all at speed v. The first one shown touches the brakes; everything behind only follows.
   every: one driver in `every` is patient (0 = none). Returns positions and speeds sampled every `keep` seconds. */
function road({speed=50/KMH,drop=15/KMH,every=0,from=1900,start=8,secs=300,dt=.1,keep=1,hold=2}={}){
  const g=idmGap(speed,ROAD.T),gp=idmGap(speed,PATIENT.T);
  const kind=[],x=[],v=[];let p=from;
  for(let i=0;p>-speed*secs-100;i++){const pat=every>0&&i>0&&i%every===Math.floor(every/2);
    if(i)p-=ROAD.len+(pat?gp:g);kind.push(pat?1:0);x.push(p);v.push(speed)}
  const n=x.length,low=v.slice(),avg=v.slice(),X=[],V=[],B=[];const a=new Float64Array(n);
  x.forEach((q,i)=>x[i]=q-speed*start); // the tap happens at `from`, after `start` seconds
  const steps=Math.round(secs/dt),ks=Math.round(keep/dt);
  for(let k=0;k<=steps;k++){const t=k*dt;
    if(k%ks===0){X.push(Float32Array.from(x));V.push(Float32Array.from(v));B.push(Float32Array.from(a))}
    const down=drop/2.5;
    a[0]=t>=start&&t<start+down+hold?(v[0]>speed-drop?-2.5:0):(v[0]<speed?1:0);
    for(let i=1;i<n;i++){const P=kind[i]?PATIENT:ROAD,s=Math.max(.2,x[i-1]-x[i]-ROAD.len);
      const want=ROAD.s0+Math.max(0,v[i]*(kind[i]?P.near:P.T)+v[i]*(v[i]-v[i-1])/(2*Math.sqrt(P.a*ROAD.b)));
      a[i]=P.a*Math.min(1-(v[i]/ROAD.v0)**4,1-(want/s)**2); // the more careful of the two wishes
      if(kind[i]){ // aim for the average speed ahead, let the gap do the work, brake only if it runs out
        avg[i]+=(v[i-1]-avg[i])*dt/P.memory;
        a[i]=Math.min(a[i],P.ease*(avg[i]+(s-gp)/P.close-v[i]))}
      a[i]=Math.max(-8,a[i])}
    for(let i=0;i<n;i++){let u=Math.max(0,v[i]+a[i]*dt);if(i===0)u=Math.max(speed-drop,Math.min(speed,u));x[i]+=(u+v[i])/2*dt;v[i]=u;if(u<low[i])low[i]=u}}
  return {n,kind,low,X,V,B,keep,speed,perHour:3600*speed/((ROAD.len+g)*(1-(every?1/every:0))+(every?(ROAD.len+gp)/every:0))}
}
const api={KMH,RING,ROAD,PATIENT,wish,Ring,road};
if(typeof module!=='undefined')module.exports=api;else root.Traffic=api;
})(this);
