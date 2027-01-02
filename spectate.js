/* Europe 2026: watching (version 5.24). Every country is led by the computer, and the player has none.
   The rules ask for G.player in many places. So the one who watches gets a seat of its own: a country without land, people or friends (kind 'watch'),
   which isState() does not count. G.spec = 1 marks such a game */
'use strict';

const Spec = {
  HOME: 'ISL', MIDDLE: 'CZE',   // whose data the empty seat copies, and the middle of the map
  MSGS: 6, NEED: [0, 0, 2.5, 2.5, 3, 3.5],   // messages in 30 days, and how big the news must be for each
  begin(seed) {
    newGame(this.HOME, 'normal', seed); const was = G.player, P = addCountry({ name: 'Nobody', parent: was, cap: M.countries[cidx(this.MIDDLE)].cap, pop: 1000, gdpShare: 0.0001, kind: 'watch' });
    G.spec = 1; Nation.lead(P); G.log.shift(); if (G.chief && !G.chief[was]) G.chief[was] = newGeneral(was);   // the country that newGame gave us is the computer's now, like all others
    return G;
  },
  states: () => M.countries.map((_, c) => c).filter(c => isState(c) && ownHexes(c).length),
  daily() {
    const N = G.news; N.m = N.m.filter(d => d > G.day - News.DAYS);
    for (const x of N.q.sort((a, b) => b.s - a.s)) if (N.m.length < this.MSGS && x.s >= this.NEED[N.m.length]) { N.m.push(G.day); UI.notify(x.t, x.k, x.h); } else N.n++;
    N.q = [];
  },
};
{
  // what is made for a player alone: goals, stories, answers to the Gazette
  for (const [o, f, v] of [[Goals, 'tick'], [Story, 'tick'], [React, 'can', () => []]]) { const was = o[f]; o[f] = function (...a) { return G.spec ? v && v() : was.apply(this, a); }; }
  // news: no country is ours, and all are equally near
  const how = News.how, day = News.daily; News.how = function (l) { return G.spec ? 'near' : how.call(this, l); }; News.daily = function () { return G.spec ? Spec.daily() : day.call(this); };
  // the film shows Europe as a whole: output, stability (by people) and the number of countries
  const rec = History.record; History.record = function () {
    rec.call(this); if (!G.spec) return; const l = Spec.states(), y = this.load().y[this.load().y.length - 1]; let g = 0, s = 0, n = 0;
    for (const c of l) { const p = M.countries[c].pop; g += G.ec[c].gdp; s += G.so[c].stab * p; n += p; } y[2] = +g.toPrecision(5); y[3] = Math.round(s / (n || 1)); y[4] = l.length; y[5] = 0;
  };
}
