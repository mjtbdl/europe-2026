/* Europe 2026 — world data: economy, politics, cultures, resources (loaded with the map) */
'use strict';

const GROUPS = ['Armed forces', 'Industry and business', 'Workers and unions', 'Farmers and rural', 'Religious conservatives', 'Nationalists', 'Urban professionals', 'Cultural minorities'];
const FAM = { nat: 'national-conservative', cr: 'centre-right', lib: 'liberal', cl: 'centre-left', left: 'left', green: 'green', reg: 'regional' };
const IDEO = {   // what a government of this family changes
  nat:   { aggr: 15, claim: 1.5, trade: -0.03, ohal: 0.7, war: 15, groups: [10, 0, -3, 5, 10, 15, -10, -15] },
  cr:    { aggr: 0,  claim: 1.0, trade: 0,     ohal: 1.0, war: 5,  groups: [5, 10, -5, 5, 10, 0, 0, -5] },
  lib:   { aggr: -20, claim: 0.6, trade: 0.05, ohal: 2.0, war: -10, groups: [-5, 10, 0, -3, -10, -10, 10, 10] },
  cl:    { aggr: -15, claim: 0.8, trade: 0.02, ohal: 1.5, war: -5, groups: [-3, -5, 10, 0, -5, -5, 5, 10] },
  left:  { aggr: -10, claim: 0.8, trade: -0.02, ohal: 1.5, war: -5, groups: [-5, -15, 12, 3, -10, -5, 3, 10] },
  green: { aggr: -20, claim: 0.6, trade: 0.03, ohal: 2.0, war: -15, groups: [-10, -3, 3, -5, -10, -10, 10, 10] },
  reg:   { aggr: -5, claim: 0.8, trade: 0, ohal: 1.2, war: 0, groups: [0, 0, 0, 3, 0, -5, 0, 15] },
};
const ADJ = { nat: ['cr'], cr: ['nat', 'lib', 'reg'], lib: ['cr', 'cl', 'green'], cl: ['lib', 'left', 'green', 'reg'], left: ['cl', 'green'], green: ['cl', 'left', 'lib'], reg: ['cr', 'cl', 'lib'] };
const TERM = { TUR: 5, FRA: 5, GBR: 5, ITA: 5, IRL: 5, RUS: 6, BLR: 5, AZE: 7, CYP: 5, MLT: 5, LUX: 5, BEL: 5, AUT: 5, POL: 4 };

async function loadWorld() {
  const res = await fetch('world.json');
  if (!res.ok) throw new Error('world.json ' + res.status);
  const d = await res.json();
  const N = M.N, pl = M.playable;
  const full = (s, T, per = 1) => { const a = b64(s, T); const o = new T(N * per); for (let k = 0; k < pl.length; k++) for (let j = 0; j < per; j++) o[pl[k] * per + j] = a[k * per + j]; return o; };
  M.W = d;
  M.cul1 = full(d.cul1, Uint8Array); M.cul2 = full(d.cul2, Uint8Array); M.csh = full(d.csh, Uint8Array);
  M.res = full(d.res, Uint8Array, d.resNames.length); M.resNames = d.resNames; M.exeu = d.exeu || []; M.exnato = d.exnato || [];
  M.out = full(d.out, Float32Array); M.food = full(d.food, Float32Array); M.energy = full(d.energy, Float32Array); M.tour = full(d.tour, Float32Array);
  M.cultures = d.cultures;
  d.countries.forEach((w, i) => { Object.assign(M.countries[i], { w }); });
  // culture closeness
  const C = M.cultures, n = C.length; M.close = new Float32Array(n * n);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    let v = a === b ? 1 : C[a].f === C[b].f ? 0.6 : 0.1;
    if (a !== b && C[a].r === C[b].r) v = Math.min(1, v + 0.2);
    M.close[a * n + b] = v;
  }
  M.culPal = C.map((c, i) => {
    if (c.kin >= 0) return M.colRGB[c.kin];
    const h = (i * 137.5) % 360; return hslToRgb(h / 360, 0.45, 0.6);
  });
  return d;
}
function hslToRgb(h, s, l) {
  const f = n => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
function closeness(a, b) { if (a === 255 || b === 255) return 0.5; return M.close[a * M.cultures.length + b]; }
function natCul(c) { const w = M.countries[c] && M.countries[c].w; return w ? w.cul : 255; }
function culName(k) { return M.cultures[k] ? M.cultures[k].n : '—'; }
function NC() { return M.countries.length; }

/* -------- dynamic countries: rebels, breakaway states, civil-war sides */
// energy and food needs of a part of a country
function scaleMeta(m, share) { const f = share ?? 0.05, o = {}; for (const k in m) o[k] = typeof m[k] === 'number' ? m[k] * f : m[k]; return o; }
function addCountry(o) {
  const parent = M.countries[o.parent];
  const i = M.countries.length;
  if (i >= 120) return -1;
  o.idx = i;
  const w = JSON.parse(JSON.stringify(parent.w));
  w.cul = o.cul ?? w.cul; w.gov = o.gov || 'hyb';
  if (w.meta) w.meta = scaleMeta(w.meta, o.gdpShare);
  w.pol = { leader: [o.leaderTitle || 'Leader', o.leader || ('Leadership of ' + o.name), 0], next: 'none', parties: [{ n: o.party || o.name, f: o.fam || 'nat', s: 100, g: 1 }] };
  const c = { a3: o.a3 || ('X' + i), n: o.name, col: o.col || '#888888', cap: o.cap, pop: o.pop || 1e5, act: 0, res: 0, hexes: 0, w, dyn: true, parent: o.parent, kind: o.kind };
  M.countries.push(c); M.colRGB.push(hexRGB(c.col));
  M.tshare.push(Float32Array.from(M.tshare[o.parent]));
  if (G) {
    G.extraC = G.extraC || []; G.extraC.push(o);
    G.cs.push({ mp: 0, cas: 0, exh: 0, queue: [] });
    if (typeof Econ !== 'undefined') Econ.initCountry(i, o.gdpShare ?? 0.05);
    if (typeof Pol !== 'undefined') Pol.initCountry(i);
    if (typeof Soc !== 'undefined') Soc.initCountry(i);
  }
  if (typeof R !== 'undefined' && R.gl) refreshPalette();
  return i;
}
function restoreExtraCountries() {
  const list = (G.extraC || []).slice(); G.extraC = [];
  const saveCs = G.cs, saveEc = G.ec, savePol = G.pol, saveSo = G.so;
  for (const o of list) {
    const parent = M.countries[o.parent];
    const w = JSON.parse(JSON.stringify(parent.w)); w.cul = o.cul ?? w.cul; w.gov = o.gov || 'hyb';
    if (w.meta) w.meta = scaleMeta(w.meta, o.gdpShare);
    w.pol = { leader: [o.leaderTitle || 'Leader', o.leader || ('Leadership of ' + o.name), 0], next: 'none', parties: [{ n: o.party || o.name, f: o.fam || 'nat', s: 100, g: 1 }] };
    M.countries.push({ a3: o.a3 || ('X' + M.countries.length), n: o.name, col: o.col || '#888888', cap: o.cap, pop: o.pop || 1e5, act: 0, res: 0, hexes: 0, w, dyn: true, parent: o.parent, kind: o.kind });
    M.colRGB.push(hexRGB(o.col || '#888888')); M.tshare.push(Float32Array.from(M.tshare[o.parent]));
    G.extraC.push(o);
  }
  G.cs = saveCs; G.ec = saveEc; G.pol = savePol; G.so = saveSo;
}
function renameCountry(i, name, col) {
  M.countries[i].n = name; if (col) { M.countries[i].col = col; M.colRGB[i] = hexRGB(col); }
  const o = G.extraC && G.extraC.find(x => (x.idx === i)); if (o) { o.name = name; if (col) o.col = col; }
  if (typeof R !== 'undefined' && R.gl) refreshPalette();
}
function refreshPalette() {
  const gl = R.gl; const pal = new Uint8Array(256 * 4);
  M.colRGB.forEach((c, i) => { pal[i * 4] = c[0]; pal[i * 4 + 1] = c[1]; pal[i * 4 + 2] = c[2]; pal[i * 4 + 3] = 255; });
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.texPal);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);
  dirtyMap = true;
}
