// The rules of version 5.5.5: brigades without orders defend their own hex and the ring around it, and stay there.
// node tests/r555_guard.js FOLDER
const L = require('./lib.js'), { opt, seen, start } = L;
const dir = process.argv[2] || process.env.GAME_DIR || '.', ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
const nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0), reload = () => { setG(deserialize(serialize())); afterLoad(); Will._l = null; };
let R, U, t, N, far;
// We are Russia. t is a hex of ours, the ring around it too; everything beyond belongs to Ukraine. No other brigades, and nobody else decides
const field = (seed = 7) => {
  opt.cards = 'none'; start('RUS', seed); R = cidx('RUS'); U = cidx('UKR'); Causes.monthly = () => { }; Pol.declare = () => { }; G.wars = G.wars.filter(w => [w.a, w.b].includes(R) && [w.a, w.b].includes(U)); for (const w of G.wars) w.ask = 1;
  t = Array.from(M.playable).find(h => G.ctrl[h] === R && G.owner[h] === R && M.terrain[h] === 0 && inSupply(R, h) && nbs(h).length === 6 && nbs(h).every(j => M.ctype[j] === 2 && G.ctrl[j] === R && inSupply(R, j)) && Sea.ring(h, 3).every(j => M.ctype[j] === 2 && G.ctrl[j] === R)); N = nbs(t); far = Sea.ring(t, 3).find(h => hexDist(h, t) === 3);
  G.units = []; G.armies = []; hexListsDirty(); rebuildIndex(); AI.tick = () => AI.playerArmies();
};
const us = (n, h = t, o = {}) => Array.from({ length: n }, () => addUnit(R, 'infantry', h, { org: 1, exp: 0.3, ...o })), foe = (n, h, o = {}) => Array.from({ length: n }, () => addUnit(U, 'infantry', h, { org: 0.6, exp: 0.1, ...o }));
const lose = () => { for (const h of [N[0], ...Sea.ring(t, 2).filter(h => hexDist(h, t) === 2 && hexDist(h, N[0]) === 1)]) flipHex(h, U); for (const h of Sea.ring(t, 3).filter(h => hexDist(h, t) === 3 && hexDist(h, N[0]) === 2)) flipHex(h, U); hexListsDirty(); rebuildIndex(); };   // the enemy holds N[0] and the land behind it
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); f && f(i); } };
(async () => {
  await L.boot(dir); const tick = AI.tick;
  const part = (n, f) => { try { AI.tick = tick; field(); f(); } catch (e) { ok(false, `${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } };
  part('ring', () => { const a = us(4), e = foe(1, N[0]); rebuildIndex(); let left = 0; run(25, () => { if (a.some(u => u.h !== t)) left++; }); ok(!uAt(N[0]).some(u => u.c === U) && G.ctrl[N[0]] === R, 'an enemy who walks into the ring is driven out'); ok(!left, 'and nobody left the own hex for it'); ok(Army.idle().length === 4, 'they still count as brigades without orders'); });
  part('strong', () => { const a = us(1), e = foe(7, N[0], { org: 1 }); rebuildIndex(); run(1); ok(!(a[0].ord && a[0].ord.k === 'attack'), 'one brigade does not attack seven'); });
  part('beyond', () => { const x = Sea.ring(t, 2).find(h => hexDist(h, t) === 2); us(4); foe(1, x); G.ctrl[x] = U; hexListsDirty(); rebuildIndex(); run(6); ok(G.ctrl[x] === U && G.units.filter(u => u.c === R).every(u => u.h === t && !u.ord), 'an enemy beyond the ring is left alone'); });
  part('border', () => { G.ctrl[N[0]] = U; G.owner[N[0]] = U; hexListsDirty(); us(5); foe(1, N[0]); rebuildIndex(); run(8); ok(G.ctrl[N[0]] === U && G.units.filter(u => u.c === R).every(u => u.h === t && !(u.ord && u.ord.k === 'attack')), 'nobody attacks over the border'); });
  part('lost', () => { const a = us(2); rebuildIndex(); run(1); lose(); let out = 0; run(20, () => { out = Math.max(out, a.filter(u => u.h !== t).length); }); ok(G.ctrl[N[0]] === R, 'empty land that was lost is taken back'); ok(out === 1, `by one brigade (${out})`); ok(a.every(u => u.h === t && !u.ord && !u.path), 'and it comes home'); });
  part('save', () => { const a = us(2); rebuildIndex(); run(1); lose(); run(1); reload(); for (let i = 0; i < 20; i++) tickDay(); ok(G.ctrl[N[0]] === R && G.units.filter(u => u.c === R).every(u => u.h === t), 'a save in between changes nothing'); });
  part('orders', () => { const a = us(3); rebuildIndex(); run(1); Army.reserve([a[0]]); a[1].path = findPath(R, t, far, 9000, true); a[1].ord = { k: 'move' }; run(1); ok(a[0].gd && !a[1].gd && a[2].gd, 'a brigade on the march does not guard, one in reserve does'); run(25); ok(a[1].h === far && a[1].gd && a[1].gd[0] === far, 'after a march it guards the new place'); });
  part('ceasefire', () => { us(4); foe(1, N[0]); const w = findWar(R, U); G.wars = G.wars.filter(x => x !== w); Will._l = null; rebuildIndex(); run(3); ok(G.units.every(u => !(u.ord && u.ord.k === 'attack')), 'in peace nobody attacks'); });
  part('help', () => { const a = us(3), b = us(1, N[0], { org: 0.5 }); const o = Sea.ring(t, 2).filter(h => hexDist(h, t) === 2 && hexDist(h, N[0]) === 1)[0]; G.ctrl[o] = U; hexListsDirty(); const e = foe(5, o, { org: 1 }); for (const u of e) u.ord = { k: 'attack', h: N[0] }; rebuildIndex(); let went = 0; run(6, () => { if (a.some(u => u.h === N[0])) went = 1; }); ok(went, 'a neighbour that is losing its battle gets help'); ok(a.some(u => u.h === t), 'and somebody stays at home'); });
  part('world', () => { AI.tick = tick; opt.cards = 'last'; start('UKR', 11); const P = G.player; let hits = 0, n = 0; for (let i = 0; i < 400; i++) { tickDay(); for (const u of G.units) if (u.c === P && u.ord && u.ord.g && u.ord.k === 'attack') hits++; n = Math.max(n, Army.idle().length); } ok(hits > 0 && L.badNumbers(G).length === 0, `400 days as Ukraine without orders: up to ${n} waiting brigades, ${hits} attacks counted by day`); ok(G.units.filter(u => u.c === P && u.gd).every(u => hexDist(u.h, u.gd[0]) <= 1), 'nobody is further than the ring from its place'); });
  console.log('errors', seen.errors.length, seen.errors.slice(0, 4).join(' | '));
})();
