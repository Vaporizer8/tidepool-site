// Abelian sandpile on a w×h grid of the square lattice. Cells off the grid are the sink:
// grains toppled over the edge are lost. Heights live in an Int32Array, row-major.
// Every function here is order-free by Dhar's abelian property, so we topple in whatever
// order is fastest and still get the one true answer.
(function(root){
'use strict';

// Stabilize in place with a work stack and batch toppling (a cell holding v ≥ 4 topples
// floor(v/4) times at once). Returns the total number of single topplings.
// If odo (Float64Array, same size) is given, each cell's topplings are added to it.
function stabilize(g,w,h,odo){
  const n=w*h;let stack=new Int32Array(Math.max(1024,n)),sp=0,total=0;
  for(let i=0;i<n;i++)if(g[i]>=4)stack[sp++]=i;
  const push=j=>{if(sp>=stack.length){const s=new Int32Array(stack.length*2);s.set(stack);stack=s;}stack[sp++]=j;};
  while(sp>0){
    const i=stack[--sp],v=g[i];if(v<4)continue;
    const q=v>>2;g[i]=v&3;total+=q;if(odo)odo[i]+=q;
    const x=i%w,y=(i-x)/w;
    if(x>0){const j=i-1,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)push(j);}
    if(x<w-1){const j=i+1,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)push(j);}
    if(y>0){const j=i-w,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)push(j);}
    if(y<h-1){const j=i+w,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)push(j);}
    if(g[i]>=4)push(i);
  }
  return total;
}

// One generation of parallel toppling: every unstable cell topples once (single topplings,
// as in the 1987 rules). For animating a small avalanche wave by wave. Uses scratch d.
// Returns how many cells toppled this generation.
function wave(g,w,h,d,odo){
  const n=w*h;let c=0;d.fill(0);
  for(let i=0;i<n;i++)if(g[i]>=4){
    c++;d[i]-=4;if(odo)odo[i]++;
    const x=i%w;
    if(x>0)d[i-1]++;if(x<w-1)d[i+1]++;if(i>=w)d[i-w]++;if(i<n-w)d[i+w]++;
  }
  if(c)for(let i=0;i<n;i++)g[i]+=d[i];
  return c;
}

// Parallel batch sweep (each unstable cell gives floor(v/4) to each neighbour), restricted to
// the box [x0,x1)×[y0,y1). Used to animate the big heap. Returns cells that toppled.
function sweep(g,w,h,d,x0,y0,x1,y1){
  let c=0;
  for(let y=y0;y<y1;y++)for(let x=x0,i=y*w+x0;x<x1;x++,i++){const v=g[i];if(v>=4){const q=v>>2;c++;d[i]-=q*4;
    if(x>0)d[i-1]+=q;if(x<w-1)d[i+1]+=q;if(y>0)d[i-w]+=q;if(y<h-1)d[i+w]+=q;}}
  if(c){const ya=Math.max(0,y0-1),yb=Math.min(h,y1+1),xa=Math.max(0,x0-1),xb=Math.min(w,x1+1);
    for(let y=ya;y<yb;y++)for(let x=xa,i=y*w+xa;x<xb;x++,i++)if(d[i]){g[i]+=d[i];d[i]=0;}}
  return c;
}

// The identity of the sandpile group of the w×h grid: (6 − (6)°)°, where 6 is the pile with
// six grains everywhere and ° means "stabilize". (Both 6 and 6 − 6° are in the same class
// mod the Laplacian as the identity's preimage; the result is recurrent because it is the
// stabilization of a pile with at least 3 everywhere.)
function identity(w,h){
  const n=w*h,a=new Int32Array(n).fill(6);stabilize(a,w,h);
  const e=new Int32Array(n);for(let i=0;i<n;i++)e[i]=6-a[i];
  stabilize(e,w,h);return e;
}

// Burning test (Dhar): a stable pile is recurrent iff adding one grain per edge that touches
// the sink makes every cell topple exactly once.
function isRecurrent(g,w,h){
  const n=w*h,b=Int32Array.from(g);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;b[i]+=(x==0)+(x==w-1)+(y==0)+(y==h-1);}
  const odo=new Float64Array(n);stabilize(b,w,h,odo);
  for(let i=0;i<n;i++)if(odo[i]!==1)return false;
  return true;
}

function add(a,b){const c=new Int32Array(a.length);for(let i=0;i<a.length;i++)c[i]=a[i]+b[i];return c;}
function same(a,b){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}


// A heap of N grains on one cell of the infinite grid has the symmetry of the square, so we
// only keep the quadrant x ≥ 0, y ≥ 0 (an m×m array; cell (0,0) is the centre). Cell (1,y)
// stands for itself and its mirror (−1,y), so when it topples, (0,y) gets grains from both.
// The heap must not reach the far edge (choose m from heapRadius). bg is a background height
// added everywhere before the heap starts (0, 1 or 2).
function heapRadius(N,bg){return Math.ceil(Math.sqrt(N/((2.13-(bg||0)*0.98)*Math.PI))*1.08)+6;}
function sweepQuad(g,m,d,r){ // one parallel batch sweep over the box [0,r]²; returns cells toppled
  let c=0;const R=Math.min(r,m-2);
  for(let y=0;y<=R;y++)for(let x=0,i=y*m;x<=R;x++,i++){const v=g[i];if(v>=4){const q=v>>2;c++;d[i]-=q*4;
    d[i+1]+=q;d[i+m]+=q;
    if(x>0)d[i-1]+=(x==1?2*q:q);
    if(y>0)d[i-m]+=(y==1?2*q:q);}}
  if(c){const Rb=Math.min(R+1,m-1);for(let y=0;y<=Rb;y++)for(let x=0,i=y*m;x<=Rb;x++,i++)if(d[i]){g[i]+=d[i];d[i]=0;}}
  return c;
}
function stabilizeQuad(g,m){ // same rules with a work stack: fastest way to the final heap
  let stack=new Int32Array(1<<16),sp=0;
  const push=j=>{if(sp>=stack.length){const s=new Int32Array(stack.length*2);s.set(stack);stack=s;}stack[sp++]=j;};
  for(let i=0;i<m*m;i++)if(g[i]>=4)push(i);
  const give=(j,q)=>{const o=g[j];g[j]=o+q;if(o<4&&o+q>=4)push(j);};
  while(sp>0){const i=stack[--sp],v=g[i];if(v<4)continue;const q=v>>2;g[i]=v&3;
    const x=i%m,y=(i-x)/m;
    if(x<m-1)give(i+1,q);if(y<m-1)give(i+m,q);
    if(x>0)give(i-1,x==1?2*q:q);if(y>0)give(i-m,y==1?2*q:q);
    if(g[i]>=4)push(i);}
}

// Drop one grain on square i and stabilize. mark/gen (optional): mark[j]=gen for every square
// that toppled, so the caller can count the avalanche's area without clearing an array.
// Returns {t: topplings, a: squares that toppled, lost: grains that left the grid}.
let _st=new Int32Array(4096);
function drop(g,w,h,i,mark,gen){
  g[i]++;if(g[i]<4)return {t:0,a:0,lost:0};
  let sp=0,t=0,a=0,lost=0;_st[sp++]=i;
  while(sp>0){const k=_st[--sp],v=g[k];if(v<4)continue;const q=v>>2;g[k]=v&3;t+=q;
    if(mark&&mark[k]!==gen){mark[k]=gen;a++;}
    const x=k%w,y=(k-x)/w;
    if(sp+5>_st.length){const s2=new Int32Array(_st.length*2);s2.set(_st);_st=s2;}
    if(x>0){const j=k-1,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)_st[sp++]=j;}else lost+=q;
    if(x<w-1){const j=k+1,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)_st[sp++]=j;}else lost+=q;
    if(y>0){const j=k-w,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)_st[sp++]=j;}else lost+=q;
    if(y<h-1){const j=k+w,o=g[j];g[j]=o+q;if(o<4&&o+q>=4)_st[sp++]=j;}else lost+=q;
  }
  return {t,a,lost};
}
// log10 of the number of recurrent piles on the w×h grid = log10 det(reduced Laplacian),
// from the Laplacian's eigenvalues 4 − 2cos(πi/(w+1)) − 2cos(πj/(h+1)).
function log10Count(w,h){let s=0;for(let i=1;i<=w;i++)for(let j=1;j<=h;j++)s+=Math.log10(4-2*Math.cos(Math.PI*i/(w+1))-2*Math.cos(Math.PI*j/(h+1)));return s;}

const api={drop,log10Count,heapRadius,sweepQuad,stabilizeQuad,stabilize,wave,sweep,identity,isRecurrent,add,same};
if(typeof module!=='undefined')module.exports=api;else root.Sand=api;
})(this);
