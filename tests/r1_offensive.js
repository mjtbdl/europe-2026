// A test offensive of the player: 32 brigades in one army march on a capital. Does it stay fluid, and does nobody starve?
// node tests/r1_offensive.js [FOLDER] [GRC] [months] [brigades] [game numbers 2026,7,991]
const { boot, start, seen } = require('./lib.js');
function offensive(a3, seed, days, n, begin) {
  begin('TUR', seed); peaceTermsDialog = function () { }; const P = G.player, t = cidx(a3), f = frontHexes(P, [t]), count = c => G.units.filter(u => u.c === c).length, b0 = count(P); G.units.filter(u => u.c === P).slice(0, n).forEach((u, i) => { u.h = f[i % f.length]; u.army = 1; }); rebuildIndex(); declareWar(P, t);
  const a = { id: 1, name: '1st Army', mode: 'offensive', enemy: t, target: M.countries[t].cap, thr: 1, gen: newGeneral(P) }; G.armies.push(a); const o = { at: [], most: 0, starved: 0, still: 0, why: new Set(), end: 0 };
  for (let i = 1; i <= days; i++) {
    tickDay(); for (const u of G.units) if (u.c === P && u.out > 14) o.starved += TYPES[u.t].men * 0.01; if (!findWar(P, t)) { o.end = i; break; }
    if (typeof AI.waitText === 'function' && AI.waitText(a)) { o.still++; o.why.add(AI.waitText(a).replace(/: odds.*|, better.*/, '')); }
    let h = 0; for (const x of M.playable) if (G.owner[x] === t && G.ctrl[x] === P) h++; o.most = Math.max(o.most, h); if (i % 60 === 0) o.at.push(h);
  }
  o.brig = `${b0} to ${count(P)}`; o.lost = `${Math.round(G.cs[P].cas)} / ${Math.round(G.cs[t].cas)}`; return o;
}
module.exports = { offensive };
if (require.main === module) (async () => {
  const [, , dir = process.env.GAME_DIR || '/home/claude/dev/game', a3 = 'GRC', months = 8, n = 32, seeds = '2026,7,991,12,55'] = process.argv; await boot(dir, { cards: 'last' });
  for (const s of seeds.split(',')) { const o = offensive(a3, +s, months * 30, +n, start); console.log(`${a3} game ${s}: hexes held after 2, 4, 6, 8 months ${o.at.join(', ')}, most ${o.most}${o.end ? `, war over on day ${o.end}` : ''} | brigades ${o.brig} | men starved ${Math.round(o.starved)} | men lost ${o.lost} | days standing still ${o.still} ${[...o.why].join('; ')}`); }
  console.log('errors', seen.errors.length, seen.errors.slice(0, 2));
})();
