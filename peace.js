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
    for (const u of G.units) if (u.c === y && !u.sail && s.has(u.h)) { const h = this.outside(y, u.h, s); if (h >= 0) { u.h = h; u.path = null; u.ord = null; } }
    rebuildIndex();
    return hexes.length;
  },
  outside(c, from, s) { const seen = new Set([from]); let q = [from]; for (let d = 0; d < 12 && q.length; d++) { const nq = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] === c && !s.has(j)) return j; nq.push(j); } q = nq; } return nearestOwn(c, from); },

  /* -------- reparations */
  repAmt(y, lvl) { return Math.round(G.ec[y].gdp * (lvl === 2 ? 0.015 : 0.005) * 100) / 100; },
  monthly() {
    this.ensure();
    for (const e of G.ec) if (e) { e.repIn = 0; e.repOut = 0; }
    G.dip.rep = G.dip.rep.filter(r => r.until > G.day && G.ec[r.f] && G.ec[r.t]);
    for (const r of G.dip.rep) {
      const f = G.ec[r.f], t = G.ec[r.t];
      if (f.bankrupt > 0 || atWar(r.f, r.t)) continue;   // nothing is paid during a default or a new war
      f.debt += r.amt / 12; t.debt = Math.max(0, t.debt - r.amt / 12); f.repOut += r.amt; t.repIn += r.amt;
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
    const hs = rel.hexes.filter(h => G.owner[h] === y); if (hs.length < 2 || NC() >= 118) return -1;
    hs.sort((a, b) => (G.pop[b] || 0) - (G.pop[a] || 0));
    const cols = ['#6f8f6a', '#8a7aa8', '#a8876a', '#6a8fa0', '#9a6a7a', '#7f8f5a'];
    const i = addCountry({ parent: y, name: rel.name, col: cols[NC() % cols.length], cap: hs[0], pop: Math.round(hs.reduce((a, h) => a + (G.pop[h] || 0), 0)), cul: rel.cul, gov: 'hyb', kind: 'released', gdpShare: Math.max(0.005, hs.length / Math.max(1, M.countries[y].hexes) * 0.6), leaderTitle: 'President', leader: makeName(y), party: rel.name + ' Front', fam: 'nat' });
    if (i < 0) return -1;
    for (const h of hs) { G.owner[h] = i; G.ctrl[h] = i; G.integ[h] = 60; G.unrest[h] = Math.max(0, G.unrest[h] - 25); }
    hexListsDirty(); rebuildIndex();
    for (const u of G.units) if (u.c === y && G.ctrl[u.h] === i) { const h = nearestOwn(y, u.h); if (h >= 0) { u.h = h; u.ord = null; u.path = null; } }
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
     spec: { preset: 'keep'|'districts'|'white', d: {district: 1 cede to x | 0 back to its owner | 2 y keeps x's district},
             gov: null|'puppet'|'regime', rep: 0|1|2, dmz: bool, rel: culture|null, allies: bool, cap: capitulated } */
  distHexes(d) {
    if (!this._dh || this._dh.day !== G.day) { const m = new Map(); for (const h of M.playable) { const k = M.district[h]; let a = m.get(k); if (!a) m.set(k, a = []); a.push(h); } this._dh = { day: G.day, m }; }
    return this._dh.m.get(d) || [];
  },
  build(x, y, spec) {
    const land = peaceMap(x, y, spec.preset || 'keep');
    if (spec.d) for (const k in spec.d) {
      const v = spec.d[k];
      for (const h of this.distHexes(+k)) {
        if (G.owner[h] === y) { if (v === 1) land.set(h, x); else if (G.ctrl[h] === x) land.set(h, y); else land.delete(h); }
        else if (G.owner[h] === x && G.ctrl[h] === y) land.set(h, v === 2 ? y : x);
      }
    }
    let rel = null;
    if (spec.rel != null) { rel = this.releasable(y, land).find(r => r.cul === spec.rel) || null; if (rel) for (const h of rel.hexes) if (G.ctrl[h] === x || land.has(h)) land.set(h, y); }
    const allies = spec.allies ? this.coBelligerents(x, y) : [];
    return { x, y, spec, land, rel, allies, gov: spec.gov || null, rep: spec.rep || 0, dmz: !!spec.dmz, cap: !!spec.cap };
  },
  // what y would give, and what x asks; y accepts when it gives at least as much as is asked
  evaluate(deal) {
    const { x, y } = deal, w = findWar(x, y);
    if (!w) return { ok: false, give: 0, ask: 0, items: [] };
    let vX = 0, vY = 0; for (const h of M.playable) { const o = G.owner[h]; if (o === x) vX += M.value[h]; else if (o === y) vY += M.value[h]; }
    vX = vX || 1; vY = vY || 1;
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
    if (deal.rel) { let v = 0; for (const h of deal.rel.hexes) v += M.value[h]; ask += add(`Free ${deal.rel.name}`, 8 + 100 * v / vY); }
    if (deal.gov) ask += add(deal.gov === 'puppet' ? 'Friendly government' : 'New regime', deal.gov === 'puppet' ? 70 : 55);
    if (deal.rep) ask += add('Reparations', deal.rep === 2 ? 30 : 12);
    if (deal.dmz) ask += add('Demilitarised zone', 10);
    for (const k of deal.allies) { let v = 0; for (const h of M.playable) if (G.owner[h] === y && G.ctrl[h] === k) v += M.value[h]; ask += add(`${cname(k)} keeps what it holds`, 100 * v / vY - 8); }
    let give = wsFor(w, x) + 0.7 * G.cs[y].exh + (capFallen(y) ? 40 : 0) - 10 + (G.day - w.start < 30 ? -25 : 0);
    if (capFallen(y) && lostShare(y) >= 0.5) give += 20;
    if (deal.cap) return { ok: true, give: Math.max(give, ask), ask, items, cap: true };
    return { ok: give >= ask, give, ask, items };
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
  aiDemandSpec(x, y) {
    const w = findWar(x, y), ws = wsFor(w, x) || 0;
    const keep = peaceMap(x, y, 'keep'), dist = peaceMap(x, y, 'districts');
    const cnt = m => { let n = 0; for (const [h, o] of m) if (o === x && G.owner[h] === y) n++; return n; };
    const spec = { preset: cnt(dist) > cnt(keep) ? 'districts' : 'keep', rep: ws >= 65 ? 2 : ws >= 50 ? 1 : 0, dmz: ws >= 55, gov: null, allies: true };
    if (capFallen(y) && lostShare(y) >= 0.45 && G.pol[x] && G.pol[x].gov !== 'dem' && rnd() < 0.5) spec.gov = 'puppet';
    return spec;
  },
  offer(c, mode) {
    const P = G.player, w = findWar(P, c); if (!w) return;
    const ask = mode === 'ask';
    const spec = ask ? { preset: 'keep', rep: (wsFor(w, c) <= -60 && G.cs[c].exh >= 70) ? 1 : 0, allies: true } : this.aiDemandSpec(c, P);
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
    L.push('A five-year truce follows');
    return L;
  },
};

/* ---------------------------------------------------------------- hooks */
(function () {
  // every peace brings a truce, and a seat lost in it moves for good
  const mp = makePeace;
  makePeace = function (a, b, kind) {
    const had = !!findWar(a, b);
    mp(a, b, kind);
    if (!had || findWar(a, b) || !G.dip) return;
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

  // a country that gives up gives up to everyone it fights; the player chooses its own terms
  Mil2.capitulations = function () {
    const P = G.player, done = new Set();
    for (const w of [...G.wars]) {
      if (w.civil || w.rebel) continue;
      for (const L of [w.a, w.b]) {
        if (done.has(L) || !G.ec[L] || M.countries[L].dyn) continue;
        const foes = []; for (const v of G.wars) { if (v.civil || v.rebel) continue; const f = v.a === L ? v.b : v.b === L ? v.a : -1; if (f >= 0 && !foes.includes(f)) foes.push(f); }
        if (!foes.length) continue;
        const lost = lostShare(L), exh = G.cs[L].exh;
        // the capital gone, much land lost and the people exhausted; or no land left to fight from
        if (!(capFallen(L) && lost >= 0.3 && exh >= 55) && lost < 0.97) continue;
        done.add(L);
        if (L === P) {
          if (w.capAsked && w.capAsked > G.day) continue; w.capAsked = G.day + 60;
          UI.eventCard({ kind: 'bad', title: 'We cannot go on', hex: homeCap(L), text: `The capital has fallen, ${Math.round(lost * 100)}% of our land is occupied and the country is exhausted. The generals say the war is lost.`,
            options: [{ label: 'Capitulate', effect: `${foes.map(cname).join(', ')} keep${foes.length > 1 ? '' : 's'} what ${foes.length > 1 ? 'they hold' : 'it holds'}. A five-year truce follows.`, fn: () => { for (const f of foes) if (findWar(L, f)) makePeace(L, f, 'keep'); } },
              { label: 'Fight on from the provinces', effect: 'Stability −10. The generals will ask again in two months.', fn: () => { stab(L, -10); } }] });
          continue;
        }
        for (const W of foes) {
          if (W === P) continue;
          const term = G.pol[W] && G.pol[W].gov !== 'dem' && rnd() < 0.35 && foes.length === 1 ? 'puppet' : rnd() < 0.5 ? 'districts' : 'keep';
          makePeace(W, L, term);
        }
        logMsg(`${cname(L)} capitulates to ${foes.map(cname).join(', ')}`, foes.includes(P) ? 'good' : 'info', homeCap(L));
        if (foes.includes(P)) { const pw = findWar(P, L); if (pw && !pw.capOffered) { pw.capOffered = true; peaceTermsDialog(L, true); } }
      }
    }
  };
})();
