// The values behind wars, incidents and alliances (SYS-10): how the world runs with them, against the targets of design/values.md.
// A report with targets, no pass or fail for one game: node tests/values_t.js [FOLDER] [country] [days] [game numbers...]
const { boot, start, seen } = require('./lib.js'); const [, , dir = '.', me = 'CHE', days = 1095, ...seeds] = process.argv;
(async () => {
  await boot(require('path').resolve(dir), { cards: 'last' }); const all = [];
  for (const seed of (seeds.length ? seeds : [7, 991, 2026, 31]).map(Number)) {
    start(me, seed); const P = G.player, n = c => (M.countries[c] || {}).a3, dec = Pol.declare, sanc = Pol.sanction, x = { seed, wars: [], inc: 0, incUs: 0, kinds: {}, ally: 0, join: 0, sanc: 0, said: 0, born: 0, alarm: 0, claims: 0 }, ids = new Set(), known = new Set((G.dip.fp || []).map(f => f.a + ':' + f.b)), al = new Set(), cl = new Set(); let last = 0;
    Pol.declare = function (a, b, o) { const was = atWar(a, b), w = Causes.wish(a, b), r = Causes.odds(a, b).ratio; const y = dec.call(this, a, b, o); if (!was && atWar(a, b)) x.wars.push({ t: `${n(a)}>${n(b)}`, d: G.day, r: +r.toFixed(2), w: Causes.reasons(w, 3).map(v => v.join(' ')), join: G.wars.filter(v => v.help === b && v.start === G.day).map(v => n(v.a)) }); return y; };
    for (let d = 0; d < +days; d++) {
      tickDay(); if (G.day % 10) continue; for (const i of G.dip.inc || []) if (!ids.has(i.id)) { ids.add(i.id); x.inc++; if (i.v === P || i.a === P) x.incUs++; x.kinds[i.k] = (x.kinds[i.k] || 0) + 1; }
      for (const [a, b] of G.dip.allies) al.add(Math.min(a, b) + ':' + Math.max(a, b)); for (const c of G.dip.claims) cl.add(c.id + ':' + c.c); for (const f of G.dip.fp) if (!known.has(f.a + ':' + f.b)) { known.add(f.a + ':' + f.b); x.born++; } const A = G.dip.watch.a; for (const q in A) if (A[q].on) x.alarm++;
    }
    Pol.declare = dec; x.ally = al.size; x.claims = cl.size; x.sanc = G.dip.sanc.length; x.alarm = Math.round(x.alarm / (days / 10)); x.end = G.dip.allies.map(v => v.map(n).join('-')).join(' '); all.push(x);
    console.log(`\n${me} ${seed}, ${Math.round(days / 365)} years: wars by choice ${x.wars.length}, incidents ${x.inc} (with us ${x.incUs}) ${JSON.stringify(x.kinds)}, alliances made ${x.ally}, claims ${x.claims}, new disputes ${x.born}, sanctions at the end ${x.sanc}, borders on alert ${x.alarm}, tension ${Math.round(G.dip.tension)}, defaults ${G.ec.filter(e => e && e.bankrupt > 0).length}, errors ${seen.errors.length} ${seen.errors[0] || ''}`);
    for (const w of x.wars) console.log(`  ${w.t} day ${w.d}, ratio ${w.r}, helped by ${w.join.join(' ') || 'nobody'}: ${w.w.join('; ')}`); console.log('  alliances: ' + x.end);
  }
  const y = +days / 365, m = f => all.reduce((s, x) => s + f(x), 0) / all.length, T = (t, v, a, b) => console.log(`${v >= a && v <= b ? 'in  ' : 'OUT '} ${t}: ${v.toFixed(1)}, target ${a} to ${b}`); console.log('');
  T('wars by choice in three years', m(x => x.wars.length) * 3 / y, 2, 7); T('incidents in Europe a month', m(x => x.inc) / y / 12, 1, 3); T('alliances made in three years', m(x => x.ally) * 3 / y, 6, 30); T('wars where the attacker is weaker, share', m(x => x.wars.filter(w => w.r < 1).length) / Math.max(0.1, m(x => x.wars.length)), 0.02, 0.5); T('claims in three years', m(x => x.claims) * 3 / y, 4, 20); T('new disputes in three years', m(x => x.born) * 3 / y, 2, 15);
})();
