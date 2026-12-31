// Release 1, package 2 (Country): goals, votes on their date, friendly governments, sanctions and blocs in ops.js, cards that hold for a year,
// open cards made again, and the parts of the monthly round that a forecast may call. Expected, measured, PASS or FAIL.
// node tests/r1_goals.js [FOLDER] [part]    part: votes, hold, friends, sanctions, year, forecast or cards
const path = require('path'), crypto = require('crypto'); const { boot, start, seen, badNumbers } = require('./lib.js');
const only = process.argv[3], dir = process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..');
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), f1 = v => String(Math.round(v * 10) / 10 || 0), near = (a, b, d) => Math.abs(a - b) <= d;
const is = (name, want, got, d = 1e-6) => ok(near(got, want, d), `${name}: expected ${f1(want)}, measured ${f1(got)}`);
const h32 = (a, b) => { let x = (a * 2654435761 ^ b * 40503 * 65537) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
// a day without marching, cards and choices of other countries; its luck depends on its number alone
function light() {
  G.day++; G.seed = h32(7, G.day); rebuildIndex(); hexListsDirty(); Ops.tick(); Goals.tick(); if (G.day % 5 === 0) Soc.unrestTick(); const d = dateOf(G.day).getUTCDate();
  if (d === 1) { Econ.monthly(); Timed.monthly(); Dmg.monthly(); Soc.monthly(); for (let c = 0; c < NC(); c++) Pol.monthlyPolitics(c); }
  if (d === 6) Econ2.monthly(); if (d === 21) Parties.monthly(); Soc.limits();
}
const days = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); light(); } }, toFirst = () => { do light(); while (dateOf(G.day).getUTCDate() !== 1); };
const quiet = () => { G.goals = []; G.goalFirst = 1; G.goalNext = 1e9; }, goal = (k, d, e) => { const g = { k, d: d || GOALS[k].setup(G.player), s: G.day, e: e || G.day + (GOALS[k].days || 365), src: 'sit' }; G.goals.push(g); return g; };
const said = re => seen.notes.filter(x => re.test(x[1])), mark = () => crypto.createHash('sha1').update(serialize()).digest('hex');
const favour = (c, n, share) => { const p = G.pol[c], rest = p.parties.filter(x => x.n !== n); for (const x of p.parties) x.s = x.n === n ? share : (100 - share) / rest.length; Pol.normalise(c); };
const avg = hs => hs.reduce((a, h) => a + G.unrest[h], 0) / hs.length;
(async () => {
  await boot(dir, { cards: 'none' }); const T = cidx('TUR'), E = () => G.ec[T], GR = cidx('GRC'), DE = cidx('DEU'), t0 = Date.now(), lead = c => G.pol[c].parties[G.pol[c].lead].n;

  if (!only || only === 'votes') {
  console.log('-- BUG-18 the vote on its date, the goal judged by the vote');
  { start('TUR', 7); const p = G.pol; let n = 0, bad = 0; const was = p.map(x => x && x.last && x.last.d); const due = p.map(x => x && x.gov !== 'aut' && !x.susp && x.next >= 0 ? x.next : -1);
    for (let i = 0; i < 900; i++) { light(); for (let c = 0; c < NC(); c++) if (due[c] >= 0 && p[c] && G.ec[c] && p[c].last && p[c].last.d !== was[c]) { was[c] = p[c].last.d; n++; if (was[c] !== due[c]) bad++; due[c] = p[c].next; } }
    ok(n > 15 && !bad, `${n} votes in 900 days in all countries, ${bad} not on the date the game named`); }
  for (const [how, share, l0] of [['won', 80], ['missed', 3]]) { start('TUR', 7); quiet(); const p = G.pol[T], me = lead(T); p.next = 75 + 15; const g = goal('election'); p.legit = 50; let end = -1; days(100, () => { if (G.day === 89) { favour(T, me, share); p.legit = 50; } if (end < 0 && !G.goals.includes(g)) end = G.day; });
    ok(p.last.d === 90 && end === 90, `goal ${how} on the day of the vote (${dateStr(90)}), not before: vote on day ${p.last.d}, goal ended on day ${end}`); console.log('   ' + (said(how === 'won' ? /achieved/ : /missed/).at(-1) || [])[1]); ok(said(how === 'won' ? /Goal achieved: Win/ : /Goal missed: Win/).length === 1, `the message says ${how}`); }
  { start('TUR', 7); quiet(); G.pol[T].next = 90; goal('election'); days(30); Regime.set(T, 'junta', 'test'); const l = G.pol[T].legit; Goals.tick(); ok(!G.goals.length && G.pol[T].legit === l && said(/is gone: there is no election/).length === 1, 'no election any more: the goal goes, no reward, no price'); console.log('   ' + said(/is gone/)[0][1]); }
  { start('TUR', 7); quiet(); G.pol[T].next = 200; const g = goal('election'); days(20); G.pol[T].next = 260; light(); ok(g.e === 260 && GOALS.election.text(g.d).includes(dateStr(260)), 'a vote that is moved moves the goal'); G.pol[T].next = 5; light(); ok(G.pol[T].last && G.pol[T].last.d === G.day, 'an old save with a date that has passed: the vote is held the next day'); }
  }

  if (!only || only === 'hold') {
  console.log('-- BUG-47 slider goals must be held for six months');
  const slider = { taxcut: ['tax', -1], welfare: ['wel', 1], milspend: ['mil', 0.5] };
  for (const k in slider) { const [s, v] = slider[k]; start('TUR', 7); quiet(); toFirst(); let g = goal(k); const from = E()[s];
    E()[s] = from + v; days(6); E()[s] = from; light(); ok(G.goals.includes(g) && Goals.progress(g) === 0, `${GOALS[k].n}: six days are not enough`);
    // back only for the day on which the sliders count
    let won = -1; days(300, () => { E()[s] = dateOf(G.day + 1).getUTCDate() === 1 ? from : from + v; if (won < 0 && !G.goals.includes(g)) won = G.day; }); ok(won < 0, '  back on every 1st, when the month is worked out: not won');
    quiet(); G.goalCd = {}; g = goal(k, { from }); E()[s] = from + v; const a = G.day + 1; days(100); ok(near(Goals.progress(g), 99 / 180, 1e-9) && /Held for 99 of 180 days/.test(Goals.due(g)), `  after 100 days: ${Goals.due(g)}`); let end = -1; days(100, () => { if (end < 0 && !G.goals.includes(g)) end = G.day; }); is('  won after days', 180, end - a); }
  { start('TUR', 7); quiet(); toFirst(); const g = goal('welfare'), w = E().wel; days(250); E().wel = w + 1; days(150); ok(G.goals.includes(g) && G.day > g.e, 'reached on day 250 of 365: not missed while it is held'); days(40); ok(!G.goals.includes(g) && said(/achieved: Raise welfare/).length === 1, 'and won after 180 days'); console.log('   ' + said(/Target reached/)[0][1]);
    quiet(); G.goalCd = {}; const g2 = goal('welfare', { from: w + 1 }); E().wel = w + 2; days(20); E().wel = w + 1; light(); console.log('   ' + said(/starts again/).at(-1)[1]); days(360); ok(!G.goals.includes(g2) && said(/missed: Raise welfare/).length === 1, 'never held: missed at the date'); }
  { start('TUR', 7); toFirst(); const L = E().last, ask = b => { L.balance = -b / 100 * E().gdp; return Object.keys(slider).map(k => !!GOALS[k].setup(T)); }; ok(ask(4.1).every(x => !x) && ask(2.9).every(x => x), 'not offered while the deficit is well over 3% of GDP'); }
  { start('TUR', 7); quiet(); E().wel += 4; toFirst(); const g = goal('budget'); console.log('   ' + GOALS.budget.text(g.d)); E().wel -= 5; days(40); E().wel += 4; days(35); ok(G.goals.includes(g) && g.d.since == null, 'Fix the budget: one good month is not enough'); E().wel -= 5; days(220); ok(!G.goals.includes(g) && said(/achieved: Fix the budget/).length === 1, 'six good months are'); }
  { start('TUR', 7); quiet(); toFirst(); const a = goal('welfare'), b = goal('taxcut'); a.e = b.e = G.day + 30; E().wel += 1; SAVE_STEPS.find(s => s.name === 'goals').run(); ok(a.d.since === G.day && b.d.since === null && a.e === G.day + 200 && b.e === G.day + 200, 'older saves: what is reached counts from today, at least 200 days are left'); }
  { let n = 0; for (let s = 1; s <= 6; s++) { start('POL', s); const P = G.player, e = G.ec[P]; let i = 0; days(400, () => { const base = { tax: e.tax0, wel: e.wel0, mil: e.mil0, edu: e.edu0 }; Object.assign(e, i++ % 9 === 0 ? { tax: e.tax0 - 5, wel: e.wel0 + 5, mil: e.mil0 + 2, edu: e.edu0 + 2 } : base); }); n += said(/achieved: (Cut|Raise|Spend|Fix)/).length; } ok(n === 0, `six games of 400 days, every slider up for a day every nine days: ${n} slider goals won`); }
  }

  if (!only || only === 'friends') {
  console.log('-- BUG-19 a friendly government only through our help');
  for (const [name, us, want] of [['a party that governs', true, 0], ['a party that does not govern', false, 5]]) { let n = 0, rel = []; for (let s = 1; s <= 5; s++) { start('TUR', s); const p = G.pol[GR], me = us ? lead(GR) : p.parties.find(x => x.n !== lead(GR) && x.n !== 'Others').n; p.next = 90; days(80); Pol.addInfluence(T, GR, 45); Pol.addRel(T, GR, 60); Parties.back(T, GR, me); days(9); favour(GR, me, 70); const r = Pol.rel(T, GR); light(); if (G.client[GR] === T) n++; rel.push(Pol.rel(T, GR) - r); } ok(n === want, `Greece, five games, we fund ${name}: ${n} of 5 friendly, relations ${rel.join(', ')}`); const rep = G.res.done.find(x => x.t === 'Vote in Greece'); ok(!!rep, `the report: ${rep && rep.l.map(y => Res.name(y) + ' ' + Res.words(y).join(' to ')).join(', ') + '. ' + rep.note}`); }
  }

  if (!only || only === 'sanctions') {
  console.log('-- BUG-43, 44 blocs and sanctions through the buttons');
  { start('TUR', 7); G.dip.blocs.push({ id: 90, name: 'A', kind: 'union', members: [GR] }, { id: 91, name: 'B', kind: 'union', members: [GR] }); Pol.setBase(T, GR, 50); const r = []; for (const b of [90, 91, 90]) { G.dip.blocs.forEach(B => B.members = B.members.filter(m => m !== T)); Ops.resolve({ k: 'askJoin', c: T, b }); r.push(Pol.rel(T, GR)); } ok(r.join() === '55,55,55', `joining three blocs with the same partner: relations 50 to ${r.join(', ')}`); console.log('   ' + said(/You joined/).map(x => x[1]).join(' | ')); }
  { const run = (me, list) => { start(me, 7); toFirst(); if (list) { G.dip.trade.push(list[0]); for (const [a, b] of list) Ops.resolve({ k: 'sanc', c: a, t: b }); } const o = []; for (let m = 1; m <= 24; m++) { toFirst(); if (m === 1 || m === 24) o.push(list); o.push(G.ec.map(e => e && e.gdp)); } return [o[1], o.at(-1)]; };
    const base = run('TUR'), one = run('TUR', [[T, GR]]), q = (x, i, c) => (x[i][c] / base[i][c] - 1) * 100; is('Türkiye against Greece, output of Greece after a month, %', -2.3, q(one, 0, GR), 0.4); is('  after 24 months, %', -3.3, q(one, 1, GR), 0.9); console.log('   ' + said(/Sanctions on Greece/)[0][1]); ok(!Pol.hasTrade(T, GR), 'and the trade deal between the two is over');
    start('DEU', 7); const big = G.ec.map((e, c) => [e ? e.gdp : 0, c]).filter(x => x[1] !== T && G.pol[x[1]] && G.pol[x[1]].gov === 'dem').sort((a, b) => b[0] - a[0]).slice(0, 16).map(x => [x[1], T]), all = run('TUR', big); is('16 countries against Türkiye, after a month, %', -9.4, q(all, 0, T), 1); is('  after 24 months, %', -12.8, q(all, 1, T), 2); }
  }

  if (!only || only === 'year') {
  console.log('-- answers of cards that stay for a year');
  const ev = id => EVENTS.find(e => e.id === id);
  for (const [me, id, regs, a, b] of [['GBR', 'scotland', c => regionsOfCulture(c, 'Scottish'), -15, 15], ['ESP', 'catalonia', c => [regionNamed(c, /catalu/i)], -15, 15], ['TUR', 'langrights', c => [minorityRegion(c)], -10, 12]]) {
    const E0 = ev(id) || EVENTS.find(e => /language rights/.test(e.make.toString())); const run = i => { start(me, 7); const c = G.player, rs = regs(c), hs = ownHexes(c).filter(h => rs.includes(M.region[h])); if (i != null) E0.make(c).options[i].fn(); const o = [avg(hs)]; for (const n of [180, 170, 120]) { days(n); o.push(avg(hs)); } return o; };
    const no = run(), yes = run(0), ref = run(1), d = (x, i) => f1(x[i] - no[i]); ok(E0.w(cidx(me)) > 0 && yes[1] < no[1] - 4 && yes[2] < no[2] - 4 && ref[1] > no[1] + 6 && ref[2] > no[2] + 6, `${me}, ${E0.id}: against no card, at once, after 6 months, after 350 days: ${d(yes, 0)}, ${d(yes, 1)}, ${d(yes, 2)} for yes and ${d(ref, 0)}, ${d(ref, 1)}, ${d(ref, 2)} for no`); ok(near(yes[3], no[3], 3.5) && near(ref[3], no[3], 3.5), `  over after 470 days: ${d(yes, 3)} and ${d(ref, 3)}`); }
  }

  if (!only || only === 'forecast') {
  console.log('-- parts of the monthly round for a forecast');
  { start('TUR', 7); days(200); const a = mark(), hs = ownHexes(T), all = { ...E() }, w = Econ.whatIf(T, { tax: E().tax + 5 }), x = Econ.whatIf(T, { lines: Econ2.moved(E().lines, 'exp', 0.8) }); Econ.whatIf(T, { wel: E().wel - 5, edu: 6, infra: 4, mil: 4 }); Soc.unrestWay(T, hs, -12); Econ.trend(T); Soc.groupTarget(T); Soc.stabTarget(T); Econ.budget(T); for (let c = 0; c < NC(); c++) if (G.ec[c]) Econ.whatIf(c, { tax: 20 });
    ok(mark() === a && Object.keys(all).every(k => all[k] === E()[k]), 'asking changes nothing: the save is the same to the last letter');
    is('taxes +5 points: money, % of GDP a year', 5, (w.then.balance - w.now.balance) / E().gdp * 100, 0.3); is('  trend growth, points', -0.75, w.then.trend - w.now.trend, 0.3); ok(w.then.grp[1] < w.now.grp[1] - 12 && w.then.stab < w.now.stab, `  business ${f1(w.then.grp[1] - w.now.grp[1])}, stability ${f1(w.then.stab - w.now.stab)}`); ok(x.then.trend > x.now.trend && x.then.stab < x.now.stab, `export goods to 80%: trend +${(x.then.trend - x.now.trend).toFixed(2)}, stability ${f1(x.then.stab - x.now.stab)}`);
    const tr = Econ.trend(T), need = Econ.budget(T); toFirst(); ok(near(tr, E().trend, 0.15), `the trend asked for comes on the 1st: ${tr.toFixed(2)} and ${E().trend.toFixed(2)}`); ok(near(need.balance / E().last.balance, 1, 0.1), `the budget too: ${f1(need.balance)} and ${f1(E().last.balance)}`);
    const r = M.region[M.playable.find(h => G.owner[h] === T && M.regions[M.region[h]].n === 'Hakkâri')], ds = hs.filter(h => M.region[h] === r), way = Soc.unrestWay(T, ds, LOCAL.police.unrest); for (const d of new Set(ds.map(h => M.district[h]))) Local.start(T, 'police', 'district', d); days(60); is(`police in Hakkâri: ${f1(way.now)} to ${f1(way.target)} asked before, after two months`, way.target, avg(ds), 2.5); }
  }

  if (!only || only === 'cards') {
  console.log('-- BUG-61 open cards made again');
  { const got = new Set(), bad = []; let n = 0; for (const [me, s] of [['TUR', 7], ['GBR', 3], ['RUS', 5]]) { start(me, s); for (let t = 0; t < 3; t++) { for (let i = 0; i < 60; i++) tickDay(); for (const E of EVENTS) for (const c of [G.player, GR, DE, T, cidx('POL'), cidx('SRB'), cidx('UKR'), cidx('FRA'), cidx('MDA'), cidx('ITA')]) { let w = 0; try { w = !E.quiet && G.ec[c] && E.w(c); } catch (e) { } if (!w) continue; const src = [E.id, c, G.seed]; let card = null; try { card = E.make(c); } catch (e) { bad.push(E.id + ' ' + e.message); } G.seed = src[2]; if (!card) continue; card.src = src; const a = mark(); if (Events.source(card) !== src) bad.push(E.id + ' comes out different'); if (G.seed !== src[2] || (t === 0 && c === G.player && mark() !== a)) bad.push(E.id + ' changes the game'); got.add(E.id); n++; } } }
    ok(!bad.length, `${n} cards of ${got.size} of ${EVENTS.length} events come out the same and change nothing${bad.length ? ': ' + [...new Set(bad)].slice(0, 5).join(', ') : ''}`);
    start('TUR', 7); let card = null; const ec = UI.eventCard; UI.eventCard = x => { if (x.src) card = x; }; while (!card && G.day < 200) tickDay(); UI.eventCard = ec; const src = Events.source(card), save = serialize(); ok(!!src, `a card of a running game: "${card.title}", source ${JSON.stringify(src)}`);
    const play = c2 => { setG(deserialize(save)); afterLoad(); const x = c2 || Events.again(JSON.parse(JSON.stringify(src))); x.options[0].fn(); return mark(); }; if (typeof afterLoad === 'function') { const a = play(), b = play(); ok(a === b, 'loaded and answered twice: the same game'); } ok(Events.again(['nothing', 0, 1]) === null && Events.source({ title: 'x', text: '', options: [] }) === null, 'cards made in the code have no source'); }
  }

  ok(!badNumbers(getG()).length, 'no broken numbers'); console.log('errors', seen.errors.length, seen.errors.slice(0, 3), Math.round((Date.now() - t0) / 1000) + ' s');
})();
