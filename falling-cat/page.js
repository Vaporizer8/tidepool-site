(function(){
'use strict';
const {REST,D,Falling,rot,mul,ID,clamp,roll,facing,weigh,mix,richness,HALF}=Cat;
const UP=()=>rot(Math.PI,0,0),deg=x=>Math.round(Math.abs(x)/D),FULL=130*D,TWIST=75*D;
const $=(s,e)=>(e||document).querySelector(s),$$=(s,e)=>[...(e||document).querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,small=()=>innerWidth<700;
const ok=(()=>{try{return Coat.setup()}catch(e){console.error(e);return false}})();
const css=n=>{const p=document.createElement('i');p.style.color=`var(${n})`;document.body.append(p);const c=getComputedStyle(p).color;p.remove();return c};
function fit(c){const r=c.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,small()?1.75:2),w=Math.round(r.width*k),h=Math.round(r.height*k);if(c.width!==w||c.height!==h){c.width=w;c.height=h}return k}
const font=(k,n,b)=>`${b?700:400} ${n*k}px "Atkinson Hyperlegible",sans-serif`;

// ---- drawing the air around the cat
function air(g,w,h){const a=g.createRadialGradient(w*.45,h*.38,0,w*.45,h*.45,Math.max(w,h)*.75);a.addColorStop(0,'#3a5a62');a.addColorStop(.55,'#22383f');a.addColorStop(1,'#111d21');g.fillStyle=a;g.fillRect(0,0,w,h)}
function dial(g,k,w,q,R){ // which way chest and hips face, seen from behind
  const r=(small()?24:33)*k,x=w-r-16*k,y=r+(small()?26:30)*k;g.lineCap='round';
  g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='rgba(0,0,0,.28)';g.fill();g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.2*k;g.stroke();
  const c=facing(R,q,HALF),b=facing(R,q,-HALF);
  const hand=(a,col,l,t)=>{g.beginPath();g.moveTo(x,y);const X=x-Math.sin(a)*l,Y=y+Math.cos(a)*l;g.lineTo(X,Y);g.strokeStyle=g.fillStyle=col;g.lineWidth=t;g.stroke();g.beginPath();g.arc(X,Y,t*1.15,0,7);g.fill()};
  hand(b,'#8fd0d6',r*.86,4.6*k);hand(c,'#f29a4b',r*.70,3*k);
  g.font=font(k,13);g.textAlign='right';g.fillStyle='#dfe8e6';g.fillText('Belly faces',w-14*k,19*k);
  g.textAlign='center';g.fillStyle='#f6b27a';g.fillText('chest',x-19*k,y+r+17*k);g.fillStyle='#a9dde2';g.fillText('hips',x+19*k,y+r+17*k);
}
function sorry(g,k,w,h){g.fillStyle='#dfe8e6';g.font=font(k,15);g.textAlign='center';g.fillText('Drawing the cat needs WebGL 2,',w/2,h/2);g.fillText('which this browser doesn’t offer. The dial still works.',w/2,h/2+22*k)}

// ---- a floating cat with a pad to bend it
class Stage{
  constructor(el,kind){
    this.el=el;this.kind=kind;this.view=$('.air canvas',el);this.pad=$('.pad',el);this.say=$('.say',el);this.legs=.1;this.yaw=.55;this.map=false;this.grid=null;
    this.reset();
    const p=this.pad,where=e=>{const r=p.getBoundingClientRect();return this.keep((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1)};
    p.addEventListener('pointerdown',e=>{p.setPointerCapture(e.pointerId);this.auto=null;this.held=true;this.goal=where(e);this.mark();wake()});
    p.addEventListener('pointermove',e=>{if(this.held){for(const c of (e.getCoalescedEvents?.()||[]).slice(-1).concat(e).slice(-1))this.goal=where(c);wake()}});
    const up=()=>{if(this.held){this.held=false;this.judge=true;wake()}};
    p.addEventListener('pointerup',up);p.addEventListener('pointercancel',up);
    p.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();this.auto=null;if(!this.start)this.mark();this.goal=this.keep(this.goal[0]+d[0]*.08,this.goal[1]+d[1]*.08);wake()});
    let gx=null;this.view.addEventListener('pointerdown',e=>{gx=e.clientX;this.view.setPointerCapture(e.pointerId)});
    this.view.addEventListener('pointermove',e=>{if(gx!==null){this.yaw=clamp(this.yaw-(e.clientX-gx)*.008,-1.5,1.5);gx=e.clientX;this.dirty=true;wake()}});
    for(const t of ['pointerup','pointercancel'])this.view.addEventListener(t,()=>gx=null);
    $('.reset',el).onclick=()=>{this.reset();this.say.textContent=kind==='bend'?'Belly up again, and holding still.':'Belly up again.';wake()};
    $('.map',el).onclick=e=>{this.map=!this.map;e.currentTarget.setAttribute('aria-pressed',this.map);e.currentTarget.textContent=this.map?'Hide the map':'Show the map';for(const s of ['.mt','.mp'])$(s,el).hidden=!this.map;if(this.map)this.say.textContent='The darker the patch, the more turn it is worth. The map adds up what your path has gone round, as if you closed it with a straight line.';this.dirty=true;wake()};
    for(const b of $$('[data-m]',el))b.onclick=()=>this.show(b.dataset.m);
    for(const b of $$('[data-l]',el))b.onclick=()=>{for(const o of $$('[data-l]',el))o.setAttribute('aria-pressed',o===b);this.auto=null;this.legs=+b.dataset.l;this.grid=null;this.reset();this.say.textContent=this.legs<.5?'Legs in. The cat rolls easily, so a loop is worth a lot.':'Legs out. Try the same loop again: it’s worth less now.';wake()};
  }
  keep(x,y){if(this.kind==='bend'){const r=Math.hypot(x,y);return r>.97?[x/r*.97,y/r*.97]:[x,y]}return [clamp(x,-.95,.95),clamp(y,-.95,.95)]}
  shape(x,y){return this.kind==='bend'?{u:x*FULL,v:y*FULL,f:this.legs,r:this.legs}:{tw:x*TWIST/.95,f:.5-.5*y/.95,r:.5+.5*y/.95}}
  reset(){this.auto=null;this.held=false;this.judge=false;this.at=[0,0];this.goal=[0,0];this.trail=[[0,0]];this.start=null;this.cat=new Falling(UP());
    Object.assign(this.cat.q,this.shape(0,0));this.cat.P=weigh(this.cat.q);this.cat.R=UP();this.cat.turn=0;this.dirty=true}
  mark(){this.start={at:this.at.slice(),turn:this.cat.turn,n:this.trail.length}}
  move(p){ // the only place where the cat changes shape
    if(Math.hypot(p[0]-this.at[0],p[1]-this.at[1])<1e-5)return;
    this.at=p;this.cat.to(this.shape(...p));this.trail.push(p);if(this.trail.length>9000)this.trail.splice(0,3000);this.dirty=true;
  }
  show(m){
    this.reset();const P=[];const arc=s=>{const r=70.5/130,c=45.5/130,b=116/130;for(let i=0;i<=20;i++)P.push([0,b*i/20]);for(let i=1;i<=90;i++){const a=i/90*2*Math.PI;P.push([-s*r*Math.sin(a),c+r*Math.cos(a)])}for(let i=19;i>=0;i--)P.push([0,b*i/20])};
    const line=(...c)=>{for(let i=1;i<c.length;i++)for(let j=0;j<=20;j++)P.push([c[i-1][0]+(c[i][0]-c[i-1][0])*j/20,c[i-1][1]+(c[i][1]-c[i-1][1])*j/20])};
    const e=.95;let end;
    if(m==='there'){line([0,0],[0,.8],[0,0]);line([0,0],[.6,-.1],[0,0]);end=t=>`Folded, unfolded, bent sideways and back. The cat has turned ${t}°.`}
    if(m==='round'){arc(1);end=t=>`One loop, ${t}° of turn, and the back is straight again.`+(t>150?' That’s nearly belly to feet.':'')}
    if(m==='other'){arc(-1);end=t=>`The same loop in the other direction: ${t}°, the other way.`}
    if(m==='twist'){line([0,0],[0,-e],[e,-e],[-e,-e],[0,-e],[0,0]);end=t=>`Chest and hips turned against each other and came back. ${t}°.`}
    if(m==='legs'){line([0,0],[0,e],[e,e],[e,-e],[-e,-e],[-e,e],[0,e],[0,0]);end=t=>`The chest went ahead, the hips caught up. ${t}° for one time round.`}
    if(calm){for(const p of P)this.move(p);this.goal=this.at;this.say.textContent=end(deg(this.cat.turn))}
    else{this.say.textContent='Watch the dot, and then the cat.';this.auto={P,i:0,end,t:0,T:P.length*(this.kind==='bend'?30:36)}}
    wake();
  }
  tick(dt){
    if(this.auto){const a=this.auto;a.t+=dt;const to=Math.min(a.P.length-1,Math.floor(a.t/a.T*(a.P.length-1)));while(a.i<=to)this.move(a.P[a.i++]);this.goal=this.at;
      if(to===a.P.length-1){this.say.textContent=a.end(deg(this.cat.turn));this.auto=null}return true}
    const dx=this.goal[0]-this.at[0],dy=this.goal[1]-this.at[1];
    if(Math.hypot(dx,dy)>.002){const k=1-Math.exp(-dt/45);this.move([this.at[0]+dx*k,this.at[1]+dy*k]);return true}
    if(this.judge){this.judge=false;this.verdict()}
    return false;
  }
  verdict(){
    const t=deg(this.cat.turn-this.start.turn),all=deg(roll(this.cat.R)),gap=Math.hypot(this.at[0]-this.start.at[0],this.at[1]-this.start.at[1]),run=this.trail.length-this.start.n;
    if(run<4)return;
    let s;const down=all<20||all>340;
    if(gap<.16)s=t<5?`The dot is back where you picked it up, and so is the cat. ${t}° gained.`:`You closed a loop. The cat has its old shape back and has turned ${t}°.`;
    else s=t<5?'The cat rocks, but it hasn’t really turned.':`${t}° for that stroke. It isn’t back in its old shape yet, so some of that may come undone.`;
    if(down)s+=this.kind==='bend'&&Math.hypot(...this.at)>.2?' Paws down. Bring the dot to the middle to straighten its back.':' Paws down. You did it with nothing to push against.';
    this.say.textContent=s;this.start=null;
  }
  chart(){ // turn per patch of pad
    const n=25,G=new Float32Array(n*n);let m=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,r=Math.hypot(x,y);
      if(this.kind==='bend'?r>1.06:false)continue;G[j*n+i]=richness((a,b)=>Object.assign({},REST,this.shape(a,b)),x,y,.03);m=Math.max(m,Math.abs(G[j*n+i]))}
    const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),I=g.createImageData(n,n);
    for(let i=0;i<n*n;i++){const v=Math.abs(G[i])/D/320;I.data.set([190,84,24,Math.round(255*Math.min(1,.04+Math.pow(v,.6)*.92))],4*i)}
    g.putImageData(I,0,0);return this.grid={n,G,c};
  }
  mapSum(){ // winding number of the path round every patch, times its worth
    const {n,G}=this.grid,T=this.trail.slice(),k=2,N=n*k;let s=0;T.push(T[0]);
    const E=[];for(let i=1,a=T[0];i<T.length;i++){const b=T[i];if(i<T.length-2&&Math.hypot(b[0]-a[0],b[1]-a[1])<.012)continue;E.push([a,b]);a=b}
    for(let j=0;j<N;j++){const y=(j+.5)/N*2-1,X=[];
      for(const [a,b] of E)if((a[1]<=y)!==(b[1]<=y))X.push([a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]),b[1]>a[1]?1:-1]);
      if(!X.length)continue;
      for(let i=0;i<N;i++){const x=(i+.5)/N*2-1;let w=0;for(const c of X)if(c[0]>x)w+=c[1];if(!w)continue;
        const fx=clamp((x+1)/2*n-.5,0,n-1.001),fy=clamp((y+1)/2*n-.5,0,n-1.001),a=fx|0,b=fy|0,u=fx-a,v=fy-b,q=b*n+a;
        s+=w*((G[q]*(1-u)+G[q+1]*u)*(1-v)+(G[q+n]*(1-u)+G[q+n+1]*u)*v)}}
    return s*4/N/N;
  }
  draw(){
    if(!this.dirty)return;this.dirty=false;
    let k=fit(this.view),g=this.view.getContext('2d'),w=this.view.width,h=this.view.height;air(g,w,h);
    if(ok)Coat.draw(g,this.cat.q,this.cat.R,{yaw:this.yaw,pitch:.12,dist:1.7,span:small()?.66:h<w*.75?.56:.66},0,0,w,h,{dy:small()?.045:0});else sorry(g,k,w,h);
    dial(g,k,w,this.cat.q,this.cat.R);
    this.drawPad();$('.t',this.el).textContent=deg(this.cat.turn)+'°';
    if(this.map)$('.mp',this.el).textContent=deg(this.mapSum())+'°';
  }
  drawPad(){
    const k=fit(this.pad),g=this.pad.getContext('2d'),w=this.pad.width,c=w/2,X=x=>c+x*c,ink=css('--ink'),mute=css('--mute');g.clearRect(0,0,w,w);g.textAlign='center';
    g.save();g.beginPath();if(this.kind==='bend')g.arc(c,c,c-1,0,7);else g.roundRect(1,1,w-2,w-2,14*k);g.fillStyle=css('--pad');g.fill();g.clip();
    if(this.map){if(!this.grid)this.chart();g.imageSmoothingQuality='high';g.drawImage(this.grid.c,0,0,w,w)}
    g.strokeStyle=mute;g.globalAlpha=.35;g.lineWidth=k;
    if(this.kind==='bend')for(const a of [30,60,90]){g.beginPath();g.arc(c,c,c*a/130,0,7);g.stroke()}
    g.beginPath();g.moveTo(c,0);g.lineTo(c,w);g.moveTo(0,c);g.lineTo(w,c);g.stroke();g.globalAlpha=1;
    if(this.kind==='bend'){const y=X(-25/130),l=c*Math.sqrt(1-(25/130)**2);g.setLineDash([5*k,5*k]);g.strokeStyle=ink;g.globalAlpha=.6;g.beginPath();g.moveTo(c-l,y);g.lineTo(c+l,y);g.stroke();g.setLineDash([]);g.globalAlpha=1}
    g.restore();
    const T=this.trail;g.lineJoin=g.lineCap='round';g.strokeStyle=this.map?ink:css('--acc');g.lineWidth=2.6*k;g.beginPath();T.forEach((p,i)=>g[i?'lineTo':'moveTo'](X(p[0]),X(p[1])));g.stroke();
    g.strokeStyle=css('--card');g.lineWidth=3.5*k;const put=(t,x,y)=>{g.strokeText(t,x,y);g.fillText(t,x,y)};g.fillStyle=ink;g.font=font(k,14,1);
    if(this.kind==='bend'){put('towards its back',c,24*k);put('towards its belly',c,w-15*k);
      g.save();g.translate(19*k,c);g.rotate(-Math.PI/2);put('its left',0,0);g.restore();g.save();g.translate(w-19*k,c);g.rotate(Math.PI/2);put('its right',0,0);g.restore();
      g.font=font(k,12.5);g.fillStyle=this.map?ink:mute;put('too far back for a real cat',c,X(-25/130)-7*k)}
    else{put('front legs out, back legs in',c,22*k);put('front legs in, back legs out',c,w-13*k);
      for(const [x,a] of [[17*k,-1],[w-17*k,1]]){g.save();g.translate(x,c);g.rotate(a*Math.PI/2);put(a<0?'chest left':'chest right',0,-0);g.restore()}}
    g.beginPath();g.arc(X(this.at[0]),X(this.at[1]),12*k,0,7);g.fillStyle=ink;g.fill();g.beginPath();g.arc(X(this.at[0]),X(this.at[1]),5*k,0,7);g.fillStyle='#f29a4b';g.fill();
  }
}
const s1=new Stage($('#s1'),'bend'),s2=new Stage($('#s2'),'twist');

// ---- the fall
const S=x=>x*x*(3-2*x),SLOW=8,G=9.81;
const own=(()=>{const P=[],N=110,E=.12;for(let i=0;i<=N;i++){const t=i/N,e=S(Math.min(1,t/E,(1-t)/E)),x=clamp((t-E)/(1-2*E),0,1),a=2*Math.PI*x;
  P.push({u:-70.5*Math.sin(a)*e*D,v:(45.5+70.5*Math.cos(a))*e*D,tw:-45*Math.cos(a)*e*D,f:REST.f+(.1-REST.f)*e,r:REST.r+(.1-REST.r)*e,tc:REST.tc,tp:0})}return P})();
const swing=(()=>{const P=[];for(let i=0;i<=20;i++)P.push({tc:REST.tc+(1.3-REST.tc)*i/20});for(let i=0;i<=90;i++)P.push({tc:1.3,tp:-i/90*2*Math.PI});return P})();
const F={el:$('#s3'),cv:$('#s3 .air canvas'),say:$('#s3 .say'),move:'cat',yaw:.55,H:1,frames:[],now:null};
for(let i=0;i<8;i++)$('#film').append(document.createElement('canvas'));
const path=()=>F.move==='cat'?own:F.move==='tail'?swing:F.move==='none'?[]:(F.move==='s1'?s1:s2).trail.map(p=>(F.move==='s1'?s1:s2).shape(...p));
function plan(){ // the whole fall, worked out before the cat is let go
  const P=path().map(q=>Object.assign({},REST,q)),c=new Falling(UP()),A=[{t:0,q:c.q,R:c.R,turn:0}];
  const gap=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v)+Math.abs(a.tw-b.tw)+Math.abs(a.f-b.f)+Math.abs(a.tp-b.tp)*.5+Math.abs(a.tc-b.tc);
  let last=REST,len=[0];for(const q of P){len.push(len[len.length-1]+gap(last,q));last=q}
  const all=len[len.length-1]||1;P.forEach((q,i)=>{c.to(q);A.push({t:.03+.83*len[i+1]/all,q:c.q,R:c.R,turn:c.turn})});
  const from=c.q,out=Object.assign({},REST,{f:.95,r:.95,tp:from.tp});
  for(let i=1;i<=14;i++){c.to(mix(from,out,S(i/14)));A.push({t:.86+.14*i/14,q:c.q,R:c.R,turn:c.turn})}
  return A;
}
const at=(A,t)=>{let i=0;while(i<A.length-1&&A[i+1].t<=t)i++;const a=A[i],b=A[i+1];if(!b)return a;const x=clamp((t-a.t)/(b.t-a.t||1),0,1);return x<.5?{q:mix(a.q,b.q,x),R:a.R,turn:a.turn}:{q:mix(a.q,b.q,x),R:b.R,turn:b.turn}};
const lowest=(q,R)=>{const P=weigh(q);let m=0;for(let i=0;i<P.length;i+=3)m=Math.min(m,R[3]*P[i]+R[4]*P[i+1]+R[5]*P[i+2]);return -m+.012};
function scene(q,R,up,floor){ // up: height of the cat above where it will land; floor: from its middle to the cushion when it does
  const k=fit(F.cv),g=F.cv.getContext('2d'),w=F.cv.width,h=F.cv.height,span=.72,s=Math.min(w,h)/span,cy=h*.5,Y=y=>cy+(up+floor-y)*s; // y above the cushion
  air(g,w,h);
  g.font=font(k,13);g.textAlign='left';g.lineWidth=k;
  for(let i=0;i<=34;i++){const y=Y(i/10);if(y<-20||y>h+20)continue;const big=i%5===0;g.strokeStyle=big?'rgba(255,255,255,.55)':'rgba(255,255,255,.22)';g.beginPath();g.moveTo(0,y);g.lineTo((big?26:14)*k,y);g.stroke();if(big&&i){g.fillStyle='rgba(255,255,255,.7)';g.fillText(i<10?i*10+' cm':(i/10).toString()+' m',31*k,y+4.5*k)}}
  const fy=Y(0);if(fy<h+80*k){const cu=g.createLinearGradient(0,fy-22*k,0,fy+90*k);cu.addColorStop(0,'#b5565a');cu.addColorStop(1,'#5e2530');g.fillStyle=cu;g.beginPath();g.roundRect(w*.07,fy-20*k,w*.86,Math.max(60*k,h-fy+60*k),30*k);g.fill();
    g.fillStyle='rgba(255,220,210,.10)';g.beginPath();g.ellipse(w/2,fy,w*.40,16*k,0,0,7);g.fill();
    const a=clamp(1-up/.8,0,1);g.fillStyle=`rgba(30,5,12,${.5*a})`;g.beginPath();g.ellipse(w/2,fy+2*k,s*(.22+.10*(1-a)),13*k,0,0,7);g.fill()}
  if(ok)Coat.draw(g,q,R,{yaw:F.yaw,pitch:.12,dist:1.7,span},0,0,w,h);else sorry(g,k,w,h);
  dial(g,k,w,q,R);
}
function frame(i,q,R,ms){const c=$('#film').children[i],r=c.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1);c.width=Math.round(r.width*k);c.height=Math.round(r.height*k);const g=c.getContext('2d'),w=c.width,h=c.height;
  const a=g.createRadialGradient(w/2,h*.4,0,w/2,h/2,h*.75);a.addColorStop(0,'#d9caa7');a.addColorStop(1,'#a8946d');g.fillStyle=a;g.fillRect(0,0,w,h);
  if(ok)Coat.draw(g,q,R,{yaw:.75,pitch:.12,dist:1.7,span:.60},0,0,w,h*.9,{sepia:1,shells:8});
  g.fillStyle='#2b2114';g.font=font(k,12.5);g.textAlign='center';g.fillText(ms+' ms',w/2,h-7*k)}
function info(){F.H=+$('#hgt').value;$('#hv').textContent=F.H.toFixed(1)+' m';$('#ft').textContent=Math.round(1000*Math.sqrt(2*F.H/G))+' ms'}
function idle(){info();if(!F.now){F.now=null;F.rest=true;F.dirty=true;wake()}}
$('#hgt').oninput=()=>{F.now=null;F.end=null;idle()};
for(const b of $$('[data-d]'))b.onclick=()=>{for(const o of $$('[data-d]'))o.setAttribute('aria-pressed',o===b);F.move=b.dataset.d;F.now=null;F.end=null;idle();
  F.say.textContent=(F.move==='s1'||F.move==='s2')&&path().length<5?`You haven’t drawn anything on the ${F.move==='s1'?'first':'second'} pad yet. Go up, lead the dot round, and come back.`:'Ready. Let go when you are.'};
$('#go').onclick=()=>{const A=plan(),e=A[A.length-1];F.end=null;F.now={A,t:0,T:1000*Math.sqrt(2*F.H/G),fl:lowest(e.q,e.R),shot:0};$('#fd').textContent='…';F.say.textContent='Falling, eight times slower than life.';if(calm)F.now.t=F.now.T*SLOW;wake()};
let fx=null;F.cv.addEventListener('pointerdown',e=>{fx=e.clientX;F.cv.setPointerCapture(e.pointerId)});F.cv.addEventListener('pointermove',e=>{if(fx!==null){F.yaw=clamp(F.yaw-(e.clientX-fx)*.008,-1.5,1.5);fx=e.clientX;F.dirty=true;wake()}});for(const t of ['pointerup','pointercancel'])F.cv.addEventListener(t,()=>fx=null);
function shots(n,x){while(n.shot<8&&n.shot/7<=x+1e-9){const f=n.shot/7,p=at(n.A,f);frame(n.shot,p.q,p.R,Math.round(f*n.T));n.shot++}}
function fall(dt){
  if(F.now){const n=F.now;n.t+=dt;const x=Math.min(1,n.t/n.T/SLOW),p=at(n.A,x);shots(n,x);F.cur={q:p.q,R:p.R,up:F.H*(1-x*x),fl:n.fl};F.dirty=true;
    if(x>=1){F.now=null;const e=n.A[n.A.length-1],a=deg(roll(e.R)),off=a>180?360-a:a;$('#fd').textContent=deg(e.turn)+'°';F.end={q:e.q,R:e.R,t:0,off};
      const w=F.move==='none'?'It fell exactly as it was let go. ':'';
      F.say.textContent=w+(off<12?'On its feet, and looking as if it had never been in doubt.':off<35?`On its feet, ${off}° crooked. It takes a small step and pretends that was the plan.`:off<65?`Two feet down, two in the air: ${off}° short. It scrambles.`:off<125?`On its side. ${off}° short of its feet, and it blames you.`:'On its back, on a cushion, staring at the ceiling.')}
    return true}
  if(F.end){const e=F.end;e.t+=calm?1e4:dt;const x=S(clamp(e.t/420,0,1)),th=roll(e.R),good=e.off<65,q=mix(e.q,Object.assign({},e.q,good?{f:.45,r:.45}:{f:.5,r:.35,v:.35}),x),R=good?mul(rot(-th*x,0,0),e.R):e.R;
    F.cur={q,R,up:0,fl:lowest(q,R)-(good?0:.02*x)};F.dirty=true;if(e.t>420){F.end=null}return true}
  return false;
}
function drawFall(){if(!F.dirty)return;F.dirty=false;if(F.rest){F.rest=false;F.cur={q:REST,R:UP(),up:F.H,fl:.17}}scene(F.cur.q,F.cur.R,F.cur.up,F.cur.fl)}

// ---- one clock, asleep when nothing moves
let on=false,then=0;const seen=new Map();
function wake(){if(!on){on=true;then=performance.now();requestAnimationFrame(loop)}}
function loop(now){const dt=Math.min(60,now-then);then=now;let busy=false;
  for(const s of [s1,s2]){busy=s.tick(dt)||busy;if(seen.get(s.el)!==false)s.draw()}
  busy=fall(dt)||busy;if(seen.get(F.el)!==false)drawFall();
  if(busy)requestAnimationFrame(loop);else on=false}
const io=new IntersectionObserver(es=>{for(const e of es)seen.set(e.target,e.isIntersecting);wake()},{rootMargin:'200px'});
for(const s of [s1.el,s2.el,F.el]){seen.set(s,false);io.observe(s)}
const redo=()=>{s1.dirty=s2.dirty=F.dirty=true;wake()};
let wid=innerWidth;addEventListener('resize',()=>{if(innerWidth!==wid){wid=innerWidth;redo();still()}});matchMedia('(prefers-color-scheme: dark)').addEventListener('change',redo);document.fonts?.ready.then(redo);
let lastA=null;function still(){lastA=lastA||(()=>{F.move='cat';return plan()})();for(let i=0;i<8;i++){const p=at(lastA,i/7);frame(i,p.q,p.R,Math.round(i/7*1000*Math.sqrt(2/G)))}}
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){o.disconnect();if(!F.now)still()}},{rootMargin:'300px'}).observe($('#film'));
idle();
window.__cat={s1,s2,F,plan,wake};
})();
