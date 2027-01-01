/* Europe 2026: how a state falls apart, and how it ends (5.20).
   Rift: while stability is low the angriest group of people organises against the government, month by month and in plain sight. At 100 it takes up arms, where it is at home
     G.so[c].rift = { k: the group, v: 0 to 100, up: what the last month added, h: the middle of its home, said: the last stage that was told }
   Truce: a rising that nobody fights any more ends. Nobody there is armed: the police comes back. Two sides that want the same state share it. A people of its own, or land that nobody can reach, becomes a state
     war.mv: the day when this war last moved, war.sig: what it looked like then
   Values: rules.json, society.rift and society.truce. The way back for lenders after a bankruptcy is in home.js (Rating.back, Rating.cap) */
'use strict';

let RIFTV, TRUCEV, RIFTOF;
fromData(({ rules: { society: S } }) => { ({ rift: RIFTV, truce: TRUCEV } = S); RIFTOF = S.rift.names; });

const Rift = {
  of: c => (G.so[c] && G.so[c].rift) || null,
  name: k => RIFTOF[k],
  angriest(c, now) { const g = G.so[c].grp; let b = 0; for (let k = 1; k < 8; k++) if (g[k] < g[b]) b = k; return now != null && g[now] < 0 && g[now] - g[b] < RIFTV.stays ? now : b; },   // it does not change its leaders for a few points
  // what a month adds: [organising, calming]
  step(c, k = this.angriest(c, this.of(c) && this.of(c).k)) {
    const so = G.so[c], V = RIFTV, p = G.pol[c], need = Math.max(0, V.calm - so.stab) / V.calm, anger = Math.max(0, -so.grp[k]) / V.anger;
    const up = V.grow * need * Math.min(V.angerMost, anger) * (p.gov === 'dem' && !p.susp ? V.votes : 1) * (so.ohal > 0 ? V.emergency : 1) * ((so.cwTrig || 0) > G.day ? V.spark : 1);
    return up - (need ? 0 : V.fade + (so.stab - V.calm) * V.fadeMore);
  },
  month(c) {
    const so = G.so[c], C = M.countries[c]; if (so.civil || C.kind === 'rebel' || C.kind === 'civil' || G.day < 90) return; const was = so.rift, k = this.angriest(c, was && was.k), d = this.step(c, k), v = Math.min(100, (was ? was.v : 0) + d); if (v <= 0) { if (was && was.said && c === G.player) UI.notify(`${this.name(was.k)} trust us again. Nobody prepares a rising any more`, 'good'); so.rift = null; return; }
    const r = so.rift = { k, v, up: d, h: was && was.k === k ? was.h : -1, said: was ? was.said || 0 : 0 }; if (r.h < 0 || G.ctrl[r.h] !== c) r.h = this.home(c, k);
    if (v < RIFTV.stages[0] - 15) r.said = 0; const st = RIFTV.stages.filter(x => v >= x).length; if (st > r.said) { r.said = st; this.say(c, st); }
    if (c !== G.player && v >= RIFTV.stages[0] && rnd() < RIFTV.concede[G.pol[c].gov] * (d > 0 ? 1 : 0)) { this.share(c); logMsg(`${cname(c)}: the government brings the opposition in before it comes to a fight`, 'info', r.h); return; }
    if (v >= 100) Soc.civilWar(c);
  },
  say(c, st) {
    const r = this.of(c), at = atPlace(r.h), us = c === G.player; if (us) return;   // ours has its card (danger.js)
    News.tell('uprising', [c], st < 2 ? `${this.name(r.k)} in ${cname(c)} organise against the government, most of all ${at}` : `${cname(c)} is close to a civil war: ${lowFirst(this.name(r.k))} collect weapons ${at}`, r.h, { quiet: true });
  },
  months(c) { const r = this.of(c); return r && r.up > 0.3 ? Math.max(1, Math.ceil((100 - r.v) / r.up)) : null; },
  // how much of this group lives in a hex, 0 to 40: workers and townspeople in the cities, farmers on the land, minorities where they are at home, soldiers along the border
  live(c, k, h, nat) {
    const full = Math.min(1, G.pop[h] / RIFTV.city); if (k === 7) return M.cul1[h] !== nat ? 40 : 0; if (k === 2 || k === 6 || k === 1) return 40 * full; if (k === 3 || k === 4) return 40 * (1 - full);
    return 20;
  },
  score(c, k, nat) { const cap = M.countries[c].cap; return h => G.unrest[h] + this.live(c, k, h, nat) + Math.min(40, hexDist(h, cap) * STEP * 0.8); },
  home(c, k) { const f = this.score(c, k, natCul(c)), cap = M.countries[c].cap; let b = -1, bs = -1; for (const h of M.playable) if (G.ctrl[h] === c && G.owner[h] === c && h !== cap) { const s = f(h); if (s > bs) { bs = s; b = h; } } return b < 0 ? cap : b; },
  // the land that rises: from the home of the group outwards, always the angriest hex next to it, and never the seat of government
  land(c, k, from, n) {
    const f = this.score(c, k, natCul(c)), cap = M.countries[c].cap, seen = new Set([from]), edge = [from], out = [];
    while (edge.length && out.length < n) { let i = 0, bs = -1; for (let q = 0; q < edge.length; q++) { const s = f(edge[q]); if (s > bs) { bs = s; i = q; } } const h = edge.splice(i, 1)[0]; out.push(h); for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && !seen.has(j) && G.ctrl[j] === c && j !== cap) { seen.add(j); edge.push(j); } } }
    return out;
  },
  // more people join while the state is weak: open land next to the rising, where unrest is high and no brigade stands
  spread(w, gov, reb) {
    const so = G.so[gov]; if (G.day - w.start > RIFTV.spread.days || so.stab > RIFTV.calm) return; const l = ctrlHexes(gov).filter(h => h !== M.countries[gov].cap && G.unrest[h] >= RIFTV.spread.unrest && !uAt(h).length && [0, 1, 2, 3, 4, 5].some(q => { const j = M.nb[h * 6 + q]; return j >= 0 && G.ctrl[j] === reb; })).sort((a, b) => G.unrest[b] - G.unrest[a]).slice(0, Math.max(1, Math.round(ctrlHexes(gov).length * RIFTV.spread.most)));
    if (!l.length) return; for (const h of l) G.ctrl[h] = reb; hexListsDirty(); dirtyMap = true; logMsg(`${hexesTxt(l.length)} ${atPlace(l[0])} join${l.length > 1 ? '' : 's'} ${cname(reb)}`, gov === G.player ? 'bad' : 'info', l[0]);
  },
  // the strongest party outside comes into the government: its people calm down, and the government is less its own
  share(c, party) {
    const p = G.pol[c], so = G.so[c], k = so.rift ? so.rift.k : this.angriest(c), V = RIFTV.share; if (p.gov === 'aut') { Regime.set(c, 'hybrid', 'the opposition gets a part of the power'); }
    let y = party && p.parties.find(x => x.n === party.n); if (party && !y) { y = { n: party.n, f: party.f, s: V.party, ln: party.ln }; p.parties.push(y); } if (!y) y = p.parties.filter(x => !x.g && x.n !== 'Others').sort((a, b) => b.s - a.s)[0]; if (y) y.g = 1; Pol.normalise(c);
    grp(c, k, V.group); stab(c, V.stability); so.rift = null; so.cwTrig = 0; return y;
  },
};

const Truce = {
  sides(w) { const reb = ['rebel', 'civil'].includes(M.countries[w.a].kind) ? w.a : w.b; return { reb, gov: reb === w.a ? w.b : w.a }; },
  armed: c => G.units.reduce((n, u) => n + (u.c === c), 0),
  // do they want a state of their own? A people that is not that of the state does, and a rising that a neighbour pays for
  apart(gov, reb) { return M.countries[reb].kind === 'rebel' && (natCul(reb) !== natCul(gov) || G.dip.allies.some(([a, b]) => b === reb || a === reb)); },
  tick() {
    if (G.day % 10) return; for (const w of [...G.wars]) {
      if (Will.counts(w) || !G.wars.includes(w)) continue; const { gov, reb } = this.sides(w); if (!G.ec[gov] || !G.ec[reb] || M.countries[reb].parent !== gov) continue;
      const sig = `${ctrlHexes(reb).length}|${Math.round((G.cs[reb].cas || 0) / 100)}`; if (sig !== w.sig) { w.sig = sig; w.mv = G.day; continue; } const quiet = G.day - w.mv, how = this.how(gov, reb, quiet, w); if (!how) continue;
      if (gov !== G.player) { if (rnd() < TRUCEV.chance) this.end(gov, reb, how); } else if (G.day - (w.asked ?? -999) >= TRUCEV.again) { w.asked = w.lastOffer = G.day; this.card(gov, reb, how, quiet); }
    }
  },
  how(gov, reb, quiet, w) {
    const reach = frontHexes(gov, [reb]).length > 0, n = this.armed(reb); if (quiet >= TRUCEV.police && reach && !n) return 'police'; if (quiet < TRUCEV.quiet) return null;
    if (!reach || this.apart(gov, reb)) return 'state'; return 'share';
  },
  end(gov, reb, how) {
    const so = G.so[gov], p = G.pol[reb], at = M.countries[reb].cap, land = ctrlHexes(reb), us = gov === G.player, lead = p && p.parties[0] ? { ...p.parties[0], ln: p.leader.n } : null;
    if (how === 'state') { logMsg(`${cname(gov)} and ${cname(reb)} stop fighting where they stand`, us ? 'bad' : 'info', at); makePeace(gov, reb, 'keep'); so.rift = null; return; }
    for (const h of land) G.unrest[h] = Math.max(0, G.unrest[h] - TRUCEV.calm); const t = how === 'police' ? `${cname(reb)} have no brigades left: the police of ${cname(gov)} comes back` : `${cname(gov)} and ${cname(reb)} agree: amnesty, and a part of the power`;
    logMsg(t, us ? 'good' : 'info', at); makePeace(gov, reb, 'white'); if (how === 'share') Rift.share(gov, lead); else { so.rift = null; so.cwTrig = 0; }
  },
  card(gov, reb, how, quiet) {
    const n = ctrlHexes(reb).length, at = M.countries[reb].cap, state = { label: 'Let them go', effect: `${hexesTxt(n)} become a state of their own.`, fn: deed('truce', 'state', reb) }, share = { label: 'Share the power', effect: `Their party joins the government. Legitimacy −${RIFTV.share.price}.`, fn: deed('truce', 'share', reb) }, fight = { label: how === 'police' ? 'Not yet' : 'Fight on', effect: '', fn: deed('truce', '', reb) };
    UI.eventCard({ kind: 'politics', title: how === 'police' ? 'The rebels have no soldiers left' : `Talks with ${cname(reb)}?`, hex: at, text: how === 'police' ? `Nobody defends the land of ${cname(reb)} any more. Our police can take over.` : `For ${monthsTxt(Math.round(quiet / 30.4))} nobody has won anything ${atPlace(at)}. ${frontHexes(gov, [reb]).length ? 'They hold, and so do we.' : 'We cannot reach them.'}`,
      options: how === 'police' ? [{ label: 'Send the police', pri: 1, effect: `${hexesTxt(n)} come back.`, fn: deed('truce', 'police', reb) }, fight] : how === 'state' ? [state, share, fight] : [share, state, fight] });
  },
};
DEED.truce = (how, reb) => { const P = G.player; if (!how || !findWar(P, reb)) return; if (how === 'share') G.pol[P].legit = Math.max(0, G.pol[P].legit - RIFTV.share.price); Truce.end(P, reb, how); dirtyMap = true; };
DEED.riftShare = () => { const P = G.player, r = Rift.of(P); if (!r) return; G.pol[P].legit = Math.max(0, G.pol[P].legit - RIFTV.share.price); const y = Rift.share(P); logMsg(`We bring ${y ? y.n : 'the opposition'} into the government, and ${lowFirst(Rift.name(r.k))} calm down`, 'good'); };
onDay(25, () => { if (G.so) for (const w of [...G.wars]) if (!Will.counts(w) && G.wars.includes(w)) { const { gov, reb } = Truce.sides(w); if (G.so[gov] && G.so[reb]) Rift.spread(w, gov, reb); } });
