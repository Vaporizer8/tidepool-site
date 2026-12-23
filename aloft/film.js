// Aloft: a short film drawn in code. Everything is a pure function of the time t (seconds),
// so the scrubber can jump anywhere. Logical canvas is 960×540.
(function(){
'use strict';
const W=960,H=540,TOTAL=128;

// ---------- small helpers ----------
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const lerp=(a,b,k)=>a+(b-a)*k;
const ease=k=>{k=clamp(k,0,1);return k*k*(3-2*k);};
const span=(t,a,b)=>clamp((t-a)/(b-a),0,1);
function hex(h){return[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];}
function mix(a,b,k){if(typeof a==='string')a=hex(a);if(typeof b==='string')b=hex(b);return[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];}
const rgb=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
// colour along a list of [stop, hex] keys
function ramp(keys,k){for(let i=1;i<keys.length;i++){if(k<=keys[i][0]){const a=keys[i-1],b=keys[i];return mix(a[1],b[1],(k-a[0])/(b[0]-a[0]));}}return hex(keys[keys.length-1][1]);}
function bez(p0,p1,p2,p3,u){const v=1-u;return[v*v*v*p0[0]+3*v*v*u*p1[0]+3*v*u*u*p2[0]+u*u*u*p3[0],v*v*v*p0[1]+3*v*v*u*p1[1]+3*v*u*u*p2[1]+u*u*u*p3[1]];}
function heading(f,t){const a=f(t),b=f(t+0.02);return Math.atan2(b[1]-a[1],b[0]-a[0]);}
function hash(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);}

// ---------- the swift ----------
// Seen from below: a sickle. +x is forward. flap in [-1,1].
const INK='#17161c';
function swift(g,x,y,s,ang,flap,col=INK,alpha=1){
  const sp=1-0.32*(flap+1)/2, sw=0.15*flap;
  g.save();g.translate(x,y);g.rotate(ang);g.scale(s,s);g.globalAlpha*=alpha;g.fillStyle=col;
  g.beginPath(); // body and forked tail
  g.moveTo(6,0);g.quadraticCurveTo(5.6,-1.7,3,-1.9);g.lineTo(-4,-1.4);g.lineTo(-8.5,-3.2);g.lineTo(-6.2,0);g.lineTo(-8.5,3.2);g.lineTo(-4,1.4);g.lineTo(3,1.9);g.quadraticCurveTo(5.6,1.7,6,0);g.fill();
  for(const d of[-1,1]){ // wings: long swept scythes
    g.beginPath();g.moveTo(2.6,1.2*d);
    g.quadraticCurveTo(5+sw*6,(9*sp)*d,-4+sw*10,(18*sp)*d);
    g.quadraticCurveTo(-1,(8*sp)*d,-1.6,1.4*d);g.closePath();g.fill();
  }
  g.restore();
}
// wing beat: bursts of fast flapping, then glides
function flapAt(t,i,busy=0.6){const ph=(t*0.45+hash(i)*3)%1;return ph<busy?Math.sin((t+i)*2*Math.PI*6.5):0.15;}

// ---------- the street ----------
const R=rng(11);
const BRICK=['#7a3b2a','#8a4a32','#5e3326','#9a5a3c','#6b4232','#7d4a3a','#a0644a','#5a3a30'];
const houses=[];
{let x=-1100;
 while(x<1700){const w=Math.round(84+R()*40),h=Math.round(170+R()*90);
  const types=['roof','step','neck','bell','roof','roof'];
  const hs={x,w,h,type:types[(R()*types.length)|0],brick:BRICK[(R()*BRICK.length)|0],roof:R()<0.6?'#3a2b27':'#3b4046',win:[]};
  houses.push(hs);x+=w;}
 // the nest house sits around x=0
 const nest=houses.find(o=>o.x<=20&&o.x+o.w>20);nest.type='roof';nest.h=230;nest.roof='#3a2b27';nest.brick='#7a3b2a';
 for(const o of houses){const floors=Math.max(2,Math.floor((o.h-40)/56)),n=Math.max(2,Math.floor(o.w/36));
  for(let f=0;f<floors;f++)for(let i=0;i<n;i++){const gap=o.w/n;o.win.push({x:o.x+gap*(i+0.5)-8,y:-o.h+26+f*56,w:16,h:30,lit:R(),warm:R()});}
  if(o.type==='roof')o.hole=o.x+o.w*(0.3+R()*0.4);}
 nest.hole=20;}
const NEST=houses.find(o=>o.hole===20);
const HOLE=[20,-NEST.h-6];
const otherHoles=houses.filter(o=>o.type==='roof'&&o!==NEST&&Math.abs(o.x)<500).map(o=>[o.hole,-o.h-6]);

function gablePath(g,o){const{x,w,h}=o,t=-h;g.beginPath();g.moveTo(x,0);g.lineTo(x,t);
  if(o.type==='step'){const n=4,sw=w/(2*n+1),sh=16;for(let i=0;i<n;i++){g.lineTo(x+sw*i,t-sh*(i+1));g.lineTo(x+sw*(i+1),t-sh*(i+1));}
    g.lineTo(x+w-sw*n,t-sh*(n+1)+sh);g.lineTo(x+w-sw*n,t-sh*n);for(let i=n-1;i>=0;i--){g.lineTo(x+w-sw*i,t-sh*(i+1));g.lineTo(x+w-sw*i,t-sh*i);} }
  else if(o.type==='neck'){const n=w*0.28;g.quadraticCurveTo(x+n*0.6,t-4,x+n,t-24);g.lineTo(x+n,t-62);g.lineTo(x+w/2,t-80);g.lineTo(x+w-n,t-62);g.lineTo(x+w-n,t-24);g.quadraticCurveTo(x+w-n*0.6,t-4,x+w,t);}
  else if(o.type==='bell'){g.bezierCurveTo(x+w*0.05,t-40,x+w*0.3,t-30,x+w*0.32,t-70);g.quadraticCurveTo(x+w/2,t-92,x+w*0.68,t-70);g.bezierCurveTo(x+w*0.7,t-30,x+w*0.95,t-40,x+w,t);}
  else g.lineTo(x+w,t);
  g.lineTo(x+w,0);g.closePath();}
// d: 0 = golden evening, 1 = night
function street(g,d){
  const night=[22,26,48];
  g.fillStyle=rgb(mix('#4a3f3a',night,d*0.8));g.fillRect(-1400,0,3400,900);
  for(const o of houses){
    if(o.type==='roof'){ // tiled roof slope seen from the street
      g.fillStyle=rgb(mix(o.roof,night,d*0.8));g.beginPath();g.moveTo(o.x-3,-o.h);g.lineTo(o.x+o.w+3,-o.h);g.lineTo(o.x+o.w-8,-o.h-58);g.lineTo(o.x+8,-o.h-58);g.closePath();g.fill();
      g.strokeStyle=rgb(mix('#1d1513',night,d*0.6),0.6);g.lineWidth=1;
      for(let r=1;r<6;r++){const y=-o.h-r*10.5;g.beginPath();g.moveTo(o.x+r*1.5-2,y);g.lineTo(o.x+o.w-r*1.5+2,y);g.stroke();}
      if(o.hole!==undefined){g.fillStyle='#0a0808';g.beginPath();g.ellipse(o.hole,-o.h-6,6.5,4.2,0,0,7);g.fill();}
    }
    gablePath(g,o);g.fillStyle=rgb(mix(o.brick,night,d*0.75));g.fill();
    g.fillStyle=rgb(mix('#e9e1cf',night,d*0.8));g.fillRect(o.x,-o.h-3,o.w,4); // cornice / gutter
    for(const wn of o.win){
      const on=d>0.25&&wn.lit<(d-0.25)*1.3;
      g.fillStyle=rgb(mix('#efe7d4',night,d*0.8));g.fillRect(wn.x-2,wn.y-2,wn.w+4,wn.h+4);
      g.fillStyle=on?rgb(mix('#ffcf73','#ffe9b8',wn.warm)):rgb(mix(mix('#4b6475','#c98a55',(1-d)*0.45),night,d*0.7));
      g.fillRect(wn.x,wn.y,wn.w,wn.h);
      if(on){g.fillStyle='rgba(255,200,110,0.12)';g.fillRect(wn.x-6,wn.y-6,wn.w+12,wn.h+12);}
    }
  }
}
function duskSky(g,d){ // d 0 golden, 1 night
  const gr=g.createLinearGradient(0,0,0,H);
  gr.addColorStop(0,rgb(mix('#5c7fa8','#0a1430',d)));gr.addColorStop(0.55,rgb(mix('#e9b48a','#3a3560',d)));gr.addColorStop(1,rgb(mix('#ffcf8c','#7a4a58',d)));
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  stars(g,clamp((d-0.55)*2,0,1),0.6);
}
const STARS=(()=>{const r=rng(5),a=[];for(let i=0;i<220;i++)a.push([r()*W,r()*H,r()*1.3+0.3,r()]);return a;})();
function stars(g,a,ymax=1,t=0){if(a<=0)return;for(const[x,y,s,p]of STARS){if(y>H*ymax)continue;const tw=0.7+0.3*Math.sin(t*2+p*40);g.fillStyle=`rgba(255,250,235,${a*tw*(1-y/(H*ymax))*0.9})`;g.fillRect(x,y,s,s);}}
function cam(g,cx,cy,z){g.translate(W/2,H*0.55);g.scale(z,z);g.translate(-cx,-cy);}

// a screaming party: n swifts racing along the street
function party(g,t,t0,dur,x0,x1,y0,n,dir,seed){
  const u=(t-t0)/dur;if(u<-0.2||u>1.3)return;
  for(let i=0;i<n;i++){
    const f=tt=>{const uu=(tt-t0)/dur-i*0.035;return[lerp(x0,x1,uu)+18*Math.sin(uu*11+i),y0+26*Math.sin(uu*7+i*0.9+seed)+((i*37)%5)*6];};
    const p=f(t);swift(g,p[0],p[1],0.75,heading(f,t),flapAt(t,i+seed,0.8));
  }
}

// ---------- scenes ----------
function sTitle(g,t){
  duskSky(g,0.45);
  g.save();cam(g,40,-350,0.75);street(g,0.45);g.restore();
  for(let i=0;i<9;i++){const a=t*0.5+i*0.7,r=60+i*18;const f=tt=>[480+Math.cos(tt*0.5+i*0.7)*r*1.6,120+Math.sin(tt*0.9+i)*r*0.35];
    const p=f(t);swift(g,p[0],p[1],0.55,heading(f,t),flapAt(t,i,0.4));}
  const k=ease(span(t,0.6,2.2));
  g.fillStyle=`rgba(255,247,230,${k})`;g.textAlign='center';
  g.font='600 92px Fraunces, Georgia, serif';g.fillText('Aloft',W/2,282);
  g.font='400 20px "Work Sans", system-ui, sans-serif';g.fillStyle=`rgba(255,240,215,${ease(span(t,1.6,3))*0.9})`;
  g.fillText('a short film about a swift that does not land',W/2,322);
}
function sRoof(g,t){ // 7–23: the first flight
  const d=0.25+span(t,7,23)*0.15;duskSky(g,d);
  // low sun glow
  const sg=g.createRadialGradient(130,470,10,130,470,380);sg.addColorStop(0,'rgba(255,214,140,0.55)');sg.addColorStop(1,'rgba(255,214,140,0)');g.fillStyle=sg;g.fillRect(0,0,W,H);
  g.save();const cx=lerp(0,50,span(t,7,23));cam(g,cx,lerp(-215,-195,span(t,7,23)),2.2);street(g,d);
  // chick peeks, then drops out
  const peek=t<16.6?ease(span(t,8.2,9.4))*(0.7+0.3*Math.sin(t*1.7)):1;
  if(t<17.05){g.fillStyle='#211d22';g.beginPath();g.arc(HOLE[0]-1,HOLE[1]+1+(1-peek)*4,3.2,0,7);g.fill();
    if(peek>0.4){g.fillStyle='#d8d3cb';g.beginPath();g.arc(HOLE[0]+0.5,HOLE[1]+3.2,1.2,0,7);g.fill();g.fillStyle='#fff';g.fillRect(HOLE[0]-2.4,HOLE[1]-0.4,0.9,0.9);}}
  party(g,t,11.8,2.6,-420,520,-290,8,1,0);
  party(g,t,14.6,2.2,560,-420,-300,6,-1,3);
  if(t>=17){const f=tt=>{const u=ease((tt-17)/3.6);return bez([HOLE[0],HOLE[1]],[30,-120],[200,-90],[440,-380],u);};
    const p=f(t),u=(t-17)/3.6;
    const fl=u<0.12?-1:Math.sin(t*2*Math.PI*8);
    if(u<1.2)swift(g,p[0],p[1],0.7*(u<0.12?0.6+u*3.3:1),heading(f,t),fl);}
  g.restore();
}
const PLAIN=(()=>{const r=rng(21),a=[];for(let i=0;i<500;i++){const z=Math.pow(r(),1.8);a.push([r()*W*1.6-W*0.3,z,r(),r()]);}return a;})();
const CLOUDS=(()=>{const r=rng(31),a=[];for(let i=0;i<26;i++)a.push([r()*W*1.3-80,r()*36-18,18+r()*28]);return a;})();
function cloudBand(g,y,alpha,col){if(y<-80||y>H+80)return;g.fillStyle=rgb(col,alpha);for(const[x,dy,r]of CLOUDS){g.beginPath();g.ellipse(x,y+dy,r*2.2,r*0.7,0,0,7);g.fill();}}
function sAscent(g,t){ // 23–37: twilight ascent to about 2.5 km
  const k=span(t,23,37),a=2500*ease(span(t,23.8,35.5));
  const d=0.45+k*0.5;
  const gr=g.createLinearGradient(0,0,0,H);
  gr.addColorStop(0,rgb(mix('#2c4a7c','#050b22',k)));gr.addColorStop(0.65,rgb(mix('#c98f86','#283461',k)));gr.addColorStop(0.82,rgb(mix('#ffbf7a','#b66a4e',k)));gr.addColorStop(1,rgb(mix('#ffd9a0','#5a3046',k)));
  g.fillStyle=gr;g.fillRect(0,0,W,H);stars(g,clamp(k*1.4-0.3,0,1),0.7,t);
  // the plain far below with its towns lighting up
  const hy=470-a*0.03;
  g.fillStyle=rgb(mix('#3c3346','#0c0d1c',k));g.fillRect(0,hy,W,H-hy);
  const lights=clamp(a/600,0,1)*clamp(k*2,0,1);
  for(const[x,z,r,c]of PLAIN){if(r>0.5+lights*0.5)continue;const y=hy+3+z*(H-hy);const xx=W/2+(x-W/2)*(0.3+z*0.9);
    g.fillStyle=`rgba(255,${190+c*50|0},${110+c*60|0},${lights*(0.4+0.6*c)})`;g.fillRect(xx,y,1+z*1.6,1+z*1.6);}
  // the home street drops away below
  if(a<900){g.save();const z=1.6/(1+a/180);g.translate(W/2,330+a*0.55);g.scale(z,z);g.translate(-60,0);street(g,0.55+k*0.3);g.restore();}
  cloudBand(g,272-(900-a)*0.45,0.55,mix('#f2b79a','#38406a',k));
  cloudBand(g,272-(1600-a)*0.45,0.6,mix('#f6c7a8','#4a4f7c',k));
  // swift in the middle, flapping less as it climbs
  const f=tt=>[W*0.45+30*Math.sin(tt*0.6),270+12*Math.sin(tt*1.1)-8*Math.sin(tt*0.37)];
  const p=f(t);swift(g,p[0],p[1],3.4,-Math.PI/2-0.25+0.15*Math.sin(t*0.6),flapAt(t,2,a>2200?0.2:0.5));
  // altimeter
  const ax=870,y0=470,y1=90;g.strokeStyle='rgba(255,245,225,0.5)';g.lineWidth=1.5;g.beginPath();g.moveTo(ax,y0);g.lineTo(ax,y1);g.stroke();
  g.font='13px "Work Sans", system-ui, sans-serif';g.textAlign='right';g.fillStyle='rgba(255,245,225,0.7)';
  for(let m=0;m<=2500;m+=500){const y=lerp(y0,y1,m/2500);g.fillRect(ax-6,y,12,1.5);g.fillText(m===0?'0 m':m.toLocaleString('en')+' m',ax-12,y+4);}
  const ya=lerp(y0,y1,a/2500);g.fillStyle='#f5c400';g.beginPath();g.moveTo(ax+4,ya);g.lineTo(ax+16,ya-7);g.lineTo(ax+16,ya+7);g.fill();
  g.textAlign='left';g.fillText(Math.round(a/10)*10+' m',ax+20,ya+4);
}
// ---------- the map ----------
const MK=6.8,COSL=Math.cos(30*Math.PI/180),MX0=292,MY0=12;
const proj=(lon,lat)=>[MX0+(lon+22)*MK*COSL,MY0+(62-lat)*MK];
let LANDPATH=null;
function landPath(){if(LANDPATH||!window.LAND)return LANDPATH;const p=new Path2D();
  for(const ring of window.LAND){let any=false;for(let i=0;i<ring.length;i+=2){if(ring[i]>-80&&ring[i]<100&&ring[i+1]>-40&&ring[i+1]<80){any=true;break;}}if(!any)continue;
    for(let i=0;i<ring.length;i+=2){const[x,y]=proj(ring[i],ring[i+1]);i?p.lineTo(x,y):p.moveTo(x,y);}p.closePath();}
  return LANDPATH=p;}
function route(pts){ // Catmull-Rom through lon/lat points, sampled densely in screen space
  const P=pts.map(([lo,la])=>proj(lo,la)),out=[];
  for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)];
    for(let s=0;s<20;s++){const u=s/20,u2=u*u,u3=u2*u;out.push([0,1].map(j=>0.5*(2*p1[j]+(-p0[j]+p2[j])*u+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*u2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*u3)));}}
  out.push(P[P.length-1]);const L=[0];for(let i=1;i<out.length;i++)L.push(L[i-1]+Math.hypot(out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]));
  return{pts:out,L,len:L[L.length-1]};}
const HOME=[5.2,52.1];
const SOUTH=route([HOME,[2.6,47.6],[-1.5,42.6],[-4.2,37.2],[-6,31.5],[-5,24],[-3,16],[1,10],[8,5.5],[14,1.5],[20,-1.5]]);
const WINTER=route([[20,-1.5],[24,0.5],[26,-3.5],[21,-5.5],[17,-2],[22,1.5],[25,-2],[20,-1.5]]);
const NORTH=route([[20,-1.5],[12,4],[2,6],[-8,7.5],[-13,13],[-12,22],[-9,31],[-5,38],[0,45],[HOME[0],HOME[1]]]);
function drawRoute(g,R,p,style,w){if(p<=0)return null;const end=p*R.len;g.strokeStyle=style;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(R.pts[0][0],R.pts[0][1]);
  let i=1;for(;i<R.pts.length&&R.L[i]<=end;i++)g.lineTo(R.pts[i][0],R.pts[i][1]);
  let head=R.pts[R.pts.length-1],ang=0;
  if(i<R.pts.length){const k=(end-R.L[i-1])/(R.L[i]-R.L[i-1]);head=[lerp(R.pts[i-1][0],R.pts[i][0],k),lerp(R.pts[i-1][1],R.pts[i][1],k)];ang=Math.atan2(R.pts[i][1]-R.pts[i-1][1],R.pts[i][0]-R.pts[i-1][0]);}
  else{const n=R.pts.length;ang=Math.atan2(R.pts[n-1][1]-R.pts[n-2][1],R.pts[n-1][0]-R.pts[n-2][0]);}
  g.lineTo(head[0],head[1]);g.stroke();return[head,ang];}
function mapBase(g,t){
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#10303d');gr.addColorStop(1,'#0b2430');g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.strokeStyle='rgba(255,255,255,0.05)';g.lineWidth=1;for(let lat=-10;lat<=60;lat+=10){const y=proj(0,lat)[1];g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  const lp=landPath();if(lp){g.fillStyle='#2e4b43';g.fill(lp);g.strokeStyle='rgba(220,235,220,0.25)';g.lineWidth=0.8;g.stroke(lp);}
  // the equator, the Sahara, the forest
  const eq=proj(0,0)[1];g.setLineDash([4,6]);g.strokeStyle='rgba(245,196,0,0.25)';g.beginPath();g.moveTo(0,eq);g.lineTo(W,eq);g.stroke();g.setLineDash([]);
  g.font='italic 14px Fraunces, Georgia, serif';g.textAlign='center';g.fillStyle='rgba(235,225,200,0.45)';
  let p=proj(8,23);g.fillText('Sahara',p[0],p[1]);p=proj(22,-6.5);g.fillText('Congo basin',p[0],p[1]+10);
  g.font='12px "Work Sans", system-ui, sans-serif';g.textAlign='left';g.fillStyle='rgba(235,225,200,0.5)';g.fillText('equator',8,eq-5);
  p=proj(HOME[0],HOME[1]);g.fillStyle='#f5c400';g.beginPath();g.arc(p[0],p[1],3.5,0,7);g.fill();
  g.fillStyle='rgba(255,240,200,0.85)';g.font='13px "Work Sans", system-ui, sans-serif';g.fillText('the roof',p[0]+8,p[1]-6);
}
function mapSwift(g,h,t){if(!h)return;swift(g,h[0][0],h[0][1],1.1,h[1],flapAt(t,4,0.7),'#fff7e0');}
function sMapSouth(g,t){mapBase(g,t);const p=ease(span(t,38,52));const h=drawRoute(g,SOUTH,p,'rgba(245,196,0,0.9)',2.2);mapSwift(g,h,t);}
function sMapNorth(g,t){mapBase(g,t);drawRoute(g,SOUTH,1,'rgba(245,196,0,0.25)',1.6);drawRoute(g,WINTER,1,'rgba(245,196,0,0.2)',1.2);
  const h=drawRoute(g,NORTH,ease(span(t,72,80)),'rgba(245,196,0,0.9)',2.2);mapSwift(g,h,t);}
function sYears(g,t){mapBase(g,t);
  drawRoute(g,SOUTH,1,'rgba(245,196,0,0.2)',1.4);drawRoute(g,WINTER,1,'rgba(245,196,0,0.15)',1.1);drawRoute(g,NORTH,1,'rgba(245,196,0,0.2)',1.4);
  const a=ease(span(t,95.5,99.2)),b=span(t,99.2,101.6),c=ease(span(t,101.6,104.6));
  let h=drawRoute(g,SOUTH,a,'rgba(255,224,120,0.95)',2.2);
  if(b>0){const hw=drawRoute(g,WINTER,b,'rgba(255,224,120,0.8)',1.6);h=hw||h;}
  if(c>0)h=drawRoute(g,NORTH,c,'rgba(255,224,120,0.95)',2.2);
  mapSwift(g,h,t);}
// ---------- over the forest ----------
const CB=(()=>{const r=rng(41),a=[];for(let i=0;i<5;i++){const x=r()*1300-100,ps=[];for(let j=0;j<16;j++)ps.push([(r()-0.5)*190*(1-j/22),-j*16-r()*10,30+r()*36*(1-j/24)]);a.push({x,base:330+r()*40,ps,v:6+r()*10});}return a;})();
const CANOPY=[0,1,2].map(l=>{const r=rng(51+l),a=[];for(let x=-60;x<W*2+60;x+=14+r()*20)a.push([x,r()*22+l*10,18+r()*22-l*3]);return a;});
const BUGS=(()=>{const r=rng(61),a=[];for(let i=0;i<170;i++)a.push([r(),r(),r(),r()]);return a;})();
function sForest(g,t){ // 53–71: ten months compressed; days and nights roll by
  const ph=((t-53)/3.6+0.62)%1; // 0 midnight, .25 dawn, .5 noon, .75 dusk
  const day=clamp(Math.sin((ph-0.25)*2*Math.PI)*1.6+0.35,0,1);
  const top=ramp([[0,'#05081a'],[0.22,'#1b2448'],[0.3,'#e08c6a'],[0.4,'#6f9fc8'],[0.6,'#6f9fc8'],[0.7,'#d9825e'],[0.78,'#1d2147'],[1,'#05081a']],ph);
  const bot=ramp([[0,'#0b1028'],[0.22,'#3a3554'],[0.3,'#ffc48a'],[0.4,'#cfe2ea'],[0.6,'#d9e7e4'],[0.7,'#ffb37a'],[0.78,'#3a2f50'],[1,'#0b1028']],ph);
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,rgb(top));gr.addColorStop(1,rgb(bot));g.fillStyle=gr;g.fillRect(0,0,W,H);
  stars(g,1-day*1.6,0.8,t);
  // lightning at night, at fixed moments
  const flashSlot=Math.floor(t*3),flash=hash(flashSlot)>0.9&&day<0.4?(1-(t*3-flashSlot)):0;
  // storm towers
  for(const c of CB){const x=((c.x-(t-53)*c.v)%1300+1300)%1300-150;
    const lit=mix(mix('#2a2f4a','#f4efe8',day),'#ffffff',flash*0.6),shade=mix(mix('#151a30','#9aa6b8',day),'#ccccdd',flash*0.4);
    for(const[dx,dy,r]of c.ps){g.fillStyle=rgb(shade,0.95);g.beginPath();g.arc(x+dx+6,c.base+dy+6,r,0,7);g.fill();}
    for(const[dx,dy,r]of c.ps){g.fillStyle=rgb(lit,0.9);g.beginPath();g.arc(x+dx,c.base+dy,r*0.88,0,7);g.fill();}
    g.strokeStyle=rgb(shade,0.25);g.lineWidth=1;for(let i=0;i<14;i++){const rx=x-80+i*12;g.beginPath();g.moveTo(rx,c.base+20);g.lineTo(rx-14,c.base+150);g.stroke();}
    if(flash>0&&hash(flashSlot+c.x)>0.5){g.strokeStyle=`rgba(255,255,240,${flash})`;g.lineWidth=2;g.beginPath();let lx=x,ly=c.base+20;g.moveTo(lx,ly);for(let i=0;i<6;i++){lx+=(hash(flashSlot*7+i)-0.5)*40;ly+=22;g.lineTo(lx,ly);}g.stroke();}
  }
  if(flash>0){g.fillStyle=`rgba(220,225,255,${flash*0.18})`;g.fillRect(0,0,W,H);}
  // insects lifted by the storms
  for(const[a,b,c,e]of BUGS){const x=(a*W+Math.sin(t*0.7+e*30)*40+(t-53)*-12+W)%W,y=150+b*230+Math.sin(t*1.3+c*20)*20;g.fillStyle=`rgba(${day>0.5?'30,30,30':'220,220,210'},${0.25+0.5*day})`;g.fillRect(x,y,1.6,1.6);}
  // swifts: hunting by day, high and gliding at night
  for(let i=0;i<4;i++){const hi=1-day;const f=tt=>[480+Math.sin(tt*0.42+i*1.7)*380+Math.sin(tt*1.3+i)*60,250-hi*90+Math.sin(tt*0.9+i*2.3)*70+i*14];
    const p=f(t);swift(g,p[0],p[1],i===0?1.5:1.0-hi*0.3,heading(f,t),flapAt(t,i,0.5*day+0.15),rgb(mix('#16151b','#070710',1-day)));}
  // rainforest canopy
  for(let l=0;l<3;l++){const col=mix(['#24402a','#1a3322','#11261a'][l],'#03070a',1-day);g.fillStyle=rgb(col);
    const off=((t-53)*(8+l*10))%(W);g.beginPath();g.moveTo(0,H);for(const[x,dy,r]of CANOPY[l]){const xx=x-off;if(xx<-60||xx>W+60)continue;g.moveTo(xx+r,438+dy+l*16);g.arc(xx,438+dy+l*16,r,0,7);}
    g.fill();g.fillRect(0,452+l*16,W,H);}
}
function sReturn(g,t){ // 81–95: second summer, the young one has nowhere to go in
  const d=0.3+span(t,81,95)*0.2;duskSky(g,d);
  g.save();cam(g,lerp(80,0,span(t,81,95)),-190,1.75);street(g,d);
  party(g,t,83.5,2.6,-420,560,-300,9,1,5);
  // two adults go straight into their holes
  otherHoles.slice(0,3).forEach((h,i)=>{const t0=82.4+i*1.6,u=(t-t0)/1.8;if(u<0||u>1.05)return;
    const f=tt=>bez([h[0]+(i%2?-380:380),h[1]-160],[h[0]+(i%2?-150:150),h[1]-20],[h[0]+(i%2?-30:30),h[1]+10],h,ease((tt-t0)/1.8));
    const p=f(t);swift(g,p[0],p[1],0.7*(u>0.92?1-(u-0.92)*8:1),heading(f,t),u>0.85?-1:flapAt(t,i,0.7));});
  // the young one skims the nest hole and peels away
  if(t>88.5&&t<93.5){const f=tt=>bez([-380,-360],[-60,-180],[HOLE[0]-30,HOLE[1]+25],[420,-420],ease((tt-88.5)/4.6));const p=f(t);swift(g,p[0],p[1],0.7,heading(f,t),flapAt(t,9,0.9));}
  g.restore();
}
function sLand(g,t){ // 105–119: going in
  const d=0.5+span(t,105,119)*0.25;duskSky(g,d);
  g.save();const z=lerp(1.75,2.6,ease(span(t,106,112)));cam(g,lerp(60,HOLE[0],ease(span(t,106,112))),lerp(-190,HOLE[1]+20,ease(span(t,106,112))),z);street(g,d);
  party(g,t,105.4,2.4,560,-420,-330,6,-1,7);
  const t0=107,t1=111.6;
  if(t>=t0&&t<t1+0.4){const f=tt=>bez([480,-430],[260,-200],[HOLE[0]+70,HOLE[1]+18],[HOLE[0]+2,HOLE[1]],1-Math.pow(1-clamp((tt-t0)/(t1-t0),0,1),2));
    const p=f(t),u=(t-t0)/(t1-t0);const s=0.7*(u>1?clamp(1-(t-t1)/0.35,0,1):1);
    swift(g,p[0],p[1],s,u>0.98?Math.PI:heading(f,t),u>0.75?-1+0.4*Math.sin(t*30):flapAt(t,3,0.8));}
  g.restore();
}
function sEnd(g,t){
  g.fillStyle='#08161d';g.fillRect(0,0,W,H);stars(g,0.7,1,t);
  for(let i=0;i<5;i++){const f=tt=>[480+Math.cos(tt*0.35+i*1.3)*(300+i*30),130+Math.sin(tt*0.7+i)*40];const p=f(t);swift(g,p[0],p[1],0.5,heading(f,t),flapAt(t,i,0.4),'#2c4652');}
  const k=ease(span(t,119.4,121));g.textAlign='center';
  g.fillStyle=`rgba(255,247,230,${k})`;g.font='600 64px Fraunces, Georgia, serif';g.fillText('Aloft',W/2,250);
  g.font='18px "Work Sans", system-ui, sans-serif';g.fillStyle=`rgba(200,225,225,${k*0.85})`;
  g.fillText('Drawn in code for the Tidepool sketchbook, December 2026.',W/2,300);
  g.fillText('The swift is made up. The numbers are real; the sources are below the film.',W/2,328);
}

// ---------- the clock of the story ----------
const DAYKEYS=[[17,0],[37,1],[52,48],[71,265],[80,284],[95,300],[99.2,365+48],[101.6,365+265],[104.6,365+284],[111.6,365+299]];
function dayAt(t){if(t<DAYKEYS[0][0])return null;for(let i=1;i<DAYKEYS.length;i++){if(t<=DAYKEYS[i][0]){const a=DAYKEYS[i-1],b=DAYKEYS[i];return lerp(a[1],b[1],(t-a[0])/(b[0]-a[0]));}}return DAYKEYS[DAYKEYS.length-1][1];}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function dateOf(day){const d=new Date(Date.UTC(2025,6,25)+Math.floor(day)*864e5);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()];}
function hud(g,t){const day=dayAt(t);if(day===null||t>=119)return;
  const a=Math.min(span(t,17.2,18.2),1-span(t,118.2,119));
  g.shadowColor='rgba(0,0,0,0.45)';g.shadowBlur=6;
  g.textAlign='left';g.fillStyle=`rgba(255,247,230,${a*0.7})`;g.font='600 11px "Work Sans", system-ui, sans-serif';g.fillText('DAYS SINCE IT LAST TOUCHED ANYTHING',24,30);
  g.fillStyle=`rgba(255,247,230,${a})`;g.font='600 34px Fraunces, Georgia, serif';g.fillText(Math.floor(day).toLocaleString('en'),24,66);
  g.font='13px "Work Sans", system-ui, sans-serif';g.fillStyle=`rgba(255,247,230,${a*0.75})`;g.fillText(dateOf(day)+(day>=365?' · second year':' · first year'),24,86);
  if(t>112){const k=ease(span(t,112,113));g.fillStyle=`rgba(245,196,0,${k*a})`;g.font='600 12px "Work Sans", system-ui, sans-serif';g.fillText('LANDED',24,104);}
}

const SCENES=[[0,7,sTitle],[7,23,sRoof],[23,37,sAscent],[37,53,sMapSouth],[53,71,sForest],[71,81,sMapNorth],[81,95,sReturn],[95,105,sYears],[105,119,sLand],[119,TOTAL,sEnd]];
const CAPTIONS=[
 [7.3,12.0,'Late July, in a Dutch town. Under a roof tile, a young swift has spent six weeks being fed, and doing push-ups with its wings.'],
 [12.2,16.6,'Its parents are out with the evening screaming party: swifts racing down the street in a pack, shrieking.'],
 [17.0,22.6,'It drops out of the hole. Nobody teaches it to fly, and nobody will feed it again. From now on it is on its own.'],
 [23.3,29.6,'At dusk it climbs. A weather radar in the Netherlands has watched swifts rise to about 2.5 km at twilight, at dusk and again at dawn.'],
 [29.9,36.6,'Nobody is sure why they climb. Up there it rests on the wing. Swifts are thought to sleep in short naps while gliding, but no one has measured it yet.'],
 [37.4,44.8,'Early August. South over France, Spain and the Sahara. Swifts from northern Europe spend the winter over central Africa.'],
 [45.2,52.6,'It eats insects caught in the air, drinks rain, and never needs a branch.'],
 [53.4,61.2,'Winter, over the forests of the Congo basin, following storm fronts and the insects they lift. Days and nights go by.'],
 [61.5,70.6,'When swifts from a Swedish colony carried tiny loggers, they spent over 99% of these ten months flying. Three of them never landed at all.'],
 [71.4,80.6,'In spring, north again.'],
 [81.4,88.2,'May. The adults go back to the same roof tiles they left last summer.'],
 [88.5,94.6,'The young one has no tile yet. Swifts don’t start breeding until they are two to four years old, so it stays up.'],
 [95.3,104.6,'Another autumn south. Another winter over the forest. Another spring.'],
 [105.4,111.8,'Then, one May evening nearly two years later, it turns, folds its wings, and goes in.'],
 [112.2,118.6,'It may be the first thing it has touched since it fell out of the roof. Nobody has yet tracked a young swift through those years, so this last part is a widely made guess.']];

function render(g,t){
  t=clamp(t,0,TOTAL);
  const sc=SCENES.find(s=>t>=s[0]&&t<s[1])||SCENES[SCENES.length-1];
  g.save();sc[2](g,t);g.restore();
  hud(g,t);
  // fade through dark between scenes
  const fade=1-clamp(Math.min((t-sc[0])/(sc[0]===0?0.8:0.55),(sc[1]-t)/(sc[1]===TOTAL?1.2:0.55)),0,1);
  if(fade>0){g.fillStyle=`rgba(5,10,14,${fade})`;g.fillRect(0,0,W,H);}
}
function captionAt(t){for(const c of CAPTIONS){if(t>=c[0]&&t<c[1]){const a=Math.min(span(t,c[0],c[0]+0.4),1-span(t,c[1]-0.4,c[1]));return[c[2],a];}}return['',0];}
// events for the sound: screaming parties and thunder
const SCREAMS=[12.0,12.9,14.7,15.4,83.7,84.6,105.5,106.2];
function thunderAt(t0,t1){const out=[];for(let s=Math.ceil(t0*3);s<t1*3;s++){if(s/3>=53&&s/3<71&&hash(s)>0.9){const ph=((s/3-53)/3.6+0.62)%1;const day=clamp(Math.sin((ph-0.25)*2*Math.PI)*1.6+0.35,0,1);if(day<0.4)out.push(s/3);}}return out;}
window.FILM={W,H,TOTAL,render,captionAt,CAPTIONS,SCENES,SCREAMS,thunderAt,dayAt};
})();
