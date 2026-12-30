/* An orb weaver that builds from what her legs touch. No DOM: runs in the page and in check.js.
   Units: centimetres and seconds. y points down. Forces are in units of one spoke's pull. */
(function(root){
const TAU=Math.PI*2,HUB=1.15,FREE=2,SIZE=31;
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lerp=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});
const turn=a=>((a%TAU)+TAU)%TAU;
// where segment p-q meets segment a-b: fraction along each, or null
function meet(p,q,a,b){const rx=q.x-p.x,ry=q.y-p.y,sx=b.x-a.x,sy=b.y-a.y,d=rx*sy-ry*sx;if(Math.abs(d)<1e-9)return null;
  const t=((a.x-p.x)*sy-(a.y-p.y)*sx)/d,u=((a.x-p.x)*ry-(a.y-p.y)*rx)/d;return t>=0&&t<=1&&u>=0&&u<=1?[t,u]:null}

class Web{
  constructor(o={}){
    Object.assign(this,{twigs:[],seed:1,leg:1,memory:.7,gravity:1,size:SIZE},o);
    this.R=rng(this.seed*7919+13);this.nodes=[];this.edges=[];this.rads=[];this.frames=[];
    this.sticky=new Map();this.aux=new Map();this.t=0;this.budget=0;this.stage=0;this.note='start';this.cuts=0;this.count=0;this.uturns=0;
    this.her={x:0,y:0,a:0,hold:null,line:null,float:null};this.done=false;this.wisps=[];this.failed=false;
    this.job=this.life();this.act=null;
  }
  // ---- threads ----
  node(p,fix=false){const n={x:p.x,y:p.y,vx:0,vy:0,fx:0,fy:0,fix,id:this.nodes.length};this.nodes.push(n);return n}
  edge(a,b,k,T){const e={a,b,k,T,L:Math.max(.08,dist(a,b)),on:true,born:this.t};this.edges.push(e);return e}
  kill(e,quiet){if(!e.on)return;e.on=false;if(!quiet)this.wisps.push({x0:e.a.x,y0:e.a.y,x1:e.b.x,y1:e.b.y,age:0})}
  split(e,p,u){const n=this.node(p);n.vx=(e.a.vx+e.b.vx)/2;n.vy=(e.a.vy+e.b.vy)/2;const L=e.L,b=e.b;e.on=false;
    const e1=this.edge(e.a,n,e.k,e.T),e2=this.edge(n,b,e.k,e.T);e1.L=Math.max(.02,L*u);e2.L=Math.max(.02,L*(1-u));e1.born=e2.born=e.born;return[n,e1,e2]}
  // a point on a spoke, by its distance from the hub when the web was at rest
  at(r,d){const q=r.r;let k=0;while(k<q.length-2&&q[k+1]<d)k++;const u=Math.max(0,Math.min(1,(d-q[k])/(q[k+1]-q[k]||1)));return{k,u,...lerp(r.n[k],r.n[k+1],u)}}
  joint(r,d){const s=this.at(r,d);if(s.u<.004)return r.n[s.k];if(s.u>.996)return r.n[s.k+1];
    const[n,a,b]=this.split(r.e[s.k],s,s.u);r.n.splice(s.k+1,0,n);r.r.splice(s.k+1,0,d);r.e.splice(s.k,1,a,b);return n}
  spoke(end,anchor){const r={n:[this.hub,end],r:[0,dist(this.hub,end)],e:[this.edge(this.hub,end,'spoke',1)],anchor,ok:true,id:this.rads.length};this.rads.push(r);return r}
  len(r){return r.r[r.r.length-1]} end(r){return r.n[r.n.length-1]}
  ang(r){const e=this.end(r);return turn(Math.atan2(e.y-this.hub.y,e.x-this.hub.x))}
  ring(){return this.rads.filter(r=>r.ok).map(r=>(r.a=this.ang(r),r)).sort((a,b)=>a.a-b.a)}
  // she pulls the spokes tight until the hub hangs where she wants it
  balance(){const R=this.rads.filter(r=>r.ok);let a=0,b=0,c=0,p=0,q=0;for(const r of R){const t=this.ang(r),x=Math.cos(t),y=Math.sin(t);a+=x*x;b+=x*y;c+=y*y;p+=x;q+=y}
    const d=a*c-b*b;if(d<.05)return;const lx=(p*c-q*b)/d,ly=(q*a-p*b)/d;for(const r of R){const t=this.ang(r),T=Math.max(.25,Math.min(3,1-lx*Math.cos(t)-ly*Math.sin(t)));for(const e of r.e)e.T=T}}
  // which spokes still hang between the hub and something solid?
  check(){const near=new Map(),add=(a,b)=>{near.has(a)||near.set(a,[]);near.get(a).push(b)};
    for(const e of this.edges)if(e.on&&(e.k==='frame'||e.k==='guy')){add(e.a,e.b);add(e.b,e.a)}
    const held=new Set(),st=this.nodes.filter(n=>n.fix);st.forEach(n=>held.add(n));while(st.length)for(const m of near.get(st.pop())||[])if(!held.has(m)){held.add(m);st.push(m)}
    for(const r of this.rads)if(r.ok&&!(r.e.every(e=>e.on)&&held.has(this.end(r))))r.ok=false}
  cut(p,q){let n=0;for(const e of this.edges)if(e.on){if(meet(p,q,e.a,e.b)){this.kill(e);n++}}if(n){this.cuts+=n;this.check()}return n}
  // ---- movement: every wobble you see is this ----
  shake(dt,wind=0){const g=.35*this.gravity,N=this.nodes;for(const n of N){n.fx=wind;n.fy=g*.1}
    for(const e of this.edges){if(!e.on)continue;const a=e.a,b=e.b,dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1e-6,L=Math.max(e.L,.12),s=(l/e.L-.8)*5;if(s<=0)continue;
      const f=e.T*Math.min(s,1+(s-1)*Math.min(1,e.L/L),4)*30/l;a.fx+=f*dx;a.fy+=f*dy;b.fx-=f*dx;b.fy-=f*dy}
    const h=this.her.hold;if(h&&this.gravity){const w=14;h[0].fy+=w*(1-h[2]);h[1].fy+=w*h[2]}
    const d=Math.exp(-5*dt);for(const n of N)if(!n.fix){n.vx=(n.vx+n.fx*dt)*d;n.vy=(n.vy+n.fy*dt)*d;const v=Math.hypot(n.vx,n.vy);if(v>60){n.vx*=60/v;n.vy*=60/v}n.x+=n.vx*dt;n.y+=n.vy*dt}
    for(const w of this.wisps)w.age+=dt;if(this.wisps.length&&this.wisps[0].age>1)this.wisps=this.wisps.filter(w=>w.age<1)}
  // ---- time ----
  step(dt){this.budget+=dt;this.t+=dt;let guard=0;while(this.budget>0&&guard++<5000){
      if(!this.act){const n=this.job.next();if(n.done){this.budget=0;return}this.act={d:n.value[0],f:n.value[1],t:0}}
      const a=this.act,use=Math.min(this.budget,a.d-a.t);a.t+=use;this.budget-=use;a.f&&a.f(a.d?a.t/a.d:1);if(a.t>=a.d-1e-9)this.act=null}}
  *go(a,b,v=2.6){const h=this.her,d=dist(a,b);if(d<.02)return;yield[d/v,u=>{const p=lerp(a,b,u);if(d>.15){h.a=Math.atan2(b.y-a.y,b.x-a.x)}h.x=p.x;h.y=p.y;h.hold='vx'in a&&'vx'in b?[a,b,u]:null}]}
  *along(ns,v){for(let i=1;i<ns.length;i++)yield*this.go(ns[i-1],ns[i],v)}
  *wait(s){yield[s,null]}
  // ---- twigs ----
  hit(p,q,skip=.05){let best=null;const L=dist(p,q)||1;for(const w of this.twigs)for(let i=1;i<w.p.length;i++){const a={x:w.p[i-1][0],y:w.p[i-1][1]},b={x:w.p[i][0],y:w.p[i][1]},m=meet(p,q,a,b);
      if(m&&m[0]*L>skip&&(!best||m[0]<best.u))best={u:m[0],w,i,v:m[1],...lerp(p,q,m[0])}}
    if(best){const back=Math.min(best.w.w*.45,best.u*L*.5)/L;Object.assign(best,lerp(p,q,best.u-back));best.d=dist(p,best)}return best}
  cast(p,a,far=40,skip=.3){return this.hit(p,{x:p.x+Math.cos(a)*far,y:p.y+Math.sin(a)*far},skip)}
  twigWay(a,b){if(!a||!b||a.w!==b.w)return null;const out=[],w=a.w.p;if(a.i<=b.i)for(let i=a.i;i<b.i;i++)out.push({x:w[i][0],y:w[i][1]});else for(let i=a.i-1;i>=b.i;i--)out.push({x:w[i][0],y:w[i][1]});return[a,...out,b]}
  // ---- her life ----
  *life(){for(let go=0;go<6;go++){const ok=yield*this.build(go);if(ok){this.done=true;yield*this.sit();return}
      if(this.failed)return;this.note='eat';this.her.line=null;const E=this.edges.filter(e=>e.on);for(let i=0;i<E.length;i++){this.kill(E[i],i%5>0);if(i%12===0)yield[.5,null]}
      this.nodes=[];this.edges=[];this.rads=[];this.frames=[];this.sticky.clear();this.aux.clear();this.count=0;this.uturns=0;this.her.hold=null;this.start=null;yield*this.wait(8)}
    this.failed=true;this.note='nowhere'}
  *build(){this.stage=0;const ok=(yield*this.bridge())&&(yield*this.survey())&&(yield*this.spokes())&&(yield*this.scaffold())&&(yield*this.capture());return ok}

  *bridge(){const h=this.her,R=this.R,pts=[];let top=1e9,bot=-1e9;
    for(const w of this.twigs)for(let i=1;i<w.p.length;i++){const[a,b]=[w.p[i-1],w.p[i]],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.5));for(let k=0;k<n;k++){const u=k/n,p={x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,w,i};if(p.x>.3&&p.x<this.size-.3&&p.y>.3&&p.y<this.size-.3){pts.push(p);top=Math.min(top,p.y);bot=Math.max(bot,p.y)}}}
    if(!pts.length){this.failed=true;this.note='nowhere';return false}
    let shown=0,pick=null;const best=this.roomiest();
    for(let k=0;k<900&&!pick;k++){const loose=k>300?(k>600?.4:.7):1,s=pts[R()*pts.length|0];if(s.y>top+(bot-top)*(k>300?.7:.42))continue;
      const dir=(R()<.5?0:Math.PI)+(R()-.5)*.7,b=this.cast(s,dir,34,.6);
      if(k<300&&!b&&shown<2&&R()<.3&&s.x+Math.cos(dir)*3>0&&s.x+Math.cos(dir)*3<this.size){shown++;if(this.start)yield*this.crawl(this.start,s);this.start=s;h.x=s.x;h.y=s.y;h.a=dir;this.note='breeze';
        const reach=14+R()*8;yield[14,u=>h.float={a:s,dir,len:reach*u,u}];this.note='miss';yield[4,u=>h.float={a:s,dir,len:reach*(1-u),u:1-u}];h.float=null;continue}
      if(!b||b.d<8*loose||b.d>29)continue;const m=lerp(s,b,.5);const c=this.cast(m,Math.PI/2,34,.2);if(!c||c.d<8*loose)continue;
      if(k<700&&best&&(Math.abs(m.x-best.x)>best.r*.75||this.elbow({x:m.x,y:m.y+Math.min(c.d*.5,best.r)})<best.r*(k>300?.45:.62)))continue;pick={s,b,c,dir:Math.atan2(b.y-s.y,b.x-s.x)}}
    if(!pick){this.failed=true;this.note='nowhere';return false}
    const{s,b,c,dir}=pick;if(this.start)yield*this.crawl(this.start,s);h.x=s.x;h.y=s.y;h.a=dir;this.note='breeze';
    yield[12,u=>h.float={a:s,dir,len:b.d*u,u}];h.float=null;this.note='bridge';
    const A=this.node(s,true),B=this.node(b,true);A.at=s;B.at=b;const m=this.node(lerp(s,b,.5));const e1=this.edge(A,m,'spoke',1.2),e2=this.edge(m,B,'spoke',1.2);
    yield*this.wait(3);h.line={n:A,k:'spoke'};yield*this.along([A,m,B]);yield*this.wait(2);h.line=null;yield*this.along([B,m]);
    // drop from the middle, and the line she pulls after her makes a Y
    this.note='drop';h.line={n:m,k:'spoke'};yield[c.d/3,u=>{h.x=m.x;h.y=m.y+(c.y-m.y)*u;h.a=Math.PI/2;h.hold=[m,m,0]}];h.line=null;const C=this.node(c,true);C.at=c;
    this.hub=m;m.at=null;this.kill(e1,1);this.kill(e2,1);for(const n of[A,B,C])this.spoke(n,true);
    yield*this.walkIn(this.rads[2]);return true}
  *crawl(a,b){const w=this.twigWay(a,b);if(w)yield*this.along(w,4);else yield*this.wait(2)}
  // helper for picking a sensible start: the widest open spot (a real spider wanders for this; see the page)
  roomiest(){let best=null;for(let x=2.5;x<this.size-2;x+=1.3)for(let y=2.5;y<this.size-2;y+=1.3){let r=12,n=0;for(let k=0;k<12;k++){const c=this.cast({x,y},k/12*TAU,40,0);if(c){n++;r=Math.min(r,c.d)}}if(n>=8&&(!best||r+n*.1>best.s))best={x,y,r,s:r+n*.1}}return best}
  elbow(p){let r=40;for(let k=0;k<12;k++){const c=this.cast(p,k/12*TAU,40,0);if(c)r=Math.min(r,c.d)}return r}
  *walkOut(r){yield*this.along(r.n.slice())} *walkIn(r){yield*this.along(r.n.slice().reverse())}
  down(a){return Math.sin(a)*this.gravity}
  ideal(a){return 7.9+2.3*Math.max(0,this.down(a))}

  *survey(){this.stage=1;if(!(yield*this.anchors())||!(yield*this.centre())||!(yield*this.anchors())||!(yield*this.centre(true)))return false;return yield*this.framing()}
  *anchors(){const h=this.her;this.note='survey';const tried=[];
    // feel for more to hold on to, always in the widest gap
    for(let k=0;k<14;k++){const R=this.ring();if(R.length<3)return false;let g=null;R.forEach((p,i)=>{const q=R[(i+1)%R.length],w=turn(q.a-p.a)||TAU;if(w>.9&&(!g||w>g.w)&&!tried.some(t=>Math.abs(turn(t-(p.a+w/2)+Math.PI)-Math.PI)<.2))g={p,q,w,m:p.a+w/2}});if(!g)break;
      const c=this.cast(this.hub,g.m,24,.4);if(!c){tried.push(g.m);continue}
      const out=dist(g.p.n[1],c)<dist(g.q.n[1],c)?g.p:g.q,end=this.end(out);h.line={n:this.hub,k:'spoke'};
      const way=this.twigWay(end.at,c);
      if(way&&way.length<14){yield*this.walkOut(out);yield*this.along(way,3)}
      else{h.line=null;yield[c.d/2.5,u=>h.float={a:this.hub,dir:Math.atan2(c.y-this.hub.y,c.x-this.hub.x),len:c.d*u,u}];h.float=null}
      const n=this.node(c,true);n.at=c;h.line=null;const r=this.spoke(n,true);if(way)yield*this.walkIn(r)}
    return true}
  // shift the hub away from whatever feels closest, a few times
  *centre(again){const h=this.her;this.note='centre';let p={x:this.hub.x,y:this.hub.y};const score=p=>{const R=this.ring();let m=1e9;for(let i=0;i<R.length;i++){const a=this.end(R[i]),b=this.end(R[(i+1)%R.length]),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,side=((p.x-a.x)*dy-(p.y-a.y)*dx)/l,nx=dy/l,ny=-dx/l;m=Math.min(m,-side/this.ideal(Math.atan2(ny,nx)))}return m};
    for(let k=0,s=3,b=score(p);k<60&&s>.1;k++){let q=null;for(let i=0;i<12;i++){const c={x:p.x+s*Math.cos(i/12*TAU),y:p.y+s*Math.sin(i/12*TAU)},v=score(c);if(v>b+1e-6&&!this.hit(p,c,0)&&this.rads.every(r=>{const e=this.end(r),near=this.hit(c,lerp(c,e,.96),0);return!near})){b=v;q=c}}if(q)p=q;else s*=.6}
    if(score(p)*this.ideal(0)<2.6)return false;if(again&&dist(p,this.hub)<.4){this.balance();return true}
    const f={x:this.hub.x,y:this.hub.y};this.hub.fix=true;yield[12,u=>{const v=u*u*(3-2*u),c=lerp(f,p,v);this.hub.x=c.x;this.hub.y=c.y;h.x=c.x;h.y=c.y;h.hold=null}];
    for(const r of this.rads){const L=dist(this.hub,this.end(r));r.r=[0,L];r.e[0].L=L}this.balance();this.hub.fix=false;return true}
    // frame: a guy line outside, a spoke inside, and a thread from each to the next
  *framing(){const h=this.her;this.note='frame';let extra=0;
    for(let i=0;;i++){let R=this.ring();if(R.length<3)return false;let todo=null;for(let k=0;k<R.length&&!todo;k++){const q=R[(k+1)%R.length];if(!this.frameOf(R[k],q)&&!(R[k].stuck===q))todo=[R[k],q]}if(!todo||i>60)break;
      const[a,b]=todo;for(const r of todo)if(r.anchor&&!r.framed){r.framed=true;const L=this.len(r),d=Math.min(L-.5,this.ideal(this.ang(r))+1.1);if(d>2.5){const n=this.joint(r,d),g=r.e.pop();g.k='guy';g.T=34;g.L=dist(g.a,g.b);r.n.pop();r.r.pop();}}
      const c=this.hit(this.end(a),this.end(b),.15);
      if(c&&dist(c,this.end(b))>.4&&extra<10){extra++;const s=this.hit(this.hub,c,.1);const n=this.node(s&&s.d<dist(this.hub,c)-.2?s:c,true);n.at=c;if(!R.some(r=>dist(this.end(r),n)<.7)){const r=this.spoke(n,true);r.framed=true;yield*this.walkOut(r);yield*this.walkIn(r);this.balance();continue}}
      if(turn(b.a-a.a)>2.9){a.stuck=b;continue}
      yield*this.walkOut(a);h.line={n:this.end(a),k:'frame'};yield*this.walkIn(a);yield*this.walkOut(b);if(a.ok&&b.ok)this.lay(a,b);h.line=null;yield*this.walkIn(b)}
    this.balance();return this.ring().length>=3}
  lay(a,b){const p=this.end(a),q=this.end(b);this.frames.push({n:[p,q],e:[this.edge(p,q,'frame',30)]})}
  // the unbroken stretch of frame between two neighbouring spokes
  frameOf(a,b){const p=this.end(a),q=this.end(b);for(const f of this.frames){const i=f.n.indexOf(p),j=f.n.indexOf(q);if(i<0||j<0||i===j)continue;const lo=Math.min(i,j),hi=Math.max(i,j);if(f.e.slice(lo,hi).every(e=>e.on))return{f,lo,hi,rev:i>j}}return null}
  gapWanted(a){return(10.9-2.5*this.down(a))*Math.PI/180}

  *spokes(){const h=this.her;this.stage=2;this.note='spokes';let last=0;const bad=[];this.home();
    for(let k=0;k<400;k++){const R=this.ring();if(R.length<3)return false;let g=null;
      R.forEach((p,i)=>{const q=R[(i+1)%R.length],w=turn(q.a-p.a),m=p.a+w/2,want=this.gapWanted(m);if(w<1.5*want||w>2.95||bad.some(x=>x[0]===p&&x[1]===q))return;const s=Math.min(4,w/want)-.9*Math.cos(m-last)+this.R()*.3;if(!g||s>g.s)g={p,q,w,m,want,s}});
      if(!g)break;let fr=this.frameOf(g.p,g.q);
      if(!fr){if(this.hit(this.end(g.p),this.end(g.q),.15)&&!this.end(g.q).fix){bad.push([g.p,g.q]);continue}yield*this.walkOut(g.p);h.line={n:this.end(g.p),k:'frame'};yield*this.walkIn(g.p);yield*this.walkOut(g.q);if(g.p.ok&&g.q.ok)this.lay(g.p,g.q);h.line=null;yield*this.walkIn(g.q);continue}
      const up=this.end(g.p).y<=this.end(g.q).y,ex=up?g.p:g.q;let off=g.w<2.1*g.want?g.w*(.46+.08*this.R()):g.want*(.92+.2*this.R());const a=up?g.p.a+off:g.q.a-off;
      h.line={n:this.hub,k:'spoke'};yield*this.walkOut(ex);if(!ex.ok||!(fr=this.frameOf(g.p,g.q))){h.line=null;yield*this.back();continue}
      const far={x:this.hub.x+40*Math.cos(a),y:this.hub.y+40*Math.sin(a)};let s=null;for(let i=fr.lo;i<fr.hi&&!s;i++){const m=meet(this.hub,far,fr.f.n[i],fr.f.n[i+1]);if(m)s={i,u:m[1]}}
      if(!s){h.line=null;bad.push([g.p,g.q]);yield*this.back();continue}
      const at=lerp(fr.f.n[s.i],fr.f.n[s.i+1],s.u);const c=this.hit(this.hub,at,.2);
      yield*this.go({x:h.x,y:h.y},at);let r;
      if(c&&c.d<dist(this.hub,at)-.3){if(c.d<2.2){h.line=null;bad.push([g.p,g.q]);yield*this.back();continue}const n=this.node(c,true);n.at=c;r=this.spoke(n,false)}
      else{const fr2=this.frameOf(g.p,g.q);if(!fr2||s.i>=fr2.f.e.length||!fr2.f.e[s.i].on){h.line=null;yield*this.back();continue}const u=Math.max(.02,Math.min(.98,s.u)),f=fr2.f,[n,e1,e2]=this.split(f.e[s.i],lerp(f.n[s.i],f.n[s.i+1],u),u);f.n.splice(s.i+1,0,n);f.e.splice(s.i,1,e1,e2);r=this.spoke(n,false)}
      this.balance();h.line=null;last=g.m;yield*this.wait(1);yield*this.walkIn(r);yield*this.wait(1.2)}
    return this.ring().length>=8}
  *back(){yield*this.go({x:this.her.x,y:this.her.y},this.hub,4)}
  home(){this.her.x=this.hub.x;this.her.y=this.hub.y}
  key(a,b){return a.id<b.id?a.id+'_'+b.id:b.id+'_'+a.id}
  put(map,a,ra,b,rb,k,T){const na=this.joint(a,ra),nb=this.joint(b,rb);if(na===nb)return null;const e=this.edge(na,nb,k,T);e.on2={[a.id]:ra,[b.id]:rb};const q=this.key(a,b);map.has(q)||map.set(q,[]);map.get(q).push(e);return e}
  next(r,dir){const R=this.ring(),i=R.indexOf(r);if(i<0||R.length<5)return null;const q=R[(i+dir+R.length)%R.length];return{q,w:turn(dir*(q.a-r.a))}}
  *stepTo(r,d,v){const p={x:this.her.x,y:this.her.y};const h=this.her,D=dist(p,this.at(r,d));yield[Math.max(.05,D/v),u=>{const s=this.at(r,d),q=lerp(p,s,u);if(D>.12)h.a=Math.atan2(s.y-p.y,s.x-p.x);h.x=q.x;h.y=q.y;h.hold=[r.n[s.k],r.n[s.k+1],s.u]}]}

  *scaffold(){const h=this.her;this.stage=3;this.note='hubloops';let R=this.ring(),r=R.reduce((a,b)=>this.end(b).y<this.end(a).y?b:a),dir=this.R()<.5?1:-1,d=.35;this.dir=dir;
    // small tight loops at the hub, then one wide spiral that opens as it goes
    const p=.3/TAU;let capped=0,over=0,wide=false;const shape=r=>Math.pow(Math.min(this.len(r),this.ideal(r.a)+1),.8);let lineFrom=r,ld=d;
    yield*this.stepTo(r,d,2);
    for(let k=0;k<900;k++){const nx=this.next(r,dir);if(!nx)return false;if(over||capped)over+=nx.w;if(over>7.5)break;if(!wide&&d>=HUB){wide=true;this.note='scaffold'}
      const q=nx.q,cap=this.len(q)-1.1;let e=wide?d*Math.exp(p*nx.w)*Math.pow(shape(q)/shape(r),Math.min(1,(d-HUB)/3)):d+.2*nx.w/TAU;if(e>cap){e=cap;capped++}else capped=Math.max(0,capped-1);
      if(e<.3){r=q;continue}h.line={n:this.at(r,d).u<.004?r.n[this.at(r,d).k]:this.joint(r,d),k:wide?'aux':'hub'};yield*this.stepTo(q,e,wide?2.4:1.6);
      if(r.ok&&q.ok)this.put(this.aux,r,d,q,e,wide?'aux':'hub',wide?.22:.05);h.line=null;if(q.ok){r=q;d=e}else{const S=this.ring();if(S.length<8)return false;r=S.reduce((a,b)=>dist(this.at(b,d),h)<dist(this.at(a,d),h)?b:a)}
      yield*this.wait(.25);if(capped>5)break}
    this.last={r,d};return true}
  feel(map,a,b,pick,k){const L=map.get(this.key(a,b));let v=null;const take=x=>{if(v===null||pick(x,v))v=x};
    if(L&&(L=>L.some(e=>e.k===k))(L)){for(const e of L)if(e.on&&e.k===k)take(e.on2[b.id]);return v}return undefined}
  // the innermost sticky line her leg meets on the way to spoke b, coming from a
  inner(a,b){let v=this.feel(this.sticky,a,b,(x,y)=>x<y,'sticky');if(v===undefined){v=null;for(const[q,L]of this.sticky){const[i,j]=q.split('_');if(+i===b.id||+j===b.id)for(const e of L)if(e.on&&(v===null||e.on2[b.id]<v))v=e.on2[b.id]}}return v}
  foothold(a,b,below){let v=null;for(const e of this.aux.get(this.key(a,b))||[])if(e.on&&e.k==='aux'&&e.on2[b.id]<below&&(v===null||e.on2[b.id]>v))v=e.on2[b.id];return v===null?HUB:v}
  mesh(a){return .262*this.leg*(1+.06*this.down(a))}
  // THE RULE. Where to fasten the next bit of sticky thread on spoke b, coming from spoke a.
  choose(a,b,mem){const s=this.mesh(b.a),reach=2.6*Math.sqrt(this.leg),edge=this.len(b)-.45;let il=this.inner(a,b);const none=il===null;if(none)il=edge+s;
    const ts=this.foothold(a,b,il-.02),D=il-ts;let r=il-s,far=D>reach+s;
    if(far)r=ts+reach;                                   // the last loop is out of reach: fasten where the leg ends
    else if(mem.ts!==undefined&&!none&&Math.abs(ts-mem.ts)<.45&&mem.D!==undefined){const jump=Math.max(-.6,Math.min(.6,D-mem.D));r-=this.memory*jump} // further than a moment ago? don't quite believe it
    return{r:Math.min(r,edge),il,ts,D,s,far,none}}

  *capture(){const h=this.her;this.stage=4;this.note='sticky';let R=this.ring();if(R.length<8)return false;
    let r=R.reduce((a,b)=>this.len(b)+2*this.down(b.a)>this.len(a)+2*this.down(a.a)?b:a),dir=-this.dir,mem={},blocked=0,idle=0;let nx=this.next(r,dir),d=this.choose(nx.q,r,{}).r;
    yield*this.stepTo(r,d-.5,2.6);this.pos={r,d,dir};
    for(let k=0;k<6000;k++){nx=this.next(r,dir);if(!nx||this.ring().length<8)return false;const q=nx.q,c=this.choose(r,q,mem),width=Math.max(.3,Math.min(d,c.r)*nx.w),slope=(c.r-d)/width;
      const room=c.r>FREE&&nx.w<1.2,steep=slope<-.75,free=d-this.mesh(r.a);
      if(room&&!steep){let e=c.r;if(slope>.62)e=d+.62*width;
        h.line={n:this.joint(r,d),k:'sticky'};yield*this.stepTo(q,Math.max(HUB,e-.5),2.8);
        if(r.ok&&q.ok){const c2=this.choose(r,q,mem);if(slope<=.62&&c2.r>FREE)e=c2.r;this.put(this.sticky,r,d,q,e,'sticky',.045);this.count++;for(const x of this.aux.get(this.key(r,q))||[])if(x.on&&x.k==='aux'&&x.on2[q.id]>e-c.s*1.1)this.kill(x,1);
          mem=c.far?{}:{ts:c.ts,D:mem.D===undefined||Math.abs(c.ts-(mem.ts??99))>.45?c.D:mem.D+(c.D-mem.D)*.45};d=e;r=q;this.pos={r,d,dir}}
        else{h.line=null;const S=this.ring();if(S.length<8)return false;r=S.reduce((a,b)=>dist(this.at(b,Math.min(d,this.len(b))),h)<dist(this.at(a,Math.min(d,this.len(a))),h)?b:a);const v=this.inner(this.next(r,dir).q,r);d=v===null?Math.min(d,this.len(r)-.45):Math.min(d,v);mem={}}
        h.line=null;yield*this.wait(.6);blocked=0;idle=0;continue}
      if(blocked<1&&free>FREE&&steep){ // no room ahead: turn round and come back one line further in
        const n=this.joint(r,d);yield*this.stepTo(r,free-.5,2);if(r.ok){const m=this.joint(r,free);this.uturns++;d=free}dir=-dir;mem={};blocked++;continue}
      // nothing to do here: walk on and feel for a place that has room
      h.line=null;idle++;if(idle>R.length+4)break;mem={};yield*this.stepTo(q,Math.max(HUB+.2,Math.min(d,c.ts)),4);const v=c.il;r=q;d=Math.min(this.len(q)-.45,v);blocked=0}
    h.line=null;for(const L of this.aux.values())for(const e of L)if(e.on&&e.k==='aux'&&Math.min(...Object.values(e.on2))>FREE-.3)this.kill(e,1);
    return true}
  *sit(){const h=this.her;this.stage=5;this.note='done';yield*this.go({x:h.x,y:h.y},this.hub,3);
    for(;;){h.hold=[this.hub,this.hub,0];if(!this.visit){yield[.1,()=>{h.x=this.hub.x;h.y=this.hub.y;const w=this.gravity?Math.PI/2:h.a;h.a+=((turn(w-h.a+Math.PI))-Math.PI)*.12}];continue}
      const p=this.visit;this.visit=null;const R=this.ring();if(R.length<3)continue;const a=turn(Math.atan2(p.y-this.hub.y,p.x-this.hub.x)),r=R.reduce((x,y)=>Math.abs(turn(y.a-a+Math.PI)-Math.PI)<Math.abs(turn(x.a-a+Math.PI)-Math.PI)?y:x),d=Math.min(this.len(r)-.3,dist(p,this.hub));
      this.note='visit';h.a=a;yield*this.wait(.35);yield*this.stepTo(r,d,13);yield*this.wait(1.3);this.note='nobody';yield*this.stepTo(r,.2,6);yield*this.wait(.5)}}
  silk(){let s=0,o=0;for(const e of this.edges)if(e.on){const l=dist(e.a,e.b);e.k==='sticky'?s+=l:o+=l}return{sticky:s/100,other:o/100}}
}
const K=SIZE/36,line=(w,...p)=>({w:w*K,p:p.map(q=>[q[0]*K,q[1]*K])});
const GAPS={
  branch:{name:'Forked branch',twigs:[line(1.5,[7,36],[8.5,30],[8,24],[6.2,17],[6.6,10],[5,4],[5.6,-1]),line(1,[6.4,13],[11,7.4],[17,4.2],[24,3.4],[31,1.2],[37,1.6]),line(.8,[8.4,29],[14,31.4],[21,31],[27,33.2],[33,32.4],[37,33.6]),line(.8,[28,2.4],[30.4,8],[30,14],[32,20],[31,25.6],[32.6,29]),line(.4,[6.3,17],[3.2,14],[.5,13.2]),line(.4,[17,4.2],[18.6,1.6],[21.4,-1])]},
  frame:{name:'Wooden frame',square:true,twigs:[line(1.2,[3,3],[33,3],[33,33],[3,33],[3,3])]},
  slot:{name:'Narrow gap',square:true,twigs:[line(1.2,[12.5,2],[23.5,2],[23.5,34],[12.5,34],[12.5,2])]},
  bike:{name:'Old bicycle',metal:true,twigs:[line(1.3,[8.6,9],[29.4,7.4]),line(1.3,[29.8,10],[16.4,30.6]),line(1.3,[8,3.2],[16.4,30.6]),line(1.5,[28.6,4],[31.4,15]),line(.8,[16.4,30.6],[-1,29]),line(.7,[8.8,9.6],[-1,24]),line(.6,[8,3.2],[7.4,1.4]),line(.6,[28.6,4],[33.6,1.6])]}
};
const api={Web,GAPS,meet,dist,TAU,HUB,FREE,SIZE};if(typeof module!=='undefined')module.exports=api;else root.Spider=api;
})(typeof window!=='undefined'?window:globalThis);
