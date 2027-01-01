/* Europe 2026: trade (version 5.0). Goods that depend on each other, factories on the map, prices that move with what is made and needed,
   and who buys from whom. Once a month every country offers what it has left and buys what it lacks: near, cheap and friendly sellers first.
   What comes out: the trade balance (output), how well the needs are covered (production lines), prices for everybody, and on whom a country depends.
   The ways that goods take, and the straits, are in ways.js. Tariffs, embargoes and pressure are in tradewar.js. All numbers: data/trade.json, the reasons: design/values.md */
'use strict';

let TRADEV, GOODS, GK, FUELS; fromData(({ trade }) => { TRADEV = trade; GOODS = trade.goods; GK = Object.keys(GOODS); FUELS = GK.filter(g => GOODS[g].group === 'energy'); });

/* ---------------------------------------------------------------- factories. G.fac: [[hex, good, $bn a year]]. They stand in towns: who holds the town has the factory */
const Works = {
  list() { return G.fac || (G.fac = []); },
  at(h) { return (G.fac || []).filter(f => f[0] === h); },
  of(c) { return (G.fac || []).filter(f => G.ctrl[f[0]] === c); },
  name: g => TRADEV.factory.names[g],
  // what it could make now: order, damage and war count like for all output there
  out(f, c = G.ctrl[f[0]], keep = lossMap()) { return G.ec[c] ? f[2] * hexEff(f[0], c) * hexPeople(f[0]) * (keep ? keep[f[0]] : 1) : 0; },
  towns(c) { const s = new Set(); for (const p of M.places) if (p.p >= TRADEV.factory.town && G.owner[p.i] === c) s.add(p.i); for (const h of ownHexes(c)) if (M.terrain[h] === 5) s.add(h); return [...s]; },
  // how well a good fits a place: ore and coal for steel, a port or oil for chemicals
  fit(g, h, near = null) {
    const R = M.resNames.length, has = k => { const i = M.resNames.indexOf(k); return Sea.ring(h, ringsOf(4)).some(x => M.res[x * R + i]); };
    return g === 'steel' ? 1 + (has('iron') ? 0.5 : 0) + (has('coal') ? 0.4 : 0) : g === 'chem' ? 1 + ((M.flags[h] & 2) ? 0.4 : 0) + (has('oil') || has('gas') ? 0.4 : 0) : 1;
  },
  // the factories of the first day, from the towns, the resources next to them and what a country is known for. The same in every game
  make() {
    G.fac = []; const V = TRADEV, made = GK.filter(g => GOODS[g].group === 'made'); for (let c = 0; c < NC(); c++) {
      const e = G.ec[c]; if (!e || !isState(c)) continue; const a3 = M.countries[c].a3, all = e.gdp * (V.industry[a3] ?? V.industry.usual), skill = V.skill[a3] || {}, T = this.towns(c).sort((a, b) => M.out[b] - M.out[a] || a - b).slice(0, 14); if (!T.length || all < 0.02) continue;
      const n = Math.max(1, Math.min(12, Math.round(1 + Math.sqrt(e.gdp) / 6))), want = {}; let s = 0; for (const g of made) want[g] = GOODS[g].need || GOODS[g].army * Math.min(e.mil + (e.pay0 || 0), V.factory.peace) / 100; for (const g of [...made].reverse()) for (const i in GOODS[g].from) if (want[i]) want[i] += want[g] * GOODS[g].from[i]; for (const g of made) s += want[g] *= skill[g] || 1;
      const w = Array.from({ length: n }, (_, i) => Math.sqrt(M.out[T[i % T.length]] || 0.01)), W = w.reduce((x, y) => x + y, 0); for (const g of made) want[g] /= s;
      for (let i = 0; i < n; i++) { const h = T[i % T.length], v = w[i] / W; let b = made[0], bs = -1e9; for (const g of made) { const q = want[g] * this.fit(g, h); if (q > bs) { bs = q; b = g; } } want[b] -= v; this.add(h, b, all * v); }
    }
  },
  add(h, g, v) { const f = this.list().find(x => x[0] === h && x[1] === g); if (f) f[2] = +(f[2] + v).toPrecision(3); else this.list().push([h, g, +v.toPrecision(3)]); },
  // a new one
  size(c) { const V = TRADEV.factory; return Econ.projectCost(c, 'fac') * V.gives; },
  no(c, h) {
    const V = TRADEV.factory; if (!this.town(h)) return 'Only in a town'; const n = this.at(h).length + (G.ops || []).filter(o => o.k === 'proj' && o.p === 'fac' && o.h === h).length; return n >= Math.max(V.hex, 1 + Math.floor((M.pop[h] || 0) / 1e6)) ? 'There is no room for one more factory here' : '';
  },
  town(h) { if (M.terrain[h] === 5) return true; const p = M.placeAt.get(h); return !!p && p.p >= TRADEV.factory.town; },
  // what a new factory for this good brings in $bn a year: what it sells, less what it buys for it
  gain(c, g, v = this.size(c)) { const G1 = GOODS[g], q = Trade.now(); let x = Trade.price(g); for (const i in G1.from) x -= G1.from[i] * Trade.price(i); return v * x * Econ.ABROAD * (G.ec[c].cal || 1) * (q ? 0.4 + 0.6 * this.inputs(c, g) : 1); },
  inputs(c, g) { const q = Trade.now(), F = GOODS[g].from; let s = 0, n = 0; for (const i in F) { s += F[i] * (q ? q.cov[i][c] : 1); n += F[i]; } return n ? s / n : 1; },
  // the goods by what they would earn, the best first
  best(c, h) { return GK.filter(g => GOODS[g].group === 'made').map(g => ({ g, v: this.gain(c, g) * (h == null ? 1 : Math.sqrt(this.fit(g, h))) })).sort((a, b) => b.v - a.v); },
  ai(c) {
    const e = G.ec[c], V = TRADEV.factory; if (rnd() > V.ai || enemiesOf(c).length || (e.last.balance || 0) < -0.03 * e.gdp || Ops.find(o => o.k === 'proj' && o.p === 'fac' && o.c === c)) return;
    const T = this.towns(c).filter(h => Econ.canProject(c, 'fac', h).ok); if (!T.length) return; const h = pickOf(T), g = this.best(c, h)[0].g; e.debt += Econ.projectCost(c, 'fac'); Ops.start({ k: 'proj', c, p: 'fac', h, g, days: PROJ_DAYS.fac });
  },
};

/* ---------------------------------------------------------------- the market */
const Trade = {
  ready: () => !!(G && G.dip && G.pol && G.pol.length && G.so && G.so.length && G.fac && G.world.p),
  price(g) { const w = G.world; return g === 'food' ? w.fPrice : GOODS[g].group === 'energy' ? w.ePrice / (w.em || 1) * (w.p ? w.p[g] : 1) : w.p ? w.p[g] : 1; },
  worth(g, v) { return v * GOODS[g].value * this.price(g); },   // $bn at the price of today
  name: g => GOODS[g].n,
  // an amount in words: energy and food in units, everything else in money
  amount(g, v) { return GOODS[g].group === 'energy' || g === 'food' ? `${v >= 10 ? Math.round(v) : +v.toFixed(1)} units` : money(v); },

  /* ------------------------------------------------ what every country has and needs, without trade. S and N: good -> number for each country */
  spots() {
    if (this._sp && this._sp.m === M.ctype) return this._sp; const l = [], R = M.resNames.length, F = [...FUELS, 'nuclear'], o = ['iron', 'metals', 'rare']; for (const h of M.playable) {
      const r = k => M.res[h * R + M.resNames.indexOf(k)] || 0, t = F.reduce((s, k) => s + r(k), 0), x = { h, e: M.energy[h], f: F.map(k => (t ? r(k) / t : k === 'gas' ? 1 : 0)), o: o.map(k => r(k) / 10 / STEP ** 2 * GOODS[k].mine) }; if (x.e || x.o.some(v => v)) l.push(x);
    } l.m = M.ctype; l.F = F; l.o = o; return this._sp = l;
  },
  gather() {
    const n = NC(), V = TRADEV, S = {}, N = {}, cap = {}, keep = lossMap(), sp = this.spots(), pow = new Float64Array(n); for (const g of GK) { S[g] = new Float64Array(n); N[g] = new Float64Array(n); if (GOODS[g].from) cap[g] = new Float64Array(n); }
    for (const x of sp) { const c = G.ctrl[x.h]; if (c >= n || !G.ec[c]) continue; const f = hexEff(x.h, c), m = Math.max(1, G.hm[x.h]); if (x.e) sp.F.forEach((k, i) => { const v = x.e * x.f[i] * f * m; if (k === 'nuclear') pow[c] += v; else S[k][c] += v; }); sp.o.forEach((k, i) => { if (x.o[i]) S[k][c] += x.o[i] * f * m; }); }
    for (const f of G.fac || []) { const c = G.ctrl[f[0]]; if (c < n && G.ec[c]) cap[f[1]][c] += this.good(f, c, keep); }
    const E = new Float64Array(n), Fo = new Float64Array(n), need = new Float64Array(n); for (let c = 0; c < n; c++) {
      const e = G.ec[c]; if (!e) continue; need[c] = Econ.energyNeed(c, e); const p = pow[c] + Econ.energyOwn(c, e), used = Math.min(p, need[c] * V.power.most), left = Math.max(0, need[c] - used); S.gas[c] += p - used;   // power that is left over is sold like gas
      let w = 0; const own = FUELS.reduce((s, g) => s + S[g][c], 0), W = FUELS.map(g => GOODS[g].base * (1 + (left ? V.power.home * Math.min(1, S[g][c] / left) : 0))); for (const x of W) w += x; FUELS.forEach((g, i) => { N[g][c] = left * W[i] / w; }); E[c] = own - left;
      S.food[c] = e.fS || 0; N.food[c] = e.fD || 0; Fo[c] = S.food[c] - N.food[c];
      for (const g of GK) { const X = GOODS[g]; if (X.need) N[g][c] += e.gdp * X.need; if (X.army) N[g][c] += e.gdp * Force.share(c, e) / 100 * X.army; if (X.from) for (const i in X.from) if (GOODS[i].group !== 'energy') N[i][c] += cap[g][c] * X.from[i]; }
    }
    return { n, S, N, cap, e: E, f: Fo, need, g: G, m: M.countries.length };
  },
  good: (f, c, keep) => Works.out(f, c, keep) * (1 + (Tariff.home(c) || 0)),
  // what was made this month counts until the next round
  input() { const x = this._in; if (x && x.g === G && x.n === NC()) return x; const y = this.gather(); this._n = (this._n || 0) + 1; y.id = this._n; return this._in = y; },

  /* ------------------------------------------------ who buys from whom. Kept until something that counts has changed */
  sig(I) { const d = G.dip, w = G.world; return [I.id, Ways.sig(), JSON.stringify([d.trade, d.sanc.length, d.emb, d.tar, G.wars.length]), Deal.goodsSig(), d.blocs.map(B => B.kind === 'union' ? (B.lv || 1) + ':' + B.members.join() : '').join(), Ships.sig()].join('|'); },
  priceSig() { const w = G.world; return [Deal.paySig(), w.ePrice.toFixed(4), w.fPrice.toFixed(4), GK.map(g => (w.p[g] || 1).toFixed(3)).join()].join('|'); },
  // the long check once a day, and whenever one of the lists is another one: they are asked thousands of times a day. A state born today (the last one in G.so) counts at once
  mark() { const d = G.dip, w = G.world, W = G.wars, m = this._m || (this._m = []), l = [G, G.day, this._in, W.length, W[W.length - 1], d.trade, d.trade.length, d.sanc, d.sanc.length, d.emb, d.tar, d.close, d.deals, d.deals ? d.deals.length : 0, d.blocs.length, w.ePrice, w.fPrice, w.p, G.so.length]; let same = m.length === l.length; for (let i = 0; i < l.length; i++) if (m[i] !== l[i]) { same = false; m[i] = l[i]; } return same; },
  now() { if (!this.ready()) return null; const same = this.mark(); if (same && this._q && this._c) return this._q; const q = this.look(); this._m[2] = this._in; return this._q = q; },
  // the goods that move do not depend on the prices of today, only their money does: new prices are counted with the same goods
  look() {
    const I = this.input(), s = this.sig(I), p = this.priceSig(), C = this._c || (this._c = new Map()); let x = C.get(s); if (!x) { if (C.size > 5) C.clear(); C.set(s, x = { move: this.move(I), q: new Map() }); }
    let q = x.q.get(p); if (!q) { if (x.q.size > 3) x.q.clear(); x.q.set(p, q = this.solve(I, x.move)); } return q;
  },
  reset() { this._in = this._c = this._q = null; Ways.reset(); },
  // the same with other tariffs, embargoes or closed straits: change(dip) gets a copy of the lists. Nothing stays changed
  whatIf(change) { const d = G.dip, keep = { trade: d.trade, sanc: d.sanc, emb: d.emb, tar: d.tar, close: d.close, deals: d.deals, rep: d.rep }; for (const k of ['trade', 'sanc', 'emb', 'close', 'deals', 'rep']) d[k] = [...(d[k] || [])]; d.tar = { ...(d.tar || {}) }; try { change(d); return this.now(); } finally { Object.assign(d, keep); } },

  // everything about a pair of countries that is the same for all goods: the way, the tariff, how much they like it. n = the world
  pairs(I, live, busy) {
    const n = I.n, m = n + 1, K = TRADEV.market, d = G.dip, A = () => new Float32Array(m * m), Q = { land: A(), sea: A(), toll: A(), tar: A(), pref: A(), ok: new Uint8Array(m * m) }, deal = new Uint8Array(m * m), uni = new Uint8Array(m * m), no = new Uint8Array(m * m), mark = (T, a, b) => { if (a < n && b < n) T[a * m + b] = T[b * m + a] = 1; };
    for (const x of d.trade) mark(deal, x[0], x[1]); for (const B of d.blocs) if (B.kind === 'union') for (const a of B.members) for (const b of B.members) mark(uni, a, b); for (const x of d.sanc) mark(no, x[0], x[1]); for (const w of G.wars) mark(no, w.a, w.b); for (const x of d.emb || []) if (x[2] === 'all') mark(no, x[0], x[1]);
    const cu = d.blocs.some(B => B.kind === 'union' && (B.lv || 1) >= 2), usual = TRADEV.tariff.usual, tar = d.tar || {};
    for (const i of live) { for (const j of live) { const k = j * m + i; if (j === i || no[k]) continue; const w = Ways.way(j, i); if (!w) continue; Q.ok[k] = 1; Q.land[k] = w.land; Q.sea[k] = w.sea * busy[i]; Q.toll[k] = w.toll; Q.tar[k] = deal[k] || uni[k] ? 0 : cu ? Tariff.of(i, j) : tar[i * 256 + j] ?? usual; Q.pref[k] = Math.max(0.2, 1 + Pol.rel(i, j) * K.relations) * (uni[k] ? K.union : deal[k] ? K.deal : 1); }
      const w = Ways.way(-1, i); if (w) for (const k of [n * m + i, i * m + n]) { Q.ok[k] = 1; Q.land[k] = w.land; Q.sea[k] = w.sea * busy[i]; Q.toll[k] = w.toll; Q.pref[k] = 1; } } return Q;
  },
  // F[g][j * m + i]: what goes from j to i, m = n + 1, the last one is the world. In goods, without money
  move(I) {
    const { n, S: S0, N: N0, cap } = I, V = TRADEV, K = V.market, W = n, m = n + 1, S = {}, N = {}, F = {}, cov = {}, short = {}, lost = {}, A = () => new Float64Array(n), out = {}, world = {}, con = {}, way = {}, E = new Float32Array(m * m), O = new Float32Array(m * m);
    for (const g of GK) { S[g] = Float64Array.from(S0[g]); N[g] = Float64Array.from(N0[g]); con[g] = new Map(); } const live = []; for (let c = 0; c < n; c++) if (G.ec[c]) live.push(c);
    const ships = Ships.count(), busy = []; for (const c of live) busy[c] = 1 + (ships[c] ? V.ways.busy * Math.min(1, ships[c] / Ships.cap(c)) : 0); const Q = this.pairs(I, live, busy), emb = (G.dip.emb || []).filter(x => x[2] !== 'all');
    // contracts first: what was promised is delivered, as long as a way is open
    for (const x of Deal.goods()) if (this.open(x.f, x.t, x.g)) { S[x.g][x.f] -= x.v; S[x.g][x.t] += x.v; const k = x.f * 256 + x.t; con[x.g].set(k, (con[x.g].get(k) || 0) + x.v); (GOODS[x.g].group === 'energy' ? E : O)[x.f * m + x.t] += x.v * GOODS[x.g].value; }
    for (const g of ['gas', 'oil', 'coal', 'food', 'iron', 'metals', 'rare', 'steel', 'chem', 'elec', 'mach', 'arms']) {
      const X = GOODS[g], S1 = S[g], N1 = N[g], f = F[g] = new Float32Array(m * m), sh = short[g] = A(), cv = cov[g] = A().fill(1), un = lost[g] = A(), into = X.group === 'energy' ? E : O;
      // factories make less when what they need did not come
      if (X.from) { out[g] = A(); for (const c of live) { let a = 0, b = 0; for (const i in X.from) { a += X.from[i] * cov[i][c]; b += X.from[i]; } S1[c] += out[g][c] = cap[g][c] * (1 - V.inputs.stop * (1 - a / b)); } }
      // what is missing is bought, what is left is sold. Of many goods everybody buys some abroad anyway: another make, another quality
      const D = A(), left = A(), mix = X.mix || 0, src = [], buy = []; let tot = 0; for (const c of live) { const b = S1[c] - N1[c], x = mix * Math.min(S1[c], N1[c]); if (b < 0) D[c] = -b; else left[c] = b; D[c] += x; left[c] += x; tot += N1[c]; if (left[c] > 1e-9) src.push(c); if (D[c] > 1e-9) buy.push(c); }
      const big = Math.max(1e-6, K.world * tot), rest = Float64Array.from(D), like = new Float32Array(m * m), cost = new Float32Array(m * m), L0 = Float64Array.from(left); let wIn = 0, wOut = 0;
      const stop = new Set(emb.filter(x => x[2] === X.group || x[2] === g).map(x => x[0] * m + x[1])), price = k => Q.land[k] * X.land + Q.sea[k] * X.sea + Q.toll[k];
      for (const i of buy) { for (const j of src) { const k = j * m + i; if (!Q.ok[k] || stop.has(k)) continue; cost[k] = price(k); like[k] = L0[j] * Math.exp(-K.distance * (cost[k] + Q.tar[k])) * Q.pref[k]; } const k = W * m + i; if (Q.ok[k]) { cost[k] = price(k); like[k] = big * Math.exp(-K.distance * cost[k]); } }
      for (let r = 0; r < 4; r++) {
        const ask = new Float64Array(m), sum = A(); let any = false; for (const i of buy) { if (rest[i] <= 1e-9) continue; let s = like[W * m + i]; for (const j of src) if (left[j] > 1e-9) s += like[j * m + i]; if (s <= 0) continue; sum[i] = s; any = true; for (const j of src) if (left[j] > 1e-9) ask[j] += rest[i] * like[j * m + i] / s; }
        if (!any) break; const get = A(); for (const j of [...src, W]) { const q = j === W ? 1 : left[j] > 1e-9 && ask[j] ? Math.min(1, left[j] / ask[j]) : 0; if (!q) continue; for (const i of buy) if (sum[i]) { const x = rest[i] * like[j * m + i] / sum[i] * q; if (x <= 1e-9) continue; f[j * m + i] += x; get[i] += x; if (j === W) wIn += x; } if (j !== W) left[j] = Math.max(0, left[j] - ask[j] * q); } for (const i of buy) rest[i] -= get[i];
      }
      const go = []; for (const i of buy) for (const j of [...src, W]) { const k = j * m + i, v = f[k]; if (v) { go.push(k); into[k] += v * X.value; } }
      // the rest goes to the world, if a way is open
      for (const j of src) if (left[j] > 1e-9) { const k = j * m + W; if (!Q.ok[k]) { un[j] = left[j]; continue; } wOut += left[j]; f[k] = left[j]; into[k] += left[j] * X.value; cost[k] = price(k); go.push(k); }
      let s = 0; for (const i of buy) { sh[i] = rest[i] < N1[i] * 1e-4 ? 0 : rest[i]; cv[i] = N1[i] > 0 ? Math.max(0, 1 - sh[i] / N1[i]) : 1; s += sh[i]; if (sh[i] && g === V.switch.from) for (const k of FUELS) if (V.switch[k]) N[k][i] += sh[i] * V.switch[k]; }
      way[g] = { go, cost }; world[g] = { net: (wIn - wOut + s) / Math.max(1e-6, tot), tot, lost: un.reduce((a, b) => a + b, 0), short: s };
    }
    return { n, m, S, N, S0, F, Q, E, O, cov, short, lost, out, world, con, live, way };
  },
  // the money of it at the prices of today
  solve(I, z = this.move(I)) {
    const { n, m, F, Q, E, O, short, live } = z, V = TRADEV, K = V.market, W = n, A = () => new Float64Array(n), T = A(), TE = A(), tar = A(), tarCost = A(), shortCost = A(), toll = A(), pain = A(), val = {};
    for (const g of GK) {
      const X = GOODS[g], p = this.price(g) * X.value, f = F[g], vl = val[g] = A(), sh = short[g], { go, cost } = z.way[g];
      // the buyer pays price, way and tariff. The seller gets the price, and on the world market a little less
      for (const k of go) {
        const j = (k / m) | 0, i = k % m, x = f[k] * p; if (i === W) { vl[j] += x * (1 - K.sell * Math.min(1, cost[k])); if (Q.toll[k]) Ways.tolls(-1, j, x, toll); continue; }
        const t = Q.tar[k]; vl[i] -= x * (1 + cost[k] + t); if (j < W) { vl[j] += x; if (t > V.tariff.usual) tar[i] += x * (t - V.tariff.usual); tarCost[i] += x * Math.max(0, t - V.tariff.usual); } if (Q.toll[k]) Ways.tolls(j === W ? -1 : j, i, x, toll);
      }
      for (const c of live) { if (sh[c]) { const x = sh[c] * p * X.short; vl[c] -= x; shortCost[c] += x; } T[c] += vl[c]; if (X.group === 'energy') TE[c] += vl[c]; }
    }
    // goods by contract: what is paid for them, up to what they are worth on the market, is trade like any other. Money for energy counts like the energy itself
    for (const r of (G.dip && G.dip.rep) || []) { const v = r.deal ? Deal.goodsPay(r) : 0; if (v && r.f < n && r.t < n) { const x = v / (G.ec[r.f].cal || 1), y = v / (G.ec[r.t].cal || 1), en = Deal.goodsPay(r, 1) / v; T[r.f] -= x; T[r.t] += y; TE[r.f] -= x * en; TE[r.t] += y * en; } }
    // nobody finds a new seller or a new customer in a day. What came from one country until now and does not come any more hurts until everybody is used to it
    // A contract with a new partner takes the place of the old one: that much is not missed (inn: for the buyer, off: for the seller)
    const H = G.hab, inn = [A(), A()], off = [A(), A()]; if (H) for (const g of GK) for (const [k, v] of z.con[g]) { const e = GOODS[g].group === 'energy' ? 1 : 0, x = Math.max(0, v * GOODS[g].value - (H[e][k] || 0) * V.habit.free); inn[e][k & 255] += x; off[e][k >> 8] += x; }
    const miss = (T, c, x) => { const y = Math.min(T[c], x); T[c] -= y; return x - y; };
    if (H) for (let e = 0; e < 2; e++) { const R = e ? V.habit.energy : V.habit.other, M1 = e ? E : O, p = e ? G.world.ePrice : 1; for (const k in H[e]) { const j = Math.min(n, k >> 8), i = Math.min(n, k & 255), x = H[e][k] * V.habit.free - M1[j * m + i]; if (x <= 0) continue; if (i < n && G.ec[i]) pain[i] += miss(inn[e], i, x) * p * R.buyer; if (j < n && G.ec[j]) pain[j] += miss(off[e], j, x) * p * R.seller; } }
    // ships that must take another way, or wait, cost money too, until new ways are found
    const q = { n, m, S: z.S, N: z.N, S0: z.S0, F, Q, E, O, cov: z.cov, short, lost: z.lost, T, TE, tar, tarCost, shortCost, pain, toll, out: z.out, world: z.world, val, con: z.con, e: I.e, f: I.f, need: I.need }; if (H && H[2]) for (const k in H[2]) { const s = Strait.keys()[k >> 8], c = k & 255; if (c < n && G.ec[c] && Strait.state(s, c) === 2) pain[c] += H[2][k] * V.habit.strait; }
    for (const c of live) { T[c] -= pain[c]; shortCost[c] += pain[c]; } return q;
  },
  // what is usual: every month a part of the way to what really came. [others, energy]: { seller * 256 + buyer: $bn }, 255 = the world, and [2]: what goes through a strait, { strait * 256 + country: $bn }
  habits(first, q = this.now()) { const H = G.hab = first || !G.hab ? [{}, {}, {}] : G.hab, st = first ? 1 : TRADEV.habit.step, W = Strait.flows(q), T = H[2] || {}, w = {}; Strait.keys().forEach((s, i) => { for (let c = 0; c < q.n; c++) { const k = i * 256 + c, v = (T[k] || 0) + (W[s][c] - (T[k] || 0)) * st; if (G.ec[c] && v > G.ec[c].gdp * 0.003) w[k] = +v.toPrecision(3); } }); H[2] = w; [q.O, q.E].forEach((A, e) => { const old = H[e], x = {}; for (let j = 0; j <= q.n; j++) for (let i = 0; i <= q.n; i++) { const k = (j === q.n ? 255 : j) * 256 + (i === q.n ? 255 : i), was = first ? 0 : old[k] || 0, v = was + (A[j * q.m + i] - was) * st, g = Math.min(i < q.n && G.ec[i] ? G.ec[i].gdp : 1e9, j < q.n && G.ec[j] ? G.ec[j].gdp : 1e9); if (v > g * TRADEV.habit.see) x[k] = +v.toPrecision(3); } H[e] = x; }); this._c = this._q = null; },
  // may j sell g to i at all?
  may(j, i, g) { return !atWar(i, j) && !Pol.sanctions(i, j) && !Pol.sanctions(j, i) && !Tariff.stops(j, i, g); },
  open(j, i, g) { return !!G.ec[i] && !!G.ec[j] && (!G.dip || (this.may(j, i, g) && Ways.cost(j, i, GOODS[g], 1) != null)); },

  /* ------------------------------------------------ questions about it. All money in $bn a year */
  WORLD: -1,
  // what i buys: [[from, amount, contract?]], the biggest first. -1 = the world market
  buys(i, g, q = this.now()) { const l = []; if (!q || i >= q.n) return l; for (let j = 0; j <= q.n; j++) { const v = q.F[g][j * q.m + i]; if (v > 0) l.push([j === q.n ? -1 : j, v, 0]); } for (const [k, v] of q.con[g]) if ((k & 255) === i) l.push([k >> 8, v, 1]); return l.sort((a, b) => b[1] - a[1]); },
  sells(j, g, q = this.now()) { const l = []; if (!q || j >= q.n) return l; for (let i = 0; i <= q.n; i++) { const v = q.F[g][j * q.m + i]; if (v > 0) l.push([i === q.n ? -1 : i, v, 0]); } for (const [k, v] of q.con[g]) if ((k >> 8) === j) l.push([k & 255, v, 1]); return l.sort((a, b) => b[1] - a[1]); },
  // tables of the whole trade, made once for each state: money, energy and food
  tab(q = this.now()) {
    if (!q) return null; if (q.tab) return q.tab; const m = q.m, V = new Float64Array(m * m), D = new Float64Array(m * m), Fo = new Float64Array(m * m); for (const g of GK) { const p = this.price(g) * GOODS[g].value, en = GOODS[g].group === 'energy', f = q.F[g], add = (k, v) => { V[k] += v * p; if (en) D[k] += v; else if (g === 'food') Fo[k] += v; }; for (let k = 0; k < f.length; k++) if (f[k]) add(k, f[k]); for (const [k, v] of q.con[g]) add((k >> 8) * m + (k & 255), v); }
    return q.tab = { V, D, Fo };
  },
  sold(j, i, q = this.now()) { const t = this.tab(q); return t && i < q.n && j < q.n ? t.V[j * q.m + i] : 0; },   // goods that go from j to i
  between(a, b, q = this.now()) { return this.sold(a, b, q) + this.sold(b, a, q); },
  // the part of its energy (or food) that i gets from j, 0 to 1
  energy(i, j, q = this.now()) { const t = this.tab(q); return t && i < q.n && j < q.n ? t.D[j * q.m + i] / Math.max(1e-6, q.need[i]) : 0; },
  food(i, j, q = this.now()) { const t = this.tab(q); return t && i < q.n && j < q.n ? t.Fo[j * q.m + i] / Math.max(1e-6, q.N.food[i]) : 0; },
  // how much t listens to c because it needs its goods, in points
  lean(t, c) { const L = TRADEV.lean; return Math.min(L.most, this.energy(t, c) * L.energy + this.food(t, c) * L.food); },
  // what c loses, in percent of its output, when the world is as in q2 and not as in q
  loss(c, q2, q = this.now()) { const e = G.ec[c]; return q && q2 && e ? 100 * ((q.T[c] - q2.T[c]) * Econ.ABROAD + (q.TE[c] - q2.TE[c]) * (1 - Econ.ABROAD)) * (e.cal || 1) / e.gdp : 0; },
  partners(c, q = this.now()) { const l = []; for (let k = 0; k < NC(); k++) if (k !== c && G.ec[k]) { const v = this.between(c, k, q); if (v > 0) l.push([k, v]); } return l.sort((a, b) => b[1] - a[1]); },
  // what a trade deal of a and b is worth to c: the more goods go between them, the more
  dealPart(c, o) { const V = TRADEV.deal; return Math.min(V.most, V.flow * this.between(c, o) / G.ec[c].gdp); },

  /* ------------------------------------------------ once a month */
  // before the countries count: a fresh look at what was made
  open_month(first) { if (!G.dip || !G.pol || !G.pol.length || !G.so || !G.so.length) return; if (!G.fac) Works.make(); if (!G.world.p) G.world.p = Object.fromEntries(GK.map(g => [g, 1])); this.reset(); if (first) { const q = this.now(); G.world.w0 = Object.fromEntries(GK.map(g => [g, +q.world[g].net.toFixed(5)])); this.habits(true); } },
  // after it: prices. What Europe has to get from the rest of the world, against the first day, makes a good dearer or cheaper. Cards move the energy price as a shock that fades
  prices() {
    const w = G.world, V = TRADEV.price; if (!this.ready() || !w.w0) { w.ePrice += (1 - w.ePrice) * V.fade; return; } const q = this.now(); let shock = w.ePrice / (w.em || 1), s = 0, t = 0; shock += (1 - shock) * V.fade;
    for (const g of GK) { const X = GOODS[g]; if (g === 'food') continue; const a = this.aim(g, q); w.p[g] = +(w.p[g] + (a - w.p[g]) * V.step).toFixed(4); if (X.group === 'energy') { s += w.p[g] * q.world[g].tot; t += q.world[g].tot; } } w.em = +(t ? s / t : 1).toFixed(5); w.ePrice = shock * w.em; const h = w.ph || (w.ph = []); h.push(GK.map(g => +this.price(g).toFixed(2))); if (h.length > 13) h.shift(); this.habits(false, q);
  },
  aim(g, q = this.now()) { const V = TRADEV.price, d = q.world[g].net - ((G.world.w0 || {})[g] || 0); return within(1 + GOODS[g].price * d, V.low, V.high); },
  // food that cannot be sold is missing on the market
  foodLost() { const q = this.ready() && G.world.w0 ? this.now() : null; return q ? q.world.food.lost : 0; },

  /* ------------------------------------------------ how well the production lines are supplied: the goods they need, own factories, and dear goods */
  cover(c, k) {
    const q = this.now(), V = TRADEV.inputs, e = G.ec[c], l = LINES[k].needs; if (!q) return 0.8; let cv = 0, own = 0, dear = 0; for (const g of l) { cv += q.cov[g][c]; own += Math.min(1, q.S0[g][c] / Math.max(1e-6, q.N[g][c]) + (q.out[g] ? q.out[g][c] / Math.max(1e-6, q.N[g][c]) : 0)); dear += Math.max(0, this.price(g) - 1); } const n = l.length; return V.start + V.cover * cv / n + V.home * own / n - (e.sanctioned || 0) * V.sanctions - Math.min(0.2, V.dear * dear / n);
  },
};

/* ---------------------------------------------------------------- shipping: how many brigades our ships can carry at the same time, and what that costs trade */
const Ships = {
  cap(c) { const V = TRADEV.ships, e = G.ec[c]; return e ? Math.max(1, Math.floor((V.base + V.economy * Math.sqrt(Math.max(0, e.gdp))) * (1 + techFx(c, 'sea')))) : 0; },
  used(c) { let n = 0; for (const u of G.units) if (u.sail && u.c === c) n++; return n; },
  busy(c) { const m = this.count(); return m[c] ? Math.min(1, m[c] / this.cap(c)) : 0; },
  count() { const m = {}; for (const u of G.units || []) if (u.sail) m[u.c] = (m[u.c] || 0) + 1; return m; },
  sig() { return JSON.stringify(this.count()); },
};
