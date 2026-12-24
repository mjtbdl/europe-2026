/* Europe 2026 — the life of states: how big each one is now, what happens when a state (or a rebellion)
   loses its last land, and leading another country when ours is gone. Loaded after peace.js. */
'use strict';

const Nation = {
  // older saves: new states used to start with a broken economy, and it spread to whoever fought or traded with them.
  // Put sensible values back wherever a number is missing.
  heal() {
    const ok = v => typeof v === 'number' && isFinite(v); let n = 0;
    for (let c = 0; c < NC(); c++) {
      const e = G.ec[c], so = G.so[c], p = G.pol[c], cs = G.cs[c], w = M.countries[c].w;
      if (e) {
        if (!ok(e.gdp) || !ok(e.debt) || !ok(e.trade0) && e.trade0 !== null || !ok(e.equip)) {
          const par = M.countries[c].dyn ? G.ec[M.countries[c].parent] : null; n++;
          if (!ok(e.gdp)) { e.gdp = Math.max(0.01, e.gdp0 || w.gdp * 0.05); e.fresh = par ? 1 : 0; }
          if (!ok(e.debt)) e.debt = e.gdp * w.debt / 100;
          e.trade0 = null; if (!ok(e.trade)) e.trade = 0; if (!ok(e.equip)) e.equip = 0.9; if (!ok(e.upk)) e.upk = par ? par.upk : 0.01;
          if (par && !ok(e.cal)) e.cal = par.cal;
        }
        for (const [k, v] of [['prod', 1], ['infl', 3], ['growth', 0], ['unemp', 6], ['eBal', 0], ['fBal', 0], ['sanctioned', 0], ['aidIn', 0], ['tax', w.rev], ['rp', 0], ['rpBank', 0], ['lineEq', 0]]) if (e[k] !== undefined && !ok(e[k])) { e[k] = v; n++; }
      }
      if (so) { for (const [k, v] of [['stab', 50], ['warSup', 40], ['nation', 50]]) if (!ok(so[k])) { so[k] = v; n++; } for (let k = 0; k < 8; k++) { if (!ok(so.grp[k])) { so.grp[k] = 0; n++; } if (so.grpMod && so.grpMod[k] != null && !ok(so.grpMod[k])) so.grpMod[k] = 0; } }
      if (p) { if (!ok(p.legit)) { p.legit = 50; n++; } for (const x of p.parties) if (!ok(x.s)) { x.s = 10; n++; } }
      if (cs && cs.w0 && Object.values(cs.w0).some(v => !ok(v))) { delete cs.w0; n++; }
      if (cs) for (const [k, v] of [['mp', 5000], ['exh', 30], ['cas', 0], ['cas0', 0], ['will', 50]]) if (cs[k] !== undefined && !ok(cs[k])) { cs[k] = v; n++; }
    }
    for (const u of G.units) { const T = TYPES[u.t]; for (const [k, v] of [['men', 2000], ['org', T.org * 0.5], ['exp', 0.2], ['ent', 0], ['prog', 0], ['sup', 5]]) if (!ok(u[k])) { u[k] = v; n++; } }
    for (const w of G.wars) for (const k of ['ws', 'occA', 'occB', 'ca', 'cb', 'routA', 'routB']) if (w[k] !== undefined && !ok(w[k])) { delete w[k]; n++; }
    if (G.dip) { if (!ok(G.dip.tension)) G.dip.tension = 50; G.dip.aid = G.dip.aid.filter(a => ok(a.amt)); if (G.dip.rep) G.dip.rep = G.dip.rep.filter(r => ok(r.amt)); }
    if (n && G.dip) Pol.recompute();
    return n;
  },
  daily() {
    if (G.so) Soc.limits(); if (G.dip) { Pol.daily(); Ambition.daily(); }
    if (!G.gone) G.gone = {};
    const own = hexLists().own, ctrl = hexLists().ctrl;
    for (let c = 0; c < NC(); c++) M.countries[c].hexes = own[c] ? own[c].length : 0;
    for (let c = 0; c < NC(); c++) if (G.ec[c] && !G.gone[c] && (M.countries[c].hexes0 || M.countries[c].dyn) && !own[c].length && !ctrl[c].length) this.end(c);
  },
  // a rebellion without land lays down its arms; a state without land is no more
  end(c) {
    const C = M.countries[c], P = G.player;
    // lists are a day old at most: make sure nothing changed since
    hexListsDirty(); if (ownHexes(c).length || ctrlHexes(c).length) return;
    G.gone[c] = G.day;
    if ((C.kind === 'rebel' || C.kind === 'civil') && findWar(c, C.parent)) makePeace(C.parent, c, 'white');
    else logMsg(`${cname(c)} has lost its last land and no longer exists as a state`, c === P ? 'bad' : 'info', homeCap(c));
    if (c === P) { G.over = G.day; if (UI.gameOver) UI.gameOver(G.owner[homeCap(c)]); return; }
    this.clear(c);
  },
  clear(c) {
    const d = G.dip, no = (...k) => x => !k.some(f => x[f] === c);
    G.units = G.units.filter(u => u.c !== c); rebuildIndex();
    G.wars = G.wars.filter(no('a', 'b'));
    for (const k of ['allies', 'nap', 'guar', 'sanc', 'trade', 'recog']) d[k] = (d[k] || []).filter(x => x[0] !== c && x[1] !== c);
    d.aid = d.aid.filter(no('f', 't')); d.claims = d.claims.filter(no('c', 't')); d.cb = d.cb.filter(no('c', 't')); d.improve = d.improve.filter(no('a', 'b'));
    d.truce = (d.truce || []).filter(no('a', 'b')); d.dmz = (d.dmz || []).filter(no('c', 'by')); d.rep = (d.rep || []).filter(no('f', 't')); d.acc = (d.acc || []).filter(no('h', 'g'));
    d.frozen = (d.frozen || []).filter(no('b', 'p', 's')); d.fp = (d.fp || []).filter(no('a', 'b')); d.straits = (d.straits || []).filter(x => x !== c);
    for (const B of d.blocs) B.members = B.members.filter(m => m !== c);
    d.blocs = d.blocs.filter(B => B.members.length && B.vs !== c);
    for (const s of d.spy) if (s) { delete s.net[c]; if (s.as) delete s.as[c]; }
    G.ops = G.ops.filter(o => o.c !== c && o.t !== c && o.foe !== c);
    G.backing = (G.backing || []).filter(no('c', 't')); G.secret = (G.secret || []).filter(no('c', 't')); G.mass = (G.mass || []).filter(no('c', 't')); if (d.why) delete d.why[c];
    for (const m of [G.client, G.puppet, G.aiPlan]) if (m) for (const k in m) { const v = m[k]; if (+k === c || v === c || (v && (v.by === c || v.t === c))) delete m[k]; }
    G.ec[c] = null;   // no budget, elections or spies for a state that is gone
    Pol.recompute(); dirtyMap = true;
  },
  // carry on at the head of another country
  lead(c) {
    const old = G.player; G.player = c; G.over = null;
    for (const u of G.units) u.army = 0;
    G.armies = []; G.goals = []; G.goalCd = {}; G.goalFirst = 1; G.goalNext = G.day + 2; G.aim = { k: null, topDays: 0 };
    if (G.chief) delete G.chief[c]; if (G.aiPlan) delete G.aiPlan[c]; G.mass = (G.mass || []).filter(x => x.c !== c); G.dip.why = {}; Pol.notUs();
    if (G.gone && G.gone[old] != null) this.clear(old);
    logMsg(`You now lead ${cname(c)}`, 'info', M.countries[c].cap);
  },
};
// what secret help brought: looked at after every vote, when the rules for open help are done
{ const el = Pol.election; Pol.election = function (c, rigged) { const p = G.pol[c], was = (p.parties[p.lead] || {}).n; el.call(this, c, rigged); this.secretVote(c, was); }; }
