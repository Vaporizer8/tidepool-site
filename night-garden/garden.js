// The garden. No images: every blade, petal, star and roof is worked out in the shaders below.
// Pass 1 paints the garden as if by daylight, scaled to the light there is, into a texture.
// Pass 2 looks at that texture with an eye (or a camera) and decides what can be seen.
(function(root){
const KINDS=[
 {id:'poppy',name:'Poppy',rgb:[.66,.028,.018],size:.056,h:[.45,.72],leaf:[.075,.14,.05]},
 {id:'cornflower',name:'Cornflower',rgb:[.055,.11,.68],size:.036,h:[.5,.8],leaf:[.10,.15,.09]},
 {id:'lavender',name:'Lavender',rgb:[.24,.15,.56],size:.0135,h:[.4,.62],leaf:[.11,.15,.10]},
 {id:'primrose',name:'Evening primrose',rgb:[.84,.74,.13],size:.036,h:[.6,.95],leaf:[.07,.14,.04]},
 {id:'tobacco',name:'Flowering tobacco',rgb:[.84,.87,.80],size:.046,h:[.55,.9],leaf:[.08,.16,.045]}];
const HOR=-.14, CAM=.55, LOOK=125;          // horizon on screen, eye height in metres, compass direction

const COMMON=`#version 300 es
precision highp float;
uniform float uAsp,uF,uTime,uNow,uWind;
uniform vec3 uAmb,uMoonL,uHaze;
const float HOR=${HOR},CAM=${CAM};
`;
const STEM=`
layout(location=0) in vec4 a0; // x, z, height, width
layout(location=1) in vec4 a1; // lean, curl, phase, birth
float grown(){return smoothstep(0.,1.,clamp((uNow-a1.w)/7.,0.,1.));}
vec2 stem(float t){
  float x=a0.x,z=a0.y,ph=a1.z,g=grown(),h=a0.z*g;
  float gust=.55+.45*sin(x*.7-uTime*.23+z*.4)*sin(uTime*.11+1.);
  float w=.055*sin(x*1.3-uTime*.9+z)+.03*sin(x*2.9-uTime*1.7+ph*3.)+.014*sin(uTime*2.6+ph*6.28);
  float o=a1.x*pow(t,1.6)+w*gust*uWind*t*t;
  return vec2(x+h*o+a1.y*h*sin(t*3.14159)*.5, h*t*(1.-.45*o*o));
}
vec4 proj(vec2 p,float z){return vec4(uF*p.x/(z*uAsp),HOR+uF*(p.y-CAM)/z,0.,1.);}
`;
const SHADE=`
vec3 enc(vec3 c){return sqrt(clamp(c/1.6,0.,1.));}
vec3 light(vec3 alb,float y,float side){
  float ao=mix(.16,1.,smoothstep(-.02,.52,y));
  return alb*(uAmb*ao+uMoonL*ao*(.35+.65*clamp(side,0.,1.)));
}
vec3 haze(vec3 c,float z){return mix(c,uHaze,1.-exp(-max(z-1.,0.)*.055));}
`;

const BLADE_V=COMMON+STEM+`
layout(location=2) in vec4 a2; // colour, soft tip (1 grass, 0 stem, 2 leaf)
layout(location=3) in vec4 a3; // leaf: where on the stem, length, angle, width
uniform float uPx;
out vec4 vC;out vec3 vP;
vec2 leaf(float t){vec2 b=stem(a3.x);float a=a3.z+.05*sin(uTime*1.3+a1.z*9.+a3.x*7.)*uWind,l=a3.y*grown();
  return b+l*t*vec2(cos(a),sin(a))+vec2(0.,-l*.55*t*t);}
void main(){
  float t=float(gl_VertexID/2)/8.,s=float(gl_VertexID%2)*2.-1.,k=a2.w,w;
  vec2 p,q;
  if(k>1.5){p=leaf(t);q=leaf(t+.02);w=a3.w*sin(3.14159*pow(t,.75))+.0006;}
  else{p=stem(t);q=stem(t+.02);w=a0.w*(k>.5?1.-t*t*.96:1.-.45*t);}
  vec2 d=normalize(q-p+vec2(0.,1e-5)),n=vec2(-d.y,d.x);
  float px=w*uF/a0.y*uPx;            // half width in pixels: thin things fade instead of flickering
  float fade=min(1.,px/.6);w=max(w,.6*a0.y/(uF*uPx));
  p+=n*s*w;
  gl_Position=proj(p,a0.y);
  vC=vec4(a2.rgb*(k>1.5?1.:.75+.4*t),fade);vP=vec3(p.y,s*sign(n.x+1e-4),a0.y);
}`;
const BLADE_F=COMMON+SHADE+`
in vec4 vC;in vec3 vP;out vec4 o;
void main(){float m=.82+.3*smoothstep(.0,1.,abs(vP.y))-.18*step(0.,-vP.y);
  o=vec4(enc(haze(light(vC.rgb*m,vP.x,.5+.5*vP.y),vP.z)),vC.a);}`;

const HEAD_V=COMMON+STEM+`
layout(location=2) in vec4 b0; // where on the stem, size, kind, seed
layout(location=3) in vec4 b1; // colour, sideways step
uniform vec2 uOpen;            // evening flowers, moths about
out vec2 vQ;out vec3 vC,vP;flat out vec4 vK;
void main(){
  vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  float k=b0.z,sd=b0.w,g=grown(),op=smoothstep(.55,1.,clamp((uNow-a1.w)/7.,0.,1.)),sz=b0.y*mix(.35,1.,op);
  vec2 p;float r;
  if(k>5.5){ // a moth, wandering between flowers
    float T=uTime*.33+sd*50.;
    p=a0.xz+vec2(sin(T)*.34+sin(T*2.7)*.13+sin(T*7.1)*.03,sin(T*1.7+1.)*.1+sin(T*4.3)*.06);
    r=.5*sin(T*2.1);op=uOpen.y;if(uOpen.y<.02)sz=0.;
  }else{
    p=stem(b0.x);vec2 d=stem(b0.x+.02)-p;r=-atan(d.x,d.y+1e-5)+(sd-.5)*.7;p.x+=b1.w*g;
    if(k==3.||k==4.)op*=mix(k==4.?.22:.05,1.,smoothstep(sd*.5,sd*.5+.5,uOpen.x));
  }
  float cs=cos(r),sn=sin(r);vQ=c*1.12;vec2 e=c*1.12*sz;
  gl_Position=proj(p+vec2(cs*e.x-sn*e.y,sn*e.x+cs*e.y),a0.y);
  vC=b1.rgb;vP=vec3(p.y,cs,a0.y);vK=vec4(k,sd,op,sz);
}`;
const HEAD_F=COMMON+SHADE+`
in vec2 vQ;in vec3 vC,vP;flat in vec4 vK;out vec4 o;
void main(){
  float k=vK.x,sd=vK.y,op=vK.z;vec2 q=vQ;vec3 col=vec3(0.);float a=0.,aa=max(fwidth(q.x)*1.2,.004);
  if(k>5.5){ // moth: two beating wings
    float f=.25+.75*abs(sin(uTime*19.+sd*9.));q.x=abs(q.x)/f;
    float d=length((q-vec2(.42,.1))*vec2(1.,1.35))-.42;d=min(d,length((q-vec2(.3,-.32))*vec2(1.2,1.))-.3);
    a=smoothstep(aa/f,-aa/f,d)*op;col=vC*(.8+.3*q.y);
    if(a<.01)discard;o=vec4(enc(haze(light(col,.6,.7),vP.z)),a);return;
  }
  if(k==2.){ // one lavender floret
    float d=length(q*vec2(1.15,.85))-.8;a=smoothstep(aa,-aa,d);
    col=vC*(.55+.55*smoothstep(-.8,.8,q.y))*(.75+.5*sd);
  }else{
    float n=k==1.?9.:k==4.?5.:4.;
    float tilt=k==0.?mix(.34,.95,sqrt(fract(sd*7.3))):mix(.55,1.,fract(sd*5.1));
    q.y=(q.y+(1.-tilt)*.18)/tilt;
    vec3 P=k==0.?vec3(.43,.53,.60):k==1.?vec3(.60,.37,.20):k==3.?vec3(.47,.49,.50):vec3(.52,.45,.31);
    P.z*=mix(.42,1.,op);P.xy*=mix(k==4.?.5:.72,1.,op);
    if(k==4.){float d=length(q)-.33*op;a=smoothstep(aa,-aa,d);col=vC*.8;}
    for(float i=0.;i<n;i++){
      float j=k==0.?(i<2.?i*2.:i*2.-3.):i;       // poppies: one pair of petals over the other
      float t=(j+sd*1.7)/n*6.28318+sin(i*5.+sd*40.)*.09;
      vec2 u=vec2(cos(t),sin(t)),l=vec2(dot(q,u),dot(q,vec2(-u.y,u.x)));
      float rv=P.z*(k==1.?.45+.9*smoothstep(.25,.95,l.x):1.);
      float d=length((l-vec2(P.x,0.))/vec2(P.y,rv))-1.;d*=min(P.y,rv);
      float an=atan(l.y,l.x-P.x);
      if(k==0.)d+=.018*sin(an*7.+sd*30.+i*2.)+.012*sin(an*15.+i);
      if(k==1.)d+=.07*smoothstep(.65,.95,l.x)*cos(l.y*40.);
      if(k==3.)d+=.13*exp(-l.y*l.y*90.)*smoothstep(.6,.95,l.x);
      if(k==4.)d-=.03*smoothstep(.7,1.,l.x);
      float m=smoothstep(aa,-aa,d);
      col*=mix(1.,.62,smoothstep(.13,0.,d)*step(0.,d)); // shadow on the petal beneath
      float v=.5+.5*sin(l.y/max(l.x+.15,.1)*(k==0.?34.:22.)+i);
      float s=(.60+.46*smoothstep(0.,.95,l.x))*(.93+.09*v)*(1.+.16*dot(u,vec2(-.2,1.)));
      s*=1.-.22*smoothstep(-.12,0.,d);
      vec3 c=vC*s;
      if(k==0.)c=mix(c,vec3(.012,.008,.014),smoothstep(.36,.2,length((l-vec2(.17,0.))*vec2(1.,.8))));
      if(k==3.)c=mix(c,vC*vec3(.7,.8,.5),smoothstep(.4,0.,l.x));
      col=mix(col,c,m);a=max(a,m);
    }
    float r=length(q);
    if(k==0.){float th=atan(q.y,q.x),ring=smoothstep(.07,.02,abs(r-.24-.03*sin(th*17.)))*(.5+.5*sin(th*23.));
      col=mix(col,vec3(.05,.035,.05),ring*.9*op);col=mix(col,vec3(.13,.19,.07)*(.8+.4*sin(th*8.)*step(.04,r)),smoothstep(aa,-aa,r-.13));}
    if(k==1.){float th=atan(q.y,q.x);float d=r-.27-.06*sin(th*11.);col=mix(col,vec3(.17,.05,.33)*(.6+.7*sin(q.x*48.)*sin(q.y*48.)+.3),smoothstep(aa,-aa,d));a=max(a,smoothstep(aa,-aa,d));}
    if(k==3.){float th=atan(q.y,q.x);float d=r-.2*(.4+.6*pow(abs(cos(th*2.+.6)),6.));col=mix(col,vec3(.86,.85,.4),smoothstep(aa,-aa,d)*op);}
    if(k==4.)col=mix(col,vec3(.18,.25,.08),smoothstep(.09,.05,r)*op);
  }
  if(a<.01)discard;
  o=vec4(enc(haze(light(col,vP.x+q.y*vK.w,.5+.5*q.x),vP.z)),a);
}`;

const SKY_V=`#version 300 es
out vec2 vN;void main(){vN=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(vN,0.,1.);}`;
const SKY_F=COMMON+SHADE+`
in vec2 vN;out vec4 o;
uniform vec3 uZen,uHorz,uGlow,uMoon;   // uMoon: azimuth from view centre and height (radians), up or not
uniform vec4 uBelt;uniform float uStars,uTurn,uPx,uWindow,uGlowX;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){return .5*ns(p)+.25*ns(p*2.03+7.)+.125*ns(p*4.1+3.)+.0625*ns(p*8.3+1.);}
float box(vec2 p,vec2 b){p=abs(p)-b;return max(p.x,p.y);}
void main(){
  vec2 s=vec2(vN.x*uAsp,vN.y-HOR)/uF;float px=2./(uPx*2.*uF);float az=atan(s.x),el=atan(s.y*cos(az));
  float emit=0.;vec3 c;
  float up=max(el,0.);
  c=mix(uHorz,uZen,1.-exp(-up*3.2));
  c+=uBelt.rgb*exp(-pow((up-uBelt.w)/.10,2.));                       // pink band opposite the sunset
  float gd=az-uGlowX;c+=uGlow*exp(-up*5.5)*exp(-gd*gd*.9);
  c+=uHorz*.10*(fb(vec2(s.x*2.2+uTime*.006,2.6)/(max(s.y,0.)+.16)*vec2(1.,1.6))-.45)*smoothstep(.02,.2,up)*2.6;
  // stars, turning with the hours
  if(uStars>.01){
    vec2 g=vec2(az-uTurn*.75,el+uTurn*.12)*24.;vec2 id=floor(g),f=fract(g);float r=h1(id+3.);
    vec2 sp=.2+.6*vec2(h1(id+11.),h1(id+29.));float d=length(f-sp)/24./px;
    float mag=pow(h1(id+51.),7.)*1.6+.1;
    float tw=1.+.35*sin(uTime*(2.+3.*r)+r*60.)*smoothstep(.6,.1,el);
    float st=uStars*step(.35,r)*mag*tw*exp(-d*d*mix(1.1,.35,min(mag,1.)))*smoothstep(.02,.25,el);
    c+=vec3(1.,.98,.95)*st;emit=min(st*.5,.45);
  }
  if(uMoon.z>0.){
    vec2 m=vec2(tan(uMoon.x),tan(uMoon.y)/cos(uMoon.x));vec2 d=(s-m)/.0135;float r=length(d);
    vec3 mc=mix(vec3(1.,.62,.34),vec3(1.,.95,.86),smoothstep(.03,.4,uMoon.y));
    c+=mc*uMoon.z*(.10*exp(-r*.22)+.05*exp(-r*.05));
    float disc=smoothstep(px/.0135,-px/.0135,r-1.);
    if(disc>0.){vec3 n=vec3(d,sqrt(max(0.,1.-r*r)));vec3 L=normalize(vec3(-.66,-.36,.80));
      float lit=smoothstep(-.02,.2,dot(n,L));float maria=.72+.5*fb(d*1.9+4.);
      c=mix(c,mc*lit*maria*.9+c*(1.-lit),disc*uMoon.z);emit=max(emit*(1.-disc),disc*lit*uMoon.z);}
  }
  // far wood, cottage, hedge
  float wood=.035+.075*fb(vec2(s.x*5.+2.,0.))+.028*fb(vec2(s.x*26.,3.))+.05*exp(-pow((s.x+.62)/.16,2.));
  float base=wood;
  for(float k=0.;k<3.;k++){float n=19.+k*13.,q=s.x*n+k*3.7,id=floor(q),ex=(fract(q)-.5-(h1(vec2(id,k))-.5)*.4)/n,rr=(.027-.006*k)*(.75+.5*h1(vec2(id,k+9.)));
    wood=max(wood,base-.014+.016*h1(vec2(id,k+5.))+sqrt(max(0.,rr*rr-ex*ex)));}
  wood+=.004*(ns(s*170.)-.5);
  float w=smoothstep(px,-px,s.y-wood);
  c=mix(c,mix(vec3(.035,.055,.03)*(uAmb+uMoonL*.6)*(.7+.6*fb(s*60.)),uHaze,.42),w);emit*=1.-w;
  vec2 h=s-vec2(-.1,.0);
  float wall=box(h-vec2(0.,.026),vec2(.058,.03)),roof=max(abs(h.x)*.0+box(h-vec2(0.,.075),vec2(.068,.024)),(abs(h.x)-.068)+(h.y-.05)*.55);
  float chim=box(h-vec2(.032,.098),vec2(.0065,.018));
  c=mix(c,mix(vec3(.30,.26,.21)*(uAmb+uMoonL),uHaze,.22),smoothstep(px,-px,min(wall,chim)));
  c=mix(c,mix(vec3(.075,.05,.04)*(uAmb+uMoonL)*(.85+.3*step(.5,fract(h.y*180.))),uHaze,.22),smoothstep(px,-px,roof));
  float hs=smoothstep(px,-px,min(min(wall,roof),chim));emit*=1.-hs;
  vec2 wq=h-vec2(-.022,.032);float win=smoothstep(px,-px,box(wq,vec2(.0095,.011)))*(1.-.75*smoothstep(px,-px,min(abs(wq.x),abs(wq.y))-.0009));
  c=mix(c,mix(vec3(.02),vec3(1.5,.78,.28),uWindow),win);emit=max(emit,win*uWindow);
  float glow=uWindow*exp(-length(wq)*46.)*.5*(1.-win);c+=vec3(1.,.5,.16)*glow;emit=max(emit,min(glow*1.5,.6));
  float hedge=.012+.011*fb(vec2(s.x*42.,9.))+.009*fb(vec2(s.x*9.,1.));
  float hg=smoothstep(px,-px,s.y-hedge);
  c=mix(c,mix(vec3(.04,.07,.03)*(uAmb+uMoonL*.7)*(.5+fb(vec2(s.x*90.,s.y*130.))),uHaze,.3),hg);emit*=1.-hg;
  if(s.y<0.){float z=CAM/-s.y;vec2 g=vec2(s.x*z,z);
    vec3 e=vec3(.045,.075,.028)*(.45+.9*fb(g*vec2(7.,2.5)));
    float a=smoothstep(0.,-.012,s.y);c=mix(c,haze(e*(uAmb*.5+uMoonL*.5),min(z,7.)),a);}
  o=vec4(enc(c),emit);
}`;

// Glow-worms: they carry their own light, so they are added on top and marked as light sources.
const WORM_V=COMMON+STEM+`
layout(location=2) in vec4 b0;uniform float uClock;out vec2 vQ;out float vI;
void main(){vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;vQ=c;
  float on=22.25+b0.w*.7;vI=smoothstep(on,on+.12,uClock)*smoothstep(on+2.1,on+1.95,uClock);
  gl_Position=proj(stem(1.)+c*.075,a0.y);if(vI<=0.)gl_Position=vec4(2.,2.,0.,1.);}`;
const WORM_F=`#version 300 es
precision highp float;in vec2 vQ;in float vI;out vec4 o;
void main(){float r=length(vQ),b=vI*(smoothstep(.085,.03,length(vQ*vec2(1.,.62)))+.30*exp(-r*7.)*smoothstep(1.,.5,r));
  o=vec4(vec3(.46,1.,.16)*b,b);}`;

const EYE_F=`#version 300 es
precision highp float;
in vec2 vN;out vec4 o;uniform sampler2D uT;uniform vec2 uRes;
uniform float uLux,uEye,uExp,uSeed,uAsp;
vec3 dec(vec3 c){return c*c*1.6;}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 uv=vN*.5+.5;
  // how far gone is colour here, on the whole? (sharpness follows it)
  float g=uEye*.04/(.04+.18*uLux/3.14159);
  vec4 t=texture(uT,uv);
  if(g>.05){float r=g*uRes.y/900.*1.25;vec4 b=t*2.;for(int i=0;i<6;i++){float a=float(i)*1.0472+.4;b+=textureLod(uT,uv+vec2(cos(a),sin(a))*r/uRes,g*.6);}
    t=mix(b/8.,t,clamp(t.a*1.5,0.,1.));}
  vec3 c=dec(t.rgb);
  float X=dot(c,vec3(.4124,.3576,.1805)),Y=dot(c,vec3(.2126,.7152,.0722)),Z=dot(c,vec3(.0193,.1192,.9505));
  float V=max(0.,Y*(1.33*(1.+(Y+Z)/max(X,1e-5))-1.68))/${(1.33*(1+(1+1.089)/.9505)-1.68).toFixed(4)}; // brightness for rods
  float L=Y*uLux/3.14159;                                          // real luminance, cd/m2
  float s=uEye*.04/(.04+L)*(1.-clamp(t.a*1.3,0.,1.));              // share of rods
  vec3 seen=mix(c,V*vec3(.62,.90,1.42),s);
  vec3 bloom=vec3(0.);for(float l=3.;l<7.;l++){vec4 b=textureLod(uT,uv,l);bloom+=dec(b.rgb)*b.a;}
  seen=seen*uExp+bloom*.32;
  float n=h1(gl_FragCoord.xy+uSeed*vec2(37.,17.))+h1(gl_FragCoord.yx+uSeed*vec2(11.,53.)+9.)-1.;
  seen+=n*s*(.004+.05*sqrt(max(seen.g,0.))*.35);
  seen*=1.-.22*dot(vN,vN)*.5;
  seen=max(seen,0.)*2.1;seen=pow(seen,vec3(1.14))*(1.+seen*.12)/(1.+seen*.75);
  o=vec4(pow(clamp(seen,0.,1.),vec3(1./2.2))+(h1(gl_FragCoord.xy)-.5)/255.,1.);
}`;

function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const NL=18,Z0=.72,Z1=9;
const layerOf=z=>Math.max(0,Math.min(NL-1,Math.floor(NL*(1-Math.log(z/Z0)/Math.log(Z1/Z0)))));

function create(canvas){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'low-power'});
  if(!gl)return null;
  const prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
      if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}};
  let P;
  const setup=()=>{P={sky:prog(SKY_V,SKY_F),blade:prog(BLADE_V,BLADE_F),head:prog(HEAD_V,HEAD_F),worm:prog(WORM_V,WORM_F),eye:prog(SKY_V,EYE_F)};
    P.bBlade=gl.createBuffer();P.bHead=gl.createBuffer();P.bWorm=gl.createBuffer();P.vao=gl.createVertexArray();P.none=gl.createVertexArray();P.W=0};
  setup();
  let asp=1,F=1.75,layers=[],worms=0,planted=[],wild=true,grownAt=0;
  const set=(p,k,...v)=>{const l=p.u[k];if(l!==undefined)gl['uniform'+v.length+'f'](l,...v)};

  function plant(out,r,kind,x,z,h,birth,lean){
    const K=KINDS[kind],ph=r()*6.28,L=out[layerOf(z)],a=[x,z,h,kind===2?.0016:.0026,lean,(r()-.5)*.12,ph,birth];
    const jit=.85+.3*r(),leaf=K.leaf.map(c=>c*jit);
    L.b.push(...a,...leaf,0,0,0,0,0);
    const n=kind===2?5:kind===1?6:kind===4?6:7;
    for(let i=0;i<n;i++){const at=kind===2?.03+.25*r():.05+.72*(i+r()*.6)/n,side=(i%2?1:-1),up=.35+.7*r();
      const len=(kind===4?.17:kind===2?.13:kind===3?.12:.13)*(1.15-at*.8)*(.8+.4*r());
      L.b.push(...a,...leaf,2,at,len,side>0?up:3.14159-up,kind===4?.026:kind===3?.011:kind===0?.010:.0045)}
    const head=(at,s,dx,c)=>L.h.push(...a,at,s,kind,r(),...c,dx);
    const tint=.9+.2*r(),c=K.rgb.map(v=>v*tint);
    if(kind===2){for(let i=0;i<22;i++){const f=i/22;if(i>3&&i<6)continue;head(.70+.30*f,K.size*(1.1-.45*f)*(.85+.3*r()),(i%3-1)*.0088*(1.1-.6*f),c)}}
    else if(kind===3){for(let i=0;i<5;i++)head(.80+.045*i,K.size*(i>3?.8:1)*(.85+.25*r()),((i%2)-.5)*.062*(1.2-i*.18),c)}
    else if(kind===4){for(let i=0;i<4;i++)head(.76+.08*i,K.size*(.85+.25*r()),((i%2)-.5)*(i>2?0:.105)*(1.2-i*.2),c)}
    else head(1,K.size*(kind?.85+.35*r():.68+.45*r()),0,c);
  }
  function build(){
    const out=Array.from({length:NL},()=>({b:[],h:[]})),r=rng(1224),half=z=>z*asp/F+.25;
    for(let l=0;l<NL;l++){
      const z0=Z0*Math.pow(Z1/Z0,l/NL),k=Math.pow(Z1/Z0,1/NL);
      for(let i=0;i<420;i++){const u=r(),z=z0*Math.pow(k,r()),x=(u*2-1)*(z*1.35+.25),q=[r(),r(),r(),r(),r(),r()];
        if(Math.abs(x)>half(z))continue;
        const h=(.12+.34*q[0]*q[0])*(1+.2*Math.sin(x*2.1+z)),g=.75+.5*q[1],dry=q[2]>.9?1:0;
        out[layerOf(z)].b.push(x,z,h,.0017+.0022*q[3],(q[4]-.5)*.9,(q[5]-.5)*.2,q[1]*6.28,grownAt-6+q[0]*4,
          (.055+.09*dry)*g,(.115+.05*dry)*g,(.035+.01*dry)*g,1,0,0,0,0)}
      if(wild)for(let i=0;i<20;i++){const z=z0*Math.pow(k,r()),x=(r()*2-1)*(z*1.3+.2),n=r(),a=r(),b=r(),lean=(r()-.5)*.3,s=r()*1e9|0;
        if(Math.abs(x)>half(z)||z<.95&&b>.45||z>1.1&&Math.abs(x/z+.1)<.085)continue; // a gap, so the cottage shows
        // flowers of a kind stand together: each kind has its own slow wave over the ground
        let best=0,bv=-9;for(let j=0;j<5;j++){const v=Math.sin(x*(1.5+.3*j)+j*2.4+z*.9)+Math.cos(z*(1.3+.2*j)-j*1.7)+((n*(j+3)*7.77)%1)*1.5-(j?0:.55);if(v>bv){bv=v;best=j}}
        const K=KINDS[best];plant(out,rng(s),best,x,z,K.h[0]+(K.h[1]-K.h[0])*a,grownAt+b*5,lean)}
    }
    for(const p of planted)plant(out,rng(p.seed),p.kind,p.x,p.z,p.h,p.birth,p.lean);
    for(let i=0;i<5;i++){const z=1.2+i*.45,x=((i*.618+.13)%1*1.6-.8)*z*Math.min(asp,1.6)/F;
      out[layerOf(z)].h.push(x,z,.62+.05*(i%3),0,0,0,i,-99,0,.025,6,(i*.37+.1)%1,.62,.58,.48,0)}
    const w=[];for(let i=0;i<6;i++){const z=1.15+i*.33,x=((i*.618+.31)%1*1.7-.85)*z*asp/F;w.push(x,z,.13+.12*((i*.37)%1),0,(i%2-.5)*.3,0,i,-99,0,0,0,(i*.43)%1,0,0,0,0)}
    let b=[],h=[];layers=out.map(o=>{const e=[b.length/16,o.b.length/16,h.length/16,o.h.length/16];for(const v of o.b)b.push(v);for(const v of o.h)h.push(v);return e});
    worms=w.length/16;
    for(const [k,d] of [[P.bBlade,b],[P.bHead,h],[P.bWorm,w]]){gl.bindBuffer(gl.ARRAY_BUFFER,k);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.DYNAMIC_DRAW)}
  }
  function size(W,H){
    if(P.W===W&&P.H===H)return;
    for(const k of['tex'])if(P[k])gl.deleteTexture(P[k]);for(const k of['fb','ms'])if(P[k])gl.deleteFramebuffer(P[k]);if(P.rb)gl.deleteRenderbuffer(P.rb);
    canvas.width=W;canvas.height=H;P.W=W;P.H=H;
    P.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,P.tex);gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(W,H))),gl.RGBA8,W,H);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    P.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,P.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.tex,0);
    P.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,P.rb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,Math.min(4,gl.getParameter(gl.MAX_SAMPLES)),gl.RGBA8,W,H);
    P.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,P.ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,P.rb);
    const a=W/H,f=a<1?1.45:1.75;if(Math.abs(a-asp)>.001||!layers.length){asp=a;F=f;build()}
  }
  function attribs(buf,first){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,first*64+i*16);gl.vertexAttribDivisor(i,1)}}

  function draw(s){ // s: state from page.js
    if(gl.isContextLost())return;
    const {W,H}=P;
    const common=p=>{gl.useProgram(p.p);set(p,'uAsp',asp);set(p,'uF',F);set(p,'uTime',s.time);set(p,'uNow',s.now);set(p,'uWind',s.wind);set(p,'uAmb',...s.amb);set(p,'uMoonL',...s.moonL);set(p,'uHaze',...s.haze);set(p,'uPx',H/2)};
    gl.bindFramebuffer(gl.FRAMEBUFFER,P.ms);gl.viewport(0,0,W,H);gl.disable(gl.BLEND);
    gl.bindVertexArray(P.none);common(P.sky);
    for(const [k,v] of Object.entries({uZen:s.zen,uHorz:s.horz,uGlow:s.glow,uBelt:s.belt,uMoon:s.moon}))set(P.sky,k,...v);
    set(P.sky,'uStars',s.stars);set(P.sky,'uTurn',s.turn);set(P.sky,'uWindow',s.window);set(P.sky,'uGlowX',s.glowX);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(P.vao);common(P.blade);common(P.head);set(P.head,'uOpen',s.open,s.moths);
    for(const [b,nb,h,nh] of layers){
      if(nb){gl.useProgram(P.blade.p);attribs(P.bBlade,b);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,18,nb)}
      if(nh){gl.useProgram(P.head.p);attribs(P.bHead,h);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nh)}
    }
    gl.blendFunc(gl.ONE,gl.ONE);common(P.worm);set(P.worm,'uClock',s.clock);attribs(P.bWorm,0);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,worms);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.fb);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,P.tex);gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindVertexArray(P.none);gl.useProgram(P.eye.p);set(P.eye,'uRes',W,H);set(P.eye,'uLux',s.lux);set(P.eye,'uEye',s.eye);set(P.eye,'uExp',s.exp);set(P.eye,'uSeed',s.seed);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  // Put a flower's head where the visitor pointed: choose a distance at which a plant of that kind reaches it.
  function sow(nx,ny,kind,now){
    const K=KINDS[kind],y=(ny-HOR)/F;let best=null;
    for(let i=0;i<40;i++){const z=.95+3.6*Math.random(),h=CAM+y*z,miss=Math.max(K.h[0]*.7-h,h-K.h[1]*1.12,0)+Math.random()*.03;if(!best||miss<best.miss)best={z,h,miss}}
    const h=Math.max(.22,Math.min(K.h[1]*1.15,best.h)),lean=(Math.random()-.5)*.2;
    planted.push({kind,x:nx*asp*best.z/F-lean*h,z:best.z,h,lean,birth:now,seed:Math.random()*1e9|0});
    if(planted.length>150)planted.shift();build();
  }
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{const w=P.W,h=P.H;setup();size(w,h);build()});
  return{size,draw,sow,clear(w,now){wild=w;planted=[];grownAt=now;build()},get count(){return planted.length},gl};
}
root.Garden={create,KINDS,LOOK};
})(this);
