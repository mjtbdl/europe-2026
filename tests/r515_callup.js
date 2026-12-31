// Version 5.15: call-ups of reserves, one rule for every country.   node tests/r515_callup.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'), dir = process.argv[2] || process.env.GAME_DIR || '.';
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d = 1e-6) => Math.abs(a - b) <= d, n = c => Causes.brigades(c);
(async () => {
  await boot(dir, { cards: 'last' });
  { start('TUR', 7); const P = G.player, m = M.countries[P], k = CallUp.size(P), r0 = m.res, b0 = n(P), s0 = G.so[P].stab, d0 = G.ec[P].debt, v = CallUp.stability(P), pr = CallUp.price(P);
    ok(k === Math.floor(Math.min(m.res0 * CALLV.share / MEN, CALLV.officers[0] + CALLV.officers[1] * b0)), `a wave of Türkiye: ${k} brigades`); ok(CallUp.run(P) === null && near(G.so[P].stab, s0 - v) && near(G.ec[P].debt - d0, pr) && m.res === r0 - k * MEN, `it costs ${v.toFixed(1)} stability and $${pr.toFixed(1)} bn, and the men are gone from the reserves`);
    ok(/under way/.test(CallUp.no(P)) && CallUp.run(P) !== null, 'one at a time'); ok(CallUp.stability(P) > v && CallUp.price(P) > pr, `the next one costs more: ${CallUp.stability(P).toFixed(1)} stability`);
    const come = []; let last = n(P); for (let i = 0; i < 91; i++) { tickDay(); const x = G.units.filter(u => u.c === P && u.old).length; if (x > (come.at(-1) || [0, 0])[1]) come.push([i + 1, x]); } ok(come[0][0] > 29 && come.length > 3 && come.at(-1)[1] >= k - 1, `they come one after another, from day ${come[0][0]} to ${come.at(-1)[0]}: ${come.at(-1)[1]}`); ok(!CallUp.running(P) && !CallUp.no(P), 'then the next is possible');
    const old = G.units.filter(u => u.c === P && u.old && !Army.homeNo([u])), r = m.res, p = G.cs[P].mp; Army.goHome(old); ok(m.res > r && near(G.cs[P].mp, p, 1), `${old.length} go home: they are reservists again`);
    const S = serialize(); const res = m.res; m.res = 0; setG(deserialize(S)); afterLoad(); ok(Math.abs(m.res - res) < 2, 'the reserves come back from a save'); }
  // the same wave costs who attacked three times as much as who was attacked
  { start('GRC', 7); const g = cidx('GRC'), t = cidx('TUR'), base = CallUp.stability(g); declareWar(t, g); const a = CallUp.stability(g), S = CallUp.stability(t), w = CALLV.who; ok(CallUp.side(g) === 'home' && CallUp.side(t) === 'attack' && near(a / base, w.home / w.peace, 0.01) && near(w.attack / w.home, 3), `attacked ${a.toFixed(1)}, at peace ${base.toFixed(1)}, the attacker ${S.toFixed(1)}`); }
  // computers: a reason for each call-up, and everybody hears of it
  { start('PRT', 1); const calls = [], run = CallUp.run; CallUp.run = function (c, w) { const x = run.call(this, c, w); if (!x) calls.push([c, w]); return x; }; let most = 0; const P = G.player; for (let i = 0; i < 450; i++) tickDay(); CallUp.run = run;
    const by = new Map(); for (const [c] of calls) by.set(c, (by.get(c) || 0) + 1); most = Math.max(0, ...by.values()); ok(calls.length > 0 && calls.every(x => x[1] && x[0] !== P), `${calls.length} call-ups in 450 days, the most by one country ${most}: ${calls.slice(0, 4).map(x => cname(x[0]) + ', ' + x[1]).join('; ')}`); ok(G.log.some(x => /calls up \d+ brigades? of reserves\. Reason: /.test(x.t)), 'it is in the news');
    ok([...by.keys()].every(c => M.countries[c].res >= 0), 'no reserves under zero'); ok(!badNumbers(getG()).length, 'no broken number'); }
  { start('PRT', 7); const c = cidx('FIN'), E = AI.enough; AI.enough = () => 0; ok(Causes.sum(CallUp.why(c)) < 0, 'who has enough does not call'); AI.enough = E; G.dip.bind = [{ k: 'arm', c, by: cidx('RUS'), n: 1, until: G.day + 900 }]; ok(/allows/.test(CallUp.no(c)), 'a peace treaty can forbid it'); }
  ok(!seen.errors.length, 'no errors ' + (seen.errors[0] || ''));
})();
