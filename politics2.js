/* Europe 2026 — parties that matter: visible agendas, bonus actions per ruling family, radical parties,
   leader traits, votes drawn from interest groups, elections as moments, backing parties abroad and
   friendly (client) governments, and goals from the government, the groups and the situation.
   Loaded after world2.js. */
'use strict';

// which groups vote for each family: army, business, workers, farmers, religious, nationalists, urban, minorities
let VOTERS, TRAITS, FAMTRAITS, NEWRAD;
fromData(({ rules: { politics: P } }) => { ({ voters: VOTERS, traits: TRAITS, familyTraits: FAMTRAITS, newRadicals: NEWRAD, goals: GOALSRC, groupBonus: GROUPBONUS, letdown: LETDOWN, campaigning: CAMPV, newGovernment: NEWGOVV } = P); });


// bonus actions of each ruling family
const FAMACT = {
  rally:   { f: 'nat', n: 'Patriotic rally', d: 'Stability +4, nationalists +8, war support +10; minorities −4.', cool: 240, fn(c, m) { stab(c, 4 * m); grp(c, 5, 8 * m); G.so[c].warSup = Math.min(100, G.so[c].warSup + 10); grp(c, 7, -4); } },
  defence: { f: 'nat', n: 'Defence drive', d: 'Armed forces +12, military budget +0.5 points, brigades train 25% faster for a year.', cool: 365, fn(c, m) { grp(c, 0, 12 * m); Tell.bud(c, 'mil', 0.5); Boost.add(c, 'train', 365 * m); } },
  deal:    { f: 'cr', n: 'Business deal', d: 'Business +12, output +0.8% for a year; workers −3.', cool: 300, fn(c, m) { grp(c, 1, 12 * m); Timed.up('dealup', c, 0.008 * m); grp(c, 2, -3); } },
  order:   { f: 'cr', n: 'Law and order', d: 'Unrest −8 everywhere now, fading within two months; religious conservatives +6; urban professionals −3.', cool: 300, fn(c, m) { for (const h of M.playable) if (G.owner[h] === c) G.unrest[h] = Math.max(0, G.unrest[h] - 8 * m); grp(c, 4, 6); grp(c, 6, -3); } },
  summit:  { f: 'lib', n: 'Trade summit', d: 'Relations +10 with every trade partner and +5 with neighbours; business +6.', cool: 300, fn(c, m) { for (const t of G.dip.trade) { const o = t[0] === c ? t[1] : t[1] === c ? t[0] : -1; if (o >= 0) Pol.addRel(c, o, Math.round(10 * m)); } for (const n of Pol.neighbours(c)) Pol.addRel(c, n, 5); grp(c, 1, 6); } },
  open:    { f: 'lib', n: 'Open doors', d: 'Urban professionals +12 and research 20% faster for a year; nationalists −4.', cool: 365, fn(c, m) { grp(c, 6, 12 * m); Boost.add(c, 'res', 365 * m); grp(c, 5, -4); } },
  pact:    { f: 'cl', n: 'Social pact', d: 'Workers +10, business +3, inflation −0.5 points.', cool: 365, fn(c, m) { grp(c, 2, 10 * m); grp(c, 1, 3); G.ec[c].infl = Math.max(0, G.ec[c].infl - 0.5 * m); } },
  works:   { f: 'cl', n: 'Public works', d: 'Costs 0.5% of GDP; output +1% for a year, workers +7.', cool: 300, fn(c, m) { spend(c, 0.005); Timed.up('worksup', c, 0.01 * m); grp(c, 2, 7); } },
  nation:  { f: 'left', n: 'Nationalise a sector', d: 'Debt −2% of GDP from state profits, workers +12; business −15, output −0.5%.', cool: 540, fn(c, m) { earn(c, 0.02 * m); grp(c, 2, 12 * m); grp(c, 1, -15); G.ec[c].prod *= 0.995; } },
  prices:  { f: 'left', n: 'Price controls', d: 'Inflation −2 points, workers +4; business −6, farmers −3.', cool: 365, fn(c, m) { G.ec[c].infl = Math.max(0, G.ec[c].infl - 2 * m); grp(c, 2, 4); grp(c, 1, -6); grp(c, 3, -3); } },
  greenx:  { f: 'green', n: 'Green transition', d: 'Costs 0.5% of GDP; own energy +2% of demand for good, less each time, urban professionals +8; business −4.', cool: 540, fn(c, m) { spend(c, 0.005); const v = 0.02 * m / (1 + 10 * (G.ec[c].eBoost || 0)); G.ec[c].eBoost = (G.ec[c].eBoost || 0) + v; Tell.say(c, [Tell.row('Own energy', '', `+${(100 * v).toFixed(1)}% of our need`, 1)]); grp(c, 6, 8); grp(c, 1, -4); } },
  devo:    { f: 'reg', n: 'Devolution', d: 'Unrest −15 where minorities live, fading within two months; minorities +14; nationalists −6.', cool: 540, fn(c, m) { const nat = natCul(c); for (const h of M.playable) if (G.owner[h] === c && M.cul1[h] !== nat) G.unrest[h] = Math.max(0, G.unrest[h] - 15 * m); grp(c, 7, 14 * m); grp(c, 5, -6); } },
};

const Boost = {
  add(c, k, days) { G.boost = G.boost || {}; const b = G.boost[c] = G.boost[c] || {}; b[k] = Math.max(b[k] || 0, G.day) + days; Tell.say(c, [], [Tell.at(`until ${dateStr(Math.round(b[k]))}`, Tell.row(k === 'train' ? 'Training' : 'Research', '', k === 'train' ? '25% faster' : '20% faster', 1))]); },
};

const Parties = {
  ensure() {
    if (G.client == null) G.client = {};
    if (!G.backing) G.backing = [];
    for (let c = 0; c < NC(); c++) {
      const p = G.pol[c]; if (!p || p.radInit) continue; p.radInit = 1;
      const real = defOf(c).parties || [];
      for (const x of p.parties) { const d = real.find(q => q.name === x.n); if (d && d.radical) x.rad = d.radical; }
    }
  },
  lead(c) { const p = G.pol[c]; return p && p.parties[p.lead]; },
  majority(c) { const p = G.pol[c]; if (!p || p.gov === 'aut') return false; const l = p.parties[p.lead]; return l && l.s > 50 && p.parties.filter(x => x.g).length === 1; },
  mult(c) { return this.majority(c) ? 1.5 : 1; },
  radical(c) { const l = this.lead(c); return l && l.rad; },
  traits(c) {
    const p = G.pol[c]; if (!p) return [];
    const pool = FAMTRAITS[Pol.fam(c)] || FAMTRAITS.cr; let hsh = 0; for (const ch of p.leader.n || '') hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    const a = pool[hsh % pool.length]; const b = Object.keys(TRAITS)[(hsh >>> 5) % 6];
    return (hsh >>> 9) % 3 === 0 && b !== a ? [a, b] : [a];
  },
  has(c, t) { return this.traits(c).includes(t); },
  actsFor(c) { const f = Pol.fam(c); return Object.keys(FAMACT).filter(k => FAMACT[k].f === f); },
  // what changes if a family governs, in plain words
  agenda(f) {
    const I = IDEO[f] || IDEO.cr; const out = [];
    if (I.claim !== 1) out.push(`claims ${I.claim > 1 ? 'climb faster' : 'climb slower'} (×${I.claim})`);
    if (I.trade) out.push(`trade ${I.trade > 0 ? '+' : ''}${Math.round(I.trade * 100)}%`);
    if (I.war) out.push(`war support ${I.war > 0 ? '+' : ''}${I.war}`);
    if (I.ohal !== 1) out.push(`a state of emergency costs ${I.ohal < 1 ? 'less' : 'more'} (×${I.ohal})`);
    const g = I.groups || []; const up = [], dn = [];
    g.forEach((v, k) => { if (v >= 10) up.push(GROUPS[k].toLowerCase()); else if (v <= -10) dn.push(GROUPS[k].toLowerCase()); });
    if (up.length) out.push(`pleases ${up.join(', ')}`); if (dn.length) out.push(`angers ${dn.join(', ')}`);
    return out.join('; ');
  },
  canAct(c, k) {
    const A = FAMACT[k]; if (!A || A.f !== Pol.fam(c)) return { ok: false, why: 'Only a government of this family can do this' };
    const cd = Ops.cool(`fam:${k}:${c}`); if (cd) return { ok: false, why: `Possible again in ${daysTxt(cd)}` };
    if (G.pol[c].gov === 'aut' && !['rally', 'defence', 'order', 'nation', 'prices'].includes(k)) return { ok: false, why: 'Not under this regime' };
    return { ok: true };
  },
  act(c, k) { const ok = this.canAct(c, k); if (!ok.ok) return ok; Ops.setCool(`fam:${k}:${c}`, FAMACT[k].cool); FAMACT[k].fn(c, this.mult(c)); if (c === G.player) Snd.play('good'); return { ok: true }; },

  monthly() {
    this.ensure(); const P = G.player;
    for (let c = 0; c < NC(); c++) {
      const p = G.pol[c], so = G.so[c], e = G.ec[c]; if (!p || !so || !e) continue;
      // parties draw votes from the groups they speak for
      if (p.gov !== 'aut') {
        for (const x of p.parties) {
          if (x.n === 'Others') continue; const w = VOTERS[x.f] || VOTERS.cr; let v = 0, wt = 0;
          for (let k = 0; k < 8; k++) { v += w[k] * so.grp[k] / 100; wt += Math.abs(w[k]); }
          v /= Math.max(0.5, wt);
          x.s += x.g ? v * 0.5 : -v * 0.25;
          // radical parties grow in crises
          if (x.rad) { const cr = this.crisis(c); x.s += cr > 0.4 ? cr * 0.3 : -0.04; }
        }
        Pol.normalise(c);
        for (const x of p.parties) if (x.tired) { x.tired = x.tired * CAMPV.fades; if (x.tired < 0.1) delete x.tired; }
        // backing from abroad, as long as it is paid
        for (const b of G.backing) if (b.t === c && b.until >= G.day) { const x = p.parties.find(y => y.n === b.p), v = x ? this.win(p, x, this.help(b.c, c)) : 0; if (x) { if (b.c === P) Res.give('back:' + c, v); } }
        if (!p.parties.some(x => x.rad) || rnd() < 0.002) this.maybeNewRadical(c);
      }
      // leader traits
      if (this.has(c, 'Hardliner')) { so.warSup = Math.min(80, so.warSup + 0.3); if (so.ohal > 0) p.legit = Math.min(100, p.legit + 0.5); }
      if (this.has(c, 'Populist') && p.gov !== 'aut') { for (const x of p.parties) if (x.g) x.s += 0.15; Pol.normalise(c); if (so.grp[1] > -30) grp(c, 1, -0.2); }
      if (this.has(c, 'Technocrat')) e.prod *= 1.0003;
      if (this.has(c, 'Reformer') && so.grp[6] < 15) grp(c, 6, 0.2);
      if (this.has(c, 'Idealist') && rnd() < 0.3) { demRel(c, 1); Pol.allAddRel(c, -1, k => G.pol[k] && G.pol[k].gov === 'aut'); }
      // a big majority makes the government more confident
      if (this.majority(c)) p.legit = Math.min(100, p.legit + 0.3);
      // AI governments use their bonus actions too
      if (c !== P && rnd() < 0.06) { const ks = this.actsFor(c).filter(k => this.canAct(c, k).ok); if (ks.length) this.act(c, ks[Math.floor(rnd() * ks.length)]); }
      // AI backs sister parties next door
      if (c !== P && rnd() < 0.008 && !M.countries[c].dyn && landSize(c) > 20) {
        const f = Pol.fam(c);
        for (const t of Pol.neighbours(c)) { if (t >= NC() || !G.pol[t] || G.pol[t].gov === 'aut' || Pol.fam(t) === f || G.backing.some(b => b.t === t) || this.price(t) * 12 > G.ec[c].gdp * SPYV.most * 4) continue; const x = G.pol[t].parties.find(y => y.f === f && !y.g && y.n !== 'Others'); if (x && Pol.rel(c, t) < 10) { this.back(c, t, x.n); break; } }
      }
    }
    for (const b of G.backing) if (b.until >= G.day && G.pol[b.t] && G.ec[b.c]) { const v = this.price(b.t), r = b.c === P && Res.find('back:' + b.t); G.ec[b.c].debt += v; if (r) r.paid = (r.paid || 0) + v; const x = G.pol[b.t].parties.find(y => y.n === b.p); if (x && !x.g) Pol.addRel(b.c, b.t, -1); }
    for (const b of G.backing) if (b.c === P && b.until <= G.day) this.backEnd(b);   // on the day of the last payment
    G.backing = G.backing.filter(b => b.until > G.day && G.pol[b.t] && G.ec[b.c]);
    this.electionWarning();
  },
  crisis(c) {
    const e = G.ec[c], so = G.so[c]; let x = 0;
    if (e.infl > 6) x += (e.infl - 6) / 5; if (felt(c) < 0) x += -felt(c) / 2;
    if (so.peaceShame > G.day) x += 0.8; if (G.dip.tension > 70) x += (G.dip.tension - 70) / 30;
    if (so.refugees > G.day) x += 0.5; if (so.stab < 35) x += 0.5;
    return x;
  },
  maybeNewRadical(c) {
    if (M.countries[c].kind === 'watch') return;
    const p = G.pol[c]; const cr = this.crisis(c); if (cr < 1.6 || p.parties.length >= 8 || rnd() > 0.08) return;
    const so = G.so[c]; const side = (so.grp[2] < so.grp[5] && G.ec[c].infl > 6) ? 'left' : 'right';
    if (p.parties.some(x => x.rad === side)) return;
    const used = new Set(p.parties.map(x => x.n)); const name = NEWRAD[side].find(n => !used.has(n)); if (!name) return;
    const x = { n: name, f: side === 'right' ? 'nat' : 'left', s: 4, g: 0, rad: side, ln: makeName(c), founded: G.day };
    p.parties.splice(Math.max(0, p.parties.length - 1), 0, x); Pol.normalise(c);
    logMsg(`A new ${side === 'right' ? 'far-right' : 'far-left'} party, ${name}, is founded in ${cname(c)}`, c === G.player ? 'bad' : 'info', M.countries[c].cap);
    if (c === G.player) UI.eventCard({ kind: 'politics', title: `A new party: ${name}`, hex: M.countries[c].cap, text: `Angry about the crisis, ${x.ln} has founded ${name}, a ${side === 'right' ? 'far-right' : 'far-left'} party. It starts at about 4% and grows while times stay hard.`, options: [{ label: 'Watch them', effect: 'They grow in crises and fade in good times.', fn: () => { } }] });
  },
  // v points more for one party, the others give them. Adding v and sharing out again would bring less than the text says: 1 point only 0.6 for a party with 35%
  lift(p, x, v) { const sum = p.parties.reduce((a, y) => a + y.s, 0) || 1, s = x.s * 100 / sum, to = Math.max(0.5, Math.min(95, s + v)), f = (100 - to) / Math.max(1e-6, 100 - s); for (const y of p.parties) y.s = y === x ? to : y.s * 100 / sum * f; },
  /* What a month of campaigning really wins. Votes come from people who think alike, so the more of them a party has already, the fewer are left; voters get tired
     of the same faces on every wall (x.tired, a point a month of campaigning, it fades); and from some months on the strongest rival answers with a campaign of its own */
  near(p, x) { let s = 0; for (const y of p.parties) if (y !== x) s += y.s * (y.n === 'Others' ? CAMPV.others : y.f === x.f || (ADJ[x.f] || []).includes(y.f) ? 1 : CAMPV.far); return s; },
  gain(p, x, v, tired = x.tired || 0) { const n = this.near(p, x); return v * n / (n + x.s * CAMPV.own) / (1 + tired / CAMPV.tired); },
  rival(p, x) { return p.parties.filter(y => y !== x && y.n !== 'Others' && !(x.g && y.g)).sort((a, b) => b.s - a.s)[0]; },
  answered(x, tired = x.tired || 0) { return within((tired - CAMPV.quiet) / CAMPV.wakes, 0, 1); },
  win(p, x, v) { const s0 = x.s, g = this.gain(p, x, v), r = this.rival(p, x), a = this.answered(x); this.lift(p, x, g); if (r && a > 0) this.lift(p, r, g * a * CAMPV.answer); x.tired = (x.tired || 0) + 1; return x.s - s0; },
  // what n months would bring, for the cards: the same steps on a copy
  plan(t, n0, v, n) { const q = { parties: G.pol[t].parties.map(y => ({ ...y })) }, x = q.parties.find(y => y.n === n0); if (!x) return 0; const s = x.s; for (let i = 0; i < n; i++) this.win(q, x, v); return x.s - s; },
  DAY: 21, get PAY() { return DEEDV.party.months; },   // the day of the month on which all this happens; payments to a party abroad
  payDay(n) { const t = dateOf(G.day); return Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n - (t.getUTCDate() < this.DAY ? 1 : 0), this.DAY) - Date.UTC(START.y, START.m, START.d)) / 864e5); },   // the n-th one from today
  help(c, t) { return 1.1 * (1 + Pol.influence(c, t) / 100); },   // points a month that our money brings a party there
  // the report of a party that we fund abroad
  backEnd(b) {
    const x = Res.find('back:' + b.t), p = G.pol[b.t], y = p && p.parties.find(z => z.n === b.p); if (!x) { if (y) logMsg(`Our money for ${b.p} in ${cname(b.t)} has ended after six months: it stands at ${y.s.toFixed(1)}%`, 'info', M.countries[b.t].cap); return; } if (!y) return Slow.close(x.key, { note: 'The party does not exist any more.', bad: true });
    Slow.close(x.key, { to: y.s, l: [{ k: 't', n: 'In government', from: !x.g === !y.g ? '' : x.g ? 'yes' : 'no', to: y.g ? 'yes' : 'no', g: y.g ? 1 : 0 }, { k: 't', n: 'Paid in all', from: '', to: money(x.paid || 0), g: 0 }], first: 'After six payments.', why: () => 'their own politics' });
  },
  // our own campaign: one point a month for six months. The day of the start is seen here, the button only makes the entry
  CAMP: 1,
  watchCampaign(c) {
    const p = G.pol[c], k = p && p.campaign, x = Res.find('camp'), y = k && p.parties[k.p]; if (x && (!y || y.n !== x.p)) { if (!k) this.campaignEnd(c, x); else Slow.drop('camp'); } if (!y || (x && y.n === x.p)) return;
    Slow.open('camp', `Campaign for ${y.n}`, { sh: 'Our campaign', p: y.n, main: 'party', n: y.n, from: y.s, exp: y.s + this.plan(c, y.n, this.CAMP, k.left), until: Econ.first(k.left), st: { s: G.so[c].stab }, go: ['society', 'Parties'] });
  },
  campaignEnd(c, x) { const y = G.pol[c].parties.find(z => z.n === x.p); if (!y) return Slow.drop('camp'); const d = G.so[c].stab - x.st.s, last = G.pol[c].last; Slow.close('camp', { to: y.s, first: x.pre ? '' : 'After six months.', why: rest => (last && last.d > x.s ? 'the vote' : y.g && d * rest > 0 && Math.abs(d) >= 3 ? `${d > 0 ? 'more' : 'less'} stability` : 'the mood of the groups') }); },
  price: t => Econ.abroad(t) * DEEDV.party.cost,   // of a party in t, a month
  back(c, t, party) {
    if (G.backing.some(b => b.c === c && b.t === t)) return false;
    const until = this.payDay(this.PAY); G.backing.push({ c, t, p: party, until });
    const x = G.pol[t].parties.find(y => y.n === party); if (x && c === G.player) Slow.open('back:' + t, `Money for ${party}`, { sh: `${party}, ${cname(t)}`, main: 'party', n: party, from: x.s, exp: x.s + this.plan(t, party, this.help(c, t), this.PAY), g: x.g, c: t, h: M.countries[t].cap, until });
    if (x && !x.g) Pol.addRel(c, t, DEEDV.party.relations);
    if (c !== G.player && (t === G.player || Pol.neighbours(G.player).includes(t))) logMsg(`${cname(c)} openly funds ${party} in ${cname(t)}`, t === G.player ? 'bad' : 'info');
    if (t === G.player) UI.notify(`${cname(c)} openly funds ${party} in our country`, 'bad');
    return true;
  },
  // a caretaker government hands over on a day that is known from the start, without a new vote. The day and the parties are data: world.json, pol.hand
  handover(c) {
    const p = G.pol[c], H = p.hand; if (!H || G.day < H.d) return; delete p.hand;
    const i = p.parties.findIndex(x => x.n === H.lead);
    if (i < 0 || !G.ec[c] || p.last || p.gov === 'aut' || p.susp || this.lead(c).n !== H.from) return;   // a vote, a coup or a winner of a war was faster
    const old = p.lead, acts = this.actsFor(c), l = p.parties[i];
    p.parties.forEach(x => { x.g = H.gov.includes(x.n) ? 1 : 0; }); p.lead = i;
    if (H.t) p.leader = { t: H.t, n: l.ln || makeName(c) };
    logMsg(`${cname(c)}: the caretaker government hands over to ${l.n}`, 'info', M.countries[c].cap);
    if (c !== G.player) return;
    if (i !== old) Goals.partyGoalSwap();
    this.govCard(c, acts, { title: `A new government: ${l.n}`, text: `The caretaker government has handed over. ${l.n} won the last election and governs now${this.majority(c) ? ' with a majority of its own' : ''}. There was no new vote.`, effect: i !== old ? 'The new government brings its own goal.' : 'The ministers change, the leading party stays.' });
  },
  handText(c) { const H = G.pol[c] && G.pol[c].hand; return H ? `Caretaker government: ${H.lead} takes over on ${dateStr(H.d)}` : ''; },
  // the card of a new government: what it wants and what it can do. actsB: the bonus actions of the government before
  govCard(c, actsB, o) {
    const p = G.pol[c], l = this.lead(c), A = this.actsFor(c), gained = A.filter(k => !actsB.includes(k)), lost = actsB.filter(k => !A.includes(k)), names = x => x.map(k => FAMACT[k].n).join(', ');
    UI.eventCard({ kind: 'politics', title: o.title, hex: M.countries[c].cap, text: o.text,
      list: [['Agenda', this.agenda(l.f), this.majority(c) ? 'Majority: bonus actions are 50% stronger.' : ''],
        ...(gained.length || lost.length ? [['Bonus actions', gained.length ? 'New: ' + names(gained) : '', lost.length ? 'Lost: ' + names(lost) : '']] : []),
        ['Leader', `${p.leader.n}: ${this.traits(c).join(', ')}`, this.traits(c).map(t => TRAITS[t]).join(' ')]],
      options: [{ label: 'Continue', effect: o.effect, fn: () => { } }] });
  },
  // every country votes on its date: a vote that is due is held today
  votes() {
    if (!G.pol) return;
    for (let c = 0; c < NC(); c++) {
      if (G.pol[c]) this.handover(c);
      const p = G.pol[c]; if (!p || !G.ec[c] || !G.so[c] || p.gov === 'aut' || p.susp || p.next < 0 || G.day < p.next) continue;
      Pol.election(c, p.rigNext || (c !== G.player && p.gov === 'hyb' && rnd() < 0.3)); p.rigNext = false;
    }
  },
  // a month before the player's election: who leads and what each would change
  electionWarning() {
    const P = G.player, p = G.pol[P]; if (!p || p.gov === 'aut' || p.susp || p.next < 0) return;
    const left = p.next - G.day; if (left > 40 || left < 15 || p.warned === p.next) return;
    p.warned = p.next;
    const top = [...p.parties].filter(x => x.n !== 'Others').sort((a, b) => b.s - a.s).slice(0, 3);
    UI.eventCard({ kind: 'politics', title: `Election on ${dateStr(p.next)}`, hex: M.countries[P].cap, text: `Polls: ${top.map(x => `${x.n} ${x.s.toFixed(1)}%`).join(', ')}.`,
      list: top.map(x => [`If ${x.n} leads (${FAM[x.f]}${x.rad ? ', far ' + x.rad : ''})`, Parties.agenda(x.f), `Bonus actions: ${Object.values(FAMACT).filter(a => a.f === x.f).map(a => a.n).join(', ') || 'none'}`]),
      options: [{ label: 'Understood', effect: 'A campaign in Politics can still help a party.', fn: () => { } }] });
  },
};

let CAMPV, NEWGOVV;   // what campaigns win; what a new government changes in our budget
let LETDOWN;   // points that a party loses at the vote for each of its goals that the government missed
/* ---------------------------------------------------------------- elections with consequences */
(function () {
  const elect = Pol.election.bind(Pol);
  Pol.election = function (c, rigged) {
    const p = G.pol[c]; const before = Parties.lead(c); const actsB = Parties.actsFor(c);
    const us = c === G.player ? Res.snap() : null, polls = new Map(p.parties.map(x => [x.n, x.s])), broken = p.letdown || 0, rels = G.backing.filter(b => b.t === c && b.c === G.player).map(b => Pol.rel(b.c, c));
    // a government that let down its voters pays for it
    if (p.letdown && before) { Parties.lift(p, before, -LETDOWN * p.letdown); p.letdown = 0; }
    this.quietElection = c === G.player;
    elect(c, rigged);
    this.quietElection = false;
    Parties.ensure();
    const after = Parties.lead(c); const changed = after !== before;
    // help from abroad that brought a party to power makes a friendly government. A party that governed before only says thank you.
    // (secret help: Pol.secretVote in politics.js)
    for (const b of G.backing) if (b.t === c) {
      const us = b.c === G.player, r = p.last && p.last.res.find(x => x.n === b.p), v = r ? r.v + '%' : 'no votes', tell = (t, k) => logMsg(t, k, M.countries[c].cap);
      if (after.n === b.p && changed) {
        if (!Sway.thank(b.c, c, b.p)) { if (us) tell(`${b.p} won in ${cname(c)} with ${v} and governs with our help. It is grateful, but not ours: ${lowFirst(worst(Sway.friendWhy(b.c, c, true).filter(q => q[1] > -INFV.friend.start)))}`, 'good'); }
        else if (!us) logMsg(`${b.p}, backed by ${cname(b.c)}, now leads ${cname(c)}: a friendly government`, c === G.player ? 'good' : 'info');
        else tell(`${b.p} won in ${cname(c)} with ${v} and governs with our help. Their government is friendly to us now`, 'good');
      } else if (after.n === b.p) { Pol.addRel(b.c, c, 5); if (us) tell(`${b.p} stays in power in ${cname(c)} with ${v}. It governed before our help: relations +5, no friendly government`, 'info'); }
      else if (us) tell(`${b.p} got ${v} in ${cname(c)} and does not lead the government. Our help did not decide the vote`, 'info');
      if (us && r) { const y = p.parties.find(z => z.n === b.p), won = after.n === b.p; Slow.put({ d: G.day, t: `Vote in ${cname(c)}`, main: 'party', l: [{ k: 'party', n: b.p, from: polls.get(b.p), to: r.v }, { k: 't', n: 'Friendly government', from: '', to: Sway.friend(b.c, c) ? 'yes' : 'no', g: Sway.friend(b.c, c) ? 1 : 0 }, { k: 'rel:' + c, from: rels[0], to: Pol.rel(b.c, c) }], note: won ? changed ? 'Our help brought it to power.' : 'It governed before our help, so it owes us less.' : y && y.g ? 'It is in the government, but does not lead it.' : 'It is not in the government.', c, h: M.countries[c].cap }, `Vote in ${cname(c)}`); }
    }
    if (changed && G.client[c] != null && !G.backing.some(b => b.t === c && b.c === G.client[c] && b.p === after.n) && !(G.puppet && G.puppet[c])) { const was = G.client[c]; delete G.client[c]; logMsg(`${cname(c)} is no longer a friendly government of ${cname(was)}`, 'info'); Sway.part(was, c); }
    if (us) {
      const now = Res.snap(), v = p.last && p.last.res.find(r => r.n === before.n), l = [{ k: 'party', n: before.n, from: polls.get(before.n), to: v ? v.v : 0, g: Math.sign((v ? v.v : 0) - polls.get(before.n)) }, { k: 'legit', from: us.legit, to: now.legit }, { k: 'stab', from: us.stab, to: now.stab }].filter((x, i) => !i || Res.shows(x));
      Slow.put({ d: G.day, t: changed ? `Vote: ${after.n} takes over` : `Vote: ${after.n} stays`, main: 'party', l, note: [broken ? `${broken} missed goal${broken > 1 ? 's' : ''} of our party cost ${LETDOWN * broken} points.` : 'No promise of our party was broken.', rigged ? us.legit - now.legit > 20 ? 'The rigging came out.' : 'The rigging did not come out.' : ''].filter(Boolean).join(' '), bad: changed || undefined, go: ['society', 'Parties'] }, 'Our vote');
    }
    if (c === G.player) {
      const res = p.last ? p.last.res.slice(0, 4).map(r => `${r.n} ${r.v}%`).join(', ') : '';
      if (changed) Goals.partyGoalSwap(); const turn = changed && before && FAM[before.f] !== FAM[after.f] ? this.turn(c, after.f) : '';
      Parties.govCard(c, actsB, { title: changed ? `A new government: ${after.n}` : `${after.n} stays in power`, effect: changed ? `${turn || 'The new government brings its own goal.'}` : 'Policies continue.',
        text: `Results: ${res}. ${changed ? `${p.leader.n} takes over with a ${FAM[after.f]} government${Parties.majority(c) ? ' and a majority of its own' : ''}.` : `${p.leader.n} carries on${Parties.majority(c) ? ' with a majority of its own' : ''}.`}` });
    }
  };
  // a lost vote has a price: the winners change our budget as they promised, and their voters watch it for a year (Word)
  Pol.turn = function (c, f) { const l = []; for (const [k, v] of Object.entries(NEWGOVV[f] || {})) { Tell.bud(c, k, v); l.push(`${lowFirst(Tell.BUD[k])} ${v > 0 ? '+' : '−'}${Math.abs(v)} points`); } return l.length ? `It promised its voters ${listTxt(l)}, and does it now.` : ''; };
  // clients and puppets stand with their patron
  const defs = Pol.defenders.bind(Pol);
  Pol.defenders = function (t) {
    const out = defs(t); const s = new Set(out);
    if (G.client) { if (G.client[t] != null && G.ec[G.client[t]]) s.add(G.client[t]); for (const k in G.client) if (G.client[k] === t && G.ec[k]) s.add(+k); }
    return Array.isArray(out) ? [...s] : s;
  };
  // Dealmakers get deals at lower relations
  const acc = Pol.wouldAccept.bind(Pol);
  Pol.wouldAccept = function (from, to, kind) {
    const r = acc(from, to, kind);
    if (!r.ok && Parties.has(from, 'Dealmaker') && kind !== 'alliance') { const need = { trade: 15, nap: 0, join: 40 }[kind]; if (need != null && Pol.rel(from, to) + 5 >= need) return { ok: true, why: '' }; }
    if (!r.ok && G.client && G.client[to] === from && kind !== 'join') return { ok: true, why: '' };
    return r;
  };
  // the far right in power will not hand out autonomy or minority schools
  const can = Local.can.bind(Local);
  Local.can = function (c, kind, scope, area) {
    if (Parties.radical(c) === 'right' && (kind === 'autonomy' || kind === 'schools')) return { ok: false, why: 'The governing far-right party will not allow it' };
    if (Parties.radical(c) === 'left' && kind === 'arrests') return { ok: false, why: 'The governing far-left party will not allow it' };
    return can(c, kind, scope, area);
  };
  // reformers run cheaper programmes
  { const plan = Econ.planProg.bind(Econ); Econ.planProg = function (c, ...a) { const p = plan(c, ...a); if (p && Parties.has(c, 'Reformer')) p.cost *= 0.9; return p; }; }
  // our campaign, in the monthly round of politics
  const pm = Pol.monthlyPolitics.bind(Pol);
  Pol.monthlyPolitics = function (c) {
    const p = G.pol[c], k = p && p.campaign; pm(c); if (!k || !G.pol[c]) return;
    const x = p.parties[k.p]; if (x && k.left > 0) { const v = Parties.win(p, x, Parties.CAMP); if (c === G.player) Res.give('camp', v); } p.campaign = --k.left > 0 ? k : null;
  };
  onDay(Parties.DAY, () => { if (G.pol) Parties.monthly(); });
})();

/* ---------------------------------------------------------------- goals from the government, the groups and the situation */
const pc = v => v.toFixed(1) + '%', slack = c => deficitNow(c) <= Math.max(3, (G.ec[c].def0 ?? 0) + 0.5) || null;   // no more than a country is used to
// what a country is used to: the average of the last year or so. A goal and a promise start from here, so moving a slider for a day wins nothing
const Used = {
  K: ['tax', 'wel', 'mil'], of: (c, k) => { const e = G.ec[c]; return (e.used && e.used[k]) ?? e[k]; },
  monthly() { const e = G.ec[G.player]; if (!e) return; const u = e.used || (e.used = {}); for (const k of this.K) u[k] = u[k] == null ? e[k] : u[k] + (e[k] - u[k]) / 12; Word.monthly(); },
};
/* A promise made on a card, G.word: { k: slider, to, dir, until, g: group, n: points }. Whoever takes it back within a year loses the group again, and more */
const Word = {
  G: { wel: [2, 15], mil: [0, 12], edu: [6, 8], tax: [1, 8] },
  give(k, was, to) { const w = this.G[k], dir = Math.sign(to - was); if (!w || !dir || k === 'tax' && dir > 0) return; const l = G.word || (G.word = []), x = l.find(y => y.k === k && y.dir === dir); if (x) { x.to = to; x.until = G.day + 365; } else l.push({ k, to, dir, until: G.day + 365, g: w[0], n: w[1] }); },
  broken: (k, v) => (G.word || []).find(x => x.k === k && x.until > G.day && (v - x.to) * x.dir < -0.049),
  monthly() {
    for (const x of [...(G.word || [])]) {
      if (x.until <= G.day) { G.word = G.word.filter(y => y !== x); continue; } if (!this.broken(x.k, G.ec[G.player][x.k])) continue;
      G.word = G.word.filter(y => y !== x); Gift.run(G.player, { legit: -2, groups: { [GRPKEY[x.g]]: -Math.round(x.n * 1.3) } }); UI.notify(`We broke our promise: ${lowFirst(Tell.BUD[x.k])}. ${GROUPS[x.g]} −${Math.round(x.n * 1.3)}, legitimacy −2`, 'bad');
    }
  },
};
onDay(3, () => { if (G.ec && G.ec[G.player]) Used.monthly(); });
Object.assign(GOALS, {
  // three sliders: the target must be held for six months, and nobody asks for them while the deficit is over 3% of GDP
  taxcut: { n: 'Cut taxes', days: 365, hold: 180, setup: c => slack(c) && { from: Math.min(G.ec[c].tax, Used.of(c, 'tax')) }, val: (d, back) => back ? `taxes are back at ${pc(G.ec[G.player].tax)}` : `taxes ${pc(d.from)} to ${pc(G.ec[G.player].tax)}`, text: d => `Lower taxes to ${pc(d.from - 1)} and hold them there for six months (now ${pc(G.ec[G.player].tax)})`, prog: (c, d) => (d.from - G.ec[c].tax) / 1, reward: 'Business +6, output +0.3%', win(c) { grp(c, 1, 6); G.ec[c].prod *= 1.003; } },
  welfare: { n: 'Raise welfare', days: 365, hold: 180, setup: c => slack(c) && { from: Math.max(G.ec[c].wel, Used.of(c, 'wel')) }, val: (d, back) => back ? `welfare is back at ${pc(G.ec[G.player].wel)} of GDP` : `welfare ${pc(d.from)} to ${pc(G.ec[G.player].wel)} of GDP`, text: d => `Raise welfare to ${pc(d.from + 1)} of GDP and hold it there for six months (now ${pc(G.ec[G.player].wel)})`, prog: (c, d) => (G.ec[c].wel - d.from) / 1, reward: 'Workers +6, stability +2', win(c) { grp(c, 2, 6); stab(c, 2); } },
  milspend: { n: 'Spend more on defence', days: 365, hold: 180, setup: c => slack(c) && { from: Math.max(G.ec[c].mil, Used.of(c, 'mil')) }, val: (d, back) => back ? `money for military gear is back at ${pc(G.ec[G.player].mil)} of GDP` : `money for military gear ${pc(d.from)} to ${pc(G.ec[G.player].mil)} of GDP`, text: d => `Raise the money for military gear to ${pc(d.from + 0.5)} of GDP and hold it there for six months (now ${pc(G.ec[G.player].mil)})`, prog: (c, d) => (G.ec[c].mil - d.from) / 0.5, reward: 'Armed forces +6', win(c) { grp(c, 0, 6); } },
  claim: { n: 'Stand up for our people', days: 365, setup(c) { const ok = Pol.neighbours(c).some(t => t < NC() && Pol.kinRegions(c, t).length); if (!ok) return null; const top = G.dip.claims.filter(x => x.c === c).reduce((m, x) => Math.max(m, x.step), 0); return top >= 3 ? null : { to: top + 2 }; }, text: d => `Take a claim on our kin abroad to step ${Math.min(5, d.to + 1)} (now ${G.dip.claims.filter(x => x.c === G.player).reduce((m, x) => Math.max(m, x.step), 0)})`, prog: (c, d) => G.dip.claims.filter(x => x.c === c).reduce((m, x) => Math.max(m, x.step), 0) / d.to, reward: 'Nationalists +8, legitimacy +3', win(c) { grp(c, 5, 8); G.pol[c].legit += 3; } },
  rights: { n: 'Rights for minorities', days: 300, setup(c) { const r = minorityRegion(c); return r >= 0 ? { r } : null; }, text: d => `Start minority-language schools or grant autonomy in ${M.regions[d.r].n}`, hint: 'Tap a hex there: Local measures', prog: (c, d) => G.local.some(m => m.c === c && m.a === d.r && (m.k === 'schools' || m.k === 'autonomy')) ? 1 : 0, reward: 'Minorities +8, unrest falls there', win(c, d) { grp(c, 7, 8); regionUnrestAdd(c, d.r, -10); } },
});
let GOALSRC, GROUPBONUS;   // where a goal can come from; what a content group gives
(function () {
  const end = Goals.end.bind(Goals);
  Goals.pick = function (src, grpK) {
    const P = G.player; const fam = Pol.fam(P);
    let keys = src === 'party' ? (GOALSRC.party[fam] || []) : src === 'group' ? GOALSRC.group[grpK] : GOALSRC.sit;
    keys = keys.filter(k => GOALS[k] && !G.goals.some(g => g.k === k) && !((G.goalCd[k] || 0) > G.day));
    for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
    for (const k of keys) { let d = null; try { d = GOALS[k].setup(P); } catch (e) { d = null; } if (d) return { k, d, s: G.day, e: d.end || G.day + GOALS[k].days, src, grp: grpK }; }
    return null;
  };
  Goals.add = function (silent) {
    const P = G.player, so = G.so[P];
    const have = s => G.goals.filter(g => g.src === s).length;
    // one goal at a time: the government, a group and the situation take turns
    let g = null; const turn = G.goalTurn = ((G.goalTurn ?? -1) + 1) % 3;
    if (turn === 2) g = this.pick('sit'); if (turn !== 1 && !g && !have('party')) g = this.pick('party');
    if (!g && have('group') < (G.goals.length >= 2 ? 1 : 2)) { const order = [0, 1, 2, 3, 4, 5, 6, 7].filter(k => !G.goals.some(x => x.grp === k)).sort((a, b) => so.grp[a] - so.grp[b] + (rnd() - 0.5) * 30); for (const k of order) { g = this.pick('group', k); if (g) break; } }
    if (!g && !have('sit')) g = this.pick('sit');
    if (!g) g = this.pick('sit') || this.pick('party');
    if (!g) return null;
    G.goals.push(g);
    if (!silent) { UI.notify(`New goal from ${Goals.from(g)}: ${GOALS[g.k].n}`, 'info'); Snd.play('start'); }
    return g;
  };
  // goals that somebody asks for now, new every month: the player can take any of them (POL-12)
  Goals.offers = function () {
    const o = G.goalOffers; if (o && G.day - o.d < 30) return o.l.filter(g => !G.goals.some(x => x.k === g.k)); const l = [], add = g => { if (g && !l.some(x => x.k === g.k)) l.push(g); }, so = G.so[G.player];
    add(this.pick('party')); for (const k of [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => so.grp[a] - so.grp[b]).slice(0, 4)) add(this.pick('group', k)); add(this.pick('sit')); add(this.pick('sit')); G.goalOffers = { d: G.day, l }; return l;
  };
  Goals.take = function (k) { const g = this.offers().find(x => x.k === k); if (!g) return null; G.goalOffers.l = G.goalOffers.l.filter(x => x !== g); const D = GOALS[k]; let d = null; try { d = D.setup(G.player); } catch (e) { } if (!d) return null; const n = { ...g, d, s: G.day, e: d.end || G.day + D.days }; G.goals.push(n); return n; };
  // what a missed goal costs, as Goals.end takes it
  Goals.miss = g => Gift.text({ legit: -1, ...(g.src === 'group' ? { groups: { [GRPKEY[g.grp]]: -6 } } : {}) }) + (g.src === 'party' ? `, our leading party −${LETDOWN} points at the next vote` : '');
  // to say no costs less than to promise and fail: half of it
  Goals.price = g => (g.src === 'party' ? { legit: -1 } : g.src === 'group' ? { groups: { [GRPKEY[g.grp]]: -3 } } : {});
  Goals.refuse = function (g) { G.goals = G.goals.filter(x => x !== g); G.goalCd[g.k] = G.day + 180; G.goalNext = Math.max(G.goalNext, G.day + 10); Gift.run(G.player, this.price(g)); if (g.src === 'party') { const p = G.pol[G.player]; p.letdown = (p.letdown || 0) + 0.5; } logMsg(`We refuse a goal: ${GOALS[g.k].n}`, 'info'); };
  Goals.from = g => g.src === 'party' ? (Parties.lead(G.player) || { n: 'the government' }).n : g.src === 'group' ? GROUPS[g.grp].toLowerCase() : 'the situation';
  Goals.partyGoalSwap = function () { G.goals = G.goals.filter(g => g.src !== 'party'); G.goalNext = G.day; const g = this.pick('party'); if (g) G.goals.push(g); };
  // a goal of a group pays more, and missing it costs more
  Goals.end = function (g, how) {
    end(g, how); const P = G.player, k = g.grp;
    if (g.src === 'group' && how === 'won') { grp(P, k, 10); if (k === 0) Boost.add(P, 'train', 365); if (k === 1) G.ec[P].prod *= 1.005; if (k === 2) stab(P, 3); if (k === 3) stab(P, 2); if (k === 4) G.pol[P].legit += 4; if (k === 5) G.so[P].warSup = Math.min(100, G.so[P].warSup + 8); if (k === 6) Boost.add(P, 'res', 365); if (k === 7) for (const h of M.playable) if (G.owner[h] === P) G.unrest[h] = Math.max(0, G.unrest[h] - 5); }
    if (g.src === 'group' && how === 'missed') grp(P, k, -6);
    if (g.src === 'party' && how === 'missed') G.pol[P].letdown = (G.pol[P].letdown || 0) + 1;
  };
})();

// older saves: goals with a slider must be held now. What is reached counts from today, and nobody loses one for lack of days
saveStep('goals', () => { for (const g of G.goals || []) if (GOALS[g.k] && GOALS[g.k].hold) { g.d.since = Goals.met(g) ? G.day : null; g.e = Math.max(g.e, G.day + 200); } });
// 3.4: ‘Invest at home’ counts money now
saveStep('invest', () => { for (const g of G.goals || []) if (g.k === 'invest' && !g.d.to) g.d = GOALS.invest.setup(G.player); });
