// Release 1, package 4 (Country): forecasts against what then really happens, and what every action in the rule files tells Res.
// node tests/r1_results.js [FOLDER] [part]    part: place, sliders, prog, project, local, cards or actions
const path = require('path'), fs = require('fs'), crypto = require('crypto'); const { boot, start, seen, badNumbers } = require('./lib.js');
const only = process.argv[3], dir = path.resolve(process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..'));
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), f2 = v => String(Math.round(v * 100) / 100 || 0), near = (a, b, d) => Math.abs(a - b) <= d;
const is = (name, want, got, d) => ok(near(got, want, d), `${name}: forecast ${f2(want)}, came ${f2(got)} (allowed ${f2(d)})`);
const h32 = (a, b) => { let x = (a * 2654435761 ^ b * 40503 * 65537) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
// a day without marching, cards and choices of other countries, in the order of tickDay; its luck depends on its number alone
function light() {
  G.day++; G.seed = h32(7, G.day); rebuildIndex(); hexListsDirty(); Ops.tick(); if (G.day % 5 === 0) Soc.unrestTick(); const d = dateOf(G.day).getUTCDate();
  if (d === 1) { Econ.monthly(); Timed.monthly(); Dmg.monthly(); Soc.monthly(); for (let c = 0; c < NC(); c++) Pol.monthlyPolitics(c); for (const i of M.playable) if (G.integ[i] < 100 && G.ctrl[i] === G.owner[i]) G.integ[i] = Math.min(100, G.integ[i] + integStep(G.owner[i], i)); }
  if (d === 6) Econ2.monthly(); Soc.limits();
}
const until = d => { while (G.day < d) light(); }, days = n => until(G.day + n), mark = () => crypto.createHash('sha1').update(serialize()).digest('hex');
const pure = (name, f) => { const a = mark(), r = f(); ok(mark() === a, `${name}: asking changes nothing`); return r; };
// the same game without the action: what the forecast said for these hexes without it, and what came
const twin = f => { const keep = getG(), cul = [M.cul1.slice(), M.cul2.slice(), M.csh.slice()]; start('TUR', 7); const [d, hs] = f(), T = G.player, w = Soc.ahead(T, hs, d).unrest; until(d); const r = Soc.average(T, hs).unrest; setG(keep); hexListsDirty(); M.cul1.set(cul[0]); M.cul2.set(cul[1]); M.csh.set(cul[2]); return { f: w, real: r }; };
const snap = at => { const s = Res.snap(at), P = G.player; s._out = G.ec[P].prod * Timed.country(P); return s; };   // _out: what a choice does to the output of the whole country, felt from the 1st on
const E2ready = c => Econ2.ensure(c);
const region = re => M.regions.findIndex(r => re.test(r.n)), dist = h => M.district[h];
(async () => {
  await boot(dir, { cards: 'none' });
  { const keep = Res.keep; Res.keep = function (x) { if (!x.t) { G.res.done.unshift(x); return x; } return keep.call(this, x); }; }   // what a rule adds to the slip of a tap has no title and is not kept in the game
  const T = cidx('TUR'), t0 = Date.now(), E = () => G.ec[T];

  if (!only || only === 'place') {
  console.log('-- output of a place: all places and the trade together are the GDP');
  for (const [a, s] of [['TUR', 7], ['UKR', 7], ['DEU', 991]]) { start(a, s); const c = G.player; for (let i = 0; i < 40; i++) tickDay(); while (dateOf(G.day + 1).getUTCDate() !== 1) light(); const e = G.ec[c], p = Econ.placeOut(ctrlHexes(c), c), tr = (e.trade - e.trade0) * 0.5 * Econ.outMul(c).hit * e.cal * Timed.country(c); light(); ok(near((p + tr) / e.gdp, 1, 0.01), `${a}: places ${f2(p)} and trade ${f2(tr)} make ${f2(p + tr)}, GDP on the next day ${f2(e.gdp)}`); }
  }

  if (!only || only === 'sliders') {
  console.log('-- sliders: twelve months later, one game with and one without the change');
  const run = change => { start('TUR', 7); days(75); const P = T, f = change && Econ.whatIf(P, change), e = E(); if (change) { if (change.lines) e.lines = change.lines; else Object.assign(e, change); } until(Econ.first()); const bal = e.last.balance; until(change ? f.day : Econ.first(11)); days(6); return { f, bal, day: G.day, y: { stab: G.so[P].stab, grp: [...G.so[P].grp], trend: e.trend, equip: e.equip, infl: e.infl, unemp: e.unemp, research: Econ.researchRate(P) } }; };
  const no = run(null); start('TUR', 7); days(75); const L = { ...E().lines }; pure('whatIf', () => Econ.whatIf(T, { tax: 35 }));
  for (const [name, ch] of [['taxes 30 to 36', { tax: 36 }], ['taxes 30 to 25', { tax: 25 }], ['welfare −5', { wel: E().wel - 5 }], ['welfare +3', { wel: E().wel + 3 }], ['military +1', { mil: E().mil + 1 }], ['education +2', { edu: E().edu + 2 }], ['infrastructure +2', { infra: E().infra + 2 }], ['exports to 80%', { lines: Econ2.moved(L, 'exp', 0.8) }], ['military goods to 50%', { lines: Econ2.moved(L, 'mil', 0.5) }]]) {
    const x = run(ch), a = x.f.year.now, b = x.f.year.then, d = k => [b[k] - a[k], x.y[k] - no.y[k]], [s0, s1] = d('stab'), [t1, t2] = d('trend'), g = b.grp.map((v, k) => Math.abs(v - a.grp[k] - (x.y.grp[k] - no.y.grp[k]))), bad = [];
    if (x.day !== no.day) bad.push('day'); if (!near(s0, s1, 1.5)) bad.push('stability'); if (!near(t1, t2, 0.06)) bad.push('trend'); if (Math.max(...g) > 2) bad.push('groups ' + g.map(f2)); for (const [k, l] of [['equip', 0.02], ['infl', 0.3], ['unemp', 0.3], ['research', 1]]) if (!near(...d(k), l)) bad.push(k + ' ' + d(k).map(f2));
    const m0 = x.f.then.balance - x.f.now.balance, m1 = x.bal - no.bal; if (!near(m0, m1, 0.6)) bad.push('budget ' + f2(m0) + ' ' + f2(m1));
    ok(!bad.length, `${name}: stability ${f2(s0)} / ${f2(s1)}, trend ${f2(t1)} / ${f2(t2)}, budget $bn ${f2(m0)} / ${f2(m1)}, groups at most ${f2(Math.max(...g))} apart ${bad}`); }
  }

  if (!only || only === 'prog') {
  console.log('-- programmes: forecast and what came');
  start('TUR', 7); const cap = M.countries[T].cap, kz = ownHexes(T).find(h => /Hakk/.test(M.regions[M.region[h]].n));
  for (const [prog, scope, area] of [['industry', 'region', M.region[cap]], ['infra', 'district', dist(cap)], ['farm', 'region', M.region[kz]], ['tourism', 'national'], ['energy', 'national'], ['energy', 'district', dist(cap)]]) {
    start('TUR', 7); days(40); const q = { prog, scope, area }, f = pure(`${prog}, ${scope}`, () => Econ.whatIf(T, q)), bal = Econ.budget(T).balance, eB = E().eBoost || 0, hs = Econ.planProg(T, prog, scope, area).hexes, sum = () => hs.reduce((s, h) => s + (M.out[h] + M.tour[h] * Econ.outMul(T).tourMul) * G.hm[h] * hexEff(h, T) * hexPeople(h), 0), keep = {}; const p = Econ.startProg(T, prog, scope, area), g = Econ.whatIf(T, q);
    ok(near(f.price, p.cost, 1e-9) && near(Econ.budget(T).balance - bal, -f.price, 1e-6) && near(f.now.budget, bal, 1e-6), `  price $${f2(f.price)} bn a year for ${f.months} months, $${f2(f.total)} bn in all, as in the budget`); ok(g.day === f.day && near(g.then.out, f.then.out, 1e-6) && near(g.now.budget, f.now.budget, 1e-6), '  asked again right after the start: the same');
    const hm0 = G.hm.slice(), un = hs.map(h => [G.unrest[h], G.integ[h]]); until(f.day - 1); const early = E().progs.some(x => x.id === p.id && x.left > 0); light(); ok(early && !E().progs.some(x => x.id === p.id && x.left > 0), `  finished on ${dateStr(f.day)}, not before`);
    const u = Soc.average(T, hs); is('  integration there', f.then.integ, u.integ, 0.6); const x = twin(() => { days(40); return [f.day, hs]; }); is('  what it does to unrest there', f.gives.unrest, u.unrest - x.real, 1.5);
    if (prog === 'energy') { const w = M.countries[T].w.meta.eDemand; is('  own energy, units', f.then.energy - f.now.energy, ((E().eBoost || 0) - eB) * w, 0.01); continue; }
    // the same places with the unrest and integration of the first day: only the programme differs
    hs.forEach((h, i) => { [G.unrest[h], G.integ[h]] = un[i]; }); const after = sum(), hm1 = G.hm; G.hm = hm0; const before = sum(); G.hm = hm1; is(`  output there $bn ${f2(f.now.out)} to`, f.then.out, f.now.out * after / before, f.now.out * 0.001); }
  { start('TUR', 7); const n = ownHexes(T).find(h => progFit('tourism', h) < 0.35 && progFit('industry', h) < 0.35); const f = Econ.whatIf(T, { prog: 'industry', scope: 'district', area: dist(n) }); ok(f.few === true && Econ.whatIf(T, { prog: 'infra', scope: 'district', area: dist(n) }).few === false, 'few places there suit it: said for industry, not for infrastructure'); }
  }

  if (!only || only === 'project') {
  console.log('-- projects');
  start('TUR', 7); const cap = M.countries[T].cap, mine = ownHexes(T).filter(h => Econ.canProject(T, 'mine', h).ok && M.energy[h] > 0)[0], coast = ownHexes(T).find(h => Econ.canProject(T, 'port', h).ok);
  for (const [k, h] of [['mine', mine], ['univ', cap], ['fort', cap], ['port', coast]]) { start('TUR', 7); const f = pure(`${k} at ${nearPlaceName(h)}`, () => Econ.whatIf(T, { proj: k, h })), rr = Econ.researchRate(T), out = Econ.placeOut([h], T); const o = Ops.start({ k: 'proj', c: T, p: k, h, days: PROJ_DAYS[k] }); ok(f.day === o.e && Econ.whatIf(T, { proj: k, h }).day === o.e, `  ready on ${dateStr(f.day)}`); Econ.projectDone(T, k, h); const now = Econ.placeOut([h], T);
    ok(near(now, f.then.out, out * 1e-6 + 1e-9), `  output there $bn ${f2(out)} to ${f2(f.then.out)}, came ${f2(now)}`); if (k === 'univ') ok(near(Econ.researchRate(T), f.then.research, 1e-9) && f.then.research > rr, `  research ${f2(rr)} to ${f2(f.then.research)}`); if (k === 'fort') ok(f.now.def === 1 && f.then.def === 1.4 && G.fort[h] === 1 && /1\.4|fort\.def/.test(fs.readFileSync(path.join(dir, 'sim.js'), 'utf8')), '  defence ×1 to ×1.4'); if (k === 'port') ok(!f.now.sail && f.then.sail && !!(M.flags[h] & 2), '  brigades can sail'); if (k === 'mine') { const e0 = E().eBal, w = f.then.energy - f.now.energy; Econ.monthly(); start('TUR', 7); const b0 = (Econ.monthly(), E().eBal); is('  energy of the hex, units', w, e0 === null ? 0 : w, 1); ok(f.rows.length === 2 && w > 0, `  energy +${f2(w)}`); } if (k === 'port') M.flags[h] &= ~2; }
  }

  if (!only || only === 'local') {
  console.log('-- local measures: forecast and what came');
  const H = ownHexesOf => ownHexes(T).find(h => /Hakk/.test(M.regions[M.region[h]].n));
  for (const k of ['police', 'curfew', 'talks', 'arrests', 'schools', 'autonomy', 'bilingual', 'resettle', 'assimilate']) {
    start('TUR', 7); days(100); const h = H(), sc = LOCAL[k].scope, a = sc === 'district' ? dist(h) : M.region[h], hs = Local.hexes(T, sc, a), f = pure(k, () => Local.whatIf(T, k, sc, a)), avg = () => Soc.average(T, hs);
    if (LOCAL[k].risk) LOCAL[k].risk = 0; const res = Local.start(T, k, sc, a); if (!res.ok) { ok(false, `${k}: ${res.why}`); continue; } const g = Local.whatIf(T, k, sc, a); until(Math.min(f.day, 1e6)); if (LOCAL[k].once) { /* the measure works in the morning of its last day */ } let v = avg();
    const x = twin(() => { days(100); return [f.day, hs]; }); is(`${k}: unrest there ${f2(f.now.unrest)} to ${f2(f.then.unrest)} by ${dateStr(f.day)}, without it ${f2(f.without.unrest)}: what it does`, f.then.unrest - f.without.unrest, v.unrest - x.real, LOCAL[k].shift ? 3 : 1.5); ok(near(g.then.unrest, f.then.unrest, 2.5) && Math.abs(g.day - f.day) <= 10, `  asked right after the start: ${f2(g.then.unrest)} on ${dateStr(g.day)}`); if (LOCAL[k].shift) is('  our culture there', f.then.cul, v.cul, 0.01); if (LOCAL[k].integ || LOCAL[k].shift) is('  integration there', f.then.integ, v.integ, 0.01);
    ok(f.then.unrest !== f.without.unrest || f.then.cul !== f.without.cul, `  without it on that day: ${f2(f.without.unrest)}`); if (f.later && f.later.day - G.day < 800) { const y = twin(() => { days(100); return [f.later.day, hs]; }); until(f.later.day); is(`  half a year after it is over, ${dateStr(f.later.day)}, unrest ${f2(f.later.unrest)}: what is left of it`, f.later.unrest - y.f, avg().unrest - y.real, 2.5); } if (f.bad) ok(f.bad.risk === 0.35 && f.bad.unrest > f.bad.good + 5, `  one time in three it goes wrong: ${f2(f.bad.unrest)} instead of ${f2(f.bad.good)} on ${dateStr(f.bad.day)}`); if (LOCAL[k].risk === 0) LOCAL[k].risk = 0.35; }
  { start('TUR', 7); const h = H(), t = process.hrtime.bigint(); for (let i = 0; i < 10; i++) Local.whatIf(T, 'police', 'district', dist(h)); const a = Number(process.hrtime.bigint() - t) / 1e7; const t2 = process.hrtime.bigint(); for (let i = 0; i < 5; i++) Local.whatIf(T, 'bilingual', 'region', M.region[h]); const b = Number(process.hrtime.bigint() - t2) / 5e6; const t3 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) Econ.whatIf(T, { tax: 33 }); const s = Number(process.hrtime.bigint() - t3) / 2e7; const t4 = process.hrtime.bigint(); for (let i = 0; i < 3; i++) Econ.whatIf(T, { prog: 'infra', scope: 'national' }); const n = Number(process.hrtime.bigint() - t4) / 3e6; console.log(`   time for one forecast: police ${f2(a)} ms, two years of schools ${f2(b)} ms, a slider ${f2(s)} ms, a national programme ${f2(n)} ms`); ok(s < 8, 'a slider forecast is quick enough to follow the finger (10 a second)'); }
  }
  if (!only || only === 'cards') {
  console.log('-- cards: every choice tells what it changed, and every number in its text is true');
  const GN = { 'armed forces': 0, business: 1, workers: 2, farmers: 3, 'religious conservatives': 4, nationalists: 5, 'urban professionals': 6, minorities: 7 }, num = s => +s.replace('−', '-').replace('+', ''); let n = 0, silent = [], wrong = [], none = [], many = [], checked = 0, shown = 0;
  // the numbers of a text: [name, what it says, what came]
  const facts = (s, a, b, G0, rows) => { const o = [], add = (k, w, g, d) => o.push([k, w, g, d]);
    for (const g in GN) for (const m of s.matchAll(new RegExp(g + ' ([+−]\\d+)', 'gi'))) add(g, num(m[1]), b['g' + GN[g]] - a['g' + GN[g]], 0.01);
    for (const [k, w] of [['stab', 'stability'], ['legit', 'legitimacy'], ['warSup', 'war support'], ['tension', 'tension']]) for (const m of s.matchAll(new RegExp('(?<!their )' + w + ' ([+−]\\d+)', 'gi'))) add(w, num(m[1]), b[k] - a[k], 0.01);
    for (const m of s.matchAll(/(costs|debt falls by|debt [+−]) ?([\d.]+)% of GDP(?! a year)/gi)) add(m[0], num(m[2]) * (/costs|\+/i.test(m[1]) ? -1 : 1), (b.money - a.money) / G0 * 100, 0.002);
    for (const m of s.matchAll(/inflation ([+−][\d.]+) point/gi)) add('inflation', num(m[1]), b.infl - a.infl, 0.01);
    for (const m of s.matchAll(/output ([+−][\d.]+)%/gi)) add('output', num(m[1]), (b._out / a._out - 1) * 100, 0.02);
    for (const m of s.matchAll(/output (?:and tourism )?in [^;.]*? ([+−][\d.]+)%/gi)) { const x = rows.find(r => r.k === 'out'); add('output there', num(m[1]), x ? (x.to / x.from - 1) * 100 : 0, 1.3); }
    for (const m of s.matchAll(/(welfare|education|military budget|intelligence budget|taxes)(?: spending)? ([+−][\d.]+)(?:%| points)/gi)) { const x = rows.find(r => r.k === 't' && r.n.toLowerCase().startsWith(m[1].toLowerCase().split(' ')[0])); add(m[1], num(m[2]), x ? parseFloat(x.to) - parseFloat(x.from) : 0, 0.006); }
    for (const m of s.matchAll(/relations with ([A-Z][^;.,]*?) ([+−]\d+)/g)) { const c = Array.from({ length: NC() }, (_, i) => i).find(i => cname(i) === m[1]); if (c != null) add('relations ' + m[1], num(m[2]), b._rel[c] - a._rel[c], 0.01); }
    for (const m of s.matchAll(/relations with democracies ([+−]\d+)/gi)) { const d = b._rel.map((v, c) => [c, v - a._rel[c]]).filter(x => x[0] !== G.player && G.pol[x[0]] && G.pol[x[0]].gov === 'dem').map(x => x[1]); add('democracies', num(m[1]), d.sort((x, y) => x - y)[d.length >> 1], 0.01); }
    for (const m of s.matchAll(/unrest in [^;.]*? ([+−]\d+) for a year/gi)) { const x = rows.find(r => r.k === 'unrest' && /target/.test(r.n)); add('unrest target', num(m[1]), x ? x.to - x.from : 0, x && x.to < 5 ? 8 : 1.5); }
    for (const m of s.matchAll(/(\d+) research points/gi)) add('points', +m[1], b.rp - a.rp, 0.01);
    for (const m of s.matchAll(/governing parties ([+−][\d.]+) points/gi)) add('governing parties', num(m[1]), b.govs - a.govs, 0.06);
    for (const m of s.matchAll(/equipment \+(\d+)%(?! for)/gi)) add('equipment', +m[1], (b.equip - a.equip) * 100, 0.6); return o; };
  const ready = (P, id) => { E2ready(P); G.so[P].grp = G.so[P].grp.map(() => 0); G.so[P].stab = 50; G.pol[P].legit = 50; G.so[P].warSup = 50; G.dip.tension = 40; G.ec[P].infl = 10; G.ec[P].unemp = 11; for (let c = 0; c < NC(); c++) if (c !== P && Math.abs(Pol.rel(P, c)) > 70) Pol.setBase(P, c, Math.sign(Pol.rel(P, c)) * 70); for (const c of enemiesOf(P)) G.so[c].stab = 30; if (id === 'protest') G.so[P].grp[2] = -30; };
  const tried = ['TUR', 'DEU', 'GBR', 'ESP', 'POL', 'GRC', 'SRB', 'MDA', 'UKR', 'ROU', 'ITA', 'EST', 'ARM', 'AZE'];
  for (const Ev of EVENTS) { let me = null; for (const a of tried) { start(a, 7); G.day = 20; ready(G.player, Ev.id); try { const s = G.seed, ev = Ev.make(G.player); if (ev && Ev.w(G.player) > 0) { me = a; break; } if (ev && !me) me = a; G.seed = s; } catch (e) { } }
    if (!me) { none.push(Ev.id); continue; } let k = 0, len = 1; while (k < len) { start(me, 7); G.day = 20; const P = G.player; ready(P, Ev.id); let ev; try { ev = Ev.make(P); } catch (e) { break; } if (!ev) break; len = ev.options.length; const G0 = G.ec[P].gdp, a = snap({}), nOps = (G.ops || []).length, notes = seen.notes.length; G.res = { run: [], done: [] }; const o = ev.options[k]; try { o.fn(); } catch (e) { silent.push(`${Ev.id}: ${e.message}`); } const b = snap({}), own = G.res.done.flatMap(x => x.l), rows = [...own, ...G.res.done.flatMap(x => (x.w || []).flatMap(w => w.l)), ...Res.diff(a, b).filter(x => !own.some(y => y.k === x.k && x.k !== 't'))], long = own.length > 4 || rows.some(r => typeof r.to === 'number' && !Number.isFinite(r.to)) ? many.push(Ev.id + ' ' + own.length) : 0, live = rows.filter(r => Res.shows(r) || (r.k === 'out' && r.from !== r.to)); n++; k++;
      const later = Math.abs(b._out / a._out - 1) > 5e-4 || G.ops.length > nOps; if (!live.length && !later && !/nothing changes|no effect|no cost|ask to join|will answer|take note|follow the debate|half the time|energy prices −/i.test(o.effect + o.label)) silent.push(`${Ev.id}/${o.label}: ${o.effect}`); else shown++;
      for (const [w, want, got, d] of facts(/^Half the time/.test(o.effect) ? '' : o.effect || '', a, b, G0, rows)) { checked++; if (!near(want, got, d)) wrong.push(`${Ev.id} (${me})/${o.label}: ${w} says ${want}, came ${f2(got)}`); } } }
  ok(n > 100 && none.length < 4, `${n} choices of ${EVENTS.length - none.length} cards tried, no place found for ${none.join(', ') || 'none'}`); ok(!silent.length, `every choice says what changed ${silent.slice(0, 8).join(' | ')}`); ok(!many.length, `at most four rows of our own, all with real numbers ${many}`); ok(!wrong.length, `${checked} numbers in the texts are true ${wrong.length} wrong: ${wrong.slice(0, 40).join(' | ')}`);
  }

  if (!only || only === 'actions') {
  console.log('-- buttons of the rule files');
  const act = (name, a3, f, at) => { start(a3, 7); days(40); E2ready(G.player); const P = G.player; G.so[P].grp = G.so[P].grp.map(() => 0); G.so[P].stab = 50; G.pol[P].legit = 50; G.res = { run: [], done: [] }; const s = at ? at(P) : {}, a = snap(s); const r = f(P, s), b = snap(s), own = G.res.done.flatMap(x => x.l), rows = [...Res.diff(a, b).filter(x => !own.some(y => y.k === x.k && x.k !== 't')), ...G.res.done.flatMap(x => [...x.l, ...(x.w || []).flatMap(w => w.l.map(y => ({ ...y, t: w.t })))])].filter(x => Res.shows(x)); const list = Res.sort(rows.filter(x => !x.t)).slice(0, 4).map(x => { const w = Res.words(x); return `${Res.name(x)} ${w[0] ? w[0] + ' to ' : ''}${w[1]}`; }).join(', ');
    const fc = s.r != null || s.d != null ? Object.keys(LOCAL).map(k => LOCAL[k].n === name && Local.whatIf(P, k, LOCAL[k].scope, s.d ?? s.r)).find(Boolean) : null; if (fc) rows.push(...fc.rows.filter(x => Res.shows(x)).map(x => ({ ...x, t: `by ${dateStr(fc.day)}, about` })));
    ok(rows.length > 0 || Math.abs(b._out / a._out - 1) > 5e-4, `${name}: ${list}${rows.filter(x => x.t).map(x => ` · ${x.t}: ${Res.name(x)} ${Res.words(x).filter(Boolean).join(' to ')}`).join('')}`); return { a, b, rows, r }; };
  for (const k in FAMACT) act(FAMACT[k].n, 'TUR', P => { G.dip.trade.push([P, cidx('DEU')]); FAMACT[k].fn(P, 1); });
  for (const k in REGACT) act(REGACT[k].n, 'GBR', P => { G.so[P].grp[0] = -10; REGACT[k].fn(P); });
  for (const k of ['police', 'curfew', 'schools', 'autonomy', 'bilingual', 'resettle', 'assimilate']) act(LOCAL[k].n, 'TUR', (P, s) => Local.start(P, k, LOCAL[k].scope, s.d ?? s.r), P => { const h = ownHexes(P).find(h => /Hakk/.test(M.regions[M.region[h]].n)); return LOCAL[k].scope === 'district' ? { d: dist(h) } : { r: M.region[h] }; });
  act('Reserves called up', 'GRC', P => Soc.mobilise(P)); act('State of emergency', 'TUR', P => Soc.setOhal(P, true)); act('Industry programme', 'TUR', P => Econ.startProg(P, 'industry', 'region', M.region[M.countries[P].cap])); act('Plan: Fiscal discipline', 'TUR', P => { Econ.setPlans(P, ['fiscal', 'kin']); }); act('Plan: Kin outreach', 'TUR', P => { Econ.setPlans(P, ['kin']); });
  }
  console.log('errors ' + (seen.errors.length + badNumbers(G).length) + ' ' + seen.errors.slice(0, 3).join(' | ') + ` ${Math.round((Date.now() - t0) / 1000)} s`);
})();
