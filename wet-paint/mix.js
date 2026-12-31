// The colour of paint, on the CPU: the same sums as the shader, for swatches, recipes and tests.
// A mix is an array of 12 amounts: the eleven paints and, last, clear medium (which does nothing but thin).
(function(root){
const P=(typeof module!=='undefined'?require('./pigments.js').PAINT:PAINT);
const N=P.paints.length,NB=P.bands.length;
const OPT=5;                      // how much optical depth one unit of thickness has (my choice, one number for all paints)
const inner=R=>{const x=(R-P.K0)/(1-P.K0);return x/((1-P.K2)+P.K2*x)};
const outer=R=>(1-P.K2)*R/(1-P.K2*R);   // seen through a varnish: no surface glare added
// Kubelka–Munk for a layer of thickness t over ground g (inside reflectances); t=Infinity for a solid lump
function spectrum(a,g,t){
 let sum=0;for(let i=0;i<=N;i++)sum+=a[i]||0;
 const out=new Float64Array(NB);if(!sum&&!g)return out;
 for(let j=0;j<NB;j++){
  let k=0,s=0;for(let i=0;i<N;i++)if(a[i]){k+=a[i]*P.paints[i].K[j];s+=a[i]*P.paints[i].S[j]}
  if(t===undefined||t===Infinity||!g){const r=s>0?k/s:1e9;out[j]=s>0?1/(1+r+Math.sqrt(r*r+2*r)):0;continue}
  const f=t*OPT/(sum||1);k*=f;s*=f;
  const q=Math.sqrt(k*(k+2*s)),c=q<1e-3?1:q/Math.tanh(q);
  out[j]=(s-g[j]*(k+s-c))/(k+s-g[j]*s+c);
 }
 return out}
const enc=x=>{x=Math.max(0,Math.min(1,x));return x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055};
const dec=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
function light(R,lamp){const W=P.lamps[lamp||'day'],o=[0,0,0];for(let j=0;j<NB;j++){const r=outer(R[j]);for(let c=0;c<3;c++)o[c]+=r*W[j][c]}return o}
const hex=l=>'#'+l.map(v=>Math.round(enc(v)*255).toString(16).padStart(2,'0')).join('');
const unhex=h=>[1,3,5].map(i=>dec(parseInt(h.slice(i,i+2),16)/255));
const colour=(a,lamp)=>hex(light(spectrum(a),lamp));
function lab(l){const x=(.4124*l[0]+.3576*l[1]+.1805*l[2])/.9505,y=.2126*l[0]+.7152*l[1]+.0722*l[2],z=(.0193*l[0]+.1192*l[1]+.9505*l[2])/1.089;
 const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;return[116*f(y)-16,500*(f(x)-f(y)),200*(f(y)-f(z))]}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// what a screen does with the same amounts: average the finished colours
const solid=P.paints.map((p,i)=>light(spectrum(P.paints.map((_,k)=>+(k===i)))).map(enc));
function screen(a){let s=0,o=[0,0,0];for(let i=0;i<N;i++){s+=a[i]||0;for(let c=0;c<3;c++)o[c]+=(a[i]||0)*solid[i][c]}return'#'+o.map(v=>Math.round(v/(s||1)*255).toString(16).padStart(2,'0')).join('')}
// closest mix of at most three paints to a linear sRGB colour
function recipe(target){
 const T=lab(target);let best=[1e9];
 const cost=(ids,w)=>{const a=new Array(N+1).fill(0);ids.forEach((id,k)=>a[id]=Math.exp(w[k]));return dist(lab(light(spectrum(a))),T)};
 const tries=[];
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++)for(let k=j+1;k<N;k++){
  const ids=[i,j,k];let w=[0,0,0],c=cost(ids,w);
  for(let step=2.4;step>.5;step*=.6)for(let r=0;r<2;r++)for(let d=0;d<3;d++)for(const s of[step,-step]){const v=w.slice();v[d]+=s;const e=cost(ids,v);if(e<c){c=e;w=v}}
  tries.push([c,ids,w])}
 tries.sort((a,b)=>a[0]-b[0]);
 for(let [c,ids,w] of tries.slice(0,40)){
  for(let step=1;step>.01;step*=.72)for(let r=0;r<2;r++)for(let d=0;d<3;d++)for(const s of[step,-step]){const v=w.slice();v[d]+=s;const e=cost(ids,v);if(e<c){c=e;w=v}}
  if(c<best[0]-.1)best=[c,ids,w]}
 const a=new Array(N+1).fill(0),m=Math.max(...best[2]);best[1].forEach((id,k)=>{const v=Math.exp(best[2][k]-m);if(v>.004)a[id]=v});
 return{mix:a,off:best[0]}}
const api={P,N,NB,OPT,inner,outer,spectrum,light,hex,unhex,colour,screen,solid,lab,dist,recipe,enc,dec};
if(typeof module!=='undefined')module.exports=api;else root.MIX=api;
})(this);
