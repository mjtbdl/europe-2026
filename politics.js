/* Europe 2026 — diplomacy, claims ladder, espionage, elections, world tension, AI diplomacy */
'use strict';

let LADDER, SPY_ACTS, SPYV, TIES;   // the steps of a claim; what spies can do; what stands between two countries and holds their relations up or down as long as it lasts, each once per pair
let DEEDV;   // what the deeds of the country page cost and bring: the deed and the card before it read the same numbers
fromData(({ rules: R }) => { DEEDV = R.diplomacy.deeds; LADDER = R.diplomacy.claimSteps; TIES = R.diplomacy.ties; SPY_ACTS = R.spies.acts; SPYV = R.spies; });

const tieLists = (d, f) => { for (const x of d.trade) f(x[0], x[1], 'trade'); for (const x of d.allies) f(x[0], x[1], 'pact'); for (const B of d.blocs) if (B.kind === 'defence') for (const a of B.members) for (const b of B.members) if (a < b) f(a, b, 'pact'); for (const x of d.aid) f(x.f, x.t, 'aid'); for (const x of d.guar) f(x[0], x[1], 'guar'); for (const x of d.sanc) f(x[0], x[1], 'sanc'); };
function ties(a, b) { const s = new Set(); tieLists(G.dip, (x, y, k) => { if ((x === a && y === b) || (x === b && y === a)) s.add(k); }); return Object.keys(TIES).filter(k => s.has(k)); }
// the same for all pairs at once: a * 128 + b with a < b -> points
function allTies() { const s = new Set(), m = new Map(); tieLists(G.dip, (a, b, k) => { const i = a < b ? a * 128 + b : b * 128 + a, q = i + k; if (a === b || s.has(q)) return; s.add(q); m.set(i, (m.get(i) || 0) + TIES[k][1]); }); for (const k in G.dip.side || {}) { const x = G.dip.side[k], a = +k >> 8, b = +k & 255, w = x.v > 0 ? Side.warm(x) : 0; if (w) { const i = a < b ? a * 128 + b : b * 128 + a; m.set(i, (m.get(i) || 0) + w); } } return m; }
// the history of two countries is what is left without their ties: once, when a game starts or an older save is loaded
function tiesOffBase() { for (const [i, v] of allTies()) { const a = i >> 7, b = i & 127; G.dip.base[i] -= v; G.dip.base[b * 128 + a] -= v; } }

const monthOn = n => { const t = dateOf(G.day); return Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1) - Date.UTC(START.y, START.m, START.d)) / 864e5); };   // the day of the next 1st, or of the one n months away
function tense(v) { G.dip.tension = Math.max(0, Math.min(100, G.dip.tension + v)); }

const Pol = {
  init() {
    const n = 128;
    G.dip = { rel: new Int16Array(n * n), base: new Int16Array(n * n), allies: [], nap: [], guar: [], sanc: [], aid: [], trade: [], blocs: [], tension: 45,
      claims: [], cb: [], spy: [], improve: [], mystery: null, decl: {}, recog: [], close: [], emb: [], tar: {}, once: {}, intel: {}, why: {} };
    firstRelations((a, b, v) => this.setBase(a, b, v));
    G.pol = []; G.so = G.so || [];
    for (let c = 0; c < NC(); c++) this.initCountry(c);
    // the mystery culprit is random in every save, but never the player
    G.dip.mystery = { culprit: this.drawCulprit(G.seed0 ?? G.seed), prog: {}, revealed: false, framed: [] };
    // aid, sanctions and partnerships that survive the collapse (approximate; no USA or EU in this scenario)
    const S = DATA.start, all = l => l.map(cidx).filter(x => x >= 0);
    for (const A of S.aid) { const t = cidx(A.to); if (t >= 0) for (const c of all(A.from)) { G.dip.aid.push({ f: c, t, amt: Econ.aid(c, t) }); if (this.rel(c, t) < A.relation) this.setBase(c, t, A.relation); } }
    for (const A of S.sanctions) { const t = cidx(A.on); if (t >= 0) for (const c of all(A.from)) G.dip.sanc.push([c, t]); }
    for (const p of S.alliances) { const l = all(p); if (l.length === 2) G.dip.allies.push(l); }
    S.blocs.forEach((b, i) => G.dip.blocs.push({ id: i + 1, name: b.name, kind: b.kind, members: all(b.members) }));
    this.markPartners(); tiesOffBase();
    this.recompute();
  },
  drawCulprit(n) { const pool = DATA.start.sabotage2025.suspects.map(cidx).filter(x => x >= 0 && x !== G.player); return pool[Math.floor(seedShare(n) * pool.length)]; },
  // the player may lead the guilty country in an older save, or take it over: then it was somebody else
  notUs() { const m = G.dip.mystery; if (m && !m.revealed && m.culprit === G.player) m.culprit = this.drawCulprit((G.seed0 ?? G.seed) + G.day + 1); },
  initCountry(c) {
    const w = M.countries[c].w, p = w.pol || { leader: ['Leader', '', 0], next: 'none', parties: [{ n: 'Government', f: 'cr', s: 100, g: 1 }] };
    const parties = p.parties.map(x => ({ ...x }));
    const lead = Math.min(parties.length - 1, Math.max(0, p.leader[2] | 0));
    const tot = parties.reduce((a, x) => a + x.s, 0) || 1; parties.forEach(x => x.s = x.s * 100 / tot);
    let next = -1, susp = false;
    if (p.next === 'war') susp = true;
    else if (p.next && p.next !== 'none') { const [y, m] = p.next.split('-').map(Number); next = Math.round((Date.UTC(y, m - 1, 15) - Date.UTC(START.y, START.m, START.d)) / 864e5); if (next < 30) next = 30 + c * 3; }
    const real = w.leaders;
    parties.forEach((x, i) => { if (x.n !== 'Others') x.ln = real[x.n] ?? (i === lead ? p.leader[1] : ''); });   // '': nobody known, no name on the screen
    G.pol[c] = { gov: w.gov || 'dem', parties, lead, leader: { t: p.leader[0], n: p.leader[1] }, next, susp, term: w.term, legit: 60, note: p.note || '', campaign: null };
    // a caretaker government: on this day it hands over without a vote (Parties.handover)
    if (p.hand) { const [y, m, d] = p.hand.on.split('-').map(Number); G.pol[c].hand = { d: Math.round((Date.UTC(y, m - 1, d) - Date.UTC(START.y, START.m, START.d)) / 864e5), from: parties[lead].n, lead: p.hand.lead, gov: p.hand.gov, t: p.hand.title || '' }; }
    if (!G.dip.spy[c]) G.dip.spy[c] = { net: {}, ci: 0.3 };
  },
  fam(c) { const p = G.pol && G.pol[c]; if (!p) return 'cr'; return (p.parties[p.lead] || p.parties[0] || { f: 'cr' }).f; },
  govParties(c) { return G.pol[c].parties.filter(x => x.g); },
  govSupport(c) { return this.govParties(c).reduce((a, x) => a + x.s, 0); },
  idx(a, b) { return a * 128 + b; },
  rel(a, b) { if (a === b) return 100; return G.dip.rel[a * 128 + b]; },
  setBase(a, b, v) { G.dip.base[a * 128 + b] = v; G.dip.base[b * 128 + a] = v; G.dip.rel[a * 128 + b] = v; G.dip.rel[b * 128 + a] = v; },
  // why: the name of the action, for the list "Why?" on the player's page of the other country
  addRel(a, b, v, base = 0, why = '') {
    if (a === b || a < 0 || b < 0) return; if (why && v && (a === G.player || b === G.player)) this.because(a === G.player ? b : a, v, why);
    const i = a * 128 + b, j = b * 128 + a;
    const nv = Math.max(-100, Math.min(100, G.dip.rel[i] + v)); G.dip.rel[i] = nv; G.dip.rel[j] = nv;
    if (base) { const nb = Math.max(-100, Math.min(100, G.dip.base[i] + base)); G.dip.base[i] = nb; G.dip.base[j] = nb; }
  },
  // the last three named actions between us and k: [day, name, points]
  because(k, v, why) { const W = G.dip.why || (G.dip.why = {}), L = W[k] || (W[k] = []), i = L.findIndex(x => x[1] === why && G.day - x[0] < 60), x = i >= 0 ? L.splice(i, 1)[0] : [0, why, 0]; x[0] = G.day; x[2] += v; L.unshift(x); if (L.length > 3) L.length = 3; },
  allAddRel(c, v, filt, why) { for (let k = 0; k < NC(); k++) if (k !== c && (!filt || filt(k))) this.addRel(c, k, v, 0, why); },
  allied(a, b) {
    if (G.dip.allies.some(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a))) return true;
    return G.dip.blocs.some(B => (B.kind === 'defence' || B.lv >= 5) && B.members.includes(a) && B.members.includes(b));
  },
  defenders(t) {   // who comes to t's help when attacked
    const out = new Set();
    for (const [a, b] of G.dip.allies) { if (a === t) out.add(b); if (b === t) out.add(a); }
    for (const B of G.dip.blocs) if ((B.kind === 'defence' || B.lv >= 5) && B.members.includes(t)) for (const m of B.members) if (m !== t) out.add(m);   // the last step of a union is a common defence
    for (const [g, x] of G.dip.guar) if (x === t) out.add(g);
    return [...out];
  },
  nap(a, b) { return G.dip.nap.find(x => ((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)) && x[2] > G.day); },
  neighbours(c) {
    if (!this._nb || this._nb.day !== G.day || this._nb.g !== G) this._nb = { day: G.day, g: G, m: {} };
    if (this._nb.m[c]) return this._nb.m[c];
    const s = new Set(), n = M.countries.length;
    for (const i of borderHexes(landLists('ctrl'), c)) for (let k = 0; k < 6; k++) { const j = M.nb[i * 6 + k]; if (j >= 0 && G.ctrl[j] !== c && G.ctrl[j] < n) s.add(G.ctrl[j]); }
    return (this._nb.m[c] = [...s]);
  },
  /* ------------------------------------------------ sanctions */
  // how hard sanctions hit c, 0 to 0.8: the share of Europe's output that takes part, times 1.5, and times 4 for a land neighbour.
  // Output −10% times this at once, growth −3 points, trade in money −20%, and no goods between the two (trade.js). more: as if this country took part too
  sanctionWeight(c, more = -1) {
    let w = 0, nb = null; const tot = this.europeGDP || 1, add = a => { if (G.ec[a]) w += G.ec[a].gdp / tot * ((nb = nb || this.neighbours(c)).includes(a) ? 4 : 1.5); };
    for (const [a, b] of G.dip.sanc) if (b === c) add(a);
    if (more >= 0 && !this.sanctions(more, c)) add(more);
    return Math.min(0.8, w);
  },
  sanctions: (a, b) => G.dip.sanc.some(s => s[0] === a && s[1] === b),
  hasTrade: (a, b) => G.dip.trade.some(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)),
  // the output of b, in percent, that is lost at once when the weight of the sanctions on it goes from w0 to w1: directly, and through foreign trade
  sanctionLoss(b, w0, w1) {
    const e = G.ec[b], S = Econ.SANC, t = e.trade || 0, raw = Math.abs(t) / (1 - Math.sign(t) * S.trade * w0), h0 = 1 - S.out * w0, h1 = 1 - S.out * w1;
    return 100 * (1 - h1 / h0 + raw * S.trade * (w1 - w0) * Econ.ABROAD * h1 * (e.cal || 1) / e.gdp);
  },
  // what sanctions of a do to b, in words, before or right after they start
  sanctionText(a, b, w0 = this.sanctionWeight(b), w1 = this.sanctionWeight(b, a), deal = this.hasTrade(a, b), z = this.goodsLoss(a, b)) {
    const n = v => (v >= 0.95 ? Math.round(v) : v.toFixed(1)), us = b === G.player ? 'Our' : 'Their', o = this.sanctionLoss(b, w0, w1) + z.b, back = a === G.player ? z.a : 0;
    return `${o < 0.05 ? `${us} output hardly changes` : `${us} output −${n(o)}%, growth −${((w1 - w0) * DEEDV.sanction.growth).toFixed(1)} points a year`}${deal ? `. ${a === G.player || b === G.player ? 'Our' : 'Their'} trade deal ends` : ''}${back >= 0.05 ? `. Without their goods our output −${n(back)}%` : ''}`;
  },
  // what the two lose when no goods go between them any more, in percent of their output. Only counted when the player is one of them
  goodsLoss(a, b) { if (!Trade.ready() || (a !== G.player && b !== G.player)) return { a: 0, b: 0 }; const q = Trade.now(), z = Trade.whatIf(d => { d.sanc = d.sanc.filter(s => !(s[0] === a && s[1] === b)); d.sanc.push([a, b, 0]); d.trade = d.trade.filter(x => !(x.includes(a) && x.includes(b))); }); return { a: Math.max(0, Trade.loss(a, z, q)), b: Math.max(0, Trade.loss(b, z, q)) }; },
  // every new sanction of a on b goes through here: the trade deal between the two ends, and investments stop. Returns what it does, in words
  // G.dip.sanc: [who, on whom, since, 1 when it is an answer]; without a day it is older than the game. why: for the Journal
  sanction(a, b, why = '', answer = 0) {
    const d = G.dip; if (a === b || a < 0 || b < 0 || this.sanctions(a, b)) return ''; const w0 = this.sanctionWeight(b), deal = this.hasTrade(a, b), z = this.goodsLoss(a, b);
    d.sanc.push(answer ? [a, b, G.day, 1] : [a, b, G.day]); d.trade = d.trade.filter(x => !((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)));
    if (G.ops) G.ops = G.ops.filter(o => { const x = o.k === 'finvest' && ((o.c === a && o.t === b) || (o.c === b && o.t === a)); if (x && o.c === G.player) logMsg(`The sanctions stop our investment in ${cname(o.t)}`, 'bad'); return !x; });
    const w1 = this.sanctionWeight(b); if (a !== G.player && !answer) (d.hit = d.hit || []).push([a, w1 - w0, deal ? 1 : 0, b, why]);
    return `Sanctions on ${cname(b)} are in force. ${this.sanctionText(a, b, w0, w1, deal, z)}`;
  },
  // the player's sanctions come into force: relations, what they cost the other side, and a report. Returns the text
  sanctionNow(a, b) {
    const us = a === G.player, r0 = this.rel(a, b), w0 = this.sanctionWeight(b), n0 = us ? Econ.nextGdp(b) : 0, deal = this.hasTrade(a, b), t = this.sanction(a, b) || `Sanctions on ${cname(b)} are in force`, w1 = this.sanctionWeight(b), e = G.ec[b]; this.addRel(a, b, DEEDV.sanction.force, 0, 'Sanctions');
    if (us) Res.done(`Sanctions on ${cname(b)} in force`, null, null, 'rel:' + b, { h: M.countries[b].cap, c: b, l: [{ k: 'rel:' + b, from: r0, to: this.rel(a, b) }, ...(deal ? [{ k: 't', n: 'Our trade deal', from: 'yes', to: 'ended', g: -1 }] : [])],
      w: [{ t: `by ${dateStr(monthOn(1))}, about`, l: [{ k: 'gdp', n: 'Their output', from: e.gdp, to: e.gdp + Econ.nextGdp(b) - n0, g: 1 }, { k: 'growth', n: 'Their growth', from: e.trend ?? 0, to: (e.trend ?? 0) - (w1 - w0) * DEEDV.sanction.growth, g: 1 }] }] });
    return t;
  },
  // sanctions of a on b end. Returns what it means for b, in words
  unsanction(a, b) {
    const d = G.dip, w0 = this.sanctionWeight(b); if (!this.sanctions(a, b)) return ''; const n0 = a === G.player ? Econ.nextGdp(b) : 0; d.sanc = d.sanc.filter(s => !(s[0] === a && s[1] === b)); this.addRel(a, b, DEEDV.sanction.lift, 0, 'Sanctions lifted');
    if (a === G.player) Res.done(`Sanctions on ${cname(b)} lifted`, null, null, 'rel:' + b, { l: [], w: [{ t: `by ${dateStr(monthOn(1))}, about`, l: [{ k: 'gdp', n: 'Their output', from: G.ec[b].gdp, to: G.ec[b].gdp + Econ.nextGdp(b) - n0, g: 0 }] }] });
    const v = this.sanctionLoss(b, this.sanctionWeight(b), w0), us = b === G.player ? 'Our' : 'Their'; return v < 0.05 ? `${us} output hardly changes` : `${us} output +${v >= 0.95 ? Math.round(v) : v.toFixed(1)}%`;
  },
  // our reasons for war: a word two months before one runs out, and a report when it is gone
  reasons() {
    const P = G.player; for (const x of G.dip.cb) {
      if (x.c !== P || !G.ec[x.t] || G.dip.claims.some(k => k.c === P && k.t === x.t && k.step >= LADDER.length) || G.dip.cb.some(y => y !== x && y.c === P && y.t === x.t && y.until > x.until)) continue;
      if (x.until <= G.day) Res.done(`Reason for war on ${cname(x.t)} is over`, null, null, 't', { c: x.t, h: M.countries[x.t].cap, bad: true, l: [{ k: 't', n: 'Reason for war', from: 'yes', to: 'no', g: -1 }], note: 'A war now would be a war without a reason.' });
      else if (x.until - G.day <= 60 && !x.said) { x.said = 1; logMsg(`Our reason for war on ${cname(x.t)} ends on ${dateStr(x.until)}`, 'info', M.countries[x.t].cap); }
    }
  },
  // Computer countries keep their sanctions as long as their anger is larger than what the quarrel costs them, with the wish to trade again.
  // Anger: bad relations, a war of aggression that goes on or ended not long ago, claims, grudges, danger. An answer to sanctions ends with those sanctions
  EASE: { anger: 0.4, war: 45, calm: 300, claim: 12, grudge: 0.25, danger: 15, cost: 14, trade: 14 },
  sanctionCost(a, b) { const s = G.dip.sanc, w = this.sanctionWeight(a); if (!this.sanctions(b, a)) return 0; G.dip.sanc = s.filter(x => !(x[0] === b && x[1] === a)); const v = (w - this.sanctionWeight(a)) * 0.1; G.dip.sanc = s; return v; },   // what the sanctions of b cost a, as a share of output
  danger(a, b) { const f = World2.flash(a, b); return !!(f && f.heat >= 60) || !!Mass.find(b, a) || (this.neighbours(a).includes(b) && this.seenPower(a, b) > this.power(a)); },
  // what keeps the sanctions of a on b, and what speaks for lifting them, in points
  sanctionMood(a, b) {
    const E = this.EASE, s = G.dip.sanc.find(x => x[0] === a && x[1] === b), calm = (G.dip.calm || {})[b], days = calm == null ? 0 : G.day - Math.max(calm, s && s[2] != null ? s[2] : calm);
    const war = E.war * (calm == null ? 1 : Math.exp(-days / E.calm)), anger = Math.max(0, -this.rel(a, b)) * E.anger + war + (G.dip.claims.some(x => x.c === b && x.t === a) ? E.claim : 0) + World2.grudge(a, b) * E.grudge + (this.danger(a, b) ? E.danger : 0) - Math.max(0, this.rel(a, b)) * 0.5;
    return { anger, war, cost: E.trade + this.sanctionCost(a, b) * 100 * E.cost };
  },
  // why a would lift its sanctions on b today: 'answer', 'cost' (the quarrel is dear), 'calm' (the anger is gone) or ''
  easeWhy(a, b) {
    const s = G.dip.sanc.find(x => x[0] === a && x[1] === b); if (!s || atWar(a, b)) return ''; if (s[3] && !this.sanctions(b, a)) return 'answer';
    const m = this.sanctionMood(a, b); return m.anger >= m.cost ? '' : m.cost > this.EASE.trade * 2 ? 'cost' : 'calm';
  },
  ease() {
    const d = G.dip, P = G.player, hit = new Set(d.sanc.map(s => s[1])), calm = d.calm = d.calm || {};
    // since when each country under sanctions wages no war that it began
    for (const c in calm) if (!hit.has(+c)) delete calm[c]; for (const c of hit) if (Will.wars(c).some(w => ['attack', 'claim'].includes(Will.role(w, c).k))) delete calm[c]; else calm[c] ??= G.day;
    const by = new Map(); for (const [a, b] of [...d.sanc]) { if (a === P || !G.ec[a]) continue; const y = this.easeWhy(a, b); if (y) { const k = b + y; if (!by.has(k)) by.set(k, { b, y, l: [] }); by.get(k).l.push(a); } }
    for (const { b, y, l } of by.values()) {
      const w0 = this.sanctionWeight(b); for (const a of l) this.unsanction(a, b); const v = this.sanctionLoss(b, this.sanctionWeight(b), w0); l.sort((x, z) => G.ec[z].gdp - G.ec[x].gdp);
      const n = l.length, us = b === P, many = n > 1, why = y === 'calm' ? `${many ? 'Their' : 'Its'} anger is gone, and ${many ? 'they want' : 'it wants'} to trade again` : y === 'answer' ? `${many ? 'They' : 'It'} only answered ${us ? 'ours' : `those of ${cname(b)}`}, which are over` : `The quarrel costs ${many ? 'them' : 'it'} more than ${many ? 'their' : 'its'} anger is worth`;
      News.tell('sanctions', [b, ...l], `${cname(l[0])}${n > 1 ? ` and ${n - 1} other${n > 2 ? 's' : ''} lift` : ' lifts'} ${many ? 'their' : 'its'} sanctions on ${us ? 'us' : cname(b)}. ${why}.${v >= 0.05 ? ` ${us ? 'Our' : 'Its'} output +${v >= 0.95 ? Math.round(v) : v.toFixed(1)}%` : ''}`, M.countries[us ? l[0] : b].cap, { k: us ? 'good' : 'info' });
    }
  },
  // once a day: everybody who put sanctions on the same country today, in one line. On us: a message, and after the first one in seven days at most
  daily() {
    const d = G.dip, P = G.player; if (!d.hit || !d.hit.length) return; const wait = G.day - (d.hitDay ?? -99) < 7, now = d.hit.filter(x => G.ec[x[0]] && G.ec[x[3] ?? P]), late = wait ? now.filter(x => (x[3] ?? P) === P) : []; d.hit = late;
    for (const b of new Set(now.map(x => x[3] ?? P))) {
      const us = b === P; if (us && wait) continue; const l = now.filter(x => (x[3] ?? P) === b).sort((x, y) => G.ec[y[0]].gdp - G.ec[x[0]].gdp), n = l.length - 1, w = this.sanctionWeight(b), o = this.sanctionLoss(b, Math.max(0, w - l.reduce((s, x) => s + x[1], 0)), w), deals = l.filter(x => x[2]).map(x => cname(x[0])), why = (l.find(x => x[4]) || [])[4], O = us ? 'Our' : 'Its'; if (us) d.hitDay = G.day;
      News.tell('sanctions', [b, ...l.map(x => x[0])], `${cname(l[0][0])}${n ? ` and ${n} other${n > 1 ? 's' : ''} put` : ' puts'} sanctions on ${us ? 'us' : cname(b)}${why ? `. Reason: ${why}` : ''}. ${o < 0.05 ? `${O} output hardly changes` : `${O} output −${o >= 0.95 ? Math.round(o) : o.toFixed(1)}%`}${deals.length ? `. Trade deals end with ${deals.join(', ')}` : ''}`, M.countries[us ? l[0][0] : b].cap, { k: us ? 'bad' : 'info' });
    }
  },
  /* ------------------------------------------------ blocs: relations rise once for each pair of partners in five years */
  AGAIN: 1825,
  pairKey: (a, b) => (a < b ? a + ':' + b : b + ':' + a),
  markPartners() { const o = G.dip.once = G.dip.once || {}; for (const B of G.dip.blocs) for (const a of B.members) for (const b of B.members) if (a < b && o[a + ':' + b] == null) o[a + ':' + b] = G.day; },
  // are a and b partners for the first time in five years? Asking counts: from now on they are
  newPartner(a, b) { const o = G.dip.once = G.dip.once || {}, k = this.pairKey(a, b); if (o[k] != null && G.day - o[k] < this.AGAIN) return false; o[k] = G.day; return true; },
  partnerText(a, b) { const t = (G.dip.once || {})[this.pairKey(a, b)]; return t != null && G.day - t < this.AGAIN ? `No new relations: you were partners before ${dateOf(t + this.AGAIN).getUTCFullYear()}` : 'Relations +15'; },
  // a country leads at most one pact and one union: '' or the reason
  canFound(c, kind) { const B = G.dip.blocs.find(x => x.kind === kind && x.vs == null && (x.founder === c || x.members[0] === c)); return B ? `You already lead ${B.name}. A country leads one ${kind === 'union' ? 'union' : 'pact'}` : ''; },
  unionBonus(c) {
    let b = 0;
    for (const B of G.dip.blocs) if (B.kind === 'union' && B.members.includes(c)) { let g = 0; for (const m of B.members) g += G.ec[m] ? G.ec[m].gdp : 0; b = Math.max(b, Union.output(B, g)); }
    const dem = k => G.pol[k] && G.pol[k].gov === 'dem'; for (const [a, x] of G.dip.trade) if (a === c || x === c) b += (Trade.ready() ? Trade.dealPart(c, a === c ? x : a) : 0.004) * (dem(a) && dem(x) ? 1.3 : 1);   // what a deal is worth depends on what really goes over the border
    return Math.min(0.05, b);
  },
  recompute() {
    let t = 0; for (let c = 0; c < NC(); c++) t += G.ec[c] ? G.ec[c].gdp : 0; this.europeGDP = t;
    for (const e of G.ec) if (e) e.aidIn = e.armsIn = 0;
    for (const a of G.dip.aid) if (G.ec[a.t]) Econ.aidGot(G.ec[a.t], a);
  },
  power(c) { let p = 0; for (const u of G.units) if (u.c === c) p += unitPower(u); return p * (G.ec[c] ? G.ec[c].equip : 1); },
  // how strong by thinks t is. Everybody can count brigades: 8 for each. The real strength only for itself, for allies, and for 120 days
  // after its spies gathered intelligence there
  seenPower(by, t) { if (by === t || this.allied(by, t) || ((G.dip.intel || {})[by * 128 + t] || 0) > G.day) return this.power(t); let n = 0; for (const u of G.units) if (u.c === t) n++; return n * 8; },

  /* ------------------------------------------------ war declaration with reasons and allies */
  canDeclare(a, b) {
    if (atWar(a, b)) return 'Already at war';
    if (this.allied(a, b)) return 'You are allies';
    return null;
  },
  hasCB(a, b) {
    const cb = G.dip.cb.find(x => x.c === a && x.t === b && x.until > G.day); if (cb) return cb;
    // standing by an ally (or a friendly government) that is already at war with them is a reason the world accepts
    for (const w of G.wars) { if (w.civil || w.rebel) continue; const o = w.a === b ? w.b : w.b === b ? w.a : -1; if (o < 0 || o === a) continue; if (this.allied(a, o) || (G.client && (G.client[o] === a || G.client[a] === o))) return { c: a, t: b, region: -1, ally: o, until: G.day + 1 }; }
    if (Incident.reason(b, a)) return { c: a, t: b, region: -1, inc: 1, until: G.day + 30 };   // what they did to us this year
    return null;
  },
  // why a goes to war with b, in a few words, for the news
  warWhy(a, b, cb = this.hasCB(a, b)) {
    if (cb && cb.ally != null) return `it helps ${cname(cb.ally)}`; if (cb && cb.via != null && G.ec[cb.via]) return `${cname(b)} let the brigades of ${cname(cb.via)} attack from its land`;
    const B = G.dip.blocs.find(x => x.vs === b && x.members.includes(a)); if (B) return `the ${B.name} strikes first`;
    if ((G.dip.frozen || []).some(f => f.p === a && f.b === b)) return 'it wants the land of the breakaway state back'; if (cb && cb.inc) return `what ${cname(b)} did to it this year`;
    if (cb && (cb.region >= 0 || cb.scope === 'district')) return `its claim on ${claimName({ ...cb, t: b })}`; const f = World2.flash(a, b); if (f && f.heat >= 60) return `the dispute over ${f.place}`;
    const lost = enemiesOf(b).filter(k => k !== a); if (lost.length && Will.lost(b) >= 0.1) return `${cname(b)} is losing its war with ${cname(lost[0])}`;
    if (Ambition.targets(a).includes(b)) return 'its national ambition'; if (World2.grudge(a, b) >= 30) return 'an old grudge'; const r = this.rel(a, b); return `relations of ${r < 0 ? '−' + -r : r}`;
  },
  // everybody who joins a war against a on one day is one message, the strongest first. b: whom they help
  joined(l, a, why, b = -1) {
    const n = {}, P = G.player; for (const u of G.units) n[u.c] = (n[u.c] || 0) + 1; l = [...l].sort((x, y) => (n[y] || 0) - (n[x] || 0)); const N = l.map(cname), more = N.length - 3, who = N.length > 4 ? `${N.slice(0, 3).join(', ')} and ${more} others` : N.length > 1 ? `${N.slice(0, -1).join(', ')} and ${N[N.length - 1]}` : N[0];
    News.tell('join', [...l, a, ...(b === P ? [b] : [])], `${who} join${N.length > 1 ? '' : 's'} the war against ${a === P ? 'us' : cname(a)}. Reason: ${why}`, M.countries[l[0]].cap, { k: a === P ? 'bad' : b === P ? 'good' : 'info' }); if (N.length > 4) logMsg(`At war with ${a === P ? 'us' : cname(a)} now: ${N.join(', ')}`, 'info');
  },
  // what a common pact with these countries means for the wars that go on today, or ''. Pol.declare asks allies only on the day of an attack,
  // so nobody has to join a war that is older than the pact. c: them (one or several), us: we are at war ourselves
  // would every member of this bloc let c in today? The same rule gives the words before the tap and the answer
  blocAnswer(c, B) {
    const foe = B.members.filter(m => atWar(c, m)), need = B.kind === 'union' ? 30 + INFV.unions.join.need * ((B.lv || 1) - 1) : 45, low = B.members.filter(m => !foe.includes(m) && this.rel(c, m) < need).sort((a, b) => this.rel(c, a) - this.rel(c, b)), us = c === G.player ? 'we are' : `${cname(c)} is`;
    if (foe.length) return { ok: false, why: `${us} at war with ${listTxt(foe.map(cname), 2)}` };
    return low.length ? { ok: false, why: `${listTxt(low.map(m => `${cname(m)} (${signed(this.rel(c, m))})`), 3)} want${low.length > 1 ? '' : 's'} relations of ${need} or more` } : { ok: true, why: '' };
  },
  // what a war of a on b would cost a, as far as it can be known before: the forecast that computer countries use (Causes.forecast), and the will to fight of both
  warPrice(a, b) {
    const cb = this.hasCB(a, b), nap = this.nap(a, b), G0 = G.so[a].warSup, G1 = G.so[b].warSup, w = { a, b, start: G.day, attacker: a, cb: cb ? cb.region : -1, cbo: cb ? { scope: cb.scope || 'region', dist: cb.dist, region: cb.region } : null };
    let will; try { G.so[a].warSup += cb ? 10 : -10; G.so[b].warSup = Math.min(100, G1 + 30); will = [Will.role(w, a).v, Will.role(w, b).v]; } finally { G.so[a].warSup = G0; G.so[b].warSup = G1; }
    return { ...Causes.forecast(a, b), will, rel: (cb ? -8 : -25) - (nap ? 15 : 0), legit: cb ? 0 : -10, tension: cb ? 5 : 12 };
  },
  pactWar(c) {
    const P = G.player, L = [].concat(c).filter(k => k !== P), out = [];
    for (const k of L) { const e = enemiesOf(k).filter(x => x !== P && !['rebel', 'civil'].includes(M.countries[x].kind)); if (e.length) out.push(`${cname(k)} is at war with ${e.slice(0, 2).map(cname).join(' and ')}${e.length > 2 ? ` and ${e.length - 2} more` : ''}. The pact does not make us fight in this war. Only if somebody new attacks ${cname(k)} are we asked to join`); }
    const mine = enemiesOf(P).filter(x => !['rebel', 'civil'].includes(M.countries[x].kind)); if (mine.length) out.push(`${L.length === 1 ? `${cname(L[0])} does` : 'They do'} not have to join our war with ${cname(mine[0])}. The pact counts for the next attack on us`);
    return out.length ? out.slice(0, 2).join('. ') + '.' : '';
  },
  ours: t => t.replace(/^its /, 'our ').replace(/^it helps/, 'we help').replace(/^it wants/, 'we want'),   // a reason for war of ours: "our claim on Kardzhali"
  declare(a, b, opts = {}) {
    const n0 = G.dip.sanc.filter(s => s[1] === a).length;
    const cb = this.hasCB(a, b), why = this.warWhy(a, b, cb), us = a === G.player || b === G.player, causes = a === G.player ? [[cb ? `Our reason for war: ${this.ours(why)}` : 'Our government wanted it, without a reason that others accept', 0]] : Causes.reasons(Causes.wish(a, b)), help = Causes.helpers(b, a), angry = {};
    for (let k = 0; k < NC(); k++) if (k !== G.player) { const p = Causes.sanctionChance(k, a, b, cb); if (p) angry[k] = p; }   // before the war changes relations
    const nap = this.nap(a, b);
    declareWar(a, b, ''); if (us) Snd.play('war');
    News.tell('war', [a, b], a === G.player ? `We declare war on ${cname(b)}` : `${cname(a)} declares war on ${b === G.player ? 'us' : cname(b)}. Reason: ${why}`, M.countries[b].cap, { quiet: true, k: us ? 'bad' : 'info' });
    const w = findWar(a, b); if (w) { if (us) w.why = why; w.cb = cb ? cb.region : -1; w.cbo = cb ? { scope: cb.scope || 'region', dist: cb.dist, region: cb.region } : null; w.attacker = a; w.causes = causes.length ? causes : [[why, 0]]; }
    if (nap) { Trust.broke(a, 'pact', b); this.addRel(a, b, -50, -20); this.allAddRel(a, -15); G.dip.nap = G.dip.nap.filter(x => x !== nap); logMsg(`${cname(a)} broke its non-aggression pact with ${cname(b)}`, 'bad'); }
    if (cb) { this.allAddRel(a, -8, null, 'War'); G.dip.tension = Math.min(100, G.dip.tension + 5); }
    else { this.allAddRel(a, -25, k => k !== b, 'War without a reason'); this.addRel(a, b, -40, -20, 'War'); G.dip.tension = Math.min(100, G.dip.tension + 12); if (G.pol[a]) G.pol[a].legit = Math.max(0, G.pol[a].legit - 10); }
    for (const k of this.defenders(a)) if (!this.defenders(b).includes(k)) this.addRel(a, k, -10);
    if (G.so) { G.so[b].warSup = Math.min(100, G.so[b].warSup + 30); G.so[a].warSup += cb ? 10 : -10; }
    G.dip.decl[a] = G.day;
    // sanctions: by relations with both, the government, and what the quarrel would cost (Causes.sanctionChance)
    for (const k in angry) if (!atWar(+k, a) && rnd() < angry[k]) this.sanction(+k, a, `${cb ? 'its' : 'a'} war on ${cname(b)}${cb ? '' : ' without a reason'}`);
    // an ally that starts a war asks the player to join
    if (a !== G.player && b !== G.player && this.allied(G.player, a) && !atWar(G.player, b) && typeof UI !== 'undefined' && G.day > 1) {
      const P = G.player;
      UI.eventCard({ kind: 'war', title: `${cname(a)} asks for help`, hex: M.countries[b].cap, text: `Our ally ${cname(a)} has gone to war with ${cname(b)} and asks us to stand with it. The alliance does not force us: it only binds us if ${cname(a)} is attacked.`,
        options: [{ label: 'Join the war', effect: `War on ${cname(b)}. Joining an ally counts as a reason for war. Relations with ${cname(a)} +15.`, fn: deed('joinAlly', a, b) },
          { label: 'Send aid and volunteers', effect: `Aid of ${money(Econ.aid(P, a))} a year and a volunteer brigade. Relations with ${cname(a)} +8, with ${cname(b)} −25.`, fn: deed('aidAlly', a, b) },
          { label: 'Stay out', effect: `Relations with ${cname(a)} −8.`, fn: deed('rel', a, -8) }] });
    }
    // who comes to help: everybody weighs it (Causes.help). An ally that stays away breaks its word
    const join = [], away = []; for (const x of help) {
      const k = x.k; if (atWar(k, a)) continue; const bound = ['ally', 'guarantee', 'word'].includes(x.bound);
      if (k === G.player) {
        if (bound || x.bound) UI.eventCard({ kind: 'war', title: `${cname(b)} calls for help`, text: `${cname(a)} has attacked ${cname(b)}, your ${x.bound === 'ally' ? 'ally' : x.bound === 'word' ? 'friend, and in the crisis you promised to stand with it' : 'friend, and you promised to defend it'}. Will you honour ${x.bound === 'ally' ? 'the alliance' : 'your word'} and join the war?`,
          options: [{ label: 'Join the war', effect: `You declare war on ${cname(a)}.`, fn: deed('defend', a, b) },
            { label: 'Stay out', effect: `Relations with ${cname(b)} collapse, the promise ends and others trust our word less.`, fn: deed('abandon', b) }], hex: M.countries[b].cap });
        else UI.eventCard({ kind: 'war', title: `Our friend ${cname(b)} is attacked`, text: `${cname(a)} has attacked ${cname(b)}. No treaty binds us, but ${cname(b)} asks for our help.`,
          options: [{ label: 'Join the war', effect: `You declare war on ${cname(a)}. Relations with ${cname(b)} +15.`, fn: deed('defend', a, b) }, { label: 'Send aid and volunteers', effect: `Aid of ${money(Econ.aid(G.player, b))} a year and a volunteer brigade. Relations with ${cname(b)} +8, with ${cname(a)} −25.`, fn: deed('aidAlly', b, a) }, { label: 'Stay out', effect: `Relations with ${cname(b)} −4.`, fn: deed('rel', b, -4) }], hex: M.countries[b].cap });
      } else if (rnd() < x.p) { Peace.endTruce(k, a); join.push(x); declareWar(k, a, ''); Fav.add(k, b, FAVV.war); const v = findWar(k, a); if (v) { v.help = b; v.causes = [[`${cname(k)} came to help: ${x.why}`, 0]]; } }   // standing by an attacked friend breaks no word
      else if (bound) away.push(x);
    }
    for (const x of away) { Trust.broke(x.k, x.bound === 'ally' ? 'alliance' : 'guarantee', b); this.addRel(x.k, b, -30, -10, 'They left us alone'); this.breakAlliance(x.k, b); G.dip.guar = G.dip.guar.filter(g => !(g[0] === x.k && g[1] === b)); News.tell('pact', [x.k, b], `${cname(x.k)} does not come to help ${b === G.player ? 'us' : cname(b)} against ${a === G.player ? 'us' : cname(a)} and breaks its word`, M.countries[x.k].cap, { k: b === G.player ? 'bad' : 'info', to: us ? undefined : 'log' }); }
    if (join.length) { const n = join.length > 1, B = b === G.player ? 'us' : cname(b), all = v => join.every(x => x.bound === v); this.joined(join.map(x => x.k), a, all('ally') ? `${n ? 'their alliances' : 'its alliance'} with ${B}` : all('word') ? `${n ? 'their promises' : 'its promise'} to stand with ${B}` : all('guarantee') ? `${n ? 'their guarantees' : 'its guarantee'} for ${B}` : all('') ? `${n ? 'their' : 'its'} friendship with ${B}` : `their promises to ${B}`, b); }
    // what our own war costs us abroad. The price in output (sanctions, tourism, trade) the screen finds itself (Act.sum)
    if (a === G.player) { const n1 = G.dip.sanc.filter(s => s[1] === a).length; Res.done(`War on ${cname(b)}`, null, null, 'wars', { l: n1 > n0 ? [{ k: 't', n: 'Sanctions on us', from: String(n0), to: String(n1), g: -1 }] : [], note: cb ? `Reason: ${this.ours(why)}.` : 'Most countries see no reason for this war.' }); }
    if (b === G.player) { const w2 = findWar(a, b); if (w2) w2.ask = 1; UI.eventCard({ kind: 'war', title: `${cname(a)} declares war`, text: `${cname(a)} has declared war on you${cb ? ', claiming to protect its people in ' + (cb.scope === 'district' ? ((M.districts[cb.dist] || { n: 'a' }).n + ' district') : cb.scope === 'country' ? 'our country' : (M.regions[cb.region] || { n: 'your land' }).n) : ' without any justification'}. Reason: ${why}. Its brigades are moving.`, options: Army.answers() || [{ label: 'To arms', effect: 'Your people rally: war support rises.', fn: () => { } }], hex: M.countries[b].cap }); UI.autoPause('war'); }
    this.recompute();
  },
  breakAlliance(a, b) {
    G.dip.allies = G.dip.allies.filter(x => !((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)));
    for (const B of G.dip.blocs) if (B.kind === 'defence' && B.members.includes(a) && B.members.includes(b)) B.members = B.members.filter(m => m !== a);
  },
  /* ------------------------------------------------ player and AI proposals */
  // a country that both dislike, the one that they dislike most, or -1
  common(a, b) { let f = -1, v = 0; for (let k = 0; k < NC(); k++) if (k !== a && k !== b && this.rel(a, k) < -40 && this.rel(b, k) < -40) { const s = this.rel(a, k) + this.rel(b, k); if (s < v) { v = s; f = k; } } return f; },
  wouldAccept(from, to, kind) {
    const r = this.rel(from, to);
    const commonEnemy = () => this.common(from, to) >= 0;
    if (atWar(from, to)) return { ok: false, why: 'You are at war' };
    if (kind === 'alliance') { if (this.allied(from, to)) return { ok: false, why: 'Already allies' }; const ok = r >= 70 || (r >= 50 && commonEnemy()); return { ok, why: ok ? '' : `They want relations of 70, or 50 and a common enemy (now ${r < 0 ? '−' + -r : r})` }; }
    if (kind === 'nap') { const ok = r >= 0 && !this.nap(from, to); return { ok, why: ok ? '' : `They need relations of 0 or more (now ${r < 0 ? '−' + -r : r})` }; }
    if (kind === 'trade') { const ok = r >= 15 && !G.dip.trade.some(x => (x[0] === from && x[1] === to) || (x[0] === to && x[1] === from)) && !G.dip.sanc.some(s => (s[0] === to && s[1] === from) || (s[0] === from && s[1] === to)); return { ok, why: ok ? '' : `They need relations of 15 or more and no sanctions (now ${r < 0 ? '−' + -r : r})` }; }
    if (kind === 'join') { const ok = r >= 40; return { ok, why: ok ? '' : `They need relations of 40 or more (now ${r < 0 ? '−' + -r : r})` }; }
    return { ok: false, why: '' };
  },
  propose(from, to, kind, bloc) {
    const r = this.wouldAccept(from, to, kind);
    if (!r.ok) { this.addRel(from, to, DEEDV.refused); return r; }
    if (kind === 'alliance') G.dip.allies.push([from, to]);
    if (kind === 'nap') G.dip.nap.push([from, to, G.day + 365 * 5]);
    if (kind === 'trade') G.dip.trade.push([from, to]);
    if (kind === 'join') { if (bloc && !bloc.members.includes(to)) bloc.members.push(to); if (this.newPartner(from, to)) this.addRel(from, to, 15, 0, bloc ? `Partners in ${bloc.name}` : 'Partners'); }
    else this.addRel(from, to, DEEDV.signed[kind], 0, { trade: 'Trade deal signed', alliance: 'Alliance signed', nap: 'Pact signed' }[kind]);
    logMsg(`${cname(from)} and ${cname(to)} sign ${{ alliance: 'an alliance', nap: 'a non-aggression pact', trade: 'a trade agreement', join: 'a bloc membership' }[kind]}`, 'info');
    return r;
  },
  // diplomats bring +2 on the 1st of each of six months. Half of it stays, the rest fades. { now, then, day: when it is all there, stay: what is left of it in the end }
  improveWay(a, b) { const x = G.dip.improve.find(y => (y.a === a && y.b === b) || (y.a === b && y.b === a)), n = x ? x.left : 6, r = this.rel(a, b); return { now: r, then: Math.min(100, r + 2 * n), day: monthOn(n), stay: 6 }; },
  // "Germany 13, expected 25 on 1 July 2027"
  improveText(a, b) { const w = this.improveWay(a, b), v = x => (x < 0 ? '−' + -x : x); return `${cname(b)} ${v(w.now)}, expected ${v(w.then)} on ${dateStr(w.day)}`; },
  improveKey: (a, b) => `diplomats:${b}`,
  // the player's diplomats start work in b
  improve(a, b) { if (G.dip.improve.some(x => x.a === a && x.b === b)) return; if (a === G.player) this.improveOpen(b); G.dip.improve.push({ a, b, left: 6 }); },
  improveOpen(b) { const P = G.player, w = this.improveWay(P, b); Res.open(this.improveKey(P, b), `Diplomats in ${cname(b)}`, { main: 'rel:' + b, from: w.now, exp: w.then, until: w.day, c: b, end: `Our diplomats in ${cname(b)} are done` }); },
  improved(im) { if (im.a === G.player) Res.close(this.improveKey(im.a, im.b), { to: this.rel(im.a, im.b) }); },
  // why a button on the page of country t cannot be used, or ''. act: the name of the button; x: a bloc for 'join', a kind for 'found'
  blocked(act, t, x) {
    const P = G.player, d = G.dip, war = atWar(P, t), op = k => (G.ops || []).find(o => o.k === k && o.c === P && o.t === t), num = v => (v < 0 ? '−' + -v : v);
    if (act === 'found') return this.canFound(P, x);
    if (war && !['peace', 'war', 'act', 'fund'].includes(act)) return 'We are at war with them';
    if (['trade', 'nap', 'alliance', 'join', 'pass'].includes(act)) { const e = op('envoy'); if (e) return `Our envoy is there already. Answer in ${daysTxt(Ops.left(e))}`; if (act === 'join' && x && x.members.includes(t)) return 'They are a member'; if (act === 'trade' && this.hasTrade(P, t)) return 'We have a trade deal'; return ''; }
    if (act === 'improve') { if (d.improve.some(i => i.a === P && i.b === t)) return 'Our diplomats work there already'; return d.improve.filter(i => i.a === P).length >= 3 ? 'Our diplomats work in three countries. Wait until one of them is done' : ''; }
    if (act === 'guarantee') return d.guar.some(g => g[0] === P && g[1] === t) ? '' : this.guarNo(P, t);
    if (act === 'aid') return !d.aid.some(a => a.f === P && a.t === t) && !enemiesOf(t).length && Econ.aid(P, t, 0) < DEEDV.aid.least * G.ec[t].gdp ? 'They are too rich: they would not notice our aid' : !d.aid.some(a => a.f === P && a.t === t) && this.rel(P, t) + TIES.aid[1] <= 10 ? `They take aid only from countries they do not dislike: relations of 3 or more (now ${num(this.rel(P, t))})` : '';
    if (act === 'sanction') { const o = op('sanc'); return o ? `They take effect in ${daysTxt(Ops.left(o))}` : ''; }
    if (act === 'provoke') { const o = op('provoke'); return o ? `They answer our last provocation in ${daysTxt(Ops.left(o))}` : ''; }
    if (act === 'finvest') return Stake.ask(P, t);
    if (act === 'claim') { const n = Ops.cool('claim:' + P + ':' + t); return n ? `A vote went against us. A new claim is possible in ${daysTxt(n)}` : ''; }
    if (act === 'war') return this.canDeclare(P, t) || '';
    if (act === 'peace') { const o = op('peace'); return o ? `Talks are under way. An answer in ${daysTxt(Ops.left(o))}` : war ? '' : 'We are not at war with them'; }
    if (act === 'fund') return this.fundBlocked(P, t);
    if (act === 'act') return this.spyPlan(P, t, x).why || '';
    return '';
  },
  // a promise to defend somebody is for friends and for countries in danger. Every further one is believed less (Trust.promise)
  GUAR: { rel: 25, hot: 60 },
  guarNo(c, t) {
    const L = this.GUAR, r = this.rel(c, t);
    return r >= L.rel || this.inDanger(t, c) ? '' : `Only for a friend (relations of ${L.rel} or more, now ${r < 0 ? '−' + -r : r}) or a country in danger: foreign brigades gather at its border, somebody claims its land, or a dispute with it is hot`;
  },
  // what threatens t, in words, or ''. We are no reason for our own guarantee
  inDanger(t, us) {
    const d = G.dip, x = (G.mass || []).find(m => m.t === t && !m.back && m.c !== us), k = d.claims.find(q => q.t === t && q.c !== us), f = (d.fp || []).find(q => (q.a === t || q.b === t) && q.a !== us && q.b !== us && q.heat >= this.GUAR.hot);
    return x ? `${cname(x.c)} gathers brigades at its border` : k ? `${cname(k.c)} claims its land` : f ? `its dispute with ${cname(f.a === t ? f.b : f.a)} is hot` : '';
  },
  fundBlocked(c, t) { const b = (G.backing || []).find(y => y.c === c && y.t === t); return b ? `We fund ${b.p} there until ${dateStr(b.until)}` : G.pol[t] && G.pol[t].gov === 'aut' ? 'There are no free elections' : ''; },
  /* ------------------------------------------------ claims ladder */
  kinRegions(c, t) {
    const L = landLists('owner'), K = this._kin && this._kin.d === G.day && this._kin.g === G ? this._kin.m : (this._kin = { g: G, d: G.day, m: new Map() }).m, key = c * 256 + t, had = K.get(key); if (had && had.l === L.l[t]) return had.r;   // asked many times a day. Read only
    const r = this.kinLook(c, L.l[t] || []); K.set(key, { l: L.l[t], r }); return r;
  },
  kinLook(c, land) {
    const nat = natCul(c); const out = new Map();
    for (const h of land) {
      const s = M.cul1[h] === nat ? M.csh[h] : (M.cul2[h] === nat ? 100 - M.csh[h] : 0);
      if (s <= 0) continue;
      const r = M.region[h]; const o = out.get(r) || { r, n: 0, s: 0 }; o.n++; o.s += s; out.set(r, o);
    }
    return [...out.values()].map(o => ({ r: o.r, share: o.s / o.n, hexes: o.n })).filter(o => o.share >= 15).sort((a, b) => b.share - a.share);
  },
  // startClaim, claimSpeed, claimTick, referendum: claims.js
  counterClaim(t, cl) {
    if (cl.step >= LADDER.length) return;   // it is a reason for war already: too late
    const s = claimStep(cl); cl.step = Math.max(0, cl.step - 1); cl.prog = 0;
    if (cl.c === G.player) Res.done(`${cname(t)} answers our claim on ${claimName(cl)}`, null, null, 't', { c: t, h: claimHexes(cl)[0], bad: true, l: [{ k: 't', n: 'Step', from: s, to: `${claimStep(cl)} of 5`, g: -1 }], note: 'New rights for our people there answer our claim. It goes on from the step before.' });
    const V = DEEDV.counter; this.addRel(t, cl.c, V.relations); if (G.so) G.so[t].grp[5] += V.nationalists, G.so[t].grp[7] += V.minorities;
  },
  /* ------------------------------------------------ espionage */
  agents(c) { const e = G.ec[c]; return Math.max(0, Math.floor(e.intel * Math.sqrt(Math.max(0.1, e.gdp)) * 2)); },
  spyAssign(c, t, n) { const s = G.dip.spy[c]; s.as = s.as || {}; s.as[t] = Math.max(0, n); },
  spyTick(c) {
    const s = G.dip.spy[c]; if (!s || !G.ec[c]) return; s.as = s.as || {};
    let used = 0; for (const t in s.as) used += s.as[t];
    const max = this.agents(c);
    if (used > max) { for (const t in s.as) s.as[t] = Math.floor(s.as[t] * max / used); }
    for (const t in s.as) { const tci = G.dip.spy[t] ? G.dip.spy[t].ci : 0.3; s.net[t] = Math.min(100, (s.net[t] || 0) + s.as[t] * 1.5 * (1 - tci * 0.5)); }
    for (const t in s.net) if (!s.as[t]) s.net[t] = Math.max(0, s.net[t] - 0.5);
    s.ci = Math.min(0.9, 0.15 + G.ec[c].intel * 0.6);
  },
  // what an operation would cost and risk, before it starts
  spyPlan(c, t, kind) {
    const s = G.dip.spy[c]; const A = SPY_ACTS[kind]; const e = G.ec[c];
    const net = A.self ? 100 : (s.net[t] || 0);
    const tci = A.self ? 0 : (G.dip.spy[t] ? G.dip.spy[t].ci : 0.3);
    const hits = A.self || !Clue.KIND[kind] ? 0 : Clue.hits(t);
    let ch = A.self ? 1 : Math.max(0.05, Math.min(0.95, 0.45 + net / 200 - tci * 0.3 - hits * SPYV.watch.chance)); if (kind === 'coup') ch *= this.coupChance(t);
    const risk = A.self ? 0 : Math.max(0.03, Math.min(0.9, (1 - net / 100) * 0.4 + tci * 0.35 + hits * SPYV.watch.risk));
    const cost = Math.max(0.01, (A.self ? e.gdp : Econ.abroad(t)) * A.cost);
    const busy = Ops.find(o => o.k === 'spy' && o.c === c && o.t === t);
    let why = '';
    if (busy) why = `${busy.a === 'probe' ? 'The investigation' : SPY_ACTS[busy.a].n} is under way: ${daysTxt(Ops.left(busy))} left`;
    else if (!A.self && net < A.net) why = `Needs a network of ${A.net} (now ${Math.round(net)})`;
    else if (c === G.player) why = this.spyVain(c, t, kind);
    return { ok: !why, why, ch, risk, cost, days: SPY_DAYS[kind], net };
  },
  loot(c, t) { return G.ec[t].tech.filter(x => Learn.open(c, TECHI[x])).sort((a, b) => Learn.worth(c, TECHI[b]).v - Learn.worth(c, TECHI[a]).v); },   // technologies of t that c could learn now, the most useful first
  // would the army win? An angry army and a country in trouble help the plotters
  coupChance(t) { const V = SPYV.coup, s = G.so[t]; return s ? within(V.base + (-20 - s.grp[0]) * V.army + (50 - s.stab) * V.calm, V.least, V.most) : V.least; },
  // what sabotage in region r costs t there: one works, not the whole region. A share of the output of the region
  sabotage(t, r) { const V = SPYV.sabotage; return Math.min(V.most, V.output * G.ec[t].gdp / Math.max(1e-9, Econ.placeOut(ownHexes(t).filter(h => M.region[h] === r), t))); },
  plotters: t => !!G.so && G.so[t].grp[0] < -20,   // is the army of t unhappy enough for a coup?
  // why an operation of ours would bring nothing there today, or ''
  spyVain(c, t, kind) {
    if (kind === 'coup' && !this.plotters(t)) return `Their army is loyal: its opinion is ${signed(G.so[t].grp[0])}, a coup needs less than −20`;
    if (kind === 'tech' && !this.loot(c, t).length) return 'They have no technology that we could use now';
    if (kind === 'stir' && !this.neighbours(t).some(k => k !== c && k < NC() && G.ec[k] && !atWar(t, k))) return 'They have no neighbour to quarrel with';
    return '';
  },
  spyStart(c, t, kind, arg) {
    const p = this.spyPlan(c, t, kind); if (!p.ok) return p;
    G.ec[c].debt += p.cost;
    if (!SPY_ACTS[kind].self) G.dip.spy[c].net[t] = p.net - SPY_ACTS[kind].net * DEEDV.spies.used;
    p.op = Ops.start({ k: 'spy', c, t, a: kind, arg, ch: p.ch, risk: p.risk, days: p.days * (0.85 + rnd() * 0.3) });
    return p;
  },
  spyResolve(o, quiet) {
    const c = o.c, t = o.t, kind = o.a, arg = o.arg; const A = SPY_ACTS[kind]; const e = G.ec[c];
    const success = rnd() < o.ch;
    const caught = !A.self && rnd() < o.risk;
    const P = G.player; let msg = '', hex = -1, vain = false;   // vain: it went well and still changed nothing
    if (success) {
      if (kind === 'intel') { if (c === P) (G.intel = G.intel || {})[t] = G.day + 120; else (G.dip.intel = G.dip.intel || {})[c * 128 + t] = G.day + 120; msg = `Intelligence on ${cname(t)}: ${this.intentOf(t)}. Their army is visible for four months.`; }
      if (kind === 'tech') { const theirs = this.loot(c, t); if (theirs.length) { const id = theirs.includes(arg) ? arg : theirs[0]; e.at = e.at || {}; e.at[id] = Math.min(1, (e.at[id] || 0) + LEARNV.steal); if (c === P) Learn.add(c, id); msg = `Agents stole half the research for ${TECHI[id].n} from ${cname(t)}`; } else { vain = true; msg = `${cname(t)} had no technology worth stealing`; } }
      if (kind === 'sabotage') { const r = arg ?? M.region[M.countries[t].cap]; hex = M.playable.find(h => M.region[h] === r) ?? -1; const v = this.sabotage(t, r); Timed.add('sabotage', t, -v, 182, { r }); msg = `Sabotage in ${M.regions[r].n} (${cname(t)}): factories and rail yards burned, output there −${Math.max(1, Math.round(v * 100))}% until ${dateStr(G.day + 182)}`; }
      // the same trick again within a year works half as well: people and police know it
      if (kind === 'opp') { const p = G.pol[t], so = G.so && G.so[t], k = so ? 0.5 ** ((so.opps = (so.opps || []).filter(d => G.day - d < 365)).length) : 1; for (const x of p.parties) x.s += (x.g ? -2.5 : 1.5) * k; this.normalise(t); if (so) { stab(t, -5 * k); so.opps.push(G.day); } msg = `${cname(t)}'s opposition gains ground and its stability falls`; }
      if (kind === 'rebels') { const r = arg ?? M.region[M.countries[t].cap]; if (G.so[t]) (G.so[t].funded = G.so[t].funded || {})[r] = { by: c, until: G.day + 540 }; for (const h of M.playable) if (M.region[h] === r && G.unrest) { G.unrest[h] = Math.min(100, G.unrest[h] + 25); if (hex < 0) hex = h; } msg = `Armed groups we fund are active in ${M.regions[r].n} (${cname(t)}): unrest rises sharply`; }
      if (kind === 'vote') { const p = G.pol[t]; const k = arg ?? 0; if (p.parties[k]) { Parties.lift(p, p.parties[k], DEEDV.party.secret); if (!caught) this.secretHelp(c, t, p.parties[k].n); } msg = `Votes in ${cname(t)} shift toward ${p.parties[k] ? p.parties[k].n : 'your choice'} (+5 points)`; }
      if (kind === 'frame') { const m = G.dip.mystery; m.framed.push({ by: c, t, d: G.day }); this.allAddRel(t, -20, k => k !== c); G.dip.cb.push({ c, t, region: -1, until: G.day + 365 }); msg = `The fake evidence worked: Europe now suspects ${cname(t)} of the 2025 sabotage, and you have a reason for war on them for a year`; }
      if (kind === 'coup') { if (this.plotters(t)) { const was = G.pol[t].leader; Soc.coup(t, true, true); vain = G.pol[t].leader === was; msg = vain ? `The coup in ${cname(t)} was put down` : `The army takes power in ${cname(t)}`; } else { vain = true; msg = `The army of ${cname(t)} stayed loyal; the coup never started`; } }
      if (kind === 'probe') { const m = G.dip.mystery; m.prog[c] = (m.prog[c] || 0) + this.probeGain(c); msg = `Investigation of the 2025 sabotage: ${Math.min(100, Math.round(m.prog[c]))}%`; if (m.prog[c] >= 100) this.reveal(c); }
    } else if (kind === 'coup' && this.plotters(t)) { Soc.coup(t, true, false); msg = `The coup in ${cname(t)} was put down`; } else msg = kind === 'probe' ? 'The investigation found nothing new this time' : `${A.n} in ${cname(t)} failed`;
    if (caught) {
      this.addRel(c, t, -15, 0, 'Spies exposed'); G.dip.tension = Math.min(100, G.dip.tension + (c === G.player || t === G.player ? 3 : 0.3));
      if (kind === 'frame') { this.allAddRel(c, -25); this.addRel(c, t, 20); }
      logMsg(`${cname(t)} exposes a ${cname(c)} spy operation`, c === P ? 'bad' : 'info');
    }
    const res = { ok: success, caught, msg, vain };
    if (c === P && !quiet) {
      if (caught) {
        G.dip.spy[c].net[t] = 0;
        UI.eventCard({ title: `Our agents arrested in ${cname(t)}`, kind: 'bad', hex: M.countries[t].cap, text: `${success ? msg + '. But' : 'The operation failed, and'} ${cname(t)}'s security service arrested our agents. Our network there is gone.${kind === 'frame' ? ' The fake evidence has been exposed to the world.' : ''}`,
          options: [{ label: 'Deny everything', effect: `Relations with ${cname(t)} fall another 15.`, fn: deed('rel', t, -15) },
            { label: 'Apologise and trade prisoners', effect: 'Relations recover a little; legitimacy −4, nationalists unhappy.', fn: deed('tradeSpies', t) }] });
      } else logMsg(msg, success && !vain ? 'good' : 'bad', hex);   // the numbers come with the report (world2.js, Pol.spyResolve)
    }
    return res;
  },
  // what everybody can see of the target of an operation of ours: rows with the value now, the main number first
  spyLook(o) {
    const P = G.player, t = o.t, p = G.pol[t], l = [], out = r => Res.out(ownHexes(t).filter(h => M.region[h] === r)), reg = o.arg ?? M.region[M.countries[t].cap], T = (n, v, g = 0) => l.push({ k: 't', n, v, g });
    if (o.a === 'sabotage') l.push({ k: 'gdp', n: 'Output', v: out(reg), g: 1 });
    if (o.a === 'opp') l.push({ k: 'govs', n: 'Votes of their government', v: this.govSupport(t), g: 1 });
    if (o.a === 'rebels') { const hs = ownHexes(t).filter(h => M.region[h] === reg); l.push({ k: 'unrest', n: 'Unrest there', v: hs.reduce((s, h) => s + G.unrest[h], 0) / (hs.length || 1), g: 1 }); }
    if (o.a === 'vote') { const x = p.parties[o.arg ?? 0]; if (x) l.push({ k: 'party', n: x.n, v: x.s, g: 1 }); }
    if (o.a === 'frame') { let s = 0, n = 0; for (let k = 0; k < NC(); k++) if (k !== t && k !== P && G.ec[k]) { s += this.rel(t, k); n++; } l.push({ k: 'relN', n: 'Their relations with all', v: s / (n || 1), g: 1 }); T('Our reason for war', this.hasCB(P, t) ? 'yes' : 'no', 1); }
    if (o.a === 'intel') T('Army and plans', G.intel && G.intel[t] > G.day ? 'known' : 'hidden', 1);
    if (o.a === 'tech') { const id = o.arg || this.loot(P, t)[0]; if (id) T(TECHI[id].n, G.ec[P].tech.includes(id) ? 'ready' : `${Math.round(100 * Learn.at(P, id))}%`, 1); }
    if (o.a === 'coup') T('Their regime', REGIMES[Regime.of(t)].n);
    if (o.a === 'probe') l.push({ k: 'probe', v: Math.min(100, G.dip.mystery.prog[P] || 0) });
    if (o.a === 'stir' && o.arg != null) l.push({ k: 'relN', n: `${cname(t)} and ${cname(o.arg)}`, v: this.rel(t, o.arg), g: 1 });
    if (o.a === 'kin') { const cl = G.dip.claims.find(x => x.c === P && x.t === t); if (cl) l.push({ k: 'cul', n: `Votes for us, ${claimName(cl)}`, v: claimVote(cl), g: 1 }); }
    if (o.a !== 'probe') l.push({ k: 'rel:' + t, v: this.rel(P, t) }, { k: 'net', v: G.dip.spy[P].net[t] || 0 }); return l;
  },
  // the report: from what to what, or why nothing changed and when we can try again
  spyReport(o, was, res) {
    const A = SPY_ACTS[o.a], now = this.spyLook(o), l = now.map((x, i) => { const y = was[i]; return y && y.k === x.k && y.n === x.n && y.v !== x.v ? { k: x.k, n: x.n, from: y.v, to: x.v, ...(x.g != null ? { g: x.g } : {}) } : null; }).filter(Boolean), net = Math.round(G.dip.spy[G.player].net[o.t] || 0), self = o.a === 'probe';
    const tm = o.a === 'sabotage' && res.ok && Timed.find('sabotage', o.t, { r: o.arg ?? M.region[M.countries[o.t].cap] }), reg = o.arg ?? M.region[M.countries[o.t].cap], where = M.regions[reg] && M.regions[reg].n, note = res.ok ? [tm ? `In ${where}, until ${dateStr(tm.until)}.` : o.a === 'rebels' ? `In ${where}.` : o.a === 'intel' && G.intel[o.t] ? `Until ${dateStr(G.intel[o.t])}.` : l.length && !res.vain ? '' : `${res.msg}.`, res.caught ? 'Our agents were caught.' : ''] : [self ? 'Nothing new was found this time.' : `The chance was ${Math.round(o.ch * 100)}%.`, self ? '' : res.caught ? 'Our agents were caught.' : 'Nobody was caught.', self ? '' : `A new try needs a network of ${A.net}, now it is ${net}.`];
    Res.done(self ? 'Investigation of 2025' : `${A.n}, ${cname(o.t)}: ${res.vain ? 'nothing gained' : res.ok ? 'it worked' : 'it failed'}`, null, null, l[0] && l[0].k, { l, note: note.filter(Boolean).join(' ') || null, bad: !res.ok || !!res.vain, c: self ? undefined : o.t, h: o.a === 'sabotage' ? ownHexes(o.t).find(h => M.region[h] === (o.arg ?? -1)) : undefined });
  },
  /* ------------------------------------------------ secret help for a party counts at its next vote, for a year at most, when nobody was caught */
  secretHelp(c, t, p) { const S = G.secret = (G.secret || []).filter(x => !(x.c === c && x.t === t)); S.push({ c, t, p, until: G.day + 365 }); },
  // after every vote in t. was: the party that led before it
  secretVote(t, was) {
    const l = (G.secret || []).filter(x => x.t === t); if (!l.length) return; G.secret = G.secret.filter(x => x.t !== t); const p = G.pol[t], now = p.parties[p.lead];
    for (const x of l) {
      if (!G.ec[x.c]) continue; const y = p.parties.find(z => z.n === x.p), got = y ? `${y.s.toFixed(1)}%` : 'no votes'; let m, k = 'good';
      if (now && now.n === x.p && was !== x.p) { const ours = !(G.puppet && G.puppet[t]) && Sway.thank(x.c, t, x.p); m = `Our secret help worked: ${x.p} got ${got} and leads ${cname(t)}. ${ours ? 'Its government is friendly to us' : 'It is grateful, but decides for itself'}`; }
      else if (now && now.n === x.p) { this.addRel(x.c, t, 5, 0, `We helped ${x.p}`); m = `${x.p} got ${got} and stays in power in ${cname(t)}. It led before our help: relations +5, no friendly government`; }
      else { m = `${x.p} got ${got} in ${cname(t)} and did not win. Our help ends`; k = 'bad'; }
      if (x.c === G.player) { UI.notify(m, k, M.countries[t].cap); logMsg(m, k, M.countries[t].cap); }
    }
  },
  secretText(c, t) { const x = (G.secret || []).find(y => y.c === c && y.t === t), n = x && G.pol[t].next; return !x ? '' : n >= G.day && n <= x.until ? `${x.p}: helped in secret until the vote in ${dateStr(n).replace(/^\d+ /, '')}` : `${x.p}: helped in secret until ${dateStr(x.until)}`; },
  /* ------------------------------------------------ the race for the truth about 2025 */
  probeGain(c) { return 8 + Math.sqrt(G.ec[c].gdp) * 0.15; },   // points of one finished investigation, the same for everybody
  // which foreign country is ahead, to the nearest 10: { c, v }, or null
  probeLead() { const m = G.dip.mystery; let b = null; for (const a3 of DATA.start.sabotage2025.investigators) { const c = cidx(a3), v = m.prog[c] || 0; if (c >= 0 && c !== G.player && v > 0 && (!b || v > b.v)) b = { c, v }; } return b && { c: b.c, v: Math.min(90, Math.max(10, Math.round(b.v / 10) * 10)) }; },
  probeText() { const l = this.probeLead(); return l ? `Others: ${cname(l.c)} leads with about ${l.v}%` : 'Others: nobody has found anything yet'; },
  // each investigating country finishes one investigation in ten months on average. The guilty one only pretends: it stops at 60
  inquiry() {
    const m = G.dip.mystery; if (m.revealed) return; const at = v => DATA.start.sabotage2025.investigators.some(a3 => { const c = cidx(a3); return c >= 0 && c !== G.player && (m.prog[c] || 0) >= v; }), was = [at(50), at(80)];
    for (const a3 of DATA.start.sabotage2025.investigators) {
      const c = cidx(a3); if (c < 0 || c === G.player || !G.ec[c]) continue; if (rnd() < 0.1) m.prog[c] = (m.prog[c] || 0) + this.probeGain(c);
      if (c === m.culprit) m.prog[c] = Math.min(60, m.prog[c] || 0); else if (m.prog[c] >= 100) return this.reveal(c);
    }
    const i = !was[1] && at(80) ? 1 : !was[0] && at(50) ? 0 : -1, l = this.probeLead(); if (i < 0 || !l) return;
    const t = `${cname(l.c)} is ${i ? 'close to' : 'halfway to'} the truth about 2025: about ${l.v}%${G.spec ? '' : `. We are at ${Math.min(99, Math.round(m.prog[G.player] || 0))}%`}`; News.tell('probe', [l.c], t, M.countries[l.c].cap, { k: i ? 'bad' : 'info' });
  },
  canAnswer: (t, by) => G.ec[t].gdp > G.ec[by].gdp * DEEDV.sanction.bigger,   // big enough to answer with sanctions of its own
  // an AI government answers a hostile act from the player
  retort(t, by, why) {
    if (!G.ec[t] || atWar(t, by)) return; const P = G.player, r0 = this.rel(t, by), g0 = G.ec[by].gdp, w0 = this.sanctionWeight(by), n0 = by === P ? Econ.nextGdp(by) : 0;
    const big = this.canAnswer(t, by);
    let txt;
    if (why === 'sanc' && big && !this.sanctions(t, by)) { const s = this.sanction(t, by, '', 1); this.addRel(t, by, -5, 0, 'Their answer'); txt = `${cname(t)} answers with sanctions of its own. ${s.slice(s.indexOf('. ') + 2)}`; }
    else if (rnd() < 0.5) { this.addRel(t, by, -6, 0, 'Their answer'); txt = `${cname(t)} expels ${by === P ? 'our' : cname(by) + "'s"} ambassador`; }
    else { this.addRel(t, by, -4, 0, 'Their answer'); G.dip.tension = Math.min(100, G.dip.tension + 1); if (G.so[t]) G.so[t].nation += 2; txt = `${cname(t)} answers ${by === P ? 'us' : cname(by)} with angry statements; nationalism rises there`; }
    logMsg(txt, by === G.player ? 'bad' : 'info', M.countries[t].cap);
    if (by === P) { const w1 = this.sanctionWeight(by); Res.done(`${cname(t)} answers`, null, null, 'rel:' + t, { h: M.countries[t].cap, c: t, bad: true, note: txt + '.', l: [{ k: 'rel:' + t, from: r0, to: this.rel(t, by) }], w: w1 > w0 ? [{ t: `by ${dateStr(monthOn(1))}, about`, l: [{ k: 'gdp', from: g0, to: g0 + Econ.nextGdp(by) - n0 }] }] : null }); }
  },
  intentOf(t) {
    const w = G.wars.filter(x => x.a === t || x.b === t).map(x => cname(x.a === t ? x.b : x.a));
    const plan = G.aiPlan && G.aiPlan[t];
    const parts = [];
    if (w.length) parts.push('at war with ' + w.join(', '));
    if (plan) parts.push('preparing for war against ' + cname(plan.t));
    const cl = G.dip.claims.filter(x => x.c === t).map(claimName);
    if (cl.length) parts.push('pressing claims on ' + cl.join(', '));
    return parts.length ? parts.join('; ') : 'no war plans';
  },
  reveal(by) {
    const m = G.dip.mystery; if (m.revealed) return; m.revealed = true; m.by = by;
    const cu = m.culprit;
    const hit = DATA.start.sabotage2025.victims.map(cidx);
    for (let k = 0; k < NC(); k++) if (k !== cu) this.addRel(cu, k, hit.includes(k) ? -50 : -30, hit.includes(k) ? -30 : -15);
    G.dip.tension = Math.min(100, G.dip.tension + 15);
    for (const f of m.framed) if (f.t !== cu) { this.allAddRel(f.by, -25); this.addRel(f.t, f.by, -30); }
    for (const k of hit) if (k >= 0 && k !== cu && k !== G.player && rnd() < 0.7) this.sanction(k, cu, 'the sabotage of 2025');
    const text = `${cname(by)} has proven that ${cname(cu)} was behind the 2025 sabotage of undersea cables and pipelines.`;
    // our own case, or we are the accused: always a card. Found by others: the big news of the month
    if (by !== G.player && cu !== G.player) { News.tell('truth', [by, cu], text, M.countries[cu].cap, { card: { title: 'The truth about the sabotage', text: text + ' Countries hit by the attacks demand consequences.', effect: `Relations with ${cname(cu)} fall sharply across Europe; world tension rises.` } }); return; }
    logMsg(text, 'info'); if (cu !== G.player) return;   // we chose what to do with it already (Truth in pressure.js)
    UI.eventCard({ kind: 'story', title: 'The truth about the sabotage', text: text + ' Countries hit by the attacks demand consequences.', options: [{ label: 'Understood', effect: `Relations with ${cname(cu)} fall sharply across Europe; world tension rises.`, fn: () => { } }], hex: M.countries[cu].cap });
  },
  /* ------------------------------------------------ elections and parties */
  normalise(c) { const p = G.pol[c]; let t = 0; for (const x of p.parties) { x.s = Math.max(0.5, x.s); t += x.s; } for (const x of p.parties) x.s = x.s * 100 / t; },
  legitDrift(c, l = G.pol[c].legit) { return (60 - l) * 0.03 + (G.so[c].ohal > 0 ? -1 : 0); },   // legitimacy by itself, a month
  monthlyPolitics(c) {
    const p = G.pol[c], e = G.ec[c], so = G.so[c]; if (!p || !e || !so) return;
    const lost = enemiesOf(c).some(o => { const w = findWar(c, o); return w && wsFor(w, c) < -20; });
    const won = enemiesOf(c).some(o => { const w = findWar(c, o); return w && wsFor(w, c) > 20; });
    const drift = (so.stab - 50) / 150 + felt(c) / 10 - Math.max(0, e.infl - 4) / 30 - (lost ? 0.6 : 0) + (won ? 0.4 : 0);
    for (const x of p.parties) {
      if (x.g) x.s += drift * (x.s / 30);
      else x.s += -drift * 0.3;
      if (x.f === 'nat') x.s += (G.dip.tension - 50) / 400 + (lost ? 0.3 : 0);
      x.s += (rnd() - 0.5) * 0.4;
    }
    this.normalise(c);
    p.legit = Math.max(0, Math.min(100, p.legit + this.legitDrift(c)));
    if (p.susp && !enemiesOf(c).length) { p.susp = false; p.next = G.day + 180; }
  },
  election(c, rigged) {
    const p = G.pol[c];
    const res = p.parties.map(x => ({ x, v: Math.max(0.5, x.s + (rnd() - 0.5) * 4 + (x.g && p.gov === 'hyb' ? 6 : 0) + (x.g && rigged ? 8 : 0)) }));
    const tot = res.reduce((a, r) => a + r.v, 0); res.forEach(r => { r.v = r.v * 100 / tot; r.x.s = r.v; });
    const sorted = [...res].sort((a, b) => b.v - a.v);
    const oldLead = p.parties[p.lead]; const oldFam = this.fam(c);
    // coalition: largest party plus neighbours by family until a majority
    for (const x of p.parties) x.g = 0;
    const first = sorted.find(r => r.x.n !== 'Others') || sorted[0];
    first.x.g = 1; let seats = first.v;
    for (const r of sorted) { if (seats > 50) break; if (r === first || r.x.n === 'Others') continue; if ((ADJ[first.x.f] || []).includes(r.x.f) || r.x.f === first.x.f) { r.x.g = 1; seats += r.v; } }
    p.lead = p.parties.indexOf(first.x);
    // parties that did badly may change leader; the winner's leader takes office
    for (const r of sorted) if (r.x.n !== 'Others' && r.x !== first.x && r.x.s0 != null && r.v < r.x.s0 - 3 && rnd() < 0.45) r.x.ln = makeName(c);
    for (const r of sorted) r.x.s0 = r.v;
    if (!first.x.ln) first.x.ln = makeName(c);
    if (first.x !== oldLead) p.leader = { t: p.leader.t, n: first.x.ln };
    p.next = G.day + Math.round(365.25 * p.term);
    p.last = { d: G.day, res: sorted.map(r => ({ n: r.x.n, f: r.x.f, v: Math.round(r.v * 10) / 10, g: r.x.g })) };
    const changed = first.x !== oldLead;
    const oldV = (res.find(r => r.x === oldLead) || {}).v;
    const text = `${cname(c)} holds an election. ${first.x.n} comes first with ${first.v.toFixed(1)}%.` + (changed ? ` A new ${FAM[first.x.f]} government takes over${oldLead && oldLead.n !== 'Others' && oldV != null ? `: ${oldLead.n} got only ${oldV.toFixed(1)}%` : ''}.` : ' The government stays in office.');
    News.tell('election', [c], text, M.countries[c].cap, { quiet: true, to: changed ? undefined : 'log' });
    if (c === G.player && !this.quietElection) {
      UI.eventCard({ kind: 'politics', title: 'Election results', text: text + ' ' + sorted.slice(0, 4).map(r => `${r.x.n} ${r.v.toFixed(1)}%`).join(', ') + '.',
        options: [{ label: 'Continue', effect: changed ? `New government: ${FAM[first.x.f]}. Its priorities change what you can do.` : 'Policies continue.', fn: () => { } }], hex: M.countries[c].cap });
    }
    if (changed && G.so && G.so[c].rift) G.so[c].rift.v = Math.max(0, G.so[c].rift.v - RIFTV.newGovernment);   // who wanted it gone waits for the new one
    if (changed && oldFam !== first.x.f && G.so) { G.so[c].stab = Math.max(0, G.so[c].stab - 3); }
    if (rigged && rnd() < (p.gov === 'dem' ? 0.35 : 0.15)) {
      p.legit = Math.max(0, p.legit - 30); if (G.so) G.so[c].stab = Math.max(0, G.so[c].stab - 20);
      this.allAddRel(c, -15, k => G.pol[k] && G.pol[k].gov === 'dem');
      logMsg(`Proof of vote rigging in ${cname(c)} sparks mass protests`, c === G.player ? 'bad' : 'info'); if (G.so) G.so[c].cwTrig = G.day + 365;
    }
  },
  /* ------------------------------------------------ monthly diplomacy */
  monthly() {
    const d = G.dip; this.recompute();
    // relations drift toward their history and the ties that last; not while diplomats work there
    const tie = allTies(), work = new Set(d.improve.map(x => (x.a < x.b ? x.a * 128 + x.b : x.b * 128 + x.a)));
    for (let a = 0; a < NC(); a++) for (let b = a + 1; b < NC(); b++) {
      const i = a * 128 + b; if (work.has(i)) continue; const r = d.rel[i], bse = Math.max(-100, Math.min(100, d.base[i] + (tie.get(i) || 0)));
      if (r !== bse) { const nv = r + Math.sign(bse - r) * Math.max(1, Math.round(Math.abs(bse - r) * 0.03)); d.rel[i] = nv; d.rel[b * 128 + a] = nv; }
    }
    for (const im of d.improve) { const us = im.a === G.player; if (us && !Res.find(this.improveKey(im.a, im.b))) this.improveOpen(im.b); this.addRel(im.a, im.b, 2, 1, 'Diplomats'); if (us) Res.give(this.improveKey(im.a, im.b), 2); im.left--; if (G.ec[im.a]) G.ec[im.a].debt += G.ec[im.a].gdp * 0.0001; if (im.left <= 0) this.improved(im); }
    d.improve = d.improve.filter(x => x.left > 0);
    // wars push tension up, peace lets it fall
    d.tension = Math.max(10, Math.min(100, d.tension + (G.wars.length - 2) * 0.3 - (d.tension - 40) * (d.tension > 60 ? 0.16 : 0.1)));
    for (const cl of [...d.claims]) for (let k = 0; k < 30; k++) this.claimTick(cl, 29 - k);
    if (typeof ClaimsMonthly === 'function') ClaimsMonthly();
    this.reasons(); d.cb = d.cb.filter(x => x.until > G.day); this.ease();
    // allies whose relations fell apart
    const P = G.player, gone = (x, y, what) => { if (x !== P && y !== P) return; const o = x === P ? y : x, r = this.rel(P, o); News.tell('treaty', [P, o], `${what} ends. Reason: ${atWar(P, o) ? 'we are at war' : `relations are only ${r < 0 ? '−' + -r : r}`}`, M.countries[o].cap, { k: 'bad' }); };
    d.allies = d.allies.filter(([a, b]) => { const on = this.rel(a, b) > 10 && !atWar(a, b); if (!on) gone(a, b, `Our alliance with ${cname(a === P ? b : a)}`); return on; });
    // aid follows politics
    d.aid = d.aid.filter(a => { const on = this.rel(a.f, a.t) > 10 && !atWar(a.f, a.t) && G.ec[a.f]; if (!on) gone(a.f, a.t, a.f === P ? `Our aid to ${cname(a.t)}` : `The aid of ${cname(a.f)} for us`); return on; });
    for (const x of d.nap.filter(x => x[2] <= G.day && x[2] > G.day - 40 && (x[0] === P || x[1] === P))) Res.done(`Pact with ${cname(x[0] === P ? x[1] : x[0])} is over`, null, null, 't', { c: x[0] === P ? x[1] : x[0], l: [{ k: 't', n: 'Non-aggression pact', from: 'yes', to: 'no', g: -1 }], note: 'Its five years have passed. An envoy can sign a new one.' });
    d.nap = d.nap.filter(x => x[2] > G.day);
    for (let c = 0; c < NC(); c++) { this.spyTick(c); this.monthlyPolitics(c); }
    this.inquiry();
    // secret help without a vote runs out
    for (const x of G.secret || []) if (x.until <= G.day && x.c === G.player) logMsg(`Our secret help for ${x.p} in ${cname(x.t)} ends: there was no vote in a year`, 'info');
    G.secret = (G.secret || []).filter(x => x.until > G.day && G.ec[x.t]);
    this.aiMonthly();
  },
  aiMonthly() {
    const d = G.dip, P = G.player, D = DIFF[G.diff] || DIFF.normal;
    for (let c = 0; c < NC(); c++) {
      if (c === P || !G.ec[c] || !M.countries[c].hexes && !M.countries[c].dyn) continue;
      if (!G.units.some(u => u.c === c) && !M.playable.some(h => G.ctrl[h] === c)) continue;
      Econ.aiMonthly(c);
      const gov = G.pol[c].gov;
      // aid to friends at war with someone they dislike
      for (const w of G.wars) for (const [side, foe] of [[w.a, w.b], [w.b, w.a]]) {
        if (side === c || foe === c || gov !== 'dem') continue;
        if (this.rel(c, side) >= 40 && this.rel(c, foe) <= -30 && !d.aid.some(a => a.f === c && a.t === side) && rnd() < 0.1) d.aid.push({ f: c, t: side, amt: Econ.aid(c, side) });
      }
      // target countering a ladder against it
      for (const cl of d.claims) if (cl.t === c && cl.step >= 2 && rnd() < 0.15) this.counterClaim(c, cl);
      this.aiWarDecision(c, D);
    }
  },
  aiWarDecision() { },   // world2.js
};

/* ---------------------------------------------------------------- older saves */
// sanctions now cost output at once and end trade: no output may jump on the day of loading
saveStep('sanctions', () => {
  const d = G.dip; Pol.recompute(); for (let c = 0; c < NC(); c++) { const e = G.ec[c], w = e && Pol.sanctionWeight(c); if (w && e.cal) e.cal /= 1 - 0.1 * w; }
  const gone = d.trade.filter(([a, b]) => Pol.sanctions(a, b) || Pol.sanctions(b, a)); if (!gone.length) return; d.trade = d.trade.filter(x => !gone.includes(x));
  const us = gone.filter(x => x.includes(G.player)).map(x => cname(x[0] === G.player ? x[1] : x[0])); logMsg(us.length ? `Trade deals under sanctions end: ours with ${us.join(', ')}` : 'Trade deals between countries with sanctions end', us.length ? 'bad' : 'info');
});
// after it: the ties that are left are taken off the history of each pair, so that no relation moves
saveStep('ties', () => { tiesOffBase(); Pol.markPartners(); });
saveStep('culprit', () => Pol.notUs());
