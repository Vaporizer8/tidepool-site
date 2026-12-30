(()=>{
const{Web,GAPS,SIZE,TAU,dist}=Spider,$=q=>document.querySelector(q),cv=$('#view'),g=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let web,gap='branch',twigs=GAPS.branch.twigs,seed=1,speed=40,view='all',drawing=false,mine=[],stroke=null,trail=[],dawn=0,W=680,dpr=1,cam={x:SIZE/2,y:SIZE/2,z:1},feet=[],marks=null,replaced=0,seen=false,still=0;
const layer=document.createElement('canvas'),lg=layer.getContext('2d');let layerKey='';
const STAGES=['Bridge','Frame','Spokes','Scaffold','Sticky spiral','Finished'];
const SAY={start:'She’s looking for a place to begin.',breeze:'She lets out a thread and waits for the breeze to hook it onto something.',miss:'It caught nothing. She winds it back in and will try from another spot.',bridge:'It holds. She walks across with a second thread.',drop:'She drops from the middle of the bridge, pulling it down into a Y. The fork will be the hub.',
 survey:'She feels for more places to fasten, always on the side with the widest gap.',centre:'She shifts the hub away from whatever is too close.',frame:'She joins the outer ends, one frame thread at a time, going by way of the hub.',
 spokes:'Back at the hub she feels for a gap that’s too wide, and fills it. She doesn’t count. Cut one and see.',hubloops:'A few tight loops round the hub to hold the spokes in place.',scaffold:'A wide spiral on the way out. It isn’t sticky. It’s something to walk on.',
 sticky:'The sticky thread, from the outside in. She reaches for the last loop and fastens the new one just inside it.',done:'Finished. She sits at the hub, head down, a foot on every side. Tap the web and she’ll come and look.',visit:'Something shook. She feels which spokes it came along and runs.',nobody:'Nobody there. Back to the hub.',
 eat:'Too much is broken. She takes the web down, eats the silk and starts over.',nowhere:'She can’t find a way to hang a web here. She needs twigs on several sides, with some room between them.'};
const shade=i=>{const x=Math.sin(i*127.1+3)*43758.5;return x-Math.floor(x)};

function fresh(s=seed){seed=s;if(view==='hole')setView('all');web=new Web({twigs,seed,leg:+$('#leg').value,memory:+$('#mem').value,gravity:$('#grav').getAttribute('aria-pressed')==='true'?0:1});feet=[];marks=null;dawn=0;still=0;layerKey='';replaced=0;$('#exp1n').textContent=''}
function skip(to){if(web.stage>=to||web.failed)fresh();const t0=performance.now();while(!web.failed&&!web.done&&web.stage<to&&performance.now()-t0<4000){web.step(.5);web.shake(1/120);web.shake(1/120)}settle();cam.jump=true}
function settle(){for(let i=0;i<60;i++)web.shake(1/120)}

// ---- drawing ----
const bg=document.createElement('canvas');bg.width=bg.height=512;let bgKey=-1;
function paintBack(){const k=Math.round(dawn*24);if(k===bgKey)return;bgKey=k;const b=bg.getContext('2d'),mix=(a,c)=>a.map((v,i)=>Math.round(v+(c[i]-v)*k/24)),rgb=(a,o=1)=>`rgba(${a},${o})`;
  const gr=b.createLinearGradient(0,0,0,512);gr.addColorStop(0,rgb(mix([9,15,26],[96,112,118])));gr.addColorStop(.55,rgb(mix([11,20,28],[112,116,98])));gr.addColorStop(1,rgb(mix([7,14,14],[42,58,40])));b.fillStyle=gr;b.fillRect(0,0,512,512);
  for(let i=0;i<70;i++){const x=shade(i)*560-24,y=(1-shade(i+90)**1.6)*540,r=14+shade(i+40)*46,c=mix(shade(i+7)>.4?[14,30,28]:[18,28,40],shade(i+7)>.72?[196,150,74]:shade(i+7)>.4?[70,96,56]:[142,150,132]);const q=b.createRadialGradient(x,y,r*.55,x,y,r);q.addColorStop(0,rgb(c,.34));q.addColorStop(1,rgb(c,0));b.fillStyle=q;b.beginPath();b.arc(x,y,r,0,TAU);b.fill()}}
function twig(c,t,i){const own=gap==='own'||gap==='branch',metal=gap==='bike',mix=(a,b)=>`rgb(${a.map((v,k)=>Math.round(v+(b[k]-v)*dawn))})`;
  const path=(dx,dy)=>{c.beginPath();const p=t.p;c.moveTo(p[0][0]+dx,p[0][1]+dy);if(own){for(let k=1;k<p.length-1;k++){const m=[(p[k][0]+p[k+1][0])/2,(p[k][1]+p[k+1][1])/2],a=.18;const A=[p[k][0]+(p[k-1][0]-p[k][0])*a,p[k][1]+(p[k-1][1]-p[k][1])*a],B=[p[k][0]+(p[k+1][0]-p[k][0])*a,p[k][1]+(p[k+1][1]-p[k][1])*a];c.lineTo(A[0]+dx,A[1]+dy);c.quadraticCurveTo(p[k][0]+dx,p[k][1]+dy,B[0]+dx,B[1]+dy)}c.lineTo(p[p.length-1][0]+dx,p[p.length-1][1]+dy)}else p.slice(1).forEach(q=>c.lineTo(q[0]+dx,q[1]+dy))};
  c.lineCap=own?'round':'butt';c.lineJoin=own?'round':'miter';const w=t.w;
  const C=metal?[[[30,52,56],[44,92,92]],[[52,84,88],[88,150,146]],[[120,150,152],[214,236,228]]]:own?[[[30,26,24],[58,46,36]],[[48,41,36],[104,84,62]],[[78,70,62],[158,134,102]]]:[[[38,32,30],[84,66,48]],[[58,49,43],[128,102,74]],[[84,74,64],[172,146,110]]];
  c.strokeStyle=mix(...C[0]);c.lineWidth=w;path(0,0);c.stroke();c.strokeStyle=mix(...C[1]);c.lineWidth=w*.66;path(-w*.1,-w*.1);c.stroke();c.strokeStyle=mix(...C[2]);c.lineWidth=w*(metal?.14:.1);c.globalAlpha=.7;path(-w*.24,-w*.24);c.stroke();
  if(!metal){c.lineWidth=w*.05;c.globalAlpha=.55;c.strokeStyle=mix([20,17,16],[52,40,30]);c.setLineDash([w*1.7,w*.9,w*.6,w*1.2]);path(w*.18,w*.18);c.stroke();c.setLineDash([w*.8,w*1.6]);path(-w*.02,w*.02);c.stroke();c.setLineDash([])}c.globalAlpha=1}
const COL={spoke:[205,218,226,.72,.045],frame:[222,232,238,.85,.06],guy:[222,232,238,.85,.06],hub:[205,218,226,.5,.035],aux:[178,200,176,.75,.045],sticky:[170,208,236,.62,.04]};
function threads(c,px){const B={};for(const e of web.edges)if(e.on){const k=e.mark?'mark':e.k;(B[k]||(B[k]=[])).push(e)}
  c.lineCap='round';for(const k of['aux','hub','sticky','spoke','guy','frame','mark']){if(!B[k])continue;const m=COL[k]||[255,170,84,1,.055];const lift=1+dawn*.25;c.strokeStyle=`rgba(${m[0]},${m[1]},${m[2]},${Math.min(1,m[3]*lift)})`;c.lineWidth=Math.max(m[4]*(k==='mark'?1.3:1),(k==='mark'?1.5:.62)/px);c.beginPath();for(const e of B[k]){c.moveTo(e.a.x,e.a.y);c.lineTo(e.b.x,e.b.y)}c.stroke()}
  if(dawn>.05){ // dew gathers on the sticky thread
    const r0=.062*Math.min(1,dawn*1.3);c.fillStyle='rgba(226,238,240,.82)';c.beginPath();let i=0;for(const e of B.sticky||[]){const l=dist(e.a,e.b),n=Math.max(1,Math.round(l/.24));for(let k=0;k<n;k++){i++;const u=(k+.5)/n,s=shade(i),r=r0*(.5+.8*s*s),x=e.a.x+(e.b.x-e.a.x)*u,y=e.a.y+(e.b.y-e.a.y)*u+r*.4;c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)}}c.fill();
    c.fillStyle='#fff';c.beginPath();i=0;for(const e of B.sticky||[]){i++;if(shade(i+.5)>.8){const u=shade(i),x=e.a.x+(e.b.x-e.a.x)*u,y=e.a.y+(e.b.y-e.a.y)*u,r=r0*1.15;c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)}}c.fill()}
  for(const w of web.wisps){c.strokeStyle=`rgba(230,240,244,${.7*(1-w.age)})`;c.lineWidth=.8/px;const mx=(w.x0+w.x1)/2,my=(w.y0+w.y1)/2+w.age*2,s=1-w.age*.6;c.beginPath();c.moveTo(mx+(w.x0-mx)*s,w.y0+w.age*1.5);c.quadraticCurveTo(mx+.4,my+.5,mx+(w.x1-mx)*s,w.y1+w.age*1.5);c.stroke()}}

// legs: [angle from her heading, reach, upper joint angle side]
const LEGS=[[.33,1.75],[.8,1.5],[1.65,.95],[2.45,1.45]].flatMap(([a,r])=>[[a,r,1],[-a,r,-1]]);
function placeFeet(dt){const h=web.her,near=[];if(!feet.length)LEGS.forEach(()=>feet.push({x:h.x,y:h.y,from:null,t:1}));
  for(const e of web.edges)if(e.on){const mx=(e.a.x+e.b.x)/2-h.x,my=(e.a.y+e.b.y)/2-h.y,l=dist(e.a,e.b);if(mx*mx+my*my<(2.1+l/2)**2)near.push(e)}
  LEGS.forEach(([a,r],i)=>{const f=feet[i],R=r*(.75+.25*web.leg),wx=h.x+Math.cos(h.a+a)*R,wy=h.y+Math.sin(h.a+a)*R;
    if(f.e){if(!f.e.on)f.e=null;else{f.tx=f.e.a.x+(f.e.b.x-f.e.a.x)*f.u;f.ty=f.e.a.y+(f.e.b.y-f.e.a.y)*f.u}}
    const off=f.tx===undefined?9:Math.hypot(f.tx-wx,f.ty-wy),out=f.tx===undefined?9:Math.hypot(f.tx-h.x,f.ty-h.y);
    if(!f.e||off>.62*R||out>R*1.3){let best=null,bd=R*.75;for(const e of near){const dx=e.b.x-e.a.x,dy=e.b.y-e.a.y,L=dx*dx+dy*dy||1e-6,u=Math.max(0,Math.min(1,((wx-e.a.x)*dx+(wy-e.a.y)*dy)/L)),x=e.a.x+dx*u,y=e.a.y+dy*u,d=Math.hypot(x-wx,y-wy);if(d<bd&&Math.hypot(x-h.x,y-h.y)>R*.35){bd=d;best={e,u,x,y}}}
      f.e=best&&best.e;f.u=best&&best.u;f.tx=best?best.x:wx;f.ty=best?best.y:wy;f.sx=f.x;f.sy=f.y;f.t=0}
    f.t=Math.min(1,f.t+dt*Math.max(6,Math.min(30,speed*2)));f.x=(f.sx??f.tx)+(f.tx-(f.sx??f.tx))*f.t;f.y=(f.sy??f.ty)+(f.ty-(f.sy??f.ty))*f.t;
    const d=Math.hypot(f.x-h.x,f.y-h.y);if(d>R*1.6){f.x=h.x+(f.x-h.x)/d*R*1.6;f.y=h.y+(f.y-h.y)/d*R*1.6}})}
const tail=()=>({x:web.her.x-Math.cos(web.her.a)*.98,y:web.her.y-Math.sin(web.her.a)*.98});
function spider(c,px){const h=web.her,lt=dawn;c.lineCap='round';c.lineJoin='round';
  const leg=(w,col,u0,u1)=>{c.strokeStyle=col;c.lineWidth=Math.max(w,.9/px);c.beginPath();LEGS.forEach(([a,r,sd],i)=>{const f=feet[i],bx=h.x+Math.cos(h.a+a*.75)*.17,by=h.y+Math.sin(h.a+a*.75)*.17,dx=f.x-bx,dy=f.y-by,d=Math.hypot(dx,dy)||1e-3,R=r*(.75+.25*web.leg)*1.12,k=Math.sqrt(Math.max(.02,(R/2)**2-(d/2)**2))*.62,s=(i>>1)<2?-sd:sd,mx=bx+dx*.42-dy/d*k*s*-1,my=by+dy*.42+dx/d*k*s*-1;
      if(u0===0){c.moveTo(bx,by);c.lineTo(mx,my);c.lineTo(f.x,f.y)}else{for(const[A,B]of[[{x:bx,y:by},{x:mx,y:my}],[{x:mx,y:my},f]]){c.moveTo(A.x+(B.x-A.x)*u0,A.y+(B.y-A.y)*u0);c.lineTo(A.x+(B.x-A.x)*u1,A.y+(B.y-A.y)*u1)}}});c.stroke()};
  leg(.115,'#2a1710',0,1);leg(.082,lt>.5?'#c98a4c':'#b0713c',0,1);leg(.086,'#4a2614',.45,.68);
  c.save();c.translate(h.x,h.y);c.rotate(h.a);
  let q=c.createRadialGradient(-.55,-.12,.05,-.55,0,.56);q.addColorStop(0,'#c47a3c');q.addColorStop(.6,'#8a4a20');q.addColorStop(1,'#43210f');c.fillStyle=q;c.beginPath();c.moveTo(-.1,0);c.bezierCurveTo(-.12,-.36,-.42,-.5,-.62,-.42);c.bezierCurveTo(-.88,-.32,-1.0,-.1,-1.02,0);c.bezierCurveTo(-1.0,.1,-.88,.32,-.62,.42);c.bezierCurveTo(-.42,.5,-.12,.36,-.1,0);c.fill();
  c.strokeStyle='rgba(50,22,10,.55)';c.lineWidth=.045;c.beginPath();for(const s of[-1,1]){c.moveTo(-.3,.2*s);c.quadraticCurveTo(-.5,.3*s,-.66,.19*s);c.quadraticCurveTo(-.8,.2*s,-.95,.05*s)}c.stroke();
  c.fillStyle='#f7ecd4';for(const[x,y,a,b]of[[-.3,0,.07,.03],[-.44,0,.055,.032],[-.57,0,.05,.028],[-.69,0,.04,.024],[-.42,-.13,.035,.055],[-.42,.13,.035,.055],[-.4,-.24,.024,.034],[-.4,.24,.024,.034],[-.8,0,.03,.018]]){c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill()}
  q=c.createRadialGradient(.1,-.04,.02,.08,0,.26);q.addColorStop(0,'#b98250');q.addColorStop(1,'#4d2b17');c.fillStyle=q;c.beginPath();c.ellipse(.08,0,.24,.17,0,0,TAU);c.fill();c.strokeStyle='#33190c';c.lineWidth=.04;c.beginPath();c.moveTo(-.1,0);c.lineTo(.2,0);c.stroke();
  c.strokeStyle='#8a5a34';c.lineWidth=.06;c.beginPath();c.moveTo(.27,-.06);c.lineTo(.42,-.1);c.moveTo(.27,.06);c.lineTo(.42,.1);c.stroke();c.restore()}

function draw(dt){const h=web.her;paintBack();
  const hole=view==='hole'&&marks&&marks.at?web.at(marks.at,marks.d-.6):null,on=hole||h,zoom=drawing?1:hole?2.5:view==='near'?4.2:view==='feel'?3.4:1,t=cam.jump||calm?1:1-Math.exp(-dt*(speed>10?9:5));cam.jump=false;const half=SIZE/2/zoom,cx=Math.max(half,Math.min(SIZE-half,zoom===1?SIZE/2:on.x)),cy=Math.max(half,Math.min(SIZE-half,zoom===1?SIZE/2:on.y));cam.z+=(zoom-cam.z)*t;cam.x+=(cx-cam.x)*t;cam.y+=(cy-cam.y)*t;
  const px=W*dpr/SIZE*cam.z,set=c=>c.setTransform(px,0,0,px,W*dpr/2-cam.x*px,W*dpr/2-cam.y*px);
  const scene=c=>{c.setTransform(1,0,0,1,0,0);const o=(cam.z-1)*.12;c.drawImage(bg,256*o/(1+o)*.5+0,256*o/(1+o)*.5,512/(1+o),512/(1+o),0,0,W*dpr,W*dpr);set(c);threads(c,px);twigs.forEach((t,i)=>twig(c,t,i))};
  // once the web hangs still, keep its picture and redraw only the spider
  const quiet=web.done&&dawn>=1&&still>1.2&&!web.wisps.length&&web.note==='done',key=quiet?[W,dpr,cam.z.toFixed(3),cam.x.toFixed(2),cam.y.toFixed(2)].join():'';
  if(key){if(key!==layerKey){layer.width=layer.height=W*dpr;scene(lg);layerKey=key}g.setTransform(1,0,0,1,0,0);g.drawImage(layer,0,0)}else{layerKey='';scene(g)}
  set(g);
  if(!drawing&&!web.failed){placeFeet(dt);const s=tail(),L=h.line;if(L&&L.n){const m=COL[L.k];g.strokeStyle=`rgba(${m[0]},${m[1]},${m[2]},.95)`;g.lineWidth=Math.max(.05,1/px);g.beginPath();g.moveTo(L.n.x,L.n.y);g.lineTo(s.x,s.y);g.stroke()}
    if(h.float){const f=h.float,n=24,T=performance.now()/500;g.strokeStyle='rgba(222,234,240,.9)';g.lineWidth=Math.max(.05,1/px);g.beginPath();for(let i=0;i<=n;i++){const u=i/n,d=u*f.len,w=Math.sin(u*7-T)*.5*u*(1-(f.u||0)*.6)+Math.sin(u*3.1+T*.7)*.4*u*(1-(f.u||0)*.6);const x=f.a.x+Math.cos(f.dir)*d-Math.sin(f.dir)*w,y=f.a.y+Math.sin(f.dir)*d+Math.cos(f.dir)*w;i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
    if(view==='feel'){const r=2.5*(.75+.25*web.leg);const q=g.createRadialGradient(h.x,h.y,r*.45,h.x,h.y,r);q.addColorStop(0,'rgba(4,7,10,0)');q.addColorStop(1,'rgba(4,7,10,1)');g.fillStyle=q;g.fillRect(-40,-40,SIZE+80,SIZE+80)}
    spider(g,px)}
  if(trail.length>1){g.strokeStyle=drawing?'#a88a62':'rgba(255,180,110,.9)';g.lineWidth=drawing?.7:2/px*dpr;g.lineCap='round';g.beginPath();trail.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke()}}

// ---- experiments ----
const show=()=>$('#stage').scrollIntoView({behavior:calm?'auto':'smooth',block:'start'});
function setSpeed(s){speed=s;document.querySelectorAll('#speeds button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.s===s))}
function setView(v){view=v;document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v))}
function cutSpoke(){if(drawing)return;if(web.stage!==2||web.ring().length<8){fresh();skip(2);for(let i=0;i<4000&&web.stage===2&&web.ring().length<18;i++){web.step(.5);web.shake(1/120)}settle()}
  const R=web.ring().filter(r=>!r.anchor);if(!R.length)return;const r=R[R.length*Math.random()|0];web.kill(r.e[0]);web.check();replaced++;$('#exp1n').textContent=replaced===1?'One cut. Watch the gap.':replaced+' cuts so far.';if(speed===0||speed>8)setSpeed(8);setView('all');show()}
function breakLoop(){if(drawing)return;if(web.stage!==4||web.count<150){fresh();skip(4);for(let i=0;i<8000&&web.stage===4&&web.count<230;i++){web.step(.3);web.shake(1/120)}settle()}
  if(!web.pos)return;let{r,dir}=web.pos;marks=new Set();for(let k=0;k<11;k++){const nx=web.next(r,dir);if(!nx)return;const q=nx.q;if(k>=4&&k<10)marks.add(web.key(r,q));if(k>=5&&k<9){for(let j=0;j<2;j++){const il=web.inner(r,q);for(const e of web.sticky.get(web.key(r,q))||[])if(e.on&&e.on2[q.id]===il)web.kill(e)}if(k===7)marks.at=q}r=q}
  marks.from=web.t;marks.d=web.pos.d;setSpeed(8);setView('hole');show()}
function colour(){if(!marks)return;for(const k of marks)for(const e of web.sticky.get(k)||[])if(e.on&&!e.mark&&e.born>marks.from)e.mark=true}

// ---- controls ----
const gaps=$('#gaps');for(const[k,v]of[...Object.entries(GAPS).map(([k,v])=>[k,v.name]),['own','Draw your own']]){const b=document.createElement('button');b.textContent=v;b.dataset.g=k;b.setAttribute('aria-pressed',k===gap);b.onclick=()=>choose(k);gaps.append(b)}
function choose(k){gap=k;gaps.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===k));drawing=k==='own';$('#drawing').hidden=!drawing;twigs=k==='own'?mine:GAPS[k].twigs;fresh(k==='own'?seed+1:1)}
$('#let').onclick=()=>{if(!mine.length){say('Draw a few twigs first.');return}drawing=false;$('#drawing').hidden=true;twigs=mine;fresh(seed+1)};
$('#undo').onclick=()=>{mine.pop()};
$('#again').onclick=()=>{if(gap==='own'&&!mine.length)return;drawing=false;$('#drawing').hidden=true;fresh(seed+1);if(!speed)setSpeed(40)};
STAGES.forEach((s,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.textContent=s;b.onclick=()=>{if(!drawing)skip(i)};li.append(b);$('#steps').append(li)});
$('#views').onclick=e=>{const b=e.target.closest('button');if(b)setView(b.dataset.v)};
$('#speeds').onclick=e=>{const b=e.target.closest('button');if(b)setSpeed(+b.dataset.s)};
const word=()=>{const l=+$('#leg').value,m=+$('#mem').value;$('#legv').textContent=l===1?'normal':Math.round(l*100)+'%';$('#memv').textContent=m===0?'not at all':m<.4?'a little':m<.85?'mostly':'fully';if(web){web.leg=l;web.memory=m}};
$('#leg').oninput=$('#mem').oninput=word;
$('#grav').onclick=()=>{const b=$('#grav'),on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);if(!drawing)fresh()};
$('#exp1').onclick=cutSpoke;$('#exp2').onclick=breakLoop;
const say=t=>{const e=$('#say');if(e.textContent!==t)e.textContent=t};

const at=e=>{const b=cv.getBoundingClientRect(),z=SIZE/b.width/cam.z;return{x:cam.x+(e.clientX-b.left-b.width/2)*z,y:cam.y+(e.clientY-b.top-b.height/2)*z}};
cv.onpointerdown=e=>{if(!e.isPrimary||e.button)return;try{cv.setPointerCapture(e.pointerId)}catch(_){}stroke={x:e.clientX,y:e.clientY,moved:false};trail=[at(e)]};
cv.onpointermove=e=>{if(!stroke||!e.isPrimary)return;if(!stroke.moved&&Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)<6)return;stroke.moved=true;const p=at(e),q=trail[trail.length-1];if(!drawing){if(web.cut(q,p)){still=0;layerKey=''}trail.push(p);if(trail.length>14)trail.shift()}else if(dist(p,q)>.5)trail.push(p)};
cv.onpointerup=()=>{if(!stroke)return;if(drawing){if(trail.length>1){const p=trail.filter((q,i)=>i%2===0||i===trail.length-1).map(q=>[q.x,q.y]);mine.push({w:.75,p})}}else if(!stroke.moved&&web.done){web.visit=trail[0];still=0;for(const n of web.nodes)if(!n.fix){const d=dist(n,trail[0]);if(d<2.5){n.vx+=(shade(n.id)-.5)*9;n.vy+=5*(1-d/2.5)}}}stroke=null;trail=[]};
cv.onpointercancel=()=>{stroke=null;trail=[]};

function size(){W=cv.clientWidth||340;dpr=Math.min(2,devicePixelRatio||1);cv.width=cv.height=Math.round(W*dpr);W=cv.width/dpr;layerKey=''}
new ResizeObserver(size).observe(cv);
new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting}).observe(cv);
const steps=[...document.querySelectorAll('#steps button')];
let last=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||0);last=now;if(!seen)return;
  if(!drawing){if(speed){web.step(dt*(web.done?1:speed));for(let i=0;i<2;i++)web.shake(dt/2)}else for(let i=0;i<2;i++)web.shake(dt/2);
    colour();if(web.done){dawn=Math.min(1,dawn+dt/7);still=web.note==='done'?still+dt:0}
    say(SAY[web.note]||'');steps.forEach((b,i)=>{b.classList.toggle('was',i<web.stage);if(i===web.stage)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
    const m=Math.floor((web.took||web.t)/60);if(web.done&&!web.took){web.took=web.t;web.sum=web.silk()}
    const text=web.failed?'':web.done?`${web.ring().length} spokes, ${web.count.toLocaleString('en')} sticky pieces, ${web.sum.sticky.toFixed(1)} metres of sticky thread. It took her ${m} minutes.`:`${m} ${m===1?'minute':'minutes'} into the job. ${web.hub?web.ring().length:0} spokes`+(web.count?`, ${web.count.toLocaleString('en')} sticky pieces.`:'.');if($('#tally').textContent!==text)$('#tally').textContent=text}
  else{say('Draw some twigs, then let her build.');$('#tally').textContent=''}
  draw(dt)}
word();fresh(1);size();if(calm)setSpeed(8);requestAnimationFrame(frame);
window.nextThread={get web(){return web},skip,cutSpoke,breakLoop,setView,setSpeed};
})();
