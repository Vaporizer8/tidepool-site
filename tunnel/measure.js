// Offline check: node measure.js W H D Re steps  -> one JSON line (Strouhal, drag, lift amplitude, speed)
const L = require('./lbm.js');
const [W,H,D,Re,steps]=process.argv.slice(2).map(Number);
const t=new L.Tunnel(W,H,{Re,D});
const cx=Math.round(W*0.22), cy=H/2+0.3;
const inside=L.shapes.cylinder(cx,cy,D);
for(let y=0;y<H;y++)for(let x=0;x<W;x++) if(inside(x+0.5,y+0.5)) t.solid[y*W+x]=1;
t.build();
const cl=[],cd=[];const t0=Date.now();
for(let s=0;s<steps;s++){t.step(); if(s%5==0){const c=t.coeffs();cl.push(c.cl);cd.push(c.cd);}}
const ms=Date.now()-t0;
const T=L.period(cl)*5;
const half=cl.slice(cl.length>>1);let mx=-1e9,mn=1e9;for(const v of half){mx=Math.max(mx,v);mn=Math.min(mn,v)}
const cdm=cd.slice(cd.length>>1).reduce((a,b)=>a+b)/(cd.length>>1);
console.log(JSON.stringify({Re,D,H,MLUPS:(W*H*steps/ms/1e3).toFixed(1),St:T?(D/(0.1*T)).toFixed(4):0,will:L.williamson(Re).toFixed(4),clAmp:((mx-mn)/2).toFixed(4),cd:cdm.toFixed(3)}));
