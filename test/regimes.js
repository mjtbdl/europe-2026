/* Europe 2026 — regimes: democracy, constitutional monarchy, hybrid regime, personalist autocracy,
   one-party states (right and left), military junta, absolute monarchy and theocracy; total war;
   regime bonus actions; routes between regimes (constitutional change, coups, revolutions,
   restorations, democratisation, changes imposed by a war's winner). Loaded after politics2.js. */
'use strict';

const REGIMES = {
  democracy: { n: 'Democracy', gov: 'dem', d: 'Elections and coalitions, a free press. A trade deal with another democracy gives 0.6% output instead of 0.4%. War needs public support.' },
  cmonarchy: { n: 'Constitutional monarchy', gov: 'dem', d: 'A democracy with a crown above politics: steadier stability.' },
  hybrid:    { n: 'Hybrid regime', gov: 'hyb', d: 'Elections tilted toward the government. Media pressure costs half the legitimacy; rigging comes out in 15% of cases, 35% in a democracy. Democracies grow wary.' },
  autocracy: { n: 'Personalist autocracy', gov: 'aut', d: 'One leader and his circle; managed votes at most. Arrests cost 1 legitimacy instead of 3, a state of emergency half.' },
  onepartyR: { n: 'One-party state (right)', gov: 'aut', d: 'No elections; hardliners and reformers inside the party instead. Arrests cost 1 legitimacy instead of 3, a state of emergency half; a stricter conscription law costs half the stability.' },
  onepartyL: { n: 'One-party state (left)', gov: 'aut', d: 'No elections; the party plans the economy. Arrests cost 1 legitimacy instead of 3, a state of emergency half; a stricter conscription law costs half the stability.' },
  junta:     { n: 'Military junta', gov: 'aut', d: 'The army is content and war support +10 when it takes power, but legitimacy is low, rival officers plot, and a return to democracy is promised by a date.' },
  amonarchy: { n: 'Absolute monarchy', gov: 'aut', d: 'Legitimacy from tradition; a royal court instead of parties; succession can shake the country.' },
  theocracy: { n: 'Theocracy', gov: 'aut', d: 'Religious conservatives rule; urban professionals and other faiths are restless; friends among countries of the same faith.' },
};
const CROWNS = ['GBR', 'ESP', 'NLD', 'BEL', 'DNK', 'NOR', 'SWE', 'LUX', 'LIE', 'MCO', 'AND'];
// how much a restored monarchy appeals, 0..1: royal families, recent history, monarchist movements
const MONARCHIST = { ROU: 0.35, BGR: 0.3, SRB: 0.35, MNE: 0.25, GRC: 0.12, GEO: 0.25, ITA: 0.06, FRA: 0.05, PRT: 0.08, AUT: 0.05, DEU: 0.03, RUS: 0.08, ALB: 0.12, HUN: 0.08, CZE: 0.03, POL: 0.03 };
// main faith by country, for theocracies
const FAITH = { TUR: 'sunni', AZE: 'shia', ALB: 'sunni', KOS: 'sunni', BIH: 'sunni', CYN: 'sunni', POL: 'catholic', ITA: 'catholic', ESP: 'catholic', PRT: 'catholic', IRL: 'catholic', HRV: 'catholic', SVK: 'catholic', SVN: 'catholic', LTU: 'catholic', AUT: 'catholic', MLT: 'catholic', BEL: 'catholic', FRA: 'catholic', HUN: 'catholic', LUX: 'catholic', LIE: 'catholic', MCO: 'catholic', SMR: 'catholic', AND: 'catholic', VAT: 'catholic',
  RUS: 'orthodox', UKR: 'orthodox', BLR: 'orthodox', SRB: 'orthodox', MNE: 'orthodox', MKD: 'orthodox', BGR: 'orthodox', ROU: 'orthodox', MDA: 'orthodox', GRC: 'orthodox', CYP: 'orthodox', GEO: 'orthodox', ARM: 'apostolic',
  DEU: 'protestant', GBR: 'protestant', NLD: 'protestant', DNK: 'protestant', NOR: 'protestant', SWE: 'protestant', FIN: 'protestant', ISL: 'protestant', EST: 'protestant', LVA: 'protestant', CHE: 'protestant', CZE: 'secular' };

const ARMS = { step: 0.01, max: 0.5 };   // equipment that a total war adds each month to what money buys, and the most of it
const Regime = {
  ensure() {
    for (let c = 0; c < NC(); c++) {
      const p = G.pol[c]; if (!p || p.regime) continue;
      const a3 = M.countries[c].a3, kind = M.countries[c].kind;
      p.regime = kind === 'rebel' || kind === 'civil' || kind === 'breakaway' ? (p.gov === 'aut' ? 'autocracy' : 'hybrid') : p.gov === 'dem' ? (CROWNS.includes(a3) ? 'cmonarchy' : 'democracy') : p.gov === 'hyb' ? 'hybrid' : 'autocracy';
    }
  },
  of(c) { this.ensure(); return (G.pol[c] && G.pol[c].regime) || 'democracy'; },
  name(c) { const r = this.of(c); return (REGIMES[r] || REGIMES.democracy).n + (G.so[c] && G.so[c].total ? ' · total war' : ''); },
  faith(c) { return FAITH[M.countries[c].a3] || (M.countries[c].parent != null ? FAITH[M.countries[M.countries[c].parent].a3] : null) || 'secular'; },
  // change regime: gov, parties, leader title and the world's reaction
  set(c, r, why) {
    const p = G.pol[c], so = G.so[c], old = this.of(c); if (old === r || !REGIMES[r]) return;
    const R = REGIMES[r]; p.regime = r; const oldGov = p.gov; p.gov = R.gov;
    if (R.gov === 'aut') { p.next = -1; p.susp = false; }
    if (R.gov !== 'aut' && (p.next < 0 || p.next < G.day)) p.next = G.day + 365;
    const party = (n, f) => { let x = p.parties.find(y => y.n === n); if (!x) { x = { n, f, s: 35, g: 1, ln: makeName(c) }; p.parties.unshift(x); } p.parties.forEach(y => y.g = 0); x.g = 1; p.lead = p.parties.indexOf(x); Pol.normalise(c); return x; };
    if (r === 'junta') { party('Military council', 'nat'); p.leader = { t: 'Head of the military council', n: 'General ' + makeName(c).split(' ').pop() }; p.juntaUntil = G.day + 1095; grp(c, 0, 25); so.warSup = Math.min(100, so.warSup + 10); p.legit = Math.min(p.legit, 40); }
    if (r === 'onepartyR' || r === 'onepartyL') { const l = p.parties[p.lead]; const x = party(l && l.n !== 'Military council' && l.n !== 'Others' ? l.n : (r === 'onepartyL' ? "People's Party" : 'National Party'), r === 'onepartyL' ? 'left' : 'nat'); p.leader = { t: 'Party leader', n: x.ln || makeName(c) }; p.fac = { hard: 50 }; }
    if (r === 'amonarchy' || r === 'cmonarchy') { if (!p.monarch) p.monarch = { n: makeName(c).split(' ')[0], since: G.day }; if (r === 'amonarchy') { party('Royal court', 'cr'); p.leader = { t: 'King', n: `King ${p.monarch.n}` }; p.legit = Math.max(p.legit, 55); } }
    if (r === 'theocracy') { party('Council of the faithful', 'nat'); p.leader = { t: 'Supreme religious leader', n: makeName(c) }; grp(c, 4, 25); grp(c, 6, -20); grp(c, 7, -15); }
    if (r === 'democracy' || r === 'cmonarchy') { p.parties = p.parties.filter(x => !['Military council', 'Council of the faithful', 'Royal court'].includes(x.n)); if (!p.parties.length) p.parties.push({ n: 'Others', f: 'cr', s: 100, g: 1 }); p.lead = Math.max(0, Math.min(p.lead, p.parties.length - 1)); p.parties.forEach((x, i) => x.g = i === p.lead ? 1 : 0); Pol.normalise(c); if (p.leader.t !== 'President' && p.leader.t !== 'Prime Minister') p.leader = { t: 'Prime Minister', n: (p.parties[p.lead] || {}).ln || makeName(c) }; p.legit = Math.max(p.legit, 55); delete p.juntaUntil; }
    if (r === 'hybrid' && oldGov === 'aut') p.next = G.day + 365;
    // the world reacts
    if (R.gov === 'dem' && oldGov !== 'dem') demRel(c, 15);
    if (R.gov !== 'dem' && oldGov === 'dem') { demRel(c, -20); for (let k = 0; k < NC(); k++) if (k !== c && G.pol[k] && G.pol[k].gov === 'dem' && Pol.rel(k, c) < 0 && rnd() < 0.2) Pol.sanction(k, c); }
    if (r === 'theocracy') for (let k = 0; k < NC(); k++) if (k !== c && G.ec[k]) Pol.addRel(c, k, this.faith(k) === this.faith(c) ? 10 : -8);
    stab(c, R.gov === oldGov ? -3 : -8);
    const text = `${cname(c)} becomes a ${R.n.toLowerCase()}${why ? ': ' + why : ''}`;
    logMsg(text, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) UI.eventCard({ kind: 'politics', title: `A new regime: ${R.n}`, hex: M.countries[c].cap, text: `${text}. ${R.d}`, options: [{ label: 'So be it', effect: `Regime bonus actions are in Politics.`, fn: () => { } }] });
    if (typeof dirtyMap !== 'undefined') dirtyMap = true;
  },
  // which constitutional changes are on the table, and how likely they are to pass
  routes(c) {
    const r = this.of(c), p = G.pol[c], so = G.so[c]; const out = [];
    const mon = MONARCHIST[M.countries[c].a3] ?? 0.02;
    const add = (to, chance, d) => out.push({ to, chance: Math.max(0.03, Math.min(0.92, chance)), d });
    const rel = so.grp[4] / 100, nat = so.grp[5] / 100, urb = so.grp[6] / 100, army = so.grp[0] / 100;
    if (r === 'democracy' || r === 'cmonarchy') {
      add('hybrid', 0.25 + (p.legit - 50) / 100 + nat * 0.3 - urb * 0.3, 'Pack the courts and the media; elections stay but are tilted. Democracies cool sharply.');
      if (r === 'democracy') add('cmonarchy', mon * 1.6 + rel * 0.2 + nat * 0.1, `Restore a crown above politics. Monarchist feeling here: ${Math.round(mon * 100)} of 100.`);
      if (r === 'cmonarchy') add('democracy', 0.3 + urb * 0.3 - rel * 0.2, 'Become a republic.');
    }
    if (r === 'hybrid') {
      add('democracy', 0.35 + urb * 0.4 - nat * 0.2 + (p.legit - 50) / 150, 'Free the courts and the media; real elections.');
      add('onepartyR', 0.2 + nat * 0.3 + army * 0.2 - urb * 0.3, 'Ban the opposition: a one-party state of the right.');
      add('onepartyL', 0.12 + so.grp[2] / 300 - so.grp[1] / 300, 'Ban the opposition and plan the economy: a one-party state of the left.');
      add('autocracy', 0.2 + army * 0.2 + (p.legit - 50) / 150, 'Rule by one leader and his circle.');
    }
    if (REGIMES[r].gov === 'aut') {
      add('hybrid', 0.3 + urb * 0.3, 'Allow managed elections.');
      add('democracy', 0.15 + urb * 0.4 - army * 0.2, 'A full transition to democracy. Risky for stability.');
    }
    if (r !== 'theocracy' && this.faith(c) !== 'secular' && this.faith(c) !== 'protestant') add('theocracy', -0.05 + rel * 0.6 - urb * 0.3, 'Rule by religious law. Only works where religious conservatives are strong and happy.');
    if (r !== 'amonarchy' && r !== 'cmonarchy') add('amonarchy', mon * 0.9 + rel * 0.15 + army * 0.1 - urb * 0.25, `Restore a king with real power. Monarchist feeling here: ${Math.round(mon * 100)} of 100.`);
    if (r === 'amonarchy') add('cmonarchy', 0.4 + urb * 0.3, 'Hand power to parliament; the king stays.');
    if (r === 'junta') add('democracy', 0.5 - army * 0.2, 'Hand power back to civilians.');
    return out;
  },
  start(c, to) {
    const rt = this.routes(c).find(x => x.to === to); if (!rt) return { ok: false, why: 'Not possible now' };
    if (Ops.find(o => o.k === 'regime' && o.c === c)) return { ok: false, why: 'A constitutional change is already under way' };
    const cd = Ops.cool('regime:' + c); if (cd) return { ok: false, why: `The last attempt failed. Try again in ${daysTxt(cd)}` };
    Ops.start({ k: 'regime', c, t: c, to, ch: rt.chance, days: REGIMES[this.of(c)].gov === 'dem' ? 120 : 60 });
    return { ok: true, rt };
  },
  // bonus actions of each regime
  acts(c) { const r = this.of(c); return Object.keys(REGACT).filter(k => REGACT[k].r.includes(r)); },
  canAct(c, k) { const A = REGACT[k]; if (!A || !A.r.includes(this.of(c))) return { ok: false, why: 'Not under this regime' }; const cd = Ops.cool(`reg:${k}:${c}`); return cd ? { ok: false, why: `Possible again in ${daysTxt(cd)}` } : { ok: true }; },
  act(c, k) { const ok = this.canAct(c, k); if (!ok.ok) return ok; Ops.setCool(`reg:${k}:${c}`, REGACT[k].cool); REGACT[k].fn(c); return { ok: true }; },
  // total war: any regime, cheap for juntas and one-party states, a democracy needs high war support
  totalWar(c, on) {
    const so = G.so[c], r = this.of(c);
    if (on) { const need = REGIMES[r].gov === 'dem' ? 75 : REGIMES[r].gov === 'hyb' ? 55 : 30; if (!enemiesOf(c).length) return { ok: false, why: 'Only while at war' }; if (so.warSup < need) return { ok: false, why: `War support must be ${need} or more (now ${Math.round(so.warSup)})` }; so.total = true; if (REGIMES[r].gov === 'dem') G.pol[c].legit -= 5; return { ok: true }; }
    so.total = false; return { ok: true };
  },
  monthly() {
    this.ensure(); const P = G.player;
    for (let c = 0; c < NC(); c++) {
      const p = G.pol[c], so = G.so[c], e = G.ec[c]; if (!p || !so || !e) continue;
      const r = this.of(c);
      if (r === 'cmonarchy' && so.stab < 68) so.stab += 0.15;
      if (r === 'democracy' && rnd() < 0.2) for (let k = 0; k < NC(); k++) if (k !== c && G.pol[k] && G.pol[k].gov === 'dem' && rnd() < 0.15) Pol.addRel(c, k, 1);
      if (r === 'hybrid' && rnd() < 0.15) demRel(c, -1);
      if (r === 'amonarchy') { p.legit = Math.max(50, p.legit); if (rnd() < 0.006) this.succession(c); }
      if (r === 'theocracy') { if (so.grp[4] < 20) grp(c, 4, 1); if (rnd() < 0.2) for (let k = 0; k < NC(); k++) if (k !== c && G.ec[k] && this.faith(k) === this.faith(c) && rnd() < 0.2) Pol.addRel(c, k, 1); }
      if (r === 'junta') {
        if (so.grp[0] < 15) grp(c, 0, 1);
        p.legit = Math.max(0, p.legit - 0.4);
        if (so.grp[0] < 5 && rnd() < 0.03) this.counterCoup(c);
        if (p.juntaUntil && G.day >= p.juntaUntil) this.juntaPromise(c);
      }
      if ((r === 'onepartyR' || r === 'onepartyL') && p.fac) { p.fac.hard = Math.max(0, Math.min(100, p.fac.hard + (so.stab < 40 ? 1 : -0.5) + (enemiesOf(c).length ? 1 : 0) + (rnd() - 0.5) * 3)); }
      if (r === 'onepartyL') e.prod *= 1.0006;   // the plan: steady if unspectacular
      // total war: conscription, an arms economy, and a slow drain on growth and stability. What the arms economy gave wears off as slowly as it came
      if (so.total) {
        G.cs[c].mp += M.countries[c].pop * 0.004; e.arms = Math.min(ARMS.max, (e.arms || 0) + ARMS.step); e.equip = Math.min(Econ.equipMax(e), e.equip + ARMS.step); e.prod *= 0.997; stab(c, REGIMES[r].gov === 'aut' ? -0.2 : -0.5);
        if (!enemiesOf(c).length) { so.total = false; if (c === P) UI.notify('The war is over: total war ends', 'info'); }
      } else if (e.arms) e.arms = Math.max(0, +(e.arms - ARMS.step).toFixed(4));
      // AI: transitions that arise from politics
      if (c !== P && !M.countries[c].dyn) this.aiDrift(c);
      // revolutions: mass anger against a regime without free elections
      if (REGIMES[r].gov !== 'dem' && so.stab < 22 && so.grp[6] < -35 && rnd() < 0.04) this.revolution(c);
    }
  },
  aiDrift(c) {
    const p = G.pol[c], so = G.so[c], r = this.of(c);
    if ((r === 'democracy') && Parties.radical(c) === 'right' && Parties.majority(c) && so.stab < 45 && rnd() < 0.006) this.set(c, 'hybrid', 'the governing majority reshapes the courts and the media');
    if (r === 'hybrid' && Pol.fam(c) === 'nat' && so.grp[6] < -20 && p.legit > 55 && rnd() < 0.002) this.set(c, 'onepartyR', 'the opposition is banned');
    if (r === 'hybrid' && so.grp[6] > 20 && p.legit < 40 && rnd() < 0.004) this.set(c, 'democracy', 'mass protests force free elections');
    const mon = MONARCHIST[M.countries[c].a3] || 0;
    if (mon && (r === 'democracy' || r === 'hybrid') && Parties.crisis(c) > 1.5 && (Pol.fam(c) === 'nat' || Pol.fam(c) === 'cr') && rnd() < mon * 0.01) this.set(c, 'cmonarchy', 'a referendum restores the monarchy');
  },
  succession(c) {
    const p = G.pol[c]; const heir = makeName(c).split(' ')[0]; const good = rnd() < 0.6;
    p.monarch = { n: heir, since: G.day }; p.leader = { t: p.regime === 'amonarchy' ? 'King' : p.leader.t, n: p.regime === 'amonarchy' ? `King ${heir}` : p.leader.n };
    stab(c, good ? 2 : -8);
    logMsg(`The king of ${cname(c)} dies; ${heir} succeeds him${good ? '' : ' amid a dispute over the throne'}`, c === G.player ? (good ? 'info' : 'bad') : 'info', M.countries[c].cap);
    if (c === G.player) UI.eventCard({ kind: 'politics', title: 'The king is dead', text: `${heir} takes the throne${good ? ' smoothly' : ', but a cousin disputes the succession'}.`, options: [{ label: good ? 'Long live the king' : 'Back the heir', effect: good ? 'Stability +2.' : 'Stability −8; it settles in time.', fn: () => { } }] });
  },
  counterCoup(c) {
    const p = G.pol[c]; const ok = rnd() < 0.5;
    if (ok) { p.leader = { t: 'Head of the military council', n: 'General ' + makeName(c).split(' ').pop() }; stab(c, -6); grp(c, 0, 15); p.juntaUntil = G.day + 1095; }
    logMsg(ok ? `Rival officers take over ${cname(c)}'s military council` : `A plot by rival officers in ${cname(c)} is crushed`, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) UI.eventCard({ kind: 'bad', title: ok ? 'Rival officers take over' : 'A plot is crushed', text: ok ? 'A group of colonels has pushed aside the council. You still lead the state, under new generals.' : 'Loyal units arrested the plotters before dawn.', options: [{ label: 'Continue', effect: ok ? 'Stability −6; the army is pleased.' : 'Nothing changes.', fn: () => { } }] });
  },
  juntaPromise(c) {
    const p = G.pol[c];
    if (c !== G.player) { if (rnd() < 0.5) this.set(c, 'democracy', 'the generals keep their promise and hold elections'); else { p.juntaUntil = G.day + 730; p.legit -= 15; logMsg(`${cname(c)}'s generals postpone the promised elections`, 'info'); } return; }
    p.juntaUntil = G.day + 3650;
    UI.eventCard({ kind: 'politics', title: 'The promised elections', hex: M.countries[c].cap, text: 'Three years ago the generals promised to hand power back. The date has come.',
      options: [{ label: 'Hold elections', effect: 'Back to democracy. Democracies warm to us.', fn: () => this.set(c, 'democracy', 'the generals keep their promise') },
        { label: 'Postpone them', effect: 'Legitimacy −15, urban professionals −10. The army stays in charge.', fn: () => { p.legit -= 15; grp(c, 6, -10); p.juntaUntil = G.day + 730; } }] });
  },
  revolution(c) {
    const so = G.so[c]; const to = so.grp[4] > so.grp[6] + 30 && this.faith(c) !== 'secular' && rnd() < 0.4 ? 'theocracy' : 'democracy';
    if (c === G.player) {
      UI.eventCard({ kind: 'bad', title: 'Revolution in the streets', hex: M.countries[c].cap, text: `Hundreds of thousands fill the squares and the police are wavering. The crowds want ${to === 'democracy' ? 'free elections' : 'a government of the faith'}.`,
        options: [{ label: 'Give in', effect: `Regime change: ${REGIMES[to].n.toLowerCase()}. Stability recovers over time.`, fn: () => { this.set(c, to, 'a revolution'); stab(c, 15); } },
          { label: 'Send in the army', effect: 'Half the time it works, at a terrible price in legitimacy. Otherwise the army splits.', fn: () => { if (rnd() < 0.5) { G.pol[c].legit -= 25; stab(c, 10); demRel(c, -20); } else { stab(c, -10); if (typeof Soc !== 'undefined') Soc.civilWar(c); } } }] });
      return;
    }
    this.set(c, to, 'a revolution');
  },
};

const REGACT = {
  martial:  { r: ['junta'], n: 'Martial law', d: 'Unrest −20 everywhere at once, fading within four months; urban professionals −10, legitimacy −5.', cool: 240, fn(c) { for (const h of M.playable) if (G.owner[h] === c) G.unrest[h] = Math.max(0, G.unrest[h] - 20); grp(c, 6, -10); G.pol[c].legit -= 5; } },
  purge:    { r: ['onepartyR', 'onepartyL', 'autocracy'], n: 'Purge the disloyal', d: 'Armed forces loyalty restored and coups unlikely for a while; brigades lose 10% organisation; urban professionals −8.', cool: 365, fn(c) { if (G.so[c].grp[0] < 0) grp(c, 0, -G.so[c].grp[0] + 5); for (const u of G.units) if (u.c === c) u.org *= 0.9; grp(c, 6, -8); if (G.pol[c].fac) G.pol[c].fac.hard = Math.min(100, G.pol[c].fac.hard + 15); } },
  plan:     { r: ['onepartyL'], n: 'Five-year plan', d: 'Costs 0.5% of GDP; output +1.5% over time, workers +6; business −10.', cool: 730, fn(c) { spend(c, 0.005); G.ec[c].prod *= 1.015; grp(c, 2, 6); grp(c, 1, -10); } },
  decree:   { r: ['theocracy'], n: 'Religious decree', d: 'Religious conservatives +10, stability +3; urban professionals −8, minorities −6.', cool: 240, fn(c) { grp(c, 4, 10); stab(c, 3); grp(c, 6, -8); grp(c, 7, -6); } },
  royal:    { r: ['cmonarchy', 'amonarchy'], n: 'Royal mediation', d: 'The crown calms the country: stability +5, legitimacy +4, relations +5 with other monarchies.', cool: 365, fn(c) { stab(c, 5); G.pol[c].legit += 4; for (let k = 0; k < NC(); k++) if (k !== c && G.pol[k] && (G.pol[k].regime === 'cmonarchy' || G.pol[k].regime === 'amonarchy')) Pol.addRel(c, k, 5); } },
  managed:  { r: ['hybrid', 'autocracy'], n: 'Managed patriotism', d: 'State media rally the country: stability +4, nationalists +6; democracies −3.', cool: 300, fn(c) { stab(c, 4); grp(c, 5, 6); demRel(c, -3); } },
};

OPX.regime = {
  label: o => `Constitutional change: ${REGIMES[o.to].n.toLowerCase()}`,
  run(o) {
    const us = o.c === G.player && Res.snap(), say = (t, bad) => us && Slow.put({ d: G.day, t, main: 't:regime', l: Res.diff(us, Res.snap()).filter(x => ['t:regime', 'stab', 'legit'].includes(x.k)), go: ['society', 'Regime'], note: `The chance was ${Math.round(o.ch * 100)}%.${bad ? ' You can try again in a year.' : ''}`, bad }, 'Constitution');
    if (rnd() < o.ch) { Regime.set(o.c, o.to, us ? 'our constitutional change passed' : 'a constitutional change'); say('The constitution is changed'); return; }
    stab(o.c, -8); G.pol[o.c].legit -= 10; Ops.setCool('regime:' + o.c, 365); say('The new constitution failed', true);
    if (o.c === G.player) UI.eventCard({ kind: 'bad', title: 'The constitutional change failed', text: `Parliament, the courts or the street blocked the change to a ${REGIMES[o.to].n.toLowerCase()}.`, options: [{ label: 'For now', effect: 'Stability −8, legitimacy −10. You can try again in a year.', fn: () => { } }] });
  },
};

(function () {
  // a successful coup brings a junta
  const coup = Soc.coup.bind(Soc);
  Soc.coup = function (c, foreign) {
    const before = G.pol[c].gov; coup(c, foreign);
    if (G.pol[c].leader && G.pol[c].leader.n === 'Military council') { G.pol[c].regime = null; G.pol[c].parties = G.pol[c].parties.filter(x => x.n !== 'Military council'); G.pol[c].gov = before; Regime.set(c, 'junta', 'a military coup'); }
  };
  // democracies need public support for war
  const decl = Pol.declare.bind(Pol);
  Pol.declare = function (a, b, opts) {
    const r = Regime.of(a), us = a === G.player || b === G.player; if (us) Will.pre = Will.home();   // for the card at the end of the war: before the price of the declaration
    if (REGIMES[r].gov === 'dem' && G.so[a] && G.so[a].warSup < 40) { G.pol[a].legit -= 8; stab(a, -4); }
    try { return decl(a, b, opts); } finally { if (us) Will.pre = null; }
  };
  const mon = Pol.monthly.bind(Pol);
  Pol.monthly = function () { mon(); };
  onDay(14, () => { if (G.pol) Regime.monthly(); });
})();
