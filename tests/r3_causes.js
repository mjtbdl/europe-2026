// The rules of version 3.0, "Why wars start": every act of a country has causes that the player can read. node tests/r3_causes.js FOLDER [PART]
const L = require('./lib.js'), { opt, seen, start } = L;
const dir = process.argv[2] || process.env.GAME_DIR || '.', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), parts = [], part = (n, f) => parts.push([n, f]), r1 = v => Math.round(v * 10) / 10;
const fresh = (a3, seed = 7) => { opt.cards = 'last'; start(a3, seed); return G.player; }, days = n => { for (let i = 0; i < n; i++) tickDay(); };
const clean = h => !/undefined|NaN|\[object|null/.test(h);
// all brigades of c that are needed stand in the hexes of c next to t
const gather = (c, t, n) => { const F = facing(c, [t]), l = G.units.filter(u => u.c === c).slice(0, n); l.forEach((u, i) => { u.h = F[i % F.length]; u.ord = null; u.path = null; }); rebuildIndex(); return l.length; };

part('start', () => {
  const P = fresh('TUR'); ok(!G.dip.allies.length && !G.dip.blocs.length, 'DIP-35 a game starts without alliances and pacts'); days(2); const w = G.wars[0]; ok(w.causes && w.causes.length >= 2, `WAR-40 the war of the first day has reasons: ${w.causes.map(x => x[0]).join('; ')}`);
  ok(G.dip.fp.every(f => Dispute.why(f.a, f.b, f).length), 'DIP-30 every dispute says what holds it up');
});
part('wish', () => {
  const P = fresh('PRT'), a = cidx('AZE'), b = cidx('ARM'); days(1); const l = Causes.wish(a, b); ok(l.length > 4 && Math.abs(Causes.sum(l) - Pol.warWish(a, b)) < 0.01, `AI-6 the wish for war is the sum of its causes: ${r1(Pol.warWish(a, b))} from ${l.length}`);
  Peace.ensure(); Peace.addTruce(a, b); ok(Causes.wish(a, b) === null, 'a truce holds'); G.dip.truce = []; const f = Causes.forecast(a, b), o = Causes.odds(a, b); ok(f.ratio === o.ratio && f.theirs === o.theirs, `WAR-21 the forecast is the sum that computer countries use (${r1(f.ratio)} to 1)`);
  // a fight elsewhere is a chance, one's own war is a reason to wait
  const r = cidx('RUS'), w0 = Pol.warWish(a, b), v0 = Causes.tied(b, a); declareWar(r, b); Causes._a = null; ok(Causes.tied(b, a) > v0 && Pol.warWish(a, b) > w0, `AI-6 Armenia fights Russia: the wish of Azerbaijan rises from ${r1(w0)} to ${r1(Pol.warWish(a, b))}`);
});
part('helpers', () => {
  const P = fresh('PRT'), a = cidx('HUN'), b = cidx('ROU'), k = cidx('BGR'); days(1); const p = () => (Causes.helpers(b, a).find(x => x.k === k) || { p: 0 }).p; Pol.setBase(k, b, 0); const p0 = p(); Pol.setBase(k, b, 85); const p1 = p(); G.dip.allies.push([k, b]); const p2 = p(); ok(p0 < p1 && p1 < p2, `DIP-27 help is a decision: neutral ${r1(p0 * 100)}%, a strong friend ${r1(p1 * 100)}%, an ally ${r1(p2 * 100)}%`);
  Trust.broke(k, 'alliance', b); const t = Trust.of(k); ok(t < TRUSTV.usual, `a broken word costs trust: ${TRUSTV.usual} to ${r1(t)}`); for (let i = 0; i < 12; i++) Trust.monthly(); ok(Trust.of(k) > t, 'and it comes back slowly');
});
part('watch', () => {
  const P = fresh('TUR'), g = cidx('GRC'); days(6); const r0 = Pol.rel(g, P); let n = gather(P, g, 30); let at = 0; for (let i = 0; i < 40 && !at; i++) { days(1); gather(P, g, 30); if (Watch.alarm(g, P)) at = i + 1; } ok(at > 0, `AI-8 Greece notices ${n} brigades at its border after ${at} days: "${Watch.text(g)}"`);
  for (let i = 0; i < 40; i++) { days(1); if (atWar(P, g)) break; gather(P, g, 30); } ok(Pol.rel(g, P) < r0, `AI-8 its relations with us fall: ${r1(r0)} to ${r1(Pol.rel(g, P))}`); const m = Mass.find(g, P); ok(m || atWar(P, g) || G.dip.allies.some(x => x.includes(g)) || G.dip.guar.some(x => x[1] === g), `AI-8 it answers: ${m ? `${m.n} brigades to the border` : 'friends or war'}`); ok(ownHexes(g).length && !G.client[g], 'nobody gives in to an army at one border');
});
part('incidents', () => {
  const P = fresh('TUR'), g = cidx('GRC'); days(1); G.dip.inc = []; const got = [], card = UI.eventCard; UI.eventCard = function (ev) { got.push(ev); return card.call(this, ev); }; const ks = Object.keys(INCK); let n = 0; while (!Incident.reason(g, P) && n < 20) { Incident.make(g, P, ks[n % ks.length], 'a test'); n++; } const cb = Pol.hasCB(P, g); ok(cb && cb.inc, `DIP-15 after ${n} incidents we have a reason for war`); UI.eventCard = card;
  ok(got.length >= n && got.every(c => clean(c.title + c.text) && c.options.length >= 3), `DIP-15 each is a card with at least three answers: "${got[0].title}". "${got[0].text}"`); for (const x of Incident.list()) x.st = 1; const b = Pol.hasCB(P, g); ok(!(b && b.inc), 'an apology settles them');
  const Q = fresh('PRT'); G.dip.inc = []; days(1080); const l = Incident.list(), k = new Set(l.map(x => x.k)); ok(l.length >= 20 && k.size >= 5 && l.every(x => x.w), `DIP-15 three years: ${l.length} incidents of ${k.size} kinds, each with a reason, like "${l[0].t}. Reason: ${l[0].w}"`); const ws = G.wars.filter(w => isState(w.a) && isState(w.b));   /* a rebellion has its own window */ ok(ws.every(w => (w.causes || []).length && w.causes.every(x => clean(x[0]) && Number.isFinite(x[1]))), `WAR-40 all ${ws.length} wars that go on say why`);
  ok(!L.badNumbers(G).length, 'no broken numbers');
});
part('claims', () => {
  const P = fresh('TUR'), past = ClaimAI.past(P).find(x => M.regions[x[0]].n === 'Crimea'); ok(!!past, `DIP-16 Türkiye can claim Crimea because of its history, from ${past && cname(past[1])}`); const v = k => Pol.claimSpeed(P, { c: P, t: past[1], kind: k, scope: 'region' }), s = ['kin', 'history', 'border', 'any'].map(v); ok(s[0] > s[1] && s[1] > s[3] && s[2] > s[3], `any land can be claimed, a weak reason is slower: ${s.map(x => r1(x * 100)).join(', ')}`);
  const c = Pol.startClaim(P, past[1], past[0]); ok(c && c.kind === 'history', `its reason is "${c && CLAIMK[c.kind].n}"`); days(60); setG(deserialize(serialize())); afterLoad(); ok(G.dip.claims.some(x => x.kind === 'history'), 'and a save keeps it');
});
// 5.21.1: a line that belongs to a border is about the same thing as the title
part('lines', () => {
  const P = fresh('TUR'), g = cidx('GRC'), bad = []; let own = 0; days(1); for (const k of ['air', 'drones', 'migrants', 'border']) for (let i = 0; i < 15; i++) { const x = Incident.make(g, P, k, 'x'); if (/rams|dogfight/.test(x.t)) own++; if (k === 'air' ? !/airspace|jets/i.test(x.t) : k === 'border' ? !/fire|rams/.test(x.t) : !x.t.toLowerCase().includes(k)) bad.push(`${k}: ${x.t}`); }
  ok(!bad.length, `5.21.1 the words of an incident fit its title ${bad[0] || ''}`); ok(own > 0, `5.21.1 lines that belong to this border are still told (${own})`);
});
part('money', () => {
  const P = fresh('PRT'), a = cidx('SRB'), b = cidx('HUN'); days(1); if (!Pol.hasTrade(a, b)) G.dip.trade.push([a, b]); declareWar(a, b); ok(!Pol.hasTrade(a, b), 'BUG-68 a war ends the trade deal'); const Q = fresh('POL'), e = G.ec[Q]; ok(e.gap > 0 && e.equip <= 1 - e.gap + 0.001, `EVT-6 without NATO its gear is missing: ${r1(e.gap * 100)}%`); const g = e.gap; e.last.balance = 0; days(370); ok(G.ec[Q].gap < g, `after a year ${r1(g * 100)}% became ${r1(G.ec[Q].gap * 100)}%`);
});
(async () => { await L.boot(dir); for (const [n, f] of parts) if (!only || n === only) try { f(); } catch (e) { ok(false, `${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } })();
