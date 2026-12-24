/* Europe 2026 — simulation: one in-game day per tick */
'use strict';

// systems that run once a month on their own day of the month
const DAYHOOKS = {};
function onDay(d, f) { (DAYHOOKS[d] = DAYHOOKS[d] || []).push(f); }
let battles = new Map();   // target hex -> {att:[ids], def:[ids], R, days}
let dirtyMap = true;       // hex data changed -> re-upload texture
const FX = { flips: [] };

function typeOf(u) { return TYPES[u.t]; }
function eff(u) {
  const T = typeOf(u);
  return (u.men / T.men) * (0.35 + 0.65 * Math.max(0, u.org) / T.org) * (u.out > 0 ? 0.5 : 1) * (1 + 0.25 * u.exp);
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
  return m * G.ec[c].equip * (G.fort && G.fort[u.h] ? 1.4 : 1);
}
function attackPower(u, target) {
  const T = typeOf(u), tr = TERRAIN[M.terrain[target]];
  let p = T.atk * eff(u) * homeBonus(u.c, target) * techAtk(u) * (1 + 0.3 * ((u.tx && u.tx[M.terrain[target]]) || 0)) * (typeof genMul === 'function' ? genMul(u, target, true) : 1);
  if (u.t === 'armour' || u.t === 'mech') p *= u.t === 'armour' ? tr.arm : (1 + tr.arm) / 2;
  if (u.land > 0) p *= 0.55;   // landing from the sea
  return p;
}
function defendPower(u) {
  const T = typeOf(u);
  return T.def * eff(u) * (1 + u.ent) * homeBonus(u.c, u.h) * (u.land > 0 ? 0.7 : 1) * techDef(u) * (1 + 0.3 * ((u.tx && u.tx[M.terrain[u.h]]) || 0)) * (typeof genMul === 'function' ? genMul(u, u.h, false) : 1);
}
function unitPower(u) { return (typeOf(u).atk + typeOf(u).def) / 2 * eff(u); }

/* combat odds for a set of attackers into target, given defenders */
function battleOdds(att, target, defs) {
  let A = 0; const dirs = new Set();
  for (const u of att) { A += attackPower(u, target); dirs.add(u.h); }
  // artillery support from hexes next to the target
  for (let k = 0; k < 6; k++) {
    const j = M.nb[target * 6 + k]; if (j < 0) continue;
    for (const u of uAt(j)) if (u.t === 'artillery' && u.ord && u.ord.k === 'support' && att.length && atWar(u.c, G.ctrl[target]) && !att.includes(u)) A += 0.8 * attackPower(u, target);
  }
  A *= 1 + 0.15 * Math.max(0, dirs.size - 1);
  let D = 0; for (const u of defs) D += defendPower(u);
  for (let k = 0; k < 6; k++) {   // defender's artillery support
    const j = M.nb[target * 6 + k]; if (j < 0 || !defs.length) continue;
    for (const u of uAt(j)) if (u.t === 'artillery' && u.ord && u.ord.k === 'support' && u.c === defs[0].c) D += 0.5 * attackPower(u, target);
  }
  D *= TERRAIN[M.terrain[target]].def * 1.1;
  // guerrillas: rebels fight best in forests, hills, mountains and marsh
  if (defs.length && M.countries[defs[0].c].kind === 'rebel' && M.terrain[target] >= 1 && M.terrain[target] <= 4) D *= 1.4;
  return { A, D, R: A / Math.max(0.25, D) };
}

const supplyAge = new Map();
function tickDay() {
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

  // ---- supply status
  const reach = [];
  for (const u of G.units) {
    if (u.sail) continue;
    const ok = inSupply(u.c, u.h, reach[u.c] ?? (reach[u.c] = supplyRange(u.c)));
    if (ok) { u.sup = Math.min(10, u.sup + 2); if (u.out) { u.out = 0; } }
    else {
      u.sup -= typeOf(u).sup * 0.7;
      if (u.sup <= 0) {
        if (!u.out && u.c === G.player) { UI.notify(`${TYPES[u.t].n} brigade cut off ${nearPlaceName(u.h)}`, 'bad', u.h); UI.autoPause('encircled'); }
        u.out = (u.out || 0) + 1; u.sup = 0;
      }
    }
  }

  // ---- sailing units
  for (const u of G.units) {
    if (!u.sail) continue;
    u.sail.d -= 1;
    if (u.sail.d <= 0) {
      const t = u.sail.to; u.sail = null;
      const occ = uAt(t).filter(x => x.c !== u.c);
      if (occ.length && atWar(u.c, occ[0].c)) {
        // beachhead: the brigade fights for the hex straight from the sea
        u.h = t; u.land = 3; u.ord = { k: 'attack', h: t }; u.landing = true;
      } else {
        u.h = t; u.land = 2;
        if (G.ctrl[t] !== u.c) startOcc(t, u.c);
      }
      if (u.c === G.player) UI.notify(`${TYPES[u.t].n} brigade landed ${nearPlaceName(t)}`, 'info', t);
    }
  }
  rebuildIndex();

  // ---- AI and player armies decide
  AI.tick();
  rebuildIndex();

  // ---- movement
  for (const u of G.units) {
    if (u.sail || u.landing) continue;
    if (u.land > 0) u.land--;
    if (!u.path || !u.path.length) { if (u.ord && u.ord.k === 'move') u.ord = null; continue; }
    if (isEngagedDefender(u)) continue;
    const next = u.path[0];
    if (!canEnter(u.c, next)) { u.path = null; u.ord = null; continue; }
    const there = uAt(next);
    const hostile = there.filter(x => x.c !== u.c && atWar(u.c, x.c));
    if (hostile.length) { // contact: turn into an attack on that hex
      u.ord = { k: 'attack', h: next, then: u.path.slice(1) }; u.path = null; continue;
    }
    if (there.filter(x => x.c === u.c).length >= STACK) continue;
    // pulling out of contact: enemy brigades next to us and the step takes us away from them
    let foe = null;
    for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j < 0) continue; for (const x of uAt(j)) if (atWar(u.c, x.c) && !x.sail && x.org > typeOf(x).org * 0.25) { foe = foe || []; foe.push(x); } }
    const away = foe && foe.every(x => hexDist(next, x.h) > hexDist(u.h, x.h) - 0 && hexDist(next, x.h) >= 2);
    const sp = typeOf(u).spd * (u.out ? 0.5 : 1) * (G.ctrl[next] === u.c || friendly(u.c, G.ctrl[next]) ? 1 : 0.7) * ((u.t === 'armour' || u.t === 'mech') && G.ec ? 1 + techFx(u.c, 'mobS') : 1) * (away ? 0.6 : 1);
    u.prog += sp / TERRAIN[M.terrain[next]].cost;
    if (u.prog >= 1) {
      if (away) {
        u.dis = G.day;
        // the rearguard pays: men and order lost, more against tanks
        const fast = foe.some(x => x.t === 'armour' || x.t === 'mech');
        const lost = u.men * (fast ? 0.025 : 0.012) * (0.8 + 0.4 * rnd()); u.men -= lost; G.cs[u.c].cas += lost;
        u.org = Math.max(0.5, u.org - typeOf(u).org * 0.08);
      }
      if (G.ctrl[u.h] !== u.c) fromHost(u, G.ctrl[next]);
      u.prog = 0; moveUnit(u, next); u.path.shift(); u.ent = 0;
      if (G.ctrl[next] !== u.c) startOcc(next, u.c);
      if (!u.path.length) { u.path = null; if (u.ord && u.ord.k === 'move') u.ord = null; }
    }
  }
  rebuildIndex();

  // ---- battles
  resolveBattles();
  rebuildIndex();

  // ---- occupation of empty hexes
  for (const k of Object.keys(G.occ)) {
    const h = +k, o = G.occ[k];
    const here = uAt(h);
    const mine = here.some(u => u.c === o.c);
    const theirs = here.some(u => u.c === G.ctrl[h]);
    if (!mine && !theirs) { const f = here.find(u => atWar(u.c, G.ctrl[h])); if (f) { o.c = f.c; continue; } }   // a friend left standing there carries on
    if (!mine || theirs || !atWar(o.c, G.ctrl[h])) { if (!mine) delete G.occ[k]; continue; }
    // zone of control: the holder's fighting-fit brigades next to the hex slow the takeover, and stop it if they outnumber ours
    let foes = 0;
    if (G.owner[h] !== o.c) for (let d = 0; d < 6; d++) { const j = M.nb[h * 6 + d]; if (j >= 0) for (const u of uAt(j)) if (u.c === G.ctrl[h] && u.org > typeOf(u).org * 0.25 && !(u.ret != null && G.day - u.ret <= 4)) foes++; }
    const ours = here.filter(u => u.c === o.c).length;
    o.st = foes ? (ours > foes ? 1 : 2) : 0;
    if (o.st === 2) continue;
    o.d -= o.st === 1 ? 0.5 : 1;
    if (o.d <= 0) { flipHex(h, o.c); delete G.occ[k]; }
  }
  // abandoned pockets: enemy hex with no units, all land neighbours held by one enemy at war
  if (G.day % 2 === 0) sweepPockets();

  // ---- recovery, attrition, entrenchment
  for (const u of G.units) {
    if (u.sail) continue;
    const T = typeOf(u);
    const fighting = u._fought;
    u._fought = false;
    if (!fighting) {
      if (!u.out) { u.org = Math.min(T.org, u.org + 4); { const cap = 0.5 + (G.ec ? techFx(u.c, 'ent') : 0); u.ent = u.ent > cap ? u.ent : Math.min(cap, u.ent + (u.path ? 0 : 0.01)); } }
      else u.org = Math.min(T.org, u.org + 0.5);
      // reinforcement
      if (!u.out && u.men < T.men && !nearFoe(u.c, u.h)) {
        const cs = G.cs[u.c]; const need = Math.min(T.men - u.men, 80 * T.men / MEN * (1 + (G.ec ? techFx(u.c, 'reinf') : 0))); const got = Math.max(0, Math.min(need, cs.mp));
        if (got > 0) { u.exp = (u.exp * u.men + 0.05 * got) / (u.men + got); u.men += got; cs.mp -= got; }
      }
    }
    if (u.out > 14) u.men -= T.men * 0.01;
  }
  G.units = G.units.filter(u => {
    if (u.men > fullMen(u) * 0.04) return true;
    if (u.c === G.player) UI.notify(`${TYPES[u.t].n} brigade destroyed ${nearPlaceName(u.h)}`, 'bad', u.h);
    return false;
  });

  // ---- countries: manpower, training
  M.countries.forEach((c, ci) => {
    const cs = G.cs[ci];
    const law = G.so && G.so[ci] ? LAWS[G.so[ci].law].mp : 0.02;
    cs.mp += c.pop * law * (1 + (G.ec ? techFx(ci, 'mp') : 0)) / (20 * 365);
    if (cs.queue.length) {
      const slots = trainingSlots(ci);
      const speed = trainSpeed(ci);
      for (let s = 0; s < Math.min(slots, cs.queue.length); s++) {
        const q = cs.queue[s]; q.left -= speed;
      }
      const done = cs.queue.filter(q => q.left <= 0);
      cs.queue = cs.queue.filter(q => q.left > 0);
      for (const q of done) {
        const h = trainHex(ci, q.at);
        if (h < 0) continue;
        const u = addUnit(ci, q.t, h, { org: 0.5, exp: 0, army: q.army || 0 });
        if (ci === G.player) UI.notify(`New ${TYPES[q.t].n.toLowerCase()} brigade ready in ${nearPlaceName(h)}`, 'good', h);
      }
    }
  });

  // ---- wars: exhaustion, score, peace
  for (const w of G.wars) updateWar(w);
  AI.peaceCheck();
  // ---- timed operations, decisions, goals, story
  if (G.ev) { try { Events.daily(); } catch (e) { console.error('ev', e); } }
  try { Ops.tick(); Goals.tick(); Story.tick(); } catch (e) { console.error('ops', e); }

  // ---- society every five days, refugees daily
  if (G.so) { if (G.day % 5 === 0) Soc.unrestTick(); Soc.refugees(); }
  // ---- the monthly round: economy, politics, society, events, integration
  if (dateOf(G.day).getUTCDate() === 1) {
    if (G.ec) { try { Econ.monthly(); } catch (e) { console.error('econ', e); } }
    Timed.monthly(); Dmg.monthly();   // after output: what counted this month may end or heal now
    if (G.so) { try { Soc.monthly(); } catch (e) { console.error('soc', e); } }
    if (G.dip) { try { Pol.monthly(); } catch (e) { console.error('pol', e); } }
    if (G.ev) { try { Events.monthly(); } catch (e) { console.error('ev', e); } }
    for (const i of M.playable) if (G.integ[i] < 100 && G.ctrl[i] === G.owner[i]) {
      const o = G.owner[i]; const cl = closeness(M.cul1[i], natCul(o));
      G.integ[i] = Math.min(100, G.integ[i] + (1 + 2 * cl) * (G.ec && hasPlan(o, 'unity') ? 2 : 1));
    }
    if (G.day > 5) Save.save({ cloud: dateOf(G.day).getUTCMonth() % 3 === 0 });
  }
  { const hk = DAYHOOKS[dateOf(G.day).getUTCDate()]; if (hk) for (const f of hk) { try { f(); } catch (e) { console.error('hook', e); } } }
  // ---- countries: size, and those that lost their last land
  if (typeof Nation !== 'undefined') Nation.daily();
  if (typeof Pass !== 'undefined') Pass.daily();
  rebuildIndex();
}

function isEngagedDefender(u) { const b = battles.get(u.h); return !!(b && b.def.includes(u.id)); }
function moveUnit(u, h) { u.h = h; }
function trainSpeed(ci) { return 1 + (G.ec ? techFx(ci, 'train') + 0.33 * planRamp(ci, 'military') : 0) + (G.boost && G.boost[ci] && G.boost[ci].train > G.day ? 0.25 : 0); }
function trainingSlots(ci) { return 1 + Math.round(Math.sqrt(M.countries[ci].pop / 1e6) / 2); }
function spawnHex(ci) {
  const cap = M.countries[ci].cap;
  if (G.ctrl[cap] === ci && uAt(cap).filter(u => u.c === ci).length < STACK * 2) return cap;
  let best = -1, bp = -1;
  for (const i of M.playable) if (G.ctrl[i] === ci && G.owner[i] === ci && M.terrain[i] === 5 && M.pop[i] > bp) { bp = M.pop[i]; best = i; }
  if (best < 0) for (const i of M.playable) if (G.ctrl[i] === ci) return i;
  return best;
}
// where a new brigade appears: the place chosen for it, a hex beside it when it is full, or the nearest land we still hold
function trainHex(ci, at) {
  if (at == null || at < 0) return spawnHex(ci);
  const ok = h => G.ctrl[h] === ci && uAt(h).filter(u => u.c === ci).length < STACK && !uAt(h).some(u => atWar(u.c, ci));
  const seen = new Set([at]); let q = [at];
  for (let r = 0; r < 12 && q.length; r++) { for (const h of q) if (ok(h)) return h; const n = []; for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !seen.has(j)) { seen.add(j); n.push(j); } } q = n; }
  return spawnHex(ci);
}
// brigades can be trained in any hex that is really ours and in supply
function canTrainAt(c, h) { return h >= 0 && M.ctype[h] === 2 && G.owner[h] === c && G.ctrl[h] === c && inSupply(c, h) ? '' : 'Choose a hex of our own that is in supply'; }
// an attack out of a friend's land, when that friend is not in the war
function fromHost(u, foe) { const k = G.ctrl[u.h]; if (k !== u.c && foe !== k && atWar(u.c, foe) && friendly(u.c, k) && !atWar(k, foe)) Pass.used(k, u.c, foe); }
function startOcc(h, c) {
  if (!atWar(c, G.ctrl[h]) && G.owner[h] !== c) return;   // guests on friendly land take nothing
  const o = G.occ[h]; if (o && (o.c === c || (!atWar(o.c, c) && uAt(h).some(u => u.c === o.c)))) return;
  const city = M.terrain[h] === 5 ? 4 : 0;
  const days = G.owner[h] === c ? 1 : Math.max(2, Math.round((G.owner[h] === G.ctrl[h] ? 4 : 2) + city + Math.min(4, M.pop[h] / 100000)));
  G.occ[h] = { c, d: days };
}
function flipHex(h, c) {
  const prev = G.ctrl[h], own = G.owner[h];
  if (prev === c) return;
  // land taken back for a country on our side in this war goes back to it
  if (own !== c && own !== prev && own < NC() && G.ec && G.ec[own] && atWar(own, prev) && !atWar(own, c)) c = own;
  G.ctrl[h] = c; dirtyMap = true;
  // a city changing hands is news
  const p = M.placeAt.get(h);
  if (p && p.p >= 100000) {
    const msg = G.owner[h] === c ? `${cname(c)} retakes ${p.n}` : `${cname(c)} takes ${p.n} from ${cname(prev)}`;
    logMsg(msg, c === G.player ? 'good' : (prev === G.player ? 'bad' : 'info'), h);
    if (c === G.player || prev === G.player) UI.notify(msg, c === G.player ? 'good' : 'bad', h);
  }
  if ((M.flags[h] & 4) && G.owner[h] === prev) {
    logMsg(`${cname(prev)}'s capital ${hexName(h)} has fallen to ${cname(c)}`, prev === G.player ? 'bad' : 'good', h);
    if (prev === G.player || c === G.player) UI.autoPause('capital');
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
      if (!atWar(c, k)) { ok = false; break; }
      if (holder < 0) holder = c; else if (holder !== c) { ok = false; break; }
      any = true;
    }
    if (ok && any && holder >= 0 && !uAt(i).some(u => u.c === k || friendly(u.c, k))) flipHex(i, holder);
  }
}

/* ---------------------------------------------------------------- battles */
function resolveBattles() {
  const now = new Map();
  for (const u of G.units) {
    if (u.sail || !u.ord || u.ord.k !== 'attack') continue;
    const t = u.ord.h;
    if (!u.landing) {
      let adj = false; for (let k = 0; k < 6; k++) if (M.nb[u.h * 6 + k] === t) adj = true;
      if (!adj) { u.ord = null; continue; }
    }
    if (!atWar(u.c, G.ctrl[t]) && !uAt(t).some(x => atWar(u.c, x.c))) { u.ord = null; continue; }
    let b = now.get(t); if (!b) now.set(t, b = { att: [], c: u.c });
    if (b.c !== u.c && atWar(b.c, u.c)) continue;   // allies attack side by side; enemies of each other do not
    b.att.push(u);
  }
  const next = new Map();
  for (const [t, b] of now) {
    let att = b.att.filter(u => u.org > typeOf(u).org * 0.12);
    if (!att.length) { for (const u of b.att) u.ord = null; continue; }
    // several countries on one target: the strongest leads the attack and takes the hex
    if (att.some(u => u.c !== b.c)) { const p = {}; for (const u of att) p[u.c] = (p[u.c] || 0) + attackPower(u, t); b.c = +Object.keys(p).sort((x, y) => p[y] - p[x])[0]; }
    let defs = uAt(t).filter(x => atWar(x.c, b.c) && !x.sail);
    if (defs.length) att = att.filter(u => u.c === b.c || atWar(u.c, defs[0].c));
    if (!defs.length) {
      // empty or abandoned hex: walk in
      for (const u of att) {
        if (u.landing) { u.landing = false; u.ord = null; if (G.ctrl[t] !== u.c) startOcc(t, u.c); continue; }
        if (uAt(t).filter(x => x.c === u.c).length >= STACK || uAt(t).some(x => x.c !== u.c && !atWar(x.c, u.c) && atWar(x.c, G.ctrl[t]))) { u.ord = null; continue; }
        if (u.c !== b.c) continue;
        u.prog += typeOf(u).spd * (u.out ? 0.5 : 1) * 0.7 / TERRAIN[M.terrain[t]].cost;
        if (u.prog >= 1) {
          const then = u.ord.then; u.ord = null; u.path = null;
          fromHost(u, G.ctrl[t]); u.prog = 0; u.h = t; u.ent = 0; if (G.ctrl[t] !== u.c) startOcc(t, u.c);
          if (then && then.length) { u.path = then; u.ord = { k: 'move' }; }
        }
      }
      continue;
    }
    // width limits
    att.sort((a, b2) => attackPower(b2, t) - attackPower(a, t)); att = att.slice(0, 8);
    defs.sort((a, b2) => defendPower(b2) - defendPower(a)); const engagedD = defs.slice(0, STACK);
    const o = battleOdds(att, t, engagedD);
    const R = o.R;
    const old = battles.get(t);
    const days = old ? old.days + 1 : 1;
    if (days === 1) for (const u of att) if (G.ctrl[u.h] !== u.c) fromHost(u, defs[0].c);
    const rF = () => 0.85 + 0.3 * rnd();
    // modern war favours the defender: attackers bleed more, even when they win
    const dLoss = 4.5 * Math.pow(R, 0.7), aLoss = 6 * Math.pow(1 / R, 0.8); let casD = 0, casA = 0; const ter = M.terrain[t], foeD = defs[0].c;
    for (const u of engagedD) {
      u.org -= dLoss * rF(); const m = u.men * 0.0045 * Math.pow(R, 0.7) * rF();
      u.men -= m; G.cs[u.c].cas += m; warLoss(u.c, b.c, m); u._fought = true; u.exp = Math.min(1, u.exp + 0.004); casD += m; (u.tx = u.tx || {})[ter] = Math.min(0.5, (u.tx[ter] || 0) + 0.004);
    }
    for (const u of att) {
      u.org -= aLoss * rF(); const m = u.men * 0.008 * Math.pow(1 / R, 0.6) * rF();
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
      const attC = b.c;
      const advancing = att.filter(u => u.org > typeOf(u).org * 0.15 && G.units.includes(u));
      if (atWar(attC, G.ctrl[t])) flipHex(t, attC);   // enemies driven off a friend's land: it stays theirs
      delete G.occ[t];
      let placed = 0;
      for (const u of advancing) {
        const then = u.ord && u.ord.then;
        u.ord = null;
        if (u.c !== G.ctrl[t]) continue;   // allies who helped, or who took it back for a friend, stay where they are
        if (placed < STACK) { u.h = t; u.ent = 0; u.org -= typeOf(u).org * 0.1; placed++; u.landing = false; if (then && then.length) { u.path = then; u.ord = { k: 'move' }; } }
      }
      if (attC === G.player || G.ctrl[t] === G.player) logMsg(`Battle ${nearPlaceName(t)} won by ${cname(attC)}`, attC === G.player ? 'good' : 'bad', t);
      dirtyMap = true;
      continue;
    }
    for (const u of att) if (u.org <= typeOf(u).org * 0.12) { u.ord = null; if (u.landing) { u.landing = false; retreatOrSurrender(u, t, []); } }
    next.set(t, { att: att.map(u => u.id), def: defs.map(u => u.id), R, days, ac: b.c, dc: defs[0].c, casA: (old ? old.casA || 0 : 0) + casA, casD: (old ? old.casD || 0 : 0) + casD });
  }
  battles = next;
  G.units = G.units.filter(u => !u._dead);
}
// what a brigade is doing, in one word, with a colour for the map
const USTATE = {
  defend:  ['Defending', '#ff6b57', 'In a battle: the enemy attacks its hex.'],
  attack:  ['Attacking', '#ff6b57', 'In a battle: it attacks the next hex.'],
  advance: ['Advancing to attack', '#ff9f43', 'On its way to attack; the battle starts on contact.'],
  retreat: ['Retreating', '#ff9f43', 'Driven out of its hex in the last days: regrouping, weak until organisation recovers.'],
  pullback:['Pulling back', '#ff9f43', 'Leaving contact with the enemy: slow, and the rearguard takes losses.'],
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
  if (u.out) return 'cutoff';
  if (u.ret != null && G.day - u.ret <= 4) return 'retreat';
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
  for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0) continue; for (const x of uAt(j)) if (x.c !== c && atWar(c, x.c)) return true; }
  return false;
}
// a brigade wiped out: overrun, caught, surrendered or fallen apart
const LOSTHOW = { overrun: 'overrun while regrouping', caught: 'caught by pursuing tanks', pocket: 'surrounded and surrendered', shattered: 'shattered in the retreat', trapped: 'surrounded and surrendered' };
let killToastDay = -1;
function brigadeLost(u, from, att, how) {
  const men = u.men; u._dead = true; G.cs[u.c].cas += men;
  const foe = att[0] ? att[0].c : -1;
  if (foe >= 0) { const w = findWar(u.c, foe); if (w) { if (w.a === u.c) { w.routA = (w.routA || 0) + 3; w.kA = (w.kA || 0) + 1; } else { w.routB = (w.routB || 0) + 3; w.kB = (w.kB || 0) + 1; } } }
  const T = TYPES[u.t].n.toLowerCase(), txt = LOSTHOW[how];
  logMsg(`${cname(u.c)} ${T} brigade ${txt} ${nearPlaceName(from)}`, u.c === G.player ? 'bad' : (foe === G.player ? 'good' : 'info'), from);
  if (u.c === G.player) { UI.notify(`A ${T} brigade was ${txt}`, 'bad', from); if (how === 'pocket' || how === 'trapped') UI.autoPause('encircled'); }
  else if (foe === G.player && killToastDay !== G.day) { killToastDay = G.day; UI.notify(`${cname(u.c)} ${T} brigade ${txt}`, 'good', from); }
  return men;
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
    if (there.filter(x => x.c === u.c).length >= STACK) s -= 4;   // crowded, but better than surrender
    for (const a of attackers) s += hexDist(j, a);
    if (inSupply(u.c, j)) s += 3;
    s -= there.length * 0.3;
    if (s > bs) { bs = s; best = j; }
  }
  // overrun: broken again while still regrouping from the last retreat
  if (att.length && u.ret != null && G.day - u.ret <= 4 && rnd() < Math.min(0.85, Math.max(0.1, 0.15 + 0.35 * (R - 1)))) return brigadeLost(u, from, att, 'overrun');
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
    let share = 0.035 + Math.min(0.06, mobile * 0.02) + (u.t === 'artillery' ? 0.03 : 0) + (uAt(best).filter(x => x.c === u.c).length >= STACK ? 0.03 : 0) + (inSupply(u.c, best) ? 0 : 0.03);
    share *= 0.85 + 0.3 * rnd();
    // pursuit: tanks can catch brigades slower than themselves
    const caught = mobile > 0 && TYPES[u.t].spd < 1.5 && rnd() < Math.min(0.35, mobile * 0.07) * (R >= 1 ? 1 : 0.5);
    if (caught) share += 0.25 + 0.15 * rnd();
    const lost = u.men * share; u.men -= lost; G.cs[u.c].cas += lost; G.cs[u.c].exh = Math.min(100, G.cs[u.c].exh + 0.05);
    if (att.length) { const w = findWar(u.c, att[0].c); if (w) { if (w.a === u.c) w.routA = (w.routA || 0) + 1; else w.routB = (w.routB || 0) + 1; } }
    if (caught && u.men < fullMen(u) * 0.45) return lost + brigadeLost(u, from, att, 'caught');
    // weak brigades fall apart: the weaker, the likelier
    if (u.men < fullMen(u) * 0.12 || (u.men < fullMen(u) * 0.5 && rnd() < (0.5 - u.men / fullMen(u)) * 1.6)) return lost + brigadeLost(u, from, att, 'shattered');
    if (u.c === G.player || (att[0] && att[0].c === G.player)) logMsg(`${cname(u.c)} ${TYPES[u.t].n.toLowerCase()} brigade ${caught ? 'caught by tanks while retreating' : 'retreats'} ${nearPlaceName(from)}, losing ${Math.round(lost).toLocaleString("en")} men`, u.c === G.player ? 'bad' : 'good', best);
    u.h = best; u.org = Math.max(u.org, 1); u.ord = null; u.path = null; u.ent = 0; u.landing = false; u.ret = G.day;
    if (unitIndex) { const a = unitIndex.get(from); if (a) unitIndex.set(from, a.filter(x => x !== u)); let b2 = unitIndex.get(best); if (!b2) unitIndex.set(best, b2 = []); b2.push(u); }
    return lost;
  } else {
    // try to break out through up to three enemy hexes to friendly lines, at a heavy cost
    const out = breakout(u, from);
    if (out >= 0) return breakOut(u, from, out);
    return brigadeLost(u, from, att, 'trapped');
  }
}
function breakOut(u, from, out) {
  const lost = u.men * 0.4; u.men -= lost; G.cs[u.c].cas += lost;
  u.h = out; u.org = 1; u.ord = null; u.path = null; u.ent = 0; u.landing = false; u.ret = G.day;
  if (unitIndex) { const a = unitIndex.get(from); if (a) unitIndex.set(from, a.filter(x => x !== u)); let b2 = unitIndex.get(out); if (!b2) unitIndex.set(out, b2 = []); b2.push(u); }
  if (u.c === G.player) UI.notify(`${TYPES[u.t].n} brigade broke out of encirclement with heavy losses`, 'bad', out);
  return lost;
}
function breakout(u, from, needSup) {
  const seen = new Set([from]); let q = [from];
  for (let step = 0; step < 3 && q.length; step++) {
    const nq = [];
    for (const h of q) for (let k = 0; k < 6; k++) {
      const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j);
      if (uAt(j).some(x => atWar(x.c, u.c))) continue;
      if ((G.ctrl[j] === u.c || friendly(u.c, G.ctrl[j])) && (!needSup || inSupply(u.c, j))) return j;
      nq.push(j);
    }
    q = nq;
  }
  return -1;
}

/* ---------------------------------------------------------------- war score, exhaustion */
function valueOf(c) { let v = 0; for (const i of M.playable) if (G.owner[i] === c) v += M.value[i]; return v || 1; }
// men lost by c in its war with foe: each war keeps its own count
function warLoss(c, foe, n) { const w = n > 0 ? findWar(c, foe) : null; if (!w || w.ca == null) return; if (w.a === c) w.ca += n; else w.cb += n; }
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
  // battles: losses and routs (brigades driven back) both count
  const battleTerm = 15 * Math.tanh((casB - casA) / 40000) + Math.max(-10, Math.min(10, ((w.routB || 0) - (w.routA || 0)) * 0.3));
  w.ws = Math.max(-100, Math.min(100, 100 * w.occA - 100 * w.occB + battleTerm));   // from a's view
  for (const [c, occ] of [[w.a, w.occB], [w.b, w.occA]]) {
    const cs = G.cs[c], pop = M.countries[c].pop;
    const target = Math.min(100, 100 * (cs.cas - (cs.cas0 || 0)) / Math.max(20000, pop * 0.01) * 0.5 + occ * 80);
    cs.exh = Math.max(cs.exh, Math.min(100, cs.exh * 0.98 + target * 0.02 + 0.02)) + 0.1;
    cs.exh = Math.min(100, cs.exh);
  }
}
function wsFor(w, c) { return w.a === c ? w.ws : -w.ws; }
function occupiedShareOf(w, c) { return w.a === c ? w.occB : w.occA; }   // share of c's land the enemy holds

/* ---------------------------------------------------------------- war and peace actions */
function declareWar(a, b) {
  if (atWar(a, b) || a === b) return;
  G.wars.push({ a, b, start: G.day, ws: 0, occA: 0, occB: 0, ca: 0, cb: 0 });
  logMsg(`${cname(a)} declares war on ${cname(b)}`, a === G.player || b === G.player ? 'bad' : 'info');
  dirtyMap = true;
  AI.onWar(a, b);
}
function makePeace(a, b, kind) {
  const w = findWar(a, b); if (!w) return;
  let moved = 0;
  for (const i of M.playable) {
    const o = G.owner[i], c = G.ctrl[i];
    if (!((o === a && c === b) || (o === b && c === a))) continue;
    if (kind === 'white') { G.ctrl[i] = o; }
    else if (kind === 'claim') {
      const reg = w.cb;
      if (c === w.attacker && (w.cbo ? cbHas(w.cbo, i) : M.region[i] === reg)) { G.owner[i] = c; G.integ[i] = 0; moved++; } else G.ctrl[i] = o;
    }
    else { G.owner[i] = c; G.integ[i] = 0; moved++; }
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
      if (G.ctrl[u.h] !== u.c && !friendly(u.c, G.ctrl[u.h]) && !atWar(u.c, G.ctrl[u.h])) { const h = nearestOwn(u.c, u.h); u.h = h >= 0 ? h : M.countries[u.c].cap; }
    }
  }
  const msg = kind === 'white' ? `${cname(a)} and ${cname(b)} make peace; borders return to how they were` : `${cname(a)} and ${cname(b)} make peace; each keeps the land it holds (${moved} hexes change owner)`;
  logMsg(msg, a === G.player || b === G.player ? 'good' : 'info');
  dirtyMap = true;
}
function nearestOwn(c, from) {
  const seen = new Set([from]); let q = [from];
  for (let step = 0; step < 60 && q.length; step++) {
    const nq = [];
    for (const h of q) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j < 0 || seen.has(j)) continue; seen.add(j); if (G.ctrl[j] === c) return j; nq.push(j); }
    q = nq;
  }
  return -1;
}
// how the AI side judges a peace offer from 'from' to 'to'
function peaceAcceptance(from, to, kind) {
  const w = findWar(from, to); if (!w) return { ok: false, score: -99 };
  const wsTo = wsFor(w, to);
  const exh = G.cs[to].exh;
  const lost = occupiedShareOf(w, to) * 100;     // share of 'to' held by 'from'
  const gained = occupiedShareOf(w, from) * 100; // share of 'from' held by 'to'
  const capFall = capFallen(to);
  let score;
  if (kind === 'white') score = -wsTo * 0.8 + exh * 0.6 - gained * 1.2 - 5;
  else score = -wsTo * 1.0 + exh * 0.7 - lost * 1.4 + gained * 1.0 + (capFall ? 40 : 0) - 10;
  if (capFall && lost >= 50) score = Math.max(score, 10);
  if (G.day - w.start < 30 && kind !== 'white') score -= 25;
  return { ok: score >= 0, score: Math.round(score) };
}
