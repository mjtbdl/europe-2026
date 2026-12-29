/* Europe 2026: unions that are built step by step (version 4.0): free trade, customs union, common market, common money, common defence.
   Every step is a vote of all members, each with its own reasons [[text, points]]. The bonus for the output is in Pol.unionBonus, the numbers in data/influence.json.
   B: a bloc of the kind 'union'. lv: 1 to 5, since: the day of the last step, no: { member: the day of its last no } */
'use strict';

const Union = {
  STEPS: () => INFV.unions.steps, lv: B => B.lv || 1, name: n => INFV.unions.steps[n - 1].n, of(c) { return G.dip.blocs.find(B => B.kind === 'union' && B.members.includes(c)); }, get(id) { return G.dip.blocs.find(b => b.id === id); },
  gdp: B => B.members.reduce((s, m) => s + (G.ec[m] ? G.ec[m].gdp : 0), 0),
  // the part of its output that a member wins. g: the output of all members together
  output(B, g = this.gdp(B), n = this.lv(B)) { return INFV.unions.steps[n - 1].out + INFV.unions.size * (0.5 + 0.125 * n) * Math.min(1, g / (Pol.europeGDP || 1) * 2); },
  no(B) { const o = Ops.find(x => x.k === 'unionvote' && x.b === B.id); return this.lv(B) >= 5 ? 'It has gone all the way. Members can be asked to become one country with us' : B.members.length < 2 ? 'We are alone in it: invite others first' : o ? `The members vote on ${dateStr(o.e)}` : B.members.some((a, i) => B.members.some((b, j) => i < j && atWar(a, b))) ? 'Members are at war with each other' : ''; },
  // what speaks for the next step for member m. by: who asks for it
  why(B, m, by) {
    const V = INFV.unions.vote, n = this.lv(B) + 1, S = this.STEPS()[n - 1], L = [], add = points(L), o = B.members.filter(k => k !== m && G.ec[k]), g = this.gdp(B), big = [...B.members].sort((a, b) => G.ec[b].gdp - G.ec[a].gdp)[0], part = G.ec[big].gdp / g, f = Causes.fear(m), t = (B.no || {})[m];
    const low = o.reduce((x, k) => (Pol.rel(m, k) < Pol.rel(m, x) ? k : x), o[0]), avg = o.reduce((s, k) => s + Pol.rel(m, k) * G.ec[k].gdp, 0) / Math.max(1e-6, o.reduce((s, k) => s + G.ec[k].gdp, 0));
    add('It gives up a part of its own power', -V.start - S.price); add(avg < 0 ? 'It does not trust the others' : 'It likes the others', (avg - 20) * V.relations); if (Pol.rel(m, low) < 15) add(`Its relations with ${cname(low)}`, (Pol.rel(m, low) - 15) * 0.4); add('More output', 1000 * (this.output(B, g, n) - this.output(B, g)) * V.gain / 5);
    add('It works well so far', Math.min(V.timeMost, (G.day - (B.since ?? B.made ?? 0)) / 30.4 * V.time)); add(`Its ${FAM[Pol.fam(m)] || ''} government`, V.families[Pol.fam(m)] || 0); if (big !== m && part > 0.4) add(`${cname(big)} would decide everything`, -(part - 0.4) * V.big * (n >= 3 ? 2 : 1)); if (big === m && part > 0.5) add('It would lead it', 10);
    if (by !== m) add(`Influence of ${cname(by)} there`, Pol.influence(by, m) * V.influence); if (n === 5) { for (const k of o) if (enemiesOf(k).some(isState)) add(`${cname(k)} is at war`, -V.war); if (f && !o.includes(f.k)) add(`It fears ${cname(f.k)}`, Math.min(1.5, f.v) * V.fear); }
    if (n === 4) { const r = o.map(k => Econ.rate(k)), a = r.reduce((s, x) => s + x, 0) / r.length; add(Econ.rate(m) > a ? 'Its debts get cheaper' : 'It would pay for the debts of others', within(Econ.rate(m) - a, -2, 2) * V.gap); } if (t != null) add('It said no not long ago', -V.no * Math.max(0, 1 - (G.day - t) / 730)); return L;
  },
  look(B, by) { return B.members.filter(m => m !== by).map(m => { const L = this.why(B, m, by); return { m, L, s: Causes.sum(L) }; }).sort((a, b) => a.s - b.s); },
  propose(B, by) { return Ops.start({ k: 'unionvote', c: by, t: by, b: B.id, days: INFV.unions.days * (0.85 + rnd() * 0.3) }); },
  advance(B) {
    const n = B.lv = this.lv(B) + 1, S = this.STEPS()[n - 1], P = G.player; B.since = G.day; delete B.no; for (const m of B.members) { if (S.groups) Gift.run(m, { groups: S.groups }); if (n === 4) G.ec[m].print = false; } for (const a of B.members) for (const b of B.members) if (a < b) Pol.addRel(a, b, 4, 2, `A step of ${B.name}`); Pol.recompute(); Pass.dirty();
    News.tell('pact', B.members, `The members of ${B.name} agree on ${n === 4 ? 'common money' : `a ${S.n.toLowerCase()}`}`.replace('a common defence', 'a common defence'), M.countries[B.members[0]].cap, { quiet: B.members.includes(P), k: B.members.includes(P) ? 'good' : 'info', s: 2.5 });
  },
  // the player asks, the player is asked, or computer countries among themselves
  vote(o, yes) {
    const B = this.get(o.b), P = G.player; if (!B || !B.members.includes(o.c) || this.lv(B) >= 5) return; const l = this.look(B, o.c), mine = B.members.includes(P) && o.c !== P; if (mine && yes == null) { this.card(B, o.c); return; } const no = l.filter(x => (x.m === P ? !yes : x.s <= 0)), us = B.members.includes(P), S = this.STEPS()[this.lv(B)], b0 = us ? Pol.unionBonus(P) : 0;
    if (!no.length) this.advance(B); else for (const x of no) (B.no = B.no || {})[x.m] = G.day; if (!us) return;
    Res.done(no.length ? `${B.name}: no ${S.n.toLowerCase()} yet` : `${B.name}: ${S.n.toLowerCase()}`, null, null, 't', { bad: !!no.length, go: ['diplomacy', 'Blocs'], l: no.length ? no.slice(0, 4).map(x => Tell.row(cname(x.m), '', 'no', -1)) : [Tell.row('Bonus for our output', `${(100 * b0).toFixed(1)}%`, `${(100 * Pol.unionBonus(P)).toFixed(1)}%`, 1)], note: no.length ? no.filter(x => x.m !== P).slice(0, 2).map(x => `${cname(x.m)}: ${lowFirst(worst(x.L))}.`).join(' ') || 'We said no.' : S.d });
  },
  card(B, by) { const S = this.STEPS()[this.lv(B)], P = G.player, L = this.why(B, P, by), g = this.gdp(B); UI.eventCard({ kind: 'diplomacy', title: `${B.name}: ${S.n.toLowerCase()}?`, hex: M.countries[by].cap, text: `${cname(by)} proposes the next step for ${B.name}: ${S.n.toLowerCase()}. ${S.d} Every member must agree.`, options: [{ label: 'We are for it', effect: `Our output ${signed1(100 * (this.output(B, g, this.lv(B) + 1) - this.output(B, g)), '%')}. ${S.groups ? Gift.text({ groups: S.groups }) + '.' : ''}`, fn: deed('unionVote', B.id, by, true) }, { label: 'We are against it', effect: `It stays as it is. Relations with ${cname(by)} −4.`, fn: deed('unionVote', B.id, by, false) }] }); },
  // what leaving means: the more is shared, the more it costs
  leave(c, B) { const n = this.lv(B), V = INFV.unions.leave; B.members = B.members.filter(m => m !== c); for (const m of B.members) Pol.addRel(c, m, V.relations - 2 * (n - 1), 0, `We left ${B.name}`.replace('We', c === G.player ? 'We' : 'It')); if (n > 1) Timed.add('leave', c, V.output * (n - 1), 365); if (!B.members.length || (B.members.length === 1 && B.members[0] !== G.player)) G.dip.blocs = G.dip.blocs.filter(x => x !== B); Pol.recompute(); Pass.dirty(); },
  leaveText(B) { const n = this.lv(B), V = INFV.unions.leave; return `Relations with every member ${signed(V.relations - 2 * (n - 1))}.${n > 1 ? ` Output ${signed1(100 * V.output * (n - 1), '%')} for a year.` : ''}`; },
  // would m, who is not in it, want to join?
  joinWhy(B, m) { const V = INFV.unions.join, L = [], add = points(L), o = B.members, avg = o.reduce((s, k) => s + Pol.rel(m, k), 0) / Math.max(1, o.length); add('It gives up a part of its own power', -V.start - this.STEPS()[this.lv(B) - 1].price * 0.4); add('More output', V.gain * this.output(B) / 0.02); add('It likes the members', avg * V.relations); add(`Its ${FAM[Pol.fam(m)] || ''} government`, INFV.unions.vote.families[Pol.fam(m)] || 0); if (!o.some(k => Pol.neighbours(m).includes(k))) add('No member is its neighbour', -20); return L; },
  monthly() {
    const V = INFV.unions, P = G.player; for (const B of [...G.dip.blocs]) {
      if (B.kind !== 'union') continue; const n = this.lv(B), l = B.members.filter(m => G.ec[m]); if (n >= 3 && l.length > 1) { const a = l.reduce((s, m) => s + G.ec[m].unemp, 0) / l.length; for (const m of l) G.ec[m].unemp += (a - G.ec[m].unemp) * 0.02; } if (n >= 4 && l.length > 1) { const g = this.gdp(B), a = l.reduce((s, m) => s + G.ec[m].rate * G.ec[m].gdp, 0) / g; for (const m of l) { G.ec[m].rate += (a - G.ec[m].rate) * 0.04; G.ec[m].print = false; } }
      for (const m of l) if (m !== P && l.length > 1) { const o = l.filter(k => k !== m), avg = o.reduce((s, k) => s + Pol.rel(m, k), 0) / o.length; if (avg * 0.6 + V.stay + (V.vote.families[Pol.fam(m)] || 0) * 0.5 + 6 * n < 0 || o.some(k => atWar(m, k))) { this.leave(m, B); News.tell('pact', [m, ...o], `${cname(m)} leaves ${B.name}. Reason: ${o.some(k => atWar(m, k)) ? 'it is at war with a member' : 'it no longer trusts the others'}`, M.countries[m].cap, { k: o.includes(P) ? 'bad' : 'info' }); break; } }
      if (!G.dip.blocs.includes(B) || B.members.length < 2) continue; const lead = B.members.filter(m => m !== P).sort((a, b) => G.ec[b].gdp - G.ec[a].gdp)[0]; if (lead != null && !this.no(B) && rnd() < V.ai && this.look(B, lead).every(x => x.m === P || x.s > 0) && Causes.sum(this.why(B, lead, lead)) > 0) this.propose(B, lead);
      // neighbours who want to come in
      if (rnd() < V.join.ai * 4) { const c = pickOf([...new Set(B.members.flatMap(m => Pol.neighbours(m)))]); if (c != null && c !== P && isState(c) && !this.of(c) && !enemiesOf(c).length && Pol.blocAnswer(c, B).ok && Causes.sum(this.joinWhy(B, c)) > 0) { B.members.push(c); Pol.markPartners(); News.tell('pact', [c, ...B.members], `${cname(c)} joins ${B.name}`, M.countries[c].cap, { k: 'info' }); } }
    }
    this.found();
  },
  // computer countries that trade and like each other found a union of their own
  found() {
    const V = INFV.unions.found, P = G.player; for (let c = 0; c < NC(); c++) { if (c === P || rnd() > V.ai || !isState(c) || this.of(c) || enemiesOf(c).length || (INFV.unions.vote.families[Pol.fam(c)] || 0) < 0) continue; const l = Pol.neighbours(c).filter(k => k !== P && isState(k) && !this.of(k) && Pol.rel(c, k) >= V.relations && !enemiesOf(k).length && G.pol[k].gov === G.pol[c].gov).slice(0, 4), m = [c]; for (const k of l) if (m.every(x => x === c || Pol.rel(x, k) >= 30)) m.push(k); if (m.length < 2) continue; this.make(m); }
  },
  make(m) { const c = m[0], id = G.dip.blocs.reduce((x, b) => Math.max(x, b.id), 0) + 1, B = { id, name: `${hexName(M.countries[c].cap)} Economic Union`, kind: 'union', members: [...m], made: G.day, lv: 1 }; G.dip.blocs.push(B); Pol.markPartners(); News.tell('pact', m, `${listTxt(m.map(cname), 4)} found an economic union with free trade`, M.countries[c].cap); return B; },
};
OPX.unionvote = { label: o => { const B = Union.get(o.b); return B ? `${B.name} votes: ${Union.STEPS()[Math.min(4, Union.lv(B))].n.toLowerCase()}` : 'A vote of a union'; }, run: o => Union.vote(o) };
LOSSEND.leave = () => 'A year after we left the union, trade has found new ways';
{
  onDay(15, () => { if (G.dip && G.ec && G.pol) Union.monthly(); });
  // members of a customs union follow each other's sanctions more easily
  const jw = Joint.why; Joint.why = function (k, a, t) { const L = jw.call(this, k, a, t), B = G.dip.blocs.find(b => b.kind === 'union' && (b.lv || 1) >= 2 && b.members.includes(k) && b.members.includes(a)); if (B) L.push([`Both are in ${B.name}`, 8 + 3 * B.lv]); return L; };
}
