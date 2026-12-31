// version 5.10: one goal in sight. The first card, the step in the line, one cabinet goal, the army step, old saves
//   node tests/r510_goal.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' }); { const s = require('fs').readFileSync((process.argv[2] || '.') + '/ui9.js', 'utf8'); require('vm').runInThisContext(s.slice(s.indexOf('const GoalLine = {'), s.indexOf('const GoalUI = {'))); }   // the line itself needs no screen
  const day = n => { for (let i = 0; i < n; i++) tickDay(); }; let P;
  start('TUR', 7); P = G.player; seen.cards.length = 0; day(4); const asked = 'What does our country want?';
  ok(seen.cards.filter(t => t === asked).length === 1 && seen.cards.includes('Your cabinet sets a priority'), 'the first cards: one ambition, one goal of the cabinet'); ok(G.goals.length === 1, 'one cabinet goal, not three'); day(30); ok(G.goals.length <= 1, 'and no more come beside it');
  { const g = { k: 'taxcut', d: GOALS.taxcut.setup(P) || { from: G.ec[P].tax }, s: G.day, e: G.day + 1, src: 'group', grp: 1 }, m = Goals.miss(g), l = G.pol[P].legit, b = G.so[P].grp[1]; G.goals = [g]; Goals.end(g, 'missed'); ok(/legitimacy −1/i.test(m) && /business −6/.test(m), `the price of missing it is told: ${m}`); ok(Math.abs(G.pol[P].legit - l + 1) < 1e-6 && G.so[P].grp[1] < b, 'and it is the price that is paid'); }
  start('TUR', 7); P = G.player; day(1); { const o = Next.all(P).find(x => x.a.k === 'bloc'), l = G.pol[P].legit; ok(Next.price(P) === null, 'another ambition costs nothing in the first days'); Next.take(P, o.a); ok(G.pol[P].legit === l, 'nothing is paid'); ok(Next.price(P) !== null, 'after the choice it costs again'); }
  start('TUR', 7); day(20); ok(Next.price(G.player) !== null, 'and so it does after a week');
  for (const c of ['TUR', 'RUS', 'DEU', 'FRA', 'UKR', 'FIN', 'GRC', 'HUN', 'EST', 'NLD']) {
    start(c, 7); day(1); P = G.player; const own = G.amb[P]; for (const a of [own, ...Next.all(P).map(o => o.a)]) {
      if (a !== own) Next.take(P, a); for (const k of Path.steps(P)) { const x = Path.one(P, k), t = GoalLine.state(x), w = GoalLine.way(k); if (!x.S || !t || /undefined|NaN/.test(t + x.text + x.now + w) || t.length > 34) ok(false, `${c} ${a.k} ${k}: "${t}" ${w}`); if (w && w[0].startsWith('country') && !isState(+w[0].split('|')[1])) ok(false, `${c} ${a.k} ${k}: ${w[0]} is no country`); }
      const f = Path.foe(P, G.amb[P]), ts = Ambition.targets(P).filter(t => isState(t) && t !== P && !Pol.allied(P, t)); if (['kin', 'take', 'land', 'restore', 'dominate'].includes(a.k) && ts.length && ts.some(t => Causes.power(t) > Causes.power(f) + 1e-9)) ok(false, `${c} ${a.k}: the army step looks at ${cname(f)}, not at the strongest`);
    } }
  ok(true, 'the line has words and a place for every step of every ambition of ten countries');
  const old = (k, won) => { start('TUR', 7); day(10); G.rv = G.rv.filter(x => x !== 'oneGoal'); delete G.ambAsk; G.aim = { k, topDays: 60, won }; G.goals.push({ ...G.goals[0], k: 'army', d: GOALS.army.setup(G.player) }, { ...G.goals[0], k: 'science', d: GOALS.science.setup(G.player) }); deserialize(serialize()); updateSave(); seen.cards.length = 0; const t = G.amb[G.player].text; day(3); return [seen.cards.includes(asked), G.aim, G.goals.length, G.amb[G.player].text === t]; };
  let r = old('bloc'); ok(r[0] && !r[1] && r[2] === 3 && r[3], `an old save with the aim Lead a bloc: asked once, its goals stay ${r}`); r = old('ambition'); ok(!r[0] && !r[1] && r[3], 'an old save whose aim was the ambition goes on without a question');
  ok(!badNumbers(G).length, 'no broken numbers'); ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
