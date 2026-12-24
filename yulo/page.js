(()=>{
'use strict';
const Y=Yulo,$=id=>document.getElementById(id),T=Y.THREADS,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const PLAY='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2l14 8-14 8z"/></svg>';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

// ---------- drawing ----------
// list of words without the thread word; thread is a key of THREADS or null
function svg(list,thread,scale,extra){
 const lay=Y.layout(list),h=Y.HEIGHT+((extra&&extra.below)||0);
 return `<svg class="yl" role="img" aria-label="${esc(list.join(' ')+(thread?' '+thread:list.length>1?'?':''))}" viewBox="0 ${Y.TOP} ${lay.width} ${h}" style="width:${Math.round(lay.width*scale)}px">${Y.draw(lay,thread?T[thread].shape:null)}${extra&&extra.gloss?gloss(list,lay):''}</svg>`;
}
const gloss=(list,lay)=>lay.spans.map(([a,b],i)=>`<text class="gl" x="${(a+b)/2}" y="${Y.TOP+Y.HEIGHT+13}">${esc(i&&Y.PRON[list[i]]&&!Y.VERBS[list[i-1]]?Y.PRON[list[i]][2]:(Y.meaning(list[i])||'').split(',')[0].replace(/^to /,''))}</text>`).join('');
const swatch=k=>`<svg viewBox="0 -10 120 20" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${Y.draw({cells:[],width:120},T[k].shape)}</svg>`;
const threadButton=k=>`<button class="b tb" data-t="${k}" aria-pressed="false">${swatch(k)}<b>${T[k].means}</b><span>${T[k].name}, said <i>${k}</i></span></button>`;
const press=(box,k)=>box.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===k));

// ---------- voice ----------
let ctx=null,now=null,raf=0;
function speak(list,thread,box){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 ctx=ctx||new AC();ctx.resume();
 if(now)now.stop();cancelAnimationFrame(raf);
 document.querySelectorAll('.syl.on').forEach(e=>e.classList.remove('on'));
 const syl=[];
 [...list,...(thread?[thread]:[])].forEach((w,i)=>Y.syllables(w).forEach(s=>syl.push({c:s[0],v:s[1],word:i})));
 if(!syl.length)return;
 const run=now=YuloVoice.say(ctx,ctx.destination,syl,{question:!thread&&list.length>1});
 if(!box)return;
 // light each bead as it's said; the knot has no bead, so skip its syllable
 const beads=[...box.querySelectorAll('.syl')],map=[];let b=0;
 syl.forEach(s=>map.push(list[s.word]===undefined||(list[s.word]==='wo'&&list.length>1)?null:beads[b++]));
 const tick=()=>{
  const t=ctx.currentTime-run.t0;let k=-1;while(k+1<run.starts.length&&run.starts[k+1]<=t)k++;
  if(t>run.length)k=-1;
  beads.forEach(e=>e.classList.toggle('on',k>=0&&map[k]===e));
  if(t<=run.length&&now===run)raf=requestAnimationFrame(tick);else beads.forEach(e=>e.classList.remove('on'));
 };
 tick();
}
const sayButton=(el,fn,label)=>{el.innerHTML=PLAY+(label||'Say it');el.onclick=fn};

// ---------- hero ----------
{
 const list=['malo','tuli','na'],lay=Y.layout(list),box=$('heroLine');
 box.innerHTML=`<svg class="yl" role="img" viewBox="0 ${Y.TOP} ${lay.width} ${Y.HEIGHT}"></svg>`;
 const s=box.firstChild,cur={...T.ta.shape};let key='ta',anim=0,auto=0;
 const say={ta:['My sister is coming home.','I can see her from here.'],he:['My sister is coming home.','Somebody told me.'],ku:['My sister is coming home.','Her tracks are in the snow.'],yo:['My sister is coming home.','I hope.']};
 const go=k=>{
  key=k;press($('heroThreads'),k);
  $('heroEn').innerHTML=say[k][0]+'<i>'+say[k][1]+'</i>';
  s.setAttribute('aria-label',list.join(' ')+' '+k);
  const from={...cur},to=T[k].shape,t0=performance.now();cancelAnimationFrame(anim);
  const step=t=>{
   const p=still?1:Math.max(0,Math.min(1,(t-t0)/650)),e=p*p*(3-2*p);
   for(const q in to)cur[q]=from[q]+(to[q]-from[q])*e;
   s.innerHTML=Y.draw(lay,cur);if(p<1)anim=requestAnimationFrame(step);
  };step(t0);
  if(still)step(t0+1);
 };
 $('heroThreads').innerHTML=Object.keys(T).map(threadButton).join('');
 $('heroThreads').onclick=e=>{const b=e.target.closest('[data-t]');if(b){clearInterval(auto);go(b.dataset.t)}};
 go('ta');
 if(!still)auto=setInterval(()=>{if(!document.hidden&&scrollY<innerHeight)go(Object.keys(T)[(Object.keys(T).indexOf(key)+1)%4])},3600);
 sayButton($('heroSay'),()=>{clearInterval(auto);go(key);cancelAnimationFrame(anim);Object.assign(cur,T[key].shape);s.innerHTML=Y.draw(lay,cur);speak(list,key,box)});
}

// ---------- letters ----------
{
 let c='t',v='i';
 const ways=[['stop','shut'],['nose','through the nose'],['hiss','leaking'],['glide','gliding']],places=[['lips','lips'],['tip','tongue tip'],['back','back of the tongue']];
 const find=(p,w)=>Object.keys(Y.CONS).find(k=>Y.CONS[k][0]===p&&Y.CONS[k][1]===w);
 const beadOnly=k=>`<svg viewBox="-11 -11 22 22" aria-hidden="true">${Y.draw({cells:[{c:k,v:'a',x:0,word:0}],width:0},null).replace(/<path class="stem"[^>]*>/g,'').replace('<g ','<g transform="translate(0 -18)" ')}</svg>`;
 $('grid').innerHTML='<tr><th></th>'+ways.map(w=>`<th scope="col">${w[1]}</th>`).join('')+'</tr>'+places.map(p=>`<tr><th scope="row">${p[1]}</th>`+ways.map(w=>{const k=find(p[0],w[0]);return '<td>'+(k?`<button class="b cell" data-c="${k}" aria-label="${k}">${beadOnly(k)}<i>${k}</i></button>`:'<div class="hole"></div>')+'</td>'}).join('')+'</tr>').join('');
 const show=()=>{
  $('bigSyl').innerHTML=svg([c+v],'ta',3);$('bigRom').textContent=c+v;
  document.querySelectorAll('[data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));
  $('vows').innerHTML=['i','e','a','o','u'].map(k=>`<button class="b vow" data-v="${k}" aria-label="${c+k}" aria-pressed="${k===v}"><svg viewBox="-20 ${Y.TOP} 40 ${Y.HEIGHT}" aria-hidden="true"><path class="thread" stroke-width="2.4" d="M-18 0H18"/>${Y.draw({cells:[{c,v:k,x:0,word:0}],width:0},null)}</svg><i>${k}</i></button>`).join('');
 };
 const hear=()=>speak([c+v],null,$('bigSyl'));
 $('grid').onclick=e=>{const b=e.target.closest('[data-c]');if(b){c=b.dataset.c;show();hear()}};
 $('vows').onclick=e=>{const b=e.target.closest('[data-v]');if(b){v=b.dataset.v;show();$('vows').querySelector(`[data-v=${v}]`).focus();hear()}};
 show();
 const name=()=>{
  const w=Y.borrow($('nm').value);
  $('nmOut').innerHTML=w?svg([w],'ta',1.7)+`<div class="bar" style="margin-top:4px"><i style="font-size:24px">${w}</i><button class="b say" id="nmSay"></button></div>`:'<p class="soft">Yulo needs at least one letter from a to z.</p>';
  if(w)sayButton($('nmSay'),()=>speak([w],null,$('nmOut')));
 };
 $('nm').oninput=name;name();
}

// ---------- rules ----------
{
 const rules=[
  ['What happens comes first','Verb, then who, then where. There’s no tense, and no word for <i>the</i>.','teha pino tano ta','The child is going to the road. I see it.'],
  ['Descriptions follow','Colour, size and owner all go after the thing. “Sister my”, “lamp small”.','hiso lipa nipe ta','The small lamp is burning. I see it.'],
  ['Say it twice for many','Double the first syllable: <i>siki</i>, a star, <i>sisiki</i>, stars.','pota sisiki he','Stars are falling. I was told.'],
  ['A knot is a not','To deny a sentence, start it with a loop in the thread. Aloud, the loop is <i>wo</i>.','wo nuno kewo ku','The dog isn’t asleep. I worked it out.'],
  ['The thread is said last','Four threads, four little words: <i>ta</i>, <i>he</i>, <i>ku</i>, <i>yo</i>. They’re never written with beads. With no thread and no last word, it’s a question.','yeli pife','Is the bird singing?']];
 $('ruleList').innerHTML=rules.map((r,i)=>`<div class="rule"><div><h3>${r[0]}</h3><p>${r[1]}</p></div><div class="ln" data-r="${i}"></div></div>`).join('');
 document.querySelectorAll('[data-r]').forEach(el=>{const r=rules[el.dataset.r];line(el,r[2],r[3],{rom:true})});
}
// one displayed sentence: play button, script (tap for word-by-word), optional romanisation and English
function line(el,text,en,o){
 const list=text.split(' '),th=T[list[list.length-1]]?list.pop():null;let open=false;
 el.classList.add('line');if(o.rom)el.style.margin='0';
 const paint=()=>{el.querySelector('.hit').innerHTML=svg(list,th,o.big?2.1:1.45,open?{below:20,gloss:true}:null)};
 el.innerHTML=`<div class="row"><button class="pl" aria-label="Say it">${PLAY}</button><div class="hit" role="button" tabindex="0" title="Tap for word by word" aria-expanded="false"></div></div>`+
  (o.rom?`<p class="en" style="font-style:normal"><i style="color:var(--ink)">${text}</i>${th?'':'?'}<br>${en}</p>`:o.hide?'<button class="show">Show me the English</button>':`<p class="en">${en}</p>`);
 paint();
 const hit=el.querySelector('.hit'),flip=()=>{open=!open;hit.setAttribute('aria-expanded',open);paint()};
 hit.onclick=flip;hit.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}};
 el.querySelector('.pl').onclick=()=>speak(list,th,hit);
 const b=el.querySelector('.show');if(b)b.onclick=()=>{const p=document.createElement('p');p.className='en';p.textContent=en;b.replaceWith(p)};
}

// ---------- practice ----------
{
 const pool=['tuli','lipa','haku','sufe','tano','hama','kafu','malo','hiso','pota','nuno','na','hemu','fule','kise','numi'],all=[...Object.keys(Y.NOUNS),...Object.keys(Y.VERBS),...Object.keys(Y.ADJ)];
 let bag=[],w='',done=0,right=false;
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
 const near=(a,b)=>[...a].filter((x,i)=>x===b[i]).length+Math.random();
 function next(){
  if(!bag.length)bag=shuffle(pool.filter(x=>x!==w));
  w=bag.pop();right=false;
  const others=w==='na'?['ma','no','ni']:all.filter(x=>x!==w).sort((a,b)=>near(b,w)-near(a,w)).slice(0,3);
  $('pq').innerHTML=svg([w],null,1.7);
  $('pq').firstChild.setAttribute('aria-label','a word in Yulo script');
  $('po').innerHTML=shuffle([w,...others]).map(x=>`<button class="b" data-x="${x}">${x}</button>`).join('');
  $('pn').textContent=done?'':'Which word is this?';
 }
 $('po').onclick=e=>{
  const b=e.target.closest('[data-x]');if(!b||right)return;
  if(b.dataset.x!==w){b.classList.add('no');const x=b.dataset.x,i=[...x].findIndex((c,i)=>c!==w[i]);$('pn').textContent=i%2?`Not that one. Look at where bead ${(i>>1)+1} sits.`:`Not that one. Look at the shape of bead ${(i>>1)+1}.`;return}
  right=true;done++;b.classList.add('yes');speak([w],null,$('pq'));
  $('pn').innerHTML=`<i>${w}</i>: ${Y.meaning(w)}. ${done>=6?'You’re ready for the story. ':''}<button class="b" id="pnext" style="margin-left:8px">Another</button>`;
  $('pnext').onclick=next;$('pnext').focus({preventScroll:true});
 };
 next();
}

// ---------- story ----------
{
 const box=$('story');
 box.querySelectorAll('p').forEach(p=>{
  if(!p.textContent.includes('{'))return;
  p.innerHTML=p.innerHTML.replace(/\{(\w+)\}/g,(m,w)=>{
   const lay=Y.layout([w],{end:1}),k=.8,pad=v=>Y.VOWELS[v][1],l=pad(w[1])<0?0:-4,r=pad(w[w.length-1])>0?0:-4;
   return `<button class="w" data-w="${w}" aria-label="${w}"><svg aria-hidden="true" viewBox="0 -14 ${lay.width} ${20/k}" style="width:${(lay.width*k).toFixed(1)}px;margin:0 ${r}px 0 ${l}px">${Y.draw(lay,null)}</svg></button>`;
  });
 });
 let tip=null;const close=()=>{if(tip){tip.remove();tip=null}};
 box.addEventListener('click',e=>{
  const b=e.target.closest('.w'),same=tip&&b&&tip.parentNode===b;close();
  if(!b||same)return;
  tip=document.createElement('span');tip.className='tip';tip.setAttribute('role','status');tip.innerHTML=`<i>${b.dataset.w}</i> ${Y.meaning(b.dataset.w)}`;b.append(tip);
  const r=tip.getBoundingClientRect(),over=r.left<6?6-r.left:r.right>document.documentElement.clientWidth-6?document.documentElement.clientWidth-6-r.right:0;
  if(over)tip.style.marginLeft=over+'px';
  speak([b.dataset.w],null,b);
 });
 addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 box.querySelectorAll('[data-l]').forEach(el=>line(el,el.dataset.l,el.dataset.en,{hide:'hide' in el.dataset,big:'big' in el.dataset}));
}

// ---------- questions ----------
{
 const Q=[
  {q:'hiso lipa',en:'Is the lamp burning?',ok:'ta',say:{
   ta:'Yes. It’s in the window and you’re looking at it. A taut thread.',he:'Nobody had to tell you. Look at the window again.',ku:'You don’t need to work it out. Look at the window.',yo:'You can do better than hope. Look at the window.'}},
  {q:'hiso kafu haku',en:'Is a fire burning in the house?',ok:'ku',say:{
   ku:'Yes. You can’t see a fire. You can see smoke, and you joined them up. That gap is why the thread is broken.',ta:'Can you, though? That’s the lamp in the window. You can see smoke too, but where’s the fire?',he:'I haven’t said a word about it. What does the picture show you?',yo:'There’s better evidence than that, above the roof.'}},
  {q:'pota sufe numi',en:'Will snow fall tonight?',ok:'yo',say:{
   yo:'Slack thread, and quite right. It hasn’t happened yet.',he:'If you’ve read a forecast, that’s a perfect answer: somebody told you. Otherwise all you have is hope.',ku:'From those clouds? If you know your sky, I’ll allow it.',ta:'Tonight hasn’t happened yet. Nobody has seen it.'},also:['he','ku']},
  {q:'malo tuli na',en:'Did my sister come home?',ok:'he',say:{
   he:'Yes. I saw her. You weren’t there: you read it, so you were told. The last line of the story hangs on my thread, and when you pass it on, it has to hang on yours.',ta:'I saw her. You weren’t in the room.',ku:'You could have worked it out at the lamp. But after that, I told you.',yo:'You may well have hoped. But by the end you had something better than hope.'}}];
 $('scene').innerHTML=`<svg class="scene" viewBox="0 0 400 330" role="img" aria-label="A snow-covered house in the evening. A lamp is lit in the window, and smoke rises from the chimney."><rect width="400" height="330" fill="#222b55"/><g fill="#f3e9c9"><circle cx="46" cy="42" r="1.8"/><circle cx="104" cy="82" r="1.4"/><circle cx="330" cy="36" r="1.8"/><circle cx="366" cy="104" r="1.4"/><circle cx="176" cy="30" r="1.4"/></g><path d="M0 214Q70 150 130 196T262 170T400 206V330H0Z" fill="#46518a"/><path d="M269 128C250 104 292 92 274 66S298 34 284 10" fill="none" stroke="#a9b2d6" stroke-width="11" stroke-linecap="round" opacity=".75"/><path d="M258 128h24v44h-24z" fill="#4b2b33"/><path d="M254 122h32v9h-32z" fill="#f1f4f8"/><path d="M122 190h176v92H122z" fill="#6d3a3f"/><path d="M104 196L160 134H262L318 196Z" fill="#f1f4f8"/><path d="M226 216h38v66h-38z" fill="#3a2230"/><path d="M146 210h54v46h-54z" fill="#ffcf6b"/><path d="M173 210v46M146 233h54" stroke="#4b2b33" stroke-width="3"/><path d="M165 256v-6h16v6zM168 250q-5-14 5-22 10 8 5 22z" fill="#b5242c"/><path d="M173 245q-5-6 0-13 5 7 0 13z" fill="#fff6d8"/><path d="M0 276Q90 252 180 278T400 268V330H0Z" fill="#e4e9f2"/><path d="M146 282L112 330H214L200 281Z" fill="#ffe7a8" opacity=".55"/></svg>`;
 let i=0,solved=false;const at=$('at');
 at.innerHTML=Object.keys(T).map(threadButton).join('');
 const paint=t=>{$('aq').innerHTML=svg(Q[i].q.split(' '),t,1.55,{below:20,gloss:true})};
 const load=()=>{solved=false;$('aqn').textContent=`Question ${i+1} of ${Q.length}`;paint(null);press(at,null);$('ar').textContent='';$('an').hidden=true};
 at.onclick=e=>{
  const b=e.target.closest('[data-t]');if(!b||solved)return;
  const q=Q[i],k=b.dataset.t;press(at,k);paint(k);speak(q.q.split(' '),k,$('aq'));
  const good=k===q.ok||(q.also||[]).includes(k);
  $('ar').innerHTML=(good?`<i>${q.en}</i> `:'')+q.say[k];
  if(good){solved=true;$('an').hidden=false;$('an').textContent=i<Q.length-1?'Next question':'Ask me again'}
 };
 $('an').onclick=()=>{i=(i+1)%Q.length;load()};
 load();
}

// ---------- writing desk ----------
{
 const opt=(o,none)=>(none?`<option value="">${none}</option>`:'')+o.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
 const nouns=Object.entries(Y.NOUNS),F=[['verb','does',Object.entries(Y.VERBS).map(([k,v])=>[k,v[0]])],['who','who',[['na','I'],['li','you'],['so','they'],...nouns]],['whose','whose',[['na','my'],['li','your'],['so','their']],'nobody’s'],['how','what sort',Object.entries(Y.ADJ),'any'],['other','where, or what',nouns,'nowhere']];
 $('fields').innerHTML=F.map(f=>`<label>${f[1]}<select id="f_${f[0]}">${opt(f[2],f[3])}</select></label>`).join('');
 $('dThreads').innerHTML=Object.keys(T).map(threadButton).join('')+'<button class="b tb" data-t="" aria-pressed="false"><svg viewBox="0 -10 120 20" aria-hidden="true"></svg><b>I’m asking</b><span>no thread</span></button>';
 let s={verb:'yeli',who:'pife',whose:'',how:'nipe',other:'newa',many:true,not:false,thread:'yo'};
 const KEYS=['verb','who','whose','how','other'];
 const paint=()=>{
  KEYS.forEach(k=>$('f_'+k).value=s[k]);$('fMany').checked=s.many;$('fNot').checked=s.not;
  const pr=!!Y.PRON[s.who];$('f_whose').disabled=$('f_how').disabled=pr;
  press($('dThreads'),s.thread||'');
  const w=Y.words(s);
  $('dOut').innerHTML=svg(w,s.thread||null,1.75,{below:20,gloss:true});
  $('dRom').textContent=w.join(' ')+(s.thread?' '+s.thread:'?');
  $('dEn').textContent=Y.english(s);$('dMsg').textContent='';
 };
 KEYS.forEach(k=>$('f_'+k).onchange=e=>{s[k]=e.target.value;paint()});
 $('fMany').onchange=e=>{s.many=e.target.checked;paint()};$('fNot').onchange=e=>{s.not=e.target.checked;paint()};
 $('dThreads').onclick=e=>{const b=e.target.closest('[data-t]');if(b){s.thread=b.dataset.t;paint()}};
 sayButton($('dSay'),()=>speak(Y.words(s),s.thread||null,$('dOut')));
 const any=a=>a[Math.random()*a.length|0],keys=o=>Object.keys(o);
 $('dRand').onclick=()=>{const m=Math.random;const who=any([...keys(Y.NOUNS),...keys(Y.NOUNS),...keys(Y.PRON)]);
  s={verb:any(keys(Y.VERBS)),who,whose:m()<.35?any(keys(Y.PRON)):'',how:m()<.4?any(keys(Y.ADJ)):'',other:m()<.65?any(keys(Y.NOUNS).filter(n=>n!==who)):'',many:m()<.25,not:m()<.18,thread:any(['ta','he','ku','yo','yo',''])};paint()};
 // #say.verb.who.whose.how.other.flags.thread
 const code=()=>'say.'+[...KEYS.map(k=>s[k]||'-'),(s.many?'m':'')+(s.not?'n':'')||'-',s.thread||'-'].join('.');
 const read=()=>{
  const p=location.hash.slice(1).split('.');if(p[0]!=='say'||p.length!==8)return;
  const v=p.slice(1).map(x=>x==='-'?'':x),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),ok=(o,k)=>!k||has(o,k);
  if(!has(Y.VERBS,v[0])||!(has(Y.NOUNS,v[1])||has(Y.PRON,v[1]))||!ok(Y.PRON,v[2])||!ok(Y.ADJ,v[3])||!ok(Y.NOUNS,v[4])||!ok(T,v[6]))return;
  s={verb:v[0],who:v[1],whose:v[2],how:v[3],other:v[4],many:v[5].includes('m'),not:v[5].includes('n'),thread:v[6]};
  paint();$('dMsg').textContent='Somebody sent you this sentence.';$('desk').scrollIntoView();
 };
 if(self===top){$('dLink').hidden=false;$('dLink').onclick=async()=>{const u=location.href.split('#')[0]+'#'+code();try{await navigator.clipboard.writeText(u);$('dMsg').textContent='Link copied.'}catch(e){location.hash=code();$('dMsg').textContent='The link is in the address bar.'}}}
 paint();read();addEventListener('hashchange',read);
}

// ---------- dictionary ----------
{
 const groups=[['People and things',Object.keys(Y.NOUNS)],['I, you, they',Object.keys(Y.PRON)],['What happens',Object.keys(Y.VERBS)],['What sort',Object.keys(Y.ADJ)]];
 $('dict').innerHTML=groups.map(g=>`<h3>${g[0]}</h3><div class="dict">${g[1].map(w=>{const lay=Y.layout([w],{end:4});return `<button data-d="${w}"><svg aria-hidden="true" viewBox="0 ${Y.TOP} ${lay.width} ${Y.HEIGHT}">${Y.draw(lay,null)}</svg><i>${w}</i><span>${Y.meaning(w)}</span></button>`}).join('')}</div>`).join('');
 $('dict').onclick=e=>{const b=e.target.closest('[data-d]');if(b)speak([b.dataset.d],null,b)};
}
})();
