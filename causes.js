/* Europe 2026: why things happen between countries (version 3.0). Every war, incident, dispute and promise has causes that anybody can read,
   and the computer decides by the same sums that the player sees. There are no pauses by the calendar: what a war costs (tired people,
   debts, broken gear, a bad name, an open border elsewhere) is what keeps a country quiet.
   All values: data/rules.json, "diplomacy". What they should lead to and how it is measured: design/values.md */
'use strict';

let WARV, HELPV, TRUSTV, WATCHV, CLAIMK, INCK, INCREASON;
fromData(({ rules: { diplomacy: R } }) => { ({ wars: WARV, helpers: HELPV, trust: TRUSTV, watch: WATCHV, claimKinds: CLAIMK, incidents: INCK, incidentReason: INCREASON } = R); });

const within = (v, a, b) => Math.max(a, Math.min(b, v));
const isState = c => !!(G.ec[c] && M.countries[c] && !['rebel', 'civil', 'watch'].includes(M.countries[c].kind));
const pairOf = (l, a, b) => l.some(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));

const Causes = {
  /* ------------------------------------------------ armies: counted once a day */
  army() {
    const o = this._a; if (o && o.g === G && o.day === G.day && o.len === G.units.length) return o;
    const n = new Array(NC()).fill(0), p = new Array(NC()).fill(0); for (const u of G.units) { n[u.c]++; p[u.c] += unitPower(u); }
    return (this._a = { g: G, day: G.day, len: G.units.length, n, p });
  },
  brigades(c) { return this.army().n[c] || 0; },
  power(c) { return (this.army().p[c] || 0) * (G.ec[c] ? G.ec[c].equip : 1); },
  // as "by" sees it: brigades can be counted, the rest only allies and spies know (Pol.seenPower)
  seen(by, t) { return by === t || Pol.allied(by, t) || ((G.dip.intel || {})[by * 128 + t] || 0) > G.day ? this.power(t) : this.brigades(t) * 8; },
  // the part of its army that its other wars hold, 0 to 0.85
  tied(c, but = -1) { let f = 0; for (const e of enemiesOf(c)) if (e !== but) f += this.seen(c, e); return f ? Math.min(0.85, f * 0.7 / Math.max(1, this.power(c))) : 0; },
  // how much a leader dares, 0 to 1: a character of its own, and more for hardliners
  nerve(c) { const p = G.pol[c]; if (!p) return 0.5; let h = 7; for (const x of String(p.leader.n)) h = Math.imul(h, 31) + x.charCodeAt(0) | 0; return within(seedShare(h) * 0.8 + (Parties.has(c, 'Hardliner') ? 0.2 : 0), 0, 1); },

  /* ------------------------------------------------ who helps a country that is attacked, and how likely */
  helpers(v, a) {
    const s = new Set(Pol.defenders(v)); for (let k = 0; k < NC(); k++) if (k !== v && k !== a && isState(k) && (Pol.rel(k, v) >= HELPV.friendFrom || Crisis.stands(k, v, a))) s.add(k);
    const out = []; for (const k of s) { if (k === a || k === v || !isState(k) || atWar(k, v) || atWar(k, a) || !this.brigades(k)) continue; const x = this.help(k, v, a); if (x.p >= 0.05) out.push(x); }
    return out.sort((x, y) => y.p * this.brigades(y.k) - x.p * this.brigades(x.k));
  },
  // what speaks for and against k fighting for v against a: [[text, points]]. 100 points are certain
  helpWhy(k, v, a, B = this.bound(k, v, a)) {
    const H = HELPV, L = [], add = (n, x) => { if (Math.abs(x) >= 0.5) L.push([n, x]); }, V = cname(v), A = cname(a), rel = Pol.rel(k, a), nb = Pol.neighbours(k), near = nb.includes(a) || nb.includes(v), tie = B.ally || B.guar || B.client;
    if (B.torn) add('It is allied with both', 0); else add(B.why[0].toUpperCase() + B.why.slice(1), B.ally ? H.ally : B.guar ? H.guarantee * Trust.promise(k) : B.client ? H.client : H.friend);
    add(`It likes ${V}`, Math.max(0, Pol.rel(k, v) - 50) * 0.5); add(rel < 0 ? `It dislikes ${A}` : `It likes ${A}`, -rel * 0.3); add(`${A} is seen as an aggressor`, (G.dip.aggr[a] || 0) * 0.15); if (Ambition.targets(a).includes(k)) add(`${A} wants its land too`, 12);
    add(`Its ${FAM[Pol.fam(k)] || ''} government`, (IDEO[Pol.fam(k)] || IDEO.cr).aggr * 0.3); add(near ? 'The war is next door' : 'It is far away', near ? H.near : !tie ? -H.farFriend : hasPort(k) && hasPort(v) ? -H.far * 0.4 : -H.far);
    add('Its people are tired of war', -G.cs[k].exh * H.tired); add('It fights other wars', -this.tied(k) * H.busy); add(`It fears ${A}`, -within((this.seen(k, a) * (1 - this.tied(a)) / Math.max(1, this.power(k) + this.seen(k, v)) - 1) * H.fear, 0, 35));
    if (truceOn(k, a)) add(`It signed a truce with ${A}`, -H.truce); if (Crisis.stands(k, v, a)) add(`It promised to stand with ${V}`, CRISISV.promise); if (!Crisis.fair(a, v)) add('The attack came without a warning', CRISISV.surprise.help);
    return L;
  },
  // what ties k to v, against a
  bound(k, v, a) {
    const ally = Pol.allied(k, v), guar = G.dip.guar.some(x => x[0] === k && x[1] === v), client = !!(G.client && (G.client[v] === k || G.client[k] === v)), V = cname(v);
    return { ally, guar, client, torn: ally && Pol.allied(k, a), kind: ally ? 'ally' : guar ? 'guarantee' : client ? 'client' : Crisis.stands(k, v, a) ? 'word' : '', why: ally ? `its alliance with ${V}` : guar ? `its guarantee for ${V}` : client ? `its friendly government stands with ${V}` : `its friendship with ${V}` };
  },
  // would k fight for v against a? { k, p: chance, bound: 'ally' | 'guarantee' | 'client' | 'word' (it promised so in a crisis) | '' , why }
  help(k, v, a) { const B = this.bound(k, v, a); return { k, p: within(this.sum(this.helpWhy(k, v, a, B)) / 100, 0, 0.97), bound: B.kind, why: B.why }; },
  sure: p => (p >= 0.75 ? 'sure' : p >= 0.4 ? 'likely' : p >= 0.12 ? 'maybe' : 'hardly'),
  // both sides of a war of a against t, as a sees them: what is free to fight, with the helpers of t counted by their chance
  odds(a, t) {
    const mine = this.power(a) * (1 - this.tied(a, t)), own = this.seen(a, t) * (1 - this.tied(t, a)), help = this.helpers(t, a); let more = 0; for (const x of help) more += x.p * (x.s = this.seen(a, x.k) * (1 - this.tied(x.k))) * (Pol.neighbours(x.k).some(n => n === a || n === t) ? 1 : 0.4);
    return { mine, own, help, theirs: own + more, ratio: mine / Math.max(1, own + more) };
  },

  // friends of the victim hold an attacker back, however strong he is: each by its chance and its size. o: from odds
  held(o, dare) {
    const W = WARV; let v = 0; const who = []; for (const x of o.help) { const s = W.friend * x.p * Math.min(1, W.friendSize * x.s / Math.max(1, o.mine)); v += s; if (s >= 1.5) who.push([x.k, s]); }
    return { v: Math.min(W.friendsMost, v) * (1 - dare / 3), who: who.sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => x[0]) };
  },

  /* ------------------------------------------------ who answers a war with sanctions */
  sanctionChance(k, a, b, cb) {
    if (k === a || k === b || !isState(k) || Pol.sanctions(k, a) || atWar(k, a)) return 0;
    return within(((cb ? -20 : 40) + (G.pol[k].gov === 'dem' ? 20 : -25) + Pol.rel(k, b) * 0.4 - Pol.rel(k, a) * 0.5 + (G.dip.aggr[a] || 0) * 0.2 - (Pol.hasTrade(k, a) ? 12 : 0) + (Crisis.fair(a, b) ? 0 : CRISISV.surprise.sanctions) - 30) / 100, 0, 0.9);
  },
  // expected: { n, loss: output lost at once in percent }
  sanctionsAfter(a, b, cb) {
    let n = 0, w = Pol.sanctionWeight(a); const w0 = w, tot = Pol.europeGDP || 1, nb = Pol.neighbours(a);
    for (let k = 0; k < NC(); k++) { const p = this.sanctionChance(k, a, b, cb); if (p < 0.05) continue; n += p; w += p * G.ec[k].gdp / tot * (nb.includes(k) ? 4 : 1.5); }
    return { n: Math.round(n), loss: Pol.sanctionLoss(a, w0, Math.min(0.8, w)) };
  },

  /* ------------------------------------------------ what speaks for and against a war of c on t: [[text, points]], or null when it cannot happen.
     The sum is the wish (Pol.warWish). Above zero a government begins to plan */
  wish(c, t) {
    if (c === t || !isState(t) || !isState(c) || atWar(c, t) || Pol.allied(c, t) || truceOn(c, t)) return null;
    const W = WARV, d = G.dip, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, gov = G.pol[c].gov, theirs = G.pol[t].gov, rel = Pol.rel(c, t), T = cname(t), cb = Pol.hasCB(c, t), e = G.ec[c], so = G.so[t], me = G.so[c];
    // causes
    add(rel < 0 ? `Bad relations with ${T}` : `Good relations with ${T}`, rel < 0 ? -rel * W.badRelations : -rel * W.goodRelations);
    if (cb) add(cb.ally != null ? `It helps ${cname(cb.ally)}` : cb.via != null && G.ec[cb.via] ? `${T} let brigades of ${cname(cb.via)} attack from its land` : cb.inc ? `What ${T} did to it` : cb.region >= 0 || cb.scope === 'country' ? `Its claim on ${claimName({ ...cb, t })}` : 'It has a reason for war', W.reason);
    const am = Ambition.targets(c).includes(t); if (am) { const will = Lesson.behind(c); add(will < 0.75 ? 'Its national ambition, which few at home share' : 'Its national ambition', W.ambition * (1 - Ambition.progress(c)) * will); }
    const f = World2.flash(c, t); if (f) add(`The dispute over ${f.place}`, f.heat * W.dispute);
    add('An old grudge', World2.grudge(c, t) * W.grudge); add(`Provocations of ${T}`, Provoke.count(t, c) * PROVOKEV.count);
    if (!(cb && cb.inc)) add(`Incidents caused by ${T}`, Math.min(18, Incident.guilt(t, c) * W.incidents));
    const o = this.odds(c, t), dare = this.nerve(c);
    if (o.ratio >= 1) add('It is stronger', Math.min(24, (o.ratio - 1) * W.stronger)); else add(dare > 0.8 ? 'The other side is stronger, but its leader takes risks' : 'The other side is stronger', -Math.min(130, (1 / Math.max(0.05, o.ratio) - 1) * W.weaker * (1.15 - dare)));
    const F = this.held(o, dare); if (F.v) add(F.who.length ? `${listTxt(F.who.map(cname))} would likely help ${T}` : `Others may help ${T}`, -F.v);
    add(`It attacked ${T} before and won nothing`, -Lesson.of(c, t)); add(`Its deals with ${T}`, -Lesson.deals(c, t)); if (Settle.on(f)) add(`Its agreement with ${T} over ${f.place}`, -W.talks.wish);
    const busy = this.tied(t, c); if (busy) add(`${T} fights another war`, busy * W.busy);
    const lost = Math.max(0, ...G.wars.filter(w => w.a === t || w.b === t).map(w => occupiedShareOf(w, t) || 0)); if (lost > 0.05) add(`${T} is losing land`, Math.min(35, lost * W.losing));
    if (so && so.civil) add(`Civil war in ${T}`, W.civilWar); else if (so && so.stab < 30) add(`Unrest in ${T}`, W.unrestThere);
    if (Watch.alarm(c, t) || Mass.find(t, c)) add(`Brigades of ${T} at its border`, W.theirBrigades * Math.min(1, this.seen(c, t) / Math.max(1, this.power(c))));
    add('Tension in Europe', (d.tension - 45) * W.tension);
    add(`Its ${FAM[Pol.fam(c)] || ''} government`, (IDEO[Pol.fam(c)] || IDEO.cr).aggr);
    if (gov === 'aut') add('Nobody at home can stop its leader', W.autocrat); else if (gov === 'hyb') add('Few at home can stop its leader', W.hybrid);
    if (gov !== 'dem' && me.stab < 35) add('A war would turn eyes away from trouble at home', 5);
    // costs
    add('No government goes to war lightly', -W.start);
    if (gov === 'dem') add('Its voters do not want a war', -W.democracy * (cb ? 0.7 : 1)); if (gov === 'dem' && theirs === 'dem') add('Both are democracies', -W.twoDemocracies * (cb ? 0.7 : 1));
    if (gov !== 'aut' && World2.pub(c, t) > 20) add(`Its people like ${T}`, -W.public);
    add('Its people are tired of war', -G.cs[c].exh * W.tired); add('Families mourn the last war', -Math.min(30, Soc.families(c).dead * SOLDV.dead) * W.mourning); add('It fights other wars', -this.tied(c, t) * W.ownWars);
    if (e.equip < 1) add('Its army lacks gear', -(1 - e.equip) * W.gear); const ir = AI.interest(c); if (ir > 0.08) add('Its debts', -(ir - 0.08) * W.debts);
    if (gov === 'dem' && me.stab < 45) add('Trouble at home', -(45 - me.stab) * W.homeTrouble);
    const back = this.exposed(c, t); if (back.v > 0) add(`Its border with ${cname(back.k)} would be open`, -back.v * W.openBorder);
    add('Europe sees it as an aggressor', -(d.aggr[c] || 0) * W.reputation); const s = this.sanctionsAfter(c, t, cb); add('Sanctions would follow', -Math.min(25, s.loss * W.sanctions));
    if (Pol.nap(c, t)) add('It gave its word not to attack', -W.pact); if (Pol.hasTrade(c, t)) add('Trade between them', -W.trade);
    if (t === G.player) add('Difficulty', { easy: -15, normal: 0, hard: 8 }[G.diff] || 0);
    return L;
  },
  sum: L => (L ? L.reduce((s, x) => s + x[1], 0) : null),
  // the most dangerous other neighbour that dislikes c: how open its border would be while the army is away, 0 to 1.5
  exposed(c, t) {
    let v = 0, who = -1; const p = Math.max(1, this.power(c)); for (const k of Pol.neighbours(c)) { if (k === t || !isState(k) || atWar(c, k) || Pol.allied(c, k)) continue; const r = Pol.rel(c, k); if (r > -20) continue; const x = Math.min(1.5, this.seen(c, k) * (1 - this.tied(k)) / p) * Math.min(1, -r / 60) * (Pol.nap(c, k) || truceOn(c, k) ? 0.4 : 1); if (x > v) { v = x; who = k; } }
    return { v, k: who };
  },
  // the reasons of a war as the window "Why?" shows them: what spoke for it, the strongest first, and the largest thing that spoke against it
  reasons(L, most = 5) { if (!L) return []; const up = L.filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, most).map(x => [x[0], Math.round(x[1])]), down = L.filter(x => x[1] <= -10 && x[0] !== 'No government goes to war lightly').sort((a, b) => a[1] - b[1])[0]; return down ? [...up, [down[0], Math.round(down[1])]] : up; },

  /* ------------------------------------------------ fear: which country threatens c the most. { k, v: 1 = as strong as we and our helpers }, or null */
  fear(c) {
    let b = null; const near = new Set(Pol.neighbours(c)); for (let k = 0; k < NC(); k++) if (k !== c && isState(k) && Ambition.targets(k).includes(c) && G.pol[k]) near.add(k);
    const own = this.power(c); for (const k of near) {
      if (k === c || !isState(k) || Pol.allied(c, k) || atWar(c, k)) continue; const r = Pol.rel(c, k), aim = Ambition.targets(k).includes(c), f = World2.flash(c, k); if (r > 0 && !Mass.find(k, c)) continue;
      const ill = Math.min(1, Math.max(0, -r) / 70) + (aim ? 0.35 : 0) + (f ? f.heat / 200 : 0) + (Mass.find(k, c) ? 0.6 : 0) + (G.dip.aggr[k] || 0) / 150; if (ill < 0.3) continue;
      const v = Math.min(4, this.seen(c, k) * (1 - this.tied(k) * 0.5) / Math.max(1, own + this.friends(c, k))) * ill; if (v > 0.3 && (!b || v > b.v)) b = { k, v };
    }
    return b;
  },

  // what those who would defend c against k can send
  friends(c, k) { let s = 0; for (const x of Pol.defenders(c)) if (x !== k) s += this.power(x) * ARMYV.enough.friends; return s; },
  // the same as fear, and a country that c does not like and that threatens an ally of c counts too
  danger(c) {
    let b = this.fear(c); const near = new Set(Pol.neighbours(c)), far = new Set();
    for (const a of Pol.defenders(c)) if (Pol.allied(a, c)) for (const k of Pol.neighbours(a)) if (!near.has(k) && k !== c && isState(k) && !Pol.allied(c, k) && !atWar(c, k) && Pol.rel(c, k) < 0) far.add(k);
    for (const k of far) { const ill = Math.min(1, -Pol.rel(c, k) / 70) + (G.dip.aggr[k] || 0) / 150; if (ill < 0.3) continue; const v = Math.min(4, this.seen(c, k) * (1 - this.tied(k) * 0.5) / Math.max(1, this.power(c) + this.friends(c, k))) * ill; if (v > 0.3 && (!b || v > b.v)) b = { k, v }; }
    return b;
  },

  /* ------------------------------------------------ before the player's war: the same sum that the computer uses */
  // Our output in this war, in percent, by the same rules as the monthly round: guests stay away, the sanctions of the first days, and no goods between us, our enemies and those who
  // punish us. later: when the others whom they will ask have joined. { now, later, n: how many punish us in the end }
  outLoss(a, b, cb, help) {
    const J = JOINTV, first = [], more = [], foes = [b, ...help.filter(x => x.p >= 0.4).map(x => x.k)], tot = Pol.europeGDP || 1, nb = Pol.neighbours(a), part = l => l.reduce((s, k) => s + G.ec[k].gdp / tot * (nb.includes(k) ? 4 : 1.5), 0), w0 = Pol.sanctionWeight(a);
    const worse = (cb ? 8 : 25) * J.foe + Math.max(0, Math.min(30, ((G.dip.aggr[a] || 0) + (cb ? 18 : 35)) * J.aggressor) - Math.min(30, (G.dip.aggr[a] || 0) * J.aggressor)); let p1 = 0;
    for (let k = 0; k < NC(); k++) { if (k === a || !isState(k) || !G.ec[k] || foes.includes(k) || Pol.sanctions(k, a)) continue; const p = this.sanctionChance(k, a, b, cb); p1 += p * G.ec[k].gdp / tot * (nb.includes(k) ? 4 : 1.5); if (p >= 0.5) first.push(k); if (p >= 0.5 || this.sum(Joint.why(k, b, a)) + worse > 0) more.push(k); }
    const own = ownHexes(a), tour = enemiesOf(a).length ? 0 : 50 * Econ.placeOut(own, a, undefined, 0) / Math.max(0.001, G.ec[a].gdp), q = Trade.ready() ? Trade.now() : null, goods = l => (q ? Math.max(0, Trade.loss(a, Trade.whatIf(d => { for (const k of [...foes, ...l]) d.sanc.push([k, a, 0]); d.trade = d.trade.filter(x => !(x.includes(a) && l.concat(foes).some(k => x.includes(k)))); }), q)) : 0);
    const sum = (w, l) => tour + Pol.sanctionLoss(a, w0, Math.min(0.8, w)) + goods(l), now = sum(w0 + p1, first); return { now, later: Math.max(now, sum(w0 + Math.max(p1, part(more)), more)), n: more.length };
  },
  forecast(a, b) {
    const cb = Pol.hasCB(a, b), o = this.odds(a, b), s = this.sanctionsAfter(a, b, cb), mates = enemiesOf(b).filter(k => k !== a);
    return { cb, ...o, help: o.help.filter(x => x.p >= 0.12), mates, sanc: s, out: this.outLoss(a, b, cb, o.help), room: facing(a, [b]).length * STACK, nap: !!Pol.nap(a, b), truce: truceOn(a, b), text: o.ratio >= 2 ? 'We are much stronger' : o.ratio >= 1.25 ? 'We are stronger' : o.ratio >= 0.8 ? 'Both sides are about as strong' : o.ratio >= 0.5 ? 'They are stronger' : 'They are much stronger' };
  },

  /* ------------------------------------------------ once a month */
  monthly() { Deal.monthly(); Fav.monthly(); Incident.monthly(); Dispute.monthly(); Trust.monthly(); Seek.monthly(); ClaimAI.monthly(); this.aid(); },
  // friends who stay out of a war send money to the side that was attacked, and stop when it is over or the friendship is
  aid() {
    const d = G.dip, P = G.player, gives = (f, t) => d.aid.some(x => x.f === f && x.t === t);
    for (const x of d.aid) if (x.f !== P && isState(x.t) && !(G.so[x.t] || {}).civil && (atWar(x.f, x.t) || Pol.rel(x.f, x.t) < 0 || (!enemiesOf(x.t).length && rnd() < 0.2))) x.end = 1; d.aid = d.aid.filter(x => !x.end);
    for (const w of G.wars) {
      const a = w.attacker, b = a === w.a ? w.b : w.a; if (a == null || w.help != null || !isState(b)) continue; const l = [];
      for (let k = 0; k < NC(); k++) { if (k === P || k === a || k === b || !isState(k) || !G.ec[k] || enemiesOf(k).length || gives(k, b)) continue; const s = Pol.rel(k, b) - Pol.rel(k, a) * 0.6 - AI.interest(k) * 150 - 45; if (s > 0 && rnd() < s / 250) { d.aid.push({ f: k, t: b, amt: Econ.aid(k, b) }); l.push(k); } }
      if (l.length) News.tell('pact', [b, a, ...l], `${cname(l[0])}${l.length > 1 ? ` and ${l.length - 1} other${l.length > 2 ? 's' : ''} send` : ' sends'} money to ${b === P ? 'us' : cname(b)}. Reason: ${a === P ? 'our attack' : `the attack of ${cname(a)}`}`, M.countries[b].cap, { k: b === P ? 'good' : 'info', to: b === P ? undefined : 'log' });
    }
  },
};

/* ---------------------------------------------------------------- trust: does a country keep its word? */
const Trust = {
  of(c) { return (G.dip.trust || {})[c] ?? TRUSTV.usual; },
  // c broke its word: kind = alliance, guarantee, pact, truce
  broke(c, kind, other) {
    const T = G.dip.trust || (G.dip.trust = {}), was = this.of(c); T[c] = Math.max(0, was - TRUSTV[kind]); if (c === G.player) Res.done(`We broke our word to ${cname(other)}`, null, null, 't', { bad: true, l: [{ k: 't', n: 'Trust in our word', from: String(Math.round(was)), to: String(Math.round(T[c])), g: -1 }], note: 'Others believe our promises less. It comes back slowly.' });
  },
  lose(c, v) { const T = G.dip.trust || (G.dip.trust = {}); T[c] = Math.max(0, this.of(c) - v); },
  // how much a guarantee of c is believed: its word, divided among all its promises. 0 to 1.2
  promise(c) { const n = G.dip.guar.filter(g => g[0] === c).length; return this.of(c) / TRUSTV.usual / (1 + TRUSTV.promises * Math.max(0, n - 1)); },
  monthly() { const T = G.dip.trust; if (!T) return; for (const c in T) { T[c] = Math.min(TRUSTV.usual, T[c] + TRUSTV.monthly); if (T[c] >= TRUSTV.usual) delete T[c]; } },
  // a broken word counts like worse relations when somebody asks for a pact
  less(c) { return Math.max(0, TRUSTV.usual - this.of(c)) * 0.6; },
};

/* ---------------------------------------------------------------- everybody counts the brigades at the border, on both sides */
// G.dip.watch: { u: { pair: how many usually stand there }, a: { pair: { s: day it began, n: how many more } } }. A pair: whose brigades * 256 + at whose border
const Watch = {
  EVERY: 5,
  data() { return G.dip.watch || (G.dip.watch = { u: {}, a: {} }); },
  // brigades next to the land of each other country
  count() {
    const m = new Map(), nb = M.nb, n = NC(); for (const u of G.units) { if (u.sail) continue; let a = -1, b = -1; for (let k = u.h * 6, e = k + 6; k < e; k++) { const j = nb[k]; if (j < 0) continue; const t = G.ctrl[j]; if (t === u.c || t >= n || t === a || t === b) continue; if (a < 0) a = t; else b = t; const q = u.c * 256 + t; m.set(q, (m.get(q) || 0) + 1); } } return m;
  },
  usual(c, t) { return this.data().u[c * 256 + t] || 0; },
  // is t worried about brigades of c? The entry or null
  alarm(t, c) { const x = this.data().a[c * 256 + t]; return x && x.on ? x : null; },
  // how many brigades t accepts at its border before it worries
  room(t, c) { return Math.max(WATCHV.least, Causes.brigades(t) * WATCHV.share) * (1 + Math.max(0, Pol.rel(t, c)) / 60); },
  tick() {
    if (G.day % this.EVERY) return; const D = this.data(), now = this.count(), first = !Object.keys(D.u).length, P = G.player; if (first) { for (const [q, n] of now) D.u[q] = n; return; }
    const more = q => (now.get(q) || 0) - (D.u[q] || 0), keys = new Set([...now.keys(), ...Object.keys(D.a).map(Number)]);
    for (const q of keys) {
      const c = q >> 8, t = q & 255, x = D.a[q]; if (!isState(c) || !isState(t) || atWar(c, t) || Pol.allied(c, t) || (enemiesOf(c).some(e => atWar(t, e)))) { delete D.a[q]; continue; }
      const m = Mass.find(c, t), answer = m && m.k === 'answer', busy = enemiesOf(c).some(e => isState(e) && Pol.neighbours(t).includes(e)) ? 0.5 : 1;   // it answers us, or it fights somebody next door
      const n = answer ? 0 : (more(q) - Math.max(0, more(t * 256 + c))) * busy, lim = this.room(t, c);
      if (n >= lim) {
        const y = x || (D.a[q] = { s: G.day, n }); y.n = Math.round(n); y.off = 0; if (G.day - y.s < WATCHV.days) continue; const began = !y.on; y.on = 1;
        if (began || G.day - y.last >= 10) { y.last = G.day; Pol.addRel(t, c, WATCHV.relations, 0, c === P ? 'Our brigades at their border' : 'Brigades at our border'); Dispute.stir(t, c, WATCHV.heat); if (t !== P) World2.addPub(t, c, -1); }
        if (began) this.say(c, t, y);
      } else if (x && (!x.on || n < lim * 0.5)) { if (!x.on || (x.off = (x.off || 0) + 1) >= 2) { delete D.a[q]; if (x.on && c === P) logMsg(`${cname(t)} no longer worries about our brigades at its border`, 'good', M.countries[t].cap); } }
    }
    // what stands there for long becomes usual
    for (const q of new Set([...now.keys(), ...Object.keys(D.u).map(Number)])) { const v = (D.u[q] || 0) + ((now.get(q) || 0) - (D.u[q] || 0)) * 0.03; if (v < 0.05) delete D.u[q]; else D.u[q] = Math.round(v * 100) / 100; }
  },
  say(c, t, y) {
    if (c === G.player) UI.notify(`${cname(t)} worries about our brigades at its border: ${y.n} more than usual. Relations fall as long as they stand there`, 'bad', facing(c, [t])[0] ?? M.countries[t].cap);
    else if (t !== G.player) News.tell('troops', [c, t], `${cname(t)} protests: ${y.n} more brigades of ${cname(c)} than usual stand at its border`, M.countries[t].cap, { to: 'log' });
  },
  // for the page of a country: what it thinks about our brigades there
  text(t) { const x = this.alarm(t, G.player); return x ? `They worry about our brigades at their border: ${x.n} more than usual. Relations ${signed(WATCHV.relations)} every ten days, and they may send their own` : ''; },
};

/* ---------------------------------------------------------------- incidents: somebody does something to somebody, for a reason */
// G.dip.inc: [{ id, a: who did it, v: to whom, k: kind, s: how bad (1 to 3), d: day, w: why, st: 1 they apologised, 2 they refused to }]
const Incident = {
  list() { return G.dip.inc || (G.dip.inc = []); },
  find(id) { return this.list().find(x => x.id === id); },
  // what a still owes v: every incident counts for a year, less and less. An apology settles it, a refusal doubles it
  guilt(a, v) { let g = 0; for (const x of this.list()) if (x.a === a && x.v === v && G.day - x.d < 365) g += x.s * (x.st === 1 ? 0 : x.st === 2 ? 2 : 1) * (1 - (G.day - x.d) / 730); return g; },
  // enough of them are a reason for war
  reason(a, v) { return this.guilt(a, v) >= INCREASON; },
  // why c would do something to t: [[text, points]]. Above zero it looks for a chance
  motive(c, t) {
    const L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, d = G.dip, rel = Pol.rel(c, t), T = cname(t), f = World2.flash(c, t), gov = G.pol[c].gov, plan = G.aiPlan && G.aiPlan[c] && G.aiPlan[c].t === t;
    add(`bad relations with ${T}`, -rel * 0.45); if (f) add(`the dispute over ${f.place}`, f.heat * 0.35); add(`an old grudge against ${T}`, World2.grudge(c, t) * 0.3); add(`what ${T} did to it`, Math.min(20, this.guilt(t, c) * 4));
    if (Pol.sanctions(t, c)) add(`the sanctions of ${T}`, 10); const foe = enemiesOf(c).find(e => d.aid.some(x => x.f === t && x.t === e) || Pol.allied(t, e)); if (foe != null) add(`${T} helps ${cname(foe)}`, 14);
    if (d.claims.some(x => x.c === c && x.t === t)) add(`its claim on land of ${T}`, 8); if (Ambition.targets(c).includes(t)) add('its national ambition', 7); if (plan) add(`it wants a reason for war on ${T}`, 18); if (Watch.alarm(c, t)) add(`the brigades of ${T} at its border`, 8);
    add('its government', (IDEO[Pol.fam(c)] || IDEO.cr).aggr * 0.4 + (gov === 'dem' ? -14 : gov === 'aut' ? 6 : 0)); add('restraint', -40);
    const r = Causes.seen(c, t) / Math.max(1, Causes.power(c)); if (r > 1) add('fear of an answer', -Math.min(25, (r - 1) * 8) * (1.2 - Causes.nerve(c)));
    let n = 0; for (const x of this.list()) if (x.a === c && x.v === t && G.day - x.d < 180) n += 1 - (G.day - x.d) / 180; if (n) add('it has made its point', -n * 20);
    return L;
  },
  // what c can do to t, not worse than its anger allows
  kinds(c, t, anger) {
    const near = Pol.neighbours(c).includes(t), sea = hasPort(c) && hasPort(t); return Object.keys(INCK).filter(k => { const K = INCK[k]; return K.size <= 1 + anger / 18 && (K.where === 'any' || ((K.where === 'border' || K.where === 'near') && near) || (K.where === 'sea' && sea)) && !(K.not && G.pol[c].gov === K.not); });
  },
  monthly() {
    const d = G.dip, P = G.player; d.inc = this.list().filter(x => G.day - x.d < 1095 && G.ec[x.a] && G.ec[x.v]);
    for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || M.countries[c].hexes <= 0 || !Causes.brigades(c)) continue;
      const who = new Set(Pol.neighbours(c)); for (const f of d.fp || []) if (f.a === c) who.add(f.b); else if (f.b === c) who.add(f.a); for (const s of d.sanc) if (s[1] === c) who.add(s[0]);
      let best = null; for (const t of who) { if (t === c || !isState(t) || atWar(c, t) || Pol.allied(c, t) || Pol.rel(c, t) > -5) continue; const L = this.motive(c, t), s = Causes.sum(L) + rnd() * 8; if (s > 0 && (!best || s > best.s)) best = { t, s, L }; }
      if (!best || rnd() > Math.min(0.4, best.s / 165)) continue; const ks = this.kinds(c, best.t, best.s); if (ks.length) this.make(c, best.t, pickOf(ks), best.L.filter(x => !['restraint', 'its government'].includes(x[0])).sort((x, y) => y[1] - x[1])[0][0]);
    }
  },
  // a line that belongs to this border is told only when it is about the same thing as the title and the picture
  LINE: { border: /\b(fire|rams|troops|forces|guards|soldiers)\b/i, air: /\b(jets|airspace)\b/i, drones: /\bdrones\b/i, migrants: /\bmigrants\b/i },
  // it happens. The victim feels it, and answers
  make(a, v, k, why, back = false) {
    const K = INCK[k], f = World2.flash(a, v), e = G.ec[v], P = G.player, L = this.list(), i = f && (K.where === 'border' || K.where === 'near') && f.by ? f.lines.map((_, n) => n).filter(n => f.by[n] === a && this.LINE[k] && this.LINE[k].test(f.lines[n])) : [], own = i.length && rnd() < 0.6 ? f.lines[pickOf(i)] : '';
    const x = { id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a, v, k, s: K.size, d: G.day, w: why }; L.push(x); x.t = own || K.t.replace('{a}', cname(a)).replace('{b}', cname(v));
    if (K.cost) e.debt += e.gdp * K.cost; if (K.gear) e.equip = Math.max(0.3, e.equip - K.gear); if (K.stability) stab(v, -K.stability);
    Pol.addRel(a, v, -1 - 2 * K.size, K.size > 1 ? -1 : 0, K.n); World2.addGrudge(v, a, 3 * K.size); World2.addPub(v, a, -4 * K.size); tense(a === P || v === P ? K.size * 0.4 : 0.15 * K.size); Dispute.stir(a, v, 4 * K.size, true);
    const reason = this.reason(a, v) && this.guilt(a, v) - x.s < INCREASON; News.tell('troops', [a, v], `${x.t}. Reason: ${why}`, M.countries[v].cap, { quiet: v === P, k: v === P ? 'bad' : 'info', to: a === P || v === P ? undefined : 'log' });
    if (v === P) this.card(x); else this.answer(x, back); if (reason && a === P) UI.notify(`${cname(v)} has a reason for war on us now: what we did to it this year`, 'bad'); return x;
  },
  // the chance that a says sorry to v: weaker countries and calm governments do, enemies seldom
  sorry(x) {
    const a = x.a, v = x.v, r = Causes.power(a) / Math.max(1, Causes.seen(a, v)); return within(0.36 + within((1 / Math.max(0.2, r) - 1) * 0.15, -0.15, 0.3) + Pol.rel(a, v) / 300 - (Pol.fam(a) === 'nat' ? 0.1 : 0) - (G.pol[a].gov === 'aut' ? 0.1 : 0) - (x.s - 1) * 0.05 + (Pol.hasTrade(a, v) ? 0.08 : 0) - (G.aiPlan && G.aiPlan[a] && G.aiPlan[a].t === v ? 0.3 : 0), 0.03, 0.85);
  },
  ask(x) {
    const ok = rnd() < this.sorry(x), a = x.a, v = x.v; if (ok) { x.st = 1; Pol.addRel(a, v, 6, 1, 'An apology'); World2.addGrudge(v, a, -4 * x.s); Dispute.stir(a, v, -8); } else { x.st = 2; Pol.addRel(a, v, -4, 0, 'No apology'); Dispute.stir(a, v, 4); }
    return ok;
  },
  // brigades to the border for two months (Mass takes them there)
  guard(v, a, days = 60) { const l = G.dip.guard || (G.dip.guard = []), y = l.find(z => z.c === v && z.t === a); if (y) y.until = Math.max(y.until, G.day + days); else l.push({ c: v, t: a, until: G.day + days }); Dispute.stir(v, a, 3); },
  // a computer country answers by its character and its strength. back: it is an answer already, so nobody pays it back on the same day
  answer(x, back) {
    const v = x.v, a = x.a, gov = G.pol[v].gov, fam = Pol.fam(v), hawk = fam === 'nat' || gov === 'aut', r = Causes.power(v) / Math.max(1, Causes.seen(v, a)), g = this.guilt(a, v), near = Pol.neighbours(v).includes(a), O = [];
    O.push(['sorry', 30 + (gov === 'dem' ? 10 : 0)], ['let', 25 + (r < 0.5 ? 20 : 0) - x.s * 6]); if (near && x.s >= 2) O.push(['guard', 12 * x.s + (hawk ? 10 : 0)]); O.push(['expel', 15 + 5 * x.s]);
    if (g >= 4 && !Pol.sanctions(v, a) && Pol.sanctionCost(a, v) < 0.02) O.push(['sanction', g * 3 + (gov === 'dem' ? 10 : -5)]); if (!back && r > 0.4 && !(gov === 'dem' && fam !== 'nat')) O.push(['kind', (hawk ? 18 : 6) * Math.min(1.5, r)]);
    let w = O.reduce((s, o) => s + o[1], 0) * rnd(), how = 'let'; for (const o of O) if ((w -= o[1]) <= 0) { how = o[0]; break; }
    const us = a === G.player, A = us ? 'us' : cname(a), say = (t, k = 'info') => logMsg(t, us ? 'bad' : k, M.countries[v].cap);
    if (how === 'sorry') {
      if (us) { if (!Ops.cool('askus:' + v)) { Ops.setCool('askus:' + v, 30); this.askCard(x); } return; }
      const ok = this.ask(x); say(ok ? `${cname(a)} apologises to ${cname(v)}` : `${cname(a)} refuses to apologise to ${cname(v)}`);
    } else if (how === 'guard') { this.guard(v, a); say(`${cname(v)} sends brigades to the border with ${A}`); } else if (how === 'expel') { Pol.addRel(v, a, -5, 0, 'Diplomats expelled'); say(`${cname(v)} expels diplomats of ${us ? 'ours' : cname(a)}`); }
    else if (how === 'sanction') { Pol.addRel(v, a, -8, 0, 'Sanctions'); Pol.sanction(v, a, `incidents caused by ${us ? 'us' : cname(a)}`); } else if (how === 'kind') { const ks = this.kinds(v, a, 18 * x.s); if (ks.length) this.make(v, a, ks.includes(x.k) ? x.k : pickOf(ks), `what ${us ? 'we' : cname(a)} did before`, true); }
  },
  range(p) { const lo = Math.round(within(p - 0.08, 0.02, 0.9) * 20) * 5, hi = Math.round(within(p + 0.08, 0.07, 0.95) * 20) * 5; return lo === hi ? `about ${hi}%` : `${lo} to ${hi}%`; },
  text(x) { const g = this.guilt(x.a, x.v), n = this.list().filter(y => y.a === x.a && y.v === x.v && G.day - y.d < 365).length; return `${n > 1 ? `${n} incidents this year. ` : ''}${g >= INCREASON ? 'Together they are a reason for war.' : `They are a reason for war at ${INCREASON} points, now ${g.toFixed(1).replace(/\.0$/, '')}.`}`; },
  // the player decides
  card(x) {
    const a = x.a, A = cname(a), P = G.player, near = Pol.neighbours(P).includes(a), K = INCK[x.k], loss = [K.cost && `Damage: ${money(G.ec[P].gdp * K.cost)}.`, K.gear && `Equipment −${Math.round(K.gear * 100)}%.`, K.stability && `Stability −${K.stability}.`].filter(Boolean).join(' '), sanc = Pol.sanctions(P, a), ks = this.kinds(P, a, 18 * x.s), kind = ks.includes(x.k) ? x.k : ks[ks.length - 1];
    UI.eventCard({ kind: 'war', title: K.n, hex: near ? facing(P, [a])[0] ?? M.countries[a].cap : M.countries[a].cap, text: `${x.t}. They do it because of ${x.w.replace(/^it wants/, 'a plan: it wants').replace(/^its /, 'their ')}. ${loss ? loss + ' ' : ''}${this.text(x)}`,
      options: [{ label: 'Demand an apology', effect: `An answer in a week. Chance ${this.range(this.sorry(x))}. If they refuse, the incident counts double.`, fn: deed('incSorry', x.id) },
        ...(near ? [{ label: 'Guard the border', effect: `Tension there +6, war support +4. ${A} sees that we are ready.`, fn: deed('incGuard', x.id) }] : []),
        { label: sanc ? 'Expel their diplomats' : 'Expel diplomats and prepare sanctions', effect: `Relations −8, nationalists +3.${sanc ? '' : ' Sanctions start in three weeks.'}`, fn: deed('incExpel', x.id) },
        ...(kind ? [{ label: `Answer in kind: ${INCK[kind].n.toLowerCase()}`, effect: `Relations −${1 + 2 * INCK[kind].size}, nationalists +5. It counts as an incident of ours, and they may answer.`, fn: deed('incKind', x.id, kind) }] : []),
        { label: 'Let it go', effect: 'Tension there −4. Nationalists −3. It still counts for a year.', fn: deed('incLet', x.id) }] });
  },
  // they want an apology from us
  askCard(x) {
    UI.eventCard({ kind: 'diplomacy', title: `${cname(x.v)} demands an apology`, hex: M.countries[x.v].cap, text: `${x.t}. ${cname(x.v)} wants us to say sorry. ${INCREASON} points are a reason for war against us, now ${this.guilt(x.a, x.v).toFixed(1).replace(/\.0$/, '')}.`,
      options: [{ label: 'Apologise', effect: 'Relations +6, the incident is settled. Nationalists −4.', fn: deed('incYield', x.id) }, { label: 'Refuse', effect: 'Relations −4. The incident counts double.', fn: deed('incRefuse', x.id) }] });
  },
};

/* ---------------------------------------------------------------- disputes: they begin, grow, cool down and end by causes */
const Dispute = {
  // what holds the tension between a and b up or down: [[text, points]]
  why(a, b, f = World2.flash(a, b)) {
    const L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, d = G.dip, rel = Pol.rel(a, b); if (f && f.base) add('Old history', f.base);
    for (const cl of d.claims) if ((cl.c === a && cl.t === b) || (cl.c === b && cl.t === a)) add(`The claim of ${cname(cl.c)} on ${claimName(cl)}`, 8 + 2 * cl.step);
    for (const [x, y] of [[a, b], [b, a]]) { if (Ambition.targets(x).includes(y) && !(G.amb[x] || {}).done) add(`The ambition of ${cname(x)}`, 7); const g = Incident.guilt(x, y); if (g) add(`Incidents caused by ${cname(x)}`, Math.min(18, g * 2.2)); if (Watch.alarm(y, x)) add(`Brigades of ${cname(x)} at the border`, 8); }
    if (rel < -20) add('Bad relations', (-rel - 20) * 0.28); else if (rel > 10) add('Good relations', -(rel - 10) * 0.4); if (Settle.on(f)) add('Their agreement', -WARV.talks.heat); add('Grudges', (World2.grudge(a, b) + World2.grudge(b, a)) * 0.15);
    for (const x of [a, b]) { const fam = Pol.fam(x); if (fam === 'nat') add(`Nationalists govern ${cname(x)}`, 5); else if (fam === 'lib' || fam === 'green') add(`A calm government in ${cname(x)}`, -4); if (G.pol[x] && G.pol[x].gov === 'aut') add(`Nobody checks the leader of ${cname(x)}`, 3); }
    add(d.tension > 45 ? 'Tension in Europe' : 'Quiet times in Europe', (d.tension - 45) * 0.2); if (Pol.allied(a, b)) add('They are allies', -30); else if (Pol.nap(a, b)) add('Their pact', -15); if (truceOn(a, b)) add('The truce', -10); return L;
  },
  // tension goes up or down at once. born: a quarrel may begin with it
  stir(a, b, v, born = false) { let f = World2.flash(a, b); if (!f && v > 0 && born && Pol.rel(a, b) < 0) f = this.begin(a, b, 5); if (f) f.heat = within(f.heat + v, 0, 100); return f; },
  begin(a, b, heat) {
    const cl = G.dip.claims.find(x => (x.c === a && x.t === b) || (x.c === b && x.t === a)), near = Pol.neighbours(a).includes(b), f = { a, b, heat, base: 0, place: cl ? claimName(cl) : near ? `the border between ${cname(a)} and ${cname(b)}` : `what ${cname(a)} did to ${cname(b)}`, lines: [], last: G.day, since: G.day }; (G.dip.fp = G.dip.fp || []).push(f); return f;
  },
  monthly() {
    const d = G.dip, P = G.player;
    for (const f of d.frozen || []) if (!World2.flash(f.p, f.b)) { const x = this.begin(f.p, f.b, 40); x.base = 35; x.place = cname(f.b); }
    d.fp = (d.fp || []).filter(f => f.a < NC() && f.b < NC() && M.countries[f.a].hexes > 0 && M.countries[f.b].hexes > 0);
    // neighbours who come to hate each other quarrel about something
    for (let a = 0; a < NC(); a++) if (isState(a)) for (const b of Pol.neighbours(a)) if (a < b && isState(b) && !atWar(a, b) && !World2.flash(a, b) && Pol.rel(a, b) < -15) {
      const s = Causes.sum(this.why(a, b, null)); if (s < 20 || rnd() > 0.3) continue; const f = this.begin(a, b, s * 0.6), w = this.why(a, b, f).sort((x, y) => y[1] - x[1])[0];
      News.tell('troops', [a, b], `A dispute begins between ${cname(a)} and ${cname(b)}. Reason: ${w[0][0].toLowerCase() + w[0].slice(1)}`, M.countries[b].cap, { to: a === P || b === P ? undefined : 'log', k: a === P || b === P ? 'bad' : 'info' });
    }
    const over = []; for (const f of d.fp) {
      if (atWar(f.a, f.b)) { f.heat = Math.min(100, f.heat + 2); continue; } const us = f.a === P || f.b === P;
      f.base *= 0.992; if (f.base < 1) f.base = 0; const tgt = within(Causes.sum(this.why(f.a, f.b, f)), 0, 100); f.heat = within(f.heat + (tgt - f.heat) * 0.12 + (rnd() * 4 - 2), 0, 100);
      if (tgt < 6 && f.heat < 8 && !f.base) { over.push(f); if (us || tgt < -10) logMsg(`The dispute over ${f.place} between ${cname(f.a)} and ${cname(f.b)} is settled`, us ? 'good' : 'info'); continue; }
      if (f.heat >= 75 && !f.mob) { f.mob = true; News.tell('troops', [f.a, f.b], `${cname(f.a)} and ${cname(f.b)} mobilise troops. Reason: the dispute over ${f.place}, tension ${Math.round(f.heat)} of 100. War is close`, M.countries[f.a].cap, { k: us ? 'bad' : 'info' }); } if (f.heat < 60) f.mob = false;
    }
    if (over.length) d.fp = d.fp.filter(f => !over.includes(f));
  },
};

/* ---------------------------------------------------------------- friends look for protection, by fear */
const Seek = {
  // what an alliance with k is worth to c against the country it fears
  friend(c, foe) {
    let b = null; for (let k = 0; k < NC(); k++) {
      if (k === c || k === foe || !isState(k) || Pol.allied(c, k) || atWar(c, k) || Pol.allied(k, foe)) continue; const r = Pol.rel(c, k); if (r < 45) continue;
      const help = this.takes(c, k, foe), nb = Pol.neighbours(k), s = Math.min(1.5, Causes.power(k) / Math.max(1, Causes.power(c))) * 30 + r * 0.5 + (nb.includes(foe) ? 15 : 0) + (nb.includes(c) ? 10 : 0) - (Pol.rel(k, foe) > 0 ? 30 : 0); if (!help) continue; if (!b || s > b.s) b = { k, s };
    }
    return b && b.k;
  },
  // does k want to be bound to c, whose danger is foe? The player decides himself
  takes(c, k, foe) { if (k === G.player) return Pol.rel(c, k) >= 55 && !Ops.cool('askally:' + c) && !Ops.cool('askally'); if (!Pol.wouldAccept(c, k, 'alliance').ok) return false; const own = Pol.rel(k, foe); return own < -15 || Pol.rel(c, k) >= 80; },
  monthly() {
    const d = G.dip, P = G.player; for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || !Causes.brigades(c)) continue; const f = Causes.fear(c); if (!f || f.v < 0.6 || rnd() > Math.min(0.35, f.v * 0.12)) continue; const k = this.friend(c, f.k); if (k == null) continue;
      if (k === P) { Ops.setCool('askally:' + c, 400); Ops.setCool('askally', 60); this.card(c, f.k); continue; }
      d.allies.push([c, k]); Pol.addRel(c, k, 5, 0, 'Alliance signed'); Pass.dirty(); News.tell('pact', [c, k], `${cname(c)} and ${cname(k)} form an alliance. Reason: ${cname(c)} fears ${cname(f.k)}${Pol.rel(k, f.k) < -15 ? `, and ${cname(k)} dislikes it` : ''}`, M.countries[c].cap, { to: Math.min(M.countries[c].hexes, M.countries[k].hexes) < 8 ? 'log' : undefined });
    }
  },
  card(c, foe) {
    const war = Pol.pactWar(c); UI.eventCard({ kind: 'diplomacy', title: `${cname(c)} asks for an alliance`, hex: M.countries[c].cap, text: `${cname(c)} fears ${cname(foe)} and wants an alliance with us: we defend each other when one is attacked. ${this.brig(c)}${war ? ' ' + war : ''}`,
      options: [{ label: 'Sign it', effect: `Relations with ${cname(c)} +5. If ${cname(foe)} attacks them, we are asked to fight.`, fn: deed('ally', c) }, { label: 'Refuse', effect: `Relations with ${cname(c)} −4.`, fn: deed('rel', c, -4) }] });
  },
  brig(c) { const n = Causes.brigades(c); return `Their army has ${n} brigade${n === 1 ? '' : 's'}.`; },
};

/* ---------------------------------------------------------------- claims on any land. kind: kin, history, border or any */
const ClaimAI = {
  // land that once belonged to c, by the data, and that somebody else owns today: [region, owner]
  // the regions with their hexes are looked up once, who owns them every time
  past(c) {
    const K = this._past && this._past.m === M.countries ? this._past.v : (this._past = { m: M.countries, v: {} }).v, L = K[c] || (K[c] = (defOf(c).history || []).map(([a3, n]) => M.regions.findIndex(x => x.n === n && M.countries[x.c] && M.countries[x.c].a3 === a3)).filter(r => r >= 0).map(r => [r, M.playable.filter(h => M.region[h] === r)]));
    const out = []; for (const [r, hs] of L) for (const h of hs) if (G.owner[h] !== c && isState(G.owner[h])) { out.push([r, G.owner[h]]); break; } return out;
  },
  // of what kind a claim of c on region r of t is
  kind(c, t, r) { return (Pol.kinRegions(c, t).find(k => k.r === r) || { share: 0 }).share >= 20 ? 'kin' : this.past(c).some(x => x[0] === r) || (G.amb[c] && G.amb[c].rr.includes(r)) ? 'history' : this.edge(c, t).has(r) ? 'border' : 'any'; },
  // regions of t next to our land
  edge(c, t) { const s = new Set(); for (const h of facing(c, [t])) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.owner[j] === t) s.add(M.region[j]); } return s; },
  regions(t) { const s = new Set(); for (const h of landLists('owner').l[t] || []) s.add(M.region[h]); return [...s]; },
  // what speaks for a claim of c on this land, in points
  worth(c, t, r, kind) {
    const f = World2.flash(c, t), gov = G.pol[c].gov, I = IDEO[Pol.fam(c)] || IDEO.cr, ratio = Causes.power(c) / Math.max(1, Causes.seen(c, t)), share = kind === 'kin' ? (Pol.kinRegions(c, t).find(k => k.r === r) || { share: 0 }).share : 0;
    return share * 0.4 + (Ambition.targets(c).includes(t) ? 20 : 0) + (kind === 'history' ? 12 : kind === 'border' ? 2 : 0) + (f ? f.heat * 0.25 : 0) - Pol.rel(c, t) * 0.3 + I.aggr * 0.8 + (gov === 'dem' ? -14 : 8) + (gov === 'dem' && G.pol[t].gov === 'dem' ? -14 : 0) + within((ratio - 1) * 12, -25, 14) - (Pol.hasTrade(c, t) ? 6 : 0) - G.cs[c].exh * 0.3 - Causes.tied(c) * 25 - 42;
  },
  monthly() {
    const d = G.dip, P = G.player; for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || M.countries[c].dyn || d.claims.some(x => x.c === c) || !Causes.brigades(c) || rnd() > 0.34) continue; let best = null; const look = (t, r, kind) => { if (t === c || !isState(t) || atWar(c, t) || Pol.allied(c, t) || Ops.cool('claim:' + c + ':' + t)) return; const s = this.worth(c, t, r, kind); if (s > 0 && (!best || s > best.s)) best = { t, r, kind, s }; };
      const am = G.amb[c], near = new Set([...Pol.neighbours(c), ...Ambition.targets(c)]);
      for (const t of near) if (isState(t)) { for (const k of Pol.kinRegions(c, t).slice(0, 2)) if (k.share >= 20) look(t, k.r, 'kin'); if (Pol.rel(c, t) < -25) for (const r of [...this.edge(c, t)].slice(0, 2)) look(t, r, this.kind(c, t, r)); if (am && am.k === 'take' && am.t.includes(t)) look(t, -1, 'history'); }
      for (const [r, t] of this.past(c)) look(t, r, this.kind(c, t, r)); if (am) for (const r of am.rr) { const h = M.playable.find(x => M.region[x] === r && G.owner[x] !== c); if (h !== undefined) look(G.owner[h], r, 'history'); }
      if (best && rnd() < Math.min(0.5, best.s / 60)) Pol.startClaim(c, best.t, best.r, best.kind, best.r < 0 ? 'country' : 'region');
    }
  },
};

/* ---------------------------------------------------------------- joined to the rest of the game */
// an envoy asks for an apology: the answer comes after a week
OPX.sorry = {
  label: o => `Waiting for an apology of ${cname(o.t)}`,
  run(o) {
    const x = Incident.find(o.inc); if (!x || atWar(o.c, o.t)) return; const r = Pol.rel(o.c, o.t), was = Pol.hasCB(o.c, o.t), ok = Incident.ask(x), cb = !was && Pol.hasCB(o.c, o.t);
    if (o.c === G.player) Res.done(ok ? `${cname(o.t)} apologises` : `${cname(o.t)} refuses to apologise`, null, null, 'rel:' + o.t, { c: o.t, h: M.countries[o.t].cap, bad: !ok, l: [{ k: 'rel:' + o.t, from: r, to: Pol.rel(o.c, o.t) }, ...(cb ? [{ k: 't', n: 'Reason for war', from: 'no', to: 'yes', g: 1 }] : [])], note: ok ? 'The incident is settled.' : `The incident counts double. ${Incident.text(x)}` });
  },
};
{
  // agents who are caught are an incident between the two countries, for everybody in the same way
  const run = Pol.spyResolve; Pol.spyResolve = function (o, quiet) { const r = run.call(this, o, quiet); if (r && r.caught && o.c !== o.t && G.ec[o.t] && !atWar(o.c, o.t)) { const L = Incident.list(); L.push({ id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a: o.c, v: o.t, k: 'spy', s: 1, d: G.day, w: 'its secret services', t: INCK.spy.t.replace('{a}', cname(o.c)).replace('{b}', cname(o.t)) }); Dispute.stir(o.c, o.t, 3); } return r; };
  // who broke its word is believed less
  const acc = Pol.wouldAccept.bind(Pol); Pol.wouldAccept = function (from, to, kind) {
    const r = acc(from, to, kind), less = Trust.less(from); if (!r.ok || less < 1 || !['alliance', 'join', 'nap'].includes(kind)) return r; const need = { alliance: this.common(from, to) >= 0 ? 50 : 70, join: 40, nap: 0 }[kind], rel = this.rel(from, to);
    return rel - less >= need ? r : { ok: false, why: `${from === G.player ? 'We' : cname(from)} broke ${from === G.player ? 'our' : 'its'} word: trust ${Math.round(Trust.of(from))} of ${TRUSTV.usual}. They need relations of ${Math.ceil(need + less)} or more (now ${rel < 0 ? '−' + -rel : rel})` };
  };
}
// older saves: alliances and pacts stay. Disputes learn who does what in their news, the end of the fixed pauses needs nothing
saveStep('causes', () => {
  const D = DATA.start.disputes; for (const f of G.dip.fp || []) { const x = D.find(y => { const [a, b] = y.between.map(cidx); return (a === f.a && b === f.b) || (a === f.b && b === f.a); }); if (x) { f.lines = x.news; f.by = x.by.map(cidx); } if (f.base) f.base *= 0.7; }
  for (const w of G.wars) if (!w.causes && isState(w.a) && isState(w.b)) w.causes = [[w.why || (w.attacker != null ? 'The reasons were not written down in an older version of the game' : 'It came to help'), 0]];
});
