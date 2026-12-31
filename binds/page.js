(function(){
const {Lock,make,PITCH,YMIN,WAIST}=LockLib,$=s=>document.querySelector(s),snd=LockSound;
const TIN=[
 {name:'Practice',skin:'steel',stamp:'WIL',ring:1,glass:true,spec:{cuts:[2.34,3.1,1.58],e:[.062,.024,.1],spool:[0,0,0]},
  front:'Start here. I had the side taken off this one so the apprentices could see what their fingers were telling them. Lean on the wrench as if it were a sleeping cat. One pin goes stiff. Lift that one, slowly, and leave the others alone.',
  back:'There. That small give is the whole trade. The rest is patience and a decent chair.'},
 {name:'Shed',skin:'green',stamp:'No. 2',ring:.86,spec:make(1,3,0),
  front:'Shed. The key went into the compost with the gloves, 1988. No window in this one. Same job, but now you have to listen.',
  back:'See, you can stop peering at it. Looking was never going to help.'},
 {name:'Cash box',skin:'red',stamp:'KAS',ring:1.12,spec:make(31,4,0),
  front:'Cash box, from the skating club. Four pins. If they all feel stiff you’re strangling it. Ease off the wrench until only one complains.',
  back:'Eleven guilders and a button.'},
 {name:'Letterbox',skin:'brass',stamp:'3 hoog',ring:1.25,spec:make(8,5,0),
  front:'Letterbox, the flat on the third floor. Five. When a stiff one has clicked, go round the others again, because somebody new will be stiff. There’s always somebody.',
  back:'Two letters for the man before me. I sent them on, and he wrote back.'},
 {name:'Bicycle',skin:'black',stamp:'FIETS',ring:.74,spec:make(5,4,1),
  front:'Bicycle. Mine, before you say anything. The key is in the canal. It’ll turn a little and stop, very pleased with itself. Don’t believe it. Somebody in there has a waist. Lighten the wrench, push him up, and let him shove you back.',
  back:'The whole street watched me do this in the rain and nobody rang anyone. I’ve never known whether to be flattered.'},
 {name:'No idea',skin:'iron',stamp:'?',ring:.62,spec:make(42,5,2),
  front:'Don’t know what this is off. Flea market, 1971. I’ve opened it in my head a hundred times and with my hands never. Not a complaint. It’s good to have one left.',
  back:null}
];
const store={get(k){try{return JSON.parse(localStorage.getItem('binds.'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('binds.'+k,JSON.stringify(v))}catch(e){}}};
const done=store.get('open')||{};
let idx=0,cur=null,spec,L,rec,grade=1,glass=0,glassWant=0,openAmt=0,mode='pick',shake=0,say=true,said={t:'',until:0},play=null,rnd=null;
const cv=$('#view'),c=cv.getContext('2d'),press=$('#press');let lay;
function size(){const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);cv.width=r.width*d;cv.height=r.height*d;c.setTransform(d,0,0,d,0,0);if(spec)lay=LockView.layout(r.width,r.height,spec.cuts.length)}
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
function regrade(s,g){ // the same lock with its holes drilled more carefully
  if(g===1)return s;const m=s.e.reduce((a,b)=>a+b)/s.e.length;return{...s,e:s.e.map(e=>m+(e-m)*g)};
}
function load(i,seed){
  idx=i;cur=i>=0?TIN[i]:{name:'Lock '+seed,skin:Object.keys(LockView.SKIN)[seed%6],stamp:String(seed),ring:.7+(seed*37%60)/100,seed,spec:make(seed),front:`From the cardboard box under the bench. No label, so you’ll have to find out how many pins it has, and whether any of them has a waist.`,back:'Not in the tin, so there’s nothing on the back. But you know what its key looks like now.'};
  rnd=i<0?seed:null;reset();glassWant=glass=cur.glass?1:0;$('#glass').setAttribute('aria-pressed',!!cur.glass);tag(false);tin();
  $('#share').hidden=i>=0;$('#randv').textContent='';
}
function reset(){
  spec=regrade(cur.spec,grade);L=new Lock(spec);L.xt=L.x=-WALLX();rec={f:[],ev:[],next:0};mode='pick';openAmt=0;play=null;press.value=0;press.disabled=false;pressure();
  snd.body=cur.ring;$('#look').hidden=$('#next').hidden=$('#inside').hidden=true;$('#glass').hidden=false;said={t:'',until:0};size();
}
const WALLX=()=>PITCH*.9;
function tag(back){
  const t=$('#tag');
  if(!back)t.innerHTML=`<b>${esc(cur.name)}</b><p>${esc(cur.front)}</p>`;
  else if(cur.back)t.innerHTML=`<b>On the back</b><p>${esc(cur.back)}</p>`;
  else{t.innerHTML=`<b>On the back</b><textarea maxlength="220" aria-label="Write on the back of the label" placeholder="Nothing. She never got to write this one. There’s a pencil on the string."></textarea>`;
    const a=t.querySelector('textarea');a.value=store.get('note')||'';a.addEventListener('input',()=>store.set('note',a.value))}
}
function tin(){
  $('#tin').innerHTML=TIN.map((t,i)=>`<button data-i="${i}" aria-current="${i===idx}">${done[i]?LockView.key(t.spec.cuts):`<svg viewBox="0 0 104 30" aria-hidden="true"><path d="M8 13V9a6 6 0 0 1 12 0v4" fill="none" stroke="currentColor" stroke-width="3" opacity=".5"/><rect x="4" y="13" width="20" height="15" rx="2.5" fill="${LockView.SKIN[t.skin].a}"/></svg>`}<span>${t.name}</span><small>${t.spec.cuts.length} pins${done[i]?', open':''}</small></button>`).join('');
}
$('#tin').addEventListener('click',e=>{const b=e.target.closest('button');if(b){history.replaceState(null,'',location.pathname+location.search);load(+b.dataset.i);show()}});
const show=()=>{const r=$('#stage').getBoundingClientRect();if(r.top<0||r.top>innerHeight*.5)$('#stage').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
function pressure(){
  const v=+press.value/100;L.T=v?.25+9.5*Math.pow(v,1.9):0;
  $('#pressv').textContent=!v?'no pressure':L.T<.8?'a breath':L.T<3.2?'light':L.T<5.5?'firm':'heavy';press.setAttribute('aria-valuetext',$('#pressv').textContent);
}
press.addEventListener('input',()=>{snd.start();pressure()});
const letgo=()=>{press.value=0;pressure()};$('#letgo').addEventListener('click',letgo);
// ---- the hand
let grab=null;const keys={};
const clampX=x=>Math.max(-WALLX(),Math.min((spec.cuts.length-1)*PITCH+.9,x));
function aim(x){const q=Math.round(x/PITCH),d=x/PITCH-q;return clampX(x<-.4*PITCH?x:PITCH*(q+Math.sign(d)*Math.pow(Math.abs(d)*2,2.2)/2))} // the hook likes to rest under a pin
cv.addEventListener('pointerdown',e=>{snd.start();if(mode!=='pick'||grab)return;cv.setPointerCapture(e.pointerId);cv.focus({preventScroll:true});grab={id:e.pointerId,x:e.clientX,y:e.clientY,x0:L.xt,raw:L.xt}});
cv.addEventListener('pointermove',e=>{if(!grab||e.pointerId!==grab.id||mode!=='pick')return;
  L.xt=aim(grab.x0-(e.clientX-grab.x)/(lay.P*lay.GX));L.yt=Math.max(YMIN,Math.min(8,YMIN-(e.clientY-grab.y)/lay.G))});
const drop=e=>{if(grab&&e.pointerId===grab.id){grab=null;if(L)L.yt=YMIN}};
for(const k of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,drop);
cv.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
  if(!['arrowleft','arrowright','arrowup','arrowdown','w','s',' '].includes(k))return;e.preventDefault();snd.start();if(mode!=='pick')return;
  const q=Math.round(L.xt/PITCH);
  if(k==='arrowleft'&&!e.repeat)L.xt=clampX((q+1)*PITCH);else if(k==='arrowright'&&!e.repeat)L.xt=clampX((q-1)*PITCH);
  else if(k==='w'||k==='s'){press.value=+press.value+(k==='w'?4:-4);pressure()}
  else if(k===' ')letgo();else keys[k]=true;
});
addEventListener('keyup',e=>{delete keys[e.key.toLowerCase()]});cv.addEventListener('blur',()=>{for(const k in keys)delete keys[k];if(L&&!grab)L.yt=YMIN});
// ---- words for what the hand feels
function speak(t,ms=1500){said={t,until:performance.now()+ms}}
function feeling(){
  if(mode!=='pick')return'';
  const i=L.near(),p=i>=0?L.pins[i]:null;
  if(L.pins.some(p=>p.over))return'Jammed. A pin has gone too far. Let go of the wrench.';
  if(performance.now()<said.until)return said.t;
  if(!p)return L.T?'Now drag left to slide the pick in.':'Lean on the wrench first, lightly.';
  const at='Pin '+(i+1);
  if(!p.touch||L.yt<.1)return !L.T?at+'. Nothing holds without the wrench.':L.pins.some(p=>p.set)||L.t>25?at+'.':at+'. Drag up, slowly, to lift it.';
  if(L.walled)return at+': solid.';
  if(p.zd-p.zk>.05)return at+': loose. Nothing pushes back.';
  if(p.cam>.4)return at+': stiff, and the wrench is being pushed back.';
  return at+(L.stiff>1.6*(.35+.12*(p.zk+p.s))+.1?': stiff.':': springy.');
}
let shown='';
function words(){const t=say?feeling():'';if(t!==shown){shown=t;$('#words').textContent=t}}
function event(e){
  snd.ev(e.k,e.v,e.k==='drop'?dropN++:e.i);
  if(e.k==='set')speak(L.T>0?`Pin ${e.i+1} clicked. The wrench gave a little.`:'');
  if(e.k==='drop'&&dropN===1)speak('Pins falling back.',1200);
  if(e.k==='false')speak('It turned! And stopped. That isn’t open.',2600);
  if(e.k==='open')opened();
}
let dropN=0;
function opened(){
  mode='open';grab=null;L.yt=YMIN;if(idx>=0&&grade===1){done[idx]=1;store.set('open',done)}
  for(let i=0;i<20;i++)keep(true);
  tag(true);tin();$('#look').hidden=false;$('#next').hidden=!(idx>=0&&idx<TIN.length-1);$('#words').textContent=shown='Open.';press.disabled=true;
}
// ---- remembering the attempt, 30 times a second
const snap=()=>({t:L.t,x:L.x,y:L.y,yt:L.yt,T:L.T,u:L.u,near:L.near(),zk:L.pins.map(p=>p.zk),zd:L.pins.map(p=>p.zd),N:L.pins.map(p=>p.N),set:L.pins.map(p=>p.set)});
function keep(force){if(force||L.t>=rec.next){rec.next=L.t+1/30;rec.f.push(snap());if(rec.f.length>24000){rec.f=rec.f.filter((f,i)=>i%2);}}}
// ---- looking inside
function look(){
  mode='replay';glassWant=1;openAmt=0;$('#look').hidden=true;$('#glass').hidden=true;$('#words').textContent=shown='';
  $('#inside').hidden=false;const t0=(rec.f.find(f=>f.T>0||f.x>-1)||rec.f[0]).t;
  play={t0,t1:rec.f[rec.f.length-1].t,t:t0,on:true,slow:false,i:0,ev:rec.ev.filter(e=>e.k!=='tap'&&e.k!=='wall')};
  $('#play').textContent='Pause';$('#fast').setAttribute('aria-pressed',false);tell();lanes();show();
}
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function tell(){
  const f=rec.f,n=spec.cuts.length,time=Array(n).fill(0),ev=rec.ev;let last=null;
  for(let i=1;i<f.length;i++)if(f[i].near>=0&&f[i].yt>0)time[f[i].near]+=f[i].t-f[i-1].t;
  const lastDrop=ev.reduce((a,e,i)=>e.k==='drop'?i:a,-1),order=[];ev.slice(lastDrop+1).filter(e=>e.k==='set').forEach(e=>{const k=order.indexOf(e.i);if(k>=0)order.splice(k,1);order.push(e.i)});
  const s=[],m=Math.round((play.t1-play.t0)),mm=m>=60?`${Math.floor(m/60)} min ${m%60} s`:`${m} seconds`;
  s.push(`It took you ${mm}.`);
  const bind=L.order();s.push(`This lock binds in the order ${list(bind.map(i=>i+1))}, because that’s how far out of line its holes are.`);
  if(order.length===n&&grade>0){s.push(order.join()===bind.join()?'You set them in exactly that order.':`On the way out you set them ${list(order.map(i=>i+1))}.`)}
  const hard=time.indexOf(Math.max(...time)),tot=time.reduce((a,b)=>a+b,0),pl=bind.indexOf(hard);
  if(tot>1&&n>2)s.push(`You spent longest lifting pin ${hard+1}, ${Math.round(time[hard]/tot*100)}% of the time, and ${pl===0?'it was the first that would go':pl===n-1?'nothing could have set it until every other pin was up':`it was number ${pl+1} in line`}.`);
  const ov=ev.filter(e=>e.k==='over').length,dr=ev.filter(e=>e.k==='drop').length;
  if(ov)s.push(ov===1?'Once a pin went too far and jammed.':`${ov} times a pin went too far and jammed.`);
  if(dr)s.push(`${dr} pin${dr===1?'':'s'} fell back down along the way.`);
  const w=spec.spool.map((v,i)=>v?i+1:0).filter(Boolean);if(w.length)s.push(`Pin${w.length>1?'s':''} ${list(w)} ${w.length>1?'have waists':'has a waist'}.`);
  $('#told').textContent=s.join(' ');
}
const lc=$('#lanes'),lx=lc.getContext('2d');let laneImg=null;
function lanes(){
  const n=spec.cuts.length,W=lc.parentElement.clientWidth-(innerWidth<861?28:40),rowH=innerWidth<861?34:42,H=(n+1)*rowH+6,d=Math.min(3,devicePixelRatio||1);
  lc.style.height=H+'px';lc.width=W*d;lc.height=H*d;lx.setTransform(d,0,0,d,0,0);
  const cs=getComputedStyle(document.body),ink=cs.color,acc=getComputedStyle(document.querySelector('.back+h1')).color,X=t=>58+(W-62)*(t-play.t0)/Math.max(.1,play.t1-play.t0);
  const f=rec.f,st=Math.max(1,Math.floor(f.length/(W*2)));lx.font='700 14px "Hanken Grotesk",sans-serif';lx.textBaseline='middle';
  for(let i=0;i<=n;i++){
    const y=i*rowH+3,mid=y+rowH*.36,S=rowH/9;lx.globalAlpha=.07;lx.fillStyle=ink;lx.fillRect(58,y,W-62,rowH-4);lx.globalAlpha=1;lx.fillStyle=ink;lx.fillText(i<n?'Pin '+(i+1):'Wrench',0,y+rowH/2-2);
    if(i===n){lx.fillStyle=ink;lx.globalAlpha=.5;lx.beginPath();lx.moveTo(X(play.t0),y+rowH-4);for(let k=0;k<f.length;k+=st)if(f[k].t>=play.t0)lx.lineTo(X(f[k].t),y+rowH-4-f[k].T/9.75*(rowH-8));lx.lineTo(X(play.t1),y+rowH-4);lx.fill();lx.globalAlpha=1;continue}
    lx.fillStyle='#3aa88f';lx.globalAlpha=.5;let from=null;
    for(let k=0;k<f.length;k++){if(f[k].set[i]&&from==null)from=f[k].t;if(from!=null&&(!f[k].set[i]||k===f.length-1)){lx.fillRect(X(Math.max(from,play.t0)),y,Math.max(1,X(f[k].t)-X(Math.max(from,play.t0))),rowH-4);from=null}}
    lx.globalAlpha=.55;lx.strokeStyle=ink;lx.lineWidth=1;lx.beginPath();lx.moveTo(58,mid);lx.lineTo(W-4,mid);lx.stroke();lx.globalAlpha=1;
    lx.lineWidth=1.8;lx.beginPath();for(let k=0;k<f.length;k+=st)if(f[k].t>=play.t0)lx.lineTo(X(f[k].t),mid-f[k].zk[i]*S);lx.stroke();
    lx.fillStyle='#e0523a';for(const e of rec.ev)if(e.k==='over'&&e.i===i){lx.beginPath();lx.arc(X(e.t),mid,4,0,7);lx.fill()}
  }
  laneImg=lx.getImageData(0,0,lc.width,lc.height);lc._X=X;lc._W=W;lc._H=H;lc._ink=ink;
}
function seekTo(t){play.t=Math.max(play.t0,Math.min(play.t1,t));play.i=play.ev.findIndex(e=>e.t>play.t);if(play.i<0)play.i=play.ev.length}
lc.addEventListener('click',e=>{if(!play)return;const x=e.clientX-lc.getBoundingClientRect().left;seekTo(play.t0+(x-58)/(lc._W-62)*(play.t1-play.t0))});
$('#seek').addEventListener('input',e=>{seekTo(play.t0+e.target.value/1000*(play.t1-play.t0));play.on=false;$('#play').textContent='Play'});
$('#play').addEventListener('click',()=>{if(play.t>=play.t1)seekTo(play.t0);play.on=!play.on;$('#play').textContent=play.on?'Pause':'Play'});
$('#jump').addEventListener('click',()=>{const e=play.ev.find(e=>(e.k==='set'||e.k==='open')&&e.t-.5>play.t+.02);seekTo(e?e.t-.5:play.t0);play.on=true;$('#play').textContent='Pause'});
$('#fast').addEventListener('click',e=>{play.slow=!play.slow;e.currentTarget.setAttribute('aria-pressed',play.slow)});
function frameAt(t){const f=rec.f;let a=0,b=f.length-1;while(b-a>1){const m=a+b>>1;f[m].t<=t?a=m:b=m}const A=f[a],B=f[b],q=B.t>A.t?Math.max(0,Math.min(1,(t-A.t)/(B.t-A.t))):1,mix=(p,r)=>p+(r-p)*q;
  return{...A,x:mix(A.x,B.x),y:mix(A.y,B.y),yt:mix(A.yt,B.yt),u:mix(A.u,B.u),T:mix(A.T,B.T),zk:A.zk.map((v,i)=>mix(v,B.zk[i])),zd:A.zd.map((v,i)=>mix(v,B.zd[i]))}}
// ---- buttons
const toggle=(id,fn)=>$(id).addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);fn(v)});
toggle('#glass',v=>glassWant=v?1:0);toggle('#say',v=>say=v);toggle('#snd',v=>{snd.start();snd.on=v});
$('#look').addEventListener('click',look);$('#next').addEventListener('click',()=>{load(idx+1);show()});
$('#rand').addEventListener('click',()=>{const s=1+Math.floor(Math.random()*9999);history.replaceState(null,'','#lock-'+s);load(-1,s);show()});
$('#share').addEventListener('click',async()=>{const u=location.href.split('#')[0]+'#lock-'+rnd;try{await navigator.clipboard.writeText(u);$('#randv').textContent='Copied. It opens the same lock.'}catch(e){$('#randv').textContent=u}});
$('#grades').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;grade=+b.dataset.g;for(const x of $('#grades').children)x.setAttribute('aria-pressed',x===b);reset();glassWant=+($('#glass').getAttribute('aria-pressed')==='true');tag(false);show()});
$('#tbl tbody').innerHTML=(window.BINDS_TABLE||[]).map(r=>`<tr><td style="text-align:left">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
// ---- the clock
let was=0;
function tick(now){
  const dt=Math.min(.05,(now-was)/1000||0);was=now;requestAnimationFrame(tick);
  if(mode==='pick'){
    if(keys.arrowup)L.yt=Math.min(8,Math.max(-.1,L.yt)+dt*2.6);else if(!grab)L.yt=Math.max(YMIN,L.yt-dt*30);
    if(keys.arrowdown)L.yt=Math.max(YMIN,L.yt-dt*8);
    dropN=0;let left=dt;while(left>0&&mode==='pick'){const s=Math.min(left,.008);L.run(s);left-=s;keep();if(L.events.length){const ev=L.events;L.events=[];for(const e of ev){rec.ev.push(e);event(e)}}}
    const st=L.stiff;snd.feel(L.scrape,L.lifting&&st<.8,st,L.lifting);
    shake=L.lifting&&st>.8?(Math.random()-.5)*Math.min(3,st):0;words();
  }else{snd.feel(0,0,0,false);shake=0}
  if(mode==='open')openAmt=Math.min(1,openAmt+dt*4);
  let f=mode==='replay'?null:snap();
  if(mode==='replay'){
    if(play.on){play.t+=dt*(play.slow?.25:1);while(play.i<play.ev.length&&play.ev[play.i].t<=play.t){const e=play.ev[play.i++];snd.ev(e.k,e.v,0)}
      if(play.t>=play.t1){play.t=play.t1;play.on=false;$('#play').textContent='Play again'}}
    f=frameAt(play.t);openAmt=play.t>=play.t1-.02?Math.min(1,openAmt+dt*4):0;
    if(document.activeElement!==$('#seek')||play.on)$('#seek').value=1000*(play.t-play.t0)/Math.max(.1,play.t1-play.t0);
    if(laneImg&&lc._X){lx.setTransform(1,0,0,1,0,0);lx.putImageData(laneImg,0,0);const d=lc.width/lc._W;lx.setTransform(d,0,0,d,0,0);lx.fillStyle=lc._ink;lx.fillRect(lc._X(play.t)-1,0,2,lc._H)}
  }
  glass+=(glassWant-glass)*Math.min(1,dt*5);if(Math.abs(glassWant-glass)<.005)glass=glassWant;
  LockView.draw(c,lay,f,spec,{skin:cur.skin,stamp:cur.stamp,glass,open:openAmt,near:f.near,shake});
}
let rw=0;addEventListener('resize',()=>{size();if(play&&innerWidth!==rw){rw=innerWidth;lanes()}});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>play&&lanes());
function fromHash(){const m=/^#lock-(\d{1,7})$/.exec(location.hash);if(m){load(-1,+m[1]);return true}}
addEventListener('hashchange',fromHash);
if(!fromHash()){const f=TIN.findIndex((t,i)=>!done[i]);load(f<0?0:f)}
requestAnimationFrame(tick);
window.BINDS={get L(){return L},get mode(){return mode},TIN,get play(){return play},get rec(){return rec}};
})();
