// Three pictures painted stroke by stroke with the same brush the visitor has. x runs from the middle of the
// sheet, y from the top, both in sheet heights. half = half the sheet's width. Each step is a stroke
// {m: mix, r: radius, p: points, ...}, or {dry:true}. Mixes are in the order of the tubes.
function PICTURES(half,seed){
let s=seed||7;const R=()=>(s=(s*16807)%2147483647)/2147483647,J=a=>(R()-.5)*2*a;
const T={white:0,lemon:1,golden:2,ochre:3,red:4,rust:5,magenta:6,warm:7,cool:8,green:9,black:10,clear:11};
const mix=o=>{const a=new Array(12).fill(0);for(const k in o)a[T[k]]=o[k];return a};
const blend=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
const wob=(p,a)=>p.map(q=>[q[0]+J(a),q[1]+J(a)]);
const line=(x0,y0,x1,y1,n,a)=>wob(Array.from({length:n+1},(_,i)=>[x0+(x1-x0)*i/n,y0+(y1-y0)*i/n]),a||0);
const arc=(cx,cy,rx,ry,a0,a1,rot,n)=>Array.from({length:(n||10)+1},(_,i)=>{const t=a0+(a1-a0)*i/(n||10),x=Math.cos(t)*rx,y=Math.sin(t)*ry,c=Math.cos(rot||0),d=Math.sin(rot||0);return[cx+x*c-y*d,cy+x*d+y*c]});

function lemon(){const o=[],h=half+.04;
 const wall=mix({white:20,warm:.16,rust:1,ochre:.8}),wall2=mix({white:20,warm:.5,rust:1.3,ochre:.4}),table=mix({white:9,warm:.35,rust:.5}),table2=mix({white:9,warm:.9,rust:.9});
 for(let y=.02;y<.60;y+=.05)o.push({m:blend(wall,wall2,Math.min(1,Math.max(0,1-y*1.5+J(.15)))),r:.05,p:line(-h,y,h,y+J(.015),9,.010)});
 for(let y=.615;y<1.04;y+=.045)o.push({m:blend(table,table2,Math.min(1,(y-.6)*1.6+J(.12))),r:.042,p:line(-h,y,h,y+J(.008),9,.006)});
 o.push({dry:true});
 const cx=-.05,cy=.60,rot=-.16,rx=.235,ry=.158,c=Math.cos(rot),d=Math.sin(rot),at=(a,b)=>[cx+a*c-b*d,cy+a*d+b*c];
 const sh=mix({warm:1,rust:1.3,white:2.4}),sh2=mix({warm:1,rust:1.1,ochre:.8,white:5});
 for(let i=0;i<6;i++)o.push({m:i<2?sh:blend(sh,sh2,(i-1)/4),r:.024,taper:1,p:line(-.17+i*.03,.735+i*.013,.27+i*.035,.728+i*.016,8)});
 const L=mix({lemon:6,white:1.6}),M=mix({lemon:6,golden:.35}),D=mix({lemon:4,golden:1.2,ochre:.8}),K=mix({ochre:4,golden:2,rust:.5,green:.08});
 const tone=t=>t<.35?blend(L,M,t/.35):t<.72?blend(M,D,(t-.35)/.37):blend(D,K,(t-.72)/.28);
 // the two ends first, then the body from the outside in, turning with the form
 o.push({m:M,r:.036,p:[at(.17,.0),at(.225,-.004),at(.262,-.008)]},{m:D,r:.017,p:[at(.19,.032),at(.24,.024),at(.268,.010)]},{m:M,r:.04,p:[at(-.17,.005),at(-.222,.008)]},{m:D,r:.018,p:[at(-.2,.036),at(-.235,.026)]});
 for(let i=0;i<7;i++){const v=(i-3)/3*.72,w=Math.sqrt(1-v*v)*.82;o.push({m:tone(.36+v*.5),r:.03,p:[at(-rx*w,ry*v),at(0,ry*v*1.05),at(rx*w,ry*v)]})}
 for(let ring=0;ring<5;ring++){const f=1-ring*.19,q=.027,a=Math.max(.01,rx*f-q),b=Math.max(.006,ry*f-q),n=10;
  for(let i=0;i<n;i++){const a0=i/n*2*Math.PI+ring*.2,w=ring?1+J(.07):1,e=ring?J(.02):0,p=arc(e,J(.006)*(ring>0),a*w,b*w,a0,a0+.75+R()*.5,ring?J(.12):0,7).map(z=>at(...z)),mid=a0+.5,ny=Math.sin(mid)*f,nx=Math.cos(mid)*f;
   o.push({m:tone(Math.min(1,Math.max(0,.36+ny*.5+nx*.12+J(.04)))),r:.029,p})}}
 for(let i=0;i<4;i++)o.push({m:mix({ochre:3,lemon:3,golden:1,white:1}),r:.008,taper:1,p:arc(0,0,rx*(.82-i*.03),ry*(.86-i*.05),.7+i*.1,2.2-i*.1,0,8).map(z=>at(...z))});
 o.push({m:K,r:.013,p:[at(-.258,.008),at(-.268,.009)]});
 o.push({dry:true});const W=mix({white:9,lemon:.35});
 o.push({m:W,r:.015,taper:1,p:arc(0,0,rx*.55,ry*.62,3.75,4.75,0,7).map(z=>at(...z))},{m:W,r:.008,p:[at(.035,-.098),at(.045,-.097)]});
 // a leaf, mixed from lemon and blue, no green from a tube
 const G=mix({lemon:6,cool:.55,white:1}),G2=mix({lemon:3,cool:.8,rust:.25});
 for(let i=0;i<6;i++){const t=(i-2.5)/2.5;o.push({m:t<0?blend(G,G2,.15+R()*.2):blend(G2,G,R()*.2),r:.017,taper:1,p:[[.205,.552],[.255,.505+t*.03],[.315,.468+t*.047],[.385,.45+t*.036],[.47,.462]]})}
 o.push({m:mix({lemon:5,cool:.18,white:4}),r:.005,p:[[.215,.548],[.27,.502],[.34,.466],[.44,.459]]},{m:mix({ochre:2,rust:1,green:.3}),r:.007,p:[[.196,.557],[.214,.549]]});
 return o}

function sea(){const o=[],h=half+.04,hor=.56;
 const top=mix({white:14,warm:.5,magenta:.16}),mid=mix({white:16,warm:.16,magenta:.3,rust:.2}),low=mix({white:13,golden:.7,red:.22}),glow=mix({white:10,lemon:1.1,golden:.4});
 const sky=t=>t<.45?blend(top,mid,t/.45):t<.8?blend(mid,low,(t-.45)/.35):blend(low,glow,(t-.8)/.2);
 for(let i=0;i<15;i++){const t=i/14;o.push({m:sky(t),r:.034,p:line(-h,.01+t*(hor-.03),h,.01+t*(hor-.03)+J(.01),10,.007)})}
 // clouds dragged into the wet sky, lit from below
 for(let k=0;k<6;k++){const x=J(half*.9),y=.09+k*.055+J(.015),l=.16+R()*.2;
  for(let i=0;i<4;i++){const a=x+J(l*.4),w=l*(.45+R()*.6);o.push({m:mix({white:12,warm:.4,magenta:.35,rust:.6}),r:.011+R()*.01,taper:1,p:line(a-w,y+J(.012),a+w,y-.01+J(.012),6,.005)})}
  for(let i=0;i<2;i++){const a=x+J(l*.5),w=l*(.4+R()*.5);o.push({m:mix({white:12,red:.25,golden:.7}),r:.008,taper:1,p:line(a-w,y+.017+J(.004),a+w,y+.008+J(.004),6,.003)})}}
 const near=mix({warm:1.1,green:.5,white:4.5,rust:1}),far=mix({white:12,warm:.55,green:.12,rust:.5,golden:.3});
 for(let i=0;i<14;i++){const t=i/13;o.push({m:blend(far,near,Math.pow(t,.8)),r:.022+t*.018,p:line(-h,hor+.022+t*(1-hor),h,hor+.022+t*(1-hor)+J(.005),12,.003+t*.007)})}
 const sx=half*.32;
 for(let i=0;i<5;i++)o.push({m:mix({white:9,lemon:1.4,golden:.25}),r:.05,soft:1,press:.5,p:[[sx-.03+J(.01),hor-.12+J(.01)],[sx+.03,hor-.12+J(.01)]]});
 o.push({dry:true});
 const land=mix({warm:1,rust:1.6,white:2,magenta:.2}),land2=mix({warm:1,rust:1.3,white:4.5,magenta:.3});
 for(let i=0;i<7;i++)o.push({m:blend(land2,land,i/6),r:.014,p:[[-h,hor-.105+i*.0165],[-half*.62,hor-.075+i*.0115],[-half*.36,hor-.034+i*.0045],[-half*.14+i*.006,hor-.008]]});
 o.push({m:mix({white:10,lemon:2}),r:.022,p:arc(sx,hor-.12,.012,.012,0,7,0,14)});
 for(let i=0;i<46;i++){const t=Math.pow(i/45,1.25),y=hor+.010+t*.41,w=(.018+t*.06)*(.5+R());o.push({m:R()<.7?mix({white:9,lemon:1.4,golden:.4}):mix({white:9,golden:1.1,red:.25}),r:.005+t*.008,taper:1,p:line(sx+J(.008+t*.05)-w,y,sx+J(.012+t*.02)+w,y+J(.003),5,.002)})}
 for(let i=0;i<60;i++){const t=R(),y=hor+.03+t*.4,x=J(half),w=.025+t*.1;o.push({m:R()<.45?mix({white:10,warm:.45,green:.14,rust:.3}):mix({warm:1.4,green:.5,white:4.2,rust:1}),r:.004+t*.007,taper:1,p:line(x-w,y,x+w,y+J(.004),6,.003)})}
 const bx=-half*.12,by=hor+.06,dk=mix({warm:1,rust:1.6});
 for(let i=0;i<9;i++){const u=i/8;o.push({m:mix({white:7,rust:.9,red:.6}),r:.0062,p:[[bx-.002,by-.105+u*.092],[bx-.006-u*.05,by-.1+u*.092]]})}
 for(let i=0;i<7;i++){const u=i/6;o.push({m:mix({white:9,ochre:.6}),r:.0055,p:[[bx+.012,by-.085+u*.07],[bx+.014+u*.026,by-.082+u*.07]]})}
 o.push({m:dk,r:.0085,p:[[bx-.055,by],[bx-.025,by+.008],[bx+.03,by+.008],[bx+.056,by-.002]]},{m:dk,r:.003,p:[[bx+.005,by],[bx+.005,by-.115]]});
 for(let i=0;i<5;i++)o.push({m:mix({warm:1.4,rust:1.5,white:2.5}),r:.0045,taper:1,p:line(bx-.045+J(.01),by+.022+i*.011,bx+.045+J(.012),by+.022+i*.011,5,.002)});
 return o}

// two greens that match by day: ochre + phthalo green + white, and lemon + phthalo blue + white
const HEDGE=[mix({white:.294,ochre:.6,green:.105}),mix({white:.301,lemon:.58,warm:.119})];
function cat(x,y){ // is (x,y) inside the cat? it sits up and looks straight at you
 const el=(cx,cy,rx,ry,a)=>{const c=Math.cos(a||0),d=Math.sin(a||0),u=x-cx,v=y-cy;return((u*c+v*d)/rx)**2+((-u*d+v*c)/ry)**2<1};
 const tri=(a,b,c)=>{const f=(p,q)=>(x-p[0])*(q[1]-p[1])-(y-p[1])*(q[0]-p[0]),d=f(a,b),e=f(b,c),g=f(c,a);return(d>0&&e>0&&g>0)||(d<0&&e<0&&g<0)};
 if(el(-.066,.315,.034,.030,.35)||el(.066,.315,.034,.030,-.35)||tri([-.024,.372],[.024,.372],[0,.402]))return false; // eyes and nose
 const t=Math.hypot(x-.2,y-.78);
 return el(0,.335,.168,.128)||tri([-.168,.32],[-.03,.23],[-.150,.09])||tri([.168,.32],[.03,.23],[.150,.09])
  ||el(0,.56,.105,.17)||el(0,.75,.172,.20)||el(-.07,.925,.075,.036)||el(.07,.925,.075,.036)
  ||(x>.1&&t<.178&&t>.108&&!(y<.70&&x<.30))||el(.262,.665,.036,.036)}
function hedge(){const o=[],st=.0215,l=[];
 for(let y=.02;y<1.03;y+=.05)o.push({m:HEDGE[0],r:.048,p:line(-half-.04,y,half+.04,y,8,.006)});
 o.push({dry:true});
 // the leaves go on in shuffled order, so that nothing about the brushwork gives anything away
 for(let y=.0;y<1.02;y+=st)for(let x=-half-.01;x<half+.02;x+=st){const px=x+J(st*.3),py=y+J(st*.3),a=-1.2+J(.7),k=.009;l.push({m:HEDGE[cat(px,py)?1:0],r:.0165,quiet:true,p:[[px-Math.cos(a)*k,py-Math.sin(a)*k],[px+Math.cos(a)*k,py+Math.sin(a)*k]]})}
 for(let i=l.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[l[i],l[j]]=[l[j],l[i]]}
 return o.concat(l)}
return{lemon,sea,hedge,HEDGE,mix}}
if(typeof module!=='undefined')module.exports={PICTURES};
