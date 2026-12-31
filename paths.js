/* Europe 2026: what a country wants in the long run (version 3.4). The national ambition as a path of steps, a bigger one after it, what the parties
   think of it, goals of our own on any land, countries that unite and found a bigger one, and others who help or block an ambition.
   Every decision is a list [[text, points]], as in causes.js: above 0 means yes. The numbers are in data/goals.json, the reasons for them in design/values.md. */
'use strict';

let GOALV; fromData(({ goals }) => { GOALV = goals; });
const GRPKEY = ['army', 'business', 'workers', 'farmers', 'religious', 'nationalists', 'urban', 'minorities'];
const signed1 = (v, u = '') => `${v < 0 ? '−' : '+'}${Math.abs(+(+v).toFixed(2))}${u}`;

/* ---------------------------------------------------------------- what a step, a choice or a reaction gives, as plain data: { stab: 4, groups: { army: 6 }, train: 365 } */
const Gift = {
  // word: [what it does, how it is said]
  DO: {
    stab: [(c, v) => stab(c, v), v => `stability ${signed1(v)}`],
    legit: [(c, v) => { G.pol[c].legit = within(G.pol[c].legit + v, 0, 100); }, v => `legitimacy ${signed1(v)}`],
    warSup: [(c, v) => { G.so[c].warSup = within(G.so[c].warSup + v, 0, 100); }, v => `war support ${signed1(v)}`],
    groups: [(c, v) => { for (const k in v) grp(c, GRPKEY.indexOf(k), v[k]); }, v => Object.keys(v).map(k => `${GROUPS[GRPKEY.indexOf(k)].toLowerCase()} ${signed1(v[k])}`).join(', ')],
    train: [(c, v) => Boost.add(c, 'train', v), v => `training 25% faster for ${v >= 360 ? 'a year' : daysTxt(v)}`],
    research: [(c, v) => Tell.points(c, v), v => `${v} research points`],
    output: [(c, v) => { G.ec[c].prod *= 1 + v / 100; }, v => `output ${signed1(v, '%')}`],
    debt: [(c, v) => { spend(c, v / 100); }, v => `debt ${signed1(v, '% of output')}`],
    inflation: [(c, v) => { G.ec[c].infl = Math.max(-1, G.ec[c].infl + v); }, v => `inflation ${signed1(v, ' points')}`],
    interest: [(c, v) => Tell.rate(c, Math.max(0.5, G.ec[c].rate + v)), v => `interest rate ${signed1(v, ' points')}`],
    jobless: [(c, v) => Tell.jobless(c, v), v => `unemployment ${signed1(v, ' points')}`],
    equipment: [(c, v) => { const e = G.ec[c]; e.equip = within(e.equip + v / 100, 0.3, Econ.equipMax(e)); }, v => `equipment ${signed1(v, '%')}`],
    trust: [(c, v) => { if (v < 0) Trust.lose(c, -v); else { const T = G.dip.trust || (G.dip.trust = {}); T[c] = Math.min(100, Trust.of(c) + v); } }, v => `trust in our word ${signed1(v)}`],
    tension: [(c, v) => { G.dip.tension = within(G.dip.tension + v, 0, 100); }, v => `world tension ${signed1(v)}`],
  },
  run(c, g) { for (const k in g) if (this.DO[k] && g[k] != null) this.DO[k][0](c, g[k]); },
  text(g) { const s = Object.keys(g || {}).filter(k => this.DO[k] && g[k] != null).map(k => this.DO[k][1](g[k])).join(', '); return s && s[0].toUpperCase() + s.slice(1); },
};

/* ---------------------------------------------------------------- what the parties think of a goal. aim: { k: kind, t: countries, hs: the land, own: true for a goal that we set ourselves, say: our speeches for it } */
const Backing = {
  LAND: ['kin', 'take', 'land', 'restore', 'dominate', 'union', 'conquest', 'own'],
  key: a => `${a.k}:${a.id ?? ''}:${(a.t || []).join()}:${(a.rr || []).join()}`,
  // what is the same for all parties: counted once a day
  facts(c, a) {
    const m = this._m && this._m.g === G && this._m.d === G.day ? this._m : (this._m = { g: G, d: G.day, v: {} }), key = c + '|' + this.key(a); if (m.v[key]) return m.v[key];
    const V = GOALV.viewCauses, land = this.LAND.includes(a.k), L = [], ts = (a.t || []).filter(isState), add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); };
    if (land) {
      add('Most people want to live in peace', -V.peace); const hs = a.hs || Ambition.hexes(c, a); let s = 0; for (const h of hs) s += kinShare(c, h); const kin = hs.length ? s / hs.length : 0; add('Our people live there', kin * V.kin);
      const past = (defOf(c).history || []).some(([a3, n]) => hs.some(h => (M.regions[M.region[h]] || {}).n === n && M.countries[M.country[h]] && M.countries[M.country[h]].a3 === a3)); if (past && kin < 40) add('It was ours once', V.history);
      let top = -1, r = 9; for (const t of ts) { const f = Pol.rel(c, t); add(f > 0 ? `Friendship with ${cname(t)}` : `Bad relations with ${cname(t)}`, (f > 0 ? -1 : 0.5) * Math.min(V.friendMost, Math.abs(f) * V.friend) / ts.length); if (Pol.allied(c, t)) add(`${cname(t)} is our ally`, -V.ally / ts.length); const x = Causes.power(c) / Math.max(1, Causes.seen(c, t)); if (x < r) { r = x; top = t; } }
      if (top >= 0) { if (r < 1) add(`${cname(top)} is stronger than we are`, -Math.min(V.strongerMost, (1 / Math.max(0.1, r) - 1) * V.stronger)); else add('We are strong enough', Math.min(V.weaker * 2, (r - 1) * V.weaker)); }
      add('People are tired of war', -G.cs[c].exh / 100 * V.tired);
      if (G.pol[c].gov === 'dem' && ts.length && ts.every(t => G.pol[t].gov === 'dem')) add('They are a democracy like us', -V.democracies);
    }
    if (a.k === 'free' || a.k === 'hold') add('It is our own land', V.firm);
    const p = a.own ? 0 : Ambition.progress(c); if (p > 0.05) add('It has begun well', p * V.begun); if (a.say) add('Our speeches for it', a.say);
    return (m.v[key] = { L, land });
  },
  // why party x is for or against it: [[text, points]]
  view(c, x, a) {
    const V = GOALV.views, k = a.k === 'union' ? null : this.LAND.includes(a.k) ? 'land' : V[a.k] ? a.k : 'economy', b = k ? V[k][x.f] ?? 0 : (V.land[x.f] + V.bloc[x.f]) / 2 || 0, F = this.facts(c, a), W = GOALV.viewCauses;
    const L = [[`${FAM[x.f] || 'Its'} party`, b], ...F.L]; if (x.rad === 'right' && F.land) L.push(['It is a radical party', W.radical]); if (x.rad === 'left' && F.land) L.push(['It is a radical party', -W.radical]); if (x.g) L.push(['It governs, and this is the plan of the government', W.governs]); return L;
  },
  side: v => (v >= 4 ? 1 : v <= -4 ? -1 : 0),
  parties(c, a) { return G.pol[c].parties.filter(x => x.n !== 'Others' && x.s >= 0.5).map(x => { const L = this.view(c, x, a), s = Causes.sum(L); return { x, L, s, side: this.side(s) }; }).sort((p, q) => q.x.s - p.x.s); },
  // the part of the votes behind it, 0 to 1. Where nobody votes, it is what people think of the ruler
  share(c, a) { if (G.pol[c].gov === 'aut') return G.pol[c].legit / 100; let y = 0, n = 0; for (const p of this.parties(c, a)) { n += p.x.s; if (p.side > 0) y += p.x.s; else if (!p.side) y += p.x.s / 2; } return n ? y / n : 0; },
  // all goals of c that are about land of t: the ambition and, for the player, goals of our own
  about(c, t) { const l = [], a = G.amb && G.amb[c]; if (a && !a.done && this.LAND.includes(a.k) && Ambition.targets(c).includes(t)) l.push(a); if (c === G.player) for (const L of G.lands || []) if (L.src === 'own' && !L.st && L.t === t) l.push(Lands.aim(L)); return l; },
  best(c, t) { const l = this.about(c, t); return l.length ? Math.max(...l.map(a => this.share(c, a))) : null; },
  // claims climb faster with the country behind them, and slower without
  claims(c, t) { const s = this.best(c, t); return s == null ? 1 : 1 + GOALV.backing.claims * (s - 0.5); },
  war(c, t) { const s = this.best(c, t); return s == null ? 0 : Math.round(GOALV.backing.war * (s - 0.5)); },
  // a party in our government that is against our goals costs us a little every month
  monthly() {
    const P = G.player; if (!G.pol[P] || G.pol[P].gov === 'aut') return; for (const L of G.lands || []) if (L.say) L.say = L.say < 0.5 ? 0 : L.say * GOALV.speech.fades; const am = G.amb[P]; if (am && am.say) am.say = am.say < 0.5 ? 0 : am.say * GOALV.speech.fades;
    const l = [am && !am.done && am, ...(G.lands || []).filter(L => L.src === 'own' && !L.st).map(L => Lands.aim(L))].filter(Boolean); if (l.some(a => this.rift(P, a).length)) G.pol[P].legit = Math.max(0, G.pol[P].legit - GOALV.backing.rift);
  },
  rift(c, a) { return G.pol[c].gov === 'aut' ? [] : this.parties(c, a).filter(p => p.x.g && p.side < 0); },
  // the goal is reached (1) or given up (-1): who was for it gains or loses votes
  settle(c, a, won) { const B = GOALV.backing, p = G.pol[c]; if (p.gov === 'aut') return; for (const y of this.parties(c, a)) if (y.side) y.x.s = Math.max(0.5, y.x.s + (won > 0 ? y.side * B.won / 2 : y.x.g ? -B.dropped : y.side * B.dropped / 2)); Pol.normalise(c); },
  SPEECH: 'speech',
  canSpeak(a) { return Ops.find(o => o.k === 'speech' && o.c === G.player) ? 'We already make the case for a goal' : (a.say || 0) >= GOALV.speech.most ? 'Everybody has heard our reasons' : ''; },
};

/* ---------------------------------------------------------------- the path of the national ambition: steps at home and abroad. G.amb[c].st = { step: day }, day -1: true from the start, -2: reached another way */
const Path = {
  steps(c, a = G.amb[c]) { let l = GOALV.paths[a.k] || GOALV.paths.economy; if (['dominate', 'restore', 'union'].includes(a.k) && a.t.length < 2) l = l.filter(k => k !== 'part' && k !== 'half'); return l; },
  // the strongest of those in the way: an army that beats only the weakest of them is not enough. Allies are not in the way
  foe(c, a) { const own = ['hold', 'free'].includes(a.k), l = own ? [...new Set([...enemiesOf(c), ...Pol.neighbours(c).filter(k => Pol.rel(c, k) < 0)])] : a.k === 'conquest' ? Pol.neighbours(c) : Ambition.targets(c); return l.filter(k => isState(k) && k !== c && (own || !Pol.allied(c, k))).sort((x, y) => Causes.power(y) - Causes.power(x))[0] ?? -1; },
  // each step: how far (0 to 1), what it asks, where we stand
  CHECK: {
    people: { prog: (c, a, S) => (100 * Backing.share(c, a)) / S.need, text: (c, a, S) => (G.pol[c].gov === 'aut' ? `Legitimacy of ${S.need} or more.` : `Parties with ${S.need}% of the votes back it.`), now: (c, a) => `Now ${Math.round(100 * Backing.share(c, a))}${G.pol[c].gov === 'aut' ? '' : '%'}` },
    strong: { r(c, a) { const f = Path.foe(c, a), own = ['hold', 'free'].includes(a.k); let p = Causes.power(c); if (own) for (let k = 0; k < NC(); k++) if (k !== c && isState(k) && Pol.allied(c, k)) p += Causes.power(k); return f < 0 ? 9 : p / Math.max(1, Causes.power(f)) / (own ? 0.25 : 1); }, prog(c, a, S) { return this.r(c, a) / S.need; },
      text(c, a, S) { const f = Path.foe(c, a); return f < 0 ? (['hold', 'free'].includes(a.k) ? 'Nobody threatens us.' : 'Nobody stands in our way.') : ['hold', 'free'].includes(a.k) ? `With our allies, more than a quarter as strong as ${cname(f)}.` : `An army stronger than that of ${cname(f)}.`; }, now(c, a) { const f = Path.foe(c, a); return f < 0 ? '' : (r => (r < 1 ? `Now ${perc(r)} of their strength` : `Now ${Math.min(99, r).toFixed(1)} times as strong`))(this.r(c, a) * (['hold', 'free'].includes(a.k) ? 0.25 : 1)); } },
    budget: { prog: (c, a, S) => { const d = deficitNow(c); return d <= S.need ? 1 : within(1 - (d - S.need) / 6, 0, 0.95); }, text: (c, a, S) => `A deficit under ${S.need}% of output.`, now: c => { const d = deficitNow(c); return d < 0 ? 'Now a surplus' : `Now ${d.toFixed(1)}%`; } },
    science: { n: (c, a) => G.ec[c].tech.length - (a.tech0 ?? 0), prog(c, a, S) { return this.n(c, a) / S.need; }, text: (c, a, S) => `Finish ${S.need} new technologies.`, now(c, a, S) { return `${this.n(c, a)} of ${S.need}`; } },
    ties: { need: (a, S) => (a.k === 'union' ? Math.min(S.need, a.t.length) : Math.max(S.need, a.ties ?? 0)), n(c, a, S) { const l = a.k === 'union' ? a.t : Array.from({ length: NC() }, (_, k) => k); return l.filter(k => k !== c && ((isState(k) && Pol.rel(c, k) >= S.from) || (a.k === 'union' && Ambition.beaten(c, k) >= 0.9))).length; }, prog(c, a, S) { return this.n(c, a, S) / this.need(a, S); }, text(c, a, S) { const n = this.need(a, S); return `Relations of ${S.from} or more with ${a.k === 'union' ? listTxt(a.t.map(cname), 3) : `${n} countries`}.`; }, now(c, a, S) { return `${this.n(c, a, S)} of ${this.need(a, S)}`; } },
    friends: { prog: c => (Array.from({ length: NC() }, (_, k) => k).some(k => k !== c && isState(k) && Pol.allied(c, k)) ? 1 : 0), text: () => 'An alliance with at least one country.', now: () => '' },
    claim: { n(c) { const t = Ambition.targets(c); return t.some(k => atWar(c, k) || Pol.hasCB(c, k)) ? 9 : Math.max(0, ...G.dip.claims.filter(x => x.c === c && t.includes(x.t)).map(x => claimStep(x))); }, prog(c, a, S) { return this.n(c) / S.need; }, text: (c, a, S) => `Take a claim on ${listTxt(Ambition.targets(c).filter(isState).map(cname), 3) || 'it'} to step ${S.need}.`, now(c, a, S) { const n = this.n(c); return n ? `Now step ${Math.min(n, 5)}` : 'No claim yet'; } },
    first: { prog: (c, a) => First.lead(c) / (a.x || 1), text: (c, a) => (a.x > 1 ? `An economy ${a.x} times as large as the second.` : 'An economy larger than any other in Europe.'), now: c => { const v = First.lead(c); return v >= 1 ? `Now ${v.toFixed(2)} times the second` : `Now ${perc(v)} of the largest`; } },
    found: { prog: (c, a, S) => blocSize(c) / S.need, text: () => 'Found a bloc and win its first member.', now: c => `Now ${blocSize(c)} member${blocSize(c) === 1 ? '' : 's'}` },
  },
  PART: { prog: (c, a, S) => Ambition.progress(c) / S.need, text: (c, a, S) => (S.need >= 1 ? a.text : `${Math.round(100 * S.need)}% of the way to it.`), now: c => `Now ${Math.floor(100 * Ambition.progress(c))}%` },
  one(c, k, a = G.amb[c]) { const S = GOALV.steps[k], C = this.CHECK[k] || this.PART; let p = 0; try { p = within(C.prog(c, a, S), 0, 1); } catch (e) { p = 0; } return { k, S, p, text: C.text(c, a, S), now: C.now(c, a, S), day: (a.st || {})[k] }; },
  list(c) { const a = G.amb[c]; return a ? this.steps(c, a).map(k => this.one(c, k, a)) : []; },
  at(c) { const a = G.amb[c]; if (!a || a.done) return null; const st = a.st || {}; return this.steps(c, a).find(k => st[k] == null) ?? null; },
  // a new ambition: steps that are true already bring nothing
  begin(c) { const a = G.amb[c]; a.st = {}; a.tech0 = G.ec[c].tech.length; a.ties = this.CHECK.ties.n(c, { k: '' }, GOALV.steps.ties) + 2; for (const k of this.steps(c, a)) { if (k === 'all' || this.one(c, k, a).p < 1 - 1e-9) break; a.st[k] = -1; } },
  // looks at the open step. What is reached further on makes the steps before it needless
  tick(c) {
    const a = G.amb && G.amb[c]; if (!a || a.done || !G.ec[c]) return; if (!a.st) return this.begin(c); const S = this.steps(c, a), P = c === G.player;
    const far = S.findLastIndex(k => !this.CHECK[k] && Ambition.progress(c) >= GOALV.steps[k].need - 1e-9);
    for (let i = 0; i < S.length; i++) { const k = S[i]; if (a.st[k] != null) continue; if (i < far && this.CHECK[k]) { a.st[k] = -2; continue; } if (i > far && this.one(c, k, a).p < 1 - 1e-9) break; if (k === 'all') { this.done(c); break; } a.st[k] = G.day; this.reached(c, k, S[i + 1]); if (P) break; }
  },
  reached(c, k, next) {
    const S = GOALV.steps[k], P = c === G.player, was = P ? Res.snap() : null; Gift.run(c, S.gives); if (!P) return; const n = next && this.one(c, next); hexListsDirty(); G.goalsWon = (G.goalsWon || 0) + 1; Snd.play('goal');
    Res.done(`Step reached: ${S.name}`, was, Res.snap(), 'legit', { note: n ? `Next: ${n.S.name}. ${n.text}` : '', go: ['events', 'Our place in the world'] }); logMsg(`Our national ambition: ${S.name.toLowerCase()}. ${Gift.text(S.gives)}${n ? `. Next: ${lowFirst(n.S.name)}` : ''}`, 'good', M.countries[c].cap); UI.opsChanged = true;
  },
  done(c) {
    const a = G.amb[c], P = c === G.player; if (a.done) return; a.done = G.day; a.st.all = G.day; (G.ambPast || (G.ambPast = {}))[c] = [...(G.ambPast[c] || []), { text: a.text, d: G.day, k: a.k }]; Gift.run(c, GOALV.steps.all.gives); Backing.settle(c, a, 1); Side.over(c);
    const t = `${cname(c)} fulfils its national ambition: ${a.text}`; if (P || defOf(c).ambition || a.pick) News.tell('ambition', [c], t, M.countries[c].cap, { k: P ? 'good' : 'info', quiet: P }); if (P) { G.goalsWon = (G.goalsWon || 0) + 1; this.card(); }
  },
  // the first card of a game: this ambition, or another one. It costs nothing to choose another in the first days
  ask() {
    const P = G.player, a = G.amb && G.amb[P]; if (!a || G.ambAsk != null || G.day < 1) return; G.ambAsk = G.day; if (a.done || a.pick) return; if (!a.st) this.begin(P); const l = this.list(P), s = l.find(x => x.day == null);
    UI.eventCard({ kind: 'goal', title: 'What does our country want?', text: a.text, options: [{ label: 'This is what we want', pri: 1, effect: s ? `It begins with: ${lowFirst(s.S.name)}.` : '', fn: deed('want', 1) }, { label: 'Something else', look: 1, effect: `Choose one of ${Next.all(P).length} others.`, fn: deed('want', 0) }] });
  },
  // the card at the end of a path: what could come next
  card() {
    const P = G.player, a = G.amb[P], l = Next.list(P).slice(0, 3); UI.eventCard({ kind: 'good', title: 'Our national ambition is fulfilled', text: `${a.text} It is done. ${Gift.text(GOALV.steps.all.gives)}. What should our country want now?`,
      options: [...l.map(o => ({ label: o.name, effect: `${o.a.text}${o.share != null ? ` Backed by ${perc(o.share)} of the votes.` : ''}`, fn: deed('ambition', o.a) })), { label: 'Decide later', effect: 'Every ambition stands under News, Our place in the world.', fn: () => { } }] });
  },
};

/* ---------------------------------------------------------------- the next ambition: what a country could want, and why. list(c): [{ name, a, L, s, share }], the strongest wish first */
const Next = {
  make: (k, text, o = {}) => ({ k, t: [], rr: [], text, ...o }),
  all(c) {
    const l = [], put = (name, a, base) => l.push({ name, a, base }), nb = Pol.neighbours(c).filter(isState), def = defOf(c).ambition, past = (G.ambPast || {})[c] || [], was = t => past.some(x => x.text === t);
    if (def && !was(def.text)) { const a = Ambition.fromData(c); if (a.k === 'economy' || a.k === 'bloc' || a.k === 'hold' || a.k === 'free' || a.t.some(t => isState(t)) || a.rr.length) put('What our country has always wanted', a, 12); }
    const kin = nb.filter(t => Pol.kinRegions(c, t).some(k => k.share >= 45 && k.hexes >= 3)); if (kin.length && !(def && def.kind === 'kin')) put('Bring our people home', this.make('kin', `Bring our people in ${listTxt(kin.map(cname), 4)} home.`, { t: kin }), 0);
    const by = new Map(); for (const [a3, n] of defOf(c).history || []) { const r = M.regions.findIndex(r => r.n === n && M.countries[r.c] && M.countries[r.c].a3 === a3), hs = r < 0 ? [] : this.region(r); if (!hs.length || hs.filter(h => G.owner[h] === c).length > hs.length / 2) continue; const o = G.owner[hs.find(h => G.owner[h] !== c)]; if (!by.has(o)) by.set(o, []); by.get(o).push(r); }
    for (const [o, rr] of by) if (isState(o)) put(`Take back what ${cname(o)} holds`, this.make('land', `Take ${listTxt(rr.map(r => M.regions[r].n), 3)} back from ${cname(o)}.`, { rr }), 0);
    for (const u of Found.open(c)) { const t = Found.countries(u).filter(k => k !== c); if (!u.any) put(`Found ${Found.the(u)}`, this.make('union', `Unite ${listTxt([c, ...t].map(cname), 6)} and found ${Found.the(u)}.`, { t, id: u.id }), 0); }
    const weak = nb.filter(t => Causes.power(t) < Causes.power(c) * 0.8 && !Ambition.inCamp(c, t)).sort((x, y) => (G.ec[y].gdp || 0) - (G.ec[x].gdp || 0)).slice(0, 3); if (weak.length > 1) put('Lead our neighbours', this.make('dominate', `${listTxt(weak.map(cname), 3)} allied with us, ruled by friends, or beaten.`, { t: weak }), 0);
    const n = Math.max(8, blocSize(c) + 4); put('Lead a bloc', this.make('bloc', `Found or lead a bloc with ${n} or more members.`, { n }), 0); put('Grow rich', this.make('economy', 'Grow the economy by 25%.'), 0); if (c === G.player) this.big(c, put); put('Keep what we have', this.make('hold', 'Keep all our land for five years, with stability of 60 or more.'), 0);
    const now = G.amb[c]; return l.filter(o => !(now && !now.done && Backing.key(now) === Backing.key(o.a)));
  },
  // two for the player alone: computer countries want what their neighbours and their history give them
  big(c, put) {
    const x = First.top(c) ? 1.5 : 1, w = First.land(c); put('Top economy', this.make('top', x > 1 ? 'Have an economy 1.5 times as large as the second for two years in a row.' : 'Have Europe\'s largest economy for two years in a row.', { x }), 0);
    const c0 = ctrlHexes(c).length; if (c0 < w * M.playable.length) put('Conquer', this.make('conquest', `Hold ${Math.round(w * 100)}% of all land on the map.`, { w, c0 }), 0);
  },
  region(r) { const m = this._r && this._r.m === M ? this._r : (this._r = { m: M, v: new Map() }); if (!m.v.has(r)) m.v.set(r, M.playable.filter(h => M.region[h] === r)); return m.v.get(r); },
  // what speaks for ambition a: [[text, points]]
  why(c, a, base = 0) {
    const W = GOALV.wish, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, land = Backing.LAND.includes(a.k), share = Backing.share(c, a), ts = (a.k === 'land' ? [...new Set(a.rr.flatMap(r => Next.region(r).map(h => G.owner[h])))] : a.t).filter(k => k !== c && isState(k));
    add('It has wanted this for a long time', base); add(G.pol[c].gov === 'aut' ? 'People trust the ruler' : 'What the parties think of it', (share - 0.5) * W.parties);
    if (land) {
      const hs = Ambition.hexes(c, a); let s = 0; for (const h of hs) s += kinShare(c, h); add('Its people live there', hs.length ? s / hs.length * W.kin : 0); if (a.k === 'land') add('It was its land once', W.history); if (a.k === 'union') add('They were one before', W.history);
      if (ts.length) { let f = 0, p = 0; for (const t of ts) { f += Pol.rel(c, t) / ts.length; p += Causes.seen(c, t) / ts.length; if (Pol.allied(c, t) && a.k !== 'union') add(`${cname(t)} is an ally`, -W.ally / ts.length); } const r = Causes.power(c) / Math.max(1, p); if (r < 1) add('The others are stronger', -Math.min(W.strongerMost, (1 / Math.max(0.1, r) - 1) * W.stronger) * (a.k === 'union' && f > 40 ? 0.3 : 1)); else add('It is stronger', Math.min(W.weaker * 2, (r - 1) * W.weaker)); add(f > 0 ? 'It gets on well with them' : 'It does not get on with them', (a.k === 'union' ? 1 : -1) * f * W.friend); }
      const I = IDEO[Pol.fam(c)] || IDEO.cr; add(`A ${FAM[Pol.fam(c)] || ''} government`, I.aggr * W.aggr); if (G.pol[c].gov === 'aut') add('Nobody at home can stop its ruler', W.autocrat);
    } else {
      const f = Causes.fear(c); if (a.k === 'hold' || a.k === 'free') add(f ? `It fears ${cname(f.k)}` : 'Nobody threatens it', f ? Math.min(1.5, f.v) * W.threat : -W.calm); if (a.k === 'bloc') { if (f) add(`It fears ${cname(f.k)}`, Math.min(1.2, f.v) * W.threat * 0.5); let s = 0; for (const k of Pol.neighbours(c)) if (isState(k)) s += Math.max(0, Pol.rel(c, k)); add('Friendly neighbours', Math.min(60, s / 4) * W.bloc); if ((G.rank[c] || 99) > 12) add('Few would follow a small country', -20); }
      if (a.k === 'economy' || a.k === 'top') { add('Its debts', Math.max(0, AI.interest(c) - 0.05) * W.debts); add('Nothing speaks against it', W.calm); } if (((G.ambPast || {})[c] || []).some(x => x.k === a.k)) add('It has done that already', -W.again);
    }
    return L;
  },
  list(c) { return this.all(c).map(o => { const L = this.why(c, o.a, o.base); return { ...o, L, s: Causes.sum(L), share: G.pol[c].gov === 'aut' ? null : Backing.share(c, o.a) }; }).sort((x, y) => y.s - x.s); },
  // what it costs to give up the ambition that we have
  free: c => c === G.player && G.ambAsk != null && G.day - G.ambAsk <= GOALV.change.free && !G.amb[c].pick,   // the first days after the question
  price(c) { const a = G.amb[c], K = GOALV.change; if (!a || a.done || this.free(c)) return null; const p = Ambition.progress(c), s = Backing.share(c, a); return { legit: -Math.round(K.legit + K.more * p), groups: Backing.LAND.includes(a.k) ? { nationalists: -Math.round(K.backers * s) } : ['economy', 'top'].includes(a.k) ? { business: -Math.round(K.backers * s * 0.6) } : { urban: -Math.round(K.backers * s * 0.4) } }; },
  take(c, a) {
    const old = G.amb[c], price = this.price(c), P = c === G.player; if (price) { Gift.run(c, price); if (P) Backing.settle(c, old, -1); } Side.over(c, true); G.amb[c] = { ...a, t: [...a.t], rr: [...a.rr], gdp0: G.ec[c].gdp, n0: ownHexes(c).length, d: G.day, pick: 1 }; Ambition._m = null; Backing._m = null; Path.begin(c);
    const t = `${P ? 'Our' : cname(c) + ' has a'} new national ambition: ${a.text}`; if (P) logMsg(t, 'info', M.countries[c].cap); else if (Backing.LAND.includes(a.k)) News.tell('ambition', [c, ...a.t], t, M.countries[c].cap, { s: 2.5 });
  },
  // a computer country looks for something new when its ambition is fulfilled, or when nobody is left whom it was about
  ai(c) { const a = G.amb[c]; if (!a || c === G.player) return; const lost = !a.done && ['restore', 'dominate', 'kin', 'take', 'union'].includes(a.k) && a.t.length && !Ambition.targets(c).some(isState); if (!(lost || (a.done && G.day - a.done > 45))) return; const o = this.list(c)[0]; if (o && o.s > 0) this.take(c, o.a); else a.done = G.day; },
};

/* ---------------------------------------------------------------- land that is a goal: our claims bring it, or we set it ourselves. Take it, hold it for a year, win its people.
   G.lands: [{ id, src: 'claim' | 'own', scope, region, dist, t: whose land, st: 0 take, 1 hold, 2 people, s: day, since, say }] */
const Lands = {
  STEP: ['take', 'hold', 'people'],
  all() { return G.lands || (G.lands = []); },
  in(L, h) { return L.scope === 'district' ? M.district[h] === L.dist : L.scope === 'country' ? M.country[h] === L.t : M.region[h] === L.region; },
  // the land as it was on the day we chose it: later new districts do not change the goal
  hexes(L) { if (!L.hs) L.hs = M.playable.filter(h => this.in(L, h) && (L.src === 'own' || G.owner[h] === L.t || G.owner[h] === G.player)); return L.hs; },
  name(L) { return L.scope === 'country' ? cname(L.t) : claimName(L); },
  aim(L) { return { k: 'own', id: L.id, t: [L.t], hs: this.hexes(L), own: true, say: L.say || 0 }; },
  same(L, o) { return L.scope === o.scope && (L.scope === 'country' ? L.t === o.t : L.scope === 'district' ? L.dist === o.dist : L.region === o.region); },
  add(src, o) { const l = this.all(), id = l.reduce((m, x) => Math.max(m, x.id), 0) + 1, L = { id, src, scope: o.scope || 'region', region: o.region, dist: o.dist, t: o.t, st: 0, s: G.day }; l.push(L); this.hexes(L); return L; },
  look(L) {
    const P = G.player, V = GOALV.lands, hs = this.hexes(L), n = hs.length || 1; let own = 0, ctl = 0, u = 0, i = 0; for (const h of hs) { if (G.owner[h] === P) { own++; u += G.unrest[h]; i += M.country[h] === P ? 100 : G.integ[h]; } if (G.ctrl[h] === P) ctl++; } u /= own || 1; i /= own || 1;
    const have = own / n, kept = L.since == null ? 0 : G.day - L.since; if (L.st === 0) return { have, held: ctl / n, p: have, text: `${this.name(L)} must become ours, by a deal, a vote or a peace.`, now: `Ours: ${perc(have)}${ctl > own ? `, held by our army: ${perc(ctl / n)}` : ''}` };
    if (L.st === 1) return { have, p: Math.min(1, kept / V.hold.days), text: 'Keep all of it for a year.', now: `${Math.min(kept, V.hold.days)} of ${V.hold.days} days` };
    return { have, p: Math.min(1, (Math.min(1, i / V.people.integration) + (u <= V.people.unrest ? 1 : V.people.unrest / u)) / 2), text: `Unrest there under ${V.people.unrest} and integration of ${V.people.integration}% or more.`, now: `Unrest ${Math.round(u)}, integration ${Math.round(i)}%` };
  },
  title(L) { return `${GOALV.lands[this.STEP[L.st]].name} ${this.name(L)}`; },
  // why we cannot set this goal
  no(o) { const P = G.player; if (this.all().some(L => L.st < 3 && L.src === 'own' && this.same(L, o))) return 'This is our goal already'; const hs = M.playable.filter(h => this.in(o, h)); if (hs.length && hs.every(h => G.owner[h] === P)) return 'It is ours already'; return ''; },
  set(o) {
    const P = G.player, S = GOALV.lands.say, claim = this.all().find(L => L.src === 'claim' && this.same(L, o)); if (claim) this.drop(claim, true); const L = this.add('own', o); if (isState(o.t)) { Pol.addRel(P, o.t, -S.relations, 0, 'Our plans for their land'); World2.addPub(o.t, P, -S.opinion); World2.addGrudge(o.t, P, 6); Dispute.stir(P, o.t, 4); }
    G.dip.tension = Math.min(100, G.dip.tension + S.tension); for (const p of Backing.parties(P, this.aim(L))) if (p.side) p.x.s += p.side * 0.3; Pol.normalise(P); logMsg(`Our new goal: ${lowFirst(this.title(L))}`, 'info', this.hexes(L)[0]); News.tell('ambition', [P, o.t], `${cname(P)} wants ${this.name(L)}`, this.hexes(L)[0], { log: false, quiet: true }); return L;
  },
  drop(L, quiet) { const D = GOALV.lands.drop, P = G.player; G.lands = this.all().filter(x => x !== L); if (quiet || L.src !== 'own') return; G.pol[P].legit = Math.max(0, G.pol[P].legit - D.legit); grp(P, 5, -D.nationalists); Backing.settle(P, this.aim(L), -1); if (isState(L.t)) Pol.addRel(P, L.t, 4, 0, 'We gave up our plans for their land'); logMsg(`We give up a goal: ${lowFirst(this.title(L))}`, 'info'); },
  tick() {
    const P = G.player; if (!G.ec[P]) return; const l = this.all(), V = GOALV.lands;
    for (const x of G.dip.claims) if (x.c === P && !l.some(L => this.same(L, { scope: claimScope(x), region: x.region, dist: x.dist, t: x.t }))) { const L = this.add('claim', { scope: claimScope(x), region: x.region, dist: x.dist, t: x.t }); UI.notify(`Our claim gives us a goal: ${lowFirst(this.title(L))}`, 'info', this.hexes(L)[0]); UI.opsChanged = true; }
    for (const L of [...l]) {
      const k = this.look(L), claim = L.src === 'claim' && G.dip.claims.some(x => x.c === P && this.same(L, { scope: claimScope(x), region: x.region, dist: x.dist, t: x.t }));
      if (L.st === 0) { if (k.have >= 0.95) this.reached(L); else if (L.src === 'claim' && !claim && !atWar(P, L.t) && !Pol.hasCB(P, L.t)) { this.drop(L, true); if (k.have < 0.05) logMsg(`The goal ‘${this.title(L)}’ ends with our claim`, 'info'); } continue; }
      if (k.have < 0.95) { const t = `We lost land of ${this.name(L)}: the goal starts again`; L.st = 0; L.since = null; if (L.src === 'claim' && !claim) L.src = 'own'; UI.notify(t, 'bad', this.hexes(L)[0]); logMsg(t, 'bad', this.hexes(L)[0]); continue; } if (k.p >= 1) this.reached(L);
    }
  },
  reached(L) {
    const P = G.player, k = this.STEP[L.st], V = GOALV.lands[k], was = Res.snap(), t = this.title(L), h = this.hexes(L)[0]; if (!L.st) Backing.settle(P, this.aim(L), 1); Gift.run(P, V.gives); L.st++; if (L.st === 1) L.since = G.day; G.goalsWon = (G.goalsWon || 0) + 1; Snd.play('goal'); hexListsDirty();
    const last = L.st > 2, text = `Goal achieved: ${lowFirst(t)}`; if (last) G.lands = this.all().filter(x => x !== L); Res.done(text, was, Res.snap(), 'legit', { h, note: last ? 'Its people are at home with us now.' : `Next: ${lowFirst(this.title(L))}. ${this.look(L).text}`, go: ['events', 'Goals'] }); logMsg(`${text}. ${Gift.text(V.gives)}`, 'good', h); UI.opsChanged = true;
  },
};

/* ---------------------------------------------------------------- a country joins another one by its own will. The answer of t is a sum as everywhere */
const Unite = {
  no(c, t) { return !isState(t) || !isState(c) ? 'This is not a state' : atWar(c, t) ? 'We are at war' : enemiesOf(t).length && enemiesOf(t).some(k => !atWar(c, k)) ? `${cname(t)} is at war with a country that we are not at war with` : Ops.find(o => o.k === 'unite' && o.t === t) ? 'They already hold a vote about it' : Ops.cool(`unite:${c}:${t}`) ? `They said no. Ask again in ${daysTxt(Ops.cool(`unite:${c}:${t}`))}` : ''; },
  why(c, t) {
    const U = GOALV.unite, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, C = cname(c), rel = Pol.rel(c, t), pop = k => ownHexes(k).reduce((s, h) => s + G.pop[h], 0), p = G.pol[t], f = Causes.fear(t), hc = k => G.ec[k].gdp / Math.max(1, pop(k));
    add('A country does not give up its independence lightly', -U.start); add(rel > U.from ? `Good relations with ${C}` : `Relations with ${C} are not close`, (rel - U.from) * U.relations); if (Pol.allied(c, t)) add('We are allies', U.ally); if (G.client && G.client[t] === c) add('A friendly government rules there', U.client); if (G.dip.blocs.some(B => B.members.includes(c) && B.members.includes(t))) add('We are in the same bloc', U.bloc);
    const cl = closeness(natCul(c), natCul(t)); add(natCul(c) === natCul(t) ? 'We are one people' : 'Our languages are close', cl * U.culture); add(Pol.neighbours(c).includes(t) ? 'We are neighbours' : 'We have no common border', (Pol.neighbours(c).includes(t) ? 1 : -1) * U.near); add(`What their people think of ${C}`, World2.pub(t, c) * U.opinion); add(`Influence of ${C} there`, Pol.influence(c, t) * U.influence);
    if (f && f.k !== c) add(`They fear ${cname(f.k)}`, Math.min(1.2, f.v) * U.threat); add(hc(c) > hc(t) ? 'We are richer' : 'They are richer', within(hc(c) / hc(t) - 1, -1, 1) * U.economy); if (GOALV.unions.some(u => { const l = Found.countries(u); return l.includes(c) && l.includes(t); })) add('We have been one country before', U.union); const am = G.amb[t]; if (am && !am.done && Ambition.targets(t).includes(c) && (am.k === 'union' || am.k === 'take')) add('They dream of it too', U.own);
    if (p.gov !== 'aut') add('Parties that want to stay independent', -p.parties.filter(x => x.f === 'nat' || x.rad === 'right').reduce((s, x) => s + x.s, 0) * U.nationalists * (cl > 0.95 ? 0.4 : 1)); else add('Its ruler would lose his chair', -U.regimes); if ((G.pol[c].gov === 'dem') !== (p.gov === 'dem') && p.gov !== 'aut') add('We are governed in another way', -U.regimes); if (enemiesOf(c).length) add('We are at war', -U.war); add('How big they are next to us', -Math.min(2.5, pop(t) / Math.max(1, pop(c))) * U.size); return L;
  },
  ask(c, t) { Ops.start({ k: 'unite', c, t, days: GOALV.unite.days }); },
  // everything of t goes to c: land, brigades, debts, and its enemies
  join(c, t) {
    const hs = ownHexes(t).slice(), P = c === G.player, eq = [G.ec[c], G.ec[t]]; for (const h of M.playable) { if (G.owner[h] === t) { G.owner[h] = c; if (M.country[h] !== c) G.integ[h] = Math.max(G.integ[h], GOALV.unite.integration); } if (G.ctrl[h] === t) G.ctrl[h] = c; }
    { const [a, b] = eq, x = a.debt0 || 0, y = b.debt0 || 0; if (x + y > 0) a.paid = ((a.paid ?? a.rate) * x + (b.paid ?? b.rate) * y) / (x + y); a.debt0 = x + y; } eq[0].debt += eq[1].debt; const men = G.units.filter(u => u.c === t); for (const u of men) { u.c = c; u.army = 0; u.ord = null; } G.cs[c].mp += G.cs[t].mp; G.cs[t].mp = 0; for (const w of G.wars) for (const k of ['a', 'b']) if (w[k] === t) w[k] = c; G.wars = G.wars.filter((w, i) => w.a !== w.b && G.wars.findIndex(x => (x.a === w.a && x.b === w.b) || (x.a === w.b && x.b === w.a)) === i);
    G.dip.claims = G.dip.claims.filter(x => !(x.c === c && x.t === t) && !(x.c === t && x.t === c)); G.dip.tension = Math.min(100, G.dip.tension + 2); rebuildIndex(); hexListsDirty(); Causes._a = null; (G.gone || (G.gone = {}))[t] = G.day; Nation.clear(t); return { n: hs.length, brig: men.length, h: hs[0] ?? -1 };
  },
  ai(c) { const a = G.amb[c]; if (c === G.player || !a || a.done || !['union', 'take', 'kin'].includes(a.k) || enemiesOf(c).length || rnd() > 0.35) return; for (const t of a.t) if (t !== G.player && isState(t) && Pol.rel(c, t) >= 50 && !this.no(c, t) && Causes.sum(this.why(c, t)) > 0) return this.ask(c, t); },
};
OPX.unite = { label: o => `${cname(o.t)} votes on joining ${o.c === G.player ? 'us' : cname(o.c)}`, run(o) {
  const P = G.player, us = o.c === P; if (!isState(o.t) || !isState(o.c) || atWar(o.c, o.t)) return Ops.say(o, 'The vote does not take place', 'bad'); const L = Unite.why(o.c, o.t), s = Causes.sum(L), v = within(50 + s * 0.6, 8, 94), a = us ? Res.snap() : null, name = cname(o.t);
  if (s <= 0) { Ops.setCool(`unite:${o.c}:${o.t}`, 540); if (us) { Res.done(`${name} votes against joining us`, null, null, 't', { bad: true, c: o.t, h: M.countries[o.t].cap, l: [Tell.row('For it', '', `${Math.round(v)}%`, -1)], note: `What spoke against it: ${lowFirst(worst(L))}.` }); Pol.addRel(P, o.t, -4, 0, 'The vote on joining us'); Ops.say(o, `${Math.round(v)}% of ${name} voted to join us. It stays independent`, 'bad', M.countries[o.t].cap); } else News.tell('union', [o.t, o.c], `${name} votes against joining ${cname(o.c)}: ${Math.round(v)}% were for it`, M.countries[o.t].cap); return; }
  const h = M.countries[o.t].cap, r = Unite.join(o.c, o.t); if (us) Res.done(`${name} joins us`, a, Res.snap(), 'hexes', { h, note: `${Math.round(v)}% voted for it. ${r.brig} brigade${r.brig === 1 ? '' : 's'} and their debts come with it.` }); News.tell('union', [o.c, o.t], `${Math.round(v)}% of ${name} vote to join ${us ? 'us' : cname(o.c)}. The two countries are one from today`, h, { k: us ? 'good' : 'info', s: 4 });
} };

/* ---------------------------------------------------------------- a bigger country, with a new name. G.names[c]: its name now, G.found[c]: { id, d, was } */
const Found = {
  the: u => (/^(Greater|Czecho|Yugo|Illyria|Ruthenia|United Ireland)/.test(u.name) ? '' : 'the ') + u.name,
  hexes(n) { const m = this._m && this._m.m === M ? this._m : (this._m = { m: M, v: {} }), k = n.join('|'); if (m.v[k]) return m.v[k]; const c = cidx(n[0]); return (m.v[k] = M.playable.filter(h => M.country[h] === c && (!n[1] || (M.regions[M.region[h]] || {}).n === n[1]))); },
  countries(u) { return [...new Set((u.needs || []).map(n => cidx(n[0])))].filter(x => x >= 0); },
  get(id) { return id === 'europe' ? { ...GOALV.federation, any: true, needs: [] } : GOALV.unions.find(u => u.id === id) || { id, needs: [], any: true }; },
  // what c could found: unions in the data that name it, the European Federation, and a country of its own making
  open(c) { const a3 = M.countries[c].a3, f = (G.found || {})[c] || {}; return GOALV.unions.filter(u => u.who.includes(a3) && u.id !== f.id && !Object.values(G.found || {}).some(x => x.id === u.id)); },
  needs(c, u) {
    const F = GOALV.found; if (u.id === 'europe') { const s = ownHexes(c).length / M.playable.length; return [{ n: `${Math.round(u.part * 100)}% of all land on the map`, v: Math.min(1, s / u.part), ok: s >= u.part, now: `now ${perc(s)}` }]; }
    if (u.id === 'own') { const n0 = M.countries[c].hexes0 || 1, s = ownHexes(c).length / n0, l = new Set(ownHexes(c).filter(h => M.country[h] !== c && G.integ[h] >= F.integration).map(h => M.country[h])); return [{ n: `${F.land} times the land of the first day`, v: Math.min(1, s / F.land), ok: s >= F.land, now: `now ${s.toFixed(1)} times` }, { n: 'Land of another country that is at home with us', v: l.size ? 1 : 0, ok: l.size > 0, now: `integration of ${F.integration}% or more` }]; }
    return u.needs.map(n => { const hs = this.hexes(n), k = cidx(n[0]); let own = 0, i = 0; for (const h of hs) if (G.owner[h] === c) { own++; i += k === c ? 100 : G.integ[h]; } const s = hs.length ? own / hs.length : 0, it = own ? i / own : 0, ok = s >= F.share && it >= F.integration; return { n: n[1] ? `${n[1]} (${M.countries[k].n0 || cname(k)})` : k === c ? 'Our own land' : M.countries[k].n0 || cname(k), v: Math.min(1, s / F.share) * (0.5 + 0.5 * Math.min(1, it / F.integration)), ok, now: ok ? 'ours' : s >= F.share ? `integration ${Math.round(it)} of ${F.integration}%` : `ours: ${perc(s)}`, k, whole: !n[1] }; });
  },
  ready(c, u) { const l = this.needs(c, u); return l.length > 0 && l.every(x => x.ok) && G.ctrl[homeCap(c)] === c; },
  share(c, u) { const l = this.needs(c, u); return l.length ? l.reduce((s, x) => s + (x.ok ? 1 : x.v), 0) / l.length : 0; },
  gifts() { const F = GOALV.found; return { stab: F.stab, legit: F.legit, groups: { nationalists: F.nationalists, minorities: F.minorities }, tension: F.tension }; },
  // who fears the new country: those it will want next
  next(c, u) { return (u.then || []).map(cidx).filter(k => k >= 0 && k !== c && isState(k) && !Ambition.inCamp(c, k)); },
  name(c, n) { const C = M.countries[c]; C.n0 = C.n0 || C.n; C.n = n; },
  now(c, id, name) {
    const F = GOALV.found, u = this.get(id), P = c === G.player, was = P ? Res.snap() : null, old = cname(c), n = String(name || u.name).trim().slice(0, 28) || u.name; (G.names || (G.names = {}))[c] = n; (G.found || (G.found = {}))[c] = { id, d: G.day, was: old }; this.name(c, n);
    Gift.run(c, this.gifts()); for (const h of ownHexes(c)) if (M.country[h] !== c) { G.integ[h] = Math.min(100, G.integ[h] + F.integrationGives); G.unrest[h] = Math.max(0, G.unrest[h] - 8); }
    const l = this.next(c, u); for (const k of l) { Pol.addRel(c, k, -F.relations, 0, `The new ${n}`); World2.addPub(k, c, -F.relations); } if (typeof refreshPalette === 'function' && typeof R !== 'undefined' && R.ov) refreshPalette(); dirtyMap = true;
    const am = G.amb[c]; if (am && am.k === 'union' && am.id === id && !am.done) { am.st = am.st || {}; Ambition._m = null; Path.done(c); } else if (!P && l.length) Next.take(c, Next.make('dominate', `${listTxt(l.map(cname), 4)} allied with us, ruled by friends, or beaten.`, { t: l }));
    News.tell('union', [c], `${old} becomes ${n}. ${u.text || 'A new country stands on the map.'}`, M.countries[c].cap, { k: P ? 'good' : 'info', s: 4.5, quiet: P }); if (P) { hexListsDirty(); Res.done(`${n} is founded`, was, Res.snap(), 'legit', { h: M.countries[c].cap, note: `Integration +${F.integrationGives}% in all new land.` }); }
  },
  load() { for (const c in G.names || {}) if (M.countries[+c]) this.name(+c, G.names[c]); },
  ai(c) { if (c === G.player) return; for (const u of this.open(c)) if (this.ready(c, u)) return this.now(c, u.id); if (ownHexes(c).length > M.playable.length * GOALV.federation.part && ((G.found || {})[c] || {}).id !== 'europe') this.now(c, 'europe'); },
};

/* ---------------------------------------------------------------- others help or block an ambition. G.dip.side[a * 256 + c] = { v: 1 | -1, s: day }: a helps or blocks what c wants */
const Side = {
  all() { return G.dip.side || (G.dip.side = {}); },
  of(a, c) { const x = (G.dip.side || {})[a * 256 + c]; return x ? x.v : 0; },
  // everybody who takes part in the ambition of c: [[country, 1 | -1]]
  list(c) { const l = []; for (const k in G.dip.side || {}) if ((+k & 255) === c && isState(+k >> 8)) l.push([+k >> 8, G.dip.side[k].v]); return l; },
  // the player's own goals count as what he wants, too
  foes(c) { return [...new Set(Ambition.targets(c))].filter(k => k !== c && isState(k)); },
  money(a, c) { return Math.min(G.ec[a].gdp * GOALV.sides.help.money, G.ec[c].gdp * GOALV.sides.help.money * 5); },   // a month
  no(a, c, v) { const am = G.amb[c]; return !am || am.done ? 'It has no goal now' : atWar(a, c) ? 'We are at war' : v > 0 && this.foes(c).includes(a) ? 'It wants our own land' : ''; },
  start(a, c, v) {
    const K = v > 0 ? GOALV.sides.help : GOALV.sides.block, P = G.player, F = this.foes(c).filter(k => k !== a); if (this.of(a, c)) this.stop(a, c, true); this.all()[a * 256 + c] = { v, s: G.day }; if (v < 0) Pol.addRel(a, c, -K.relations, 0, 'We stand in its way'); if (v < 0) World2.addGrudge(c, a, 8);
    for (const f of F) Pol.addRel(a, f, -v * K.foes / (F.length > 2 ? 2 : 1), 0, v > 0 ? `Our help for ${cname(c)}` : `We stand in the way of ${cname(c)}`);
    if (a === P || c === P || F.includes(P)) News.tell('side', [a, c, ...F.slice(0, 1)], `${a === P ? 'We' : cname(a)} ${v > 0 ? `help${a === P ? '' : 's'}` : `stand${a === P ? '' : 's'} in the way of`} ${c === P ? 'our goal' : `what ${cname(c)} wants`}: ${lowFirst(G.amb[c].text)}`, M.countries[a === P ? c : a].cap, { k: a === P ? 'info' : v > 0 === (c === P) ? 'good' : 'bad', quiet: a === P });
  },
  stop(a, c, quiet) { const x = this.all()[a * 256 + c]; if (!x) return; const w = this.warm(x); delete G.dip.side[a * 256 + c]; if (quiet) return; Pol.addRel(a, c, x.v > 0 ? -Math.min(6, w) : Math.min(4, w), 0, x.v > 0 ? 'Our help ended' : 'We no longer stand in its way'); if (c === G.player) logMsg(`${cname(a)} no longer ${x.v > 0 ? 'helps' : 'blocks'} our goal`, 'info'); },
  // help warms month by month while it is paid: a point a month, up to a limit. It is a tie (allTies in politics.js), so it cools again when the help ends
  warm: x => Math.min(GOALV.sides.help.warm, Math.floor((G.day - x.s) / 30)),
  // the ambition is fulfilled, or changed for another one
  over(c, dropped) { for (const [a, v] of this.list(c)) { if (!dropped) { Pol.addRel(a, c, v > 0 ? this.warm(this.all()[a * 256 + c]) : -6, 0, v > 0 ? 'Its help for our goal' : 'It stood in our way'); if (v > 0) Fav.add(a, c, 8); } delete G.dip.side[a * 256 + c]; } },
  // why a would help (v = 1) or block (v = -1) c
  why(a, c, v) {
    const K = v > 0 ? GOALV.sides.help : GOALV.sides.block, L = [], add = (n, x) => { if (Math.abs(x) >= 0.5) L.push([n, x]); }, F = this.foes(c), rel = Pol.rel(a, c), T = F.filter(k => k !== a), r = Causes.seen(a, c) / Math.max(1, Causes.power(a)); add('A country minds its own business first', -K.start);
    add(rel > 0 ? `Good relations with ${cname(c)}` : `Bad relations with ${cname(c)}`, v * rel * 0.4); if (Pol.allied(a, c)) add('They are allies', v * 22); if (F.includes(a)) add(`${cname(c)} wants its land or its obedience`, -v * 45); let best = null; for (const t of T) { const x = Pol.rel(a, t); if (!best || Math.abs(x) > Math.abs(best[1])) best = [t, x]; if (Pol.allied(a, t)) add(`${cname(t)} is its ally`, -v * 25); }
    if (best) add(best[1] > 0 ? `Friendship with ${cname(best[0])}` : `It dislikes ${cname(best[0])}`, -v * best[1] * 0.35); if (v < 0 && r > 1.5) add(`${cname(c)} is much stronger`, -Math.min(25, (r - 1) * 8)); if (Pol.neighbours(a).includes(c) && F.length && v < 0) add('It happens next door', 10); if (Causes.power(a) < Causes.power(c) * 0.1) add('It is too small to matter', -18); add('It fights a war of its own', -enemiesOf(a).filter(k => k !== c).length * 15); return L;
  },
  // what the sides mean for a war of c on t: [[text, points]]
  wish(c, t) {
    const L = []; if (!G.dip.side) return L; for (const [a, v] of this.list(c)) { if (a === t) { if (v < 0) continue; } const r = Math.min(1.2, Causes.power(a) / Math.max(1, Causes.power(c))); if (v > 0) L.push([`${cname(a)} helps it`, GOALV.sides.help.wish * Math.min(1, 0.3 + r)]); else L.push([`${cname(a)} stands in its way`, -GOALV.sides.block.wish * r * Math.min(1.2, Trust.promise(a))]); } return L.filter(x => Math.abs(x[1]) >= 0.5);
  },
  monthly() {
    const S = GOALV.sides, P = G.player, d = G.dip; for (const k in d.side || {}) {
      const a = +k >> 8, c = +k & 255, x = d.side[k]; if (!isState(a) || !isState(c) || !G.amb[c] || G.amb[c].done || atWar(a, c)) { delete d.side[k]; continue; } const v = x.v, K = v > 0 ? S.help : S.block, F = this.foes(c);
      if (v < 0 && rnd() < K.month) Pol.addRel(a, c, v); if (F.length && rnd() < 0.5) Pol.addRel(a, F[Math.floor(rnd() * F.length)], -v); G.ec[c].prod *= 1 + v * K.output * (G.amb[c].k === 'economy' ? 3 : 1); if (v > 0) { const m = this.money(a, c); G.ec[a].debt += m; G.ec[c].debt -= m; Fav.add(a, c, K.favours); }
      if (a !== P && Causes.sum(this.why(a, c, v)) + 20 < S.ends) this.stop(a, c);
    }
    // who else takes a side? Only those whom it concerns: neighbours, friends of the countries it is about, and the great powers
    for (let c = 0; c < NC(); c++) {
      const am = G.amb && G.amb[c]; if (!am || am.done || !isState(c) || !Backing.LAND.includes(am.k) || (c + Math.floor(G.day / 30)) % 3) continue; const F = this.foes(c); if (!F.length) continue; const near = new Set([...Pol.neighbours(c), ...F]); for (let k = 0; k < NC(); k++) if (isState(k) && ((G.rank[k] || 99) <= 6 || F.some(f => Pol.allied(k, f)))) near.add(k);
      for (const a of near) { if (a === c || a === P || !isState(a) || this.of(a, c) || rnd() > S.chance) continue; for (const v of [1, -1]) if (!this.no(a, c, v) && Causes.sum(this.why(a, c, v)) > 0) { this.start(a, c, v); break; } }
    }
  },
};

/* ---------------------------------------------------------------- a computer country that took the land of a whole people cannot hold it by force for ever: home rule (BUG-86).
   G.home[c] = [regions]. It is asked by causes, and it ends with the land */
const HomeRule = {
  angry(c) { const l = []; for (const h of ownHexes(c)) if (M.country[h] !== c && G.ctrl[h] === c && G.unrest[h] >= 40 && !((G.home || {})[c] || []).includes(M.region[h])) l.push(h); return l; },
  why(c, n) {
    const H = GOALV.homeRule, L = [], add = (t, v) => { if (Math.abs(v) >= 0.5) L.push([t, v]); }, f = Pol.fam(c), gov = G.pol[c].gov; add('No ruler gives power away lightly', -H.start); add('Protests in the land that it took', n / hexesOf(1) * H.size); add('Trouble at home', Math.max(0, 55 - G.so[c].stab) * H.strikes);
    if (f === 'nat') add('Its nationalist government', -H.nationalists); if (gov === 'aut') add('Its ruler wants to decide alone', -H.autocrat); if (gov === 'dem') add('It is a democracy', H.democracy); if (enemiesOf(c).length) add('It needs its brigades elsewhere', H.war); return L;
  },
  ai(c) {
    if (c === G.player) return; const l = this.angry(c); if (l.length < hexesOf(12)) return; const L = this.why(c, l.length); if (Causes.sum(L) <= 0) return; const by = new Map(); for (const h of l) by.set(M.region[h], (by.get(M.region[h]) || 0) + 1);
    const rs = [...by].sort((a, b) => b[1] - a[1]).slice(0, GOALV.homeRule.regions).map(x => x[0]), H = G.home || (G.home = {}); H[c] = [...(H[c] || []), ...rs]; Gift.run(c, { groups: GOALV.homeRule.groups }); const h = l.find(x => M.region[x] === rs[0]);
    News.tell('treaty', [c], `${cname(c)} gives home rule to ${listTxt(rs.map(r => M.regions[r].n), 3)}. Reason: ${lowFirst(best1(L))}`, h, { s: 2 });
  },
  monthly() { for (const k in G.home || {}) { const c = +k; G.home[k] = isState(c) && c !== G.player ? G.home[k].filter(r => Next.region(r).some(h => G.owner[h] === c)) : []; if (!G.home[k].length) delete G.home[k]; } for (let c = 0; c < NC(); c++) if (isState(c)) this.ai(c); },
};

/* ---------------------------------------------------------------- joints with the older rules */
OPX.speech = { label: o => `We make the case for ${o.l ? `our goal in ${o.n}` : 'our national ambition'}`, run(o) {
  const V = GOALV.speech, P = G.player, L = o.l ? Lands.all().find(x => x.id === o.l) : G.amb[P]; if (!L) return; const aim = () => (o.l ? Lands.aim(L) : L), a = Backing.share(P, aim()); L.say = Math.min(V.most, (L.say || 0) + V.adds); Backing._m = null; const b = Backing.share(P, aim());
  Res.done('Our speeches for the goal', null, null, 't', { l: [Tell.row('Votes behind it', perc(a), perc(b), Math.sign(b - a))], note: Math.abs(b - a) < 0.005 ? 'No party changed its mind yet, but they listen.' : 'It fades by itself when we fall silent.', go: ['events', 'Our place in the world'] });
} };
(function () {
  Ambition.fromData = Ambition.setup;
  // the land an ambition is about
  Ambition.hexes = (c, a) => { const nat = natCul(c); switch (a.k) { case 'land': return a.rr.flatMap(r => Next.region(r)); case 'kin': return M.playable.filter(h => a.t.includes(M.country[h]) && M.cul1[h] === nat && M.csh[h] >= 50); case 'union': return Found.get(a.id).needs.filter(n => cidx(n[0]) !== c).flatMap(n => Found.hexes(n)); case 'free': return M.playable.filter(h => M.country[h] === c); default: return M.playable.filter(h => a.t.includes(M.country[h])); } };
  const calc = Ambition.calc, targets = Ambition.targets;
  Ambition.calc = function (c) { const a = G.amb && G.amb[c]; if (!a || !G.ec[c]) return 0; if (a.k === 'union') return Math.min(((G.found || {})[c] || {}).id === a.id ? 1 : 0.99, Found.share(c, Found.get(a.id))); if (a.k === 'top') return Math.min(1, (a.days || 0) / 730); if (a.k === 'conquest') { const to = a.w * M.playable.length; return within((ctrlHexes(c).length - a.c0) / Math.max(1, to - a.c0), 0, 1); } return calc.call(this, c); };
  // goals of our own on foreign land worry its owner as an ambition does
  Ambition.targets = function (c) { const l = targets.call(this, c); if (c !== G.player || !G.lands) return l; for (const L of G.lands) if (L.src === 'own' && !L.st && L.t !== c && !l.includes(L.t)) l.push(L.t); return l; };
  Ambition.monthly = function () {
    this.ensure(); const P = G.player; Backing.monthly(); Side.monthly(); HomeRule.monthly();
    for (const k in G.amb) { const c = +k; if (!isState(c) || M.countries[c].hexes <= 0) continue; if (c !== P && (c + Math.floor(G.day / 30)) % 6 !== 0) continue; Path.tick(c); if (c !== P) { Next.ai(c); Unite.ai(c); Found.ai(c); } }
    // nationalists grow restless if years pass with nothing done
    const a = G.amb[P]; if (a && !a.done && ['kin', 'take', 'land', 'free', 'restore', 'dominate'].includes(a.k) && G.day - (a.d || 0) > 730 && this.progress(P) < 0.05 && !G.dip.claims.some(x => x.c === P) && !enemiesOf(P).length && rnd() < 0.1) { grp(P, 5, -2); if (rnd() < 0.3) UI.notify('Nationalists ask why the government has given up on our national ambition', 'info'); }
  };
  const tick = Goals.tick; Goals.tick = function () { tick.call(this); Path.ask(); if (G.day % 3 === 0 && G.amb) { Path.tick(G.player); Lands.tick(); } };
  const speed = Pol.claimSpeed; Pol.claimSpeed = function (c, cl) { return speed.call(this, c, cl) * Backing.claims(c, cl.t); };
  const wish = Causes.wish; Causes.wish = function (c, t) { const L = wish.call(this, c, t); if (L && L.some(x => x[0] === 'Its national ambition')) L.push(...Side.wish(c, t)); return L; };
  const declare = Pol.declare; Pol.declare = function (a, b, ...r) { const v = a === G.player ? Backing.war(a, b) : 0, x = declare.call(this, a, b, ...r); if (v && atWar(a, b)) G.so[a].warSup = within(G.so[a].warSup + v, 0, 100); return x; };
  const lead = Nation.lead; Nation.lead = function (c) { lead.call(this, c); G.lands = []; };
  const clear = Nation.clear; Nation.clear = function (c) { clear.call(this, c); for (const k in G.dip.side || {}) if ((+k >> 8) === c || (+k & 255) === c) delete G.dip.side[k]; if (G.lands) G.lands = G.lands.filter(L => L.t !== c || L.st || L.src === 'own'); };
})();

/* 5.10: one long goal instead of two. Whoever had chosen Conquer, Lead a bloc or Top economy as the aim beside the ambition is asked once which of them it shall be */
saveStep('oneGoal', () => { const o = G.aim; delete G.aim; const a = G.amb && G.amb[G.player]; G.ambAsk = a && !a.done && o && !o.won && ['conquest', 'bloc', 'economy'].includes(o.k) ? null : G.day; if (G.ambAsk == null) delete a.pick; });
