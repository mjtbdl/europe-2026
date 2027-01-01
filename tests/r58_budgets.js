// version 5.8: real budgets, interest, energy, tolls and building prices
//   node tests/r58_budgets.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' }); const day = n => { for (let i = 0; i < n; i++) tickDay(); }, id = a => cidx(a), near = (a, b, d) => Math.abs(a - b) <= d, E = c => G.ec[c], all = () => Array.from({ length: NC() }, (_, c) => c).filter(isState);
  start('CHE', 7); day(35);

  /* budgets of the first month */
  for (const [a, b] of [['DEU', -4.3], ['FRA', -5.4], ['POL', -7.2], ['HUN', -7.3], ['NOR', 10.2], ['GRC', 0.6]]) { const e = E(id(a)), v = 100 * e.last.balance / e.gdp; ok(near(v, b, 0.8), `${a}: budget ${v.toFixed(1)}% of output (real ${b}%)`); }

  /* interest */
  const it = id('ITA'), e = E(it); ok(near(100 * e.last.interest / e.gdp, 3.8, 0.3), `Italy pays ${(100 * e.last.interest / e.gdp).toFixed(1)}% of its output for its debts`); ok(near(Econ.rate(it), 4.5, 0.8), `and ${Econ.rate(it).toFixed(1)}% for a new loan: no surcharge for the debt it always had`);
  { const i0 = Econ.interest(it), r = Econ.rate(it), i1 = Econ.interest(it, { ...e, debt: e.debt + 100 }, r); ok(near(i1 - i0, r, 1e-6), 'new debt costs what the banks ask today'); ok(Econ.rate(it, { ...e, debt: e.debt * 1.3 }) > r + 1, 'more debt than on the first day makes it dearer'); ok(Loan.market(it) > Econ.interest(it) / e.debt * 100, 'nobody can borrow at the old rate and lend it on'); }
  { const d = e.debt0; day(365); ok(e.debt0 < d * 0.9 && e.debt0 > d * 0.85, 'the old loans run out slowly'); }

  /* energy */
  { const q = Trade.now(), en = a => { const c = id(a); return GK.filter(g => GOODS[g].group === 'energy').reduce((s, g) => s + q.val[g][c], 0) * (E(c).cal || 1) + (G.dip.rep || []).reduce((s, r) => s + (r.deal ? (r.t === c ? 1 : r.f === c ? -1 : 0) * Deal.goodsPay(r, 1) : 0), 0); }, n = en('NOR'), r = en('RUS'), d = en('DEU'); ok(n > 60 && n < 140, `Norway sells energy for $${n.toFixed(0)} bn (real 97)`); ok(r > 80 && r < 190, `Russia for $${r.toFixed(0)} bn`); ok(d < -50 && d > -130, `Germany buys for $${(-d).toFixed(0)} bn`); }

  /* tolls and closed straits */
  { start('TUR', 7); day(35); const t = id('TUR'); G.dip.close = G.dip.close || []; for (const s of Strait.of(t)) for (const c of all()) if (c !== t) G.dip.close.push([t, s, c, 1, G.day]); day(31); const L = Econ.budget(t); ok(L.tolls > 0.5 && L.tolls < 30, `tolls at our straits bring $${L.tolls.toFixed(1)} bn a year to the budget`);
    G.dip.close = G.dip.close.map(x => [x[0], x[1], x[2], 2, x[4]]); day(2); const w = Ways.way(id('UKR'), id('ESP')); ok(w && !w.via.some((x, i) => x === t && w.via[i - 1] >= NC() && w.via[i + 1] >= NC()), 'a closed strait: no goods from sea to sea over our land'); ok(all().filter(c => c !== t).every(c => Ways.way(-1, c)), 'nobody loses every way'); }

  /* prices of buildings */
  { const a = id('ALB'), g = id('DEU'), p = (c, k) => Econ.projectCost(c, k); ok(p(a, 'fort') === p(g, 'fort') && p(a, 'port') === 0.5, 'forts and ports cost the same everywhere'); const x = p(g, 'fac') / p(a, 'fac'), y = E(g).gdp / E(a).gdp; ok(near(x, Math.sqrt(y), 0.5), `a German factory costs ${x.toFixed(0)} times an Albanian one, not ${y.toFixed(0)} times`); ok(near(Works.size(g), p(g, 'fac') * TRADEV.factory.gives, 1e-9), 'and makes as many times more'); }

  /* an older save */
  { for (const x of G.ec) if (x) { x.debt0 = x.paid = x.share0 = x.def0 = undefined; } G.rv = G.rv.filter(x => x !== 'budgets'); const y = E(G.player).gdp; setG(deserialize(serialize())); afterLoad(); const f = E(G.player); ok(f.debt0 > 0 && f.paid > 0 && near(Econ.nextGdp(G.player), y, y * 0.02), 'an older save goes on without a jump'); }
  day(200); ok(!badNumbers(getG()).length, 'no broken numbers ' + badNumbers(getG()).slice(0, 3)); ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
