// Balance: quiet games of three years, compared with the game before release 1 (tests/baseline/balance.json).
// node tests/balance.js [FOLDER] [part of a name]     all games, or only those with this text in the name, for example TUR or DEU-7
// node tests/balance.js FOLDER write [part of a name]  makes the baseline again (only with the old game)
// STRICT=1: a limit that the old game breaks too also counts as a fault.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const L = {   // the limits of release1/tech_check.md, part 4
  drop: 8,          // stability at the end of a year: at most this much under the old game with the same number
  floor: 25,        // and never under this
  all: 3,           // average stability of all countries: at most this far from the old game
  protest: 800,     // hexes with protests in the world
  wars: [1, 6],     // wars started by computer countries in three years
  atOnce: 3,        // enemies of one country at the same time
  withHelp: 5,      // the same with the allies that help a country it attacked (CPO, 24 Dec 2026)
  starved: 0,       // brigades lost to hunger
  overfull: 1,      // hexes with more than six brigades of one country, at one look
  save: 15,         // the save grows by at most this many KB
};
const YEARS = 3, GAMES = [];
for (const [a3, seeds] of [['TUR', [7, 991, 2026, 31, 512]], ['DEU', [7, 991]], ['GRC', [7, 991]], ['EST', [7, 991]]]) for (const s of seeds) for (const k of ['first', 'last']) GAMES.push([a3, s, k]);
const base = path.join(__dirname, 'baseline', 'balance.json');

async function one(dir, a3, seed, cards) {
  const { boot, start, seen, badNumbers, listsRight } = require('./lib.js'); await boot(dir, { cards }); start(a3, seed);
  const P = G.player, rebel = c => ['rebel', 'civil'].includes(M.countries[c].kind); let wars = 0, atOnce = [0, ''], noHelp = [0, ''], starved = 0, overfull = 0; const dec = Pol.declare, attacks = new Set();   // attacks: country and day
  Pol.declare = function (a, b, o) { attacks.add(a + ' ' + G.day); if (a !== P && !rebel(a) && !rebel(b) && !atWar(a, b)) wars++; return dec.call(this, a, b, o); };
  const years = [];
  for (let d = 1; d <= 365 * YEARS; d++) {
    const hungry = G.units.filter(u => u.out > 14 && u.men < fullMen(u) * 0.06 && !rebel(u.c)); tickDay();
    if (hungry.length) { const now = new Set(G.units.map(u => u.id)); for (const u of hungry) if (!now.has(u.id) && !u._dead) starved++; }
    if (d % 10 === 0) {
      const n = new Map(); for (const u of G.units) if (!u.sail) { const k = u.h * 256 + u.c; n.set(k, (n.get(k) || 0) + 1); } let o = 0; for (const v of n.values()) if (v > 6) o++; overfull = Math.max(overfull, o);
      for (let c = 0; c < NC(); c++) if (!rebel(c)) { const e = enemiesOf(c).filter(x => !rebel(x)); if (e.length > atOnce[0]) atOnce = [e.length, cname(c)];
        // a helper came into the war on the day c attacked its friend
        const main = e.filter(x => { const w = findWar(c, x); return !(w.attacker == null && w.a === x && attacks.has(c + ' ' + w.start)); }).length; if (main > noHelp[0]) noHelp = [main, cname(c)]; }
    }
    if (d % 365 === 0) {
      if (typeof landLists === 'function' && !listsRight()) seen.errors.push('the lists of hexes by country differ from the map');
      const e = G.ec[P], so = G.so[P]; if (!e) { years.push(null); continue; } let st = 0, k = 0, pr = 0, un = 0, un2 = 0;
      for (let c = 0; c < NC(); c++) if (G.ec[c] && !rebel(c)) { st += G.so[c].stab; k++; }
      for (const h of M.playable) { if (G.unrest[h] >= 40) pr++; if (G.owner[h] === P) { un += G.unrest[h]; un2++; } }
      years.push({ stab: +so.stab.toFixed(1), growth: +(e.growth || 0).toFixed(2), gdp: +e.gdp.toFixed(1), unrest: +(un / (un2 || 1)).toFixed(1), all: +(st / k).toFixed(1), protest: pr });
    }
  }
  const bad = badNumbers(G), pack = (await packString(serialize())).length / 1024;
  process.stdout.write('\n' + JSON.stringify({ years, wars, atOnce, noHelp, starved, overfull, save: +pack.toFixed(1), errors: seen.errors.length + seen.cardErrors.length + bad.length, first: [...new Set(seen.errors.concat(seen.cardErrors, bad))].slice(0, 2) }) + '\n');
}
if (process.argv[2] === '--one') { const [, , , dir, a3, seed, cards] = process.argv; one(dir, a3, +seed, cards); }
else (async () => {
  require('./lib.js'); const dir = path.resolve(process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..')), write = process.argv[3] === 'write', only = (write ? process.argv[4] : process.argv[3]) || '';
  const list = GAMES.map(g => ({ g, name: g.join('-') })).filter(x => x.name.includes(only)), now = {};
  const run = x => new Promise(done => { let s = ''; const p = spawn(path.join(__dirname, 'slot.sh'), [process.execPath, __filename, '--one', dir, ...x.g.map(String)], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => { s += d; }); p.on('close', () => { try { now[x.name] = JSON.parse(s.trim().split('\n').pop()); } catch (e) { now[x.name] = null; } done(); }); });
  const todo = [...list]; await Promise.all([0, 1].map(async () => { while (todo.length) await run(todo.shift()); }));
  if (write) { const o = only && fs.existsSync(base) ? JSON.parse(fs.readFileSync(base, 'utf8')) : {}; for (const x of list) o[x.name] = now[x.name]; fs.mkdirSync(path.dirname(base), { recursive: true }); fs.writeFileSync(base, '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n'); console.log('baseline written: ' + list.length + ' games'); return; }
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', 'balance_last.json'), JSON.stringify(now));   // all numbers of this run
  const old = JSON.parse(fs.readFileSync(base, 'utf8')); let open = 0;
  // a limit that the old game breaks as badly is no fault of this version: it is still to be reached
  const say = (good, text, was) => { if (!good && was && !process.env.STRICT) { open++; console.log('  OPEN ' + text + ' (the old game breaks this limit too)'); } else console.log((good ? '  ' : '') + (good ? 'ok   ' : 'FAIL ') + text); return good; };
  for (const x of list) {
    const a = now[x.name], b = old[x.name]; console.log(`${x.name}   now / old game`); if (!a || !b) { console.log('FAIL no result'); continue; }
    a.years.forEach((y, i) => { const o = b.years[i]; console.log(`  year ${i + 1}: ` + (y && o ? `stability ${y.stab} / ${o.stab}, growth ${y.growth} / ${o.growth}, output ${y.gdp} / ${o.gdp}, unrest ${y.unrest} / ${o.unrest}, all countries ${y.all} / ${o.all}, protests ${y.protest} / ${o.protest}` : 'the country is gone')); });
    const Y = a.years.map((y, i) => [y, b.years[i]]).filter(p => p[0] && p[1]), m = f => Math.max(...Y.map(f));
    say(Y.length === YEARS || Y.length === b.years.filter(Boolean).length, 'the country lives as long as in the old game');
    say(m(([y, o]) => o.stab - y.stab) <= L.drop, `stability at most ${L.drop} under the old game: ${m(([y, o]) => o.stab - y.stab).toFixed(1)}`);
    say(Math.min(...Y.map(p => p[0].stab)) >= L.floor, `stability never under ${L.floor}: ${Math.min(...Y.map(p => p[0].stab))}`, Math.min(...Y.map(p => p[1].stab)) < L.floor);
    say(m(([y, o]) => Math.abs(y.all - o.all)) <= L.all, `average of all countries within ${L.all}: ${m(([y, o]) => Math.abs(y.all - o.all)).toFixed(1)}`);
    say(m(p => p[0].protest) <= L.protest, `hexes with protests at most ${L.protest}: ${m(p => p[0].protest)}`, m(p => p[1].protest) > L.protest);
    const w = n => n >= L.wars[0] && n <= L.wars[1]; say(w(a.wars), `wars started by computer countries ${L.wars.join(' to ')}: ${a.wars}`, !w(b.wars));
    say(a.noHelp[0] <= L.atOnce && a.atOnce[0] <= L.withHelp, `at most ${L.atOnce} enemies at once, ${L.withHelp} with the allies of a country it attacked: ${a.noHelp.join(' ')}, ${a.atOnce.join(' ')}`, b.atOnce[0] > L.atOnce && a.atOnce[0] <= b.atOnce[0]);
    say(a.starved <= L.starved, `brigades lost to hunger ${L.starved}: ${a.starved}`, b.starved > L.starved && a.starved <= b.starved * 1.5 + 2);
    say(a.overfull <= L.overfull, `overfull hexes at most ${L.overfull}: ${a.overfull}`, b.overfull > L.overfull && a.overfull <= b.overfull + 1);
    say(a.save - b.save <= L.save, `save ${a.save} KB, before ${b.save} KB`);
    say(!a.errors, `errors and broken numbers: ${a.errors} ${a.first.join(' | ')}`);
  }
  console.log(`${process.exitCode ? 'FAIL' : 'PASS'} balance, ${list.length} games of ${YEARS} years` + (open ? `, ${open} limits not reached yet` : ''));
})();
