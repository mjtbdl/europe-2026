/* Europe 2026 — signs on the map: cities, capitals, forts, ports, mines, factories, universities, unrest, damage (MAP-12).
   Everything is worked out from the game, nothing is stored. render.js calls Signs.draw between the brigades and the names. */
'use strict';

const SG = {   // line drawings on a 20 x 20 grid
  fort: 'M4 17V6.5h2.6v2.2h2.1V6.5h2.6v2.2h2.1V6.5H16V17zM8.4 17v-3.2a1.6 1.6 0 0 1 3.2 0V17',
  port: 'M10 6.6V17M10 6.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.8 9.2h6.4M3.4 11.6c.4 3.3 3.1 5.4 6.6 5.4s6.2-2.1 6.6-5.4',
  mine: 'M4 16.8L12.4 8.4M6.2 3.6c5-.4 10.6 5.2 10.2 10.2M9 4.2c2.6 1 5.8 4.2 6.8 6.8',
  factory: 'M3 17V9.2l4.4 3V9.2l4.4 3V3.5h4.4V17zM6.5 14.6h1.2M11.5 14.6h1.2',
  factory2: 'M2.5 17V9.5l3.8 2.8V9.5l3.8 2.8V3h2.7v7.5h1.5V3h2.7v14zM6 14.6h1.2M11 14.6h1.2',
  univ: 'M2 8l8-4 8 4-8 4zM5.6 10.2v4c1.6 1.7 7.2 1.7 8.8 0v-4M18 8v5',
  train: 'M10 2.5l6 2.5v4.5c0 4-2.7 6.6-6 8-3.3-1.4-6-4-6-8V5zM10 6.8v6M7 9.8h6',
  u1: 'M4.5 3h11v7.5h-11zM10 10.5V18M7.5 6.7h5',
  u2: 'M2 5.2h7.6v6H2zM5.8 11.2V18M12 2.5h6.2v6H12zM15 8.5V18',
  u3: 'M10 2c1 3 4.3 4.7 4.3 9a4.3 4.3 0 0 1-8.6 0c0-2.2 1-3.2 2.1-4.3 0 2.1 1 3.2 2 3.2 0-3.2-1-5.3.2-7.9z',
  u4: 'M3 18l14-8M17 18L3 10M10 1.5c.7 2 2.9 3.1 2.9 5.7a2.9 2.9 0 0 1-5.8 0c0-1.4.7-2.1 1.4-2.9',
  dam: 'M3 9.5L10 3.8l7 5.7M5 8.3V17h10V8.3M10.6 7.6L8.8 10.8l2.8 1.3-1.7 4.3',
  dam2: 'M5 10.5V17h10v-5.5M2.8 9.6L9 4.5M15 11.5l-2.6-2-1.6 2.8-2.3-2.3L5 12.5',
  ruin: 'M3.5 17h13M5 17V9.5l2.5 2V17M15 17v-6l-2.5-1.5V17M8.5 7c0-1.8 2-1.8 2-3.6M12.5 6.5c0-1.5 1.7-1.5 1.7-3',
};
// the ground tells the kind: a square was built, a round one is trouble
const SIGNCOL = { u1: '#ffd76a', u2: '#ffbf5a', u3: '#ff9a4a', u4: '#ff7a5c', dam: '#e6ebf0', dam2: '#e6ebf0', ruin: '#e6ebf0' };
const STAGE = [[40, 'u1', 'Protests'], [60, 'u2', 'Strikes'], [75, 'u3', 'Riots'], [90, 'u4', 'Insurgency']];

const Signs = {
  show: true,                                           // the switch of the player in the menu of the map modes
  // from which width of a hex (CSS px) a sign is drawn. The order is the order when there is no room
  FROM: { site: 11, occ: 22, ruin: 11, dam2: 11, dam: 16, u4: 11, u3: 11, u2: 11, u1: 11, fort: 11, port: 16, factory2: 16, factory: 16, mine: 16, univ: 44, train: 16, dep: 44 },
  ORDER: ['fort', 'site', 'occ', 'ruin', 'dam2', 'dam', 'u4', 'u3', 'u2', 'u1', 'port', 'factory2', 'factory', 'mine', 'univ', 'train', 'dep'],
  // which kinds a map mode shows. The others show none
  MODE: { 0: () => true, 2: k => k === 'port', 4: k => /^u\d$/.test(k), 6: k => ['mine', 'factory', 'factory2', 'port', 'dep'].includes(k) },
  set(v) { this.show = v; try { localStorage.setItem(STORE + '-signs', v ? '1' : '0'); } catch (e) { } R.ovDirty = true; },
  // one sign as a small picture in a text
  icon(k) { const d = SG[k] || { city: 'M3 16V9h4v7M8 16V4h4v12M13 16V7h4v9M2 16h16', cap: 'M10 2.5l2.3 4.9 5.2.7-3.8 3.7.9 5.3L10 14.6l-4.6 2.5.9-5.3L2.5 8.1l5.2-.7z' }[k]; return `<svg viewBox="0 0 20 20" fill="none" stroke="${SIGNCOL[k] || (k === 'cap' ? '#ffd166' : '#fff')}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`; },
  on() { return this.show && !!this.MODE[View.mode]; },

  /* -------- which sign stands in which hex */
  mem: { size: new Map(), big: new Set(), fac: new Set(), stage: new Map() },   // against flicker, only while the game is open
  // something was finished on our land since the last list (gold), or trouble began there (orange): the sign lights up
  news(was, now) {
    const P = G.player, has = (l, h, k) => (l.at.get(h) || []).some(g => g.k === k && !g.far); let bad = 0;
    for (const [h, a] of now.at) if (G.owner[h] === P) for (const g of a) {
      if (/^(fort|port|mine|univ|factory2)$/.test(g.k) && !has(was, h, g.k)) this.light(h);
      else if (/^(u\d|dam2?|ruin)$/.test(g.k) && !g.far && !g.hex && bad < 3 && !(was.at.get(h) || []).some(x => /^(u\d|dam2?|ruin)$/.test(x.k))) { bad++; this.light(h, true); }
    }
  },
  forget() { this.mem = { size: new Map(), big: new Set(), fac: new Set(), stage: new Map() }; this._l = null; },
  // 0 town, 1 city, 2 large, 3 very large. The size changes only 5% beyond the border
  size(h) {
    if (M.terrain[h] !== 5) return 0; const p = G.pop ? G.pop[h] : M.pop[h], was = this.mem.size.get(h), s = p >= 2e6 ? 3 : p >= 5e5 ? 2 : 1; let n = s;
    if (was && was !== s) { const edge = Math.max(was, s) === 3 ? 2e6 : 5e5; if (Math.abs(p - edge) < edge * 0.05) n = was; }
    this.mem.size.set(h, n); return n;
  },
  // 'factory' for a city hex that makes 2% of its country's output (until 1.8%), 'factory2' when investment raised it by 10%
  factory(h, sum) {
    if (M.terrain[h] !== 5) return null; const o = G.owner[h], e = G.ec && G.ec[o]; if (!e) return null;
    const v = M.out[h] * G.hm[h], had = this.mem.fac.has(h); if (v * (e.cal || 1) < 1 || v < (had ? 0.018 : 0.02) * sum[o]) { this.mem.fac.delete(h); return null; }
    this.mem.fac.add(h); return G.hm[h] >= 1.1 ? 'factory2' : 'factory';
  },
  // output lost by damage in a hex, 0 to 1: what heals, and losses with a date
  loss(h) { let f = 1 - Dmg.at(h) / 100; for (const x of Timed.at(h)) f *= 1 + x.v; return 1 - f; },
  // the stage of unrest of an area: at least three hexes, or a quarter of them, have reached it. Down only 5 points under its border.
  // null, or { k, h: its most restless hex, u: unrest there }
  stage(key, hs) {
    const was = this.mem.stage.get(key) ?? -1, n = [0, 0, 0, 0], edge = STAGE.map((x, i) => x[0] - (i <= was ? 5 : 0)); let s = -1, top = hs[0];
    for (const h of hs) { const u = G.unrest[h]; if (u < edge[0]) continue; if (u > G.unrest[top]) top = h; for (let i = 0; i < 4; i++) if (u >= edge[i]) n[i]++; }
    for (let i = 0; i < 4; i++) if (n[i] >= Math.min(3, Math.max(1, Math.ceil(hs.length / 4)))) s = i;
    this.mem.stage.set(key, s); if (s < 0) return null; return { k: STAGE[s][1], h: top, u: G.unrest[top] };
  },
  // Small regions side by side (Estonia has 15) share one sign: the worst comes first, no other within 7 hexes, or no other of the same stage within 3 when closer
  thin(l, v, far) { const out = []; for (const x of l.sort((a, b) => v(b) - v(a) || a.h - b.h)) if (!out.some(o => G.owner[o.h] === G.owner[x.h] && (far || o.k === x.k) && hexDist(o.h, x.h) < (far ? 8 : 4))) out.push(x); return out; },
  // the hexes of each district and of each region. Districts change only when a country redraws them
  areas() {
    const key = M.districts.length + '|' + Object.keys(G.distx || {}).length; if (this._a && this._a.key === key && this._a.g === G) return this._a.l;
    const l = [M.district, M.region].map(of => { const m = new Map(); for (const h of M.playable) { let a = m.get(of[h]); if (!a) m.set(of[h], a = []); a.push(h); } return m; }); this._a = { key, g: G, l }; return l;
  },
  // Map of hex: [{ k, ... }]. Made anew when a day is over or something was ordered, never while the map only moves
  list() {
    const P = G.player, sites = (G.ops || []).filter(o => o.k === 'proj' && o.c === P), key = [G.day, P, (G.projects || []).length, sites.length, G.rally ?? -1, this.show].join('|');
    if (this._l && this._l.g === G && this._l.key === key) return this._l;
    if (this._l && this._l.g !== G) this.forget();
    const at = new Map(), add = (h, k, x = {}) => { let a = at.get(h); if (!a) at.set(h, a = []); a.push(Object.assign({ k }, x)); };
    const sum = new Float64Array(NC()), own = c => (ports[c] ??= hasPort(c)), ports = {}, [D, Rg] = this.areas(); for (const h of M.playable) sum[G.owner[h]] += M.out[h] * G.hm[h];
    for (const h of M.playable) {
      if (G.fort && G.fort[h]) add(h, 'fort');
      if (M.flags[h] & 2) add(h, 'port', { dry: G.owner[h] !== G.ctrl[h] && !own(G.ctrl[h]) });   // taken from somebody, and we hold no port of our own: no supply
      const f = this.factory(h, sum); if (f) add(h, f);
    }
    for (const p of G.projects || []) if (p.kind === 'mine' || p.kind === 'univ') add(p.h, p.kind);
    for (const o of sites) add(o.h, 'site', { p: o.p });
    // Damage: one sign for a region when zoomed out, one for a district from 22 px, each hex from 44 px. It stands where most of the output is.
    // a, b: shown from this width of a hex, and below that one
    const kind = l => (l >= 0.3 ? 'ruin' : l >= 0.15 ? 'dam2' : 'dam'), hurt = Object.keys(G.dmg || {}).map(k => [+k, this.loss(+k)]).filter(x => x[1] >= 0.05), torn = new Set(hurt.map(x => M.region[x[0]]));
    for (const [of, x] of [[M.region, { far: 1, b: 22 }], [M.district, { near: 1, a: 22, b: 44 }]]) {
      const m = new Map(); for (const [h, l] of hurt) { const q = m.get(of[h]); if (!q) m.set(of[h], { h, n: 1, s: l }); else { q.n++; q.s += l; if (M.out[h] > M.out[q.h]) q.h = h; } }
      for (const q of this.thin([...m.values()], q => q.s / q.n, x.far)) add(q.h, kind(q.s / q.n), { l: q.s / q.n, ...x });
    }
    for (const [h, l] of hurt) add(h, kind(l), { l, hex: 1, a: 44 });
    // a loss with a date hits a whole region or district: one sign, where most of the output is
    for (const x of (G.timed || []).filter(x => (x.r != null || x.d != null) && Timed.live(x))) { let b = -1; for (const h of (x.r != null ? Rg : D).get(x.r ?? x.d) || []) if (G.ctrl[h] === x.c && (b < 0 || M.out[h] > M.out[b])) b = h; if (b < 0 || (at.get(b) || []).some(y => /^(dam2?|ruin)$/.test(y.k))) continue; const l = this.loss(b); if (l >= 0.05) add(b, kind(l), { l, a: torn.has(M.region[b]) ? 22 : 0 }); }
    if (G.unrest) for (const [of, n, x] of [[D, 'd', { near: 1, a: 22 }], [Rg, 'r', { far: 1, b: 22 }]]) for (const s of this.thin([...of].map(([k, hs]) => this.stage(n + k, hs)).filter(Boolean), s => s.u, x.far)) add(s.h, s.k, { u: s.u, ...x });
    for (const k in G.occ || {}) add(+k, 'occ');
    { const t = G.rally != null && G.ctrl[G.rally] === P ? G.rally : M.countries[P].cap; if (G.ctrl[t] === P) add(t, 'train'); }
    const n = this.ORDER; for (const a of at.values()) a.sort((x, y) => n.indexOf(x.k) - n.indexOf(y.k));
    const caps = new Map(); for (let c = 0; c < NC(); c++) { if (!ctrlHexes(c).length) continue; const cap = M.countries[c].cap, home = homeCap(c); caps.set(cap, 1); if (home !== cap && G.ctrl[home] !== c) caps.set(home, 2); }   // 2: lost
    const now = { g: G, key, day: G.day, at, caps }; if (this._l && G.day >= this._l.day && G.day - this._l.day < 8) this.news(this._l, now); return this._l = now;
  },
  // the hex has a resource that a mine could use
  deposit(h) { const n = M.resNames.length; for (let r = 0; r < n; r++) { const a = M.res[h * n + r]; if (a > 0 && a < 255 && !/food|farm|fish|timber|wood/i.test(M.resNames[r])) return true; } return false; },

  /* -------- drawing */
  // all signs are drawn once for each size into one picture; the map only copies them
  sheet(s) {
    if (this._s && this._s.s === s) return this._s; const keys = Object.keys(SG), w = Math.ceil(s * 1.5), c = document.createElement('canvas'), x = c.getContext('2d'), at = {}; c.width = w * keys.length; c.height = w * 2;
    keys.forEach((k, i) => { this.one(x, k, w * (i + 0.5), w / 2, s, false); this.one(x, k, w * (i + 0.5), w * 1.5, s, true); at[k] = i; });
    return this._s = { s, w, c, at };
  },
  one(ctx, k, x, y, s, wip) {
    const d = View.dpr || 1, round = !!SIGNCOL[k]; ctx.save(); ctx.translate(x, y); ctx.beginPath(); if (round) ctx.arc(0, 0, s * 0.62, 0, 7); else rrect(ctx, -s / 2 - 0.5 * d, -s / 2 - 0.5 * d, s + d, s + d, 3.5 * d);
    ctx.fillStyle = 'rgba(10,16,23,.93)'; ctx.fill();
    if (!round) { ctx.strokeStyle = wip ? '#ffd98a' : 'rgba(255,255,255,.6)'; ctx.lineWidth = (wip ? 1.5 : 0.9) * d; if (wip) ctx.setLineDash([3 * d, 2.2 * d]); ctx.stroke(); ctx.setLineDash([]); if (wip) ctx.globalAlpha = 0.75; }
    const q = s * (round ? 0.84 : 0.8) / 20; ctx.scale(q, q); ctx.translate(-10, -10.2); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = SIGNCOL[k] || '#fff'; ctx.lineWidth = Math.max(1.7, 1.25 * d / q); ctx.stroke(new Path2D(SG[k])); ctx.restore();
  },
  put(ctx, g, h, x, y, s) {
    const d = View.dpr;
    if (g.k === 'dep') { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.strokeStyle = 'rgba(8,12,18,.9)'; ctx.lineWidth = 3 * d; ctx.strokeRect(-2.8 * d, -2.8 * d, 5.6 * d, 5.6 * d); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3 * d; ctx.strokeRect(-2.8 * d, -2.8 * d, 5.6 * d, 5.6 * d); ctx.restore(); return; }
    if (g.k === 'occ') {   // a ring that fills in the colour of the country that takes the hex; two bars when it is stopped
      const o = G.occ[h]; if (!o) return; const r = s * 0.55, full = o.d0 || Math.max(o.d, 12); ctx.fillStyle = 'rgba(10,16,23,.93)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, 7); ctx.stroke(); ctx.strokeStyle = M.countries[o.c].col; ctx.beginPath(); ctx.arc(x, y, r * 0.68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, 1 - o.d / full)); ctx.stroke();
      if (o.st === 2) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 3 * d, y - 3 * d, 2 * d, 6 * d); ctx.fillRect(x + d, y - 3 * d, 2 * d, 6 * d); } return;
    }
    const S = this.sheet(s), site = g.k === 'site', k = site ? g.p : g.k; ctx.drawImage(S.c, S.at[k] * S.w, site ? S.w : 0, S.w, S.w, Math.round(x - S.w / 2), Math.round(y - S.w / 2), S.w, S.w);
    if (g.dry) { ctx.strokeStyle = 'rgba(10,16,23,.95)'; ctx.lineWidth = 4 * d; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s * 0.34, y + s * 0.34); ctx.lineTo(x + s * 0.34, y - s * 0.34); ctx.stroke(); ctx.strokeStyle = '#e6ebf0'; ctx.lineWidth = 1.8 * d; ctx.stroke(); ctx.lineCap = 'butt'; }
  },
  star(ctx, x, y, r, lost) {
    const d = View.dpr || 1; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,12,18,.95)'; ctx.lineWidth = (lost ? 3.2 : 1.6) * d; ctx.stroke(); if (!lost) { ctx.fillStyle = '#ffd166'; ctx.fill(); return; }
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.3 * d; ctx.setLineDash([r * 1.1, r * 0.35]); ctx.stroke(); ctx.setLineDash([]);   // empty, with a gap
  },
  // the mark of a place: a dot for a town, two, three or four blocks for a city, the star of a capital at its left
  city(ctx, x, y, size, u, cap) {
    const d = View.dpr || 1, B = [null, [[-4.5, 5, 4], [0.3, 8, 4.2]], [[-7, 5, 4], [-2.2, 9, 4.4], [3, 6.5, 4]], [[-9.5, 5.5, 4], [-4.8, 9, 4.2], [0.2, 13, 4], [5, 7, 4.2]]][size]; ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,12,18,.95)'; ctx.fillStyle = '#fff';
    if (!B) { ctx.lineWidth = 1.6 * d; ctx.beginPath(); ctx.arc(0, 0, 2.6 * u, 0, 7); ctx.fill(); ctx.stroke(); }
    else {
      ctx.lineWidth = 2.4 * d; for (const [a, h, w] of B) ctx.strokeRect(a * u, (4 - h) * u, w * u, h * u); for (const [a, h, w] of B) ctx.fillRect(a * u, (4 - h) * u, w * u, h * u);
      if (size === 3) { ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.moveTo(2.2 * u, -9 * u); ctx.lineTo(2.2 * u, -12.5 * u); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3 * d; ctx.stroke(); }
    }
    if (cap) this.star(ctx, (B ? -14 : -9) * u, 0, 5.2 * u, cap === 2); ctx.restore();
  },
  // boxes: what is taken on the screen already (brigades, battles, country names); every sign adds its own. shown: hexes with brigade counters
  draw(ctx, hexPx, boxes, shown) {
    this.named.clear(); if (!this.on()) return; const d = View.dpr, w = hexPx / d, L = this.list(), ok = this.MODE[View.mode], s = (w < 22 ? 17 : 20) * d, vis = (x, y) => x > -30 * d && y > -30 * d && x < View.w + 30 * d && y < View.h + 30 * d;
    const hit = (a, b, r) => boxes.some(q => a - r < q[0] + q[2] && a + r > q[0] && b - r < q[1] + q[3] && b + r > q[1]);
    // the star of a capital stands beside a brigade number, never on it
    const beside = (x, y) => [[0, 0], [-18, 0], [18, 0], [0, -17], [-16, -14], [16, -14], [-16, 14], [16, 14]].map(q => [x + q[0] * d, y + q[1] * d]).find(q => !hit(q[0], q[1], 5.5 * d));
    if (w < 11) { for (const [h, k] of L.caps) { const [x, y] = w2s(hx(h), hy(h)); if (!vis(x, y)) continue; const p = beside(x, y); if (!p) continue; this.star(ctx, p[0], p[1], 5 * d, k === 2); boxes.push([p[0] - 5 * d, p[1] - 5 * d, 10 * d, 10 * d]); } return; }
    // the places first: they are the ground on which the others stand
    const u = Math.max(0.8, Math.min(1.25, w / 24)) * d, place = new Map(), least = w > 40 ? 40000 : w >= 22 ? 60000 : 5e5;
    for (const p of M.places) { const cap = L.caps.get(p.i) || 0, has = w >= 16 && L.at.has(p.i); if (p.p < least && !cap && !has) continue; const size = this.size(p.i); if ((w < 22 && size < 2 || w <= 40 && !size && p.p < 150000) && !cap && !has) continue; const [x, y] = w2s(hx(p.i), hy(p.i)); if (!vis(x, y)) continue; place.set(p.i, [x, y, size, cap]); }
    const stars = [];   // capitals under a brigade number: the star goes beside it
    for (const [h, [x, y, size, cap]] of [...place].sort((a, b) => b[1][2] + 4 * b[1][3] - a[1][2] - 4 * a[1][3])) {   // large ones first
      const l = cap ? 19 : size ? 10 : 4, t = size === 3 ? 13 : size ? 6 : 4, q = [x - l * u, y - t * u, (l + (size ? 10 : 4)) * u, t * u + 3.5 * d];
      if (shown.has(h) || boxes.some(o => q[0] < o[0] + o[2] && q[0] + q[2] > o[0] && q[1] < o[1] + o[3] && q[1] + q[3] > o[1])) { place.delete(h); if (cap) stars.push([x, y, cap]); continue; }
      this.city(ctx, x, y, size, u, cap); boxes.push(q);
    }
    for (const [x, y, cap] of stars) { const p = beside(x, y); if (p) { this.star(ctx, p[0], p[1], 5.2 * d, cap === 2); boxes.push([p[0] - 6 * d, p[1] - 6 * d, 12 * d, 12 * d]); } }
    // the names of these places, before the signs take the room: below the place, else above it
    ctx.font = `600 ${Math.round(12 * d)}px Barlow, system-ui, -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; const names = w > 40 ? 40000 : w > 22 ? 150000 : 6e5;
    for (const p of M.places) {
      const a = place.get(p.i); if (!a || this.named.has(p.i) || (p.p < names && !(w >= 16 && L.at.has(p.i)) && !a[3])) continue; const n = ctx.measureText(p.n).width, [x, y, size] = a;
      const yy = [y + (w >= 44 ? hexPx * 0.44 : 10 * d), y + 11 * d, y - (size === 3 ? 20 : 13) * d].find(q => !boxes.some(o => x - n / 2 < o[0] + o[2] && x + n / 2 > o[0] && q - 5.5 * d < o[1] + o[3] && q + 6 * d > o[1])); if (yy == null) continue;
      ctx.lineWidth = 3 * d; ctx.strokeStyle = 'rgba(4,8,12,.65)'; ctx.strokeText(p.n, x, yy); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillText(p.n, x, yy); boxes.push([x - n / 2, yy - 5.5 * d, n, 11.5 * d]); this.named.add(p.i);
    }
    const most = w < 22 ? 1 : w < 44 ? 2 : 4, spots = [[20, -9], [20, 2], [-20, -9], [-20, 2], [0, -19], [20, 12], [-20, 12], [0, 24], [38, 0], [-38, 0]], todo = [];
    for (const [h, a] of L.at) { const [x, y] = w2s(hx(h), hy(h)); if (!vis(x, y)) continue; let n = 0; for (const g of a) { if (n >= most) break; if (w < this.FROM[g.k] || !ok(g.k) || w < (g.a || 0) || w >= (g.b || 1e9) || (g.k === 'occ' && !seesHex(h))) continue; n++; todo.push([this.ORDER.indexOf(g.k), g, h, x, y]); } }
    if (View.mode === 6 && w >= 44) for (const h of M.playable) { const [x, y] = w2s(hx(h), hy(h)); if (vis(x, y) && this.deposit(h) && !(L.at.get(h) || []).some(g => g.k === 'mine')) todo.push([99, { k: 'dep' }, h, x, y]); }
    for (const [, g, h, x, y] of todo.sort((a, b) => a[0] - b[0])) {
      const r = g.k === 'dep' ? 5 * d : s * 0.55, free = !place.has(h) && !shown.has(h) && !hit(x, y, r), at = free ? [x, y] : spots.map(q => [x + q[0] * d, y + q[1] * d]).find(q => !hit(q[0], q[1], r)); if (!at) continue;
      boxes.push([at[0] - r, at[1] - r, 2 * r, 2 * r]); this.glow(ctx, h, at[0], at[1]); this.put(ctx, g, h, at[0], at[1], s);
    }
  },
  named: new Set(),   // places whose name is drawn here. The names in render.js leave them out

  /* -------- the light when something is finished (gold, two rings) or trouble starts (orange, one ring): 1.5 s */
  lights: new Map(),
  light(h, bad) { this.lights.set(h, { t: performance.now(), bad: !!bad }); R.ovDirty = true; wake(); },
  glow(ctx, h, x, y) {
    const l = this.lights.get(h); if (!l) return; const t = (performance.now() - l.t) / 1500, d = View.dpr; if (t >= 1) { this.lights.delete(h); return; }
    const col = l.bad ? '255,154,74' : '255,232,170', still = matchMedia('(prefers-reduced-motion: reduce)').matches, g = ctx.createRadialGradient(x, y, 4 * d, x, y, 30 * d); g.addColorStop(0, `rgba(${col},${0.7 * (1 - t)})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 30 * d, 0, 7); ctx.fill();
    const q = still ? 0.6 : l.bad ? Math.min(1, t / 0.4) : (t / 0.4) % 1; if (still || t < (l.bad ? 0.4 : 0.8)) { ctx.strokeStyle = `rgba(${col},${still ? 0.9 : 1 - q})`; ctx.lineWidth = 2 * d; ctx.beginPath(); ctx.arc(x, y, (10 + 12 * q) * d, 0, 7); ctx.stroke(); }
    requestAnimationFrame(() => { R.ovDirty = true; wake(); });
  },

  /* -------- words */
  KEY: [['c3', 'City, 3 sizes'], ['cap', 'Capital'], ['fort', 'Fort'], ['port', 'Port'], ['mine', 'Mine'], ['factory', 'Factory'], ['univ', 'University'], ['train', 'Training place'], ['u1', 'Protests'], ['u2', 'Strikes'], ['u3', 'Riots'], ['u4', 'Insurgency'], ['dam', 'Light damage'], ['dam2', 'Heavy damage'], ['ruin', 'Destroyed']],
  // for the list "What do the signs mean?": one small picture and a name for each sign
  key(box) {
    box.innerHTML = '<h4>Signs</h4><div>' + this.KEY.map(([k, t]) => `<span><canvas width="44" height="40" data-k="${k}"></canvas>${t}</span>`).join('') + '</div>';
    box.querySelectorAll('canvas').forEach(c => { const x = c.getContext('2d'), k = c.dataset.k; if (k === 'c3') this.city(x, 21, 25, 3, 1.6); else if (k === 'cap') this.star(x, 22, 20, 13); else this.one(x, k, 22, 20, 30); });
  },
  // the same signs in words for the hex card: [[kind, text]]
  words(h) {
    const L = this.list(), P = G.player, out = [], size = this.size(h), cap = L.caps.get(h), who = c => cname(c), e = G.ec[G.owner[h]];
    if (size) out.push(['city', `${['', 'City', 'Large city', 'Very large city'][size]}, ${fmt(G.pop[h])} people. Defence ×${TERRAIN[5].def}`]);
    if (cap) { const c = M.countries.findIndex((k, i) => (cap === 1 ? k.cap : homeCap(i)) === h); out.push(['cap', cap === 1 ? `Capital of ${who(c)}` : `Old capital of ${who(c)}, lost`]); }
    for (const g of L.at.get(h) || []) {
      if (g.k === 'fort') out.push(['fort', `Fort: defence ×1.4 for ${who(G.ctrl[h])}`]);
      if (g.k === 'port') out.push(['port', g.dry ? 'Port: no supply until its holder has a port of its own' : 'Port: brigades can sail from here']);
      if (g.k === 'site') { const o = (G.ops || []).find(o => o.k === 'proj' && o.h === h && o.p === g.p); if (o) out.push([g.p, `${PROJECTS[g.p].n}: ${daysTxt(Ops.left(o))} left`]); }
      if (g.k === 'mine') out.push(['mine', 'Mine: output +50%']); if (g.k === 'univ') out.push(['univ', 'University: research +2%']);
      if (/^factory/.test(g.k) && e) { let s = 0; for (const x of ownHexes(G.owner[h])) s += M.out[x] * G.hm[x]; out.push([g.k, `Industrial centre: ${(100 * M.out[h] * G.hm[h] / s).toFixed(1)}% of ${G.owner[h] === P ? 'our' : 'their'} output${G.hm[h] >= 1.1 ? `. Investment +${Math.round(100 * G.hm[h] - 100)}%` : ''}`]); }
      if (g.k === 'train') { const q = G.cs[P].queue.filter(x => !x.r); out.push(['train', `Training place${q.length ? `: ${q.length} brigade${q.length > 1 ? 's' : ''}` : ''}`]); }
      if (/^u\d$/.test(g.k) && !g.far) out.push([g.k, `${STAGE.find(x => x[1] === g.k)[2]}: unrest ${Math.round(g.u)}`]);
    }
    const dm = Dmg.at(h); if (dm >= 1) out.push([dm >= 30 ? 'ruin' : dm >= 15 ? 'dam2' : 'dam', `Damage: output −${Math.round(dm)}%, heals ${Dmg.HEAL} points a month`]);
    for (const x of Timed.at(h)) out.push(['dam', `${{ sabotage: 'Sabotage', curfew: 'Curfew' }[x.k] || 'Loss'}: output −${Math.round(-100 * x.v)}% until ${dateStr(x.until)}`]);
    return out;
  },
};
try { Signs.show = localStorage.getItem(STORE + '-signs') !== '0'; } catch (e) { }
