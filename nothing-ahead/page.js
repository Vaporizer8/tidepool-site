'use strict';
(()=>{
const {KMH,RING,Ring,road}=Traffic;
const NIGHT='#10151b',ASPHALT='#252d36',MINE='#5ef2c2';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const $=(q,r=document)=>r.querySelector(q);
const n0=v=>Math.round(v*KMH);

/* one colour scale everywhere: standing is red, crawling is orange, driving is pale */
const RAMP=[[0,255,56,44],[9,255,122,50],[20,255,205,140],[34,205,222,255]];
function heat(kmh){let i=0;while(i<RAMP.length-2&&kmh>RAMP[i+1][0])i++;const a=RAMP[i],b=RAMP[i+1],f=Math.max(0,Math.min(1,(kmh-a[0])/(b[0]-a[0])));
  return `rgb(${a.slice(1).map((c,k)=>Math.round(c+(b[k+1]-c)*f)).join()})`}
const LUT=Array.from({length:101},(_,i)=>heat(i*.4));
const tint=(v,full)=>LUT[Math.max(0,Math.min(100,Math.round(v/full*100)))];

function fit(cv,draw){const c=cv.getContext('2d');const go=()=>{const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!r.width)return;
    const w=Math.round(r.width*d),h=Math.round(r.height*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    draw(c,r.width,r.height,d)};
  new ResizeObserver(go).observe(cv);return go}

/* ---------- a ring road with its trace ---------- */
class Stage{
  constructor(el,{seed=3,warm=0,drive=false}={}){
    this.el=el;this.drive=drive;this.seed=seed;this.rate=3;this.run=!still;this.seen=false;this.warm=warm;this.cars=22;this.len=RING.L;
    this.ringCv=$('.ring',el);this.traceCv=$('.trace',el);this.say=$('.say',el);
    this.off=document.createElement('canvas');
    this.reset();
    this.drawRing=fit(this.ringCv,(c,w,h,d)=>{this.c=c;this.w=w;this.h=h;this.d=d;this.ring()});
    this.drawTrace=fit(this.traceCv,(c,w,h,d)=>{this.tc=c;this.tw=w;this.th=h;this.td=d;this.replay();this.trace()});
    this.ringCv.addEventListener('click',e=>{const r=this.ringCv.getBoundingClientRect();this.poke(e.clientX-r.left,e.clientY-r.top)});
    for(const b of el.querySelectorAll('[data-rate]'))b.onclick=()=>{this.rate=+b.dataset.rate;press(el,'[data-rate]',b)};
    const p=$('.pause',el);const lab=()=>p.textContent=this.run?'Pause':'Play';lab();p.onclick=()=>{this.run=!this.run;lab()};
    new IntersectionObserver(es=>{this.seen=es[es.length-1].isIntersecting},{rootMargin:'40px'}).observe(el);
    let last=0;const tick=t=>{requestAnimationFrame(tick);const q=Math.min(.05,(t-last)/1000);last=t;if(!this.seen||!this.run)return;this.advance(q*this.rate);this.ring();this.trace()};
    requestAnimationFrame(tick);
  }
  reset(){this.sim=new Ring(this.cars,this.seed,this.len);this.hist=[];this.debt=0;this.nextRow=0;this.calmAt=null;this.jamAt=null;this.stat=[];this.lit=new Array(this.cars).fill(false);this.crawl=0;this.pulse=null;
    while(this.sim.t<this.warm)this.tick();
    if(this.c){this.replay();this.ring();this.trace()}}
  tick(){const s=this.sim;s.step(.05);
    for(let i=0;i<s.n;i++){const on=s.a[i]<-1.2&&s.v[i]>.3;if(on)this.lit[i]=true;else if(s.a[i]>-.3)this.lit[i]=false;
      if(s.v[i]<10/KMH)this.crawl+=.05}
    if(s.t>=this.nextRow){this.nextRow+=.25;this.hist.push({x:Float32Array.from(s.x),v:Float32Array.from(s.v)});if(this.hist.length>1200)this.hist.splice(0,400);
      if(this.oc)this.row(this.hist.length-1,true);
      this.stat.push([s.mean(),this.crawl,Math.min(...s.v),Math.max(...s.v)]);if(this.stat.length>241)this.stat.shift();
      this.onrow&&this.onrow()}}
  advance(q){this.debt+=q;while(this.debt>=.05){this.debt-=.05;this.tick()}}
  // the last minute: average speed, seconds each car spent crawling, slowest and fastest
  minute(){const s=this.stat,k=s.length;if(k<2)return null;const mins=(k-1)*.25/60;return{mean:s.reduce((q,r)=>q+r[0],0)/k,crawl:(s[k-1][1]-s[0][1])/this.sim.n/mins,low:Math.min(...s.map(r=>r[2])),high:Math.max(...s.map(r=>r[3])),full:k>=241}}

  geom(){const {w,h}=this,m=Math.min(w,h),road=Math.max(13,m*.05),R=m/2-road*.5-8;return{cx:w/2,cy:h/2,R,road}}
  at(x){const g=this.geom(),p=x/this.sim.L*2*Math.PI-Math.PI/2;return{px:g.cx+g.R*Math.cos(p),py:g.cy+g.R*Math.sin(p),p}}
  poke(px,py){let best=-1,bd=34;this.sim.x.forEach((x,i)=>{const q=this.at(x-2),d=Math.hypot(q.px-px,q.py-py);if(d<bd){bd=d;best=i}});
    if(best<0)return;this.sim.touch(best);this.pulse={i:best,t:this.sim.t};this.onpoke&&this.onpoke(best)}
  ring(){const c=this.c,s=this.sim;if(!c)return;const g=this.geom(),d=this.d;
    c.setTransform(d,0,0,d,0,0);c.fillStyle=NIGHT;c.fillRect(0,0,this.w,this.h);
    c.lineWidth=g.road+4;c.strokeStyle='#55606c';c.beginPath();c.arc(g.cx,g.cy,g.R,0,7);c.stroke();
    c.lineWidth=g.road;c.strokeStyle=ASPHALT;c.beginPath();c.arc(g.cx,g.cy,g.R,0,7);c.stroke();
    const scale=2*Math.PI*g.R/s.L,len=RING.len*scale,wid=Math.min(g.road*.62,Math.max(3.4,len*.48));
    for(let i=0;i<s.n;i++){const q=this.at(s.x[i]-RING.len/2),mine=i===0,brake=this.lit[i]||s.v[i]<.3;
      c.save();c.translate(q.px,q.py);c.rotate(q.p+Math.PI/2);
      const beam=c.createLinearGradient(len/2,0,len/2+len*1.1,0);beam.addColorStop(0,'rgba(255,240,200,.34)');beam.addColorStop(1,'rgba(255,240,200,0)');
      c.fillStyle=beam;c.beginPath();c.moveTo(len/2,-wid*.35);c.lineTo(len*1.6,-wid*.75);c.lineTo(len*1.6,wid*.75);c.lineTo(len/2,wid*.35);c.fill();
      if(brake){const gl=c.createRadialGradient(-len/2,0,0,-len/2,0,len*.8);gl.addColorStop(0,'rgba(255,40,30,.75)');gl.addColorStop(1,'rgba(255,40,30,0)');c.fillStyle=gl;c.fillRect(-len*1.3,-len*.8,len*1.6,len*1.6)}
      c.fillStyle=mine?MINE:['#c9d1d8','#8fa0b0','#e7e3da','#7f8b99','#aab6c4'][i%5];
      c.beginPath();c.roundRect(-len/2,-wid/2,len,wid,wid*.3);c.fill();
      if(len>9){c.fillStyle='rgba(12,18,26,.72)';c.beginPath();c.roundRect(-len*.2,-wid*.38,len*.42,wid*.76,wid*.16);c.fill();
        c.fillStyle=mine?MINE:'rgba(255,255,255,.35)';c.fillRect(-len*.08,-wid*.3,len*.16,wid*.6)}
      c.fillStyle=brake?'#ff2a1f':'#7a1c1a';c.fillRect(-len/2,-wid*.46,Math.max(1.5,len*.09),wid*.26);c.fillRect(-len/2,wid*.2,Math.max(1.5,len*.09),wid*.26);
      c.restore()}
    if(this.pulse&&s.t-this.pulse.t<2.5){const q=this.at(s.x[this.pulse.i]-2),f=(s.t-this.pulse.t)/2.5;c.strokeStyle=`rgba(255,255,255,${1-f})`;c.lineWidth=2;c.beginPath();c.arc(q.px,q.py,10+f*22,0,7);c.stroke()}
    this.windscreen(c,g)}
  /* what the driver of the green car sees */
  windscreen(c,g){const s=this.sim,W=g.R*1.36,H=W*.52,x0=g.cx-W/2,y0=g.cy-H*.66;
    const gap=s.gap(0),lead=1%s.n,brake=this.lit[lead]||s.v[lead]<.3;
    c.save();const F=new Path2D();F.moveTo(x0+W*.1,y0+6);F.quadraticCurveTo(g.cx,y0-H*.08,x0+W*.9,y0+6);F.quadraticCurveTo(x0+W*.99,y0+H*.55,x0+W,y0+H*.94);F.quadraticCurveTo(g.cx,y0+H*1.06,x0,y0+H*.94);F.quadraticCurveTo(x0+W*.01,y0+H*.55,x0+W*.1,y0+6);F.closePath();
    c.save();c.clip(F);
    const hz=y0+H*.4,sky=c.createLinearGradient(0,y0,0,hz);sky.addColorStop(0,'#141d2b');sky.addColorStop(1,'#33465c');c.fillStyle=sky;c.fillRect(x0,y0-20,W,hz-y0+20);
    c.fillStyle='#19211f';c.fillRect(x0,hz,W,H);
    const eye=1.25,f=W*.62,Y=z=>hz+eye*f/z,near=1.9;
    c.fillStyle='#2b333c';c.beginPath();c.moveTo(g.cx-1.8*f/near,Y(near));c.lineTo(g.cx-1.8*f/200,Y(200));c.lineTo(g.cx+1.8*f/200,Y(200));c.lineTo(g.cx+1.8*f/near,Y(near));c.fill();
    const roll=s.odo[0]%4;c.fillStyle='#aeb7bf';
    for(let k=0;k<22;k++){const z=k*4-roll+2,z2=z+1.7;if(z2<near)continue;const a=Math.max(near,z);for(const e of [-1.7,1.7]){c.beginPath();c.moveTo(g.cx+(e-.06)*f/a,Y(a));c.lineTo(g.cx+(e-.06)*f/z2,Y(z2));c.lineTo(g.cx+(e+.06)*f/z2,Y(z2));c.lineTo(g.cx+(e+.06)*f/a,Y(a));c.fill()}}
    const z=gap+2.1,u=f/z,bw=1.7*u,bh=1.38*u,by=Y(z);
    if(brake){const gl=c.createRadialGradient(g.cx,by-bh*.45,0,g.cx,by-bh*.45,bw*1.5+18);gl.addColorStop(0,'rgba(255,40,30,.55)');gl.addColorStop(1,'rgba(255,40,30,0)');c.fillStyle=gl;c.fillRect(x0,y0,W,H*1.1)}
    c.fillStyle='rgba(0,0,0,.45)';c.beginPath();c.ellipse(g.cx,by,bw*.56,bh*.07,0,0,7);c.fill();
    c.fillStyle='#11161b';c.fillRect(g.cx-bw*.44,by-bh*.16,bw*.16,bh*.16);c.fillRect(g.cx+bw*.28,by-bh*.16,bw*.16,bh*.16);
    c.fillStyle='#8fa0b0';c.beginPath();c.moveTo(g.cx-bw*.36,by-bh);c.quadraticCurveTo(g.cx,by-bh*1.05,g.cx+bw*.36,by-bh);c.lineTo(g.cx+bw*.47,by-bh*.58);c.lineTo(g.cx-bw*.47,by-bh*.58);c.fill();
    c.beginPath();c.roundRect(g.cx-bw/2,by-bh*.62,bw,bh*.52,bw*.06);c.fill();
    c.fillStyle='#1a2430';c.beginPath();c.moveTo(g.cx-bw*.31,by-bh*.94);c.lineTo(g.cx+bw*.31,by-bh*.94);c.lineTo(g.cx+bw*.4,by-bh*.62);c.lineTo(g.cx-bw*.4,by-bh*.62);c.fill();
    c.fillStyle=brake?'#ff2a1f':'#8a2320';c.fillRect(g.cx-bw*.48,by-bh*.54,bw*.17,bh*.13);c.fillRect(g.cx+bw*.31,by-bh*.54,bw*.17,bh*.13);if(brake)c.fillRect(g.cx-bw*.11,by-bh*.91,bw*.22,bh*.035);
    c.fillStyle='#e8c84a';c.fillRect(g.cx-bw*.15,by-bh*.33,bw*.3,bh*.09);
    c.restore();c.lineWidth=3;c.strokeStyle=MINE;c.stroke(F);c.restore();
    c.textAlign='center';c.fillStyle='#eef2f5';const fs=Math.max(24,g.R*.2);c.font=`800 ${fs}px Overpass,sans-serif`;c.fillText(n0(s.v[0]),g.cx,y0+H+fs*1.08);
    c.fillStyle='#a9b4bf';c.font=`600 ${Math.max(13,g.R*.074)}px Overpass,sans-serif`;c.fillText('km/h in the green car',g.cx,y0+H+fs*1.08+Math.max(17,g.R*.1));
    const m=Math.floor(s.t/60),sec=String(Math.floor(s.t%60)).padStart(2,'0');c.fillText(`${m}:${sec}`,g.cx,y0-Math.max(10,g.R*.06))}

  /* the road unrolled: left to right is once round, each row is a quarter of a second */
  replay(){if(!this.tw)return;const k=this.td;this.off.width=Math.round(this.tw*k);this.off.height=Math.round(this.th*k);this.oc=this.off.getContext('2d');this.rowH=Math.max(1,Math.round(this.off.height/(150*4)));
    this.oc.fillStyle=NIGHT;this.oc.fillRect(0,0,this.off.width,this.off.height);
    const rows=Math.min(this.hist.length-1,Math.ceil(this.off.height/this.rowH));for(let r=0;r<rows;r++)this.row(this.hist.length-1-r,false,r)}
  row(k,scroll,up=0){const c=this.oc,W=this.off.width,H=this.off.height,r=this.rowH,a=this.hist[k-1],b=this.hist[k];if(!a||a.x.length!==b.x.length)return;
    if(scroll){c.drawImage(this.off,0,-r);c.fillStyle=NIGHT;c.fillRect(0,H-r,W,r)}
    const y=H-r*(up+1),L=this.sim.L,base=Math.max(1.2,this.td*(b.x.length>50?.8:1.3));
    for(let i=b.x.length-1;i>=0;i--){let x0=a.x[i],x1=b.x[i];if(x1<x0-L/2)x1+=L;
      const w=i===0?base*2:base,p=x0/L*W,q=Math.max(w,(x1-x0)/L*W+w*.6);c.fillStyle=i===0?MINE:tint(b.v[i],40/KMH);c.fillRect(p,y,q,r);if(p+q>W)c.fillRect(p-W,y,q,r)}}
  trace(){const c=this.tc;if(!c||!this.oc)return;const d=this.td;c.setTransform(1,0,0,1,0,0);c.drawImage(this.off,0,0);c.setTransform(d,0,0,d,0,0);
    const secs=this.th*d/this.rowH/4;c.font='600 13px Overpass,sans-serif';c.textAlign='left';
    const tag=(t,y)=>{const w=c.measureText(t).width;c.fillStyle='rgba(16,21,27,.82)';c.fillRect(6,y-14,w+12,20);c.fillStyle='#dbe2e8';c.fillText(t,12,y+1)};
    tag(`${Math.round(secs/5)*5} seconds ago`,22);tag('now',this.th-10)}
}
const press=(r,q,b)=>r.querySelectorAll(q).forEach(o=>o.setAttribute('aria-pressed',o===b));

/* ---------- 1: watch it happen ---------- */
{const el=$('#s1'),st=new Stage(el,{seed:3});const N=$('#cars'),nv=$('#carsv');let told='',poked=false;
 const tell=(k,t)=>{if(told!==k){told=k;st.say.textContent=t}};
 const label=()=>nv.textContent=st.cars;label();
 const again=()=>{st.reset();told='';poked=false;tell('start',`${st.cars} cars, evenly spaced, all doing ${n0(st.sim.mean())} km/h.`)};
 N.oninput=()=>{st.cars=+N.value;label();again()};
 $('.again',el).onclick=()=>{st.seed++;again()};
 st.onpoke=()=>{poked=true;told='';tell('poke','That car touched its brakes for about a second. Watch the cars behind it.')};
 st.onrow=()=>{const s=st.sim,low=Math.min(...s.v);if(s.t<4)return;
   if(st.jamAt===null&&low<6/KMH){st.jamAt=s.t;tell('jam',`Jam after ${Math.round(s.t)} seconds. `+(poked?'You gave it a push. Start again and don’t touch anything, and see if it needed one.':'Nobody caused it, and there is nothing at the front of it.'))}
   if(st.jamAt!==null&&s.t>st.jamAt+45){const m=st.minute();tell('roll',low<10/KMH?`The jam keeps going, but no car stays in it for long. Drivers leave at the front while others arrive at the back.`:`It melted away again.`)}
   if(st.jamAt===null&&s.t>150&&st.cars<19&&!poked)tell('calm','Still flowing. With this much room the wobbles die out. Tap a car to try to start a jam.')}
 window.stage1=st}

/* ---------- 2: take the wheel ---------- */
{const el=$('#s2'),st=new Stage(el,{seed:3,warm:180,drive:true});
 const U=$('#hold'),uv=$('#holdv'),W=$('#wheel');let before=st.minute(),took=null,done=false,lastSay=-99;
 const cell=(k,v)=>$(`[data-k=${k}]`,el).textContent=v;
 const put=(m,p)=>{cell('mean'+p,m?n0(m.mean)+' km/h':'–');cell('low'+p,m?n0(m.low)+' km/h':'–');cell('br'+p,m?Math.round(m.crawl)+' s':'–')};
 const say=t=>{st.say.textContent=t;lastSay=st.sim.t};
 const calm=()=>st.sim.spread()<1.25&&Math.min(...st.sim.v)>10/KMH;
 const sync=()=>{uv.textContent=U.value+' km/h';st.sim.hold=U.value/KMH;W.textContent=took===null?'Take the wheel':'Let go';W.setAttribute('aria-pressed',took!==null)};
 const take=()=>{if(took!==null)return;took=st.sim.t;done=false;st.sim.me=0;before=st.minute();put(before,'0');sync();say('You hold your speed and brake only when you must. Let the gap open.')};
 W.onclick=()=>{if(took===null)take();else{took=null;st.sim.me=-1;before=null;sync();say('You’re following like everyone else again. Give it a minute or two.')}};
 U.oninput=()=>{if(took===null)take();else{took=st.sim.t;st.calm=0;done=calm();if(done)say(`It’s calm. See whether it stays that way at ${U.value} km/h.`)}sync()};
 for(const b of el.querySelectorAll('[data-n]'))b.onclick=()=>{st.cars=+b.dataset.n;st.len=RING.L*st.cars/22;press(el,'[data-n]',b);took=null;st.reset();before=st.minute();put(before,'0');put(before,'1');sync();
   say(st.cars===22?'Back to 22 cars on 230 metres.':`${st.cars} cars on ${st.len} metres, just as crowded as before, and still only one of you.`)};
 st.onpoke=i=>say(i===0?'You touched your brakes.':'That car touched its brakes.');
 st.onrow=()=>{const s=st.sim;if(Math.round(s.t*4)%4===0)put(st.minute(),'1');
   if(took===null)return;const T=s.t-took,gap=s.gap(0);
   if(done&&T>20&&Math.min(...s.v)<5/KMH&&st.cars===22){done=false;say('The jam is back. At this speed you catch up with the car ahead, and then you brake like everyone else.')}
   st.calm=T>10&&calm()?(st.calm||0)+1:0;if(!done&&st.calm>=20){done=true;say(`The jam is gone, ${Math.round(T)} seconds after you took over.`+(U.value>=24?' Everyone now drives at about your speed, and the average is what it was in the jam.':' But you’re holding everyone below the average they had in the jam. Try a little faster.'))}
   else if(!done&&T>75&&s.t-lastSay>45&&U.value>25)say('You keep running into the back of the jam, so you brake like everyone else. Try slower.');
   else if(!done&&T>100&&s.t-lastSay>60&&st.cars>22)say('It’s calm around you, but the cars far behind you make new jams of their own.');
   else if(!done&&gap>30&&T<40&&s.t-lastSay>8)say(`There are ${Math.round(gap)} metres of empty road ahead of you now. Leave them empty.`)};
 st.sim.hold=U.value/KMH;put(before,'0');put(before,'1');sync();window.stage2=st}

/* ---------- 3: a motorway ---------- */
{const el=$('#s3'),cv=$('.road',el),bars=$('.bars',el),X0=900,X1=2300,SECS=300;
 const sp=$('#speed'),dr=$('#drop'),pt=$('#pat'),SHARE=[0,50,25,15,10,5];let D,t=0,run=!still,seen=false,off=document.createElement('canvas'),G={},bc;
 const every=()=>SHARE[pt.value];
 const labels=()=>{$('#speedv').textContent=sp.value+' km/h';$('#dropv').textContent=`by ${dr.value} km/h`;$('#patv').textContent=every()?`1 in ${every()}`:'nobody'};
 function calc(){D=road({speed:sp.value/KMH,drop:Math.min(dr.value,sp.value-5)/KMH,every:every(),secs:SECS});
   // count only cars that have been through the wave by the end
   const end=D.V[D.V.length-1];let m=D.n-1;while(m>40&&end[m]<=D.low[m]+1/KMH)m--;D.met=++m;
   let stop=-1,low=99,li=0;for(let i=1;i<m;i++){if(stop<0&&D.low[i]<.5)stop=i;if(D.low[i]<low){low=D.low[i];li=i}}
   const tail=Math.min(...D.low.slice(m-12,m));
   $('.say',el).textContent=`One car slowed from ${sp.value} to ${sp.value-Math.min(dr.value,sp.value-5)} km/h for a few seconds. `+
     (stop>0?`The ${ord(stop)} car behind it had to stop completely.`:low<D.low[0]-1/KMH?`Nobody had to stop, but the ${ord(li)} car behind it went down to ${n0(low)} km/h.`:tail>D.speed-6/KMH?`The cars behind it hardly noticed. The wave died out.`:`Nobody behind it had to slow down more than that.`);
   $('#flow').textContent=Math.round(D.perHour/10)*10;paint();show();drawBars()}
 const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
 const px=x=>(x-X0)/(X1-X0)*G.w,py=s=>G.top+s/SECS*(G.h-G.top);
 function paint(){if(!G.w)return;const d=G.d;off.width=cv.width;off.height=cv.height;const c=off.getContext('2d');c.setTransform(d,0,0,d,0,0);c.fillStyle=NIGHT;c.fillRect(0,0,G.w,G.h);
   const lw=G.w<560?.75:1.05;
   for(let i=0;i<D.n;i++){let lc=-1,open=false;c.lineWidth=D.kind[i]?lw*2:i===0?lw*2.2:lw;
     for(let k=1;k<D.X.length;k++){const a=D.X[k-1][i],b=D.X[k][i];if(b<X0||a>X1){if(open){c.stroke();open=false}continue}
       const q=D.kind[i]?200:i===0?201:Math.max(0,Math.min(100,Math.round(D.V[k][i]/D.speed*100/4)*4));
       if(!open||q!==lc){if(open)c.stroke();c.beginPath();c.strokeStyle=q===200?MINE:q===201?'#fff':LUT[q];c.moveTo(px(a),py(k-1));lc=q;open=true}
       c.lineTo(px(b),py(k))}
     if(open)c.stroke()}}
 function show(){const c=G.c;if(!c||!D)return;const {w,h,d,top}=G;c.setTransform(1,0,0,1,0,0);c.drawImage(off,0,0);c.setTransform(d,0,0,d,0,0);
   const y=py(t);c.fillStyle='rgba(16,21,27,.62)';c.fillRect(0,y,w,h-y);c.fillStyle='rgba(255,255,255,.8)';c.fillRect(0,y-.5,w,1);
   c.fillStyle=NIGHT;c.fillRect(0,0,w,top);c.fillStyle='#55606c';c.fillRect(0,top/2-11,w,22);c.fillStyle=ASPHALT;c.fillRect(0,top/2-9.5,w,19);
   const k=Math.min(D.X.length-2,Math.floor(t/D.keep)),f=t/D.keep-k,cl=Math.max(3,4.5/(X1-X0)*w);
   for(let i=0;i<D.n;i++){const x=D.X[k][i]*(1-f)+D.X[k+1][i]*f;if(x<X0-10||x>X1+10)continue;const v=D.V[k][i],p=px(x);
     if(D.B[k][i]<-.35||v<.3){c.fillStyle='rgba(255,45,35,.35)';c.beginPath();c.arc(p-cl,top/2,6,0,7);c.fill()}
     c.fillStyle=D.kind[i]?MINE:i===0?'#fff':tint(v,D.speed);c.fillRect(p-cl,top/2-2.5,cl,5)}
   c.font='600 13px Overpass,sans-serif';c.textAlign='left';const tag=(s,x,y,al='left')=>{const q=c.measureText(s).width+10;const a=al==='right'?x-q:x;c.fillStyle='rgba(16,21,27,.85)';c.fillRect(a,y-14,q,19);c.fillStyle='#dbe2e8';c.fillText(s,a+5,y)};
   const m=Math.floor(t/60);tag(`${m}:${String(Math.floor(t%60)).padStart(2,'0')}`,6,Math.min(h-8,Math.max(top+16,y+17)));
   if(y>py(8)+30)tag('taps the brakes',Math.min(w-6,px(1900)+4),py(8)+4,w<560?'right':'left')}
 const drawBars=fit(bars,(c,w,h,d)=>{if(!D)return;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);const css=getComputedStyle(bars),ink=css.color,mute=css.borderColor;
   const L=36,B=22,T=8,n=D.met,bw=(w-L)/n,top=+sp.value,Y=v=>T+(1-v/top)*(h-T-B);
   c.font='600 13px Overpass,sans-serif';c.textAlign='right';c.fillStyle=ink;c.textBaseline='middle';for(const v of [0,top])c.fillText(v,L-6,Y(v));
   c.fillStyle=mute;c.fillRect(L,Y(0),w-L,1);
   for(let i=0;i<n;i++){const v=D.low[i]*KMH,cut=Math.max(0,top-v);c.fillStyle=D.kind[i]?'#16a57c':v<3?'#e0342a':v<top*.5?'#ef7a2d':'#7f92a8';c.fillRect(L+i*bw,Y(top),Math.max(1,bw-(bw>4?1.2:.4)),Y(top-cut)-Y(top)||1)}
   c.fillStyle=ink;c.textBaseline='alphabetic';const gapN=n*bw<420?40:20;for(let i=0;i<n-4;i+=gapN){c.textAlign=i?'center':'left';c.fillText(i?i:'first car',L+i*bw,h-4)}});
 fit(cv,(c,w,h,d)=>{G={c,w,h,d,top:46};if(!D)calc();else{paint();show()}});
 let wait=0;for(const i of [sp,dr,pt])i.oninput=()=>{labels();clearTimeout(wait);wait=setTimeout(()=>{calc();if(t<60)t=60},60)};labels();
 cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),y=e.clientY-r.top;if(y>G.top){t=Math.max(0,Math.min(SECS-1.01,(y-G.top)/(G.h-G.top)*SECS));show()}});
 const pb=$('.pause',el);const lab=()=>pb.textContent=run?'Pause':'Play';if(still)t=SECS-1.01;lab();pb.onclick=()=>{run=!run;if(run&&t>=SECS-1.02)t=0;lab()};
 new IntersectionObserver(es=>{seen=es[es.length-1].isIntersecting}).observe(el);
 let last=0;const tick=n=>{requestAnimationFrame(tick);const q=Math.min(.05,(n-last)/1000);last=n;if(!seen||!run||!D)return;t+=q*15;if(t>=SECS-1.01){t=SECS-1.01;run=false;lab()}show()};requestAnimationFrame(tick);
 window.stage3={calc,bars:drawBars,get D(){return D},set t(v){t=v;show()}}}

document.fonts&&document.fonts.ready.then(()=>{for(const s of [stage1,stage2]){s.ring();s.trace()}stage3.bars()});
})();
