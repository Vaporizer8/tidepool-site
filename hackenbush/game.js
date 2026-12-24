// Blue–red Hackenbush, scored exactly. Runs in the page and in Node.
//
// A plant is either a drawing, {edges:[{a,b,c}]} with points [x,y] (y = 0 is the ground) and c = +1 blue, −1 red,
// or an endless stalk, {x, pre, loop, cap}: the letters of pre, then loop repeated forever, then cap on top of all that.
// What is left of a plant is a state: a bit mask for a drawing; for an endless stalk 'all', a number (that many
// segments left), or 'top3' (everything below the cap and three segments of the cap).
//
// A value is a triple [w, r, e] meaning w·ω + r/3 + e/ω. Counting in thirds keeps every value exact in ordinary
// floating point: finite plants are whole numbers over a power of two, and the only endless ones used are 2/3's kin.
(function(root){
const sgn=ch=>ch==='B'?1:-1;

// The simplest number strictly between lo and hi: 0 if it fits, else the smallest whole number, else halve.
function simplest(lo,hi){
  if(!(lo<hi))throw Error('not a number: '+lo+' | '+hi);
  if(lo<0&&hi>0)return 0;
  if(hi<=0)return -simplest(-hi,-lo);
  let n=Math.floor(lo)+1;if(n<hi)return n;
  let a=n-1,b=n;                     // a <= lo < hi <= b
  for(;;){const m=(a+b)/2;if(m<=lo)a=m;else if(m>=hi)b=m;else return m;}
}

// Berlekamp's rule for a stalk, as a walk: whole steps until the colour first changes, then halves, quarters, …
function walk(signs){
  let v=0,step=1,turned=false;const out=[0];
  for(let i=0;i<signs.length;i++){const s=signs[i];
    if(i&&!turned&&s!==signs[0])turned=true;
    if(turned)step/=2;
    v+=s*step;out.push(v);}
  return out;
}
const stalkValue=str=>walk([...str].map(sgn)).pop();
// The other way: the signs whose walk homes in on x.
function signsOf(x,max){
  const out=[];let lo=-Infinity,hi=Infinity,v=0;
  while(v!==x&&out.length<max){
    if(x>v){lo=v;out.push(1);}else{hi=v;out.push(-1);}
    v=hi===Infinity?lo+1:lo===-Infinity?hi-1:(lo+hi)/2;}
  return out;
}

function prepare(p){
  if(p.loop!==undefined)return p;
  const ids=new Map(),id=q=>{const k=q[0]+','+q[1];if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.ab=p.edges.map(e=>[id(e.a),id(e.b)]);
  p.ground=[...ids.keys()].map(k=>+k.split(',')[1]===0);
  p.memo=new Map([[0,0]]);
  p.full=p.edges.length>30?null:(2**p.edges.length)-1;
  return p;
}
// Keep only the edges still joined to the ground.
function settle(p,mask){
  const ok=p.ground.slice();let kept=0,again=true;
  while(again){again=false;
    for(let i=0;i<p.ab.length;i++){const bit=1<<i;
      if(!(mask&bit)||(kept&bit))continue;
      const [a,b]=p.ab[i];
      if(ok[a]||ok[b]){kept|=bit;ok[a]=ok[b]=true;again=true;}}}
  return kept;
}
// Value of a drawing: the simplest number between the best blue can move to and the best red can.
function graphValue(p,mask){
  const got=p.memo.get(mask);if(got!==undefined)return got;
  let lo=-Infinity,hi=Infinity;
  for(let i=0;i<p.ab.length;i++)if(mask>>i&1){
    const v=graphValue(p,settle(p,mask&~(1<<i)));
    if(p.edges[i].c>0){if(v>lo)lo=v;}else if(v<hi)hi=v;}
  const v=simplest(lo,hi);p.memo.set(mask,v);return v;
}

const loopSign=(p,k)=>k<p.pre.length?sgn(p.pre[k]):sgn(p.loop[(k-p.pre.length)%p.loop.length]);
function endless(p,cap){
  const l=p.loop;
  if([...l].every(c=>c===l[0])){
    const t=sgn(l[0]);let k=p.pre.length-1;while(k>=0&&sgn(p.pre[k])===t)k--;
    if(k<0)return [t,3*stalkValue(cap),0];                     // ω, with the cap added on
    return [0,3*stalkValue(p.pre.slice(0,k)),sgn(p.pre[k])];    // a hair above or below a finite stalk
  }
  const v=walk(Array.from({length:44},(_,k)=>loopSign(p,k))).pop();
  return [0,Math.round(3*v*2**20)/2**20,0];                    // settles on a fraction with 3 below the line
}
function value(p,st){
  if(p.loop===undefined)return [0,3*graphValue(p,st),0];
  if(st==='all')return endless(p,p.cap||'');
  if(typeof st==='string')return endless(p,p.cap.slice(0,+st.slice(3)));
  return [0,3*walk(Array.from({length:st},(_,k)=>loopSign(p,k))).pop(),0];
}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const sign=v=>Math.sign(v[0])||Math.sign(v[1])||Math.sign(v[2]);
const cmp=(a,b)=>sign(sub(a,b));

const start=plants=>plants.map(p=>p.loop!==undefined?'all':(p.ab||prepare(p),p.full));
const total=(plants,sts)=>plants.reduce((t,p,i)=>add(t,value(p,sts[i])),[0,0,0]);
// Colour of a segment, and what is left after cutting it. Segment names: a number, or 'c0','c1',… in a cap.
function colour(p,e){return p.loop===undefined?p.edges[e].c:typeof e==='string'?sgn(p.cap[+e.slice(1)]):loopSign(p,e);}
function cut(p,st,e){
  if(p.loop===undefined)return settle(p,st&~(1<<e));
  return typeof e==='string'?'top'+e.slice(1):e;
}
function has(p,st,e){
  if(p.loop===undefined)return !!(st>>e&1);
  if(typeof e==='string')return st==='all'||(typeof st==='string'&&+e.slice(1)<+st.slice(3));
  return typeof st==='string'||e<st;
}
function moves(plants,sts,side,depth=6){
  const out=[];
  plants.forEach((p,i)=>{
    const go=e=>{if(has(p,sts[i],e)&&colour(p,e)===side)out.push({p:i,e});};
    if(p.loop===undefined)for(let e=0;e<p.edges.length;e++)go(e);
    else{const n=typeof sts[i]==='string'?depth:Math.min(sts[i],40);for(let e=0;e<n;e++)go(e);
      for(let e=0;e<(p.cap||'').length;e++)go('c'+e);}});
  return out;
}
const play=(plants,sts,m)=>sts.map((s,i)=>i===m.p?cut(plants[i],s,m.e):s);
// Every move with what it costs its maker (always more than nothing) and whether it wins.
function judge(plants,sts,side,depth){
  const before=total(plants,sts);
  return moves(plants,sts,side,depth).map(m=>{
    const after=add(sub(before,value(plants[m.p],sts[m.p])),value(plants[m.p],cut(plants[m.p],sts[m.p],m.e)));
    const cost=side>0?sub(before,after):sub(after,before);
    return {...m,after,cost,wins:side*sign(after)>=0};});
}
// The computer: the cheapest cut. If it is losing, among the cheapest it leaves you the fewest ways to win.
function best(plants,sts,side,rnd=Math.random){
  let js=judge(plants,sts,side);if(!js.length){js=judge(plants,sts,side,40);if(!js.length)return null;}
  if(!js.some(j=>j.wins)){const deep=judge(plants,sts,side,40);if(deep.some(j=>j.wins))js=deep;}
  if(js.some(j=>j.wins)){const w=js.filter(j=>j.wins),shallow=w.filter(j=>typeof j.e==='string'||plants[j.p].loop===undefined||j.e<12);js=shallow.length?shallow:w;}
  let low=js[0].cost;js.forEach(j=>{if(cmp(j.cost,low)<0)low=j.cost;});
  let top=js.filter(j=>cmp(j.cost,low)===0);
  if(!top[0].wins&&top.length>1){
    const n=top.map(j=>judge(plants,play(plants,sts,j),-side).filter(k=>k.wins).length),m=Math.min(...n);
    top=top.filter((_,i)=>n[i]===m);}
  return top[Math.floor(rnd()*top.length)];
}

// Writing numbers down.
function frac(r3){
  const neg=r3<0;let x=Math.abs(r3),d=1;
  while(x%1&&d<2**40){x*=2;d*=2;}
  if(x%3===0)x/=3;else d*=3;
  const w=Math.floor(x/d);return {neg,whole:w,n:x-w*d,d};
}
const GL={'1/2':'½','1/4':'¼','3/4':'¾','1/3':'⅓','2/3':'⅔','1/8':'⅛','3/8':'⅜','5/8':'⅝','7/8':'⅞','1/6':'⅙','5/6':'⅚'};
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹',SUB='₀₁₂₃₄₅₆₇₈₉',map=(n,t)=>[...String(n)].map(c=>t[+c]).join('');
function show(v){
  const [w,r,e]=v,parts=[];
  const put=(neg,s)=>parts.push(parts.length?(neg?' − ':' + ')+s:(neg?'−':'')+s);
  if(w)put(w<0,(Math.abs(w)===1?'':Math.abs(w))+'ω');
  if(r){const f=frac(r),k=f.n+'/'+f.d;put(f.neg,(f.whole||!f.n?f.whole:'')+(f.n?(GL[k]||(f.whole?' ':'')+map(f.n,SUP)+'⁄'+map(f.d,SUB)):''));}
  if(e)put(e<0,(Math.abs(e)===1?'':Math.abs(e))+'ε');
  return parts.join('')||'0';
}

// Short notation. "BRB@3" a stalk at x = 3; "x,y>x,y>x,y:BR" a run of segments; "~pre(loop)cap@3" endless.
function parse(str){
  const plants=[];
  for(const part of str.split('|')){
    const s=part.trim();if(!s)continue;
    if(s[0]==='~'){const m=/^~([BR]*)\(([BR]+)\)([BR]*)@([\d.]+)$/.exec(s);plants.push({x:+m[4],pre:m[1],loop:m[2],cap:m[3]});continue;}
    const edges=[];
    for(const run of s.split(';')){const r=run.trim();if(!r)continue;
      if(r.includes('@')){const [c,x]=r.split('@');[...c].forEach((ch,i)=>edges.push({a:[+x,i],b:[+x,i+1],c:sgn(ch)}));}
      else{const [pts,c]=r.split(':'),q=pts.split('>').map(t=>t.trim().split(',').map(Number));
        for(let i=0;i+1<q.length;i++)edges.push({a:q[i],b:q[i+1],c:sgn((c||'')[i]||'B')});}}
    plants.push(...split(edges));
  }
  return plants.map(prepare);
}
// Separate a pile of edges into plants that only meet at the ground; drop what isn't joined to it.
function split(edges){
  const key=q=>q[0]+','+q[1],par=edges.map((_,i)=>i),find=i=>par[i]===i?i:par[i]=find(par[i]),seen=new Map();
  edges.forEach((e,i)=>[e.a,e.b].forEach(q=>{if(q[1]===0)return;const k=key(q);if(seen.has(k))par[find(i)]=find(seen.get(k));else seen.set(k,i);}));
  const groups=new Map();edges.forEach((e,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(e);});
  return [...groups.values()].filter(g=>g.some(e=>e.a[1]===0||e.b[1]===0)).map(g=>({edges:g}));
}
const api={simplest,walk,stalkValue,signsOf,prepare,settle,value,total,start,colour,cut,has,moves,play,judge,best,show,parse,split,sign,cmp,add,sub,loopSign,frac};
if(typeof module!=='undefined')module.exports=api;else root.Hack=api;
})(this);
