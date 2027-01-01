// Package 1b, the war rules: one line "expected, measured" for every rule. node tests/r1_war.js [FOLDER] [part of a name]
const path = require('path'); const { boot, start, seen, badNumbers } = require('./lib.js');
const dir = process.argv[2] || process.env.GAME_DIR || '/home/claude/dev/game', only = process.argv[3];
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t), near = (a, b, d) => Math.abs(a - b) <= d;
const run = (n, f) => { for (let i = 0; i < n; i++) { tickDay(); if (f && f(i) === false) return i + 1; } return n; };
const parts = []; const part = (name, f) => parts.push([name, f]);
const brig = c => G.units.filter(u => u.c === c), wipe = c => { G.units = G.units.filter(u => u.c !== c); rebuildIndex(); };
const nbs = h => [0, 1, 2, 3, 4, 5].map(k => M.nb[h * 6 + k]).filter(j => j >= 0);
const place = (re, a3) => M.places.find(p => re.test(p.n) && (!a3 || M.countries[M.country[p.i]].a3 === a3)).i;
const fill = (c, h, n, t = 'infantry', o = {}) => Array.from({ length: n }, () => { const u = addUnit(c, t, h, Object.assign({ org: 1, exp: 0.25 }, o)); return u; });
const still = () => { AI.tick = () => { }; AI.recruit = () => { }; };   // nobody gives orders
let aiTick, aiRecruit; const fresh = (a3 = 'TUR', seed = 2026) => { AI.tick = aiTick; AI.recruit = aiRecruit; start(a3, seed); return G.player; };
// open land of country c, r hexes deep, without cities, ports and the capital
const inland = (c, r, ter) => ownHexes(c).find(h => { const s = new Set([h]); let q = [h]; for (let d = 0; d < r; d++) { const n = []; for (const x of q) for (let k = 0; k < 6; k++) { const j = M.nb[x * 6 + k]; if (j < 0 || G.owner[j] !== c || G.ctrl[j] !== c) return false; if (!s.has(j)) { s.add(j); n.push(j); } } q = n; } return (ter == null || M.terrain[h] === ter) && [...s].every(x => M.terrain[x] !== 5 && !(M.flags[x] & 6)); });
const hold = (c, hexes) => { for (const h of hexes) { if (G.ctrl[h] !== c) flipHex(h, c); } hexListsDirty(); };

part('BUG-15', () => {
  const P = fresh(), t = cidx('BGR'); still(); wipe(P); wipe(t); declareWar(P, t);
  const days = (ours, foes, beside = 0) => {
    G.units = G.units.filter(u => u.c !== P && u.c !== t); rebuildIndex();
    const h = ownHexes(t).find(x => M.terrain[x] === 0 && M.pop[x] < 50000 && G.ctrl[x] === t && nbs(x).length === 6 && nbs(x).every(j => G.owner[j] === t && G.ctrl[j] === t)); const n = nbs(h);
    hold(P, [n[3]]); fill(P, h, ours); fill(P, n[3], beside); fill(t, n[0], foes); G.occ = {}; startOcc(h, P); let d = 0; while (G.ctrl[h] !== P && d < 30) { tickDay(); d++; } const st = d >= 30 ? 'stopped' : d; for (const x of [h, n[3]]) flipHex(x, t); return st;
  };
  const s = Resist.slower(ownHexes(t).find(x => M.terrain[x] === 0 && M.pop[x] < 50000 && nbs(x).length === 6 && nbs(x).every(j => G.owner[j] === t)), P), T1 = Math.round(Math.max(2, Math.round(ARMYV.open.days * STEP)) * s), T2 = Math.round(4 * STEP * s) * 2;   // since 3.2 a hostile people makes it longer. Nobody near: the land is open
  const a = days(1, 0), b = days(1, 1), c = days(1, 2), d = days(1, 2, 1);
  ok(a === T1 && b === T2 && c === 'stopped' && d === T2, `BUG-15 taking a plains hex: ${T1} days alone (${a}), ${T2} with one enemy brigade next to it (${b}), stopped by two (${c}), ${T2} with two when a second brigade of ours stands beside it (${d})`);
});
part('BUG-25', () => {
  const P = fresh(), t = cidx('BGR'); still(); wipe(t); declareWar(P, t);
  const line = (() => { for (const h of M.playable) { if (G.owner[h] !== t) continue; let x = h; const l = []; for (let i = 0; i < 6; i++) { l.push(x); x = M.nb[x * 6]; if (x < 0 || G.owner[x] !== t) break; } if (l.length === 6 && l.every(j => M.terrain[j] === 0 && !(M.flags[j] & 6))) return l; } })();
  hold(P, line); const at = d => { G.day += d; const r = line.map(roads); G.day -= d; return r[0]; };
  ok(at(0) === 4 && at(ROADS[0] - 1) === 4 && at(ROADS[0]) === 2 && at(ROADS[1]) === 1 && roadWait(line[0]) === ROADS[0], `BUG-25 roads on taken land cost x4, x2 after ${ROADS[0]} days, x1 after ${ROADS[1]}: ${at(0)}, ${at(ROADS[0])}, ${at(ROADS[1])}`);
  // the promise before the step and the truth after it are the same
  let same = 0, n = 0; const front = frontHexes(P, [t]), targets = [...new Set(front.flatMap(h => nbs(h).filter(j => G.ctrl[j] === t)))].slice(0, 40);
  for (const j of targets) { computeSupply(P); const say = wouldSupply(P, j), own = G.ctrl[j]; G.ctrl[j] = P; const was = G.tk[j]; G.tk[j] = G.day; hexListsDirty(); computeSupply(P); n++; if (inSupply(P, j) === say) same++; G.ctrl[j] = own; if (was === undefined) delete G.tk[j]; else G.tk[j] = was; hexListsDirty(); }
  ok(same === n && n > 5, `BUG-25 "would be in supply" is right for ${same} of ${n} enemy hexes at the front`);
  const far = ownHexes(t).filter(h => G.ctrl[h] === t).sort((a, b) => hexDist(b, front[0]) - hexDist(a, front[0]))[0], u = fill(P, front[0], 1)[0]; computeSupply(P);
  let deep = null; for (const h of ownHexes(t)) { if (G.ctrl[h] !== t || M.terrain[h] === 5) continue; const d = Math.min(...front.map(f => hexDist(f, h))); if (d > 2 && d * STEP < (STEP > 1 ? 5 : 8)) { deep = h; break; } }
  moveUnit(u, deep); u.sup = 4; pullBack(P, [u]); ok(u.path && u.path.length <= 14 && inSupply(P, u.path[u.path.length - 1]) && unitState(u) === 'resupply', `BUG-25 a hungry brigade of an army goes back to supply: ${u.path ? u.path.length + ' steps' : 'no way'}, "${USTATE[unitState(u)][0]}"`);
  const a = { id: 1, name: '1st Army', target: far, still: 4 }; seen.notes.length = 0; const tg = targets[0]; const one = [{ h: front[0] }]; for (let i = 0; i < 3; i++) AI.waiting(a, one, [front[0]], { sent: 0, dry: [tg], hard: [], thr: 1 });
  ok(a.wait && AI.waitText(a).startsWith('Waiting for supply') && seen.notes.length === 1, `BUG-25 an army that stands still says why, once: "${(seen.notes[0] || [])[1]}"`);
  AI.waiting(a, one, [front[0]], { sent: 0, dry: [], hard: [{ h: tg, p: 0.31 }], thr: 0.55 }); const stuck = AI.waitText(a); AI.waiting(a, one, [front[0]], { sent: 2, dry: [], hard: [], thr: 1 }); ok(/^Stuck .*: chance to win 30%, it attacks from 55%$/.test(stuck) && AI.waitText(a) === '', `BUG-25 or for the chance to win: "${stuck}", and nothing when it attacks again`);
});
// decision 9: offensives stay fluid. 32 brigades against Greece, four months, three game numbers. One hex of room: 5.22 and 5.23 hold 12.9 and 12.6 in eleven games, and one game alone moves by 2. The old game held 18 to 37 hexes after four
// months and lost up to 24 of 43 brigades to hunger by the eighth. More games: node tests/r1_offensive.js
part('BUG-25 offensive', () => {
  const held = []; let starved = 0; for (const seed of [2026, 7, 991]) { const o = require('./r1_offensive.js').offensive('GRC', seed, 120, 32, fresh); held.push(o.most); starved += o.starved; }
  const least = 27 / STEP ** 2 - 1, mean = held.reduce((a, b) => a + b, 0) / held.length; ok(mean > least && starved === 0, `BUG-25 the Greek offensive after four months: ${held.join(', ')} hexes, more than ${least.toFixed(0)} on average (${mean.toFixed(0)}), men starved ${starved}`);
});
part('BUG-26', () => {
  const P = fresh(), t = cidx('GRC'); wipe(t); still(); G.wars = []; const c = inland(t, 3); declareWar(P, t);
  const ring = new Set([c]); for (const h of nbs(c)) { ring.add(h); for (const j of nbs(h)) ring.add(j); } ring.delete(c); hold(P, ring); G.ctrl[c] = P; hold(t, [c]); const us = fill(t, c, 6); G.cs[t].mp = 0; const cas = G.cs[t].cas; for (const h of nbs(c)) fill(P, h, 1);
  const offer = Peace.offer; Peace.offer = () => { }; run(130); Peace.offer = offer; const w = findWar(P, t), k = w.a === t ? [w.kA, w.hA, w.ca] : [w.kB, w.hB, w.cb];
  ok(near(G.cs[t].cas - cas, 23000, 1500) && k[0] === 6 && k[1] === 6 && near(k[2], G.cs[t].cas - cas, 200), `BUG-26 six brigades starve or surrender in the open: 23,000 to 24,000 men counted (${Math.round(G.cs[t].cas - cas)}), 6 destroyed by hunger (${k[1]} of ${k[0]})`);
});
part('BUG-28', () => {
  const P = fresh(), az = cidx('AZE'), ar = cidx('ARM'); still(); G.wars = []; declareWar(az, ar); declareWar(P, ar);
  const by = new Map(); for (const h of ownHexes(ar)) { const d = M.district[h]; by.set(d, (by.get(d) || []).concat(h)); } const D = [...by.values()].sort((a, b) => b.length - a.length)[0], k = Math.ceil(D.length / 2);
  D.forEach((h, i) => { G.ctrl[h] = i < k ? az : P; }); hexListsDirty(); const ours = D.slice(k);
  const b = Peace.build(az, ar, { preset: 'white', d: { [M.district[D[0]]]: 1 } }); ok(!ours.some(h => b.land.has(h)), 'BUG-28 a deal between two others does not touch the hexes we hold');
  makePeace(az, ar, 'districts'); ok(ours.every(h => G.owner[h] === ar && G.ctrl[h] === P) && !!findWar(P, ar) && G.log.some(l => /that we hold stay/.test(l.t)), `BUG-28 after their peace our ${ours.length} hexes stay ours to hold: "${(G.log.find(l => /that we hold/.test(l.t)) || {}).t}"`);
});
part('BUG-29', () => {
  fresh(); const km = (a, b) => { const r = Sea.route(a, b); return r ? r.km : null; }, port = (re, a3) => { const c = place(re, a3); return [c, ...Sea.ring(c, 3)].find(h => M.flags[h] & 2) ?? c; }, coast = (re, a3) => { const c = place(re, a3); return Sea.ring(c, 3).find(h => M.flags[h] & 1); };
  const rize = port(/^Rize/), mak = coast(/^Makhachkala/), bat = coast(/^Batumi/), iz = port(/^[İI]zmir/), rho = coast(/^(Rhodes|Rodos|Ródos)/), tra = port(/^Trabzon/), ode = coast(/^Odes/), ist = port(/^Istanbul/);
  const v = [km(rize, mak), km(rize, bat), km(iz, rho), km(tra, ode), km(tra, iz), km(ist, tra)];
  ok(v[0] === null && near(v[1], 120, 40) && near(v[2], 500, 40 + 20 * STEP) && near(v[3], 1080, 80 + 20 * STEP) && v[4] > 1500 && v[5] > 700 && v[5] < 1200, `BUG-29 by sea: Rize-Makhachkala no way (${v[0]}), Batumi 120 km (${v[1]}), Izmir-Rhodes 500 (${v[2]}), Trabzon-Odesa 1,080 (${v[3]}), Trabzon-Izmir over 1,500 (${v[4]}), Istanbul-Trabzon (${v[5]})`);
  const r = Sea.route(tra, ode); ok(r.path.slice(1, -1).every(h => M.ctype[h] === 0), 'BUG-29 the route runs only over sea hexes');
  const all = M.playable.filter(h => M.flags[h] & 2), nosea = all.filter(h => !Sea.net().nb.slice(h * 6, h * 6 + 6).some(j => j >= 0)); Sea.search([iz], 60000); const { nb, D } = Sea.net(); const no = all.filter(h => ![0, 1, 2, 3, 4, 5].some(k => nb[h * 6 + k] >= 0 && D[nb[h * 6 + k]] < 65535));
  ok(no.every(h => /Baku|Makhachkala|Derbent|Lankaran|Sumqayt|Aktau|Astrakhan|Azerbaijan|Dagestan|Kalmykia|Lənkəran/i.test(hexName(h) + M.regions[M.region[h]].n)) && !nosea.length, `BUG-29 only ports of the Caspian Sea have no way to Izmir: ${[...new Set(no.map(hexName))].join(', ')}`);
  let t0 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) { Sea._r.clear(); Sea.route(iz, ode); } ok(Number(process.hrtime.bigint() - t0) / 2e7 < 12, `BUG-29 one search takes ${(Number(process.hrtime.bigint() - t0) / 2e7).toFixed(1)} ms`);
  const P = G.player, t = cidx('GRC'); declareWar(P, t); G.units.filter(u => u.c === P).slice(0, 9).forEach(u => { moveUnit(u, iz); }); rebuildIndex(); const us = G.units.filter(u => u.c === P && u.h === iz).slice(0, 9), p = Sea.plan(us, rho), on = {}; for (const x of p.go) on[x.to] = (on[x.to] || 0) + 1;
  ok(p.go.length + p.stay === us.length && Object.values(on).every(n => n <= STACK) && p.go.length > 6, `BUG-32 nine sail to Rhodes: ${Object.values(on).join(' + ')} on ${Object.keys(on).length} hexes, ${p.stay} stay ${p.why}`);
});
part('BUG-30', () => {
  const P = fresh(), t = cidx('GRC'); wipe(t); still(); G.cs[t].mp = 0; G.wars = []; declareWar(P, t);
  const tg = ownHexes(t).filter(h => (M.flags[h] & 2) && M.terrain[h] !== 5 && !(M.flags[h] & 4)).sort((a, b) => hexDist(a, place(/^(Rhodes|Rodos|Ródos)/)) - hexDist(b, place(/^(Rhodes|Rodos|Ródos)/)))[0], us = brig(P).slice(0, 6); for (const u of us) { u.sail = { to: tg, d: 2, d0: 2 }; } rebuildIndex(); run(63);
  const men = us.reduce((a, u) => a + (G.units.includes(u) ? u.men : 0), 0); ok(G.ctrl[tg] === P && us.every(u => u.sup === 10 && !u.out), `BUG-30 six brigades in the captured port ${hexName(tg)} have supply 10 on day 63 (${us[0].sup}), ${Math.round(men)} men`);
});
part('BUG-31', () => {
  const P = fresh(), t = cidx('BGR'); wipe(t); still(); G.cs[t].mp = 0; G.wars = []; const c = M.countries[t].cap; declareWar(P, t);
  const ring = new Set(); for (const h of nbs(c)) { ring.add(h); for (const j of nbs(h)) if (j !== c) ring.add(j); } hold(P, ring); const us = fill(t, c, 6); for (const h of nbs(c)) fill(P, h, 2); computeSupply(P);
  let cut = 0; seen.notes.length = 0; run(1); const s0 = stores(c); run(150, () => { if (!cut && us.some(u => G.units.includes(u) && u.out)) cut = G.day; });
  ok(near(s0, 90, 2) && near(cut, 107, 5), `BUG-31 a surrounded capital: stores ${s0} days, its brigades are cut off on day 107 (${cut})`);
  ok(seen.notes.some(x => /is surrounded: stores for/.test(x[1])) && seen.notes.some(x => /stores for (10|9|8|7) more days/.test(x[1])), `BUG-31 messages: ${seen.notes.filter(x => /stores/.test(x[1])).map(x => 'day ' + x[0] + ' "' + x[1] + '"').join(', ')}`);
  flipHex(nbs(c)[0], t); const out = [...nbs(nbs(c)[0])].find(h => G.ctrl[h] === P && !nbs(c).includes(h)); let h = out, g = 0; while (h != null && g++ < 6) { flipHex(h, t); h = nbs(h).find(j => G.ctrl[j] === P && G.owner[j] === t); } for (const x of ownHexes(t)) if (G.ctrl[x] !== t && x !== c && hexDist(x, c) > 1.5) flipHex(x, t); hexListsDirty(); const e0 = G.sto[c] ? G.sto[c][0] : 0; run(8); ok(stores(c) === -1 && (G.sto[c] || [99])[0] >= e0 + 8, `BUG-31 linked again, the stores fill up: ${Math.round(e0)} to ${Math.round((G.sto[c] || [90])[0])} days`);
});
part('BUG-31 enclave', () => {
  const P = fresh(), t = cidx('BGR'), e = cidx('GRC'); still(); G.wars = []; const c = inland(t, 2), own = [c, ...nbs(c)]; for (const h of own) { G.owner[h] = P; G.ctrl[h] = P; G.integ[h] = 0; } hexListsDirty(); const u = fill(P, c, 1)[0]; declareWar(P, e); run(40);
  ok(!u.out && u.sup === 10, `BUG-31 a brigade in an enclave inside a neutral country is fed through it: supply ${u.sup}`); declareWar(P, t); run(25); ok(u.out > 0, `BUG-31 and cut off when that country becomes an enemy: ${u.out} days`);
});
part('BUG-32', () => {
  const P = fresh(); still(); G.wars = []; const L = (() => { for (const h of ownHexes(P)) { let x = h; const p = []; for (let i = 0; i < 3; i++) { x = M.nb[x * 6]; if (x < 0 || G.owner[x] !== P || M.terrain[x] !== 0 || uAt(x).length) break; p.push(x); } if (p.length === 3 && !uAt(h).length) return [h, p]; } })();
  const us = []; for (let i = 0; i < STACK + 3; i++) { const u = fill(P, L[0], 1)[0]; u.h = L[0]; u.path = L[1].slice(); u.ord = { k: 'move' }; us.push(u); } rebuildIndex(); run(8); ok(us.filter(u => u.h === L[1][2]).length === STACK, `BUG-32 ${STACK + 3} ordered into one hex: ${STACK} inside (${us.filter(u => u.h === L[1][2]).length})`);
  const cap = M.countries[P].cap; for (let i = 0; i < STACK + 2; i++) G.cs[P].queue.push({ t: 'infantry', left: 0.5, total: 45, at: cap }); run(4); ok(uAt(cap).filter(u => u.c === P).length <= STACK, `BUG-32 ${STACK + 2} new brigades at the capital: ${uAt(cap).filter(u => u.c === P).length} there, the others next to it`);
  const t = cidx('BGR'); declareWar(P, t); const b = frontHexes(P, [t]).flatMap(h => nbs(h).filter(j => G.ctrl[j] === t))[0]; hold(P, [b]); brig(P).slice(0, 2 * STACK + 2).forEach(u => { u.h = b; }); rebuildIndex(); makePeace(P, t, 'white'); const by = {}; for (const u of brig(P)) if (!u.sail) by[u.h] = (by[u.h] || 0) + 1; ok(Math.max(...Object.values(by)) <= STACK, `BUG-32 ${2 * STACK + 2} brigades go home after a peace: at most ${STACK} in a hex (${Math.max(...Object.values(by))})`);
});
part('BUG-32 world', () => {
  fresh('TUR', 7); let most = 0; const who = []; const count = () => { const by = new Map(); for (const u of G.units) if (!u.sail) { const k = u.h * 256 + u.c; by.set(k, (by.get(k) || 0) + 1); } let n = 0; for (const [k, v] of by) if (v > STACK) { n++; who.push(`day ${G.day} ${cname(k & 255)} ${v} ${nearPlaceName(k >> 8)} (${uAt(k >> 8).filter(u => u.ret != null && G.day - u.ret <= 20).length} driven back)`); } return n; };
  let sum = 0; run(180, () => { if (G.day > 30 && G.day % 10 === 0) { const n = count(); sum += n; most = Math.max(most, n); } }); ok(sum / 15 <= 1, `BUG-32 half a year of the world: ${(sum / 15).toFixed(1)} hexes over ${STACK} at each look, most ${most} ${who.slice(0, 3).join('; ')}`);
});
part('BUG-33', () => {
  const P = fresh(), t = cidx('BGR'); wipe(t); still(); G.wars = []; const f = frontHexes(P, [t]), h = f.find(x => nbs(x).some(j => G.ctrl[j] === P && !f.includes(j))), foe = nbs(h).find(j => G.ctrl[j] === t), back = nbs(h).find(j => G.ctrl[j] === P && !f.includes(j)); brig(P).forEach(u => { if (hexDist(u.h, h) < 4) u.h = M.countries[P].cap; }); rebuildIndex();
  const me = fill(P, h, 1)[0]; fill(t, foe, 5); declareWar(P, t); const push = () => brig(t).forEach(u => { if (u.h === foe) u.ord = { k: 'attack', h }; }); push(); tickDay(); const inside = isEngagedDefender(me), cas = G.cs[P].cas, org = me.org, p = pullOut(me); me.path = [back]; me.ord = { k: 'move' }; me.prog = 0; let d = 0; while (me.h === h && d < 12) { push(); tickDay(); d++; }
  ok(inside && me.h === back && d <= 3 * STEP, `BUG-33 a brigade leaves the battle when ordered: ${d} days`); ok(p.ok && p.men > 60 && p.men < 140, `BUG-33 the price is said before: "${p.text}"`); ok(G.cs[P].cas - cas > 60, `BUG-33 and paid: ${Math.round(G.cs[P].cas - cas)} men lost, organisation ${Math.round(org)} to ${Math.round(me.org)}`);
});
part('BUG-34', () => {
  const P = fresh(); still(); G.wars = []; const days = (t, ter, n) => { for (const h of ownHexes(P)) for (let k = 0; k < 6; k++) { let x = h; const p = []; for (let i = 0; i < n; i++) { x = M.nb[x * 6 + k]; if (x < 0 || G.owner[x] !== P || M.terrain[x] !== ter || uAt(x).length) break; p.push(x); } if (p.length < n) continue; const u = fill(P, h, 1, t)[0]; moveUnit(u, h); u.path = p; u.ord = { k: 'move' }; let d = 0; while (u.path && d < 60) { tickDay(); d++; } G.units = G.units.filter(y => y !== u); rebuildIndex(); return d; } return null; };
  const v = [days('infantry', 0, 5), days('armour', 0, 5), days('infantry', 3, 4), days('armour', 3, 4), days('sf', 3, 4)];
  const w = [5, 3, 10, 6].map(d => d * STEP); ok(v.slice(0, 4).every((d, i) => near(d, w[i], 0.5 * STEP)), `BUG-34 five plains hexes: infantry ${w[0]} days (${v[0]}), armour ${w[1]} (${v[1]}). Four mountain hexes: infantry ${w[2]} (${v[2]}), armour ${w[3]} (${v[3]}), special forces ${v[4]}`);
});
part('BUG-35', () => { fresh(); const v = [1, 1.5, 2, 2.5, 9].map(R => Math.round(overrunChance(R) * 100)); ok(v.every((x, i) => near(x, [15, 33, 50, 68, 85][i], 1)) && /15% against an equal enemy/.test(USTATE.retreat[2]), `BUG-35 beaten again within four days: ${v.join('%, ')}% at odds 1, 1.5, 2, 2.5 and 9, and the text says it`); });

part('will: list', () => {
  const P = fresh(), t = cidx('GRC'); Pol.declare(P, t); run(30); for (const c of [P, t, cidx('RUS'), cidx('UKR')]) { const r = Will.report(c, true), s = r.start.v + r.lines.reduce((a, x) => a + x.v, 0), parts = r.start.parts.reduce((a, x) => a + x[1], 0); ok(s === r.will && near(parts, r.start.v, 1), `will of ${cname(c)}: ${r.will} = ${r.start.text} ${r.start.v}${r.lines.map(x => `, ${x.text} ${x.v}`).join('')}`); }
  const a = Will.role(findWar(P, t), P), b = Will.role(findWar(P, t), t); ok(a.k === 'attack' && a.l[0][1] === 50 && b.k === 'home' && b.l[0][1] === 80, `start: attacker without a reason 50 (${a.l[0][1]}), attacked 80 (${b.l[0][1]})`);
});
part('will: no clock', () => {
  const P = fresh(), t = cidx('GRC'); Pol.declare(P, t); run(10); const a = [P, t].map(c => Will.sum(Will.lines(c))); G.day += 3650; Will._l = null; const b = [P, t].map(c => Will.sum(Will.lines(c))); ok(a.every((x, i) => near(x, b[i], 1e-9)), `ten years on the calendar alone change nothing: ${a.map(x => x.toFixed(1)).join('/')} and ${b.map(x => x.toFixed(1)).join('/')}`);
});
part('will: up and down', () => {
  const P = fresh(), t = cidx('GRC'); still(); Pol.declare(P, t); run(5); const v = () => { Will._l = null; return Will.sum(Will.lines(t)); }, w0 = v(); const hs = ownHexes(t).slice(0, Math.round(ownHexes(t).length * 0.4)); for (const h of hs) G.ctrl[h] = P; hexListsDirty(); const w1 = v(); for (const h of hs) G.ctrl[h] = t; hexListsDirty(); const w2 = v(); ok(w1 < w0 - 8 && near(w2, w0, 0.01), `lost land lowers it, land taken back raises it: ${w0.toFixed(0)}, ${w1.toFixed(0)}, ${w2.toFixed(0)}`);
  const u = brig(t)[0], p0 = eff(u); G.cs[t].will = 0; const p1 = eff(u); G.cs[t].will = 20; const p2 = eff(u); ok(near(p1 / p0, 0.8, 0.001) && near(p2 / p0, 0.9, 0.001), `low will weakens brigades: ${(p2 / p0).toFixed(2)} at 20, ${(p1 / p0).toFixed(2)} at 0`); ok(Will.unrest(t) === 0 && (G.cs[t].will = 4, Will.unrest(t) === -8), 'and stability: 0 at 20, -8 at 4');
});
part('collapse', () => {
  const P = fresh(), ar = cidx('ARM'), az = cidx('AZE'); still(); Pol.declare(az, ar); G.wars = G.wars.filter(w => [w.a, w.b].includes(ar) && [w.a, w.b].includes(az)); run(5); const L = ownHexes(ar).slice().sort((a, b) => G.pop[b] - G.pop[a]); let n = 0; for (const h of L) { if (Will.broken(ar)) break; G.ctrl[h] = az; n++; hexListsDirty(); Will._l = null; }
  const lost = Will.lost(ar), line = Will.line(ar); run(10); ok(!findWar(az, ar) && lost >= 0.5 && lost <= 0.85, `a computer country gives up at the line: lost ${(lost * 100).toFixed(0)}% (${n} of ${L.length} hexes), line ${(line * 100).toFixed(0)}%. "${(G.log.find(l => /gives up after/.test(l.t)) || {}).t}"`);
  const Q = fresh('ARM'), z = cidx('AZE'); still(); G.wars = []; Pol.declare(z, Q); run(5); for (const h of ownHexes(Q)) if (h !== homeCap(Q)) G.ctrl[h] = z; G.ctrl[homeCap(Q)] = z; const some = ownHexes(Q).slice(0, 3); for (const h of some) G.ctrl[h] = Q; hexListsDirty(); seen.cards.length = 0; require('./lib.js').opt.cards = 'last'; run(40); const asked = seen.cards.filter(x => x === 'We cannot go on').length; ok(!!findWar(z, Q) && asked === 1, `the player is asked once and may fight on: ${asked} card, still at war: ${!!findWar(z, Q)}`);
  G.units = G.units.filter(u => u.c !== Q); G.cs[Q].queue = []; G.cs[Q].mp = 0; for (const h of some) G.ctrl[h] = z; hexListsDirty(); rebuildIndex(); let over = 0; UI.gameOver = () => { over = G.day; }; const d0 = G.day; run(12); ok(over && over - d0 <= 11 && seen.cards.includes('The war is lost'), `without land and brigades the war is lost within ten days: ${over - d0}`); require('./lib.js').opt.cards = 'first';
});
part('deals', () => {
  const P = fresh(), a = cidx('ESP'), t = cidx('PRT'); still(); G.wars = []; Pol.declare(a, t); G.wars = G.wars.filter(w => [w.a, w.b].includes(a) && [w.a, w.b].includes(t)); run(5); const w = findWar(a, t); G.cs[a].w0.cost = 0;
  const white = Peace.build(a, t, { preset: 'white' }).land; ok(Will.judge(w, t, white).ok && !Will.judge(w, a, white).ok, `a war without contact: the attacked country signs the old borders at once, the attacker (will ${Will.of(a).toFixed(0)}) not yet`);
  let d = 0; while (findWar(a, t) && d < 2000) { G.cs[a].w0.cost += 0.05; tickDay(); d++; } ok(!findWar(a, t) && ownHexes(t).length === M.countries[t].hexes0, `it ends when the attacker is worn out by the cost, day ${d}: "${(G.log.find(l => /lasted/.test(l.t)) || {}).t}"`);
  // the player asks
  const Q = fresh(), g = cidx('GRC'); still(); G.wars = []; Pol.declare(Q, g); G.wars = G.wars.filter(x => [x.a, x.b].includes(Q) && [x.a, x.b].includes(g)); run(5); const hs = ownHexes(g).filter(h => M.terrain[h] !== 5).slice(0, hexesOf(20)); hold(Q, hs); run(5); const keep = Peace.build(Q, g, { preset: 'keep' }); const hi = Peace.evaluate(keep).ok; G.cs[g].will = 0; const lo = Peace.evaluate(keep).ok, rep = Peace.evaluate(Peace.build(Q, g, { preset: 'white', rep: 2 })); G.cs[g].will = 80; const no = Peace.evaluate(Peace.build(Q, g, { preset: 'white', rep: 1 })).ok;
  ok(!hi && lo && rep.ok && !no, `the lower their will, the more they give: keep what we hold at will 80 no, at 0 yes; money for the old borders at 80 no, at 0 yes`);
  // worn out: they come to us, and only once with the same terms
  G.cs[g].will = 5; const tk = Will.tick; Will.tick = () => { G.cs[g].will = 5; }; let n = 0; const of = Peace.offer; Peace.offer = () => { n++; }; run(60); ok(n === 1, `a worn out enemy sends one offer in 60 days, not one after the other: ${n}`); G.cs[g].will = 80; Will.tick = tk; Peace.offer = of;
});
part('helpers', () => {
  const P = fresh(), far = cidx('PRT'), f = cidx('GRC'), e = cidx('BGR'); still(); G.wars = []; G.dip.allies.push([far, f]); Pol.recompute(); Pol.declare(e, f, {}); if (!findWar(far, e)) declareWar(far, e); run(5); const w = findWar(far, e), r = Will.role(w, far); ok(r.k === 'far' && r.l[0][1] === 35 && r.f === f, `a helper far away starts with 35 (${r.l[0][1]})`);
  const white = Peace.build(e, far, { preset: 'white' }).land; ok(Will.judge(w, e, white).ok, 'the enemy always lets a helper go that lost nothing'); G.cs[far].w0.cost = 100; Will.tick(); let d = 0; while (findWar(far, e) && d < 30) { tickDay(); d++; } ok(!findWar(far, e) && !!findWar(f, e) && G.log.some(l => /leaves the war/.test(l.t)), `and it leaves when it is worn out: "${(G.log.find(l => /leaves the war/.test(l.t)) || {}).t}"`);
});
part('old save', () => {
  const fs = require('fs'), z = require('zlib'), d = path.join(__dirname, 'saves'); for (const f of fs.readdirSync(d).filter(x => /war/i.test(x))) {
    let s = fs.readFileSync(path.join(d, f)); if (/gz$/.test(f)) s = z.gunzipSync(s); s = s.toString(); if (s[0] === '{' && /"data"/.test(s.slice(0, 300))) { const o = JSON.parse(s); s = o.data; } if (s[0] === 'J') s = s.slice(1); else if (s[0] === 'Z') s = z.gunzipSync(Buffer.from(s.slice(1), 'base64')).toString();
    const load = x => { G = deserialize(x); afterLoad(); }; load(s); const w = G.wars.find(x => Will.counts(x) && (x.a === G.player || x.b === G.player)) || G.wars[0], v = [w.a, w.b].map(c => Will.of(c).toFixed(2)), st = JSON.stringify([w.ra, w.rb]);
    load(serialize()); const x = G.wars.find(y => y.a === w.a && y.b === w.b); ok(JSON.stringify([x.ra, x.rb]) === st && [w.a, w.b].every((c, i) => near(+v[i], Will.of(c), 0.05)), `old save ${f}: ${cname(w.a)} ${v[0]}, ${cname(w.b)} ${v[1]}, the same after saving and loading again`);
    run(20); ok(!badNumbers(G).length && !seen.errors.length, `and 20 days on: no errors, no broken numbers`);
  }
});

(async () => {
  await boot(dir); aiTick = AI.tick; aiRecruit = AI.recruit;
  for (const [n, f] of parts) { if (only && !n.includes(only)) continue; try { f(); } catch (e) { console.log('CRASH ' + n + ' ' + e.stack.split('\n').slice(0, 4).join(' ')); } }
  console.log('errors', seen.errors.length + seen.cardErrors.length, [...new Set(seen.errors.concat(seen.cardErrors))].slice(0, 3));
})();
