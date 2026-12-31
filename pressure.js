/* Europe 2026: pressure without a war, or before one (version 3.1): ultimatums and the crisis that follows, sanctions that others join, provoking a country
   until it strikes first, historians in the archives, and what to do with the truth about 2025.
   Everybody decides by a list [[text, points]], above zero means yes. The player reads the same list before he acts.
   All values: data/rules.json, "diplomacy". What they should lead to: design/values.md */
'use strict';

let CRISISV, JOINTV, PROVOKEV, ARCHV, TRUTHV;
fromData(({ rules: { diplomacy: R } }) => { ({ crisis: CRISISV, joint: JOINTV, provoke: PROVOKEV, archives: ARCHV, truth: TRUTHV } = R); });
const worst = L => (L.filter(x => x[1] < 0).sort((x, y) => x[1] - y[1])[0] || ['nothing'])[0], best1 = L => (L.filter(x => x[1] > 0).sort((x, y) => y[1] - x[1])[0] || ['nothing'])[0];

/* ---------------------------------------------------------------- a demand, "or we fight": about 40 days in which both sides look for supporters */
// G.dip.crisis: [{ id, a: who demands, b: from whom, B: things that b must give (deals.js), s: day it began, until, S: { country: 'a' or 'b' }, no: { country: 1 }: asked and refused }]
// G.dip.warned: { a * 256 + b: until this day a war of a on b is no surprise }. G.dip.threat: [{ a, b, until }]: refused, now a must act or look weak. G.dip.bluff: { country: empty threats }
const Crisis = {
  GATHER: [3, 8, 14, 21, 28, 35], calm: 0,
  list() { return G.dip.crisis || (G.dip.crisis = []); },
  find(a, b) { return this.list().find(x => x.a === a && x.b === b); },
  between(a, b) { return this.find(a, b) || this.find(b, a); },
  get(id) { return this.list().find(x => x.id === id); },
  // did k promise to stand with v against e?
  stands(k, v, e) { const l = G.dip.crisis; if (l) for (const x of l) if ((x.a === v && x.b === e && x.S[k] === 'a') || (x.b === v && x.a === e && x.S[k] === 'b')) return true; const s = G.dip.stood; return !!(s && s.some(x => x[0] === k && x[1] === v && x[2] === e && x[3] > G.day)); },
  // is a war of a on b no surprise? After a demand of some weeks, for an ally, against a state that broke away. A war that goes on remembers how it began
  fair(a, b) {
    const w = findWar(a, b); if (w) return !(w.sur && w.attacker === a); if (this.calm || ((G.dip.warned || {})[a * 256 + b] || 0) > G.day) return true; const x = this.between(a, b); if (x && G.day - x.s >= CRISISV.fair) return true;
    if ((G.dip.frozen || []).some(f => f.p === a && f.b === b) || Mass.find(b, a) && G.aiPlan && G.aiPlan[b] && G.aiPlan[b].t === a) return true; for (const y of G.wars) { const o = y.a === b ? y.b : y.b === b ? y.a : -1; if (o >= 0 && o !== a && !y.rebel && !y.civil && Pol.allied(a, o)) return true; } return !isState(a) || !isState(b);
  },
  // why a cannot make a demand on b, or ''
  blocked(a, b) { return atWar(a, b) ? 'We are at war with them' : Pol.allied(a, b) ? 'They are our ally' : truceOn(a, b) ? 'The truce holds: no threats until it ends' : this.between(a, b) ? 'A crisis between us goes on already' : (G.dip.threat || []).some(x => x.a === a && x.b === b) ? 'They refused our last demand. Act on it, or back down' : ''; },

  /* ------------------------------------------------ how b weighs the demand */
  odds(x) {   // the forecast of a war of a on b, with everybody who stands with a
    const o = Causes.odds(x.a, x.b); let more = 0; for (const k in x.S) if (x.S[k] === 'a' && !atWar(+k, x.b)) more += Causes.power(+k) * (1 - Causes.tied(+k)) * 0.8; const mine = o.mine + more; return { ...o, mine, more, ratio: mine / Math.max(1, o.theirs) };
  },
  why(x, B = x.B) {
    const V = CRISISV, { a, b } = x, A = cname(a), L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }; for (const it of B) Deal.worth(L, it, b, a, true); const r = this.odds(x).ratio, o = Causes.nerve(b);
    add(r >= 1 ? `${A} is stronger` : `${A} is weaker`, r >= 1 ? Math.min(75, (r - 1) * V.stronger) : -Math.min(75, (1 / Math.max(0.05, r) - 1) * V.weaker));
    if (Pol.neighbours(a).includes(b)) { const n = (Watch.count().get(a * 256 + b) || 0) / Math.max(3, Causes.brigades(b)); add(n > 0.05 ? `Brigades of ${A} at its border` : 'Nobody stands at its border: the threat looks empty', n > 0.05 ? Math.min(V.border, n * V.border) : -V.nobody); } else add(`${A} is far away`, -V.far);
    add(`Empty threats of ${A} before`, -this.bluff(a) * V.bluff); add('Who gives in once is asked again', -V.next); if (Pol.fam(b) === 'nat') add('Its government is too proud', -V.proud); add(o < 0.5 ? 'Its leader is careful' : 'Its leader takes risks', (0.5 - o) * V.nerve);
    add('It fights another war', Causes.tied(b, a) * V.busy); add('Its people are tired of war', G.cs[b].exh * 0.3); if (G.dip.claims.some(y => y.c === a && y.t === b && y.kind !== 'any') || Pol.hasCB(a, b)) add(`Others see why ${A} asks`, 5); add(`${cname(b)} was already in debt to ${A}`, Math.max(0, Fav.of(a, b)) * 0.2); return L;
  },
  bluff: a => (G.dip.bluff || {})[a] || 0,
  // half of the land, or money instead, when b would rather give that than fight. Things, or null
  counter(x) {
    const O = [], land = x.B.find(i => i.k === 'land'), g = G.ec[x.b].gdp; if (land && land.d.length > 1) O.push(x.B.map(i => (i === land ? { k: 'land', d: land.d.slice(0, Math.floor(land.d.length / 2)) } : i))); if (land || x.B.length > 1) { const rest = x.B.filter(i => i !== land && i.k !== 'money'); for (const s of [0.03, 0.015, 0.007]) O.push([...rest, { k: 'money', v: +(g * s).toPrecision(2), y: 0 }]); if (rest.length && land) O.push(rest); }
    for (const B of O) if (B.every(i => !Deal.no(i, x.b, x.a)) && Causes.sum(this.why(x, B)) > 0) return B; return null;
  },

  /* ------------------------------------------------ who stands with whom: k with s against e. The same sum as a call for help, and the one who threatens finds fewer friends */
  standWhy(k, x, side) {
    const s = side === 'a' ? x.a : x.b, e = side === 'a' ? x.b : x.a, L = Causes.helpWhy(k, s, e).filter(x => x[0] !== 'The attack came without a warning'), f = Fav.of(s, k), add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }; add('A promise may lead to war', -CRISISV.word); if (side === 'a') { add(`${cname(s)} is the one who threatens`, -CRISISV.attacker); const B = Causes.bound(k, s, e); if (B.ally || B.guar) add('Their alliance is there to defend', -CRISISV.defend); if (Pol.rel(k, e) > -15 && !Pol.neighbours(k).includes(e) && !Ambition.targets(k).includes(e)) add(`It has no quarrel with ${cname(e)}`, -CRISISV.quarrel); if (Pol.hasCB(s, e)) add('It has a reason that others accept', 10); }
    add(f > 0 ? `It owes ${cname(s)} favours` : `${cname(s)} owes it favours`, f * FAVV.counts); add(`${cname(s)} broke its word before`, -Trust.less(s) * 0.5); return L;
  },
  canStand(k, x) { return isState(k) && k !== x.a && k !== x.b && !x.S[k] && !!Causes.brigades(k) && !atWar(k, x.a) && !atWar(k, x.b); },
  join(k, x, side) {
    x.S[k] = side; const s = side === 'a' ? x.a : x.b, e = side === 'a' ? x.b : x.a, P = G.player; Fav.add(k, s, FAVV.support); Pol.addRel(k, s, 5, 0, 'They stood with us'); Pol.addRel(k, e, -8, 0, 'They stood against us');
    News.tell('troops', [k, s], `${cname(k)} stands with ${s === P ? 'us' : cname(s)} in the crisis with ${e === P ? 'us' : cname(e)}. Reason: ${lowFirst(Causes.bound(k, s, e).why)}`, M.countries[k].cap, { k: s === P ? 'good' : e === P ? 'bad' : 'info', to: s === P || e === P ? undefined : 'log' });
  },
  gather(x) {
    const P = G.player; for (let k = 0; k < NC(); k++) {
      if (!this.canStand(k, x) || enemiesOf(k).length) continue; if (k === P) { if (!x.no[k] && x.a !== P && x.b !== P && (Pol.allied(P, x.b) || Pol.rel(P, x.b) >= 50 || G.dip.guar.some(g => g[0] === P && g[1] === x.b))) { x.no[k] = 1; this.askCard(x); } continue; }
      if (rnd() > 0.4) continue; const b = Causes.sum(this.standWhy(k, x, 'b')), a = Causes.sum(this.standWhy(k, x, 'a')); if (Math.max(a, b) > 0) this.join(k, x, a > b ? 'a' : 'b');
    }
  },

  /* ------------------------------------------------ it begins, runs and ends */
  start(a, b, B) {
    const P = G.player, x = { id: this.list().reduce((m, y) => Math.max(m, y.id), 0) + 1, a, b, B, s: G.day, until: G.day + CRISISV.days, S: {}, no: {} }; this.list().push(x);
    if (Pol.nap(a, b)) { G.dip.nap = G.dip.nap.filter(n => !(n.includes(a) && n.includes(b))); Trust.broke(a, 'pact', b); }   // who threatens a partner of a pact breaks it
    Pol.addRel(a, b, -15, -3, 'An ultimatum'); tense(3); Dispute.stir(a, b, 15, true); World2.addGrudge(b, a, 10); const t = `${cname(a)} sends ${b === P ? 'us' : cname(b)} an ultimatum: ${this.words(x)}. Otherwise it threatens with war`; News.tell('war', [a, b], t, M.countries[b].cap, { k: b === P ? 'bad' : 'info', quiet: a === P || b === P, s: 3.2 }); if (b === P) this.card(x); return x;
  },
  words(x, B = x.B) { return listTxt(B.map(i => lowFirst(Deal.text(i, x.b, x.a)).replace(/\btheir\b/g, x.b === G.player ? 'our' : 'its').replace(/^they leave/, 'it leaves')), 4); },
  tick() {
    const l = this.list(); if (l.length) for (const x of [...l]) {
      if (!G.ec[x.a] || !G.ec[x.b] || atWar(x.a, x.b) || Pol.allied(x.a, x.b)) { this.end(x); continue; } const n = G.day - x.s, P = G.player; if (this.GATHER.includes(n)) this.gather(x);
      if (x.b === P) { if (G.day >= x.until) this.answer(x, false); else if (G.day >= x.until - 1 && !x.last) { x.last = 1; this.card(x); } continue; } if (n < 12 || (G.day < x.until && n % 4)) continue; const s = Causes.sum(this.why(x)), late = G.day >= x.until; if (late || ((s > 25 || s < -60) && rnd() < 0.2)) this.answer(x, s > 0);
    }
    const T = G.dip.threat; if (T && T.length) for (const t of [...T]) { const w = atWar(t.a, t.b); if (!w && G.day < t.until && G.ec[t.a] && G.ec[t.b]) continue; G.dip.threat = G.dip.threat.filter(y => y !== t); if (!w && G.ec[t.a] && G.ec[t.b]) this.backDown(t.a, t.b); }
  },
  end(x) {
    const l = G.dip.stood = (G.dip.stood || []).filter(y => y[3] > G.day); for (const k in x.S) l.push([+k, x.S[k] === 'a' ? x.a : x.b, x.S[k] === 'a' ? x.b : x.a, G.day + CRISISV.lasts]); G.dip.crisis = this.list().filter(y => y !== x);
  },
  // b gives in, or not. B: what it gives, the demand or its own offer
  answer(x, yes, B = x.B) {
    const P = G.player, { a, b } = x, A = cname(a), N = cname(b), why = this.why(x); if (yes && !Deal.stop({ a, b, A: [], B })) { this.end(x); this.give(x, B); return; }
    if (b !== P && !yes) { const c = this.counter(x); if (c) { if (a === P) { x.offer = c; this.offerCard(x, c, why); this.end(x); this.threat(x); return; } let v = 0; const L = []; for (const i of c) Deal.worth(L, i, a, b, false); v = Causes.sum(L); if (v > (Pol.warWish(a, b) ?? 0) * 0.5) { this.end(x); this.give(x, c); return; } } }
    this.end(x); this.threat(x); const reason = b === P ? '' : `. Reason: ${lowFirst(worst(why))}`; News.tell('war', [a, b], `${b === P ? 'We refuse' : `${N} refuses`} the demands of ${a === P ? 'us' : A}${reason}`, M.countries[b].cap, { quiet: a === P, k: 'info', s: 3 });
    if (a === P) this.refusedCard(x, why); else this.decide(a, b);
  },
  threat(x) { const W = G.dip.warned || (G.dip.warned = {}); for (const k in W) if (W[k] <= G.day) delete W[k]; W[x.a * 256 + x.b] = G.day + CRISISV.lasts; (G.dip.threat = (G.dip.threat || []).filter(t => !(t.a === x.a && t.b === x.b))).push({ a: x.a, b: x.b, until: G.day + 60 }); },
  // a computer country was refused: war, when it still wants it. Otherwise it backs down
  decide(a, b) { const s = Pol.warWish(a, b); if (s != null && s > 0) AI.plan(a, b, 0); else { G.dip.threat = G.dip.threat.filter(t => !(t.a === a && t.b === b)); if (G.aiPlan && G.aiPlan[a] && G.aiPlan[a].t === b) delete G.aiPlan[a]; this.backDown(a, b); } },
  backDown(a, b) {
    const P = G.player, B = G.dip.bluff || (G.dip.bluff = {}); G.dip.threat = (G.dip.threat || []).filter(t => !(t.a === a && t.b === b)); B[a] = (B[a] || 0) + 1; grp(a, 5, -8); G.pol[a].legit = Math.max(0, G.pol[a].legit - 5); if (G.dip.warned) delete G.dip.warned[a * 256 + b];
    News.tell('pact', [a, b], `${a === P ? 'We back' : `${cname(a)} backs`} down in the crisis with ${b === P ? 'us' : cname(b)}. The next threat is believed less`, M.countries[b].cap, { k: b === P ? 'good' : a === P ? 'bad' : 'info' });
  },
  give(x, B) {
    const P = G.player, { a, b } = x; if (!Deal.sign({ a, b, A: [], B }, { force: 1, title: b === P ? `We give in to ${cname(a)}` : `${cname(b)} gives in`, bad: b === P })) return; G.dip.nap.push([a, b, G.day + 730]); Pol.addRel(a, b, -10, -5, 'Forced to give in'); World2.addGrudge(b, a, 25); World2.aggrAdd(a, 6); grp(a, 5, 6); G.pol[a].legit = Math.min(100, G.pol[a].legit + 3); grp(b, 5, -8); G.pol[b].legit = Math.max(0, G.pol[b].legit - 5); if (G.aiPlan && G.aiPlan[a] && G.aiPlan[a].t === b) delete G.aiPlan[a];
    News.tell('war', [a, b], `${b === P ? 'We give' : `${cname(b)} gives`} in to ${a === P ? 'us' : cname(a)}: ${this.words(x, B)}. Reason: ${lowFirst(best1(this.why(x, B)))}`, M.countries[b].cap, { quiet: a === P, k: b === P ? 'bad' : 'info', s: 3.4 });
  },

  /* ------------------------------------------------ cards */
  sides(x) { const n = s => Object.keys(x.S).filter(k => x.S[k] === s).map(k => cname(+k)), a = n('a'), b = n('b'); return `${a.length ? `With ${cname(x.a)}: ${listTxt(a)}. ` : ''}${b.length ? `With ${cname(x.b)}: ${listTxt(b)}.` : ''}`.trim(); },
  odd(r) { return r >= 1 ? `${r.toFixed(1)} to 1 for ` : `${(1 / Math.max(0.05, r)).toFixed(1)} to 1 for `; },
  card(x) {
    const A = cname(x.a), r = this.odds(x).ratio, D = { a: x.a, b: x.b, A: [], B: x.B }; UI.eventCard({ kind: 'war', title: x.last ? `The last day: ultimatum of ${A}` : `Ultimatum of ${A}`, hex: M.countries[x.a].cap, text: `${A} demands: ${this.words(x)}. If we refuse, it threatens with war. We have until ${dateStr(x.until)}. Strength with all friends: ${this.odd(r)}${r >= 1 ? 'them' : 'us'}.`,
      options: [{ label: x.last ? 'Say nothing' : 'Look for supporters first', effect: x.last ? 'Tomorrow it counts as a refusal.' : `The line at the upper right shows the days that are left. Without an answer it counts as a refusal.`, look: 1, fn: deed('crisisWait', x.id) }, { label: 'Give in', effect: `Relations −10, legitimacy −5, nationalists −8. ${Deal.effect(D)} Then a non-aggression pact of two years.`, fn: deed('crisisAnswer', x.id, true) }, { label: 'Refuse', effect: `${A} decides at once: war, or it backs down and looks weak.`, fn: deed('crisisAnswer', x.id, false) }] });
  },
  askCard(x) {
    const N = cname(x.b), A = cname(x.a); UI.eventCard({ kind: 'diplomacy', title: `${N} asks us to stand with it`, hex: M.countries[x.b].cap, text: `${A} threatens ${N} with war: ${this.words(x)}. If many stand with ${N}, ${A} may back down.`, options: [{ label: `Stand with ${N}`, effect: `They owe us ${FAVV.support} favours. Relations with ${A} −8. If war comes we are asked to fight, and staying out breaks our word.`, fn: deed('stand', x.id, 'b') }, { label: 'Stay out of it', effect: `Relations with ${N} −4.`, fn: deed('rel', x.b, -4) }] });
  },
  offerCard(x, B, why) {
    const N = cname(x.b); UI.eventCard({ kind: 'diplomacy', title: `${N} offers something else`, hex: M.countries[x.b].cap, text: `${N} refuses our demand, but it offers: ${this.words(x, B)}. Most against our demand: ${lowFirst(worst(why))}.`, options: [{ label: 'Take it', effect: 'The crisis ends without a war, with a non-aggression pact of two years.', fn: deed('crisisTake', x.a, x.b, B) }, { label: `Go to war`, effect: 'Shows the price of the war first.', fn: deed('warAsk', x.b) }, { label: 'Back down', effect: 'Legitimacy −5, nationalists −8. Our next threat is believed less.', fn: deed('backDown', x.b) }] });
  },
  refusedCard(x, why) {
    const N = cname(x.b), r = this.odds(x).ratio; UI.eventCard({ kind: 'war', title: `${N} refuses`, hex: M.countries[x.b].cap, text: `${N} does not give in. Most against it: ${lowFirst(worst(why))}. Strength with all friends: ${this.odd(r)}${r >= 1 ? 'us' : 'them'}. ${this.sides(x)}`.trim(), options: [{ label: 'Go to war', effect: `Shows the price of the war first. It is no surprise attack until ${dateStr(G.day + CRISISV.lasts)}.`, fn: deed('warAsk', x.b) }, { label: 'Keep up the threat', effect: 'We have 60 days to act. Then it counts as backing down.', fn: () => { } }, { label: 'Back down', effect: 'Legitimacy −5, nationalists −8. Our next threat is believed less.', fn: deed('backDown', x.b) }] });
  },

  /* ------------------------------------------------ computer countries: warn first, or strike without a word? */
  surprise(a, b) {
    const V = CRISISV.surprise, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, o = Causes.odds(a, b), close = within((V.sure - o.mine / Math.max(1, o.own)) / (V.sure - 1), 0, 1); add('They cannot prepare', V.chance * close); let h = 0; for (const x of o.help) h += x.p * Causes.seen(a, x.k); add('Their friends have no time to gather', Math.min(1, h / Math.max(1, o.own)) * V.friends * close); if (close < 0.3) add('It would win without a surprise too', -V.needless); add('It takes risks', (Causes.nerve(a) - 0.5) * 30);
    const g = G.pol[a].gov; add('Europe turns against an attack without a warning', -V.price - (g === 'dem' ? V.democracy : 0)); if (g === 'aut') add('Nobody at home asks', 8); add('A demand would not be believed', this.bluff(a) * 8); if (!this.demand(a, b).length) add('There is nothing to demand', 60); return L;
  },
  // what a wants from b
  demand(a, b) {
    const d = G.dip, B = [], cl = d.claims.filter(x => x.c === a && x.t === b).sort((x, y) => y.step - x.step)[0], cb = d.cb.find(x => x.c === a && x.t === b && x.until > G.day && (x.region >= 0 || x.scope === 'district')), am = G.amb[a], own = Deal.districts(b), of = k => Peace.distHexes(k), at = f => [...own].filter(k => f(of(k)[0]));
    let l = cl && claimScope(cl) !== 'country' ? at(h => inClaim(cl, h)) : cb ? at(h => cbHas(cb, h)) : am && am.t.includes(b) ? at(h => am.rr.includes(M.region[h])) : []; if (!l.length && ((am && am.t.includes(b)) || cl)) l = at(h => kinShare(a, h) >= 20); if (!l.length && World2.flash(a, b) && World2.flash(a, b).heat > 40) { const e = ClaimAI.edge(a, b); l = at(h => e.has(M.region[h])).slice(0, 1); }
    const cap = M.district[M.countries[b].cap], near = k => Math.max(...of(k).map(h => kinShare(a, h))); l = l.filter(k => k !== cap).sort((x, y) => near(y) - near(x)).slice(0, 4); if (l.length && l.length < own.size) B.push({ k: 'land', d: l });
    if (d.claims.some(x => x.c === b && x.t === a)) B.push({ k: 'drop' }); if (Pol.sanctions(b, a)) B.push({ k: 'unsanc' }); const f = enemiesOf(b).find(k => isState(k) && Pol.rel(a, k) >= 40); if (f != null && !Deal.no({ k: 'leave', x: f }, b, a)) B.push({ k: 'leave', x: f });
    if (!B.length) B.push({ k: 'money', v: +(G.ec[b].gdp * 0.015).toPrecision(2), y: 0 }); return B.filter(i => !Deal.no(i, b, a));
  },
  // the brigades stand ready (AI.plans). True: war now
  strike(c, t, p) {
    if (p.hot || this.fair(c, t)) return true; if (this.between(c, t)) return false; if (this.blocked(c, t) || Causes.sum(this.surprise(c, t)) > 0) return true; const x = this.start(c, t, this.demand(c, t)); p.d = Math.max(p.d, x.until); return false;
  },
  monthly() { const B = G.dip.bluff; if (B) for (const k in B) { B[k] *= 0.95; if (B[k] < 0.1) delete B[k]; } },
  // for the pages: every crisis that we are part of or can take part in
  ours() { const P = G.player; return this.list().filter(x => x.a === P || x.b === P || News.how([x.a, x.b]) !== 'far'); },
};

/* ---------------------------------------------------------------- others join our sanctions, or say why not */
const Joint = {
  // what speaks for k joining the sanctions of a on t
  why(k, a, t) {
    const V = JOINTV, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, T = cname(t), A = cname(a), ra = Pol.rel(k, a), rt = Pol.rel(k, t), g = G.pol[k].gov, m = G.dip.mystery;
    add(ra < 0 ? `It dislikes ${A}` : `It likes ${A}`, ra * V.friend); add(rt < 0 ? `It dislikes ${T}` : `It likes ${T}`, -rt * V.foe); add(`${T} is seen as an aggressor`, Math.min(30, (G.dip.aggr[t] || 0) * V.aggressor)); add(`What ${T} did to it`, Math.min(20, Incident.guilt(t, k) * V.incidents)); if (m && m.revealed && m.culprit === t && !m.paid) add(`${T} was behind the sabotage of 2025`, V.truth * (DATA.start.sabotage2025.victims.includes(M.countries[k].a3) ? 1 : 0.5));
    if (g !== 'hyb') add(g === 'dem' ? 'Democracies use sanctions often' : 'Its leader does not like sanctions', g === 'dem' ? V.democracy : V.autocrat); if (Pol.hasTrade(k, t)) add(`Its trade with ${T}`, -V.trade); const e = G.ec[k]; if (e.eBal < 0 && G.ec[t].eBal > 0) add(`It needs energy from ${T}`, -V.energy * Math.min(1, 2 * -e.eBal / Math.max(1, Econ.energyNeed(k)))); if (G.dip.deals && G.dip.deals.some(D => (D.a === k && D.b === t) || (D.a === t && D.b === k))) add(`Its deal with ${T}`, -15);
    if (Pol.neighbours(k).includes(t)) add('A neighbour pays more for a quarrel', -V.near); if (Pol.allied(k, t)) add(`${T} is its ally`, -60); if (Causes.seen(k, t) > 2 * Causes.power(k) && Pol.neighbours(k).includes(t)) add(`It fears ${T}`, -V.near * 2); const f = Fav.of(a, k); add(f > 0 ? `It owes ${A} favours` : `${A} owes it favours`, f * FAVV.counts); add('Sanctions hurt both sides', -V.start); return L;
  },
  can: (k, a, t) => isState(k) && k !== a && k !== t && !Pol.sanctions(k, t) && !atWar(k, t) && !atWar(k, a),
  // everybody who could join, those who would come first: [{ k, s, L }]
  look(a, t) { const l = []; for (let k = 0; k < NC(); k++) if (this.can(k, a, t)) { const L = this.why(k, a, t); l.push({ k, L, s: Causes.sum(L) }); } return l.sort((x, y) => (y.s > 0) - (x.s > 0) || G.ec[y.k].gdp - G.ec[x.k].gdp); },
  // the main reason of one answer, in words
  reason(x) { return x.s > 0 ? best1(x.L) : worst(x.L); },
  run(a, t) {
    const P = G.player, all = this.look(a, t), yes = all.filter(x => x.s > 0 && x.k !== P), no = all.filter(x => x.s <= 0 && x.k !== P), w0 = Pol.sanctionWeight(t); for (const x of yes) { Pol.sanction(x.k, t, `${cname(a)} asked for it`); Pol.addRel(x.k, t, -10, 0, 'Sanctions'); Fav.add(x.k, a, FAVV.sanctions * 0.5); } return { yes, no, loss: Pol.sanctionLoss(t, w0, Pol.sanctionWeight(t)) };
  },
  // a computer country that is angry asks others too, once for each quarrel, and it asks us when we could join
  monthly() {
    const d = G.dip, P = G.player, S = d.asked || (d.asked = {}); for (const s of [...d.sanc]) {
      const [a, t, since, ans] = s; if (a === P || ans || since == null || G.day - since > 120 || !isState(a) || !isState(t) || S[a * 256 + t] >= since || G.rank[a] > 20 || rnd() > 0.25) continue; S[a * 256 + t] = G.day; const l = this.look(a, t).filter(x => x.s > 0 && x.k !== P).slice(0, 4);
      for (const x of l) { Pol.sanction(x.k, t, `${cname(a)} asked for it`); Fav.add(x.k, a, FAVV.sanctions * 0.5); } if (t !== P && this.can(P, a, t) && Pol.rel(P, a) >= 25 && !Ops.cool('asksanc')) { Ops.setCool('asksanc', 150); this.card(a, t); }
    }
    for (const k in S) if (!d.sanc.some(s => s[0] === k >> 8 && s[1] === (k & 255))) delete S[k];
  },
  card(a, t) {
    const A = cname(a), T = cname(t); UI.eventCard({ kind: 'diplomacy', title: `${A} asks for sanctions on ${T}`, hex: M.countries[t].cap, text: `${A} has put sanctions on ${T} and asks us to join. Together they hurt more.`, options: [{ label: 'Join them', effect: `Relations with ${T} −15. ${Pol.sanctionText(G.player, t).replace(/\.?$/, '.')} ${A} owes us ${FAVV.sanctions} favours.`, fn: deed('joinSanc', a, t) }, { label: 'Say no', effect: `Relations with ${A} −3.`, fn: deed('rel', a, -3) }] });
  },
};

/* ---------------------------------------------------------------- provoking: until it strikes first, or stays calm and we look like the bully */
// G.dip.prov: { a * 256 + t: [how often, last day] }
const Provoke = {
  // how much the provocations of a still count for t
  count(a, t) { const x = (G.dip.prov || {})[a * 256 + t]; return x ? x[0] * Math.exp(-(G.day - x[1]) / PROVOKEV.fade) : 0; },
  add(a, t) { const p = G.dip.prov || (G.dip.prov = {}), n = this.count(a, t) + 1; p[a * 256 + t] = [Math.round(n * 100) / 100, G.day]; return n; },
  // how t would answer after one more: { strike: the sum for a war, L, anger: the sum for an incident, how: 'war' | 'incident' | 'calm' }
  look(t, a, more = 1) {
    const p = G.dip.prov || (G.dip.prov = {}), q = a * 256 + t, was = p[q]; if (more) p[q] = [this.count(a, t) + more, G.day]; try { const L = Causes.wish(t, a) || [], s = L.length ? Causes.sum(L) : -99, M1 = Incident.motive(t, a), g = Causes.sum(M1) + this.count(a, t) * PROVOKEV.count; return { L, strike: s, anger: g, how: s > 0 ? 'war' : g > 0 ? 'incident' : 'calm' }; } finally { if (more) { if (was) p[q] = was; else delete p[q]; } }
  },
  run(a, t) {
    const V = PROVOKEV, n = this.add(a, t); Pol.addRel(a, t, V.relations, 0, 'Provocations'); World2.addGrudge(t, a, 4); Dispute.stir(a, t, V.heat, true); tense(V.tension); grp(a, 5, V.home / n); Ops.start({ k: 'provoke', c: a, t, days: 3 + rnd() * 4 }); return n;
  },
  answer(t, a) {
    const P = G.player, T = cname(t), r = this.look(t, a, 0), n = Math.max(1, this.count(a, t)); if (atWar(a, t)) return;
    if (r.how === 'war') { AI.plan(t, a, 8); G.aiPlan[t].hot = 1; const w = G.aiPlan[t]; w.s = G.day; if (a === P) Res.done(`${T} has had enough`, null, null, 't', { c: t, h: M.countries[t].cap, bad: true, l: [], note: `It prepares to strike. Main reason: ${lowFirst(best1(r.L))}. The world will blame ${T}, and our friends are bound to help.` }); return; }
    if (r.how === 'incident') { const ks = Incident.kinds(t, a, Math.max(18, r.anger)); if (ks.length) { Incident.make(t, a, pickOf(ks), `the provocations of ${cname(a)}`, true); return; } } this.bully(a, t, n);
  },
  bully(a, t, n) { const V = PROVOKEV, P = G.player, v = Math.round(V.abroad * n); Pol.allAddRel(a, v, k => k !== t, 'We provoke others'); World2.aggrAdd(a, V.aggressor * n); if (a === P) Res.done(`${cname(t)} stays calm`, null, null, 'relN', { c: t, h: M.countries[t].cap, bad: true, l: [{ k: 't', n: 'Relations with all others', from: '', to: signed(v), g: -1 }], note: 'We look like the bully. The next time wins less at home and costs more abroad.' }); else logMsg(`${cname(t)} stays calm, and ${cname(a)} looks like the bully`, t === P ? 'good' : 'info', M.countries[t].cap); },
  // somebody wants us to strike first
  card(a) {
    const P = G.player, A = cname(a); UI.eventCard({ kind: 'diplomacy', title: `${A} provokes us`, hex: M.countries[a].cap, text: `Ministers of ${A} insult us on television, and its jets fly along our border. It wants us to lose our temper: whoever strikes first is blamed.`, options: [{ label: 'Stay calm', effect: `${A} looks like the bully: its relations with all others fall. Nationalists −4.`, fn: deed('stayCalm', a) }, { label: 'Answer in kind', effect: `Relations with ${A} −15, nationalists +4. Tension grows.`, fn: deed('provokeBack', a) }] });
  },
};

/* ---------------------------------------------------------------- historians in the archives: real history backs a claim. What they look for stands in countries.json, "history" */
// G.dip.proof: { "country:region": 1 real, 2 forged }
const Archive = {
  key: (c, r) => c + ':' + r, proof(c, r) { return (G.dip.proof || {})[c + ':' + r] || 0; },
  // the entry of the data: [country, region, what happened] or undefined
  fact(c, r) { const R = M.regions[r]; return (defOf(c).history || []).find(x => R && x[1] === R.n && M.countries[R.c] && M.countries[R.c].a3 === x[0]); },
  no(c, r) { return this.proof(c, r) ? 'The proof is found already' : Ops.find(o => o.k === 'archive' && o.c === c) ? `Our historians are at work already: ${daysTxt(Ops.left(Ops.find(o => o.k === 'archive' && o.c === c)))} left` : ''; },
  start(c, t, r) { if (this.no(c, r)) return null; const e = G.ec[c]; e.debt += e.gdp * ARCHV.cost; return Ops.start({ k: 'archive', c, t, r, days: ARCHV.days * (0.85 + rnd() * 0.3) }); },
  give(c, r, kind) { (G.dip.proof = G.dip.proof || {})[c + ':' + r] = kind; for (const x of G.dip.claims) if (x.c === c && x.region === r && claimScope(x) !== 'country' && x.kind !== 'kin') x.kind = 'proof'; grp(c, 5, ARCHV.found); },
  speed: (c, r) => ClaimAI.kind(c, G.owner[M.playable.find(h => M.region[h] === r)], r),
  report(c, t, r, text, note) { const cl = G.dip.claims.find(x => x.c === c && x.region === r); Res.done(`The archives speak: ${M.regions[r].n}`, null, null, 't', { c: t, h: M.playable.find(h => M.region[h] === r), l: [{ k: 't', n: 'Proof for our claim', from: 'no', to: 'yes', g: 1 }], note: `${text} ${cl ? 'Our claim moves faster now.' : 'A claim on it is as fast now as one for our own people.'}${note || ''}` }); },
  monthly() { for (const x of G.dip.claims) if (x.c !== G.player && x.kind === 'history' && M.regions[x.region] && !this.proof(x.c, x.region) && rnd() < 0.12) this.start(x.c, x.t, x.region); },
};

/* ---------------------------------------------------------------- the truth about 2025: what the country that knows it does with it */
const Truth = {
  // would the guilty country pay when the court speaks?
  courtWhy(cu, by) {
    const V = TRUTHV, L = [['The proof is clear', V.evidence]], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, g = G.pol[cu].gov; add(g === 'aut' ? 'Its leader answers to nobody' : g === 'dem' ? 'Its voters want to be on the right side' : 'Its government fears for its name', g === 'aut' ? -V.autocrat : g === 'dem' ? 15 : -3); add('Sanctions hurt it', Pol.sanctionWeight(cu) * V.sanctions); if (G.rank[cu] <= 4) add('A great power does not like to be judged', -V.strong); add('What it has to pay', -V.pays * V.years * 100 * DEALV.pays * 0.5); if (Pol.fam(cu) === 'nat') add('Its government is too proud', -10); add('It fights wars that cost more', -Causes.tied(cu) * 10); return L;
  },
  // would it pay to keep it secret?
  secretWhy(cu, by) { const L = [['It wants to stay in the dark', TRUTHV.secret]]; Deal.worth(L, { k: 'money', v: G.ec[cu].gdp * TRUTHV.price, y: TRUTHV.priceYears }, cu, by, true); const r = Causes.seen(cu, by) / Math.max(1, Causes.power(cu)); if (r < 1) L.push([`${cname(by)} is weaker`, -Math.min(20, (1 / Math.max(0.1, r) - 1) * 4)]); L.push(['Nobody likes to be blackmailed', -8], ['Its leader takes risks', (0.5 - Causes.nerve(cu)) * 20]); return L.filter(x => Math.abs(x[1]) >= 0.5); },
  yes: L => Causes.sum(L) > 0,
  card(by, open) {
    const P = G.player, m = G.dip.mystery, cu = m.culprit, C = cname(cu), us = by === P, v = G.ec[cu].gdp * TRUTHV.price, say = L => (this.yes(L) ? 'would likely' : 'would hardly'), hit = DATA.start.sabotage2025.victims, n = Joint.look(P, cu).filter(x => x.s + (m.revealed ? 0 : hit.includes(M.countries[x.k].a3) ? JOINTV.truth + 50 * JOINTV.foe : JOINTV.truth / 2 + 30 * JOINTV.foe) > 0).length;   // the truth itself turns them against the guilty one
    UI.eventCard({ kind: 'story', title: 'The truth about the sabotage', hex: M.countries[cu].cap, text: us ? `We can prove it: ${C} was behind the sabotage of undersea cables and pipelines in 2025.${open ? '' : ' Nobody else knows it yet.'} What do we do with it?` : `${cname(by)} has proven that ${C} was behind the sabotage of undersea cables and pipelines in 2025. We were hit too. What do we do?`,
      options: [...(us ? [{ label: 'Bring it to court', effect: `Everybody learns it. The judges need ${TRUTHV.court} days. They ${say(this.courtWhy(cu, by))} pay all victims for ${TRUTHV.years} years.`, fn: deed('truth', 'court', by) }] : []), { label: 'Sanctions together', effect: `We put sanctions on ${C} and ask all others. About ${n} would join.`, fn: deed('truth', 'joint', by) },
        ...(us && !open ? [{ label: 'Blackmail them', effect: `We stay silent for ${money(v)} a year, ${TRUTHV.priceYears} years long. They ${say(this.secretWhy(cu, P))} pay. If it comes out, our name suffers.`, fn: deed('truth', 'secret', by) }] : []), { label: 'A reason for war', effect: `The world accepts a war on ${C} for a year. The war does not begin yet.`, fn: deed('truth', 'war', by) }, ...(us ? [] : [{ label: 'Leave it to others', effect: 'No further step.', fn: () => { } }])] });
  },
  // everybody learns it
  tell(by) { const m = G.dip.mystery; if (m.revealed) return; m.held = 0; Pol.expose(by); },
  choose(how, by, c = G.player) {
    const m = G.dip.mystery, cu = m.culprit, P = G.player; if (!G.ec[cu]) return; if (how !== 'secret' && by === c) this.tell(by);
    if (how === 'court') { Ops.start({ k: 'court', c, t: cu, days: TRUTHV.court }); return; } if (how === 'joint') { if (!Pol.sanctions(c, cu)) { if (c === P) Pol.sanctionNow(c, cu); else Pol.sanction(c, cu, 'the sabotage of 2025'); } Ops.start({ k: 'jsanc', c, t: cu, days: JOINTV.days }); return; }
    if (how === 'war') { G.dip.cb.push({ c, t: cu, region: -1, until: G.day + 365, truth: 1 }); if (c === P) Res.done(`A reason for war on ${cname(cu)}`, null, null, 't', { c: cu, h: M.countries[cu].cap, l: [{ k: 't', n: 'Reason for war', from: 'no', to: 'yes', g: 1 }], note: `It holds until ${dateStr(G.day + 365)}. An ultimatum first keeps more friends on our side.` }); return; }
    const L = this.secretWhy(cu, c), C = cname(cu); if (this.yes(L)) { m.held = 1; m.secret = c; Deal.sign({ a: c, b: cu, A: [], B: [{ k: 'money', v: +(G.ec[cu].gdp * TRUTHV.price).toPrecision(3), y: TRUTHV.priceYears }] }, { force: 1, title: `${C} pays for our silence` }); Pol.addRel(c, cu, -15, -5, 'Blackmail'); return; }
    this.tell(c); Pol.addRel(c, cu, -10, 0, 'Blackmail'); G.pol[c].legit = Math.max(0, G.pol[c].legit - 4); Trust.lose(c, TRUSTV.forgery); if (c === P) UI.notify(`${C} does not pay. It tells everybody that we tried to blackmail it, and the truth is out`, 'bad', M.countries[cu].cap);
  },
  // a computer country found it: court or sanctions, by its government
  ai(by) { const m = G.dip.mystery; if (by === G.player || !G.ec[by] || !G.ec[m.culprit]) return; this.choose(this.yes(this.courtWhy(m.culprit, by)) || (G.pol[by].gov === 'dem' && rnd() < 0.4) ? 'court' : 'joint', by, by); },
};
{
  Pol.expose = Pol.reveal; const victims = () => DATA.start.sabotage2025.victims.map(cidx);
  // open: we named the country in public, so there is no secret to sell
  Pol.reveal = function (by, open) {
    const m = G.dip.mystery, P = G.player; if (m.revealed) return; if (by === P) { if (m.held) return; m.held = 1; m.prog[P] = 100; Truth.card(P, open); return; }
    const kept = m.secret; m.mine = m.culprit !== P && victims().includes(P); this.expose(by); if (kept != null && kept !== by && G.ec[kept]) { for (const k of victims()) if (k >= 0) Pol.addRel(kept, k, -15, 0, 'They kept the truth secret'); G.pol[kept].legit = Math.max(0, G.pol[kept].legit - 8); if (kept === P) UI.notify('It comes out that we knew it and took money for our silence', 'bad'); const D = Deal.list().find(x => x.forced && x.a === kept && x.b === m.culprit); if (D) Deal.drop(D); }
    Truth.ai(by); if (m.mine) Truth.card(by, true);
  };
}

/* ---------------------------------------------------------------- timed answers, and what is joined to the rest of the game */
OPX.stand = { label: o => `Asking ${cname(o.t)} to stand with us`, run(o) {
  const x = Crisis.get(o.id2), k = o.t; if (!x || !Crisis.canStand(k, x)) return; const side = x.a === o.c ? 'a' : 'b', L = Crisis.standWhy(k, x, side), ok = Causes.sum(L) > 0; if (ok) Crisis.join(k, x, side); else { x.no[k] = 1; Pol.addRel(o.c, k, -1); }
  if (o.c === G.player) Res.done(ok ? `${cname(k)} stands with us` : `${cname(k)} stays out`, null, null, 't', { c: k, h: M.countries[k].cap, bad: !ok, l: [], note: `Reason: ${lowFirst(ok ? best1(L) : worst(L))}.` }); } };
OPX.jsanc = { label: o => `Asking others for sanctions on ${cname(o.t)}`, run(o) {
  if (!G.ec[o.t] || !Pol.sanctions(o.c, o.t)) return; const r = Joint.run(o.c, o.t), T = cname(o.t); if (o.c !== G.player) return; G.dip.answers = { t: o.t, d: G.day, l: [...r.yes, ...r.no].slice(0, 40).map(x => [x.k, x.s > 0 ? 1 : 0, Joint.reason(x)]) };
  Res.done(r.yes.length ? `${r.yes.length} countr${r.yes.length > 1 ? 'ies join' : 'y joins'} our sanctions` : 'Nobody joins our sanctions', null, null, 't', { c: o.t, h: M.countries[o.t].cap, bad: !r.yes.length, l: [{ k: 't', n: `Output of ${T}`, from: '', to: r.loss < 0.05 ? 'hardly changes' : `−${r.loss.toFixed(1)}%`, g: r.loss < 0.05 ? 0 : 1 }], note: `${r.yes.length ? `Yes: ${listTxt(r.yes.map(x => cname(x.k)), 4)}. ` : ''}${r.no[0] ? `${cname(r.no[0].k)} says no: ${lowFirst(Joint.reason(r.no[0]))}. ` : ''}`.trim(), fw: [`country|${o.t}|Pressure|jsanc`, 'All answers, with their reasons'] }); } };
OPX.provoke = { label: o => `${cname(o.t)} thinks about how to answer`, run(o) { if (o.t === G.player) Provoke.card(o.c); else if (G.ec[o.t]) Provoke.answer(o.t, o.c); } };
OPX.archive = { label: o => `Historians search for ${(M.regions[o.r] || { n: '?' }).n}`, run(o) {
  const f = Archive.fact(o.c, o.r), us = o.c === G.player, R = M.regions[o.r].n; if (f) { Archive.give(o.c, o.r, 1); if (us) Archive.report(o.c, o.t, o.r, f[2] || `${R} was ours in the past, and the papers prove it.`); else logMsg(`Historians of ${cname(o.c)} publish old papers: ${R} was its own once`, o.t === G.player ? 'bad' : 'info'); return; }
  if (us) UI.eventCard({ kind: 'story', title: 'The archives are silent', hex: M.playable.find(h => M.region[h] === o.r), text: `Our historians found no paper that says ${R} was ever ours.`, options: [{ label: 'Publish nothing', effect: 'Their work was honest. Nothing changes.', fn: () => { } }, { label: 'Draw an old map', effect: `A forged proof: a claim there becomes as fast as a real one. Chance ${Math.round(ARCHV.forged * 100)}% that it comes out: trust −${TRUSTV.forgery}, legitimacy −8, relations with all −6.`, fn: deed('forge', o.t, o.r) }] }); } };
OPX.court = { label: o => `The court judges ${cname(o.t)}`, run(o) {
  const cu = o.t, by = o.c, m = G.dip.mystery, C = cname(cu), P = G.player; if (!G.ec[cu]) return; const L = Truth.courtWhy(cu, by), ok = Causes.sum(L) > 0, vs = [...new Set([by, ...DATA.start.sabotage2025.victims.map(cidx)])].filter(k => k >= 0 && k !== cu && G.ec[k] && !atWar(k, cu));
  if (ok) { m.paid = 1; Peace.ensure(); const all = G.ec[cu].gdp * TRUTHV.pays, sum = vs.reduce((s, k) => s + Math.sqrt(G.ec[k].gdp) * (k === by ? 2 : 1), 0); for (const k of vs) { G.dip.rep.push({ f: cu, t: k, amt: Math.round(all * Math.sqrt(G.ec[k].gdp) * (k === by ? 2 : 1) / sum * 1000) / 1000, until: G.day + 365 * TRUTHV.years, court: 1 }); Pol.addRel(cu, k, 12, 5, 'It paid for 2025'); } } else { World2.aggrAdd(cu, 15); Trust.broke(cu, 'deal', by); for (const k of vs) Pol.addRel(cu, k, -8, 0, 'It ignores the court'); }
  G.pol[by].legit = Math.min(100, G.pol[by].legit + 4); const mine = ok && G.dip.rep.find(r => r.court && r.f === cu && r.t === P), t = ok ? `${C} accepts the judgment on 2025 and pays the victims for ${TRUTHV.years} years` : `${C} ignores the judgment on 2025. Reason: ${lowFirst(worst(L))}`; News.tell('probe', [by, cu], t, M.countries[cu].cap, { quiet: by === P, k: 'info' });
  if (by === P) Res.done(ok ? `The court: ${C} pays` : `The court: ${C} does not pay`, null, null, 't', { c: cu, h: M.countries[cu].cap, bad: !ok, l: mine ? [{ k: 't', n: 'Money for us a year', from: '', to: money(mine.amt), g: 1 }] : [], note: t + '.' }); } };
{
  const mon = Causes.monthly; Causes.monthly = function () { mon.call(this); Crisis.monthly(); Joint.monthly(); Archive.monthly(); };
  const wish = Causes.wish; Causes.wish = function (c, t) { Crisis.calm++; try { return wish.call(this, c, t); } finally { Crisis.calm--; } };   // a plan counts with a demand before the war. Whether to strike without one: Crisis.surprise
  // a claim that the archives prove
  const kind = ClaimAI.kind; ClaimAI.kind = function (c, t, r) { const k = kind.call(this, c, t, r); return k !== 'kin' && Archive.proof(c, r) ? 'proof' : k; };
  // a war without a warning has its price, and those who promised to stand with the attacker fight too
  const war = Pol.declare; Pol.declare = function (a, b, o) {
    const S = CRISISV.surprise, sur = !Crisis.fair(a, b), P = G.player, with1 = []; for (let k = 0; k < NC(); k++) if (k !== a && k !== b && isState(k) && Crisis.stands(k, a, b)) with1.push(k); war.call(this, a, b, o); const w = findWar(a, b); if (!w) return; G.dip.threat = (G.dip.threat || []).filter(t => !(t.a === a && t.b === b));
    if (sur) { w.sur = 1; this.allAddRel(a, S.relations, k => k !== b, 'An attack without a warning'); World2.aggrAdd(a, S.aggressor); Trust.lose(a, S.trust); if (w.causes) w.causes.push(['It came without a warning', 0]); }
    for (const k of with1) { if (atWar(k, b) || Pol.allied(k, b)) continue; if (k === P) { UI.eventCard({ kind: 'war', title: `${cname(a)} counts on us`, hex: M.countries[b].cap, text: `In the crisis we promised to stand with ${cname(a)}. Now it is at war with ${cname(b)}.`, options: [{ label: 'Join the war', effect: `War on ${cname(b)}. Relations with ${cname(a)} +15.`, fn: deed('joinAlly', a, b) }, { label: 'Break our word', effect: `Relations with ${cname(a)} −25, trust in our word −${TRUSTV.promise}.`, fn: deed('breakWord', a) }] }); continue; }
      if (rnd() < 0.35 + Trust.of(k) / 200) { declareWar(k, b, ''); const v = findWar(k, b); if (v) { v.help = a; v.causes = [[`${cname(k)} promised in the crisis to stand with ${cname(a)}`, 0]]; } Fav.add(k, a, FAVV.war); Pol.joined([k], b, `its promise to ${cname(a)}`, a); } else { Trust.broke(k, 'promise', a); Pol.addRel(k, a, -20, -5, 'They left us alone'); News.tell('pact', [k, a], `${cname(k)} does not fight with ${a === P ? 'us' : cname(a)} and breaks its promise`, M.countries[k].cap, { k: a === P ? 'bad' : 'info', to: a === P ? undefined : 'log' }); } }
  };
  const gone = Nation.clear; Nation.clear = function (c) { gone.call(this, c); const d = G.dip; d.crisis = Crisis.list().filter(x => x.a !== c && x.b !== c); for (const x of d.crisis) delete x.S[c]; d.threat = (d.threat || []).filter(x => x.a !== c && x.b !== c); d.stood = (d.stood || []).filter(x => !x.slice(0, 3).includes(c)); };
}
