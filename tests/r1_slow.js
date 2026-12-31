// Release 1, package 5 (Country): reports when slow work is finished. What a report says against the state, and "our part" against
// the same game without the action.
// node tests/r1_slow.js [FOLDER] [part of a name]    parts: slides, programmes, plans, measures, research, help, votes, window, arms, heals, years
const { boot, start, seen, opt, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3], SHOW = process.env.SHOW;
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d) => Math.abs(a - b) <= d, f2 = v => String(Math.round(v * 100) / 100 || 0);
const parts = [], part = (n, f) => parts.push([n, f]);
const h32 = (a, b) => { let x = (a * 2654435761 ^ b * 40503 * 65537) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
let R0 = [], W0 = [];   // every report, and every window with reports
const say = x => !x ? 'nothing' : `${x.t}: ${(x.l || []).map(y => `${Res.name(y)} ${Res.words(y).filter(s => s !== '').join(' to ')}`).join(', ')}${x.note ? '. ' + x.note : ''}`;
const got = re => R0.find(x => re.test(x.t)), row = (x, k) => ((x && x.l) || []).find(y => y.k === k || y.n === k) || {};
// a day without marching, cards and choices of other countries; its luck depends on its number alone
function light() {
  G.day++; G.seed = h32(7, G.day); rebuildIndex(); hexListsDirty(); Ops.tick(); if (G.day % 5 === 0) Soc.unrestTick(); const d = dateOf(G.day).getUTCDate();
  if (d === 1) { Econ.monthly(); Timed.monthly(); Dmg.monthly(); Soc.monthly(); for (let c = 0; c < NC(); c++) Pol.monthlyPolitics(c); for (const i of M.playable) if (G.integ[i] < 100 && G.ctrl[i] === G.owner[i]) G.integ[i] = Math.min(100, G.integ[i] + integStep(G.owner[i], i)); }
  if (d === 6) Econ2.monthly(); if (d === 7) Slow.monthly(); if (d === 14) Regime.monthly(); if (d === 21) Parties.monthly(); Soc.limits(); Slow.show();
}
const fresh = (a3 = 'TUR', seed = 7) => { opt.cards = 'none'; start(a3, seed); R0 = []; W0 = []; return G.player; }, days = n => { for (let i = 0; i < n; i++) light(); };
// the numbers of our country and of a place, today
const look = (P, hs) => { const e = G.ec[P], v = { growth: Econ.trend(P, e), stab: G.so[P].stab, equip: e.equip, infl: e.infl, unemp: e.unemp, gdp: e.gdp, prod: e.prod, research: Learn.rate(P), train: trainSpeed(P), budget: Econ.budget(P).balance }; G.so[P].grp.forEach((x, k) => { v['g' + k] = x; }); if (hs) { v.out = Econ.placeOut(hs, P); Object.assign(v, Soc.average(P, hs)); } else v.unrest = Soc.unrestNow(P); return v; };
// two games, with and without the action (act), n days long: what is different at the end
function twin(before, act, n, hexes, seed = 7) { const go = f => { const P = fresh('TUR', seed); days(before); const hs = hexes ? hexes(P) : null; if (f) f(P); days(n); return [look(P, hs), R0, hs]; }; const [b] = go(null), [a, r, hs] = go(act), d = {}; for (const k in a) d[k] = a[k] - b[k]; return { d, a, r, hs }; }

part('slides', () => {
  for (const [nm, act] of [['taxes +6', P => { G.ec[P].tax += 6; }], ['welfare −5', P => { G.ec[P].wel -= 5; }], ['military +1', P => { G.ec[P].mil += 1; }], ['education +2', P => { G.ec[P].edu += 2; }], ['infrastructure +1', P => { G.ec[P].infra += 1; }], ['consumer goods 70%', P => Econ2.setLine(P, 'cons', 0.7)], ['exports 50%', P => Econ2.setLine(P, 'exp', 0.5)]]) {
    const x = twin(75, act, 380), r = x.r.find(y => y.go && y.go[0] === 'economy' && /to/.test(y.t)); if (!r) { ok(false, `${nm}: no report after a year`); continue; }
    const k = r.main, st = num(k).step(1) || 0, p = r.part || 0; ok(near(p, x.d[k], Math.max(st, Math.abs(x.d[k]) * 0.15)), `${nm}: our part ${Res.name({ k })} ${f2(p * (k === 'equip' ? 100 : 1))}, the same game without it says ${f2(x.d[k] * (k === 'equip' ? 100 : 1))}. "${say(r)}"`);
    ok(r.l.length <= 3 && R0.filter(y => y.t === r.t).length === 1, '  one report, at most four lines');
  }
  { const P = fresh(); days(20); const e = G.ec[P], t = e.tax; e.tax = t + 3; days(3); e.tax = t + 5; days(2); ok(G.res.run.filter(y => y.sl === 'tax').length === 1 && Res.find('slide:tax').old === t, 'moved twice: one report, from the first value'); e.tax = t; days(2); ok(!Res.find('slide:tax'), 'moved back: no report'); e.mil += 0.1; days(1); const x = Res.find('slide:mil'); Tell.bud(P, 'mil', 0.3); days(1); ok(!x || near(Res.find('slide:mil').old, x.old, 1e-9), 'a card that moves a budget is not the slider of the player'); }
});
part('programmes', () => {
  const cap = P => M.region[M.countries[P].cap], east = P => M.region[ownHexes(P).find(h => /Hakk/.test(M.regions[M.region[h]].n))];
  for (const [t, s, a] of [['industry', 'region', cap], ['farm', 'region', east], ['infra', 'district', P => M.district[M.countries[P].cap]], ['tourism', 'national'], ['energy', 'national']]) {
    let id; const n = { district: 18, region: 24, national: 36 }[s] * 30.5 + 8, x = twin(40, P => { id = Econ.startProg(P, t, s, a && a(P)).id; }, Math.round(n), P => Econ.planProg(P, t, s, a && a(P)).hexes), r = x.r.find(y => row(y, 'Paid in all').to); if (!r) { ok(false, `${t}, ${s}: no report`); continue; }
    if (t === 'energy') { ok(r.part > 3 && near(r.part, r.exp - row(r, 'energy').from, 0.5), `${t}, ${s}: "${say(r)}"`); continue; }
    const v = row(r, 'out').to; ok(near(v, x.a.out, x.a.out * 0.02), `${t}, ${s}: output there ${f2(v)}, in the game ${f2(x.a.out)}. "${say(r)}"`); ok(near(r.part, x.d.out, Math.abs(x.d.out) * 0.35 + x.a.out * 0.025), `  our part $${f2(r.part)} bn, the same game without it: $${f2(x.d.out)} bn (that also counts calm and integration)`);
  }
});
part('plans', () => {
  for (const k in PLANS) {
    const x = twin(40, P => Econ.setPlans(P, [...G.ec[P].plans.map(p => p.t), k]), 745), r = x.r.find(y => y.t === 'Plan: ' + PLANS[k].n); if (!r) { ok(false, `plan ${k}: no report`); continue; } const d = x.d[r.main];
    ok(row(r, r.main).to !== undefined && (d === undefined || r.main === 'gdp' || near(r.part || 0, d, Math.max(num(r.main).step(row(r, r.main).from), Math.abs(d) * 0.35))), `plan: "${say(r)}"${d === undefined ? '' : ` (the same game without it: ${f2(r.main === 'gdp' ? x.d.gdp : d)})`}`);
  }
  const P = fresh(); days(10); Econ.setPlans(P, ['infra']); days(5); Econ.setPlans(P, []); days(5); ok(!G.res.run.some(x => x.pl), 'a plan that is dropped: no report later');
});
part('measures', () => {
  const at = (P, sc) => { const h = ownHexes(P).find(h => /Hakk/.test(M.regions[M.region[h]].n)); return sc === 'district' ? M.district[h] : M.region[h]; };
  for (const k of ['police', 'curfew', 'schools', 'autonomy', 'bilingual', 'resettle', 'assimilate']) {
    const L = LOCAL[k], n = (L.perm ? 182 : L.days) + 6, x = twin(100, P => { const r = Local.start(P, k, L.scope, at(P, L.scope)); if (!r.ok) throw Error(r.why); }, n, P => Local.hexes(P, L.scope, at(P, L.scope))), r = x.r.find(y => y.t.startsWith(L.n)); if (!r) { ok(false, `${k}: no report`); continue; }
    const m = r.main; ok(near(row(r, m).to, x.a[m], m === 'cul' ? 0.6 : 2.5), `${k}: "${say(r)}"`); ok(near(r.part || 0, x.d[m], 2.5), `  our part ${f2(r.part || 0)}, the same game without it: ${f2(x.d[m])}`);
  }
  const x = twin(60, P => Soc.setOhal(P, true), 164), r = x.r.find(y => /emergency/i.test(y.t)); ok(r && near(r.part, x.d.unrest, 3), `state of emergency: our part ${r && f2(r.part)}, the same game without it ${f2(x.d.unrest)}. "${say(r)}"`);
  { const P = fresh(); days(30); Soc.mobilise(P); days(400); ok(!!got(/call-up is paid/), `reserves: "${say(got(/call-up is paid/))}"`); }
  { const P = fresh(); days(100); const a = at(P, 'region'); Local.start(P, 'schools', 'region', a); days(20); for (const h of Local.hexes(P, 'region', a)) { G.owner[h] = G.ctrl[h] = cidx('IRQ') >= 0 ? cidx('IRQ') : cidx('GRC'); } hexListsDirty(); days(360); const y = got(/schools/); ok(y && y.bad && /lost the land/.test(y.note), `land lost: "${say(y)}"`); }
});
part('research', () => {
  const P = fresh(), n0 = G.ec[P].tech.length; G.autoResearch = true; days(1300); const l = R0.filter(x => /is ready$/.test(x.t)); ok(l.length >= G.ec[P].tech.length - n0 - 1 && l.length > 1, `${l.length} reports for ${G.ec[P].tech.length} technologies. "${say(l[0])}"`); ok(l.every(x => x.l.length > 0 && x.l.length <= 3 || /recon/i.test(x.t)) && l.filter(x => /as expected/.test(x.note)).length >= l.length / 2, `the promised day is right in ${l.filter(x => /as expected/.test(x.note)).length} of ${l.length}`);
  G.autoResearch = false; G.ec[P].run = []; const t = Learn.best(P).find(y => Learn.ready(P, y.t.id)[y.t.id] > 6).t; Learn.add(P, t.id); days(2); G.ec[P].rnd = 0; G.ec[P].sci *= 0.2; G.ec[P].edu = 2; R0 = []; days(2000); const y = R0.find(z => z.t.startsWith(t.n)); ok(y && /later than expected: research went from/.test(y.note), `less money and fewer scientists: "${say(y)}"`);
});
part('help', () => {
  { const x = twin(30, P => { G.pol[P].campaign = { p: G.pol[P].lead, left: 6 }; }, 215), r = x.r.find(y => /^Campaign/.test(y.t)); ok(r && r.part === 6, `campaign: "${say(r)}"`); }
  { const P = fresh(), g = cidx('GRC'), p = G.pol[P], n = p.parties[p.lead].n, val = () => p.parties.find(x => x.n === n).s; const v0 = val(); Parties.lift(p, p.parties[p.lead], 1); ok(near(val(), v0 + 1, 1e-9) && near(p.parties.reduce((s, x) => s + x.s, 0), 100, 1e-6), 'one point is one point, and all parties together stay 100%');
    days(30); G.pol[g].next = G.day + 100; const y = G.pol[g].parties.find(x => !x.g && x.n !== 'Others'); Parties.back(P, g, y.n); days(220); const r = got(/^Money for/), v = got(/^Vote in/); ok(r && near(r.part, 6 * Parties.help(P, g), 1.2), `party abroad: "${say(r)}"`); ok(v && v.l.length >= 2, `their vote: "${say(v)}"`); }
});
part('votes', () => { const P = fresh('DEU'); days(10); G.pol[P].next = G.day + 20; G.pol[P].letdown = 2; days(30); const r = got(/^Vote:/); ok(r && /2 missed goals of our party cost 3 points/.test(r.note), `our vote: "${say(r)}"`); });
part('window', () => {
  const P = fresh(); days(10); const mk = i => { Slow.open('t' + i, 'Work ' + i, { sh: 'Work ' + i, main: 'stab', from: 40, exp: 42 }); Slow.close('t' + i, { to: 42 + i }); }; W0 = []; mk(1); days(1); mk(2); mk(3); mk(4); mk(5); mk(6); days(3); ok(W0.length === 1 && W0[0].t === 'Work 1', 'one report: it is the window itself'); days(6); ok(W0.length === 2 && /^5 works/.test(W0[1].t) && W0[1].l.length === 4 && W0[1].more === 1, `five more in the same week: one window. "${say(W0[1])}"`); ok(G.res.done.filter(x => /^Work/.test(x.t)).length === 6, 'the Journal has each of the six');
  // the day a report shows as its own is the day it comes (BUG-73), also when another window was there a day before
  { const P = fresh(); days(33); const on = {}; G.ec[P].mil += 1; Econ.setPlans(P, [...G.ec[P].plans.map(p => p.t), 'tourism']); Soc.mobilise(P); G.autoResearch = false; G.ec[P].run = []; const tk = 'tech:' + Learn.best(P)[0].t.id; Learn.add(P, tk.slice(5)); days(1);
    for (const k of ['slide:mil', 'plan:tourism', 'reserves', tk]) on[k] = [Res.find(k).until, null]; W0 = [];
    for (let i = 0; i < 760; i++) { for (const k in on) if (G.day === on[k][0] - 1 && k !== tk) { Slow.open('near' + k, 'Near', { main: 'stab', from: 40, exp: 42 }); Slow.close('near' + k, { to: 42 }); } const had = Object.keys(on).filter(k => Res.find(k)); days(1); for (const k of had) if (!Res.find(k) && on[k][1] == null) on[k][1] = [G.day, W0.some(w => w.day === G.day)]; }
    for (const k in on) ok(on[k][1] && (k === tk ? Math.abs(on[k][1][0] - on[k][0]) < 63 : on[k][1][0] === on[k][0]) && on[k][1][1],   /* research gets cheaper when neighbours learn it, too */  `${k}: promised for ${dateStr(on[k][0])}, its window came ${on[k][1] ? 'on ' + dateStr(on[k][1][0]) : 'never'}`); }
});
part('arms', () => {
  const run = (total, months, off = 1e9) => { const P = fresh(); G.wars.push({ a: P, b: cidx('GRC'), start: 0 }); const o = []; G.so[P].total = total; for (let m = 0; m < months; m++) { if (m === off) G.so[P].total = false; G.ec[P].mil = 9; Econ.monthly(); Econ2.monthly(); if (total && m < off) G.so[P].total = true; const q = G.wars; Regime.monthly(); G.wars = q; o.push(G.ec[P].equip); } return o; };
  const a = run(false, 60), b = run(true, 60), c = run(true, 60, 24); ok(b[23] > 1.25 && b[23] - a[23] > 0.2, `total war for two years: equipment ${Math.round(b[23] * 100)}%, without it ${Math.round(a[23] * 100)}%`); ok(b[59] <= 1.1 + 0.5 + 0.2 && b[59] > 1.5, `after five years ${Math.round(b[59] * 100)}%, the limit holds`); ok(near(c[59], a[59], 0.02), `ended after two years: back at ${Math.round(c[59] * 100)}% three years later`);
  const src = require('fs').readdirSync(dir).filter(f => /\.js$/.test(f) && /equip = Math\.min\(1\.\d/.test(require('fs').readFileSync(dir + '/' + f, 'utf8'))); ok(!src.length, 'no second limit of equipment in the code' + (src.length ? ': ' + src : ''));
  const P = fresh(); days(35); const card = EVENTS.find(e => e.id === 'arms').make(P), e0 = G.ec[P].equip; card.options[0].fn(); ok(near(G.ec[P].equip, e0 + 0.06, 1e-9) || G.ec[P].equip >= Econ.equipMax(G.ec[P]) - 1e-9, `the arms dealer: ${Math.round(e0 * 100)}% to ${Math.round(G.ec[P].equip * 100)}%`);
});
// whatever a text says ends or heals is gone in the end: output of the country and of the place are again those of a game without it
part('heals', () => {
  const E = id => EVENTS.find(e => e.id === id), last = c => c.options[c.options.length - 1], cap = P => M.countries[P].cap, ruin = (P, v) => { for (const h of Local.hexes(P, 'region', M.region[cap(P)])) Dmg.add(h, v, 20); };
  const L = { 'the call-up of reserves': [P => Soc.mobilise(P), 420], 'a curfew': [P => Local.start(P, 'curfew', 'district', M.district[cap(P)]), 80], 'sabotage (six months)': [P => Timed.add('sabotage', P, -0.15, 182, { r: M.region[cap(P)] }), 240], 'riots, 20 points': [P => ruin(P, 20), 420], 'an earthquake': [P => { for (const h of Local.hexes(P, 'region', M.region[cap(P)])) Dmg.add(h, QUAKE); }, 420] };
  for (const id of ['strike', 'blackout', 'bank', 'flu', 'flood', 'fire', 'quake']) if (E(id)) L['card ' + id] = [P => { const c = E(id).make(P); last(c).fn(); }, 430];
  for (const k in L) { const [f, n] = L[k]; let hit = 0, lost0 = 0; const x = twin(40, P => { const a = Econ.placeOut(ctrlHexes(P), P); f(P); lost0 = 1 - Econ.placeOut(ctrlHexes(P), P) / a; }, n); const P = G.player, back = !G.timed.some(y => y.c === P) && !ownHexes(P).some(h => Dmg.at(h) > 0); hit = x.d.gdp / x.a.gdp; ok(lost0 > 1e-5 && back, `${k}: output −${f2(lost0 * 100)}% at once, nothing of the loss is left after ${n} days (GDP ${f2(hit * 100)}% against the game without it, from stability and mood)`); }
});
// whole games, three years, with a player who does things
part('years', () => {
  for (const [a3, seed] of [['TUR', 7], ['DEU', 991], ['EST', 991]]) {
    opt.cards = 'last'; start(a3, seed); R0 = []; W0 = []; const P = G.player, e = () => G.ec[P], bad = [], reg = M.region[M.countries[P].cap]; let nP = 0;
    const act = { 5: () => Econ.startProg(P, 'industry', 'region', reg), 6: () => Econ.setPlans(P, ['infra', 'education', 'welfare']), 12: () => { e().tax += 2; }, 40: () => { e().infra += 1; }, 41: () => Local.start(P, 'police', 'district', M.district[M.countries[P].cap]), 60: () => { G.pol[P].campaign = G.pol[P].gov === 'aut' ? null : { p: G.pol[P].lead, left: 6 }; }, 100: () => Econ.startProg(P, 'infra', 'national'), 150: () => { e().wel -= 1; }, 200: () => { e().mil += 0.5; }, 260: () => { const h = ownHexes(P).find(h => Local.minority(P, M.region[h]) >= 0.15); if (h != null) Local.start(P, 'schools', 'region', M.region[h]); }, 300: () => Soc.setOhal(P, true), 420: () => { e().edu += 1; }, 500: () => Econ2.setLine(P, 'exp', 0.45), 520: () => Soc.mobilise(P), 600: () => { const g = Pol.neighbours(P).find(c => G.pol[c] && G.pol[c].gov !== 'aut' && !atWar(P, c)), y = g != null && G.pol[g].parties.find(x => !x.g && x.n !== 'Others'); if (y) Parties.back(P, g, y.n); } };
    chk = r => { for (const y of r.l) { const v = { stab: () => G.so[P].stab, legit: () => G.pol[P].legit, growth: () => Econ.trend(P), infl: () => e().infl, unemp: () => e().unemp, equip: () => e().equip, research: () => Learn.rate(P), train: () => trainSpeed(P) }[y.k]; const g = y.k[0] === 'g' && y.k.length === 2 ? G.so[P].grp[+y.k[1]] : v ? v() : null; if (g != null && typeof y.to === 'number') { nP++; if (!near(g, y.to, Math.abs(g) * 1e-3 + 1e-3)) bad.push(`${r.t}: ${y.k} ${y.to}, is ${g}`); } if (/undefined|NaN|null/.test(JSON.stringify([Res.name(y), Res.words(y)]))) bad.push(`${r.t}: ${y.k}`); } if (r.l.length > 4 || /undefined|NaN|null|  /.test(r.t + (r.note || ''))) bad.push(say(r)); if ((r.note || '').length > 170) bad.push('long: ' + r.note.length + ' ' + r.note); };
    for (let i = 1; i <= 1096; i++) { if (act[G.day]) act[G.day](); tickDay(); } chk = null;
    const mine = R0.filter(x => x.slow5), miss = mine.filter(x => /promised/.test(x.note || '') && !/as promised/.test(x.note)); if (SHOW) for (const r of mine) console.log(`   ${dateStr(r.d)}  ${say(r)}`);
    ok(!bad.length && nP > 8, `${a3} ${seed}: ${mine.length} reports of slow work in three years, ${nP} numbers equal to the state ${bad.slice(0, 5)}`); let gapMin = 1e9; W0.forEach((w, i) => { if (i) gapMin = Math.min(gapMin, w.day - W0[i - 1].day); }); ok(W0.length <= mine.length && gapMin >= 1, `  ${W0.length} windows, ${f2(W0.length / 36)} a month (reports ${f2(mine.length / 36)}), never two on a day (closest ${gapMin} days)`);
    console.log(`   promises not kept: ${miss.length} of ${mine.filter(x => /promised/.test(x.note || '')).length}${miss.length ? ': ' + miss.map(say).join(' | ') : ''}`);
    const big = JSON.stringify(G.res).length; ok(big < 25000 && !badNumbers(G.res).length, `  results and work under way in the save: ${(big / 1000).toFixed(1)} KB`); const s = serialize(); G = deserialize(s); afterLoad(); for (let i = 0; i < 40; i++) tickDay(); ok(!seen.errors.length, '  saved, loaded and on for 40 days');
  }
});
let chk = null;
(async () => {
  await boot(dir, { cards: 'none' }); const put = Slow.put, show = Slow.show, st = Res.store;
  Res.store = function (x, r) { const y = st.call(this, x, r); R0.push(y); return y; };
  Slow.put = function (r, s, due) { const y = put.call(this, r, s, due); y.slow5 = 1; if (chk) chk(y); return y; }; Slow.show = function () { const a = this.last; show.call(this); if (this.last !== a) W0.push({ ...this.last, day: G.day }); };
  for (const [n, f] of parts) { if (only && !n.includes(only)) continue; const t = Date.now(); console.log('-- ' + n); try { f(); } catch (e) { console.log('CRASH ' + n + ' ' + e.stack.split('\n').slice(0, 5).join(' ')); } console.log(`   ${((Date.now() - t) / 1000).toFixed(0)} s`); }
  console.log('errors ' + seen.errors.concat(seen.cardErrors).length + ' ' + JSON.stringify([...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3)));
})();
