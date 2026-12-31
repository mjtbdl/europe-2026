// Armies keep their word, and a war that moves: an army stays at its line, a goal that a friend took is over, land that only became neutral is
// not counted, terms come in a ceasefire, empty land falls fast, stores carry an army on, special forces need veterans, the card before a war.
// node tests/r516_war.js FOLDER
const L = require('./lib.js'), { opt, seen, start } = L;
const dir = process.argv[2] || process.env.GAME_DIR || '.', ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
const nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0), said = r => seen.notes.some(n => r.test(n[1])), reload = () => { setG(deserialize(serialize())); afterLoad(); Will._l = null; };
let P, t;
// P against b alone, with all its brigades at the border in one army
const war = (a3, b3, seed = 5) => {
  opt.cards = 'none'; start(a3, seed); P = G.player; t = cidx(b3); Causes.helpers = () => []; Causes.monthly = () => { }; Pol.declare = () => { }; G.wars = G.wars.filter(w => ![w.a, w.b].some(x => x === P || x === t));
  const f = facing(P, [t]), us = G.units.filter(u => u.c === P); us.forEach((u, i) => { u.h = f[i % f.length]; u.path = null; u.ord = null; }); G.armies = []; rebuildIndex(); declareWar(P, t); findWar(P, t).attacker = P; for (const w of G.wars) w.ask = 1; Will._l = null; return { a: Army.make(us), us, f };
};
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); if (f && f(i)) return i + 1; } return n; };
(async () => {
  await L.boot(dir); const was = [Peace.offer, Causes.helpers, Causes.monthly, Pol.declare, Cease.breakWhy];
  const part = (n, f) => { try { f(); } catch (e) { ok(false, `${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } finally { [Peace.offer, Causes.helpers, Causes.monthly, Pol.declare, Cease.breakWhy] = was; } };
  part('line', () => {
    const { a, f, us } = war('DEU', 'CZE'); Army.order(a, { mode: 'front', enemy: t }); const z = new Set(f.slice(0, 6).flatMap(h => Sea.ring(h, 1)).filter(h => G.ctrl[h] === P)); a.zone = [...z]; run(8);
    const F = new Set(frontHexes(P, [t])); for (const h of z) for (const j of Sea.ring(h, 2)) if (G.ctrl[j] === t && !uAt(j).length) { G.ctrl[j] = P; } for (const u of G.units) if (u.c === t && [...z].some(h => hexDist(h, u.h) <= 2)) u.h = M.countries[t].cap; for (const h of z) for (const j of Sea.ring(h, 2)) if (G.ctrl[j] === t) G.ctrl[j] = P; hexListsDirty(); rebuildIndex();
    ok(!frontHexes(P, [t]).some(h => z.has(h)), 'the front has moved past the line'); run(12); const at = us.filter(u => !u._dead && z.has(u.h)).length, n = Army.units(a).length; ok(at >= n * 0.9 && a.zone, `${at} of ${n} brigades are still at their line`); const m = seen.notes.filter(x => /the front has moved on/.test(x[1])).length; ok(m === 1, `it is said once (${m})`);
    reload(); run(4); ok(seen.notes.filter(x => /the front has moved on/.test(x[1])).length === 1, 'and not again after a save is opened'); Army.order(Army.get(a.id), { mode: 'front', enemy: t }); ok(!Army.get(a.id).past, 'another order ends it');
  });
  part('friend', () => {
    const { a } = war('DEU', 'CZE'); const k = cidx('POL'), h = facing(t, [k]).find(x => M.ctype[x] === 2); Army.order(a, { mode: 'offensive', enemy: t, target: h }); run(2); G.ctrl[h] = k; hexListsDirty(); run(2);
    ok(a.mode === 'front' && said(/Poland holds .* now/), `an ally took the goal: the order is over (${a.mode})`);
  });
  part('push', () => {
    const { a } = war('RUS', 'UKR'); const m = frontHexes(P, [t])[0], z = Sea.ring(m, 4).filter(h => G.ctrl[h] === t).slice(0, 8), k = cidx('BLR'); Army.order(a, { mode: 'offensive', enemy: t, target: z[4] }); a.push = { l: z.slice(4), z, fl: [[0, 0], [1, 1]] }; for (const h of z.slice(0, 6)) G.ctrl[h] = P; const free = cidx('CHE'); for (const h of z.slice(6)) G.ctrl[h] = free;
    ok(Push.got(a).length === 6 && !Push.left(a).length && /6 of 8/.test(Push.text(a)), `land that only became neutral is not ours: ${Push.text(a)}`); Push.done(a); ok(a.mode === 'front' && said(/not our enemy any more/) && !said(/reached its line/), 'and the report says so');
  });
  part('sea', () => {
    const { a, us } = war('ITA', 'AUT'); const isl = Array.from(M.playable).find(h => G.ctrl[h] === P && !findPath(P, h, us[0].h, 60000)); if (isl == null) return ok(false, 'no island'); us[0].h = us[1].h = isl; rebuildIndex(); Army.order(a, { mode: 'front', enemy: t }); run(3); ok(said(/no road leads there for 2 of its/), 'brigades on an island cannot come, and the army says so'); const n = seen.notes.length; run(10); ok(!seen.notes.slice(n).some(x => /no road leads there for/.test(x[1])), 'once');
  });
  part('ceasefire', () => { 
    const { a } = war('TUR', 'BGR'); Army.order(a, { mode: 'offensive', enemy: t, target: M.countries[t].cap }); const w = findWar(P, t), offers = []; run(40); Peace.offer = (c, m, s) => { if (c === t) offers.push([G.day, m, s && s.preset]); }; const h0 = Will.held(P, t); Army.order(a, { mode: 'none' }); offers.length = 0; w.said = null; Cease.start(P, t); const d0 = G.day; Cease.breakWhy = () => [['', -99]]; run(150);
    ok(offers.length > 0 && offers[0][0] - d0 >= CEASEV.terms, `terms come in a ceasefire, ${offers.length ? offers[0][0] - d0 : '-'} days after it began (${JSON.stringify(offers[0])}, land taken ${Math.round(h0 * 100)}%)`); ok(offers.length <= 4, `and not every month: ${offers.length} in 150 days`);
  });
  part('empty', () => {
    const { a } = war('DEU', 'CZE'); const own = Array.from(M.playable).filter(h => G.owner[h] === t), cap = M.countries[t].cap; Army.order(a, { mode: 'offensive', enemy: t, target: cap }); let most = 0, last = 0; const d = run(150, () => { const n = own.filter(h => G.ctrl[h] === P).length; if (findWar(P, t)) most = Math.max(most, n - last); last = n; return G.ctrl[cap] === P; });
    ok(d < 80, `Germany stands in Prague after ${d} days`); ok(d > 15 && most <= 8, `and not in a week: ${most} hexes on the best day`);
    war('DEU', 'CZE');   // the first one may be over by now
    const far = own.find(h => G.ctrl[h] === t && !Sea.ring(h, 2).some(x => uAt(x).some(u => u.c === t))); if (far != null) { const j = nbs(far).find(x => M.ctype[x] === 2), i = addUnit(P, 'infantry', far), g0 = (startOcc(far, P), G.occ[far].d); delete G.occ[far]; i.t = 'mech'; startOcc(far, P); ok(G.occ[far].d <= g0, `empty land: infantry ${g0} days, mechanised ${G.occ[far].d}`); }
  });
  part('stores', () => {
    const { a, us } = war('DEU', 'CZE'), h = facing(P, [t])[0], u = us.find(x => x.t === 'infantry'), j = nbs(h).find(x => G.ctrl[x] === t), one = () => { u.h = h; u.path = null; u.ord = null; rebuildIndex(); for (const x of uAt(j)) x.h = M.countries[t].cap; rebuildIndex(); let n = 0; for (let i = 0; i < 12 && !n; i++) n = attackStep(P, [u], [h], { thr: 0.5, press: true }).sent; return n; }, far = wouldSupply; wouldSupply = () => false;
    try { u.sup = 10; ok(one() === 1, 'with full stores it goes on beyond our supply'); u.sup = 5; ok(one() === 0, 'with half of them it waits'); } finally { wouldSupply = far; } u.sup = 10; const p = attackPower(u, j); u.sup = 3; const q = attackPower(u, j); u.sup = 0; u.out = 1; const z = attackPower(u, j); ok(p > q && q > z, `and it gets weaker: ${p.toFixed(1)}, ${q.toFixed(1)}, ${z.toFixed(1)}`);
  });
  part('kinds', () => {
    opt.cards = 'none'; start('TUR', 3); P = G.player; const x = Force.elite(P), n = x.most - x.n; ok(x.most >= 1 && x.most < 6, `special forces: ${x.n}, experienced soldiers for ${x.most}`); G.cs[P].queue = Array.from({ length: Math.max(0, n) }, () => ({ t: 'sf', left: 9, total: 9 })); ok(Force.no(P, 'sf') !== '' && !Force.no(P, 'infantry'), `no more than that: "${Force.no(P, 'sf')}"`); for (const u of G.units) if (u.c === P) u.exp = 1; ok(!Force.no(P, 'sf'), 'after hard fighting there can be more');
    const many = (c, why) => { const q = {}, keep = G.cs[c].queue; G.cs[c].queue = []; for (let i = 0; i < 60; i++) { const k = AI.kind(c, why); q[k] = (q[k] || 0) + 1; G.cs[c].queue.push({ t: k }); } G.cs[c].queue = keep; return q; }, uk = cidx('UKR'), d = many(uk, 'home'), g = many(uk, 'war'); ok((d.infantry || 0) > (g.infantry || 0) && (g.armour || 0) > (d.armour || 0), `who defends trains infantry ${JSON.stringify(d)}, who attacks over open land tanks ${JSON.stringify(g)}`);
  });
  part('card', () => {
    const say = {}, real = {}; for (const [a3, b3] of [['TUR', 'GRC'], ['ESP', 'PRT']]) for (const w of [0, 1]) { opt.cards = 'none'; start(a3, 3); P = G.player; t = cidx(b3); run(9); if (w) { const f = Pol.warPrice(P, t); say[a3] = f.out; Pol.declare(P, t); } const g = G.ec[P].gdp; run(25); real[a3] = w ? 100 * (1 - G.ec[P].gdp / g / real[a3]) : G.ec[P].gdp / g; }
    for (const k in say) ok(Math.abs(say[k].now - real[k]) < 3 && say[k].later >= say[k].now, `${k}: the card says −${say[k].now.toFixed(1)}%, later −${say[k].later.toFixed(1)}%, and it was −${real[k].toFixed(1)}%`);
  });
  console.log('errors', seen.errors.length, seen.errors.slice(0, 4).join(' | '));
})();
