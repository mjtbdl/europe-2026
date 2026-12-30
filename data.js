/* Europe 2026 — the data files. Countries, peoples, rules and the first day are data, not code (feature MAP-9):
   data/countries.json, data/cultures.json, data/rules.json, data/start.json, data/goals.json, data/stories.json. What each word in them means: design/data-files.md.
   A file that needs something from them says so with fromData(d => ...). It is called once, as soon as the files are here and before a game can start. */
'use strict';

const DATA = {};
const _dataUsers = [], DATAFILES = ['countries', 'cultures', 'rules', 'start', 'citynames', 'goals', 'stories', 'influence', 'trade', 'home', 'research'];
function fromData(f) { _dataUsers.push(f); }
let _data = null;
function loadData() { return _data = _data || readData().catch(e => { _data = null; throw e; }); }
async function readData() {
  await Promise.all(DATAFILES.map(async n => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw new Error(`data/${n}.json ${r.status}`); DATA[n] = await r.json(); }));
  for (const f of _dataUsers) f(DATA);
}

// one country of data/countries.json as the game keeps it. m: what the map knows about it: { a3, cap, hexes }
function countryOf(m) {
  const d = DATA.countries[m.a3]; if (!d) throw new Error('no country ' + m.a3 + ' in data/countries.json');
  return { a3: m.a3, n: d.name, col: d.colour, cap: m.cap, pop: d.population, act: d.soldiers, res: d.reserves, hexes: m.hexes, def: d };
}
// its economy and politics on the first day. A part that breaks away starts with a copy of this
function worldOf(a3, needs, cul) {
  const d = DATA.countries[a3], std = DATA.rules.countryDefaults, e = { ...std.economy, ...d.economy }, g = d.government, h = g.handover;
  const pol = { leader: [g.title, g.leader, Math.max(0, d.parties.findIndex(p => p.leads))], next: g.election, parties: d.parties.map(p => ({ n: p.name, f: p.family, s: p.support, g: p.governs ? 1 : 0 })), note: g.note || '' };
  if (h) pol.hand = { on: h.on, lead: h.to, gov: h.parties, title: h.title };
  return { a3, gdp: e.gdp, debt: e.debt, rev: e.revenue, mil: e.military, edu: e.education, deficit: e.deficit, inf: e.inflation, gro: e.growth, rate: e.interest, paid: e.interestPaid ?? e.interest, gov: g.type, term: g.term || std.term, pol, cul, meta: needs,
    leaders: Object.fromEntries(d.parties.filter(p => p.leader != null).map(p => [p.name, p.leader])) };
}
// what the data say about country c. Empty for a country that was born in the game
const NODEF = {};
const defOf = c => (M.countries[c] && M.countries[c].def) || NODEF;
// does the list "is" of a country name this? Such as exEU, straits or flood
const tagged = (c, t) => { const l = defOf(c).is; return !!l && l.includes(t); };
// relations of two countries on the first day: a pair with a number of its own, or the usual one
function firstRelations(f) {
  const R = DATA.start.relations, own = new Map(R.pairs.map(([a, b, v]) => [a < b ? a + b : b + a, v])), n = M.baseCount;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = M.countries[i].a3, b = M.countries[j].a3; let v = own.get(a < b ? a + b : b + a);
    if (v === undefined) { v = R.usual; for (const t in R.both) if (tagged(i, t) && tagged(j, t)) v += R.both[t]; }
    f(i, j, v);
  }
}
