/* Europe 2026: power inside another country (version 4.0). Influence as a ladder: each step lets us ask for more, and a friendly government is
   the last one. Parties of our own abroad, and what a country does against foreign money in its parties.
   Every decision is a list [[text, points]], as in causes.js: above 0 means yes. The numbers are in data/influence.json, the reasons in design/values.md. */
'use strict';

let INFV; fromData(({ influence }) => { INFV = influence; });
const points = L => (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); };
// the share of our people among those who live in t, 0 to 1. Counted once a month
const Kin = { share(c, t) { const m = Math.floor(G.day / 30), k = c * 256 + t; if (!this.m || this.g !== G || this.d !== m) { this.g = G; this.d = m; this.m = new Map(); } if (!this.m.has(k)) { let s = 0, n = 0; for (const h of ownHexes(t)) { const p = Math.max(1, G.pop[h]); n += p; s += p * kinShare(c, h) / 100; } this.m.set(k, natCul(c) === natCul(t) ? 1 : s / Math.max(1, n)); } return this.m.get(k); } };

/* ---------------------------------------------------------------- the ladder */
const Sway = {
  friend: (c, t) => !!(G.client && G.client[t] === c),
  step(c, t) { if (this.friend(c, t)) return 4; const v = Pol.influence(c, t); let i = 0; while (i < 3 && v >= INFV.steps[i + 1].from) i++; return i; },
  // everybody who has a say in t, the strongest first: [[country, influence]]
  over(t) { const l = [], I = G.dip.inv || {}; for (const c in I) if (+c !== t && I[c][t] >= 1 && G.ec[c]) l.push([+c, I[c][t]]); return l.sort((a, b) => b[1] - a[1]); },
  // the influence that aid of this size holds as long as it is paid
  aidLevel: (t, amt) => INFV.month.aidLevel * Econ.aidFelt(t, amt),
  // what moves the influence of c in t every month: [[text, points]]
  month(c, t) {
    const V = INFV.month, L = [], add = (n, v) => { if (v) L.push([n, v]); }, d = G.dip; { const x = d.aid.find(y => y.f === c && y.t === t); const v = Pol.influence(c, t), hold = (l, w) => (v < l ? 0.6 + w : 0.6 * l / v); if (x) add('Our aid', hold(this.aidLevel(t, x.amt), V.aid * Econ.aidFelt(t, x.amt))); else if (Pol.hasTrade(c, t)) add('Trade', hold(V.tradeLevel, V.trade)); } if (this.friend(c, t)) add('Their government is our friend', V.friend); if (Side.of(c, t) > 0) add('We help their ambition', V.help);
    const B = d.blocs.find(b => b.kind === 'union' && b.members.includes(c) && b.members.includes(t)); if (B) add('Our common union', V.union * (B.lv || 1)); const o = Plant.of(c, t); if (o && Plant.party(o)) add(`Our party ${o.n}`, Plant.party(o).s * V.party); const l = Loan.owed(c, t); if (l) add('They owe us money', Math.min(V.loanMost, 100 * l / G.ec[t].gdp * V.loan)); add('People forget', -0.6); return L;
  },
  monthly() {
    const I = G.dip.inv || {}, pairs = new Set(), add = (c, t) => { if (isState(c) && isState(t) && !atWar(c, t)) pairs.add(c * 256 + t); };
    for (const c in I) for (const t in I[c]) add(+c, +t); for (const x of Loan.list()) add(x.c, x.t); for (const x of Plant.list()) add(x.c, x.t); for (const x of G.dip.aid) add(x.f, x.t); for (const t in G.client || {}) add(G.client[t], +t);
    for (const k of pairs) { const c = k >> 8, t = k & 255, v = this.month(c, t).reduce((s, x) => s + x[1], 0) + 0.6; if (v > 0) Pol.addInfluence(c, t, v); }   // forgetting itself is in ClaimsMonthly
    this.friends(); this.ai();
  },

  /* ------------------------------------------------ a friendly government */
  // what speaks for the government of t standing with c. habit: it does so already
  friendWhy(c, t, habit = this.friend(c, t)) {
    const F = INFV.friend, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t), p = G.pol[t], o = Plant.of(c, t), y = o && Plant.party(o), foe = enemiesOf(c).filter(isState), size = G.ec[t].gdp / Math.max(0.1, G.ec[c].gdp), was = G.client && G.client[t];
    add('A government wants to decide for itself', -F.start); add(`Influence of ${C} there`, Pol.influence(c, t) * F.influence); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * F.relations); add(`What its people think of ${C}`, World2.pub(t, c) * F.opinion); if (habit) add('They have worked together until now', F.habit);
    if (y) add(y.g ? 'Our party is in the government' : 'Our party speaks for it', y.g ? F.ourParty : Math.min(12, y.s * 0.5)); const b = G.backing.find(x => x.c === c && x.t === t), z = b && p.parties.find(x => x.n === b.p); if (z && z.g) add(`We pay ${z.n}, which governs`, F.party); add('It needs our next loan', Loan.lean(t, c) * 0.6);
    if (Pol.fam(t) === 'nat') add('Its nationalist government', -F.nationalists); if (size > 0.5) add('It is a big country', -Math.min(2, size) * F.big); for (const e of foe) if (Pol.rel(t, e) > 0 || Pol.neighbours(t).includes(e)) add(`It would stand against ${cname(e)}`, -F.enemies * (Pol.allied(t, e) ? 3 : 1)); if (was != null && was !== c) add(`It is a friend of ${cname(was)}`, -F.patron); add(`${C} broke its word before`, -Trust.less(c) * 0.5); return L;
  },
  friendNo(c, t) { return this.friend(c, t) ? 'Their government is our friend already' : atWar(c, t) ? 'We are at war' : G.puppet && G.puppet[t] ? `${cname(t)} takes its orders from ${cname(G.puppet[t].by)}` : this.step(c, t) < 3 ? `Needs influence of ${INFV.steps[3].from} (now ${Math.round(Pol.influence(c, t))})` : ''; },
  befriend(c, t, why) { (G.client = G.client || {})[t] = c; Pol.addRel(c, t, 10, 8, 'A friendly government'); Pass.dirty(); News.tell('pact', [c, t], `The government of ${cname(t)} stands with ${c === G.player ? 'us' : cname(c)} from now on. Reason: ${why}`, M.countries[t].cap, { k: c === G.player ? 'good' : 'info', quiet: c === G.player }); },
  // a party that our money brought to power: it says thank you. A friend it is only when it has reasons to stay one (friendWhy), so nobody gets a friend for one paid vote
  thank(c, t, n) {
    const F = INFV.friend; Pol.addInfluence(c, t, F.won); Pol.addRel(c, t, 12, 6, `We helped ${n}`); if (this.friend(c, t)) return true;
    if (Causes.sum(this.friendWhy(c, t, true)) <= 0) return false; (G.client = G.client || {})[t] = c; Pass.dirty(); return true;
  },
  // the friend is gone: an alliance that only this government wanted goes with it
  part(c, t) { if (!Pol.allied(c, t) || Pol.rel(c, t) >= INFV.friend.ally || !G.dip.allies.some(x => x.includes(c) && x.includes(t))) return; G.dip.allies = G.dip.allies.filter(x => !(x.includes(c) && x.includes(t))); Pass.dirty(); News.tell('treaty', [t, c], `The new government of ${cname(t)} ends its alliance with ${c === G.player ? 'us' : cname(c)}`, M.countries[t].cap, { k: c === G.player ? 'bad' : 'info' }); },
  // friends who do not see a reason any more
  friends() {
    const P = G.player; for (const k in G.client || {}) {
      const t = +k, c = G.client[k]; if (!isState(t) || !isState(c)) { delete G.client[k]; continue; } if (G.puppet && G.puppet[t]) continue; const L = this.friendWhy(c, t); if (Causes.sum(L) > 0) continue; delete G.client[k]; Pass.dirty(); this.part(c, t);
      const w = `The government of ${cname(t)} no longer stands with ${c === P ? 'us' : cname(c)}. Reason: ${lowFirst(worst(L.filter(x => x[0] !== 'A government wants to decide for itself')))}`; if (c === P) UI.notify(w, 'bad', M.countries[t].cap); logMsg(w, c === P ? 'bad' : 'info', M.countries[t].cap);
    }
  },

  /* ------------------------------------------------ what we can ask for. x: the enemy it is about */
  foes(c, t) { return enemiesOf(c).filter(x => isState(x) && x !== t); },
  no(c, t, w, x) {
    const d = G.dip, A = INFV.asks[w], T = 'They'; if (atWar(c, t)) return 'We are at war with them'; if (this.step(c, t) < A.step) return `Needs influence of ${INFV.steps[A.step].from} (now ${Math.round(Pol.influence(c, t))})`; if (['refuse', 'sanc'].includes(w) && x == null) return 'We have no enemy in a war';
    switch (w) {
      case 'trade': return Pol.hasTrade(c, t) ? 'We have a trade deal' : Pol.sanctions(c, t) || Pol.sanctions(t, c) ? 'Not while sanctions are in force' : '';
      case 'unsanc': return Pol.sanctions(t, c) ? '' : `${T} have no sanctions on us`;
      case 'stop': return Guard.list(c).some(m => m.c === t && Guard.known(m)) ? '' : `${T} pay nobody here, as far as we know`;
      case 'rights': return Pol.kinRegions(c, t).length ? '' : 'None of our people live there';
      case 'pass': return Pass.ok(c, t) ? 'The way is open already' : '';
      case 'drop': return d.claims.some(y => y.c === t && y.t === c) ? '' : `${T} claim no land of ours`;
      case 'refuse': return Pol.allied(t, x) ? `They are allied with ${cname(x)}` : this.shut(t, x) ? 'They refuse it already' : '';
      case 'sanc': return Pol.sanctions(t, x) ? 'They have sanctions on them' : atWar(t, x) ? 'They fight them already' : '';
    }
    return '';
  },
  why(c, t, w, x) {
    const V = INFV.ask, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t); add('It does not like to be told what to do', -V.start); add(`Influence of ${C} there`, Pol.influence(c, t) * V.influence); if (this.friend(c, t)) add('Its government is our friend', V.friend); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); add('It needs our next loan', Loan.lean(t, c) * V.loan); add(`${C} broke its word before`, -Trust.less(c) * V.trust);
    if (w === 'trade') add('Trade is good for both', 10); else if (['pass', 'drop', 'unsanc'].includes(w)) Deal.worth(L, { k: w, y: 1 }, t, c, true); else if (w === 'stop') add('It loses its say in our politics', -14); else if (w === 'rights') { add(`Its ${FAM[Pol.fam(t)] || ''} government`, Pol.fam(t) === 'nat' ? -22 : ['lib', 'cl', 'left', 'green', 'reg'].includes(Pol.fam(t)) ? 2 : -8); if (G.dip.claims.some(y => y.c === c && y.t === t)) add(`${C} claims this land`, -20); }
    else { const X = cname(x), q = Pol.rel(t, x), near = Pol.neighbours(t).includes(x); add(q < 0 ? `It dislikes ${X}` : `It likes ${X}`, -q * 0.4); if (near && Causes.seen(t, x) > 1.5 * Causes.power(t)) add(`It fears how ${X} would answer`, w === 'sanc' ? -14 : -22); if (w === 'sanc') { add('Sanctions hurt both sides', -16); if (Pol.hasTrade(t, x)) add(`Its trade with ${X}`, -12); if (G.ec[t].eBal < 0 && G.ec[x].eBal > 0) add(`It needs energy from ${X}`, -12); } else if (Pass.ok(x, t)) add(`It would close its land to ${X}`, -10); add('It needs their next loan', -Loan.lean(t, x) * V.loan); }
    return L;
  },
  shut: (h, g) => (G.dip.shut || []).find(s => s.h === h && s.g === g && s.until > G.day),
  close(h, g, by) { (G.dip.shut = (G.dip.shut || []).filter(s => s.until > G.day && !(s.h === h && s.g === g))).push({ h, g, by, until: G.day + 365 * INFV.asks.refuse.years }); Pass.close(h, g); Pol.addRel(h, g, -8, 0, 'Refused passage'); },
  // t says yes: what happens. Returns the numbers for a report
  give(c, t, w, x) {
    const d = G.dip, A = INFV.asks[w], P = G.player; Pol.addInfluence(c, t, -A.cost);
    switch (w) {
      case 'trade': d.trade.push([c, t]); break; case 'unsanc': Pol.unsanction(t, c); break; case 'stop': for (const m of Guard.list(c)) if (m.c === t) Guard.stop(m); break; case 'pass': Pass.grant(t, c, 365); break;
      case 'drop': Deal.give({ k: 'drop' }, t, c, 0); break; case 'refuse': this.close(t, x, c); break; case 'sanc': Pol.sanction(t, x, `${cname(c)} asked for it`); Pol.addRel(t, x, -10, 0, 'Sanctions'); break;
      case 'rights': { for (const h of ownHexes(t)) if (kinShare(c, h) >= 20) G.unrest[h] = Math.max(0, G.unrest[h] - A.calm); grp(c, 5, 6); grp(t, 7, A.people); grp(t, 5, -5); for (const cl of d.claims) if (cl.c === c && cl.t === t) cl.support = Math.min(25, (cl.support || 0) + 5); }
    }
    Pol.recompute(); dirtyMap = true; if (c !== P && t !== P && (w === 'refuse' || w === 'sanc')) logMsg(`${cname(t)} ${w === 'sanc' ? 'puts sanctions on' : 'refuses passage to'} ${x === P ? 'us' : cname(x)}, as ${cname(c)} wished`, x === P ? 'bad' : 'info', M.countries[t].cap);
  },
  label(w, x) { const A = INFV.asks[w]; return x == null ? A.n : A.n.replace('our enemy', cname(x)); },
  start(c, t, w, x) { return Ops.start({ k: 'sway', c, t, w, x: x ?? null, days: w === 'friend' ? INFV.friend.days : INFV.ask.days * (0.8 + rnd() * 0.4) }); },
  // computer countries use their influence for what they need now, and ask for friendship where they are strong
  ai() {
    const P = G.player; for (const c in G.dip.inv || {}) {
      if (+c === P || !isState(+c)) continue; for (const k in G.dip.inv[c]) { const a = +c, t = +k; if (G.dip.inv[c][k] < 10 || !isState(t) || atWar(a, t) || rnd() > 0.2) continue;
        if (t !== P && !this.friendNo(a, t) && Causes.sum(this.friendWhy(a, t, false)) > 0) { this.befriend(a, t, lowFirst(best1(this.friendWhy(a, t, false)))); continue; }
        const foe = this.foes(a, t).sort((x, y) => Causes.seen(a, y) - Causes.seen(a, x))[0], w = ['unsanc', 'drop', 'refuse', 'sanc', 'pass', 'trade'].find(q => (q !== 'pass' || (foe != null && Pol.neighbours(t).includes(foe))) && !this.no(a, t, q, ['refuse', 'sanc'].includes(q) ? foe : undefined)); if (!w) continue; const x = ['refuse', 'sanc'].includes(w) ? foe : undefined;
        if (t !== P) { if (Causes.sum(this.why(a, t, w, x)) > 0) this.give(a, t, w, x); continue; } if (Ops.cool('sway:' + c)) continue; Ops.setCool('sway:' + c, 240); this.card(a, w, x);
      }
    }
  },
  card(c, w, x) {
    const C = cname(c), T = { trade: 'sign a trade deal with it', unsanc: 'lift our sanctions on it', pass: 'let its brigades pass for a year', drop: 'give up our claims on its land', refuse: `refuse passage to ${x == null ? '' : cname(x)}`, sanc: `put sanctions on ${x == null ? '' : cname(x)}` }[w], owe = Loan.owed(c, G.player);
    UI.eventCard({ kind: 'diplomacy', title: `${C} has a wish`, hex: M.countries[c].cap, text: `${C} has a say in our country${owe ? `, and we owe it ${money(owe)}` : ''}. It wants us to ${T}.`, options: [{ label: 'Do it', effect: `Relations with ${C} +6. Its influence here falls by ${INFV.asks[w].cost}.`, fn: deed('swayYes', c, w, x ?? null) }, { label: 'Refuse', effect: `Relations with ${C} −8.`, fn: deed('rel', c, -8) }] });
  },
};
OPX.sway = {
  label: o => (o.w === 'friend' ? `Asking the government of ${cname(o.t)} to stand with us` : `Our wish in ${cname(o.t)}: ${lowFirst(Sway.label(o.w, o.x ?? undefined))}`),
  run(o) {
    const { c, t, w } = o, x = o.x ?? undefined, P = G.player, T = cname(t), h = M.countries[t].cap, i0 = Pol.influence(c, t), fr = w === 'friend', no = fr ? Sway.friendNo(c, t) : Sway.no(c, t, w, x), L = no ? [] : fr ? Sway.friendWhy(c, t, false) : Sway.why(c, t, w, x), ok = !no && Causes.sum(L) > 0;
    if (ok) { if (fr) { Pol.addInfluence(c, t, -INFV.friend.cost); Sway.befriend(c, t, lowFirst(best1(L))); } else Sway.give(c, t, w, x); } else if (!no) Pol.addInfluence(c, t, -INFV.ask.no); if (c !== P) return;
    Res.done(ok ? (fr ? `${T}: a friendly government` : `${T} does what we ask`) : `${T} says no`, null, null, 'infl2', { c: t, h, bad: !ok, l: [{ k: 'infl2', from: i0, to: Pol.influence(c, t) }], note: ok ? (fr ? 'It helps us when we are attacked and signs almost every deal. It stays our friend as long as our influence holds.' : `${Sway.label(w, x)}.`) : `Reason: ${lowFirst(no || worst(L))}.` });
  },
};

/* ---------------------------------------------------------------- a party of our own abroad. G.dip.own: [{ c: who pays, t: where, n: its name, m: 0 to 3, how much, s: day, heat: how suspicious it looks, out: found out }] */
const Plant = {
  list() { return G.dip.own || (G.dip.own = []); }, of(c, t) { return (G.dip.own || []).find(o => o.c === c && o.t === t); }, party(o) { const p = G.pol[o.t]; return p && p.parties.find(x => x.n === o.n); },
  cost: (t, m) => G.ec[t].gdp * INFV.party.pay[m],   // a year: votes in a big country cost more
  // the families that we can found there: every one that has no party of ours, our own people first
  families(c, t) { const l = Object.keys(INFV.party.names).filter(f => f !== 'reg' || (Kin.share(c, t) >= 0.02 && natCul(c) !== natCul(t))); return l.sort((a, b) => this.fit(c, t, b) - this.fit(c, t, a)); },
  // how well a family fits the mood of the voters there, in points a month
  fit(c, t, f) { const g = G.so[t].grp, w = VOTERS[f] || VOTERS.cr; let v = 0, n = 0; for (let k = 0; k < 8; k++) { v -= w[k] * g[k] / 100; n += Math.abs(w[k]); } return v / Math.max(0.5, n) * 0.5 + (f === 'reg' ? Math.min(0.5, Kin.share(c, t) * INFV.party.people) : 0); },
  no(c, t) {
    const p = G.pol[t], V = INFV.party.contacts, net = ((G.dip.spy[c] || {}).net || {})[t] || 0; if (!p || p.gov === 'aut') return 'There are no free elections'; const o = this.of(c, t); if (o) return `${o.n} is our party there`; if (Ops.find(x => x.k === 'plant' && x.c === c && x.t === t)) return 'Our people found a party there now'; if (p.parties.length >= 9) return 'There are too many parties already'; if (atWar(c, t)) return 'We are at war with them';
    if (p.noMoney && net < V.net) return `Money from abroad is forbidden there. Only our agents could do it: network ${V.net} (now ${Math.round(net)})`; return Pol.influence(c, t) >= V.influence || net >= V.net || Kin.share(c, t) >= V.people ? '' : `We know nobody there. Needs influence of ${V.influence}, a spy network of ${V.net}, or people of ours`;
  },
  first(c, t, f) { const V = INFV.party; return within(V.start + (f === 'reg' ? Kin.share(c, t) * V.startPeople * 2 : 0) + Pol.influence(c, t) * V.startInfluence, 1, 12); },
  start(c, t, f) { G.ec[c].debt += G.ec[t].gdp * INFV.party.cost; return Ops.start({ k: 'plant', c, t, f, days: INFV.party.days * (0.85 + rnd() * 0.3) }); },
  name(c, t, f) { const used = new Set(G.pol[t].parties.map(x => x.n)), l = INFV.party.names[f] || INFV.party.names.cr; return l.map(n => n.replace('{p}', culName(natCul(c)))).find(n => !used.has(n)) || `${l[0].replace('{p}', culName(natCul(c)))} ${dateOf(G.day).getUTCFullYear()}`; },
  found(c, t, f) {
    const p = G.pol[t], n = this.name(c, t, f), x = { n, f, s: this.first(c, t, f), g: 0, ln: makeName(t), founded: G.day }, at = p.parties[p.lead]; p.parties.splice(Math.max(0, p.parties.length - (p.parties[p.parties.length - 1].n === 'Others' ? 1 : 0)), 0, x); p.lead = Math.max(0, p.parties.indexOf(at)); Parties.lift(p, x, 0);
    this.list().push({ c, t, n, m: 2, s: G.day, heat: 0 }); if (t === G.player) logMsg(`A new ${FAM[f]} party is founded: ${n}, led by ${x.ln}`, 'info', M.countries[t].cap); return x;
  },
  // how its votes change in a month, and why: [[text, points]]
  grow(o, m = o.m) {
    const V = INFV.party, { c, t } = o, x = this.party(o), L = [], add = (n, v) => { if (Math.abs(v) >= 0.005) L.push([n, v]); }, p = G.pol[t]; if (!x) return L; const cut = (p.noMoney ? V.secret : 1) * ((o.cut || 0) > G.day ? 0.5 : 1);
    add(m ? 'Our money' : 'Nobody pays its posters', m ? V.grow[m] * cut : -V.nobody); if (m && cut < 1) add(p.noMoney ? 'The money must come in secret' : 'Our diplomats were sent home', 0); add('The mood of the voters', this.fit(c, t, x.f)); add('Our influence there', Pol.influence(c, t) * V.influence); add('Hard times', Math.min(3, Parties.crisis(t)) * V.crisis); add(`What people think of ${c === G.player ? 'us' : cname(c)}`, World2.pub(t, c) * V.opinion); if (o.out) add('Everybody knows who pays', -V.known); add('Each further vote is harder to win', -x.s * V.size); return L;
  },
  gain: (o, m) => Plant.grow(o, m).reduce((s, x) => s + x[1], 0),
  // the chance in a month that the payments are found
  risk(o) { return within((o.heat || 0) * INFV.party.found * (1 + (G.dip.spy[o.t] ? G.dip.spy[o.t].ci : 0.3)), 0, 0.3); },
  close(o) { G.dip.own = this.list().filter(x => x !== o); const x = this.party(o); if (x && x.founded && x.s < 3) { const p = G.pol[o.t], at = p.parties[p.lead]; if (x !== at) { p.parties = p.parties.filter(y => y !== x); p.lead = Math.max(0, p.parties.indexOf(at)); Pol.normalise(o.t); } } },
  // the payments are found: the party loses votes, and whoever pays loses influence
  expose(o, by = '') {
    const V = INFV.party, x = this.party(o), P = G.player, { c, t } = o, s0 = x ? x.s : 0; o.out = 1; o.heat = 0; if (x) Parties.lift(G.pol[t], x, -x.s * V.foundVotes); Pol.addInfluence(c, t, -V.foundInfluence); Pol.addRel(c, t, -12, -3, `Money for ${o.n}`); World2.addGrudge(t, c, 8); const L = Incident.list(); L.push({ id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a: c, v: t, k: 'meddle', s: INCK.meddle.size, d: G.day, w: 'its party there', t: INCK.meddle.t.replace('{a}', cname(c)).replace('{b}', cname(t)) });
    const w = `${by || 'A newspaper'} proves that ${c === P ? 'we pay' : cname(c) + ' pays'} ${o.n} in ${t === P ? 'our country' : cname(t)}. It falls from ${s0.toFixed(1)}% to ${x ? x.s.toFixed(1) : 0}%`; News.tell('treaty', [c, t], w, M.countries[t].cap, { k: c === P ? 'bad' : 'info', quiet: t === P }); if (t === P) Guard.card({ c, p: o.n, own: o });
  },
  monthly() {
    const P = G.player; for (const o of [...this.list()]) {
      const x = this.party(o), p = G.pol[o.t]; if (!x || !isState(o.c) || !isState(o.t) || atWar(o.c, o.t) || p.gov === 'aut') { G.dip.own = this.list().filter(y => y !== o); if (o.c === P) logMsg(`Our party ${o.n} in ${cname(o.t)} is gone. Reason: ${!x ? 'nobody votes for it any more' : p && p.gov === 'aut' ? 'there are no free elections there now' : 'we are at war'}`, 'bad'); continue; }
      G.ec[o.c].debt += this.cost(o.t, o.m) / 12; o.paid = (o.paid || 0) + this.cost(o.t, o.m) / 12; Parties.lift(p, x, this.gain(o)); if (o.c !== P) o.m = AI.interest(o.c) > 0.2 || deficitNow(o.c) > 5 ? 1 : 2;
      o.heat = within((o.heat || 0) + o.m * INFV.party.heat + x.s * INFV.party.heatSize - INFV.party.cool, 0, 100); if (!o.out && rnd() < this.risk(o)) this.expose(o);
    }
    this.ai();
  },
  // why a computer country would pay for a party there
  want(c, t) {
    const L = [], add = points(L), r = Pol.rel(c, t), V = INFV.party; add('It costs money, and it can come out', -V.aiStart); if (Ambition.targets(c).includes(t)) add('Its ambition is about them', 14); add('Its own people live there', Math.min(16, Kin.share(c, t) * 60)); if (Pol.rel(c, t) < 0) add('Another government there would be better', Math.min(16, -r * 0.3)); if (G.dip.claims.some(x => x.c === c && x.t === t)) add('It claims land there', 12); if (G.pol[c].gov !== 'dem') add('Its leader has no scruples', 8); add('Its budget is short', -Math.max(0, deficitNow(c) - 3) * 4); if (Pol.allied(c, t)) add('They are allies', -25); return L;
  },
  ai() {
    const P = G.player; for (let c = 0; c < NC(); c++) { if (c === P || !isState(c) || M.countries[c].dyn || landSize(c) < 20 || rnd() > INFV.party.ai * 4 || enemiesOf(c).length) continue; for (const t of new Set([...Pol.neighbours(c), ...Ambition.targets(c)])) if (isState(t) && !this.no(c, t) && Causes.sum(this.want(c, t)) > 0 && rnd() < 0.3) { this.start(c, t, this.families(c, t)[0]); break; } }
  },
  // a vote was held in t: our party may lead now, or sit in the government
  voted(t, was, g0) {
    const p = G.pol[t], P = G.player; for (const o of this.list()) {
      if (o.t !== t) continue; const x = this.party(o); if (!x) continue; const lead = p.parties[p.lead] === x, r = p.last && p.last.res.find(y => y.n === x.n), v = r ? r.v : x.s;
      if (lead && was !== x.n) { Pol.addInfluence(o.c, t, 20); if (!Sway.friend(o.c, t) && !(G.puppet && G.puppet[t])) Sway.befriend(o.c, t, `${x.n} won the vote with ${v}%, and it paid for it`.replace('and it', o.c === P ? 'and we' : 'and it')); } else if (x.g && !g0.has(x.n)) Pol.addInfluence(o.c, t, 10);
      if (o.c === P) UI.notify(`Vote in ${cname(t)}: our party ${x.n} gets ${v}%${lead ? ' and leads the government' : x.g ? ' and is in the government' : ''}`, lead || x.g ? 'good' : 'info', M.countries[t].cap);
    }
  },
};
OPX.plant = {
  label: o => `Founding a party in ${cname(o.t)}`,
  run(o) {
    const P = G.player, us = o.c === P, T = cname(o.t); if (!G.pol[o.t] || G.pol[o.t].gov === 'aut' || atWar(o.c, o.t) || Plant.of(o.c, o.t)) return Ops.say(o, `The new party in ${T} was not founded`, 'bad'); const x = Plant.found(o.c, o.t, o.f); if (!us) return; const y = Plant.of(P, o.t);
    Res.done(`${x.n} is founded in ${T}`, null, null, 'party', { c: o.t, h: M.countries[o.t].cap, l: [{ k: 'party', n: x.n, from: 0, to: x.s, g: 1 }], w: [{ t: 'a month, about', l: [Tell.row('Votes', '', signed1(Plant.gain(y), ' points'), Math.sign(Plant.gain(y)))] }], note: `${x.ln} leads it. We pay ${money(Plant.cost(o.t, y.m))} a year.`, fw: [`country|${o.t}|Politics`, 'Change what we pay'] });
  },
};

/* ---------------------------------------------------------------- foreign money in the parties of a country, and what it does about it */
const Guard = {
  // who pays whom in t: [{ c, p: party, own: the entry in G.dip.own, or back: the one in G.backing }]
  list(t) { return [...(G.backing || []).filter(b => b.t === t && b.until > G.day).map(b => ({ c: b.c, p: b.p, back: b })), ...(G.dip.own || []).filter(o => o.t === t && (o.m || o.out)).map(o => ({ c: o.c, p: o.n, own: o }))]; },
  known: m => !m.own || !!m.own.out, suspect: m => !!m.own && !m.own.out && m.own.heat > 18,
  votes(t, m) { const x = G.pol[t].parties.find(y => y.n === m.p); return x ? x.s : 0; },
  stop(m) { if (m.back) { if (m.back.c === G.player) { m.back.until = G.day; Parties.backEnd(m.back); } G.backing = G.backing.filter(b => b !== m.back); } if (m.own) m.own.m = 0; },
  /* ------------------------------------------------ the three answers, and forbidding a party that was found out */
  expel(t, c) {
    const V = INFV.guard.expel, P = G.player, T = cname(t), C = cname(c); Pol.addRel(t, c, V.relations, 0, 'Diplomats expelled'); Pol.addInfluence(c, t, -V.influence); const s = G.dip.spy[c]; if (s && s.net && s.net[t]) s.net[t] *= V.net; for (const m of this.list(t)) if (m.c === c) { if (m.back) this.stop(m); else m.own.cut = G.day + V.cut; } Ops.setCool(`expel:${t}:${c}`, 180);
    const back = rnd() < V.back + (G.pol[c].gov === 'dem' ? 0 : 0.2); if (back) { Pol.addInfluence(t, c, -V.influence * 0.7); const z = G.dip.spy[t]; if (z && z.net && z.net[c]) z.net[c] *= V.net; }
    if (t === P || c === P) { const w = t === P ? `We expel the diplomats of ${C}${back ? `. ${C} sends ours home, too` : ''}` : `${T} expels our diplomats. Reason: our money for a party there${back ? '. We send theirs home, too' : ''}`; logMsg(w, c === P ? 'bad' : 'info', M.countries[t === P ? c : t].cap); if (c === P) UI.notify(w, 'bad', M.countries[t].cap); } return back;
  },
  ban(t, on = true) {
    const V = INFV.guard.ban, p = G.pol[t], P = G.player; if (!on) { delete p.noMoney; return; } p.noMoney = G.day; Gift.run(t, { legit: V.legit, groups: V.groups }); const l = this.list(t); for (const m of l) { if (m.back) this.stop(m); Pol.addRel(t, m.c, V.relations, 0, 'Money for parties forbidden'); }
    if (t !== P && l.some(m => m.c === P)) UI.notify(`${cname(t)} forbids money from abroad for its parties. Our payments must be secret now and bring half`, 'bad', M.countries[t].cap); else if (t !== P) logMsg(`${cname(t)} forbids money from abroad for its parties`, 'info', M.countries[t].cap);
  },
  chance(t, m) { const V = INFV.guard.expose; return within(V.base + (G.dip.spy[t] ? G.dip.spy[t].ci : 0.3) * V.guards + (m.own ? m.own.heat || 0 : 60) * V.heat, 0.1, 0.95); },
  expose(t, c, n) {
    const V = INFV.guard.expose, m = this.list(t).find(x => x.c === c && x.p === n), x = G.pol[t].parties.find(y => y.n === n); if (!m || !x) return null; const s0 = x.s, ok = rnd() < this.chance(t, m); if (!ok) { Parties.lift(G.pol[t], x, V.victim); return { ok, s0, s1: x.s }; }
    Gift.run(t, { legit: V.legit }); if (m.own) Plant.expose(m.own, t === G.player ? 'Our prosecutor' : `The prosecutor of ${cname(t)}`); else { Parties.lift(G.pol[t], x, -x.s * INFV.party.foundVotes); Pol.addInfluence(c, t, -INFV.party.foundInfluence); Pol.addRel(c, t, -6, 0, `Money for ${n}`); this.stop(m); if (c === G.player) UI.notify(`${cname(t)} shows its voters how much we paid ${n}: it falls to ${x.s.toFixed(1)}%`, 'bad', M.countries[t].cap); } return { ok, s0, s1: x.s };
  },
  forbid(t, n) {
    const V = INFV.guard.forbid, p = G.pol[t], x = p.parties.find(y => y.n === n), o = this.list(t).find(m => m.p === n), at = p.parties[p.lead]; if (!x || x === at) return false; p.parties = p.parties.filter(y => y !== x); p.lead = Math.max(0, p.parties.indexOf(at)); if (p.campaign) p.campaign = null; Pol.normalise(t); Gift.run(t, { legit: V.legit, stab: V.stability }); if (o) { G.dip.own = Plant.list().filter(y => y !== o.own); Pol.addRel(t, o.c, V.relations, 0, `${n} forbidden`); }
    News.tell('election', [t, ...(o ? [o.c] : [])], `${cname(t)} forbids the party ${n}${o ? `. Reason: ${o.c === G.player ? 'we' : cname(o.c)} paid for it` : ''}`, M.countries[t].cap, { quiet: t === G.player, k: o && o.c === G.player ? 'bad' : 'info' }); return true;
  },
  no(t, how, m) { const p = G.pol[t], op = k => Ops.find(o => o.k === k && o.c === t); switch (how) { case 'expel': { const w = Ops.cool(`expel:${t}:${m.c}`); return w ? 'Their diplomats are gone already' : ''; } case 'ban': return p.noMoney ? 'It is forbidden already' : op('moneylaw') ? 'Parliament debates it' : ''; case 'expose': return m.own && m.own.out ? 'Everybody knows it already' : op('expose') ? 'Our prosecutor works on another case' : ''; case 'forbid': { const x = p.parties.find(y => y.n === m.p); return !this.known(m) || !m.own ? 'We need proof first: expose them' : !x || p.parties[p.lead] === x ? 'It leads the government' : ''; } } return ''; },
  // why t would do something against c
  why(t, m) {
    const V = INFV.guard, L = [], add = points(L), C = cname(m.c), r = Pol.rel(t, m.c), x = G.pol[t].parties.find(y => y.n === m.p); add('Everybody has a little money from somewhere', -V.start); if (x) add(`${m.p} has ${x.s.toFixed(0)}% of the votes`, Math.min(35, x.s * V.votes)); if (x && x.g) add('It is in the government', -25); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, -r * V.relations); add(`Influence of ${C} there`, -Pol.influence(m.c, t) * V.influence); if (Sway.friend(m.c, t)) add('Its government is their friend', -40); add(`It needs the next loan of ${C}`, -Loan.lean(t, m.c)); if (Pol.neighbours(t).includes(m.c) && Causes.seen(t, m.c) > 2 * Causes.power(t)) add(`It fears ${C}`, -V.fear); if (m.own && m.own.out) add('There is proof', 18); return L;
  },
  monthly() {
    const P = G.player; for (const t of new Set([...(G.backing || []).map(b => b.t), ...Plant.list().map(o => o.t)])) {
      if (t === P || !isState(t) || G.pol[t].gov === 'aut') continue; const l = this.list(t).filter(m => this.known(m) || this.suspect(m)).map(m => ({ m, s: Causes.sum(this.why(t, m)) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s); if (!l.length || rnd() > INFV.guard.ai) continue; const { m, s } = l[0];
      if (!this.known(m)) { if (!this.no(t, 'expose', m)) Ops.start({ k: 'expose', c: t, t: m.c, p: m.p, days: INFV.guard.expose.days }); continue; } if (m.own && m.own.out && s > 25 && !this.no(t, 'forbid', m)) { this.forbid(t, m.p); continue; } if (l.length > 1 && !this.no(t, 'ban')) { this.ban(t); continue; } if (!this.no(t, 'expel', m)) this.expel(t, m.c); else if (!this.no(t, 'ban')) this.ban(t);
    }
    for (const m of this.list(P)) if (m.own && !m.own.said && this.suspect(m)) { m.own.said = 1; UI.notify(`Our services think that somebody abroad pays ${m.p}. Tap here for the answers we have`, 'info', -1, () => Go.to('page|society|Parties')); }
  },
  // our own country: somebody pays a party here
  card(m) {
    const C = cname(m.c), x = G.pol[G.player].parties.find(y => y.n === m.p), V = INFV.guard; if (!x) return; const opt = [{ label: 'Expel their diplomats', effect: `Relations with ${C} ${signed(V.expel.relations)}, its influence here −${V.expel.influence}. It may do the same.`, fn: deed('guard', 'expel', m.c, m.p) }];
    if (m.own && m.own.out && G.pol[G.player].parties[G.pol[G.player].lead] !== x) opt.push({ label: 'Forbid the party', effect: `Its voters go elsewhere. ${Gift.text({ legit: V.forbid.legit, stab: V.forbid.stability })}, relations ${signed(V.forbid.relations)}.`, fn: deed('guard', 'forbid', m.c, m.p) }); else opt.push({ label: 'Show the voters who pays', effect: `Our prosecutor needs ${V.expose.days} days. Chance ${pct(this.chance(G.player, m))}: the party loses a quarter of its votes. If it fails, it gains.`, fn: deed('guard', 'expose', m.c, m.p) });
    opt.push({ label: 'Do nothing', effect: 'The other answers stay under Politics, Parties.', fn: () => { } }); UI.eventCard({ kind: 'politics', title: `${C} pays ${m.p}`, hex: M.countries[m.c].cap, text: `${C} pays the party ${m.p} in our country. It has ${x.s.toFixed(1)}% of the votes now. If it wins with this money, ${C} has a say here.`, options: opt });
  },
  // the player's answer
  act(how, c, n) { const P = G.player, m = this.list(P).find(x => x.c === c && x.p === n); if (how !== 'ban' && how !== 'allow' && !m) return; if (how === 'allow') return this.ban(P, false); if (this.no(P, how, m)) return; if (how === 'expel') this.expel(P, c); else if (how === 'ban') Ops.start({ k: 'moneylaw', c: P, days: INFV.guard.ban.days }); else if (how === 'forbid') this.forbid(P, n); else { G.ec[P].debt += G.ec[P].gdp * INFV.guard.expose.cost; Ops.start({ k: 'expose', c: P, t: c, p: n, days: INFV.guard.expose.days * (0.8 + rnd() * 0.4) }); } },
};
OPX.moneylaw = { label: () => 'A law against foreign money for parties', run(o) { const n = Guard.list(o.c).length; Guard.ban(o.c); if (o.c === G.player) Res.done('Foreign money for parties is forbidden', null, null, 'legit', { l: [Tell.row('Payments that end or go underground', '', n, 1)], note: 'Open payments end. Secret ones bring half as many votes.', go: ['society', 'Parties'] }); } };
OPX.expose = {
  label: o => `The prosecutor looks into the money of ${o.p}`,
  run(o) { const r = Guard.expose(o.c, o.t, o.p); if (o.c !== G.player) return; if (!r) return Ops.say(o, `The case against ${o.p} is closed: nobody pays it any more`, 'info'); Res.done(r.ok ? `${o.p}: the money is proven` : `${o.p}: no proof`, null, null, 'party', { bad: !r.ok, c: o.t, go: ['society', 'Parties'], l: [{ k: 'party', n: o.p, from: r.s0, to: r.s1, g: r.ok ? 1 : -1 }], note: r.ok ? `The voters know now that ${cname(o.t)} pays it.` : 'It calls itself a victim of the government, and people believe it.' }); },
};

/* ---------------------------------------------------------------- joined to the rest of the game */
{
  const vote = Pol.election; Pol.election = function (c, ...a) { const p = G.pol[c], was = (p.parties[p.lead] || {}).n, g0 = new Set(p.parties.filter(x => x.g).map(x => x.n)); const r = vote.call(this, c, ...a); Plant.voted(c, was, g0); return r; };   // a party that won with our help owes us something
  const fb = Pol.fundBlocked; Pol.fundBlocked = function (c, t) { return fb.call(this, c, t) || (G.pol[t] && G.pol[t].noMoney ? 'They forbid money from abroad for parties' : ''); };
  const back = Parties.back; Parties.back = function (c, t, n) { if (G.pol[t] && G.pol[t].noMoney) return false; const said = UI.notify; let r; if (t === G.player) UI.notify = () => { }; try { r = back.call(this, c, t, n); } finally { UI.notify = said; } if (r && t === G.player) { const m = Guard.list(t).find(x => x.c === c && x.p === n); if (m) Guard.card(m); } return r; };
  // influence counts in every deal and every call for help. Who refuses passage, for us or for the next loan
  const dw = Deal.why; Deal.why = function (c, D) { const L = dw.call(this, c, D), o = c === D.a ? D.b : D.a, i = Pol.influence(o, c), n = Loan.lean(c, o); if (i >= 5) L.push([`Influence of ${cname(o)} there`, i * 0.15]); if (n > 2) L.push([`It needs the next loan of ${cname(o)}`, n * 0.6]); return L; };
  const cw = Call.why; Call.why = function (k, c, ...a) { const L = cw.call(this, k, c, ...a), i = Pol.influence(c, k); if (i >= 5) L.push([`Influence of ${cname(c)} there`, i * 0.15]); return L; };
  const pa = Pass.accept; Pass.accept = function (g, h) {
    const s = Sway.shut(h, g); if (s) return { ok: false, why: `They refuse it until ${dateStr(s.until)}, as ${s.by === G.player ? 'we' : cname(s.by)} wished` }; const r = pa.call(this, g, h); if (!r.ok) return r; for (const e of enemiesOf(g)) if (isState(e) && Loan.lean(h, e) > 12 && Loan.lean(h, e) * 2 > Pol.rel(g, h)) return { ok: false, why: `They need the next loan of ${cname(e)}` }; return r;
  };
  const uw = Unite.why; Unite.why = function (c, t) { const L = uw.call(this, c, t), B = G.dip.blocs.find(b => b.kind === 'union' && (b.lv || 1) > 1 && b.members.includes(c) && b.members.includes(t)); if (B) L.push([`We share ${INFV.unions.steps.slice(1, B.lv).map(s => s.n.toLowerCase()).join(', ')}`, (B.lv - 1) * INFV.unions.unite]); return L; };
  const gone = Nation.clear; Nation.clear = function (c) { gone.call(this, c); const d = G.dip, no = (...k) => x => k.every(i => x[i] !== c); if (d.own) d.own = d.own.filter(no('c', 't')); if (d.shut) d.shut = d.shut.filter(no('h', 'g', 'by')); if (d.loans) d.loans = d.loans.filter(no('c', 't')); if (d.held) d.held = d.held.filter(no('c', 't')); if (d.secret) d.secret = d.secret.filter(no('a', 'b')); if (d.inv) { delete d.inv[c]; for (const k in d.inv) delete d.inv[k][c]; } if (G.client) for (const k in G.client) if (+k === c || G.client[k] === c) delete G.client[k]; };
  onDay(21, () => { if (G.pol && G.dip) { Plant.monthly(); Guard.monthly(); } }); onDay(12, () => { if (G.pol && G.dip) Sway.monthly(); });
}
