/* Europe 2026: deals on any terms (version 3.1), favours, and calling others into a war.
   A deal has two sides and a list of things that each gives: land, money, gas, passage, recognition, or its word. Each side adds up what the
   deal is worth to it: a list [[text, points]] like everywhere in causes.js. Above zero it signs. The player reads the same list before he sends the envoy.
   What was promised is kept in G.dip.deals and G.dip.prom. Who breaks it is believed less (Trust).
   All values: data/rules.json, "diplomacy", deal and favours. What they should lead to: design/values.md */
'use strict';

let DEALV, FAVV;
fromData(({ rules: { diplomacy: R } }) => { ({ deal: DEALV, favours: FAVV } = R); });

/* A thing in a deal, always plain data:
   { k: 'land', d: [districts] }    { k: 'money', v: $bn, y: years, 0 = at once }    { k: 'gas', v: units of energy a year, y: years }    { k: 'pass', y: years }
   { k: 'promise', d: [districts], x: whose land it is today } to be given when the land is won. The same land can be promised to two countries
   { k: 'recog', x: country }    { k: 'drop' } gives up its claims on the land of the other    { k: 'leave', x: country } does not touch x    { k: 'unsanc' } ends its sanctions */
// a reason inside a sentence: small first letter, but the name of a country keeps its own
const lowFirst = t => (M.countries.some((c, k) => c && t.startsWith(cname(k))) ? t : t[0].toLowerCase() + t.slice(1));
const Deal = {
  KINDS: ['land', 'promise', 'money', 'gas', 'pass', 'recog', 'drop', 'unsanc', 'leave'],
  list() { return G.dip.deals || (G.dip.deals = []); },
  points: L => Causes.sum(L),

  /* ------------------------------------------------ the things */
  // the hexes that this thing means: land that "from" owns and holds. foe: land that has to be won from it first
  hexes(it, from) { const l = []; for (const d of it.d || []) for (const h of Peace.distHexes(d)) if (G.owner[h] === from && G.ctrl[h] === from) l.push(h); return l; },
  districts(c) { const s = new Set(); for (const h of landLists('owner').l[c] || []) if (G.ctrl[h] === c) s.add(M.district[h]); return s; },
  // the state that x broke away from, or -1
  parent(x) { return M.countries[x].dyn ? M.countries[x].parent ?? -1 : defOf(x).brokeFrom ? cidx(defOf(x).brokeFrom) : -1; },
  spare(c) { return Math.max(0, Math.floor((G.ec[c] || { eBal: 0 }).eBal)); },
  // $bn a year that a unit of energy is worth to c
  unit: c => Econ.ENERGY * G.world.ePrice * (G.ec[c].cal || 1),
  // years of payments counted as if they came at once: later money is worth less
  years(y) { let s = 0; for (let i = 0; i < y; i++) s += DEALV.later ** i; return s || 1; },
  // the most that c can pay: at once, or a year on top of what it pays already. More than that no bank lends and nobody believes
  most(c, y) { const g = G.ec[c].gdp; if (!y) return g * DEALV.mostOnce; let run = 0; for (const r of G.dip.rep || []) if (r.f === c && r.until > G.day) run += r.amt - (r.deal ? this.goodsPay(r) : 0); return Math.max(0, g * DEALV.mostYearly - run) + (this.buys || 0); },
  // what somebody pays for goods year by year is no loan: companies pay it with what they paid for the same goods before. So the full worth, and half as much again, can always be asked
  // a country looks for a contract when it does not get enough energy, or when much of it comes from somebody it does not trust. What friends sell on the market needs none
  unsafe(c) { const q = Trade.now(); if (!q) return true; if (GK.some(g => GOODS[g].group === 'energy' && q.short[g] && q.short[g][c] > 0.02 * q.need[c])) return true; let v = 0; for (let j = 0; j < q.n; j++) if (j !== c && isState(j) && Pol.rel(c, j) < 0) v += Trade.energy(c, j); return v > DEALV.unsafe; },
  goodsBuy(D, c) { return 1.5 * (c === D.a ? D.B : D.A).reduce((s, x) => s + (x.k === 'gas' ? x.v * this.unit(c, x.g) : 0), 0); },
  withBuys(D, c, f) { const was = this.buys; this.buys = this.goodsBuy(D, c); try { return f(); } finally { this.buys = was; } },
  places(it, from) { const n = (it.d || []).map(d => (M.districts[d] || { n: '?' }).n); return `${listTxt(n, 3)} (${hexesTxt(this.hexes(it, from).length)})`; },
  // in words, as "from" gives it to "to"
  text(it, from, to) {
    const F = from === G.player ? 'our' : 'their', yr = y => `${y} year${y > 1 ? 's' : ''}`;
    switch (it.k) {
      case 'land': return `Land: ${this.places(it, from)}`;
      case 'money': return it.y ? `${money(it.v)} a year for ${yr(it.y)}` : `${money(it.v)} in one payment`;
      case 'gas': return `Gas: ${Math.round(it.v)} unit${Math.round(it.v) === 1 ? '' : 's'} a year for ${yr(it.y)}`;
      case 'pass': return `Passage through ${F} land for ${yr(it.y || 1)}`;
      case 'promise': return `Land of ${cname(it.x)}, once ${from === G.player ? 'we have' : 'they have'} it: ${listTxt((it.d || []).map(d => (M.districts[d] || { n: '?' }).n), 3)}`;
      case 'recog': return `Recognition of ${it.x === to && to === G.player ? 'our independence' : cname(it.x)}`;
      case 'drop': { const l = G.dip.claims.filter(x => x.c === from && x.t === to); return `End of ${F} claim${l.length > 1 ? 's' : ''}${l.length ? ` on ${listTxt(l.map(claimName), 2)}` : ''}`; }
      case 'unsanc': return `End of ${F} sanctions`;
      case 'leave': return `${from === G.player ? 'We' : 'They'} leave ${cname(it.x)} alone for ${yr(DEALV.wordYears)}`;
    }
    return '';
  },
  // why "from" cannot give this to "to", or ''
  no(it, from, to) {
    const d = G.dip, W = from === G.player ? 'We' : 'They', E = G.ec[from]; if (!E || !G.ec[to]) return 'That country is gone';
    switch (it.k) {
      case 'land': { const hs = this.hexes(it, from); if (!hs.length) return `${W} do not hold this land`; if (hs.includes(M.countries[from].cap)) return `${W} never give away the capital`; return hs.length >= ctrlHexes(from).length ? 'Nothing would be left of the country' : ''; }
      case 'promise': return !G.ec[it.x] || it.x === from || it.x === to ? 'Not possible' : !(it.d || []).some(x => Peace.distHexes(x).some(h => G.owner[h] === it.x)) ? `This land is not in the hands of ${cname(it.x)}` : this.list().some(D => D.l.some(i => i.k === 'promise' && i.f === from && i.t === to && i.d.some(x => it.d.includes(x)))) ? `${W} promised that already` : '';
      case 'money': return !(it.v > 0) ? 'No money' : it.v > this.most(from, it.y) * 1.0001 ? (it.y ? `Nobody believes that ${from === G.player ? 'we' : 'they'} can pay more than ${money(this.most(from, it.y))} a year` : `The banks lend at most ${money(this.most(from, 0))} for one payment`) : '';
      case 'gas': return !(it.v > 0) || it.v > this.spare(from) + 0.5 ? `${W} have ${this.spare(from) ? `only ${this.spare(from)} units` : 'no gas'} to spare` : '';
      case 'pass': return Pass.ok(to, from) ? 'The way is open already' : '';
      case 'recog': return !G.ec[it.x] || this.parent(it.x) < 0 ? 'Nobody doubts that country' : from === it.x || this.parent(it.x) === from && atWar(from, it.x) ? `${W} are at war with it` : d.recog.some(x => x[0] === from && x[1] === it.x) ? `${W} recognise it already` : '';
      case 'drop': return d.claims.some(x => x.c === from && x.t === to) ? '' : `${W} claim no land there`;
      case 'unsanc': return Pol.sanctions(from, to) ? '' : 'There are no sanctions';
      case 'leave': return it.x === from || it.x === to || !G.ec[it.x] ? 'Not possible' : this.word(from, it.x) ? `${W} promised that already` : '';
    }
    return 'Not possible';
  },

  /* ------------------------------------------------ what a thing is worth to c, who gives it or gets it from (to) o: adds to the list L */
  worth(L, it, c, o, gives) {
    const V = DEALV, add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, e = G.ec[c], d = G.dip, O = cname(o), believed = gives ? 1 : Math.min(1.2, Trust.of(o) / TRUSTV.usual), debts = 1 + AI.interest(c) * 3, hush = this.quiet ? INFV.secret.hush : 1;   // in secret, nobody can answer
    switch (it.k) {
      case 'money': { const p = 100 * it.v * (it.part ?? 1) * this.years(it.y) / e.gdp; add(it.part < 1 ? (gives ? 'It pays more than the market price' : 'It gets more than the market price') : it.y ? 'The payments' : 'The money', gives ? -p * V.pays * debts : V.enough * (1 - Math.exp(-p / V.enough)) * V.gets * debts * (it.y ? believed : 1)); break; }   // more money than a state can use says less and less
      case 'gas': {
        const p = 100 * it.v * this.unit(c) * this.years(it.y) / e.gdp, need = Econ.energyNeed(c);
        if (gives) { add('The gas brings money elsewhere', -p * V.pays); break; }
        add('The gas', p * V.gets * believed); if (e.eBal < 0) add('It is short of energy', V.gasNeed * Math.min(1, 3 * Math.min(it.v, -e.eBal) / Math.max(1, need))); if (Pol.rel(c, o) < -10) add(`It would depend on ${O}`, -V.gasDepend); break;
      }
      case 'land': this.landWorth(add, it, c, o, gives); break;
      case 'promise': {   // worth what the land is worth, times the chance that the other one wins it, times how much its word counts
        const l = [], f = gives ? c : o, X = cname(it.x), g = { k: 'land', d: it.d }; this.landWorth((n, v) => l.push([n, v]), g, c, it.x, false); const v = Math.max(0, Causes.sum(l)), p = within(Causes.power(f) / Math.max(1, Causes.seen(f, it.x)) * 0.5, 0.1, 0.9);
        if (gives) { add('It promises land that it does not have yet', -INFV.secret.promise); if (Ambition.targets(c).includes(it.x)) add('It wants this land itself', -v * 0.4); } else { add(`Land of ${X}, if ${O} wins it`, v * INFV.secret.promised * 2 * p * believed); if (Pol.allied(c, it.x)) add(`${X} is its ally`, -45); else if (Pol.rel(c, it.x) > 0) add(`It likes ${X}`, -Pol.rel(c, it.x) * 0.4); } break;
      }
      case 'pass': {
        const foes = enemiesOf(gives ? o : c);   // a way is worth something only when there is somebody at its other end
        if (!gives) { const nb = Pol.neighbours(o), pl = G.aiPlan && G.aiPlan[c]; if (foes.some(k => nb.includes(k))) { add('The way for its brigades', V.passage); add('The way to its enemy', V.passageFront); } else if (pl && nb.includes(pl.t)) add('The way for its brigades', V.passage); else if (d.claims.some(x => x.c === c && x.t !== o && nb.includes(x.t))) add('The way to land that it claims', V.passage * Math.min(1, (it.y || 1) / 5)); break; }
        add(`Brigades of ${O} on its land`, -V.passage - Math.max(0, -Pol.rel(c, o)) * 0.3); if (d.claims.some(x => x.c === o && x.t === c)) add(`${O} claims its land`, -60);
        for (const k of foes) { if (Pol.allied(c, k)) add(`${cname(k)} is its ally`, -70 * (hush < 1 ? 0.8 : 1)); else if (Pol.rel(c, k) > 0) add(`It likes ${cname(k)}`, -Pol.rel(c, k) * 0.5); else add(`It dislikes ${cname(k)}`, -Pol.rel(c, k) * 0.15); if (Pol.neighbours(c).includes(k) && Causes.seen(c, k) > 2 * Causes.power(c)) add(`It fears how ${cname(k)} would answer`, -30 * hush); } break;
      }
      case 'recog': {
        const par = this.parent(it.x), X = cname(it.x), backs = Pol.allied(c, it.x) || (d.frozen || []).some(f => f.b === it.x && f.s === c);
        if (gives) { add(par === c ? 'The land was its own' : `It angers ${cname(par)}`, par === c ? -70 : -V.recognise - Math.max(0, Pol.rel(c, par)) * 0.3); if (par !== c && ((d.frozen || []).some(f => f.p === c) || d.fp.some(f => (f.a === c || f.b === c) && f.base >= 25))) add('It has a land that wants to leave too', -12); add(Pol.rel(c, it.x) < 0 ? `It dislikes ${X}` : `It likes ${X}`, Pol.rel(c, it.x) * 0.15); }
        else add(it.x === c ? 'It is recognised' : `Recognition of ${X}`, it.x === c ? V.recognised : backs ? V.recognised * 0.6 : Pol.rel(c, it.x) > 30 ? 6 : 0.6); break;
      }
      case 'drop': { const s = this.claimWorth(gives ? c : o, gives ? o : c); add(gives ? 'It gives up its claim' : `The claim of ${O} is gone`, gives ? -s * (Pol.fam(c) === 'nat' ? 1.4 : 1) : s); break; }
      case 'unsanc': if (gives) add('It lifts its sanctions', -V.unsanction - Math.max(0, -Pol.rel(c, o)) * 0.2); else { const w = Pol.sanctionWeight(c), s = d.sanc; d.sanc = s.filter(x => !(x[0] === o && x[1] === c)); const w0 = Pol.sanctionWeight(c); d.sanc = s; add('The sanctions end', 6 * Pol.sanctionLoss(c, w0, w)); } break;
      case 'leave': {
        const X = cname(it.x), g = gives ? c : o; if (!gives) { add(`${X} is safe from ${O}`, Math.max(2, Pol.rel(c, it.x) * 0.2)); break; }
        add('It ties its hands', -V.leave); const s = Pol.warWish(g, it.x); if (s != null && s > -30) add(`It wants a war with ${X}`, -(s + 30) * 0.5); if (d.claims.some(x => x.c === g && x.t === it.x)) add(`Its claim on land of ${X}`, -15);
        const w = findWar(g, it.x); if (w) { const v = wsFor(w, g) || 0; add(v >= 0 ? `It is winning its war with ${X}` : `Its war with ${X} goes badly`, v >= 0 ? -20 - v * 0.5 : -v * 0.4); } break;
      }
    }
  },
  // How much t fears the claims of c: only the strongest counts, words alone (step 0) and claims that nobody accepts count nothing, and a weak country frightens less
  claimWorth(c, t) { const V = DEALV, l = G.dip.claims.filter(x => x.c === c && x.t === t && x.step > 0 && x.kind !== 'any'); return l.length ? Math.max(...l.map(x => V.claim + V.claimStep * x.step)) * Math.min(1, Causes.seen(t, c) / Math.max(1, Causes.power(t))) : 0; },
  // what c paid o for these places, $bn: for less it does not give them back
  bought(c, o, hs) { const S = new Set(hs); let v = 0; for (const x of G.dip.bought || []) if (x.c === c && x.f === o) v += x.v * x.hs.filter(h => S.has(h)).length / x.hs.length; return v; },
  landWorth(add, it, c, o, gives) {
    const V = DEALV, hs = this.hexes(it, gives ? c : o); if (!hs.length) return; const e = G.ec[c], P = h => Math.max(1, G.pop[h] || 1), pct = 100 * Econ.placeOut(hs) / e.gdp; let pop = 0, own = 0, their = 0, u = 0, old = 0; for (const h of hs) { const p = P(h); pop += p; own += p * kinShare(c, h) / 100; their += p * kinShare(o, h) / 100; u += G.unrest[h]; if (M.country[h] === c) old++; }
    own /= pop; their /= pop; u /= hs.length; const all = Math.max(1, (G.popTotal && G.popTotal[c]) || M.countries[c].pop), f = World2.flash(c, o), nat = Pol.fam(c) === 'nat' ? 1.4 : 1;
    if (gives) {
      { const p = 100 * this.bought(c, o, hs) / e.gdp * V.gets * (1 + AI.interest(c) * 3); if (p > pct * V.landLost) add('It paid for this land', -p); else add('What the land earns', -pct * V.landLost); } add('No government gives land away gladly', -V.landHome * nat * (old ? 1 : 0.5)); { const s = this.part(c, hs) + this.lost(c); add('It would sell its own country', -V.landPride * s * s * nat * (1 - 0.6 * their) * (0.3 + 0.7 * old / hs.length)); } if (hs.includes(M.countries[c].cap)) add('Its capital lies there', -V.landCapital); add('Its own people live there', -own * nat * (V.landPeople + 200 * Math.min(0.5, pop / all)));
      if (their > 0.2) add(`People of ${cname(o)} live there`, their * V.landPeople * 0.5); add('The land is restless', Math.max(0, u - 30) * V.landUnrest); if (f) add(`It ends the dispute over ${f.place}`, Math.min(12, f.heat * 0.15)); const n = this.sold(c); if (n) add('It gave away land not long ago', -V.landAgain * n);
    } else {
      const S = new Set(hs), near = hs.some(h => { for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !S.has(j) && G.ctrl[j] === c) return true; } return false; }), past = new Set(ClaimAI.past(c).map(x => x[0]));
      add('What the land earns', pct * V.landWon); if (own > 0.1) add('Its own people live there', own * V.landPeople); else add('Nobody there speaks its language', -6); if (hs.some(h => past.has(M.region[h]) || Ambition.targets(c).includes(o)) || G.dip.claims.some(x => x.c === c && x.t === o && hs.some(h => inClaim(x, h)))) add('It wants this land', V.landPast);
      add('The land is restless', -Math.max(0, u - 30) * V.landUnrest); if (!near) add('It lies far from its own land', -(hs.some(h => M.flags[h] & 1) && hasPort(c) ? V.landFar * 0.5 : V.landFar));
    }
  },
  // the part of c that these hexes are, by land or by people, whichever is more. lost: the parts that it gave away by deals in ten years
  part(c, hs) { let p = 0, all = 0; for (const h of ownHexes(c)) all += Math.max(1, G.pop[h] || 1); for (const h of hs) p += Math.max(1, G.pop[h] || 1); return Math.min(1, Math.max(hs.length / Math.max(1, ownHexes(c).length), p / Math.max(1, all))); },
  lost(c) { let n = 0; for (const x of G.dip.sold || []) if (x[0] === c) n += (x[2] || 0) * Math.max(0, 1 - (G.day - x[1]) / 3650); return n; },
  // land that was bought: the people of the seller and its neighbours answer, the more of the country is gone. A small piece at a border moves nobody
  answer(f, t, s) {
    const V = DEALV.sale, x = Math.max(0, s + this.lost(f) - V.free); if (x <= 0) return; stab(f, -Math.min(V.stabMost, x * V.stability)); World2.addPub(f, t, -Math.min(40, x * V.opinion)); World2.aggrAdd(t, Math.min(V.aggrMost, x * V.aggressor));
    const near = new Set([...Pol.neighbours(f), ...Pol.neighbours(t)]); for (const k of near) if (k !== t && k !== f && isState(k) && !Pol.allied(k, t)) Pol.addRel(k, t, -Math.round(Math.min(V.relMost, x * V.relations)), 0, `${t === G.player ? 'We' : cname(t)} bought land of ${cname(f)}`);
  },
  // how often c gave away land in the last years, less and less
  sold(c) { let n = 0; for (const x of G.dip.sold || []) if (x[0] === c) n += Math.max(0, 1 - (G.day - x[1]) / 1095); return n; },

  /* ------------------------------------------------ a deal: { a, b, A: what a gives, B: what b gives } */
  // what speaks for and against it for c, one of the two
  why(c, D) {
    this.quiet = !!D.secret; try { return this.sumUp(c, D); } finally { this.quiet = false; }
  },
  // $bn that a thing is worth over its years, counted today: money, and goods at the price that the buyer pays on the market
  value(it, buyer) { return it.k === 'money' ? it.v * this.years(it.y) : it.k === 'gas' ? it.v * this.unit(buyer, it.g) * this.years(it.y) : 0; },
  // Goods that are paid for: both stand against each other in dollars, and only the difference counts as a gain or a loss (part: what is left of each thing).
  // sold: the part of our goods that is paid. short: the part of what c gives that nothing comes back for, 1 = all of it
  net(c, mine, theirs, o) {
    const sum = (l, k) => l.reduce((s, x) => s + (x.k === k ? this.value(x, l === mine ? o : c) : 0), 0), gM = sum(mine, 'gas'), gT = sum(theirs, 'gas'), mM = sum(mine, 'money'), mT = sum(theirs, 'money'), s = Math.min(gM, mT), b = Math.min(gT, mM), cut = (l, g, m) => l.map(x => (x.k === 'gas' && g ? { ...x, part: 1 - g } : x.k === 'money' && m ? { ...x, part: 1 - m } : x)), f = (x, y) => (y > 0 ? x / y : 0);
    return { mine: cut(mine, f(s, gM), f(b, mM)), theirs: cut(theirs, f(b, gT), f(s, mT)), sold: f(s, gM), short: within(f(gM + mM - gT - mT, gM + mM), 0, 1) };
  },
  sumUp(c, D) {
    const a = c === D.a, o = a ? D.b : D.a, mine = a ? D.A : D.B, theirs = a ? D.B : D.A, L = [], V = DEALV, rel = Pol.rel(c, o), N = this.net(c, mine, theirs, o); for (const it of N.theirs) this.worth(L, it, c, o, false); const got = Math.max(0, this.points(L)); for (const it of N.mine) this.worth(L, it, c, o, true);
    const add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }; add(rel < 0 ? `It dislikes ${cname(o)}` : `It likes ${cname(o)}`, rel * V.relations); add('Every deal takes work', -V.trouble); if (N.sold) add('A customer for years', V.customer * Math.min(1, N.sold)); if (N.short) add('It gets too little for it', -V.fair * N.short * Math.max(0, 1 - got / 20)); add(`${cname(o)} broke its word before`, -Trust.less(o) * V.trust);
    const f = Fav.of(o, c); add(f > 0 ? `It owes ${cname(o)} favours` : `${cname(o)} owes it favours`, f * FAVV.counts * 0.5); if (!theirs.some(x => x.k === 'drop') && !theirs.some(x => x.k === 'land') && G.dip.claims.some(x => x.c === o && x.t === c)) add(`${cname(o)} claims its land`, -20); if (D.secret) add('A secret can come out', -(G.pol[c].gov === 'dem' ? INFV.secret.democracy : 1)); return L;
  },
  // why the two cannot sign this at all, or ''
  stop(D) {
    if (atWar(D.a, D.b)) return 'We are at war with them'; if (!D.A.length && !D.B.length) return 'Nothing is in the deal'; const both = D.A.some(x => x.k === 'money' && !x.y) && D.B.some(x => x.k === 'money' && !x.y); if (both) return 'Both sides give money'; if (D.secret) { const x = [...D.A, ...D.B].find(i => !INFV.secret.kinds.includes(i.k)); if (x) return `${{ land: 'Land', gas: 'A gas pipe', recog: 'Recognition', unsanc: 'The end of sanctions' }[x.k] || 'This'} cannot stay secret`; }
    for (const [l, f, t] of [[D.A, D.a, D.b], [D.B, D.b, D.a]]) for (const it of l) { const n = this.withBuys(D, f, () => this.no(it, f, t)); if (n) return n; } return '';
  },
  // would c sign? { ok, s: the sum, L, why }
  ask(c, D) { const no = this.stop(D), L = no ? [] : this.why(c, D), s = this.points(L), m = L.filter(x => x[1] < 0).sort((x, y) => x[1] - y[1])[0]; return { ok: !no && s > 0, s, L, no, why: no || (m ? m[0] : '') }; },
  // the smallest payment of "payer" with which the other side signs, or null. y: years, 0 = at once. The deal itself is not changed
  price(D, payer, y = 0) {
    const a = payer === D.a, o = a ? D.b : D.a, most = this.withBuys(D, payer, () => this.most(payer, y)), key = a ? 'A' : 'B', rest = D[key].filter(x => !(x.k === 'money' && !x.y === !y)), other = D[a ? 'B' : 'A'].filter(x => x.k !== 'money' || y || x.y), E = v => ({ ...D, [a ? 'B' : 'A']: other, [key]: v ? [...rest, { k: 'money', v, y }] : rest }), sum = v => this.points(this.why(o, E(v)));
    if (rest.length + other.length && this.stop(E(0))) return null; if (sum(0) > 0) return { v: 0, D: E(0) }; if (most <= 0 || sum(most) <= 0) return null; let lo = 0, hi = most; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (sum(m) > 0) hi = m; else lo = m; }
    const q = 10 ** Math.floor(Math.log10(hi) - 1), v = Math.min(most, Math.ceil(hi / q + 1e-6) * q); return { v, D: E(v) };
  },
  // the other way round: the most that "payer" pays so that it still signs, or null. Only what it gives in money changes
  top(D, payer, y = 0) {
    const a = payer === D.a, key = a ? 'A' : 'B', rest = D[key].filter(x => x.k !== 'money'), most = this.withBuys(D, payer, () => this.most(payer, y)), E = v => ({ ...D, [key]: v ? [...rest, { k: 'money', v, y }] : rest }), ok = v => this.ask(payer, E(v)).ok; if (!D[a ? 'B' : 'A'].length || !ok(0)) return null; let lo = 0, hi = most; if (ok(most)) lo = most; else for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
    if (lo <= 0) return null; const q = 10 ** Math.floor(Math.log10(lo) - 1); const v = lo === most ? +(Math.floor(lo / q + 1e-6) * q).toPrecision(3) : +(Math.floor(lo / q) * q).toPrecision(3); return v > 0 ? { v, D: E(v) } : null;
  },
  /* What a deal changes for a and b, by the same rules as the month: { a: {...}, b: {...} } with once: $bn at once, state: $bn a year between the states, gdp: output a year,
     years, all: everything together until the last thing ends, null when land changes hands, because that never ends */
  forecast(D) {
    const d = G.dip, { a, b } = D, both = [[D.A, a, b], [D.B, b, a]], id = -1, l = [], rep = []; for (const [L, f, t] of both) for (const it of L) { if (it.y && it.k !== 'pass') l.push({ ...it, f, t, until: G.day + 365 * it.y }); if (it.k === 'money' && it.y) rep.push({ f, t, amt: it.v, until: G.day + 365 * it.y, deal: id }); }
    const q = Trade.now(), z = q && Trade.whatIf(x => { if (l.length) x.deals.push({ id, a, b, l, until: G.day + 9999 }); x.rep.push(...rep); for (const [L, f, t] of both) for (const it of L) { if (it.k === 'unsanc') x.sanc = x.sanc.filter(s => !(s[0] === f && s[1] === t)); if (it.k === 'strait') x.close = x.close.filter(s => !(s[0] === f && s[1] === it.s && s[2] === t)); if (it.k === 'shut') x.close = [...x.close.filter(s => !(s[0] === f && s[1] === it.s && s[2] === it.x)), [f, it.s, it.x, 2, G.day]]; } }), R = {};
    for (const [c, mine, theirs] of [[a, D.A, D.B], [b, D.B, D.A]]) {
      const e = G.ec[c], r = R[c === a ? 'a' : 'b'] = { once: 0, state: 0, gdp: 0, years: 0, all: 0 }; let land = false, sum = 0; const o = c === a ? b : a; if (q && z) r.gdp = -Trade.loss(c, z, q) * e.gdp / 100;
      for (const [L, s] of [[mine, -1], [theirs, 1]]) for (const it of L) { if (it.k === 'money') { if (it.y) { const g = this.goodsOf(rep.find(x => x.f === (s < 0 ? c : o)), l); r.state += s * (it.v - g); sum += s * (it.v - g) * it.y; } else r.once += s * it.v; } if (it.k === 'land') { land = true; r.gdp += s * Econ.placeOut(this.hexes(it, s < 0 ? c : o)); } if (it.k === 'unsanc' && s > 0) { const w0 = Pol.sanctionWeight(c), was = d.sanc; d.sanc = was.filter(x => !(x[0] === o && x[1] === c)); const w1 = Pol.sanctionWeight(c); d.sanc = was; r.gdp += Pol.sanctionLoss(c, w1, w0) * e.gdp / 100; } if (it.y && it.k !== 'pass') r.years = Math.max(r.years, it.y); }
      if (r.once) { const i = Econ.interest(c, e, Econ.rate(c, e)) - Econ.interest(c, { ...e, debt: e.debt - r.once }, Econ.rate(c, { ...e, debt: e.debt - r.once })); r.state += i; sum += i * r.years; }   // less debt, less interest
      r.all = land || !r.years && Math.abs(r.gdp) > 0 ? null : r.once + sum + r.gdp * r.years;
    } return R;
  },

  /* ------------------------------------------------ signing it */
  // what c gains by it, in points: what it gets less what it gives, without friendship, trust and habit
  gain(c, D, gets = c === D.a ? D.B : D.A, gives = c === D.a ? D.A : D.B) { const L = [], o = c === D.a ? D.b : D.a, N = this.net(c, gives, gets, o); for (const it of N.theirs) this.worth(L, it, c, o, false); for (const it of N.mine) this.worth(L, it, c, o, true); return Math.max(0, this.points(L)); },
  // only what the other side gains warms it. Between two computer countries both count, half each
  warmth(D) { const P = G.player, x = this.gain(D.a, D), y = this.gain(D.b, D); return DEALV.warm * (D.a === P ? y : D.b === P ? x : (x + y) / 2); },
  // the warmth of deals and gifts wears off: the more of it is still felt (G.dip.warm), the less the next one brings, DEALV.warmMost at most, and as much is forgotten in a year
  warm(a, b, v, why) {
    const W = G.dip.warm || (G.dip.warm = {}), k = Math.min(a, b) * 256 + Math.max(a, b), was = W[k] || 0, add = Math.min(DEALV.warmOnce, v) * Math.max(0, 1 - was / DEALV.warmMost); if (add < 0.05) return;
    W[k] = was + add; const n = Math.floor(W[k] + 1e-6) - Math.floor(was + 1e-6); if (n > 0) Pol.addRel(a, b, n, 0, why);
  },
  forget() { const W = G.dip.warm || {}; for (const k in W) { W[k] -= DEALV.warmMost / 12; if (!(W[k] > 0) || !G.ec[k >> 8] || !G.ec[k & 255]) delete W[k]; } },
  sign(D, o = {}) {
    if (this.stop(D)) return false; const P = G.player, { a, b } = D, us = a === P ? b : b === P ? a : -1, was = us >= 0 ? Res.snap({ c: us }) : null, say = us >= 0 ? this.rows(D) : [], later = [], warmth = o.force ? 0 : this.warmth(D), id = Math.max(0, ...this.list().map(x => x.id), ...Secret.list().map(x => x.deal)) + 1; let end = 0;
    const text = us >= 0 ? this.words(D) : '', gift = !o.force && (!D.A.length || !D.B.length), land = [], paid = {};
    // what each side gets at once: it keeps to its own part later because it was paid for it
    for (const [l, f, t] of [[D.A, a, b], [D.B, b, a]]) { const L = []; for (const it of l) if (!it.y && it.k !== 'drop' && it.k !== 'leave') this.worth(L, it, t, f, false); const v = this.points(L); if (v > 0) paid[t] = Math.round(v); }
    for (const [l, f, t] of [[D.A, a, b], [D.B, b, a]]) for (const it of l) { if (it.k === 'land') { const hs = this.hexes(it, f); land.push([it, f, t, hs]); if (!o.force && hs.length) this.answer(f, t, this.part(f, hs)); } const u = this.give(it, f, t, id); if (u > G.day) { later.push({ ...it, f, t, until: u }); end = Math.max(end, u); } }
    // land for money: the price is remembered, and who stops paying is asked to give it back
    const sold = []; for (const [, f, t, hs] of land) { let v = 0, y = 0; for (const x of t === a ? D.A : D.B) if (x.k === 'money') { v += x.v * this.years(x.y); if (x.y) y = 1; } if (v && hs.length) (G.dip.bought = (G.dip.bought || []).filter(x => G.day - x.d < 3650)).push({ c: t, f, hs, v: +(v / land.filter(x => x[2] === t).length).toPrecision(4), d: G.day }); if (y) sold.push({ f, t, hs }); }
    if (later.length) this.list().push({ id, a, b, l: later, s: G.day, until: end, paid, land: sold.length ? sold : undefined, forced: o.force ? 1 : undefined, secret: D.secret ? 1 : undefined });
    if (D.secret) Secret.add(D, later.length ? id : 0, end);
    if (!o.force) { this.warm(a, b, warmth, gift ? 'A gift' : 'A deal'); if (gift) for (const [l, f, t] of [[D.A, a, b], [D.B, b, a]]) if (l.length) Fav.add(f, t, this.gain(t, D, l, []) * FAVV.gift); }
    Pol.recompute(); Pass.dirty(); dirtyMap = true;
    if (us >= 0) Res.done(o.title || `Deal with ${cname(us)}`, was, Res.snap({ c: us }), land.length ? 'hexes' : 'rel:' + us, { c: us, h: M.countries[us].cap, bad: o.bad, l: say, go: ['diplomacy', 'Deals'], note: (D.secret ? 'In secret. ' : '') + text });
    if (D.secret) return true; const t = `${cname(a)} and ${cname(b)} make a deal${o.force ? ' after an ultimatum' : ''}. ${this.words(D, true)}`; News.tell(land.length ? 'vote' : 'treaty', [a, b], t, land.length ? this._last ?? -1 : M.countries[b].cap, { quiet: true, k: 'info' }); return true;
  },
  // for the report after signing: what the year brings. The money at once and the relations are counted by the report itself
  rows(D) { const r = this.forecast(D)[D.a === G.player ? 'a' : 'b'], m = Math.max(0.0005, G.ec[G.player].gdp * 1e-5), s = v => `${v < 0 ? '−' : '+'}${money(Math.abs(v))}`, t = (n, v) => (Math.abs(v) >= m ? [{ k: 't', n, from: '', to: s(v), g: Math.sign(v) }] : []); return [...t('Output a year', r.gdp), ...t('Payments a year', r.state)]; },
  // both lists in one text. names: with the names of the countries, otherwise "we" and "they"
  words(D, names = false) { const P = G.player, one = (l, f, t) => (l.length ? `${names ? cname(f) : f === P ? 'We' : 'They'} give${names ? 's' : ''}: ${l.map(x => { const s = this.text(x, f, t); return names ? s.replace(/\b[Tt]heir\b/, 'its').replace(/^They leave/, 'it leaves').replace(/^[A-Z](?=[a-z])/, m => m.toLowerCase()) : lowFirst(s); }).join(', ')}.` : ''), first = D.b === P && !names; return [first ? one(D.B, D.b, D.a) : one(D.A, D.a, D.b), first ? one(D.A, D.a, D.b) : one(D.B, D.b, D.a)].filter(Boolean).join(' '); },
  // one thing changes hands. Gives the day until which it runs, 0 when it is done
  give(it, f, t, id) {
    const d = G.dip, F = G.ec[f], T = G.ec[t];
    switch (it.k) {
      case 'land': this.move(f, t, this.hexes(it, f)); return 0;
      case 'money': { if (!it.y) { F.debt += it.v; T.debt -= it.v; return 0; } const until = G.day + Math.round(365.25 * it.y); Peace.ensure(); d.rep.push({ f, t, amt: it.v, until, deal: id }); return until; }
      case 'gas': return G.day + Math.round(365.25 * it.y);
      case 'promise': return G.day + Math.round(365.25 * INFV.secret.years);
      case 'pass': Pass.grant(f, t, Math.round(365 * (it.y || 1))); return 0;
      case 'recog': { const par = this.parent(it.x); d.recog.push([f, it.x]); Pol.addRel(f, it.x, 30, 15, 'Recognition'); if (par >= 0 && par !== f) Pol.addRel(f, par, -30, -15, `Recognition of ${cname(it.x)}`); return 0; }
      case 'drop': d.claims = d.claims.filter(x => !(x.c === f && x.t === t)); d.cb = d.cb.filter(x => !(x.c === f && x.t === t && (x.region >= 0 || x.scope))); return G.day + Math.round(365.25 * DEALV.wordYears);
      case 'unsanc': Pol.unsanction(f, t); return 0;
      case 'leave': if (findWar(f, it.x)) makePeace(f, it.x, 'white'); d.claims = d.claims.filter(x => !(x.c === f && x.t === it.x)); if (G.aiPlan && G.aiPlan[f] && G.aiPlan[f].t === it.x) delete G.aiPlan[f]; return G.day + Math.round(365.25 * DEALV.wordYears);
    }
    return 0;
  },
  // land goes from f to t without a war: brigades of f leave, people there keep their own mind
  move(f, t, hs) {
    if (!hs.length) return; const gone = this.part(f, hs), all = ownHexes(f).length, share = hs.length / Math.max(1, all); for (const h of hs) { G.owner[h] = t; G.ctrl[h] = t; G.integ[h] = Math.round(10 + kinShare(t, h) * 0.5); if (kinShare(t, h) < 40) G.unrest[h] = Math.min(100, G.unrest[h] + 8); if (G.occ) delete G.occ[h]; }
    hexListsDirty(); rebuildIndex(); for (const u of G.units) if (u.c === f && !u.sail && G.ctrl[u.h] === t && !Pass.ok(f, t)) { const h = nearestOwn(f, u.h); if (h >= 0) { moveUnit(u, h); u.ord = null; u.path = null; } }
    grp(f, 5, -Math.min(30, 8 + share * 150)); grp(t, 5, 5); G.pol[f].legit = Math.max(0, G.pol[f].legit - Math.min(20, 3 + share * 100)); G.pol[t].legit = Math.min(100, G.pol[t].legit + 2); (G.dip.sold = (G.dip.sold || []).filter(x => G.day - x[1] < 3650)).push([f, G.day, +gone.toFixed(4)]);
    for (const x of G.dip.claims) if (x.c === t && x.t === f && !claimHexes(x).length) x.over = 1; G.dip.claims = G.dip.claims.filter(x => !x.over); const fl = World2.flash(f, t); if (fl) { fl.heat *= 0.5; fl.base *= 0.5; }
    this._last = hs[0]; Capital.check(f); Capital.check(t); dirtyMap = true;
  },

  /* ------------------------------------------------ what runs: gas, payments, words that were given */
  // energy that c gets and gives by deals
  gas(c) { let v = 0; const l = G.dip && G.dip.deals; if (l) for (const x of l) for (const i of x.l) if (i.k === 'gas' && i.until > G.day) { if (i.t === c) v += i.v; if (i.f === c) v -= i.v; } return v; },
  // did c promise to leave x alone, or to give up its claims on x?
  word(c, x, k = 'leave') { return this.list().find(D => D.l.some(i => i.k === k && i.f === c && (k === 'leave' ? i.x : i.t) === x && i.until > G.day)); },
  has: (D, c) => D.l.some(i => i.f === c),
  // c does not keep a deal any more
  break(c, D, why = '') {
    if (!this.list().includes(D)) return; const o = D.a === c ? D.b : D.a, P = G.player; this.drop(D); if (!G.ec[o] || !G.ec[c]) return; Trust.broke(c, 'deal', o); Pol.addRel(c, o, -20, -5, 'A broken deal'); World2.addGrudge(o, c, 15);
    const L = Incident.list(); L.push({ id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a: c, v: o, k: 'word', s: INCK.word.size, d: G.day, w: why || 'its own advantage', t: INCK.word.t.replace('{a}', cname(c)).replace('{b}', cname(o)) });
    if (!D.secret || D.open || c === P || o === P) News.tell('treaty', [c, o], `${cname(c)} breaks its deal with ${o === P ? 'us' : cname(o)}${why ? `. Reason: ${why}` : ''}`, M.countries[c].cap, { k: o === P ? 'bad' : 'info' }); this.reclaim(o, c, D);
  },
  // c bought land from o and does not pay for it any more: o wants it back. Keeping it is a reason for war
  reclaim(o, c, D) {
    const hs = (D.land || []).filter(x => x.t === c && x.f === o).flatMap(x => x.hs).filter(h => G.owner[h] === c && G.ctrl[h] === c), O = cname(o); if (!hs.length || !isState(o) || atWar(o, c)) return;
    if (c === G.player) return UI.eventCard({ kind: 'diplomacy', title: `${O} wants its land back`, hex: hs[0], text: `We bought ${hexesTxt(hs.length)} from ${O} and stopped paying. Its government wants the land back.`, options: [{ label: 'Give it back', effect: `${hexesTxt(hs.length)} go back to ${O}.`, fn: deed('landBack', o, c, hs, true) }, { label: 'Keep it', effect: `${O} has a reason for war on us for two years. Relations −15.`, fn: deed('landBack', o, c, hs, false) }] });
    const L = [], add = points(L), r = Pol.rel(c, o); add('It holds the land', -20); add('It did not pay for it', 12); add(`It fears ${O}`, Math.min(30, 20 * Math.max(0, Causes.seen(c, o) / Math.max(1, Causes.power(c)) - 1))); add(r < 0 ? `It dislikes ${O}` : `It likes ${O}`, r * 0.3); this.landBack(o, c, hs, Causes.sum(L) > 0);
  },
  landBack(o, c, hs, yes) {
    hs = hs.filter(h => G.owner[h] === c && G.ctrl[h] === c); if (!hs.length || !isState(o)) return; const P = G.player, k = o === P ? (yes ? 'good' : 'bad') : 'info';
    if (yes) this.move(c, o, hs); else { G.dip.cb.push({ c: o, t: c, region: -1, scope: 'country', until: G.day + 730 }); Pol.addRel(o, c, -15, -5, 'Land that was never paid'); }
    const t = yes ? `${cname(c)} gives ${hexesTxt(hs.length)} back to ${o === P ? 'us' : cname(o)}, because it did not pay for them` : `${cname(c)} keeps land that it did not pay for. ${o === P ? 'We have' : `${cname(o)} has`} a reason for war for two years`; News.tell('treaty', [c, o], t, hs[0], { k }); if (o === P) UI.notify(t, k, hs[0]); Pol.recompute(); Pass.dirty(); dirtyMap = true;
  },
  // the part of a payment that buys goods of the same deal at the price of today, $bn a year: that money goes from company to company
  goodsPay(r, part) { const D = r.deal && this.list().find(x => x.id === r.deal); return D ? this.goodsOf(r, D.l, part) : 0; },
  // goods that cannot come through are not paid for
  stuck(r) { const D = this.list().find(x => x.id === r.deal), l = D ? D.l.filter(i => i.k === 'gas' && i.f === r.t && i.t === r.f && i.until > G.day) : []; return l.length > 0 && Trade.ready() && !l.some(i => Trade.open(i.f, i.t, i.g || 'gas')); },
  // part: only the part of it that pays for energy
  goodsOf(r, l, part) { const e = r && G.ec[r.f]; if (!e || !Trade.ready()) return 0; let v = 0, en = 0; for (const i of l) if (i.k === 'gas' && i.f === r.t && i.t === r.f && i.until > G.day && Trade.open(i.f, i.t, i.g || 'gas')) { const g = i.g || 'gas', x = i.v * Trade.price(g) * GOODS[g].value * (e.cal || 1); v += x; if (GOODS[g].group === 'energy') en += x; } return v ? Math.min(r.amt, v) * (part ? en / v : 1) : 0; },
  drop(D) { G.dip.deals = this.list().filter(x => x !== D); G.dip.rep = (G.dip.rep || []).filter(r => r.deal !== D.id); },
  // what keeps c in a running deal
  keep(c, D) {
    const o = D.a === c ? D.b : D.a, L = [['It gave its word', FAVV.keep]], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }; { const l = D.l.filter(i => i.k === 'gas' || i.k === 'money').map(i => (i.y ? { ...i, y: Math.max(1, Math.round((i.until - G.day) / 365)) } : i)), N = this.net(c, l.filter(i => i.f === c), l.filter(i => i.f !== c), o); for (const i of N.theirs) this.worth(L, i, c, o, false); for (const i of N.mine) this.worth(L, i, c, o, true); } const r = Pol.rel(c, o); add('It was paid for this', ((D.paid || {})[c] || 0) * Math.max(0, D.until - G.day) / Math.max(1, D.until - D.s));
    add(r < 0 ? `It dislikes ${cname(o)}` : `It likes ${cname(o)}`, r * 0.35); if (D.forced) add('It was forced to sign', -10); if (Causes.power(o) > Causes.power(c) && Pol.neighbours(c).includes(o)) add(`It fears ${cname(o)}`, 12); return L;
  },
  monthly() {
    const P = G.player; for (const D of [...this.list()]) {
      if (!G.ec[D.a] || !G.ec[D.b] || D.until <= G.day) { this.drop(D); continue; } if (atWar(D.a, D.b)) { this.drop(D); if (D.a === P || D.b === P) logMsg(`The war ends our deal with ${cname(D.a === P ? D.b : D.a)}`, 'bad'); continue; }
      D.l = D.l.filter(i => i.until > G.day); for (const c of [D.a, D.b]) if (c !== P && this.has(D, c) && this.points(this.keep(c, D)) < 0) { const L = this.keep(c, D).sort((x, y) => x[1] - y[1]); this.break(c, D, lowFirst(L[0][0])); break; }
    }
    this.offers();
  },

  /* ------------------------------------------------ computer countries look for deals */
  // what c could want from others now: deals without a price
  wants(c) {
    const d = G.dip, out = [], e = G.ec[c], ok = t => isState(t) && t !== c && !atWar(c, t), busy = t => d.deals.some(x => (x.a === c && x.b === t) || (x.a === t && x.b === c));
    if (e.eBal < 0 && this.gas(c) <= 0 && this.unsafe(c)) for (const t of Econ.energySellers(c)) if (ok(t) && !busy(t) && Pol.rel(c, t) > -15 && !Pol.sanctions(c, t) && !Pol.sanctions(t, c)) { const v = Math.round(Math.min(this.spare(t) * 0.3, -e.eBal * 0.25, this.needs(c))); if (v >= 1) out.push({ D: { a: c, b: t, A: [], B: [{ k: 'gas', v, y: 5 }] }, y: 5 }); }
    for (const x of d.claims) if (x.c === c && ok(x.t) && Pol.rel(c, x.t) > -30) { const own = this.districts(x.t), l = [...own].filter(k => claimScope(x) === 'district' ? k === x.dist : claimScope(x) === 'region' ? M.region[Peace.distHexes(k)[0]] === x.region : false).map(k => { const hs = Peace.distHexes(k); return [k, hs.reduce((s, h) => s + kinShare(c, h), 0) / hs.length]; }).sort((p, q) => q[1] - p[1]); if (l.length) out.push({ D: { a: c, b: x.t, A: [], B: [{ k: 'land', d: [l[0][0]] }] }, y: 0 }); }
    for (const x of d.claims) if (x.t === c && ok(x.c) && x.step >= 1) out.push({ D: { a: c, b: x.c, A: [], B: [{ k: 'drop' }] }, y: 0 });
    for (const f of enemiesOf(c)) if (isState(f)) for (const t of Pol.neighbours(f)) if (ok(t) && !Pass.ok(c, t) && Pol.neighbours(c).includes(t) && !this.no({ k: 'pass', y: 1 }, t, c)) out.push({ D: { a: c, b: t, A: [], B: [{ k: 'pass', y: 1 }] }, y: 0 });
    // before a war: a neighbour of the victim opens the way in secret, and gets a part of the land for it
    { const pl = G.aiPlan && G.aiPlan[c], x = pl ? pl.t : -1; if (x >= 0 && isState(x)) for (const t of Pol.neighbours(x)) if (ok(t) && !Pol.allied(t, x) && !busy(t) && Pol.neighbours(c).includes(t) && !this.no({ k: 'pass', y: 1 }, t, c)) { const d = [...this.districts(x)].filter(q => Peace.distHexes(q).some(h => { for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.owner[j] === t) return true; } return false; })).slice(0, 2); if (d.length) out.push({ D: { a: c, b: t, A: [{ k: 'promise', d, x }], B: [{ k: 'pass', y: 1 }], secret: 1 }, y: 0 }); } }
    if (this.parent(c) >= 0) for (const t of Pol.neighbours(this.parent(c)).concat(d.allies.filter(x => x.includes(c)).flat())) if (ok(t) && t !== this.parent(c) && Pol.rel(c, t) > 15 && !this.no({ k: 'recog', x: c }, t, c)) out.push({ D: { a: c, b: t, A: [], B: [{ k: 'recog', x: c }] }, y: 0 });
    return out;
  },
  offers() {
    const P = G.player; for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || !G.pol[c] || rnd() > DEALV.ai) continue; const l = this.wants(c); if (!l.length) continue; const w = pickOf(l), t = w.D.b, p = this.price(w.D, c, w.y); if (!p || !this.ask(c, p.D).ok) continue;
      if (t !== P) { this.sign(p.D); continue; } if (Ops.cool('offer:' + c) || Ops.cool('offer')) continue; Ops.setCool('offer:' + c, 200); Ops.setCool('offer', 45); this.card(p.D);
    }
  },
  // they offer us a deal: D.a is the other country
  card(D) {
    const c = D.a, C = cname(c); UI.eventCard({ kind: 'diplomacy', title: `${C} offers a deal`, hex: M.countries[c].cap, text: `An envoy of ${C} brings an offer${D.secret ? ' that nobody else may hear of' : ''}. ${this.words(D)}`,
      options: [{ label: 'Sign it', effect: `${this.balance(D)} ${this.effect(D)}`.trim() || 'It begins today.', fn: deed('dealSign', D) }, { label: 'Change the terms', effect: 'Opens the deal, so that we can ask for something else.', fn: deed('dealOpen', D) }, { label: 'Refuse', effect: `Relations with ${C} −2.`, fn: deed('rel', c, -2) }] });
  },
  // the same numbers as on the sheet, in one sentence for a card
  balance(D) { const P = G.player, r = this.forecast(D)[D.a === P ? 'a' : 'b'], s = v => `${v < 0 ? '−' : '+'}${money(Math.abs(v))}`, l = [], m = Math.max(0.0005, G.ec[P].gdp * 1e-5); if (Math.abs(r.once) >= m) l.push(`${s(r.once)} once`); if (Math.abs(r.state) >= m) l.push(`budget ${s(r.state)} a year`); if (Math.abs(r.gdp) >= m) l.push(`output ${s(r.gdp)} a year`); return l.length ? `For us: ${l.join(', ')}${r.all != null && r.years && Math.abs(r.all) >= m ? `. Together ${s(r.all)} in ${r.years} year${r.years > 1 ? 's' : ''}` : ''}.` : ''; },
  // what signing it means at home for the player
  effect(D) {
    const P = G.player, mine = D.a === P ? D.A : D.B, l = []; for (const it of mine) { if (it.k === 'land') { const s = this.hexes(it, P).length / Math.max(1, ownHexes(P).length); l.push(`Giving away land: legitimacy −${Math.round(Math.min(20, 3 + s * 100))}, nationalists −${Math.round(Math.min(30, 8 + s * 150))}.`); } if (it.k === 'promise') l.push('When we have the land, they want it. A broken promise costs trust.'); if (it.k === 'recog' && this.parent(it.x) >= 0) l.push(`Relations with ${cname(this.parent(it.x))} −30.`); if (['drop', 'leave'].includes(it.k)) l.push('Breaking it later costs trust.'); } if (D.secret) l.push(`It can come out: ${Secret.hurt({ ...D }).length ? 'then others are furious' : 'then our legitimacy falls'}.`); return [...new Set(l)].join(' ');
  },
};

/* ---------------------------------------------------------------- favours: who owes whom */
// G.dip.fav: { a * 256 + b: what b owes a }. Only one of the two owes something
const Fav = {
  of(a, b) { const f = G.dip.fav || {}; return (f[a * 256 + b] || 0) - (f[b * 256 + a] || 0); },
  add(a, b, v) { if (a === b || !v) return; const f = G.dip.fav || (G.dip.fav = {}), n = this.of(a, b) + v; delete f[a * 256 + b]; delete f[b * 256 + a]; if (Math.abs(n) >= 0.5) f[n > 0 ? a * 256 + b : b * 256 + a] = Math.round(Math.abs(n) * 100) / 100; },
  monthly() { Deal.forget(); const f = G.dip.fav; for (const x of G.dip.aid) if (G.ec[x.t]) this.add(x.f, x.t, FAVV.aid * Econ.aidFelt(x.t, x.amt)); if (f) for (const k in f) { f[k] *= FAVV.fade; if (f[k] < 0.5 || !G.ec[k >> 8] || !G.ec[k & 255]) delete f[k]; } Call.monthly(); },
  text(c) { const v = Math.round(this.of(G.player, c)); return v > 0 ? `They owe us favours: ${v}` : v < 0 ? `We owe them favours: ${-v}` : ''; },
};

/* ---------------------------------------------------------------- calling others: come and fight, or send money */
// G.dip.prom: [{ id, f: who promised, t: to whom, A: things, foe, s: day }]: what c gives when the war is won. It takes land from the enemy, so it can only be paid then
const Call = {
  proms() { return G.dip.prom || (G.dip.prom = []); },
  // what speaks for k coming to help c against e. what: 'fight' or 'money'. A: what c promises for it
  why(k, c, e, what = 'fight', A = []) {
    const H = FAVV, w = findWar(c, e), C = cname(c), add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }; let L;
    if (what === 'fight') { L = Causes.helpWhy(k, c, e); add('Nobody goes to war gladly', -H.fight); if (w) { const lost = occupiedShareOf(w, c) || 0; if (lost > 0.3) add(`${C} is losing`, -(lost - 0.3) * H.lostCause); } }
    else { L = []; const r = Pol.rel(k, c), s = Pol.rel(k, e); add(r < 0 ? `It dislikes ${C}` : `It likes ${C}`, r * 0.6); add(s < 0 ? `It dislikes ${cname(e)}` : `It likes ${cname(e)}`, -s * 0.3); add('Money is short', -H.money - AI.interest(k) * 150); add(`${cname(e)} is seen as an aggressor`, (G.dip.aggr[e] || 0) * 0.2); }
    if (w && w.attacker === c) add(`${C} began this war`, -H.attacker); const f = Fav.of(c, k); add(f > 0 ? `It owes ${C} favours` : `${C} owes it favours`, f * H.counts); add(`${C} broke its word before`, -Trust.less(c) * 0.5);
    for (const it of A) { const l = []; Deal.worth(l, it, k, it.k === 'land' ? e : c, false); const v = Causes.sum(l) * (it.k === 'land' ? Math.min(1, Trust.of(c) / TRUSTV.usual) * 1.3 : 1); add(it.k === 'land' ? 'The land that we promise'.replace('we', c === G.player ? 'we' : C).replace('promise', c === G.player ? 'promise' : 'promises') : 'The money', v); } return L;
  },
  no(k, c, e, what) { return !isState(k) || k === c || k === e ? 'Not possible' : atWar(k, c) ? 'We are at war with them' : what === 'fight' && atWar(k, e) ? 'They fight there already' : what === 'fight' && !Causes.brigades(k) ? 'They have no brigades' : what === 'money' && G.dip.aid.some(x => x.f === k && x.t === c) ? 'They send money already' : what === 'fight' && Pol.allied(k, e) ? `They are allied with ${cname(e)}` : ''; },
  // the answer comes, and the favour is used
  run(k, c, e, what, A = []) {
    if (this.no(k, c, e, what) || !atWar(c, e)) return { ok: false, gone: true, L: [] }; const L = this.why(k, c, e, what, A), ok = Causes.sum(L) > 0; if (!ok) return { ok, L, why: (L.filter(x => x[1] < 0).sort((x, y) => x[1] - y[1])[0] || [''])[0] }; this.done(k, c, e, what, A); return { ok, L };
  },
  done(k, c, e, what, A = []) {
    const now = A.filter(x => x.k === 'money'), won = A.filter(x => x.k !== 'money'); for (const it of now) Deal.give(it, c, k, 0); if (won.length) this.proms().push({ id: this.proms().reduce((m, x) => Math.max(m, x.id), 0) + 1, f: c, t: k, A: won, foe: e, s: G.day });
    Fav.add(k, c, what === 'fight' ? FAVV.war : FAVV.aid * 4); if (what === 'money') { G.dip.aid.push({ f: k, t: c, amt: Econ.aid(k, c) }); Pol.recompute(); return; }
    Peace.endTruce(k, e); declareWar(k, e, ''); const w = findWar(k, e); if (w) { w.help = c; w.causes = [[`${cname(k)} answered the call of ${cname(c)}: ${Causes.bound(k, c, e).why}${won.length ? ', and it was promised land' : ''}`, 0]]; } Pol.addRel(k, c, 10, 0, 'Brothers in arms'); Pol.joined([k], e, `${cname(c)} called for help`, c);
  },
  // the war is over: what was promised is due
  due() {
    const P = G.player; for (const p of [...this.proms()]) {
      if (G.ec[p.f] && G.ec[p.t] && atWar(p.f, p.foe)) continue; G.dip.prom = this.proms().filter(x => x !== p); if (!G.ec[p.f] || !G.ec[p.t] || atWar(p.f, p.t)) continue;
      const A = p.A.filter(it => !Deal.no(it, p.f, p.t)), lost = p.A.filter(it => !A.includes(it)); if (lost.length && (p.f === P || p.t === P)) logMsg(`The land that ${p.f === P ? 'we' : cname(p.f)} promised to ${p.t === P ? 'us' : cname(p.t)} was not won. Nobody is to blame`, 'info'); if (!A.length) continue;
      if (p.f === P) { this.dueCard(p, A); continue; } const L = [['It gave its word', FAVV.keep + 15]]; for (const it of A) Deal.worth(L, it, p.f, p.t, true); L.push(['Its friend', Pol.rel(p.f, p.t) * 0.3]); if (Causes.power(p.t) > Causes.power(p.f)) L.push([`It fears ${cname(p.t)}`, 15]); this.settle(p.f, p.t, A, Causes.sum(L) > 0);
    }
  },
  settle(f, t, A, keep) {
    if (keep && A.some(it => Deal.no(it, f, t))) keep = false;   // somebody else has the land by now
    if (keep) { Deal.sign({ a: f, b: t, A, B: [] }, { force: 1, title: `The promise to ${cname(t)}` }); Pol.addRel(f, t, 10, 5, 'A promise kept'); return; } const P = G.player; Trust.broke(f, 'promise', t); Pol.addRel(f, t, -40, -15, 'A broken promise'); World2.addGrudge(t, f, 30); News.tell('treaty', [f, t], `${cname(f)} does not give ${t === P ? 'us' : cname(t)} the land that it promised for our help`.replace('our help', t === P ? 'our help' : 'its help'), M.countries[t].cap, { k: t === P ? 'bad' : 'info' });
  },
  dueCard(p, A) { const T = cname(p.t); UI.eventCard({ kind: 'diplomacy', title: `${T} waits for its reward`, hex: Deal.hexes(A[0], p.f)[0] ?? M.countries[p.t].cap, text: `The war with ${cname(p.foe)} is over. For its help we promised ${T}: ${A.map(x => { const s = Deal.text(x, p.f, p.t); return lowFirst(s); }).join(', ')}.`, options: [{ label: 'Keep our word', effect: `Relations with ${T} +10. ${Deal.effect({ a: p.f, b: p.t, A, B: [] })}`, fn: deed('promise', p.t, A, true) }, { label: 'Keep the land', effect: `Relations with ${T} −40, trust in our word −${TRUSTV.promise}. Nobody believes our next promise.`, fn: deed('promise', p.t, A, false) }] }); },
  // computer countries in a war that was forced on them, or that goes badly, call their friends. The strongest first
  monthly() {
    const P = G.player; for (const w of [...G.wars]) for (const [c, e] of [[w.a, w.b], [w.b, w.a]]) {
      if (c === P || w.help != null || !G.wars.includes(w) || !isState(c) || !isState(e) || rnd() > 0.2 || (w.attacker === c && (wsFor(w, c) || 0) > -10)) continue; let best = null;
      for (let k = 0; k < NC(); k++) { if (this.no(k, c, e, 'fight') || (Pol.rel(k, c) < 35 && !Pol.allied(k, c)) || enemiesOf(k).length) continue; const s = Causes.sum(this.why(k, c, e)); if (s > -25 && (!best || s * 1 + Causes.brigades(k) > best.v)) best = { k, s, v: s + Causes.brigades(k) }; }
      if (!best) continue; const k = best.k; let A = []; if (best.s <= 0 || k === P) { for (let q = 1; q <= 4; q++) { const v = G.ec[c].gdp * 0.005 * q; A = [{ k: 'money', v: +v.toPrecision(2), y: 0 }]; if (k === P || Causes.sum(this.why(k, c, e, 'fight', A)) > 0) break; } }
      if (k !== P) { this.run(k, c, e, 'fight', A); continue; } if (Ops.cool('callus:' + c)) continue; Ops.setCool('callus:' + c, 240); this.card(c, e, A);
    }
  },
  card(c, e, A) {
    const P = G.player, C = cname(c), E = cname(e), f = Math.round(Fav.of(c, P)); UI.eventCard({ kind: 'war', title: `${C} calls us to war`, hex: M.countries[c].cap, text: `${C} fights ${E} and asks us to join. It pays ${money(A[0].v)} for it, and will owe us a favour.${f > 0 ? ` We owe them favours: ${f}.` : ''}`,
      options: [{ label: 'Join the war', effect: `War with ${E}. They owe us ${FAVV.war} favours, relations +10.`, fn: deed('callJoin', c, e, A) }, { label: 'Send money instead', effect: `${money(Econ.aid(P, c))} a year. Relations with ${C} +8, with ${E} −10.`, fn: deed('callAid', c, e) }, { label: 'Refuse', effect: `Relations with ${C} −${f > 0 ? 10 : 4}.${f > 0 ? ' They remember what we owe them.' : ''}`, fn: deed('rel', c, f > 0 ? -10 : -4) }] });
  },
};

// envoys: the answer comes after some days. They weigh the deal on that day, not on the day we asked
OPX.deal = {
  label: o => `Envoy to ${cname(o.t)}: a deal`,
  run(o) {
    const D = o.D, r = Deal.ask(o.t, D), t = cname(o.t); if (r.ok && Deal.sign(D)) return; if (o.c !== G.player) return; if (!r.no) Pol.addRel(o.c, o.t, -1, 0, 'A refused deal');
    Res.done(`${t} refuses our deal`, null, null, 't', { c: o.t, h: M.countries[o.t].cap, bad: true, go: ['diplomacy', 'Deals'], l: [], note: r.no ? r.no + '.' : `Most against it: ${lowFirst(r.why)}.` });
  },
};
OPX.call = {
  label: o => `Asking ${cname(o.t)} ${o.w === 'fight' ? 'to join the war' : 'for money'}`,
  run(o) {
    const r = Call.run(o.t, o.c, o.foe, o.w, o.A), t = cname(o.t); if (o.c !== G.player || r.gone) return; if (!r.ok) Pol.addRel(o.c, o.t, -2, 0, 'A refused call');
    Res.done(r.ok ? (o.w === 'fight' ? `${t} joins our war` : `${t} sends money`) : `${t} does not help us`, null, null, 't', { c: o.t, h: M.countries[o.t].cap, bad: !r.ok, l: r.ok ? [{ k: 't', n: 'Favours we owe them', from: '', to: String(Math.max(0, -Math.round(Fav.of(o.c, o.t)))), g: 0 }] : [], note: r.ok ? (o.A && o.A.some(x => x.k === 'land') ? 'They expect the land we promised when the war is over.' : null) : `Reason: ${lowFirst(r.why)}.` });
  },
};
onDay(4, () => { if (G.dip && (G.dip.prom || []).length) Call.due(); });
{
  // a word that was given in a deal binds: a new claim on the same land, or a war on a country that we promised to leave alone, breaks it
  const claim = Pol.startClaim; Pol.startClaim = function (c, t, ...a) { const D = Deal.word(c, t, 'drop'); if (D) { if (c !== G.player) return null; Deal.break(c, D, 'a new claim'); } return claim.call(this, c, t, ...a); };
  const war = Pol.declare; Pol.declare = function (a, b, o) { const D = Deal.word(a, b); if (D) Deal.break(a, D, `its war on ${cname(b)}`); for (const x of [...Deal.list()]) if ((x.a === a && x.b === b) || (x.a === b && x.b === a)) Deal.break(a, x, `its war on ${cname(b)}`); return war.call(this, a, b, o); };
  const gone = Nation.clear; Nation.clear = function (c) { gone.call(this, c); const d = G.dip; for (const D of [...Deal.list()]) if (D.a === c || D.b === c) Deal.drop(D); d.prom = Call.proms().filter(p => p.f !== c && p.t !== c && p.foe !== c); };
}
