/* Europe 2026 — peace: deals you build, truces, demilitarised zones, reparations, released nations,
   joint peace with allies, demands and offers from the other side, and governments that move when the capital falls */

/* ---------------------------------------------------------------- capitals */
const Capital = {
  // where the government can go: the biggest cities still held, away from the front
  options(c) {
    const foeNear = h => { const seen = new Set([h]); let q = [h]; for (let d = 0; d < 3; d++) { const nq = []; for (const x of q) for (let k = 0; k < 6; k++) { const j = M.nb[x * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] !== c && atWar(c, G.ctrl[j])) return true; nq.push(j); } q = nq; } return false; };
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
    if (c === G.player && opts.length > 1 && typeof UI !== 'undefined' && UI.eventCard) {
      UI.eventCard({ kind: 'bad', title: forGood ? 'A new capital' : 'The government leaves the capital', hex: to.h,
        text: forGood ? `We no longer hold our old capital. Where should the government sit from now on?` : `${hexName(lost)} has fallen. The government has moved to ${to.n} for now. Choose where it sits until we retake the capital.`,
        options: opts.slice(0, 3).map(o => ({ label: `Govern from ${o.n}`, effect: `${fmtPop(o.p)} people${o.s < o.p ? ', close to the front' : ''}`, fn: () => { if (G.ctrl[o.h] === c) { this.set(c, o.h); if (forGood) G.caph[c] = o.h; } } })) });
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
  flipHex = function (h, c) {
    const prev = G.ctrl[h];
    fh(h, c); c = G.ctrl[h];   // it may have gone back to an ally
    if (prev === c || !G.capx) return;
    // the seat fell: the government moves (a fallen temporary capital is news too)
    if (prev >= 0 && prev < NC() && M.countries[prev] && M.countries[prev].cap === h) {
      if (!(M.flags[h] & 4) || G.owner[h] !== prev) logMsg(`${cname(prev)}'s capital ${hexName(h)} has fallen to ${cname(c)}`, prev === G.player ? 'bad' : (c === G.player ? 'good' : 'info'), h);
      hexListsDirty(); Capital.move(prev, h, false);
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
    Pol.allAddRel(a, -15, k => k !== b); Pol.addRel(a, b, -30);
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
  outside(c, from, s) { const seen = new Set([from]); let q = [from]; for (let d = 0; d < 12 && q.length; d++) { const nq = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] === c && !s.has(j) && room(c, j) > 0) return j; nq.push(j); } q = nq; } return nearestOwn(c, from); },

  /* -------- reparations */
  repAmt(y, lvl) { return Math.round(G.ec[y].gdp * (lvl === 2 ? 0.015 : 0.005) * 100) / 100; },
  monthly() {
    this.ensure();
    for (const e of G.ec) if (e) { e.repIn = 0; e.repOut = 0; }
    G.dip.rep = G.dip.rep.filter(r => r.until > G.day && G.ec[r.f] && G.ec[r.t]);
    for (const r of G.dip.rep) {
      const f = G.ec[r.f], t = G.ec[r.t];
      if (f.bankrupt > 0 || atWar(r.f, r.t)) continue;   // nothing is paid during a default or a new war
      f.debt += r.amt / 12; t.debt -= r.amt / 12; f.repOut += r.amt; t.repIn += r.amt;
    }
    G.dip.dmz = G.dip.dmz.filter(z => z.until > G.day);
    G.dip.truce = G.dip.truce.filter(t => t.until > G.day);
    // a seat that is no longer ours (claims, referendums, breakaways) moves for good
    this.fixSeats();
  },

  /* -------- allies fighting the same enemy */
  coBelligerents(x, y) {
    const out = [];
    for (const w of G.wars) {
      if (w.civil || w.rebel) continue;
      const k = w.a === y ? w.b : w.b === y ? w.a : -1;
      if (k < 0 || k === x || atWar(k, x) || out.includes(k)) continue;
      if (Pol.allied(x, k) || (G.client && (G.client[k] === x || G.client[x] === k)) || Pol.rel(x, k) >= 40) out.push(k);
    }
    return out;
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
      if (best.length < 3) continue;
      const name = `${culName(k)} Republic`;
      out.push({ cul: k, hexes: best, name: M.countries.some(c => c.n === name) ? `Free ${culName(k)} State` : name, pop: best.reduce((s, h) => s + (G.pop[h] || 0), 0) });
    }
    return out.sort((a, b) => b.pop - a.pop).slice(0, 4);
  },
  release(x, y, rel) {
    const hs = rel.hexes.filter(h => G.owner[h] === y && (G.ctrl[h] === y || G.ctrl[h] === x)); if (hs.length < 2 || NC() >= 118) return -1;
    hs.sort((a, b) => (G.pop[b] || 0) - (G.pop[a] || 0));
    const cols = ['#6f8f6a', '#8a7aa8', '#a8876a', '#6a8fa0', '#9a6a7a', '#7f8f5a'];
    const i = addCountry({ parent: y, name: rel.name, col: cols[NC() % cols.length], cap: hs[0], pop: Math.round(hs.reduce((a, h) => a + (G.pop[h] || 0), 0)), cul: rel.cul, gov: 'hyb', kind: 'released', gdpShare: Math.max(0.005, hs.length / Math.max(1, M.countries[y].hexes) * 0.6), leaderTitle: 'President', leader: makeName(y), party: rel.name + ' Front', fam: 'nat' });
    if (i < 0) return -1;
    for (const h of hs) { G.owner[h] = i; G.ctrl[h] = i; G.integ[h] = 60; G.unrest[h] = Math.max(0, G.unrest[h] - 25); }
    hexListsDirty(); rebuildIndex();
    for (const u of G.units) if (u.c === y && G.ctrl[u.h] === i) { const h = nearestOwn(y, u.h); if (h >= 0) { moveUnit(u, h); u.ord = null; u.path = null; } }
    const n = Math.max(1, Math.min(4, Math.round(hs.length / 5)));
    for (let k = 0; k < n; k++) addUnit(i, 'infantry', hs[k % hs.length], { men: 3500, org: 0.85, exp: 0.15 });
    G.cs[i].mp = 15000;
    Pol.setBase(i, y, -60); Pol.setBase(i, x, 80); G.dip.allies.push([x, i]);
    G.dip.recog = G.dip.recog || []; G.dip.recog.push([x, i]);
    this.addTruce(i, y);
    dirtyMap = true;
    logMsg(`${rel.name} is set free from ${cname(y)} under the peace with ${cname(x)}`, x === G.player || y === G.player ? 'good' : 'info', hs[0]);
    return i;
  },

  /* -------- a deal: x makes the demands, y gives way
     spec: { preset: 'keep'|'districts'|'white', part: [districts] of y where x keeps the hexes it holds, d: {district: 1 cede to x | 0 back to its owner | 2 y keeps x's district},
             gov: null|'puppet'|'regime', rep: 0|1|2, dmz: bool, rel: culture|null, allies: bool, cap: capitulated } */
  distHexes(d) {
    if (!this._dh || this._dh.day !== G.day) { const m = new Map(); for (const h of M.playable) { const k = M.district[h]; let a = m.get(k); if (!a) m.set(k, a = []); a.push(h); } this._dh = { day: G.day, m }; }
    return this._dh.m.get(d) || [];
  },
  build(x, y, spec) {
    const land = peaceMap(x, y, spec.preset || 'keep');
    for (const k of spec.part || []) for (const h of this.distHexes(k)) if (G.owner[h] === y && G.ctrl[h] === x) land.set(h, x);
    if (spec.d) for (const k in spec.d) {
      const v = spec.d[k];
      for (const h of this.distHexes(+k)) {
        if (G.ctrl[h] !== x && G.ctrl[h] !== y) continue;   // a third country holds it: that is for its own peace
        if (G.owner[h] === y) { if (v === 1) land.set(h, x); else if (G.ctrl[h] === x) land.set(h, y); else land.delete(h); }
        else if (G.owner[h] === x && G.ctrl[h] === y) land.set(h, v === 2 ? y : x);
      }
    }
    const no = this.fair(x, y, spec, land); let rel = null;
    if (spec.rel != null && !no.rest) { rel = this.releasable(y, land).find(r => r.cul === spec.rel) || null; if (rel) for (const h of rel.hexes) if (G.ctrl[h] === x || land.has(h)) land.set(h, y); }
    const allies = spec.allies ? this.coBelligerents(x, y) : [];
    return { x, y, spec, land, rel, allies, gov: (!no.rest && spec.gov) || null, rep: no.rest ? 0 : spec.rep || 0, dmz: !!spec.dmz && !no.rest, cap: !!spec.cap, no: no.l };
  },
  // y has given up, so nobody judges the terms any more: x gets only its share. Land: districts in which it holds a hex and its own claims,
  // nothing when it holds nothing. A new government, reparations and the like: only for the winner that holds most. Takes the rest out of
  // the deal and returns { l: what was taken out, in words, rest: true when only the land is left }
  fair(x, y, spec, land) {
    const w = findWar(x, y), l = []; if (!w || !(spec.cap || (Will.counts(w) && Will.broken(y)))) return { l };
    const mine = this.share(x, y); let n = 0; for (const [h, o] of land) if (o === x && G.owner[h] === y && G.ctrl[h] !== x && !mine(h)) { land.delete(h); n++; }
    if (n) l.push(mine.none ? `${cname(y)} gives us no land: we hold none of it` : `${n} hexes of ${cname(y)} are not for us to take: we hold nothing in those districts`);
    const most = this.top(x, y), rest = most !== x; if (rest && (spec.gov || spec.rep || spec.dmz || spec.rel != null)) l.push(most < 0 ? 'Only the land we hold counts now' : `${cname(most)} holds more of ${cname(y)} than ${x === G.player ? 'we do' : cname(x)}: only the land is ours to settle`);
    return { l, rest };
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
    const vX = valueOf(x), vY = valueOf(y);
    let held = 0, unheld = 0, keeps = 0, back = 0;
    for (const [h, o] of deal.land) {
      const ow = G.owner[h], v = M.value[h];
      if (ow === y && o === x) { if (G.ctrl[h] === x) held += v; else unheld += v; }
      else if (ow === x && o === y) keeps += v;
      else if (ow === x && o === x && G.ctrl[h] === y) back += v;
    }
    const items = [];
    const add = (n, v) => { if (Math.abs(v) >= 0.5) items.push([n, v]); return v; };
    let ask = 0;
    ask += add('Land you hold', 1.4 * 100 * held / vY);
    ask += add('Land you do not hold', 2.5 * 100 * unheld / vY);
    ask += add('They hand back your land', 1.2 * 100 * back / vX);
    ask += add('They keep some of your land', -1.0 * 100 * keeps / vX);
    const land = ask;
    if (deal.rel) { let v = 0; for (const h of deal.rel.hexes) v += M.value[h]; ask += add(`Free ${deal.rel.name}`, 8 + 100 * v / vY); }
    if (deal.gov) ask += add(deal.gov === 'puppet' ? 'Friendly government' : 'New regime', deal.gov === 'puppet' ? 70 : 55);
    if (deal.rep) ask += add('Reparations', deal.rep === 2 ? 30 : 12);
    if (deal.dmz) ask += add('Demilitarised zone', 10);
    for (const k of deal.allies) { let v = 0; for (const h of M.playable) if (G.owner[h] === y && G.ctrl[h] === k) v += M.value[h]; v *= 100 / vY; ask += add(`${cname(k)} keeps what it holds`, v - Math.min(8, 2 * v)); }   // peace with a second enemy is worth something, as much as that enemy holds
    if (deal.cap || (Will.counts(w) && Will.broken(y))) return { ok: true, give: ask, ask, items, s: 0, cap: true };
    const r = Will.judge(w, y, deal.land, ask - land);
    return { ok: r.ok, give: ask + r.s, ask, items, s: r.s };
  },
  apply(deal) {
    const { x, y } = deal; if (!findWar(x, y)) return;
    this.ensure();
    const left = this.coBelligerents(x, y).filter(k => !deal.allies.includes(k));
    const yLeft = deal.cap ? [] : this.coBelligerents(y, x);
    for (const [h, o] of deal.land) G.ctrl[h] = o;
    makePeace(x, y, 'keep');
    hexListsDirty();
    if (deal.gov === 'puppet') installPuppet(x, y); else if (deal.gov === 'regime') imposeRegime(x, y);
    if (deal.rel) this.release(x, y, deal.rel);
    if (deal.rep && G.ec[y]) { const amt = this.repAmt(y, deal.rep); G.dip.rep.push({ f: y, t: x, amt, until: G.day + 3650 }); logMsg(`${cname(y)} will pay ${cname(x)} ${money(amt)} a year for ten years`, x === G.player || y === G.player ? 'info' : 'info'); }
    if (deal.dmz) { const n = this.addZone(x, y, null); if (n) logMsg(`${cname(y)} keeps its brigades out of ${n} hexes along the border with ${cname(x)} for ten years`, 'info'); }
    for (const k of deal.allies) if (findWar(k, y)) { makePeace(k, y, 'keep'); logMsg(`${cname(k)} makes peace with ${cname(y)} too, keeping what it holds`, k === G.player || y === G.player ? 'good' : 'info'); }
    // leaving allies to fight on alone is remembered
    for (const k of left) if (findWar(k, y)) { Pol.addRel(x, k, -20); logMsg(`${cname(x)} made a separate peace with ${cname(y)}, leaving ${cname(k)} to fight on`, x === G.player || k === G.player ? 'bad' : 'info'); }
    for (const k of yLeft) if (findWar(k, x)) Pol.addRel(y, k, -20);
    Capital.check(x); Capital.check(y);
    dirtyMap = true;
  },
  // what the land changing hands brings to c: people, cultures, unrest risk, output, resources
  landInfo(c, land) {
    let n = 0, pop = 0, kin = 0, out = 0, mine = 0; const cul = new Map(), res = new Map();
    for (const [h, o] of land) {
      if (o !== c || G.owner[h] === c) continue;
      n++; const p = G.pop[h] || 0; pop += p; kin += p * kinShare(c, h) / 100; out += M.out[h] || 0;
      cul.set(M.cul1[h], (cul.get(M.cul1[h]) || 0) + p * M.csh[h] / 100); cul.set(M.cul2[h], (cul.get(M.cul2[h]) || 0) + p * (100 - M.csh[h]) / 100);
      for (let r = 0; r < M.resNames.length; r++) { const a = M.res[h * M.resNames.length + r]; if (a > 0 && a < 255) res.set(r, (res.get(r) || 0) + a); }
    }
    if (!n) return null;
    for (const h of ownHexes(c)) mine += M.out[h] || 0;
    const top = [...cul].filter(([k]) => M.cultures[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${Math.round(100 * v / Math.max(1, pop))}% ${culName(k)}`);
    const own = pop ? kin / pop : 1;
    return { n, pop, cultures: top, risk: own < 0.3 ? 'high' : own < 0.6 ? 'medium' : 'low', out: mine ? 100 * out / mine : 0, res: [...res.keys()].map(r => M.resNames[r]) };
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
    if (typeof PeaceUI !== 'undefined') return PeaceUI.offerCard(c, mode, x, y, spec);
    // no screens (tests): the player says yes to offers and no to demands
    if (ask) this.apply(this.build(x, y, spec));
  },
  // the terms of a deal as short lines, from the point of view of c
  terms(deal) {
    const { x, y } = deal, L = [];
    let gx = 0, gy = 0; for (const [h, o] of deal.land) { if (o === x && G.owner[h] === y) gx++; else if (o === y && G.owner[h] === x) gy++; }
    if (gx) L.push(`${cname(x)} takes ${gx} hex${gx > 1 ? 'es' : ''} of ${cname(y)}`);
    if (gy) L.push(`${cname(y)} keeps ${gy} hex${gy > 1 ? 'es' : ''} of ${cname(x)}`);
    if (!gx && !gy) L.push('Borders go back to how they were');
    if (deal.rel) L.push(`${deal.rel.name} is set free (${deal.rel.hexes.length} hexes)`);
    if (deal.gov) L.push(deal.gov === 'puppet' ? `A government friendly to ${cname(x)} takes over in ${cname(y)} for ten years` : `${cname(y)} adopts a regime like ${cname(x)}'s`);
    if (deal.rep) L.push(`${cname(y)} pays ${cname(x)} ${money(this.repAmt(y, deal.rep))} a year for ten years`);
    if (deal.dmz) L.push(`${cname(y)} keeps its brigades out of a strip along the border for ten years`);
    if (deal.allies.length) L.push(`${deal.allies.map(cname).join(', ')} make${deal.allies.length > 1 ? '' : 's'} peace too, keeping what ${deal.allies.length > 1 ? 'they hold' : 'it holds'}`);
    L.push('A five-year truce follows'); if (deal.no) L.push(...deal.no);
    return L;
  },
};

/* ---------------------------------------------------------------- the will to fight
   One number from 0 to 100 for each country at war. It is always the start value plus the lines below it, worked out new from
   the state of the country; nothing in it counts days. Low will makes brigades weaker, deals cheaper and collapse easier.
   Civil wars and rebels are outside of it and keep their own ends. */
const WILL = {
  start: { home: ['We defend our home', 80], claim: ['We attack with a reason', 60], attack: ['We attack without a reason', 50], near: ['We help a friend next door', 50], far: ['We help a friend far away', 35] },
  kin: 10, gov: 5, mood: 0.2, tired: 0.3, min: 20, max: 95,                    // what is added to the reason, and the limits of the start value
  land: 50, capital: 10, men: 55, battles: 15, eco: 0.7, ecoMax: 20, army: 5, pool: 8, gain: 25, gainMax: 10, aim: 8,
  worn: 20, idle: 30, still: 0.03, slope: 1.2, part: 0.2, partWill: 0.006,                             // worn out, and the same when neither side holds 3% of the other; price of peace for each point of will; the least a side that is clearly ahead wants to keep
  weak: 40, weakMax: 0.2, careful: 0.4,                                         // brigades fight worse under this will, by so much at will 0; better odds a worn out computer country waits for
  people: 0.7, capitalX: 3, line0: 0.5, line: 0.003,                            // share lost: weight of the people, the capital counts three times; the line of collapse at will 0, and for each point
};
const Will = {
  counts: w => !w.civil && !w.rebel,
  wars(c) { return G.wars.filter(w => this.counts(w) && (w.a === c || w.b === c)); },
  foe: (w, c) => (w.a === c ? w.b : w.a),
  atWar(c) { for (const w of G.wars) if ((w.a === c || w.b === c) && this.counts(w)) return true; return false; },

  // why c fights in this war and with how much will it starts: { k, v, l: [[text, points]] }. Fixed when it is first asked for
  role(w, c) {
    const key = w.a === c ? 'ra' : 'rb'; if (w[key]) return w[key];
    const o = this.foe(w, c), first = w.start < 0 ? { RUS: 57, UKR: 82 }[M.countries[c].a3] : undefined;
    let k, l, friend;
    if (first !== undefined) { k = w.a === c ? 'attack' : 'home'; l = [['After four years of war', first]]; }
    else {
      const reason = x => (x.cbo || (x.cb ?? -1) >= 0 ? 'claim' : 'attack'), third = G.wars.filter(x => x !== w && this.counts(x));
      // no attacker, or not one of the two: somebody joined. A helper has a friend at war with the same enemy
      const joined = w.attacker == null || (w.attacker !== c && w.attacker !== o);
      friend = joined && w.a === c ? third.map(x => (x.a === o ? x.b : x.b === o ? x.a : -1)).find(f => f >= 0 && f !== c && Pol.allied(c, f)) : undefined;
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
    const cs = G.cs[c]; if (cs.w0) return cs.w0; const e = G.ec[c]; let men = 0, n = 0, upk = 0; for (const u of G.units) if (u.c === c) { men += fullMen(u); n++; upk += TYPES[u.t].upk; }
    return cs.w0 = { day: G.day, cas: cs.cas, men, n, gdp: e ? e.gdp : 1, lost: this.lost(c), army: e ? 100 * upk * e.upk / e.gdp : 0, cost: 0 };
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
    if (G.day % 5) return; const upk = new Float64Array(NC()); for (const u of G.units) upk[u.c] += TYPES[u.t].upk;
    for (let c = 0; c < NC(); c++) {
      const cs = G.cs[c], e = G.ec[c]; if (!cs || !e || !this.atWar(c)) { if (cs && cs.w0) this.over(c); continue; }
      const s = this.begin(c), cost = upk[c] * e.upk, aid = cost > 0 ? Math.max(0, Math.min(0.5, ((e.last && e.last.aid) || 0) / cost)) : 0; s.cost += 100 * cost * (1 - aid) / s.gdp * 5 / 365;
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
    for (const w of this.wars(P)) { const c = this.foe(w, P); say(c, 'out', WILL.worn, `${cname(c)} is worn out. It may accept a deal`, 'good'); }
  },

  /* -------- who signs what */
  // the will at which c is worn out in this war: earlier when there is nothing on the map worth going on for. Whoever started
  // with little will has to lose 10 points first, otherwise a helper would go home in the week it came
  worn(w, c) { return Math.min(Math.max(this.held(w.a, w.b), this.held(w.b, w.a)) < WILL.still ? WILL.idle : WILL.worn, this.role(w, c).v - 10); },
  // would c sign this map (hex: new owner)? extra: what else it has to give, in points. { ok, s: points above or below yes }
  judge(w, c, land, extra = 0) {
    const o = this.foe(w, c), Vc = this.value(c), Vo = this.value(o), r = this.role(w, c), will = this.inWar(w, c); let got = 0, gave = 0, has = 0, asks = false;
    for (const [h, k] of land) {
      const was = G.owner[h], v = M.value[h], now = G.ctrl[h];
      if (was === o) { if (now === c) has += v; if (k === c) got += v; } else if (was === c && k === o) { gave += v * (now === o ? 1.4 : 2.5); if (now !== o) asks = true; }
    }
    got *= 100 / Vo; has *= 100 / Vo; gave *= 100 / Vc;
    const ws = wsFor(w, c) || 0, whole = gave < 0.5, or = this.role(w, o).k;
    // offered at least all it holds of the other: enough for a country that has its war aim, and for anybody when the other has collapsed
    if (!extra && has > 0 && got >= has * 0.999 && (whole ? this.aimHeld(w, c) || this.broken(o) : !asks && this.broken(o))) return { ok: true, s: 50 };
    // clearly ahead: a tired winner asks for less, never for nothing
    if (ws >= 15 && has >= 3 && got < has * (WILL.part + WILL.partWill * will)) return { ok: false, s: -99 };
    if (!extra && whole && (r.k === 'home' || ((or === 'near' || or === 'far') && has < 0.5))) return { ok: true, s: 50 };   // attacked and left whole, or a helper that goes home and holds nothing
    const aim = r.k !== 'home' && got > 0 && got >= has * 0.6 && this.aimHeld(w, c) ? 40 : 0, ground = 100 * ((w.a === c ? w.occA - w.occB : w.occB - w.occA) || 0);
    let s = got - gave - ground - (aim ? 0 : 0.5 * (ws - ground)) + WILL.slope * (this.worn(w, c) - will) + aim + (capFallen(c) ? 40 : 0);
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
      if (first) logMsg(`${cname(c)} gives up after ${G.day - Math.min(...W.map(w => w.start))} days. ${this.why(c)}`, foes.includes(P) ? 'good' : 'info', homeCap(c));
      for (const w of W) w.told = 1;   // no second reason in the Journal
      for (const f of foes) if (f !== P) makePeace(f, c, G.pol[f] && G.pol[f].gov !== 'dem' && foes.length === 1 && rnd() < 0.35 ? 'puppet' : rnd() < 0.5 ? 'districts' : 'keep');
      if (us && first) { if (this.held(P, c) > 0) peaceTermsDialog(c, true); else this.noShare(c); }
    }
  },
  // somebody else beat them: we hold none of their land and get none
  noShare(c) {
    const P = G.player; UI.eventCard({ kind: 'war', title: `${cname(c)} gives up`, hex: homeCap(c), text: `${cname(c)} gives up to everyone it fights. We hold none of its land, so we get none.`,
      options: [{ label: 'Make peace', effect: 'The old borders and a five-year truce.', fn: () => { if (findWar(P, c)) makePeace(P, c, 'keep'); } }, { label: 'Keep fighting', effect: 'Our war with them goes on.', fn: () => { } }] });
  },
  // giving up, from the card or from the button on the war page: every enemy keeps what it holds
  end() { const P = G.player; for (const f of this.wars(P).map(w => this.foe(w, P))) if (findWar(P, f)) makePeace(P, f, 'keep'); },
  keeps: foes => `${foes.map(cname).join(', ')} keep${foes.length > 1 ? '' : 's'} what ${foes.length > 1 ? 'they hold' : 'it holds'}`,
  // for the button: null while we stand, else what giving up means
  giveUp() { const P = G.player; return this.atWar(P) && this.broken(P) ? `${this.keeps(this.wars(P).map(w => this.foe(w, P)))}. A five-year truce follows.` : null; },
  // the player is never forced: the generals ask, and ask again only when another tenth of the country is lost
  ask() {
    const P = G.player, cs = G.cs[P], lost = this.lost(P), foes = this.wars(P).map(w => this.foe(w, P)), s = this.begin(P), nothing = !ctrlHexes(P).length && !G.units.some(u => u.c === P) && !cs.queue.length;
    if (!nothing && lost < (s.asked ?? -1) + 0.1) return; s.asked = lost;
    const end = () => this.end(), keep = this.keeps(foes);
    if (nothing) return UI.eventCard({ kind: 'bad', title: 'The war is lost', hex: homeCap(P), text: 'Our state has lost its land and its army.', options: [{ label: 'The war is lost', effect: `${keep}.`, fn: end }] });
    UI.eventCard({ kind: 'bad', title: 'We cannot go on', hex: homeCap(P), text: `${Math.round(lost * 100)}% of the country is lost${capFallen(P) ? ', the capital too' : ''}. ${this.of(P) < WILL.weak ? 'The people have lost the will to fight. ' : ''}The generals say the war cannot be won.`,
      options: [{ label: 'Give up', effect: `${keep}. A five-year truce follows.`, fn: end },
        { label: 'Look at the terms', effect: 'Opens the peace window.', fn: () => { const f = foes.filter(x => findWar(P, x)).sort((x, y) => this.held(y, P) - this.held(x, P))[0]; if (f != null) peaceTermsDialog(f, false); } },
        { label: 'Fight on', effect: 'The war goes on. They ask again when another tenth of the country is lost.', fn: () => { } }] });
  },
  // every ten days: computer countries make peace with each other, or an offer to us
  deals() {
    if (G.day % 10) return; this.collapse(); const P = G.player;
    for (const w of [...G.wars]) {
      if (!this.counts(w) || w.ws === undefined || !G.wars.includes(w) || !G.ec[w.a] || !G.ec[w.b]) continue;
      if (w.a === P || w.b === P) { this.offer(w, this.foe(w, P)); continue; }
      const W = w.ws >= 0 ? w.a : w.b, L = this.foe(w, W);
      for (const spec of this.specs(w, W, L)) { const land = Peace.build(W, L, spec).land; if (this.judge(w, L, land).ok && this.judge(w, W, land).ok) { this.sign(w, W, L, land); break; } }
    }
  },
  sign(w, W, L, land) {
    const back = ![...land].some(([h, o]) => G.owner[h] !== o);
    for (const c of [W, L]) { const r = this.role(w, c); if (back && r.f !== undefined && findWar(r.f, this.foe(w, c))) { const t = `${cname(c)} leaves the war. It helped ${cname(r.f)} for ${G.day - w.start} days`; Pol.addRel(c, r.f, -20); logMsg(t, r.f === G.player ? 'bad' : 'info', homeCap(c)); if (r.f === G.player) UI.notify(t, 'bad', homeCap(c)); } }
    for (const [h, o] of land) G.ctrl[h] = o; makePeace(W, L, 'keep');
  },
  // a computer country at war with us that is worn out, holds what it came for or has lost its capital names the first deal it would sign.
  // It comes back only with other terms, or when its will has fallen by another 10 points
  offer(w, c) {
    const P = G.player, will = this.inWar(w, c); if (this.broken(c) || !(will <= this.worn(w, c) || this.aimHeld(w, c) || capFallen(c))) return;
    const ahead = wsFor(w, c) >= 0, W = ahead ? c : P, L = ahead ? P : c; let spec = null, n = 0;
    for (const s of this.specs(w, W, L)) { const land = Peace.build(W, L, s).land; if (this.judge(w, c, land).ok) { spec = s; for (const [h, o] of land) if (G.owner[h] !== o) n++; break; } }
    if (!spec) return; const k = n ? spec.preset + (spec.part ? '+' : '') : 'white', was = w.said;
    if (was && was.k === k && Math.abs(n - was.n) <= Math.max(3, was.n * 0.25) && will > was.v - 10) return;
    w.said = { k, n, v: will }; Peace.offer(c, ahead ? 'demand' : 'ask', spec);
  },

  /* -------- in words */
  // why a war ends, for the Journal: how long it lasted, and the side that wanted it less
  farewell(w) {
    const c = this.inWar(w, w.a) <= this.inWar(w, w.b) ? w.a : w.b, n = G.day - w.start, v = Math.round(this.inWar(w, c));
    return `The war between ${cname(w.a)} and ${cname(w.b)} lasted ${n} day${n === 1 ? '' : 's'}. ${cname(c)}'s will to fight was ${v}. ${this.why(c)}`.trim();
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
    const t = Math.round(0.4 * Math.max(0, exh - (w.start < 0 ? { RUS: 35, UKR: 55 }[M.countries[c].a3] || 0 : 0))); if (t) { r.l.push(['The war so far', -t]); r.v = Math.max(WILL.min, r.v - t); }
  }
});

/* ---------------------------------------------------------------- hooks */
(function () {
  // every peace brings a truce, and a seat lost in it moves for good
  const mp = makePeace;
  makePeace = function (a, b, kind) {
    const w = findWar(a, b), why = w && Will.counts(w) && !w.told && G.dip ? Will.farewell(w) : '';
    // our war with one of them goes on: the land we hold there is not theirs to give away
    const P = G.player, mine = new Map(); if (w && a !== P && b !== P) for (const h of ctrlHexes(P)) { const o = G.owner[h]; if (G.ctrl[h] === P && (o === a || o === b) && atWar(P, o)) mine.set(o, (mine.get(o) || 0) + 1); }
    mp(a, b, kind);
    if (!w || findWar(a, b) || !G.dip) return;
    if (why) logMsg(why, a === P || b === P ? 'good' : 'info');
    for (const [o, n] of mine) logMsg(`${cname(o === a ? b : a)} makes peace with ${cname(o)}. ${n} hex${n > 1 ? 'es' : ''} that we hold stay${n > 1 ? '' : 's'} with us. Our war goes on`, 'info');
    Will.over(a); Will.over(b);
    Peace.addTruce(a, b); hexListsDirty(); Capital.check(a); Capital.check(b);
  };
  // the computer does not break truces; anyone who does pays for it
  const pd = Pol.declare.bind(Pol);
  Pol.declare = function (a, b, opts) { if (a !== G.player && Peace.truce(a, b)) return; return pd(a, b, opts); };
  const dw = declareWar;
  declareWar = function (a, b) { if (!atWar(a, b) && a !== b && Peace.truce(a, b)) Peace.breakTruce(a, b); return dw(a, b); };
  // no brigades of the zone's country in a demilitarised zone
  const ce = canEnter;
  canEnter = function (c, h) { return ce(c, h) && !Peace.inZone(c, h); };
  onDay(7, () => { if (G.dip) Peace.monthly(); });

  Mil2.capitulations = () => Will.collapse();
})();
