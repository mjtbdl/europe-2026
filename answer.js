/* Europe 2026: Europe answers (version 5.19).
   Lesson: what a government learns from a war that brought nothing, from its deals, and from what people at home think of its ambition.
   Clue: after sabotage and other secret work somebody looks for the culprit.
   Values: data/rules.json, "diplomacy.wars" and "spies". Targets: design/values.md */
'use strict';

const Lesson = {
  // G.dip.tries: wars that go on, with the land on both sides on the first day. G.dip.lesson: { a * 256 + b: [attacks that brought nothing, day of the last end] }
  began(a, b) { (G.dip.tries || (G.dip.tries = [])).push({ a, b, na: ownHexes(a).length, nb: ownHexes(b).length }); },
  monthly() {
    const d = G.dip, D = d.lesson || (d.lesson = {}), T = d.tries || []; if (T.length) d.tries = T.filter(x => {
      if (!G.ec[x.a] || !G.ec[x.b] || !isState(x.a)) return false; if (atWar(x.a, x.b)) return true; const k = x.a * 256 + x.b, won = (ownHexes(x.b).length < x.nb && ownHexes(x.a).length > x.na) || (G.client && G.client[x.b] === x.a);
      if (won) delete D[k]; else D[k] = [((D[k] || [0])[0]) + 1, G.day]; return false;
    });
    for (const k in D) if (G.day - D[k][1] > 365 * WARV.lessonYears) delete D[k];
  },
  // points against another attack of a on b. It fades over the years
  of(a, b) { const x = ((G.dip.lesson || {})[a * 256 + b]); return x ? Math.min(WARV.lessonMost, x[0] * WARV.lesson) * Math.max(0, 1 - (G.day - x[1]) / (365 * WARV.lessonYears)) : 0; },
  deals(a, b) { let n = 0; for (const D of G.dip.deals || []) if ((D.a === a && D.b === b) || (D.a === b && D.b === a)) n += D.forced ? 0 : 1; return Math.min(WARV.dealsMost, n * WARV.deal); },
  // how much the people behind the government of c share its ambition: elections, new parties and a ruler who loses respect change it
  behind(c) { const a = G.amb && G.amb[c]; if (!a || !G.pol[c]) return 1; return within(WARV.home[0] + WARV.home[1] * Backing.share(c, a), 0.4, 1.3); },
  clear(c) { const d = G.dip; if (d.tries) d.tries = d.tries.filter(x => x.a !== c && x.b !== c); for (const k in d.lesson || {}) if (k >> 8 === c || (k & 255) === c) delete d.lesson[k]; if (d.clues) d.clues = d.clues.filter(x => x.by !== c && x.t !== c); if (d.hits) delete d.hits[c]; },
};

/* Two governments sit down about a quarrel and settle it for some years. A new government of nationalists may tear the paper up.
   f.pact: { until, g: [family that governed on each side on that day] } */
const Settle = {
  why(f) {
    const L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, V = WARV.talks; for (const c of [f.a, f.b]) { const fam = Pol.fam(c), N = cname(c); add(`${N} is tired of war`, G.cs[c].exh * V.tired); if (fam === 'nat') add(`Nationalists govern ${N}`, -V.nationalists); else if (fam === 'lib' || fam === 'green' || fam === 'cl') add(`A calm government in ${N}`, V.calm); if (G.so[c].stab < 40) add(`${N} has trouble at home`, V.trouble); if (enemiesOf(c).length) add(`${N} fights a war already`, V.busy); add(`${N} has learned from its last attack`, Lesson.of(c, c === f.a ? f.b : f.a) * 0.4); }
    const m = this.friend(f); if (m >= 0) add(`${cname(m)}, a friend of both, brings them together`, V.friend); if (Pol.hasTrade(f.a, f.b)) add('Their trade', V.trade); add('Their relations', Pol.rel(f.a, f.b) * V.relations); return L;
  },
  // the strongest country that both like
  friend(f) { let b = -1, p = 0; for (let k = 0; k < NC(); k++) if (k !== f.a && k !== f.b && isState(k) && Pol.rel(k, f.a) >= 20 && Pol.rel(k, f.b) >= 20 && Causes.power(k) > p) { p = Causes.power(k); b = k; } return b; },
  on: f => !!(f && f.pact && f.pact.until > G.day),
  monthly() {
    const P = G.player; for (const f of G.dip.fp || []) {
      if (!isState(f.a) || !isState(f.b)) continue; if (f.pact) { this.keep(f); continue; } if (f.a === P || f.b === P || atWar(f.a, f.b) || f.heat < 20 || Crisis.between(f.a, f.b)) continue;
      const L = this.why(f), s = Causes.sum(L); if (rnd() > within(WARV.talks.chance * (1 + s / 25), 0.005, 0.12)) continue; const top = best1(L);
      f.pact = { until: G.day + 365 * WARV.talks.years, g: [Pol.fam(f.a), Pol.fam(f.b)] }; f.heat *= 0.5; f.base *= 0.4; Pol.addRel(f.a, f.b, 12, 4, 'They settled a quarrel');
      News.tell('pact', [f.a, f.b], `${cname(f.a)} and ${cname(f.b)} settle their quarrel over ${f.place} for ${WARV.talks.years} years.${top === 'nothing' ? '' : ` Reason: ${lowFirst(top)}`}`, M.countries[f.b].cap, { k: 'good' });
    }
  },
  keep(f) {
    if (f.pact.until <= G.day || atWar(f.a, f.b)) { delete f.pact; return; } for (const [i, c] of [f.a, f.b].entries()) if (c !== G.player && Pol.fam(c) === 'nat' && f.pact.g[i] !== 'nat' && rnd() < 0.12) {
      const o = i ? f.a : f.b; delete f.pact; Pol.addRel(c, o, -12, -3, 'A broken agreement'); Dispute.stir(c, o, 12); News.tell('troops', [c, o], `The new government of ${cname(c)} tears up the agreement with ${cname(o)} over ${f.place}`, M.countries[c].cap, { k: 'bad' }); return;
    }
  },
};

const Clue = {
  KIND: { sabotage: 'burned factories and rail yards', rebels: 'paid armed groups', opp: 'paid the opposition', vote: 'bought votes', coup: 'helped officers to plan a coup' },
  // how often t was hit in the last year: its police know the tricks by now
  hits(t) { const l = (G.dip.hits || {})[t]; return l ? l.filter(d => G.day - d < 365).length : 0; },
  hit(t) { const H = G.dip.hits || (G.dip.hits = {}); (H[t] = (H[t] || []).filter(d => G.day - d < 365)).push(G.day); },
  // the chance that t finds out in the end who it was
  chance(t) { const V = SPYV.clue; return within(V.base + (G.dip.spy[t] ? G.dip.spy[t].ci : 0.3) * V.guards + (this.hits(t) - 1) * V.again, 0, V.most); },
  look(o) { if (!this.KIND[o.a]) return; this.hit(o.t); (G.dip.clues || (G.dip.clues = [])).push({ by: o.c, t: o.t, a: o.a, d: G.day + SPYV.clue.days[0] + Math.floor(rnd() * SPYV.clue.days[1]) }); },
  daily() {
    const l = G.dip.clues; if (!l || !l.length) return; const due = l.filter(x => x.d <= G.day); if (!due.length) return; G.dip.clues = l.filter(x => x.d > G.day);
    for (const x of due) { if (!isState(x.by) || !isState(x.t) || atWar(x.by, x.t)) continue; if (rnd() < this.chance(x.t)) this.found(x); }
  },
  // the victim can prove it: an incident that it answers like any other
  found({ by, t, a }) {
    const P = G.player, did = this.KIND[a], s = SPYV.clue.size, V = cname(t), L = Incident.list(); World2.addGrudge(t, by, 4 * s); World2.addPub(t, by, -5 * s); World2.aggrAdd(by, SPYV.clue.aggressor); tense(by === P || t === P ? 2 : 0.3);
    Pol.addRel(by, t, SPYV.clue.relations, -3, 'Secret work found out'); Dispute.stir(by, t, 8, true); G.dip.spy[by].net[t] = (G.dip.spy[by].net[t] || 0) * 0.5;
    const x = { id: L.reduce((m, y) => Math.max(m, y.id), 0) + 1, a: by, v: t, k: 'clue', s, d: G.day, w: 'an old quarrel', t: `Our investigators prove it: agents of ${cname(by)} ${did}` }; L.push(x);
    if (t === P) { Incident.card(x); return; }
    News.tell('troops', [by, t], `${V} proves that ${by === P ? 'we' : cname(by)} ${did} there`, M.countries[t].cap, { k: by === P ? 'bad' : 'info', to: by === P ? undefined : 'log' }); Incident.answer(x);
  },
};

{
  const resolve = Pol.spyResolve; Pol.spyResolve = function (o, quiet) { const r = resolve.call(this, o, quiet); if (r.ok && !r.caught && !r.vain) Clue.look(o); return r; };
  const declare = Pol.declare; Pol.declare = function (a, b, ...r) { const was = atWar(a, b), x = declare.call(this, a, b, ...r); if (!was && atWar(a, b) && isState(a) && isState(b)) Lesson.began(a, b); return x; };
  const clear = Nation.clear; Nation.clear = function (c) { clear.call(this, c); if (G.dip) Lesson.clear(c); };
  const day = Nation.daily; Nation.daily = function () { const r = day.apply(this, arguments); if (G.dip) Clue.daily(); return r; };
  onDay(3, () => { if (G.dip) { Lesson.monthly(); Settle.monthly(); } });
}
