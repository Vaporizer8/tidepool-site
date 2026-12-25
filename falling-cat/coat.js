// The cat's body: one blobby surface around the skeleton (surface nets), dressed in shells of fur,
// and a small WebGL2 renderer that poses it. Every stage on the page borrows the same renderer.
(function(){
'use strict';
const {pose,REST,LEG,NS,TAILN,TAILL,app,tr,mul}=Cat;
const L0=Object.assign({},REST,{f:.8,r:.8});     // the pose the skin is made in
const rest=pose(L0),N=rest.length;

// ---- soft parts: [bone, ax,ay,az, bx,by,bz, ra,rb] in the bone's own coordinates
const parts=[];
{
  const r=[.050,.053,.050,.046,.047,.052,.055,.049];
  for(let i=0;i<NS;i++)parts.push([i,-.020,-.002,0,.020,-.002,0,r[i],r[i]]);
  parts.push([0,-.028,.004,0,-.012,0,0,.036,.046]);
  parts.push([NS,-.030,-.004,0,.05,.002,0,.041,.035]);
  const h=NS+1;
  parts.push([h,.008,.006,0,.020,.005,0,.038,.037]);
  parts.push([h,.022,-.010,.017,.024,-.010,.016,.021,.020],[h,.022,-.010,-.017,.024,-.010,-.016,.021,.020]);
  parts.push([h,.040,-.010,.007,.057,-.011,.0065,.014,.0105],[h,.040,-.010,-.007,.057,-.011,-.0065,.014,.0105]);
  parts.push([h,.036,-.021,0,.050,-.022,0,.011,.008]);
  parts.push([h,.002,.028,.026,-.006,.074,.038,.0150,.0015],[h,.002,.028,-.026,-.006,.074,-.038,.0150,.0015]);
  let b=10;
  for(const k of ['f','r'])for(let side=0;side<2;side++){const L=LEG[k];
    for(let j=0;j<3;j++)parts.push([b+j,0,j==0?.004:0,0,0,-L.len[j],0,L.rad[j],L.rad[j+1]]);
    parts.push([b+2,.002,-L.len[2]+.004,0,.015,-L.len[2]+.002,0,.0105,.0105]);b+=3}
  for(let i=0;i<TAILN;i++)parts.push([b+i,0,0,0,-TAILL,0,0,.0135-.0005*i,.0130-.0005*i]);
}
const world=parts.map(p=>{const B=rest[p[0]],a=app(B.R,[p[1],p[2],p[3]]),c=app(B.R,[p[4],p[5],p[6]]);
  return {b:p[0],a:[a[0]+B.o[0],a[1]+B.o[1],a[2]+B.o[2]],d:[c[0]-a[0],c[1]-a[1],c[2]-a[2]],ra:p[7],rb:p[8],l2:(c[0]-a[0])**2+(c[1]-a[1])**2+(c[2]-a[2])**2}});
const near=(w,x,y,z)=>{const px=x-w.a[0],py=y-w.a[1],pz=z-w.a[2],d=w.d;let h=(px*d[0]+py*d[1]+pz*d[2])/w.l2;h=h<0?0:h>1?1:h;
  return Math.hypot(px-h*d[0],py-h*d[1],pz-h*d[2])-(w.ra+(w.rb-w.ra)*h)};
const K=.011;
function field(x,y,z){let m=1e9;const ds=[];for(const w of world){const d=near(w,x,y,z);if(d<m)m=d;ds.push(d)}
  if(m>.05)return m;let s=0;for(const d of ds)if(d-m<.09)s+=Math.exp((m-d)/K);return m-K*Math.log(s)+.004}

function skin(cell){
  const lo=[-.44,-.27,-.095],hi=[.30,.17,.095],n=lo.map((l,i)=>Math.ceil((hi[i]-l)/cell)+1),[X,Y,Z]=n;
  const F=new Float32Array(X*Y*Z),id=(i,j,k)=>i+X*(j+Y*k);
  // a coarse look first, so that empty air costs nothing
  const S=4;for(let k=0;k<Z;k+=S)for(let j=0;j<Y;j+=S)for(let i=0;i<X;i+=S){
    const c=field(lo[0]+(i+S/2)*cell,lo[1]+(j+S/2)*cell,lo[2]+(k+S/2)*cell),far=Math.abs(c)>cell*S*1.3+.012;
    for(let c3=k;c3<Math.min(Z,k+S);c3++)for(let b=j;b<Math.min(Y,j+S);b++)for(let a=i;a<Math.min(X,i+S);a++)
      F[id(a,b,c3)]=far?c:field(lo[0]+a*cell,lo[1]+b*cell,lo[2]+c3*cell)}
  const vid=new Int32Array(X*Y*Z).fill(-1),pos=[],idx=[];
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
    let mask=0;const v=[];for(let c=0;c<8;c++){const f=F[id(i+(c&1),j+(c>>1&1),k+(c>>2&1))];v.push(f);if(f<0)mask|=1<<c}
    if(mask===0||mask===255)continue;
    let x=0,y=0,z=0,m=0;
    for(let a=0;a<8;a++)for(const bit of [1,2,4]){const b=a|bit;if(b===a||((mask>>a&1)===(mask>>b&1)))continue;
      const t=v[a]/(v[a]-v[b]);x+=(a&1)+(bit===1?t:0);y+=(a>>1&1)+(bit===2?t:0);z+=(a>>2&1)+(bit===4?t:0);m++}
    vid[id(i,j,k)]=pos.length/3;pos.push(lo[0]+(i+x/m)*cell,lo[1]+(j+y/m)*cell,lo[2]+(k+z/m)*cell)}
  const quad=(a,b,c,d,flip)=>{if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c)};
  for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1;i<X-1;i++){const f=F[id(i,j,k)]<0;
    if(f!==F[id(i+1,j,k)]<0)quad(vid[id(i,j-1,k-1)],vid[id(i,j,k-1)],vid[id(i,j-1,k)],vid[id(i,j,k)],!f);
    if(f!==F[id(i,j+1,k)]<0)quad(vid[id(i-1,j,k-1)],vid[id(i,j,k-1)],vid[id(i-1,j,k)],vid[id(i,j,k)],f);
    if(f!==F[id(i,j,k+1)]<0)quad(vid[id(i-1,j-1,k)],vid[id(i,j-1,k)],vid[id(i-1,j,k)],vid[id(i,j,k)],!f)}
  return {pos,idx};
}

// ---- a ginger tabby with a white front, so that up and down are easy to see
const GINGER=[.80,.43,.17],DARK=[.52,.22,.07],WHITE=[.97,.94,.88],PINK=[.86,.52,.47],INNER=[.80,.55,.45];
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),sm=(a,b,x)=>{x=Cat.clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const local=(b,x,y,z)=>app(tr(rest[b].R),[x-rest[b].o[0],y-rest[b].o[1],z-rest[b].o[2]]);
function coat(b,x,y,z,nx,ny,nz){ // colour and fur length at a spot, b = the nearest bone
  const wob=.006*Math.sin(41*z+23*x)+.004*Math.sin(97*y+60*z);
  if(b<=NS){ // back, chest, neck
    const p=b===NS?local(NS,x,y,z):[x,y,z],under=sm(.05,-.55,b===NS?p[1]/.036-.15:p[1]/.05-.1*(x>.09?-6*(x-.09)*3:0));
    const st=sm(.15,.75,Math.sin((x+wob+.018*Math.abs(z)/.05)*150)),spine=sm(.020,.006,Math.abs(z)+Math.max(0,.03-y));
    return [blend(blend(GINGER,DARK,Math.max(st*.8,spine)),WHITE,under),b===NS?.017:.012+.005*under];
  }
  if(b===NS+1){
    const p=local(b,x,y,z),az=Math.abs(p[2]);
    if(p[0]>.0655&&p[1]>-.0085&&p[1]<.004&&az<.0065)return [PINK,0];
    const ear=p[1]>.0455;
    if(ear)return local(b,x+nx,y+ny,z+nz)[0]-p[0]>.35&&p[1]<.070?[INNER,.004]:[blend(GINGER,DARK,.35),.005];
    const muz=Math.max(sm(.038,.05,p[0])*sm(.006,-.006,p[1]),sm(-.010,-.022,p[1]),sm(.040,.048,p[0])*sm(.007,.003,az)*.9);
    const st=sm(.1,.7,Math.sin(p[2]*310+1.57))*sm(.018,.03,p[1])*sm(-.02,.02,p[0]);
    return [blend(blend(GINGER,DARK,st*.85),WHITE,muz),p[0]>.03?.0045:.009];
  }
  if(b<22){
    const j=(b-10)%3,k=b<16?'f':'r',p=local(b,x,y,z),t=-p[1]/LEG[k].len[j];
    const sock=j===2?1:j===1?sm(k==='f'?.35:.6,k==='f'?.5:.75,t):0,inside=j===0?sm(.2,-.8,(b-10)/3%2<1?nz:-nz)*.9:0;
    const st=sm(.2,.8,Math.sin(-p[1]*190+(j?1:0)+wob*60));
    return [blend(blend(GINGER,DARK,st*.7),WHITE,Math.max(sock,inside)),j===0?.010:j===1?.0065:.0045];
  }
  const i=b-22,p=local(b,x,y,z),s=i-p[0]/TAILL;
  return [blend(blend(GINGER,DARK,sm(.1,.7,Math.sin(s*3.6))*.85),WHITE,sm(6.2,6.6,s)),.014];
}

function build(cell){
  const {pos,idx}=skin(cell),nv=pos.length/3,V=[];
  const W=20; // floats per vertex: pos3 nor3 bone4 weight4 colour3 fur1 kind1 pad1
  const at=(o)=>V.push(...o);
  for(let i=0;i<nv;i++){
    const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2],e=.002;
    let nx=field(x+e,y,z)-field(x-e,y,z),ny=field(x,y+e,z)-field(x,y-e,z),nz=field(x,y,z+e)-field(x,y,z-e);const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    const by={};let m=1e9,mb=0;for(const w of world){const d=near(w,x,y,z);if(!(w.b in by)||d<by[w.b])by[w.b]=d;if(d<m){m=d;mb=w.b}}
    const top=Object.keys(by).map(b=>[+b,Math.exp(-(by[b]-m)/(b<=NS&&mb<=NS?.010:.0055))]).sort((a,b)=>b[1]-a[1]).slice(0,4),s=top.reduce((a,b)=>a+b[1],0);
    const [c,f]=coat(mb,x,y,z,nx,ny,nz);
    at([x,y,z,nx,ny,nz,...top.map(t=>t[0]),...top.map(t=>t[1]/s),...c,f,0,0]);
  }
  // eyes: two shiny balls set in the head
  const h=rest[NS+1],hb=NS+1;
  for(const sd of [1,-1]){const c=[.0445,.0125,.0175*sd],r=.0125,base=V.length/W,n=12,m=16;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const a=i/n*Math.PI,b=j/m*2*Math.PI,q=[Math.cos(a),Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b)];
      const ax=[.86,.08,.50*sd],u=[-.50*sd,0,.86],v=[-.07,1,-.04*sd];
      const d=[0,1,2].map(k=>q[0]*ax[k]+q[1]*v[k]+q[2]*u[k]),w=app(h.R,[c[0]+d[0]*r,c[1]+d[1]*r,c[2]+d[2]*r]),nn=app(h.R,d);
      const slit=Math.abs(q[2])<.30&&Math.abs(q[1])<.72&&q[0]>0,ring=q[0]<.42;
      at([w[0]+h.o[0],w[1]+h.o[1],w[2]+h.o[2],...nn,hb,0,0,0,1,0,0,0,...(slit||ring?[.05,.03,.02]:[.72,.72,.20]),0,1,0])}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=base+i*(m+1)+j;idx.push(a,a+m+1,a+1,a+1,a+m+1,a+m+2)}}
  return {v:new Float32Array(V),i:new Uint32Array(idx),W};
}

// ---- WebGL
const VS=`#version 300 es
precision highp float;
layout(location=0)in vec3 pos;layout(location=1)in vec3 nor;layout(location=2)in vec4 bone;layout(location=3)in vec4 wt;layout(location=4)in vec4 col;layout(location=5)in float kind;
uniform vec4 B[${N*3}];uniform mat3 R;uniform mat4 VP;uniform vec3 com;uniform float h;
out vec3 vr,vn,vc,vw;out float vk,vf;
void main(){vec4 p=vec4(pos,1.);vec3 q=vec3(0),n=vec3(0),c=vec3(0);vec3 cd=normalize(vec3(-1.,-.25,0.)-nor*dot(vec3(-1.,-.25,0.),nor)+1e-4);
 for(int k=0;k<4;k++){int i=int(bone[k])*3;vec4 a=B[i],b=B[i+1],d=B[i+2];float w=wt[k];
  q+=w*vec3(dot(a,p),dot(b,p),dot(d,p));n+=w*vec3(dot(a.xyz,nor),dot(b.xyz,nor),dot(d.xyz,nor));c+=w*vec3(dot(a.xyz,cd),dot(b.xyz,cd),dot(d.xyz,cd));}
 n=normalize(n);q+=col.a*(n*h*.85+c*h*h*.75);
 vec3 w=R*(q-com);vr=pos;vn=R*n;vc=col.rgb;vw=w;vk=kind;vf=col.a;gl_Position=VP*vec4(w,1.);}`;
const FS=`#version 300 es
precision highp float;
in vec3 vr,vn,vc,vw;in float vk,vf;uniform float h;uniform vec3 eye;uniform float sepia;out vec4 o;
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec3 n=normalize(vn),v=normalize(eye-vw);float light=1.;
 if(h>0.){if(vf<=0.||vk>.5)discard;vec3 g=vr*820.;vec3 c=floor(g),f=fract(g)-.5;float s=hash(c);
  float len=.35+.65*s;if(h>len||length(f)>.72*(1.05-h/len))discard;light=mix(.62,1.12,h)*(0.9+.2*hash(c+7.));}
 else if(vf>0.)light=.55;
 vec3 L=normalize(vec3(-.35,.85,.62)),K=normalize(vec3(.7,-.2,-.6));
 float d=max(0.,dot(n,L)*.6+.4),rim=pow(1.-max(0.,dot(n,v)),3.);
 vec3 c=vc*vc*(vec3(.20,.24,.31)*(.65+.35*n.y)*1.4+vec3(1.18,1.08,.94)*d*d*1.15+vec3(.35,.45,.6)*max(0.,dot(n,K))*.5)*light+rim*.10*vec3(.7,.85,1.)*(.4+light*.6);
 if(vk>.5){vec3 H=normalize(L+v);c+=pow(max(0.,dot(n,H)),90.)*1.6;}
 c=sqrt(c/(1.+.25*c));
 float y=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(1.03,.95,.82)*y,sepia);o=vec4(c,1.);}`;
let gl,prog,U={},count=0,cv;const SH=16;
function setup(){
  cv=document.createElement('canvas');
  gl=cv.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});if(!gl)return false;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);for(const k of ['B','R','VP','com','h','eye','sepia'])U[k]=gl.getUniformLocation(prog,k);
  const m=build(.0062);count=m.i.length;
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.i,gl.STATIC_DRAW);
  let o=0;[3,3,4,4,4,1].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,m.W*4,o*4);o+=n});
  gl.enable(gl.DEPTH_TEST);return true;
}
const inv=rest.map(b=>({R:tr(b.R),o:b.o})),buf=new Float32Array(N*12);
// Draw the cat in shape q, facing R, into 2D context `to` at (x,y,w,h) in device pixels.
// cam: {yaw, pitch, dist, span} with span = metres across the shorter side
function draw(to,q,R,cam,x,y,w,h,opt){
  opt=opt||{};w=Math.round(w);h=Math.round(h);
  if(cv.width<w||cv.height<h){cv.width=Math.max(cv.width,w);cv.height=Math.max(cv.height,h)}
  const B=pose(q),com=Cat.weigh(q).com;
  for(let i=0;i<N;i++){const M=mul(B[i].R,inv[i].R),t=app(M,inv[i].o);
    for(let r=0;r<3;r++){buf[12*i+4*r]=M[3*r];buf[12*i+4*r+1]=M[3*r+1];buf[12*i+4*r+2]=M[3*r+2];buf[12*i+4*r+3]=B[i].o[r]-t[r]}}
  const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),D=cam.dist||1.6;
  const f=[sy*cp,sp,cy*cp],r=[cy,0,-sy],u=[-sy*sp,cp,-cy*sp],eye=f.map(a=>a*D),k=2*D/cam.span,s=Math.min(w,h),kx=k*s/w,ky=k*s/h,n=.3,F=4,a=-(F+n)/(F-n),b=-2*F*n/(F-n),oy=opt.dy||0;
  // rows: x=r·p, y=u·p, depth=D-f·p
  const vp=[r[0]*kx,u[0]*ky,-f[0]*-a,-f[0], r[1]*kx,u[1]*ky,-f[1]*-a,-f[1], r[2]*kx,u[2]*ky,-f[2]*-a,-f[2], 0,-oy*ky,-a*D+b,D];
  gl.viewport(0,cv.height-h,w,h);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,cv.height-h,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform4fv(U.B,buf);gl.uniformMatrix3fv(U.R,true,new Float32Array(R));gl.uniformMatrix4fv(U.VP,false,new Float32Array(vp));gl.uniform3fv(U.com,com);gl.uniform3fv(U.eye,eye);gl.uniform1f(U.sepia,opt.sepia||0);
  const sh=opt.shells||SH;for(let i=0;i<=sh;i++){gl.uniform1f(U.h,i/sh);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)}
  to.drawImage(cv,0,0,w,h,x,y,w,h);
}
window.Coat={setup,draw,get tris(){return count/3}};
})();
