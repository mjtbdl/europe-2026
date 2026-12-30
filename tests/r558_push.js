// The rules of version 5.5.8: armies with a front defend the land around them, an offensive keeps its sides, and an army pushes to a line.
// node tests/r558_push.js FOLDER
const L = require('./lib.js'), { opt, seen, start } = L;
const dir = process.argv[2] || process.env.GAME_DIR || '.', ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
const nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0), reload = () => { setG(deserialize(serialize())); afterLoad(); Will._l = null; };
let R, U, t, N;
const only = () => { Causes.monthly = () => { }; Pol.declare = () => { }; G.wars = G.wars.filter(w => [w.a, w.b].includes(R) && [w.a, w.b].includes(U)); for (const w of G.wars) w.ask = 1; Will._l = null; };
const field = (seed = 7) => {
  opt.cards = 'none'; start('RUS', seed); R = cidx('RUS'); U = cidx('UKR'); only();
  t = Array.from(M.playable).find(h => G.ctrl[h] === R && G.owner[h] === R && M.terrain[h] === 0 && inSupply(R, h) && nbs(h).length === 6 && nbs(h).every(j => M.ctype[j] === 2 && G.ctrl[j] === R && inSupply(R, j)) && Sea.ring(h, 3).every(j => M.ctype[j] === 2 && G.ctrl[j] === R)); N = nbs(t);
  G.units = []; G.armies = []; hexListsDirty(); rebuildIndex(); AI.tick = () => AI.playerArmies();
};
const us = (n, h, o = {}) => Array.from({ length: n }, () => addUnit(R, 'infantry', h, { org: 1, exp: 0.3, ...o })), foe = (n, h, o = {}) => Array.from({ length: n }, () => addUnit(U, 'infantry', h, { org: 0.6, exp: 0.1, ...o }));
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); f && f(i); } };
// a real war: our army stands at the front around the hex m, with n brigades on the k nearest front hexes
const war = (n, seed = 5) => {
  opt.cards = 'none'; start('RUS', seed); R = cidx('RUS'); U = cidx('UKR'); only(); G.armies = []; for (const u of G.units) u.army = 0; const F = supplied(R, frontHexes(R, [U])), m = F.slice().sort((a, b) => hexDist(a, M.countries[U].cap) - hexDist(b, M.countries[U].cap))[0], near = F.slice().sort((a, b) => hexDist(a, m) - hexDist(b, m));
  const l = G.units.filter(u => u.c === R && !u.sail && u.t !== 'artillery').sort((a, b) => hexDist(a.h, m) - hexDist(b.h, m) || a.id - b.id).slice(0, n); l.forEach((u, i) => { u.h = near[i % 6]; u.path = null; u.ord = null; u.org = typeOf(u).org; u.men = fullMen(u); }); rebuildIndex(); return { a: Army.make(l), l, m, near };
};
// a line of 5 hexes in enemy land, d hexes behind the front at m
const lineAt = (m, d) => { const c = M.countries[U].cap, X = Sea.ring(m, d + 1).filter(h => hexDist(h, m) === d && G.ctrl[h] === U && M.ctype[h] === 2 && nbs(h).every(j => G.ctrl[j] === U && M.ctype[j] === 2)).sort((a, b) => hexDist(a, c) - hexDist(b, c))[0]; return X == null ? null : [[hx(X) - 2 * M.HEX, hy(X)], [hx(X) + 2 * M.HEX, hy(X)]]; };
(async () => {
  await L.boot(dir); const tick = AI.tick;
  const part = (n, f) => { try { AI.tick = tick; f(); } catch (e) { ok(false, `${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } };
  part('front', () => { field(); const a = us(5, t), e = foe(1, N[0]), y = Army.make(a); const x = Sea.ring(t, 2).find(h => hexDist(h, t) === 2 && hexDist(h, N[0]) === 1); G.ctrl[x] = U; hexListsDirty(); rebuildIndex(); Army.order(y, { mode: 'front', enemy: U }); let out = 0; run(12, () => { if (a.some(u => u.h === x || (u.ord && u.ord.h === x))) out = 1; }); ok(!uAt(N[0]).some(u => u.c === U) && G.ctrl[N[0]] === R, 'an army that holds the front drives out who walks into its land'); ok(!out && y.mode === 'front', 'and does not go over the border'); });
  part('front lost', () => { field(); const y = Army.make(us(6, t)); G.ctrl[N[0]] = R; const x = Sea.ring(t, 2).filter(h => hexDist(h, t) === 2 && hexDist(h, N[0]) === 1); for (const h of x) { G.ctrl[h] = U; } hexListsDirty(); rebuildIndex(); Army.order(y, { mode: 'front', enemy: U }); run(8); for (const u of Army.units(y)) { u.h = t; u.path = null; u.ord = null; u.gd = 0; } rebuildIndex(); Ward.player(R, new Set()); flipHex(N[0], U); hexListsDirty(); run(12); ok(G.ctrl[N[0]] === R, 'empty land that the army lost is taken back'); });
  part('sides', () => {
    const go = share => { const was = ARMYV.sides.share; ARMYV.sides.share = share; const { a, l, near } = war(14), g = near.slice().sort((x, y) => hexDist(y, near[0]) - hexDist(x, near[0]))[0]; const goal = Sea.ring(near[0], 5).filter(h => hexDist(h, near[0]) === 5 && G.ctrl[h] === U && M.ctype[h] === 2).sort((x, y) => hexDist(x, M.countries[U].cap) - hexDist(y, M.countries[U].cap))[0]; Army.order(a, { mode: 'offensive', enemy: U, target: goal }); run(6); const side = a.side || [], at0 = side.length, S = new Set(side.flatMap(h => Sea.ring(h, 1))), n = l.filter(u => S.has(u.h)).length, gu = (a.gu || []).length; run(40); const lost = side.filter(h => G.ctrl[h] === U).length; const r = { at0, n, gu, lost, mode: a.mode, taken: a.st && a.st.won }; ARMYV.sides.share = was; return r; };
    const w = go(0.35), o = go(0); console.log('  with', JSON.stringify(w), 'without', JSON.stringify(o)); ok(w.gu > 0 && w.gu <= 4 && o.gu === 0, `a part of the army guards the sides (${w.gu} of 14)`); ok(w.lost <= o.lost, `of the old front ${w.lost} hexes are lost, without the guard ${o.lost}`);
  });
  part('push', () => {
    const { a, l, m } = war(16), p = lineAt(m, 3); G.units = G.units.filter(u => u.c !== U || u.id % 4 === 0); rebuildIndex();
    const x = Push.plan(p); ok(typeof x === 'object' && x.l.length >= 3 && x.z.length > x.l.length && x.enemy === U, `a line 3 hexes behind the front: ${x.l && x.l.length} hexes, ${x.z && x.z.length} to take`); ok(x.z.every(h => G.ctrl[h] === U), 'all of it is enemy land');
    Push.order(a, p); ok(a.mode === 'offensive' && a.push && /0 of/.test(Push.text(a)), Push.text(a)); let far = 0; run(5); reload(); const b = Army.get(a.id); ok(b.push && b.push.z.length === x.z.length, 'a save keeps the line'); let day = 0; const Z = new Set(x.z); for (; day < 150 && b.push; day++) { tickDay(); for (const u of Army.units(b)) if (G.ctrl[u.h] === R && G.owner[u.h] === U && !Z.has(u.h) && ![...Sea.ring(u.h, 2)].some(h => Z.has(h) || G.owner[h] === R)) far++; }
    ok(!b.push && b.mode === 'front' && b.zone && x.l.filter(h => G.ctrl[h] === R).length === x.l.length, `the line is reached after ${day + 5} days, and the army holds it (${b.mode}, ${b.push ? Push.text(b) + '; ' + AI.waitText(b) : 'done'})`); ok(!far, 'nobody ran past it'); run(10); const c = Army.get(a.id), z = new Set(c.zone); ok(c.mode === 'front' && Army.units(c).filter(u => z.has(u.h)).length >= Army.units(c).length * 0.5, 'ten days later they still stand there');
  });
  part('no line', () => { const { a, m } = war(8), own = [[hx(M.countries[R].cap), hy(M.countries[R].cap)], [hx(M.countries[R].cap) + 3 * M.HEX, hy(M.countries[R].cap)]]; ok(typeof Push.plan(own) === 'string', Push.plan(own)); Army.order(a, { mode: 'front', enemy: U }); Push.order(a, own); ok(a.mode === 'front' && !a.push, 'a line in our own land changes no order'); Push.order(a, lineAt(m, 3)); ok(!!a.push, 'a line in their land does'); Army.order(a, { mode: 'reserve' }); ok(!a.push && !a.side && !a.gu, 'another order ends it'); });
  part('end', () => { const { a, m } = war(8); Push.order(a, lineAt(m, 3)); run(3); const w = findWar(R, U); G.wars = G.wars.filter(x => x !== w); Will._l = null; run(3); ok(a.mode === 'none' && !a.push, 'peace ends the order'); });
  console.log('errors', seen.errors.length, seen.errors.slice(0, 4).join(' | '));
})();
