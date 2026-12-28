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
      const away = Mass.held(c), mine = G.units.filter(u => u.c === c && !u.sail && !away.has(u.id) && !(typeof Pass !== 'undefined' && Pass.isBase(u)));   // away: they watch another border
      if (!mine.length) continue;
      const due = (G.day - (this.lastAssign[c] ?? -99)) >= D.every;
      const front = frontHexes(c, en);
      // brigades it can spare help on a friend's front
      const X = typeof Pass !== 'undefined' ? Pass.expedition(c, mine, front, en) : null;
      pullBack(c, mine);
      if (due) { this.lastAssign[c] = G.day; assignToFront(c, X ? mine.filter(u => !X.team.has(u)) : mine, supplied(c, front), { keepCapital: true, foes: en.length }); if (X) assignToFront(c, [...X.team], X.front, { paths: 3, nodes: 10000, fail: X.fail }); }
      withdrawFromSalients(c, mine, D);
      attackStep(c, mine, X ? front.concat(X.front) : front, { thr: D.thr + (defOf(c).caution || 0) + (Will.of(c) < WILL.worn ? WILL.careful : 0), miss: D.miss, coordinate: G.diff !== 'easy' });
      this.recruit(c);
    }
    this.plans(); Watch.tick(); Crisis.tick(); Mass.tick();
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
  // who fights at home counts only the next year, who attacked looks further, and in peace a government wants to pay for its army for long
  YEARS: { home: 1, war: 3, fear: 8 },
  recruit(c, why = Will.wars(c).some(w => Will.role(w, c).k === 'home') ? 'home' : 'war') {
    const cs = G.cs[c];
    if (cs.queue.length >= trainingSlots(c) || cs.mp < MEN * 2) return;
    const e = G.ec && G.ec[c];
    if (e && (this.years(c) < this.YEARS[why] || e.equip < Math.min(0.95, 0.95 - (e.gap || 0)))) return;
    const r = rnd();
    const t = r < 0.55 ? 'infantry' : r < 0.8 ? 'mech' : r < 0.92 ? 'artillery' : 'armour';
    if (e) e.debt += trainCost(c, t);
    cs.mp -= TYPES[t].men; cs.queue.push({ t, left: TYPES[t].days, total: TYPES[t].days });
  },
  playerArmies() {
    const P = G.player;
    for (const a of G.armies) {
      const us = G.units.filter(u => u.army === a.id && u.c === P && !u.sail);
      if (a.mode !== 'offensive') a.wait = null;
      if (!us.length || a.mode === 'none') continue;
      if (a.mode === 'front' || a.mode === 'offensive') {
        if (!atWar(P, a.enemy)) { a.mode = 'none'; UI.notify(`${a.name}: no longer at war with ${cname(a.enemy)}; holding position`, 'info'); continue; }
        let front = frontHexes(P, [a.enemy]);
        // a friend's border with the enemy counts when the line was drawn there, for an offensive, or when we have no border of our own
        if (typeof Pass !== 'undefined' && (a.zone || a.mode === 'offensive' || !front.length)) { const f2 = Pass.hostFront(P, [a.enemy], true); if (f2.length) front = front.concat(f2); }
        if (a.zone && a.mode === 'front') { const z = new Set(a.zone); const f2 = front.filter(h => z.has(h)); if (f2.length) front = f2; }
        if (a.last === -99 || !a.st || a.st.t !== (a.target ?? -1) || a.st.m !== a.mode) a.st = { t: a.target ?? -1, m: a.mode, d: G.day, land: Week.land(), won: 0, lost: 0 };   // since this order
        if (a.mode === 'offensive') {
          if (G.ctrl[a.target] === P) { this.reached(a); a.mode = 'front'; UI.notify(`${a.name} reached its objective ${nearPlaceName(a.target)}`, 'good', a.target); logMsg(`${a.name} reached ${nearPlaceName(a.target)}`, 'good', a.target); continue; }
          front.sort((x, y) => hexDist(x, a.target) - hexDist(y, a.target));
        }
        pullBack(P, us);
        let posts = supplied(P, front); if (a.mode === 'offensive') posts = posts.slice(0, Math.max(ringsOf(3), Math.ceil(us.length / (2 * STEP))));
        if ((G.day - (a.last ?? -99)) >= 2) { a.last = G.day; assignToFront(P, us, posts, { player: true, most: a.mode === 'offensive' ? STACK : Math.round(4 * STEP) }); if (a.mode === 'offensive') relieve(P, us, posts); }
        // an army on the offensive keeps the pressure up: brigades attack again at half organisation, and after three quiet days at worse odds and to the side
        if (a.mode === 'offensive') { const quiet = (a.still || 0) >= 3; this.waiting(a, us, posts, attackStep(P, us, front, { thr: (a.thr || 1) * (quiet ? 0.85 : 1), miss: 0, coordinate: true, target: a.target, only: a.enemy, press: true, side: quiet ? 1.6 : 0.6 })); }
        else if (!a.st.on) { const S = new Set(front), n = us.filter(u => S.has(u.h)).length; if (n >= Math.min(us.length * 0.8, front.length)) { a.st.on = 1; if (G.day - a.st.d >= 5) Res.done(`${a.name} stands on the front`, null, null, 't', { h: posts[0], go: ['military', 'Armies'], l: [repRow('Brigades on the front', '', `${n} of ${us.length}`, 1), repRow('Front', '', `${hexesTxt(front.length)}`)], note: `The march took ${daysTxt(G.day - a.st.d)}.` }); } }
        if (a.mode !== 'offensive') for (const u of us) if (u.t === 'artillery') u.ord = u.ord && u.ord.k === 'move' ? u.ord : { k: 'support' };
      }
    }
  },
  // the goal is reached: what the offensive brought
  reached(a) { const s = a.st, n = Week.land(), d = Math.max(1, G.day - s.d); Res.done(`${a.name} reached ${nearPlaceName(a.target)}`, null, null, 't', { h: a.target, go: ['military', 'Armies'], l: [repRow('Enemy hexes we hold', s.land, n, Math.sign(n - s.land)), repRow('Attacks won and failed', '', `${s.won} and ${s.lost}`, Math.sign(s.won - s.lost))], note: `It took ${d} day${d > 1 ? 's' : ''}. The army holds the front now.` }); },
  // why an offensive stands still: a.still counts the days without an attack since the army reached the front, a.wait keeps the reason
  // { k: 'supply', h, until } or { k: 'odds', h, R, thr }. One message in 30 days. r: what attackStep did
  waiting(a, us, posts, r) {
    const there = new Set(posts); if (r.sent || !us.some(u => there.has(u.h)) || us.some(u => u.ord && u.ord.k === 'attack')) { a.still = 0; a.wait = null; return; }
    a.still = (a.still || 0) + 1; if (a.still < 5) return;
    // the hex nearest to the goal counts: is it left alone for its odds or for supply?
    const near = l => l.reduce((b, x) => (!b || hexDist(x.h, a.target) < hexDist(b.h, a.target) ? x : b), null), dry = near(r.dry.map(h => ({ h }))), hard = near(r.hard);
    if (!dry && !hard) { a.wait = null; return; }
    if (dry && (!hard || hexDist(dry.h, a.target) <= hexDist(hard.h, a.target))) { const w = supplyWait(G.player, dry.h); a.wait = { k: 'supply', h: dry.h, until: w ? G.day + w.days : 0 }; }
    else a.wait = { k: 'odds', h: hard.h, R: Math.floor(hard.R * 100) / 100, thr: r.thr };
    if (G.day - (a.waitMsg ?? -99) < 30) return; a.waitMsg = G.day; const x = a.wait, n = x.until - G.day;
    const t = x.k === 'supply' ? `${a.name} waits for supply ${atPlace(x.h)}.${n > 0 ? ` The road there improves in about ${n} day${n > 1 ? 's' : ''}.` : ''}` : `${a.name} is stuck ${atPlace(x.h)}: the odds are ${x.R.toFixed(2)}, it needs ${x.thr.toFixed(2)}. Artillery, or an attack from another side, can help.`;
    UI.notify(t, 'info', x.h); logMsg(t, 'info', x.h);
  },
  // the same for the army's row on the screen, or '' when it is not standing still
  waitText(a) {
    const x = a.wait; if (!x) return ''; const n = x.until - G.day;
    return x.k === 'supply' ? `Waiting for supply ${atPlace(x.h)}${n > 0 ? `, better road in ${n} day${n > 1 ? 's' : ''}` : ''}` : `Stuck ${atPlace(x.h)}: odds ${x.R.toFixed(2)}, needs ${x.thr.toFixed(2)}`;
  },
  // wars between states end by the will to fight (peace.js). Civil wars and rebels: half of the land and the capital, or an offer to us
  peaceCheck() {
    Will.tick(); Will.deals(); if (G.day % 10) return; const P = G.player;
    for (const w of [...G.wars]) {
      if (Will.counts(w) || w.ws === undefined || !G.wars.includes(w)) continue;
      if (w.a !== P && w.b !== P) { for (const [c, o] of [[w.a, w.b], [w.b, w.a]]) if (capFallen(c) && occupiedShareOf(w, c) >= 0.5) { makePeace(o, c, 'keep'); break; } continue; }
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
    if (foes < 2 && e < 5) continue;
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
    if (to < 0) continue;
    const p = []; for (let x = to; x !== u.h; x = from.get(x)) p.push(x); u.path = p.reverse(); u.ord = { k: 'move' }; u.prog = 0; u.goal = to; u.rest = 0;
  }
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
  const avail = units.filter(u => !u.sail && !u.landing && !(u.ord && u.ord.k === 'attack') && !isEngagedDefender(u) && !(u.back != null && u.path && u.path.length && !inSupply(c, u.h)));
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
  const most = opts.most || Math.round(4 * STEP), pr = front.map(h => ({ h, p: 1 + threatAt(c, h) * 0.6 + M.value[h] * 0.04, want: 0, have: 0 }));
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
// attack from front hexes where the odds are good enough. o.press: an offensive under orders, it risks more. Returns { sent: brigades ordered
// to attack, dry: hexes left alone because brigades there would be out of supply, hard: [{ h, R }] hexes left alone for their odds, thr }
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
      if (o.target !== undefined && hexDist(j, o.target) > hexDist(h, o.target) + (o.side || 0.6)) continue;
      if (!feeds(j)) continue;
      let t = targets.get(j); if (!t) targets.set(j, t = []);
      for (const u of us) if (u.t !== 'artillery') t.push(u);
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
      if (foes && beside <= foes && o.target === undefined) continue;
      // and only where it keeps the line together (two of its neighbours already ours)
      let ours = 0; for (let k = 0; k < 6; k++) { const q = M.nb[t.j * 6 + k]; if (q >= 0 && (G.ctrl[q] === c || friendly(c, G.ctrl[q]))) ours++; }
      if (ours < 2) continue;
      const u = att.sort((a, b) => typeOf(b).spd - typeOf(a).spd)[0];
      u.ord = { k: 'attack', h: t.j }; used.add(u); continue;
    }
    const res = battleOdds(att, t.j, t.defs);
    if (res.R >= o.thr) { for (const u of att) { u.ord = { k: 'attack', h: t.j }; used.add(u); } } else hard.push({ h: t.j, R: res.R });
  }
  // artillery on the front supports
  for (const u of units) if (u.t === 'artillery' && fset.has(u.h) && !(u.path && u.path.length)) u.ord = { k: 'support' };
  return { sent: used.size, dry, hard, thr: o.thr };
}
