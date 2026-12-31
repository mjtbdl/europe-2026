// Package 3, big news and the points A, B, C of the CPO: "expected, measured" for every rule.
// node tests/r1_news.js [FOLDER] [part of a name]
const fs = require('fs'), path = require('path'); const { boot, start, seen, opt, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d) => Math.abs(a - b) <= d;
const r1 = v => Math.round(v * 10) / 10;
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); if (f && f(i) === false) return i + 1; } return n; };
const parts = []; const part = (name, f) => parts.push([name, f]);
let aiTick, aiRecruit; const fresh = (a3 = 'TUR', seed = 2026) => { AI.tick = aiTick; AI.recruit = aiRecruit; opt.cards = 'first'; start(a3, seed); return G.player; };
const still = () => { AI.tick = () => { }; AI.recruit = () => { }; };
const cards = []; let msgs = () => seen.notes.length;
const log = re => G.log.filter(l => re.test(l.t));

part('N2 who', () => {
  fresh('PRT', 7); const c = cidx; Pol.monthly(); World2.ranking();
  ok(News.how([c('PRT'), c('ESP')]) === 'ours' && News.how([c('ESP')]) === 'near' && News.how([c('DEU')]) === 'near' && News.how([c('ARM'), c('GEO')]) === 'far', 'N2 Portugal: itself ours, Spain (neighbour) and Germany (great power) near, Armenia and Georgia far');
});
part('N4 limits', () => {
  fresh('TUR', 7); World2.ranking(); G.day = 100; const S = ['GRC', 'BGR', 'GEO', 'ARM', 'SRB', 'HUN', 'CZE'].map(cidx), n0 = msgs(); cards.length = 0;
  S.slice(0, 6).forEach((x, i) => { G.day += 4; News.tell('capital', [x], `${cname(x)} capital`, M.countries[x].cap, { card: { title: cname(x) + ' has fallen' } }); News.daily(); });
  ok(cards.length === 1 && msgs() - n0 === 4 && G.news.n === 1 && log(/ capital$/).length === 6, `N4 six capitals fall in one month: ${cards.length} card, ${msgs() - n0} messages, ${G.news.n} only in the Journal, all ${log(/ capital$/).length} in the Journal (1, 4, 1, 6)`);
  G.day += 31; const n1 = msgs(); G.lastCard = G.day - 5; News.tell('capital', [S[0]], 'again', -1); News.daily(); ok(cards.length === 1 && msgs() - n1 === 1, 'N4 no card about others within ten days after another card: it becomes a message'); delete G.lastCard;
  // the biggest of a day comes first, and small news leaves room
  G.news.m = []; G.news.c = [G.day]; const n2 = msgs(); for (const [k, t] of [['pact', 'small one'], ['election', 'small two'], ['pact', 'small three'], ['join', 'join'], ['war', 'big war']]) News.tell(k, [S[1]], t); News.daily(); const got = seen.notes.slice(n2).map(x => x[1]);
  ok(got[0] === 'big war' && got[1] === 'join' && got.length < 4, `N4 five at once: the biggest first, and the last places are kept: ${got.join(', ')}`); G.day++; News.tell('war', [S[2]], 'another war'); News.daily(); ok(seen.notes[msgs() - 1][1] === 'another war', 'N4 a war on the next day still gets through');
});
part('N4 whole games', () => {
  let m = 0, c = 0, most = 0, mostC = 0, bad = [], all = 0;
  for (const [a3, s] of [['TUR', 7], ['POL', 12], ['PRT', 991]]) {
    fresh(a3, s); opt.cards = 'last'; const M0 = [], C0 = []; const d = News.daily, dec = Pol.declare;
    News.daily = function () { const a = G.news.m.length ? G.news.m.filter(x => x === G.day).length : 0; d.call(this); for (const x of G.news.m) if (x === G.day) M0.push(x); for (const x of G.news.c) if (x === G.day) C0.push(x); };
    run(730); News.daily = d; const top = l => Math.max(0, ...l.map(x => l.filter(y => y > x - 30 && y <= x).length)); most = Math.max(most, top(M0)); mostC = Math.max(mostC, top(C0)); m += M0.length; c += C0.length; all += G.news.n;
    for (const l of G.log) if (/ declares war on | joins the war |moves brigades to|form an alliance|Uprising in|Civil war in|Military coup in|defaults on its debt/.test(l.t) && !/Reason: /.test(l.t)) bad.push(l.t);
  }
  ok(most <= 4 && mostC <= 1, `N4 three games of two years: at most ${most} messages and ${mostC} card about others in 30 days (4, 1). Together ${m} messages, ${c} cards, ${all} lines only in the Journal`); ok(!bad.length, `BUG-57 every war, helper, gathering, alliance, rising and default says why${bad.length ? ': ' + bad[0] : ''}`);
});
part('war text', () => {
  const P = fresh('PRT', 7), a = cidx('AZE'), b = cidx('ARM'); still(); World2.flash(a, b).heat = 80; Pol.declare(a, b); News.daily(); const t = log(/declares war on/)[0].t; ok(/Azerbaijan declares war on Armenia\. Reason: the dispute over the Armenian border/.test(t) && seen.notes.some(x => x[1] === t), `BUG-57 far away: a message, "${t}"`);
  const h = M.countries[b].cap; cards.length = 0; flipHex(h, a); News.daily(); ok(seen.notes.some(x => /holds .* the capital of Armenia\. The government moves to .*Armenia has lost \d+% of its land/.test(x[1])) && !cards.length, `BUG-57 a capital far away: a message, "${seen.notes[msgs() - 1][1]}"`);
  makePeace(a, b, 'keep'); News.daily(); ok(log(/make peace after/).length === 1 && /Armenia loses \d+ hex/.test(log(/make peace after/)[0].t) && /Biggest reasons: /.test(log(/make peace after/)[0].t), `BUG-57 one line for a peace: "${log(/make peace after/)[0].t}"`);
  const Q = fresh('TUR', 7); still(); Pol.declare(Q, b); cards.length = 0; flipHex(M.countries[b].cap, Q); ok(cards.some(x => /has fallen/.test(x.title) && /We hold/.test(x.text)), `BUG-57 we take a capital: a card, "${(cards[0] || {}).text}"`);
});

part('A recruiting', () => {
  const P = fresh('PRT', 7), u = cidx('UKR'), r = cidx('RUS'); run(3);
  const tries = (c, years) => { G.ec[c].equip = 1; const y = AI.years, w = AI.enough; AI.years = () => years; AI.enough = () => Infinity; let n = 0; for (let i = 0; i < 200; i++) { G.cs[c].queue = []; G.cs[c].mp = 1e6; AI.recruit(c); n += G.cs[c].queue.length; } AI.years = y; AI.enough = w; return n; }; const a = tries(u, 2), b = tries(u, 0.5), c = tries(r, 2), d = tries(r, 4);
  ok(a === 200 && !b && !c && d === 200, `A money for two more years: the attacked Ukraine recruits (${a} of 200), Russia, which attacked, does not (${c}). Half a year: Ukraine stops too (${b}). Four years: Russia recruits (${d})`);
});
part('B sanctions end', () => {
  const by = ['ESP', 'ITA', 'DEU'].map(cidx); let P = fresh('PRT', 7), t = cidx('SRB'); still(); G.dip.sanc = []; for (const a of by) { Pol.sanction(a, t, 'a test'); Pol.setBase(a, t, a === by[2] ? -60 : 0); } G.day++; Pol.daily(); ok(log(/put sanctions on Serbia\. Reason: a test/).length === 1, `B one line for all: "${(log(/sanctions on Serbia/)[0] || {}).t}"`);
  const n = () => G.dip.sanc.filter(s => s[1] === t).length; Pol.ease(); ok(n() === 3, 'B an aggressor of yesterday keeps its sanctions'); let first = 0; const d0 = G.day; for (let i = 0; i < 48 && n() > 1; i++) { G.day += 30; Pol.ease(); if (!first && n() < 3) first = G.day - d0; }
  ok(first >= 60 && n() === 1 && Pol.sanctions(by[2], t), `B the anger cools: the first lift theirs after ${first} days, Germany (relations −60) keeps them`); ok(/lifts? (its|their) sanctions on Serbia\. (Its|Their) anger is gone/.test(log(/lift/)[0].t), `B the Journal says it: "${log(/lift/)[0].t}"`);
  // a war of aggression makes them angry again
  P = fresh('PRT', 7); t = cidx('SRB'); still(); G.dip.sanc = []; Pol.sanction(by[0], t); Pol.setBase(by[0], t, 0); Pol.ease(); G.day += 300; const calm = Pol.sanctionMood(by[0], t).anger; Pol.declare(t, cidx('KOS')); Pol.setBase(by[0], t, 0); G.dip.sanc = G.dip.sanc.filter(s => s[0] === by[0] && s[1] === t); if (!G.dip.sanc.length) G.dip.sanc.push([by[0], t, G.day]); Pol.ease(); ok(Pol.sanctions(by[0], t) && Pol.sanctionMood(by[0], t).anger > calm + 10, `B a war that it began makes them angry again: ${r1(calm)} before, ${r1(Pol.sanctionMood(by[0], t).anger)} now`);
  const ru = cidx('RUS'); run(1); const was = G.dip.sanc.length; ok(Pol.easeWhy(cidx('DEU'), ru) === '', 'B Russia at war with Ukraine: the sanctions stay');
  // too dear: we answer, and we are no danger to them
  P = fresh('DEU', 7); still(); const x = cidx('AUT'); Pol.setBase(P, x, -60); G.dip.sanc = [[x, P, G.day], [P, x, G.day]]; const cost = Pol.sanctionCost(x, P), m1 = Pol.sanctionMood(x, P), y = Pol.easeWhy(x, P); Pol.setBase(x, P, -100); World2.addGrudge(x, P, 60); G.dip.sanc = [[x, P, G.day]]; const m2 = Pol.sanctionMood(x, P), z = Pol.easeWhy(x, P);
  ok(cost > 0.02 && m1.cost > m1.anger && y === 'cost' && m2.anger > m2.cost && z === '', `B our sanctions cost Austria ${(cost * 100).toFixed(1)}% of its output: the quarrel is dear (${r1(m1.cost)}) and its anger smaller (${r1(m1.anger)}), it lifts its own. An angrier Austria that pays nothing keeps them (${r1(m2.anger)} against ${r1(m2.cost)})`);
  G.dip.sanc = [[x, P, G.day, 1]]; const n0 = msgs(); Pol.ease(); ok(!G.dip.sanc.length && /Austria lifts its sanctions on us\. It only answered|They only answered/.test(seen.notes[msgs() - 1][1]), `B an answer ends with the sanctions it answered: "${seen.notes[msgs() - 1][1]}"`);
});
part('C threat before the war', () => {
  const set = (a3, seed = 7) => { const P = fresh(a3, seed), r = cidx('RUS'), e = cidx('EST'), l = cidx('LVA'); still(); G.wars = []; declareWar(e, r); findWar(e, r).attacker = e; if (!Pol.allied(e, l)) G.dip.allies.push([e, l]); Pass.dirty(); Pass.used(l, e, r); return { P, r, e, l, w: findWar(e, r) }; };
  let x = set('PRT'), warn = 0, war = 0; const m = () => { G.day += 30; Pass.monthly(); News.daily(); }; for (let s = 7; s < 11 && !war; s++) { if (s > 7) { x = set('PRT', s); warn = 0; } for (let i = 0; i < 80 && !war; i++) { m(); if (!warn && log(/threatens Latvia with war/).length) warn = G.day; if (findWar(x.r, x.l)) war = G.day; } }   // a threat comes by chance, 10% a month for two years: in one game of twelve there is none
  ok(warn && war - warn >= 30, `C a strike back is threatened first: warning on day ${warn}, war on day ${war}. "${log(/threatens Latvia/)[0].t}"`); ok(/let the brigades of Estonia attack from its land/.test(log(/Russia declares war on Latvia/)[0].t), `C "${log(/Russia declares war on Latvia/)[0].t}"`);
  for (let s = 7; s < 11; s++) { x = set('PRT', s); for (let i = 0; i < 80 && !log(/threatens Latvia with war/).length; i++) m(); if (log(/threatens Latvia with war/).length) break; } G.dip.allies = G.dip.allies.filter(a => !(a.includes(x.e) && a.includes(x.l))); for (const B of G.dip.blocs) B.members = B.members.filter(k => k !== x.l); Pass.dirty(); m(); m(); ok(!findWar(x.r, x.l) && log(/drops its threat against Latvia/).length === 1, `C the way is closed: no war. "${log(/drops its threat/)[0].t}"`);
  for (let s = 7; s < 11; s++) { cards.length = 0; x = set('LVA', s); for (let i = 0; i < 80 && !cards.some(c => /threatens us with war/.test(c.title)); i++) m(); if (cards.some(c => /threatens us with war/.test(c.title))) break; } ok(cards.some(c => /threatens us with war/.test(c.title)), 'C we are the ones who let them through: a card with a date');
});
part('C no war without a sign', () => {
  const l = [], days = []; for (const s of [7, 12, 55, 31]) {
    fresh('TUR', s); opt.cards = 'last'; const sign = new Map(), dec = Pol.declare; let last = [];
    Pol.declare = function (a, b, o) { const via = G.wars.some(w => Object.entries(w.via || {}).some(([h, v]) => +h === b && v[2] === a && v[3] != null)), pact = G.dip.blocs.some(B => B.vs === b && B.members.includes(a)); if (a !== G.player && !atWar(a, b)) { l.push([s, G.day, cname(a), cname(b), via || pact ? 30 : G.day - (sign.get(a + ':' + b) ?? G.day)]); if (['ABK', 'SOS'].includes(M.countries[a].a3)) days.push(G.day); } return dec.call(this, a, b, o); };
    run(1090, () => { for (const k in G.aiPlan || {}) { const q = k + ':' + G.aiPlan[k].t; if (!sign.has(q)) sign.set(q, G.day); } for (const q of [...sign.keys()]) { const [a, b] = q.split(':'); if (!(G.aiPlan && G.aiPlan[a] && G.aiPlan[a].t === +b)) sign.delete(q); } }); Pol.declare = dec;
  }
  ok(l.length > 3 && l.every(x => x[4] >= 20), `C four games of three years: ${l.length} wars by choice, the shortest warning ${Math.min(...l.map(x => x[4]))} days`); const first = [7, 12, 55, 31].map(s => (l.find(x => x[0] === s) || [])[1]);
  ok(new Set(first).size >= 3 && Math.max(...first) - Math.min(...first) > 60, `point 14 the first war by choice begins on days ${first.join(', ')} (before: 220 to 290 in every game); Abkhazia and South Ossetia attack on days ${days.join(', ') || 'none'}`);
  console.log('     ' + l.map(x => `${x[0]}: day ${x[1]} ${x[2]} against ${x[3]}, warning ${x[4]}`).join('; '));
});
part('3 friendly government', () => {
  fresh('PRT', 7); still(); const r = cidx('RUS'), u = cidx('UKR'); const before = ownHexes(u).filter(h => G.ctrl[h] === r).length, all = ownHexes(u).length; let n = 0; for (const h of ownHexes(u)) if (n < 400 && G.ctrl[h] === u) { G.ctrl[h] = r; n++; } hexListsDirty(); updateWar(Object.assign(findWar(r, u), { ws: undefined })); Will._l = null;
  const m = peaceMap(r, u, 'puppet'); makePeace(r, u, 'puppet'); hexListsDirty(); ok(ownHexes(u).length === all - before && G.puppet[u].by === r && [...m].filter(([, o]) => o === r).length === before, `3 Russia holds ${before} hexes before and ${before + n} at the end, and installs a friendly government: it keeps ${all - ownHexes(u).length} (before: 0)`);
  const P = fresh('AZE', 7), a = cidx('ARM'); still(); declareWar(P, a); const l = ownHexes(a).slice(0, 20); for (const h of l) G.ctrl[h] = P; hexListsDirty(); updateWar(Object.assign(findWar(P, a), { ws: undefined })); const k = ownHexes(a).length; makePeace(P, a, 'puppet'); hexListsDirty(); ok(ownHexes(a).length === k, '3 land taken in this war goes back, as the button says');
});
part('4 war score', () => {
  const s = (a3, b3, share) => { fresh('PRT', 7); still(); const a = cidx(a3), b = cidx(b3); declareWar(a, b); const w = findWar(a, b); w.cb = Will.begin(b).men * share; w.ca = 0; w.ws = undefined; updateWar(w); return w.ws - 100 * (w.occA - w.occB) - ((w.routB || 0) - (w.routA || 0)) * 0.3; };   /* without land and routs */ const x = s('AZE', 'ARM', 0.3), y = s('RUS', 'UKR', 0.3), z = s('AZE', 'ARM', 0.05);
  ok(near(x, y, 0.5) && x > 12 && z < 6, `4 an enemy that lost 30% of its army gives the same score in a small war and in a big one: ${x.toFixed(1)} and ${y.toFixed(1)} (before: 2 and 15); 5% gives ${z.toFixed(1)}`);
});
part('5 diplomats', () => {
  const P = fresh('TUR', 7), t = cidx('DEU'), w = Pol.improveWay(P, t); opt.cards = 'last'; Pol.improve(P, t); const ai = Pol.aiMonthly; Pol.aiMonthly = () => { }; const l = []; const month = () => { do { G.day++; } while (dateOf(G.day).getUTCDate() !== 1); hexListsDirty(); Pol.monthly(); }; for (let i = 0; i < 6; i++) month(); const six = Pol.rel(P, t), day = G.day; for (let i = 0; i < 3; i++) { month(); l.push(Pol.rel(P, t)); } for (let i = 0; i < 20; i++) month(); Pol.aiMonthly = ai;
  ok(w.then === w.now + 12 && six === w.then && day === w.day, `5 the promise is true: ${w.now} now, ${w.then} on ${dateStr(w.day)}, measured ${six} on ${dateStr(day)}`); ok(l[0] === six - 1 && l[2] === six - 3 && Pol.rel(P, t) === w.now + w.stay, `5 it fades slowly: ${l.join(', ')} in the months after, ${Pol.rel(P, t)} in the end`);
});
part('8 and 9 one place', () => {
  const src = f => fs.readFileSync(path.join(dir, f), 'utf8'); ok(src('data/rules.json').match(/Push for autonomy"/g).length === 1 && !/Push for autonomy',/.test(src('politics.js') + src('claims.js')) && LADDER.length === 5, '8 the steps of a claim stand in one place'); ok(!/[^.\d](1\.4|2\.5)( \* 100| :|\))/.test(src('peace.js')) && WILL.held === 1.4 && WILL.more === 2.5, '9 the price of land stands in one place (WILL.held, WILL.more)');
});

(async () => {
  await boot(dir, {}); aiTick = AI.tick; aiRecruit = AI.recruit; const ec = UI.eventCard; UI.eventCard = ev => { cards.push(ev); return ec.call(UI, ev); }; global.peaceTermsDialog = function () { };
  for (const [n, f] of parts) { if (only && !n.includes(only)) continue; try { f(); } catch (e) { console.log('CRASH ' + n + ' ' + e.stack.split('\n').slice(0, 4).join(' ')); } }
  console.log('errors ' + seen.errors.concat(seen.cardErrors).length + ' ' + JSON.stringify([...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3)));
})();
