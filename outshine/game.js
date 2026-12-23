// Outshine: rules, board geometry and a Monte Carlo tree search player.
// Works in the browser (window.Sight) and in node (module.exports).
(function(root){
'use strict';
const DIRS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];

function makeBoard(R){
  const cells=[],index=new Map();
  for(let q=-R;q<=R;q++)for(let r=-R;r<=R;r++){
    if(Math.abs(q+r)>R)continue;
    index.set(q+','+r,cells.length);cells.push([q,r]);
  }
  // rays[c][d] = cells walked from c in direction d, nearest first
  const rays=cells.map(([q,r])=>DIRS.map(([dq,dr])=>{
    const out=[];let x=q+dq,y=r+dr;
    while(index.has(x+','+y)){out.push(index.get(x+','+y));x+=dq;y+=dr;}
    return out;
  }));
  return {R,cells,index,rays,n:cells.length};
}

// state: {b: Int8Array (0 empty, 1, 2), turn: 1|2, passes, placed:[0,c1,c2]}
function newGame(board){return {b:new Int8Array(board.n),turn:1,passes:0,moves:0};}
function clone(s){return {b:s.b.slice(),turn:s.turn,passes:s.passes,moves:s.moves};}

// Light: count[c] = how many of player p's stones see empty cell c
// (the first stone along a ray from c is p's).
function light(board,s,p,cnt){
  cnt.fill(0);
  for(let c=0;c<board.n;c++){
    if(s.b[c]!==p)continue;
    const rs=board.rays[c];
    for(let d=0;d<6;d++){const ray=rs[d];
      for(let i=0;i<ray.length;i++){const x=ray[i];if(s.b[x])break;cnt[x]++;}}
  }
  return cnt;
}
// Legal cells for p. RULE 'any': p sees it. 'excl': p sees it and the other doesn't.
// 'more': more of p's stones see it than the other's.
// A player with no stone yet may place anywhere the other player doesn't see.
let RULE='more';
const _a=new Map();
function bufs(n){if(!_a.has(n))_a.set(n,[new Uint8Array(n),new Uint8Array(n)]);return _a.get(n);}
function legal(board,s,p){
  const [mine,theirs]=bufs(board.n);
  light(board,s,p,mine);light(board,s,3-p,theirs);
  let has=false;for(let c=0;c<board.n;c++)if(s.b[c]===p){has=true;break;}
  const out=[];
  for(let c=0;c<board.n;c++){
    if(s.b[c])continue;const m=mine[c],t=theirs[c];
    if(!has){if(!t)out.push(c);continue;}
    if(RULE==='any'?m>0:RULE==='excl'?(m>0&&t===0):m>t)out.push(c);
  }
  return out;
}
function setRule(r){RULE=r;}
function play(s,c){ // c = -1 means pass
  if(c<0){s.passes++;}else{s.b[c]=s.turn;s.passes=0;}
  s.turn=3-s.turn;s.moves++;
}
// Pie rule: on the second move, Blue may take Amber's first stone as its own.
function canSwap(s){return s.moves===1&&s.turn===2&&s.passes===0;}
function swap(s){for(let c=0;c<s.b.length;c++)if(s.b[c]===1)s.b[c]=2;s.turn=1;s.moves++;}
function over(s){return s.passes>=2;}
function score(s){let a=0,b=0;for(const v of s.b){if(v===1)a++;else if(v===2)b++;}return [a,b];}

// Who owns each empty cell for display: 1, 2, 3 (both see it) or 0 (nobody).
function sight(board,s){
  const a=light(board,s,1,new Uint8Array(board.n)),b=light(board,s,2,new Uint8Array(board.n));
  return {a,b};
}

// --- Monte Carlo tree search (UCT) with random playouts ---
function rollout(board,s,rand,mark){
  while(!over(s)){
    const ms=legal(board,s,s.turn);
    play(s,ms.length?ms[(rand()*ms.length)|0]:-1);
  }
  const [a,b]=score(s);return a>b?1:a<b?2:0;
}
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

function think(board,s,opts){
  const iters=opts.iters||2000,rand=opts.rand||Math.random,C=opts.c||0.9;
  const mark=new Uint8Array(board.n);
  const mk=(st,mv,parent)=>{const ms=legal(board,st,st.turn);return {mv,parent,who:3-st.turn,kids:[],untried:ms.length?ms:[-1],w:0,n:0,term:over(st)};};
  const rootN=mk(s,null,null);
  if(rootN.untried.length===1&&rootN.untried[0]===-1)return {move:-1,stats:[]};
  for(let it=0;it<iters;it++){
    let node=rootN;const st=clone(s);
    while(!node.term&&node.untried.length===0){
      let best=null,bv=-1;const ln=Math.log(node.n);
      for(const k of node.kids){const v=k.w/k.n+C*Math.sqrt(ln/k.n);if(v>bv){bv=v;best=k;}}
      node=best;play(st,node.mv);
    }
    if(!node.term&&node.untried.length){
      const i=(rand()*node.untried.length)|0;const mv=node.untried[i];
      node.untried[i]=node.untried[node.untried.length-1];node.untried.pop();
      play(st,mv);const k=mk(st,mv,node);node.kids.push(k);node=k;
    }
    const win=over(st)?(()=>{const [a,b]=score(st);return a>b?1:a<b?2:0;})():rollout(board,st,rand,mark);
    for(let x=node;x;x=x.parent){x.n++;x.w+=win===x.who?1:win===0?0.5:0;}
  }
  let best=null;for(const k of rootN.kids)if(!best||k.n>best.n)best=k;
  return {move:best.mv,value:best.w/best.n,stats:rootN.kids.map(k=>({mv:k.mv,n:k.n,v:k.w/k.n}))};
}

const api={canSwap,swap,setRule,light,DIRS,makeBoard,newGame,clone,legal,play,over,score,sight,think,mulberry,rollout};
if(typeof module!=='undefined')module.exports=api;else root.Sight=api;
})(this);
