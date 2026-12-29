/* Europe 2026: attacks and help over the sea. Brigades gather at a coast, sail, land and fight on, for computer countries and for the player's armies.
   Ships only carry. G.land: [{ id, c: who, e: against whom, goal: the place it is about, from: where they board, to: where they land, ids: [brigades], army: of the player,
   k: 'attack' or 'help' (they go to a friend's front), st: 'gather', 'sea' or 'ashore', s: since }]. Values: data/rules.json, `sea` */
'use strict';

const Landing = {
  list() { return G.land || (G.land = []); },
  held(c) { const s = new Set(); for (const x of G.land || []) if (x.c === c) for (const i of x.ids) s.add(i); return s; },
  team(x) { const S = new Set(x.ids); return G.units.filter(u => S.has(u.id) && u.c === x.c); },
  coast: (c, h) => (M.flags[h] & 1) !== 0 && G.ctrl[h] === c,
  // Where the brigades of c go on board: the coast of ours that is nearest to them, a port when it is not much further. goal: only coasts from which ships reach it, and a nearer one is worth some of the march
  board(c, us, goal = -1) { const l = us.filter(u => !u.sail); if (!l.length) return -1; const there = goal >= 0 ? Sea.ring(goal, ringsOf(12)).filter(h => M.flags[h] & 1) : [], ok = there.length ? Sea.reach(there, c) : null; let b = -1, bs = 1e9; for (const h of ctrlHexes(c)) { if (!this.coast(c, h) || nearFoe(c, h) || (ok && !ok(h))) continue; let d = ((M.flags[h] & 2) ? 0 : ringsOf(8)) + (goal >= 0 ? hexDist(h, goal) * 0.4 : 0); for (const u of l) d += hexDist(u.h, h) / l.length; if (d < bs) { bs = d; b = h; } } return b; },
  // Places where they could land, the best first: [{ h, s: points, L: [[text, points]], f: the forecast }]. goal: what they want to reach
  places(c, e, goal, us, from) {
    const V = SEAV.place, ok = Sea.reach([from], c), l = [], range = ringsOf(SEAV.landing.look / 20), team = us.map(u => ({ ...u, land: 3, org: typeOf(u).org * 0.95 })); for (const h of ctrlHexes(e)) if ((M.flags[h] & 1) && G.ctrl[h] === e && hexDist(h, goal) <= range && ok(h)) l.push([h, hexDist(h, goal)]);
    if (!l.length) return []; l.sort((a, b) => a[1] - b[1]); const out = [], foes = G.units.filter(u => !u.sail && fights(u.c, c));
    // from where one can walk to the goal: over land of ours, of friends or of enemies
    const walk = new Set([goal]); if (canEnter(c, goal)) for (const h of walk) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !walk.has(j) && canEnter(c, j)) walk.add(j); }
    for (const [h, d] of l.sort((a, b) => !walk.has(a[0]) - !walk.has(b[0]) || a[1] - b[1]).slice(0, 40)) {
      const L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, defs = uAt(h).filter(u => fights(u.c, c)); add('It is far from the goal', -d * M.HEX * V.km); if (!walk.has(h)) add('No road from there to the goal', -V.island); if (M.flags[h] & 2) add('A port: supply comes by ship', V.port); else if (Sea.ring(h, 1).some(j => M.terrain[j] === 5)) add('A city is near', V.city);
      let f = null; if (!defs.length) add('Nobody defends it', V.empty); else { for (const u of team) u.h = h; f = Battle.forecast(team, h, defs); add(`Chance to win the landing: ${Battle.pct(f.p)}`, (f.p - 0.6) * V.chance); } let n = 0; for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0) n += uAt(j).filter(u => fights(u.c, c)).length; } add('Enemy brigades next to it', -n * V.near);
      let m = -n - defs.length; for (const u of foes) if (hexDist(u.h, h) * STEP <= 8) m++; add('Enemy brigades that can come soon', -m * V.come);
      out.push({ h, s: Causes.sum(L), L, f });
    }
    return out.sort((a, b) => b.s - a.s);
  },
  // starts it. o: { army, k, to }. Returns the plan, or a text that says why not
  begin(c, us, goal, e, o = {}) {
    const from = this.board(c, us, goal); if (from < 0) return 'We hold no coast that is free of enemies'; let to = o.to ?? -1; if (to < 0) { const l = this.places(c, e, goal, us, from); if (!l.length) return `No coast of ${cname(e)} near the goal can be reached by ship`; to = l[0].h; }
    const r = Sea.route(from, to, c); if (!r) return Sea.shutTo(c, from, to) || 'No way by sea'; if (r.km > Sea.KM) return `Too far: ${r.km.toLocaleString('en')} km by sea, limit ${Sea.KM.toLocaleString('en')} km`; const x = { id: this.list().reduce((m, y) => Math.max(m, y.id), 0) + 1, c, e, goal, from, to, ids: us.map(u => u.id), k: o.k || 'attack', st: 'gather', s: G.day }; if (o.army) x.army = o.army; this.list().push(x); this.walk(x, us); return x;
  },
  // to the coast where the ships wait, or to a coast hex next to it
  walk(x, us) { const at = Sea.ring(x.from, 1).filter(h => this.coast(x.c, h)); let paths = 8; for (const u of us) { if (u.sail || at.includes(u.h) || (u.path && u.path.length && at.includes(u.goal)) || isEngagedDefender(u)) continue; if (paths-- <= 0) break; const h = at.find(j => room(x.c, j) > 0); if (h == null) break; const p = findPath(x.c, u.h, h, 14000, true); if (!p) { x.lost = x.lost || []; x.lost.push(u.id); x.ids = x.ids.filter(i => i !== u.id); continue; } u.path = p.length ? p : null; u.goal = h; u.ord = p.length ? { k: 'move' } : null; u.prog = 0; } },
  end(x, t, kind = 'info') { G.land = this.list().filter(y => y !== x); if (x.army) { const a = Army.get(x.army); if (a) delete a.sea; if (t) { UI.notify(t, kind, x.to); logMsg(t, kind, x.to); } } },
  // back over the sea: from the coast they hold to a coast at home. True when they are on their way
  bring(c, us) { let n = 0; for (const u of us) { if (u.sail || G.ctrl[u.h] === c && G.owner[u.h] === c) continue; const h = (M.flags[u.h] & 1) ? u.h : -1; if (h < 0) continue; const to = this.homePort(c, h); if (to < 0) continue; const plan = Sea.plan([u], to); if (plan.go.length) { Sea.send(plan); n++; } } return n; },
  homePort(c, from) { const cap = M.countries[c].cap, ok = Sea.reach([from], c); let b = -1, bd = 1e9; for (const h of ctrlHexes(c)) if ((M.flags[h] & 1) && G.owner[h] === c && G.ctrl[h] === c && ok(h) && room(c, h) > 0 && !nearFoe(c, h)) { const d = hexDist(h, cap) + ((M.flags[h] & 2) ? 0 : 5); if (d < bd) { bd = d; b = h; } } return b; },
  tick() {
    if (G.land && G.land.length) for (const x of [...G.land]) this.step(x);
    if (G.day % 10 === 0) this.think();
    for (const h in G.beach || {}) if (G.ctrl[h] !== G.beach[h] && !uAt(+h).some(u => u.c === G.beach[h])) delete G.beach[h];
  },
  step(x) {
    const us = this.team(x), V = SEAV.landing, mine = x.c === G.player; x.ids = us.map(u => u.id); if (!us.length) return this.end(x, mine ? 'The brigades of the landing are lost' : '', 'bad'); if (x.k === 'attack' ? !fights(x.c, x.e) : !enemiesOf(x.c).length) { if (!mine && x.st === 'ashore') this.bring(x.c, us); return this.end(x); }
    if (x.army) { const a = Army.get(x.army); if (!a || a.sea !== x.id) return this.end(x); }
    if (x.st === 'gather') {
      const at = Sea.ring(x.from, 1), there = us.filter(u => at.includes(u.h) && this.coast(x.c, u.h) && !u.sail); if (there.length < us.length && (G.day - x.s < V.gather || (mine && us.some(u => u.path && u.path.length && at.includes(u.goal) && !at.includes(u.h))))) { if (G.day % 3 === 0) this.walk(x, us); if (there.length < us.length) return; }
      if (there.length < Math.min(us.length, Math.max(1, us.length * 0.5))) return this.end(x, 'The landing is off: the brigades found no way to the coast', 'bad');
      // the coast may have changed meanwhile: look again, and stay at home when it is hopeless
      if (x.k === 'attack' && !x.fix) { const l = this.places(x.c, x.e, x.goal, there, x.from); if (!l.length) return this.end(x, 'The landing is off: no coast there can be reached any more', 'bad'); x.to = l[0].h; if (l[0].f && l[0].f.p < 0.25) return this.end(x, `The landing is off: every coast near ${nearPlaceName(x.goal).replace(/^near /, '')} is held too strongly`, 'bad'); }
      const plan = Sea.plan(there, x.to); if (!plan.go.length) return this.end(x, `The landing is off. ${plan.why}`, 'bad'); Sea.send(plan); x.ids = plan.go.map(g => g.u.id); x.st = 'sea'; x.s = G.day; const n = plan.go.length;
      if (mine) { const t = `${n} brigade${n > 1 ? 's' : ''} sail${n > 1 ? '' : 's'} to ${nearPlaceName(x.to).replace(/^near /, '')}, ${daysTxt(plan.days)}`; UI.notify(t, 'info', x.to); logMsg(t, 'info', x.to); } else if (x.k === 'help' ? G.ctrl[x.to] === G.player : x.e === G.player && spiesKnow(x.c)) UI.notify(`${x.k === 'help' ? '' : 'Our spies say: '}${n} brigade${n > 1 ? 's' : ''} of ${cname(x.c)} ${n > 1 ? 'are' : 'is'} on the way to us by ship`, x.k === 'help' ? 'good' : 'bad', x.to); return;
    }
    if (x.st === 'sea') { if (us.some(u => u.sail)) return; x.st = 'ashore'; x.s = G.day; if (x.k === 'help' || mine && !x.army) { this.end(x); return; } }
    if (mine) return;   // the army's own orders go on from here (AI.playerArmies)
    const front = this.front(x.c, us, x.e); if (!front.length) { if (G.day - x.s > 10 && !us.some(u => u.landing || u.ord)) { this.bring(x.c, us); if (!us.some(u => u.sail)) x.idle = (x.idle || 0) + 1; else this.end(x); if (x.idle > 30) this.end(x); } return; }
    pullBack(x.c, us); if (G.day % 2 === 0) assignToFront(x.c, us, front, { paths: 4, nodes: 4000 }); const D = DIFF[G.diff] || DIFF.normal; attackStep(x.c, us, front, { thr: D.thr, care: 1, miss: D.miss, coordinate: true, target: G.ctrl[x.goal] === x.e ? x.goal : undefined, only: x.e, press: true, side: 1.6 });
    if (us.every(u => u.out > 5)) { if (this.bring(x.c, us)) this.end(x); }   // no supply there: the ships take them back
  },
  // the front that brigades across the sea can reach: only the land that hangs together with where they stand
  front(c, us, e) { const S = new Set(us.filter(u => !u.sail).map(u => u.h)); for (const h of S) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.ctrl[j] === c) S.add(j); } return frontHexes(c, [e]).filter(h => S.has(h)); },

  // Coast cities that need a guard, because an enemy has ports and could come by ship: the biggest first, for a small part of the brigades
  guards(c, en, n) {
    const most = Math.floor(n * SEAV.guards); if (!most || !en.some(e => isState(e) && hasPort(e))) return []; const l = []; for (const p of M.places) if (p.p >= SEAV.guardCity && G.ctrl[p.i] === c && G.owner[p.i] === c && (M.flags[p.i] & 1) && !l.some(q => q.i === p.i)) l.push(p); return l.sort((a, b) => b.p - a.p).slice(0, most).map(p => p.i);
  },

  /* ------------------------------------------------ computer countries: is an attack or help over the sea worth it? */
  // free: brigades that nothing holds at home. [[text, points]]
  wish(c, e, free, best, km, k, host) {
    const V = SEAV.wish, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, w = findWar(c, e), front = frontHexes(c, [e]).length, E = cname(e), r = Causes.power(c) * (1 - Causes.tied(c, e)) / Math.max(1, Causes.seen(c, e) * (1 - Causes.tied(e, c)));
    add('Ships are a risk', -V.start); if (!front) add(`No way over land to ${E}`, V.noWay); else add('More brigades than its front needs', Math.min(20, (free.length / (front * STEP) - 1) * V.spare)); add(Will.of(c) >= 50 ? 'It wants to win this war' : 'It is tired of this war', (Will.of(c) - 50) * V.will);
    if (k === 'attack') add(r >= 1 ? `It is stronger than ${E}` : `${E} is stronger`, r >= 1 ? Math.min(25, (r - 1) * V.stronger) : -Math.min(60, (1 / Math.max(0.05, r) - 1) * V.weaker)); add(Causes.nerve(c) > 0.5 ? 'Its leader takes risks' : 'Its leader is careful', (Causes.nerve(c) - 0.5) * V.nerve); add('It fights other wars', -Causes.tied(c, e) * V.busy); const ir = AI.interest(c); if (ir > 0.08) add('Its debts', -(ir - 0.08) * V.debts);
    if (k === 'attack' && w && w.help != null) add('It only helps a friend', -V.helper); if (k === 'help') add(`${cname(host)} is a friend`, Pol.rel(c, host) * V.friend); if (best) for (const [n, v] of best.L) add(n, v * V.place); add('The way is long', -km * SEAV.place.sea); return L;
  },
  think() {
    const P = G.player; for (let c = 0; c < NC(); c++) {
      if (c === P || !isState(c) || !G.ec[c] || (G.day / 10 + c) % 3 || this.list().some(x => x.c === c && x.st !== 'ashore')) continue; const en = enemiesOf(c).filter(isState); if (!en.length || (G.sealess || {})[c] > G.day) continue;
      const away = Mass.held(c), sea = this.held(c), free = G.units.filter(u => u.c === c && !u.sail && !away.has(u.id) && !sea.has(u.id) && G.ctrl[u.h] === c && G.owner[u.h] === c && !Pass.isBase(u) && !nearFoe(c, u.h) && u.org > typeOf(u).org * 0.7 && u.men > fullMen(u) * 0.6); const n = Math.min(SEAV.landing.most, Math.floor(free.length * SEAV.landing.team)); if (n < SEAV.landing.least) continue;
      const from = this.board(c, free); if (from < 0) continue; const team = free.sort((a, b) => hexDist(a.h, from) - hexDist(b.h, from) || a.id - b.id).slice(0, n); let best = null; const ok = Sea.reach([from], c);
      for (const e of en) {
        // to a friend who fights the same enemy, when no road leads there
        const near = Pass.reach(c); for (const k of enemiesOf(e)) { if (k === c || !isState(k) || atWar(c, k) || near.has(k) || !(Pass.ok(c, k) || Pass.accept(c, k).ok) || !facing(k, [e]).length) continue; const f = facing(k, [e]), mid = f[f.length >> 1]; let to = -1, bd = 1e9; for (const h of ctrlHexes(k)) if ((M.flags[h] & 1) && G.ctrl[h] === k && !nearFoe(c, h) && room(c, h) > 0 && ok(h)) { const d = hexDist(h, mid) + ((M.flags[h] & 2) ? 0 : 6); if (d < bd) { bd = d; to = h; } } if (to < 0) continue; const r = Sea.route(from, to, c); if (!r || r.km > Sea.KM) continue; const L = this.wish(c, e, free, null, r.km, 'help', k), s = Causes.sum(L); if (s > 0 && (!best || s > best.s)) best = { s, L, e, goal: mid, to, k: 'help', host: k }; }
        const goal = this.goal(c, e); if (goal < 0) continue; const l = this.places(c, e, goal, team, from); if (!l.length) continue; const r = Sea.route(from, l[0].h, c); if (!r || r.km > Sea.KM) continue; const L = this.wish(c, e, free, l[0], r.km, 'attack'), s = Causes.sum(L); if (s > 0 && (!best || s > best.s)) best = { s, L, e, goal, to: l[0].h, k: 'attack' };
      }
      if (!best) continue; if (best.k === 'help' && !Pass.ok(c, best.host)) Pass.grant(best.host, c, 365); const x = this.begin(c, team, best.goal, best.e, { k: best.k, to: best.to }); if (typeof x === 'string') continue; x.why = Causes.reasons(best.L); (G.sealess = G.sealess || {})[c] = G.day + SEAV.landing.rest;
      if (best.k === 'help') News.tell('troops', [c, best.host], `${cname(c)} sends ${team.length} brigades by ship to help ${best.host === P ? 'us' : cname(best.host)} against ${best.e === P ? 'us' : cname(best.e)}`, best.to, { k: best.host === P ? 'good' : best.e === P ? 'bad' : 'info', to: best.host === P || best.e === P ? undefined : 'log' });
    }
  },
  // what c wants over there: the land of its claim or goal, else the nearest big city on a coast, else the capital
  goal(c, e) { const w = findWar(c, e); if (w) { const l = Will.claimed(w, c).filter(h => G.ctrl[h] === e); if (l.length) return l[l.length >> 1]; } const cap = M.countries[c].cap; let b = -1, bs = -1e9; for (const p of M.places) { if (G.ctrl[p.i] !== e || G.owner[p.i] === c || p.p < 40000) continue; let coast = false; for (const h of Sea.ring(p.i, 1)) if (M.flags[h] & 1) { coast = true; break; } if (!coast) continue; const s = Math.log(p.p) * 6 - hexDist(p.i, cap) * STEP * 0.4; if (s > bs) { bs = s; b = p.i; } } return b >= 0 ? b : homeCap(e); },
  // the player's army goes over the sea when no road leads to its goal. Returns the running plan or null
  army(a, us) { if (a.sea) { const x = this.list().find(y => y.id === a.sea); if (x) return x; delete a.sea; } return null; },
  text(x) { const n = x.ids.length, to = nearPlaceName(x.to).replace(/^near /, ''); return x.st === 'gather' ? `Gathers ${atPlace(x.from)} to sail to ${to}` : x.st === 'sea' ? `At sea, on the way to ${to}` : `Ashore near ${to}, goes on to ${nearPlaceName(x.goal).replace(/^near /, '')}`; },
};
const spiesKnow = c => !!(G.intel && G.intel[c] > G.day);
