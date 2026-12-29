/* Europe 2026: how a battle goes, and what we expect of it before it begins.
   The numbers stand in data/rules.json, `battle`. The day in sim.js and the forecast here use the same sums, so the chance on the screen is the
   real one: of a hundred attacks with 70% about seventy are won (tests/r33_fighting.js counts it). */
'use strict';

let BATTLE;
fromData(({ rules: R }) => { BATTLE = R.battle; });

const Battle = {
  // what a day of battle costs, at the odds R. org: points of organisation, men: share of the men. a: attackers, d: defenders
  day(R) { const [d, dp, a, ap] = BATTLE.org, [md, mdp, ma, map] = BATTLE.men; return { d: d / STEP * Math.pow(R, dp), a: a / STEP * Math.pow(R, -ap), md: md * Math.pow(R, mdp), ma: ma * Math.pow(R, -map) }; },
  // How well a battle goes for the attackers: weather, surprise, mistakes. Drawn when it begins, it multiplies the odds and nobody knows it before
  luck() { return Math.exp(BATTLE.luck * 2 * (rnd() + rnd() + rnd() - 1.5)); },
  // the same battle on paper, day after day, without chance. A, D: power now, x: luck. { won, days, casA, casD }
  run(S, x) {
    const o = S.o.slice(), m = S.m.slice(), n = o.length, na = S.na, b = BATTLE.base; let days = 0, casA = 0, casD = 0;
    for (; days < BATTLE.days; days++) {
      let A = S.gunsA, D = S.gunsD, left = 0, hold = 0;
      for (let i = 0; i < na; i++) if (o[i] > S.T[i] * BATTLE.stop) { A += S.c[i] * m[i] * (b + (1 - b) * o[i] / S.T[i]); left++; }
      for (let i = na; i < n; i++) if (o[i] > 0) { D += S.c[i] * m[i] * (b + (1 - b) * o[i] / S.T[i]); hold++; }
      if (!hold) return { won: true, days, casA, casD }; if (!left) break;
      const l = this.day(A * S.fa / Math.max(0.25, D * S.fd) * x);
      for (let i = 0; i < na; i++) if (o[i] > S.T[i] * BATTLE.stop) { o[i] -= l.a; casA += m[i] * l.ma; m[i] *= 1 - l.ma; }
      for (let i = na; i < n; i++) if (o[i] > 0) { o[i] -= l.d; casD += m[i] * l.md; m[i] *= 1 - l.md; }
    }
    return { won: false, days, casA, casD };
  },
  // everything the forecast needs, taken from the brigades as they stand now
  sides(att, t, defs) {
    att = att.length > 1 ? att.slice().sort((x, y) => attackPower(y, t) - attackPower(x, t)).slice(0, Math.round(BATTLE.width * STEP)) : att;
    defs = defs.length > 1 ? defs.slice().sort((x, y) => defendPower(y) - defendPower(x)).slice(0, STACK) : defs;
    const R = battleOdds(att, t, defs), b = BATTLE.base, S = { att, defs, na: att.length, c: [], o: [], m: [], T: [], R: R.R, gunsA: R.gunsA, gunsD: R.gunsD, fa: R.fa, fd: R.fd, da: R.da, dd: R.dd };
    const put = (u, p) => { const T = typeOf(u).org, m = Math.max(1, u.men), o = Math.max(0, u.org); S.T.push(T); S.o.push(o); S.m.push(m); S.c.push(p / (m * (b + (1 - b) * o / T))); };
    for (const u of att) put(u, attackPower(u, t)); for (const u of defs) put(u, defendPower(u)); return S;
  },
  // The chance to win, with the days and the losses that are most likely. { p, days, casA, casD, R, S }
  // o.care: how strong the attackers think they are (0.7: they want to be safe). o.blind: we do not see the enemy well. o.luck: a battle that runs, its luck shows more every day
  forecast(att, t, defs, o = {}) {
    if (!defs.length) return { p: 1, days: 1, casA: 0, casD: 0, R: 99, S: null }; if (!att.length) return { p: 0, days: 0, casA: 0, casD: 0, R: 0, S: null };
    const S = this.sides(att, t, defs), known = o.luck ? Math.min(1, (o.day || 1) / BATTLE.shows) : 0, mid = (o.care || 1) * (o.luck ? Math.pow(o.luck, known) : 1), sd = Math.hypot(BATTLE.luck * Math.sqrt(1 - known * known), BATTLE.daily, o.blind ? BATTLE.blind : 0);
    let lo = -1.3, hi = 1.3; if (this.run(S, Math.exp(lo) * mid).won) hi = lo; else if (!this.run(S, Math.exp(hi) * mid).won) lo = hi; else for (let i = 0; i < 7; i++) { const x = (lo + hi) / 2; if (this.run(S, Math.exp(x) * mid).won) hi = x; else lo = x; }
    const p = 1 - this.cdf(((lo + hi) / 2) / sd), r = this.run(S, mid / (o.care || 1)); return { p: within(p, 0.01, 0.99), days: Math.max(1, r.days), won: r.won, casA: r.casA, casD: r.casD, R: S.R, S, need: (lo + hi) / 2 };
  },
  cdf(z) { const s = z < 0 ? -1 : 1, x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return 0.5 * (1 + s * e); },
  // Why the chance is what it is: [[text, points]]. Everything that multiplies the power of one side, so the sum is above 0 when a victory is more likely than not
  why(f, t, us = true) {
    const { S } = f; if (!S) return []; const { att, defs } = S, ter = TERRAIN[M.terrain[t]], L = [], add = (n, v) => { const p = Math.round(v * BATTLE.points); if (p) L.push([n, p]); };
    // the average of a factor over the brigades of one side, each counted by its power
    const avg = (l, g, w) => { let s = 0, n = 0; for (const u of l) { const x = Math.max(0.01, w(u)); s += Math.log(Math.max(0.05, g(u))) * x; n += x; } return n ? s / n : 0; }, pa = u => attackPower(u, t), pd = u => defendPower(u), A = us ? 'Our' : 'Their', D = us ? 'Their' : 'Our'; let rest = Math.log(S.R);
    const both = (n, m, g, h = g) => { const a = avg(att, g, pa), d = avg(defs, h, pd); rest -= a - d; add(a - d >= 0 ? n : m, a - d); }, one = (n, l, g, k, s) => { const v = avg(l, g, k) * s; rest -= v; add(n, v); }, eff0 = u => BATTLE.base + (1 - BATTLE.base) * Math.max(0, u.org) / typeOf(u).org;
    both(`${D} brigades are more tired`, `${A} brigades are more tired`, eff0); both(`${A} brigades have more experience`, `${D} brigades have more experience`, u => 1 + BATTLE.experience * u.exp);
    both(`${A} weapons are better`, `${D} weapons are better`, techAtk, u => techDef(u) / (G.fort && G.fort[u.h] ? BATTLE.fort : 1)); both(`${A} general is better for this`, `${D} general is better for this`, u => genMul(u, t, true), u => genMul(u, u.h, false));
    both(`${D} supply is cut off`, `${A} supply is cut off`, u => (u.out > 0 ? BATTLE.cutOff : 1)); both(`${D} will to fight is weak`, `${A} will to fight is weak`, u => Will.mul(u.c)); both(`${A} soldiers know this ground`, `${D} soldiers know this ground`, u => homeBonus(u.c, t) * (1 + BATTLE.ground * ((u.tx && u.tx[M.terrain[t]]) || 0)));
    one(`${us ? 'They are' : 'We are'} dug in`, defs, u => 1 + u.ent, pd, -1); one('A fortress', defs, u => (G.fort && G.fort[u.h] ? BATTLE.fort : 1), pd, -1); one('Tanks are slow here', att, u => (u.t === 'armour' ? ter.arm : u.t === 'mech' ? (1 + ter.arm) / 2 : 1), pa, 1); one('Landing from the sea', att, u => (u.land > 0 ? BATTLE.landing[0] : 1), pa, 1); one('They have only just landed', defs, u => (u.land > 0 ? BATTLE.landing[1] : 1), pd, -1);
    if (ter.def > 1) { const v = -Math.log(ter.def); rest -= v; add(`${ter.n} help${ter.n.endsWith('s') ? '' : 's'} the defender`, v); }
    const side = Math.log(S.fa / S.da), dr = Math.log(S.da / S.dd); rest -= dr; add(dr > 0 ? `${A} drones are stronger` : `${D} drones are stronger`, dr); if (side > 0) { rest -= side; add('The attack comes from several sides', side); }
    const sum = l => l.reduce((s, x) => s + x, 0), p1 = sum(att.map(pa)), d1 = sum(defs.map(pd)), ga = Math.log((p1 + S.gunsA) / p1), gd = -Math.log((d1 + S.gunsD) / d1); rest -= ga + gd; add(`${A} artillery nearby`, ga); add(`${D} artillery nearby`, gd);
    // what is left is the number of brigades and what they are made of, and that every attack costs more than a defence
    add('Attacking is harder than defending', -BATTLE.even); rest -= 0; add(rest >= 0 ? `More strength: ${att.length} brigade${att.length > 1 ? 's' : ''} against ${defs.length}` : `Less strength: ${att.length} brigade${att.length > 1 ? 's' : ''} against ${defs.length}`, rest);
    return L.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  },
  // who would attack this hex: our brigades next to it that can
  near(c, t) { const l = []; for (let k = 0; k < 6; k++) { const j = M.nb[t * 6 + k]; if (j >= 0) for (const u of uAt(j)) if (u.c === c && !u.sail && u.t !== 'artillery' && u.org > typeOf(u).org * 0.3 && !isEngagedDefender(u)) l.push(u); } return l; },
  // Without supply for weeks, and enemies all around: soldiers do not wait until they starve. Every day a chance, higher the longer it lasts and the weaker the will
  givesUp(u) { const [from, rise] = BATTLE.gives; if (u.out <= from || foeAround(u) < 0) return false; for (let k = 0; k < 6; k++) { const j = M.nb[u.h * 6 + k]; if (j >= 0 && !atWar(u.c, G.ctrl[j]) && inSupply(u.c, j)) return false; } return rnd() < (u.out - from) * rise * (1.5 - Will.of(u.c) / 100); },
  // the forecast of a battle that runs, seen from the attackers
  now(t) { const b = battles.get(t); if (!b) return null; const S = new Set(b.att), T = new Set(b.def), all = [], d = []; for (const u of G.units) if (S.has(u.id)) all.push(u); else if (T.has(u.id)) d.push(u); return this.forecast(all, t, d, { luck: b.lk || 1, day: b.days }); },
  // the chance in words and in tens, so that it does not pretend to know more than it does
  pct(p) { return p >= 0.97 ? 'almost certain' : p <= 0.03 ? 'almost none' : Math.round(p * 20) * 5 + '%'; },
  text(p) { return p >= 0.97 || p <= 0.03 ? this.pct(p) : 'about ' + this.pct(p); },
};
