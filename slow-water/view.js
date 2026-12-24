// Draws the block of land with WebGL2: a height mesh, cut sides that show the beds, and a strip of sea on each coast.
(function () {
'use strict';
const PAD = 10;          // cells of open sea drawn beyond each coast
const GL_COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D tH;    // surface, up, water depth, wear difference
uniform vec2 dim; uniform float cell, vex, sea, base;
uniform int rock;
vec4 at(ivec2 p){ return texelFetch(tH, clamp(p, ivec2(0), ivec2(dim) - 1), 0); }
vec4 soft(vec2 p){ vec2 f = fract(p); ivec2 i = ivec2(floor(p));
  return mix(mix(at(i), at(i + ivec2(1,0)), f.x), mix(at(i + ivec2(0,1)), at(i + ivec2(1,1)), f.x), f.y); }
`;
const VS = GL_COMMON + `
layout(location=0) in vec3 a;      // grid x, grid y, kind: 0 top, 1 rim (top of a side), 2 foot (bottom of a side)
uniform mat4 mvp; out vec3 P; out vec2 G; flat out float kind;
void main(){ vec4 t = at(ivec2(a.xy)); bool out_ = a.y < 0. || a.y > dim.y - 1.;
  float z = out_ ? sea : t.x; if (a.z > 1.5) z = base;
  G = a.xy; P = vec3((a.x - dim.x*.5)*cell, z, (a.y - dim.y*.5)*cell); kind = a.z;
  gl_Position = mvp * vec4(P.x, P.y * vex, P.z, 1.); }`;
const FS = GL_COMMON + `
in vec3 P; in vec2 G; flat in float kind; out vec4 o;
uniform sampler2D tR, tC; uniform int mode; uniform vec3 sun; uniform float wet;
int bedAt(vec2 g, float z){
  if (rock == 0) return 0;
  if (rock == 4) { vec2 e = vec2((g.x/dim.x - .5)/.2, (g.y/dim.y - .42)/.2); return dot(e,e) < 1. ? 5 : 0; }
  vec2 X = g * cell; float s = z, p = 900.;
  if (rock == 2) s = z - X.y * .12;
  if (rock == 3) { p = 2600.; s = z + 1000. * sin((X.x*.93 + X.y*.36)/14000.*6.2831853) + X.x*.035 - X.y*.05; }
  s = fract(s / p); return s < .2 ? 4 : s < .45 ? 1 : s < .6 ? 2 : s < .8 ? 1 : 3; }
vec3 bedCol(int b){ return b==0 ? vec3(.72,.60,.47) : b==1 ? vec3(.47,.47,.50) : b==2 ? vec3(.86,.80,.62) : b==3 ? vec3(.62,.52,.38) : b==4 ? vec3(.76,.40,.26) : vec3(.80,.66,.66); }
const vec3 SEA = vec3(.20,.42,.50);
void main(){
  bool open = G.y < 0. || G.y > dim.y - 1.;
  if (kind > .5) {                                   // a cut side
    vec2 g = clamp(G, vec2(0.), dim - 1.); vec4 t = soft(g);
    float off = max(max(-G.y, G.y - dim.y + 1.), 0.), bed = open ? sea - 60. - 28.*off : t.x - t.z;
    vec3 c; if (P.y > bed) c = mix(SEA*.62, SEA, clamp((P.y-bed)/300.,0.,1.));
    else { float z = P.y - t.y; c = bedCol(bedAt(g, z)); if (rock == 0 || rock == 4) c *= .95 + .05*sin(z/38.); c *= .80; }
    if (abs(G.x) < .5 || G.x > dim.x - 1.5) c *= .92;
    o = vec4(c, 1.); return; }
  vec3 c; vec3 n = vec3(0.,1.,0.); vec4 t = soft(clamp(G, vec2(0.), dim - 1.));
  float d = t.z;
  if (open) c = SEA;
  else {
    ivec2 i = ivec2(floor(G)); vec2 f = fract(G);
    vec2 g0 = vec2(at(i+ivec2(1,0)).x - at(i-ivec2(1,0)).x, at(i+ivec2(0,1)).x - at(i-ivec2(0,1)).x);
    vec2 g1 = vec2(at(i+ivec2(2,0)).x - at(i).x, at(i+ivec2(1,1)).x - at(i+ivec2(1,-1)).x);
    vec2 g2 = vec2(at(i+ivec2(1,1)).x - at(i+ivec2(-1,1)).x, at(i+ivec2(0,2)).x - at(i).x);
    vec2 g3 = vec2(at(i+ivec2(2,1)).x - at(i+ivec2(0,1)).x, at(i+ivec2(1,2)).x - at(i+ivec2(1,0)).x);
    vec2 s = mix(mix(g0,g1,f.x), mix(g2,g3,f.x), f.y) / (2.*cell);
    n = normalize(vec3(-s.x*1.35, 1., -s.y*1.35));
    float slope = length(s), z = t.x - t.y; int b = bedAt(G, z);
    vec3 rc = bedCol(b);
    if (mode == 0) {                                 // land: green where it is gentle, bare rock where steep
      vec3 green = mix(vec3(.62,.60,.36), vec3(.33,.47,.27), clamp(.5 + .4*log2(wet), 0., 1.));
      green = mix(green, vec3(.60,.60,.42), smoothstep(400., 2200., t.x - sea));
      c = mix(green, rc, clamp(smoothstep(.38,.85,slope) * (rock == 0 ? .8 : 1.) + (b >= 4 ? .3 : 0.), 0., 1.));
    } else if (mode == 1) c = rc;
    else if (mode == 2) {                            // wear against lifting
      float k = clamp(t.w, -1., 1.); vec3 mid = vec3(.86,.85,.82);
      c = k < 0. ? mix(mid, vec3(.80,.49,.13), pow(-k,.7)) : mix(mid, vec3(.16,.42,.72), pow(k,.7));
    } else c = texelFetch(tC, ivec2(G + .5), 0).rgb;
  }
  float w = open ? 1. : smoothstep(.5, 4., d);
  if (w > 0.) c = mix(c, mode > 0 ? mix(SEA, vec3(.6), .25) : SEA, w);
  float lit = max(dot(n, sun), 0.);
  c *= mix(vec3(.42,.47,.58), vec3(1.08,1.04,.97), pow(lit, .85)) * (w > 0. ? mix(1., 1.05/ max(.5,.42+.6*pow(lit,.85)), w*.6) : 1.);
  if (!open) { vec4 r = texture(tR, (G + .5) / dim); c = mix(c, r.rgb / max(r.a, .001), r.a); }
  o = vec4(c, 1.);
}`;

class View {
  constructor(canvas, land) {
    this.cv = canvas; this.land = land;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no webgl2');
    this.yaw = -0.42; this.pitch = 0.62; this.zoom = 1; this.vex = 2.2; this.mode = 0; this.pick = null;
    this.over = document.createElement('canvas'); this.over.width = land.w * 4; this.over.height = land.d * 4; this.og = this.over.getContext('2d');
    this.data = new Float32Array(land.n * 4); this.bas = new Uint8Array(land.n * 4);
    this.init();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.upload(); this.draw(); });
  }
  init() {
    const gl = this.gl, { w, d } = this.land;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    this.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; this.u[n] = gl.getUniformLocation(p, n); }
    const v = [], idx = [], D = d + 2 * PAD;
    for (let y = 0; y < D; y++) for (let x = 0; x < w; x++) v.push(x, y - PAD, 0);
    for (let y = 0; y < D - 1; y++) for (let x = 0; x < w - 1; x++) { const a = y * w + x; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const wall = pts => { const b = v.length / 3; for (const q of pts) { v.push(q[0], q[1], 1, q[0], q[1], 2); } for (let i = 0; i < pts.length - 1; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
    const ys = Array.from({ length: D }, (_, i) => i - PAD), xs = Array.from({ length: w }, (_, i) => i);
    wall(ys.map(y => [0, y])); wall(ys.map(y => [w - 1, y])); wall(xs.map(x => [x, -PAD])); wall(xs.map(x => [x, d - 1 + PAD]));
    this.count = idx.length; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    const tex = lin => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    this.tH = tex(false); this.tR = tex(true); this.tC = tex(false);
  }
  // Copy the land into textures and redraw the rivers.
  upload() {
    if (this.lost) return;
    const { gl, land, data } = this, { n, h, up, water, wear, uplift } = land, ref = Math.max(uplift, 0.5e-3);
    for (let i = 0, k = 0; i < n; i++, k += 4) { data[k] = water[i]; data[k + 1] = up[i]; data[k + 2] = water[i] - h[i]; data[k + 3] = (wear[i] - uplift) / ref; }
    gl.bindTexture(gl.TEXTURE_2D, this.tH); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, land.w, land.d, 0, gl.RGBA, gl.FLOAT, data);
    if (this.mode === 3) this.basins();
    this.rivers();
  }
  basins() {
    const { gl, land, bas } = this, { w, n, order, rec, area } = land, back = [[196, 122, 74], [222, 158, 104], [176, 98, 66], [232, 184, 136]], front = [[70, 128, 146], [112, 164, 172], [52, 104, 130], [150, 192, 192]];
    for (let k = 0; k < n; k++) { const i = order[k], r = rec[i], o = i * 4; if (r === i) { const c = (i < w ? back : front)[area[i] < 4e6 ? 3 : (i % w * 7) % 3]; bas[o] = c[0]; bas[o + 1] = c[1]; bas[o + 2] = c[2]; bas[o + 3] = 255; } else { bas[o] = bas[r * 4]; bas[o + 1] = bas[r * 4 + 1]; bas[o + 2] = bas[r * 4 + 2]; bas[o + 3] = 255; } }
    gl.bindTexture(gl.TEXTURE_2D, this.tC); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, land.w, land.d, 0, gl.RGBA, gl.UNSIGNED_BYTE, bas);
  }
  rivers() {
    const { gl, land, og, over } = this, { w, n, q, rec, h, water } = land, S = 4;
    og.clearRect(0, 0, over.width, over.height); og.lineCap = og.lineJoin = 'round';
    const X = i => (i % w + 0.5) * S, Y = i => (((i / w) | 0) + 0.5) * S;
    // each reach is a curve between the midpoints of its steps, which rounds off the grid's corners
    const bins = [[1.5e6, 1.3], [5e6, 2.3], [1.6e7, 3.6], [6e7, 5.4], [2e8, 7.5]].map(b => ({ min: b[0], lw: b[1], p: new Path2D() }));
    for (let i = 0; i < n; i++) { if (q[i] < bins[0].min || rec[i] === i || water[i] - h[i] > 4) continue; let b = bins.length - 1; while (q[i] < bins[b].min) b--; const r = rec[i], rr = rec[r], p = bins[b].p;
      p.moveTo((X(i) + X(r)) / 2, (Y(i) + Y(r)) / 2); p.quadraticCurveTo(X(r), Y(r), (X(r) + X(rr)) / 2, (Y(r) + Y(rr)) / 2); }
    if (this.path && this.path.length > 1) { const p = this.path; og.strokeStyle = 'rgba(255,205,60,.95)'; og.lineWidth = 12; og.beginPath(); og.moveTo(X(p[0]), Y(p[0])); for (let k = 1; k < p.length - 1; k++) og.quadraticCurveTo(X(p[k]), Y(p[k]), (X(p[k]) + X(p[k + 1])) / 2, (Y(p[k]) + Y(p[k + 1])) / 2); og.stroke(); }
    og.strokeStyle = this.mode === 2 ? 'rgba(20,34,50,.62)' : 'rgb(34,96,142)';
    for (const b of bins) { og.lineWidth = b.lw; og.stroke(b.p); }
    if (this.mark != null) { og.fillStyle = '#fff'; og.strokeStyle = '#1b2530'; og.lineWidth = 3; og.beginPath(); og.arc(X(this.mark), Y(this.mark), 9, 0, 7); og.fill(); og.stroke(); }
    gl.bindTexture(gl.TEXTURE_2D, this.tR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, over); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  camera() {
    const { w, d, cell } = this.land, asp = this.cv.width / this.cv.height, f = 1 / Math.tan(0.29);
    const R = w * cell * Math.max(1.72, 2.55 / asp) / this.zoom, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const eye = [R * cp * sy, R * sp, R * cp * cy], at = [0, -w * cell * 0.055, 0];
    const F = norm(sub(at, eye)), r = norm(cross(F, [0, 1, 0])), U = cross(r, F), nr = R * 0.05, fr = R * 4;
    const V = [r[0], U[0], -F[0], 0, r[1], U[1], -F[1], 0, r[2], U[2], -F[2], 0, -dot(r, eye), -dot(U, eye), dot(F, eye), 1];
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, 2 * fr * nr / (nr - fr), 0], m = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) for (let k = 0; k < 4; k++) m[c * 4 + q] += P[k * 4 + q] * V[c * 4 + k];
    return { m, eye, F, r, U, f, asp };
  }
  draw() {
    if (this.lost) return;
    const { gl, u, land } = this, c = this.camera();
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    [this.tH, this.tR, this.tC].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.tH, 0); gl.uniform1i(u.tR, 1); gl.uniform1i(u.tC, 2);
    gl.uniform2f(u.dim, land.w, land.d); gl.uniform1f(u.cell, land.cell); gl.uniform1f(u.vex, this.vex); gl.uniform1f(u.sea, land.sea); gl.uniform1f(u.base, -1500);
    gl.uniform1i(u.rock, ['one', 'layers', 'tilt', 'fold', 'core'].indexOf(land.rock)); gl.uniform1i(u.mode, this.mode); gl.uniform1f(u.wet, land.wet);
    const s = norm([-0.75, 0.75, -0.35]); gl.uniform3f(u.sun, s[0], s[1], s[2]); gl.uniformMatrix4fv(u.mvp, false, c.m);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }
  // Which cell is under a point of the canvas (0…1, 0…1)? Walk the ray until it dips below the ground.
  hit(px, py) {
    const { w, d, cell, water } = this.land, c = this.camera(), a = (px * 2 - 1) * c.asp / c.f, b = (1 - py * 2) / c.f;
    const D = norm([0, 1, 2].map(k => c.F[k] + c.r[k] * a + c.U[k] * b)), R = Math.hypot(...c.eye);
    for (let t = R * 0.3; t < R * 2; t += cell * 0.5) { const x = Math.round((c.eye[0] + D[0] * t) / cell + w / 2), z = Math.round((c.eye[2] + D[2] * t) / cell + d / 2), y = c.eye[1] + D[1] * t;
      if (x >= 0 && x < w && z >= 0 && z < d && y <= water[z * w + x] * this.vex) return { x, y: z, i: z * w + x }; }
    return null;
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
window.View = View;
})();
