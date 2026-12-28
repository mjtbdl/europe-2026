/* Europe 2026: ceasefire, prisoners and the peace conference (version 3.2).
   Everybody who fought the same enemy sits at one table. What each did in the war gives it a share (Table.shares), and the one that did the most leads the
   talks. All answers are lists [[text, points]] as in causes.js: above zero is yes, and the player reads the same list.
   Land and prices of a peace: Peace (peace.js). What happens after it: after.js. Values: data/rules.json, "talks". Targets: design/values.md */
'use strict';

let CEASEV, POWV, SHAREV, PARTV, REWV, OPINV, DIVV, TERMV, VOTEV, BROKV;
fromData(({ rules: { talks: T } }) => { ({ cease: CEASEV, prisoners: POWV, share: SHAREV, partner: PARTV, reward: REWV, opinion: OPINV, divide: DIVV, terms: TERMV, votes: VOTEV, broker: BROKV } = T); });

// a list of reasons and the function that adds to it: small things are left out
const reasons = () => { const L = []; return [L, (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }]; };
const perc = x => Math.round(x * 100) + '%';
const others = l => listTxt(l.map(cname), 3);

/* ---------------------------------------------------------------- prisoners */
// G.dip.pow: { holder * 256 + of: men }. Their own country has counted them as lost; those who come home can fight again
const Pow = {
  all() { return G.dip.pow || (G.dip.pow = {}); },
  of(h, c) { return Math.round((G.dip.pow || {})[h * 256 + c] || 0); },
  add(h, c, n) { const D = this.all(), q = h * 256 + c, v = (D[q] || 0) + n; if (v < 1) delete D[q]; else D[q] = Math.round(v); },
  // a brigade is wiped out: who was surrounded gives up, others leave some men behind
  caught(u, foe, how, men) { const w = foe >= 0 && G.dip ? findWar(u.c, foe) : null; if (w && Will.counts(w)) this.add(foe, u.c, men * (POWV[how] || 0)); },
  free(h, c, n = this.of(h, c)) { n = Math.min(n, this.of(h, c)); if (n <= 0) return 0; this.add(h, c, -n); if (G.cs[c]) G.cs[c].mp += n * POWV.back; return n; },
  // how much n men are missed at home: against the size of the army
  missed: (c, n) => POWV.worth * Math.min(1, n / Math.max(4 * MEN, Causes.brigades(c) * MEN)),
  // an exchange, man for man
  swapWhy(c, o) {
    const [L, add] = reasons(), n = Math.min(this.of(c, o), this.of(o, c)), O = cname(o); if (n < 1) return [['There is nobody to exchange', -99]]; add('Its men come home', 6 + this.missed(c, n)); add(`${O} gets as many soldiers back`, -Math.min(14, this.missed(o, n) * 0.6));
    add(`It does not trust ${O}`, -Trust.less(o) * 0.3); add('Every talk with an enemy costs votes', -4); return L;
  },
  swapNo(a, b) { return !atWar(a, b) ? 'We are at peace' : Math.min(this.of(a, b), this.of(b, a)) < POWV.least ? `Both sides must hold at least ${menTxt(POWV.least)} men` : ''; },
  swap(a, b) {
    const n = Math.min(this.of(a, b), this.of(b, a)); if (n < 1) return 0; this.free(a, b, n); this.free(b, a, n); Pol.addRel(a, b, 4, 0, 'Prisoners exchanged');
    News.tell('treaty', [a, b], `${cname(a)} and ${cname(b)} exchange ${menTxt(n)} prisoners each`, M.countries[a].cap, { k: a === G.player || b === G.player ? 'good' : 'info' }); return n;
  },
  text(o) { const P = G.player, we = this.of(P, o), they = this.of(o, P); return we || they ? `Prisoners: we hold ${menTxt(we)}, they hold ${menTxt(they)}` : ''; },
  monthly() {
    const P = G.player; for (const w of [...G.wars]) {
      if (!Will.counts(w) || G.day - w.start < 90 || this.swapNo(w.a, w.b) || rnd() > 0.3) continue; const us = w.a === P ? w.b : w.b === P ? w.a : -1;
      if (us >= 0) { if (Causes.sum(this.swapWhy(us, P)) > 0 && !Ops.cool('swap:' + us)) { Ops.setCool('swap:' + us, 200); this.card(us); } } else if (Causes.sum(this.swapWhy(w.a, w.b)) > 0 && Causes.sum(this.swapWhy(w.b, w.a)) > 0) this.swap(w.a, w.b);
    }
  },
  card(o) { const P = G.player, n = Math.min(this.of(P, o), this.of(o, P)); UI.eventCard({ kind: 'war', title: `${cname(o)} offers to exchange prisoners`, hex: homeCap(o), text: `Man for man: ${menTxt(n)} of ours for ${menTxt(n)} of theirs. ${this.text(o)}.`, options: [{ label: 'Exchange them', effect: `${menTxt(n * POWV.back)} men come back to our reserves, and as many to theirs.`, fn: deed('swapNow', o) }, { label: 'Refuse', effect: 'We keep them for the peace talks.', fn: () => { } }] }); },
};
OPX.swap = { label: o => `Offer to ${cname(o.t)}: exchange prisoners`, run(o) {
  const L = Pow.swapWhy(o.t, o.c), ok = !Pow.swapNo(o.c, o.t) && Causes.sum(L) > 0, n = ok ? Pow.swap(o.c, o.t) : 0; if (o.c !== G.player) return;
  Res.done(ok ? 'Our prisoners come home' : `${cname(o.t)} refuses the exchange`, null, null, 't', { c: o.t, h: homeCap(o.t), bad: !ok, l: ok ? [{ k: 't', n: 'Men back in our reserves', from: '', to: menTxt(n * POWV.back), g: 1 }] : [], note: ok ? null : `Reason: ${lowFirst(worst(L))}.` });
} };

/* ---------------------------------------------------------------- ceasefire: the war goes on, but nobody shoots and nobody moves the front */
// G.dip.cease: [{ a, b, s: day it began, by: who asked for it }]. A new list for every change, so that the fast test below notices it
const Cease = {
  list() { return G.dip.cease || (G.dip.cease = []); },
  on(a, b) {
    const l = G.dip && G.dip.cease; if (!l || !l.length) return false; if (this._l !== l) { this._l = l; this._s = new Set(l.flatMap(x => [x.a * 256 + x.b, x.b * 256 + x.a])); } return this._s.has(a * 256 + b);
  },
  find(a, b) { return this.list().find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); },
  // do any of the enemies of c still shoot?
  quiet(c) { const e = Will.wars(c); return e.length > 0 && e.every(w => this.on(w.a, w.b)); },
  // the longer the guns are silent, the easier the talks: points for signing a peace
  talks(a, b) { const x = this.find(a, b); return x ? Math.min(CEASEV.most, (G.day - x.s) / 30 * CEASEV.peace) : 0; },

  // what speaks for and against a ceasefire with o, for c. m: a third country that asks for it
  why(c, o, m = -1) {
    const V = CEASEV, w = findWar(c, o), [L, add] = reasons(); if (!w || !Will.counts(w)) return [['There is no war to stop', -99]];
    const O = cname(o), will = Will.inWar(w, c), ws = wsFor(w, c) || 0, lost = Will.held(o, c); let org = 0, n = 0; for (const u of G.units) if (u.c === c) { org += u.org / typeOf(u).org; n++; }
    add(will < 50 ? 'Its people are tired of the war' : 'Its people still want to fight', (50 - will) * V.will); add(ws > 0 ? 'It is winning' : 'It is losing', ws > 0 ? -ws * V.winning : -ws * V.losing);
    add('Its brigades need rest', n ? Math.max(0, 0.8 - org / n) * V.rest : 0); if (Will.aimHeld(w, c)) add('It holds what it came for', V.aim); else if (w.attacker === c) add('It has not reached its aim', -V.aim);
    add(`${O} would stay on its land`, -Math.min(V.land, lost * 150)); add(`It does not trust ${O}`, -Trust.less(o) * V.trust); if (((G.dip.ceaseBroke || {})[o * 256 + c] || -9999) > G.day - 730) add(`${O} broke the last ceasefire`, -V.broke); add('A pause helps the enemy too', -V.start);
    if (m >= 0) Broker.asks(add, c, m); return L;
  },
  // what speaks for and against shooting again
  breakWhy(c, o) {
    const V = CEASEV, w = findWar(c, o), [L, add] = reasons(); if (!w) return [['The war is over', -99]]; const O = cname(o), will = Will.inWar(w, c), r = Causes.power(c) * (1 - Causes.tied(c, o)) / Math.max(1, Causes.seen(c, o) * (1 - Causes.tied(o, c))), x = this.find(c, o);
    add('It gave its word', -V.word); add(r >= 1 ? 'It is stronger now' : `${O} is stronger`, r >= 1 ? Math.min(40, (r - 1) * V.stronger) : -Math.min(50, (1 / Math.max(0.05, r) - 1) * V.stronger)); add(`${O} stands on its land`, Math.min(V.land, Will.held(o, c) * 150));
    if (w.attacker === c && !Will.aimHeld(w, c)) add('It has not reached its aim', V.aim); add(will < 60 ? 'Its people want peace' : 'Its people want to fight', (will - 60) * V.tired); add('The talks go on', -this.talks(c, o) * V.talk); if (x) add('Everybody got used to the silence', -Math.min(20, (G.day - x.s) * V.calm * 0.3));
    if (G.pol[c].gov === 'dem') add('Its voters would not forgive it', -10); return L;
  },
  // both sides stop: everybody who fights beside a with everybody who fights beside b
  start(a, b, by = a) {
    const l = [...this.list()]; for (const x of Table.side(a, b)) for (const y of Table.side(b, a)) if (findWar(x, y) && !this.on(x, y)) l.push({ a: x, b: y, s: G.day, by }); if (l.length === this.list().length) return false; G.dip.cease = l;
    for (const u of G.units) if (u.ord && u.ord.k === 'attack' && u.ord.h >= 0 && this.on(u.c, G.ctrl[u.ord.h])) { u.ord = null; u.path = null; } for (const [t, x] of battles) if (this.on(x.ac, x.dc)) battles.delete(t);
    for (const k in G.occ) { const h = +k, o = G.occ[k]; if (this.on(o.c, G.ctrl[h]) && uAt(h).some(u => u.c === o.c) && !uAt(h).some(u => u.c === G.ctrl[h])) { flipHex(h, o.c); delete G.occ[k]; } }   // who stands in a hex holds it
    tense(-2); dirtyMap = true;
    const P = G.player, us = l.some(x => x.s === G.day && (x.a === P || x.b === P)), W = Table.side(a, b), Z = Table.side(b, a); News.tell('peace', [...W, ...Z], `${us ? 'Ceasefire' : `${cname(a)} and ${cname(b)} agree to a ceasefire`}${us ? ` with ${others(W.includes(P) ? Z : W)}` : ''}. The front freezes and talks begin${by !== a && by !== b ? `. ${by === P ? 'We' : cname(by)} brought them together` : ''}`, homeCap(b), { k: us ? 'good' : 'info' }); return true;
  },
  end(a, b) { if (this.find(a, b)) G.dip.cease = this.list().filter(x => !((x.a === a && x.b === b) || (x.a === b && x.b === a))); },
  // c shoots first. The one that speaks for its side ends it for everybody on it
  break(c, o) {
    const side = Will.leader(c, o) === c ? Table.side(c, o) : [c], foes = Table.side(o, c); if (!this.find(c, o)) return; G.dip.cease = this.list().filter(x => !((side.includes(x.a) && foes.includes(x.b)) || (side.includes(x.b) && foes.includes(x.a)))); (G.dip.ceaseBroke = G.dip.ceaseBroke || {})[c * 256 + o] = G.day;
    Trust.broke(c, 'cease', o); Pol.allAddRel(c, CEASEV.relations, k => k !== o && !side.includes(k), 'A broken ceasefire'); Pol.addRel(c, o, -10, 0, 'A broken ceasefire'); World2.aggrAdd(c, 8); if (G.pol[c].gov === 'dem') G.pol[c].legit = Math.max(0, G.pol[c].legit - 4); tense(3); dirtyMap = true;
    const P = G.player, us = c === P, L = us ? null : Causes.reasons(this.breakWhy(c, o), 1)[0]; News.tell('war', [c, o], `${us ? 'We break' : cname(c) + ' breaks'} the ceasefire with ${o === P ? 'us' : cname(o)}${L ? `. Reason: ${lowFirst(L[0])}` : ''}`, facing(c, [o])[0] ?? homeCap(o), { k: o === P ? 'bad' : 'info' }); if (o === P) UI.autoPause('war');
  },
  // c, a computer country in a war with o: does it stop shooting, or begin again?
  think(w) {
    const P = G.player, { a, b } = w, us = a === P ? b : b === P ? a : -1; if (this.on(a, b)) { for (const [c, o] of [[a, b], [b, a]]) if (c !== P && Causes.sum(this.breakWhy(c, o)) > 0 && rnd() < 0.3) return this.break(c, o); return; }
    if (us >= 0) { if (!Ops.cool('cease:' + us) && Causes.sum(this.why(us, P)) > 0) { Ops.setCool('cease:' + us, 90); this.card(us); } return; }
    if (Causes.sum(this.why(a, b)) > 0 && Causes.sum(this.why(b, a)) > 0) this.start(a, b);
  },
  no(a, b) { return !findWar(a, b) ? 'We are at peace' : this.on(a, b) ? 'The guns are silent already' : Ops.find(o => o.k === 'cease' && o.c === a && o.t === b) ? 'We asked them already' : ''; },
  card(o) {
    const L = this.why(o, G.player), t = Causes.reasons(L, 1)[0]; UI.eventCard({ kind: 'war', title: `${cname(o)} offers a ceasefire`, hex: homeCap(o), text: `The front freezes where it is and talks begin.${t ? ` Why they ask: ${lowFirst(t[0])}.` : ''}`, options: [{ label: 'Agree', effect: 'Nobody attacks and nobody advances. The longer it holds, the easier a peace. Either side can break it.', fn: deed('ceaseYes', o) }, { label: 'Refuse', effect: 'The war goes on. They may ask again in three months.', fn: () => { } }] });
  },
};
OPX.cease = { label: o => `Offer to ${cname(o.t)}: a ceasefire`, run(o) {
  if (!findWar(o.c, o.t) || Cease.on(o.c, o.t)) return; const L = Cease.why(o.t, o.c), ok = Causes.sum(L) > 0; if (ok) { Cease.start(o.c, o.t); return; } if (o.c === G.player) Res.done(`${cname(o.t)} refuses a ceasefire`, null, null, 't', { c: o.t, h: homeCap(o.t), bad: true, l: [], note: `Reason: ${lowFirst(worst(L))}.` });
} };

/* ---------------------------------------------------------------- the peace conference */
const Table = {
  // do k and x fight y together?
  together(k, x, y) {
    if (atWar(k, x)) return false; const h = c => { const w = findWar(c, y); return w ? w.help ?? Will.role(w, c).f : undefined; }, a = h(k), b = h(x);
    return a === x || b === k || (a !== undefined && a === b) || Pol.allied(x, k) || !!(G.client && (G.client[k] === x || G.client[x] === k)) || Pol.rel(x, k) >= 40;
  },
  // everybody who fights y beside x, x first
  side(x, y) { const F = Will.wars(y).map(w => Will.foe(w, y)), S = [x]; for (let i = 0; i < S.length; i++) for (const k of F) if (!S.includes(k) && this.together(k, S[i], y) && !S.some(s => atWar(s, k))) S.push(k); return S; },
  // the country that k came to help against y, or undefined
  helps(k, y) { const w = findWar(k, y); if (!w) return undefined; return w.help != null && w.help !== k && w.help !== y ? w.help : Will.role(w, k).f; },

  /* -------- partner or supporter */
  // why k wants land of y, and not only to help: above zero it is a partner
  partnerWhy(k, y) {
    const V = PARTV, [L, add] = reasons(), Y = cname(y), kin = Math.max(0, ...Pol.kinRegions(k, y).map(r => r.share)); add('It came to help', V.start); if (G.dip.claims.some(c => c.c === k && c.t === y)) add(`It claims land of ${Y}`, V.claim); if (Ambition.targets(k).includes(y)) add('Its national ambition', V.ambition);
    if (kin >= 20) add('Its own people live there', V.kin); if (Pol.neighbours(k).includes(y)) add('It lies next door', V.near); if (Call.proms().some(p => p.t === k && p.foe === y && p.A.some(i => i.k === 'land'))) add('It was promised land', V.promise); add(`Its ${FAM[Pol.fam(k)] || ''} government`, (IDEO[Pol.fam(k)] || IDEO.cr).aggr * 0.4); if (G.pol[k].gov === 'dem') add('Its voters want no foreign land', V.people); return L;
  },
  // 'main': it is its own war. 'partner': it wants land. 'support': it helps, and gets a reward
  kind(k, y) { const w = findWar(k, y); if (!w || this.helps(k, y) === undefined) return 'main'; if (!w.part) w.part = k === G.player ? 'partner' : Causes.sum(this.partnerWhy(k, y)) > 0 ? 'partner' : 'support'; return w.part; },
  // the best claim that somebody can back
  claim(k, l) { return G.dip.claims.filter(c => c.c === k && c.t !== l && c.step < LADDER.length && c.back == null && !atWar(k, c.t)).sort((a, b) => b.step - a.step)[0]; },
  REW: { money: 'Money', favours: 'Favours', base: 'A base', claim: 'Backing for a claim' },
  rewards(k, l) { return ['money', 'favours', ...(Pass.ok(k, l) && Pass.term(k, l) === 'base agreement' ? [] : ['base']), ...(this.claim(k, l) ? ['claim'] : [])]; },
  // what a supporter wants from l, the leader
  wants(k, l, y) {
    const w = findWar(k, y), R = this.rewards(k, l); if (w && w.want && R.includes(w.want)) return w.want; if (k === G.player) return 'favours';
    const f = Causes.fear(k), s = { money: 8 + AI.interest(k) * 160, favours: 14, base: (G.rank[k] <= 6 ? 14 : 2) + (f && Pol.neighbours(l).includes(f.k) ? 12 : 0), claim: 22 }, b = R.sort((x, z) => s[z] - s[x])[0]; if (w) w.want = b; return b;
  },
  rewardText(k, l, share) {
    const r = l === G.player ? 'we pay' : `${cname(l)} pays`; const y = this._y; const what = this.wants(k, l, y); return { money: `${r} ${money(this.pay(l, share))}`, favours: `${l === G.player ? 'we owe' : `${cname(l)} owes`} ${Math.round(this.fav(share))} favours`, base: `a base in ${l === G.player ? 'our country' : cname(l)} for ${TERMV.years} years`, claim: 'its claim gets our backing'.replace('our', l === G.player ? 'our' : `${cname(l)}'s`) }[what];
  },
  pay: (l, share) => +Math.min(Deal.most(l, 0), G.ec[l].gdp * REWV.money * (0.3 + share)).toPrecision(2), fav: share => 10 + REWV.favours * share,
  reward(k, l, y, share) {
    const what = this.wants(k, l, y); if (what === 'money') { const v = this.pay(l, share); G.ec[l].debt += v; G.ec[k].debt -= v; } else if (what === 'favours') Fav.add(k, l, this.fav(share)); else if (what === 'base') { Pass.grant(l, k, 365 * TERMV.years); }
    else { const c = this.claim(k, l); if (c) { c.back = l; Pol.addRel(l, c.t, -8, 0, `Backs the claim on ${claimName(c)}`); } } return what;
  },

  /* -------- what each did in the war: [{ k, s: share of the war, land, hits, own: 0 to 1 }], the biggest first */
  shares(y, S) {
    const V = SHAREV, R = S.map(k => { const w = findWar(k, y), a = w && w.a === k; return { k, land: Will.held(k, y), hits: w ? Math.max(0, (a ? w.cb : w.ca) || 0) : 0, own: w ? Math.max(0, (a ? w.ca : w.cb) || 0) : 0 }; }), all = f => R.reduce((s, r) => s + r[f], 0), T = { land: all('land'), hits: all('hits'), own: all('own') };
    let W = 0; for (const f in T) { if (T[f] < (f === 'land' ? 1e-6 : 50)) { T[f] = 0; continue; } W += V[f]; } const n = R.map(r => Causes.brigades(r.k) + 1), N = n.reduce((a, b) => a + b, 0);
    R.forEach((r, i) => { r.s = 0; for (const f in T) { r[f] = T[f] ? r[f] / T[f] : 0; if (T[f]) r.s += r[f] * V[f] / W; } if (!W) r.s = n[i] / N; }); return R.sort((a, b) => b.s - a.s);
  },
  // who leads the talks: the country that did the most, unless it gave the lead away
  leader(y, S) { const R = this.shares(y, S), w = R.find(r => !(findWar(r.k, y) || {}).yield) || R[0]; return w.k; },
  // the allies in a deal of x: everybody on its side but those who stay out of it (spec.no). A helper cannot speak for the country it helps, unless it leads the table
  team(x, y, spec) { return !spec.allies || !(x === G.player || spec.table || Will.leader(x, y) === x) ? [] : this.side(x, y).filter(k => k !== x && !(spec.no || []).includes(k)); },
  // the map of a peace of the whole side S with y: like peaceMap, with S as one
  map(S, y, kind) {
    if (S.length === 1) return peaceMap(S[0], y, kind); const out = new Map(), own = new Uint8Array(256), x = S[0]; for (const k of S) own[k] = this.kind(k, y) === 'support' && k !== x ? 2 : 1; const to = k => (own[k] === 2 ? x : k), D = new Map();
    for (const h of M.playable) { const o = G.owner[h], c = G.ctrl[h]; if ((o === y && own[c]) || (own[o] && c === y)) out.set(h, kind === 'keep' ? (o === y ? to(c) : c) : o); if (kind === 'districts' && (o === y || own[o])) { const q = o === y ? 1 : 2, d = M.district[h] * 4 + q; let r = D.get(d); if (!r) D.set(d, r = { n: 0, held: 0, by: {}, o }); r.n++; if (q === 1 ? own[c] : c === y) { r.held++; r.by[c] = (r.by[c] || 0) + 1; } } }
    for (const [d, r] of D) { if (!r.held || r.held * 2 < r.n) continue; const best = to(+Object.keys(r.by).sort((a, b) => r.by[b] - r.by[a])[0]); for (const h of Peace.distHexes(d >> 2)) { const o = G.owner[h], c = G.ctrl[h]; if (d % 4 === 1 ? o === y && (own[c] || c === y) : o === r.o && own[o] && (c === o || c === y)) out.set(h, best); } }
    if (kind === 'puppet' || kind === 'regime') for (const h of heldBefore(x, y)) out.set(h, x); return out;
  },
  // who gets which district when the leader wants a fair table: who holds it, whose people live there, who claims it or was promised it, and what each still has to get
  divide(x, y, S, land, R = this.shares(y, S)) {
    const V = DIVV, P = S.filter(k => k === x || this.kind(k, y) !== 'support'), D = new Map(), who = {}; if (P.length < 2) return who;
    for (const [h, o] of land) if (G.owner[h] === y && S.includes(o)) { const d = M.district[h]; let r = D.get(d); if (!r) D.set(d, r = { d, v: 0, h: [], by: {} }); r.v += M.value[h]; r.h.push(h); r.by[G.ctrl[h]] = (r.by[G.ctrl[h]] || 0) + 1; }
    const all = [...D.values()].reduce((s, r) => s + r.v, 0) || 1, part = k => R.find(r => r.k === k).s, sum = P.reduce((s, k) => s + part(k), 0) || 1, got = {}, mine = {}; for (const k of P) { got[k] = 0; mine[k] = new Set(); }
    const near = (k, r) => r.h.some(h => { for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && (G.owner[j] === k || mine[k].has(j))) return true; } return false; });
    for (const r of [...D.values()].sort((a, b) => b.v - a.v)) {
      let best = x, bs = -1e9; for (const k of P) { const cl = G.dip.claims.some(c => c.c === k && c.t === y && r.h.some(h => inClaim(c, h))), s = V.holds * (r.by[k] || 0) / r.h.length + r.h.reduce((a, h) => a + kinShare(k, h), 0) / r.h.length * V.kin + (cl ? V.claim : 0) + (this.promised(k, r.d, y) ? V.promise : 0) - (near(k, r) ? 0 : V.far) + V.due * (part(k) / sum - got[k] / all) + (k === x ? 1 : 0); if (s > bs) { bs = s; best = k; } }
      who[r.d] = best; got[best] += r.v; for (const h of r.h) mine[best].add(h);
    }
    return who;
  },
  promised(k, d, y) { return Call.proms().some(p => p.t === k && p.foe === y && p.A.some(i => i.k === 'land' && i.d.includes(d))); },

  /* -------- what the table thinks */
  // what k thinks about a deal of x: what it did against what it gets. [[text, points]]
  opinion(deal, k, R = this.shares(deal.y, [deal.x, ...deal.allies])) {
    const V = OPINV, { x, y, land } = deal, [L, add] = reasons(), r = R.find(q => q.k === k), S = [x, ...deal.allies], kind = this.kind(k, y), X = cname(x); if (!r) return L; let all = 0, got = 0, cl = 0, won = 0; const C = G.dip.claims.filter(c => c.c === k && c.t === y);
    for (const [h, o] of land) if (G.owner[h] === y && S.includes(o)) { const v = M.value[h]; all += v; if (o === k) got += v; if (C.length && C.some(c => inClaim(c, h))) { if (o === k) won++; else cl++; } }
    const more = !!(deal.rep || deal.gas || deal.gov), due = r.s * V.due * (all ? 1 : more ? 0.4 : 0);
    if (kind === 'support') { const paid = !(deal.spec.unpaid || []).includes(k); add(`It did ${perc(r.s)} of the fighting`, -due - 4); add(paid ? `Its reward: ${this.REW[this.wants(k, x, y)].toLowerCase()}` : 'It gets no reward', paid ? due + V.reward : -V.reward); }
    else { add(`It did ${perc(r.s)} of the fighting`, -due); if (all) add(`It gets ${perc(got / all)} of the land`, got / all * V.due); }
    if (won) add('It gets land that it claims', V.claim); else if (cl) add('Others get land that it claims', -V.claim);
    for (const p of Call.proms()) if (p.f === x && p.t === k && p.foe === y) for (const i of p.A) if (i.k === 'land') { const hs = i.d.flatMap(d => Peace.distHexes(d)).filter(h => G.owner[h] === y && S.includes(land.get(h))); if (hs.length) { const ok = hs.every(h => land.get(h) === k); add(ok ? `${X} keeps its promise` : `${X} promised it land`, ok ? V.promise * 0.4 : -V.promise); } }
    if ((deal.arm || deal.gov || deal.out) && Pol.neighbours(k).includes(y)) add(`${cname(y)} is no danger any more`, V.safe); if (Pow.of(y, k)) add('Its prisoners come home', 3); add(Pol.rel(k, x) < 0 ? `It dislikes ${X}` : `It likes ${X}`, Pol.rel(k, x) * 0.1); return L;
  },
  // the one that did the most has to agree when somebody else proposes
  veto(deal) { const S = [deal.x, ...deal.allies]; if (S.length < 2) return null; const l = this.leader(deal.y, S); if (l === deal.x) return null; const L = this.opinion(deal, l), s = Causes.sum(L); return { k: l, L, s, no: s < 0 }; },
  // after the signatures: rewards, promises, and what everybody thinks of the leader
  settle(deal, O) {
    const { x, y } = deal; for (const o of O) {
      if (o.kind === 'support' && !(deal.spec.unpaid || []).includes(o.k)) this.reward(o.k, x, y, o.s); const s = Causes.sum(o.L), v = Math.round(within(s * OPINV.relations, -25, 12)); if (v) Pol.addRel(o.k, x, v, 0, v > 0 ? 'A fair peace' : 'Its part of the peace'); if (s < -12) { World2.addGrudge(o.k, x, -s * 0.5); Fav.add(o.k, x, -s * 0.4); }
      if (x === G.player || o.k === G.player) logMsg(o.k === G.player ? `At the table with ${cname(x)} we got what our part of the war was worth: ${s >= 0 ? 'enough' : 'too little'}` : `${cname(o.k)} is ${s >= 0 ? 'content with' : 'angry about'} its part of the peace: ${lowFirst(s >= 0 ? best1(o.L) : worst(o.L))}`, s >= 0 ? 'good' : 'bad', homeCap(o.k));
    }
    G.dip.prom = Call.proms().filter(p => !(p.foe === y && O.some(o => o.k === p.t) && p.A.every(i => i.k === 'land' && i.d.every(d => Peace.distHexes(d).every(h => G.owner[h] === p.t || (G.owner[h] !== p.f && G.ctrl[h] !== p.f))))));
  },

  /* -------- terms beyond the land */
  // what x wants from y besides land: [[key, points, reason]], the strongest first
  wish(x, y, land) {
    const l = [], put = (k, v, t) => { if (v > TERMV.wish) l.push([k, v, t]); }, near = Pol.neighbours(x).includes(y), r = Causes.seen(x, y) / Math.max(1, Causes.power(x)), gov = G.pol[x].gov, hard = gov === 'dem' ? 0 : gov === 'aut' ? 5 : 2, own = [...land].some(([h, o]) => o === x && G.owner[h] === y), friends = Bind.friends(y).filter(k => Pol.rel(x, k) < 10);
    put('arm', 6 * Math.min(2, r) + (near ? 8 : 0) + World2.grudge(x, y) * 0.1 + hard - 4, 'its army is a danger'); put('out', Math.min(20, friends.length * 5) + (near ? 3 : 0) + hard, 'its friends are our enemies'); put('gas', (G.ec[x].eBal < 0 ? 14 : 0) + (Bind.gas(x, y) > 1 ? 1 : -99), 'we are short of energy');
    put('rep', 10 + AI.interest(x) * 60 + hard, 'the war was expensive'); put('dmz', near ? 10 : 0, 'the border has to be safe'); put('gov', (near ? 6 : 0) + hard * 1.6 + (own ? -6 : 4), 'we want a friend there'); if (Bind.kinDistricts(x, y, land).length) put('vote', 14, 'our people live there'); return l.sort((a, b) => b[1] - a[1]);
  },
  put(spec, k, x, y, land) { return { ...spec, ...{ arm: { arm: 1 }, out: { out: 1 }, gas: { gas: 1 }, rep: { rep: 1 }, dmz: { dmz: true }, gov: { gov: 'puppet' }, vote: { d: { ...(spec.d || {}), ...Object.fromEntries(Bind.kinDistricts(x, y, land).map(d => [d, 3])) } } }[k] }; },
  // the best deal that a computer country x gets from y with this land. cap: y has given up and signs anything
  extras(x, y, spec) {
    let best = Peace.build(x, y, spec), n = 0; for (const [k] of this.wish(x, y, best.land)) { if (n >= TERMV.most) break; const s = this.put(best.spec, k, x, y, best.land), d = Peace.build(x, y, s); if (best.cap || Peace.evaluate(d).ok) { best = d; n++; } } return best;
  },
  // two sides of a war, W ahead: the deal that both would sign now, or null. The one that did the most speaks for the side of W
  find(w, W, L) {
    const S = this.side(W, L), P = G.player, x = this.leader(L, S), no = S.includes(P) ? [P] : undefined; if (x === P) return null;
    for (const spec of Will.specs(w, W, L)) {
      const s = { ...spec, allies: true, table: 1, split: 'fair' }, d = Peace.build(x, L, s), wx = findWar(x, L); if (!Will.judge(wx, L, d.land).ok || !Will.judge(w, W, d.land).ok || (x !== W && !Will.judge(wx, x, d.land).ok)) continue; return this.extras(x, L, s);
    }
    return null;
  },
  // a computer country x dictates to y, which has given up
  dictate(x, y, no) { const W = Pol.kinRegions(x, y).some(r => r.share >= 20) || Ambition.targets(x).includes(y) || G.dip.claims.some(c => c.c === x && c.t === y); return this.extras(x, y, { preset: W ? 'districts' : 'keep', allies: true, table: 1, split: 'fair', cap: true, no }); },

  /* -------- computer countries sit down */
  // the war w between two countries that speak for themselves: a peace if both want one, or else a ceasefire
  meet(w) {
    const P = G.player, W = w.ws >= 0 ? w.a : w.b, L = Will.foe(w, W), S = this.side(W, L), us = S.includes(P); let d = this.find(w, W, L); if (us && this.leader(L, S) === P) { this.lead(w, W, L); d = null; }
    if (d) { if (us) this.card(d); else Peace.apply(d); return true; } return false;
  },
  // we did the most, and W wants to end the war
  lead(w, W, L) {
    if (Will.inWar(w, W) > Will.worn(w, W) && !Will.aimHeld(w, W)) return; const key = 'lead:' + W + ':' + L; if (Ops.cool(key)) return; Ops.setCool(key, 90);
    UI.eventCard({ kind: 'war', title: `${cname(W)} wants to end the war`, hex: homeCap(W), text: `${cname(W)} is tired of the war with ${cname(L)}. We did the most in it, so we lead the talks.`, options: [{ label: 'Open the peace conference', effect: 'We propose the terms for all of us.', fn: deed('terms', L) }, { label: `Let ${cname(W)} lead`, effect: 'They look for terms, and ask us before they sign.', fn: deed('yieldLead', L) }, { label: 'Not yet', effect: `Relations with ${cname(W)} −5. We are asked again in three months.`, fn: deed('rel', W, -5) }] });
  },
  // the leader shows us its deal. We can sign, ask for more with what we did in the war, or fight on alone
  card(d) {
    const { x, y } = d, spec = d.spec; if (typeof TableUI !== 'undefined') return TableUI.card(x, y, spec); const m = this.more(d); UI.eventCard({ kind: 'war', title: `Peace conference: ${cname(y)}`, hex: homeCap(y), text: `${cname(x)} leads the talks. ${Peace.terms(d).join('. ')}.`, options: this.options(d, m) });
  },
  options(d, m = this.more(d)) {
    const { x, y, spec } = d, X = cname(x); return [{ label: 'Sign', effect: `Our war with ${cname(y)} ends on these terms.`, fn: deed('tableYes', x, y, spec) },
      ...(m && !(spec.asked) ? [{ label: `Ask for ${(M.districts[m.d] || { n: 'more land' }).n}`, effect: m.s > 0 ? `${X} would agree: ${lowFirst(best1(m.L))}.` : `${X} would refuse: ${lowFirst(worst(m.L))}.`, fn: deed('tableAsk', x, y, spec, m.d) }] : []), { label: 'Fight on alone', effect: `The others go home. Relations with ${X} −10.`, fn: deed('tableNo', x, y, spec) }];
  },
  // the district that we could ask for, and what the leader says to it
  more(d, k = G.player) {
    const { x, y, land } = d, S = [x, ...d.allies], R = this.shares(y, S), me = R.find(r => r.k === k); if (!me || this.kind(k, y) === 'support') return null; const D = new Map(); let all = 0, got = 0; for (const [h, o] of land) if (G.owner[h] === y && S.includes(o)) { const v = M.value[h]; all += v; if (o === k) got += v; else { const q = M.district[h]; let r = D.get(q); if (!r) D.set(q, r = { d: q, v: 0, h: [], to: o }); r.v += v; r.h.push(h); } }
    let b = null; for (const r of D.values()) { if (r.h.includes(homeCap(y))) continue; const n = r.h.length, held = r.h.filter(h => G.ctrl[h] === k).length / n, near = r.h.some(h => { for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && (G.owner[j] === k || land.get(j) === k)) return true; } return false; }), s = held * 40 + r.h.reduce((a, h) => a + kinShare(k, h), 0) / n * 0.5 + (near ? 20 : -60) + r.v; if (!b || s > b.w) b = { ...r, w: s, held }; } if (!b || b.w < 0) return null;
    const [L, add] = reasons(), K = k === G.player ? 'We' : cname(k); add(`${K} did ${perc(me.s)} of the fighting and get ${perc(got / all)} of the land`, (me.s - got / all) * 80); add(`${K} hold${k === G.player ? '' : 's'} it`, b.held * 20); add('Its people are there', -b.h.reduce((a, h) => a + kinShare(b.to, h), 0) / b.h.length * 0.3); add(`It likes ${k === G.player ? 'us' : K}`, Pol.rel(x, k) * 0.15); add('Nobody gives land away gladly', -10); return { d: b.d, L, s: Causes.sum(L) };
  },
};

/* ---------------------------------------------------------------- terms that bind a beaten country for years */
// G.dip.bind: [{ k: 'arm' | 'out', c: who is bound, by, n: brigades, until }]. G.dip.votes: [{ d: district, f: whose, t: who could get it, by, on: day }]
const Bind = {
  list() { return G.dip.bind || (G.dip.bind = []); },
  of(c, k) { return (G.dip.bind || []).filter(x => x.c === c && x.k === k && x.until > G.day); },
  // how many more brigades c may have, or null when nothing binds it
  room(c) { const l = this.of(c, 'arm'); if (!l.length) return null; let n = G.cs[c].queue.length; for (const u of G.units) if (u.c === c) n++; return Math.min(...l.map(x => x.n)) - n; },
  why(c) { const r = this.room(c); if (r == null || r > 0) return ''; const x = this.of(c, 'arm').sort((a, b) => a.n - b.n)[0]; return `The peace with ${cname(x.by)} allows ${c === G.player ? 'us' : 'them'} ${x.n} brigades until ${dateStr(x.until)}`; },
  outWhy(c) { const x = this.of(c, 'out')[0]; return x ? `The peace with ${cname(x.by)} forbids ${c === G.player ? 'us' : cname(c)} alliances until ${dateStr(x.until)}` : ''; },
  friends(y) { const s = new Set(); for (const [a, b] of G.dip.allies) if (a === y) s.add(b); else if (b === y) s.add(a); for (const B of G.dip.blocs) if (B.kind === 'defence' && B.members.includes(y)) for (const m of B.members) if (m !== y) s.add(m); return [...s].filter(isState); },
  limit: y => Math.max(2, Math.ceil(Causes.brigades(y) * TERMV.army)),
  // energy that y could give a year
  gas(x, y) { const m = Econ.made(y).energy + Econ.energyOwn(y); return Math.round(Math.max(Deal.spare(y) * 0.6, m * TERMV.gas * 0.4)); },
  // districts of y where the people of x live, that the deal leaves with y
  kinDistricts(x, y, land) { const D = new Map(); for (const h of landLists('owner').l[y] || []) { const d = M.district[h]; let r = D.get(d); if (!r) D.set(d, r = { d, p: 0, k: 0, off: 0 }); const p = Math.max(1, G.pop[h] || 1); r.p += p; r.k += p * kinShare(x, h) / 100; if (h === homeCap(y) || (land && land.has(h) && land.get(h) !== y)) r.off = 1; } return [...D.values()].filter(r => !r.off && r.k / r.p >= 0.4).sort((a, b) => b.k / b.p - a.k / a.p).slice(0, 4).map(r => r.d); },
  // how a district of f would vote on joining t, 0 to 1, with its reasons
  poll(d, f, t) {
    const V = VOTEV, hs = Peace.distHexes(d).filter(h => G.owner[h] === f); if (!hs.length) return { v: 0, L: [] }; let p = 0, k = 0, u = 0; for (const h of hs) { const q = Math.max(1, G.pop[h] || 1); p += q; k += q * kinShare(t, h) / 100; u += G.unrest[h]; } k /= p; u /= hs.length;
    const base = k * V.kin + (1 - k) * V.others, L = [[`${perc(k)} of the people belong to ${t === G.player ? 'us' : cname(t)}`, base], ['Trouble there now', (u - 30) / 100 * V.unrest * 1], ['How the people see the two countries', (G.pol[t].legit - G.pol[f].legit) / 100 * V.liked]]; return { v: within(L.reduce((s, x) => s + x[1], 0), 0.02, 0.98), L };
  },
  /* the peace is signed */
  settle(deal) {
    const { x, y } = deal, until = G.day + Math.round(365.25 * TERMV.years), P = G.player, us = x === P || y === P, say = (t, h) => logMsg(t, y === P ? 'bad' : us ? 'good' : 'info', h); if (!G.ec[y]) return;
    if (deal.arm) {
      const n = deal.arm; this.list().push({ k: 'arm', c: y, by: x, n, until }); const l = G.units.filter(u => u.c === y).sort((a, b) => unitPower(a) - unitPower(b)), off = l.slice(0, Math.max(0, l.length - n)), out = new Set(off); let men = 0; for (const u of off) men += u.men; G.cs[y].queue = G.cs[y].queue.slice(0, Math.max(0, n - l.length)); G.cs[y].mp += men * 0.8;
      if (out.size) { G.units = G.units.filter(u => !out.has(u)); rebuildIndex(); Causes._a = null; } say(`${cname(y)} may keep ${n} brigades until ${dateStr(until)}. It sends ${out.size} home`);
    }
    if (deal.out) { const l = this.friends(y); this.list().push({ k: 'out', c: y, by: x, until }); G.dip.allies = G.dip.allies.filter(a => !a.includes(y)); for (const B of G.dip.blocs) if (B.kind === 'defence') B.members = B.members.filter(m => m !== y); G.dip.blocs = G.dip.blocs.filter(B => B.members.length); Pol.recompute(); Pass.dirty(); if (l.length) say(`${cname(y)} leaves its alliances with ${others(l)}. No new ones until ${dateStr(until)}`); }
    if (deal.gas) { const id = Deal.list().reduce((m, q) => Math.max(m, q.id), 0) + 1; Deal.list().push({ id, a: y, b: x, l: [{ k: 'gas', v: deal.gas, y: TERMV.years, f: y, t: x, until }], s: G.day, until, paid: {}, forced: 1 }); }
    if (deal.votes.length) { const l = G.dip.votes || (G.dip.votes = []); for (const d of deal.votes) l.push({ d, f: y, t: x, by: x, on: G.day + TERMV.voteDays }); say(`Referendums in ${listTxt(deal.votes.map(d => M.districts[d].n), 3)} on ${dateStr(G.day + TERMV.voteDays)}: ${cname(y)} or ${cname(x)}`); }
  },
  // the day of the vote. A new war between the two ends it
  daily() {
    const l = G.dip.votes; if (!l || !l.length) return; const now = l.filter(v => v.on <= G.day); if (!now.length) return; G.dip.votes = l.filter(v => v.on > G.day); const P = G.player;
    for (const v of now) {
      if (!G.ec[v.f] || !G.ec[v.t] || atWar(v.f, v.t)) continue; const hs = Peace.distHexes(v.d).filter(h => G.owner[h] === v.f && G.ctrl[h] === v.f && h !== homeCap(v.f)); if (!hs.length) continue; const s = within(this.poll(v.d, v.f, v.t).v + (rnd() - 0.5) * VOTEV.ruled / 50, 0.01, 0.99), yes = s > 0.5, n = M.districts[v.d].n; if (yes) Deal.move(v.f, v.t, hs);
      const t = `${n} votes: ${Math.round(s * 100)}% for ${v.t === P ? 'us' : cname(v.t)}. It ${yes ? 'joins' : 'stays with'} ${(yes ? v.t : v.f) === P ? 'us' : cname(yes ? v.t : v.f)}`; News.tell('vote', [v.f, v.t], t, hs[0], { k: v.t === P ? (yes ? 'good' : 'bad') : v.f === P ? (yes ? 'bad' : 'good') : 'info' });
    }
  },
  // what keeps c to the terms
  keepWhy(x) {
    const { c, by } = x, [L, add] = reasons(), B = cname(by), r = Causes.seen(c, by) * (1 - Causes.tied(by)) / Math.max(1, Causes.power(c)), f = Causes.fear(c); add('It signed the peace', TERMV.keep); add(r > 1 ? `${B} is stronger` : `${B} is weak now`, within((r - 1) * 14, -18, 30)); add('Revenge', -Revenge.of(c, by) * 0.3); add('An old grudge', -World2.grudge(c, by) * 0.15);
    if (f && x.k === 'arm') add(`It fears ${cname(f.k)}`, -f.v * 10); add(`Its ${FAM[Pol.fam(c)] || ''} government`, -(IDEO[Pol.fam(c)] || IDEO.cr).aggr * 0.5); return L;
  },
  break(x) {
    const { c, by } = x, P = G.player; G.dip.bind = this.list().filter(y => y !== x); Trust.broke(c, 'terms', by); Pol.addRel(c, by, -25, -5, 'Broken peace terms'); const L = Incident.list(); L.push({ id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a: c, v: by, k: 'terms', s: INCK.terms.size, d: G.day, w: 'its own army', t: INCK.terms.t.replace('{a}', cname(c)).replace('{b}', cname(by)) }); Dispute.stir(c, by, 12);
    News.tell('treaty', [c, by], `${c === P ? 'We break' : cname(c) + ' breaks'} the peace terms: ${x.k === 'arm' ? `more than ${x.n} brigades` : 'new alliances'}. ${by === P ? 'We have' : cname(by) + ' has'} a reason for war now`, homeCap(c), { k: by === P || c === P ? 'bad' : 'info', to: 'msg' });
  },
  monthly() { if (!G.dip.bind) return; G.dip.bind = G.dip.bind.filter(x => x.until > G.day && G.ec[x.c] && G.ec[x.by]); for (const x of [...G.dip.bind]) { if (atWar(x.c, x.by)) { G.dip.bind = G.dip.bind.filter(y => y !== x); continue; } if (x.c !== G.player && Causes.sum(this.keepWhy(x)) < 0 && rnd() < 0.3) this.break(x); } },
};

/* ---------------------------------------------------------------- a third country brings two enemies together */
const Broker = {
  // why c listens to m
  asks(add, c, m) { const V = BROKV, K = m === G.player && c !== m ? 'us' : cname(m), r = Pol.rel(c, m); add(r < 0 ? `It dislikes ${K}` : `It likes ${K}`, r * V.likes); if (G.rank && G.rank[m] <= 4) add(`${m === G.player ? 'We are' : K + ' is'} a great power`, V.rank); add(`${m === G.player ? 'We' : K} broke ${m === G.player ? 'our' : 'its'} word before`, -Trust.less(m) * V.trust); add('Somebody brings them to the table', V.bonus); add('Talks failed before', -(((G.dip.failed || {})[m]) || 0) * V.again); },
  no(m, a, b) { return m === a || m === b || !isState(a) || !isState(b) ? 'Not possible' : !findWar(a, b) ? 'They are at peace' : atWar(m, a) || atWar(m, b) ? 'We are a side in this war' : Ops.find(o => o.k === 'broker' && o.c === m) ? 'Our envoys are at work already' : ''; },
  // both answers, for a ceasefire or for a peace: { ok, what, deal, L: { country: list } }
  look(m, a, b) {
    const w = findWar(a, b), L = { [a]: Cease.why(a, b, m), [b]: Cease.why(b, a, m) }, on = Cease.on(a, b); let d = null;
    if (Will.leader(a, b) === a && Will.leader(b, a) === b) { w.bonus = BROKV.bonus + 6; try { d = Table.find(w, w.ws >= 0 ? a : b, w.ws >= 0 ? b : a); } finally { delete w.bonus; } } if (d) return { ok: true, what: 'peace', deal: d, L }; return { ok: !on && Causes.sum(L[a]) > 0 && Causes.sum(L[b]) > 0, what: 'cease', L };
  },
  run(m, a, b) {
    if (!findWar(a, b) || !G.ec[m]) return; const V = BROKV, us = m === G.player, r = this.look(m, a, b), P = G.player, N = `${cname(a)} and ${cname(b)}`;
    if (r.ok) {
      const inIt = r.deal && [r.deal.x, r.deal.y, ...r.deal.allies].includes(P); if (r.what === 'peace') { News.tell('treaty', [m, a, b], `${us ? 'We bring' : cname(m) + ' brings'} ${N} to the peace table`, homeCap(m), { quiet: us }); if (inIt) Table.card(r.deal); else Peace.apply(r.deal); } else Cease.start(a, b, m);
      for (const c of [a, b]) { Pol.addRel(c, m, V.friend, 3, 'Made peace between us'); Fav.add(m, c, V.favour); } G.pol[m].legit = Math.min(100, G.pol[m].legit + V.legit); tense(V.tension); Trust.lose(m, -3); if (us) Res.done(r.what === 'peace' ? `Peace between ${N}` : `Ceasefire between ${N}`, null, null, 't', { h: homeCap(a), l: [{ k: 't', n: 'Relations with both', from: '', to: '+' + V.friend, g: 1 }, { k: 't', n: 'Favours they owe us', from: '', to: '+' + V.favour, g: 1 }, { k: 't', n: 'Legitimacy', from: '', to: '+' + V.legit, g: 1 }] }); return;
    }
    const F = G.dip.failed || (G.dip.failed = {}); F[m] = (F[m] || 0) + 1; G.pol[m].legit = Math.max(0, G.pol[m].legit - V.legit); for (const c of [a, b]) Pol.addRel(c, m, -3, 0, 'Talks that failed'); const c = Causes.sum(r.L[a]) < Causes.sum(r.L[b]) ? a : b;
    if (us) Res.done(`No peace between ${N}`, null, null, 't', { h: homeCap(c), c, bad: true, l: [{ k: 't', n: 'Legitimacy', from: '', to: '−' + V.legit, g: -1 }], note: `${cname(c)} refused: ${lowFirst(worst(r.L[c]))}. Our next talks are taken less seriously for a while.` }); else logMsg(`The talks that ${cname(m)} held between ${N} fail`, 'info', homeCap(m));
  },
  // why a computer country would try it
  why(m, a, b) { const [L, add] = reasons(), ra = Pol.rel(m, a), rb = Pol.rel(m, b), nb = Pol.neighbours(m); add('It takes work, and can fail', -BROKV.start); add('It is a friend of both', Math.min(ra, rb) > 0 ? 8 + Math.min(ra, rb) * 0.4 : Math.min(ra, rb) * 0.5); if (nb.includes(a) || nb.includes(b)) add('The war is next door', 10); if (G.rank[m] <= 4) add('Great powers are expected to', 8); if (G.pol[m].gov === 'dem') add('Its voters want peace', 4); add('Trade suffers', Pol.hasTrade(m, a) || Pol.hasTrade(m, b) ? 5 : 0); add('It failed before', -((G.dip.failed || {})[m] || 0) * 15); if (Pol.allied(m, a) || Pol.allied(m, b)) add('It is an ally of one side', -20); return L; },
  monthly() {
    const F = G.dip.failed; if (F) for (const k in F) { F[k] *= BROKV.fade; if (F[k] < 0.1) delete F[k]; } const P = G.player;
    for (const w of [...G.wars]) {
      const { a, b } = w; if (!Will.counts(w) || w.help != null || G.day - w.start < 60 || Will.leader(a, b) !== a || Will.leader(b, a) !== b || Ops.find(o => o.k === 'broker' && o.t === a && o.foe === b)) continue; let best = null;
      for (let m = 0; m < NC(); m++) { if (m === P || !isState(m) || enemiesOf(m).length || this.no(m, a, b)) continue; const s = Causes.sum(this.why(m, a, b)) + rnd() * 10; if (s > 0 && (!best || s > best.s)) best = { m, s }; } if (!best || rnd() > Math.min(0.5, best.s / 60)) continue; const m = best.m;
      if (a === P || b === P) { const o = a === P ? b : a; if (Ops.cool('brokerus:' + o)) continue; Ops.setCool('brokerus:' + o, 150); if (Cease.on(a, b) || Causes.sum(Cease.why(o, P, m)) <= 0) continue; UI.eventCard({ kind: 'diplomacy', title: `${cname(m)} offers to make peace`, hex: homeCap(m), text: `${cname(m)} talked to ${cname(o)}. They would agree to a ceasefire: the front freezes and talks begin.`, options: [{ label: 'Agree', effect: `The guns fall silent. Relations with ${cname(m)} +5.`, fn: deed('brokerYes', m, o) }, { label: 'Refuse', effect: `Relations with ${cname(m)} −4.`, fn: deed('rel', m, -4) }] }); continue; }
      Ops.start({ k: 'broker', c: m, t: a, foe: b, days: BROKV.days });
    }
  },
};
OPX.broker = { label: o => `Talks between ${cname(o.t)} and ${cname(o.foe)}`, run(o) { Broker.run(o.c, o.t, o.foe); } };

/* ---------------------------------------------------------------- hooks */
(function () {
  const mp = makePeace; makePeace = function (a, b, kind) { mp(a, b, kind); if (G.dip && !findWar(a, b)) Cease.end(a, b); };
  const rc = AI.recruit; AI.recruit = function (c, why) { const r = G.dip && G.dip.bind ? Bind.room(c) : null; if (r != null && r <= 0) return; return rc.call(this, c, why); };
  const mo = Soc.mobilise; Soc.mobilise = function (c) { const t = Bind.why(c); return t ? t : mo.call(this, c); };
  const wa = Pol.wouldAccept; Pol.wouldAccept = function (f, t, kind) { if (kind === 'alliance' || kind === 'join') { const w = Bind.outWhy(t) || Bind.outWhy(f); if (w) return { ok: false, why: w }; } return wa.call(this, f, t, kind); };
  const ba = Pol.blocAnswer; Pol.blocAnswer = function (c, B) { const w = B.kind === 'defence' && Bind.outWhy(c); return w ? { ok: false, why: w } : ba.call(this, c, B); };
  const fr = Seek.friend; Seek.friend = function (c, foe) { return Bind.outWhy(c) ? null : fr.call(this, c, foe); };
  const gone = Nation.clear; Nation.clear = function (c) { gone.call(this, c); const d = G.dip, no = (...k) => x => !k.some(f => x[f] === c); if (d.cease) d.cease = d.cease.filter(no('a', 'b')); if (d.bind) d.bind = d.bind.filter(no('c', 'by')); if (d.votes) d.votes = d.votes.filter(no('f', 't')); for (const q in d.pow || {}) if (q >> 8 === c || (q & 255) === c) delete d.pow[q]; };
  onDay(9, () => { if (G.dip) { Bind.monthly(); Pow.monthly(); Broker.monthly(); } });
})();
