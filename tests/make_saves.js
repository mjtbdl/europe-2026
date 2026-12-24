// Makes the three old saves in tests/saves/ with the game as it was before release 1 (git mark release-0).
// node tests/make_saves.js FOLDER_OF_THE_OLD_GAME     The files are kept in git: run it again only for a new set.
// A file is what the phone keeps: { t, day, player, data }. "seen" is what the old game itself said on that day.
const fs = require('fs'), path = require('path'); const { boot, start, seen } = require('./lib.js');
const dir = process.argv[2] || path.resolve(__dirname, '..'), out = path.join(__dirname, 'saves'); fs.mkdirSync(out, { recursive: true });
Date.now = () => Date.UTC(2026, 11, 24);   // so that the same script makes the same files
const run = n => { for (let i = 0; i < n; i++) tickDay(); };
const keep = async (name, what) => {
  const g = getG(), P = g.player;
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ t: Date.now(), day: g.day, player: P, what, data: await packString(serialize()) }));
  console.log(name, 'day', g.day, 'errors', seen.errors.length, '|', what, '| ops', g.ops.length, 'wars', g.wars.length, 'units', g.units.length);
};
(async () => {
  await boot(dir, { cards: 'first' });
  // 1. Türkiye at peace, day 200, with one of every slow work under way
  start('TUR', 11); { const G = getG(), P = G.player, e = G.ec[P]; run(60);
    Econ.setPlans(P, ['industry', 'infra', 'welfare']); run(75);
    const own = M.playable.filter(h => G.owner[h] === P), reg = n => M.region[M.places.find(p => p.n === n).i], dis = n => M.district[M.places.find(p => p.n === n).i];
    Econ.startProg(P, 'industry', 'region', reg('Ankara')); Econ.startProg(P, 'infra', 'national');
    const proj = (p, h) => { e.debt += Econ.projectCost(P, p); Ops.start({ k: 'proj', c: P, p, h, days: PROJ_DAYS[p] }); };
    proj('port', own.find(h => (M.flags[h] & 1) && !(M.flags[h] & 2))); proj('univ', M.countries[P].cap); proj('fort', own.find(h => M.terrain[h] === 3));
    const east = own.reduce((a, h) => G.unrest[h] > G.unrest[a] ? h : a, own[0]);
    Local.start(P, 'police', 'district', M.district[east]); Local.start(P, 'schools', 'region', M.region[east]); Local.start(P, 'talks', 'region', M.region[east]);
    G.dip.improve.push({ a: P, b: cidx('GRC'), left: 6 }); G.dip.improve.push({ a: P, b: cidx('ARM'), left: 6 });
    Pol.startClaim(P, cidx('GRC'), M.regions.findIndex(r => /East Macedonia/.test(r.n)), false);
    G.pol[P].campaign = { p: G.pol[P].lead, left: 6 }; G.dip.spy[P].as = { [cidx('GRC')]: 4 }; Pol.spyStart(P, P, 'probe');
    run(50); G.cs[P].queue.push({ t: 'infantry', left: 45, total: 45 }, { t: 'armour', left: 100, total: 100 }); G.dip.nap.push([P, cidx('BGR'), G.day + 1825]);
    Ops.start({ k: 'envoy', c: P, t: cidx('AZE'), deal: 'trade', b: 0, days: 25 }); run(15); Local.start(P, 'curfew', 'district', M.district[east]); }
  await keep('turkiye_peace', 'Türkiye at peace with programmes, buildings, local measures, diplomats, a claim, a campaign and an investigation under way');
  // 2. Poland at war with Belarus, year 2: an army on the offensive, land taken, brigades in training
  start('POL', 12); { const G = getG(), P = G.player; run(400); const foe = cidx('BLR'); Pol.declare(P, foe);
    G.armies.push({ id: 1, name: '1st Army', mode: 'offensive', enemy: foe, target: M.countries[foe].cap, thr: 1.0 }); Mil2.ensure(); for (const u of G.units) if (u.c === P) u.army = 1;
    for (let i = 0; i < 100; i++) { tickDay(); if (i % 20 === 0) { const a = G.armies[0]; if (atWar(P, foe) && a.mode !== 'offensive' && G.ctrl[M.countries[foe].cap] !== P) { a.mode = 'offensive'; a.enemy = foe; } G.cs[P].queue.push({ t: 'mech', left: 75, total: 75 }); } } }
  await keep('poland_war', 'Poland at war with Belarus in year 2, an offensive under way');
  // 3. Estonia, year 3
  start('EST', 13); run(850);
  await keep('estonia_year3', 'Estonia after more than two years, no orders given');
  if (seen.errors.length || seen.cardErrors.length) console.log('errors', seen.errors.length + seen.cardErrors.length, seen.errors.concat(seen.cardErrors).slice(0, 5));
})();
