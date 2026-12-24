// Yulo: an invented language whose sentences must say how you know.
// Words, spelling, English glosses and the geometry of the script. No DOM here, so Node can test it.
(function(root){
'use strict';

// ---------- sounds ----------
// where the mouth closes gives the shape, how the breath gets out gives the filling
const CONS={
 p:['lips','stop'],  t:['tip','stop'],  k:['back','stop'],
 m:['lips','nose'],  n:['tip','nose'],
 f:['lips','hiss'],  s:['tip','hiss'],  h:['back','hiss'],
 w:['lips','glide'], l:['tip','glide'], y:['back','glide']};
// height: +1 above the thread, 0 on it, -1 below. lean: -1 left (front of the mouth), +1 right (back)
const VOWELS={i:[1,-1],e:[0,-1],a:[-1,0],o:[0,1],u:[1,1]};

// ---------- threads ----------
// amp: slack, gap: space between two strands, cut: length of the breaks
const THREADS={
 ta:{name:'taut',means:'I saw it',shape:{amp:0,gap:0,cut:0}},
 he:{name:'doubled',means:'I was told',shape:{amp:0,gap:3.6,cut:0}},
 ku:{name:'broken',means:'I worked it out',shape:{amp:0,gap:0,cut:6}},
 yo:{name:'slack',means:'I hope so',shape:{amp:3.8,gap:0,cut:0}}};

// ---------- words ----------
const NOUNS={tuli:'sister',hama:'mother',pino:'child',wepi:'friend',haku:'house',lipa:'lamp',kafu:'fire',
 tano:'road',sufe:'snow',hiwa:'wind',wilu:'river',siki:'star',newa:'moon',numi:'night',kewo:'dog',pife:'bird',yulo:'thread'};
const PRON={na:['I','me','my','we','us','our'],li:['you','you','your','you','you','your'],so:['they','them','their','they','them','their']};
const ADJ={yowa:'big',nipe:'small',seho:'old',kise:'cold',hemu:'warm',fule:'red'};
// base form, -ing form, and the English word that joins the second noun
const VERBS={malo:['come','coming','to'],teha:['go','going','to'],pota:['fall','falling','on'],hiso:['burn','burning','in'],
 nuno:['sleep','sleeping','in'],yeli:['sing','singing','to'],tepu:['wait','waiting','at'],mona:['eat','eating','']};
const OTHER={wo:'not'};

function meaning(w){
 if(NOUNS[w])return NOUNS[w];
 if(PRON[w])return PRON[w][0]+(w==='na'?', me, my':w==='li'?', your':', them, their');
 if(ADJ[w])return ADJ[w];
 if(VERBS[w])return 'to '+VERBS[w][0];
 if(OTHER[w])return OTHER[w];
 if(THREADS[w])return THREADS[w].means;
 const b=single(w);
 if(b)return NOUNS[b]?english.plural(NOUNS[b]):PRON[b][3];
 return null;
}
const plural=w=>w.slice(0,2)+w;                       // say the first syllable twice
function single(w){const b=w.slice(2);return w.length>=4&&w.slice(0,2)===b.slice(0,2)&&(NOUNS[b]||PRON[b])?b:null}
const syllables=w=>w.match(/[ptkmnfshwly][aeiou]/g)||[];
const valid=w=>/^([ptkmnfshwly][aeiou])+$/.test(w);

// ---------- any name, bent into Yulo's sounds ----------
function borrow(name){
 let s=name.toLowerCase().replace(/ß/g,'ss').replace(/ø/g,'o').replace(/æ/g,'e').replace(/ł/g,'l').normalize('NFD').replace(/[^a-z]/g,'');
 s=s.replace(/ch(?=[rl])/g,'k').replace(/tch|sch|sh|ch/g,'s').replace(/ph/g,'f').replace(/th/g,'t').replace(/ck/g,'k').replace(/qu/g,'kw').replace(/wh/g,'w')
  .replace(/c(?=[eiy])/g,'s').replace(/x/g,'ks').replace(/([aeiou])h(?![aeiou])/g,'$1')
  .replace(/y(?![aeiou])/g,'i');
 s=s.replace(/[bdgvzjcqr]/g,c=>({b:'p',d:'t',g:'k',v:'f',z:'s',j:'y',c:'k',q:'k',r:'l'})[c]);
 s=s.replace(/(.)\1+/g,'$1');
 let out='',v='';                                    // v: the last vowel, echoed after a lone consonant
 for(let i=0;i<s.length;i++){
  const c=s[i],vow='aeiou'.includes(c);
  if(vow){
   if(!out)out+='h';
   else if('aeiou'.includes(out[out.length-1]))out+={i:'y',e:'y',a:'h',o:'w',u:'w'}[out[out.length-1]];
   out+=c;v=c;
  }else{
   const next=s[i+1];
   out+=c;
   if(!next||!'aeiou'.includes(next)){
    const ahead=(s.slice(i+1).match(/[aeiou]/)||[])[0];
    out+=v||ahead||'u';
   }
  }
 }
 return out;
}

// ---------- sentences ----------
// {verb, who, whose, how, many, other, not, thread}  thread null = a question
function words(s){
 const w=[];
 if(s.not)w.push('wo');
 w.push(s.verb,s.many?plural(s.who):s.who);
 if(s.whose&&!PRON[s.who])w.push(s.whose);
 if(s.how&&!PRON[s.who])w.push(s.how);
 if(s.other)w.push(s.other);
 return w;
}
const cap=t=>t[0].toUpperCase()+t.slice(1);
function english(s){
 const [base,ing,prep]=VERBS[s.verb],pr=PRON[s.who];
 let subj,be;
 if(pr){subj=pr[s.many?3:0];be=subj==='I'?'am':'are'}
 else{
  let n=NOUNS[s.who];if(s.many)n=english.plural(n);
  subj=(s.whose?PRON[s.whose][2]:'the')+' '+(s.how?ADJ[s.how]+' ':'')+n;
  be=s.many?'are':'is';
 }
 let tail='';
 if(s.other)tail=(prep?' '+prep:'')+' '+(PRON[s.other]?PRON[s.other][1]:'the '+NOUNS[s.other]);
 const no=s.not?' not':'';
 if(!s.thread)return cap(be)+' '+subj+no+' '+ing+tail+'?';
 if(s.thread==='ta')return cap(subj)+' '+be+no+' '+ing+tail+(s.who==='na'?'. I ought to know.':'. I can see it.');
 if(s.thread==='he')return cap(subj)+' '+be+no+' '+ing+tail+', I’m told.';
 if(s.thread==='ku')return cap(subj)+(s.not?' can’t':' must')+' be '+ing+tail+', by the signs.';
 return 'I hope '+subj+' '+be+no+' '+ing+tail+'.';
}
english.plural=n=>({child:'children',snow:'snows',wind:'winds'})[n]||n+'s';

// ---------- the script ----------
const CELL=27,GAP=17,END=15,RISE=18,R=6.6;
// lay a list of words along the x axis; units are arbitrary, the thread is y = 0
function layout(list,opt){
 const end=opt&&opt.end!=null?opt.end:END;
 let x=end;const cells=[],spans=[];
 list.forEach((w,i)=>{
  if(i)x+=GAP;
  const from=x;
  if(w==='wo'&&!(opt&&opt.spell)){cells.push({knot:true,x:x+CELL/2,word:i});x+=CELL}
  else for(const y of syllables(w)){cells.push({c:y[0],v:y[1],x:x+CELL/2,word:i});x+=CELL}
  spans.push([from,x]);
 });
 return {cells,spans,width:x+end};
}
const sag=(x,amp)=>amp*Math.sin(x/11);
// the thread as a polyline, looping once wherever there is a knot
function threadPoints(lay,shape){
 const pts=[],knots=lay.cells.filter(c=>c.knot).map(c=>c.x);
 let x=2;const last=lay.width-2;
 const run=to=>{for(;x<to;x+=2)pts.push([x,sag(x,shape.amp)]);x=to;pts.push([x,sag(x,shape.amp)])};
 for(const k of knots){
  run(k-10);
  const b=(t,p)=>(1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3];
  for(const [X,Y] of [[[-10,9,12,0],[0,0,-21,-21]],[[0,-12,-9,10],[-21,-21,0,0]]])
   for(let i=1;i<=14;i++)pts.push([k+b(i/14,X),b(i/14,Y)+sag(k+b(i/14,X),shape.amp)]);
  x=k+10;
 }
 run(last);
 return pts;
}
const n1=v=>Math.round(v*100)/100;
const pathOf=pts=>'M'+pts.map(p=>n1(p[0])+' '+n1(p[1])).join('L');

function bead(c,x,y){
 const [place,way]=CONS[c],r=R;
 const tri=`M${n1(x)} ${n1(y-r*1.12)}L${n1(x+r*1.12)} ${n1(y+r*.86)}H${n1(x-r*1.12)}Z`;
 const q=r*.9,sq=`M${n1(x-q)} ${n1(y-q)}H${n1(x+q)}V${n1(y+q)}H${n1(x-q)}Z`;
 const ci=`M${n1(x-r)} ${n1(y)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
 const d=place==='lips'?ci:place==='tip'?tri:sq;
 let s=`<path class="${way==='stop'?'solid':'open'}" d="${d}"/>`;
 if(way==='hiss')s+=`<circle class="dot" cx="${n1(x)}" cy="${n1(y+(place==='tip'?1.6:0))}" r="2"/>`;
 if(way==='glide')s+=place==='lips'?`<path class="dot" d="M${n1(x-r)} ${n1(y)}a${r} ${r} 0 0 0 ${2*r} 0Z"/>`
  :place==='tip'?`<path class="dot" d="M${n1(x-r*.62)} ${n1(y)}H${n1(x+r*.62)}L${n1(x+r*1.12)} ${n1(y+r*.86)}H${n1(x-r*1.12)}Z"/>`
  :`<path class="dot" d="M${n1(x-q)} ${n1(y)}H${n1(x+q)}V${n1(y+q)}H${n1(x-q)}Z"/>`;
 return s;
}
function syllable(c,v,x,dy){
 const [h,lean]=VOWELS[v],y=dy-h*RISE;
 let s='';
 if(h)s+=`<path class="stem" d="M${n1(x)} ${n1(dy)}V${n1(y)}"/>`;
 if(lean)s+=`<path class="stem" d="M${n1(x)} ${n1(y)}L${n1(x+lean*11.5)} ${n1(y-11.5)}"/>`;
 return s+bead(c,x,y);
}
const knots=(lay,cls,shape)=>lay.cells.filter(c=>c.knot).map(c=>
 `<path class="${cls}" d="${pathOf(threadPoints({cells:[c],width:c.x+12},{amp:shape?shape.amp:0}).filter(q=>q[0]>=c.x-11))}" stroke-width="2.4"/>`).join('');
// inner SVG for a line. shape null = no thread (a word on its own, or a question)
function draw(lay,shape){
 let s='';
 if(shape){
  const d=pathOf(threadPoints(lay,shape)),dash=shape.cut>.3?` stroke-dasharray="${n1(12-shape.cut*.4)} ${n1(shape.cut)}"`:'';
  s+=`<path class="thread" d="${d}" stroke-width="${n1(2.4+shape.gap)}"${dash}/>`;
  if(shape.gap>.3)s+=`<path class="split" d="${d}" stroke-width="${n1(shape.gap-.4)}"/>`;
  if(dash)s+=knots(lay,'thread',shape);            // a knot in a broken thread still holds together
 }else s+=knots(lay,'thread bare',null);
 lay.cells.forEach((c,i)=>{if(!c.knot)s+=`<g class="syl" data-i="${i}" data-w="${c.word}">${syllable(c.c,c.v,c.x,shape?sag(c.x,shape.amp):0)}</g>`});
 return s;
}
const TOP=-39,HEIGHT=68;

const api={CONS,VOWELS,THREADS,NOUNS,PRON,ADJ,VERBS,OTHER,meaning,plural,single,syllables,valid,borrow,words,english,layout,draw,TOP,HEIGHT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Yulo=api;
})(typeof self!=='undefined'?self:this);
