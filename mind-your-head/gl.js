// Draws sheets of paper: textured rectangles placed in space, cut out by their own alpha, lit by one lamp with soft shadows.
(function () {
'use strict';
const { sub, cross, dot, unit } = Fold;
const mulM = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const look = (e, t, up) => { const f = unit(sub(e, t)), s = unit(cross(up, f)), u = cross(f, s); return new Float32Array([s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, -dot(s, e), -dot(u, e), -dot(f, e), 1]); };
const persp = (fov, asp, n, f) => { const k = 1 / Math.tan(fov / 2); return new Float32Array([k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const ortho = (w, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / w, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const VS = `#version 300 es
in vec2 q;uniform vec3 O,X,Y;uniform vec4 R;uniform mat4 VP;out vec2 p;out vec3 w;
void main(){p=mix(R.xz,R.yw,q);w=O+X*p.x+Y*p.y;gl_Position=VP*vec4(w,1.);}`;
const COVER = `uniform sampler2D A,B,M;uniform vec4 Ra,Rb;uniform int mode;uniform float id;uniform vec2 Ms;
vec2 uvOf(vec2 p,vec4 r){return vec2((p.x-r.x)/(r.y-r.x),(r.w-p.y)/(r.w-r.z));}
float cover(vec2 p){
 if(mode==1){vec2 t=vec2((p.x-Ra.x)/(Ra.y-Ra.x),(p.y-Ra.z)/(Ra.w-Ra.z))*Ms-.5,f=fract(t);ivec2 i=ivec2(floor(t)),m=ivec2(Ms)-1;float s=0.;
  for(int a=0;a<2;a++)for(int b=0;b<2;b++){ivec2 c=i+ivec2(a,b);float v=(c.x<0||c.y<0||c.x>m.x||c.y>m.y)?0.:step(abs(texelFetch(M,c,0).r*255.-id),.5);s+=v*(a==1?f.x:1.-f.x)*(b==1?f.y:1.-f.y);}return s;}
 return mode==2?1.:texture(A,uvOf(p,Ra)).a;}`;
const FS = `#version 300 es
precision highp float;in vec2 p;in vec3 w;out vec4 o;uniform vec3 O,X,Y,eye,L,tint,backTint;uniform float ao,hasB,glow,fog;uniform mat4 LP;uniform highp sampler2DShadow S;
${COVER}
float h(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 float a=cover(p);a=clamp((a-.5)/max(fwidth(a),.0001)+.5,0.,1.);if(a<.04)discard;
 vec3 N=normalize(cross(X,Y));bool front=dot(N,eye-w)>0.;vec3 c;
 if(mode==2)c=tint;else if(front){vec4 t=texture(A,uvOf(p,Ra));if(mode==1){t=texture(A,vec2((p.x-Ra.x)/(Ra.y-Ra.x),(Ra.w-p.y)/(Ra.w-Ra.z)));}c=t.rgb/max(t.a,.02);}
 else if(hasB>.5){vec4 t=texture(B,uvOf(vec2(-p.x,p.y),Rb));c=mix(backTint,t.rgb/max(t.a,.004),t.a);}else c=backTint;
 vec2 g=p*(mode==1?6.:900.);c*=.975+.05*n2(g*.35)*.6+.03*n2(g*vec2(.07,.9));
 if(!front)N=-N;float d=dot(N,L);
 vec4 s4=LP*vec4(w+N*.004,1.);vec3 s=s4.xyz*.5+.5;float sh=0.;
 float r=h(gl_FragCoord.xy)*6.283;vec2 e=vec2(cos(r),sin(r))/1100.;vec2 e2=vec2(-e.y,e.x);
 sh+=texture(S,vec3(s.xy+e*.5,s.z-.0016));sh+=texture(S,vec3(s.xy-e*1.3,s.z-.0016));sh+=texture(S,vec3(s.xy+e2*1.8,s.z-.0016));sh+=texture(S,vec3(s.xy-e2*.9,s.z-.0016));sh+=texture(S,vec3(s.xy+(e+e2)*1.5,s.z-.0016));sh+=texture(S,vec3(s.xy-(e+e2)*2.,s.z-.0016));sh/=6.;if(min(s.x,s.y)<.002||max(s.x,s.y)>.998||s.z>.999)sh=1.;
 float lit=d>0.?d*sh*.62:-d*.10;
 float am=.40+.12*N.z+.06*dot(N,vec3(0,-1,0));
 float fold=1.-ao*exp(-abs(p.x)*(mode==1?.09:14.));
 vec3 col=c*(vec3(1.,.96,.88)*lit*1.12+vec3(.86,.94,1.08)*am*fold);
 col=mix(col,c,glow);
 if(mode==2&&fog>0.){float k=length(w.xy)/fog;col*=mix(1.,.42,smoothstep(.1,1.,k));}
 o=vec4(col,a);}`;
const SFS = `#version 300 es
precision highp float;in vec2 p;in vec3 w;
${COVER}
void main(){if(cover(p)<.5)discard;}`;

class Paper {
  constructor(cv, o = {}) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: !!o.keep }); if (!gl) throw new Error('no webgl2');
    this.SM = 2048; const mk = (f) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(P, sh); } gl.bindAttribLocation(P, 0, 'q'); gl.linkProgram(P); const u = {}; for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(P, i).name; u[n] = gl.getUniformLocation(P, n); } return { P, u }; };
    this.main = mk(FS); this.shade = mk(SFS);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.st); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SM, this.SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.st, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.blank = this.texture(Object.assign(document.createElement('canvas'), { width: 1, height: 1 }), [0, 1, 0, 1]);
    this.an = gl.getExtension('EXT_texture_filter_anisotropic'); this.bg = o.bg || [.1, .2, .22];
  }
  texture(canvas, rect, old) {
    const gl = this.gl, t = old || { tex: gl.createTexture(), rect }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (this.an) gl.texParameterf(gl.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  mask(data, w, h, old) {
    const gl = this.gl, t = old || { tex: gl.createTexture() }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); t.size = [w, h]; return t;
  }
  free(t) { if (t) this.gl.deleteTexture(t.tex); }
  size(maxDpr = 2) { const c = this.cv, d = Math.min(maxDpr, devicePixelRatio || 1), w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; return true; } return false; }
  draw(items, cam) {
    const gl = this.gl, L = unit(cam.light || [-.5, -.52, .95]), LP = mulM(ortho(cam.span || 1.75, .1, 8), look(add3(cam.mid || [0, 0, .2], L, 4), cam.mid || [0, 0, .2], [0, 1, 0]));
    const asp = this.cv.width / this.cv.height, VP = mulM(persp(cam.fov, asp, .1, 30), look(cam.eye, cam.at, [0, 0, 1])); this.VP = VP;
    gl.enable(gl.DEPTH_TEST);
    const pass = (g, shadow) => { const u = g.u; gl.useProgram(g.P); gl.uniformMatrix4fv(u.VP, false, shadow ? LP : VP); gl.uniform1i(u.A, 0); gl.uniform1i(u.M, 2); if (!shadow) { gl.uniform1i(u.B, 1); gl.uniform1i(u.S, 3); gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.L, L); }
      for (const t of items) { if (shadow && t.noShadow) continue; const m = t.color ? 2 : t.mask ? 1 : 0;
        gl.uniform3fv(u.O, t.T.o); gl.uniform3fv(u.X, t.T.X); gl.uniform3fv(u.Y, t.T.Y); gl.uniform4fv(u.R, t.r); gl.uniform1i(u.mode, m);
        const A = t.front || this.blank; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform4fv(u.Ra, A.rect); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t.mask ? t.mask.tex : this.blank.tex); if (t.mask) { gl.uniform1f(u.id, t.id); gl.uniform2fv(u.Ms, t.mask.size); }
        if (!shadow) { const B = t.back; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (B || this.blank).tex); gl.uniform4fv(u.Rb, (B || this.blank).rect); gl.uniform1f(u.hasB, B ? 1 : 0); gl.uniform1f(u.ao, t.ao || 0); gl.uniform3fv(u.tint, t.color || [1, 1, 1]); gl.uniform3fv(u.backTint, t.backTint || [.95, .92, .85]); gl.uniform1f(u.glow, t.glow || 0); gl.uniform1f(u.fog, t.fog || 0); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.SM, this.SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); pass(this.shade, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(...this.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.st); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); pass(this.main, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
  // where a point in space lands on the canvas, 0..1
  project(p) { const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5]; }
}
const add3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
window.Paper = Paper;
})();
