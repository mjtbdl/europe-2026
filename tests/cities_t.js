// New names for cities we take (cities.js, data/citynames.json), and a day in parts against a whole day (Day in sim.js).
// node tests/cities_t.js [FOLDER]
const { boot, start } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR; let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); bad += !c; };
(async () => {
  await boot(dir, { cards: 'none' }); start('TUR', 7); const P = G.player, D = DATA.citynames, at = n => M.places.find(p => Cities.old(p) === n);
  const all = new Set(M.places.flatMap(p => [p.n, `${p.n} ${M.countries[M.country[p.i]].a3}`])), wrong = [], codes = new Set(M.countries.map((_, c) => M.cultures[natCul(c)].names)); let n = 0;
  for (const k in D) if (k !== 'sameAs') { if (!codes.has(k)) wrong.push(k); for (const x in D[k]) { n++; if (!all.has(x) || Cities.clean(D[k][x]) !== D[k][x]) wrong.push(`${k} ${x}`); } }
  ok(n > 700 && !wrong.length, `${n} names, every city and language is in the game ${wrong.slice(0, 5)}`);
  const s = at('Thessaloniki'), h = s.i, was = G.owner[h], take = c => { G.owner[h] = G.ctrl[h] = c; hexListsDirty(); };
  ok(!Cities.can(h) && !Cities.can(M.countries[P].cap), 'not a city of others, not one that was ours at the start'); take(P); ok(Cities.can(h) && Cities.ours(h) === 'Selanik', 'a city we took: our people call it Selanik');
  Cities.name(h, 'Selanik'); ok(s.n === 'Selanik' && hexName(h) === 'Selanik' && /called Selanik/.test(G.log.map(x => JSON.stringify(x)).join()), 'the map, the texts and the Journal have the new name');
  const t = serialize(); start('GRC', 7); ok(s.n === 'Thessaloniki' && s.n0 == null, 'another game: the old name'); G = deserialize(t); afterLoad(); ok(s.n === 'Selanik', 'saved and loaded: the new name');
  take(was); tickDay(); ok(s.n === 'Thessaloniki', 'the city is lost: the old name'); take(P); tickDay(); ok(s.n === 'Selanik', 'and taken back: ours again');
  ok(Cities.name(h, ' <i>Yeni   Şehir" & co ') === 'iYeni Şehir co', 'a name of our own, only with the signs of names'); ok(Cities.name(h, '') === 'Thessaloniki' && !Object.keys(G.cities).length, 'an empty name gives the old one back');
  const tr = at('Istanbul').i, link = Sea.net().link.size; G.cities = { [tr]: { n: 'Smyrna', c: P } }; Cities.apply(); Sea._t = null; ok(Sea.net().link.size === link, 'the straits stay open when their town has another name');
  { const u = JSON.parse(t); delete u.cities; G = deserialize(JSON.stringify(u)); afterLoad(); tickDay(); ok(s.n === 'Thessaloniki', 'a save from before 2.3 loads'); }
  const run = f => { start('UKR', 5); for (let i = 0; i < 45; i++) f(); return serialize().replace(/"created":\d+/, ''); }, parts = run(() => { Day.start(); while (!Day.step(0)); }); ok(parts === run(tickDay), 'a day in parts gives the same game as a whole day, 45 days of war');
  console.log('errors ' + bad); process.exit(bad ? 1 : 0);
})();
