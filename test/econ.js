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
  fort: { n: 'Fortified line', d: 'Defenders in this hex get +40%', cost: 0.0004 },
  port: { n: 'Port', d: 'Brigades can sail from here', cost: 0.0006 },
  mine: { n: 'Mine expansion', d: 'More output from the resources of this hex', cost: 0.0008 },
  univ: { n: 'University', d: 'Research +2%, output of the hex +5%', cost: 0.0006 },
};
// how well a hex suits a programme, 0 to 1: it sets the price and the gain
function progFit(type, h) { return Math.min(1, PROG[type].fit(h)); }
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
    const deficit0 = w.a3 === 'UKR' ? 18 : 2.5, before = mil + edu + infra + intel - deficit0;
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
      const own = G.owner[h] === c;
      let eff = own ? (0.4 + 0.6 * G.integ[h] / 100) : 0.25;
      if (G.unrest) { const un = G.unrest[h]; eff *= 1 - un / 220; if (un >= 60) eff *= un >= 75 ? 0.85 : 0.92; }
      if (battles.has(h)) eff *= 0.4;
      const popF = M.pop[h] > 0 ? Math.min(1.2, G.pop[h] / M.pop[h]) : 1;
      const k = keep ? keep[h] : 1;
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
  equipTarget(milSpend, need) { const r = milSpend / Math.max(0.001, need); return milSpend >= need ? Math.min(1.1, 0.95 + 0.15 * (r - 1)) : r; },
  equipMore(e) { return (e.lineEq || 0) + (e.base > 0 ? 0.05 : 0); },   // above that: our own production, and the old alliance base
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
  // What moving sliders would bring in the end: the same parts, once as things are and once with the new values. Changes nothing.
  // change: { tax: 25 } or { lines: Econ2.moved(lines, 'exp', 0.5) }. Gives { now, then }, each with money and the numbers things move toward
  whatIf(c, change) {
    const e0 = G.ec[c], army = this.armyCost(c), t0 = this.trend(c, e0);
    const look = more => {
      const e = { ...e0, ...more }; e.trend = this.trend(c, e); e.growth = (e.growth ?? t0) + e.trend - t0; if (more.lines) Object.assign(e, Econ2.goods(e));
      const b = this.budget(c, e, army), grp = Soc.groupTarget(c, e), eq = this.equipMore(e);
      return { revenue: b.revenue, spend: b.spend, balance: b.balance, trend: e.trend, equip: Math.max(0.3, Math.min(1.1 + eq, this.equipTarget(b.milSpend, b.upkeepNeed) + eq)), infl: this.inflStep(c, e), research: this.researchRate(c, e), jobless: Econ2.jobsTarget(c, e), grp, stab: Soc.stabTarget(c, e, grp) };
    };
    return { now: look({}), then: look(change) };
  },
  // out0 and tour0: the same without short losses, for the memory of growth
  country(c, out, tour, eProd, fProd, first, out0 = out, tour0 = tour) {
    const e = G.ec[c]; if (!e) return;
    const w = M.countries[c].w, m = w.meta || { eDemand: 1, fDemand: 1, eDomestic: 0 };
    const at = enemiesOf(c).length > 0;
    const so = G.so && G.so[c];
    // tourism collapses near war and unrest
    let tourMul = 1 + 0.2 * planRamp(c, 'tourism');
    if (at) tourMul *= 0.5;
    if (so && so.ohal > 0) tourMul *= 0.5;
    // energy and food balance (units), traded on the world market
    const eDem = this.energyNeed(c, e);
    const eDom = m.eDomestic + m.eDemand * (techFx(c, 'eDom') + 0.12 * planRamp(c, 'energy') + (e.eBoost || 0));   // eBoost: power plants built, as a share of our demand
    e.eBal = eProd + eDom - eDem;
    const fDem = m.fDemand * (G.popTotal && G.popTotal[c] > 0 ? G.popTotal[c] / Math.max(1, M.countries[c].pop) : 1);   // a state born this month has no count yet
    e.fS = fProd * (1 + techFx(c, 'food') + 0.15 * planRamp(c, 'rural') - 0.05 * planRamp(c, 'industry')); e.fD = fDem;
    e.fBal = e.fS - fDem;
    let trade = e.eBal * 0.16 * G.world.ePrice + e.fBal * 0.25 * G.world.fPrice;
    const sanc = G.dip ? Pol.sanctionWeight(c) : 0;
    e.sanctioned = sanc;
    trade -= Math.abs(trade) * sanc * 0.6;
    if (e.trade0 === null || first) e.trade0 = trade;
    e.trade = trade;
    // law and emergency penalties
    const lawPen = so ? LAWS[so.law].pen : 0;
    const ohalPen = so && so.ohal > 0 ? 0.03 : 0;
    const ideoTrade = so ? (IDEO[Pol.fam(c)] || IDEO.cr).trade : 0;
    const unionB = G.dip ? Pol.unionBonus(c) : 0;
    const mul = e.prod * (1 + techFx(c, 'out')) * (1 + 0.03 * planRamp(c, 'infra')) * (1 - lawPen - ohalPen + ideoTrade * 0.3 + unionB);
    const hit = 1 - 0.1 * sanc;   // sanctions cost output at once
    const total = (o, t) => ((o + t * tourMul) * mul + (trade - e.trade0) * 0.5) * hit;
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
    const moreEq = this.equipMore(e);
    e.equip += (this.equipTarget(L.milSpend, L.upkeepNeed) - e.equip) * 0.1;
    e.equip = Math.max(0.3, Math.min(1.1 + moreEq, e.equip + moreEq * 0.1));
    if (e.base > 0) e.base--;
    e.debt -= L.balance / 12;
    // inflation
    e.infl0 ??= M.countries[c].w.inf;
    e.infl = Math.max(-1, Math.min(200, e.infl + this.inflStep(c, e, eDem)));
    // projects and programmes progress
    for (const p of e.progs) if (p.left > 0) { p.left--; this.applyProg(c, p); }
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
    if (p.type === 'energy') { const e = G.ec[c]; e.eBoost = (e.eBoost || 0) + 2 * per * (p.share ?? this.outShare(c, p.hexes)); return; }
    const fit = h => progFit(p.type, h);
    for (const h of p.hexes) { if (G.owner[h] !== c) continue; G.hm[h] = Math.max(G.hm[h], Math.min(1.8, G.hm[h] * (1 + per * fit(h)))); }   // never less than a mine already gave
  },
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
    const p = { id: (e.progs.reduce((m, x) => Math.max(m, x.id), 0) + 1), type, scope, area, total: cfg[0], left: cfg[0], cost: Math.max(0.005, cost), gain: cfg[2], w, share, hexes, started: G.day };
    e.progs.push(p);
    return p;
  },
  project(c, kind, h) {
    const e = G.ec[c]; const P = PROJECTS[kind];
    const cost = Math.max(0.02, e.gdp * P.cost);
    e.debt += cost;
    this.projectDone(c, kind, h);
    return cost;
  },
  // debt below zero is money the state has put aside
  debtText(c) { const e = G.ec[c]; return e.debt < 0 ? `reserve ${money(-e.debt)}` : `debt ${(e.debt / e.gdp * 100).toFixed(0)}% of GDP`; },
  projectCost(c, kind) { return Math.max(0.02, G.ec[c].gdp * PROJECTS[kind].cost); },
  // may this be built here? Gives the reason for the button
  canProject(c, kind, h) {
    const no = why => ({ ok: false, why }), here = p => (G.projects || []).some(x => x.kind === p && x.h === h);
    if (G.owner[h] !== c) return no('Not our land');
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
    const e = G.ec[c];
    if (kind === 'univ') return `${PROJECTS.univ.d}. ${this.unis(c)} of ${UNIS} built`;
    if (kind !== 'mine' || !this.canProject(c, 'mine', h).ok) return PROJECTS[kind].d;
    const f = Math.min(2, G.hm[h] * this.mineGain(c, h)) / G.hm[h] - 1;
    return `Output here +${money(Math.max(0, f) * M.out[h] * G.hm[h] * (e.cal || 1) * e.prod)} a year${M.energy[h] > 0 ? `, its energy +${Math.round(Math.max(0, f) * 100)}%` : ''}`;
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
    e.rp += pts + (e.rpBank || 0); e.rpBank = 0;
    if (e.rp >= t.cost) {
      e.rp -= t.cost; e.tech.push(t.id); if (t.doc) e.doc = t.id; e.research = null;
      if (c === G.player) { UI.notify(`Research done: ${t.n}`, 'good'); logMsg(`Research completed: ${t.n}`, 'good'); }
    }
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
    const added = k => G.dip && list.includes(k) && !old.includes(k);
    if (added('kin')) for (const n of Pol.neighbours(c)) Pol.addRel(c, n, -10);
    if (added('military')) for (const n of Pol.neighbours(c)) Pol.addRel(c, n, -5);
    if (added('energy')) for (const n of this.energySellers(c)) Pol.addRel(c, n, -5);
  },
  // the three countries that sell most energy to the world
  energySellers(c) { return G.ec.map((e, k) => [e && k !== c ? e.eBal : 0, k]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]); },
  hireMerc(c) {
    const e = G.ec[c];
    if (yearNow() !== e.mercYear) { e.mercYear = yearNow(); e.mercN = 0; }
    if ((e.mercN || 0) >= 3) return 'You can hire at most 3 mercenary brigades a year';
    const cost = e.upk * 1.5;
    e.debt += cost; e.merc++; e.mercN = (e.mercN || 0) + 1;
    const h = spawnHex(c); if (h < 0) return 'No place to deploy';
    const u = addUnit(c, 'infantry', h, { org: 0.8, exp: 0.4 }); u.merc = 1;
    if (G.dip) for (let k = 0; k < NC(); k++) if (k !== c && M.countries[k].w.gov === 'dem') Pol.addRel(c, k, -2);
    return null;
  },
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
