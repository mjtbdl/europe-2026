/* Europe 2026: trade as a weapon (version 5.0). Tariffs, embargoes, energy that is not sold any more, threats with it, and what trade means for deals,
   wars, influence and the straits. Every decision is a list [[text, points]], above 0 means yes. All numbers: data/trade.json.
   G.dip.tar: { buyer * 256 + seller: tariff }, only where it is not the usual one. G.dip.emb: [[who sells no more, to whom, energy | food | arms | all, since]]. 'all' counts both ways */
'use strict';

/* ---------------------------------------------------------------- tariffs and embargoes */
const Tariff = {
  union: (a, b) => !!(G.dip && G.dip.blocs.some(B => B.kind === 'union' && B.members.includes(a) && B.members.includes(b))),
  // the tariff that i takes on goods from j. A trade deal and a union have none; a customs union has one border, with the highest tariff of its members
  own(i, j) { const t = (G.dip.tar || {})[i * 256 + j]; return t == null ? TRADEV.tariff.usual : t; },
  of(i, j) { if (this.union(i, j) || Pol.hasTrade(i, j)) return 0; const B = G.dip.blocs.find(b => b.kind === 'union' && (b.lv || 1) >= 2 && b.members.includes(i)); let v = this.own(i, j); if (B) for (const m of B.members) if (m !== i) v = Math.max(v, this.own(m, j)); return v; },
  put(i, j, v) { const t = { ...(G.dip.tar || {}) }; if (v === TRADEV.tariff.usual) delete t[i * 256 + j]; else t[i * 256 + j] = v; G.dip.tar = t; },
  // i changes its tariff on j, and j does not like it
  set(i, j, v) { const S = TRADEV.tariff.steps, a = S.indexOf(this.own(i, j)), b = S.indexOf(v); if (a === b) return; this.put(i, j, v); Pol.addRel(i, j, (a - b) * TRADEV.tariff.relations * (b > a ? 1 : 0.5), 0, b > a ? 'Higher tariffs' : 'Lower tariffs'); },
  // tariffs keep others out, so our own factories sell more: how much more they make
  home(c) { const t = G.dip && G.dip.tar; if (!t) return 0; let s = 0; const E = Pol.europeGDP || 1; for (const k in t) if (Math.floor(k / 256) === c && G.ec[k % 256]) s += (this.of(c, k % 256) - TRADEV.tariff.usual) * G.ec[k % 256].gdp / E; return Math.max(-0.05, s * TRADEV.tariff.home); },
  // does j refuse to sell g to i, or does one of them stop all trade? g = null: goods that only pass through
  stops(j, i, g) { const l = G.dip && G.dip.emb; if (!l || !l.length) return false; const K = g == null ? '' : GOODS[g].group; return l.some(x => x[2] === 'all' ? (x[0] === j && x[1] === i) || (x[0] === i && x[1] === j) : g != null && x[0] === j && x[1] === i && (x[2] === K || x[2] === g)); },
  get: (a, b, k) => ((G.dip && G.dip.emb) || []).find(x => x[0] === a && x[1] === b && (!k || x[2] === k)), has(a, b) { return !!this.get(a, b); },
  stop(a, b, k, why = '') {
    if (this.get(a, b, k) || a === b) return false; const V = TRADEV.embargo[k], P = G.player; G.dip.emb = [...(G.dip.emb || []), [a, b, k, G.day]]; Pol.addRel(a, b, V.relations, 0, `No more ${V.n}`); tense(1); for (const D of [...Deal.list()]) if (D.l.some(i => i.k === 'gas' && i.f === a && i.t === b && this.stops(a, b, i.g || 'gas'))) Deal.break(a, D, `it sells no ${V.n} any more`);
    if (k === 'all') G.dip.trade = G.dip.trade.filter(x => !(x.includes(a) && x.includes(b))); if (a !== P) News.tell('treaty', [a, b], `${cname(a)} stops ${k === 'all' ? 'all trade with' : `selling ${V.n} to`} ${b === P ? 'us' : cname(b)}${why ? `. Reason: ${why}` : ''}`, M.countries[a].cap, { k: b === P ? 'bad' : 'info', quiet: b !== P, s: 2.6 }); return true;
  },
  lift(a, b, k, why = '') { const x = this.get(a, b, k), P = G.player; if (!x) return false; G.dip.emb = G.dip.emb.filter(y => y !== x); Pol.addRel(a, b, 6, 0, 'An embargo ends'); if (a !== P) News.tell('treaty', [a, b], `${cname(a)} ${x[2] === 'all' ? 'trades with' : `sells ${TRADEV.embargo[x[2]].n} to`} ${b === P ? 'us' : cname(b)} again${why ? `. Reason: ${why}` : ''}`, M.countries[a].cap, { k: b === P ? 'good' : 'info', quiet: b !== P }); return true; },
  // what everybody loses when a does this to b: { a: percent of its output, b: ... }
  stopLoss(a, b, k) { const q = Trade.whatIf(d => { d.emb = d.emb.filter(x => !(x[0] === a && x[1] === b && x[2] === k)); }), z = Trade.whatIf(d => { if (!d.emb.some(x => x[0] === a && x[1] === b && x[2] === k)) d.emb.push([a, b, k, 0]); if (k === 'all') d.trade = d.trade.filter(x => !(x.includes(a) && x.includes(b))); }); return { a: Trade.loss(a, z, q), b: Trade.loss(b, z, q) }; },
  loss(i, j, v) { const q = Trade.now(), z = Trade.whatIf(d => { d.tar[i * 256 + j] = v; }); return q ? { a: Trade.loss(i, z, q), b: Trade.loss(j, z, q), gets: z.tar[i] * (G.ec[i].cal || 1) - q.tar[i] * (G.ec[i].cal || 1) } : { a: 0, b: 0, gets: 0 }; },
  tolls(c) { const q = Trade.ready() ? Trade.now() : null; return q ? q.toll[c] * (G.ec[c].cal || 1) : 0; },   // from ships that may pass our straits only for a toll
  income(c) { const q = Trade.ready() ? Trade.now() : null; return q ? q.tar[c] * (G.ec[c].cal || 1) : 0; },   // $bn a year for the state, above the usual customs

  /* ------------------------------------------------ computer countries */
  why(c, o) {   // what speaks for a higher tariff of c on o
    const V = TRADEV.tariff.ai, L = [], add = points(L), O = cname(o), r = Pol.rel(c, o), t = this.own(o, c) - TRADEV.tariff.usual; add('Tariffs make life dearer', -V.start); add(r < 0 ? `It dislikes ${O}` : `It likes ${O}`, -r * V.relations); if (t > 0) add(`${O} taxes its goods`, V.answer * Math.min(1.3, t / 0.2)); if (Pol.fam(c) === 'nat') add('Its nationalist government', V.nationalists); add(`It sells a lot to ${O}`, -100 * Trade.sold(c, o) / G.ec[c].gdp * V.sells); return L;
  },
  monthly() {
    const P = G.player, d = G.dip, S = TRADEV.tariff.steps, seen = new Set(); if (d.emb) d.emb = d.emb.filter(x => G.ec[x[0]] && G.ec[x[1]]); if (d.tar) for (const k in d.tar) if (!G.ec[Math.floor(k / 256)] || !G.ec[k % 256]) { this.put(Math.floor(k / 256), k % 256, TRADEV.tariff.usual); }
    const look = (c, o) => { if (c === P || c === o || !isState(c) || !isState(o) || atWar(c, o) || seen.has(c * 256 + o) || this.union(c, o) || Pol.hasTrade(c, o)) return; seen.add(c * 256 + o); const L = this.why(c, o), s = Causes.sum(L), now = this.own(c, o), i = S.indexOf(now), theirs = this.own(o, c); if (s > 0 && i < S.length - 1 && (now < Math.max(theirs, 0.1))) { this.set(c, o, S[i + 1]); this.tell(c, o, S[i + 1], best1(L)); } else if (s < -4 && now > TRADEV.tariff.usual) { this.set(c, o, S[i - 1]); this.tell(c, o, S[i - 1], ''); } };
    for (const k in { ...(d.tar || {}) }) { const a = Math.floor(k / 256), b = k % 256; if (rnd() < 0.5) look(b, a); if (rnd() < 0.3) look(a, b); } for (let c = 0; c < NC(); c++) if (rnd() < TRADEV.tariff.ai.chance && G.ec[c]) { const l = Trade.partners(c).slice(0, 8); if (l.length) look(c, pickOf(l)[0]); }
  },
  tell(c, o, v, why) { const P = G.player, t = `${cname(c)} takes ${Math.round(v * 100)}% on goods from ${o === P ? 'us' : cname(o)} now${why ? `. Reason: ${lowFirst(why)}` : ''}`; if (o === P) UI.notify(t, why ? 'bad' : 'good', M.countries[c].cap); logMsg(t, o === P ? (why ? 'bad' : 'good') : 'info', M.countries[c].cap); },
};

/* ---------------------------------------------------------------- energy as a weapon: a seller turns off the tap */
const Weapon = {
  // what speaks for c to stop selling energy to t
  why(c, t) {
    const V = TRADEV.weapon, L = [], add = points(L), Tn = cname(t), r = Pol.rel(c, t), dep = Trade.energy(t, c); add('A seller who turns off the tap is trusted less', -V.start); add(r < 0 ? `It dislikes ${Tn}` : `It likes ${Tn}`, -r * V.relations); if (Pol.sanctions(t, c) || Tariff.has(t, c)) add(`${Tn} has sanctions on it`, V.sanctions);
    for (const e of enemiesOf(c)) if (G.dip.aid.some(a => a.f === t && a.t === e)) { add(`${Tn} pays its enemy ${cname(e)}`, V.aid); break; } if (G.dip.claims.some(x => x.c === c && x.t === t)) add(`It claims land of ${Tn}`, V.claim); if (Strait.keys().some(s => Strait.rule(t, s, c) && Strait.holders(s).includes(t))) add(`${Tn} closes its straits to it`, V.back);
    add(`${Tn} needs it`, Math.min(12, dep * 40)); add('It earns money with it', -100 * Trade.sold(c, t) / G.ec[c].gdp * V.income); if (Deal.list().some(D => D.l.some(i => i.k === 'gas' && i.f === c && i.t === t))) add('It gave its word', -V.word); if (Causes.seen(c, t) > Causes.power(c) * 1.2 && Pol.neighbours(c).includes(t)) add(`It fears ${Tn}`, -V.fear); return L;
  },
  monthly() {
    const P = G.player; for (const x of [...((G.dip && G.dip.emb) || [])]) if (x[0] !== P && x[2] === 'energy' && G.day - x[3] > 90 && Causes.sum(this.why(x[0], x[1])) < -14 && rnd() < 0.4) Tariff.lift(x[0], x[1], x[2], 'relations are better');
    for (let c = 0; c < NC(); c++) { if (c === P || !isState(c) || !G.pol[c] || G.ec[c].eBal <= 0) continue; for (let t = 0; t < NC(); t++) { if (t === c || !isState(t) || atWar(c, t) || Pol.rel(c, t) > -15 || Trade.energy(t, c) < 0.04 || Tariff.get(c, t, 'energy') || rnd() > TRADEV.weapon.chance) continue; const L = this.why(c, t), s = Causes.sum(L); if (s <= 0) continue; const w = Squeeze.wish(c, t); if (t === P) { if (!Ops.cool('tap:' + c)) { Ops.setCool('tap:' + c, 200); if (w) this.card(c, w); else Tariff.stop(c, t, 'energy', lowFirst(best1(L))); } continue; } if (w && Causes.sum(Squeeze.why(c, t, { k: 'energy' }, w)) > 0) { Squeeze.yes(c, t, w); logMsg(`${cname(t)} gives in to ${cname(c)}, which threatened to stop its energy: ${lowFirst(INFV.asks[w].n)}`, 'info', M.countries[t].cap); } else Tariff.stop(c, t, 'energy', lowFirst(best1(L))); } }
  },
  card(c, w) { const C = cname(c), x = Tariff.stopLoss(c, G.player, 'energy'); UI.eventCard({ kind: 'diplomacy', title: `${C} threatens to stop our energy`, hex: M.countries[c].cap, text: `We get ${pct(Trade.energy(G.player, c))} of our energy from ${C}. It wants us to ${Squeeze.words(w, c)}. Otherwise it sells us nothing any more. That would cost us about ${Math.max(0, x.b).toFixed(1)}% of our output, and ${C} about ${Math.max(0, x.a).toFixed(1)}%.`, options: [{ label: 'Refuse', effect: `${C} stops selling energy to us.`, fn: deed('tapOff', c) }, { label: 'Do what it wants', effect: 'The energy goes on. Nationalists −6, and it may ask again.', fn: deed('tapYield', c, w) }] }); },
};

/* ---------------------------------------------------------------- a threat with trade: "do it, or we stop ...". lever: { k: 'energy' | 'all' } or { k: 'strait', s } */
const Squeeze = {
  levers(c, t) { const l = []; if (!atWar(c, t)) { if (Trade.energy(t, c) > 0.005 && !Tariff.get(c, t, 'energy')) l.push({ k: 'energy' }); if (Trade.between(c, t) > 0 && !Tariff.get(c, t, 'all')) l.push({ k: 'all' }); for (const s of Strait.of(c)) if (!Strait.holders(s).includes(t) && Strait.rule(c, s, t) < 2 && Strait.through(s, t) > 0) l.push({ k: 'strait', s }); } return l; },
  label: v => (v.k === 'energy' ? 'Stop selling them energy' : v.k === 'all' ? 'Stop all trade with them' : `Close ${Strait.name(v.s)} to them`),
  loss(c, t, v) { if (v.k !== 'strait') return Tariff.stopLoss(c, t, v.k); return { a: Strait.hurt2(c, v.s, t, c), b: Strait.hurt(c, v.s, t) }; },
  // the wish that a computer country has on t
  wish(c, t) { return ['unsanc', 'drop'].find(w => !this.no(c, t, w)); },
  no(c, t, w, x) { const s = Sway.step; try { Sway.step = () => 4; return Sway.no(c, t, w, x); } finally { Sway.step = s; } },   // a threat needs no influence
  words: (w, c) => ({ unsanc: 'lift our sanctions on it', drop: 'give up our claims on its land', trade: 'sign a trade deal with it', pass: 'let its brigades pass for a year' })[w] || lowFirst(INFV.asks[w].n),
  why(c, t, v, w, x) {
    const V = TRADEV.squeeze, L = [], add = points(L), C = cname(c), r = Pol.rel(c, t), z = this.loss(c, t, v).b; add('It does not like to be threatened', -V.start); add(v.k === 'energy' ? 'It cannot do without this energy' : v.k === 'all' ? `It needs the trade with ${C}` : 'Its ships need the strait', Math.min(70, z * V.loss) + (v.k === 'strait' ? V.strait : 0)); if (Pol.fam(t) === 'nat') add('Its government is too proud', -V.proud); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * V.relations); add(`Empty threats of ${C} before`, -Crisis.bluff(c) * CRISISV.bluff); add(`${C} would lose money itself`, -Math.min(20, Math.max(0, this.loss(c, t, v).a) * V.loss * 0.5));
    if (['pass', 'drop', 'unsanc'].includes(w)) Deal.worth(L, { k: w, y: 1 }, t, c, true); else if (w === 'trade') add('Trade is good for both', 8); else for (const y of Sway.why(c, t, w, x)) if (x != null && y[0].includes(cname(x)) || y[0] === 'Sanctions hurt both sides') L.push(y); return L;
  },
  yes(c, t, w, x) { const i = Pol.influence(c, t); Sway.give(c, t, w, x); const d = i - Pol.influence(c, t); if (d > 0) Pol.addInfluence(c, t, d); Pol.addRel(c, t, TRADEV.squeeze.no, -3, 'A threat'); World2.addGrudge(t, c, 10); grp(t, 5, -6); },
  run(c, t, v) { return v.k === 'strait' ? Strait.set(c, v.s, t, 2) : Tariff.stop(c, t, v.k); },
  start(c, t, v, w, x) { return Ops.start({ k: 'squeeze', c, t, v, w, x: x ?? null, days: TRADEV.squeeze.days * (0.8 + rnd() * 0.4) }); },
};
Strait.hurt2 = function (h, s, t, c) { const f = v => d => { d.close = d.close.filter(x => !(x[0] === h && x[1] === s && x[2] === t)); if (v) d.close.push([h, s, t, v, 0]); }; return Trade.loss(c, Trade.whatIf(f(2)), Trade.whatIf(f(0))); };   // what c loses when h closes it to t
OPX.squeeze = {
  label: o => `Our threat to ${cname(o.t)}: ${lowFirst(Squeeze.label(o.v))}`,
  run(o) {
    const { c, t, w, v } = o, x = o.x ?? undefined, T = cname(t), h = M.countries[t].cap, no = Squeeze.no(c, t, w, x) || (Squeeze.levers(c, t).some(y => y.k === v.k && y.s === v.s) ? '' : 'Nothing is left to threaten with'), L = no ? [] : Squeeze.why(c, t, v, w, x), ok = !no && Causes.sum(L) > 0, r0 = Pol.rel(c, t); if (ok) Squeeze.yes(c, t, w, x); else if (!no) Pol.addRel(c, t, TRADEV.squeeze.no, -2, 'A threat'); if (c !== G.player) return;
    Res.done(ok ? `${T} gives in` : `${T} does not give in`, null, null, 'rel:' + t, { c: t, h, bad: !ok, l: [{ k: 'rel:' + t, from: r0, to: Pol.rel(c, t) }], note: ok ? `${Sway.label(w, x)}.` : `Reason: ${lowFirst(no || worst(L))}.` });
    if (!ok && !no) UI.eventCard({ kind: 'diplomacy', title: `${T} does not give in`, hex: h, text: `We threatened: ${lowFirst(Squeeze.label(v)).replace('them', T)}. Now everybody looks at what we do.`, options: [{ label: 'Do it', effect: `${Squeeze.effect(c, t, v)}`, fn: deed('squeezeDo', t, v) }, { label: 'Leave it', effect: 'Our next threat is believed less. Legitimacy −2.', fn: deed('squeezeOff', t) }] });
  },
};
Squeeze.effect = (c, t, v) => { const z = Squeeze.loss(c, t, v), n = x => `${x >= 0 ? '−' : '+'}${Math.abs(x).toFixed(Math.abs(x) < 1 ? 2 : 1)}%`; return `Their output about ${n(z.b)}, ours ${n(z.a)}.`; };

/* ---------------------------------------------------------------- contracts and straits in a deal: more things that can be given (deals.js)
   { k: 'gas', g: which good, v, y }    { k: 'strait', s: which, y } stays open for the other    { k: 'shut', s, x: country, y } is closed to x */
Object.assign(Deal, {
  goods() { const l = []; for (const D of (G.dip && G.dip.deals) || []) for (const i of D.l) if (i.k === 'gas' && i.until > G.day && G.ec[i.f] && G.ec[i.t]) l.push({ f: i.f, t: i.t, g: i.g || 'gas', v: i.v }); return l; },
  goodsSig() { return this.goods().map(x => [x.f, x.t, x.g, x.v].join('-')).join(); },
  paySig() { return ((G.dip && G.dip.rep) || []).map(r => (r.deal ? [r.f, r.t, r.deal, r.amt].join('-') : '')).join(); },
  // energy that c gets and gives by deals, as long as it can come through
  gas(c) { let v = 0; for (const x of this.goods()) if (GOODS[x.g].group === 'energy' && (x.f === c || x.t === c) && Trade.open(x.f, x.t, x.g)) v += x.t === c ? x.v : -x.v; return v; },
  spare(c, g = 'gas') { const e = G.ec[c] || { eBal: 0 }, q = Trade.now(); if (!q) return Math.max(0, Math.floor(e.eBal)); const v = Math.max(0, q.S[g][c] - q.N[g][c]); return GOODS[g].group === 'energy' ? Math.floor(Math.min(v, Math.max(0, e.eBal))) : v >= 10 ? Math.floor(v) : +v.toPrecision(2); },
  // how much of g the country c buys abroad today without a contract: more than that it has no use for
  needs(c, g = 'gas') { const q = Trade.now(); if (!q || c >= q.n) return Infinity; let v = 0; for (let j = 0; j <= q.n; j++) v += q.F[g][j * q.m + c]; return GOODS[g].group === 'energy' ? Math.round(v) : +v.toPrecision(2); },
  // the most that f can sell to t
  room(f, t, g = 'gas') { return Math.min(this.spare(f, g), this.needs(t, g)); },
  unit: (c, g = 'gas') => GOODS[g].value * Trade.price(g) * (G.ec[c].cal || 1),
});
{
  const D = Deal, text = D.text, no = D.no, worth = D.worth, give = D.give, wants = D.wants, effect = D.effect; D.KINDS.push('strait', 'shut');
  D.text = function (it, from, to) { const yr = `${it.y} year${it.y > 1 ? 's' : ''}`; if (it.k === 'gas') return `${Trade.amount(it.g || 'gas', it.v)} of ${lowFirst(Trade.name(it.g || 'gas'))} a year for ${yr}`; if (it.k === 'strait') return `${Strait.name(it.s).replace(/^the/, 'The')}: open for ${to === G.player ? 'our' : 'their'} ships for ${yr}`; if (it.k === 'shut') return `${Strait.name(it.s).replace(/^the/, 'The')}: closed to ${it.x === G.player ? 'us' : cname(it.x)} for ${yr}`; return text.call(this, it, from, to); };
  D.no = function (it, from, to) {
    const us = from === G.player, W = us ? 'We' : 'They'; if (it.k === 'gas' && G.ec[from] && G.ec[to]) { const g = it.g || 'gas', s = this.spare(from, g); if (!(it.v > 0) || it.v > s + (GOODS[g].group === 'energy' ? 0.5 : 1e-9)) return `${W} have ${s ? `only ${Trade.amount(g, s)}` : `no ${lowFirst(Trade.name(g))}`} to spare`; if (!Trade.open(from, to, g)) return 'No way is open for these goods'; const n = this.needs(to, g); return it.v > n * 1.15 + (GOODS[g].group === 'energy' ? 0.5 : 1e-9) ? `${us ? 'They' : 'We'} buy only ${Trade.amount(g, n)} abroad` : ''; }
    if (it.k === 'strait' || it.k === 'shut') { if (!G.ec[from] || !G.ec[to]) return 'That country is gone'; if (!it.s || !Strait.holders(it.s).includes(from)) return `${W} hold no strait`; if (Strait.holders(it.s).includes(to)) return 'It is their own strait, too'; if (it.k === 'strait') return Strait.promised(from, it.s, to) ? `${W} promised that already` : ''; return it.x == null || !G.ec[it.x] || it.x === from || it.x === to ? 'Not possible' : Strait.holders(it.s).includes(it.x) ? 'They hold the other side' : atWar(from, it.x) || Strait.owes(from, it.s, it.x) ? 'It is closed to them already' : ''; } return no.call(this, it, from, to);
  };
  D.worth = function (L, it, c, o, gives) {
    const add = points(L), O = cname(o), S = TRADEV.strait.worth, e = G.ec[c];
    if (it.k === 'gas') {
      const g = it.g || 'gas', V = DEALV, n = lowFirst(Trade.name(g)), p = 100 * it.v * (it.part ?? 1) * this.unit(c, g) * this.years(it.y) / e.gdp, q = Trade.now(), believed = Math.min(1.2, Trust.of(o) / TRUSTV.usual); if (gives) { add(it.part < 1 ? 'It gets less than the market price' : `The ${n} brings money elsewhere`, -p * V.pays); return; } add(it.part < 1 ? 'It pays less than the market price' : `The ${n}`, p * V.gets * believed); if (!q) return;
      const en = GOODS[g].group === 'energy', need = en ? q.need[c] : q.N[g][c], lack = en ? Math.max(0, -e.eBal) : Math.max(0, q.N[g][c] - q.S[g][c]); if (lack > 0) add(en ? 'It is short of energy' : `It buys ${n} abroad`, V.gasNeed * Math.min(1, 3 * Math.min(it.v, lack) / Math.max(1e-6, need)) * (en ? 1 : 0.6)); const share = (en ? Trade.energy(c, o) : 0) + it.v / Math.max(1e-6, need), r = Pol.rel(c, o); add(`It would depend on ${O}`, r < -10 ? -V.gasDepend : -Math.max(0, share - 0.2) * Math.max(0, 40 - r) * 0.5); return;
    }
    if (it.k === 'strait') { const shut = Strait.state(it.s, gives ? o : c), who = gives ? o : c, t = 100 * Strait.through(it.s, who) / G.ec[who].gdp; if (!gives) { add(shut ? 'Its ships can pass again' : 'Its ships can always pass', shut ? S.open + Math.min(40, Math.max(0, Strait.hurt(o, it.s, c)) * S.through) : Math.min(12, t * S.through * S.safe)); return; } add('It ties its hands at the strait', -S.gives); if (shut) add(`It would open the strait to ${O}`, -S.gives - Math.max(0, -Pol.rel(c, o)) * 0.3); for (const k of enemiesOf(o)) if (Pol.allied(c, k)) add(`${cname(k)} is its ally`, -30); return; }
    if (it.k === 'shut') { const X = cname(it.x), r = Pol.rel(c, it.x); if (!gives) { add(atWar(c, it.x) ? `${X} loses its way by sea` : r < 0 ? `It dislikes ${X}` : `It likes ${X}`, atWar(c, it.x) ? S.enemy : -r * 0.2); return; } add('The world looks on', -S.look); add(r < 0 ? `It dislikes ${X}` : `It likes ${X}`, -r * 0.35 - (r > 0 ? 8 : 0)); add('It loses trade itself', -Math.min(30, Math.max(0, Strait.hurt2(c, it.s, it.x, c)) * S.shut)); if (Causes.seen(c, it.x) > Causes.power(c) * 1.1) add(`It fears how ${X} would answer`, -20); if (Pol.allied(c, it.x)) add(`${X} is its ally`, -60); return; }
    return worth.call(this, L, it, c, o, gives);
  };
  D.give = function (it, f, t, id) { const until = G.day + Math.round(365.25 * (it.y || 1)); if (it.k === 'strait') { Strait.set(f, it.s, t, 0, { deal: 1 }); return until; } if (it.k === 'shut') { Strait.set(f, it.s, it.x, 2, { deal: 1 }); return until; } return give.call(this, it, f, t, id); };
  D.wants = function (c) {
    const out = wants.call(this, c), ok = t => isState(t) && t !== c && !atWar(c, t); if (!Trade.ready()) return out; for (const s of Strait.keys()) if (Strait.state(s, c)) for (const h of Strait.who(s, c)) if (ok(h)) out.push({ D: { a: c, b: h, A: [], B: [{ k: 'strait', s, y: TRADEV.strait.worth.years }] }, y: 0 });
    // before a war or in one: the enemy should not get through
    for (const x of enemiesOf(c)) if (isState(x)) for (const s of Strait.keys()) if (Strait.through(s, x) > 0) for (const h of Strait.holders(s)) if (ok(h) && !this.no({ k: 'shut', s, x, y: 1 }, h, c)) out.push({ D: { a: c, b: h, A: [], B: [{ k: 'shut', s, x, y: 1 }] }, y: 0 });
    return out;
  };
  D.effect = function (x) { const P = G.player, mine = x.a === P ? x.A : x.B, l = [effect.call(this, x)]; for (const i of mine) { if (i.k === 'gas' && i.g && i.g !== 'gas') l.push(''); if (i.k === 'shut') l.push(`Relations with ${cname(i.x)} ${signed(TRADEV.strait.close.relations)}. Breaking it later costs trust.`); if (i.k === 'strait') l.push('We cannot close it to them without breaking our word.'); } return l.filter(Boolean).join(' '); };
}

/* ---------------------------------------------------------------- trade in the reasons of others */
{
  const L0 = (f, more) => function (...a) { const L = f.apply(this, a); if (L && Trade.ready()) more(points(L), ...a); return L; };
  // a war with a seller or a customer costs both, and who was cut off has a reason
  Causes.wish = L0(Causes.wish, (add, c, t) => { const T = cname(t), en = Trade.energy(c, t); add(`It needs energy from ${T}`, -Math.min(30, en * 60)); add(`It would lose its trade with ${T}`, -Math.min(20, 100 * Trade.between(c, t) / G.ec[c].gdp * 2.5)); if (Tariff.has(t, c)) add(`${T} stops goods for it`, 6 + 20 * Math.min(0.5, Trade.energy(c, t))); if (Strait.keys().some(s => Strait.holders(s).includes(t) && Strait.rule(t, s, c) && Strait.state(s, c))) add(`${T} closes a strait to it`, 10); });
  Causes.helpWhy = L0(Causes.helpWhy, (add, k, v, a) => { add(`It needs energy from ${cname(a)}`, -Math.min(25, Trade.energy(k, a) * 50)); const n = enemiesOf(a).filter(x => isState(x) && x !== v && x !== k).length, B = Causes.bound(k, v, a); if (n > 1) add(`${n} countries fight ${cname(a)} already`, -Math.min(30, (n - 1) * (B.kind === 'ally' ? 3 : 7))); });
  Sway.why = L0(Sway.why, (add, c, t, w, x) => { add('It needs our goods', Trade.lean(t, c)); if (x != null) add(`It needs goods from ${cname(x)}`, -Trade.lean(t, x)); });
  Sway.friendWhy = L0(Sway.friendWhy, (add, c, t) => add('It needs our goods', Trade.lean(t, c) * 0.5));
  { const m = Sway.month; Sway.month = function (c, t) { const L = m.call(this, c, t), l = Trade.ready() && !atWar(c, t) ? Trade.lean(t, c) / TRADEV.lean.most * TRADEV.lean.month : 0; if (l >= 0.02) L.splice(L.length - 1, 0, [this.need(t, c), l]); return L; }; Sway.need = (t, c) => (Trade.energy(t, c) * TRADEV.lean.energy >= Trade.food(t, c) * TRADEV.lean.food ? 'They need our energy' : 'They need our food'); }
  Deal.why = L0(Deal.why, (add, c, D) => { const o = c === D.a ? D.b : D.a; add(`It needs goods from ${cname(o)}`, Trade.lean(c, o) * 0.6); });
  Joint.why = L0(Joint.why, (add, k, a, t) => { add(`It needs energy from ${cname(t)}`, -Math.min(30, Trade.energy(k, t) * 60)); add(`Its trade with ${cname(t)}`, -Math.min(15, 100 * Trade.between(k, t) / G.ec[k].gdp * 1.5)); });
  { const s = Causes.sanctionChance; Causes.sanctionChance = function (k, a, b, cb) { const p = s.call(this, k, a, b, cb); return p && Trade.ready() ? within(p - Math.min(0.3, Trade.energy(k, a) * 0.6) - Math.min(0.15, Trade.between(k, a) / G.ec[k].gdp * 1.5), 0, 0.9) : p; }; }
  // influence through trade needs somebody who depends on us
  { const a = Sway.monthly; Sway.monthly = function () { if (Trade.ready()) { const q = Trade.now(), I = G.dip.inv || (G.dip.inv = {}); for (let c = 0; c < NC(); c++) if (isState(c)) for (let t = 0; t < NC(); t++) if (t !== c && isState(t) && !atWar(c, t) && !(I[c] && I[c][t]) && Trade.energy(t, c, q) > 0.15) Pol.addInfluence(c, t, 0.7); } return a.call(this); }; }
}
onDay(16, () => { if (G.dip && G.ec && G.pol && Trade.ready()) { Tariff.monthly(); Weapon.monthly(); Strait.monthly(); for (let c = 0; c < NC(); c++) if (c !== G.player && isState(c)) Works.ai(c); } });
saveStep('trade', () => { const d = G.dip; d.close = d.close || []; for (const t of d.straits || []) { const h = cidx('TUR'); if (h >= 0 && t !== h) d.close.push([h, 'turk', t, 2, G.day]); } delete d.straits; Trade.reset(); if (!G.fac) Works.make(); Trade.open_month(true); if (Trade.ready()) for (let c = 0; c < Trade.now().n; c++) { const e = G.ec[c]; if (e && e.trade0 != null) { const t = Trade.now().T[c]; e.trade0 += t - (e.trade || 0); e.trade = t; } } });   // no country gets richer or poorer because the rules of trade are new

// 5.8: energy at its real price and counted in full, old debt at the rate it was borrowed for. Nobody gets richer or poorer on the day of loading
saveStep('budgets', () => {
  const q = Trade.ready() ? Trade.now() : null;
  for (let c = 0; c < NC(); c++) {
    const e = G.ec[c], w = M.countries[c].w; if (!e) continue;
    if (e.debt0 == null) { e.share0 = w.debt / 100; e.paid = w.paid ?? w.rate; e.def0 = w.deficit; e.debt0 = Math.max(0, Math.min(e.debt, e.gdp0 * e.share0)) * Math.pow(1 - 1 / OLDDEBT, G.day / 30.4); }
    if (q && c < q.n && e.trade0 != null) { let t = q.T[c] + q.TE[c]; t -= Math.abs(t) * (e.sanctioned || 0) * Econ.SANC.trade; e.trade0 += t - (e.trade || 0); e.trade = t; }
  }
});
