// The cat: a skeleton you can bend, a set of weights hung on it, and one law.
// Nothing here knows how a cat should turn. It only knows that its total spin is zero.
// Runs in the browser (window.Cat) and in Node (require('./cat.js')).
(function(root){
'use strict';
// ---- 3×3 matrices (row major) and vectors
const mul=(A,B)=>{const C=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[3*i+j]=A[3*i]*B[j]+A[3*i+1]*B[3+j]+A[3*i+2]*B[6+j];return C};
const app=(A,v)=>[A[0]*v[0]+A[1]*v[1]+A[2]*v[2],A[3]*v[0]+A[4]*v[1]+A[5]*v[2],A[6]*v[0]+A[7]*v[1]+A[8]*v[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const tr=A=>[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]];
const ID=[1,0,0,0,1,0,0,0,1];
function rot(x,y,z){ // rotation vector to matrix
  const a=Math.hypot(x,y,z);if(a<1e-12)return ID.slice();
  x/=a;y/=a;z/=a;const c=Math.cos(a),s=Math.sin(a),k=1-c;
  return [c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k];
}
const clamp=(x,a,b)=>x<a?a:x>b?b:x;

// ---- the shape of the cat
// u,v   how far the spine is bent, in radians: u towards its right side (+z), v towards its belly
// tw    twist: how far the chest is turned relative to the hips, about the long axis
// f,r   front and rear legs: 0 tucked in, 1 stretched out
// tc,tp tail: how far it leans off the line of the back, and which way round it points
const REST={u:0,v:0,tw:0,f:.62,r:.62,tc:.55,tp:0};
const HALF=.15,NS=8;               // half the length of the back in metres; pieces of back
const bendAt=s=>{const t=clamp(s/.125,-1,1);return .5*(1.5*t-.5*t*t*t)};       // -½ … ½ along the back
const twistAt=s=>{const t=clamp((s-.035)/.095,-1,1);return .5*(1.5*t-.5*t*t*t)}; // mostly in the chest end
const LEG={
  f:{s:.118,y:-.012,z:.030,len:[.082,.084,.034],out:[-14,7,55],tuck:[-62,100,40],rad:[.021,.0130,.0095,.0095]},
  r:{s:-.125,y:-.006,z:.031,len:[.086,.086,.062],out:[16,-22,14],tuck:[88,-62,72],rad:[.030,.0160,.0090,.0095]}};
const TAILN=7,TAILL=.036;
const D=Math.PI/180;

// Every bone is {o: where it starts, R: which way it faces}; the same list in the same order for any shape.
function pose(q){
  const g=Math.hypot(q.u,q.v),nz=g?-q.v/g:0,ny=g?-q.u/g:0; // bend axis: x × (0,-v,u)/g = (0,-u,-v)/g
  const bend=s=>{const a=g*bendAt(s);return rot(0,ny*a,nz*a)};
  const frame=s=>mul(bend(s),rot(q.tw*twistAt(s),0,0));
  // the line of the back, walked outwards from its middle
  const line=s=>{const n=16,h=s/n;let p=[0,0,0];for(let i=0;i<n;i++){const B=bend((i+.5)*h);p=[p[0]+B[0]*h,p[1]+B[3]*h,p[2]+B[6]*h]}return p};
  const bones=[];
  for(let i=0;i<NS;i++){const s=-HALF+(i+.5)*2*HALF/NS;bones.push({o:line(s),R:frame(s)})}
  const cf=frame(HALF),cp=line(HALF);
  bones.push({o:cp,R:mul(cf,rot(0,0,.42))});                                  // neck
  const nk=bones[NS];
  bones.push({o:add(cp,app(nk.R,[.062,0,0])),R:mul(cf,rot(0,0,-.10))});      // head
  for(const k of ['f','r'])for(const side of [1,-1]){
    const L=LEG[k],e=q[k],F=frame(L.s);
    let o=add(line(L.s),app(F,[0,L.y,side*L.z]));
    const S=mul(F,rot(-side*(.05+.10*e),0,0));
    for(let j=0;j<3;j++){
      const a=(L.tuck[j]+(L.out[j]-L.tuck[j])*e)*D,R=mul(S,rot(0,0,a));
      bones.push({o,R});o=add(o,app(R,[0,-L.len[j],0]));
    }
  }
  const tf=frame(-HALF);let o=add(line(-HALF),app(tf,[-.012,.018,0]));
  for(let i=0;i<TAILN;i++){
    const a=q.tc*(.75+.5*i/(TAILN-1));
    const R=mul(tf,rot(0,a*Math.sin(q.tp),-a*Math.cos(q.tp)));               // tips -x towards (0,cos,sin)
    bones.push({o,R});o=add(o,app(R,[-TAILL,0,0]));
  }
  return bones;
}

// ---- the weights (kilograms, metres). My own round numbers for a 4 kg cat.
const pts=[]; // [bone, x,y,z, mass]
(function(){
  const ring=(b,x,r,m)=>{for(let i=0;i<6;i++){const a=i*Math.PI/3;pts.push([b,x,r*Math.SQRT1_2*Math.cos(a),r*Math.SQRT1_2*Math.sin(a),m/6])}};
  const rad=[.050,.052,.049,.046,.047,.051,.054,.050],mass=[.42,.44,.41,.38,.24,.25,.25,.21];
  for(let i=0;i<NS;i++)ring(i,0,rad[i],mass[i]);
  ring(NS,.03,.034,.12);
  ring(NS+1,.012,.040,.14);ring(NS+1,.050,.036,.14);
  const leg=(b,L,m)=>{for(let j=0;j<3;j++)for(const t of [.2,.8])pts.push([b+j,0,-L.len[j]*t,0,m[j]/2])};
  leg(10,LEG.f,[.075,.040,.015]);leg(13,LEG.f,[.075,.040,.015]);
  leg(16,LEG.r,[.215,.080,.035]);leg(19,LEG.r,[.215,.080,.035]);
  for(let i=0;i<TAILN;i++)pts.push([22+i,-TAILL/2,0,0,.08/TAILN]);
})();
const MASS=pts.reduce((s,p)=>s+p[4],0);

// where every weight is, measured from the cat's centre of mass
function weigh(q){
  const B=pose(q),P=new Float64Array(pts.length*3);let cx=0,cy=0,cz=0;
  for(let i=0;i<pts.length;i++){const p=pts[i],b=B[p[0]],w=app(b.R,[p[1],p[2],p[3]]);
    const x=P[3*i]=w[0]+b.o[0],y=P[3*i+1]=w[1]+b.o[1],z=P[3*i+2]=w[2]+b.o[2];cx+=x*p[4];cy+=y*p[4];cz+=z*p[4]}
  cx/=MASS;cy/=MASS;cz/=MASS;
  for(let i=0;i<pts.length;i++){P[3*i]-=cx;P[3*i+1]-=cy;P[3*i+2]-=cz}
  P.com=[cx,cy,cz];return P;
}
function solve3(a,b,c,d,e,f,v){ // symmetric [[a,b,c],[b,d,e],[c,e,f]] x = v
  const A=d*f-e*e,B=c*e-b*f,C=b*e-c*d,det=a*A+b*B+c*C;
  return [(A*v[0]+B*v[1]+C*v[2])/det,(B*v[0]+(a*f-c*c)*v[1]+(b*c-a*e)*v[2])/det,(C*v[0]+(b*c-a*e)*v[1]+(a*d-b*b)*v[2])/det];
}
// The one law. Between two shapes the parts of the cat move and carry some spin. The whole cat
// has to turn by exactly the amount that cancels it. No time appears anywhere.
function recoil(P0,P1,masses){
  let lx=0,ly=0,lz=0,a=0,b=0,c=0,d=0,e=0,f=0;
  for(let i=0;i<P0.length/3;i++){const m=masses?masses[i]:pts[i][4],j=3*i;
    const x=(P0[j]+P1[j])/2,y=(P0[j+1]+P1[j+1])/2,z=(P0[j+2]+P1[j+2])/2,dx=P1[j]-P0[j],dy=P1[j+1]-P0[j+1],dz=P1[j+2]-P0[j+2];
    lx+=m*(y*dz-z*dy);ly+=m*(z*dx-x*dz);lz+=m*(x*dy-y*dx);
    a+=m*(y*y+z*z);d+=m*(x*x+z*z);f+=m*(x*x+y*y);b-=m*x*y;c-=m*x*z;e-=m*y*z}
  return solve3(a,b,c,d,e,f,[-lx,-ly,-lz]);
}
const KEYS=['u','v','tw','f','r','tc','tp'];
const mix=(a,b,t)=>{const q={};for(const k of KEYS)q[k]=a[k]+(b[k]-a[k])*t;return q};
const dist=(a,b)=>Math.max(Math.hypot(a.u-b.u,a.v-b.v),Math.abs(a.tw-b.tw),Math.abs(a.f-b.f)*.8,Math.abs(a.r-b.r)*.8,Math.abs(a.tp-b.tp)*.5,Math.abs(a.tc-b.tc));

// A cat in mid-air: a shape, and which way the whole of it faces.
class Falling{
  constructor(R){this.q=Object.assign({},REST);this.R=R||rot(Math.PI,0,0);this.P=weigh(this.q);this.turn=0;this.step=.03}
  to(q){ // change shape; the turn follows
    q=Object.assign({},this.q,q);const n=Math.max(1,Math.ceil(dist(this.q,q)/this.step)),from=this.q;
    for(let i=1;i<=n;i++){const s=mix(from,q,i/n),P=weigh(s),w=recoil(this.P,P),before=roll(this.R);
      this.R=mul(this.R,rot(w[0],w[1],w[2]));this.P=P;let d=roll(this.R)-before;d-=2*Math.PI*Math.round(d/2/Math.PI);this.turn+=d}
    this.q=q;return this;
  }
}
// How far a facing is rolled about the level line it fell along (0 = feet down, π = feet up), and how far it leans off it.
// Two ways to read the same angle; near feet-up the first one is 0/0, so take whichever is better placed.
function roll(R){const s=R[7]-R[5],w=1+R[0]+R[4]+R[8],x=1+R[0]-R[4]-R[8];return w>x?2*Math.atan2(s,w):2*Math.atan2(x,s)}
function lean(R){return Math.acos(clamp(R[0],-1,1))}
// which way chest and hips face, about the cat's own long axis: 0 = belly down
function facing(R,q,s){const g=Math.hypot(q.u,q.v),a=g*bendAt(s),B=g?rot(0,-q.u/g*a,-q.v/g*a):ID;
  const F=mul(R,mul(B,rot(q.tw*twistAt(s),0,0)));return Math.atan2(F[7],F[4])}

// Turn bought by a tiny loop, per unit of area, at one spot of a pad. `at(x,y)` gives the shape there.
function richness(at,x,y,h){
  const c=new Falling(ID.slice()),p=[[x-h,y-h],[x+h,y-h],[x+h,y+h],[x-h,y+h],[x-h,y-h]];
  Object.assign(c.q,at(...p[0]));c.P=weigh(c.q);c.R=ID.slice();c.turn=0;
  for(const k of p)c.to(at(...k));
  return (c.R[7]-c.R[5])/2/(4*h*h);
}
const api={REST,pose,weigh,recoil,Falling,roll,lean,facing,richness,rot,mul,app,tr,add,ID,mix,pts,MASS,LEG,NS,TAILN,TAILL,HALF,clamp,D};
if(typeof module!=='undefined')module.exports=api;else root.Cat=api;
})(this);
