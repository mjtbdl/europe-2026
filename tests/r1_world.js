// The world of computer countries: how wars are prepared and how they begin. A report, no checks.
// node tests/r1_world.js [FOLDER] [country] [days] [game numbers...]
const { boot, start, seen, opt, badNumbers } = require('./lib.js'); const [, , dir = '/home/claude/dev/game', me = 'TUR', days = 1090, ...seeds] = process.argv;
(async () => {
  await boot(dir, { cards: 'last' });
  for (const seed of seeds.length ? seeds : [7]) {
    start(me, +seed); const n = c => M.countries[c].a3, W = new Map(), P = G.player, plans = new Map(), at = (c, t) => { const S = new Set(facing(c, [t])); let k = 0; for (const u of G.units) if (u.c === c && S.has(u.h)) k++; return k; }, all = c => G.units.filter(u => u.c === c).length;
    for (const w of G.wars) W.set(w.a + ':' + w.b, { a: w.a, b: w.b, s: 0 }); let over = 0, looks = 0, ms = Date.now(), moved = 0; const dec = Pol.declare, st = [];
    Pol.declare = function (a, b, o) { const p = plans.get(a + ':' + b), x = { a, b, s: G.day, own: 1, near: at(a, b), all: all(a), foe: at(b, a), foeAll: all(b), warn: p ? G.day - p.s : -1 }, was = atWar(a, b), r = dec.call(this, a, b, o); if (!was && atWar(a, b)) W.set(a + ':' + b + ':' + G.day, x); return r; };   // a truce stops the declaration of a computer country: no war
    for (let d = 0; d < +days; d++) {
      tickDay(); for (const k in G.aiPlan || {}) { const p = G.aiPlan[k], q = k + ':' + p.t; if (!plans.has(q) || plans.get(q).l < G.day - 1) plans.set(q, { c: +k, t: p.t, s: G.day, j: p.j }); plans.get(q).l = G.day; }
      for (const w of G.wars) { const e = [...W.values()].reverse().find(x => x.a === w.a && x.b === w.b); if (e) e.l = G.day; else W.set(w.a + ':' + w.b + ':' + G.day, { a: w.a, b: w.b, s: G.day, l: G.day }); }
      if (G.day % 30 === 0) { looks++; const m = {}; for (const u of G.units) if (!u.sail) m[u.c + ':' + u.h] = (m[u.c + ':' + u.h] || 0) + 1; for (const k in m) if (m[k] > STACK) over++; moved += (G.mass || []).reduce((s, x) => s + x.n, 0); }
      if (G.day % 365 === 0) { const l = G.so.filter((x, c) => x && G.ec[c]); st.push(`${Math.round(G.so[P].stab)}/${Math.round(l.reduce((s, x) => s + x.stab, 0) / l.length)}`); }
    }
    Pol.declare = dec; const L = [...W.values()];
    console.log(`\n${me} ${seed}: day ${G.day}, ${((Date.now() - ms) / +days).toFixed(1)} ms a day, stability of ${me}/average each year ${st.join(' ')}, sanctions ${G.dip.sanc.length} (on us ${G.dip.sanc.filter(x => x[1] === P).length}), overfull ${(over / looks).toFixed(2)}, brigades at borders in peace ${(moved / looks).toFixed(0)}, errors ${seen.errors.length} ${seen.errors.slice(0, 2)}, broken numbers ${badNumbers(G).length}`);
    console.log(`  wars by choice ${L.filter(x => x.own && x.a !== P).length}: ${L.filter(x => x.own).map(x => `${n(x.a)}>${n(x.b)} day ${x.s}${x.l < G.day - 1 ? ' to ' + x.l : ' on'}, warning ${x.warn}, ${x.near} of ${x.all} at the border, they ${x.foe} of ${x.foeAll}`).join(' | ')}`);
    console.log(`  joined: ${L.filter(x => !x.own && x.s).map(x => `${n(x.a)}>${n(x.b)} ${x.s}-${x.l}`).join(' | ')}`); console.log(`  from the start: ${L.filter(x => !x.s).map(x => `${n(x.a)}>${n(x.b)} to ${x.l}`).join(' | ')}`);
    console.log(`  plans: ${[...plans.values()].map(p => `${n(p.c)}>${n(p.t)} ${p.j ? 'chance ' : ''}${p.s}-${p.l}${L.some(x => x.own && x.a === p.c && x.b === p.t && x.s - p.l < 3 && x.s >= p.l) ? ' war' : p.l >= G.day - 1 ? ' on' : ' off'}`).join(' | ')}`);
  }
})();
