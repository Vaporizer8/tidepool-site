// Colours each drawing at random, keeps colourings where the margin is thin and most first cuts lose,
// and prints the best few. The levels were picked by hand from what this prints.
const H=require('../game.js');
let seed=+process.argv[3]||11;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];
const shapes={
 stalks:[['*3@1','*3@2.5','*2@4','*4@5.5']],
 fork:[['3,0>3,1>3,2;3,2>2,3>1,4;3,2>4,3>5,4;3,2>3,3>3,4','*2@7']],
 table:[['2,0>2,1>2,2;7,0>7,1>7,2;2,2>4,2>5,2>7,2;4,2>4,3>4,4;5,2>5,3','*2@9']],
 house:[['2,0>2,2>2,4>4.5,6>7,4>7,2>7,0;2,4>7,4;6,5>6,6;4,0>4,2>5,2>5,0']],
 dog:[['2,0>2,1>2,2;3,0>3,1>3,2;6,0>6,1>6,2;7,0>7,1>7,2;2,2>3,2>6,2>7,2;2,2>1,3;7,2>8,3>9,3','*2@10.5']],
 person:[['3,0>4,2>5,0;4,2>4,3>4,4;4,3>2,4;4,3>6,4;4,4>3,5>4,6>5,5>4,4','*2@8','*1@1']],
 lighthouse:[['3,0>3.5,2>4,4;6,0>5.5,2>5,4;3.5,2>5.5,2;4,4>5,4;4,4>4,5>4.5,6>5,5>5,4;5,5>7,6']],
 tree:[['5,0>5,1;5,1>2,1>5,3;5,1>8,1>5,3;5,3>3,3>5,5;5,3>7,3>5,5;5,5>5,6','*2@9.5','*1@0.8']],
};
const want=process.argv[2],tries=+process.argv[4]||3000;
function colourIn(parts){
  return parts.map(part=>part.split(';').map(run=>{
    if(run[0]==='*'){const n=+run[1];return Array.from({length:n},()=>pick('BR')).join('')+run.slice(2);}
    return run+':'+Array.from({length:run.split('>').length-1},()=>pick('BR')).join('');}).join(';')).join('|');}
// Two honest beginners. One cuts anything; one cuts whatever hurts red most, counting segments.
function game(ps,first,how){let st=H.start(ps),side=first;
  for(;;){let m;
    if(side<0)m=H.best(ps,st,-1,rnd);
    else{const ms=H.moves(ps,st,1);if(!ms.length)return -1;
      if(how==='any')m=pick(ms);
      else{const sc=ms.map(x=>{const a=H.cut(ps[x.p],st[x.p],x.e);let s=0;ps[x.p].edges.forEach((e,i)=>{if((st[x.p]>>i&1)&&!(a>>i&1))s-=e.c;});return s;}),mx=Math.max(...sc);m=pick(ms.filter((_,i)=>sc[i]===mx));}}
    if(!m)return side<0?1:-1;
    st=H.play(ps,st,m);side=-side;}}
for(const name of want==='all'?Object.keys(shapes):[want]){
  const found=[];
  for(let t=0;t<tries;t++){
    const g=colourIn(shapes[name][0]),ps=H.parse(g),st=H.start(ps),v=H.total(ps,st),r=v[1]/3;
    if(r<0||r>.5)continue;
    const js=H.judge(ps,st,1),w=js.filter(j=>j.wins).length,first=r>0?1:-1;
    if(first>0&&(w<1||w>2||js.length<5))continue;
    let a=0,b=0;for(let i=0;i<60;i++){a+=game(ps,first,'any')>0;b+=game(ps,first,'hurt')>0;}
    found.push({g,v:H.show(v),win:w+'/'+js.length,any:a/60,hurt:b/60,red:H.moves(ps,st,-1).length});
  }
  found.sort((x,y)=>(x.any+x.hurt)-(y.any+y.hurt));
  console.log('\n'+name,found.length);
  const seen={};found.filter(f=>(seen[f.v]=(seen[f.v]||0)+1)<=3).slice(0,14).forEach(f=>console.log(`${f.v}\t${f.win}\tany ${f.any.toFixed(2)} hurt ${f.hurt.toFixed(2)} red ${f.red}\t${f.g}`));
}
