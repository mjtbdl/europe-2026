/* Europe 2026 — economy: output, budget, debt, trade, programmes, national plans, research, mercenaries */
'use strict';

const PLANS = {
  industry:  { n: 'Industrialisation', d: 'Growth +0.6 points, industry programmes 20% cheaper', down: 'farmers −8, food −5%', g: [0, 10, 0, -8, 0, 0, 0, 0] },
  military:  { n: 'Military build-up', d: 'Training a third faster, upkeep −15%, armed forces +12', down: 'workers −6, relations with neighbours −5', g: [12, 0, -6, 0, 0, 5, 0, 0] },
  infra:     { n: 'Infrastructure', d: 'Output +3%, supply reach +10%', down: 'costs 0.5% of GDP a year', g: [0, 4, 2, 2, 0, 0, 0, 0] },
  education: { n: 'Education and science', d: 'Research +25%, growth +0.4 points from year 4', down: 'armed forces −5, business −3', g: [-5, -3, 0, 0, 0, 0, 10, 0] },
  energy:    { n: 'Energy independence', d: 'Own energy +12% of our demand', down: 'costs 0.4% of GDP a year; relations with the three largest energy sellers −5', g: [0, 3, 0, 0, 0, 3, 0, 0] },
  rural:     { n: 'Rural development', d: 'Food +15%, farmers +12', down: 'business −6', g: [0, -6, 0, 12, 3, 0, 0, 0] },
  tourism:   { n: 'Tourism and services', d: 'Tourism income +20%', down: 'tourism halves in war or emergency', g: [0, 4, 2, 0, -3, 0, 3, 0] },
  welfare:   { n: 'Welfare', d: 'Stability +6, workers +12', down: 'costs 1% of GDP a year, business −8', g: [0, -8, 12, 3, 0, 0, 2, 3] },
  unity:     { n: 'National unity', d: 'Integration twice as fast, unrest target −8, minorities +12', down: 'nationalists −10', g: [0, 0, 0, 0, 0, -10, 2, 12] },
  kin:       { n: 'Kin outreach', d: 'Claims take 40% less time', down: 'relations with neighbours −10', g: [3, 0, 0, 0, 3, 10, -3, -5] },
  fiscal:    { n: 'Fiscal discipline', d: 'Interest −1 point, spending −1% of GDP', down: 'growth −0.5 points, workers −10', g: [0, 6, -10, -3, 0, 0, 2, 0] },
};
const PROG = {
  industry: { n: 'Industry', fit: h => (M.terrain[h] === 5 ? 1 : 0.2) + resAt(h, 0) * 0.3 + resAt(h, 1) * 0.3 + resAt(h, 2) * 0.3 },
  infra:    { n: 'Infrastructure', fit: h => 1 },
  farm:     { n: 'Agriculture', fit: h => M.food[h] > 0 ? Math.min(1.2, M.food[h] * 50 + 0.2) : 0.05 },
  tourism:  { n: 'Tourism', fit: h => M.tour[h] > 0 ? 1 : 0.1 },
  energy:   { n: 'Energy', fit: h => 0 },   // power plants: own energy instead of output, see applyProg
};
const PROJECTS = {
  fort: { n: 'Fortified line', d: 'Defenders in this hex get +40%', cost: 0.0004, def: 1.4 },
  port: { n: 'Port', d: 'Brigades can sail from here', cost: 0.0006 },
  mine: { n: 'Mine expansion', d: 'More output from the resources of this hex', cost: 0.0008 },
  univ: { n: 'University', d: 'Research +2%, output of the hex +5%', cost: 0.0006 },
};
// how well a hex suits a programme, 0 to 1: it sets the price and the gain
function progFit(type, h) { return Math.min(1, PROG[type].fit(h)); }
const EQUIP = 1.1;            // the most equipment that money alone buys, see equipMax()
const PROGS = 3, UNIS = 10;   // programmes at the same time; universities in a country
const TECH = [
  { id: 'inf1', tree: 'mil', n: 'Body armour and night vision', y: 2026, cost: 300, fx: { infD: 0.15 } },
  { id: 'inf2', tree: 'mil', n: 'Networked infantry', y: 2030, cost: 700, req: 'inf1', fx: { infA: 0.15, infD: 0.15 } },
  { id: 'inf3', tree: 'mil', n: 'Powered infantry equipment', y: 2040, cost: 1400, req: 'inf2', fx: { infA: 0.2, infD: 0.2 } },
  { id: 'arm1', tree: 'mil', n: 'Modernised tanks', y: 2026, cost: 300, fx: { armA: 0.1 } },
  { id: 'arm2', tree: 'mil', n: 'Active protection systems', y: 2029, cost: 700, req: 'arm1', fx: { armA: 0.15, armD: 0.15 } },
  { id: 'arm3', tree: 'mil', n: 'Next-generation tanks', y: 2036, cost: 1400, req: 'arm2', fx: { armA: 0.2, armD: 0.1 } },
  { id: 'art1', tree: 'mil', n: 'Precision shells', y: 2026, cost: 300, fx: { artA: 0.15 } },
  { id: 'art2', tree: 'mil', n: 'Counter-battery radar', y: 2030, cost: 700, req: 'art1', fx: { artA: 0.1, allD: 0.05 } },
  { id: 'art3', tree: 'mil', n: 'Long-range fires', y: 2035, cost: 1400, req: 'art2', fx: { artA: 0.2 } },
  { id: 'log1', tree: 'mil', n: 'Supply efficiency', y: 2026, cost: 300, fx: { supply: 0.15 } },
  { id: 'log2', tree: 'mil', n: 'Rapid reinforcement', y: 2030, cost: 700, req: 'log1', fx: { reinf: 0.5 } },
  { id: 'log3', tree: 'mil', n: 'Sea lift', d: 'Sea transport 30% cheaper and faster', y: 2028, cost: 500, req: 'log1', fx: { sea: 0.3 } },
  { id: 'docM', tree: 'mil', n: 'Doctrine: mobile warfare', y: 2027, cost: 500, doc: true, fx: { mobA: 0.12, mobS: 0.2 } },
  { id: 'docD', tree: 'mil', n: 'Doctrine: defence in depth', y: 2027, cost: 500, doc: true, fx: { allD: 0.1, ent: 0.2 } },
  { id: 'docS', tree: 'mil', n: 'Doctrine: mass mobilisation', y: 2027, cost: 500, doc: true, fx: { train: 0.25, mp: 0.25 } },
  { id: 'rec1', tree: 'mil', n: 'Recon and electronic warfare', y: 2027, cost: 400, fx: { allA: 0.05, fog: 1 } },
  { id: 'rec2', tree: 'mil', n: 'Electronic dominance', y: 2032, cost: 900, req: 'rec1', fx: { allA: 0.08, allD: 0.05 } },
  { id: 'ind1', tree: 'eco', n: 'Automation', y: 2027, cost: 400, fx: { out: 0.04 } },
  { id: 'ind2', tree: 'eco', n: 'Advanced manufacturing', y: 2033, cost: 900, req: 'ind1', fx: { out: 0.06 } },
  { id: 'en1', tree: 'eco', n: 'Energy efficiency', y: 2026, cost: 300, fx: { eDem: -0.1 } },
  { id: 'en2', tree: 'eco', n: 'Renewables', y: 2028, cost: 600, req: 'en1', fx: { eDom: 0.15 } },
  { id: 'en3', tree: 'eco', n: 'New nuclear power', y: 2032, cost: 1100, req: 'en2', fx: { eDom: 0.2 } },
  { id: 'agr1', tree: 'eco', n: 'Higher crop yields', y: 2026, cost: 300, fx: { food: 0.1 } },
  { id: 'inf_r', tree: 'eco', n: 'Modern roads and rail', y: 2027, cost: 500, fx: { out: 0.02, supply: 0.1 } },
  { id: 'fin1', tree: 'eco', n: 'Tax efficiency', y: 2026, cost: 300, fx: { tax: 0.05 } },
  { id: 'fin2', tree: 'eco', n: 'Digital finance', y: 2030, cost: 700, req: 'fin1', fx: { rate: -1 } },
  { id: 'edu1', tree: 'eco', n: 'Research universities', y: 2026, cost: 300, fx: { res: 0.1 } },
  { id: 'edu2', tree: 'eco', n: 'Professional training', d: 'New soldiers start with 25% experience', y: 2029, cost: 600, req: 'edu1', fx: { exp: 0.25 } },
];
// what a technology changes, in words. fog has no number
const TECHFX = { infA: 'Infantry attack', infD: 'Infantry defence', armA: 'Tank attack', armD: 'Tank defence', artA: 'Artillery attack', allA: 'Attack', allD: 'Defence', supply: 'Supply reach', reinf: 'Replacements', mobA: 'Attack on the move', mobS: 'Speed', ent: 'Digging in', train: 'Training speed', mp: 'Men', out: 'Output', eDem: 'Energy we need', eDom: 'Own energy', food: 'Food', tax: 'Tax income', rate: 'Interest rate, points', res: 'Research', exp: 'New brigades, experience', sea: 'Ships, cheaper and faster' };
const TECHI = Object.fromEntries(TECH.map(t => [t.id, t]));
function resAt(h, k) { return M.res[h * M.resNames.length + k] / 10; }
const _fx = [];
function techFx(c, key) {
  const e = G.ec && G.ec[c]; if (!e) return 0;
  // added up once, and again when the country has a new technology
  let x = _fx[c]; if (!x || x.a !== e.tech || x.n !== e.tech.length) x = _fx[c] = { a: e.tech, n: e.tech.length, v: {} };
  let v = x.v[key]; if (v !== undefined) return v;
  v = 0; for (const id of e.tech) { const t = TECHI[id]; if (t && t.fx[key]) v += t.fx[key]; } return (x.v[key] = v);
}
function hasPlan(c, k) { const e = G.ec[c]; return e && e.plans.some(p => p.t === k); }
function planRamp(c, k) { const e = G.ec[c]; const p = e && e.plans.find(p => p.t === k); if (!p) return 0; return Math.min(1, (G.day - p.start) / 720); }
// twelve monthly outputs that end at y after a year of growth g. back: how many months ago the first one was
function pastYear(y, g, back) { return Array.from({ length: 12 }, (_, k) => +(y * Math.pow(1 + Math.max(-90, g || 0) / 100, (k - back) / 12)).toPrecision(6)); }
function yearNow() { return dateOf(G.day).getUTCFullYear(); }

// the share of its possible output that a hex gives to c, who holds it: integration, unrest, fighting and people who left
// integ: another integration, for a forecast (as if it were ours)
function hexEff(h, c, integ = -1) {
  let eff = integ >= 0 ? 0.4 + 0.6 * integ / 100 : G.owner[h] === c ? (0.4 + 0.6 * G.integ[h] / 100) : 0.25;
  if (G.unrest) { const un = G.unrest[h]; eff *= 1 - un / 220; if (un >= 60) eff *= un >= 75 ? 0.85 : 0.92; }
  return battles.has(h) ? eff * 0.4 : eff;
}
function hexPeople(h) { return M.pop[h] > 0 ? Math.min(1.2, G.pop[h] / M.pop[h]) : 1; }

const Econ = {
  init() {
    G.ec = []; G.hm = new Float32Array(M.N).fill(1); G.fort = new Uint8Array(M.N); G.pop = Float32Array.from(M.pop);
    G.world = { ePrice: 1.3, fPrice: 1.0 };
    for (let c = 0; c < NC(); c++) this.initCountry(c);
    // first pass of output so the starting GDP is the real one
    this.monthly(true);
  },
  initCountry(c, share) {
    const w = M.countries[c].w;
    const gdp = w.gdp * (share ?? 1);
    const brig = G.units ? upkWeight(c) : 0;
    const mil = w.mil, edu = w.a3 === 'TUR' ? 3.5 : 4.5, infra = 2.5, intel = 0.15;
    const rate = w.rate;
    const deficit0 = w.a3 === 'UKR' ? 22 : 2.5, before = mil + edu + infra + intel - deficit0;
    G.ec[c] = {
      gdp, gdp0: gdp, prod: 1, debt: gdp * w.debt / 100, tax: w.rev, tax0: w.rev, mil, mil0: mil, wel: 0, wel0: 0, edu, edu0: edu, infra, intel,
      infl: w.inf, gro: w.gro, rate, rating: 'BBB', print: false, bankrupt: 0, progs: [], plans: [], tech: [], research: null, rp: 0, doc: null,
      merc: 0, mercYear: 0, equip: 1, upk: Math.max(0.01, gdp * mil / 100 * 0.55 / Math.max(1, brig)), trade0: null, eBal: 0, fBal: 0, trade: 0,
      last: {}, aidIn: 0, sanctioned: 0,
    };
    // welfare gets what is left over, after the same interest as in every monthly round
    { const e = G.ec[c]; e.wel = e.wel0 = Math.max(6, w.rev - before - w.debt / 100 * this.rate(c, e)); }
    // a state born in play works with the land, prices and brigade costs of the one it left
    const par = M.countries[c].dyn ? G.ec[M.countries[c].parent] : null;
    if (par) { const e = G.ec[c]; e.cal = par.cal; e.prod = par.prod; e.upk = par.upk; e.equip = Math.min(1, par.equip || 1); e.infl = par.infl; e.fresh = 1; }
  },
  // monthly economy for every country
  monthly(first) {
    const nC = NC();
    const accO = new Float64Array(nC), accT = new Float64Array(nC), allO = new Float64Array(nC), allT = new Float64Array(nC), accE = new Float64Array(nC), accF = new Float64Array(nC);
    const keep = lossMap();   // short losses and damage
    for (const h of M.playable) {
      const c = G.ctrl[h]; if (c >= nC) continue;
      const eff = hexEff(h, c), popF = hexPeople(h), k = keep ? keep[h] : 1;
      const hm = G.hm[h], o = M.out[h] * hm * eff * popF, t = M.tour[h] * hm * eff * popF;
      accO[c] += o * k; allO[c] += o;
      accT[c] += t * k; allT[c] += t;
      accE[c] += M.energy[h] * eff * Math.max(1, hm);
      accF[c] += M.food[h] * hm * eff;
    }
    // aid: what the one pays the other gets
    for (const e of G.ec) if (e) e.aidIn = e.aidOut = 0;
    if (G.dip) for (const a of G.dip.aid) if (G.ec[a.f] && G.ec[a.t]) { G.ec[a.f].aidOut += a.amt; G.ec[a.t].aidIn += a.amt; }
    for (let c = 0; c < nC; c++) this.country(c, accO[c], accT[c], accE[c], accF[c], first, allO[c], allT[c]);
    // world food price: 5% less food in the world than on day 1 makes it 15% dearer over time
    let made = 0, need = 0; for (const e of G.ec) if (e) { made += e.fS || 0; need += e.fD || 0; }
    const r = made / Math.max(0.01, need);
    if (first || !G.world.f0) G.world.f0 = r;
    else G.world.fPrice += (Math.max(0.6, Math.min(2.5, 1 - 3 * (r / G.world.f0 - 1))) - G.world.fPrice) * 0.15;
    if (!first) {
      // world energy price: shocks fade toward normal
      G.world.ePrice += (1.0 - G.world.ePrice) * 0.03;
    }
  },
  // interest in percent a year: dearer with a high debt, in war and after a bankruptcy. The part for the debt ends at 10 points,
  // or a state that has lost its land would owe without end
  rate(c, e = G.ec[c]) { return Math.max(0.5, e.rate + techFx(c, 'rate') - planRamp(c, 'fiscal') + Math.min(10, Math.max(0, e.debt / e.gdp - 0.9) * 5) + (e.bankrupt > 0 ? 6 : 0) + (enemiesOf(c).length ? 1.5 : 0)); },
  // aid to one country: 0.1% of the giver's GDP a year, the same for everybody. country() takes it from the giver
  aid(c) { return +(G.ec[c].gdp * 0.001).toPrecision(4); },
  // yearly growth of productivity in percent: how output moves when nothing else happens
  trend(c, e = G.ec[c]) {
    let g = e.gro;
    g -= Math.max(0, e.tax - e.tax0) * 0.15 - Math.max(0, e.tax0 - e.tax) * 0.08;
    g -= Math.max(0, e.infl - 10) * 0.08;
    if (enemiesOf(c).length) g -= 1.5;
    if (planRamp(c, 'fiscal') > 0) g -= 0.5;
    g += 0.6 * planRamp(c, 'industry');
    { const p = e.plans.find(x => x.t === 'education'); if (p) g += 0.4 * Math.max(0, Math.min(1, (G.day - p.start - 720) / 720)); }   // from year 3, in full from year 4
    g += (e.infra - 2.5) * 0.2 + (e.edu - e.edu0) * 0.1;
    g -= (e.sanctioned || 0) * 3;
    if (typeof Econ2 !== 'undefined') g += Econ2.growthAdj(c, e);
    return g;
  },
  // ---- more parts of the monthly round. Like rate() and trend() they only read and answer, so a forecast can ask them with a changed copy of e
  energyNeed(c, e = G.ec[c]) { return (M.countries[c].w.meta || { eDemand: 1 }).eDemand * Math.pow(Math.max(0.2, e.gdp / e.gdp0), 0.85) * (1 + techFx(c, 'eDem')); },
  energyOwn(c, e = G.ec[c]) { const m = M.countries[c].w.meta || { eDemand: 1, eDomestic: 0 }; return m.eDomestic + m.eDemand * (techFx(c, 'eDom') + 0.12 * planRamp(c, 'energy') + (e.eBoost || 0)); },   // without the mines. eBoost: power plants built, as a share of our demand
  foodMul(c) { return 1 + techFx(c, 'food') + 0.15 * planRamp(c, 'rural') - 0.05 * planRamp(c, 'industry'); },
  // the budget of a year in $bn. army: { brigs, mercs } of armyCost()
  budget(c, e = G.ec[c], army = this.armyCost(c)) {
    const Y = e.gdp, so = G.so && G.so[c];
    const revenue = Y * e.tax / 100 * (1 + techFx(c, 'tax')) * (so && so.ohal > 0 ? 0.95 : 1);
    const upkeepNeed = army.brigs * e.upk * (1 - 0.15 * planRamp(c, 'military')) + army.mercs * e.upk * 2, milSpend = Y * e.mil / 100;
    let progCost = 0; for (const p of e.progs) if (p.left > 0) progCost += p.cost;
    const planCost = Y * (0.005 * (hasPlan(c, 'infra') ? 1 : 0) + 0.004 * (hasPlan(c, 'energy') ? 1 : 0) + 0.01 * (hasPlan(c, 'welfare') ? 1 : 0) - 0.01 * planRamp(c, 'fiscal'));
    const rate = this.rate(c, e), interest = Math.max(0, e.debt) * rate / 100;   // debt below zero is the state reserve: no interest
    const extra = e.base > 0 ? Y * 0.001 : 0, aidOut = e.aidOut || 0;   // extra: the old alliance base
    const spend = milSpend + Y * (e.wel + e.edu + e.infra + e.intel) / 100 + progCost + planCost + interest + extra + aidOut;
    const printed = e.print ? Y * 0.04 : 0, aid = e.aidIn || 0, balance = revenue + aid + printed - spend;
    return { revenue, spend, interest, milSpend, upkeepNeed, progCost, planCost, extra, balance, aid, aidOut, printed, rate };
  },
  // tanks cost more to keep than infantry
  armyCost(c) { let brigs = 0, mercs = 0; for (const u of G.units) if (u.c === c) { brigs += TYPES[u.t].upk; if (u.merc) mercs++; } return { brigs, mercs }; },
  // equipment that a military budget pays for in the long run; every month a tenth of the way
  equipTarget(milSpend, need) { const r = milSpend / Math.max(0.001, need); return milSpend >= need ? Math.min(EQUIP, 0.95 + 0.15 * (r - 1)) : r; },
  equipMore(e) { return (e.lineEq || 0) + (e.base > 0 ? 0.05 : 0) + (e.arms || 0); },   // above that: our own production, the old alliance base, and the arms economy of a total war
  equipMax(e) { return EQUIP + this.equipMore(e); },   // the one limit of equipment, for everything that changes it
  SANC: { out: 0.1, trade: 0.6 }, ABROAD: 0.5,   // what sanctions of the full weight take from output and from foreign trade; how much of the trade balance counts as output
  // energy, food, sanctions and foreign trade of c with these harvests: for the monthly round, and for a forecast with a copy of e
  trading(c, e, eProd, fProd) {
    const m = M.countries[c].w.meta || { fDemand: 1 }, eBal = eProd + this.energyOwn(c, e) - this.energyNeed(c, e), sanctioned = G.dip ? Pol.sanctionWeight(c) : 0;
    const fD = m.fDemand * (G.popTotal && G.popTotal[c] > 0 ? G.popTotal[c] / Math.max(1, M.countries[c].pop) : 1), fS = fProd * this.foodMul(c), fBal = fS - fD;   // a state born this month has no count yet
    const t = eBal * 0.16 * G.world.ePrice + fBal * 0.25 * G.world.fPrice; return { eBal, fS, fD, fBal, sanctioned, trade: t - Math.abs(t) * sanctioned * this.SANC.trade };
  },
  total: (e, x, o, t) => ((o + t * x.tourMul) * x.mul + (e.trade - e.trade0) * Econ.ABROAD) * x.hit,   // output before the measure of the map. x: outMul, o and t: what the hexes give
  // Output of c on the next 1st when nothing else happens: unrest goes its way until then, and the round counts with the wars, sanctions, trade and losses
  // of now. Asked before and after a deed, the difference is what the deed brings by that day. Changes nothing
  nextGdp(c) {
    const day = this.first(), land = ctrlHexes(c), e = { ...G.ec[c] }; let v = e.gdp; if (!land.length || e.trade0 == null) return v;
    const round = () => {
      const keep = lossMap(); let o = 0, t = 0, en = 0, f = 0;
      for (const h of land) { const a = hexEff(h, c), w = G.hm[h] * a, k = hexPeople(h) * (keep ? keep[h] : 1); o += M.out[h] * w * k; t += M.tour[h] * w * k; en += M.energy[h] * a * Math.max(1, G.hm[h]); f += M.food[h] * w; }
      Object.assign(e, this.trading(c, e, en, f)); v = this.total(e, this.outMul(c, e), o, t) * (e.cal || 1) * (e.bankrupt > 0 ? 0.9 : 1) * Timed.country(c);
    };
    Soc.ahead(c, land, day, day % 5 ? { [day]: round } : {}, d => { if (d === day) round(); }); return v;   // on such a day unrest moves first
  },
  // points of inflation a month
  inflStep(c, e = G.ec[c], eDem = this.energyNeed(c, e)) {
    const target = Math.max(2, e.infl0 ?? M.countries[c].w.inf);
    let dInf = (Math.min(target, 4) - e.infl) * 0.04;
    if (e.print) dInf += 1.2;
    if (enemiesOf(c).length) dInf += 0.15;
    if (e.eBal < 0) dInf += Math.min(0.3, -e.eBal / eDem * 0.3) * (G.world.ePrice - 1);
    if (e.fBal < 0) dInf += Math.min(0.3, -e.fBal / Math.max(0.01, e.fD) * 0.3) * (G.world.fPrice - 1);
    return dInf;
  },
  // research points a month
  researchRate(c, e = G.ec[c]) {
    const root = Math.sqrt(Math.max(0.1, e.gdp));   // small countries get a helping hand, from Türkiye's size on it makes no difference
    return Math.max(root, 15 + 0.625 * root) * (e.edu / 4) * (typeof Parties !== 'undefined' && Parties.has(c, 'Technocrat') ? 1.05 : 1) * (1 + techFx(c, 'res') + 0.25 * planRamp(c, 'education') + 0.02 * (e.univ || 0) + (G.boost && G.boost[c] && G.boost[c].res > G.day ? 0.2 : 0));
  },
  /* ---- Forecasts. They ask the parts of the monthly round and change nothing. Always: now, then (after), day (when it is reached).
     whatIf(c, { tax: 25 })  a slider (tax, mil, wel, edu, infra, intel) or { lines: Econ2.moved(lines, 'exp', 0.5) }
     whatIf(c, { prog: 'industry', scope: 'region', area: 12 })   a programme, before it starts or while it runs
     whatIf(c, { proj: 'mine', h: 4711 })                         a project, before it starts or while it is built
     Local.whatIf(c, 'police', 'district', 34)                    a local measure (local.js)
     rows: the numbers in the form of Res, the most important first, at most four */
  whatIf(c, change) { return change.prog ? this.progWay(c, change) : change.proj ? this.projWay(c, change.proj, change.h) : this.slideWay(c, change); },
  first(n = 1) { return monthOn(n); },   // the n-th 1st of a month from today
  // Sliders. now, then: today and what things move toward in the end. from: the day from which the money counts.
  // year: { now, then }, today's numbers and those after twelve monthly rounds: today plus what the change alone brings. day: the last of these rounds
  slideWay(c, change) {
    const e0 = Econ2.ensure(c), army = this.armyCost(c), t0 = this.trend(c, e0), minor = Soc.minorityMood(c), unrest = Soc.unrestNow(c);   // the land stays as it is: counted once
    const look = more => {
      const e = { ...e0, ...more }; e.trend = this.trend(c, e); e.growth = (e.growth ?? t0) + e.trend - t0; if (more.lines) Object.assign(e, Econ2.goods(e));
      const b = this.budget(c, e, army), grp = Soc.groupTarget(c, e, minor), eq = this.equipMore(e);
      return { revenue: b.revenue, spend: b.spend, balance: b.balance, trend: e.trend, equip: Math.max(0.3, Math.min(this.equipMax(e), this.equipTarget(b.milSpend, b.upkeepNeed) + eq)), infl: this.inflStep(c, e), research: this.researchRate(c, e), jobless: Econ2.jobsTarget(c, e), grp, stab: Soc.stabTarget(c, e, grp, unrest) };
    };
    const now = { stab: G.so[c].stab, grp: [...G.so[c].grp], trend: t0, equip: e0.equip, infl: e0.infl, unemp: e0.unemp, research: this.researchRate(c) };
    const a = this.inYear(c, {}, army, t0, minor, unrest), b = this.inYear(c, change, army, t0, minor, unrest), lim = { stab: [0, 100], equip: [0.3, 9], infl: [-1, 200], unemp: [1.5, 35] }, then = { grp: now.grp.map((v, k) => Math.max(-100, Math.min(100, v + b.grp[k] - a.grp[k]))) };
    for (const k in now) if (k !== 'grp') { const [lo, hi] = lim[k] || [-1e9, 1e9]; then[k] = Math.max(lo, Math.min(hi, now[k] + b[k] - a[k])); }
    return { now: look({}), then: look(change), from: this.first(), day: this.first(12), year: { now, then } };
  },
  // twelve monthly rounds with other sliders, when nothing else happens. less: a gap, see below, that is open already
  inYear(c, change, army, t0, minor, unrest, n = 12, less = {}) {
    const so = G.so[c], d = k => less[k] || 0, e = { ...G.ec[c], ...change }, gr = (e.growth ?? t0) - d('gr'); let grp = so.grp.map((v, k) => v - d('g' + k)), st = so.stab - d('stab'), out = 1 - d('gdp'); const mod = grp.map((_, k) => -d('m' + k)); for (const k of ['equip', 'infl', 'unemp']) e[k] -= d(k); e.trend = this.trend(c, e); Object.assign(e, Econ2.goods(e));
    for (let m = 1; m <= n; m++) {
      e.growth = gr + (e.trend - t0) * m / 12; out *= 1 + e.trend / 1200;
      const L = this.budget(c, e, army); e.equip = this.equipNext(e, L); e.infl += this.inflStep(c, e); e.debt -= L.balance / 12;
      const tg = Soc.groupTarget(c, e, minor); grp = grp.map((v, k) => v + (Math.max(-100, Math.min(100, tg[k] + mod[k])) - v) * GRPSTEP); mod.forEach((v, k) => { mod[k] = v * MODSTEP; }); st += (Soc.stabTarget(c, e, grp, unrest) - st) * STABSTEP;
      const [w, u] = Econ2.goodsMood(e.consX, grp), say = (k, v) => { grp[k] += v; mod[k] += v; }; say(2, w); say(6, u); e.infl -= Econ2.goodsPrice(e.consX);
      e.unemp += (Econ2.jobsTarget(c, e) - e.unemp) * JOBSTEP; const [a, s] = Econ2.jobsMood(e.unemp); say(2, a); st += s;
    }
    return { stab: st, grp, trend: e.trend, equip: e.equip, infl: e.infl, unemp: e.unemp, research: this.researchRate(c, e), gr: e.growth, out, mod };
  },
  // The gap that a moved slider opens: what we have, less what we would have with the old value (old), after n monthly rounds. less: the gap so far.
  // Twelve rounds from today are the promise. One round every month, from the country as it really is, adds up to what came of it. gdp: a share of output
  gap(c, old, less, n) {
    const e = Econ2.ensure(c), army = this.armyCost(c), t0 = this.trend(c, e), minor = Soc.minorityMood(c), unrest = Soc.unrestNow(c), a = this.inYear(c, {}, army, t0, minor, unrest, n), b = this.inYear(c, old, army, t0, minor, unrest, n, less || {});
    const r = { growth: a.trend - b.trend, gr: a.gr - b.gr, gdp: a.out - b.out }; for (const k of ['stab', 'equip', 'infl', 'unemp']) r[k] = a[k] - b[k]; a.grp.forEach((v, k) => { r['g' + k] = v - b.grp[k]; const m = a.mod[k] - b.mod[k]; if (m) r['m' + k] = m; }); return r;
  },
  equipNext(e, L) { const more = this.equipMore(e), v = e.equip + (this.equipTarget(L.milSpend, L.upkeepNeed) - e.equip) * 0.1; return Math.max(0.3, Math.min(this.equipMax(e), v + more * 0.1)); },   // equipment a month later
  // A programme. then: when it is finished; then.unrest and then.budget while it runs. price: a year, total: until the end. few: hardly any place there suits it
  progWay(c, { prog, scope, area }) {
    const e = G.ec[c], mine = e.progs.find(p => p.left > 0 && p.type === prog && p.scope === scope && (p.area ?? -1) === (area ?? -1)), p = mine || this.planProg(c, prog, scope, area); if (!p) return null;
    const hs = p.hexes.filter(h => G.owner[h] === c), day = this.first(p.left), hm = new Map(hs.map(h => [h, G.hm[h]])), bal = this.budget(c).balance;
    if (p.type !== 'energy') for (let m = 0; m < p.left; m++) for (const h of hs) hm.set(h, Math.fround(this.progStep(p, h, hm.get(h))));
    // the last day with the programme and without it: output, unrest and integration. gives: the difference, output with a normal growth of the country
    const list = e.progs, on = this.progDay(c, hs, day, mine ? list : [...list, p], p, h => hm.get(h)), off = this.progDay(c, hs, day, list.filter(x => x !== p), p), way = on.a;
    const gives = { out: (on.out - off.out) * Math.pow(1 + this.trend(c) / 1200, p.left), unrest: on.a.unrest - off.a.unrest, integ: on.a.integ - off.a.integ };
    const now = { out: this.placeOut(hs, c), ...Soc.average(c, hs), budget: mine ? bal + p.cost : bal }, then = { out: this.placeOut(hs, c, h => hm.get(h)), unrest: way.unrest, integ: way.integ, budget: now.budget - p.cost };
    const r = { now, then, day, months: p.left, price: p.cost, total: p.cost * p.left / 12, few: p.type !== 'energy' && p.w < 0.35, rows: [] };
    if (p.type === 'energy') {   // units of energy, and what they save on the world market or bring there
      const u = 2 * p.gain * p.left / p.total * p.share * (M.countries[c].w.meta || { eDemand: 1 }).eDemand; now.energy = e.eBal; then.energy = e.eBal + u; r.saves = u * 0.16 * G.world.ePrice * (e.cal || 1);
      r.rows.push({ k: 'energy', from: now.energy, to: then.energy });
    } else r.rows.push({ k: 'out', n: scope === 'national' ? 'Output of our land' : 'Output there', from: now.out, to: now.out + gives.out }); r.gives = gives;
    r.rows.push({ k: 'unrest', n: scope === 'national' ? 'Unrest, average' : 'Unrest there', from: now.unrest, to: Math.max(0, now.unrest + gives.unrest) }); if (scope !== 'national') r.rows.push({ k: 'integ', n: 'Integration there', from: now.integ, to: now.integ + gives.integ });   // from today's number, only what the programme brings
    return r;
  },
  // These hexes on the last day of a programme p, with this list of programmes: { out, a: average }. hm: the value of the places then. By then stability is where it
  // moves to now. The whole country day by day for three years would be slow: there unrest is at its target, and integration grows by the months
  progDay(c, hs, day, list, p, hm) {
    const e = G.ec[c], so = G.so[c], was = e.progs, st = so.stab, r = {}, look = () => { r.out = this.placeOut(hs, c, hm); r.a = Soc.average(c, hs); }, settle = u => { so.stab = Math.max(0, Math.min(100, Soc.stabTarget(c, e, so.grp, u))); };
    e.progs = list; settle(); try {
      if (p.scope !== 'national') Soc.ahead(c, hs, day, day % 5 ? { [day]: look } : {}, d => { if (d === day) look(); });
      else {
        settle(Soc.unrestWay(c, hs).target); const K = [], join = list.includes(p) ? 0.3 * (p.w ?? 1) : 0; K[c] = Soc.unrestParts(c); const go = Soc.unrestTargets(hs, K, Soc.calmMap(c), Local.mods());
        Soc.asIf(() => { hs.forEach((h, i) => { if (go[i] < 255) G.unrest[h] = go[i]; G.integ[h] = Math.min(100, G.integ[h] + (integMonth(c, h) + join) * p.left); }); look(); });
      }
    } finally { e.progs = was; so.stab = st; } return r;
  },
  // A project: the hex now and on the day it is ready
  projWay(c, kind, h) {
    const e = G.ec[c], o = Ops.find(x => x.k === 'proj' && x.c === c && x.h === h && x.p === kind), day = o ? o.e : G.day + PROJ_DAYS[kind], out = this.placeOut([h], c), r = { now: { out }, then: { out }, day, price: this.projectCost(c, kind), rows: [] };
    const grow = f => { r.then.out = this.placeOut([h], c, () => Math.max(G.hm[h], Math.min(2, G.hm[h] * f))); r.rows.push({ k: 'out', n: 'Output there', from: out, to: r.then.out }); };
    if (kind === 'fort') { r.now.def = G.fort[h] ? PROJECTS.fort.def : 1; r.then.def = PROJECTS.fort.def; r.rows.push({ k: 'def', from: r.now.def, to: r.then.def }); }
    if (kind === 'port') { r.now.sail = !!(M.flags[h] & 2); r.then.sail = true; r.rows.push({ k: 't', n: 'Brigades can sail', from: r.now.sail ? 'yes' : 'no', to: 'yes', g: 1 }); }
    if (kind === 'mine') { grow(this.mineGain(c, h)); if (M.energy[h] > 0) { const f = v => M.energy[h] * hexEff(h, c) * Math.max(1, v); r.now.energy = e.eBal; r.then.energy = e.eBal + f(Math.min(2, G.hm[h] * this.mineGain(c, h))) - f(G.hm[h]); r.rows.push({ k: 'energy', from: r.now.energy, to: r.then.energy }); } }
    if (kind === 'univ') { r.now.research = this.researchRate(c); r.then.research = this.researchRate(c, { ...e, univ: (e.univ || 0) + 1 }); r.rows.push({ k: 'research', from: r.now.research, to: r.then.research }); grow(1.05); if (!Res.shows(r.rows[0])) r.rows.reverse(); }   // the first row is what the report is about: +2% is less than a point in a small country
    return r;
  },
  // what stands between the output of the hexes and the output of the country: tourism alone, everything, and sanctions, which cost output at once
  outMul(c, e = G.ec[c]) {
    const so = G.so && G.so[c]; let tourMul = 1 + 0.2 * planRamp(c, 'tourism');
    // tourism collapses near war and unrest
    if (enemiesOf(c).length > 0) tourMul *= 0.5;
    if (so && so.ohal > 0) tourMul *= 0.5;
    // law and emergency penalties
    const lawPen = so ? LAWS[so.law].pen : 0, ohalPen = so && so.ohal > 0 ? 0.03 : 0, ideoTrade = so ? (IDEO[Pol.fam(c)] || IDEO.cr).trade : 0, unionB = G.dip ? Pol.unionBonus(c) : 0;
    return { tourMul, mul: e.prod * (1 + techFx(c, 'out')) * (1 + 0.03 * planRamp(c, 'infra')) * (1 - lawPen - ohalPen + ideoTrade * 0.3 + unionB), hit: 1 - this.SANC.out * (e.sanctioned || 0) };
  },
  // Output of some hexes in $bn a year, by the same rule as the monthly round: all hexes of a country together, and its trade, are its GDP.
  // It counts what c holds of them (without c: what everybody holds). hm: h => another value of the place, for a forecast. land = 0: only tourism
  placeOut(hexes, c = -1, hm = h => G.hm[h], land = 1) {
    const keep = lossMap(), F = []; let o = 0;
    for (const h of hexes) {
      const k = G.ctrl[h], e = G.ec[k]; if (!e || (c >= 0 && k !== c)) continue;
      const f = F[k] || (F[k] = (() => { const x = this.outMul(k, e); return { t: x.tourMul, a: x.mul * x.hit * (e.cal || 1) * (e.bankrupt > 0 ? 0.9 : 1) * Timed.country(k) }; })());
      o += (M.out[h] * land + M.tour[h] * f.t) * hm(h) * hexEff(h, k) * hexPeople(h) * (keep ? keep[h] : 1) * f.a;
    }
    return o;
  },
  // Land that becomes ours in a peace: what it adds to our output on the next 1st (now), and when it is fully integrated and calm (full), in $bn a year.
  // What we get from it today, as land we only hold, is taken off. day: when it is fully integrated, on average
  landGain(c, hs) {
    const e = G.ec[c], x = this.outMul(c), a = x.mul * x.hit * (e.cal || 1) * (e.bankrupt > 0 ? 0.9 : 1) * Timed.country(c), keep = lossMap(), nat = natCul(c), k2 = hasPlan(c, 'unity') ? 2 : 1; let now = 0, full = 0, step = 0;
    for (const h of hs) { const v = (M.out[h] + M.tour[h] * x.tourMul) * G.hm[h] * hexPeople(h) * a, q = keep ? keep[h] : 1, has = G.ctrl[h] === c ? v * q * hexEff(h, c) : 0; now += v * q * hexEff(h, c, 0) - has; full += v - has; step += (1 + 2 * closeness(M.cul1[h], nat)) * k2; }
    return { now, full, day: hs.length ? monthOn(Math.ceil(100 * hs.length / step)) : G.day };
  },
  // What stands between the value of a place and its output, as factors: to name what else pulled at it
  outParts(hexes, c) {
    const keep = lossMap(), e = G.ec[c], x = this.outMul(c); let a = 0, b = 0, p = 0, d = 0;
    for (const h of hexes) if (G.ctrl[h] === c) { const v = (M.out[h] + M.tour[h] * x.tourMul) * G.hm[h], f = hexEff(h, c), q = hexPeople(h); a += v; b += v * f; p += v * f * q; d += v * f * q * (keep ? keep[h] : 1); }
    return { order: b / (a || 1), men: p / (b || 1), dmg: d / (p || 1), prod: e.prod, hit: x.hit, bust: e.bankrupt > 0 ? 0.9 : 1, short: Timed.country(c) };
  },
  OUTWHY: { order: 'unrest and integration', men: 'the number of people', dmg: 'damage', prod: 'growth of the whole country', hit: 'sanctions on us', bust: 'bankruptcy', short: 'losses in the whole country' },
  outWhy(hexes, c, at) { const now = this.outParts(hexes, c), v = this.placeOut(hexes, c); return rest => Slow.most(Object.keys(now).map(k => [this.OUTWHY[k], v * Math.log((now[k] || 1e-9) / (at[k] || 1e-9))]), rest); },
  // out0 and tour0: the same without short losses, for the memory of growth
  country(c, out, tour, eProd, fProd, first, out0 = out, tour0 = tour) {
    const e = G.ec[c]; if (!e) return;
    const w = M.countries[c].w, eDem = this.energyNeed(c, e);
    // energy and food balance (units), traded on the world market
    Object.assign(e, this.trading(c, e, eProd, fProd)); if (e.trade0 === null || first) e.trade0 = e.trade;
    const x = this.outMul(c, e), total = (o, t) => this.total(e, x, o, t);
    if (first) e.cal = e.gdp0 / Math.max(0.001, total(out, tour));
    const f = (e.cal || 1) * (e.bankrupt > 0 ? 0.9 : 1), clean = Math.max(0.01, total(out0, tour0) * f);   // clean: without short losses
    e.gdp = Math.max(0.01, total(out, tour) * f * (first ? 1 : Timed.country(c)));
    if (e.fresh) { e.fresh = 0; e.gdp0 = e.gdp; e.debt = e.gdp * w.debt / 100 * 0.5; }   // its real size is known now
    // growth: output now against twelve months ago. hist keeps the last twelve months without short losses, so the end of a strike is no boom
    if (first || !e.hist) e.hist = pastYear(clean, first ? e.gro : e.growth ?? e.gro, 12);
    const g = e.trend = this.trend(c, e);
    if (first) return;
    e.growth = (e.gdp / e.hist[0] - 1) * 100;
    e.hist.shift(); e.hist.push(+clean.toPrecision(6));   // six digits are enough here and keep the save small
    e.prod *= 1 + g / 1200;
    // budget ($bn per year)
    const Y = e.gdp, army = this.armyCost(c), L = e.last = this.budget(c, e, army);
    e.merc = army.mercs;
    e.equip = this.equipNext(e, L);
    if (e.base > 0) e.base--;
    e.debt -= L.balance / 12;
    // inflation
    e.infl0 ??= M.countries[c].w.inf;
    e.infl = Math.max(-1, Math.min(200, e.infl + this.inflStep(c, e, eDem)));
    // projects and programmes progress
    for (const p of e.progs) if (p.left > 0) { p.left--; this.applyProg(c, p); if (!p.left && c === G.player) this.progEnd(c, p); }
    e.progs = e.progs.filter(p => p.left > 0 || G.day - p.started < 30 * 48);
    // credit rating and bankruptcy
    const dr = e.debt / Y, ir = L.interest / Math.max(0.001, L.revenue);
    e.rating = e.bankrupt > 0 ? 'D' : dr < 0.4 && ir < 0.05 ? 'AAA' : dr < 0.7 && ir < 0.08 ? 'AA' : dr < 1.0 && ir < 0.12 ? 'A' : dr < 1.3 && ir < 0.18 ? 'BBB' : dr < 1.7 && ir < 0.25 ? 'BB' : dr < 2.2 && ir < 0.35 ? 'B' : 'CCC';
    if (e.bankrupt > 0) e.bankrupt--;
    else if ((ir > 0.38 || dr > 2.6) && G.day > 60) this.default(c);
    // research
    this.research(c);
  },
  default(c) {
    const e = G.ec[c];
    e.debt *= 0.5; e.bankrupt = 60; e.prod *= 0.92; if (G.so && G.so[c]) G.so[c].cwTrig = G.day + 365;
    if (G.so) stab(c, -25);
    logMsg(`${cname(c)} defaults on its debt: half is written off, the economy shrinks and its credit rating falls to D`, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) { UI.notify('Your country has defaulted on its debt', 'bad'); UI.autoPause('event'); }
  },
  applyProg(c, p) {
    const per = p.gain / p.total;
    // power plants: 40% of what a district uses, 24% for a region, 8% for the country
    const us = c === G.player && Res.find('prog:' + p.id);
    if (p.type === 'energy') { const e = G.ec[c], v = 2 * per * (p.share ?? this.outShare(c, p.hexes)); e.eBoost = (e.eBoost || 0) + v; if (us) us.part += v * (M.countries[c].w.meta || { eDemand: 1 }).eDemand; return; }
    const hs = p.hexes.filter(h => G.owner[h] === c);
    // our part: f, how much larger the programme made these places. in: integration there without it, which grows by itself
    if (us && us.f) { us.f = +(us.f * (1 + this.placeOut(hs, c, h => this.progStep(p, h, G.hm[h]) - G.hm[h]) / Math.max(1e-9, this.placeOut(hs, c)))).toFixed(6); us.in = +Math.min(100, us.in + hs.reduce((s, h) => s + integMonth(c, h), 0) / (hs.length || 1)).toFixed(2); }
    for (const h of hs) G.hm[h] = this.progStep(p, h, G.hm[h]);
  },
  // reports: a programme of ours begins, before it is in the list, and ends
  progName: p => `${PROG[p.type].n}, ${p.scope === 'national' ? 'whole country' : p.scope === 'region' ? M.regions[p.area].n : M.districts[p.area].n}`,
  progOpen(c, p) {
    const w = this.progWay(c, { prog: p.type, scope: p.scope, area: p.area }); if (!w) return; const x = w.rows[0], hs = p.hexes.filter(h => G.owner[h] === c), t = this.progName(p);
    Slow.open('prog:' + p.id, t, { sh: t, main: x.k, n: x.n, from: x.from, exp: x.to, until: w.day, h: p.scope === 'national' ? undefined : hs[0], i: Math.round(w.now.integ), ...(p.type === 'energy' ? {} : { f: 1, in: +w.now.integ.toFixed(2) }), st: p.type === 'energy' ? this.unitsLook(c) : this.outParts(hs, c), go: ['economy', 'Investment programmes'] });
  },
  progEnd(c, p) {
    const key = 'prog:' + p.id, x = Res.find(key), hs = p.hexes.filter(h => G.owner[h] === c && G.ctrl[h] === c), paid = { k: 't', n: 'Paid in all', from: '', to: money(p.cost * p.total / 12), g: 0 };
    if (!x) { const t = `Programme finished: ${this.progName(p)}`; UI.notify(t, 'good', hs[0] ?? -1); logMsg(t, 'good', hs[0] ?? -1); return; }   // begun before release 1: nobody wrote down how things stood
    if (!hs.length) return Slow.close(key, { l: [paid], note: 'We lost the land.', bad: true }); const a = Soc.average(c, hs), time = `After ${p.total % 12 ? p.total + ' months' : p.total / 12 + ' years'}.`;
    if (p.type === 'energy') return Slow.close(key, { to: this.energyOwn(c) + this.made(c).energy - this.energyNeed(c), l: [paid], first: time, why: this.unitsWhy(c, x.st) });
    // our part: less what these places would give today without it: not grown, less calm by what the unrest rule says, less integrated
    if (x.f) {
      const K = [], go = left => { p.left = left; const l = Soc.unrestTargets(hs, K, Soc.calmMap(c), Local.mods()); p.left = 0; return l; }, di = Math.min(0, x.in - a.integ); K[c] = Soc.unrestParts(c); const on = go(1), off = go(0);
      x.part = this.placeOut(hs, c) - Soc.asIf(() => { hs.forEach((h, i) => { G.unrest[h] = Math.min(100, G.unrest[h] + off[i] - on[i]); G.integ[h] = Math.max(0, G.integ[h] + di); }); return this.placeOut(hs, c); }) / x.f;
    }
    Slow.close(key, { to: this.placeOut(hs, c), l: [p.scope !== 'national' && { k: 'integ', from: x.i, to: a.integ }, paid], first: time, why: this.outWhy(hs, c, x.st) });
  },
  made(c) { let energy = 0, food = 0; for (const h of ctrlHexes(c)) { const f = hexEff(h, c); energy += M.energy[h] * f * Math.max(1, G.hm[h]); food += M.food[h] * G.hm[h] * f; } return { energy, food }; },   // of our land, before technologies and plans
  // one month of a programme in one hex. Never less than a mine already gave
  progStep(p, h, v) { return Math.max(v, Math.min(1.8, v * (1 + p.gain / p.total * progFit(p.type, h)))); },
  // the part of the country's output that is made in these hexes
  outShare(c, hexes) { let a = 0, t = 0; const s = new Set(hexes); for (const h of ownHexes(c)) { const v = M.out[h] * G.hm[h]; t += v; if (s.has(h)) a += v; } return t ? a / t : 0; },
  // may this programme start? The same answer for the button and for computer countries
  canProg(c, type, scope, area) {
    const run = G.ec[c].progs.filter(p => p.left > 0);
    const inA = scope === 'national' ? () => true : scope === 'region' ? h => M.region[h] === area : h => M.district[h] === area;
    const o = run.find(p => p.type === type && p.hexes.some(h => G.owner[h] === c && inA(h)));
    if (o) return { ok: false, why: `Covered for ${o.left} more ${o.left === 1 ? 'month' : 'months'}` };
    if (run.length >= PROGS) return { ok: false, why: `${PROGS} programmes are running already` };
    return { ok: true, why: '' };
  },
  startProg(c, type, scope, area) {
    if (!this.canProg(c, type, scope, area).ok) return null;
    const p = this.planProg(c, type, scope, area); if (p && c === G.player) this.progOpen(c, p); if (p) G.ec[c].progs.push(p);
    return p;
  },
  // the programme as it would start today: its places, its price, its gain. Changes nothing
  planProg(c, type, scope, area) {
    const e = G.ec[c];
    let hexes = [];
    if (scope === 'national') hexes = M.playable.filter(h => G.owner[h] === c);
    else if (scope === 'region') hexes = M.playable.filter(h => M.region[h] === area && G.owner[h] === c);
    else hexes = M.playable.filter(h => M.district[h] === area && G.owner[h] === c);
    hexes = Array.from(hexes);
    if (!hexes.length) return null;
    // we pay for what can gain: output of the area times how well it fits. The programme calms and integrates in the same measure (w)
    let out = 0, all = 0; for (const h of hexes) { const v = M.out[h] * G.hm[h]; all += v; out += v * progFit(type, h); }
    const w = all ? out / all : 0, share = this.outShare(c, hexes);
    const cfg = { national: [36, 0.024, 0.04], region: [24, 0.12, 0.12], district: [18, 0.24, 0.20] }[scope];
    let cost = out * (e.cal || 1) * e.prod * cfg[1];   // $bn per year while it runs
    if (type === 'industry') cost *= 1 - 0.2 * planRamp(c, 'industry');
    // power plants cost 1.25 years of what the same energy costs on the world market at the normal price
    if (type === 'energy') cost = 2 * cfg[2] * share * (M.countries[c].w.meta || { eDemand: 1 }).eDemand * 0.16 * (e.cal || 1) * 1.25 / (cfg[0] / 12);
    return { id: (e.progs.reduce((m, x) => Math.max(m, x.id), 0) + 1), type, scope, area, total: cfg[0], left: cfg[0], cost: Math.max(0.005, cost), gain: cfg[2], w, share, hexes, started: G.day };
  },
  // debt below zero is money the state has put aside
  debtText(c) { const e = G.ec[c]; return e.debt < 0 ? `reserve ${money(-e.debt)}` : `debt ${(e.debt / e.gdp * 100).toFixed(0)}% of GDP`; },
  projectCost(c, kind) { return Math.max(0.02, G.ec[c].gdp * PROJECTS[kind].cost); },
  // may this be built here? Gives the reason for the button
  canProject(c, kind, h) {
    const no = why => ({ ok: false, why }), here = p => (G.projects || []).some(x => x.kind === p && x.h === h);
    if (G.owner[h] !== c) return no('Not our land'); if (G.ctrl[h] !== c) return no(`${cname(G.ctrl[h])} holds this land`);
    if (Ops.find(o => o.k === 'proj' && o.c === c && o.h === h && o.p === kind)) return no('Under construction');
    if (kind === 'fort' && G.fort[h]) return no('Built');
    if (kind === 'port') { if (M.flags[h] & 2) return no('Built'); if (!(M.flags[h] & 1)) return no('Not on the coast'); }
    if (kind === 'mine') { if (here('mine')) return no('Already a mine'); if (!M.resNames.some((_, k) => M.res[h * M.resNames.length + k])) return no('No resource here'); }
    if (kind === 'univ') { if (here('univ')) return no('Already a university'); if (M.terrain[h] !== 5) return no('Only in a city'); if (this.unis(c) >= UNIS) return no(`${UNIS} of ${UNIS} built`); }
    return { ok: true, why: '' };
  },
  unis(c) { return (G.ec[c].univ || 0) + (G.ops || []).filter(o => o.k === 'proj' && o.c === c && o.p === 'univ').length; },
  // a mine adds half of the hex's output, but at most its own price a year
  mineGain(c, h) { const e = G.ec[c]; return 1 + Math.min(0.5, this.projectCost(c, 'mine') / Math.max(1e-6, M.out[h] * G.hm[h] * (e.cal || 1) * e.prod)); },
  // what the button says a project brings in this hex
  projText(c, kind, h) {
    if (kind === 'univ') return `${PROJECTS.univ.d}. ${this.unis(c)} of ${UNIS} built`;
    if (kind !== 'mine' || !this.canProject(c, 'mine', h).ok) return PROJECTS[kind].d;
    const w = this.projWay(c, 'mine', h), f = Math.max(0, w.then.out / (w.now.out || 1) - 1);   // the same numbers as the forecast
    return `Output here +${money(Math.max(0, w.then.out - w.now.out))} a year${M.energy[h] > 0 ? `, its energy +${Math.round(f * 100)}%` : ''}`;
  },
  projectDone(c, kind, h) {
    const e = G.ec[c];
    if (kind === 'fort') G.fort[h] = 1;
    if (kind === 'port') M.flags[h] |= 2;
    if (kind === 'mine') G.hm[h] = Math.max(G.hm[h], Math.min(2, G.hm[h] * this.mineGain(c, h)));
    if (kind === 'univ') { e.univ = (e.univ || 0) + 1; G.hm[h] = Math.max(G.hm[h], Math.min(2, G.hm[h] * 1.05)); }
    (G.projects = G.projects || []).push({ c, kind, h, d: G.day });
  },
  research(c) {
    const e = G.ec[c];
    const pts = this.researchRate(c, e);
    e.rpRate = pts;
    if (!e.research) {
      if (c !== G.player || G.autoResearch) { const t = this.pickTech(c); if (t) e.research = t.id; }
      if (!e.research) { e.rpBank = Math.min(2000, (e.rpBank || 0) + pts); return; }
    }
    const t = TECHI[e.research];
    if (!this.available(c, t)) { e.research = null; return; }
    e.rp += pts + (e.rpBank || 0); e.rpBank = 0; if (c === G.player && G.res) Res.give('tech', pts);   // part: the points of our own research, the rest came from cards, goals and agents
    if (e.rp >= t.cost) {
      const was = c === G.player && Object.keys(t.fx).map(k => techFx(c, k));
      e.rp -= t.cost; e.tech.push(t.id); if (t.doc) e.doc = t.id; e.research = null;
      if (was) { if (!G.autoResearch) UI.notify(`Research done: ${t.n}. Choose the next one`, 'good'); logMsg(`Research completed: ${t.n}`, 'good'); this.techEnd(c, t, was); }
    }
  },
  // our research begins: the day on which it is ready with the points of today
  watchTech(c) {
    const e = G.ec[c], x = Res.find('tech'); if ((e.research || null) === (x ? x.id : null)) return; if (!e.research) return Slow.drop('tech');
    const t = TECHI[e.research], r = this.researchRate(c); Slow.open('tech', 'Research: ' + t.n, { sh: t.n, id: t.id, r: Math.round(r), rp: Math.round(e.rp + (e.rpBank || 0)), until: this.first(Math.max(1, Math.ceil((t.cost - e.rp - (e.rpBank || 0)) / Math.max(1, r)))), go: ['economy', 'Research'] });
  },
  techEnd(c, t, was) {
    const x = Res.find('tech'); if (!x || x.id !== t.id) return; const p = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.round(Math.abs(v) * 100) + '%', r = Math.round(this.researchRate(c)), late = Math.round((G.day - x.until) / 30.4), m = Math.max(1, Math.round((G.day - x.s) / 30.4));
    // why it came sooner or later: points from elsewhere, or another pace of our own
    const e = G.ec[c], gift = x.rp != null && x.part ? Math.round(t.cost + e.rp - x.rp - x.part) : 0, pace = Math.round(x.part / m), own = (r - x.r) * late < 0 ? `research went from ${x.r} to ${r} points a month` : x.rp != null && x.part && (pace - x.r) * late < 0 ? `research brought ${pace} points a month, not ${x.r}` : '';
    const why = late < 0 && gift >= x.r * 0.5 ? `${gift} points came on top, from cards, goals or agents` : late > 0 && gift <= -5 ? 'half of the points were lost with a change of the plan' : own;
    const l = Object.keys(t.fx).map((k, i) => TECHFX[k] && { k: 't', n: TECHFX[k], from: k === 'rate' ? `${was[i]}` : p(was[i]), to: k === 'rate' ? `${techFx(c, k)}`.replace('-', '−') : p(techFx(c, k)), g: 1 }).filter(Boolean);
    Slow.close('tech', { t: `${t.n} is ready`, l, note: x.pre ? '' : `After ${m} month${m > 1 ? 's' : ''}` + (late > 1 || late < -1 ? `, ${Math.abs(late)} months ${late > 0 ? 'later' : 'earlier'} than expected${why ? `: ${why}` : ''}.` : ', as expected.') });
  },
  available(c, t) {
    const e = G.ec[c];
    if (!t || e.tech.includes(t.id)) return false;
    if (t.req && !e.tech.includes(t.req)) return false;
    if (t.doc && e.doc) return false;
    return yearNow() >= t.y;
  },
  pickTech(c) {
    const av = TECH.filter(t => this.available(c, t));
    if (!av.length) return null;
    av.sort((a, b) => a.cost - b.cost + (a.tree === 'mil' && enemiesOf(c).length ? -200 : 0) - (b.tree === 'mil' && enemiesOf(c).length ? -200 : 0));
    return av[Math.floor(rnd() * Math.min(3, av.length))];
  },
  setPlans(c, list) {
    const e = G.ec[c]; const old = e.plans.map(p => p.t);
    const dropped = old.filter(t => !list.includes(t));
    for (const t of dropped) {
      const p = e.plans.find(x => x.t === t);
      if (G.day - p.start < 365 * 5 && G.so) {
        stab(c, -4);
        const gg = PLANS[t].g; for (let k = 0; k < 8; k++) if (gg[k] > 0) G.so[c].grp[k] -= 8;
      }
    }
    e.plans = list.map(t => e.plans.find(p => p.t === t) || { t, start: G.day });
    if (c === G.player) { for (const t of dropped) Slow.drop('plan:' + t); for (const t of list) if (!old.includes(t)) this.planOpen(c, t); }
    const added = k => G.dip && list.includes(k) && !old.includes(k);
    if (added('kin')) for (const n of Pol.neighbours(c)) Pol.addRel(c, n, -10);
    if (added('military')) for (const n of Pol.neighbours(c)) Pol.addRel(c, n, -5);
    if (added('energy')) for (const n of this.energySellers(c)) Pol.addRel(c, n, -5);
  },
  // ---- what a national plan gives. The number by which it is judged: [key, value today, name]. Stability and unrest: what they move toward
  planNum(c, k) {
    const e = G.ec[c], land = ctrlHexes(c);
    switch (k) {
      case 'industry': return ['growth', this.trend(c)];
      case 'military': return ['train', trainSpeed(c)];
      case 'infra': return ['gdp', this.placeOut(land, c), 'Output, our land'];
      case 'tourism': return ['gdp', this.placeOut(land, c, undefined, 0), 'Income from tourism'];
      case 'education': return ['research', this.researchRate(c)];
      case 'energy': return ['energy', this.made(c).energy + this.energyOwn(c) - this.energyNeed(c)];
      case 'rural': return ['food', this.made(c).food * this.foodMul(c)];
      case 'welfare': return ['stab', Soc.stabTarget(c)];
      case 'unity': return ['unrest', Soc.unrestWay(c, land).target, 'Unrest, average'];
      case 'kin': return ['claimS', LADDER.reduce((s, x) => s + x.days, 0) / Pol.claimSpeed(c, {})];
      case 'fiscal': return ['budget', this.budget(c).balance];
    }
  },
  // the same with the plan and without it: what it gives today, or (ramp) what it gives at that part of its strength
  planGives(c, k, ramp) {
    const e = G.ec[c], l = e.plans, rest = l.filter(p => p.t !== k), f = () => this.planNum(c, k)[1];
    try { if (ramp != null) e.plans = [...rest, { t: k, start: G.day - 720 * ramp }]; const a = f(); e.plans = rest; return a - f(); } finally { e.plans = l; }
  },
  planOpen(c, k) {
    let [m, from, n] = this.planNum(c, k), want = this.planGives(c, k, 1); if (k === 'welfare') { from = G.so[c].stab; const full = want; want = 0; for (let i = 1; i <= 24; i++) want += (full * i / 24 - want) * STABSTEP; } if (k === 'unity') from = Soc.unrestNow(c);
    Slow.open('plan:' + k, 'Plan: ' + PLANS[k].n, { sh: 'Plan ' + PLANS[k].n.split(' ')[0], pl: k, main: m, n, from, exp: from + want, until: G.day + 720, st: this.planLook(c, m), go: ['economy', 'National plan'] });
  },
  // what else moves the number of a plan: how it stands at the start, and in words at the end
  planLook(c, m) { const l = ctrlHexes(c); return m === 'gdp' ? this.outParts(l, c) : m === 'unrest' ? Soc.unrestWhy(c, l) : m === 'energy' || m === 'food' ? this.unitsLook(c) : Slow.state(c); },
  planWhy(c, x) { const m = x.main, l = ctrlHexes(c), a = x.st; return m === 'gdp' ? this.outWhy(l, c, a) : m === 'unrest' ? Soc.unrestWhyOf(c, l, { ...a, u: { ...a.u, unity: a.u.unity + x.part } }) : m === 'energy' ? this.unitsWhy(c, a) : m === 'food' ? () => 'order on the farm land' : m === 'claimS' ? () => 'another government or legitimacy' : Slow.whyOf(c, m, a); },
  unitsLook(c) { return { ...this.made(c), need: this.energyNeed(c) }; },
  unitsWhy(c, at) { const n = this.unitsLook(c); return rest => Slow.most([[n.need > at.need ? 'our growing demand' : 'less demand', at.need - n.need], [n.energy > at.energy ? 'more from our mines' : 'less from our mines', n.energy - at.energy]], rest) || 'technology'; },
  // on the 7th: the counters of plans that work slowly, and the report when a plan has its full strength
  plansMonth(c) {
    for (const x of G.res.run.filter(y => y.pl)) {
      const k = x.pl, now = this.planGives(c, k); x.part = k === 'welfare' ? x.part + (now - x.part) * STABSTEP : now; if (G.day < x.until) continue;
      const to = k === 'welfare' ? G.so[c].stab : k === 'unity' ? Soc.unrestNow(c) : this.planNum(c, k)[1], full = this.planGives(c, k, 1);
      Slow.close(x.key, { to, first: 'In full after two years.', why: this.planWhy(c, x), less: k === 'unity' ? 'calm land cannot get calmer' : '', last: k === 'welfare' && full - x.part >= 1 ? `It goes on to ${Slow.plus('stab', full)}.` : k === 'education' ? 'From now on it also adds to growth.' : '' });
    }
  },
  // the three countries that sell most energy to the world
  energySellers(c) { return G.ec.map((e, k) => [e && k !== c ? e.eBal : 0, k]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]); },
  // AI budget and plans
  aiMonthly(c) {
    const e = G.ec[c];
    const at = enemiesOf(c).length > 0;
    const bal = e.last.balance || 0, Y = e.gdp;
    if (at) e.mil = Math.min(e.mil0 * 1.5 + 1, e.mil + 0.1); else e.mil += (e.mil0 - e.mil) * 0.05;
    if (bal < -0.05 * Y) e.wel = Math.max(e.wel0 * 0.8, e.wel - 0.2);
    else if (bal > 0) e.wel = Math.min(e.wel0 * 1.1, e.wel + 0.1);
    if (!e.plans.length && G.day > 10) {
      const fam = Pol.fam(c);
      const pref = { nat: ['military', 'kin', 'industry'], cr: ['industry', 'infra', 'fiscal'], lib: ['education', 'infra', 'tourism'], cl: ['welfare', 'education', 'infra'], left: ['welfare', 'rural', 'education'], green: ['energy', 'education', 'welfare'], reg: ['unity', 'rural', 'infra'] }[fam] || ['infra', 'industry', 'education'];
      e.plans = pref.map(t => ({ t, start: G.day }));
    }
    if (e.progs.filter(p => p.left > 0).length < 1 && bal > -0.03 * Y && rnd() < 0.08) {
      const types = Object.keys(PROG); this.startProg(c, types[Math.floor(rnd() * types.length)], 'national');
    }
  },
};

// older saves showed the trend as growth: start the memory of the last twelve months from it, so the number goes on without a jump
saveStep('growth', () => { for (const e of G.ec) if (e && !e.hist) { e.trend = e.growth ?? e.gro; e.hist = pastYear(e.gdp, e.trend, 11); } });
