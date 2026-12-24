// Watercolour on paper, simulated on the GPU.
// wet  = (water film, dampness of the paper, -, -)
// susp = pigment that floats in the water, as optical density for red, green, blue, plus its granulation
// dry  = pigment that sits in the paper, same units
// Colour is light that passes through all pigment, hits white paper and comes back: white * exp(-density).
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const QUAD = HEAD + `out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const NOISE = `
float h21(vec2 p) { uvec2 q = uvec2(ivec2(p)); uint n = q.x * 1597334673u ^ q.y * 3812015801u; n = (n ^ n >> 15) * 2246822519u; n ^= n >> 13; n *= 3266489917u; return float(n ^ n >> 16) / 4294967295.; }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
mat2 R = mat2(.8, .6, -.6, .8);
float grain(vec2 p) { float a = ns(p * .23), b = ns(R * p * .41 + 31.), c = ns(R * R * p * .87 + 77.); return clamp((a * .5 + b * .33 + c * .17 - .22) * 1.75, 0., 1.); }
`;
const PAPER = HEAD + NOISE + `uniform float uK; out vec4 o; void main() { vec2 p = gl_FragCoord.xy * uK + 500.; o = vec4(grain(p), ns(p * .035) * .6 + ns(p * .11 + 9.) * .4, 0., 1.); }`;

const STAMP_V = HEAD + `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aWet; layout(location=2) in vec4 aK; uniform vec2 uSize;
out vec2 q; flat out vec4 vW, vK; flat out float vDry;
void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; q *= 1.15; vW = aWet; vK = aK; vDry = aPos.w; gl_Position = vec4((aPos.xy + q * aPos.z) / uSize * 2. - 1., 0., 1.); }`;
const STAMP_F = HEAD + `uniform sampler2D uPaper; in vec2 q; flat in vec4 vW, vK; flat in float vDry; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main() { vec2 p = texelFetch(uPaper, ivec2(gl_FragCoord.xy), 0).rg; float d = length(q) + (p.r - .5) * .16 + (p.g - .5) * .2, c = 1. - smoothstep(.82, 1., d);
  c *= vDry > .01 ? smoothstep(vDry - .07, vDry + .07, p.r) : 1.; if (c <= 0.) discard; a = vec4(vW.xyz, 0.) * c; b = vK * c; }`;

const APPLY = HEAD + `uniform sampler2D uWet, uSusp, uDry, uInA, uInB; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 x = texelFetch(uInA, p, 0), y = texelFetch(uInB, p, 0); float blot = clamp(x.z, 0., 1.);
  a = texelFetch(uWet, p, 0); a.x = min(a.x * (1. - blot) + x.x, 2.6); a.y = clamp(max(a.y, x.y) - blot * .5, 0., 1.);
  b = texelFetch(uSusp, p, 0) * (1. - blot) + y; c = texelFetch(uDry, p, 0) * (1. - blot * .86); }`;

const STEP = HEAD + `uniform sampler2D uWet, uSusp, uDry, uPaper; uniform vec2 uTilt; uniform float uEvap, uScale;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
const ivec2 D[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
const ivec2 E[8] = ivec2[8](ivec2(3, 0), ivec2(-3, 0), ivec2(0, 3), ivec2(0, -3), ivec2(2, 2), ivec2(-2, 2), ivec2(2, -2), ivec2(-2, -2));
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(uWet, 0);
  vec4 a = texelFetch(uWet, p, 0), b = texelFetch(uSusp, p, 0), c = texelFetch(uDry, p, 0); vec2 g = texelFetch(uPaper, p, 0).rg;
  float h = a.x, s = a.y, dh = 0., ds = 0.; vec4 db = vec4(0.);
  for (int i = 0; i < 4; i++) {
    ivec2 n = p + D[i]; if (any(lessThan(n, ivec2(0))) || any(greaterThanEqual(n, size))) continue;
    vec4 an = texelFetch(uWet, n, 0); float hn = an.x; ds += an.y - s;
    if (h < 1e-4 && hn < 1e-4) continue;
    vec4 bn = texelFetch(uSusp, n, 0); vec2 gn = texelFetch(uPaper, n, 0).rg;
    float d = h - hn + .05 * (g.r - gn.r) + .16 * (g.g - gn.g) + dot(uTilt, vec2(D[i])), slope = abs(dot(uTilt, vec2(D[i]))), run = 1.0 * slope, sharp = 1.1 + 1.6 * slope * 3.3;
    // the edge of a puddle holds on dry paper until the water stands high enough to break it
    if (d > 0.) { if (h > 1e-4 && (hn > .008 || an.y > .32 || h > .75 + sharp * (g.g - .3 * step(.01, slope)) - run)) { float q = min(.22 * d * min(h, 1.3) * (1. + 6. * slope), .2 * h); dh -= q; db -= b * (q / h); } }
    else if (hn > 1e-4 && (h > .008 || s > .32 || hn > .75 + sharp * (gn.g - .3 * step(.01, slope)) - run)) { float q = min(-.22 * d * min(hn, 1.3) * (1. + 6. * slope), .2 * hn); dh += q; db += bn * (q / hn); }
    float m = min(h, hn); if (m > .012) db += .17 * (bn / hn - b / h) * m;
  }
  float open = 0.; if (h > 1e-4) for (int i = 0; i < 8; i++) { ivec2 n = clamp(p + E[i], ivec2(0), size - 1); open += step(texelFetch(uWet, n, 0).x, .012); }
  h = max(0., h + dh); b = max(vec4(0.), b + db);
  // water leaves fastest at the edge, so more water flows there and carries pigment along: the dark rim of a wash
  h = max(0., h - uEvap * .00042 * (.7 + open * 1.1));
  float body = b.r + b.g + b.b, gr = body > 1e-5 ? clamp(b.a / body, 0., 1.) : 0., thin = 1. - smoothstep(0., .05, h);
  float fall = mix(.0007 * (1. + 2.2 * gr * (1. - g.r)) * mix(1., uEvap, .5), .3, thin);
  float grC = c.a / max(c.r + c.g + c.b, 1e-5), lift = .00035 * smoothstep(.05, .5, h) * (1. + 2. * grC * g.r);
  vec4 down = b * min(fall, 1.), up = c * lift; b += up - down; c += down - up;
  s = h > .02 ? 1. : max(0., s + .05 * ds - .0011 * uEvap);
  oA = vec4(h, s, 0., 0.); oB = b; oC = c;
}`;

const SHOW = HEAD + NOISE + `uniform sampler2D uWet, uSusp, uDry; uniform vec2 uView; uniform float uMargin, uCells; in vec2 uv; out vec4 o;
vec3 soft(sampler2D t, vec2 u) { return texture(t, u).rgb; }
void main() {
  vec2 px = vec2(uv.x, uv.y) * uView, m = vec2(uMargin * uView.y), in_ = (px - m) / (uView - 2. * m), e = min(px, uView - px);
  float k = uCells / (uView.x - 2. * m.x); vec2 gp = (px - m) * k + 500.;
  float q = max(k, .75), gx = grain(gp + vec2(q, 0.)) - grain(gp - vec2(q, 0.)), gy = grain(gp + vec2(0., q)) - grain(gp - vec2(0., q));
  float light = 1. + (gx - gy) * .055; vec3 paper = vec3(.985, .975, .95) * light; paper *= .985 + .02 * ns(gp * .013);
  vec3 col = paper; float inside = step(0., min(min(in_.x, in_.y), min(1. - in_.x, 1. - in_.y)));
  if (inside > .5) {
    vec4 w = texture(uWet, in_); vec3 K = soft(uDry, in_) + soft(uSusp, in_);
    float damp = smoothstep(0., .5, w.x); K *= 1. + .14 * damp; col = paper * exp(-K) * (1. - .035 * w.y);
    vec2 t = 1.5 / vec2(textureSize(uWet, 0)); float dx = texture(uWet, in_ + vec2(t.x, 0.)).x - texture(uWet, in_ - vec2(t.x, 0.)).x, dy = texture(uWet, in_ + vec2(0., t.y)).x - texture(uWet, in_ - vec2(0., t.y)).x;
    vec3 n = normalize(vec3(-dx * 2.2 - gx * .3 * (1. - damp * .6), -dy * 2.2 - gy * .3 * (1. - damp * .6), 1.)), H = normalize(vec3(-.36, .5, 1.));
    col += damp * (pow(max(dot(n, H), 0.), 26.) * .13 + .012);
  }
  o = vec4(pow(clamp(col, 0., 1.), vec3(1.)), 1.);
}`;

export class Paper {
  constructor(canvas, cells) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('This browser has no WebGL 2.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw Error('The graphics chip cannot store precise numbers in textures.');
    this.linear = !!gl.getExtension('OES_texture_float_linear');
    this.canvas = canvas; this.w = cells; this.h = Math.round(cells / 1.5); this.tilt = [0, 0]; this.evap = 1; this.stamps = []; this.steps = 0;
    this.p = { paper: this.prog(QUAD, PAPER), stamp: this.prog(STAMP_V, STAMP_F), apply: this.prog(QUAD, APPLY), step: this.prog(QUAD, STEP), show: this.prog(QUAD, SHOW) };
    this.empty = gl.createVertexArray();
    this.paper = this.group(1); this.a = this.group(3); this.b = this.group(3); this.input = this.group(2, gl.RGBA16F, gl.HALF_FLOAT);
    this.cap = 4096; this.buf = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.cap * 48, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.pass(this.p.paper, this.paper, {}, u => gl.uniform1f(u.uK, 1200 / cells));
    this.history = []; this.clear();
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  group(n, format = this.gl.RGBA32F, type = this.gl.FLOAT) {
    const gl = this.gl, f = gl.createFramebuffer(), t = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const filter = format === gl.RGBA32F && !this.linear ? gl.NEAREST : gl.LINEAR;
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, format, this.w, this.h, 0, gl.RGBA, type, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); t.push(x);
    }
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t };
  }
  bind(u, tex) { const gl = this.gl; Object.entries(tex).forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], i); }); }
  pass({ p, u }, to, tex, set) { const gl = this.gl; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, this.w, this.h); this.bind(u, tex); set?.(u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  layers(g) { return { uWet: g.t[0], uSusp: g.t[1], uDry: g.t[2] }; }
  clear() { const gl = this.gl; gl.clearColor(0, 0, 0, 0); for (const g of [this.a, this.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.clear(gl.COLOR_BUFFER_BIT); } this.stamps.length = 0; }
  copy(from, to) { const gl = this.gl; for (let i = 0; i < 3; i++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, to.t[i]); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.w, this.h); } }
  remember() { const g = this.history.length >= 5 ? this.history.shift() : this.group(3); this.copy(this.a, g); this.history.push(g); }
  undo() { const g = this.history.pop(); if (!g) return false; this.stamps.length = 0; this.copy(g, this.a); for (const t of g.t) this.gl.deleteTexture(t); this.gl.deleteFramebuffer(g.f); return true; }
  // x in 0..1.5 and y in 0..1 with y down; amounts are for one stamp
  stamp(x, y, r, dry, water, damp, blot, K, gran) { this.stamps.push(x * this.h, (1 - y) * this.h, r * this.h, dry, water, damp, blot, 0, K[0], K[1], K[2], gran * (K[0] + K[1] + K[2])); }
  step(n) {
    const gl = this.gl; gl.disable(gl.BLEND);
    if (this.stamps.length) {
      const all = new Float32Array(this.stamps), count = all.length / 12, { p, u } = this.p.stamp; this.stamps.length = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.input.f); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); this.bind(u, { uPaper: this.paper.t[0] }); gl.uniform2f(u.uSize, this.w, this.h);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      for (let i = 0; i < count; i += this.cap) { const c = Math.min(this.cap, count - i); gl.bufferSubData(gl.ARRAY_BUFFER, 0, all, i * 12, c * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); }
      gl.disable(gl.BLEND); this.pass(this.p.apply, this.b, { ...this.layers(this.a), uInA: this.input.t[0], uInB: this.input.t[1] }); [this.a, this.b] = [this.b, this.a];
    }
    for (let i = 0; i < n; i++) { this.pass(this.p.step, this.b, { ...this.layers(this.a), uPaper: this.paper.t[0] }, u => { gl.uniform2f(u.uTilt, ...this.tilt); gl.uniform1f(u.uEvap, this.evap); }); [this.a, this.b] = [this.b, this.a]; this.steps++; }
  }
  draw(margin) {
    const gl = this.gl, c = this.canvas, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const { p, u } = this.p.show; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); this.bind(u, this.layers(this.a));
    gl.uniform2f(u.uView, w, h); gl.uniform1f(u.uMargin, margin); gl.uniform1f(u.uCells, 1200); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
