/* Europe 2026: the ways of trade, and the straits (version 5.0). Goods go through countries and over seas. A war, sanctions, an embargo or a closed strait
   can stand in the way; then they go around, which costs more, or not at all. Who holds the town at a strait decides who may pass: ships with goods and brigades.
   G.dip.close: [[who, strait, for whom, 1 = goods only and for a toll, 2 = closed, since]]. All numbers: data/trade.json */
'use strict';

/* ---------------------------------------------------------------- the straits */
const Strait = {
  keys: () => Object.keys(TRADEV.straits), name: s => TRADEV.straits[s].n, short: s => TRADEV.straits[s].short,
  // the towns beside it: [hexes]
  at(s) {
    const C = this._at && this._at.m === M.ctype ? this._at : (this._at = { m: M.ctype }); if (C[s]) return C[s]; const V = TRADEV.straits[s], l = V.at.map(n => (M.places.find(p => Cities.old(p) === n) || {}).i).filter(h => h != null);
    if (V.across && l.length) { const o = M.countries.findIndex(c => c.a3 === V.across); let b = -1, bd = 1e9; for (const h of M.playable) if (M.country[h] === o) { const d = hexDist(h, l[0]); if (d < bd) { bd = d; b = h; } } if (b >= 0) l.push(b); } return C[s] = l;
  },
  holders(s) { return [...new Set(this.at(s).map(h => G.ctrl[h]))].filter(c => G.ec[c]); },
  of(c) { return this.keys().filter(s => this.holders(s).includes(c)); },
  list() { return (G.dip && G.dip.close) || []; },
  // what h, who holds it, does with the ships of t: 0 open, 1 limited, 2 closed. In a war it is closed to the enemy
  rule(h, s, t) { if (atWar(h, t)) return 2; const x = this.list().find(y => y[0] === h && y[1] === s && y[2] === t); return x ? x[3] : 0; },
  // the same for the strait: the strictest of those who hold it. Who holds a side himself always passes
  state(s, t) { const H = this.holders(s); if (H.includes(t)) return 0; let v = 0; for (const h of H) v = Math.max(v, this.rule(h, s, t)); return v; },
  who(s, t) { return this.holders(s).filter(h => this.rule(h, s, t)); },
  // no brigades for t: closed, or for goods only
  sig(t = -1) { const l = []; for (const s of this.keys()) { const H = this.holders(s); l.push(H.join('+')); if (t >= 0) l.push(this.state(s, t)); } return l.join(); },
  // the sea hexes of a strait, and links over water narrower than a hex. Brigades to which it is closed cannot cross them
  hexes(s) {
    const C = this._hx && this._hx.m === M.ctype ? this._hx : (this._hx = { m: M.ctype }); if (C[s]) return C[s]; const net = Sea.net(), set = new Set(), T = this.at(s), V = TRADEV.straits[s];
    if (['turk', 'danish', 'kerch'].includes(s)) { const r = s === 'turk' ? 9 : 5; for (const [a, l] of net.link) for (const [b] of l) if (T.some(h => hexDist(h, a) <= r || hexDist(h, b) <= r) && Ways.seaOf(a) !== Ways.seaOf(b)) { set.add(a); set.add(b); } }
    else if (T.length) { const g = T[0], d = V.across && T[1] != null ? hexDist(g, T[1]) : 3.2; for (const h of Sea.ring0(g, 4)) if (M.ctype[h] === 0 && hexDist(h, g) <= d && (T[1] == null || hexDist(h, T[1]) <= d) && (V.across || M.Y[h] >= M.Y[g] - M.HEX * 0.6 && Math.abs(M.X[h] - M.X[g]) < M.HEX * 0.9)) set.add(h); }
    return C[s] = set;
  },
  // what brigades of c cannot cross, or null
  wall(c) { if (!G || !G.dip || c < 0) return null; let w = null; for (const s of this.keys()) if (this.state(s, c)) { w = w || new Set(); for (const h of this.hexes(s)) w.add(h); } return w; },

  /* ------------------------------------------------ opening and closing */
  promised(h, s, t) { return Deal.list().find(D => D.l.some(i => i.k === 'strait' && i.f === h && i.t === t && i.s === s && i.until > G.day)); },
  owes(h, s, x) { return Deal.list().find(D => D.l.some(i => i.k === 'shut' && i.f === h && i.x === x && i.s === s && i.until > G.day)); },
  // h decides: v 0 to 2. o.deal: because a deal says so
  set(h, s, t, v, o = {}) {
    const d = G.dip, was = this.rule(h, s, t), V = TRADEV.strait; if (was === v || atWar(h, t)) return false; d.close = this.list().filter(x => !(x[0] === h && x[1] === s && x[2] === t)); if (v) d.close.push([h, s, t, v, G.day]);
    if (!o.deal) { const D = v > was ? this.promised(h, s, t) : this.owes(h, s, t); if (D) Deal.break(h, D, v ? 'the strait is closed again' : 'the strait is open again'); }
    const X = [null, V.limit, V.close]; if (v > was) { Pol.addRel(h, t, X[v].relations - (was ? X[was].relations : 0), 0, v === 2 ? 'Strait closed' : 'Strait limited'); tense(X[v].tension); } else Pol.addRel(h, t, v ? V.open / 2 : V.open, 0, 'Strait open again'); Sea._r.clear(); return true;
  },
  // what $bn a year of trade of c goes through this strait
  through(s, c, q = Trade.now()) { if (!q) return 0; const T = q.thr || (q.thr = this.flows(q)); return T[s][c] || 0; },
  flows(q) { const T = {}, V = Trade.tab(q).V, n = q.n; for (const s of this.keys()) T[s] = new Float64Array(n); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const v = V[j * q.m + i]; if (v) for (const s of Ways.straits(j === n ? -1 : j, i === n ? -1 : i)) { if (j < n) T[s][j] += v; if (i < n) T[s][i] += v; } } return T; },
  // percent of its output that c loses when h closes it, against an open strait. Negative: it wins
  hurt(h, s, c) { const set = v => d => { d.close = d.close.filter(x => !(x[0] === h && x[1] === s && x[2] === c)); if (v) d.close.push([h, s, c, v, G.day]); }; return Trade.loss(c, Trade.whatIf(set(2)), Trade.whatIf(set(0))); },
  text: v => ['open', 'goods only, for a toll', 'closed'][v],

  /* ------------------------------------------------ computer countries: who gets it closed, and why. [[text, points]] */
  why(h, s, t) {
    const V = TRADEV.strait.ai, L = [], add = points(L), Tn = cname(t), r = Pol.rel(h, t); add('A closed strait costs money and friends', -V.start); add(r < 0 ? `It dislikes ${Tn}` : `It likes ${Tn}`, -r * V.relations); const mates = enemiesOf(t).filter(k => isState(k) && Pol.allied(h, k)); if (mates.length) add(`${Tn} fights its ally ${cname(mates[0])}`, V.enemy); if (Pol.sanctions(h, t)) add(`It has sanctions on ${Tn}`, V.sanctions); if (Pol.sanctions(t, h)) add(`${Tn} has sanctions on it`, V.sanctions);
    if (Tariff.has(t, h)) add(`${Tn} stops goods for it`, V.back); add(`Trade with ${Tn}`, -100 * Trade.between(h, t) / G.ec[h].gdp * V.income); if (Causes.seen(h, t) > Causes.power(h) * 1.2) add(`It fears ${Tn}`, -V.fear); if (this.owes(h, s, t)) add('It promised to close it', 30); if (this.promised(h, s, t)) add('It gave its word', -40); return L;
  },
  // once a month. Nobody closes a strait that the other one does not need
  monthly() {
    const P = G.player; if (!G.dip) return; if (G.dip.close) G.dip.close = G.dip.close.filter(x => G.ec[x[0]] && G.ec[x[2]] && this.holders(x[1]).includes(x[0]));
    for (const s of this.keys()) for (const h of this.holders(s)) { if (h === P || !isState(h)) continue; for (let t = 0; t < NC(); t++) { if (t === h || !isState(t) || atWar(h, t)) continue; const v = this.rule(h, s, t); if (!v && (Pol.rel(h, t) > -30 || rnd() > 0.2 || !(this.through(s, t) > G.ec[t].gdp * 0.001))) continue; if (v && this.owes(h, s, t)) continue; const L = this.why(h, s, t), x = Causes.sum(L) + (v ? 15 : 0), to = x > 12 ? 2 : x > 0 ? 1 : 0; if (to === v || (to < v && rnd() > 0.4)) continue; this.set(h, s, t, to);
      News.tell('treaty', [h, t], to > v ? `${cname(h)} ${to === 2 ? 'closes' : 'limits'} ${this.name(s)} for ${t === P ? 'us' : cname(t)}. Reason: ${lowFirst(best1(L))}` : `${cname(h)} opens ${this.name(s)} for ${t === P ? 'us' : cname(t)} again`, this.at(s)[0], { k: t === P ? (to > v ? 'bad' : 'good') : 'info', quiet: t !== P }); } }
  },
};

/* ---------------------------------------------------------------- the ways. Points: the countries, then the seas */
const Ways = {
  SEAS: ['atlantic', 'north', 'baltic', 'med', 'black', 'azov', 'caspian', 'world'],
  reset() { this._g = null; this._nb = null; },
  // which sea is this hex of water in?
  seaOf(h) {
    const S = this._s && this._s.m === M.ctype ? this._s : (this._s = this.seas()); return S.of[h];
  },
  seas() {
    const at = n => (M.places.find(p => Cities.old(p) === n) || {}).i, of = new Array(M.N).fill(null), nb = Sea.net().nb, fill = (start, name, ok = () => true) => { const q = []; for (const s of [start]) for (let k = 0; k < 6; k++) { const j = nb[s * 6 + k]; if (j >= 0 && !of[j] && ok(j)) { of[j] = name; q.push(j); } } for (const x of q) for (let k = 0; k < 6; k++) { const j = nb[x * 6 + k]; if (j >= 0 && !of[j] && ok(j)) { of[j] = name; q.push(j); } } };
    fill(at('Baku'), 'caspian'); fill(at('Mariupol'), 'azov'); fill(at('Constanța') ?? at('Trabzon'), 'black'); fill(at('Stockholm'), 'baltic'); const g = at('Gibraltar'), c = at('Calais'); fill(at('Valletta'), 'med', j => M.X[j] > M.X[g] || M.Y[j] < M.Y[g] && M.X[j] > M.X[g]);
    const e = at('Edinburgh') ?? c; fill(at('Bergen'), 'north', j => M.X[j] > Math.min(M.X[e], M.X[c]) && M.Y[j] <= M.Y[c] + M.HEX); for (let i = 0; i < M.N; i++) if (M.ctype[i] === 0 && !of[i]) of[i] = 'small'; const big = Sea.net().open; for (let i = 0; i < M.N; i++) if (of[i] === 'small' && big && big(i)) of[i] = 'atlantic';
    for (const [a, l] of Sea.net().link) if (of[a] === 'small') { of[a] = of[l[0][0]]; const q = [a]; for (const x of q) for (let k = 0; k < 6; k++) { const j = nb[x * 6 + k]; if (j >= 0 && of[j] === 'small') { of[j] = of[a]; q.push(j); } } } return { m: M.ctype, of };
  },
  // who has a port on which sea, who borders on whom: as it was on the first of the month
  graph() {
    const n = NC(), I = this._g; if (I && I.g === G && I.n === n) return I; const nb = Sea.net().nb, P = new Set(); for (const h of M.playable) if (M.flags[h] & 2) { const c = G.ctrl[h]; if (c >= n || !G.ec[c]) continue; for (let k = 0; k < 6; k++) { const j = nb[h * 6 + k], s = j >= 0 ? this.seaOf(j) : null; if (s && s !== 'small') P.add(c + ':' + s); } }
    const S = this.SEAS, V = TRADEV.ways, E = Array.from({ length: n + S.length }, () => []), add = (a, b, land, sea, st) => { E[a].push([b, land, sea, st]); E[b].push([a, land, sea, st]); }, id = s => n + S.indexOf(s), size = c => Math.round(200 * V.land * (0.5 + 0.5 * Math.min(1.6, Math.sqrt(ctrlHexes(c).length * STEP ** 2) / 25))) / 200;
    for (let c = 0; c < n; c++) { if (!G.ec[c]) continue; for (const k of Pol.neighbours(c)) if (k > c && G.ec[k]) add(c, k, (size(c) + size(k)) / 2, 0); for (const s of S) if (P.has(c + ':' + s)) add(c, id(s), 0, V.port + V.sea / 2); const w = V.worldLand[M.countries[c].a3]; if (w) add(c, id('world'), w, 0); }
    for (const s in TRADEV.straits) { const X = TRADEV.straits[s]; add(id(X.joins[0]), id(X.joins[1]), 0, V.strait + V.sea, s); if (X.around) add(id(X.joins[0]), id(X.joins[1]), 0, X.around + V.sea); } for (const s in V.world) add(id(s), id('world'), 0, V.world[s]); add(id('caspian'), id('world'), V.caspian, 0); const key = JSON.stringify(E), old = this._old; if (old && old.g === G && old.n === n && old.key === key) return this._g = old; this._d = this._x = null; return this._g = this._old = { g: G, n, E, m: n + S.length, ports: P, key };   // the ways are searched again only when a border or a port has moved
  },
  // may the goods of a go through k?
  pass(k, a) { return a < 0 || k === a || !atWar(k, a) && !Pol.sanctions(k, a) && !Pol.sanctions(a, k) && !Tariff.stops(k, a, null); },
  // the same, kept with the ways
  passes(D, k, a) { if (a < 0 || k === a) return true; const i = k * 256 + a, v = D.pass[i]; return v ? v === 1 : (D.pass[i] = this.pass(k, a) ? 1 : 2) === 1; },
  sig() { const d = G.dip; return [NC(), G.wars.map(w => w.a + '-' + w.b).join(), JSON.stringify(d.close || 0), d.sanc.length, (d.emb || []).filter(x => x[2] === 'all').map(x => x[0] + '-' + x[1]).join(), Strait.sig()].join('|'); },
  // the long check once a day, and whenever one of the lists is another one
  data() { this.graph(); const d = G.dip, W = G.wars, m = this._k || (this._k = []), l = [G, G.day, NC(), W.length, W[W.length - 1], d.close, d.emb, d.sanc, d.sanc.length, this._g]; let same = !!this._x; for (let i = 0; i < l.length; i++) if (m[i] !== l[i]) { same = false; m[i] = l[i]; } if (same) return this._x; return this._x = this.look(); },
  look() { const s = this.sig(), C = this._d || (this._d = new Map()); let x = C.get(s); if (!x) { if (C.size > 5) C.clear(); C.set(s, x = { from: new Map(), pair: new Map(), rule: {}, pass: new Uint8Array(65536) }); } return x; },
  rule(D, s, c) { if (c < 0) return 0; const T = D.rule[s] || (D.rule[s] = []); return T[c] ?? (T[c] = Strait.state(s, c)); },
  // who closes a strait to somebody does not carry his goods around it over land
  shuts(D, x, a, b) { const I = D.shut || (D.shut = {}), one = c => c >= 0 && (I[x * 256 + c] ?? (I[x * 256 + c] = Strait.of(x).some(s => Strait.rule(x, s, c) > 0))); return one(a) || one(b); },
  // the cheapest ways from one point, for goods of a and (when it is known) of b
  search(D, start, a, b) {
    const Q = this.graph(), n = Q.n, m = Q.m, cost = new Float64Array(m).fill(1e9), prev = new Int32Array(Q.m).fill(-1), land = new Float64Array(Q.m), sea = new Float64Array(Q.m), st = new Array(Q.m).fill(null), done = new Uint8Array(Q.m); cost[start] = 0;
    for (;;) {
      let x = -1, least = 1e8; for (let i = 0; i < m; i++) if (cost[i] < least && !done[i]) { least = cost[i]; x = i; } if (x < 0) break; done[x] = 1; if (x < n && x !== start && x !== b && (!this.passes(D, x, a) || !this.passes(D, x, b))) continue;
      // z: from sea to sea over the land of x
      for (const [y, l, w, s] of Q.E[x]) { if (done[y]) continue; let t = 0, z = 0; if (x < n && x !== start && y >= n && prev[x] >= n) { if (this.shuts(D, x, a, b)) continue; z = TRADEV.ways.across; } if (s) { const r = Math.max(this.rule(D, s, a), this.rule(D, s, b)); if (r === 2) continue; if (r) t = TRADEV.ways.toll; } const v = cost[x] + l + w + t + z; if (v < cost[y]) { cost[y] = v; prev[y] = x; land[y] = land[x] + l + z; sea[y] = sea[x] + w; st[y] = s ? [s, t] : null; } }
    }
    return { cost, prev, land, sea, st };
  },
  // the way of goods from j to i. -1: the world. { land, sea, toll, st: [straits], tolls: [straits with a toll], via: [countries and seas] }, or null
  way(j, i) {
    const D = this.data(), k = j * 256 + i; if (D.pair.has(k)) return D.pair.get(k); const Q = this.graph(), n = Q.n, W = n + this.SEAS.indexOf('world'), from = j < 0 ? W : j, to = i < 0 ? W : i; if (from >= n && from !== W || to >= n && to !== W) return null; let R = D.from.get(from); if (!R) D.from.set(from, R = this.search(D, from, j, -1));
    const look = R => { if (R.cost[to] >= 1e8) return null; const w = { land: R.land[to], sea: R.sea[to], toll: 0, st: [], tolls: [], via: [] }; for (let x = to; x !== from && x >= 0; x = R.prev[x]) { if (R.st[x]) { w.st.push(R.st[x][0]); if (R.st[x][1]) { w.toll += R.st[x][1]; w.tolls.push(R.st[x][0]); } } if (x !== to) w.via.unshift(x); } return w; };
    let w = look(R); if (w && i >= 0 && (w.via.some(x => x < n && !this.passes(D, x, i)) || w.st.some(s => this.rule(D, s, i) > (w.tolls.includes(s) ? 1 : 0)))) w = look(this.search(D, from, j, i)); D.pair.set(k, w); return w;
  },
  // what it costs to bring a good, as a part of its price, or null. busy: ships that are away with brigades
  cost(j, i, X, busy) { const w = this.way(j, i); return w ? w.land * X.land + w.sea * X.sea * busy + w.toll : null; },
  straits(j, i) { const w = this.way(j, i); return w ? w.st : []; },
  // who gets the tolls
  tolls(j, i, x, T) { const w = this.way(j, i); if (w && w.toll) for (const s of w.tolls) for (const h of Strait.holders(s)) if (Strait.rule(h, s, i) === 1 || j >= 0 && Strait.rule(h, s, j) === 1) { T[h] += x * TRADEV.ways.toll; break; } },
  // in words: "over Bulgaria and the Black Sea"
  text(j, i) { const w = this.way(j, i); if (!w) return 'No way is open'; const n = this.graph().n, l = w.via.map(x => (x < n ? cname(x) : TRADEV.ways.seas[this.SEAS[x - n]])).filter(x => x !== TRADEV.ways.seas.world); return l.length ? 'Over ' + listTxt(l, 6) : 'Straight over the border'; },
};
