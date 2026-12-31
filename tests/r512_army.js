// Version 5.12: starting armies by one rule, beaten brigades fall back, the advice on the attack card, armies that know when they are big enough.
// node tests/r512_army.js [FOLDER]
const { boot, start, seen, badNumbers } = require('./lib.js'), dir = process.argv[2] || process.env.GAME_DIR || '.';
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), n = c => Causes.brigades(c);
(async () => {
  await boot(dir, { cards: 'last' });
  // sizes: the same sum for every country, from its soldiers and the military money behind each of them
  { start('TUR', 7); const A = DATA.rules.army, S = A.size, bad = []; let k = 0;
    M.countries.forEach((m, c) => { const d = defOf(c), e = d.economy; if (!d.soldiers || !e || !e.military || !n(c) || d.garrison) return; const money = (d.militaryMoney ?? e.gdp * e.military / 100) * 1e9 / d.soldiers, want = Math.max(1, Math.round(d.soldiers * Math.min(S.most, S.share * (money / S.money) ** S.root) / A.men)); k++; if (Math.abs(want - n(c)) > 1) bad.push(`${m.a3} ${n(c)} not ${want}`); });
    ok(k >= 40 && !bad.length, `${k} countries follow the size rule ${bad.join(', ')}`);
    const R = cidx('RUS'), U = cidx('UKR'); ok(Army.sizeText(U) === '80 brigades, at war: 24 usual, 56 raised for the war', Army.sizeText(U)); ok(Army.sizeText(R) === '145 brigades, at war: 115 usual, 30 raised for the war', Army.sizeText(R)); ok(Army.sizeText(cidx('DEU')) === '33 brigades', 'in peace only the number'); }
  // beaten again while it regroups: it falls back with far fewer men
  { start('PRT', 7); const U = cidx('UKR'), R = cidx('RUS'), u = G.units.find(x => x.c === U && x.t === 'infantry' && !nearFoe(U, x.h) && [0, 1, 2, 3, 4, 5].filter(k => { const j = M.nb[x.h * 6 + k]; return j >= 0 && G.ctrl[j] === U && room(U, j) > 0; }).length > 3), foe = [G.units.find(x => x.c === R && x.t === 'infantry')];
    let lost = 0, share = 0; const at = u.h; for (let i = 0; i < 200; i++) { moveUnit(u, at); u._dead = false; u.men = fullMen(u); u.ret = G.day; retreatOrSurrender(u, at, foe, 9); if (u._dead) lost++; share += 1 - u.men / fullMen(u); } share /= 200; ok(!lost && share > 0.25 && share < 0.45, `beaten twice by a much stronger enemy: ${lost} of 200 destroyed, it loses ${pct(share)} of its men`);
    moveUnit(u, at); u.ret = null; u.men = fullMen(u) * 0.2; retreatOrSurrender(u, at, foe, 2); ok(u._dead, 'under a quarter of its men it is destroyed'); }
  // men: a new brigade takes the people behind it too, and they come back
  { start('DEU', 7); const c = G.player, T = Force.men('infantry'), p0 = G.cs[c].mp; ok(T === Math.round(TYPES.infantry.men * DATA.rules.army.money.people), `a new brigade takes ${T} people`); ok(Math.abs(p0 - M.countries[c].pop * LAWS[0].mp / 10) < 2, `volunteers of two years are there: ${Math.round(p0)}`);
    const us = G.units.filter(u => u.c === c && !Army.homeNo([u])).slice(0, 3), men = us.reduce((s, u) => s + u.men, 0); Army.goHome(us); ok(G.cs[c].mp - p0 > men * 2.5, `three brigades go home: ${Math.round(G.cs[c].mp - p0)} people come back`); }
  // enough: nobody trains more than it needs
  { start('PRT', 7); const c = cidx('SWE'), E = AI.enough, Y = AI.years; AI.years = () => 99; G.cs[c].mp = 1e6; G.ec[c].equip = 1; AI.enough = () => AI.have(c) + 1; AI.recruit(c, 'home'); const a = G.cs[c].queue.length; AI.enough = () => AI.have(c); AI.recruit(c, 'home'); ok(a === 1 && G.cs[c].queue.length === 1, 'it trains until it has enough, and then stops'); AI.enough = E; AI.years = Y; }
  // the advice on the attack card is true: put these brigades there and the fight is about even
  { start('UKR', 7); const P = G.player, R = cidx('RUS'), off = []; let k = 0, none = 0; const all = G.units.slice(), exp = all.filter(u => u.c === P).reduce((s, u, i, l) => s + u.exp / l.length, 0);
    for (const h of M.playable) { const d = uAt(h).filter(u => u.c === R); if (!d.length || !Battle.near(P, h).length) continue; const e = Battle.even(P, h, d); if (!e) { none++; continue; } if (e.more) continue;
      const held = [0, 1, 2, 3, 4, 5].map(q => M.nb[h * 6 + q]).filter(j => j >= 0 && G.ctrl[j] === P).slice(0, e.sides), mk = (t, i) => addUnit(P, t, held[i % held.length], { org: 1, exp }); G.units = all.filter(u => !(u.c === P && held.includes(u.h)) && !(u.c === P && u.t === 'artillery')); rebuildIndex();
      const att = Array.from({ length: e.n }, (_, i) => mk(e.t, i)); for (let i = 0; i < e.guns; i++) mk('artillery', i).ord = { k: 'support' }; const f = Battle.forecast(att, h, d); k++; if (f.p < 0.42 || (f.p > 0.75 && e.n > 1)) off.push(f.p.toFixed(2)); G.units = all.slice(); rebuildIndex(); }
    ok(k > 20 && off.length <= k * 0.1, `the advice was tried on ${k} hexes, ${off.length} times the fight is not about even ${off.join(' ')}. No way on ${none}`);
    const t = Battle.evenText(P, M.playable.find(h => uAt(h).some(u => u.c === R) && Battle.near(P, h).length), G.units.filter(u => u.c === R).slice(0, 1)); ok(/^(About even|Too strong|No even)/.test(t), t); }
  { start('PRT', 7); for (let i = 0; i < 60; i++) tickDay(); ok(!badNumbers(getG()).length, 'no broken number after 60 days'); }
  ok(!seen.errors.length, 'no errors ' + (seen.errors[0] || ''));
})();
