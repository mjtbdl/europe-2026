/* Europe 2026 — diplomacy, claims ladder, espionage, elections, world tension, AI diplomacy */
'use strict';

const LADDER = [
  { n: 'Voice concern', d: 'Statements about your kin abroad. Barely noticed.', days: 30, rel: -3, ten: 1 },
  { n: 'Demand rights', d: 'Demand language and minority rights for them.', days: 45, rel: -8, ten: 2 },
  { n: 'Fund groups and media', d: 'Pay local groups and media. Unrest rises in their hexes.', days: 60, rel: -10, ten: 3, unrest: 10 },
  { n: 'Push for autonomy', d: 'Back an autonomy movement. When this step is done you choose: demand a referendum, back a breakaway, or prepare to intervene.', days: 60, rel: -12, ten: 4, unrest: 15 },
  { n: 'Prepare to intervene', d: 'Gives you a reason for war over the claim for two years.', days: 30, rel: -15, ten: 6 },
];
const SPY_ACTS = {
  intel:    { n: 'Gather intelligence', d: 'See their army, its strength and their war plans.', net: 15, cost: 0.0001 },
  tech:     { n: 'Steal technology', d: 'Half of a technology they have and you lack.', net: 35, cost: 0.0002 },
  sabotage: { n: 'Sabotage industry', d: 'Their output falls in a region for six months.', net: 30, cost: 0.0002 },
  opp:      { n: 'Fund the opposition', d: 'Their opposition gains support; stability falls.', net: 25, cost: 0.0002 },
  rebels:   { n: 'Fund rebels', d: 'Unrest rises sharply in one of their regions.', net: 35, cost: 0.0003 },
  vote:     { n: 'Influence an election', d: 'Shift votes toward a party you choose.', net: 30, cost: 0.0003 },
  frame:    { n: 'Fabricate evidence', d: 'Blame them for the 2025 sabotage. If believed, the world turns on them and you get a reason for war.', net: 45, cost: 0.0004 },
  coup:     { n: 'Support a coup', d: 'Only works where their army is unhappy.', net: 60, cost: 0.0006 },
  probe:    { n: 'Investigate the 2025 sabotage', d: 'Progress toward finding out who did it.', net: 0, cost: 0.0001, self: true },
};
const INQUIRY = ['DEU', 'GBR', 'FRA', 'POL', 'SWE', 'FIN', 'NOR', 'NLD'];   // countries that investigate the 2025 sabotage by themselves
const MYSTERY_POOL = ['RUS', 'RUS', 'BLR', 'HUN', 'SRB', 'TUR', 'POL', 'GBR', 'FRA', 'DEU', 'AZE', 'GEO'];

// What stands between two countries and holds their relations up or down as long as it lasts, each once per pair
const TIES = { trade: ['Trade deal', 8], pact: ['Alliance or common pact', 10], aid: ['Aid', 8], guar: ['Guarantee', 10], sanc: ['Sanctions', -15] };
const tieLists = (d, f) => { for (const x of d.trade) f(x[0], x[1], 'trade'); for (const x of d.allies) f(x[0], x[1], 'pact'); for (const B of d.blocs) if (B.kind === 'defence') for (const a of B.members) for (const b of B.members) if (a < b) f(a, b, 'pact'); for (const x of d.aid) f(x.f, x.t, 'aid'); for (const x of d.guar) f(x[0], x[1], 'guar'); for (const x of d.sanc) f(x[0], x[1], 'sanc'); };
function ties(a, b) { const s = new Set(); tieLists(G.dip, (x, y, k) => { if ((x === a && y === b) || (x === b && y === a)) s.add(k); }); return Object.keys(TIES).filter(k => s.has(k)); }
// the same for all pairs at once: a * 128 + b with a < b -> points
function allTies() { const s = new Set(), m = new Map(); tieLists(G.dip, (a, b, k) => { const i = a < b ? a * 128 + b : b * 128 + a, q = i + k; if (a === b || s.has(q)) return; s.add(q); m.set(i, (m.get(i) || 0) + TIES[k][1]); }); return m; }
// the history of two countries is what is left without their ties: once, when a game starts or an older save is loaded
function tiesOffBase() { for (const [i, v] of allTies()) { const a = i >> 7, b = i & 127; G.dip.base[i] -= v; G.dip.base[b * 128 + a] -= v; } }

const monthOn = n => { const t = dateOf(G.day); return Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1) - Date.UTC(START.y, START.m, START.d)) / 864e5); };   // the day of the next 1st, or of the one n months away
function tense(v) { G.dip.tension = Math.max(0, Math.min(100, G.dip.tension + v)); }

const Pol = {
  init() {
    const n = 128;
    G.dip = { rel: new Int16Array(n * n), base: new Int16Array(n * n), allies: [], nap: [], guar: [], sanc: [], aid: [], trade: [], blocs: [], tension: 45,
      claims: [], cb: [], spy: [], improve: [], mystery: null, lastAIWar: -150, gap: 0.75 + 0.75 * seedShare((G.seed0 ?? G.seed) + 17), decl: {}, recog: [], straits: [], once: {}, intel: {}, why: {} };
    for (const k in M.W.rel) { const [a, b] = k.split(',').map(Number); this.setBase(a, b, M.W.rel[k]); }
    G.pol = []; G.so = G.so || [];
    for (let c = 0; c < NC(); c++) this.initCountry(c);
    // the mystery culprit is random in every save, but never the player
    G.dip.mystery = { culprit: this.drawCulprit(G.seed0 ?? G.seed), prog: {}, revealed: false, framed: [] };
    // aid to Ukraine continues from friendly countries (approximate; no USA or EU in this scenario)
    const ua = cidx('UKR');
    for (const a3 of ['DEU', 'GBR', 'POL', 'NLD', 'SWE', 'NOR', 'DNK', 'FIN', 'FRA', 'ITA', 'ESP', 'BEL', 'CZE', 'LTU', 'LVA', 'EST', 'PRT', 'IRL', 'AUT']) {
      const c = cidx(a3); if (c < 0) continue;
      G.dip.aid.push({ f: c, t: ua, amt: Econ.aid(c) });
      if (this.rel(c, ua) < 45) this.setBase(c, ua, 45);
    }
    // sanctions on Russia continue from most of its critics
    const ru = cidx('RUS');
    for (const a3 of ['DEU', 'GBR', 'POL', 'NLD', 'SWE', 'NOR', 'DNK', 'FIN', 'FRA', 'ITA', 'ESP', 'BEL', 'CZE', 'LTU', 'LVA', 'EST', 'PRT', 'IRL', 'AUT', 'ROU', 'CHE', 'UKR']) {
      const c = cidx(a3); if (c >= 0) G.dip.sanc.push([c, ru]);
    }
    // old partnerships that survive the collapse
    const pairs = [['RUS', 'BLR'], ['TUR', 'AZE'], ['TUR', 'CYN'], ['GRC', 'CYP'], ['RUS', 'ABK'], ['RUS', 'SOS'], ['RUS', 'PMR'], ['ALB', 'KOS']];
    for (const [a, b] of pairs) { const x = cidx(a), y = cidx(b); if (x >= 0 && y >= 0) G.dip.allies.push([x, y]); }
    G.dip.blocs.push({ id: 1, name: 'Nordic Defence Cooperation', kind: 'defence', members: ['SWE', 'NOR', 'DNK', 'FIN', 'ISL'].map(cidx).filter(x => x >= 0) });
    G.dip.blocs.push({ id: 2, name: 'Baltic Defence Pact', kind: 'defence', members: ['LTU', 'LVA', 'EST', 'POL'].map(cidx).filter(x => x >= 0) });
    this.markPartners(); tiesOffBase();
    this.recompute();
  },
  drawCulprit(n) { const pool = MYSTERY_POOL.map(cidx).filter(x => x >= 0 && x !== G.player); return pool[Math.floor(seedShare(n) * pool.length)]; },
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
    const real = PARTY_LEADERS[w.a3] || {};
    parties.forEach((x, i) => { if (x.n !== 'Others') x.ln = real[x.n] ?? (i === lead ? p.leader[1] : ''); });   // '': nobody known, no name on the screen
    G.pol[c] = { gov: w.gov || 'dem', parties, lead, leader: { t: p.leader[0], n: p.leader[1] }, next, susp, term: (TERM[w.a3] || 4), legit: 60, note: p.note || '', campaign: null };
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
    return G.dip.blocs.some(B => B.kind === 'defence' && B.members.includes(a) && B.members.includes(b));
  },
  defenders(t) {   // who comes to t's help when attacked
    const out = new Set();
    for (const [a, b] of G.dip.allies) { if (a === t) out.add(b); if (b === t) out.add(a); }
    for (const B of G.dip.blocs) if (B.kind === 'defence' && B.members.includes(t)) for (const m of B.members) if (m !== t) out.add(m);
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
  // Output −10% times this at once, growth −3 points, raw materials −40%, trade balance −60%. more: as if this country took part too
  sanctionWeight(c, more = -1) {
    let w = 0, nb = null; const tot = this.europeGDP || 1, add = a => { if (G.ec[a]) w += G.ec[a].gdp / tot * ((nb = nb || this.neighbours(c)).includes(a) ? 4 : 1.5); };
    for (const [a, b] of G.dip.sanc) if (b === c) add(a);
    if (more >= 0 && !this.sanctions(more, c)) add(more);
    if (G.dip.straits.includes(c) && ['RUS', 'UKR', 'ROU', 'BGR', 'GEO', 'ABK'].includes(M.countries[c].a3)) w += 0.375;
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
  sanctionText(a, b, w0 = this.sanctionWeight(b), w1 = this.sanctionWeight(b, a), deal = this.hasTrade(a, b)) {
    const n = v => (v >= 0.95 ? Math.round(v) : v.toFixed(1)), us = b === G.player ? 'Our' : 'Their', o = this.sanctionLoss(b, w0, w1);
    return `${o < 0.05 ? `${us} output hardly changes` : `${us} output −${n(o)}%, growth −${((w1 - w0) * 3).toFixed(1)} points a year`}${deal ? `. ${a === G.player || b === G.player ? 'Our' : 'Their'} trade deal ends` : ''}`;
  },
  // every new sanction of a on b goes through here: the trade deal between the two ends, and investments stop. Returns what it does, in words
  // G.dip.sanc: [who, on whom, since, 1 when it is an answer]; without a day it is older than the game. why: for the Journal
  sanction(a, b, why = '', answer = 0) {
    const d = G.dip; if (a === b || a < 0 || b < 0 || this.sanctions(a, b)) return ''; const w0 = this.sanctionWeight(b), deal = this.hasTrade(a, b);
    d.sanc.push(answer ? [a, b, G.day, 1] : [a, b, G.day]); d.trade = d.trade.filter(x => !((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)));
    if (G.ops) G.ops = G.ops.filter(o => { const x = o.k === 'finvest' && ((o.c === a && o.t === b) || (o.c === b && o.t === a)); if (x && o.c === G.player) logMsg(`The sanctions stop our investment in ${cname(o.t)}`, 'bad'); return !x; });
    const w1 = this.sanctionWeight(b); if (a !== G.player && !answer) (d.hit = d.hit || []).push([a, w1 - w0, deal ? 1 : 0, b, why]);
    return `Sanctions on ${cname(b)} are in force. ${this.sanctionText(a, b, w0, w1, deal)}`;
  },
  // the player's sanctions come into force: relations, what they cost the other side, and a report. Returns the text
  sanctionNow(a, b) {
    const us = a === G.player, r0 = this.rel(a, b), w0 = this.sanctionWeight(b), n0 = us ? Econ.nextGdp(b) : 0, deal = this.hasTrade(a, b), t = this.sanction(a, b) || `Sanctions on ${cname(b)} are in force`, w1 = this.sanctionWeight(b), e = G.ec[b]; this.addRel(a, b, -15, 0, 'Sanctions');
    if (us) Res.done(`Sanctions on ${cname(b)} in force`, null, null, 'rel:' + b, { h: M.countries[b].cap, c: b, l: [{ k: 'rel:' + b, from: r0, to: this.rel(a, b) }, ...(deal ? [{ k: 't', n: 'Our trade deal', from: 'yes', to: 'ended', g: -1 }] : [])],
      w: [{ t: `by ${dateStr(monthOn(1))}, about`, l: [{ k: 'gdp', n: 'Their output', from: e.gdp, to: e.gdp + Econ.nextGdp(b) - n0, g: 1 }, { k: 'growth', n: 'Their growth', from: e.trend ?? 0, to: (e.trend ?? 0) - (w1 - w0) * 3, g: 1 }] }] });
    return t;
  },
  // sanctions of a on b end. Returns what it means for b, in words
  unsanction(a, b) {
    const d = G.dip, w0 = this.sanctionWeight(b); if (!this.sanctions(a, b)) return ''; const n0 = a === G.player ? Econ.nextGdp(b) : 0; d.sanc = d.sanc.filter(s => !(s[0] === a && s[1] === b)); this.addRel(a, b, 5, 0, 'Sanctions lifted');
    if (a === G.player) Res.done(`Sanctions on ${cname(b)} lifted`, null, null, 'rel:' + b, { l: [], w: [{ t: `by ${dateStr(monthOn(1))}, about`, l: [{ k: 'gdp', n: 'Their output', from: G.ec[b].gdp, to: G.ec[b].gdp + Econ.nextGdp(b) - n0, g: 0 }] }] });
    const v = this.sanctionLoss(b, this.sanctionWeight(b), w0), us = b === G.player ? 'Our' : 'Their'; return v < 0.05 ? `${us} output hardly changes` : `${us} output +${v >= 0.95 ? Math.round(v) : v.toFixed(1)}%`;
  },
  // Computer countries lift their sanctions: when b has waged no war of aggression for a year and they do not dislike it any more; when the
  // quarrel costs them more than 2% of their output and b is no danger to them; and their answer to sanctions ends with those sanctions
  // our reasons for war: a word two months before one runs out, and a report when it is gone
  reasons() {
    const P = G.player; for (const x of G.dip.cb) {
      if (x.c !== P || !G.ec[x.t] || G.dip.claims.some(k => k.c === P && k.t === x.t && k.step >= LADDER.length) || G.dip.cb.some(y => y !== x && y.c === P && y.t === x.t && y.until > x.until)) continue;
      if (x.until <= G.day) Res.done(`Reason for war on ${cname(x.t)} is over`, null, null, 't', { c: x.t, h: M.countries[x.t].cap, bad: true, l: [{ k: 't', n: 'Reason for war', from: 'yes', to: 'no', g: -1 }], note: 'A war now would be a war without a reason.' });
      else if (x.until - G.day <= 60 && !x.said) { x.said = 1; logMsg(`Our reason for war on ${cname(x.t)} ends on ${dateStr(x.until)}`, 'info', M.countries[x.t].cap); }
    }
  },
  EASE: { days: 365, rel: -25, cost: 0.02 },
  sanctionCost(a, b) { const s = G.dip.sanc, w = this.sanctionWeight(a); if (!this.sanctions(b, a)) return 0; G.dip.sanc = s.filter(x => !(x[0] === b && x[1] === a)); const v = (w - this.sanctionWeight(a)) * 0.1; G.dip.sanc = s; return v; },   // what the sanctions of b cost a, as a share of output
  danger(a, b) { const f = World2.flash(a, b); return !!(f && f.heat >= 60) || !!Mass.find(b, a) || (this.neighbours(a).includes(b) && this.seenPower(a, b) > this.power(a)); },
  // why a would lift its sanctions on b today: 'answer', 'year', 'cost' or ''
  easeWhy(a, b) {
    const s = G.dip.sanc.find(x => x[0] === a && x[1] === b), E = this.EASE, calm = (G.dip.calm || {})[b]; if (!s || atWar(a, b)) return ''; if (s[3] && !this.sanctions(b, a)) return 'answer';
    if (calm != null && G.day - Math.max(calm, s[2] ?? -E.days) >= E.days && this.rel(a, b) > E.rel) return 'year';
    return this.sanctionCost(a, b) > E.cost && !this.danger(a, b) ? 'cost' : '';
  },
  ease() {
    const d = G.dip, P = G.player, hit = new Set(d.sanc.map(s => s[1])), calm = d.calm = d.calm || {};
    // since when each country under sanctions wages no war that it began
    for (const c in calm) if (!hit.has(+c)) delete calm[c]; for (const c of hit) if (Will.wars(c).some(w => ['attack', 'claim'].includes(Will.role(w, c).k))) delete calm[c]; else calm[c] ??= G.day;
    const by = new Map(); for (const [a, b] of [...d.sanc]) { if (a === P || !G.ec[a]) continue; const y = this.easeWhy(a, b); if (y) { const k = b + y; if (!by.has(k)) by.set(k, { b, y, l: [] }); by.get(k).l.push(a); } }
    for (const { b, y, l } of by.values()) {
      const w0 = this.sanctionWeight(b); for (const a of l) this.unsanction(a, b); const v = this.sanctionLoss(b, this.sanctionWeight(b), w0); l.sort((x, z) => G.ec[z].gdp - G.ec[x].gdp);
      const n = l.length, us = b === P, many = n > 1, why = y === 'year' ? `${us ? 'We have' : `${cname(b)} has`} waged no war of aggression for a year` : y === 'answer' ? `${many ? 'They' : 'It'} only answered ${us ? 'ours' : `those of ${cname(b)}`}, which are over` : `The quarrel cost ${many ? 'them' : 'it'} more than ${this.EASE.cost * 100}% of ${many ? 'their' : 'its'} output, and ${us ? 'we are' : `${cname(b)} is`} no danger to ${many ? 'them' : 'it'}`;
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
    for (const B of G.dip.blocs) if (B.kind === 'union' && B.members.includes(c)) { let g = 0; for (const m of B.members) g += G.ec[m] ? G.ec[m].gdp : 0; b = Math.max(b, 0.01 + 0.015 * Math.min(1, g / (this.europeGDP || 1) * 2)); }
    const dem = k => G.pol[k] && G.pol[k].gov === 'dem'; for (const [a, x] of G.dip.trade) if (a === c || x === c) b += dem(a) && dem(x) ? 0.006 : 0.004;
    return Math.min(0.04, b);
  },
  recompute() {
    let t = 0; for (let c = 0; c < NC(); c++) t += G.ec[c] ? G.ec[c].gdp : 0; this.europeGDP = t;
    for (const e of G.ec) if (e) e.aidIn = 0;
    for (const a of G.dip.aid) if (G.ec[a.t]) G.ec[a.t].aidIn += a.amt;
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
    return null;
  },
  // why a goes to war with b, in a few words, for the news
  warWhy(a, b, cb = this.hasCB(a, b)) {
    if (cb && cb.ally != null) return `it helps ${cname(cb.ally)}`; if (cb && cb.via != null && G.ec[cb.via]) return `${cname(b)} let the brigades of ${cname(cb.via)} attack from its land`;
    const B = G.dip.blocs.find(x => x.vs === b && x.members.includes(a)); if (B) return `the ${B.name} strikes first`;
    if ((G.dip.frozen || []).some(f => f.p === a && f.b === b)) return 'it wants the land of the breakaway state back';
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
  pactWar(c) {
    const P = G.player, L = [].concat(c).filter(k => k !== P), out = [];
    for (const k of L) { const e = enemiesOf(k).filter(x => x !== P && !['rebel', 'civil'].includes(M.countries[x].kind)); if (e.length) out.push(`${cname(k)} is at war with ${e.slice(0, 2).map(cname).join(' and ')}${e.length > 2 ? ` and ${e.length - 2} more` : ''}. The pact does not make us fight in this war. Only if somebody new attacks ${cname(k)} are we asked to join`); }
    const mine = enemiesOf(P).filter(x => !['rebel', 'civil'].includes(M.countries[x].kind)); if (mine.length) out.push(`${L.length === 1 ? `${cname(L[0])} does` : 'They do'} not have to join our war with ${cname(mine[0])}. The pact counts for the next attack on us`);
    return out.length ? out.slice(0, 2).join('. ') + '.' : '';
  },
  ours: t => t.replace(/^its /, 'our ').replace(/^it helps/, 'we help').replace(/^it wants/, 'we want'),   // a reason for war of ours: "our claim on Kardzhali"
  declare(a, b, opts = {}) {
    const n0 = G.dip.sanc.filter(s => s[1] === a).length;
    const cb = this.hasCB(a, b), why = this.warWhy(a, b, cb), us = a === G.player || b === G.player;
    const nap = this.nap(a, b);
    declareWar(a, b, ''); if (us) Snd.play('war');
    News.tell('war', [a, b], a === G.player ? `We declare war on ${cname(b)}` : `${cname(a)} declares war on ${b === G.player ? 'us' : cname(b)}. Reason: ${why}`, M.countries[b].cap, { quiet: true, k: us ? 'bad' : 'info' });
    const w = findWar(a, b); if (w) { if (us) w.why = why; w.cb = cb ? cb.region : -1; w.cbo = cb ? { scope: cb.scope || 'region', dist: cb.dist, region: cb.region } : null; w.attacker = a; }
    if (nap) { this.addRel(a, b, -50, -20); this.allAddRel(a, -15); G.dip.nap = G.dip.nap.filter(x => x !== nap); logMsg(`${cname(a)} broke its non-aggression pact with ${cname(b)}`, 'bad'); }
    if (cb) { this.allAddRel(a, -8, null, 'War'); G.dip.tension = Math.min(100, G.dip.tension + 5); }
    else { this.allAddRel(a, -25, k => k !== b, 'War without a reason'); this.addRel(a, b, -40, -20, 'War'); G.dip.tension = Math.min(100, G.dip.tension + 12); if (G.pol[a]) G.pol[a].legit = Math.max(0, G.pol[a].legit - 10); }
    for (const k of this.defenders(a)) if (!this.defenders(b).includes(k)) this.addRel(a, k, -10);
    if (G.so) { G.so[b].warSup = Math.min(100, G.so[b].warSup + 30); G.so[a].warSup += cb ? 10 : -10; }
    G.dip.decl[a] = G.day;
    // democracies sanction unprovoked aggression
    if (!cb) for (let k = 0; k < NC(); k++) {
      if (k === a || k === G.player || !G.ec[k]) continue;
      if (G.pol[k].gov === 'dem' && this.rel(k, b) > 20 && this.rel(k, a) < 30 && rnd() < 0.6 && !this.sanctions(k, a)) this.sanction(k, a, `a war on ${cname(b)} without a reason`);
    }
    // an ally that starts a war asks the player to join
    if (a !== G.player && b !== G.player && this.allied(G.player, a) && !atWar(G.player, b) && typeof UI !== 'undefined' && G.day > 1) {
      const P = G.player;
      UI.eventCard({ kind: 'war', title: `${cname(a)} asks for help`, hex: M.countries[b].cap, text: `Our ally ${cname(a)} has gone to war with ${cname(b)} and asks us to stand with it. The alliance does not force us: it only binds us if ${cname(a)} is attacked.`,
        options: [{ label: 'Join the war', effect: `War on ${cname(b)}. Joining an ally counts as a reason for war. Relations with ${cname(a)} +15.`, fn: () => { this.declare(P, b); this.addRel(P, a, 15); } },
          { label: 'Send aid and volunteers', effect: `Aid of ${money(Econ.aid(P))} a year and a volunteer brigade. Relations with ${cname(a)} +8, with ${cname(b)} −25.`, fn: () => { if (!G.dip.aid.some(x => x.f === P && x.t === a)) G.dip.aid.push({ f: P, t: a, amt: Econ.aid(P) }); if (G.cs[P].mp >= 3000) { G.cs[P].mp -= 3000; Ops.start({ k: 'volunteers', c: P, t: a, foe: b, days: 21 }); } this.addRel(P, a, 8); } },
          { label: 'Stay out', effect: `Relations with ${cname(a)} −8.`, fn: () => this.addRel(P, a, -8) }] });
    }
    // the victim's allies join
    const join = []; for (const d of this.defenders(b)) {
      if (d === a || atWar(d, a)) continue;
      if (d === G.player) {
        UI.eventCard({ kind: 'war', title: `${cname(b)} calls for help`, text: `${cname(a)} has attacked ${cname(b)}, your ally. Will you honour the alliance and join the war?`,
          options: [{ label: 'Join the war', effect: `You declare war on ${cname(a)}.`, fn: () => { if (typeof Peace !== 'undefined') Peace.endTruce(d, a); declareWar(d, a); this.addRel(d, b, 15); } },
            { label: 'Stay out', effect: `Relations with ${cname(b)} collapse and the alliance ends.`, fn: () => { this.addRel(d, b, -45, -20); this.breakAlliance(d, b); } }], hex: M.countries[b].cap });
      } else if ((this.rel(d, b) >= 20 || this.allied(d, b)) && (M.countries[d].hexes >= 8 || this.allied(d, b))) {
        Peace.endTruce(d, a);   // standing by an attacked ally breaks no word
        join.push([d, this.allied(d, b)]); declareWar(d, a, '');
      }
    }
    if (join.length) { const n = join.length > 1, B = b === G.player ? 'us' : cname(b), all = v => join.every(x => x[1] === v); this.joined(join.map(x => x[0]), a, all(true) ? `${n ? 'their alliances' : 'its alliance'} with ${B}` : all(false) ? `${n ? 'their guarantees' : 'its guarantee'} for ${B}` : `their promises to ${B}`, b); }
    // what our own war costs us abroad. The price in output (sanctions, tourism, trade) the screen finds itself (Act.sum)
    if (a === G.player) { const n1 = G.dip.sanc.filter(s => s[1] === a).length; Res.done(`War on ${cname(b)}`, null, null, 'wars', { l: n1 > n0 ? [{ k: 't', n: 'Sanctions on us', from: String(n0), to: String(n1), g: -1 }] : [], note: cb ? `Reason: ${this.ours(why)}.` : 'Most countries see no reason for this war.' }); }
    if (b === G.player) { UI.eventCard({ kind: 'war', title: `${cname(a)} declares war`, text: `${cname(a)} has declared war on you${cb ? ', claiming to protect its people in ' + (cb.scope === 'district' ? ((M.districts[cb.dist] || { n: 'a' }).n + ' district') : cb.scope === 'country' ? 'our country' : (M.regions[cb.region] || { n: 'your land' }).n) : ' without any justification'}. Reason: ${why}. Its brigades are moving.`, options: [{ label: 'To arms', effect: 'Your people rally: war support rises.', fn: () => { } }], hex: M.countries[b].cap }); UI.autoPause('war'); }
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
    if (!r.ok) { this.addRel(from, to, -2); return r; }
    if (kind === 'alliance') G.dip.allies.push([from, to]);
    if (kind === 'nap') G.dip.nap.push([from, to, G.day + 365 * 5]);
    if (kind === 'trade') G.dip.trade.push([from, to]);
    if (kind === 'join') { if (bloc && !bloc.members.includes(to)) bloc.members.push(to); if (this.newPartner(from, to)) this.addRel(from, to, 15, 0, bloc ? `Partners in ${bloc.name}` : 'Partners'); }
    else this.addRel(from, to, kind === 'trade' ? 13 : 5, 0, { trade: 'Trade deal signed', alliance: 'Alliance signed', nap: 'Pact signed' }[kind]);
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
  // insults: one a month to the same country, and three a month in all please the nationalists. The pause of each country counts them
  INSULT: { again: 30, most: 3, nat: 4 },
  insults() { return Object.keys(G.cool || {}).filter(k => k.startsWith('insult:') && G.cool[k] > G.day).length; },
  insult(a, t) { const g = G.so[a].grp, I = this.INSULT; if (this.insults() < I.most) g[5] = Math.min(100, g[5] + I.nat); this.addRel(a, t, -25, 0, 'Insult'); tense(3); Ops.setCool('insult:' + t, I.again); },
  // why a button on the page of country t cannot be used, or ''. act: the name of the button; x: a bloc for 'join', a kind for 'found'
  blocked(act, t, x) {
    const P = G.player, d = G.dip, war = atWar(P, t), op = k => (G.ops || []).find(o => o.k === k && o.c === P && o.t === t), num = v => (v < 0 ? '−' + -v : v);
    if (act === 'found') return this.canFound(P, x);
    if (war && !['peace', 'war', 'act', 'fund'].includes(act)) return 'We are at war with them';
    if (['trade', 'nap', 'alliance', 'join', 'pass'].includes(act)) { const e = op('envoy'); if (e) return `Our envoy is there already. Answer in ${daysTxt(Ops.left(e))}`; if (act === 'join' && x && x.members.includes(t)) return 'They are a member'; if (act === 'trade' && this.hasTrade(P, t)) return 'We have a trade deal'; return ''; }
    if (act === 'improve') { if (d.improve.some(i => i.a === P && i.b === t)) return 'Our diplomats work there already'; return d.improve.filter(i => i.a === P).length >= 3 ? 'Our diplomats work in three countries. Wait until one of them is done' : ''; }
    if (act === 'guarantee') return d.guar.some(g => g[0] === P && g[1] === t) ? '' : this.guarNo(P, t);
    if (act === 'aid') return !d.aid.some(a => a.f === P && a.t === t) && this.rel(P, t) + TIES.aid[1] <= 10 ? `They take aid only from countries they do not dislike: relations of 3 or more (now ${num(this.rel(P, t))})` : '';
    if (act === 'sanction') { const o = op('sanc'); return o ? `They take effect in ${daysTxt(Ops.left(o))}` : ''; }
    if (act === 'insult') { const n = Ops.cool('insult:' + t); return n ? `One insult a month to the same country. Possible again in ${n} day${n === 1 ? '' : 's'}` : ''; }
    if (act === 'finvest') { const o = op('finvest'); return o ? `We invest there already: ${daysTxt(Ops.left(o))} left` : this.sanctions(P, t) || this.sanctions(t, P) ? 'Not while sanctions are in force' : ''; }
    if (act === 'claim') { const n = Ops.cool('claim:' + P + ':' + t); return n ? `A vote went against us. A new claim is possible in ${daysTxt(n)}` : ''; }
    if (act === 'war') return this.canDeclare(P, t) || '';
    if (act === 'peace') { const o = op('peace'); return o ? `Talks are under way. An answer in ${daysTxt(Ops.left(o))}` : war ? '' : 'We are not at war with them'; }
    if (act === 'fund') return this.fundBlocked(P, t);
    if (act === 'act') return this.spyPlan(P, t, x).why || '';
    return '';
  },
  // a promise to defend somebody is for friends and for countries in danger, and nobody believes more than a few of them
  GUAR: { most: 5, rel: 25, hot: 60 },
  guarNo(c, t) {
    const L = this.GUAR, n = G.dip.guar.filter(g => g[0] === c).length, r = this.rel(c, t); if (n >= L.most) return `We guarantee ${n} countries already, ${L.most} is the most. Withdraw one first`;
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
    const nat = natCul(c); const out = new Map();
    for (const h of landLists('owner').l[t] || []) {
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
    this.addRel(t, cl.c, 3); if (G.so) G.so[t].grp[5] -= 8, G.so[t].grp[7] += 8;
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
    const ch = A.self ? 1 : Math.max(0.05, Math.min(0.95, 0.45 + net / 200 - tci * 0.3));
    const risk = A.self ? 0 : Math.max(0.03, Math.min(0.9, (1 - net / 100) * 0.4 + tci * 0.35));
    const cost = Math.max(0.01, e.gdp * A.cost);
    const busy = Ops.find(o => o.k === 'spy' && o.c === c && o.t === t);
    let why = '';
    if (busy) why = `${busy.a === 'probe' ? 'The investigation' : SPY_ACTS[busy.a].n} is under way: ${daysTxt(Ops.left(busy))} left`;
    else if (!A.self && net < A.net) why = `Needs a network of ${A.net} (now ${Math.round(net)})`;
    else if (c === G.player) why = this.spyVain(c, t, kind);
    return { ok: !why, why, ch, risk, cost, days: SPY_DAYS[kind], net };
  },
  loot(c, t) { const own = G.ec[c].tech; return G.ec[t].tech.filter(x => !own.includes(x) && Econ.available(c, TECHI[x])); },   // technologies of t that c could use now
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
    if (!SPY_ACTS[kind].self) G.dip.spy[c].net[t] = p.net - SPY_ACTS[kind].net * 0.6;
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
      if (kind === 'tech') { const theirs = this.loot(c, t); if (theirs.length) { const id = theirs[0]; if (e.research === id) e.rp += TECHI[id].cost * 0.5; else e.rpBank = (e.rpBank || 0) + TECHI[id].cost * 0.5; msg = `Agents stole half the research for ${TECHI[id].n} from ${cname(t)}`; } else { vain = true; msg = `${cname(t)} had no technology worth stealing`; } }
      if (kind === 'sabotage') { const r = arg ?? M.region[M.countries[t].cap]; hex = M.playable.find(h => M.region[h] === r) ?? -1; Timed.add('sabotage', t, -0.15, 182, { r }); msg = `Sabotage in ${M.regions[r].n} (${cname(t)}): factories and rail yards burned, output there −15% until ${dateStr(G.day + 182)}`; }
      if (kind === 'opp') { const p = G.pol[t]; for (const x of p.parties) x.s += x.g ? -2.5 : 1.5; this.normalise(t); if (G.so) stab(t, -5); msg = `${cname(t)}'s opposition gains ground and its stability falls`; }
      if (kind === 'rebels') { const r = arg ?? M.region[M.countries[t].cap]; if (G.so[t]) (G.so[t].funded = G.so[t].funded || {})[r] = { by: c, until: G.day + 540 }; for (const h of M.playable) if (M.region[h] === r && G.unrest) { G.unrest[h] = Math.min(100, G.unrest[h] + 25); if (hex < 0) hex = h; } msg = `Armed groups we fund are active in ${M.regions[r].n} (${cname(t)}): unrest rises sharply`; }
      if (kind === 'vote') { const p = G.pol[t]; const k = arg ?? 0; if (p.parties[k]) { Parties.lift(p, p.parties[k], 5); if (!caught) this.secretHelp(c, t, p.parties[k].n); } msg = `Votes in ${cname(t)} shift toward ${p.parties[k] ? p.parties[k].n : 'your choice'} (+5 points)`; }
      if (kind === 'frame') { const m = G.dip.mystery; m.framed.push({ by: c, t, d: G.day }); this.allAddRel(t, -20, k => k !== c); G.dip.cb.push({ c, t, region: -1, until: G.day + 365 }); msg = `The fake evidence worked: Europe now suspects ${cname(t)} of the 2025 sabotage, and you have a reason for war on them for a year`; }
      if (kind === 'coup') { if (this.plotters(t)) { const was = G.pol[t].leader; Soc.coup(t, true); vain = G.pol[t].leader === was; msg = vain ? `The coup in ${cname(t)} was put down` : `The army takes power in ${cname(t)}`; } else { vain = true; msg = `The army of ${cname(t)} stayed loyal; the coup never started`; } }
      if (kind === 'probe') { const m = G.dip.mystery; m.prog[c] = (m.prog[c] || 0) + this.probeGain(c); msg = `Investigation of the 2025 sabotage: ${Math.min(100, Math.round(m.prog[c]))}%`; if (m.prog[c] >= 100) this.reveal(c); }
    } else msg = kind === 'probe' ? 'The investigation found nothing new this time' : `${A.n} in ${cname(t)} failed`;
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
          options: [{ label: 'Deny everything', effect: `Relations with ${cname(t)} fall another 15.`, fn: () => this.addRel(c, t, -15) },
            { label: 'Apologise and trade prisoners', effect: 'Relations recover a little; legitimacy −4, nationalists unhappy.', fn: () => { this.addRel(c, t, 8); G.pol[c].legit -= 4; grp(c, 5, -6); } }] });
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
    if (o.a === 'tech') l.push({ k: 'research', n: 'Research points', v: G.ec[P].rp + (G.ec[P].rpBank || 0), g: 1 });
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
      if (now && now.n === x.p && was !== x.p) { if (!(G.puppet && G.puppet[t]) && (G.client = G.client || {})[t] !== x.c) { G.client[t] = x.c; this.addRel(x.c, t, 25, 15, `We helped ${x.p}`); } m = `Our secret help worked: ${x.p} got ${got} and leads ${cname(t)}. Its government is friendly to us`; }
      else if (now && now.n === x.p) { this.addRel(x.c, t, 5, 0, `We helped ${x.p}`); m = `${x.p} got ${got} and stays in power in ${cname(t)}. It led before our help: relations +5, no friendly government`; }
      else { m = `${x.p} got ${got} in ${cname(t)} and did not win. Our help ends`; k = 'bad'; }
      if (x.c === G.player) { UI.notify(m, k, M.countries[t].cap); logMsg(m, k, M.countries[t].cap); }
    }
  },
  secretText(c, t) { const x = (G.secret || []).find(y => y.c === c && y.t === t), n = x && G.pol[t].next; return !x ? '' : n >= G.day && n <= x.until ? `${x.p}: helped in secret until the vote in ${dateStr(n).replace(/^\d+ /, '')}` : `${x.p}: helped in secret until ${dateStr(x.until)}`; },
  /* ------------------------------------------------ the race for the truth about 2025 */
  probeGain(c) { return 8 + Math.sqrt(G.ec[c].gdp) * 0.15; },   // points of one finished investigation, the same for everybody
  // which foreign country is ahead, to the nearest 10: { c, v }, or null
  probeLead() { const m = G.dip.mystery; let b = null; for (const a3 of INQUIRY) { const c = cidx(a3), v = m.prog[c] || 0; if (c >= 0 && c !== G.player && v > 0 && (!b || v > b.v)) b = { c, v }; } return b && { c: b.c, v: Math.min(90, Math.max(10, Math.round(b.v / 10) * 10)) }; },
  probeText() { const l = this.probeLead(); return l ? `Others: ${cname(l.c)} leads with about ${l.v}%` : 'Others: nobody has found anything yet'; },
  // each investigating country finishes one investigation in ten months on average. The guilty one only pretends: it stops at 60
  inquiry() {
    const m = G.dip.mystery; if (m.revealed) return; const at = v => INQUIRY.some(a3 => { const c = cidx(a3); return c >= 0 && c !== G.player && (m.prog[c] || 0) >= v; }), was = [at(50), at(80)];
    for (const a3 of INQUIRY) {
      const c = cidx(a3); if (c < 0 || c === G.player || !G.ec[c]) continue; if (rnd() < 0.1) m.prog[c] = (m.prog[c] || 0) + this.probeGain(c);
      if (c === m.culprit) m.prog[c] = Math.min(60, m.prog[c] || 0); else if (m.prog[c] >= 100) return this.reveal(c);
    }
    const i = !was[1] && at(80) ? 1 : !was[0] && at(50) ? 0 : -1, l = this.probeLead(); if (i < 0 || !l) return;
    const t = `${cname(l.c)} is ${i ? 'close to' : 'halfway to'} the truth about 2025: about ${l.v}%. We are at ${Math.min(99, Math.round(m.prog[G.player] || 0))}%`; News.tell('probe', [l.c], t, M.countries[l.c].cap, { k: i ? 'bad' : 'info' });
  },
  // an AI government answers a hostile act from the player
  retort(t, by, why) {
    if (!G.ec[t] || atWar(t, by)) return; const P = G.player, r0 = this.rel(t, by), g0 = G.ec[by].gdp, w0 = this.sanctionWeight(by), n0 = by === P ? Econ.nextGdp(by) : 0;
    const big = G.ec[t].gdp > G.ec[by].gdp * 0.5;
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
    const hit = ['SWE', 'FIN', 'DNK', 'NOR', 'DEU', 'POL', 'EST', 'LVA', 'LTU', 'NLD', 'GBR'].map(cidx);
    for (let k = 0; k < NC(); k++) if (k !== cu) this.addRel(cu, k, hit.includes(k) ? -50 : -30, hit.includes(k) ? -30 : -15);
    G.dip.tension = Math.min(100, G.dip.tension + 15);
    for (const f of m.framed) if (f.t !== cu) { this.allAddRel(f.by, -25); this.addRel(f.t, f.by, -30); }
    for (const k of hit) if (k >= 0 && k !== cu && k !== G.player && rnd() < 0.7) this.sanction(k, cu, 'the sabotage of 2025');
    const text = `${cname(by)} has proven that ${cname(cu)} was behind the 2025 sabotage of undersea cables and pipelines.`;
    // our own case, or we are the accused: always a card. Found by others: the big news of the month
    if (by !== G.player && cu !== G.player) { News.tell('truth', [by, cu], text, M.countries[cu].cap, { card: { title: 'The truth about the sabotage', text: text + ' Countries hit by the attacks demand consequences.', effect: `Relations with ${cname(cu)} fall sharply across Europe; world tension rises.` } }); return; }
    logMsg(text, 'info');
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
    if (p.susp && M.countries[c].a3 === 'UKR' && !enemiesOf(c).length) { p.susp = false; p.next = G.day + 180; }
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
      const fam = this.fam(c), gov = G.pol[c].gov;
      // alliances with friends facing the same enemy
      if (rnd() < 0.05) for (let k = 0; k < NC(); k++) {
        if (k === c || k === P || this.allied(c, k)) continue;
        if (this.rel(c, k) >= 60 && this.wouldAccept(c, k, 'alliance').ok && rnd() < 0.3) { const foe = this.common(c, k); d.allies.push([c, k]); News.tell('pact', [c, k], `${cname(c)} and ${cname(k)} form an alliance. Reason: ${foe >= 0 ? `both fear ${cname(foe)}` : `good relations, ${this.rel(c, k)}`}`, M.countries[c].cap, { to: Math.min(M.countries[c].hexes, M.countries[k].hexes) < 8 ? 'log' : undefined }); break; }
      }
      // aid to friends at war with someone they dislike
      for (const w of G.wars) for (const [side, foe] of [[w.a, w.b], [w.b, w.a]]) {
        if (side === c || foe === c || gov !== 'dem') continue;
        if (this.rel(c, side) >= 40 && this.rel(c, foe) <= -30 && !d.aid.some(a => a.f === c && a.t === side) && rnd() < 0.1) d.aid.push({ f: c, t: side, amt: Econ.aid(c) });
      }
      // claims ladder for nationalist governments with kin abroad
      if ((fam === 'nat' || gov === 'aut') && rnd() < 0.04 && !d.claims.some(x => x.c === c)) {
        if (M.countries[c].hexes > 25 && !M.countries[c].dyn) for (const t of this.neighbours(c)) { if (t >= NC() || t === c || this.rel(c, t) > 5 || this.allied(c, t)) continue; if (gov === 'dem' && G.pol[t] && G.pol[t].gov === 'dem' && !(typeof World2 !== 'undefined' && World2.flash(c, t)) && !(typeof Ambition !== 'undefined' && Ambition.targets(c).includes(t))) continue; const kr = this.kinRegions(c, t); if (kr.length && kr[0].share >= 30) { this.startClaim(c, t, kr[0].r); break; } }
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
