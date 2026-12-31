/* Europe 2026 — losses of output that end by themselves. Two lists, both in the save:
   G.timed: a loss with an end date (sabotage, strike, curfew, reservists called up).
   G.dmg:   damage on a hex that heals (battles, riots, disasters).
   Neither touches G.hm or prod: when the loss is over, output is what it would have been. */
'use strict';

// what the Journal says when a loss of ours is over
const LOSSEND = {
  guests: () => 'What the promotion abroad brought is used up',
  dealup: () => 'What the business deal brought is used up',
  worksup: () => 'The public works are done: output is back to normal',
  fiveup: () => 'What the five-year plan brought is used up',
  reserves: () => 'A year after the reserves were called up, output is back to normal',
  sabotage: x => `The damage of the sabotage in ${M.regions[x.r].n} is repaired: output there is back to normal`,
  strike: () => 'The general strike is over: output is back to normal',
  blackout: () => 'The blackouts are over: output is back to normal',
  banks: () => 'A year after the bank failed, credit flows again: output is back to normal',
  flu: () => 'Schools and large events are open again: output is back to normal',
};
const Timed = {
  load() { if (!Array.isArray(G.timed)) G.timed = []; },
  // k: what ('sabotage'), c: the country that loses, v: size (-0.15 is output -15%), days: how long.
  // where: { r: region } or { d: district }; without it the whole country. The same loss again in the same place starts its time again
  add(k, c, v, days, where = {}) {
    let x = this.find(k, c, where);
    if (!x) { x = { k, c }; if (where.r != null) x.r = where.r; if (where.d != null) x.d = where.d; G.timed.push(x); }
    x.v = v; x.until = G.day + days; x.n = 0; return x;
  },
  find(k, c, where = {}) { return G.timed.find(x => x.k === k && x.c === c && (x.r ?? -1) === (where.r ?? -1) && (x.d ?? -1) === (where.d ?? -1)); },
  // a gain of the whole country that ends
  up(k, c, v, days = 365) { this.add(k, c, v, days); Tell.say(c, [], [Tell.at(`over on ${dateStr(G.day + days)}`)]); },
  // over before its time
  end(k, c, where = {}) { const x = this.find(k, c, where); if (x) G.timed = G.timed.filter(y => y !== x); return !!x; },
  // a loss counts until its date, but at least on one 1st of a month
  live(x) { return x.until > G.day || !x.n; },
  covers(x, h) { return G.ctrl[h] === x.c && (x.r != null ? M.region[h] === x.r : x.d != null ? M.district[h] === x.d : true); },
  // the losses with a date in one hex, for the hex card. Losses of the whole country are not in it
  at(h) { return G.timed.filter(x => (x.r != null || x.d != null) && this.live(x) && this.covers(x, h)); },
  // what the whole country keeps of its output, 1 = everything
  country(c) { let f = 1; for (const x of G.timed) if (x.c === c && x.r == null && x.d == null && this.live(x)) f *= 1 + x.v; return f; },
  // right after output was worked out on the 1st: a loss goes when its date is over and it has counted at least once,
  // so a loss of 30 days can never slip through between two months
  monthly() {
    for (const x of G.timed) {
      x.n++; if (x.c !== G.player || this.live(x) || !LOSSEND[x.k]) continue; logMsg(LOSSEND[x.k](x), 'good');
    }
    G.timed = G.timed.filter(x => G.ec[x.c] && this.live(x));
  },
};

const Dmg = {
  MAX: 60, HEAL: 2, REST: 28,   // most damage in percent; points healed a month; days without new damage before it heals
  load() { if (!G.dmg) G.dmg = {}; },
  // damage in a hex, in percent of its output
  at(h) { const x = G.dmg[h]; return x ? x[0] : 0; },
  // v points more, but not above max (battles stop at 30). Call it again every day or month the harm goes on: that also stops the healing
  add(h, v, max = this.MAX) { const x = G.dmg[h] || (G.dmg[h] = [0, 0]); x[0] = Math.round(Math.max(x[0], Math.min(max, this.MAX, x[0] + v)) * 100) / 100; x[1] = G.day; return x[0]; },
  // the day on which damage of v points, done today, is gone: on every 1st 2 points, the first time after 28 quiet days
  gone(v) { let n = 0, k = 0; while (k < Math.ceil(v / this.HEAL)) if (Econ.first(++n) - G.day >= this.REST) k++; return Econ.first(n); },
  monthly() { for (const h in G.dmg) { const x = G.dmg[h]; if (G.day - x[1] < this.REST) continue; x[0] = Math.round((x[0] - this.HEAL) * 100) / 100; if (x[0] <= 0) delete G.dmg[h]; } },
};

// what each hex keeps of its output after both kinds of loss (1 = everything), or null when nothing is lost anywhere
// few: only these hexes are asked for
function lossMap(few) {
  const local = G.timed.filter(x => (x.r != null || x.d != null) && Timed.live(x)), dmg = Object.keys(G.dmg);
  if (!local.length && !dmg.length) return null;
  if (few && few.length < 40) { const m = {}; for (const h of few) { let v = G.dmg[h] ? 1 - G.dmg[h][0] / 100 : 1; for (const x of local) if (G.ctrl[h] === x.c && (x.r != null ? M.region[h] === x.r : M.district[h] === x.d)) v *= 1 + x.v; m[h] = v; } return m; }
  const m = new Float32Array(M.N).fill(1);
  for (const x of local) for (const h of landLists('ctrl').l[x.c] || []) if (x.r != null ? M.region[h] === x.r : M.district[h] === x.d) m[h] *= 1 + x.v;
  for (const h of dmg) m[h] *= 1 - G.dmg[h][0] / 100;
  return m;
}
