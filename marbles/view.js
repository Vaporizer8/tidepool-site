/* Draws a board, lets you move around it, and rolls the marble through it. */
(function(root){
'use strict';
const {T,DOWN,LEFT,RIGHT}=root.Marbles;
const INK={bg:'#14322c',rim:'#5d7f6c',groove:'#0b1f1b',text:'#cfe0d2',mute:'#8fae9d',
  mem:'#f6e7b4',bus:'#6cc4ff',acc:'#ff9d4a',mar:'#ff86b6',pc:'#93e27c',op:'#c5a0ff',ctl:'#d9dfdb'};
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const TAU=Math.PI*2;

/* Every way a marble could pass through each cell, whatever the switches say. */
function reach(b,hoppers){
  const seen=new Uint8Array(b.w*b.h*3),segs=Array.from({length:b.w*b.h},()=>[]),todo=hoppers.map(x=>[x,0,DOWN]);
  while(todo.length){
    const [x,y,d]=todo.pop(),i=y*b.w+x;if(seen[i*3+d])continue;seen[i*3+d]=1;
    const t=b.t[i];let outs;
    if(t===T.L)outs=d===RIGHT?[]:[LEFT];else if(t===T.R)outs=d===LEFT?[]:[RIGHT];
    else if(t===T.CROSS)outs=[d];else if(t===T.TOGGLE||t===T.GATE)outs=[LEFT,RIGHT];else if(t===T.CUP)outs=[];else outs=[DOWN];
    if(!outs.length)segs[i].push([d,-1]);
    for(let e of outs){if(e===LEFT&&x===0||e===RIGHT&&x===b.w-1)e=DOWN;segs[i].push([d,e]);
      const nx=x+(e===LEFT?-1:e===RIGHT?1:0),ny=y+(e===DOWN?1:0);if(ny<b.h)todo.push([nx,ny,e])}
  }
  return segs;
}
// where on the cell's edge a marble comes in or goes out
const inX=d=>d===DOWN?.5:d===LEFT?1:0,inY=d=>d===DOWN?0:.5,outX=d=>d===DOWN?.5:d===LEFT?0:1,outY=d=>d===DOWN?1:.5;
function along(d,e,p){ // position in the cell, p from 0 to 1
  if(e<0){const q=Math.min(1,p*2);return [inX(d)+(.5-inX(d))*q,inY(d)+(.5-inY(d))*q]}
  const a=1-p,x=a*a*inX(d)+2*a*p*.5+p*p*outX(e),y=a*a*inY(d)+2*a*p*.5+p*p*outY(e);return [x,y];
}

class View{
  /* o: hoppers, tray (rows below for finished marbles), pad:[l,t,r,b] in cells, colour(link), backdrop, overlay, onTap */
  constructor(canvas,board,o){
    this.cv=canvas;this.cx=canvas.getContext('2d');this.still=document.createElement('canvas');
    this.o=Object.assign({hoppers:[0],pad:[.5,1.2,.5,.5],maxCell:46},o);
    this.set(board);this.follow=false;this.marble=null;this.trail=[];this.flash=new Map();this.pick=-1;this.piles={};
    new ResizeObserver(()=>{const whole=this.whole;this.size();if(whole)this.fit();this.ask()}).observe(canvas);
    this.size();this.fit();this.input();
  }
  set(board){
    this.b=board;this.tilt=Float32Array.from(board.s);this.remap();
  }
  remap(){ // after parts have changed
    const b=this.b;this.segs=reach(b,this.o.hoppers);
    this.parts=b.links.map(()=>[]);b.t.forEach((t,i)=>{if(b.g[i]>=0&&b.links[b.g[i]])this.parts[b.g[i]].push(i)});
    this.stale=true;this.ask();
  }
  size(){
    const r=this.cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);
    this.W=r.width||300;this.H=r.height||200;this.d=d;
    for(const c of[this.cv,this.still]){c.width=Math.round(this.W*d);c.height=Math.round(this.H*d)}
    const [l,t,rr,bt]=this.o.pad;this.min=Math.min(this.W/(this.b.w+l+rr),this.H/(this.b.h+t+bt));this.stale=true;
  }
  fit(){
    const [l,t,r,bt]=this.o.pad,b=this.b;this.c=Math.min(this.o.maxCell,this.min);
    this.ox=(this.W-(b.w+l+r)*this.c)/2+l*this.c;this.oy=(this.H-(b.h+t+bt)*this.c)/2+t*this.c;
    this.whole=true;this.follow=false;this.stale=true;this.touch();this.ask();
  }
  clamp(){
    const [l,t,r,bt]=this.o.pad,b=this.b,f=(o,lo,size,W)=>{const a=-lo*this.c,z=(size)*this.c; // board edges in px
      return z-a<=W?(W-(z-a))/2-a:Math.min(-a,Math.max(W-z,o))};
    this.ox=f(this.ox,l,b.w+r,this.W);this.oy=f(this.oy,t,b.h+bt,this.H);
  }
  zoom(k,px=this.W/2,py=this.H/2){
    const c=Math.max(this.min,Math.min(64,this.c*k));if(c<=this.min*1.001)return this.fit();
    this.ox=px-(px-this.ox)*c/this.c;this.oy=py-(py-this.oy)*c/this.c;this.c=c;this.whole=false;this.clamp();this.stale=true;this.touch();this.ask();
  }
  touch(){if(this.o.pan)this.cv.style.touchAction=this.whole?'pan-y':'none'}
  ask(){if(!this.pending){this.pending=true;requestAnimationFrame(()=>{this.pending=false;this.draw()})}}
  cell(e){const r=this.cv.getBoundingClientRect();return [Math.floor((e.clientX-r.left-this.ox)/this.c),Math.floor((e.clientY-r.top-this.oy)/this.c)]}
  input(){
    const cv=this.cv,ps=new Map();let moved=0,gap=0;
    cv.addEventListener('pointerdown',e=>{ps.set(e.pointerId,[e.clientX,e.clientY]);if(ps.size===1)moved=0;else moved=99;gap=0;
      if(this.o.pan)try{cv.setPointerCapture(e.pointerId)}catch(_){}});
    cv.addEventListener('pointermove',e=>{const p=ps.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);p[0]=e.clientX;p[1]=e.clientY;
      if(!this.o.pan)return;
      if(ps.size===2){const [a,b]=[...ps.values()],g=Math.hypot(a[0]-b[0],a[1]-b[1]),r=cv.getBoundingClientRect();
        if(gap){this.follow=false;this.zoom(g/gap,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top)}gap=g}
      else if(!this.whole&&moved>6){this.setFollow(false);this.ox+=dx;this.oy+=dy;this.clamp();this.stale=true;this.ask()}});
    const up=e=>{ps.delete(e.pointerId);gap=0};
    cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('lostpointercapture',up);
    cv.addEventListener('click',e=>{if(moved<=9&&this.o.onTap){const [x,y]=this.cell(e);this.o.onTap(x,y)}});
    if(this.o.pan)cv.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey&&this.whole)return;e.preventDefault();
      if(this.whole||e.ctrlKey||e.metaKey){const r=cv.getBoundingClientRect();this.setFollow(false);this.zoom(Math.exp(-e.deltaY*(Math.abs(e.deltaY)<30?.012:.003)),e.clientX-r.left,e.clientY-r.top)}
      else{this.setFollow(false);this.ox-=e.deltaX;this.oy-=e.deltaY;this.clamp();this.stale=true;this.ask()}},{passive:false});
  }
  setFollow(f){if(f!==this.follow){this.follow=f;if(this.o.onFollow)this.o.onFollow(f)}}
  colour(g){const l=this.b.links[g];return l&&(l.colour||INK[l.kind])||INK.ctl}

  /* ---- the part that doesn't move ---- */
  drawStill(){
    const x=this.still.getContext('2d'),b=this.b,c=this.c,d=this.d;this.stale=false;
    x.setTransform(d,0,0,d,0,0);x.fillStyle=INK.bg;x.fillRect(0,0,this.W,this.H);
    x.setTransform(d*c,0,0,d*c,d*this.ox,d*this.oy);
    const x0=Math.max(0,Math.floor(-this.ox/c)),x1=Math.min(b.w-1,Math.ceil((this.W-this.ox)/c)),
      y0=Math.max(0,Math.floor(-this.oy/c)),y1=Math.min(b.h-1,Math.ceil((this.H-this.oy)/c));
    this.box=[x0,y0,x1,y1];
    if(this.o.backdrop)this.o.backdrop(x,this);
    this.rods(x,.09,.5);
    const p=new Path2D(),air=new Path2D();
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const k=j*b.w+i,t=b.t[k];
      let list=this.segs[k];if(t===T.EMPTY){for(const [q,e] of list)this.seg(air,i,j,q,e);continue}
      if(!list.length)list=t===T.L?[[DOWN,LEFT]]:t===T.R?[[DOWN,RIGHT]]:t===T.CROSS?[[DOWN,DOWN],[RIGHT,RIGHT]]:t===T.TOGGLE||t===T.GATE?[[DOWN,LEFT],[DOWN,RIGHT]]:t===T.CUP?[[DOWN,-1]]:[[DOWN,DOWN]];
      for(const [q,e] of list)this.seg(p,i,j,q,e)}
    x.lineCap='butt';x.lineJoin='round';
    x.strokeStyle=INK.rim;x.lineWidth=.66;x.stroke(p);
    x.strokeStyle=INK.groove;x.lineWidth=.5;x.stroke(p);
    x.setLineDash([.08,.17]);x.strokeStyle=INK.rim;x.lineWidth=.07;x.stroke(air);x.setLineDash([]);
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const k=j*b.w+i,t=b.t[k];
      if(t===T.CROSS){x.strokeStyle=INK.rim;x.lineWidth=.08;x.beginPath();for(const s of[-.29,.29]){x.moveTo(i+.5+s,j);x.lineTo(i+.5+s,j+1)}x.stroke()}
      else if(t===T.CUP){x.fillStyle=INK.rim;x.beginPath();x.moveTo(i+.08,j+.3);x.lineTo(i+.2,j+.95);x.lineTo(i+.8,j+.95);x.lineTo(i+.92,j+.3);x.lineTo(i+.8,j+.3);x.lineTo(i+.7,j+.8);x.lineTo(i+.3,j+.8);x.lineTo(i+.2,j+.3);x.fill()}}
    for(const h of this.o.hoppers){x.fillStyle=INK.rim;x.beginPath();x.moveTo(h-.35,-1);x.lineTo(h+1.35,-1);x.lineTo(h+.83,0);x.lineTo(h+.17,0);x.fill()}
    if(this.o.lettering)this.o.lettering(x,this);
  }
  seg(p,i,j,q,e){p.moveTo(i+inX(q),j+inY(q));if(e<0)p.lineTo(i+.5,j+.5);else if(q===e)p.lineTo(i+outX(e),j+outY(e));
    else p.quadraticCurveTo(i+.5,j+.5,i+outX(e),j+outY(e))}
  /* the rods and belts that make far-apart parts tip together */
  rods(x,w,alpha,only){
    const b=this.b,off={bus:.26,acc:.76,mem:.5,pc:.3,mar:.72,op:.5,ctl:.5};
    b.links.forEach((l,g)=>{
      if(only!==undefined&&g!==only)return;const ps=this.parts[g];if(!ps||ps.length<2)return;
      if(only===undefined&&l.kind==='mem'&&this.c<6)return;
      const rows={};let lo=1e9,hi=-1;for(const i of ps){const q=i%b.w,r=(i-q)/b.w;(rows[r]=rows[r]||[]).push(q)}
      const o=l.off===undefined?(off[l.kind]||.5):l.off,tx=l.trunk===undefined?Math.min(...ps.map(i=>i%b.w))+.5:l.trunk;
      x.strokeStyle=this.colour(g);x.globalAlpha=alpha;x.lineWidth=w;x.beginPath();
      for(const r in rows){const y=+r+o,a=Math.min(tx,...rows[r].map(q=>q+.5)),z=Math.max(tx,...rows[r].map(q=>q+.5));
        x.moveTo(a,y);x.lineTo(z,y);lo=Math.min(lo,y);hi=Math.max(hi,y);
        if(o!==.5)for(const q of rows[r]){x.moveTo(q+.5,y);x.lineTo(q+.5,+r+.5)}}
      x.moveTo(tx,lo);x.lineTo(tx,hi);x.stroke();x.globalAlpha=1});
  }

  /* ---- the parts that do ---- */
  draw(){
    if(this.follow&&this.marble){const [mx,my]=this.marble,k=reduced?1:.12,want=Math.max(this.min*1.5,Math.min(34,this.W/11)),c0=this.c;
      this.c+=(want-this.c)*k;const f=this.c/c0,px=this.ox+mx*c0,py=this.oy+my*c0;this.ox=px-mx*this.c;this.oy=py-my*this.c;
      this.ox+=(this.W/2-px)*k*1.4;this.oy+=(this.H*.45-py)*k*1.4;this.whole=false;this.clamp();this.stale=true;
      if(Math.abs(f-1)>.001||Math.hypot(this.W/2-px,this.H*.45-py)>2)this.ask()}
    if(this.stale)this.drawStill();
    const x=this.cx,b=this.b,c=this.c,d=this.d;let busy=false;
    x.setTransform(1,0,0,1,0,0);x.drawImage(this.still,0,0);
    x.setTransform(d*c,0,0,d*c,d*this.ox,d*this.oy);
    if(this.o.under)this.o.under(x,this);
    const now=performance.now();
    for(const [g,t0] of this.flash){const a=1-(now-t0)/450;if(a<=0){this.flash.delete(g);continue}busy=true;this.rods(x,Math.max(.14,1.6/c),a,g)}
    if(this.pick>=0)this.rods(x,Math.max(.16,2/c),1,this.pick);
    if(this.trail.length>1){x.lineCap='butt';x.lineJoin='round';const n=this.trail.length;x.strokeStyle='#fff4c2';x.lineWidth=Math.max(.16,1.4/c);
      const step=Math.max(1,Math.ceil(n/24));for(let i=0;i<n-1;i+=step){x.globalAlpha=.08+.5*((i+step)/n)**2;x.beginPath();x.moveTo(...this.trail[i]);
        for(let j=i+1;j<=Math.min(n-1,i+step);j++){const a=this.trail[j-1],q=this.trail[j];if(Math.abs(a[0]-q[0])+Math.abs(a[1]-q[1])>2.5)x.moveTo(...q);else x.lineTo(...q)}x.stroke()}x.globalAlpha=1}
    for(let g=0;g<b.links.length;g++){const e=b.s[g]-this.tilt[g];if(e){this.tilt[g]=Math.abs(e)<.03||reduced||this.quick?b.s[g]:this.tilt[g]+e*.35;busy=busy||this.tilt[g]!==b.s[g]}}
    const [x0,y0,x1,y1]=this.box;
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const k=j*b.w+i,t=b.t[k];if(t>=T.TOGGLE)this.part(x,i,j,k,t,c)}
    if(this.o.over)this.o.over(x,this);
    this.trays(x);
    if(this.marble)this.ball(x,this.marble[0],this.marble[1],Math.max(.23,3.2/c));
    if(busy)this.ask();
  }
  ball(x,mx,my,r,landed){
    if(!landed&&r*this.c<7){x.fillStyle='rgba(255,240,180,.35)';x.beginPath();x.arc(mx,my,r*2.1,0,TAU);x.fill()}
    const g=x.createRadialGradient(mx-r*.35,my-r*.4,r*.05,mx,my,r);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffe9a3');g.addColorStop(1,'#d08a1c');
    x.fillStyle=g;x.beginPath();x.arc(mx,my,r,0,TAU);x.fill();
  }
  part(x,i,j,k,t,c){
    const b=this.b,g=b.g[k],col=this.colour(g),cx=i+.5,cy=j+.5;
    if(t===T.TOGGLE||t===T.GATE){
      const s=this.tilt[g],on=b.s[g],lean=(s-.5)*2*(b.m[k]?-1:1); // +1: the marble goes right, so the finger leans left
      if(c<6){x.strokeStyle=col;x.globalAlpha=on?1:.38;x.lineWidth=.34;x.beginPath();x.moveTo(cx,cy+.3);x.lineTo(cx-lean*.4,cy-.45);x.stroke();x.globalAlpha=1;return}
      x.save();x.translate(cx,cy+.2);x.rotate(-lean*.62);x.fillStyle=col;x.strokeStyle=INK.groove;x.lineWidth=.05;
      x.beginPath();
      if(t===T.TOGGLE){x.moveTo(-.07,-.6);x.lineTo(.07,-.6);x.lineTo(.09,-.09);x.lineTo(.42,-.05);x.lineTo(.42,.07);x.lineTo(-.42,.07);x.lineTo(-.42,-.05);x.lineTo(-.09,-.09)}
      else{x.moveTo(0,-.66);x.lineTo(.17,.05);x.arc(0,.05,.17,0,Math.PI);x.lineTo(-.17,.05)}
      x.closePath();if(on){x.fill();x.stroke()}else{x.fillStyle='#1e453c';x.fill();x.strokeStyle=col;x.lineWidth=.06;x.stroke()}
      x.restore();x.fillStyle=on?INK.groove:col;x.beginPath();x.arc(cx,cy+.2,.055,0,TAU);x.fill();
      if(b.m[k]&&c>14){x.strokeStyle=col;x.lineWidth=.05;x.beginPath();for(const q of[-1,1]){x.moveTo(i+.12,cy+.4-q*.07);x.lineTo(i+.32,cy+.4+q*.07)}x.stroke()}
    }else if(t===T.PUSH){
      const v=b.v[k],is=b.s[g]===v;
      if(c<6){x.fillStyle=col;x.globalAlpha=is?.7:.3;x.fillRect(cx-.18,cy-.18,.36,.36);x.globalAlpha=1;return}
      x.fillStyle=is?col:'#1e453c';x.strokeStyle=col;x.lineWidth=.06;x.beginPath();
      // an arrow-shaped pedal that points to the side it pushes the switch to
      const q=v?1:-1;x.moveTo(cx-q*.3,cy-.22);x.lineTo(cx+q*.12,cy-.22);x.lineTo(cx+q*.4,cy);x.lineTo(cx+q*.12,cy+.22);x.lineTo(cx-q*.3,cy+.22);x.closePath();x.fill();x.stroke();
      if(c>13)this.say(x,v,cx-q*.03,cy+.01,.36,is?INK.groove:col,'center',700);
    }else if(t===T.BELL){
      const r=this.rung&&this.rung.get(k),a=r?Math.max(0,1-(performance.now()-r)/600):0;if(a>0)this.ask();
      x.save();x.translate(cx,cy-.3);x.rotate(Math.sin(a*22)*a*.35);x.fillStyle=a>0?'#fff1b8':'#d9b04c';x.strokeStyle=INK.groove;x.lineWidth=.04;
      x.beginPath();x.moveTo(-.07,0);x.quadraticCurveTo(-.24,.1,-.24,.38);x.lineTo(-.34,.54);x.lineTo(.34,.54);x.lineTo(.24,.38);x.quadraticCurveTo(.24,.1,.07,0);x.closePath();x.fill();x.stroke();
      x.beginPath();x.arc(0,.6,.07,0,TAU);x.fill();x.restore();
      if(c>13)this.say(x,b.v[k]+1,cx,cy+.02,.3,INK.groove,'center',700);
    }else if(t===T.FEED){x.fillStyle='#d9b04c';x.beginPath();x.arc(cx,cy,.26,0,TAU);x.fill();x.fillStyle=INK.groove;x.beginPath();x.arc(cx,cy,.1,0,TAU);x.fill()}
  }
  say(x,s,px,py,size,col,align='left',weight=600,halo=''){
    // canvas text below 1px misbehaves, so letter at 20px and scale down
    x.save();x.translate(px,py);x.scale(size/20,size/20);x.font=`${weight} 20px "Atkinson Hyperlegible",system-ui,sans-serif`;x.fillStyle=col;x.textAlign=align;x.textBaseline='middle';if(halo){x.strokeStyle=halo;x.lineWidth=9;x.lineJoin='round';x.strokeText(s,0,1)}x.fillText(s,0,1);x.restore();
  }
  trays(x){ // marbles that have landed, heaped under their column
    if(!this.o.tray)return;const b=this.b;
    for(const k in this.piles){const n=this.piles[k],q=+k+.5;
      for(let i=0;i<Math.min(n,6);i++)this.ball(x,q+[-.21,.21,0,-.21,.21,0][i],b.h+.98-[0,0,.36,.72,.72,1.08][i]+.32,.19,true);
      this.say(x,n,q,b.h+1.85,.52,INK.text,'center')}
  }
}

/* ---- one marble rolling, then the next ---- */
class Roller{
  /* o: hopper(), speed() in cells a second, log(e,v,cell), done(result) -> true to let the next one go */
  constructor(view,o){this.v=view;this.o=o;this.on=false;this.m=null}
  go(){if(!this.on){this.on=true;this.last=0;this.frame()}}
  pause(){this.on=false}
  clear(){this.m=null;this.v.marble=null;this.v.trail=[];this.v.ask()}
  start(){this.m={x:this.o.hopper(),y:0,d:DOWN,e:null,p:0};this.v.trail=[]}
  step(){ // finish the current cell; false when the marble has come to rest
    const m=this.m,b=this.v.b;if(m.e===null)this.meet();
    if(m.e<0)return this.rest({x:m.x,y:m.y,out:false,cup:b.t[m.y*b.w+m.x]===T.CUP});
    if(m.e===DOWN){if(++m.y===b.h)return this.rest({x:m.x,y:m.y,out:true,cup:false})}else m.x+=m.e===LEFT?-1:1;
    m.d=m.e;m.e=null;m.p=0;return true;
  }
  meet(){
    const m=this.m,b=this.v.b,i=m.y*b.w+m.x;
    let e=b.act(i,m.d,(ev,val)=>{if(ev==='flip'){if(!this.v.quick)this.v.flash.set(val,performance.now())}
      else if(ev==='bell'){(this.v.rung=this.v.rung||new Map()).set(i,performance.now())}
      if(this.o.log)this.o.log(ev,val,i)});
    if(e===LEFT&&m.x===0||e===RIGHT&&m.x===b.w-1)e=DOWN;m.e=e;
    this.v.trail.push([m.x+.5,m.y+.5]);if(this.v.trail.length>320)this.v.trail.splice(0,60);
  }
  rest(r){const m=this.m;this.m=null;this.stuck=!r.out&&!r.cup?[m.x+.5,m.y+.5]:null;const more=this.o.done(r);
    if(!r.out)this.v.marble=[m.x+.5,m.y+.5+(r.cup?.1:0)];else this.v.marble=null;
    if(more&&this.on)this.start();else this.on=false;return false}
  frame(){
    if(!this.on){this.v.ask();return}
    requestAnimationFrame(t=>{
      const dt=this.last?Math.min(.05,(t-this.last)/1000):.016;this.last=t;
      const sp=this.o.speed();let go=sp*dt;this.v.quick=sp>90;
      if(!this.m)this.start();
      const end=performance.now()+12;let n=0;
      while(this.on&&this.m&&go>0){
        const m=this.m,left=1-m.p;
        if(m.p<.5&&m.p+go>=.5&&m.e===null)this.meet();
        if(m.e!==null&&m.e<0&&m.p+go>=.5){this.step();go-=.5}
        else if(go>=left){go-=left;this.step()}
        else{m.p+=go;go=0}
        if((++n&255)===0&&performance.now()>end)break;
      }
      if(this.m){const m=this.m;let e=m.e;if(e===null){const i=m.y*this.v.b.w+m.x,s=this.v.b.t[i];e=s===T.L?LEFT:s===T.R?RIGHT:s===T.CROSS?m.d:DOWN;
          if(s===T.TOGGLE||s===T.GATE||s===T.CUP)e=-1}
        const a=along(m.d,e,m.p);
        // before the middle we don't know the way out yet; afterwards leave from the middle
        if(m.e!==null&&(this.v.b.t[m.y*this.v.b.w+m.x]===T.TOGGLE||this.v.b.t[m.y*this.v.b.w+m.x]===T.GATE)&&m.p>=.5){const q=(m.p-.5)*2;a[0]=.5+(outX(m.e)-.5)*q;a[1]=.5+(outY(m.e)-.5)*q}
        this.v.marble=[m.x+a[0],m.y+a[1]]}
      if(this.o.tick)this.o.tick();
      this.v.ask();this.frame();
    });
  }
}
root.MarbleView={View,Roller,INK,reach};
})(self);
