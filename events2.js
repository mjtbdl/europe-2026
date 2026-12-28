/* Europe 2026 — scenario events about the former EU and NATO, and a few events that tie into the
   new systems (unemployment, radical parties, monarchists, total war). Loaded after economy2.js. */
'use strict';

const exEU = c => M.exeu && M.exeu.includes(c);
const exNATO = c => M.exnato && M.exnato.includes(c);
const EURO = ['AUT', 'BEL', 'HRV', 'CYP', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'PRT', 'SVK', 'SVN', 'ESP', 'BGR'];
const NETRECIPIENTS = ['POL', 'HUN', 'ROU', 'BGR', 'HRV', 'SVK', 'CZE', 'LTU', 'LVA', 'EST', 'GRC', 'PRT', 'SVN'];

EVENTS.push(
  { id: 'euro', kind: 'economy', oncePerGame: true, news: true, w: c => isA(c, EURO) && G.day > 20 ? 0.6 : 0, cd: 365 * 30,
    make: c => ({ title: 'What happens to the euro?', text: 'With the union gone, the European Central Bank is a shell. Markets ask whether we keep the euro with a few partners or bring back our own currency.',
      options: [{ label: 'Keep the euro with partners', effect: `Business +6, relations +5 with other euro countries; our interest rate is at least 3.5%${G.ec[c].rate < 3.5 ? ` (now ${G.ec[c].rate.toFixed(1)}%)` : ', as it is now'}.`, fn: () => { grp(c, 1, 6); for (let k = 0; k < NC(); k++) if (k !== c && isA(k, EURO)) Pol.addRel(c, k, 5); Tell.rate(c, Math.max(G.ec[c].rate, 3.5)); } },
        { label: 'Bring back our own currency', effect: 'Inflation +3 points and business −6, but our interest rate falls by 1 point; nationalists +6.', fn: () => { G.ec[c].infl += 3; grp(c, 1, -6); grp(c, 5, 6); Tell.rate(c, Math.max(0.5, G.ec[c].rate - 1)); } }] }) },
  { id: 'eufunds', kind: 'economy', oncePerGame: true, w: c => isA(c, NETRECIPIENTS) && G.day > 40 ? 0.6 : 0, cd: 365 * 30,
    make: c => ({ title: 'No more money from Brussels', text: 'Cohesion and farm funds from the old union have stopped. Roads, schools and farmers relied on them.',
      options: [{ label: 'Borrow to keep projects going', effect: 'Debt +1% of GDP; farmers and workers stay calm.', fn: () => { spend(c, 0.01); } },
        { label: 'Cut the projects', effect: 'Farmers −10, workers −6; output −0.4%.', fn: () => { grp(c, 3, -10); grp(c, 2, -6); G.ec[c].prod *= 0.996; } }] }) },
  { id: 'schengen', kind: 'diplomacy', oncePerGame: true, w: c => exEU(c) && G.day > 60 ? 0.5 : 0, cd: 365 * 30,
    make: c => ({ title: 'Border posts return', text: 'Lorries queue at borders that had been open for decades. Our neighbours propose keeping our crossings open by treaty.',
      options: [{ label: 'Keep our borders open', effect: 'Relations +6 with neighbours, business +4; nationalists −5.', fn: () => { for (const n of nbs(c)) Pol.addRel(c, n, 6); grp(c, 1, 4); grp(c, 5, -5); } },
        { label: 'Bring back checks', effect: 'Nationalists +6; unrest target −5 along our borders for two years; output −0.3%.', fn: () => { grp(c, 5, 6); const b = borderHexes(landLists('owner'), c), t = Soc.unrestWay(c, b).target; G.ec[c].bchk = G.day + 730; Tell.say(c, [], [Tell.at(`until ${dateStr(G.day + 730)}`, { k: 'unrest', n: 'Unrest target, borders', from: t, to: Soc.unrestWay(c, b).target })]); G.ec[c].prod *= 0.997; } }] }) },
  { id: 'eulaw', kind: 'politics', oncePerGame: true, w: c => exEU(c) && G.day > 90 ? 0.4 : 0, cd: 365 * 30,
    make: c => ({ title: 'Thousands of laws without a union', text: 'Most of our rules were written in Brussels. Parliament must decide what to do with them.',
      options: [{ label: 'Keep the old union rules', effect: 'Business +6, urban professionals +4; nationalists −6.', fn: () => { grp(c, 1, 6); grp(c, 6, 4); grp(c, 5, -6); } },
        { label: 'Scrap and rewrite them', effect: 'Nationalists +8, farmers +4; business −6 while the rules are unclear.', fn: () => { grp(c, 5, 8); grp(c, 3, 4); grp(c, 1, -6); } }] }) },
  { id: 'eudebt', kind: 'economy', oncePerGame: true, w: c => exEU(c) && G.day > 150 ? 0.35 : 0, cd: 365 * 30,
    make: c => ({ title: 'The debts of a dead union', text: 'Bondholders want to know who repays the union\'s joint borrowing from the pandemic years. Our share is large.',
      options: [{ label: 'Pay our share', effect: 'Debt +1.5% of GDP; our credit is safe and partners trust us (+4).', fn: () => { spend(c, 0.015); for (let k = 0; k < NC(); k++) if (k !== c && exEU(k)) Pol.addRel(c, k, 4); } },
        { label: 'Refuse to pay', effect: 'Interest rates +1 point; former members −6.', fn: () => { Tell.rate(c, G.ec[c].rate + 1); for (let k = 0; k < NC(); k++) if (k !== c && exEU(k)) Pol.addRel(c, k, -6); } }] }) },
  { id: 'natobase', kind: 'war', oncePerGame: true, w: c => exNATO(c) && !isA(c, ['USA']) && G.day > 30 ? 0.5 : 0, cd: 365 * 30,
    make: c => ({ title: 'An empty alliance base', text: 'The old alliance headquarters and depots on our soil stand empty, full of fuel, spare parts and radar equipment.',
      options: [{ label: 'Take it over for our army', effect: 'Equipment +5% for five years, armed forces +5; costs 0.1% of GDP a year.', fn: () => { const e = G.ec[c]; e.base = 60; e.equip = Math.min(Econ.equipMax(e), e.equip + 0.05); grp(c, 0, 5); } },
        { label: 'Lease it to a great power', effect: 'Debt −0.2% of GDP; relations +10 with the strongest country that wants it.', fn: () => { earn(c, 0.002); let best = -1, bp = -1; for (let k = 0; k < NC(); k++) if (k !== c && G.ec[k] && Pol.rel(c, k) > 0 && Pol.power(k) > bp) { bp = Pol.power(k); best = k; } if (best >= 0) Pol.addRel(c, best, 10); } }] }) },
  { id: 'article5', kind: 'diplomacy', oncePerGame: true, w: c => exNATO(c) && G.day > 120 && enemiesOf(c).length === 0 ? 0.35 : 0, cd: 365 * 30,
    make: c => { let best = -1, br = 20; for (let k = 0; k < NC(); k++) if (k !== c && exNATO(k) && G.ec[k] && !Pol.allied(c, k) && Pol.rel(c, k) > br) { br = Pol.rel(c, k); best = k; } if (best < 0) return null;
      return { title: 'Who defends whom now?', text: `With the alliance gone, ${cname(best)} proposes a simple promise: if either of us is attacked, the other fights.`,
        options: [{ label: 'Sign a defence pact', effect: `An alliance with ${cname(best)}; relations +8. ${Pol.pactWar(best)}`.trim(), fn: () => { G.dip.allies.push([c, best]); Tell.treaty(c, best, 'Alliance'); Pol.addRel(c, best, 8); } },
          { label: 'Stay free of promises', effect: `Relations with ${cname(best)} −4.`, fn: () => Pol.addRel(c, best, -4) }] }; } },
  { id: 'nukes', kind: 'war', oncePerGame: true, global: true, w: () => G.day > 200 ? 0.15 : 0, cd: 365 * 30,
    make: () => ({ title: 'The nuclear umbrella', text: 'France and the United Kingdom, Europe\'s only nuclear powers apart from Russia, debate whether to protect other countries with their weapons now that the alliance is gone.',
      options: [{ label: 'Follow the debate', effect: 'Countries close to Paris or London grow closer to them.', fn: () => { for (const a3 of ['FRA', 'GBR']) { const n = cidx(a3); if (n < 0) continue; for (let k = 0; k < NC(); k++) if (k !== n && G.ec[k] && Pol.rel(n, k) > 40) Pol.addRel(n, k, 4); } } }] }) },
  { id: 'unemp', kind: 'economy', w: c => G.ec[c].unemp > 10 ? 0.6 : 0, cd: 365,
    make: c => ({ title: 'Long queues at the job centres', text: `Unemployment has reached ${G.ec[c].unemp.toFixed(1)}%. Young people are angry and far-left and far-right parties are recruiting.`,
      options: [{ label: 'A jobs programme', effect: 'Costs 0.4% of GDP; unemployment falls about 1.5 points; workers +6.', fn: () => { spend(c, 0.004); Tell.jobless(c, -1.5); grp(c, 2, 6); } },
        { label: 'Let the market sort it out', effect: 'Business +4; workers −6.', fn: () => { grp(c, 1, 4); grp(c, 2, -6); } }] }) },
  { id: 'monarchists', kind: 'politics', w: c => (MONARCHIST[a3(c)] || 0) > 0.1 && Regime.of(c) === 'democracy' && Parties.crisis(c) > 1 ? 0.25 : 0, cd: 365 * 3,
    make: c => ({ title: 'Calls to bring back the king', text: `In hard times, a royal heir draws crowds in ${hexName(M.countries[c].cap)}. Monarchists want a referendum on restoring the crown.`, hex: M.countries[c].cap,
      options: [{ label: 'Put it to a vote', effect: 'A constitutional change starts: a constitutional monarchy if it passes.', fn: () => { const r = Regime.routes(c).find(x => x.to === 'cmonarchy'); if (r) Ops.start({ k: 'regime', c, t: c, to: 'cmonarchy', ch: r.chance, days: 90 }); } },
        { label: 'Dismiss it', effect: 'Religious conservatives −4.', fn: () => grp(c, 4, -4) }] }) },
);
