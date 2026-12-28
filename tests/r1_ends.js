// Release 1, repair of the war's words: the end of a war as a story, offers that fit together, who speaks for a side, countries that join on
// one day, lost places by name, votes abroad during a war, pacts with a country at war, what police and the emergency promise.
// node tests/r1_ends.js [FOLDER] [part of a name]    parts: story, sides, join, places, votes, pact, promise, output, steps
const { boot, start, seen, opt } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), parts = [], part = (n, f) => parts.push([n, f]);
let R0 = [], S0 = [], O0 = []; const say = x => !x ? 'nothing' : `${x.t}: ${(x.l || []).map(y => `${Res.name(y)} ${Res.words(y).filter(s => s !== '').join(' to ')}`).join(', ')}${x.note ? '. ' + x.note : ''}`;
const fresh = (a3, seed = 7) => { opt.cards = 'none'; start(a3, seed); R0 = []; S0 = []; O0 = []; return G.player; }, days = n => { for (let i = 0; i < n; i++) tickDay(); };
const notes = re => seen.notes.map(n => n[1]).filter(t => re.test(t));
// c takes the n hexes of o that are nearest to its land
const take = (c, o, n) => { for (let i = 0; i < n; i++) { hexListsDirty(); const f = M.playable.find(h => G.ctrl[h] === o && G.owner[h] === o && h !== M.countries[o].cap && [0, 1, 2, 3, 4, 5].some(k => { const j = M.nb[h * 6 + k]; return j >= 0 && G.ctrl[j] === c; })); if (f == null) return i; flipHex(f, c); } hexListsDirty(); return n; };

part('story', () => {
  const P = fresh('TUR'), g = cidx('GRC'); days(20); Pol.declare(P, g); const w = findWar(P, g), h0 = w.home; ok(h0 && Math.abs(h0.tension - G.dip.tension) > 3, `the war remembers how we stood before it: tension ${h0.tension.toFixed(0)}, now ${G.dip.tension.toFixed(0)}`);
  days(3); const n = take(P, g, 40); w.ca = 1200; w.cb = 5400; const own = ownHexes(P).length; Peace.apply(Peace.build(P, g, { preset: 'keep', rep: 1 })); const s = S0[0];
  ok(S0.length === 1 && s.foe === g && s.how === 'won', `one story, won. "${s && s.about}"`); ok(/without a reason/.test(s.about), 'a war without a reason says so'); hexListsDirty();
  ok(s.hexes.won === ownHexes(P).length - own && s.hexes.won > 0 && s.people.won > 0 && !s.hexes.lost, `hexes ${s.hexes.won} (taken ${n}), people ${fmtPop(s.people.won)}`); ok(s.men.we === 1200 && s.men.they === 5400 && s.days === 3 && s.places.won.length > 0 && s.places.won.length <= 6, `men ${s.men.we} and ${s.men.they}, ${s.days} days, ${s.places.won.join(', ')}`);
  ok(s.home.length === 5 && s.home.every(r => r.k === 't' || (Number.isFinite(r.from) && Number.isFinite(r.to))) && G.owner[s.hex] === P, `at home: ${s.home.map(r => `${Res.name(r)} ${Res.words(r).join(' to ')}`).join(', ')}`); ok(s.will.we > 0 && s.will.they >= 0 && /pays us/.test(s.note), `wills ${s.will.we} and ${s.will.they}. "${s.note}"`);
  const x = R0.find(r => /^Peace with/.test(r.t)); ok(x && x.w && /all of it ours/.test(x.w[0].t) && x.w[0].l[0].to > x.w[0].l[0].from, `the slip says when the output of the land comes: "${x && x.w && x.w[0].t}"`);
  const Q = fresh('GRC'), t = cidx('TUR'); days(5); Pol.declare(t, Q); days(2); take(t, Q, 12); Will.end(); const z = S0[0]; ok(S0.length === 1 && z.how === 'lost' && z.hexes.lost >= 12 && z.foe === t && /attacked us/.test(z.about), `giving up is one story, lost: "${z && z.about}" ${z && z.hexes.lost} hexes, foes ${z && z.foes.map(cname).join(', ')}`);
  const E = fresh('POL'), b = cidx('CZE'); days(5); Pol.declare(E, b); days(2); makePeace(E, b, 'white'); days(1); ok(S0.length === 1 && S0[0].how === 'even', 'a peace with the old borders on another way: told the same day, even');
});
part('sides', () => {
  const P = fresh('EST'), r = cidx('RUS'), a = cidx('ABK'), b = cidx('BLR'); days(5); Pol.declare(P, r); for (const c of [a, b, cidx('SOS'), cidx('PMR')]) { if (!atWar(c, P)) declareWar(c, P, ''); findWar(c, P).help = r; } days(1); ok(Will.leader(a, P) === r && Will.leader(b, P) === r && Will.leader(r, P) === r, 'Russia speaks for Belarus and Abkhazia');
  ok(!Peace.build(a, P, { preset: 'white', allies: true }).allies.includes(r), 'Abkhazia cannot sign for Russia'); ok(Peace.build(r, P, { preset: 'white', allies: true }).allies.length >= 2, 'Russia signs for its helpers');
  const w = findWar(a, P); G.cs[a].will = 90; Will.offer(w, a); ok(!O0.length, 'a helper with will sends no offer'); G.cs[a].will = 1; Will.offer(w, a); const o = O0[0]; ok(o && o.mode === 'ask' && !Peace.build(o.x, o.y, o.spec).allies.length, 'a helper that is worn out only asks to go home'); const t = Peace.words(a, 'ask'); ok(/wants to go home/.test(t.title) && /Russia fights on/.test(t.text), `"${t.text}"`);
  O0 = []; const s = cidx('SOS'), tr = cidx('PMR'); for (const k of [a, s, tr]) { G.cs[k].will = 1; delete findWar(k, P).said; } while (G.day % 10) G.day++; const tick = Will.collapse; Will.collapse = () => { }; Will.deals(); Will.collapse = tick;
  const hs = O0.filter(x => Will.leader(x.c, P) !== x.c), d = hs[0] && Peace.build(hs[0].x, hs[0].y, hs[0].spec); ok(hs.length === 1 && Peace.going(d).length === 2, `three helpers on one day are one card: "${hs[0] && Peace.words(hs[0].c, 'ask', hs[0].spec).text}" Terms: "${d && Peace.terms(d).join('. ')}"`);
  // every mood of the leader: never ahead and "worn out", never "upper hand" when it is not ahead
  const v = findWar(r, P), W = []; for (const ws of [-60, 0, 60]) for (const mood of [5, 90]) { v.ws = v.a === r ? ws : -ws; G.cs[r].will = mood; G.cs[P].will = 90; const x = Peace.words(r, ws >= 0 ? 'demand' : 'ask'); W.push([ws, mood, x]); }
  ok(W.every(([ws, m, x]) => (ws >= 10 || !/upper hand|ahead/.test(x.text)) && !/worn out/.test(x.title + x.text) && (m > 20 || /tired/.test(x.text)) && (ws < 10 || !/lost ground/.test(x.text))), `six moods: ${W.map(x => `"${x[2].text}"`).join(' ')}`);
  Peace.apply(Peace.build(P, r, { preset: 'white' })); ok(!enemiesOf(P).length && S0.length === 1 && S0[0].foe === r && S0[0].foes.length >= 3, `peace with Russia ends the war with its helpers: one story, ${S0[0] && S0[0].foes.map(cname).join(', ')}`);
});
part('join', () => {
  const P = fresh('EST'); days(5); for (const c of ['BLR', 'ABK', 'SOS', 'PMR']) G.dip.allies.push([cidx('RUS'), cidx(c)]); seen.notes.length = 0; Pol.declare(P, cidx('RUS')); const l = notes(/join/); ok(l.length === 1 && /Belarus/.test(l[0]) && /Reason: /.test(l[0]), `one message: "${l.join('" "')}"`); ok(enemiesOf(P).length >= 4, `${enemiesOf(P).length} enemies`);
  const Q = fresh('LTU'); days(5); seen.notes.length = 0; const H = Causes.helpers; Causes.helpers = (...x) => H.apply(Causes, x).map(y => ({ ...y, p: 1 }));   // who joins is a chance: here everybody who could does
  Pol.declare(cidx('BLR'), Q); Causes.helpers = H; const m = notes(/join/); ok(m.length === 1 && /against Belarus/.test(m[0]), `"${m[0]}"`);
  G.week = null; Week.start(); Week.flip(-1, Q, M.playable[0]); const f = Week.main([cidx('BLR'), cidx('ABK')]); ok(f === cidx('BLR'), 'the weekly report names the enemy with the most brigades');
});
part('places', () => {
  const P = fresh('POL'), r = cidx('BLR'); days(5); Pol.declare(r, P); seen.notes.length = 0; let told = []; const go = n => { for (let i = 0; i < n; i++) { G.day++; Fallen.daily(); } };
  const h = facing(P, [r]).find(x => x !== homeCap(P) && !M.placeAt.get(x)); flipHex(h, r); go(1); told = notes(/enters/); ok(told.length === 1 && told[0].includes((M.districts[M.district[h]]).n), `the first hex of a district: "${told[0]}"`);
  const c = M.places.filter(p => G.ctrl[p.i] === P && p.i !== homeCap(P) && p.p > 150000)[0]; const n0 = seen.notes.length; flipHex(c.i, r); go(5); ok(seen.notes.length === n0, 'a city five days later: no second message in ten days'); go(6); const t = notes(/takes/); ok(t.length === 1 && t[0].includes(c.n), `it comes when ten days are over: "${t[0]}"`);
  const n1 = seen.notes.length; for (const x of ownHexes(P).filter(x => M.region[x] === M.region[c.i] && G.ctrl[x] === P && x !== homeCap(P))) flipHex(x, r); go(12); ok(seen.notes.length === n1 + 1, `more places in one day: one message: "${seen.notes[n1] && seen.notes[n1][1]}"`); const n2 = seen.notes.length; go(40); ok(seen.notes.length === n2, 'then silence');
});
part('votes', () => {
  const P = fresh('POL'), f = cidx('DEU'); days(5); const vote = () => { const l = G.pol[f].parties; l.forEach((x, i) => { x.s = i === G.pol[f].lead ? 1 : 30; }); Pol.normalise(f); G.news.m = []; G.news.q = []; Pol.election(f); return G.news.q.length; }; ok(vote() === 1, 'a new government next door is a message in peace'); Pol.declare(P, cidx('BLR')); ok(vote() === 0, 'and only a line in the Journal while we are at war');
  const ev = EVENTS.find(e => e.id === 'blackout'), at = m => { while (dateOf(G.day).getUTCMonth() !== m) G.day++; return ev.make(P).text; }; ok(/cold nights/.test(at(0)) && /cold nights/.test(at(9)) && !/cold/.test(at(2)) && !/cold/.test(at(6)), `cold nights only from October to February. July: "${at(6)}"`);
});
part('pact', () => {
  const P = fresh('POL'), u = cidx('UKR'), r = cidx('RUS'); days(5); const t = Pol.pactWar(u); ok(/at war with Russia/.test(t) && /does not make us fight/.test(t), `"${t}"`); ok(Pol.pactWar(cidx('CZE')) === '', 'a partner at peace: nothing to say'); seen.cards.length = 0; G.dip.allies.push([P, u]); const e0 = enemiesOf(P).length; days(60); ok(enemiesOf(P).length === e0 && !seen.cards.some(x => /calls for help/.test(x)), 'and it is true: 60 days of the alliance, nobody calls us into this war');
  Pol.declare(cidx('BLR'), u); ok(seen.cards.some(x => /calls for help/.test(x)) || atWar(cidx('BLR'), P), 'a new attack on them: we are asked'); Pol.declare(P, cidx('SVK')); ok(/do(es)? not have to join our war/.test(Pol.pactWar(cidx('CZE'))), `"${Pol.pactWar(cidx('CZE'))}"`);
});
part('promise', () => {
  const P = fresh('TUR'); days(30); const hs = M.playable.filter(h => /Thessaloniki/.test((M.districts[M.district[h]] || { n: '' }).n)), d = M.district[hs[0]]; for (const h of hs) { G.owner[h] = G.ctrl[h] = P; G.integ[h] = 0; G.unrest[h] = 36; } hexListsDirty(); rebuildIndex();
  const w = Local.whatIf(P, 'police', 'district', d); ok(w.then.unrest > w.now.unrest && w.day > G.day + 20 && w.without.unrest > w.then.unrest, `police where unrest rises: ${w.now.unrest} to ${w.then.unrest.toFixed(0)} by day ${w.day - G.day}, without it ${w.without.unrest.toFixed(0)}`); Local.start(P, 'police', 'district', d); const x = G.res.run.find(y => /police/.test(y.key)); ok(x.want < 0, `the promise is our part: ${x.want}`); days(93);
  const r = R0.find(y => /^Police/.test(y.t)); ok(r && !/promised \+/.test(r.note) && !/calm land/.test(r.note), `"${say(r)}"`); R0 = []; Soc.setOhal(P, true); Soc.setOhal(P, false); const o = R0.find(y => /emergency/.test(y.t)); ok(o && /on the day it began/.test(o.note) && !o.l.length, `the emergency that ends at once: "${say(o)}"`);
  G.autoResearch = true; G.ec[P].research = null; days(40); R0 = []; Tell.points(P, 200); for (let i = 0; i < 700 && !R0.some(y => /is ready$/.test(y.t)); i++) tickDay(); const q = R0.find(y => /is ready$/.test(y.t)); ok(q && (/came on top/.test(q.note) || /as expected|later/.test(q.note)) && !/from (\d+) to \1 /.test(q.note), `research: "${say(q)}"`);
});
part('steps', () => {
  const P = fresh('HUN'), t = cidx('ROU'); days(2); const cl = Pol.startClaim(P, t, Pol.kinRegions(P, t)[0].r); ok(claimStep(cl) === 1, 'a new claim is at step 1'); cl.prog = 0.999; Pol.claimTick(cl); const r = R0.find(x => /^Claim on/.test(x.t)); ok(r && r.l[0].from === 1 && r.l[0].to === '2 of 5', `"${say(r)}"`);
  const u = Econ.projWay(P, 'univ', M.countries[P].cap); ok(Res.shows(u.rows[0]), `a university: the first row is a number that changes: ${Res.name(u.rows[0])} ${Res.words(u.rows[0]).join(' to ')}`);
});
(async () => {
  await boot(dir); const st = Res.store; Res.store = function (x, rep) { R0.push(x); return st.call(this, x, rep); }; UI.warEnd = s => { S0.push(s); }; const of = Peace.offer; Peace.offer = function (c, mode, spec) { O0.push({ c, mode, x: mode === 'ask' ? G.player : c, y: mode === 'ask' ? c : G.player, spec: Object.assign({ allies: true }, spec) }); };
  for (const [n, f] of parts) if (!only || n.includes(only)) { console.log('-- ' + n); try { f(); } catch (e) { console.log('FAIL ' + n + ': ' + e.stack.split('\n').slice(0, 3).join(' ')); } } console.log('errors ' + (seen.errors.length ? seen.errors.slice(0, 3).join(' | ') : 0));
})();
