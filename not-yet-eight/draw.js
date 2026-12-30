// The town of Sund, cut out of paper. Everything is drawn in units where the picture is 600 high.
(function(root){
'use strict';
const H=600,G=470;                                  // picture height; where the street is
let c,T=0,UI,g,S;                                   // context, time, page state, game, Story
const TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const blendCache=new Map();
function blend(a,b,t){t=Math.round(clamp(t,0,1)*24)/24;const k=a+b+t;let v=blendCache.get(k);if(!v){const p=hex(a),q=hex(b);v='#'+p.map((x,i)=>Math.round(mix(x,q[i],t)).toString(16).padStart(2,'0')).join('');blendCache.set(k,v)}return v}
const E=(a,b)=>blend(a,b,UI.lift);                  // evening colour, night colour

// Scissors: straight edges get cut slightly wrong, the same way every time.
const paths=new Map();
function rnd(n){const s=sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
function cut(pts,wob){
 const k=pts.join()+(wob||'');let p=paths.get(k);if(p)return p;
 p=new Path2D();wob=wob===undefined?1.6:wob;let seed=pts[0][0]*3.1+pts[0][1]*7.7,first=true;
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(d/46));
  for(let j=0;j<n;j++){const t=j/n,x=mix(a[0],b[0],t)+(rnd(seed++)-.5)*2*wob,y=mix(a[1],b[1],t)+(rnd(seed++)-.5)*2*wob;first?p.moveTo(x,y):p.lineTo(x,y);first=false}}
 p.closePath();paths.set(k,p);return p}
const poly=(pts,f,wob)=>{c.fillStyle=f;c.fill(cut(pts,wob))};
const box=(x,y,w,h,f,wob)=>poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],f,wob);
const disc=(x,y,r,f,ry)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,r,ry||r,0,0,TAU);c.fill()};
const line=(pts,s,w)=>{c.strokeStyle=s;c.lineWidth=w||2;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke()};
const curve=(a,b,d,s,w)=>{c.strokeStyle=s;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(b[0],b[1],d[0],d[1]);c.stroke()};
const alpha=(a,f)=>{const o=c.globalAlpha;c.globalAlpha=o*a;f();c.globalAlpha=o};
const at=(x,y,f,sx,sy,r)=>{c.save();c.translate(x,y);if(r)c.rotate(r);if(sx!==undefined)c.scale(sx,sy===undefined?Math.abs(sx):sy);f();c.restore()};
function glow(x,y,r,col,a){if(a<=0)return;const o=c.globalCompositeOperation;c.globalCompositeOperation='lighter';const gr=c.createRadialGradient(x,y,0,x,y,r),[p,q,s]=hex(col);
 gr.addColorStop(0,`rgba(${p},${q},${s},${a})`);gr.addColorStop(.35,`rgba(${p},${q},${s},${a*.38})`);gr.addColorStop(1,`rgba(${p},${q},${s},0)`);c.fillStyle=gr;c.fillRect(x-r,y-r,2*r,2*r);c.globalCompositeOperation=o}
// how hard a thing has just made its noise, 1 fading to 0
const jolt=(id,d)=>{const t=UI.hit[id];return t===undefined?0:clamp(1-(T-t)/(d||.5),0,1)};

// ---- people --------------------------------------------------------------------------------------
const INK='#161b2e';
function person(x,y,o){at(x,y,()=>{
 const w=o.walk||0,st=sin(w),bob=o.walk!==undefined?Math.abs(cos(w))*2.5:sin(T*1.6+x)*.7,sit=o.sit||0,hh=o.h||118,sh=-hh*.72-bob+sit,hip=-hh*.34-bob+sit,wd=o.w||25,lean=o.lean||0;
 disc(0,2,wd*1.1,'rgba(10,13,28,.28)',5);
 // legs
 if(!o.gown){if(sit){line([[-6,hip],[16,hip+4],[17,-3],[25,-2]],o.legs||INK,8);line([[4,hip],[24,hip+4],[25,-3],[33,-2]],o.legs||INK,8)}
 else for(const s of [-1,1]){const k=st*s*13,l=Math.max(0,-cos(w)*s)*(o.walk!==undefined?6:0);line([[s*5,hip],[s*5+k*.5,hip*.5-l*.4],[s*4+k,-4-l],[s*4+k+7,-3-l]],o.legs||INK,8)}}
 const skirt=o.gown?0:hip+hh*.1;
 // far arm
 const arm=(p,col)=>{if(p)line(p.map(q=>[q[0]+lean,q[1]-bob+sit]),col,9.5)};
 const A=o.arms||[[[wd*.42,-hh*.68],[wd*.6+st*5,-hh*.5],[wd*.5+st*10,-hh*.38]],[[-wd*.42,-hh*.68],[-wd*.5-st*5,-hh*.5],[-wd*.35-st*10,-hh*.37]]];
 arm(A[1],blend(o.coat,'#0a0d1c',.3));
 poly([[-wd*.42+lean,sh-3],[wd*.42+lean,sh-3],[wd*.62,skirt],[-wd*.68,skirt]],o.coat,.8);
 if(o.apron)poly([[-wd*.1+lean,sh+14],[wd*.42+lean,sh+14],[wd*.5,skirt-6],[-wd*.2,skirt-6]],o.apron,.6);
 if(o.buttons)for(let i=0;i<3;i++)disc(wd*.22,sh+16+i*13,1.8,o.buttons);
 // head
 const hx=3+lean*1.3,hy=sh-hh*.135,r=hh*.112;
 disc(hx-1,hy,r,o.skin);poly([[hx+r*.8,hy-3],[hx+r*1.42,hy+3],[hx+r*.75,hy+5]],o.skin,0);
 if(o.eyes!=='shut')disc(hx+r*.42,hy-1.5,1.7,INK);else line([[hx+r*.2,hy-.5],[hx+r*.62,hy]],INK,1.6);
 if(o.beard)poly([[hx-r*.6,hy+2],[hx+r*.95,hy+4],[hx+r*.5,hy+r*1.7],[hx-r*.4,hy+r*1.2]],o.beard,.6);
 if(o.hair){c.fillStyle=o.hair;c.beginPath();c.arc(hx-2,hy-1,r*1.1,Math.PI*.62,Math.PI*1.82);c.fill();if(o.bun)disc(hx-r*1.05,hy-r*.75,r*.5,o.hair);if(o.plaits)for(const k of [-1])curve([hx-r*.9,hy+3],[hx-r*1.7,hy+r],[hx-r*1.3+k,hy+r*2.2],o.hair,5)}
 if(o.scarf)box(-wd*.42+lean,sh-8,wd*.92,9,o.scarf,.7);
 const ht=hy-r*.62;
 if(o.hat==='bowler'){c.fillStyle=o.hatc;c.beginPath();c.ellipse(hx-1,ht,r*1.0,r*.98,0,Math.PI,TAU);c.fill();box(hx-r*1.5,ht-1.5,r*2.95,4,o.hatc,.5)}
 if(o.hat==='cap'){poly([[hx-r*1.05,ht+2],[hx-r*.95,ht-r*.75],[hx+r*.7,ht-r*.75],[hx+r*.95,ht+1]],o.hatc,.6);box(hx+r*.2,ht-1,r*1.25,3.6,blend(o.hatc,'#000000',.35),.4)}
 if(o.hat==='wool'){c.fillStyle=o.hatc;c.beginPath();c.ellipse(hx-2,ht+1,r*1.06,r*1.0,0,Math.PI,TAU);c.fill();box(hx-r*1.2,ht-2,r*2.25,5,blend(o.hatc,'#ffffff',.22),.6);disc(hx-3,ht-r*.98,3.4,blend(o.hatc,'#ffffff',.3))}
 if(o.hat==='top'){box(hx-r*.8,ht-r*1.45,r*1.55,r*1.5,o.hatc,.8);box(hx-r*1.4,ht-1,r*2.8,4,o.hatc,.5)}
 arm(A[0],blend(o.coat,'#ffffff',.07));
 if(o.hold){const h=A[0][A[0].length-1];at(h[0]+lean+3,h[1]-bob+sit,()=>o.hold())}
 },(o.dir||1)*(o.s||1),o.s||1)}
const SK=['#e8bd98','#c98f68','#f0cbaa','#8d5a3c','#d9a57c'];
const cupShape=()=>{poly([[-6,-9],[7,-9],[5,3],[-4,3]],'#f4ead2',.3);c.strokeStyle='#f4ead2';c.lineWidth=2;c.beginPath();c.arc(8,-4,3.4,-1.5,1.6);c.stroke()};
const WHO={
 osk:{coat:'#2c4a66',skin:SK[2],hat:'cap',hatc:'#1c2740',beard:'#b9b4ab',w:32,buttons:'#d8b25a'},
 berit:{coat:'#8d4a3c',skin:SK[1],hair:'#3a241c',bun:1,apron:'#efe5cf',w:31,h:112},
 jory:{coat:'#5f6b3c',skin:SK[3],hair:'#1c1412',w:28,scarf:'#d9803f'},
 pell:{coat:'#4a4159',skin:SK[2],hair:'#d8d2c4',beard:'#d8d2c4',w:29,h:110},
 hanne:{coat:'#2f5d5a',skin:SK[0],hat:'wool',hatc:'#c2553d',hair:'#a5623a',w:29},
 dorthe:{coat:'#6a4a68',skin:SK[2],hair:'#c9c3bb',bun:1,w:31,h:110},
 fenn:{coat:'#3c4552',skin:SK[4],hat:'top',hatc:'#1f2535',scarf:'#d1a13c',w:24,h:122},
 amsel:{coat:'#355a4a',skin:SK[3],hair:'#1b1514',bun:1,w:25,h:116,buttons:'#e8d9b0'},
 nele:{coat:'#efe6d6',skin:SK[0],hair:'#a5522f',plaits:1,w:20,h:78,gown:1},
 marit:{coat:'#7c2f3c',skin:SK[0],hair:'#a5522f',bun:1,w:27,h:118},
 tam:{coat:'#2f4f6e',skin:SK[4],hat:'wool',hatc:'#e0b04a',beard:'#6a4630',w:31,h:120}
};
const who=(id,x,y,o)=>person(x,y,Object.assign({},WHO[id],o));
const face=(x)=>UI.px>=x?1:-1;
function you(){
 const m=UI.moving;
 person(UI.px,G+8,{coat:'#c98a2b',skin:SK[4],hat:'bowler',hatc:'#2a2233',hair:'#2a1d18',w:28,h:118,dir:UI.dir,legs:'#3b3040',buttons:'#5b3a12',walk:m?UI.walk:undefined,
  arms:UI.reach>0?[[[11,-85],[24,-84-UI.reach*6],[38,-88-UI.reach*12]],[[-11,-83],[-15,-60],[-12,-46]]]:undefined,
  hold:()=>{if(UI.reach>0||!m)shellShape(3,2,.5,g.shell)}});
 if(!m||1){const d=UI.dir;at(UI.px-d*17,G-34-(m?Math.abs(cos(UI.walk))*2.5:0),()=>{box(-11,0,22,16,'#5a3324',.6);line([[-4,0],[-3,-5],[4,-5],[5,0]],'#5a3324',2.5);line([[-10,6],[10,6]],'#c79a5a',1.4)})}
}
function shellShape(x,y,s,full){at(x,y,()=>{
 c.fillStyle='#f3dcc0';c.beginPath();c.moveTo(-15,2);c.bezierCurveTo(-12,-17,12,-19,16,-3);c.bezierCurveTo(17,9,3,13,-3,9);c.lineTo(-21,13);c.closePath();c.fill();
 c.strokeStyle='#b9764e';c.lineWidth=1.8;c.beginPath();c.arc(6,-3,7,.4,5.2);c.stroke();c.beginPath();c.arc(6,-3,3,0,4.6);c.stroke();line([[-3,-12],[-7,8]],'#d9a883',1.6);line([[-9,-6],[-12,9]],'#d9a883',1.6);
 c.fillStyle='#8e4a3a';c.beginPath();c.ellipse(-2,6,8,3,.1,0,TAU);c.fill()},s)}

// ---- outside -------------------------------------------------------------------------------------
const FAM={water:'#8fe0e6',beast:'#ff9d57',metal:'#ffd866',music:'#ffa3c0',wood:'#d9c08a'};
function sky(v){
 const gr=c.createLinearGradient(0,0,0,H*.72);
 gr.addColorStop(0,E('#39405f','#0b1230'));gr.addColorStop(.55,E('#7b7c94','#1c2a52'));gr.addColorStop(1,E('#b9adb0','#41507c'));
 c.fillStyle=gr;c.fillRect(v.x,0,v.w,H);
 if(UI.lift>0)alpha(UI.lift,()=>{for(let i=0;i<150;i++){const x=v.x+rnd(i)*Math.max(v.w,900)-(v.x*.03%7),y=rnd(i+500)*330,r=.6+rnd(i+900)*1.3;c.globalAlpha=UI.lift*(.45+.5*Math.abs(sin(T*.7+i)));disc(x,y,r,'#fff6dc')}
  c.globalAlpha=UI.lift;const mx=v.x+v.w*(v.moon?.12:.3),my=v.moon||108;glow(mx,my,150,'#c9d4ff',.35);c.fillStyle='#f6efd6';c.beginPath();c.arc(mx,my,26,Math.PI*.35,Math.PI*1.65);c.arc(mx+16,my,23.6,-1.75,1.75,true);c.fill()});
}
function hills(v){
 for(const [p,y,a,col,n] of [[.75,330,46,E('#8e8c9f','#1f2b52'),1],[.5,372,40,E('#74758d','#18223f'),2]]){
  c.fillStyle=col;c.beginPath();c.moveTo(v.x,H);
  for(let i=0;i<=40;i++){const x=v.x+v.w*i/40,u=x-v.x*p,edge=clamp((u-(n===1?500:760))/700,0,1);c.lineTo(x,400-(400-y+a*(sin(u*.004+n)+.5*sin(u*.011+n*2)))*edge)}
  c.lineTo(v.x+v.w,H);c.fill()}
}
function farSea(v){
 const e=Math.min(1600,v.x+v.w);if(v.x>1600)return;
 const gr=c.createLinearGradient(0,396,0,H);gr.addColorStop(0,E('#9c98a5','#3a4c7c'));gr.addColorStop(.35,E('#5f6a86','#1b2a56'));gr.addColorStop(1,E('#36415f','#0d1735'));
 c.fillStyle=gr;c.fillRect(v.x,396,e-v.x,H-396);
 const surf=g.holds.sea==='SEA'||UI.surf?1:.45;
 for(let i=0;i<26;i++){const y=404+i*i*.29,sp=6+i*.5,x0=((rnd(i)*900+T*sp*(i%2?1:-1))%900+900)%900;
  for(let k=Math.floor((v.x-x0)/900);k<=(e-v.x)/900+Math.floor((v.x-x0)/900)+1;k++){const x=x0+k*900,w=30+i*7+20*sin(T*.6+i);if(x>e||x+w<v.x)continue;alpha(.1+.16*surf*Math.abs(sin(T*.5+i*1.7)),()=>line([[x,y],[x+w*.5,y-1.5],[Math.min(e,x+w),y]],E('#d9d4d6','#a9bdf0'),1.2+i*.07))}}
 // the Teeth
 alpha(clamp(UI.lift+(UI.surf?.55:0)+(g.holds.sea==='SEA'?.25:0),.12,1),()=>{
  for(let i=0;i<7;i++){const x=-70+i*37,h=14+rnd(i+3)*26;poly([[x,424],[x+9,424-h],[x+17,424-h*.55],[x+25,424]],E('#4a5068','#0c1430'),1);
   if(g.holds.sea==='SEA'||UI.surf){const f=.5+.5*sin(T*1.8+i*1.3);alpha(.5+.4*f,()=>{for(let k=0;k<4;k++)disc(x+k*8,423-f*8*rnd(i*4+k),4+f*3,'#eef4f6',2.5+f*3)})}}});
}
function lampPost(x){const l=UI.lift;line([[x,G+4],[x,G-150]],E('#262c42','#141a30'),6);line([[x-9,G+4],[x+9,G+4]],'#20263a',7);poly([[x-10,G-150],[x+10,G-150],[x+13,G-178],[x-13,G-178]],l>.3?'#ffe3a0':E('#59607a','#3a4468'),.6);poly([[x-15,G-178],[x+15,G-178],[x,G-190]],'#20263a',.6);
 if(l>0){const on=clamp(l*2.4-(x%700)/900,0,1);glow(x,G-164,170,'#ffb648',.55*on);glow(x,G-164,40,'#fff0c0',.7*on)}}
function win(x,y,w,h,lit,cross){box(x-3,y-3,w+6,h+6,'#171c30',.8);box(x,y,w,h,lit?'#ffcf7d':E('#3f4866','#1a2344'),.7);if(cross!==0){line([[x+w/2,y],[x+w/2,y+h]],'#171c30',2.6);line([[x,y+h*.45],[x+w,y+h*.45]],'#171c30',2.6)}if(lit)UI.glows.push([x+w/2,y+h/2,w*2.4,'#ffa94d',.3])}
function door(x,w,h,col,open){box(x-w/2-6,G-h-6,w+12,h+10,'#171c30',1);box(x-w/2,G-h,w,h+4,open?'#ffcf7d':col,1);if(open)UI.glows.push([x,G-h/2,110,'#ffa94d',.35]);else{line([[x-w*.18,G-h+8],[x-w*.18,G]],'rgba(10,12,28,.35)',2);line([[x+w*.18,G-h+8],[x+w*.18,G]],'rgba(10,12,28,.35)',2);disc(x+w*.33,G-h*.45,3,'#e0b45a')}}
function house(x,w,h,col,o){o=o||{};const rh=o.roof||60,rc=o.rc||E('#3b3350','#231f3c');
 if(o.chim){box(x+w*o.chim,G-h-rh-18,20,60,E('#4a3a4e','#2a2240'),1);for(let i=0;i<5;i++){const k=(T*.13+i/5)%1;alpha((1-k)*.22,()=>disc(x+w*o.chim+10+k*36+sin(T+i)*4,G-h-rh-24-k*90,7+k*20,E('#d6cfd4','#6f7ba8')))}}
 box(x,G-h,w,h+4,col,1.8);
 if(o.gable)poly([[x-10,G-h+4],[x+w/2,G-h-rh],[x+w+10,G-h+4]],rc,2);else poly([[x-12,G-h+6],[x+16,G-h-rh],[x+w-16,G-h-rh],[x+w+12,G-h+6]],rc,2);
 c.save();c.beginPath();if(o.gable){c.moveTo(x-10,G-h+4);c.lineTo(x+w/2,G-h-rh);c.lineTo(x+w+10,G-h+4)}else{c.moveTo(x-12,G-h+6);c.lineTo(x+16,G-h-rh);c.lineTo(x+w-16,G-h-rh);c.lineTo(x+w+12,G-h+6)}c.clip();
 for(let r=0;r<rh/13;r++)for(let k=0;k<w/22+2;k++){const X=x-14+k*22+(r%2)*11,Y=G-h+4-r*13;c.strokeStyle='rgba(12,14,32,.28)';c.lineWidth=1.6;c.beginPath();c.arc(X,Y-13,11,.15,Math.PI-.15);c.stroke()}c.restore();
 if(o.timber)for(const q of o.timber)line([[x+w*q,G-h+4],[x+w*q,G]],'rgba(18,20,40,.5)',5);
 line([[x+4,G-h+9],[x+w-4,G-h+9]],'rgba(255,240,220,.13)',2)}
function sign(x,y,txt,col,w){const sw=sin(T*1.1+x)*.04;line([[x,y-12],[x+w+8,y-12]],'#171c30',4);at(x+w/2+4,y-10,()=>{box(-w/2,4,w,30,col,1);c.fillStyle='#f6ecd6';c.font='600 17px "Gowun Batang",Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,20)},1,1,sw)}
function ferry(){const j=jolt('ferry',.9),bob=sin(T*.9)*3+(g.f.tea&&g.f.phase!=='night'?0:sin(T*34)*.5)+sin(T*50)*j*2;at(790,462+bob,()=>{
 box(-62,-168,30,60,'#b5432f',1);box(-62,-168,30,12,'#1a2036',.8);
 if(!(g.f.tea&&g.f.phase!=='night'))for(let i=0;i<6;i++){const k=(T*.22+i/6)%1;alpha((1-k)*.3,()=>disc(-47+k*60,-176-k*70,7+k*22,E('#5d6076','#3a4468')))}
 box(-110,-112,190,64,E('#e2d8c6','#8f95ad'),1.4);for(let i=0;i<5;i++)win(-98+i*36,-98,22,26,1,0);
 box(30,-152,62,46,E('#d5c8b2','#858ba6'),1.2);win(48,-143,34,20,1,0);
 poly([[-170,-52],[170,-52],[140,40],[-140,40]],E('#28506b','#16304c'),1.6);line([[-164,-40],[164,-40]],'#e9dcc0',4);
 c.fillStyle='#e9dcc0';c.font='600 17px "Gowun Batang",Georgia,serif';c.textAlign='center';c.fillText('SUND',96,-18)})}
function sailboat(x){const j=jolt('mast',.6),b=sin(T*.8+2)*.018;at(x,476,()=>{line([[0,-10],[0,-300]],E('#55422f','#2c2430'),7);line([[4,-70],[104,-78]],E('#55422f','#2c2430'),6);
  c.fillStyle=E('#cfc2ae','#7a80a0');c.beginPath();c.moveTo(6,-76);c.quadraticCurveTo(54,-104,102,-84);c.quadraticCurveTo(54,-74,6,-72);c.fill();
  const sw=sin(T*2.4)*5+j*sin(T*30)*5;curve([0,-296],[-14+sw,-180],[-5+sw*.4,-60],E('#e6dcc6','#aab2d0'),2);line([[0,-292],[88,-40]],E('#3b3f55','#4b5678'),1.3);line([[0,-292],[-80,-34]],E('#3b3f55','#4b5678'),1.3);
  poly([[-96,-36],[112,-40],[86,24],[-66,24]],E('#7a3b34','#43242c'),1.4);line([[-92,-28],[108,-32]],'#e9dcc0',3)},1,1,b)}
function rowboat(x,y,occ){const b=sin(T*1.3)*2.4;at(x,y+b,()=>{
 if(occ){who('tam',-6,-2,{h:96,sit:6,w:27,dir:1,gown:0,arms:[[[9,-66],[24,-52+sin(T*2.6)*5],[36+cos(T*2.6)*7,-44+sin(T*2.6)*5]],[[-9,-66],[14,-50+sin(T*2.6)*5],[28+cos(T*2.6)*7,-40]]]});line([[28+cos(T*2.6)*7,-42],[62+cos(T*2.6)*30,14+Math.max(0,-sin(T*2.6))*-14]],'#c9a878',4)}
 line([[66,-18],[66,-58]],'#4a3626',4);box(59,-72,14,18,'#ffe3a0',.6);glow(66,-62,occ?120:80,'#ffc766',.75);
 c.fillStyle='#d8a23c';c.beginPath();c.moveTo(-74,-24);c.quadraticCurveTo(0,-6,84,-28);c.quadraticCurveTo(64,18,20,20);c.lineTo(-40,20);c.quadraticCurveTo(-68,12,-74,-24);c.fill();line([[-66,-14],[0,-2],[76,-18]],'#8d5a1e',2.5);
 c.fillStyle='#5b3a12';c.font='600 13px "Gowun Batang",Georgia,serif';c.textAlign='center';c.fillText('WREN',6,12)})}
function dog(x){const s=g.holds.dog,sl=s==='SEA',job=s==='BARK'&&g.f.phase!=='night',j=jolt('dog',.35),col=E('#4b3a3f','#3a2e3c'),br=sin(T*1.7);
 at(x,G+8,()=>{disc(0,1,58,'rgba(10,13,28,.3)',6);
  if(sl){c.fillStyle=col;c.beginPath();c.ellipse(0,-20,56,21+br*3,0,Math.PI,TAU);c.lineTo(56,0);c.lineTo(-60,0);c.fill();c.beginPath();c.ellipse(-52,-10,22,12,0,0,TAU);c.fill();poly([[-46,-19],[-34,-16],[-40,2]],'#2c2229',.6);line([[-62,-11],[-55,-10]],INK,2);disc(-73,-10,4,INK);curve([54,-6],[74,-4],[66,-16],col,7)}
  else{const up=j*8,back=job?0:12;line([[-28,-40],[-30,-2]],col,13);line([[-16,-40],[-14,-2]],col,13);line([[30,-42],[34,-2]],col,13);line([[20,-42],[20,-2]],blend(col,'#000000',.2),12);
   c.fillStyle=col;c.beginPath();c.ellipse(2,-54,46,23,0,0,TAU);c.fill();curve([44,-62],[62,-78],[60+sin(T*(job?3:9))*9,-92],col,8);
   at(-42,-76-up+back,()=>{c.fillStyle=col;c.beginPath();c.ellipse(0,0,21,18,0,0,TAU);c.fill();poly([[-10,-3],[-40,2],[-38,10],[-6,14]],col,.6);if(j>0)poly([[-34,9],[-10,12],[-30,22+j*6]],'#c2553d',.4);disc(-40,3,4.4,INK);disc(-9,-5,2.6,'#ffd866');poly([[6,-14],[22,-8],[16,16],[6,6]],'#2c2229',.6)},1,1,-j*.25);
   box(-34,-74,12,22,'#c2553d',.6)}},g.f.phase==='night'?face(x)*-1:1,1)}
function gull(x){const s=g.holds.gull,j=jolt('gull',.7);line([[x,G+6],[x,G-44]],E('#3a3444','#201d33'),17);box(x-12,G-50,24,8,E('#565066','#2e2b48'),.8);
 at(x,G-50,()=>{line([[-3,0],[-3,-9]],'#e7a13c',2.4);line([[4,0],[4,-9]],'#e7a13c',2.4);c.fillStyle='#f3efe6';c.beginPath();c.ellipse(0,-20,20,12,-.15,0,TAU);c.fill();poly([[2,-26],[34,-15],[6,-12]],'#8c93a8',.5);
  at(-14,-30,()=>{line([[4,8],[0,0]],'#f3efe6',11);disc(-1,-3,8,'#f3efe6');disc(-4,-5,1.6,INK);poly([[-7,-4],[-21,-3],[-8,0]],'#e7a13c',.2);if(j>0)poly([[-7,-1],[-18,3+j*6],[-6,3]],'#d9803f',.2)},1,1,j*.8*(s==='PURR'?.3:1))},1.12)}
function pump(x){const j=jolt('pump',.3);box(x-64,G-34,82,40,E('#5b6076','#2b3355'),1.4);box(x-58,G-34,70,7,E('#8fa5b8','#4b68a0'),.6);box(x+16,G-112,24,118,E('#2f4a4a','#1b3038'),1.2);disc(x+28,G-116,15,E('#3c5c5a','#234048'));curve([x+18,G-88],[x-14,G-92],[x-14,G-70],E('#3c5c5a','#234048'),9);curve([x+36,G-104],[x+66,G-100],[x+64,G-52],E('#20302f','#142428'),6);
 const k=(T*.45)%1;if(g.holds.pump||1){const y=k<.7?0:Math.pow((k-.7)/.3,2)*32;disc(x-14,G-66+y,2.4+(k<.7?k*2:0),'#cfeaf0')}if(j>0)alpha(j,()=>{c.strokeStyle='#cfeaf0';c.lineWidth=1.6;c.beginPath();c.ellipse(x-14,G-32,22*(1-j)+3,4*(1-j)+1,0,0,TAU);c.stroke()})}
function cock(x){const j=jolt('cock',.6);line([[x-60,G+6],[x-60,G-92]],'#4a3830',7);line([[x+60,G+6],[x+60,G-92]],'#4a3830',7);poly([[x-78,G-90],[x,G-126],[x+78,G-90]],E('#5a4038','#33283a'),1.4);line([[x-60,G-34],[x+60,G-34]],'#6b4f3c',6);box(x-58,G-6,116,8,E('#a08a58','#4b4550'),1.5);
 for(const h of [-38,34])at(x+h,G-37,()=>{c.fillStyle=h<0?'#c9b79a':'#8e6a50';c.beginPath();c.ellipse(0,-11,17,13+sin(T*1.5+h)*.8,0,0,TAU);c.fill();poly([[13,-14],[24,-24],[18,-7]],h<0?'#b3a084':'#7a5a42',.5)});
 at(x-2,G-37,()=>{c.fillStyle='#c2553d';c.beginPath();c.ellipse(0,-17-j*3,16,18+sin(T*1.5)*1,0,0,TAU);c.fill();for(let i=0;i<4;i++)curve([10,-20],[28,-44+i*7],[30+i*2,-22+i*8],['#2f5d5a','#e0b04a','#1f4a58','#d9803f'][i],4);
  at(-6,-30-j*9,()=>{disc(0,0,8,'#d9803f');poly([[-5,-6],[-6,-14],[-1,-9],[1,-15],[4,-9],[7,-12],[6,-4]],'#e2422c',.2);poly([[-7,-1],[-15,2],[-6,4]],'#ffd866',.2);line([[-5,-1],[-1,0]],INK,1.6)},1,1,g.f.phase==='night'||!j?.5:0)})}
function gate(x){ // gatehouse with the arch under it; x is the middle of the opening
 const col=E('#4a4e68','#252d50');c.fillStyle=col;c.beginPath();c.moveTo(x-170,G+4);c.lineTo(x-170,G-236);c.lineTo(x+84,G-236);c.lineTo(x+84,G+4);c.lineTo(x+56,G+4);c.lineTo(x+56,G-126);c.arc(x,G-126,56,0,Math.PI,true);c.lineTo(x-56,G+4);c.closePath();c.fill();
 for(let i=0;i<34;i++){const X=x-160+rnd(i)*225,Y=G-226+rnd(i+70)*215;if(Math.abs(X+9-x)<72&&Y>G-198)continue;box(X,Y,20,9,'rgba(14,18,40,.16)',1)}
 for(let i=0;i<6;i++)box(x-172+i*45,G-256,26,24,col,1);win(x-140,G-190,26,40,g.f.phase==='night'||g.f.dawn);
 // the tin cock
 const s=UI.t,a=sin(s*.5)+.5*sin(s*1.27),j=jolt('vane',.6);line([[x-110,G-236],[x-110,G-292]],'#20263a',5);at(x-110,G-298,()=>{poly([[-34,4],[-22,-9],[12,-8],[20,-24],[31,-20],[28,-6],[14,8],[-14,9]],'#d8b25a',.5);poly([[-34,4],[-42,-20],[-20,-7]],'#b98f3c',.5);poly([[18,-24],[21,-33],[26,-26],[31,-31],[31,-20]],'#c2553d',.2);disc(24,-18,1.8,INK)},(a>0?1:-1)*Math.max(.25,Math.min(1,Math.abs(a)*1.6)),1+j*.12)}
function tower(x){const col=E('#53536e','#2a3158');poly([[x-88,G+4],[x-70,60],[x+70,60],[x+88,G+4]],col,2);for(let i=0;i<46;i++){const Y=80+rnd(i+20)*380,X=x-72+rnd(i+90)*130;box(X,Y,17,8,'rgba(14,18,40,.15)',1)}
 box(x-82,46,164,18,E('#3f4260','#20274a'),1.2);poly([[x-90,48],[x,-60],[x+90,48]],E('#3b3350','#231f3c'),2);
 // the lit window, and whoever is in it
 const wy=118;c.fillStyle='#171c30';c.beginPath();c.moveTo(x-29,wy+72);c.lineTo(x-29,wy+22);c.arc(x,wy+22,29,Math.PI,0);c.lineTo(x+29,wy+72);c.fill();c.fillStyle='#ffcf7d';c.beginPath();c.moveTo(x-24,wy+68);c.lineTo(x-24,wy+22);c.arc(x,wy+22,24,Math.PI,0);c.lineTo(x+24,wy+68);c.fill();UI.glows.push([x,wy+34,120,'#ffa94d',.4]);
 if(g.f.phase!=='night'&&g.scene!=='tower')maritShadow(x,wy+68,1);
 win(x-10,262,20,34,0,0);
 const open=g.f.open;box(x-86,G-128,58,134,'#171c30',1);box(x-80,G-122,46,126,'#5a3a2c',1);for(const y of [-100,-26])box(x-80,G+y,46,6,'#20263a',.5);
 const j=jolt('knocker',.4);c.strokeStyle='#d8b25a';c.lineWidth=3.6;c.beginPath();c.arc(x-57,G-62-j*6*Math.abs(sin(T*20)),8,0,TAU);c.stroke();disc(x-57,G-71,4,'#d8b25a');
 if(open){box(x+34,G-122,46,126,'#171c30',1);box(x+38,G-118,38,122,'#ffcf7d',1);for(let i=0;i<6;i++)box(x+38,G-12-i*17,38,6,'#b9763a',.6);UI.glows.push([x+57,G-60,120,'#ffa94d',.35])}
}
function maritShadow(x,y,s){at(x,y,()=>{poly([[-9,0],[-7,-26],[7,-26],[9,0]],'#3a1c28',.3);disc(0,-33,7,'#3a1c28');disc(-5,-38,3.4,'#3a1c28');line([[7,-22],[12,-15],[4,-16]],'#3a1c28',3.4);box(3,-20,6,5,'#f4ead2',.2)},s)}
function fogLayer(v,k,y,hgt,a,sp){if(a<=.01)return;
 for(let i=0;i<9;i++){const span=1900,x=((i*span/9+T*sp+k*333)%span+span)%span-380+v.x*(1-1)-0,X=v.x-300+((x-v.x*.25)%span+span)%span*((v.w+700)/span*1),yy=y+sin(T*.13+i*2+k)*16,r=200+rnd(i+k*10)*170;
  const gr=c.createRadialGradient(X,yy,0,X,yy,r);const col=E('190,184,192','190,184,192');gr.addColorStop(0,`rgba(196,190,198,${a})`);gr.addColorStop(1,'rgba(196,190,198,0)');c.save();c.translate(0,yy);c.scale(1,hgt/r);c.translate(0,-yy);c.fillStyle=gr;c.fillRect(X-r,yy-r,2*r,2*r);c.restore()}}
function quay(v){
 const night=g.f.phase==='night',seven=g.f.phase==='seven',fog=1-UI.lift,vis=(a,b)=>b>v.x-60&&a<v.x+v.w+60;
 sky(v);hills(v);farSea(v);
 // roofs further up the hill
 for(let i=0;i<20;i++){const x=1580+i*150+rnd(i)*50-(v.x-1500)*.12*-1*.6,h=150+Math.min(i,13)*14+rnd(i+40)*40;if(!vis(x,x+140))continue;const w=88+rnd(i+9)*46,col=E('#646680','#1d2649');box(x,G-h,w,h,col,1.5);poly([[x-7,G-h+3],[x+w/2,G-h-44],[x+w+7,G-h+3]],E('#56566f','#182040'),1.5);if(rnd(i+77)>.4)box(x+w*.36,G-h+16,13,17,E('#d9ab78','#ffcf7d'),.6)}
 fogLayer(v,1,400,110,.42*fog,9);
 if(UI.light>0&&!night){const lx=mix(-20,90,clamp(UI.light,0,1))+sin(T*.4)*12;alpha(clamp(UI.light,0,1),()=>{glow(lx,408,90,'#ffd27a',.7);glow(lx,408,16,'#fff4d0',1)})}
 if(vis(600,980))ferry();if(vis(1060,1330))sailboat(night?1165:1200);
 // pier and quay
 if(vis(0,1660)){const wood=E('#4d4350','#2a2843');for(let i=0;i<11;i++){const x=56+i*84;line([[x,G+6],[x,H-26]],E('#332e40','#191a30'),11)}
  box(40,G,880,16,wood,1);for(let i=0;i<30;i++)line([[44+i*30,G+3],[44+i*30,G+14]],'rgba(10,12,28,.35)',1.6);
  line([[60,G],[60,G-58],[60,G]],E('#332e40','#191a30'),8);line([[60,G-52],[290,G-52]],E('#5d5262','#34324f'),4);line([[175,G],[175,G-54]],E('#5d5262','#34324f'),5);line([[290,G],[290,G-54]],E('#5d5262','#34324f'),5);
  // steps down to the water, where the sea is
  for(let i=0;i<4;i++)box(306+i*3,G+12+i*17,54-i*3,8,wood,.8);
  box(905,G,700,70,E('#454a62','#232b4c'),1.6);for(let i=0;i<44;i++){box(912+rnd(i)*660,G+12+rnd(i+60)*46,26,10,'rgba(14,18,40,.17)',1)}
  box(900,G-3,720,11,E('#666b84','#343e66'),1)}
 if(vis(1560,4400))box(1590,G-3,2760,H-G+20,E('#343a54','#171e3c'),1);
 if(vis(1560,4400)){for(let i=0;i<150;i++){const x=1610+rnd(i)*2680,y=G+14+rnd(i+200)*110;if(vis(x,x+30))box(x,y,24+rnd(i+9)*14,6,'rgba(255,240,225,.05)',.8)}box(1590,G-3,2760,10,E('#5c617b','#2b3560'),1)}
 // notice, berth
 if(vis(880,980)){line([[925,G],[925,G-96]],'#3a2e34',7);box(895,G-118,62,48,E('#e2d8c0','#a4a5b8'),1);for(let i=0;i<4;i++)line([[903,G-108+i*9],[(i===3?930:949),G-108+i*9]],'#4a4456',2)}
 c.fillStyle=E('#cfc6ba','#a9b2d0');c.font='600 19px "Gowun Batang",Georgia,serif';c.textAlign='center';c.textBaseline='alphabetic';c.fillText('WREN',1340,G+38);
 if(!night){c.strokeStyle='#c9a878';c.lineWidth=3.4;for(let i=0;i<4;i++){c.beginPath();c.ellipse(1300,G-2-i*3.4,17-i,5,0,0,TAU);c.stroke()}}
 if(vis(1020,1100))gull(1060);
 for(const x of [1665,2350,2790,3530])if(vis(x-180,x+180))lampPost(x);
 // the street
 if(vis(1690,1990)){house(1700,250,165,E('#7d5a50','#46344a'),{chim:.68,rc:E('#4e3444','#2a2039')});door(1770,54,112,'#a5532f');win(1836,G-104,84,58,1);for(let i=0;i<4;i++)disc(1850+i*19,G-52,8,night?'#c98438':'#dccfb4',6);sign(1812,G-134,'Bakery','#a5532f',92)}
 if(vis(2030,2330)){house(2040,290,205,E('#5d6350','#333a48'),{chim:.12,gable:1,roof:86,timber:[.33,.66]});door(2170,58,116,'#2f5d5a');win(2066,G-104,60,54,1);win(2236,G-104,60,54,1);win(2088,G-184,36,38,0);win(2166,G-250,30,34,1);sign(2206,G-140,'The Patient Eel','#2f5d5a',138)}
 if(vis(2390,2560))pump(2480);if(vis(2580,2760))cock(2670);
 if(vis(2850,3060)){house(2865,130,262,E('#6b5a72','#39325a'),{gable:1,roof:92,chim:.74});door(2930,50,108,'#6a4a68');win(2950+12,G-90,22,34,1,0);win(2886,G-190,34,42,0);win(2942,G-190,34,42,0);
  win(2912,G-282,36,42,1);if(!night&&!seven){at(2930,G-240,()=>{disc(0,-9,8,'#5a2c22');poly([[-9,0],[-6,-4],[6,-4],[9,0]],'#5a2c22',.2)})}}
 if(vis(3090,3400)){gate(3290)}
 if(vis(3570,3840)){house(3580,240,170,E('#806a4a','#474054'),{roof:64,rc:E('#3f4a4a','#232c42')});door(3650,52,112,'#355a4a');win(3706,G-108,44,56,1);win(3764,G-108,44,56,1);box(3688,G-262,24,34,'#5a4a3a',1);poly([[3680,G-260],[3700,G-284],[3720,G-260]],'#2a2f44',.8);disc(3700,G-244,7,'#d8b25a');sign(3700,G-138,'School','#355a4a',88)}
 if(vis(3900,4180))tower(4020);
 // people and beasts of the street
 const ids=new Set(S.spots(g).map(s=>s.id));
 if(ids.has('osk'))who('osk',610,G+8,{dir:face(610)});
 if(vis(1400,1660))dog(1530);
 if(!g.f.dawn){line([[3252,G+6],[3282,G-176]],'#8a6a48',6);line([[3300,G-176],[3330,G+6]],'#8a6a48',6);for(let i=1;i<9;i++)line([[3252+i*3.4,G+6-i*20],[3330-i*3.4,G+6-i*20]],'#8a6a48',4.5);
  who('fenn',3291,G-92,{dir:face(3290),arms:[[[10,-84],[22,-98],[20,-122]],[[-10,-84],[-14,-64],[-6,-50]]],hold:()=>line([[0,8],[2,-30]],'#c9a878',3)});}
 else if(night)who('fenn',3420,G+8,{dir:face(3420),hold:()=>line([[0,16],[4,-92]],'#c9a878',3)});
 if(night){if(UI.boat<1)rowboat(mix(-260,1335,1-Math.pow(1-UI.boat,2)),mix(470,546,Math.min(1,UI.boat*1.4)),1);
  else{rowboat(1335,546,0);who('tam',1335,G+8,{dir:face(1335)})}
  const mx=1415;who('marit',mx,G+8,{dir:-1,hold:cupShape,arms:[[[11,-84],[22,-66],[24,-74]],[[-11,-84],[-12,-60],[-6,-48]]]});
  who('nele',1255,G+8,{dir:face(1255),coat:'#efe6d6'})}
 if(seven)who('nele',1395,G+8,{dir:face(1395)});
}
function quayFront(v){
 const fog=1-UI.lift;
 // the pier end is thick with it
 if(v.x<700)alpha(fog,()=>{c.save();c.translate(-80,440);c.scale(1,.62);const gr=c.createRadialGradient(0,0,60,0,0,700);gr.addColorStop(0,'rgba(196,190,198,.92)');gr.addColorStop(.45,'rgba(196,190,198,.55)');gr.addColorStop(1,'rgba(196,190,198,0)');c.fillStyle=gr;c.fillRect(-800,-900,1700,1400);c.restore()});
 fogLayer(v,2,500,90,.26*fog,-14);fogLayer(v,3,300,80,.13*fog,6);
 if(UI.lift>0&&v.x<1620)alpha(UI.lift,()=>{for(const x of [785,1335,1665])for(let i=0;i<7;i++)alpha(.24-.03*i,()=>line([[x-14+sin(T*2+i)*6,553+i*7],[x+14+sin(T*2.3+i)*6,553+i*7]],'#ffc766',3))});
}

// ---- inside --------------------------------------------------------------------------------------
function room(w,wall,floor,o){o=o||{};const top=o.top||96;c.fillStyle='#0b0f1f';c.fillRect(-3000,-10,7000,H+20);
 if(o.slope)poly([[0,G+10],[0,280],[150,top],[w-150,top],[w,280],[w,G+10]],wall,1.5);else box(0,top,w,G+10-top,wall,1.5);
 box(-8,G+6,w+16,40,floor,1.5);for(let i=0;i<w/70;i++)line([[i*70+20,G+10],[i*70+10,G+44]],'rgba(10,10,24,.25)',2);
 if(!o.slope)box(0,G-6,w,12,'rgba(14,14,30,.28)',1);if(o.beams)for(let i=0;i<w/150;i++)box(40+i*150,top-4,24,24,'#2e211f',1)}
function exit(x,tw){box(x-34,G-134,68,142,'#171c30',1);box(x-28,G-128,56,134,E('#8b8a9e','#22305c'),1);UI.glows.push([x,G-60,90,E('#9a98b0','#3a4c8c'),.16])}
const lamp=(x,y,r)=>{line([[x,90],[x,y-16]],'#1b1a28',2.4);poly([[x-18,y],[x-9,y-16],[x+9,y-16],[x+18,y]],'#d9803f',.5);disc(x,y+3,6,'#fff0c0');UI.glows.push([x,y+6,r||230,'#ffb45c',.42])};
const IN={
 bakery(w){const n=g.f.phase==='night';room(w,'#8a5a44','#4e342c',{beams:1});exit(60);
  // oven
  c.fillStyle='#5b3a34';c.beginPath();c.moveTo(330,G+8);c.lineTo(330,250);c.arc(430,250,100,Math.PI,0);c.lineTo(530,G+8);c.fill();for(let i=0;i<30;i++){const X=338+rnd(i)*166,Y=190+rnd(i+30)*270;box(X,Y,20,8,'rgba(255,220,190,.07)',.8)}
  c.fillStyle='#1c0f12';c.beginPath();c.moveTo(376,330);c.lineTo(376,285);c.arc(430,285,54,Math.PI,0);c.lineTo(484,330);c.fill();const f=.75+.2*sin(T*7)+.1*sin(T*17);for(let i=0;i<5;i++)disc(392+i*19,322,13,n?'#c98438':'#eadcc0',9);UI.glows.push([430,312,150*f+40,'#ff8a3c',.5*f]);
  for(const y of [190,250]){box(600,y,180,8,'#3e2822',.8);for(let i=0;i<6;i++)c.globalAlpha=1,disc(618+i*28,y-9,13,n?'#c98438':'#eadcc0',9)}
  box(545,G-70,96,78,'#2b2a38',1.2);box(552,G-76,84,8,'#1a1a26',.6);disc(570,G-34,9,'#ff8a3c');
  // kettle
  const j=jolt('kettle',.8);at(592+sin(T*44)*j*1.6,G-78,()=>{c.fillStyle='#4d7f8a';c.beginPath();c.ellipse(0,-17,23,19,0,0,TAU);c.fill();curve([-14,-32],[0,-58],[14,-32],'#1f2a36',4);poly([[18,-18],[40,-34],[36,-22],[20,-8]],'#4d7f8a',.4);disc(0,-37-j*3,4,'#1f2a36');for(let i=0;i<4;i++){const k=(T*.6+i/4)%1;alpha((1-k)*.4,()=>disc(42+k*16,-36-k*54,4+k*13,'#fff3e2'))}});
  // sack and cat
  poly([[206,G+8],[212,G-46],[290,G-46],[298,G+8]],'#d9c8a4',2.4);line([[226,G-22],[276,G-22]],'#a08c62',2);const pj=jolt('cat',1.2);at(250,G-46,()=>{const col='#d9803f',b=sin(T*2)*1.4;c.fillStyle=col;c.beginPath();c.ellipse(4,-12,34,15+b,0,0,TAU);c.fill();curve([36,-8],[54,2],[44,14+sin(T*1.4)*6],col,7);at(-28,-19,()=>{disc(0,0,13,col);poly([[-11,-7],[-10,-20],[-2,-12]],col,.2);poly([[3,-12],[10,-19],[11,-6]],col,.2);line([[-8,-1],[-3,0]],INK,1.8);line([[3,0],[8,-1]],INK,1.8);disc(0,4,1.8,'#7a2f28')},1,1,pj*.12*sin(T*30));for(const k of [-6,4,14])line([[k,-25-b],[k+3,-17]],'#a5562a',3)});
  lamp(300,150);who('berit',430,G+8,{dir:face(430)});if(g.f.tea&&g.f.phase==='eve')who('osk',725,G+8,{dir:face(725),hold:cupShape,arms:[[[13,-85],[24,-68],[20,-84]],[[-13,-85],[-17,-62],[-12,-46]]]})},
 inn(w){const n=g.f.phase==='night';room(w,'#4d5a48','#3a2a26',{beams:1});exit(60);
  box(262,148,410,38,'#6b4a34',1.4);c.fillStyle='#26150e';c.font='700 18px "Gowun Batang",Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('bell dead ahead, and the surf on your right',467,168);line([[352,186],[352,G]],'#4e3526',9);
  // fire
  box(380,330,110,150,'#3c3540',1.4);c.fillStyle='#160f16';c.beginPath();c.moveTo(396,G+8);c.lineTo(396,390);c.arc(435,390,39,Math.PI,0);c.lineTo(474,G+8);c.fill();for(let i=0;i<5;i++){const h=26+14*sin(T*(6+i)+i*2);poly([[408+i*12,G+4],[414+i*12,G-h],[421+i*12,G+4]],['#ff8a3c','#ffd866','#e2422c'][i%3],0)}UI.glows.push([435,G-30,210,'#ff8a3c',.4+.06*sin(T*9)]);
  // Jory
  const s=g.holds.box,play=s!==null||1,q=sin(T*2.6)*.5+.5;box(226,G-36,46,44,'#5a3d2c',1);who('jory',248,G+8,{sit:6,eyes:'shut',lean:sin(T*1.3)*3,arms:[[[12,-84],[26,-66],[30+q*10,-58]],[[-12,-84],[-22,-66],[-16-q*8,-56]]]});
  at(252,G-54,()=>{const e=20+q*14;box(-e-8,-22,12,40,'#c2553d',.4);box(e-4,-22,12,40,'#c2553d',.4);for(let i=0;i<8;i++){const x0=mix(-e+4,e-4,i/8),x1=mix(-e+4,e-4,(i+1)/8);poly([[x0,-19],[(x0+x1)/2,-22],[x1,-19],[x1,15],[(x0+x1)/2,18],[x0,15]],i%2?'#f0e2c4':'#d8c49c',0)}for(let i=0;i<4;i++)disc(e+2,-14+i*8,2,'#ffd866')});
  // tables
  for(const [x,ww] of [[640,150],[820,96]]){box(x-ww/2,G-58,ww,9,'#6b4a34',.8);line([[x-ww/2+14,G-50],[x-ww/2+8,G+6]],'#5a3d2c',7);line([[x+ww/2-14,G-50],[x+ww/2-8,G+6]],'#5a3d2c',7)}
  for(let i=0;i<41;i++){const r=i<14?0:i<26?1:i<36?2:3,k=i-[0,14,26,36][r],x=574+r*5.2+k*10.2,y=G-59-r*15;alpha(.75,()=>poly([[x,y-14],[x+8.4,y-14],[x+7.4,y],[x+1,y]],'#cfe3da',0));if(i%3===0)line([[x+2,y-4],[x+6,y-4]],'#c98a2b',2)}
  who('pell',n?690:560,G+8,n?{dir:face(690)}:{sit:8,dir:1});box(540,G-32,38,40,'#5a3d2c',1);
  who('hanne',790-26,G+8,{dir:face(780)});poly([[816,G-74],[828,G-74],[826,G-59],[818,G-59]],'#cfe3da',0);
  lamp(210,170,190);lamp(730,170)},
 house(w){const n=g.f.phase==='night',sl=S.asleep(g)&&!n;room(w,'#6f5a78','#43323f');exit(60);
  for(let i=0;i<60;i++){const X=130+(i%12)*62+(Math.floor(i/12)%2)*31,Y=130+Math.floor(i/12)*62;alpha(.13,()=>{disc(X,Y,5,'#f3dcc0');disc(X,Y+9,2.5,'#f3dcc0',5)})}
  // clock
  const j=jolt('clock',.25);box(196,G-262,68,270,'#5a3324',1.2);poly([[190,G-258],[230,G-292],[270,G-258]],'#4a281c',1);disc(230,G-222,26,'#f0e4c8');const m=n?-1+UI.after*.5:-10,hr=(240+m*.5)*Math.PI/180-Math.PI/2,mn=m*6*Math.PI/180-Math.PI/2+(n?0:j*.03);line([[230,G-222],[230+cos(hr)*12,G-222+sin(hr)*12]],INK,3.4);line([[230,G-222],[230+cos(mn)*20,G-222+sin(mn)*20]],INK,2.4);
  box(208,G-182,44,132,'#1c1218',.8);const sw=sin(T*Math.PI/ (S.SOUNDS&&1.1))*.2;at(230,G-182,()=>{line([[0,0],[0,98]],'#d8b25a',3);disc(0,102,11,'#d8b25a')},1,1,sw);
  // stairs
  for(let i=0;i<8;i++){const sj=i===2?jolt('stair',.4):0;box(640+i*29,G-22-i*36+sj*4,262-i*29,40+i*36,i===2?(g.holds.stair==='CREAK'||1?'#8f5f42':'#7a4f38'):i%2?'#6b4532':'#754c37',.9);line([[640+i*29,G-22-i*36+sj*4],[669+i*29,G-22-i*36+sj*4]],'rgba(255,225,190,.25)',2)}
  line([[648,G-70],[866,G-341]],'#3e261c',7);for(let i=0;i<8;i++)line([[655+i*29,G-22-i*36],[655+i*29,G-74-i*36.5]],'#3e261c',3.6);
  // scarf: all over the house
  c.strokeStyle='#d1a13c';c.lineWidth=13;c.lineCap='butt';c.beginPath();c.moveTo(452,G-40);c.bezierCurveTo(500,G+30,560,G+14,600,G+20);c.bezierCurveTo(640,G+30,560,G+44,480,G+32);c.bezierCurveTo(380,G+20,340,G+40,330,G+2);c.stroke();c.setLineDash([9,13]);c.strokeStyle='#c2553d';c.stroke();c.setLineDash([]);
  for(const x of [330,574]){poly([[x-28,G-14],[x+28,G-14],[x+20,G+20],[x-20,G+20]],'#a5814e',1);for(let i=0;i<4;i++)disc(x-15+i*10,G-16,9,i%2?'#d1a13c':'#c2553d')}
  if(g.f.phase!=='seven'){box(396,G-104,14,112,'#4a281c',1);box(400,G-44,62,10,'#4a281c',1);line([[456,G-36],[458,G+6]],'#4a281c',6);
  who('dorthe',424,G+8,{sit:2,eyes:sl?'shut':'open',lean:sl?-4:2,dir:1,arms:[[[12,-80],[24,-62],[34,-58+(sl?6:sin(T*7)*2)]],[[-10,-80],[8,-60],[30,-54]]]});line([[448,G-62],[472,G-44]],'#f0e4c8',2.4);line([[474,G-64],[450,G-42]],'#f0e4c8',2.4)}
  lamp(520,170)},
 attic(w){const n=g.f.phase!=='eve';room(w,'#5b5a7c','#3e3140',{slope:1,top:110});box(40,G-20,64,28,'#3e261c',1);line([[52,G-18],[52,G-60]],'#3e261c',5);line([[92,G-18],[92,G-60]],'#3e261c',5);line([[52,G-58],[92,G-58]],'#3e261c',5);
  // window with the tower in it
  box(382,196,150,158,'#2a2440',1);c.save();c.beginPath();c.rect(390,204,134,142);c.clip();const gr=c.createLinearGradient(0,204,0,346);gr.addColorStop(0,E('#4a5070','#0f1838'));gr.addColorStop(1,E('#a9a1aa','#2c3a68'));c.fillStyle=gr;c.fillRect(390,204,134,142);
  poly([[462,350],[467,236],[495,236],[500,350]],E('#4d4d68','#20274a'),.8);poly([[461,238],[481,212],[501,238]],'#332d48',.8);box(472,244,18,25,'#ffcf7d',.4);if(g.f.phase!=='night')maritShadow(481,269,.52);for(let i=0;i<5;i++)poly([[388+i*22,350],[388+i*22,322+rnd(i)*14],[400+i*22,308+rnd(i)*14],[412+i*22,324],[412+i*22,350]],E('#3f4260','#182040'),.6);UI.glows.push([481,256,46,'#ffa94d',.5]);c.restore();line([[457,204],[457,346]],'#2a2440',5);line([[390,268],[524,268]],'#2a2440',5);
  // bed
  box(286,G-86,12,94,'#6b4532',1);box(486,G-58,12,66,'#6b4532',1);box(292,G-40,200,26,'#e9dcc6',1.4);
  if(!n){at(340,G-34,()=>who('nele',0,0,{h:84,dir:face(350)}))}
  poly([[326,G-48],[490,G-46],[492,G-8],[322,G-8]],'#b5563f',2);for(let i=0;i<4;i++)for(let k=0;k<2;k++)box(334+i*38,G-42+k*17,17,12,k%2?'#d9a13c':'#e8cfa4',.8);
  box(540,G-40,36,48,'#6b4532',1);disc(558,G-56,7,'#ffe3a0',9);box(552,G-48,12,10,'#d8b25a',.4);UI.glows.push([558,G-56,170,'#ffb45c',.45]);
  // drawings on the wall: a yellow boat, more than once
  for(const [x,y,r] of [[190,250,-.06],[258,232,.05],[222,318,.03]])at(x,y,()=>{box(-24,-19,48,38,'#efe6d6',.7);poly([[-14,4],[14,2],[8,11],[-9,11]],'#d8a23c',.4);line([[0,4],[0,-10]],'#5b3a12',1.6);line([[-19,13],[-8,10],[2,14],[12,10],[20,13]],'#4d7f8a',1.8)},1,1,r)},
 school(w){room(w,'#7a6a4c','#4a3828');exit(60);box(150,170,210,112,'#5a4030',1);box(158,178,194,96,'#243c38',1);c.fillStyle='rgba(240,236,220,.85)';c.font='600 16px "Gowun Batang",Georgia,serif';c.textAlign='left';c.textBaseline='alphabetic';c.fillText('Write out neatly:',172,206);c.fillText('It isn’t eight yet.',172,232);c.fillText(g.f.phase==='night'?'It is eight.':'It isn’t eight yet.',172,256);
  win(420,180,54,84,0);win(690,180,54,84,0);
  box(268,G-62,128,9,'#5a3d2c',.8);line([[280,G-54],[278,G+6]],'#4a3022',7);line([[386,G-54],[388,G+6]],'#4a3022',7);for(let i=0;i<9;i++)box(350+rnd(i)*5,G-70-i*8,36,7,['#a5532f','#2f5d5a','#c9a24c'][i%3],.5);
  who('amsel',322,G+2,{dir:face(322)});box(268,G-62,128,9,'#5a3d2c',.8);
  // piano
  const j=UI.playing?Math.abs(sin(T*7)):jolt('piano',.5);box(520,G-150,140,158,'#3a2230',1.2);box(514,G-156,152,10,'#4d2f3e',.8);box(516,G-82,148,14,'#4d2f3e',.8);box(522,G-88,136,8,'#f3ead6',.4);for(let i=0;i<16;i++)if(![2,6,9,13].includes(i))box(529+i*8,G-88,4,5,'#171018',0);
  if(g.holds.piano!=='A')box(588,G-88,7,8,'#9a8f9c',0);line([[540,G-140],[640,G-140],[640,G-98],[540,G-98],[540,G-140]],'rgba(216,178,90,.5)',2);poly([[562,G-136],[618,G-136],[616,G-100],[564,G-100]],'#efe6d6',.6);for(let i=0;i<4;i++)line([[568,G-129+i*7],[612,G-129+i*7]],'#8a8190',1.2);
  box(556,G-28,60,8,'#4d2f3e',.6);line([[566,G-22],[564,G+6]],'#3a2230',5);line([[606,G-22],[608,G+6]],'#3a2230',5);if(j>0&&UI.playing)for(let i=0;i<3;i++){const k=(T*.5+i/3)%1;alpha(1-k,()=>note(560+i*34+sin(T*2+i)*8,G-160-k*80))}
  lamp(500,160)},
 tower(w){const n=g.f.phase==='night';room(w,'#5a5670','#3a3040',{top:60});for(let i=0;i<50;i++)box(20+rnd(i)*640,80+rnd(i+50)*370,28,12,'rgba(14,16,36,.14)',1);exit(60);
  // window
  c.fillStyle='#2a2440';c.beginPath();c.moveTo(566,350);c.lineTo(566,220);c.arc(615,220,49,Math.PI,0);c.lineTo(664,350);c.fill();c.save();c.beginPath();c.moveTo(574,342);c.lineTo(574,220);c.arc(615,220,41,Math.PI,0);c.lineTo(656,342);c.clip();const gr=c.createLinearGradient(0,180,0,342);gr.addColorStop(0,E('#5a5f7c','#0f1838'));gr.addColorStop(1,E('#c3b8bc','#2c3a68'));c.fillStyle=gr;c.fillRect(570,175,90,170);if(UI.light>0)alpha(clamp(UI.light,0,1),()=>{glow(604,306,44,'#ffc766',.9);disc(604,306,2.6,'#fff4d0')});box(570,318,90,30,E('#5f6a86','#1b2a56'),.5);c.restore();
  // bell and rope
  const sw=UI.swing*sin((T-UI.swingT)*3)*.42;at(470,-10,()=>{c.fillStyle='#8d6a34';c.beginPath();c.moveTo(-34,0);c.bezierCurveTo(-52,60,-66,104,-96,132);c.lineTo(96,132);c.bezierCurveTo(66,104,52,60,34,0);c.fill();line([[-88,122],[88,122]],'#c79a4c',5);line([[-62,92],[62,92]],'#c79a4c',2.5);line([[0,120],[0,146]],'#3a2a1c',7);disc(0,150,12,'#3a2a1c')},1,1,sw);
  const pull=UI.swing*(sin((T-UI.swingT)*3)*30);line([[470,120],[470,G-60+pull]],'#c9a878',5);box(462,G-150+pull,16,62,'#c2553d',1);disc(470,G-56+pull,8,'#c9a878');box(0,50,700,14,'#2e211f',1);
  if(!n){const sv=g.f.phase==='seven';who('marit',sv?512:250,G+8,sv?{dir:-1,lean:-7,arms:[[[11,-84],[22,-92],[29,-100]],[[-10,-84],[16,-78],[30,-86]]]}:{dir:face(250),hold:cupShape,arms:[[[12,-86],[20,-68],[9,-72]],[[-11,-86],[-4,-64],[8,-66]]]})}
  lamp(330,190)}
};
function note(x,y){disc(x,y,5,'#ffa3c0',4);line([[x+4.4,y],[x+4.4,y-19],[x+11,y-14]],'#ffa3c0',2.2)}

// ---- the lettering of sounds -----------------------------------------------------------------------
function words(){for(const w of UI.words){const k=(T-w.t)/w.d;if(k<0||k>1)continue;const s=S.SOUNDS[w.id],size=w.size*(k<.12?.5+k/.12*.5:1),a=(k<.65?1:1-(k-.65)/.35)*w.a;
 c.save();c.globalAlpha=clamp(a,0,1);c.font=`${size}px "Bagel Fat One","Arial Black",sans-serif`;c.textAlign='left';c.textBaseline='middle';c.lineJoin='round';const txt=s.word;let tot=0;const ws=[...txt].map(ch=>{const m=c.measureText(ch).width;tot+=m;return m});let x=w.x-tot/2;const y0=w.y-k*(s.fam==='beast'?20:46);
 if(w.lo!==undefined)x=clamp(x,w.lo+8,Math.max(w.lo+8,w.hi-tot-8));else if(w.x>UI.left-10&&w.x<UI.left+UI.vw+10)x=clamp(x,UI.left+8,Math.max(UI.left+8,UI.left+UI.vw-tot-8));
 [...txt].forEach((ch,i)=>{const p=i/txt.length,wob=s.fam==='water'?sin(T*3+i*.7)*size*.16:s.fam==='music'?-sin(p*Math.PI)*size*.35+sin(T*4+i)*2:s.fam==='wood'?(i%2?2:-2):s.fam==='metal'?sin(T*38+i*2)*1.1*(1-k):0,rot=s.fam==='beast'?(rnd(i+3)-.5)*.35-.05:s.fam==='wood'?(i%2?.07:-.07):0;
  c.save();c.translate(x+ws[i]/2,y0+wob);c.rotate(rot);c.lineWidth=size*.24;c.strokeStyle='rgba(17,21,42,.92)';c.strokeText(ch,-ws[i]/2,0);c.fillStyle=FAM[s.fam];c.fillText(ch,-ws[i]/2,0);c.restore();x+=ws[i]});c.restore()}
 // the bits that fly between a thing and the shell
 for(const p of UI.sparks){const k=clamp((T-p.t)/p.d,0,1);if(k<=0||k>=1)continue;const e=k*k*(3-2*k),x=mix(p.x0,p.x1,e)+sin(k*6+p.r)*p.w*(1-k),y=mix(p.y0,p.y1,e)-sin(k*Math.PI)*p.h;c.globalAlpha=1-Math.pow(k,6);disc(x,y,p.s,FAM[p.fam]);c.globalAlpha=1}
}
// where a thing's sound seems to come from
const MOUTH={fog:[130,300],sea:[330,520],ferry:[760,250],gull:[1040,375],mast:[1200,250],dog:[1470,370],pump:[2466,385],cock:[2665,370],vane:[3180,150],knocker:[3962,380],cat:[232,360],kettle:[620,335],box:[252,350],stair:[720,380],clock:[230,235],piano:[590,290],cup:[262,360],bell:[470,140]};
const mouth=t=>{if(g.f.phase==='night'){if(t==='fog'&&UI.boat>=1)return [1345,330];if(t==='cup')return [1415,350];if(t==='mast')return [1165,250]}if(t==='cup'&&g.f.phase==='seven')return [545,350];return MOUTH[t]};
function marker(s){if(!s)return;const TOP={fog:330,sea:430,osk:310,ferry:240,notice:320,gull:355,mast:230,berth:410,dog:350,bakery:308,inn:300,pump:320,cock:318,house:320,vane:112,fenn:170,school:308,knocker:320,tower:320,cup:320,nele:350,out:310,cat:365,berit:315,kettle:320,box:320,beam:140,pell:320,hanne:315,clock:160,dorthe:315,stair:400,bed:370,amsel:310,piano:290,bell:250};
 let y=TOP[s.id]||320;if(g.f.phase==='night'&&s.id==='fog')y=315;if(g.f.phase==='night'&&s.id==='fenn')y=300;const x=s.id==='pell'&&g.f.phase!=='night'?570:s.id==='cup'&&g.f.phase==='seven'?512:s.id==='cup'&&g.f.phase==='night'?1415:s.id==='osk'&&0?0:s.x;const b=sin(T*4)*4;
 c.fillStyle='#fff6df';c.strokeStyle='rgba(17,21,42,.9)';c.lineWidth=4;c.lineJoin='round';c.beginPath();c.moveTo(x-9,y-14+b);c.lineTo(x+9,y-14+b);c.lineTo(x,y+b);c.closePath();c.stroke();c.fill()}

let grain=null;
function makeGrain(){const n=document.createElement('canvas');n.width=n.height=220;const x=n.getContext('2d'),d=x.createImageData(220,220);for(let i=0;i<d.data.length;i+=4){const v=128+(Math.random()-.5)*90;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=26}x.putImageData(d,0,0);return n}
// One picture. px,py: canvas size in real pixels.
function frame(ctx,px,py,ui,game,story){
 c=ctx;UI=ui;g=game;S=story;T=ui.t;UI.glows=[];
 const out=g.scene==='quay',y0=out?0:g.scene==='tower'?22:62,k=py/(out?H:g.scene==='tower'?500:462),vw=px/k,W=S.SCENES[g.scene].w;UI.vw=vw;UI.k=k;
 const cam=vw>=W?(W-vw)/2:clamp(ui.cam-vw/2,0,W-vw);UI.left=cam;const v={x:cam,w:vw};
 c.setTransform(k,0,0,k,-cam*k,-y0*k);c.globalAlpha=1;c.globalCompositeOperation='source-over';
 if(g.scene==='quay')quay(v);else IN[g.scene](W);
 for(const q of UI.glows)glow(...q);
 if(!UI.hideYou){const rowing=0;you()}
 if(g.scene==='quay')quayFront(v);
 if(!UI.busy)marker(UI.focus);
 words();
 c.setTransform(1,0,0,1,0,0);
 if(!grain)grain=c.createPattern(makeGrain(),'repeat');c.fillStyle=grain;c.globalCompositeOperation='overlay';c.fillRect(0,0,px,py);c.globalCompositeOperation='source-over';
 if(UI.black>0){c.fillStyle=`rgba(8,11,24,${UI.black})`;c.fillRect(0,0,px,py)}
}
// The crossing home, behind the last words.
function crossing(ctx,px,py,ui,game,story){
 c=ctx;UI=ui;g=game;S=story;T=ui.t;UI.glows=[];const k=py/H,vw=px/k;c.setTransform(k,0,0,k,0,0);c.globalAlpha=1;UI.lift=1;const v={x:0,w:vw,moon:290};sky(v);
 const far=1/(1+ui.away*.05),hx=vw*.72,hy=404;c.fillStyle='#16204a';c.beginPath();c.moveTo(0,hy);c.lineTo(hx-260*far-60,hy);c.quadraticCurveTo(hx,hy-190*far,hx+330*far+60,hy);c.lineTo(vw,hy);c.lineTo(vw,H);c.lineTo(0,H);c.fill();
 for(let i=0;i<15;i++){const x=hx+(i-7)*30*far,y=hy-6-(10+30*Math.max(0,1-Math.abs(i-8)/7))*far*(.4+rnd(i));glow(x,y,26*far+5,'#ffb648',.7);disc(x,y,1+1.6*far,'#fff0c0')}
 const gr=c.createLinearGradient(0,hy,0,H);gr.addColorStop(0,'#2c3c70');gr.addColorStop(1,'#0a1230');c.fillStyle=gr;c.fillRect(0,hy,vw,H-hy);
 for(let i=0;i<60;i++){const q=rnd(i),y=hy+4+q*q*190,w=14+q*90,x=((rnd(i+70)*vw*1.3+T*(5+q*22))%(vw*1.3))-90;alpha(.12+.2*Math.abs(sin(T*.8+i)),()=>line([[x,y],[x+w/2,y-1.5-q*2],[x+w,y]],'#a9bdf0',1+q*1.6))}
 for(let i=0;i<9;i++)alpha(.3-.03*i,()=>line([[hx-20*far+sin(T*1.7+i)*7,hy+8+i*9],[hx+20*far+sin(T*2+i)*7,hy+8+i*9]],'#ffc766',2.4));
 // the rail, and you
 const b=sin(T*.9)*3;c.setTransform(k,0,0,k,0,b*k);box(-20,G+48,vw+40,120,'#16304c',1);line([[-20,G-10],[vw+20,G-10]],'#e9dcc0',6);line([[-20,G+20],[vw+20,G+20]],'#b9b09c',3);for(let i=0;i<vw/90+1;i++)line([[i*90+10,G-8],[i*90+10,G+50]],'#b9b09c',4);
 const X=vw*.3,l=clamp(ui.listen,0,1);person(X,G+58,{coat:'#c98a2b',skin:SK[4],hat:'bowler',hatc:'#2a2233',hair:'#2a1d18',w:28,h:128,dir:1,legs:'#3b3040',buttons:'#5b3a12',eyes:l>.8?'shut':'open',arms:[[[12,-92],[mix(24,27,l),mix(-72,-88,l)],[mix(30,12,l),mix(-66,-108,l)]],[[-12,-92],[-15,-68],[-10,-52]]],hold:()=>{if(ui.listen>0)shellShape(3,-2,.62)}});
 c.setTransform(1,0,0,1,0,0);if(!grain)grain=c.createPattern(makeGrain(),'repeat');c.fillStyle=grain;c.globalCompositeOperation='overlay';c.fillRect(0,0,px,py);c.globalCompositeOperation='source-over';
 if(UI.black>0){c.fillStyle=`rgba(8,11,24,${UI.black})`;c.fillRect(0,0,px,py)}
}
function icon(ctx,w,h,full){c=ctx;c.setTransform(w/60,0,0,h/46,0,0);c.clearRect(0,0,60,46);shellShape(32,26,1.35,full)}
root.Draw={frame,crossing,icon,mouth,FAM,H,G};
})(this);
