/* Europe 2026: stories and news (version 3.4). A story is a set of cards in data/stories.json that belong together. A card comes when it has causes,
   it knows what the country chose before, and it only goes to countries that it concerns. Below: big news that we can answer, and the monthly Gazette. */
'use strict';

let STORYV, STORIES; fromData(({ stories: S }) => { STORYV = S.chance; STORIES = S.stories; });

/* ---------------------------------------------------------------- what an option does when it names other countries. who: the partner of the card */
const Does = {
  many(c, k, who) { const l = []; for (let x = 0; x < NC(); x++) if (x !== c && isState(x) && (k === 'who' ? x === who : k === 'neighbours' ? Pol.neighbours(c).includes(x) : tagged(x, k))) l.push(x); return l; },
  GROUP: { neighbours: 'our neighbours', euro: 'other countries with the euro', exEU: 'the old members of the union', exNATO: 'the old allies' },
  power(c) { let b = -1, v = -1; for (let k = 0; k < NC(); k++) if (k !== c && isState(k) && Pol.rel(c, k) > 0 && Causes.power(k) > v) { v = Causes.power(k); b = k; } return b; },
  DO: {
    rel: [(c, v, w) => { for (const [k, n] of v) for (const x of Does.many(c, k, w)) Pol.addRel(c, x, n); }, (v, c, w) => v.map(([k, n]) => `relations with ${k === 'who' ? cname(w) : Does.GROUP[k] || k} ${signed1(n)}`).join(', ')],
    relPower: [(c, v) => { const k = Does.power(c); if (k >= 0) Pol.addRel(c, k, v); }, (v, c) => { const k = Does.power(c); return k < 0 ? '' : `relations with ${cname(k)} ${signed1(v)}`; }],
    rateFloor: [(c, v) => Tell.rate(c, Math.max(G.ec[c].rate, v)), (v, c) => `our interest rate is at least ${v}% (now ${G.ec[c].rate.toFixed(1)}%)`],
    checks: [(c, v) => { const b = borderHexes(landLists('owner'), c), t = Soc.unrestWay(c, b).target; G.ec[c].bchk = G.day + v; Tell.say(c, [], [Tell.at(`until ${dateStr(G.day + v)}`, { k: 'unrest', n: 'Unrest target, borders', from: t, to: Soc.unrestWay(c, b).target })]); }, v => `less unrest along our borders for ${Math.round(v / 365)} years`],
    upkeep: [(c, v) => { G.ec[c].base = v; }, v => `it holds for ${v / 12} years and costs 0.1% of output a year`],
    ally: [(c, v, w) => { if (Pol.allied(c, w) || atWar(c, w)) return; G.dip.allies.push([c, w]); Tell.treaty(c, w, 'Alliance'); Pass.dirty(); }, (v, c, w) => `an alliance with ${cname(w)}. ${Pol.pactWar(w)}`.trim()],
    trade: [(c, v, w) => { if (!Pol.hasTrade(c, w)) { G.dip.trade.push([c, w]); Tell.treaty(c, w, 'Trade'); } }, (v, c, w) => `a trade agreement with ${cname(w)}`],
    guarantee: [(c, v, w) => { if (!G.dip.guar.some(x => x[0] === w && x[1] === c)) G.dip.guar.push([w, c]); }, (v, c, w) => `${cname(w)} promises to protect us`],
    union: [(c, v, w) => { const id = G.dip.blocs.reduce((m, b) => Math.max(m, b.id), 0) + 1; G.dip.blocs.push({ id, name: `${hexName(homeCap(c))} Economic Union`, kind: 'union', members: [c, w] }); Pol.markPartners(); News.tell('pact', [c, w], `${cname(c)} and ${cname(w)} found an economic union`, M.countries[c].cap, { quiet: c === G.player }); }, (v, c, w) => `an economic union with ${cname(w)}, led by us`],
    budget: [(c, v) => { for (const k in v) Tell.bud(c, k, v[k]); }, v => Object.keys(v).map(k => `${Tell.BUD[k].toLowerCase()} ${signed1(v[k], '% of output a year')}`).join(', ')],
    favour: [(c, v, w) => Fav.add(c, w, v), (v, c, w) => `${cname(w)} owes us ${v} favours`],
  },
  run(c, d, who) { Gift.run(c, d); for (const k in d) if (this.DO[k]) this.DO[k][0](c, d[k], who); },
  text(c, d, who) { const s = [Gift.text(d), ...Object.keys(d).filter(k => this.DO[k]).map(k => this.DO[k][1](d[k], c, who))].filter(Boolean).join(', '); return s ? s[0].toUpperCase() + s.slice(1) + (/[.]$/.test(s) ? '' : '.') : ''; },
};

/* ---------------------------------------------------------------- stories. G.tale[c][story] = { card: { o: option, d: day, w: partner } } */
const Tale = {
  mem(c, s) { const t = G.tale || (G.tale = {}), m = t[c] || (t[c] = {}); return m[s] || (m[s] = {}); },
  story: id => STORIES.find(s => s.id === id),
  // "gates" is a card of the same story, "borders:gates" one of another
  was(c, s, name) { const [a, b] = name.includes(':') ? name.split(':') : [s, name]; return ((((G.tale || {})[c] || {})[a]) || {})[b]; },
  NUM: { debt: c => 100 * G.ec[c].debt / G.ec[c].gdp, inflation: c => G.ec[c].infl, unemployment: c => G.ec[c].unemp, legitimacy: c => G.pol[c].legit, stability: c => G.so[c].stab, tension: () => G.dip.tension },
  num(c, k) { return this.NUM[k] ? this.NUM[k](c) : G.so[c].grp[GRPKEY.indexOf(k)]; },
  // one condition of the data
  ok(c, s, who, [k, a, b]) {
    switch (k) {
      case 'is': return tagged(c, a); case 'isnot': return !tagged(c, a); case 'did': return (this.was(c, s, a) || {}).o === b; case 'done': return !!this.was(c, s, a); case '>': return this.num(c, a) > b; case '<': return this.num(c, a) < b;
      case 'partner': return who >= 0; case 'allied': return who >= 0 && Pol.allied(c, who); case 'noally': return !Array.from({ length: NC() }, (_, x) => x).some(x => x !== c && isState(x) && Pol.allied(c, x)); case 'nobloc': return !G.dip.blocs.some(B => B.kind === 'union' && B.members.includes(c)); case 'peace': return !enemiesOf(c).length; case 'war': return !!enemiesOf(c).length; case 'fear': return !!Causes.fear(c);
    } return false;
  },
  partner(c, s, card) { if (card.keep) return (this.was(c, s, card.keep) || {}).w ?? -1; if (!card.partner) return -1; let b = -1, r = 15; for (const k of Does.many(c, card.partner)) if (!atWar(c, k) && !(card.notAlly && Pol.allied(c, k)) && Pol.rel(c, k) > r) { r = Pol.rel(c, k); b = k; } return b; },
  words(c, t, who) { return t.replace(/\{who\}/g, who >= 0 ? cname(who) : 'a neighbour').replace(/\{capital\}/g, hexName(M.countries[c].cap)); },
  // why a card comes now: [[text, points]], or null when it cannot come
  why(c, S, card) {
    const m = this.mem(c, S.id); if (m[card.id]) return null; if (card.old && G.ev && ((G.ev.cd[card.old + ':' + c] ?? -1) > G.day)) return null; if (card.from && G.day < card.from) return null;
    if (card.after) { let d = 0; for (const n of card.needs || []) if (n[0] === 'did' || n[0] === 'done') d = Math.max(d, (this.was(c, S.id, n[1]) || { d: 1e9 }).d); if (G.day < d + card.after) return null; }
    const who = this.partner(c, S.id, card); if (!(card.needs || []).every(n => this.ok(c, S.id, who, n))) return null; const L = card.why.filter(w => !w[2] || this.ok(c, S.id, who, w[2])).map(([t, v]) => [this.words(c, t, who), v]); return { L, who, s: Causes.sum(L) };
  },
  list(c) { const l = []; for (const S of STORIES) if (tagged(c, S.who)) for (const card of S.cards) { const w = this.why(c, S, card); if (w && w.s > 0) l.push({ S, card, ...w }); } return l; },
  choose(c, s, id, i, who) { const S = this.story(s), card = S && S.cards.find(x => x.id === id); if (!card || this.mem(c, s)[id]) return; const o = card.options[i]; this.mem(c, s)[id] = { o: o.id, d: G.day, w: who }; Does.run(c, o.does, who); },
  card(c, x) {
    const { S, card, who, L } = x, m = this.mem(c, S.id), before = Object.entries(m).sort((a, b) => b[1].d - a[1].d)[0], b = before && S.cards.find(k => k.id === before[0]), o = b && b.options.find(q => q.id === before[1].o);
    UI.eventCard({ kind: card.kind, title: this.words(c, card.title, who), text: this.words(c, card.text, who), hex: M.countries[c].cap, list: [[S.name, `Why now: ${L.map(l => lowFirst(l[0])).join(', ')}.`, o ? `Before, on ${dateStr(before[1].d)}: ${lowFirst(this.words(c, o.label, before[1].w))}.` : '']],
      options: card.options.map((q, i) => ({ label: this.words(c, q.label, who), effect: Does.text(c, q.does, who), fn: deed('tale', S.id, card.id, i, who) })) });
  },
  // every five days: the more speaks for a card, the sooner it comes. A cabinet that has just decided something else has less time
  tick() {
    const c = G.player; if (G.day % 5 || G.over || !isState(c)) return; const l = this.list(c); if (!l.length) return; const since = G.day - (G.taleDay ?? -999), rest = since < STORYV.restDays ? STORYV.rest * (1 - since / STORYV.restDays) : 0;
    for (const x of l.sort((a, b) => b.s - a.s)) if (rnd() < Math.max(0, x.s - rest) / STORYV.scale) { G.taleDay = G.day; if (G.ev) G.ev.next = Math.max(G.ev.next, G.day + 8); this.card(c, x); return; }
  },
  // the same stories go on in other countries
  monthly() { for (let c = 0; c < NC(); c++) { if (c === G.player || !isState(c) || rnd() > STORYV.other) continue; const l = this.list(c); if (!l.length) continue; const x = l[Math.floor(rnd() * l.length)], i = Math.floor(rnd() * Math.min(2, x.card.options.length)), o = x.card.options[i]; this.choose(c, x.S.id, x.card.id, i, x.who); if (Pol.neighbours(G.player).includes(c)) logMsg(`${cname(c)}: ${this.words(c, x.card.title, x.who)}. It decides: ${lowFirst(this.words(c, o.label, x.who))}`, 'info', M.countries[c].cap); } },
};

/* ---------------------------------------------------------------- what we say to the news. it: { kind, cs: [a, b], t, h, d } */
const React = {
  can(it) {
    const P = G.player, [a, b] = it.cs || []; if (a == null || it.cs.includes(P) || !isState(a)) return []; const b2 = b != null && isState(b) ? b : -1;
    return (GOALV.answers[it.kind] || []).filter(k => { const R = GOALV.reactions[k]; if (/\{b\}/.test(R.label) && b2 < 0) return false; if (atWar(P, a) && (R.a > 0)) return false; if (R.recog && G.dip.recog.some(x => x[0] === P && x[1] === a)) return false; return true; });
  },
  label: (k, it) => GOALV.reactions[k].label.replace('{a}', cname(it.cs[0])).replace('{b}', it.cs[1] != null ? cname(it.cs[1]) : ''),
  effect(k, it) { const R = GOALV.reactions[k], [a, b] = it.cs, l = []; if (R.a) l.push(`${cname(a)} ${signed1(R.a)}`); if (R.b && b != null && isState(b)) l.push(`${cname(b)} ${signed1(R.b)}`); const g = Gift.text({ groups: R.groups }); return `Relations: ${l.join(', ')}.${R.foesOfA ? ` Their enemies like us more.` : ''}${R.cost ? ` Costs ${money(G.ec[G.player].gdp * R.cost)}${R.favours ? ', and they owe us a favour' : ''}.` : ''}${R.groups ? ` ${g}.` : ''}`; },
  run(k, it) {
    const R = GOALV.reactions[k], P = G.player, [a, b] = it.cs, V = b != null && isState(b) ? b : -1, why = R.label.replace(/ ?\{.\}/g, ''); if (!isState(a)) return; if (R.a) Pol.addRel(P, a, R.a, 0, why); if (R.b && V >= 0) Pol.addRel(P, V, R.b, 0, why);
    for (let x = 0; x < NC(); x++) { if (x === P || x === a || x === V || !isState(x)) continue; if (R.foesOfA && (atWar(x, a) || Pol.rel(x, a) < -40)) Pol.addRel(P, x, R.foesOfA); if (R.friendsOfB && V >= 0 && Pol.rel(x, V) > 50) Pol.addRel(P, x, R.friendsOfB); }
    if (R.groups) Gift.run(P, { groups: R.groups }); if (R.cost) { const to = V >= 0 && R.b > 0 && /\{b\}/.test(R.label) ? V : a, m = G.ec[P].gdp * R.cost; G.ec[P].debt += m; G.ec[to].debt -= m; if (R.favours) Fav.add(P, to, R.favours); } if (R.recog) G.dip.recog.push([P, a]);
  },
  options(it) { return this.can(it).map(k => ({ label: this.label(k, it), effect: this.effect(k, it), fn: deed('react', k, { kind: it.kind, cs: it.cs }) })); },
};

/* ---------------------------------------------------------------- the Gazette: on the 1st the four to six biggest stories of the month. G.gaz = { q: this month, n, d, l: the issue, seen } */
const Gazette = {
  load() { return G.gaz || (G.gaz = { q: [], n: 0, d: 0, l: [], seen: 1 }); },
  hear(kind, cs, t, h, s) { if (!NEWS[kind]) return; const z = this.load(), near = News.how(cs); z.q.push({ kind, cs: cs.slice(0, 2), t, h: h ?? -1, d: G.day, s: s + (near === 'ours' ? 1.5 : near === 'near' ? 0.7 : 0) }); if (z.q.length > 60) { z.q.sort((a, b) => b.s - a.s); z.q.length = 45; } },
  // when little happened, the paper writes about the state of Europe
  filler() {
    const P = G.player, l = [], put = (kind, t, c, s) => l.push({ kind, cs: c == null ? [] : [c], t, h: c == null ? -1 : M.countries[c].cap, d: G.day, s, quiet: 1 }), st = Array.from({ length: NC() }, (_, c) => c).filter(c => isState(c) && !M.countries[c].dyn), by = f => st.reduce((b, c) => (b < 0 || f(c) > f(b) ? c : b), -1);
    const g = by(c => G.ec[c].growth ?? -99); if (g >= 0 && G.ec[g].growth > 0) put('money', `${cname(g)} grows faster than all others: ${G.ec[g].growth.toFixed(1)}% a year`, g, 0.6); const u = by(c => { const o = ownHexes(c); return o.reduce((s, h) => s + G.unrest[h], 0) / (o.length || 1); }); if (u >= 0) put('uprising', `No country is as restless as ${cname(u)}: its government rules with a stability of ${Math.round(G.so[u].stab)}`, u, 0.5);
    const i = by(c => G.ec[c].infl); if (i >= 0) put('money', `Prices in ${cname(i)} rise by ${G.ec[i].infl.toFixed(1)}% a year, more than anywhere else`, i, 0.55); const T = Math.round(G.dip.tension); put('mood', T > 65 ? `Europe holds its breath: tension stands at ${T} of 100` : T < 35 ? `Quiet days in Europe: tension stands at ${T} of 100` : `Tension in Europe stands at ${T} of 100`, null, 0.4);
    if (G.rank && G.rank[P]) put('mood', `${cname(P)} holds place ${G.rank[P]} among the powers of Europe`, P, 0.45); return l;
  },
  issue() {
    const z = this.load(), V = GOALV.gazette, out = [], seen = {}; for (const x of z.q.sort((a, b) => b.s - a.s)) { const key = x.kind + (x.cs[0] ?? ''), n = seen[x.kind] = (seen[x.kind] || 0) + 1; if (n > 2 || seen[key]) continue; if (out.length < V.most && (x.s >= 1.2 || out.length < V.least)) { seen[key] = 1; out.push(x); } }
    for (const x of this.filler().sort((a, b) => b.s - a.s)) if (out.length < V.least) out.push(x); z.q = []; z.n++; z.d = G.day; z.seen = 0; z.l = out; logMsg(`${V.name}, issue ${z.n}: ${out[0].t}`, 'info', out[0].h); UI.opsChanged = true;
  },
  react(i, k) { const x = this.load().l[i]; if (!x || x.re || !React.can(x).includes(k)) return false; x.re = k; React.run(k, x); return true; },
};

(function () {
  Object.assign(NEWS, { union: { s: 3.5, near: 'card', far: 'msg' }, side: { s: 1.5, near: 'msg', far: 'log' }, ambition: { s: 2.2, near: 'msg', far: 'log' } }); NEWS.war.near = 'card'; NEWS.born.near = 'card';
  const tell = News.tell; News.tell = function (kind, cs, t, h = -1, o = {}) { Gazette.hear(kind, cs, t, h, o.s ?? (NEWS[kind] || { s: 1 }).s); const n = G.news.q.length, r = tell.call(this, kind, cs, t, h, o); if (G.news.q.length > n) G.news.q[n].it = { kind, cs: cs.slice(0, 2) }; return r; };
  // a card about others has our possible answers on it
  const card = News.card; News.card = function (c, t, h, k, it) { const l = it ? React.options(it) : []; if (!l.length) return card.call(this, c, t, h, k, it); UI.eventCard({ kind: k === 'info' ? 'war' : k, gaz: c.news ? it.kind : undefined, title: c.title, text: c.text ?? t, hex: h, options: [...l, { label: 'Say nothing', effect: c.effect || 'Nobody expects us to speak.', fn: () => { } }] }); };
  const st = Story.tick; Story.tick = function () { st.call(this); Tale.tick(); };
  onDay(1, () => { if (G.dip && G.news && G.so) Gazette.issue(); }); onDay(13, () => { if (G.so && G.dip) Tale.monthly(); });
  const lead = Nation.lead; Nation.lead = function (c) { lead.call(this, c); if (G.taleDay) G.taleDay = G.day; };
})();
