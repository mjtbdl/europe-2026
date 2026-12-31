// Release 1, the last repairs before the first game: the card at the end of a war names the enemy, helpers go home with their leader, the price
// of a declaration, own brigades lost on one day, guarantees, claims and peace, promises that are kept.
// node tests/r1_last.js [FOLDER] [part of a name]    parts: name, home, price, curfew, party, halt, gone, guar, claim, peace
const { boot, start, seen, opt } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), parts = [], part = (n, f) => parts.push([n, f]);
const r1 = v => Math.round(v * 10) / 10;
let S0 = [], R0 = []; const fresh = (a3, seed = 7, d = 5) => { opt.cards = 'none'; start(a3, seed); days(d); S0 = []; R0 = []; seen.notes.length = seen.cards.length = 0; return G.player; }, days = n => { for (let i = 0; i < n; i++) tickDay(); }, near = (a, b, d) => Math.abs(a - b) <= d;
const hold = (c, o, n) => { let i = 0; for (const h of ownHexes(o).slice()) if (i < n && h !== homeCap(o) && G.ctrl[h] === o) { G.ctrl[h] = c; i++; } hexListsDirty(); Will._l = null; };

part('name', () => {
  for (const [a, b, k, z] of [['POL', 'BLR', 'RUS', 8], ['TUR', 'CYP', 'GRC', 9]]) { const P = fresh(a, z),   // games in which the helper keeps its word
      t = cidx(b), h = cidx(k); if (!Pol.allied(h, t)) G.dip.allies.push([h, t]); Pol.declare(P, t); if (!findWar(P, h)) declareWar(h, P, ''); days(2); hold(P, t, 1); Peace.apply(Peace.build(P, t, { preset: 'keep' }));
    const s = S0[0]; ok(S0.length === 1 && s.foe === t && s.foes.includes(h) && !enemiesOf(P).includes(h), `${a} attacks ${b}, ${k} helps with more brigades: the card is about ${cname(s.foe)}`); }
});
part('home', () => {
  const P = fresh('GRC', 42), t = cidx('TUR'), k = cidx('AZE'), r = cidx('RUS'); if (!Pol.allied(k, t)) G.dip.allies.push([k, t]); Pol.declare(t, P); if (!findWar(P, k)) declareWar(k, P, ''); days(1); declareWar(r, t); hold(r, t, Math.round(ownHexes(t).length * 0.8)); for (const h of ownHexes(P)) if (G.ctrl[h] === t) G.ctrl[h] = P;
  const mine = ownHexes(P).find(h => h !== homeCap(P)); G.ctrl[mine] = t; hexListsDirty(); opt.cards = 'first'; Will.collapse(); opt.cards = 'none'; ok(!enemiesOf(P).length, 'their leader gives up to somebody else: the helper goes home too'); ok(G.owner[mine] === P && G.ctrl[mine] === P, 'the old borders are the old borders'); ok(S0[0] && S0[0].foe === t, 'one card, about the leader');
  const Q = fresh('SRB', 61), m = cidx('MNE'), a = cidx('ALB'); if (!Pol.allied(a, m)) G.dip.allies.push([a, m]); Pol.declare(m, Q); if (!findWar(Q, a)) declareWar(a, Q, ''); days(1); for (const h of M.playable) if (G.owner[h] === m || G.ctrl[h] === m) G.owner[h] = G.ctrl[h] = cidx('HRV'); hexListsDirty(); days(2); ok(!enemiesOf(Q).includes(a), 'the state of their leader ends: the helper goes home'); ok(S0[0] && !/together with Albania/.test(S0[0].about), `"${S0[0] && S0[0].about}"`);
});
part('price', () => { for (const [a, b] of [['POL', 'LTU'], ['ROU', 'BGR'], ['TUR', 'GEO']]) { const P = fresh(a, 12, 40), t = cidx(b), s = G.so[P].stab; Pol.declare(P, t); const w = findWar(P, t); ok(w && near(w.home.stab, s, 1e-9), `${a}: stability before the war ${s.toFixed(1)}, on the card ${w && w.home.stab.toFixed(1)}, after the declaration ${G.so[P].stab.toFixed(1)}`); ok(!Will.pre, '  nothing is left for the next war'); } });
part('curfew', () => { const P = fresh('EST', 45, 62), h = ownHexes(P).slice().sort((a, b) => G.unrest[b] - G.unrest[a])[0], d = M.district[h], hs = Local.hexes(P, 'district', d), was = Econ.placeOut(hs, P); let row; const say = Tell.say; Tell.say = (c, l) => { row = l.find(x => x.k === 'out') || row; }; Local.start(P, 'curfew', 'district', d); Tell.say = say; ok(row && near(row.from, was, was * 1e-6) && near(row.to, Econ.placeOut(hs, P), was * 1e-6), `a curfew: output there ${was.toFixed(3)} to ${row && row.to.toFixed(3)}, from the moment before the tap`); });
part('party', () => {
  INFV.guard.ai = 0;   // nobody ends the payments before their time
  const bad = [], late = []; for (const d of [5, 15, 16, 17, 25, 26, 36, 46]) { const P = fresh('GRC', 121, d), t = cidx('SRB'), y = G.pol[t].parties.find(x => !x.g && x.n !== 'Others'); Parties.back(P, t, y.n); const x = Res.find('back:' + t), b = G.backing.find(z => z.c === P), end = b.until; let paid = 0, debt; while (G.day < end) { days(1); const q = Res.find('back:' + t); if (q) paid = q.part; } const r = R0.find(z => /^Money for/.test(z.t)); if (!r || r.d !== end) late.push(d); if (r && !near(r.part, x.exp - x.from, 0.35)) bad.push([d, r.part, x.exp - x.from]); }
  ok(!bad.length, `money for a party: six payments from every day ${JSON.stringify(bad)}`); ok(!late.length, `and the report on the day in the slip ${late}`);
});
part('halt', () => {
  const P = fresh('ROU', 7, 20), h = ownHexes(P).find(x => Econ.canProject(P, 'fort', x).ok && x !== homeCap(P)), o = Ops.start({ k: 'proj', c: P, p: 'fort', h, days: 90 }), b = cidx('BGR'); days(10); const e = o.e; declareWar(b, P, ''); G.units = G.units.filter(u => u.c !== P && u.c !== b); rebuildIndex(); G.ctrl[h] = b; hexListsDirty(); days(20); ok(o.e === e + 20 && Ops.left(o) === 80 && !G.fort[h], 'a fort on land that the enemy holds stands still'); ok(!Econ.canProject(P, 'mine', h).ok && /holds this land/.test(Econ.canProject(P, 'mine', h).why), 'and nothing new can be ordered there');
  ok(G.log.filter(l => /stands still/.test(l.t)).length === 1, 'one line says so'); G.ctrl[h] = P; hexListsDirty(); while (G.day < o.e) { days(1); G.ctrl[h] = P; } ok(G.fort[h] === 1, 'back in our hands it is finished, twenty days later');
});
part('gone', () => {
  const P = fresh('EST'), h = homeCap(P); let stops = []; const ap = UI.autoPause; UI.autoPause = (r, t) => { stops.push(t); }; UI.paused = false; const one = (k, t, r) => Gone.add(k, t, h, r), n = () => { const a = seen.notes.length; Gone.daily(); return seen.notes.slice(a).map(x => x[1]); };
  one('lost', 'An infantry brigade was shattered in the retreat'); ok(!n().length && !stops.length, 'one lost brigade waits for the line of the week'); G.day += 7; const wk = n(); ok(wk.length === 1 && /^1 brigade lost in a week/.test(wk[0]), `after a week one line: "${wk[0]}"`); one('lost', 'a'); one('lost', 'b'); one('lost', 'd'); one('cut', 'c', true); const m = n(); ok(!m.length && stops.length === 1 && /^3 brigades destroyed, 1 cut off/.test(stops[0]), `many on one day: one message at once, "${stops[0]}"`);
  G.day += 5; one('cut', 'd', true); ok(n().length === 1 && stops.length === 1, 'five days later the clock does not stop again'); G.day += 6; one('cut', 'e', true); n(); ok(stops.length === 2, 'eleven days later it does'); UI.autoPause = ap; delete UI.paused;
});
part('guar', () => {
  const P = fresh('TUR'), z = cidx('PRT'), a = cidx('AZE'), F = (c, v) => { Pol.setBase(P, c, v); }; G.dip.claims = G.dip.claims.filter(x => x.t !== z); ok(!Pol.blocked('guarantee', a), 'a friend: allowed'); ok(/relations of 25 or more/.test(Pol.blocked('guarantee', z)), `"${Pol.blocked('guarantee', z)}"`);
  G.mass.push({ c: cidx('ESP'), t: z, k: 'plan', s: G.day, home: {}, n: 1, r: 1 }); ok(!Pol.blocked('guarantee', z), `in danger: "${Pol.inDanger(z, P)}"`); G.mass.pop(); G.dip.claims.push({ id: 991, c: cidx('ESP'), t: z, scope: 'country', step: 1, prog: 0 }); ok(!Pol.blocked('guarantee', z), `in danger: "${Pol.inDanger(z, P)}"`); G.dip.claims.pop(); G.dip.claims.push({ id: 992, c: P, t: z, scope: 'country', step: 1, prog: 0 }); ok(!!Pol.blocked('guarantee', z), 'our own claim is no danger'); G.dip.claims.pop();
  const l = []; for (let c = 0; c < NC() && l.length < 5; c++) if (c !== P && G.ec[c] && c !== a) l.push(c); const p0 = Trust.promise(P); for (const c of l) G.dip.guar.push([P, c]); ok(!/most/.test(Pol.blocked('guarantee', a)) && Trust.promise(P) < p0, `no fixed limit, but five promises are believed less: ${r1(p0 * 100)}% and ${r1(Trust.promise(P) * 100)}%`); ok(!Pol.blocked('guarantee', l[0]), 'one of the five can be withdrawn'); G.dip.guar.push([P, a]); days(40); ok(G.dip.guar.filter(g => g[0] === P).length === 6, 'an old save with more keeps them');
});
part('claim', () => {
  const P = fresh('HUN'), t = cidx('ROU'), cl = Pol.startClaim(P, t, Pol.kinRegions(P, t)[0].r); cl.step = 5; const p = Pol.rel(P, t); for (let i = 0; i < 40; i++) { Pol.counterClaim(t, cl); } ok(cl.step === 5 && Pol.rel(P, t) === p, 'a finished claim is never set back'); cl.step = 3; cl.prog = 0.9999; Pol.claimTick(cl); ok(cl.step === 4 && seen.cards.some(x => /is ripe$/.test(x)), 'a ripe claim is a card'); Pol.claimPath(cl, 'vote'); Pol.claimPath(cl, 'break'); ok(cl.path === 'vote' && G.ops.filter(o => o.cl === cl.id).length === 1, 'one way at a time');
});
part('peace', () => {
  const P = fresh('TUR', 5, 30), t = cidx('BGR'), k = Pol.kinRegions(P, t)[0], cl = Pol.startClaim(P, t, k.r); cl.step = 4; cl.path = 'war'; cl.prog = 0.9999; Pol.claimTick(cl); Pol.declare(P, t); ok(R0.some(r => /^Reason: our claim on/.test(r.note || '')), 'our own claim is ours in the words'); hold(P, t, Math.round(ownHexes(t).length * 0.5)); for (const h of claimHexes(cl)) G.ctrl[h] = t; hexListsDirty();
  const d = Peace.build(P, t, { preset: 'keep', rep: 2 }), T = Peace.terms(d); ok(T.some(x => /^Our claim on .*: not in it$/.test(x)), `the terms name our claim: "${T.find(x => /^Our claim/.test(x))}"`); const say = T.find(x => /pays/.test(x)); Peace.apply(d); const r = G.dip.rep[G.dip.rep.length - 1]; ok(r && say.includes(money(r.amt)), `"${say}", paid ${r && money(r.amt)}`);
});
(async () => {
  await boot(dir); const st = Res.store; Res.store = function (x, rep) { R0.push(x); return st.call(this, x, rep); }; UI.warEnd = s => { S0.push(s); };
  for (const [n, f] of parts) if (!only || n.includes(only)) { console.log('-- ' + n); try { f(); } catch (e) { console.log('FAIL ' + n + ': ' + e.stack.split('\n').slice(0, 3).join(' ')); } } console.log('errors ' + (seen.errors.length ? seen.errors.slice(0, 3).join(' | ') : 0));
})();
