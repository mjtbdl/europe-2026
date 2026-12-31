/* Europe 2026 — society: stability, interest groups, unrest, rebels, civil war, coups, emergency powers, conscription */
'use strict';

let HOMERULE; fromData(({ goals }) => { HOMERULE = goals.homeRule.anger; });
let SOLDV; fromData(({ rules: R }) => { SOLDV = R.society.soldiers; });   // what soldiers cost at work and at home
let LAWS;   // conscription. mp: men that may be called up, as a share of the people
// How growth feels to people: the real change of output, but at most FELT points away from the trend and inside -8 to +8,
// so that one jump of output does not shake the whole country
let FELT;
let GRPSTEP, STABSTEP, MODSTEP;   // the part of their way that the groups and stability go in a month; what is left of an opinion about one deed
fromData(({ rules: { society: S } }) => { ({ conscription: LAWS, growthFelt: FELT, groupStep: GRPSTEP, stabilityStep: STABSTEP, opinionStays: MODSTEP } = S); });
// unrest five days later: 6% of the way, at least one point, until it is there
const unrestStep = (u, goal) => { const d = goal - u; return d ? u + Math.sign(d) * Math.min(Math.abs(d), Math.max(1, Math.round(Math.abs(d) * 0.06))) : u; };
// what a hex of o gains in integration on the 1st of a month
const integMonth = (o, h) => (1 + 2 * closeness(M.cul1[h], natCul(o))) * (G.ec && hasPlan(o, 'unity') ? 2 : 1), integStep = (o, h) => part(integMonth(o, h));
function felt(c, e = G.ec[c]) { const t = e.trend ?? e.growth ?? 0; return Math.max(-8, Math.min(8, Math.max(t - FELT, Math.min(t + FELT, e.growth ?? t)))); }
// regimes in which arrests, emergency powers and call-ups cost less
const oneParty = c => typeof Regime !== 'undefined' && /^oneparty/.test(Regime.of(c));
const harsh = c => oneParty(c) || (typeof Regime !== 'undefined' && Regime.of(c) === 'autocracy');

const Soc = {
  init() {
    G.so = []; G.unrest = new Uint8Array(M.N);
    for (let c = 0; c < NC(); c++) this.initCountry(c);
    for (let k = 0; k < 8; k++) this.unrestTick(true);
    this.monthly(true);
  },
  initCountry(c) {
    const { stability: stab, warSupport: warSup, conscription: law } = { ...DATA.rules.countryDefaults.society, ...defOf(c).society };
    if (!law) G.cs[c].mp = Math.round(M.countries[c].pop * LAWS[0].mp / 20 * DATA.rules.army.start.volunteers);   // without conscription only the volunteers of the last years are there
    G.so[c] = { stab, warSup, grp: new Array(8).fill(0), law, ohal: 0, nation: 50, civil: null, mobil: 0, rebelRegion: {} };
  },
  // ---- how unrest finds its target, in parts that only read and answer: a forecast uses the same
  // investment calms a place while it runs: district programmes most, national ones a little
  calmMap(only = -1) {
    const calm = new Int8Array(M.N);
    if (G.ec) for (let c = 0; c < NC(); c++) { if (only >= 0 && c !== only) continue; const e = G.ec[c]; if (!e || !e.progs) continue; for (const p of e.progs) if (p.left > 0 && p.hexes) { const v = p.scope === 'district' ? 10 : p.scope === 'region' ? 8 : 2; const w = Math.round(v * (p.w ?? 1)); for (const h of p.hexes) if (calm[h] < w) calm[h] = w; } }
    return calm;
  },
  // the parts that are the same in a whole country
  unrestParts(c, so = G.so[c], e = G.ec && G.ec[c]) { return so ? { nat: natCul(c), stab: (60 - so.stab) * 0.35, infl: e ? Math.max(0, e.infl - 8) * 0.4 + (e.poor || 0) * HOMEV.welfare.poor.unrest : 0, ohal: so.ohal > 0, unity: hasPlan(c, 'unity') ? 8 * planRamp(c, 'unity') : 0, min: so.grp[7] < 0 ? -so.grp[7] / 5 : 0, home: G.home && G.home[c] || null } : null; },
  // the targets of these hexes, in the same order. K: unrestParts of each country, calm: from programmes, mod: from local measures and brigades,
  // more: a change that a measure would bring. 255: nobody holds the hex
  unrestTargets(hexes, K, calm, mod, more = 0) {
    const out = new Uint8Array(hexes.length);
    for (let i = 0; i < hexes.length; i++) {
      const h = hexes[i], c = G.ctrl[h], o = G.owner[h], k = K[c]; if (!k) { out[i] = 255; continue; }
      const nat = k.nat;
      let t = 0;
      const sh = M.csh[h] / 100;
      if (M.cul1[h] !== nat) t += sh * (1 - closeness(M.cul1[h], nat)) * 45;
      else if (M.cul2[h] !== nat) t += (1 - sh) * (1 - closeness(M.cul2[h], nat)) * 30;
      if (k.home && k.home.includes(M.region[h])) t *= HOMERULE;   // who rules himself at home is less angry about a foreign flag
      if (c !== o) t += 30 * (1 - closeness(M.cul1[h], nat));
      t += (100 - G.integ[h]) * 0.12;
      t += k.stab;
      t += k.infl;
      if (battles.size && battles.has(h)) t += 15;
      if (k.ohal) t -= 15;
      t -= calm[h];
      if (mod) t += more ? Math.max(-60, Math.min(60, mod[h] + more)) : mod[h];
      t -= k.unity;
      if (M.cul1[h] !== nat) t += k.min;
      out[i] = Math.round(Math.max(0, Math.min(100, t)));
    }
    return out;
  },
  // unrest of these hexes, which c holds, now and where it is going, both on average. more: as above
  unrestWay(c, hexes, more = 0) {
    const K = []; K[c] = this.unrestParts(c); const go = this.unrestTargets(hexes, K, this.calmMap(c), Local.mods(), more); let a = 0, b = 0, n = 0;
    hexes.forEach((h, i) => { if (go[i] < 255) { a += G.unrest[h]; b += go[i]; n++; } });
    return { now: a / Math.max(1, n), target: b / Math.max(1, n) };
  },
  // what the unrest target of these hexes is made of, in points on average: the rule is asked again without each part
  unrestWhy(c, hexes) {
    const p = this.unrestParts(c), calm = this.calmMap(c), mods = Local.mods(), av = (q, m = mods, k = calm) => { const K = []; K[c] = { ...p, ...q }; let s = 0, n = 0; for (const t of this.unrestTargets(hexes, K, k, m)) if (t < 255) { s += t; n++; } return s / (n || 1); }, all = av({});
    const u = { stab: all - av({ stab: 0 }), infl: all - av({ infl: 0 }), ohal: all - av({ ohal: false }), unity: all - av({ unity: 0 }), min: all - av({ min: 0 }), progs: all - av({}, mods, new Int8Array(M.N)), mods: all - av({}, null) };
    u.rest = all - Object.values(u).reduce((a, b) => a + b, 0); return { u, s: this.stabParts(c).map(x => x[1]) };
  },
  UWHY: { infl: ['inflation or poverty', 'less inflation or poverty'], ohal: ['the end of the emergency', 'the state of emergency'], unity: ['the end of the National unity plan', 'the National unity plan'], min: ['angry minorities', 'happier minorities'], progs: ['the end of investment programmes', 'investment programmes'], mods: ['fewer brigades or measures there', 'brigades and other measures'], rest: ['fighting or land that is not integrated', 'integration'] },
  // what else pulled at unrest there since then. Stability says what is behind it: "less stability (tired of the war)"
  unrestWhyOf(c, hexes, at) {
    const now = this.unrestWhy(c, hexes), ds = now.u.stab - at.u.stab, behind = Slow.most(this.stabWhy(c, at.s), -ds);
    return rest => Slow.most(Object.keys(now.u).map(k => [k === 'stab' ? `${ds > 0 ? 'less' : 'more'} stability${behind ? ` (${behind})` : ''}` : this.UWHY[k][now.u[k] > at.u[k] ? 0 : 1], now.u[k] - at.u[k]]), rest);
  },
  // what our culture has of a hex, in percent; and averages of the hexes that c holds
  share(c, h) { const n = natCul(c); return M.cul1[h] === n ? M.csh[h] : M.cul2[h] === n ? 100 - M.csh[h] : 0; },
  average(c, hexes) { let n = 0, u = 0, i = 0, s = 0; for (const h of hexes) if (G.ctrl[h] === c) { n++; u += G.unrest[h]; i += G.integ[h]; s += this.share(c, h); } n = n || 1; return { unrest: u / n, integ: i / n, cul: s / n }; },
  // is a third of this land without any unrest? Then a measure brings less than its points
  calmed(c, hexes) { const l = hexes.filter(h => G.ctrl[h] === c); return l.filter(h => !G.unrest[h]).length * 3 >= l.length; },
  // f with copies of unrest and integration, which it may change, also by parts of a point. Then the old ones are back
  asIf(f) { const u = G.unrest, i = G.integ; G.unrest = Float32Array.from(u); G.integ = Float32Array.from(i); try { return f(); } finally { G.unrest = u; G.integ = i; } },
  // These hexes on a later day, when nothing else happens. The days really run, with the steps of the game itself, for these hexes alone:
  // unrest every five days, cultures and integration on the 1st, programmes on the 6th, measures end on their day. Then everything is put back.
  // on: { day: () => ... } something that happens on that day. look(day, average): after each step of unrest
  ahead(c, hexes, until, on = {}, look) {
    const hs = hexes.filter(h => G.ctrl[h] === c), day = G.day, loc = G.local, culx = G.culx, was = hs.map(h => [G.unrest[h], G.integ[h], M.cul1[h], M.cul2[h], M.csh[h]]), calm = this.calmMap(c), K = [], progs = G.ec[c].progs.filter(p => p.left > 0 && p.hexes);
    const inP = progs.map(p => { const s = new Set(p.hexes); return hs.filter(h => s.has(h)); }); let mods = null, key = '';
    K[c] = this.unrestParts(c); G.local = loc.map(m => ({ ...m })); G.culx = {};
    try {
      while (G.day < until) {
        G.day++; if (on[G.day]) on[G.day](hs);
        if (G.day % 5 === 0) {
          G.local = G.local.filter(m => m.until > G.day); const k = 'm' + G.local.map(m => m.id); if (k !== key) { mods = Local.mods(); key = k; }
          const go = this.unrestTargets(hs, K, calm, mods); hs.forEach((h, i) => { if (go[i] < 255) G.unrest[h] = unrestStep(G.unrest[h], go[i]); }); if (look) look(G.day, this.average(c, hs));
        }
        const d = dateOf(G.day).getUTCDate();
        if (d === 1) { G.local = G.local.filter(m => m.until > G.day); for (const m of G.local) if (m.c === c) Local.month(m, hs.filter(h => Local.inside(m, h))); for (const h of hs) if (G.owner[h] === c && G.integ[h] < 100) G.integ[h] = Math.min(100, G.integ[h] + integStep(c, h)); }
        if (d === 6) progs.forEach((p, i) => { if (p.left > 0) Econ2.join(c, p, inP[i]); });
      }
      return this.average(c, hs);
    } finally { G.day = day; G.local = loc; G.culx = culx; hs.forEach((h, i) => { [G.unrest[h], G.integ[h], M.cul1[h], M.cul2[h], M.csh[h]] = was[i]; }); hexListsDirty(); }
  },
  unrestTick(init) {
    const K = []; for (let c = 0; c < NC(); c++) K[c] = this.unrestParts(c);
    const l = M.playable, go = this.unrestTargets(l, K, this.calmMap(), LOCALMOD), u = G.unrest;
    for (let i = 0; i < l.length; i++) {
      const h = l[i], goal = go[i]; if (goal !== 255 && goal !== u[h]) u[h] = init ? goal : unrestStep(u[h], goal);
    }
  },
  unrestNow(c) { const l = ctrlHexes(c); let s = 0; for (const h of l) s += G.unrest[h]; return l.length ? s / l.length : 0; },
  // what stability moves toward, part by part: [reason, points]. unrest: the average of the land we hold
  stabParts(c, unrest, e = G.ec[c], grp = G.so[c].grp) {
    const so = G.so[c], p = G.pol[c];
    if (unrest === undefined) unrest = this.unrestNow(c);
    return [['Base', 55], ['Interest groups', grp.reduce((a, b) => a + b, 0) / 8 * 0.35], ['Inflation', -Math.max(0, e.infl - 5) * 0.6], ['Growth', felt(c, e) * 1.5],
      ['Welfare', Welfare.stab(e)], ['Poverty', -(e.poor || 0) * HOMEV.welfare.poor.stab], ['Too few consumer goods', -Math.max(0, 0.35 - (e.lines ? e.lines.cons : 0.55)) * 15], ['Tired of the war', -G.cs[c].exh * 0.25 + Will.unrest(c)],
      ['Unrest', -unrest * 0.3], ['Legitimacy', (p.legit - 60) * 0.15], ['Great power', G.rank && G.rank[c] <= 4 ? 5 : 0], ['State of emergency', so.ohal > 0 ? 4 : 0],
      ['National plan: Welfare', 6 * planRamp(c, 'welfare')], ['Bankruptcy', e.bankrupt ? -15 : 0], ['Civil war', so.civil ? -20 : 0], ['Families of soldiers', -this.families(c).anger * SOLDV.stability]];
  },
  // what changed in these parts since then, in words: [reason, points]. at: the points of that day
  STABWHY: { 'Interest groups': ['happier groups', 'unhappy groups'], Inflation: ['less inflation', 'inflation'], Growth: ['more growth', 'less growth'], Welfare: ['more welfare', 'less welfare'], Poverty: ['less poverty', 'growing poverty'], 'Too few consumer goods': ['more consumer goods', 'too few consumer goods'], 'Tired of the war': ['less war weariness', 'war weariness'], Unrest: ['less unrest', 'unrest'], Legitimacy: ['more legitimacy', 'less legitimacy'], 'Great power': ['we are a great power', 'we are no great power any more'], 'State of emergency': ['the state of emergency', 'the end of the emergency'], 'National plan: Welfare': ['the Welfare plan', 'the end of the Welfare plan'], Bankruptcy: ['the end of the bankruptcy', 'bankruptcy'], 'Civil war': ['the end of the civil war', 'civil war'], 'Families of soldiers': ['fewer soldiers away from home', 'soldiers away from home'] },
  stabWhy(c, at) { return this.stabParts(c).map((x, i) => { const d = x[1] - at[i], w = this.STABWHY[x[0]]; return [w ? w[d > 0 ? 0 : 1] : '', d]; }); },
  // the sum of these parts, and what the eight groups move toward. Both only read and answer: a forecast asks them with a changed copy of e
  stabTarget(c, e = G.ec[c], grp = G.so[c].grp, unrest) { return this.stabParts(c, unrest, e, grp).reduce((s, x) => s + x[1], 0); },
  // what unrest in the land of other peoples means to the minorities
  minorityMood(c) { let u = 0, n = 0; const nat = natCul(c); for (const h of landLists('owner').l[c]) if (M.cul1[h] !== nat) { u += G.unrest[h]; n++; } return n ? -(u / n - 25) * 0.6 : 0; },
  /* Every soldier is missing at work and at home (WAR-46). Usual is the army of the first day: that much the economy is built for.
     { men: in uniform, share of the workers, usual, out: share of the output that is missing, anger: points of the families, dead: share of the workers } */
  soldiers(c) { const x = this._sol; let m = x && x.g === G && x.day === G.day && x.n === G.units.length ? x.m : null; if (!m) { m = new Float64Array(256); for (const u of G.units) m[u.c] += u.men; this._sol = { g: G, day: G.day, n: G.units.length, m }; } let q = 0; for (const t of G.cs[c].queue) q += TYPES[t.t].men; return m[c] + q; },
  families(c) {
    const V = SOLDV, so = G.so[c], work = Math.max(1, M.countries[c].pop * V.workers), men = this.soldiers(c), share = men / work; if (so.sold0 == null) so.sold0 = share; const more = share - so.sold0, cs = G.cs[c], dead = Math.max(0, cs.cas - (cs.cas0 || 0) - (so.dead0 ?? (so.dead0 = Math.max(0, cs.cas - (cs.cas0 || 0))))) / work, home = Will.wars(c).some(w => Will.role(w, c).k === 'home');
    const anger = Math.min(V.most, (Math.max(0, more) * V.missing + dead * V.dead + Math.max(0, so.law - 1) * V.law) * (home ? V.home : 1)); return { men, share, usual: so.sold0, out: more > 0 ? Math.min(0.4, more * V.output) : Math.max(-0.03, more * V.back), anger, dead, home };
  },
  groupTarget(c, e = G.ec[c], minor = this.minorityMood(c)) {
    const so = G.so[c], p = G.pol[c], I = IDEO[Pol.fam(c)] || IDEO.cr, { won, lost } = this.warMood(c), gr = felt(c, e), fam = this.families(c);
    const tg = new Array(8).fill(0);
    tg[0] = (e.mil - e.mil0) * 8 + (won ? 10 : 0) - (lost ? 15 : 0) - (e.equip < 0.85 ? 20 : 0) + (so.law >= 2 ? 3 : 0);
    tg[1] = gr * 3 - Math.max(0, e.infl - 5) * 0.5 - e.sanctioned * 40 + (e.bankrupt ? -25 : 0) - (so.ohal ? 10 : 0);
    tg[2] = -Math.max(0, -gr) * 4.5 - Math.max(0, e.infl - 4) * 0.7 - fam.anger;
    tg[3] = Math.max(-20, Math.min(20, e.fBal * 2)) * 0.5 - fam.anger * 0.7;
    tg[4] = 0;
    tg[5] = (G.dip.claims.some(x => x.c === c) ? 8 : 0) + (won ? 12 : 0) - (lost ? 10 : 0) + (so.peaceShame > G.day ? -20 : 0);
    tg[6] = (e.edu - e.edu0) * 5 + gr * 1.5 - (so.ohal ? 20 : 0) - (100 - p.legit) * 0.2;
    tg[7] = minor; Tax.mood(c, e, tg); Welfare.mood(e, tg); People.mood(c, tg);
    for (let k = 0; k < 8; k++) {
      tg[k] += I.groups[k];
      for (const pl of e.plans) tg[k] += PLANS[pl.t].g[k] * Math.min(1, 0.3 + planRamp(c, pl.t));
      tg[k] += so.grpMod ? (so.grpMod[k] || 0) : 0;
      tg[k] = Math.max(-100, Math.min(100, tg[k]));
    }
    return tg;
  },
  warMood(c) { const by = f => enemiesOf(c).some(o => { const w = findWar(c, o); return w && f(wsFor(w, c)); }); return { won: by(s => s > 15), lost: by(s => s < -15) }; },
  monthly(init) {
    const nC = NC();
    const unrestSum = new Float64Array(nC), cnt = new Float64Array(nC), popT = new Float64Array(nC);
    for (const h of M.playable) { const c = G.ctrl[h]; if (c >= nC) continue; unrestSum[c] += G.unrest[h]; cnt[c]++; popT[G.owner[h]] += G.pop[h]; }
    G.popTotal = Array.from(popT);
    for (let c = 0; c < nC; c++) {
      const so = G.so[c], e = G.ec[c], p = G.pol[c]; if (!so || !e || !p) continue;
      const fam = Pol.fam(c), I = IDEO[fam] || IDEO.cr;
      const at = enemiesOf(c).length > 0;
      // interest groups
      const tg = this.groupTarget(c, e);
      for (let k = 0; k < 8; k++) so.grp[k] = init ? tg[k] : so.grp[k] + (tg[k] - so.grp[k]) * GRPSTEP;
      if (so.grpMod) for (let k = 0; k < 8; k++) so.grpMod[k] = (so.grpMod[k] || 0) * MODSTEP;
      // stability
      const ts = this.stabTarget(c, e, so.grp, cnt[c] ? unrestSum[c] / cnt[c] : 0);
      so.stab = init ? Math.max(5, Math.min(95, (so.stab + ts) / 2)) : Math.max(0, Math.min(100, so.stab + (ts - so.stab) * STABSTEP));
      // war support
      const tw = 40 + (so.nation - 50) * 0.3 + I.war + (at ? 15 : 0) - G.cs[c].exh * 0.4 + (G.dip.cb.some(x => x.c === c) ? 15 : 0);
      so.warSup = Math.max(0, Math.min(100, so.warSup + (tw - so.warSup) * 0.08));
      so.nation = Math.max(0, Math.min(100, so.nation + ((fam === 'nat' ? 70 : 50) + G.dip.tension * 0.2 - 10 - so.nation) * 0.05));
      if (init) continue;
      // emergency powers wear off. Their price in legitimacy, 1 a month, is in Pol.monthlyPolitics
      if (so.ohal > 0) { so.ohal--; if (!so.ohal && c === G.player) this.ohalEnd(c); if (G.dip) Pol.allAddRel(c, -1, k => G.pol[k] && G.pol[k].gov === 'dem'); }
      if (so.mobil > 0) so.mobil--;
      { const cs = G.cs[c]; if (cs.owe) { cs.owe *= 0.95 ** (1 / 12); if (cs.owe < 1) cs.owe = 0; } }   // young people come of age
      // in peace, war weariness fades and old losses weigh less
      if (!at) { const cs = G.cs[c]; cs.exh = Math.max(0, cs.exh * 0.95 - 0.5); cs.cas0 = (cs.cas0 || 0) + (cs.cas - (cs.cas0 || 0)) * 0.08; }
      // coups where the army has turned
      if (so.grp[0] < -45 && so.stab < 35 && rnd() < 0.08) this.coup(c);
      // civil war when everything falls apart
      // civil war: collapsed stability, a strong rival faction, and a spark (a contested election, a failed coup, bankruptcy)
      const rival = so.grp[0] < -40 || p.legit < 20 || Pol.govSupport(c) < 30 || (p.parties.filter(x => !x.g && x.n !== 'Others').reduce((m, x) => Math.max(m, x.s), 0) > 35);
      const spark = (so.cwTrig || 0) > G.day || so.stab < 6;
      if (!so.civil && so.stab < 14 && rival && spark && G.day > 120) { so.lowStab = (so.lowStab || 0) + 1; if (so.lowStab >= 3) this.civilWar(c); } else so.lowStab = 0;
      this.rebelCheck(c);
    }
  },
  ohalPrice(c) { return 5 * (IDEO[Pol.fam(c)] || IDEO.cr).ohal * (harsh(c) ? 0.5 : 1); },   // in legitimacy, at once
  setOhal(c, on) {
    const so = G.so[c], us = c === G.player && !!G.res, l = us && on ? ctrlHexes(c) : null, was = l && { st: this.unrestWhy(c, l), from: this.unrestNow(c), leg: G.pol[c].legit };
    if (on) { so.ohal = 6; G.pol[c].legit -= this.ohalPrice(c); logMsg(`${cname(c)} declares a state of emergency`, 'info'); }
    else { so.ohal = 0; if (us) this.ohalEnd(c); }
    if (!was) return; const end = Econ.first(6), yes = this.ahead(c, l, end).unrest; so.ohal = 0; const no = this.ahead(c, l, end).unrest; so.ohal = 6;   // six months with it and without it
    Slow.open('ohal', 'State of emergency', { sh: 'State of emergency', main: 'unrest', from: +was.from.toFixed(1), exp: yes, want: +(yes - no).toFixed(1), un: +was.from.toFixed(2), leg: Math.round(was.leg), price: Math.round(this.ohalPrice(c)), until: end, st: was.st, end: 'The emergency is over', go: ['society', 'Conscription'] });
  },
  ohalEnd(c) {
    const x = G.res && Res.find('ohal'), l = ctrlHexes(c); if (!x) { logMsg('The state of emergency is over', 'info'); return; } const to = this.unrestNow(c), d = G.day - x.s, early = G.day < x.until - 3, time = d < 61 ? `${d} day${d === 1 ? '' : 's'}` : `${monthsTxt(Math.round(d / 30.4))}`; x.part = to - x.un;
    if (d < 5) return Slow.close('ohal', { l: [], note: `It ended ${d ? `after ${time}` : 'on the day it began'}, before it could calm anything.${x.price ? ` Its price stays paid: ${x.price} legitimacy.` : ''}` });
    Slow.close('ohal', { to, l: early ? [] : [{ k: 'legit', from: x.leg, to: G.pol[c].legit }], why: this.unrestWhyOf(c, l, x.st), less: early ? `it ended after ${time}` : this.calmed(c, l) ? 'calm land cannot get calmer' : '', last: `Without it unrest goes to about ${Math.round(this.unrestWay(c, l).target)}.` });
  },
  canChangeLaw(c, to) {
    const so = G.so[c];
    if (to <= so.law) return { ok: true };
    if (so.ohal > 0) return { ok: true, why: 'Allowed under the state of emergency' };
    const p = G.pol[c];
    const sup = p.gov === 'dem' ? Pol.govSupport(c) : 60;
    const need = [0, 0, 50, 70][to];
    if (sup < 50) return { ok: false, why: `The government lacks a majority (${Math.round(sup)}%)` };
    if (so.warSup < need) return { ok: false, why: `War support must be at least ${need} (now ${Math.round(so.warSup)})` };
    return { ok: true };
  },
  // men of a new law. all: the whole change; now: what the pool gains or loses at once.
  // A softer law sends men home. Those the pool cannot spare are owed (cs.owe), and a stricter law later calls up the owed men first
  lawMen(c, to) {
    const cs = G.cs[c], all = (LAWS[to].mp - LAWS[G.so[c].law].mp) * M.countries[c].pop * (1 + techFx(c, 'mp'));
    return { all, now: all < 0 ? -Math.min(cs.mp, -all) : Math.max(0, all - (cs.owe || 0)) };
  },
  lawText(c, to) {
    const m = this.lawMen(c, to), n = v => (Math.round(Math.abs(v) / 1000) * 1000).toLocaleString('en'); if (!m.all) return '';
    if (m.all > 0) return `+${n(m.now)} men` + (m.all - m.now >= 1000 ? ' (no more had been sent home by the softer law before)' : '') + `, stability −${this.lawPrice(c, to)}`;
    return `−${n(m.all)} men` + (m.now - m.all >= 1000 ? `, ${n(m.now)} now, the rest from later call-ups` : '');
  },
  lawPrice(c, to) { return (oneParty(c) ? 2 : 4) * Math.max(0, to - G.so[c].law); },   // in stability
  setLaw(c, to) {
    const so = G.so[c], cs = G.cs[c], old = so.law, m = this.lawMen(c, to), price = this.lawPrice(c, to);
    cs.owe = m.all < 0 ? (cs.owe || 0) + m.now - m.all : Math.max(0, (cs.owe || 0) - m.all);
    cs.mp = Math.max(0, cs.mp + m.now); so.law = to;
    if (to > old) { stab(c, -price); grp(c, 2, -8); grp(c, 0, 6); }
  },
  reserves(c) { return Math.min(12, Math.floor(M.countries[c].res * 0.3 / MEN)); },   // brigades that can be called up
  callPrice(c) { return this.reserves(c) * trainCost(c, 'infantry') * FORCEV.callUp; },
  mobilise(c) {
    const so = G.so[c]; if (so.mobil > 0) return 'Reserves are already mobilised';
    const n = this.reserves(c);
    if (n < 1) return 'No trained reserves';
    const V = DEEDV.callUp; so.mobil = 12; stab(c, V.stability); Tell.loss(c, 'reserves', V.output, 365);
    if (G.ec && G.ec[c]) Force.buy(c, this.callPrice(c));   // old gear from the stores, made ready
    for (let k = 0; k < n; k++) G.cs[c].queue.unshift({ t: 'infantry', left: V.days, total: V.days, r: 1 });   // r: trained men, they need no training place
    M.countries[c].res = Math.max(0, M.countries[c].res - n * MEN); (G.resUsed = G.resUsed || {})[c] = (G.resUsed[c] || 0) + n * MEN;
    if (c === G.player) Slow.open('reserves', 'Reserves called up', { sh: 'The call-up', b: n, until: Econ.firstFrom(G.day + 365), go: ['economy', 'Overview'] });
    return null;
  },
  coup(c, foreign) {
    const p = G.pol[c];
    const ok = rnd() < 0.45;
    if (!ok) { logMsg(`A coup attempt in ${cname(c)} fails; the plotters are arrested`, c === G.player ? 'bad' : 'info'); G.so[c].grp[0] -= 10; stab(c, -5); G.so[c].cwTrig = G.day + 365; if (typeof Society2 !== 'undefined') Society2.afterFailedCoup(c); return; }
    p.gov = 'aut'; p.leader = { t: 'Head of the military council', n: 'Military council' }; p.next = -1; p.legit = 40;
    p.parties.forEach(x => x.g = 0); p.parties.unshift({ n: 'Military council', f: 'nat', s: 30, g: 1 }); p.lead = 0; Pol.normalise(c);
    G.so[c].stab = Math.max(20, G.so[c].stab); G.so[c].grp[0] = 30;
    Pol.allAddRel(c, -15, k => G.pol[k] && G.pol[k].gov === 'dem');
    logMsg(`Military coup in ${cname(c)}: the army takes power and suspends elections`, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) UI.eventCard({ title: 'The army takes power', text: 'Generals have seized control. Elections are suspended and a military council governs. You still lead the state, but democracies turn cold.', options: [{ label: 'Continue', effect: 'Government becomes authoritarian.', fn: () => { } }], hex: M.countries[c].cap });
  },
  rebelCheck(c) {
    // regions with very high unrest rise up
    const byR = new Map();
    for (const h of ctrlHexes(c)) if (G.ctrl[h] === c && G.owner[h] === c) { const r = M.region[h]; const o = byR.get(r) || { s: 0, n: 0, hs: [] }; o.s += G.unrest[h]; o.n++; if (G.unrest[h] >= 70) o.hs.push(h); byR.set(r, o); }
    const so = G.so[c];
    for (const [r, o] of byR) {
      const avg = o.s / o.n;
      if (avg >= 75 && o.hs.length >= hexesOf(2)) { so.rebelRegion[r] = (so.rebelRegion[r] || 0) + 1; if (so.rebelRegion[r] >= 2) { this.uprising(c, r, o.hs); so.rebelRegion[r] = -12; } }
      else if (so.rebelRegion[r] > 0) so.rebelRegion[r] = 0;
      else if (so.rebelRegion[r] < 0) so.rebelRegion[r]++;
    }
  },
  uprising(c, r, hexes) {
    if (NC() >= 118) return;
    const nat = natCul(c);
    const cnt = {}; for (const h of hexes) cnt[M.cul1[h]] = (cnt[M.cul1[h]] || 0) + 1;
    const main = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    const sep = main !== nat;
    const rn = M.regions[r].n;
    const kind2 = typeof Society2 !== 'undefined' ? Society2.rebelKind(c, r, sep) : { name: sep ? `${rn} separatists` : `${cname(c)} rebels (${rn})` };
    const name = kind2.name;
    const cap = hexes[0];
    const i = addCountry({ parent: c, name, col: '#5b5b66', cap, cul: sep ? main : nat, gov: 'hyb', kind: 'rebel', gdpShare: 0.01, region: r, leaderTitle: 'Leader', leader: makeName(c, sep ? main : nat), party: name, fam: kind2.fam || (sep ? 'reg' : 'nat') });
    if (i >= 0 && kind2.sponsor != null && typeof Society2 !== 'undefined') Society2.sponsorRebels(kind2.sponsor, i, c);
    if (i < 0) return;
    for (const h of hexes) { G.ctrl[h] = i; }
    const n = Math.max(1, Math.min(6, Math.round(hexes.length * STEP * STEP / 3)));
    for (let k = 0; k < n; k++) addUnit(i, 'infantry', hexes[k % hexes.length], { men: 3000, org: 0.8, exp: 0.1 });
    G.cs[i].mp = 20000;
    declareWar(i, c); const w = findWar(i, c); if (w) w.rebel = true;
    if (G.dip) { Pol.setBase(i, c, -80); for (const k of Pol.neighbours(c)) if (Pol.rel(k, c) < -30) Pol.setBase(i, k, 40); }
    dirtyMap = true;
    logMsg(`Uprising in ${rn}: ${name} take up arms against ${cname(c)}`, c === G.player ? 'bad' : 'info', cap);
    if (c === G.player) UI.eventCard({ title: `Uprising in ${rn}`, text: `${name} have seized ${hexesTxt(hexes.length)} after months of unrest. How do we respond?`,
      options: [
        { label: 'Offer autonomy and rights', effect: 'Unrest −40 across the region, and regional autonomy from now on: unrest target −15. Minorities +20, nationalists −15. Half the time the rebels accept peace.', fn: deed('autonomy', r, i) },
        { label: 'Crush the rebellion', effect: `Fight it out. Until it is over their raids damage the land around them, up to ${RIOTMAX}% of its output. Relations with democracies −5.`, fn: deed('crush') },
      ], hex: cap });
  },
  civilWar(c) {
    const so = G.so[c]; if (so.civil || NC() >= 118) return;
    const cap = M.countries[c].cap;
    const own = M.playable.filter(h => G.ctrl[h] === c);
    // the opposition takes the restless and far-away part of the country
    const score = h => G.unrest[h] * 1.0 + hexDist(h, cap) * STEP * 0.8;
    const sorted = [...own].sort((a, b) => score(b) - score(a));
    const take = sorted.slice(0, Math.floor(sorted.length * 0.35));
    if (take.length < 3) return;
    const opp = G.pol[c].parties.filter(x => !x.g).sort((a, b) => b.s - a.s)[0];
    const name = `${cname(c)} opposition forces`;
    const capR = take[0];
    const i = addCountry({ parent: c, name, col: '#6b5b7b', cap: capR, pop: Math.round(take.reduce((a, h) => a + G.pop[h], 0)), cul: natCul(c), gov: 'hyb', kind: 'civil', gdpShare: 0.3, leaderTitle: 'Leader', leader: opp && opp.ln ? opp.ln : makeName(c), party: opp ? opp.n : name, fam: opp ? opp.f : 'cr' });
    if (i < 0) return;
    const takeSet = new Set(take);
    for (const h of take) G.ctrl[h] = i;
    // brigades split by their commanders' loyalty
    for (const u of G.units) if (u.c === c && (takeSet.has(u.h) || rnd() < 0.2)) { u.c = i; u.army = 0; u.ord = null; u.path = null; if (G.ctrl[u.h] !== i) { const hh = take[Math.floor(rnd() * take.length)]; u.h = hh; } }
    G.cs[i].mp = G.cs[c].mp * 0.35; G.cs[c].mp *= 0.65;
    so.civil = { other: i, start: G.day };
    declareWar(i, c); const w = findWar(i, c); if (w) w.civil = true;
    dirtyMap = true;
    logMsg(`Civil war in ${cname(c)}: ${name} take control of ${hexesTxt(take.length)}`, c === G.player ? 'bad' : 'info', capR);
    if (c === G.player) UI.eventCard({ title: 'Civil war', text: `The state has split. ${name} hold ${hexesTxt(take.length)} and part of the army. You lead the government side.`, options: [{ label: 'Restore order', effect: 'Win the war to reunite the country.', fn: () => { } }], hex: capR });
  },
  // at peace between a state and its rebels: reunify or let them go
  onPeace(a, b, kind) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const C = M.countries[x];
      if (!C.dyn || C.parent !== y) continue;
      const so = G.so[y];
      const held = M.playable.filter(h => G.ctrl[h] === x).length;
      if (kind === 'white' || held === 0) {
        for (const h of M.playable) if (G.ctrl[h] === x) G.ctrl[h] = y;
        for (const u of G.units) if (u.c === x) u.c = y;
        if (so) so.civil = null;
        logMsg(`${C.n} lay down arms; ${cname(y)} is reunited`, 'info');
      } else {
        for (const h of M.playable) if (G.ctrl[h] === x) { G.owner[h] = x; G.integ[h] = 50; }
        renameCountry(x, C.kind === 'civil' ? `${M.countries[y].n} (breakaway)` : M.regions[M.region[C.cap]] ? M.regions[M.region[C.cap]].n : C.n, C.kind === 'civil' ? '#8a7a9a' : '#7a8a8f');
        C.kind = 'breakaway'; if (so) so.civil = null;
        logMsg(`${C.n} becomes a breakaway state`, 'info');
      }
      dirtyMap = true;
    }
  },
  // stability, legitimacy and war support stay between 0 and 100, whatever took from them. Once a day, for every country
  limits() { const f = v => Math.max(0, Math.min(100, v)); for (let c = 0; c < NC(); c++) { const so = G.so[c], p = G.pol[c]; if (so) { so.stab = f(so.stab); so.warSup = f(so.warSup); } if (p) p.legit = f(p.legit); } },
  refugees() {
    // fighting drives people out of contested hexes
    for (const [h] of battles) {
      const lost = G.pop[h] * 0.004 / STEP; G.pop[h] -= lost;
      const o = G.owner[h]; const cap = M.countries[o] ? M.countries[o].cap : -1;
      if (cap >= 0 && G.ctrl[cap] === o) G.pop[cap] += lost * 0.6;
    }
  },
};

// older saves: a call-up that still runs took 3% of output for good. From now on it ends, and its brigades all arrive within 30 days
saveStep('reserves', () => {
  for (let c = 0; c < NC(); c++) {
    const so = G.so[c], e = G.ec[c]; if (!so || !e) continue;
    if (so.mobil > 0) { e.prod /= 0.97; Timed.add('reserves', c, -0.03, Math.round(so.mobil * 30.4)); }
    for (const q of G.cs[c].queue) if (q.t === 'infantry' && q.total === 30 && !q.cost) q.r = 1;
  }
});
