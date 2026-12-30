/* Europe 2026: decision cards that a save can hold.
   A button of a card names what it does and with what: fn: deed('joinAlly', a, b). The names are the functions of DEED. So the card can be written into the
   save while it is open or waits, and stands there again with working buttons when the game is opened. What a deed is given must be plain: numbers, texts, lists.
   Cards from the list of events are made again from their event instead (Events.source), and cards that draw themselves by their maker (REMAKE) */
'use strict';

const claimOf = id => G.dip.claims.find(x => x.id === id);
// trouble at a border grows or calms down
const heat = (o, n) => { const f = World2.flash(G.player, o); if (!f) return 0; const was = f.heat; f.heat = Math.max(0, Math.min(100, was + n)); Res.done(`Trouble over ${f.place}`, null, null, 'tension', { l: [{ k: 'tension', n: `Tension, ${f.place}`, from: was, to: f.heat }] }); return f.heat; };
const DEED = {
  rel: (c, v) => Pol.addRel(G.player, c, v),
  // claims
  claimPath: (id, how) => { const cl = claimOf(id); if (cl) Pol.claimPath(cl, how); },
  declare: c => Pol.declare(G.player, c),
  allowVote: (c, id) => { if (claimOf(id)) Ops.start({ k: 'vote2', c, t: G.player, cl: id, days: 30 }); },
  refuseVote: id => { const cl = claimOf(id); if (cl) Pol.refusedVote(cl); },
  // the sabotage of 2025
  taskForce: () => { const P = G.player; G.ec[P].debt += G.ec[P].gdp * 0.0001; Ops.start({ k: 'spy', c: P, t: P, a: 'probe', ch: 1, risk: 0, days: 30 }); },
  shareFind: () => { for (const a3 of DATA.start.sabotage2025.thankful) { const k = cidx(a3); if (k >= 0 && k !== G.player) Pol.addRel(G.player, k, 4); } },
  digDeeper: () => { const m = G.dip.mystery, P = G.player; m.prog[P] = (m.prog[P] || 0) + 8; },
  accuse: k => {
    const P = G.player; if (k === G.dip.mystery.culprit) { Pol.reveal(P, true); G.pol[P].legit += 6; return; }
    Pol.addRel(P, k, -35, -15); Pol.allAddRel(P, -6); G.pol[P].legit -= 6; UI.notify(`Our accusation against ${cname(k)} fell apart`, 'bad'); logMsg(`${cname(P)} wrongly accuses ${cname(k)} of the 2025 sabotage`, 'bad');
  },
  buyDrive: cost => { const m = G.dip.mystery, P = G.player; G.ec[P].debt += cost; m.prog[P] = (m.prog[P] || 0) + 20; if (m.prog[P] >= 100) Pol.reveal(P); },
  // passage
  closeLand: g => Pass.close(G.player, g),
  openLand: (c, e) => { const P = G.player; Pass.grant(P, c, null); Pol.addRel(P, c, 12); Pol.addRel(P, e, -20); },
  // capitals, wars and peace
  seat: (h, forGood) => { const c = G.player; if (G.ctrl[h] !== c) return; const was = hexName(M.countries[c].cap); Capital.set(c, h); if (forGood) G.caph[c] = h; Res.done('Seat of government', null, null, 't', { h, l: [{ k: 't', n: 'It sits in', from: was === hexName(h) ? '' : was, to: hexName(h), g: 0 }] }); },
  oldBorders: c => { const P = G.player, band = Peace.band(c, P); if (findWar(P, c)) makePeace(P, c, 'white'); Peace.goHome(band, P, c, 'white'); Will.tellEnd(); },
  giveUp: () => Will.end(),
  seeTerms: () => { const P = G.player, f = Will.wars(P).map(w => Will.foe(w, P)).sort((x, y) => Will.held(y, P) - Will.held(x, P))[0]; if (f != null) peaceTermsDialog(f, false); },
  joinAlly: (a, b) => { Pol.declare(G.player, b); Pol.addRel(G.player, a, 15); Fav.add(G.player, a, FAVV.war); },
  aidAlly: (a, b) => {
    const P = G.player; if (!G.dip.aid.some(x => x.f === P && x.t === a)) G.dip.aid.push({ f: P, t: a, amt: Econ.aid(P, a) });
    if (G.cs[P].mp >= 3000) { G.cs[P].mp -= 3000; Ops.start({ k: 'volunteers', c: P, t: a, foe: b, days: 21 }); Fav.add(P, a, FAVV.volunteers); } Pol.addRel(P, a, 8);
  },
  defendAll: () => { Army.defend(); },
  defend: (a, b) => { const P = G.player; Peace.endTruce(P, a); declareWar(P, a); Pol.addRel(P, b, 15); Fav.add(P, b, FAVV.war); },
  abandon: b => { const P = G.player, ally = Pol.allied(P, b); Trust.broke(P, ally ? 'alliance' : 'guarantee', b); Pol.addRel(P, b, -45, -20); Pol.breakAlliance(P, b); G.dip.guar = G.dip.guar.filter(g => !(g[0] === P && g[1] === b)); },
  ally: c => { const P = G.player; if (Pol.allied(P, c) || atWar(P, c)) return; G.dip.allies.push([P, c]); Pol.addRel(P, c, 5, 0, 'Alliance signed'); Pass.dirty(); logMsg(`We sign an alliance with ${cname(c)}`, 'good', M.countries[c].cap); },
  // incidents: what we answer, and what we say when they want an apology
  incSorry: id => { const x = Incident.find(id); if (x) Ops.start({ k: 'sorry', c: G.player, t: x.a, inc: id, days: 7 }); },
  incGuard: id => { const x = Incident.find(id); if (!x) return; const P = G.player; heat(x.a, 6); G.so[P].warSup = Math.min(100, G.so[P].warSup + 4); Pol.addRel(P, x.a, -2, 0, 'Alert at the border'); UI.notify('The border is on alert. Send brigades there with a front order, and they see it', 'info', facing(P, [x.a])[0]); },
  incExpel: id => { const x = Incident.find(id); if (!x) return; const P = G.player; Pol.addRel(P, x.a, -8, 0, 'Diplomats expelled'); grp(P, 5, 3); if (!Pol.sanctions(P, x.a) && !Ops.find(o => o.k === 'sanc' && o.c === P && o.t === x.a)) Ops.start({ k: 'sanc', c: P, t: x.a, days: 21 }); },
  incKind: (id, k) => { const x = Incident.find(id); if (!x) return; grp(G.player, 5, 5); Incident.make(G.player, x.a, k, `what ${cname(x.a)} did before`, true); },
  incLet: id => { const x = Incident.find(id); if (x) { Dispute.stir(G.player, x.a, -4); grp(G.player, 5, -3); } },
  incYield: id => { const x = Incident.find(id); if (x) { x.st = 1; Pol.addRel(G.player, x.v, 6, 1, 'An apology'); World2.addGrudge(x.v, G.player, -4 * x.s); Dispute.stir(G.player, x.v, -8); grp(G.player, 5, -4); } },
  incRefuse: id => { const x = Incident.find(id); if (x) { x.st = 2; Pol.addRel(G.player, x.v, -4, 0, 'No apology'); Dispute.stir(G.player, x.v, 4); } },
  // deals, calls and promises (deals.js)
  landBack: (o, c, hs, yes) => Deal.landBack(o, c, hs, yes),
  dealSign: D => { if (Deal.ask(D.a === G.player ? D.b : D.a, D).no || !Deal.sign(D)) UI.notify('The offer is not possible any more', 'bad'); },
  dealOpen: D => { if (typeof Terms !== 'undefined') Terms.change(D); },
  promise: (t, A, keep) => Call.settle(G.player, t, A, keep),
  callJoin: (c, e, A) => { if (!Call.no(G.player, c, e, 'fight') && atWar(c, e)) Call.done(G.player, c, e, 'fight', A); },
  callAid: (c, e) => { const P = G.player; if (!G.dip.aid.some(x => x.f === P && x.t === c)) G.dip.aid.push({ f: P, t: c, amt: Econ.aid(P, c) }); Pol.addRel(P, c, 8, 0, 'Aid'); Pol.addRel(P, e, -10, 0, 'Our aid to their enemy'); Pol.recompute(); },
  // trade as a weapon (tradewar.js)
  tapOff: c => { Tariff.stop(c, G.player, 'energy', 'we refused its demand'); }, tapYield: (c, w) => { if (!Squeeze.no(c, G.player, w)) Squeeze.yes(c, G.player, w); },
  squeezeDo: (t, v) => { const P = G.player; if (!atWar(P, t)) { Squeeze.run(P, t, v); Res.done(`We make our threat true: ${cname(t)}`, null, null, 'rel:' + t, { c: t, h: M.countries[t].cap, l: [], note: Squeeze.label(v) + '.' }); } }, squeezeOff: t => { const P = G.player, B = G.dip.bluff || (G.dip.bluff = {}); B[P] = (B[P] || 0) + 0.5; G.pol[P].legit = Math.max(0, G.pol[P].legit - 2); },
  // crises (pressure.js)
  crisisWait: () => { },   // the crisis stands in Diplomacy
  crisisAnswer: (id, yes) => { const x = Crisis.get(id); if (x) Crisis.answer(x, yes); },
  crisisTake: (a, b, B) => { G.dip.threat = (G.dip.threat || []).filter(t => !(t.a === a && t.b === b)); Crisis.give({ a, b, B, S: {} }, B); },
  stand: (id, side) => { const x = Crisis.get(id); if (x) Crisis.join(G.player, x, side); },
  warAsk: c => { if (typeof Terms !== 'undefined') ACT.war({ c }); },
  backDown: c => Crisis.backDown(G.player, c),
  breakWord: a => { const P = G.player; Trust.broke(P, 'promise', a); Pol.addRel(P, a, -25, -10, 'We broke our word'); },
  joinSanc: (a, t) => { const P = G.player; if (Pol.sanctions(P, t)) return; Pol.sanctionNow(P, t); Fav.add(P, a, FAVV.sanctions); Pol.addRel(P, a, 4, 0, 'Sanctions together'); },
  stayCalm: a => { Provoke.bully(a, G.player, Math.max(1, Provoke.count(a, G.player))); grp(G.player, 5, -4); },
  provokeBack: a => { const P = G.player; Pol.addRel(P, a, -15, 0, 'Provocations'); grp(P, 5, 4); Provoke.add(P, a); Dispute.stir(P, a, 8, true); },
  truth: (how, by) => Truth.choose(how, by),
  forge: (t, r) => { const P = G.player; if (rnd() < ARCHV.forged) { Trust.lose(P, TRUSTV.forgery); G.pol[P].legit = Math.max(0, G.pol[P].legit - 8); Pol.allAddRel(P, -6, null, 'A forged map'); (G.dip.proof = G.dip.proof || {})[Archive.key(P, r)] = 0; UI.notify('The map is found out as a forgery. Europe laughs, and believes us less', 'bad'); } else { Archive.give(P, r, 2); Archive.report(P, t, r, 'The map looks old, and nobody asks who drew it.'); } },
  // influence, parties, loans, secrets and unions (version 4.0)
  swayYes: (c, w, x) => { const P = G.player; if (Sway.no(c, P, w, x ?? undefined)) return; Sway.give(c, P, w, x ?? undefined); Pol.addRel(P, c, 6, 0, 'We did what it wished'); },
  guard: (how, c, n) => Guard.act(how, c, n),
  loan: (id, how) => { const x = Loan.get(id); if (!x) return; if (how === 'wait') Loan.wait(x); else if (how === 'take') Loan.take(x); else { const r = Loan.ally(x); if (!r.ok) { Pol.addRel(G.player, x.t, -4, 0, 'Our demand'); UI.notify(`${cname(x.t)} refuses an alliance: ${lowFirst(worst(r.L))}. Tap here to go to the loan`, 'bad', -1, () => Go.to('page|diplomacy|Loans')); } } },
  loanTake: D => { if (Loan.no(D)) UI.notify('The offer is not possible any more', 'bad'); else Loan.give(D); },
  loanSell: (id, b) => { const x = Loan.get(id); if (x && x.c === G.player) Loan.sell(b, x); },
  secretOut: id => { const x = Secret.get(id); if (x) Secret.tell(x); },
  unionVote: (id, by, yes) => { const B = Union.get(id); if (!B) return; if (!yes) Pol.addRel(G.player, by, -4, 0, `Our no in ${B.name}`); Union.vote({ b: id, c: by }, yes); },
  // spies
  tradeSpies: t => { const P = G.player; Pol.addRel(P, t, 8); G.pol[P].legit -= 4; grp(P, 5, -6); },
  expel: c => { Pol.addRel(G.player, c, -10); grp(G.player, 5, 4); },
  doubleAgents: c => { const net = G.dip.spy[G.player].net, was = net[c] || 0; net[c] = Math.min(100, was + 15); Res.done(`Double agents, ${cname(c)}`, null, null, 'net', { c, l: [{ k: 'net', from: was, to: net[c] }] }); },
  // the state
  holdElections: () => Regime.set(G.player, 'democracy', 'the generals keep their promise'),
  postpone: () => { const c = G.player, p = G.pol[c]; p.legit -= 15; grp(c, 6, -10); p.juntaUntil = G.day + 730; },
  giveIn: to => { Regime.set(G.player, to, 'a revolution'); stab(G.player, 15); },
  sendArmy: () => { const c = G.player; if (rnd() < 0.5) { G.pol[c].legit -= 25; stab(c, 10); demRel(c, -20); } else { stab(c, -10); Soc.civilWar(c); } },
  autonomy: (r, i) => { const c = G.player; for (const h of M.playable) if (M.region[h] === r) G.unrest[h] = Math.max(0, G.unrest[h] - 40); const has = Local.active(c, 'autonomy', r); if (!has) Local.add(c, 'autonomy', 'region', r); grp(c, 7, has ? 20 : 10); grp(c, 5, has ? -15 : -5); if (rnd() < 0.5) makePeace(c, i, 'white'); },
  crush: () => Pol.allAddRel(G.player, -5, k => G.pol[k] && G.pol[k].gov === 'dem'),
  purge: () => { const c = G.player; for (const u of G.units) if (u.c === c) u.org *= 0.92; if (G.so[c].grp[0] < 5) grp(c, 0, 5 - G.so[c].grp[0]); grp(c, 6, -6); demRel(c, -5); },
  ringleaders: () => { G.pol[G.player].legit += 4; },
  // trouble at a border
  standFirm: o => { const P = G.player, now = heat(o, 12); Pol.addRel(P, o, -8); grp(P, 5, 5); if (now >= 80 && !Pol.hasCB(P, o)) { G.dip.cb.push({ c: P, t: o, region: -1, until: G.day + 365 }); UI.notify(`The standoff gives us a reason for war on ${cname(o)} for a year`, 'info'); } },
  calmDown: o => { heat(o, -15); Pol.addRel(G.player, o, 3); grp(G.player, 5, -4); },
  // goals and the guide
  ambition: a => Next.take(G.player, a), tale: (s, id, i, who) => Tale.choose(G.player, s, id, i, who), react: (k, it) => React.run(k, it),
  aim: k => { if (AIMS[k].prog(G.player) >= 1) return UI.notify('This is already true. Choose another one', 'info'); G.aim.k = k; G.aim.since = G.day; },
  guide: () => setTimeout(() => Guide.start(0), 250),
  noGuide: () => Guide.mem('done'),
  // prisoners, ceasefire and the peace table
  swapNow: o => { if (!Pow.swapNo(G.player, o)) Pow.swap(G.player, o); }, ceaseYes: o => { if (findWar(G.player, o)) Cease.start(o, G.player); }, brokerYes: (m, o) => { Pol.addRel(G.player, m, 5, 0, 'Its peace talks'); if (findWar(G.player, o)) Cease.start(o, G.player, m); },
  terms: c => { if (findWar(G.player, c)) (typeof PeaceUI !== 'undefined' ? PeaceUI.openDeal(c, false) : 0); }, yieldLead: c => { const w = findWar(G.player, c); if (w) w.yield = 1; },
  tableYes: (x, y, spec) => { if (findWar(x, y)) Peace.apply(Peace.build(x, y, spec)); },
  tableAsk: (x, y, spec, d) => { if (!findWar(x, y)) return; const D = Peace.build(x, y, spec), m = Table.more(D), ok = m && m.d === d && m.s > 0; if (!ok) UI.notify(`${cname(x)} says no${m ? ': ' + lowFirst(worst(m.L)) : ''}`, 'bad'); else UI.notify(`${cname(x)} agrees: ${M.districts[d].n} is ours`, 'good'); Table.card(Peace.build(x, y, { ...spec, asked: 1, who: ok ? { ...(spec.who || {}), [d]: G.player } : spec.who })); },
  tableNo: (x, y, spec) => { const P = G.player; if (!findWar(x, y)) return; Pol.addRel(P, x, -10, 0, 'We fight on'); Peace.apply(Peace.build(x, y, { ...spec, no: [...(spec.no || []), P] })); },
};
// cards that draw themselves: the same card again
const REMAKE = {
  offer: (c, mode, x, y, spec) => PeaceUI.offerCard(c, mode, x, y, spec),
  warEnd: s => WarEnd.open(s),
};

const deed = (...d) => Object.assign(() => DEED[d[0]](...d.slice(1)), { deed: d });   // d stays readable for the save

const Desk = {
  empty: fn => /=>\s*\{\s*\}$/.test(String(fn)),
  // one card as plain data, or null when it has a button that a save cannot hold
  pack(ev) {
    const x = { day: G.day, title: ev.title }, src = ev.src && Events.source(ev); if (src) return { ...x, src }; if (ev.remake) return { ...x, remake: ev.remake };
    if (ev.html || ev.after || ev.page || !ev.options.every(o => o.fn.deed || this.empty(o.fn))) return null;
    return { ...x, card: { kind: ev.kind, text: ev.text, hex: ev.hex ?? -1, list: ev.list, options: ev.options.map(({ label, effect, pri, look, off, fn }) => ({ label, effect, pri, look, off, deed: fn.deed })) } };
  },
  // puts it on the desk again. False: it cannot be made any more
  unpack(x) {
    if (x.remake) { const n = UI.cards.length; REMAKE[x.remake[0]](...x.remake.slice(1)); return UI.cards.length > n || UI.cardOpen; }
    const t = x.txt, ev = x.card ? { title: x.title, ...x.card } : t ? { title: x.title, kind: t[0], text: t[1], hex: t[2], list: t[5] || undefined, options: [{ label: t[3], effect: t[4] }] } : Events.again(x.src);   // txt: saves up to 2.1
    if (!ev || ev.options.some(o => o.deed && !DEED[o.deed[0]])) return false; for (const o of ev.options) o.fn = o.deed ? deed(...o.deed) : o.fn || (() => { }); UI.eventCard(ev); return true;
  },
};
