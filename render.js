/* Europe 2026 — map rendering: WebGL hex map + 2D overlay for units, labels, orders */
'use strict';

const View = {
  x: 0, y: 0, s: 0.2,      // world km at screen top-left, device px per km
  dpr: 1, w: 0, h: 0, mode: 0,
  minS: 0.08, maxS: 9,
};
const R = {
  gl: null, prog: null, tex: null, texReg: null, texPal: null, texWar: null, texSup: null,
  data: null, ov: null, ctx: null, dirty: true, ovDirty: true, sel: new Set(), selHex: -1, path: null, arrow: null,
  labels: [],
};
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
// The colours of the Resources mode, for the map and for its key: the strongest resource of a hex, then farmland, then tourism
const RESCOL = [['Coal', 46, 46, 51], ['Iron', 158, 92, 71], ['Metals', 204, 140, 51], ['Oil', 8, 66, 74], ['Gas', 89, 153, 217], ['Nuclear', 242, 204, 26], ['Rare earths', 153, 89, 191], ['Farmland', 153, 179, 97], ['Tourism', 89, 179, 179], ['None of these', 102, 105, 110]];
const FS = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uView; uniform vec2 uOff; uniform float uScale; uniform float uDpr;
uniform ivec2 uGrid; uniform float uHex; uniform int uMode; uniform int uPlayer;
uniform sampler2D uData; uniform sampler2D uReg; uniform sampler2D uPal; uniform sampler2D uWar; uniform sampler2D uSup; uniform sampler2D uX; uniform sampler2D uCul; uniform sampler2D uRel; uniform sampler2D uCoast;
out vec4 o;
const vec3 DEEP = vec3(0.051,0.106,0.153);
const vec3 SHELF = vec3(0.118,0.255,0.333);
const vec3 FOAM = vec3(0.30,0.50,0.60);
const vec3 OFF = vec3(0.145,0.157,0.173);
ivec2 axToOff(ivec2 a){ int r=a.y; int q=a.x; return ivec2(q + (r - (r & 1)) / 2, r); }
vec4 cell(ivec2 f){ if(f.x<0||f.y<0||f.x>=uGrid.x||f.y>=uGrid.y) return vec4(1.,1.,0.,0.); return texelFetch(uData,f,0); }
vec4 reg(ivec2 f){ if(f.x<0||f.y<0||f.x>=uGrid.x||f.y>=uGrid.y) return vec4(0.); return texelFetch(uReg,f,0); }
float coast(ivec2 f){ if(f.x<0||f.y<0||f.x>=uGrid.x||f.y>=uGrid.y) return 15.; return texelFetch(uCoast,f,0).r*255.; }
int I(float v){ return int(v*255.+.5); }
vec3 land(vec3 c){ return pow(c, vec3(1.22)) * 1.04; }
vec3 pal(int i){ return land(texelFetch(uPal, ivec2(i,0),0).rgb); }
bool war(int a,int b){ if(a>=128||b>=128) return false; return texelFetch(uWar, ivec2(a,b),0).r>.5; }
float hash(ivec2 f){ return fract(sin(float(f.x)*12.9898 + float(f.y)*78.233) * 43758.5453); }
vec3 terr(int t){
  if(t==0) return vec3(.62,.66,.45); if(t==1) return vec3(.27,.44,.27); if(t==2) return vec3(.62,.54,.36);
  if(t==3) return vec3(.50,.43,.37); if(t==4) return vec3(.36,.52,.50); return vec3(.55,.55,.58);
}
void main(){
  vec2 fc = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y);
  vec2 w = uOff + fc / uScale;
  float S = uHex / sqrt(3.);
  float qf = (sqrt(3.)/3.*w.x - w.y/3.)/S; float rf = (2./3.*w.y)/S;
  vec3 cu = vec3(qf, -qf-rf, rf); vec3 rc = floor(cu+.5); vec3 df = abs(rc-cu);
  if(df.x>df.y && df.x>df.z) rc.x=-rc.y-rc.z; else if(df.y>df.z) rc.y=-rc.x-rc.z; else rc.z=-rc.x-rc.y;
  ivec2 ax = ivec2(int(rc.x), int(rc.z));
  ivec2 f = axToOff(ax);
  vec4 d = cell(f);
  int own = I(d.r), ctl = I(d.g), tb = I(d.b), ov = I(d.a);
  vec2 cen = vec2(float(f.x)*uHex + float(f.y & 1)*uHex*.5, float(f.y) * 1.5 * S);
  vec2 lp = w - cen;
  float best=-1e9; int k=0;
  for(int i=0;i<6;i++){ float a = radians(60.*float(i)); float dd = dot(lp, vec2(cos(a), sin(a))); if(dd>best){best=dd;k=i;} }
  float edge = (uHex*.5 - best) * uScale;   // device px to the nearest edge
  float cd = length(lp) / (uHex*.5);          // 0 at the centre, about 1 at the edge
  ivec2 dirs[6] = ivec2[6](ivec2(1,0),ivec2(0,1),ivec2(-1,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,-1));
  ivec2 nf = axToOff(ax + dirs[k]);
  vec4 nd = cell(nf);
  int nown = I(nd.r), nctl = I(nd.g);
  float px = uDpr;
  #define LINE(e, wd) (1. - smoothstep((wd) - .6*px, (wd) + .6*px, (e)))
  vec2 uv = gl_FragCoord.xy / uView;
  float vig = 1. - .22 * pow(length((uv - .5) * vec2(1.1, 1.3)), 2.2);
  vec3 col;
  if(own==255){
    if(tb==1){ col = OFF; if(fract((w.x - w.y) * uScale / (10.*px)) < .5) col *= .93; }
    else {
      // water: deep sea, lighter shelf near land, a thin bright line along the coast
      float cs = coast(f), ncs = coast(nf);
      float dist = clamp(mix(cs, (cs + ncs) * .5, smoothstep(.0, 1., 1. - edge / (uHex * .5 * uScale))) , 1., 15.);
      col = mix(SHELF, DEEP, smoothstep(1., 7., dist));
      if(nown!=255) col = mix(col, FOAM, LINE(edge, 1.4*px) * .8);
    }
    o = vec4(col * vig, 1.); return;
  }
  int terrain = tb & 7;
  vec4 xx = texelFetch(uX, f, 0);
  float hv = hash(f);
  if(uMode==1){ col = terr(terrain) * (.94 + .08*hv); }
  else if(uMode==3){
    int c1 = I(xx.r); float sh = xx.g;
    vec3 a = land(texelFetch(uCul, ivec2(c1,0),0).rgb);
    col = mix(vec3(.62), a, clamp(sh*1.15, .35, 1.));
  }
  else if(uMode==4){
    float u = xx.b;
    col = u < .25 ? mix(vec3(.42,.52,.42), vec3(.80,.72,.35), u/.25) : u < .6 ? mix(vec3(.80,.72,.35), vec3(.85,.42,.25), (u-.25)/.35) : mix(vec3(.85,.42,.25), vec3(.62,.10,.10), (u-.6)/.4);
  }
  else if(uMode==5||uMode==7){
    col = land(texelFetch(uRel, ivec2(ctl,0),0).rgb);
    if(ctl==uPlayer) col = vec3(.30,.50,.82);
  }
  else if(uMode==6){
    int rs = I(xx.a);
    ${RESCOL.map(([, ...c], i) => `if(rs==${i < 9 ? i + 1 : 0}) col = vec3(${c.map(v => (v / 255).toFixed(3)).join()});`).join(' ')}
  }
  else if(uMode==2){
    float sd = texelFetch(uSup, f, 0).r*255.;
    if(ctl!=uPlayer){ col = vec3(.36,.37,.39); }
    else if(sd<=16.) col = vec3(.36,.62,.36); else if(sd<=30.) col = vec3(.70,.72,.32); else if(sd<=40.) col = vec3(.85,.60,.28); else col = vec3(.80,.30,.26);
  }
  else {
    col = pal(own);
    if(ctl!=own){
      float st = fract((w.x + w.y) * uScale / (9.*px));
      col = mix(col, pal(ctl), smoothstep(.42, .5, st) * (1. - smoothstep(.92, 1., st)));
    }
    // light relief so the land reads as land
    if(terrain==3) col *= .86 + .06*hv; else if(terrain==2) col *= .94 + .03*hv;
    else if(terrain==1) col = mix(col, col * vec3(.80,.95,.78), .45);
    else if(terrain==4) col = mix(col, col * vec3(.85,.95,1.05), .4);
    else if(terrain==5 && uScale > 0.9*px) { col *= 1.08; if(cd < .22 && uScale > 2.*px) col = mix(col, vec3(.95), .5); }
    col *= .985 + .03*hv;
  }
  // borders
  vec4 rg = reg(f), nrg = reg(nf);
  bool regB = (rg.r!=nrg.r || rg.g!=nrg.g);
  bool disB = (rg.b!=nrg.b || rg.a!=nrg.a);
  float zoom = uScale / px;
  if(nown==255){ col = mix(col, col * .55, LINE(edge, 1.2*px)); }
  else {
    bool front = (ctl!=nctl) && war(ctl,nctl);
    if(front){ col = mix(col, vec3(.06,.03,.03), LINE(edge, 3.0*px)); col = mix(col, vec3(1.,.30,.22), LINE(edge, 1.9*px)); }
    else if(own!=nown){
      float bw = clamp(.9 + zoom * .35, 1., 2.2);
      col = mix(col, col * 1.22 + .03, (1. - smoothstep(bw*px, bw*px + 4.*px, edge)) * .45);
      col = mix(col, vec3(.05,.06,.08), LINE(edge, bw*px) * .92);
    }
    else if(ctl!=nctl){ col = mix(col, vec3(.08), LINE(edge, 1.*px) * .6); }
    else if(regB && zoom > .35){ col = mix(col, col * .62, LINE(edge, .8*px) * clamp((zoom-.35)*1.2,0.,.7)); }
    else if(disB && zoom > 1.1){ col = mix(col, col * .75, LINE(edge, .6*px) * clamp((zoom-1.1)*.5,0.,.5)); }
    else if(zoom > 2.4){ col = mix(col, col * .88, LINE(edge, .6*px) * .6); }
  }
  // overlays: 1 selected, 2 path, 4 highlight, 8 changes hands (peace preview)
  if((ov & 4)!=0) col = mix(col, vec3(1.,.90,.45), .35);
  if((ov & 16)!=0){ float sz = fract((w.x + w.y * .35) * uScale / (6.*px)); col = mix(col, col * .45, .55 * smoothstep(.55, .62, sz)); }
  if((ov & 8)!=0){ float st = fract((w.x - w.y) * uScale / (8.*px)); col = mix(col * 1.12, vec3(1.), .42 * smoothstep(.38, .48, st) * (1. - smoothstep(.80, .90, st))); }
  if((ov & 2)!=0) col = mix(col, vec3(1.), .28);
  if((ov & 1)!=0) col = mix(col, vec3(1.,.86,.30), LINE(edge, 2.6*px));
  o = vec4(col * vig, 1.);
}`;

function initRender(canvas, ov) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error('This device does not support WebGL 2.');
  R.gl = gl; R.ov = ov; R.ctx = ov.getContext('2d');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  R.prog = p; gl.useProgram(p);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const mk = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  R.tex = mk(0); R.data = new Uint8Array(M.N * 4);
  R.texReg = mk(1);
  const rg = new Uint8Array(M.N * 4);
  for (let i = 0; i < M.N; i++) { const r = M.region[i], d = M.district[i]; rg[i * 4] = r & 255; rg[i * 4 + 1] = r >> 8; rg[i * 4 + 2] = d & 255; rg[i * 4 + 3] = d >> 8; }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, M.cols, M.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, rg);
  R.texPal = mk(2);
  const pal = new Uint8Array(256 * 4);
  M.colRGB.forEach((c, i) => { pal[i * 4] = c[0]; pal[i * 4 + 1] = c[1]; pal[i * 4 + 2] = c[2]; pal[i * 4 + 3] = 255; });
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);
  R.texWar = mk(3); R.texSup = mk(4); R.texX = mk(5); R.texCul = mk(6); R.texRel = mk(7);
  const cp = new Uint8Array(256 * 4); (M.culPal || []).forEach((c, i) => { cp[i * 4] = c[0]; cp[i * 4 + 1] = c[1]; cp[i * 4 + 2] = c[2]; cp[i * 4 + 3] = 255; });
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, R.texCul); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, cp);
  R.xData = new Uint8Array(M.N * 4);
  R.texCoast = mk(8);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, M.cols, M.rows, 0, gl.RED, gl.UNSIGNED_BYTE, coastField());
  const U = n => gl.getUniformLocation(p, n);
  R.u = { view: U('uView'), off: U('uOff'), scale: U('uScale'), dpr: U('uDpr'), grid: U('uGrid'), hex: U('uHex'), mode: U('uMode'), player: U('uPlayer'),
    data: U('uData'), reg: U('uReg'), pal: U('uPal'), war: U('uWar'), sup: U('uSup'), x: U('uX'), cul: U('uCul'), rel: U('uRel'), coast: U('uCoast') };
  gl.uniform1i(R.u.data, 0); gl.uniform1i(R.u.reg, 1); gl.uniform1i(R.u.pal, 2); gl.uniform1i(R.u.war, 3); gl.uniform1i(R.u.sup, 4); gl.uniform1i(R.u.x, 5); gl.uniform1i(R.u.cul, 6); gl.uniform1i(R.u.rel, 7); gl.uniform1i(R.u.coast, 8);
  buildLabels();
  R.texInit = R.xInit = R.supInit = false; R.warKey = null;
  // phones may take the graphics memory away while the game is in the background: build it again when it comes back
  if (!R.lossHooked) {
    R.lossHooked = true;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { initRender(canvas, ov); refreshPalette(); R.lost = false; dirtyMap = true; if (typeof wake === 'function') wake(); });
  }
}
// steps from each water cell to the nearest land (1..15), for the shading of shallow water
function coastField() {
  const N = M.N, C = M.cols, Rr = M.rows, out = new Uint8Array(N).fill(15);
  let q = [];
  for (let i = 0; i < N; i++) if (M.ctype[i] !== 0) { out[i] = 0; q.push(i); }
  const D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  for (let step = 1; step < 15 && q.length; step++) {
    const nq = [];
    for (const i of q) {
      const r0 = (i / C) | 0, c0 = i % C, qa = c0 - ((r0 - (r0 & 1)) >> 1);
      for (const [dq, dr] of D) {
        const r1 = r0 + dr; if (r1 < 0 || r1 >= Rr) continue;
        const c1 = qa + dq + ((r1 - (r1 & 1)) >> 1); if (c1 < 0 || c1 >= C) continue;
        const j = r1 * C + c1; if (out[j] > step) { out[j] = step; nq.push(j); }
      }
    }
    q = nq;
  }
  return out;
}
function uploadData() {
  R._ll = R._seen = R._bx = null;   // borders or brigades may have moved: country labels, sight and brigade boxes are worked out anew
  const gl = R.gl, d = R.data;
  for (let i = 0; i < M.N; i++) {
    const o = i * 4;
    if (M.ctype[i] === 2) { d[o] = G.owner[i]; d[o + 1] = G.ctrl[i]; d[o + 2] = M.terrain[i]; }
    else { d[o] = 255; d[o + 1] = 255; d[o + 2] = M.ctype[i]; }
    d[o + 3] = 0;
  }
  for (const id of R.sel) { const u = G.units.find(x => x.id === id); if (u && !u.sail) d[u.h * 4 + 3] |= 1; }
  if (R.selHex >= 0) d[R.selHex * 4 + 3] |= 1;
  if (R.path) for (const h of R.path) d[h * 4 + 3] |= 2;
  if (R.preview) for (const [h, o] of R.preview) { d[h * 4] = o; d[h * 4 + 1] = o; }
  if (R.hi) for (const h of R.hi) d[h * 4 + 3] |= 4;
  if (R.chg) for (const h of R.chg) d[h * 4 + 3] |= 8;
  if (R.dmzv) for (const h of R.dmzv) d[h * 4 + 3] |= 16;
  // demilitarised zones that involve us stay visible
  if (G.dip && G.dip.dmz && !R.preview) for (const z of G.dip.dmz) if (z.until > G.day && (z.c === G.player || z.by === G.player)) for (const h of z.hexes) d[h * 4 + 3] |= 16;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tex);
  if (R.texInit) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, M.cols, M.rows, gl.RGBA, gl.UNSIGNED_BYTE, d);
  else { R.texInit = true; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, M.cols, M.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  const w = new Uint8Array(128 * 128);
  const wk = G.wars.map(x => x.a + ':' + x.b).join();
  if (wk !== R.warKey) {
    R.warKey = wk;
    for (const x of G.wars) { if (x.a < 128 && x.b < 128) { w[x.b * 128 + x.a] = 255; w[x.a * 128 + x.b] = 255; } }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, R.texWar);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, w);
  }
  if (View.mode >= 3 || !R.xInit) {
    R.xInit = true; const x = R.xData;
    for (let i = 0; i < M.N; i++) {
      const o = i * 4;
      if (M.ctype[i] !== 2) { x[o] = x[o + 1] = x[o + 2] = x[o + 3] = 0; continue; }
      x[o] = M.cul1 ? M.cul1[i] : 0; x[o + 1] = M.csh ? Math.round(M.csh[i] * 2.55) : 0; x[o + 2] = G.unrest ? Math.round(G.unrest[i] * 2.55) : 0;
      let rs = 0;
      if (M.res) { let best = 0; for (let k = 0; k < M.resNames.length; k++) { const v = M.res[i * M.resNames.length + k]; if (v > best) { best = v; rs = k + 1; } } }
      if (!rs && M.food && M.food[i] > 0.004) rs = 8;
      if (!rs && M.tour && M.tour[i] > 0.6) rs = 9;
      x[o + 3] = rs;
    }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, R.texX);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, M.cols, M.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, x);
    const rp = new Uint8Array(256 * 4);
    for (let c = 0; c < M.countries.length; c++) {
      const v = (G.dip ? Pol.rel(G.player, c) : 0) / 100;
      if (View.mode === 7) { const sp = G.dip && G.dip.spy[G.player]; const n = sp ? Math.min(100, sp.net[c] || 0) / 100 : 0; const a = sp && sp.as && sp.as[c] > 0;
        const col = n <= 0 && !a ? [70, 72, 78] : [Math.round(95 + 80 * n), Math.round(85 + 20 * n), Math.round(110 + 120 * n)];
        rp[c * 4] = col[0]; rp[c * 4 + 1] = col[1]; rp[c * 4 + 2] = col[2]; rp[c * 4 + 3] = 255; continue; }
      const col = atWar(G.player, c) ? [150, 25, 25] : v >= 0 ? [Math.round(235 - 140 * v), Math.round(235 - 40 * v), Math.round(225 - 120 * v)] : [Math.round(240 + 0 * v), Math.round(225 + 120 * v), Math.round(215 + 130 * v)];
      rp[c * 4] = col[0]; rp[c * 4 + 1] = col[1]; rp[c * 4 + 2] = col[2]; rp[c * 4 + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, R.texRel);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rp);
  }
  if (View.mode === 2) {
    const s = supplyCache.get(G.player) || computeSupply(G.player);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, R.texSup);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, M.cols, M.rows, 0, gl.RED, gl.UNSIGNED_BYTE, s);
  } else if (!R.supInit) {
    R.supInit = true; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, R.texSup);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  }
}
function resize() {
  const c = document.getElementById('map'), ov = document.getElementById('ov');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth, h = c.clientHeight;
  const oldS = View.s / (View.dpr || 1);
  View.dpr = dpr; View.w = Math.round(w * dpr); View.h = Math.round(h * dpr);
  c.width = View.w; c.height = View.h; ov.width = View.w; ov.height = View.h;
  View.s = oldS * dpr;
  View.minS = Math.max(0.05, Math.min(View.w / (M.cols * M.HEX), View.h / (M.rows * M.DY)) * 0.9);
  View.maxS = 9 * dpr;
  R.dirty = true; R.ovDirty = true;
}
function draw() {
  const gl = R.gl;
  if (R.lost) { dirtyMap = R.dirty = R.ovDirty = false; return; }
  if (dirtyMap) { uploadData(); dirtyMap = false; R.dirty = true; }
  if (R.dirty) {
    gl.viewport(0, 0, View.w, View.h);
    gl.useProgram(R.prog);
    gl.uniform2f(R.u.view, View.w, View.h); gl.uniform2f(R.u.off, View.x, View.y); gl.uniform1f(R.u.scale, View.s); gl.uniform1f(R.u.dpr, View.dpr);
    gl.uniform2i(R.u.grid, M.cols, M.rows); gl.uniform1f(R.u.hex, M.HEX); gl.uniform1i(R.u.mode, View.mode); gl.uniform1i(R.u.player, G.player);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    R.dirty = false; R.ovDirty = true;
  }
  if (R.ovDirty) { drawOverlay(); R.ovDirty = false; }
}
function w2s(x, y) { return [(x - View.x) * View.s, (y - View.y) * View.s]; }
function s2w(px, py) { return [px / View.s + View.x, py / View.s + View.y]; }
function zoomAt(px, py, f) {
  const [wx, wy] = s2w(px, py);
  View.s = Math.max(View.minS, Math.min(View.maxS, View.s * f));
  View.x = wx - px / View.s; View.y = wy - py / View.s; clampView(); R.dirty = true; if (typeof wake === 'function') wake();
}
function clampView() {
  const W = M.cols * M.HEX, H = M.rows * M.DY;
  const vw = View.w / View.s, vh = View.h / View.s;
  View.x = Math.max(-vw * 0.5, Math.min(W - vw * 0.5, View.x));
  View.y = Math.max(-vh * 0.5, Math.min(H - vh * 0.5, View.y));
}
function centerOn(h, s) {
  if (s) View.s = Math.max(View.minS, Math.min(View.maxS, s));
  View.x = hx(h) - View.w / 2 / View.s; View.y = hy(h) - View.h / 2 / View.s; clampView(); R.dirty = true; if (typeof wake === 'function') wake();
}

/* ---------------------------------------------------------------- labels */
function buildLabels() {
  const acc = M.countries.map(() => ({ x: 0, y: 0, n: 0 }));
  for (const i of M.playable) { const a = acc[M.country[i]]; a.x += hx(i); a.y += hy(i); a.n++; }
  R.labels = acc.map((a, ci) => ({ ci, x: a.x / (a.n || 1), y: a.y / (a.n || 1), n: a.n }));
  // Russia's label sits west of the Urals, nudge toward Moscow side
  const ru = cidx('RUS'); if (ru >= 0) { const L = R.labels[ru]; L.y -= 80; }
}
function liveLabels() {
  if (R._ll && R._llDay === G.day && R._llG === G && !FX.flips.length) return R._ll.slice();
  // country label at the centre of land it controls
  const acc = M.countries.map(() => ({ x: 0, y: 0, n: 0 }));
  for (const i of M.playable) { const a = acc[G.ctrl[i]]; if (!a) continue; a.x += hx(i); a.y += hy(i); a.n++; }
  R._llDay = G.day; R._llG = G; R._ll = acc.map((a, ci) => ({ ci, x: a.x / (a.n || 1), y: a.y / (a.n || 1), n: a.n }));
  return R._ll.slice();
}

// The name of a country moves up or down when it would lie on the brigades of its capital. px it moves
function nameShift(c, x, y, tw, fs) {
  const d = View.dpr, px = M.HEX * View.s, cap = M.countries[c].cap, m = 3 * d; if (px < 7 * d || !(cap >= 0)) return 0;
  const [cx, cy] = w2s(hx(cap), hy(cap)); if (Math.abs(x - cx) > tw / 2 + 2 * px + 40 * d || Math.abs(y - cy) > fs / 2 + 2 * px + 40 * d) return 0;
  let r = [cx, cy, px * 0.5, px * 0.45], l = [];
  if (px < 44 * d) { l = unitBoxes().map(b => [(b.x - View.x * View.s / d) * d, (b.y - View.y * View.s / d) * d, BOX.w(b.list.length) * d / 2, BOX.H * d / 2, b]); r = l.find(b => b[4].hexes.includes(cap)); if (!r) return 0; }
  else if (!seenUnits(cap).length) return 0;
  const on = (b, s) => Math.abs(x - b[0]) < tw / 2 + b[2] + m && Math.abs(y + s - b[1]) < fs / 2 + b[3] + m; if (!on(r, 0)) return 0;
  const e = fs / 2 + r[3] + m, way = [r[1] - e - y, r[1] + e - y], n = s => l.filter(b => on(b, s)).length;   // above and below the number: where fewer other brigades are, else the shorter way
  return way.sort((a, b) => n(a) - n(b) || Math.abs(a) - Math.abs(b))[0];
}
// a hex of a at its border with b, near the middle of it, a town when there is one. -1: they are no neighbours
function borderHex(a, b) {
  const l = facing(a, [b]); if (!l.length) return -1; const x = l.reduce((s, h) => s + hx(h), 0) / l.length, y = l.reduce((s, h) => s + hy(h), 0) / l.length, d = h => Math.hypot(hx(h) - x, hy(h) - y) - (M.placeAt.has(h) ? 3 * M.HEX : 0);
  return l.reduce((p, q) => (d(q) < d(p) ? q : p));
}

/* ---------------------------------------------------------------- overlay: units, battles, labels */
const SYM = { infantry: 'x', mech: 'xo', armour: 'o', artillery: 'dot', sf: 'sf' };
const HEADF = '"Barlow Condensed","Arial Narrow",system-ui,sans-serif';
const toneRGB = c => c.map(v => Math.round(Math.min(255, Math.pow(v / 255, 1.22) * 1.04 * 255)));
function rgbOf(ci, k = 1) { const t = toneRGB(M.colRGB[ci] || [128, 128, 128]); return `rgb(${t[0] * k | 0},${t[1] * k | 0},${t[2] * k | 0})`; }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function drawCounter(ctx, x, y, w, h, u, selected) {
  const dpr = View.dpr;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; rrect(ctx, x - w / 2 + 1.2 * dpr, y - h / 2 + 1.6 * dpr, w, h, 2 * dpr); ctx.fill();
  ctx.fillStyle = rgbOf(u.c, 0.9); rrect(ctx, x - w / 2, y - h / 2, w, h, 2 * dpr); ctx.fill();
  ctx.lineWidth = selected ? 2.2 * dpr : 1 * dpr; ctx.strokeStyle = selected ? '#ffd166' : 'rgba(6,8,12,.95)'; ctx.stroke();
  // NATO symbol in a white frame
  const ix = x - w * 0.3, iw = w * 0.6, iy = y - h * 0.36, ih = h * 0.46;
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1 * dpr; ctx.strokeRect(ix, iy, iw, ih);
  const s = SYM[u.t];
  if (s === 'x' || s === 'xo') { ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + iw, iy + ih); ctx.moveTo(ix + iw, iy); ctx.lineTo(ix, iy + ih); ctx.stroke(); }
  if (s === 'o' || s === 'xo') { ctx.beginPath(); ctx.ellipse(x, iy + ih / 2, iw * 0.34, ih * 0.32, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (s === 'dot') { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x, iy + ih / 2, ih * 0.22, 0, Math.PI * 2); ctx.fill(); }
  if (s === 'sf') { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = `700 ${Math.round(ih * 0.8)}px ${HEADF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SF', x, iy + ih / 2 + 0.5); }
  if (u.merc) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + w / 2 - 3 * dpr, y - h / 2 + 3 * dpr, 1.6 * dpr, 0, Math.PI * 2); ctx.fill(); }
  { const st = unitState(u); if (st !== 'hold' && st !== 'moving' && st !== 'sea' && st !== 'dug' && st !== 'taking') { const r = Math.max(3.4 * dpr, h * 0.26), cx = x - w / 2 + r * 0.55, cy = y - h / 2 + r * 0.55; ctx.fillStyle = USTATE[st][1]; ctx.strokeStyle = 'rgba(6,8,12,.95)'; ctx.lineWidth = 1 * dpr;
    if (st === 'retreat' || st === 'pullback') { ctx.beginPath(); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy); ctx.lineTo(cx + r, cy + r); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } } }
  if (u.c === G.player) dirMark(ctx, x, y, w / 2, h / 2, u);
  // bars: strength and organisation
  const by = y + h * 0.18, bw = w * 0.8, bh = Math.max(1.5, h * 0.11);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - bw / 2, by, bw, bh * 2 + 1);
  ctx.fillStyle = u.out ? '#ff6b57' : '#6fdc7a'; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, Math.min(1, u.men / fullMen(u))), bh);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(x - bw / 2, by + bh + 1, bw * Math.max(0, Math.min(1, u.org / TYPES[u.t].org)), bh);
}
/* ---------------------------------------------------------------- what we can see */
// Our land and the hexes next to it, cities and big towns, and two hexes around our brigades. With reconnaissance: everything
function seesHex(h) {
  const P = G.player; if (G.ec && G.ec[P] && G.ec[P].tech.includes('rec1')) return true;
  if (R._seenDay !== G.day || R._seenG !== G || !R._seen) { R._seen = new Map(); R._seenDay = G.day; R._seenG = G; R._seenBy = G.units.filter(u => u.c === P && !u.sail).map(u => u.h); }
  let v = R._seen.get(h); if (v !== undefined) return v;
  v = M.terrain[h] === 5 || (G.pop ? G.pop[h] : M.pop[h]) > 25000 || G.ctrl[h] === P;
  for (let k = 0; k < 6 && !v; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.ctrl[j] === P) v = true; }
  for (let i = 0; i < R._seenBy.length && !v; i++) if (hexDist(R._seenBy[i], h) <= 2.2) v = true;
  R._seen.set(h, v); return v;
}
// the hex and everything next to it
function seesAround(h) { if (!seesHex(h)) return false; for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !seesHex(j)) return false; } return true; }
function spiesIn(c) { return !!(G.intel && G.intel[c] > G.day); }
// the brigades in a hex that we know of
function seenUnits(h) { const us = uAt(h); return us.some(u => u.c !== G.player) && !seesHex(h) ? us.filter(u => u.c === G.player || spiesIn(u.c)) : us; }
// Between 7 and 44 px a stack is a box with its number. Boxes of one country that would touch become one box with the sum. It stands where
// most of them are. Worked out for the whole map, once for each day and zoom, so nothing changes while the map moves.
const BOX = { H: 14, F: 12.5, w: n => n > 99 ? 26 : n > 9 ? 21 : 19 };
function unitBoxes() {
  let sea = 0; for (const u of G.units) if (u.sail) sea++;
  const key = G.day + '|' + View.s + '|' + G.units.length + '|' + sea; if (R._bx && R._bxKey === key && R._bxG === G) return R._bx;
  const k = View.s / View.dpr, by = new Map();   // CSS px per km
  for (const h of unitIndex.keys()) {
    const us = seenUnits(h); if (!us.length) continue;
    const cs = [...new Set(us.map(u => u.c))];
    cs.forEach((c, i) => { const list = us.filter(u => u.c === c); let a = by.get(c); if (!a) by.set(c, a = []); a.push({ c, h, x: hx(h) * k + i * 20, y: hy(h) * k, hexes: [h], list }); });
  }
  const out = [];
  for (let l of by.values()) {
    l.sort((a, b) => b.list.length - a.list.length || a.h - b.h);
    for (let more = true; more;) {   // a sum makes a box wider, so look again
      more = false; const keep = [];
      for (const b of l) {
        const o = keep.find(o => Math.abs(o.y - b.y) < BOX.H + 1 && Math.abs(o.x - b.x) < (BOX.w(o.list.length) + BOX.w(b.list.length)) / 2 + 1);
        if (o) { o.hexes = o.hexes.concat(b.hexes); o.list = o.list.concat(b.list); more = true; } else keep.push(b);
      }
      l = keep;
    }
    out.push(...l);
  }
  R._bxKey = key; R._bxG = G; return R._bx = out;
}
const BATTLEFIRST = ['defend', 'attack', 'cutoff', 'retreat', 'pullback', 'advance'];
function drawBox(ctx, b) {
  const dpr = View.dpr, n = b.list.length, w = BOX.w(n) * dpr, h = BOX.H * dpr, x = (b.x - View.x * View.s / dpr) * dpr, y = (b.y - View.y * View.s / dpr) * dpr, sel = R.sel.size && b.list.some(u => R.sel.has(u.id));
  if (x < -w || y < -h || x > View.w + w || y > View.h + h) return;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; rrect(ctx, x - w / 2 + dpr, y - h / 2 + 1.5 * dpr, w, h, 3 * dpr); ctx.fill();
  ctx.fillStyle = rgbOf(b.c, 0.5); rrect(ctx, x - w / 2, y - h / 2, w, h, 3 * dpr); ctx.fill();
  ctx.strokeStyle = sel ? '#ffd166' : 'rgba(255,255,255,.8)'; ctx.lineWidth = (sel ? 2.2 : 1) * dpr; ctx.stroke();
  const sts = new Set(b.list.map(unitState)), top = BATTLEFIRST.find(o => sts.has(o));
  if (top) { ctx.fillStyle = USTATE[top][1]; ctx.beginPath(); ctx.arc(x - w / 2 + dpr, y - h / 2 + dpr, 3.2 * dpr, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(6,8,12,.95)'; ctx.lineWidth = dpr; ctx.stroke(); }
  if (b.c === G.player && b.hexes.length === 1) { const mv = b.list.find(u => unitRoute(u)); if (mv) dirMark(ctx, x, y, w / 2, h / 2, mv); }
  ctx.fillStyle = '#fff'; ctx.font = `700 ${BOX.F * dpr}px ${HEADF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + 0.7 * dpr);
  R.boxHits.push({ b, x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
}
// the mark of a battle. Next to number boxes it stands at the upper right corner, so that both can be read
function drawBattles(ctx, hexPx, boxed) {
  const dpr = View.dpr;
  for (const [t, b] of battles) {
    let [x, y] = w2s(hx(t), hy(t)); if (x < -40 || y < -40 || x > View.w + 40 || y > View.h + 40) continue;
    const r = boxed ? 6 * dpr : Math.max(6 * dpr, Math.min(14 * dpr, hexPx * 0.28)); if (boxed) x += 13 * dpr;
    const yy = y - (boxed ? 11 * dpr : hexPx > 26 * dpr ? hexPx * 0.36 : 0);
    ctx.fillStyle = 'rgba(14,10,10,.92)'; ctx.strokeStyle = '#ff5a45'; ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath(); ctx.arc(x, yy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); R.marks.push([x - r, yy - r, 2 * r, 2 * r]);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * dpr; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(x - r * 0.5, yy - r * 0.5); ctx.lineTo(x + r * 0.5, yy + r * 0.5); ctx.moveTo(x + r * 0.5, yy - r * 0.5); ctx.lineTo(x - r * 0.5, yy + r * 0.5); ctx.stroke(); ctx.lineCap = 'butt';
    // progress: share of defenders' organisation left
    if (!seesHex(t)) continue;
    const ids = new Set(b.def), defs = uAt(t).filter(u => ids.has(u.id));
    let left = 0, max = 0; for (const u of defs) { left += Math.max(0, u.org); max += TYPES[u.t].org; }
    const p = max ? 1 - left / max : 1;
    ctx.strokeStyle = b.ac === G.player ? '#6fdc7a' : (b.dc === G.player ? '#ff5a45' : '#aab2bb');
    ctx.lineWidth = 2.5 * dpr; ctx.beginPath(); ctx.arc(x, yy, r + 3 * dpr, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
  }
}
function drawOverlay() {
  const ctx = R.ctx, dpr = View.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, View.w, View.h);
  R.labelHits = []; R.boxHits = []; R.marks = [];
  const hexPx = M.HEX * View.s;
  const vis = (x, y, m) => x > -m && y > -m && x < View.w + m && y < View.h + m;
  // offensive arrows of player's armies
  for (const a of G.armies) {
    if (a.mode !== 'offensive') continue;
    const us = G.units.filter(u => u.army === a.id && !u.sail); if (!us.length) continue;
    let sx = 0, sy = 0; for (const u of us) { sx += hx(u.h); sy += hy(u.h); } sx /= us.length; sy /= us.length;
    drawArrow(ctx, w2s(sx, sy), w2s(hx(a.target), hy(a.target)), 'rgba(200,40,30,.85)');
  }
  if (R.box) { const b = R.box; ctx.save(); ctx.fillStyle = 'rgba(216,177,90,.12)'; ctx.strokeStyle = 'rgba(216,177,90,.95)'; ctx.lineWidth = 2 * View.dpr; ctx.setLineDash([7 * View.dpr, 5 * View.dpr]); const x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), hh = Math.abs(b.y1 - b.y0); ctx.fillRect(x, y, w, hh); ctx.strokeRect(x, y, w, hh); ctx.restore(); }
  if (R.fline && R.fline.length > 1) { ctx.save(); ctx.strokeStyle = 'rgba(216,177,90,.95)'; ctx.lineWidth = 4 * View.dpr; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); R.fline.forEach(([x, y], i) => { const [sx, sy] = w2s(x, y); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.stroke(); ctx.restore(); }
  if (G.armies) for (const a of G.armies) if (a.fl && a.mode === 'front' && a.zone) { ctx.save(); ctx.strokeStyle = 'rgba(216,177,90,.55)'; ctx.setLineDash([6 * View.dpr, 5 * View.dpr]); ctx.lineWidth = 2.5 * View.dpr; ctx.beginPath(); a.fl.forEach(([x, y], i) => { const [sx, sy] = w2s(x, y); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.stroke(); ctx.restore(); }
  drawRoutes(ctx);
  if (R.arrow) drawArrow(ctx, w2s(R.arrow.x0, R.arrow.y0), w2s(R.arrow.x1, R.arrow.y1), 'rgba(200,40,30,.9)');
  const boxed = hexPx >= 7 * dpr && hexPx < 44 * dpr; if (!boxed) drawBattles(ctx, hexPx, false);
  // units
  const shown = new Set();
  if (hexPx >= 7 * dpr) {
    rebuildIndex();
    rebuildIndex();
    if (boxed) { for (const b of unitBoxes()) drawBox(ctx, b); drawBattles(ctx, hexPx, true); }
    else for (const h of unitIndex.keys()) {   // hexes with a counter: city names keep clear of them
      const [x0, y0] = w2s(hx(h), hy(h)); if (!vis(x0, y0, hexPx)) continue;
      const us = seenUnits(h); if (!us.length) continue;
      const by = new Map(); for (const u of us) { let a = by.get(u.c); if (!a) by.set(u.c, a = []); a.push(u); }
      let gi = 0; shown.add(h);
      for (const list of by.values()) {
        const w = Math.min(hexPx * 0.3, 30 * dpr), hh = w * 0.66, n = list.length;
        list.forEach((u, k) => {
          // moving units drift toward the next hex
          let x = x0, y = y0;
          if (u.path && u.path.length && u.prog > 0) { const [nx, ny] = w2s(hx(u.path[0]), hy(u.path[0])); x += (nx - x0) * u.prog * 0.6; y += (ny - y0) * u.prog * 0.6; }
          const per = 3, ox = (k % per - (Math.min(n, per) - 1) / 2) * (w * 1.06), oy = (Math.floor(k / per) - (Math.ceil(n / per) - 1) / 2) * (hh * 1.1) + gi * hh * 1.2;
          drawCounter(ctx, x + ox, y + oy, w, hh, u, R.sel.has(u.id));
        });
        gi++;
      }
    }
  }
  // labels
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const boxes = [];
  const free = (x, y, w, h) => { for (const b of boxes) if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; boxes.push([x, y, w, h]); return true; };
  const L = liveLabels().sort((a, b) => b.n - a.n);
  for (const l of L) {
    if (l.n < 1) continue;
    const sizeKm = Math.sqrt(l.n) * M.HEX * 0.32;
    let fs = Math.min(30 * dpr, sizeKm * View.s * 0.55);
    if (fs < 8 * dpr) { if (l.n < 40 || fs < 6.5 * dpr) continue; fs = 8 * dpr; }
    if (hexPx > 40 * dpr) fs = Math.min(fs, 15 * dpr);
    let [x, y] = w2s(l.x, l.y); if (!vis(x, y, 200)) continue;
    ctx.font = `700 ${Math.round(fs)}px ${HEADF}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(fs * 0.12)}px`;
    ctx.lineWidth = Math.max(2.5 * dpr, fs * 0.16); ctx.strokeStyle = 'rgba(4,8,12,.55)'; ctx.fillStyle = l.ci === G.player ? 'rgba(255,224,150,.96)' : 'rgba(255,255,255,.9)';
    const t = M.countries[l.ci].n.toUpperCase();
    const tw = ctx.measureText(t).width;
    y += nameShift(l.ci, x, y, tw, fs); if (!free(x - tw / 2, y - fs / 2, tw, fs)) continue;
    ctx.strokeText(t, x, y); ctx.fillText(t, x, y);
    const pad = 8 * dpr; R.labelHits.push([l.ci, x - tw / 2 - pad, y - fs / 2 - pad, x + tw / 2 + pad, y + fs / 2 + pad]);
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  boxes.push(...R.marks); for (const b of R.boxHits) boxes.push([b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0]);   // signs and place names keep clear of battles and boxes
  drawWarnings(ctx, boxes); Signs.draw(ctx, hexPx, boxes, shown); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (hexPx >= 11 * dpr) {
    const minPop = hexPx > 40 * dpr ? 40000 : hexPx > 22 * dpr ? 150000 : 600000;
    ctx.font = `600 ${Math.round(12 * dpr)}px Barlow, system-ui, -apple-system, sans-serif`;
    for (const p of M.places) {
      if (p.p < minPop || Signs.named.has(p.i)) continue;
      const [x, y] = w2s(hx(p.i), hy(p.i)); if (!vis(x, y, 60)) continue;
      const busy = shown.has(p.i) || R.boxHits.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1), yy = y + (hexPx >= 44 * dpr ? hexPx * 0.44 : busy ? BOX.H / 2 * dpr + 8 * dpr : 10 * dpr);
      const tw = ctx.measureText(p.n).width;
      if (!free(x - tw / 2, yy - 6 * dpr, tw, 12 * dpr)) continue;
      if (!busy && !Signs.on()) { ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(4,8,12,.8)'; ctx.lineWidth = 1.2 * dpr; ctx.beginPath(); ctx.arc(x, y, 2.2 * dpr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(4,8,12,.65)';
      ctx.strokeText(p.n, x, yy); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillText(p.n, x, yy);
    }
  }
  drawRouteLabels(ctx);
  if (Look.hex >= 0) {   // the place of the open card
    const [x, y] = w2s(hx(Look.hex), hy(Look.hex)); ctx.beginPath(); ctx.arc(x, y, Math.max(hexPx * 0.62, 14 * dpr), 0, 7); ctx.lineWidth = 5.5 * dpr; ctx.strokeStyle = 'rgba(8,12,18,.6)'; ctx.stroke(); ctx.lineWidth = 2.5 * dpr; ctx.strokeStyle = '#ffd166'; ctx.stroke();
  }
}
// A country that gathers brigades at our border: a small triangle at its name, or where its brigades stand when the name is not on the screen.
// A tap on it opens its page. Worked out once a day
function warnings() {
  if (R._wn && R._wnDay === G.day && R._wnG === G) return R._wn;
  const S = new Map(); for (const u of G.units) S.set(u.c * 1e6 + u.h, (S.get(u.c * 1e6 + u.h) || 0) + 1);
  R._wnDay = G.day; R._wnG = G;
  return R._wn = Mass.warnings().map(x => ({ x, h: facing(x.c, [G.player]).reduce((a, h) => ((S.get(x.c * 1e6 + h) || 0) > (S.get(x.c * 1e6 + a) || 0) ? h : a), facing(x.c, [G.player])[0]) })).filter(w => w.h != null);
}
function drawWarnings(ctx, boxes) {
  const dpr = View.dpr, r = 9 * dpr, on = (x, y) => x > 60 * dpr && y > 50 * dpr && x < View.w - 60 * dpr && y < View.h - 24 * dpr;
  for (const { x: wn, h } of warnings()) {
    const l = R.labelHits.find(b => b[0] === wn.c), red = warnRed(wn); let x, y;
    if (l) { x = l[1] - 4 * dpr; y = (l[2] + l[4]) / 2; }
    if (!l || !on(x, y)) {   // beside the brigades, on no number
      const [a, b] = w2s(hx(h), hy(h)), free = (p, q) => !boxes.some(z => p - r < z[0] + z[2] && p + r > z[0] && q - r < z[1] + z[3] && q + r > z[1]);
      [x, y] = [[0, -20], [-24, 0], [24, 0], [0, 20], [-24, -18], [24, -18], [-44, 0], [44, 0], [0, -40], [-44, -20], [-64, 0]].map(q => [a + q[0] * dpr, b + q[1] * dpr]).find(q => free(...q)) || [a, b - 20 * dpr]; if (!on(x, y)) continue;
    }
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.75); ctx.lineTo(x - r, y + r * 0.75); ctx.closePath(); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,11,15,.95)'; ctx.lineWidth = 4 * dpr; ctx.stroke(); ctx.fillStyle = red ? '#e5402f' : '#ff9a4a'; ctx.fill();
    ctx.fillStyle = red ? '#fff' : '#14181e'; ctx.font = `700 ${12 * dpr}px ${HEADF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + dpr);
    boxes.push([x - r, y - r, 2 * r, 2 * r]); R.labelHits.push([wn.c, x - 20 * dpr, y - 20 * dpr, x + 20 * dpr, y + 20 * dpr]);
  }
}
/* ---------------------------------------------------------------- where brigades are going */
// hexes still ahead of a brigade, next first
function unitRoute(u) {
  if (u.ord && u.ord.k === 'attack' && u.ord.h != null && u.ord.h !== u.h) return [u.ord.h, ...(u.ord.then || [])];
  if (u.path && u.path.length) return u.path;
  return null;
}
function routeDays(u, r) {
  const base = typeOf(u).spd * (u.out ? 0.5 : 1); let d = 0;
  r.forEach((h, i) => { d += TERRAIN[M.terrain[h]].cost / (base * (G.ctrl[h] === u.c || friendly(u.c, G.ctrl[h]) ? 1 : 0.7)) * (i === 0 ? Math.max(0.05, 1 - u.prog) : 1); });
  return Math.max(1, Math.ceil(d));
}
// a smooth line through hex centres with an arrowhead at the end
function routeLine(ctx, pts, col, wid, dash, head, cut) {
  const n = pts.length; if (n < 2) return;
  const E = pts[n - 1], B = n > 2 ? [(pts[n - 2][0] + E[0]) / 2, (pts[n - 2][1] + E[1]) / 2] : pts[0];
  let dx = E[0] - B[0], dy = E[1] - B[1], L = Math.hypot(dx, dy); if (L < 1) return;
  dx /= L; dy /= L;
  const tip = [E[0] - dx * cut, E[1] - dy * cut], hl = head, hw = head * 0.62, base = [tip[0] - dx * hl * 0.8, tip[1] - dy * hl * 0.8];
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n - 1; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } ctx.lineTo(base[0], base[1]); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash ? [wid * 1.6, wid * 1.5] : []);
  path(); ctx.strokeStyle = 'rgba(4,8,12,.72)'; ctx.lineWidth = wid + 2.4 * View.dpr; ctx.stroke();
  path(); ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] - dx * hl - dy * hw, tip[1] - dy * hl + dx * hw); ctx.lineTo(tip[0] - dx * hl * 0.72, tip[1] - dy * hl * 0.72); ctx.lineTo(tip[0] - dx * hl + dy * hw, tip[1] - dy * hl - dx * hw); ctx.closePath();
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(4,8,12,.8)'; ctx.lineWidth = 1.2 * View.dpr; ctx.fill(); ctx.stroke();
}
const ROUTECOL = { move: '#7fe08e', attack: '#ff5a45', sea: '#5aa9ff' };
function drawRoutes(ctx) {
  const dpr = View.dpr, P = G.player, hexPx = M.HEX * View.s;
  const C = h => w2s(hx(h), hy(h));
  const groups = new Map();
  for (const u of G.units) {
    if (u.c !== P) continue;
    const sel = R.sel.has(u.id);
    if (!sel && hexPx < 7 * dpr) continue;
    if (u.sail) {
      const k = 's' + u.h + ':' + u.sail.to; const g = groups.get(k);
      if (g) { g.n++; g.sel = g.sel || sel; g.days = Math.max(g.days, u.sail.d); continue; }
      groups.set(k, { kind: 'sea', u, n: 1, sel, from: u.h, to: u.sail.to, days: u.sail.d }); continue;
    }
    const r = unitRoute(u); if (!r) continue;
    const atk = !!(u.ord && u.ord.k === 'attack');
    const k = u.h + ':' + r[r.length - 1] + ':' + (atk ? r[0] : '');
    const g = groups.get(k);
    if (g) { g.n++; g.sel = g.sel || sel; if (!atk) g.days = Math.max(g.days, routeDays(u, r)); continue; }
    groups.set(k, { kind: atk ? 'attack' : 'move', u, r, n: 1, sel, days: atk ? 0 : routeDays(u, r) });
  }
  if (!groups.size) { R.rlabels = null; return; }
  const list = [...groups.values()].sort((a, b) => a.sel - b.sel);
  const cut = Math.min(hexPx * 0.22, 9 * dpr);
  const labels = new Map(); R.rlabels = labels;
  const addL = (h, n, days, kind) => { const k = h + kind; const l = labels.get(k); if (l) { l.n += n; l.days = Math.max(l.days, days); } else labels.set(k, { h, n, days, kind }); };
  ctx.save();
  for (const g of list) {
    const wid = (g.sel ? 3.6 : 2) * dpr, head = (g.sel ? 13 : 8.5) * dpr;
    ctx.globalAlpha = g.sel ? 0.97 : 0.5;
    if (g.kind === 'sea') {
      // along the way over the sea; every second hex is enough for a smooth line
      const way = Sea.route(g.from, g.to), path = way ? way.path.filter((h, i, l) => i % 2 === 0 || i === l.length - 1).map(C) : [C(g.from), C(g.to)];
      routeLine(ctx, path, ROUTECOL.sea, wid, true, head, cut);
      // the ship, part way across
      const f = g.u.sail.d0 ? Math.max(0, Math.min(1, 1 - g.u.sail.d / g.u.sail.d0)) : 0.5, at = f * (path.length - 1), q = Math.min(path.length - 2, Math.floor(at)), a = path[q], b = path[q + 1], sx = a[0] + (b[0] - a[0]) * (at - q), sy = a[1] + (b[1] - a[1]) * (at - q);
      ctx.globalAlpha = 1; ctx.fillStyle = rgbOf(P, 0.95); ctx.strokeStyle = g.sel ? '#ffd166' : 'rgba(4,8,12,.9)'; ctx.lineWidth = (g.sel ? 2 : 1.2) * dpr;
      const sr = Math.max(4.5 * dpr, Math.min(9 * dpr, hexPx * 0.25));
      ctx.beginPath(); ctx.moveTo(sx - sr, sy - sr * 0.25); ctx.lineTo(sx + sr, sy - sr * 0.25); ctx.lineTo(sx + sr * 0.6, sy + sr * 0.55); ctx.lineTo(sx - sr * 0.6, sy + sr * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (g.sel || hexPx >= 18 * dpr) addL(g.to, g.n, g.days, 'sea');
      continue;
    }
    const u = g.u, r = g.r;
    let s = C(u.h);
    if (u.prog > 0 && g.kind === 'move') { const nx = C(r[0]); s = [s[0] + (nx[0] - s[0]) * u.prog * 0.6, s[1] + (nx[1] - s[1]) * u.prog * 0.6]; }
    if (g.kind === 'attack') {
      routeLine(ctx, [s, C(r[0])], ROUTECOL.attack, wid * 1.1, false, head * 1.1, cut * 1.4);
      // the way on after winning
      if (r.length > 1 && g.sel) { ctx.globalAlpha = 0.75; routeLine(ctx, r.map(C), ROUTECOL.move, wid * 0.8, true, head * 0.85, cut); }
    } else routeLine(ctx, [s, ...r.map(C)], ROUTECOL.move, wid, false, head, cut);
    if (g.sel) {
      const e = C(r[r.length - 1]), rr = Math.max(5 * dpr, Math.min(16 * dpr, hexPx * 0.34));
      ctx.globalAlpha = 0.9; ctx.strokeStyle = g.kind === 'attack' && r.length === 1 ? ROUTECOL.attack : ROUTECOL.move; ctx.lineWidth = 1.6 * dpr; ctx.setLineDash([3 * dpr, 3 * dpr]);
      ctx.beginPath(); ctx.arc(e[0], e[1], rr, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      addL(r[r.length - 1], g.n, g.days, g.kind === 'attack' && r.length === 1 ? 'attack' : 'move');
    }
  }
  ctx.restore();
}
// arrival labels, drawn last so names don't cover them: how many brigades, and days to get there
function drawRouteLabels(ctx) {
  const labels = R.rlabels; if (!labels || !labels.size || labels.size > 8) return;
  const dpr = View.dpr, hexPx = M.HEX * View.s;
  ctx.save(); ctx.font = `700 ${Math.round(11 * dpr)}px ${HEADF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of labels.values()) {
    const e = w2s(hx(l.h), hy(l.h)), col = ROUTECOL[l.kind];
    const t = (l.n > 1 ? l.n + ' · ' : '') + (l.kind === 'attack' ? 'attack' : l.days + (l.days === 1 ? ' day' : ' days'));
    const tw = ctx.measureText(t).width, ph = 15 * dpr, px = e[0], py = e[1] - Math.max(14 * dpr, Math.min(26 * dpr, hexPx * 0.55));
    ctx.fillStyle = 'rgba(10,14,20,.9)'; rrect(ctx, px - tw / 2 - 5 * dpr, py - ph / 2, tw + 10 * dpr, ph, 4 * dpr); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.2 * dpr; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(t, px, py + 0.5);
  }
  ctx.restore();
}
// small arrow on a counter's edge, pointing at the next hex
function dirMark(ctx, x, y, rx, ry, u) {
  const r = u.sail ? null : unitRoute(u); if (!r) return;
  const [nx, ny] = w2s(hx(r[0]), hy(r[0])), [cx, cy] = w2s(hx(u.h), hy(u.h));
  let dx = nx - cx, dy = ny - cy; const L = Math.hypot(dx, dy); if (L < 1) return; dx /= L; dy /= L;
  const k = 1 / Math.max(Math.abs(dx) / rx, Math.abs(dy) / ry), ex = x + dx * k, ey = y + dy * k, s = Math.max(3.2 * View.dpr, Math.min(rx, ry) * 0.55);
  ctx.beginPath(); ctx.moveTo(ex + dx * s, ey + dy * s); ctx.lineTo(ex - dy * s * 0.75, ey + dx * s * 0.75); ctx.lineTo(ex + dy * s * 0.75, ey - dx * s * 0.75); ctx.closePath();
  ctx.fillStyle = u.ord && u.ord.k === 'attack' ? ROUTECOL.attack : ROUTECOL.move; ctx.strokeStyle = 'rgba(4,8,12,.9)'; ctx.lineWidth = 1 * View.dpr; ctx.fill(); ctx.stroke();
}
function drawArrow(ctx, a, b, col) {
  const dpr = View.dpr; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 8) return;
  const ux = dx / L, uy = dy / L, wid = 5 * dpr, head = 16 * dpr;
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1.5 * dpr;
  ctx.beginPath();
  ctx.moveTo(a[0] - uy * wid, a[1] + ux * wid);
  ctx.lineTo(b[0] - ux * head - uy * wid, b[1] - uy * head + ux * wid);
  ctx.lineTo(b[0] - ux * head - uy * wid * 2.4, b[1] - uy * head + ux * wid * 2.4);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0] - ux * head + uy * wid * 2.4, b[1] - uy * head - ux * wid * 2.4);
  ctx.lineTo(b[0] - ux * head + uy * wid, b[1] - uy * head - ux * wid);
  ctx.lineTo(a[0] + uy * wid, a[1] - ux * wid);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
