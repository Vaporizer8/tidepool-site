// A shell for midnight: how stars are packed, how they fly, what colour they are, and how a shell fits in a link.
// Runs in the page and in Node (check.js). Lengths in the case are in units of its inner radius.
(function(root){
'use strict';
const G=9.81,AIR=1.205,DENS=1510;           // m/s², kg/m³, kg/m³ (star density: Ooki et al., J. Expl. Soc. Japan 67)
const CASE=0.140,DIA=0.022;                 // inner radius of a ten-gō case and diameter of its stars, m
const SIZE=DIA/2/CASE;                      // star radius in case units
const RIM=1-SIZE-0.004;                     // furthest a star's centre can sit from the middle
const HEIGHT=330,BLOOM=150;                 // where it bursts and the radius it should reach, m
const CLIMB=7.5;                            // s, a little under the 8.2 s a drag-free climb to 330 m takes
const SOUND=t=>331.3+0.606*t;               // m/s at t °C

// ---- light -------------------------------------------------------------------------------------------------
// Bands as [from nm, to nm, strength]; hot solids as a temperature in kelvin.
const KINDS=[
 {name:'Red',by:'strontium chloride',bands:[[600,613,.35],[617,623,.7],[627,635,1],[640,646,.8]],burn:3.4},
 {name:'Orange',by:'calcium chloride',bands:[[591,599,1],[603,608,1]],burn:3.4},
 {name:'Yellow',by:'sodium atoms',bands:[[588.4,590.2,1]],burn:3.4},
 {name:'Green',by:'barium chloride',bands:[[511,515,.8],[524,528,1],[530,533,.7]],burn:3.4},
 {name:'Blue',by:'copper chloride',bands:[[403,456,1],[460,530,.25]],burn:3.4,dim:.8},
 {name:'Violet',by:'strontium chloride and copper chloride together',bands:[[403,456,1],[460,530,.2],[617,623,.35],[627,635,.5],[640,646,.4]],burn:3.4,dim:.9},
 {name:'Silver',by:'burning metal',kelvin:3600,burn:3.4,tail:.7},
 {name:'Gold',by:'glowing charcoal',kelvin:1900,burn:6,tail:2.1}];
const CRACKLE=8,SAME=15;
// CIE 1931 matching functions, the multi-lobe fit of Wyman, Sloan and Shirley (2013)
const lobe=(x,m,a,b)=>{const t=(x-m)/(x<m?a:b);return Math.exp(-.5*t*t);};
const cie=l=>[1.056*lobe(l,599.8,37.9,31)+.362*lobe(l,442,16,26.7)-.065*lobe(l,501.1,20.4,26.2),
 .821*lobe(l,568.8,46.9,40.5)+.286*lobe(l,530.9,16.3,31.1),1.217*lobe(l,437,11.8,36)+.681*lobe(l,459,26,13.8)];
function spectrum(kind,l){const k=KINDS[kind];
 if(k.kelvin){const p=x=>1/(x**5*(Math.exp(1.4388e7/(x*k.kelvin))-1));return p(l)/p(700);}
 let s=0;for(const [a,b,h] of k.bands)s+=h*.5*(Math.tanh((l-a+.5)/1.2)-Math.tanh((l-b-.5)/1.2));return s;}
function colour(kind){let X=0,Y=0,Z=0;
 for(let l=390;l<=720;l+=.5){const s=spectrum(kind,l),c=cie(l);X+=s*c[0];Y+=s*c[1];Z+=s*c[2];}
 const rgb=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.204*Y+1.057*Z];
 // Eyes on a dark night, with only warm lamps about, take a 5000 K glow for white.
 rgb[1]*=1.28;rgb[2]*=1.7;
 // No screen can show these bands, so pull them towards grey until they fit.
 const lo=Math.min(...rgb);if(lo<0)for(let i=0;i<3;i++)rgb[i]-=lo;
 const hi=Math.max(...rgb),wash=KINDS[kind].kelvin?0:.05;
 return rgb.map(v=>(v/hi)*(1-wash)+wash);}
const css=(rgb)=>'rgb('+rgb.map(v=>Math.round(255*Math.pow(v,1/2.2))).join(' ')+')';

// ---- flight ------------------------------------------------------------------------------------------------
// du/dt = −g − K u|u| with a star that burns away evenly and gets draggier as it does (Ooki, Ding, Higaki, Yoshida).
function dragK(t,burn,dia=DIA){const d=dia*Math.max(.04,1-t/burn),cd=.267+.374*Math.min(t,3);return .75*AIR*cd/(DENS*d);}
// How far a star gets, forgetting gravity, if it leaves at v m/s.
function reach(v,burn,until=burn){let x=0;const n=600,h=until/n;for(let i=0;i<n;i++){const k=dragK((i+.5)*h,burn),w=v/(1+k*v*h);x+=.5*(v+w)*h;v=w;}return x;}
// The gas swells evenly, so a star leaves at a speed in proportion to its distance from the middle.
const SPEED=(()=>{let a=10,b=2000;for(let i=0;i<50;i++){const m=(a+b)/2;reach(m,3.4)<BLOOM?a=m:b=m;}return a/RIM;})();
// case radius → radius in the finished picture (1 = the rim star), and back
const TAB=(()=>{const t=[];for(let i=0;i<=200;i++)t.push(reach(SPEED*RIM*i/200,3.4)/BLOOM);return t;})();
function toSky(r){const u=Math.min(1,r/RIM)*200,i=Math.min(199,u|0);return TAB[i]+(TAB[i+1]-TAB[i])*(u-i);}
function toCase(s){s=Math.min(1,s);let i=0;while(i<199&&TAB[i+1]<s)i++;return RIM*(i+(s-TAB[i])/(TAB[i+1]-TAB[i]))/200;}

// ---- packing -----------------------------------------------------------------------------------------------
// design = {spun:boolean, stars:[{x,y,a,b}]}, y up.
const clash=(stars,x,y,skip)=>stars.findIndex(s=>s!==skip&&Math.hypot(s.x-x,s.y-y)<2*SIZE*.985);
function put(d,x,y,a,b){const r=Math.hypot(x,y);if(r>RIM){if(r>1.12)return null;x*=RIM/r;y*=RIM/r;}
 if(clash(d.stars,x,y)>=0||d.stars.length>=160)return null;const s={x,y,a,b};d.stars.push(s);return s;}
// Move every star inwards so that the drag puts it back where it was drawn. Crowded ones are nudged, or left out.
function forSky(d){const out={spun:d.spun,stars:[]};let lost=0;
 const list=d.stars.map(s=>{const r=Math.hypot(s.x,s.y),q=r?toCase(Math.min(1,r/RIM))/r:0;return{x:s.x*q,y:s.y*q,a:s.a,b:s.b,X:s.x/RIM,Y:s.y/RIM};});
 relax(list);list.sort((p,q)=>Math.hypot(q.x,q.y)-Math.hypot(p.x,p.y));
 for(const s of list)if(clash(out.stars,s.x,s.y)<0)out.stars.push(s);else lost++;
 let off=0;for(const s of out.stars){const r=Math.hypot(s.x,s.y),q=r?toSky(r)/r:0;if(Math.hypot(s.x*q-s.X,s.y*q-s.Y)>.12)off++;delete s.X;delete s.Y;}
 return{design:out,lost,off};}
function relax(l){const D=2*SIZE;for(let k=0;k<60;k++){let moved=false;
 for(let i=0;i<l.length;i++)for(let j=0;j<i;j++){const p=l[i],q=l[j];let dx=p.x-q.x,dy=p.y-q.y,e=Math.hypot(dx,dy);
  if(e<D){if(e<1e-6){dx=1;dy=0;e=1;}const m=(D-e)*.5/e;p.x+=dx*m;p.y+=dy*m;q.x-=dx*m;q.y-=dy*m;moved=true;}}
 for(const s of l){const r=Math.hypot(s.x,s.y);if(r>RIM){s.x*=RIM/r;s.y*=RIM/r;}}if(!moved)break;}}
// Every star in three dimensions, x to the right, y up, z towards you.
function unfold(d,rnd=Math.random){const out=[];
 for(const s of d.stars){if(!d.spun){out.push({x:s.x,y:s.y,z:0,a:s.a,b:s.b});continue;}
  const r=Math.abs(s.x),n=r<SIZE*.9?1:Math.max(3,Math.floor(Math.PI/Math.asin(Math.min(1,SIZE/r)))),p=rnd()*6.283;
  for(let i=0;i<n;i++){const t=p+i*2*Math.PI/n,q=n===1?0:r;out.push({x:q*Math.cos(t),y:s.y,z:q*Math.sin(t),a:s.a,b:s.b});}}
 return out;}

// ---- links: a flag byte, then three bytes per star -----------------------------------------------------------
function encode(d){const n=d.stars.length,u=new Uint8Array(1+3*n);u[0]=d.spun?1:0;
 d.stars.forEach((s,i)=>{u[1+3*i]=Math.round((s.x+1)*127.5);u[2+3*i]=Math.round((s.y+1)*127.5);u[3+3*i]=s.a<<4|s.b;});
 return btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decode(t){try{const u=Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),d={spun:!!(u[0]&1),stars:[]};
 for(let i=1;i+2<u.length&&d.stars.length<160;i+=3){const x=u[i]/127.5-1,y=u[i+1]/127.5-1,a=u[i+2]>>4,b=u[i+2]&15;
  if(a<8&&(b<=CRACKLE||b===SAME)&&Math.hypot(x,y)<=1)d.stars.push({x,y,a,b});}
 return d.stars.length?d:null;}catch(e){return null;}}

// ---- ready-made shells, drawn as they should look in the sky ---------------------------------------------------
function build(spun,draw,raw,twin){const pts=[];const add=(x,y,a,b=SAME)=>pts.push({x:x*RIM,y:y*RIM,a,b});draw(add);
 const d={spun,stars:[]};
 for(const p of pts){const r=Math.hypot(p.x,p.y),q=raw||!r?1:toCase(Math.min(1,r/RIM))/r,x=p.x*q,y=p.y*q;
  if(Math.hypot(x,y)>RIM+1e-9)continue;
  if(!twin){if(clash(d.stars,x,y)<0)d.stars.push({x,y,a:p.a,b:p.b});continue;}
  // mirror pictures go in by pairs, so both sides match
  const mid=Math.abs(x)<SIZE*.35;if(!mid&&Math.abs(x)<SIZE)continue;
  for(const X of mid?[0]:[x,-x])if(clash(d.stars,X,y)<0)d.stars.push({x:X,y,a:p.a,b:p.b});}
 return d;}
const N=Math.floor(Math.PI/Math.asin(SIZE/RIM));
const ring=(add,r,a,b,n=N,o=0)=>{for(let i=0;i<n;i++){const t=(i+o)*2*Math.PI/n;add(r*Math.sin(t),r*Math.cos(t),a,b);}};
const line=(add,f,a,b,n=400)=>{for(let i=0;i<=n;i++){const p=f(i/n);add(p[0],p[1],a,b);}};
// half a ring, for shells that are spun: the other half comes for free
const half=(add,r,a,b)=>{const n=Math.floor(Math.PI*r*RIM/(2*SIZE));for(let i=0;i<=n;i++){const t=i*Math.PI/n;add(r*Math.sin(t),r*Math.cos(t),a,b);}};
const PRESETS={
 peony:{name:'Peony',make:()=>build(true,add=>half(add,1,0,4),true)},
 chrysanthemum:{name:'Chrysanthemum',make:()=>build(true,add=>{half(add,1,7,3);half(add,.42,5,SAME);},true)},
 saturn:{name:'Saturn',make:()=>build(true,add=>{add(1,0,2);add(.8,0,1);half(add,.32,4,SAME);},true)},
 palm:{name:'Palm',make:()=>build(true,add=>{add(.42,.86,7,CRACKLE);add(.8,.42,7,CRACKLE);add(0,.96,7,CRACKLE);},true)},
 heart:{name:'Heart',make:()=>build(false,add=>line(add,t=>{const u=(1-t)*Math.PI;return[Math.sin(u)**3*.92,(13*Math.cos(u)-5*Math.cos(2*u)-2*Math.cos(3*u)-Math.cos(4*u)+2.2)/16.2];},0,5,900),false,true)},
 smile:{name:'Smile',make:()=>build(false,add=>{ring(add,1,2);add(-.42,.36,4);add(.42,.36,4);line(add,t=>{const u=(.5-t*.36)*Math.PI;return[.66*Math.cos(u),-.66*Math.sin(u)];},0);},false,true)},
 butterfly:{name:'Butterfly',make:()=>build(false,add=>{line(add,t=>[0,.42-.95*t],7);
  for(const s of[1,-1]){line(add,t=>[s*(.06+.26*t),.5+.42*t],7);line(add,t=>{const u=t*2*Math.PI;return[s*(.58+.36*Math.cos(u)+.02*Math.sin(u)),.33+.4*Math.sin(u)+.14*Math.cos(u)];},4,5,900);
   line(add,t=>{const u=t*2*Math.PI;return[s*(.46+.27*Math.cos(u)),-.46+.27*Math.sin(u)-.1*Math.cos(u)];},1,SAME,900);}},false,true)},
 periwinkle:{name:'Periwinkle',make:()=>build(false,add=>line(add,t=>{const u=t*2.1*2*Math.PI,r=Math.pow(1-t*.93,.95);return[r*Math.cos(u-.6),r*Math.sin(u-.6)];},5,4,3000))},
 starfish:{name:'Starfish',make:()=>build(false,add=>{add(0,0,2);for(let k=0;k<5;k++)for(const s of[-1,1])line(add,t=>{const u=k*2*Math.PI/5,a=1-.56*t,w=u+s*Math.PI/5*t*t*(1);return[a*Math.sin(w),a*Math.cos(w)];},1,0,300);},false,true)}
};
const api={G,SIZE,RIM,HEIGHT,BLOOM,CLIMB,SPEED,CASE,DIA,KINDS,CRACKLE,SAME,PRESETS,SOUND,spectrum,colour,css,cie,dragK,reach,toSky,toCase,clash,put,forSky,unfold,encode,decode};
if(typeof module!=='undefined')module.exports=api;else root.Shell=api;
})(typeof self!=='undefined'?self:this);
