/* Europe 2026, the map: land, sea, relief, coasts and borders. WebGL, read from pictures of the whole map (2 km per pixel, folder data/). Names, front, arrows, brigades: marks.js, a canvas over it.
   Look2.load() fetches the pictures, Look2.start(gl canvas, 2D canvas, map of the game) builds them, then setState(state) -> view({ x, y, s }) (map units at the upper left, points per unit) -> drawLand() */
'use strict';
const Look2 = (() => {
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
  const FS = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uView, uOff; uniform float uS, uPx; uniform ivec2 uDim; uniform float uCell, uHex;
uniform sampler2D uDyn, uLand, uPal, uCoast, uGen, uDet, uHeld, uTint; uniform int uTinted, uPick, uStake; uniform float uFade, uTies; uniform ivec2 uGrid;
out vec4 o;
vec3 pal(int i){ return texelFetch(uPal, ivec2(i,0), 0).rgb; }
#define LINE(d,w) (1. - smoothstep((w) - .55, (w) + .55, (d)))
#define SS(a,b,x) smoothstep(a,b,x)
// round reading of the fine coast (B-spline in four reads), so that a coast has no corners from near
float coastNear(vec2 uv){
  vec2 n = vec2(5400., 4540.), st = uv * n - .5, i = floor(st), f = st - i; vec2 f2 = f*f, f3 = f2*f;
  vec2 w0 = (1. - 3.*f + 3.*f2 - f3)/6., w1 = (4. - 6.*f2 + 3.*f3)/6., w2 = (1. + 3.*f + 3.*f2 - 3.*f3)/6., w3 = f3/6.;
  vec2 g0 = w0+w1, g1 = w2+w3, h0 = (i - .5 + w1/g0)/n, h1 = (i + 1.5 + w3/g1)/n; vec2 e = vec2(0.);
  return mix(mix(textureLod(uCoast, vec2(h1.x,h1.y), 0.).r, textureLod(uCoast, vec2(h0.x,h1.y), 0.).r, g0.x), mix(textureLod(uCoast, vec2(h1.x,h0.y), 0.).r, textureLod(uCoast, vec2(h0.x,h0.y), 0.).r, g0.x), g0.y);
}
// the colour of a map kind (terrain, supply, ...): one colour for each hex, with soft round edges
vec4 tint(vec2 w){
  float S = uHex / sqrt(3.), r0 = floor(w.y / (1.5*S) + .5); vec4 c = vec4(0.); float n = 0.;
  for(float j=-1.;j<=1.;j++){ float r = r0 + j, off = mod(r, 2.) * uHex * .5, q0 = floor((w.x - off) / uHex + .5);
    for(float i=-1.;i<=1.;i++){ ivec2 f = ivec2(int(q0+i), int(r)); if(f.x<0||f.y<0||f.x>=uGrid.x||f.y>=uGrid.y) continue; vec4 t = texelFetch(uTint, f, 0); if(t.a < .1) continue; vec2 d = w - vec2(float(f.x)*uHex + off, r*1.5*S); float q = exp(-dot(d,d)/(.105*uHex*uHex)); c += vec4(t.rgb, 1.) * q; n += q; } }
  return n > 0. ? vec4(c.rgb / n, 1.) : vec4(0.);
}
vec4 dyn(ivec2 p){ return texelFetch(uDyn, clamp(p, ivec2(0), uDim-1), 0); }
void main(){
  vec2 w = uOff + vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) / uS;   // map units
  vec2 uv = w / vec2(5400., 4540.); float z = uS / uPx;                    // z: points per map unit
  if(uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.){ o = vec4(.169,.176,.184,1.); return; }     // past the edge of the map: the colour of the plates
  vec4 gen = texture(uGen, uv);                                            // rounder coasts for middle and far, woods, towns
  float tn = SS(.55, .85, z), tf = 1. - SS(.20, .32, z), km = mix((gen.r*255.-128.)/5., (gen.g*255.-128.)/5., tf);
  if(tn > 0.){ float c1 = (textureLod(uCoast, uv, 0.).r*255.-128.)/8.; if(abs(c1) < max(3., 10./z)) c1 = (coastNear(uv)*255.-128.)/8.; km = mix(km, c1, tn); }
  float sd = km * uS; float gr = length(vec2(dFdx(sd), dFdy(sd))); sd /= clamp(gr, .22, 1.4);     // px to the coast, land is positive
  float la = SS(-.6, .6, sd);
  // sea: middle blue, two flat depth steps
  float dp = -km * z;
  float nz = SS(.6, 1.1, z); vec3 deep = vec3(.262,.366,.446), sea = mix(mix(deep, vec3(.281,.388,.468), nz), deep, SS(7.4, 9.2, dp)); sea = mix(mix(vec3(.293,.400,.480), vec3(.308,.417,.497), nz), sea, SS(2.6, 3.9, dp));
  vec3 col = sea;
  if(la > 0.){
    vec4 T4 = texture(uLand, uv);                                          // relief, green, hills, great forms
    vec2 g = w / uCell - .5; ivec2 b = ivec2(floor(g)); vec2 f = g - vec2(b);
    float A, C, sA = 0., sC = 0., A2, C2, bA = -1., bC = -1.;
    float far_ = max(5.5, 9./z) * 12./255.;                                 // px far from every border need one read, not many
    { vec4 t = dyn(b + ivec2(step(.5, f.x), step(.5, f.y))); A = A2 = t.r; C = C2 = t.g; sA = t.b; sC = t.a; }
    if(sA > far_ && sC > far_){}
    else if(sA = 0., sC = 0., z < 1.1){
      vec4 W = vec4((1.-f.x)*(1.-f.y), f.x*(1.-f.y), (1.-f.x)*f.y, f.x*f.y);
      for(int i=0;i<4;i++){ vec4 t = dyn(b + ivec2(i&1, i>>1)); bool e = t.r==A, h = t.g==C; sA += W[i]*(e?t.b:-t.b); sC += W[i]*(h?t.a:-t.a); if(!e && W[i]>bA){ bA=W[i]; A2=t.r; } if(!h && W[i]>bC){ bC=W[i]; C2=t.g; } }
    } else {                                                               // from near sixteen pixels, so that borders have no corners
      vec2 f2=f*f, f3=f2*f; vec4 X = vec4((1.-3.*f.x+3.*f2.x-f3.x), (4.-6.*f2.x+3.*f3.x), (1.+3.*f.x+3.*f2.x-3.*f3.x), f3.x)/6., Y = vec4((1.-3.*f.y+3.*f2.y-f3.y), (4.-6.*f2.y+3.*f3.y), (1.+3.*f.y+3.*f2.y-3.*f3.y), f3.y)/6.;
      for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec4 t = dyn(b + ivec2(i-1, j-1)); float q = X[i]*Y[j]; bool e = t.r==A, h = t.g==C; sA += q*(e?t.b:-t.b); sC += q*(h?t.a:-t.a); if(!e && q>bA){ bA=q; A2=t.r; } if(!h && q>bC){ bC=q; C2=t.g; } }
    }
    if(sA < 0.){ A = A2; sA = -sA; } if(sC < 0.){ C = C2; sC = -sC; }
    float dA = sA * 255./12. * uS, dC = sC * 255./12. * uS;
    int own = int(A*255.+.5), ctl = int(C*255.+.5); bool off = own == 54 || own == 0;
    float near = SS(1.1, 2.4, z), hill = T4.b;
    vec2 det = near > 0. ? texture(uDet, w / 128.).rg * 2. - 1. : vec2(0.);
    // the ground under the paint: dry, green, high
    vec3 real = mix(vec3(.640,.575,.455), vec3(.480,.540,.410), SS(.15, .75, T4.g)); real = mix(real, vec3(.600,.545,.450), SS(.35, .95, hill) * .8); real = mix(real, vec3(.505,.585,.405), SS(.2, .7, T4.a) * .9);
    float wood = SS(.46, .54, gen.b + det.g * .05) * near; real = mix(real, vec3(.395,.470,.365), wood * .8);
    vec3 land;
    if(off) land = mix(vec3(.500,.492,.474), real * .92, .10 + .12 * near);
    else {
      vec3 c = pal(own-1);
      if(uTinted == 1){ vec4 t = tint(w); if(t.a > 0.) c = t.rgb; }
      else if(ctl != own && ctl > 0 && ctl != 54){ vec3 q = pal(ctl-1); float pw = mix(8., 13., SS(.2, .5, z)), t = fract((w.x + w.y) * uS / 1.41421 / (pw*uPx)), e = .7/(pw*uPx); 
        float hd = texture(uHeld, uv).r, on = SS(0., .10, hd);               // how firmly the land is held: the share of the stripes in the holder's colour
        float s = hd > .985 ? 1. : 1. - SS(hd*.5 - e, hd*.5 + e, abs(t - .5)); c = mix(c, q, on * mix(.2 + .6*s, 1., SS(.80, 1., hd))); }
      float in_ = SS(1., 7., dA/uPx);
      float k = mix(.05, .43, SS(.45, 2.4, z)) * mix(.72, 1., in_); k = mix(k, .56, SS(.2, .7, T4.a) * near);
      if(uTinted == 1) k *= .45; land = mix(c, real, k);
    }
    // light from the north west: from far only the great forms, from near clear slopes
    float fo = gen.a * 2. - 1.00392, sh = T4.r * 2. - 1.00392;
    float fine = sh * 1.05 + det.r * (.08 + 1.35 * hill) * near; fine = fine / (.85 + abs(fine)) * 1.6;
    float li = mix(fo * .13, fo * .045, SS(.5, 1.6, z)) + mix(sh * .035, fine * .125, SS(.5, 1.7, z)); li += wood * det.g * .05;
    land *= 1. + li; land = mix(land, vec3(dot(land, vec3(.30,.59,.11))) * vec3(1.10,1.,.80), clamp(li * 2.2, 0., .38));   // light slopes: dry earth, less paint
    if(!off) land = mix(land, vec3(.105,.110,.120), LINE(dA, mix(.42, .60, SS(.15, 1.2, z)) * uPx) * step(sA*255./12., 20.9) * .94);
    if(uStake == 1 && ctl != own && !off && tint(w).a > 0.) land = mix(land, vec3(.984,.980,.965), max(LINE(min(dA, dC), 2.6*uPx), LINE(sd, 2.6*uPx)));   // land that is asked for: a white edge
    if(uFade > 0.){                                                        // start screen: one country chosen
      // no edge round small lakes: the rounder coast does not know them
      if(own == uPick) land = mix(land, vec3(.955,.945,.925), max(LINE(dA, 2.2*uPx), LINE(sd, 2.2*uPx) * (1. - SS(4., 9., (gen.g*255.-128.)/5.))) * uFade);
      else land = mix(land, mix(vec3(dot(land, vec3(.30,.59,.11))), land, .30) * .80, uFade);
    }
    if(uTies > 0. && !off){                                                // a country looked at: its friends blue, its enemies red, all others step back
      int r = int(texelFetch(uPal, ivec2(own-1,0), 0).a * 255. / 50. + .5); float g = dot(land, vec3(.30,.59,.11));
      if(r == 1) land = mix(land, vec3(.955,.945,.925), max(LINE(dA, 2.2*uPx), LINE(sd, 2.2*uPx) * (1. - SS(4., 9., (gen.g*255.-128.)/5.))) * uTies);
      else if(r > 1) land = mix(land, (r == 2 ? vec3(.310,.500,.660) : r == 3 ? vec3(.545,.690,.765) : vec3(.660,.260,.180)) * (.35 + .65 * g / .54), .92 * uTies);
      else land = mix(land, mix(vec3(g), land, .28) * .88, uTies);
    }
    land = mix(land, vec3(.155,.225,.285), LINE(sd, .62*uPx) * (off ? .6 : .9));
    col = mix(sea, land, la);
  }
  o = vec4(col, 1.);
}`;
  const L = { ready: false, dpr: 3, pick: 0, fade: 0, ties: 0, free: [], x: 0, y: 0, s: .4 };
  const M = {}; let K = 1, gl, prog, u = {}, ctx, G = null;
  // the picture of the lands knows the 53 countries of the start as 1 to 53, 0 is water, 54 land outside the game. Younger countries come after that
  const OUT = 54, code = c => c < OUT - 1 ? c + 1 : c + 2, cid = k => k < 1 || k === OUT ? -1 : k < OUT ? k - 1 : k - 2;
  const hx = i => (i % M.cols) * M.HEX + (((i / M.cols) | 0) & 1) * M.HEX / 2, hy = i => ((i / M.cols) | 0) * M.DY;
  const DQ = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const step = (i, q, r) => { const C = M.cols, r0 = (i / C) | 0, r1 = r0 + r; if (r1 < 0 || r1 >= M.rows) return -1; const c1 = (i % C) - ((r0 - (r0 & 1)) >> 1) + q + ((r1 - (r1 & 1)) >> 1); return c1 < 0 || c1 >= C ? -1 : r1 * C + c1; };
  const nb = (i, k) => step(i, DQ[k][0], DQ[k][1]);
  const RING2 = []; for (let q = -2; q <= 2; q++) for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) RING2.push([q, r]);
  function hexAt(x, y) { const S = M.S, qf = (Math.sqrt(3) / 3 * x - y / 3) / S, rf = (2 / 3 * y) / S; let X = qf, Z = rf, Y = -X - Z, a = Math.round(X), b = Math.round(Y), c = Math.round(Z); const dx = Math.abs(a - X), dy = Math.abs(b - Y), dz = Math.abs(c - Z); if (dx > dy && dx > dz) a = -b - c; else if (dy <= dz) c = -a - b; const col = a + ((c - (c & 1)) >> 1); return c < 0 || c >= M.rows || col < 0 || col >= M.cols ? -1 : c * M.cols + col; }

  /* ---------------- pictures */
  // the first ch channels of a picture. Read in strips over one small canvas: an iPhone refuses a canvas of more than 16.7 million points
  async function pix(url, ch = 1) {
    const im = new Image(), u_ = URL.createObjectURL(await fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); })); im.src = u_; await im.decode(); const w = im.width, h = im.height, H = 512, c = pix.c || (pix.c = document.createElement('canvas')), d = new Uint8Array(w * h * ch); c.width = w; c.height = Math.min(H, h);
    const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
    for (let y = 0, o = 0; y < h; y += H) { const n = Math.min(H, h - y); x.drawImage(im, 0, y, w, n, 0, 0, w, n); const p = x.getImageData(0, 0, w, n).data; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < ch; k++) d[o++] = p[i + k]; }
    URL.revokeObjectURL(u_); return { w, h, d };
  }
  function tex(unit, filter, mip) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  // the pictures, fetched while the player looks at the start screen. Kept only until they are on the graphics chip
  let got = null;
  function load(base = 'data/') {
    return got || (got = (async () => {
      const js = n => fetch(base + n).then(r => { if (!r.ok) throw new Error(n); return r.json(); }), q = {}; [q.names, q.rivers] = await Promise.all(['mapnames.json', 'rivers.json'].map(js));
      for (const [n, ch] of [['coast'], ['coast1'], ['mid'], ['far'], ['wood'], ['detail', 2], ['valley'], ['shade'], ['green'], ['hills'], ['forms'], ['base', 3]]) q[n] = await pix(base + n + '.webp', ch);
      pix.c.width = pix.c.height = 0; return q;
    })().catch(e => { got = null; throw e; }));
  }
  // game: the map of the game (core.js). Again after the phone took the graphics memory away
  async function start(cgl, c2d, game) {
    L.ready = false; L.cgl = cgl; L.c2d = c2d; ctx = c2d.getContext('2d'); const q = await load(); got = null;
    const { coast: near, coast1, mid, far, wood, detail: det, valley, shade, green, hills, forms, base: b2 } = q;
    Object.assign(M, { cols: game.cols, rows: game.rows, HEX: game.HEX, S: game.HEX / Math.sqrt(3), DY: 1.5 * game.HEX / Math.sqrt(3), ctype: game.ctype, country: game.country, countries: game.countries, places: game.places, playable: game.playable, names: q.names, rivers: q.rivers });
    M.N = M.cols * M.rows;
    gl = cgl.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }); if (!gl) throw new Error('no WebGL 2');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uView', 'uOff', 'uS', 'uPx', 'uDim', 'uCell', 'uDyn', 'uLand', 'uPal', 'uCoast', 'uGen', 'uDet', 'uHeld', 'uTint', 'uTinted', 'uStake', 'uHex', 'uGrid', 'uPick', 'uFade', 'uTies']) u[n] = gl.getUniformLocation(prog, n);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const w = near.w, h = near.h, a = new Uint8Array(w * h * 4), gw = green.w; M.green = null;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const o = i * 4; a[o] = shade.d[i]; a[o + 1] = green.d[Math.min(y >> 1, green.h - 1) * gw + (x >> 1)]; a[o + 2] = hills.d[i]; a[o + 3] = valley.d[i]; }
    M.green = green;
    L.tLand = tex(1, gl.LINEAR, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D);
    L.tCoast = tex(3, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, coast1.w, coast1.h, 0, gl.RED, gl.UNSIGNED_BYTE, coast1.d);
    const ge = new Uint8Array(mid.w * mid.h * 4); [mid, far, wood, forms].forEach((q, k) => { for (let i = 0; i < q.w * q.h; i++) ge[i * 4 + k] = q.d[i]; }); L.tGen = tex(4, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mid.w, mid.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, ge);
    L.tDet = tex(5, gl.LINEAR, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, det.w, det.h, 0, gl.RG, gl.UNSIGNED_BYTE, det.d); gl.generateMipmap(gl.TEXTURE_2D);
    M.w = w; M.h = h; const n = w * h; M.A = new Uint8Array(n); M.B = new Uint8Array(n); M.D = new Uint8Array(n); M.sea = new Uint8Array(n); for (let i = 0; i < n; i++) { M.A[i] = b2.d[i * 3]; M.B[i] = b2.d[i * 3 + 1]; M.D[i] = b2.d[i * 3 + 2]; M.sea[i] = near.d[i] < 72 ? 1 : 0; }
    M.wet = near.d; M.mid = mid.d; M.gw = mid.w; M.gh = mid.h; L.dyn = new Uint8Array(n * 4); L.tDyn = tex(0, gl.NEAREST); L.tPal = tex(2, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(1024)); L.tTint = tex(7, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, M.cols, M.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(M.N * 4)); gl.uniform1i(u.uTint, 7); gl.uniform2i(u.uGrid, M.cols, M.rows); gl.uniform1f(u.uHex, M.HEX); K = M.HEX / 20; L.tint = null;
    gl.uniform1i(u.uDyn, 0); gl.uniform1i(u.uLand, 1); gl.uniform1i(u.uPal, 2); gl.uniform1i(u.uCoast, 3); gl.uniform1i(u.uGen, 4); gl.uniform1i(u.uDet, 5);
    HW = Math.ceil(5400 / HC); HH = Math.ceil(4540 / HC); held = new Uint8Array(HW * HH); heldS = new Float32Array(HW * HH); heldW = new Float32Array(HW * HH); L.tHeld = tex(6, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, HW, HH, 0, gl.RED, gl.UNSIGNED_BYTE, held); gl.uniform1i(u.uHeld, 6);
    prepareRivers(); G = null; L.prev = null; L.front = []; L.taken = []; L.oldFront = [];
    L.ready = true; return L;
  }
  // the colours of the countries, one [r, g, b] for each
  // roles: what each country is to the one that is looked at (Friends in render.js), 0 nothing, 1 itself, 2 ally, 3 partner in a union, 4 enemy. They travel in the fourth channel
  function palette(rgb, roles = M.roles) { M.rgb = rgb; M.roles = roles; const p = new Uint8Array(1024); rgb.forEach((c, i) => { if (code(i) < 256) p.set([...c, (roles && roles[i] || 0) * 50], (code(i) - 1) * 4); }); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.tPal); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); }
  // a map kind that gives each hex its own colour: RGBA for every hex, alpha 0 where there is none. null: the countries
  function tint(d) { L.tint = d; if (!d) return; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, L.tTint); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, M.cols, M.rows, gl.RGBA, gl.UNSIGNED_BYTE, d); }

  /* ---------------- rivers: points in map units, a rougher copy for the view from far, and the box each one lies in */
  function rough(p, tol) { const keep = new Uint8Array(p.length), st = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1; while (st.length) { const [a, b] = st.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const e = l ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (e > m) { m = e; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]); }
  function prepareRivers() { M.rivers = M.rivers.map(([n, k, b, d]) => { const p = []; let x = 0, y = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; const X = x / 10, Y = y / 10; p.push([X, Y]); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return { n, k, border: !!b, p, far: rough(p, 1.1), box: [x0, y0, x1, y1] }; }); }

  /* ---------------- how firmly taken land is held: three steps, the same as the roads of the game (half repaired after 14 days, whole after 40) */
  const HC = 8, SHARE = [.26, .5, .74], DAYS = [14, 40]; let HW, HH, held, heldS, heldW;
  const stepOf = (g, h) => { const t = g.tk && g.tk[h]; if (t == null) return 2; const e = g.day - t; return e < DAYS[0] ? 0 : e < DAYS[1] ? 1 : 2; };
  const shareIn = (g, h) => !g || g.owner[h] === g.ctrl[h] ? 0 : !g.tk ? .5 : SHARE[stepOf(g, h)];
  // k: 0 as it was before the last change, 1 as it is now. full: 0 to 1, the land is signed over and fills with the colour of its holder
  function hold(k = 1, full = 0) {
    L.k = k; heldS.fill(0); heldW.fill(0); const R = 30 * K, r2 = 2 * 11 * 11 * K * K;
    for (const h of L.taken) { const was = L.prev && L.prev.ctrl[h] === G.ctrl[h] ? shareIn(L.prev, h) : L.prev ? 0 : shareIn(G, h); let v = was + (shareIn(G, h) - was) * k; if (full) v += (1 - v) * full; const x = hx(h), y = hy(h), a0 = Math.max(0, (x - R) / HC | 0), a1 = Math.min(HW - 1, (x + R) / HC | 0), b0 = Math.max(0, (y - R) / HC | 0), b1 = Math.min(HH - 1, (y + R) / HC | 0);
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const dx = (a + .5) * HC - x, dy = (b + .5) * HC - y, w = Math.exp(-(dx * dx + dy * dy) / r2), i = b * HW + a; heldS[i] += w * v; heldW[i] += w; } }
    for (let i = 0; i < held.length; i++) held[i] = heldW[i] > 1e-4 ? Math.round(heldS[i] / heldW[i] * 255) : 0;
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, L.tHeld); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HW, HH, gl.RED, gl.UNSIGNED_BYTE, held);
  }

  /* ---------------- who owns, who holds: worked out only where land changed hands */
    // every hex near the point votes, but only hexes of the same real country: so real borders stay, and new lines are round
  function vote(x, y, a, arr, out) {
    const h0 = hexAt(x, y), RR = 34 * 34 * K * K; let n = 0; const id = vote.id, wt = vote.w, gx = vote.gx, gy = vote.gy;
    if (h0 >= 0) for (const [q, r] of RING2) { const h = step(h0, q, r); if (h < 0 || M.ctype[h] !== 2 || M.country[h] !== a - 1) continue; const dx = x - hx(h), dy = y - hy(h), t = 1 - (dx * dx + dy * dy) / RR; if (t <= 0) continue;
      const k = L.lone.get(h) || 1, w = t * t * k, c = code(arr[h]); let j = 0; while (j < n && id[j] !== c) j++; if (j === n) { id[n] = c; wt[n] = gx[n] = gy[n] = 0; n++; } wt[j] += w; const g = -4 * t * k / RR; gx[j] += g * dx; gy[j] += g * dy; }
    if (!n) { const j = h0 < 0 ? -1 : nearestOf(h0, a - 1); out[0] = j < 0 ? a : code(arr[j]); out[1] = 21; return; }   // a cape far from every hex goes with the nearest one
    let i1 = 0; for (let j = 1; j < n; j++) if (wt[j] > wt[i1]) i1 = j; let i2 = -1; for (let j = 0; j < n; j++) if (j !== i1 && (i2 < 0 || wt[j] > wt[i2])) i2 = j;
    out[0] = id[i1]; out[1] = i2 < 0 ? 21 : Math.min(21, (wt[i1] - wt[i2]) / Math.max(1e-4, Math.hypot(gx[i1] - gx[i2], gy[i1] - gy[i2])));
  }
  function nearestOf(h, k0) { const x = hx(h), y = hy(h); for (let R = 1; R <= 6; R++) { let b = -1, bd = 1e9; for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) { const j = step(h, q, r); if (j < 0 || M.ctype[j] !== 2 || M.country[j] !== k0) continue; const e = (hx(j) - x) ** 2 + (hy(j) - y) ** 2; if (e < bd) { bd = e; b = j; } } if (b >= 0) return b; } return -1; }
  vote.id = new Int32Array(24); vote.w = new Float64Array(24); vote.gx = new Float64Array(24); vote.gy = new Float64Array(24);
  // countries whose land is all in the hands of one: no votes needed
  function survey() {
    const s = M.countries.map(() => ({ o: -1, c: -1, om: false, cm: false })); for (const i of M.playable) { const e = s[M.country[i]]; if (!e) continue; if (e.o < 0) e.o = G.owner[i]; else if (e.o !== G.owner[i]) e.om = true; if (e.c < 0) e.c = G.ctrl[i]; else if (e.c !== G.ctrl[i]) e.cm = true; }
    L.sv = s; L.lone = new Map(); // a single hex in other hands stays to be seen
    for (const i of M.playable) { const k0 = M.country[i]; if (!s[k0].cm && !s[k0].om) continue; let same = 0, all = 0; for (let k = 0; k < 6; k++) { const j = nb(i, k); if (j < 0 || M.ctype[j] !== 2 || M.country[j] !== k0) continue; all++; if (G.ctrl[j] === G.ctrl[i]) same++; } if (all > 2 && same < 3) L.lone.set(i, [4, 2.4, 1.35][same]); }
    // pixels that need votes: within 40 km of a hex whose hands differ from a neighbour's of the same country
    L.hot = new Uint8Array(M.N); for (const i of M.playable) { const k0 = M.country[i]; if (!s[k0].cm && !s[k0].om) continue; let e = false; for (let k = 0; k < 6; k++) { const j = nb(i, k); if (j >= 0 && M.ctype[j] === 2 && M.country[j] === k0 && (G.ctrl[j] !== G.ctrl[i] || G.owner[j] !== G.owner[i])) e = true; } if (e) for (const [q, r] of RING2) { const j = step(i, q, r); if (j >= 0) L.hot[j] = 1; } }
  }
  const o1 = [0, 0], o2 = [0, 0];
  function fill(x0, y0, x1, y1) {
    const w = M.w, d = L.dyn, A = M.A, B = M.B, D = M.D, s = L.sv;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
      const a = A[i], o = i * 4; if (!a || a === 54 || M.sea[i]) { d[o] = d[o + 1] = a; d[o + 2] = D[i]; d[o + 3] = 255; continue; }
      const e = s[a - 1], X = x * 2 + 1, Y = y * 2 + 1; let own, ctl, dO = 21, dC = 21, h = -1;
      const mixed = e.om || e.cm; if (mixed) h = hexAt(X, Y);
      if (mixed && h >= 0 && L.hot[h]) { if (e.om) { vote(X, Y, a, G.owner, o1); own = o1[0]; dO = o1[1]; } else own = code(e.o); if (e.cm) { vote(X, Y, a, G.ctrl, o2); ctl = o2[0]; dC = o2[1]; } else ctl = code(e.c); }
      else if (mixed) { let j = h; if (j < 0 || M.ctype[j] !== 2 || M.country[j] !== a - 1) j = h < 0 ? -1 : nearestOf(h, a - 1); own = code(j < 0 ? e.o : G.owner[j]); ctl = code(j < 0 ? e.c : G.ctrl[j]); }
      else { own = code(e.o); ctl = code(e.c); }
      const b = B[i]; if (b && D[i] < 252) { let bo = b, bc = b; if (b < 54) { const f = s[b - 1]; if (f.om || f.cm) { vote(X, Y, b, G.owner, o1); bo = o1[0]; vote(X, Y, b, G.ctrl, o1); bc = o1[0]; } else { bo = code(f.o); bc = code(f.c); } } const dd = D[i] / 12; if (bo !== own && dd < dO) dO = dd; if (bc !== ctl && dd < dC) dC = dd; }
      d[o] = own; d[o + 1] = ctl; d[o + 2] = Math.min(255, dO * 12); d[o + 3] = Math.min(255, dC * 12);
    }
  }
  // every hex shows at least a piece of its own colour: where the round lines left nothing of it, it gets a small round piece
  function repair(l) { let n = 0; for (const h of l) { const x = hx(h), y = hy(h), cx = Math.round((x - 1) / 2), cy = Math.round((y - 1) / 2), i0 = cy * M.w + cx; for (const [k, arr] of [[0, G.owner], [1, G.ctrl]]) { const v = code(arr[h]); let seen = false; for (let b = -3; b <= 3 && !seen; b++) for (let a = -3; a <= 3; a++) if (L.dyn[(i0 + b * M.w + a) * 4 + k] === v) { seen = true; break; } if (seen) continue; n++; for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const i = (cy + b) * M.w + cx + a, r = Math.hypot(a, b) * 2, o = i * 4; if (r > 9.5 || i < 0 || i >= M.w * M.h) continue; const e = Math.abs(6.5 - r) * 12; if (L.dyn[o + k] === v) continue; if (r < 6.5) { L.dyn[o + k] = v; L.dyn[o + 2 + k] = e; } else L.dyn[o + 2 + k] = Math.min(L.dyn[o + 2 + k], e); } } } return n; }
  function setState(st) {
    const t0 = performance.now(), old = G; L.prev = old; L.oldFront = L.front || []; G = st;
    const wars = G.wars.map(w => [w.a, w.b, w.att].join()).join(';'), same = old && L.wars === wars && M.playable.every(i => old.owner[i] === G.owner[i] && old.ctrl[i] === G.ctrl[i]); L.wars = wars; if (same) { L.changed = 0; if (L.k < 1) { L.prev = L.was; L.oldFront = L.frontWas; } hold(L.k < 1 ? L.k : 1); return L.stateMs = performance.now() - t0; }   // only brigades moved, or taken land came a step further
    survey(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tDyn);
    if (!old || L.full) { fill(0, 0, M.w, M.h); L.fixed = repair(M.playable); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, M.w, M.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, L.dyn); L.changed = M.playable.length; }
    else { // only patches round the hexes that changed
      const ch = M.playable.filter(i => old.owner[i] !== G.owner[i] || old.ctrl[i] !== G.ctrl[i]); L.changed = ch.length; const box = [], e = 56 * K;
      for (const i of ch) { const x = hx(i), y = hy(i), b = [x - e, y - e, x + e, y + e]; const m = box.find(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]); if (m) { m[0] = Math.min(m[0], b[0]); m[1] = Math.min(m[1], b[1]); m[2] = Math.max(m[2], b[2]); m[3] = Math.max(m[3], b[3]); } else box.push(b); }
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, M.w);
      for (const b of box) { const x0 = Math.max(0, b[0] >> 1), y0 = Math.max(0, b[1] >> 1), x1 = Math.min(M.w, (b[2] >> 1) + 1), y1 = Math.min(M.h, (b[3] >> 1) + 1); fill(x0, y0, x1, y1); const hs = []; for (let r = Math.max(0, Math.ceil(y0 * 2 / M.DY)); r <= Math.min(M.rows - 1, y1 * 2 / M.DY); r++) for (let q = Math.max(0, Math.ceil(x0 * 2 / M.HEX)); q < Math.min(M.cols, x1 * 2 / M.HEX); q++) { const h = r * M.cols + q; if (M.ctype[h] === 2) hs.push(h); } repair(hs); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, L.dyn); }
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    }
    L.taken = M.playable.filter(h => G.ctrl[h] !== G.owner[h]); const mv = old && !L.full && st.move && M.playable.some(i => old.ctrl[i] !== G.ctrl[i] && seen(i)); if (mv) { L.was = old; L.frontWas = L.oldFront; L.t0 = performance.now(); } hold(mv ? 0 : 1); fronts(); L.stateMs = performance.now() - t0; return L.stateMs;
  }
  // land that changes hands: its stripes grow and the front fades over, for a moment. Called before each picture, true: one more is needed
  const TURN = 650, seen = h => { const x = (hx(h) - L.x) * L.s, y = (hy(h) - L.y) * L.s; return x > 0 && y > 0 && x < L.vw && y < L.vh; };
  function flip() { if (!(L.k < 1)) return false; const u = Math.min(1, (performance.now() - L.t0) / TURN); hold(u * u * (3 - 2 * u)); return true; }
  const atWar = (a, b) => G.wars.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  const who = (x, y, k = 1) => { const i = Math.round((y - 1) / 2) * M.w + Math.round((x - 1) / 2); return i < 0 || i >= M.w * M.h || M.sea[i] ? 0 : L.dyn[i * 4 + k]; };

  /* ---------------- the front as a line: follows the edge of the held land in the picture, so line and land fit exactly */
  function fronts() {
    L.front = []; const near = Math.ceil(11 * K); for (const w of G.wars) {
      // cells of the picture near hexes of a that touch hexes of b, each looked at once. This runs whenever land changes hands, so it uses numbers and lists only
      const W = M.w, A = code(w.a), B = code(w.b), d = L.dyn, once = L.once || (L.once = new Uint32Array(W * M.h)), turn = L.turn = (L.turn || 0) + 1, seg = new Map(), pt = new Map(), v = [0, 0, 0, 0], cut = [];
      const val = i => M.wet[i] < 121 && M.ctype[hexAt((i % W) * 2 + 1, ((i / W) | 0) * 2 + 1)] === 0 ? null : d[i * 4 + 1] === A ? d[i * 4 + 3] / 12 + .01 : -d[i * 4 + 3] / 12 - .01;
      const link = (p, q) => { const l = seg.get(p); if (l) l.push(q); else seg.set(p, [q]); }, add = (p, q) => { link(p, q); link(q, p); };
      const cell = i => {
        const a = d[i * 4 + 1], b = d[i * 4 + 5], c = d[(i + W) * 4 + 5], e = d[(i + W) * 4 + 1]; if (a === b && b === c && c === e) return; if ((a !== A && a !== B) || (b !== A && b !== B) || (c !== A && c !== B) || (e !== A && e !== B)) return;
        v[0] = val(i); v[1] = val(i + 1); v[2] = val(i + W + 1); v[3] = val(i + W); if (v[0] === null || v[1] === null || v[2] === null || v[3] === null) return; const x = i % W, y = (i / W) | 0; cut.length = 0;
        // the four sides of the cell, each with a number of its own: 2 i for the one that lies, 2 i + 1 for the one that stands
        for (let k = 0; k < 4; k++) { const a = v[k], b = v[(k + 1) % 4]; if ((a > 0) === (b > 0)) continue; const t = a / (a - b), id = k === 0 ? 2 * i : k === 1 ? 2 * i + 3 : k === 2 ? 2 * (i + W) : 2 * i + 1, X = k === 0 ? x + t : k === 1 ? x + 1 : k === 2 ? x + 1 - t : x, Y = k === 0 ? y : k === 1 ? y + t : k === 2 ? y + 1 : y + 1 - t; pt.set(id, [X * 2 + 1, Y * 2 + 1]); cut.push(id); }
        if (cut.length === 2) add(cut[0], cut[1]); else if (cut.length === 4) { add(cut[0], cut[1]); add(cut[2], cut[3]); } };
      for (const i of M.playable) { const c = G.ctrl[i]; if (c !== w.a && c !== w.b) continue; const f = c === w.a ? w.b : w.a; let e = false; for (let k = 0; k < 6; k++) { const j = nb(i, k); if (j >= 0 && M.ctype[j] === 2 && G.ctrl[j] === f) { e = true; break; } } if (!e) continue; const cx = hx(i) >> 1, cy = hy(i) >> 1; for (let y = Math.max(0, cy - near), y1 = Math.min(M.h - 2, cy + near); y <= y1; y++) for (let x = Math.max(0, cx - near), x1 = Math.min(W - 2, cx + near); x <= x1; x++) { const n = y * W + x; if (once[n] !== turn) { once[n] = turn; cell(n); } } }
      const seen = new Set(), ends = [...seg.keys()].sort((a, b) => seg.get(a).length - seg.get(b).length);
      for (const k0 of ends) { if (seen.has(k0)) continue; const line = [k0]; seen.add(k0); let c = k0; for (;;) { const n = seg.get(c).find(q => !seen.has(q)); if (!n) break; seen.add(n); line.push(n); c = n; } if (line.length < 6) continue; const loop = line.length > 8 && seg.get(c).includes(k0);
        let p = line.map(k => pt.get(k)); if (loop) p.push(p[0]);
        for (let r = 0; r < 5; r++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q);
        p = p.filter((q, i) => i % 2 === 0 || i === p.length - 1);
        if (!loop) { const wetAt = q => M.wet[Math.round((q[1] - 1) / 2) * W + Math.round((q[0] - 1) / 2)] < 126; while (p.length > 6 && wetAt(p[0])) p.shift(); while (p.length > 6 && wetAt(p[p.length - 1])) p.pop(); }   // a front ends at the coast
        // side: +1 when the land of a lies on the left hand of the way
        let sv = 0; for (let i = 1; i < p.length; i += 3) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dy) || 1, mx = (p[i][0] + p[i - 1][0]) / 2, my = (p[i][1] + p[i - 1][1]) / 2; if (who(mx + dy / l * 5, my - dx / l * 5) === A) sv++; else sv--; }
        let q = p.filter((_, i) => i % 5 === 0 || i === p.length - 1); for (let r = 0; r < 6; r++) q = q.map((v, i) => i && i < q.length - 1 ? [(q[i - 1][0] + 2 * v[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * v[1] + q[i + 1][1]) / 4] : v);
        L.front.push({ a: w.a, b: w.b, w, pts: p, far: q, side: Math.sign(sv) || 1, loop }); }
    }
  }

  /* ---------------- drawing */
  const px = () => L.dpr, X = x => (x - L.x) * L.s * L.dpr, Y = y => (y - L.y) * L.s * L.dpr;
  function size(w, h, dpr, glScale = 1) { L.vw = w; L.vh = h; L.dpr = dpr; L.glk = glScale; L.c2d.width = Math.round(w * dpr); L.c2d.height = Math.round(h * dpr); L.cgl.width = Math.round(w * dpr * glScale); L.cgl.height = Math.round(h * dpr * glScale); }
  function view(v) { if (v.cx != null) { L.s = v.s; L.x = v.cx - L.vw / 2 / v.s; L.y = v.cy - L.vh / 2 / v.s; } else { L.x = v.x; L.y = v.y; L.s = v.s; } }
  // the hexes of land that is asked for, 255 in the fourth number of each. Only without the colours of a map kind: both use one picture
  function setStake(d) { L.stake = d && !L.tint; if (!L.stake) return; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, L.tTint); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, M.cols, M.rows, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  function drawLand() { const k = L.dpr * L.glk; gl.viewport(0, 0, L.cgl.width, L.cgl.height); gl.useProgram(prog); gl.uniform2f(u.uView, L.cgl.width, L.cgl.height); gl.uniform2f(u.uOff, L.x, L.y); gl.uniform1f(u.uS, L.s * k); gl.uniform1f(u.uPx, k); gl.uniform2i(u.uDim, M.w, M.h); gl.uniform1f(u.uCell, 2); gl.uniform1i(u.uTinted, L.tint ? 1 : 0); gl.uniform1i(u.uStake, L.stake ? 1 : 0); gl.uniform1i(u.uPick, L.pick); gl.uniform1f(u.uFade, L.fade); gl.uniform1f(u.uTies, L.ties); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  Object.assign(L, { M, load, start, palette, setTint: tint, setStake, code, cid, setState, hold, flip, step, view, size, drawLand, hx, hy, nb, hexAt, who, atWar, sx: X, sy: Y });
  Object.defineProperties(L, { G: { get: () => G }, ctx: { get: () => ctx }, gl: { get: () => gl } }); return L;
})();
