/* Europe 2026 — results of actions: the numbers before, the numbers after, what is expected, and the report at the end.
   This file has the numbers and the memory (G.res). How it looks on the screen: ui5.js. */
'use strict';

const GSHORT = ['Army', 'Business', 'Workers', 'Farmers', 'Religious', 'Nationalists', 'Urban', 'Minorities'];
// "−$41 to −$48 bn": both numbers in the unit of the larger one, the unit stands once
function moneyPair(a, b, sign) {
  const m = Math.max(Math.abs(a), Math.abs(b)), [q, u, dec] = m >= 1000 ? [1000, ' tn', 2] : m >= 100 || m >= 10 && Math.abs(a - b) >= 10 ? [1, ' bn', 0] : m >= 1 ? [1, ' bn', 1] : [0.001, ' m', 0];
  // one more digit when both would look the same
  const f = (v, d) => (v < 0 && +Math.abs(v / q).toFixed(d) ? '−' : sign ? '+' : '') + '$' + Math.abs(v / q).toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });
  let d = dec; while (d < 3 && a !== b && f(a, d) === f(b, d)) d++; return [f(a, d), f(b, d) + u];
}
const menTxt = v => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'k' : Math.round(v).toLocaleString('en');
// "1.69M to 1.65M", and thousands when both would look the same
const menPair = (a, b) => (a !== b && menTxt(a) === menTxt(b) && b >= 1e4 ? [a, b].map(v => Math.round(v / 1e3).toLocaleString('en') + 'k') : [menTxt(a), menTxt(b)]);
// "Greece, Cyprus and 3 more": a list in words, at most so many by name
const listTxt = (l, most = 3) => { const a = l.length > most ? [...l.slice(0, most), `${l.length - most} more`] : l; return a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`; };
const signed = v => { const r = Math.round(v); return r < 0 ? '−' + -r : String(r); };
const oneDec = v => (v < 0 && +v.toFixed(1) ? '−' : '') + Math.abs(v).toFixed(1) + '%';
// Every number a result can show. n: its name. up: 1 when more is good for us, -1 when less is, 0 for a choice; '+' : more is good, less is only a price.
// step: the smallest change worth showing (the shown number must differ and at least half a step must be real). f: how it is written.
// big: what counts as one step when the rows are put in order, if not step. go: [page, section] where the number lives
const NUM = {
  budget: { n: 'Budget a year', up: 1, step: () => G.ec[G.player].gdp * 0.001, pair: (a, b) => moneyPair(a, b, true), go: ['economy', 'Overview'] },
  cost: { n: 'Cost', up: 0, step: () => 0.0005, pair: (a, b) => ['', money(b)], one: 1, go: ['economy', 'Overview'] },
  back: { n: 'Money in', up: 1, step: () => 0.0005, pair: (a, b) => ['', money(b)], one: 1, go: ['economy', 'Overview'] },
  men: { n: 'Reserves', up: '+', step: () => 1000, pair: menPair, go: ['military', 'Forces'] },
  stab: { n: 'Stability', up: 1, step: () => 1, f: signed, go: ['society', 'Stability'] },
  legit: { n: 'Legitimacy', up: 1, step: () => 1, f: signed, go: ['society', 'Government'] },
  warSup: { n: 'War support', up: 1, step: () => 1, f: signed, go: ['society', 'Stability'] },
  govs: { n: 'Governing parties', up: 1, step: () => 0.5, f: oneDec, go: ['society', 'Parties'] },
  party: { n: 'Votes', up: 0, step: () => 0.5, f: oneDec, go: ['society', 'Parties'] },
  rel: { n: 'Relations', up: 1, step: () => 1, f: signed, go: ['diplomacy', 'Countries'] },
  relN: { n: 'Relations', up: 1, step: () => 1, f: signed, go: ['diplomacy', 'Countries'] },
  tension: { n: 'World tension', up: -1, step: () => 1, f: signed, go: ['diplomacy', ''] },
  gdp: { n: 'Output', up: 1, step: () => G.ec[G.player].gdp * 0.001, pair: (a, b) => moneyPair(a, b), go: ['economy', 'Overview'] },
  out: { n: 'Output there', up: 1, step: a => a * 0.01, pair: (a, b) => moneyPair(a, b), go: ['economy', 'Overview'] },
  growth: { n: 'Growth trend', up: 1, step: () => 0.1, f: oneDec, go: ['economy', 'Overview'] },
  infl: { n: 'Inflation', up: -1, step: () => 0.1, big: 0.3, f: oneDec, go: ['economy', 'Overview'] },
  unemp: { n: 'Unemployment', up: -1, step: () => 0.1, big: 0.4, f: oneDec, go: ['economy', 'Industry and jobs'] },
  debt: { n: 'Debt', up: -1, step: () => 1, f: v => signed(v) + '%', go: ['economy', 'Overview'] },
  equip: { n: 'Equipment', up: 1, step: () => 0.01, f: v => Math.round(v * 100) + '%', go: ['economy', 'Overview'] },
  research: { n: 'Research a month', up: 1, step: () => 1, f: v => String(Math.round(v)), go: ['economy', 'Research'] },
  train: { n: 'Training speed', up: 1, step: () => 0.05, f: v => '×' + v.toFixed(2), go: ['military', 'Training'] },
  unrest: { n: 'Unrest, average', up: -1, step: () => 1, f: signed, go: ['society', 'Most restless regions'] },
  integ: { n: 'Integration there', up: 1, step: () => 1, f: v => signed(v) + '%', go: ['society', 'Most restless regions'] },
  cul: { n: 'Our culture there', up: 1, step: () => 1, f: v => signed(v) + '%', go: ['society', 'Most restless regions'] },
  def: { n: 'Defence there', up: 1, step: () => 0.1, f: v => '×' + v.toFixed(1), go: ['economy', 'Overview'] },
  brigades: { n: 'Brigades', up: 1, step: () => 1, f: signed, go: ['military', 'Forces'] },
  energy: { n: 'Energy, units', up: 1, step: () => 1, f: signed, go: ['economy', 'Trade'] },
  dmg: { n: 'Damage', up: -1, step: () => 1, f: v => signed(v) + '%', go: ['economy', 'Overview'] },
  rp: { n: 'Research points', up: 1, step: () => 5, big: 40, f: signed, go: ['economy', 'Research'] },
  full: { n: 'Brigades, men', up: 1, step: () => 0.01, f: v => Math.round(v * 100) + '%', go: ['military', 'Forces'] },
  allies: { n: 'Allies', up: 1, step: () => 1, f: signed, go: ['diplomacy', 'Blocs'] },
  trades: { n: 'Trade deals', up: 1, step: () => 1, f: signed, go: ['economy', 'Trade'] },
  claims: { n: 'Our claims', up: 0, step: () => 1, f: signed, go: ['diplomacy', 'Your claims'] },
  org: { n: 'Organisation', up: 1, step: () => 0.01, f: v => Math.round(v * 100) + '%', go: ['military', 'Where your brigades are'] },
  exp: { n: 'Experience', up: 1, step: () => 0.01, f: v => Math.round(v * 100) + '%', go: ['military', 'Forces'] },
  armies: { n: 'Armies', up: 0, step: () => 1, f: signed, go: ['military', 'Armies'] },
  hexes: { n: 'Our land, hexes', up: 1, step: () => 1, f: signed, go: ['events', 'Our place in the world'] },
  pop: { n: 'People', up: 1, step: () => 1000, f: menTxt, go: ['events', 'Our place in the world'] },
  wars: { n: 'Wars', up: -1, step: () => 1, f: signed, go: ['diplomacy', 'Your wars'] },
  net: { n: 'Our network there', up: '+', step: () => 1, f: signed, go: ['diplomacy', 'Espionage'] },
  agents: { n: 'Agents there', up: 0, step: () => 1, f: signed, go: ['diplomacy', 'Espionage'] },
  free: { n: 'Agents free', up: 0, step: () => 1, f: signed, go: ['diplomacy', 'Espionage'] },
  infl2: { n: 'Influence there', up: 1, step: () => 1, f: signed, go: ['diplomacy', 'Countries'] },
  probe: { n: 'Investigation', up: 1, step: () => 1, f: v => signed(v) + '%', go: ['diplomacy', 'Espionage'] },
};
GSHORT.forEach((n, k) => { NUM['g' + k] = { n, up: 1, step: () => 1, f: signed, go: ['society', 'Interest groups'] }; });
const num = k => NUM[k] || NUM[k.split(':')[0]] || { n: k, up: 0, step: () => 0, f: v => String(v), go: ['events', 'Results'] };

const Res = {
  KEEP: 40, OLD: 730,   // finished results kept, and for how many days
  load() { if (!G.res) G.res = { run: [], done: [] }; },
  // the budget of a year as it is now, not as it was on the 1st: a slider or aid counts at once
  budget(c = G.player, now = G.ec[c]) { const e = { ...now, aidIn: 0, aidOut: 0 }; for (const a of G.dip.aid) { if (a.f === c) e.aidOut += a.amt; if (a.t === c) e.aidIn += a.amt; } return Econ.budget(c, e); },
  // output of these hexes in $bn a year by the rule of the monthly round, the same number for the hex card, the buttons and the results
  out(hs) { return Econ.placeOut(hs); },
  place(at) { return at.h != null ? [at.h] : at.r != null || at.d != null ? ownHexes(G.player).filter(h => (at.r != null ? M.region[h] === at.r : M.district[h] === at.d)) : []; },
  // our numbers now. at: { c: a country, h: a hex, r: a region, d: a district, p: a party there } adds the numbers of that place
  snap(at = {}) {
    const P = G.player, e = G.ec[P], so = G.so[P], p = G.pol[P]; if (!e || !so || !p) return {};
    let brig = 0, org = 0, exp = 0, full = 0; const two = l => l.reduce((n, x) => n + (x[0] === P || x[1] === P ? 1 : 0), 0); for (const u of G.units) if (u.c === P) { brig++; full += u.men / fullMen(u); org += Math.max(0, u.org) / TYPES[u.t].org; exp += u.exp; }
    const s = { gdp: e.gdp, money: -e.debt, budget: this.budget(P).balance, infl: e.infl, equip: e.equip, research: Econ.researchRate(P), train: trainSpeed(P),
      men: G.cs[P].mp, brigades: brig, org: org / (brig || 1), full: full / (brig || 1), rp: e.rp + (e.rpBank || 0), allies: two(G.dip.allies), trades: two(G.dip.trade), claims: G.dip.claims.filter(x => x.c === P).length, exp: exp / (brig || 1), stab: so.stab, legit: p.legit, warSup: so.warSup, tension: G.dip.tension, armies: G.armies.length, wars: enemiesOf(P).length, probe: Math.min(100, G.dip.mystery.prog[P] || 0),
      govs: p.parties.reduce((a, x) => a + (x.g ? x.s : 0), 0) };
    so.grp.forEach((v, k) => { s['g' + k] = v; });
    const own = ownHexes(P), R = {}, keep = lossMap(), tm = Econ.outMul(P).tourMul; let u = 0, pop = 0, sum = 0; for (const h of own) { const v = G.unrest[h], r = M.region[h]; u += v; pop += G.pop[h]; const o = R[r] || (R[r] = [0, 0, 0, 0, 0]); o[0] += v; o[1]++; o[2] += M.out[h] * Dmg.at(h); o[3] += M.out[h];
      if (G.ctrl[h] === P) { const y = (M.out[h] + M.tour[h] * tm) * G.hm[h] * hexEff(h, P) * hexPeople(h) * (keep ? keep[h] : 1); o[4] += y; sum += y; } }
    s._all = Econ.placeOut(ctrlHexes(P), P); { const f = Econ.placeOut(own, P) / (sum || 1); for (const r in R) R[r][4] *= f; }   // the shares of the regions in what the rule gives for all of them
    s.unrest = u / (own.length || 1); s.hexes = own.length; s.pop = pop;
    // names begin with _: not a number of its own, diff() reads them
    s._r = R; s._n = own.length; s._rel = Array.from({ length: NC() }, (_, c) => (c === P || !G.ec[c] ? 0 : Pol.rel(P, c)));
    s._t = { aim: AIMS[G.aim && G.aim.k] ? AIMS[G.aim.k].n : 'none', law: LAWS[so.law].n.split(' ')[0], regime: REGIMES[Regime.of(P)].n };
    if (at.c != null && at.c !== P) {
      const sp = G.dip.spy[P] || { net: {}, as: {} }; s['rel:' + at.c] = Pol.rel(P, at.c); s.net = sp.net[at.c] || 0; s.agents = (sp.as || {})[at.c] || 0;
      s.free = Pol.agents(P) - Object.values(sp.as || {}).reduce((a, b) => a + b, 0); s.infl2 = Pol.influence(P, at.c);
    }
    if (at.p != null) { const x = (G.pol[at.c ?? P] || { parties: [] }).parties.find(x => x.n === at.p); if (x) s.party = x.s; }
    const hs = this.place(at);
    if (hs.length) { let a = 0, i = 0, c = 0; const nat = natCul(P); for (const h of hs) { a += G.unrest[h]; i += G.integ[h]; c += M.cul1[h] === nat ? M.csh[h] : M.cul2[h] === nat ? 100 - M.csh[h] : 0; } s._there = 1; s.unrest = a / hs.length; s.integ = i / hs.length; s.cul = c / hs.length; s.out = this.out(hs); }
    return s;
  },
  // which numbers are different: [{ k, from, to }]
  diff(a, b) {
    const l = []; if (!a || !b) return l;
    for (const k in b) if (k[0] !== '_' && k !== 'money' && k in a && Math.abs(b[k] - a[k]) > 1e-9) l.push(b._there && k === 'unrest' ? { k, from: a[k], to: b[k], n: 'Unrest there' } : { k, from: a[k], to: b[k] });
    if (a.money != null && b.money != null && Math.abs(b.money - a.money) > 1e-9) l.push(b.money < a.money ? { k: 'cost', to: a.money - b.money } : { k: 'back', to: b.money - a.money });
    // relations: a few countries by name, many as one number
    if (a._rel && b._rel) {
      const ch = b._rel.map((v, c) => [c, a._rel[c], v]).filter(x => x[1] !== undefined && x[1] !== x[2] && !(`rel:${x[0]}` in b));
      if (ch.length > 2) l.push({ k: 'relN', n: `Relations, ${ch.length} countries`, from: ch.reduce((s, x) => s + x[1], 0) / ch.length, to: ch.reduce((s, x) => s + x[2], 0) / ch.length });
      else for (const [c, x, y] of ch) l.push({ k: 'rel:' + c, from: x, to: y });
    }
    // the region where unrest, output or damage changed most says more than the average of the country. _r: [unrest, hexes, damage x size, size, output]
    if (a._r && b._r && !b._there && a._n === b._n) {
      const top = (k, n, f) => { let t = null; for (const r in b._r) if (a._r[r]) { const x = f(a._r[r]), y = f(b._r[r]); if (!t || Math.abs(y - x) > Math.abs(t.to - t.from)) t = { k, n: `${n}, ${M.regions[r].n}`, from: x, to: y, r: +r }; } return t; };
      const u = top('unrest', 'Unrest', x => x[0] / x[1]), o = top('out', 'Output', x => x[4]), d = top('dmg', 'Damage', x => x[2] / (x[3] || 1)), part = x => Math.abs(x.to / (x.from || 1) - 1);
      if (u && Math.abs(u.to - u.from) >= 1 && Math.abs(b.unrest - a.unrest) < 1) l.push(u); if (d && Math.abs(d.to - d.from) > 1e-9) l.push(d);
      if (o && part(o) >= 0.01 && part(o) > 3 * Math.abs(b._all / a._all - 1)) l.push(o);   // what changes everywhere is the output of the country, see Act.sum
    }
    if (a._t && b._t) for (const [k, n] of [['aim', 'Our aim'], ['law', 'Conscription'], ['regime', 'Regime']]) if (a._t[k] !== b._t[k]) l.push({ k: 't:' + k, n, from: a._t[k] === 'none' ? '' : a._t[k], to: b._t[k] });
    return l;
  },
  // Is the change worth a row? The shown number differs, and at least half of its smallest step is real
  shows(x) { if (x.k[0] === 't' && (x.k === 't' || x.k[1] === ':')) return true; const N = num(x.k); if (N.one) return x.to >= N.step(); const [a, b] = this.words(x); return a !== b.replace(/ (tn|bn|m)$/, '') && Math.abs(x.to - x.from) >= N.step(x.from) * 0.5; },
  size(x) { if (typeof x.to !== 'number') return 50; const N = num(x.k); return N.one ? 1e6 : Math.abs(x.to - x.from) / (N.big || N.step(x.from) || 1); },
  // 1: good for us, -1: bad for us, 0: a price or a choice
  side(x) { if (x.g != null) return x.g; const N = num(x.k); if (typeof x.to !== 'number' || (x.from == null && !N.one)) return 0; const up = N.one ? 1 : Math.sign(x.to - x.from); return N.up === '+' ? Math.max(0, up) : up * N.up || 0; },
  // the two numbers in words: [from, to]. Texts stay as they are
  words(x) { if (typeof x.to !== 'number') return [String(x.from ?? ''), String(x.to)]; const N = num(x.k); return N.pair ? N.pair(x.from ?? x.to, x.to).map((s, i) => (i || x.from != null ? s : '')) : [x.from == null ? '' : N.f(x.from), N.f(x.to)]; },
  name(x) { if (x.n) return x.n; const [k, c] = x.k.split(':'); return k === 'rel' && c != null ? 'Relations with ' + cname(+c) : num(x.k).n; },
  short(x) { const [k, c] = x.k.split(':'); return k === 'rel' && c != null ? cname(+c) + ', relations' : k === 'relN' ? String(x.n || '').replace(/^Relations, (\d+).*/, 'Relations with $1') : { budget: 'Budget', govs: 'Government', research: 'Research' }[k] || ''; },
  // The rows in their order: the main number, the payment, then the biggest changes. If something got worse, the worst stands among the first three
  sort(l, main) {
    const r = l.filter(x => x.k === main || this.shows(x)), rank = x => (x.k === main ? 2e9 : x.first ? 1e9 : this.size(x)); r.sort((a, b) => rank(b) - rank(a));
    const bad = r.filter(x => this.side(x) < 0).sort((a, b) => this.size(b) - this.size(a))[0], i = r.indexOf(bad); if (i > 2) { r.splice(i, 1); r.splice(2, 0, bad); }
    return r;
  },
  /* Results come in here.
     title: what was done. before, after: two Res.snap(), or null when o.l has the rows. main: the number it is about ('stab', 'rel:12', 'out').
     o: { l: more rows, w: what comes later [{ t: 'ready on 1 Jun 2027', l: rows }], note: a sentence, h: hex, c: country, bad: true for a failure }
     A row is { k: 'stab', from: 48, to: 52 }. Other words: n. Not a number: { k: 't', n: 'Orders', from: 'none', to: 'offensive', g: 1 | 0 | -1 } */
  done(title, before, after, main, o = {}) { const { l, ...more } = o; return this.keep(Object.assign({ d: G.day, t: title, main, l: [...(l || []), ...this.diff(before, after).filter(x => !(l || []).some(y => y.k === x.k))] }, more)); },
  // slow work begins. key: a name for it ('envoy:12'). o: { main, from, exp: expected value, until: day, h, c, end: title of the report }
  open(key, title, o = {}) { const x = Object.assign({ key, t: title, s: G.day, part: 0 }, o); G.res.run = G.res.run.filter(y => y.key !== key); G.res.run.push(x); return x; },
  find(key) { return G.res.run.find(x => x.key === key); },
  // what the action itself gave this month, so that the report can tell our part from the rest
  give(key, v) { const x = this.find(key); if (x) x.part += v; },
  // Slow work ends, and the report comes: "Defence there ×1.0 to ×1.4. As expected."
  // o: { to: the value now, l: more rows, note: a sentence instead of the comparison (why it stopped), bad: true }. Without a start (an old save) nothing is reported
  close(key, o = {}) {
    const x = this.find(key); if (!x) return null; G.res.run = G.res.run.filter(y => y !== x);
    const to = o.to ?? null, l = to == null || !x.main ? [] : [{ k: x.main, from: x.from, to, n: x.n }];
    return this.keep({ d: G.day, t: o.end || (o.bad ? x.t + ' stopped' : x.end || x.t), main: x.main, l: [...l, ...(o.l || [])], note: o.note ?? this.compare(x, to), h: x.h, c: x.c, exp: x.exp, part: x.part || undefined, bad: o.bad });
  },
  compare(x, to) {
    if (to == null || x.from == null || !x.main) return ''; const N = num(x.main), say = v => this.words({ k: x.main, from: v, to: v })[1], out = [];
    const all = to - x.from, rest = all - x.part, dif = v => (v < 0 ? '−' : '+') + this.words({ k: x.main, from: Math.abs(v), to: Math.abs(v) })[1].replace(/^[+−]/, '');
    if (x.part && Math.abs(rest) >= N.step(x.from)) out.push(`Our part: ${dif(x.part)}, other things ${dif(rest)}.`);
    if (x.exp != null) out.push(Math.abs(to - x.exp) <= Math.max(N.step(x.from), 0.2 * Math.abs(x.exp - x.from)) || say(to) === say(x.exp) ? 'As expected.' : `We expected ${say(x.exp)}.`);
    return out.join(' ');
  },
  keep(x) {
    if (typeof Act !== 'undefined' && Act.on) { Act.on.done.push(x); return x; }   // part of a tap of the player: it goes into the slip of this tap
    if (!x.t) return x;   // without a title it only belongs to a tap
    x.l = this.sort(x.l || [], x.main); if (!x.l.length && !x.w && !x.note) x.note = 'Nothing changed.';
    return this.store(x, true);
  },
  // into the memory, and on the screen
  store(x, report) {
    const r = v => (typeof v === 'number' ? +v.toPrecision(5) : v); x.more = Math.max(0, x.l.length - 6); x.l = x.l.slice(0, 6).map(y => { const z = { ...y, from: r(y.from), to: r(y.to) }; delete z.first; return z; });
    for (const k in x) if (x[k] == null || x[k] === '' || (k === 'more' && !x[k])) delete x[k];
    if (!G.res) this.load(); G.res.done.unshift(x); G.res.done = G.res.done.filter((y, i) => i < this.KEEP && G.day - y.d <= this.OLD); if (G.res.done.includes(x)) G.res.fresh = 1;
    if (report && typeof Slip !== 'undefined') Slip.report(x); return x;
  },
};
