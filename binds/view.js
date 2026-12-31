// Draws the lock from the side: closed, or with the case gone clear. State comes in as a plain frame, so a replay looks the same as the real thing.
(function(root){
const {PITCH,DRIVER,RIM,RAMP,YMIN}=root.LockLib;
const LK=5.2,WALL=3.6,SPR=4.6;       // key pin + cut, metal in front of the first pin, room for the spring
const SKIN={
  steel:{a:'#c3ccd0',b:'#7f8c93',e:'#e9eff1',ink:'#46535a',r:.5},
  green:{a:'#4f7f66',b:'#2c5241',e:'#7fae93',ink:'#1d382c',r:1.2},
  red:{a:'#a8483a',b:'#6d2a21',e:'#d07a68',ink:'#451611',r:1.6},
  brass:{a:'#d2ab56',b:'#8d6a2a',e:'#f2d68e',ink:'#5c4316',r:.9},
  black:{a:'#4a5157',b:'#262b2f',e:'#7d878d',ink:'#98a3a9',r:3.2},
  iron:{a:'#7a6a5d',b:'#43382f',e:'#a3917f',ink:'#2a221c',r:.3}
};
function layout(W,H,n){
  const P=Math.min(12,W*(W<520?.52:.5)/(n*PITCH+WALL+3),H/32),small=W<520;
  const bw=(n*PITCH+WALL+2.6)*P,fx=Math.round(small?bw+W*.13:bw+W*.17),Ys=Math.round(H*.5-1.2*P);
  return{W,H,P,n,fx,bx:fx-bw,Ys,small,G:small?20:26,GX:Math.max(1,(small?36:44)/(PITCH*P)),
    top:Ys-(DRIVER+SPR+2.6)*P,bot:Ys+(LK+6.6)*P,plugBot:Ys+(LK+4.2)*P,
    X:x=>fx-(WALL+x)*P,Y:h=>Ys-h*P};         // h: height above the shear line
}
function round(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
function draw(c,L,f,spec,o){
  const {P,fx,bx,Ys,top,bot,W,H}=L,s=SKIN[o.skin]||SKIN.steel,g=o.glass,n=L.n;
  c.clearRect(0,0,W,H);
  const bg=c.createRadialGradient(W*.42,H*.4,20,W*.42,H*.4,Math.max(W,H)*.75);bg.addColorStop(0,'#34414a');bg.addColorStop(1,'#1c2429');c.fillStyle=bg;c.fillRect(0,0,W,H);
  c.lineJoin='round';c.lineCap='round';
  // shackle, off to the left
  const op=o.open*2.4*P,sr=(bot-top)*.27,sy=(top+bot)/2;
  c.strokeStyle='#0e1417';c.lineWidth=2.6*P;const shack=()=>{c.beginPath();c.moveTo(bx+2*P,sy-sr);c.lineTo(bx-1.5*P-op,sy-sr);c.arc(bx-1.5*P-op,sy,sr,-Math.PI/2,Math.PI/2,true);c.lineTo(o.open>.01?bx-1.2*P-op*.2:bx+2*P,sy+sr);c.stroke()};
  shack();c.strokeStyle='#aab6bc';c.lineWidth=2*P;shack();c.strokeStyle='#e6edef';c.lineWidth=.35*P;c.save();c.translate(0,-.5*P);shack();c.restore();
  // body
  c.save();c.shadowColor='#0009';c.shadowBlur=18;c.shadowOffsetY=8;round(c,bx,top,fx-bx,bot-top,s.r*P);
  c.fillStyle='#28333a';c.fill();c.restore();
  if(g>0)inner(c,L,f,spec,o);
  c.save();c.globalAlpha=1-g*.93;round(c,bx,top,fx-bx,bot-top,s.r*P);
  const bd=c.createLinearGradient(0,top,0,bot);bd.addColorStop(0,s.e);bd.addColorStop(.08,s.a);bd.addColorStop(.75,s.a);bd.addColorStop(1,s.b);c.fillStyle=bd;c.fill();
  c.lineWidth=1.5;c.strokeStyle=s.ink;c.stroke();
  // rivets and a stamped number
  if(o.skin==='steel'){c.strokeStyle='#5c696f88';c.lineWidth=1;for(let y=top+2.2*P;y<bot-P;y+=2.2*P){c.beginPath();c.moveTo(bx+1,y);c.lineTo(fx-1,y);c.stroke()}}
  for(const [x,y] of [[bx+1.7*P,top+1.7*P],[bx+1.7*P,bot-1.7*P],[fx-1.7*P,top+1.7*P],[fx-1.7*P,bot-1.7*P]]){c.beginPath();c.arc(x,y,.7*P,0,7);c.fillStyle=s.b;c.fill();c.beginPath();c.arc(x-.12*P,y-.15*P,.5*P,0,7);c.fillStyle=s.e;c.globalAlpha*=.6;c.fill();c.globalAlpha=1-g*.93}
  c.font=`800 ${Math.round(2.5*P)}px Besley,Georgia,serif`;c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=s.e;c.fillText(o.stamp,(bx+fx)/2,(top+bot)/2+1.3);c.fillStyle=s.ink;c.fillText(o.stamp,(bx+fx)/2,(top+bot)/2);
  c.restore();
  // face of the plug, seen edge-on
  c.fillStyle='#caa65a';c.fillRect(fx,Ys,.9*P,L.plugBot-Ys);c.fillStyle='#8a6a2c';c.fillRect(fx,Ys+(LK+.2)*P,.9*P,3.1*P);
  pick(c,L,f,o,false);
  face(c,L,f,spec,o);
}
function coil(c,x,y0,y1,w){c.beginPath();const k=6;for(let i=0;i<=k*2;i++){const y=y0+(y1-y0)*i/(k*2);c.lineTo(x+(i%2?w:-w),y)}c.stroke()}
function inner(c,L,f,spec,o){
  const {P,fx,bx,Ys,top}=L,s=SKIN[o.skin]||SKIN.steel,n=L.n,w=1.25*P;
  c.save();c.globalAlpha=o.glass;
  round(c,bx,top,fx-bx,L.bot-top,s.r*P);c.fillStyle='#3a474e';c.fill();
  c.fillStyle='#7d6838';c.fillRect(bx+2.2*P,Ys,fx-bx-2.2*P,L.plugBot-Ys);          // plug
  c.fillStyle='#20282d';c.fillRect(bx+2.8*P,Ys+(LK-.05)*P,fx-bx-2.8*P,3.3*P);      // keyway
  const near=o.near;
  for(let i=0;i<n;i++){
    const x=L.X(i*PITCH),cut=spec.cuts[i],zk=f.zk[i],zd=f.zd[i],N=f.N[i];
    c.fillStyle='#1d252a';c.fillRect(x-w-1,Ys-(DRIVER+SPR)*P,2*w+2,(DRIVER+SPR+LK)*P);
    // spring
    c.strokeStyle='#aebbc1';c.lineWidth=Math.max(1,.22*P);const dt=L.Y(zd+DRIVER);coil(c,x,Ys-(DRIVER+SPR)*P,dt,w*.75);
    // driver
    const hot=Math.min(1,N/1.6);
    c.fillStyle='#c4ced3';c.beginPath();
    if(spec.spool[i]){const a=L.Y(zd),b=dt,k=w*.52;c.moveTo(x-w,a);c.lineTo(x-w,a-RIM*P);c.lineTo(x-k,a-(RIM+RAMP)*P);c.lineTo(x-k,b+(RIM+RAMP)*P);c.lineTo(x-w,b+RIM*P);c.lineTo(x-w,b);c.lineTo(x+w,b);c.lineTo(x+w,b+RIM*P);c.lineTo(x+k,b+(RIM+RAMP)*P);c.lineTo(x+k,a-(RIM+RAMP)*P);c.lineTo(x+w,a-RIM*P);c.lineTo(x+w,a);c.closePath()}
    else c.rect(x-w,dt,2*w,DRIVER*P);
    c.fill();
    // key pin, pointed at the bottom
    const kt=L.Y(zk),kb=L.Y(zk+cut-LK);c.fillStyle='#e0b352';c.beginPath();c.moveTo(x-w,kt);c.lineTo(x+w,kt);c.lineTo(x+w,kb-.7*P);c.lineTo(x+w*.35,kb);c.lineTo(x-w*.35,kb);c.lineTo(x-w,kb-.7*P);c.closePath();c.fill();
    if(hot>.05){c.fillStyle=`rgba(255,112,72,${hot})`;c.beginPath();c.ellipse(x-w,Ys,.55*P,.9*P,0,0,7);c.ellipse(x+w,Ys,.55*P,.9*P,0,0,7);c.fill()}
    if(f.set[i]){c.fillStyle='#7fe0c8';c.beginPath();c.arc(x,Ys-(DRIVER+SPR+1.1)*P,.55*P,0,7);c.fill()}
    c.fillStyle=i===near?'#fff':'#c9d4d8';c.font=`700 ${Math.max(12,1.5*P)}px "Hanken Grotesk",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,x,L.plugBot+1.15*P);
  }
  c.strokeStyle='#ffe2a0';c.lineWidth=1.4;c.setLineDash([5,4]);c.beginPath();c.moveTo(bx+2.2*P,Ys);c.lineTo(fx,Ys);c.stroke();c.setLineDash([]);
  pick(c,L,f,o,true);
  c.restore();
}
function pick(c,L,f,o,inside){
  const {P,fx,Ys}=L,x=L.X(f.x),ty=Ys+(LK-f.y)*P+.1*P,len=(L.n*PITCH+WALL+2)*P;
  const hx=x+len,sag=(f.yt-f.y),shake=o.shake||0;
  const hy=Ys+(LK+1.2)*P-f.yt*L.G*.82+shake,ey=Ys+(LK+1.5)*P-Math.max(0,f.y)*P*.55;
  const line=(w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();
    if(inside){c.moveTo(x-.15*P,ty);c.quadraticCurveTo(x+.7*P,ty+.1*P,x+1.1*P,Math.max(ty+1.1*P,ey-.1*P));c.lineTo(fx,ey)}
    else{c.moveTo(fx-.2*P,ey);const mx=(fx+hx)/2;c.quadraticCurveTo(mx,(ey+hy)/2+sag*L.G*.34,hx,hy)}
    c.stroke()};
  if(inside){line(.95*P,'#10161a');line(.7*P,'#dfe8eb');return}
  line(Math.max(5,.95*P),'#0d1215');line(Math.max(3,.65*P),'#cfd9dd');
  // depth marks, one per pin
  const ang=Math.atan2(hy-ey-sag*L.G*.6,hx-fx)*.6,hl=Math.max(L.W-hx+20,60);
  c.save();c.translate(hx,hy);c.rotate(ang);round(c,-6,-9,hl+60,18,8);const h=c.createLinearGradient(0,-9,0,9);h.addColorStop(0,'#5f8f84');h.addColorStop(1,'#234c43');c.fillStyle=h;c.shadowColor='#0008';c.shadowBlur=8;c.shadowOffsetY=4;c.fill();c.restore();
}
// the end of the lock: the wrench from the front, or once the case is clear, a slice through the pin you're under
function face(c,L,f,spec,o){
  const r=Math.min(L.small?40:62,L.H*.15),x=L.W-r-(L.small?14:26),y=L.H-r-(L.small?16:26);
  const i=o.near,slice=o.glass>.5&&i>=0,k=slice?5:4;
  const rot=o.open>0?o.open*Math.PI/2:Math.min(.6,f.u/6.35*k*1.6);
  c.save();c.translate(x,y);c.beginPath();c.arc(0,0,r*1.16,0,7);c.fillStyle='#0f1518';c.fill();c.beginPath();c.arc(0,0,r*1.08,0,7);c.fillStyle=slice?'#55646c':'#8b979d';c.fill();
  if(slice){ // pins are straight above; the plug's own hole turns away under them
    const q=r/9,w=1.5*q,edge=-r*.78;
    c.fillStyle='#1d252a';c.fillRect(-w-1,-r*1.08,2*w+2,r*.5);
    c.fillStyle='#b08c46';c.beginPath();c.arc(0,0,r*.78,0,7);c.fill();
    c.save();c.rotate(rot);c.fillStyle='#1d252a';c.fillRect(-w-1,edge-1,2*w+2,r*.95);c.fillRect(-w*.8,0,w*1.6,r*.6);
    const kt=edge-Math.min(0,f.zk[i])*q*1.05,kb=edge+(LK-spec.cuts[i]-f.zk[i])*q*1.05;c.fillStyle='#e8bd5d';c.fillRect(-w,Math.min(kt,kb-2),2*w,Math.max(2,kb-kt));c.restore();
    const db=edge-f.zd[i]*q*1.05;c.save();c.beginPath();c.arc(0,0,r*1.08,0,7);c.clip();c.fillStyle='#c4ced3';
    if(spec.spool[i]&&db>edge){const a=(RIM+RAMP/2)*q*1.05;c.fillRect(-w,db-a,2*w,a);c.fillRect(-w*.5,-r*1.1,w,db-a+r*1.1)}else c.fillRect(-w,-r*1.1,2*w,db+r*1.1);
    const hot=Math.min(1,f.N[i]/1.6);if(hot>.05){c.fillStyle=`rgba(255,112,72,${hot})`;c.beginPath();c.arc(w,edge,3+hot*2,0,7);c.arc(-w,edge,3+hot*2,0,7);c.fill()}
    c.restore();
    c.fillStyle='#dfe7ea';c.font='700 13px "Hanken Grotesk",sans-serif';c.textAlign='center';c.fillText('slice at '+(i+1),0,-r*1.16-7);
  }else{
    c.rotate(rot);const gr=c.createLinearGradient(0,-r,0,r);gr.addColorStop(0,'#e9cb82');gr.addColorStop(1,'#a07b35');c.fillStyle=gr;c.beginPath();c.arc(0,0,r*.8,0,7);c.fill();
    c.fillStyle='#14191c';c.fillRect(-r*.09,-r*.34,r*.18,r*.86);c.fillRect(-r*.09,-r*.04,r*.27,r*.16);
    c.strokeStyle='#dfe8eb';c.lineWidth=r*.15;const b=f.T*.012*r;c.beginPath();c.moveTo(0,r*.44);c.quadraticCurveTo(-r*.6,r*.5+b*.3,-r*1.5,r*.5-b);c.stroke();
  }
  c.restore();
}
// the missing key, cut to fit
function key(cuts,w=104,h=30,col='#c79a45'){
  const u=3.3,n=cuts.length,x0=36,pts=[];let d=`M${x0} 10`;
  cuts.forEach((c,i)=>{const x=x0+9+i*(58-4)/n*1.02,y=18.5-c*u*.78;d+=` L${(x-3.6).toFixed(1)} ${(y-2.4).toFixed(1)} L${(x-1).toFixed(1)} ${y.toFixed(1)} L${(x+1).toFixed(1)} ${y.toFixed(1)} L${(x+3.6).toFixed(1)} ${(y-2.4).toFixed(1)}`});
  return `<svg viewBox="0 0 104 30" aria-hidden="true"><path d="${d} L100 17 L95 22 L${x0} 22Z" fill="${col}"/><path fill-rule="evenodd" d="M18 2a13 13 0 1 0 .1 0ZM10 11a4 4 0 1 0 .1 0Z" fill="${col}"/><path d="M28 9h10v13H28Z" fill="${col}"/></svg>`;
}
root.LockView={layout,draw,key,SKIN};
})(this);
