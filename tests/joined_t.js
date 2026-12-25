// What only shows in a whole game: how long wars last, chains of collapse, size of the save, how many cards and messages the player gets.
// node tests/joined_t.js FOLDER COUNTRY NUMBER YEARS [first|last] [ENEMY]   With an enemy (GRC) the player attacks him on day 60 with 32 brigades.
// BUSY=1: the player also does something about every six days (budget, programmes, diplomats, envoys, spies, claims, local measures, forts, training).
// Windows are slips with a report that come by themselves. The slip of a tap of the player is not counted. A message at the place of a report of the same day is left out, as on the screen.
const { boot, start, seen, badNumbers } = require('./lib.js');
(async () => {
  const [, , dir, a3 = 'TUR', seed = 7, years = 3, cards = 'last', foe = ''] = process.argv; await boot(dir, { cards }); global.peaceTermsDialog = function () { }; let reports = 0; const told = new Set(), rk = {}, note0 = UI.notify;
  global.Slip = { report(x) { reports++; if (x.h != null) { told.add(G.day + ':' + x.h); for (let i = seen.notes.length - 1; i >= 0 && seen.notes[i][0] === G.day; i--) if (seen.notes[i][2] === x.h) seen.notes.splice(i, 1); } const k = plain(x.t); rk[k] = (rk[k] || 0) + 1; } };
  UI.notify = (t, k, h = -1) => { if (h >= 0 && told.has(G.day + ':' + h)) return; note0(t, k, h); seen.notes.at(-1)[2] = h; };
  start(a3, +seed);
  const P = G.player, rebel = c => ['rebel', 'civil', 'breakaway'].includes(M.countries[c].kind), wars = new Map(), gone = [], land = new Map(), months = { peace: 0, war: 0 }, n = { peace: [0, 0, 0, 0], war: [0, 0, 0, 0] }, kinds = {}, cardKinds = {}, low = new Set(), out = []; let ms = 0, protest = [0, ''];
  // a message without its names and numbers, to see which kind comes most often
  const plain = t => { let s = t; for (const c of M.countries) if (c.n.length > 3) s = s.split(c.n).join('X'); return s.replace(/[\d.,]+/g, '#').slice(0, 70); };
  const alive = c => { const l = G.units.some(u => u.c === c); return l || M.playable.some(h => G.owner[h] === c); };
  let a = 0, b = 0, j = 0, rp = 0; const log = logMsg; let logs = 0; const lines = {}; logMsg = function (...x) { logs++; if (enemiesOf(P).some(c => !rebel(c))) { const k = plain(String(x[0])); lines[k] = (lines[k] || 0) + 1; } return log.apply(this, x); };
  // a player who acts: always the same actions in the same order
  const act = { n: 0 }, busy = d => {
    const e = G.ec[P], nb = Pol.neighbours(P).filter(c => G.ec[c]), pick = l => l[act.n % l.length]; if (d % 6 || !nb.length) return; act.n++; const t = nb[(act.n / 9 | 0) % nb.length], own = ownHexes(P), R = [...new Set(own.map(h => M.region[h]))];
    try { [() => { const k = pick(['tax', 'wel', 'edu', 'infra', 'mil']); e[k] += act.n % 2 ? 1 : -1; }, () => Pol.improve(P, t), () => Ops.start({ k: 'envoy', c: P, t, deal: pick(['trade', 'nap', 'pass', 'alliance']), days: 10 }),
      () => { const sp = G.dip.spy[P]; sp.net[t] = Math.max(sp.net[t] || 0, 70); Pol.spyStart(P, t, pick(['sabotage', 'opp', 'tech', 'rebels', 'vote', 'intel']), 0); }, () => { if (e.progs.length < 3) Econ.startProg(P, pick(['industry', 'infra', 'farm', 'tourism', 'energy']), 'region', pick(R)); },
      () => { const k = pick(['police', 'talks', 'schools', 'curfew', 'arrests']), h = own[(act.n * 37) % own.length], D = LOCAL[k].scope === 'district'; Local.start(P, k, LOCAL[k].scope, D ? M.district[h] : M.region[h]); }, () => { const h = own.find(h => Econ.canProject(P, 'fort', h).ok); if (h != null) { e.debt += Econ.projectCost(P, 'fort'); Ops.start({ k: 'proj', c: P, h, p: 'fort', days: PROJ_DAYS.fort }); } },
      () => { for (const k of ['infantry', 'armour']) G.cs[P].queue.push({ t: k, left: 40, total: 40 }); }, () => { const kr = Pol.kinRegions(P, t); Pol.startClaim(P, t, kr.length ? kr[0].r : -1, true, kr.length ? 'region' : 'country'); }][act.n % 9](); } catch (x) { seen.errors.push('action ' + act.n % 9 + ' ' + x.message); }
  };
  for (let d = 1; d <= 365 * years; d++) {
    if (foe && d === 60) {
      const t = cidx(foe), f = frontHexes(P, [t]); G.units.filter(u => u.c === P).slice(0, 32).forEach((u, i) => { u.h = f[i % f.length]; u.army = 1; }); rebuildIndex(); declareWar(P, t);
      G.armies.push({ id: 1, name: '1st Army', mode: 'offensive', enemy: t, target: M.countries[t].cap, thr: 1, gen: newGeneral(P) });
    }
    if (process.env.BUSY) busy(d); const t0 = process.hrtime.bigint(); tickDay(); ms += Number(process.hrtime.bigint() - t0) / 1e6;
    for (const w of G.wars) if (!wars.has(w)) wars.set(w, { a: w.a, b: w.b, from: d === 1 ? 0 : d, reb: rebel(w.a) || rebel(w.b) });
    for (const [w, x] of wars) if (!x.end && !G.wars.includes(w)) x.end = d;
    if (d % 30 === 0) {
      const m = enemiesOf(P).some(c => !rebel(c)) ? 'war' : 'peace'; months[m]++; n[m][0] += seen.cards.length - a; n[m][1] += seen.notes.length - b; n[m][2] += logs - j; n[m][3] += reports - rp; rp = reports; a = seen.cards.length; b = seen.notes.length; j = logs;
      for (let c = 0; c < NC(); c++) { if (!G.so[c] || rebel(c)) continue; if (G.so[c].stab < 20) low.add(cname(c)); if (G.so[c].civil) low.add(cname(c) + ' (civil war)'); if (!land.has(c)) land.set(c, 1); if (land.get(c) && !alive(c)) { land.set(c, 0); gone.push(cname(c) + ' day ' + d); } }
      const by = new Map(); let p = 0; for (const h of M.playable) if (G.unrest[h] >= 40) { p++; by.set(G.owner[h], (by.get(G.owner[h]) || 0) + 1); } if (p > protest[0]) { const x = [...by].sort((x, y) => y[1] - x[1])[0]; protest = [p, `${cname(x[0])} ${x[1]}, day ${d}`]; }
    }
    if (d % 365 === 0) { const e = G.ec[P], so = G.so[P], pk = (await packString(serialize())).length / 1024; out.push(`year ${d / 365}: stability ${so.stab.toFixed(0)}, growth ${(e.growth || 0).toFixed(1)}, output ${e.gdp.toFixed(0)}, save ${pk.toFixed(0)} KB`); }
  }
  for (const [, t] of seen.notes) { const k = plain(t); kinds[k] = (kinds[k] || 0) + 1; } for (const t of seen.cards) { const k = plain(t); cardKinds[k] = (cardKinds[k] || 0) + 1; }
  const D = 365 * years, W = [...wars.values()], top = (o, k) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, k).map(([t, v]) => `${v}x ${t}`).join(' | '), f = m => months[m] ? `${m} ${months[m]} months: cards ${(n[m][0] / months[m]).toFixed(1)}, windows with reports ${(n[m][3] / months[m]).toFixed(1)}, messages ${(n[m][1] / months[m]).toFixed(1)}, journal ${(n[m][2] / months[m]).toFixed(1)} a month` : '';
  console.log(`== ${dir} ${a3} ${seed} ${cards} ${foe}`); for (const x of out) console.log('  ' + x);
  const st = W.filter(w => !w.reb), rb = W.filter(w => w.reb), len = w => (w.end || D) - w.from;
  console.log(`  wars between states ${st.length}, still on ${st.filter(w => !w.end).length}: ${st.map(w => `${cname(w.a)}-${cname(w.b)} ${len(w)}${w.end ? '' : '+'}`).join(', ')}`);
  console.log(`  rebels and civil wars ${rb.length}, still on ${rb.filter(w => !w.end).length}, longer than a year ${rb.filter(w => len(w) > 365).length}: ${rb.sort((x, y) => len(y) - len(x)).slice(0, 5).map(w => `${cname(w.a)}-${cname(w.b)} ${len(w)}${w.end ? '' : '+'}`).join(', ')}`);
  console.log(`  countries gone: ${gone.join(', ') || 'none'} | stability under 20 at some time: ${[...low].join(', ') || 'none'} | most protests ${protest.join(' ')}`);
  console.log(`  ${f('peace')} ${f('war')}`); console.log('  cards: ' + top(cardKinds, 8)); console.log('  windows: ' + top(rk, 12)); console.log('  messages: ' + top(kinds, 12)); if (months.war) console.log('  journal in war: ' + top(lines, 14));
  console.log(`  ${(ms / D).toFixed(1)} ms a day, errors ${seen.errors.length + seen.cardErrors.length} ${[...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 2).join(' | ')}, broken numbers ${badNumbers(G).length}`);
})();
