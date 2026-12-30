/* An empty board and a box of parts. */
(function(){
'use strict';
const {Board,T}=Marbles,{View,Roller,INK,reach}=MarbleView,S=MarbleSound,$=q=>document.querySelector(q),W=15,H=16;
const COL=['#ff9d4a','#6cc4ff','#93e27c','#ff86b6','#c5a0ff','#f6e7b4'],COLN=['orange','blue','green','pink','purple','cream'],LOOSE='#d9dfdb';
const KINDS=[
 ['slope','Slope','Rolls the marble one square to the side. Tap again to turn it round.'],
 ['cross','Bridge','Two tracks cross without touching: down stays down, sideways stays sideways.'],
 ['switch','Switch','Sends the marble one way and flips for the next one. Tap again to set the side it starts on.'],
 ['gate','Gate','Sends the marble the way it points and stays as it is. Only of use on a rod, so give it a colour that something else moves.'],
 ['pedal','Pedal','Pushes everything on its rod to one side. Tap again for the other side. It needs a colour to do anything.'],
 ['bell','Bell','Rings and lets the marble through. Tap again for the next note.'],
 ['cup','Cup','Catches the marble. Nothing trips the lever, so no more marbles come.'],
 ['rub','Take away','Removes a part.']];
// a part: {t, c: colour 0-5 or -1, v: note or pedal side or start side of a loose switch, m: crossed belt}
let parts=new Map(),start=[0,0,0,0,0,0],hop=7,tool='switch',col=-1,b,v,r,past=[],bells=[],log=[],count=0,task=null,curs=null,keep=false;
const at=(x,y)=>y*W+x;
function build(reset=true){
  const old=b&&b.s,oldKey=b&&b.key;b=new Board(W,H);b.key={};
  for(let i=0;i<6;i++){b.link(COLN[i]+' rod','ctl',{colour:COL[i],off:.2+.12*i});b.s[i]=start[i]}
  for(const [i,p] of parts){const x=i%W,y=(i-x)/W;let g=-1;
    if(p.t===T.TOGGLE||p.t===T.GATE||p.t===T.PUSH){g=p.c>=0?p.c:b.link('loose','ctl',{colour:LOOSE});if(p.c<0&&p.t!==T.PUSH)b.s[g]=p.v;b.key[i]=g}
    b.put(x,y,p.t,g,p.t===T.TOGGLE||p.t===T.GATE?0:p.v,p.m)}
  if(!reset&&old){for(let i=0;i<6;i++)b.s[i]=old[i];for(const i in b.key)if(oldKey&&oldKey[i]>=6&&b.key[i]>=6)b.s[b.key[i]]=old[oldKey[i]]}
  if(v){v.o.hoppers=[hop];v.set(b)}
}
const V={hoppers:[hop],pad:[0,1.2,0,2.1],tray:true,
  backdrop(x){x.fillStyle='rgba(207,224,210,.13)';for(let i=0;i<=W;i++)for(let j=0;j<=H;j++){x.beginPath();x.arc(i,j,.05,0,7);x.fill()}},
  over(x){if(curs&&document.activeElement===$('#bench')){x.strokeStyle='#ffe9a3';x.lineWidth=.08;x.strokeRect(curs[0]+.04,curs[1]+.04,.92,.92)}
    if(r&&r.stuck&&!r.m){x.strokeStyle='#ff7a5c';x.lineWidth=.12;x.beginPath();x.arc(...r.stuck,.62,0,7);x.stroke()}},
  onTap(x,y){if(y<0&&x>=0&&x<W){remember();hop=x;clear();build();changed();return}if(x<0||y<0||x>=W||y>=H)return;curs=[x,y];place(x,y)}};
build();v=new View($('#bench'),b,V);
r=new Roller(v,{hopper:()=>{bells=[];return hop},speed:()=>keep?22:8,
  log(e,g){if(e==='flip')S.click(b.s[g]);if(e==='bell'){S.bell(g);bells.push(g+1)}},
  done(res){count++;if(res.out)v.piles[res.x]=(v.piles[res.x]||0)+1;log.push(bells.length?bells.join('+'):'·');if(log.length>24)log.shift();
    if(res.cup)say(`Marble ${count} is in the cup, so that’s the last one. “Switches back” starts again.`);
    else if(!res.out)say(`Marble ${count} is stuck: two slopes face each other there.`);else say();
    if(!res.out)keep=false;label();return keep}});
const label=()=>$('#w-run').textContent=keep?'Hold them':'Keep them coming';
function say(t){$('#w-say').innerHTML=(t||(count?`Marbles: <b>${count}</b>.`:'Tap above the board to move the hopper.'))+(log.some(q=>q!=='·')?`<br>Bells, marble by marble: <b>${log.join(' ')}</b>`:'')}
function clear(){r.pause();r.clear();r.stuck=null;keep=false;count=0;log=[];v.piles={};label()}
const remember=()=>{past.push(pack());if(past.length>200)past.shift()};
function changed(){say();$('#w-undo').disabled=!past.length;if(task)judge(false)}
const TYPE={slope:T.R,cross:T.CROSS,switch:T.TOGGLE,gate:T.GATE,pedal:T.PUSH,bell:T.BELL,cup:T.CUP};
function place(x,y){
  const i=at(x,y),p=parts.get(i);clear();
  if(tool==='rub'){if(!p)return;remember();parts.delete(i)}
  else{remember();const t=TYPE[tool],flip=t===T.TOGGLE||t===T.GATE||t===T.PUSH;
    const same=p&&(p.t===t||tool==='slope'&&p.t===T.L)&&(!flip||p.c===col);
    if(tool==='belt'){if(p&&(p.t===T.TOGGLE||p.t===T.GATE))parts.set(i,{...p,m:p.m^1})}
    else if(!same)parts.set(i,{t,c:flip?col:-1,v:0,m:0});
    else if(tool==='slope')parts.set(i,{...p,t:p.t===T.L?T.R:T.L});
    else if(t===T.PUSH)parts.set(i,{...p,v:p.v^1});
    else if(t===T.BELL)parts.set(i,{...p,v:(p.v+1)%8});
    else if(flip){if(p.c>=0)start[p.c]^=1;else parts.set(i,{...p,v:p.v^1})}
    else parts.delete(i)}
  build();changed();S.click(0);
}
/* ---- the box of parts ---- */
const icons=[];
function icon(cv,t,m=0){const k=new Board(1,1);k.link('','ctl',{colour:col>=0?COL[col]:LOOSE});k.s[0]=1;k.put(0,0,t,t>=T.TOGGLE&&t<=T.PUSH?0:-1,t===T.PUSH?1:0,m);
  const q=Object.create(View.prototype);Object.assign(q,{b:k,o:{hoppers:[]},segs:[[]],parts:[[0]],tilt:[1],flash:new Map(),cv,cx:cv.getContext('2d'),still:document.createElement('canvas'),W:36,H:36,d:2,c:36,ox:0,oy:0,pick:-1,trail:[],ask(){}});
  cv.width=cv.height=q.still.width=q.still.height=72;q.drawStill();q.draw()}
[...KINDS,['belt','Cross belt','Makes one switch or gate lean the other way from the rest of its rod.']].forEach(([id,n,h])=>{
  const e=document.createElement('button'),cv=document.createElement('canvas');e.append(cv,n);e.dataset.t=id;
  e.onclick=()=>{tool=id;$('#hint').textContent=h;box()};$('#tools').append(e);icons.push([id,cv])});
const sw=[-1,0,1,2,3,4,5].map(k=>{const e=document.createElement('button');e.className='sw';e.style.setProperty('--k',k<0?LOOSE:COL[k]);e.setAttribute('aria-label',k<0?'Loose, on no rod':COLN[k]+' rod');e.title=k<0?'Loose, on no rod':COLN[k];
  e.onclick=()=>{col=k;box()};if(k<0){e.textContent='–';e.style.color='#14251f'}$('#colours').append(e);return e});
function box(){document.querySelectorAll('#tools button').forEach(e=>e.setAttribute('aria-pressed',e.dataset.t===tool));sw.forEach((e,i)=>e.setAttribute('aria-pressed',i-1===col));
  for(const [id,cv] of icons)icon(cv,id==='belt'?T.GATE:TYPE[id]||0,id==='belt'?1:0)}
$('#hint').textContent=KINDS[2][2];
$('#bench').addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];curs=curs||[7,1];
  if(k){e.preventDefault();curs=[Math.max(0,Math.min(W-1,curs[0]+k[0])),Math.max(0,Math.min(H-1,curs[1]+k[1]))];v.ask()}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();place(...curs)}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();const t=tool;tool='rub';place(...curs);tool=t}});
$('#bench').addEventListener('focus',()=>v.ask());$('#bench').addEventListener('blur',()=>v.ask());

/* ---- keep and send ---- */
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function pack(){let s=A[hop]+A[start.reduce((n,q,i)=>n|q<<i,0)];for(const [i,p] of [...parts].sort((a,b)=>a[0]-b[0])){let n=i<<12|p.t<<8|(p.c+1)<<5|p.v<<1|p.m;s+=A[n>>18&63]+A[n>>12&63]+A[n>>6&63]+A[n&63]}return s}
function unpack(s){const n=[...s].map(q=>A.indexOf(q));if(n.length<2||n.includes(-1)||(n.length-2)%4)return false;
  hop=Math.min(W-1,n[0]);start=[0,1,2,3,4,5].map(i=>n[1]>>i&1);parts=new Map();
  for(let k=2;k<n.length;k+=4){const q=n[k]<<18|n[k+1]<<12|n[k+2]<<6|n[k+3],i=q>>12,t=q>>8&15,c=(q>>5&7)-1;if(i<W*H&&t>=T.L&&t<=T.CUP&&c<6)parts.set(i,{t,c,v:t===T.BELL?q>>1&7:q>>1&1,m:q&1})}
  clear();build();return true}
$('#w-one').onclick=()=>{r.stuck=null;keep=false;label();if(!r.m||!r.on)r.go()};
$('#w-run').onclick=()=>{r.stuck=null;keep=!keep;label();if(keep)r.go()};
$('#w-reset').onclick=()=>{clear();build();say()};
$('#w-undo').onclick=()=>{const s=past.pop();if(s){unpack(s);changed()}};
$('#w-clear').onclick=()=>{remember();parts=new Map();start=[0,0,0,0,0,0];clear();build();changed()};
$('#w-link').onclick=()=>MarbleLink(location.href.split('#')[0]+'#b='+pack(),$('#w-say'));

/* ---- boards of mine: "x,y,part" with spaces between ----
   \ / slopes, + bridge, t loose switch, u the same starting at 1, sa switch on rod a, {a gate on rod a,
   <a >a pedals, 1-8 bells, U cup. st: the rods that start at 1. */
function draw(str,hopper,st=''){const P=new Map();
  for(const w of str.trim().split(/\s+/)){const [x,y,k]=w.split(','),z='abcdef'.indexOf(k[1]),q=k[0],n='/\\+tus{<>U'.indexOf(q);
    const [t,c,v]=n<0?[T.BELL,-1,+q-1]:[[T.L,-1,0],[T.R,-1,0],[T.CROSS,-1,0],[T.TOGGLE,-1,0],[T.TOGGLE,-1,1],[T.TOGGLE,z,0],[T.GATE,z,0],[T.PUSH,z,0],[T.PUSH,z,1],[T.CUP,-1,0]][n];
    P.set(at(+x,+y),{t,c,v,m:0})}
  const was=[parts,start,hop];parts=P;start=[...'abcdef'].map(q=>+st.includes(q));hop=hopper;const s=pack();[parts,start,hop]=was;return s}
const BOARDS=MarbleBoards(draw);
$('#mine').append(...BOARDS.mine.map(m=>{const e=document.createElement('button');e.textContent=m.name;e.onclick=()=>{remember();unpack(m.board);task=null;$('#task').hidden=true;mark();changed();say(m.say)};return e}));
$('#tasks').append(...BOARDS.tasks.map(m=>{const e=document.createElement('button');e.textContent=m.name;e.onclick=()=>{task=m;$('#task').hidden=false;mark();judge(false)};m.el=e;return e}));
const mark=()=>BOARDS.tasks.forEach(m=>m.el.setAttribute('aria-pressed',m===task));

/* Try a board without the animation. Each marble gives its list of bells; a cup ends it. */
function trial(n){const save=b;build();const t=b,out=[];for(let i=0;i<n;i++){const q=[];const e=t.drop(hop,(k,g)=>{if(k==='bell')q.push(g+1)});out.push(e.cup?'cup':e.out?q.join('+'):'stuck');if(!e.out)break}
  b=save;v.set(b);return out}
function judge(){
  const got=trial(task.n),want=task.want,k=Array.from({length:task.n},(_,i)=>want(i+1)).findIndex((w,i)=>w!==got[i]);const box=$('#task');
  const words=q=>q===undefined?'never came':q==='cup'?'landed in the cup':q==='stuck'?'got stuck':q?`rang ${q.replace(/\+/g,' and ')}`:'rang nothing',should=q=>q==='cup'?'land in the cup':q?`ring ${q.replace(/\+/g,' and ')}`:'ring nothing';
  const end=Array.from({length:task.n},(_,i)=>want(i+1)).indexOf('cup'),ok=k<0||end>=0&&k>end;
  box.innerHTML=`<p>${task.say}</p><p>${ok?`<b>That does it.</b> ${task.yes}`:parts.size?`Not yet: marble ${k+1} should ${should(want(k+1))}, but it ${words(got[k])}.`:'The board is empty.'}</p>`;
  const e=document.createElement('button');e.textContent='Show me one way';e.onclick=()=>{remember();unpack(task.board);changed()};box.append(e)}

box();
const h=/#b=([\w-]+)$/.exec(location.hash);
if(!(h&&unpack(h[1])))unpack(BOARDS.mine[0].board);else requestAnimationFrame(()=>$('#workshop').scrollIntoView());
label();changed();
self.MarbleShop={BOARDS,unpack,trial,pack,get r(){return r},get v(){return v}};
})();
