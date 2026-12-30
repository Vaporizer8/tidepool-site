/* The computer on the page: camera, dials, tape and the drawers you can fill. */
(function(){
'use strict';
const {computer,OPS,assemble}=Marbles,{View,Roller,INK}=MarbleView,S=MarbleSound,PROGS=MarblePrograms,$=q=>document.querySelector(q);
const c=computer(),b=c.board,L=c.L;let src=assemble(PROGS[1].rows.map(r=>r[0])),prog=PROGS[1];
let marbles=0,orders=0,cells=0,mode='run',ended=false,tune=0,out=[],text='',cur=-1;
const HELP=['Stop. The marble falls into the cup.','Jump: go on from the drawer in the address.','Jump on spill: the same, but only if the last sum went over 255 or below 0.','Store: write the sum into that drawer.','Load: fetch the number from that drawer into the sum.','Add the number in that drawer to the sum.','Take the number in that drawer away from the sum.','Play the sum on the bells and punch it into the tape.'];
$('#orders').innerHTML=OPS.map((o,i)=>`<tr><th>${i} ${o}</th><td>${HELP[i]}</td></tr>`).join('');
const takes=k=>k>0&&k<7,name=w=>{const k=w>>4&7;return takes(k)?`${OPS[k]} ${w&15}`:w===0||k===7?OPS[k]:String(w)};
// a drawer that was filled in as a number is shown as one
const shown=(w,n)=>/^\d+$/.test(prog.rows[w][0])?String(n):name(n);
const order=w=>{const k=w>>4&7;return takes(k)?`${OPS[k]} ${w&15}`:OPS[k]};

/* ---- lettering on the board ---- */
function lettering(x,v){
  const s=(t,px,py,z,col=INK.mute,al)=>v.say(x,t,px,py,z,col,al,600,INK.bg);
  s('the four beats',77.4,.2,1.3);s('the place,',45.2,7,1.35);s('copied',45.2,8.6,1.35);s('counted',45.2,18.6,1.35);s('one on',45.2,20.2,1.35);
  s('jump:',87,14,1.35);s('address',87,15.6,1.35);s('to place',87,17.2,1.35);s('what is the order?',106,2.4,1.35);
  s('stop',78.9,9.8,1.2,INK.mute,'center');s('store',62,10.1,1.2);
  s('which drawer?',50.2,29,1.2);
  const up=(t,px,py)=>{x.save();x.translate(px,py);x.rotate(-Math.PI/2);v.say(x,t,0,0,1.5,INK.text,'left',600,INK.bg);x.restore()};
  up('unpack the order',98.6,34);up('load',105.9,34);up('add',109.9,34);up('take away',115.9,34);up('play',121.9,34);
}
function backdrop(x,v){
  for(let w=0;w<16;w++){x.fillStyle=w%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.13)';x.fillRect(1+6*w,34.6,6,31.4)}
  x.fillStyle='rgba(0,0,0,.2)';x.fillRect(2,3,36,21);
}
function under(x,v){
  // drawers glow where they hold a 1, so the memory can be read from far away
  for(let w=0;w<16;w++)for(let i=0;i<8;i++)if(b.s[L.mem[w][i]]){x.fillStyle='rgba(246,231,180,.2)';x.fillRect(1.15+6*w,37.05+3*i,5.7,2.8)}
  const s=(t,px,py,z,col,al)=>v.say(x,t,px,py,z,col,al);
  s('sum',4,5.2,1.8,INK.mute);s(c.acc,36,9.6,9.5,INK.acc,'right');
  s('next drawer',4,16,1.8,INK.mute);s(c.pc,36,16,3.4,INK.pc,'right');
  s('order',4,20.8,1.8,INK.mute);s(c.beat>=2||ended?order(c.op<<4|c.mar):'…',36,20.8,3.4,INK.op,'right');
  for(let w=0;w<16;w++){const n=c.word(w),px=4+6*w,here=c.pc===w;
    if(here){x.strokeStyle=INK.pc;x.lineWidth=.25;x.strokeRect(1.2+6*w,63.2,5.6,2.9)}
    s(w,px,64,1.15,here?INK.pc:INK.mute,'center');s(shown(w,n),px,65.35,shown(w,n).length>5?1.3:1.5,INK.mem,'center')}
}
const v=new View($('#machine'),b,{hoppers:[c.hopper],pad:[.5,1.8,.5,3],pan:true,lettering,backdrop,under,
  onFollow:f=>$('#follow').setAttribute('aria-pressed',f),
  onTap(x,y){
    let g=-1,best=9;const R=Math.max(0,Math.min(2,Math.round(14/v.c)));
    for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=b.w||Y>=b.h)continue;const q=b.g[Y*b.w+X];if(q>=0&&i*i+j*j<best){best=i*i+j*j;g=q}}
    v.pick=v.pick===g?-1:g;tell();v.ask()}});
b.links.forEach((l,g)=>{const h=l.bit;l.what=l.kind==='mem'?`Drawer ${l.word}, the switch worth ${1<<h}`:l.kind==='acc'?`The sum, the switch worth ${1<<h}`:l.kind==='bus'?`The messenger rod worth ${1<<h}, which carries numbers out of the drawers`:
  l.kind==='pc'?`The place, the switch worth ${1<<h}`:l.kind==='mar'?`The address, the switch worth ${1<<h}`:l.kind==='op'?`The order, the switch worth ${1<<h}`:g===L.c?'The spill switch: 1 if the last sum went over 255 or below 0':g===L.rw?'Read or write: which lane of the drawer the marble takes':'One of the three switches that send marbles 1, 2, 3 and 4 down different roads'});

/* ---- telling what this marble is for ---- */
function story(){
  const p=c.pc,a=c.mar,w=c.bus;
  switch(c.beat){
    case 0:return `<b>Marble 1 fetches.</b> The place says ${p}. The marble copies that to the address, counts the place on to ${p+1&15}, and rolls through drawer ${p}, putting what it finds on the blue rods.`;
    case 1:return `<b>Marble 2 unpacks.</b> The blue rods say ${w&127}, which is ${order(w)}. The marble sets the purple switches to the order and the pink ones to the address.`;
    case 2:return `<b>Marble 3 looks.</b> It doesn’t know yet what the order is. It just reads drawer ${a} onto the blue rods, in case somebody needs it.`;
    default:{const k=c.op,s=c.acc;const act=[`The order is to stop, so this marble rolls into the cup.`,`The order is to jump, so it copies ${a} from the address to the place.`,
      c.carry?`The last sum spilled over, so it jumps: ${a} goes from the address to the place.`:`Jump only if the last sum spilled over. It didn’t, so the marble goes straight down and nothing happens.`,
      `It takes the other lane through drawer ${a} and writes the sum there, ${s}.`,`It copies the blue rods, ${w}, to the sum.`,`It adds the blue rods to the sum: ${s} + ${w} = ${s+w}${s+w>255?`, which is 256 too many to hold. ${s+w-256} stays, and the spill switch goes to 1`:''}.`,
      `It takes the blue rods away from the sum: ${s} − ${w} = ${s-w}${s<w?`. Below zero, so it wraps round to ${s-w+256} and the spill switch goes to 1`:''}.`,`It rings a bell for every 1 in the sum, ${s}, and winds the tape on.`][k];return `<b>Marble 4 acts.</b> ${act}`}
  }
}
function tell(){
  const e=$('#tell');
  if(v.pick>=0){const l=b.links[v.pick],n=v.parts[v.pick].length;e.innerHTML=`<b>${l.what}.</b> It says ${b.s[v.pick]}${n>1?` and moves ${n} parts, all on one rod`:''}. <button id="flip">Flip it by hand</button>`;
    $('#flip').onclick=()=>{b.s[v.pick]^=1;v.flash.set(v.pick,performance.now());if(l.kind==='mem')src[l.word]^=1<<l.bit,edited();S.click(1);tell();v.ask()};return}
  e.innerHTML=ended?`<b>The marble is in the cup.</b> Nothing trips the lever, so that’s the end of the program. “Start over” puts every switch back.`:text||'Press Run, or send one marble at a time. Drag to move the board once you’re closer in, and tap any switch to ask what it is.';
}
const swatch=k=>`<span class="dot" style="background:${INK[k]}"></span>`;
function dials(){
  const km=cells*.025,d=[[swatch('pc')+'next drawer',c.pc],[swatch('bus')+'blue rods',c.bus],[swatch('acc')+'sum',c.acc],['spill',c.carry],['orders done',orders.toLocaleString('en')],['marbles',marbles.toLocaleString('en')],['rolled',km<1000?Math.round(km)+' m':(km/1000).toFixed(1)+' km']];
  $('#dials').innerHTML=d.map(([k,n])=>`<div><dt>${k}</dt><dd>${n}</dd></div>`).join('');
  const now=c.beat===0&&!r.m?c.pc:cur;document.querySelectorAll('.row').forEach((e,i)=>e.classList.toggle('now',i===now&&!ended));
}
function tape(){
  const t=$('#tape');if(!out.length){t.innerHTML='<p>The paper tape. Every OUT punches a number here, one hole for each 1.</p>';return}
  const n=out.length,from=Math.max(0,n-400);t.innerHTML=out.slice(from).map(q=>`<div>${[7,6,5,4,3,2,1,0].map(i=>`<i class="${q>>i&1?'on':''}"></i>`).join('')}${q}</div>`).join('');t.scrollLeft=1e6}

/* ---- running ---- */
const speed=()=>2.5*Math.pow(120000,$('#speed').value/100);
let stale=0,tapeN=0;
const r=new Roller(v,{hopper(){text=story();if(c.beat===0)cur=c.pc;if(speed()<900)tell();return c.hopper},speed,
  log(e,g){cells;if(e==='flip'){if(speed()<400)S.click(b.s[g])}else if(e==='bell'){tune|=1<<g;if(speed()<3000)S.bell(g)}else if(e==='feed'){out.push(tune);tune=0;if(speed()>=3000)[0,1,2,3,4,5,6,7].forEach(i=>out[out.length-1]>>i&1&&S.bell(i))}},
  done(res){marbles++;const last=c.beat===0;if(last)orders++;
    if(!res.out){ended=true;mode='';finish();return false}
    if(mode==='marble'||mode==='order'&&last){mode='';finish();return false}
    return true},
  tick(){const n=performance.now();if(n-stale>90){stale=n;dials();if(speed()>=900)tell();if(out.length!==tapeN){tapeN=out.length;tape()}}}});
const act=b.act.bind(b);b.act=(i,d,l)=>{cells++;return act(i,d,l)};
function finish(){label();text=ended?'':story();setTimeout(()=>{dials();tell();tape();tapeN=out.length;v.ask()})}
function label(){$('#run').textContent=r.on&&mode==='run'?'Pause':'Run'}
function start(m){if(ended)reset();mode=m;v.pick=-1;if(r.on)return label();r.go();r.on=true;label();tell()}
function reset(){r.pause();r.clear();c.load(src);marbles=orders=cells=tune=0;out=[];tapeN=0;ended=false;text='';cur=0;v.pick=-1;v.quick=false;tape();tell();dials();label();v.ask()}
$('#run').onclick=()=>{if(r.on&&mode==='run'){r.pause();label();dials();tell()}else start('run')};
$('#one').onclick=()=>start('marble');$('#order').onclick=()=>start('order');$('#again').onclick=reset;
const near=()=>{if(+$('#speed').value>27)$('#speed').value=14};
$('#follow').onclick=()=>{const f=!v.follow;v.setFollow(f);if(f){near();if(!v.marble)v.marble=[c.hopper+.5,.1];v.ask();if(!r.on&&!ended)start('run')}};
$('#speed').oninput=()=>{if(+$('#speed').value>34&&v.follow){v.setFollow(false);v.fit()}};
$('#fit').onclick=()=>{v.setFollow(false);v.fit()};$('#in').onclick=()=>{v.setFollow(false);v.zoom(1.6)};$('#out').onclick=()=>{v.setFollow(false);v.zoom(1/1.6)};
$('#machine').addEventListener('keydown',e=>{const k={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];
  if(k&&!v.whole){e.preventDefault();v.setFollow(false);v.ox+=k[0];v.oy+=k[1];v.clamp();v.stale=true;v.ask()}else if(e.key==='+'||e.key==='=')$('#in').click();else if(e.key==='-')$('#out').click()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&r.on){r.pause();label()}});

/* ---- the drawers ---- */
$('#programs').append(...PROGS.map(p=>{const e=document.createElement('button');e.textContent=p.name;e.onclick=()=>{prog=p;src=assemble(p.rows.map(r=>r[0]));rows();reset()};e.dataset.id=p.id;return e}));
function edited(){ // someone changed a drawer: keep what they made
  if(prog&&prog.id!=='own'){prog={id:'own',name:'Yours',say:'Your own program. “Start over” begins again from what’s written here.',rows:prog.rows.map(r=>[...r])}}rows()}
function rows(){
  document.querySelectorAll('#programs button').forEach(e=>e.setAttribute('aria-pressed',e.dataset.id===prog.id));
  $('#about').textContent=prog.say+(prog.note?' '+prog.note:'');$('#linked').textContent='';
  const box=$('#prog');box.innerHTML='';
  // read down the first column, then the second
  const wideRows=[...Array(16).keys()];
  wideRows.forEach(w=>{const n=src[w],k=n>>4&7,isNum=!(takes(k)||n===112)||prog.rows[w][0]!==''&&/^\d+$/.test(prog.rows[w][0]);
    const d=document.createElement('div');d.className='row';
    d.innerHTML=`<span>${w}</span><select aria-label="Drawer ${w}, kind"><option value="n">number</option>${OPS.map((o,i)=>`<option value="${i}">${o}</option>`).join('')}</select><input type="number" inputmode="numeric" min="0" aria-label="Drawer ${w}, value"><small></small>`;
    const [,sel,inp,note]=d.children;note.textContent=prog.rows[w][1];
    sel.value=isNum&&!(n===0&&prog.rows[w][0]==='HLT')?'n':k;inp.value=sel.value==='n'?n:n&15;
    const fix=()=>{const num=sel.value==='n';inp.max=num?255:15;inp.style.visibility=num||takes(+sel.value)?'':'hidden'};fix();
    const put=()=>{const num=sel.value==='n';let q=Math.max(0,Math.min(num?255:15,Math.round(+inp.value)||0));inp.value=q;src[w]=num?q:+sel.value<<4|(takes(+sel.value)?q:0);fix();
      if(prog.id!=='own'){prog={id:'own',name:'Yours',say:'Your own program. “Start over” begins again from what’s written here.',rows:prog.rows.map(r=>[...r])};
        document.querySelectorAll('#programs button').forEach(e=>e.setAttribute('aria-pressed',false));$('#about').textContent=prog.say}
      note.textContent='';prog.rows[w]=[num?String(q):OPS[+sel.value],''];reset()};
    sel.onchange=()=>{if(sel.value!=='n'&&+inp.value>15)inp.value=0;put()};inp.onchange=put;box.append(d)});
}
const hex=()=>[...src].map(n=>n.toString(16).padStart(2,'0')).join('');
$('#link').onclick=()=>{const u=location.href.split('#')[0]+'#p='+hex();MarbleLink(u,$('#linked'))};
self.MarbleLink=async(u,e)=>{try{await navigator.clipboard.writeText(u);e.textContent='Copied.'}catch(_){e.textContent=u;e.style.overflowWrap='anywhere'}};
const h=/#p=([0-9a-f]{32})$/i.exec(location.hash);
if(h){src=Uint8Array.from(h[1].match(/../g),q=>parseInt(q,16));prog={id:'own',name:'Yours',say:'Somebody sent you this program. Press Run and see what it does.',rows:Array.from({length:16},()=>['',''])}}
rows();reset();
if(h)requestAnimationFrame(()=>$('#computer').scrollIntoView());
self.MarbleMachine={c,v,r,start,reset};
})();
