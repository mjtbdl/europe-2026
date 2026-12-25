/* Europe 2026 — a livelier world: flashpoints that heat up and cool down, grudges, coalitions against
   aggressors, opportunists who pile on a losing country, AI spy operations, stirring trouble between
   others, public opinion, reasons behind relations, national ambitions, a power ranking and the
   player's aim for the game. Loaded after claims.js. */
'use strict';

/* ---------------------------------------------------------------- flashpoints */
const FLASH = [
  ['SRB', 'KOS', 50, 'Kosovo', ['Serbian and Kosovo police face off at a crossing in the north', 'Kosovo special police raid a Serb-run office in Mitrovica', 'Serbia moves troops closer to the Kosovo line']],
  ['AZE', 'ARM', 55, 'the Armenian border', ['Shots fired across the Armenia–Azerbaijan border near Syunik', 'Azerbaijan demands the Zangezur corridor again', 'Drones spotted over Armenian border villages']],
  ['GEO', 'ABK', 35, 'Abkhazia', ['Georgian police detain people crossing from Abkhazia', 'Abkhaz forces move the boundary fences again']],
  ['GEO', 'SOS', 35, 'South Ossetia', ['South Ossetian guards push the boundary line deeper into Georgia', 'A Georgian farmer is detained at the South Ossetian line']],
  ['MDA', 'PMR', 30, 'Transnistria', ['Transnistria blocks Moldovan officials at the Dniester bridges', 'Moldova cuts customs privileges for Transnistrian firms']],
  ['GRC', 'TUR', 28, 'the Aegean', ['Greek and Turkish jets dogfight over the Aegean', 'A Turkish survey ship sails into waters Greece claims', 'Coast guards clash near a disputed islet']],
  ['CYP', 'CYN', 25, 'Cyprus', ['Troops face off in the Cyprus buffer zone', 'Northern Cyprus opens a new crossing without asking the UN']],
  ['RUS', 'EST', 25, 'the Narva border', ['Russian jets breach Estonian airspace', 'Russia removes buoys marking the Narva river border']],
  ['RUS', 'LVA', 22, 'the Latvian border', ['Russian drones crash inside Latvia', 'Latvia expels Russian diplomats over sabotage plots']],
  ['RUS', 'LTU', 25, 'the Kaliningrad transit', ['Lithuania tightens checks on Kaliningrad transit trains', 'Russia jams GPS over Lithuania for days']],
  ['RUS', 'FIN', 15, 'the Finnish border', ['Russia pushes migrants toward the closed Finnish border', 'Finland reports a Russian ship dragging its anchor over a cable']],
  ['RUS', 'GEO', 18, 'the Caucasus', ['Russia hands out passports in Georgian border villages', 'Georgia accuses Russia of moving the South Ossetian line']],
  ['BLR', 'POL', 22, 'the Belarusian border', ['Belarus pushes migrants at the Polish fence', 'Balloons from Belarus close Vilnius and Białystok airports']],
  ['BLR', 'LTU', 20, 'the Belarusian border', ['Smugglers\' balloons from Belarus close Vilnius airport again', 'Lithuania closes its border crossings with Belarus']],
  ['RUS', 'MDA', 15, 'Moldova', ['Russia warns Moldova over Transnistria', 'Moldova expels Russian diplomats over election meddling']],
  ['HUN', 'ROU', 8, 'Transylvania', ['A row over Hungarian-language signs in Transylvania', 'Hungarian ministers campaign openly in Székely towns']],
  ['HUN', 'SVK', 8, 'southern Slovakia', ['Slovakia protests a Hungarian passport drive in its south']],
  ['HUN', 'UKR', 12, 'Zakarpattia', ['Hungary blocks Ukraine over the rights of Hungarians in Zakarpattia']],
  ['ALB', 'SRB', 12, 'the Presevo valley', ['Albanians in the Presevo valley protest against Belgrade']],
  ['MKD', 'BGR', 10, 'the Bulgarian border', ['Bulgaria blocks North Macedonia again over history and language']],
  ['TUR', 'CYP', 15, 'the waters off Cyprus', ['Turkish warships shadow a drilling ship off Cyprus']],
  ['SRB', 'BIH', 15, 'Republika Srpska', ['Republika Srpska threatens to leave Bosnia', 'Bosnian Serb leaders boycott state institutions']],
  ['UKR', 'BLR', 15, 'the northern border', ['Belarusian troops exercise near the Ukrainian border']],
];

/* ---------------------------------------------------------------- national ambitions */
// k: kind of ambition; t: target countries; r: [country, region] pairs; text for the player
const AMB = {
  RUS: { k: 'restore', t: ['UKR', 'MDA', 'GEO', 'EST', 'LVA', 'LTU'], text: 'Restore Russia\'s sphere: Ukraine, Moldova, Georgia and the Baltics allied with Moscow, ruled by friends, or beaten.' },
  TUR: { k: 'dominate', t: ['CYP', 'GRC', 'ARM'], text: 'Be the regional power: Cyprus, Greece and Armenia allied with us, ruled by friends, or beaten.' },
  HUN: { k: 'kin', t: ['ROU', 'SVK', 'SRB', 'UKR'], text: 'Unite the Hungarian nation: bring the Hungarians of Romania, Slovakia, Serbia and Ukraine home.' },
  SRB: { k: 'kin', t: ['KOS', 'BIH', 'MNE'], text: 'Kosovo is Serbia: bring the Serbs of Kosovo, Bosnia and Montenegro into one state.' },
  ALB: { k: 'kin', t: ['KOS', 'MKD', 'MNE', 'SRB'], text: 'Bring all Albanians into one state.' },
  AZE: { k: 'land', r: [['ARM', 'Syunik']], text: 'Open the Zangezur corridor: take Syunik and link Nakhchivan to the rest of Azerbaijan.' },
  ARM: { k: 'land', r: [['AZE', 'Yukhari Garabakh Economic Region'], ['AZE', 'Kalbajar-Lachin Economic Region']], text: 'Take back Karabakh.' },
  GEO: { k: 'take', t: ['ABK', 'SOS'], text: 'Restore Georgia\'s borders: Abkhazia and South Ossetia.' },
  CYP: { k: 'take', t: ['CYN'], text: 'Reunite Cyprus.' },
  CYN: { k: 'hold', text: 'Keep Northern Cyprus free of Greek Cypriot rule for five years, with stability of 60 or more.' },
  MDA: { k: 'take', t: ['PMR'], text: 'Bring Transnistria back.' },
  ROU: { k: 'take', t: ['MDA'], text: 'Unite with Moldova.' },
  UKR: { k: 'free', text: 'Liberate every occupied town, Crimea included.' },
  GRC: { k: 'dominate', t: ['TUR', 'CYN', 'ALB'], text: 'Hold the Aegean: Türkiye, Northern Cyprus and Albania allied with us, ruled by friends, or beaten.' },
  ITA: { k: 'dominate', t: ['ALB', 'MLT', 'SVN'], text: 'Lead the Adriatic: Albania, Malta and Slovenia in our camp.' },
  BGR: { k: 'dominate', t: ['MKD'], text: 'Bring North Macedonia into our camp.' },
  KOS: { k: 'hold', text: 'Secure Kosovo\'s independence: keep all our land for five years, with stability of 60 or more.' },
  ESP: { k: 'hold', text: 'Keep Spain whole for five years, with stability of 60 or more.' },
  BLR: { k: 'hold', text: 'Keep the regime and its borders safe for five years, with stability of 60 or more.' },
  FIN: { k: 'hold', text: 'Never again: keep every Finnish town for five years, with stability of 60 or more.' },
  POL: { k: 'bloc', text: 'Lead Central and Eastern Europe in a defence pact of eight or more.' },
  FRA: { k: 'bloc', text: 'Lead Europe: a union of eight or more around Paris.' },
  SWE: { k: 'bloc', text: 'Lead the Nordic and Baltic countries in a pact of eight or more.' },
  DEU: { k: 'economy', text: 'Stay Europe\'s engine: grow the economy by 25%.' },
  GBR: { k: 'economy', text: 'Global Britain: grow the economy by 25%.' },
  NLD: { k: 'economy', text: 'Trade with all of Europe: grow the economy by 25%.' },
};
// An aim asks for more than a country has on the first day. The start comes from the map data, so older saves know it too.
const First = {
  share(c) { let n = 0; for (const h of M.playable) if (M.controller0[h] === c) n++; return n / M.playable.length; },   // land held on the first day
  land(c) { const s = this.share(c); return s > 0.15 ? s + 0.1 : 0.25; },                                                 // land to hold for the aim: whoever began big needs 10 points more
  top(c) { const g = k => (M.countries[k].w || { gdp: 0 }).gdp; if (c >= M.baseCount) return false; for (let k = 0; k < M.baseCount; k++) if (k !== c && g(k) >= g(c)) return false; return true; },   // the largest economy of the first day
  lead(c) { let b = 0; for (let k = 0; k < NC(); k++) if (k !== c && G.ec[k]) b = Math.max(b, G.ec[k].gdp); return G.ec[c] && b ? G.ec[c].gdp / b : 0; },   // our economy against the largest other one
};
const blocSize = c => Math.max(0, ...G.dip.blocs.filter(b => b.members[0] === c || b.founder === c).map(b => b.members.length));
// d: what it asks, prog: 0 to 1, now: where we stand, in words
const AIMS = {
  conquest: { n: 'Conquer', get d() { return `Hold ${Math.round(First.land(G.player) * 100)}% of all land on the map.`; }, prog: c => ctrlHexes(c).length / Math.max(1, M.playable.length) / First.land(c), now: c => `Now ${Math.round(100 * ctrlHexes(c).length / M.playable.length)}%.` },
  bloc: { n: 'Lead a bloc', d: 'Found or lead a bloc with 8 or more members.', prog: c => blocSize(c) / 8, now: c => `Now ${blocSize(c)}.` },
  economy: { n: 'Top economy', get d() { return First.top(G.player) ? 'Have an economy 1.5 times as large as the second for two years in a row.' : 'Have Europe\'s largest economy for two years in a row.'; }, prog: c => Math.min(1, (G.aim.topDays || 0) / 730), now: c => (First.top(c) ? `Now ${First.lead(c).toFixed(2)} times.` : `Now ${Math.round(Math.min(1, First.lead(c)) * 100)}% of the largest.`) + (G.aim.topDays ? ` ${G.aim.topDays} of 730 days done.` : '') },
  ambition: { n: 'National ambition', d: 'Fulfil your national ambition.', prog: c => Ambition.progress(c), now: c => `Now ${Math.floor(100 * Ambition.progress(c))}%.` },
  sandbox: { n: 'No aim', d: 'Play freely without a win condition.', prog: () => 0, now: () => '' },
};

const World2 = {
  ensure() {
    const d = G.dip;
    const fix = k => { if (d[k] && !(d[k] instanceof Int8Array)) { const a = new Int8Array(128 * 128); for (const i in d[k]) a[+i] = d[k][i]; d[k] = a; } };
    fix('gr'); fix('pub');
    if (!d.gr) d.gr = new Int8Array(128 * 128);
    if (!d.pub) { d.pub = new Int8Array(128 * 128); for (let a = 0; a < NC(); a++) for (let b = 0; b < NC(); b++) if (a !== b) d.pub[a * 128 + b] = Math.max(-100, Math.min(100, Math.round(d.rel[a * 128 + b] * 0.9))); }
    if (!d.aggr) d.aggr = {};
    if (!d.fp) {
      d.fp = [];
      for (const [a, b, heat, place, lines] of FLASH) { const x = cidx(a), y = cidx(b); if (x >= 0 && y >= 0) d.fp.push({ a: x, b: y, heat: heat + Math.round(rnd() * 10), base: heat, place, lines, last: -999 }); }
    }
    if (!G.rank) G.rank = {};
    if (!G.aim) G.aim = { k: null, topDays: 0 };
    Ambition.ensure();
  },
  grudge(a, b) { return G.dip.gr ? G.dip.gr[a * 128 + b] : 0; },
  addGrudge(a, b, v) { if (a === b || a >= 128 || b >= 128 || !G.dip.gr) return; const i = a * 128 + b; G.dip.gr[i] = Math.max(0, Math.min(100, G.dip.gr[i] + v)); },
  pub(a, b) { return G.dip.pub ? G.dip.pub[a * 128 + b] : 0; },
  addPub(a, b, v) { if (a === b || !G.dip.pub) return; const i = a * 128 + b; G.dip.pub[i] = Math.max(-100, Math.min(100, G.dip.pub[i] + v)); },
  flash(a, b) { return (G.dip.fp || []).find(f => (f.a === a && f.b === b) || (f.a === b && f.b === a)); },
  aggrAdd(c, v) { G.dip.aggr[c] = Math.min(150, (G.dip.aggr[c] || 0) + v); },

  monthly() {
    this.ensure(); const d = G.dip, P = G.player;
    // grudges fade slowly and keep relations from healing
    for (let a = 0; a < NC(); a++) for (let b = 0; b < NC(); b++) {
      const i = a * 128 + b; const g = d.gr[i]; if (!g) continue;
      if (g > 15 && rnd() < g / 140) this.relNudge(a, b, -1);
      d.gr[i] = Math.max(0, Math.floor(g * 0.985));
    }
    // public opinion follows relations, kinship and wars slowly
    for (let a = 0; a < NC(); a++) for (let b = 0; b < NC(); b++) {
      if (a === b) continue; const i = a * 128 + b;
      const tgt = d.rel[i] * 0.8 - d.gr[i] * 0.5 + (natCul(a) === natCul(b) ? 15 : 0) - (atWar(a, b) ? 40 : 0);
      d.pub[i] = Math.round(d.pub[i] + (tgt - d.pub[i]) * 0.05);
    }
    for (const c in d.aggr) d.aggr[c] = Math.max(0, d.aggr[c] * 0.97 - 0.3);
    this.flashTick();
    this.coalitions();
    this.jackals();
    this.aiSpies();
    this.ranking();
    Ambition.monthly();
    this.aimTick();
  },
  relNudge(a, b, v) { const d = G.dip; for (const i of [a * 128 + b, b * 128 + a]) d.rel[i] = Math.max(-100, Math.min(100, d.rel[i] + v)); },

  /* ------------------------------------------------ flashpoints */
  flashTick() {
    const d = G.dip, P = G.player;
    // breakaways we created are flashpoints too
    for (const f of d.frozen || []) if (!this.flash(f.p, f.b)) d.fp.push({ a: f.p, b: f.b, heat: 40, base: 35, place: cname(f.b), lines: [`Shots across the line between ${cname(f.p)} and ${cname(f.b)}`, `${cname(f.p)} blockades roads into ${cname(f.b)}`], last: -999 });
    d.fp = d.fp.filter(f => f.a < NC() && f.b < NC() && M.countries[f.a].hexes > 0 && M.countries[f.b].hexes > 0);
    for (const f of d.fp) {
      if (atWar(f.a, f.b)) { f.heat = Math.min(100, f.heat + 2); continue; }
      const rel = Pol.rel(f.a, f.b);
      // each flashpoint has a resting level; politics push it up or down, incidents add spikes
      let tgt = (f.base ?? 25) + Math.max(0, -rel - 30) * 0.3 + (this.grudge(f.a, f.b) + this.grudge(f.b, f.a)) * 0.2 + (d.tension - 50) * 0.25;
      for (const x of [f.a, f.b]) { const fam = Pol.fam(x); if (fam === 'nat') tgt += 7; if (fam === 'lib' || fam === 'green') tgt -= 4; if (G.pol[x] && G.pol[x].gov === 'aut') tgt += 4; }
      if (d.claims.some(cl => (cl.c === f.a && cl.t === f.b) || (cl.c === f.b && cl.t === f.a))) tgt += 10;
      if (Pol.allied(f.a, f.b) || Pol.nap(f.a, f.b)) tgt -= 20;
      f.heat = Math.max(0, Math.min(100, f.heat + (tgt - f.heat) * 0.08 + (rnd() * 6 - 3)));
      // incidents: more often the hotter it gets
      if (rnd() < f.heat / 300 && G.day - f.last > 50) {
        f.last = G.day; f.heat = Math.min(100, f.heat + 4);
        Pol.addRel(f.a, f.b, -3, -1); G.dip.tension = Math.min(100, G.dip.tension + (f.heat > 70 ? 0.8 : 0.2));
        const line = f.lines[Math.floor(rnd() * f.lines.length)];
        const mine = f.a === P || f.b === P;
        logMsg(`${line} (tension ${Math.round(f.heat)} of 100)`, mine ? 'bad' : 'info', M.countries[f.b].cap);
        if (mine && !Ops.cool('flash:' + f.b + ':' + f.a)) { Ops.setCool('flash:' + f.b + ':' + f.a, 110); this.flashCard(f, line); }
        else if (!mine) this.aiFlashReply(f);
      }
      if (f.heat >= 75 && !f.mob) { f.mob = true; News.tell('troops', [f.a, f.b], `${cname(f.a)} and ${cname(f.b)} mobilise troops. Reason: the dispute over ${f.place}, tension ${Math.round(f.heat)} of 100. War is close`, M.countries[f.a].cap, { k: f.a === P || f.b === P ? 'bad' : 'info' }); }
      if (f.heat < 60) f.mob = false;
    }
  },
  aiFlashReply(f) {
    // calmer governments step back, others answer in kind
    for (const x of [f.a, f.b]) { const fam = Pol.fam(x); if ((fam === 'lib' || fam === 'green' || fam === 'cl') && rnd() < 0.4) { f.heat = Math.max(0, f.heat - 8); return; } }
  },
  flashCard(f, line) {
    const P = G.player, o = f.a === P ? f.b : f.a, heat = was => Res.done(`Trouble over ${f.place}`, null, null, 'tension', { l: [{ k: 'tension', n: `Tension, ${f.place}`, from: was, to: f.heat }] });
    UI.eventCard({ kind: 'war', title: `Trouble over ${f.place}`, hex: typeof borderHex === 'function' ? borderHex(P, o) : facing(P, [o])[0] ?? homeCap(P),
      text: `${line}. Tension between us and ${cname(o)} is at ${Math.round(f.heat)} of 100.${f.heat >= 75 ? ' Both armies are on alert.' : ''}`,
      options: [
        { label: 'Answer firmly', effect: `Tension there +12; relations −8; nationalists +5. Closer to war, and to a reason for it.`, fn: () => { const was = f.heat; f.heat = Math.min(100, f.heat + 12); heat(was); Pol.addRel(P, o, -8); grp(P, 5, 5); if (f.heat >= 80 && !Pol.hasCB(P, o)) { G.dip.cb.push({ c: P, t: o, region: -1, until: G.day + 365 }); UI.notify(`The standoff gives us a reason for war on ${cname(o)} for a year`, 'info'); } } },
        { label: 'Calm things down', effect: 'Tension there −15; relations +3; nationalists −4.', fn: () => { const was = f.heat; f.heat = Math.max(0, f.heat - 15); heat(was); Pol.addRel(P, o, 3); grp(P, 5, -4); } },
      ] });
  },

  /* ------------------------------------------------ coalitions against aggressors */
  coalitions() {
    const d = G.dip, P = G.player;
    for (const B of [...d.blocs]) if (B.vs != null && (d.aggr[B.vs] || 0) < 12 && G.day - (B.made || 0) > 365) { d.blocs = d.blocs.filter(x => x !== B); logMsg(`The ${B.name} dissolves`, 'info'); }
    for (let c = 0; c < NC(); c++) {
      if ((d.aggr[c] || 0) < 45 || (G.rank[c] || 99) > 12) continue;
      let B = d.blocs.find(x => x.vs === c);
      const near = new Set(Pol.neighbours(c)); for (const n of [...near]) for (const m of Pol.neighbours(n)) near.add(m);
      const cand = [...near].filter(k => k !== c && k < NC() && G.ec[k] && M.countries[k].hexes >= 4 && !Pol.allied(k, c) && !atWar(k, c) && Pol.rel(k, c) < 10 && k !== P);
      if (!B && cand.length >= 2) {
        const founders = cand.sort((x, y) => Pol.rel(x, c) - Pol.rel(y, c)).slice(0, 2);
        B = { id: d.blocs.reduce((m, x) => Math.max(m, x.id), 0) + 1, name: `Coalition against ${cname(c)}`, kind: 'defence', members: founders, vs: c, made: G.day };
        d.blocs.push(B);
        News.tell('pact', [...founders, c], `${founders.map(cname).join(' and ')} form a ${B.name}. Reason: its wars and claims frighten its neighbours`, M.countries[founders[0]].cap, { quiet: true, s: 3, k: c === P ? 'bad' : 'info' });
        if (c === P) UI.eventCard({ kind: 'diplomacy', title: 'A coalition forms against us', hex: M.countries[founders[0]].cap, text: `Our wars and claims have frightened the neighbours. ${founders.map(cname).join(' and ')} have founded a ${B.name}. Others may join. If we attack any member, all of them will fight.`, options: [{ label: 'Let them talk', effect: 'Calm years make the coalition fall apart.', fn: () => { } }] });
        continue;
      }
      if (B) this.strike(B, c);
      if (B) for (const k of cand) if (!B.members.includes(k) && rnd() < 0.15 + (d.aggr[c] - 45) / 300) { B.members.push(k); News.tell('pact', [k, c], `${cname(k)} joins the ${B.name}: ${B.members.length} members now`, M.countries[k].cap, { to: 'log', k: c === P ? 'bad' : 'info' }); if (G.pol[k].gov === 'dem' && !Pol.sanctions(k, c) && rnd() < 0.3) Pol.sanction(k, c, `the ${B.name}`); }
    }
  },

  // a coalition that has become stronger than the aggressor does not wait for the next attack
  strike(B, c) {
    const d = G.dip, P = G.player; if (B.members.includes(P) && B.members.length < 3) return;
    const ready = B.members.filter(k => k !== P && G.ec[k] && !enemiesOf(k).length && !truceOn(k, c) && G.cs[k].exh < 40 && Pol.rel(k, c) < -20);
    let us = 0; for (const k of ready) us += Pol.power(k); const eye = ready[0] ?? B.members[0]; let them = Pol.seenPower(eye, c); for (const k of Pol.defenders(c)) them += Pol.seenPower(eye, k) * 0.4;
    if (ready.length < 2 || us < them * 1.1) { B.plan = null; return; }
    if (B.plan) {
      if (G.day < B.plan) return; B.plan = null;
      ready.sort((a, b) => Pol.power(b) - Pol.power(a)); const lead = ready.find(k => Pol.neighbours(k).includes(c)) ?? ready[0];
      d.cb.push({ c: lead, t: c, region: -1, scope: 'country', until: G.day + 30 }); Pol.declare(lead, c);
      const more = ready.filter(k => k !== lead && !atWar(k, c) && rnd() < 0.7); for (const k of more) declareWar(k, c, ''); if (more.length) Pol.joined(more, c, `the ${B.name}`);
      return;
    }
    if (rnd() < 0.04 + ((d.aggr[c] || 0) - 45) / 1000) {
      B.plan = G.day + 40 + Math.floor(rnd() * 40); News.tell('troops', [c, ready[0]], `The ${B.name} is massing troops. Reason: it is stronger than ${c === P ? 'we are' : cname(c)} now`, M.countries[ready[0]].cap, { quiet: true, k: c === P ? 'bad' : 'info' });
      if (c === P) UI.eventCard({ kind: 'war', title: 'The coalition is arming', hex: M.countries[ready[0]].cap, text: `The ${B.name} (${B.members.map(cname).join(', ')}) has become stronger than us and is moving brigades to our borders. It may attack within weeks.`, options: [{ label: 'Prepare', effect: 'Better relations with members, more allies or a stronger army can still stop it.', fn: () => { } }] });
    }
  },

  /* ------------------------------------------------ opportunists pile on a country that is losing */
  // how much k wants to fall on L, which is losing a war. 0: it does not, or it cannot
  prey(k, L) {
    const w = G.wars.filter(x => x.a === L || x.b === L).sort((x, y) => occupiedShareOf(y, L) - occupiedShareOf(x, L))[0], lost = w ? occupiedShareOf(w, L) || 0 : 0; if (!w || (lost < 0.12 && G.cs[L].exh < 65)) return 0;
    if (k === G.player || k >= NC() || atWar(k, L) || truceOn(k, L) || Pol.allied(k, L) || enemiesOf(k).length || !G.ec[k] || M.countries[k].hexes < 8 || M.countries[k].dyn || Pol.power(k) <= Pol.seenPower(k, L) * 0.25) return 0;
    return Math.max(0, -Pol.rel(k, L) * 0.4 + this.grudge(k, L) * 0.6 + (Pol.hasCB(k, L) ? 25 : 0) + (G.dip.claims.some(cl => cl.c === k && cl.t === L) ? 20 : 0) + (Ambition.targets(k).includes(L) ? 20 : 0) + lost * 60
      + (G.pol[k].gov === 'dem' ? -30 : G.pol[k].gov === 'aut' ? 8 : 0) - 30);
  },
  jackals() {
    for (const L of new Set(G.wars.flatMap(w => [w.a, w.b]))) for (const k of Pol.neighbours(L)) {
      if (G.aiPlan && G.aiPlan[k]) continue; const want = this.prey(k, L);
      if (want > 0 && rnd() < Math.min(0.08, want / 600)) return AI.plan(k, L, 20 + Math.floor(rnd() * 20), true);
    }
  },

  /* ------------------------------------------------ AI spies and schemes */
  aiSpies() {
    const d = G.dip, P = G.player;
    for (let c = 0; c < NC(); c++) {
      if (c === P || !G.ec[c] || M.countries[c].dyn || M.countries[c].hexes < 6) continue;
      const s = d.spy[c]; if (!s) continue; s.as = s.as || {};
      const n = Pol.agents(c); if (n < 1) continue;
      // targets: rivals, grudges, claims and hot flashpoints
      const score = t => -Pol.rel(c, t) + this.grudge(c, t) + (d.claims.some(cl => cl.c === c && cl.t === t) ? 25 : 0) + ((this.flash(c, t) || { heat: 0 }).heat * 0.4) + (atWar(c, t) ? 40 : 0) + (t === P ? 5 : 0);
      if (rnd() < 0.15 || !Object.keys(s.as).length) {
        const ts = []; for (let t = 0; t < NC(); t++) if (t !== c && G.ec[t] && M.countries[t].hexes > 0) ts.push(t);
        ts.sort((x, y) => score(y) - score(x));
        s.as = {}; const top = ts.slice(0, 2).filter(t => score(t) > 25);
        if (top[0] != null) s.as[top[0]] = Math.ceil(n * (top[1] != null ? 0.6 : 1));
        if (top[1] != null) s.as[top[1]] = Math.floor(n * 0.4);
      }
      if (Ops.find(o => o.k === 'spy' && o.c === c) || rnd() > 0.12) continue;
      for (const t of Object.keys(s.as).map(Number)) {
        const kind = this.aiSpyKind(c, t); if (!kind) continue;
        let arg;
        if (kind === 'sabotage' || kind === 'rebels') { const own = M.playable.filter(h => G.owner[h] === t); if (!own.length) continue; const b = kind === 'rebels' ? own.reduce((x, h) => G.unrest[h] > G.unrest[x] ? h : x, own[0]) : own.reduce((x, h) => M.out[h] > M.out[x] ? h : x, own[0]); arg = M.region[b]; }
        if (kind === 'vote') { const f = Pol.fam(c); const ps = G.pol[t].parties; let bi = ps.findIndex(x => x.f === f && !x.g); if (bi < 0) bi = ps.findIndex(x => !x.g && x.n !== 'Others'); if (bi < 0) continue; arg = bi; }
        if (kind === 'stir') { const ns = Pol.neighbours(t).filter(k => k !== c && k < NC() && G.ec[k] && !atWar(t, k)); if (!ns.length) continue; arg = ns.reduce((x, k) => Pol.rel(t, k) < Pol.rel(t, x) ? k : x, ns[0]); }
        const r = Pol.spyStart(c, t, kind, arg); if (r.ok) break;
      }
    }
  },
  aiSpyKind(c, t) {
    const d = G.dip, net = (d.spy[c].net[t] || 0), rel = Pol.rel(c, t), opts = [];
    const add = (k, w) => { if (net >= SPY_ACTS[k].net) opts.push([k, w]); };
    add('intel', (G.aiPlan && G.aiPlan[c] && G.aiPlan[c].t === t) ? 4 : 1);
    if (d.claims.some(cl => cl.c === c && cl.t === t)) add('kin', 4);
    if (rel < -30) { add('sabotage', 1.5); add('opp', G.pol[t].gov !== 'aut' ? 2 : 0.5); add('tech', 1); }
    if (rel < -45) { add('rebels', M.playable.some(h => G.owner[h] === t && G.unrest[h] > 40) ? 2.5 : 0.6); add('stir', 1.2); }
    if (rel < -20 && G.pol[t].gov !== 'aut') add('vote', 1.5);
    if (rel < -55 && G.pol[c].gov !== 'dem' && G.so[t] && G.so[t].grp[0] < -25) add('coup', 1.5);
    if (!opts.length) return null;
    let w = opts.reduce((a, o) => a + o[1], 0) * rnd(); for (const o of opts) { w -= o[1]; if (w <= 0) return o[0]; } return opts[0][0];
  },

  /* ------------------------------------------------ power ranking */
  ranking() {
    const sc = [];
    for (let c = 0; c < NC(); c++) { if (!G.ec[c] || M.countries[c].hexes <= 0) continue; const df = Pol.defenders(c); sc.push([c, Math.pow(Math.max(0.1, G.ec[c].gdp), 0.6) * 4 + Pol.power(c) * 0.08 + M.countries[c].hexes * 0.03 + (df.length ?? df.size ?? 0) * 2]); }
    sc.sort((a, b) => b[1] - a[1]);
    const old = G.rank[G.player];
    G.rank = {}; sc.forEach(([c], i) => G.rank[c] = i + 1); G.rankN = sc.length;
    G.rankScore = Object.fromEntries(sc);
    const P = G.player, nw = G.rank[P];
    if (old && nw && old !== nw && rankTier(old) !== rankTier(nw)) {
      const up = nw < old, a = Res.snap();
      if (up) { stab(P, 4); grp(P, 5, 8); G.pol[P].legit += 4; } else { stab(P, -3); grp(P, 5, -8); }
      Res.done(up ? `We are a ${RANKN[rankTier(nw)]} now` : `We fell to ${RANKN[rankTier(nw)]}`, a, Res.snap(), 't', { bad: !up, l: [{ k: 't', n: 'Rank in power', from: String(old), to: `${nw} of ${G.rankN}`, g: up ? 1 : -1 }] });
      UI.eventCard({ kind: up ? 'good' : 'bad', title: up ? `We are now a ${RANKN[rankTier(nw)]}` : `We have fallen to ${RANKN[rankTier(nw)]}`, text: `${cname(P)} ranks ${nw} of ${G.rankN} in power. ${up ? 'Other governments listen more closely, and our people are proud.' : 'Our voice abroad carries less weight.'} ${RANKB[rankTier(nw)]}`, options: [{ label: 'Understood', effect: up ? 'Stability +4, nationalists +8, legitimacy +4.' : 'Stability −3, nationalists −8.', fn: () => { } }] });
    }
    // top economy streak for the aim
    if (sc.length) G.aim.topDays = First.lead(P) >= (First.top(P) ? 1.5 : 1) ? (G.aim.topDays || 0) + 30 : 0;
  },

  /* ------------------------------------------------ the player's aim */
  aimTick() {
    const P = G.player;
    if (!G.aim.k) { if (G.day >= 3 && !G.aim.asked) { G.aim.asked = true; aimCard(); } return; }
    if (G.aim.won || G.aim.k === 'sandbox') return;
    if (AIMS[G.aim.k].prog(P) >= 1) {
      G.aim.won = G.day; Snd.play('goal');
      UI.eventCard({ kind: 'good', title: 'Victory', text: `${cname(P)} has done it: ${AIMS[G.aim.k].d.toLowerCase()} History will remember ${G.pol[P].leader.n}'s government. You can keep playing.`, options: [{ label: 'Keep playing', effect: 'Pick a new aim from the Journal if you like.', fn: () => { } }] });
    }
  },
};
const truceOn = (a, b) => typeof Peace !== 'undefined' && !!Peace.truce(a, b);
const RANKN = ['great power', 'regional power', 'middle power', 'minor power'];
const RANKB = ['Great powers get +10 on every deal they propose, but not on alliances, and +5 stability while it lasts.', 'Regional powers get +5 on every deal they propose.', 'Middle powers get no bonus.', 'Minor powers get no bonus, but are seldom seen as a threat.'];
function rankTier(r) { return r <= 4 ? 0 : r <= 12 ? 1 : r <= 25 ? 2 : 3; }
function aimCard() {
  const P = G.player;
  UI.eventCard({ kind: 'story', title: 'What is our aim?', text: `Every government needs a goal for the long run. Our national ambition: ${Ambition.text(P)} You can change this later in the Journal.`,
    options: Object.keys(AIMS).map(k => { const A = AIMS[k], done = A.prog(P) >= 1; return { label: A.n, effect: done ? 'Already true. Choose another aim.' : `${A.d} ${A.now(P)}`.trim(), off: done, fn: () => { if (done) return UI.notify('This is already true. Choose another aim in the Journal', 'info'); G.aim.k = k; G.aim.since = G.day; } }; }) });
}

/* ---------------------------------------------------------------- ambitions */
const Ambition = {
  setup(c) {
    const def = AMB[M.countries[c].a3];
    if (def) return { k: def.k, t: (def.t || []).map(cidx).filter(x => x >= 0), rr: (def.r || []).map(([a3, n]) => M.regions.findIndex(r => r.n === n && M.countries[r.c] && M.countries[r.c].a3 === a3)).filter(x => x >= 0), text: def.text, gdp0: G.ec[c] ? G.ec[c].gdp : 1, n0: M.playable.filter(h => G.owner[h] === c).length };
    // others: our people next door, or simply a richer country
    const kin = Pol.neighbours(c).filter(t => t < NC() && Pol.kinRegions(c, t).some(k => k.share >= 45 && k.hexes >= 3));
    if (kin.length && !M.countries[c].dyn) return { k: 'kin', t: kin, rr: [], text: `Bring our people in ${kin.map(cname).join(' and ')} home.`, gdp0: G.ec[c].gdp, n0: 0 };
    return { k: 'economy', t: [], rr: [], text: 'Grow the economy by 25%.', gdp0: G.ec[c] ? G.ec[c].gdp : 1, n0: 0 };
  },
  ensure() { if (!G.amb) G.amb = {}; for (let c = 0; c < NC(); c++) if (!G.amb[c] && G.ec[c] && !M.countries[c].dyn) G.amb[c] = this.setup(c); },
  targets(c) { const a = G.amb && G.amb[c]; if (!a) return []; const t = new Set(a.t); for (const r of a.rr) t.add(M.regions[r].c); return [...t]; },
  text(c) { const a = G.amb && G.amb[c]; return a ? a.text : 'Keep the country safe and growing.'; },
  beaten(c, t) { let n = 0, lost = 0; for (const h of M.playable) if (M.country[h] === t) { n++; if (G.owner[h] === c) lost++; } return n ? lost / n : 0; },
  inCamp(c, t) { return Pol.allied(c, t) || (G.client && G.client[t] === c) || this.beaten(c, t) >= 0.2 || (t < NC() && M.countries[t].hexes <= 0 && M.playable.some(h => M.country[h] === t && G.owner[h] === c)); },
  // how far along the ambition is, 0..1 (worked out at most once a day per country)
  progress(c) { const m = (this._m = this._m && this._m.day === G.day && this._m.g === G ? this._m : { day: G.day, g: G, v: {} }); if (m.v[c] == null) m.v[c] = this.calc(c); return m.v[c]; },
  calc(c) {
    const a = G.amb && G.amb[c]; if (!a || !G.ec[c]) return 0;
    switch (a.k) {
      case 'bloc': return Math.min(1, AIMS.bloc.prog(c));
      case 'economy': return Math.max(0, Math.min(1, (G.ec[c].gdp / Math.max(0.1, a.gdp0) - 1) / 0.25));
      case 'hold': return Math.min(1, (a.days || 0) / 1825);
      case 'land': { let n = 0, have = 0; for (const h of M.playable) if (a.rr.includes(M.region[h])) { n++; if (G.owner[h] === c) have++; } return n ? have / n : 0; }
      case 'take': { let n = 0, have = 0; for (const h of M.playable) if (a.t.includes(M.country[h])) { n++; if (G.owner[h] === c) have++; } return n ? have / n : 0; }
      case 'free': { let n = 0, have = 0; for (const h of M.playable) if (M.country[h] === c && M.controller0[h] !== c) { n++; if (G.ctrl[h] === c) have++; } return n ? have / n : 1; }
      case 'dominate': case 'restore': return a.t.length ? a.t.filter(t => this.inCamp(c, t)).length / a.t.length : 0;
      case 'kin': {
        const nat = natCul(c); let abroad = 0, home = 0;
        for (const h of M.playable) { if (!a.t.includes(M.country[h]) || M.cul1[h] !== nat || M.csh[h] < 50) continue; if (G.owner[h] === c) home++; else abroad++; }
        return abroad + home ? home / (abroad + home) : 0;
      }
    }
    return 0;
  },
  // "keep our land for five years": a day counts when we hold 98% of it and stability is 60 or more. The days need not be in a row
  daily() { for (const k in G.amb || {}) { const a = G.amb[k], c = +k; if (a.k === 'hold' && !a.done && G.so[c] && G.ec[c] && G.so[c].stab >= 60 && ownHexes(c).length >= a.n0 * 0.98) a.days = (a.days || 0) + 1; } },
  monthly() {
    this.ensure(); const P = G.player;
    for (const k in G.amb) {
      const a = G.amb[k], c = +k; if (!G.ec[c] || M.countries[c].hexes <= 0) continue;
      if (c !== P && (c + Math.floor(G.day / 30)) % 6 !== 0) continue;
      if (!a.done && this.progress(c) >= 1) {
        a.done = G.day;
        if (c === P || AMB[M.countries[c].a3]) logMsg(`${cname(c)} fulfils its national ambition`, c === P ? 'good' : 'info', M.countries[c].cap);
        stab(c, 8); G.pol[c].legit += 10; grp(c, 5, 20);
        if (c === P) UI.eventCard({ kind: 'good', title: 'Our national ambition is fulfilled', text: `${a.text} It is done.`, options: [{ label: 'A great day', effect: 'Stability +8, legitimacy +10, nationalists +20.', fn: () => { } }] });
      }
      // AI: ambitions start claims on their targets now and then
      const hawk = Pol.fam(c) === 'nat' || G.pol[c].gov !== 'dem';
      if (c !== P && !a.done && hawk && (AMB[M.countries[c].a3] || Pol.fam(c) === 'nat') && ['kin', 'take', 'land', 'dominate', 'restore'].includes(a.k) && rnd() < 0.03 && !G.dip.claims.some(x => x.c === c) && M.countries[c].hexes > 25) {
        if (a.k === 'land') { const r = a.rr.find(r => M.playable.some(h => M.region[h] === r && G.owner[h] !== c)); if (r != null) { const t = G.owner[M.playable.find(h => M.region[h] === r && G.owner[h] !== c)]; if (!atWar(c, t) && !Pol.allied(c, t)) Pol.startClaim(c, t, r, true); } continue; }
        for (const t of a.t) {
          if (t >= NC() || atWar(c, t) || Pol.allied(c, t) || M.countries[t].hexes <= 0) continue;
          const kr = Pol.kinRegions(c, t); if (kr.length && kr[0].share >= 20) { Pol.startClaim(c, t, kr[0].r); break; }
          if (a.k === 'take') { Pol.startClaim(c, t, -1, true, 'country'); break; }
        }
      }
    }
    // the player's ambition: nationalists grow restless if years pass with nothing done
    const a = G.amb[P];
    if (a && !a.done && ['kin', 'take', 'land', 'free', 'restore', 'dominate'].includes(a.k) && G.day > 730 && this.progress(P) < 0.05 && !G.dip.claims.some(x => x.c === P) && !enemiesOf(P).length && rnd() < 0.1) { grp(P, 5, -2); if (rnd() < 0.3) UI.notify('Nationalists ask why the government has given up on our national ambition', 'info'); }
  },
};

// older saves: the days that the bar of a "keep our land" ambition showed stay, the text says the new rule
saveStep('ambitions', () => { for (const k in G.amb || {}) { const a = G.amb[k], c = +k; if (a.k !== 'hold') continue; if (a.days == null) a.days = ownHexes(c).length >= a.n0 * 0.98 ? Math.min(1825, G.day) : 0; const t = AMB[M.countries[c].a3]; if (t) a.text = t.text; } });

/* ---------------------------------------------------------------- stirring trouble between others */
SPY_ACTS.stir = { n: 'Stir up trouble', d: 'Turn them against their worst neighbour: border incidents, leaks and fake news. Relations between them fall and tension rises.', net: 30, cost: 0.0002 };
SPY_DAYS.stir = 50;
(function () {
  const resolve = Pol.spyResolve.bind(Pol);
  Pol.spyResolve = function (o, quiet) {
    const c = o.c, t = o.t, P = G.player;
    if (o.a === 'stir') {
      const k = o.arg; const ok = rnd() < o.ch, caught = rnd() < o.risk; let msg;
      if (ok && k != null && k < NC()) {
        Pol.addRel(t, k, -15, -5); World2.addGrudge(t, k, 10); World2.addGrudge(k, t, 6); G.dip.tension = Math.min(100, G.dip.tension + (c === G.player ? 2 : 0.3));
        const f = World2.flash(t, k); if (f) f.heat = Math.min(100, f.heat + 15);
        msg = `Our agents stirred up ${cname(t)} against ${cname(k)}: relations between them fall`;
        logMsg(`Border incidents and leaks poison relations between ${cname(t)} and ${cname(k)}`, t === P || k === P ? 'bad' : 'info');
      } else msg = `Stirring trouble in ${cname(t)} failed`;
      if (caught) { Pol.addRel(c, t, -15); if (k != null) Pol.addRel(c, k, -10); World2.addGrudge(t, c, 10); msg += `. ${cname(t)} found out who was behind it`; if (c === P) G.dip.spy[c].net[t] = 0; }
      if (c === P && !quiet) logMsg(msg, ok ? 'good' : 'bad');
      return { ok, caught, msg };
    }
    const res = resolve(o, quiet);
    if (res.caught) { World2.addGrudge(t, c, 8); World2.addPub(t, c, -6); }
    // the player learns about foreign operations against us
    if (t === P && c !== P) {
      if (res.caught) UI.eventCard({ kind: 'diplomacy', title: `We caught spies from ${cname(c)}`, hex: M.countries[P].cap,
        text: `Our counter-intelligence arrested agents of ${cname(c)} who were working on: ${SPY_ACTS[o.a] ? SPY_ACTS[o.a].n.toLowerCase() : 'an operation'}. ${res.ok ? 'They had already done some damage.' : 'We stopped them in time.'}`,
        options: [{ label: 'Expel their diplomats', effect: `Relations with ${cname(c)} −10; nationalists +4.`, fn: () => { Pol.addRel(P, c, -10); grp(P, 5, 4); } },
          { label: 'Turn them into double agents', effect: `No public row. Our network in ${cname(c)} grows by 15.`, fn: () => { const was = G.dip.spy[P].net[c] || 0; G.dip.spy[P].net[c] = Math.min(100, was + 15); Res.done(`Double agents, ${cname(c)}`, null, null, 'net', { c, l: [{ k: 'net', from: was, to: G.dip.spy[P].net[c] }] }); } }] });
      else if (res.ok && ['sabotage', 'rebels', 'opp', 'vote', 'stir', 'kin', 'coup'].includes(o.a)) {
        const who = (G.dip.spy[P].ci || 0) > 0.45 ? cname(c) : 'a foreign service';
        UI.notify(`${{ sabotage: 'Sabotage at our factories', rebels: 'Armed groups funded from abroad stir unrest', opp: 'Foreign money backs our opposition', vote: 'Someone is buying votes in our elections', stir: 'Someone feeds us lies about a neighbour', kin: 'A foreign media campaign targets our minorities', coup: 'Plotters in the army have foreign friends' }[o.a]}. Our investigators suspect ${who}.`, 'bad');
      }
    }
    return res;
  };
})();

// every operation of ours ends with a report: the numbers directly before and after
{ const run = Pol.spyResolve; Pol.spyResolve = function (o, quiet) { if (o.c !== G.player || quiet) return run.call(this, o, quiet); const was = this.spyLook(o), r = run.call(this, o, quiet); this.spyReport(o, was, r); return r; }; }

/* ---------------------------------------------------------------- hooks into wars, deals and the AI */
(function () {
  const decl = Pol.declare.bind(Pol);
  Pol.declare = function (a, b, opts) {
    const cb = Pol.hasCB(a, b);
    const us = a === G.player || b === G.player; if (us) Will.pre = Will.home();   // before all that the declaration changes
    // the public does not like a war on a country it likes
    if (G.pol[a] && G.pol[a].gov !== 'aut' && World2.pub(a, b) > 20) { G.pol[a].legit -= 8; if (G.so[a]) { stab(a, -4); G.so[a].warSup = Math.max(0, G.so[a].warSup - 10); } }
    try { decl(a, b, opts); } finally { if (us) Will.pre = null; }
    World2.ensure();
    World2.addGrudge(b, a, cb ? 25 : 40); for (const k of Pol.defenders(b)) World2.addGrudge(k, a, 10);
    World2.addPub(b, a, -40);
    World2.aggrAdd(a, cb ? 18 : 35);
    const f = World2.flash(a, b); if (f) f.heat = 100;
  };
  const peace = makePeace;
  makePeace = function (a, b, kind) {
    const w = findWar(a, b);
    const lostA = w ? occupiedShareOf(w, a) || 0 : 0, lostB = w ? occupiedShareOf(w, b) || 0 : 0;
    peace(a, b, kind);
    if (!G.dip || !G.dip.gr) return;
    if (kind !== 'white') { if (lostA > 0.02) World2.addGrudge(a, b, Math.min(60, 20 + lostA * 150)); if (lostB > 0.02) World2.addGrudge(b, a, Math.min(60, 20 + lostB * 150)); if (lostA > 0.05) World2.aggrAdd(b, 15); if (lostB > 0.05) World2.aggrAdd(a, 15); }
    const f = World2.flash(a, b); if (f) f.heat = 35;
  };
  const acc = Pol.wouldAccept.bind(Pol);
  Pol.wouldAccept = function (from, to, kind) {
    const r = acc(from, to, kind);
    if (!r.ok && (kind === 'trade' || kind === 'nap' || kind === 'alliance' || kind === 'join')) {
      const tier = rankTier(G.rank[from] || 99), bonus = tier === 0 ? 10 : tier === 1 ? 5 : 0;
      if (bonus) { const rel = Pol.rel(from, to); const need = { trade: 15, nap: 0, join: 40, alliance: 70 }[kind]; if (rel + bonus >= need && kind !== 'alliance') return { ok: true, why: '' }; }
    }
    if (r.ok && kind === 'alliance' && World2.pub(to, from) < -30) return { ok: false, why: `Their public would not accept an alliance with us (opinion ${World2.pub(to, from)})` };
    return r;
  };
  // How much a war on t is worth to c: grudges, disputes, ambitions, a weakened target. Above 0 it would plan one; null: not allowed, no
  // reason, or an army with its helpers that is more than twice as strong. Foreign armies are judged by what can be seen of them
  Pol.warWish = function (c, t) {
    const d = G.dip; if (t >= NC() || !G.ec[t] || atWar(c, t) || this.allied(c, t) || truceOn(c, t)) return null;
    const fam = this.fam(c), gov = G.pol[c].gov, rel = this.rel(c, t), f = World2.flash(c, t), heat = f ? f.heat : 0, gr = World2.grudge(c, t); if (rel > -25 && heat < 70 && gr < 30) return null;
    const cb = this.hasCB(c, t), so = G.so[t]; let theirP = this.seenPower(c, t); for (const k of this.defenders(t)) theirP += this.seenPower(c, k) * 0.6;
    const ratio = this.power(c) / Math.max(1, theirP); if (ratio < 0.5) return null;
    return -rel * 0.45 + (cb ? 30 : 0) + (ratio < 1 ? -Math.min(60, (1 / ratio - 1) * 25) : Math.min(20, (ratio - 1) * 15)) + (enemiesOf(t).length ? 15 : 0) + (so && so.civil ? 25 : 0) + d.tension * 0.3
      + (IDEO[fam] || IDEO.cr).aggr + (gov === 'aut' ? 10 : gov === 'hyb' ? 3 : -35) - 55
      + (gov === 'dem' && G.pol[t] && G.pol[t].gov === 'dem' ? (cb ? -25 : -40) : 0) + (gov === 'dem' && fam !== 'nat' && heat < 85 ? -20 : 0)
      + heat * 0.45 + gr * 0.35 + (Ambition.targets(c).includes(t) ? 14 : 0)
      + (so && so.stab < 30 ? 12 : 0) + (G.cs[t].exh > 50 ? 10 : 0) - (World2.pub(c, t) > 20 ? 15 : 0) - (this.nap(c, t) ? 40 : 0) + (t === G.player ? { easy: -15, normal: 0, hard: 8 }[G.diff] || 0 : 0);
  };
  // once a month: does c plan a war? What happens to the plan: AI.plans
  Pol.aiWarDecision = function (c) {
    const d = G.dip; if (enemiesOf(c).length || G.cs[c].exh > 40 || (G.aiPlan && G.aiPlan[c]) || M.countries[c].hexes < 8 || this.power(c) < 2) return;
    const hotFlash = d.fp.some(f => (f.a === c || f.b === c) && f.heat >= 85);
    if ((G.day - (d.decl[c] ?? -9999)) < 365 * (hotFlash ? 1 : 3) || (G.day - d.lastAIWar) < Math.max(150, 400 - d.tension * 2.5) * (d.gap ?? 1)) return;
    let best = null; for (const t of this.neighbours(c)) { const s = this.warWish(c, t); if (s > 0 && (!best || s > best.s)) best = { t, s }; }
    if (best && rnd() < 0.12 + Math.min(0.2, best.s / 300)) AI.plan(c, best.t, 40 + Math.floor(rnd() * 50));
  };
  // monthly diplomacy runs the world's new layers too
  const mon = Pol.monthly.bind(Pol);
  Pol.monthly = function () { World2.ensure(); mon(); };
  onDay(11, () => { if (G.dip) { World2.ensure(); World2.monthly(); } });
})();

// How relations got where they are, for the diplomacy window: [[text, points]]. The points add up to the relations exactly:
// history, one line for each tie that lasts, and what recent actions left, which fades
function relReasons(a, b) {
  const base = G.dip.base[a * 128 + b], out = [['History, culture and old disputes', base]]; let rest = Pol.rel(a, b) - base;
  for (const k of ties(a, b)) { out.push([k === 'pact' && G.dip.allies.some(x => x.includes(a) && x.includes(b)) ? 'Alliance' : k === 'pact' ? 'Common defence pact' : TIES[k][0], TIES[k][1]]); rest -= TIES[k][1]; }
  const k = a === G.player ? b : b === G.player ? a : -1, L = ((G.dip.why || {})[k] || []).filter(x => G.day - x[0] < 365), num = v => (v < 0 ? '−' + -v : '+' + v);
  if (rest) out.push([L.length ? `Recent actions, fading (${L.map(x => `${x[1]} ${num(x[2])}`).join(', ')})` : 'Recent changes, still settling', rest]);
  return out;
}
// without points: what else shapes how they act toward each other
function relAlso(a, b) {
  const d = G.dip, out = [], us = a === G.player, A = us ? 'We' : cname(a), B = us ? 'They' : cname(b); if (atWar(a, b)) out.push('we are at war');
  if (World2.grudge(b, a) >= 5) out.push(`${B} hold a grudge against ${us ? 'us' : cname(a)}`); if (World2.grudge(a, b) >= 5) out.push(`${A} hold a grudge against ${us ? 'them' : cname(b)}`);
  const f = World2.flash(a, b); if (f && f.heat >= 30) out.push(`Tension over ${f.place}: ${Math.round(f.heat)} of 100`); if (natCul(a) === natCul(b)) out.push('The same people');
  const p = World2.pub(b, a); if (Math.abs(p) >= 15) out.push(`Their public ${p > 0 ? 'likes' : 'dislikes'} ${us ? 'us' : cname(a)} (${p < 0 ? '−' + -p : '+' + p})`);
  const cl = d.claims.filter(x => (x.c === a && x.t === b) || (x.c === b && x.t === a)); if (cl.length) out.push(`Claims: ${cl.map(claimName).join(', ')}`);
  if (Pol.fam(a) === Pol.fam(b)) out.push('Governments of the same family'); return out;
}
