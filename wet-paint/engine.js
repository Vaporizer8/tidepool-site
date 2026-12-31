// Wet paint on the GPU. The picture is never stored as colour: every texel holds amounts of twelve
// substances (eleven paints and clear medium), and colour is worked out from them each time it is drawn.
function PaintEngine(canvas,opt){
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
if(!gl)throw new Error('nogl');
if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('nogl');
const {W,H,PW,PH}=opt,wells=opt.wells; // whole surface, the paper's part of it (top left), and the wells
canvas.width=W;canvas.height=H;
const BN=64,PN=opt.maxPatch||320;
const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
const OUT3='layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;';
const OUT4=OUT3+'layout(location=3)out vec4 o3;';
const TEX3=n=>`uniform sampler2D ${n}0,${n}1,${n}2;`;
const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float grain(vec2 p){return .5*vn(p*.31)+.3*vn(p*.62+7.)+.2*vn(p*vec2(.12,.9)+3.);}
`;
// Kubelka–Munk with a ground, sixteen bands at a time as four vec4s. T = amounts × optical scale.
const KM=`uniform mat4 KM[12],SM[12];
void layer(vec4 a0,vec4 a1,vec4 a2,inout vec4 g[4]){for(int b=0;b<4;b++){
 vec4 k=KM[b]*a0+KM[b+4]*a1+KM[b+8]*a2,s=SM[b]*a0+SM[b+4]*a1+SM[b+8]*a2;
 vec4 q=sqrt(k*(k+2.*s));
 vec4 c=mix(q/tanh(clamp(q,1e-3,20.)),vec4(1.),lessThan(q,vec4(2e-3)));
 g[b]=clamp((s-g[b]*(k+s-c))/(k+s-g[b]*s+c),0.,1.);}}
`;
const SCREEN=`uniform vec3 solid[12];
void slayer(vec4 a0,vec4 a1,vec4 a2,inout vec3 c){float p=dot(a0,vec4(1))+dot(a1,vec4(1))+dot(a2.xyz,vec3(1));if(p<1e-4)return;
 vec3 m=vec3(0);for(int i=0;i<4;i++)m+=a0[i]*solid[i]+a1[i]*solid[i+4]+(i<3?a2[i]*solid[i+8]:vec3(0));
 c=mix(c,m/p,1.-exp(-6.*p));}
`;
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o}
const vs=sh(gl.VERTEX_SHADER,VS);
function prog(fs){const p=gl.createProgram(),f=sh(gl.FRAGMENT_SHADER,HEAD+fs);gl.attachShader(p,vs);gl.attachShader(p,f);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getShaderInfoLog(f)||gl.getProgramInfoLog(p));
 const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}
 return{p,u}}
gl.bindVertexArray(gl.createVertexArray());
const F16=[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT],U8=[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE];
let bytes=0;
function set(n,w,h,f,lin){const t=[],fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const at=[];
 for(let i=0;i<n;i++){const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,f[0],w,h);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0);at.push(gl.COLOR_ATTACHMENT0+i);t.push(x)}
 gl.drawBuffers(at);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('nogl');
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);bytes+=n*w*h*(f===F16?8:4);
 return{t,fb,w,h,n}}
const wet=set(3,W,H,F16),patch=set(3,PN,PN,F16);
let br=set(3,BN,BN,F16,true),br2=set(3,BN,BN,F16,true);
const res=set(3,1,1,F16),avg=set(3,1,1,F16);
let gr=set(4,PW,PH,U8),gr2=set(4,PW,PH,U8);       // the dry ground: inside reflectance, square root, 16 bands
let sg=set(1,PW,PH,F16),sg2=set(1,PW,PH,F16);     // the same ground as a screen would mix it, and the relief
let dry=[],undo=[],pool=[];

const pPatch=prog(TEX3('w')+OUT3+`uniform ivec2 off;void main(){ivec2 p=ivec2(gl_FragCoord.xy)+off;o0=texelFetch(w0,p,0);o1=texelFetch(w1,p,0);o2=texelFetch(w2,p,0);}`);
// how firmly each bristle touches here
const CONTACT=NOISE+`uniform float bristle,press,grit,hard,seed;uniform vec2 dir;
float contact(vec2 q,vec2 pos,float load){float d=length(q);if(d>=1.)return 0.;
 float e=1.-smoothstep(hard,1.,d);
 vec2 z=vec2(dot(q,vec2(-dir.y,dir.x)),dot(q,dir)*.35);
 float b=mix(1.,smoothstep(.28,.72,vn(z*7.+seed)*.5+vn(z*19.+seed*3.)*.5)*1.7,bristle);
 float g=mix(1.,smoothstep(.62,.38,grain(pos)-load*.5+.1),grit);
 return e*b*g*press;}
`;
const pCanvas=prog(TEX3('w')+TEX3('b')+CONTACT+OUT3+`uniform ivec2 off;uniform vec2 c;uniform float r,up,dn,cap;uniform vec4 lim;
void main(){vec2 pos=gl_FragCoord.xy,q=(pos-c)/r;ivec2 p=ivec2(pos)-off;
 vec4 a0=texelFetch(w0,p,0),a1=texelFetch(w1,p,0),a2=texelFetch(w2,p,0);
 vec2 uv=q*.5+.5;vec4 x0=texture(b0,uv),x1=texture(b1,uv),x2=texture(b2,uv);
 float load=dot(x0+x1+x2,vec4(1));float m=contact(q,pos,load);
 if(pos.x<lim.x||pos.y<lim.y||pos.x>lim.z||pos.y>lim.w)m=0.;
 float t=dot(a0+a1+a2,vec4(1));float u=clamp(m*up,0.,.9),d=clamp(m*dn,0.,.9)*(1.-smoothstep(cap*.5,cap,t));
 o0=max(a0*(1.-u)+x0*d,0.);o1=max(a1*(1.-u)+x1*d,0.);o2=max(a2*(1.-u)+x2*d,0.);}`);
const pBrush=prog(TEX3('w')+TEX3('b')+TEX3('s')+CONTACT+OUT3+`uniform ivec2 off;uniform vec2 c;uniform float r,up,dn,Q,flow,cap;
void main(){vec2 uv=gl_FragCoord.xy/${BN}.,q=uv*2.-1.;vec2 pos=c+q*r;ivec2 p=clamp(ivec2(floor(pos))-off,ivec2(0),ivec2(${PN-1}));ivec2 i=ivec2(gl_FragCoord.xy);
 vec4 a0=texelFetch(w0,p,0),a1=texelFetch(w1,p,0),a2=texelFetch(w2,p,0),x0=texelFetch(b0,i,0),x1=texelFetch(b1,i,0),x2=texelFetch(b2,i,0);
 float load=dot(x0+x1+x2,vec4(1));float m=contact(q,pos,load);float u=clamp(m*up,0.,.9)/Q,d=clamp(m*dn,0.,.9)/Q;
 x0+=a0*u-x0*d;x1+=a1*u-x1*d;x2+=a2*u-x2*d;
 load=dot(x0+x1+x2,vec4(1));float k=load>cap?cap/load:1.;
 ivec2 z=ivec2(0);o0=mix(x0*k,texelFetch(s0,z,0),flow);o1=mix(x1*k,texelFetch(s1,z,0),flow);o2=mix(x2*k,texelFetch(s2,z,0),flow);}`);
const pAvg=prog(TEX3('b')+OUT3+`uniform vec4 area;uniform float unit;void main(){vec4 a=vec4(0),b=a,c=a;float n=0.;
 for(int y=0;y<12;y++)for(int x=0;x<12;x++){vec2 q=(vec2(x,y)+.5)/6.-1.;if(dot(q,q)>1.)continue;ivec2 p=ivec2(area.xy+q*area.zw);p=clamp(p,ivec2(0),textureSize(b0,0)-1);
  a+=texelFetch(b0,p,0);b+=texelFetch(b1,p,0);c+=texelFetch(b2,p,0);n+=1.;}
 float t=dot(a+b+c,vec4(1));float k=unit>0.?(t>1e-3?unit/t:0.):1./n;o0=a*k;o1=b*k;o2=c*k;}`);
const pFlat=prog(OUT3+`uniform vec4 v0,v1,v2;void main(){o0=v0;o1=v1;o2=v2;}`);
const pSpread=prog(TEX3('s')+OUT3+`void main(){ivec2 z=ivec2(0);o0=texelFetch(s0,z,0);o1=texelFetch(s1,z,0);o2=texelFetch(s2,z,0);}`);
const pWell=prog(NOISE+OUT3+`uniform vec4 v0,v1,v2;uniform vec3 at;void main(){vec2 q=(gl_FragCoord.xy-at.xy)/at.z;float a=atan(q.y,q.x),d=length(q)*(1.12+.07*sin(a*3.+at.x)+.05*sin(a*5.+at.y));if(d>1.)discard;
 float h=2.6*pow(1.-d*d,.6)*(1.+.22*sin(d*9.-a+at.x*.1));o0=v0*h;o1=v1*h;o2=v2*h;}`);
const pPack=prog(TEX3('w')+OUT3+`void main(){ivec2 p=ivec2(gl_FragCoord.xy);o0=sqrt(texelFetch(w0,p,0)/6.);o1=sqrt(texelFetch(w1,p,0)/6.);o2=sqrt(texelFetch(w2,p,0)/6.);}`);
const pUnpack=prog(TEX3('w')+OUT3+`void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(w0,p,0),b=texelFetch(w1,p,0),c=texelFetch(w2,p,0);o0=a*a*6.;o1=b*b*6.;o2=c*c*6.;}`);
const pPaper=prog(OUT4+`uniform vec4 pg[4];void main(){o0=sqrt(pg[0]);o1=sqrt(pg[1]);o2=sqrt(pg[2]);o3=sqrt(pg[3]);}`);
const pSolo=prog('layout(location=0)out vec4 o0;uniform vec4 v0;void main(){o0=v0;}');
const DRYIN=TEX3('w')+'uniform vec4 on0,on1,on2;';
const DRYGET='ivec2 p=ivec2(gl_FragCoord.xy);vec4 a0=texelFetch(w0,p,0),a1=texelFetch(w1,p,0),a2=texelFetch(w2,p,0);a0*=a0*6.*on0;a1*=a1*6.*on1;a2*=a2*6.*on2;';
const pBake=prog(DRYIN+'uniform sampler2D g0,g1,g2,g3;'+KM+OUT4+`void main(){${DRYGET}vec4 g[4];g[0]=texelFetch(g0,p,0);g[1]=texelFetch(g1,p,0);g[2]=texelFetch(g2,p,0);g[3]=texelFetch(g3,p,0);
 for(int i=0;i<4;i++)g[i]*=g[i];layer(a0,a1,a2,g);o0=sqrt(g[0]);o1=sqrt(g[1]);o2=sqrt(g[2]);o3=sqrt(g[3]);}`);
const pBakeS=prog(DRYIN+'uniform sampler2D g0;'+SCREEN+`out vec4 o;void main(){${DRYGET}vec4 g=texelFetch(g0,p,0);slayer(a0,a1,a2,g.rgb);g.a+=dot(a0+a1+a2,vec4(1))*.7;o=g;}`);
const pShow=prog(TEX3('w')+'uniform sampler2D g0,g1,g2,g3,sg;uniform vec4 on0,on1,on2,pal[4];uniform vec3 LW[16],lampTint,palS;uniform float asScreen,relief,varnish;uniform vec2 paper;uniform vec4 fold;'+KM+SCREEN+NOISE+`out vec4 o;
float hgt(ivec2 p){p=clamp(p,ivec2(0),textureSize(w0,0)-1);bool pp=float(p.x)<paper.x&&float(p.y)>=fold.y;
 return dot(texelFetch(w0,p,0)*on0+texelFetch(w1,p,0)*on1+texelFetch(w2,p,0)*on2,vec4(1))+(pp?texelFetch(sg,p-ivec2(0,int(fold.y)),0).a+.10*grain(vec2(p)):0.);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 f=gl_FragCoord.xy;bool pp=f.x<paper.x&&f.y>fold.y;
 vec4 a0=texelFetch(w0,p,0),a1=texelFetch(w1,p,0),a2=texelFetch(w2,p,0);if(pp){a0*=on0;a1*=on1;a2*=on2;}
 float wetT=dot(a0+a1+a2,vec4(1));vec3 rgb;ivec2 q=p-ivec2(0,int(fold.y));
 if(asScreen>.5){vec3 c=pp?texelFetch(sg,q,0).rgb:palS;slayer(a0,a1,a2,c);rgb=pow(c,vec3(2.2));}
 else{vec4 g[4];if(pp){g[0]=texelFetch(g0,q,0);g[1]=texelFetch(g1,q,0);g[2]=texelFetch(g2,q,0);g[3]=texelFetch(g3,q,0);for(int i=0;i<4;i++)g[i]*=g[i];}else{g[0]=pal[0];g[1]=pal[1];g[2]=pal[2];g[3]=pal[3];}
  if(wetT>1e-4)layer(a0,a1,a2,g);rgb=vec3(0);
  for(int b=0;b<4;b++){vec4 r=(1.-varnish)*g[b]/(1.-varnish*g[b]);for(int i=0;i<4;i++)rgb+=r[i]*LW[b*4+i];}}
 float hx=hgt(p+ivec2(1,0))-hgt(p-ivec2(1,0)),hy=hgt(p+ivec2(0,1))-hgt(p-ivec2(0,1));
 vec3 n=normalize(vec3(-hx*relief,-hy*relief,1.));vec3 l=normalize(vec3(-.5,.62,.75));
 float df=dot(n,l)/l.z;rgb*=clamp(1.+(df-1.)*.62,.35,1.5);
 float sp=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),60.);float flat_=pow(normalize(l+vec3(0,0,1)).z,60.);
 rgb+=lampTint*max(sp-flat_,0.)*.22*smoothstep(.05,.6,wetT);
 if(!pp){float e=min(abs(f.x-paper.x)*step(fold.y,f.y)+1e3*step(f.y,fold.y),1e4);float e2=abs(f.y-fold.y);float s=fold.y>0.?e2:e;rgb*=1.-.32*exp(-s/7.);}
 rgb=clamp(rgb,0.,1.);o=vec4(mix(12.92*rgb,1.055*pow(max(rgb,1e-5),vec3(1./2.4))-.055,step(.0031308,rgb)),1.);}`);

// ---- constant tables
const P=MIX.P,OPTS=MIX.OPT,KT=new Float32Array(192),ST=new Float32Array(192);
for(let blk=0;blk<3;blk++)for(let b=0;b<4;b++)for(let col=0;col<4;col++)for(let row=0;row<4;row++){
 const p=blk*4+col,at=(blk*4+b)*16+col*4+row;if(p<11){KT[at]=P.paints[p].K[b*4+row]*OPTS;ST[at]=P.paints[p].S[b*4+row]*OPTS}}
const SOL=new Float32Array(36);MIX.solid.forEach((c,i)=>SOL.set(c,i*3));
function use(x){gl.useProgram(x.p);return x.u}
for(const x of[pBake,pShow]){const u=use(x);gl.uniformMatrix4fv(u.KM,false,KT);gl.uniformMatrix4fv(u.SM,false,ST)}
for(const x of[pBakeS,pShow]){const u=use(x);gl.uniform3fv(u.solid,SOL)}
function tex(u,name,s,unit){for(let i=0;i<s.t.length;i++){const k=name+(s.t.length===1&&name==='sg'?'':i);if(u[k]===undefined)continue;gl.activeTexture(gl.TEXTURE0+unit+i);gl.bindTexture(gl.TEXTURE_2D,s.t[i]);gl.uniform1i(u[k],unit+i)}}
function to(s,x,y,w,h){gl.bindFramebuffer(gl.FRAMEBUFFER,s?s.fb:null);gl.viewport(0,0,s?s.w:W,s?s.h:H);if(w===undefined)gl.disable(gl.SCISSOR_TEST);else{gl.enable(gl.SCISSOR_TEST);gl.scissor(x,y,w,h)}}
const draw=()=>gl.drawArrays(gl.TRIANGLES,0,3);
const v3=(u,a,n)=>{for(let i=0;i<3;i++)gl.uniform4f(u[n+i],a[i*4]||0,a[i*4+1]||0,a[i*4+2]||0,a[i*4+3]||0)};
const FY=H-PH; // GL's y runs upwards: the paper sits at the top, so its lowest row is H-PH

// ---- state
let on=new Array(12).fill(1),lampW=Float32Array.from(P.lamps.day.flat()),lampTint=[1,1,1],asScreen=0,paperR=null,paperS=null;
const PAL=new Float32Array(16).fill(MIX.inner(.9));
let dirty=null;const mark=(x0,y0,x1,y1)=>{x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));x1=Math.min(W,Math.ceil(x1));y1=Math.min(H,Math.ceil(y1));if(x1<=x0||y1<=y0)return;dirty=dirty?[Math.min(dirty[0],x0),Math.min(dirty[1],y0),Math.max(dirty[2],x1),Math.max(dirty[3],y1)]:[x0,y0,x1,y1]};
const all=()=>mark(0,0,W,H);

function flat(s,mix,x,y,w,h){to(s,x,y,w,h);v3(use(pFlat),mix,'v');draw()}
function copy(src,dst,progr){to(dst);const u=use(progr||pPatch);if(u.off)gl.uniform2i(u.off,0,0);tex(u,'w',src,0);draw()}
function fillWell(i){const w=wells[i],m=new Array(12).fill(0);m[i]=1;to(wet,Math.floor(w.x-w.r-2),Math.floor(H-w.y-w.r-2),Math.ceil(2*w.r+4),Math.ceil(2*w.r+4));const u=use(pWell);v3(u,m,'v');gl.uniform3f(u.at,w.x,H-w.y,w.r);draw();mark(w.x-w.r-4,H-w.y-w.r-4,w.x+w.r+4,H-w.y+w.r+4)}
function rebake(){
 to(gr);let u=use(pPaper);gl.uniform4fv(u.pg,paperR);draw();
 to(sg);u=use(pSolo);gl.uniform4f(u.v0,...paperS,0);draw();
 for(const d of dry)bake(d);all()}
function bake(d){
 to(gr2);let u=use(pBake);v3(u,on,'on');tex(u,'w',d,0);tex(u,'g',gr,3);draw();[gr,gr2]=[gr2,gr];
 to(sg2);u=use(pBakeS);v3(u,on,'on');tex(u,'w',d,0);tex(u,'g',sg,3);draw();[sg,sg2]=[sg2,sg]}
const paperView={t:wet.t}; // the paper's part of the wet texture is reached with an offset
const E={W,H,PW,PH,gl,get bytes(){return bytes},get dryCount(){return dry.length},get undoCount(){return undo.length},
 paper(R){paperR=Float32Array.from(R.map(MIX.inner));paperS=MIX.light(Array.from(paperR)).map(MIX.enc);rebake()},
 lamp(w,tint){lampW=Float32Array.from(w);lampTint=tint;all()},
 screen(v){asScreen=v?1:0;all()},
 only(a){on=a.slice();rebake()},
 clearPaper(){to(wet,0,FY,PW,PH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);dry.forEach(d=>pool.push(d));dry=[];E.forget();rebake()},
 clearPalette(){to(wet,FY?0:PW,0,FY?W:W-PW,FY||H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);wells.forEach((_,i)=>fillWell(i));all()},
 refill(){wells.forEach((w,i)=>{if(w.touched){fillWell(i);w.touched=false}})},
 // brush
 load(mix,amount){let s=0;for(const v of mix)s+=v;const m=mix.map(v=>v/s*amount);flat(res,m);flat(br,m)},
 // before a stroke: what sits in the depth of the brush is whatever the last stroke left on it, topped up
 topUp(amount){to(res);const u=use(pAvg);tex(u,'b',br,0);gl.uniform4f(u.area,BN/2,BN/2,BN*.42,BN*.42);gl.uniform1f(u.unit,amount);draw()},
 take(x,y,r,amount){to(res);const u=use(pAvg);tex(u,'b',wet,0);gl.uniform4f(u.area,x,H-y,r,r);gl.uniform1f(u.unit,amount);draw();to(br);const v=use(pSpread);tex(v,'s',res,0);draw()},
 stamp(x,y,r,o){const gy=H-y,x0=Math.floor(x-r-1),y0=Math.floor(gy-r-1),n=Math.min(PN,Math.ceil(2*r+3));
  let u=use(pPatch);to(patch,0,0,n,n);gl.uniform2i(u.off,x0,y0);tex(u,'w',wet,0);draw();
  const com=u=>{gl.uniform2i(u.off,x0,y0);gl.uniform2f(u.c,x,gy);gl.uniform1f(u.r,r);gl.uniform1f(u.up,o.up);gl.uniform1f(u.dn,o.dn);gl.uniform1f(u.bristle,o.bristle);gl.uniform1f(u.press,o.press);gl.uniform1f(u.grit,o.grit);gl.uniform1f(u.hard,o.hard);gl.uniform1f(u.seed,o.seed||0);gl.uniform2f(u.dir,o.dx===undefined?1:o.dx,o.dx===undefined?0:-o.dy)};
  const X0=Math.max(0,x0),Y0=Math.max(0,y0),X1=Math.min(W,x0+n),Y1=Math.min(H,y0+n);
  if(X1<=X0||Y1<=Y0)return;
  to(wet,X0,Y0,X1-X0,Y1-Y0);u=use(pCanvas);com(u);tex(u,'w',patch,0);tex(u,'b',br,3);gl.uniform1f(u.cap,5);
  const pp=o.pal===undefined?x<PW&&y<PH:!o.pal;gl.uniform4f(u.lim,pp?0:(FY?0:PW),pp?FY:0,pp?PW:W,pp?H:(FY||H));draw();
  if(!o.keep){to(br2);u=use(pBrush);com(u);tex(u,'w',patch,0);tex(u,'b',br,3);tex(u,'s',res,6);gl.uniform1f(u.Q,o.Q);gl.uniform1f(u.flow,o.flow);gl.uniform1f(u.cap,2.2);draw();[br,br2]=[br2,br]}
  if(!pp)for(const w of wells)if(Math.hypot(w.x-x,w.y-y)<w.r+r)w.touched=true;
  mark(x0-2,y0-2,x0+n+2,y0+n+2)},
 // undo keeps whole copies of the wet layer
 remember(){let s=undo.length>=opt.undos?undo.shift():pool.find(p=>p.kind==='u');pool=pool.filter(p=>p!==s);if(!s||s.kind!=='u'){s=set(3,W,H,F16);s.kind='u'}copy(wet,s);s.layers=dry.length;undo.push(s)},
 forget(){pool.push(...undo);undo=[]},
 undo(){const s=undo.pop();if(!s)return false;copy(s,wet);pool.push(s);if(dry.length>s.layers){while(dry.length>s.layers)pool.push(dry.pop());rebake()}all();return true},
 dryOut(){if(dry.length>=opt.layers)return false;E.remember();let d=pool.find(p=>p.kind==='d');if(d)pool=pool.filter(p=>p!==d);else{d=set(3,PW,PH,U8);d.kind='d'}
  gl.bindFramebuffer(gl.FRAMEBUFFER,d.fb);gl.viewport(0,0,PW,PH);gl.disable(gl.SCISSOR_TEST);const u=use(pPackOff);gl.uniform2i(u.off,0,FY);tex(u,'w',wet,0);draw();
  to(wet,0,FY,PW,PH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);dry.push(d);bake(d);all();return true},
 read(set_,x,y,w,h){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,set_.fb);const o=[];for(let i=0;i<3;i++){gl.readBuffer(gl.COLOR_ATTACHMENT0+i);const a=new Float32Array(w*h*4);gl.readPixels(x,y,w,h,gl.RGBA,gl.FLOAT,a);o.push(a)}return o},
 // what is on the brush, and what lies at a spot (top layer first)
 onBrush(){to(avg);const u=use(pAvg);tex(u,'b',br,0);gl.uniform4f(u.area,BN/2,BN/2,BN*.42,BN*.42);gl.uniform1f(u.unit,0);draw();return [].concat(...E.read(avg,0,0,1,1).map(a=>Array.from(a)))},
 at(x,y){x=Math.floor(x);y=Math.floor(H-y);const l=[[].concat(...E.read(wet,x,y,1,1).map(a=>Array.from(a)))];
  if(x<PW&&y>=FY)for(let k=dry.length-1;k>=0;k--){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,dry[k].fb);const o=[];for(let i=0;i<3;i++){gl.readBuffer(gl.COLOR_ATTACHMENT0+i);const a=new Uint8Array(4);gl.readPixels(x,y-FY,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);o.push(...Array.from(a,v=>(v/255)**2*6))}l.push(o)}
  return l},
 // for keeping a painting between visits
 save(){const s=set(3,W,H,U8);copy(wet,s,pPack);const grab=q=>{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,q.fb);return[0,1,2].map(i=>{gl.readBuffer(gl.COLOR_ATTACHMENT0+i);const a=new Uint8Array(q.w*q.h*4);gl.readPixels(0,0,q.w,q.h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a})};
  const o={W,H,wet:grab(s),dry:dry.map(grab)};s.t.forEach(t=>gl.deleteTexture(t));gl.deleteFramebuffer(s.fb);bytes-=3*W*H*4;return o},
 restore(o){if(o.W!==W||o.H!==H)return false;const put=(q,a)=>a.forEach((d,i)=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,q.t[i]);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,q.w,q.h,gl.RGBA,gl.UNSIGNED_BYTE,d)});
  const s=set(3,W,H,U8);put(s,o.wet);copy(s,wet,pUnpack);s.t.forEach(t=>gl.deleteTexture(t));gl.deleteFramebuffer(s.fb);
  dry=o.dry.map(a=>{const d=set(3,PW,PH,U8);d.kind='d';put(d,a);return d});rebake();return true},
 total(){const a=E.read(wet,0,0,W,H),t=new Array(12).fill(0);a.forEach((b,i)=>{for(let k=0;k<b.length;k++)t[i*4+k%4]+=b[k]});return t},
 show(){if(!dirty)return false;const[x0,y0,x1,y1]=dirty;dirty=null;to(null,x0,y0,x1-x0,y1-y0);const u=use(pShow);
  tex(u,'w',wet,0);tex(u,'g',gr,3);tex(u,'sg',sg,7);v3(u,on,'on');gl.uniform4fv(u.pal,PAL);gl.uniform3f(u.palS,.955,.955,.945);gl.uniform3fv(u.LW,lampW);gl.uniform3f(u.lampTint,...lampTint);
  gl.uniform1f(u.asScreen,asScreen);gl.uniform1f(u.relief,opt.relief||1.1);gl.uniform1f(u.varnish,P.K2);gl.uniform2f(u.paper,PW,PH);gl.uniform4f(u.fold,0,FY,0,0);draw();return true}
};
const pPackOff=prog(TEX3('w')+OUT3+`uniform ivec2 off;void main(){ivec2 p=ivec2(gl_FragCoord.xy)+off;o0=sqrt(texelFetch(w0,p,0)/6.);o1=sqrt(texelFetch(w1,p,0)/6.);o2=sqrt(texelFetch(w2,p,0)/6.);}`);
return E}
