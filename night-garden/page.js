{
const $=id=>document.getElementById(id),N=Night,{KINDS,LOOK}=Garden,R=Math.PI/180;
const canvas=$('garden');let G=null;
try{G=Garden.create(canvas)}catch(e){console.error(e)}
if(!G){$('fail').hidden=false}
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const hash=/^#([\d.]+)$/.exec(location.hash);
let u=hash?Math.min(.999,+hash[1]):N.track(21.5),playing=!still,eye=1,eyeT=1,seed=0,now=still?100:0,time=0,busy=false,scale=1,slow=0,seen=true;
const NIGHT=260; // seconds for the whole track
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
function key(K,x){if(x<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(x<=K[i][0])return mix(K[i-1][1],K[i][1],(x-K[i-1][0])/(K[i][0]-K[i-1][0]));return K[K.length-1][1]}
// Colours by the sun's height in degrees, relative to a white sheet lying in the garden.
const ZEN=[[-16,[.016,.024,.050]],[-10,[.034,.066,.17]],[-5,[.10,.17,.40]],[0,[.20,.30,.55]],[10,[.17,.33,.72]]];
const HOR=[[-16,[.040,.050,.078]],[-10,[.10,.14,.25]],[-5,[.28,.31,.43]],[0,[.50,.47,.52]],[10,[.62,.72,.85]]];
const AMB=[[-16,[.80,.90,1.12]],[-9,[.68,.86,1.35]],[-4,[.80,.90,1.18]],[0,[1.02,.93,.95]],[10,[1.08,1,.88]]];
function state(){
  const t=N.clock(u),[sa,saz]=N.sun(t),[ma,maz]=N.moon(t),ls=N.sunLux(sa),lm=N.moonLux(ma),lux=ls+lm,day=sm(0,8,sa);
  const dawn=t>26&&t<36?1:0,rise=dawn*sm(-17,-7,sa)*(1-day),dusk=(1-dawn)*(1-day),mk=lm/lux;
  const zen=key(ZEN,sa).map(v=>v*(1+.2*mk)),horz=key(HOR,sa);
  const belt=[.26,.09,.12].map(v=>v*dusk*sm(-7,-2.5,sa)*(1-.4*sm(-1,2,sa)));
  const w=sm(-9,-3,sa),glow=mix([.42,.20,.10],[.95,.42,.13],w).map(v=>v*rise);
  const amb=key(AMB,sa).map(v=>v*(1-.55*mk)),m=mk*1.25;
  return{t,sa,ma,lux,clock:t,time,now,wind:still?.4:1,seed:seed%97,amb,moonL:[1.0*m,.95*m,.84*m],haze:mix(horz,zen,.35).map(v=>v*.62),zen,horz,glow,belt:[...belt,.10-.012*Math.max(0,-sa)+.05],
    glowX:-55*R,moon:[(maz-LOOK)*R,ma*R,t<30.8&&ma>-1&&Math.abs(maz-LOOK)<75?(1-.75*sm(-6,2,sa)):0],
    stars:sm(7,14,-sa)*(1-.45*mk),turn:(t-24)*.2618,window:t<23.7?sm(20.5,21.6,t):0,
    open:t<30.8?sm(21.55,22.3,t)*(1-sm(29.6,30.7,t)):0,moths:sm(21.9,22.5,t)*(1-sm(28.4,29.2,t)),
    eye,exp:.52+.48*sm(-13,-2,sa)+.26*mk};
}
const pad=n=>String(n).padStart(2,'0'),hm=t=>{const m=Math.round(t*60);return pad(Math.floor(m/60)%24)+':'+pad(m%60)};
const lx=v=>v>=100?Math.round(v/10)*10:v>=10?v.toFixed(0):v>=1?v.toFixed(1):v>=.1?v.toFixed(2):v.toFixed(3);
function words(s){
  const t=s.t;if(t>30.2)return'The day goes by.';
  if(s.sa>-3.5&&t<26)return'Sunset is behind you. Every colour is still here.';
  if(s.sa>-8&&t<26)return'The evening flowers open. The poppies are starting to go dark.';
  if(s.sa>-12&&t<26)return'The poppies are black now. The white flowers are not.';
  if(s.ma<8&&t<26)return t<24.4&&t>22.4?'No colour left, except what makes its own light.':'No colour left.';
  if(s.sa<-13||t<26)return'Moonlight: enough to find your way, hardly enough for colour.';
  if(s.sa<-7)return'Morning, still without colour.';
  if(s.sa<-3.5)return'Blue and yellow are back. Red is the last to return.';
  return'All the colours are back.';
}
let last='';
function label(s){
  $('clock').textContent=s.t>30.2?'–':hm(s.t);$('lux').textContent=s.t>30.2?'daylight':lx(s.lux)+' lux';
  const r=N.rods(.18*s.lux/Math.PI);$('rods').style.width=(r*100).toFixed(1)+'%';$('rodsT').textContent=Math.round(r*100)+'%';
  const w=words(s);if(w!==last)$('say').textContent=last=w;
  if(document.activeElement!==$('when')||playing)$('when').value=Math.round(u*1000);
  $('when').setAttribute('aria-valuetext',hm(s.t));
}
function fit(){const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.75)*scale;let W=Math.round(b.width*d),H=Math.round(b.height*d);const k=Math.min(1,Math.sqrt(2.4e6/(W*H)));G.size(Math.max(2,Math.round(W*k)),Math.max(2,Math.round(H*k)))}
function paint(){fit();eye+=(eyeT-eye)*(still?1:.12);const s=state();G.draw(s);label(s);seed++}
let prev=0,acc=0;
function frame(ts){
  requestAnimationFrame(frame);if(!seen||document.hidden){prev=0;return}
  const gap=prev?ts-prev:16;if(prev&&gap<24)return;    // about 30 pictures a second is plenty for a garden
  prev=ts;const dt=Math.min(gap/1000,.1);
  // too slow for this device? draw fewer pixels
  if(gap>46&&gap<400){if(++slow>25&&scale>.5){scale*=.82;slow=0}}else slow=Math.max(0,slow-1);
  now+=dt;time+=dt;if(playing)u=(u+dt/NIGHT)%1;paint();
}
if(G){
  new IntersectionObserver(e=>{seen=e[0].isIntersecting}).observe(canvas);
  if(!still)requestAnimationFrame(frame);else{paint();addEventListener('resize',paint)}
  window.garden={at(v,o={}){if(o.now!==undefined)now=o.now;if(o.time!==undefined)time=o.time;if(o.eye!==undefined)eye=eyeT=o.eye;playing=false;u=v;paint()},sow:G.sow,get scale(){return scale}};
}
const redo=()=>{if(still&&G){eye=eyeT;paint()}};
const play=()=>{$('play').textContent=playing?'Pause':'Play';};play();
$('play').onclick=()=>{playing=!playing;play();if(still&&playing){playing=false;play();u=(u+.05)%1;redo()}};
if(still)$('play').textContent='Step';
$('when').oninput=e=>{playing=false;if(!still)play();u=Math.min(.9995,e.target.value/1000);redo()};
for(const b of document.querySelectorAll('[data-eye]'))b.onclick=()=>{eyeT=+b.dataset.eye;for(const c of document.querySelectorAll('[data-eye]')){c.classList.toggle('on',c===b);c.setAttribute('aria-pressed',c===b)}redo()};
let kind=-1;const css=c=>'rgb('+c.map(v=>Math.round(255*Math.pow(Math.min(1,v),1/2.2))).join(',')+')';
const seeds=[['Any',null],...KINDS.map(k=>[k.name,k.rgb])];
seeds.forEach(([name,c],i)=>{const b=document.createElement('button');b.innerHTML=(c?`<i style="background:${css(c)}"></i>`:'')+name;b.className=i?'':'on';b.setAttribute('aria-pressed',!i);
  b.onclick=()=>{kind=i-1;[...$('seeds').children].forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)})};$('seeds').append(b)});
canvas.addEventListener('click',e=>{if(!G)return;const b=canvas.getBoundingClientRect();
  G.sow((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2,kind<0?Math.random()*5|0:kind,still?now-9:now);redo();$('hint').hidden=true});
$('bare').onclick=()=>{const wild=$('bare').dataset.w==='1';G&&G.clear(wild,still?now-20:now);$('bare').dataset.w=wild?'0':'1';$('bare').textContent=wild?'Start with bare grass':'Bring back the wild ones';redo()};
$('full').onclick=()=>{const s=$('stage');if(document.fullscreenElement)document.exitFullscreen();else if(s.requestFullscreen)s.requestFullscreen().catch(()=>{});};
if(!document.fullscreenEnabled)$('full').hidden=true;
// The five petals, as cones and as rods weigh them: same formula as the shader
$('petals').innerHTML=KINDS.map(k=>{const [c,r]=N.brightness(k.rgb),g=v=>css([v,v,v]),f=r/c;
  return`<tr><th scope="row"><i style="background:${css(k.rgb)}"></i>${k.name}</th><td><i style="background:${g(c)}"></i>${Math.round(c*100)}</td><td><i style="background:${g(r)}"></i>${Math.round(r*100)}</td><td>${Math.abs(f-1)<.05?'the same':f<1?'÷ '+(1/f).toFixed(1):'× '+f.toFixed(1)}</td></tr>`}).join('');
}
