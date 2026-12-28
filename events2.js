/* Europe 2026 — a few events that tie into the
   new systems (unemployment, radical parties, monarchists, total war). Loaded after economy2.js.
   Life after the EU and NATO is told in stories: stories.js. */
'use strict';

const exEU = c => tagged(c, 'exEU');
const exNATO = c => tagged(c, 'exNATO');

EVENTS.push(
  { id: 'unemp', kind: 'economy', w: c => G.ec[c].unemp > 10 ? 0.6 : 0, cd: 365,
    make: c => ({ title: 'Long queues at the job centres', text: `Unemployment has reached ${G.ec[c].unemp.toFixed(1)}%. Young people are angry and far-left and far-right parties are recruiting.`,
      options: [{ label: 'A jobs programme', effect: 'Costs 0.4% of GDP; unemployment falls about 1.5 points; workers +6.', fn: () => { spend(c, 0.004); Tell.jobless(c, -1.5); grp(c, 2, 6); } },
        { label: 'Let the market sort it out', effect: 'Business +4; workers −6.', fn: () => { grp(c, 1, 4); grp(c, 2, -6); } }] }) },
  { id: 'monarchists', kind: 'politics', w: c => (monarchists(c) || 0) > 0.1 && Regime.of(c) === 'democracy' && Parties.crisis(c) > 1 ? 0.25 : 0, cd: 365 * 3,
    make: c => ({ title: 'Calls to bring back the king', text: `In hard times, a royal heir draws crowds in ${hexName(M.countries[c].cap)}. Monarchists want a referendum on restoring the crown.`, hex: M.countries[c].cap,
      options: [{ label: 'Put it to a vote', effect: 'A constitutional change starts: a constitutional monarchy if it passes.', fn: () => { const r = Regime.routes(c).find(x => x.to === 'cmonarchy'); if (r) Ops.start({ k: 'regime', c, t: c, to: 'cmonarchy', ch: r.chance, days: 90 }); } },
        { label: 'Dismiss it', effect: 'Religious conservatives −4.', fn: () => grp(c, 4, -4) }] }) },
);
