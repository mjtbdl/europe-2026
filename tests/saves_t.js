// The four old saves (tests/saves, made with the game before release 1) load in this version and go on.
// node tests/saves_t.js [FOLDER] [days]   On the day of loading nothing on the screen may jump.
// SAVES=FOLDER: other saves, made by a test version with make_saves.js. There is no baseline for them.
const fs = require('fs'), path = require('path'); const { boot, seen, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..'), days = +process.argv[3] || 60;
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), base = path.join(__dirname, 'baseline', 'saves.json'), dirS = process.env.SAVES || path.join(__dirname, 'saves');
// what the player reads on the screen
const look = P => { const e = G.ec[P], so = G.so[P]; return { gdp: e.gdp, debt: e.debt, growth: e.growth || 0, budget: (e.last || {}).balance || 0, infl: e.infl, stab: so.stab, legit: G.pol[P].legit, warSup: so.warSup, men: G.cs[P].mp, brigades: G.units.filter(u => u.c === P).length, groups: so.grp.slice(), hexes: M.playable.filter(h => G.ctrl[h] === P).length }; };
(async () => {
  const store = {}; await boot(dir); global.localStorage = { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } };
  const write = process.argv[4] === 'write', old = !write && !process.env.SAVES && fs.existsSync(base) ? JSON.parse(fs.readFileSync(base, 'utf8')) : {}, now = {};
  for (const f of fs.readdirSync(dirS).filter(f => f.endsWith('.json')).sort()) {
    const name = f.replace('.json', ''), rec = JSON.parse(fs.readFileSync(path.join(dirS, f), 'utf8')); console.log(`-- ${name}, day ${rec.day}: ${rec.what}`);
    for (const k in store) delete store[k]; store[SAVE_KEY] = JSON.stringify(rec); if (Save.keepOld) Save.from = rec; const err0 = seen.errors.length + seen.cardErrors.length;
    const raw = await unpackString(rec.data); G = deserialize(raw); const P = G.player, a = look(P), rel = G.dip.rel.slice(), others = G.ec.map(e => e && e.gdp);
    // relations as the screen shows them
    const n = Math.sqrt(rel.length), shown = () => { const o = []; for (let c = 0; c < NC(); c++) if (c !== P && G.ec[c]) o.push(Pol.rel(P, c)); return o; };
    afterLoad(); const r1 = shown(), b = look(P);
    ok(G.day === rec.day && P === rec.player, 'opens on the same day with the same country');
    ok(Math.abs(b.gdp / a.gdp - 1) <= 0.01, `GDP ${a.gdp.toFixed(1)} to ${b.gdp.toFixed(1)}`); ok(Math.abs(b.stab - a.stab) <= 1, `stability ${a.stab.toFixed(1)} to ${b.stab.toFixed(1)}`);
    ok(Math.abs(b.growth - a.growth) <= 0.1 && Math.abs(b.budget - a.budget) <= Math.abs(a.gdp) * 0.001 && Math.abs(b.debt - a.debt) <= a.gdp * 0.001, `growth ${a.growth.toFixed(2)} to ${b.growth.toFixed(2)}, budget ${a.budget.toFixed(1)} to ${b.budget.toFixed(1)}, debt ${a.debt.toFixed(1)} to ${b.debt.toFixed(1)}`);
    // relations: what the old game shows for this save is kept in the baseline
    const was = old[name] && old[name].rel; ok(!was || (was.length === r1.length && was.every((v, i) => Math.round(v) === Math.round(r1[i]))), `relations with ${r1.length} countries as in the old game` + (was ? '' : ' (no baseline yet)'));
    ok(b.brigades === a.brigades && Math.round(b.men) === Math.round(a.men) && b.hexes === a.hexes, `brigades ${b.brigades}, reserves ${Math.round(b.men)}, hexes ${b.hexes}`);
    ok(['legit', 'warSup', 'infl'].every(k => Math.abs(a[k] - b[k]) <= 1) && a.groups.every((v, k) => Math.abs(v - b.groups[k]) <= 1), 'legitimacy, war support, inflation and the eight groups');
    ok(others.every((v, c) => !v || !G.ec[c] || Math.abs(G.ec[c].gdp / v - 1) <= 0.01), 'GDP of all other countries');
    for (let d = 0; d < days; d++) tickDay();
    const c = look(P), bad = badNumbers(G), errs = seen.errors.concat(seen.cardErrors).slice(err0); ok(!errs.length && !bad.length, `${days} days on: ${errs.length} errors, ${bad.length} broken numbers ${[...new Set(errs)].slice(0, 2).join(' | ')} ${bad.slice(0, 5).join(' ')}`);
    now[name] = { rel: r1, after: { gdp: +c.gdp.toFixed(2), stab: +c.stab.toFixed(1), growth: +c.growth.toFixed(2), brigades: c.brigades } };
    const o = old[name] && old[name].after; console.log(`   after ${days} days: GDP ${c.gdp.toFixed(1)}, stability ${c.stab.toFixed(1)}, growth ${c.growth.toFixed(2)}, brigades ${c.brigades}${o ? ` | in the old game: ${o.gdp.toFixed(1)}, ${o.stab.toFixed(1)}, ${o.growth.toFixed(2)}, ${o.brigades}` : ''}`);
    const s = serialize(); G = deserialize(s); afterLoad(); ok(Math.abs(look(P).gdp / c.gdp - 1) < 1e-9 && Math.abs(look(P).stab - c.stab) < 1e-9, 'saved and opened again: the same');
  }
  if (write) { fs.mkdirSync(path.dirname(base), { recursive: true }); fs.writeFileSync(base, JSON.stringify(now)); console.log('baseline written'); }
})();
