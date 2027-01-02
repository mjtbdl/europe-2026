/* Europe 2026 — core: data, constants, state, geometry, paths, saving */
'use strict';

const VERSION = '5.24';                        // release.repair: release 1 is 1.0, its first repair 1.1, release 2 is 2.0. On the start screen and in the Game menu
const STORE = 'eu2026';                        // first part of every name kept on the phone
let START;                                     // the first day { y, m, d } (month is 0-based)
let MEN;                                       // soldiers in a full infantry brigade (other types: TYPES.men)
let STACK;                                     // brigades per hex
// The rules count distances in steps of 20 km (army.step in rules.json), whatever the size of a hex: marching, supply and ranges keep their
// km, and a front of the same length holds the same number of brigades. STEP: how many of these steps a hex is wide. fitRules sets it
let STEP = 1;
const ringsOf = n => Math.max(1, Math.round(n / STEP)), hexesOf = n => Math.max(1, Math.round(n / (STEP * STEP)));   // n steps in rings of hexes; land of n old hexes in hexes of this map
const landSize = c => M.countries[c].hexes * STEP * STEP;   // the size of a country, in hexes of one step
// kinds of brigades. men: soldiers in a full one; gear: what its weapons and vehicles cost, $bn; pay: wages against the usual ones
let TYPES, TYPE_KEYS;
const fullMen = u => TYPES[u.t].men;
// What an army costs. Weapons have one price for all countries; those who make and repair Soviet types pay half. Wages follow the output per person,
// the law on conscription and war, and they are always paid. The military budget pays for the rest: repair, new gear, ships and aircraft
let FORCEV;
const Force = {
  soviet(c) { for (let k = c, n = 0; M.countries[k] && n < 5; n++) { if (defOf(k).sovietGear) return true; if (!M.countries[k].dyn) return false; k = M.countries[k].parent; } return false; },
  // a friend that repairs and replaces the gear of c for nothing, like Russia in Abkhazia, or -1
  patron(c) { const a = defOf(c).armedBy, k = a ? cidx(a) : -1; return k >= 0 && isState(k) && G.ec[k] && !atWar(c, k) && !(G.dip && Pol.rel(c, k) < 0) ? k : -1; },
  gear(c, t) { return TYPES[t].gear * (this.soviet(c) ? FORCEV.soviet : 1); },
  // $ a year for one soldier
  wage(c, e = G.ec[c], war = enemiesOf(c).length > 0) {
    const V = FORCEV, n = G.popTotal && G.popTotal[c] > 0 ? G.popTotal[c] : M.countries[c].pop, so = G.so && G.so[c], law = so ? so.law : { ...DATA.rules.countryDefaults.society, ...defOf(c).society }.conscription;
    return (V.wage + V.output * Math.min(V.rich, e.gdp * 1e9 / Math.max(1, n))) * V.law[law] * (war ? V.war : 1);
  },
  // everybody who gets wages because of these men: the brigades, and those behind them
  paid: (t, men) => men * TYPES[t].pay * FORCEV.people,
  // the people a new brigade takes from those who may be called up: its soldiers, and those behind them who bring food, fuel and shells
  men: t => Math.round(TYPES[t].men * FORCEV.people),
  // Special forces are picked from soldiers with experience: how many brigades of them the others can fill, with those in training { n, most }
  elite(c) { let n = G.cs[c].queue.filter(q => q.t === 'sf').length, v = 0; for (const u of G.units) if (u.c === c) { if (u.t === 'sf') n++; else v += u.men * u.exp; } return { n, most: Math.round(v / FORCEV.elite) }; },
  no(c, t) { if (t !== 'sf') return ''; const x = this.elite(c); return x.n < x.most ? '' : `We have ${x.n}. Our experienced soldiers are enough for ${x.most}`; },
  // a full brigade of this kind for a year, $bn: { wages, gear, all }
  year(c, t, e = G.ec[c]) { const cut = 1 - 0.15 * planRamp(c, 'military'), wages = this.paid(t, TYPES[t].men) * this.wage(c, e) / 1e9 * cut, gear = this.gear(c, t) * FORCEV.repair * cut; return { wages, gear, all: wages + gear }; },
  // what brigades like these cost a year. army: from Econ.armyCost
  need(c, army = Econ.armyCost(c), e = G.ec[c]) { const cut = 1 - 0.15 * planRamp(c, 'military'), wages = army.men * this.wage(c, e) / 1e9 * cut + army.mercs * FORCEV.mercs.year, gear = this.patron(c) >= 0 ? 0 : army.gear * FORCEV.repair * cut; return { wages, gear, all: wages + gear }; },
  // the whole military budget in % of output: the slider, and the wages of the first day (twice in a war)
  share: (c, e = G.ec[c]) => e.mil + (e.pay0 || 0) * (enemiesOf(c).length ? FORCEV.war : 1),
  // weapons are paid from what friends sent, then with money. Returns the money
  // A bankrupt state finds no lender: it prints the money, and prices rise
  buy(c, v) { const e = G.ec[c], got = Math.min(v, e.store || 0); if (got) e.store -= got; e.debt += v - got; if (e.bankrupt > 0) e.infl += bustW(e) * Math.min(3, FORCEV.printed * (v - got) / e.gdp); return v - got; },
  // men who replace the lost ones need weapons too: their share of a part of the gear
  refill(c, t, men) { const v = this.gear(c, t) * FORCEV.refill * men / TYPES[t].men, e = G.ec[c], k = this.patron(c); if (k >= 0) { G.ec[k].debt += v; return; } this.buy(c, v); e.refill = (e.refill || 0) + v; },
};
// what a new brigade costs
const trainCost = (c, t) => Force.gear(c, t);
let TERRAIN;
let DIFF;
fromData(({ rules: R, start }) => { START = start.date; ({ men: MEN, types: TYPES, money: FORCEV } = R.army); TYPE_KEYS = Object.keys(TYPES); TERRAIN = R.terrain; DIFF = R.difficulty; });
const SPEEDS = [0, 6.6, 3.3, 1.6, 0.8, 0.3];   // real seconds per in-game day
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------------------------------------------------------------- static map */
const M = {};          // filled by loadMap
function fitRules(hex) {
  const { army: A, supply: S } = DATA.rules; STEP = hex / A.step; STACK = Math.round(A.stack * STEP);
  SUPPLY_RANGE = Math.round(S.range / STEP); ENCLAVE = Math.round(S.enclave / STEP); POCKET = hexesOf(S.pocket);
}
function b64(s, T) {
  const bin = atob(s); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new T(u.buffer);
}
async function loadMap(onProgress) {
  const [res] = await Promise.all([fetch('map.json'), loadData()]);
  if (!res.ok) throw new Error('map.json ' + res.status);
  let text;
  if (res.body && res.body.getReader) {
    const rd = res.body.getReader(); const parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress && onProgress(got); }
    const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    text = new TextDecoder().decode(all);
  } else text = await res.text();
  const d = JSON.parse(text);
  Object.assign(M, {
    cols: d.cols, rows: d.rows, HEX: d.hex, S: d.hex / Math.sqrt(3), DY: 1.5 * d.hex / Math.sqrt(3),
    ctype: b64(d.ctype, Uint8Array), country: b64(d.country, Uint8Array), controller0: b64(d.controller, Uint8Array),
    region: b64(d.region, Uint16Array), district: b64(d.district, Uint16Array), terrain: b64(d.terrain, Uint8Array),
    pop: b64(d.pop, Uint32Array), flags: b64(d.flags, Uint8Array), countries: d.countries.map(countryOf), regions: d.regions,
    districts: d.districts, places: d.places, units0: d.units,
  });
  fitRules(M.HEX);
  M.wars0 = DATA.start.wars.map(w => [cidx(w.attacker), cidx(w.defender), w.day, w.why]).filter(w => w[0] >= 0 && w[1] >= 0);
  M.N = M.cols * M.rows; M.rim = new Uint8Array(M.N);   // rim: hexes next to land outside the map
  // neighbours (only playable)
  const N = M.N, nb = new Int32Array(N * 6).fill(-1);
  for (let i = 0; i < N; i++) {
    if (M.ctype[i] !== 2) continue;
    const r = (i / M.cols) | 0, c = i % M.cols;
    const D = (r & 1) ? [[0, 1], [1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1]] : [[0, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]];
    // order: E, SE, SW, W, NW, NE
    for (let k = 0; k < 6; k++) {
      const r2 = r + D[k][0], c2 = c + D[k][1];
      if (r2 < 0 || r2 >= M.rows || c2 < 0 || c2 >= M.cols) continue;
      const j = r2 * M.cols + c2;
      if (M.ctype[j] === 2) nb[i * 6 + k] = j; else if (M.ctype[j] === 1) M.rim[i] = 1;
    }
  }
  M.nb = nb;
  // any-sea neighbour flag already in flags bit0 (coastal); playable list
  const pl = []; for (let i = 0; i < N; i++) if (M.ctype[i] === 2) pl.push(i);
  M.playable = Int32Array.from(pl);
  // hex values for war score
  M.X = new Float64Array(N); M.Y = new Float64Array(N); for (let i = 0; i < N; i++) { M.X[i] = hx(i); M.Y[i] = hy(i); }   // centre of every hex
  M.value = new Float32Array(N);
  for (const i of pl) M.value[i] = STEP * STEP + Math.min(40, M.pop[i] / 60000) + (M.terrain[i] === 5 ? 4 : 0) + ((M.flags[i] & 4) ? 40 : 0);
  // terrain shares per country (home-ground bonus)
  M.tshare = M.countries.map(() => new Float32Array(6));
  for (const i of pl) M.tshare[M.country[i]][M.terrain[i]]++;
  M.countries.forEach((c, ci) => { const t = M.tshare[ci]; const s = t.reduce((a, b) => a + b, 0) || 1; for (let k = 0; k < 6; k++) t[k] /= s; });
  // place lookup for names
  M.placeAt = new Map();
  for (const p of M.places) { const o = M.placeAt.get(p.i); if (!o || o.p < p.p) M.placeAt.set(p.i, p); }
  M.colRGB = M.countries.map(c => hexRGB(c.col));
  M.baseCount = M.countries.length;
  // the map as it starts: play changes ports, reserves and country sizes, a new game or a load puts them back
  M.flags0 = M.flags.slice();
  for (const c of M.countries) { c.cap0 = c.cap; c.res0 = c.res; c.hexes0 = c.hexes; }
  return M;
}
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function hx(i) { const r = (i / M.cols) | 0, c = i % M.cols; return c * M.HEX + (r & 1) * M.HEX / 2; }
function hy(i) { return ((i / M.cols) | 0) * M.DY; }
function worldToHex(x, y) {
  const S = M.S;
  const qf = (Math.sqrt(3) / 3 * x - y / 3) / S, rf = (2 / 3 * y) / S;
  let X = qf, Z = rf, Y = -X - Z;
  let rx = Math.round(X), ry = Math.round(Y), rz = Math.round(Z);
  const dx = Math.abs(rx - X), dy = Math.abs(ry - Y), dz = Math.abs(rz - Z);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  const row = rz, col = rx + (rz - (rz & 1)) / 2;
  if (row < 0 || row >= M.rows || col < 0 || col >= M.cols) return -1;
  return row * M.cols + col;
}
function hexDist(a, b) { const dx = M.X[a] - M.X[b], dy = M.Y[a] - M.Y[b]; return Math.sqrt(dx * dx + dy * dy) / M.HEX; }
function hexName(i) {
  const p = M.placeAt.get(i); if (p) return p.n;
  const d = M.districts[M.district[i]]; return d ? d.n : '—';
}
function nearPlaceName(i) {
  const p = M.placeAt.get(i); if (p) return p.n;
  for (let k = 0; k < 6; k++) { const j = M.nb[i * 6 + k]; if (j >= 0 && M.placeAt.get(j)) return 'near ' + M.placeAt.get(j).n; }
  const d = M.districts[M.district[i]]; return d ? d.n + ' district' : 'open country';
}
const atPlace = h => { const n = nearPlaceName(h); return /^near /.test(n) ? n : 'in ' + n; };
function cname(c) { return M.countries[c] ? M.countries[c].n : '—'; }

/* ---------------------------------------------------------------- game state */
let G = null;          // the whole game state (serialisable)
function resetDynamic() {
  M.countries.length = M.baseCount; M.colRGB.length = M.baseCount; M.tshare.length = M.baseCount;
  for (const c of M.countries) { delete c.dynHex; if (c.n0) c.n = c.n0; c.res = c.res0; c.hexes = c.hexes0; }
  M.flags.set(M.flags0);
  // nothing from the game played before may leak into this one
  Day.drop(); Cities.plain();
  AI.lastAssign = {}; battles = new Map(); supplyAge.clear(); supplyCache = new Map(); supplyBuf.clear(); unitIndex = null; hexListsDirty();
  Pass.guests = new Set(); Pass._abroad = Pass._c = null; Causes._a = null;   // brigades abroad and the count of armies belong to one game
}
// seed: the number of the game. The same number gives the same game; without one it is drawn here, the only chance outside rnd()
function newGame(playerA3, diff, seed) {
  resetDynamic();
  seed = seed == null ? Math.floor(Math.random() * 4294967296) : seed >>> 0;
  G = {
    v: 1, day: 0, player: M.countries.findIndex(c => c.a3 === playerA3), diff: diff || 'normal', speed: 0,
    owner: Uint8Array.from(M.country), ctrl: Uint8Array.from(M.controller0), integ: new Uint8Array(M.N),
    occ: {},              // hex -> {c, d}
    units: [], armies: [], wars: [], nextId: 1, log: [],
    cs: M.countries.map((c, ci) => ({
      mp: 0, cas: 0, exh: 0, queue: [], train: null,
    })),
    seed, seed0: seed, created: Date.now(), msgSeen: {}, autoResearch: true, tv: 1, rv: SAVE_STEPS.map(s => s.name),
  };
  Timed.load(); Dmg.load(); News.load(); Res.load(); oldFronts();
  for (let i = 0; i < M.N; i++) G.integ[i] = M.ctype[i] === 2 ? 100 : 0;
  for (const w of M.wars0) G.wars.push({ a: w[0], b: w[1], start: w[2], ...(w[3] ? { causes: w[3].map(t => [t, 0]) } : {}) });
  const { start: ready, veterans } = DATA.rules.army;
  rebuildIndex();   // no more than STACK brigades in a hex from the first day on
  for (const u of M.units0) addUnit(u.c, u.t, u.h, { men: Math.round(TYPES[u.t].men * u.s), org: 1, exp: ready.experience, ent: ready.dugIn });
  // Russia and Ukraine have fought since 2022: veterans, worn, dug in
  for (const u of G.units) {
    const w = defOf(u.c).atWar; if (w) { u.exp = veterans.experience; u.ent = veterans.dugIn; u.men = Math.round(u.men * w.strength); }
  }
  M.countries.forEach((c, ci) => {
    const army = G.units.filter(u => u.c === ci).reduce((a, u) => a + u.men, 0);
    G.cs[ci].mp = Math.max(0, Math.round(c.pop * (defOf(ci).atWar ? veterans : ready).pool - army)) + Math.round(c.res * 0.3);
  });
  M.countries.forEach((c, ci) => { const w = defOf(ci).atWar; if (w) G.cs[ci].exh = w.exhaustion; });
  Local.reset(); if (typeof Peace !== 'undefined') Peace.reset();
  Econ.init(); Pol.init(); if (typeof Pass !== 'undefined') Pass.bases(); Soc.init(); Events.init();
  Ops.ensure(); Goals.ensure(); G.story = {};
  // pages can be opened before the first month
  if (typeof World2 !== 'undefined') World2.ensure(); if (typeof Parties !== 'undefined') Parties.ensure(); if (typeof Regime !== 'undefined') Regime.ensure();
  Learn.start(); Econ.monthly(true);   // calibrate output again now that unrest and sanctions exist, so starting GDP is the real one
  // the first budget is worked out now, so the Economy page is right before the first month ends
  { const keep = JSON.stringify(G.ec), seed = G.seed, world = JSON.stringify(G.world); Econ.monthly(); const L = G.ec.map(e => e && { last: e.last, growth: e.growth, rating: e.rating, rpRate: e.rpRate, merc: e.merc }); G.ec = JSON.parse(keep); G.seed = seed; G.world = JSON.parse(world); Trade.reset(); L.forEach((x, c) => { if (x) Object.assign(G.ec[c], x); }); }
  if (typeof World2 !== 'undefined') { World2.ranking(); }
  Army.start();
  logMsg('The game begins. Russia and Ukraine are at war; the rest of Europe is at peace, for now.', 'info');
  return G;
}
// "1 day", "12 days", "1 month": a number with its word
const daysTxt = d => { const n = Math.max(1, Math.ceil(d - 1e-6)); return n + (n === 1 ? ' day' : ' days'); }, monthsTxt = n => `${n} month${n === 1 ? '' : 's'}`;
const money = v => { const a = Math.abs(v); if (a < 0.0005) return '$0'; const s = v < 0 ? '−' : ''; return a >= 1000 ? s + '$' + (a / 1000).toFixed(2) + ' tn' : a >= 1 ? s + '$' + a.toFixed(a >= 100 ? 0 : 1) + ' bn' : s + '$' + Math.round(a * 1000) + ' m'; };
function cidx(a3) { return M.countries.findIndex(c => c.a3 === a3); }
function addUnit(c, t, h, o = {}) {
  const T = TYPES[t]; if (room(c, h) <= 0) { const n = nearestOwn(c, h); if (n >= 0) h = n; }
  const u = { id: G.nextId++, c, t, h, men: Math.min(o.men ?? T.men, T.men), org: (o.org ?? 1) * T.org, exp: o.exp ?? 0, ent: o.ent ?? 0,
    sup: 10, out: 0, ord: null, path: null, prog: 0, army: o.army ?? 0, sail: null, land: 0 };
  G.units.push(u); indexUnit(u); return u;
}
let unitIndex = null;   // hex -> [units], rebuilt each tick
function rebuildIndex() {
  unitIndex = new Map();
  for (const u of G.units) { if (u.sail) continue; let a = unitIndex.get(u.h); if (!a) unitIndex.set(u.h, a = []); a.push(u); }
}
const NOUNITS = [];     // the answer for every empty hex: read only
function uAt(h) { return (unitIndex && unitIndex.get(h)) || NOUNITS; }
// the index follows a brigade at once, so that nobody counts it twice, or not at all, on the same day
function unindexUnit(u) { const a = unitIndex && unitIndex.get(u.h); if (a && a.includes(u)) unitIndex.set(u.h, a.filter(x => x !== u)); }
function indexUnit(u) { if (!unitIndex || u.sail) return; const a = unitIndex.get(u.h); if (!a) unitIndex.set(u.h, [u]); else if (!a.includes(u)) a.push(u); }
function moveUnit(u, h) { unindexUnit(u); u.h = h; indexUnit(u); }
// places left for brigades of c in a hex
function room(c, h) { let n = STACK; for (const u of uAt(h)) if (u.c === c) n--; return n; }
// hexes by controller ('ctrl') or by owner ('owner'), always up to date. The map is compared with the last look, four hexes
// at a time, and only the lists of countries whose land changed are made again. The lists are read only.
const _land = {};
function landLists(key) {
  const a = G[key], n = M.countries.length; let L = _land[key];
  if (!L || L.a !== a || L.n !== n) {
    L = _land[key] = { a, n, copy: a.slice(), l: Array.from({ length: n }, () => []), b: [], v: L ? L.v + 1 : 1 };
    L.w = new Uint32Array(a.buffer, a.byteOffset, a.length >> 2); L.cw = new Uint32Array(L.copy.buffer, 0, a.length >> 2);
    for (const h of M.playable) { const x = L.l[a[h]]; if (x) x.push(h); }
    return L;
  }
  const w = L.w, cw = L.cw, c = L.copy; let hit = null;
  if (!_land.runs || _land.of !== M) { _land.of = M; const r = _land.runs = [], s = new Uint8Array(w.length + 1); for (const h of M.playable) s[h >> 2] = 1; for (let q = 0; q < s.length; q++) if (s[q] && !s[q - 1]) { let e = q; while (s[e]) e++; r.push(q, Math.min(e, w.length)); } }   // the sea never changes hands
  const r = _land.runs; for (let i = 0; i < r.length; i += 2) for (let q = r[i], e = r[i + 1]; q < e; q++) if (w[q] !== cw[q]) { hit = hit || new Uint8Array(256); for (let i = q * 4; i < q * 4 + 4; i++) if (a[i] !== c[i]) { hit[a[i]] = hit[c[i]] = 1; c[i] = a[i]; } }
  for (let i = w.length * 4; i < a.length; i++) if (a[i] !== c[i]) { hit = hit || new Uint8Array(256); hit[a[i]] = hit[c[i]] = 1; c[i] = a[i]; }
  if (hit) {
    L.v++;
    for (let k = 0; k < n; k++) if (hit[k]) { L.l[k] = []; L.b[k] = null; }
    for (const h of M.playable) if (hit[a[h]]) { const x = L.l[a[h]]; if (x) x.push(h); }
  }
  return L;
}
// hexes a country controls that touch land of somebody else, in map order. L: the result of landLists('ctrl')
function borderHexes(L, c) {
  if (!L.l[c]) return NOUNITS; if (L.b[c]) return L.b[c];
  const a = L.a, nb = M.nb, out = [];
  for (const i of L.l[c]) for (let k = i * 6, e = k + 6; k < e; k++) { const j = nb[k]; if (j >= 0 && a[j] !== c) { out.push(i); break; } }
  return (L.b[c] = out);
}
// the same lists as they were this morning: one picture for the whole day (made again when countries are added)
let _hl = { day: -1, g: null, n: 0, ctrl: [], own: [] };
function hexLists() {
  if (_hl.day === G.day && _hl.g === G && _hl.n === M.countries.length) return _hl;
  _hl = { day: G.day, g: G, n: M.countries.length, ctrl: landLists('ctrl').l.slice(), own: landLists('owner').l.slice() }; return _hl;
}
function ctrlHexes(c) { return hexLists().ctrl[c] || []; }
function ownHexes(c) { return hexLists().own[c] || []; }
function hexListsDirty() { _hl.day = -1; }
// the peacetime seat of government: losing it means the capital has fallen (the government may sit elsewhere for now)
function homeCap(c) { return G.caph && G.caph[c] != null ? G.caph[c] : M.countries[c].cap; }
function capFallen(c) { return G.ctrl[homeCap(c)] !== c; }
// share of a country's land (by value) held by anyone it is at war with
function lostShare(c) { let v = 0, l = 0; for (const h of M.playable) if (G.owner[h] === c) { v += M.value[h]; const k = G.ctrl[h]; if (k !== c && atWar(c, k)) l += M.value[h]; } return v ? l / v : 0; }

/* ---------------------------------------------------------------- wars */
function atWar(a, b) {
  if (a === b || a === 255 || b === 255) return false;
  for (const w of G.wars) if ((w.a === a && w.b === b) || (w.a === b && w.b === a)) return true;
  return false;
}
const hexesTxt = n => `${n} hex${n === 1 ? '' : 'es'}`;
function enemiesOf(c) { const e = []; for (const w of G.wars) { if (w.a === c) e.push(w.b); else if (w.b === c) e.push(w.a); } return e; }
// at war, and no ceasefire holds between them (talks.js)
function fights(a, b) { return atWar(a, b) && !(typeof Cease !== 'undefined' && Cease.on(a, b)); }
function findWar(a, b) { return G.wars.find(w => (w.a === a && w.b === b) || (w.a === b && w.b === a)); }

/* ---------------------------------------------------------------- movement rules and paths */
// a country whose land is open to our brigades: an ally, or one that granted passage
function friendly(c, k) { return typeof Pass !== 'undefined' && Pass.ok(c, k); }
function canEnter(c, h) {
  if (h < 0 || M.ctype[h] !== 2) return false;
  const k = G.ctrl[h];
  return k === c || friendly(c, k) || fights(c, k);
}
// a heap of hexes, the one with the smallest number comes first
class Heap {
  constructor() { this.p = []; this.v = []; }
  push(p, v) { const P = this.p, V = this.v; let i = P.length; P.push(p); V.push(v); while (i > 0) { const j = (i - 1) >> 1; if (P[j] <= p) break; P[i] = P[j]; V[i] = V[j]; i = j; } P[i] = p; V[i] = v; }
  pop() { const P = this.p, V = this.v, top = V[0], p = P.pop(), v = V.pop(), n = P.length; if (n) { let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i, q = p; if (l < n && P[l] < q) { m = l; q = P[l]; } if (r < n && P[r] < q) m = r; if (m === i) break; P[i] = P[m]; V[i] = V[m]; i = m; } P[i] = p; V[i] = v; } return top; }
  clear() { this.p.length = 0; this.v.length = 0; }
  get size() { return this.p.length; }
}
let _fp = null;   // work space of findPath, kept between calls: cost so far, where from, and in which search a hex was seen
// A* path for country c from a to b. Through own, friendly and enemy (at war) hexes; ownOnly: true = no enemy hexes, 'home' = only our own. Returns array of hexes (excluding a) or null.
function findPath(c, a, b, maxNodes = 40000, ownOnly = false) {
  if (a === b) return [];
  if (!canEnter(c, b)) return null;
  if (!_fp || _fp.g.length !== M.N) _fp = { g: new Float64Array(M.N), came: new Int32Array(M.N), seen: new Uint32Array(M.N), run: 0, open: new Heap(), cost: new Float64Array(256 * 8) };
  const { g, came, seen, open, cost } = _fp, run = ++_fp.run, ctrl = G.ctrl, nb = M.nb, ter = M.terrain, X = M.X, Y = M.Y, bx = X[b], by = Y[b], HEX = M.HEX;
  // price of a step by who holds the land and the terrain; 0: closed to us
  cost.fill(0); let foe = null;
  for (let k = 0; k < NC(); k++) {
    const own = k === c, fr = !own && friendly(c, k), en = !own && !fr && fights(c, k); if (!own && !fr && !en) continue;
    if (ownOnly && (en || (fr && ownOnly === 'home'))) { (foe = foe || []).push(k); continue; }
    for (let t = 0; t < 6; t++) cost[k * 8 + t] = TERRAIN[t].cost + (en ? 1.5 : fr ? 0.2 : 0);
  }
  // land we may not cross can still be the goal itself
  const kb = ctrl[b], goal = foe && foe.includes(kb) ? TERRAIN[ter[b]].cost + (friendly(c, kb) ? 0.2 : 1.5) : 0;
  open.clear(); g[a] = 0; seen[a] = run; open.push(hexDist(a, b), a); let n = 0, found = false;
  while (open.size) {
    const cur = open.pop();
    if (cur === b) break;
    if (++n > maxNodes) return null;
    const gc = g[cur];
    for (let k = cur * 6, e = k + 6; k < e; k++) {
      const j = nb[k]; if (j < 0) continue;
      let w = cost[ctrl[j] * 8 + ter[j]]; if (w === 0) { if (j !== b || goal === 0) continue; w = goal; }
      const ng = gc + w;
      if (seen[j] !== run || ng < g[j]) { seen[j] = run; g[j] = ng; came[j] = cur; if (j === b) found = true; const dx = X[j] - bx, dy = Y[j] - by; open.push(ng + Math.sqrt(dx * dx + dy * dy) / HEX, j); }
    }
  }
  if (!found) return null;
  const p = []; let x = b; while (x !== a) { p.push(x); x = came[x]; } p.reverse(); return p;
}

/* ---------------------------------------------------------------- supply */
// per-country distance (in terrain-cost units) from a supply hub through own-controlled hexes
let SUPPLY_RANGE;          // in quarter terrain-cost units; home land moves supply almost freely (roads and rail)
let supplyCache = new Map();   // c -> Uint8Array dist (255 = none)
function supplyRange(c) { return Math.round(SUPPLY_RANGE * (1 + (G.ec ? techFx(c, 'supply') + 0.1 * planRamp(c, 'infra') : 0))); }
const supplyBuf = new Map();
let ENCLAVE;               // how far goods have come when they reach us through a neutral neighbour
const NOHOSTS = [];
// Taken land: supply moves slowly at first, then the roads are repaired. G.tk: the day a hex changed hands; without a day its roads are whole
let ROADS;                 // days until the first and the last repair
let STEPS;                 // a step through land that is not really ours, in quarters: STEPS[roads][terrain]
function roads(h) { const t = G.tk[h]; if (t === undefined) return 1; const d = G.day - t; return d < ROADS[0] ? 4 : d < ROADS[1] ? 2 : 1; }
// days until the roads of a hex get better, 0: nothing left to repair
function roadWait(h) { const t = G.tk[h]; if (t === undefined) return 0; const d = G.day - t; return d < ROADS[0] ? ROADS[0] - d : d < ROADS[1] ? ROADS[1] - d : 0; }
// land held by somebody else when the game starts, or when an older save is opened, counts as taken a month ago
function oldFronts() { G.tk = {}; G.sto = {}; G.stoD = {}; for (const h of M.playable) if (G.ctrl[h] !== G.owner[h]) G.tk[h] = G.day - 30; }

// Surrounded: a connected area we hold, smaller than POCKET, without a port, that touches only land of our enemies. A neutral or
// friendly neighbour, or land outside the map, lets goods through. Its cities live on their stores: G.sto[hex] = [days left, surrounded now]
let POCKET, STORES;        // STORES: days of stores of a city, and of the seat of government or a city of 500,000
fromData(({ rules: { supply: S } }) => { ({ roads: ROADS, stores: STORES } = S); STEPS = [0, 1, 2, 3, 4].map(r => Uint8Array.from(TERRAIN, t => Math.max(1, Math.round(t.cost * r)))); });
const isHub = (c, h) => M.terrain[h] === 5 || (M.flags[h] & 4) !== 0 || h === M.countries[c].cap;
const maxStores = (c, h) => h === M.countries[c].cap || M.pop[h] >= 500000 ? STORES[1] : STORES[0];
// days of stores left in a surrounded city, or -1 when goods get through
function stores(h) { const s = G.sto[h]; return s && s[1] ? Math.ceil(s[0]) : -1; }
let _seen = null;
// counts the stores of c down, or fills them again two days a day, and returns the cities whose stores are empty
function pocketStores(c, open, ownPort) {
  const foes = enemiesOf(c); if (!foes.length) return null;
  const dt = Math.max(0, Math.min(10, G.day - (G.stoD[c] ?? G.day))); G.stoD[c] = G.day;
  if (!_seen || _seen.length !== M.N) _seen = new Uint8Array(M.N); const seen = _seen.fill(0);   // 1: open area, 2: surrounded, 3: being looked at
  const nb = M.nb, ctrl = G.ctrl, foe = new Uint8Array(256); for (const e of foes) foe[e] = 1; let dry = null;
  for (const s of ctrlHexes(c)) {
    if (seen[s] || ctrl[s] !== c || !isHub(c, s)) continue;
    const q = [s], ring = new Set(); seen[s] = 3; let free = false;
    for (let i = 0; i < q.length && !free; i++) {
      const h = q[i]; if (q.length >= POCKET || M.rim[h] || ((M.flags[h] & 2) && (G.owner[h] === ctrl[h] || ownPort))) { free = true; break; }
      for (let k = h * 6, e = k + 6; k < e; k++) {
        const j = nb[k]; if (j < 0 || seen[j] === 3) continue; const o = ctrl[j];
        if (!open[o]) { if (!foe[o]) { free = true; break; } ring.add(o); continue; }
        if (seen[j] === 1) { free = true; break; }
        seen[j] = 3; q.push(j);
      }
    }
    for (const h of q) seen[h] = free ? 1 : 2;
    let told = false;
    for (const h of q) if (ctrl[h] === c && isHub(c, h)) {
      const max = maxStores(c, h), was = G.sto[h];
      if (free) { if (was) { was[0] += 2 * dt; was[1] = 0; if (was[0] >= max) delete G.sto[h]; } continue; }
      const now = G.sto[h] = [Math.max(0, (was ? was[0] : max) - dt), 1]; if (now[0] <= 0) (dry = dry || new Set()).add(h);
      if (!told && storesNews(c, h, ring, was, now[0])) told = true;   // one message for the whole area
    }
  }
  return dry;
}
function supplyHosts(c) { return typeof Pass !== 'undefined' && G.dip && Pass.abroad(c) ? Pass.roads(c) : NOHOSTS; }
// a hex where our brigades came ashore, G.beach: { hex: country }. Ships bring supply over it, for a short way inland, as long as we have a port of our own
function beaches(c) { const l = []; for (const h in G.beach || {}) if (G.beach[h] === c && G.ctrl[h] === c) l.push(+h); return l; }
function hasPort(c) { return ctrlHexes(c).some(h => (M.flags[h] & 2) && G.owner[h] === c && G.ctrl[h] === c); }
function computeSupply(c) {
  const N = M.N; let dist = supplyBuf.get(c); if (!dist || dist.length !== N) { dist = new Uint8Array(N); supplyBuf.set(c, dist); } dist.fill(255);
  const buckets = []; const put = (d, h) => { (buckets[d] || (buckets[d] = [])).push(h); };
  // friends' cities and roads carry supply too, for a country with brigades abroad
  const road = supplyHosts(c), open = new Uint8Array(256); open[c] = 1; for (const k of road) open[k] = 1;
  for (const k of road) for (const i of ctrlHexes(k)) if (G.ctrl[i] === k && G.owner[i] === k && (M.terrain[i] === 5 || (M.flags[i] & 6))) { dist[i] = 0; put(0, i); }
  // a captured port brings supply as long as we also hold a port of our own; a surrounded city only while its stores last
  const ownPort = hasPort(c), dry = pocketStores(c, open, ownPort);
  for (const i of ctrlHexes(c)) {
    if (G.ctrl[i] !== c || !(isHub(c, i) ? !dry || !dry.has(i) : (M.flags[i] & 2) && (G.owner[i] === c || ownPort))) continue;
    if (G.owner[i] === c || G.integ[i] > 30) { dist[i] = 0; put(0, i); }
  }
  if (ownPort) for (const h of beaches(c)) { const d = Math.max(0, supplyRange(c) - SEAV.beach.supply); if (d < dist[h]) { dist[h] = d; put(d, h); } }
  const nb = M.nb, ctrl = G.ctrl, owner = G.owner, integ = G.integ, ter = M.terrain;
  const spread = from => { for (let d = from; d < buckets.length; d++) { const B = buckets[d]; if (B) for (let q = 0; q < B.length; q++) {
    const cur = B[q]; if (d > dist[cur]) continue;
    for (let k = cur * 6, e = k + 6; k < e; k++) {
      const j = nb[k]; if (j < 0 || dist[j] <= d + 1) continue;   // a step costs at least 1
      const w = ctrl[j]; if (!open[w]) continue;
      const o = owner[j], q = Math.min(254, d + (o === w && (o !== c || integ[j] >= 50) ? 1 : STEPS[roads(j)][ter[j]]));
      if (q < dist[j]) { dist[j] = q; put(q, j); }
    }
  } } };
  spread(0);
  // land of our own that no road of ours reaches (an enclave after a peace) gets its goods through a neighbour that is not at war with us,
  // or over the outer border of the map
  { let more = false; for (const i of ctrlHexes(c)) if (dist[i] === 255 && ctrl[i] === c && owner[i] === c && !(dry && dry.has(i))) for (let k = i * 6, e = k + 6; k < e; k++) { const j = nb[k]; if (j < 0 ? M.rim[i] : ctrl[j] !== c && ctrl[j] !== 255 && !atWar(c, ctrl[j])) { dist[i] = ENCLAVE; put(ENCLAVE, i); more = true; break; } }
    if (more) spread(ENCLAVE); }
  supplyCache.set(c, dist);
  return dist;
}
function inSupply(c, h, range = -1) {   // range: supplyRange(c), when the caller knows it already
  // brigades based in a friendly foreign country (not at war with it) are supplied by the host
  const k = G.ctrl[h]; if (k !== c && !atWar(c, k)) return true;
  let d = supplyCache.get(c);
  if (!d) { if (!enemiesOf(c).length && c !== G.player) return true; d = computeSupply(c); }
  if (range < 0) range = supplyRange(c);
  if (d[h] <= range) return true;
  for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && d[j] <= range - 4) return true; }
  return false;
}

// would brigades of c be in supply in this enemy hex on the day they take it?
function wouldSupply(c, h) {
  const near = k => { const j = M.nb[h * 6 + k]; return j >= 0 && (G.ctrl[j] === c || friendly(c, G.ctrl[j])) ? j : -1; };
  // a city or a port brings its own supply, as long as the road to it is open
  if ((isHub(c, h) || ((M.flags[h] & 2) && hasPort(c))) && (G.owner[h] === c || G.integ[h] > 30)) { for (let k = 0; k < 6; k++) { const j = near(k); if (j >= 0 && inSupply(c, j)) return true; } return false; }
  const d = supplyCache.get(c) || computeSupply(c); let b = 255; for (let k = 0; k < 6; k++) { const j = near(k); if (j >= 0) { if (G.ctrl[j] !== c && d[j] === 255) return true; if (d[j] < b) b = d[j]; } }
  return b + Math.min(4, G.owner[h] === c && G.integ[h] >= 50 ? 1 : STEPS[4][M.terrain[h]]) <= supplyRange(c);   // the same limits as in inSupply
}
// which road holds up the supply for this enemy hex: { h, days until it gets better }, or null
function supplyWait(c, h) {
  const d = supplyCache.get(c) || computeSupply(c), next = x => { let b = -1; for (let k = 0; k < 6; k++) { const j = M.nb[x * 6 + k]; if (j >= 0 && d[j] < 255 && (b < 0 || d[j] < d[b])) b = j; } return b; };
  let best = null, x = next(h); for (let i = 0; i < 80 && x >= 0 && d[x] > 0; i++) { const w = G.owner[x] === c && G.integ[x] >= 50 ? 0 : roadWait(x); if (w > 0 && (!best || w < best.days)) best = { h: x, days: w }; const n = next(x); if (n < 0 || d[n] >= d[x]) break; x = n; }
  return best;
}

/* ---------------------------------------------------------------- dates, log */
function dateOf(day) { const d = new Date(Date.UTC(START.y, START.m, START.d)); d.setUTCDate(d.getUTCDate() + day); return d; }
function dateStr(day) { const d = dateOf(day); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
function logMsg(text, kind = 'info', hex = -1) {
  G.log.unshift({ d: G.day, t: text, k: kind, h: hex });
  if (G.log.length > 300) G.log.length = 300;
  if (typeof UI !== 'undefined' && UI.onLog) UI.onLog(G.log[0]);
}

// Whole points from a monthly gain with a fraction: 2.2 a month gives 2 points in some months and 3 in others, exact over time.
// For everything that is kept as a whole number (integration, shares of cultures) and grows on the 1st of the month
function part(v) { const d = dateOf(G.day), m = d.getUTCFullYear() * 12 + d.getUTCMonth() + 1; return Math.floor(v * m + 1e-6) - Math.floor(v * (m - 1) + 1e-6); }

/* ---------------------------------------------------------------- random */
function rnd() { // deterministic-ish LCG on G.seed
  G.seed = (G.seed * 1664525 + 1013904223) >>> 0; return G.seed / 4294967296;
}
// a number from 0 to 1 that belongs to a seed, for a draw at the start that must not move the row of rnd()
function seedShare(s) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0; s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0; return ((s ^ (s >>> 15)) >>> 0) / 4294967296; }

/* ---------------------------------------------------------------- save format */
function u8b64(u) { let s = ''; const CH = 0x8000; for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH)); return btoa(s); }
const TA = { Uint8Array, Uint16Array, Int16Array, Uint32Array, Float32Array, Int32Array, Int8Array };
function taReplacer(k, v) {
  for (const n in TA) if (v instanceof TA[n]) return { __t: n, b: u8b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  if (v instanceof Map) return { __m: [...v.entries()] };
  return v;
}
function taReviver(k, v) {
  if (v && typeof v === 'object' && v.__t && TA[v.__t]) {
    const bin = atob(v.b); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new TA[v.__t](u.buffer);
  }
  if (v && typeof v === 'object' && v.__m) return new Map(v.__m);
  return v;
}
// a programme knows all its hexes, for a big country thousands: in a save each is kept as the step from the one before
const steps = l => l.map((h, i) => i ? h - l[i - 1] : h), unsteps = l => { let s = 0; return l.map(d => s += d); };
function serialize() {
  const o = Object.assign({}, G);
  o.units = G.units.map(u => [u.id, u.c, TYPE_KEYS.indexOf(u.t), u.h, Math.round(u.men), +u.org.toFixed(2), +u.exp.toFixed(3), +u.ent.toFixed(3),
    +u.sup.toFixed(1), u.out, u.ord, u.path, +u.prog.toFixed(3), u.army, u.sail, u.land, u.merc || 0, u.tx || 0, u.ret ?? null, u.dis ?? null, u.landing ? 1 : 0, u.rest || 0, u.goal ?? null, u.back ?? null, u.res || 0, u.gd || 0, u.old || 0]);
  o.bat = [...battles];
  o.tk = {}; for (const h in G.tk) if (G.day - G.tk[h] < ROADS[1]) o.tk[h] = G.tk[h];   // land whose roads are whole again needs no day
  o.ec = G.ec.map(e => e && e.progs && e.progs.length ? Object.assign({}, e, { progs: e.progs.map(p => p.hexes ? Object.assign({}, p, { hexes: undefined, hx: steps(p.hexes) }) : p) }) : e);
  o.v = 2;
  // large per-hex float arrays are stored for playable hexes only
  const pk = a => { const out = new Float32Array(M.playable.length); for (let k = 0; k < M.playable.length; k++) out[k] = a[M.playable[k]]; return out; };
  if (G.hm) o.hm = pk(G.hm); if (G.pop) o.pop = pk(G.pop); o.pk = 1;
  return JSON.stringify(o, taReplacer);
}
function deserialize(s) {
  const o = JSON.parse(s, taReviver);
  const dec = (x) => { const bin = atob(x); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  if (typeof o.owner === 'string') { o.owner = dec(o.owner); if (o.owner.length !== M.N) throw new Error('a game of another map'); o.ctrl = dec(o.ctrl); o.integ = dec(o.integ); }
  if (o.pk) { const un = a => { const out = new Float32Array(M.N); for (let k = 0; k < M.playable.length; k++) out[M.playable[k]] = a[k]; return out; }; if (o.hm) o.hm = un(o.hm); if (o.pop) o.pop = un(o.pop); delete o.pk; }
  for (const e of o.ec || []) for (const p of (e && e.progs) || []) if (p.hx) { p.hexes = unsteps(p.hx); delete p.hx; }
  o.units = o.units.map(a => ({ id: a[0], c: a[1], t: TYPE_KEYS[a[2]], h: a[3], men: a[4], org: a[5], exp: a[6], ent: a[7], sup: a[8], out: a[9],
    ord: a[10], path: a[11], prog: a[12], army: a[13], sail: a[14], land: a[15], merc: a[16] || 0, tx: a[17] || null, ret: a[18] ?? null, dis: a[19] ?? null, landing: !!a[20], rest: a[21] || 0, goal: a[22] ?? undefined, back: a[23] ?? null, res: a[24] || 0, gd: a[25] || 0, ...(a[26] ? { old: 1 } : {}) }));
  return o;
}
// One-time changes to saves from older versions. Each is a step with a name, written in the file it belongs to:
//   saveStep('sanctions', () => { ... });
// A step runs once for each save, after everything else is loaded, in the order of the files. G.rv keeps the names of the steps
// a save has had; a new game starts with all of them. On the day of loading nothing on the screen may jump.
const SAVE_STEPS = [];
function saveStep(name, run) { SAVE_STEPS.push({ name, run }); }
function updateSave() {
  G.rv = G.rv || []; const todo = SAVE_STEPS.filter(s => !G.rv.includes(s.name)); if (!todo.length) return 0;
  Save.keepOld();   // first of all: the old save stays on the phone as it was
  for (const s of todo) { try { s.run(); } catch (e) { console.error('save step ' + s.name, e); } G.rv.push(s.name); }
  return todo.length;
}
saveStep('roads', () => { if (!G.tk) oldFronts(); });
// after loading a save: rebuild dynamic countries and fill in systems missing from older saves
function afterLoad() {
  resetDynamic();
  Timed.load(); Dmg.load(); News.load(); Res.load();
  if (G.extraC && G.extraC.length) restoreExtraCountries();
  Found.load();
  if (!G.ec) Econ.init();
  if (!G.dip) Pol.init();
  if (!G.so) Soc.init();
  if (!G.ev) Events.init();
  if (!G.pop) G.pop = Float32Array.from(M.pop); Line.build();
  // ports built and reserves called up in this game
  for (const p of G.projects || []) if (p.kind === 'port') M.flags[p.h] |= 2;
  for (const c in G.resUsed || {}) if (M.countries[+c]) M.countries[+c].res = Math.max(0, M.countries[+c].res0 - G.resUsed[c]);
  // older saves: every brigade had 4,000 men
  if (!G.tv) { G.tv = 1; for (const u of G.units) u.men = Math.min(fullMen(u), u.men * fullMen(u) / MEN); }
  if (typeof Nation !== 'undefined') Nation.heal();
  if (typeof Pass !== 'undefined') { Pass.dirty(); Pass.guests = new Set(); Pass.list(); }
  if (G.bat) { battles = new Map(G.bat); delete G.bat; }
  Events.ensure(); Ops.ensure(); Goals.ensure(); Local.load(); Cities.apply(); if (typeof Peace !== 'undefined') Peace.load(); if (typeof World2 !== 'undefined') World2.ensure();
  // older saves: party leaders with names
  for (let c = 0; c < NC(); c++) {
    const p = G.pol && G.pol[c]; if (!p) continue; const real = M.countries[c].w.leaders;
    p.parties.forEach((x, i) => { if (x.n === 'Others' || x.ln) return; x.ln = real[x.n] ?? (i === p.lead && !/^Leader of /.test(p.leader.n) ? p.leader.n : makeName(c)); });
    if (/^Leader of /.test(p.leader.n)) p.leader.n = (p.parties[p.lead] || {}).ln || makeName(c);
  }
  updateSave();
}
async function packString(s) {
  try {
    if (typeof CompressionStream === 'undefined') return 'J' + s;
    const cs = new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(cs).arrayBuffer());
    return 'Z' + u8b64(buf);
  } catch (e) { return 'J' + s; }
}
async function unpackString(p) {
  if (p[0] === 'J') return p.slice(1);
  const bin = atob(p.slice(1)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const ds = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(ds).text();
}
const SAVE_KEY = STORE + '-save-v1', OLD_KEY = STORE + '-save-old';
const Save = {
  db: null, uid: null, cloudState: 'connecting', lastCloud: 0, lastLocal: 0, busy: false,
  async init() {
    try {
      if (!window.claude || !window.claude.use) { this.cloudState = 'off'; return; }
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) { this.cloudState = 'off'; UI.refreshSaveState(); return; }
      this.uid = await user.id(); this.db = db; this.cloudState = 'ready'; UI.refreshSaveState();
    } catch (e) { this.cloudState = 'off'; UI.refreshSaveState(); }
  },
  // a save belongs to the map it was made on, known by the size of its hexes. Version 2.0 brought hexes of 30 km: older games end there
  fits: rec => rec.map === M.HEX,
  // takes the games of an older map off the phone. Says whether there was one
  dropOld() { let was = false; for (const [k, r] of [[SAVE_KEY, this.readLocal()], [OLD_KEY, this.readOld()]]) if (r && !this.fits(r)) { was = true; try { localStorage.removeItem(k); } catch (e) { } } return was; },
  docRef() { return this.db.doc('data/users/' + this.uid + '/save-main'); },
  async readCloud() {
    if (!this.db) return null;
    try {
      const snap = await withTimeout(this.docRef().get(), 10000);
      if (!snap || !snap.exists) return null; const r = snap.data(); return this.fits(r) ? r : null;
    } catch (e) { return null; }
  },
  readLocal() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  // the save as it was before the first change by a newer version, one for each game
  from: null,   // the save that is being opened
  keepOld() {
    const rec = this.from || this.readLocal(), was = this.readOld(); if (!rec || (was && was.game === G.created)) return;
    try { localStorage.setItem(OLD_KEY, JSON.stringify(Object.assign({}, rec, { game: G.created }))); } catch (e) { }
  },
  readOld() { try { const s = localStorage.getItem(OLD_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  async save(opts = {}) {
    if (!G) return;
    // a save asked for while another is being made runs right after it, so the newest state is never lost. Who asked waits for that one; who wants it only on the phone does not wait for the account
    if (this.busy) {
      const a = this.again || (this.again = { cloud: false, here: [] }); if (opts.cloud === false) return new Promise(r => a.here.push(r));
      a.cloud = true; return this.next || (this.next = new Promise(r => { this.nextDone = r; }));
    }
    this.busy = true; let cloud = null;
    try {
      const rec = { t: Date.now(), day: G.day, player: G.player, name: cname(G.player), spec: G.spec, diff: G.diff, map: M.HEX }; rec.data = await packString(serialize());   // the game can be left while it is packed
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(rec)); this.lastLocal = rec.t; } catch (e) { }
      lastSnapshot = rec; this.savedDay = rec.day; if (this.db && opts.cloud !== false) cloud = this.send(rec);
    } finally { this.busy = false; UI.refreshSaveState(); for (const r of opts.here || []) r();
      if (this.again) { const o = this.again, f = this.nextDone, end = () => { for (const r of o.here) r(); if (f) f(); }; this.again = this.next = this.nextDone = null; this.save(o).then(end, end); } }
    await cloud;
  },
  // To the account, one after the other. While one is on its way, only the newest of the others waits. The save on the phone never waits for the account
  send(rec) {
    this.toSend = rec;
    return this.sending || (this.sending = (async () => {
      while (this.toSend) {
        const r = this.toSend; this.toSend = null;
        try { await withTimeout(this.docRef().set(r), 15000); this.lastCloud = r.t; this.cloudState = 'ready'; }
        catch (e) { this.cloudState = navigator.onLine === false ? 'offline' : 'error'; }
      }
      this.sending = null; UI.refreshSaveState();
    })());
  },
  async clear() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    if (this.db) { try { await withTimeout(this.docRef().delete(), 8000); } catch (e) { } }
  },
};
let lastSnapshot = null;
function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
