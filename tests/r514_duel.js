// version 5.14: a running battle of ours shows the strength that is left on both sides, on the map and on the card
//   node tests/r514_duel.js [FOLDER]
const { boot, start, seen } = require('./lib.js'); let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  await boot(process.argv[2] || '.', { cards: 'none' }); start('UKR', 7); const P = G.player, E = cidx('RUS'); let att = null, def = null, other = 0;
  for (let i = 0; i < 90 && !(att && def); i++) { tickDay(); for (const b of battles.values()) { if (!Duel.ours(b)) { other++; continue; } const s = Duel.share(b); if (!(s >= 0 && s <= 1)) ok(false, 'a share outside 0 to 1: ' + s); if (b.ac === P) att = [b, s]; else if (b.dc === P) def = [b, s]; } }
  const W = ids => G.units.filter(u => ids.includes(u.id)).reduce((s, u) => s + unitPower(u), 0);
  for (const [n, x] of [['we attack', att], ['we defend', def]]) if (x) { const [b] = x, us = b.ac === P ? b.att : b.def, them = b.ac === P ? b.def : b.att, w = W(us) / Math.max(1e-9, W(us) + W(them)); ok(Math.abs(Duel.share(b) - w) < 1e-9, `${n}: the light part is ours (${w.toFixed(2)})`); }
  ok(att || def, 'a battle of ours was seen');
  const b = (att || def)[0], p = G.player; G.player = cidx('PRT'); ok(Duel.share(b) === null && !Duel.ours(b), 'a battle of others has no share'); G.player = p;
  const u = G.units.find(x => b.att.includes(x.id)); if (u) { const o = u.org, s = Duel.power(b.att); u.org = o * 0.5; ok(Duel.power(b.att) < s, 'tired brigades count less'); u.org = o; }
  const was = serialize(); for (const x of battles.values()) { Duel.share(x); Duel.bar(x); } Duel.beat(); ok(serialize() === was, 'to look changes nothing');
  ok(!seen.errors.length, 'no errors ' + seen.errors.slice(0, 3)); console.log('errors', seen.errors.length + bad);
})();
