// Draws the rope: a tube with a laid (twisted) texture, WebGL, no library.
(function () {
'use strict';
const VS = `attribute vec3 p,n;attribute vec2 u;uniform mat3 R;uniform vec2 S;uniform vec3 O;uniform float flat_;varying vec3 vn;varying vec2 vu;varying float vz;
void main(){vec3 q=R*p;vn=R*n;vu=u;vz=q.z;q+=O*flat_;gl_Position=vec4(q.xy*S,flat_>.5?.9:-q.z*.25,1.);}`;
const FS = `precision highp float;varying vec3 vn;varying vec2 vu;varying float vz;uniform float flat_,free_;uniform vec4 shade;
void main(){if(flat_>.5){gl_FragColor=shade;return;}
float s=fract(vu.x+vu.y*3.);float ply=abs(s-.5)*2.;                     // three strands laid round each other
vec3 n=normalize(vn);float groove=smoothstep(.72,1.,ply);
float fib=.5+.5*sin((vu.x*9.+vu.y*3.)*6.2832);
vec3 L=normalize(vec3(-.45,.6,.75));float d=max(dot(n,L),0.),rim=pow(1.-max(n.z,0.),2.5);
vec3 c=mix(vec3(.80,.62,.36),vec3(.93,.80,.55),(1.-ply)*.7+fib*.18);c=mix(c,mix(vec3(.93,.90,.82),vec3(1.),(1.-ply)*.6),free_);
c*=.36+.8*d;c*=1.-.55*groove;c*=1.-.35*rim;c*=.86+.14*clamp(vz+.6,0.,1.);
c+=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),24.)*.10;gl_FragColor=vec4(c,1.);}`;
class Tube {
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) return;
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(h); return h; };
    const P = this.P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    this.at = ['p', 'n', 'u'].map(n => gl.getAttribLocation(P, n)); this.un = {}; for (const n of ['R', 'S', 'O', 'flat_', 'free_', 'shade']) this.un[n] = gl.getUniformLocation(P, n);
    this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); this.sides = 14; this.sub = 3; this.rings = 0;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  shape(x, N, rad) {                                    // x: flat coordinates of N beads
    const { gl, sides: K, sub } = this, M = N * sub, C = new Float64Array(3 * M), T = new Float64Array(3 * M);
    for (let i = 0; i < N; i++) for (let s = 0; s < sub; s++) { const t = s / sub, o = 3 * (i * sub + s); let l = 0;
      for (let k = 0; k < 3; k++) { const a = x[3 * ((i + N - 1) % N) + k], b = x[3 * i + k], c = x[3 * ((i + 1) % N) + k], d = x[3 * ((i + 2) % N) + k];
        C[o + k] = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); const v = (c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t; T[o + k] = v; l += v * v; }
      l = Math.sqrt(l) || 1; T[o] /= l; T[o + 1] /= l; T[o + 2] /= l; }
    // carry a frame along the rope, then spread the leftover twist evenly so the ends meet
    const U = new Float64Array(3 * M); let u = Math.abs(T[2]) < .8 ? [0, 0, 1] : [1, 0, 0];
    const fix = i => { const o = 3 * (i % M), d = u[0] * T[o] + u[1] * T[o + 1] + u[2] * T[o + 2]; u = [u[0] - d * T[o], u[1] - d * T[o + 1], u[2] - d * T[o + 2]]; const l = Math.hypot(...u) || 1; u = u.map(v => v / l); };
    for (let i = 0; i < M; i++) { fix(i); U.set(u, 3 * i); } fix(M);
    const B0 = cross(T, 0, U, 0), lack = Math.atan2(u[0] * B0[0] + u[1] * B0[1] + u[2] * B0[2], u[0] * U[0] + u[1] * U[1] + u[2] * U[2]);
    const V = new Float32Array((M + 1) * (K + 1) * 8), turns = 38; let q = 0;
    for (let i = 0; i <= M; i++) { const o = 3 * (i % M), B = cross(T, o, U, o);
      for (let j = 0; j <= K; j++) { const a = 2 * Math.PI * j / K - lack * (i % M) / M * 1, c = Math.cos(a), s = Math.sin(a), n = [0, 1, 2].map(k => c * U[o + k] + s * B[k]);
        V[q++] = C[o] + rad * n[0]; V[q++] = C[o + 1] + rad * n[1]; V[q++] = C[o + 2] + rad * n[2]; V[q++] = n[0]; V[q++] = n[1]; V[q++] = n[2]; V[q++] = turns * i / M; V[q++] = j / K; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW);
    if (this.rings !== M) { this.rings = M; const I = new Uint16Array(M * K * 6); let r = 0; for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; I.set([a, b, a + 1, a + 1, b, b + 1], r); r += 6; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); }
  }
  draw(R, zoom, free, dark) {
    const { gl, cv, un } = this, dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!this.rings) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(this.at[i]); gl.vertexAttribPointer(this.at[i], n, gl.FLOAT, false, 32, o); });
    gl.uniformMatrix3fv(un.R, false, [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]]);
    const m = Math.min(w, h); gl.uniform2f(un.S, zoom * m / w, zoom * m / h); gl.uniform3f(un.O, .05, -.08, 0); gl.uniform1f(un.free_, free);
    gl.uniform4f(un.shade, .05, .05, .08, dark ? .5 : .2);
    gl.depthFunc(gl.LESS); gl.uniform1f(un.flat_, 1); gl.drawElements(gl.TRIANGLES, this.rings * this.sides * 6, gl.UNSIGNED_SHORT, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(un.flat_, 0); gl.drawElements(gl.TRIANGLES, this.rings * this.sides * 6, gl.UNSIGNED_SHORT, 0);
  }
}
const cross = (a, i, b, j) => [a[i + 1] * b[j + 2] - a[i + 2] * b[j + 1], a[i + 2] * b[j] - a[i] * b[j + 2], a[i] * b[j + 1] - a[i + 1] * b[j]];
window.Tube = Tube;
})();
