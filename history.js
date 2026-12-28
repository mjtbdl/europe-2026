/* Europe 2026: the memory of a game (version 3.4), for the film of our history. Once a month: which hexes changed hands, and how our country stood.
   G.hist = { d: [[day, hex, run, holder, hex, run, holder ...]], y: [[day, country, output, stability, hexes, rank]], ev: [[day, text, hex, kind]], s: first day } */
'use strict';

const History = {
  MOST: 400,
  // the map of the last month is made from the record, not kept in the save
  last() { const m = this._l; if (m && m.g === G) return m.a; const a = this.map(1e9); this._l = { g: G, a }; return a; },
  first: () => Uint8Array.from(M.controller0),
  map(day, a = this.first(), from = 0) { const D = (G.hist || { d: [] }).d; for (let i = from; i < D.length && D[i][0] <= day; i++) this.play(a, D[i]); return a; },
  play(a, x) { for (let i = 1; i < x.length; i += 3) for (let k = 0; k < x[i + 1]; k++) a[x[i] + k] = x[i + 2]; },
  load() { return G.hist || (G.hist = { s: G.day, d: [], y: [], ev: [] }); },
  note(t, h = -1, k = 'info') { const e = this.load().ev; e.push([G.day, t, h, k]); if (e.length > this.MOST) e.splice(20, 1); },
  record() {
    const H = this.load(), a = this.last(), x = [G.day], P = G.player; for (let h = 0; h < M.N; h++) { const o = G.ctrl[h]; if (a[h] === o || M.ctype[h] !== 2) continue; const n = x.length; if (n > 1 && x[n - 3] + x[n - 2] === h && x[n - 1] === o) x[n - 2]++; else x.push(h, 1, o); a[h] = o; } if (x.length > 1) H.d.push(x);
    const e = G.ec[P]; if (e && G.so[P]) H.y.push([G.day, P, +e.gdp.toPrecision(5), Math.round(G.so[P].stab), ownHexes(P).length, (G.rank || {})[P] || 0]);
  },
};
(function () {
  onDay(2, () => { if (G.so && G.ec) History.record(); });
  const tell = News.tell; News.tell = function (kind, cs, t, h = -1, o = {}) { const s = o.s ?? (NEWS[kind] || { s: 0 }).s; if (s >= (cs.includes(G.player) ? 2 : 3.5) && kind !== 'troops' && kind !== 'probe') History.note(t, h, kind); return tell.call(this, kind, cs, t, h, o); };
  const done = Path.reached; Path.reached = function (c, k, n) { if (c === G.player) History.note(`We reach a step of our ambition: ${lowFirst(GOALV.steps[k].name)}`, M.countries[c].cap, 'ambition'); return done.call(this, c, k, n); };
  const got = Lands.reached; Lands.reached = function (L) { History.note(`Goal achieved: ${lowFirst(this.title(L))}`, this.hexes(L)[0], 'ambition'); return got.call(this, L); };
})();
