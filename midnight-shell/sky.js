// The night: a WebGL sky, a town across the water, and the shells flying in it. Metres and seconds throughout.
// x to the right, y up, z towards the viewer, who stands at (0, 1.7, dist). The barge is at the origin.
(function(root){
'use strict';
const S=root.Shell,STEP=1/60,HIST=9,MAXSPARK=15000,MAXPT=60000,PITCH=24*Math.PI/180,HALF=33*Math.PI/180;
const SP=Math.sin(PITCH),CP=Math.cos(PITCH),FOC=1/Math.tan(HALF),HORIZON=-FOC*Math.tan(PITCH);
const COL=S.KINDS.map((k,i)=>S.colour(i).map(v=>Math.pow(v,.62)*(k.dim?1.05:1)));
const QUAD=`attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const BACK=`precision highp float;varying vec2 q;uniform sampler2D glow,town;uniform vec3 light;uniform float lx,t,hz,asp,flash;
float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 u=q*.5+.5;vec3 c;
 if(q.y>hz){c=texture2D(glow,u).rgb+texture2D(town,u).rgb*light*.55;c+=light*.035*exp(-2.2*(q.y-hz));}
 else{float d=(hz-q.y)/(1.+hz);            // 0 at the far bank, 1 at our feet
  float s=1./(d+.06),w=n(vec2(q.x*asp*9.*s*.35,s*6.+t*1.1))+n(vec2(q.x*asp*21.*s*.3,s*13.-t*1.7))-1.;
  vec2 m=vec2(q.x+w*.012*(1.+3.*d),hz+(hz-q.y)*1.5+w*.02);
  c=texture2D(glow,m*.5+.5).rgb*.42*(1.-d*.5)+texture2D(town,m*.5+.5).rgb*light*.2;
  float path=exp(-pow((q.x-lx)*asp/(.34+.25*d),2.));
  c+=light*(path*.9+.1)*smoothstep(-.05,.75,w+.12)*(.75-.3*d);c+=vec3(.004,.008,.014);}
 gl_FragColor=vec4(c+flash*vec3(1.,.93,.8)*.16,1.);}`;
const PT=`attribute vec3 a;attribute vec3 c;varying vec3 v;void main(){v=c;gl_Position=vec4(a.xy,0.,1.);gl_PointSize=a.z;}`;
const PF=`precision mediump float;varying vec3 v;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float g=exp(-4.5*d*d)-.011;gl_FragColor=vec4(v*g,1.);}`;

class Sky{
 constructor(cv,opt={}){this.cv=cv;this.on=opt.on||(()=>{});this.calm=!!opt.calm;
  this.dist=400;this.yaw=0;this.air=true;this.t=0;this.acc=0;this.shells=[];this.waves=[];this.flash=0;
  this.sp=new Float32Array(MAXSPARK*9);this.sn=0;this.buf=new Float32Array(MAXPT*6);
  const gl=this.gl=cv.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:false});
  if(!gl)throw new Error('no WebGL');
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
   gl.linkProgram(p);return p;};
  this.pb=prog(QUAD,BACK);this.pp=prog(PT,PF);this.u={};for(const k of['glow','town','light','lx','t','hz','asp','flash'])this.u[k]=gl.getUniformLocation(this.pb,k);
  this.qb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.qb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  this.vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.vb);gl.bufferData(gl.ARRAY_BUFFER,this.buf.byteLength,gl.DYNAMIC_DRAW);
  this.tx=[gl.createTexture(),gl.createTexture()];this.resize();}
 resize(){const r=this.cv.getBoundingClientRect(),k=Math.min(2,root.devicePixelRatio||1),w=Math.max(2,Math.round(r.width*k)),h=Math.max(2,Math.round(r.height*k));
  if(w===this.cv.width&&h===this.cv.height&&this.ready)return;this.cv.width=w;this.cv.height=h;this.asp=w/h;this.ready=true;
  const gl=this.gl,[a,b]=town(w,h,(1-HORIZON)/2*h);
  [a,b].forEach((c,i)=>{gl.bindTexture(gl.TEXTURE_2D,this.tx[i]);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
   for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);});}
 get busy(){return this.shells.length>0||this.sn>0||this.waves.length>0;}
 far(x,y,z){return Math.hypot(x,y-1.7,z-this.dist);}
 // launch a design. o: {x, wait, skip, tumble}
 launch(d,o={}){const turn=o.tumble?spin():null,el=Math.atan2(S.HEIGHT,this.dist),c=Math.cos(el),s=Math.sin(el),v=S.SPEED;
  // facing you: a flat picture leans down towards the viewer, wherever you're standing now
  const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw);
  const list=S.unfold(d).map(q=>{let{x,y,z}=q;if(turn)[x,y,z]=turn(x,y,z);
   else if(!d.spun){z=y*s;y*=c;[x,z]=[x*cy-z*sy,x*sy+z*cy];}
   return{x,y,z,a:q.a,b:q.b};});
  const n=list.length,sh={t:-(o.wait||0),x:o.x||0,open:false,lit:!!o.skip,n,skip:!!o.skip,p:new Float32Array(n*3),v:new Float32Array(n*3),h:new Float32Array(n*HIST*3),a:new Uint8Array(n),b:new Uint8Array(n),T:new Float32Array(n),sw:new Float32Array(n),dead:new Uint8Array(n),hp:0,life:0,smoke:[],air:this.air};
  list.forEach((q,i)=>{const j=1+(Math.random()-.5)*.03;for(const[k,m]of[[0,q.x],[1,q.y],[2,q.z]])sh.v[3*i+k]=(m*j+(Math.random()-.5)*.012)*v;
   sh.a[i]=q.a;sh.b[i]=q.b;sh.T[i]=S.KINDS[q.a].burn*(1+(Math.random()-.5)*.08);sh.sw[i]=.45+Math.random()*.06;});
  if(o.skip)sh.t+=S.CLIMB;this.shells.push(sh);return sh;}
 spark(x,y,z,vx,vy,vz,life,kind){if(this.sn>=MAXSPARK){this.sn=MAXSPARK-1;const i=(Math.random()*this.sn|0)*9;this.sp.copyWithin(i,this.sn*9-9,this.sn*9);this.sn--;}
  const i=9*this.sn++,a=this.sp;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=vx;a[i+4]=vy;a[i+5]=vz;a[i+6]=life;a[i+7]=life;a[i+8]=kind;}
 wave(type,x,y,z,gain){if(this.air)this.waves.push({type,x,y,z,gain,t:this.t});}
 step(){const dt=STEP;this.t+=dt;this.flash*=.86;
  for(const s of this.shells){s.t+=dt;if(s.t<0)continue;
   if(!s.lit){s.lit=true;this.flash+=.12;this.wave('lift',s.x,0,0,1);this.on('lift',s);for(let i=0;i<60;i++)this.spark(s.x,1,0,R(5),8+Math.random()*30,R(5),.3+Math.random()*.7,7);}
   if(s.t<S.CLIMB){if(s.t<S.CLIMB*.8&&Math.random()<.8){const y=climb(s.t);this.spark(s.x+R(.6),y,R(.6),R(2),-3,R(2),.5+Math.random()*.5,7);}continue;}
   if(!s.open){s.open=true;this.flash+=this.calm?.15:1;this.wave('burst',s.x,S.HEIGHT,0,1);this.on('burst',s);
    for(let i=0;i<16;i++)s.smoke.push([R(26),R(26),R(26),14+Math.random()*16]);}
   s.life+=dt;let alive=0;s.hp=(s.hp+1)%HIST;
   for(let i=0;i<s.n;i++){const j=3*i,k=(s.hp*s.n+i)*3;if(!s.dead[i]){alive++;
     const f=s.life/s.T[i];
     if(f>=1||S.HEIGHT+s.p[j+1]<0){s.dead[i]=1;if(s.b[i]===S.CRACKLE&&f>=1){const X=s.x+s.p[j],Y=S.HEIGHT+s.p[j+1],Z=s.p[j+2];this.wave('pop',X,Y,Z,1);for(let m=0;m<22;m++){const q=dir();this.spark(X,Y,Z,q[0]*34,q[1]*34,q[2]*34,.25+Math.random()*.35,6);}}}
     else{const V=s.v,sp=Math.hypot(V[j],V[j+1],V[j+2]),K=s.air?S.dragK(s.life,s.T[i]):0,m=1/(1+K*sp*dt);
      V[j]*=m;V[j+1]=(V[j+1]-S.G*dt)*m;V[j+2]*=m;for(let c=0;c<3;c++)s.p[j+c]+=V[j+c]*dt;
      const kind=f>s.sw[i]&&s.b[i]<8?s.b[i]:s.a[i],tail=S.KINDS[kind].tail;
      if(tail&&Math.random()<Math.min(1,420/s.n)*(kind===7?.95:.5)){const u=Math.random();
       this.spark(s.x+s.p[j]-V[j]*dt*u,S.HEIGHT+s.p[j+1]-V[j+1]*dt*u,s.p[j+2]-V[j+2]*dt*u,V[j]*.12+R(2.5),V[j+1]*.12+R(2.5),V[j+2]*.12+R(2.5),tail*(.35+Math.random()*.9),kind);}}}
    s.h[k]=s.p[j];s.h[k+1]=s.p[j+1];s.h[k+2]=s.p[j+2];}
   s.alive=alive;if(!alive&&s.life>14)s.gone=true;}
  this.shells=this.shells.filter(s=>!s.gone);
  const a=this.sp;for(let q=0;q<this.sn;){const i=9*q;a[i+6]-=dt;if(a[i+6]<=0||a[i+1]<0){this.sn--;a.copyWithin(i,this.sn*9,this.sn*9+9);continue;}
   const m=this.air?.945:1;a[i+3]=this.air?(a[i+3]-1.6)*m+1.6:a[i+3];a[i+4]=(a[i+4]-S.G*dt)*m;a[i+5]*=m;a[i]+=a[i+3]*dt;a[i+1]+=a[i+4]*dt;a[i+2]+=a[i+5]*dt;q++;}
  const c=S.SOUND(this.temp??3);this.waves=this.waves.filter(w=>{w.r=(this.t-w.t)*c;const d=this.far(w.x,w.y,w.z);if(!w.heard&&w.r>=d){w.heard=true;this.on('heard',w,d);}return w.type==='pop'?!w.heard:w.r<2600;});}
 advance(dt){this.acc+=Math.min(dt,.1);while(this.acc>=STEP){this.acc-=STEP;this.step();}}
 pt(x,y,z,size,r,g,b,min){ // size in metres
  if(this.np>=MAXPT||r+g+b<.006)return;
  const cy=this.cy,sy=this.sy,X=x*cy+z*sy,Z=-x*sy+z*cy,D=this.dist-Z,U=y-1.7,zc=D*CP+U*SP;if(zc<5)return;
  const i=6*this.np++,b6=this.buf,k=FOC/zc;b6[i]=X*k/this.asp;b6[i+1]=(U*CP-D*SP)*k;b6[i+2]=Math.max(min*this.px,size*k*this.cv.height*.5);b6[i+3]=r;b6[i+4]=g;b6[i+5]=b;}
 draw(){const gl=this.gl;this.np=0;this.cy=Math.cos(this.yaw);this.sy=Math.sin(this.yaw);this.px=Math.max(1,this.cv.height/620);
  const L=[0,0,0];let lx=0,lw=0;
  for(const s of this.shells){if(s.t<0)continue;
   if(!s.open){if(s.lit&&s.t<S.CLIMB){const y=climb(s.t);this.pt(s.x,y,0,3,.9,.5,.2,3);}continue;}
   if(s.life<.16){const e=1-s.life/.16;this.pt(s.x,S.HEIGHT,0,(this.calm?60:210)*(1.2-e*.5),e,e*.9,e*.7,4);}
   const lum=1/Math.max(60,s.n)*1.25,big=1+.75*Math.min(1,40/s.n),fat=Math.sqrt(big);
   for(let i=0;i<s.n;i++){const f=s.life/s.T[i];if(s.dead[i])continue;
    const kind=f>s.sw[i]&&s.b[i]<8?s.b[i]:s.a[i],c=COL[kind],e=Math.min(1,s.life/.08)*Math.min(1,(1-f)/.14)*(.86+.14*Math.random())*(kind===7?.62:1);
    for(let q=0;q<HIST;q++){const h=(s.hp-q+HIST)%HIST;if(q*STEP>s.life)break;const k=(h*s.n+i)*3,w=e*Math.pow(1-q/HIST,1.6);
     if(!q){this.pt(s.x+s.h[k],S.HEIGHT+s.h[k+1],s.h[k+2],30*fat,c[0]*e*.34*big,c[1]*e*.34*big,c[2]*e*.34*big,18*fat);this.pt(s.x+s.h[k],S.HEIGHT+s.h[k+1],s.h[k+2],5*fat,(c[0]*.9+.3)*e,(c[1]*.9+.3)*e,(c[2]*.9+.3)*e,6*fat);}
     else this.pt(s.x+s.h[k],S.HEIGHT+s.h[k+1],s.h[k+2],3.4*fat,c[0]*w*.7,c[1]*w*.7,c[2]*w*.7,4*fat);}
    for(let m=0;m<3;m++)L[m]+=c[m]*e*lum;}
   lx+=s.x*this.cy;lw++;}
  const a=this.sp;for(let q=0;q<this.sn;q++){const i=9*q,f=a[i+6]/a[i+7],k=a[i+8];let r,g,b;
   if(k===7){const e=.75*Math.pow(f,.7);r=e;g=e*(.17+.2*f);b=e*.02+f*.02;}else{const e=f*(.6+.8*Math.random());r=e;g=e*.88;b=e*.7;}
   this.pt(a[i],a[i+1],a[i+2],1.3,r,g,b,2.4);if(k===7&&q%60===0){L[0]+=.004;L[1]+=.0015;}}
  const fl=this.flash;for(let m=0;m<3;m++)L[m]=Math.min(1.1,L[m]*.9+fl*[.6,.55,.45][m]);
  for(const s of this.shells)if(s.open)for(const[x,y,z,r]of s.smoke){const g=1+Math.min(s.life,9)*.45,o=.055*Math.min(1,s.life*2)*Math.max(0,1-s.life/14);this.pt(s.x+x*g+1.6*s.life,S.HEIGHT+y*g,z*g,r*g*3.4,(L[0]+.03)*o,(L[1]+.03)*o,(L[2]+.035)*o,4);}
  const sx=lw?lx/lw*FOC/((this.dist*CP+S.HEIGHT*SP)*this.asp):0;
  this.pt(0,1,0,2.5,.5,.35,.2,3); // lamp on the barge
  gl.viewport(0,0,this.cv.width,this.cv.height);gl.disable(gl.BLEND);gl.useProgram(this.pb);
  this.tx.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);});
  gl.uniform1i(this.u.glow,0);gl.uniform1i(this.u.town,1);gl.uniform3fv(this.u.light,L);gl.uniform1f(this.u.lx,sx);gl.uniform1f(this.u.t,(performance.now()/1000)%1000);gl.uniform1f(this.u.hz,HORIZON);gl.uniform1f(this.u.asp,this.asp);gl.uniform1f(this.u.flash,this.calm?0:Math.min(1,fl));
  gl.bindBuffer(gl.ARRAY_BUFFER,this.qb);gl.enableVertexAttribArray(0);gl.disableVertexAttribArray(1);let l=gl.getAttribLocation(this.pb,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.useProgram(this.pp);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.bindBuffer(gl.ARRAY_BUFFER,this.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.buf.subarray(0,this.np*6));
  const A=gl.getAttribLocation(this.pp,'a'),C=gl.getAttribLocation(this.pp,'c');gl.enableVertexAttribArray(A);gl.enableVertexAttribArray(C);gl.vertexAttribPointer(A,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(C,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.POINTS,0,this.np);}
}
const R=s=>(Math.random()-.5)*2*s;
const climb=t=>{const u=1-Math.min(1,t/S.CLIMB);return S.HEIGHT*(1-u*u);};
const dir=()=>{const z=R(1),a=Math.random()*6.283,r=Math.sqrt(1-z*z);return[r*Math.cos(a),z,r*Math.sin(a)];};
// a random turn in space (from a random unit quaternion)
function spin(){let q;do q=[R(1),R(1),R(1),R(1)];while(q.reduce((s,v)=>s+v*v,0)>1);const m=Math.hypot(...q),[w,x,y,z]=q.map(v=>v/m);
 return(a,b,c)=>[(1-2*(y*y+z*z))*a+2*(x*y-w*z)*b+2*(x*z+w*y)*c,2*(x*y+w*z)*a+(1-2*(x*x+z*z))*b+2*(y*z-w*x)*c,2*(x*z-w*y)*a+2*(y*z+w*x)*b+(1-2*(x*x+y*y))*c];}
// Two pictures of the far bank: what glows by itself, and what the fireworks can light up.
function town(w,h,hy){const mk=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;},A=mk(),B=mk(),a=A.getContext('2d'),b=B.getContext('2d');
 let sd=20261231;const r=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296;};
 const g=a.createLinearGradient(0,0,0,hy);g.addColorStop(0,'#04060d');g.addColorStop(.6,'#080d19');g.addColorStop(1,'#1a1c28');a.fillStyle=g;a.fillRect(0,0,w,h);b.fillStyle='#000';b.fillRect(0,0,w,h);
 const u=h/620;for(let i=0;i<170*w/h;i++){const m=Math.pow(r(),4);a.fillStyle=`rgba(${200+55*r()},${215+20*r()},255,${.15+.75*m})`;a.beginPath();a.arc(r()*w,r()*hy*.9,(.45+.8*m)*u,0,7);a.fill();}
 const poly=(p,dark,lit)=>{for(const[c,f]of[[a,dark],[b,lit]]){c.fillStyle=f;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,hy-y):c.moveTo(x,hy-y));c.closePath();c.fill();}};
 const shade=()=>{const v=70+r()*70;return`rgb(${v*1.05|0} ${v*.9|0} ${v*.8|0})`;};
 poly([[0,0],[0,9*u],[w*.3,13*u],[w*.6,8*u],[w,12*u],[w,0]],'#0a0c13','#222');
 const church=w*.76;let x=-10*u;while(x<w+20*u){const W=(13+r()*11)*u,H=(20+r()*17)*u,q=r(),m=x+W/2,G=W*.75;
  if(q<.12){const t=10+r()*8;poly([[m-1*u,0],[m-1*u,t*u],[m+1*u,t*u],[m+1*u,0]],'#07080d','#443');for(let i=0;i<26;i++){const an=r()*Math.PI,l=(8+r()*13)*u;for(const[c,f]of[[a,'#0a0b11'],[b,'#554c44']]){c.strokeStyle=f;c.lineWidth=.7*u;c.beginPath();c.moveTo(m,hy-t*u);c.lineTo(m+Math.cos(an)*l*.8,hy-t*u-Math.sin(an)*l);c.stroke();}}x+=W;continue;}
  const top=q<.4?[[x,H],[m,H+G],[x+W,H]]:q<.7?[[x,H],[x+W*.12,H+G*.3],[x+W*.24,H+G*.3],[x+W*.24,H+G*.62],[x+W*.38,H+G*.62],[x+W*.38,H+G],[x+W*.62,H+G],[x+W*.62,H+G*.62],[x+W*.76,H+G*.62],[x+W*.76,H+G*.3],[x+W*.88,H+G*.3],[x+W,H]]:[[x,H],[x+W*.25,H+G*.35],[x+W*.32,H+G*.9],[m,H+G*1.08],[x+W*.68,H+G*.9],[x+W*.75,H+G*.35],[x+W,H]];
  poly([[x,0],...top,[x+W,0]],'#06070c',shade());
  const n=W>18*u?3:2;for(let i=0;i<n;i++)for(let j=0;j<Math.floor(H/(9*u));j++){const X=x+W*(i+.5)/n-1.4*u,Y=hy-(5+j*9)*u-4.4*u;b.fillStyle='rgba(0,0,0,.5)';b.fillRect(X,Y,2.8*u,4.6*u);if(r()<.42){a.fillStyle=['#e8a34d','#f3c579','#c9803a','#ffdfa3'][r()*4|0];a.globalAlpha=.5+r()*.45;a.fillRect(X,Y,2.8*u,4.6*u);a.globalAlpha=1;}}
  x+=W+(r()<.18?5*u:0);}
 const k=church;poly([[k-9*u,0],[k-9*u,74*u],[k-7*u,78*u],[k-7*u,92*u],[k,124*u],[k+7*u,92*u],[k+7*u,78*u],[k+9*u,74*u],[k+9*u,0]],'#06070c','#a08a76');
 a.fillStyle='#ffe9b8';a.beginPath();a.arc(k,hy-66*u,4.6*u,0,7);a.fill();a.strokeStyle='#241a08';a.lineWidth=u;a.beginPath();a.moveTo(k-1.6*u,hy-69*u);a.lineTo(k,hy-66*u);a.lineTo(k-.4*u,hy-70*u);a.stroke();
 const M=w*.17;poly([[M-8*u,0],[M-5*u,44*u],[M+5*u,44*u],[M+8*u,0]],'#06070c','#94806c');for(const[c,f]of[[a,'#0a0b11'],[b,'#998']]){c.strokeStyle=f;c.lineWidth=1.8*u;for(const t of[.5,.5+Math.PI/2]){c.beginPath();c.moveTo(M-Math.cos(t)*30*u,hy-46*u-Math.sin(t)*30*u);c.lineTo(M+Math.cos(t)*30*u,hy-46*u+Math.sin(t)*30*u);c.stroke();}}
 return[A,B];}
Sky.climb=climb;root.Sky=Sky;
})(self);
