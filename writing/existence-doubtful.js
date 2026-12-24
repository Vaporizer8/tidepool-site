// The search figure in "Existence doubtful". Runs in the page and in Node.
// A rectangle of sea holds an island with probability 1/2. If it is there, it lies near the reported
// position: the latitude is good, the longitude is not. Every day at sea sweeps one daylight strip.
(function(root){
const W=320,H=160,C=2;               // nautical miles, and miles per cell
const NX=W/C,NY=H/C,SX=55,SY=14;     // spread of the true position round the report, miles
const DAY=60;                        // miles sailed in daylight (12 h at 5 knots)
const WEATHER=[{k:'clear',r:18,p:.4},{k:'haze',r:8,p:.35},{k:'fog',r:2,p:.25}];
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const prior=new Float64Array(NX*NY);
{let s=0;for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const x=(i+.5)*C-W/2,y=(j+.5)*C-H/2;
  s+=prior[j*NX+i]=Math.exp(-x*x/(2*SX*SX)-y*y/(2*SY*SY))}
 for(let k=0;k<prior.length;k++)prior[k]/=s}
// Is (px,py) within r of the day's strip centred on (x,y)?
function inside(px,py,x,y,r){const dx=Math.max(0,Math.abs(px-x)-DAY/2),dy=py-y;return dx*dx+dy*dy<=r*r}
const clampX=x=>Math.max(DAY/2,Math.min(W-DAY/2,x));
function create(seed){
  const R=rng(seed),g={left:Float64Array.from(prior),days:[],real:R()<.5,found:false,spot:null};
  if(g.real){let u=R(),k=0;while(k<prior.length-1&&(u-=prior[k])>0)k++;g.spot={x:(k%NX+.5)*C,y:(Math.floor(k/NX)+.5)*C}}
  // Bayes: "unsearched" is the share of the prior no lookout has covered yet.
  g.unsearched=()=>{let s=0;for(const v of g.left)s+=v;return s};
  g.chance=()=>{if(g.found)return 1;const u=g.unsearched();return u/(1+u)};   // 0.5u / (0.5u + 0.5)
  g.sail=(x,y)=>{x=clampX(x);let u=R(),w=WEATHER[WEATHER.length-1];for(const c of WEATHER){if(u<c.p){w=c;break}u-=c.p}
    for(let j=0;j<NY;j++)for(let i=0;i<NX;i++)if(inside((i+.5)*C,(j+.5)*C,x,y,w.r))g.left[j*NX+i]=0;
    if(g.real&&inside(g.spot.x,g.spot.y,x,y,w.r))g.found=true;
    const d={x,y,w:w.k,r:w.r};g.days.push(d);return d};
  // The strip that would cover most of what is left, if the day turned out clear.
  g.best=()=>{let b=-1,at=null;for(let y=4;y<H;y+=6)for(let x=DAY/2;x<=W-DAY/2;x+=10){let s=0;
    const i0=Math.max(0,Math.floor((x-DAY/2-18)/C)),i1=Math.min(NX,Math.ceil((x+DAY/2+18)/C));
    for(let j=0;j<NY;j++){const cy=(j+.5)*C;if(Math.abs(cy-y)>18)continue;for(let i=i0;i<i1;i++){const v=g.left[j*NX+i];if(v&&inside((i+.5)*C,cy,x,y,18))s+=v}}
    if(s>b){b=s;at={x,y}}}return at};
  return g}
const api={W,H,C,NX,NY,DAY,prior,create};
if(typeof module!=='undefined')module.exports=api;else root.Search=api;
})(this);
