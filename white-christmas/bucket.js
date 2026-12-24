// A snow bucket: guesses whether snow lies at 9 in the morning from daily temperature and precipitation.
// Works in the page (window.Bucket) and in Node (module.exports).
(function(root){
// Tuned on December-February mornings at De Bilt, 1956-2026 (random search on the critical success index).
const FIT={c:2.54,w:.41,m:3.52,b:.06,r:.37,f:.4,h:1.4};
// The same search on only the winters ending in an even or an odd year, to see how much the answer depends on the tuning.
const EVEN={c:1.48,w:2.89,m:3.23,b:1.15,r:.53,f:.36,h:1.65},ODD={c:1.85,w:.28,m:3.2,b:.2,r:.085,f:.49,h:1.46};
// T: daily mean in degC, P: mm, shift(i): degC added on day i. Returns 1 for each morning with cover.
function run(T,P,p,shift){
  const N=T.length,out=new Uint8Array(N);let S=0; // S: snow on the ground, mm of water
  const step=(t,pr,f)=>{
    const snow=Math.max(0,Math.min(1,(p.c+p.w-t)/(2*p.w)));       // share of the precipitation that falls as snow
    S+=pr*snow*f;
    S-=Math.min(S,f*(p.m*Math.max(0,t-p.b)+p.r*pr*(1-snow)));     // melt by warmth, and by rain
  };
  for(let i=0;i<N;i++){const t=T[i]+(shift?shift(i):0);step(t,P[i],p.f);out[i]=S>p.h?1:0;step(t,P[i],1-p.f);}
  return out;
}
const api={FIT,EVEN,ODD,run};
if(typeof module!=='undefined')module.exports=api;else root.Bucket=api;
})(this);
