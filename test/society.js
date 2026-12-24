/* Europe 2026 — society: stability, interest groups, unrest, rebels, civil war, coups, emergency powers, conscription */
'use strict';

const LAWS = [
  // mp: men, as a share of the people. pen: share of output it costs
  { n: 'Volunteer army', mp: 0.01, pen: 0 },
  { n: 'Limited conscription', mp: 0.02, pen: 0.01 },
  { n: 'Extensive conscription', mp: 0.04, pen: 0.04 },
  { n: 'Total mobilisation', mp: 0.08, pen: 0.1 },
];
// How growth feels to people: the real change of output, but at most FELT points away from the trend and inside -8 to +8,
// so that one jump of output does not shake the whole country
const FELT = 1;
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
    const a3 = M.countries[c].a3;
    const law = a3 === 'UKR' || a3 === 'RUS' ? 2 : ['TUR', 'GRC', 'CYP', 'FIN', 'EST', 'LTU', 'LVA', 'NOR', 'SWE', 'DNK', 'AUT', 'CHE', 'ARM', 'AZE', 'GEO', 'BLR', 'CYN', 'MDA', 'ISR'].includes(a3) ? 1 : 0;
    const stab = { UKR: 55, RUS: 60, TUR: 55, SRB: 45, GEO: 45, BGR: 48, FRA: 50, GBR: 52, ESP: 50, BEL: 50, ROU: 50, HUN: 60 }[a3] ?? 62;
    G.so[c] = { stab, warSup: a3 === 'UKR' ? 70 : a3 === 'RUS' ? 60 : 40, grp: new Array(8).fill(0), law, ohal: 0, nation: 50, civil: null, mobil: 0, rebelRegion: {} };
  },
  minorityShare(c) { let n = 0, m = 0; const nat = natCul(c); for (const h of landLists('owner').l[c] || []) { n++; if (M.cul1[h] !== nat) m++; } return n ? m / n : 0; },
  // ---- how unrest finds its target, in parts that only read and answer: a forecast uses the same
  // investment calms a place while it runs: district programmes most, national ones a little
  calmMap(only = -1) {
    const calm = new Int8Array(M.N);
    if (G.ec) for (let c = 0; c < NC(); c++) { if (only >= 0 && c !== only) continue; const e = G.ec[c]; if (!e || !e.progs) continue; for (const p of e.progs) if (p.left > 0 && p.hexes) { const v = p.scope === 'district' ? 10 : p.scope === 'region' ? 8 : 2; const w = Math.round(v * (p.w ?? 1)); for (const h of p.hexes) if (calm[h] < w) calm[h] = w; } }
    return calm;
  },
  // the parts that are the same in a whole country
  unrestParts(c, so = G.so[c], e = G.ec && G.ec[c]) { return so ? { nat: natCul(c), stab: (60 - so.stab) * 0.35, infl: e ? Math.max(0, e.infl - 8) * 0.4 : 0, ohal: so.ohal > 0, unity: hasPlan(c, 'unity') ? 8 * planRamp(c, 'unity') : 0, min: so.grp[7] < 0 ? -so.grp[7] / 5 : 0 } : null; },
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
  unrestTick(init) {
    const K = []; for (let c = 0; c < NC(); c++) K[c] = this.unrestParts(c);
    const l = M.playable, go = this.unrestTargets(l, K, this.calmMap(), LOCALMOD), u = G.unrest;
    for (let i = 0; i < l.length; i++) {
      // 6% of the way every five days, at least one point, until it is there
      const h = l[i], goal = go[i], d = goal - u[h]; if (goal === 255) continue;
      if (init) u[h] = goal; else if (d) u[h] += Math.sign(d) * Math.min(Math.abs(d), Math.max(1, Math.round(Math.abs(d) * 0.06)));
    }
  },
  // stability from welfare: small cuts below the starting point are cheap, deep cuts are not
  welStab(e) { const d = e.wel0 - e.wel; return d <= 0 ? -d * 0.4 : -(Math.min(d, 3) * 0.5 + Math.max(0, Math.min(d, 8) - 3) + Math.max(0, d - 8) * 1.5); },
  // what stability moves toward, part by part: [reason, points]. unrest: the average of the land we hold
  stabParts(c, unrest, e = G.ec[c], grp = G.so[c].grp) {
    const so = G.so[c], p = G.pol[c];
    if (unrest === undefined) { const l = ctrlHexes(c); unrest = l.length ? l.reduce((s, h) => s + G.unrest[h], 0) / l.length : 0; }
    return [['Base', 55], ['Interest groups', grp.reduce((a, b) => a + b, 0) / 8 * 0.35], ['Inflation', -Math.max(0, e.infl - 5) * 0.6], ['Growth', felt(c, e) * 1.5],
      ['Welfare', this.welStab(e)], ['Too few consumer goods', -Math.max(0, 0.35 - (e.lines ? e.lines.cons : 0.55)) * 15], ['Tired of the war', -G.cs[c].exh * 0.25 + Will.unrest(c)],
      ['Unrest', -unrest * 0.3], ['Legitimacy', (p.legit - 60) * 0.15], ['Great power', G.rank && G.rank[c] <= 4 ? 5 : 0], ['State of emergency', so.ohal > 0 ? 4 : 0],
      ['National plan: Welfare', 6 * planRamp(c, 'welfare')], ['Bankruptcy', e.bankrupt ? -15 : 0], ['Civil war', so.civil ? -20 : 0]];
  },
  // the sum of these parts, and what the eight groups move toward. Both only read and answer: a forecast asks them with a changed copy of e
  stabTarget(c, e = G.ec[c], grp = G.so[c].grp, unrest) { return this.stabParts(c, unrest, e, grp).reduce((s, x) => s + x[1], 0); },
  groupTarget(c, e = G.ec[c]) {
    const so = G.so[c], p = G.pol[c], I = IDEO[Pol.fam(c)] || IDEO.cr, { won, lost } = this.warMood(c), gr = felt(c, e);
    const tg = new Array(8).fill(0);
    tg[0] = (e.mil - e.mil0) * 8 + (won ? 10 : 0) - (lost ? 15 : 0) - (e.equip < 0.85 ? 20 : 0) + (so.law >= 2 ? 3 : 0);
    tg[1] = -(e.tax - e.tax0) * 3 + gr * 3 - Math.max(0, e.infl - 5) * 0.5 - e.sanctioned * 40 + (e.bankrupt ? -25 : 0) - (so.ohal ? 10 : 0);
    tg[2] = (e.wel - e.wel0) * 4 - Math.max(0, -gr) * 4.5 - Math.max(0, e.infl - 4) * 0.7 - (so.law >= 3 ? 15 : 0);
    tg[3] = Math.max(-20, Math.min(20, e.fBal * 2)) * 0.5;
    tg[4] = 0;
    tg[5] = (G.dip.claims.some(x => x.c === c) ? 8 : 0) + (won ? 12 : 0) - (lost ? 10 : 0) + (so.peaceShame > G.day ? -20 : 0);
    tg[6] = (e.edu - e.edu0) * 5 + gr * 1.5 - (so.ohal ? 20 : 0) - (100 - p.legit) * 0.2;
    let minU = 0, minN = 0; const nat = natCul(c);
    for (const h of landLists('owner').l[c]) if (M.cul1[h] !== nat) { minU += G.unrest[h]; minN++; }
    tg[7] = minN ? -(minU / minN - 25) * 0.6 : 0;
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
      for (let k = 0; k < 8; k++) so.grp[k] = init ? tg[k] : so.grp[k] + (tg[k] - so.grp[k]) * 0.12;
      if (so.grpMod) for (let k = 0; k < 8; k++) so.grpMod[k] = (so.grpMod[k] || 0) * 0.92;
      // stability
      const ts = this.stabTarget(c, e, so.grp, cnt[c] ? unrestSum[c] / cnt[c] : 0);
      so.stab = init ? Math.max(5, Math.min(95, (so.stab + ts) / 2)) : Math.max(0, Math.min(100, so.stab + (ts - so.stab) * 0.1));
      // war support
      const tw = 40 + (so.nation - 50) * 0.3 + I.war + (at ? 15 : 0) - G.cs[c].exh * 0.4 + (G.dip.cb.some(x => x.c === c) ? 15 : 0);
      so.warSup = Math.max(0, Math.min(100, so.warSup + (tw - so.warSup) * 0.08));
      so.nation = Math.max(0, Math.min(100, so.nation + ((fam === 'nat' ? 70 : 50) + G.dip.tension * 0.2 - 10 - so.nation) * 0.05));
      if (init) continue;
      // emergency powers wear off. Their price in legitimacy, 1 a month, is in Pol.monthlyPolitics
      if (so.ohal > 0) { so.ohal--; if (G.dip) Pol.allAddRel(c, -1, k => G.pol[k] && G.pol[k].gov === 'dem'); }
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
    const so = G.so[c];
    if (on) { so.ohal = 6; G.pol[c].legit -= this.ohalPrice(c); logMsg(`${cname(c)} declares a state of emergency`, 'info'); }
    else so.ohal = 0;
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
  mobilise(c) {
    const so = G.so[c]; if (so.mobil > 0) return 'Reserves are already mobilised';
    const n = this.reserves(c);
    if (n < 1) return 'No trained reserves';
    so.mobil = 12; stab(c, -3); Timed.add('reserves', c, -0.03, 365);
    for (let k = 0; k < n; k++) G.cs[c].queue.unshift({ t: 'infantry', left: 30, total: 30, r: 1 });   // r: trained men, they need no training place
    M.countries[c].res = Math.max(0, M.countries[c].res - n * MEN); (G.resUsed = G.resUsed || {})[c] = (G.resUsed[c] || 0) + n * MEN;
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
      if (avg >= 75 && o.hs.length >= 2) { so.rebelRegion[r] = (so.rebelRegion[r] || 0) + 1; if (so.rebelRegion[r] >= 2) { this.uprising(c, r, o.hs); so.rebelRegion[r] = -12; } }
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
    const n = Math.max(1, Math.min(6, Math.round(hexes.length / 3)));
    for (let k = 0; k < n; k++) addUnit(i, 'infantry', hexes[k % hexes.length], { men: 3000, org: 0.8, exp: 0.1 });
    G.cs[i].mp = 20000;
    declareWar(i, c); const w = findWar(i, c); if (w) w.rebel = true;
    if (G.dip) { Pol.setBase(i, c, -80); for (const k of Pol.neighbours(c)) if (Pol.rel(k, c) < -30) Pol.setBase(i, k, 40); }
    dirtyMap = true;
    logMsg(`Uprising in ${rn}: ${name} take up arms against ${cname(c)}`, c === G.player ? 'bad' : 'info', cap);
    if (c === G.player) UI.eventCard({ title: `Uprising in ${rn}`, text: `${name} have seized ${hexes.length} hexes after months of unrest. How do we respond?`,
      options: [
        { label: 'Offer autonomy and rights', effect: 'Unrest −40 across the region, and regional autonomy from now on: unrest target −15. Minorities +20, nationalists −15. Half the time the rebels accept peace.', fn: () => { for (const h of M.playable) if (M.region[h] === r) G.unrest[h] = Math.max(0, G.unrest[h] - 40); const has = Local.active(c, 'autonomy', r); if (!has) Local.add(c, 'autonomy', 'region', r); grp(c, 7, has ? 20 : 10); grp(c, 5, has ? -15 : -5); if (rnd() < 0.5) makePeace(c, i, 'white'); } },
        { label: 'Crush the rebellion', effect: 'Fight it out. Democracies will criticise a harsh crackdown.', fn: () => { Pol.allAddRel(c, -5, k => G.pol[k] && G.pol[k].gov === 'dem'); } },
      ], hex: cap });
  },
  civilWar(c) {
    const so = G.so[c]; if (so.civil || NC() >= 118) return;
    const cap = M.countries[c].cap;
    const own = M.playable.filter(h => G.ctrl[h] === c);
    // the opposition takes the restless and far-away part of the country
    const score = h => G.unrest[h] * 1.0 + hexDist(h, cap) * 0.8;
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
    logMsg(`Civil war in ${cname(c)}: ${name} take control of ${take.length} hexes`, c === G.player ? 'bad' : 'info', capR);
    if (c === G.player) UI.eventCard({ title: 'Civil war', text: `The state has split. ${name} hold ${take.length} hexes and part of the army. You lead the government side.`, options: [{ label: 'Restore order', effect: 'Win the war to reunite the country.', fn: () => { } }], hex: capR });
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
      const lost = G.pop[h] * 0.004; G.pop[h] -= lost;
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
