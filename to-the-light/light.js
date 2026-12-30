/* Two WebGL2 views of the same sheet of glass: the light it throws on a wall, and the sheet itself. */
(function (root) {
'use strict';
function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
}
// slopes and height of the glass, one texel per cell, plus enough room for the mirrored edge
function surface(gl) {
  const tex = gl.createTexture(); let data = null, N = 0;
  return { tex, get N() { return N; }, set(h, n) {
    if (N !== n) { N = n; data = new Float32Array(4 * n * n); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; data[4 * k] = (h[i < n - 1 ? k + 1 : k] - h[i ? k - 1 : k]) * n / 2; data[4 * k + 1] = (h[j < n - 1 ? k + n : k] - h[j ? k - n : k]) * n / 2; data[4 * k + 2] = h[k]; }
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, n, 0, gl.RGBA, gl.FLOAT, data);
    for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST); for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE);
  } };
}
const SNELL = `uniform sampler2D surf;uniform int N;uniform float nIdx,dist;
vec2 lands(ivec2 v,out vec2 src){ // vertex v of an (N+2)² mesh whose outer ring lies on the rim of the glass
 ivec2 c=clamp(v-1,ivec2(0),ivec2(N-1));vec3 s=texelFetch(surf,c,0).xyz;src=clamp((vec2(v)-.5)/float(N),0.,1.);
 if(v.x==0||v.x==N+1)s.x=0.;if(v.y==0||v.y==N+1)s.y=0.;
 float g=length(s.xy);if(g<1e-6)return src;float a=atan(g),b=asin(min(.9999,nIdx*sin(a)));
 return src+s.xy/g*tan(b-a)*max(0.,dist-s.z);}`;
const FULL = 'out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);uv=p*.5+.5;gl_Position=vec4(p,0,1);}';

function Wall(canvas, size, view) { // view: how many glass widths the canvas shows
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) throw Error('no WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('no float buffers');
  canvas.width = canvas.height = size;
  // Each triangle of glass carries its share of the light to a triangle of wall; brightness = area it left / area it covers.
  const mesh = program(gl, SNELL + `uniform float view;uniform vec3 coin;flat out float lit;out vec2 from;
void main(){int M=N+1,t=gl_VertexID/3,q=t/2,k=gl_VertexID%3;ivec2 c=ivec2(q%M,q/M);ivec2 o[4]=ivec2[4](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(1,1));
 bool up=t%2==0;ivec2 A=c+o[up?0:3],B=c+o[up?1:2],C=c+o[up?2:1];vec2 sa,sb,sc;vec2 a=lands(A,sa),b=lands(B,sb),d=lands(C,sc);
 float area=abs((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x)),src=abs((sb.x-sa.x)*(sc.y-sa.y)-(sb.y-sa.y)*(sc.x-sa.x));
 vec2 p=k==0?a:k==1?b:d;from=k==0?sa:k==1?sb:sc;lit=min(src/max(area,1e-9),60.);
 gl_Position=vec4((p-.5)*2./view,0,1);}`,
    'uniform vec3 coin;flat in float lit;in vec2 from;out vec4 o;void main(){if(distance(from,coin.xy)<coin.z)discard;o=vec4(lit,0,0,1);}');
  const R = 1024, make = () => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA16F, R, R); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
  const light = make(); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('no float buffers');
  const show = program(gl, FULL, `in vec2 uv;out vec4 o;uniform sampler2D light;uniform float blur;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(uv.x,1.-uv.y);float I=0.;
 if(blur<.0006)I=texture(light,p).r;else{float lod=max(0.,log2(blur*1024./4.));for(int i=0;i<64;i++){float r=sqrt((float(i)+.5)/64.),a=float(i)*2.399963;I+=textureLod(light,p+blur*r*vec2(cos(a),sin(a)),lod).r;}I/=64.;}
 float g=.96+.05*ns(uv*60.)+.04*ns(uv*210.);
 vec3 c=1.-exp(-vec3(1.,.86,.62)*I*.5*g);c=pow(c,vec3(.92,1.,1.12));o=vec4(c+vec3(.045,.042,.055)*g,1);}`);
  const sf = surface(gl), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  return { gl, set: sf.set, draw(o) { // dist in glass widths; sun: radius of the blur in glass widths; coin [x,y,r]
    const N = sf.N; if (!N) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.viewport(0, 0, R, R); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(mesh.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sf.tex); gl.uniform1i(mesh.u.surf, 0); gl.uniform1i(mesh.u.N, N); gl.uniform1f(mesh.u.nIdx, o.n); gl.uniform1f(mesh.u.dist, o.dist); gl.uniform1f(mesh.u.view, view); gl.uniform3f(mesh.u.coin, ...(o.coin || [9, 9, 0]));
    gl.drawArrays(gl.TRIANGLES, 0, 6 * (N + 1) * (N + 1)); gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, light.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(show.p); gl.uniform1i(show.u.light, 0); gl.uniform1f(show.u.blur, o.sun / view); gl.drawArrays(gl.TRIANGLES, 0, 3);
  } };
}

function Pane(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) throw Error('no WebGL2');
  const pr = program(gl, FULL, SNELL + `in vec2 uv;out vec4 o;uniform vec2 tilt,look;uniform float asp,rake,lookR;uniform vec3 coin;
vec3 surfAt(vec2 p){vec2 q=p*float(N)-.5;ivec2 i=ivec2(floor(q));vec2 f=q-vec2(i);
#define T(a,b) texelFetch(surf,clamp(i+ivec2(a,b),ivec2(0),ivec2(N-1)),0).xyz
 return mix(mix(T(0,0),T(1,0),f.x),mix(T(0,1),T(1,1),f.x),f.y);}
// a linen cloth with a woven check, lying a little way behind the glass
vec3 cloth(vec2 p){vec2 s=smoothstep(.0,.012,abs(fract(p*4.+.12)-.5)-.36);float band=s.x+s.y;vec2 l=smoothstep(.012,.0,abs(abs(fract(p*4.+.12)-.5)-.3)-.012);
 vec3 c=mix(vec3(.90,.87,.80),vec3(.38,.52,.62),band*.42);c=mix(c,vec3(.72,.33,.26),max(l.x,l.y)*.65);
 c*=.955+.03*sin(p.x*880.)*sin(p.y*880.);return c;}
vec3 sky(vec3 d){ // a room with one tall window, for reflections
 vec2 q=d.xy/max(.2,d.z)-vec2(-.42,-.5);vec2 w=smoothstep(.20,.17,abs(q));float bar=smoothstep(.006,.02,abs(q.x))*smoothstep(.006,.02,abs(q.y-.02));return vec3(.10,.11,.13)+vec3(1.,1.02,1.08)*w.x*w.y*bar*2.2;}
void main(){vec2 s=(vec2(uv.x,1.-uv.y)-.5)*vec2(asp,1.)*.98;
 vec3 ro=vec3(s*.72,-2.6),rd=normalize(vec3(s*.28/.9,1.));
 float cx=cos(tilt.x),sx=sin(tilt.x),cy=cos(tilt.y),sy=sin(tilt.y);
 mat3 r=mat3(cy,0,-sy, sx*sy,cx,sx*cy, cx*sy,-sx,cx*cy); // columns: the pane's own axes in the room
 vec3 O=transpose(r)*ro,D=transpose(r)*rd;
 float gap=.42;vec2 back=ro.xy+rd.xy*((gap-ro.z)/rd.z);
 float t=-O.z/D.z;vec2 p=O.xy+D.xy*t+.5;float thick=.05;vec2 p2=O.xy+D.xy*(t+thick/D.z)+.5;
 bool in1=all(lessThan(abs(p-.5),vec2(.5))),in2=all(lessThan(abs(p2-.5),vec2(.5)));
 vec2 sh=back-vec2(.05,.07);sh=(transpose(mat2(r[0].xy,r[1].xy))*sh);float dsh=max(abs(sh.x),abs(sh.y));
 vec3 c=cloth(back)*(1.-.22*smoothstep(.56,.44,dsh));
 if(in1||in2){vec2 q=clamp(in1?p:p2,0.,1.);vec3 S=surfAt(q);
  if(rake>.5){ // relief under raking light
   float g=8.;vec3 nn=normalize(vec3(-S.xy*g,1.));float l=dot(nn,normalize(vec3(-.75,-.6,.55)));c=vec3(.36,.45,.5)*(.32+1.25*max(0.,l));
  }else{
   vec3 dd=normalize(rd+r*vec3(S.xy*(nIdx-1.),0.));vec2 hit=back+(dd.xy/dd.z-rd.xy/rd.z)*(gap*.9);
   c=cloth(hit)*vec3(.93,.965,.955);
   for(int k=0;k<2;k++){vec3 nn=normalize(r*(k==0?vec3(0.,0.,-1.):vec3(S.xy,-1.)));vec3 rf=reflect(rd,nn);float f=.043+.957*pow(1.-abs(dot(nn,rd)),5.);c+=sky(vec3(rf.xy,-rf.z))*f*(k==0?.8:1.);}
  }
  vec2 e=.5-abs(q-.5);float ed=min(e.x,e.y);
  if(!(in1&&in2))c=mix(c,vec3(.42,.68,.64),.62);else c+=vec3(.25,.34,.33)*smoothstep(.006,.0,ed);
  if(look.x>-1.&&in1){vec2 src;vec2 q3=q;float g=length(S.xy),a=atan(max(g,1e-6)),b=asin(min(.9999,nIdx*sin(a)));vec2 land=q3+S.xy/max(g,1e-6)*tan(b-a)*max(0.,dist-S.z);
   float d=distance(land,look)-lookR;float w=fwidth(d);c=mix(c,vec3(1.,.72,.2),.45*smoothstep(w,-w,d));c=mix(c,vec3(1.,.62,.05),smoothstep(1.8*w,.6*w,abs(d)));}
  if(in1&&coin.z>0.){vec2 k=(q-coin.xy)/coin.z;float d=length(k);float w=fwidth(d);float ring=smoothstep(.05,.0,abs(d-.86));vec3 m=vec3(.72,.55,.27)*(.75+.35*dot(normalize(k+1e-4),vec2(-.6,-.7))*(d>.8?1.:.25))+ring*.12;float five=smoothstep(.03,.0,abs(length(k-vec2(0.,.12))-.3))*step(-.16,k.y);c=mix(c,m+five*.2,smoothstep(1.+w,1.-w,d));}
 }
 o=vec4(pow(c,vec3(.95)),1);}`);
  const sf = surface(gl); gl.bindVertexArray(gl.createVertexArray());
  return { gl, set: sf.set,
    hit(u, v, asp, tilt) { // the point of the glass under a point of the canvas: the same ray as in the shader
      const s = [(u - .5) * asp * .98, (v - .5) * .98], ro = [s[0] * .72, s[1] * .72, -2.6], rd = [s[0] * .28 / .9, s[1] * .28 / .9, 1];
      const [cx, sx, cy, sy] = [Math.cos(tilt[0]), Math.sin(tilt[0]), Math.cos(tilt[1]), Math.sin(tilt[1])], R = [[cy, 0, -sy], [sx * sy, cx, sx * cy], [cx * sy, -sx, cx * cy]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], t = -dot(R[2], ro) / dot(R[2], rd); return [dot(R[0], ro) + dot(R[0], rd) * t + .5, dot(R[1], ro) + dot(R[1], rd) * t + .5];
    },
    draw(o) {
    if (!sf.N) return; const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const u = pr.u; gl.viewport(0, 0, w, h); gl.useProgram(pr.p); gl.bindTexture(gl.TEXTURE_2D, sf.tex); gl.uniform1i(u.surf, 0); gl.uniform1i(u.N, sf.N); gl.uniform1f(u.nIdx, o.n); gl.uniform1f(u.dist, o.dist); gl.uniform2f(u.tilt, ...o.tilt); gl.uniform2f(u.look, ...(o.look || [-9, -9])); gl.uniform1f(u.lookR, o.lookR || .03); gl.uniform1f(u.asp, w / h); gl.uniform1f(u.rake, o.rake ? 1 : 0); gl.uniform3f(u.coin, ...(o.coin || [0, 0, 0])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  } };
}
root.Light = { Wall, Pane };
})(this);
