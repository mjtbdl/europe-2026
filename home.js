/* Europe 2026: the economy at home (version 5.1): who pays the taxes, what a cut in welfare does, the credit rating, the price of plans and of stopping early,
   unpaid mercenaries, railways and pipelines, how many people there are and where they move, places we follow, and our biggest problems.
   Values: data/home.json. Targets: design/values.md. Answers are lists [[text, points]], above 0 means yes. Screens: ui12.js */
'use strict';

let HOMEV; fromData(({ home }) => { HOMEV = home; });
// the entry for a country in a table by letters. A country born in play has the one of its parent
const byParent = (T, c) => { for (let k = c, n = 0; M.countries[k] && n < 9; k = M.countries[k].parent, n++) if (T[M.countries[k].a3]) return T[M.countries[k].a3]; return null; };

/* ---------------------------------------------------------------- who pays (ECO-18). e.tax: all taxes in percent of output, e.tx: the part of each payer. They always add up:
   whoever moves e.tax alone moves everybody in step */
const PAYERS = ['work', 'firm', 'farm', 'rich'];
const Tax = {
  shares: c => byParent(HOMEV.payerShares, c) || PAYERS.map(k => HOMEV.payers[k].share),
  usual(c, e = G.ec[c]) { return this.shares(c).map(s => s * e.tax0); },
  parts(c, e = G.ec[c]) { const t = e.tx || this.usual(c, e), s = t.reduce((a, b) => a + b, 0); return Math.abs(s - e.tax) < 1e-6 ? t : t.map(x => x * e.tax / (s || 1)); },
  // points above (or below) what each payer is used to
  more(c, e) { const u = this.usual(c, e); return this.parts(c, e).map((x, i) => (Math.abs(x - u[i]) < 1e-9 ? 0 : x - u[i])); },
  // with another value for one payer: { tx, tax }
  moved(c, i, v, e = G.ec[c]) { const tx = [...this.parts(c, e)]; tx[i] = Math.max(0, v); return { tx, tax: tx.reduce((a, b) => a + b, 0) }; },
  // money that does not come in, because it was hidden or left the country, in percent of output
  leak(c, e, d = this.more(c, e)) { return d.reduce((s, x, i) => s + (x > 0 ? x * Math.min(0.7, HOMEV.payers[PAYERS[i]].leak * x) : 0), 0); },
  comes(c, e = G.ec[c]) { return e.tax - this.leak(c, e); },
  sum(c, e, k) { return this.more(c, e).reduce((s, x, i) => s + x * HOMEV.payers[PAYERS[i]][k], 0); },
  // growth in points a year. A cut gives back about half of what the same rise takes
  growth(c, e) { return -this.more(c, e).reduce((s, x, i) => s + x * HOMEV.payers[PAYERS[i]].growth * (x < 0 ? HOMEV.less : 1), 0); },
  jobs(c, e) { return Math.max(0, this.sum(c, e, 'jobs')); }, food(c, e) { return within(1 - this.sum(c, e, 'food'), 0.8, 1.1); },
  mood(c, e, tg) { this.more(c, e).forEach((x, i) => { const g = HOMEV.payers[PAYERS[i]].groups; if (x) for (const k in g) tg[k] += x * g[k]; }); },
  /* ---- computer countries: who has to pay more when money is short? */
  why(c, i) {
    const V = HOMEV.tax, L = [], add = points(L), e = G.ec[c], P = HOMEV.payers[PAYERS[i]], g = +Object.keys(P.groups)[0], d = this.more(c, e)[i], fam = Pol.fam(c); add('Nobody likes new taxes', -V.start); add('Its budget is short', Math.max(0, deficitNow(c) - 2) * V.deficit); add('Interest eats its budget', Math.max(0, AI.interest(c) - 0.06) * V.interest);
    add(`${GROUPS[g]} are ${G.so[c].grp[g] < 0 ? 'angry already' : 'content'}`, G.so[c].grp[g] * V.mood); const t = (V.taste[fam] || V.taste.cr)[i]; add(t < 0 ? 'Its voters want them to pay' : 'Its voters want to spare them', -t); add('Their money would leave the country', -P.leak * Math.max(0, d) * V.leak); return L;
  },
  ai(c) {
    const e = G.ec[c], V = HOMEV.tax; if (rnd() > 0.5) return; const step = i => (i === 2 ? V.step * 0.4 : V.step), put = (i, v) => Object.assign(e, this.moved(c, i, v, e)); let best = -1, bs = 0;
    if (deficitNow(c) > 3.5) PAYERS.forEach((_, i) => { const s = Causes.sum(this.why(c, i)); if (s > bs) { bs = s; best = i; } });
    if (best >= 0) return put(best, this.parts(c, e)[best] + step(best)); if ((e.last.balance || 0) < -e.gdp * 0.01) return;
    // the budget is in order: whoever suffers most pays less
    const d = this.more(c, e); let w = -1, ws = 0; d.forEach((x, i) => { const s = x > 0.01 ? x * 5 - G.so[c].grp[+Object.keys(HOMEV.payers[PAYERS[i]].groups)[0]] : 0; if (s > ws) { ws = s; w = i; } }); if (w >= 0) put(w, this.parts(c, e)[w] - Math.min(step(w), d[w]));
  },
};

/* ---------------------------------------------------------------- welfare (BUG-74). A cut saves money at once. Poverty comes slowly, in about a year and a half, and hurts everywhere: e.poor, in points of the cut */
const Welfare = {
  cut: e => Math.max(0, e.wel0 - e.wel),
  stab(e) { let d = e.wel0 - e.wel, s = 0; if (d <= 0) return -d * 0.4; for (const [n, v] of HOMEV.welfare.steps) { s += Math.min(d, n) * v; d -= n; if (d <= 0) break; } return -s; },
  mood(e, tg) { const d = this.cut(e), g = HOMEV.welfare.groups; if (!d) tg[2] += (e.wel - e.wel0) * 4; else for (const k in g) tg[k] -= d * g[k]; },
  growth(e) { return -this.cut(e) * HOMEV.welfare.growth; },
  next(e) { const p = e.poor || 0, v = p + (this.cut(e) - p) / HOMEV.welfare.months; return v < 0.005 ? 0 : v; },
};

/* ---------------------------------------------------------------- the credit rating (BUG-69): what lenders ask, and how many investors come. It moves one step a month. e.rat0: the rating of the first month,
   the usual interest and growth of the country fit that one */
const Rating = {
  of(dr, ir) { return dr < 0.4 && ir < 0.05 ? 'AAA' : dr < 0.7 && ir < 0.08 ? 'AA' : dr < 1 && ir < 0.12 ? 'A' : dr < 1.3 && ir < 0.18 ? 'BBB' : dr < 1.7 && ir < 0.25 ? 'BB' : dr < 2.2 && ir < 0.35 ? 'B' : 'CCC'; },
  at: r => Math.max(0, HOMEV.rating.order.indexOf(r)),
  put(c, e, dr, ir) {
    const to = this.cap(e, this.of(dr, ir)), was = e.rating, O = HOMEV.rating.order; if (e.rat0 == null || to === 'D') e.rating = to; else e.rating = O[this.at(was) + Math.sign(this.at(to) - this.at(was))];
    if (e.rat0 == null) e.rat0 = to === 'D' ? 'CCC' : to; else if (c === G.player && e.rating !== was && to !== 'D') { const up = this.at(e.rating) < this.at(was); UI.notify(`Our credit rating ${up ? 'rises' : 'falls'} from ${was} to ${e.rating}. ${this.text(e)}`, up ? 'good' : 'bad'); logMsg(`Our credit rating ${up ? 'rises' : 'falls'} from ${was} to ${e.rating}`, up ? 'good' : 'bad'); }
  },
  // after a bankruptcy no lender believes the numbers at once: the best rating that they give, a step better each time a fifth of the distrust is gone
  cap(e, r) { const w = bustW(e), O = HOMEV.rating.order; return w > 0 ? O[Math.max(this.at(r), this.at('BBB') + Math.min(4, Math.ceil(w * 5) - 1))] : r; },
  // how much trust a month brings back: twice as much for a state that lives within its means, half for one that borrows a lot again
  back(c, e = G.ec[c]) { const b = e.last && e.last.balance != null ? e.last.balance / e.gdp : 0; return b >= 0 ? BUSTV.back[0] : b > -BUSTV.back[3] ? BUSTV.back[1] : BUSTV.back[2]; },
  left(c, e = G.ec[c]) { return Math.max(1, Math.ceil((e.bankrupt || 0) / this.back(c, e))); },   // months, if the budget stays as it is
  diff(e, k) { if (e.rat0 == null) return 0; const T = HOMEV.rating[k]; return T[this.at(e.rating)] - T[this.at(e.rat0)]; },
  // who lives on aid borrows from friends, not on the market: they do not look at the rating
  interest(e) { const v = this.diff(e, 'interest'); return v > 0 ? v * Math.max(0, 1 - ((e.last && e.last.aid) || 0) / e.gdp / HOMEV.rating.friends) : v; }, growth(e) { return this.diff(e, 'growth'); },
  // lenders wait while a country that was attacked defends itself, and for some time after (BUG-88): nobody asks it for money in the middle of the war. What it does not pay stays as debt
  waits(c) { const e = G.ec[c]; if (Will.wars(c).some(w => Will.role(w, c).k === 'home')) e.wait = G.day + HOMEV.rating.wait; return (e.wait || 0) > G.day; },
  text(e) { const i = this.interest(e), g = this.growth(e); return Math.abs(i) < 0.05 && Math.abs(g) < 0.02 ? 'Lenders and investors treat us as at the start.' : `Lenders ask ${signed1(+i.toFixed(1), ' points')} of interest, investors bring ${signed1(+g.toFixed(2), ' points')} of growth, against the start.`; },
};

/* ---------------------------------------------------------------- national plans and what it costs to stop something early (ECO-17, ECO-20) */
const PlanCost = {
  most: () => HOMEV.plans.most, year: (c, k, e = G.ec[c]) => e.gdp * (PLANS[k].cost || 0) / 100, all(c, e = G.ec[c]) { let s = 0; for (const p of e.plans) s += PLANS[p.t].cost || 0; return e.gdp * s / 100; },
  stop: (c, k) => PlanCost.year(c, k) * HOMEV.plans.stop, early: p => G.day - p.start < 365 * 5,
  // computer countries take the plans their voters like, as long as they can pay for them
  ai(c, pref) {
    const e = G.ec[c], V = HOMEV.plans.ai, d = deficitNow(c); if (e.plans.length && d > V.drop && rnd() < 0.15) { const p = [...e.plans].filter(x => PLANS[x.t].cost > 0).sort((a, b) => PLANS[b.t].cost - PLANS[a.t].cost)[0]; if (p) Econ.setPlans(c, e.plans.map(x => x.t).filter(t => t !== p.t)); return; }
    if (e.plans.length >= this.most() || G.day < 10) return; const t = pref.find(k => !e.plans.some(p => p.t === k) && d + (PLANS[k].cost || 0) < V.deficit); if (t) e.plans = [...e.plans, { t, start: G.day }];
  },
};
const Stop = {
  /* a programme: the builders are paid a part of what is left */
  progPrice: p => p.cost * p.left / 12 * HOMEV.stop.programme,
  prog(c, id) { const e = G.ec[c], p = e.progs.find(x => x.id === id && x.left > 0); if (!p) return false; e.debt += this.progPrice(p); e.progs = e.progs.filter(x => x !== p); if (c === G.player) Slow.drop('prog:' + p.id); return true; },
  /* money for a party abroad: some months in one sum, and it tells everybody that its friend has left */
  fund: (c, t) => (G.backing || []).find(b => b.c === c && b.t === t && b.until > G.day), fundPrice: t => Parties.price(t) * HOMEV.stop.party,
  party(c, t) { const b = this.fund(c, t); if (!b) return false; G.ec[c].debt += this.fundPrice(t); const p = G.pol[t], x = p && p.parties.find(y => y.n === b.p); if (x) { x.s = Math.max(0.5, x.s - HOMEV.stop.votes); Pol.normalise(t); } G.backing = G.backing.filter(y => y !== b); if (c === G.player) Slow.drop('back:' + t); return true; },
  /* a trade deal: the other side is hurt, and everybody believes our word a little less */
  tradeLoss(a, b) { const q = Trade.now(); if (!q) return { a: 0, b: 0 }; const z = Trade.whatIf(d => { d.trade = d.trade.filter(x => !(x.includes(a) && x.includes(b))); }); return { a: Trade.loss(a, z, q), b: Trade.loss(b, z, q) }; },
  trade(a, b, why = '') { if (!Pol.hasTrade(a, b)) return false; G.dip.trade = G.dip.trade.filter(x => !(x.includes(a) && x.includes(b))); Pol.addRel(a, b, -HOMEV.stop.trade, 0, 'Trade deal ended'); Trust.lose(a, HOMEV.stop.tradeTrust); if (a !== G.player) News.tell('treaty', [a, b], `${cname(a)} ends its trade deal with ${b === G.player ? 'us' : cname(b)}${why ? `. Reason: ${why}` : ''}`, M.countries[a].cap, { k: b === G.player ? 'bad' : 'info', quiet: b !== G.player }); return true; },
  // a computer country ends a deal with somebody it has come to dislike
  ai() { for (const [x, y] of [...G.dip.trade]) for (const [a, b] of [[x, y], [y, x]]) if (a !== G.player && isState(a) && G.ec[b] && Pol.rel(a, b) < -25 && rnd() < 0.05) { this.trade(a, b, `it dislikes ${b === G.player ? 'us' : cname(b)}`); break; } },
};

/* ---------------------------------------------------------------- mercenaries fight for money (WAR-33) */
const Mercs = {
  // the part of their pay that they get: all of it, until the state is bankrupt
  pay(c, e = G.ec[c]) { return 1 - (1 - HOMEV.mercs.bankrupt) * bustW(e); },
  chance(c) { return within((HOMEV.mercs.pay - this.pay(c)) * HOMEV.mercs.leave, 0, 0.5); },
  monthly(c) {
    const e = G.ec[c]; if (!e.merc) { e.unpaid = 0; return; } const ch = this.chance(c); if (!ch) { e.unpaid = 0; return; } e.unpaid = (e.unpaid || 0) + 1; const us = c === G.player;
    if (e.unpaid === 1) { if (us) UI.notify(`Our mercenaries get only ${Math.round(100 * this.pay(c))}% of their pay. If it goes on, some will leave next month. A bankrupt state pays badly`, 'bad'); return; }
    const go = G.units.filter(u => u.c === c && u.merc && !u.sail && rnd() < ch); if (!go.length) return; const S = new Set(go), h = go[0].h; G.units = G.units.filter(u => !S.has(u)); rebuildIndex(); Causes._a = null; dirtyMap = true; e.merc -= go.length;
    const t = `${go.length} unpaid mercenary brigade${go.length > 1 ? 's' : ''} ${us ? `left us ${atPlace(h)}` : `of ${cname(c)} went home`}`; logMsg(t, us ? 'bad' : 'info', h); if (us) UI.notify(t, 'bad', h);
  },
};

/* ---------------------------------------------------------------- railways and pipelines (ECO-21). G.lines: [{ id, k: 'rail' | 'pipe', c: who built it, hs: hexes in order, s, e: ready, cost: $bn in all, f: gain of its towns }] */
let LINEF = null;   // hex -> factor of its output, or null when no line works
const Line = {
  list: () => G.lines || (G.lines = []), V: k => HOMEV.lines[k], town: h => M.terrain[h] === 5 || (M.flags[h] & 4) > 0 || (M.placeAt.has(h) && G.pop[h] >= 100000), name: L => `${HOMEV.lines[L.k].n} ${M.placeAt.has(L.hs[0]) ? M.placeAt.get(L.hs[0]).n : hexName(L.hs[0])} to ${M.placeAt.has(L.hs[L.hs.length - 1]) ? M.placeAt.get(L.hs[L.hs.length - 1]).n : hexName(L.hs[L.hs.length - 1])}`,
  weight(h) { return this.town(h) ? 1 : 0.4; },
  // energy comes from a field, a port, or over the border from a country that sells it
  source(c, h) { if (M.energy[h] > 0 || (M.flags[h] & 2)) return true; for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k], o = j >= 0 ? G.ctrl[j] : c; if (o !== c && G.ec[o] && G.ec[o].eBal > 0 && !atWar(c, o)) return true; } return false; },
  // the way along a drawn line: hexes that touch each other, through the towns beside it, without loops
  along(pts) {
    const at = (x, y) => { let b = -1, bd = 1e18; for (const h of M.playable) { const dx = M.X[h] - x, dy = M.Y[h] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = h; } } return bd > (M.HEX * 1.2) ** 2 ? -1 : b; }, raw = []; for (const [x, y] of pts) { const h = at(x, y); if (h >= 0 && h !== raw[raw.length - 1]) raw.push(h); }
    const big = h => (this.town(h) ? G.pop[h] : 0), stops = raw.map((h, i) => { let b = h; if (!this.town(h)) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && big(j) > big(b) && (i === 0 || i === raw.length - 1 || !raw.includes(j))) b = j; } return b; });
    const out = [], put = b => { const i = out.indexOf(b); if (i >= 0) out.length = i + 1; else out.push(b); }, near = (x, t) => { let b = -1, bd = (M.X[x] - M.X[t]) ** 2 + (M.Y[x] - M.Y[t]) ** 2; for (let k = 0; k < 6; k++) { const j = M.nb[x * 6 + k]; if (j < 0 || M.ctype[j] !== 2) continue; const d = (M.X[j] - M.X[t]) ** 2 + (M.Y[j] - M.Y[t]) ** 2; if (d < bd) { bd = d; b = j; } } return b; };
    for (const t of stops) { if (!out.length) { out.push(t); continue; } let x = out[out.length - 1]; while (x !== t) { const b = near(x, t); if (b >= 0) { put(b); x = b; continue; } const w = this.around(x, t); if (!w) { out.sea = true; return out; } w.forEach(put); x = t; } }
    return out;
  },
  // the shortest way over land, where water lies in between
  around(a, b) { const from = new Map([[a, -1]]), q = [a]; for (let i = 0; i < q.length && !from.has(b); i++) for (let k = 0; k < 6; k++) { const j = M.nb[q[i] * 6 + k]; if (j >= 0 && M.ctype[j] === 2 && !from.has(j)) { from.set(j, q[i]); q.push(j); } } if (!from.has(b)) return null; const w = []; for (let h = b; h !== a; h = from.get(h)) w.push(h); return w.reverse(); },
  // the line as it would be built today: { hs, towns, price, months, gain: $bn a year when it works in full, no: why not }
  plan(c, k, hs) {
    const V = this.V(k), L = HOMEV.lines, towns = hs.filter(h => this.town(h)), e = G.ec[c]; let price = 0; for (const h of hs) price += V.cost * L.land[M.terrain[h]] * STEP / 1.5; const months = Math.round(L.months[0] + L.months[1] * hs.length); let no = '';
    const bad = hs.find(h => G.owner[h] !== c || G.ctrl[h] !== c), old = hs.filter(h => this.list().some(x => x.k === k && x.c === c && x.hs.includes(h))).length;
    if (hs.sea) no = 'It cannot go through the sea'; else if (hs.length < 2) no = 'Too short: draw a line from one town to another'; else if (bad != null) no = M.ctype[bad] !== 2 ? 'It cannot go through the sea' : `It would go over land of ${cname(G.ctrl[bad] !== c ? G.ctrl[bad] : G.owner[bad])}`; else if (towns.length < 2) no = 'It has to join two towns'; else if (old > hs.length * 0.6) no = `There is a ${V.n.toLowerCase()} already`; else if (k === 'pipe' && !hs.some(h => this.source(c, h))) no = 'A pipeline has to start at an energy field, a port, or the border of a country that sells energy';
    let out = 0; if (!no) for (const h of hs) out += Econ.placeOut([h], c) * this.weight(h); const f = out > 0 ? Math.min(V.most, price * V.gain * (1 - old / hs.length) / out) : 0, saves = V.energy * this.people(c, hs) * (M.countries[c].w.meta || { eDemand: 1 }).eDemand * Econ.ENERGY * G.world.ePrice * (e.cal || 1);
    return { k, hs, towns, price, months, year: price / months * 12, f, gain: f * out + (k === 'pipe' ? saves : 0), saves: k === 'pipe' ? saves : 0, day: monthOn(months), no };
  },
  people(c, hs) { let a = 0, s = 0; for (const h of hs) a += G.pop[h]; for (const h of ownHexes(c)) s += G.pop[h]; return s ? Math.min(1, a / s) : 0; },
  start(c, k, hs) { const p = this.plan(c, k, hs); if (p.no) return null; const l = this.list(), L = { id: l.reduce((m, x) => Math.max(m, x.id), 0) + 1, k, c, hs: [...hs], s: G.day, e: p.day, cost: +p.price.toFixed(3), m: p.months, f: +p.f.toFixed(5) }; l.push(L); if (typeof R !== 'undefined') R.ovDirty = true; return L; },
  done: L => G.day >= L.e, building: L => G.day < L.e,
  // what the lines under construction cost a year
  cost(c) { let s = 0; for (const L of G.lines || []) if (L.c === c && this.building(L)) s += L.cost / L.m * 12; return s; },
  // the first place where it is cut: the enemy holds it, a battle or heavy damage. -1: it works
  cut(L) { for (const h of L.hs) if (G.ctrl[h] !== L.c || battles.has(h) || Dmg.at(h) >= HOMEV.lines.damage) return h; return -1; },
  ramp: L => within((G.day - L.e) / 30.4 / HOMEV.lines.ramp, 0, 1),
  // which lines work, and what they do for each hex. Asked once before every monthly round, and when something changed
  build() {
    LINEF = null; for (const e of G.ec || []) if (e && e.pipe) e.pipe = 0; for (const L of G.lines || []) { if (!this.done(L) || !G.ec[L.c] || this.cut(L) >= 0) continue; const r = this.ramp(L); if (!r) continue; if (!LINEF) LINEF = new Float32Array(M.N).fill(1); for (const h of L.hs) LINEF[h] *= 1 + L.f * r * this.weight(h); if (L.k === 'pipe') G.ec[L.c].pipe = Math.min(0.12, (G.ec[L.c].pipe || 0) + this.V('pipe').energy * this.people(L.c, L.hs) * r); }
  },
  monthly() {
    const P = G.player; for (const L of [...this.list()]) {
      if (!G.ec[L.c]) { G.lines = G.lines.filter(x => x !== L); continue; } if (this.building(L)) { if (this.cut(L) >= 0) { L.e = monthOn(1, L.e); L.m++; L.cost += L.cost / L.m; } continue; }   // work stands still, and costs more
      if (!L.said) { L.said = 1; if (L.c === P) { const t = `${this.name(L)} is ready`; Res.done(t, null, null, 't', { h: L.hs[0], go: ['economy', 'Railways'], l: [{ k: 't', n: 'Paid in all', from: '', to: money(L.cost), g: 0 }], note: 'The towns along it grow for two years.' }); } }
      const x = this.cut(L), was = L.x ?? -1; if ((x >= 0) !== (was >= 0) && L.c === P) { const t = x >= 0 ? `${this.name(L)} is cut ${atPlace(x)}: it brings nothing until the way is free` : `${this.name(L)} works again`; UI.notify(t, x >= 0 ? 'bad' : 'good', x >= 0 ? x : L.hs[0]); logMsg(t, x >= 0 ? 'bad' : 'good', x >= 0 ? x : L.hs[0]); } if (x >= 0) L.x = x; else delete L.x;
    }
    this.build();
  },
  stopPrice: L => L.cost * Math.max(0, L.e - G.day) / Math.max(1, L.e - L.s) * HOMEV.stop.programme,
  stop(L) { G.ec[L.c].debt += this.stopPrice(L); G.lines = G.lines.filter(x => x !== L); },
  // a computer country joins its capital and its biggest town without a line, when the money is there and the line pays
  ai(c) {
    const V = HOMEV.lines.ai, e = G.ec[c]; if (rnd() > V.chance || deficitNow(c) > V.deficit || enemiesOf(c).length || this.list().some(L => L.c === c && this.building(L))) return; const cap = homeCap(c), on = new Set(); for (const L of this.list()) if (L.c === c) for (const h of L.hs) on.add(h);
    if (G.ctrl[cap] !== c || G.owner[cap] !== c) return; const t = ownHexes(c).filter(h => this.town(h) && h !== cap && !on.has(h) && G.ctrl[h] === c && hexDist(h, cap) <= V.longest).sort((a, b) => G.pop[b] - G.pop[a])[0]; if (t == null) return; const w = findPath(c, cap, t, 4000, 'home'); if (!w || w.length < 2 || w.length > V.longest) return;
    const hs = [cap, ...w], k = ['pipe', 'rail'].map(q => this.plan(c, q, hs)).filter(p => !p.no && p.gain > p.price * V.gain).sort((a, b) => b.gain / b.price - a.gain / a.price)[0]; if (k && k.price < e.gdp * 0.02) { this.start(c, k.k, hs); if (c !== G.player) logMsg(`${cname(c)} builds a ${HOMEV.lines[k.k].n.toLowerCase()} from ${hexName(cap)} to ${hexName(t)}`, 'info', cap); }
  },
};

/* ---------------------------------------------------------------- how many people there are, and where they move (SOC-6, SOC-8). G.ppl: { f: people today for each one of the first day, by births, deaths and moves,
   mig: what moving inside Europe brings, for 1000 people a year, u: what each country was usually like to live in }. G.door: { country: 0 closed | 2 open } */
const People = {
  data() { return G.ppl || (G.ppl = { f: [], mig: [], u: [] }); }, f(c) { return (G.ppl && G.ppl.f[c]) || 1; },
  // from the United Nations: i = 0 births less deaths, 1 people who come less people who leave
  un(c, i, day = G.day) { const V = HOMEV.people, T = byParent(V.countries, c); if (!T) return 0; const y = within((dateOf(day).getUTCFullYear() + dateOf(day).getUTCMonth() / 12 - V.from) / V.step, 0, T[i].length - 1), k = Math.min(T[i].length - 2, Math.floor(y)); return T[i][k] + (T[i][k + 1] - T[i][k]) * (y - k); },
  door: c => (G.door || {})[c] ?? 1, setDoor(c, v) { const D = G.door || (G.door = {}); if (v === 1) delete D[c]; else D[c] = v; },
  births(c) { return this.un(c, 0) - (enemiesOf(c).length && Will.lost(c) > 0.01 ? HOMEV.move.births : 0); },
  world(c, d = this.door(c)) { const v = this.un(c, 1); return v > 0 ? v * HOMEV.move.world[d] : v; },
  // for 1000 people a year: all of it, and what it was on the first day. The growth of the first day fits that one
  rate(c) { const e = G.ppl && G.ppl.mig[c]; return this.births(c) + this.world(c) + (e || 0); }, first(c) { return this.un(c, 0, 0) + this.un(c, 1, 0); },
  // points of growth that more or fewer people bring, against the first day
  growth(c) { return HOMEV ? (this.rate(c) - this.first(c)) / 10 : 0; },
  /* ---- why do people go to a country, or leave it? */
  why(c) {
    const V = HOMEV.move, L = [], e = G.ec[c], so = G.so[c], add = (n, v) => L.push([n, v]); add('Income', Math.log(Math.max(0.05, 1e6 * e.gdp / Math.max(1, M.countries[c].pop * this.f(c)))) * V.income); add('Jobs', -(e.unemp || 6) * V.jobs); add('Unrest', -(this.calm ? this.calm[c] : Soc.unrestNow(c)) * V.unrest); add('Stability', so.stab * V.stab);
    add('War at home', enemiesOf(c).length && Will.lost(c) > 0.01 ? -V.war : 0); add('Poverty', -(e.poor || 0) * V.poor); add('Taxes on workers', -Tax.more(c, e)[0] * V.tax); return L;
  },
  pull(c) { let s = 0; for (const x of this.why(c)) s += x[1]; return s; },
  // how much better or worse it has become there, against what people are used to
  now(c) { const u = this.data().u; if (u[c] == null) u[c] = +this.pull(c).toFixed(2); return this.pull(c) - u[c]; },
  // in what part somebody from a would choose b
  ties(a, b) { const V = HOMEV.move, d = hexDist(homeCap(a), homeCap(b)) * STEP, B = G.dip.blocs.some(x => x.kind === 'union' && x.members.includes(a) && x.members.includes(b)); return Math.sqrt(G.ec[b].gdp) * Math.exp(-d / V.far) * (Pol.neighbours(a).includes(b) ? V.near : 1) * (1 + V.kin * closeness(natCul(a), natCul(b))) * (B ? V.union : 1); },
  // people who move in a month: [[from, to, people]]. doors: other doors, for a forecast
  moves(doors = {}) {
    const V = HOMEV.move, l = [], n = NC(), D = []; this.calm = []; for (let c = 0; c < n; c++) if (isState(c) && G.so[c]) { this.calm[c] = Soc.unrestNow(c); D.push([c, this.now(c)]); } this.calm = null;
    const K = this._t && this._t.g === G && this._t.d === G.day ? this._t.m : (this._t = { g: G, d: G.day, m: new Map() }).m;
    for (const [a, da] of D) { let sum = 0; const w = []; for (const [b, db] of D) { if (a === b || atWar(a, b)) continue; let t = K.get(a * 256 + b); if (t === undefined) K.set(a * 256 + b, t = this.ties(a, b)); sum += t; if (db > da) w.push([b, db - da, t]); } if (!sum) continue; const p = M.countries[a].pop * this.f(a); let all = 0; const x = w.map(([b, d, t]) => { const v = p * V.rate * d * t / sum * V.door[doors[b] ?? this.door(b)]; all += v; return [a, b, v]; }), k = Math.min(1, p * V.most / Math.max(1, all)); for (const y of x) if (y[2] * k >= 1) { y[2] *= k; l.push(y); } }
    return l;
  },
  monthly() {
    const D = this.data(), n = NC(), l = this.moves(), inn = new Float64Array(n), out = new Float64Array(n), tot = new Float64Array(256), on = new Float64Array(n), top = []; for (const [a, b, v] of l) { out[a] += v; inn[b] += v; if (!top[b] || top[b][1] < v) top[b] = [a, v]; }
    const T = Array.from({ length: n }, () => []), rail = new Map(); for (const L of G.lines || []) if (Line.done(L) && L.x == null) for (const h of L.hs) rail.set(h, Math.max(rail.get(h) || 0, Line.V(L.k).people));
    for (const h of M.playable) { const o = G.owner[h]; tot[o] += G.pop[h]; if (o < n && M.terrain[h] === 5) T[o].push(h); }
    for (const [h, v] of rail) if (G.owner[h] < n) on[G.owner[h]] += G.pop[h] * v;
    // everybody: births, deaths, leaving. Towns: people who come. A railway draws people from the rest of the country
    const g = new Float64Array(256).fill(1), come = new Float64Array(n); for (let c = 0; c < n; c++) { if (!G.ec[c] || !(tot[c] > 0)) continue; const w = this.world(c), p = M.countries[c].pop * this.f(c), k = tot[c] / p; come[c] = (inn[c] + Math.max(0, w) * p / 12000) * k; g[c] = 1 + this.births(c) / 12000 + Math.min(0, w) / 12000 - out[c] / p - on[c] / tot[c]; const mig = 12000 * (inn[c] - out[c]) / p; D.f[c] = +(this.f(c) * (1 + (this.births(c) + w + mig) / 12000)).toFixed(6); D.mig[c] = +((D.mig[c] || 0) * 0.7 + mig * 0.3).toFixed(3); if (D.u[c] != null) D.u[c] = +(D.u[c] + this.now(c) * HOMEV.move.fade).toFixed(3); }
    for (const h of M.playable) G.pop[h] *= g[G.owner[h]]; for (const [h, v] of rail) G.pop[h] *= 1 + v;
    for (let c = 0; c < n; c++) {
      if (!come[c]) continue; const t = T[c].length ? T[c] : G.owner[homeCap(c)] === c ? [homeCap(c)] : ownHexes(c); let s = 0; for (const h of t) s += G.pop[h]; if (!s) { continue; } for (const h of t) G.pop[h] += come[c] * G.pop[h] / s;
      // who comes brings the own culture along: one town of the month gets the biggest group
      const x = top[c]; if (!x || natCul(x[0]) === natCul(c)) continue; let r = rnd() * s, h = t[t.length - 1]; for (const q of t) { r -= G.pop[q]; if (r <= 0) { h = q; break; } } const pts = 100 * x[1] / Math.max(1, G.pop[h]), k = Math.floor(pts) + (rnd() < pts % 1 ? 1 : 0); if (k > 0) Local.shift(h, natCul(x[0]), Math.min(6, k));
    }
  },
  // the mood of the groups: many newcomers, or many who leave, and the rules at the border
  mood(c, tg) {
    const V = HOMEV.move, m = (G.ppl && G.ppl.mig[c]) || 0, g = V.groups[m > 0 ? 'in' : 'out']; for (const k in g) tg[k] += within(Math.abs(m) * g[k], -V.groups.most, V.groups.most); const d = this.door(c); if (d !== 1) for (const k in V.doors[d].g) tg[k] += V.doors[d].g[k];
  },
  // a year of people for c with these rules at the border: { births, world, inn, out: [[country, people]], sum }
  year(c, d = this.door(c)) { const l = this.moves({ [c]: d }), p = M.countries[c].pop * this.f(c), inn = l.filter(x => x[1] === c).map(x => [x[0], x[2] * 12]), out = l.filter(x => x[0] === c).map(x => [x[1], x[2] * 12]), s = q => q.reduce((a, x) => a + x[1], 0), births = this.births(c) * p / 1000, world = this.world(c, d) * p / 1000, big = q => q.sort((x, y) => y[1] - x[1]); return { births, world, inn: big(inn), out: big(out), sum: births + world + s(inn) - s(out), pop: p }; },
  // people in some years when it goes on like the forecast of the United Nations, and what moves inside Europe today fades
  later(c, years) { let p = this.f(c) * M.countries[c].pop, m = (G.ppl && G.ppl.mig[c]) || 0; for (let y = 0; y < years; y++) { const d = G.day + y * 365; p *= 1 + (this.un(c, 0, d) + this.un(c, 1, d) + m) / 1000; m *= 0.88; } return p; },
  // computer countries: nationalists close the border, liberals open it when work is there
  ai(c) { if (rnd() > 0.06) return; const f = Pol.fam(c), m = (G.ppl && G.ppl.mig[c]) || 0, u = G.ec[c].unemp || 6, s = { nat: -9, cr: -3, lib: 5, cl: 2, left: 2, green: 5, reg: -2 }[f] - Math.max(0, m) * 1.2 - (u - 6) + (this.rate(c) < -3 ? 3 : 0) + (G.so[c].grp[5] < -20 ? -3 : 0); this.setDoor(c, s < -7 ? 0 : s > 4 ? 2 : 1); },
};

/* ---------------------------------------------------------------- places we follow (MAP-16). G.follow: [{ h, l: [[day, people, unrest, output a year], ...] }] */
const Follow = {
  list() { if (!G.follow) { G.follow = []; this.add(homeCap(G.player)); } return G.follow; }, of: h => (G.follow || []).find(x => x.h === h), look: h => [G.day, Math.round(G.pop[h]), G.unrest ? G.unrest[h] : 0, +Econ.placeOut([h]).toPrecision(4)],
  no(h) { return this.list().length >= HOMEV.follow.most ? `We follow ${HOMEV.follow.most} places already` : ''; },
  add(h) { if (this.of(h) || this.no(h)) return false; this.list().push({ h, l: [this.look(h)] }); return true; }, drop(h) { G.follow = this.list().filter(x => x.h !== h); },
  // four times a year. A long story keeps every second entry of its older half
  monthly() { this.list(); const m = dateOf(G.day).getUTCMonth(); if (m % HOMEV.follow.every) return; for (const x of this.list()) { x.l.push(this.look(x.h)); if (x.l.length > HOMEV.follow.keep) { const k = x.l.length >> 1; x.l = x.l.filter((_, i) => i >= k || i % 2 === 0); } } },
};

/* ---------------------------------------------------------------- our biggest problems (ECO-16): [{ k, t: what is wrong, d: why and what helps, v: how bad, go: where to repair it }], the worst first */
const Worry = {
  list(c = G.player) {
    const e = G.ec[c], L = Res.budget(c), l = [], add = (v, t, d, go) => { if (v >= 1) l.push({ v, t, d, go }); }, Y = e.gdp, def = -100 * L.balance / Y, ir = L.interest / Math.max(1e-6, L.revenue), so = G.so[c];
    if (e.bankrupt > 0) add(30 * bustW(e), bustW(e) > 0.8 ? 'We are bankrupt' : 'Lenders still remember our bankruptcy', `Rating ${e.rating}. They forget it in about ${monthsTxt(Rating.left(c, e))}${e.last && e.last.balance < 0 ? ', in half the time if we spend no more than we have' : ''}`, ['economy', 'Budget']);
    const big = [['the army', L.milSpend + L.wages], ['welfare', Y * e.wel / 100], ['schools', Y * e.edu / 100], ['interest', L.interest], ['programmes, plans and lines', L.progCost + L.planCost]].sort((a, b) => b[1] - a[1])[0]; add((def - 2) * 2, `We spend ${money(-L.balance)} a year more than we have`, `That is ${def.toFixed(1)}% of our output. Most goes to ${big[0]}: ${money(big[1])}`, ['economy', 'Budget']);
    add((ir - 0.1) * 80, `Interest takes ${Math.round(ir * 100)}% of our money`, `${Econ.debtText(c)}, rating ${e.rating}. Lenders ask ${L.rate.toFixed(1)}% a year. ${Rating.waits(c) ? 'Our lenders wait: we were attacked' : 'At 38% we are bankrupt'}`, ['economy', 'Budget']);
    add((e.infl - 5) * 0.7, `Prices rise by ${e.infl.toFixed(1)}% a year`, e.print ? 'We print money: stop it' : e.eBal < 0 && G.world.ePrice > 1.1 && Econ.inflStep(c, e) > 0 ? 'Dear energy from abroad drives them' : 'More consumer goods bring them down', ['economy', e.print ? 'Budget' : 'Industry']);
    add(((e.unemp || 6) - 8) * 1.8, `${(e.unemp || 6).toFixed(1)}% have no work`, `${(e.sanctioned || 0) > 0.05 ? 'Sanctions, ' : ''}${felt(c, e) < 0 ? 'a shrinking economy' : 'slow growth'}${Tax.jobs(c, e) > 0.3 ? ' and high taxes on companies' : ''}. Programmes and investment give jobs`, ['economy', 'Industry']);
    add(-(e.trend ?? 0) * 3 + 1, `Our economy ${(e.trend ?? 0) < 0 ? 'shrinks' : 'hardly grows'}`, this.slow(c, e), ['economy', 'Industry']);
    const q = Trade.now(); if (q && c < q.n) { const pain = q.pain[c] * (e.cal || 1), g = GK.map(k => [k, 1 - q.cov[k][c]]).sort((a, b) => b[1] - a[1])[0]; add(pain / Y * 800, 'We lost sellers or customers', `It costs ${money(pain)} a year until we are used to others`, ['economy', 'Trade']); if (g && g[1] > 0.02) add(g[1] * 25, `${GOODS[g[0]].n}: ${Math.round(g[1] * 100)}% of what we need is missing`, 'Our factories stand still for it. A contract or an open way helps', ['economy', 'Trade']); const dep = Trade.partners(c).map(x => [x[0], Trade.energy(c, x[0])]).sort((a, b) => b[1] - a[1])[0]; if (dep && dep[1] > 0.3 && Pol.rel(c, dep[0]) < 0) add(dep[1] * 10, `${cname(dep[0])} sells us ${Math.round(dep[1] * 100)}% of our energy`, 'It dislikes us and could close the tap', ['economy', 'Trade']); }
    const aim = Econ.equipTarget(L); if (aim < 0.92) add(4 + 12 * (0.95 - aim), 'Our army lacks money for its gear', `Wages take ${money(L.wages)} a year, gear gets ${money(L.milSpend)}. ${L.wages < L.wageNeed * 0.99 ? `They would need ${money(L.wageNeed)}. ` : ''}Equipment falls to about ${Math.round(aim * 100)}%`, ['economy', 'Budget']);
    add((e.poor || 0) * 2.5, 'Poverty grows', `Welfare is ${(e.wel0 - e.wel).toFixed(1)} points lower than people are used to`, ['economy', 'Budget']); add(-(so.grp[1] + 25) * 0.25, 'Companies are angry', 'Taxes on companies and the rich, inflation or sanctions', ['economy', 'Budget']); add(-(so.grp[2] + 25) * 0.25, 'Workers are angry', 'Taxes on workers, prices, welfare or jobs', ['economy', 'Budget']); add(-(so.grp[3] + 25) * 0.25, 'Farmers are angry', 'Taxes on farmers, or a plan against them', ['economy', 'Budget']);
    if (c === G.player && !Learn.run(e).length && !G.autoResearch && Learn.best(c).length) add(6, 'Nobody uses our scientists', 'No research is under way', ['economy', 'Research']); const p = People.rate(c); add((-p - 4) * 1.2, `We lose ${menTxt(Math.round(-p / 1000 * M.countries[c].pop * People.f(c)))} people a year`, `${(G.ppl && G.ppl.mig[c] || 0) < -1 ? 'Many move abroad' : 'Fewer are born than die'}. Fewer people mean less output and fewer soldiers`, ['society', 'Our people']); for (const x of G.lines || []) if (x.c === c && x.x != null) add(5, `${Line.name(x)} is cut`, `Free the way ${atPlace(x.x)}`, ['economy', 'Railways']);
    return l.sort((a, b) => b.v - a.v);
  },
  slow(c, e) { const l = [['taxes', Tax.growth(c, e)], ['inflation', -Math.max(0, e.infl - 10) * 0.08], ['the war', enemiesOf(c).length ? -1.5 : 0], ['sanctions on us', -(e.sanctioned || 0) * 3], ['fewer people', People.growth(c)], ['a worse credit rating', Rating.growth(e)], ['cuts in welfare', Welfare.growth(e)], ['little money for roads', (e.infra - 2.5) * 0.2]].filter(x => x[1] < -0.05).sort((a, b) => a[1] - b[1]).slice(0, 2).map(x => x[0]); return l.length ? `The main reasons: ${listTxt(l)}` : 'Infrastructure, education and the plan Industrialisation help'; },
};

const Home = {
  reset() { LINEF = null; },
  monthly() { for (let c = 0; c < NC(); c++) { const e = G.ec[c]; if (!e || !G.so[c] || !e.last) continue; Mercs.monthly(c); if (c === G.player || !isState(c)) continue; Tax.ai(c); People.ai(c); Line.ai(c); } Stop.ai(); },
};
onDay(8, () => { if (G.so && G.dip) People.monthly(); });
onDay(10, () => { if (G.so && G.dip && G.pol) Home.monthly(); });
onDay(2, () => { if (G.so && G.ec) Follow.monthly(); });
saveStep('home', () => { const e = G.ec[G.player]; if (e && e.plans.length > PlanCost.most()) e.plans = [...e.plans].sort((a, b) => a.start - b.start).slice(0, PlanCost.most()); });
