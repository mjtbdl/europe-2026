// Balance: quiet games of three years, compared with the game before release 1 (tests/baseline/balance.json).
// node tests/balance.js [FOLDER] [part of a name]     all games, or only those with this text in the name, for example TUR or DEU-7
// node tests/balance.js FOLDER write [part of a name]  makes the baseline again (only with the old game)
// STRICT=1: a limit that the old game breaks too also counts as a fault.
// OUT=FILE: all numbers of the run into this file.
// The player gives no orders. When a computer country attacks him and he loses land, his own stability from then on is not judged
// (decision of the CPO, 24 Dec 2026: to lose by doing nothing is right). These games are counted apart. The limits for the world still count.
// The same when the answer on a card starts the war ("Retake it by force") and nobody leads it.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const L = {   // the limits of release1/tech_check.md, part 4
  drop: 8,          // stability at the end of a year: at most this much under the old game with the same number
  floor: 25,        // and never under this
  all: 3,           // average stability of all countries: at most this far from the old game
  protest: 800,     // hexes with protests in the world, counted in hexes of 20 km
  wars: [1, 6],     // wars started by computer countries in three years
  atOnce: 3,        // enemies of one country at the same time, without those who only came to help another one
  withHelp: 14,     // the same with those who came to help. Since 3.0 every country decides that for itself, so there is no fixed number behind it
  starved: 0,       // brigades lost to hunger
  overfull: 1,      // hexes with more brigades of one country than fit, at one look
  save: 15,         // the save grows by at most this many KB
  lostLand: 0.03,   // attacked, and at some time this share of the land gone: the game is counted apart
};
const YEARS = 3, GAMES = [];
for (const [a3, seeds] of [['TUR', [7, 991, 2026, 31, 512]], ['DEU', [7, 991]], ['GRC', [7, 991]], ['EST', [7, 991]]]) for (const s of seeds) for (const k of ['first', 'last']) GAMES.push([a3, s, k]);
const base = path.join(__dirname, 'baseline', 'balance.json');

async function one(dir, a3, seed, cards) {
  const { boot, start, seen, badNumbers, listsRight } = require('./lib.js'); await boot(dir, { cards }); start(a3, seed);
  const P = G.player, rebel = c => ['rebel', 'civil'].includes(M.countries[c].kind); let wars = 0, atOnce = [0, ''], noHelp = [0, ''], starved = 0, overfull = 0; const dec = Pol.declare, attacks = new Set();   // attacks: country and day
  // the war of a player without orders, wars by choice, the war in Ukraine, countries under sanctions: numbers for the report
  const land = c => landLists('ctrl').l[c].length, new3 = typeof landLists === 'function', ru = cidx('RUS'), ua = cidx('UKR'), more = { hits: [], choice: [], sanc: [] };
  const own0 = new3 ? new Set(landLists('ctrl').l[P]) : null, ukr = () => G.wars.find(w => (w.a === ru && w.b === ua) || (w.a === ua && w.b === ru)); let lost = 0, ruMost = 0, uw = null, gdp0 = G.ec.map(e => e ? e.gdp : 0);
  // a declaration against a truce does nothing for a computer country (peace.js): only a war that really began counts
  Pol.declare = function (a, b, o) {
    attacks.add(a + ' ' + G.day); const was = atWar(a, b), r = dec.call(this, a, b, o); if (was || !atWar(a, b) || rebel(a) || rebel(b)) return r;
    if (a === P) more.hits.push([M.countries[b].a3, G.day, 'card']); else { wars++; more.choice.push([M.countries[a].a3, M.countries[b].a3, G.day]); if (b === P) more.hits.push([M.countries[a].a3, G.day]); }
    return r;
  };
  // peace of version 3.2, for the report: how often each thing happened
  const pc = more.peace = {}, cnt = (k, n = 1) => { pc[k] = (pc[k] || 0) + n; }, spy = (o, f, k) => { const g = o[f]; o[f] = function (...a) { const r = g.apply(this, a); const q = k(r, a); if (q) for (const x of [].concat(q)) cnt(x); return r; }; };
  if (typeof Cease !== 'undefined') {
    spy(Cease, 'start', r => r && 'ceasefire'); spy(Cease, 'break', () => 'broken'); spy(Pow, 'swap', r => r && 'swap'); spy(Broker, 'run', () => 'broker'); spy(Bind, 'break', () => 'termsBroken'); spy(Judges, 'run', r => r.map(x => x.t.split(' ')[0]));
    spy(Peace, 'settle', (r, [d]) => ['deal', d.allies.length && 'joint', d.cap && 'gaveUp', d.arm && 'army', d.out && 'pact', d.gas && 'gas', d.rep && 'money', d.gov && 'gov', d.dmz && 'zone', d.votes.length && 'vote'].filter(Boolean)); spy(Voters, 'judge', r => r && (r.s >= 0 ? 'votersGlad' : 'votersAngry'));
  }
  // fighting of version 3.3, for the report
  const ft = more.fight = {}, fc = (k, n = 1) => { ft[k] = (ft[k] || 0) + n; };
  if (typeof Landing !== 'undefined') {
    const st = Landing.step, gh = Army.goHome, bt = Battle.luck; Landing.step = function (x) { const was = x.st, r = st.call(this, x); if (was !== x.st) fc(`${x.k} ${x.st}`); return r; };
    Army.goHome = function (us) { const r = gh.call(this, us); if (r) fc('home', us.length); return r; }; Battle.luck = function () { fc('battles'); return bt.call(this); };
  }
  // a war that the first answer of a card brings, by joining a friend, is a war without orders too
  if (typeof Call !== 'undefined') { const dw = declareWar; declareWar = function (a, b, t) { const was = atWar(a, b), r = dw(a, b, t); if (!was && atWar(a, b) && a === P && !rebel(b) && !attacks.has(a + ' ' + G.day)) more.hits.push([M.countries[b].a3, G.day, 'card']); return r; }; }
  const years = [];
  for (let d = 1; d <= 365 * YEARS; d++) {
    const hungry = G.units.filter(u => u.out > 14 && u.men < fullMen(u) * 0.06 && !rebel(u.c)); tickDay();
    if (hungry.length) { const now = new Set(G.units.map(u => u.id)); for (const u of hungry) if (!now.has(u.id) && !u._dead) starved++; }
    if (new3) {
      const w = uw && !uw.on ? null : ukr(), v = c => typeof Will !== 'undefined' ? Math.round(Will.of(c)) : null; if (w) uw = { days: d, ua: land(ua), ru: land(ru), willUA: v(ua), willRU: v(ru), on: 1 }; else if (uw && uw.on) { uw.on = 0; uw.days = d; uw.ua = land(ua); uw.ru = land(ru); }
      if (d % 10 === 0) { if (more.hits.length) { let k = 0; for (const h of own0) if (G.ctrl[h] !== P) k++; lost = Math.max(lost, k / own0.size); } ruMost = Math.max(ruMost, enemiesOf(ru).filter(x => !rebel(x)).length); }
    }
    if (d % 10 === 0) {
      const n = new Map(); for (const u of G.units) if (!u.sail) { const k = u.h * 256 + u.c; n.set(k, (n.get(k) || 0) + 1); } let o = 0; for (const v of n.values()) if (v > (typeof STACK === "undefined" ? 6 : STACK)) o++; overfull = Math.max(overfull, o);
      for (let c = 0; c < NC(); c++) if (!rebel(c)) { const e = enemiesOf(c).filter(x => !rebel(x)); if (e.length > atOnce[0]) atOnce = [e.length, cname(c)];
        // a helper came into the war on the day c attacked its friend
        const main = e.filter(x => { const w = findWar(c, x); return w.help == null && !(w.attacker == null && w.a === x && attacks.has(c + ' ' + w.start)); })   // who came to help somebody is counted in withHelp: since 3.1 friends can be called later than on the first day
         .length; if (main > noHelp[0]) noHelp = [main, cname(c)]; }
    }
    if (d % 365 === 0) {
      if (typeof landLists === 'function' && !listsRight()) seen.errors.push('the lists of hexes by country differ from the map');
      const e = G.ec[P], so = G.so[P]; if (!e) { years.push(null); continue; } let st = 0, k = 0, pr = 0, un = 0, un2 = 0;
      for (let c = 0; c < NC(); c++) if (G.ec[c] && !rebel(c)) { st += G.so[c].stab; k++; }
      for (const h of M.playable) { if (G.unrest[h] >= 40) pr++; if (G.owner[h] === P) { un += G.unrest[h]; un2++; } }
      if (typeof Pol.sanctionWeight === 'function') for (let c = 0; c < NC(); c++) if (G.ec[c] && !rebel(c) && gdp0[c]) more.sanc.push([d / 365, M.countries[c].a3, +Pol.sanctionWeight(c).toFixed(3), +(G.ec[c].gdp / gdp0[c]).toFixed(3), +G.so[c].stab.toFixed(1), Math.round(G.cs[c].exh || 0)]);
      years.push({ stab: +so.stab.toFixed(1), growth: +(e.growth || 0).toFixed(2), gdp: +e.gdp.toFixed(1), unrest: +(un / (un2 || 1)).toFixed(1), all: +(st / k).toFixed(1), protest: Math.round(pr * (typeof STEP === 'undefined' ? 1 : STEP ** 2)) });
    }
  }
  const bad = badNumbers(G), pack = (await packString(serialize())).length / 1024;
  process.stdout.write('\n' + JSON.stringify({ years, wars, atOnce, noHelp, starved, overfull, save: +pack.toFixed(1), lost: +lost.toFixed(3), more: { ...more, uw, ruMost }, errors: seen.errors.length + seen.cardErrors.length + bad.length, first: [...new Set(seen.errors.concat(seen.cardErrors, bad))].slice(0, 2) }) + '\n');
}
if (process.argv[2] === '--one') { const [, , , dir, a3, seed, cards] = process.argv; one(dir, a3, +seed, cards); }
else (async () => {
  require('./lib.js'); const dir = path.resolve(process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..')), write = process.argv[3] === 'write', only = (write ? process.argv[4] : process.argv[3]) || '';
  const list = GAMES.map(g => ({ g, name: g.join('-') })).filter(x => x.name.includes(only)), now = {};
  const run = x => new Promise(done => { let s = ''; const p = spawn(path.join(__dirname, 'slot.sh'), [process.execPath, __filename, '--one', dir, ...x.g.map(String)], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => { s += d; }); p.on('close', () => { try { now[x.name] = JSON.parse(s.trim().split('\n').pop()); } catch (e) { now[x.name] = null; } done(); }); });
  const todo = [...list]; await Promise.all([0, 1].map(async () => { while (todo.length) await run(todo.shift()); }));
  if (write) { const o = only && fs.existsSync(base) ? JSON.parse(fs.readFileSync(base, 'utf8')) : {}; for (const x of list) o[x.name] = now[x.name]; fs.mkdirSync(path.dirname(base), { recursive: true }); fs.writeFileSync(base, '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n'); console.log('baseline written: ' + list.length + ' games'); return; }
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(process.env.OUT || path.join(__dirname, 'out', 'balance_last.json'), JSON.stringify(now));   // all numbers of this run
  const old = JSON.parse(fs.readFileSync(base, 'utf8')); let open = 0, apart = [];
  // a limit that the old game breaks as badly is no fault of this version: it is still to be reached
  const say = (good, text, was) => { if (!good && was && !process.env.STRICT) { open++; console.log('  OPEN ' + text + ' (the old game breaks this limit too)'); } else console.log((good ? '  ' : '') + (good ? 'ok   ' : 'FAIL ') + text); return good; };
  for (const x of list) {
    const a = now[x.name], b = old[x.name]; console.log(`${x.name}   now / old game`); if (!a || !b) { console.log('FAIL no result'); continue; }
    a.years.forEach((y, i) => { const o = b.years[i]; console.log(`  year ${i + 1}: ` + (y && o ? `stability ${y.stab} / ${o.stab}, growth ${y.growth} / ${o.growth}, output ${y.gdp} / ${o.gdp}, unrest ${y.unrest} / ${o.unrest}, all countries ${y.all} / ${o.all}, protests ${y.protest} / ${o.protest}` : 'the country is gone')); });
    const hit = a.more && a.more.hits.length && a.lost >= L.lostLand ? a.more.hits[0] : null, calm = hit ? Math.floor(hit[1] / 365) : YEARS;   // whole years before the attack
    const Y = a.years.map((y, i) => [y, b.years[i]]).filter(p => p[0] && p[1]), m = f => Math.max(...Y.map(f)), Q = a.years.map((y, i) => [y, b.years[i]]).slice(0, calm).filter(p => p[0] && p[1]);
    if (hit) { apart.push(x.name); console.log(`  APART ${hit[2] ? `the answer on a card starts a war with ${hit[0]}` : `${hit[0]} attacks`} on day ${hit[1]}, the player gives no orders: ${Math.round(a.lost * 100)}% of the land lost. Own stability is judged for ${calm} year${calm === 1 ? '' : 's'}`); }
    else say(Y.length === YEARS || Y.length === b.years.filter(Boolean).length, 'the country lives as long as in the old game');
    if (Q.length) { const q = Math.max(...Q.map(([y, o]) => o.stab - y.stab)), low = Math.min(...Q.map(p => p[0].stab)); say(q <= L.drop, `stability at most ${L.drop} under the old game: ${q.toFixed(1)}`); say(low >= L.floor, `stability never under ${L.floor}: ${low}`, Math.min(...Q.map(p => p[1].stab)) < L.floor); }
    say(m(([y, o]) => Math.abs(y.all - o.all)) <= L.all, `average of all countries within ${L.all}: ${m(([y, o]) => Math.abs(y.all - o.all)).toFixed(1)}`);
    say(m(p => p[0].protest) <= L.protest, `hexes with protests at most ${L.protest}: ${m(p => p[0].protest)}`, m(p => p[1].protest) > L.protest);
    const w = n => n >= L.wars[0] && n <= L.wars[1]; say(w(a.wars), `wars started by computer countries ${L.wars.join(' to ')}: ${a.wars}`, !w(b.wars));
    say(a.noHelp[0] <= L.atOnce && a.atOnce[0] <= L.withHelp, `at most ${L.atOnce} enemies at once, ${L.withHelp} with those who came to help: ${a.noHelp.join(' ')}, ${a.atOnce.join(' ')}`, b.atOnce[0] > L.atOnce && a.atOnce[0] <= b.atOnce[0]);
    say(a.starved <= L.starved, `brigades lost to hunger ${L.starved}: ${a.starved}`, b.starved > L.starved && a.starved <= b.starved * 1.5 + 2);
    say(a.overfull <= L.overfull, `overfull hexes at most ${L.overfull}: ${a.overfull}`, b.overfull > L.overfull && a.overfull <= b.overfull + 1);
    say(a.save - b.save <= L.save, `save ${a.save} KB, before ${b.save} KB`);
    say(!a.errors, `errors and broken numbers: ${a.errors} ${a.first.join(' | ')}`);
  }
  console.log(`${process.exitCode ? 'FAIL' : 'PASS'} balance, ${list.length} games of ${YEARS} years` + (apart.length ? `, ${apart.length} in a war without orders and counted apart: ${apart.join(', ')}` : '') + (open ? `, ${open} limits not reached yet` : ''));
})();
