// One more grain: the page. Rules in sand.js, stored piles in data.js.
(function(){
'use strict';
const S=window.Sand,D=window.SandData;
const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('en-GB');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- colours ----------
let C={};
function rgb(id){const m=getComputedStyle($(id)).color.match(/[\d.]+/g).map(Number);return m.slice(0,3);}
function readColours(){C={h:[rgb('c0'),rgb('c1'),rgb('c2'),rgb('c3')],hot:rgb('cH'),ink:rgb('cI'),mute:rgb('cU'),line:rgb('cL'),acc:rgb('cA')};}
const css=c=>`rgb(${c[0]},${c[1]},${c[2]})`;

// Paint heights into a canvas whose pixel size equals the grid. get(i) gives the height of
// pixel i (anything ≥ 4 is drawn as toppling).
function paint(cv,w,h,get){
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  const ctx=cv.getContext('2d'),im=ctx.createImageData(w,h),p=im.data;
  for(let i=0,n=w*h;i<n;i++){const v=get(i),c=v>3?C.hot:C.h[v<0?0:v];p[i*4]=c[0];p[i*4+1]=c[1];p[i*4+2]=c[2];p[i*4+3]=255;}
  ctx.putImageData(im,0,0);
}
function unpack(b64,len){const bin=atob(b64),out=new Uint8Array(len);for(let i=0;i<len;i++)out[i]=(bin.charCodeAt(i>>2)>>((i&3)*2))&3;return out;}

// ---------- 1. the 64×64 stage ----------
const W=64,N=W*W,cv=$('stage');
let g=new Int32Array(N),start=new Int32Array(N),mark=new Int32Array(N),gen=0;
let drops=new Int32Array(1024),nd=0,totalT=0,lost=0,maxT=0;
let sizes=new Float64Array(1<<16),big=[],sampleH=[0,0,0,0],sampled=0,lostAtStart=0;
let anim=null;           // an avalanche being shown wave by wave
let raining=false,queue=[];
const dScratch=new Int32Array(N);

function record(i,t,lostNow){
  if(nd>=drops.length){const d=new Int32Array(drops.length*2);d.set(drops);drops=d;}
  drops[nd++]=i;totalT+=t;lost+=lostNow;if(t>maxT)maxT=t;
  if(t<sizes.length)sizes[t]++;else big.push(t);
  if(lost-lostAtStart>2000&&nd%25===0){for(let y=16;y<48;y++)for(let x=16;x<48;x++)sampleH[g[y*W+x]]++;sampled++;}
}
function showLast(t,a){$('lastT').textContent=fmt(t);$('lastA').textContent=fmt(a);}
function stats(){
  let s=0;for(let i=0;i<N;i++)s+=g[i];
  $('drops').textContent=fmt(nd);$('onb').textContent=fmt(s);$('lost').textContent=fmt(lost);
  $('avg').textContent=(s/N).toFixed(3);$('maxT').textContent=nd?fmt(maxT):'–';
}
function drawStage(){paint(cv,W,W,i=>g[i]);}

// Instant drop (rain): stack-based, exact.
function quickDrop(i){gen++;const r=S.drop(g,W,W,i,mark,gen);record(i,r.t,r.lost);return r;}

// Animated drop: one generation of single topplings per step.
function startAnim(i){
  const before=g.reduce((a,b)=>a+b,0);g[i]++;
  anim={i,t:0,a:0,before:before+1,odo:new Float64Array(N),waves:0};
}
function stepAnim(){
  let k=1+Math.floor(anim.waves/45);           // long avalanches speed up as they go
  if(reduced)k=1e9;
  while(k-->0){const c=S.wave(g,W,W,dScratch,anim.odo);if(!c){finishAnim();return;}anim.t+=c;anim.waves++;}
}
function finishAnim(){
  let a=0;for(let j=0;j<N;j++)if(anim.odo[j])a++;
  const after=g.reduce((x,y)=>x+y,0);record(anim.i,anim.t,anim.before-after);showLast(anim.t,a);anim=null;stats();
}

cv.addEventListener('click',e=>{
  const r=cv.getBoundingClientRect();const x=Math.floor((e.clientX-r.left)/r.width*W),y=Math.floor((e.clientY-r.top)/r.height*W);
  if(x<0||y<0||x>=W||y>=W)return;queue.push(y*W+x);
});
cv.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();queue.push((W/2)*W+W/2);}});

function reset(fill){
  g=new Int32Array(N).fill(fill);start=Int32Array.from(g);nd=0;totalT=0;lost=0;maxT=0;
  sizes.fill(0);big=[];sampleH=[0,0,0,0];sampled=0;lostAtStart=0;anim=null;queue=[];
  $('lastT').textContent='–';$('lastA').textContent='–';$('shufMsg').textContent='';
  drawStage();stats();drawCharts();
}
$('empty').onclick=()=>reset(0);
$('brim').onclick=()=>{reset(3);$('shufMsg').textContent='Every square holds 3. Tap one.';};
$('rain').onclick=()=>{raining=!raining;$('rain').classList.toggle('on',raining);$('rain').setAttribute('aria-pressed',raining);$('rain').textContent=raining?'Stop the rain':'Let it rain';};

$('shuffle').onclick=()=>{
  if(!nd){$('shufMsg').textContent='Drop some grains first.';return;}
  if(anim){$('shufMsg').textContent='Wait for the avalanche to finish.';return;}
  $('shufMsg').textContent='Dropping them all again…';
  setTimeout(()=>{
    const order=drops.slice(0,nd);
    for(let i=nd-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=order[i];order[i]=order[j];order[j]=t;}
    const h=Int32Array.from(start);let T=0;const m2=new Int32Array(N);
    for(let k=0;k<nd;k++)T+=S.drop(h,W,W,order[k],m2,k+1).t;
    const h2=Int32Array.from(start);for(let k=0;k<nd;k++)h2[order[k]]++;const T2=S.stabilize(h2,W,W);
    const ok=S.same(h,g)&&T===totalT,ok2=S.same(h2,g)&&T2===totalT;
    $('shufMsg').innerHTML=ok&&ok2
      ?`All ${fmt(nd)} grains again, in a new order: <b>the same pile, square for square</b>, and the same ${fmt(T)} topplings. Tipped on all at once, then toppled: the same again.`
      :`They differ (${ok?'shuffled matched':'shuffled differed'}, ${ok2?'all-at-once matched':'all-at-once differed'}). That should be impossible; please tell me.`;
  },30);
};

// ---------- charts ----------
function setupCanvas(c){const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;c.width=Math.max(1,Math.round(r.width*dpr));c.height=Math.max(1,Math.round(r.height*dpr));const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return [x,r.width,r.height];}
function drawCCDF(){
  const c=$('ccdf'),[x,w,h]=setupCanvas(c);x.clearRect(0,0,w,h);
  const L=30,B=22,T=6,R=18,pw=w-L-R,ph=h-B-T;
  x.font='12px "Work Sans",sans-serif';x.fillStyle=css(C.mute);x.strokeStyle=css(C.line);x.lineWidth=1;
  const X=s=>L+Math.log10(s)/5*pw,Y=p=>T+(-Math.log10(p))/5*ph;
  for(let k=0;k<=5;k++){x.beginPath();x.moveTo(X(10**k),T);x.lineTo(X(10**k),T+ph);x.stroke();x.textAlign='center';x.fillText(['1','10','100','1k','10k','100k'][k],X(10**k),h-6);
    x.beginPath();x.moveTo(L,Y(10**-k));x.lineTo(L+pw,Y(10**-k));x.stroke();x.textAlign='right';x.fillText(k?'10⁻'+'¹²³⁴⁵'[k-1]:'1',L-4,Y(10**-k)+4);}
  if(!nd){x.textAlign='center';x.fillText('drop some grains',L+pw/2,T+ph/2);return;}
  // share of drops with at least s topplings, at log-spaced s
  const tail=new Float64Array(sizes.length+1);for(let s=sizes.length-1;s>=0;s--)tail[s]=tail[s+1]+sizes[s];
  const bigAt=s=>big.filter(v=>v>=s).length;
  x.fillStyle=css(C.h[3]);
  let last=-1;for(let k=0;k<=100;k++){const s=Math.round(10**(k/20));if(s===last)continue;last=s;
    const cnt=(s<sizes.length?tail[s]:0)+bigAt(s);if(!cnt)break;const p=cnt/nd;
    x.beginPath();x.arc(X(s),Y(p),2.6,0,7);x.fill();}
}
const EXACT=[2/Math.PI**2-4/Math.PI**3,1/4-1/(2*Math.PI)-3/Math.PI**2+12/Math.PI**3,3/8+1/Math.PI-12/Math.PI**3,3/8-1/(2*Math.PI)+1/Math.PI**2+4/Math.PI**3];
function drawHts(){
  const c=$('hts'),[x,w,h]=setupCanvas(c);x.clearRect(0,0,w,h);
  const tot=sampleH.reduce((a,b)=>a+b,0),B=22,top=8,ph=h-B-top,bw=w/4;
  x.font='12px "Work Sans",sans-serif';x.textAlign='center';
  for(let k=0;k<4;k++){
    const cx=bw*k+bw/2,share=tot?sampleH[k]/tot:0,Y=p=>top+ph*(1-p/0.5);
    x.fillStyle=css(C.h[k]);x.strokeStyle=css(C.line);
    if(tot){x.fillRect(cx-bw*0.28,Y(share),bw*0.56,top+ph-Y(share));x.strokeRect(cx-bw*0.28,Y(share),bw*0.56,top+ph-Y(share));}
    x.strokeStyle=css(C.ink);x.lineWidth=2;x.beginPath();x.moveTo(cx-bw*0.4,Y(EXACT[k]));x.lineTo(cx+bw*0.4,Y(EXACT[k]));x.stroke();
    x.fillStyle=css(C.mute);x.fillText(`${tot?(share*100).toFixed(1):'–'} / ${(EXACT[k]*100).toFixed(1)}%`,cx,h-6);
  }
}
function drawCharts(){drawCCDF();drawHts();}

// ---------- main loop ----------
let frame=0;
function tick(){
  frame++;
  if(anim)stepAnim();
  else if(queue.length)startAnim(queue.shift());
  else if(raining){
    const sp=$('speed').value;
    if(sp==='watch')startAnim(Math.floor(Math.random()*N));
    else{const t0=performance.now();let r;let k=0;
      do{r=quickDrop(Math.floor(Math.random()*N));k++;}while(sp==='flat'?performance.now()-t0<12:k<15);
      showLast(r.t,r.a);stats();}
  }
  if(anim||raining||frame%30===0)drawStage();
  if((raining||anim)&&frame%10===0)drawCharts();
  if(anim&&frame%4===0){$('lastT').textContent=fmt(anim.t);}
  heapTick();idTick();
  requestAnimationFrame(tick);
}

// ---------- 2. the heap ----------
const hc=$('heap');
const MAXK=[17,16,15];
let heap=null;   // {q,m,d,r,run,sweeps,N,bg}
function heapN(){return 2**+$('heapK').value;}
function heapLabel(){const bg=+$('heapBg').value;$('heapK').max=MAXK[bg];if(+$('heapK').value>MAXK[bg])$('heapK').value=MAXK[bg];$('heapN').textContent=fmt(heapN());}
function newHeap(){
  const bg=+$('heapBg').value,Nn=heapN(),m=S.heapRadius(Nn,bg);
  const q=new Int32Array(m*m).fill(bg);q[0]+=Nn;return {q,m,d:new Int32Array(m*m),r:2,run:false,sweeps:0,N:Nn,bg,done:false};
}
function drawHeap(){
  if(!heap)return;const {q,m,bg}=heap;
  let R=0;for(let y=0;y<m;y++){const row=y*m;for(let x=m-1;x>=R;x--)if(q[row+x]!==bg){R=x;break;}}
  const k=Math.min(m,Math.max(R+3,24)),side=2*k-1;   // crop to the heap so it fills the frame
  paint(hc,side,side,i=>{const x=Math.abs(i%side-(k-1)),y=Math.abs(Math.floor(i/side)-(k-1));return q[y*m+x];});
}
function heapDone(how){heap.done=true;heap.run=false;let R=0;const {q,m,bg}=heap;
  for(let i=0;i<m*m;i++)if(q[i]!==bg)R=Math.max(R,Math.hypot(i%m,Math.floor(i/m)));
  $('heapMsg').textContent=`${fmt(heap.N)} grains settled ${how}, ${fmt(R)} squares from the centre at most.`;drawHeap();}
$('pour').onclick=()=>{heap=newHeap();heap.run=true;$('heapMsg').textContent='Pouring…';};
$('skip').onclick=()=>{
  if(!heap||heap.done)heap=newHeap();
  $('heapMsg').textContent='Toppling…';
  setTimeout(()=>{S.stabilizeQuad(heap.q,heap.m);heapDone('');},20);
};
$('million').onclick=()=>{const m=D.heap1m.m,u=unpack(D.heap1m.d,m*m);heap={q:Int32Array.from(u),m,done:true,run:false,N:1e6,bg:0};
  $('heapMsg').textContent='One million grains, stored with the page: about 375 squares from the centre at most.';drawHeap();};
$('heapK').oninput=heapLabel;$('heapBg').onchange=heapLabel;
function heapTick(){
  if(!heap||!heap.run)return;
  const t0=performance.now();
  while(performance.now()-t0<11){
    let c=0;for(let k=0;k<20;k++){c=S.sweepQuad(heap.q,heap.m,heap.d,heap.r);heap.sweeps++;heap.r=Math.min(heap.m-2,heap.r+1);if(!c)break;}
    if(!c){heapDone(`after ${fmt(heap.sweeps)} rounds of toppling`);return;}
  }
  if(frame%2===0)drawHeap();
}

// ---------- 3. the identity ----------
const ic=$('ident');
let idState={n:64,e:null},selfAnim=null,e64=null;
function setCount(n){
  const l=S.log10Count(n,n);
  if(l<15)$('count').textContent=fmt(Math.round(10**l));
  else{const ex=Math.floor(l),man=10**(l-ex);$('count').innerHTML=`${man.toFixed(1)} × 10<sup>${fmt(ex)}</sup>`;}
}
function showIdentity(n,e){idState={n,e};selfAnim=null;$('idN').textContent=`${n} × ${n}`;paint(ic,n,n,i=>e[i]);setCount(n);}
function computeIdentity(n){
  if(n===64&&e64)return showIdentity(64,e64);
  const e=S.identity(n,n);if(n===64)e64=e;showIdentity(n,e);
}
$('idK').oninput=()=>{const n=+$('idK').value;$('idN').textContent=`${n} × ${n}`;if(n<=60)computeIdentity(n);};
$('idK').onchange=()=>{const n=+$('idK').value;$('idMsg').textContent='';if(n>60){$('idMsg').textContent='Computing…';setTimeout(()=>{computeIdentity(n);$('idMsg').textContent='';},20);}};
function stored(key){const o=D[key];$('idMsg').textContent='';showIdentity(o.n,Int32Array.from(unpack(o.d,o.n*o.n)));}
$('id256').onclick=()=>stored('id256');$('id523').onclick=()=>stored('id523');
$('self').onclick=()=>{
  const {n,e}=idState;if(!e)return;
  if(n>256){$('idMsg').textContent='At 523 × 523 this avalanche takes about two minutes here, so it’s too slow to watch. I ran it while making the page: it comes back exactly.';return;}
  const g2=new Int32Array(n*n);let s=0;for(let i=0;i<n*n;i++){g2[i]=2*e[i];s+=e[i];}
  selfAnim={n,g:g2,d:new Int32Array(n*n),sweeps:0,grains:s};$('idMsg').textContent='Every square holds twice its grains…';
};
function idTick(){
  if(!selfAnim)return;const a=selfAnim,t0=performance.now();let c=1;
  while(performance.now()-t0<10&&c){for(let k=0;k<8&&c;k++){c=S.sweep(a.g,a.n,a.n,a.d,0,0,a.n,a.n);a.sweeps++;}}
  if(reduced&&c){while(S.sweep(a.g,a.n,a.n,a.d,0,0,a.n,a.n))a.sweeps++;c=0;}
  if(frame%2===0||!c)paint(ic,a.n,a.n,i=>a.g[i]);
  if(!c){const same=S.same(a.g,idState.e);
    $('idMsg').innerHTML=same?`<b>Back exactly as it was</b>, after ${fmt(a.sweeps)} rounds of toppling. ${fmt(a.grains)} grains went over the edge, exactly as many as were added.`:'It changed. That should be impossible; please tell me.';
    selfAnim=null;}
}
$('toYours').onclick=()=>{
  if(anim||raining){$('idMsg').textContent='Stop the rain above first.';return;}
  if(!e64)e64=S.identity(64,64);
  const before=Int32Array.from(g),wasRec=S.isRecurrent(g,W,W);
  for(let i=0;i<N;i++)g[i]+=e64[i];
  const T=S.stabilize(g,W,W);let diff=0;for(let i=0;i<N;i++)if(g[i]!==before[i])diff++;
  const s=e64.reduce((a,b)=>a+b,0);
  // the stage's history no longer explains the pile: start a new history from here
  start=Int32Array.from(g);nd=0;totalT=0;lost=0;maxT=0;sizes.fill(0);big=[];sampleH=[0,0,0,0];sampled=0;lostAtStart=0;
  drawStage();stats();drawCharts();$('shufMsg').textContent='';
  $('idMsg').innerHTML=diff===0
    ?`<b>Your pile came back exactly.</b> ${fmt(s)} grains went in, ${fmt(T)} topplings, and ${fmt(s)} grains went over the edge.`
    :`Your pile changed in ${fmt(diff)} squares: it ${wasRec?'was':'wasn’t'} recurrent yet${wasRec?'':' (the burning test agrees)'}. It is now, so press again and it will come back unchanged. Or empty it, let it rain, and try again.`;
  document.getElementById('stage').scrollIntoView({behavior:reduced?'auto':'smooth',block:'center'});
};

// ---------- start ----------
function all(){readColours();drawStage();drawHeap();if(idState.e)paint(ic,idState.n,idState.n,i=>idState.e[i]);drawCharts();}
readColours();
reset(0);
heapLabel();heap=newHeap();S.stabilizeQuad(heap.q,heap.m);heapDone('');
$('heapMsg').textContent='Press Pour to watch it happen.';
computeIdentity(64);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',all);
addEventListener('resize',drawCharts);
requestAnimationFrame(tick);
})();
