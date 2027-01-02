/* Europe 2026: what the map shows. The land itself is in look.js, names, front and brigades in marks.js; this file says what there is to draw
   and draws orders, warnings and the marks of a selection */
'use strict';

const View = {
  x: 0, y: 0, s: 0.2,      // map units at the upper left of the screen, device px per unit
  dpr: 1, w: 0, h: 0, mode: 0,
  minS: 0.08, maxS: 5,
};
const R = {
  ready: false, ov: null, dirty: true, ovDirty: true, sel: new Set(), selHex: -1, path: null, arrow: null,
  labelHits: [], boxHits: [], glk: 1,
};
const hexOf = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), blend = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const INK = '#f3f1ec', DARK = '#17191c', SLATE = '#2b2d2f', WAR = '#c62f1f';

/* ---------------------------------------------------------------- colours */
// The colour of each country on the map. Quiet ones, neighbours never alike. Our country always has the warmest one
const OURCOL = '#a87564', SPARE = [];
fromData(d => SPARE.push(...[...new Set(Object.values(d.countries).map(c => c.mapColour))].map(hexOf)));
const labOf = c => { const [r, g, b] = c.map(v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; }), f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const apart = (a, b) => { const p = labOf(a), q = labOf(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
function baseBorders() {
  if (R._nb) return R._nb; const nb = R._nb = []; for (let i = 0; i < M.baseCount; i++) nb.push(new Set());
  for (const i of M.playable) for (let k = 0; k < 6; k++) { const j = M.nb[i * 6 + k]; if (j >= 0 && M.ctype[j] === 2 && M.country[j] !== M.country[i]) nb[M.country[i]].add(M.country[j]); }
  return nb;
}
function mapColours() {
  const nb = baseBorders(), P = G ? G.player : -1, col = M.countries.map((c, i) => hexOf(defOf(i).mapColour || '#8a8a86')), set = new Set();
  const pick = (c, around) => { let best = col[c], bd = -1; for (const s of SPARE) { const e = Math.min(60, ...around.map(k => apart(s, col[k]))); if (e > bd) { bd = e; best = s; } } col[c] = best; };
  if (P >= 0) { col[P] = hexOf(OURCOL); if (P < M.baseCount) for (const c of nb[P]) if (apart(col[c], col[P]) < 14) pick(c, [...nb[c]]); }
  if (P < 0) { const t = cidx(DATA.start.titleCountry); if (t >= 0) col[t] = hexOf(OURCOL); }   // on the start screen nobody leads yet
  // a country born in the game: unlike the one it comes from and that one's neighbours, and unlike its sisters
  for (let c = M.baseCount; c < M.countries.length; c++) { if (c === P) continue; let p = M.countries[c].parent, n = 0; while (p >= M.baseCount && n++ < 9) p = M.countries[p].parent; const kin = [...set]; pick(c, [p, ...(nb[p] || []), ...kin.slice(-4), P].filter(k => k >= 0 && k !== c && col[k])); set.add(c); }
  R.col = col; M.countries.forEach((c, i) => { c.tone = `rgb(${col[i]})`; });
}
function rgbOf(ci, k = 1) { const c = (R.col && R.col[ci]) || [130, 128, 122]; return `rgb(${c.map(v => v * k | 0)})`; }
function refreshPalette() { mapColours(); R.kind = null; dirtyMap = true; }

/* ---------------------------------------------------------------- the kinds of the map */
// Each kind has its colours and the words for them, for the key on the screen. In brown and blue, so that nobody has to tell red from green
const NOTOURS = '#a39f96', KIND = {
  1: { t: 'Terrain', key: () => ['#b8ae83', '#76896a', '#b0935f', '#83756b', '#6f9592', '#6d6a72'].map((c, i) => [c, TERRAIN[i].n]) },
  2: { t: 'Supply', key: () => [['#5f8296', 'Full'], ['#a3b1ad', 'Thin'], ['#cda364', 'Poor'], ['#9a4c30', 'None'], [NOTOURS, 'Not ours']] },
  3: { t: 'Culture', key: cultureKey },
  4: { t: 'Unrest', key: () => [['#b6b3a6', 'Calm'], ['#c9b07c', 'Protests, from 40'], ['#c08a4e', 'Strikes, from 60'], ['#a65b33', 'Riots, from 75'], ['#7d2a1f', 'Insurgency, from 90']] },
  5: { t: 'Relations', key: () => [['#e0d8c6', 'We'], ['#557b99', 'Friendly'], ['#aaa79e', 'Neutral'], ['#b98448', 'Hostile'], ['#8a2f22', 'At war with us']] },
  6: { t: 'Resources', key: () => [...RES, ['#a39f96', 'None of these']] },
  7: { t: 'Spies', key: () => [['#e0d8c6', 'We'], ['#a39f96', 'No spies'], ['#8b7f9a', 'A few'], ['#5b4a78', 'A strong net']] },
  8: { t: 'Research', title: () => (ResearchUI.map ? TECHI[ResearchUI.map].n : 'Research'), key: () => ResearchUI.key() },
};
// the strongest resource of a hex, then farmland, then tourism
const RES = [['#3f4045', 'Coal'], ['#9a5a45', 'Iron'], ['#c48c4a', 'Metals'], ['#2f5660', 'Oil'], ['#6f9bc4', 'Gas'], ['#d6bb4a', 'Nuclear'], ['#7d6496', 'Rare earths'], ['#a3ab78', 'Farmland'], ['#72a3a0', 'Tourism']];
const quiet = c => { const g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return c.map(v => Math.round((g + (v - g) * 0.62) * 0.72 + 38)); };
// the peoples that live on the part of the map one looks at, largest first
function cultureKey() { const n = new Map(), x1 = View.x + View.w / View.s, y1 = View.y + View.h / View.s; for (const i of M.playable) { const x = hx(i), y = hy(i); if (x < View.x || y < View.y || x > x1 || y > y1) continue; n.set(M.cul1[i], (n.get(M.cul1[i]) || 0) + 1); } return [...n].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k]) => [`rgb(${peopleColours()[k]})`, culName(k)]); }
function hexKind(m) {
  const d = R.tintData || (R.tintData = new Uint8Array(M.N * 4)), put = (i, c) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }, key = m === 3 ? null : KIND[m].key().map(k => hexOf(k[0]));
  if (m === 1) for (const i of M.playable) put(i, key[M.terrain[i]] || key[0]);
  else if (m === 2) { const s = supplyCache.get(G.player) || computeSupply(G.player); for (const i of M.playable) put(i, G.ctrl[i] !== G.player ? key[4] : s[i] <= 16 ? key[0] : s[i] <= 30 ? key[1] : s[i] <= 40 ? key[2] : key[3]); }
  else if (m === 3) { const pale = hexOf('#b3ada0'), l = peopleColours(); for (const i of M.playable) put(i, blend(pale, l[M.cul1[i]] || pale, Math.max(0.35, Math.min(1, M.csh[i] / 87)))); }
  else if (m === 4) for (const i of M.playable) { const u = G.unrest ? G.unrest[i] : 0, at = [0, 40, 60, 75, 90]; let k = 0; while (k < 3 && u >= at[k + 1]) k++; put(i, blend(key[k], key[k + 1], Math.min(1, (u - at[k]) / (at[k + 1] - at[k])))); }
  else if (m === 6) { const n = M.resNames.length; for (const i of M.playable) { let rs = -1, best = 0; for (let k = 0; k < n; k++) { const v = M.res[i * n + k]; if (v > best) { best = v; rs = k; } } if (rs < 0 && M.food && M.food[i] > 0.004 * STEP ** 2) rs = 7; if (rs < 0 && M.tour && M.tour[i] > 0.6 * STEP ** 2) rs = 8; put(i, key[rs < 0 ? 9 : rs]); } }
  return d;
}
function countryKind(m) {
  const k = KIND[m].key().map(x => hexOf(x[0])), P = G.player, sp = G.dip && G.dip.spy[P];
  return M.countries.map((_, c) => {
    if (m === 8) return ResearchUI.colour(c, k); if (c === P) return k[0];
    if (m === 7) { const n = sp ? Math.min(100, sp.net[c] || 0) / 100 : 0, a = sp && sp.as && sp.as[c] > 0; return n <= 0 && !a ? k[1] : blend(k[2], k[3], n); }
    if (atWar(P, c)) return k[4]; const v = Math.max(-1, Math.min(1, Pol.rel(P, c) / 60)); return v >= 0 ? blend(k[2], k[1], v) : blend(k[2], k[3], -v);
  });
}
// the peoples in quiet colours; where two that live side by side come out alike, the smaller one gets another one, as near to its own as is still easy to tell
function peopleColours() {
  if (R.cul) return R.cul; const col = M.culPal.map(quiet), n = col.length, size = new Array(n).fill(0), nb = col.map(() => new Map()); if (!M.cul1) return col;
  for (const i of M.playable) { const a = M.cul1[i]; if (a >= n) continue; size[a]++; for (let k = 0; k < 6; k++) { const j = M.nb[i * 6 + k], b = j >= 0 && M.ctype[j] === 2 ? M.cul1[j] : a; if (b !== a && b < n) nb[a].set(b, (nb[a].get(b) || 0) + 1); } }
  const free = []; for (let h = 0; h < 360; h += 15) for (const [s, l] of [[0.14, 0.48], [0.2, 0.58], [0.12, 0.66]]) free.push(hslToRgb(h / 360, s, l));
  const done = new Set(); for (const a of [...size.keys()].filter(a => size[a]).sort((a, b) => size[b] - size[a])) { const l = [...nb[a]].filter(([b, m]) => m > 3 && done.has(b)).map(([b]) => col[b]), far = c => Math.min(40, ...l.map(q => apart(c, q))); if (l.length && far(col[a]) < 18) { const was = col[a], mark = c => Math.min(20, far(c)) * 3 - apart(c, was); col[a] = free.reduce((x, y) => (mark(y) > mark(x) ? y : x), was); } done.add(a); }
  return R.cul = col;
}
function drawKey() {
  const e = document.getElementById('mkey'), k = KIND[View.mode]; e.classList.toggle('on', !!k); if (!k) { R._key = ''; return; }
  const h = `<h4>${k.title ? k.title() : k.t}</h4>` + k.key().map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join(''); if (h !== R._key) { R._key = h; e.innerHTML = h; }
}

/* ---------------------------------------------------------------- friends and enemies */
// While the page of a country is open, or the card of a place in it, its allies, the partners in its union and its enemies light up on the map
const FRIENDS = [['allies', 'Allies', '#5d84a4'], ['union', 'Same union', '#94b3c3'], ['foes', 'At war with', '#a54a34']];
const Friends = {
  c: -1, to: 0, t: 0, key: '',
  of(c) {
    const foes = enemiesOf(c), allies = new Set(), union = new Set(); for (const [a, b] of G.dip.allies) if (a === c) allies.add(b); else if (b === c) allies.add(a);
    for (const B of G.dip.blocs) if (B.members.includes(c)) for (const m of B.members) (B.kind === 'defence' ? allies : union).add(m);
    for (const s of [allies, union]) { s.delete(c); for (const f of foes) s.delete(f); } for (const a of allies) union.delete(a); return { allies: [...allies], union: [...union], foes: [...new Set(foes)] };
  },
  // the country that is looked at now, or -1
  now() {
    if (!G || Start.on || R.preview || PeaceUI.view) return -1; if ($('modal').classList.contains('show') && !Aside.on()) return $('mbox').querySelector('.ctabs,.spc') ? UI.cdC : UI.cardOpen && Look.hex >= 0 && G.owner[Look.hex] !== G.player ? G.owner[Look.hex] : -1;
    const h = R.selHex; return h >= 0 && !R.sel.size && View.mode === 0 && View.s / View.dpr < 1.1 && $('card').classList.contains('show') && !battles.has(h) && G.owner[h] !== G.player ? G.owner[h] : -1;
  },
  step() {
    const c = this.now(), t = performance.now(), dt = Math.min(50, t - this.t); this.t = t; this.to = c >= 0 ? 1 : 0;
    if (c >= 0) { const x = this.of(c), r = new Array(M.countries.length).fill(0); for (const k of x.union) r[k] = 3; for (const k of x.allies) r[k] = 2; for (const k of x.foes) r[k] = 4; r[c] = 1; const key = r.join(''); if (key !== this.key) { this.key = key; Look2.palette(landColours(), r); R.dirty = true; } }
    if (this.c !== c) { this.c = c; R.ovDirty = R.jump = true; }
    if (Look2.ties !== this.to) { Look2.ties = Math.max(0, Math.min(1, Look2.ties + (this.to ? dt : -dt) / 250)); R.dirty = true; wake(); }
  },
  off() { this.c = -1; this.key = ''; Look2.ties = 0; },
  // the same in words, which is also the key to the colours
  html(c) {
    const x = this.of(c), l = FRIENDS.filter(([k]) => x[k].length).map(([k, t, col]) => { const n = x[k].map(cname).sort((a, b) => a.localeCompare(b)); return `<div><i style="background:${col}"></i><span><b>${t}</b> ${esc(n.length > 8 ? n.slice(0, 7).join(', ') + ` and ${n.length - 7} more` : n.join(', '))}</span></div>`; });
    return `<div class="ties">${l.join('') || '<div><span>No allies and no wars</span></div>'}</div>`;
  },
};
const landColours = () => (View.mode === 5 || View.mode === 7 || View.mode === 8 ? countryKind(View.mode) : R.col);

/* ---------------------------------------------------------------- start, size, state */
function initRender(canvas, ov) {
  R.ov = ov; R.canvas = canvas; R.ready = false;
  const go = () => Look2.start(canvas, ov, M).then(() => { R.ready = true; R.lost = false; R.kind = null; resize(); dirtyMap = true; document.getElementById('root').classList.remove('drawing'); if (typeof wake === 'function') wake(); }).catch(e => { console.error(e); const why = /WebGL/.test(e.message) ? 'This device cannot draw the map: it does not support WebGL 2.' : 'The pictures of the map could not be loaded. Check the connection and reload.'; if (G) return UI.notify(why, 'bad'); const r = document.getElementById('root'); r.dataset.fail = why; r.classList.add('drawing'); });
  document.getElementById('root').classList.add('drawing'); mapColours(); go();
  // phones may take the graphics memory away while the game is in the background: build it again when it comes back
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
  canvas.addEventListener('webglcontextrestored', go);
}
function resize() {
  const c = R.canvas, dpr = Math.min(3, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, old = View.s / (View.dpr || 1), mx = View.x + View.w / 2 / View.s, my = View.y + View.h / 2 / View.s, had = View.w > 0;
  View.dpr = dpr; View.w = Math.round(w * dpr); View.h = Math.round(h * dpr); View.s = old * dpr;
  View.minS = Math.max((Start.on ? Start.free() : w) / (M.cols * M.HEX), h / (M.rows * M.DY)) * dpr; View.s = Math.max(View.s, View.minS); View.maxS = 5 * dpr;
  if (had) { View.x = mx - View.w / 2 / View.s; View.y = my - View.h / 2 / View.s; }
  Look2.size(w, h, dpr, R.glk); clampView(); R.dirty = R.ovDirty = R.jump = true;
}
// what the map shows now. A look at a peace offer: the land that would change hands is striped in the colour of its next holder
function syncMap() {
  if (Start.on) { Start.sync(); R.groups = R.farGroups = []; return; }
  R._seen = null; const owner = G.owner.slice(), ctrl = R.preview ? G.owner.slice() : G.ctrl.slice(); if (R.preview) for (const [h, o] of R.preview) ctrl[h] = o;
  // the land of an open demand or deal: stripes as in a war. Two countries at war have no front line meanwhile, because it would go round that land
  const gone = new Set(); let tk = G.tk; if (!R.preview && (R.want || R.lit)) { tk = { ...G.tk }; for (const [l, t] of [[R.lit, G.day], [R.want, null]]) if (l) for (const [h, o] of l) { ctrl[h] = o; tk[h] = t; gone.add(owner[h] * 256 + o); } }
  const m = View.mode, kind = m + '|' + (m >= 2 ? G.day : 0) + '|' + G.player + '|' + M.countries.length + '|' + (m === 2 || m === 5 ? R.kindN || 0 : 0) + (m === 8 ? ResearchUI.map || '' : '');
  if (kind !== R.kind) { R.kind = kind; const byHex = m === 1 || m === 2 || m === 3 || m === 4 || m === 6; Look2.palette(landColours()); Look2.setTint(byHex ? hexKind(m) : null); drawKey(); }
  if (R.want && !R.preview) { const s = new Uint8Array(M.cols * M.rows * 4); for (const h of R.want.keys()) s[h * 4 + 3] = 255; Look2.setStake(s); } else Look2.setStake(null);
  Look2.setState({ owner, ctrl, wars: R.preview ? [] : G.wars.filter(w => !gone.has(w.a * 256 + w.b) && !gone.has(w.b * 256 + w.a)).map(w => ({ a: w.a, b: w.b, att: w.a })), player: G.player, day: G.day, tk: R.preview ? null : tk, move: landMoves() }); R.still = !!(R.preview || R.want || R.lit); R.was = G;
  R.groups = brigades();
}
// the picture of land that changes hands goes on, also while the clock runs. Not at the highest speed, and not for the stripes of a window
const landMoves = () => !R.preview && !R.want && !R.lit && !R.still && R.was === G && G.speed < 5 && !calm();
function draw() {
  if (!R.ready || R.lost) { dirtyMap = R.dirty = R.ovDirty = false; return; }
  if (dirtyMap) { syncMap(); dirtyMap = false; R.dirty = true; }
  const turns = Look2.flip(); if (turns) R.dirty = true; if (!R.dirty && !R.ovDirty) return;
  Look2.view({ x: View.x, y: View.y, s: View.s / View.dpr });
  // while a finger moves the map the names keep their place on the land. They find the best places anew when it rests
  const v = View.x + '|' + View.y + '|' + View.s, moving = v !== R.view && !R.jump; R.view = v; R.jump = false; if (R.dirty) Look2.drawLand();
  if (moving) { pace(); clearTimeout(R.restT); R.restT = setTimeout(() => { R.ovDirty = true; wake(); }, 130); } else Look2.free = plates();
  Marks2.scene = scene(); Marks2.draw(moving || (turns && Look2.k < 1)); hits(); R.dirty = R.ovDirty = false; if (!moving && View.mode === 3 && G) drawKey();
}
// a slow phone gets a coarser land, the names stay sharp
function pace() { const t = performance.now(), d = t - (R.pt || 0); R.pt = t; if (d > 200) { R.pn = R.ps = 0; return; } R.pn++; R.ps += d; if (R.pn < 24) return; if (R.ps / R.pn > 27 && R.glk > 0.5) { R.glk = R.glk > 0.67 ? 0.66 : 0.5; Look2.size(View.w / View.dpr, View.h / View.dpr, View.dpr, R.glk); } R.pn = R.ps = 0; }
// the plates and keys that stand on the map: names go around them
function plates() { const l = []; for (const e of document.querySelectorAll('#top,#war,#sver,#spanel,.k,#panel.open,#card.show,#deal.on,#modal.show #mbox,#mback.on,#pvbar.on,#guide.on,#key.on,#mkey.on')) if (e.offsetWidth) l.push([e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]); return l; }
function w2s(x, y) { return [(x - View.x) * View.s, (y - View.y) * View.s]; }
function s2w(px, py) { return [px / View.s + View.x, py / View.s + View.y]; }
function zoomAt(px, py, f) {
  const [wx, wy] = s2w(px, py);
  View.s = Math.max(View.minS, Math.min(View.maxS, View.s * f));
  View.x = wx - px / View.s; View.y = wy - py / View.s; clampView(); R.dirty = true; if (typeof wake === 'function') wake();
}
// the part of the screen beside an open panel, in device px
function freeWidth() { let w = View.w; for (const e of document.querySelectorAll('#panel.open:not(.wide),#card.show,#deal.on,#modal.show #mbox:not(.big)')) if (e.offsetWidth) w = Math.min(w, e.offsetLeft * View.dpr); return Math.max(View.w * 0.3, w); }
// the map ends a little inside the screen, so that the east can be seen beside a panel
function clampView() {
  if (Start.on) return Start.clamp();
  // the screen never looks past the edge of the map, but land in the far east can come out from under the panel
  const W = M.cols * M.HEX, H = M.rows * M.DY; View.x = Math.max(0, Math.min(W - freeWidth() / View.s, View.x)); View.y = Math.max(0, Math.min(H - View.h / View.s, View.y));
}
function centerOn(h, s) {
  if (s) View.s = Math.max(View.minS, Math.min(View.maxS, s));
  View.x = hx(h) - freeWidth() / 2 / View.s; View.y = hy(h) - View.h / 2 / View.s; clampView(); R.dirty = R.jump = true; if (typeof wake === 'function') wake();
}

// a hex of a at its border with b, near the middle of it, a town when there is one. -1: they are no neighbours
function borderHex(a, b) {
  const l = facing(a, [b]); if (!l.length) return -1; const x = l.reduce((s, h) => s + hx(h), 0) / l.length, y = l.reduce((s, h) => s + hy(h), 0) / l.length, d = h => Math.hypot(hx(h) - x, hy(h) - y) - (M.placeAt.has(h) ? 3 * M.HEX : 0);
  return l.reduce((p, q) => (d(q) < d(p) ? q : p));
}

/* ---------------------------------------------------------------- what we can see */
// Our land and the hexes next to it, cities and big towns, and 40 km around our brigades. With reconnaissance: everything
function seesHex(h) {
  const P = G.player; if (G.spec || (G.ec && G.ec[P] && techFx(P, 'fog') >= 0.5)) return true;
  if (R._seenDay !== G.day || R._seenG !== G || !R._seen) { R._seen = new Map(); R._seenDay = G.day; R._seenG = G; R._seenBy = G.units.filter(u => u.c === P && !u.sail).map(u => u.h); }
  let v = R._seen.get(h); if (v !== undefined) return v;
  v = M.terrain[h] === 5 || (G.pop ? G.pop[h] : M.pop[h]) > 25000 * STEP * STEP || G.ctrl[h] === P;
  for (let k = 0; k < 6 && !v; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.ctrl[j] === P) v = true; }
  for (let i = 0; i < R._seenBy.length && !v; i++) if (hexDist(R._seenBy[i], h) * STEP <= 2.2) v = true;
  R._seen.set(h, v); return v;
}
// the hex and everything next to it
function seesAround(h) { if (!seesHex(h)) return false; for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !seesHex(j)) return false; } return true; }
function spiesIn(c) { return !!(G.intel && G.intel[c] > G.day); }
// the brigades in a hex that we know of
function seenUnits(h) { const us = uAt(h); return us.some(u => u.c !== G.player) && !seesHex(h) ? us.filter(u => u.c === G.player || spiesIn(u.c)) : us; }
/* ---------------------------------------------------------------- brigades */
// One group for each country in a hex. From far only those that matter: ours, our enemies and the friends in our wars. From near all we know of
function brigades() {
  const P = G.player, av = ArmyUI.on(), kin = !av && ArmyUI.kin(), foes = new Set(enemiesOf(P)), side = new Set([P, ...foes]), out = []; for (const w of G.wars) { if (foes.has(w.a)) side.add(w.b); if (foes.has(w.b)) side.add(w.a); }
  for (const x of Mass.warnings()) side.add(x.c); if (G.spec) for (const w of G.wars) side.add(w.a).add(w.b);   // who only watches sees the brigades of every war from far
  rebuildIndex();
  for (const h of unitIndex.keys()) {
    const us = seenUnits(h); if (!us.length) continue; const by = new Map(); for (const u of us) { if (u.sail) continue; let l = by.get(u.c); if (!l) by.set(u.c, l = []); l.push(u); }
    // an army is shown: its brigades and the others in the same hex have a plate each, so that every number is right
    const sets = []; for (const [c, list] of by) { const a = c !== P ? [] : av ? list.filter(u => R.sel.has(u.id)) : kin ? list.filter(u => u.army === kin.id) : []; if (a.length && a.length < list.length) sets.push([c, a], [c, list.filter(u => !a.includes(u))]); else sets.push([c, list]); }
    for (const [c, list] of sets) { let men = 0, full = 0, bad = false, sel = false; for (const u of list) { men += u.men; full += fullMen(u); if (R.sel.has(u.id)) sel = true; if (c === P && !bad) { const st = unitState(u); bad = st === 'cutoff' || st === 'retreat'; } } out.push({ c, h, list, men, full, bad, sel, kin: !!kin && c === P && list[0].army === kin.id, far: side.has(c) }); }
  }
  R.farGroups = out.filter(g => g.far); R.side = side; return out;
}
function scene() {
  if (Start.on) return Start.scene();
  const z = View.s / View.dpr, at = new Map(), fights = []; if (z >= 0.35) for (const [h, b] of [...battles].sort((p, q) => Duel.ours(q[1]) - Duel.ours(p[1]))) { const p = fights.find(o => Math.hypot(hx(o.h) - hx(h), hy(o.h) - hy(h)) * z < 34); if (!p) fights.push({ h, me: Duel.share(b), beat: Duel.beat() }); }
  const L = Signs.list(); for (const [h, k] of L.caps) at.set(h, k);
  return { army: R.preview ? null : ArmyUI.on() || ArmyUI.kin(), groups: R.preview || (z < ZOOM.mid && !R.sel.size && !ArmyUI.on()) ? [] : z < 1 ? R.farGroups : R.groups, merge: z < 1 ? [58, 34] : null, minCells: z < ZOOM.mid ? 14 : 5, levels: !R.preview, noTowns: [], geo: View.mode < 2 && !R.preview && Friends.c < 0, noFlags: !!R.preview, fights: R.preview ? [] : fights, caps: at, under, mid, after,
    signs: (c, d, boxes) => { drawWarnings(c, boxes); Signs.draw(c, M.HEX * View.s, boxes); } };
}
// where a finger finds the brigades and the names of the countries
function hits() {
  const d = View.dpr; R.boxHits = (Marks2.stacks || []).map(s => ({ b: { c: s.c, h: s.h, hexes: s.hs, list: s.list }, x0: s.x - 19 * d, y0: s.y - 12 * d, x1: s.x + 19 * d, y1: s.y + 12 * d }));
  R.labelHits = [...(R.warnHits || []), ...[...Marks2.names].filter(([, b]) => b.box).map(([c, b]) => [c, b.box[0] - 6 * d, b.box[1] - 6 * d, b.box[2] + 6 * d, b.box[3] + 6 * d])];
}

/* ---------------------------------------------------------------- marks of a selection and of orders */
function hexPath(c, h, k = 1) { const [x, y] = w2s(hx(h), hy(h)), r = M.HEX / Math.sqrt(3) * View.s * k; for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); c[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); }
// one hex and no other shows its shape: the chosen one
function under(c, d) {
  const dmz = new Set(R.dmzv || []); if (G.dip && G.dip.dmz && !R.preview) for (const z of G.dip.dmz) if (z.until > G.day && (z.c === G.player || z.by === G.player)) for (const h of z.hexes) dmz.add(h);
  if (dmz.size) { c.save(); c.beginPath(); for (const h of dmz) hexPath(c, h, 1.01); c.clip(); c.strokeStyle = 'rgba(243,241,236,.5)'; c.lineWidth = 1.2 * d; c.beginPath(); for (let x = -View.h; x < View.w; x += 7 * d) { c.moveTo(x, 0); c.lineTo(x + View.h * 0.5, View.h); } c.stroke(); c.restore(); }
  if (R.hi) { c.beginPath(); for (const h of R.hi) hexPath(c, h, 1.01); c.fillStyle = 'rgba(251,250,246,.38)'; c.fill(); }
  heldFronts(c, d);
  if (R.selHex >= 0 && !R.sel.size) { c.beginPath(); hexPath(c, R.selHex, 0.97); c.lineJoin = 'round'; c.fillStyle = 'rgba(251,250,246,.16)'; c.fill(); c.strokeStyle = DARK; c.lineWidth = 3.6 * d; c.stroke(); c.strokeStyle = '#fbfaf6'; c.lineWidth = 2 * d; c.stroke(); }
}
// The part of the front that an army holds: a band along the front line itself, yellow for the army that is chosen, light for the parts of the others that you drew.
// Nothing for the others that hold a whole front, else everything would be marked
function heldPart(a, f) {
  if (f._h && f._h.a === a.id && f._h.z === a.zone && f._h.n === f.pts.length) return f._h.l; const Z = a.zone && new Set(a.zone), at = h => h >= 0 && (Z.has(h) || [0, 1, 2, 3, 4, 5].some(k => Z.has(M.nb[h * 6 + k]))), l = []; let p = null;
  for (const q of f.pts) { if (!Z || at(worldToHex(...q))) { if (!p) l.push(p = []); p.push(q); } else p = null; }
  Object.defineProperty(f, '_h', { value: { a: a.id, z: a.zone, n: f.pts.length, l }, configurable: true, writable: true }); return l;
}
function heldFronts(c, d) {
  if (R.preview || Start.on) return; const P = G.player, on = ArmyUI.on(), l = (G.armies || []).filter(a => a.mode === 'front' && a.pz == null && a.id !== UI.frontArmy && (a.zone || (on && on.id === a.id))).sort((a, b) => !!(on && on.id === a.id) - !!(on && on.id === b.id));
  for (const a of l) {
    const me = on && on.id === a.id; for (const f of Look2.front) {
      const e = f.a === P ? f.b : f.b === P ? f.a : -1; if (e < 0 || (a.enemy >= 0 && e !== a.enemy)) continue;
      for (const p of heldPart(a, f)) { if (p.length < 2) continue; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...w2s(...q))); c.lineJoin = 'round'; c.lineCap = 'round'; for (const [col, w] of me ? [[DARK, 21], [ARMYC, 18]] : [['rgba(243,241,236,.55)', 14]]) { c.strokeStyle = col; c.lineWidth = w * d; c.stroke(); } }
    }
  }
}
const ARMYC = '#ffcf33';   // the army that is chosen: its brigades (marks.js), its front and the line you draw for it
function line(c, pts, col, wid, dash) { for (const [q, w] of [[DARK, wid + 2.4], [col, wid]]) { c.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = w2s(x, y); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.setLineDash(dash ? [6 * View.dpr, 5 * View.dpr] : []); c.lineCap = dash ? 'butt' : 'round'; c.lineJoin = 'round'; c.strokeStyle = q; c.lineWidth = w * View.dpr; c.stroke(); } c.setLineDash([]); }
function mid(c, d) {
  LineUI.draw(c, d); drawRoutes(c);
  // the way an army goes in its offensive: already ordered, so dark. Red is only the one you draw now
  for (const a of G.armies || []) { if (a.mode !== 'offensive') continue; const us = G.units.filter(u => u.army === a.id && !u.sail); if (!us.length) continue; let x = 0, y = 0; for (const u of us) { x += hx(u.h) / us.length; y += hy(u.h) / us.length; } drawArrow(c, w2s(x, y), w2s(hx(a.target), hy(a.target)), DARK); }
  // where an ally attacks, as we agreed: a dashed line, so that it does not look like our own arrow
  for (const p of (G.dip && G.dip.plans) || []) { const f = p.a === G.player && typeof PlanUI !== 'undefined' && PlanUI.from(p); if (f) line(c, [f, [hx(p.h), hy(p.h)]], '#8fc1ff', 3, true); }
  // the line that an army pushes to
  for (const a of G.armies || []) if (a.push && !R.preview) { const on = ArmyUI.on(); line(c, a.push.fl, on && on.id === a.id ? ARMYC : '#f3f1ec', 4, true); }
  if (R.fline && R.fline.length > 1) line(c, R.fline, UI.frontArmy > 0 ? ARMYC : INK, UI.frontArmy > 0 ? 5 : 3.4);
  if (R.arrow) drawArrow(c, w2s(R.arrow.x0, R.arrow.y0), w2s(R.arrow.x1, R.arrow.y1), WAR);
}
function after(c, d) {
  drawRouteLabels(c);
  if (R.box) { const b = R.box, x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0); c.fillStyle = 'rgba(251,250,246,.16)'; c.fillRect(x, y, w, h); c.strokeStyle = DARK; c.lineWidth = 3.4 * d; c.strokeRect(x, y, w, h); c.strokeStyle = '#fbfaf6'; c.lineWidth = 1.6 * d; c.strokeRect(x, y, w, h); }
  if (Look.hex >= 0) { const [x, y] = w2s(hx(Look.hex), hy(Look.hex)); c.beginPath(); c.arc(x, y, Math.max(M.HEX * View.s * 0.62, 15 * d), 0, 7); c.lineWidth = 5 * d; c.strokeStyle = DARK; c.stroke(); c.lineWidth = 2.6 * d; c.strokeStyle = '#fbfaf6'; c.stroke(); }   // the place of the open card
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
  const dpr = View.dpr, r = 9 * dpr, on = (x, y) => x > 20 * dpr && y > 40 * dpr && x < View.w - 20 * dpr && y < View.h - 20 * dpr; R.warnHits = [];
  for (const { x: wn, h } of warnings()) {   // where they stand, on nothing else
    const [a, b] = w2s(hx(h), hy(h)), red = warnRed(wn), free = (p, q) => !boxes.some(z => p - r < z[0] + z[2] && p + r > z[0] && q - r < z[1] + z[3] && q + r > z[1]); if (!on(a, b)) continue;
    const [x, y] = [[0, -20], [-28, 0], [28, 0], [0, 20], [-24, -18], [24, -18], [-44, 0], [44, 0], [0, -40], [-44, -20], [-64, 0]].map(q => [a + q[0] * dpr, b + q[1] * dpr]).find(q => free(...q)) || [a, b - 20 * dpr];
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.75); ctx.lineTo(x - r, y + r * 0.75); ctx.closePath(); ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fbfaf6'; ctx.lineWidth = 3.6 * dpr; ctx.stroke(); ctx.fillStyle = red ? WAR : SLATE; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${12 * dpr}px ${MAPF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + dpr);
    boxes.push([x - r, y - r, 2 * r, 2 * r]); R.warnHits.push([wn.c, x - 22 * dpr, y - 22 * dpr, x + 22 * dpr, y + 22 * dpr]);
  }
}
const MAPF = '"Fira Sans",system-ui,sans-serif';
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
/* ---------------------------------------------------------------- where brigades are going */
// hexes still ahead of a brigade, next first
function unitRoute(u) {
  if (u.ord && u.ord.k === 'attack' && u.ord.h != null && u.ord.h !== u.h) return [u.ord.h, ...(u.ord.then || [])];
  if (u.path && u.path.length) return u.path;
  return null;
}
function routeDays(u, r) {
  const base = typeOf(u).spd * (u.out ? 0.5 : 1); let d = 0;
  r.forEach((h, i) => { d += STEP * TERRAIN[M.terrain[h]].cost / (base * (G.ctrl[h] === u.c || friendly(u.c, G.ctrl[h]) ? 1 : 0.7)) * (i === 0 ? Math.max(0.05, 1 - u.prog) : 1); });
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
  path(); ctx.strokeStyle = col === INK ? DARK : '#fbfaf6'; ctx.lineWidth = wid + 2.4 * View.dpr; ctx.stroke();
  path(); ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] - dx * hl - dy * hw, tip[1] - dy * hl + dx * hw); ctx.lineTo(tip[0] - dx * hl * 0.72, tip[1] - dy * hl * 0.72); ctx.lineTo(tip[0] - dx * hl + dy * hw, tip[1] - dy * hl - dx * hw); ctx.closePath();
  ctx.fillStyle = col; ctx.strokeStyle = col === INK ? DARK : '#fbfaf6'; ctx.lineWidth = 2.4 * View.dpr; ctx.stroke(); ctx.fill();
}
// a march is light like everything of ours, an attack that is ordered is dark like the front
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
  if (!groups.size && !R.path) { R.rlabels = null; return; }
  const list = [...groups.values()].filter(g => g.sel || !ArmyUI.on()).sort((a, b) => a.sel - b.sel);   // an army is shown: only its own ways
  const cut = Math.min(hexPx * 0.22, 9 * dpr);
  const labels = new Map(); R.rlabels = labels;
  const addL = (h, n, days, kind) => { const k = h + kind; const l = labels.get(k); if (l) { l.n += n; l.days = Math.max(l.days, days); } else labels.set(k, { h, n, days, kind }); };
  ctx.save();
  if (R.path && R.path.length && R.sel.size) { const u = G.units.find(x => R.sel.has(x.id) && !x.sail); if (u) routeLine(ctx, [C(u.h), ...R.path.map(C)], WAR, 3.6 * dpr, false, 13 * dpr, cut); }   // the order you are about to give
  for (const g of list) {
    const wid = (g.sel ? 3.6 : 2) * dpr, head = (g.sel ? 13 : 8.5) * dpr;
    ctx.globalAlpha = g.sel ? 0.97 : 0.5;
    if (g.kind === 'sea') {
      // along the way over the sea; every second hex is enough for a smooth line
      const way = Sea.route(g.from, g.to), path = way ? way.path.filter((h, i, l) => i % 2 === 0 || i === l.length - 1).map(C) : [C(g.from), C(g.to)];
      routeLine(ctx, path, INK, wid, true, head, cut);
      // the ship, part way across
      const f = g.u.sail.d0 ? Math.max(0, Math.min(1, 1 - g.u.sail.d / g.u.sail.d0)) : 0.5, at = f * (path.length - 1), q = Math.min(path.length - 2, Math.floor(at)), a = path[q], b = path[q + 1], sx = a[0] + (b[0] - a[0]) * (at - q), sy = a[1] + (b[1] - a[1]) * (at - q);
      ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.strokeStyle = DARK; ctx.lineWidth = (g.sel ? 2.4 : 1.4) * dpr;
      const sr = Math.max(4.5 * dpr, Math.min(9 * dpr, hexPx * 0.25));
      ctx.beginPath(); ctx.moveTo(sx - sr, sy - sr * 0.25); ctx.lineTo(sx + sr, sy - sr * 0.25); ctx.lineTo(sx + sr * 0.6, sy + sr * 0.55); ctx.lineTo(sx - sr * 0.6, sy + sr * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (g.sel || hexPx >= 18 * dpr) addL(g.to, g.n, g.days, 'sea');
      continue;
    }
    const u = g.u, r = g.r;
    let s = C(u.h);
    if (u.prog > 0 && g.kind === 'move') { const nx = C(r[0]); s = [s[0] + (nx[0] - s[0]) * u.prog * 0.6, s[1] + (nx[1] - s[1]) * u.prog * 0.6]; }
    if (g.kind === 'attack') {
      routeLine(ctx, [s, C(r[0])], DARK, wid * 1.1, false, head * 1.1, cut * 1.4);
      // the way on after winning
      if (r.length > 1 && g.sel) { ctx.globalAlpha = 0.75; routeLine(ctx, r.map(C), INK, wid * 0.8, true, head * 0.85, cut); }
    } else routeLine(ctx, [s, ...r.map(C)], INK, wid, false, head, cut);
    if (g.sel) {
      const e = C(r[r.length - 1]), rr = Math.max(5 * dpr, Math.min(16 * dpr, hexPx * 0.34));
      ctx.globalAlpha = 0.9; ctx.strokeStyle = g.kind === 'attack' && r.length === 1 ? DARK : INK; ctx.lineWidth = 1.6 * dpr; ctx.setLineDash([3 * dpr, 3 * dpr]);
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
  ctx.save(); ctx.font = `600 ${13 * dpr}px ${MAPF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of labels.values()) {
    const e = w2s(hx(l.h), hy(l.h));
    const t = (l.n > 1 ? l.n + ' · ' : '') + (l.kind === 'attack' ? 'attack' : l.days + (l.days === 1 ? ' day' : ' days'));
    const tw = ctx.measureText(t).width, ph = 20 * dpr, px = e[0], py = e[1] - Math.max(14 * dpr, Math.min(26 * dpr, hexPx * 0.55));
    ctx.fillStyle = SLATE; rrect(ctx, px - tw / 2 - 6 * dpr, py - ph / 2, tw + 12 * dpr, ph, 4 * dpr); ctx.fill();
    ctx.strokeStyle = '#fbfaf6'; ctx.lineWidth = dpr; ctx.stroke();
    ctx.fillStyle = INK; ctx.fillText(t, px, py + 0.5);
  }
  ctx.restore();
}
function drawArrow(ctx, a, b, col) {
  const dpr = View.dpr, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 8) return;
  const ux = dx / L, uy = dy / L, wid = 5 * dpr, head = Math.min(18 * dpr, L * 0.5);
  ctx.beginPath();
  ctx.moveTo(a[0] - uy * wid * 1.15, a[1] + ux * wid * 1.15);
  ctx.lineTo(b[0] - ux * head - uy * wid, b[1] - uy * head + ux * wid);
  ctx.lineTo(b[0] - ux * head - uy * wid * 2.3, b[1] - uy * head + ux * wid * 2.3);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0] - ux * head + uy * wid * 2.3, b[1] - uy * head - ux * wid * 2.3);
  ctx.lineTo(b[0] - ux * head + uy * wid, b[1] - uy * head - ux * wid);
  ctx.lineTo(a[0] + uy * wid * 1.15, a[1] - ux * wid * 1.15);
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#fbfaf6'; ctx.lineWidth = 3.4 * dpr; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
}
