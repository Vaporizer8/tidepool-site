// The sky on the graphics card. Every vertex is one ray: it picks a crystal, crosses it, and lands as one point of light.
// The same crystal rules as halo.js, written again in GLSL. halo.js is the one with the tests.
(function () {
'use strict';
const H = window.Halo;
const RAYS = `#version 300 es
precision highp float; precision highp int;
uniform uint uSeed; uniform float uAlt, uPt, uGlint, uBelow; uniform vec4 uAmt, uTilt, uQ; // plate, column, parry, any
uniform vec3 uF, uR, uU; uniform vec2 uScale, uOff; uniform float uN[31]; uniform vec3 uC[31];
out vec3 vCol;
const float PI=3.14159265359, AP=0.86602540378;
uint st; float rnd(){ st=st*747796405u+2891336453u; uint w=((st>>((st>>28u)+4u))^st)*277803737u; w=(w>>22u)^w; return float(w>>8u)/16777216.; }
float gau(){ return sqrt(-2.*log(1.-rnd()))*cos(2.*PI*rnd()); }
vec3 nrm(int f){ if(f==6) return vec3(0,0,1); if(f==7) return vec3(0,0,-1); float a=float(f)*PI/3.; return vec3(cos(a),sin(a),0); }
float fres(float ci,float ct,float a,float b){ float x=(a*ci-b*ct)/(a*ci+b*ct), y=(a*ct-b*ci)/(a*ct+b*ci); return .5*(x*x+y*y); }
void main(){
  gl_Position=vec4(3,3,3,1); gl_PointSize=uPt; vCol=vec3(0);
  st=uint(gl_VertexID)*1664525u+uSeed; rnd(); st^=uSeed*22695477u; rnd();
  vec4 cum=vec4(uAmt.x,uAmt.x+uAmt.y,uAmt.x+uAmt.y+uAmt.z,dot(uAmt,vec4(1))); float r=rnd()*cum.w;
  int k=r<cum.x?0:r<cum.y?1:r<cum.z?2:3; float tilt=uTilt[k], q=uQ[k], phi=2.*PI*rnd(), psi=2.*PI*rnd(), e;
  if(k==0){ float a=gau(), b=gau(); e=PI/2.-length(vec2(a,b))*tilt; }
  else if(k==1) e=gau()*tilt;
  else if(k==2){ e=gau()*tilt; psi=gau()*tilt; }
  else e=asin(2.*rnd()-1.);
  float ce=cos(e),se=sin(e),cp=cos(phi),sp=sin(phi);
  vec3 Z=vec3(ce*cp,ce*sp,se), X=cos(psi)*vec3(-se*cp,-se*sp,ce)+sin(psi)*vec3(-sp,cp,0); mat3 F=mat3(X,cross(Z,X),Z);
  float rr=.00466*sqrt(rnd()), a=2.*PI*rnd(), az=rr*cos(a)/cos(uAlt), el=uAlt+rr*sin(a);
  vec3 dw=-vec3(cos(el)*cos(az),cos(el)*sin(az),sin(el)), d=dw*F; // into the crystal's axes
  int li=min(30,int(rnd()*31.)); float n=uN[li];
  float A[8]; float tot=0.; for(int f=0;f<8;f++){ float c=-dot(d,nrm(f)); A[f]=c>0.?c*(f<6?2.*q:3.*AP):0.; tot+=A[f]; }
  r=rnd()*tot; int f=7; for(int i=0;i<7;i++){ r-=A[i]; if(r<=0.){ f=i; break; } }
  if(A[f]<=0.) return;
  vec3 m=nrm(f), p; 
  if(f<6){ float u=rnd()-.5; p=vec3(AP*m.xy+u*vec2(-m.y,m.x),q*(2.*rnd()-1.)); }
  else { float t=floor(3.*rnd())*2.*PI/3.+PI/6., s=rnd(), v=rnd(); p=vec3(s*vec2(cos(t),sin(t))+v*vec2(cos(t+2.*PI/3.),sin(t+2.*PI/3.)),m.z*q); }
  float w=tot/((12.*q+6.*AP)/4.), ci=-dot(d,m), ct=sqrt(1.-(1.-ci*ci)/(n*n)); vec3 o; bool ok=false;
  if(rnd()<fres(ci,ct,1.,n)){ o=d+2.*ci*m; ok=true; }
  else { vec3 v=d/n+(ci/n-ct)*m;
    for(int h=0;h<10;h++){
      float t=1e9; int g=-1;
      for(int i=0;i<8;i++){ if(i==f) continue; vec3 N=nrm(i); float c=dot(v,N); if(c>1e-6){ float s=((i<6?AP:q)-dot(p,N))/c; if(s<t){ t=s; g=i; } } }
      if(g<0) return; p+=t*v; f=g; vec3 N=nrm(f); float c1=dot(v,N), s2=n*n*(1.-c1*c1);
      if(s2<1.){ float c2=sqrt(1.-s2); if(rnd()>=fres(c1,c2,n,1.)){ o=n*v+(c2-n*c1)*N; ok=true; break; } }
      v-=2.*c1*N;
    } }
  if(!ok) return; o=normalize(F*o); if(dot(o,normalize(dw))>.99999) return; o=-o;
  float c=dot(o,uF); if(c<-.9) return;
  vec2 P=2./(1.+c)*vec2(dot(o,uR),dot(o,uU)); gl_Position=vec4(P*uScale+uOff,0,1); vCol=uC[li]*w;
  if(uGlint>0.){ // a few single crystals, each flashing in its own time
    float ph=fract(uGlint+rnd()); vCol=max(vCol,vec3(.0))*.8+.25; vCol*=pow(sin(PI*ph),6.)*(.25+rnd()); gl_PointSize=uPt*(.7+.9*rnd()); if(o.z<uBelow) vCol*=0.; }
}`;
const RAYF = `#version 300 es
precision highp float; in vec3 vCol; out vec4 o; uniform float uGlint;
void main(){ float k=1.; if(uGlint>0.){ vec2 q=gl_PointCoord*2.-1.; k=max(0.,1.-dot(q,q)); k*=k; } o=vec4(vCol*k,1); }`;
const QUAD = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const MIX = `#version 300 es
precision highp float; uniform highp sampler2D uOld,uNew; uniform float uK,uS; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); o=vec4(mix(texelFetch(uOld,p,0).rgb,texelFetch(uNew,p,0).rgb*uS,uK),1); }`;
const SHOW = `#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D uAcc; uniform vec2 uRes,uAccRes,uScale,uOff; uniform vec3 uF,uR,uU; uniform float uAlt,uGain,uSig,uExp; uniform int uView; out vec4 o;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n1(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float spruce(float az,float cell,float base,float tall,float seed){ // skyline height in degrees
  float best=0.; float c=floor(az/cell);
  for(float i=-2.;i<=2.;i++){ float id=c+i, x=(id+.5+.7*(h1(id+seed)-.5))*cell, ht=base+tall*pow(h1(id*1.7+seed),1.6), dx=abs(az-x), wid=ht*.2+.12;
    float y=ht*(1.-dx/wid); y-= .16*ht*fract(y/ht*7.)*step(0.,y); best=max(best,y); }
  return best; }
vec3 toLin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){
  vec2 ndc=gl_FragCoord.xy/uRes*2.-1., P=(ndc-uOff)/uScale; float r2=dot(P,P)/4.;
  vec3 v=(uF*(1.-r2)+uR*P.x+uU*P.y)/(1.+r2);
  float el=degrees(asin(clamp(v.z,-1.,1.))), az=degrees(atan(v.y,v.x)), alt=degrees(uAlt);
  vec3 s=vec3(cos(uAlt),0,sin(uAlt)); float sep=degrees(acos(clamp(dot(v,s),-1.,1.)));
  if(uView==1&&el<-9.){ o=vec4(.027,.05,.085,1); return; }
  // light gathered so far, softened while the rays are few
  vec2 q=gl_FragCoord.xy/uRes*uAccRes; vec3 L=vec3(0); float W=0.; int R=uSig<.75?1:uSig<1.5?2:4;
  for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){ vec2 c=floor(q)+vec2(i,j)+.5; vec2 dd=c-q; float w=exp(-dot(dd,dd)/(2.*uSig*uSig)); L+=w*texelFetch(uAcc,clamp(ivec2(c),ivec2(0),ivec2(uAccRes)-1),0).rgb; W+=w; }
  L*=uGain*(1.+r2)*(1.+r2)/W;
  // the air behind it
  float low=exp(-alt/14.), up=clamp(el/90.,0.,1.);
  vec3 zen=toLin(vec3(.045,.17,.43)), hor=toLin(mix(vec3(.38,.58,.82),vec3(.72,.62,.62),low));
  vec3 sky=mix(hor,zen,pow(up,.42)); vec3 sunc=mix(vec3(1.,.95,.87),vec3(1.,.70,.40),low);
  float veil=.9+.2*n2(vec2(az*.05,el*.16)+3.)*n2(vec2(az*.02,el*.05));
  sky*=veil; sky+=sunc*(.5*exp(-sep/3.5)+.16*exp(-sep/17.));
  if(uView==2&&el<0.){ float d=-el; vec3 cl=mix(hor*1.05,toLin(vec3(.17,.27,.42)),clamp(d/38.,0.,1.)); float t=1./tan(radians(d+1.)); vec2 g=vec2(cos(radians(az)),sin(radians(az)))*t; cl*=.86+.28*n2(g*3.)*exp(-t*.08)+.10*n2(g*9.); sky=cl; }
  float lum=dot(max(L,0.),vec3(.2126,.7152,.0722))*uExp; vec3 tint=L*uExp/max(lum,1e-5); float c=.62*log(1.+.16*lum); 
  vec3 glow=max(mix(vec3(1),tint,.92),0.)*c*sunc;
  float disc=smoothstep(.75,.35,sep)*6.+3.*exp(-sep/.75);
  vec3 col=sky+glow*(.55)+sunc*disc;
  if(uView<2){ // ground: far hills, a line of spruces, snow
    float fog=1.; float hill=1.1+1.5*n1(az*.09+4.)+.5*n1(az*.31);
    float edge=.25+.75*smoothstep(8.,42.,abs(az)); 
    float far=.7+spruce(az+7.,.55,.35,1.3,11.), near=spruce(az,1.7,.8,1.+5.5*edge,3.)*step(.34,n1(az*.13+1.3)+.35*edge);
    vec3 snowFar=mix(hor,toLin(vec3(.50,.60,.74)),.6);
    float px=degrees(1.)*.0022;
    col=mix(col,mix(snowFar*.62,sunc*.30,.12),smoothstep(hill+px,hill-px,el));
    col=mix(col,mix(toLin(vec3(.23,.32,.43)),hor*.5,.35),smoothstep(far+px,far-px,el));
    if(el<0.){ float d=-el; float t=1./tan(radians(d+.6)); vec2 g=vec2(cos(radians(az)),sin(radians(az)))*t;
      vec3 snow=mix(toLin(vec3(.66,.74,.86)),toLin(vec3(.36,.47,.64)),clamp(d/11.,0.,1.)); snow*=.86+.24*n2(g*vec2(1.4,2.2)); snow+=sunc*.22*exp(-abs(az)/13.)*exp(-d/7.); col=snow; }
    float foot=-.45-.7*n1(az*.21); if(el>foot-.01&&near>0.) col=mix(col,toLin(vec3(.055,.095,.125)),smoothstep(near+px,near-px,el)*smoothstep(foot-.1,foot+.1,el));
  }
  col=1.-exp(-col*1.25); col=pow(col,vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)/255.;
  o=vec4(col,1);
}`;

window.HaloSky = function (canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const full = gl.getExtension('EXT_color_buffer_float'); if (!full && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
  };
  const rays = prog(RAYS, RAYF), mix = prog(QUAD, MIX), show = prog(QUAD, SHOW);
  gl.bindVertexArray(gl.createVertexArray());
  gl.useProgram(rays.p); gl.uniform1fv(rays.u.uN, H.ICE); gl.uniform3fv(rays.u.uC, H.RGB.flat());
  let W = 0, HH = 0, tmp, acc = [], deep = !!full;
  const target = f => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, f, W, HH);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };
  const drop = t => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
  const S = { gl, frames: 0, count: 0, cam: null };
  S.resize = (w, h) => {
    if (w === W && h === HH) return; W = w; HH = h; canvas.width = w; canvas.height = h; drop(tmp); acc.forEach(drop);
    tmp = target(gl.RGBA16F); acc = [0, 1].map(() => target(deep ? gl.RGBA32F : gl.RGBA16F));
    if (!acc[0].ok && deep) { deep = false; acc.forEach(drop); acc = [0, 1].map(() => target(gl.RGBA16F)); }
    S.clear();
  };
  S.clear = () => { S.frames = 0; S.count = 0; };
  const camera = u => { const c = S.cam; gl.uniform3fv(u.uF, c.f); gl.uniform3fv(u.uR, c.r); gl.uniform3fv(u.uU, c.u); gl.uniform2f(u.uScale, c.sx, c.sy); gl.uniform2f(u.uOff, 0, c.oy); };
  const setRays = (state, seed, pt, glint) => {
    const u = rays.u, m = state.mix, four = k => H.KINDS.map(x => m[x][k]); gl.useProgram(rays.p); camera(u);
    gl.uniform1ui(u.uSeed, seed >>> 0); gl.uniform1f(u.uAlt, state.alt * H.RAD); gl.uniform1f(u.uPt, pt); gl.uniform1f(u.uGlint, glint); gl.uniform1f(u.uBelow, state.view === 'plane' ? -2 : .06);
    gl.uniform4fv(u.uAmt, four('amount')); gl.uniform4fv(u.uTilt, four('tilt').map(x => x * H.RAD)); gl.uniform4fv(u.uQ, four('q'));
  };
  // add n rays to the running average
  S.add = (state, n) => {
    if (H.KINDS.every(k => !state.mix[k].amount)) return;
    gl.viewport(0, 0, W, HH); gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    setRays(state, (Math.random() * 4294967296) >>> 0, 1, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
    // the average is kept per million rays, so frames of any size can be mixed
    const k = n / (S.count + n); gl.useProgram(mix.p); gl.bindFramebuffer(gl.FRAMEBUFFER, acc[1].fb);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc[0].tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
    gl.uniform1i(mix.u.uOld, 0); gl.uniform1i(mix.u.uNew, 1); 
    gl.uniform1f(mix.u.uK, k); gl.uniform1f(mix.u.uS, 1e6 / n);
    gl.drawArrays(gl.TRIANGLES, 0, 3); acc.reverse(); S.count += n; S.frames++;
  };
  S.draw = (state, o) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, HH); const u = show.u, c = S.cam; gl.useProgram(show.p); camera(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc[0].tex); gl.uniform1i(u.uAcc, 0); gl.uniform2f(u.uRes, W, HH); gl.uniform2f(u.uAccRes, W, HH);
    const px = (2 / (W * c.sx)) * (2 / (HH * c.sy)); // solid angle of the pixel at the centre
    const dens = S.count / (W * HH), sig = o.sig || Math.min(3, Math.max(.5, 1.9 * Math.pow(dens, -.25)));
    gl.uniform1f(u.uGain, S.count ? 4 * Math.PI / px / 1e6 : 0); gl.uniform1f(u.uSig, sig); gl.uniform1f(u.uExp, state.exposure); gl.uniform1f(u.uAlt, state.alt * H.RAD); gl.uniform1i(u.uView, { sun: 0, all: 1, plane: 2 }[state.view]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.glints) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); setRays(state, 77, o.pt, 1 + o.t % 1); gl.drawArrays(gl.POINTS, 0, o.glints); gl.disable(gl.BLEND); }
  };
  S.pixels = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, acc[0].fb); const a = new Float32Array(W * HH * 4); gl.readPixels(0, 0, W, HH, gl.RGBA, gl.FLOAT, a); return a; };
  return S;
};
})();
