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
          e.trade0 = null; if (!ok(e.trade)) e.trade = 0; if (!ok(e.equip)) e.equip = 0.9;
          if (par && !ok(e.cal)) e.cal = par.cal;
        }
        for (const [k, v] of [['prod', 1], ['infl', 3], ['growth', 0], ['unemp', 6], ['eBal', 0], ['fBal', 0], ['sanctioned', 0], ['aidIn', 0], ['tax', w.rev], ['rnd', 0.3], ['sci', 1], ['rpBank', 0], ['lineEq', 0]]) if (e[k] !== undefined && !ok(e[k])) { e[k] = v; n++; }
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
    const C = M.countries[c], P = G.player; if (C.kind === 'watch') return;   // the seat of who only watches (spectate.js) never had land
    // lists are a day old at most: make sure nothing changed since
    hexListsDirty(); if (ownHexes(c).length || ctrlHexes(c).length) return;
    G.gone[c] = G.day;
    if ((C.kind === 'rebel' || C.kind === 'civil') && findWar(c, C.parent)) makePeace(C.parent, c, 'white');
    else { const by = G.owner[homeCap(c)]; News.tell('end', [c], `${cname(c)} has lost its last land${by !== c && G.ec[by] ? ` to ${cname(by)}` : ''} and no longer exists as a state`, homeCap(c), { k: c === P ? 'bad' : 'info', quiet: true }); }
    if (c === P) { G.over = G.day; if (UI.gameOver) UI.gameOver(G.owner[homeCap(c)]); return; }
    const band = findWar(P, c) ? Peace.band(c, P) : []; this.clear(c); Peace.goHome(band, P, c, 'white');   // who only came to help it goes home
  },
  // what we had under way in a country that is gone ends today. One line says what is lost
  workEnds(c) {
    const P = G.player, d = G.dip, us = l => (l || []).find(x => x.c === P && x.t === c), l = [], b = us(G.backing), r = b && Res.find('back:' + c), sum = v => (v ? ` (${money(v)})` : ''), s = d.spy[P] || {};
    if (d.improve.some(x => x.a === P && x.b === c)) l.push('our diplomats'); if (b) l.push(`the money for ${b.p}${sum(r && r.paid)}`); if (d.aid.some(x => x.f === P && x.t === c)) l.push('our aid');
    for (const o of Ops.mine(o => o.t === c)) l.push({ envoy: 'our envoy', sanc: 'the sanctions', spy: 'our spy operation', finvest: 'our investment' + sum(o.cost), peace: 'the peace talks', askvote: 'the referendum', vote2: 'the referendum', refer: 'the referendum', breakaway: 'the breakaway', union: 'the union vote', volunteers: 'our volunteers' }[o.k]);
    if (us(d.claims)) l.push('our claim'); if ((s.as || {})[c] || (s.net || {})[c] >= 1) l.push('our spy network');
    G.res.run = G.res.run.filter(x => x.c !== c); if (l.length) Slow.put({ d: G.day, t: `${cname(c)} is gone: our work there ends`, l: [], note: `Lost: ${[...new Set(l)].filter(Boolean).join(', ')}.${b || d.aid.some(x => x.f === P && x.t === c) ? ' We pay nothing more.' : ''}`, bad: true }, `Our work in ${cname(c)}`);
  },
  clear(c) {
    if (c !== G.player && G.res) this.workEnds(c);
    const d = G.dip, no = (...k) => x => !k.some(f => x[f] === c);
    G.units = G.units.filter(u => u.c !== c); rebuildIndex();
    G.wars = G.wars.filter(no('a', 'b'));
    for (const k of ['allies', 'nap', 'guar', 'sanc', 'trade', 'recog']) d[k] = (d[k] || []).filter(x => x[0] !== c && x[1] !== c);
    d.aid = d.aid.filter(no('f', 't')); d.claims = d.claims.filter(no('c', 't')); d.cb = d.cb.filter(no('c', 't')); d.improve = d.improve.filter(no('a', 'b'));
    d.truce = (d.truce || []).filter(no('a', 'b')); d.dmz = (d.dmz || []).filter(no('c', 'by')); d.rep = (d.rep || []).filter(no('f', 't')); d.acc = (d.acc || []).filter(no('h', 'g'));
    d.frozen = (d.frozen || []).filter(no('b', 'p', 's')); d.fp = (d.fp || []).filter(no('a', 'b')); d.close = (d.close || []).filter(x => x[0] !== c && x[2] !== c); d.emb = (d.emb || []).filter(x => x[0] !== c && x[1] !== c); for (const k in d.tar || {}) if (Math.floor(k / 256) === c || k % 256 === c) delete d.tar[k];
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
    G.armies = []; G.goals = []; G.goalCd = {}; G.goalFirst = 1; G.goalNext = G.day + 2; G.ambAsk = null;
    if (G.chief) delete G.chief[c]; if (G.aiPlan) delete G.aiPlan[c]; G.mass = (G.mass || []).filter(x => x.c !== c); G.dip.why = {}; Pol.notUs();
    if (G.gone && G.gone[old] != null) this.clear(old);
    if (G.res) { G.res = { run: [], done: [] }; Slow.see(); if (typeof Slip !== 'undefined') Slip.clear(); }   // the works, sliders and results of the old country are not ours
    logMsg(`You now lead ${cname(c)}`, 'info', M.countries[c].cap);
  },
};
// Big events of other countries whose rules stand in files that know nothing of the news: the Journal line they wrote, with its reason, goes there too
{
  const hook = (o, f, kind, why, s) => { const old = o[f]; o[f] = function (c, ...a) { const w = why(c, ...a), was = G.log[0], r = old.call(this, c, ...a), i = G.log.indexOf(was), x = G.log.slice(0, i < 0 ? 1 : i).find(l => l.t.includes(cname(c))); if (x && w) { x.t += `. Reason: ${w}`; News.tell(kind, [c], x.t, x.h, { log: false, quiet: c === G.player, k: x.k, s }); } return r; }; };
  const num = v => (Math.round(v) < 0 ? '−' + -Math.round(v) : Math.round(v)), stab = c => `stability ${num(G.so[c].stab)}`;
  hook(Soc, 'coup', 'coup', (c, foreign) => (foreign ? `officers had help from abroad, ${stab(c)}` : `the army's opinion of the government is ${num(G.so[c].grp[0])}, ${stab(c)}`));
  hook(Soc, 'civilWar', 'coup', c => `${stab(c)}, and the government lost its hold on the country`, 3.5);
  hook(Soc, 'uprising', 'uprising', (c, r, hexes) => `unrest of ${num(hexes.reduce((s, h) => s + G.unrest[h], 0) / (hexes.length || 1))} there for months`);
  hook(Econ, 'default', 'default', c => `a debt of ${num(100 * G.ec[c].debt / G.ec[c].gdp)}% of its output`);
}
// what secret help brought: looked at after every vote, when the rules for open help are done
{ const el = Pol.election; Pol.election = function (c, rigged) { const p = G.pol[c], was = (p.parties[p.lead] || {}).n; el.call(this, c, rigged); this.secretVote(c, was); }; }
