/* Europe 2026: research (version 5.2). Make it, learn it or buy it: research money and scientists give points, a technology costs less when countries
   close to us have it, and it helps only once the army and the companies really use it.
   Here: money, points and projects, how know-how spreads, how a technology comes into use, what a country knows on the first day, what it needs, and
   teaching, licences and joint projects as things in a deal. Values: data/research.json, the technologies: data/rules.json, reasons: design/values.md. Screens: ui13.js

   In G.ec[c]: tech: known technologies. at: { id: progress, 0 to 1 }. run: projects, top: the one that is served first. fit: { id: 0 to 1 } how far it is in use,
   missing = in full. lic: { id: 1 } used under a licence. old: known on the first day and in the figures of 2026 already, so without effect. doc, docWas: the doctrine
   in use, and the one that fades. rnd: research money of the state, % of output. sci: scientists, 1 = usual. prac: { field: practice, 0 to 1 }. rpBank: points without a project */
'use strict';

let LEARNV, TECH, TECHFX, TECHI, FIELDS;   // TECHFX: what a technology changes, in words. fog has no number
fromData(({ rules: R, research }) => { LEARNV = research; FIELDS = research.fields; TECH = R.technologies; TECHFX = R.techEffects; TECHI = Object.fromEntries(TECH.map(t => [t.id, t])); });

const _fx = [];
// what all technologies in use give c, by effect. Added up once, and again when something comes into use
function techFx(c, key) {
  const e = G.ec && G.ec[c]; if (!e) return 0;
  let x = _fx[c]; if (!x || x.a !== e.tech || x.n !== e.tech.length || x.f !== e.fitV) x = _fx[c] = { a: e.tech, n: e.tech.length, f: e.fitV, v: {} };
  let v = x.v[key]; if (v !== undefined) return v;
  v = 0; for (const id of Learn.used(e)) { const t = TECHI[id]; if (t && t.fx[key]) v += t.fx[key] * Learn.weight(e, id); } return (x.v[key] = v);
}

const Learn = {
  /* ------------------------------------------------ what a country has */
  used: e => (e.lic ? [...e.tech, ...Object.keys(e.lic).filter(k => !e.tech.includes(k))] : e.tech),
  uses(c, id) { const e = G.ec[c]; return !!e && (e.tech.includes(id) || !!(e.lic && e.lic[id])); },   // no e: the state is gone
  fit: (e, id) => (e.fit && e.fit[id] != null ? e.fit[id] : 1),
  // how much of its effect counts. Only one doctrine is used, and the old one fades while the new one comes in
  weight(e, id) { if (e.old && e.old.includes(id)) return 0; if (TECHI[id].doc && e.doc && id !== e.doc) return id === e.docWas ? 1 - this.fit(e, e.doc) : 0; return this.fit(e, id); },
  setFit(e, id, v) { e.fit = e.fit || {}; if (v >= 1) delete e.fit[id]; else e.fit[id] = +Math.max(0, v).toFixed(4); e.fitV = (e.fitV || 0) + 1; },
  year: () => yearNow() + dateOf(G.day).getUTCMonth() / 12,

  /* ------------------------------------------------ money, scientists, points */
  spent: c => byParent(LEARNV.spent.countries, c) ?? LEARNV.spent.usual,
  begin(c, e) { const V = LEARNV.money, all = this.spent(c); e.rnd = e.rnd0 = Math.max(V.least, +(all * V.state).toFixed(2)); e.sci = +this.sciAim(c, e, 0).toFixed(3); },
  // companies: twice what the state gives at the start, more in a good mood, less under sanctions
  firms(c, e = G.ec[c]) { const V = LEARNV.money, so = G.so && G.so[c]; return this.spent(c) * (1 - V.state) * (1 + V.mood * (so ? so.grp[1] : 0)) * (1 - V.sanctions * (e.sanctioned || 0)); },
  // where schools bring the number of scientists in the long run. A tenth of the way each year
  sciAim(c, e = G.ec[c], city = G.so && G.so[c] ? G.so[c].grp[6] : 0) { const V = LEARNV.scientists; return Math.max(0.2, Math.pow(Math.max(0.5, e.edu) / V.schools, V.power) * (1 + V.city * city)); },
  sciNext(c, e) { return e.sci + (this.sciAim(c, e) - e.sci) * LEARNV.scientists.month; },
  // points a month
  rate(c, e = G.ec[c]) {
    const V = LEARNV.money, S = LEARNV.scientists, b = G.boost && G.boost[c]; return V.points * Math.pow(Math.max(1e-4, e.gdp * ((e.rnd || 0) + this.firms(c, e)) / 100), V.power) * (e.sci || 1) * (typeof Parties !== 'undefined' && G.pol && Parties.has(c, 'Technocrat') ? S.technocrat : 1)
      * (1 + techFx(c, 'res') + S.plan * planRamp(c, 'education') + S.university * (e.univ || 0) + (b && b.res > G.day ? S.open : 0));
  },

  /* ------------------------------------------------ who learns from whom. Counted once a month: ties, and how well each technology is known around a country */
  _m: null,
  memo() { const m = Math.floor(G.day / 30); if (!this._m || this._m.g !== G || this._m.m !== m || this._m.w !== G.wars.length) this._m = { g: G, m, w: G.wars.length, tie: [], known: [], need: [], price: [] }; return this._m; },
  fresh() { this._m = null; },
  tie(a, b) {
    const V = LEARNV.tie, e = G.ec[a], f = G.ec[b]; if (a === b || !e || !f || atWar(a, b) || Pol.sanctions(a, b) || Pol.sanctions(b, a)) return 0;
    const u = G.dip.blocs.reduce((s, B) => (B.kind !== 'defence' && B.members.includes(a) && B.members.includes(b) ? Math.max(s, Union.lv(B)) : s), 0), v = V.start + Math.max(V.worst, Pol.rel(a, b)) * V.relations + (Pol.neighbours(a).includes(b) ? V.border : 0) + (Pol.allied(a, b) ? V.ally : 0) + (u ? V.union * (0.5 + u / 4) : 0) + (Trade.ready() ? Math.min(V.tradeMost, Trade.between(a, b) / Math.max(0.01, e.gdp) * V.trade) : 0);
    return within(v, 0, V.most) * Math.min(1, V.size[0] + Math.sqrt(f.gdp / V.size[1]));
  },
  // [[country, tie, 1 = an ally]] of all that c learns from
  ties(c) { const m = this.memo(); return m.tie[c] || (m.tie[c] = G.ec.map((e, k) => (e && k < NC() ? [k, this.tie(c, k), Pol.allied(c, k) ? 1 : 0] : null)).filter(x => x && x[1] > 0.004)); },
  // 0 to 1: how much of a technology c can learn from others. The world outside Europe knows it some years after its time
  outside(t) { return Math.min(LEARNV.world.most, Math.max(0, this.year() - t.y) * LEARNV.world[t.tree]); },
  known(c, id) {
    const m = this.memo(), K = m.known[c] || (m.known[c] = {}); if (K[id] != null) return K[id]; const t = TECHI[id]; let miss = 1 - this.outside(t);
    for (const [k, v, ally] of this.ties(c)) if (this.uses(k, id)) miss *= 1 - v * (t.tree === 'mil' && !ally ? LEARNV.tie.army : 1); return K[id] = 1 - miss;
  },
  // who taught us most: the countries that have it, the closest first
  from(c, id) { return this.ties(c).filter(x => this.uses(x[0], id)).sort((a, b) => b[1] - a[1]).map(x => x[0]); },
  deals(c, k) { const l = []; for (const D of (G.dip && G.dip.deals) || []) for (const i of D.l) if (i.k === k && i.until > G.day && (i.t === c || (k === 'joint' && i.f === c))) l.push(i); return l; },
  // the price of the whole of it for c today, and why
  price(c, t) {
    const V = LEARNV.price, e = G.ec[c], known = this.deals(c, 'teach').some(i => i.id === t.id) ? 1 : this.known(c, t.id), early = Math.max(0, t.y - this.year()), prac = (e.prac && e.prac[t.field]) || 0;
    return { v: t.cost * (1 - V.known * known) * (1 + V.early * early) * (1 - V.practice * prac), known, early, prac };
  },

  /* ------------------------------------------------ projects. Each keeps its own progress, nothing is lost. They share the points, the first is served before the others */
  at: (c, id) => (G.ec[c].at && G.ec[c].at[id]) || 0,
  open(c, t) { const e = G.ec[c]; return !!t && !e.tech.includes(t.id) && (!t.req || this.uses(c, t.req)); },
  run: e => e.run || (e.run = []),
  add(c, id) { const l = this.run(G.ec[c]); if (!l.includes(id) && this.open(c, TECHI[id])) l.push(id); },
  stop(c, id) { const e = G.ec[c]; e.run = this.run(e).filter(x => x !== id); if (e.top === id) e.top = null; },
  // how "left" points are shared. l: [{ id, room }], room: what it can use in a month
  share(l, left, top) {
    const out = {}, put = (x, v) => { out[x.id] = (out[x.id] || 0) + v; left -= v; }; for (const x of l) if (x.id === top) put(x, Math.min(left, x.room));
    let rest = l.filter(x => x.id !== top && x.room > 0); while (rest.length && left > 1e-9) { const each = left / rest.length, full = rest.filter(x => x.room - (out[x.id] || 0) <= each); if (!full.length) { for (const x of rest) put(x, each); break; } for (const x of full) put(x, x.room - (out[x.id] || 0)); rest = rest.filter(x => !full.includes(x)); }
    return { out, left: Math.max(0, left) };
  },
  room(t, price, at = 0) { return Math.min(price / LEARNV.months[t.lv - 1], price * Math.max(0, 1 - at)); },
  // the 1st on which each project is ready with the points, prices and partners of today: { id: months }. more: as if this one ran too
  ready(c, more) {
    const e = G.ec[c], ids = [...new Set([...this.run(e), ...(more ? [more] : [])])].filter(id => this.open(c, TECHI[id])), J = this.deals(c, 'joint'), out = {}, pts = this.rate(c); let bank = e.rpBank || 0;
    let l = ids.map(id => { const t = TECHI[id], p = this.price(c, t); return { id, t, p: p.v, at: this.at(c, id), free: LEARNV.free[t.tree] * p.known, help: J.filter(i => i.id === id).reduce((s, i) => s + this.gave(i.f === c ? i.t : i.f, id), 0) }; });
    for (let m = 1; m <= 240 && l.length; m++) { for (const x of l) x.room = this.room(x.t, x.p, x.at); const s = this.share(l, pts + bank, e.top); bank = Math.min(LEARNV.bank, s.left); for (const x of l) { x.at += ((s.out[x.id] || 0) + x.help) / x.p + x.free; if (x.at >= 0.9999) out[x.id] = m; } l = l.filter(x => out[x.id] == null); }
    return out;
  },
  gave: (c, id) => (G.ec[c] && G.ec[c].gave && G.ec[c].gave[id]) || 0,   // points that c put into it last month
  day(c, id) { const m = this.ready(c, id)[id]; return m ? monthOn(m) : 0; },

  /* ------------------------------------------------ once a month, after the economy */
  monthly() {
    this.fresh(); const done = [], n = NC(); for (let c = 0; c < n; c++) if (G.ec[c]) this.licences(c);
    for (let c = 0; c < n; c++) {
      const e = G.ec[c]; if (!e) continue; e.sci = +this.sciNext(c, e).toFixed(5); this.practise(c, e); const pts = e.rpRate = this.rate(c, e); e.at = e.at || {};
      e.run = this.run(e).filter(id => this.open(c, TECHI[id])); if (e.top && !e.run.includes(e.top)) e.top = null; if (c !== G.player || G.autoResearch) this.choose(c, pts + (e.rpBank || 0));
      const l = e.run.map(id => { const t = TECHI[id], p = this.price(c, t).v; return { id, p, room: this.room(t, p, e.at[id]) }; }), s = this.share(l, pts + (e.rpBank || 0), e.top); e.rpBank = Math.min(LEARNV.bank, s.left); e.gave = {};
      for (const x of l) if (s.out[x.id] > 0) { e.at[x.id] = (e.at[x.id] || 0) + s.out[x.id] / x.p; e.gave[x.id] = +s.out[x.id].toFixed(2); if (c === G.player && G.res) Res.give('tech:' + x.id, s.out[x.id]); }
      for (const t of TECH) if (this.open(c, t)) { const v = LEARNV.free[t.tree] * this.known(c, t.id); if (v > 0.0002) e.at[t.id] = (e.at[t.id] || 0) + v; }   // a little comes by itself
      this.bringIn(c, e);
    }
    for (const D of (G.dip && G.dip.deals) || []) for (const i of D.l) if (i.k === 'joint' && i.until > G.day) for (const [a, b] of [[i.f, i.t], [i.t, i.f]]) if (G.ec[a] && G.ec[b] && this.open(a, TECHI[i.id])) G.ec[a].at[i.id] = (G.ec[a].at[i.id] || 0) + this.gave(b, i.id) / this.price(a, TECHI[i.id]).v;
    for (let c = 0; c < n; c++) { const e = G.ec[c]; if (!e) continue; for (const id in e.at) { if (e.at[id] >= 0.9999 && this.open(c, TECHI[id])) done.push([c, id]); else e.at[id] = +e.at[id].toFixed(4); } if (c !== G.player && isState(c) && G.pol) this.fund(c); }
    for (const [c, id] of done) this.finish(c, id); this.fresh();
  },
  finish(c, id) {
    const e = G.ec[c], t = TECHI[id], us = c === G.player, was = us && Object.keys(t.fx).map(k => techFx(c, k)), had = e.lic && e.lic[id]; delete e.at[id]; if (e.tech.includes(id)) return; e.tech.push(id); this.stop(c, id); if (e.lic) delete e.lic[id];
    if (t.doc) this.doctrine(c, id); else if (!had) this.setFit(e, id, 0); if (us) { logMsg(`Research completed: ${t.n}`, 'good'); this.report(c, t, was); if (!G.autoResearch && !e.run.length) UI.notify(`Research done: ${t.n}. Choose the next one`, 'good'); }
  },
  // another doctrine: it starts at nothing, and the old one goes as it comes. Back to the old one half way: what is left of it counts
  doctrine(c, id) { const e = G.ec[c]; if (e.doc === id) return; const was = e.doc, w = was ? this.fit(e, was) : 0, v = id === e.docWas ? 1 - w : 0; if (was && e.fit) delete e.fit[was]; e.docWas = was || null; e.doc = id; this.setFit(e, id, v); },

  /* ------------------------------------------------ it has to reach the army and the companies */
  // months until something new of this level is everywhere, when nothing else comes in at the same time
  span(c, t, e = G.ec[c]) {
    const V = LEARNV.reach, m = V[t.tree][t.lv - 1]; if (t.tree === 'eco') return m / within(e.sci || 1, 0.5, 1.5);
    const L = e.last || {}; return m / within(V.money * (L.forces || 0) / Math.max(0.001, L.upkeepNeed || 0.001), ...V.pace);   // what the budget has for the brigades, against what they need
  },
  coming(e, tree) { return Object.keys(e.fit || {}).filter(id => TECHI[id].tree === tree && !(e.lic && e.lic[id] === 0)); },
  step(c, t, e = G.ec[c]) { return 1 / this.span(c, t, e) / Math.sqrt(Math.max(1, this.coming(e, t.tree).length)); },
  bringIn(c, e) {
    for (const tree of ['mil', 'eco']) for (const [id, s] of this.coming(e, tree).map(id => [id, this.step(c, TECHI[id], e)])) { const v = this.fit(e, id) + s; this.setFit(e, id, v); if (v < 1) continue; if (id === e.doc) e.docWas = null; if (c === G.player) logMsg(`${TECHI[id].n}: in full use now`, 'good'); }
  },
  // the day on which it is in full use at the pace of today
  full(c, id) { const v = 1 - this.fit(G.ec[c], id); return v <= 0 ? 0 : monthOn(Math.max(1, Math.ceil(v / this.step(c, TECHI[id]) - 1e-6))); },
  // licences live as long as their contract. Afterwards what is left wears out within a year
  licences(c) {
    const e = G.ec[c], on = new Set(this.deals(c, 'lic').filter(i => !Pol.sanctions(i.f, c)).map(i => i.id)); for (const id of on) if (!e.tech.includes(id) && !(e.lic && e.lic[id])) { const had = e.lic && id in e.lic; (e.lic = e.lic || {})[id] = 1; if (!had) this.setFit(e, id, 0); }
    if (!e.lic) return; for (const id in e.lic) { if (on.has(id)) continue; if (e.lic[id] === 1 && c === G.player) logMsg(`Our licence for ${lowFirst(TECHI[id].n)} is over. What we have wears out within a year`, 'bad'); e.lic[id] = 0; const v = this.fit(e, id) - 1 / LEARNV.reach.fade; this.setFit(e, id, Math.max(0, v)); if (v <= 0) { delete e.lic[id]; delete e.fit[id]; } }
    if (!Object.keys(e.lic).length) delete e.lic;
  },

  /* ------------------------------------------------ practice: a country learns from what it does */
  practise(c, e) {
    const V = LEARNV.practice, p = e.prac = e.prac || {}, add = (f, v) => { p[f] = Math.min(1, (p[f] || 0) + v); }, cas = G.cs[c].cas || 0, lost = cas - (e.cas0 ?? cas), foes = enemiesOf(c); e.cas0 = Math.round(cas); for (const f in p) p[f] *= V.fade;
    if (foes.length && lost > 0) { let men = 0; for (const u of G.units) if (u.c === c) men += u.men; const v = Math.min(V.most, lost / Math.max(1000, men) * V.fight); add('army', v); add('supply', v * 0.7); if ([c, ...foes].some(k => G.ec[k] && (this.uses(k, 'dr1') || this.uses(k, 'rec1')))) add('drone', v); }
    const prog = { industry: 'industry', infra: 'industry', farm: 'energy', energy: 'energy' }, plan = { industry: 'industry', infra: 'supply', military: 'army', energy: 'energy', rural: 'energy', education: 'state', fiscal: 'state' }; for (const x of e.progs) if (x.left > 0 && prog[x.type]) add(prog[x.type], V.work * (x.scope === 'national' ? 1 : 0.5)); for (const x of e.plans) if (plan[x.t]) add(plan[x.t], V.plan);
    if (G.ops && G.ops.some(o => o.k === 'proj' && o.c === c && o.p === 'fac')) add('industry', V.factory); for (const f in p) { p[f] = +p[f].toFixed(4); if (p[f] < 0.005) delete p[f]; }
  },

  /* ------------------------------------------------ what c needs: for each effect [worth of 100% of it, why]. About percent of output a year */
  need(c) {
    const m = this.memo(); if (m.need[c]) return m.need[c]; const V = LEARNV.need, e = G.ec[c], us = { infantry: 0, armour: 0, mech: 0, artillery: 0, sf: 0 }; let n = 0; for (const u of G.units) if (u.c === c) { us[u.t] = (us[u.t] || 0) + 1; n++; }
    const real = !!G.pol && isState(c), foes = enemiesOf(c), fear = real ? Causes.fear(c) : null, plan = c !== G.player && G.aiPlan && G.aiPlan[c] ? G.aiPlan[c].t : -1, part = k => (n ? (us[k] || 0) / n : 0), proud = real && Pol.fam(c) === 'nat' ? V.proud : 1, S = n ? proud * Math.min(1, n / 6) : 0;
    const A = (V.calm + (foes.length ? V.war : 0) + (plan >= 0 ? V.plan : 0)) * S, D = (V.calm + (foes.length ? V.war : 0) + (fear ? V.fear * Math.min(2, fear.v) : 0)) * S, war = foes.length ? 'We are at war' : '', afraid = fear ? `We fear ${cname(fear.k)}` : '', have = (k, w) => `${us[k] || 0} of our ${n} brigades ${(us[k] || 0) === 1 ? 'is' : 'are'} ${w}`;
    const inf = part('infantry') + part('sf') + part('mech') / 2, arm = part('armour') + part('mech') / 2, rivals = [...new Set([...foes, ...(fear ? [fear.k] : []), ...(plan >= 0 ? [plan] : [])])].filter(k => G.ec[k]); let dr = 0, who = -1; for (const k of rivals) { const v = techFx(k, 'dro'); if (v > dr) { dr = v; who = k; } }
    const e100 = 100 * Econ.energyNeed(c, e) * Econ.ENERGY / Econ.ABROAD * G.world.ePrice * (e.cal || 1) / e.gdp, f100 = 100 * (e.fD || 0) * 0.25 * G.world.fPrice * (e.cal || 1) / e.gdp, L = e.last || {}, gap = Math.max(0, -(L.balance || 0) / e.gdp * 100), debt = e.debt / e.gdp, few = G.cs[c].mp < n * MEN * 0.3, en = e.eBal < 0, fo = e.fBal < 0;
    const energy = [e100 * (en ? V.lack : V.energy), en ? 'We buy energy abroad' : ''], money = V.tax * (1 + gap * V.short), r = {
      infA: [V.units * inf * A, have('infantry', 'infantry')], infD: [V.units * inf * D, afraid || have('infantry', 'infantry')], armA: [V.units * arm * A, have('armour', 'tanks')], armD: [V.units * arm * D, have('armour', 'tanks')], artA: [V.units * 1.6 * part('artillery') * A, have('artillery', 'artillery')],
      allA: [V.all * A, war], allD: [V.all * D, war || afraid], mobA: [V.units * arm * A, have('armour', 'tanks')], mobS: [V.speed * arm * A, ''], ent: [V.dig * D, afraid], dro: [V.drones * (A + D) / 2 * (rivals.some(k => techFx(k, 'cdr') > 0.4) ? 0.6 : 1), war || afraid], cdr: [V.defence * dr * 8 * (foes.length ? 1.5 : 1) * Math.max(0.3, S), who >= 0 ? `${cname(who)} has attack drones` : ''],
      supply: [(foes.length || plan >= 0 ? V.supplyAway : V.supply) * S * V.calm, war], reinf: [V.replace * (foes.length ? 3 : 0.5), war], train: [V.train * D, few ? 'We have few soldiers' : afraid], mp: [V.men * (few ? 3 : 1) * D, few ? 'We have few soldiers' : ''], exp: [V.experience * D, ''], sea: [V.sea * (hasPort(c) ? 1 : 0) * (plan >= 0 && !Pol.neighbours(c).includes(plan) ? 3 : 0.5) * S, ''],
      out: [V.output * (real && ['lib', 'con', 'cr'].includes(Pol.fam(c)) ? V.business : 1), 'Every year of growth pays'], eDem: [-energy[0], energy[1]], eDom: energy, food: [f100 * (fo ? V.lack : V.food), fo ? 'We buy food abroad' : ''],
      tax: [e.tax * money, gap > 1.5 ? 'Our budget is short' : 'More money without higher taxes'], rate: [-V.rate * debt * (1 + gap * V.short), debt > 0.8 ? 'Our debt is high' : ''], res: [V.research, 'Helps all later research'], fog: [0.3 * A, 'Shows us the brigades of others'],
    }; return m.need[c] = r;
  },
  // { v, L: [[why, worth]] }, the strongest first
  worth(c, t, deep = 1) {
    const N = this.need(c), L = []; let v = 0; for (const k in t.fx) { const x = N[k]; if (!x) continue; const w = x[0] * t.fx[k]; v += w; if (x[1]) L.push([x[1], w]); } if (t.doc && G.ec[c].doc) { const o = TECHI[G.ec[c].doc]; if (o.id !== t.id && deep) v = Math.max(0, v - this.worth(c, o, 0).v); }
    if (deep) for (const x of TECH) if (x.req === t.id && !G.ec[c].tech.includes(x.id)) v += LEARNV.need.next * this.worth(c, x, 0).v; return { v, L: L.filter((x, i) => x[1] > 0.02 && L.findIndex(y => y[0] === x[0]) === i).sort((a, b) => b[1] - a[1]) };
  },
  // the best for its price first: [{ t, p, v, L, s }]. s: worth for 100 points
  best(c) { const l = [], J = this.deals(c, 'joint').map(i => i.id); for (const t of TECH) if (this.open(c, t)) { const p = this.price(c, t), w = this.worth(c, t); l.push({ t, p, ...w, s: (J.includes(t.id) ? LEARNV.joint : 1) * 100 * w.v / Math.max(20, p.v * (1 - this.at(c, t.id))) }); } return l.sort((a, b) => b.s - a.s); },
  // computer countries, and the player who lets the game choose: as many projects as the points can feed. Every three months a computer country thinks again
  choose(c, pts) {
    const e = G.ec[c], bot = c !== G.player, again = bot && (Math.floor(G.day / 30) + c) % 3 === 0; if (again) e.run = [];
    let left = pts; for (const id of e.run) left -= this.room(TECHI[id], this.price(c, TECHI[id]).v, this.at(c, id)); if (left > 0) for (const x of this.best(c)) { if (left <= 0) break; if (e.run.includes(x.t.id) || x.v <= 0) continue; e.run.push(x.t.id); left -= this.room(x.t, x.p.v, this.at(c, x.t.id)); } if (again || (bot && !e.top)) e.top = e.run[0] || null;
  },
  // the research money of a computer country: more when a country that it fears knows more, less when money is short
  fundAim(c) { const V = LEARNV.fund, e = G.ec[c], f = Causes.fear(c), behind = f ? within((G.ec[f.k].tech.length - e.tech.length) / 6, 0, 1) * Math.min(1, f.v) : 0; return within(1 + V.behind * behind + (V.fam[Pol.fam(c)] || 0) - Math.max(0, deficitNow(c) - 3) * V.short - Math.max(0, AI.interest(c) - 0.08) * V.debt * 10, V.least, V.most) * e.rnd0; },
  fund(c) { const e = G.ec[c]; if ((Math.floor(G.day / 30) + c) % 3 || !e.last || e.last.balance == null) return; const a = Math.min(LEARNV.money.most, this.fundAim(c)), s = LEARNV.fund.step; if (Math.abs(a - e.rnd) > s / 2) e.rnd = +Math.max(0, e.rnd + within(a - e.rnd, -s, s)).toFixed(2); },

  /* ------------------------------------------------ the first day, and states born in play */
  start() {
    this.fresh(); const V = LEARNV.start; for (let c = 0; c < NC(); c++) {
      const e = G.ec[c]; if (!e) continue; const own = V.known[M.countries[c].a3] || [], rich = e.gdp * 1e9 / Math.max(1, M.countries[c].pop), l = TECH.filter(t => !t.req && !t.doc && t.y <= 2027 && t.field !== 'drone' || t.id === 'rec1'), n = Math.round((Math.min(1, rich / V.rich) * V.byWealth + Math.min(1, this.rate(c, e) / V.points) * V.byPoints) * l.length);
      e.tech = [...own]; const ids = l.filter(t => !own.includes(t.id)).map(t => [t.id, this.worth(c, t, 0).v / t.cost]).sort((a, b) => b[1] - a[1]).slice(0, Math.max(0, n)).map(x => x[0]); e.tech.push(...ids); e.old = e.tech.filter(id => TECHI[id].tree === 'eco'); e.fitV = 0; e.run = []; e.top = null; e.at = {};
    } this.fresh();
  },
  inherit(p) { const x = {}; for (const k of ['tech', 'old', 'at', 'fit', 'prac']) if (p[k]) x[k] = JSON.parse(JSON.stringify(p[k])); return { ...x, sci: p.sci, rnd: p.rnd, rnd0: p.rnd0, doc: p.doc, docWas: p.docWas, run: [], fitV: 1 }; },

  /* ------------------------------------------------ what the player is told: one report for each project */
  watch(c) {
    const e = G.ec[c], run = this.run(e); if (!G.res) return; for (const x of [...G.res.run]) if (x.key.startsWith('tech:') && !run.includes(x.id)) Slow.drop(x.key); const miss = run.filter(id => !Res.find('tech:' + id)); if (!miss.length) return;
    const r = this.ready(c), pts = Math.round(this.rate(c)); for (const id of miss) if (r[id]) { const t = TECHI[id]; Slow.open('tech:' + id, 'Research: ' + t.n, { sh: t.n, id, r: pts, until: monthOn(r[id]), go: ['economy', 'Research'] }); }
  },
  // what it changes: rows from today to the day it is in full use
  rows(c, t, was) { const p = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.round(Math.abs(x) * 100) + '%', n = x => String(+x.toFixed(2)).replace('-', '−'); return Object.entries(t.fx).filter(x => TECHFX[x[0]]).map(([k, v], i) => { const a = was ? was[i] : techFx(c, k), f = k === 'rate' ? n : p; return { k: 't', n: TECHFX[k], from: f(a), to: f(a + v * (1 - (G.ec[c].lic && G.ec[c].lic[t.id] ? this.fit(G.ec[c], t.id) : 0))), g: 1 }; }); },
  report(c, t, was) {
    const x = Res.find('tech:' + t.id); if (!x) return; const r = Math.round(this.rate(c)), late = Math.round((G.day - x.until) / 30.4), m = Math.max(1, Math.round((G.day - x.s) / 30.4)), why = (r - x.r) * late < 0 ? `research went from ${x.r} to ${r} points a month` : late > 0 ? 'other projects took their part of the points' : late < 0 ? 'help came from others, or points from cards and goals' : '';
    Slow.close('tech:' + t.id, { t: `${t.n} is ready`, l: this.rows(c, t, was), note: (x.pre ? '' : `After ${m} month${m > 1 ? 's' : ''}` + (late > 1 || late < -1 ? `, ${Math.abs(late)} months ${late > 0 ? 'later' : 'earlier'} than expected${why ? `: ${why}` : ''}. ` : ', as expected. ')) + `In full use about ${dateStr(this.full(c, t.id) || G.day)}.` });
  },
};

/* ---------------------------------------------------------------- teaching, licences and joint projects in a deal (DIP-36) */
{
  const D = Deal, text = D.text, no = D.no, worth = D.worth, give = D.give, wants = D.wants, effect = D.effect, stop = D.stop, KH = ['teach', 'lic', 'joint'], V = () => LEARNV.deal, name = it => TECHI[it.id].n; D.KINDS.push(...KH); D.KNOW = KH;
  D.text = function (it, from, to) { if (!KH.includes(it.k)) return text.call(this, it, from, to); const yr = `${it.y} year${it.y > 1 ? 's' : ''}`; return it.k === 'teach' ? `Teaching for ${yr}: ${name(it)}` : it.k === 'lic' ? `Licence for ${yr}: ${name(it)}` : `Joint project: ${name(it)}`; };
  D.no = function (it, from, to) {
    if (!KH.includes(it.k)) return no.call(this, it, from, to); const us = from === G.player, W = us ? 'We' : 'They', O = us ? 'They' : 'We', t = TECHI[it.id]; if (!G.ec[from] || !G.ec[to]) return 'That country is gone'; if (!t) return 'Not possible'; if (Pol.sanctions(from, to) || Pol.sanctions(to, from)) return 'Sanctions stand between us';
    if (it.k === 'joint') return G.ec[from].tech.includes(t.id) ? `${W} know it already` : G.ec[to].tech.includes(t.id) ? `${O} know it already` : !Learn.open(from, t) ? `${W} are not ready for it` : !Learn.open(to, t) ? `${O} are not ready for it` : Learn.deals(from, 'joint').some(i => i.id === t.id && (i.f === to || i.t === to)) ? 'We work on it together already' : '';
    if (!G.ec[from].tech.includes(t.id)) return `${W} do not know it`; if (G.ec[to].tech.includes(t.id)) return `${O} know it already`; if (it.k === 'lic' ? Learn.uses(to, t.id) && Learn.deals(to, 'lic').some(i => i.id === t.id) : Learn.deals(to, 'teach').some(i => i.id === t.id)) return `${O} have that already`; return t.req && !Learn.uses(to, t.req) ? `${O} need this first: ${TECHI[t.req].n}` : '';
  };
  // what it is worth: the points it saves, or having it now. What speaks against it: weapons in the hands of somebody we fear, or who fights our friends
  D.worth = function (L, it, c, o, gives) {
    if (!KH.includes(it.k)) return worth.call(this, L, it, c, o, gives); const add = points(L), t = TECHI[it.id], S = V(), O = cname(o), w = Learn.worth(c, t), p = Learn.price(c, t), nm = lowFirst(t.n);
    if (!gives || it.k === 'joint') { const f = it.k === 'teach' ? 1 - p.known : it.k === 'lic' ? 1 : 0.5; add(it.k === 'joint' ? 'Both work on it and share it' : `It gets ${nm}`, Math.min(S.most, w.v * S.gain * f)); if (it.k === 'lic' && Pol.rel(c, o) < 0) add(`It would depend on ${O}`, -4); if (!gives) return; }
    if (it.k !== 'joint') add('Its know-how has a price', -S.price[t.lv - 1] * (it.k === 'lic' ? 1.3 : 1)); if (t.tree !== 'mil') { if (it.k !== 'joint') add(`${O} catches up`, -S.rival * t.lv); return; }
    const r = Pol.rel(c, o), f = Causes.fear(c); if (f && f.k === o) add(`It fears ${O}`, -S.weapons); else if (r < 10) add(`Weapons for ${O}`, -(10 - r) * 0.6); if (G.dip.claims.some(x => x.c === o && x.t === c)) add(`${O} claims its land`, -S.weapons * 0.6);
    for (const k of enemiesOf(o)) if (isState(k)) { if (Pol.allied(c, k)) add(`${cname(k)} is its ally`, -S.enemy); else add(Pol.rel(c, k) > 0 ? `It likes ${cname(k)}` : `It dislikes ${cname(k)}`, -within(Pol.rel(c, k) * 0.3, -15, 25)); }
  };
  // whoever gets weapons from us while it fights: its enemies are angry with us
  D.give = function (it, f, t, id) { if (!KH.includes(it.k)) return give.call(this, it, f, t, id); Learn.fresh(); if (TECHI[it.id].tree === 'mil') for (const k of enemiesOf(t)) if (isState(k) && k !== f) Pol.addRel(f, k, -LEARNV.deal.arms, 0, `Weapons for ${cname(t)}`); if (it.k === 'joint') for (const c of [f, t]) Learn.add(c, it.id); return G.day + Math.round(365.25 * it.y); };
  D.effect = function (x) { const P = G.player, mine = x.a === P ? x.A : x.B, o = x.a === P ? x.b : x.a, l = [effect.call(this, x)]; for (const i of mine) if (KH.includes(i.k)) { l.push('Breaking it later costs trust.'); if (TECHI[i.id].tree === 'mil') for (const k of enemiesOf(o)) if (isState(k) && k !== P) l.push(`Relations with ${cname(k)} −${LEARNV.deal.arms}.`); } return [...new Set(l.filter(Boolean))].join(' '); };
  // the best friend that has what c needs most teaches it, sells a licence, or works on it with c
  D.wants = function (c) {
    const out = wants.call(this, c), S = V(); if (!G.ec[c].at || rnd() > S.want || ['teach', 'lic', 'joint'].reduce((n, k) => n + Learn.deals(c, k).length, 0) >= S.few) return out; const ok = t => isState(t) && t !== c && !atWar(c, t) && !Pol.sanctions(c, t) && !Pol.sanctions(t, c);
    const B = Learn.best(c).sort((a, b) => b.v - a.v).slice(0, 8), has = x => Learn.from(c, x.t.id).some(t => ok(t) && G.ec[t].tech.includes(x.t.id)); for (const x of [...B.filter(has), ...B.filter(x => !has(x))]) {
      const id = x.t.id, hurry = x.t.tree === 'mil' && (enemiesOf(c).length || Causes.fear(c)), k = Learn.from(c, id).find(t => ok(t) && G.ec[t].tech.includes(id)); if (k != null) { const it = { k: hurry ? 'lic' : 'teach', id, y: hurry ? S.licence : S.teach }; if (!this.no(it, k, c)) { out.push({ D: { a: c, b: k, A: [], B: [it] }, y: 0 }); break; } continue; }
      if (x.t.lv < 2) continue; const m = Learn.ties(c).filter(y => ok(y[0]) && !this.no({ k: 'joint', id }, y[0], c)).sort((p, q) => q[1] * (G.ec[q[0]].rpRate || 1) - p[1] * (G.ec[p[0]].rpRate || 1))[0]; if (m) { out.push({ D: { a: c, b: m[0], A: [], B: [{ k: 'joint', id, y: S.joint }] }, y: 0 }); break; }
    } return out;
  };
}

/* ---------------------------------------------------------------- a save from before 5.2: what was known is in full use, the points go on */
saveStep('research', () => { for (let c = 0; c < NC(); c++) { const e = G.ec[c]; if (!e || e.rnd != null) continue; Learn.begin(c, e); e.wel -= e.rnd; e.wel0 -= e.rnd; e.at = {}; e.run = []; if (e.research && TECHI[e.research]) { e.at[e.research] = Math.min(0.99, (e.rp || 0) / TECHI[e.research].cost); e.run.push(e.research); } delete e.research; delete e.rp; if (G.res) G.res.run = G.res.run.filter(x => x.key !== 'tech'); } });
