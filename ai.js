/* Europe 2026 — military AI (rival countries) and automation for the player's armies */
'use strict';

const AI = {
  lastAssign: {},     // country -> day
  tick() {
    const D = DIFF[G.diff] || DIFF.normal;
    const warring = new Set(); for (const w of G.wars) { warring.add(w.a); warring.add(w.b); }
    for (const c of warring) {
      if (c === G.player) continue;
      const en = enemiesOf(c);
      let away = Mass.held(c), sea = Landing.held(c), mine = G.units.filter(u => u.c === c && !u.sail && !away.has(u.id) && !sea.has(u.id) && !(typeof Pass !== 'undefined' && Pass.isBase(u)));   // away: they watch another border
      for (const u of mine) if (u.gd) u.gd = 0; if (away.size || G.dip.garr) Ward.run(c, G.units.filter(u => u.c === c && !u.sail && !sea.has(u.id) && (away.has(u.id) || Pass.isBase(u))));   // who watches another border or a base defends its place
      if (!mine.length) continue;
      const due = (G.day - (this.lastAssign[c] ?? -99)) >= D.every;
      const front = frontHexes(c, en);
      // brigades it can spare help on a friend's front
      const X = typeof Pass !== 'undefined' ? Pass.expedition(c, mine, front, en) : null;
      pullBack(c, mine);
      const J = Plans.run(c, mine, D);   // what it agreed with a friend comes first
      if (J) mine = mine.filter(u => !J.has(u));
      if (due) { this.lastAssign[c] = G.day; assignToFront(c, X ? mine.filter(u => !X.team.has(u)) : mine, supplied(c, front).concat(front.length ? Landing.guards(c, en, mine.length).filter(h => !front.includes(h)) : []), { keepCapital: true, foes: en.length }); if (X) assignToFront(c, [...X.team], X.front, { paths: 3, nodes: 10000, fail: X.fail }); }
      withdrawFromSalients(c, mine, D);
      const home = en.every(k => { const w = findWar(c, k); return w && !Will.counts(w) && Causes.power(c) > Causes.power(k); });   // a rising at home: the stronger side does not wait
      attackStep(c, mine, X ? front.concat(X.front) : front, { thr: home ? D.thr * ARMYV.rising : D.thr, press: home, care: 1 / (1 + 0.7 * ((defOf(c).caution || 0) + (Will.of(c) < WILL.worn ? WILL.careful : 0))), miss: D.miss, coordinate: G.diff !== 'easy' });
      this.recruit(c);
    }
    this.plans(); Watch.tick(); Crisis.tick(); Mass.tick(); Landing.tick();
    this.playerArmies();
  },
  // c plans a war on t: it moves and trains brigades first, in plain sight, and strikes when they stand ready
  plan(c, t, days) { (G.aiPlan = G.aiPlan || {})[c] = { t, s: G.day, d: G.day + days }; },
  // every ten days: is the war still worth it, and are the brigades there? It is off when it is not worth it twice in a row, or 90 days late
  plans() {
    if (G.day % 10) return;
    for (const k in G.aiPlan || {}) {
      const c = +k, p = G.aiPlan[k]; if (!G.ec[c] || !G.ec[p.t] || c === G.player || atWar(c, p.t)) { delete G.aiPlan[k]; continue; }
      const yes = Pol.warWish(c, p.t) > 0; p.no = yes ? 0 : (p.no || 0) + 1; if (p.no >= 2 || G.day > p.d + 90) { delete G.aiPlan[k]; continue; }
      const m = Mass.find(c, p.t); if (!yes || G.day < p.d || !m || m.r < Mass.READY) continue;
      if (!p.hot && !p.prov && !Pol.hasCB(c, p.t) && !Crisis.between(c, p.t) && rnd() < 0.25) { p.prov = 1; Provoke.run(c, p.t); continue; }   // no reason that others accept: it tries to make the other one strike first
      if (!Crisis.strike(c, p.t, p)) continue; delete G.aiPlan[k]; Pol.declare(c, p.t);
    }
  },
  onWar(a, b) { this.lastAssign[a] = -99; this.lastAssign[b] = -99; },
  // the share of the state's income that goes to interest
  interest(c) { const L = G.ec[c].last; return L && L.revenue ? L.interest / L.revenue : 0; },
  // for how many years c can go on spending like this until nobody lends it any more (Econ.default)
  years(c) { const e = G.ec[c], b = e.last.balance; return b == null || b >= 0 ? 99 : Math.max(0, 2.4 * e.gdp - e.debt) / -b * Math.max(0.1, 1 - this.interest(c) / 0.36); },
  // the upkeep of the brigades that are still in training
  coming(c) { return G.cs[c].queue.reduce((s, q) => s + Force.year(c, q.t).all, 0); },
  // who fights at home counts only the next year, who attacked looks further, and in peace a government wants to pay for its army for long
  YEARS: { home: 1, war: 3, fear: 8 },
  // How strong an army c needs: more than its enemies, the country it plans to attack, and the one it fears without what its friends would send
  enough(c, f = Causes.danger(c)) {
    const V = ARMYV.enough, foes = new Set(enemiesOf(c)), p = G.aiPlan && G.aiPlan[c]; if (p) foes.add(p.t); let s = 0; for (const k of foes) s += Causes.seen(c, k) * V.times;
    return f ? Math.max(s, V.times * Causes.seen(c, f.k) * (1 - Causes.tied(f.k) * 0.5) - Causes.friends(c, f.k)) : s;
  },
  // its brigades, and those in training
  have: c => Causes.power(c) + G.cs[c].queue.length * ARMYV.enough.brigade,
  // Which brigade comes next: what the ground at the border and the enemy ask for, less what it has already. Open land wants tanks and quick brigades, hills, forests and cities want
  // guns and infantry. Who defends itself wants infantry, and against many tanks more guns
  kind(c, why) {
    const V = ARMYV.kinds, p = G.aiPlan && G.aiPlan[c], f = why === 'fear' ? Causes.danger(c) : null, foes = enemiesOf(c), es = new Set(foes.length ? foes : p ? [p.t] : f ? [f.k] : []), B = facing(c, [...es]), land = (B.length ? B : [M.countries[c].cap]).flatMap(h => [h, ...[0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k])]).filter(h => h >= 0 && M.ctype[h] === 2);
    const open = land.filter(h => M.terrain[h] === 0).length / Math.max(1, land.length); let n = 0, tanks = 0; for (const u of G.units) if (es.has(u.c)) { n++; if (u.t === 'armour' || u.t === 'mech') tanks++; } tanks = n ? tanks / n : 0;
    const go = why === 'home' ? 0 : 1, want = { mech: V.mech[0] + V.mech[1] * open * (1 + go), armour: V.armour[0] + V.armour[1] * open * (1 + go), artillery: V.artillery[0] + V.artillery[1] * (1 - open) + V.artillery[2] * tanks, sf: Force.no(c, 'sf') ? 0 : V.sf }; want.infantry = Math.max(V.least, 1 - want.mech - want.armour - want.artillery - want.sf);
    const have = {}; let all = 1; for (const t of [...G.units.filter(u => u.c === c), ...G.cs[c].queue]) { have[t.t] = (have[t.t] || 0) + 1; all++; }
    let best = 'infantry', bs = -9; for (const t in want) { const s = want[t] - (have[t] || 0) / all + (rnd() - 0.5) * V.chance; if (want[t] && s > bs) { bs = s; best = t; } } return best;
  },
  recruit(c, why = Will.wars(c).some(w => Will.role(w, c).k === 'home') ? 'home' : 'war') {
    const cs = G.cs[c];
    if (cs.queue.length >= trainingSlots(c) || cs.mp < Force.men('infantry') || this.have(c) >= this.enough(c)) return;
    const e = G.ec && G.ec[c];
    if (e && (this.years(c) < this.YEARS[why] || e.equip < Math.min(0.95, 0.95 - (e.gap || 0)))) return;
    if (e && why !== 'home' && Soc.families(c).anger > SOLDV.stop) return;   // too many are away already, and nobody attacks the country
    let t = this.kind(c, why);
    if (e) {
      // no brigade that it can't keep: with it the army has to fit into the military budget
      const V = FORCEV.recruit, big = k => trainCost(c, k) > e.gdp * V.big + (e.store || 0); if (big(t)) t = 'infantry';
      if (Force.need(c).all + this.coming(c) + Force.year(c, t).all > (why === 'home' ? V.home : V.usual) * e.gdp * Force.share(c, e) / 100 + (e.drawn || 0)) return;
      Force.buy(c, trainCost(c, t));
    }
    cs.mp -= Force.men(t); cs.fresh = G.day; cs.queue.push({ t, left: TYPES[t].days, total: TYPES[t].days });
  },
  playerArmies() {
    const P = G.player, at = enemiesOf(P).length > 0, held = Landing.held(P), all = new Map(); Ward.player(P, held);
    // armies that hold the same front share it: together they are one line
    for (const a of G.armies) if (a.mode === 'front' && !a.zone) { const k = a.pz != null && !atWar(P, a.pz) ? 'p' + a.pz : a.enemy; if (!all.has(k)) all.set(k, []); all.get(k).push(a); }
    for (const a of G.armies) {
      let us = G.units.filter(u => u.army === a.id && u.c === P && !u.sail && !u.res && !held.has(u.id));
      if (a.mode !== 'offensive') a.wait = null;
      if (a.mode === 'reserve') { if (!at) continue; for (const u of G.units) if (u.army === a.id && u.c === P && !u.res) u.res = u.h + 1; continue; }
      if (a.mode === 'none' || (!us.length && !a.sea)) continue;
      const share = a.mode === 'front' && !a.zone ? all.get(a.pz != null && !atWar(P, a.pz) ? 'p' + a.pz : a.enemy) : null, first = !share || share[0] === a; let both = share && share.length > 1 ? G.units.filter(u => u.c === P && !u.sail && !u.res && !held.has(u.id) && share.some(x => x.id === u.army)) : us;
      // in peace: it stands at the border of a.pz, and everybody can see it there
      if (a.mode === 'front' && a.pz != null) {
        if (atWar(P, a.pz)) { a.enemy = a.pz; delete a.pz; a.last = -99; }
        else { const B = facing(P, [a.pz]); if (B.length && first && G.day - (a.last ?? -99) >= 3) { for (const x of share) x.last = G.day; assignToFront(P, both, B, { player: true, most: Math.round(4 * STEP) }); } continue; }
      }
      const foes = Army.foes(a);
      if (!foes.length) { const was = a.enemy; Army.order(a, { mode: 'none' }); UI.notify(was >= 0 ? `${a.name}: no longer at war with ${cname(was)}; holding position` : `${a.name}: the war is over; holding position`, 'info'); continue; }
      let front = frontHexes(P, foes);
      // a friend's border with the enemy counts when the line was drawn there, for an offensive, or when we have no border of our own
      if (a.zone || a.mode === 'offensive' || !front.length) { const f2 = Pass.hostFront(P, foes, true); if (f2.length) front = front.concat(f2); }
      if (a.zone && a.mode === 'front') { const z = new Set(a.zone); const f2 = front.filter(h => z.has(h)); if (f2.length) { front = f2; delete a.past; } else front = this.ownLine(a, front); }
      if (a.last === -99 || !a.st || a.st.t !== (a.target ?? -1) || a.st.m !== a.mode) a.st = { t: a.target ?? -1, m: a.mode, d: G.day, land: Week.land(), won: 0, lost: 0 };   // since this order
      if (a.push) {
        const left = Push.left(a); if (!left.length) { Push.done(a); continue; } if (!us.length) continue;
        const Z = new Set(a.push.z), wide = front.filter(h => Z.has(h) || Sea.ring(h, 1).some(j => Z.has(j))); if (!a.side) Flank.start(a, us, front); this.cutOff(a, us, wide); pullBack(P, us);
        const L = new Set(left), heavy = new Set(wide.filter(h => Sea.ring(h, 1).some(j => L.has(j)))), posts = supplied(P, wide.length ? wide : front), plan = G.day - (a.last ?? -99) >= 2; if (plan) a.last = G.day;
        const team = Flank.run(a, us, front, posts, plan), quiet = (a.still || 0) >= 3; if (plan) { assignToFront(P, team, posts, { player: true, most: STACK, heavy }); relieve(P, team, posts); }
        this.waiting(a, team, posts, attackStep(P, team, posts, { thr: Army.BOLD[a.bold ?? 1][1], care: quiet ? 1.18 : 1, miss: 0, coordinate: true, zone: new Map(a.push.z.map((h, i) => [h, i])), press: true })); Ward.run(P, us); continue;
      }
      if (a.mode === 'offensive') {
        if (G.ctrl[a.target] === P) { this.reached(a); const h = a.target, e = a.enemy; Army.order(a, { mode: 'front', enemy: e }); UI.notify(`${a.name} reached its objective ${nearPlaceName(h)}`, 'good', h); logMsg(`${a.name} reached ${nearPlaceName(h)}`, 'good', h); continue; }
        // a friend took it: the land went to them, and there is nothing left to take
        if (!atWar(P, G.ctrl[a.target])) { const h = a.target, k = G.ctrl[h], t = `${a.name}: ${cname(k)} holds ${nearPlaceName(h).replace(/^near /, '')} now, and we are not at war with it. The army holds the front`; Army.order(a, { mode: 'front', enemy: a.enemy }); UI.notify(t, 'info', h); logMsg(t, 'info', h); continue; }
        if (this.overSea(a, us)) continue; if (!us.length) continue;
        // only the front that it can walk to: after a landing that is the land around the beach
        if (a.shore) { const own = new Set(Landing.front(P, us, a.enemy)); if (own.size) front = front.filter(h => own.has(h)); }
        if (!a.side) Flank.start(a, us, front); front.sort((x, y) => hexDist(x, a.target) - hexDist(y, a.target));
      }
      if (!a.shore) this.cutOff(a, us, front); if (!first) continue;
      pullBack(P, both);
      let posts = supplied(P, front); if (!posts.length && a.shore) posts = front.slice(); if (a.mode === 'offensive') posts = posts.slice(0, Math.max(ringsOf(3), Math.ceil(us.length / (2 * STEP))));
      const plan = G.day - (a.last ?? -99) >= 2, crew = us; if (a.mode === 'offensive' && !a.shore) { us = Flank.run(a, us, front, posts, plan); both = us; }
      if (plan) { for (const x of share || [a]) x.last = G.day; assignToFront(P, both, a.enemy < 0 && posts.length ? posts.concat(Landing.guards(P, foes, both.length).filter(h => !posts.includes(h))) : posts, { player: true, keepCapital: a.enemy < 0, foes: foes.length, most: a.mode === 'offensive' ? STACK : Math.round(4 * STEP) }); if (a.mode === 'offensive') relieve(P, us, posts); }
      // an army on the offensive keeps the pressure up: brigades attack again at half organisation, and after three quiet days at a smaller chance and to the side
      if (a.mode === 'offensive') { const quiet = (a.still || 0) >= 3; this.waiting(a, us, posts, attackStep(P, us, front, { thr: Army.BOLD[a.bold ?? 1][1], care: quiet ? 1.18 : 1, miss: 0, coordinate: true, target: a.target, only: a.enemy, press: true, side: (a.still || 0) >= 10 ? 99 : quiet ? 1.6 : 0.6 })); Ward.run(P, crew); continue; }
      for (const x of share || [a]) if (!x.st || !x.st.on) { x.st = x.st || { t: -1, m: 'front', d: G.day, land: Week.land(), won: 0, lost: 0 }; const l = share ? both.filter(u => u.army === x.id) : us, S = new Set(front), n = l.filter(u => S.has(u.h)).length; if (n >= Math.min(l.length * 0.8, front.length)) { x.st.on = 1; if (G.day - x.st.d >= 5) Res.done(`${x.name} stands on the front`, null, null, 't', { h: posts[0], go: ['military', 'Armies'], l: [repRow('Brigades on the front', '', `${n} of ${l.length}`, 1), repRow('Front', '', `${hexesTxt(front.length)}`)], note: `The march took ${daysTxt(G.day - x.st.d)}.` }); } }
      for (const u of both) if (u.t === 'artillery') u.ord = u.ord && u.ord.k === 'move' ? u.ord : { k: 'support' };
    }
  },
  // the front is not at the line of this army any more. It has moved on: the army stays at its line and says so once. The line is lost: it holds the nearest front, as wide as the line was
  ownLine(a, front) {
    const P = G.player, own = a.zone.filter(h => G.ctrl[h] === P || friendly(P, G.ctrl[h])); if (own.length < a.zone.length / 2 && front.length) { const near = h => Math.min(...a.zone.map(z => hexDist(z, h))), d = new Map(front.map(h => [h, near(h)])); return front.slice().sort((x, y) => d.get(x) - d.get(y) || x - y).slice(0, Math.max(2, a.zone.length)); }
    if (!a.past) { a.past = G.day + 1; const h = own[own.length >> 1], t = `${a.name}: the front has moved on. It stays at its line ${atPlace(h)} until you give it another order`; UI.notify(t, 'info', h); logMsg(t, 'info', h); }
    if (!front.length) return own; const far = new Map(own.map(h => [h, Math.min(...front.map(x => hexDist(x, h)))])); return own.sort((x, y) => far.get(x) - far.get(y) || x - y).slice(0, Math.max(2, Math.ceil(own.length / 3)));   // the side of the line that looks to the enemy
  },
  // brigades of an army that no road brings to its goal: said once for every order
  cutOff(a, us, goals) {
    if (a.cut || !us.length || !goals.length) return; a.cut = 1; const P = G.player, land = new Set(goals), q = goals.slice(); for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !land.has(j) && canEnter(P, j)) { land.add(j); q.push(j); } }
    const l = us.filter(u => !land.has(u.h)), n = l.length; if (!n || n === us.length) return; const t = `${a.name}: no road leads there for ${n} of its ${us.length} brigades, now ${atPlace(l[0].h)}. They wait until you send them by ship`; UI.notify(t, 'info', l[0].h); logMsg(t, 'info', l[0].h);
  },
  // A goal that no road reaches: the army gathers at a coast, sails, lands and goes on from there. True while it is on its way
  overSea(a, us) {
    const x = Landing.army(a, us); if (x) { if (x.st !== 'ashore') return true; a.shore = 1; Landing.end(x); return false; } if (!us.length || !fights(G.player, a.enemy)) return false;   // in a ceasefire it waits
    if (a.shore) { if (Landing.front(G.player, us, a.enemy).length || us.some(u => G.ctrl[u.h] !== G.player)) return false; } if (a.way === a.target && !(G.day % 20 === 0)) return a.wait && a.wait.k === 'sea';
    const l = us.slice().sort((p, q) => hexDist(p.h, a.target) - hexDist(q.h, a.target)), u = l[l.length >> 2]; a.way = a.target; if (findPath(G.player, u.h, a.target, 60000)) { if (a.wait && a.wait.k === 'sea') a.wait = null; return false; }
    const r = Landing.begin(G.player, us, a.target, a.enemy, { army: a.id }); if (typeof r === 'string') { a.wait = { k: 'sea', why: r }; return true; } a.sea = r.id; a.wait = null; const t = `${a.name}: no road leads there. It gathers ${atPlace(r.from)} and goes by ship`; UI.notify(t, 'info', r.from); logMsg(t, 'info', r.from); return true;
  },
  // the goal is reached: what the offensive brought
  reached(a) { const s = a.st, n = Week.land(), d = Math.max(1, G.day - s.d); Res.done(`${a.name} reached ${nearPlaceName(a.target)}`, null, null, 't', { h: a.target, go: ['military', 'Armies'], l: [repRow('Enemy hexes we hold', s.land, n, Math.sign(n - s.land)), repRow('Attacks won and failed', '', `${s.won} and ${s.lost}`, Math.sign(s.won - s.lost))], note: `It took ${d} day${d > 1 ? 's' : ''}. The army holds the front now.` }); },
  // why an offensive stands still: a.still counts the days without an attack since the army reached the front, a.wait keeps the reason
  // { k: 'supply', h, until } or { k: 'odds', h, p: the chance, thr }. One message in 30 days. r: what attackStep did
  waiting(a, us, posts, r) {
    const there = new Set(posts); if (r.sent || !us.some(u => there.has(u.h)) || us.some(u => u.ord && u.ord.k === 'attack')) { a.still = 0; a.wait = null; return; }
    a.still = (a.still || 0) + 1; if (a.still < 5) return;
    // the hex nearest to the goal counts: is it left alone for its chance or for supply?
    const near = l => l.reduce((b, x) => (!b || hexDist(x.h, a.target) < hexDist(b.h, a.target) ? x : b), null), dry = near(r.dry.map(h => ({ h }))), hard = near(r.hard);
    if (!dry && !hard) { a.wait = null; return; }
    if (dry && (!hard || hexDist(dry.h, a.target) <= hexDist(hard.h, a.target))) { const w = supplyWait(G.player, dry.h); a.wait = { k: 'supply', h: dry.h, until: w ? G.day + w.days : 0 }; }
    else a.wait = { k: 'odds', h: hard.h, p: hard.p, thr: r.thr };
    if (G.day - (a.waitMsg ?? -99) < 30) return; a.waitMsg = G.day; const x = a.wait, n = x.until - G.day;
    const t = x.k === 'supply' ? `${a.name} waits for supply ${atPlace(x.h)}.${n > 0 ? ` The road there improves in about ${n} day${n > 1 ? 's' : ''}.` : ''}` : `${a.name} is stuck ${atPlace(x.h)}: the chance to win is ${Battle.text(x.p)}, and it attacks from ${pct(x.thr)}. ${this.missing(x.h)}`;
    UI.notify(t, 'info', x.h); logMsg(t, 'info', x.h);
  },
  // what a stuck army lacks at this hex
  missing(h) { const P = G.player, defs = uAt(h).filter(x => fights(x.c, P)), sides = [0, 1, 2, 3, 4, 5].filter(k => { const j = M.nb[h * 6 + k]; return j >= 0 && (G.ctrl[j] === P || friendly(P, G.ctrl[j])); }).length; return `${Battle.evenText(P, h, defs)}${sides < 2 && hasPort(P) ? ' Or go around it: a landing on another coast.' : ''}`; },
  // the same for the army's row on the screen, or '' when it is not standing still
  waitText(a) {
    const x = a.wait; if (!x) return ''; const n = x.until - G.day; if (x.k === 'sea') return `No road leads there, and it cannot sail. ${x.why}`;
    return x.k === 'supply' ? `Waiting for supply ${atPlace(x.h)}${n > 0 ? `, better road in ${n} day${n > 1 ? 's' : ''}` : ''}` : `Stuck ${atPlace(x.h)}: chance to win ${Battle.pct(x.p)}, it attacks from ${pct(x.thr)}`;
  },
  // wars between states end by the will to fight (peace.js). Civil wars and rebels: half of the land and the capital, an offer to us, or nobody fights any more (Truce, fall.js)
  peaceCheck() {
    Will.tick(); Will.deals(); if (G.day % 10) return; Truce.tick(); const P = G.player;
    for (const w of [...G.wars]) {
      if (Will.counts(w) || w.ws === undefined || !G.wars.includes(w)) continue;
      if (w.a !== P && w.b !== P) { for (const [c, o] of [[w.a, w.b], [w.b, w.a]]) if (capFallen(c) && occupiedShareOf(w, c) >= 0.5) { if (w.civil && M.countries[o].parent === c) { Society2.oppositionWins(c, o); break; } makePeace(o, c, M.countries[c].parent === o && ['rebel', 'civil'].includes(M.countries[c].kind) ? 'white' : 'keep'); break; } continue; }   // the opposition that holds the country governs it, and a beaten rising is over: what is left of it is no state
      const c = w.a === P ? w.b : w.a, ws = wsFor(w, c); if (G.day - (w.lastOffer ?? -999) < 60) continue;
      if (ws <= -35 && G.cs[c].exh >= 45) { w.lastOffer = G.day; Peace.offer(c, 'ask'); } else if (ws >= 40 && G.cs[c].exh < 70) { w.lastOffer = G.day; Peace.offer(c, 'demand'); }
    }
  },
};

// Brigades that computer countries bring to a border in peace, and take home again. Everybody can see them there.
// G.mass: [{ c: whose, t: at whose border, k: why: plan, pact, answer (it worries about brigades there: Watch in causes.js), guard (an incident), flash (a hot dispute), s: since, home: { brigade: the hex it came from }, n: how many, r: share in place, back: 1 on the way home }]
const Mass = {
  SHARE: { plan: 0.6, crisis: 0.5, pact: 0.5, answer: 0.5, guard: 0.25, flash: 0.3 },   // most of its brigades: before its own war, with an arming coalition, when it is threatened, after an incident, in a hot dispute
  READY: 0.6,                                                  // share in place before it strikes
  find(c, t) { return (G.mass || []).find(x => x.c === c && x.t === t && !x.back); },
  // who should stand at which border now
  wanted() {
    const l = [], add = (c, t, k, n) => { if (c !== G.player && G.ec[c] && G.ec[t] && !atWar(c, t) && Pol.neighbours(c).includes(t) && !l.some(x => x.c === c && x.t === t)) l.push({ c, t, k, ...(n ? { most: n } : {}) }); };
    for (const k in G.aiPlan || {}) add(+k, G.aiPlan[k].t, 'plan');
    for (const B of G.dip.blocs) if (B.vs != null && B.plan) for (const m of B.members) add(m, B.vs, 'pact');
    for (const x of Crisis.list()) add(x.b, x.a, 'crisis');
    const A = Watch.data().a; for (const q in A) if (A[q].on) add(q & 255, q >> 8, 'answer', Math.ceil(A[q].n * 1.2));   // whoever worries sends about as many
    G.dip.guard = (G.dip.guard || []).filter(g => g.until > G.day && !atWar(g.c, g.t)); for (const g of G.dip.guard) add(g.c, g.t, 'guard');
    for (const f of G.dip.fp || []) if (f.mob && !atWar(f.a, f.b)) { add(f.a, f.b, 'flash'); add(f.b, f.a, 'flash'); }
    return l;
  },
  // brigades that a mass holds: the front of another war does not take them
  held(c) { const s = new Set(); for (const x of G.mass || []) if (x.c === c && !x.back) for (const id in x.home) s.add(+id); return s; },
  tick() {
    if (G.day % 3) return; const L = G.mass || (G.mass = []), W = this.wanted(); if (!L.length && !W.length) return;
    for (const w of W) { const x = L.find(y => y.c === w.c && y.t === w.t); if (!x) { L.push(Object.assign(w, { s: G.day, home: {}, n: 0, r: 0 })); this.say(w); } else { if (x.back) { delete x.back; x.s = G.day; this.say(w); } x.k = w.k; if (w.most) x.most = Math.max(w.most, x.k === 'answer' ? x.most || 0 : 0); else delete x.most; } }
    const by = new Map(); for (const u of G.units) { let a = by.get(u.c); if (!a) by.set(u.c, a = []); a.push(u); }
    G.mass = L.filter(x => {
      if (!G.ec[x.c] || !G.ec[x.t] || atWar(x.c, x.t)) return false;   // at war with them: the front takes them over
      const mine = (by.get(x.c) || []).filter(u => !u.sail && !Pass.isBase(u));
      if (W.some(w => w.c === x.c && w.t === x.t)) { this.send(x, mine, by); return true; }
      if (!x.back) { x.back = 1; this.say(x); } if (enemiesOf(x.c).length) return false; return this.walkBack(x, mine);
    });
  },
  // twice as many as they have, with half of their friends' brigades, but only its share and four for every 20 km of the border. The nearest go
  send(x, mine, by) {
    const B = facing(x.c, [x.t]); if (!B.length || !mine.length) { x.r = 0; return; }
    const n = k => (by.get(k) || []).length; let foes = n(x.t); for (const k of Pol.defenders(x.t)) foes += n(k) * 0.5;
    const busyAt = enemiesOf(x.c).length, free = busyAt ? 1 - Causes.tied(x.c, x.t) : 1, most = Math.max(1, Math.min(Math.ceil(mine.length * this.SHARE[x.k] * free), x.most || Math.ceil(foes * 2) + 2, Math.round(B.length * 4 * STEP))), S = new Set(B), mid = B[B.length >> 1], alive = new Set(mine.map(u => u.id));
    for (const id in x.home) if (!alive.has(+id)) delete x.home[id];
    const busy = new Set((G.mass || []).filter(y => y !== x && y.c === x.c).flatMap(y => Object.keys(y.home).map(Number))), team = mine.filter(u => x.home[u.id] != null); if (busyAt && team.length > most) for (const u of team.splice(most)) delete x.home[u.id];   // its war needs them
    if (team.length < most) for (const u of mine.filter(u => x.home[u.id] == null && !(x.no && x.no[u.id]) && !busy.has(u.id) && !(busyAt && nearFoe(x.c, u.h))).map(u => [S.has(u.h) ? 0 : 1 + hexDist(u.h, mid), u]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, most - team.length).map(a => a[1])) { x.home[u.id] = u.h; team.push(u); }
    assignToFront(x.c, team, B, { paths: 12, lost: u => { delete x.home[u.id]; (x.no = x.no || {})[u.id] = 1; } });   // no way for this one: it does not try again
    x.n = team.length; x.r = team.length ? team.filter(u => S.has(u.h)).length / team.length : 0; if (x.k === 'plan') AI.recruit(x.c, 'war'); else if (x.k === 'answer') AI.recruit(x.c, 'fear');
  },
  // back to where they stood, some every time. Gives false when everybody is home
  walkBack(x, mine) {
    let paths = 12; const at = new Map(mine.map(u => [u.id, u]));
    for (const id in x.home) {
      const u = at.get(+id), h = x.home[id]; if (!u || u.h === h || G.ctrl[h] !== x.c) { delete x.home[id]; continue; } if (u.path && u.path.length && u.goal === h) continue; if (paths-- <= 0) break;
      const p = room(x.c, h) > 0 ? findPath(x.c, u.h, h, 9000, 'home') : null; if (!p || !p.length) { delete x.home[id]; continue; } u.path = p; u.goal = h; u.ord = { k: 'move' }; u.prog = 0;
    }
    return Object.keys(x.home).length > 0;
  },
  // the news about it, with the reason that everybody can see
  say(x) {
    const P = G.player, c = cname(x.c), us = x.t === P, where = us ? 'our border' : `the border with ${cname(x.t)}`, hex = (facing(x.c, [x.t])[0]) ?? M.countries[x.c].cap;
    if (x.k === 'flash' && !x.back) return;   // the dispute has its own message
    const t = x.back ? `${c} sends its troops home from ${where}` : x.k === 'answer' ? `${c} answers and sends brigades to ${where}` : x.k === 'guard' ? `${c} puts its brigades on alert at ${where}` : `${c} moves brigades to ${where}`; 
    const B = x.k === 'pact' && G.dip.blocs.find(b => b.vs === x.t && b.members.includes(x.c)); News.tell('troops', [x.c, x.t], `${t}${x.back || x.k === 'answer' ? '' : x.k === 'guard' ? '. Reason: an incident' : `. Reason: ${x.k === 'crisis' ? `the ultimatum of ${cname(x.t)}` : B ? 'the ' + B.name : Pol.warWhy(x.c, x.t)}`}`, hex, { k: us ? (x.back ? 'good' : 'bad') : 'info', to: us || !(x.back || x.k === 'answer' || x.k === 'guard') ? undefined : 'log' });
  },

  /* -------- for the screen: what the player can see of it */
  // brigades of c next to our land: { n, all }
  atBorder(c) { const S = new Set(facing(c, [G.player])); let n = 0, all = 0; for (const u of G.units) if (u.c === c) { all++; if (!u.sail && S.has(u.h)) n++; } return { n, all }; },
  // warning signs that c may attack us, or null: { c, n, all, share, since: days, sure: our spies know it, signs: [texts], text }
  warn(c) {
    const P = G.player; if (c === P || !G.ec[c] || atWar(c, P) || Pol.allied(c, P) || !Pol.neighbours(P).includes(c)) return null;
    const x = this.find(c, P), b = this.atBorder(c), spies = !!(G.intel && G.intel[c] > G.day), plan = G.aiPlan && G.aiPlan[c] && G.aiPlan[c].t === P, cb = G.dip.cb.find(k => k.c === c && k.t === P && k.until > G.day), f = World2.flash(c, P); if (!x) return null;
    const signs = [`${b.n} of ${b.all} brigades at our border`]; if (G.day > x.s) signs.push(`they began to gather ${daysTxt(G.day - x.s)} ago`); if (cb) signs.push(`they have a reason for war until ${dateStr(cb.until)}`); if (f && f.heat >= 60) signs.push(`the dispute over ${f.place} is hot: ${Math.round(f.heat)} of 100`);
    if (spies) signs.push(plan ? 'our spies say: they prepare a war against us' : 'our spies found no plan for a war against us'); else signs.push('spies could tell us what they plan');
    return { c, n: b.n, all: b.all, share: b.all ? b.n / b.all : 0, since: G.day - x.s, sure: spies && plan, signs, text: `${cname(c)}: ${signs.join(', ')}` };
  },
  // everybody who gathers at our border, the biggest first
  warnings() { return (G.mass || []).filter(x => x.t === G.player && !x.back).map(x => this.warn(x.c)).filter(Boolean).sort((a, b) => b.n - a.n); },
};
// plans of older saves begin today; those that are long overdue are dropped
saveStep('plans', () => { for (const k in G.aiPlan || {}) { const p = G.aiPlan[k]; if (G.day - p.d > 90) delete G.aiPlan[k]; else if (p.s == null) p.s = G.day; } });

// pull brigades out of hexes that are being surrounded (four or more enemy-held neighbours)
function enemyNeighbours(c, h) { let n = 0; for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && atWar(c, G.ctrl[j])) n++; } return n; }
function withdrawFromSalients(c, units, D) {
  for (const u of units) {
    if (u.sail || u.landing || (u.path && u.path.length) || (u.ord && u.ord.k === 'attack')) continue;
    if (G.diff === 'easy' && rnd() < 0.5) continue;
    // only pull back when a pocket is really closing: most neighbours lost and enemy brigades right next to us
    const e = enemyNeighbours(c, u.h);
    if (e < 4) continue;
    let foes = 0; for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j >= 0 && uAt(j).some(x => atWar(x.c, c))) foes++; }
    if (foes < 2 && (e < 5 || !foes)) continue;
    let best = -1, bs = e;
    for (let k = 0; k < 6; k++) {
      const j = M.nb[u.h * 6 + k]; if (j < 0 || G.ctrl[j] !== c) continue;
      if (uAt(j).some(x => atWar(x.c, c))) continue;
      const s = enemyNeighbours(c, j); if (s < bs) { bs = s; best = j; }
    }
    if (best >= 0) { u.path = [best]; u.ord = { k: 'move' }; u.prog = Math.max(u.prog, 0.5); u.goal = best; }
  }
}
// the hexes of a front where brigades can be fed
function supplied(c, front) { const r = supplyRange(c); return front.filter(h => inSupply(c, h, r)); }
// brigades under orders of the computer or of an army that ran out of supply go back to the nearest hex that has it, at most 280 km away
function pullBack(c, units) {
  for (const u of units) {
    if (u.sail || u.landing || u.sup > 5 || (u.back != null && G.day - u.back < 6) || isEngagedDefender(u) || inSupply(c, u.h)) continue;
    const from = new Map([[u.h, -1]]); let q = [u.h], to = -1; u.back = G.day;
    for (let d = 0; d < ringsOf(14) && q.length && to < 0; d++) {
      const n = [];
      for (const h of q) for (let k = 0; k < 6 && to < 0; k++) {
        const j = M.nb[h * 6 + k]; if (j < 0 || from.has(j) || !canEnter(c, j) || uAt(j).some(x => atWar(x.c, c))) continue;
        from.set(j, h); n.push(j); if (!atWar(c, G.ctrl[j]) && room(c, j) > 0 && inSupply(c, j)) to = j;
      }
      q = n;
    }
    if (to < 0) { if (u.out > 3) escape(u); continue; }
    const p = []; for (let x = to; x !== u.h; x = from.get(x)) p.push(x); u.path = p.reverse(); u.ord = { k: 'move' }; u.prog = 0; u.goal = to; u.rest = 0;
  }
}
// Cut off, and no free way back: from a coast by ship, else all brigades of the hex together break through the weakest place around them, toward supply
function escape(u) {
  const c = u.c; if (Sea.canBoard(u) && hasPort(c)) { const to = Landing.homePort(c, u.h); if (to >= 0) { const plan = Sea.plan(uAt(u.h).filter(x => x.c === c && !x.sail && !isEngagedDefender(x)), to); if (plan.go.length) { Sea.send(plan); return true; } } }
  const team = uAt(u.h).filter(x => x.c === c && x.t !== 'artillery' && !x.sail && x.org > typeOf(x).org * 0.3); if (!team.length || team.some(x => x.ord && x.ord.k === 'attack')) return false; let best = -1, bs = 0.15;
  for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j < 0 || !fights(c, G.ctrl[j])) continue; let out = false; for (let q = 0; q < 6 && !out; q++) { const x = M.nb[j * 6 + q]; if (x >= 0 && x !== u.h && (G.ctrl[x] === c || friendly(c, G.ctrl[x])) && inSupply(c, x)) out = true; } const p = Battle.forecast(team, j, uAt(j).filter(x => fights(x.c, c))).p + (out ? 0.2 : 0); if (p > bs) { bs = p; best = j; } }
  if (best < 0) return false; for (const x of team) { x.path = null; x.ord = { k: 'attack', h: best }; } return true;
}
// a full hex at the front holds only STACK: tired brigades of an offensive step back and rested ones from behind take their place
function relieve(c, units, posts) {
  const line = new Set(posts), idle = u => !u.sail && !u.landing && u.t !== 'artillery' && !(u.ord && u.ord.k === 'attack') && !isEngagedDefender(u), fresh = units.filter(u => !line.has(u.h) && idle(u) && u.org >= typeOf(u).org * 0.9 && u.men >= fullMen(u) * 0.5);
  for (const h of posts) {
    if (!fresh.length) return; if (room(c, h) > 0 || !nearFoe(c, h)) continue;
    const back = [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0 && !line.has(j) && G.ctrl[j] === c), tired = uAt(h).filter(u => u.army && units.includes(u) && idle(u) && !(u.path && u.path.length) && u.org < typeOf(u).org * 0.5);
    for (const u of tired) {
      const to = back.find(j => room(c, j) > 0), r = fresh.filter(x => hexDist(x.h, h) * STEP <= 4).sort((x, y) => hexDist(x.h, h) - hexDist(y.h, h))[0]; if (to == null || !r) break;
      const p = findPath(c, r.h, h, 2000, true); fresh.splice(fresh.indexOf(r), 1); if (!p) continue;
      u.path = [to]; u.goal = to; u.ord = { k: 'move' }; u.prog = 0; r.path = p; r.goal = h; r.ord = { k: 'move' }; r.prog = 0;
    }
  }
}
// hexes of c next to land that one of these countries (a set) holds
function facing(c, es) {
  const out = [], all = ctrlHexes(c), L = landLists('ctrl'), is = new Uint8Array(256), ctrl = G.ctrl, nb = M.nb; for (const e of es) is[e] = 1;
  // land unchanged since this morning: only its border can face anybody
  for (const i of all === L.l[c] ? borderHexes(L, c) : all) {
    if (ctrl[i] !== c) continue;
    for (let k = i * 6, e = k + 6; k < e; k++) { const j = nb[k]; if (j >= 0 && is[ctrl[j]]) { out.push(i); break; } }
  }
  return out;
}
function frontHexes(c, enemies) {
  const es = new Set(enemies), out = facing(c, es);
  // enemy brigades on a third country's land face us too
  if (typeof Pass !== 'undefined') for (const g of Pass.guests) if (!es.has(G.ctrl[g]) && uAt(g).some(u => es.has(u.c))) for (let k = 0; k < 6; k++) { const j = M.nb[g * 6 + k]; if (j >= 0 && G.ctrl[j] === c && !out.includes(j)) out.push(j); }
  return out;
}
function threatAt(c, h) {
  let t = 0;
  for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0) continue; for (const u of uAt(j)) if (atWar(u.c, c)) t += unitPower(u); }
  return t;
}
// spread units over front hexes, weighted by threat and value; moves units with paths through own land
function assignToFront(c, units, front, opts = {}) {
  if (!front.length) return;
  // a brigade that is just taking a hex finishes it: called back a day too early, it would start again and again
  const taking = u => { const o = G.occ[u.h]; return o && o.c === u.c && !(u.path && u.path.length); };
  // ahead of its supply, with enough left: it stays there and goes on
  const ahead = u => u.sup > 5 && !(u.path && u.path.length) && G.ctrl[u.h] === c && G.owner[u.h] !== c && !inSupply(c, u.h);
  const avail = units.filter(u => !u.sail && !u.landing && !taking(u) && !ahead(u) && !(u.ord && u.ord.k === 'attack') && !isEngagedDefender(u) && !(u.back != null && u.path && u.path.length && !inSupply(c, u.h)));
  if (!avail.length) return;
  // keep one brigade at the capital if it has others
  let pool = avail;
  if (opts.keepCapital && avail.length > 6) {
    const cap = M.countries[c].cap; const g = avail.find(u => u.h === cap && u.t === 'infantry');
    if (g) pool = avail.filter(u => u !== g);
  }
  // worn-out brigades on the line step back a hex to refill (no refilling next to the enemy)
  pool = pool.filter(u => {
    if (u.rest && (u.men >= fullMen(u) * 0.85 || G.cs[c].mp < 400 || (nearFoe(c, u.h) && !(u.path && u.path.length)))) u.rest = 0;
    if (!u.rest && u.men < fullMen(u) * 0.5 && G.cs[c].mp >= 400 && nearFoe(c, u.h) && !(u.path && u.path.length)) {
      const mates = uAt(u.h).filter(x => x.c === c && x !== u && x.men >= fullMen(x) * 0.5).length;
      if (mates || u.men < fullMen(u) * 0.3) {
        let back = -1;
        for (let k = 0; k < 6 && back < 0; k++) { const j = M.nb[u.h * 6 + k]; if (j >= 0 && (G.ctrl[j] === c || friendly(c, G.ctrl[j])) && !nearFoe(c, j) && !uAt(j).some(x => atWar(x.c, c)) && room(c, j) > 0 && inSupply(c, j)) back = j; }
        if (back >= 0) { u.rest = 1; u.path = [back]; u.ord = { k: 'move' }; u.prog = 0; u.goal = back; }
      }
    }
    return !u.rest;
  });
  const most = opts.most || Math.round(4 * STEP), pr = front.map(h => ({ h, p: 1 + threatAt(c, h) * 0.6 + M.value[h] * 0.04 + (opts.heavy && opts.heavy.has(h) ? 2 : 0), want: 0, have: 0 }));
  pr.sort((a, b) => b.p - a.p);
  let U = pool.length;
  for (const f of pr) { if (U <= 0) break; f.want = 1; U--; }
  // extra brigades go where threat is highest
  let guard = 0;
  while (U > 0 && guard++ < 2000) {
    let best = null, bs = -1;
    for (const f of pr) { if (f.want >= most) continue; const s = f.p / (f.want + 1); if (s > bs) { bs = s; best = f; } }
    if (!best) break; best.want++; U--;
  }
  const byHex = new Map(pr.map(f => [f.h, f]));
  // units already on a front hex that is wanted stay
  const free = [];
  for (const u of pool) {
    const f = byHex.get(u.h);
    // a brigade facing the enemy holds its ground instead of running to another stretch of the front
    if (f && !(u.path && u.path.length) && (f.have < f.want || (threatAt(c, u.h) > 0 && f.have < most))) { f.have++; u.goal = u.h; if (u.t === 'artillery') u.ord = { k: 'support' }; continue; }
    if (u.goal !== undefined && u.path && u.path.length) { const g = byHex.get(u.goal); if (g && g.have < g.want) { g.have++; continue; } }
    free.push(u);
  }
  const need = pr.filter(f => f.have < f.want);
  if (!need.length) return;
  free.sort((a, b) => a.id - b.id);
  let pathBudget = opts.paths || (opts.player ? 60 : 40);
  const send = (u, f, p) => { f.have++; u.goal = f.h; u.path = p; u.ord = { k: 'move' }; u.prog = 0; }, way = (u, f) => findPath(c, u.h, f.h, opts.nodes || 9000, opts.player || opts.paths || G.ctrl[u.h] !== c ? true : 'home');
  // more brigades than places: those that are near go, not those with the lowest number
  const places = need.reduce((s, f) => s + f.want - f.have, 0); if (free.length > places) { const far = new Map(free.map(u => [u, Math.min(...need.map(f => hexDist(u.h, f.h)))])); free.sort((a, b) => far.get(a) - far.get(b) || a.id - b.id); }
  // several enemies: a front on which fewer than half of the hexes have a brigade comes first. A long front elsewhere always has a gap that
  // is nearer, so nobody would ever go
  if (opts.foes > 1) {
    const by = new Map(); for (const f of pr) { let e = -1; for (let k = 0; k < 6 && e < 0; k++) { const j = M.nb[f.h * 6 + k]; if (j >= 0 && atWar(c, G.ctrl[j])) e = G.ctrl[j]; } if (!by.has(e)) by.set(e, []); by.get(e).push(f); }
    if (by.size > 1) for (const l of by.values()) {
      let n = Math.ceil(l.length / 2) - l.reduce((s, f) => s + Math.min(1, f.have), 0); if (n <= 0 || !free.length) continue;
      // brigades that can walk there: not those of an enclave
      const land = new Set([l[0].h]); for (const h of land) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.ctrl[j] === c) land.add(j); }
      const near = free.filter(u => land.has(u.h)).sort((a, b) => hexDist(a.h, l[0].h) - hexDist(b.h, l[0].h) || a.id - b.id);
      for (const f of l) { if (n <= 0 || !near.length || pathBudget <= 0) break; if (f.have || !land.has(f.h)) continue; const u = near.shift(), p = way(u, f); pathBudget--; if (!p) continue; free.splice(free.indexOf(u), 1); n--; if (p.length) send(u, f, p); else { f.have++; u.goal = u.h; } }
    }
  }
  // greedy nearest matching
  for (const u of free) {
    let best = null, bd = 1e9;
    for (const f of need) { if (f.have >= f.want) continue; const d = hexDist(u.h, f.h); if (d < bd) { bd = d; best = f; } }
    if (!best) break;
    if (best.h === u.h) { best.have++; u.goal = u.h; continue; }
    if (pathBudget-- <= 0) break;
    const p = way(u, best);
    if (!p) { if (opts.lost) opts.lost(u); if (opts.fail) { opts.fail(); break; } continue; }
    send(u, best, p);
  }
}
// attack from front hexes where the chance to win is good enough: o.thr. o.care: how sure of themselves they are (Battle.forecast). o.press: an offensive under orders, it risks more. Returns { sent: brigades ordered
// to attack, dry: hexes left alone because brigades there would be out of supply, hard: [{ h, p }] hexes left alone because the chance is too small, thr }
function attackStep(c, units, front, o) {
  const fset = new Set(front), fed = new Map(), dry = [], hard = [], feeds = h => { let v = fed.get(h); if (v === undefined) { fed.set(h, v = wouldSupply(c, h)); if (!v) dry.push(h); } return v; };
  const mineAt = new Map();
  for (const u of units) {
    if (u.sail || u.landing || (u.path && u.path.length) || (u.ord && u.ord.k === 'attack')) continue;
    if (!fset.has(u.h)) continue;
    if (isEngagedDefender(u)) continue;
    if (u.org < typeOf(u).org * (o.press ? 0.5 : 0.7)) continue;
    let a = mineAt.get(u.h); if (!a) mineAt.set(u.h, a = []); a.push(u);
  }
  const targets = new Map();   // enemy hex -> [candidate attackers]
  for (const [h, us] of mineAt) {
    for (let k = 0; k < 6; k++) {
      const j = M.nb[h * 6 + k]; if (j < 0) continue;
      let k2 = G.ctrl[j]; if (!fights(c, k2)) { const x = typeof Pass !== 'undefined' && Pass.guests.has(j) ? uAt(j).find(u => fights(u.c, c)) : null; if (!x) continue; k2 = x.c; }
      if (o.only !== undefined && k2 !== o.only) continue;
      if (o.zone && !o.zone.has(j)) continue;
      if (o.target !== undefined && hexDist(j, o.target) > hexDist(h, o.target) + (o.side || 0.6)) continue;
      // beyond the reach of supply a brigade goes on with what it carries, until a good half of it is left
      const l = us.filter(u => u.t !== 'artillery' && (u.sup >= ARMYV.open.stores || feeds(j))); if (!l.length) continue;
      let t = targets.get(j); if (!t) targets.set(j, t = []);
      for (const u of l) t.push(u);
    }
  }
  const used = new Set();
  const order = [...targets.keys()].map(j => {
    const defs = uAt(j).filter(x => atWar(x.c, c));
    const cand = targets.get(j).filter(u => !used.has(u));
    const res = battleOdds(cand, j, defs);
    let score = res.R + M.value[j] * 0.01;
    // encirclement potential: how many of the target's neighbours we hold
    let held = 0; for (let k = 0; k < 6; k++) { const q = M.nb[j * 6 + k]; if (q >= 0 && G.ctrl[q] === c) held++; }
    score += held * 0.15;
    if (o.target !== undefined) score += 2 / (1 + hexDist(j, o.target) * STEP);
    if (o.zone) score += 1 - o.zone.get(j) / o.zone.size;   // the nearest land first, so that it goes forward on the whole width
    return { j, defs, score };
  }).sort((a, b) => b.score - a.score);
  const miss = 1 - (1 - (o.miss || 0)) / STEP;   // attacks on wider hexes take longer to prepare
  for (const t of order) {
    if (miss > 0 && rnd() < miss) continue;
    let cand = targets.get(t.j).filter(u => !used.has(u));
    if (!o.coordinate) { const h0 = cand.length ? cand[0].h : -1; cand = cand.filter(u => u.h === h0); }
    if (!cand.length) continue;
    // never strip a front hex bare when its own neighbours hold enemy troops
    const byH = new Map(); for (const u of cand) { let a = byH.get(u.h); if (!a) byH.set(u.h, a = []); a.push(u); }
    let att = [];
    for (const [h, us] of byH) {
      const home = uAt(h).filter(x => x.c === c);
      const threatened = threatAt(c, h) > 0.1;
      const keep = (threatened && home.length === us.length && t.defs.length && !o.press) ? Math.round(STEP) : 0;
      if (us.length > 1) { const p = new Map(us.map(u => [u, attackPower(u, t.j)])); us.sort((a, b) => p.get(b) - p.get(a)); }
      att = att.concat(us.slice(0, Math.max(0, us.length - keep)));
    }
    if (!att.length) continue;
    if (!t.defs.length) {
      // empty enemy hex: walk in when we have more brigades next to it than the enemy, the same count that decides how fast it is taken
      let foes = 0, beside = 0;
      for (let k = 0; k < 6; k++) { const q = M.nb[t.j * 6 + k]; if (q >= 0) for (const x of uAt(q)) if (atWar(x.c, c)) foes++; else if (x.c === c && x.org > typeOf(x).org * 0.25) beside++; }
      if (foes && beside <= foes && o.target === undefined && !o.zone) continue;
      // and only where it keeps the line together (two of its neighbours already ours)
      let ours = 0; for (let k = 0; k < 6; k++) { const q = M.nb[t.j * 6 + k]; if (q >= 0 && (G.ctrl[q] === c || friendly(c, G.ctrl[q]))) ours++; }
      if (ours < 2 && foes && (beside <= foes || !o.press)) continue;   // nobody there who could cut it off: on it goes
      const u = att.sort((a, b) => typeOf(b).spd - typeOf(a).spd)[0];
      u.ord = { k: 'attack', h: t.j, walk: 1 }; used.add(u); continue;
    }
    const R = battleOdds(att, t.j, t.defs).R * (o.care || 1), p = R < 0.6 ? 0.01 : R > 3 ? 0.99 : Battle.forecast(att, t.j, t.defs, { care: o.care }).p;   // hopeless and easy ones need no long sum
    if (p >= o.thr) { for (const u of att) { u.ord = { k: 'attack', h: t.j }; used.add(u); } } else hard.push({ h: t.j, p });
  }
  // artillery on the front supports
  for (const u of units) if (u.t === 'artillery' && fset.has(u.h) && !(u.path && u.path.length)) u.ord = { k: 'support' };
  return { sent: used.size, dry, hard, thr: o.thr };
}
