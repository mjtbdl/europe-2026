/* Europe 2026 — results of actions: the numbers before, the numbers after, what is expected, and the report at the end.
   For now it only collects. The slip on the screen and the Journal section come with package 4. */
'use strict';

const Res = {
  KEEP: 40, OLD: 730,   // finished results kept, and for how many days
  load() { if (!G.res) G.res = { run: [], done: [] }; },
  // our numbers now. at: { c: a country, h: a hex, r: a region, d: a district } adds the numbers of that place
  snap(at = {}) {
    const P = G.player, e = G.ec[P], so = G.so[P], p = G.pol[P]; if (!e || !so || !p) return {};
    const s = { gdp: e.gdp, debt: e.debt, budget: e.last.balance || 0, growth: e.growth || 0, infl: e.infl, unemp: e.unemp ?? 0, equip: e.equip, research: e.rpRate || 0,
      men: G.cs[P].mp, brigades: G.units.reduce((n, u) => n + (u.c === P ? 1 : 0), 0), stab: so.stab, legit: p.legit, warSup: so.warSup, tension: G.dip.tension };
    so.grp.forEach((v, k) => { s['g' + k] = v; });
    if (at.c != null) s.rel = Pol.rel(P, at.c);
    if (at.h != null || at.r != null || at.d != null) {
      const hs = at.h != null ? [at.h] : M.playable.filter(h => G.owner[h] === P && (at.r != null ? M.region[h] === at.r : M.district[h] === at.d));
      let u = 0, i = 0, o = 0; for (const h of hs) { u += G.unrest[h]; i += G.integ[h]; o += M.out[h] * G.hm[h]; }
      if (hs.length) { s.unrest = u / hs.length; s.integ = i / hs.length; s.out = o * (e.cal || 1); }
    }
    return s;
  },
  // which numbers are different: [{ k, from, to }]
  diff(a, b) { const l = []; for (const k in b) if (k in a && Math.abs(b[k] - a[k]) > 1e-9) l.push({ k, from: a[k], to: b[k] }); return l; },
  // an action that is over at once. main: the number it is about. o: { h: hex, c: country, note: text }
  done(title, before, after, main, o = {}) { return this.keep(Object.assign({ d: G.day, t: title, main, l: this.diff(before, after) }, o)); },
  // slow work begins. key: a name for it ('envoy:12'). o: { main, from, exp: expected value, until: day, h, c }
  open(key, title, o = {}) { const x = Object.assign({ key, t: title, s: G.day, part: 0 }, o); G.res.run = G.res.run.filter(y => y.key !== key); G.res.run.push(x); return x; },
  find(key) { return G.res.run.find(x => x.key === key); },
  // what the action itself gave this month, so that the report can tell our part from the rest
  give(key, v) { const x = this.find(key); if (x) x.part += v; },
  // slow work ends. o: { to: value now, note: why it stopped }. Without a start (an old save) nothing is reported
  close(key, o = {}) { const x = this.find(key); if (!x) return null; G.res.run = G.res.run.filter(y => y !== x); return this.keep(Object.assign(x, { d: G.day }, o)); },
  keep(x) { G.res.done.unshift(x); G.res.done = G.res.done.filter((y, i) => i < this.KEEP && G.day - y.d <= this.OLD); return x; },
};
