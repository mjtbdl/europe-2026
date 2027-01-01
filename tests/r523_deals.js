// The rules of version 5.23, "deals that add up": goods have a market price, both sides can agree on it, money reaches budget and output as the sheet says. node tests/r523_deals.js FOLDER
const L = require('./lib.js'), { opt, seen, start } = L, dir = process.argv[2] || process.env.GAME_DIR || '.';
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), n2 = v => Math.round(v * 100) / 100, near = (a, b, e) => Math.abs(a - b) <= e, days = n => { for (let i = 0; i < n; i++) tickDay(); };
(async () => {
  await L.boot(dir); opt.cards = 'none'; start('RUS', 7); days(1); const P = G.player, s = cidx('SRB'), gas = (v, y = 5) => ({ k: 'gas', v, y }), pay = (v, y = 5) => ({ k: 'money', v, y }), D = (A, B) => ({ a: P, b: s, A, B });
  const need = Deal.needs(s), u = Deal.unit(s), mk = u * need; ok(/buy only/.test(Deal.ask(s, D([gas(50)], [])).no), `nobody buys more than it needs: Serbia ${need} units, "${Deal.ask(s, D([gas(50)], [])).no}"`);
  ok(Deal.ask(s, D([gas(need)], [pay(mk)])).ok && Deal.ask(P, D([gas(need)], [pay(mk)])).ok, `at the market price of ${money(mk)} a year both would sign`);
  ok(!Deal.ask(P, D([gas(need)], [pay(mk * 0.5)])).ok && !Deal.ask(s, D([gas(need)], [pay(mk * 1.4)])).ok && !Deal.ask(P, D([gas(need)], [])).ok, 'the seller refuses half of it or nothing, the buyer refuses 40% more');
  ok(!Deal.stop(D([gas(need)], [pay(mk * 1.4)])), 'the full worth can always be asked as a yearly payment'); const top = Deal.top(D([gas(need)], []), s, 5); ok(top && top.v > mk && Deal.ask(s, top.D).ok && !Deal.ask(s, D([gas(need)], [pay(top.v * 1.05)])).ok, `the most they pay: ${money(top.v)} a year`);
  const de = cidx('DEU'); Pol.setBase(de, s, 90); ok(!Deal.ask(de, { a: s, b: de, A: [], B: [pay(3, 0)] }).ok, 'a rich friend gives no billions for nothing');
  // what the sheet says is what the economy does, on the same day and in the month after
  for (const [name, d] of [['above the market', D([gas(need)], [pay(mk * 1.3)])], ['one payment', D([gas(need)], [pay(mk * 4, 0)])], ['only money', D([], [pay(1)])]]) {
    const keep = serialize(), f = Deal.forecast(d), g = [P, s].map(c => Econ.nextGdp(c)), b = [P, s].map(c => Res.budget(c).balance), debt = [P, s].map(c => G.ec[c].debt); Deal.sign(d);
    const dg = [P, s].map((c, i) => Econ.nextGdp(c) - g[i]), db = [P, s].map((c, i) => Res.budget(c).balance - b[i]), dd = [P, s].map((c, i) => debt[i] - G.ec[c].debt), F = [f.a, f.b];
    ok(F.every((x, i) => near(x.gdp, dg[i], 0.1 + Math.abs(x.gdp) * 0.3)), `${name}: output ${F.map(x => n2(x.gdp))} a year as forecast, really ${dg.map(n2)}`); ok(F.every((x, i) => near(x.state, db[i], 0.02)), `${name}: budget ${F.map(x => n2(x.state))} as forecast, really ${db.map(n2)}`); ok(F.every((x, i) => near(x.once, dd[i], 1e-6)), `${name}: money at once ${F.map(x => n2(x.once))}`);
    ok((F[0].once || near(F[0].state + F[1].state, 0, 1e-6)) && near(F[0].once + F[1].once, 0, 1e-6), `${name}: what one pays, the other gets`); setG(deserialize(keep)); afterLoad();
  }
  Deal.sign(D([gas(need)], [pay(mk * 1.3)])); days(32); ok(Peace.reps(P).in > 0 && near(G.ec[P].last.abroad, Peace.reps(P).in + Stake.income(P), 0.3), `a month later the budget counts it: ${money(G.ec[P].last.abroad)} a year`); ok(G.ec[s].last.repOut > 0, 'and the budget of Serbia pays it'); ok(Deal.list().some(x => x.a === P && x.b === s), 'the deal still runs');
  ok(!/undefined|NaN/.test(Deal.balance(D([gas(3)], [pay(1)])) + Deal.words(D([gas(3)], [pay(1, 0)]))), Deal.words(D([gas(3)], [pay(1, 0)])) + ' ' + Deal.balance(D([gas(3)], [pay(1)])));
  console.log('errors', seen.errors.length, seen.errors.slice(0, 3).join(' | '));
})();
