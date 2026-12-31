// version 5.10.1: a state born on the day the economy is counted gets real numbers, and does not break the others
//   node tests/r5101_born.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' });
  for (const [a, kind] of [['EST', 'breakaway'], ['ESP', 'rebel'], ['TUR', 'civil']]) {
    start('DEU', 7); const c = cidx(a); for (let i = 0; i < 20; i++) tickDay();
    Trade.now(); const hs = ownHexes(c).filter(h => G.ctrl[h] === c && h !== M.countries[c].cap).slice(0, 4), i = addCountry({ parent: c, name: 'New state', col: '#7a5f4a', cap: hs[0], pop: 5e5, kind, gdpShare: 0.05 });
    for (const h of hs) G.owner[h] = G.ctrl[h] = i;
    const q = Trade.now(); ok(q.n === NC() && GK.every(g => Number.isFinite(q.cov[g][i])), `${kind}: the market knows the new state on its first day`);
    Econ2.monthly(); const e = G.ec[i]; ok([e.lineEq, e.infl, e.unemp, ...Object.values(e.inp)].every(Number.isFinite), `${kind}: its first month has real numbers`);
    ok(Number.isFinite(Tariff.tolls(i)) && Number.isFinite(Tariff.income(i)) && GK.every(g => Number.isFinite(Works.inputs(i, g))), `${kind}: so have its customs and factories`);
    for (let d = 0; d < 70; d++) tickDay(); const b = badNumbers(G); ok(!b.length, `${kind}: no broken number anywhere after 70 days ${b.slice(0, 4)}`);
  }
  ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
