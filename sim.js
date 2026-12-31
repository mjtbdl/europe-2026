/* Europe 2026 — simulation: one in-game day per tick */
'use strict';

// systems that run once a month on their own day of the month
const DAYHOOKS = {};
function onDay(d, f) { (DAYHOOKS[d] = DAYHOOKS[d] || []).push(f); }
let battles = new Map();   // target hex -> {att:[ids], def:[ids], R, days}
let dirtyMap = true;       // hex data changed -> re-upload texture
const FX = { flips: [] };

function typeOf(u) { return TYPES[u.t]; }
// a brigade beyond the reach of our supply lives on what it carries, and gets weaker as that runs out
function fedMul(u) { return u.out > 0 ? BATTLE.cutOff : u.sup < BATTLE.low ? BATTLE.cutOff + (1 - BATTLE.cutOff) * (0.5 + 0.5 * Math.max(0, u.sup) / BATTLE.low) : 1; }
function eff(u) {
  const T = typeOf(u);
  return (u.men / T.men) * (BATTLE.base + (1 - BATTLE.base) * Math.max(0, u.org) / T.org) * fedMul(u) * (1 + BATTLE.experience * u.exp) * Will.mul(u.c);
}
function homeBonus(c, h) { return 1 + 0.2 * M.tshare[c][M.terrain[h]] + (G.owner[h] === c ? 0.05 : 0); }
function techAtk(u) {
  if (!G.ec || !G.ec[u.c]) return 1;
  const c = u.c; let m = 1 + techFx(c, 'allA');
  if (u.t === 'infantry' || u.t === 'sf') m += techFx(c, 'infA');
  if (u.t === 'armour') m += techFx(c, 'armA') + techFx(c, 'mobA');
  if (u.t === 'mech') m += (techFx(c, 'armA') + techFx(c, 'infA')) / 2 + techFx(c, 'mobA');
  if (u.t === 'artillery') m += techFx(c, 'artA');
  return m * G.ec[c].equip;
}
function techDef(u) {
  if (!G.ec || !G.ec[u.c]) return 1;
  const c = u.c; let m = 1 + techFx(c, 'allD');
  if (u.t === 'infantry' || u.t === 'sf') m += techFx(c, 'infD');
  if (u.t === 'armour' || u.t === 'mech') m += techFx(c, 'armD') * (u.t === 'mech' ? 0.5 : 1);
  return m * G.ec[c].equip * (G.fort && G.fort[u.h] ? BATTLE.fort : 1);
}
function attackPower(u, target) {
  const T = typeOf(u), tr = TERRAIN[M.terrain[target]];
  let p = T.atk * eff(u) * homeBonus(u.c, target) * techAtk(u) * (1 + BATTLE.ground * ((u.tx && u.tx[M.terrain[target]]) || 0)) * (typeof genMul === 'function' ? genMul(u, target, true) : 1);
  if (u.t === 'armour' || u.t === 'mech') p *= u.t === 'armour' ? tr.arm : (1 + tr.arm) / 2;
  if (u.land > 0) p *= BATTLE.landing[0];   // landing from the sea
  return p;
}
function defendPower(u) {
  const T = typeOf(u);
  return T.def * eff(u) * (1 + u.ent) * homeBonus(u.c, u.h) * (u.land > 0 ? BATTLE.landing[1] : 1) * techDef(u) * (1 + BATTLE.ground * ((u.tx && u.tx[M.terrain[u.h]]) || 0)) * (typeof genMul === 'function' ? genMul(u, u.h, false) : 1);
}
function unitPower(u) { return (typeOf(u).atk + typeOf(u).def) / 2 * eff(u); }

// drones (WAR-47): how much stronger a side is by its drones, after what the drone defence of the other side stops. Every brigade counts the same
const sideFx = (l, k) => { let s = 0; for (const u of l) s += techFx(u.c, k); return l.length ? s / l.length : 0; };
const drones = (us, them) => { const v = G.ec ? sideFx(us, 'dro') : 0; return v ? 1 + v * (1 - Math.min(0.9, sideFx(them, 'cdr'))) : 1; };
/* The power of both sides in a battle for target, and R, the odds. gunsA, gunsD: artillery that supports from the hexes next to it; fa, fd: what multiplies a whole side; da, dd: the part of its drones in that */
function battleOdds(att, target, defs) {
  let A = 0, gunsA = 0, D = 0, gunsD = 0; const dirs = new Set(), B = BATTLE;
  for (const u of att) { A += attackPower(u, target); dirs.add(u.h); }
  for (const u of defs) D += defendPower(u);
  for (let k = 0; k < 6; k++) {
    const j = M.nb[target * 6 + k]; if (j < 0) continue;
    for (const u of uAt(j)) if (u.t === 'artillery' && u.ord && u.ord.k === 'support') {
      if (att.length && atWar(u.c, G.ctrl[target]) && !att.includes(u)) gunsA += B.guns[0] * attackPower(u, target);
      if (defs.length && u.c === defs[0].c) gunsD += B.guns[1] * attackPower(u, target);
    }
  }
  // every further side helps the attackers, and more when the defenders have too few brigades to face them all
  const sides = Math.max(0, dirs.size - 1), fa = 1 + B.sides * sides + B.thin * Math.max(0, dirs.size - Math.max(1, defs.length));
  // guerrillas: rebels fight best in forests, hills, mountains and marsh
  const fd = TERRAIN[M.terrain[target]].def * B.defence * (defs.length && M.countries[defs[0].c].kind === 'rebel' && M.terrain[target] >= 1 && M.terrain[target] <= 4 ? B.rebels : 1);
  const da = drones(att, defs), dd = drones(defs, att), xa = fa * da, xd = fd * dd; A = (A + gunsA) * xa; D = (D + gunsD) * xd; return { A, D, R: A / Math.max(0.25, D), gunsA, gunsD, fa: xa, fd: xd, da, dd };
}

const supplyAge = new Map();
/* A day is worked out in parts, one after the other. The clock on the screen does a few parts for each picture (Day.step), so the map never stands
   still; everybody else takes the whole day at once (tickDay). The parts and their order are the same, so the result is too. Whoever changes or saves
   the game while a day is half done calls Day.finish() first */
const Day = {
  it: null, busy: false,
  start() { this.finish(); this.it = dayParts(); },
  // works for about ms milliseconds, at least one part. True when the day is over
  step(ms) {
    if (!this.it || this.busy) return !this.it; const t = performance.now(); this.busy = true;
    try { do if (this.it.next().done) { this.it = null; return true; } while (performance.now() - t < ms); return false; } catch (e) { this.it = null; throw e; } finally { this.busy = false; }
  },
  finish() { if (this.it && !this.busy) this.step(Infinity); },
  drop() { if (!this.busy) this.it = null; },   // another game was opened
};
function tickDay() { Day.start(); Day.finish(); }
function* dayParts() {
  G.day++;
  rebuildIndex();
  supplyCache = new Map();
  // supply maps for countries at war and the player (others are at home and supplied):
  // rebuilt when the land a country holds changes, otherwise every few days
  const touched = new Set([G.player]);
  for (const w of G.wars) { touched.add(w.a); touched.add(w.b); }
  hexListsDirty();
  for (const c of touched) {
    const n = ctrlHexes(c).length + ':' + supplyHosts(c).join(), s = supplyAge.get(c);
    if (s && s.g === G && s.n === n && G.day - s.day < 4 && G.day >= s.day && supplyBuf.get(c)) supplyCache.set(c, supplyBuf.get(c));
    else { computeSupply(c); supplyAge.set(c, { g: G, n, day: G.day }); }
  }

  yield;
  // ---- supply status
  const reach = [];
  for (const u of G.units) {
    if (u.sail) continue;
    const ok = inSupply(u.c, u.h, reach[u.c] ?? (reach[u.c] = supplyRange(u.c)));
    if (ok) { u.sup = Math.min(10, u.sup + 2); if (u.out) { u.out = 0; } }
    else {
      u.sup -= typeOf(u).sup * 0.7;
      if (u.sup <= 0) {
        if (!u.out && u.c === G.player) { const t = `${TYPES[u.t].n} brigade cut off ${atPlace(u.h)}`; logMsg(t, 'bad', u.h); Gone.add('cut', t, u.h, true, u); }
        u.out = (u.out || 0) + 1; u.sup = 0;
      }
    }
  }

  // ---- sailing units
  const ashore = [];   // our brigades that land today
  for (const u of G.units) {
    if (!u.sail) continue;
    u.sail.d -= 1;
    if (u.sail.d <= 0) {
      const t = Sea.shore(u.c, u.sail.to); u.sail = null;
      const occ = uAt(t).filter(x => x.c !== u.c);
      if (G.ctrl[t] !== u.c && typeof Cease !== 'undefined' && Cease.on(u.c, G.ctrl[t])) moveUnit(u, wayHome(u.c, t));   // a ceasefire came while it was at sea
      else if (occ.length && fights(u.c, occ[0].c)) {
        // beachhead: the brigade fights for the hex straight from the sea
        moveUnit(u, t); u.land = 3; (G.beach = G.beach || {})[t] = u.c; u.ord = { k: 'attack', h: t }; u.landing = true;
      } else {
        moveUnit(u, t); u.land = 2;
        if (G.ctrl[t] !== u.c && !friendly(u.c, G.ctrl[t])) { (G.beach = G.beach || {})[t] = u.c; startOcc(t, u.c); }
      }
      if (u.c === G.player) ashore.push(u);
    }
  }
  if (ashore.length) { const n = ashore.length, h = ashore[0].h, t = n > 1 ? `${n} brigades landed ${nearPlaceName(h)}` : `${TYPES[ashore[0].t].n} brigade landed ${nearPlaceName(h)}`; logMsg(t, 'info', h); if (n > 1) UI.notify(t, 'info', h); }
  rebuildIndex();

  yield;
  // ---- AI and player armies decide
  AI.tick();
  rebuildIndex();

  yield;
  // ---- movement
  for (const u of G.units) {
    if (u.sail || u.landing) continue;
    if (u.land > 0) u.land--;
    if (!u.path || !u.path.length) { if (u.ord && u.ord.k === 'move') u.ord = null; continue; }
    // in a battle a brigade may leave toward our own or a friend's land, at a price
    const held = isEngagedDefender(u); if (held && G.ctrl[u.path[0]] !== u.c && !friendly(u.c, G.ctrl[u.path[0]])) continue;
    for (let step = 0; step < 3 && u.path && u.path.length; step++) {
      const next = u.path[0], T = typeOf(u), cost = TERRAIN[M.terrain[next]].cost;
      if (!canEnter(u.c, next)) { u.path = null; u.ord = null; break; }
      if (uAt(next).some(x => x.c !== u.c && fights(u.c, x.c))) { // contact: turn into an attack on that hex
        u.ord = { k: 'attack', h: next, then: u.path.slice(1), ...(u.ord && u.ord.g ? { g: 1 } : {}) }; u.path = null; break;
      }
      if (room(u.c, next) <= 0) break;
      // pulling out of contact: enemy brigades next to us and the step takes us away from them
      const foe = closeFoes(u), away = held || (foe.length > 0 && foe.every(x => hexDist(next, x.h) > hexDist(u.h, x.h) && hexDist(next, x.h) >= 2));
      if (step === 0) u.prog += T.spd * (u.out ? 0.5 : 1) * (G.ctrl[next] === u.c || friendly(u.c, G.ctrl[next]) ? 1 : 0.7) * ((u.t === 'armour' || u.t === 'mech') && G.ec ? 1 + techFx(u.c, 'mobS') : 1) * (away ? 0.6 : 1) / (cost * STEP);
      if (u.prog < 1) break;
      if (away) {
        // the rearguard pays: men and order lost, more against tanks, double out of a battle
        const lost = payRearguard(u, foe, held);
        if (held && u.c === G.player) logMsg(`${T.n} brigade pulled out of the battle ${atPlace(u.h)}: ${Math.round(lost)} men lost`, 'info', next);
      }
      if (G.ctrl[u.h] !== u.c) fromHost(u, G.ctrl[next]);
      // what is left of the day's march counts for the next hex, unless the enemy is close
      const rest = Math.min(1.5, (u.prog - 1) * cost); u.prog = 0; moveUnit(u, next); u.path.shift(); u.ent = 0;
      if (G.ctrl[next] !== u.c) startOcc(next, u.c);
      if (!u.path.length) { u.path = null; if (u.ord && u.ord.k === 'move') u.ord = null; break; }
      if (held || nearFoe(u.c, u.h)) break;
      u.prog = rest / TERRAIN[M.terrain[u.path[0]]].cost;
    }
  }
  rebuildIndex();

  // ---- battles
  resolveBattles();
  rebuildIndex();

  yield;
  // ---- occupation of empty hexes
  for (const k of Object.keys(G.occ)) {
    const h = +k, o = G.occ[k];
    const here = uAt(h);
    const mine = here.some(u => u.c === o.c);
    const theirs = here.some(u => u.c === G.ctrl[h]);
    if (!mine && !theirs) { const f = here.find(u => atWar(u.c, G.ctrl[h])); if (f) { o.c = f.c; continue; } }   // a friend left standing there carries on
    if (!mine || theirs || !fights(o.c, G.ctrl[h])) { if (!mine) delete G.occ[k]; continue; }
    // zone of control: the holder's fighting-fit brigades next to the hex slow the takeover, and stop it when they are more than
    // our brigades in the hex and next to it
    const fit = u => u.org > typeOf(u).org * 0.25 && !(u.ret != null && G.day - u.ret <= 4 * STEP);
    let foes = 0, ours = here.filter(u => u.c === o.c).length;
    if (G.owner[h] !== o.c) for (let d = 0; d < 6; d++) { const j = M.nb[h * 6 + d]; if (j >= 0) for (const u of uAt(j)) if (u.c === G.ctrl[h]) { if (fit(u)) foes++; } else if (u.c === o.c && fit(u)) ours++; }
    o.st = foes ? (ours >= foes ? 1 : 2) : 0; o.n = foes;
    if (o.st === 2) continue;
    o.d -= o.st === 1 ? 0.5 : 1;
    if (o.d <= 0) { flipHex(h, o.c); delete G.occ[k]; }
  }
  // abandoned pockets: enemy hex with no units, all land neighbours held by one enemy at war
  if (G.day % 2 === 0) sweepPockets();

  yield;
  // ---- recovery, attrition, entrenchment
  for (const u of G.units) {
    if (u.sail) continue;
    const T = typeOf(u);
    const fighting = u._fought;
    u._fought = false;
    if (!fighting) {   // rest takes as much longer as a battle does
      if (!u.out) { u.org = Math.min(T.org, u.org + BATTLE.rest / STEP); { const cap = BATTLE.dig[1] + (G.ec ? techFx(u.c, 'ent') : 0); u.ent = u.ent > cap ? u.ent : Math.min(cap, u.ent + (u.path ? 0 : BATTLE.dig[0])); } }
      else u.org = Math.min(T.org, u.org + 0.5);
      // reinforcement
      if (!u.out && u.men < T.men && !nearFoe(u.c, u.h)) {
        const cs = G.cs[u.c]; const need = Math.min(T.men - u.men, 80 * T.men / MEN * (1 + (G.ec ? techFx(u.c, 'reinf') : 0))); const got = Math.max(0, Math.min(need, cs.mp));
        if (got > 0) { u.exp = (u.exp * u.men + Math.max(0.05, G.ec ? techFx(u.c, 'exp') : 0) * got) / (u.men + got); u.men += got; cs.mp -= got; if (G.ec && !u.merc) Force.refill(u.c, u.t, got); }
      }
    }
    // hunger counts like losses in battle
    if (u.out > BATTLE.hunger[0]) { const m = Math.min(u.men, T.men * BATTLE.hunger[1]); u.men -= m; G.cs[u.c].cas += m; warLoss(u.c, foeAround(u), m); if (Battle.givesUp(u)) { const foe = foeAround(u); warLoss(u.c, foe, brigadeLost(u, u.h, [{ c: foe }], 'hungry')); } }
  }
  G.units = G.units.filter(u => !u._dead && (u.men > fullMen(u) * 0.04 || (fadedOut(u), false)));

  yield;
  // ---- countries: manpower, training
  M.countries.forEach((c, ci) => {
    const cs = G.cs[ci];
    const law = G.so && G.so[ci] ? LAWS[G.so[ci].law].mp : 0.02;
    cs.mp += c.pop * People.f(ci) * law * (1 + (G.ec ? techFx(ci, 'mp') : 0)) / (20 * 365);
    if (cs.queue.length) {
      const slots = trainingSlots(ci);
      const speed = trainSpeed(ci);
      let s = 0; for (const q of cs.queue) if (q.r) q.left -= 1; else if (s++ < slots) q.left -= speed;   // r: called-up reserves, they need no training place
      const done = cs.queue.filter(q => q.left <= 0);
      cs.queue = cs.queue.filter(q => q.left > 0);
      for (const q of done) {
        const h = trainHex(ci, q.at);
        if (h < 0) continue;
        const u = addUnit(ci, q.t, h, { org: 0.5, exp: G.ec ? techFx(ci, 'exp') : 0, army: q.army || Army.near(ci, h) }); if (q.r) u.old = 1;
        if (ci === G.player) Drill.ready(q.t, u.h);
      }
    }
  });

  yield;
  // ---- wars: exhaustion, score, peace
  for (const w of G.wars) updateWar(w);
  AI.peaceCheck();
  yield;
  // ---- timed operations, decisions, goals, story
  if (G.ev) { try { Events.daily(); } catch (e) { console.error('ev', e); } }
  try { Ops.tick(); Goals.tick(); Story.tick(); } catch (e) { console.error('ops', e); }

  yield;
  // ---- society every five days, refugees daily
  if (G.so) { if (G.day % 5 === 0) Soc.unrestTick(); Soc.refugees(); }
  yield;
  // ---- the monthly round: economy, politics, society, events, integration
  if (dateOf(G.day).getUTCDate() === 1) {
    if (G.ec) { try { Econ.monthly(); } catch (e) { console.error('econ', e); } }
    yield;
    Timed.monthly(); Dmg.monthly();   // after output: what counted this month may end or heal now
    if (G.so) { try { Soc.monthly(); } catch (e) { console.error('soc', e); } }
    yield;
    if (G.dip) { try { Pol.monthly(); } catch (e) { console.error('pol', e); } }
    yield;
    if (G.ev) { try { Events.monthly(); } catch (e) { console.error('ev', e); } }
    yield;
    for (const i of M.playable) if (G.integ[i] < 100 && G.ctrl[i] === G.owner[i]) {
      const o = G.owner[i]; const cl = closeness(M.cul1[i], natCul(o));
      G.integ[i] = Math.min(100, G.integ[i] + part((1 + 2 * cl) * (G.ec && hasPlan(o, 'unity') ? 2 : 1)));
    }
    Taken.monthly();
    if (G.day > 5) Save.save({ cloud: dateOf(G.day).getUTCMonth() % 3 === 0 });
  }
  { const hk = DAYHOOKS[dateOf(G.day).getUTCDate()]; if (hk) for (const f of hk) { try { f(); } catch (e) { console.error('hook', e); } yield; } }
  yield;
  // ---- countries: size, and those that lost their last land
  if (typeof Nation !== 'undefined') Nation.daily();
  Cities.daily();
  if (typeof Pass !== 'undefined') Pass.daily();
  Army.daily(); Drill.daily(); Gone.daily(); Week.daily(); News.daily();
  Slow.show();   // reports of our slow work, after everything that can finish today
  rebuildIndex();
}

function isEngagedDefender(u) { const b = battles.get(u.h); return !!(b && b.def.includes(u.id)); }
// enemy brigades next to this one that are fit to pursue it
function closeFoes(u) { const out = []; for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j >= 0) for (const x of uAt(j)) if (fights(u.c, x.c) && !x.sail && x.org > typeOf(x).org * 0.25) out.push(x); } return out; }
// what walking away from the enemy costs, in shares of the men and of full organisation. held: out of a battle
function rearguard(u, foe, held) { const fast = foe.some(x => x.t === 'armour' || x.t === 'mech'), k = held ? 2 : 1; return { men: (fast ? 0.025 : 0.012) * k, org: 0.08 * k }; }
function payRearguard(u, foe, held) {
  const p = rearguard(u, foe, held), lost = u.men * p.men * (0.8 + 0.4 * rnd()); u.dis = G.day; u.men -= lost; G.cs[u.c].cas += lost;
  if (foe.length) warLoss(u.c, foe[0].c, lost); u.org = Math.max(0.5, u.org - typeOf(u).org * p.org); return lost;
}
// for the screen: what it means to pull this brigade out of its battle now. { ok, men, days until it is ready again, text }
function pullOut(u) {
  let ways = 0; for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j >= 0 && (G.ctrl[j] === u.c || friendly(u.c, G.ctrl[j])) && room(u.c, j) > 0 && !uAt(j).some(x => atWar(x.c, u.c))) ways++; }
  if (!ways) return { ok: false, text: 'No way out: all sides are held' };
  const p = rearguard(u, closeFoes(u), true), T = typeOf(u), men = Math.round(u.men * p.men / 10) * 10, days = Math.max(1, Math.ceil((T.org * (0.7 + p.org) - u.org) / 4));
  return { ok: true, men, days, text: `Pulling out of the battle ${atPlace(u.h)}: about ${men} men lost, ready again in ${days} day${days > 1 ? 's' : ''}` };
}
// the enemy that gets the credit for a brigade that starves: who holds its hex, else most of the hexes around it, else the first enemy
function foeAround(u) {
  const k = G.ctrl[u.h]; if (atWar(u.c, k)) return k; const n = {}; let b = -1;
  for (let d = 0; d < 6; d++) { const j = M.nb[u.h * 6 + d]; if (j < 0 || !atWar(u.c, G.ctrl[j])) continue; const e = G.ctrl[j]; n[e] = (n[e] || 0) + 1; if (b < 0 || n[e] > n[b]) b = e; }
  return b >= 0 ? b : enemiesOf(u.c)[0] ?? -1;
}
// one brigade less in the war with foe. hunger: it starved
function countLost(c, foe, hunger) {
  const w = foe >= 0 ? findWar(c, foe) : null; if (!w) return; const s = w.a === c ? 'A' : 'B';
  w['rout' + s] = (w['rout' + s] || 0) + 3; w['k' + s] = (w['k' + s] || 0) + 1; if (hunger) w['h' + s] = (w['h' + s] || 0) + 1;
}
// too few men left: the brigade is gone, by hunger or worn away in battle
function fadedOut(u) {
  const foe = foeAround(u), hunger = u.out > 14, t = `${TYPES[u.t].n} brigade ${hunger ? 'starved' : 'destroyed'} ${atPlace(u.h)}`; countLost(u.c, foe, hunger);
  if (u.c === G.player) Gone.add('lost', t, u.h, false, u);
  if (u.c === G.player || (hunger && foe === G.player)) logMsg(u.c === G.player ? t : `${cname(u.c)} ${t[0].toLowerCase()}${t.slice(1)}`, u.c === G.player ? 'bad' : 'good', u.h);
}
// a city is surrounded, or its stores run low: for our cities and for those we surround. was: [days, surrounded] before today
function storesNews(c, h, ring, was, days) {
  const P = G.player, ours = c === P; if (!ours && !ring.has(P)) return false;
  const fresh = !was || !was[1], low = was && was[0] > 10 && days <= 10; if (!fresh && !low) return false;
  const key = (low ? 'stolow:' : 'sto:') + h; if (Ops.cool(key)) return true; Ops.setCool(key, 30);
  const n = Math.ceil(days), t = low ? `${hexName(h)} has stores for ${n} more day${n > 1 ? 's' : ''}` : `${hexName(h)} is surrounded: stores for ${n} days`;
  UI.notify(t, ours ? 'bad' : 'good', h, null, { ok: () => G.ctrl[h] === c && stores(h) >= 0 }); logMsg(t, ours ? 'bad' : 'good', h); return true;
}
function trainSpeed(ci) { return 1 + (G.ec ? techFx(ci, 'train') + 0.33 * planRamp(ci, 'military') : 0) + (G.boost && G.boost[ci] && G.boost[ci].train > G.day ? 0.25 : 0); }
function trainingSlots(ci) { return 1 + Math.round(Math.sqrt(M.countries[ci].pop / 1e6) / 2); }
// where a new brigade appears without a chosen place: the seat of government, or the biggest city still ours. addUnit goes next door when it is full
function spawnHex(ci) {
  const cap = M.countries[ci].cap;
  if (G.ctrl[cap] === ci) return cap;
  let best = -1, bp = -1;
  for (const i of M.playable) if (G.ctrl[i] === ci && G.owner[i] === ci && M.terrain[i] === 5 && M.pop[i] > bp) { bp = M.pop[i]; best = i; }
  if (best < 0) for (const i of M.playable) if (G.ctrl[i] === ci) return i;
  return best;
}
// where a new brigade appears: the place chosen for it, a hex beside it when it is full, or the nearest land we still hold
function trainHex(ci, at) {
  if (at == null || at < 0) return spawnHex(ci);
  const ok = h => G.ctrl[h] === ci && room(ci, h) > 0 && !uAt(h).some(u => atWar(u.c, ci));
  const seen = new Set([at]); let q = [at];
  for (let r = ringsOf(12); r > 0 && q.length; r--) { for (const h of q) if (ok(h)) return h; const n = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !seen.has(j)) { seen.add(j); n.push(j); } } q = n; }
  return spawnHex(ci);
}
// brigades can be trained in any hex that is really ours and in supply
function canTrainAt(c, h) { return h >= 0 && M.ctype[h] === 2 && G.owner[h] === c && G.ctrl[h] === c && inSupply(c, h) ? '' : 'Choose a hex of our own that is in supply'; }
// an attack out of a friend's land, when that friend is not in the war
function fromHost(u, foe) { const k = G.ctrl[u.h]; if (k !== u.c && foe !== k && atWar(u.c, foe) && friendly(u.c, k) && !atWar(k, foe)) Pass.used(k, u.c, foe); }
// does the holder of this enemy hex have a brigade beside it that can still fight?
function guarded(h) { const k = G.ctrl[h]; for (let d = 0; d < 6; d++) { const j = M.nb[h * 6 + d]; if (j >= 0) for (const u of uAt(j)) if ((u.c === k || friendly(u.c, k)) && !u.sail && u.t !== 'artillery' && u.org > typeOf(u).org * 0.25) return true; } return false; }
function startOcc(h, c) {
  if (!atWar(c, G.ctrl[h]) && G.owner[h] !== c) return;   // guests on friendly land take nothing
  const o = G.occ[h]; if (o && (o.c === c || (!atWar(o.c, c) && uAt(h).some(u => u.c === o.c)))) return;
  // land with nobody near who could defend it falls much sooner, and motor brigades are through it before anybody comes back
  const city = M.terrain[h] === 5 ? 4 : 0, O = ARMYV.open, empty = !guarded(h), quick = empty && uAt(h).some(u => u.c === c && typeOf(u).spd >= O.motor);
  const days = G.owner[h] === c ? 1 : Math.max(quick ? 1 : 2, Math.round(STEP * ((empty ? O.days : G.owner[h] === G.ctrl[h] ? 4 : 2) + city + Math.min(4, M.pop[h] / (100000 * STEP * STEP))) * (quick ? O.quick : 1)));
  G.occ[h] = { c, d: days, d0: days };
}
function flipHex(h, c) {
  const prev = G.ctrl[h], own = G.owner[h];
  if (prev === c) return;
  // land taken back for a country on our side in this war goes back to it
  if (own !== c && own !== prev && own < NC() && G.ec && G.ec[own] && atWar(own, prev) && !atWar(own, c)) c = own;
  G.ctrl[h] = c; G.tk[h] = G.day; delete G.sto[h]; dirtyMap = true;
  // a city changing hands is news
  const p = M.placeAt.get(h);
  if (p && p.p >= 100000) {
    const msg = G.owner[h] === c ? `${cname(c)} retakes ${p.n}` : `${cname(c)} takes ${p.n} from ${cname(prev)}`;
    if (h !== M.countries[prev].cap) News.tell('city', [c, prev], msg, h, { k: c === G.player ? 'good' : prev === G.player ? 'bad' : 'info', to: p.p >= 1e6 ? 'msg' : 'log', quiet: prev === G.player && G.owner[h] === prev });   // a capital has news of its own (peace.js), our lost cities too (Fallen)
  }
  FX.flips.push(h);
}
function sweepPockets() {
  for (const i of M.playable) {
    const k = G.ctrl[i];
    let holder = -1, ok = true, any = false;
    for (let d = 0; d < 6; d++) {
      const j = M.nb[i * 6 + d]; if (j < 0) continue;
      const c = G.ctrl[j];
      if (c === k) { ok = false; break; }
      if (!fights(c, k)) { ok = false; break; }
      if (holder < 0) holder = c; else if (holder !== c) { ok = false; break; }
      any = true;
    }
    if (ok && any && holder >= 0 && !uAt(i).some(u => u.c === k || friendly(u.c, k))) flipHex(i, holder);
  }
}

/* ---------------------------------------------------------------- battles */
// a running battle to look at: the strength that is left on both sides, with what tiredness and losses took away
const Duel = {
  ours: b => +(b.ac === G.player || b.dc === G.player || b.att.some(id => Duel.unit(id, G.player))),
  unit: (id, c) => Duel.units().get(id) === c,
  units() { if (this._d !== G.day || this._g !== G || this._n !== G.units.length) { this._d = G.day; this._g = G; this._n = G.units.length; this._m = new Map(G.units.map(u => [u.id, u.c])); } return this._m; },
  power(ids) { const S = new Set(ids); let p = 0; for (const u of G.units) if (S.has(u.id)) p += unitPower(u); return p; },
  // our part of the strength from 0 to 1, for a battle that is ours. We defend when none of the attackers is on our side
  share(b) { if (!this.ours(b)) return null; const a = this.power(b.att), d = this.power(b.def), s = a + d > 0 ? a / (a + d) : 0.5; return fights(G.player, b.dc) ? s : 1 - s; },
  beat() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? null : G.day; },
  // the same as the ring on the map, on the card of the hex: both flags with the strength between them
  bar(b) { const a = this.power(b.att), d = this.power(b.def), s = a + d > 0 ? a / (a + d) : 0.5, l = this.share(b), me = l == null ? s : l, us = l == null || l === s ? b.ac : b.dc, them = us === b.ac ? b.dc : b.ac; return `<div class="duel">${flag(us)}<div><i style="width:${Math.round(100 * within(me, 0.03, 0.97))}%"></i></div>${flag(them)}</div>`; },
};
function resolveBattles() {
  const now = new Map();
  for (const u of G.units) {
    if (u.sail || !u.ord || u.ord.k !== 'attack') continue;
    const t = u.ord.h;
    if (!u.landing) {
      let adj = false; for (let k = 0; k < 6; k++) if (M.nb[u.h * 6 + k] === t) adj = true;
      if (!adj) { u.ord = null; continue; }
    }
    if (!fights(u.c, G.ctrl[t]) && !uAt(t).some(x => fights(u.c, x.c))) { u.ord = null; continue; }
    let b = now.get(t); if (!b) now.set(t, b = { att: [], c: u.c });
    if (b.c !== u.c && atWar(b.c, u.c)) continue;   // allies attack side by side; enemies of each other do not
    b.att.push(u);
  }
  const next = new Map(), won = new Set(), P = G.player;
  for (const [t, b] of now) {
    let att = b.att.filter(u => u.org > typeOf(u).org * BATTLE.stop);
    if (!att.length) { for (const u of b.att) u.ord = null; continue; }
    // several countries on one target: the strongest leads the attack and takes the hex
    if (att.some(u => u.c !== b.c)) { const p = {}; for (const u of att) p[u.c] = (p[u.c] || 0) + attackPower(u, t); b.c = +Object.keys(p).sort((x, y) => p[y] - p[x])[0]; }
    let defs = uAt(t).filter(x => fights(x.c, b.c) && !x.sail);
    if (defs.length) att = att.filter(u => u.c === b.c || fights(u.c, defs[0].c));
    if (!defs.length) {
      // empty or abandoned hex: walk in
      for (const u of att) {
        if (u.landing) { u.landing = false; u.ord = null; if (G.ctrl[t] !== u.c) startOcc(t, u.c); continue; }
        if (room(u.c, t) <= 0 || uAt(t).some(x => x.c !== u.c && !atWar(x.c, u.c) && atWar(x.c, G.ctrl[t]))) { u.ord = null; continue; }
        if (u.c !== b.c) continue;
        u.prog += typeOf(u).spd * (u.out ? 0.5 : 1) * 0.7 / (TERRAIN[M.terrain[t]].cost * STEP);
        if (u.prog >= 1) {
          const then = u.ord.then; u.ord = null; u.path = null;
          fromHost(u, G.ctrl[t]); u.prog = 0; moveUnit(u, t); u.ent = 0; if (G.ctrl[t] !== u.c) startOcc(t, u.c);
          if (then && then.length) { u.path = then; u.ord = { k: 'move' }; }
        }
      }
      continue;
    }
    // they were on a march, or sent to walk into an empty hex, and now somebody stands there: on they go only when they would likely win
    if (!(battles.get(t) || {}).days && att.every(u => u.ord.walk || u.ord.then) && Battle.forecast(att, t, defs).p < 0.5) { for (const u of att) { u.ord = null; u.prog = 0; } if (b.c === P) UI.notify(`Our brigades stop ${atPlace(att[0].h)}: the enemy stands in their way and is stronger`, 'info', att[0].h); continue; }
    // width limits
    att.sort((a, b2) => attackPower(b2, t) - attackPower(a, t)); att = att.slice(0, Math.round(BATTLE.width * STEP));
    defs.sort((a, b2) => defendPower(b2) - defendPower(a)); const engagedD = defs.slice(0, STACK);
    const o = battleOdds(att, t, engagedD);
    const old = battles.get(t), lk = (old && old.ac === b.c && old.lk) || Battle.luck(), R = o.R * lk; Dmg.add(t, 3 / STEP, 30);   // the place where they fight loses 2% of its output a day, up to 30% (3% on hexes of 20 km)
    const days = old ? old.days + 1 : 1;
    if (days === 1) for (const u of att) if (G.ctrl[u.h] !== u.c) fromHost(u, defs[0].c);
    const rF = () => 1 - BATTLE.noise / 2 + BATTLE.noise * rnd();
    // modern war favours the defender: attackers bleed more, even when they win
    // a wider hex takes longer to win, so that a front moves as many km a month
    const loss = Battle.day(R); let casD = 0, casA = 0; const ter = M.terrain[t], foeD = defs[0].c;
    for (const u of engagedD) {
      u.org -= loss.d * rF(); const m = u.men * loss.md * rF();
      u.men -= m; G.cs[u.c].cas += m; warLoss(u.c, b.c, m); u._fought = true; u.exp = Math.min(1, u.exp + 0.004); casD += m; (u.tx = u.tx || {})[ter] = Math.min(0.5, (u.tx[ter] || 0) + 0.004);
    }
    for (const u of att) {
      u.org -= loss.a * rF(); const m = u.men * loss.ma * rF();
      u.men -= m; G.cs[u.c].cas += m; warLoss(u.c, foeD, m); u._fought = true; u.exp = Math.min(1, u.exp + 0.004); u.ent = 0; casA += m; (u.tx = u.tx || {})[ter] = Math.min(0.5, (u.tx[ter] || 0) + 0.004);
    }
    // artillery supporting takes light wear
    for (let k = 0; k < 6; k++) { const j = M.nb[t * 6 + k]; if (j < 0) continue; for (const u of uAt(j)) if (u.t === 'artillery' && u.ord && u.ord.k === 'support') { u.org -= 1; u._fought = true; } }
    // defenders broken?
    const broken = engagedD.filter(u => u.org <= 0);
    for (const u of broken) { const l = retreatOrSurrender(u, t, att, R) || 0; casD += l; warLoss(u.c, b.c, l); }
    defs = uAt(t).filter(x => atWar(x.c, b.c) && x.org > 0 && G.units.includes(x));
    if (!defs.length) {
      // attackers win: advance
      const attC = b.c; won.add(t); if (attC === P || foeD === P) Week.fight({ t, ac: attC, dc: foeD, att: att.filter(u => u.c === P && !u._dead), days, casA: (old ? old.casA || 0 : 0) + casA, casD: (old ? old.casD || 0 : 0) + casD, how: 'won' });
      const advancing = att.filter(u => u.org > typeOf(u).org * 0.15 && G.units.includes(u));
      if (atWar(attC, G.ctrl[t])) flipHex(t, attC);   // enemies driven off a friend's land: it stays theirs
      delete G.occ[t];
      for (const u of advancing) {
        const then = u.ord && u.ord.then, stay = u.ord && u.ord.stay;
        u.ord = null; u.landing = false; if (stay) continue;   // it drove them out and stays in its own hex
        if (u.c !== G.ctrl[t]) continue;   // allies who helped, or who took it back for a friend, stay where they are
        if (u.h !== t) { if (room(u.c, t) <= 0) continue; moveUnit(u, t); }
        u.ent = 0; u.org -= typeOf(u).org * 0.1; if (then && then.length) { u.path = then; u.ord = { k: 'move' }; }
      }
      if (attC === G.player || G.ctrl[t] === G.player) logMsg(`Battle ${atPlace(t)} won by ${cname(attC)}`, attC === G.player ? 'good' : 'bad', t);
      dirtyMap = true;
      continue;
    }
    for (const u of att) if (u.org <= typeOf(u).org * BATTLE.stop) { u.ord = null; if (u.landing) { u.landing = false; retreatOrSurrender(u, t, []); } }
    next.set(t, { att: att.map(u => u.id), def: defs.map(u => u.id), R, lk: +lk.toFixed(3), days, ac: b.c, dc: defs[0].c, casA: (old ? old.casA || 0 : 0) + casA, casD: (old ? old.casD || 0 : 0) + casD });
  }
  // battles of ours that are over without a victory: the attackers are worn out, they got other orders, or nobody defends the hex any more
  for (const [t, b] of battles) if ((b.ac === P || b.dc === P) && !next.has(t) && !won.has(t) && atWar(b.ac, b.dc)) { const att = G.units.filter(u => b.att.includes(u.id) && !u._dead); Week.fight({ t, ac: b.ac, dc: b.dc, att: b.ac === P ? att.filter(u => u.c === P) : [], days: b.days, casA: b.casA || 0, casD: b.casD || 0, how: !uAt(t).some(x => atWar(x.c, b.ac)) ? 'left' : att.every(u => u.org <= typeOf(u).org * 0.2) ? 'failed' : 'off' }); }
  battles = next;
  G.units = G.units.filter(u => !u._dead);
}
// what a brigade is doing, in one word, with a colour for the map
const USTATE = {
  defend:  ['Defending', '#ff6b57', 'In a battle: the enemy attacks its hex.'],
  attack:  ['Attacking', '#ff6b57', 'In a battle: it attacks the next hex.'],
  advance: ['Advancing to attack', '#ff9f43', 'On its way to attack; the battle starts on contact.'],
  retreat: ['Retreating', '#ff9f43', 'Driven out of its hex in the last days. Beaten again in the next days it may be overrun and lose a third of its men more: 15% against an equal enemy, 50% against one twice as strong, up to 85%.'],
  pullback:['Pulling back', '#ff9f43', 'Leaving contact with the enemy: slow, and the rearguard takes losses.'],
  resupply:['Going back to supply', '#ff9f43', 'Out of supply: marching to the nearest hex that has it.'],
  cutoff:  ['Cut off', '#ff6b57', 'Out of supply: losing strength until supply comes back.'],
  moving:  ['Moving', '#5aa9ff', 'On the march.'],
  sea:     ['At sea', '#5aa9ff', 'Sailing.'],
  support: ['Fire support', '#c9a0ff', 'Artillery firing into battles next to it.'],
  recover: ['Recovering', '#e8c25a', 'Low organisation: needs a few calm days.'],
  taking:  ['Taking the hex', '#e3a63b', 'Holding an enemy hex until it changes hands.'],
  dug:     ['Dug in', '#6fdc7a', 'Holding and entrenched: defends better.'],
  hold:    ['Holding', '#9aa4b1', 'Holding its hex.'],
};
function unitState(u) {
  if (u.sail) return 'sea';
  if (isEngagedDefender(u)) return 'defend';
  if (u.ord && u.ord.k === 'attack') return battles.has(u.ord.h) && battles.get(u.ord.h).att.includes(u.id) ? 'attack' : 'advance';
  if (u.back != null && u.path && u.path.length && !inSupply(u.c, u.h)) return 'resupply';
  if (u.out) return 'cutoff';
  if (u.ret != null && G.day - u.ret <= 4 * STEP) return 'retreat';
  if (u.dis != null && G.day - u.dis <= 1 && u.path && u.path.length) return 'pullback';
  if (u.path && u.path.length) return 'moving';
  if (u.ord && u.ord.k === 'support') return 'support';
  if (u.org < typeOf(u).org * 0.45) return 'recover';
  if (G.occ[u.h] && G.occ[u.h].c === u.c) return 'taking';
  if (u.ent >= 0.3) return 'dug';
  return 'hold';
}
// enemy brigades right next to a hex
function nearFoe(c, h) {
  for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0) continue; for (const x of uAt(j)) if (x.c !== c && fights(c, x.c)) return true; }
  return false;
}
// a brigade wiped out: surrendered or fallen apart
const LOSTHOW = { pocket: 'surrounded and surrendered', hungry: 'cut off without food and surrendered', shattered: 'shattered in the retreat', trapped: 'surrounded and surrendered' };
function brigadeLost(u, from, att, how) {
  const men = u.men; u._dead = true; unindexUnit(u); G.cs[u.c].cas += men;
  const foe = att[0] ? att[0].c : -1;
  countLost(u.c, foe, how === 'hungry'); if (typeof Pow !== 'undefined') Pow.caught(u, foe, how, men);
  const T = TYPES[u.t].n.toLowerCase(), txt = LOSTHOW[how];
  if (u.c === G.player || foe === G.player || (Pol.allied(G.player, u.c) && enemiesOf(u.c).some(e => atWar(G.player, e)))) logMsg(`${cname(u.c)} ${T} brigade ${txt} ${atPlace(from)}`, u.c === G.player ? 'bad' : (foe === G.player ? 'good' : 'info'), from);
  if (u.c === G.player) Gone.add('lost', `${/^[aeiou]/.test(T) ? 'An' : 'A'} ${T} brigade was ${txt}`, from, how === 'pocket' || how === 'trapped' || how === 'hungry', u);
  return men;
}
// a brigade beaten again within four days is overrun with this chance: it loses BATTLE.again of its men more. R: the odds of the attack
function overrunChance(R) { return Math.min(0.85, Math.max(0.1, 0.15 + 0.35 * (R - 1))); }
// for the brigade card: the chance that it is overrun if it is beaten now, or null when it is not regrouping
function overrunRisk(u) {
  if (u.ret == null || G.day - u.ret > 4) return null;
  const b = battles.get(u.h); if (b && b.def.includes(u.id)) return overrunChance(b.R);
  const foe = closeFoes(u).filter(x => x.t !== 'artillery').sort((x, y) => attackPower(y, u.h) - attackPower(x, u.h)).slice(0, 8);
  return overrunChance(foe.length ? battleOdds(foe, u.h, uAt(u.h).filter(x => atWar(x.c, foe[0].c))).R : 1);
}
function retreatOrSurrender(u, from, att, R = 1) {
  const attackers = new Set(att.map(a => a.h));
  let best = -1, bs = -1e9;
  for (let k = 0; k < 6; k++) {
    const j = M.nb[from * 6 + k]; if (j < 0) continue;
    if (G.ctrl[j] !== u.c && !friendly(u.c, G.ctrl[j])) continue;
    const there = uAt(j);
    if (there.some(x => atWar(x.c, u.c))) continue;
    let s = 0;
    const free = room(u.c, j); if (free <= 0) s -= 100 * (1 - free);   // crowded, but better than surrender: the least full one
    for (const a of attackers) s += hexDist(j, a);
    if (inSupply(u.c, j)) s += 3;
    s -= there.length * 0.3;
    if (s > bs) { bs = s; best = j; }
  }
  // overrun: broken again while still regrouping from the last retreat. It falls back all the same, with far fewer men
  const over = att.length > 0 && u.ret != null && G.day - u.ret <= 4 * STEP && rnd() < overrunChance(R);
  // pocket: cut off from supply with no supplied hex to fall back to; a few fight their way out
  if (att.length && u.out && !(best >= 0 && inSupply(u.c, best))) {
    const out = breakout(u, from, true);
    if (out >= 0 && rnd() < 0.4) return breakOut(u, from, out);
    return brigadeLost(u, from, att, 'pocket');
  }
  if (best >= 0) {
    // a broken brigade pays for its retreat: stragglers, prisoners and guns left behind,
    // worse when tanks pursue, when it runs into a crowded or cut-off hex
    const mobile = att.filter(a => a.t === 'armour' || a.t === 'mech').length;
    let share = 0.035 + Math.min(0.06, mobile * 0.02) + (u.t === 'artillery' ? 0.03 : 0) + (room(u.c, best) <= 0 ? 0.03 : 0) + (inSupply(u.c, best) ? 0 : 0.03);
    share = (share + (over ? BATTLE.again : 0)) * (0.85 + 0.3 * rnd());
    if (over && typeof Pow !== 'undefined') Pow.caught(u, att[0].c, 'overrun', u.men * BATTLE.again);
    // pursuit: tanks can catch brigades slower than themselves
    const caught = mobile > 0 && TYPES[u.t].spd < 1.5 && rnd() < Math.min(0.35, mobile * 0.07) * (R >= 1 ? 1 : 0.5);
    if (caught) share += 0.25 + 0.15 * rnd();
    const lost = u.men * share; u.men -= lost; G.cs[u.c].cas += lost;
    if (att.length) { const w = findWar(u.c, att[0].c); if (w) { if (w.a === u.c) w.routA = (w.routA || 0) + 1; else w.routB = (w.routB || 0) + 1; } }
    // too few men are left to go on as a brigade
    if (u.men < fullMen(u) * BATTLE.broken) return lost + brigadeLost(u, from, att, 'shattered');
    if (u.c === G.player || (att[0] && att[0].c === G.player)) logMsg(`${cname(u.c)} ${TYPES[u.t].n.toLowerCase()} brigade ${over ? 'overrun while regrouping ' + atPlace(from) : caught ? 'caught by tanks while retreating ' + atPlace(from) : 'retreats ' + atPlace(from).replace(/^in /, 'from ')}, losing ${Math.round(lost).toLocaleString("en")} men`, u.c === G.player ? 'bad' : 'good', best);
    moveUnit(u, best); u.org = Math.max(u.org, 1); u.ord = null; u.path = null; u.ent = 0; u.landing = false; u.ret = G.day;
    return lost;
  } else {
    // try to break out through up to 60 km of enemy land to friendly lines, at a heavy cost
    const out = breakout(u, from);
    if (out >= 0) return breakOut(u, from, out);
    return brigadeLost(u, from, att, 'trapped');
  }
}
function breakOut(u, from, out) {
  const lost = u.men * 0.4; u.men -= lost; G.cs[u.c].cas += lost;
  moveUnit(u, out); u.org = 1; u.ord = null; u.path = null; u.ent = 0; u.landing = false; u.ret = G.day;
  if (u.c === G.player) { const t = `${TYPES[u.t].n} brigade broke out of encirclement ${atPlace(from)}: ${Math.round(lost)} men lost`; logMsg(t, 'bad', out); Gone.add('out', t, out); }
  return lost;
}
function breakout(u, from, needSup) {
  const seen = new Set([from]); let q = [from], full = -1;   // full: a way out into a hex without room, only when there is no other
  for (let step = ringsOf(3); step > 0 && q.length; step--) {
    const nq = [];
    for (const h of q) for (let k = 0; k < 6; k++) {
      const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j);
      if (uAt(j).some(x => atWar(x.c, u.c))) continue;
      if ((G.ctrl[j] === u.c || friendly(u.c, G.ctrl[j])) && (!needSup || inSupply(u.c, j))) { if (room(u.c, j) > 0) return j; if (full < 0) full = j; }
      nq.push(j);
    }
    q = nq;
  }
  return full;
}

/* ---------------------------------------------------------------- war score, exhaustion */
function valueOf(c) { let v = 0; for (const i of M.playable) if (G.owner[i] === c) v += M.value[i]; return v || 1; }
// men lost by c in its war with foe: each war keeps its own count
function warLoss(c, foe, n) { const w = n > 0 ? findWar(c, foe) : null; if (!w || w.ca == null) return; if (w.a === c) w.ca += n; else w.cb += n; }
// the army of c in men: when its war began, for rebels and civil wars as it is now
function armyOf(w, c) { if (Will.counts(w)) return Math.max(MEN, Will.begin(c).men); let n = 0; for (const u of G.units) if (u.c === c) n += fullMen(u); return Math.max(MEN * 5, n); }
function updateWar(w) {
  if (w.ca == null) { w.ca = G.cs[w.a].cas; w.cb = G.cs[w.b].cas; }   // a war from an older save, or one running since the start
  if (G.day % 5 !== 0 && w.ws !== undefined) return;
  let aHoldsB = 0, bHoldsA = 0, vA = 0, vB = 0;
  for (const i of M.playable) {
    const o = G.owner[i], c = G.ctrl[i], v = M.value[i];
    if (o === w.a) { vA += v; if (c === w.b) bHoldsA += v; }
    else if (o === w.b) { vB += v; if (c === w.a) aHoldsB += v; }
  }
  w.occA = aHoldsB / (vB || 1); w.occB = bHoldsA / (vA || 1);   // share of enemy land held
  const casA = w.ca, casB = w.cb;
  // battles: losses, each as a share of the own army when the war began, and routs (brigades driven back) both count
  const battleTerm = 15 * Math.tanh((casB / armyOf(w, w.b) - casA / armyOf(w, w.a)) / 0.15) + Math.max(-10, Math.min(10, ((w.routB || 0) - (w.routA || 0)) * 0.3));
  w.ws = Math.max(-100, Math.min(100, 100 * w.occA - 100 * w.occB + battleTerm));   // from a's view
  // the will to fight (peace.js) gives the exhaustion of a war between states. Civil wars and rebels: losses and lost land
  if (Will.counts(w)) return;
  for (const [c, occ] of [[w.a, w.occB], [w.b, w.occA]]) {
    const cs = G.cs[c]; if (Will.atWar(c)) continue;
    const target = Math.min(100, 50 * (cs.cas - (cs.cas0 || 0)) / Math.max(20000, M.countries[c].pop * 0.01) + occ * 80);
    cs.exh = Math.min(100, Math.max(cs.exh, cs.exh * 0.98 + target * 0.02));
  }
}
function wsFor(w, c) { return w.a === c ? w.ws : -w.ws; }
function occupiedShareOf(w, c) { return w.a === c ? w.occB : w.occA; }   // share of c's land the enemy holds

/* ---------------------------------------------------------------- war and peace actions */
// text: the line for the Journal; '' when the caller tells it, with the reason
function declareWar(a, b, text) {
  if (atWar(a, b) || a === b) return;
  const held = M.playable.filter(h => (G.owner[h] === a && G.ctrl[h] === b) || (G.owner[h] === b && G.ctrl[h] === a));   // land in foreign hands before the first shot
  G.wars.push(Object.assign({ a, b, start: G.day, ws: 0, occA: 0, occB: 0, ca: 0, cb: 0 }, held.length ? { held } : {}));
  if (text !== '' && !['rebel', 'civil'].includes(M.countries[a].kind)) logMsg(text || `${cname(a)} declares war on ${cname(b)}`, a === G.player || b === G.player ? 'bad' : 'info');   // a rising has its own line
  if (G.dip && G.dip.trade) G.dip.trade = G.dip.trade.filter(x => !((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)));   // nobody trades with an enemy
  dirtyMap = true;
  AI.onWar(a, b);
}
function makePeace(a, b, kind) {
  const w = findWar(a, b); if (!w) return;
  let moved = 0; const lose = w.lose = { [a]: 0, [b]: 0 }, had = { [a]: ownHexes(a).length, [b]: ownHexes(b).length }; w.had = had;
  for (const i of M.playable) {
    const o = G.owner[i], c = G.ctrl[i];
    if (!((o === a && c === b) || (o === b && c === a))) continue;
    if (kind === 'white') { G.ctrl[i] = o; }
    else if (kind === 'claim') {
      const reg = w.cb;
      if (c === w.attacker && (w.cbo ? cbHas(w.cbo, i) : M.region[i] === reg)) { G.owner[i] = c; G.integ[i] = 0; moved++; lose[o]++; } else G.ctrl[i] = o;
    }
    else { G.owner[i] = c; G.integ[i] = 0; moved++; lose[o]++; }
  }
  for (const k of Object.keys(G.occ)) { const h = +k; if ((G.occ[k].c === a && G.ctrl[h] === b) || (G.occ[k].c === b && G.ctrl[h] === a)) delete G.occ[k]; }
  G.wars = G.wars.filter(x => x !== w);
  if (typeof Soc !== 'undefined' && G.so) {
    Soc.onPeace(a, b, kind);
    // a peace that gives land away shames the loser's nationalists
    for (const [x, y] of [[a, b], [b, a]]) if (G.so[x] && kind !== 'white' && occupiedShareOf(w, x) > 0.03) G.so[x].peaceShame = G.day + 365;
  }
  // units standing in the other side's land go home
  rebuildIndex();
  for (const u of G.units) {
    if (u.sail) continue;
    if (u.c === a || u.c === b) {
      u.ord = null; u.path = null; u.landing = false;
      if (G.ctrl[u.h] !== u.c && !friendly(u.c, G.ctrl[u.h]) && !atWar(u.c, G.ctrl[u.h])) moveUnit(u, wayHome(u.c, u.h));
    }
  }
  dirtyMap = true;
}
// the nearest hex c holds that has room for a brigade; when all around are full, the nearest one
function nearestOwn(c, from) {
  const seen = new Set([from]); let q = [from], full = -1, more = 12;
  for (let step = 0; step < 60 && q.length && (full < 0 || more-- > 0); step++) {
    const nq = [];
    for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] === c) { if (room(c, j) > 0) return j; if (full < 0) full = j; } nq.push(j); }
    q = nq;
  }
  return full;
}
// where a brigade goes that has to be home at once: the nearest land of ours, or when no land joins them, room at or near the seat of government
function wayHome(c, from) {
  const h = nearestOwn(c, from); if (h >= 0) return h;
  const cap = M.countries[c].cap; if (G.ctrl[cap] === c && room(c, cap) > 0) return cap; const n = nearestOwn(c, cap); return n >= 0 ? n : cap;
}
// how 'to' judges a peace that 'from' proposes, by the names of the terms: the same test as for every other deal
function peaceAcceptance(from, to, kind) {
  const r = Peace.evaluate(Peace.build(from, to, kind === 'puppet' || kind === 'regime' ? { preset: kind, gov: kind } : { preset: kind }));
  return { ok: r.ok, score: Math.round(r.s) };
}
