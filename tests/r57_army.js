// version 5.7: the army costs what armies cost. Weapons have one price, wages follow the country, and nothing about an army is free
//   node tests/r57_army.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' }); const day = n => { for (let i = 0; i < n; i++) tickDay(); }, id = a => cidx(a), near = (a, b, d) => Math.abs(a - b) <= d, own = c => G.units.filter(u => u.c === c);
  start('DEU', 7); day(35); let P = G.player; const E = c => G.ec[c], dk = id('DNK'), gr = id('GRC'), ru = id('RUS'), uk = id('UKR'), al = id('ALB');

  /* prices and wages */
  ok(trainCost(P, 'armour') === 4 && trainCost(dk, 'armour') === 4 && trainCost(gr, 'armour') === 4, 'a tank brigade costs the same in Germany, Denmark and Greece'); ok(trainCost(ru, 'armour') === 2, 'half in Russia, which makes its own');
  ok(near(Force.year(P, 'infantry').all, 1.37, 0.12) && near(Force.year(gr, 'infantry').all, 0.56, 0.06), `an infantry brigade: Germany $${Force.year(P, 'infantry').all.toFixed(2)} bn a year, Greece ${Force.year(gr, 'infantry').all.toFixed(2)}`);
  { const w = Force.wage(P); ok(near(Force.wage(P, E(P), true), 2 * w, 1), 'wages double in a war'); const l = G.so[P].law; G.so[P].law = 2; ok(near(Force.wage(P), 0.65 * w, 1), 'conscripts get less'); G.so[P].law = l; const g = E(P).gdp; ok(Force.wage(P, { ...E(P), gdp: g / 2 }) < w, 'a poorer country pays less'); }
  { const L = Econ.budget(P); ok(near(100 * (L.wages + L.milSpend) / E(P).gdp, 2.4, 0.15), `wages and gear together are the military budget of the first day (${(100 * (L.wages + L.milSpend) / E(P).gdp).toFixed(2)}%)`); const b0 = L.balance, us = own(P).slice(0, 5), s = Army.homeSum(us); Army.goHome(us); const b1 = Econ.budget(P).balance; ok(near(b1 - b0, s.wages, 0.3) && s.wages > 3, `sending five brigades home really saves $${s.wages.toFixed(1)} bn a year`); }
  { const L = Econ.budget(P, { ...E(P), mil: 0 }); ok(Econ.equipTarget(L) < 0.01 && L.wages > 1, 'no money for gear: wages are paid, the gear is gone'); ok(Econ.equipTarget(Econ.budget(P)) === EQUIP, 'our budget pays for good gear'); }

  /* losses */
  { const u = own(P)[0]; u.men = fullMen(u) / 2; const d = E(P).debt, r = E(P).refill || 0; day(1); const got = u.men - fullMen(u) / 2, v = trainCost(P, u.t) * 0.5 * got / fullMen(u); ok(got > 0 && near(E(P).refill - r, v, 1e-6) && E(P).debt > d, `${Math.round(got)} new men need gear for $${(v * 1000).toFixed(1)} m`); u.men = fullMen(u); }

  /* reserves, mercenaries: no money comes back */
  { const n = Soc.reserves(P), pr = Soc.callPrice(P), d = E(P).debt; ok(Soc.mobilise(P) === null && near(E(P).debt - d, pr, 1e-6) && near(pr, n * 0.32, 1e-6), `calling up ${n} brigades costs $${pr.toFixed(1)} bn`); day(DEEDV.callUp.days + 1); const old = own(P).filter(u => u.old); ok(old.length > 0, `${old.length} of them came`); ok(Army.homeSum(old).money === 0, 'sending them home brings no money');
    const s = serialize(); setG(deserialize(s)); afterLoad(); ok(own(P).filter(u => u.old).length === old.length, 'a save remembers them'); }
  { const u = addUnit(P, 'infantry', M.countries[P].cap); u.merc = 1; ok(Army.homeSum([u]).money === 0 && near(Army.homeSum([u]).upkeep, FORCEV.mercs.year, 1e-9), 'mercenaries cost the same for everybody, and nobody can sell them'); ok(Mercs.pay(P) === 1, 'they are paid until we are bankrupt'); G.units = G.units.filter(x => x !== u); rebuildIndex(); }
  { const h = own(P)[0].h, a = Sea.fare({ c: P, t: 'infantry', h }, 1000), b = Sea.fare({ c: al, t: 'armour', h }, 1000); ok(near(a, b, 0.01) && a < 0.1, 'ships have one price'); }

  /* weapons from friends */
  { const e = E(uk); Econ.monthly(); ok(e.armsIn > 5 && near(e.armsIn, e.aidIn, 0.01), `half of the aid for Ukraine is weapons: $${e.armsIn.toFixed(1)} bn a year`); const L = Econ.budget(uk); ok(near(L.aid, e.aidIn, 1e-9), 'and only the other half is money'); e.store = 3; const d = e.debt; Force.buy(uk, 2); ok(near(e.store, 1, 1e-9) && e.debt === d, 'weapons in store are used first'); Force.buy(uk, 2); ok(e.store === 0 && near(e.debt - d, 1, 1e-9), 'then money'); }
  { const sos = id('SOS'); ok(Force.patron(sos) === ru && Force.need(sos).gear === 0, 'Russia keeps the gear of South Ossetia'); }

  /* the computer buys what it can keep */
  { const c = id('POL'), e = E(c); let n = 0; for (let i = 0; i < 400; i++) { G.cs[c].mp = 1e6; const q = G.cs[c].queue.length; AI.recruit(c, 'war'); if (G.cs[c].queue.length > q) { const x = G.cs[c].queue.pop(); addUnit(c, x.t, M.countries[c].cap); n++; } } const need = Force.need(c).all, all = e.gdp * Force.share(c, e) / 100; ok(n > 3 && need <= 0.75 * all + 1e-6, `Poland stops after ${n} more brigades: they need ${Math.round(100 * need / all)}% of its budget`); }

  /* a save of 5.6: made as it would have been there */
  { const w = 100 * Force.need(P).wages / E(P).gdp; for (const e of G.ec) if (e) { delete e.pay0; e.upk = 1; e.mil += 1; e.mil0 += 1; } G.rv = G.rv.filter(x => x !== 'wages'); const m = E(P).mil; setG(deserialize(serialize())); afterLoad(); const e = E(P); ok(e.pay0 != null && e.upk === undefined && near(e.mil, m - w, 0.02), `an older save: ${m.toFixed(1)}% become ${e.mil.toFixed(1)}% for gear and the rest wages`); }
  day(400); ok(!badNumbers(getG()).length, 'no broken numbers ' + badNumbers(getG()).slice(0, 3)); ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
