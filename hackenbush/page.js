const H=window.Hack,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const COL={1:['#6fb4ff','#2c6fc2','#a9d3ff'],'-1':['#ff7d5e','#b23a20','#ffb39e']};
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
let done=new Set();try{done=new Set(JSON.parse(localStorage.getItem('hackenbush')||'[]'));}catch(e){}

// ---------- the garden ----------
let mode='levels',lv=0,plants=[],sts=[],turn=0,over=0,picked=null,hinted=null,log=[],past=[],timer=0,startState=null;
let edges=[],tool=1,from=null,ghost=null,playing=false;              // the drawing board
const DW=10,DH=6,MAXP=16,MAXE=40;
const REACH=6,Q=.86;                                                  // an endless stalk is squeezed into 6 units
const zeno=k=>REACH*(1-Q**k);
let U=50,X0=0,W=800,Hh=400,gy=360,topY=6;
const px=x=>(x-X0)*U,py=y=>gy-y*U;
const rnd=s=>{const v=Math.sin(s*127.1+11.7)*43758.5453;return v-Math.floor(v);};

function extent(){
  if(mode==='draw')return [-.5,DW+.5,DH];
  let lo=1e9,hi=-1e9,t=0;
  plants.forEach(p=>{if(p.loop!==undefined){lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);t=Math.max(t,REACH+.6*(p.cap||'').length);}
    else p.edges.forEach(e=>[e.a,e.b].forEach(q=>{lo=Math.min(lo,q[0]);hi=Math.max(hi,q[0]);t=Math.max(t,q[1]);}));});
  const need=Math.max(hi-lo+2,6),mid=(lo+hi)/2;return [mid-need/2,mid+need/2,t];
}
function measure(){
  W=Math.max(280,$('board').clientWidth);const [a,b,t]=extent();topY=t;
  U=Math.min(W/(b-a),(W<560?400:440)/(t+.8),84);
  X0=(a+b)/2-W/U/2;const soil=46;gy=(t+.7)*U;Hh=gy+soil;
}
// The segments of a plant in state st, as {e, x1,y1,x2,y2, c, s} in pixels; s is a size factor.
function segs(p,st){
  const out=[];
  if(p.loop===undefined){p.edges.forEach((e,i)=>{if(H.has(p,st,i))out.push({e:i,x1:px(e.a[0]),y1:py(e.a[1]),x2:px(e.b[0]),y2:py(e.b[1]),c:e.c,s:1});});return out;}
  const n=typeof st==='number'?st:46;
  for(let k=0;k<n;k++)out.push({e:k,x1:px(p.x),y1:py(zeno(k)),x2:px(p.x),y2:py(zeno(k+1)),c:H.loopSign(p,k),s:Math.max(.16,Q**(k*.72))});
  const caps=st==='all'?(p.cap||'').length:typeof st==='string'?+st.slice(3):0;
  for(let i=0;i<caps;i++)out.push({e:'c'+i,x1:px(p.x),y1:py(REACH+.6*i),x2:px(p.x),y2:py(REACH+.6*(i+1)),c:H.colour(p,'c'+i),s:.8});
  return out;
}
// Blue grows round leaves, Red grows thorns, so colour is never the only sign.
function drawSeg(s,seed,cls=''){
  const dx=s.x2-s.x1,dy=s.y2-s.y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,w=Math.max(1.6,Math.min(11,U*.17)*s.s),c=COL[s.c];
  const bow=(rnd(seed)-.5)*Math.min(L*.16,8)*s.s,mx=(s.x1+s.x2)/2+nx*bow,my=(s.y1+s.y2)/2+ny*bow;
  const d=`M${s.x1.toFixed(1)} ${s.y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${s.x2.toFixed(1)} ${s.y2.toFixed(1)}`;
  let g=`<path d="${d}" stroke="#0b1512" stroke-width="${(w+3*s.s).toFixed(1)}"/>`,over='';
  const at=t=>{const u=1-t;return [u*u*s.x1+2*u*t*mx+t*t*s.x2,u*u*s.y1+2*u*t*my+t*t*s.y2];};
  if(L>9){const z=Math.min(L*.36,U*.3);
    if(s.c>0)[[.4,1],[.66,-1]].forEach(([t,k])=>{const [x,y]=at(t),a=Math.atan2(dy,dx)+k*.95,ex=x+Math.cos(a)*z*1.25,ey=y+Math.sin(a)*z*1.25,ox=-Math.sin(a)*z*.55,oy=Math.cos(a)*z*.55,hx=(x+ex)/2,hy=(y+ey)/2;
      g+=`<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${(hx+ox).toFixed(1)} ${(hy+oy).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}Q${(hx-ox).toFixed(1)} ${(hy-oy).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}" fill="${c[1]}" stroke="${c[2]}" stroke-width="1" stroke-opacity=".5"/>`;});
    else [[.25,1],[.5,-1],[.75,1]].forEach(([t,k])=>{const [x,y]=at(t),h=w*.4+z*.5,b=z*.24,ux=dx/L,uy=dy/L;
      g+=`<path d="M${(x-ux*b).toFixed(1)} ${(y-uy*b).toFixed(1)}L${(x+nx*k*h+ux*b*1.6).toFixed(1)} ${(y+ny*k*h+uy*b*1.6).toFixed(1)}L${(x+ux*b).toFixed(1)} ${(y+uy*b).toFixed(1)}z" fill="${c[2]}" stroke="none"/>`;});}
  g+=`<path d="${d}" stroke="${c[0]}" stroke-width="${w.toFixed(1)}"/>`;
  if(w>4)g+=`<path d="${d}" stroke="${c[2]}" stroke-width="${(w*.22).toFixed(1)}" stroke-opacity=".7"/>`;
  return `<g class="${cls}" fill="none" stroke-linecap="round">${g}${over}</g>`;
}
const seedOf=(i,e)=>i*31+(typeof e==='string'?200+ +e.slice(1):e)*7+3;
const showTags=()=>$('tags').checked||mode==='draw';
let shown=[];                                                         // what is on screen, for hit tests
function backdrop(){
  let s=`<rect width="${W}" height="${Hh}" fill="#13221e"/>`;
  for(let i=0;i<46;i++)s+=`<circle cx="${(rnd(i+1)*W).toFixed(0)}" cy="${(rnd(i+60)*gy*.8).toFixed(0)}" r="${(.5+rnd(i+130)*.8).toFixed(1)}" fill="#dfeee4" opacity="${(.12+rnd(i+200)*.3).toFixed(2)}"/>`;
  s+=`<rect y="${gy}" width="${W}" height="${Hh-gy}" fill="#2b2019"/><path d="M0 ${gy}H${W}" stroke="#5d7a4c" stroke-width="4"/>`;
  for(let x=4;x<W;x+=9){const h=4+rnd(x)*8;s+=`<path d="M${x} ${gy}l${((rnd(x+5)-.5)*6).toFixed(1)} ${(-h).toFixed(1)}" stroke="#5d7a4c" stroke-width="1.6" stroke-linecap="round"/>`;}
  for(let i=0;i<W/22;i++)s+=`<ellipse cx="${(rnd(i+300)*W).toFixed(0)}" cy="${(gy+10+rnd(i+400)*32).toFixed(0)}" rx="${(1.5+rnd(i+500)*3).toFixed(1)}" ry="1.5" fill="#4a382b"/>`;
  return s;
}
function label(x,text,bright){const fs=W<560?15:17,w=Math.max(30,text.length*fs*.6+14),X=Math.max(w/2+3,Math.min(W-w/2-3,x));
  return {x:X,w,s:`<g transform="translate(${X.toFixed(1)} ${gy+9})"><rect x="${-w/2}" width="${w}" height="${fs+11}" rx="4" fill="${bright?'#f3efdc':'#cfd8c6'}"/><text y="${fs+3}" text-anchor="middle" font-family="Figtree,sans-serif" font-weight="700" font-size="${fs}" fill="#22251c">${esc(text)}</text></g>`};}
function render(falling=''){
  measure();shown=[];let s=backdrop(),live='';
  if(mode==='draw'&&!playing)for(let x=0;x<=DW;x++)for(let y=0;y<=DH;y++)s+=`<circle cx="${px(x)}" cy="${py(y)}" r="${from&&from[0]===x&&from[1]===y?8:2.6}" fill="#cfe0d3" opacity="${from&&from[0]===x&&from[1]===y?.9:.4}"/>`;
  // what would fall if the picked segment were cut
  let lost=null;if(picked){const p=plants[picked.p],after=H.cut(p,sts[picked.p],picked.e);lost=e=>!H.has(p,after,e);}
  plants.forEach((p,i)=>{const list=segs(p,sts[i]);
    if(p.loop!==undefined&&typeof sts[i]!=='number')live+=`<circle cx="${px(p.x)}" cy="${py(REACH)}" r="${U*.34}" fill="url(#glow)"/>`;
    list.forEach(q=>{shown.push({...q,p:i});live+=drawSeg(q,seedOf(i,q.e),picked&&picked.p===i&&lost(q.e)?'pick':'');});
    const mark=picked&&picked.p===i?picked:hinted&&hinted.p===i?hinted:null;
    if(mark){const q=list.find(z=>z.e===mark.e);if(q)live+=`<circle cx="${(q.x1+q.x2)/2}" cy="${(q.y1+q.y2)/2}" r="${Math.max(9,Math.hypot(q.x2-q.x1,q.y2-q.y1)*.5)}" fill="none" stroke="#fff6c9" stroke-width="2.5" ${mark===hinted?'stroke-dasharray="5 5"':''}/>`;}});
  if(mode==='draw'&&!playing)loose().forEach((e,i)=>live+=`<g opacity=".38">${drawSeg({x1:px(e.a[0]),y1:py(e.a[1]),x2:px(e.b[0]),y2:py(e.b[1]),c:e.c,s:1},i+900)}</g>`);
  if(ghost)live+=`<path d="M${px(from[0])} ${py(from[1])}L${ghost[0]} ${ghost[1]}" stroke="${COL[tool][0]}" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"/>`;
  if(showTags()){
    const at=plants.map((p,i)=>{if(!(sts[i]))return null;
      const xs=p.loop!==undefined?[p.x]:p.edges.flatMap((e,k)=>H.has(p,sts[i],k)?[e.a,e.b]:[]).filter(q=>q[1]===0).map(q=>q[0]);
      return {x:px((Math.min(...xs)+Math.max(...xs))/2),t:H.show(H.value(p,sts[i]))};}).filter(Boolean).sort((a,b)=>a.x-b.x);
    let right=-9;at.forEach(a=>{const l=label(a.x,a.t);const lo=l.x-l.w/2;if(lo<right+4)live+=label(l.x+right+4-lo,a.t).s,right=right+4+l.w;else{live+=l.s;right=lo+l.w;}});}
  const v=$('svg');v.setAttribute('viewBox',`0 0 ${W} ${Hh}`);
  v.innerHTML=`<defs><radialGradient id="glow"><stop stop-color="#fff6c9" stop-opacity=".5"/><stop offset="1" stop-color="#fff6c9" stop-opacity="0"/></radialGradient></defs>${s}${live}${falling}`;
  $('board').classList.toggle('draw',mode==='draw'&&!playing);
  $('ask').hidden=!(turn===0&&!over&&plants.length&&(mode==='levels'||playing));
  $('undo').disabled=!past.length||turn<0&&!over;$('hint').disabled=turn!==1||!!over;$('again').disabled=!log.length&&!over;
}
function near(ev,test){
  const r=$('svg').getBoundingClientRect(),x=(ev.clientX-r.left)*W/r.width,y=(ev.clientY-r.top)*Hh/r.height;let b=null,bd=26;
  shown.forEach(q=>{if(!test(q))return;const dx=q.x2-q.x1,dy=q.y2-q.y1,t=Math.max(0,Math.min(1,((x-q.x1)*dx+(y-q.y1)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-q.x1-t*dx,y-q.y1-t*dy);if(d<bd-1e-6){bd=d;b={...q,d};}});
  return b;
}
const same=(a,b)=>a&&b&&a.p===b.p&&a.e===b.e;
const total=()=>H.total(plants,sts);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const say=(h,t='')=>$('say').innerHTML=(h?`<b class="h">${h}</b>`:'')+t;
const spare=v=>{const s=H.sign(v);return s?`${H.show(s>0?v:H.sub([0,0,0],v))}`:'nothing';};

function begin(first){
  clearTimeout(timer);sts=H.start(plants);startState=sts;turn=first;over=0;picked=hinted=null;log=[{v:total()}];past=[];
  $('next').hidden=true;
  if(!first)say('',plants.length?'Who starts?':'');else if(first>0)say('Your turn','Cut something blue.');
  render();how();
  if(first<0)red();
}
function doCut(m,side){
  const p=plants[m.p],old=sts[m.p],nw=H.cut(p,old,m.e);
  const fall=segs(p,old).filter(q=>!H.has(p,nw,q.e)).map(q=>drawSeg(q,seedOf(m.p,q.e))).join('');
  const js=H.judge(plants,sts,side),me=H.judge([p],[old],side,45).find(j=>j.e===m.e);
  const before=total();sts=H.play(plants,sts,m);const after=total();
  log.push({side,m,before,v:after,cost:me?me.cost:H.sub(before,after),could:js.some(j=>j.wins),cheap:js.reduce((a,b)=>!a||H.cmp(b.cost,a)<0?b.cost:a,null)});
  picked=hinted=null;turn=-side;
  render(calm.matches?'':`<g class="gone" style="--spin:${rnd(log.length)<.5?-16:16}deg">${fall}</g>`);how();
}
const segName=(p,e)=>p.loop===undefined?'':typeof e==='string'?' on top of the endless part':` ${e+1} from the ground`;
function mine(m){
  past.push({sts,log:log.slice(),turn:1});doCut(m,1);
  if(!H.moves(plants,sts,-1).length)return finish(1);
  say('Red is looking…');red();
}
function red(){turn=-1;render();if(!H.moves(plants,sts,-1).length)return finish(1);
  timer=setTimeout(()=>{const m=H.best(plants,sts,-1),deep=segName(plants[m.p],m.e);doCut(m,-1);
    if(!H.moves(plants,sts,1).length)return finish(-1);
    say('Your turn',deep?`Red cut segment${deep}.`:'Red has cut.');},calm.matches?250:950);}
function finish(w){
  over=w;turn=0;$('next').hidden=!(w>0&&mode==='levels'&&lv<LEVELS.length-1);
  if(w>0){
    if(mode==='levels'){done.add(lv);try{localStorage.setItem('hackenbush',JSON.stringify([...done]));}catch(e){}levelBar();}
    say('Red has nothing left to cut. You win.',H.sign(log[0].v)?`You started ${spare(log[0].v)} ahead and never spent more than you had.`:'The garden was balanced, so whoever started had to lose. Letting Red start was the winning move.');
  }else{
    // the first of your cuts that threw away a won game
    const slip=log.find(l=>l.side===1&&l.could&&H.sign(l.v)<0),n=slip&&log.filter(l=>l.side===1).indexOf(slip)+1;
    say('You have nothing left to cut. Red wins.',slip?`Your cut number ${n} cost ${H.show(slip.cost)}, and you had only ${spare(slip.before)} to spare. The cheapest would have cost ${H.show(slip.cheap)}. Undo goes back one turn at a time.`
      :H.sign(log[0].v)===0?'The garden was balanced: whoever starts it loses. Start over and let Red go first.':'Red was ahead before you began, and never slipped.');
  }
  render();how();
}
// The lead after every cut, as steps.
function how(){
  const el=$('how');if(!plants.length||log.length<2||!(over||showTags())){el.innerHTML='';return;}
  const w=Math.max(280,el.clientWidth),h=150,l=34,r=14,n=log.length;
  const num=v=>v[0]?Math.sign(v[0])*1e9:v[1]/3+Math.sign(v[2])*.02;
  const vals=log.map(x=>num(x.v)),fin=vals.filter(v=>Math.abs(v)<1e8),m=Math.max(.5,...fin.map(Math.abs));
  const Y=v=>h/2-Math.max(-1.12,Math.min(1.12,v/m))*(h/2-16),X=i=>l+(w-l-r)*i/n;
  let s=`<rect x="${l}" y="0" width="${w-l-r}" height="${h/2}" fill="var(--blue)" opacity=".09"/><rect x="${l}" y="${h/2}" width="${w-l-r}" height="${h/2}" fill="var(--red)" opacity=".09"/><path d="M${l} ${h/2}H${w-r}" stroke="var(--mute)"/><text x="${l-8}" y="${h/2+5}" text-anchor="end" font-size="14" fill="var(--mute)">0</text><text x="${l+8}" y="18" font-size="14" fill="var(--mute)">you win</text><text x="${l+8}" y="${h-8}" font-size="14" fill="var(--mute)">Red wins</text>`;
  log.forEach((x,i)=>{const y=Y(vals[i]);
    if(i)s+=`<path d="M${X(i)} ${Y(vals[i-1])}V${y}" stroke="var(--${x.side>0?'blue':'red'})" stroke-width="3"/>`;
    s+=`<path d="M${X(i)} ${y}H${X(i+1)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>`;});
  const last=log[n-1].v;
  el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Your lead after each cut" font-family="Figtree,sans-serif">${s}</svg><p class="cap">Your lead after every cut. Your cuts pull it down, Red’s push it up. ${over?'':`Now: ${esc(H.show(last))}.`}</p>`;
}
$('svg').addEventListener('click',ev=>{
  if(mode==='draw'&&!playing)return;
  if(turn!==1||over)return;
  const q=near(ev,z=>z.c>0),any=near(ev,()=>true);
  if(!q||(any.c<0&&q.d-any.d>9)){if(any&&any.c<0){picked=null;render();say('That one is Red’s','You can only cut blue.');}else if(picked){picked=null;render();say('Your turn','Cut something blue.');}return;}
  choose(q);
});
function choose(q){
  if(same(q,picked))return mine({p:q.p,e:q.e});
  picked={p:q.p,e:q.e};hinted=null;render();
  const p=plants[q.p],j=H.judge([p],[sts[q.p]],1,46).find(z=>z.e===q.e);
  say(p.loop!==undefined?`Segment${segName(p,q.e)}`:'Cut here?',`Everything that pulses would fall. Tap it again to cut.${showTags()&&j?` It costs you ${esc(H.show(j.cost))}.`:''}`);
}
$('svg').addEventListener('pointermove',ev=>{if(ev.pointerType==='mouse'&&!(mode==='draw'&&!playing))$('svg').style.cursor=turn===1&&!over&&near(ev,z=>z.c>0)?'pointer':'default';});
$('svg').addEventListener('keydown',ev=>{
  if(turn!==1||over)return;const mv=H.moves(plants,sts,1);if(!mv.length)return;
  const i=mv.findIndex(m=>same(m,picked));
  if(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(ev.key)){ev.preventDefault();const d=/Right|Up/.test(ev.key)?1:-1;choose(mv[i<0?0:(i+d+mv.length)%mv.length]);}
  else if((ev.key==='Enter'||ev.key===' ')&&picked){ev.preventDefault();mine(picked);}
});
$('ask').onclick=e=>{const b=e.target.closest('button');if(b)begin(+b.dataset.f);};
$('undo').onclick=()=>{const b=past.pop();if(!b)return;clearTimeout(timer);sts=b.sts;log=b.log;turn=1;over=0;picked=hinted=null;$('next').hidden=true;say('Your turn','Took back your last cut and Red’s answer.');render();how();};
$('again').onclick=()=>begin(mode==='levels'?LEVELS[lv].first:0);
$('hint').onclick=()=>{
  const b=H.best(plants,sts,1);if(!b)return;
  if(b.wins){hinted={p:b.p,e:b.e};picked=null;render();say('The ringed cut keeps you in front',`It costs ${esc(H.show(b.cost))}, and you have ${esc(spare(total()))} to spare.`);}
  else say('No cut wins from here',past.length?'Red is ahead now. Undo until you find the cut that cost too much.':'Red was ahead from the start.');
};
$('tags').onchange=()=>{render();how();};
$('next').onclick=()=>open(lv+1);

function levelBar(){$('levels').innerHTML=LEVELS.map((l,i)=>`<button data-l="${i}" class="${done.has(i)?'done':''}" aria-pressed="${i===lv}" aria-label="Garden ${i+1}, ${l.t}${done.has(i)?', won':''}">${i+1}</button>`).join('');}
$('levels').onclick=e=>{const b=e.target.closest('button');if(b)open(+b.dataset.l);};
function open(i){
  mode='levels';lv=i;playing=false;tabs();levelBar();const l=LEVELS[i];
  $('title').textContent=l.t;$('intro').textContent=l.say;plants=H.parse(l.g);begin(l.first);
}
function tabs(){document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  const d=mode==='draw';$('levels').hidden=d;$('tools').hidden=!d;$('ctl').hidden=d&&!playing;}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m==='levels')open(lv);else drawMode();};
document.querySelectorAll('.go').forEach(b=>b.onclick=()=>{open(+b.dataset.g);$('title').scrollIntoView({behavior:calm.matches?'auto':'smooth',block:'start'});});

// ---------- the drawing board ----------
const EX={
 house:'2,0>2,2>2,4>4,6>6,4>6,2>6,0:BRBBRB;2,4>6,4:R;5,5>5,6:B;3,0>3,2>5,2>5,0:RBR',
 boat:'3,0>3,1>5,1>5,0:RBRB;3,1>1,2>4,2>8,2>5,1:BRBR;4,2>4,3>4,6:RB;4,6>7,3>4,3:BR',
 cat:'2,0>2,2:B;3,0>3,2:R;5,0>5,2:B;6,0>6,2:R;2,2>3,2>5,2>6,2:RBR;2,2>1,3>1,5:BR;6,2>6,3>6,5>7,4>8,5>8,3>6,3:BRBRBR'};
function drawMode(){mode='draw';playing=false;clearTimeout(timer);turn=0;over=0;picked=hinted=null;tabs();
  $('title').textContent='Draw your own';if(!edges.length)load('house');else redraw();}
function load(k){
  if(k==='rand'){edges=[];const n=9+Math.floor(Math.random()*5),pts=[2,4,6,8].map(x=>[x,0]);let t=0;
    while(edges.length<n&&t++<300){const a=pts[Math.floor(Math.random()*pts.length)],b=[a[0]+Math.floor(Math.random()*3)-1,a[1]+Math.floor(Math.random()*2)+(a[1]?0:1)];
      if(b[0]<0||b[0]>DW||b[1]>DH||(b[0]===a[0]&&b[1]===a[1]))continue;if(put(a,b,Math.random()<.5?1:-1))pts.push(b);}}
  else edges=H.parse(EX[k]).flatMap(p=>p.edges.map(e=>({a:e.a,b:e.b,c:e.c})));
  redraw();
}
const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1],sameEdge=(e,a,b)=>(eq(e.a,a)&&eq(e.b,b))||(eq(e.a,b)&&eq(e.b,a));
let full='';
function put(a,b,c){
  full='';if(eq(a,b)||a[1]+b[1]===0)return false;
  const old=edges.find(e=>sameEdge(e,a,b));if(old){old.c=c;return true;}
  const nw=[...edges,{a,b,c}];
  if(nw.length>MAXE||H.split(nw).some(p=>p.edges.length>MAXP)){full=`A plant can have ${MAXP} segments at most here. Beyond that, finding its number takes too long.`;return false;}
  edges=nw;return true;
}
let rooted=[];
function loose(){return edges.filter(e=>!rooted.includes(e));}
function redraw(){
  // a plant's own settle() drops nothing that split() kept, except parts hanging off a loose end: check them
  plants=H.split(edges).map(H.prepare);sts=plants.map(p=>H.settle(p,p.full));rooted=plants.flatMap(p=>p.edges);
  playing=false;turn=0;over=0;log=[];past=[];tabs();$('next').hidden=true;
  $('intro').textContent='Drag from dot to dot, or tap one dot and then another. To remove a segment, choose Erase and tap it. The label is what your drawing is worth.';
  const v=total(),s=H.sign(v);
  if(!plants.length)say('','Nothing is standing yet. Start from a dot on the ground.');
  else say(`Worth ${esc(H.show(v))}`,(full?full+' ':'')+(s>0?'You can win this one, whoever starts.':s<0?'Red can win this one, whoever starts.':'Balanced: whoever starts loses.')+' <button class="go" id="playit">Play it</button>');
  const b=$('playit');if(b)b.onclick=()=>{playing=true;tabs();$('tools').hidden=false;$('intro').textContent='Pick a tool or tap Draw your own to go back to drawing.';begin(0);};
  render();how();
}
function dot(ev){const r=$('svg').getBoundingClientRect(),x=(ev.clientX-r.left)*W/r.width/U+X0,y=(gy-(ev.clientY-r.top)*Hh/r.height)/U;
  return [Math.max(0,Math.min(DW,Math.round(x))),Math.max(0,Math.min(DH,Math.round(y)))];}
let down=null,armed=false;
$('svg').addEventListener('pointerdown',ev=>{
  if(mode!=='draw'||playing)return;ev.preventDefault();
  if(tool===0){shown=edges.map((e,i)=>({i,x1:px(e.a[0]),y1:py(e.a[1]),x2:px(e.b[0]),y2:py(e.b[1]),c:e.c}));const q=near(ev,()=>true);if(q){edges.splice(q.i,1);full='';redraw();}return;}
  const d=dot(ev);$('svg').setPointerCapture(ev.pointerId);
  if(from&&!eq(from,d)){put(from,d,tool);from=null;armed=false;down=null;redraw();return;}
  if(from){from=null;armed=false;down=null;render();return;}
  from=d;down=d;render();
});
$('svg').addEventListener('pointermove',ev=>{if(!down||!from)return;const r=$('svg').getBoundingClientRect();ghost=[(ev.clientX-r.left)*W/r.width,(ev.clientY-r.top)*Hh/r.height];render();});
const lift=ev=>{if(!down)return;ghost=null;const d=dot(ev);down=null;if(ev.type==='pointerup'&&from&&!eq(d,from)){put(from,d,tool);from=null;redraw();}else{if(ev.type!=='pointerup')from=null;render();}};
$('svg').addEventListener('pointerup',lift);$('svg').addEventListener('pointercancel',lift);
function setTool(t){tool=t;from=ghost=null;document.querySelectorAll('#tools [data-t]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.t===t));}
$('tools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;clearTimeout(timer);
  if(b.id==='wipe'){edges=[];full='';from=null;}else setTool(+b.dataset.t);redraw();});
$('ex').onchange=e=>{const k=e.target.value;e.target.value='';if(k){clearTimeout(timer);full='';load(k);}};

// ---------- the bench ----------
// A stalk here is a list of signs; tail names what comes after it, if anything.
let bench={s:[1,-1,1,1],tail:null,name:null};
const CH=[['½','1/2'],['¾','3/4'],['−2⅜','-19/8'],['⅔','2/3'],['π','pi'],['√2','sqrt2'],['ω','omega'],['ω − 1','omega-1'],['ε','epsilon']];
$('chips').innerHTML=CH.map(([t,v])=>`<button data-v="${v}">${t}</button>`).join('');
$('chips').onclick=e=>{const b=e.target.closest('button');if(b)ask(b.dataset.v);};
function ask(t){
  t=t.trim().toLowerCase().replace(/−/g,'-').replace(/,/g,'.').replace(/\s+/g,' ');
  const glyph={'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
  if(['omega','ω','w'].includes(t))bench={s:Array(40).fill(1),tail:'ω'};
  else if(/^(omega|ω) ?- ?1$/.test(t))bench={s:Array(40).fill(1),tail:'ω − 1',cap:[-1]};
  else if(['epsilon','ε','e0'].includes(t))bench={s:[1,...Array(40).fill(-1)],tail:'ε'};
  else{
    let x=NaN,name=null,m;t=t.replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g,c=>' '+glyph[c]).trim().replace(/^- /,'-');
    if(/^-?(pi|π)$/.test(t)){x=Math.PI;name='π';}
    else if(t==='e'){x=Math.E;name='e';}
    else if((m=/^-?(?:sqrt|√) ?\(?(\d+(?:\.\d+)?)\)?$/.exec(t))){x=Math.sqrt(+m[1]);name='√'+m[1];}
    else if((m=/^-?(?:(\d+) )?(\d+) ?\/ ?(\d+)$/.exec(t))&&+m[3]){x=(+m[1]||0)+ +m[2]/+m[3];name=(m[1]?m[1]+' ':'')+m[2]+'/'+m[3];}
    else if(/^-?(\d+\.?\d*|\.\d+)$/.test(t)){x=Math.abs(+t);name=t.replace('-','');}
    if(t[0]==='-'&&name){x=-x;name='−'+name;}
    if(!isFinite(x)){$('bval').textContent='I can’t read that. Try 5/8, 0.7, −3, pi or sqrt 7.';return;}
    if(Math.abs(x)>24){$('bval').textContent='That stalk is too tall for this bench. Stay between −24 and 24.';return;}
    // A fraction ends only if its bottom is a power of two; doubles can't tell, so ask the number itself.
    const ends=m&&m[3]?(()=>{let a=+m[2],b=+m[3],g=(p,q)=>q?g(q,p%q):p;b/=g(a,b);return Math.log2(b)%1===0&&b<=2**30;})():Number.isInteger(x*2**20)&&!/π|e|√/.test(name)||Number.isInteger(x);
    const s=H.signsOf(x,ends?80:44);bench={s,tail:ends?null:'more',name};
  }
  draw2();
}
$('find').onclick=()=>ask($('num').value||'5/8');$('num').onkeydown=e=>{if(e.key==='Enter')ask(e.target.value);};
const grow=c=>()=>{if(bench.tail)bench={s:[],tail:null};if(bench.s.length>=24){$('bval').textContent='Twenty-four segments is all that fits on this bench.';return;}bench={s:[...bench.s,c],tail:null};draw2();};
$('addB').onclick=grow(1);$('addR').onclick=grow(-1);$('pop').onclick=()=>{bench=bench.tail?{s:[],tail:null}:{s:bench.s.slice(0,-1),tail:null};draw2();};
function draw2(){
  const {s,tail,cap}=bench,vals=H.walk(s),v=vals[vals.length-1],w=Math.max(260,$('bsvg').parentElement.clientWidth-34),h=w<560?360:400,base=h-34;
  const say1=x=>H.show([0,x*3,0]),far=tail==='ω'||tail==='ω − 1';
  $('bval').textContent=!s.length?'An empty stalk: 0, nothing for anybody':tail==='more'?`${bench.name||''}${/^[−\d]/.test(bench.name)?'':` = ${v.toFixed(9)}…`}, and the stalk never ends`:tail?`${tail}, and the stalk never ends`:`Worth ${say1(v)}`;
  let turned=false,st=1;const bits=s.map((c,i)=>{if(i&&c!==s[0])turned=true;if(turned)st/=2;return (c>0?(i?'+ ':''):(i?'− ':'−'))+say1(st);});
  const lim=tail?9:14;$('bsteps').textContent=s.length?bits.slice(0,lim).join(' ')+(bits.length>lim||tail?' …':''):'';
  // heights: even if the stalk is short, squeezed like perspective if it is long or endless
  const n=s.length,full=base-(cap?56:22),sq=tail||n>11,q=tail?.86:.9,y=k=>base-(sq?full*(1-q**k)/(tail?1:1-q**n):Math.min(full/Math.max(n,1),46)*k);
  const sx=w<560?34:70,l=w<560?92:170,r=w-26;
  let lo=Math.min(0,...vals),hi=Math.max(1,...vals);if(far){hi=9;}if(v<0&&hi===1&&!vals.some(z=>z>0))hi=0;lo=Math.floor(lo);hi=Math.ceil(hi);if(lo===hi)hi++;
  const X=z=>l+(r-l)*(z-lo)/(hi-lo);let g='';
  const every=Math.ceil((hi-lo)/(w<560?7:14));
  for(let t=lo;t<=hi;t++)g+=`<path d="M${X(t)} 10V${base+5}" stroke="var(--line)"/>`+((t-lo)%every===0?`<text x="${X(t)}" y="${base+25}" text-anchor="middle" font-size="15" fill="var(--mute)">${t<0?'−'+-t:t}</text>`:'');
  if(hi-lo<=3)for(let t=lo;t<hi;t++)[.25,.5,.75].forEach(f=>g+=`<path d="M${X(t+f)} ${base-(f===.5?9:5)}V${base}" stroke="var(--mute)"/>`);
  g+=`<path d="M${l-12} ${base}H${r+12}" stroke="var(--mute)" stroke-width="1.5"/>`;
  if(s.length&&!far)g+=`<path d="M${X(tail==='ε'?0:v)} 10V${base}" stroke="var(--ink)" stroke-dasharray="3 4" opacity=".55"/>`;
  g+=`<rect x="0" y="${base-full-(cap?40:12)}" width="${sx*2}" height="${full+(cap?40:12)+4}" rx="8" fill="#13221e"/><path d="M0 ${base+2}H${sx*2}" stroke="#5d7a4c" stroke-width="4"/>`;
  const keep=U;U=w<560?46:56;
  s.forEach((c,k)=>{const a=y(k),b=y(k+1);g+=drawSeg({x1:sx,y1:a,x2:sx,y2:b,c,s:Math.max(.14,Math.min(1,(a-b)/42))},k+3);});
  if(cap)g+=drawSeg({x1:sx,y1:base-full,x2:sx,y2:base-full-32,c:-1,s:.8},77);
  U=keep;
  let path='',dots='';
  s.forEach((c,k)=>{const a=vals[k],b=vals[k+1],yy=(y(k)+y(k+1))/2,big=y(k)-y(k+1);if(far&&b>hi){return;}
    path+=`<path d="M${X(a).toFixed(1)} ${yy.toFixed(1)}H${X(b).toFixed(1)}" stroke="var(--${c>0?'blue':'red'})" stroke-width="${Math.max(1.2,Math.min(4,big*.12)).toFixed(1)}"/>`;
    if(k+1<s.length){const y2=(y(k+1)+y(k+2))/2;path+=`<path d="M${X(b).toFixed(1)} ${yy.toFixed(1)}V${y2.toFixed(1)}" stroke="var(--mute)" stroke-width="1"/>`;}
    if(big>9)dots+=`<circle cx="${X(b).toFixed(1)}" cy="${yy.toFixed(1)}" r="${Math.min(5,big*.14).toFixed(1)}" fill="var(--${c>0?'blue':'red'})"/>`;});
  g+=path+dots;
  const b=$('bsvg');b.setAttribute('viewBox',`0 0 ${w} ${h}`);b.setAttribute('font-family','Figtree,sans-serif');b.innerHTML=g;
  $('bcap').textContent=far?(cap?'The walk goes right forever, past every whole number, and only then takes one step back.':'Blue goes right, one whole step at a time, and never stops. The number at the end is past every whole number.'):tail==='ε'?'One step to 1, then back by halves forever. It closes in on 0 and never gets there, so what is left is more than nothing and less than any fraction.':'Left, the stalk. Right, its walk along the number line, one step for each segment: blue goes right, red goes left. Steps are whole until the colour first changes. After that each one is half the size of the last.';
}
setTool(1);tabs();
{const m=/^#garden(\d+)$/.exec(location.hash);if(location.hash==='#draw')drawMode();else open(m?Math.min(LEVELS.length,Math.max(1,+m[1]))-1:0);}
draw2();
let lastW=innerWidth;addEventListener('resize',()=>{if(innerWidth===lastW)return;lastW=innerWidth;render();how();draw2();});
