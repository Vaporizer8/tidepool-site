(()=>{
'use strict';
const $=id=>document.getElementById(id),S=Shell,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEX=S.KINDS.map((k,i)=>S.css(S.colour(i))),HOME='https://vaporizer8.github.io/tidepool-site/midnight-shell/';
let design=S.PRESETS.chrysanthemum.make(),past=[],a=7,b=S.SAME,erase=false,copies=1,ghost=false,held=false,air=true,gift=null,target=0,sky,visible=true;
const say=h=>{$('say').innerHTML=h;};
const copy=d=>({spun:d.spun,stars:d.stars.map(s=>({...s}))});
const save=()=>{past.push(copy(design));if(past.length>60)past.shift();$('undo').disabled=false;};

// ---- the sky ----
let burst=null;
function on(ev,x,d){
 if(ev==='lift')say('The shell is on its way up. It takes about seven seconds.');
 if(ev==='burst'){burst=x;const m=sky.far(x.x,S.HEIGHT,0);
  if(!air)say('No air, so nothing slows down and the picture stays exact. The bang isn’t late. It isn’t coming.');
  else say(`You saw it open. The bang is ${Math.round(m)} metres away and still travelling.`);}
 if(ev==='heard'){const pan=x.type==='pop'?x.x/160:0;Sound.play(x.type,d,pan);
  if(x.type==='burst'){const s=d/S.SOUND(3);say(`<b>${s.toFixed(1)} seconds</b> from flash to bang, so it opened ${Math.round(d)} metres from you.${s>3.4?' By now most of the stars had already gone out.':''}`);}}
}
try{sky=new Sky($('sky'),{on,calm});}catch(e){$('over').innerHTML='<p>This sky needs WebGL, which this browser won’t give me. You can still pack a shell and send it.</p>';for(const i of['light','light2','skip','three','hold','air'])$(i).disabled=true;}
function show(){const r=$('stage').getBoundingClientRect();if(r.top<0||r.bottom>innerHeight+60)$('stage').scrollIntoView({behavior:calm?'auto':'smooth',block:'start'});}
function fire(o={}){if(!sky)return;if(!design.stars.length&&!gift){say('The shell is empty. It would go up, open, and be a very short poem.');return;}
 const d=gift?gift.d:design;if(gift)open();target=0;cover();Sound.wake();sky.air=air;hold(false);if(!o.keepYaw)sky.yaw=0;show();
 if(o.three){const w=Math.min(190,sky.asp*105);[-1,0,1].forEach((k,i)=>sky.launch(d,{x:k*w,wait:[0,.9,.45][i],tumble:true,skip:o.skip}));}
 else sky.launch(d,{skip:o.skip});}
function hold(v){held=v;$('hold').setAttribute('aria-pressed',v);if(v)say('Held. Drag sideways across the sky to walk round it.');}
$('light').onclick=$('light2').onclick=()=>fire();$('skip').onclick=()=>fire({skip:true});$('three').onclick=()=>fire({three:true});
$('hold').onclick=()=>hold(!held);
$('air').onclick=()=>{air=!air;$('air').setAttribute('aria-pressed',!air);$('air').textContent=air?'Take away the air':'No air (put it back)';if(!air)fire({skip:true});};
$('mute').onclick=()=>{Sound.mute(!Sound.muted);$('mute').setAttribute('aria-pressed',Sound.muted);};
{const c=$('sky');let px=null;c.onpointerdown=e=>{px=e.clientX;c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(px===null||!sky)return;sky.yaw+=(e.clientX-px)/c.clientWidth*3.4;px=e.clientX;};c.onpointerup=c.onpointercancel=()=>{px=null;};
 c.onkeydown=e=>{const d={ArrowLeft:-.12,ArrowRight:.12}[e.key];if(d&&sky){sky.yaw+=d;e.preventDefault();}};}

// ---- the view from the side, to scale ----
const side=$('side'),sg=side.getContext('2d'),W=2100;
function drawSide(){const k=Math.min(2,devicePixelRatio||1),w=side.clientWidth,h=side.clientHeight;if(side.width!==Math.round(w*k)){side.width=Math.round(w*k);side.height=Math.round(h*k);}
 const g=sg;g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);const pad=170,u=w/(W+pad),gy=h-16,X=m=>(m+pad)*u,Y=m=>gy-m*u;
 g.strokeStyle='#3a435a';g.lineWidth=1;g.beginPath();g.moveTo(0,gy);g.lineTo(w,gy);g.stroke();
 g.fillStyle='#a3a7b4';g.font='12px "Work Sans",sans-serif';g.textAlign='center';for(const m of w<500?[0,1000,2000]:[0,500,1000,1500,2000])g.fillText(m?(m>=1000?m/1000+' km':m+' m'):'barge',m===2000?X(m)-6:X(m),h-3);
 g.fillStyle='#c98a4a';g.fillRect(X(0)-5,gy-3,10,3);
 g.save();g.beginPath();g.rect(0,0,w,gy);g.clip();
 if(sky){for(const s of sky.shells){if(s.t<0)continue;if(!s.open){g.fillStyle='#ffd9a0';g.beginPath();g.arc(X(0),Y(Sky.climb(s.t)),2,0,7);g.fill();continue;}
   for(let i=0;i<s.n;i+=s.n>200?3:1){if(s.dead[i])continue;const f=s.life/s.T[i];g.fillStyle=HEX[f>s.sw[i]&&s.b[i]<8?s.b[i]:s.a[i]];g.fillRect(X(s.p[3*i+2])-1,Y(S.HEIGHT+s.p[3*i+1])-1,2,2);}}
  for(const v of sky.waves){if(v.type==='pop')continue;g.strokeStyle=v.type==='burst'?'#ffb454':'#7f8aa6';g.globalAlpha=Math.max(.12,1-v.r/2300);g.lineWidth=v.type==='burst'?2:1;g.beginPath();g.arc(X(0),Y(v.y),Math.max(0,v.r*u),0,7);g.stroke();}g.globalAlpha=1;}
 g.restore();
 const x=X(+$('dist').value);g.fillStyle='#ece8df';g.beginPath();g.arc(x,gy-15,3.2,0,7);g.fill();g.fillRect(x-2.6,gy-11,5.2,11);g.fillText('you',x,gy-24);}
function setDist(v){v=Math.max(350,Math.min(2000,Math.round(v/10)*10));$('dist').value=v;$('distV').textContent=v<1000?v+' metres':(v/1000).toFixed(2).replace(/0$/,'')+' km';if(sky)sky.dist=v;}
$('dist').oninput=e=>setDist(+e.target.value);
{let d=false;const f=e=>setDist(e.offsetX/side.clientWidth*(W+170)-170);side.onpointerdown=e=>{d=true;side.setPointerCapture(e.pointerId);if(e.pointerType==='mouse')f(e);};side.onpointermove=e=>{if(d)f(e);};side.onpointerup=side.onpointercancel=()=>{d=false;};side.onclick=f;}

// ---- the open shell ----
const cv=$('case'),cg=cv.getContext('2d'),EDGE=1.13;let cur=null,grains=null;
const ball=(g,x,y,r,s,al=1)=>{g.globalAlpha=al;const c=HEX[s.a],i=s.b===S.SAME?c:s.b===S.CRACKLE?'#fff':HEX[s.b];
 g.fillStyle=c;g.beginPath();g.arc(x,y,r*.95,0,7);g.fill();g.fillStyle='#0007';g.beginPath();g.arc(x,y,r*.56,0,7);g.fill();g.fillStyle=i;
 if(s.b===S.CRACKLE)for(let k=0;k<6;k++){g.beginPath();g.arc(x+Math.cos(k*1.047)*r*.33,y+Math.sin(k*1.047)*r*.33,r*.1,0,7);g.fill();}else{g.beginPath();g.arc(x,y,r*.5,0,7);g.fill();}
 const h=g.createRadialGradient(x-r*.35,y-r*.4,0,x,y,r);h.addColorStop(0,'#fff6');h.addColorStop(.5,'#fff0');h.addColorStop(1,'#0006');g.fillStyle=h;g.beginPath();g.arc(x,y,r*.95,0,7);g.fill();g.globalAlpha=1;};
function drawCase(){const k=Math.min(2,devicePixelRatio||1),w=cv.clientWidth;if(!w)return;cv.width=cv.height=Math.round(w*k);const g=cg,R=w/2/EDGE,c=w/2;g.setTransform(k,0,0,k,0,0);
 // layers of pasted paper
 for(let i=0;i<6;i++){g.fillStyle=['#8a6238','#b98a55','#a37444','#c79a63','#ad7f4c','#d0a570'][i];g.beginPath();g.arc(c,c,R*(1.12-i*.02),0,7);g.fill();}
 g.fillStyle='#1b1712';g.beginPath();g.arc(c,c,R*1.005,0,7);g.fill();
 if(!grains){let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;grains=[];for(let i=0;i<1500;i++){const q=Math.sqrt(r())*.985,t=r()*6.283;grains.push([q*Math.cos(t),q*Math.sin(t),.008+r()*.011,r()]);}}
 for(const[x,y,r,q]of grains){g.fillStyle=q<.5?'#2b251d':q<.85?'#353027':'#443a2c';g.beginPath();g.arc(c+x*R,c+y*R,r*R,0,7);g.fill();}
 const r=S.SIZE*R;
 if(design.spun){g.strokeStyle='#ece8df55';g.setLineDash([5,6]);g.beginPath();g.moveTo(c,c-R);g.lineTo(c,c+R);g.stroke();g.setLineDash([]);for(const s of design.stars)if(Math.abs(s.x)>S.SIZE*.9)ball(g,c-s.x*R,c-s.y*R,r,s,.32);}
 for(const s of design.stars)ball(g,c+s.x*R,c-s.y*R,r,s,ghost?.45:1);
 if(ghost)for(const s of design.stars)for(const m of design.spun&&Math.abs(s.x)>S.SIZE*.9?[1,-1]:[1]){const q=Math.hypot(s.x,s.y),f=q?S.toSky(q)*S.RIM/q:0;g.strokeStyle=HEX[s.a];g.globalAlpha=.6;g.lineWidth=1.2;g.beginPath();g.moveTo(c+m*s.x*R,c-s.y*R);g.lineTo(c+m*s.x*f*R,c-s.y*f*R);g.stroke();g.globalAlpha=1;g.fillStyle='#fff';g.beginPath();g.arc(c+m*s.x*f*R,c-s.y*f*R,3.6,0,7);g.fill();g.fillStyle=HEX[s.a];g.beginPath();g.arc(c+m*s.x*f*R,c-s.y*f*R,2.5,0,7);g.fill();}
 if(cur&&document.activeElement===cv){g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(c+cur[0]*R,c-cur[1]*R,r*1.15,0,7);g.stroke();}
 const n=design.stars.length,t=n?S.unfold(design).length:0;
 $('note').textContent=!n?'Empty. Tap to lay a star, or drag to lay a row.':design.spun?`Half a slice through a round shell. Each star here stands for a ring of them round the dashed line: ${t} in all.`:`A flat picture of ${n} star${n>1?'s':''}, each 22 mm across.`;}
function spots(x,y){const o=[];for(let i=0;i<copies;i++){const t=i*2*Math.PI/copies,c=Math.cos(t),s=Math.sin(t);o.push([x*c-y*s,x*s+y*c]);}
 return design.spun?o.map(([x,y])=>[Math.abs(x)<S.SIZE*.9?0:Math.abs(x),y]):o;}
function touch(x,y){let did=false;for(const[p,q]of spots(x,y)){
  if(erase){const i=design.stars.findIndex(s=>Math.hypot(s.x-p,s.y-q)<S.SIZE*1.25);if(i>=0){design.stars.splice(i,1);did=true;}continue;}
  const h=design.stars.find(s=>Math.hypot(s.x-p,s.y-q)<S.SIZE);if(h){if(h.a!==a||h.b!==b){h.a=a;h.b=b;did=true;}}
  else if(S.put(design,p,q,a,b))did=true;}
 if(did){$('fixT').textContent='';drawCase();}return did;}
{let last=null;const at=e=>{const r=cv.getBoundingClientRect(),k=2*EDGE/r.width;return[(e.clientX-r.left-r.width/2)*k,-(e.clientY-r.top-r.height/2)*k];};
 cv.onpointerdown=e=>{if(e.button)return;cv.setPointerCapture(e.pointerId);cur=null;save();last=at(e);touch(...last);};
 cv.onpointermove=e=>{if(!last)return;const p=at(e),d=Math.hypot(p[0]-last[0],p[1]-last[1]),n=Math.ceil(d/.012);for(let i=1;i<=n;i++)touch(last[0]+(p[0]-last[0])*i/n,last[1]+(p[1]-last[1])*i/n);last=p;};
 cv.onpointerup=cv.onpointercancel=()=>{last=null;const l=past[past.length-1];if(l&&S.encode(l)===S.encode(design)&&l.stars.length===design.stars.length){past.pop();$('undo').disabled=!past.length;}};
 cv.onkeydown=e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(d){cur=cur||[0,0];const x=cur[0]+d[0]*.04,y=cur[1]+d[1]*.04;if(Math.hypot(x,y)<=S.RIM+.02)cur=[x,y];e.preventDefault();drawCase();}
  else if(e.key===' '||e.key==='Enter'){cur=cur||[0,0];save();const was=erase,h=design.stars.some(s=>Math.hypot(s.x-cur[0],s.y-cur[1])<S.SIZE&&s.a===a&&s.b===b);if(h)erase=true;touch(...cur);erase=was;e.preventDefault();}};
 cv.onblur=drawCase;}
$('undo').onclick=()=>{if(past.length)design=past.pop();$('undo').disabled=!past.length;$('fixT').textContent='';sync();};
$('clear').onclick=()=>{save();design={spun:design.spun,stars:[]};sync();};
$('erase').onclick=()=>{erase=!erase;$('erase').setAttribute('aria-pressed',erase);};
$('rep').onclick=()=>{copies={1:2,2:5,5:6,6:8,8:1}[copies];$('rep').textContent='Copies: '+copies;};
$('ghost').onclick=()=>{ghost=!ghost;$('ghost').setAttribute('aria-pressed',ghost);drawCase();};
$('fix').onclick=()=>{if(!design.stars.length)return;save();const n=design.stars.length,r=S.forSky(design);design=r.design;ghost=true;$('ghost').setAttribute('aria-pressed',true);sync();
 $('fixT').textContent=r.lost||r.off?`Moved inwards, so that the air pushes them back out. But the middle is crowded:${r.off?` ${r.off} of ${n} stars will still land off their mark.`:''}${r.lost?` ${r.lost} didn’t fit at all and ${r.lost>1?'were':'was'} left out.`:''}`:'Moved inwards, so that the air brings them out to where you drew them.';};
for(const[k,p]of Object.entries(S.PRESETS)){const e=document.createElement('button');e.textContent=p.name;e.onclick=()=>{save();design=p.make();$('fixT').textContent='';sync();};$('presets').append(e);}
for(const e of document.querySelectorAll('[data-spun]'))e.onclick=()=>{const v=e.dataset.spun==='1';if(v===design.spun)return;save();const old=design;design={spun:v,stars:[]};
 // folding a flat one into a half, or unfolding a half into a flat one
 for(const s of old.stars){S.put(design,v?Math.abs(s.x)<S.SIZE*.9?0:Math.abs(s.x):s.x,s.y,s.a,s.b);if(!v&&s.x)S.put(design,-s.x,s.y,s.a,s.b);}sync();};
function palette(){const mk=(id,list,sel,set)=>{$(id).innerHTML='';for(const[v,n,c]of list){const e=document.createElement('button');e.style.setProperty('--c',c);e.innerHTML=`<i></i>${n}`;e.setAttribute('aria-pressed',v===sel());e.onclick=()=>{set(v);if(erase)$('erase').click();palette();$(id).children[list.findIndex(l=>l[0]===v)].focus();};$(id).append(e);}};
 const all=S.KINDS.map((k,i)=>[i,k.name,HEX[i]]);mk('first',all,()=>a,v=>{a=v;if(b===v)b=S.SAME;});
 mk('then',[[S.SAME,'The same',HEX[a]],...all.filter(l=>l[0]!==a),[S.CRACKLE,'Crackle','repeating-conic-gradient(#fff 0 20deg,#555 0 60deg)']],()=>b,v=>{b=v;});spec(b<8?b:a);}
function spec(i){const c=$('spec'),w=c.width=Math.round(c.clientWidth*2)||600,g=c.getContext('2d');c.height=92;
 for(let x=0;x<w;x++){const l=390+x/w*320,q=S.cie(l),m=[3.24*q[0]-1.54*q[1]-.5*q[2],-.97*q[0]+1.88*q[1]+.04*q[2],.06*q[0]-.2*q[1]+1.06*q[2]].map(v=>Math.max(0,v)),t=Math.max(...m,.12),e=Math.min(1,S.spectrum(i,l))*.92+.08;
  g.fillStyle=`rgb(${m.map(v=>Math.round(255*Math.pow(v/t*e,1/2.2))).join(' ')})`;g.fillRect(x,0,1,92);}
 const k=S.KINDS[i];$('specT').textContent=`${k.name} is ${k.by}. ${k.kelvin?'It glows in every colour at once, more so towards the red.':'All its light is in the bright stripe'+(k.bands.length>1?'s':'')+'.'}`;}
function sync(){for(const e of document.querySelectorAll('[data-spun]'))e.setAttribute('aria-pressed',(e.dataset.spun==='1')===design.spun);drawCase();}

// ---- wrapped shells, links and midnight ----
const near=()=>{const n=new Date();return n.getMonth()===11&&n.getDate()>=30;};
const midnight=()=>+new Date(new Date().getFullYear()+1,0,1);
const WRAP='<svg id="wrap" viewBox="0 0 200 240" aria-hidden="true"><path d="M100 52C104 30 120 34 122 12" fill="none" stroke="#8fa08a" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="144" r="92" fill="#b98a55"/><path d="M14 112Q100 78 186 112M8 146Q100 196 192 146M100 52Q50 144 100 236M100 52Q150 144 100 236" fill="none" stroke="#8a6238" stroke-width="3"/><rect x="58" y="104" width="84" height="80" rx="4" fill="#b3261e"/><text x="100" y="161" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-weight="600" font-size="46" fill="#ffe2a8">27</text></svg>';
const btn=(t,f,m)=>{const e=document.createElement('button');e.textContent=t;e.onclick=f;if(m)e.className='main';return e;};
let shown='';
function cover(){const o=$('over');shown='';o.innerHTML='';if(!sky)return;
 if(target){o.innerHTML='<div id="count"></div><p>until it opens. Leave this page in front of you, with the sound on.</p>';o.append(btn('Light it now',()=>fire(),false));tick();return;}
 if(gift){o.innerHTML=WRAP;const p=document.createElement('p');p.textContent=gift.words?`“${gift.words}”`:'Somebody packed this shell for you.';o.append(p);
  const r=document.createElement('div');r.className='bar';r.style.margin=0;r.append(btn('Light it',()=>fire(),true));if(near())r.append(btn('Keep it for midnight',wait));o.append(r);}}
function wait(){Sound.wake();target=midnight();cover();show();}
function tick(){if(!target)return;const left=target-Date.now();if(left<=S.CLIMB*1000){fire();return;}
 const s=Math.ceil(left/1000),h=s/3600|0,p=v=>String(v).padStart(2,'0'),t=(h?h+':':'')+p((s/60|0)%60)+':'+p(s%60);if(t!==shown&&$('count'))$('count').textContent=shown=t;}
setInterval(tick,100);
function open(){design=copy(gift.d);gift=null;setTimeout(()=>{$('benchWrap').hidden=false;$('prose').hidden=false;sync();palette();},(S.CLIMB+4)*1000);history.replaceState(null,'',location.pathname+location.search);}
$('keep').hidden=!near()||!sky;$('keep').onclick=()=>{if(design.stars.length)wait();};
$('send').onclick=async()=>{if(!design.stars.length){$('sent').textContent='The shell is empty. Pack something in it first.';return;}
 const w=$('words').value.trim(),url=(/github\.io$/.test(location.hostname)?location.origin+location.pathname:HOME)+'#s='+S.encode(design)+(w?'&w='+encodeURIComponent(w):'');
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:'A shell for midnight',text:'I packed you a firework.',url});return;}catch(e){if(e.name==='AbortError')return;}}
 try{await navigator.clipboard.writeText(url);$('sent').textContent='Link copied. It holds the whole shell, so nothing is stored anywhere.';}
 catch(e){$('sent').textContent='Copy this link: '+url;}};
{const m=/^#s=([\w-]+)(?:&w=(.*))?$/.exec(location.hash),d=m&&S.decode(m[1]);
 if(d){let w='';try{w=decodeURIComponent(m[2]||'').slice(0,48);}catch(e){}gift={d,words:w};$('benchWrap').hidden=true;$('prose').hidden=true;$('lede').textContent='Somebody packed a firework for you. There’s no telling what it is until it opens. The bang will come a little later than you expect.';say(near()?'Turn the sound on. You can light it now, or keep it until midnight strikes.':'Turn the sound on, then light it.');}}
addEventListener('hashchange',()=>{if(/^#s=/.test(location.hash))location.reload();});

// ---- numbers in the text come from the model ----
{const v=S.SPEED*S.RIM;$('fV').textContent=Math.round(v*3.6/10)*10;let t=0;while(S.reach(v,3.4,t+.01)<S.BLOOM/2)t+=.01;$('fH').textContent=t<.45?'0.4':t<.55?'half':t.toFixed(1);$('fR').textContent=Math.round(S.toSky(.5*S.RIM)*100)+'%';}
let was=0;function frame(t){requestAnimationFrame(frame);const dt=(t-was)/1000;was=t;if(!visible||!sky)return;if(!held)sky.advance(dt);sky.draw();drawSide();}
new IntersectionObserver(e=>{visible=e[0].isIntersecting||(sky&&sky.busy);}).observe($('stage'));
addEventListener('resize',()=>{sky&&sky.resize();drawCase();});
setDist(400);sync();palette();cover();requestAnimationFrame(frame);
self.App={get sky(){return sky;},get design(){return design;},set design(d){design=d;sync();},fire};
})();
