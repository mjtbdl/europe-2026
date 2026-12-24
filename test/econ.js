/* Europe 2026 — economy: output, budget, debt, trade, programmes, national plans, research, mercenaries */
'use strict';

const PLANS = {
  industry:  { n: 'Industrialisation', d: 'Faster industry growth, cheaper factories', down: 'Farmers unhappy, farm output slightly down', g: [0, 10, 0, -8, 0, 0, 0, 0] },
  military:  { n: 'Military build-up', d: 'Faster training, cheaper upkeep', down: 'Workers unhappy, neighbours more tense', g: [12, 0, -6, 0, 0, 5, 0, 0] },
  infra:     { n: 'Infrastructure', d: 'Output +3%, better supply reach', down: 'Spending +0.5% of GDP', g: [0, 4, 2, 2, 0, 0, 0, 0] },
  education: { n: 'Education and science', d: 'Research +25%, productivity later', down: 'Armed forces and industry impatient', g: [-5, -3, 0, 0, 0, 0, 10, 0] },
  energy:    { n: 'Energy independence', d: 'Domestic energy +12% of demand', down: 'Spending +0.4% of GDP; energy exporters annoyed', g: [0, 3, 0, 0, 0, 3, 0, 0] },
  rural:     { n: 'Rural development', d: 'Food +15%, rural approval up', down: 'Industry and business unhappy', g: [0, -6, 0, 12, 3, 0, 0, 0] },
  tourism:   { n: 'Tourism and services', d: 'Tourism income +20%', down: 'Gains vanish when war or unrest is near', g: [0, 4, 2, 0, -3, 0, 3, 0] },
  welfare:   { n: 'Welfare', d: 'Stability +6, workers happy', down: 'Spending +1% of GDP; business unhappy', g: [0, -8, 12, 3, 0, 0, 2, 3] },
  unity:     { n: 'National unity', d: 'Integration twice as fast, minorities approve', down: 'Nationalists unhappy', g: [0, 0, 0, 0, 0, -10, 2, 12] },
  kin:       { n: 'Kin outreach', d: 'Claims ladder steps 40% faster', down: 'Neighbours\' relations drop', g: [3, 0, 0, 0, 3, 10, -3, -5] },
  fiscal:    { n: 'Fiscal discipline', d: 'Interest −1 point, credit rating up', down: 'Workers unhappy, growth slower', g: [0, 6, -10, -3, 0, 0, 2, 0] },
};
const PROG = {
  industry: { n: 'Industry', fit: h => (M.terrain[h] === 5 ? 1 : 0.2) + resAt(h, 0) * 0.3 + resAt(h, 1) * 0.3 + resAt(h, 2) * 0.3 },
  infra:    { n: 'Infrastructure', fit: h => 0.6 },
  farm:     { n: 'Agriculture', fit: h => M.food[h] > 0 ? Math.min(1.2, M.food[h] * 50 + 0.2) : 0.05 },
  tourism:  { n: 'Tourism', fit: h => M.tour[h] > 0 ? 1 : 0.1 },
  energy:   { n: 'Energy', fit: h => M.energy[h] > 0 ? 1.2 : 0.1 },
};
const PROJECTS = {
  fort: { n: 'Fortified line', d: 'Defenders in this hex get +40%', cost: 0.0004 },
  port: { n: 'Port', d: 'Brigades can sail from here', cost: 0.0006 },
  mine: { n: 'Mine expansion', d: 'Resource output +50%', cost: 0.0008 },
  univ: { n: 'University', d: 'Research +2%', cost: 0.0006 },
};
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
  { id: 'log3', tree: 'mil', n: 'Sea lift', y: 2028, cost: 500, req: 'log1', fx: { sea: 0.3 } },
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
  { id: 'edu2', tree: 'eco', n: 'Professional training', y: 2029, cost: 600, req: 'edu1', fx: { exp: 0.1 } },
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
    const intPct = (w.debt / 100) * rate;
    const deficit0 = w.a3 === 'UKR' ? 18 : 2.5;
    let wel = w.rev - mil - edu - infra - intel - intPct + deficit0; wel = Math.max(6, wel);
    G.ec[c] = {
      gdp, gdp0: gdp, prod: 1, debt: gdp * w.debt / 100, tax: w.rev, tax0: w.rev, mil, mil0: mil, wel, wel0: wel, edu, edu0: edu, infra, intel,
      infl: w.inf, gro: w.gro, rate, rating: 'BBB', print: false, bankrupt: 0, progs: [], plans: [], tech: [], research: null, rp: 0, doc: null,
      merc: 0, mercYear: 0, equip: 1, upk: Math.max(0.01, gdp * mil / 100 * 0.55 / Math.max(1, brig)), trade0: null, eBal: 0, fBal: 0, trade: 0,
      last: {}, aidIn: 0, sanctioned: 0, pacts: 0, rated: 0,
    };
    // a state born in play works with the land, prices and brigade costs of the one it left
    const par = M.countries[c].dyn ? G.ec[M.countries[c].parent] : null;
    if (par) { const e = G.ec[c]; e.cal = par.cal; e.prod = par.prod; e.upk = par.upk; e.equip = Math.min(1, par.equip || 1); e.infl = par.infl; e.fresh = 1; }
  },
  // monthly economy for every country
  monthly(first) {
    const nC = NC();
    const accO = new Float64Array(nC), accT = new Float64Array(nC), accE = new Float64Array(nC), accF = new Float64Array(nC);
    const keep = lossMap();   // short losses and damage
    for (const h of M.playable) {
      const c = G.ctrl[h]; if (c >= nC) continue;
      const own = G.owner[h] === c;
      let eff = own ? (0.4 + 0.6 * G.integ[h] / 100) : 0.25;
      if (G.unrest) { const un = G.unrest[h]; eff *= 1 - un / 220; if (un >= 60) eff *= un >= 75 ? 0.85 : 0.92; }
      if (battles.has(h)) eff *= 0.4;
      const popF = M.pop[h] > 0 ? Math.min(1.2, G.pop[h] / M.pop[h]) : 1;
      const k = keep ? keep[h] : 1;
      accO[c] += M.out[h] * G.hm[h] * eff * popF * k;
      accT[c] += M.tour[h] * eff * popF * k;
      accE[c] += M.energy[h] * eff * (G.hm[h] > 1 ? 1 + (G.hm[h] - 1) * 0.5 : 1);
      accF[c] += M.food[h] * eff;
    }
    for (let c = 0; c < nC; c++) { if (G.ec[c] && G.ec[c].eBoost) accE[c] *= 1 + G.ec[c].eBoost * 2; this.country(c, accO[c], accT[c], accE[c], accF[c], first); }
    if (!first) {
      // world energy price: shocks fade toward normal
      G.world.ePrice += (1.0 - G.world.ePrice) * 0.03;
    }
  },
  country(c, out, tour, eProd, fProd, first) {
    const e = G.ec[c]; if (!e) return;
    const w = M.countries[c].w, m = w.meta || { eDemand: 1, fDemand: 1, eDomestic: 0 };
    const at = enemiesOf(c).length > 0;
    const so = G.so && G.so[c];
    // tourism collapses near war and unrest
    let tourMul = 1 + 0.2 * planRamp(c, 'tourism');
    if (at) tourMul *= 0.5;
    if (so && so.ohal > 0) tourMul *= 0.5;
    // energy and food balance (units), traded on the world market
    const eDem = m.eDemand * Math.pow(Math.max(0.2, e.gdp / e.gdp0), 0.85) * (1 + techFx(c, 'eDem'));
    const eDom = m.eDomestic * (1 + techFx(c, 'eDom') + 0.12 * planRamp(c, 'energy'));
    e.eBal = eProd + eDom - eDem;
    const fDem = m.fDemand * (G.popTotal && G.popTotal[c] > 0 ? G.popTotal[c] / Math.max(1, M.countries[c].pop) : 1);   // a state born this month has no count yet
    e.fBal = fProd * (1 + techFx(c, 'food') + 0.15 * planRamp(c, 'rural')) - fDem;
    let trade = e.eBal * 0.16 * G.world.ePrice + e.fBal * 0.25 * G.world.fPrice;
    const sanc = G.dip ? Pol.sanctionWeight(c) : 0;
    e.sanctioned = sanc;
    trade -= Math.abs(trade) * sanc * 0.6;
    if (e.trade0 === null || first) e.trade0 = trade;
    e.trade = trade;
    // law and emergency penalties
    const lawPen = [0, 0, 0.01, 0.04, 0.10][so ? so.law + 1 : 1] || 0;
    const ohalPen = so && so.ohal > 0 ? 0.03 : 0;
    const ideoTrade = so ? (IDEO[Pol.fam(c)] || IDEO.cr).trade : 0;
    const unionB = G.dip ? Pol.unionBonus(c) : 0;
    const hexGdp = (out + tour * tourMul) * e.prod * (1 + techFx(c, 'out')) * (1 + 0.03 * planRamp(c, 'infra'));
    let gdp = hexGdp * (1 - lawPen - ohalPen + ideoTrade * 0.3 + unionB) + (trade - e.trade0) * 0.5;
    if (first) { e.cal = e.gdp0 / Math.max(0.001, gdp); }
    gdp *= e.cal || 1;
    if (!first) gdp *= Timed.country(c);
    if (e.bankrupt > 0) gdp *= 0.9;
    e.gdp = Math.max(0.01, gdp);
    if (e.fresh) { e.fresh = 0; e.gdp0 = e.gdp; e.debt = e.gdp * w.debt / 100 * 0.5; }   // its real size is known now
    if (first) return;
    // growth of productivity (monthly)
    let g = e.gro;
    g -= Math.max(0, e.tax - e.tax0) * 0.15 - Math.max(0, e.tax0 - e.tax) * 0.08;
    g -= Math.max(0, e.infl - 10) * 0.08;
    if (at) g -= 1.5;
    if (planRamp(c, 'fiscal') > 0) g -= 0.5;
    if (hasPlan(c, 'industry')) g += 0.6 * planRamp(c, 'industry');
    g += (e.infra - 2.5) * 0.2 + (e.edu - e.edu0) * 0.1;
    if (sanc > 0) g -= sanc * 3;
    if (typeof Econ2 !== 'undefined') g += Econ2.growthAdj(c);
    e.prod *= 1 + g / 1200;
    e.growth = g;
    // budget ($bn per year)
    const Y = e.gdp;
    const revenue = Y * e.tax / 100 * (1 + techFx(c, 'tax')) * (so && so.ohal > 0 ? 0.95 : 1);
    let brigs = 0, mercs = 0; for (const u of G.units) if (u.c === c) { brigs += TYPES[u.t].upk; if (u.merc) mercs++; }   // tanks cost more to keep than infantry
    e.merc = mercs;
    const upkeepNeed = brigs * e.upk * (1 - 0.15 * planRamp(c, 'military')) + e.merc * e.upk * 2;
    const milSpend = Y * e.mil / 100;
    e.equip += ((milSpend >= upkeepNeed ? Math.min(1.1, 0.95 + 0.15 * (milSpend / Math.max(0.001, upkeepNeed) - 1)) : milSpend / Math.max(0.001, upkeepNeed)) - e.equip) * 0.1;
    e.equip = Math.max(0.3, Math.min(1.1 + (e.lineEq || 0), e.equip + (e.lineEq || 0) * 0.1));
    let progCost = 0;
    for (const p of e.progs) { if (p.left > 0) { progCost += p.cost; } }
    const planCost = Y * (0.005 * (hasPlan(c, 'infra') ? 1 : 0) + 0.004 * (hasPlan(c, 'energy') ? 1 : 0) + 0.01 * (hasPlan(c, 'welfare') ? 1 : 0) - 0.01 * planRamp(c, 'fiscal'));
    const rate = Math.max(0.5, e.rate + techFx(c, 'rate') - planRamp(c, 'fiscal') + Math.max(0, (e.debt / Y - 0.9)) * 5 + (e.bankrupt > 0 ? 6 : 0) + (at ? 1.5 : 0));
    const interest = e.debt * rate / 100;
    const spend = milSpend + Y * (e.wel + e.edu + e.infra + e.intel) / 100 + progCost + planCost + interest;
    let printed = 0;
    if (e.print) { printed = Y * 0.04; }
    const aid = e.aidIn || 0;
    const balance = revenue + aid + printed - spend;
    e.debt = Math.max(0, e.debt - balance / 12);
    e.last = { revenue, spend, interest, milSpend, upkeepNeed, progCost, planCost, balance, aid, printed, rate };
    // inflation
    const target = Math.max(2, e.infl0 ?? (e.infl0 = M.countries[c].w.inf));
    let dInf = (Math.min(target, 4) - e.infl) * 0.04;
    if (e.print) dInf += 1.2;
    if (at) dInf += 0.15;
    if (e.eBal < 0) dInf += Math.min(0.3, -e.eBal / eDem * 0.3) * (G.world.ePrice - 1);
    e.infl = Math.max(-1, Math.min(200, e.infl + dInf));
    // projects and programmes progress
    for (const p of e.progs) if (p.left > 0) { p.left--; this.applyProg(c, p); }
    e.progs = e.progs.filter(p => p.left > 0 || G.day - p.started < 30 * 48);
    // credit rating and bankruptcy
    const dr = e.debt / Y, ir = interest / Math.max(0.001, revenue);
    e.rating = e.bankrupt > 0 ? 'D' : dr < 0.4 && ir < 0.05 ? 'AAA' : dr < 0.7 && ir < 0.08 ? 'AA' : dr < 1.0 && ir < 0.12 ? 'A' : dr < 1.3 && ir < 0.18 ? 'BBB' : dr < 1.7 && ir < 0.25 ? 'BB' : dr < 2.2 && ir < 0.35 ? 'B' : 'CCC';
    if (e.bankrupt > 0) e.bankrupt--;
    else if ((ir > 0.38 || dr > 2.6) && G.day > 60) this.default(c);
    // research
    this.research(c);
  },
  default(c) {
    const e = G.ec[c];
    e.debt *= 0.5; e.bankrupt = 60; e.prod *= 0.92; if (G.so && G.so[c]) G.so[c].cwTrig = G.day + 365;
    if (G.so) { G.so[c].stab = Math.max(0, G.so[c].stab - 25); }
    logMsg(`${cname(c)} defaults on its debt: half is written off, the economy shrinks and its credit rating falls to D`, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) { UI.notify('Your country has defaulted on its debt', 'bad'); UI.autoPause('event'); }
  },
  applyProg(c, p) {
    const per = p.gain / p.total;
    const fit = PROG[p.type].fit;
    for (const h of p.hexes) { if (G.owner[h] !== c) continue; G.hm[h] = Math.min(1.8, G.hm[h] * (1 + per * fit(h))); }
  },
  startProg(c, type, scope, area) {
    const e = G.ec[c];
    let hexes = [];
    if (scope === 'national') hexes = M.playable.filter(h => G.owner[h] === c);
    else if (scope === 'region') hexes = M.playable.filter(h => M.region[h] === area && G.owner[h] === c);
    else hexes = M.playable.filter(h => M.district[h] === area && G.owner[h] === c);
    hexes = Array.from(hexes);
    if (!hexes.length) return null;
    let out = 0; for (const h of hexes) out += M.out[h] * G.hm[h];
    out *= e.cal || 1;
    const cfg = { national: [36, 0.012, 0.04], region: [24, 0.12, 0.12], district: [18, 0.20, 0.20] }[scope];
    const cost = scope === 'national' ? e.gdp * cfg[1] : out * cfg[1];   // $bn per year while it runs
    const p = { id: (e.progs.reduce((m, x) => Math.max(m, x.id), 0) + 1), type, scope, area, total: cfg[0], left: cfg[0], cost: Math.max(0.005, cost), gain: cfg[2], hexes, started: G.day };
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
  projectCost(c, kind) { return Math.max(0.02, G.ec[c].gdp * PROJECTS[kind].cost); },
  projectDone(c, kind, h) {
    const e = G.ec[c];
    if (kind === 'fort') G.fort[h] = 1;
    if (kind === 'port') M.flags[h] |= 2;
    if (kind === 'mine') G.hm[h] = Math.min(2, G.hm[h] * 1.5);
    if (kind === 'univ') { e.univ = (e.univ || 0) + 1; G.hm[h] = Math.min(2, G.hm[h] * 1.05); }
    (G.projects = G.projects || []).push({ c, kind, h, d: G.day });
  },
  research(c) {
    const e = G.ec[c];
    const pts = Math.sqrt(Math.max(0.1, e.gdp)) * (e.edu / 4) * (1 + techFx(c, 'res') + 0.25 * planRamp(c, 'education') + 0.02 * (e.univ || 0) + (G.boost && G.boost[c] && G.boost[c].res > G.day ? 0.2 : 0));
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
        G.so[c].stab = Math.max(0, G.so[c].stab - 4);
        const gg = PLANS[t].g; for (let k = 0; k < 8; k++) if (gg[k] > 0) G.so[c].grp[k] -= 8;
      }
    }
    e.plans = list.map(t => e.plans.find(p => p.t === t) || { t, start: G.day });
    if (list.includes('kin') && !old.includes('kin') && G.dip) for (const n of Pol.neighbours(c)) Pol.addRel(c, n, -10);
  },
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
