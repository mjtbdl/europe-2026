/* Europe 2026 — big news: one place that hears about everything important and decides how the player learns of it.
   For now it only collects. The table (card, message or Journal line) comes with package 3. */
'use strict';

const News = {
  KEEP: 60,
  load() { if (!G.news) G.news = { l: [] }; },
  // kind: 'war', 'join', 'capital', 'peace', 'end', 'coup', 'uprising', 'sanctions', 'treaty', 'battle', 'city', 'vote', 'election', 'default', 'troops', 'pact', 'probe'
  // countries: everybody it is about. text: one line that says what changed. hex: the place, for "Show"
  tell(kind, countries, text, hex = -1) {
    const x = { d: G.day, k: kind, c: countries, t: text, h: hex };
    G.news.l.unshift(x); if (G.news.l.length > this.KEEP) G.news.l.length = this.KEEP;
    return x;
  },
  // 'ours': we are part of it. 'near': neighbours, allies, enemies, countries we guarantee, great powers. 'far': the rest
  how(countries) {
    const P = G.player; if (countries.includes(P)) return 'ours';
    const nb = Pol.neighbours(P);
    return countries.some(c => nb.includes(c) || atWar(P, c) || Pol.allied(P, c) || G.dip.guar.some(g => g[0] === P && g[1] === c) || (G.rank && G.rank[c] <= 4)) ? 'near' : 'far';
  },
};
