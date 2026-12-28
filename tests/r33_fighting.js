// The rules of version 3.3, "Fighting": the chance to win, armies, reserves, attacks over the sea, plans with allies, brigades that go home, soldiers and families.
// node tests/r33_fighting.js FOLDER [PART]
const L = require('./lib.js'), { opt, seen, start } = L;
const dir = process.argv[2] || process.env.GAME_DIR || '.', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), parts = [], part = (n, f) => parts.push([n, f]), r1 = v => Math.round(v * 10) / 10, days = n => { for (let i = 0; i < n; i++) tickDay(); };
const cards = [], sum = l => Causes.sum(l), clean = h => !/undefined|NaN|\[object|null/.test(h), nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0), town = re => M.places.find(p => re.test(p.n0 || '') || re.test(p.n)).i;
const fresh = (a3, seed = 7) => { opt.cards = 'none'; start(a3, seed); cards.length = 0; Causes.monthly = () => { }; Pol.declare = () => { }; return G.player; }, reload = () => { setG(deserialize(serialize())); afterLoad(); Will._l = null; };
const peace = () => { G.wars = []; G.dip.cease = []; rebuildIndex(); Will._l = null; }, war = (a, b) => { declareWar(a, b); const w = findWar(a, b); w.attacker = a; w.ask = 1; Will._l = null; Causes._a = null; return w; };
// an open field: t belongs to u, its neighbours to r
const field = (r, u) => { const t = Array.from(M.playable).find(h => G.ctrl[h] === u && M.terrain[h] === 0 && nbs(h).length === 6 && nbs(h).every(j => M.ctype[j] === 2)); return { t, N: nbs(t) }; };

part('chance', () => {
  const P = fresh('TUR'), R = cidx('RUS'), U = cidx('UKR'); G.wars = G.wars.filter(w => [w.a, w.b].includes(R) && [w.a, w.b].includes(U)); const { t, N } = field(R, U), keep = G.ctrl.slice(), B = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let signs = 0, all = 0, dr = 0, dn = 0;
  for (let q = 0; q < 900; q++) {
    G.units = []; battles = new Map(); G.ctrl.set(keep); rebuildIndex(); const D = [], A = [], nd = 1 + Math.floor(rnd() * 4), na = 1 + Math.floor(rnd() * 7);
    for (let i = 0; i < nd; i++) D.push(addUnit(U, rnd() < 0.7 ? 'infantry' : 'mech', t, { org: 0.5 + rnd() * 0.5, exp: 0.3, ent: rnd() * 0.6 })); for (let i = 0; i < na; i++) { const h = N[Math.floor(rnd() * 3)]; G.ctrl[h] = R; A.push(addUnit(R, rnd() < 0.6 ? 'infantry' : 'armour', h, { org: 0.6 + rnd() * 0.4, exp: 0.3 })); } rebuildIndex();
    const f = Battle.forecast(A, t, D), s = sum(Battle.why(f, t)); if (Math.abs(f.p - 0.5) > 0.2) { all++; if ((s > 0) === (f.p > 0.5)) signs++; } for (const u of A) u.ord = { k: 'attack', h: t }; let won = false, d = 0;
    for (; d < 60; d++) { resolveBattles(); rebuildIndex(); if (uAt(t).some(u => u.c === R) || !D.some(u => u.h === t && !u._dead)) { won = true; break; } if (!battles.size && !A.some(u => u.ord)) break; } const b = B[f.p < 0.3 ? 0 : f.p > 0.7 ? 2 : 1]; b[0]++; b[1] += f.p; if (won) { b[2]++; if (f.won) { dr += (d + 1) / f.days; dn++; } }
  }
  B.forEach((b, i) => ok(Math.abs(b[2] - b[1]) / b[0] < (i === 1 ? 0.14 : 0.08), `WAR-20 ${['small', 'even', 'good'][i]} chances are true: promised ${pct(b[1] / b[0])}, won ${pct(b[2] / b[0])} of ${b[0]}`)); ok(Math.abs(dr / dn - 1) < 0.15, `WAR-20 the days are right: ${(dr / dn).toFixed(2)} of what was said`); ok(signs / all > 0.93, `WAR-20 the reasons are above zero when we will win: ${signs} of ${all}`);
  G.ctrl.set(keep);
});
part('march', () => {   // a brigade on the march does not run into a stronger enemy
  const P = fresh('TUR'), R = cidx('RUS'), U = cidx('UKR'); const { t, N } = field(R, U); G.units = []; G.ctrl[N[0]] = R; hexListsDirty(); for (let i = 0; i < 6; i++) addUnit(U, 'infantry', t); const u = addUnit(R, 'infantry', N[0]); u.ord = { k: 'attack', h: t, then: [N[3]] }; rebuildIndex(); resolveBattles(); ok(!battles.has(t) && u.h === N[0], 'one brigade does not attack six that it meets on its way');
});
part('armies', () => {
  const P = fresh('TUR'), g = cidx('GRC'); ok(G.armies.length >= 2 && G.armies.every(a => a.gen && Army.units(a).length) && !G.units.some(u => u.c === P && !u.army && G.ctrl[u.h] === P), `WAR-37 the game begins with ${G.armies.length} armies, with a general each`); peace(); war(g, P); const n = Army.idle().length, l = Army.answers(); ok(n > 20 && /Defend/.test(l[0].label), `WAR-41 ${n} brigades without orders, and the card offers "Defend"`);
  findWar(P, g).ask = 0; Army.daily(); ok(cards.length === 1, 'WAR-41 one card'); Army.daily(); ok(cards.length === 1, 'WAR-41 and only once'); cards[0].options[0].fn(); ok(Army.idle().length === 0 && Army.answers() === null, 'WAR-41 after "Defend" everybody has orders'); days(30); const F = new Set(frontHexes(P, [g])); ok(G.units.filter(u => u.c === P && F.has(u.h)).length >= F.size * 0.7, `WAR-37 after 30 days ${G.units.filter(u => u.c === P && F.has(u.h)).length} brigades hold ${F.size} hexes of front`);
  const a = G.armies[0]; Army.order(a, { mode: 'reserve' }); ok(Army.units(a).every(u => u.res), 'WAR-32 the whole army waits in reserve'); reload(); ok(Army.units(G.armies[0]).every(u => u.res), 'WAR-32 a save keeps it'); Army.order(G.armies[0], { mode: 'none' }); ok(Army.units(G.armies[0]).every(u => !u.res), 'WAR-32 a new order ends it');
  peace(); const b = G.armies[1]; Army.order(b, { mode: 'front', pz: cidx('GEO') }); days(75); const B = new Set(facing(P, [cidx('GEO')])); ok(Army.units(b).filter(u => B.has(u.h)).length >= 3, `WAR-37 in peace an army stands at the border: ${Army.units(b).filter(u => B.has(u.h)).length} brigades`);
});
part('reserve', () => {
  const P = fresh('TUR'), g = cidx('GRC'); peace(); war(P, g); const f = supplied(P, frontHexes(P, [g]))[0]; G.units = G.units.filter(u => u.c !== P); G.armies = []; const at = Sea.ring(f, 3).find(h => G.ctrl[h] === P && hexDist(h, f) >= 2 && !nearFoe(P, h)), u = addUnit(P, 'infantry', at); G.units = G.units.filter(x => x.c !== g); rebuildIndex(); Army.reserve([u]); let went = false; for (let i = 0; i < 12; i++) { tickDay(); if (nearFoe(P, u.h) || new Set(frontHexes(P, [g])).has(u.h)) went = true; } ok(went, 'WAR-32 a brigade in reserve closes a gap by itself');
  const v = addUnit(P, 'infantry', f); rebuildIndex(); const n = Army.retreat([v]); ok(n === 1 && v.res && !facing(P, [g]).includes(v.goal), `WAR-32 a retreat leads to safe land, ${v.path.length} hexes back`);
});
part('sea', () => {
  const P = fresh('TUR', 2026), g = cidx('GRC'); peace(); war(P, g); const isle = town(/^(Her|Ir)akl/), us = Army.units(G.armies[0]); ok(!findPath(P, us[0].h, isle, 60000), 'no road leads to Crete'); for (const a of G.armies) Army.order(a, { mode: 'offensive', enemy: g, target: isle }); let sailed = 0, day = 0; for (; day < 160 && G.ctrl[isle] !== P; day++) { tickDay(); if (Landing.list().some(x => x.c === P && x.st === 'sea')) sailed = 1; } ok(sailed && G.ctrl[isle] === P, `WAR-39 the armies board, land and take the goal alone, on day ${day}`);
  const beach = ctrlHexes(P).find(h => (M.flags[h] & 1) && !(M.flags[h] & 2) && Sea.reach([h])(town(/^Trabzon/))), port = town(/^Trabzon/), u = addUnit(P, 'infantry', beach); rebuildIndex(); const p = Sea.plan([u], port); ok(p.go.length === 1 && p.go[0].beach && Sea.fare(u, 500) > Sea.fare({ ...u, h: port }, 500) * 1.4 && Sea.days(P, 500, beach) > Sea.days(P, 500, port), 'WAR-29 from a coast without a port: slower and dearer');
  const L = Landing.places(P, g, town(/^Athens/), us, port); ok(L.length && clean(JSON.stringify(L.map(x => x.L))) && L.every((x, i) => !i || L[i - 1].s >= x.s), `WAR-39 places to land with reasons, the best first: ${L[0].L.map(x => x[0]).join(', ')}`);
});
part('allies', () => {
  const P = fresh('TUR'), a = cidx('ARM'), z = cidx('AZE'); peace(); if (!Pol.allied(P, z)) G.dip.allies.push([P, z]); war(z, a); war(P, a); const h = homeCap(a), L = Plans.why(z, h, 'attack'); ok(L.length >= 3 && clean(JSON.stringify(L)), `WAR-38 its answer is a list: ${L.map(x => x[0] + ' ' + r1(x[1])).join(', ')}`); ok(Plans.no(cidx('ESP'), h, 'attack') !== '', 'WAR-38 not with somebody who is not at war with them');
  Pol.addRel(z, P, 60); const r = Plans.ask(z, h, 'attack'), T = Plans.team(z, h).slice(0, 5).map(x => x[0]), d0 = T.reduce((s, u) => s + hexDist(u.h, h), 0); ok(r.ok && Plans.of(z), 'WAR-38 a friend agrees'); reload(); ok(!!Plans.of(z), 'a save keeps the plan'); const d = () => Plans.team(z, h).slice(0, 5).reduce((s, x) => s + hexDist(x[0].h, h), 0); days(20); ok(d() < d0 || G.ctrl[h] !== a, `WAR-38 its brigades go there: ${r1(d0 / 5)} hexes away, now ${r1(d() / 5)}`);
});
part('home', () => {
  const P = fresh('TUR'); peace(); days(1); const us = Army.units(G.armies[0]), mp = G.cs[P].mp, debt = G.ec[P].debt, up = Econ.armyCost(P).brigs, s = Army.homeSum(us); ok(s.men > 10000 && s.upkeep > 0 && clean(JSON.stringify(s)), `WAR-45 ${s.n} brigades: ${s.men} men, $${r1(s.upkeep)} bn a year less`); const f0 = Soc.families(P).men; Army.goHome(us); Causes._a = null; ok(Math.abs(G.cs[P].mp - mp - s.men) < 1 && G.ec[P].debt < debt && Econ.armyCost(P).brigs < up && Soc.families(P).men < f0, 'WAR-45 men back, money back, upkeep gone');
  ok(Army.homeNo([]) !== '' && clean(JSON.stringify(Army.homeWhy(cidx('POL')))), 'WAR-45 computer countries decide it with a list');
});
part('families', () => {
  const P = fresh('TUR'); peace(); days(1); const a = Soc.families(P); for (let i = 0; i < 120; i++) addUnit(P, 'infantry', M.countries[P].cap); Causes._a = null; rebuildIndex(); const b = Soc.families(P); ok(b.share > a.share * 2 && b.anger > a.anger + 3 && b.out > 0.003, `WAR-46 120 brigades more: ${pct(a.share)} to ${(100 * b.share).toFixed(1)}% of the workers, anger ${Math.round(b.anger)}, output −${(100 * b.out).toFixed(1)}%`); war(cidx('GRC'), P); ok(Soc.families(P).anger < b.anger, 'WAR-46 people accept more when their own land is attacked');
});
part('aid', () => {
  const P = fresh('TUR'), u = cidx('UKR'), e = G.ec[u]; Econ.monthly(); const with1 = Econ.aidArms(e), v = Econ.equipMore(e); G.dip.aid = G.dip.aid.filter(x => x.t !== u); Econ.monthly(); ok(with1 > 0.04 && Econ.equipMore(e) < v - 0.04, `SYS-10 aid to a country at war is used: weapons worth ${(100 * with1).toFixed(1)} points of equipment, gone without it`); ok(Econ.aidArms(e, 1) > 0 && Econ.aidArms(e, 1e6) <= WARAID.most, 'SYS-10 the first weapons count most');
});
part('hunger', () => {
  const P = fresh('TUR'), R = cidx('RUS'), U = cidx('UKR'); const { t, N } = field(R, U); for (const h of Sea.ring(t, 3)) if (M.ctype[h] === 2 && h !== t) G.ctrl[h] = R; G.units = G.units.filter(u => hexDist(u.h, t) > 6); const us = [addUnit(U, 'infantry', t), addUnit(U, 'infantry', t)]; for (const h of N) addUnit(R, 'infantry', h, { org: 0.2 }); hexListsDirty(); rebuildIndex(); const at = attackStep; attackStep = () => ({ sent: 0, dry: [], hard: [] }); let d = 0; for (; d < 90 && us.some(u => G.units.includes(u) && u.h === t); d++) tickDay(); attackStep = at; ok(d < 75, `BUG-84 surrounded brigades do not stand and starve: over after ${d} days`);
});
part('second game', () => {
  const say = () => JSON.stringify(G.units.filter(u => u.c < 40).map(u => [u.h, Math.round(u.men), Math.round(u.org * 100)])); fresh('TUR'); days(3); const a = say(); fresh('EST'); days(40); fresh('TUR'); days(3); ok(say() === a, 'BUG-85 a second game runs like a fresh one');
});
(async () => { await L.boot(dir); UI.eventCard = ev => { cards.push(ev); }; for (const [n, f] of parts) if (!only || n === only) try { f(); } catch (e) { ok(false, `${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } console.log('errors', seen.errors.length, seen.errors.slice(0, 4).join(' | ')); })();
