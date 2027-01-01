/* Europe 2026 — peace: deals you build, truces, demilitarised zones, reparations, released nations,
   joint peace with allies, demands and offers from the other side, and governments that move when the capital falls */

/* ---------------------------------------------------------------- capitals */
const Capital = {
  // where the government can go: the biggest cities still held, away from the front
  options(c) {
    const foeNear = h => { const seen = new Set([h]); let q = [h]; for (let d = 0; d < ringsOf(3); d++) { const nq = []; for (const x of q) for (let k = 0; k < 6; k++) { const j = M.nb[x * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] !== c && atWar(c, G.ctrl[j])) return true; nq.push(j); } q = nq; } return false; };
    let list = M.places.filter(p => G.ctrl[p.i] === c && G.owner[p.i] === c).map(p => ({ h: p.i, n: p.n, p: p.p, s: p.p * (foeNear(p.i) ? 0.25 : 1) }));
    if (!list.length) list = ownHexes(c).filter(h => G.ctrl[h] === c).map(h => ({ h, n: hexName(h), p: G.pop[h] || 0, s: (G.pop[h] || 0) * (foeNear(h) ? 0.25 : 1) }));
    return list.sort((a, b) => b.s - a.s);
  },
  set(c, h) { M.countries[c].cap = h; G.capx[c] = h; if (typeof supplyAge !== 'undefined') supplyAge.delete(c); dirtyMap = true; },
  // the seat has fallen (or is no longer ours): the government moves
  move(c, lost, forGood) {
    if (!G.ec[c]) return;
    if (G.caph[c] == null) G.caph[c] = M.countries[c].cap;
    const opts = this.options(c).filter(o => o.h !== lost); if (!opts.length) return;
    const to = opts[0];
    this.set(c, to.h);
    if (forGood) G.caph[c] = to.h;
    if (!forGood) { stab(c, -4); if (G.pol[c]) G.pol[c].legit = Math.max(0, G.pol[c].legit - 3); }
    logMsg(`${cname(c)}'s government ${forGood ? 'makes' : 'moves to'} ${to.n}${forGood ? ' its new capital' : ''}`, c === G.player ? 'bad' : 'info', to.h);
    if (c === G.player && opts.length > 1) {
      UI.eventCard({ kind: 'bad', title: forGood ? 'A new capital' : 'The government leaves the capital', hex: to.h,
        text: forGood ? `We no longer hold our old capital. Where should the government sit from now on?` : `${hexName(lost)} has fallen. The government has moved to ${to.n} for now. Choose where it sits until we retake the capital.`,
        options: opts.slice(0, 3).map(o => ({ label: `Govern from ${o.n}`, effect: `${fmtPop(o.p)} people${o.s < o.p ? ', close to the front' : ''}`, fn: deed('seat', o.h, !!forGood) })) });
    }
  },
  // after a peace or a border change: a seat or home that is no longer ours is replaced for good
  check(c) {
    if (!G.ec[c] || !M.countries[c] || !ownHexes(c).length) return;
    if (G.owner[M.countries[c].cap] !== c) this.move(c, M.countries[c].cap, true);
    else if (G.owner[homeCap(c)] !== c) G.caph[c] = M.countries[c].cap;
  },
};
(function () {
  const fh = flipHex;
  // the seat of x has fallen to c: a card when we took it or lost it, and for a neighbour or a friend
  const capitalNews = (x, c, h) => {
    const P = G.player, seat = M.countries[x].cap, lost = Math.round(100 * (1 - ownHexes(x).filter(i => G.ctrl[i] === x).length / Math.max(1, ownHexes(x).length))), moved = seat !== h, line = Will.atWar(x) ? ` With the people counted, and those of the capital three times, ${Math.round(Will.lost(x) * 100)}% is lost. It gives up at about ${Math.round(Will.line(x) * 100)}%.` : '';
    const text = `${c === P ? 'We hold' : cname(c) + ' holds'} ${hexName(h)}, the capital of ${cname(x)}. ${moved ? `The government moves to ${hexName(seat)}. ` : ''}${cname(x)} has lost ${lost}% of its land.`;
    if (x === P) { if (!moved) UI.autoPause('capital'); logMsg(`Our capital ${hexName(h)} has fallen to ${cname(c)}`, 'bad', h); return; }   // where our government goes is a card of its own (Capital.move)
    const rebel = ['rebel', 'civil'].includes(M.countries[x].kind);
    News.tell(rebel ? 'city' : 'capital', [c, x], rebel ? `${c === P ? 'We take' : cname(c) + ' takes'} ${hexName(h)} from ${cname(x)}` : text, h, { to: rebel ? 'log' : undefined, k: c === P ? 'good' : 'info', card: rebel ? undefined : { title: `${hexName(h)} has fallen`, text: text + line, effect: c === P && Will.atWar(x) ? `Their will to fight falls by ${WILL.capital}.` : '' } });
  };
  flipHex = function (h, c) {
    const prev = G.ctrl[h];
    fh(h, c); c = G.ctrl[h];   // it may have gone back to an ally
    Week.flip(prev, c, h); if (prev === c || !G.capx) return;
    // the seat fell: the government moves (a fallen temporary capital is news too)
    if (prev >= 0 && prev < NC() && M.countries[prev] && M.countries[prev].cap === h) {
      hexListsDirty(); Capital.move(prev, h, false); capitalNews(prev, c, h);
    }
    // the home capital retaken: the government returns
    if (c < NC() && G.caph && G.caph[c] === h && M.countries[c].cap !== h && G.owner[h] === c) {
      Capital.set(c, h); stab(c, 3);
      logMsg(`${cname(c)}'s government returns to ${hexName(h)}`, c === G.player ? 'good' : 'info', h);
    }
  };
})();

/* ---------------------------------------------------------------- the peace module */
const Peace = {
  ensure() {
    if (!G) return;
    G.capx = G.capx || {}; G.caph = G.caph || {};
    if (G.dip) { G.dip.truce = G.dip.truce || []; G.dip.dmz = G.dip.dmz || []; G.dip.rep = G.dip.rep || []; }
  },
  reset() { for (const c of M.countries) if (c.cap0 != null) c.cap = c.cap0; G.capx = {}; G.caph = {}; this.ensure(); },
  load() { for (const c of M.countries) if (c.cap0 != null) c.cap = c.cap0; this.ensure(); for (const k in G.capx) if (M.countries[+k]) M.countries[+k].cap = G.capx[k]; hexListsDirty(); this.fixSeats(); },
  // a seat that belongs to someone else now (an older peace, a claim, a referendum) moves for good
  fixSeats() { for (let c = 0; c < NC(); c++) if (G.ec[c] && M.countries[c] && ownHexes(c).length && G.owner[M.countries[c].cap] !== c) Capital.check(c); },

  /* -------- truces: five years without war after every peace */
  truce(a, b) { this.ensure(); return G.dip.truce.find(t => ((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.until > G.day) || null; },
  addTruce(a, b, years = 5) { this.ensure(); G.dip.truce = G.dip.truce.filter(t => !((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.until > G.day); G.dip.truce.push({ a, b, until: G.day + Math.round(365 * years) }); },
  endTruce(a, b) { if (G.dip.truce) G.dip.truce = G.dip.truce.filter(t => !((t.a === a && t.b === b) || (t.a === b && t.b === a))); },
  breakTruce(a, b) {
    G.dip.truce = G.dip.truce.filter(t => !((t.a === a && t.b === b) || (t.a === b && t.b === a)));
    G.dip.dmz = G.dip.dmz.filter(z => !((z.c === a && z.by === b) || (z.c === b && z.by === a)));
    if (G.so && G.so[a]) stab(a, -10); if (G.pol[a]) G.pol[a].legit = Math.max(0, G.pol[a].legit - 8);
    Pol.allAddRel(a, -15, k => k !== b); Pol.addRel(a, b, -30); Trust.broke(a, 'truce', b);
    logMsg(`${cname(a)} breaks its truce with ${cname(b)}`, a === G.player || b === G.player ? 'bad' : 'info');
  },

  /* -------- demilitarised zones: a strip along the border the loser keeps brigades out of */
  zoneSet(z) { if (!z._s) Object.defineProperty(z, '_s', { value: new Set(z.hexes), enumerable: false }); return z._s; },
  inZone(c, h) {
    if (!G.dip || !G.dip.dmz || !G.dip.dmz.length) return null;
    for (const z of G.dip.dmz) if (z.c === c && z.until > G.day && !atWar(c, z.by) && this.zoneSet(z).has(h)) return z;
    return null;
  },
  // hexes of y within two hexes of x's land, once the deal's borders apply; not around y's seat of government
  zoneHexes(x, y, land) {
    const own = h => land && land.has(h) ? land.get(h) : G.owner[h];
    const ys = new Set(); for (const h of ownHexes(y)) if (own(h) === y) ys.add(h); if (land) for (const [h, o] of land) if (o === y) ys.add(h);
    const seat = M.countries[y].cap, out = new Set(); let q = [];
    for (const h of ys) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && own(j) === x) { out.add(h); q.push(h); break; } }
    const nq = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && ys.has(j) && !out.has(j)) { out.add(j); nq.push(j); } }
    for (const h of [...out]) if (h === seat || hexDist(h, seat) <= 1.01) out.delete(h);
    return [...out];
  },
  addZone(x, y, land) {
    const hexes = this.zoneHexes(x, y, land); if (!hexes.length) return 0;
    const z = { c: y, by: x, hexes, until: G.day + 3650 }; G.dip.dmz.push(z);
    // brigades inside leave
    rebuildIndex(); const s = this.zoneSet(z);
    for (const u of G.units) if (u.c === y && !u.sail && s.has(u.h)) { const h = this.outside(y, u.h, s); if (h >= 0) { moveUnit(u, h); u.path = null; u.ord = null; } }
    rebuildIndex();
    return hexes.length;
  },
  outside(c, from, s) { const seen = new Set([from]); let q = [from]; for (let d = 0; d < ringsOf(12) && q.length; d++) { const nq = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] === c && !s.has(j) && room(c, j) > 0) return j; nq.push(j); } q = nq; } return nearestOwn(c, from); },

  /* -------- reparations: the amount that the deal names is the amount that is paid, also when the land it takes makes them poorer (deal.amt) */
  repAmt(y, lvl) { return Math.round(G.ec[y].gdp * (lvl === 2 ? 0.015 : 0.005) * 100) / 100; },
  // what states pay each other by deals, reparations and judgments, $bn a year: { in, out } of c as it is today. The budget of the month pays it (Econ.budget)
  // nothing is paid in the first years after a default or in a war. What goods are worth, companies pay each other: trade.js counts that part
  reps(c) { const x = { in: 0, out: 0 }; for (const r of (G.dip && G.dip.rep) || []) { if ((r.f !== c && r.t !== c) || r.until <= G.day || !G.ec[r.f] || !G.ec[r.t] || bustW(G.ec[r.f]) > 0.5 || atWar(r.f, r.t) || (r.deal && Deal.stuck(r))) continue; x[r.t === c ? 'in' : 'out'] += r.amt - (r.deal ? Deal.goodsPay(r) : 0); } return x; },
  abroad(c, e) { const r = this.reps(c); e.repIn = r.in; e.repOut = r.out; e.stakeIn = Stake.income(c); return e; },
  monthly() {
    this.ensure();
    G.dip.rep = G.dip.rep.filter(r => r.until > G.day && G.ec[r.f] && G.ec[r.t]);
    G.dip.dmz = G.dip.dmz.filter(z => z.until > G.day);
    G.dip.truce = G.dip.truce.filter(t => t.until > G.day);
    // a seat that is no longer ours (claims, referendums, breakaways) moves for good
    this.fixSeats();
  },

  /* -------- everybody on the side of x against y (Table, talks.js) */
  coBelligerents(x, y) {
    return Table.side(x, y).slice(1);
  },

  /* -------- nations that could be set free: stateless peoples living in a block of y's land */
  releasable(y, land) {
    const nat = natCul(y), by = new Map();
    for (const h of ownHexes(y)) {
      if (land && land.get(h) !== undefined && land.get(h) !== y) continue;
      const k = M.cul1[h], C = M.cultures[k]; if (!C || k === nat || C.kin !== -1 || M.csh[h] < 50) continue;
      let a = by.get(k); if (!a) by.set(k, a = new Set()); a.add(h);
    }
    const out = [];
    for (const [k, set] of by) {
      // largest connected block
      const seen = new Set(); let best = [];
      for (const h of set) { if (seen.has(h)) continue; const comp = [h]; seen.add(h); for (let i = 0; i < comp.length; i++) for (let q = 0; q < 6; q++) { const j = M.nb[comp[i] * 6 + q]; if (j >= 0 && set.has(j) && !seen.has(j)) { seen.add(j); comp.push(j); } } if (comp.length > best.length) best = comp; }
      if (best.length < hexesOf(3)) continue;
      const name = `${culName(k)} Republic`;
      out.push({ cul: k, hexes: best, name: M.countries.some(c => c.n === name) ? `Free ${culName(k)} State` : name, pop: best.reduce((s, h) => s + (G.pop[h] || 0), 0) });
    }
    return out.sort((a, b) => b.pop - a.pop).slice(0, 4);
  },
  release(x, y, rel) {
    const hs = rel.hexes.filter(h => G.owner[h] === y && (G.ctrl[h] === y || G.ctrl[h] === x)); if (hs.length < hexesOf(2) || NC() >= 118) return -1;
    hs.sort((a, b) => (G.pop[b] || 0) - (G.pop[a] || 0));
    const cols = ['#6f8f6a', '#8a7aa8', '#a8876a', '#6a8fa0', '#9a6a7a', '#7f8f5a'];
    const i = addCountry({ parent: y, name: rel.name, col: cols[NC() % cols.length], cap: hs[0], pop: Math.round(hs.reduce((a, h) => a + (G.pop[h] || 0), 0)), cul: rel.cul, gov: 'hyb', kind: 'released', gdpShare: Math.max(0.005, hs.length / Math.max(1, M.countries[y].hexes) * 0.6), leaderTitle: 'President', leader: makeName(y), party: rel.name + ' Front', fam: 'nat' });
    if (i < 0) return -1;
    for (const h of hs) { G.owner[h] = i; G.ctrl[h] = i; G.integ[h] = 60; G.unrest[h] = Math.max(0, G.unrest[h] - 25); }
    hexListsDirty(); rebuildIndex();
    for (const u of G.units) if (u.c === y && G.ctrl[u.h] === i) { const h = nearestOwn(y, u.h); if (h >= 0) { moveUnit(u, h); u.ord = null; u.path = null; } }
    const n = Math.max(1, Math.min(4, Math.round(hs.length * STEP * STEP / 5)));
    for (let k = 0; k < n; k++) addUnit(i, 'infantry', hs[k % hs.length], { men: 3500, org: 0.85, exp: 0.15 });
    G.cs[i].mp = 15000;
    Pol.setBase(i, y, -60); Pol.setBase(i, x, 80); G.dip.allies.push([x, i]);
    G.dip.recog = G.dip.recog || []; G.dip.recog.push([x, i]);
    this.addTruce(i, y);
    dirtyMap = true;
    News.tell('born', [x, y], `${rel.name} is set free from ${cname(y)} under the peace with ${cname(x)}`, hs[0], { k: x === G.player || y === G.player ? 'good' : 'info', quiet: true });
    return i;
  },

  /* -------- a deal: x makes the demands, y gives way
     spec: { preset: 'keep'|'districts'|'white', part: [districts] of y where x keeps the hexes it holds, d: {district: 1 cede to x | 0 back to its owner | 2 y keeps x's district | 3 its people vote},
             gov: null|'puppet'|'regime', rep: 0|1|2, dmz: bool, rel: culture|null, allies: bool, cap: capitulated,
             arm, out, gas: 1 = army limit, no alliances, energy rights; pow: 'all'|'pay' = prisoners go home, or y pays for its own;
             the table: no: [who stays out], who: {district: who gets it}, split: 'hold' each keeps what it holds | 'fair' by what each did, unpaid: [supporters without a reward], with: helpers of y that go home too } */
  distHexes(d) {
    if (!this._dh || this._dh.day !== G.day) { const m = new Map(); for (const h of M.playable) { const k = M.district[h]; let a = m.get(k); if (!a) m.set(k, a = []); a.push(h); } this._dh = { day: G.day, m }; }
    return this._dh.m.get(d) || [];
  },
  build(x, y, spec) {
    const allies = Table.team(x, y, spec), S = [x, ...allies], ours = k => k === x || allies.includes(k), to = k => (k !== x && Table.kind(k, y) === 'support' ? x : k), land = Table.map(S, y, spec.preset || 'keep');
    for (const k of spec.part || []) for (const h of this.distHexes(k)) if (G.owner[h] === y && ours(G.ctrl[h])) land.set(h, to(G.ctrl[h]));
    if (spec.d) for (const k in spec.d) {
      const v = spec.d[k];
      for (const h of this.distHexes(+k)) {
        if (!ours(G.ctrl[h]) && G.ctrl[h] !== y) continue;   // a third country holds it: that is for its own peace
        if (G.owner[h] === y) { if (v === 1) land.set(h, x); else if (ours(G.ctrl[h])) land.set(h, y); else land.delete(h); }
        else if (G.owner[h] === x && G.ctrl[h] === y) land.set(h, v === 2 ? y : x);
      }
    }
    const no = this.fair(x, y, spec, land, S); let rel = null;
    if (spec.rel != null && !no.rest) { rel = this.releasable(y, land).find(r => r.cul === spec.rel) || null; if (rel) for (const h of rel.hexes) if (ours(G.ctrl[h]) || land.has(h)) land.set(h, y); }
    // who of us gets what of the land
    if (allies.length) { const who = { ...(spec.split === 'fair' ? Table.divide(x, y, S, land) : {}), ...(spec.who || {}) }; for (const d in who) if (ours(who[d])) for (const h of this.distHexes(+d)) if (G.owner[h] === y && ours(land.get(h))) land.set(h, who[d]); }
    const t = !no.rest, n = Causes.brigades(y), lim = Bind.limit(y), votes = t && spec.d ? Object.keys(spec.d).filter(k => spec.d[k] === 3).map(Number) : [], men = t && spec.pow === 'pay' ? S.reduce((s, k) => s + Pow.of(k, y), 0) : 0;
    return { x, y, spec, land, rel, allies, gov: (!no.rest && spec.gov) || null, rep: no.rest ? 0 : spec.rep || 0, amt: no.rest || !spec.rep ? 0 : spec.amt ?? this.repAmt(y, spec.rep), dmz: !!spec.dmz && !no.rest, cap: !!spec.cap, no: no.l,
      arm: t && spec.arm && lim < n ? lim : 0, out: t && !!spec.out && Bind.friends(y).length > 0, gas: t && spec.gas ? Bind.gas(x, y) : 0, votes, pay: Math.round(men * POWV.price * 100) / 100 };
  },
  // y has given up, so nobody judges the terms any more: x gets only its share. Land: districts in which it holds a hex and its own claims,
  // nothing when it holds nothing. A new government, reparations and the like: only for the winner that holds most. Takes the rest out of
  // the deal and returns { l: what was taken out, in words, rest: true when only the land is left }
  fair(x, y, spec, land, S = [x]) {
    const w = findWar(x, y), l = []; if (!w || !(spec.cap || (Will.counts(w) && Will.broken(y)))) return { l };
    const mines = S.map(k => this.share(k, y)), none = mines.every(m => m.none), mine = h => mines.some(m => m(h)); let n = 0; for (const [h, o] of land) if (S.includes(o) && G.owner[h] === y && !S.includes(G.ctrl[h]) && !mine(h)) { land.delete(h); n++; }
    if (n) l.push(none ? `${cname(y)} gives us no land: we hold none of it` : `${hexesTxt(n)} of ${cname(y)} ${n === 1 ? 'is' : 'are'} not for us to take: we hold nothing in those districts`);
    const most = this.top(x, y), rest = !S.includes(most); if (rest && (spec.gov || spec.rep || spec.dmz || spec.arm || spec.out || spec.gas || spec.rel != null)) l.push(most < 0 ? 'Only the land we hold counts now' : `${cname(most)} holds more of ${cname(y)} than we do: only the land is ours to settle`);
    return { l: x === G.player ? l : [], rest };
  },
  // which hexes of y may x take when y gives up?
  share(x, y) {
    const D = new Set(); for (const h of ownHexes(y)) if (G.owner[h] === y && G.ctrl[h] === x) D.add(M.district[h]); if (!D.size) { const f = () => false; f.none = true; return f; }
    const cl = G.dip.claims.filter(k => k.c === x && k.t === y && k.step > 0), cb = G.dip.cb.filter(k => k.c === x && k.t === y && k.until > G.day && (k.region >= 0 || k.scope === 'district')), w = findWar(x, y); if (w && w.attacker === x && w.cbo && w.cbo.scope !== 'country') cb.push(w.cbo);
    return h => D.has(M.district[h]) || cl.some(k => claimScope(k) !== 'country' && inClaim(k, h)) || cb.some(k => cbHas(k, h));
  },
  // for a tap on the map: why this district is not ours to take from a country that has given up, or ''
  closed(x, y, d) {
    const w = findWar(x, y); if (!w || !Will.counts(w) || !Will.broken(y)) return ''; const mine = this.share(x, y); if (this.distHexes(d).some(h => G.owner[h] === y && mine(h))) return '';
    return mine.none ? `We hold no land of ${cname(y)}, so we get none` : `We hold nothing in ${(M.districts[d] || { n: 'that district' }).n}. Only districts in which we hold land, and our own claims, are ours to take`;
  },
  // the enemy of y that holds most of it, or -1
  top(x, y) { let b = -1, bv = 0; for (const w of Will.wars(y)) { const k = Will.foe(w, y), v = Will.held(k, y); if (v > bv || (v === bv && v > 0 && k === x)) { bv = v; b = k; } } return b; },
  // what y would give, and what x asks; y accepts when it gives at least as much as is asked. Will.judge has the last word on the land
  evaluate(deal) {
    const { x, y } = deal, w = findWar(x, y);
    if (!w) return { ok: false, give: 0, ask: 0, items: [], s: -99 };
    const S = [x, ...deal.allies], ours = k => S.includes(k), vY = valueOf(y), V = {}, vX = k => (V[k] ??= valueOf(k));
    let held = 0, unheld = 0, keeps = 0, back = 0;
    for (const [h, o] of deal.land) {
      const ow = G.owner[h], v = M.value[h];
      if (ow === y && ours(o)) { if (ours(G.ctrl[h])) held += v; else unheld += v; }
      else if (ours(ow) && o === y) keeps += v / vX(ow);
      else if (ours(ow) && o === ow && G.ctrl[h] === y) back += v / vX(ow);
    }
    const items = [];
    const add = (n, v) => { if (Math.abs(v) >= 0.5) items.push([n, v]); return v; };
    let ask = 0;
    ask += add('Land you hold', WILL.held * 100 * held / vY);
    ask += add('Land you do not hold', WILL.more * 100 * unheld / vY);
    ask += add('They hand back your land', 1.2 * 100 * back);
    ask += add('They keep some of your land', -1.0 * 100 * keeps);
    const land = ask;
    if (deal.rel) { let v = 0; for (const h of deal.rel.hexes) v += M.value[h]; ask += add(`Free ${deal.rel.name}`, 8 + 100 * v / vY); }
    if (deal.gov) ask += add(deal.gov === 'puppet' ? 'Friendly government' : 'New regime', deal.gov === 'puppet' ? 70 : 55);
    if (deal.rep) ask += add('Reparations', deal.rep === 2 ? 30 : 12);
    if (deal.dmz) ask += add('Demilitarised zone', 10);
    if (deal.arm) ask += add('Army limit', TERMV.armyAsk); if (deal.out) ask += add('It leaves its alliances', TERMV.outAsk); if (deal.gas) ask += add('Energy for us', TERMV.gasAsk);
    if (deal.votes.length) { let v = 0; for (const d of deal.votes) v += Bind.poll(d, y, x).v * this.distHexes(d).reduce((s, h) => s + (G.owner[h] === y ? M.value[h] : 0), 0); ask += add('Referendums', TERMV.vote * 100 * v / vY); }
    // prisoners: their men come home for nothing, or for money; ours come home too
    { let a = 0, b = 0; for (const k of S) { a += Pow.of(k, y); b += Pow.missed(k, Pow.of(y, k)); } a = Pow.missed(y, a); ask += deal.pay ? add('They pay for their prisoners', 1) : add('Their prisoners come home', -a * 0.3); ask += add('Our prisoners come home', b * 0.3); }
    for (const k of deal.allies) ask += add(`Peace with ${cname(k)} too`, -Math.min(8, 200 * Will.held(k, y)));   // peace with a second enemy is worth something, as much as that enemy holds
    const veto = x === G.player && deal.allies.length ? Table.veto(deal) : null; if (veto && veto.no) return { ok: false, give: 0, ask, items, s: -50, veto };   // the one that did the most on our side has to agree
    if (deal.cap || (Will.counts(w) && Will.broken(y))) return { ok: true, give: ask, ask, items, s: 0, cap: true };
    const r = Will.judge(w, y, deal.land, ask - land);
    return { ok: r.ok, give: ask + r.s, ask, items, s: r.s };
  },
  apply(deal) {
    const { x, y } = deal, P = G.player, us = x === P || y === P, o = x === P ? y : x; if (!findWar(x, y)) return; if (!us) { this.settle(deal); if (deal.allies.includes(P)) Will.tellEnd(deal); return; }
    const a = Res.snap({ c: o }), why = Will.farewell(findWar(x, y)), hs = [...deal.land].filter(([h, k]) => k === P && G.owner[h] !== P).map(z => z[0]), land = hs.length ? Econ.landGain(P, hs) : null; this.busy = true; try { this.settle(deal); } finally { this.busy = false; } const T = (n, v, g, was = '') => ({ k: 't', n, from: was, to: v, g }), rep = deal.rep && G.dip.rep.find(r => r.f === y && r.t === x && r.until > G.day + 3640), win = x === P ? 1 : -1;
    this.report(o, a, why, [rep && T('Money a year', `${win > 0 ? '+' : '−'}${money(rep.amt)}`, win), deal.gov && T(win > 0 ? 'Government' : 'We get', deal.gov === 'puppet' ? (win > 0 ? 'friendly to us' : 'their government') : 'a new regime', win), deal.dmz && T('Border zone', 'no troops, 10 years', win), deal.arm && T(win > 0 ? 'Their army' : 'Our army', `at most ${deal.arm} brigades`, win), deal.out && T('Alliances', win > 0 ? 'they leave them' : 'we leave them', win), deal.gas && T('Energy a year', `${win > 0 ? '+' : '−'}${deal.gas}`, win), deal.votes.length && T('Referendums', `${deal.votes.length} in half a year`, win), deal.rel && T('Set free', deal.rel.name, win)].filter(Boolean), land); Will.tellEnd(deal);
  },
  // the slip of our peace with o. a: our numbers before it
  // land: Econ.landGain of what we got: its output comes slowly, so the slip says when it is all there
  report(o, a, why, l = [], land = null) { const b = Res.snap({ c: o }), d = Res.diff(a, b), y = G.ec[G.player].gdp; Res.done(`Peace with ${cname(o)}`, a, b, 'hexes', { l: [d.some(x => x.k === 'hexes') ? null : { k: 't', n: 'Borders', from: '', to: 'as before the war', g: 0 }, ...l].filter(Boolean), w: land && land.full > y * 5e-4 ? [{ t: `about ${dateOf(land.day).getUTCFullYear()}, all of it ours`, l: [{ k: 'gdp', from: y, to: y + land.full }] }] : null, c: o, h: M.countries[o] && G.ec[o] ? M.countries[o].cap : undefined, note: `${why ? why + '. ' : ''}A truce holds until ${dateStr(G.day + 1825)}.` }); },
  settle(deal) {
    const { x, y } = deal; if (!findWar(x, y)) return;
    this.ensure();
    const S = [x, ...deal.allies], left = this.coBelligerents(x, y).filter(k => !deal.allies.includes(k) && !(deal.spec.no || []).includes(k));
    const band = this.going(deal), yLeft = deal.cap ? [] : this.coBelligerents(y, x).filter(k => !band.includes(k)), R = Table.shares(y, S), O = deal.allies.map(k => ({ k, L: Table.opinion(deal, k, R), kind: Table.kind(k, y), want: Table.wants(k, x, y), s: R.find(r => r.k === k).s }));
    let free = 0; for (const k of S) for (const o of [y, ...band]) { const w = findWar(o, k); if (!w) continue; const a = Pow.free(k, o), b = Pow.free(o, k); free += a + b; w.freeA = w.a === k ? b : a; w.freeB = w.a === k ? a : b; }
    if (deal.pay && G.ec[y]) { G.ec[y].debt += deal.pay; G.ec[x].debt -= deal.pay; }
    for (const [h, o] of deal.land) G.ctrl[h] = o;
    this.joint = true; try { makePeace(x, y, 'keep'); for (const k of deal.allies) if (findWar(k, y)) makePeace(k, y, 'keep'); } finally { this.joint = false; }
    hexListsDirty();
    if (deal.gov === 'puppet') installPuppet(x, y); else if (deal.gov === 'regime') imposeRegime(x, y);
    if (deal.rel) this.release(x, y, deal.rel);
    if (deal.rep && G.ec[y]) { const amt = deal.amt; G.dip.rep.push({ f: y, t: x, amt, until: G.day + 3650 }); logMsg(`${cname(y)} will pay ${cname(x)} ${money(amt)} a year for ten years`, x === G.player || y === G.player ? 'info' : 'info'); }
    if (deal.dmz) { const n = this.addZone(x, y, null); if (n) logMsg(`${cname(y)} keeps its brigades out of ${hexesTxt(n)} along the border with ${cname(x)} for ten years`, 'info'); }
    Bind.settle(deal); Table.settle(deal, O); if (free >= 100) logMsg(`${menTxt(free)} prisoners of war go home`, S.includes(G.player) || y === G.player ? 'good' : 'info', homeCap(y));
    // the leader of a side speaks for it: whoever only came to help goes home too
    for (const s of S) this.goHome(band, s, y);
    // leaving allies to fight on alone is remembered
    for (const k of left) if (findWar(k, y)) { Pol.addRel(x, k, -20); logMsg(`${cname(x)} made a separate peace with ${cname(y)}, leaving ${cname(k)} to fight on`, x === G.player || k === G.player ? 'bad' : 'info'); }
    for (const k of yLeft) if (findWar(k, x)) Pol.addRel(y, k, -20);
    for (const k of [...S, y]) Capital.check(k);
    dirtyMap = true;
  },
  // the helpers of y (band, asked before y made its peace) end their war with x too
  goHome(band, x, y, kind = 'keep') { for (const k of band) if (findWar(k, x)) { makePeace(k, x, kind); logMsg(`${cname(k)} makes peace with ${cname(x)} too: it only helped ${cname(Will.leader(k, x) === k ? y : Will.leader(k, x))}`, x === G.player ? 'good' : 'info'); } },
  // computer countries that fight o only because they help c
  band(c, o) { return c === G.player ? [] : Will.wars(o).map(w => Will.foe(w, o)).filter(k => k !== c && k !== G.player && Will.leader(k, o) === c); },
  // who else ends its war with x in this deal: those who only help y, and other helpers that go home on the same day (spec.with)
  going(deal) { const { x, y, spec } = deal; return [...new Set([...this.band(y, x), ...(spec.with || [])])].filter(k => k !== x && k !== y && findWar(k, x)); },
  // what the land changing hands brings to c: people, cultures, unrest risk, output in the first month (out) and when it is fully ours (later, in years), in percent of ours, resources
  landInfo(c, land) {
    let n = 0, pop = 0, kin = 0; const cul = new Map(), res = new Map(), hs = [];
    for (const [h, o] of land) {
      if (o !== c || G.owner[h] === c) continue;
      n++; hs.push(h); const p = G.pop[h] || 0; pop += p; kin += p * kinShare(c, h) / 100;
      cul.set(M.cul1[h], (cul.get(M.cul1[h]) || 0) + p * M.csh[h] / 100); cul.set(M.cul2[h], (cul.get(M.cul2[h]) || 0) + p * (100 - M.csh[h]) / 100);
      for (let r = 0; r < M.resNames.length; r++) { const a = M.res[h * M.resNames.length + r]; if (a > 0 && a < 255) res.set(r, (res.get(r) || 0) + a); }
    }
    if (!n) return null;
    const g = Econ.landGain(c, hs), gdp = G.ec[c].gdp;
    const top = [...cul].filter(([k]) => M.cultures[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${Math.round(100 * v / Math.max(1, pop))}% ${culName(k)}`);
    const own = pop ? kin / pop : 1;
    return { n, pop, cultures: top, risk: own < 0.3 ? 'high' : own < 0.6 ? 'medium' : 'low', out: 100 * g.now / gdp, later: 100 * g.full / gdp, years: Math.max(1, Math.round((g.day - G.day) / 365)), res: [...res.keys()].map(r => M.resNames[r]) };
  },

  /* -------- the other side speaks: offers when losing, demands when winning */
  aiDemandSpec(x, y, base = { preset: 'districts' }) {
    const w = findWar(x, y), ws = wsFor(w, x) || 0;
    const spec = Object.assign({ rep: ws >= 65 ? 2 : ws >= 50 ? 1 : 0, dmz: ws >= 55, gov: null, allies: true }, base);
    if (capFallen(y) && lostShare(y) >= 0.45 && G.pol[x] && G.pol[x].gov !== 'dem' && rnd() < 0.5) spec.gov = 'puppet';
    return spec;
  },
  // base: the land part of the deal that c would sign (Will.offer finds it)
  offer(c, mode, base) {
    const P = G.player, w = findWar(P, c); if (!w) return;
    const ask = mode === 'ask';
    let spec = ask ? Object.assign({ allies: true }, base || { preset: 'keep' }) : this.aiDemandSpec(c, P, base);
    if (ask && wsFor(w, c) <= -60) { const more = Object.assign({ rep: 1 }, spec); if (this.evaluate(this.build(P, c, more)).ok) spec = more; }
    const x = ask ? P : c, y = ask ? c : P;
    this.last = { c, spec }; if (typeof PeaceUI !== 'undefined') return PeaceUI.offerCard(c, mode, x, y, spec);
    // no screens (tests): the player says yes to offers and no to demands
    if (ask) this.apply(this.build(x, y, spec));
  },
  // The head of the card with an offer of c: { title, text }. It fits to how the war stands: nobody "holds the upper hand" and is "worn out" at once
  words(c, mode, spec = this.last && this.last.c === c ? this.last.spec : {}) {
    const P = G.player, w = findWar(P, c), n = cname(c); if (!w || !Will.counts(w)) return mode === 'ask' ? { title: `${n} asks for peace`, text: `${n} has lost ground and offers peace on these terms:` } : { title: `${n} demands terms`, text: `${n} holds the upper hand and offers to end the war on its terms:` };
    const lead = Will.leader(c, P), ws = wsFor(w, c) || 0, tired = Will.inWar(w, c) <= Will.worn(w, c), we = Will.inWar(w, P) <= Will.worn(w, P), aim = Will.aimHeld(w, c), it = 'It offers to end the war on these terms:';
    if (lead !== c) { const l = [c, ...(spec.with || [])].map(cname), m = l.length > 1, who = m ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : n; return { title: m ? `${l.length} countries want to go home` : `${n} wants to go home`, text: `${who} came to help ${cname(lead)} and ${m ? 'are' : 'is'} tired of this war. ${m ? 'They offer' : 'It offers'} to leave it on these terms. ${cname(lead)} fights on.` }; }
    if (tired && we) return { title: 'Both sides are worn out', text: `Neither ${n} nor we have the will to go on. ${it}` };
    if (ws >= 10) return tired ? { title: `${n} offers peace`, text: `${n} is ahead, but its people are tired of the war. ${it}` } : { title: `${n} demands terms`, text: `${n} ${aim ? 'holds what it came for' : 'holds the upper hand'} and offers to end the war on its terms:` };
    if (ws > -10) return { title: `${n} offers peace`, text: `${aim ? `${n} holds what it came for.` : `Neither side is winning${tired ? `, and the people of ${n} are tired of the war` : ''}.`} ${it}` };
    return { title: `${n} asks for peace`, text: `${n} has lost ground${capFallen(c) ? ' and its capital' : ''}${tired ? `${capFallen(c) ? ', ' : ' '}and its people are tired of the war` : ''}. ${it}` };
  },
  // our claims on the other side, and what this deal gives us of them: "Our claim on Kardzhali district: not in it"
  aims(deal) {
    const P = G.player, t = deal.x === P ? deal.y : deal.x, w = findWar(P, t), l = G.dip.claims.filter(k => k.c === P && k.t === t), b = w && w.attacker === P && w.cbo;
    if (b && b.scope !== 'country' && !l.some(k => claimScope(k) === b.scope && (b.scope === 'district' ? k.dist === b.dist : k.region === b.region))) l.push({ c: P, t, scope: b.scope, region: b.region, dist: b.dist });
    return l.filter(k => claimScope(k) !== 'country').map(k => { const hs = claimHexes(k), n = hs.length, got = hs.filter(h => deal.land.get(h) === P).length; return n ? { t: `Our claim on ${claimName(k)}: ${got === n ? 'all of it is ours' : got ? `${got} of ${n} hexes` : 'not in it'}`, got, n } : null; }).filter(Boolean);
  },
  // the terms of a deal as short lines, from the point of view of c
  terms(deal) {
    const { x, y } = deal, L = [];
    let gx = 0, gy = 0; const S = [x, ...deal.allies], N = {}, Q = {}; for (const [h, o] of deal.land) { const w = G.owner[h]; if (w === y && S.includes(o)) { gx++; N[o] = (N[o] || 0) + 1; } else if (o === y && S.includes(w)) { gy++; Q[w] = (Q[w] || 0) + 1; } }
    for (const k of S) if (N[k]) L.push(`${cname(k)} takes ${hexesTxt(N[k])} of ${cname(y)}`);
    for (const k of S) if (Q[k]) L.push(`${cname(y)} keeps ${hexesTxt(Q[k])} of ${cname(k)}`);
    if (!gx && !gy) L.push('Borders go back to how they were');
    if (deal.rel) L.push(`${deal.rel.name} is set free (${hexesTxt(deal.rel.hexes.length)})`);
    if (deal.gov) L.push(deal.gov === 'puppet' ? `A government friendly to ${cname(x)} takes over in ${cname(y)} for ten years` : `${cname(y)} adopts a regime like ${cname(x)}'s`);
    if (deal.rep) L.push(`${cname(y)} pays ${cname(x)} ${money(deal.amt)} a year for ten years`);
    if (deal.dmz) L.push(`${cname(y)} keeps its brigades out of a strip along the border for ten years`);
    if (deal.arm) L.push(`${cname(y)} may have at most ${deal.arm} brigades for ${TERMV.years} years (now ${Causes.brigades(y)})`);
    if (deal.out) L.push(`${cname(y)} leaves its alliances with ${others(Bind.friends(y))}, and makes no new ones for ${TERMV.years} years`);
    if (deal.gas) L.push(`${cname(y)} sends ${cname(x)} ${deal.gas} energy a year for ${TERMV.years} years, for nothing`);
    if (deal.votes.length) L.push(`${listTxt(deal.votes.map(d => M.districts[d].n), 3)} vote${deal.votes.length > 1 ? '' : 's'} in half a year: ${cname(y)} or ${cname(x)}`);
    if (deal.pay) L.push(`${cname(y)} pays ${money(deal.pay)} for its prisoners`); { const p = S.reduce((s, k) => s + Pow.of(k, y) + Pow.of(y, k), 0); if (p >= 100) L.push(`${menTxt(p)} prisoners go home`); }
    if (deal.allies.length) L.push(`${deal.allies.map(cname).join(', ')} make${deal.allies.length > 1 ? '' : 's'} peace too`);
    const band = this.going(deal); if (band.length) L.push(`${band.map(cname).join(', ')} make${band.length > 1 ? '' : 's'} peace too: ${band.length > 1 ? 'they' : 'it'} only helped ${cname(Will.leader(band[0], x))}`);
    for (const a of this.aims(deal)) L.push(a.t); L.push('A five-year truce follows'); if (deal.no) L.push(...deal.no);
    return L;
  },
};

/* ---------------------------------------------------------------- the will to fight
   One number from 0 to 100 for each country at war. It is always the start value plus the lines below it, worked out new from
   the state of the country; nothing in it counts days. Low will makes brigades weaker, deals cheaper and collapse easier.
   Civil wars and rebels are outside of it and keep their own ends. */
// start: the reason and its points. kin, gov, mood, tired: what is added to it; min, max: its limits
// held, more: price of land in a peace, for each percent of the country: land that the other side holds, and land that it only asks for
// worn: worn out; idle: the same when neither side holds 3% (still) of the other; slope: price of peace for each point of will; part, partWill: the least a side that is clearly ahead wants to keep
// weak, weakMax: brigades fight worse under this will, by so much at will 0; careful: better odds a worn out computer country waits for
// people: share lost, weight of the people; capitalX: the capital counts three times; line0, line: the line of collapse at will 0, and for each point
let WILL; fromData(({ rules: R }) => { WILL = R.will; });
const Will = {
  counts: w => !w.civil && !w.rebel,
  wars(c) { return G.wars.filter(w => this.counts(w) && (w.a === c || w.b === c)); },
  foe: (w, c) => (w.a === c ? w.b : w.a),
  atWar(c) { for (const w of G.wars) if ((w.a === c || w.b === c) && this.counts(w)) return true; return false; },

  // who speaks for the side of c against o: the country that c came to help, as long as that one fights o too. Everybody else speaks for itself
  leader(c, o, n = 0) { const w = findWar(c, o), f = w && this.counts(w) ? this.role(w, c).f : undefined; return f !== undefined && f !== o && n < 5 && findWar(f, o) ? this.leader(f, o, n + 1) : c; },

  // why c fights in this war and with how much will it starts: { k, v, l: [[text, points]] }. Fixed when it is first asked for
  role(w, c) {
    const key = w.a === c ? 'ra' : 'rb'; if (w[key]) return w[key];
    const o = this.foe(w, c), first = w.start < 0 ? (defOf(c).atWar || NODEF).will : undefined;
    let k, l, friend;
    if (first !== undefined) { k = w.a === c ? 'attack' : 'home'; l = [['After four years of war', first]]; }
    else {
      const reason = x => (x.cbo || (x.cb ?? -1) >= 0 ? 'claim' : 'attack'), third = G.wars.filter(x => x !== w && this.counts(x));
      // no attacker, or not one of the two: somebody joined. A helper has a friend at war with the same enemy
      const joined = w.attacker == null || (w.attacker !== c && w.attacker !== o);
      friend = joined && w.a === c ? third.map(x => (x.a === o ? x.b : x.b === o ? x.a : -1)).find(f => f >= 0 && f !== c && (w.help === f || Pol.allied(c, f))) : undefined;
      const own = third.find(x => x.attacker === c);
      k = w.attacker === c ? reason(w) : w.attacker === o ? 'home' : friend !== undefined ? (Pol.neighbours(c).includes(o) ? 'near' : 'far') : w.a === c ? 'attack' : own ? reason(own) : 'home';
      l = [WILL.start[k].slice()];
      if (k === 'claim' && w.attacker === c) { let n = 0, s = 0; for (const h of this.claimed(w, c)) { n++; s += kinShare(c, h); } if (n && s / n >= 50) l.push(['Our people live there', WILL.kin]); }
      const gov = G.pol[c] ? G.pol[c].gov : 'hyb', home = k === 'home', so = G.so[c];
      if (gov === 'dem') l.push(['Democracy', home ? WILL.gov : -WILL.gov]); else if (gov === 'aut') l.push(['Strong rule', home ? -WILL.gov : WILL.gov]);
      if (so) l.push(['Stability', Math.round((so.stab - 50) * WILL.mood)], ['Public opinion', Math.round((so.warSup - 50) * WILL.mood)]);
      const t = Math.round((G.cs[c].exh || 0) * WILL.tired); if (t && !G.cs[c].w0) l.push(['Tired from an earlier war', -t]);
    }
    const r = w[key] = { k, l: l.filter(x => x[1]), v: Math.max(WILL.min, Math.min(WILL.max, l.reduce((s, x) => s + x[1], 0))) }; if (friend !== undefined && (k === 'near' || k === 'far')) r.f = friend;
    return r;
  },
  // the enemy hexes a war with a claimed place is about; none when the claim has no place
  claimed(w, c) { const o = this.foe(w, c); if (w.attacker !== c || !((w.cb ?? -1) >= 0 || (w.cbo && w.cbo.scope === 'district'))) return []; return M.playable.filter(h => G.owner[h] === o && (w.cbo ? cbHas(w.cbo, h) : M.region[h] === w.cb)); },

  // what every country at war has lost to its enemies. Share = 70% people (the hex of the home capital three times) and 30% land
  look() {
    const ctrl = landLists('ctrl').v, owner = landLists('owner'), x = this._l; if (x && x.G === G && x.day === G.day && x.ctrl === ctrl && x.owner === owner.v && x.n === G.wars.length) return x;
    const n = NC(), foes = [], P = new Float64Array(n), H = new Float64Array(n), lost = new Float64Array(n), by = new Map(), set = c => foes[c] || (foes[c] = new Uint8Array(256));
    for (const w of G.wars) if (this.counts(w)) { set(w.a)[w.b] = 1; set(w.b)[w.a] = 1; }
    for (let c = 0; c < n; c++) {
      if (!foes[c]) continue; const cap = homeCap(c), f = foes[c];
      for (const h of owner.l[c]) { const p = (G.pop[h] || 0) * (h === cap ? WILL.capitalX : 1) + 1, k = G.ctrl[h]; P[c] += p; H[c]++; if (f[k]) { const q = c * 256 + k, b = by.get(q); if (b) { b[0] += p; b[1]++; } else by.set(q, [p, 1]); } }
    }
    for (const [q, b] of by) { const c = q >> 8, s = WILL.people * b[0] / P[c] + (1 - WILL.people) * b[1] / H[c]; by.set(q, s); lost[c] += s; }
    return this._l = { G, day: G.day, ctrl, owner: owner.v, n: G.wars.length, lost, by, V: new Map() };
  },
  value(c) { const V = this.look().V; if (!V.has(c)) V.set(c, valueOf(c)); return V.get(c); },
  lost(c) { return this.look().lost[c] || 0; },
  held(x, y) { return this.look().by.get(y * 256 + x) || 0; },   // share of y in the hands of x
  // does c hold what the war is about? A claimed place: 70% of it. No place: a fifth of the enemy. Defenders and helpers: no
  aimHeld(w, c) {
    const r = this.role(w, c); if (r.k !== 'claim' && r.k !== 'attack') return false;
    const L = this.claimed(w, c); return L.length ? L.filter(h => G.ctrl[h] === c).length >= 0.7 * L.length : this.held(c, this.foe(w, c)) >= 0.2;
  },

  // the country as it was when its wars began
  begin(c) {
    const cs = G.cs[c]; if (cs.w0) return cs.w0; const e = G.ec[c]; let men = 0, n = 0; for (const u of G.units) if (u.c === c) { men += fullMen(u); n++; }
    return cs.w0 = { day: G.day, cas: cs.cas, men, n, gdp: e ? e.gdp : 1, lost: this.lost(c), army: e ? 100 * Force.need(c).all / e.gdp : 0, cost: 0 };
  },
  // the list behind the will: [key, text, points], the start value first
  lines(c) {
    const W = this.wars(c); if (!W.length) return null; const s = this.begin(c), cs = G.cs[c], e = G.ec[c], L = [], put = (k, t, v) => { if (v) L.push([k, t, v]); };
    const top = W.map(w => this.role(w, c)).reduce((a, b) => (b.v > a.v ? b : a)); L.push(['start', top.l[0][0], top.v]);
    const lost = this.lost(c); put('land', 'Land and people under the enemy', -WILL.land * lost);
    if (capFallen(c)) put('capital', 'The capital has fallen', -WILL.capital);
    put('men', 'Men lost', -WILL.men * Math.max(0, cs.cas - s.cas) / (s.men + 0.005 * M.countries[c].pop || 1));
    // brigades driven back and destroyed on both sides, each against the size of its army at the start
    let won = 0, beat = 0; for (const w of W) { const a = w.a === c, z = w.r0 || [0, 0], A = Math.max(0, (w.routA || 0) - z[0]), B = Math.max(0, (w.routB || 0) - z[1]); won += (a ? B : A) / Math.max(4, this.begin(this.foe(w, c)).n); beat += (a ? A : B) / Math.max(4, s.n); }
    put('battles', won >= beat ? 'Battles won' : 'Battles lost', WILL.battles * Math.tanh((won - beat) * 0.35));
    if (e) {
      // land that is lost takes its output with it: that part counts above, not here
      put('economy', 'Our economy shrinks', -Math.min(WILL.ecoMax, WILL.eco * Math.max(0, 100 * (1 - e.gdp / (s.gdp * Math.max(0.1, 1 - (lost - s.lost)))))));
      put('army', 'What the army costs', -WILL.army * s.cost / (1 + s.army / 2));
    }
    if (cs.mp < MEN) put('pool', 'No men left to call up', -WILL.pool);
    let got = 0, aim = 0; for (const w of W) { const o = this.foe(w, c); got += this.held(c, o); if (this.aimHeld(w, c)) aim = 1; else if (aim < 1 && this.aimHeld(w, o)) aim = -1; }
    put('gains', 'Enemy land in our hands', Math.min(WILL.gainMax, WILL.gain * got));
    if (aim) put('aim', aim > 0 ? 'We hold what the war is about' : 'They hold what the war is about', aim * WILL.aim);
    return L;
  },
  sum: L => Math.max(0, Math.min(100, L.reduce((s, x) => s + x[2], 0))),
  of(c) { const v = G.cs[c].will; if (v != null) return v; const L = this.lines(c); return L ? this.sum(L) : 100; },
  // the will in one of several wars: a country that only helps there has less of it
  inWar(w, c) { if (!this.counts(w)) return Math.max(0, (M.countries[c].dyn ? 70 : 75) - G.cs[c].exh); let top = 0; for (const x of this.wars(c)) top = Math.max(top, this.role(x, c).v); return Math.max(0, this.of(c) - (top - this.role(w, c).v)); },
  line(c) { return WILL.line0 + WILL.line * this.of(c); },     // the share of the country that has to be lost before it gives up
  mul(c) { const v = G.cs[c].will; return v == null || v >= WILL.weak ? 1 : 1 - WILL.weakMax * (WILL.weak - v) / WILL.weak; },
  // for the monthly target of stability: a people that has had enough. 0 to -10
  unrest(c) { const v = G.cs[c].will; return v == null || v >= WILL.worn ? 0 : -Math.min(10, 0.5 * (WILL.worn - v)); },

  // every five days: the army costs money, and the will of every country at war is worked out again
  tick() {
    if (G.day % 5) return;
    for (let c = 0; c < NC(); c++) {
      const cs = G.cs[c], e = G.ec[c]; if (!cs || !e || !this.atWar(c)) { if (cs && cs.w0) this.over(c); continue; }
      const s = this.begin(c), cost = Force.need(c).all, aid = cost > 0 ? Math.max(0, Math.min(0.5, ((e.aidIn || 0) + (e.armsIn || 0)) / cost)) : 0; s.cost += 100 * cost * (1 - aid) / s.gdp * 5 / 365;
    }
    for (let c = 0; c < NC(); c++) { const cs = G.cs[c]; if (!cs || !cs.w0) continue; const L = this.lines(c); cs.will = Math.round(this.sum(L) * 100) / 100; cs.exh = Math.max(0, Math.min(100, L[0][2] - cs.will)); }
    this.tell();
  },
  // its last war is over: the tiredness (exh) stays and fades in peace
  over(c) { const cs = G.cs[c]; if (this.atWar(c)) return; delete cs.w0; delete cs.will; },
  // our will and that of our enemies in words, each once, and again only after it was 10 points higher
  tell() {
    const P = G.player; if (!this.atWar(P)) return;
    const say = (c, key, at, text, kind) => { const s = G.cs[c].w0, v = G.cs[c].will; if (!s) return; if (v < at && !s[key]) { s[key] = 1; UI.notify(text, kind, homeCap(c)); logMsg(text, kind, homeCap(c)); } else if (v >= at + 10) delete s[key]; };
    say(P, 'low', WILL.weak, 'Our will to fight is low: brigades fight worse', 'bad'); say(P, 'out', WILL.worn, 'Our people want peace', 'bad');
    // our enemies: only who speaks for its side, on the days on which no offer of it can come, and in words that fit to an offer
    if (G.day % 10) for (const w of this.wars(P)) { const c = this.foe(w, P); if (this.leader(c, P) === c && !(G.day - (w.off ?? -99) < 10)) say(c, 'out', WILL.worn, `${wsFor(w, c) >= 10 ? `${cname(c)} is ahead, but its people are tired of the war` : `${cname(c)} is worn out`}. It may accept a deal`, 'good'); }
  },

  /* -------- who signs what */
  // the will at which c is worn out in this war: earlier when there is nothing on the map worth going on for. Whoever started
  // with little will has to lose 10 points first, otherwise a helper would go home in the week it came
  worn(w, c) { return Math.min(Math.max(this.held(w.a, w.b), this.held(w.b, w.a)) < WILL.still ? WILL.idle : WILL.worn, this.role(w, c).v - 10); },
  // would c sign this map (hex: new owner)? extra: what else it has to give, in points. { ok, s: points above or below yes }
  judge(w, c, land, extra = 0) {
    const o = this.foe(w, c), V = this.look().V, val = k => { let v = V.get(k); if (v === undefined) V.set(k, v = valueOf(k)); return v; }, Vc = val(c), r = this.role(w, c), will = this.inWar(w, c); let got = 0, gave = 0, has = 0, third = 0, asks = false;
    // several countries can sit on the other side of the table: land is weighed against the country it belongs to. third: how the front with those others stands
    for (const [h, k] of land) {
      const was = G.owner[h], v = M.value[h], now = G.ctrl[h];
      if (was !== c) { const s = 100 * v / val(was); if (now === c) { has += s; if (was !== o) third += s; } if (k === c) got += s; } else { if (k !== c) { gave += v * (now !== c ? WILL.held : WILL.more); if (now === c) asks = true; } if (now !== c && now !== o) third -= 100 * v / Vc; }
    }
    gave *= 100 / Vc;
    const ws = wsFor(w, c) || 0, whole = gave < 0.5, or = this.role(w, o).k;
    // offered at least all it holds of the other: enough for a country that has its war aim, and for anybody when the other has collapsed
    if (!extra && has > 0 && got >= has * 0.999 && (whole ? this.aimHeld(w, c) || this.broken(o) : !asks && this.broken(o))) return { ok: true, s: 50 };
    // clearly ahead: a tired winner asks for less, never for nothing
    if (ws >= 15 && has >= 3 && got < has * (WILL.part + WILL.partWill * will)) return { ok: false, s: -99 };
    if (!extra && whole && (r.k === 'home' || ((or === 'near' || or === 'far') && has < 0.5))) return { ok: true, s: 50 };   // attacked and left whole, or a helper that goes home and holds nothing
    const aim = r.k !== 'home' && got > 0 && got >= has * 0.6 && this.aimHeld(w, c) ? 40 : 0, ground = 100 * ((w.a === c ? w.occA - w.occB : w.occB - w.occA) || 0);
    let s = got - gave - ground - (aim ? 0 : 0.5 * (ws - ground)) + WILL.slope * (this.worn(w, c) - will) + aim + (capFallen(c) ? 40 : 0) - third + Cease.talks(w.a, w.b) + (w.bonus || 0);
    if (whole && r.k === 'home') s = Math.max(0, s); s -= extra; return { ok: s >= 0, s };
  },
  // the deals between two sides in the order in which they are tried: W is ahead
  *specs(w, W, L) { yield { preset: 'districts' }; yield { preset: 'keep' }; const p = this.part(w, W, L); if (p) yield p; yield { preset: 'white' }; },
  // the winner keeps only as many districts as the loser will sign: claimed ones first, then those with its own people, then the nearest
  part(w, W, L) {
    const D = new Map(), cap = homeCap(W); for (const h of landLists('owner').l[L]) { const d = M.district[h]; let x = D.get(d); if (!x) D.set(d, x = { d, h: [], n: 0, kin: 0, cb: 0 }); x.n++; if (G.ctrl[h] === W) { x.h.push(h); x.kin += kinShare(W, h); if (w.attacker === W && w.cbo && cbHas(w.cbo, h)) x.cb = 1; } }
    const l = [...D.values()].filter(x => x.h.length && x.h.length * 2 >= x.n); for (const x of l) x.s = (x.cb ? 200 : 0) + x.kin / x.h.length - hexDist(x.h[0], cap); l.sort((a, b) => b.s - a.s);
    const land = peaceMap(W, L, 'white'), part = []; for (const x of l) { for (const h of x.h) land.set(h, W); if (!this.judge(w, L, land).ok) break; part.push(x.d); }
    return part.length ? { preset: 'white', part } : null;
  },
  // a country that has lost too much of itself gives up to everyone it fights
  broken(c) { return this.lost(c) >= this.line(c); },
  collapse() {
    const P = G.player;
    for (const c of new Set(G.wars.filter(this.counts).flatMap(w => [w.a, w.b]))) {
      if (!G.ec[c] || !this.atWar(c) || !this.broken(c)) continue; if (c === P) { this.ask(); continue; }
      const W = this.wars(c), foes = W.map(w => this.foe(w, c)), us = findWar(P, c), first = !us || !us.capOffered; if (us) us.capOffered = true;
      if (first) { News.tell('end', [c, ...foes], `${cname(c)} gives up after ${(G.day - Math.min(...W.map(w => w.start))).toLocaleString('en')} days of war. ${this.why(c)}`, homeCap(c), { k: foes.includes(P) ? 'good' : 'info', quiet: foes.includes(P) }); }
      for (const w of W) w.told = 1;   // no second reason in the Journal
      // everybody who fought it together sits down together, and the one that did the most writes the terms
      for (const f of foes) {
        if (f === P || !findWar(f, c)) continue; const S = Table.side(f, c), x = Table.leader(c, S), at = S.includes(P); if (at && first && x === P) continue;
        const l = x === P ? S.find(k => k !== P) : x, d = Table.dictate(l, c, at && !first ? [P] : undefined); if (at && first) Table.card(d); else Peace.apply(d);
      }
      if (us && first && findWar(P, c)) { const S = Table.side(P, c); if (S.length > 1 && Table.leader(c, S) !== P) continue; if (this.held(P, c) > 0) peaceTermsDialog(c, true); else this.noShare(c); }
    }
  },
  // somebody else beat them: we hold none of their land and get none
  noShare(c) {
    const P = G.player, all = Peace.band(c, P); UI.eventCard({ kind: 'war', title: `${cname(c)} gives up`, hex: homeCap(c), text: `${cname(c)} gives up to everyone it fights. We hold none of its land, so we get none.`,
      options: [{ label: 'Make peace', effect: `The old borders and a five-year truce.${all.length ? ` ${all.map(cname).join(', ')} only helped ${cname(c)} and make${all.length > 1 ? '' : 's'} peace too.` : ''}`, fn: deed('oldBorders', c) }, { label: 'Keep fighting', effect: 'Our war with them goes on.', fn: () => { } }] });
  },
  // giving up, from the card or from the button on the war page: every enemy keeps what it holds
  end() { const P = G.player; for (const f of this.wars(P).map(w => this.foe(w, P))) if (findWar(P, f)) makePeace(P, f, 'keep'); this.tellEnd(null, 'lost'); },
  keeps: foes => `${foes.map(cname).join(', ')} keep${foes.length > 1 ? '' : 's'} what ${foes.length > 1 ? 'they hold' : 'it holds'}`,
  // for the button: null while we stand, else what giving up means
  giveUp() { const P = G.player; return this.atWar(P) && this.broken(P) ? `${this.keeps(this.wars(P).map(w => this.foe(w, P)))}. A five-year truce follows.` : null; },
  // the player is never forced: the generals ask, and ask again only when another tenth of the country is lost
  ask() {
    const P = G.player, cs = G.cs[P], lost = this.lost(P), foes = this.wars(P).map(w => this.foe(w, P)), s = this.begin(P), nothing = !ctrlHexes(P).length && !G.units.some(u => u.c === P) && !cs.queue.length;
    if (!nothing && lost < (s.asked ?? -1) + 0.1) return; s.asked = lost;
    const keep = this.keeps(foes);
    if (nothing) return UI.eventCard({ kind: 'bad', title: 'The war is lost', hex: homeCap(P), text: 'Our state has lost its land and its army.', options: [{ label: 'The war is lost', effect: `${keep}.`, fn: deed('giveUp') }] });
    UI.eventCard({ kind: 'bad', title: 'We cannot go on', hex: homeCap(P), text: `${Math.round(lost * 100)}% of the country is lost${capFallen(P) ? ', the capital too' : ''}. ${this.of(P) < WILL.weak ? 'The people have lost the will to fight. ' : ''}The generals say the war cannot be won.`,
      options: [{ label: 'Give up', effect: `${keep}. A five-year truce follows.`, fn: deed('giveUp') },
        { label: 'Look at the terms', effect: 'Opens the peace window.', fn: deed('seeTerms') },
        { label: 'Fight on', effect: 'The war goes on. They ask again when another tenth of the country is lost.', fn: () => { } }] });
  },
  // every ten days: computer countries make peace with each other, or an offer to us
  deals() {
    if (G.day % 10) return; this.collapse(); const P = G.player, home = [];
    for (const w of [...G.wars]) {
      if (!this.counts(w) || w.ws === undefined || !G.wars.includes(w) || !G.ec[w.a] || !G.ec[w.b]) continue;
      if (w.a === P || w.b === P) { const c = this.foe(w, P), off = w.off; this.offer(w, c, home); if (w.off === off && this.leader(c, P) === c && this.leader(P, c) === P && findWar(P, c)) Cease.think(w); continue; }
      const W = w.ws >= 0 ? w.a : w.b, L = this.foe(w, W); if (this.leader(w.a, w.b) === w.a && this.leader(w.b, w.a) === w.b) { if (!Table.meet(w)) Cease.think(w); continue; }
      for (const spec of this.specs(w, W, L)) { const land = Peace.build(W, L, spec).land; if (this.judge(w, L, land).ok && this.judge(w, W, land).ok) { this.sign(w, W, L, land); break; } }
    }
    // helpers of one country that want to go home on the same day are one card
    for (const l of new Set(home.map(c => this.leader(c, P)))) { const [c, ...more] = home.filter(k => this.leader(k, P) === l); Peace.offer(c, 'ask', { preset: 'white', allies: false, with: more }); }
  },
  sign(w, W, L, land) {
    const back = ![...land].some(([h, o]) => G.owner[h] !== o);
    for (const c of [W, L]) { const r = this.role(w, c); if (back && r.f !== undefined && findWar(r.f, this.foe(w, c))) { const t = `${cname(c)} leaves the war. It helped ${cname(r.f)} for ${daysTxt(G.day - w.start)}`; Pol.addRel(c, r.f, -20); logMsg(t, r.f === G.player ? 'bad' : 'info', homeCap(c)); if (r.f === G.player) UI.notify(t, 'bad', homeCap(c)); } }
    for (const [h, o] of land) G.ctrl[h] = o; makePeace(W, L, 'keep');
  },
  // a computer country at war with us that is worn out, holds what it came for, has lost its capital or has talked with us in a ceasefire for some weeks names the first deal it would sign.
  // It comes back only with other terms, or when its will has fallen by another 10 points
  offer(w, c, home = null) {
    const P = G.player, will = this.inWar(w, c), lead = this.leader(c, P) === c, x = Cease.find(c, P), talks = lead && x && G.day - x.s >= CEASEV.terms; if (this.broken(c) || !(talks || will <= this.worn(w, c) || (lead && (this.aimHeld(w, c) || capFallen(c))))) return;   // a helper only asks to go home
    const ahead = wsFor(w, c) >= 0, W = ahead ? c : P, L = ahead ? P : c; let spec = null, n = 0;
    for (const s of this.specs(w, W, L)) { const land = Peace.build(W, L, s).land; if (this.judge(w, c, land).ok) { let m = 0; for (const [h, o] of land) if (G.owner[h] !== o) m++; if (m && !lead) continue; spec = s; n = m; break; } }
    if (!spec) return; const k = n ? spec.preset + (spec.part ? '+' : '') : 'white', was = w.said;
    if (was && was.k === k && Math.abs(n - was.n) <= Math.max(3, was.n * 0.25) && will > was.v - 10) return;
    w.said = { k, n, v: will }; w.off = G.day; if (!lead && home) { home.push(c); return; } Peace.offer(c, ahead && lead ? 'demand' : 'ask', lead ? spec : { preset: 'white', allies: false });
  },

  /* -------- the end of our war as a story, for the card of the screen */
  // our country before a war: what the story compares with
  home() { const P = G.player, p = G.pol[P]; return { stab: G.so[P].stab, govs: Pol.govSupport(P), party: (p.parties[p.lead] || {}).n, tension: G.dip.tension, sanc: G.dip.sanc.filter(s => s[1] === P).length, gdp: G.ec[P].gdp }; },
  // makePeace: a war of ours ends now. Before anything changes hands: how it stood
  closing(w) {
    const P = G.player, c = this.foe(w, P), E = this.ended || (this.ended = { g: G, p: P, l: [], own: G.owner.slice() }); if (E.g !== G || E.p !== P) { this.ended = null; return this.closing(w); }
    if (E.l.some(x => x.c === c)) return; const f = this.role(w, c).f, with_ = f === undefined ? null : E.l.find(x => x.c === f), lead = with_ ? with_.lead : this.leader(c, P);   // the war with the country it helped may have ended a moment ago
    E.l.push({ w, c, lead, will: { we: Math.round(this.of(P)), they: Math.round(this.of(c)) }, about: this.about(w), n: (G.cs[c].w0 || {}).n || G.units.filter(u => u.c === c).length });
  },
  // what our war is about, in one sentence
  about(w) {
    const P = G.player, c = this.foe(w, P), n = cname(c), r = this.role(w, P), own = Pol.ours; if (w.start < 0) return `The war with ${n} began before our time.`;
    if (w.attacker === P) return r.k === 'claim' ? `We attacked ${n}. Reason: ${own(w.why || 'our claim')}.` : `We attacked ${n} without a reason for war.`; if (w.attacker === c) return `${n} attacked us${w.why ? `. Reason: ${w.why}` : ''}.`;
    const f = this.leader(c, P) === c ? this.role(w, c).f : this.leader(c, P); return r.f !== undefined ? `We helped ${cname(r.f)} against ${n}.` : f !== undefined ? `${n} fought us together with ${cname(f)}.` : `${n} was at war with us.`;
  },
  // all our wars that ended just now are one story. deal: the terms, how: when it is known
  tellEnd(deal = null, how) { const E = this.ended; this.ended = null; if (!E || E.g !== G || E.p !== G.player || !E.l.length) return null; const s = this.story(E, deal, how); if (s && typeof UI !== 'undefined' && UI.warEnd) UI.warEnd(s); return s; },
  /* What the card needs, or null when only a helper went home while its leader fights on:
     { foe: whom the war was about, not a helper with a larger army, foes: that one first, then the strongest, how: 'won' | 'lost' | 'even', about, from: day, days, hexes, people, places (cities, then districts), men, will, home: rows as in Res, hex, note } */
  story(E, deal = null, how) {
    const P = G.player, live = E.a != null; if (live) E = { l: [{ w: E, c: this.foe(E, P), lead: this.foe(E, P), will: { we: Math.round(this.of(P)), they: Math.round(this.of(this.foe(E, P))) }, about: this.about(E), n: 0 }], own: G.owner };   // a war that still goes on
    const L = E.l.filter(x => live || !findWar(x.lead, P)).sort((x, y) => (y.c === y.lead) - (x.c === x.lead) || y.n - x.n); if (!L.length) return null; const main = L.find(x => x.w.attacker === P || x.w.attacker === x.c) || L[0], w = main.w, from = Math.min(...L.map(x => x.w.start));
    const own = E.own, won = [], lost = []; for (const h of M.playable) if (own[h] !== G.owner[h]) { if (G.owner[h] === P) won.push(h); else if (own[h] === P) lost.push(h); }
    const pop = l => Math.round(l.reduce((s, h) => s + (G.pop[h] || 0), 0)), names = l => {
      const S = new Set(l), t = M.places.filter(p => S.has(p.i) && p.p >= 20000).sort((a, b) => b.p - a.p).map(p => p.n), D = new Map(); for (const h of l) D.set(M.district[h], (D.get(M.district[h]) || 0) + 1);
      const d = [...D].filter(([k, n]) => M.districts[k] && n * 2 >= Peace.distHexes(k).length).sort((a, b) => b[1] - a[1]).map(([k]) => M.districts[k].n), part = [...D].filter(([k]) => M.districts[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => `part of ${M.districts[k].n}`), all = [...new Set([...t.slice(0, 4), ...d])]; return all.length ? all.slice(0, 6) : part;
    };
    const men = { we: 0, they: 0 }; for (const { w: x } of L) { const a = x.a === P; men.we += Math.round(Math.max(0, (a ? x.ca : x.cb) || 0)); men.they += Math.round(Math.max(0, (a ? x.cb : x.ca) || 0)); }
    const got = deal && !deal.no.length ? (deal.x === P ? 1 : -1) * (deal.gov || deal.rep || deal.rel ? 1 : 0) : 0, d = won.length - lost.length || got, v = how || (d > 0 ? 'won' : d < 0 ? 'lost' : 'even');
    const H = w.home, N = this.home(), rows = H ? ['stab', 'govs', 'tension', 'gdp'].map(k => ({ k, from: H[k], to: N[k] })) : []; if (H && (H.sanc || N.sanc)) rows.splice(3, 0, { k: 't', n: 'Sanctions on us', from: `${H.sanc}`, to: `${N.sanc} ${N.sanc === 1 ? 'country' : 'countries'}`, g: Math.sign(H.sanc - N.sanc) });
    const rep = deal && deal.rep && G.dip.rep.find(r => r.f === deal.y && r.t === deal.x && r.until > G.day + 3640), pay = rep && (rep.t === P ? `${cname(rep.f)} pays us ${money(rep.amt)} a year for ten years.` : `We pay ${cname(rep.t)} ${money(rep.amt)} a year for ten years.`), gov = deal && deal.gov === 'puppet' && deal.x === P ? `${cname(deal.y)} gets a government that is friendly to us.` : '';
    const note = pay || gov || (H && H.party !== N.party ? `The war began under ${H.party}. Now ${N.party} leads the government.` : N.sanc > (H ? H.sanc : 0) ? `The sanctions can end after a year of peace.` : `A truce holds until ${dateStr(G.day + 1825)}.`), big = l => l.slice().sort((a, b) => (G.pop[b] || 0) - (G.pop[a] || 0))[0];
    return { foe: main.c, foes: [main, ...L.filter(x => x !== main)].map(x => x.c), how: v, about: main.about, from, days: G.day - from, hexes: { won: won.length, lost: lost.length }, people: { won: pop(won), lost: pop(lost) }, places: { won: names(won), lost: names(lost) }, men, will: main.will, home: rows, hex: big(won.length >= lost.length ? won : lost) ?? facing(P, [main.c])[0] ?? homeCap(P), note };
  },

  /* -------- in words */
  // why a war ends, for the news: the side that wanted it less
  farewell(w) {
    const c = this.inWar(w, w.a) <= this.inWar(w, w.b) ? w.a : w.b, v = Math.round(this.inWar(w, c));
    return `${c === G.player ? 'Our' : cname(c) + "'s"} will to fight was ${v}. ${this.why(c)}`.trim().replace(/\.$/, '');
  },
  // the three biggest reasons why the will fell
  why(c) { const L = (this.lines(c) || []).slice(1).filter(x => x[2] <= -0.5).sort((a, b) => a[2] - b[2]).slice(0, 3); return L.length ? `Biggest reasons: ${L.map(x => `${WILLWORD[x[0]]} −${Math.round(-x[2])}`).join(', ')}` : ''; },
  // what the screen needs about a country at war, or null: { will, start: { text, v, parts: [[text, points]] }, lines: [{ k, text, v, sub }], cut, line, lost, sign }
  // the lines are whole numbers that add up to the will; cut: the sum was below 0 or above 100
  report(c, ours = c === G.player) {
    const L = this.lines(c); if (!L) return null; const raw = L.reduce((s, x) => s + x[2], 0), will = Math.round(this.sum(L)), top = this.wars(c).map(w => this.role(w, c)).reduce((a, b) => (b.v > a.v ? b : a));
    const word = t => (ours ? t : t.replace(/^We hold /, 'QQ').replace(/^They hold /, 'We hold ').replace('QQ', 'They hold ').replace(/^We /, 'They ').replace(/\b[Oo]ur\b/g, m => (m === 'Our' ? 'Their' : 'their')));
    const l = L.slice(1).filter(x => Math.abs(x[2]) >= 0.5).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).map(x => ({ k: x[0], text: word(x[1]), v: Math.round(x[2]) }));
    const start = Math.round(top.v), cut = raw < 0 || raw > 100, off = (cut ? Math.round(raw) : will) - start - l.reduce((s, x) => s + x.v, 0); if (l.length) { l[l.length - 1].v += off; if (!l[l.length - 1].v) l.pop(); }
    else if (off) { const x = L.slice(1).sort((a, b) => b[2] * off - a[2] * off)[0]; if (x) l.push({ k: x[0], text: word(x[1]), v: off }); }   // many small lines: the biggest stands for all
    const eco = l.find(x => x.k === 'economy'), d = eco ? this.damage(c) : 0; if (d >= 0.005) eco.sub = `of this war damage: −${Math.min(-eco.v, Math.max(1, Math.round(WILL.eco * 100 * d)))}`;
    const w = c === G.player ? null : findWar(c, G.player);
    return { will, start: { text: word(top.l[0][0]), v: start, parts: top.l.map(x => [word(x[0]), Math.round(x[1])]) }, lines: l, cut, line: Math.round(this.line(c) * 100), lost: Math.round(this.lost(c) * 100), sign: w ? this.wants(w, c) : '' };
  },
  // what an enemy would do now, in one line
  wants(w, c) {
    if (this.broken(c)) return 'They accept any terms'; const P = G.player, W = wsFor(w, c) >= 0 ? c : P, L = this.foe(w, W), N = { districts: ['we get whole districts', 'they get whole districts'], keep: ['each keeps what it holds'], white: ['the old borders'] };
    for (const s of this.specs(w, W, L)) { const land = Peace.build(W, L, s).land, moved = [...land].some(([h, o]) => G.owner[h] !== o); if (this.judge(w, c, land).ok) return `They would sign: ${!moved ? N.white[0] : s.part ? 'a part of the land changes hands' : N[s.preset][W === c && N[s.preset][1] ? 1 : 0]}`; }
    return 'They want to fight on';
  },
  // share of the output of a country that war damage takes away
  damage(c) { let a = 0, d = 0; for (const h of landLists('ctrl').l[c]) { const v = M.out[h] || 0; a += v; d += v * Dmg.at(h) / 100; } return a ? d / a : 0; },
};
const WILLWORD = { land: 'land under the enemy', capital: 'the capital', men: 'men lost', battles: 'battles', economy: 'the economy', army: 'the cost of the army', pool: 'no men to call up', gains: 'gains', aim: 'the war aim' };
// wars of older saves: the start value is worked out once, with what the war has cost so far
saveStep('will', () => {
  for (const w of G.wars) if (Will.counts(w)) for (const c of [w.a, w.b]) {
    const key = w.a === c ? 'ra' : 'rb'; if (w[key]) continue; w.r0 = [w.routA || 0, w.routB || 0];
    const exh = G.cs[c].exh || 0; G.cs[c].exh = 0; const r = Will.role(w, c); G.cs[c].exh = exh;
    const t = Math.round(0.4 * Math.max(0, exh - (w.start < 0 ? (defOf(c).atWar || NODEF).exhaustion || 0 : 0))); if (t) { r.l.push(['The war so far', -t]); r.v = Math.max(WILL.min, r.v - t); }
  }
});

/* ---------------------------------------------------------------- hooks */
(function () {
  // who lost what, how long it took and why it ended. After a collapse (w.told) the reason has been in the news already
  const peaceNews = (w, a, b, why) => {
    const P = G.player, us = a === P || b === P, L = [a, b].filter(c => w.lose[c]), n = w.lose[a] + w.lose[b], s = v => (v === 1 ? '' : 's');
    const land = c => `${c === P ? 'We lose' : `${cname(c)} loses`} ${w.lose[c]} hex${w.lose[c] === 1 ? '' : 'es'}, ${Math.max(1, Math.round(100 * w.lose[c] / Math.max(1, w.had[c])))}% of ${c === P ? 'our' : 'its'} land`;
    const text = `${us ? `Peace with ${cname(a === P ? b : a)}` : `${cname(a)} and ${cname(b)} make peace`} after ${(G.day - w.start).toLocaleString('en')} day${s(G.day - w.start)}. ${L.length ? L.map(land).join('. ') : 'The borders stay as they were before the war'}${why ? `. ${why}` : ''}`;
    if (!Will.counts(w)) return;   // rebels and civil wars: the line of Soc.onPeace says it
    News.tell('peace', [a, b], text, M.countries[L[0] ?? b].cap, { k: us ? 'good' : 'info', quiet: us, s: 3 + Math.min(1.5, n / 100), to: w.told ? 'log' : n >= 50 ? 'msg' : undefined });
  };
  // every peace brings a truce, and a seat lost in it moves for good
  const mp = makePeace;
  makePeace = function (a, b, kind) {
    const w = findWar(a, b), real = w && Will.counts(w), why = real && !w.told && G.dip ? Will.farewell(w) : '';
    // our war with one of them goes on: the land we hold there is not theirs to give away
    const P = G.player, ours = real && !Peace.busy && (a === P || b === P) && G.dip, was = ours ? Res.snap({ c: a === P ? b : a }) : null, whyUs = ours ? Will.farewell(w) : '';
    const mine = new Map(); if (w && a !== P && b !== P && !Peace.joint) for (const h of ctrlHexes(P)) { const o = G.owner[h]; if (G.ctrl[h] === P && (o === a || o === b) && atWar(P, o)) mine.set(o, (mine.get(o) || 0) + 1); }
    if (real && G.dip && (a === P || b === P)) Will.closing(w);
    mp(a, b, kind);
    if (!w || findWar(a, b) || !G.dip) return;
    peaceNews(w, a, b, why);
    for (const [o, n] of mine) logMsg(`${cname(o === a ? b : a)} makes peace with ${cname(o)}. ${n} hex${n > 1 ? 'es' : ''} that we hold stay${n > 1 ? '' : 's'} with us. Our war goes on`, 'info');
    Will.over(a); Will.over(b);
    Peace.addTruce(a, b); hexListsDirty(); Capital.check(a); Capital.check(b);
    if (ours) Peace.report(a === P ? b : a, was, whyUs);
  };
  // the computer does not break truces; anyone who does pays for it
  const pd = Pol.declare.bind(Pol);
  Pol.declare = function (a, b, opts) { if (a !== G.player && Peace.truce(a, b)) return; return pd(a, b, opts); };
  const dw = declareWar;
  declareWar = function (a, b, text) {
    const P = G.player, us = (a === P || b === P) && !atWar(a, b) && G.dip && G.pol && G.pol[P], home = us && (Will.pre || Will.home());   // our numbers before the war, for its story
    if (!atWar(a, b) && a !== b && Peace.truce(a, b)) Peace.breakTruce(a, b); const r = dw(a, b, text); if (us) { const w = findWar(a, b); if (w) w.home = home; } return r;
  };
  // no brigades of the zone's country in a demilitarised zone
  const ce = canEnter;
  canEnter = function (c, h) { return ce(c, h) && !Peace.inZone(c, h); };
  onDay(7, () => { if (G.dip) Peace.monthly(); });

  Mil2.capitulations = () => Will.collapse();
})();
