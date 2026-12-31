// Version 5.17, nothing for free: friendship, land for money, exports, deficits, campaigns, votes abroad, aid, loans, promises
const { boot, start, seen } = require('./lib.js');
const ok = (n, v, s = '') => console.log(`${v ? 'PASS' : 'FAIL'} ${n}${s !== '' ? ' · ' + s : ''}`);
const run = n => { for (let i = 0; i < n; i++) tickDay(); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' });
  // ---- friendship
  start('TUR', 5); run(1); let c = G.player, t = cidx('DEU'); const r0 = Pol.rel(c, t); for (let i = 0; i < 30; i++) { Side.start(c, t, 1); Side.stop(c, t); }
  ok('helping and stopping on one day brings no love', Pol.rel(c, t) === r0, `${r0} → ${Pol.rel(c, t)}`);
  if (Side.no(c, t, 1)) G.amb[t].done = 0; Side.start(c, t, 1); const g0 = G.day; run(150); ok('help warms month by month', Side.of(c, t) !== 1 || Pol.rel(c, t) > r0, `${r0} → ${Pol.rel(c, t)} after ${G.day - g0} days`);
  { const l = relReasons(c, t); ok('the reasons still add up to the relations', l.reduce((s, x) => s + x[1], 0) === Pol.rel(c, t)); }
  start('GRC', 5); run(1); c = G.player; t = cidx('BGR'); const b0 = Pol.rel(c, t), gift = v => { Deal.sign({ a: c, b: t, A: [{ k: 'money', v }], B: [] }); };
  for (let i = 0; i < 10; i++) gift(G.ec[t].gdp * 0.0005); ok('ten small gifts are no friendship', Pol.rel(c, t) - b0 <= 2, `${Pol.rel(c, t) - b0}`);
  for (let i = 0; i < 12; i++) gift(G.ec[t].gdp * 0.03); const b1 = Pol.rel(c, t) - b0; ok('big gifts count less each time', b1 >= 8 && b1 <= 20, `+${b1}`);
  for (let i = 0; i < 12; i++) Deal.forget(); ok('the warmth of gifts is forgotten in a year', !Object.keys(G.dip.warm).length);
  // ---- land for money
  start('TUR', 5); run(1); c = G.player; t = cidx('ARM'); { const o = Deal.hexes, cap = M.countries[t].cap, all = ownHexes(t).filter(h => h !== cap), price = n => { Deal.hexes = () => all.slice(0, n); try { return Deal.price({ a: c, b: t, A: [], B: [{ k: 'land', d: 0 }] }, c, 0); } finally { Deal.hexes = o; } };
    ok('a hex can be bought', !!price(1)); ok('a third of a country cannot', !price(Math.round(all.length / 3)));
    const st = G.so[t].stab, ag = G.dip.aggr[c] || 0, k = Pol.neighbours(t).find(x => x !== c && isState(x) && !Pol.allied(x, c)), rk = Pol.rel(k, c); Deal.answer(t, c, 0.03); ok('nobody minds a small sale', G.so[t].stab === st && (G.dip.aggr[c] || 0) === ag);
    Deal.answer(t, c, 0.2); ok('a big sale: the people and the neighbours answer', G.so[t].stab < st && G.dip.aggr[c] > ag && Pol.rel(k, c) < rk, `stability ${st.toFixed(0)} → ${G.so[t].stab.toFixed(0)}, ${cname(k)} ${rk} → ${Pol.rel(k, c)}`); }
  // ---- exports, jobs, debt
  start('PRT', 41); run(3); c = G.player; { const e = Econ2.ensure(c), a = Soc.monthly && Econ.whatIf(c, { lines: { mil: 0.14, cons: 0.36, exp: 0.5 } }); const x = Econ2.goodsMood(Econ2.goods({ ...e, lines: { mil: 0.14, cons: 0.36, exp: 0.5 } }).consX, G.so[c].grp); ok('goods for export are missing at home', x[0] < -0.3 && x[1] < 0, x.map(v => v.toFixed(2)).join(' '));
    const now = Econ2.growthAdj(c, e), at = Econ2.growthAdj(c, { ...e, lines: { mil: 0.14, cons: 0.36, exp: 0.5 } }), later = Econ2.growthAdj(c, { ...e, lines: { mil: 0.14, cons: 0.36, exp: 0.5 }, expU: 0.5 }); ok('export growth is mostly for a time', at > now && later - now < (at - now) * 0.45, `+${(at - now).toFixed(2)}, later +${(later - now).toFixed(2)}`); }
  { const u = a => Econ2.usualJobs(cidx(a)); ok('each country has its own unemployment', u('ESP') === 10 && u('CZE') === 3.1 && u('ARM') === 14); }
  { const e = G.ec[c], w0 = Econ.worry(c), more = Econ.worry(c, { ...e, debt: e.debt + e.gdp * 0.2 }), s = (x, q) => Soc.stabParts(c, 0, q).find(y => y[0] === x)[1]; ok('people see a growing debt', w0 === 0 && more > 10 && s('Growing debt', { ...e, debt: e.debt + e.gdp * 0.2 }) < -1 && Soc.groupTarget(c, { ...e, debt: e.debt + e.gdp * 0.2 })[1] < Soc.groupTarget(c)[1], `worry ${more.toFixed(0)}`); }
  // ---- cancelled training gives everything back, a bankrupt state prints
  { const e = G.ec[c]; e.bankrupt = 0; e.store = 0.01; const d = e.debt, v = Force.buy(c, 0.05); ok('donated weapons first', Math.abs(e.debt - d - 0.04) < 1e-9 && e.store === 0 && Math.abs(v - 0.04) < 1e-9); const i = e.infl; e.bankrupt = 5; Force.buy(c, e.gdp * 0.001); ok('a bankrupt state prints the money', e.infl > i); e.bankrupt = 0; }
  // ---- campaigns
  start('HRV', 41); run(3); c = G.player; { const p = G.pol[c], x = p.parties[1], y1 = Parties.plan(c, x.n, 1, 6), all = Parties.plan(c, x.n, 1, 36); ok('six months of campaign bring votes', y1 > 1.5 && y1 < 5.5, `+${y1.toFixed(1)}`); ok('but not without end', all < 16 && all > y1, `+${all.toFixed(1)} in three years`); const s = x.s, w = Parties.win(p, x, 1); ok('the card and the month use the same rule', Math.abs(x.s - s - w) < 1e-9 && x.tired === 1); }
  // ---- a vote that our money won
  start('CHE', 5); run(1); c = G.player; t = cidx('SVN'); G.dip.inv = G.dip.inv || {}; ok('strangers are only grateful', !Sway.thank(c, t, 'X') && !Sway.friend(c, t)); Pol.addInfluence(c, t, 40); Pol.addRel(c, t, 60); ok('where we have influence, it is a friend', Sway.thank(c, t, 'X') && Sway.friend(c, t));
  if (!Pol.allied(c, t)) G.dip.allies.push([c, t]); Pol.addRel(c, t, 40 - Pol.rel(c, t)); Sway.part(c, t); ok('an alliance goes with the friend who wanted it', !Pol.allied(c, t));
  // ---- aid holds influence
  t = cidx('ALB'); Pol.addRel(c, t, 60, 60); G.dip.aid.push({ f: c, t, amt: Econ.aid(c, t, 2) }); { const i0 = Pol.influence(c, t), top = Sway.aidLevel(t, Econ.aid(c, t, 2)); run(365); const i1 = Pol.influence(c, t); ok('aid brings influence and holds it', i1 > i0 + 5 && i1 <= top + 8, `${i0.toFixed(0)} → ${i1.toFixed(0)}, up to ${top.toFixed(0)}`); }
  // ---- loans
  { G.dip.loans = [{ c, t, v: G.ec[c].gdp * 0.09, pl: { h: -1 } }]; ok('a lender counts all it has lent', Loan.most(c, cidx('ITA')) <= G.ec[c].gdp * 0.0101); G.dip.loans = []; }
  // ---- promises
  { const e = G.ec[c]; G.word = []; const w = e.wel; Tell.bud(c, 'wel', 1); ok('a card makes a promise', G.word.length === 1); const g = G.so[c].grp[2]; Word.monthly(); ok('a kept one costs nothing', G.so[c].grp[2] === g && G.word.length === 1); e.wel = w; Word.monthly(); ok('a broken one does', G.so[c].grp[2] < g - 10 && !G.word.length); }
  { const e = G.ec[c]; e.used = { tax: e.tax, wel: e.wel, mil: e.mil }; const x = e.tax; e.tax += 1; const d = GOALS.taxcut.setup(c); ok('a goal starts from what is usual', !d || Math.abs(d.from - x) < 1e-9); e.tax = x; }
  // ---- gifts of the cabinet end
  { const n = G.ec[c].prod; FAMACT.works.fn(c, 1); FAMACT.deal.fn(c, 1); ok('public works and business deals are over after a year', G.ec[c].prod === n && Timed.country(c) > 1.01); run(400); ok('output is back', Timed.find('worksup', c) == null || !Timed.live(Timed.find('worksup', c))); }
  console.log('errors', seen.errors.length ? JSON.stringify(seen.errors.slice(0, 3)) : 0, seen.cardErrors.length ? seen.cardErrors.slice(0, 3) : '');
})();
