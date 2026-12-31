// version 5.11: danger that nobody can miss. The warnings before a civil war and a bankruptcy, their numbers against the rules, the last day of an ultimatum, a reached step
//   node tests/r511_danger.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'), fs = require('fs'), dir = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(dir, { cards: 'none' }); const day = n => { for (let i = 0; i < n; i++) tickDay(); }, cards = t => seen.cards.filter(x => (x.title || x) === t).length;
  const soc = fs.readFileSync(dir + '/society.js', 'utf8'), ec = fs.readFileSync(dir + '/econ.js', 'utf8');
  ok(soc.includes(`so.stab < ${Danger.SPLIT} && rival`) && ec.includes(`ir > ${Danger.BUST.ir} || dr > ${Danger.BUST.dr}`), 'the limits in the warnings are those of the rules');
  start('POL', 7); let P = G.player; day(130); ok(!cards('A civil war is near') && !cards('We will be bankrupt'), 'a quiet country gets no warning');
  // a country that falls apart: the warning comes before the war, once
  start('PRT', 7); P = G.player; day(130); seen.cards.length = 0; let warned = null, war = null; G.so[P].cwTrig = G.day + 3000;
  for (let i = 0; i < 420 && war == null; i++) { G.so[P].grp = G.so[P].grp.map(() => -90); G.pol[P].legit = Math.min(G.pol[P].legit, 10); G.ec[P].infl = 50; tickDay(); if (warned == null && cards('A civil war is near')) warned = G.day; if (cards('Civil war') || G.so[P].civil) war = G.day; }
  ok(warned != null && war != null && war - warned >= 60, `a civil war is announced ${war - warned} days before (day ${warned}, war ${war})`); ok(cards('A civil war is near') <= 2, 'the warning is not repeated every month ' + cards('A civil war is near'));
  { const s = Danger.text(P); ok(/^\d+( → \d+)?$/.test(s[0]) && s[1], 'the number at the top is marked: ' + s); }
  // a state that spends too much
  start('PRT', 7); P = G.player; day(60); seen.cards.length = 0; warned = null; let bust = null; const e = G.ec[P];
  for (let i = 0; i < 700 && bust == null; i++) { if (G.day % 30 === 5) e.debt += e.gdp * 0.09; tickDay(); if (warned == null && cards('We will be bankrupt')) warned = G.day; if (cards('We are bankrupt')) bust = G.day; }
  ok(warned != null && bust != null && bust - warned > 60, `a bankruptcy is announced ${bust - warned} days before (day ${warned}, bankrupt ${bust})`); ok(e.bankrupt > 0, 'and it is the real one'); ok(Worry.list(P).some(x => /bankrupt/.test(x.t)), 'our biggest problems say it');
  G.so[P].stab = 20; Danger._t = null; ok(/^Stability/.test((Worry.list(P).sort((a, b) => b.v - a.v).find(x => /Stability/.test(x.t)) || {}).t || ''), 'and they name a low stability');
  // the last day of an ultimatum
  start('EST', 7); P = G.player; day(5); seen.cards.length = 0; const x = Crisis.start(cidx('RUS'), P, [{ k: 'money', v: 1, y: 0 }]); const n0 = seen.cards.length; while (G.day < x.until - 2) { Crisis.tick(); G.day++; } const n1 = seen.cards.length; G.day = x.until - 1; Crisis.tick(); Crisis.tick(); ok(n1 === n0 && seen.cards.length === n0 + 1 && /last day/i.test(JSON.stringify(seen.cards.at(-1))), 'the last day asks once more, once');
  // a step reached
  start('TUR', 7); P = G.player; day(3); seen.cards.length = 0; const S = Path.steps(P, G.amb[P]); Path.reached(P, S[0], S[1]); ok(seen.cards.length === 1, 'a reached step has its card ' + JSON.stringify(seen.cards[0]).slice(0, 80)); Path.reached(cidx('GRC'), S[0], S[1]); ok(seen.cards.length === 1, 'the steps of others have none');
  { Danger.mem().h.push([0.1, 0.2]); const s = serialize(); { deserialize(typeof s === 'string' ? s : JSON.stringify(s)); ok(G.dgr && G.dgr.h.length > 0, 'the memory of the last months is saved'); } }
  ok(!badNumbers(G).length, 'no broken numbers'); ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
