// version 5.0: goods, prices, who buys from whom, tariffs, embargoes, contracts, energy as a weapon, factories, straits, ships, and coalitions that decide by reasons
//   node tests/r50_trade.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); }; const HOLE = /undefined|NaN|\[object|null/;
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' }); const day = n => { for (let i = 0; i < n; i++) tickDay(); }, id = a => cidx(a), sum = Causes.sum, like = (a, b, v) => Pol.addRel(a, b, v - Pol.rel(a, b), 0, 'test'); let P;
  const till = (f, n = 90) => { for (let i = 0; i < n && !f(); i++) tickDay(); return f(); }, first = () => { do tickDay(); while (dateStr(G.day).slice(0, 2).trim() !== '1'); };

  /* goods and factories */
  start('TUR', 7); day(4); P = G.player; const de = id('DEU'), no = id('NOR'), ru = id('RUS'), az = id('AZE'), ge = id('GEO'), ro = id('ROU'), by = id('BLR'), gr = id('GRC'), ua = id('UKR'), bg = id('BGR'), fi = id('FIN');
  { const q = Trade.now(); ok(GK.length === 12 && G.fac.length > 150 && G.fac.every(f => Works.town(f[0])), `ECO-14 ${GK.length} goods, ${G.fac.length} factories, all in towns`); ok(Works.of(ua).some(f => f[1] === 'steel'), 'ECO-14 Ukraine makes steel');
    let worst = 0; for (const g of GK) for (let c = 0; c < q.n; c++) if (G.ec[c]) { const got = q.S[g][c] + Trade.buys(c, g).reduce((s, x) => s + (x[2] ? 0 : x[1]), 0) - Trade.sells(c, g).reduce((s, x) => s + (x[2] ? 0 : x[1]), 0) + q.short[g][c] + 0 * q.lost[g][c]; worst = Math.max(worst, Math.abs(got - q.N[g][c] - q.lost[g][c]) / Math.max(1, q.N[g][c])); } ok(worst < 0.02, `ECO-10 made + bought - sold = needed, for every good and country (off by ${(100 * worst).toFixed(2)}%)`);
    const h = Works.of(ua).find(f => f[1] === 'steel')[0], a = q.out.steel[ua]; G.ctrl[h] = P; Trade._in = null; ok(Trade.now().out.steel[ua] < a && Trade.now().out.steel[P] > q.out.steel[P], 'ECO-19 who takes the town has the factory'); G.ctrl[h] = ua; Trade._in = null; }

  /* prices */
  { const q = Trade.now(), a = Trade.aim('gas', q), keep = [...M.playable].filter(h => G.ctrl[h] === no); const S = Trade.input(); S.S.gas[no] *= 0.1; S.S.oil[no] *= 0.1; S.id += 0.5; Trade._c = null; ok(Trade.aim('gas') > a + 0.05 && Trade.aim('oil') > 1, `ECO-10 without Norway's gas and oil energy is dearer for all (${a.toFixed(2)} to ${Trade.aim('gas').toFixed(2)})`); Trade._in = null; Trade._c = null; ok(keep.length > 0 && Math.abs(Trade.aim('gas') - a) < 1e-6, 'and as before when it flows again'); }

  /* tariffs and embargoes */
  { const q = Trade.now(), b = Trade.sold(de, P), x = Tariff.loss(P, de, 0.5); ok(b > 0 && Trade.sold(de, P, Trade.whatIf(d => { d.tar[P * 256 + de] = 0.5; })) < b * 0.6, 'ECO-11 a tariff of 50% stops most of the goods'); ok(x.gets > 0 && x.b > 0, `ECO-11 the state earns ${x.gets.toFixed(2)}, they lose ${x.b.toFixed(3)}%`); ok(Trade.now() === q, 'UI-11 a look changes nothing');
    const r = Pol.rel(P, de); Tariff.set(P, de, 0.25); ok(Tariff.of(P, de) === 0.25 && Pol.rel(P, de) < r && sum(Tariff.why(de, P)) > sum(Tariff.why(de, gr)), 'ECO-11 they do not like it, and have a reason to answer'); G.dip.trade.push([P, de]); ok(Tariff.of(P, de) === 0 && Tariff.of(de, P) === 0, 'ECO-11 a trade deal ends tariffs'); G.dip.trade.pop(); Tariff.set(P, de, 0.05);
    G.dip.blocs.push({ id: 901, name: 'Test', kind: 'union', members: [P, bg], lv: 2, made: G.day, since: G.day }); Tariff.put(bg, de, 0.25); ok(Tariff.of(P, de) === 0.25 && Tariff.of(P, bg) === 0, 'DIP-13 a customs union has one border'); G.dip.blocs.pop(); Tariff.put(bg, de, 0.05);
    Tariff.stop(P, gr, 'all'); ok(Trade.between(P, gr) === 0 && !Ways.pass(P, gr), 'ECO-11 an embargo stops all goods, also those that only pass through'); Tariff.lift(P, gr, 'all'); ok(Trade.between(P, gr) > 0, 'ECO-11 and it can be lifted'); }

  /* the ways */
  { ok(/Bosporus|Black Sea/.test(Ways.text(ro, P) + Ways.text(ua, no)) && !HOLE.test(Ways.text(az, de)), 'ECO-12 ' + Ways.text(ua, no)); const a = Ways.way(ua, no); ok(a.st.includes('turk') || a.via.length > 0, 'ECO-12 every way is known'); Strait.set(P, 'turk', ua, 2, { deal: 1 }); const b = Ways.way(ua, no); ok(b && !b.st.includes('turk'), 'ECO-12 closed straits: goods go around'); Strait.set(P, 'turk', ua, 0, { deal: 1 }); const w = [Trade.between(ru, ua), Trade.between(P, ru)]; ok(w[0] === 0 && w[1] > 0, 'ECO-12 no trade between enemies'); }

  /* energy as a weapon */
  { const x = Tariff.stopLoss(no, de, 'energy'); ok(x.b > 0.4 && x.a > 0.4 && x.b < 6, `ECO-13 Norway closes the tap: Germany loses ${x.b.toFixed(2)}%, Norway ${x.a.toFixed(2)}%`); const s = Tariff.stopLoss(ru, by, 'energy'); ok(s.b > s.a * 5, `ECO-13 who depends loses more: Belarus ${s.b.toFixed(2)}%, Russia ${s.a.toFixed(2)}%`);
    const pain = () => Trade.now().pain[de]; Tariff.stop(no, de, 'energy'); const p0 = pain(); for (let i = 0; i < 8; i++) Trade.habits(); ok(p0 > 0 && pain() < p0 * 0.6, 'ECO-13 after months they have found other sellers'); ok(Trade.energy(de, no) === 0 && Causes.sum(Weapon.why(ru, gr)) != null, 'ECO-13 no more gas flows'); Tariff.lift(no, de, 'energy');
    ok(Trade.lean(by, ru) > 4 && Sway.month(ru, by).some(l => /energy/.test(l[0])), 'DIP-14 who needs our energy listens to us'); }
  { const l = Squeeze.levers(P, ro); ok(l.some(v => v.k === 'strait'), 'DIP-21 Romania needs our strait'); const a = Squeeze.why(P, ro, { k: 'strait', s: 'turk' }, 'trade'); ok(a.length > 3 && !HOLE.test(JSON.stringify(a)), `DIP-21 a threat has its reasons (${Math.round(sum(a))})`); Squeeze.start(P, ro, { k: 'strait', s: 'turk' }, 'trade'); ok(till(() => !Ops.find(o => o.k === 'squeeze')), 'ECO-13 they answer'); ok(G.res.done.some(x => /give(s)? in|not give in/.test(x.t)), 'UI-11 with a report'); }

  /* contracts */
  start('TUR', 8); day(4); P = G.player; { const s = Deal.spare(az, 'gas'); ok(s > 5, `ECO-15 Azerbaijan has ${s} units of gas to spare`); const e0 = Trade.energy(P, az), need = -G.ec[P].eBal, it = { k: 'gas', g: 'gas', v: Math.min(20, s), y: 5 }, D = { a: P, b: az, A: [{ k: 'money', v: 3, y: 5 }], B: [it] }; ok(!Deal.stop(D) && !HOLE.test(Deal.words(D)), 'ECO-15 ' + Deal.words(D)); Deal.sign(D); ok(Trade.energy(P, az) >= e0 && Trade.buys(P, 'gas').some(x => x[2]), 'ECO-15 the contract is delivered'); first(); tickDay(); ok(-G.ec[P].eBal < need, `ECO-15 and our shortfall is smaller (${need.toFixed(1)} to ${(-G.ec[P].eBal).toFixed(1)} units)`);
    const T = { k: 'gas', g: 'steel', v: Deal.spare(ua, 'steel') / 2, y: 3 }; ok(T.v > 0 && !Deal.no(T, ua, P), 'ECO-15 steel can be sold, too: ' + Deal.text(T, ua, P)); const L = []; Deal.worth(L, { ...it, v: 200 }, P, ru, false); ok(L.some(x => /depend/.test(x[0]) && x[1] < 0), 'ECO-15 to depend on one seller is a risk');
    const t0 = Trust.of(az); Tariff.stop(az, P, 'energy'); ok(Trust.of(az) < t0 && !Trade.buys(P, 'gas').some(x => x[2]), 'ECO-15 who stops the gas breaks the contract and is trusted less'); }

  /* straits */
  start('TUR', 9); day(4); P = G.player; ok(Strait.keys().every(s => Strait.holders(s).length > 0 && Strait.hexes(s).size > 0), 'WAR-31 every strait has a holder and a place on the map: ' + Strait.keys().map(s => Strait.short(s) + ' ' + Strait.holders(s).map(cname).join('+')).join(', '));
  { const port = c => [...M.playable].filter(h => (M.flags[h] & 2) && G.ctrl[h] === c), blk = port(ro)[0], med = port(gr).find(h => hexDist(h, M.countries[gr].cap) * STEP < 60) ?? port(gr)[0]; const r0 = Sea.route(blk, med, ro); Strait.set(P, 'turk', ro, 1); const r1 = Sea.route(blk, med, ro); ok(!!r0 && !r1, 'WAR-31 our closed strait stops their brigades, a toll lets only goods pass'); Strait.set(P, 'turk', ro, 0); Sea._r.clear(); ok(!!Sea.route(blk, med, ro), 'WAR-31 open again');
    const a = Strait.hurt(P, 'turk', ua); ok(a > 0.2, `DIP-21 closing it costs Ukraine ${a.toFixed(2)}%`); const v = { k: 'strait', s: 'turk', y: 5 }; ok(!Deal.no(v, P, ro) && !HOLE.test(Deal.text(v, P, ro)), 'DIP-21 ' + Deal.text(v, P, ro)); Deal.sign({ a: P, b: ro, A: [v], B: [{ k: 'money', v: 1, y: 0 }] }); const t = Trust.of(P); Strait.set(P, 'turk', ro, 2); ok(Trust.of(P) < t, 'DIP-21 closing it after a promise breaks our word');
    const x = { k: 'shut', s: 'turk', x: bg, y: 1 }; Deal.sign({ a: P, b: ge, A: [x], B: [{ k: 'money', v: 1, y: 0 }] }); ok(Strait.state('turk', bg) === 2, 'DIP-21 we close it to a third country in a deal'); ok(!!Deal.no({ k: 'strait', s: 'danish', y: 1 }, P, ro), 'DIP-21 nobody sells a strait of others');
    const h = Strait.at('turk')[0]; G.ctrl[h] = bg; ok(Strait.holders('turk').includes(bg), 'WAR-31 who takes the town beside it has a say'); G.ctrl[h] = P; const sw = id('SWE'), dk = id('DNK'); ok(Strait.of(dk).includes('danish') && Strait.of(sw).includes('danish'), 'WAR-31 two countries hold the Danish straits'); Strait.set(dk, 'danish', fi, 2); ok(Strait.state('danish', fi) === 2 && Strait.state('danish', sw) === 0, 'WAR-31 each of them can close it, and passes itself'); }

  /* ships */
  { const c = Ships.cap(P); ok(c >= 5 && Ships.cap(de) > c && Ships.cap(ge) < c, `WAR-30 a bigger economy has more ships: Germany ${Ships.cap(de)}, we ${c}, Georgia ${Ships.cap(ge)}`); const g = G.ec[P].gdp; G.ec[P].gdp *= 2; ok(Ships.cap(P) > c, 'WAR-30 it grows with the economy'); G.ec[P].gdp = g; }

  /* a factory of our own */
  { const h = Works.towns(P).find(x => Econ.canProject(P, 'fac', x).ok), n = Works.at(h).length, w = Econ.whatIf(P, { proj: 'fac', h, g: 'elec' }); ok(h >= 0 && w.rows[0].to > w.rows[0].from, 'ECO-19 the forecast: ' + (w.rows[0].to - w.rows[0].from).toFixed(2) + ' bn a year'); Ops.start({ k: 'proj', c: P, p: 'fac', h, g: 'elec', days: 20 }); ok(till(() => Works.at(h).some(f => f[1] === 'elec')) && Works.at(h).length >= n, 'ECO-19 it stands in the town that we chose'); }

  /* coalitions (BUG-87) */
  { const lt = id('LTU'), pl = id('POL'); G.dip.aggr[ru] = 80; like(lt, ru, -80); like(pl, ru, -80); const L = World2.strikeWhy(lt, ru, 1.2, 3), W = World2.strikeWhy(lt, ru, 0.6, 3); ok(sum(L) > sum(W) && L.length > 5 && !HOLE.test(JSON.stringify(L)), `BUG-87 every member has its own reasons (${Math.round(sum(L))} when stronger, ${Math.round(sum(W))} when weaker)`); G.cs[lt].exh = 80; ok(sum(World2.strikeWhy(lt, ru, 1.2, 3)) < sum(L) - 20, 'BUG-87 a tired people stays at home'); G.cs[lt].exh = 0;
    const B = { id: 902, name: 'Coalition', kind: 'defence', members: [lt, pl, fi], vs: ru }; const l = World2.strikers(B, ru); ok(l.every(k => k !== P) && Array.isArray(l), `BUG-87 who would strike now: ${l.map(cname).join(', ') || 'nobody'}`); }

  /* through a save, and two years of play */
  { const p = JSON.stringify(G.world.p), s = serialize(); setG(deserialize(s)); afterLoad(); ok(JSON.stringify(G.world.p) === p && G.fac.length > 150 && G.dip.close.length > 0, 'the market goes on after a save'); day(730); ok(!badNumbers(getG()).length, 'no broken numbers ' + badNumbers(getG()).slice(0, 3)); ok(GK.every(g => Trade.price(g) > 0.4 && Trade.price(g) < 5), 'prices after two years: ' + GK.map(g => `${g} ${Trade.price(g).toFixed(2)}`).join(', ')); }
  ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
