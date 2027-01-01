/* Europe 2026 — unrest stages (protests, strikes, riots, insurgency), rebel kinds (separatist,
   ideological, foreign-backed), guerrilla raids on supply, foreign backing in civil wars,
   purges after a failed coup, and what a civil war's outcome does to the regime. Loaded after regimes.js. */
'use strict';

let STAGES;
let RIOT, RAID, RIOTMAX;   // damage a month in percent of the output of a hex: riots, insurgency, a brigade of rebels next to it; and the most it can reach
fromData(({ rules: { society: S } }) => { ({ unrestStages: STAGES, riotDamage: RIOT, rebelDamage: RAID, riotDamageMax: RIOTMAX } = S); });
function unrestStage(u) { return u >= 90 ? 4 : u >= 75 ? 3 : u >= 60 ? 2 : u >= 40 ? 1 : 0; }

const Society2 = {
  rebelKind(c, r, sep) {
    const rn = M.regions[r].n, so = G.so[c];
    const f = so.funded && so.funded[r] && so.funded[r].until > G.day ? so.funded[r].by : null;
    if (f != null && f !== c && G.ec[f]) return { name: sep ? `${rn} Liberation Army` : `${rn} Resistance`, fam: sep ? 'reg' : 'nat', sponsor: f, kind: 'foreign' };
    if (sep) return { name: `${rn} separatists`, fam: 'reg', kind: 'separatist' };
    // the same people turning on the state: who leads it depends on the angriest group
    const k = [2, 4, 5, 6].reduce((a, b) => so.grp[b] < so.grp[a] ? b : a, 2);
    const nm = { 2: `${rn} People's Front`, 4: `${rn} Faith Defenders`, 5: `${rn} National Resistance`, 6: `${rn} Democratic Resistance` }[k];
    return { name: nm, fam: { 2: 'left', 4: 'nat', 5: 'nat', 6: 'lib' }[k], kind: 'ideological' };
  },
  sponsorRebels(s, i, c) {
    G.dip.allies.push([s, i]); Pol.setBase(i, s, 70);
    for (const u of G.units) if (u.c === i) { u.org = Math.min(typeOf(u).org, u.org + typeOf(u).org * 0.15); u.exp = Math.min(1, u.exp + 0.15); }
    const exposed = rnd() < 0.5;
    if (exposed) { Pol.addRel(c, s, -20, -10); World2.addGrudge(c, s, 25); }
    logMsg(`${cname(i)} rise up${exposed ? `; ${cname(s)} armed them` : ' with foreign weapons'}`, c === G.player || s === G.player ? 'bad' : 'info', M.countries[i].cap);
    if (c === G.player) UI.notify(exposed ? `${cname(s)} armed the rebels of ${cname(i)}` : `The rebels of ${cname(i)} carry foreign weapons`, 'bad');
  },
  afterFailedCoup(c) {
    if (c !== G.player) { for (const u of G.units) if (u.c === c) u.org *= 0.92; grp(c, 0, 8); return; }
    UI.eventCard({ kind: 'politics', title: 'After the failed coup', hex: M.countries[c].cap, text: 'The plotters are under arrest. Our security chiefs want to clean out the officer corps.',
      options: [{ label: 'Purge the army', effect: 'Coups become unlikely for a while (armed forces loyalty restored), but brigades lose 8% organisation; urban professionals −6; democracies −5.', fn: deed('purge') },
        { label: 'Try only the ringleaders', effect: 'Legitimacy +4; the officers stay restless.', fn: deed('ringleaders') }] });
  },
  monthly() {
    const P = G.player;
    // riots damage, insurgents raid supply lines
    const stageR = new Map();
    for (const h of M.playable) {
      const u = G.unrest[h]; const st = unrestStage(u); if (st < 3) continue;
      Dmg.add(h, RIOT[st], RIOTMAX); if (G.integ[h] > 20) G.integ[h] -= 1;
      if (G.owner[h] === P) { const r = M.region[h]; stageR.set(r, Math.max(stageR.get(r) || 0, st)); }
    }
    G.stageSeen = G.stageSeen || {};
    for (const [r, st] of stageR) if ((G.stageSeen[r] || 0) < st) { G.stageSeen[r] = st; UI.notify(`${STAGES[st]} in ${M.regions[r].n}. Output there −${RIOT[st]}% more each month, up to −${RIOTMAX}%, until it is calmer`, 'bad', M.playable.find(h => M.region[h] === r)); }
    for (const r in G.stageSeen) if (!stageR.has(+r)) { delete G.stageSeen[r]; if (ownHexes(P).some(h => M.region[h] === +r && Dmg.at(h) > 0)) logMsg(`${M.regions[r].n} is calmer: the damage there heals by ${Dmg.HEAL} points a month`, 'good'); }
    for (const u of G.units) {
      const C = M.countries[u.c]; if (C.kind !== 'rebel' || u.sail) continue;
      const foe = C.parent; if (foe == null || !atWar(u.c, foe)) continue;
      for (let q = 0; q < 6; q++) { const j = M.nb[u.h * 6 + q]; if (j < 0 || G.ctrl[j] !== foe) continue; Dmg.add(j, RAID, RIOTMAX); for (const v of uAt(j)) if (v.c === foe) v.org = Math.max(typeOf(v).org * 0.05, v.org - typeOf(v).org * 0.04); }
    }
    // civil wars draw in outsiders
    for (const w of G.wars) {
      if (!w.civil && !w.rebel) continue;
      const reb = M.countries[w.a].dyn ? w.a : w.b, gov = reb === w.a ? w.b : w.a;
      for (const k of Pol.neighbours(gov)) {
        if (k === P || k >= NC() || !G.ec[k] || rnd() > 0.05) continue;
        const r = Pol.rel(k, gov);
        if (r < -25 && !G.dip.aid.some(a => a.f === k && a.t === reb)) { G.dip.aid.push({ f: k, t: reb, amt: Econ.aid(k, reb) }); for (const v of G.units) if (v.c === reb) v.org = Math.min(typeOf(v).org, v.org + typeOf(v).org * 0.05); logMsg(`${cname(k)} sends money and weapons to ${cname(reb)}`, gov === P ? 'bad' : 'info'); }
        if (r > 30 && !G.dip.aid.some(a => a.f === k && a.t === gov)) { G.dip.aid.push({ f: k, t: gov, amt: Econ.aid(k, gov) }); logMsg(`${cname(k)} backs the government of ${cname(gov)}`, 'info'); }
      }
      // an opposition that takes the capital, from where the government may have fled already, takes the state, and changes its regime
      if (w.civil && gov !== P && (G.ctrl[M.countries[gov].cap] === reb || G.ctrl[homeCap(gov)] === reb)) this.oppositionWins(gov, reb);
    }
  },
  oppositionWins(c, x) {
    const was = Regime.of(c), p = G.pol[c], px = G.pol[x];
    for (const h of M.playable) if (G.ctrl[h] === x || G.ctrl[h] === c) { G.ctrl[h] = c; if (G.owner[h] === x) G.owner[h] = c; }
    for (const u of G.units) if (u.c === x) u.c = c;
    G.wars = G.wars.filter(w => !(w.a === x || w.b === x));
    { const so = G.so[c], k = so && so.civil && so.civil.k; if (so) { so.civil = so.rift = null; so.cwTrig = 0; if (k != null) { grp(c, k, RIFTV.share.group); stab(c, RIFTV.share.stability); } } }   // those who rose have their government now
    const lead = px && px.parties[0]; if (lead) { let y = p.parties.find(z => z.n === lead.n); if (!y) { y = { n: lead.n, f: lead.f, s: 30, ln: px.leader.n }; p.parties.unshift(y); } p.parties.forEach(z => z.g = 0); y.g = 1; p.lead = p.parties.indexOf(y); p.leader = { t: p.leader.t, n: y.ln || px.leader.n }; Pol.normalise(c); }
    const to = REGIMES[was].gov === 'dem' ? (G.so[c].grp[0] > 0 ? 'junta' : 'onepartyR') : 'democracy';
    rebuildIndex(); dirtyMap = true;
    Regime.set(c, to, 'the opposition won the civil war');
  },
};

(function () {
  onDay(26, () => { if (G.so) Society2.monthly(); });
})();

// the player can back a side in someone else's civil war
function civilSides(c) {
  const w = G.wars.find(x => (x.civil || x.rebel) && (x.a === c || x.b === c)); if (!w) return null;
  const reb = M.countries[w.a].dyn ? w.a : w.b; return { reb, gov: reb === w.a ? w.b : w.a };
}
Object.assign(OPX, {
  volunteers: {
    label: o => `Volunteers to ${cname(o.t)}`,
    run(o) { if (!G.ec[o.t] || !findWar(o.t, o.foe)) return Ops.say(o, 'The volunteers turned back: the war is over', 'info'); const h = M.countries[o.t].cap; const at = G.ctrl[h] === o.t ? h : M.playable.find(x => G.ctrl[x] === o.t); if (at == null) return; addUnit(o.t, 'infantry', at, { men: DEEDV.volunteers.men, org: 0.9, exp: 0.3 }); Pol.addRel(o.c, o.t, DEEDV.volunteers.friend); Pol.addRel(o.c, o.foe, DEEDV.volunteers.relations); World2.addGrudge(o.foe, o.c, 20); dirtyMap = true; Ops.say(o, `Our volunteers have joined ${cname(o.t)}`, 'good', at); },
  },
});
