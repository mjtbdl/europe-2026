// What only shows in a whole game: how long wars last, chains of collapse, size of the save, how many cards and messages the player gets.
// node tests/joined_t.js FOLDER COUNTRY NUMBER YEARS [first|last] [ENEMY]   With an enemy (GRC) the player attacks him on day 60 with 32 brigades.
const { boot, start, seen, badNumbers } = require('./lib.js');
(async () => {
  const [, , dir, a3 = 'TUR', seed = 7, years = 3, cards = 'last', foe = ''] = process.argv; await boot(dir, { cards }); global.peaceTermsDialog = function () { }; start(a3, +seed);
  const P = G.player, rebel = c => ['rebel', 'civil', 'breakaway'].includes(M.countries[c].kind), wars = new Map(), gone = [], land = new Map(), months = { peace: 0, war: 0 }, n = { peace: [0, 0, 0], war: [0, 0, 0] }, kinds = {}, cardKinds = {}, low = new Set(), out = []; let ms = 0, protest = [0, ''];
  // a message without its names and numbers, to see which kind comes most often
  const plain = t => { let s = t; for (const c of M.countries) if (c.n.length > 3) s = s.split(c.n).join('X'); return s.replace(/[\d.,]+/g, '#').slice(0, 70); };
  const alive = c => { const l = G.units.some(u => u.c === c); return l || M.playable.some(h => G.owner[h] === c); };
  let a = 0, b = 0, j = 0; const log = logMsg; let logs = 0; const lines = {}; logMsg = function (...x) { logs++; if (enemiesOf(P).some(c => !rebel(c))) { const k = plain(String(x[0])); lines[k] = (lines[k] || 0) + 1; } return log.apply(this, x); };
  for (let d = 1; d <= 365 * years; d++) {
    if (foe && d === 60) {
      const t = cidx(foe), f = frontHexes(P, [t]); G.units.filter(u => u.c === P).slice(0, 32).forEach((u, i) => { u.h = f[i % f.length]; u.army = 1; }); rebuildIndex(); declareWar(P, t);
      G.armies.push({ id: 1, name: '1st Army', mode: 'offensive', enemy: t, target: M.countries[t].cap, thr: 1, gen: newGeneral(P) });
    }
    const t0 = process.hrtime.bigint(); tickDay(); ms += Number(process.hrtime.bigint() - t0) / 1e6;
    for (const w of G.wars) if (!wars.has(w)) wars.set(w, { a: w.a, b: w.b, from: d === 1 ? 0 : d, reb: rebel(w.a) || rebel(w.b) });
    for (const [w, x] of wars) if (!x.end && !G.wars.includes(w)) x.end = d;
    if (d % 30 === 0) {
      const m = enemiesOf(P).some(c => !rebel(c)) ? 'war' : 'peace'; months[m]++; n[m][0] += seen.cards.length - a; n[m][1] += seen.notes.length - b; n[m][2] += logs - j; a = seen.cards.length; b = seen.notes.length; j = logs;
      for (let c = 0; c < NC(); c++) { if (!G.so[c] || rebel(c)) continue; if (G.so[c].stab < 20) low.add(cname(c)); if (G.so[c].civil) low.add(cname(c) + ' (civil war)'); if (!land.has(c)) land.set(c, 1); if (land.get(c) && !alive(c)) { land.set(c, 0); gone.push(cname(c) + ' day ' + d); } }
      const by = new Map(); let p = 0; for (const h of M.playable) if (G.unrest[h] >= 40) { p++; by.set(G.owner[h], (by.get(G.owner[h]) || 0) + 1); } if (p > protest[0]) { const x = [...by].sort((x, y) => y[1] - x[1])[0]; protest = [p, `${cname(x[0])} ${x[1]}, day ${d}`]; }
    }
    if (d % 365 === 0) { const e = G.ec[P], so = G.so[P], pk = (await packString(serialize())).length / 1024; out.push(`year ${d / 365}: stability ${so.stab.toFixed(0)}, growth ${(e.growth || 0).toFixed(1)}, output ${e.gdp.toFixed(0)}, save ${pk.toFixed(0)} KB`); }
  }
  for (const [, t] of seen.notes) { const k = plain(t); kinds[k] = (kinds[k] || 0) + 1; } for (const t of seen.cards) { const k = plain(t); cardKinds[k] = (cardKinds[k] || 0) + 1; }
  const D = 365 * years, W = [...wars.values()], top = (o, k) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, k).map(([t, v]) => `${v}x ${t}`).join(' | '), f = m => months[m] ? `${m} ${months[m]} months: cards ${(n[m][0] / months[m]).toFixed(1)}, messages ${(n[m][1] / months[m]).toFixed(1)}, journal ${(n[m][2] / months[m]).toFixed(1)} a month` : '';
  console.log(`== ${dir} ${a3} ${seed} ${cards} ${foe}`); for (const x of out) console.log('  ' + x);
  const st = W.filter(w => !w.reb), rb = W.filter(w => w.reb), len = w => (w.end || D) - w.from;
  console.log(`  wars between states ${st.length}, still on ${st.filter(w => !w.end).length}: ${st.map(w => `${cname(w.a)}-${cname(w.b)} ${len(w)}${w.end ? '' : '+'}`).join(', ')}`);
  console.log(`  rebels and civil wars ${rb.length}, still on ${rb.filter(w => !w.end).length}, longer than a year ${rb.filter(w => len(w) > 365).length}: ${rb.sort((x, y) => len(y) - len(x)).slice(0, 5).map(w => `${cname(w.a)}-${cname(w.b)} ${len(w)}${w.end ? '' : '+'}`).join(', ')}`);
  console.log(`  countries gone: ${gone.join(', ') || 'none'} | stability under 20 at some time: ${[...low].join(', ') || 'none'} | most protests ${protest.join(' ')}`);
  console.log(`  ${f('peace')} ${f('war')}`); console.log('  cards: ' + top(cardKinds, 8)); console.log('  messages: ' + top(kinds, 12)); if (months.war) console.log('  journal in war: ' + top(lines, 14));
  console.log(`  ${(ms / D).toFixed(1)} ms a day, errors ${seen.errors.length + seen.cardErrors.length} ${[...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 2).join(' | ')}, broken numbers ${badNumbers(G).length}`);
})();
