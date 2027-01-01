/* Europe 2026 — economy: output, budget, debt, trade, programmes, national plans, mercenaries */
'use strict';

let PLANS;   // national plans. g: what the eight groups think of it
const PROG = {
  industry: { n: 'Industry', fit: h => (M.terrain[h] === 5 ? 1 : 0.2) + resAt(h, 0) * 0.3 + resAt(h, 1) * 0.3 + resAt(h, 2) * 0.3 },
  infra:    { n: 'Infrastructure', fit: h => 1 },
  farm:     { n: 'Agriculture', fit: h => M.food[h] > 0 ? Math.min(1.2, M.food[h] / STEP ** 2 * 50 + 0.2) : 0.05 },
  tourism:  { n: 'Tourism', fit: h => M.tour[h] > 0 ? 1 : 0.1 },
  energy:   { n: 'Energy', fit: h => 0 },   // power plants: own energy instead of output, see applyProg
};
let PROJECTS;
// how well a hex suits a programme, 0 to 1: it sets the price and the gain
function progFit(type, h) { return Math.min(1, PROG[type].fit(h)); }
let WARAID;        // aid to a country at war
const OLDDEBT = 96;   // months until most of the debt of the first day has run out
let EQUIP;         // the most equipment that money alone buys, see equipMax()
let WORRYV;   // when people begin to worry about the debt, and who is angry
const bustW = e => Math.min(1, Math.max(0, e.bankrupt || 0) / BUSTV.months);   // how little lenders trust a state after a bankruptcy: 1 on the first day, 0 when it is forgotten
let BUSTV;   // a bankrupt state: what others still lend it a year, and how fast prices can rise because of the rest
let PROGS, UNIS;   // programmes at the same time; universities in a country
fromData(({ rules: R }) => { ({ plans: PLANS, projects: PROJECTS, equipment: EQUIP, warAid: WARAID, bankrupt: BUSTV, programmes: PROGS, universities: UNIS, worry: WORRYV } = R.economy); });
function resAt(h, k) { return M.res[h * M.resNames.length + k] / 10 / STEP ** 2; }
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
// more or fewer people than on the first day, and what a railway or a pipeline adds (Line in home.js)
function hexPeople(h) { const v = M.pop[h] > 0 ? Math.min(1.5, G.pop[h] / M.pop[h]) : 1; return LINEF ? v * LINEF[h] : v; }

const Econ = {
  init() {
    Home.reset(); G.ec = []; G.hm = new Float32Array(M.N).fill(1); G.fort = new Uint8Array(M.N); G.pop = Float32Array.from(M.pop);
    G.world = { ePrice: 1.3, fPrice: 1.0 };
    for (let c = 0; c < NC(); c++) this.initCountry(c);
    // first pass of output so the starting GDP is the real one
    this.monthly(true);
  },
  initCountry(c, share) {
    const w = M.countries[c].w;
    const gdp = w.gdp * (share ?? 1);
    // the military budget of the first day: wages are what the brigades cost, the slider is the rest
    const army = G.units ? this.armyCost(c) : { men: 0, gear: 0, mercs: 0 }, war = enemiesOf(c).length > 0, wages = 100 * Force.need(c, army, { gdp }).wages / gdp, slider = Math.max(0.1, w.mil - wages);
    const mil = slider + wages, edu = w.edu, infra = 2.5, intel = 0.15;
    const rate = w.rate;
    const deficit0 = w.deficit, before = mil + edu + infra + intel - deficit0;
    G.ec[c] = {
      gdp, gdp0: gdp, prod: 1, debt: gdp * w.debt / 100, tax: w.rev, tax0: w.rev, mil: slider, mil0: slider, pay0: wages / (war ? FORCEV.war : 1), wel: 0, wel0: 0, edu, edu0: edu, infra, intel,
      infl: w.inf, gro: w.gro, rate, rating: 'BBB', print: false, bankrupt: 0, progs: [], plans: [], tech: [], doc: null,
      merc: 0, mercYear: 0, equip: 1, store: 0, trade0: null, eBal: 0, fBal: 0, trade: 0, debt0: gdp * w.debt / 100, paid: w.paid, share0: w.debt / 100, def0: war ? 2.5 : w.deficit,   // debt0 to def0: what the country is used to. A war budget is nothing to get used to
     
      last: {}, aidIn: 0, sanctioned: 0,
    };
    // welfare gets what is left over, after the same interest as in every monthly round
    { const e = G.ec[c]; Learn.begin(c, e); e.wel = e.wel0 = Math.max(6, w.rev - before - 100 * this.interest(c, e) / gdp) - e.rnd; }
    if (!M.countries[c].dyn) { const e = G.ec[c]; e.equip = Math.min(1, this.equipTarget(this.budget(c, e, army))); }
    { const gap = defOf(c).natoGear; if (gap && !M.countries[c].dyn && G.day < 1) { G.ec[c].gap = gap; G.ec[c].equip -= gap; } }   // the end of NATO: its gear, stores and repair are gone
    // a state born in play works with the land, the prices and the military budget of the one it left
    const par = M.countries[c].dyn ? G.ec[M.countries[c].parent] : null;
    if (par) { const e = G.ec[c]; e.cal = par.cal; e.prod = par.prod; e.mil = par.mil; e.mil0 = par.mil0; e.pay0 = par.pay0; e.equip = Math.min(1, par.equip || 1); e.infl = par.infl; e.fresh = 1; const r = e.rnd; Object.assign(e, Learn.inherit(par)); e.wel += r - e.rnd; e.wel0 += r - e.rnd; }
  },
  // monthly economy for every country
  monthly(first) {
    const nC = NC(); if (!first) Line.monthly();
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
    for (const e of G.ec) if (e) e.aidIn = e.aidOut = e.armsIn = 0;
    if (G.dip) for (const a of G.dip.aid) if (G.ec[a.f] && G.ec[a.t]) { if (a.f !== G.player && enemiesOf(a.t).length) a.amt = Math.max(a.amt, this.aid(a.f, a.t)); G.ec[a.f].aidOut += a.amt; this.aidGot(G.ec[a.t], a); }
    for (let c = 0; c < nC; c++) if (G.ec[c] && defOf(c).armedBy) { const k = Force.patron(c); if (k >= 0) G.ec[k].aidOut += this.armyCost(c).gear * FORCEV.repair; }
    // weapons from friends go to a store: it pays for new gear, and a third of it reaches the brigades every month
    for (const e of G.ec) if (e) { e.drawn = (e.store || 0) / WARAID.months * 12; e.store = Math.max(0, (e.store || 0) - e.drawn / 12) + e.armsIn / 12; }
    // food first, then the market of the month, then every country counts with it (trade.js)
    for (let c = 0; c < nC; c++) if (G.ec[c]) Object.assign(G.ec[c], this.food(c, G.ec[c], accF[c])); Trade.open_month(first); for (let c = 0; c < nC; c++) if (G.ec[c] && G.dip) Peace.abroad(c, G.ec[c]);
    for (let c = 0; c < nC; c++) this.country(c, accO[c], accT[c], accE[c], accF[c], first, allO[c], allT[c]);
    // world food price: 5% less food in the world than on day 1 makes it 15% dearer over time
    let made = 0, need = 0; for (const e of G.ec) if (e) { made += e.fS || 0; need += e.fD || 0; }
    const r = (made - Trade.foodLost()) / Math.max(0.01, need);   // food that nobody can fetch is missing, too
    if (first || !G.world.f0) G.world.f0 = r;
    else G.world.fPrice += (Math.max(0.6, Math.min(2.5, 1 - 3 * (r / G.world.f0 - 1))) - G.world.fPrice) * 0.15;
    if (!first) { Trade.prices(); Learn.monthly(); }
  },
  // all that c owes: to the banks, and to other states
  owes: (c, e = G.ec[c]) => e.debt + (G.dip ? Loan.all(c) : 0),
  // What new debt costs, in percent a year: more with a worse credit rating, a debt over 90% of output (or over that of the first day, if it was higher), in war and after a bankruptcy. The part for the debt ends at 10 points,
  // or a state that has lost its land would owe without end
  rate(c, e = G.ec[c]) { return Math.max(0.5, e.rate + Rating.interest(e) + techFx(c, 'rate') - planRamp(c, 'fiscal') + Math.min(10, Math.max(0, this.owes(c, e) / e.gdp - Math.max(0.9, e.share0 || 0)) * 3) + BUSTV.interest * bustW(e) + (enemiesOf(c).length ? 1.5 : 0)); },
  // what c pays its lenders, $bn a year. debt0: the debt of the first day, at the old and lower rate (paid) until it runs out
  interest(c, e = G.ec[c], rate = this.rate(c, e)) { const all = Math.max(0, e.debt), old = Math.min(all, e.debt0 || 0); return (old * (e.paid ?? rate) + (all - old) * rate) / 100; },   // debt below zero is the state reserve: no interest
  // How much the debt has grown above what the country is used to, in points of a year's output: people read it in the papers long before the state is bankrupt. After some years people are used to it (e.debtU), so only a debt that keeps growing hurts. Not while it defends itself
  worry(c, e = G.ec[c]) { const V = WORRYV; return (e.wait || 0) > G.day ? 0 : within((this.owes(c, e) / e.gdp - (e.debtU ?? Math.max(V.from, e.share0 || 0)) - V.free) * 100, 0, 100); },
  // Aid of c to t, $bn a year. To a country at war 0.1% of what the giver makes; in peace a part of what the receiver makes: small, usual or big (size 0 to 2)
  aid(c, t, size = 1) { const V = DEEDV.aid, y = G.ec[c].gdp; return +(enemiesOf(t).length ? y * V.war : Math.min(y * V.most, G.ec[t].gdp * V.sizes[size])).toPrecision(4); },
  // how much aid is felt there, 0 to 1: the first money counts most
  aidFelt: (t, v) => Math.min(1, v / G.ec[t].gdp / DEEDV.aid.full) ** DEEDV.aid.curve,
  // aid to a country at war is half money, half weapons
  aidGot(e, a) { const w = enemiesOf(a.t).length ? a.amt * WARAID.weapons : 0; e.aidIn = (e.aidIn || 0) + a.amt - w; e.armsIn = (e.armsIn || 0) + w; },
  // Prices abroad, for parties and spies: a big country is dearer, but not as many times as it is bigger. As for a country that makes $300 bn
  abroad: t => 300 * Math.sqrt(G.ec[t].gdp / 300),
  // yearly growth of productivity in percent: how output moves when nothing else happens
  trend(c, e = G.ec[c]) {
    let g = e.gro;
    g += Tax.growth(c, e) + Welfare.growth(e) + Rating.growth(e) + People.growth(c);
    g -= Math.max(0, e.infl - 10) * 0.08;
    if (enemiesOf(c).length) g -= 1.5;
    if (planRamp(c, 'fiscal') > 0) g -= 0.5;
    g += 0.2 * planRamp(c, 'industry');
    { const p = e.plans.find(x => x.t === 'education'); if (p) g += 0.4 * Math.max(0, Math.min(1, (G.day - p.start - 720) / 720)); }   // from year 3, in full from year 4
    g += (e.infra - 2.5) * 0.2 + (e.edu - e.edu0) * 0.1;
    g -= (e.sanctioned || 0) * DEEDV.sanction.growth;
    if (typeof Econ2 !== 'undefined') g += Econ2.growthAdj(c, e);
    return g;
  },
  // ---- more parts of the monthly round. Like rate() and trend() they only read and answer, so a forecast can ask them with a changed copy of e
  energyNeed(c, e = G.ec[c]) { return (M.countries[c].w.meta || { eDemand: 1 }).eDemand * Math.pow(Math.max(0.2, e.gdp / e.gdp0), 0.85) * (1 + techFx(c, 'eDem')); },
  energyOwn(c, e = G.ec[c]) { const m = M.countries[c].w.meta || { eDemand: 1, eDomestic: 0 }; return m.eDomestic + m.eDemand * (techFx(c, 'eDom') + 0.12 * planRamp(c, 'energy') + (e.eBoost || 0) + (e.pipe || 0)); },   // without the mines. eBoost: power plants built, pipe: pipelines that work, as shares of our demand
  foodMul(c, e = G.ec[c]) { return (1 + techFx(c, 'food') + 0.15 * planRamp(c, 'rural') - 0.05 * planRamp(c, 'industry')) * Tax.food(c, e); },
  // The budget of a year in $bn. army: from armyCost(). milSpend: the slider, for gear, ships and aircraft; wages come on top.
  // forces: the part of both that serves the brigades, with the weapons of friends
  budget(c, e = G.ec[c], army = this.armyCost(c)) {
    const Y = e.gdp, so = G.so && G.so[c];
    const customs = Trade.ready() ? Tariff.income(c) : 0, tolls = Trade.ready() ? Tariff.tolls(c) : 0, revenue = customs + tolls + Y * Tax.comes(c, e) / 100 * (1 + techFx(c, 'tax')) * (so && so.ohal > 0 ? 0.95 : 1);
    // a state that has lost its land can't pay the wages of the army it had: they take at most a part of all that comes in
    const aid = e.aidIn || 0, { wages: wageNeed, gear: gearNeed, all: upkeepNeed } = Force.need(c, army, e), wages = Math.min(wageNeed, FORCEV.most * (revenue + aid)), milSpend = Y * e.mil / 100, arms = e.drawn || 0, gearSpend = FORCEV.part * milSpend + arms, forces = FORCEV.part * (milSpend + wages) + arms;
    let progCost = 0; for (const p of e.progs) if (p.left > 0) progCost += p.cost; progCost += Line.cost(c);
    const planCost = PlanCost.all(c, e) - Y * 0.01 * planRamp(c, 'fiscal');
    const rate = this.rate(c, e), interest = this.interest(c, e, rate);
    const extra = e.base > 0 ? Y * 0.001 : 0, aidOut = e.aidOut || 0;   // extra: the old alliance base
    const spend = milSpend + wages + Y * (e.wel + e.edu + e.infra + e.intel + (e.rnd || 0)) / 100 + progCost + planCost + interest + extra + aidOut + (e.repOut || 0), abroad = (e.repIn || 0) + (e.stakeIn || 0);   // abroad: payments of other states, and the profit of what we own there
    // a bankrupt state finds nobody who lends it more than a little: the rest of the gap is printed, and prices rise
    const gap = spend - revenue - aid - abroad - (e.print ? Y * 0.04 : 0), forced = e.bankrupt > 0 ? Math.max(0, gap - Y * BUSTV.lend / Math.max(0.1, bustW(e))) : 0, printed = (e.print ? Y * 0.04 : 0) + forced, balance = forced - gap;
    return { customs, tolls, revenue, spend, interest, milSpend, wages, wageNeed, gearNeed, gearSpend, forces, upkeepNeed, progCost, planCost, extra, balance, aid, aidOut, abroad, repOut: e.repOut || 0, printed, forced, rate };
  },
  // brigs: how many, men: who gets wages, gear: the price of all their weapons, mercs: brigades of mercenaries, who bring their own
  armyCost(c) { const f = Force.soviet(c) ? FORCEV.soviet : 1; let brigs = 0, men = 0, gear = 0, mercs = 0; for (const u of G.units) if (u.c === c) { brigs++; if (u.merc) mercs++; else { men += Force.paid(u.t, u.men); gear += TYPES[u.t].gear * f; } } return { brigs, men, gear, mercs }; },
  // equipment that a military budget pays for in the long run; every month a tenth of the way
  // Wages alone buy no weapons: without money for repair the gear is gone
  equipTarget(L) { const r = L.forces / Math.max(1e-4, L.upkeepNeed), g = L.gearSpend / Math.max(1e-5, L.gearNeed); return Math.min(r >= 1 ? Math.min(EQUIP, 0.95 + 0.15 * (r - 1)) : 0.95 * r, g < 1 ? g : EQUIP); },
  // above that: our own production, the old alliance base and the arms economy of a total war. gap: what NATO brought and is missing now
  equipMore(e) { return (e.lineEq || 0) - (e.gap || 0) + (e.base > 0 ? 0.05 : 0) + (e.arms || 0); },
  gapStep(e) { return 0.0055 * Math.max(0.4, Math.min(2.5, e.mil / Math.max(0.1, e.mil0))); },   // the gear that NATO brought is replaced in about three years, sooner with more money
  equipMax(e) { return EQUIP + this.equipMore(e); },   // the one limit of equipment, for everything that changes it
  SANC: { out: 0.1, trade: 0.2 }, ABROAD: 0.5, ENERGY: 0.065,   // what sanctions of the full weight take from output and from foreign trade; how much of the trade balance counts as output. trade: banks, insurance, everything that is not one of the goods. The goods themselves are stopped in trade.js
  // what the harvest gives and what the people eat
  food(c, e, fProd) { const m = M.countries[c].w.meta || { fDemand: 1 }; return { fS: fProd * this.foodMul(c, e), fD: m.fDemand * (G.popTotal && G.popTotal[c] > 0 ? G.popTotal[c] / Math.max(1, M.countries[c].pop) : 1) }; },   // a state born this month has no count yet
  // energy, food, sanctions and foreign trade of c with these harvests: for the monthly round, and for a forecast with a copy of e
  trading(c, e, eProd, fProd) {
    const e0 = eProd + this.energyOwn(c, e) - this.energyNeed(c, e), eBal = e0 + Deal.gas(c), sanctioned = G.dip ? Pol.sanctionWeight(c) : 0;
    const { fS, fD } = this.food(c, e, fProd), fBal = fS - fD, q = Trade.now(), on = q && c < q.n;   // what has changed for c since the market of this month counts at the world price
    const t = on ? q.T[c] + (q.TE[c] + (e0 - q.e[c]) * this.ENERGY * G.world.ePrice) / this.ABROAD - q.TE[c] + (fBal - q.f[c]) * 0.25 * G.world.fPrice : eBal * this.ENERGY * G.world.ePrice / this.ABROAD + fBal * 0.25 * G.world.fPrice; return { eBal, fS, fD, fBal, sanctioned, trade: t - Math.abs(t) * sanctioned * this.SANC.trade };
  },
  total: (e, x, o, t) => ((o + t * x.tourMul) * x.mul + (e.trade - e.trade0) * Econ.ABROAD) * x.hit,   // output before the measure of the map. x: outMul, o and t: what the hexes give
  // Output of c on the next 1st when nothing else happens: unrest goes its way until then, and the round counts with the wars, sanctions, trade and losses
  // of now. Asked before and after a deed, the difference is what the deed brings by that day. Changes nothing
  nextGdp(c) {
    const day = this.first(), land = ctrlHexes(c), e = { ...G.ec[c] }; let v = e.gdp; if (!land.length || e.trade0 == null) return v;
    const round = () => {
      const keep = lossMap(); let o = 0, t = 0, en = 0, f = 0;
      for (const h of land) { const a = hexEff(h, c), w = G.hm[h] * a, k = hexPeople(h) * (keep ? keep[h] : 1); o += M.out[h] * w * k; t += M.tour[h] * w * k; en += M.energy[h] * a * Math.max(1, G.hm[h]); f += M.food[h] * w; }
      Object.assign(e, this.trading(c, e, en, f)); v = this.total(e, this.outMul(c, e), o, t) * (e.cal || 1) * (1 - BUSTV.output * bustW(e)) * Timed.country(c);
    };
    Soc.ahead(c, land, day, day % 5 ? { [day]: round } : {}, d => { if (d === day) round(); }); return v;   // on such a day unrest moves first
  },
  // points of inflation a month
  inflStep(c, e = G.ec[c], eDem = this.energyNeed(c, e)) {
    const target = Math.max(2, e.infl0 ?? M.countries[c].w.inf);
    let dInf = (Math.min(target, 4) - e.infl) * 0.04;
    if (e.print) dInf += 1.2; if (e.last && e.last.forced > 0 && e.bankrupt > 0) dInf += Math.min(BUSTV.most, 30 * e.last.forced / e.gdp);   // 4% of the output a year: 1.2 points a month
    if (enemiesOf(c).length) dInf += 0.15;
    if (e.eBal < 0) dInf += Math.min(0.3, -e.eBal / eDem * 0.3) * (G.world.ePrice - 1);
    if (e.fBal < 0) dInf += Math.min(0.3, -e.fBal / Math.max(0.01, e.fD) * 0.3) * (G.world.fPrice - 1);
    { const q = Trade.now(); if (q && c < q.n) dInf += Math.min(0.3, q.tarCost[c] / e.gdp * 15) + Math.min(0.5, q.shortCost[c] / e.gdp * 8); }   // tariffs make goods dearer, and so does what cannot be bought
    return dInf;
  },
  /* ---- Forecasts. They ask the parts of the monthly round and change nothing. Always: now, then (after), day (when it is reached).
     whatIf(c, { tax: 25 })  a slider (tax, mil, wel, edu, infra, intel) or { lines: Econ2.moved(lines, 'exp', 0.5) }
     whatIf(c, { prog: 'industry', scope: 'region', area: 12 })   a programme, before it starts or while it runs
     whatIf(c, { proj: 'mine', h: 4711 })                         a project, before it starts or while it is built
     Local.whatIf(c, 'police', 'district', 34)                    a local measure (local.js)
     rows: the numbers in the form of Res, the most important first, at most four */
  whatIf(c, change) { return change.prog ? this.progWay(c, change) : change.proj ? this.projWay(c, change.proj, change.h, change.g) : this.slideWay(c, change); },
  first(n = 1) { return monthOn(n); },   // the n-th 1st of a month from today
  firstFrom(day) { let n = 0; while (this.first(n) < day) n++; return this.first(n); },   // the first 1st that is not before this day
  // Sliders. now, then: today and what things move toward in the end. from: the day from which the money counts.
  // year: { now, then }, today's numbers and those after twelve monthly rounds: today plus what the change alone brings. day: the last of these rounds
  slideWay(c, change) {
    const e0 = Econ2.ensure(c), army = this.armyCost(c), t0 = this.trend(c, e0), minor = Soc.minorityMood(c), unrest = Soc.unrestNow(c);   // the land stays as it is: counted once
    const look = more => {
      const e = { ...e0, ...more }; e.trend = this.trend(c, e); e.growth = (e.growth ?? t0) + e.trend - t0; if (more.lines) Object.assign(e, Econ2.goods(e)); e.sci = Learn.sciAim(c, e);
      const b = this.budget(c, e, army), grp = Soc.groupTarget(c, e, minor), eq = this.equipMore(e);
      return { revenue: b.revenue, spend: b.spend, balance: b.balance, trend: e.trend, equip: Math.max(0.3, Math.min(this.equipMax(e), this.equipTarget(b) + eq)), infl: this.inflStep(c, e), research: Learn.rate(c, e), jobless: Econ2.jobsTarget(c, e), grp, stab: Soc.stabTarget(c, e, grp, unrest) };
    };
    const now = { stab: G.so[c].stab, grp: [...G.so[c].grp], trend: t0, equip: e0.equip, infl: e0.infl, unemp: e0.unemp, research: Learn.rate(c) };
    const a = this.inYear(c, {}, army, t0, minor, unrest), b = this.inYear(c, change, army, t0, minor, unrest), lim = { stab: [0, 100], equip: [0.3, 9], infl: [-1, 200], unemp: [1.5, 35] }, then = { grp: now.grp.map((v, k) => Math.max(-100, Math.min(100, v + b.grp[k] - a.grp[k]))) };
    for (const k in now) if (k !== 'grp') { const [lo, hi] = lim[k] || [-1e9, 1e9]; then[k] = Math.max(lo, Math.min(hi, now[k] + b[k] - a[k])); }
    return { now: look({}), then: look(change), from: this.first(), day: this.first(12), year: { now, then } };
  },
  // twelve monthly rounds with other sliders, when nothing else happens. less: a gap, see below, that is open already
  inYear(c, change, army, t0, minor, unrest, n = 12, less = {}) {
    const so = G.so[c], d = k => less[k] || 0, e = { ...G.ec[c], ...change }, gr = (e.growth ?? t0) - d('gr'); let grp = so.grp.map((v, k) => v - d('g' + k)), st = so.stab - d('stab'), out = 1 - d('gdp'); const poor0 = e.poor || 0, calm0 = unrest ?? Soc.unrestNow(c), mod = grp.map((_, k) => -d('m' + k)); for (const k of ['equip', 'infl', 'unemp']) e[k] -= d(k); e.trend = this.trend(c, e); Object.assign(e, Econ2.goods(e));
    for (let m = 1; m <= n; m++) {
      e.growth = gr + (e.trend - t0) * m / 12; out *= 1 + e.trend / 1200;
      const L = this.budget(c, e, army); if (e.gap) e.gap = Math.max(0, e.gap - this.gapStep(e)); e.equip = this.equipNext(e, L); e.poor = Welfare.next(e); e.infl += this.inflStep(c, e); e.debt -= L.balance / 12; e.sci = Learn.sciNext(c, e);
      const tg = Soc.groupTarget(c, e, minor); grp = grp.map((v, k) => v + (Math.max(-100, Math.min(100, tg[k] + mod[k])) - v) * GRPSTEP); mod.forEach((v, k) => { mod[k] = v * MODSTEP; }); st += (Soc.stabTarget(c, e, grp, calm0 + ((e.poor || 0) - poor0) * HOMEV.welfare.poor.unrest) - st) * STABSTEP;
      const [w, u] = Econ2.goodsMood(e.consX, grp), say = (k, v) => { grp[k] += v; mod[k] += v; }; say(2, w); say(6, u); e.infl -= Econ2.goodsPrice(e.consX);
      e.unemp += (Econ2.jobsTarget(c, e) - e.unemp) * JOBSTEP; const [a, s] = Econ2.jobsMood(e.unemp, c); say(2, a); st += s;
      Econ2.getUsed(e); e.trend = this.trend(c, e);
    }
    return { stab: st, grp, trend: e.trend, equip: e.equip, infl: e.infl, unemp: e.unemp, research: Learn.rate(c, e), gr: e.growth, out, mod };
  },
  // The gap that a moved slider opens: what we have, less what we would have with the old value (old), after n monthly rounds. less: the gap so far.
  // Twelve rounds from today are the promise. One round every month, from the country as it really is, adds up to what came of it. gdp: a share of output
  gap(c, old, less, n) {
    const e = Econ2.ensure(c), army = this.armyCost(c), t0 = this.trend(c, e), minor = Soc.minorityMood(c), unrest = Soc.unrestNow(c), a = this.inYear(c, {}, army, t0, minor, unrest, n), b = this.inYear(c, old, army, t0, minor, unrest, n, less || {});
    const r = { growth: a.trend - b.trend, gr: a.gr - b.gr, gdp: a.out - b.out }; for (const k of ['stab', 'equip', 'infl', 'unemp']) r[k] = a[k] - b[k]; a.grp.forEach((v, k) => { r['g' + k] = v - b.grp[k]; const m = a.mod[k] - b.mod[k]; if (m) r['m' + k] = m; }); return r;
  },
  equipNext(e, L) { const more = this.equipMore(e), v = e.equip + (this.equipTarget(L) - e.equip) * 0.1; return Math.max(0.3, Math.min(this.equipMax(e), v + more * 0.1)); },   // equipment a month later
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
      const u = 2 * p.gain * p.left / p.total * p.share * (M.countries[c].w.meta || { eDemand: 1 }).eDemand; now.energy = e.eBal; then.energy = e.eBal + u; r.saves = u * this.ENERGY * G.world.ePrice * (e.cal || 1);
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
  projWay(c, kind, h, g) {
    const e = G.ec[c], o = Ops.find(x => x.k === 'proj' && x.c === c && x.h === h && x.p === kind), day = o ? o.e : G.day + PROJ_DAYS[kind], out = this.placeOut([h], c), r = { now: { out }, then: { out }, day, price: this.projectCost(c, kind), rows: [] };
    const grow = f => { r.then.out = this.placeOut([h], c, () => Math.max(G.hm[h], Math.min(2, G.hm[h] * f))); r.rows.push({ k: 'out', n: 'Output there', from: out, to: r.then.out }); };
    if (kind === 'fac') { const k = g || (o && o.g) || Works.best(c, h)[0].g; r.now.out = 0; r.then.out = Math.max(0, Works.gain(c, k)); r.rows.push({ k: 'out', n: 'Our output', from: e.gdp, to: e.gdp + r.then.out }); }
    if (kind === 'fort') { r.now.def = G.fort[h] ? PROJECTS.fort.def : 1; r.then.def = PROJECTS.fort.def; r.rows.push({ k: 'def', from: r.now.def, to: r.then.def }); }
    if (kind === 'port') { r.now.sail = !!(M.flags[h] & 2); r.then.sail = true; r.rows.push({ k: 't', n: 'Brigades can sail', from: r.now.sail ? 'yes' : 'no', to: 'yes', g: 1 }); }
    if (kind === 'mine') { grow(this.mineGain(c, h)); if (M.energy[h] > 0) { const f = v => M.energy[h] * hexEff(h, c) * Math.max(1, v); r.now.energy = e.eBal; r.then.energy = e.eBal + f(Math.min(2, G.hm[h] * this.mineGain(c, h))) - f(G.hm[h]); r.rows.push({ k: 'energy', from: r.now.energy, to: r.then.energy }); } }
    if (kind === 'univ') { r.now.research = Learn.rate(c); r.then.research = Learn.rate(c, { ...e, univ: (e.univ || 0) + 1 }); r.rows.push({ k: 'research', from: r.now.research, to: r.then.research }); grow(this.buildGain(c, h, 'univ')); if (!Res.shows(r.rows[0])) r.rows.reverse(); }   // the first row is what the report is about: +2% is less than a point in a small country
    return r;
  },
  // what stands between the output of the hexes and the output of the country: tourism alone, everything, and sanctions, which cost output at once
  outMul(c, e = G.ec[c]) {
    const so = G.so && G.so[c]; let tourMul = 1 + 0.07 * planRamp(c, 'tourism');
    // tourism collapses near war and unrest
    if (enemiesOf(c).length > 0) tourMul *= 0.5;
    if (so && so.ohal > 0) tourMul *= 0.5;
    // law and emergency penalties
    const lawPen = so ? Soc.families(c).out : 0, ohalPen = so && so.ohal > 0 ? 0.03 : 0, ideoTrade = so ? (IDEO[Pol.fam(c)] || IDEO.cr).trade : 0, unionB = G.dip ? Pol.unionBonus(c) : 0;
    return { tourMul, mul: e.prod * (1 + techFx(c, 'out')) * (1 + 0.01 * planRamp(c, 'infra')) * (1 - lawPen - ohalPen + ideoTrade * 0.3 + unionB), hit: 1 - this.SANC.out * (e.sanctioned || 0) };
  },
  // Output of some hexes in $bn a year, by the same rule as the monthly round: all hexes of a country together, and its trade, are its GDP.
  // It counts what c holds of them (without c: what everybody holds). hm: h => another value of the place, for a forecast. land = 0: only tourism
  placeOut(hexes, c = -1, hm = h => G.hm[h], land = 1) {
    const keep = lossMap(hexes), F = []; let o = 0;
    for (const h of hexes) {
      const k = G.ctrl[h], e = G.ec[k]; if (!e || (c >= 0 && k !== c)) continue;
      const f = F[k] || (F[k] = (() => { const x = this.outMul(k, e); return { t: x.tourMul, a: x.mul * x.hit * (e.cal || 1) * (1 - BUSTV.output * bustW(e)) * Timed.country(k) }; })());
      o += (M.out[h] * land + M.tour[h] * f.t) * hm(h) * hexEff(h, k) * hexPeople(h) * (keep ? keep[h] : 1) * f.a;
    }
    return o;
  },
  // Land that becomes ours in a peace: what it adds to our output on the next 1st (now), and when it is fully integrated and calm (full), in $bn a year.
  // What we get from it today, as land we only hold, is taken off. day: when it is fully integrated, on average
  landGain(c, hs) {
    const e = G.ec[c], x = this.outMul(c), a = x.mul * x.hit * (e.cal || 1) * (1 - BUSTV.output * bustW(e)) * Timed.country(c), keep = lossMap(), nat = natCul(c), k2 = hasPlan(c, 'unity') ? 2 : 1; let now = 0, full = 0, step = 0;
    for (const h of hs) { const v = (M.out[h] + M.tour[h] * x.tourMul) * G.hm[h] * hexPeople(h) * a, q = keep ? keep[h] : 1, has = G.ctrl[h] === c ? v * q * hexEff(h, c) : 0; now += v * q * hexEff(h, c, 0) - has; full += v - has; step += (1 + 2 * closeness(M.cul1[h], nat)) * k2; }
    return { now, full, day: hs.length ? monthOn(Math.ceil(100 * hs.length / step)) : G.day };
  },
  // What stands between the value of a place and its output, as factors: to name what else pulled at it
  outParts(hexes, c) {
    const keep = lossMap(), e = G.ec[c], x = this.outMul(c); let a = 0, b = 0, p = 0, d = 0;
    for (const h of hexes) if (G.ctrl[h] === c) { const v = (M.out[h] + M.tour[h] * x.tourMul) * G.hm[h], f = hexEff(h, c), q = hexPeople(h); a += v; b += v * f; p += v * f * q; d += v * f * q * (keep ? keep[h] : 1); }
    return { order: b / (a || 1), men: p / (b || 1), dmg: d / (p || 1), prod: e.prod, hit: x.hit, bust: 1 - BUSTV.output * bustW(e), short: Timed.country(c) };
  },
  OUTWHY: { order: 'unrest and integration', men: 'the number of people and new railways', dmg: 'damage', prod: 'growth of the whole country', hit: 'sanctions on us', bust: 'bankruptcy', short: 'losses in the whole country' },
  outWhy(hexes, c, at) { const now = this.outParts(hexes, c), v = this.placeOut(hexes, c); return rest => Slow.most(Object.keys(now).map(k => [this.OUTWHY[k], v * Math.log((now[k] || 1e-9) / (at[k] || 1e-9))]), rest); },
  // out0 and tour0: the same without short losses, for the memory of growth
  country(c, out, tour, eProd, fProd, first, out0 = out, tour0 = tour) {
    const e = G.ec[c]; if (!e) return;
    const w = M.countries[c].w, eDem = this.energyNeed(c, e);
    // energy and food balance (units), traded on the world market
    Object.assign(e, this.trading(c, e, eProd, fProd)); if (e.trade0 === null || first) e.trade0 = e.trade;
    const x = this.outMul(c, e), total = (o, t) => this.total(e, x, o, t);
    if (first) e.cal = e.gdp0 / Math.max(0.001, total(out, tour));
    const f = (e.cal || 1) * (1 - BUSTV.output * bustW(e)), clean = Math.max(0.01, total(out0, tour0) * f);   // clean: without short losses
    e.gdp = Math.max(0.01, total(out, tour) * f * (first ? 1 : Timed.country(c)));
    if (e.fresh) { e.fresh = 0; e.gdp0 = e.gdp; e.debt = e.debt0 = e.gdp * w.debt / 100 * 0.5; }   // its real size is known now
    // growth: output now against twelve months ago. hist keeps the last twelve months without short losses, so the end of a strike is no boom
    if (first || !e.hist) e.hist = pastYear(clean, first ? e.gro : e.growth ?? e.gro, 12);
    const g = e.trend = this.trend(c, e);
    if (first) return;
    e.growth = (e.gdp / e.hist[0] - 1) * 100;
    e.hist.shift(); e.hist.push(+clean.toPrecision(6));   // six digits are enough here and keep the save small
    e.prod *= 1 + (g - People.rate(c) / 10) / 1200;   // the rest of the growth is more, or fewer, people
    // budget ($bn per year)
    const Y = e.gdp, army = this.armyCost(c), L = e.last = this.budget(c, e, army);
    e.merc = army.mercs; e.refill0 = e.refill || 0; e.refill = 0;   // refill0: gear for replaced losses in the last month
    if (e.gap) e.gap = Math.max(0, +(e.gap - this.gapStep(e)).toFixed(5));
    e.equip = this.equipNext(e, L); e.poor = Welfare.next(e);
    if (e.base > 0) e.base--;
    e.debt -= L.balance / 12; e.debt0 = Math.min(e.debt0 || 0, Math.max(0, e.debt)) * (1 - 1 / OLDDEBT);   // old loans run out, and new ones take their place
    // inflation
    e.infl0 ??= M.countries[c].w.inf;
    e.infl = Math.max(-1, Math.min(200, e.infl + this.inflStep(c, e, eDem)));
    // projects and programmes progress
    for (const p of e.progs) if (p.left > 0) { p.left--; this.applyProg(c, p); if (!p.left && c === G.player) this.progEnd(c, p); }
    e.progs = e.progs.filter(p => p.left > 0 || G.day - p.started < 30 * 48);
    // credit rating and bankruptcy
    const dr = this.owes(c, e) / Y, ir = L.interest / Math.max(0.001, L.revenue);
    if (e.debtU == null) e.debtU = Math.max(WORRYV.from, e.share0 || 0); e.debtU = Math.max(WORRYV.from, e.debtU + (dr - e.debtU) * WORRYV.used);
    Rating.put(c, e, dr, ir);
    if (e.bankrupt > 0) e.bankrupt = Math.max(0, e.bankrupt - Rating.back(c, e));
    else if ((ir > 0.38 || dr > 2.6) && G.day > 60 && !Rating.waits(c)) this.default(c);
  },
  default(c) {
    const e = G.ec[c];
    e.debt *= 0.5; e.debt0 *= 0.5; e.bankrupt = BUSTV.months; e.prod *= 0.92; if (G.so && G.so[c]) G.so[c].cwTrig = G.day + 365;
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
    const p = this.planProg(c, type, scope, area); if (p && c === G.player) this.progOpen(c, p); if (p) { G.ec[c].progs.push(p); G.ec[c].invested = (G.ec[c].invested || 0) + p.cost * p.left / 12; }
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
    const cfg = { national: [36, 0.024, 0.014, 0.04], region: [24, 0.12, 0.045, 0.12], district: [18, 0.24, 0.07, 0.2] }[scope], gain = cfg[type === 'energy' ? 3 : 2];   // months, price, gain, and the part of the need that power plants cover
    let cost = out * (e.cal || 1) * e.prod * cfg[1];   // $bn per year while it runs
    if (type === 'industry') cost *= 1 - 0.2 * planRamp(c, 'industry');
    // power plants cost 1.25 years of what the same energy costs on the world market at the normal price
    if (type === 'energy') cost = 2 * gain * share * (M.countries[c].w.meta || { eDemand: 1 }).eDemand * 0.16 * (e.cal || 1) * 1.25 / (cfg[0] / 12);
    return { id: (e.progs.reduce((m, x) => Math.max(m, x.id), 0) + 1), type, scope, area, total: cfg[0], left: cfg[0], cost: Math.max(0.005, cost), gain, w, share, hexes, started: G.day };
  },
  // debt below zero is money the state has put aside
  debtText(c) { const e = G.ec[c]; return e.debt < 0 ? `reserve ${money(-e.debt)}` : `debt ${(this.owes(c, e) / e.gdp * 100).toFixed(0)}% of GDP`; },
  // a fort is the same work everywhere. What grows with the country costs more in a big one, but not as many times as it is bigger
  projectCost(c, kind) { const p = PROJECTS[kind]; return p.price ?? Math.max(0.02, this.abroad(c) * p.cost); },
  // may this be built here? Gives the reason for the button
  canProject(c, kind, h) {
    const no = why => ({ ok: false, why }), here = p => (G.projects || []).some(x => x.kind === p && x.h === h);
    if (G.owner[h] !== c) return no('Not our land'); if (G.ctrl[h] !== c) return no(`${cname(G.ctrl[h])} holds this land`);
    if (Ops.find(o => o.k === 'proj' && o.c === c && o.h === h && o.p === kind)) return no('Under construction');
    if (kind === 'fort' && G.fort[h]) return no('Built');
    if (kind === 'port') { if (M.flags[h] & 2) return no('Built'); if (!(M.flags[h] & 1)) return no('Not on the coast'); }
    if (kind === 'mine') { if (here('mine')) return no('Already a mine'); if (!M.resNames.some((_, k) => M.res[h * M.resNames.length + k])) return no('No resource here'); }
    if (kind === 'fac') { const w = Works.no(c, h); if (w) return no(w); }
    if (kind === 'univ') { if (here('univ')) return no('Already a university'); if (M.terrain[h] !== 5) return no('Only in a city'); if (this.unis(c) >= UNIS) return no(`${UNIS} of ${UNIS} built`); }
    return { ok: true, why: '' };
  },
  unis(c) { return (G.ec[c].univ || 0) + (G.ops || []).filter(o => o.k === 'proj' && o.c === c && o.p === 'univ').length; },
  // a mine adds up to half of the output of its hex, a university a twentieth, but never more than a fifth of its price a year
  buildGain(c, h, kind) { const e = G.ec[c], V = PROJECTS[kind]; return 1 + Math.min(V.adds, V.back * this.projectCost(c, kind) / Math.max(1e-6, M.out[h] * G.hm[h] * (e.cal || 1) * e.prod)); },
  mineGain(c, h) { return this.buildGain(c, h, 'mine'); },
  // what the button says a project brings in this hex
  projText(c, kind, h) {
    if (kind === 'univ') return `${PROJECTS.univ.d}. ${this.unis(c)} of ${UNIS} built`;
    if (kind === 'fac') { const b = this.canProject(c, 'fac', h).ok ? Works.best(c, h)[0] : null; return b ? `Best here: ${lowFirst(Works.name(b.g))}, about +${money(Math.max(0, b.v))} a year` : PROJECTS.fac.d; }
    if (kind !== 'mine' || !this.canProject(c, 'mine', h).ok) return PROJECTS[kind].d;
    const w = this.projWay(c, 'mine', h), f = Math.max(0, w.then.out / (w.now.out || 1) - 1);   // the same numbers as the forecast
    return `Output here +${money(Math.max(0, w.then.out - w.now.out))} a year${M.energy[h] > 0 ? `, its energy +${Math.round(f * 100)}%` : ''}`;
  },
  projectDone(c, kind, h, g) {
    const e = G.ec[c];
    if (kind === 'fac') { Works.add(h, g || Works.best(c, h)[0].g, Works.size(c)); return; }   // it works from the next 1st on
    if (kind === 'fort') G.fort[h] = 1;
    if (kind === 'port') M.flags[h] |= 2;
    if (kind === 'mine') G.hm[h] = Math.max(G.hm[h], Math.min(2, G.hm[h] * this.mineGain(c, h)));
    if (kind === 'univ') { e.univ = (e.univ || 0) + 1; G.hm[h] = Math.max(G.hm[h], Math.min(2, G.hm[h] * this.buildGain(c, h, 'univ'))); }
    (G.projects = G.projects || []).push({ c, kind, h, d: G.day });
  },
  setPlans(c, list) {
    const e = G.ec[c]; const old = e.plans.map(p => p.t);
    const dropped = old.filter(t => !list.includes(t));
    for (const t of dropped) {
      const p = e.plans.find(x => x.t === t);
      if (G.day - p.start < 365 * 5 && G.so) {
        stab(c, -4); e.debt += PlanCost.stop(c, t);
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
      case 'education': return ['research', Learn.rate(c)];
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
  // on the 7th: the counters of plans that work slowly
  plansMonth(c) {
    for (const x of G.res.run) if (x.pl) { const now = this.planGives(c, x.pl); x.part = x.pl === 'welfare' ? x.part + (now - x.part) * STABSTEP : now; }
  },
  // the report, on the day a plan has its full strength
  plansDone(c) {
    for (const x of G.res.run.filter(y => y.pl && G.day >= y.until)) {
      const k = x.pl; if (k !== 'welfare') x.part = this.planGives(c, k);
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
    // at war, and when a neighbour frightens it (Causes.danger), it spends more on its army, as long as it can pay
    const fear = at ? null : Causes.danger(c), arm = fear && fear.v > 0.8 && AI.years(c) > AI.YEARS.fear;
    if (at) e.mil = Math.min(e.mil0 * 1.5 + 1, e.mil + 0.1); else if (arm) { if (e.mil < e.mil0 * 1.3) e.mil += 0.05; const V = ARMYV.enough; for (let n = Math.min(V.most, Math.ceil((AI.enough(c, fear) - AI.have(c)) / V.brigade * V.part)); n > 0; n--) AI.recruit(c, 'fear'); }
    else {
      // in peace, with a big hole in the budget: what a war budget has above the needs of its brigades is cut month by month, and everybody gets used to it
      const L = e.last, need = Math.max(0.1, 100 * Math.max(1.25 * (L.upkeepNeed || 0) / FORCEV.part - (L.wages || 0), 1.25 * (L.gearNeed || 0) / FORCEV.part) / Y), cut = bal < -Math.max(5, (e.def0 ?? 2.5) + 1) / 100 * Y && need < e.mil; e.mil += cut ? (need - e.mil) * 0.18 : (e.mil0 - e.mil) * 0.05; if (cut && e.mil < e.mil0) e.mil0 += (e.mil - e.mil0) * 0.3;
    }
    const hole = (e.def0 ?? 2.5) + 1;   // a hole that has been there for years is closed slowly
    if (bal < -0.055 * Y) e.wel = Math.max(e.wel0 * 0.85, e.wel - (bal < -hole / 100 * Y ? 0.15 : 0.03));
    else if (bal > -0.01 * Y && e.wel < e.wel0 || bal > 0) e.wel = Math.min(e.wel0 * 1.1, e.wel + 0.1);
    {
      const fam = Pol.fam(c);
      const pref = { nat: ['military', 'kin', 'industry'], cr: ['industry', 'infra', 'fiscal'], lib: ['education', 'infra', 'tourism'], cl: ['welfare', 'education', 'infra'], left: ['welfare', 'rural', 'education'], green: ['energy', 'education', 'welfare'], reg: ['unity', 'rural', 'infra'] }[fam] || ['infra', 'industry', 'education'];
      PlanCost.ai(c, pref);
    }
    if (e.progs.filter(p => p.left > 0).length < 1 && bal > -0.03 * Y && rnd() < 0.08) {
      const types = Object.keys(PROG); this.startProg(c, types[Math.floor(rnd() * types.length)], 'national');
    }
  },
};

// older saves showed the trend as growth: start the memory of the last twelve months from it, so the number goes on without a jump
saveStep('growth', () => { for (const e of G.ec) if (e && !e.hist) { e.trend = e.growth ?? e.gro; e.hist = pastYear(e.gdp, e.trend, 11); } });

// 5.7: wages come on top of the military budget. What a brigade costs a year is no share of the first budget any more
saveStep('wages', () => { for (let c = 0; c < NC(); c++) { const e = G.ec[c]; if (!e || e.pay0 != null) continue; const w = 100 * Force.need(c, Econ.armyCost(c)).wages / Math.max(0.01, e.gdp), was = e.mil; e.pay0 = w / (enemiesOf(c).length ? FORCEV.war : 1); e.mil = Math.max(0.1, e.mil - w); e.mil0 = Math.max(0.1, e.mil0 - (was - e.mil)); e.store = 0; delete e.upk; if (e.last && e.last.balance != null) { const { wages, gearNeed, gearSpend, forces, upkeepNeed, milSpend } = Econ.budget(c, e); Object.assign(e.last, { wages, gearNeed, gearSpend, forces, upkeepNeed, milSpend }); } }
  for (const x of (G.res && G.res.run) || []) if (x.st && x.st.army && x.st.army.men == null) { x.st.army = Econ.armyCost(G.player); x.st.e.mil = G.ec[G.player].mil; } });
