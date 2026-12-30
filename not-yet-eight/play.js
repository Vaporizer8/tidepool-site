// Walking, talking, and holding out the shell.
(function(){
'use strict';
const S=window.Story,A=window.Sounds,D=window.Draw,$=s=>document.querySelector(s);
const cv=$('#view'),ctx=cv.getContext('2d'),KEY='tidepool-not-yet-eight';
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let g=S.newGame(),mode='title',queue=[],line=null,focus=null,aim=null,want=null,keys={},bumped=null,typed=0;
const ui={t:0,px:g.x,dir:1,cam:g.x,walk:0,moving:false,reach:0,lift:0,light:0,surf:0,boat:0,black:0,after:0,hit:{},words:[],sparks:[],glows:[],swing:0,swingT:0,focus:null,busy:true,playing:0,away:0,listen:0};
let speed=0,last=0,due={},fadeTo=null,ending=null;

// ---- saving: only ever between conversations ---------------------------------------------------------
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(g))}catch(e){}};
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY));if(!v||v.v!==1||Object.keys(S.THINGS).some(k=>!(k in v.holds)))return null;return v}catch(e){return null}};
const forget=()=>{try{localStorage.removeItem(KEY)}catch(e){}};

// ---- sounds in the air -----------------------------------------------------------------------------
function emit(t,strong){
 const id=g.holds[t];if(!id)return;
 const m=D.mouth(t),dist=Math.abs(m[0]-ui.px),near=Math.max(0,1-dist/950);
 ui.hit[t]=ui.t;
 if(!A.ready||strong||near>0){
  const v=strong?1:near*near*(S.SOUNDS[id].loud?.55:.5);
  A.play(id,{gain:v,pan:(m[0]-ui.px)/700,wet:.6+dist/700});
  const long=Math.max(1.5,Math.min(3.2,A.LEN[id]+.5));
  ui.words.push({id,x:m[0],y:m[1],t:ui.t,d:strong?long+.5:long,size:strong?46:27+near*13,a:strong?1:.35+near*.65,lo:strong?ui.left:undefined,hi:strong?ui.left+ui.vw:undefined});
 }
}
const PERIOD={SEA:3.4,DRIP:3.1,A:3.6,BARK:2.6,SCREECH:5.2,TINK:3.3,CHUG:2.7,WHISTLE:7.5,CROW:6,PURR:3.6,KETTLE:5,WALTZ:6.4,CREAK:4.5,TICK:1.1,KNOCK:4.2,CLINK:4,BELL:9,SQUEAK:4.6};
const mult={vane:1.1,fog:1.1,dog:1,cat:1.2,mast:1};
function chorus(){
 for(const s of S.spots(g)){const t=s.thing;if(!t||!S.sounding(g,t))continue;
  if(due[t]===undefined)due[t]=ui.t+.4+Math.random()*1.6;
  if(ui.t>due[t]){let p=PERIOD[g.holds[t]]*(mult[t]||1);if(t==='dog'&&g.holds.dog==='BARK'&&g.f.phase!=='night'){p=Math.abs(ui.px-1500)<330?1.5:4}
   if(mode!=='talk'||S.SOUNDS[g.holds[t]].fam==='water'||t==='clock'||Math.random()<.4)emit(t);due[t]=ui.t+p*(t==='clock'?1:.8+Math.random()*.5)}}
}

// ---- lines -----------------------------------------------------------------------------------------
function tell(lines){if(!lines||!lines.length)return;queue=queue.concat(lines);if(mode!=='talk'){mode='talk';aim=null;speed=0;next()}}
function next(){
 if(fadeTo)return;
 if(line&&line.ask)return;
 const l=queue.shift();
 if(!l){line=null;mode='walk';ui.playing=0;save();refresh(true);return}
 if(l.go){fade(()=>{if(l.do)l.do(g);g.scene=l.go[0];g.x=l.go[1];ui.px=g.x;ui.cam=g.x;ui.dir=g.scene==='quay'?ui.dir:1;due={};ui.words=[];focus=null;if(g.scene==='quay'&&ui.liftGo)ui.liftNow=1},()=>next());return}
 if(l.end){leave();return}
 if(l.do)l.do(g);
 line=l;
 if(l.play)emit(l.play,true);
 if(l.tune){ui.playing=ui.t+A.tune(g.holds.piano)||ui.t+8;if(g.holds.piano)ui.hit.piano=ui.t+99,setTimeout(()=>{ui.hit.piano=undefined},300)}
 if(l.fx)effect(l);
 if(l.light)ui.lightGo=1;
 if(l.t===undefined&&!l.ask){next();return}
 show(l);
}
function effect(l){
 if(l.fx==='stroke'){const on=g.scene==='tower';A.play('BELL',{gain:on?1:.75,pan:on?0:.5});ui.swing=1;ui.swingT=ui.t;ui.shake=ui.t;const x=on?470:Math.min(ui.left+ui.vw-130,Math.max(ui.left+130,ui.px+120));ui.words.push({id:'BELL',x,y:on?190:170,t:ui.t,d:3,size:on?84:66,a:1,lo:ui.left,hi:ui.left+ui.vw})}
 if(l.fx==='surf'){ui.surf=1;A.play('SEA',{gain:1});A.murmur(1);for(let i=0;i<5;i++)ui.words.push({id:'SEA',x:ui.left+ui.vw*(.1+.2*i),y:505-(i%2)*34,t:ui.t+i*.35,d:3.6,size:48,a:1})}
 if(l.fx==='lift'){ui.liftGo=1;if(g.scene==='quay')ui.liftNow=1}
 if(l.fx==='boat')ui.boatGo=1;
}
const txtWho=$('#text .who'),txt=$('#text .what'),acts=$('#acts');
function show(l){
 $('#panel').classList.add('talk');
 if(l.t!==undefined){txtWho.textContent=l.who||'';txtWho.hidden=!l.who;txt.className='what';txt.innerHTML='';l.t.split(' / ').forEach((q,i)=>{if(i)txt.append(document.createElement('br'));txt.append(q)});$('#text').scrollTop=0}
 acts.innerHTML='';
 if(l.ask)l.ask.forEach(([label,f],i)=>button(label,()=>{line=null;queue=f(g).concat(queue);next()},i===0));
 else button('Go on',next,true);
}
function button(label,f,go,html){const b=document.createElement('button');if(html)b.innerHTML=html;else b.textContent=label;if(go)b.className='go';b.addEventListener('click',()=>{A.start();f()});acts.append(b);return b}
const word=id=>id?S.SOUNDS[id].word:'nothing';
function shellFace(){D.icon($('#shell canvas').getContext('2d'),168,128,g.shell);const b=$('#shell b');b.textContent=g.shell?word(g.shell):'empty';b.style.color=g.shell?D.FAM[S.SOUNDS[g.shell].fam]:'#a9b0c8'}
// What you can do from where you stand.
let shown='';
function refresh(force){
 if(mode!=='walk')return;
 const s=focus,k=(s?s.id+s.label+s.verb+(s.thing?g.holds[s.thing]:''):'-')+g.shell+g.scene;
 if(k===shown&&!force)return;shown=k;shellFace();$('#panel').classList.remove('talk');ui.focus=s;
 acts.innerHTML='';txtWho.hidden=true;txt.className='what'+(s?'':' dim');
 if(!s){txt.textContent=g.scene==='quay'?'':'';txt.textContent=g.swaps||g.n.osk?'':'Walk about. Nobody is in a hurry.';return}
 txt.textContent=s.label+'.';
 button(s.verb,()=>doAct(s),true);
 if(s.thing){const b=button('',()=>doSwap(s),false,'');b.className='sw';const known=S.canSwap(g,s.thing)===null||s.thing==='sea';
  const i=(id)=>{const e=document.createElement('i');e.textContent=word(id);e.style.color=id?D.FAM[S.SOUNDS[id].fam]:'#a9b0c8';return e};
  if(known)b.append('Swap ',i(g.shell),' for ',i(g.holds[s.thing]));else b.append('Hold out the shell');
  b.setAttribute('aria-label',known?`Swap: put ${word(g.shell)} here and take ${word(g.holds[s.thing])}`:'Hold out the shell')}
}
function doAct(s){if(mode!=='walk')return;ui.dir=s.x>=ui.px+4?1:s.x<=ui.px-4?-1:ui.dir;tell(s.act(g))}
function doSwap(s){
 if(mode!=='walk'||!s.thing)return;const t=s.thing,m=D.mouth(t);ui.dir=m[0]>=ui.px?1:-1;
 const into=g.shell,outof=g.holds[t],lines=S.swap(g,t);
 if(lines[0].swap===undefined){tell(lines);return}
 // out of the one, into the other
 const hand=[ui.px+ui.dir*40,D.G-88];ui.reachGo=ui.t+1.1;
 const spark=(id,a,b,d0)=>{if(!id)return;for(let i=0;i<16;i++)ui.sparks.push({fam:S.SOUNDS[id].fam,x0:a[0],y0:a[1],x1:b[0],y1:b[1],t:ui.t+d0+i*.022,d:.55,r:i,w:12,h:30+(i%4)*12,s:2+Math.random()*3.6})};
 spark(outof,m,hand,0);spark(into,hand,m,.25);
 mode='wait';aim=null;ui.busy=true;shown='';acts.innerHTML='';
 if(outof)A.play(outof,{gain:.35});
 setTimeout(()=>{shellFace();mode='walk';const x=lines[0];if(into&&t!=='cup')x.play=t;if(t==='cock'&&into==='CROW')delete x.play;due[t]=ui.t+4;tell(lines)},calm?300:850);
}
function fade(mid,end){fadeTo={k:0,mid,end};ui.busy=true}
// after a mouse or finger the button lets go of the focus, so that space and enter go back to the game
for(const q of ['#shell','#think','#mute'])$(q).addEventListener('click',e=>{if(e.detail)e.currentTarget.blur()});
$('#shell').addEventListener('click',()=>{A.start();if(mode!=='walk')return;if(g.shell)A.play(g.shell,{gain:.8,wet:.2});tell([{t:S.ear(g)}])});
$('#think').addEventListener('click',()=>{A.start();if(mode==='walk')tell([{t:S.hint(g)}])});
$('#mute').addEventListener('click',e=>{const on=e.target.getAttribute('aria-pressed')==='true';e.target.setAttribute('aria-pressed',String(!on));e.target.textContent=on?'Sound on':'Sound off';A.mute(!on);A.start()});

// ---- moving ----------------------------------------------------------------------------------------
function nearest(){let b=null,bd=88;for(const s of S.spots(g)){let d=Math.abs(s.x-ui.px);if(want&&want===s.id)d-=60;if(d<bd){bd=d;b=s}}return b}
function step(dt){
 const W=S.SCENES[g.scene].w;let dir=(keys.ArrowRight||keys.d||keys.D?1:0)-(keys.ArrowLeft||keys.a||keys.A?1:0);
 if(dir){aim=null;want=null}else if(aim!==null){const d=aim-ui.px;if(Math.abs(d)<5){aim=null}else dir=Math.sign(d)}
 ui.moving=false;
 if(dir){speed=Math.min(speed+dt*330,430);if(speed<210)speed=210;let nx=ui.px+dir*speed*dt;if(aim!==null&&(aim-ui.px)*(aim-nx)<0)nx=aim;nx=Math.max(45,Math.min(W-45,nx));
  for(const w of S.walls(g)){const pad=w.from==='dog'?96:62;const side=ui.px<w.x?-1:1,lim=w.x+side*pad*(side>0&&w.from==='dog'?.9:1);
   if((side<0&&nx>lim&&dir>0)||(side>0&&nx<lim&&dir<0)){nx=lim;if(aim===null||Math.abs(aim-w.x)>pad+30||(aim-w.x)*side<0){if(bumped!==w.from){bumped=w.from;ui.px=nx;aim=null;if(w.from==='dog')emit('dog',true);tell(S.bump(g,w.from));return}}aim=null}}
  if(nx!==ui.px){ui.moving=true;ui.walk+=Math.abs(nx-ui.px)*.052}else aim=null;ui.px=nx;ui.dir=dir;if(bumped){const w=S.walls(g).find(w=>w.from===bumped);if(!w||Math.abs(ui.px-w.x)>240)bumped=null}
 }else speed=0;
 g.x=ui.px;if(g.scene==='quay'&&ui.px>1600)g.f.dogpast=1;
 focus=nearest();if(focus&&want&&focus.id!==want&&aim!==null)focus=null;
}
cv.addEventListener('pointerdown',e=>{
 A.start();if(mode==='talk'){if(!(line&&line.ask))next();return}
 if(mode!=='walk')return;
 const r=cv.getBoundingClientRect(),x=ui.left+(e.clientX-r.left)/r.width*ui.vw;hold=e.pointerId;go(x,true);cv.setPointerCapture&&cv.setPointerCapture(e.pointerId)});
let hold=null;
cv.addEventListener('pointermove',e=>{if(hold!==e.pointerId||mode!=='walk')return;const r=cv.getBoundingClientRect();heldAt=(e.clientX-r.left)/r.width});
let heldAt=null;const drop=()=>{hold=null;heldAt=null};cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);
function go(x,snap){want=null;let b=null,bd=70;if(snap)for(const s of S.spots(g)){const m=s.thing?D.mouth(s.thing)[0]:s.x,d=Math.min(Math.abs(s.x-x),Math.abs(m-x));if(d<bd){bd=d;b=s}}
 if(b){want=b.id;const side=ui.px<b.x?-1:1,off=b.kind==='door'||b.kind==='sight'||g.scene!=='quay'&&b.id==='stair'?0:b.kind==='who'?62:46;aim=b.x+side*off;if(Math.abs(ui.px-b.x)<=off+6)aim=null;if(b.id==='fog')aim=Math.max(aim,60)}else{const e=(x-ui.left)/ui.vw;aim=snap&&g.scene==='quay'&&(e>.82||e<.18)?x+(e>.5?1:-1)*ui.vw*.5:x}speed=210}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;const onButton=document.activeElement&&/BUTTON|A/.test(document.activeElement.tagName);
 if(!$('#note').hidden){if(e.key==='Escape')$('#noteclose').click();return}
 if(mode==='title'||mode==='end')return;
 if(/^Arrow(Left|Right)$|^[aAdD]$/.test(e.key)){keys[e.key]=true;e.preventDefault();if(onButton)document.activeElement.blur();A.start();return}
 if(e.repeat)return;
 const press=e.key==='Enter'||e.key==='ArrowUp'||e.key==='w'||e.key==='W'||e.key==='e'||e.key==='E',sh=e.key===' '||e.key==='s'||e.key==='S';
 if(onButton&&(e.key==='Enter'||e.key===' '))return; // the button that has the focus gets it
 if(press||sh){e.preventDefault();A.start();if(mode==='talk'){if(line&&line.ask)acts.querySelector('button').focus();else next()}else if(mode==='walk'&&focus)press?doAct(focus):doSwap(focus)}
});
addEventListener('keyup',e=>{delete keys[e.key]});addEventListener('blur',()=>{keys={}});

// ---- the picture -----------------------------------------------------------------------------------
function size(){const r=$('#stage').getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);const w=Math.round(r.width*d),h=Math.round(r.height*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
addEventListener('resize',size);
const ease=(v,to,rate,dt)=>v+(to-v)*(1-Math.exp(-rate*dt));
function tick(now){
 const dt=Math.min(.05,(now-last)/1000||0);last=now;advance(dt);
 if(mode==='end')D.crossing(ctx,cv.width,cv.height,ui,g,S);else D.frame(ctx,cv.width,cv.height,ui,g,S);
 requestAnimationFrame(tick);
}
function advance(dt){
 ui.t+=dt;
 if(mode==='end'){ui.away+=dt;ui.listen=ease(ui.listen,ui.listenGo?1.05:0,2,dt);ui.black=ease(ui.black,ui.blackGo||0,1.6,dt);return}
 if(mode==='walk'){step(dt);if(heldAt!==null&&mode==='walk'){aim=ui.left+heldAt*ui.vw;want=null;if(Math.abs(aim-ui.px)<14)aim=null}if(mode==='walk')refresh()}else ui.moving=false;
 if(mode!=='title')chorus();
 ui.busy=mode!=='walk';ui.focus=focus;
 const W=S.SCENES[g.scene].w,lead=g.scene==='quay'?ui.dir*Math.min(90,ui.vw*.1):0;ui.cam=calm?ui.px:ease(ui.cam,ui.px+lead,3.4,dt);
 if(mode==='title')ui.cam=ui.px+140;
 ui.reach=ease(ui.reach,ui.reachGo>ui.t?1:0,10,dt);if(ui.reach<.02)ui.reach=0;
 const night=g.f.phase==='night';ui.lift=ui.liftNow||(night&&!ui.liftGo)?ease(ui.lift,1,night&&!ui.liftGo?99:.7,dt):0;if(ui.lift>.995)ui.lift=1;
 ui.light=ease(ui.light,(ui.lightGo||g.f.phase==='seven')&&!night?1:0,.8,dt);
 if(night){if(ui.boatGo)ui.boat=Math.min(1,ui.boat+dt/6);else if(!queue.length&&mode==='walk')ui.boat=1;ui.after+=dt/20}
 ui.swing=ease(ui.swing,0,.35,dt);ui.playing=ui.playing>ui.t?ui.playing:0;
 A.murmur(g.scene==='quay'&&(g.holds.sea==='SEA'||ui.surf)?Math.max(.25,1-Math.max(0,ui.px-900)/2200):0);
 ui.words=ui.words.filter(w=>ui.t<w.t+w.d);ui.sparks=ui.sparks.filter(p=>ui.t<p.t+p.d);
 if(fadeTo){const f=fadeTo;f.k+=dt/.32;if(f.k>=1&&!f.done){f.done=1;f.mid()}ui.black=f.k<1?f.k:Math.max(0,2-f.k);if(f.k>=2){fadeTo=null;ui.black=0;f.end()}}
}

// ---- beginning and end ------------------------------------------------------------------------------
function begin(old){
 A.start();if(document.activeElement)document.activeElement.blur();$('#title').hidden=true;$('#think').hidden=false;
 g=old||S.newGame();Object.assign(ui,{px:g.x,cam:g.x+140,dir:1,lift:0,light:0,surf:0,boat:g.f.phase==='night'?1:0,liftNow:0,liftGo:0,lightGo:0,boatGo:0,after:0,words:[],sparks:[],hit:{},away:0,listen:0,listenGo:0,blackGo:0,black:0,playing:0});
 due={};focus=null;want=null;aim=null;shown='';queue=[];line=null;mode='walk';shellFace();
 if(!old){forget();tell(S.OPENING.map((t,i)=>({t,ear:i===2})));}
 else refresh(true);
}
function leave(){
 fade(()=>{},()=>{});fadeTo=null;ui.black=1;ui.blackGo=0;mode='end';line=null;A.murmur(.35);ui.words=[];
 document.querySelector('#game').style.gridTemplateRows='1fr';document.querySelector('#game').style.gridTemplateColumns='1fr';$('#panel').hidden=true;$('#think').hidden=true;$('#end').hidden=false;size();
 const L=S.epilogue(g);let i=-1;const p=$('#endtext'),row=$('#endrow');forget();
 const on=()=>{i++;if(i<L.length){p.style.opacity=0;row.innerHTML='';setTimeout(()=>{p.textContent=L[i];p.style.opacity=1;
   if(i>=1&&/take the shell out/.test(L[i]))ui.listenGo=.4;if(/^You hold it|^It’s empty/.test(L[i])){ui.listenGo=1;if(g.shell)A.play(g.shell,{gain:.9})}
   if(i===L.length-1&&!g.shell){A.murmur(1);A.play('SEA',{gain:.8})}
   const b=document.createElement('button');b.textContent=i===L.length-1?'The end':'Go on';b.className='go';b.addEventListener('click',on);row.append(b);b.focus({preventScroll:true})},calm?0:700)}
  else{p.textContent='';row.innerHTML='';const h=S.home(g);p.textContent=h===S.TOTAL?'Every sound in Sund was back where it belonged.':`${h} of the ${S.TOTAL} sounds in Sund were back where they belonged.`;
   const mk=(t,f,go)=>{const b=document.createElement('button');b.textContent=t;if(go)b.className='go';b.addEventListener('click',f);row.append(b)};
   mk('How it was made',()=>{$('#note').hidden=false;$('#noteclose').focus({preventScroll:true});$('#note').scrollTop=0},true);mk('Play again',()=>{location.reload()});mk('Back to the Tidepool',()=>{location.href='../index.html'})}};
 on();
}
$('#noteclose').addEventListener('click',()=>{$('#note').hidden=true});
$('#begin').addEventListener('click',()=>begin(null));
const old=load();if(old&&(old.swaps||Object.keys(old.n).length)){$('#resume').hidden=false;$('#resume').className='go';$('#begin').className='';$('#begin').textContent='Begin again';$('#resume').addEventListener('click',()=>begin(old))}
size();shellFace();txt.textContent='';ui.vw=800;ui.left=300;requestAnimationFrame(tick);
// for the test player
window.game={get g(){return g},set g(v){begin(v)},ui,get mode(){return mode},get line(){return line},get focus(){return focus},next,doAct,doSwap,go,tell,advance,S};
})();
