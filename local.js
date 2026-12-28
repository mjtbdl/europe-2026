/* Europe 2026 — local measures against unrest (district and region), assimilation options,
   garrisons, and changing cultures (assimilation, resettlement, refugees). Loaded after society.js. */
'use strict';

let LOCALMOD = null;   // per-hex change to the unrest target, rebuilt every unrest tick

// ease: unrest at once (curfew) or on the last day (talks, arrests). hold: what stays in force after it. risk: how often it goes wrong, and badly: what stays then
const LOCAL = {
  police:     { n: 'Police patrols', scope: 'district', days: 90, cost: 0.00004, unrest: -12, d: 'More police on the streets for three months. Unrest target −12 in the district.' },
  curfew:     { n: 'Curfew', scope: 'district', days: 30, unrest: -24, ease: -10, d: 'A month of curfew. Unrest −10 at once and its target −24, but output there −10% while it lasts; urban professionals −3.',
    start(c, a) { grp(c, 6, -3); const hs = Local.hexes(c, 'district', a); Tell.out(c, (M.districts[a] || { n: 'the district' }).n, hs, () => { Local.ease('curfew', hs); Timed.add('curfew', c, -0.1, 30, { d: a }); }, G.day + 30); } },
  talks:      { n: 'Talks with local leaders', scope: 'region', days: 45, once: true, cool: 180, ease: -15, hold: 'settled', d: 'Six weeks of talks. When they end, unrest −15 across the region, and its target stays 10 lower for a year; minorities +4, nationalists −2.',
    done(c, r) { Local.ease('talks', Local.hexes(c, 'region', r)); Local.hold(c, this.hold, r); grp(c, 7, 4); grp(c, 5, -2); } },
  arrests:    { n: 'Arrest the agitators', scope: 'region', days: 10, once: true, cool: 120, ease: -12, hold: 'cowed', risk: 0.35, badly: 'backlash', get d() { return `Fast: unrest −12 at once, and its target 8 lower for four months. A third of the time it backfires: the target is 12 higher instead. Legitimacy −${harsh(G.player) ? 1 : 3}; democracies notice.`; },
    done(c, r) { Local.ease('arrests', Local.hexes(c, 'region', r)); G.pol[c].legit -= harsh(c) ? 1 : 3; demRel(c, -2); if (rnd() < this.risk) { Local.hold(c, this.badly, r); if (c === G.player) UI.notify(`The arrests in ${M.regions[r].n} backfired: protests grow`, 'bad'); } else Local.hold(c, this.hold, r); } },
  // what stays for a while after talks and arrests
  settled:    { n: 'Calm after talks', scope: 'region', days: 365, unrest: -10, hidden: true },
  cowed:      { n: 'Quiet after arrests', scope: 'region', days: 120, unrest: -8, hidden: true },
  backlash:   { n: 'Backlash after arrests', scope: 'region', days: 120, unrest: 12, hidden: true },
  granted:    { n: 'Calm after concessions', scope: 'region', days: 365, hidden: true },   // size given by the card, see hold()
  refused:    { n: 'Anger after a refusal', scope: 'region', days: 365, hidden: true },
  schools:    { n: 'Minority-language schools', scope: 'region', minority: true, days: 365, cost: 0.0001, unrest: -6, integ: 0.6, d: 'A year of schools in their language. Unrest target −6, integration +7 over the year; minorities +5, nationalists −3.', start(c) { grp(c, 7, 5); grp(c, 5, -3); } },
  autonomy:   { n: 'Regional autonomy', scope: 'region', minority: true, perm: true, unrest: -15, d: 'Their own regional government. Unrest target −15 for good; minorities +10, nationalists −10. Can be revoked, at a price.', start(c) { grp(c, 7, 10); grp(c, 5, -10); } },
  bilingual:  { n: 'Bilingual integration', scope: 'region', minority: true, days: 730, cost: 0.0001, unrest: 2, shift: 0.6, d: 'Two years of bilingual schools and media. Our culture gains about 14 points; unrest target +2, minorities −2. Costs 0.01% of GDP a year.', start(c) { grp(c, 7, -2); } },
  assimilate: { n: 'Forced assimilation', scope: 'region', minority: true, days: 730, unrest: 16, shift: 2.5, d: 'Ban their language in schools and offices for two years. Our culture gains about 60 points, but unrest target +16. Minorities −20, nationalists +8, legitimacy −4, democracies −8.', start(c) { grp(c, 7, -20); grp(c, 5, 8); G.pol[c].legit -= 4; demRel(c, -8); } },
  resettle:   { n: 'Resettlement incentives', scope: 'region', days: 730, cost: 0.0004, unrest: 5, shift: 1.8, d: 'Pay our people to move there for two years. Our culture gains about 43 points; unrest target +5, minorities −6, nationalists +4. Costs 0.04% of GDP a year.', start(c) { grp(c, 7, -6); grp(c, 5, 4); } },
};

const Local = {
  ensure() { if (!G.local) G.local = []; if (!G.auton) G.auton = {}; if (!G.culx) G.culx = {}; },
  // cultures start from the map and change during play
  pristine() { if (!M.cul1_0) { M.cul1_0 = M.cul1.slice(); M.cul2_0 = M.cul2.slice(); M.csh_0 = M.csh.slice(); } },
  reset() { this.pristine(); M.cul1.set(M.cul1_0); M.cul2.set(M.cul2_0); M.csh.set(M.csh_0); G.local = []; G.auton = {}; G.culx = {}; },
  load() { this.pristine(); M.cul1.set(M.cul1_0); M.cul2.set(M.cul2_0); M.csh.set(M.csh_0); this.ensure(); for (const k in G.culx) { const h = +k, v = G.culx[k]; M.cul1[h] = v[0]; M.cul2[h] = v[1]; M.csh[h] = v[2]; } },
  shift(h, to, amt) {
    let c1 = M.cul1[h], c2 = M.cul2[h], s = M.csh[h];
    if (c1 === to) s = Math.min(100, s + amt);
    else if (c2 === to) { s -= amt; if (s < 50) { const x = c1; c1 = c2; c2 = x; s = 100 - s; } }
    else { c2 = to; s = Math.min(s, 100 - amt); }
    s = Math.round(Math.max(0, Math.min(100, s)));
    if (s >= 100) c2 = c1;
    M.cul1[h] = c1; M.cul2[h] = c2; M.csh[h] = s; G.culx[h] = [c1, c2, s];
  },
  hexes(c, scope, area) { return ownHexes(c).filter(h => G.owner[h] === c && (scope === 'district' ? M.district[h] === area : M.region[h] === area)); },
  minority(c, r) { const nat = natCul(c); const hs = this.hexes(c, 'region', r); if (!hs.length) return 0; return hs.filter(h => M.cul1[h] !== nat || (M.cul2[h] !== nat && M.csh[h] < 90)).length / hs.length; },
  // calm or anger that lasts after a measure. The same again in the same place starts its time again. u: change of the unrest target, if not the usual one
  hold(c, kind, r, u) { let m = this.active(c, kind, r); if (m) m.until = G.day + LOCAL[kind].days; else m = this.add(c, kind, 'region', r); if (u) m.u = u; },
  // the answer of a card: unrest in one or more regions changes at once, and its target as much for a year
  answer(c, rs, u, name) {
    rs = [].concat(rs); const hs = rs.flatMap(r => this.hexes(c, 'region', r)), was = Soc.unrestWay(c, hs), n = name || M.regions[rs[0]].n;
    for (const r of rs) { regionUnrestAdd(c, r, u); this.hold(c, u < 0 ? 'granted' : 'refused', r, u); G.local = G.local.filter(m => !(m.c === c && m.a === r && m.k === (u < 0 ? 'refused' : 'granted'))); }
    const now = Soc.unrestWay(c, hs); Tell.say(c, [{ k: 'unrest', n: `Unrest, ${n}`, from: was.now, to: now.now }], [Tell.at(`until ${dateStr(G.day + 365)}`, { k: 'unrest', n: `Unrest target, ${n}`, from: was.target, to: now.target })]);
  },
  change(m) { return m.u ?? LOCAL[m.k].unrest ?? 0; },   // of the unrest target, by one measure in force
  active(c, kind, area) { return (G.local || []).find(m => m.c === c && m.k === kind && m.a === area); },
  add(c, kind, scope, area) {
    this.ensure(); const L = LOCAL[kind]; if (c === G.player && !L.hidden) this.open(c, kind, scope, area);
    const m = { id: (G.opSeq = (G.opSeq || 1) + 1), c, k: kind, s: scope, a: area, start: G.day, until: L.perm ? 1e9 : G.day + L.days };
    G.local.push(m); if (L.start) L.start(c, area);
    if (kind === 'autonomy') G.auton[c + ':' + area] = 1;
    if (c === G.player && !L.hidden) Snd.play('start');
    return m;
  },
  can(c, kind, scope, area) {
    const L = LOCAL[kind]; if (!L || L.hidden) return { ok: false, why: '' };
    if (this.active(c, kind, area)) return { ok: false, why: L.perm ? 'In force' : `Under way: ${daysTxt(this.active(c, kind, area).until - G.day)} left` };
    const cd = Ops.cool(`local:${kind}:${c}:${area}`); if (cd) return { ok: false, why: `Possible again in ${daysTxt(cd)}` };
    if (L.minority && this.minority(c, scope === 'district' ? M.region[this.hexes(c, 'district', area)[0]] : area) < 0.15) return { ok: false, why: 'Few minorities live here' };
    if (kind === 'assimilate' && this.active(c, 'autonomy', area)) return { ok: false, why: 'Not while the region has autonomy' };
    if (kind === 'curfew' && G.so[c].law === 0 && G.pol[c].gov === 'dem' && !(G.so[c].ohal > 0)) return { ok: true, why: '', note: 'Legitimacy −2 in peacetime' };
    return { ok: true, why: '' };
  },
  start(c, kind, scope, area) {
    const ok = this.can(c, kind, scope, area); if (!ok.ok) return ok;
    const L = LOCAL[kind];
    if (L.once) { Ops.setCool(`local:${kind}:${c}:${area}`, L.cool); Ops.start({ k: 'local', c, t: c, lk: kind, a: area, days: L.days }); return { ok: true }; }
    if (ok.note) G.pol[c].legit -= 2;
    this.add(c, kind, scope, area); return { ok: true };
  },
  revoke(c, r) {
    G.local = G.local.filter(m => !(m.c === c && m.k === 'autonomy' && m.a === r)); delete G.auton[c + ':' + r]; if (c === G.player) Slow.drop('local:autonomy:' + r);
    grp(c, 7, -15); grp(c, 5, 8); regionUnrestAdd(c, r, 20); this.hold(c, 'backlash', r);
  },
  // measures end on their last day
  expire() {
    this.ensure();
    const ended = G.local.filter(x => x.until <= G.day); if (!ended.length) return;
    G.local = G.local.filter(x => x.until > G.day);
    for (const x of ended) if (x.c === G.player) {
      if (LOCAL[x.k].hidden) { const u = this.change(x); if (u) logMsg(`${LOCAL[x.k].n} in ${M.regions[x.a].n} is over: the unrest target there is ${u < 0 ? 'back up' : 'down again'} by ${Math.abs(u)}`, u < 0 ? 'info' : 'good'); }
      else if (!this.close(`local:${x.k}:${x.a}`)) UI.notify(`${LOCAL[x.k].n} in ${this.place(x.s, x.a)} ended`, 'info');
    }
  },
  place: (scope, a) => (scope === 'district' ? (M.districts[a] || { n: '' }).n + ' district' : M.regions[a].n),
  SHORT: { police: 'Police', curfew: 'Curfew', schools: 'Schools', autonomy: 'Autonomy', bilingual: 'Bilingual', assimilate: 'Assimilation', resettle: 'Settlers' },
  // ---- the report of a measure of ours: what the forecast said, and what it brought. un: unrest there as it would be without the measure, kept by shadow()
  open(c, kind, scope, a) {
    const w = this.whatIf(c, kind, scope, a), L = LOCAL[kind], hs = this.hexes(c, scope, a), nm = scope === 'district' ? (M.districts[a] || { n: '' }).n : M.regions[a].n; if (!w) return; const x = w.rows[0];
    Slow.open(`local:${kind}:${a}`, `${L.n}: ${nm}`, { sh: `${this.SHORT[kind] || L.n}, ${nm}`, lo: kind, sc: scope, a, main: x.k, n: x.n, from: x.from, exp: x.to, want: +w.gain(x.k).toFixed(1), u: +w.now.unrest.toFixed(1), i: +w.now.integ.toFixed(1), un: +w.now.unrest.toFixed(2), until: L.perm ? G.day + 182 : w.ends, h: hs[0], st: Soc.unrestWhy(c, hs) });
  },
  close(key) {
    const x = G.res && Res.find(key), P = G.player; if (!x) return false; const hs = this.hexes(P, x.sc, x.a), L = LOCAL[x.lo], held = hs.filter(h => G.ctrl[h] === P), m = Math.round((G.day - x.s) / 30.4);
    if (!held.length) { Slow.close(key, { note: 'We lost the land.', bad: true }); return true; }
    const a = Soc.average(P, held), u = { k: 'unrest', n: 'Unrest there', from: x.u, to: a.unrest }, i = { k: 'integ', from: x.i, to: a.integ }, cul = x.main === 'cul'; if (!cul) x.part = a.unrest - x.un;
    Slow.close(key, { to: cul ? a.cul : a.unrest, l: cul ? [i, u] : L.integ ? [i] : [], first: m < 1 ? '' : m % 12 ? `After ${m} month${m > 1 ? 's' : ''}.` : m === 12 ? 'After a year.' : `After ${m / 12} years.`, why: cul ? null : Soc.unrestWhyOf(P, held, L.perm ? { ...x.st, u: { ...x.st.u, mods: x.st.u.mods + L.unrest } } : x.st), less: cul ? '' : Soc.calmed(P, held) ? 'calm land cannot get calmer' : a.unrest - Soc.unrestWay(P, held, L.unrest).target > 1 ? 'unrest moves slowly' : '', last: L.perm ? 'It stays in force.' : cul ? '' : `Without it unrest there goes to about ${Math.round(Soc.unrestWay(P, held).target)}.` }); return true;
  },
  // on every day of unrest: the average there without our measure (or without the state of emergency) goes its own way, by the same step
  shadow() {
    const P = G.player, l = G.res ? G.res.run.filter(x => x.un != null) : []; if (!l.length || !G.so[P]) return; const calm = Soc.calmMap(P), p = Soc.unrestParts(P);
    for (const x of l) {
      const hs = x.lo ? this.hexes(P, x.sc, x.a) : ctrlHexes(P), K = []; K[P] = x.lo ? p : { ...p, ohal: false }; let s = 0, n = 0; for (const t of Soc.unrestTargets(hs, K, calm, LOCALMOD, x.lo ? -LOCAL[x.lo].unrest || 0 : 0)) if (t < 255) { s += t; n++; }
      if (n) { const d = s / n - x.un; x.un = +(x.un + Math.sign(d) * Math.min(Math.abs(d), Math.max(1, Math.abs(d) * 0.06))).toFixed(2); }
      if (x.lo && LOCAL[x.lo].perm && G.day >= x.until) this.close(x.key);
    }
  },
  inside(m, h) { return G.owner[h] === m.c && (m.s === 'district' ? M.district[h] === m.a : M.region[h] === m.a); },
  ease(kind, hexes) { for (const h of hexes) G.unrest[h] = Math.max(0, G.unrest[h] + LOCAL[kind].ease); },
  // a month of one measure in these hexes: cultures and integration
  month(m, hs) {
    const L = LOCAL[m.k], sh = L.shift ? part(L.shift) : 0;   // shares are whole numbers
    if (sh) { const nat = natCul(m.c); for (const h of hs) if (M.cul1[h] !== nat || M.csh[h] < 100) this.shift(h, nat, sh); }
    if (L.integ) for (const h of hs) G.integ[h] = Math.min(100, G.integ[h] + part(L.integ));
  },
  // A forecast, before the measure starts or while it runs. now, then, without (the same day without it): { unrest, integ, cul } on average there.
  // day: when it is reached. ends: its last day (0: for good). later: { day, unrest } half a year after everything it left behind is over.
  // bad: { risk, unrest } when it goes wrong. price: $bn a year. rows as in Econ.whatIf
  whatIf(c, kind, scope, area) {
    const L = LOCAL[kind], hs = this.hexes(c, scope, area); if (!hs.length) return null;
    const loc = G.local, run = this.active(c, kind, area), o = L.once ? Ops.find(x => x.k === 'local' && x.c === c && x.lk === kind && x.a === area) : null, now = Soc.average(c, hs);
    const stays = (k, from) => ({ id: 1e9 + from, c, k, s: scope, a: area, start: from, until: LOCAL[k].perm ? 1e9 : from + LOCAL[k].days }), eased = () => { if (L.ease && !L.once && !run) this.ease(kind, hs.filter(h => G.ctrl[h] === c)); };
    // the days with the measure m0 in force from now on, and with what stays after a measure that works on its last day
    const go = (until, hold, look) => {
      const on = {}; if (L.once) { const d = Math.max(G.day + 1, o ? o.e : G.day + L.days); on[d] = l => { this.ease(kind, l); G.local.push(stays(hold, d)); }; }
      const was = hs.map(h => G.unrest[h]); try { if (!L.once && !run) G.local = [...loc, stays(kind, G.day)]; eased(); return Soc.ahead(c, hs, until, on, look); } finally { G.local = loc; hs.forEach((h, i) => { G.unrest[h] = was[i]; }); }
    };
    const m = run || stays(kind, G.day), done = L.once ? Math.max(G.day + 1, o ? o.e : G.day + L.days) : 0, r = { now, price: L.cost ? G.ec[c].gdp * L.cost : 0, ends: L.perm ? 0 : L.once ? done : m.until, rows: [] };
    if (L.once) { r.day = done; r.then = go(done, L.hold); }
    else if (L.shift || L.integ) { r.day = m.until; r.then = go(m.until, null); }
    else {   // only unrest: the day from which on it stays within a point of what it reaches in the end
      const end = L.perm ? G.day + 365 : m.until, seen = []; r.then = go(end - (L.perm ? 0 : 1), null, (d, a) => seen.push([d, a.unrest])); let k = seen.length - 1; while (k > 0 && Math.abs(seen[k - 1][1] - r.then.unrest) < 1) k--; r.day = k >= 0 ? seen[k][0] : end;
    }
    r.without = Soc.ahead(c, hs, r.day);
    // what the measure itself gives on the day of its report: with it, less without it. Unrest can rise all the same, so this is the promise
    r.gain = k => { const d = L.perm ? G.day + 182 : Math.max(G.day + 1, m.until - 1); return go(d, null)[k] - Soc.ahead(c, hs, d)[k]; };
    if (!L.perm) { const last = L.once ? done + LOCAL[L.hold].days : m.until; r.later = { day: last + 182, unrest: go(last + 182, L.hold).unrest }; }
    if (L.risk) { const d = done + 60; r.bad = { risk: L.risk, day: d, unrest: go(d, L.badly).unrest, good: go(d, L.hold).unrest }; }
    r.rows.push({ k: 'unrest', n: 'Unrest there', from: now.unrest, to: r.then.unrest }); if (L.shift) r.rows.unshift({ k: 'cul', from: now.cul, to: r.then.cul }); if (L.integ || L.shift) r.rows.push({ k: 'integ', from: now.integ, to: r.then.integ });
    return r;
  },
  build() { this.expire(); LOCALMOD = this.mods(); },
  // the change to each hex's unrest target. Only reads and answers
  mods() {
    const m = new Int8Array(M.N);
    for (const x of G.local) { const u = this.change(x); if (!u) continue; for (const h of ownHexes(x.c)) if (G.owner[h] === x.c && (x.s === 'district' ? M.district[h] === x.a : M.region[h] === x.a)) m[h] = Math.max(-60, Math.min(60, m[h] + u)); }
    // checks at the border
    for (let c = 0; c < NC(); c++) if (G.ec && G.ec[c] && G.ec[c].bchk > G.day) for (const h of borderHexes(landLists('owner'), c)) m[h] -= 5;
    // brigades standing in a place calm it, a little around it too
    for (const u of G.units) { if (u.sail || G.owner[u.h] !== u.c) continue; m[u.h] -= 10; for (let q = 0; q < 6; q++) { const j = M.nb[u.h * 6 + q]; if (j >= 0 && G.owner[j] === u.c && m[j] > -30) m[j] -= 4; } }
    return m;
  },
  monthly() {
    this.expire();
    for (const x of G.local) {
      const L = LOCAL[x.k]; const e = G.ec[x.c]; if (!e) continue;
      if (L.cost) e.debt += e.gdp * L.cost / 12;
      if (L.shift || L.integ) {
        const hs = this.hexes(x.c, x.s, x.a), r = x.c === G.player && L.shift && Res.find(`local:${x.k}:${x.a}`), cul = () => hs.reduce((s, h) => s + Soc.share(x.c, h), 0) / (hs.length || 1), was = r && cul();
        this.month(x, hs); if (r) r.part += cul() - was;
      }
    }
    // AI governments use the same tools where unrest runs high. No forced assimilation while the minorities are angry already: it angers those of the whole country, and Tatarstan paid for Ingushetia
    for (let c = 0; c < NC(); c++) {
      if (c === G.player || !G.ec[c] || rnd() > 0.25) continue;
      const by = new Map(); for (const h of ownHexes(c)) if (G.owner[h] === c) { const o = by.get(M.region[h]) || { s: 0, n: 0 }; o.s += G.unrest[h]; o.n++; by.set(M.region[h], o); }
      for (const [r, o] of by) {
        if (o.n < 2 || o.s / o.n < 45) continue;
        const gov = G.pol[c].gov, fam = Pol.fam(c), mino = this.minority(c, r) >= 0.3;
        const pick = gov === 'aut' ? (mino && rnd() < 0.4 && G.so[c].grp[7] > -25 ? 'assimilate' : 'arrests') : mino ? (rnd() < 0.3 && fam !== 'nat' ? 'autonomy' : rnd() < 0.5 ? 'schools' : 'talks') : 'talks';
        if (this.can(c, pick, 'region', r).ok) { this.start(c, pick, 'region', r); if (pick === 'autonomy' || pick === 'assimilate') logMsg(`${cname(c)} ${pick === 'autonomy' ? 'grants autonomy to' : 'begins forced assimilation in'} ${M.regions[r].n}`, 'info', -1); }
        break;
      }
    }
  },
  // refugees settle in border districts and change their make-up a little
  refugees(c, from, n) {
    if (G.so[c]) G.so[c].refugees = G.day + 365;
    const cul = natCul(from); const hs = M.playable.filter(h => G.owner[h] === c && (() => { for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && G.owner[j] === from) return true; } return false; })());
    for (let k = 0; k < Math.min(n, hs.length); k++) this.shift(hs[Math.floor(rnd() * hs.length)], cul, 3);
  },
};

OPX.local = {
  label: o => `${LOCAL[o.lk].n} in ${M.regions[o.a] ? M.regions[o.a].n : 'the region'}`,
  run(o) { const L = LOCAL[o.lk]; if (L.done) L.done(o.c, o.a); Ops.say(o, `${o.lk === 'talks' ? 'The talks with local leaders' : 'The arrests'} in ${M.regions[o.a].n} are over`, 'good'); },
};

(function () {
  const tick = Soc.unrestTick.bind(Soc), mon = Soc.monthly.bind(Soc);
  Soc.unrestTick = function (init) { Local.build(); const r = tick(init); if (!init) Local.shadow(); return r; };
  Soc.monthly = function (init) { const r = mon(init); if (!init) Local.monthly(); return r; };
})();

// the dialog for one place: measures for its district and region
function localDialog(h) {
  const P = G.player; const r = M.region[h], dd = M.district[h];
  const dn = (M.districts[dd] || { n: '?' }).n, rn = M.regions[r].n;
  const avg = (sc, a) => { const hs = Local.hexes(P, sc, a); return hs.length ? Math.round(hs.reduce((x, k) => x + G.unrest[k], 0) / hs.length) : 0; };
  const draw = () => {
    let s = `<h2>Local measures</h2><p class="muted" style="font-size:13px;margin-bottom:6px">${esc(dn)} district: unrest ${avg('district', dd)} · ${esc(rn)}: unrest ${avg('region', r)}, minorities ${Math.round(Local.minority(P, r) * 100)}% of hexes. Brigades standing in a place also calm it.</p>`;
    const act = G.local.filter(m => m.c === P && m.until > G.day && ((m.s === 'district' && m.a === dd) || (m.s === 'region' && m.a === r)));
    const run = Ops.mine(o => o.k === 'local' && o.a === r);
    if (act.length || run.length) { s += `<h3 class="dh">In force</h3>`; for (const m of act) s += `<div class="row"><div class="grow"><b>${esc(LOCAL[m.k].n)}</b><small>Unrest target ${Local.change(m) > 0 ? '+' : '−'}${Math.abs(Local.change(m))} · ${LOCAL[m.k].perm ? 'permanent' : `${daysTxt(m.until - G.day)} left`}</small></div>${m.k === 'autonomy' ? `<button data-l="revoke">Revoke</button>` : ''}</div>`; for (const o of run) s += `<div class="row"><div class="grow"><b>${esc(LOCAL[o.lk].n)}</b><small>${daysTxt(Ops.left(o))} left</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`; }
    const sec = (title, list, sc, a) => { s += `<h3 class="dh">${esc(title)}</h3>`; for (const k of list) { const L = LOCAL[k]; const ok = Local.can(P, k, sc, a); if (!ok.ok && ok.why === 'In force') continue; s += `<div class="row"><div class="grow"><b>${esc(L.n)}</b><small>${esc(L.d)}${ok.ok ? Forecast.line(Local.whatIf(P, k, sc, a)) : ' · ' + esc(ok.why)}${ok.note ? ' · ' + esc(ok.note) : ''}</small></div><button data-l="${k}" data-s="${sc}" ${ok.ok ? '' : no(ok.why)}>Start</button></div>`; } };
    sec(`${dn} district`, ['police', 'curfew'], 'district', dd);
    sec(`${rn}: calm it`, ['talks', 'arrests', 'schools', 'autonomy'], 'region', r);
    sec(`${rn}: make it ours`, ['bilingual', 'resettle', 'assimilate'], 'region', r);
    return s;
  };
  const bind = box => box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
    const k = b.dataset.l;   // what it did, or why not, is in the slip (ui5.js)
    if (k === 'revoke') Local.revoke(P, r); else Local.start(P, k, b.dataset.s, b.dataset.s === 'district' ? dd : r);
    UI.dialog(draw(), bind); dirtyMap = true;
  });
  UI.dialog(draw(), bind);
}
