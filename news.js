/* Europe 2026 — big news: one place that hears about everything important and decides how the player learns of it.
   A card stops the clock, a message is one line for some seconds, the rest is a line in the Journal. */
'use strict';

// size: 1 (small) to 5 (the whole of Europe talks about it). near, far: the most it can become when it is not about us
const NEWS = {
  capital: { s: 5, near: 'card', far: 'msg' }, truth: { s: 5, near: 'card', far: 'card' },
  war: { s: 4, near: 'msg', far: 'msg' }, end: { s: 4, near: 'msg', far: 'msg' }, born: { s: 3.5, near: 'msg', far: 'msg' },
  peace: { s: 3, near: 'msg', far: 'log' }, coup: { s: 3, near: 'msg', far: 'log' }, city: { s: 3, near: 'msg', far: 'msg' }, vote: { s: 3, near: 'msg', far: 'log' }, probe: { s: 3, near: 'msg', far: 'msg' },
  join: { s: 2, near: 'msg', far: 'log' }, uprising: { s: 2, near: 'msg', far: 'log' }, default: { s: 2, near: 'msg', far: 'log' }, troops: { s: 2.5, near: 'msg', far: 'log' }, election: { s: 1.5, near: 'msg', far: 'log' }, pact: { s: 1.5, near: 'msg', far: 'log' },
  sanctions: { s: 1, near: 'log', far: 'log' }, treaty: { s: 1, near: 'log', far: 'log' }, battle: { s: 1, near: 'log', far: 'log' },
};
// a reason is told only when it says something: two countries that quarrel have bad relations, everybody knows that
const plainNews = t => t.replace(/\. Reason: (bad relations( with [^.]*)?|an incident)(?=\.|$)/, '');
const News = {
  DAYS: 30, CARDS: 1, MSGS: 4, REST: 10,   // in any 30 days about others: one card and four messages. No card about others in the ten days after another card
  BIG: ['city', 'capital'],                // these go before all other messages and are never dropped
  NEED: [0, 0, 2.5, 3.5],                  // how big news must be for the first, second, third and fourth message, so that there is room left when a war breaks out
  load() { if (!G.news || !G.news.m) G.news = { m: [], c: [], q: [], n: 0 }; },   // m, c: days of the last messages and cards; q: what happened today; n: lines about others that went only to the Journal
  /* kind: see NEWS. countries: everybody it is about. text: one line, who did what and why. hex: the place, for "Show"
     o: { k: 'good' | 'bad' | 'info', the colour; s: another size; card: { title, text } for a card; to: 'log', the most it can become; log: false when the Journal has it already;
     quiet: true when the player gets his own card or message about it }
     About us it is shown at once. About others the day is collected first, then the biggest comes first (daily) */
  tell(kind, countries, text, hex = -1, o = {}) {
    text = plainNews(text); const N = NEWS[kind], how = this.how(countries), col = o.k || 'info'; if (o.log !== false) logMsg(text, col, hex);
    if (how === 'ours') { if (!o.quiet) { if (o.card) this.card(o.card, text, hex, col); else UI.notify(text, col, hex, null, { big: this.BIG.includes(kind) }); } return how; }
    const lv = kind === 'election' && enemiesOf(G.player).length ? 'log' : o.to || N[how]; if (lv === 'log')   // votes abroad do not come between us and our war
      { G.news.n++; return how; }
    G.news.q.push({ s: (o.s ?? N.s) + (how === 'near' ? 0.5 : 0), lv, t: text, h: hex, k: col, card: o.card }); return how;
  },
  // the first part of the line says who did what: it is the title, the rest stands under it
  head(t) { const m = /^(.{8,70}?)(?:: |\. )(?=\S)/.exec(t); return m ? [m[1], t[m[0].length].toUpperCase() + t.slice(m[0].length + 1) + (/[.?!]$/.test(t) ? '' : '.')] : t.length <= 70 ? [t, ''] : ['', t]; },
  card(c, text, hex, k, it) { UI.eventCard({ kind: k === 'info' ? 'war' : k, gaz: c.news && it ? it.kind : undefined, title: c.title, text: c.text ?? text, hex, options: [{ label: 'Continue', effect: c.effect || '', fn: () => { } }] }); },
  own(x) { const [t, text] = this.head(x.t); return { title: t || (x.it && GOALV.gazette.kinds[x.it.kind]) || 'News', text, news: 1 }; },
  // once a day, after everything has happened
  daily() {
    const N = G.news; if (!N.q.length) return; const old = d => d > G.day - this.DAYS; N.m = N.m.filter(old); N.c = N.c.filter(old);
    for (const x of N.q.sort((a, b) => b.s - a.s)) {
      if (x.lv === 'card' && N.c.length < this.CARDS && !(G.lastCard > G.day - this.REST)) { N.c.push(G.day); this.card(x.card || this.own(x), x.t, x.h, x.k, x.it); }
      else if (N.m.length < this.MSGS && x.s >= this.NEED[N.m.length]) { N.m.push(G.day); UI.notify(x.t, x.k, x.h); } else N.n++;
    }
    N.q = [];
  },
  // 'ours': we are part of it. 'near': neighbours, allies, partners in a bloc, enemies, countries we guarantee, claim, or want for our ambition, governments that are our friends, great powers. 'far': the rest
  how(countries) {
    const P = G.player; if (countries.includes(P)) return 'ours'; const d = G.dip, nb = Pol.neighbours(P);
    return countries.some(c => nb.includes(c) || atWar(P, c) || Pol.allied(P, c) || (G.rank && G.rank[c] <= 4) || d.guar.some(g => g[0] === P && g[1] === c) || d.blocs.some(B => B.members.includes(P) && B.members.includes(c)) || d.claims.some(x => (x.c === P && x.t === c) || (x.c === c && x.t === P))
      || (G.client && G.client[c] === P) || (G.amb && Ambition.targets(P).includes(c))) ? 'near' : 'far';
  },
};

// Our land falls to an enemy: one message that names the place, at most one in ten days. The biggest one waits until then: a city, a third
// of a region, the first hex of a district. The seat of government has its own card (peace.js), every city a line in the Journal (flipHex)
const Fallen = {
  REST: 10, CITY: 20000, today: [],
  flip(h, to) { const P = G.player; if (G.owner[h] === P && atWar(P, to) && h !== homeCap(P)) this.today.push(h); },
  daily() {
    const P = G.player, N = G.news, l = this.today.splice(0).filter(h => G.owner[h] === P && G.ctrl[h] !== P); if (!l.length && !N.fall) return;
    const put = x => { if (!N.fall || x[0] > N.fall[0]) N.fall = x; }, fresh = new Set(l), lost = hs => hs.filter(h => G.ctrl[h] !== P);
    for (const h of l) {
      const p = M.placeAt.get(h); if (p && p.p >= this.CITY) put([3 + p.p / 1e7, 'city', h]);
      const R = ownHexes(P).filter(x => M.region[x] === M.region[h]), r = lost(R).length; if (R.length > 2 && r * 3 >= R.length && (r - R.filter(x => fresh.has(x)).length) * 3 < R.length) put([2, 'region', h]);
      const D = Peace.distHexes(M.district[h]).filter(x => G.owner[x] === P); if (lost(D).every(x => fresh.has(x))) put([1, 'district', h]);
    }
    if (!N.fall || G.day - (N.fell ?? -99) < this.REST) return; const [, k, h] = N.fall, by = G.ctrl[h]; N.fall = null; if (by === P || !atWar(P, by)) return; N.fell = G.day;
    const c = cname(by), p = M.placeAt.get(h), of = hs => `${lost(hs).length} of ${hs.length} hexes there are lost`, D = Peace.distHexes(M.district[h]).filter(x => G.owner[x] === P), R = ownHexes(P).filter(x => M.region[x] === M.region[h]);
    const t = k === 'city' ? `${c} takes ${p.n}, a city of ${fmtPop(G.pop[h] || p.p)} people` : k === 'region' ? `${c} holds ${Math.round(100 * lost(R).length / R.length)}% of ${M.regions[M.region[h]].n}: ${of(R)}` : `${c} enters ${hexName(h) === (M.districts[M.district[h]] || {}).n ? `${hexName(h)} district` : hexName(h)}: ${of(D)}`;
    UI.notify(t, 'bad', h, null, { big: k === 'city', ok: () => G.ctrl[h] === by }); if (k !== 'city' || p.p < 100000) logMsg(t, 'bad', h);
  },
};

// Brigades of ours that are destroyed, cut off or break out: one message a day for all of them. The clock stops for surrounded ones,
// at most once in ten days. Each has its own line in the Journal already
const Gone = {
  REST: 10, today: [],   // [what: 'lost' | 'cut' | 'out', text, hex, surrounded, brigade]
  add(k, t, h, round = false, u = null) { if (k === 'lost') this.lost(h, u); this.today.push([k, t, h, round, u]); },
  // one or two lost brigades in a day wait for one line a week for each army. G.news.gone: { d: day of the first, a: { army: [brigades, last place] } }
  WEEK: 7, MANY: 3,
  lost(h, u) { const N = G.news, W = N.gone || (N.gone = { d: G.day, a: {} }), k = (u && u.army) || 0, x = W.a[k] || (W.a[k] = [0, h]); x[0]++; x[1] = h; },
  weekly() {
    const W = G.news.gone; if (!W || G.day - W.d < this.WEEK) return; G.news.gone = null;
    for (const k in W.a) { const [n, h] = W.a[k], a = Army.get(+k), B = `${n} brigade${n > 1 ? 's' : ''}`; UI.notify(a ? `${a.name} lost ${B} in a week, the last one ${atPlace(h)}` : `${B} lost in a week, the last one ${atPlace(h)}`, 'bad', h); }
  },
  daily() {
    this.weekly(); let l = this.today.splice(0); const N = G.news; if (l.filter(x => x[0] === 'lost').length < this.MANY) l = l.filter(x => x[0] !== 'lost'); else N.gone = null; if (!l.length) return; const n = k => l.filter(x => x[0] === k).length, b = n('lost'), c = n('cut'), o = n('out');
    const first = l.find(x => x[0] === 'cut') || l.find(x => x[3]) || l[0], h = first[2], B = v => `${v} brigade${v > 1 ? 's' : ''}`;   // the place to show: brigades that can still be saved
    const t = l.length === 1 ? first[1] : `${[b && `${B(b)} destroyed`, c && `${b ? c : B(c)} cut off`, o && `${b || c ? o : B(o)} broke out`].filter(Boolean).join(', ')} ${atPlace(h)}${l.some(x => hexDist(x[2], h) * STEP > 3) ? ' and elsewhere' : ''}`;
    if (l.some(x => x[3]) && !UI.paused && G.day - (N.stop ?? -99) >= this.REST) { N.stop = G.day; UI.autoPause('encircled', t, h); } else UI.notify(t, 'bad', h, null, { ok: () => l.some(x => x[0] !== 'cut') || l.some(x => G.units.includes(x[4]) && x[4].out) });
  },
};

/* ---------------------------------------------------------------- reports of our own slow work: what it brought, from what to what */
const repRow = (n, from, to, g = 0) => ({ k: 't', n, from: String(from), to: String(to), g });
// a row of words must fit into the slip (205 px): short names, no dates in the value. Men: "we 3.6k, they 940"
const menOf = n => (n >= 9950 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n)));
const lossRow = (we, they) => repRow('Men lost', '', `we ${menOf(we)}, they ${menOf(they)}`, Math.sign(they - we));

// Training: one message a day when several brigades are ready, a single one stands in the Journal, and one report when everything that was ordered is done.
// Brigades lost meanwhile are "other things"
const Drill = {
  today: [],   // [type, hex]
  say(l) { if (l.length > 1) UI.notify(`${l.length} new brigades ready ${atPlace(l[0][1])}${l.some(x => x[1] !== l[0][1]) ? ' and elsewhere' : ''}`, 'good', l[0][1]); else if (l.length) logMsg(`New ${TYPES[l[0][0]].n.toLowerCase()} brigade ready ${atPlace(l[0][1])}`, 'good', l[0][1]); },
  daily() {
    const P = G.player, cs = G.cs[P], q = cs.queue.length, x = Res.find('train'), l = this.today.splice(0); if (q || !x || !x.part) this.say(l); if (!q && !x) return; const n = () => G.units.filter(u => u.c === P).length;
    if (!x) { const b = n(); Res.open('train', 'Training', { main: 'brigades', from: b, exp: b + q, end: 'Training is done', got: {} }); return; }
    x.exp = x.from + x.part + q; if (q) return; if (!x.part) { G.res.run = G.res.run.filter(y => y !== x); return; }
    let upk = 0; for (const t in x.got) upk += x.got[t] * Force.year(P, t).all;
    const kinds = Object.entries(x.got).map(([t, k]) => `${k} ${TYPES[t].n.toLowerCase()}`).join(', ');
    Res.close('train', { to: n(), l: [repRow('New', '', kinds.length < 24 ? kinds : `${x.part}, ${Object.keys(x.got).length} kinds`, 1), repRow('Upkeep a year', '', '+' + money(upk))] });
  },
  ready(t, h) { this.today.push([t, h]); const x = Res.find('train'); if (x) { x.got[t] = (x.got[t] || 0) + 1; x.h = h; Res.give('train', 1); } },
};

// Taken land, by whatever way it came: a report at every quarter of the integration
const Taken = {
  hexes(R) { const P = G.player; return ownHexes(P).filter(h => R.includes(M.region[h]) && M.country[h] !== P); },
  look(hs) { const n = hs.length || 1; return { i: hs.reduce((s, h) => s + G.integ[h], 0) / n, u: hs.reduce((s, h) => s + G.unrest[h], 0) / n, o: Res.out(hs) }; },
  monthly() {
    const P = G.player, L = G.res.run.filter(x => x.land), known = new Set(L.flatMap(x => x.land));
    const R = [...new Set(ownHexes(P).filter(h => M.country[h] !== P && G.integ[h] < 100 && !known.has(M.region[h])).map(h => M.region[h]))];
    if (R.length) { const a = this.look(this.hexes(R)); Res.open('land:' + G.day, 'Integration of ' + this.name(R), { land: R, main: 'integ', from: Math.round(a.i), was: a, at: Math.floor(a.i / 25) * 25 + 25 }); }
    for (const x of L) {
      const hs = this.hexes(x.land); if (!hs.length) { Res.close(x.key, { l: [], to: 0, note: 'We lost the land.', bad: true }); continue; } const b = this.look(hs), a = x.was; if (b.i < x.at - 0.5) continue;
      const nat = natCul(P), plan = hasPlan(P, 'unity'), step = hs.reduce((s, h) => s + (1 + 2 * closeness(M.cul1[h], nat)) * (plan ? 2 : 1), 0) / hs.length, end = b.i >= 99.5, to = Math.min(100, x.at + 25);
      Res.done(`${end ? 'Fully integrated' : 'Integration'}: ${this.name(x.land)}`, null, null, 'integ', { h: hs[0], l: [{ k: 'integ', from: a.i, to: b.i }, { k: 'unrest', n: 'Unrest there', from: a.u, to: b.u }, { k: 'out', from: a.o, to: b.o }], w: end ? null : [{ t: `about ${dateStr(monthOn(Math.ceil((to - b.i) / step)))}`, l: [{ k: 'integ', from: b.i, to }] }], note: plan ? 'The National unity plan brings half of it.' : end ? null : 'The National unity plan would double the speed.' });
      if (end) G.res.run = G.res.run.filter(y => y !== x); else { x.was = b; x.at = to; }
    }
  },
  name(R) { const s = M.regions[R[0]].n; return R.length > 1 ? `${s} and ${R.length - 1} more` : s; },
};

// Our wars, once a week in one report. Attacks of armies under orders stand in it, attacks that the player ordered by hand report one by one
const Week = {
  DAYS: 7, SMALL: 200, KEEP: 4,   // men lost on both sides under which a week without a change stays silent; weekly reports kept in the Journal
  land(P = G.player) { let n = 0; for (const h of ctrlHexes(P)) if (G.owner[h] !== P && atWar(P, G.owner[h])) n++; return n; },
  look() { const P = G.player, W = Will.wars(P); let we = 0, they = 0, bw = 0, bt = 0; const v = {}; for (const w of W) { const a = w.a === P; we += (a ? w.ca : w.cb) || 0; they += (a ? w.cb : w.ca) || 0; bw += (a ? w.kA : w.kB) || 0; bt += (a ? w.kB : w.kA) || 0; const o = Will.foe(w, P); v[o] = Will.of(o); } return { d: G.day, we, they, bw, bt, me: Will.of(P), v }; },   // men and brigades lost since each war began
  start() { return (G.week = { ...this.look(), won: 0, lost: 0, arm: {}, a: [0, 0, 0, 0], foes: Will.wars(G.player).map(w => Will.foe(w, G.player)) }); },   // a: our attacks won and failed, their attacks won and failed. city: a city was won or lost
  flip(from, to, h) { const P = G.player, x = G.week; if (from === P && to !== from) Fallen.flip(h, to); if (x && from !== to && (to === P || from === P)) { if (to === P) x.won++; else x.lost++; const p = M.placeAt.get(h); if (p && p.p >= Fallen.CITY) x.city = 1; } },
  // the enemy that matters: the one with the most brigades within two hexes of our land, or with the largest army when nobody is there.
  // last: the one of the report before, it stays until another one has clearly more
  main(foes, last) {
    const S = new Set(borderHexes(landLists('ctrl'), G.player)), n = {}, all = {}; for (let d = 0; d < 2; d++) for (const h of [...S]) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0) S.add(j); }
    for (const u of G.units) { all[u.c] = (all[u.c] || 0) + 1; if (!u.sail && S.has(u.h)) n[u.c] = (n[u.c] || 0) + 1; }
    const v = foes.some(c => n[c]) ? n : all, top = [...foes].sort((a, b) => (v[b] || 0) - (v[a] || 0))[0]; return foes.includes(last) && (v[last] || 0) >= 0.7 * (v[top] || 0) ? last : top;
  },
  // a battle of ours is over. f: { t: hex, ac, dc, att: our attackers, days, casA, casD, how: 'won' | 'failed' | 'off' | 'left' }
  fight(f) {
    const P = G.player, x = G.week, good = f.how === 'won' || f.how === 'left', i = (f.ac === P ? 0 : 2) + (good ? 0 : 1); if (x && f.how !== 'off') x.a[i]++; if (f.ac !== P) return;
    const A = new Set(f.att.map(u => u.army && G.armies.find(a => a.id === u.army && a.mode !== 'none')).filter(Boolean));
    if (A.size) { for (const a of A) { if (x && f.how !== 'off') { const y = x.arm[a.id] || (x.arm[a.id] = [0, 0]); y[good ? 0 : 1]++; } if (a.st && f.how !== 'off') a.st[good ? 'won' : 'lost']++; } return; }
    const rest = Math.max(0, ...f.att.map(u => Math.ceil((typeOf(u).org * 0.7 - u.org) / 4))), n = f.att.length, days = `after ${f.days} day${f.days > 1 ? 's' : ''}`;
    Res.done(`Attack on ${hexName(f.t)}: ${{ won: 'won', left: 'they left', failed: 'it failed', off: 'broken off' }[f.how]}`, null, null, 't', { h: f.t, bad: !good, l: [good ? repRow('The hex', cname(f.dc), 'ours', 1) : repRow('The hex', '', `stays with ${cname(f.dc)}`, -1), lossRow(f.casA, f.casD)], note: `It was over ${days}.${n && rest > 1 ? ` ${n} brigade${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} rest until about ${dateStr(G.day + rest)}.` : ''}` });
  },
  // what an army of ours does next, in words
  next(a) {
    const wait = AI.waitText(a); if (wait) return wait[0].toLowerCase() + wait.slice(1); if (a.mode === 'front') return a.enemy >= 0 && G.ec[a.enemy] ? `holds the front with ${cname(a.enemy)}` : 'holds the front'; if (a.mode !== 'offensive') return 'has no orders';
    if (a.push) return lowFirst(Push.text(a));
    // the quarter that is closest, a lone brigade on an island does not count
    const l = G.units.filter(u => u.army === a.id && !u.sail).sort((p, q) => hexDist(p.h, a.target) - hexDist(q.h, a.target)), u = l[l.length >> 2], to = nearPlaceName(a.target).replace(/^near /, '');
    if (u && !findPath(u.c, u.h, a.target)) return `finds no way over land to ${to}`;
    return `goes on toward ${to}${u ? `, ${Math.round(hexDist(u.h, a.target) * M.HEX / 10) * 10} km` : ''}`;
  },
  daily() {
    const P = G.player; Will.tellEnd(); Fallen.daily(); if (!Will.atWar(P)) { delete G.week; return; } const x = G.week; if (!x) { this.start(); return; } if (G.day - x.d < this.DAYS) return;
    const b = this.look(), foes = Object.keys(b.v).map(Number), f = this.main(foes, x.f), we = Math.max(0, b.we - x.we), they = Math.max(0, b.they - x.they), gone = Math.max(0, b.bw - (x.bw ?? b.bw)), beaten = Math.max(0, b.bt - (x.bt ?? b.bt)), was = x.v[f] ?? b.v[f], y = x;
    const big = !!y.city || foes.some(c => !(y.foes || foes).includes(c)); this.start(); G.week.f = f; if (!big && !y.won && !y.lost && we + they < this.SMALL && Math.abs(b.me - y.me) < 5 && Math.abs(b.v[f] - was) < 5) return;
    const l = [repRow('Hexes won and lost', '', `${y.won} and ${y.lost}`, Math.sign(y.won - y.lost)), lossRow(we, they), repRow('Our will to fight', Math.round(y.me), Math.round(b.me), Math.sign(Math.round(b.me) - Math.round(y.me))), repRow(`Will of ${cname(f)}`, Math.round(was), Math.round(b.v[f]), Math.sign(Math.round(was) - Math.round(b.v[f])))];
    const s = (n, w) => `${n} attack${n === 1 ? '' : 's'} ${w}`, arms = G.armies.filter(a => G.units.some(u => u.army === a.id)).sort((p, q) => ((y.arm[q.id] || [0, 0])[0] + (y.arm[q.id] || [0, 0])[1]) - ((y.arm[p.id] || [0, 0])[0] + (y.arm[p.id] || [0, 0])[1])), a = arms[0], z = a && y.arm[a.id];
    // the slip holds three lines, about 120 letters: what does not fit stays out, the first army never
    const own = a ? `${a.name}: ${z ? `${s(z[0], 'won')}, ${z[1]} failed. It ` : 'it '}${this.next(a)}.` : `${s(y.a[0], 'won')}, ${y.a[1]} failed.`; let note = gone + beaten ? `Brigades lost: we ${gone}, they ${beaten}. ${own}` : own;
    for (const t of [y.a[2] + y.a[3] ? `Attacks on us: ${y.a[2]} won, ${y.a[3]} failed.` : '', arms.length > 1 ? `${arms.length - 1} more arm${arms.length > 2 ? 'ies' : 'y'}.` : '']) if (t && note.length + t.length < 120) note += ' ' + t;
    Res.done(foes.length > 1 ? 'Our wars, this week' : `War with ${cname(f)}, this week`, null, null, 't', { l, note, c: f, go: ['diplomacy', 'Your wars'], week: 1, big: big || undefined, calm: !y.won && !y.lost && we + they < this.SMALL || undefined, city: y.city, men: Math.round(we + they) || undefined });   // big: a city changed hands or an enemy is new, the screen opens it by itself. calm: no land and hardly any men lost
    let k = 0; G.res.done = G.res.done.filter(r => !r.week || ++k <= this.KEEP);
  },
};
