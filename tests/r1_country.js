// Release 1, package 1a: one check for each rule about economy, society, local measures and cards. Expected, measured, PASS or FAIL.
// node tests/r1_country.js [FOLDER]    OPEN: the rule waits for a line in a file of somebody else (the screen is not loaded here, so its lines are only looked up)
const fs = require('fs'), path = require('path'); const { boot, start, seen, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..');
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
const f1 = v => { const x = Math.round(v * (Math.abs(v) < 2 ? 100 : 10)) / (Math.abs(v) < 2 ? 100 : 10); return (x || 0).toString(); }, near = (a, b, d) => Math.abs(a - b) <= d;
const is = (name, want, got, d = 1e-6) => ok(near(got, want, d), `${name}: expected ${f1(want)}, measured ${f1(got)}`);
const has = (f, re) => re.test(fs.readFileSync(path.join(dir, f), 'utf8')), line = (f, re, t) => console.log((has(f, re) ? 'PASS ' : 'OPEN ') + t + (has(f, re) ? '' : `: line in ${f} is missing`));
const h32 = (a, b) => { let x = (a * 2654435761 ^ b * 40503 * 65537) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
// a day of economy, society, votes and timed works only: no marching, no cards, no choices of other countries. The luck of a day depends on its
// number alone, so two runs differ only by what we did
function light() {
  G.day++; G.seed = h32(7, G.day); rebuildIndex(); hexListsDirty(); Ops.tick(); if (G.day % 5 === 0) Soc.unrestTick(); const d = dateOf(G.day).getUTCDate();
  if (d === 1) { Econ.monthly(); Timed.monthly(); Dmg.monthly(); Soc.monthly(); for (let c = 0; c < NC(); c++) Pol.monthlyPolitics(c);
    for (const i of M.playable) if (G.integ[i] < 100 && G.ctrl[i] === G.owner[i]) { const o = G.owner[i]; G.integ[i] = Math.min(100, G.integ[i] + part((1 + 2 * closeness(M.cul1[i], natCul(o))) * (hasPlan(o, 'unity') ? 2 : 1))); } }
  if (d === 6) Econ2.monthly(); if (d === 21) Parties.monthly();
}
const ev = id => EVENTS.find(e => e.id === id), days = n => { for (let i = 0; i < n; i++) light(); }, toFirst = () => { do light(); while (dateOf(G.day).getUTCDate() !== 1); };
const real = n => { for (let i = 0; i < n; i++) tickDay(); };
const avg = (hs, f) => hs.reduce((a, h) => a + f(h), 0) / hs.length;
const region = (c, n) => M.region[M.playable.find(h => G.owner[h] === c && M.regions[M.region[h]].n === n)], inR = (c, r) => M.playable.filter(h => M.region[h] === r && G.owner[h] === c);
(async () => {
  await boot(dir, { cards: 'none' }); const T = cidx('TUR'), GR = cidx('GRC'), DE = cidx('DEU'), E = () => G.ec[T], S = () => G.so[T]; const t0 = Date.now();
  const base = {}; // Türkiye without any order, month by month
  start('TUR', 7); { const cal = []; for (let m = 0; m < 36; m++) { toFirst(); cal.push({ gdp: E().gdp, growth: E().growth, trend: E().trend, stab: S().stab, food: G.world.fPrice }); } base.l = cal; }

  console.log('-- BUG-6 integration, foreign land at 0%, after 3 years');
  { const land = () => { const nb = cidx('BGR'), n = {}; for (const h of M.playable) if (G.owner[h] === nb) n[M.region[h]] = (n[M.region[h]] || 0) + 1; const r = +Object.keys(n).sort((a, b) => n[b] - n[a])[0], hs = M.playable.filter(h => M.region[h] === r && G.owner[h] === nb); for (const h of hs) { G.owner[h] = G.ctrl[h] = T; G.integ[h] = 0; } hexListsDirty(); return [r, hs]; };
    for (const [n, want, act] of [['nothing', 43, () => { }], ['minority schools, 1 year', 51, r => Local.start(T, 'schools', 'region', r)], ['national programme', 54, () => Econ.startProg(T, 'infra', 'national')], ['region programme, 2 years', 78, r => Econ.startProg(T, 'infra', 'region', r)], ['National unity plan', 86, () => Econ.setPlans(T, ['unity'])]]) { start('TUR', 7); const [r, hs] = land(); act(r); days(1096); is(n, want, avg(hs, h => G.integ[h]), 2); } }
  line('sim.js', /part\(\(1 \+ 2 \* cl\)/, 'the monthly growth of integration uses whole points');

  console.log('-- BUG-8 cultures, two years');
  for (const [k, want, cost] of [['bilingual', 14, 0.01], ['resettle', 43, 0.04], ['assimilate', 60, 0]]) { start('TUR', 7); const r = region(T, 'Hakkâri'), hs = inR(T, r).filter(h => M.cul1[h] !== natCul(T)), our = h => M.cul1[h] === natCul(T) ? M.csh[h] : M.cul2[h] === natCul(T) ? 100 - M.csh[h] : 0;
    for (const h of hs) { M.cul2[h] = natCul(T); M.csh[h] = 92; } const a = avg(hs, our); Local.start(T, k, 'region', r); let d = 0; for (let i = 0; i < 735; i++) { const x = E().debt, on1 = dateOf(G.day + 1).getUTCDate() === 1; light(); if (on1 && Local.active(T, k, r)) d += LOCAL[k].cost || 0; } is(`${LOCAL[k].n}, points`, want, avg(hs, our) - a, 1); is(`${LOCAL[k].n}, % of GDP a year`, cost, d / 24 * 100, 0.001); }

  console.log('-- BUG-7 unrest reaches its target, and measures hold');
  { const hak = (act, at) => { start('TUR', 7); const r = region(T, 'Hakkâri'), hs = inR(T, r), ds = [...new Set(hs.map(h => M.district[h]))]; act(r, ds); const o = {}; for (let d = 1; d <= at[at.length - 1]; d++) { light(); if (at.includes(d)) o[d] = avg(hs, h => G.unrest[h]); } return o; };
    const at = [30, 60, 90, 180, 300, 365, 500], no = hak(() => { }, at), each = (k) => hak((r, ds) => ds.forEach(d => Local.start(T, k, 'district', d)), at);
    const pol = each('police'), cur = each('curfew'), tal = hak(r => Local.start(T, 'talks', 'region', r), at), aut = hak(r => Local.start(T, 'autonomy', 'region', r), at);
    const row = o => at.map(d => f1(o[d])).join(', '); console.log(`   unrest in Hakkâri on day ${at.join(', ')}: nothing ${row(no)} | police ${row(pol)} | curfew ${row(cur)} | talks ${row(tal)} | autonomy ${row(aut)}`);
    is('police, after a month', 33, pol[30], 3); ok(near(pol[300], no[300], 1.5), 'police gone: unrest is back where it would be'); is('curfew, after a month', 23, cur[30], 3); ok(near(cur[300], no[300], 1.5), 'curfew gone: the same');
    ok(tal[300] < no[300] - 8 && tal[365] < no[365] - 8, `talks hold for a year: ${f1(no[365] - tal[365])} lower after a year`); ok(near(tal[500], no[500], 2), 'and not longer'); is('autonomy after 3 months', 27, aut[90], 3);
    start('TUR', 7); const h = M.countries[T].cap; for (const [from, want] of [[50, 'down'], [0, 'up']]) { G.unrest[h] = from; for (let i = 0; i < 80; i++) Soc.unrestTick(); const a = G.unrest[h]; Soc.unrestTick(); ok(G.unrest[h] === a, `from ${from} it goes ${want} to its target and stays there (${a})`); }
    const r = region(T, 'Hakkâri'); let hold = 0, back = 0; for (let i = 0; i < 40; i++) { G.local = []; LOCAL.arrests.done(T, r); if (Local.active(T, 'cowed', r)) hold++; if (Local.active(T, 'backlash', r)) back++; } ok(hold + back === 40 && back > 5 && back < 25, `arrests: quiet for 120 days or a backlash, never both: ${hold} and ${back} of 40`);
    G.local = []; Local.hold(T, 'settled', r); G.day += 100; Local.hold(T, 'settled', r); ok(G.local.length === 1 && G.local[0].until === G.day + 365, 'talks twice: the year starts again, it does not add up');
    start('TUR', 7); let card; const ec = UI.eventCard; UI.eventCard = x => { card = x; }; Soc.uprising(T, region(T, 'Hakkâri'), inR(T, region(T, 'Hakkâri')).slice(0, 5)); UI.eventCard = ec; const g7 = S().grp[7], g5 = S().grp[5]; card.options[0].fn(); ok(Local.active(T, 'autonomy', region(T, 'Hakkâri')) && near(S().grp[7] - g7, 20, 1e-6) && near(S().grp[5] - g5, -15, 1e-6), 'uprising: autonomy stays in force, minorities +20, nationalists −15 in all'); }

  console.log('-- BUG-53 losses that end');
  { const strike = ev('strike'), l = []; start('TUR', 7); strike.make(T).options[1].fn(); for (let m = 0; m < 36; m++) { toFirst(); l.push({ gdp: E().gdp, growth: E().growth }); }
    const q = i => (l[i].gdp / base.l[i].gdp - 1) * 100; is('strike, first month, %', -6, q(0), 0.3); is('strike, after a year, %', 0, q(12), 0.3); is('strike, after 3 years, %', 0, q(35), 0.3); is('no false boom a year later: growth against the run without a strike', 0, l[12].growth - base.l[12].growth, 0.3);
    start('TUR', 7); const n = { strike: 0, blackout: 0, flu: 0 }; for (let s = 0; s < 31; s++) { for (const [k, d] of [['strike', 28], ['blackout', 28], ['flu', 90]]) Timed.add(k, T, -0.01, d); const got = {}; for (let i = 0; i < 130; i++) { G.day++; if (dateOf(G.day).getUTCDate() === 1) { for (const x of G.timed) if (Timed.live(x)) got[x.k] = (got[x.k] || 0) + 1; Timed.monthly(); } } for (const k in got) n[k] = Math.max(n[k], got[k]); if (got.strike !== 1) n.bad = 1; }
    ok(!n.bad && n.strike === 1 && n.blackout === 1 && n.flu === 3, 'started on any of 31 days, a one-month loss counts exactly once, three months at most three times');
    start('TUR', 7); const d = M.district[M.countries[T].cap], mine = () => { const m = lossMap(); return m ? m[M.countries[T].cap] : 1; }; Local.start(T, 'curfew', 'district', d); is('curfew: output there, %', 90, mine() * 100, 1e-3); const hm = G.hm[M.countries[T].cap]; days(65); is('two months later, %', 100, mine() * 100, 1e-3); ok(G.hm[M.countries[T].cap] === hm, 'and nothing is lost for good');
    for (const [id, k, v] of [['blackout', 'blackout', -0.02], ['flu', 'flu', -0.01]]) { const p = E().prod, o = ev(id).make(T).options; o[id === 'flu' ? 0 : 1].fn(); const x = Timed.find(k, T); ok(x && x.v === v && E().prod === p, `${id}: ${v * 100}% until ${dateStr(x.until)}`); } }

  console.log('-- BUG-36 reservists');
  { start('GRC', 7); const n0 = G.units.filter(u => u.c === GR).length, p = G.ec[GR].prod, want = CallUp.size(GR); CallUp.run(GR); ok(G.ec[GR].prod === p && near(Timed.country(GR), 1, 1e-9), 'a call-up takes no output by itself: the men are missing at work'); real(91); const got = G.units.filter(u => u.c === GR).length - n0;
    is('all brigades there after 90 days', want, got, 0); }

  console.log('-- BUG-50 growth is the change of output');
  { start('TUR', 7); const g0 = []; for (let m = 0; m < 13; m++) { toFirst(); g0.push(E().gdp); } is('growth on screen against output a year ago', (g0[12] / g0[0] - 1) * 100, E().growth, 0.01);
    ok(Math.abs(base.l[11].growth - base.l[11].trend) > 0.01, `growth ${f1(E().growth)}, trend ${f1(E().trend)} a year`);
    for (const [g, t, want] of [[-30, 3, 3 - FELT], [9, 3, 3 + FELT], [2.5, 3, 2.5], [20, 12, 8], [-30, -9, -8]]) { E().growth = g; E().trend = t; is(`growth ${g}, trend ${t}: people feel`, want, felt(T)); } }
  line('politics.js', /felt\(c\)/, 'votes follow growth as people feel it');

  console.log('-- BUG-51 programmes and universities');
  { start('TUR', 7); const ist = region(T, 'Istanbul'); let yes = 0; const why = new Set(); for (let i = 0; i < 10; i++) { const a = Econ.canProg(T, 'industry', 'region', ist); if (Econ.startProg(T, 'industry', 'region', ist)) yes++; else why.add(a.why); } ok(yes === 1 && [...why][0] === 'Covered for 24 more months', `Industry, Istanbul, tapped ten times: ${yes} started, the others: ${[...why].join(', ')}`);
    Econ.startProg(T, 'infra', 'national'); Econ.startProg(T, 'farm', 'national'); ok(Econ.canProg(T, 'tourism', 'national').why === '3 programmes are running already', 'the fourth programme: ' + Econ.canProg(T, 'tourism', 'national').why);
    start('TUR', 7); Econ.startProg(T, 'industry', 'national'); ok(!Econ.canProg(T, 'industry', 'region', ist).ok && Econ.canProg(T, 'infra', 'region', ist).ok, 'a national programme covers the same kind in a region, not another kind');
    const city = M.playable.filter(h => G.owner[h] === T && M.terrain[h] === 5), field = M.playable.find(h => G.owner[h] === T && M.terrain[h] !== 5); ok(Econ.canProject(T, 'univ', field).why === 'Only in a city' && Econ.canProject(T, 'univ', city[0]).ok, 'university only in a city');
    for (let i = 0; i < 10; i++) Econ.projectDone(T, 'univ', city[i]); ok(Econ.canProject(T, 'univ', city[0]).why === 'Already a university' && Econ.canProject(T, 'univ', city[11]).why === '10 of 10 built', `one in a place, ten in the country. Button: ${Econ.projText(T, 'univ', city[11])}`); }

  console.log('-- BUG-52 programmes give what they promise');
  { const gain = (t, s, a) => { start('TUR', 7); const hs = M.playable.filter(h => G.owner[h] === T && (s === 'national' || (s === 'region' ? M.region[h] === a : M.district[h] === a))), v = () => hs.reduce((x, h) => x + M.out[h] * G.hm[h], 0), v0 = v(), p = Econ.startProg(T, t, s, a); for (let i = 0; i < p.total; i++) Econ.applyProg(T, p); return { p, y: (v() / v0 - 1) * 100, sum: p.cost * p.total / 12, e: (E().eBoost || 0) * M.countries[T].w.meta.eDemand, w: p.w }; };
    const ank = region(T, 'Ankara'), dA = M.district[M.countries[T].cap]; const a = gain('infra', 'national'), b = gain('infra', 'region', ank), c = gain('infra', 'district', dA); is('infrastructure, country, % output', 1.4, a.y, 0.15); is('Ankara region', 4.6, b.y, 0.3); is('Ankara district', 7.2, c.y, 0.5); is('cost of the country, $ bn a year', 39, a.p.cost, 2);
    const e = gain('energy', 'district', dA), f = gain('energy', 'national'); is('energy, Ankara district, units', 14, e.e, 1); is('for $ bn in all', 3.1, e.sum, 0.3); is('energy, country, units', 43, f.e, 2); is('for $ bn in all', 9.3, f.sum, 0.6); ok(e.y === 0 && e.w === 0, 'power plants change no output, calm nobody and integrate nothing');
    start('TUR', 7); const bal = E().eBal; E().eBoost = 0.1; toFirst(); is('own energy +10% of demand, units', 0.1 * M.countries[T].w.meta.eDemand, E().eBal - bal, 6); const i = gain('industry', 'region', region(T, 'Hakkâri')); ok(i.w < 0.4 && i.p.cost < 0.2, `a place that does not suit costs little ($${(i.p.cost).toFixed(2)} bn a year) and calms ${Math.round(i.w * 8)} instead of 8`);
    const h = b.p.hexes[0]; G.hm[h] = 2; Econ.applyProg(T, b.p); ok(G.hm[h] === 2, 'a programme never lowers a hex with a mine'); }

  console.log('-- BUG-11 mines');
  { start('TUR', 7); const own = M.playable.filter(h => G.owner[h] === T), res = own.filter(h => Econ.canProject(T, 'mine', h).ok), rich = [...own].sort((a, b) => M.out[b] - M.out[a]); is('hexes with a resource', 73 / STEP ** 2, res.length, 3); ok(Econ.canProject(T, 'mine', own.find(h => !res.includes(h))).why === 'No resource here', 'elsewhere: No resource here');
    const val = h => M.out[h] * G.hm[h] * E().cal * E().prod; let most = 0; const price = Econ.projectCost(T, 'mine'); for (const h of res) { const v = val(h); Econ.projectDone(T, 'mine', h); most = Math.max(most, val(h) - v); } ok(most <= price * 1.001, `the best mine adds $${most.toFixed(2)} bn a year, its price is $${price.toFixed(2)} bn`); ok(Econ.canProject(T, 'mine', res[0]).why === 'Already a mine', 'one in a hex'); start('TUR', 7); console.log('   button: ' + Econ.projText(T, 'mine', res[0])); }

  console.log('-- BUG-55 production sliders');
  { start('TUR', 7); Econ2.setLine(T, 'exp', 0.8); const L = E().lines, r = o => ['mil', 'cons', 'exp'].map(k => Math.round(o[k] * 100)).join(' / '); ok(r(L) === '5 / 15 / 80', `15 / 55 / 30, export to 80: ${r(L)}`); let good = true; for (const k in LINES) for (const v of [0.05, 0.3, 0.5, 0.8]) { Econ2.setLine(T, k, v); const l = E().lines, s = l.mil + l.cons + l.exp; if (!near(l[k], v, 1e-9) || !near(s, 1, 1e-9) || Math.min(l.mil, l.cons, l.exp) < 0.05 - 1e-9) good = false; } ok(good, 'every slider stays at 5, 30, 50, 80; the sum is 100, nothing below 5');
    const part1 = () => Soc.stabParts(T).find(x => x[0] === 'Too few consumer goods')[1]; E().lines = { mil: 0.05, cons: 0.15, exp: 0.8 }; is('consumer goods at 15%: stability', -3, part1()); E().lines = { mil: 0.15, cons: 0.55, exp: 0.3 }; is('at 55%', 0, part1() + 0); const g = v => { E().lines = { mil: 0.15, cons: 0.85 - v, exp: v }; return Econ2.growthAdj(T); }; ok(near((g(0.8) - g(0.5)) / (g(0.5) - g(0.3)), 0.45, 0.01), `export above 50%: a point brings 30% of a point below it`); }
  line(fs.existsSync(path.join(dir, 'ui5.js')) ? 'ui5.js' : 'ui3.js', /setLine\((G\.player|P)/, 'the screen uses the new slider rule');

  console.log('-- welfare, decision 3 of the CEO');
  for (const [d, want] of [[-3, -2.4], [-5, -5], [-8, -8.9], [-10, -12.5], [-19, -28.7], [5, 2], [10, 4]]) is(`${d > 0 ? '+' : ''}${d} points of GDP: stability target`, want, Welfare.stab({ wel0: 22, wel: 22 + d }));
  { start('TUR', 7); E().wel = E().wel0 - 5; days(365 * 2); const m = base.l[23]; ok(S().stab < m.stab - 2 && S().stab > m.stab - 17, `welfare −5 points for two years: stability ${f1(S().stab)}, without ${f1(m.stab)}`); }

  console.log('-- BUG-21 reserve, BUG-2 food price');
  { start('TUR', 7); E().debt = 0; E().tax = E().tax0 + 10; E().wel = E().wel0 - 4; toFirst(); ok(E().debt < -5, `debt 0 and a surplus of $${Math.round(E().last.balance)} bn a year: a month later ${Econ.debtText(T)}`); is('and no interest on it', 0, (toFirst(), E().last.interest)); const d = E().debt; earn(T, 0.01); ok(E().debt < d, 'money from a card goes into it too');
    is('quiet world, food price after 3 years', 0.95, base.l[35].food, 0.08); start('TUR', 7); G.world.f0 *= 1 / 0.95; const p = []; for (let m = 0; m < 24; m++) { toFirst(); p.push(G.world.fPrice); } is('5% less food in the world, price after two years', 1.13, p[23], 0.04); ok(p[0] < p[11] && p[11] < p[23] + 0.03, `it moves slowly: ${p[0].toFixed(3)}, ${p[11].toFixed(3)}, ${p[23].toFixed(3)}`);
    start('TUR', 7); const f = G.world.fPrice; G.ev.cd = {}; Events.fire(GR, EVI.drought, 'x'); is('a drought anywhere', 0.1, G.world.fPrice - f, 1e-9); Events.fire(GR, EVI.harvest, 'y'); is('a record harvest after it', 0.05, G.world.fPrice - f, 1e-9); }
  line('peace.js', /t\.debt -= r\.amt \/ 12/, 'reparations received can become a reserve'); line('ui2.js', /debtText/, 'the Economy page says reserve'); line('ui2.js', /G\.world\.fPrice/, 'the Trade row shows the food price');

  console.log('-- BUG-13 national plans');
  { const ramp = (l, d = 720) => { start('TUR', 7); Econ.setPlans(T, l); for (const p of E().plans) p.start = G.day - d; }; const en = c => { start(M.countries[c].a3, 7); const a = G.ec[c].eBal; Econ.setPlans(c, ['energy']); G.ec[c].plans[0].start = G.day - 720; toFirst(); return G.ec[c].eBal - a; }; is('energy plan, Türkiye, units', 63, en(T), 6); is('Germany', 177, en(DE), 15);
    ramp([]); toFirst(); const f0 = E().fS, tr = Econ.trend(T); ramp(['industry']); const cost = Econ.startProg(T, 'industry', 'national').cost; toFirst(); is('industrialisation: food, %', -5, (E().fS / f0 - 1) * 100, 0.1); ramp([]); is('industry programmes, %', -20, (cost / Econ.startProg(T, 'industry', 'national').cost - 1) * 100, 0.1);
    for (const [d, want] of [[700, 0], [1080, 0.2], [1440, 0.4]]) { ramp([], 0); const t = Econ.trend(T); Econ.setPlans(T, ['education']); E().plans[0].start = G.day - d; is(`education plan, day ${d}: growth`, want, Econ.trend(T) - t, 0.01); }
    start('TUR', 7); const nb = Pol.neighbours(T), a = nb.map(n => Pol.rel(T, n)); Econ.setPlans(T, ['military']); ok(nb.every((n, i) => Pol.rel(T, n) === a[i] - 5), `military build-up: ${nb.length} neighbours −5`); const s = Econ.energySellers(T), b = s.map(n => Pol.rel(T, n)); Econ.setPlans(T, ['military', 'energy']); ok(s.length === 3 && s.every((n, i) => Pol.rel(T, n) === Math.max(-100, b[i] - 5)), `energy plan: ${s.map(cname).join(', ')} −5`); }

  console.log('-- BUG-17 research, points a month');
  // since 5.2 points come from research money and scientists: 11 x ($bn a year)^0.38 x scientists
  { start('TUR', 7); let last = 0; for (const k of ['MNE', 'EST', 'SRB', 'GRC', 'TUR', 'DEU']) { const c = cidx(k), e = G.ec[c]; e.tech = []; e.univ = 0; const pl = e.plans; e.plans = []; const $ = e.gdp * (e.rnd + Learn.firms(c, e)) / 100, r = Learn.rate(c), tec = Parties.has(c, 'Technocrat') ? 1.05 : 1; is(cname(c), 11 * Math.pow($, 0.38) * e.sci * tec, r, 0.01); ok(r > 1 && r < 100, `   ${f1(r)} points for $${$.toFixed(2)} bn`); e.plans = pl; } }

  console.log('-- BUG-54 cards');
  { start('GRC', 7); const c = GR; G.units = G.units.filter(u => u.c !== c); rebuildIndex(); const bor = borderHexes(landLists('owner'), c).slice(), inner = ownHexes(c).filter(h => !bor.includes(h)); Local.build(); const m0 = LOCALMOD.slice(); Tale.choose(c, 'borders', 'gates', 1, -1); Local.build(); ok(bor.length > 3 && bor.every(h => LOCALMOD[h] === m0[h] - 5) && inner.every(h => LOCALMOD[h] === m0[h]), `border posts: target −5 in ${bor.length} border hexes, nowhere else`); G.day += 731; Local.build(); ok(bor.every(h => LOCALMOD[h] === m0[h]), 'over after two years');
    const go = card => { start('GRC', 7); if (card) Tale.choose(c, 'shield', 'base', 0, -1); const o = []; for (let m = 0; m < 62; m++) { G.ec[c].last = {}; Econ.monthly(); o.push([G.ec[c].equip, G.ec[c].last.extra / G.ec[c].gdp * 100]); } return o; }, a = go(0), b = go(1); is('empty base: equipment, points more after a year', 5, (b[12][0] - a[12][0]) * 100, 0.6); is('and after four years', 5, (b[48][0] - a[48][0]) * 100, 0.6); is('months it is in the budget with 0.1% of GDP', 60, b.filter(x => near(x[1], 0.1, 1e-9)).length, 0); }

  console.log('-- BUG-56 nothing below zero');
  { start('TUR', 7); stab(T, -500); is('stability after −500', 0, S().stab); S().stab = -40; G.pol[T].legit = -30; S().warSup = 130; Soc.limits(); ok(S().stab === 0 && G.pol[T].legit === 0 && S().warSup === 100, 'the daily limit repairs stability, legitimacy and war support'); const src = ['econ', 'economy2', 'society', 'society2', 'local', 'events', 'events2', 'politics2', 'regimes', 'ops'].filter(f => has(f + '.js', /stab -= /)); ok(!src.length, 'no line in the files of this package subtracts without the limit' + (src.length ? ': ' + src : '')); }
  line('nation.js', /Soc\.limits\(\)/, 'the limit runs every day');

  console.log('-- BUG-1 technologies');
  is('professional training: experience', 0.25, TECHI.edu2.fx.exp); line('sim.js', /exp: G\.ec \? techFx\(ci, 'exp'\)/, 'new brigades start with it'); line('sim.js', /Math\.max\(0\.05, G\.ec \? techFx\(u\.c, 'exp'\)/, 'replacements too'); line('ui.js', /techFx\([^)]*'sea'\)|Sea\.|sea[A-Z]\w*\(/, 'sea lift: 520 km a day');
  if (has('sim.js', /techFx\(ci, 'exp'\)/)) { start('TUR', 7); E().tech.push('edu2'); const n = G.nextId; G.cs[T].queue = [{ t: 'infantry', left: 1, total: 45 }]; real(2); const u = G.units.find(x => x.id >= n && x.c === T); is('a new brigade, experience in %', 25, u.exp * 100, 0.1); }

  console.log('-- BUG-9, BUG-37, BUG-48');
  { start('DEU', 7); G.rank = { [DE]: 4 }; const sum = c => Soc.stabParts(c).reduce((a, x) => a + x[1], 0), a = sum(DE); G.rank[DE] = 5; is('great power: stability target', 5, a - sum(DE)); }
  { start('TUR', 7); const cs = G.cs[T], up = S().law, down = up - 1; cs.mp = 0; const got = []; for (const to of [down, up, down, up]) { Soc.setLaw(T, to); got.push(Math.round(cs.mp)); } ok(got.every(v => v === 0) && !cs.owe, `law down, up, down, up with an empty pool: ${got.join(', ')} men`); cs.mp = 12000; console.log('   button down: ' + Soc.lawText(T, down)); Soc.setLaw(T, down); console.log('   button up: ' + Soc.lawText(T, up)); const o = cs.owe; Soc.setLaw(T, up); is('12,000 men in the pool, down and up', 12000, cs.mp, 1); cs.owe = 1000000; for (let m = 0; m < 12; m++) Soc.monthly(); is('men owed fall by 5% a year', 950000, cs.owe, 10); ok(o > 100000, 'before that ' + Math.round(o) + ' were owed'); }
  { start('TUR', 7); const p = G.pol[T], r = region(T, 'Hakkâri'), cost = (reg, f, get) => { p.regime = reg; const a = get(); f(); return get() - a; }, leg = () => p.legit; p.legit = 80;
    for (const [reg, w] of [['democracy', -3], ['hybrid', -3], ['autocracy', -1], ['onepartyR', -1], ['onepartyL', -1], ['junta', -3]]) is(`arrests, ${reg}: legitimacy`, w, cost(reg, () => LOCAL.arrests.done(T, r), leg)); const full = cost('hybrid', () => Soc.setOhal(T, true), leg); is('state of emergency, autocracy against hybrid', 0.5, cost('autocracy', () => Soc.setOhal(T, true), leg) / full, 1e-6);
    S().law = 1; S().stab = 80; is('stricter law, democracy: stability', -4, cost('democracy', () => Soc.setLaw(T, 2), () => S().stab)); S().law = 1; is('one-party state', -2, cost('onepartyR', () => Soc.setLaw(T, 2), () => S().stab)); const w0 = S().warSup = 40; p.regime = 'democracy'; Regime.set(T, 'junta', ''); is('a junta takes power: war support', 10, S().warSup - w0);
    start('TUR', 7); const hasT = Parties.has.bind(Parties); let on = null; Parties.has = (c, t) => c === T ? t === on : hasT(c, t); const r0 = Learn.rate(T); on = 'Technocrat'; is('technocrat: research, %', 5, (Learn.rate(T) / r0 - 1) * 100, 1e-6); on = null; const run = k => { start('TUR', 7); on = k; for (const g of G.goals) g.x = 0; for (let m = 0; m < 24; m++) Parties.monthly(); return S().grpMod ? S().grpMod[6] || 0 : 0; }, u0 = run(null), u1 = run('Reformer'); ok(u1 - u0 > 2 && u1 - u0 < 6, `reformer: urban professionals +0.2 a month, ${f1(u1 - u0)} in two years`); Parties.has = hasT; }
  line('politics.js', /0\.006/, 'a trade deal between two democracies gives 0.6%'); line('world2.js', /\+5 stability/, 'the text about great powers'); line('ui2.js', /'hybrid' \? 3 : 6/, 'media pressure in a hybrid regime');

  console.log('-- faults of package 1');
  { const run = mode => { start('TUR', 7); for (let i = 0; i < 365; i++) { const nd = dateOf(G.day + 1).getUTCDate(); if (mode === 'steady' ? !i : mode && nd === 1) { Econ2.setLine(T, 'mil', 0.05); Econ2.setLine(T, 'exp', 0.6); } if (mode === 'trick' && nd === 2) Econ2.setLine(T, 'mil', 0.8); light(); } return [E().gdp, S().stab, E().equip, S().grp[2], E().infl, E().unemp]; };
    const a = run('steady'), b = run('trick'); ok(a.every((v, i) => v === b[i]), `F3 sliders moved twice a month bring the same as left alone: output ${f1(b[0])} and ${f1(a[0])}, stability ${f1(b[1])} and ${f1(a[1])}, equipment ${f1(b[2] * 100)} and ${f1(a[2] * 100)}`); }
  { const PL = cidx('POL'); start('POL', 7); let top = 0; for (const t of ['industry', 'farm', 'tourism', 'infra']) for (const a of new Set(ownHexes(PL).map(h => M.district[h]))) { G.ec[PL].progs = []; G.hm.fill(1); const p = Econ.startProg(PL, t, 'district', a); if (!p) continue; for (let i = 0; i < p.total; i++) Econ.applyProg(PL, p); const v = p.hexes.reduce((x, h) => x + M.out[h], 0); top = Math.max(top, p.hexes.reduce((x, h) => x + M.out[h] * G.hm[h], 0) / v - 1); } ok(top <= 0.2225, `F8 no programme in a district gives more than promised: best +${f1(top * 100)}% (20%, a little more because each month builds on the last)`); }
  { const EE = cidx('EST'); start('EST', 7); const e = G.ec[EE]; e.debt = e.gdp * 40; let top = 0; for (let y = 0; y < 30; y++) { days(365); top = Math.max(top, e.last.rate); } ok(Number.isFinite(e.debt) && top <= e.rate + 17.5, `F12 a debt of 4,000% of GDP: the rate stops at ${f1(top)}%, after 30 years the debt is ${Math.round(e.debt / e.gdp)} times GDP`); }
  { start('DEU', 7); toFirst(); const L = G.ec[DE].last, own = G.dip.aid.filter(a => a.f === DE).reduce((x, a) => x + a.amt, 0), sum = k => G.ec.reduce((x, e) => x + (e ? e[k] : 0), 0); is('aid costs the giver, $ bn a year', own, L.aidOut); is('what is paid is what arrives', G.dip.aid.reduce((x, a) => x + a.amt, 0), sum('aidIn') + sum('armsIn'), 1e-9); is('the budget adds up', L.revenue + L.aid + L.printed - L.spend, L.balance);
    start('DEU', 7); ok(G.ec.every((e, c) => !e || !M.countries[c].hexes || c === cidx('UKR') || Math.abs(-e.last.balance / e.gdp * 100 - M.countries[c].w.deficit) < 1.2 || M.countries[c].w.gdp < 5), 'the first deficit is the one of the country file (aid on top for Ukraine)');
    start('TUR', 7); Soc.setOhal(T, true); const l = []; for (let i = 0; i < 5; i++) { const q = G.pol[T].legit; toFirst(); l.push(G.pol[T].legit - q - (60 - q) * 0.03); } ok(l.every(v => near(v, -1, 1e-9)), `a state of emergency takes 1 legitimacy a month: ${l.map(f1).join(', ')}`); }

  console.log('-- old saves');
  { start('TUR', 7); real(45); const e = E(), so = S(); so.mobil = 7; e.prod *= 0.97; G.cs[T].queue = [{ t: 'infantry', left: 12, total: 30 }]; Econ.monthly(); const g = e.gdp, tr = e.trend; for (const x of G.ec) if (x) { x.growth = x.trend; delete x.hist; delete x.trend; } delete G.world.f0; G.rv = []; G = deserialize(serialize()); afterLoad();
    const n = E(); ok(near(n.gdp, g, 1e-9) && near(n.growth, tr, 1e-9) && n.hist.length === 12, 'nothing on the screen jumps, the memory of growth is filled'); ok(Timed.find('reserves', T) && G.cs[T].queue[0].r === 1, 'a running call-up ends and its brigades come together'); Econ.monthly(); is('output a month later, %', 100, n.gdp / g * 100, 1); is('growth a month later', tr, n.growth, 0.8); }
  { start('TUR', 7); real(60); const bad = badNumbers(G); ok(!bad.length, 'no broken numbers' + (bad.length ? ': ' + bad.join(' ') : '')); }
  console.log(`errors ${seen.errors.length + seen.cardErrors.length}`, [...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3), `${Math.round((Date.now() - t0) / 1000)} s`);
})();
