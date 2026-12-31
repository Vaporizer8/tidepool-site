(function(){
const $=i=>document.getElementById(i),cv=$('surface'),P=MIX.P,N=12,NAMES=[...P.paints.map(p=>p.name),'Medium'];
const coarse=matchMedia('(pointer:coarse)').matches,tall=innerWidth<760;
const PW=tall?768:1024,PH=tall?800:768,W=tall?768:1464,H=tall?1230:768;
// wells along the outer edge of the palette
const wells=NAMES.map((n,i)=>tall?{x:64+(i%6)*128,y:PH+222+Math.floor(i/6)*120,r:37}:{x:W-158+(i%2)*106,y:62+Math.floor(i/2)*124,r:37});
let E;
try{E=PaintEngine(cv,{W,H,PW,PH,wells,undos:coarse?4:8,layers:6})}
catch(e){console.error(e);$('fail').hidden=false;$('fail').textContent='This needs WebGL 2 with floating-point textures, and this browser doesn’t offer them. The part below about blue and yellow still works.';$('controls').hidden=true}
$('stage').style.aspectRatio=W+'/'+H;$('stage').classList.toggle('tall',tall);
const PAPERS={white:P.bands.map(()=>.92),kraft:MIX.spectrum([6,0,0,3,0,1,0,.06,0,0,0,0]).map(MIX.outer),black:P.bands.map(()=>.035)};
const LAMPS={day:['Daylight',[1,1,1],'Plain daylight, the light most paint is judged by.'],candle:['Candle',[1,.72,.36],'A candle has hardly any blue in it, so your blues have little left to send back.'],tube:['Shop light',[.93,1,.95],'A three-band fluorescent tube. It shines in a few narrow colours and leaves gaps between them.'],street:['Street lamp',[1.05,.5,.02],'The old orange sodium lamp shines at a single wavelength, so there is no colour left to see. Only light and dark.'],moon:['Moon',[.14,.21,.36],'By moonlight you see with the rods of your eye, which are blind to red. Reds go black and blues hold on.']};
let lamp='day',tool='brush',size=26,own=[0,1,0,0,0,0,0,0,0,0,0,0],vol=0,queue=[],show=null,stroke=null,out=new Array(12).fill(1),asScreen=false,used=false,touchedPaper=false,idle=0,paper='white';

const parts=a=>{const s=a.reduce((p,q)=>p+q,0);if(s<1e-4)return[];return a.map((v,i)=>[v/s,i]).filter(q=>q[0]>=.006).sort((p,q)=>q[0]-p[0])};
const words=a=>parts(a).map(([v,i])=>`${NAMES[i]} ${v<.01?'<1':Math.round(v*100)}%`).join(', ');
const paintOnly=a=>{const b=a.slice();b[11]=0;return b.some(v=>v>1e-4)};
const say=t=>{$('say').innerHTML=t};

// ---- labels for the wells
const tags=wells.map((w,i)=>{const b=document.createElement('button');b.type='button';b.className='tag';b.style.left=w.x/W*100+'%';b.style.top=(w.y+w.r+5)/H*100+'%';b.innerHTML='<i></i>'+NAMES[i];b.title=i<11?P.paints[i].full+', '+P.paints[i].ci:'clear medium';b.setAttribute('aria-label','Load the brush with '+NAMES[i]);b.addEventListener('click',()=>pick(i));$('tags').append(b);return b});
function tint(){const l=asScreen?'day':lamp;tags.forEach((b,i)=>{const a=new Array(12).fill(0);if(i<11){a[i]=1;if(i)a[0]=i===10?3:8}b.firstChild.style.background=i<11?MIX.colour(a,l):'transparent'})}

// ---- the brush
const LOAD=1.25;
function showBrush(){if(!E)return;const a=tool==='rag'?new Array(12).fill(0):E.onBrush(),t=a.reduce((p,q)=>p+q,0);
 $('drop').style.background=paintOnly(a)?(asScreen?MIX.screen(a):MIX.colour(a,lamp)):'transparent';
 if(tool==='brush'&&t>.03)own=a.slice();
 $('onbrush').textContent=tool==='rag'?'A rag. It lifts wet paint off.':t<.03?(tool==='knife'?'A clean knife. It pushes wet paint about.':'A clean brush.'):words(a)+(tool==='knife'?' on the knife':'')}
function pick(i){if(!E)return;stopShow();if(tool!=='brush')setTool('brush');const a=new Array(12).fill(0);a[i]=1;E.load(a,LOAD);own=a;vol=1;showBrush();
 say(i===11?'<b>Clear medium</b> has no colour. Mixed into a paint it thins it, so what lies underneath shines through.':`<b>${NAMES[i]}</b> is ${P.paints[i].full} (${P.paints[i].ci}).`+(i>=6&&i<=9?' Straight from the tube it’s almost black. A little goes a long way. The dot beside its name shows it let down with white.':''))}
function setTool(t){if(tool===t)return;tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t));
 if(E){if(t==='brush')E.load(own,LOAD);else if(t==='knife')E.load(new Array(12).fill(1),0)}
 cv.style.cursor=t==='look'?'help':'none';$('ring').hidden=true;
 if(t==='look')say('Tap anywhere on the painting to see what’s in it.');showBrush()}
const KIND={brush:{up:.12,dn:.17,Q:2.2,bristle:.85,grit:.75,hard:.8,flow:.11},knife:{up:.38,dn:.42,Q:1.3,bristle:.12,grit:0,hard:.86,flow:0},rag:{up:.32,dn:0,Q:1,bristle:.2,grit:.2,hard:.6,flow:0,keep:true}};
let seed=1;
// a stroke turns points into stamps an even distance apart, along a curve through the midpoints
function Stroke(o){const k=Object.assign({},KIND[o.tool||'brush'],o.k||{});let last=null,ctl=null,left=0,n=0,dist=0,dx=1,dy=0;const sd=(seed=(seed*7.31+1.7)%50);const list=[];
 function put(x,y,pr){const r=Math.max(2.2,o.r*(o.taper?.12+.88*pr:(.45+.55*pr)*Math.min(1,.72+n*.07)));n++;
  const v=o.flow===0?0:Math.exp(-dist/(o.r*(o.range||26)));
  list.push([x,y,r,Object.assign({},k,{seed:sd,press:Math.min(1,.6+n*.13)*(o.press||1)*(o.taper?.35+.65*pr:1),flow:k.flow*v,pal:!!o.pal,dx,dy})])}
 function seg(a,c,b){const L=Math.hypot(c[0]-a[0],c[1]-a[1])+Math.hypot(b[0]-c[0],b[1]-c[1]),m=Math.max(1,Math.ceil(L/1.5));let p=a;
  for(let i=1;i<=m;i++){const t=i/m,u=1-t,q=[u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1],a[2]*u+b[2]*t],d=Math.hypot(q[0]-p[0],q[1]-p[1]);left-=d;dist+=d;if(d>.01){dx+=((q[0]-p[0])/d-dx)*.25;dy+=((q[1]-p[1])/d-dy)*.25;const h=Math.hypot(dx,dy)||1;dx/=h;dy/=h}if(left<=0){put(q[0],q[1],q[2]);left=Math.max(1,o.r*q[2]/6)}p=q}}
 return{list,o,add(x,y,pr){const p=[x,y,pr===undefined?1:pr];if(!ctl){ctl=last=p;left=0;return}
   if(!n){const h=Math.hypot(x-ctl[0],y-ctl[1]);if(h<.5)return;dx=(x-ctl[0])/h;dy=(y-ctl[1])/h}
   const mid=[(ctl[0]+x)/2,(ctl[1]+y)/2,(ctl[2]+p[2])/2];seg(last,ctl,mid);last=mid;ctl=p},
  end(){if(ctl&&ctl!==last)seg(last,ctl,ctl);if(n<4){for(let i=n;i<5;i++)put(ctl[0]+.7*i,ctl[1],ctl[2])}}}}

// ---- pointer
const at=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width*W,(e.clientY-b.top)/b.height*H]};
const onPaper=(x,y)=>x<PW&&y<PH;
const pr=e=>e.pointerType==='pen'&&e.pressure>0?Math.min(1,.25+e.pressure*1.1):1;
let down=null;
function begin(x,y,p){const pal=!onPaper(x,y);
 if(!pal){E.remember();touchedPaper=true;$('undo').disabled=false}
 if(tool==='brush'){E.topUp(LOAD)}
 stroke=Stroke({tool,pal,r:pal?Math.max(size,20):size,flow:pal&&!down.well?0:1,range:pal?5:26,k:pal&&tool==='brush'?{up:.24,Q:1.2,flow:.07}:{}});stroke.add(x,y,p);queue.push(stroke)}
if(E){
cv.addEventListener('pointerdown',e=>{if(e.button||down)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
 stopShow();$('hint').hidden=true;const[x,y]=at(e);down={id:e.pointerId,x,y,moved:false,well:false};used=true;
 if(tool==='look'){look(x,y);return}
 const w=wells.findIndex(q=>Math.hypot(q.x-x,q.y-y)<q.r+7);
 if(w>=0&&tool!=='rag'){pick(w);down.well=true;return}
 if(onPaper(x,y))begin(x,y,pr(e))});
cv.addEventListener('pointermove',e=>{ring(e);if(!down||e.pointerId!==down.id)return;
 const ev=e.getCoalescedEvents?e.getCoalescedEvents():[];for(const q of ev.length?ev:[e]){const[x,y]=at(q);
  if(tool==='look'){look(x,y);return}
  if(!stroke){if(Math.hypot(x-down.x,y-down.y)<9)continue;begin(down.x,down.y,pr(e))}
  stroke.add(x,y,pr(q))}});
const up=e=>{if(!down||e.pointerId!==down.id)return;const d=down;down=null;
 if(stroke){stroke.end();stroke.done=true;stroke=null;idle=performance.now();return}
 if(tool==='brush'&&!d.well&&e.type==='pointerup'){const a=E.at(d.x,d.y)[0];if(a.reduce((p,q)=>p+q,0)>.08){E.take(d.x,d.y,Math.max(9,size*.4),LOAD);showBrush();say('That colour is on your brush now.')}else say('Tap a puddle to pick up its colour, or drag through it to mix.')}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('pointerleave',()=>{$('ring').hidden=true});
}
function ring(e){if(e.pointerType==='touch'||tool==='look'){$('ring').hidden=true;return}const b=cv.getBoundingClientRect(),[x,y]=at(e),r=(onPaper(x,y)?size:Math.max(size,20))*b.width/W,g=$('ring');g.hidden=false;g.style.width=g.style.height=2*r+'px';g.style.transform=`translate(${e.clientX-b.left-r}px,${e.clientY-b.top-r}px)`}

// ---- what lies at a spot
const ORD=['On top','Under that','Under that','Under that','Under that','Under that','At the bottom'];
function look(x,y){const l=E.at(x,y).map(a=>a.map((v,i)=>onPaper(x,y)?v*out[i]:v)).filter(a=>a.reduce((p,q)=>p+q,0)>.03);
 if(!l.length){say(onPaper(x,y)?'Bare paper.':'Clean palette.');curve([]);return}
 say(l.slice(0,3).map((a,i)=>`<span class="chip" style="background:${paintOnly(a)?MIX.colour(a,lamp):'transparent'}"></span>${l.length>1?`<b>${ORD[i]}:</b> `:''}${words(a)}.`).join(' '));curve([[a2(l[0]),MIX.colour(l[0],lamp)]])}
const a2=a=>MIX.spectrum(a).map(MIX.outer);
function curve(list){$('curveBox').hidden=!list.length;if(list.length)plot($('curve'),list)}

// ---- a chart of how much of each wavelength comes back
const WAVE=l=>{let r=0,g=0,b=0;if(l<440){r=(440-l)/60;b=1}else if(l<490){g=(l-440)/50;b=1}else if(l<510){g=1;b=(510-l)/20}else if(l<580){r=(l-510)/70;g=1}else if(l<645){r=1;g=(645-l)/65}else r=1;const f=l<420?.45+.55*(l-380)/40:l>680?.35+.65*(720-l)/40:1;return`rgb(${[r,g,b].map(v=>Math.round(255*Math.pow(Math.max(0,v*f),.8))).join()})`};
function plot(c,list,tags_){const b=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=b.width||300,h=b.height||150;c.width=w*d;c.height=h*d;const g=c.getContext('2d');g.scale(d,d);
 const cs=getComputedStyle($('probe')),ink=cs.color,line=cs.borderTopColor,L=34,B=30,X=l=>L+(l-400)/300*(w-L-8),Y=v=>8+(1-v)*(h-B-8);
 g.font='12px "Work Sans",sans-serif';g.strokeStyle=line;g.fillStyle=ink;g.textAlign='right';g.lineWidth=1;
 for(const v of[0,.5,1]){g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-8,Y(v));g.stroke();g.fillText(v*100+'%',L-4,Y(v)+4)}
 for(let x=L;x<w-8;x++){g.fillStyle=WAVE(400+(x-L)/(w-L-8)*300);g.fillRect(x,h-B+4,1.5,7)}
 g.fillStyle=ink;g.textAlign='center';for(const l of[450,550,650])g.fillText(l+(l===650?' nm':''),X(l),h-3);
 list.forEach(([R,col,name,nx],i)=>{const path=()=>{g.beginPath();P.bands.forEach((l,j)=>j?g.lineTo(X(l),Y(R[j])):g.moveTo(X(l),Y(R[j])))};g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=5;path();g.stroke();g.strokeStyle=col;g.lineWidth=3;path();g.stroke();
  if(name){const j=nx,x=X(P.bands[j]),y=Y(R[j]);g.fillStyle=ink;g.textAlign='left';g.fillText(name,Math.max(L+2,Math.min(w-10-g.measureText(name).width,x-20)),y-12)}})}

// ---- lamps
let lampAnim=null;
function setLamp(k){lamp=k;document.querySelectorAll('[data-lamp]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lamp===k));document.body.dataset.lamp=k;
 if(E){const to=P.lamps[k].flat(),from=lampAnim?lampAnim.now:lampNow;lampAnim={from,to,t0:performance.now(),now:from}}
 say(LAMPS[k][2]);tint();showBrush()}
let lampNow=P.lamps.day.flat();
document.querySelectorAll('[data-lamp]').forEach(b=>b.addEventListener('click',()=>{if(asScreen)setScreen(false);setLamp(b.dataset.lamp)}));
function setScreen(v){asScreen=v;$('screen').setAttribute('aria-pressed',v);if(v&&lamp!=='day')setLamp('day');if(E)E.screen(v);tint();showBrush();
 say(v?'The same brushstrokes and the same paint, but mixed the way screens do it, by averaging the finished colours.':'Back to paint.')}
$('screen').addEventListener('click',()=>setScreen(!asScreen));

// ---- buttons
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tool==='brush'&&tool==='brush')return;setTool(b.dataset.tool)}));
$('size').addEventListener('input',()=>{size=+$('size').value});
$('undo').addEventListener('click',()=>{stopShow();flush();if(E.undo()){say('Taken back.')}$('undo').disabled=!E.undoCount;showBrush()});
$('dry').addEventListener('click',()=>{stopShow();flush();if(E.dryOut()){$('undo').disabled=false;say(E.dryCount===6?'Dry. That was the sixth layer, and the last this paper will hold.':'Dry. What you paint now lies on top and won’t stir up what’s underneath. The palette is still wet.')}else say('This paper holds six dry layers, and it has them.')});
$('scrape').addEventListener('click',()=>{stopShow();flush();E.clearPalette();say('A clean palette.')});
function sheet(k){stopShow();flush();paper=k||paper;E.clearPaper();E.paper(PAPERS[paper]);$('undo').disabled=true;touchedPaper=false;put(null)}
document.querySelectorAll('[data-paper]').forEach(b=>b.addEventListener('click',()=>{sheet(b.dataset.paper);say(b.dataset.paper==='black'?'Black paper. Thin paint nearly vanishes on it, and white shows how well it covers.':'A new sheet.')}));
$('save').addEventListener('click',()=>{flush();E.show();const c=document.createElement('canvas');c.width=PW;c.height=PH;c.getContext('2d').drawImage(cv,0,0,PW,PH,0,0,PW,PH);const u=c.toDataURL('image/png');$('shotImg').src=u;$('shotLink').href=u;$('shot').hidden=false;$('shotClose').focus()});
$('shotClose').addEventListener('click',()=>{$('shot').hidden=true;$('save').focus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('shot').hidden=true;if((e.ctrlKey||e.metaKey)&&e.key==='z'&&E&&!$('undo').disabled){e.preventDefault();$('undo').click()}
 if(e.target.matches&&e.target.matches('input'))return;if(e.key==='['||e.key===']'){size=Math.max(4,Math.min(90,size*(e.key===']'?1.15:.87)));$('size').value=size}});

// ---- take a tube out of the finished painting
NAMES.slice(0,11).forEach((n,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','true');b.innerHTML=`<i style="background:${MIX.colour(P.paints.map((_,k)=>k===i?1:k===0&&i?(i===10?3:8):0).concat(0))}"></i>${n}`;
 b.addEventListener('click',()=>{stopShow();flush();out[i]=out[i]?0:1;b.setAttribute('aria-pressed',!!out[i]);E.only(out);const gone=NAMES.filter((_,k)=>!out[k]);$('outsay').textContent=gone.length?`The painting as it would be without any ${gone.join(' or ').toLowerCase()} in it. Nothing is lost: press again to put it back.`:'Everything is back in.'});$('tubes').append(b)});

// ---- how do I mix this?
let found=null;
function solve(){const h=$('want').value,r=MIX.recipe(MIX.unhex(h));found=r.mix;$('wantA').style.background=h;$('wantB').style.background=MIX.colour(r.mix);
 $('wantSay').textContent=words(r.mix)+'. '+(r.off<3?'You couldn’t tell the two apart from across a room.':r.off<10?'Close, but that’s as near as three of these tubes get.':'Paint can’t do that. Screens glow and paint doesn’t, so this is the nearest there is.')}
$('want').addEventListener('input',solve);solve();
$('wantGo').addEventListener('click',()=>{if(!E)return;stopShow();setTool('brush');E.load(found,LOAD);showBrush();say('It’s on your brush.');$('stage').scrollIntoView({behavior:'smooth',block:'nearest'})});

// ---- pictures that paint themselves
function stopShow(){if(!show)return;show=null;queue=[];$('playing').hidden=true;showBrush()}
function play(name,fast){stopShow();if(!E)return;setTool('brush');if(asScreen)setScreen(false);if(lamp!=='day')setLamp('day');
 if(out.some(v=>!v)){out.fill(1);E.only(out);document.querySelectorAll('#tubes button').forEach(b=>b.setAttribute('aria-pressed','true'))}
 sheet('white');E.forget();touchedPaper=true;const pic=PICTURES(PW/PH/2)[name]();let total=0;pic.forEach(s=>total+=s.dry?0:1);
 show={list:pic,i:0,name,rate:name==='hedge'?700:420,fast};$('playing').hidden=false;$('hint').hidden=true;
 say(name==='hedge'?'Painting a hedge. Every leaf is the same green, or looks it. When it’s done, light the candle.':name==='lemon'?'Painting a lemon. The leaf has no green from a tube in it, only lemon and blue.':'Painting the sea at four in the afternoon.')}
document.querySelectorAll('[data-pic]').forEach(b=>b.addEventListener('click',()=>{play(b.dataset.pic);const r=$('stage').getBoundingClientRect();if(r.top<0||r.top>innerHeight*.6)$('stage').scrollIntoView({behavior:'smooth',block:'start'})}));
$('playing').addEventListener('click',()=>{if(show){show.fast=true}});
function feed(budget){ // move the picture's strokes into the queue
 while(show&&budget>0){const s=show.list[show.i++];if(!s){const n=show.name;show=null;$('playing').hidden=true;E.load(own,LOAD);if(n==='hedge'){say('Done. It’s one flat green by daylight. Now light the <b>candle</b>.')}else if(n)say('Done, and still wet. Paint into it, or change the lamp.');showBrush();idle=performance.now();return}
  if(s.dry){E.dryOut();E.forget();continue}
  E.load(s.m,LOAD);const X=q=>[s.abs?q[0]:PW/2+q[0]*PH,s.abs?q[1]:q[1]*PH];const st=Stroke({r:s.abs?s.r:s.r*PH,range:s.range||60,pal:!!s.abs,taper:s.taper,press:s.press,k:s.quiet?{bristle:.35,grit:0,hard:.7,dn:.34,up:.3}:{bristle:s.soft?.5:.8,grit:.3,hard:s.soft?.35:.8}});
  s.p.forEach((q,i)=>st.add(...X(q),s.taper?Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,i/(s.p.length-1)))),.6):1));st.end();for(const a of st.list)E.stamp(...a);E.refill();budget-=st.list.length}}

// ---- the loop
function run(n){let k=0;while(queue.length&&k<n){const q=queue[0];if(!q.at)q.at=0;while(q.at<q.list.length&&k<n){E.stamp(...q.list[q.at++]);k++}
  if(q.at>=q.list.length){if(!q.done)break;queue.shift();E.refill();showBrush()}else break}return k}
function flush(){let g=0;while(queue.length&&g++<400){queue.forEach(q=>q.done=true);run(4000)}stroke=null}
function frame(t){
 if(show)feed(show.fast?2600:show.rate);
 run(320);
 if(lampAnim){const a=lampAnim,u=Math.min(1,(t-a.t0)/500),v=u*u*(3-2*u);a.now=a.from.map((x,i)=>x+(a.to[i]-x)*v);lampNow=a.now;E.lamp(a.now,LAMPS[lamp][1]);if(u>=1)lampAnim=null}
 E.show();
 if(idle&&t-idle>15000&&!down&&!show){idle=0;keep()}
 requestAnimationFrame(frame)}

// ---- keep the painting between visits, in this browser only
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('wet-paint',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=no});
async function put(v){try{const d=await db();const tx=d.transaction('p','readwrite');v?tx.objectStore('p').put(v,'now'):tx.objectStore('p').delete('now');tx.oncomplete=()=>d.close()}catch(_){}}
function keep(){if(E&&touchedPaper&&used)try{const o=E.save();o.paper=paper;put(o)}catch(_){}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&idle){idle=0;keep()}});
async function fetchOld(){try{const d=await db();return await new Promise(ok=>{const r=d.transaction('p').objectStore('p').get('now');r.onsuccess=()=>{ok(r.result);d.close()};r.onerror=()=>ok(null)})}catch(_){return null}}

// ---- blue and yellow, below the easel
const LEM=1,BLU=8,strip=()=>{const n=9;for(const[id,f]of[['asPaint',MIX.colour],['asScreen',MIX.screen]]){$(id).innerHTML='';for(let i=0;i<n;i++){const t=[0,.02,.05,.1,.2,.35,.55,.78,1][i],a=new Array(12).fill(0);a[LEM]=1-t;a[BLU]=t;a[0]=.6;const s=document.createElement('span');s.style.background=f(a);$(id).append(s)}}
 const y=new Array(12).fill(0),b=y.slice(),m=y.slice();y[LEM]=1;b[BLU]=1;b[0]=4;m[LEM]=1;m[BLU]=.12;m[0]=.4;
 plot($('why'),[[a2(y),MIX.colour(y),'lemon',10],[a2(b),MIX.colour(b),'blue and white',2],[a2(m),MIX.colour(m),'both',9]])};
const twins=()=>{const h=PICTURES(.6).HEDGE;const[a,b]=h;$('twA').style.background=MIX.colour(a);$('twB').style.background=MIX.colour(b);$('twC').style.background=MIX.colour(a,'candle');$('twD').style.background=MIX.colour(b,'candle');plot($('twin'),[[a2(a),MIX.colour(a),'ochre and green',13],[a2(b),MIX.colour(b),'lemon and blue',6]])};
const charts=()=>{strip();twins()};charts();addEventListener('resize',charts);if(document.fonts)document.fonts.ready.then(charts);

if(E){E.paper(PAPERS.white);E.clearPalette();E.load(own,LOAD);vol=1;tint();showBrush();
 fetchOld().then(o=>{let ok=false;if(o&&!used&&!show){try{ok=E.restore(o)}catch(_){}if(ok){paper=o.paper||'white';touchedPaper=true;$('hint').hidden=true;say('Your painting is still here, and still wet.')}}
  if(!ok&&!used&&!location.hash.startsWith('#still')){ // an unseen hand mixes the first green on the palette
   const px=tall?390:PW+140,py=tall?PH+92:PH/2,w=tall?210:62,h=tall?34:190,m=i=>{const a=new Array(12).fill(0);if(Array.isArray(i))i.forEach(([k,v])=>a[k]=v);else a[i]=1;return a};
   const z=(x0,x1,n)=>Array.from({length:n},(_,i)=>tall?[px+(x0+(x1-x0)*i/(n-1))*w,py+(i%2?h:-h)]:[px+(i%2?w:-w),py+(x0+(x1-x0)*i/(n-1))*h]);
   show={name:'',rate:9,i:0,list:[{abs:1,m:m(1),r:30,range:200,p:z(-1.25,.35,9)},{abs:1,m:m([[8,1],[0,3]]),r:26,range:14,p:z(1.25,-.45,9)}]}}});
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
 requestAnimationFrame(frame)}
window.WET={E,play,setLamp,setScreen,get show(){return show},flush,MIX};
})();
