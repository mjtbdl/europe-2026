/* Europe 2026 — random events and decision cards
   The player gets a decision every three to six weeks. AI countries meet their own events now and then
   and resolve them themselves; notable ones appear in the news. */
'use strict';

const SEISMIC = ['TUR', 'GRC', 'ITA', 'ROU', 'ALB', 'ARM', 'GEO', 'MNE', 'MKD', 'BGR', 'CYP', 'ISL', 'PRT'];
const TOURC = ['ESP', 'ITA', 'FRA', 'GRC', 'TUR', 'PRT', 'HRV', 'CYP', 'MLT', 'AUT', 'CHE', 'MNE', 'ALB', 'GEO', 'CZE', 'HUN', 'BGR', 'ISL', 'NOR'];
const FARMC = ['UKR', 'FRA', 'POL', 'ROU', 'HUN', 'BGR', 'SRB', 'DEU', 'ESP', 'TUR', 'RUS', 'DNK', 'IRL', 'LTU', 'MDA', 'NLD', 'ITA', 'GRC'];
const MEDC = ['ITA', 'GRC', 'ESP', 'MLT', 'CYP', 'TUR', 'HRV', 'ALB', 'FRA'];
const DIASPORA = ['TUR', 'POL', 'ROU', 'UKR', 'ALB', 'SRB', 'BIH', 'MDA', 'ARM', 'GEO', 'MKD', 'KOS', 'BGR', 'LTU', 'LVA', 'PRT'];
const a3 = c => M.countries[c].a3;
const isA = (c, list) => list.includes(a3(c));
const month = () => dateOf(G.day).getUTCMonth();
const pickOf = arr => arr[Math.floor(rnd() * arr.length)];
const realC = k => k >= 0 && k < NC() && G.ec[k] && M.countries[k].hexes > 0;
const nbs = c => Pol.neighbours(c).filter(realC);
/* What a choice of the player does and the screen cannot see by itself (Res.snap does not have it) is told to Res here, from what to what.
   rows: as in res.js. later: [{ t: 'until 3 Jan 2028', l: rows }]. Everything else (groups, stability, relations, money ...) the screen finds */
const Tell = {
  BUD: { tax: 'Taxes', wel: 'Welfare', mil: 'Military', edu: 'Education', intel: 'Intelligence' },
  say(c, rows, later) { if (c === G.player && G.res) Res.done('', null, null, undefined, { l: rows.filter(Boolean), w: later }); },
  row: (n, from, to, g = 0) => ({ k: 't', n, from: String(from), to: String(to), g }),
  at: (t, ...l) => ({ t, l }),
  // output of some hexes, before and after f. back: the day on which it is as before
  out(c, name, hexes, f, back) {
    if (c !== G.player) return f();
    const a = Econ.placeOut(hexes, c); f(); const b = Econ.placeOut(hexes, c), n = `Output, ${name}`; if (Math.abs(b - a) < a * 1e-6) return;
    this.say(c, [{ k: 'out', n, from: a, to: b }], back ? [this.at(`over on ${dateStr(back)}`)] : undefined);
  },
  // a loss of the whole country with an end. Its size, from the next 1st on, the screen finds itself (Act.sum); here only the day on which it is over
  loss(c, k, v, days) { Timed.add(k, c, v, days); this.say(c, [], [this.at(`over on ${dateStr(G.day + days)}`)]); },
  bud(c, k, v) { const e = G.ec[c], was = e[k], f = x => `${+x.toFixed(2)}%`; e[k] += v; if (c === G.player) Slow.card(k, v); this.say(c, [this.row(this.BUD[k], f(was), f(e[k]))]); },
  points(c, n) { G.ec[c].rpBank = (G.ec[c].rpBank || 0) + n; },   // the screen sees it: "Research points"
  rate(c, v) { const e = G.ec[c], was = e.rate, f = x => `${x.toFixed(1)}%`; e.rate = v; if (was !== v) this.say(c, [this.row('Interest rate', f(was), f(v), v < was ? 1 : -1)]); },
  jobless(c, v) { const e = G.ec[c], was = e.unemp; e.unemp = Math.max(2, was + v); this.say(c, [{ k: 'unemp', from: was, to: e.unemp }]); },
  treaty(c, k, n) { this.say(c, [this.row(`${n} with ${cname(k)}`, 'no', 'yes', 1)]); },
};
function spend(c, f) { const v = G.ec[c].gdp * f; G.ec[c].debt += v; return v; }
function earn(c, f) { const v = G.ec[c].gdp * f; G.ec[c].debt -= v; return v; }
function demRel(c, v) { Pol.allAddRel(c, v, k => G.pol[k] && G.pol[k].gov === 'dem'); }
function regionOf(c) { const hs = M.playable.filter(h => G.owner[h] === c); return hs.length ? M.region[hs[Math.floor(rnd() * hs.length)]] : -1; }
function bigCityOf(c) { let b = -1, bp = -1; for (const h of M.playable) if (G.ctrl[h] === c && M.terrain[h] === 5 && G.pop[h] > bp && rnd() < 0.5) { bp = G.pop[h]; b = h; } return b >= 0 ? b : M.countries[c].cap; }
function regionNamed(c, re) { for (let r = 0; r < M.regions.length; r++) if (re.test(M.regions[r].n) && M.playable.some(h => M.region[h] === r && G.owner[h] === c)) return r; return -1; }
// regions of c in which most hexes belong to one culture: Scotland is four regions on the map
function regionsOfCulture(c, name) { const n = {}; for (const h of ownHexes(c)) { const o = n[M.region[h]] = n[M.region[h]] || [0, 0]; o[0]++; if (culName(M.cul1[h]) === name) o[1]++; } return Object.keys(n).filter(r => n[r][1] * 2 > n[r][0]).map(Number); }
function regionUnrestAdd(c, r, v) { for (const h of M.playable) if (M.region[h] === r && G.owner[h] === c) G.unrest[h] = Math.max(0, Math.min(100, G.unrest[h] + v)); }
function minorityRegion(c) {
  const nat = natCul(c); const byR = new Map();
  for (const h of M.playable) if (G.owner[h] === c && M.cul1[h] !== nat && M.csh[h] >= 50) byR.set(M.region[h], (byR.get(M.region[h]) || 0) + 1);
  let best = -1, bn = 2; for (const [r, n] of byR) if (n > bn) { bn = n; best = r; }
  return best;
}
function coastal(c) { return M.playable.some(h => G.owner[h] === c && (M.flags[h] & 1)); }
function rivalOf(c) { let b = -1, br = -20; for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && Pol.rel(c, k) < br) { br = Pol.rel(c, k); b = k; } return b; }
// a group's opinion moves at once by v; grpMod keeps it there and lets it fade over the following months
function grp(c, k, v) { const so = G.so[c]; (so.grpMod = so.grpMod || [])[k] = (so.grpMod[k] || 0) + v; so.grp[k] = Math.max(-100, Math.min(100, (so.grp[k] || 0) + v)); }
function stab(c, v) { G.so[c].stab = Math.max(0, Math.min(100, G.so[c].stab + v)); }
function govSupport(c, v) { const p = G.pol[c]; for (const x of p.parties) x.s += x.g ? v : -v * 0.4; Pol.normalise(c); }
// the same in words: v points for each of them, less what the sharing out takes, is another number for all together
function govText(c, v) { const p = G.pol[c].parties, was = p.map(x => x.s), a = Pol.govSupport(c); govSupport(c, v); const d = Pol.govSupport(c) - a; p.forEach((x, i) => { x.s = was[i]; }); return `overning parties ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1).replace(/\.0$/, '')} points${p.filter(x => x.g).length > 1 ? ' together' : ''}`; }
// damage that heals. dmgText: the same in words, so that text and rule cannot differ
function regionDmg(c, r, v) { const hs = Local.hexes(c, 'region', r); Tell.out(c, M.regions[r].n, hs, () => { for (const h of hs) Dmg.add(h, v); }, Dmg.gone(v)); }
const dmgText = v => `−${v}%, healing by ${Dmg.HEAL} points a month (about ${Math.ceil(v / Dmg.HEAL)} months)`;
function regionMul(c, r, f) { const hs = Local.hexes(c, 'region', r); Tell.out(c, M.regions[r].n, hs, () => { for (const h of hs) G.hm[h] *= f; }); }
const QUAKE = 20, FLOOD = 15, FIRE = 10;   // damage in percent of the output of the region
function quakeFx(c, h, costF, help) {
  const r = M.region[h];
  const hs = M.playable.filter(j => M.region[j] === r); Tell.out(c, M.regions[r].n, hs, () => { for (const j of hs) { G.pop[j] *= 0.999; Dmg.add(j, QUAKE); } }, Dmg.gone(QUAKE));
  spend(c, 0.015 * costF); stab(c, -4);
  if (help) { for (const k of nbs(c)) Pol.addRel(c, k, 8); grp(c, 5, -4); } else { G.so[c].nation += 5; grp(c, 5, 6); }
}
const GRIEF = ['', 'taxes and red tape', 'prices and pay', 'farm subsidies and cheap imports', "the government's social policies", 'what they call a weak foreign policy', 'corruption and press freedom', 'discrimination against their communities'];
function angriest(c, below) { const g = G.so[c].grp; let b = -1, bv = below; for (let k = 1; k < 8; k++) if (g[k] < bv) { bv = g[k]; b = k; } return b; }
const hasTrade = (a, b) => G.dip.trade.some(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
const sancEither = (a, b) => G.dip.sanc.some(s => (s[0] === a && s[1] === b) || (s[0] === b && s[1] === a));

const EVENTS = [
  /* ------------------------------------------------ disasters */
  { id: 'quake', kind: 'disaster', news: true, w: c => isA(c, SEISMIC) ? 0.15 : 0, cd: 365 * 25,
    make: c => { const h = bigCityOf(c); return { title: `Earthquake near ${hexName(h)}`, hex: h,
      text: `A strong earthquake has hit ${hexName(h)}. Buildings collapsed and thousands need shelter. Output in ${M.regions[M.region[h]].n} ${dmgText(QUAKE)}. Stability −4.`,
      options: [
        { label: 'Accept international help', effect: 'Costs 0.9% of GDP; relations with neighbours +8; nationalists −4.', fn: () => quakeFx(c, h, 0.6, true) },
        { label: 'Handle it ourselves', effect: 'Costs 1.5% of GDP; nationalists +6.', fn: () => quakeFx(c, h, 1.0, false) }] }; } },
  { id: 'flood', kind: 'disaster', news: true, w: c => isA(c, ['DEU', 'POL', 'CZE', 'AUT', 'HUN', 'ROU', 'SVK', 'SVN', 'HRV', 'SRB', 'BIH', 'ITA', 'FRA', 'BEL', 'NLD', 'GBR']) ? 0.5 : 0.05, cd: 365 * 5,
    make: c => { const r = regionOf(c); return { title: `Floods in ${M.regions[r].n}`, text: 'Rivers burst their banks after days of rain. Roads and farms are under water.',
      options: [{ label: 'Pay for full rebuilding', effect: 'Costs 0.2% of GDP; no output is lost.', fn: () => { spend(c, 0.002); } },
        { label: 'Minimum repairs', effect: `Output in ${M.regions[r].n} ${dmgText(FLOOD)}; farmers −8, workers −4.`, fn: () => { regionDmg(c, r, FLOOD); grp(c, 3, -8); grp(c, 2, -4); } }] }; } },
  { id: 'fire', kind: 'disaster', news: true, w: c => isA(c, ['GRC', 'TUR', 'ESP', 'PRT', 'ITA', 'CYP', 'FRA', 'HRV', 'ALB', 'MKD', 'BGR']) && month() >= 5 && month() <= 8 ? 1.2 : 0, cd: 365 * 2,
    make: c => { const r = regionOf(c); return { title: `Wildfires in ${M.regions[r].n}`, text: 'Fires spread across forests and villages in the summer heat.',
      options: [{ label: 'Send the army to help', effect: 'Our brigades there lose 40% of their organisation; armed forces +5, stability +2.', fn: () => { const us = G.units.filter(u => u.c === c && M.region[u.h] === r), avg = () => us.reduce((s, u) => s + u.org / typeOf(u).org, 0) / us.length, a = us.length && avg(); for (const u of us) u.org *= 0.6; if (us.length) Tell.say(c, [{ k: 'org', n: `Organisation, ${us.length} brigade${us.length > 1 ? 's' : ''} there`, from: a, to: avg() }]); grp(c, 0, 5); stab(c, 2); } },
        { label: 'Leave it to the fire service', effect: `Output and tourism in ${M.regions[r].n} ${dmgText(FIRE)}.`, fn: () => { regionDmg(c, r, FIRE); } }] }; } },
  { id: 'drought', kind: 'disaster', w: c => isA(c, ['ESP', 'PRT', 'ITA', 'GRC', 'TUR', 'CYP', 'ROU', 'BGR', 'UKR', 'MDA', 'HUN', 'SRB']) && month() >= 5 && month() <= 8 ? 0.5 : 0, cd: 365 * 3,
    make: c => ({ title: 'Drought', text: 'A hot, dry summer ruins much of the harvest. Food gets dearer on the world market.', pre: () => { G.world.fPrice = Math.min(2.5, G.world.fPrice + 0.1); },
      options: [{ label: 'Compensate farmers', effect: 'Costs 0.3% of GDP; farmers +10.', fn: () => { spend(c, 0.003); grp(c, 3, 10); } },
        { label: 'Import food instead', effect: 'Inflation +1 point; farmers −10.', fn: () => { G.ec[c].infl += 1; grp(c, 3, -10); } }] }) },
  { id: 'heat', kind: 'disaster', w: c => month() >= 5 && month() <= 7 ? (isA(c, MEDC) ? 0.35 : 0.15) : 0, cd: 365 * 2,
    make: c => ({ title: 'Heatwave', text: 'Temperatures above 40 degrees for a week. Hospitals fill up and the power grid strains.',
      options: [{ label: 'Open cooling centres, cap power prices', effect: 'Costs 0.06% of GDP; stability +1.', fn: () => { spend(c, 0.0006); stab(c, 1); } },
        { label: 'Tell people to stay indoors', effect: 'Stability −3; farmers −4.', fn: () => { stab(c, -3); grp(c, 3, -4); } }] }) },
  { id: 'blackout', kind: 'economy', w: c => G.ec[c].eBal < 0 ? ([11, 0, 1].includes(month()) ? 0.7 : 0.25) : 0, cd: 365 * 2,
    make: c => ({ title: 'The grid is failing', text: `Gas is short and the grid operator warns of blackouts ${[9, 10, 11, 0, 1].includes(month()) ? 'during the cold nights ahead' : 'on days when everybody needs power'}.`,
      options: [{ label: 'Buy emergency power abroad', effect: 'Costs 0.1% of GDP; the lights stay on.', fn: () => { spend(c, 0.001); } },
        { label: 'Rolling blackouts', effect: 'Stability −4; output −2% for one month.', fn: () => { stab(c, -4); Tell.loss(c, 'blackout', -0.02, 28); } }] }) },
  { id: 'flu', kind: 'disaster', w: () => 0.03, cd: 365 * 10, playerOnly: true,
    make: c => ({ title: 'A new flu spreads', text: 'Doctors report a fast-spreading flu strain. Schools are emptying and hospitals ask for help.',
      options: [{ label: 'Close schools and large events', effect: 'Output −1% for three months; stability −2; urban professionals −4.', fn: () => { Tell.loss(c, 'flu', -0.01, 90); stab(c, -2); grp(c, 6, -4); } },
        { label: 'Keep everything open', effect: 'Stability −4; a few more deaths.', fn: () => { stab(c, -4); for (const h of M.playable) if (G.owner[h] === c) G.pop[h] *= 0.9995; } }] }) },

  /* ------------------------------------------------ economy */
  { id: 'crash', kind: 'economy', news: true, w: c => G.ec[c].debt / G.ec[c].gdp > 1.0 || G.ec[c].infl > 20 ? 1.0 : G.ec[c].debt / G.ec[c].gdp > 0.8 || G.ec[c].infl > 8 || felt(c) < 0 ? 0.25 : 0.02, cd: 365 * 4,
    make: c => ({ title: 'Banking crisis', text: 'A large bank is close to collapse and savers queue outside branches.',
      options: [{ label: 'Bail out the banks', effect: 'Debt +4% of GDP; business +10, workers −6.', fn: () => { spend(c, 0.04); grp(c, 1, 10); grp(c, 2, -6); } },
        { label: 'Let it fail', effect: 'Output −4% for a year; workers −12, stability −5.', fn: () => { Tell.loss(c, 'banks', -0.04, 365); grp(c, 2, -12); stab(c, -5); } }] }) },
  { id: 'strike', kind: 'politics', news: true, w: c => G.so[c].grp[2] < -30 ? 1.2 : G.so[c].grp[2] < -15 ? 0.4 : 0, cd: 365,
    make: c => ({ title: 'General strike', text: `Unions call a nationwide strike over pay and prices. Workers' approval of the government is ${Math.round(G.so[c].grp[2])}.`,
      options: [{ label: 'Raise wages and welfare', effect: 'Welfare +1% of GDP; workers +15.', fn: () => { Tell.bud(c, 'wel', 1); grp(c, 2, 15); } },
        { label: 'Wait it out', effect: 'Output −6% for one month; workers −6.', fn: () => { Tell.loss(c, 'strike', -0.06, 28); grp(c, 2, -6); } }] }) },
  { id: 'investor', kind: 'economy', w: c => G.so[c].stab > 50 && G.ec[c].rating !== 'D' ? 0.35 : 0, cd: 365 * 2,
    make: c => { const r = regionOf(c); return { title: 'A big investment offer', text: `A large manufacturer offers to build a factory in ${M.regions[r].n} if we cut its taxes.`,
      options: [{ label: 'Accept', effect: `Output in ${M.regions[r].n} +8%; taxes −0.2 points; business +6.`, fn: () => { regionMul(c, r, 1.08); Tell.bud(c, 'tax', -0.2); grp(c, 1, 6); } },
        { label: 'Decline', effect: 'Nothing changes.', fn: () => { } }] }; } },
  { id: 'harvest', kind: 'good', w: c => isA(c, FARMC) && month() >= 6 && month() <= 8 ? 0.5 : 0, cd: 365 * 2,
    make: c => ({ title: 'A record harvest', text: 'Good weather: farmers bring in the best harvest in years, and food gets a little cheaper on the world market.', pre: () => { G.world.fPrice = Math.max(0.6, G.world.fPrice - 0.05); },
      options: [{ label: 'Export the surplus', effect: 'Debt falls by 0.08% of GDP; farmers +6.', fn: () => { earn(c, 0.0008); grp(c, 3, 6); } },
        { label: 'Build up state reserves', effect: 'Stability +2; inflation −0.3 points.', fn: () => { stab(c, 2); G.ec[c].infl = Math.max(0, G.ec[c].infl - 0.3); } }] }) },
  { id: 'tourism', kind: 'good', w: c => isA(c, TOURC) && month() >= 4 && month() <= 7 && !enemiesOf(c).length ? 0.5 : 0, cd: 365 * 2,
    make: c => ({ title: 'Tourists are back', text: 'Hotels and flights are fully booked. The season could beat all records.',
      options: [{ label: 'Spend on promotion abroad', effect: 'Costs 0.05% of GDP; output +0.4%.', fn: () => { spend(c, 0.0005); G.ec[c].prod *= 1.004; } },
        { label: 'Bank the tax windfall', effect: 'Debt falls by 0.06% of GDP.', fn: () => { earn(c, 0.0006); } }] }) },
  { id: 'science', kind: 'good', w: c => G.ec[c].edu >= 4 ? 0.3 : 0.1, cd: 365 * 2,
    make: c => ({ title: 'A research breakthrough', text: 'Scientists at one of our universities report a result that could matter for industry and defence.',
      options: [{ label: 'Fund a national programme', effect: 'Costs 0.04% of GDP; 150 research points.', fn: () => { spend(c, 0.0004); Tell.points(c, 150); } },
        { label: 'Let industry pick it up', effect: 'Business +5; 50 research points.', fn: () => { grp(c, 1, 5); Tell.points(c, 50); } }] }) },
  { id: 'braindrain', kind: 'politics', w: c => G.so[c].stab < 50 || felt(c) < 1 ? 0.35 : 0, cd: 365 * 2,
    make: c => ({ title: 'The young are leaving', text: 'Graduates are moving abroad for better pay. Hospitals and tech firms cannot fill jobs.',
      options: [{ label: 'Raise education spending', effect: 'Education +0.3% of GDP; urban professionals +6.', fn: () => { Tell.bud(c, 'edu', 0.3); grp(c, 6, 6); } },
        { label: 'Do nothing', effect: 'Urban professionals −6; output −0.3%.', fn: () => { grp(c, 6, -6); G.ec[c].prod *= 0.997; } }] }) },
  { id: 'remit', kind: 'good', w: c => isA(c, DIASPORA) ? 0.2 : 0, cd: 365 * 3,
    make: c => { const r = regionOf(c); return { title: 'Money from abroad', text: 'Our people working abroad sent home record sums this year.',
      options: [{ label: 'Offer tax breaks to invest it', effect: 'Business +3; debt falls by 0.05% of GDP.', fn: () => { grp(c, 1, 3); earn(c, 0.0005); } },
        { label: `Invest in ${M.regions[r].n}`, effect: `Output in ${M.regions[r].n} +3%; workers +4.`, fn: () => { regionMul(c, r, 1.03); grp(c, 2, 4); } }] }; } },
  { id: 'gas', kind: 'good', oncePerGame: false, w: c => coastal(c) ? 0.04 : 0, cd: 365 * 30,
    make: c => { const hs = M.playable.filter(h => G.owner[h] === c && (M.flags[h] & 1)); const h = pickOf(hs); const r = M.region[h]; return { title: 'Gas found offshore', hex: h, text: `Drilling off ${nearPlaceName(h)} found a large gas field.`,
      options: [{ label: 'Develop it ourselves', effect: `Costs 0.3% of GDP; output in ${M.regions[r].n} +8%.`, fn: () => { spend(c, 0.003); regionMul(c, r, 1.08); } },
        { label: 'Sell the rights', effect: 'Debt falls by 0.2% of GDP; business +4.', fn: () => { earn(c, 0.002); grp(c, 1, 4); } }] }; } },
  { id: 'cars', kind: 'economy', w: c => isA(c, ['DEU', 'CZE', 'SVK', 'ITA', 'FRA', 'ESP', 'HUN', 'ROU', 'GBR', 'SWE', 'POL']) ? 0.25 : 0, cd: 365 * 3,
    make: c => ({ title: 'Car makers cut jobs', text: 'Big car makers announce thousands of job cuts as they lose markets abroad.',
      options: [{ label: 'Subsidise the plants', effect: 'Costs 0.2% of GDP; workers +6, business +4.', fn: () => { spend(c, 0.002); grp(c, 2, 6); grp(c, 1, 4); } },
        { label: 'Let the market adjust', effect: 'Workers −8; output −0.3%.', fn: () => { grp(c, 2, -8); G.ec[c].prod *= 0.997; } }] }) },
  { id: 'pensions', kind: 'politics', w: c => isA(c, ['FRA', 'ITA', 'ESP', 'BEL', 'GRC', 'PRT', 'AUT', 'DEU']) && G.ec[c].debt / G.ec[c].gdp > 0.7 ? 0.25 : 0, cd: 365 * 4,
    make: c => ({ title: 'Pension reform', text: 'The finance ministry says pensions cannot be paid without raising the retirement age.',
      options: [{ label: 'Push the reform through', effect: 'Debt falls by 0.4% of GDP; stability −4; workers −10.', fn: () => { earn(c, 0.004); stab(c, -4); grp(c, 2, -10); } },
        { label: 'Shelve it', effect: 'Workers +6; business −4.', fn: () => { grp(c, 2, 6); grp(c, 1, -4); } }] }) },

  /* ------------------------------------------------ politics and society */
  { id: 'protest', kind: 'politics', news: true, w: c => angriest(c, -20) < 0 ? 0 : G.so[c].stab < 40 ? 1.5 : 0.6, cd: 365,
    make: c => { const k = angriest(c, -20); return { title: 'Mass protests', text: `${GROUPS[k]} march in ${hexName(M.countries[c].cap)} in their tens of thousands, angry about ${GRIEF[k]}. Their approval of the government is ${Math.round(G.so[c].grp[k])}.`, hex: M.countries[c].cap,
      options: [{ label: 'Make concessions', effect: `Stability +6; welfare spending +0.5% of GDP; ${GROUPS[k].toLowerCase()} +12.`, fn: () => { Tell.bud(c, 'wel', 0.5); stab(c, 6); grp(c, k, 12); } },
        { label: 'Crack down', effect: `Stability +2; legitimacy −10; ${GROUPS[k].toLowerCase()} −10, urban professionals −10; relations with democracies −5.`, fn: () => { stab(c, 2); G.pol[c].legit -= 10; grp(c, k, -10); if (k !== 6) grp(c, 6, -10); demRel(c, -5); } }] }; } },
  { id: 'scandal', kind: 'politics', news: true, w: c => G.pol[c].gov !== 'aut' ? 0.4 : 0, cd: 365 * 2,
    make: c => ({ title: 'Corruption scandal', text: 'Journalists reveal that ministers took money from contractors.',
      options: [{ label: 'Fire the ministers', effect: `G${govText(c, -3)}; legitimacy holds.`, fn: () => { govSupport(c, -3); } },
        { label: 'Deny everything', effect: `Legitimacy −12; g${govText(c, -5)}.`, fn: () => { G.pol[c].legit -= 12; govSupport(c, -5); } }] }) },
  { id: 'rally', kind: 'politics', w: c => G.pol[c].gov !== 'aut' && G.pol[c].parties.filter(x => !x.g && x.n !== 'Others').reduce((a, x) => a + x.s, 0) > 40 ? 0.3 : 0, cd: 365 * 2,
    make: c => ({ title: 'Opposition rally', text: `The opposition plans its largest rally yet in ${hexName(M.countries[c].cap)}.`, hex: M.countries[c].cap,
      options: [{ label: 'Let it go ahead', effect: `Legitimacy +2; g${govText(c, -1)}.`, fn: () => { G.pol[c].legit += 2; govSupport(c, -1); } },
        { label: 'Ban it', effect: `Legitimacy −8; urban professionals −10; g${govText(c, 1)}; relations with democracies −3.`, fn: () => { G.pol[c].legit -= 8; grp(c, 6, -10); govSupport(c, 1); demRel(c, -3); } }] }) },
  { id: 'coalition', kind: 'politics', w: c => G.pol[c].gov === 'dem' && G.pol[c].parties.filter(x => x.g).length >= 2 ? 0.35 : 0, cd: 365 * 2,
    make: c => { const jr = G.pol[c].parties.filter(x => x.g).sort((a, b) => a.s - b.s)[0]; return { title: 'Coalition crisis', text: `${jr.n}, a junior partner in government, threatens to walk out unless it gets more say.`,
      options: [{ label: 'Give them a ministry', effect: 'Stability +1; legitimacy −2.', fn: () => { stab(c, 1); G.pol[c].legit -= 2; } },
        { label: 'Call their bluff', effect: `Half the time they back down. Otherwise g${govText(c, -3)} and stability −4.`, fn: () => { if (rnd() < 0.5) { govSupport(c, -3); stab(c, -4); if (c === G.player) UI.notify(`${jr.n} walked out of the coalition talks`, 'bad'); } else if (c === G.player) UI.notify(`${jr.n} backed down`, 'good'); } }] }; } },
  { id: 'journalist', kind: 'politics', w: c => G.pol[c].gov === 'dem' ? 0.08 : 0.3, cd: 365 * 2,
    make: c => ({ title: 'A journalist goes too far', text: 'A well-known journalist publishes secret documents about the security services.',
      options: [{ label: 'Arrest the journalist', effect: 'Legitimacy −5; urban professionals −8; relations with democracies −3.', fn: () => { G.pol[c].legit -= 5; grp(c, 6, -8); demRel(c, -3); } },
        { label: 'Let it go', effect: `G${govText(c, -2)}.`, fn: () => { govSupport(c, -2); } }] }) },
  { id: 'minority', kind: 'politics', w: c => minorityRegion(c) >= 0 && G.so[c].grp[7] < 10 ? 0.4 : 0, cd: 365 * 2,
    make: c => { const r = minorityRegion(c); const h = M.playable.find(x => M.region[x] === r); const cul = culName(M.cul1[h]); return { title: `${cul} leaders want language rights`, hex: h, text: `Leaders of the ${cul} community in ${M.regions[r].n} ask for schools and courts in their own language.`,
      options: [{ label: 'Grant the rights', effect: `Minorities +12; nationalists −8; unrest in ${M.regions[r].n} −10 for a year.`, fn: () => { grp(c, 7, 12); grp(c, 5, -8); Local.answer(c, r, -10); } },
        { label: 'Refuse', effect: `Minorities −10; nationalists +4; unrest in ${M.regions[r].n} +12 for a year.`, fn: () => { grp(c, 7, -10); grp(c, 5, 4); Local.answer(c, r, 12); } }] }; } },
  { id: 'generals', kind: 'war', w: c => G.so[c].grp[0] < -10 ? 0.8 : G.so[c].grp[0] < 5 ? 0.15 : 0, cd: 365 * 2,
    make: c => ({ title: 'The generals want more', text: 'The chief of staff warns that the army is short of ammunition, spare parts and pay.',
      options: [{ label: 'Raise military spending', effect: 'Military budget +0.3% of GDP; armed forces +12.', fn: () => { Tell.bud(c, 'mil', 0.3); grp(c, 0, 12); } },
        { label: 'Refuse', effect: 'Armed forces −8.', fn: () => { grp(c, 0, -8); } }] }) },
  { id: 'veterans', kind: 'war', w: c => enemiesOf(c).length || (G.so[c].peaceShame || 0) > G.day ? 0.3 : 0, cd: 365 * 2,
    make: c => ({ title: 'Veterans demand pensions', text: 'Soldiers back from the front march for pensions and medical care.',
      options: [{ label: 'Pay them', effect: 'Welfare +0.3% of GDP; armed forces +5.', fn: () => { Tell.bud(c, 'wel', 0.3); grp(c, 0, 5); } },
        { label: 'Refuse', effect: 'Armed forces −6; war support −5.', fn: () => { grp(c, 0, -6); G.so[c].warSup -= 5; } }] }) },
  { id: 'deserters', kind: 'war', w: c => enemiesOf(c).length && G.so[c].warSup < 45 ? 0.6 : 0, cd: 365,
    make: c => ({ title: 'Soldiers are deserting', text: 'Commanders report that soldiers are slipping away from the front at night.',
      options: [{ label: 'Harsh discipline', effect: 'Armed forces +4; stability −2; war support −3.', fn: () => { grp(c, 0, 4); stab(c, -2); G.so[c].warSup -= 3; } },
        { label: 'Offer an amnesty', effect: 'War support +4; brigades lose 2% of their men.', fn: () => { G.so[c].warSup += 4; for (const u of G.units) if (u.c === c) u.men *= 0.98; } }] }) },
  { id: 'profiteers', kind: 'war', w: c => enemiesOf(c).length ? 0.25 : 0, cd: 365 * 2,
    make: c => ({ title: 'War profits', text: 'Arms makers and fuel traders report record profits while families pay more for everything.',
      options: [{ label: 'Windfall tax', effect: 'Debt falls by 0.2% of GDP; business −6.', fn: () => { earn(c, 0.002); grp(c, 1, -6); } },
        { label: 'Leave them alone', effect: 'Business +5; workers −3.', fn: () => { grp(c, 1, 5); grp(c, 2, -3); } }] }) },
  { id: 'fatigue', kind: 'war', w: c => isA(c, ['RUS', 'UKR']) && enemiesOf(c).length ? 0.5 : 0, cd: 365,
    make: c => ({ title: 'Families of soldiers protest', text: 'Wives and mothers of soldiers demand that their men come home after years at the front.',
      options: [{ label: 'Rotate units home', effect: 'War support +4; brigades lose 5% organisation.', fn: () => { G.so[c].warSup += 4; for (const u of G.units) if (u.c === c) u.org *= 0.95; } },
        { label: 'Ignore them', effect: 'War support −6; stability −2.', fn: () => { G.so[c].warSup -= 6; stab(c, -2); } }] }) },
  { id: 'scotland', kind: 'politics', w: c => a3(c) === 'GBR' && regionsOfCulture(c, 'Scottish').length ? 0.25 : 0, cd: 365 * 4,
    make: c => { const rs = regionsOfCulture(c, 'Scottish'); return { title: 'Scotland wants another vote', text: 'The Scottish government asks for a new independence referendum.',
      options: [{ label: 'Offer more powers instead', effect: `Unrest in Scotland −15 for a year; g${govText(c, -1)}.`, fn: () => { Local.answer(c, rs, -15, 'Scotland'); govSupport(c, -1); } },
        { label: 'Refuse', effect: 'Unrest in Scotland +15 for a year; minorities −8.', fn: () => { Local.answer(c, rs, 15, 'Scotland'); grp(c, 7, -8); } }] }; } },
  { id: 'catalonia', kind: 'politics', w: c => a3(c) === 'ESP' && regionNamed(c, /catalu/i) >= 0 ? 0.25 : 0, cd: 365 * 4,
    make: c => { const r = regionNamed(c, /catalu/i); return { title: 'Catalonia pushes again', text: 'The Catalan government demands talks on independence.',
      options: [{ label: 'Open talks on more self-rule', effect: 'Unrest in Catalonia −15 for a year; nationalists −6.', fn: () => { Local.answer(c, r, -15); grp(c, 5, -6); } },
        { label: 'Refuse', effect: 'Unrest in Catalonia +15 for a year; minorities −8.', fn: () => { Local.answer(c, r, 15); grp(c, 7, -8); } }] }; } },

  /* ------------------------------------------------ neighbours and diplomacy */
  { id: 'refugees', kind: 'diplomacy', w: c => nbs(c).some(n => enemiesOf(n).length) ? 0.6 : 0, cd: 365,
    make: c => { const n = nbs(c).find(x => enemiesOf(x).length); return { title: `Refugees from ${cname(n)}`, text: `People fleeing the war in ${cname(n)} reach our border.`,
      options: [{ label: 'Open the border', effect: `Relations with ${cname(n)} +10; costs 0.1% of GDP; nationalists −6, workers −3. Some refugees stay and settle near the border.`, fn: () => { Pol.addRel(c, n, 10); spend(c, 0.001); grp(c, 5, -6); grp(c, 2, -3); Local.refugees(c, n, 6); } },
        { label: 'Close the border', effect: `Relations with ${cname(n)} −10; nationalists +6.`, fn: () => { Pol.addRel(c, n, -10); grp(c, 5, 6); } }] }; } },
  { id: 'boats', kind: 'diplomacy', w: c => isA(c, MEDC) && month() >= 3 && month() <= 9 ? 0.35 : 0, cd: 365,
    make: c => ({ title: 'Boats in the sea', text: 'Overcrowded boats carrying migrants are drifting toward our coast. Some have already sunk.',
      options: [{ label: 'Rescue them and take them in', effect: 'Costs 0.04% of GDP; nationalists −6; relations with democracies +2.', fn: () => { spend(c, 0.0004); grp(c, 5, -6); demRel(c, 2); } },
        { label: 'Turn them back', effect: 'Nationalists +6; legitimacy −2; relations with democracies −3.', fn: () => { grp(c, 5, 6); G.pol[c].legit -= 2; demRel(c, -3); } }] }) },
  { id: 'incident', kind: 'war', w: c => nbs(c).some(n => Pol.rel(c, n) < -30 && !atWar(c, n)) ? 0.6 : 0, cd: 300, ai: c => rnd() < (Pol.fam(c) === 'nat' || G.pol[c].gov !== 'dem' ? 0.6 : 0.25) ? 0 : 1,
    make: c => { const n = nbs(c).filter(x => Pol.rel(c, x) < -30 && !atWar(c, x))[0]; return { title: `Border incident with ${cname(n)}`, text: `Soldiers exchanged fire on the border with ${cname(n)}. Both sides blame the other.`,
      options: [{ label: 'Escalate', effect: `Relations with ${cname(n)} −15; tension +3; war support +10, nationalists +5.`, fn: () => { Pol.addRel(c, n, -15); tense(3); G.so[c].warSup += 10; grp(c, 5, 5); } },
        { label: 'De-escalate', effect: `Relations with ${cname(n)} +5; nationalists −5.`, fn: () => { Pol.addRel(c, n, 5); grp(c, 5, -5); } }] }; } },
  { id: 'diaspora', kind: 'diplomacy', w: c => nbs(c).some(n => Pol.kinRegions(c, n).length) ? 0.25 : 0, cd: 365 * 2, ai: c => (Pol.fam(c) === 'nat' || G.pol[c].gov !== 'dem') && M.countries[c].hexes > 15 && rnd() < 0.5 ? 0 : 1,
    make: c => { const n = nbs(c).find(x => Pol.kinRegions(c, x).length); const kr = Pol.kinRegions(c, n)[0]; return { title: `Our people in ${M.regions[kr.r].n}`, text: `${culName(natCul(c))} speakers in ${M.regions[kr.r].n} (${cname(n)}) say they face discrimination and ask for our help.`,
      options: [{ label: 'Speak up for them', effect: 'Our claim on this region begins with step 1 of 5; nationalists +6.', fn: () => { Pol.startClaim(c, n, kr.r); Tell.say(c, [Tell.row(`Claim on ${M.regions[kr.r].n}`, 'none', 'step 1 of 5')]); grp(c, 5, 6); } },
        { label: 'Stay quiet', effect: 'Nationalists −4.', fn: () => { grp(c, 5, -4); } }] }; } },
  { id: 'cyber', kind: 'war', w: c => G.dip.tension > 50 ? 0.25 : 0.08, cd: 365 * 2,
    make: c => { const foe = rivalOf(c); return { title: 'Cyber attack', text: `Hospitals, banks and railways are hit by a cyber attack. Traces point toward ${foe >= 0 ? cname(foe) : 'a foreign state'}.`,
      options: [{ label: 'Blame them publicly', effect: foe >= 0 ? `Relations with ${cname(foe)} −15; war support +5.` : 'War support +5.', fn: () => { if (foe >= 0) Pol.addRel(c, foe, -15); G.so[c].warSup += 5; } },
        { label: 'Repair quietly and invest in defence', effect: 'Intelligence budget +0.05% of GDP; costs 0.05% of GDP once.', fn: () => { Tell.bud(c, 'intel', 0.05); spend(c, 0.0005); } }] }; } },
  { id: 'defector', kind: 'war', w: c => enemiesOf(c).some(e => G.so[e] && G.so[e].stab < 35) ? 0.4 : 0, cd: 365,
    make: c => { const e = enemiesOf(c).find(x => G.so[x] && G.so[x].stab < 35); return { title: `An officer from ${cname(e)} defects`, text: `A senior officer from ${cname(e)} crosses the lines with maps and plans.`,
      options: [{ label: 'Use the plans', effect: 'Our brigades gain 5 points of experience; theirs lose 15% of their organisation.', fn: () => { for (const u of G.units) { if (u.c === c) u.exp = Math.min(1, u.exp + 0.05); if (u.c === e) u.org *= 0.85; } } },
        { label: 'Parade him on television', effect: 'War support +8 at home; their stability −4.', fn: () => { G.so[c].warSup += 8; stab(e, -4); } }] }; } },
  { id: 'offerTrade', kind: 'diplomacy', playerOnly: true, w: c => { for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && Pol.rel(c, k) >= 20 && !hasTrade(c, k) && !sancEither(c, k) && !atWar(c, k)) return 0.7; return 0; }, cd: 120,
    make: c => { const ks = []; for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && Pol.rel(c, k) >= 20 && !hasTrade(c, k) && !sancEither(c, k) && !atWar(c, k)) ks.push(k); const k = pickOf(ks); return { title: `${cname(k)} proposes a trade agreement`, hex: M.countries[k].cap, text: `${cname(k)}'s government wants lower tariffs and simpler customs between our countries.`,
      options: [{ label: 'Accept', effect: 'A trade deal with them; relations +8.', fn: () => { G.dip.trade.push([k, c]); Tell.treaty(c, k, 'Trade deal'); Pol.addRel(c, k, 8); logMsg(`${cname(c)} and ${cname(k)} sign a trade agreement`, 'good'); } },
        { label: 'Decline', effect: 'Relations −4.', fn: () => Pol.addRel(c, k, -4) }] }; } },
  { id: 'offerNap', kind: 'diplomacy', playerOnly: true, w: c => nbs(c).some(k => Pol.rel(c, k) >= -10 && Pol.rel(c, k) <= 45 && !Pol.nap(c, k) && !Pol.allied(c, k) && !atWar(c, k)) ? 0.35 : 0, cd: 240,
    make: c => { const k = pickOf(nbs(c).filter(k => Pol.rel(c, k) >= -10 && Pol.rel(c, k) <= 45 && !Pol.nap(c, k) && !Pol.allied(c, k) && !atWar(c, k))); return { title: `${cname(k)} offers a non-aggression pact`, hex: M.countries[k].cap, text: `${cname(k)} proposes that neither country attacks the other for five years.`,
      options: [{ label: 'Sign it', effect: 'Five years of peace with them unless someone breaks their word; relations +5.', fn: () => { G.dip.nap.push([c, k, G.day + 365 * 5]); Tell.treaty(c, k, 'Non-aggression pact'); Pol.addRel(c, k, 5); logMsg(`${cname(c)} and ${cname(k)} sign a non-aggression pact`, 'good'); } },
        { label: 'Keep our hands free', effect: 'Relations −3.', fn: () => Pol.addRel(c, k, -3) }] }; } },
  { id: 'offerAlliance', kind: 'diplomacy', playerOnly: true, w: c => { for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && Pol.rel(c, k) >= 55 && !Pol.allied(c, k) && !atWar(c, k) && Pol.wouldAccept(k, c, 'alliance').ok) return 0.4; return 0; }, cd: 365,
    make: c => { const ks = []; for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && Pol.rel(c, k) >= 55 && !Pol.allied(c, k) && !atWar(c, k) && Pol.wouldAccept(k, c, 'alliance').ok) ks.push(k); const k = pickOf(ks); return { title: `${cname(k)} proposes an alliance`, hex: M.countries[k].cap, text: `${cname(k)} wants a defence alliance: each side helps the other if attacked.`,
      options: [{ label: 'Accept', effect: `If somebody attacks them, we are asked to join; staying out ends the alliance. ${Pol.pactWar(k)} Relations +10.`.replace('  ', ' '), fn: () => { G.dip.allies.push([c, k]); Tell.treaty(c, k, 'Alliance'); Pol.addRel(c, k, 10); logMsg(`${cname(c)} and ${cname(k)} form an alliance`, 'good'); } },
        { label: 'Decline', effect: 'Relations −8.', fn: () => Pol.addRel(c, k, -8) }] }; } },
  { id: 'demand', kind: 'war', playerOnly: true, w: c => nbs(c).some(k => Pol.rel(c, k) <= -20 && !atWar(c, k) && Pol.power(k) > Pol.power(c) * 1.4) ? 0.5 : 0, cd: 300,
    make: c => {
      const k = pickOf(nbs(c).filter(k => Pol.rel(c, k) <= -20 && !atWar(c, k) && Pol.power(k) > Pol.power(c) * 1.4));
      const sanc = G.dip.sanc.some(s => s[0] === c && s[1] === k);
      const aid = G.dip.aid.find(a => a.f === c && enemiesOf(k).includes(a.t));
      const what = sanc ? 'lift its sanctions' : aid ? `stop its aid to ${cname(aid.t)}` : 'pay compensation for a border shooting';
      const comply = () => { if (sanc) G.dip.sanc = G.dip.sanc.filter(s => !(s[0] === c && s[1] === k)); else if (aid) { G.dip.aid = G.dip.aid.filter(a => a !== aid); Pol.recompute(); } else spend(c, 0.0005); Pol.addRel(c, k, 12); G.pol[c].legit -= 5; grp(c, 5, -8); };
      return { title: `${cname(k)} makes demands`, kind: 'war', hex: M.countries[k].cap, text: `${cname(k)}, whose army is far larger than ours, demands that we ${what}. Its state media talk about "consequences".`,
        options: [{ label: 'Give in', effect: `Relations with ${cname(k)} +12; legitimacy −5; nationalists −8.`, fn: comply },
          { label: 'Refuse', effect: `Relations with ${cname(k)} −12; tension +3; nationalists +5.`, fn: () => { Pol.addRel(c, k, -12); tense(3); grp(c, 5, 5); } }] };
    } },
  { id: 'aidPlea', kind: 'diplomacy', playerOnly: true, w: c => { for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && enemiesOf(k).length && !atWar(c, k) && Pol.rel(c, k) >= 15 && !G.dip.aid.some(a => a.f === c && a.t === k) && !enemiesOf(k).includes(c)) return 0.5; return 0; }, cd: 300,
    make: c => { const ks = []; for (let k = 0; k < NC(); k++) if (k !== c && realC(k) && enemiesOf(k).length && !atWar(c, k) && Pol.rel(c, k) >= 15 && !G.dip.aid.some(a => a.f === c && a.t === k) && !enemiesOf(k).includes(c)) ks.push(k); const k = pickOf(ks); const foe = enemiesOf(k)[0];
      return { title: `${cname(k)} asks for help`, hex: M.countries[k].cap, text: `${cname(k)} is at war with ${cname(foe)} and asks us for money and weapons.`,
        options: [{ label: 'Send aid', effect: `0.1% of GDP a year; relations with ${cname(k)} +12, with ${cname(foe)} −8.`, fn: () => { G.dip.aid.push({ f: c, t: k, amt: Econ.aid(c) }); Pol.addRel(c, k, 12); for (const e of enemiesOf(k)) Pol.addRel(c, e, -8); Pol.recompute(); } },
          { label: 'Stay out of it', effect: `Relations with ${cname(k)} −6.`, fn: () => Pol.addRel(c, k, -6) }] }; } },
  { id: 'arms', kind: 'war', playerOnly: true, w: c => G.ec[c].equip < 1.25 ? (enemiesOf(c).length ? 0.6 : 0.15) : 0, cd: 365,
    make: c => { const cost = G.ec[c].gdp * 0.0004; return { title: 'An arms dealer calls', text: 'A trading company offers surplus shells and armoured vehicles from an army that is shrinking.',
      options: [{ label: `Buy (${money(cost)})`, effect: 'Equipment +6%. It wears off by one point a month.', fn: () => { const e = G.ec[c]; e.debt += cost; e.arms = Math.min(ARMS.max, (e.arms || 0) + 0.06); e.equip = Math.min(Econ.equipMax(e), e.equip + 0.06); } },
        { label: 'Decline', effect: 'No cost.', fn: () => { } }] }; } },
  { id: 'summit', kind: 'diplomacy', playerOnly: true, w: c => nbs(c).length >= 2 ? 0.25 : 0, cd: 365,
    make: c => { const host = pickOf(nbs(c).filter(k => !atWar(c, k))); if (host === undefined) return null; return { title: `Summit in ${hexName(M.countries[host].cap)}`, hex: M.countries[host].cap, text: `${cname(host)} invites the region's governments to talk about energy, borders and trade.`,
      options: [{ label: 'Attend', effect: 'Relations +4 with every neighbour at peace with us.', fn: () => { for (const k of nbs(c)) if (!atWar(c, k)) Pol.addRel(c, k, 4); } },
        { label: 'Send a junior minister', effect: `Relations with ${cname(host)} −3.`, fn: () => Pol.addRel(c, host, -3) }] }; } },
  { id: 'spycaught', kind: 'diplomacy', playerOnly: true, w: c => rivalOf(c) >= 0 ? (G.dip.tension > 45 ? 0.35 : 0.15) : 0, cd: 365,
    make: c => { const k = rivalOf(c); return { title: `A spy for ${cname(k)}`, text: `Police arrest an official who passed military plans to ${cname(k)}.`,
      options: [{ label: 'Expel their diplomats', effect: `Relations with ${cname(k)} −12; intelligence budget +0.02% of GDP.`, fn: () => { Pol.addRel(c, k, -12); Tell.bud(c, 'intel', 0.02); } },
        { label: 'Trade him back quietly', effect: `Relations with ${cname(k)} +3.`, fn: () => Pol.addRel(c, k, 3) }] }; } },
  { id: 'derby', kind: 'diplomacy', w: c => nbs(c).some(k => Pol.rel(c, k) < 20) ? 0.12 : 0, cd: 365 * 2,
    make: c => { const k = pickOf(nbs(c).filter(k => Pol.rel(c, k) < 20)); return { title: `Football riot with ${cname(k)} fans`, text: `A match against ${cname(k)} ended in fights between fans, and pictures are everywhere.`,
      options: [{ label: 'Blame their fans', effect: `Relations with ${cname(k)} −6; nationalists +4.`, fn: () => { Pol.addRel(c, k, -6); grp(c, 5, 4); } },
        { label: 'Calm things down', effect: `Relations with ${cname(k)} +3; nationalists −2.`, fn: () => { Pol.addRel(c, k, 3); grp(c, 5, -2); } }] }; } },
  { id: 'cyprus', kind: 'diplomacy', w: c => isA(c, ['TUR', 'GRC', 'CYP', 'CYN']) ? 0.2 : 0, cd: 365 * 3,
    make: c => { const other = { TUR: 'GRC', GRC: 'TUR', CYP: 'CYN', CYN: 'CYP' }[a3(c)]; const o = cidx(other); return { title: 'Talks on Cyprus', text: 'Mediators propose new talks on reuniting Cyprus.',
      options: [{ label: 'Join the talks', effect: `Relations with ${cname(o)} +8; nationalists −6.`, fn: () => { Pol.addRel(c, o, 8); grp(c, 5, -6); } },
        { label: 'Reject them', effect: `Relations with ${cname(o)} −5; nationalists +5.`, fn: () => { Pol.addRel(c, o, -5); grp(c, 5, 5); } }] }; } },
  { id: 'aegean', kind: 'war', w: c => isA(c, ['TUR', 'GRC']) ? 0.25 : 0, cd: 365 * 2,
    make: c => { const o = cidx(a3(c) === 'TUR' ? 'GRC' : 'TUR'); return { title: 'Clash near the islets', text: `Coast guard boats from ${cname(c)} and ${cname(o)} rammed each other near disputed islets in the Aegean.`,
      options: [{ label: 'Send more ships', effect: `Relations with ${cname(o)} −8; nationalists +5; tension +1.`, fn: () => { Pol.addRel(c, o, -8); grp(c, 5, 5); tense(1); } },
        { label: 'Call the hotline', effect: `Relations with ${cname(o)} +2; nationalists −3.`, fn: () => { Pol.addRel(c, o, 2); grp(c, 5, -3); } }] }; } },
  { id: 'belarus', kind: 'diplomacy', w: c => isA(c, ['POL', 'LTU', 'LVA']) && nbs(c).includes(cidx('BLR')) ? 0.3 : 0, cd: 365 * 2,
    make: c => ({ title: 'Migrants pushed to the border', text: 'Belarusian guards are pushing groups of migrants across our border at night.',
      options: [{ label: 'Build a fence', effect: 'Costs 0.08% of GDP; nationalists +5; relations with Belarus −6.', fn: () => { spend(c, 0.0008); grp(c, 5, 5); Pol.addRel(c, cidx('BLR'), -6); } },
        { label: 'Let them in and process them', effect: 'Nationalists −6; relations with democracies +2.', fn: () => { grp(c, 5, -6); demRel(c, 2); } }] }) },
  { id: 'nkosovo', kind: 'war', w: c => isA(c, ['SRB', 'KOS']) ? 0.25 : 0, cd: 365 * 2,
    make: c => { const o = cidx(a3(c) === 'SRB' ? 'KOS' : 'SRB'); return { title: 'Clashes in North Kosovo', text: 'Police and local Serbs clash over car number plates and town halls in North Kosovo.',
      options: [{ label: a3(c) === 'SRB' ? 'Back the local Serbs' : 'Send more police', effect: `Relations with ${cname(o)} −10; nationalists +6.`, fn: () => { Pol.addRel(c, o, -10); grp(c, 5, 6); } },
        { label: 'Call for calm', effect: `Relations with ${cname(o)} +4; nationalists −4.`, fn: () => { Pol.addRel(c, o, 4); grp(c, 5, -4); } }] }; } },
  { id: 'transnistria', kind: 'diplomacy', w: c => a3(c) === 'MDA' ? 0.25 : 0, cd: 365 * 2,
    make: c => { const t = cidx('PMR'), ru = cidx('RUS'); return { title: 'Talks on Transnistria', text: 'Mediators offer a new round of talks on Transnistria.',
      options: [{ label: 'Offer wide autonomy', effect: 'Relations with Transnistria +10; nationalists −4.', fn: () => { if (t >= 0) Pol.addRel(c, t, 10); grp(c, 5, -4); } },
        { label: 'Demand Russian troops leave', effect: 'Relations with Russia −8; nationalists +4.', fn: () => { if (ru >= 0) Pol.addRel(c, ru, -8); grp(c, 5, 4); } }] }; } },

  /* ------------------------------------------------ the whole world (monthly roll, shown to the player) */
  { id: 'energy', kind: 'economy', global: true, w: c => G.wars.some(w => ['RUS', 'NOR', 'AZE'].includes(a3(w.a)) || ['RUS', 'NOR', 'AZE'].includes(a3(w.b))) ? 0.5 : 0.08, cd: 365 * 2,
    make: c => ({ title: 'Energy prices jump', text: 'Gas and oil prices jump as supply routes are disrupted.',
      options: [{ label: 'Subsidise household bills', effect: 'Costs 1% of GDP; stability +2.', fn: () => { spend(c, 0.01); stab(c, 2); } },
        { label: 'Let prices rise', effect: 'Inflation +2 points; workers −8.', fn: () => { G.ec[c].infl += 2; grp(c, 2, -8); } }], pre: () => { G.world.ePrice = Math.min(2.5, G.world.ePrice + 0.4); } }) },
  { id: 'glut', kind: 'economy', global: true, w: () => G.world.ePrice > 1.15 ? 0.3 : 0, cd: 365 * 2,
    make: c => ({ title: 'Oil prices fall', text: 'New supply and a weak economy push oil and gas prices down.',
      options: [{ label: 'Good news for importers', effect: 'Energy prices −0.3. Exporters earn less.', fn: () => { } }], pre: () => { G.world.ePrice = Math.max(0.7, G.world.ePrice - 0.3); } }) },
  { id: 'pipeline', kind: 'story', global: true, w: () => 0.15, cd: 365 * 4,
    make: c => ({ title: 'Another pipeline is cut', text: 'A gas pipeline is damaged on the seabed. Nobody claims responsibility. Suspicions about 2025 return.',
      options: [{ label: 'Demand an investigation', effect: 'World tension +4; our investigation of 2025 advances 10%.', fn: () => { tense(4); const m = G.dip.mystery; m.prog[c] = (m.prog[c] || 0) + 10; } },
        { label: 'Stay calm', effect: 'No effect.', fn: () => { } }], pre: () => { G.world.ePrice = Math.min(2.5, G.world.ePrice + 0.2); } }) },
  { id: 'tradeUnion', kind: 'diplomacy', global: true, oncePerGame: true, w: () => G.dip.blocs.filter(b => b.kind === 'union').length === 0 && G.day > 90 ? 0.6 : 0, cd: 365 * 30,
    make: c => { const founders = ['DEU', 'FRA', 'NLD', 'BEL', 'LUX', 'AUT'].map(cidx).filter(x => x >= 0 && !enemiesOf(x).length && x !== G.player); if (founders.length < 3) return null; return { title: 'A new trade union in Europe', text: `${founders.map(cname).join(', ')} found a new economic union to rebuild the single market the EU left behind. Members trade more easily.`,
      options: [{ label: 'We take note', effect: 'You can ask to join in Diplomacy.', fn: () => { G.dip.blocs.push({ id: 3, name: 'Western European Economic Union', kind: 'union', members: founders }); logMsg('A Western European Economic Union is founded', 'info'); } }] }; } },
];
const EVI = {}; for (const E of EVENTS) EVI[E.id] = E;

const Events = {
  init() { G.ev = { cd: {}, once: {}, next: 8 + Math.floor(rnd() * 8) }; },
  ensure() { if (!G.ev) this.init(); if (G.ev.next == null) G.ev.next = G.day + 5 + Math.floor(rnd() * 10); },
  eligible(c, ai) {
    const out = [];
    for (const E of EVENTS) {
      if (E.global || (ai && E.playerOnly)) continue;
      const key = E.id + ':' + c;
      if ((G.ev.cd[key] ?? -1e9) > G.day) continue;
      let w = 0; try { w = E.w(c) || 0; } catch (e) { w = 0; }
      if (w > 0) out.push([E, w, key]);
    }
    return out;
  },
  pick(list) { let t = 0; for (const x of list) t += x[1]; let r = rnd() * t; for (const x of list) { r -= x[1]; if (r <= 0) return x; } return list[list.length - 1]; },
  // A card from this list can be made again from its event, the country and the random number just before it was made: ev.src.
  // Both functions change nothing in the game. again: the same card with working buttons, or null
  again(src) {
    const [id, c, seed] = src, E = EVENTS.find(x => x.id === id), keep = G.seed; let ev = null; if (!E) return null;
    G.seed = seed; try { ev = E.make(c); } catch (e) { } G.seed = keep;
    if (ev) { ev.kind = ev.kind || E.kind; ev.src = src; } return ev || null;
  },
  // for a save while the card is open or waiting: its source, or null when it would not come out the same from the game as it is now
  source(ev) {
    const face = e => JSON.stringify([e.title, e.text, e.html, e.hex, e.list, e.options.map(o => [o.label, o.effect])]), x = ev.src ? this.again(ev.src) : null;
    return x && face(x) === face(ev) ? ev.src : null;
  },
  fire(c, E, key) {
    const src = [E.id, c, G.seed]; let ev; try { ev = E.make(c); } catch (e) { console.error('event', E.id, e); return false; }
    if (!ev) return false;
    G.ev.cd[key] = G.day + E.cd; if (E.oncePerGame) G.ev.once[E.id] = 1;
    if (ev.pre) ev.pre();
    ev.kind = ev.kind || E.kind; ev.src = src;
    if (c === G.player) { UI.eventCard(ev); return true; }
    const k = E.ai ? E.ai(c) : rnd() < 0.6 ? 0 : 1;
    try { ev.options[Math.min(k, ev.options.length - 1)].fn(); } catch (e) { }
    if (E.news && (Pol.neighbours(G.player).includes(c) || G.ec[c].gdp > 400 || E.id === 'quake')) logMsg(`${cname(c)}: ${ev.title}`, 'info', ev.hex ?? M.countries[c].cap);
    return true;
  },
  // the player's own decisions: one every three to six weeks
  daily() {
    this.ensure();
    if (G.over || G.day < G.ev.next) return;
    const P = G.player; let list = this.eligible(P, false);
    for (let tries = 0; tries < 5 && list.length; tries++) {
      const x = this.pick(list);
      if (this.fire(P, x[0], x[2])) break;
      list = list.filter(y => y !== x);
    }
    G.ev.next = G.day + 20 + Math.floor(rnd() * 25);
  },
  monthly() {
    this.ensure();
    // AI countries meet their own events now and then
    for (let c = 0; c < NC(); c++) {
      if (c === G.player || !G.ec[c] || !G.so[c] || M.countries[c].dyn) continue;
      if (rnd() > 0.1) continue;
      if (!M.playable.some(h => G.ctrl[h] === c)) continue;
      const list = this.eligible(c, true); if (!list.length) continue;
      const x = this.pick(list); this.fire(c, x[0], x[2]);
    }
    // events for the whole of Europe, shown to the player
    if (G.over) return;
    for (const E of EVENTS) {
      if (!E.global) continue;
      if ((G.ev.cd[E.id] ?? -1e9) > G.day || (E.oncePerGame && G.ev.once[E.id])) continue;
      let w = 0; try { w = E.w(G.player) || 0; } catch (e) { w = 0; }
      if (w && rnd() < w * 0.15) { this.fire(G.player, E, E.id); break; }
    }
  },
};
