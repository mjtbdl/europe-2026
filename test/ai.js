/* Europe 2026 — military AI (rival countries) and automation for the player's armies */
'use strict';

// standing posture: higher means the country attacks only with better odds (Ukraine fights mainly on the defensive in 2026)
const POSTURE = { UKR: 0.8, RUS: 1.1 };
const AI = {
  lastAssign: {},     // country -> day
  tick() {
    const D = DIFF[G.diff] || DIFF.normal;
    const warring = new Set(); for (const w of G.wars) { warring.add(w.a); warring.add(w.b); }
    for (const c of warring) {
      if (c === G.player) continue;
      const en = enemiesOf(c);
      const mine = G.units.filter(u => u.c === c && !u.sail && !(typeof Pass !== 'undefined' && Pass.isBase(u)));
      if (!mine.length) continue;
      const due = (G.day - (this.lastAssign[c] ?? -99)) >= D.every;
      const front = frontHexes(c, en);
      // brigades it can spare help on a friend's front
      const X = typeof Pass !== 'undefined' ? Pass.expedition(c, mine, front, en) : null;
      pullBack(c, mine);
      if (due) { this.lastAssign[c] = G.day; assignToFront(c, X ? mine.filter(u => !X.team.has(u)) : mine, supplied(c, front), { keepCapital: true }); if (X) assignToFront(c, [...X.team], X.front, { paths: 3, nodes: 10000, fail: X.fail }); }
      withdrawFromSalients(c, mine, D);
      attackStep(c, mine, X ? front.concat(X.front) : front, { thr: D.thr + (POSTURE[M.countries[c].a3] || 0) + (Will.of(c) < WILL.worn ? WILL.careful : 0), miss: D.miss, coordinate: G.diff !== 'easy' });
      this.recruit(c);
    }
    this.playerArmies();
  },
  onWar(a, b) { this.lastAssign[a] = -99; this.lastAssign[b] = -99; },
  recruit(c) {
    const cs = G.cs[c];
    if (cs.queue.length >= trainingSlots(c) || cs.mp < MEN * 2) return;
    const e = G.ec && G.ec[c];
    if (e) { if ((e.last.balance < -0.06 * e.gdp && rnd() < 0.8) || e.equip < 0.95) return; }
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
        if (a.mode === 'offensive') {
          if (G.ctrl[a.target] === P) { a.mode = 'front'; UI.notify(`${a.name} reached its objective ${nearPlaceName(a.target)}`, 'good', a.target); logMsg(`${a.name} reached ${nearPlaceName(a.target)}`, 'good', a.target); continue; }
          front.sort((x, y) => hexDist(x, a.target) - hexDist(y, a.target));
        }
        pullBack(P, us);
        let posts = supplied(P, front); if (a.mode === 'offensive') posts = posts.slice(0, Math.max(3, Math.ceil(us.length / 2)));
        if ((G.day - (a.last ?? -99)) >= 2) { a.last = G.day; assignToFront(P, us, posts, { player: true, most: a.mode === 'offensive' ? STACK : 4 }); if (a.mode === 'offensive') relieve(P, us, posts); }
        // an army on the offensive keeps the pressure up: brigades attack again at half organisation, and after three quiet days at worse odds and to the side
        if (a.mode === 'offensive') { const quiet = (a.still || 0) >= 3; this.waiting(a, us, posts, attackStep(P, us, front, { thr: (a.thr || 1) * (quiet ? 0.85 : 1), miss: 0, coordinate: true, target: a.target, only: a.enemy, press: true, side: quiet ? 1.6 : 0.6 })); }
        else for (const u of us) if (u.t === 'artillery') u.ord = u.ord && u.ord.k === 'move' ? u.ord : { k: 'support' };
      }
    }
  },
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
// brigades under orders of the computer or of an army that ran out of supply go back to the nearest hex that has it, at most 14 steps away
function pullBack(c, units) {
  for (const u of units) {
    if (u.sail || u.landing || u.sup > 5 || (u.back != null && G.day - u.back < 6) || isEngagedDefender(u) || inSupply(c, u.h)) continue;
    const from = new Map([[u.h, -1]]); let q = [u.h], to = -1; u.back = G.day;
    for (let d = 0; d < 14 && q.length && to < 0; d++) {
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
// a full hex at the front holds only six: tired brigades of an offensive step back and rested ones from behind take their place
function relieve(c, units, posts) {
  const line = new Set(posts), idle = u => !u.sail && !u.landing && u.t !== 'artillery' && !(u.ord && u.ord.k === 'attack') && !isEngagedDefender(u), fresh = units.filter(u => !line.has(u.h) && idle(u) && u.org >= typeOf(u).org * 0.9 && u.men >= fullMen(u) * 0.5);
  for (const h of posts) {
    if (!fresh.length) return; if (room(c, h) > 0 || !nearFoe(c, h)) continue;
    const back = [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0 && !line.has(j) && G.ctrl[j] === c), tired = uAt(h).filter(u => u.army && units.includes(u) && idle(u) && !(u.path && u.path.length) && u.org < typeOf(u).org * 0.5);
    for (const u of tired) {
      const to = back.find(j => room(c, j) > 0), r = fresh.filter(x => hexDist(x.h, h) <= 4).sort((x, y) => hexDist(x.h, h) - hexDist(y.h, h))[0]; if (to == null || !r) break;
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
  const most = opts.most || 4, pr = front.map(h => ({ h, p: 1 + threatAt(c, h) * 0.6 + M.value[h] * 0.04, want: 0, have: 0 }));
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
  // greedy nearest matching
  free.sort((a, b) => a.id - b.id);
  let pathBudget = opts.paths || (opts.player ? 60 : 40);
  for (const u of free) {
    let best = null, bd = 1e9;
    for (const f of need) { if (f.have >= f.want) continue; const d = hexDist(u.h, f.h); if (d < bd) { bd = d; best = f; } }
    if (!best) break;
    if (best.h === u.h) { best.have++; u.goal = u.h; continue; }
    if (pathBudget-- <= 0) break;
    const p = findPath(c, u.h, best.h, opts.nodes || 9000, opts.player || opts.paths || G.ctrl[u.h] !== c ? true : 'home');
    if (!p) { if (opts.fail) { opts.fail(); break; } continue; }
    best.have++; u.goal = best.h; u.path = p; u.ord = { k: 'move' }; u.prog = 0;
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
      let k2 = G.ctrl[j]; if (!atWar(c, k2)) { const x = typeof Pass !== 'undefined' && Pass.guests.has(j) ? uAt(j).find(u => atWar(u.c, c)) : null; if (!x) continue; k2 = x.c; }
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
    if (o.target !== undefined) score += 2 / (1 + hexDist(j, o.target));
    return { j, defs, score };
  }).sort((a, b) => b.score - a.score);
  for (const t of order) {
    if (o.miss && rnd() < o.miss) continue;
    let cand = targets.get(t.j).filter(u => !used.has(u));
    if (!o.coordinate) { const h0 = cand.length ? cand[0].h : -1; cand = cand.filter(u => u.h === h0); }
    if (!cand.length) continue;
    // never strip a front hex bare when its own neighbours hold enemy troops
    const byH = new Map(); for (const u of cand) { let a = byH.get(u.h); if (!a) byH.set(u.h, a = []); a.push(u); }
    let att = [];
    for (const [h, us] of byH) {
      const home = uAt(h).filter(x => x.c === c);
      const threatened = threatAt(c, h) > 0.1;
      const keep = (threatened && home.length === us.length && t.defs.length && !o.press) ? 1 : 0;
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
