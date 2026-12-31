// Package 2, politics between countries: one line "expected, measured" for every rule, and the repairs of package 1.
// node tests/r1_politics.js [FOLDER] [part of a name]
const path = require('path'); const { boot, start, seen, opt, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d) => Math.abs(a - b) <= d, r1 = v => Math.round(v * 10) / 10;
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); if (f && f(i) === false) return i + 1; } return n; };
const parts = []; const part = (name, f) => parts.push([name, f]);
const brig = c => G.units.filter(u => u.c === c), wipe = c => { G.units = G.units.filter(u => u.c !== c); rebuildIndex(); };
const nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0);
const fill = (c, h, n, t = 'infantry') => Array.from({ length: n }, () => addUnit(c, t, h, { org: 1, exp: 0.25 }));
const still = () => { AI.tick = () => { }; AI.recruit = () => { }; };   // nobody gives orders
let aiTick, aiRecruit; const fresh = (a3 = 'TUR', seed = 2026) => { AI.tick = aiTick; AI.recruit = aiRecruit; opt.cards = 'first'; start(a3, seed); return G.player; };
const hold = (c, hexes) => { for (const h of hexes) if (G.ctrl[h] !== c) flipHex(h, c); hexListsDirty(); Will._l = null; };
const alone = (a, b) => { G.wars = G.wars.filter(w => [w.a, w.b].includes(a) && [w.a, w.b].includes(b)); };
// takes land of t for c, nearest to c first, until this share is lost
const lose = (t, c, share) => { const cap = M.countries[c].cap, l = ownHexes(t).slice().sort((x, y) => hexDist(x, cap) - hexDist(y, cap)); for (const h of l) { Will._l = null; if (Will.lost(t) >= share) break; G.ctrl[h] = c; hexListsDirty(); } rebuildIndex(); Will._l = null; };
const full = () => { const m = new Map(); for (const u of G.units) if (!u.sail) { const k = u.c * 1e6 + u.h; m.set(k, (m.get(k) || 0) + 1); } return [...m.values()].filter(n => n > STACK).length; };

/* ---------------------------------------------------------------- repairs of package 1 */
part('F1 give up', () => {
  for (const [me, at, share] of [['ARM', 'AZE', 0.9], ['GRC', 'TUR', 0.8], ['EST', 'RUS', 0.95]]) {
    const P = fresh(me, 7), z = cidx(at); still(); opt.cards = 'last'; Pol.declare(z, P); alone(z, P); run(5); ok(Will.giveUp() === null, `F1 ${me}: no button "Give up" before the line`); lose(P, z, share); run(11);
    const e = Peace.evaluate(Peace.build(P, z, { preset: 'keep' })); ok(e.ok && Will.giveUp() !== null, `F1 ${me} lost ${Math.round(Will.lost(P) * 100)}%, ${at}'s will ${Math.round(Will.of(z))}: "each keeps what it holds" is accepted, and the button says "${Will.giveUp()}"`);
    const l = ownHexes(P).length, held = ctrlHexes(P).length; Will.end(); hexListsDirty(); ok(!findWar(P, z) && ownHexes(P).length === held && held < l && !!Peace.truce(P, z), `F1 giving up ends the war: ${l} hexes before, ${ownHexes(P).length} after`);
  }
  // before the collapse: the winner has what it came for (a fifth of us), and signs when it may keep it
  const P = fresh('GRC', 7), z = cidx('TUR'); still(); opt.cards = 'last'; Pol.declare(z, P); alone(z, P); run(5); lose(P, z, 0.1); run(5); const a = Peace.evaluate(Peace.build(P, z, { preset: 'keep' })).ok; lose(P, z, 0.6); run(5); const w = findWar(P, z);
  ok(!a && Will.aimHeld(w, z) && Peace.evaluate(Peace.build(P, z, { preset: 'keep' })).ok && !Peace.evaluate(Peace.build(P, z, { preset: 'white' })).ok, `F1 an attacker that holds what it came for signs "keep", not the old borders; without its aim it fights on`);
});
part('F2 share', () => {
  const P = fresh('POL', 7), u = cidx('UKR'), r = cidx('RUS'); still(); opt.cards = 'last'; run(5); Pol.declare(P, u); for (const w of [...G.wars]) if ((w.a === P || w.b === P) && !findWar(P, u)) G.wars = G.wars.filter(x => x !== w);
  G.wars = G.wars.filter(w => [w.a, w.b].includes(u) && ([w.a, w.b].includes(P) || [w.a, w.b].includes(r))); lose(u, r, 0.9); const all = {}; for (const h of ownHexes(u)) if (G.ctrl[h] === u) all[M.district[h]] = 1;
  const greedy = { preset: 'districts', d: all, rep: 2, gov: 'puppet', cap: true }; let d = Peace.build(P, u, greedy); const take = d => [...d.land].filter(([h, o]) => o === P && G.owner[h] === u).length;
  ok(take(d) === 0 && !d.gov && !d.rep, `F2 we hold nothing: no land (${take(d)}), no money, no government. "${d.no[0]}"`);
  const near1 = ownHexes(u).filter(h => G.ctrl[h] === u && nbs(h).some(j => G.ctrl[j] === P))[0] ?? ownHexes(u).find(h => G.ctrl[h] === u); hold(P, [near1]); d = Peace.build(P, u, greedy); const dis = ownHexes(u).filter(h => M.district[h] === M.district[near1] && G.ctrl[h] !== r).length;
  ok(take(d) === dis && !d.gov, `F2 one hex held: its district and no more (${take(d)} of ${dis} hexes), no government: "${d.no[d.no.length - 1]}"`);
  const reg = M.region[ownHexes(u).find(h => G.ctrl[h] === u && M.region[h] !== M.region[near1] && M.district[h] !== M.district[near1])]; G.dip.claims.push({ id: 99, c: P, t: u, region: reg, step: 2, prog: 0, last: 0 }); const inR = {}; for (const h of ownHexes(u)) if (M.region[h] === reg) inR[M.district[h]] = 1; d = Peace.build(P, u, { preset: 'keep', d: Object.assign({}, inR), cap: true });
  const want = ownHexes(u).filter(h => M.region[h] === reg && G.ctrl[h] === u).length + 1; ok(take(d) === want, `F2 and our own claim (${M.regions[reg].n}): ${take(d)} of ${want} hexes`);
  G.ctrl[near1] = r; hexListsDirty(); Will._l = null; seen.cards.length = 0; const td = peaceTermsDialog; let win = 0; peaceTermsDialog = () => { win++; }; const l0 = ownHexes(P).length; opt.cards = 'first'; run(11); peaceTermsDialog = td; hexListsDirty(); ok(!win && !findWar(P, u) && ownHexes(P).length === l0 && seen.cards.some(x => /gives up/.test(x)), 'F2 the country gives up while we hold nothing: a card, peace, no land');
});
part('F4 lone brigade', () => {
  const P = fresh('HUN', 3), z = cidx('ROU'); opt.cards = 'last'; declareWar(z, P); findWar(z, P).attacker = z; alone(z, P);
  const c = M.places.filter(p => G.owner[p.i] === P && nbs(p.i).length === 6 && nbs(p.i).every(j => G.owner[j] === P) && nbs(p.i).some(j => nbs(j).some(q => G.owner[q] !== P && G.owner[q] !== z))).sort((a, b) => b.p - a.p)[0].i, keep = new Set([c, ...nbs(c)]);
  for (const h of ownHexes(P)) if (!keep.has(h)) G.ctrl[h] = z; wipe(P); G.cs[P].queue = []; G.cs[P].mp = 0; hexListsDirty(); rebuildIndex(); addUnit(P, 'infantry', c); let first = 0, gone = 0;
  run(300, () => { G.cs[P].mp = 0; G.cs[P].queue = []; const n = ctrlHexes(P).length; if (!first && n < 7) first = G.day; if (!n || !findWar(z, P)) { gone = G.day; return false; } });
  ok(first > 0 && first <= 260 && gone, `F4 one brigade beside a neutral country with six empty hexes around it: the first hex falls on day ${first}, all over on day ${gone} (before: never)`);
});
part('F5 room at home', () => {
  const P = fresh('TUR', 9), t = cidx('GRC'); still(); const b = full(); Pol.declare(P, t); wipe(t); const cr = ownHexes(t).filter(h => /Crete|Kriti|Kríti/.test(M.regions[M.region[h]].n) || /Heraklion|Irakleio|Chani|Lasith|Rethymn/.test(M.districts[M.district[h]].n)).slice(0, 4);
  brig(P).slice(0, 18).forEach((u, i) => { u.h = cr[Math.floor(i / 6)]; }); for (const h of cr) G.ctrl[h] = P; hexListsDirty(); rebuildIndex(); run(3); makePeace(P, t, 'white'); ok(full() <= b, `F5 18 brigades come home from Crete: ${full()} overfull hexes (before the war ${b})`);
  const p = M.places.find(x => G.owner[x.i] === P && (M.flags[x.i] & 2)).i, ring = Sea.ring(p, 2).filter(h => G.ctrl[h] === P); for (const h of ring) fill(P, h, room(P, h)); const u = brig(P).slice(0, 12); for (const x of u) x.sail = { to: p, d: 1, d0: 1, km: 100 }; rebuildIndex(); for (const h of ring) if (room(P, h) > 0) fill(P, h, room(P, h)); const b2 = full(); run(2); ok(full() <= b2 && u.every(x => !x.sail), `F5 12 brigades reach a coast that is full: ${full()} overfull hexes`);
});
part('F6 sea', () => {
  const P = fresh('GRC', 9), t = cidx('TUR'); still(); G.units = []; rebuildIndex(); declareWar(t, P); const h = ownHexes(P).find(x => (M.flags[x] & 2) && nbs(x).some(j => G.owner[j] === P)), foe = nbs(h).find(j => G.owner[j] === P), to = ownHexes(P).find(x => (M.flags[x] & 1) && hexDist(x, h) > 4 && Sea.route(h, x) && Sea.route(h, x).km < 700);
  const us = fill(P, h, 4); hold(t, [foe]); for (const u of fill(t, foe, 4)) u.ord = { k: 'attack', h }; run(1); const men = us.map(u => u.men), cas = G.cs[P].cas, debt = G.ec[P].debt, plan = Sea.plan(us, to), q = Sea.ask(plan, to); Sea.send(plan); const lost = us.reduce((s, u, i) => s + men[i] - u.men, 0) / 4;
  ok(lost > 70 && lost < 120 && near(G.cs[P].cas - cas, lost * 4, 1), `F6 leaving a battle by ship costs men as by land, about 100 a brigade: ${Math.round(lost)}`); ok(near(G.ec[P].debt - debt, plan.cost, 1e-9) && plan.cost > 0 && /men lost/.test(q), `BUG-16 the debt rises by the shown price, ${money(plan.cost)}: "${q}"`);
  const T = fresh('TUR'), e = G.ec[T], u = { c: T, t: 'infantry', h: M.playable.find(h => (M.flags[h] & 2) && G.ctrl[h] === T) }, six = 6 * Sea.fare(u, 900); ok(near(six, 0.17, 0.05), `BUG-16 six infantry brigades over 900 km: $${Math.round(six * 1000)} m (rule: about 170)`); const a = Sea.fare(u, 1000); e.tech.push('log3'); ok(near(Sea.fare(u, 1000) / a, 0.7, 0.001) && near(Sea.fare(u, 100) / Sea.fare(u, 200), 1, 0.001), 'BUG-16 with Sea lift 30% cheaper, and never under 2% of the upkeep');
});
part('friends', () => {
  const P = fresh('TUR'), g = cidx('GRC'); still(); Pol.declare(P, g); alone(P, g); run(5); const f = ['AZE', 'CYN'].map(cidx); const ask = () => Peace.evaluate(Peace.build(P, g, { preset: 'white', rep: 1, allies: true })).ask; const a = ask(); for (const k of f) { if (!Pol.allied(P, k)) G.dip.allies.push([P, k]); if (!findWar(k, g)) declareWar(k, g); } const b = ask();
  ok(near(a, b, 0.01), `two friends at war who hold nothing do not make a deal cheaper: ${r1(a)} and ${r1(b)}`);
});
/* ---------------------------------------------------------------- package 2 */
// one month of diplomacy without armies, cards and decisions of computer countries
const month = f => { const ai = Pol.aiMonthly; Pol.aiMonthly = () => { }; do { G.day++; } while (dateOf(G.day).getUTCDate() !== 1); hexListsDirty(); rebuildIndex(); Econ.monthly(); Pol.monthly(); Pol.aiMonthly = ai; if (f) f(); };
const months = (n, f) => { for (let i = 1; i <= n; i++) month(() => f && f(i)); };
const adds = (a, b) => relReasons(a, b).reduce((s, x) => s + x[1], 0) === Pol.rel(a, b);
part('BUG-41 diplomats', () => {
  const P = fresh(), t = cidx('DEU'), l = [Pol.rel(P, t)]; const say = Pol.improveText(P, t); G.dip.improve.push({ a: P, b: t, left: 6 }); months(6, () => l.push(Pol.rel(P, t))); const day = dateStr(G.day); months(30); ok(l.join() === [0, 2, 4, 6, 8, 10, 12].map(x => l[0] + x).join() && near(Pol.rel(P, t), l[0] + 6, 0.5), `BUG-41 +2 a month for six months: ${l.join(', ')}; half stays: ${Pol.rel(P, t)}`);
  ok(say.endsWith(`expected ${l[6]} on ${day}`), `BUG-41 the promise is true: "${say}"`);
});
part('BUG-42 ties', () => {
  let P = fresh(); const g = cidx('GEO'), start = Pol.rel(P, g), keep = serialize(), again = () => { G = deserialize(keep); afterLoad(); P = G.player; };
  G.dip.aid.push({ f: P, t: g, amt: 1.6 }); Pol.addRel(P, g, 8, 0, 'Aid'); const now = Pol.rel(P, g); months(24); const aid = Pol.rel(P, g); G.dip.aid = G.dip.aid.filter(x => x.t !== g); months(40); const after = Pol.rel(P, g);
  ok(now === start + 8 && aid === now && near(after, start, 1), `BUG-42 aid holds relations as long as it lasts: ${start}, ${now}, after two years ${aid}, after it ends ${after}`);
  again(); G.dip.trade = G.dip.trade.filter(x => !(x.includes(P) && x.includes(g))); const s0 = Pol.rel(P, g); Pol.propose(P, g, 'trade'); const s1 = Pol.rel(P, g); months(8); const s2 = Pol.rel(P, g); months(16); ok(s1 === s0 + 13 && s2 === s0 + 8 && Pol.rel(P, g) === s2, `BUG-42 a trade deal: ${s0}, ${s1} at once, ${s2} after 8 months and later`);
  let bad = 0; for (let k = 0; k < NC(); k++) if (k !== P && !adds(P, k)) bad++; ok(!bad, `BUG-42 the list "Why?" adds up for all ${NC() - 1} countries on the first days`);
  const q = fresh('POL', 5); opt.cards = 'last'; Pol.addRel(q, cidx('LTU'), -25, 0, 'Insult'); run(150); bad = 0; for (let k = 0; k < NC(); k++) if (k !== q && !adds(q, k)) bad++; ok(!bad, `BUG-42 and after five months of play`); ok(relReasons(q, cidx('LTU')).some(x => /Insult −25/.test(x[0])), `BUG-42 with the last actions by name: "${relReasons(q, cidx('LTU')).map(x => x.join(' ')).join('; ')}"`);
});
part('BUG-43 blocs', () => {
  const P = fresh(), t = cidx('GEO'); G.dip.trade = []; Pol.setBase(P, t, 45); const l = []; for (let i = 0; i < 3; i++) { const B = { id: 50 + i, name: 'Pact ' + i, kind: 'union', members: [P] }; G.dip.blocs.push(B); Pol.propose(P, t, 'join', B); l.push(Pol.rel(P, t)); }
  ok(l.join() === '60,60,60', `BUG-43 three blocs, the same guest: 45, ${l.join(', ')} (before: 60, 75, 90). "${Pol.partnerText(P, t)}"`); ok(/already lead/.test(Pol.canFound(P, 'union')) && Pol.canFound(P, 'defence') === '', `BUG-43 one union for each leader: "${Pol.canFound(P, 'union')}"`);
  G.day += 1826; ok(Pol.newPartner(P, t) && !Pol.newPartner(P, t) && !Pol.newPartner(cidx('SWE'), cidx('NOR')) === false, 'BUG-43 after five years it counts again, once');
});
part('BUG-44 sanctions', () => {
  const by = ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'POL', 'SWE', 'BEL', 'AUT', 'IRL', 'DNK', 'FIN', 'PRT', 'ROU', 'CZE', 'GRC'].map(cidx); let P = fresh(); const keep = serialize();
  const ease = Pol.ease; Pol.ease = () => { };   // computer countries lift sanctions after a year (r1_news.js): here they stay
  const go = (t, who) => { G = deserialize(keep); afterLoad(); const o = []; for (const k of who) Pol.sanction(k, t); months(24, i => { if (i === 1 || i === 24) o.push(G.ec[t].gdp); }); return [...o, G.ec[t].sanctioned]; };
  const g = cidx('GRC'), g0 = go(g, []), g1 = go(g, [P]), t0 = go(P, []), t1 = go(P, by), d = (a, b) => r1((a / b - 1) * 100); ok(near(d(g1[0], g0[0]), -2.3, 0.6) && d(g1[1], g0[1]) < -2.4, `BUG-44 Türkiye against Greece: output ${d(g1[0], g0[0])}% after a month (rule −2.3), ${d(g1[1], g0[1])}% after two years (−3.3)`);
  ok(near(d(t1[0], t0[0]), -9, 2) && d(t1[1], t0[1]) < -10, `BUG-44 16 countries against Türkiye: ${d(t1[0], t0[0])}% after a month (rule −9.4), ${d(t1[1], t0[1])}% after two years (−12.8), weight ${t1[2].toFixed(2)}`);
  G = deserialize(keep); afterLoad(); seen.notes.length = 0; const k = by[0]; if (!Pol.hasTrade(k, P)) G.dip.trade.push([k, P]); Ops.start({ k: 'finvest', c: P, t: k, days: 90 }); for (const x of by) Pol.sanction(x, P); Pol.daily(); const m = seen.notes.map(x => x[1]).filter(x => /sanctions on us/.test(x)); ok(m.length === 1 && /and 15 others/.test(m[0]) && !Pol.hasTrade(k, P) && !Ops.find(o => o.k === 'finvest'), `BUG-44 one message a day, the trade deal and the investment end: "${m[0]}"`);
  G.dip.sanc = []; const say = Pol.sanctionText(P, g), w = Pol.sanctionWeight(g, P); Pol.sanction(P, g); ok(near(Pol.sanctionWeight(g), w, 1e-9) && /Their output −2%/.test(say), `BUG-44 the text before the tap is what happens: "${say}"`);
  Pol.ease = ease;
});
part('BUG-46 secret help', () => {
  let P = fresh('TUR'); const t = cidx('GRC'), keep = serialize(), vote = (o = {}) => {
    G = deserialize(keep); afterLoad(); Parties.ensure(); if (!o.stranger) { Pol.addInfluence(P, t, 45); Pol.addRel(P, t, 60); } const p = G.pol[t], lead = p.parties[p.lead], k = p.parties.findIndex(x => x !== lead && x.n !== 'Others'); p.gov = 'dem'; for (const x of p.parties) x.s = x === lead ? 34 : x === p.parties[k] ? 32 : 5; Pol.normalise(t); seen.notes.length = 0;
    const r = Pol.spyResolve({ k: 'spy', c: P, t, a: 'vote', arg: o.lead ? p.lead : k, ch: 1, risk: o.caught ? 1 : 0 }, true); if (o.lose) p.parties[k].s = 10; if (o.win) p.parties[o.lead ? p.lead : k].s = 60; Pol.normalise(t); const text = Pol.secretText(P, t); Pol.election(t, false); return { friend: G.client[t] === P, msg: (seen.notes.map(x => x[1]).filter(x => /help/i.test(x)) || [])[0], text, left: (G.secret || []).length, r };
  };
  { const s = vote({ win: 1, stranger: 1 }); ok(!s.friend && /grateful/.test(s.msg), `5.17 without influence it is grateful, not ours: "${s.msg}"`); }
  const a = vote({ win: 1 }), b = vote({ lose: 1 }), c = vote({ win: 1, caught: 1 }), d = vote({ lead: 1, win: 1 }); ok(a.friend && a.left === 0, `BUG-46 a party two points behind, helped in secret, wins: friendly government. "${a.text}", then "${a.msg}"`); ok(!b.friend && /did not win/.test(b.msg), `BUG-46 it loses: "${b.msg}"`); ok(!c.friend, 'BUG-46 our agents were caught: the help does not count'); ok(!d.friend && /led before/.test(d.msg), `BUG-46, 19 the party led before: "${d.msg}"`);
});
part('BUG-14 fog', () => {
  const P = fresh('SRB', 7), a = cidx('AZE'), b = cidx('ARM'); G.dip.cb.push({ c: a, t: b, region: -1, until: 999 }); const s = Pol.warWish(a, b), x = Pol.seenPower(a, b); for (const u of brig(b)) u.men /= 2; Causes._a = null; const s2 = Pol.warWish(a, b), x2 = Pol.seenPower(a, b); ok(s === s2 && x === x2 && x === 8 * brig(b).length, `BUG-14 half of the men of Armenia gone, nobody knows: Azerbaijan's wish for war ${r1(s)} and ${r1(s2)}, strength seen ${x}`);
  Pol.spyResolve({ k: 'spy', c: a, t: b, a: 'intel', ch: 1, risk: 0 }, true); ok(Pol.seenPower(a, b) < x * 0.8 && Pol.warWish(a, b) >= s && !(G.intel && G.intel[b]), `BUG-14 its spies find out: strength ${r1(Pol.seenPower(a, b))}, wish ${r1(Pol.warWish(a, b))}; and we learn nothing by it`); G.day += 121; ok(Pol.seenPower(a, b) === x, 'BUG-14 after 120 days it is old news'); const al = cidx('BLR'), r = cidx('RUS'); G.dip.allies.push([al, r]); ok(Pol.seenPower(al, r) === Pol.power(r), 'BUG-14 allies know the real strength');
});
part('BUG-45 prepare', () => {
  const P = fresh('GEO', 7), a = cidx('AZE'), b = cidx('ARM'); opt.cards = 'last'; const wish = Pol.warWish; Pol.warWish = (c, t) => (c === a && t === b ? 50 : wish.call(Pol, c, t)); const f = World2.flash(a, b); if (f) { f.heat = 40; f.mob = false; } const at = (c, t) => { const S = new Set(facing(c, [t])); return brig(c).filter(u => S.has(u.h)).length; };
  const n0 = [at(a, b), brig(a).length, at(b, a)], where = new Map(brig(a).map(u => [u.id, u.h])); seen.notes.length = 0; AI.plan(a, b, 50); const d0 = G.day; let war = 0, seenAt = 0; run(130, () => { if (!seenAt && at(a, b) >= brig(a).length * 0.4) seenAt = G.day - d0; if (findWar(a, b)) { war = G.day - d0; return false; } });
  const told = seen.notes.map(x => x[1]).find(x => /moves brigades to the border/.test(x)); ok(war >= 50 && war <= 120 && seenAt > 0 && seenAt < war, `BUG-45 Azerbaijan plans: brigades at the border ${n0[0]} of ${n0[1]}, most of them there after ${seenAt} days, war after ${war} days with ${at(a, b)} of ${brig(a).length} there; Armenia ${n0[2]} and ${at(b, a)}`); ok(!!told, `BUG-45 a neighbour hears of it: "${told}"`);
  // called off: they go home
  const Q = fresh('ARM', 7); opt.cards = 'last'; const z = cidx('AZE'); let w = 50; Pol.warWish = (c, t) => (c === z && t === Q ? w : wish.call(Pol, c, t)); const g = World2.flash(z, Q); if (g) { g.heat = 30; g.mob = false; g.base = 0; } const home = new Map(brig(z).map(u => [u.id, u.h])); seen.notes.length = 0; AI.plan(z, Q, 60); run(35); const m = Mass.warn(z), ws = Mass.warnings(); ok(m && ws.length && m.n > 3 && !m.sure && m.signs.length >= 3, `BUG-45 the player sees: "${m && m.text}"`); (G.intel = G.intel || {})[z] = G.day + 50; ok(Mass.warn(z).sure, 'BUG-45 with spies there we know that it is a plan for a war against us');
  w = -5; const send = Mass.find(z, Q).n; run(90, () => { if (g) { g.heat = 30; g.mob = false; } }); const back = brig(z).filter(u => home.get(u.id) === u.h).length, old = brig(z).filter(u => home.has(u.id)).length; ok(!G.aiPlan[z] && !findWar(z, Q) && !(G.mass || []).some(x => x.c === z) && back >= old - 2 && seen.notes.some(x => /sends its troops home from our border/.test(x[1])), `BUG-45 the reason is gone: ${send} brigades were sent, after 90 days ${back} of the ${old} of the first day stand where they stood, "${(seen.notes.map(x => x[1]).find(x => /troops home/.test(x)))}"`);
  Pol.warWish = wish; const R = fresh('TUR', 7), by = cidx('BLR'), ua = cidx('UKR'); Pol.setBase(by, ua, -90); G.wars = []; const s = wish.call(Pol, by, ua), W = Causes.wish(by, ua), x = W.find(l => /other side is stronger/.test(l[0])); ok(s < 0 && x && x[1] < -30, `BUG-45 a much stronger army speaks against a plan: Belarus and Ukraine ${r1(s)}, "${x && x[0]}" ${x && r1(x[1])}`);
});
part('BUG-23 inquiry', () => {
  const first = []; let own = 0; for (let g = 0; g < 200; g++) { G || fresh(); if (!g) { fresh(); } const m = G.dip.mystery = { culprit: cidx(DATA.start.sabotage2025.suspects[g % DATA.start.sabotage2025.suspects.length]), prog: {}, revealed: false, framed: [] }; if (m.culprit === G.player) continue; let n = 0, who = -1; const rv = Pol.reveal; Pol.reveal = c => { who = c; }; while (who < 0 && n < 200) { Pol.inquiry(); n++; } Pol.reveal = rv; if (who === m.culprit) own++; first.push(n / 12); }
  first.sort((a, b) => a - b); const q = x => first[Math.floor(first.length * x)]; ok(q(0.5) > 2.5 && q(0.5) < 4.5 && !own, `BUG-23 the first computer country has the truth after ${r1(q(0.5))} years in the middle of ${first.length} runs (rule 3.3), ${r1(q(0.1))} in the fastest tenth, ${r1(q(0.9))} in the slowest; own guilt proven: ${own}`);
  fresh(); seen.notes.length = 0; const m = G.dip.mystery; m.culprit = cidx('FRA'); m.prog = { [cidx('DEU')]: 45, [cidx('FRA')]: 58 }; const r = Math.random; Pol.inquiry.call(Pol); m.prog[cidx('DEU')] = 79; let n = 0; while (!seen.notes.some(x => /close to the truth/.test(x[1])) && n++ < 60) Pol.inquiry(); ok(m.prog[cidx('FRA')] <= 60 && /Germany/.test(Pol.probeText() || ''), `BUG-23 the guilty one stops at 60 (${Math.round(m.prog[cidx('FRA')])}). "${Pol.probeText()}", "${(seen.notes.map(x => x[1]).find(x => /close to the truth/.test(x)))}"`);
});
part('BUG-24 not us', () => {
  let bad = 0, all = new Set(); for (const a3 of ['TUR', 'POL', 'DEU']) { fresh(a3); const P = G.player; for (let i = 0; i < 700; i++) { const c = Pol.drawCulprit(i * 7919 + 13); all.add(c); if (c === P || c == null) bad++; } } ok(!bad && all.size >= 10, `BUG-24 2,100 draws as Türkiye, Poland and Germany: the player ${bad} times, ${all.size} different countries`);
  const P = fresh('GRC'), m = G.dip.mystery, c = m.culprit; Nation.lead(c); ok(m.culprit !== c && m.culprit >= 0, `BUG-24 we take over the guilty country: now it was ${cname(m.culprit)}`);
});
part('BUG-49 aims', () => {
  const find = (P, k) => (Next.all(P).find(o => o.a.k === k) || {}).a; let P = fresh('RUS'), a = find(P, 'conquest'); ok(/47%/.test(a.text), `BUG-49 Russia: "${a.text}"`); Next.take(P, a); ok(Ambition.progress(P) === 0, 'what we hold already does not count');
  P = fresh('DEU'); a = find(P, 'top'); ok(/1\.5 times/.test(a.text), `BUG-49 Germany: "${a.text}"`); Next.take(P, a); for (let i = 0; i < 30; i++) World2.ranking(); ok(!G.amb[P].days, 'the lead of today is not enough'); G.ec[P].gdp *= 1.3; for (let i = 0; i < 25; i++) World2.ranking(); Ambition._m = null; ok(Ambition.progress(P) >= 1, 'BUG-49 Germany with 1.5 times the second for two years: reached');
  P = fresh('TUR'); ok(/25%/.test(find(P, 'conquest').text) && /largest economy/.test(find(P, 'top').text), 'BUG-49 Türkiye: 25% of the land, the largest economy'); ok(!Next.all(cidx('GRC')).some(o => ['conquest', 'top'].includes(o.a.k)), 'computer countries do not get these two');
  P = fresh('FIN'); G.so[P].stab = 55; for (let i = 0; i < 100; i++) { Ambition.daily(); } const n = G.amb[P].days || 0; G.so[P].stab = 61; for (let i = 0; i < 100; i++) Ambition.daily(); G.ec[P] && (Ambition._m = null); ok(n === 0 && G.amb[P].days === 100 && near(Ambition.progress(P), 100 / 1825, 1e-6), `BUG-49 Finland: days count only with stability of 60 or more: ${n} and ${G.amb[P].days}. "${Ambition.text(P)}"`);
});
part('BUG-10 sabotage', () => {
  const P = fresh('TUR'), t = cidx('GRC'); still(); const r = M.region[M.countries[t].cap], out = () => { const k = lossMap(); let s = 0; for (const h of ownHexes(t)) if (M.region[h] === r) s += M.out[h] * G.hm[h] * (k ? k[h] : 1); return s; }, o0 = out(), cut = 1 - Pol.sabotage(t, r); Pol.spyResolve({ k: 'spy', c: P, t, a: 'sabotage', arg: r, ch: 1, risk: 0 }, true); G.day += 10; const o1 = out(); Pol.spyResolve({ k: 'spy', c: P, t, a: 'sabotage', arg: r, ch: 1, risk: 0 }, true); const o2 = out(), n = G.timed.length; for (let i = 0; i < 8; i++) month(() => Timed.monthly()); const o3 = out();
  ok(near(o1 / o0, cut, 0.001) && near(o2 / o0, cut, 0.001) && near(o3 / o0, 1, 0.001) && n === 1, `BUG-10 output in the region: 100%, ${Math.round(100 * o1 / o0)}% on day 10, twice the same ${Math.round(100 * o2 / o0)}%, ${Math.round(100 * o3 / o0)}% after eight months`);
});
part('buttons', () => {
  const P = fresh('TUR'), g = cidx('GRC'), d = cidx('DEU'); for (const k of ['AZE', 'GEO', 'BGR'].map(cidx)) G.dip.improve.push({ a: P, b: k, left: 6 }); const why = [Pol.blocked('improve', g), Pol.blocked('improve', cidx('AZE'))]; Ops.start({ k: 'envoy', c: P, t: d, deal: 'trade', days: 10 }); why.push(Pol.blocked('trade', d)); Pol.sanction(P, g); why.push(Pol.blocked('finvest', g)); Pol.setBase(P, g, -40); why.push(Pol.blocked('aid', g)); declareWar(P, g); why.push(Pol.blocked('trade', g)); ok(why.every(x => x.length > 10) && Pol.blocked('provoke', d) === '' && Pol.blocked('war', d) === '', `reasons for blocked buttons: ${why.map(x => `"${x}"`).join(', ')}`);
});
part('old saves', () => {
  const fs = require('fs'), z = require('zlib'), d = path.join(__dirname, 'saves'); for (const f of fs.readdirSync(d).filter(x => x.endsWith('.json'))) {
    const s = z.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).data.slice(1), 'base64')).toString();
    G = deserialize(s); const rel = Array.from(G.dip.rel); afterLoad(); const P = G.player, moved = rel.filter((v, i) => v !== G.dip.rel[i]).length; let bad = 0; for (let k = 0; k < NC(); k++) if (k !== P && !adds(P, k)) bad++; const gdp = G.ec.map(e => e && e.gdp); const dr = []; { const q = serialize(); Econ.monthly(); G.ec.forEach((e, c) => { if (e && gdp[c] > 1) dr.push(Math.abs(e.gdp / gdp[c] - 1)); }); G = deserialize(q); afterLoad(); } dr.sort((a, b) => b - a);
    ok(!moved && !bad && dr[5] < 0.03 && G.dip.mystery.culprit !== P, `old save ${f}: no relation moves (${moved}), every list adds up (${bad} wrong), output in the next month: the sixth biggest change ${(dr[5] * 100).toFixed(1)}%`); run(40); ok(!badNumbers(G).length && !seen.errors.length, `and 40 days on: no errors ${seen.errors.slice(0, 2)}`);
  }
});
//NEXT
(async () => {
  await boot(dir); aiTick = AI.tick; aiRecruit = AI.recruit;
  for (const [n, f] of parts) { if (only && !n.includes(only)) continue; const t = Date.now(); try { f(); } catch (e) { console.log('CRASH ' + n + ' ' + e.stack.split('\n').slice(0, 4).join(' ')); } if (process.env.TIME) console.log('  ', n, Date.now() - t, 'ms'); }
  console.log('errors', seen.errors.length + seen.cardErrors.length, [...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3));
})();
