// node test.js: checks the scores against things that don't use them.
const H=require('./game.js'),assert=require('assert');
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];

// 1. Berlekamp's rule against the definition, for every stalk up to 11 segments.
let n=0;
for(let len=1;len<=11;len++)for(let b=0;b<2**len;b++){
  const s=Array.from({length:len},(_,i)=>b>>i&1?'B':'R').join(''),p=H.parse(s+'@0');
  assert.strictEqual(H.total(p,H.start(p))[1]/3,H.stalkValue(s));
  assert.deepStrictEqual(H.signsOf(H.stalkValue(s),40).map(x=>x>0?'B':'R').join(''),s);n++;}
console.log(n,'stalks: the rule and the definition agree, and each number leads back to its stalk');

// 2. Who wins, by trying every line of play and never looking at a number, against the sign of the score.
function wins(ps,st,side,memo){ // does the player to move win?
  const k=side+':'+st.join();if(memo.has(k))return memo.get(k);
  const r=H.moves(ps,st,side).some(m=>!wins(ps,H.play(ps,st,m),-side,memo));memo.set(k,r);return r;}
function randomGarden(){
  const edges=[],pts=[[0,0],[1,0],[2,0],[3,0]],N=5+Math.floor(rnd()*6);
  while(edges.length<N){const a=pick(pts),b=rnd()<.6?[Math.floor(rnd()*4),1+Math.floor(rnd()*3)]:pick(pts);
    if(a[1]+b[1]===0||(a[0]===b[0]&&a[1]===b[1]))continue;edges.push({a,b,c:rnd()<.5?1:-1});pts.push(b);}
  return H.split(edges).map(H.prepare);}
let zero=0,loops=0;
for(let t=0;t<3000;t++){const ps=randomGarden(),st=H.start(ps),v=H.sign(H.total(ps,st)),memo=new Map();
  if(!v)zero++;
  if(ps.some(p=>p.edges.length>=p.ab.flat().filter((x,i,a)=>a.indexOf(x)===i&&!p.ground[x]).length+1))loops++;
  assert.strictEqual(wins(ps,st,1,memo),v>0);assert.strictEqual(wins(ps,st,-1,memo),v<0);
  for(const s of[1,-1])for(const j of H.judge(ps,st,s))assert(H.sign(j.cost)>0,'every cut costs its maker');}
console.log('3000 random drawings ('+loops+' with loops, counting the ground as one point, '+zero+' worth 0): the score names the winner every time');

// 3. Endless stalks: known values, and the computer against itself.
for(const [s,v] of [['~(BR)@0','⅔'],['~B(RB)@0','⅔'],['~BR(RB)@0','⅓'],['~(B)@0','ω'],['~(B)R@0','ω − 1'],['~B(R)@0','ε'],['~BR(B)@0','1 − ε'],['~BB(R)@0','1 + ε']]){
  const p=H.parse(s);assert.strictEqual(H.show(H.total(p,H.start(p))),v);}
const L=[];try{L.push(...require('./levels.js'));}catch(e){}
const games=['~(BR)@0|~(BR)@1|~(BR)@2|RR@3','~(B)R@0|~(R)@1|B@2','~B(R)@0|BR@1|BR@2|R@3','~B(R)@0|~R(B)@1','~(B)@0|RRRRRR@1',...L.map(l=>l.g)];
let c=0;
for(const g of games)for(const first of[1,-1])for(let t=0;t<30;t++){
  const ps=H.parse(g);let st=H.start(ps),side=first;const v=H.sign(H.total(ps,st)),will=v||-first;
  for(let i=0;;i++){assert(i<2000);
    const m=side===will?H.best(ps,st,side,rnd):pick(H.moves(ps,st,side,16).concat(null).slice(0,-1));
    if(!m)break;st=H.play(ps,st,m);side=-side;}
  assert.strictEqual(-side,will,g);c++;}
console.log(c,'games: whoever the score favours never lost to random play');
