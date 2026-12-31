/* Europe 2026: the call-up of trained reserves (WAR-49). The same rule for every country, the player too.
   One wave is a fifth of the reserves, and not more than the officers of the army can lead. The brigades arrive over one to three months, everybody sees it,
   and only one wave runs at a time. It costs old gear made ready, workers (Soc.families counts them), wages and stability, and every further wave
   costs more. Who attacked pays three times the stability of who was attacked. Numbers: rules.json, `society.callUp` */
'use strict';

let CALLV; fromData(({ rules: R }) => { CALLV = R.society.callUp; });
const CallUp = {
  // how many waves are out, also a part of one: 0 to 5
  waves(c) { const m = M.countries[c]; return m.res0 > 0 ? Math.max(0, 1 - m.res / m.res0) / CALLV.share : 0; },
  running: c => G.cs[c].queue.some(q => q.r),
  // brigades in the next wave
  size(c) { const m = M.countries[c]; if (!m.res0) return 0; return Math.floor(Math.min(m.res / MEN, Math.max(1, m.res0 * CALLV.share / MEN), CALLV.officers[0] + CALLV.officers[1] * Causes.brigades(c))); },
  // why it cannot be done now, or ''
  no(c) { return Bind.why(c) || (this.running(c) ? 'The last call-up is still under way' : this.size(c) < 1 ? 'No trained reservists are left' : ''); },
  // peace, home (somebody attacked us), attack
  side(c) { const k = Will.wars(c).map(w => Will.role(w, c).k); return !k.length ? 'peace' : k.some(x => x === 'attack' || x === 'claim' || x === 'far') ? 'attack' : 'home'; },
  stability(c, n = this.size(c)) { return (CALLV.stability[0] + CALLV.stability[1] * this.waves(c) + CALLV.stability[2] * 100 * n * MEN / M.countries[c].pop) * CALLV.who[this.side(c)]; },
  price(c, n = this.size(c)) { return n * trainCost(c, 'infantry') * Math.min(1, CALLV.gear[0] + CALLV.gear[1] * this.waves(c)); },
  days: (i, n) => CALLV.days[0] + Math.round((CALLV.days[1] - CALLV.days[0]) * (i + 1) / n),
  // back: men who go home and can be called again
  move(c, men) { const m = M.countries[c], u = G.resUsed || (G.resUsed = {}); u[c] = Math.max(0, (u[c] || 0) + men); m.res = Math.max(0, (m.res0 || 0) - u[c]); },
  run(c, why = '') {
    const no = this.no(c); if (no) return no; const n = this.size(c), s = this.stability(c, n); Force.buy(c, this.price(c, n)); stab(c, -s);
    for (let i = 0; i < n; i++) { const d = this.days(i, n); G.cs[c].queue.push({ t: 'infantry', left: d, total: d, r: 1 }); }   // r: trained men, they need no training place
    this.move(c, n * MEN); G.cs[c].called = G.day; if (c !== G.player) News.tell('troops', [c, ...enemiesOf(c)], `${cname(c)} calls up ${n} brigade${n === 1 ? '' : 's'} of reserves.${why ? ` Reason: ${lowFirst(why)}` : ''}`, M.countries[c].cap);
    return null;
  },
  // should a computer country do it? [[text, points]], above 0 yes
  why(c) {
    const V = CALLV.why, L = [], add = (n, v) => { if (Math.abs(v) >= 0.5) L.push([n, v]); }, side = this.side(c), home = side === 'home', cs = G.cs[c], so = G.so[c], e = G.ec[c], own = Math.max(1, Causes.power(c)), foes = enemiesOf(c);
    add('No government does it lightly', -V.start); if (home) add('It was attacked', V.attacked);
    if (foes.length) {
      const f = foes.reduce((s, k) => s + Causes.seen(c, k) * (1 - Causes.tied(k, c)), 0) / own; add('The enemy is too strong', within((f - (home ? V.even[0] : V.even[1])) * 50, 0, V.enemy));
      if (cs.w0) add('It loses land', Math.min(V.landMost, Math.max(0, Will.lost(c) - cs.w0.lost) * V.land)); add('Its people are tired of war', -Math.max(0, 45 - Will.of(c)) * 0.5);
      const H = cs.took || [], n = H.length; if (side === 'attack' && n > 4 && H[n - 1] - H[n - 5] < 0.01) add('Its attack brings nothing', V.stuck);
    } else { const f = Causes.danger(c); if (f) add(`It fears ${cname(f.k)}`, Math.min(V.fearMost, f.v * V.fear)); }
    for (const k of Pol.neighbours(c)) if (G.cs[k].called > G.day - 120 && Pol.rel(c, k) < -20 && !foes.includes(k) && Causes.seen(c, k) > own / 2) add(`${cname(k)} calls up its reserves`, V.neighbour);
    add('Many are called up already', -V.again * this.waves(c)); add('Trouble at home', -Math.max(0, 45 - so.stab)); add(so.warSup < 50 ? 'Its people do not want it' : 'Its people want it', (so.warSup - 50) * V.support); if (AI.years(c) < 3) add('It has no money', -V.money);
    const can = e.gdp * Force.share(c, e) / 100 + (e.drawn || 0), need = Force.need(c).all + AI.coming(c) + this.size(c) * Force.year(c, 'infantry').all; add('It cannot pay them for long', -within((need / Math.max(0.001, can) - (home ? 1.3 : 0.8)) * 60, 0, 40));
    if (AI.have(c) >= AI.enough(c)) add('Its army is big enough', -200); add('Its leader', (Causes.nerve(c) - 0.5) * 16); return L;
  },
  // what the computer countries do, once a month
  monthly() {
    for (let c = 0; c < NC(); c++) {
      if (!isState(c) || c === G.player || !G.ec[c] || !G.so[c]) continue; const w = Will.wars(c), cs = G.cs[c];
      if (w.length) cs.took = [...(cs.took || []).slice(-4), +w.reduce((s, x) => s + Will.held(c, Will.foe(x, c)), 0).toFixed(3)]; else delete cs.took;
      if (M.countries[c].res < MEN || this.no(c)) continue; const L = this.why(c); if (Causes.sum(L) > 0) this.run(c, L.sort((a, b) => b[1] - a[1])[0][0]);
    }
  },
};
onDay(9, () => { if (G.so && G.dip && G.ec) CallUp.monthly(); });
