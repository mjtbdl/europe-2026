/* Europe 2026: armies as the way to fight. Groups of brigades with a commander and one order, reserves and retreats, the answer to an attack,
   plans with allies, and brigades that go home. The screens ask and show, the rules are here. Values: data/rules.json, `armies` */
'use strict';

let ARMYV;
fromData(({ rules: R }) => { ARMYV = R.armies; });

const Army = {
  get BOLD() { return ARMYV.bold; },   // [name, the chance from which it attacks]
  get(id) { return id ? G.armies.find(a => a.id === id) || null : null; },
  units(a) { return G.units.filter(u => u.army === a.id && u.c === G.player); },
  // a.enemy = -1: against everybody we are at war with
  foes(a) { const en = enemiesOf(G.player); return a.enemy >= 0 ? en.filter(e => e === a.enemy) : en; },
  against(a) { return a.enemy >= 0 ? cname(a.enemy) : 'all our enemies'; },
  make(us, o = {}) { const a = { id: G.armies.reduce((m, x) => Math.max(m, x.id), 0) + 1, name: this.name(), mode: 'none', enemy: -1, target: -1, ...o }; G.armies.push(a); for (const u of us) u.army = a.id; if (!a.gen) a.gen = newGeneral(G.player); return a; },
  name() { let n = 1; const s = k => { const e = ['th', 'st', 'nd', 'rd'], v = k % 100; return `${k}${e[(v - 20) % 10] || e[v] || e[0]} Army`; }; while (G.armies.some(a => a.name === s(n))) n++; return s(n); },
  // a name of our own. Two armies never have the same one
  nameNo(a, t) { const n = Cities.clean(t); return !n ? 'Write a name' : G.armies.some(x => x !== a && x.name.toLowerCase() === n.toLowerCase()) ? 'Another army has this name' : ''; },
  rename(a, t) { if (this.nameNo(a, t)) return false; a.name = Cities.clean(t); return true; },
  // Brigades without an army form armies with those that stand near them, about a dozen each
  group(us) {
    const left = us.filter(u => !u.sail), out = []; while (left.length) {
      const x = left.reduce((s, u) => s + hx(u.h), 0) / left.length, y = left.reduce((s, u) => s + hy(u.h), 0) / left.length, far = left.reduce((b, u) => { const d = Math.hypot(hx(u.h) - x, hy(u.h) - y); return !b || d > b.d ? { u, d } : b; }, null).u;
      left.sort((a, b) => hexDist(a.h, far.h) - hexDist(b.h, far.h) || a.id - b.id); out.push(this.make(left.splice(0, left.length <= ARMYV.size * 1.4 ? left.length : ARMYV.size)));
    }
    return out;
  },
  // the army that a new brigade joins: the nearest one that is not full. Computer countries have none
  near(c, h) { if (c !== G.player) return 0; let b = null; for (const a of G.armies) { const l = this.units(a).filter(u => !u.sail); if (!l.length || l.length >= ARMYV.size * 1.5) continue; const d = Math.min(...l.map(u => hexDist(u.h, h))); if (!b || d < b.d) b = { a, d }; } return b ? b.a.id : 0; },
  // Brigades join an army or leave one, and the armies they come from. Who comes under other orders drops the old ones, but nobody runs from a battle that goes on
  drop(u) { for (const x of Landing.list()) if (x.c === u.c && x.st === 'gather' && x.ids.includes(u.id)) x.ids = x.ids.filter(i => i !== u.id); if (!(u.ord && u.ord.k === 'attack')) { u.path = null; u.ord = null; u.prog = 0; } },
  move(us, a) {
    for (const u of us) { const old = this.get(u.army); if (u.army === (a ? a.id : 0)) continue; if ((old && old.mode !== 'none') || (a && a.mode !== 'none')) this.drop(u); u.army = a ? a.id : 0; u.res = a && a.mode === 'reserve' ? u.h + 1 : 0; }
    if (a && a.mode !== 'none') a.last = Math.min(a.last ?? -99, G.day - 3);   // it finds places for the new ones on the next day
  },
  hasOrder(u) { const a = this.get(u.army); return !!(u.res || (!(u.ord && u.ord.g) && (u.ord || (u.path && u.path.length))) || (a && a.mode !== 'none')); },   // ord.g: it defends its place by itself
  idle() { return G.units.filter(u => u.c === G.player && !u.sail && !this.hasOrder(u)); },
  // a new order for the whole army: who stood in reserve because the army did, comes along
  order(a, o) { if (a.mode === 'reserve') for (const u of this.units(a)) u.res = 0; for (const k of ['zone', 'fl', 'wait', 'pz', 'sea', 'still', 'shore', 'way', 'push', 'side', 'gu', 'past', 'cut']) delete a[k]; Object.assign(a, { enemy: -1, target: -1 }, o, { last: -99 }); if (a.mode === 'reserve') for (const u of this.units(a)) u.res = u.h + 1; },

  /* ------------------------------------------------ attacked without orders */
  // everybody without an order goes to the front, in armies. Returns how many brigades
  defend() { const l = this.idle(), n = l.length, own = l.filter(u => !this.get(u.army)); if (own.length) this.group(own); for (const a of new Set(l.map(u => this.get(u.army)))) if (a) this.order(a, { mode: 'front', enemy: -1 }); return n; },
  text(n) { return `${n} brigade${n === 1 ? '' : 's'} without orders form armies, go to the front and hold it. You can change every order later.`; },
  // the two answers of the card, or one when everybody has orders
  answers() { const n = this.idle().length; return n ? [{ label: 'Defend the front', effect: this.text(n), fn: deed('defendAll') }, { label: 'Stay and guard', effect: `${n} brigade${n === 1 ? ' stays where it stands and drives' : 's stay where they stand and drive'} the enemy out of the hexes around ${n === 1 ? 'it' : 'them'}. You can give orders at any time.`, fn: () => { } }] : null; },
  // a war that somebody else brought to us: one card for all of them that begin on the same days
  daily() {
    const P = G.player, W = G.wars.filter(w => (w.a === P || w.b === P) && !w.ask && w.attacker !== P && w.help !== P); if (W.length) {
      for (const w of W) w.ask = 1; const l = this.answers(); if (l) { const e = W.map(w => (w.a === P ? w.b : w.a)); UI.eventCard({ kind: 'war', title: W[0].start < 0 ? 'Our brigades wait for orders' : `War with ${cname(e[0])}`, hex: facing(P, e)[0] ?? M.countries[P].cap, text: `${others(e)} ${e.length > 1 ? 'are' : 'is'} at war with us, and ${this.idle().length} of our brigades have no orders. Without orders they defend only their own hex and the ring around it.`, options: l }); }
    }
    this.reserves(P);
  },

  /* ------------------------------------------------ reserve and retreat */
  // u.res = the hex where it waits, + 1. A brigade in reserve fills gaps in the front by itself, and goes back when others hold the place
  reserve(us, on = true) { for (const u of us) { u.res = on ? u.h + 1 : 0; if (on && !(u.ord && u.ord.k === 'attack')) { u.path = null; u.ord = null; } } },
  reserves(P) {
    if (G.day % 2) return; const R = G.units.filter(u => u.c === P && u.res && !u.sail && !u.landing); if (!R.length) return; const V = ARMYV.reserve, en = enemiesOf(P), org = u => u.org / typeOf(u).org;
    if (!en.length) return; const front = supplied(P, frontHexes(P, en)), F = new Set(front), busy = u => (u.path && u.path.length) || isEngagedDefender(u) || (u.ord && u.ord.k === 'attack'), free = R.filter(u => !busy(u) && org(u) >= V.ready && u.men > fullMen(u) * 0.4), to = new Map(); for (const u of G.units) if (u.c === P && u.path && u.path.length) to.set(u.path[u.path.length - 1], (to.get(u.path[u.path.length - 1]) || 0) + 1);
    // the worst places first: nobody there, or only brigades that are worn out
    const gaps = []; for (const h of front) { if (to.get(h)) continue; const l = uAt(h).filter(u => u.c === P), fit = l.filter(u => org(u) >= V.worn), threat = threatAt(P, h); if (fit.length && (l.length > fit.length ? !battles.has(h) || fit.length > 1 : true) && !(battles.has(h) && l.reduce((s, u) => s + org(u), 0) / l.length < V.worn + 0.15)) continue; gaps.push({ h, v: threat + (l.length ? 0 : 3) + M.value[h] * 0.1 }); }
    gaps.sort((a, b) => b.v - a.v); let paths = 8;
    for (const g of gaps) { let b = null; for (const u of free) { const d = hexDist(u.h, g.h), only = F.has(u.h) && !uAt(u.h).some(x => x.c === P && x !== u && org(x) >= V.worn); if (d === 0 || only || d > ringsOf(V.far)) continue; if (!b || d < b.d) b = { u, d }; } if (!b || paths-- <= 0) continue; const p = findPath(P, b.u.h, g.h, 6000, true); free.splice(free.indexOf(b.u), 1); if (p && p.length) { b.u.path = p; b.u.goal = g.h; b.u.ord = { k: 'move' }; b.u.prog = 0; } }
    // back to where it waited: the gap is closed by others, or it is tired and not alone
    for (const u of R) { const home = u.res - 1; if (u.h === home || busy(u) || paths <= 0) continue; const mates = uAt(u.h).some(x => x.c === P && x !== u && !x.res && org(x) >= V.worn); if (F.has(u.h) && !(mates && (org(u) < V.tired || !battles.has(u.h)))) continue; if (G.ctrl[home] !== P) { u.res = u.h + 1; continue; } paths--; const p = findPath(P, u.h, home, 6000, true); if (p && p.length) { u.path = p; u.goal = home; u.ord = { k: 'move' }; u.prog = 0; } else u.res = u.h + 1; }
  },
  // Where a brigade goes that retreats: the nearest land of ours with supply, two hexes from every enemy. [hexes of the way], or null
  wayBack(u) {
    const c = u.c, foes = x => { for (let k = -1; k < 6; k++) { const j = k < 0 ? x : M.nb[x * 6 + k]; if (j >= 0 && (atWar(c, G.ctrl[j]) || uAt(j).some(y => fights(c, y.c)))) return true; } return false; }, from = new Map([[u.h, -1]]); let q = [u.h];
    for (let d = 0; d < ringsOf(20) && q.length; d++) { const n = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || from.has(j) || !canEnter(c, j) || atWar(c, G.ctrl[j]) || uAt(j).some(x => fights(x.c, c))) continue; from.set(j, h); n.push(j); if (!foes(j) && room(c, j) > 0 && inSupply(c, j)) { const p = []; for (let x = j; x !== u.h; x = from.get(x)) p.push(x); return p.reverse(); } } q = n; } return null;
  },
  // they walk back and stay in reserve there. Returns how many found a way
  retreat(us) { let n = 0; for (const u of us) { if (u.sail || u.landing) continue; const p = this.wayBack(u); if (!p) continue; n++; u.path = p; u.goal = p[p.length - 1]; u.ord = { k: 'move' }; u.prog = 0; u.res = u.goal + 1; } return n; },

  /* ------------------------------------------------ brigades go home (WAR-45) */
  // what it brings and what it costs: { n, men, money, upkeep a year, calm: countries that like it, dare: [[country, their strength for one of ours before, after]] }
  homeSum(us) {
    const c = us[0].c, V = ARMYV.home, men = Math.round(us.reduce((s, u) => s + u.men * (V.men + (u.old || u.merc ? 0 : FORCEV.people - 1)), 0)), e = G.ec[c], all = Causes.power(c), gone = us.reduce((s, u) => s + unitPower(u), 0) * e.equip, left = Math.max(1, all - gone), calm = [], dare = [];
    for (const k of Pol.neighbours(c)) { if (!isState(k) || atWar(c, k)) continue; const p = Causes.seen(c, k); if (Pol.allied(c, k)) continue; if (p < all * 1.2 && Pol.rel(c, k) < 60) calm.push(k); if (p / left > 0.8 && Pol.rel(c, k) < 20) dare.push([k, p / Math.max(1, all), p / left]); }
    return { n: us.length, men, old: Math.round(us.reduce((s, u) => s + (u.old ? u.men * V.men : 0), 0)), money: us.reduce((s, u) => s + (u.merc || u.old ? 0 : trainCost(c, u.t) * u.men / typeOf(u).men), 0) * V.back * Math.min(1, e.equip), ...this.upkeep(us), calm, share: gone / Math.max(1, all), dare: dare.sort((a, b) => b[2] - a[2]) };
  },
  // what these brigades cost a year: { wages, repair, upkeep }
  upkeep(us) { const s = { men: 0, gear: 0, mercs: 0 }, c = us[0].c; for (const u of us) if (u.merc) s.mercs++; else { s.men += Force.paid(u.t, u.men); s.gear += Force.gear(c, u.t); } const n = Force.need(c, s); return { wages: n.wages, repair: n.gear, upkeep: n.all }; },
  homeNo(us) { return !us.length ? 'No brigades' : us.some(u => u.sail) ? 'They are at sea' : us.some(u => isEngagedDefender(u) || (u.ord && u.ord.k === 'attack' && battles.has(u.ord.h))) ? 'They are in a battle' : us.some(u => G.ctrl[u.h] !== u.c) ? 'They are not on our own land' : ''; },
  goHome(us) {
    if (this.homeNo(us)) return null; const c = us[0].c, s = this.homeSum(us), S = new Set(us); G.units = G.units.filter(u => !S.has(u)); G.cs[c].mp += s.men - s.old; if (s.old) CallUp.move(c, -s.old); G.ec[c].debt -= s.money; rebuildIndex(); Causes._a = null; dirtyMap = true;
    for (const k of s.calm) Pol.addRel(k, c, Math.min(10, s.share * ARMYV.home.calm * 2), 0, 'Brigades sent home'); G.armies = G.armies.filter(a => c !== G.player || a.mode !== 'none' || G.units.some(u => u.army === a.id) || !us.some(u => u.army === a.id)); return s;
  },
  // how many brigades c had before the war, or on the first day
  usual: c => (G.army0 || {})[c] || Causes.brigades(c),
  // how large the army is, and why: '80 brigades, at war: 24 usual, 56 raised for the war'
  sizeText(c, n = Causes.brigades(c)) { const u = this.usual(c), t = `${n} brigade${n === 1 ? '' : 's'}`; return enemiesOf(c).length && n > u ? `${t}, at war: ${u} usual, ${n - u} raised for the war` : t; },
  // should a computer country send a brigade home? [[text, points]], above 0 yes
  homeWhy(c) {
    const V = ARMYV.home, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, usual = this.usual(c), n = Causes.brigades(c), y = AI.years(c), f = Causes.danger(c), all = Math.max(1, Causes.power(c)), size = k => Math.min(1, 2 * Causes.seen(c, k) / all); add('No government does it lightly', -V.start); add('The army is larger than before the war', Math.max(0, n - usual) / (usual + 2) * V.more); if (y < V.years) add('It cannot pay for the army for long', (1 - y / V.years) * V.debts); if (n < usual) add('The army is smaller than it used to be', -(1 - n / usual) * V.more * 3);
    if (f) add(`It fears ${cname(f.k)}`, -Math.min(1.5, f.v) * V.fear); for (const k of Pol.neighbours(c)) { const x = World2.flash(c, k); if (x) add(`The dispute over ${x.place}`, -x.heat * V.dispute * size(k)); if (Mass.find(k, c)) add(`Brigades of ${cname(k)} at its border`, -V.fear * size(k)); }
    { const E = ARMYV.enough, t = G.cs[c].fresh; if (AI.have(c) - E.brigade < AI.enough(c, f) * E.spare) add('It needs them against its enemies', -100); if (t != null) add('It has only just trained new ones', -V.fresh * Math.max(0, 1 - (G.day - t) / 730)); }
    if (G.aiPlan && G.aiPlan[c]) add('It has plans of its own', -100); if ((G.so[c] || {}).stab < 35) add('It needs the army at home', -V.trouble); const soldiers = Soc.families(c); add('Families want their sons back', Math.max(0, soldiers.anger) * 1.5); return L;
  },
  monthly() {
    const A = G.army0 || (G.army0 = {}); for (let c = 0; c < NC(); c++) {
      if (!isState(c) || !G.ec[c]) continue; const n = Causes.brigades(c); if (A[c] == null) A[c] = n; if (c === G.player || enemiesOf(c).length || n < 2) continue; const L = this.homeWhy(c), s = Causes.sum(L); if (s <= 0) continue; const held = Mass.held(c), l = G.units.filter(u => u.c === c && !u.sail && !held.has(u.id) && !Pass.isBase(u) && G.ctrl[u.h] === c && !this.homeNo([u])).sort((a, b) => (b.old || 0) - (a.old || 0) || a.men / fullMen(a) - b.men / fullMen(b) || a.id - b.id).slice(0, Math.max(1, Math.round(Math.min(40, s) / 400 * n)));
      if (l.length) { G.cs[c].queue = G.cs[c].queue.filter(q => (q.r ? true : (G.cs[c].mp += Force.men(q.t), false))); this.goHome(l); if (l.length >= 3 || l.length > n * 0.1) News.tell('troops', [c], `${cname(c)} sends ${l.length} brigade${l.length > 1 ? 's' : ''} home. Reason: ${lowFirst(L.sort((a, b) => b[1] - a[1])[0][0])}`, M.countries[c].cap, { to: 'log' }); }
    }
  },
  start() { const P = G.player, us = G.units.filter(u => u.c === P && G.ctrl[u.h] === P); if (us.length) this.group(us); G.army0 = {}; for (const u of G.units) G.army0[u.c] = (G.army0[u.c] || 0) + 1;
    for (const c in G.army0) { const d = defOf(+c); if (d.atWar) G.army0[c] = Math.max(1, Math.round(G.army0[c] * d.atWar.soldiersBefore / d.soldiers)); } },
};

/* ---------------------------------------------------------------- brigades without orders defend their place */
// The place is the hex where a brigade stands and those of the six around it that were ours: u.gd = [hex, one bit for each neighbour]. An enemy there is
// attacked when we would likely win, without leaving the own hex. An empty hex that was lost is taken back by one brigade, which then comes home.
// Nobody goes over the old border. What a brigade does by itself has ord.g, so it still counts as one without orders.
// The brigades of an army that holds a front do the same, and so do those of an army on its way to a goal that have nothing else to do. There the army
// says where they stand: they don't walk home by themselves. Brigades in reserve do it too, and Army.reserves brings them back to where they wait
const Ward = {
  foe(c, h) { return uAt(h).some(x => !x.sail && fights(c, x.c)); },
  ours(c, h) { return G.ctrl[h] === c || friendly(c, G.ctrl[h]); },
  fit(u) { const V = ARMYV.guard; return u.t !== 'artillery' && u.org >= typeOf(u).org * V.ready && u.men > fullMen(u) * V.men; },
  // may u leave its hex for some days? Not as the last one when the enemy is near. all: never as the last one
  spare(u, all) { return (!all && !nearFoe(u.c, u.h)) || uAt(u.h).some(x => x !== u && x.c === u.c && this.fit(x) && !(x.path && x.path.length) && !(x.ord && x.ord.walk)); },
  look(u) {
    const c = u.c, old = u.gd; let m = old && old[0] === u.h ? old[1] : 0;
    for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j < 0 || M.ctype[j] !== 2) continue; if (this.ours(c, j) || (old && old[0] === j)) m |= 1 << k; else if (!fights(c, G.ctrl[j])) m &= ~(1 << k); } u.gd = [u.h, m];
  },
  led(u) { if (u.res) return true; const a = u.c === G.player && Army.get(u.army); return !!a && a.mode !== 'none'; },
  go(u, h) { u.path = [h]; u.goal = h; u.ord = { k: 'move', g: 1 }; u.prog = 0; },
  player(P, held) {
    const none = new Set([0]), l = []; for (const a of G.armies) if (a.mode === 'none' || a.mode === 'front') none.add(a.id);
    for (const u of G.units) if (u.c === P) { if (u.sail || held.has(u.id) || (u.army && !u.res && !none.has(u.army))) { if (!(u.army && !u.sail && !held.has(u.id) && (Army.get(u.army) || {}).mode === 'offensive')) u.gd = 0; } else l.push(u); } this.run(P, l);
  },
  run(c, us) {
    const V = ARMYV.guard, home = [], hit = new Map(), lost = new Map(), help = new Map(), put = (m, j, u) => { let l = m.get(j); if (!l) m.set(j, l = []); l.push(u); };
    for (const u of us) {
      if (u.sail || u.landing) continue; const way = u.path && u.path.length; if ((u.ord || way) && !(u.ord && u.ord.g)) { u.gd = 0; continue; }   // it has other orders
      if (u.ord && u.ord.k === 'attack' && !u.ord.walk && !this.foe(c, u.ord.h)) u.ord = null;
      if (!u.gd) this.look(u); if (way || isEngagedDefender(u)) continue; const at = u.gd[0];
      if (u.h !== at && !this.led(u)) {   // it is out: back when the hex is ours again, or when they are too many to take it. After a retreat it stays where it is
        if (u.ord && u.ord.k === 'attack') continue; const o = G.occ[u.h]; if (!this.ours(c, u.h) && o && o.c === c && o.st !== 2) continue;
        if (hexDist(u.h, at) === 1 && !(u.ret != null && G.day - u.ret <= 1) && this.ours(c, at) && !this.foe(c, at) && room(c, at) > 0) { this.go(u, at); continue; }
      }
      this.look(u); if (u.t === 'artillery') u.ord = nearFoe(c, u.h) ? { k: 'support', g: 1 } : null; else if (!u.ord) home.push(u);
    }
    for (const u of home) if (this.fit(u)) for (let k = 0; k < 6; k++) {
      if (!(u.gd[1] >> k & 1)) continue; const j = M.nb[u.h * 6 + k]; if (this.foe(c, j)) put(hit, j, u); else if (!this.ours(c, j)) put(lost, j, u); else { const b = battles.get(j); if (b && b.dc === c) put(help, j, u); }
    }
    const used = new Set(), team = l => l.filter(u => !used.has(u));
    // enemies on our land: the strongest first, until the victory is likely enough
    for (const [j, l] of hit) {
      const defs = uAt(j).filter(x => !x.sail && fights(c, x.c)), now = G.units.filter(u => u.c === c && u.ord && u.ord.k === 'attack' && u.ord.h === j), p = new Map(l.map(u => [u, attackPower(u, j)])), more = []; let f = now.length ? Battle.forecast(now, j, defs).p : 0;
      for (const u of team(l).sort((a, b) => p.get(b) - p.get(a) || a.id - b.id)) { if (f >= V.sure || now.length + more.length >= Math.round(BATTLE.width * STEP)) break; more.push(u); f = Battle.forecast(now.concat(more), j, defs).p; }
      if (f >= V.chance) for (const u of more) { u.ord = { k: 'attack', h: j, g: 1, stay: 1 }; used.add(u); }
    }
    // empty land that was ours: one brigade goes, when they have not more brigades around it than we
    for (const [j, l] of lost) {
      if (room(c, j) <= 0 || uAt(j).some(x => x.c === c) || G.units.some(u => u.c === c && u.ord && u.ord.k === 'attack' && u.ord.h === j) || !wouldSupply(c, j)) continue; let foes = 0, own = 0;
      for (let k = 0; k < 6; k++) { const q = M.nb[j * 6 + k]; if (q >= 0) for (const x of uAt(q)) if (x.org > typeOf(x).org * 0.25) { if (x.c === c) own++; else if (fights(c, x.c)) foes++; } }
      const u = own >= foes && team(l).find(x => this.spare(x)); if (u) { u.ord = { k: 'attack', h: j, walk: 1, g: 1 }; used.add(u); }
    }
    // our brigades next to them are losing a battle: one a day goes to help
    for (const [j, l] of help) { if (room(c, j) <= 0 || (Battle.now(j) || { p: 0 }).p < 0.5) continue; const u = team(l).find(x => this.spare(x, true)); if (u) { this.go(u, j); used.add(u); } }
  },
};

/* ---------------------------------------------------------------- the sides of an offensive, and a line to push to */
// While an army goes for a goal, a part of it (armies.sides.share) stays behind for the front that it leaves (a.side) and for the open sides of the attack.
// a.gu: the numbers of these brigades. They go where the enemy is strongest and no other brigade of ours stands
const Flank = {
  start(a, us, front) { const near = new Set(); for (const u of us) for (const h of Sea.ring(u.h, 1)) near.add(h); a.side = front.filter(h => near.has(h)); },
  // the hexes that an enemy brigade could reach soon: nobody has to watch the others
  near(P, reach) { const s = new Set(), at = new Set(); for (const u of G.units) if (!u.sail && u.t !== 'artillery' && fights(P, u.c)) at.add(u.h); for (const x of at) for (const h of Sea.ring(x, ringsOf(reach))) s.add(h); return s; },
  // team: the brigades of the army on land. posts: where the attack starts. Gives those that attack
  run(a, team, front, posts, plan) {
    const V = ARMYV.sides, P = G.player, n = Math.floor(team.length * V.share), old = new Set(a.gu || []); if (!plan) return team.filter(u => !old.has(u.id));
    const side = new Set((a.side || []).flatMap(h => Sea.ring(h, 1))), come = this.near(P, V.come), goal = new Set(posts), reach = ringsOf(V.reach), ends = posts.filter((h, i) => i % 3 === 0), other = h => uAt(h).some(u => u.c === P && u.army !== a.id && Ward.fit(u) && !(u.path && u.path.length));
    const all = supplied(P, front).filter(h => !goal.has(h) && !other(h) && (side.has(h) || ends.some(p => hexDist(p, h) <= reach))).filter(h => come.has(h)).map(h => ({ h, v: threatAt(P, h) + (side.has(h) ? 0.5 : 0) })).sort((x, y) => y.v - x.v || x.h - y.h).slice(0, n);
    // one brigade for each place, two against a strong enemy. Who stands there already or is on the way comes first
    const free = new Set(team.filter(u => u.t !== 'artillery' && !(u.ord && u.ord.k === 'attack' && !u.ord.g) && !u.rest)), gu = []; let left = n;
    for (let r = 0; r < 2 && left > 0; r++) for (const x of all) {
      if (left <= 0) break; if (r && x.v < V.two) continue; let b = null, bd = 1e9;
      for (const u of free) { const d = hexDist(u.h, x.h) - (old.has(u.id) ? 2 : 0) - (u.goal === x.h ? 2 : 0); if (d < bd) { bd = d; b = u; } }
      if (!b) break; free.delete(b); gu.push(b); left--;
    }
    a.gu = gu.map(u => u.id); if (gu.length) assignToFront(P, gu, all.map(x => x.h), { player: true, most: 2 }); const S = new Set(a.gu); return team.filter(u => !S.has(u.id));
  },
};
// An army goes forward to a line that was drawn in enemy land, over its whole width, and holds it then.
// a.push = { l: hexes of the line, z: all land between our front and the line, the nearest first, fl: the line on the map }
const Push = {
  hexes(pts) { const s = new Set(); for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (M.HEX * 0.5))); for (let k = 0; k <= n; k++) { const h = worldToHex(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); if (h >= 0) s.add(h); } } return [...s]; },
  thin(pts) { return pts.length > 40 ? pts.filter((_, i) => i % Math.ceil(pts.length / 40) === 0 || i === pts.length - 1) : pts; },
  front(P, en) { return [...new Set(frontHexes(P, en).concat(Pass.hostFront(P, en, true)))]; },
  // what the army would take, or the reason why not
  plan(pts) {
    const P = G.player, en = enemiesOf(P), foe = h => M.ctype[h] === 2 && atWar(P, G.ctrl[h]), line = pts.length < 2 ? [] : this.hexes(pts).filter(foe); if (line.length < 2) return 'Draw a longer line, in the land of an enemy';
    // steps from our front through enemy land, then back from the line by the shortest ways
    const D = new Map(); let q = []; for (const h of this.front(P, en)) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && foe(j) && !D.has(j)) { D.set(j, 1); q.push(j); } }
    for (let d = 2; q.length; d++) { const n = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !D.has(j) && foe(j)) { D.set(j, d); n.push(j); } } q = n; }
    const l = line.filter(h => D.has(h)); if (!l.length) return 'No road leads there from our front'; const z = new Set(l); for (const h of z) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && D.get(j) === D.get(h) - 1) z.add(j); }
    const by = new Set([...z].map(h => G.ctrl[h])); return { l, z: [...z].sort((x, y) => D.get(x) - D.get(y) || x - y), enemy: by.size === 1 ? [...by][0] : -1, target: l[l.length >> 1] };
  },
  order(a, pts) { const p = this.plan(pts); if (typeof p === 'string') { UI.notify(p, 'info'); return false; } Army.order(a, { mode: 'offensive', enemy: p.enemy, target: p.target }); a.push = { l: p.l, z: p.z, fl: this.thin(pts) }; return true; },
  left(a) { return a.push.z.filter(h => atWar(G.player, G.ctrl[h])); },
  // land that we or a friend hold now. What only became neutral, by a peace of others, nobody took
  got(a) { const P = G.player; return a.push.z.filter(h => G.ctrl[h] === P || friendly(P, G.ctrl[h]) || Pol.allied(P, G.ctrl[h])); },
  text(a) { const n = a.push.z.length; return `Pushes to a line at ${nearPlaceName(a.target).replace(/^near /, '')}: ${this.got(a).length} of ${hexesTxt(n)} taken`; },
  // the line is reached: the army holds what it took
  done(a) {
    const s = a.st || { d: G.day, won: 0, lost: 0 }, d = Math.max(1, G.day - s.d), p = a.push, h = a.target, z = new Set(p.z), got = this.got(a).length, all = got === p.z.length, at = nearPlaceName(h).replace(/^near /, ''); for (const x of p.z) for (const j of Sea.ring(x, 1)) z.add(j);
    const t = all ? `${a.name} reached its line` : `${a.name} ends its push`, end = all ? `${a.name} reached its line at ${at} and holds it` : `${a.name} stops at ${at}: the rest of the land belongs to a country that is not our enemy any more`;
    Res.done(t, null, null, 't', { h, go: ['military', 'Armies'], l: [repRow('Land taken', '', all ? hexesTxt(got) : `${got} of ${hexesTxt(p.z.length)}`, got ? 1 : 0), repRow('Attacks won and failed', '', `${s.won} and ${s.lost}`, Math.sign(s.won - s.lost))], note: `It took ${d} day${d > 1 ? 's' : ''}. The army holds ${all ? 'the line' : 'the front'} now.` });
    Army.order(a, { mode: 'front', enemy: a.enemy }); if (got) { a.zone = [...z].filter(x => G.ctrl[x] === G.player || friendly(G.player, G.ctrl[x])); a.fl = p.fl; } UI.notify(end, all ? 'good' : 'info', h); logMsg(end, all ? 'good' : 'info', h);
  },
};

/* ---------------------------------------------------------------- plans with allies: who attacks where */
// G.dip.plans: [{ a: who asked, k: who does it, e: against whom, h: the place, s, until, how: 'attack' or 'hold' }]
const Plans = {
  list() { return G.dip.plans || (G.dip.plans = []); },
  of(k) { return this.list().find(p => p.k === k); },
  // who fights the same enemy with us
  friends(e, P = G.player) { return enemiesOf(e).filter(k => k !== P && isState(k) && !atWar(P, k)); },
  // the nearest brigades of k that could go there: [brigade, km]
  team(k, h) { const held = Mass.held(k), sea = Landing.held(k); return G.units.filter(u => u.c === k && !u.sail && !held.has(u.id) && !sea.has(u.id) && !Pass.isBase(u)).map(u => [u, hexDist(u.h, h) * M.HEX]).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id); },
  no(k, h, how, P = G.player) { const e = G.ctrl[h]; return !isState(k) ? 'Not possible' : how === 'attack' && !atWar(k, e) ? `They are not at war with ${cname(e)}` : how === 'hold' && !enemiesOf(k).some(x => atWar(P, x)) ? 'They fight none of our enemies' : how === 'hold' && G.ctrl[h] !== k && !friendly(k, G.ctrl[h]) ? 'They may not enter this place' : !Causes.brigades(k) ? 'They have no brigades' : ''; },
  why(k, h, how, P = G.player) {
    const V = ARMYV.plan, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, e = G.ctrl[h], f = Fav.of(P, k), us = P === G.player, T = this.team(k, h), n = Math.max(1, Math.round(T.length * V.team)), km = T.length ? T.slice(0, n).reduce((s, x) => s + x[1], 0) / Math.min(n, T.length) : 9999;
    add('Its generals have plans of their own', -V.start); add(Pol.rel(k, P) >= 0 ? `It likes ${us ? 'us' : cname(P)}` : `It dislikes ${us ? 'us' : cname(P)}`, Pol.rel(k, P) * V.friend); if (Pol.allied(k, P)) add('We are allies', V.ally); add(f > 0 ? 'It owes us favours' : 'We owe it favours', f * FAVV.counts);
    add(km < 250 ? 'Its brigades stand near' : 'Its brigades are far away', km < 250 ? V.near * (1 - km / 250) : -Math.min(V.far, (km - 250) * V.km)); if (how === 'attack' && G.dip.claims.some(x => x.c === k && x.t === e && cbHas(x, h))) add('It claims this place itself', V.claim); if (how === 'hold' && G.ctrl[h] === k) add('It is its own land', V.claim);
    const lost = Math.max(0, ...Will.wars(k).map(w => occupiedShareOf(w, k) || 0)); add('The enemy stands in its own land', -Math.min(1, lost * 5) * V.danger); add('It fights other wars', -Causes.tied(k, e) * V.danger); add('Its people are tired of war', -G.cs[k].exh * V.tired); return L;
  },
  // the answer. { ok, L }
  ask(k, h, how) { const P = G.player; if (this.no(k, h, how)) return { ok: false, L: [] }; const L = this.why(k, h, how), ok = Causes.sum(L) > 0; if (ok) { const e = how === 'attack' ? G.ctrl[h] : enemiesOf(k).find(x => atWar(P, x)); G.dip.plans = this.list().filter(p => p.k !== k); this.list().push({ a: P, k, e, h, how, s: G.day, until: G.day + ARMYV.plan.days }); Fav.add(k, P, ARMYV.plan.favour); AI.lastAssign[k] = -99; } return { ok, L }; },
  end(p, t, kind) { G.dip.plans = this.list().filter(x => x !== p); if (t && p.a === G.player) { UI.notify(t, kind, p.h); logMsg(t, kind, p.h); } },
  // Every day for a computer country with a plan: its nearest brigades go there and attack. Returns those that the plan holds
  run(k, mine, D) {
    const p = this.of(k); if (!p) return null; const place = nearPlaceName(p.h).replace(/^near /, ''), N = cname(k), us = [k, p.a];
    if (p.how === 'attack' && us.includes(G.ctrl[p.h])) { this.end(p, `${N} has taken ${place}, as we agreed`, 'good'); return null; } if (G.day > p.until) { this.end(p, `${N} goes back to its own plans. The agreement about ${place} is over`, 'info'); return null; } if (!atWar(k, p.e)) { this.end(p); return null; }
    const T = this.team(k, p.h).map(x => x[0]).filter(u => mine.includes(u)), team = T.slice(0, Math.max(1, Math.min(2 * STACK, Math.round(T.length * ARMYV.plan.team)))); if (!team.length) return null; const land = supplied(k, frontHexes(k, [p.e]).concat(Pass.hostFront(k, [p.e])));
    if (p.how === 'hold') { const at = Sea.ring(p.h, 1).filter(h => canEnter(k, h) && !atWar(k, G.ctrl[h])); if (at.length && G.day % 2 === 0) assignToFront(k, team, at, { paths: 6, most: STACK }); return new Set(team); }
    const front = land.sort((x, y) => hexDist(x, p.h) - hexDist(y, p.h)).slice(0, Math.max(2, Math.ceil(team.length / (2 * STEP)))); if (!front.length) return null; if (G.day % 2 === 0) assignToFront(k, team, front, { paths: 6, most: STACK });
    attackStep(k, team, front, { thr: D.thr - ARMYV.plan.less, miss: 0, coordinate: true, target: p.h, press: true, side: 0.6 }); return new Set(team);
  },
  text(p) { const n = G.units.filter(u => u.c === p.k && !u.sail && hexDist(u.h, p.h) <= ringsOf(6)).length; return `${p.how === 'hold' ? 'Holds' : 'Attacks toward'} ${nearPlaceName(p.h).replace(/^near /, '')} until ${dateStr(p.until)}. ${n} brigade${n === 1 ? '' : 's'} near it.`; },
};
onDay(9, () => Army.monthly());
saveStep('fighting', () => { for (const a of G.armies || []) { delete a.wait; delete a.thr; } for (const w of G.wars) w.ask = 1; });
