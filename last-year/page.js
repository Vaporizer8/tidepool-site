{
const $=i=>document.getElementById(i),C=Cal,{T,E,N,days,route,newYear,best}=Trip;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cls=(y,mid)=>y>mid+1?'era':y>mid?'next':y<mid?'back1':'this';
const yr=(y,mid)=>`<span class="y ${cls(y,mid)}">${y}</span>`;

/* ---- 1245 ---- */
const D0=C.jdn(1244,12,25),LAST=364,M=COAST;
const at=k=>[(T[k][1]-M.L0)*M.k*M.s,(M.B1-T[k][2])*M.s];
const Y=(k,j)=>C.year(j,T[k][3]);
let day,here=null,log=[],pace=30,went=[],run=0,done=new Set(),bestN=0;
{
 let s=`<path class="land" d="${M.d}"/>`;
 for(const[a,b]of E){const p=at(a),q=at(b);s+=`<path class="road" d="M${p}L${q}"/>`}
 s+='<path class="went" id="went" d=""/>';
 for(const k in T){const[x,y]=at(k),side=T[k][4];
  const [dx,dy,an]={r:[11,2,'start'],l:[-11,2,'end'],t:[0,-27,'middle'],b:[0,27,'middle']}[side];
  s+=`<g class="town" id="m-${k}" data-k="${k}" tabindex="0" role="button" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="27" fill="transparent"/><circle class="dot" r="5.5"/><text class="yr" x="${dx}" y="${dy+3}" text-anchor="${an}"></text><text class="n" x="${dx}" y="${dy+17}" text-anchor="${an}">${T[k][0]}</text></g>`}
 s+='<g id="me" style="display:none"><circle r="8.5"/></g>';
 $('map').setAttribute('viewBox',`0 0 ${M.W} ${M.H}`);$('map').innerHTML=s;
}
const TODAY=()=>C.date(D0+day);
const midYear=1245;
const shown={};
function paint(){
 for(const k in T){const y=Y(k,D0+day),g=$('m-'+k);
  if(shown[k]!==y){g.querySelector('.yr').textContent=y;g.setAttribute('class','town '+cls(y,midYear)+(shown[k]&&!calm?' flip':''));shown[k]=y}
  g.setAttribute('aria-label',`${T[k][0]}, ${y}`)}
 $('day').value=day;
 const d=TODAY();$('date').innerHTML=`${C.weekday(D0+day)} ${C.say(D0+day)}<small>${d.y} as we would count it now</small>`;
 $('day').setAttribute('aria-valuetext',C.say(D0+day));
}
function place(x,y){$('me').style.display='';$('me').setAttribute('transform',`translate(${x} ${y})`);
 const b=$('scroll');if(b.scrollWidth>b.clientWidth)b.scrollLeft=x/M.W*b.scrollWidth-b.clientWidth/2}
function drawWent(extra){$('went').setAttribute('d',went.length?'M'+went.map(at).concat(extra?[extra]:[]).map(p=>p.map(v=>v.toFixed(1))).join('L'):'')}
const write=()=>{const j=D0+day,y=Y(here,j),ny=newYear(here,j),l=log.at(-1);
 if(l&&l.k===here&&l.y===y&&!ny)return;
 log.push({k:here,j,y,ny});tasks();list()};
function list(){
 $('log').innerHTML=log.length?log.map((e,i)=>{const p=log[i-1],n=p&&p.k!==e.k&&p.y!==e.y&&p.y<1280&&e.y<1280?e.y-p.y:0;
  const w=e.ny?'the year begins today':n?(Math.abs(n)>1?'two years':'a year')+(n<0?' back':' on'):'';
  return `<li><span>${T[e.k][0]}, ${C.say(e.j)} ${yr(e.y,midYear)}</span><small>${w}</small></li>`}).join('')
  :'<li class="nil">You haven’t set out yet. Every town you reach will date your letter home its own way.</li>';
 $('log').scrollTop=1e6}
function tasks(){
 for(let i=1;i<log.length;i++){const a=log[i-1],b=log[i];if(a.k!==b.k&&b.y===a.y-1)done.add('t1');if(a.y===1244&&b.y===1246)done.add('t2')}
 const n=log.filter(e=>e.ny).length;bestN=Math.max(bestN,n);const top=best(D0,D0+LAST,pace).n;
 if(bestN>=top)done.add('t3');
 for(const t of['t1','t2','t3'])$(t).className=done.has(t)?'ok':'';
 $('t3n').innerHTML=bestN>=top?`You managed ${bestN}, and nobody can do better.`:log.length?`This trip: ${n}. The most possible is ${top}.`:`The most possible is ${top}.`}
function tell(k,more){$('about').innerHTML=(k?`<b>${T[k][0]}.</b> ${T[k][5]} `:'')+(more||'')}
function reset(d){run++;busy(false);here=null;log=[];went=[];if(d!=null)day=d;$('me').style.display='none';drawWent();list();tasks();paint();buttons()}
function busy(b){for(const q of['wait','week','day','poole','show'])$(q).disabled=b;document.querySelectorAll('#paces button').forEach(x=>x.disabled=b);if(!b)buttons()}
function buttons(){$('wait').disabled=$('week').disabled=!here||day>=LAST;$('again').disabled=!here}
function begin(k){here=k;went=[k];place(...at(k));drawWent();write();tell(k);buttons()}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function stay(n,ms){const me=run;for(let i=0;i<n&&day<LAST;i++){day++;paint();write();if(ms&&!calm){await nap(ms);if(run!==me)return false}}return true}
async function go(k){const me=run,w=route(here,k,pace);
 let need=0;for(let i=1;i<w.length;i++)need+=days(w[i-1],w[i],pace);
 if(day+need>LAST){tell(null,`${T[k][0]} is ${need} days away, and there are only ${LAST-day} days left before Christmas. Stay put, or start over.`);return false}
 const step=calm?0:Math.min(110,2600/need);
 for(let i=1;i<w.length;i++){const a=at(w[i-1]),b=at(w[i]),n=days(w[i-1],w[i],pace);
  for(let d=1;d<=n;d++){day++;const p=[a[0]+(b[0]-a[0])*d/n,a[1]+(b[1]-a[1])*d/n];place(...p);drawWent(d<n?p:null);if(d<n)drawWent(p);paint();
   if(step){await nap(step);if(run!==me)return false}}
  here=w[i];went.push(here);drawWent();write()}
 tell(k);return true}
async function tap(k){if($('day').disabled)return;if(!here)return begin(k);if(k===here)return tell(k);
 const me=run;busy(true);$('again').disabled=false;await go(k);if(run===me)busy(false)}
$('map').addEventListener('click',e=>{const g=e.target.closest('.town');if(g)tap(g.dataset.k)});
$('map').addEventListener('keydown',e=>{const g=e.target.closest('.town');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();tap(g.dataset.k)}});
$('day').addEventListener('input',()=>{const v=+$('day').value;if(!here){day=v;paint();return}
 if(v<day){$('day').value=day;tell(null,'Once you’ve set out, the days only go forward. Start over to go back.');return}
 stay(v-day);buttons()});
$('wait').onclick=()=>{stay(1);buttons()};$('week').onclick=()=>{stay(7);buttons()};
$('again').onclick=()=>{reset();tell(null,'Pick a day, then tap a town to set out from it.')};
const setPace=p=>{pace=p;document.querySelectorAll('#paces button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.p===p));tasks()};
$('paces').onclick=e=>{const b=e.target.closest('button');if(b)setPace(+b.dataset.p)};
async function play(steps,start){reset(start-D0);const me=run;busy(true);$('again').disabled=false;
 begin(steps[0].k);busy(true);$('again').disabled=false;
 for(const s of steps.slice(1)){if(!calm)await nap(700);if(run!==me)return;
  if(s.k!==here&&!await go(s.k))return;
  if(s.j>D0+day&&!await stay(s.j-D0-day,Math.min(60,1500/(s.j-D0-day))))return}
 if(run===me)busy(false);return true}
$('poole').onclick=async()=>{setPace(75);
 if(await play([{k:'venice'},{k:'florence'},{k:'pisa',j:C.jdn(1245,3,25)},{k:'aix'},{k:'paris'}],C.jdn(1245,3,1)))
  tell(null,`Venice in 1245, Florence in 1244, Pisa in 1246, Provence in 1245, and Paris in 1244 again. ${C.easter(1245)-D0-day===1?'Easter is tomorrow.':'Easter is in '+(C.easter(1245)-D0-day)+' days.'}`)};
$('show').onclick=async()=>{const b=best(D0,D0+LAST,pace);
 if(await play(b.way.map(s=>({k:s.k,j:s.j})),b.way[0].j))tell(null,`${b.n} New Year’s Days in one year. A computer search over every town and every day finds no route with ${b.n+1}.`)};
reset(C.jdn(1245,3,10)-D0);tell(null,'Pick a day, then tap a town to set out from it.');
{const b=$('scroll');b.scrollLeft=(b.scrollWidth-b.clientWidth)*.75}

/* ---- the road, 1570 ---- */
const ROAD=[['Dordrecht','easter','Easter'],['Rotterdam','jan','1 January'],['Delft','lady','25 March'],['Leiden','jan','1 January'],['Haarlem','lady','25 March'],['Amsterdam','jan','1 January']];
const R0=C.jdn(1570,1,1);
function road(){const j=R0+ +$('rday').value,ys=ROAD.map(r=>C.year(j,r[1]));
 $('rdate').textContent=C.weekday(j)+' '+C.say(j);$('rday').setAttribute('aria-valuetext',C.say(j));
 $('road').innerHTML=ROAD.map((r,i)=>`<li class="${ys[i]===1569?'back1':'this'}"><span class="y">${ys[i]}</span><b>${r[0]}</b><span>${r[2]}</span></li>`).join('');
 let n=0;for(let i=1;i<6;i++)n+=ys[i]!==ys[i-1];
 $('rnote').textContent=n===5?'About a hundred kilometres from end to end, and the year changes at every town.':n?'Delft and Haarlem have turned over. Dordrecht is still waiting for Easter, which this year is tomorrow.':'All six agree, and they will until the first of January.'}
$('rday').oninput=road;road();

/* ---- the boat, 1665 ---- */
const B0=C.jdn(1665,12,20,true),SPAN=26,PAD=7;let bj,side,feasts,trips,blog;
{let h='';for(const[id,name,g]of[['ams','Amsterdam',true],['utr','Utrecht',false]]){let c='';
  for(let j=B0-PAD;j<=B0+SPAN+PAD;j++){const d=C.date(j,g),f=d.m===12&&d.d===25?'Christmas':d.m===1&&d.d===1?'New Year':'';
   c+=`<li${f?' class="feast"':''}>${d.d}<small>${f||C.MONTHS[d.m-1].slice(0,3)}</small></li>`}
  h+=`<div class="bank"><b>${name}</b><div class="cells" id="c-${id}"><ol>${c}</ol></div></div>`}
 $('banks').innerHTML=h}
const bdate=(j,g)=>C.say(j,g)+' '+C.date(j,g).y;
const feast=()=>{const d=C.date(bj,side),f=d.m===12&&d.d===25?'Christmas Day':d.m===1&&d.d===1?'New Year’s Day':'';if(f)feasts.add(f+(side?' in Amsterdam':' in Utrecht'));return f};
function boat(msg){
 for(const[id,g]of[['ams',true],['utr',false]]){const c=$('c-'+id);c.classList.toggle('here',g===side);c.firstChild.style.transform=`translateX(${-(bj-B0+PAD)*58-29}px)`;c.setAttribute('role','img');c.setAttribute('aria-label',bdate(bj,g)+(g===side?', you are here':''))}
 $('boat').textContent=side?'Take the boat to Utrecht':'Take the boat to Amsterdam';
 const f=feast(),l=[...feasts],ch=l.filter(x=>x[0]==='C').length,ny=l.length-ch;
 $('boat').disabled=$('sleep').disabled=bj>=B0+SPAN;
 $('bnote').innerHTML=(msg||'')+(f?` It’s <b>${f}</b> here.`:'')+(l.length?` So far: ${ch} Christmas${ch===1?'':'es'}, ${ny} New Year${ny===1?'':'s'}.`+(l.length===4?' That’s everything, and you’ve slept '+(bj-B0)+' nights.':''):'')}
$('boat').onclick=()=>{const a=bdate(bj,side);side=!side;boat(side?`You left Utrecht on ${a} and arrived in Amsterdam the same evening, on ${bdate(bj,side)}.`:`You left Amsterdam on ${a} and arrived in Utrecht the same evening, on ${bdate(bj,side)}.`)};
$('sleep').onclick=()=>{bj++;boat(`You wake up in ${side?'Amsterdam':'Utrecht'} on ${bdate(bj,side)}.`)};
const bstart=()=>{bj=B0;side=true;feasts=new Set();boat('The two rows are the same days, one above the other. You’re in Amsterdam, in 1665, and it’s nearly Christmas. See if you can have it twice.')};
$('bagain').onclick=bstart;bstart();

/* ---- today ---- */
{const n=new Date(),j=C.jdn(n.getFullYear(),n.getMonth()+1,n.getDate(),true),y0=n.getFullYear();
 const L=[['Bari, and Byzantium','sept'],['Pisa','pisa'],['Milan, Guelders, Mainz','xmas'],['Rotterdam, and now nearly everyone','jan'],['Venice','mar1'],['Florence, Delft, England','lady'],['France, Dordrecht','easter']];
 const Yn=s=>C.year(j,s,true),nx=s=>{let a=C.S[s].start(y0,true);if(a<=j)a=C.S[s].start(y0+1,true);return a};
 const ahead=L.filter(l=>Yn(l[1])>y0).length,behind=L.filter(l=>Yn(l[1])<y0).length;
 $('tline').textContent=`Today is ${C.say(j,true)} ${y0}. If the old rules still ran, on today’s calendar, ${ahead?ahead+' of these '+L.length+' would already be writing '+(y0+1):'nobody here would be writing '+(y0+1)+' yet'}${behind?', and '+behind+' would still be in '+(y0-1):''}.`;
 $('today').tBodies[0].innerHTML=L.map(l=>[l,Yn(l[1])]).sort((a,b)=>b[1]-a[1]).map(([l,y])=>{const s=nx(l[1]);return`<tr><td>${l[0]}</td><td>${yr(y,y0)}</td><td>${C.say(s,true)}${s-j===1?', tomorrow':''}</td></tr>`}).join('')}
}
