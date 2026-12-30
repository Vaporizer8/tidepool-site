/* One marble at a time: the board, the parts, and nothing else.
   A board is a grid. A marble enters a cell from above or from the side and leaves it down, left or right.
   It never goes up. Flip parts belong to a link (a rod or belt): everything on one link tips together.
   Runs in the page and in Node. */
(function(root){
'use strict';
const DOWN=0,LEFT=1,RIGHT=2;
// Empty cells behave like chutes: the marble falls straight through.
const T={EMPTY:0,CHUTE:1,L:2,R:3,CROSS:4,TOGGLE:5,GATE:6,PUSH:7,BELL:8,CUP:9,FEED:10};

class Board{
  constructor(w,h){
    this.w=w;this.h=h;const n=w*h;
    this.t=new Uint8Array(n);      // what is in the cell
    this.g=new Int16Array(n).fill(-1); // which link it is on
    this.v=new Uint8Array(n);      // pusher: the side it pushes to; bell: its note
    this.m=new Uint8Array(n);      // 1 = crossed belt: this part leans the other way
    this.links=[];this.s=new Uint8Array(1024);
  }
  link(name,kind,extra){this.links.push(Object.assign({name,kind},extra));return this.links.length-1}
  put(x,y,t,g=-1,v=0,m=0){
    if(x<0||y<0||x>=this.w||y>=this.h)throw Error(`off the board ${x},${y}`);
    const i=y*this.w+x;
    if(this.strict&&this.t[i]>T.CHUTE&&t!==this.t[i])throw Error(`cell ${x},${y} already holds ${this.t[i]}, wanted ${t}`);
    this.t[i]=t;this.g[i]=g;this.v[i]=v;this.m[i]=m;return this;
  }
  /* What the part at i does to a marble arriving in direction d.
     Returns the way out, or -1 if the marble stops here. log gets [event, value] pairs. */
  act(i,d,log){
    const g=this.g[i];
    switch(this.t[i]){
      case T.L:return d===RIGHT?-1:LEFT;
      case T.R:return d===LEFT?-1:RIGHT;
      case T.CROSS:return d;
      case T.TOGGLE:{const s=this.s[g];this.s[g]=s^1;if(log)log('flip',g);return (s^this.m[i])?RIGHT:LEFT}
      case T.GATE:return (this.s[g]^this.m[i])?RIGHT:LEFT;
      case T.PUSH:if(this.s[g]!==this.v[i]){this.s[g]=this.v[i];if(log)log('flip',g)}return DOWN;
      case T.BELL:if(log)log('bell',this.v[i]);return DOWN;
      case T.FEED:if(log)log('feed',0);return DOWN;
      case T.CUP:return -1;
      default:return DOWN;
    }
  }
  /* One marble from the top of column x to wherever it ends. Returns {x,y,out,cup,steps}. */
  drop(x,log,path){
    let y=0,d=DOWN,n=0;
    for(;;){
      const i=y*this.w+x;if(path)path.push(i);
      let e=this.act(i,d,log);n++;
      if(e<0)return {x,y,out:false,cup:this.t[i]===T.CUP,steps:n};
      if(e===LEFT&&x===0||e===RIGHT&&x===this.w-1)e=DOWN; // the side walls
      if(e===DOWN){y++;if(y===this.h)return {x,y,out:true,cup:false,steps:n}}
      else x+=e===LEFT?-1:1;
      d=e;
    }
  }
  /* Tracks, for boards made by a program. Where two cross, they get a bridge. */
  across(x1,x2,y){const s=x2>x1?1:-1,t=s>0?T.R:T.L;
    for(let x=x1;x!==x2;x+=s){const i=y*this.w+x,c=this.t[i];
      if(c===T.EMPTY)this.put(x,y,t);else if(c===T.CHUTE)this.put(x,y,x===x1?t:T.CROSS);
      else if(c!==t&&!(x===x1&&c>=T.TOGGLE))throw Error(`track blocked at ${x},${y} by ${c}`)}
    if(this.t[y*this.w+x2]===T.EMPTY)this.put(x2,y,T.CHUTE)}
  down(x,y1,y2){for(let y=y1;y<=y2;y++){const i=y*this.w+x,c=this.t[i];
      if(c===T.EMPTY)this.put(x,y,T.CHUTE);else if(c===T.L||c===T.R)this.put(x,y,T.CROSS)}}
}

/* ---- pieces of machine, used by the lessons and by the computer ---- */

// Copy: read `from` without disturbing it, push `to` to the same side. 3 wide, 3 high, centre x.
function copyBit(b,x,y,from,to){
  b.put(x,y,T.GATE,from);b.put(x-1,y,T.CHUTE);b.put(x+1,y,T.CHUTE);
  if(to>=0){b.put(x-1,y+1,T.PUSH,to,0);b.put(x+1,y+1,T.PUSH,to,1)}
  b.put(x-1,y+2,T.R);b.put(x,y+2,T.CHUTE);b.put(x+1,y+2,T.L);
}
// Add one bit. Lane x carries 0, lane x+2 carries 1. minus: one crossed belt turns it into a subtractor.
// first: the lowest bit, where nobody can arrive with a carry yet.
function addBit(b,x,y,from,to,minus,first){
  b.put(x-1,y,T.CHUTE);b.put(x,y,T.GATE,from);b.put(x+1,y,T.CHUTE);
  if(!first){b.put(x+2,y,T.GATE,from);b.put(x+3,y,T.CHUTE);b.put(x+3,y+1,T.L)}
  b.put(x-1,y+1,T.R);b.put(x,y+1,T.CHUTE);b.put(x+1,y+1,T.TOGGLE,to,0,minus?1:0);b.put(x+2,y+1,T.CHUTE);
}
// Count one: a toggle that hands the marble on when it was already 1.
function countBit(b,x,y,g){
  b.put(x,y,T.TOGGLE,g);b.put(x-1,y,T.CHUTE);b.put(x+1,y,T.CHUTE);
  b.put(x-1,y+1,T.CHUTE);b.put(x,y+1,T.CHUTE);b.put(x+1,y+1,T.L);
}

/* ---- the computer ---- */
const OPS=['HLT','JMP','JC','STA','LDA','ADD','SUB','OUT'];
function computer(){
  const b=new Board(125,64);b.strict=true;
  const L={mem:[],bus:[],acc:[],mar:[],pc:[],op:[],phase:[]};
  for(let i=0;i<8;i++)L.acc.push(b.link('sum, bit '+i,'acc',{bit:i}));
  for(let i=0;i<8;i++)L.bus.push(b.link('messenger, bit '+i,'bus',{bit:i}));
  for(let i=0;i<4;i++)L.pc.push(b.link('place, bit '+i,'pc',{bit:i}));
  for(let i=0;i<4;i++)L.mar.push(b.link('address, bit '+i,'mar',{bit:i}));
  for(let i=0;i<3;i++)L.op.push(b.link('order, bit '+i,'op',{bit:i}));
  L.rw=b.link('read or write','ctl');L.c=b.link('spill','ctl');
  for(let i=0;i<3;i++)L.phase.push(b.link('four beats','ctl'));
  for(let w=0;w<16;w++){L.mem.push([]);for(let i=0;i<8;i++)L.mem[w].push(b.link(`drawer ${w}, bit ${i}`,'mem',{bit:i,word:w}))}
  const fork=(x,y,l,r,g,m=0)=>{b.put(x,y,T.GATE,g,0,m);b.across(x-1,l,y);b.across(x+1,r,y)};

  // four beats: fetch, unpack, look, act
  b.put(75,0,T.CHUTE);
  b.put(75,1,T.TOGGLE,L.phase[0]);b.across(74,50,1);b.across(76,101,1);
  b.put(50,2,T.TOGGLE,L.phase[1]);b.across(49,42,2);b.across(51,53,2);
  b.put(101,2,T.TOGGLE,L.phase[2]);b.put(100,2,T.CHUTE);b.put(102,2,T.CHUTE);

  // beat 1: address := place, place + 1
  b.down(42,3,3);
  for(let k=0;k<4;k++)copyBit(b,42,4+3*k,L.pc[k],L.mar[k]);
  for(let k=0;k<4;k++)countBit(b,42,16+2*k,L.pc[k]);
  b.across(41,47,24);
  // beat 3 comes straight down
  b.down(53,3,22);b.across(53,47,23);
  b.put(47,25,T.PUSH,L.rw,0);b.put(49,25,T.PUSH,L.rw,1);
  b.put(47,26,T.R);b.put(49,26,T.L);b.put(48,26,T.CHUTE);

  // the order tree
  b.down(100,3,36);b.down(102,3,3);
  fork(102,4,86,111,L.op[2]);b.down(86,5,5);b.down(111,5,5);
  fork(86,6,82,90,L.op[1]);fork(111,6,106,117,L.op[1]);
  for(const x of[82,90,106,117])b.down(x,7,7);
  fork(82,8,80,84,L.op[0]);fork(90,8,88,92,L.op[0]);fork(106,8,104,108,L.op[0]);fork(117,8,114,120,L.op[0]);
  b.put(80,8,T.CUP);
  // jumps: place := address
  b.down(84,9,10);b.down(88,9,9);
  fork(88,10,84,97,L.c,1);
  for(let k=0;k<4;k++)copyBit(b,84,11+3*k,L.mar[k],L.pc[k]);
  b.across(84,97,23);b.down(97,11,61);
  // store
  b.across(92,58,9);b.down(58,10,23);b.across(58,49,24);

  // the address tree and the sixteen drawers
  const y0=37;
  for(let l=0;l<4;l++){const n=1<<l,gap=96/n;
    for(let j=0;j<n;j++){const x=gap*j+gap/2;fork(x,27+2*l,x-gap/4,x+gap/4,L.mar[3-l]);
      b.down(x-gap/4,28+2*l,28+2*l);b.down(x+gap/4,28+2*l,28+2*l)}}
  for(let w=0;w<16;w++){const x=6*w+1;
    fork(x+2,35,x+1,x+4,L.rw);b.down(x+1,36,36);b.down(x+4,36,36);
    for(let i=0;i<8;i++){copyBit(b,x+1,y0+3*i,L.mem[w][i],L.bus[i]);copyBit(b,x+4,y0+3*i,L.acc[i],L.mem[w][i])}
    b.down(x+1,61,61);b.down(x+4,61,61)}

  // the sums
  for(const x of[104,108,114,120])b.down(x,9,36);
  for(let i=0;i<8;i++){const y=y0+3*i;
    copyBit(b,100,y,L.bus[i],i<4?L.mar[i]:i<7?L.op[i-4]:-1);
    copyBit(b,104,y,L.bus[i],L.acc[i]);
    addBit(b,108,y,L.bus[i],L.acc[i],false,!i);b.put(108,y+2,T.CHUTE);b.put(110,y+2,T.CHUTE);
    addBit(b,114,y,L.bus[i],L.acc[i],true,!i);b.put(114,y+2,T.CHUTE);b.put(116,y+2,T.CHUTE);
    b.put(120,y,T.GATE,L.acc[i]);b.put(119,y,T.CHUTE);b.put(121,y,T.CHUTE);
    b.put(119,y+1,T.CHUTE);b.put(121,y+1,T.BELL,-1,i);
    b.put(119,y+2,T.R);b.put(120,y+2,T.CHUTE);b.put(121,y+2,T.L);
  }
  for(const x of[108,114]){b.put(x,61,T.PUSH,L.c,0);b.put(x+2,61,T.PUSH,L.c,1)}
  b.down(100,61,61);b.down(104,61,61);b.put(120,61,T.FEED);
  for(let x=1;x<123;x++)b.put(x,62,T.R);b.put(123,62,T.CHUTE);b.put(123,63,T.CHUTE);

  // where the rods run up and down, so that they stay behind free columns
  const trunk=(a,f,off)=>a.forEach((g,i)=>{b.links[g].trunk=f(i);if(off!==undefined)b.links[g].off=off});
  trunk(L.bus,()=>98.5);trunk(L.acc,()=>118.5);trunk(L.mar,i=>98.12+.25*i);trunk(L.op,i=>102.25+.25*i);trunk(L.pc,i=>63+.6*i);
  trunk([L.rw],()=>48.5);trunk([L.c],()=>112.5);
  const num=a=>a.reduce((n,g,i)=>n|b.s[g]<<i,0),set=(a,n)=>a.forEach((g,i)=>{b.s[g]=n>>i&1});
  return {board:b,L,hopper:75,
    get acc(){return num(L.acc)},get bus(){return num(L.bus)},get pc(){return num(L.pc)},get mar(){return num(L.mar)},
    get op(){return num(L.op)},get carry(){return b.s[L.c]},
    // which beat the next marble plays: 0 fetch, 1 unpack, 2 look, 3 act
    get beat(){const r=b.s[L.phase[0]];return r?(b.s[L.phase[2]]?3:1):(b.s[L.phase[1]]?2:0)},
    word:w=>num(L.mem[w]),setWord:(w,n)=>set(L.mem[w],n),
    load(p){b.s.fill(0);for(let w=0;w<16;w++)set(L.mem[w],p[w]||0)}};
}

/* The same machine as ordinary code, to check the marbles against. */
function reference(p){
  const m=Uint8Array.from({length:16},(_,i)=>p[i]||0);let acc=0,pc=0,c=0,halted=false,n=0;const out=[];
  return {m,out,get acc(){return acc},get pc(){return pc},get c(){return c},get halted(){return halted},get n(){return n},
    step(){if(halted)return;const w=m[pc],a=w&15;pc=pc+1&15;n++;let r;
      switch(w>>4&7){case 0:halted=true;break;case 1:pc=a;break;case 2:if(c)pc=a;break;case 3:m[a]=acc;break;
        case 4:acc=m[a];break;case 5:r=acc+m[a];c=+(r>255);acc=r&255;break;case 6:r=acc-m[a];c=+(r<0);acc=r&255;break;case 7:out.push(acc)}}};
}
// "LDA 13" or "13" to a number
const word=s=>{const p=String(s).trim().toUpperCase().split(/\s+/),k=OPS.indexOf(p[0]);return k<0?(+p[0]||0)&255:k<<4|(+p[1]||0)&15};
const assemble=l=>Array.from({length:16},(_,i)=>word(l[i]||0));

const api={Board,T,DOWN,LEFT,RIGHT,OPS,copyBit,addBit,countBit,computer,reference,assemble,word};
if(typeof module!=='undefined')module.exports=api;else root.Marbles=api;
})(typeof self!=='undefined'?self:this);
