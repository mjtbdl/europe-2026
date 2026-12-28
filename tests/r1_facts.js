// Release 1, package 3 (Country): damage that heals (BUG-51), names and facts of 20 December 2026 (BUG-5, BUG-22), caretaker governments,
// the first budget of Ukraine. Expected, measured, PASS or FAIL.
// node tests/r1_facts.js [FOLDER] [part]    part: damage, facts, hand or ukraine
const path = require('path'), fs = require('fs'); const { boot, start, seen, badNumbers } = require('./lib.js');
const only = process.argv[3], dir = path.resolve(process.argv[2] || process.env.GAME_DIR || path.resolve(__dirname, '..'));
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), f2 = v => String(Math.round(v * 100) / 100 || 0), near = (a, b, d) => Math.abs(a - b) <= d;
const is = (name, want, got, d = 1e-6) => ok(near(got, want, d), `${name}: expected ${f2(want)}, measured ${f2(got)}`);
const said = re => seen.notes.filter(x => re.test(x[1])), logged = re => G.log.filter(x => re.test(x.t || x.text || x[1] || JSON.stringify(x)));
// a month without marching, cards and choices of other countries
const month = f => { do { G.day++; rebuildIndex(); hexListsDirty(); if (f && dateOf(G.day).getUTCDate() === 26) f(); } while (dateOf(G.day).getUTCDate() !== 1); Econ.monthly(); Timed.monthly(); Dmg.monthly(); };
const card = (id, c) => EVENTS.find(e => e.id === id).make(c);
(async () => {
  await boot(dir, { cards: 'none' }); const T = cidx('TUR');

  if (!only || only === 'damage') {
  console.log('-- BUG-51 what is lost comes back');
  // the same country with and without a loss: output after each month, in percent
  const pair = (me, months, hit) => { const run = f => { start(me, 7); month(); G.day += 3; const c = G.player, hm = Array.from(G.hm), prod = G.ec[c].prod; const seed = G.seed; if (f) f(c); G.seed = seed; const same = G.ec[c].prod === prod && G.hm.every((v, i) => v === hm[i]), o = []; for (let i = 0; i < months; i++) { month(); o.push(G.ec[c].gdp); } return [o, same]; }, a = run(null), b = run(hit); return { loss: b[0].map((v, i) => (v / a[0][i] - 1) * 100), same: b[1] }; };
  { const x = pair('TUR', 16, c => card('crash', c).options[1].fn()); is('a bank fails, output in month 1, %', -4, x.loss[0], 0.05); is('  in month 12', -4, x.loss[11], 0.3); is('  in month 14, over', 0, x.loss[13], 0.3); ok(x.same, '  nothing is taken for good'); ok(/−4% for a year/.test(card('crash', T).options[1].effect) && LOSSEND.banks, '  the text says it, the Journal says when it is over'); }
  for (const [id, k, me, v] of [['quake', 0, 'TUR', 20], ['quake', 1, 'TUR', 20], ['flood', 1, 'DEU', 15], ['fire', 1, 'GRC', 10]]) {
    let r = -1, first = 0, ev; const x = pair(me, 13, c => { ev = card(id, c); r = +(/^\D+$/.test(ev.title) ? M.regions.findIndex(z => ev.title.includes(z.n) || (ev.text || '').includes('Output in ' + z.n)) : -1); ev.options[k].fn(); first = Math.max(...ownHexes(c).map(h => Dmg.at(h))); });
    is(`${ev.title}, "${ev.options[k].label}": damage`, v, first); const say = ev.text + ev.options[k].effect; ok(say.includes(`−${v}%, healing by 2 points a month (about ${v / 2 === Math.ceil(v / 2) ? v / 2 : Math.ceil(v / 2)} months)`), '  the text says how much and how long');
    ok(x.loss[0] < -0.01 && Object.keys(G.dmg).length === 0 && x.same, `  output of the country ${f2(x.loss[0])}% in the first month, damage gone after a year, nothing taken for good`); is('  output after 13 months against no disaster, %', 0, x.loss[12], 0.12); }
  { start('DEU', 7); const ev = card('flood', G.player); ev.options[0].fn(); ok(!Object.keys(G.dmg).length, 'a flood that is repaired at once leaves no damage'); }
  // riots and rebels
  { start('TUR', 7); const h = ownHexes(T).find(x => M.out[x] > 0), was = G.hm[h]; const rot = (u, n) => { for (let i = 0; i < n; i++) { G.unrest[h] = u; month(() => Society2.monthly()); } }; rot(76, 5); is('riots, five months: damage', 5, Dmg.at(h)); rot(92, 12); is('armed insurgency, a year more: damage, at most', 20, Dmg.at(h)); ok(G.hm[h] === was, '  nothing taken for good'); ok(said(/^Riots in .*−1% more each month, up to −20%/).length === 1 && said(/^Armed insurgency in .*−2% more each month/).length === 1, '  the message says it: ' + (said(/^Riots/)[0] || [])[1]);
    G.unrest.fill(10); Society2.monthly(); ok(logged(/is calmer: the damage there heals by 2 points/).length === 1, '  and the Journal says when it is over'); for (let i = 0; i < 12; i++) month(); is('  a year later', 0, Dmg.at(h)); }
  { start('TUR', 7); const r = M.region[ownHexes(T).find(h => M.cul1[h] !== natCul(T))], hs = ownHexes(T).filter(h => M.region[h] === r).slice(0, 6); G.dmg = {}; Soc.uprising(T, r, hs); const i = G.ctrl[hs[0]], hm = Array.from(G.hm); ok(i !== T && G.units.some(u => u.c === i), 'an uprising holds land'); G.unrest.fill(10); Society2.monthly(); const l = Object.keys(G.dmg).filter(h => G.ctrl[h] === T); ok(l.length > 0 && l.every(h => Dmg.at(h) >= 1) && G.hm.every((v, k) => v === hm[k]), `raids of rebels damage ${l.length} hexes around them, nothing for good`); }
  { const src = f => fs.readFileSync(path.join(dir, f), 'utf8'); const l = ['events.js', 'events2.js', 'society.js', 'society2.js', 'local.js'].flatMap(f => [...src(f).matchAll(/regionMul\([^)]*, (0?\.\d+)\)|G\.hm\[\w+\] \*= (0?\.\d+)/g)].map(m => f + ': ' + m[0])); ok(!l.length, 'no line left that lowers G.hm for good ' + l.join(', ')); }
  }

  if (!only || only === 'facts') {
  console.log('-- BUG-5, BUG-22 names and facts of 20 December 2026');
  start('TUR', 7); const W = M.countries.slice(0, M.baseCount).map(c => c.w), bad = { sum: [], gov: [], lead: [], name: [], date: [] };
  for (const w of W) { const c = cidx(w.a3), p = G.pol[c]; const s = w.pol.parties.reduce((a, x) => a + x.s, 0); if (!near(s, 100, 0.01)) bad.sum.push(w.a3 + ' ' + s); if (!p.parties.some(x => x.g)) bad.gov.push(w.a3); if (!p.parties[p.lead] || p.parties[p.lead].n === 'Others') bad.lead.push(w.a3);
    for (const x of p.parties) if (x.n !== 'Others' && !x.ln && w.leaders[x.n] !== '') bad.name.push(w.a3 + ' ' + x.n); if (p.next >= 0 && p.next < 60) bad.date.push(w.a3 + ' ' + p.next); if (p.hand && !p.hand.gov.concat(p.hand.lead).every(n => p.parties.some(x => x.n === n))) bad.gov.push(w.a3 + ' handover'); }
  ok(!bad.sum.length, `shares add up to 100 in ${W.length} countries ${bad.sum}`); ok(!bad.gov.length && !bad.lead.length, `every country has a government of parties that exist ${bad.gov} ${bad.lead}`); ok(!bad.name.length, `every party has its leader or is marked as open ${bad.name}`); ok(!bad.date.length, `no vote in the first two months ${bad.date}`);
  const no = W.flatMap(w => G.pol[cidx(w.a3)].parties.filter(x => x.n !== 'Others' && !x.ln).map(x => w.a3 + ' ' + x.n)); ok(no.length === 6, `parties without a name on the screen: ${no.length} (${no.join(', ')})`);
  const list = Object.fromEntries(W.map(w => [w.a3, w.leaders])); { const l = Object.entries(list).flatMap(([a, o]) => Object.keys(o).filter(n => !W.find(w => w.a3 === a).pol.parties.some(x => x.n === n)).map(n => a + ' ' + n)); ok(!l.length, `no leader for a party that is not there ${l}`); }
  { start('DEU', 8); const a = JSON.stringify(G.pol.map(p => p.parties.map(x => x.ln))); start('TUR', 99); ok(JSON.stringify(G.pol.map(p => p.parties.map(x => x.ln))) === a, 'the same names in every new game: none is invented'); }
  const F = (a, lead, gov, next) => { const p = G.pol[cidx(a)], g = p.parties.filter(x => x.g).map(x => x.n), d = p.next >= 0 ? dateOf(p.next).toISOString().slice(0, 7) : 'none'; ok(p.parties[p.lead].n === lead && g.join() === gov.join() && d === next, `${a}: ${p.leader.t} ${p.leader.n}, ${p.parties[p.lead].n} leads, in government ${g.join(', ')}, next vote ${d}`); };
  F('ROU', 'PSD', ['PSD'], '2028-11'); F('DNK', 'Social Democrats', ['Social Democrats', 'Moderates', 'SF'], '2030-03'); F('SRB', 'SNS coalition', ['SNS coalition', 'SPS'], '2030-10'); F('ESP', 'PSOE', ['PSOE', 'Broad Front'], '2030-11'); F('MLT', 'Labour', ['Labour'], '2031-05'); F('KOS', 'Vetëvendosje', ['Vetëvendosje'], '2030-06'); F('AZE', 'New Azerbaijan Party', ['New Azerbaijan Party'], '2031-02');
  F('EST', 'Reform Party', ['Reform Party'], '2027-03'); F('BIH', 'HDZ BiH', ['SNSD', 'SDP', 'HDZ BiH'], '2030-10'); F('LVA', 'United List', ['United List', 'National Alliance'], '2030-10'); F('CYP', 'DIKO', ['DIKO'], '2028-02'); F('SWE', 'Moderates', ['Moderates', 'Christian Democrats', 'Others'], '2030-09'); F('BGR', 'Progressive Bulgaria', ['Progressive Bulgaria'], '2030-04'); F('LTU', 'Social Democrats', ['Social Democrats', 'Union of Democrats'], '2028-10'); F('NOR', 'Labour', ['Labour'], '2029-09');
  F('CYN', 'Republican Turkish Party', ['National Unity Party', 'Democratic Party'], '2031-12'); F('NLD', 'D66', ['D66', 'VVD', 'CDA'], '2030-05'); F('BLR', 'Belaya Rus', ['Belaya Rus', 'Communist Party'], '2030-03'); F('MDA', 'PAS', ['PAS'], '2028-11'); F('ARM', 'Civil Contract', ['Civil Contract'], '2031-06');
  ok(G.pol[cidx('SOS')].leader.n === 'Marat Kambolov' && G.pol[cidx('PMR')].leader.n === 'Vitaly Nyagu', 'the two new presidents');
  // a save keeps names, also names that are open
  { const before = JSON.stringify(G.pol.map(p => p.parties.map(x => [x.n, x.ln, x.s]))); const s = serialize(); setG(deserialize(s)); afterLoad(); ok(JSON.stringify(G.pol.map(p => p.parties.map(x => [x.n, x.ln, x.s]))) === before, 'saved and loaded: the same parties and names, open names stay open'); }
  for (const f of fs.readdirSync(path.join(__dirname, 'saves')).filter(x => /\.json$/.test(x))) { let raw = fs.readFileSync(path.join(__dirname, 'saves', f), 'utf8'); try { const j = JSON.parse(raw); if (typeof j === 'string') raw = await unpackString(j); else if (typeof j.data === 'string') raw = await unpackString(j.data); else if (typeof j.s === 'string') raw = await unpackString(j.s); } catch (e) { raw = await unpackString(raw); } const o = deserialize(raw), was = JSON.stringify(o.pol.map(p => p && p.parties.map(x => [x.n, x.ln || '', x.g]))); setG(o); afterLoad(); ok(JSON.stringify(G.pol.map(p => p && p.parties.map(x => [x.n, x.ln || '', x.g]))) === was && !G.pol.some(p => p && p.hand), `old save ${f}: parties, names and governments stay as they were`); }
  }

  if (!only || only === 'hand') {
  console.log('-- caretaker governments hand over on their date, without a vote');
  const list = [['SRB', 'Student List', ['Student List'], '2027-01-20', 'Jugoslav Gašić'], ['ESP', 'PP', ['PP'], '2027-01-15', 'Alberto Núñez Feijóo'], ['CYN', 'Republican Turkish Party', ['Republican Turkish Party'], '2027-01-10', 'Tufan Erhürman']];
  for (const [a, lead, gov, on, who] of list) { start(a, 7); const c = G.player, p = G.pol[c], H = { ...p.hand }, t0 = p.leader.t, next = p.next, shares = JSON.stringify(p.parties.map(x => x.s)); ok(dateOf(H.d).toISOString().slice(0, 10) === on && Parties.handText(c).includes(lead), `${a}: ${t0} ${p.leader.n}. ${Parties.handText(c)}`);
    G.day = H.d - 1; Parties.votes(); const early = p.parties[p.lead].n === lead && a !== 'CYN'; G.day = H.d; seen.cards.length = 0; Parties.votes(); ok(!early && p.parties[p.lead].n === lead && p.parties.filter(x => x.g).map(x => x.n).join() === gov.join() && p.leader.n === who && !/Caretaker/.test(p.leader.t), `  on ${on}: ${p.leader.t} ${p.leader.n}, in government ${p.parties.filter(x => x.g).map(x => x.n).join(', ')}`);
    ok(p.next === next && !p.last && JSON.stringify(p.parties.map(x => x.s)) === shares && seen.cards.join() === `A new government: ${lead}` && logged(new RegExp('hands over to ' + lead)).length === 1, '  no vote, one card, one line in the Journal'); Parties.votes(); ok(seen.cards.length === 1, '  only once'); }
  { start('TUR', 7); const c = cidx('ESP'); G.day = 10; Pol.election(c); G.day = G.pol[c].hand.d; const l = G.pol[c].lead; Parties.votes(); ok(G.pol[c].lead === l && !G.pol[c].hand, 'a vote before the date: the handover is off'); start('TUR', 7); Regime.set(c, 'junta', 'test'); G.day = G.pol[c].hand.d; Parties.votes(); ok(Parties.lead(c).n === 'Military council', 'a coup before the date: the handover is off'); }
  { const src = ['politics.js', 'politics2.js', 'ops.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'); ok(!/2027-01|Feij|Gaši|'Student List'/.test(src), 'dates and names stand in the data, not in the code'); }
  }

  if (!only || only === 'ukraine') {
  console.log('-- the first budget of Ukraine, aid included');
  for (const s of [7, 991, 31]) { start('TUR', s); const u = cidx('UKR'), b = () => Econ.budget(u).balance / G.ec[u].gdp * 100, first = b(); for (let d = 0; d < 365; d++) tickDay(); const v = b(), fights = enemiesOf(u).length > 0; ok(first < 0 && v <= (fights ? -8 : -3) && v >= -15, `game ${s}: balance ${f2(first)}% of GDP on day 1, ${f2(v)}% after a year ${fights ? 'at war (wanted -8 to -15)' : 'at peace again (wanted -3 to -15)'}, aid ${f2(Econ.budget(u).aid / G.ec[u].gdp * 100)}%`); }
  }
  console.log('errors ' + (seen.errors.length + badNumbers(G).length) + ' ' + seen.errors.slice(0, 3).join(' | '));
})();
