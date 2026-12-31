// A pin tumbler lock, one shear line and up to five stacks. Lengths in mm, forces in newtons, time in seconds.
// Nothing here says "pin 3 is next". Each hole is a few hundredths of a millimetre out of line (e), the plug
// leans on whichever stack stops it first, and everything a picker feels follows from that.
(function(root){
const PITCH=3.96,       // distance between pins
  TOL=.13,              // how close the joint must be to the shear line
  CATCH=.014,           // how far the plug must turn before its edge holds a pin up
  KC=250,CU=1.4,        // stiffness and drag of the plug against a pin
  MU=.5,                // friction on a pinched pin
  KP=1.5,CP=.08,        // give in the pick (and the finger), drag on it
  RIM=.9,RAMP=.5,WAIST=.28,DRIVER=5.6, // a spool: rim, slope up to the waist, depth of the waist
  OPEN=1,DT=.00025,YMIN=-.6,OVER=1.5;
const fall=d=>{d=Math.abs(d);return d<1.1?0:(d-1.1)*2.2};
const spring=h=>.35+.12*h;

class Lock{
  // spec: {cuts:[lift each pin needs], e:[misalignment], spool:[bool]}
  constructor(spec){
    this.spec=spec;this.n=spec.cuts.length;
    this.pins=spec.cuts.map((s,i)=>({s,e:spec.e[i],spool:!!spec.spool[i],x:i*PITCH,zk:-s,zd:-s,N:0,cam:0,set:false,over:false,touch:false}));
    this.u=0;this.T=0;this.x=-PITCH*.7;this.y=YMIN;this.xt=this.x;this.yt=YMIN;this.t=0;this.acc=0;
    this.load=0;this.scrape=0;this.under=-1;this.opened=false;this.fooled=false;this.events=[];
  }
  ev(k,i,v){this.events.push({k,i,v:v||0,t:this.t})}
  // how far the plug may turn before this stack stops it, given what is standing across the shear line
  lim(p){
    if(p.zd<-TOL){
      if(!p.spool)return p.e;
      const a=-p.zd,b=Math.min(a,DRIVER-a);               // distance from the nearer end of the spool
      return p.e+WAIST*Math.max(0,Math.min(1,(b-RIM)/RAMP));
    }
    return p.zk>TOL?p.e:Infinity;
  }
  slope(p){ // lifting a spool by its rim pushes the plug back
    if(!p.spool||p.zd>=-TOL)return 0;
    const a=-p.zd;return a>RIM&&a<RIM+RAMP?WAIST/RAMP:0;
  }
  step(){
    const P=this.pins;let sum=0;
    for(const p of P){p.N=Math.max(0,KC*(this.u-this.lim(p)));p.cam=p.N*this.slope(p);sum+=p.N}
    this.u=Math.max(0,this.u+(this.T-.12-sum)/CU*DT);
    // along the keyway: the hook can't slide off a pin it is holding up until you pull well past it
    let holding=null;
    for(const p of P)if(p.touch&&this.y>.35&&Math.abs(this.x-p.x)<1.2)holding=p;
    const want=holding&&Math.abs(this.xt-holding.x)<PITCH*.62?Math.max(holding.x-.9,Math.min(holding.x+.9,this.xt)):this.xt;
    this.x+=Math.max(-90*DT,Math.min(90*DT,(want-this.x)*40*DT));
    // the pick pushes up against whatever is resting on it
    const F=Math.max(-3,Math.min(9,KP*(this.yt-this.y)));
    let down=0,fr=0,wall=Infinity,any=false;
    for(const p of P){
      const f=fall(this.x-p.x),tip=this.y-f,hk=p.zk+p.s,was=p.touch;
      p.touch=tip>=hk-.002&&tip>-.01;
      if(p.touch){any=true;
        if(!was&&Math.abs(this.x-p.x)<1.6)this.ev('tap',p.x/PITCH|0,Math.min(1,F));
        if(p.zd-p.zk<.002)down+=spring(p.zd+p.s)+p.cam;else down+=.04;
        fr+=MU*p.N;
      }
      const held=this.u>p.e+CATCH&&p.zk<=TOL;
      wall=Math.min(wall,f+p.s+(held?0:OVER));
    }
    const Fn=F-down,c=any?CP:.02;
    let v=Math.abs(Fn)>fr?(Fn-Math.sign(Fn)*fr)/c:0;
    if(v<0)v=(F<0?F/.02:0)||v;                 // going down, the pick simply leaves the pin
    this.y=Math.max(YMIN,this.y+v*DT);
    const hit=this.y>=wall;if(hit){if(!this.walled&&v>1)this.ev('wall',this.near());this.y=wall}this.walled=hit;
    this.load=any?Math.max(0,F):0;this.stiff=any?fr+down:0;this.scrape=any&&v>0?Math.min(v,40)*fr:0;
    this.lifting=v>.5&&any;
    for(const p of P){
      const f=fall(this.x-p.x),tip=this.y-f-p.s;
      const held=this.u>p.e+CATCH,g=MU*p.N;
      const kJam=p.zk>TOL&&p.zd>=-TOL&&g>0;
      // driver: the spring pushes it down unless pinched, standing on the plug's edge, or on its key pin
      const sp=spring(p.zd+p.s);
      if(sp>g)p.zd-=(sp-g)/.012*DT;
      if(held&&p.set&&p.zd<0)p.zd=0;
      // key pin: only its own weight, or the driver pushing it
      if(!kJam)p.zk-=70*DT;else if(sp>g)p.zk-=(sp-g)/.012*DT;
      p.zk=Math.max(p.zk,-p.s,tip>-p.s?tip:-p.s);
      p.zd=Math.max(p.zd,p.zk);
      const now=held&&p.zd>=-TOL&&p.zk<=TOL;
      if(now&&!p.set){p.set=true;p.zd=Math.max(0,p.zd);this.ev('set',P.indexOf(p),this.T)}
      else if(!held&&p.set&&this.u<p.e){p.set=false;this.ev('drop',P.indexOf(p))}
      const ov=p.zk>TOL&&p.N>.15;
      if(ov&&!p.over)this.ev('over',P.indexOf(p));
      p.over=ov;
    }
    const w=P.findIndex(p=>p.spool&&p.zd<-TOL&&this.u>p.e+WAIST*.6);
    if(w>=0&&!this.fooled&&P.every((p,i)=>p.set||p.spool)){this.fooled=true;this.ev('false',w)}
    if(w<0&&this.fooled){this.fooled=false;this.ev('back',-1)}
    this.t+=DT;
    if(this.u>=OPEN&&!this.opened){this.opened=true;this.ev('open',-1)}
  }
  near(){let b=-1,d=1.8;this.pins.forEach((p,i)=>{const q=Math.abs(this.x-p.x);if(q<d){d=q;b=i}});return b}
  run(sec){this.acc+=Math.min(sec,.05);while(this.acc>=DT&&!this.opened){this.step();this.acc-=DT}}
  // the order the pins come up in, as the drill left them (spools bind last while they stand on their waist)
  order(){return this.pins.map((p,i)=>[p.e+(p.spool&&p.s>RIM+RAMP?WAIST:0),i]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])}
}

function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// any whole number is a lock
function make(seed,n,spools){
  const r=rng(seed*7919+17);n=n||4+(r()*2|0);if(spools==null)spools=r()<.35?0:r()<.6?1:2;
  let cuts;do cuts=Array.from({length:n},()=>1.2+.38*(r()*8|0));
  while(cuts.some((c,i)=>i&&(Math.abs(c-cuts[i-1])<.3||Math.abs(c-cuts[i-1])>2.3)));
  const rank=[...Array(n).keys()];let tries=0;
  // rank lists the pins in the order they'll bind; the spools go last and need room to stand on their waist
  do for(let i=n-1;i;i--){const j=r()*(i+1)|0;[rank[i],rank[j]]=[rank[j],rank[i]]}
  while(rank.every((v,i)=>v===i)||rank.every((v,i)=>v===n-1-i)||tries++<200&&spools&&rank.slice(-spools).some(i=>cuts[i]<1.9));
  const e=[];let v=.02+.01*r();for(const i of rank){e[i]=v;v+=.024+.016*r()}
  const spool=Array(n).fill(false);[...Array(n).keys()].sort((a,b)=>e[b]-e[a]).slice(0,spools).forEach(i=>spool[i]=true);
  return{seed,cuts,e,spool};
}

// A picker who may only use what a hand would know: how hard the pin pushes back, and whether the plug gave.
function* picker(L,T0=2){
  const wait=function*(s){const t=L.t+s;while(L.t<t&&!L.opened)yield};
  let T=T0,last=0;L.T=T;yield*wait(.2);
  for(let round=0;round<60&&!L.opened;round++){
    let best=-1,bf=0,oversets=0;
    for(let i=0;i<L.n&&!L.opened;i++){
      L.yt=YMIN;yield*wait(.12);L.xt=i*PITCH;yield*wait(.25);
      L.yt=.45;yield*wait(.18);const f=L.load; // a light nudge: how hard does it push back?
      if(f>bf){bf=f;best=i}
    }
    if(L.opened)break;
    const slack=L.u;
    if(bf<.5){L.yt=YMIN;L.T=0;yield*wait(.3);T=T0*(.8+.1*(round%5));L.T=T;yield*wait(.2);continue}
    L.yt=YMIN;yield*wait(.12);L.xt=best*PITCH;yield*wait(.3);
    const u0=L.u;let gave=false,stuck=0,easy=L.u>.2;if(easy)L.T=Math.min(T,1.1);
    L.yt=.2;let lo=L.u;
    while(L.yt<7&&!L.opened){
      L.yt+=.03;yield*wait(.012);
      lo=Math.min(lo,L.u);
      if(L.u>lo+.012){gave=true;break}         // the wrench moved
      if(L.yt-L.y>4)break;                       // won't go: stop pushing
    }
    L.yt=YMIN;yield*wait(.1);L.T=T;yield*wait(.1);
    last=gave?0:last+1;
    if(last>2){L.T=0;yield*wait(.3);L.T=T=T0*(.7+.6*((round*.37)%1));yield*wait(.2);last=0}
  }
}
function solve(spec,T0,limit=240){
  const L=new Lock(spec),g=picker(L,T0);
  while(!L.opened&&L.t<limit){if(g.next().done)break;L.step()}
  return L;
}
const api={Lock,make,solve,picker,PITCH,TOL,WAIST,RIM,RAMP,DRIVER,YMIN,OPEN,CATCH,fall};
if(typeof module!=='undefined')module.exports=api;else root.LockLib=api;
})(this);
