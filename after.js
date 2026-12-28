/* Europe 2026: what a war leaves behind (version 3.2).
   Resist: people under occupation. Flight: people who leave, and come home. Rebuild: money against the damage. Revenge: what a beaten people does not forget.
   Voters: gains against losses. Judges: neighbours look at a victory and each decides for itself.
   Every answer is a list [[text, points]]. Values: data/rules.json, "after". Targets: design/values.md */
'use strict';

let REVV, REBV, FLYV, OCCV, NEARV, VOTV;
fromData(({ rules: { after: A } }) => { ({ revenge: REVV, rebuild: REBV, flight: FLYV, occupation: OCCV, neighbours: NEARV, voters: VOTV } = A); });

/* ---------------------------------------------------------------- occupied people */
// G.dip.hold: { c * 256 + o: { m: 'normal' | 'mild' | 'harsh', s: strength of the resistance 0 to 100, men, n: hexes } }: land of o under c in their war
const Resist = {
  WAY: { mild: 'Mild', normal: 'Normal', harsh: 'Harsh' },
  // how much the people of a hex dislike c, 0 to 1: none when they are its own people
  dislike(h, c) { return (1 - kinShare(c, h) / 100) * (1 - closeness(M.cul1[h], natCul(c))); },
  // to take this hex takes so much longer (1: as always). The will of their own country counts too
  slower(h, c) { const o = G.owner[h]; return o === c || !isState(o) || !isState(c) ? 1 : 1 + OCCV.slower * this.dislike(h, c) * within(Will.of(o) / 60, 0.4, 1.2); },
  land(c, o) { return (landLists('ctrl').l[c] || []).filter(h => G.owner[h] === o); },
  of(c, o) { const D = G.dip.hold || (G.dip.hold = {}), k = c * 256 + o; return D[k] || (D[k] = { m: 'normal', s: 0, men: 0, n: 0 }); },
  // what makes the resistance in the land of o strong, for the occupier c
  why(c, o, m = this.of(c, o).m, hs = this.land(c, o)) {
    const V = OCCV, [L, add] = reasons(), us = c === G.player; if (!hs.length) return L; let d = 0; for (const h of hs) d += this.dislike(h, c); d /= hs.length; let n = 0; for (const h of hs) for (const u of uAt(h)) if (u.c === c) n++;
    add('The people do not want us there'.replace('us', us ? 'us' : cname(c)), d * V.people); add(`The will of ${cname(o)} to fight`, (Will.of(o) - 50) * V.will); add(`${us ? 'Our' : 'Its'} brigades keep order`, -V.garrison * Math.min(1, n * hexesOf(V.need) / hs.length)); if (m === 'mild') add('Mild rule', V.mild); if (m === 'harsh') add('Harsh rule', V.harsh); return L;
  },
  // what mild rule costs a year: so much of our output for each person there
  cost: (c, hs) => G.ec[c].gdp * Math.min(0.01, OCCV.pay * hs.reduce((s, h) => s + (G.pop[h] || 0), 0) / M.countries[c].pop),
  // how a computer country rules: from its government and its purse
  way(c, o) { const p = G.pol[c]; return p.gov === 'dem' ? (AI.years(c) > 3 ? 'mild' : 'normal') : p.gov === 'aut' && ((IDEO[Pol.fam(c)] || IDEO.cr).aggr > 6 || this.of(c, o).s > 45) ? 'harsh' : 'normal'; },
  set(c, o, m) { this.of(c, o).m = m; },
  monthly() {
    const D = G.dip.hold || (G.dip.hold = {}), pairs = new Set(), P = G.player; for (const w of Will.warsAll()) { pairs.add(w.a * 256 + w.b); pairs.add(w.b * 256 + w.a); } for (const k in D) if (!pairs.has(+k)) delete D[k];
    for (const k of pairs) {
      const c = k >> 8, o = k & 255, hs = this.land(c, o); if (!hs.length) { delete D[k]; continue; } const x = this.of(c, o); if (c !== P) x.m = this.way(c, o); const to = within(Causes.sum(this.why(c, o, x.m, hs)), 0, 100), was = x.s; x.s = Math.round((x.s + (to - x.s) * 0.35) * 10) / 10; x.n = hs.length;
      if (x.m === 'mild') G.ec[c].debt += this.cost(c, hs) / 12; else if (x.m === 'harsh') { World2.addGrudge(o, c, 1.5); if (Pol.rel(c, o) > -100) Revenge.add(o, c, OCCV.anger); for (let q = 0; q < NC(); q++) if (q !== c && isState(q) && G.pol[q].gov === 'dem' && !Pol.allied(q, c)) Pol.addRel(q, c, -OCCV.anger, 0, 'Harsh rule over occupied people'); }
      if (x.s < 10) continue; let men = 0, back = null; for (const h of hs) {
        const s = x.s / 100 * this.dislike(h, c); if (rnd() < s * 0.5) Dmg.add(h, OCCV.damage * s, 30); const us = uAt(h).filter(u => u.c === c); for (const u of us) { const m = u.men * OCCV.men * s; u.men -= m; men += m; }
        if (!back && x.s >= OCCV.rising && !us.length && !Cease.on(c, o) && rnd() < 0.04 * s && !battles.has(h) && h !== homeCap(o) && G.ctrl[h] === c) back = h;
      }
      men = Math.round(men); x.men += men; G.cs[c].cas += men; warLoss(c, o, men); if (back != null) { flipHex(back, o); const t = `The people of ${hexName(back)} rise against ${c === P ? 'us' : cname(c)}, and ${o === P ? 'we hold' : cname(o) + ' holds'} it again`; News.tell('uprising', [c, o], t, back, { k: c === P ? 'bad' : o === P ? 'good' : 'info' }); }
      if (c === P && was < 40 && x.s >= 40) UI.notify(`The people of occupied ${cname(o)} resist: we lose men and its towns are damaged`, 'bad', hs[0]);
    }
  },
};
Will.warsAll = () => G.wars.filter(w => Will.counts(w) && G.ec[w.a] && G.ec[w.b]);

/* ---------------------------------------------------------------- people who leave */
// G.dip.flee: { from * 256 + host: people }
const Flight = {
  all() { return G.dip.flee || (G.dip.flee = {}); },
  // the land h of o fell to c: some of the people go to the rest of their country, some abroad
  taken(h, o, c) {
    if (!isState(o) || !isState(c) || !atWar(o, c)) return; const n = (G.pop[h] || 0) * FLYV.taken * Resist.dislike(h, c); if (n < 1) return; G.pop[h] -= n; const nb = Pol.neighbours(o).filter(k => isState(k) && !atWar(k, o) && !atWar(k, c) && Pol.rel(k, o) > -40), cap = homeCap(o), out = nb.length ? n * FLYV.abroad : 0;
    if (G.ctrl[cap] === o) G.pop[cap] += n - out; if (!out) return; let best = nb[0], bs = -1e9; for (const k of nb) { const s = Pol.rel(k, o) + kinShare(k, h) * 0.5 - hexDist(h, homeCap(k)) * STEP * 0.4 + rnd() * 40; if (s > bs) { bs = s; best = k; } } const D = this.all(), q = o * 256 + best; D[q] = (D[q] || 0) + out;
  },
  from(o) { let n = 0; for (const k in G.dip.flee || {}) if (k >> 8 === o) n += G.dip.flee[k]; return n; },
  at(c) { const l = []; for (const k in G.dip.flee || {}) if ((k & 255) === c && G.dip.flee[k] >= 500) l.push([k >> 8, G.dip.flee[k]]); return l.sort((a, b) => b[1] - a[1]); },
  // what the refugees in c cost a year
  cost(c) { let n = 0; for (const [, v] of this.at(c)) n += v; return n / M.countries[c].pop * G.ec[c].gdp * 0.5; },
  monthly() {
    const D = this.all(), P = G.player; for (const k in D) {
      const o = k >> 8, c = k & 255; if (!G.ec[o] || !G.ec[c]) { delete D[k]; continue; } const n = D[k], cap = homeCap(c); G.ec[c].debt += n / M.countries[c].pop * G.ec[c].gdp * 0.5 / 12; if (n > M.countries[c].pop * 0.005) { grp(c, 5, -1); if (G.so[c]) G.so[c].refugees = G.day + 60; }
      const stay = n * FLYV.stay; G.pop[cap] += stay; let left = n - stay; if (!Will.atWar(o)) { const back = left * FLYV.home, hs = ctrlHexes(o).filter(h => G.owner[h] === o); if (hs.length) { let s = 0; for (const h of hs) s += G.pop[h]; for (const h of hs) G.pop[h] += back * G.pop[h] / Math.max(1, s); left -= back; } } if (left < 200) { G.pop[cap] += left; delete D[k]; } else D[k] = left;
      if (c === P && n >= 5000 && !Ops.cool('flee:' + o)) { Ops.setCool('flee:' + o, 365); logMsg(`${menTxt(n)} refugees from ${cname(o)} live with us. They cost ${money(this.cost(P))} a year${Will.atWar(o) ? '' : ' and go home bit by bit'}`, 'info', homeCap(o)); }
    }
  },
};

/* ---------------------------------------------------------------- rebuilding: money makes war damage heal faster */
const Rebuild = {
  on: c => !!(G.dip.rebuild || {})[c], set(c, v) { const D = G.dip.rebuild || (G.dip.rebuild = {}); if (v) D[c] = G.day; else delete D[c]; },
  // { n: hexes with damage, share: part of our output that is missing, cost: money in the next month, gain: output a year that comes back in it, months }
  look(c) {
    let n = 0, all = 0, miss = 0, now = 0, worst = 0; for (const h of landLists('owner').l[c] || []) { if (G.ctrl[h] !== c) continue; const v = M.out[h] || 0; all += v; const d = G.dmg[h]; if (!d || battles.has(h)) continue; n++; miss += v * d[0] / 100; now += v * Math.min(d[0], REBV.points) / 100; worst = Math.max(worst, d[0]); }
    const Y = G.ec[c].gdp; return { n, share: all ? miss / all : 0, gain: all ? Y * now / all : 0, cost: all ? Y * now / all * REBV.cost : 0, months: Math.ceil(worst / (REBV.points + Dmg.HEAL)) };
  },
  monthly() {
    for (let c = 0; c < NC(); c++) {
      if (!G.ec[c] || !isState(c)) continue; const on = this.on(c); if (c !== G.player) { const r = this.look(c), want = r.share >= REBV.least && AI.years(c) > (on ? 2 : 4); if (want !== on) this.set(c, want); if (!want) continue; } else if (!on) continue;
      const r = this.look(c); if (!r.n) { this.set(c, false); if (c === G.player) UI.notify('The country is rebuilt', 'good'); continue; }
      G.ec[c].debt += r.cost; for (const h of landLists('owner').l[c]) { const d = G.ctrl[h] === c && !battles.has(h) && G.dmg[h]; if (!d) continue; d[0] = Math.round((d[0] - REBV.points) * 100) / 100; if (d[0] <= 0) delete G.dmg[h]; }
    }
  },
};

/* ---------------------------------------------------------------- revenge: G.dip.rev { loser * 256 + winner: 0 to 100 } */
const Revenge = {
  of: (c, t) => (G.dip.rev || {})[c * 256 + t] || 0,
  add(c, t, v) { const D = G.dip.rev || (G.dip.rev = {}), k = c * 256 + t; D[k] = Math.round(within((D[k] || 0) + v, 0, 100) * 10) / 10; if (!D[k]) delete D[k]; },
  // what a deal does to y
  deal(d) { const { x, y } = d, V = REVV; let v = 0; if (d.gov) v += V.gov; if (d.rep) v += V.pay * d.rep / 2; if (d.arm) v += V.army; if (d.out) v += V.out; if (d.dmz) v += V.zone; if (d.gas) v += V.pay / 2; if (v) this.add(y, x, v); },
  monthly() { const D = G.dip.rev; if (D) for (const k in D) { D[k] = Math.round(D[k] * REVV.fade * 100) / 100; if (D[k] < 1 || !G.ec[k >> 8] || !G.ec[k & 255]) delete D[k]; } },
};

/* ---------------------------------------------------------------- voters: G.dip.after [{ one ended war }], looked at on the next day, when all is signed */
const Voters = {
  // the list for c over all the wars that ended for it together
  list(c, R) {
    const V = VOTV, us = c === G.player, [L, add] = reasons(); let won = 0, lost = 0, kin = 0, men = 0, pay = 0, free = 0, aim = 0, stood = 0, left = 0, cap = 0;
    for (const r of R) { const s = r.a === c ? 'a' : 'b', o = r.a === c ? r.b : r.a; won += r.got[s]; lost += r.lost[s]; kin = Math.max(kin, r.kin[s]); men += r.men[s]; free += r.free[s]; if (r.att === c) aim = Math.max(aim, r.aim[s] ? 2 : 1); else if (r.att === o) stood = 1; if (r.left[s]) left = 1; if (r.cap[s]) cap = 1; }
    for (const r of G.dip.rep || []) if (r.until > G.day + 3640) { if (r.t === c) pay++; else if (r.f === c) pay--; } const cost = R.reduce((s, r) => Math.max(s, r.cost[c] || 0), 0);
    add('Land won', Math.min(30, won * V.land)); if (won && kin > 0.3) add('Our people come home'.replace('Our', us ? 'Our' : 'Its'), kin * V.kin); add('Land lost', -Math.min(45, lost * V.lost)); if (aim) add(aim > 1 ? 'The aim of the war is reached' : 'The aim of the war is not reached', aim > 1 ? V.aim : -V.missed); if (stood && lost < 0.005) add('The country stood its ground', V.stood);
    add('Men lost', -Math.min(35, men / M.countries[c].pop * V.men)); add('What the war cost', -Math.min(20, cost * V.cost)); add(pay > 0 ? 'The others pay' : 'We pay the others'.replace('We pay', us ? 'We pay' : 'It pays'), Math.sign(pay) * V.pay); if (free >= 500) add('Prisoners come home', V.prisoners); if (cap) add('The capital was lost', -V.capital); if (left) add('Its allies fight on alone'.replace('Its', us ? 'Our' : 'Its'), -V.out); return L;
  },
  // what they do about it. Returns { L, s, party, votes, legit }
  judge(c, R) {
    const V = VOTV, L = this.list(c, R), s = within(Causes.sum(L), -V.most, V.most), p = G.pol[c], x = p && p.parties[p.lead]; if (!p || !L.length) return null; const votes = Math.round(s * V.votes * (p.gov === 'aut' ? 0.4 : 1) * 10) / 10, legit = Math.round(s * V.legit * 10) / 10;
    if (x) { x.s = Math.max(1, x.s + votes); Pol.normalise(c); } p.legit = within(p.legit + legit, 0, 100); if (s > 0) grp(c, 5, s * V.nation); else if (s < -20 && G.so[c]) stab(c, s * 0.05); return { L, s, party: x ? x.n : '', votes, legit };
  },
};

/* ---------------------------------------------------------------- neighbours judge a victory */
const Judges = {
  // what k thinks after W won against l: { fear: [list], chance: [list] }. rec: the war
  look(k, W, l, big) {
    const V = NEARV, [F, add] = reasons(), [C, get] = reasons(), N = cname(W), r = Pol.rel(k, W), near = Pol.neighbours(k).includes(W);
    add(`${N} is strong, and it won`, V.fear * within(Causes.seen(k, W) / Math.max(1, Causes.power(k)) / 2.5, 0, 1.2) * within(0.4 + big * 2, 0.4, 1)); add(`${N} is seen as an aggressor`, (G.dip.aggr[W] || 0) * V.aggressor); add(r < 0 ? `Bad relations with ${N}` : `Good relations with ${N}`, -r * 0.3); add(`An old grudge against ${N}`, World2.grudge(k, W) * V.grudge); add(`${N} wants land of ${k === G.player ? 'ours' : 'its own'}`.replace('of its own', 'that it holds'), Ambition.targets(W).includes(k) || G.dip.claims.some(x => x.c === W && x.t === k) ? 14 : 0);
    if (!near) add('It is not next door', -V.far); if (Pol.allied(k, W)) add(`${N} is its ally`, -30); const h = Pol.defenders(k).filter(x => x !== W).length; add('It has allies of its own', -Math.min(14, h * 5)); const q = Pol.rel(k, l); add(q < 0 ? `It dislikes ${cname(l)}` : `It likes ${cname(l)}`, q * V.relief);
    if (Pol.neighbours(k).includes(l)) { const want = Ambition.targets(k).includes(l) || G.dip.claims.some(x => x.c === k && x.t === l); get(`${cname(l)} is weak now`, V.chance * within(1.2 - Causes.seen(k, l) / Math.max(1, Causes.power(k)), -0.5, 1)); get('It wants land there', want ? 14 : -14); get(`Its relations with ${cname(l)}`, -q * 0.2); get(`Its ${FAM[Pol.fam(k)] || ''} government`, (IDEO[Pol.fam(k)] || IDEO.cr).aggr * 0.6); get(`${N} would mind`, -10 * within(big * 4, 0.2, 1)); if (G.pol[k].gov === 'dem') get('Its voters want peace', -8); if (Pol.allied(k, l)) get('They are allies', -40); }
    return { F, C };
  },
  // what each neighbour does. Returns lines for the news: [{ k, t, why }]
  run(W, l, big, sides) {
    const V = NEARV, out = [], P = G.player, D = G.dip.arm || (G.dip.arm = {}), A = new Set([...Pol.neighbours(W), ...Pol.neighbours(l)]); for (const k of A) {
      if (k === W || k === l || k === P || !isState(k) || sides.includes(k) || atWar(k, W)) continue; const { F, C } = this.look(k, W, l, big), f = Causes.sum(F), c = C.length ? Causes.sum(C) : -99; let t = '', L = F;
      if (f > V.act && f >= c) { const m = Seek.friend(k, W); if (m != null && m !== P && Causes.sum([['', f - V.act]]) > rnd() * 20) { Pol.addRel(k, m, 6, 2, `Worried about ${cname(W)}`); Pol.addRel(m, k, 6, 2, `Worried about ${cname(W)}`); if (Pol.wouldAccept(k, m, 'alliance').ok) { G.dip.allies.push([k, m]); News.tell('pact', [k, m], `${cname(k)} and ${cname(m)} become allies. Reason: ${cname(W)} won against ${cname(l)}`, homeCap(k)); t = `allies with ${cname(m)}`; } else t = `talks with ${cname(m)} about an alliance`; } else { D[k] = { by: W, until: G.day + V.arm }; AI.recruit(k, 'fear'); t = 'builds up its army'; } Pol.addRel(k, W, -4, 0, 'Its victory'); }
      else if (c > V.act) { Dispute.stir(k, l, 10); World2.aggrAdd(k, 1); t = `looks at the land of ${cname(l)}`; L = C; } else if (f < -V.quiet) { Pol.addRel(k, W, 4, 1, 'Its victory'); t = `congratulates ${W === P ? 'us' : cname(W)}`; L = F.map(x => [x[0], -x[1]]); } if (t) out.push({ k, t, why: best1(L) });
    }
    return out;
  },
  monthly() { const D = G.dip.arm; if (D) for (const k in D) { if (D[k].until <= G.day || !G.ec[k] || !G.ec[D[k].by]) { delete D[k]; continue; } if (rnd() < 0.5) AI.recruit(+k, 'fear'); } },
};

/* ---------------------------------------------------------------- the end of a war: written down when it is signed, judged on the next day */
const After = {
  part(c, hs) { return hs.reduce((s, h) => s + M.value[h], 0); },
  // before a peace: what each side owned and lost so far
  before(a, b, w) { const s = c => ({ own: ownHexes(c).slice(), v: Math.max(1, valueOf(c)), cost: G.cs[c].w0 ? G.cs[c].w0.cost : 0, aim: Will.aimHeld(w, c), cap: capFallen(c) }); return { w, a: s(a), b: s(b) }; },
  note(a, b, x) {
    const { w } = x, moved = (o, n) => x[o].own.filter(h => G.owner[h] === n), A = moved('b', a), B = moved('a', b), kin = (c, hs) => (hs.length ? hs.reduce((s, h) => s + kinShare(c, h), 0) / hs.length / 100 : 0), left = c => { const h = w.a === c ? w.help : undefined, o = Will.foe(w, c); return h != null && h !== c && h !== o && G.ec[h] && atWar(h, o); };
    const r = { a, b, d: G.day, start: w.start, att: w.attacker ?? -1, got: { a: this.part(a, A) / x.a.v, b: this.part(b, B) / x.b.v }, lost: { a: this.part(a, B) / x.a.v, b: this.part(b, A) / x.b.v }, kin: { a: kin(a, A), b: kin(b, B) }, men: { a: Math.max(0, w.ca || 0), b: Math.max(0, w.cb || 0) }, cost: { [a]: x.a.cost, [b]: x.b.cost }, aim: { a: x.a.aim, b: x.b.aim }, cap: { a: x.a.cap, b: x.b.cap }, free: { a: w.freeA || 0, b: w.freeB || 0 }, left: { a: left(a), b: left(b) } };
    for (const [l, o] of [['a', 'b'], ['b', 'a']]) { const hard = r.lost[l] > 0.005, v = r.lost[l] * REVV.land + (hard && r.cap[l] ? REVV.capital : 0); if (v >= 1) Revenge.add(r[l], r[o], Math.min(60, v)); else if (r.cap[l] && !hard) World2.addGrudge(r[l], r[o], REVV.mild); }   // they held its capital and gave it back
    (G.dip.after || (G.dip.after = [])).push(r);
  },
  // our voters, for the card at the end of our war. Only once for each peace
  ours() { const P = G.player, R = (G.dip.after || []).filter(r => (r.a === P || r.b === P) && !r.done); if (!R.length) return null; for (const r of R) r.done = 1; return Voters.judge(P, R); },
  daily() {
    const Q = G.dip.after; if (!Q || !Q.length) return; G.dip.after = []; const P = G.player, cs = new Set(Q.flatMap(r => [r.a, r.b])), S = [...Q];
    for (const c of cs) { if (!G.pol[c] || !isState(c)) continue; const R = Q.filter(r => (r.a === c || r.b === c) && !(c === P && r.done)); if (!R.length) continue; const v = Voters.judge(c, R); if (v && Math.abs(v.votes) >= 1) logMsg(`${c === P ? 'Our voters weigh' : `Voters in ${cname(c)} weigh`} the war: ${v.party} ${plus(v.votes)} points. ${v.s >= 0 ? best1(v.L) : worst(v.L)}`, c === P ? (v.s >= 0 ? 'good' : 'bad') : 'info', homeCap(c)); }
    // one judgement for each winner of these wars. In a coalition: over the one that got the most
    while (S.length) {
      const G0 = [S.shift()], in_ = new Set([G0[0].a, G0[0].b]); for (let i = 0; i < S.length; i++) if (in_.has(S[i].a) || in_.has(S[i].b)) { in_.add(S[i].a); in_.add(S[i].b); G0.push(S.splice(i, 1)[0]); i = -1; } let b = null; for (const r of G0) for (const [s, o] of [['a', 'b'], ['b', 'a']]) if (!b || r.lost[o] > b.big) b = { W: r[s], l: r[o], big: r.lost[o] };
      if (!b || b.big < 0.01 || !G.ec[b.W] || !G.ec[b.l]) continue; const l = Judges.run(b.W, b.l, b.big, [...in_]); if (!l.length) continue; const near = b.W === P || b.l === P || Pol.neighbours(P).includes(b.W) || Pol.neighbours(P).includes(b.l);
      logMsg(`After the victory of ${b.W === P ? 'our country' : cname(b.W)}: ${l.slice(0, 5).map(x => `${cname(x.k)} ${x.t} (${lowFirst(x.why)})`).join('; ')}`, 'info', homeCap(b.W)); if (near) for (const x of l.slice(0, 2)) if (!/congrat/.test(x.t)) UI.notify(`${cname(x.k)} ${x.t}: ${lowFirst(x.why)}`, 'info', homeCap(x.k));
    }
  },
};

/* ---------------------------------------------------------------- hooks */
(function () {
  const so = startOcc; startOcc = function (h, c) { const was = G.occ[h]; so(h, c); const o = G.occ[h]; if (!o || o === was) return; const m = Resist.slower(h, c); if (m > 1.02) { o.d = o.d0 = Math.round(o.d * m); } };
  const fh = flipHex; flipHex = function (h, c) { const was = G.ctrl[h]; fh(h, c); const n = G.ctrl[h]; if (G.dip && was !== n && G.owner[h] === was) Flight.taken(h, was, n); };
  const mp = makePeace; makePeace = function (a, b, kind) { const w = findWar(a, b), x = w && G.dip && Will.counts(w) && isState(a) && isState(b) ? After.before(a, b, w) : null; mp(a, b, kind); if (x && !findWar(a, b)) After.note(a, b, x); };
  const st = Peace.settle; Peace.settle = function (d) { const on = findWar(d.x, d.y); st.call(this, d); if (on && G.ec[d.y]) Revenge.deal(d); };
  const wi = Causes.wish; Causes.wish = function (c, t) { const L = wi.call(this, c, t), v = L && G.dip.rev ? Revenge.of(c, t) * REVV.wish : 0; if (v >= 0.5) L.push(['Revenge for the last war', v]); return L; };
  const gone = Nation.clear; Nation.clear = function (c) { gone.call(this, c); const d = G.dip; for (const D of [d.hold, d.flee, d.rev]) for (const k in D || {}) if (k >> 8 === c || (k & 255) === c) delete D[k]; for (const D of [d.arm, d.rebuild]) if (D) delete D[c]; if (d.after) d.after = d.after.filter(r => r.a !== c && r.b !== c); };
  onDay(3, () => { if (G.dip) { Resist.monthly(); Flight.monthly(); Rebuild.monthly(); Revenge.monthly(); Judges.monthly(); } });
  const day = Nation.daily; Nation.daily = function () { const r = day.apply(this, arguments); if (G.dip) { After.daily(); Bind.daily(); } return r; };
})();
