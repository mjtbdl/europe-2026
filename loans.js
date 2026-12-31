/* Europe 2026: loans against a pledge, and deals in secret (version 4.0).
   A loan moves real money: the lender takes it from its own budget, the other side pays it back with interest month by month. The pledge is a port, a mine or
   an army base. Who owes money listens, and who needs the next loan listens more. Decisions are lists [[text, points]]; numbers in data/influence.json. */
'use strict';

/* ---------------------------------------------------------------- G.dip.loans: [{ id, c: lender, t: who owes, v: what is left, v0, r: interest in percent, y: years, pay: a year, pl: { k, h }, s: day, late: months without a payment }] */
const Loan = {
  list() { return G.dip.loans || (G.dip.loans = []); }, get(id) { return this.list().find(x => x.id === id); },
  owed: (c, t) => (G.dip.loans || []).reduce((s, x) => s + (x.c === c && x.t === t ? x.v : 0), 0),
  all: t => (G.dip.loans || []).reduce((s, x) => s + (x.t === t ? x.v : 0), 0),
  // how badly t needs money, 0 to 30
  need(t) { const V = INFV.loans.need, e = G.ec[t]; return e && e.last ? within(Math.max(0, deficitNow(t) - 1) * V.deficit + Math.max(0, AI.interest(t) - 0.06) * V.debts, 0, V.most) : 0; },
  // how much t listens to c because of money: only who lent before is asked for the next loan
  lean(t, c) { const v = this.owed(c, t); return v ? Math.min(30, this.need(t) * 0.6 + INFV.loans.need.loan * v / G.ec[t].gdp) : 0; },
  // what owing money does to the ties of the two: more with a bigger debt, up to a limit, however it is cut into pieces
  ties(c, t, was) { const V = INFV.loans.give, p = 100 / G.ec[t].gdp, f = (k, m) => Math.min(m, k * this.owed(c, t) * p) - Math.min(m, k * was * p); Pol.addRel(c, t, f(V.relations, V.mostRelations), 0, 'A loan'); Pol.addInfluence(c, t, f(V.influence, V.mostInfluence)); },
  lent: c => (G.dip.loans || []).reduce((s, x) => s + (x.c === c ? x.v : 0), 0),   // all that c has lent to anybody
  most: (c, t) => Math.min(G.ec[c].gdp * INFV.loans.mostLender, G.ec[c].gdp * INFV.loans.allLender - Loan.lent(c), G.ec[t].gdp * INFV.loans.mostDebtor - Loan.all(t)),
  market: t => Econ.rate(t) + 0.5,   // what the banks take from it, in percent
  yearly(v, r, y) { const q = Math.max(0.0001, r / 100); return v * q / (1 - (1 + q) ** -y); },

  /* ------------------------------------------------ the pledge */
  // the places that t can offer: the best two of each kind, without those that are pledged already
  places(t) {
    const day = Math.floor(G.day / 10); if (this._p && this._p.g === G && this._p.d === day && this._p.l === G.dip.loans && this._p.m.has(t)) return this._p.m.get(t); if (!this._p || this._p.g !== G || this._p.d !== day || this._p.l !== G.dip.loans) this._p = { g: G, d: day, l: G.dip.loans, m: new Map() };
    const used = new Set([...this.list().map(x => x.pl.h), ...(G.dip.held || []).map(x => x.h)]), hs = ownHexes(t).filter(h => G.ctrl[h] === t && !used.has(h)), n = M.resNames.length, cap = M.countries[t].cap, out = [];
    const mine = h => { for (let r = 0; r < n; r++) if (M.res[h * n + r] > 0 && !/food|farm|fish|timber|wood/i.test(M.resNames[r])) return true; return false; }, base = h => h !== cap && (G.fort[h] || M.terrain[h] === 5 || (M.flags[h] & 2));
    for (const [k, f] of [['port', h => M.flags[h] & 2], ['mine', mine], ['base', base]]) for (const x of hs.filter(f).map(h => ({ k, h, v: Econ.placeOut([h], t) * INFV.loans.pledges[k].share })).sort((a, b) => (k === 'base' ? (G.fort[b.h] || 0) - (G.fort[a.h] || 0) : 0) || b.v - a.v).slice(0, 2)) out.push(x); this._p.m.set(t, out); return out;
  },
  income: pl => Econ.placeOut([pl.h], G.owner[pl.h]) * INFV.loans.pledges[pl.k].share,   // $bn a year that whoever runs it earns
  place: pl => pl.k === 'none' ? 'Nothing is left to pledge' : `${INFV.loans.pledges[pl.k].n} ${atPlace(pl.h)}`,
  // what losing the pledge would mean to t, in points
  worth(t, pl) { return INFV.loans.pledges[pl.k].value + 100 * this.income(pl) / G.ec[t].gdp * INFV.loans.borrow.pledge; },

  /* ------------------------------------------------ a loan: D = { c, t, v, r, y, pl } */
  no(D) { return !isState(D.c) || !isState(D.t) ? 'That country is gone' : atWar(D.c, D.t) ? 'We are at war with them' : Pol.sanctions(D.c, D.t) || Pol.sanctions(D.t, D.c) ? 'Not while sanctions are in force' : D.pl && G.owner[D.pl.h] !== D.t ? 'The pledge is not in their hands' : !D.pl ? 'There is nothing to pledge' : D.v > this.most(D.c, D.t) * 1.001 ? 'That is more than they can pay back or we can spare' : ''; },
  // would t take it?
  why(D) {
    const { c, t } = D, V = INFV.loans.borrow, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t), m = this.market(t); add('Debts are never welcome', -V.start); add('Its budget is short', Math.min(24, Math.max(0, deficitNow(t)) * V.deficit)); add('Its old debts are heavy', Math.min(18, AI.interest(t) * V.debts)); if (enemiesOf(t).some(isState)) add('It is at war and needs money', V.war);
    add(D.r < m ? `Cheaper than the banks (${m.toFixed(1)}%)` : `The banks take less (${m.toFixed(1)}%)`, (m - D.r) * V.rate); add('The size of the loan', Math.min(14, 100 * D.v / G.ec[t].gdp * V.size)); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); add(`The pledge: ${lowFirst(this.place(D.pl))}`, -this.worth(t, D.pl)); if (G.dip.claims.some(x => x.c === c && x.t === t)) add(`${C} claims its land`, -V.claim);
    add('It would depend on us'.replace('us', c === G.player ? 'us' : C), -V.depend); add('What it owes already', -this.all(t) / G.ec[t].gdp * V.before); add(`${C} broke its word before`, -Trust.less(c) * V.trust); return L;
  },
  // would c lend it?
  lendWhy(D) {
    const { c, t } = D, V = INFV.loans.lend, L = [], add = points(L), T = cname(t), r = Pol.rel(c, t), own = Econ.rate(c); add('Lending is a risk', -V.start); add(D.r > own ? 'The interest is a gain' : 'It pays more for its own debts', (D.r - own) * V.rate); add(r < 0 ? `It dislikes ${T}` : `It likes ${T}`, r * V.relations); add('Its own budget is short', -Math.max(0, deficitNow(c) - 1) * V.deficit);
    add(`${T} may not pay it back`, -Math.max(0, AI.interest(t) - 0.05) * V.risk - (this.list().some(x => x.t === t && x.late) ? 25 : 0) - (this.bad(t) ? 20 : 0)); add(`The pledge: ${lowFirst(this.place(D.pl))}`, 4 + Math.min(12, 100 * this.income(D.pl) / Math.max(1e-6, D.v) * 0.5) + (D.pl.k === 'base' ? V.pledge : 0)); if (Pol.neighbours(c).includes(t)) add('It wants a say next door', V.near); if (Ambition.targets(c).includes(t)) add('Its ambition is about them', V.ambition); add('The size of the loan', -100 * D.v / G.ec[c].gdp * V.size); return L;
  },
  bad: t => ((G.dip.unpaid || {})[t] || -9999) > G.day - 1825,   // it did not pay a loan back in the last five years
  give(D) {
    const { c, t, v } = D, P = G.player, was = this.owed(c, t), id = this.list().reduce((m, x) => Math.max(m, x.id), 0) + 1, x = { id, c, t, v, v0: v, r: D.r, y: D.y, pay: this.yearly(v, D.r, D.y), pl: { k: D.pl.k, h: D.pl.h }, s: G.day, late: 0 }; G.ec[c].debt += v; G.ec[t].debt -= v; G.dip.loans = [...this.list(), x]; this.ties(c, t, was);
    if (c !== P && t !== P) News.tell('treaty', [c, t], `${cname(c)} lends ${cname(t)} ${money(v)}. The pledge: ${lowFirst(this.place(x.pl))}`, M.countries[t].cap); return x;
  },
  end(x) { G.dip.loans = this.list().filter(y => y !== x); },
  // pays the rest at once
  payOff(x) { G.ec[x.t].debt += x.v; G.ec[x.c].debt -= x.v; this.end(x); if (G.day - x.s > 365) Pol.addRel(x.c, x.t, 4, 0, 'A loan paid back'); },

  /* ------------------------------------------------ every month */
  payWhy(x) {
    const { c, t } = x, V = INFV.loans.pay, L = [], add = points(L), r = Pol.rel(c, t), C = cname(c); add('It gave its word', V.word * Math.min(1.2, Trust.of(t) / TRUSTV.usual)); add('The pledge would be lost', V.pledge + this.worth(t, x.pl) * 0.5); add('It may need the next loan', this.need(t) * V.next); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); if (Pol.neighbours(t).includes(c) && Causes.seen(t, c) > 1.3 * Causes.power(t)) add(`It fears ${C}`, V.fear); add('Its budget is short', -Math.max(0, deficitNow(t) - 1) * V.deficit); add('Its old debts are heavy', -AI.interest(t) * V.debts); add('The payments', -100 * x.pay / G.ec[t].gdp * V.size); return L;
  },
  monthly() {
    const P = G.player; for (const x of [...this.list()]) {
      const { c, t } = x; if (!isState(c) || !isState(t)) { this.end(x); continue; } if (atWar(c, t)) { x.late++; x.v *= 1 + x.r / 1200; continue; }
      if (G.owner[x.pl.h] !== t || x.pl.k === 'none') { const l = this.places(t)[0]; if (l) x.pl = { k: l.k, h: l.h }; }
      const will = t === P ? !x.stop : Causes.sum(this.payWhy(x)) > 0;
      if (will) { const d = Math.min(x.v * (1 + x.r / 1200), x.pay / 12); G.ec[t].debt += d; G.ec[c].debt -= d; x.v = x.v * (1 + x.r / 1200) - d; x.paid = (x.paid || 0) + d; if (x.late) { x.late = 0; x.wait = 0; if (c === P) logMsg(`${cname(t)} pays its loan again`, 'good'); } if (x.v < 1e-6 * G.ec[t].gdp) { this.end(x); Pol.addRel(c, t, 3, 2, 'A loan paid back'); if (c === P || t === P) logMsg(`${t === P ? 'We have' : `${cname(t)} has`} paid back the loan ${t === P ? `of ${cname(c)}` : 'of ours'}. ${money(x.paid)} in all`, 'good', M.countries[t].cap); } continue; }
      x.v *= 1 + x.r / 1200; x.late++; if (x.late === 1) { Trust.lose(t, 6); (G.dip.unpaid = G.dip.unpaid || {})[t] = G.day; if (c !== P && t !== P) logMsg(`${cname(t)} stops paying its loan to ${cname(c)}`, 'info'); } if (x.late < 2 || (x.wait || 0) > G.day) continue;
      if (c === P) { if (!x.asked || G.day - x.asked > 180) { x.asked = G.day; this.card(x); } continue; } this.settle(x);
    }
    for (const h of [...(G.dip.held || [])]) if (h.until <= G.day || G.owner[h.h] !== h.t || !isState(h.c) || atWar(h.c, h.t)) { G.dip.held = G.dip.held.filter(y => y !== h); G.dip.rep = (G.dip.rep || []).filter(r => r.held !== h.id); if (h.c === P || h.t === P) logMsg(`${this.place(h)} is run by ${h.t === P ? 'us' : cname(h.t)} again`, h.t === P ? 'good' : 'info', h.h); }
    this.ai();
  },
  // a computer country that is not paid: it waits, takes the pledge, or wants an alliance for it
  settle(x) {
    const { c, t } = x, V = INFV.loans.take, L = [], add = points(L); add('A lender wants its money', V.lender + Math.min(20, 100 * x.v / G.ec[c].gdp * V.sum)); add('It likes them', -Math.max(0, Pol.rel(c, t)) * 0.4); add('It dislikes them', Math.max(0, -Pol.rel(c, t)) * 0.4); add('It hopes to get more from them later', -Pol.influence(c, t) * 0.25); add('It fears them', Causes.seen(c, t) > Causes.power(c) * 1.5 ? -15 : 0);
    if (Causes.sum(L) > 0 && x.pl.k !== 'none') this.take(x); else if (Pol.rel(c, t) > 30 && !Pol.allied(c, t) && enemiesOf(c).length && Causes.sum(this.allyWhy(x)) > 0) this.ally(x); else this.wait(x);
  },
  card(x) {
    const T = cname(x.t), L = this.allyWhy(x), s = Causes.sum(L), inc = this.income(x.pl); UI.eventCard({ kind: 'diplomacy', title: `${T} does not pay`, hex: x.pl.h, text: `${T} owes us ${money(x.v)} and has stopped paying. Reason: ${lowFirst(worst(this.payWhy(x)))}. ${x.pl.k === 'none' ? 'Nothing is left that we could take' : `The pledge: ${lowFirst(this.place(x.pl))}`}.`,
      options: [{ label: 'Give them time', effect: `Relations +${INFV.loans.wait.relations}, influence +${INFV.loans.wait.influence}. The interest is added to the loan.`, fn: deed('loan', x.id, 'wait') }, ...(x.pl.k === 'none' ? [] : [{ label: 'Take the pledge', effect: `${this.takeText(x)} Relations ${signed(INFV.loans.take.relations)}.`, fn: deed('loan', x.id, 'take') }]), ...(Pol.allied(x.c, x.t) ? [] : [{ label: 'Demand an alliance for it', effect: `${s > 0 ? 'They would sign' : `They would refuse: ${lowFirst(worst(L))}`}. The loan is forgiven.`, fn: deed('loan', x.id, 'ally') }])] });
  },
  span: x => within(x.v / Math.max(1e-6, Loan.income(x.pl)), 2, INFV.loans.take.years),
  // how much of the debt the pledge pays off. The rest stays owed
  cut(x) { return Math.min(x.v, x.pl.k === 'none' ? 0 : x.pl.k === 'base' ? INFV.loans.take.base * G.ec[x.t].gdp : this.income(x.pl) * this.span(x)); },
  takeText(x) { const n = this.cut(x), rest = x.v - n; return `${this.takeWhat(x)} ${rest > 0.01 * x.v ? `That pays off ${money(n)}, and ${money(rest)} stay owed.` : 'The debt is settled with it.'}`; },
  takeWhat(x) { return x.pl.k === 'base' ? `Our brigades may stand in ${cname(x.t)} for ${Math.round(this.span(x))} years.` : `We run it for ${Math.round(this.span(x))} years: ${money(this.income(x.pl))} a year.`; },
  wait(x) { x.wait = G.day + 180; Pol.addRel(x.c, x.t, INFV.loans.wait.relations, 0, 'Time to pay'); Pol.addInfluence(x.c, x.t, INFV.loans.wait.influence); if (x.t === G.player) UI.notify(`${cname(x.c)} gives us time to pay. We owe ${money(x.v)}`, 'info'); },
  take(x) {
    const { c, t, pl } = x, V = INFV.loans.take, P = G.player, n = this.cut(x), y = this.span(x), until = G.day + Math.round(365.25 * y), H = G.dip.held || (G.dip.held = []), id = H.reduce((m, h) => Math.max(m, h.id), 0) + 1, inc = this.income(pl); H.push({ id, c, t, k: pl.k, h: pl.h, until, s: G.day }); Peace.ensure(); G.dip.rep.push({ f: t, t: c, amt: inc, until, held: id }); if (pl.k === 'base') Pass.grant(t, c, Math.round(365.25 * y));
    x.v -= n; if (x.v > 0.01 * x.v0) { const l = this.places(t)[0]; x.pl = l ? { k: l.k, h: l.h } : { k: 'none', h: M.countries[t].cap }; x.late = 0; x.asked = 0; x.wait = G.day + 180; G.dip.loans = [...this.list()]; } else this.end(x); Pol.addRel(c, t, V.relations, -5, 'The pledge was taken'); grp(t, 5, V.nationalists); G.pol[t].legit = Math.max(0, G.pol[t].legit + V.legit); News.tell('treaty', [c, t], `${cname(c)} takes the pledge for an unpaid loan of ${cname(t)}: ${lowFirst(this.place(pl))}`, pl.h, { k: t === P ? 'bad' : 'info', quiet: c === P }); return { inc, until };
  },
  allyWhy(x) {
    const { c, t } = x, V = INFV.loans.ally, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t); add('An alliance can mean war', -V.start); add('The debt is forgiven', Math.min(30, 100 * x.v / G.ec[t].gdp * V.size)); add('The pledge stays its own', this.worth(t, x.pl) * 0.6); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); add(`Influence of ${C} there`, Pol.influence(c, t) * V.influence); for (const e of enemiesOf(c)) if (isState(e)) add(`${C} is at war with ${cname(e)}`, -V.war); const f = Causes.fear(t); if (f && f.k !== c) add(`It fears ${cname(f.k)}`, Math.min(1.5, f.v) * V.fear); return L;
  },
  ally(x) { const { c, t } = x, L = this.allyWhy(x); if (Pol.allied(c, t) || Causes.sum(L) <= 0) return { ok: false, L }; this.end(x); G.dip.allies.push([c, t]); Pol.addRel(c, t, 8, 5, 'Alliance signed'); Pass.dirty(); News.tell('pact', [c, t], `${cname(t)} signs an alliance with ${c === G.player ? 'us' : cname(c)}, and its loan is forgiven`, M.countries[t].cap, { quiet: c === G.player }); return { ok: true, L }; },
  // the debtor is the player: he stops paying, or pays again
  stopPaying(x, on) { x.stop = on ? 1 : 0; if (on && !x.late) Pol.addRel(x.c, x.t, -8, 0, 'We stopped paying'); },

  /* ------------------------------------------------ others buy the debt */
  price: x => x.v * (1 + INFV.loans.sell.premium),
  sellNo(b, x) { return x.c === b ? 'It is our own loan' : x.t === b ? 'We owe it ourselves' : atWar(b, x.c) || atWar(b, x.t) ? 'We are at war' : this.price(x) > G.ec[b].gdp * INFV.loans.mostLender ? 'It is too much money for us' : ''; },
  // would the lender sell the loan x to b?
  sellWhy(b, x) { const V = INFV.loans.sell, L = [], add = points(L), T = cname(x.t), r = Pol.rel(x.c, b); add('Money today is better than money later', V.start); add('They have stopped paying', x.late ? V.late : 0); add('Its own budget is short', Math.max(0, deficitNow(x.c) - 2) * 3); add(`It would lose its say in ${T}`, -Pol.influence(x.c, x.t) * V.influence); if (Ambition.targets(x.c).includes(x.t)) add(`${T} matters to it`, -14); add(r < 0 ? `It dislikes ${cname(b)}` : `It likes ${cname(b)}`, r * V.relations); return L; },
  sell(b, x) { const p = this.price(x), was = x.c, P = G.player; G.ec[b].debt += p; G.ec[was].debt -= p; x.c = b; x.late = 0; x.wait = 0; x.asked = 0; Pol.addInfluence(b, x.t, 3); Pol.addInfluence(was, x.t, -5); if (was === P || x.t === P || b === P) logMsg(`${b === P ? 'We buy' : `${cname(b)} buys`} the loan of ${x.t === P ? 'our country' : cname(x.t)} from ${was === P ? 'us' : cname(was)} for ${money(p)}`, 'info', M.countries[x.t].cap); },

  /* ------------------------------------------------ computer countries lend, and buy the loans of others */
  // the loan that c would offer t, or null
  offer(c, t) {
    const pl = this.places(t); if (!pl.length || Pol.sanctions(c, t) || Pol.sanctions(t, c)) return null; const most = this.most(c, t), m = this.market(t), wish = [...pl].sort((a, b) => (b.k === 'base' && Pol.neighbours(c).includes(t) ? 1 : 0) - (a.k === 'base' && Pol.neighbours(c).includes(t) ? 1 : 0) || b.v - a.v); let best = null;
    for (const s of [0.05, 0.02, 0.01]) { const v = +(G.ec[t].gdp * s).toPrecision(2); if (v > most) continue; for (const r of [m, m - 1.5]) for (const p of wish.slice(0, 3)) { const D = { c, t, v, r: Math.max(0.5, +r.toFixed(1)), y: 10, pl: { k: p.k, h: p.h } }; if (this.no(D)) continue; const a = c === G.player ? 1 : Causes.sum(this.lendWhy(D)), b = Causes.sum(this.why(D)); if (a > 0 && (b > 0 || t === G.player) && (!best || a > best.a)) best = { a, D }; } if (best) return best.D; } return null;
  },
  ai() {
    const V = INFV.loans, P = G.player, poor = []; for (let t = 0; t < NC(); t++) if (isState(t) && G.ec[t].last && this.need(t) > 6) poor.push(t); if (!poor.length) return;
    for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || !G.ec[c].last || deficitNow(c) > 3 || AI.interest(c) > 0.12 || enemiesOf(c).length || rnd() > V.ai) continue; const am = Ambition.targets(c), nb = Pol.neighbours(c), l = poor.filter(t => t !== c && !atWar(c, t) && (Pol.rel(c, t) > 0 || am.includes(t))).sort((a, b) => (am.includes(b) + nb.includes(b)) * 40 + Pol.rel(c, b) - (am.includes(a) + nb.includes(a)) * 40 - Pol.rel(c, a)); if (!l.length) continue; const t = l[Math.floor(rnd() * Math.min(3, l.length))], D = this.offer(c, t); if (!D) continue;
      if (t !== P) this.give(D); else if (!Ops.cool('loan')) { Ops.setCool('loan', 300); this.offerCard(D); }
    }
    for (const x of this.list()) { if (rnd() > V.aiBuy) continue; const l = []; for (let b = 0; b < NC(); b++) if (b !== P && isState(b) && G.ec[b].last && deficitNow(b) < 2 && Ambition.targets(b).includes(x.t) && !this.sellNo(b, x)) l.push(b); if (!l.length) continue; const b = pickOf(l); if (x.c === P) { if (!Ops.cool('buyloan')) { Ops.setCool('buyloan', 200); this.buyCard(b, x); } } else if (Causes.sum(this.sellWhy(b, x)) > 0) this.sell(b, x); }
  },
  words: D => `${money(D.v)} for ${D.y} years at ${D.r}% interest: ${money(Loan.yearly(D.v, D.r, D.y))} a year. The pledge: ${lowFirst(Loan.place(D.pl))}`,
  offerCard(D) { const C = cname(D.c); UI.eventCard({ kind: 'diplomacy', title: `${C} offers a loan`, hex: D.pl.h, text: `${C} would lend us ${this.words(D)}. The banks take ${this.market(D.t).toFixed(1)}%.`, options: [{ label: 'Take it', effect: `Our debt falls by ${money(D.v)} today. ${C} gets a say here as long as we owe it money.`, fn: deed('loanTake', D) }, { label: 'No, thank you', effect: 'Nothing changes.', fn: () => { } }] }); },
  buyCard(b, x) { const B = cname(b), T = cname(x.t); UI.eventCard({ kind: 'diplomacy', title: `${B} wants to buy a loan`, hex: M.countries[x.t].cap, text: `${T} owes us ${money(x.v)}. ${B} would pay us ${money(this.price(x))} for it today, because it wants a say in ${T}.`, options: [{ label: 'Sell it', effect: `We get ${money(this.price(x))}. Our influence in ${T} −5, and it no longer grows.`, fn: deed('loanSell', x.id, b) }, { label: 'Keep it', effect: `Relations with ${B} −3.`, fn: deed('rel', b, -3) }] }); },
};

/* ---------------------------------------------------------------- what we own in other countries (5.6). G.dip.stakes: [{ c: who owns, t: where, v: $bn paid }].
   The state buys factories, power lines or a bank there. The money becomes output of the other country, never money of its state, and the owner gets the profit */
const Stake = {
  list: () => G.dip.stakes || (G.dip.stakes = []), get: (c, t) => ((G.dip && G.dip.stakes) || []).find(x => x.c === c && x.t === t), of(c, t) { const x = this.get(c, t); return x ? x.v : 0; },
  all: c => ((G.dip && G.dip.stakes) || []).reduce((s, x) => s + (x.c === c ? x.v : 0), 0), share(c, t) { return 100 * this.of(c, t) / G.ec[t].gdp; },   // in percent of a year of their output
  price: t => G.ec[t].gdp * DEEDV.invest.size, run: (c, t) => Ops.find(x => x.k === 'finvest' && x.c === c && x.t === t),
  gain(c, t) { const V = DEEDV.invest; return within(1 + Pol.rel(c, t) / 100, V.least, V.best) * V.influence / (1 + this.share(c, t) / V.half); },   // influence: a friend listens more, and the tenth factory impresses less than the first
  profit(c, t) { return Pol.sanctions(c, t) || Pol.sanctions(t, c) ? 0 : this.of(c, t) * DEEDV.invest.profit; },
  income(c) { return ((G.dip && G.dip.stakes) || []).reduce((s, x) => s + (x.c === c ? this.profit(c, x.t) : 0), 0); },
  // would t let c buy more?
  why(c, t) {
    const V = DEEDV.invest.why, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t); add('Money and jobs', V.jobs); add('It guards its companies', -V.guard); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); add(`${C} owns a lot there already`, -this.share(c, t) * V.owned); add('It needs money', Loan.need(t) / INFV.loans.need.most * V.need);
    if (G.dip.claims.some(x => x.c === c && x.t === t)) add(`${C} claims its land`, -V.claim); if (Pol.neighbours(t).includes(c) && Causes.seen(t, c) > 2 * Causes.power(t)) add(`It fears ${C}`, -V.fear); return L;
  },
  no(c, t) { const o = this.run(c, t), V = DEEDV.invest; return o ? `We invest there already: ${daysTxt(Ops.left(o))} left` : atWar(c, t) ? 'We are at war with them' : Pol.sanctions(c, t) || Pol.sanctions(t, c) ? 'Not while sanctions are in force' : this.all(c) + (G.ops || []).reduce((s, x) => s + (x.k === 'finvest' && x.c === c ? x.cost : 0), 0) + this.price(t) > V.most * G.ec[c].gdp ? `It is too much for us: at most ${pct(V.most)} of our output abroad` : ''; },
  ask(c, t) { const no = this.no(c, t); if (no) return no; const L = this.why(c, t); return Causes.sum(L) > 0 ? '' : `They refuse: ${lowFirst(worst(L))}`; },
  start(c, t) { if (this.ask(c, t)) return null; const cost = this.price(t); G.ec[c].debt += cost; return Ops.start({ k: 'finvest', c, t, days: DEEDV.invest.days, cost }); },
  done(c, t, v) { const V = DEEDV.invest, x = this.get(c, t); Pol.addInfluence(c, t, this.gain(c, t)); G.ec[t].prod *= 1 + V.output * v / G.ec[t].gdp; if (x) x.v += v; else this.list().push({ c, t, v }); },
  monthly() {
    if (!G.dip.stakes || !G.dip.stakes.length) return; const P = G.player; for (const x of [...G.dip.stakes]) {
      const { c, t, v } = x, gone = !isState(c) || !isState(t), war = !gone && atWar(c, t); if (gone || war) { G.dip.stakes = G.dip.stakes.filter(y => y !== x); if (war && (c === P || t === P)) UI.notify(t === P ? `We take over what ${cname(c)} owned here: ${money(v)}` : `${cname(t)} seizes what we own there: ${money(v)} are lost`, t === P ? 'good' : 'bad', M.countries[t].cap); continue; }
      G.ec[c].debt -= this.profit(c, t) / 12;
    }
  },
};
OPX.loan = {
  label: o => (o.ask ? `Asking ${cname(o.t)} for a loan` : `Offering ${cname(o.t)} a loan`),
  run(o) {
    const { D, ask } = o, no = Loan.no(D), L = no ? [] : ask ? Loan.lendWhy(D) : Loan.why(D), ok = !no && Causes.sum(L) > 0, T = cname(o.t), x = ok ? Loan.give(D) : null; if (o.c !== G.player) return;
    Res.done(ok ? (ask ? `${T} lends us ${money(D.v)}` : `${T} takes our loan`) : `${T} refuses the loan`, null, null, ok ? 'infl2' : 't', { c: o.t, h: ok ? D.pl.h : M.countries[o.t].cap, bad: !ok, go: ['diplomacy', 'Loans'], l: ok ? [Tell.row(ask ? 'We pay a year' : 'They pay a year', '', money(x.pay), ask ? -1 : 1), Tell.row('Pledge', '', Loan.place(D.pl))] : [], note: ok ? (ask ? 'Its influence here grows while we owe it money.' : 'Our influence there grows while they owe us money.') : `Reason: ${lowFirst(no || worst(L))}.` });
  },
};
OPX.buyloan = { label: o => `Buying a loan from ${cname(o.t)}`, run(o) { const x = Loan.get(o.l), no = x ? Loan.sellNo(o.c, x) : 'It is paid back already', L = no ? [] : Loan.sellWhy(o.c, x), ok = !no && Causes.sum(L) > 0; if (ok) Loan.sell(o.c, x); if (o.c === G.player) Res.done(ok ? `${cname(x.t)} owes the money to us now` : `${cname(o.t)} keeps the loan`, null, null, 't', { c: ok ? x.t : o.t, bad: !ok, go: ['diplomacy', 'Loans'], l: [], note: ok ? `They pay ${money(x.pay)} a year.` : `Reason: ${lowFirst(no || worst(L))}.` }); } };

/* ---------------------------------------------------------------- secret deals. G.dip.secret: [{ id, a, b, A, B, s: day, until, known: 1 when our spies found it }]. The deal itself runs like every other one (Deal) */
const Secret = {
  list() { return G.dip.secret || (G.dip.secret = []); }, get(id) { return this.list().find(x => x.id === id); },
  add(D, id, end) { const n = this.list().reduce((m, x) => Math.max(m, x.id), 0) + 1; this.list().push({ id: n, deal: id, a: D.a, b: D.b, A: D.A, B: D.B, s: G.day, until: Math.max(end, G.day + 1095) }); },
  sides: x => [[x.A, x.a, x.b], [x.B, x.b, x.a]],
  // the land that f promised in secret: [{ x: the entry, it, t: to whom }]
  promises(f) { const l = []; for (const x of this.list()) for (const [I, g, t] of this.sides(x)) if (g === f) for (const it of I) if (it.k === 'promise') l.push({ x, it, t }); return l; },
  // the others to whom the same land is promised
  twice(f, it, t) { return this.promises(f).filter(p => p.t !== t && p.it.d.some(d => it.d.includes(d))); },
  // who should not know of it: [[country, why, relations, whose fault]]
  hurt(x) {
    const V = INFV.secret, l = [], add = (k, w, r, f) => { if (isState(k) && k !== x.a && k !== x.b && !l.some(y => y[0] === k && y[3] === f)) l.push([k, w, r, f]); }; for (const [I, f, t] of this.sides(x)) for (const it of I) {
      if (it.k === 'promise') { add(it.x, 'its land was promised to others', V.owner, f); for (const p of this.twice(f, it, t)) add(p.t, 'the same land was promised to it', V.both, f); }
      if (it.k === 'pass' || it.k === 'money') for (const e of enemiesOf(t)) add(e, `${it.k === 'pass' ? 'its enemy may pass' : 'its enemy was paid'}`, V.enemy, f); if (it.k === 'leave') for (const k of Pol.defenders(it.x)) if (k !== f && k !== it.x) add(k, `a deal about ${cname(it.x)} behind its back`, -6, f);
    } return l;
  },
  // the chance in a month that it comes out, and who would find it
  risk(x) { const V = INFV.secret, k = this.hurt(x).map(h => h[0]); let net = 0, by = -1; for (const c of k) if (c !== G.player) for (const s of [x.a, x.b]) { const v = ((G.dip.spy[c] || {}).net || {})[s] || 0; if (v > net) { net = v; by = c; } } const more = this.list().filter(y => y !== x && [y.a, y.b].some(c => c === x.a || c === x.b)).length; return { p: V.month + V.net * net / 100 + V.more * more, by }; },
  // everybody hears of it
  out(x, by = -1) {
    const V = INFV.secret, P = G.player, H = this.hurt(x), us = x.a === P || x.b === P, both = H.filter(h => h[1] === 'the same land was promised to it'); G.dip.secret = this.list().filter(y => y !== x); const D = Deal.list().find(d => d.id === x.deal); if (D) D.open = 1;
    for (const [k, w, r, f] of H) { Pol.addRel(f, k, r, Math.round(r / 3), 'A secret deal'); World2.addGrudge(k, f, -r * 0.6); if (r === V.both) Trust.broke(f, 'promise', k); } for (const c of [x.a, x.b]) { Gift.run(c, { legit: V.legit[G.pol[c].gov] || -3 }); Trust.lose(c, V.trust * (both.some(h => h[3] === c) ? 1 : 0.4)); }
    // who hears that the same land was promised twice wants nothing to do with either promise
    for (const [k, , , f] of both) { const o = x.a === f ? x.b : x.a; Pol.addRel(f, o, V.both, -10, 'The same land promised twice'); for (const p of this.promises(f)) if (p.t === k) { const E = Deal.list().find(d => d.id === p.x.deal); G.dip.secret = this.list().filter(y => y !== p.x); if (E) Deal.drop(E); } if (D) Deal.drop(D); }
    const who = by === P ? 'We prove' : by >= 0 && G.ec[by] ? `The spies of ${cname(by)} prove` : 'A newspaper proves', t = `${who} that ${cname(x.a)} and ${cname(x.b)} have a secret deal. ${Deal.words({ a: x.a, b: x.b, A: x.A, B: x.B }, true)}`, angry = H.map(h => h[0]).filter((k, i, l) => k !== P && l.indexOf(k) === i);
    if (us) UI.eventCard({ kind: 'bad', title: 'Our secret deal is out', hex: M.countries[x.a === P ? x.b : x.a].cap, text: `${t}${angry.length ? ` ${listTxt(angry.map(cname), 3)} ${angry.length > 1 ? 'are' : 'is'} furious.` : ''}${both.length ? ' The same land was promised twice: both promises are dead.' : ''}`, options: [{ label: 'Understood', effect: 'Our legitimacy and the trust in our word fall.', fn: () => { } }] }); else News.tell('treaty', [x.a, x.b, ...H.map(h => h[0])], t, M.countries[x.a].cap, { s: both.length ? 4 : 2.5, k: H.some(h => h[0] === P) ? 'bad' : 'info' });
  },
  // our agents read the letters of t: one deal that we did not know
  find(t) { return this.list().find(x => !x.known && (x.a === t || x.b === t) && x.a !== G.player && x.b !== G.player); },
  show(x) { x.known = 1; const H = this.hurt(x), n = H.map(h => cname(h[0])).filter((k, i, l) => l.indexOf(k) === i); UI.eventCard({ kind: 'diplomacy', title: 'A secret deal', hex: M.countries[x.a].cap, text: `Our agents found it in the letters: ${cname(x.a)} and ${cname(x.b)} have a deal that nobody knows. ${Deal.words({ a: x.a, b: x.b, A: x.A, B: x.B }, true)}`, options: [{ label: 'Tell everybody', effect: `${n.length ? `${listTxt(n, 3)} will be furious. ` : ''}Both governments lose trust and legitimacy. Relations with both −10.`, fn: deed('secretOut', x.id) }, { label: 'Keep it for us', effect: 'It stays under Diplomacy, Deals. We can use it later.', fn: () => { } }] }); },
  tell(x) { const P = G.player; for (const c of [x.a, x.b]) Pol.addRel(P, c, -10, 0, 'We told of their secret'); this.out(x, P); },
  // a promise is due when the land belongs to the one who promised it. The first to be paid gets it
  due() {
    const P = G.player; for (const D of [...Deal.list()]) for (const it of [...D.l]) {
      if (it.k !== 'promise' || !Deal.list().includes(D)) continue; const { f, t } = it; if (!isState(f) || !isState(t) || atWar(f, it.x)) continue; const A = [{ k: 'land', d: it.d.filter(d => Peace.distHexes(d).some(h => G.owner[h] === f && G.ctrl[h] === f)) }]; const theirs = it.d.some(d => Peace.distHexes(d).some(h => G.owner[h] !== it.x && G.owner[h] !== f)); if (!A[0].d.length && !(theirs && it.won)) continue;
      D.l = D.l.filter(i => i !== it); if (!D.l.length) Deal.drop(D); if (!A[0].d.length || Deal.no(A[0], f, t)) { Call.settle(f, t, A, false); continue; } for (const p of this.promises(f)) if (p.t !== t && p.it.d.some(d => it.d.includes(d))) for (const E of Deal.list()) for (const i of E.l) if (i.k === 'promise' && i.f === f && i.t === p.t) i.won = 1;
      if (f === P) { Call.dueCard({ f, t, foe: it.x, A }, A); continue; } const L = [['It gave its word', FAVV.keep]]; for (const i of A) Deal.worth(L, i, f, t, true); L.push(['Its friend', Pol.rel(f, t) * 0.3]); if (Causes.power(t) > Causes.power(f)) L.push([`It fears ${cname(t)}`, 15]); if (D.open) L.push(['Everybody knows of it', 8]); Call.settle(f, t, A, Causes.sum(L) > 0);
    }
  },
  monthly() { const l = this.list(); G.dip.secret = l.filter(x => x.until > G.day && isState(x.a) && isState(x.b) && !(x.a !== x.b && atWar(x.a, x.b))); this.due(); for (const x of [...this.list()]) { const r = this.risk(x); if (this.list().includes(x) && rnd() < r.p) this.out(x, r.by); } },
};
{
  onDay(5, () => { if (G.dip && G.ec && G.pol) { Loan.monthly(); Stake.monthly(); Secret.monthly(); } });
  const run = Pol.spyResolve; Pol.spyResolve = function (o, quiet) {
    const r = run.call(this, o, quiet); if (!r || !r.ok || o.a !== 'intel') return r; const x = Secret.find(o.t); if (!x) return r;
    if (o.c === G.player) Secret.show(x); else if (Secret.hurt(x).some(h => h[0] === o.c)) Secret.out(x, o.c); return r;
  };
}
