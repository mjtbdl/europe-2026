// The ground every other part stands on: loading, random numbers, losses that end, damage that heals, changes to old saves.
// node tests/base_t.js [FOLDER]
const fs = require('fs'), path = require('path'); const { boot, start, seen, scripts, files, badNumbers, listsRight } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..');
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d = 1e-6) => Math.abs(a - b) <= d, run = n => { for (let i = 0; i < n; i++) tickDay(); };
(async () => {
  const all = scripts(dir), here = fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'sw.js');
  ok(!all.some(f => !here.includes(f)) && !here.some(f => !all.includes(f)), `index.html loads every game file, ${all.length} files${here.filter(f => !all.includes(f)).map(f => ', not loaded: ' + f).join('')}`);
  const chance = files(dir).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').map((l, i) => [f, i + 1, l])).filter(x => /Math\.random/.test(x[2]));
  ok(chance.length === 1 && /seed == null/.test(chance[0][2]), 'only the draw of a new game number uses Math.random: ' + chance.map(x => x[0] + ':' + x[1]).join(' '));
  await boot(dir);
  // ---- random start
  start('TUR', 5); run(40); const a = serialize(), ja = JSON.stringify(G.log); start('TUR', 5); run(40); const strip = s => { const o = JSON.parse(s); delete o.created; return JSON.stringify(o); };
  ok(strip(serialize()) === strip(a) && JSON.stringify(G.log) === ja, 'the same number gives the same game, 40 days');
  newGame('TUR', 'normal'); const s1 = G.seed0; newGame('TUR', 'normal'); ok(s1 !== G.seed0, `without a number every game is different: ${s1}, ${G.seed0}`);
  const guilty = new Set(); for (let s = 1; s <= 200; s++) guilty.add(Math.floor(seedShare(s) * 12)); ok(guilty.size === 12, 'the guilty country of 2025 depends on the number, every name on the list can be drawn');
  // ---- exact monthly fractions
  start('TUR'); { const got = {}; for (const v of [0.3, 0.6, 1, 1.5, 1.8, 2.2, 2.5]) { let n = 0; for (G.day = 1; G.day <= 1096; G.day++) if (dateOf(G.day).getUTCDate() === 1) n += part(v); got[v] = n; } G.day = 0; ok(Object.entries(got).every(([v, n]) => Math.abs(n - v * 36) <= 1), 'part(): three years of monthly gains add up: ' + Object.entries(got).map(([v, n]) => `${v} gives ${n}`).join(', ')); }
  // ---- losses with an end
  const T = cidx('TUR'), GR = cidx('GRC'), first = () => { do tickDay(); while (dateOf(G.day).getUTCDate() !== 1); };
  const gdp = (setup, months) => { start('TUR', 3); if (setup) setup(); const l = []; for (let m = 0; m < months; m++) { first(); l.push(G.ec[T].gdp); } return l; };
  { const plain = gdp(null, 3), strike = gdp(() => Timed.add('strike', T, -0.06, 10), 3), q = strike.map((x, i) => x / plain[i]);
    ok(near(q[0], 0.94, 0.002) && near(q[2], 1, 0.004), `a loss of 6% for 10 days counts on one 1st and ends: output ${q.map(x => (x * 100).toFixed(1) + '%').join(', ')}`); ok(!G.timed.some(x => x.c === T), 'and its entry is gone'); }
  { start('TUR', 3); const r = M.region[M.countries[T].cap], h = M.countries[T].cap; Timed.add('sabotage', T, -0.15, 182, { r }); run(20); Timed.add('sabotage', T, -0.15, 182, { r });
    const mine = () => G.timed.filter(x => x.c === T); ok(mine().length === 1 && mine()[0].until === G.day + 182, 'the same loss again starts its time again, it does not add up'); const m = lossMap();
    ok(near(m[h], 0.85, 1e-6) && near(m[M.countries[GR].cap], 1), 'it counts only in its region'); ok(Timed.at(h).length === 1 && !Timed.at(M.countries[GR].cap).length, 'the hex card can ask for it');
    Dmg.add(h, 3, 30); ok(near(lossMap()[h], 0.85 * 0.97, 1e-6), 'damage in the same hex comes on top'); ok(Timed.end('sabotage', T, { r }) && !mine().length, 'it can be ended early'); }
  // ---- damage that heals
  { start('TUR', 3); const h = M.countries[T].cap; for (let i = 0; i < 20; i++) Dmg.add(h, 3, 30); ok(Dmg.at(h) === 30, 'battles stop at 30%'); Dmg.add(h, 50); ok(Dmg.at(h) === 60, 'nothing goes above 60%'); Dmg.add(h, 5, 30); ok(Dmg.at(h) === 60, 'a smaller limit never repairs');
    const v0 = Dmg.at(h); first(); const v1 = Dmg.at(h); first(); first(); const v3 = Dmg.at(h); ok(v1 === v0 && v3 === v0 - 4, `it rests a month, then heals 2 points a month: ${v0}, ${v1}, ${v3}`); G.dmg[h] = [1.5, -60]; first(); ok(!(h in G.dmg), 'healed damage leaves the list'); }
  // ---- everything survives a save
  { start('TUR', 3); Timed.add('strike', T, -0.06, 90); Timed.add('curfew', T, -0.1, 30, { d: 5 }); Dmg.add(100, 12.5); News.tell('war', [T], 'test', 3); const b = Res.snap(); G.so[T].stab -= 5; Res.done('Test', b, Res.snap(), 'stab'); Res.open('x', 'Slow', { main: 'stab', exp: 40 }); Res.give('x', 2);
    const was = JSON.stringify([G.timed, G.dmg, G.news, G.res, G.rv, G.seed0]); G = deserialize(serialize()); afterLoad(); ok(JSON.stringify([G.timed, G.dmg, G.news, G.res, G.rv, G.seed0]) === was, 'losses, damage, news and results survive a save');
    const d = G.res.done[0].l.find(x => x.k === 'stab'); ok(d && near(d.from - d.to, 5, 1e-9), 'Res.done knows from and to'); const e = Res.close('x', { to: 41 }); ok(e.part === 2 && e.exp === 40 && !G.res.run.length, 'Res.close reports the expected value and our part'); ok(News.how([T]) === 'ours' && News.how([GR]) === 'near' && News.how([cidx('ISL')]) === 'far', 'News knows ours, near and far'); }
  // ---- one-time changes to old saves
  { const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
    start('TUR', 3); let n = 0; const names = G.rv.length; saveStep('test step', () => { n++; }); start('TUR', 3); ok(G.rv.length === names + 1 && updateSave() === 0 && n === 0, 'a new game needs no change');
    delete G.rv; const s = serialize(); store[SAVE_KEY] = JSON.stringify({ t: 1, day: 0, player: T, data: 'J' + s }); const before = store[SAVE_KEY];
    G = deserialize(s); afterLoad(); ok(n === 1 && G.rv.includes('test step'), 'an old save is changed once'); const kept = Save.readOld(); ok(kept && kept.data === 'J' + s && store[SAVE_KEY] === before, 'and before that it was kept as it was under a second name');
    G = deserialize(serialize()); afterLoad(); ok(n === 1, 'the next loading changes nothing'); SAVE_STEPS.pop(); }
  { start('TUR', 3); let right = true; Pol.declare(T, GR); for (let i = 0; i < 12; i++) { run(10); right = right && listsRight(); } ok(right, 'the lists of hexes by country agree with the map through 120 days of war'); }
  start('TUR', 3); run(35); const bad = badNumbers(G); ok(!bad.length, 'no broken numbers' + (bad.length ? ': ' + bad.join(' ') : ''));
  console.log('errors', seen.errors.length + seen.cardErrors.length, [...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3));
})();
