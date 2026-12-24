// Rival colonies on the graphics card (WebGL2). Same rules as cpu.js, for every cell at once.
// One texture holds the whole dish: red, green, blue and alpha are the scents of the four species.
(function(root){
const{patches,CAP,SA,TA,DEP,DROP,COL}=root.Rival;
const HASH=`uint hash(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float rnd(inout uint s){s=hash(s);return float(s>>8)/16777216.;}`;
const UPDATE=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec4 a; // x, y, heading, species
uniform sampler2D T,Q;uniform vec2 S;uniform float sd,hate,hunt;uniform vec4 drop;uniform uint seed;uniform int init,K,np,dk;
out vec4 o;
${HASH}
const float TAU=6.2831853,SA=${SA.toFixed(5)},TA=${TA.toFixed(5)};
float sense(int k,vec2 p,float g){vec4 t=texture(T,(p+vec2(cos(g),sin(g))*sd)/S);return t[k]*(1.+hate)-hate*(t.r+t.g+t.b+t.a);}
vec2 disc(inout uint s,float r){float t=rnd(s)*TAU;return vec2(cos(t),sin(t))*sqrt(rnd(s))*r;}
void main(){
 uint s=hash(uint(gl_VertexID)*1664525u+seed);
 if(init==1){int j=gl_VertexID%np;vec4 q=texelFetch(Q,ivec2(j,0),0);
  vec2 p=mod(q.xy+disc(s,q.z),S);o=vec4(p,rnd(s)*TAU,float(j%K));return;}
 vec2 p=a.xy;float g=a.z;int k=int(a.w+.5);
 if(drop.w>0.&&rnd(s)<drop.w){p=mod(drop.xy+disc(s,drop.z),S);k=dk;}
 if(hunt>0.){int h=(k+K-1)%K;if(rnd(s)<hunt*texture(T,p/S)[h]/${CAP}.)k=h;}
 float f=sense(k,p,g),l=sense(k,p,g-SA),r=sense(k,p,g+SA),q=rnd(s);
 if(f>l&&f>r){}else if(f<l&&f<r)g+=(q<.5?-1.:1.)*TA;else if(l>r)g-=TA*q;else if(r>l)g+=TA*q;
 p=mod(p+vec2(cos(g),sin(g)),S);
 o=vec4(p,mod(g,TAU),float(k));
}`;
const NULL_FS=`#version 300 es
precision mediump float;out vec4 c;void main(){c=vec4(0);}`;
const DEPOSIT_VS=`#version 300 es
precision highp float;layout(location=0) in vec4 a;uniform vec2 S;flat out vec4 m;
void main(){int k=int(a.w+.5);m=vec4(k==0,k==1,k==2,k==3)*${DEP}.;gl_Position=vec4((floor(a.xy)+.5)/S*2.-1.,0.,1.);gl_PointSize=1.;}`;
const DEPOSIT_FS=`#version 300 es
precision highp float;flat in vec4 m;out vec4 c;void main(){c=m;}`;
const QUAD=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const DIFFUSE=`#version 300 es
precision highp float;precision highp int;uniform sampler2D T;uniform float decay;out vec4 c;
void main(){ivec2 n=textureSize(T,0),p=ivec2(gl_FragCoord.xy);vec4 s=vec4(0);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texelFetch(T,(p+ivec2(i,j)+n)%n,0);
 c=min(s*decay/9.,${CAP}.);}`;
const PALETTE=`const mat4x3 COL=mat4x3(${COL.flat().map(v=>(v/255).toFixed(4)).join(',')});`;
const PAINT=`#version 300 es
precision highp float;uniform sampler2D T;uniform vec2 S,res,ctr;uniform float zoom,dim;out vec4 c;
${PALETTE}
const vec3 BG=vec3(18,14,6)/255.;
vec3 at(vec2 g){vec4 t=texture(T,g/S),e=t*t;
 return mix(BG,COL*e/(e.r+e.g+e.b+e.a+1e-6),min(1.,sqrt(t.r+t.g+t.b+t.a)*.2));}
void main(){
 vec2 k=S/zoom/res,f=gl_FragCoord.xy/res-.5,g=ctr+vec2(f.x,-f.y)*S/zoom; // dish y runs downwards
 c=vec4((k.x>1.2?(at(g+k*vec2(-.25,-.25))+at(g+k*vec2(.25,-.25))+at(g+k*vec2(-.25,.25))+at(g+k*vec2(.25,.25)))*.25:at(g))*dim,1);}`;
const CELL_VS=`#version 300 es
precision highp float;layout(location=0) in vec4 a;uniform vec2 S,ctr;uniform float zoom,ps;flat out vec3 col;
${PALETTE}
void main(){vec2 d=a.xy-ctr;d-=S*floor(d/S+.5);col=mix(COL[int(a.w+.5)],vec3(1),.35);
 gl_Position=vec4(vec2(d.x,-d.y)*zoom/S*2.,0.,1.);gl_PointSize=ps;}`;
const CELL_FS=`#version 300 es
precision mediump float;flat in vec3 col;uniform float al;out vec4 c;
void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;c=vec4(col,al);}`;
// who holds the ground: a 64 x 48 picture, each pixel the average winner of 16 spots
const SW=64,SH=48;
const HELD=`#version 300 es
precision highp float;uniform sampler2D T;out vec4 c;
void main(){vec4 n=vec4(0);
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec4 t=texture(T,(floor(gl_FragCoord.xy)+(vec2(i,j)+.5)/4.)/vec2(${SW},${SH}));
  float m=max(max(t.r,t.g),max(t.b,t.a));if(m>2.)n+=t.r==m?vec4(1,0,0,0):t.g==m?vec4(0,1,0,0):t.b==m?vec4(0,0,1,0):vec4(0,0,0,1);}
 c=n/16.;}`;

class GpuDish{
  // throws when this machine can't do it, so the page can fall back to CpuDish
  constructor(cv){
    this.cv=cv;const gl=this.gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('no WebGL2');
    if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('no float render targets');
    this.max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const prog=(vs,fs,out)=>{const p=gl.createProgram();
      for(const[t,src]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('shader: '+gl.getShaderInfoLog(s));gl.attachShader(p,s)}
      if(out)gl.transformFeedbackVaryings(p,out,gl.SEPARATE_ATTRIBS);
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link: '+gl.getProgramInfoLog(p));
      const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const m=gl.getActiveUniform(p,i).name;u[m]=gl.getUniformLocation(p,m)}
      return{p,u}};
    this.pUpd=prog(UPDATE,NULL_FS,['o']);this.pDep=prog(DEPOSIT_VS,DEPOSIT_FS);this.pDif=prog(QUAD,DIFFUSE);
    this.pPaint=prog(QUAD,PAINT);this.pCell=prog(CELL_VS,CELL_FS);this.pHeld=prog(QUAD,HELD);
    this.empty=gl.createVertexArray();this.tf=gl.createTransformFeedback();
    this.patch=this.tex(gl.RGBA32F,256,1,gl.NEAREST);
    this.small=this.tex(gl.RGBA8,SW,SH,gl.NEAREST);this.smallFB=this.fb(this.small);
    this.pbo=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,SW*SH*4,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    this.K=3;this.pending=null;this.world=null;
  }
  tex(fmt,w,h,filter){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);
    for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);
    for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);return t}
  fb(t){const gl=this.gl,f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('incomplete framebuffer');return f}
  free(){const gl=this.gl,w=this.world;if(!w)return;w.buf.forEach(b=>gl.deleteBuffer(b));w.vao.forEach(v=>gl.deleteVertexArray(v));w.fb.forEach(f=>gl.deleteFramebuffer(f));w.T.forEach(t=>gl.deleteTexture(t));this.world=null}
  resize(W,H,N){
    const gl=this.gl;this.free();this.W=W;this.H=H;this.N=N;
    const w=this.world={buf:[],vao:[],T:[],fb:[],c:0,t:0};
    for(let i=0;i<2;i++){const b=gl.createBuffer(),v=gl.createVertexArray();w.buf.push(b);w.vao.push(v);
      gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,N*16,gl.DYNAMIC_COPY);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
      const t=this.tex(gl.RGBA16F,W,H,gl.LINEAR);w.T.push(t);w.fb.push(this.fb(t))}
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null); // a buffer bound here could not also receive the cells
    if(gl.getError()===gl.OUT_OF_MEMORY)throw new Error('out of memory');
  }
  seed(K,layout){
    const gl=this.gl,w=this.world,ps=patches(this.W,this.H,K,layout);this.K=K;this.steps=0;this.np=ps.length;
    const d=new Float32Array(256*4);ps.forEach((p,i)=>d.set(p,i*4));
    gl.bindTexture(gl.TEXTURE_2D,this.patch);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RGBA,gl.FLOAT,d);
    for(const f of w.fb){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    this.next=null;this.update({dist:1,hate:0,hunt:0},1);
  }
  drop(x,y,r,k){this.next=[x,y,r,Math.min(0.1,DROP*Math.PI*r*r/(this.W*this.H)),k]}
  bind(unit,t,loc){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,unit)}
  update(P,init){
    const gl=this.gl,w=this.world,{p,u}=this.pUpd,d=this.next||[0,0,0,0,0];this.next=null;
    gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,null); // never sample the texture we are attached to
    this.bind(1,this.patch,u.Q);this.bind(0,w.T[w.t],u.T);
    gl.uniform2f(u.S,this.W,this.H);gl.uniform1f(u.sd,P.dist);gl.uniform1f(u.hate,P.hate);gl.uniform1f(u.hunt,P.hunt);
    gl.uniform4f(u.drop,d[0],d[1],d[2],d[3]);gl.uniform1i(u.dk,d[4]);gl.uniform1i(u.K,this.K);gl.uniform1i(u.np,this.np);
    gl.uniform1ui(u.seed,(Math.random()*4294967295)>>>0);gl.uniform1i(u.init,init);
    gl.bindVertexArray(w.vao[w.c]);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.tf);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,w.buf[1-w.c]);
    gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,this.N);gl.endTransformFeedback();gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
    w.c=1-w.c;
  }
  quad(){this.gl.bindVertexArray(this.empty);this.gl.drawArrays(this.gl.TRIANGLES,0,3)}
  step(P){
    const gl=this.gl,w=this.world;this.update(P,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,w.fb[w.t]);gl.viewport(0,0,this.W,this.H);
    gl.useProgram(this.pDep.p);gl.uniform2f(this.pDep.u.S,this.W,this.H);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(w.vao[w.c]);gl.drawArrays(gl.POINTS,0,this.N);gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,w.fb[1-w.t]);gl.useProgram(this.pDif.p);this.bind(0,w.T[w.t],this.pDif.u.T);gl.uniform1f(this.pDif.u.decay,P.decay);this.quad();
    w.t=1-w.t;this.steps++;
  }
  paint(cv,view){
    const gl=this.gl,w=this.world,{p,u}=this.pPaint,near=Math.max(0,Math.min(1,(view.z*cv.width/this.W-3)/3));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(p);this.bind(0,w.T[w.t],u.T);
    gl.uniform2f(u.S,this.W,this.H);gl.uniform2f(u.res,cv.width,cv.height);gl.uniform2f(u.ctr,view.x,view.y);gl.uniform1f(u.zoom,view.z);
    gl.uniform1f(u.dim,1-0.6*near);this.quad();
    if(near>0){const{p,u}=this.pCell;gl.useProgram(p); // close enough to see the cells themselves
      gl.uniform2f(u.S,this.W,this.H);gl.uniform2f(u.ctr,view.x,view.y);gl.uniform1f(u.zoom,view.z);
      gl.uniform1f(u.ps,Math.max(1.5,Math.min(view.z*cv.width/this.W*0.7,14)));gl.uniform1f(u.al,0.8*near);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(w.vao[w.c]);gl.drawArrays(gl.POINTS,0,this.N);gl.disable(gl.BLEND)}
  }
  // ask who holds the dish; the answer arrives a few frames later so the card never has to stop and wait
  sample(cb){
    const gl=this.gl;
    if(!this.pending){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.smallFB);gl.viewport(0,0,SW,SH);gl.useProgram(this.pHeld.p);this.bind(0,this.world.T[this.world.t],this.pHeld.u.T);this.quad();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo);gl.readPixels(0,0,SW,SH,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      this.pending={cb,s:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};gl.flush();
    }
  }
  poll(){
    const gl=this.gl,q=this.pending;if(!q)return;const r=gl.clientWaitSync(q.s,0,0);
    if(r===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(q.s);this.pending=null;if(r===gl.WAIT_FAILED)return;
    const d=new Uint8Array(SW*SH*4),n=[0,0,0,0];gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,d);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    for(let i=0;i<d.length;i++)n[i&3]+=d[i];const t=n[0]+n[1]+n[2]+n[3]||1;q.cb(n.map(v=>v/t));
  }
}
root.Rival.GpuDish=GpuDish;
})(this);
