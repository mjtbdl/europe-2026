// The data files (MAP-9): every name in them exists, and a new country needs no new code.
// node tests/data_t.js [FOLDER]
const fs = require('fs'), path = require('path'); const { boot, start, seen, scripts, badNumbers } = require('./lib.js');
const dir = path.resolve(process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..')), ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), bytes = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
(async () => {
  const C = read('data/countries.json'), P = read('data/cultures.json'), S = read('data/start.json'), R = read('data/rules.json'), map = read('map.json'), world = read('world.json');
  // ---- every name in the files exists
  const bad = [], land = (a, w) => { if (!C[a]) bad.push(`${w}: no country ${a}`); }, colour = /^#[0-9a-f]{6}$/i;
  for (const [a, c] of Object.entries(C)) {
    const w = t => bad.push(`${a}: ${t}`), fam = R.politics.families, e = { ...R.countryDefaults.economy, ...c.economy };
    for (const k of ['name', 'colour', 'mapColour', 'population', 'culture', 'economy', 'government', 'parties', 'is', 'flag']) if (c[k] == null) w('no ' + k);
    if (!colour.test(c.colour) || !colour.test(c.mapColour)) w('colour'); if (!P.cultures[c.culture]) w('culture ' + c.culture);
    for (const k of ['gdp', 'debt', 'revenue', 'military', 'education', 'deficit', 'growth', 'inflation', 'interest', 'unemployment', 'ownEnergy', 'ownFood', 'tourism']) if (!Number.isFinite(e[k])) w('economy, ' + k);
    if (!['dem', 'hyb', 'aut'].includes(c.government.type)) w('government ' + c.government.type); if (!/^(\d{4}-\d\d|none|war)$/.test(c.government.election)) w('election ' + c.government.election);
    if (Math.abs(c.parties.reduce((s, p) => s + p.support, 0) - 100) > 0.01) w('parties do not add up to 100'); if (c.parties.filter(p => p.leads).length !== 1) w('one party must lead');
    for (const p of c.parties) { if (!fam[p.family]) w('family ' + p.family); if (p.radical && !R.politics.newRadicals[p.radical]) w('radical ' + p.radical); }
    const h = c.government.handover; if (h) for (const n of [h.to, ...h.parties]) if (!c.parties.some(p => p.name === n)) w('handover to ' + n);
    if (c.brokeFrom) land(c.brokeFrom, a); if (c.ambition) { (c.ambition.countries || []).forEach(x => land(x, a)); (c.ambition.regions || []).forEach(([x, n]) => { if (!map.regions.some(r => r.n === n && map.countries[r.c].a3 === x)) w('region ' + n); }); }
  }
  for (const [k, c] of Object.entries(P.cultures)) { if (c.country) land(c.country, 'culture ' + k); if (!P.names[c.names]) bad.push(`culture ${k}: no names ${c.names}`); }
  land(S.titleCountry, 'start'); S.suggested.forEach(x => land(x[0], 'suggested')); S.wars.forEach(w => { land(w.attacker, 'war'); land(w.defender, 'war'); });
  S.aid.forEach(x => [x.to, ...x.from].forEach(a => land(a, 'aid'))); S.sanctions.forEach(x => [x.on, ...x.from].forEach(a => land(a, 'sanctions'))); S.alliances.flat().forEach(a => land(a, 'alliance')); S.blocs.forEach(b => b.members.forEach(a => land(a, b.name)));
  S.newUnion.forEach(a => land(a, 'new union')); Object.entries(S.sabotage2025).forEach(([k, l]) => l.forEach(a => land(a, k))); S.relations.pairs.forEach(p => { land(p[0], 'relations'); land(p[1], 'relations'); }); S.disputes.forEach(d => d.between.forEach(a => land(a, 'dispute')));
  const twice = S.relations.pairs.map(p => [p[0], p[1]].sort().join()).filter((x, i, l) => l.indexOf(x) !== i); if (twice.length) bad.push('relations twice: ' + twice);
  for (const c of map.countries) { land(c.a3, 'map'); if (!world.needs[c.a3]) bad.push('world.json: no needs of ' + c.a3); } for (const k of world.cultures) if (!P.cultures[k]) bad.push('world.json: culture ' + k);
  for (const t of R.technologies) if (t.req && !R.technologies.some(x => x.id === t.req)) bad.push('technology ' + t.id);
  ok(!bad.length, `every name in the data files exists, ${Object.keys(C).length} countries ${bad.slice(0, 8).join('; ')}`);
  // what a country is, asked for in the code: at least one country says it
  const asked = new Set(scripts(dir).flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/tagged\([^,()]+, '(\w+)'\)/g)].map(m => m[1])).concat(JSON.parse(fs.readFileSync(path.join(dir, 'data/stories.json'), 'utf8')).stories.flatMap(x => [x.who, ...x.cards.flatMap(k => [k.partner, ...(k.needs || []).filter(n => /^is(not)?$/.test(n[0])).map(n => n[1])])]).filter(x => x && C && Object.values(C).some(c => c.is.includes(x))))), said = new Set(Object.values(C).flatMap(c => c.is)), odd = [...asked].filter(x => !said.has(x)).concat([...said].filter(x => !asked.has(x) && x !== 'exEU' && x !== 'exNATO'));
  ok(!odd.length, `the lists "is" and the code know the same words: ${[...said].join(', ')}${odd.length ? '. Only on one side: ' + odd : ''}`);
  // ---- a new country with new data only: Catalonia, made here in memory, never in the game
  const region = map.regions.findIndex(r => /catal/i.test(r.n)), es = map.countries.findIndex(c => c.a3 === 'ESP'), n = map.countries.length;
  const reg = bytes(map.region, Uint16Array), own = bytes(map.country, Uint8Array), ctl = bytes(map.controller, Uint8Array), pop = bytes(map.pop, Uint32Array); let cap = -1, count = 0, people = 0;
  reg.forEach((r, h) => { if (r !== region || own[h] !== es) return; own[h] = ctl[h] = n; count++; people += pop[h]; if (cap < 0 || pop[h] > pop[cap]) cap = h; });
  map.country = Buffer.from(own).toString('base64'); map.controller = Buffer.from(ctl).toString('base64'); map.regions[region].c = n; map.countries.push({ a3: 'QCT', cap, hexes: count }); map.units.push({ c: n, t: 'infantry', h: cap, s: 1 }); world.needs.QCT = { eDemand: 60, fDemand: 8, eDomestic: 20 };
  C.QCT = { name: 'Catalonia', story: 'New.', colour: '#ddaa00', mapColour: '#aa9966', population: people, soldiers: 4000, reserves: 0, culture: 'catalan', faith: 'catholic', economy: { gdp: 300, debt: 60, revenue: 40, military: 1.5, growth: 2, inflation: 2.5, interest: 3, ownEnergy: 0.3, ownFood: 1, tourism: 12 },
    government: { type: 'dem', title: 'President', leader: 'A Name', election: '2028-05' }, parties: [{ name: 'Party', family: 'cl', support: 60, governs: true, leads: true }, { name: 'Others', family: 'cr', support: 40 }], brokeFrom: 'ESP', is: ['tourism', 'exEU', 'euro'], flag: [['r', 0, 0, 30, 20, '#ffcc00']] };
  S.relations.pairs.push(['QCT', 'ESP', -30]);
  const changed = { 'map.json': map, 'world.json': world, 'data/countries.json': C, 'data/start.json': S }, real = fs.readFileSync;
  fs.readFileSync = (f, ...a) => { const k = path.relative(dir, String(f)).split(path.sep).join('/'); return changed[k] ? JSON.stringify(changed[k]) : real(f, ...a); };
  await boot(dir); start('QCT', 5); const q = cidx('QCT');
  ok(q === n && G.player === q && ctrlHexes(q).length === count, `a new country made of data alone can be played: ${cname(q)}, ${count} hexes`);
  ok(Pol.rel(q, cidx('ESP')) === -30 && Pol.rel(q, cidx('FRA')) === 17, `its relations: Spain ${Pol.rel(q, cidx('ESP'))}, France ${Pol.rel(q, cidx('FRA'))}, the usual value of two former EU members`);
  for (let i = 0; i < 90; i++) tickDay(); const nan = badNumbers(G); ok(!nan.length && G.ec[q].gdp > 0, `90 days with it, output $bn ${G.ec[q].gdp.toFixed(0)} ${nan}`);
  const back = deserialize(serialize()); ok(back.player === q && back.ctrl.every((v, h) => v === G.ctrl[h]), 'it survives a save');
  console.log('errors', seen.errors.length + seen.cardErrors.length, [...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3));
})();
