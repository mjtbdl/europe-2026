// Same result? Plays a game and writes a short mark of the whole state every 10 days.
// node tests/same_t.js FOLDER COUNTRY SEED DAYS [war]  prints the marks. Two game folders with the same rules print the same lines.
const { boot, start, seen } = require('./lib.js'), crypto = require('crypto');
const [dir, a3 = 'TUR', seed = 2026, days = 200, war] = process.argv.slice(2);
(async () => {
  await boot(dir, { cards: 'last' }); start(a3, +seed);
  const full = [], add = G => { for (const x of G.log) { if (x === add.top) break; full.push(x.d + ' ' + x.t); } add.top = G.log[0]; };
  // the whole state as text. Leaves out the time of the start and notes that only one of the two versions keeps
  const text = () => { const o = Object.assign({}, getG()); for (const k of ['created', 'rv', 'timed', 'dmg', 'news', 'res', 'seed0']) delete o[k]; o.bat = [...battles]; return JSON.stringify(o, (k, v) => k === 'started' && v === undefined ? undefined : taReplacer(k, v)); };
  for (let d = 1; d <= +days; d++) {
    if (war && d % 200 === 20) { const P = getG().player, t = Pol.neighbours(P).find(k => k < NC() && getG().ec[k] && !atWar(P, k) && M.countries[k].hexes > 5); if (t != null) Pol.declare(P, t); }
    tickDay(); add(getG());
    if (d % 10 === 0) console.log(d, crypto.createHash('sha1').update(text()).digest('hex').slice(0, 16), crypto.createHash('sha1').update(full.join('\n') + JSON.stringify(seen.notes)).digest('hex').slice(0, 12), 'seed', getG().seed, 'journal', full.length, 'wars', getG().wars.length);
  }
  if (seen.errors.length) console.log('errors', seen.errors.length, seen.errors.slice(0, 3));
})();
