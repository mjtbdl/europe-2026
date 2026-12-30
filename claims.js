/* Europe 2026 — claims: scopes (district, region, country), the crossroads after "Push for autonomy"
   (demand a referendum, back a breakaway, or prepare to intervene), media campaigns, foreign investment
   and frozen conflicts. Loaded after politics.js and ops.js. */
'use strict';

let SCOPE; fromData(({ rules: R }) => { SCOPE = R.diplomacy.claimScopes; });

// operations registered by modules outside ops.js
const OPX = {};
(function () {
  const lab = Ops.label.bind(Ops), res = Ops.resolve.bind(Ops);
  Ops.label = o => OPX[o.k] ? OPX[o.k].label(o) : lab(o);
  Ops.resolve = o => OPX[o.k] ? OPX[o.k].run(o) : res(o);
})();

/* ---------------------------------------------------------------- claim areas */
function claimScope(cl) { return cl.scope || 'region'; }
function inClaim(cl, h) {
  const s = claimScope(cl);
  return s === 'district' ? M.district[h] === cl.dist : s === 'country' ? true : M.region[h] === cl.region;
}
// the step a claim is at, 1 to 5, the same way everywhere: the one it works on, not the number of finished ones
const claimStep = cl => Math.min(LADDER.length, cl.step + 1);
function claimHexes(cl, who) { const t = who ?? cl.t; return M.playable.filter(h => G.owner[h] === t && inClaim(cl, h)); }
function claimName(cl) {
  const s = claimScope(cl);
  if (s === 'district') { const d = M.districts[cl.dist]; return d ? `${d.n} district` : 'the district'; }
  if (s === 'country') return `all of ${cname(cl.t)}`;
  return M.regions[cl.region] ? M.regions[cl.region].n : 'the region';
}
function kinShare(c, h) { const nat = natCul(c); return M.cul1[h] === nat ? M.csh[h] : (M.cul2[h] === nat ? 100 - M.csh[h] : 0); }
// how a vote in the claimed area would go, in % for joining us
function claimVote(cl) {
  const hs = claimHexes(cl); if (!hs.length) return 0;
  let s = 0, w = 0; for (const h of hs) { const p = Math.max(1, G.pop[h] || 1); s += kinShare(cl.c, h) * p; w += p; }
  const inf = Math.min(10, (Pol.influence(cl.c, cl.t) || 0) / 10);
  return Math.max(0, Math.min(100, s / w + (cl.support || 0) + inf));
}
// a reason for war carries the claim's area
function cbHas(cb, h) {
  if (!cb) return false;
  if (cb.scope === 'district') return M.district[h] === cb.dist;
  if (cb.scope === 'country') return true;
  return cb.region >= 0 && M.region[h] === cb.region;
}

/* ---------------------------------------------------------------- Pol extensions */
Object.assign(Pol, {
  // kind: what stands behind it (kin, history, border, any: rules.json, claimKinds). Without one the map and the data say it
  startClaim(c, t, region, kind, scope, dist) {
    scope = scope || 'region';
    if (G.dip.claims.some(x => x.c === c && x.t === t && (x.scope || 'region') === scope && (scope === 'country' || (scope === 'district' ? x.dist === dist : x.region === region)))) return null;
    if (scope === 'district') region = M.region[M.playable.find(h => M.district[h] === dist)];
    if (!CLAIMK[kind]) kind = scope === 'country' ? ((Pol.kinRegions(c, t)[0] || { share: 0 }).share >= 50 ? 'kin' : 'any') : ClaimAI.kind(c, t, region);
    const cl = { id: (G.dip.claims.reduce((m, x) => Math.max(m, x.id), 0) + 1), c, t, region, scope, dist, step: 0, prog: 0, last: G.day, kind, support: 0 };
    G.dip.claims.push(cl); return cl;
  },
  claimSpeed(c, cl) {
    let s = (IDEO[this.fam(c)] || IDEO.cr).claim * (1 + 0.4 * planRamp(c, 'kin') / 0.6) * SCOPE[claimScope(cl)].speed;
    s *= cl.kind ? CLAIMK[cl.kind].speed : cl.hist ? 0.5 : 1; if (cl.rush) s *= DEEDV.rush.speed;
    if (G.pol[c] && G.pol[c].legit > 70) s *= 1.15;   // a strong mandate makes claims more convincing
    if (cl.back != null && G.ec[cl.back]) s *= REWV.claim;   // a country that we helped in its war backs it (talks.js)
    return s;
  },
  // The day of the next step. Claims move 30 rounds on every 1st: the same rounds run here, with the national plan of those months and with legitimacy as it
  // drifts by itself. left: rounds that are still to come today. Legitimacy near 70 can tip it, then the span is said; a vote before that day can change
  // the government and its pace. { day, text } or null
  claimWhen(cl, left = 0) {
    if (cl.step >= LADDER.length || (cl.step === 4 && cl.path !== 'war')) return null; const p = G.pol[cl.c], day = G.day, leg = p.legit, days = LADDER[cl.step].days; let near = false;
    const run = sure => {
      let v = cl.prog, l = leg; const month = n => { p.legit = sure ?? l; const s = this.claimSpeed(cl.c, cl) / days; for (let k = 0; k < n; k++) if ((v += s) >= 1) return true; };
      try { if (month(left)) return day; for (let i = 0; i < 600; i++) { G.day = monthOn(1); if (sure == null && Math.abs(l - 70) < 5) near = true; if (month(30)) return G.day; l += this.legitDrift(cl.c, l); } return G.day; } finally { G.day = day; p.legit = leg; }
    };
    const yr = v => dateStr(v).slice(-5), d = run(), a = near ? run(100) : d, b = near ? run(0) : d, vote = p.next > day && p.next < d;
    return { day: d, text: a !== b ? (yr(a) === yr(b) ? `between ${dateStr(a).slice(0, -5)} and ${dateStr(b)}` : `${dateStr(a)} to ${dateStr(b)}`) : vote ? `about ${dateStr(d)}, after a vote` : `on ${dateStr(d)}` };
  },
  claimTick(cl, left = 0) {
    if (cl.step >= LADDER.length) return;
    if (cl.step === 4 && cl.path !== 'war') return;   // waiting at the crossroads
    const L = LADDER[cl.step]; const m = SCOPE[claimScope(cl)].rel * (cl.kind ? CLAIMK[cl.kind].rel : 1);
    cl.prog += this.claimSpeed(cl.c, cl) / L.days;
    if (cl.prog < 1) return;
    const us = cl.c === G.player, was = us ? this.claimLook(cl) : null;
    cl.prog = 0; this.addRel(cl.c, cl.t, Math.round(L.rel * m), 0, `Claim on ${claimName(cl)}`); G.dip.tension = Math.min(100, G.dip.tension + L.ten * m * (cl.c === G.player ? 1 : 0.4));
    if (claimScope(cl) === 'country' || cl.kind === 'any') this.allAddRel(cl.c, -2, k => k !== cl.t);   // nobody likes to see that
    if (cl.rush) { this.allAddRel(cl.c, DEEDV.rush.relations); G.dip.tension = Math.min(100, G.dip.tension + 2); }
    if (L.unrest && G.unrest) for (const h of claimHexes(cl)) if (kinShare(cl.c, h) >= 15) G.unrest[h] = Math.min(100, G.unrest[h] + L.unrest);
    if (cl.step === 4) G.dip.cb.push({ c: cl.c, t: cl.t, region: claimScope(cl) === 'country' ? -1 : cl.region, scope: claimScope(cl), dist: cl.dist, until: G.day + 730 });
    cl.step++; cl.last = G.day;
    const msg = `${cname(cl.c)}: "${LADDER[cl.step - 1].n}" over ${claimName(cl)} (${cname(cl.t)})`;
    logMsg(msg, cl.c === G.player ? 'good' : cl.t === G.player ? 'bad' : 'info', -1);
    if (cl.t === G.player && cl.step >= 3) UI.notify(msg, 'bad');
    if (us) this.claimReport(cl, was, left);
    if (cl.step === 4 && cl.c !== G.player) this.aiCrossroads(cl);
  },
  // our claim in numbers: relations with the owner, tension, unrest there, how a vote would go
  claimLook(cl) { const hs = claimHexes(cl); return { r: this.rel(cl.c, cl.t), t: G.dip.tension, u: hs.reduce((s, h) => s + G.unrest[h], 0) / (hs.length || 1), v: claimVote(cl) }; },
  claimRows(cl, a, b = this.claimLook(cl)) { return [{ k: 'rel:' + cl.t, from: a.r, to: b.r }, { k: 'tension', from: a.t, to: b.t }, { k: 'unrest', n: 'Unrest there', from: a.u, to: b.u, g: 1 }, { k: 'cul', n: 'Votes for us there', from: a.v, to: b.v, g: 1 }].filter(x => Res.shows(x)); },
  claimReport(cl, was, left) {
    const n = cl.step, cb = n === 5 && G.dip.cb.find(x => x.c === cl.c && x.t === cl.t && x.dist === cl.dist), T = (n, from, to, g = 1) => ({ k: 't', n, from, to, g }), next = this.claimWhen(cl, left);
    Res.done(`Claim on ${claimName(cl)}: ${LADDER[n - 1].n.toLowerCase()}`, null, null, 't', { c: cl.t, h: claimHexes(cl)[0], l: [cb ? T('Reason for war', 'no', 'yes') : T('Step', n, `${claimStep(cl)} of 5`), ...this.claimRows(cl, was)], w: next ? [{ t: next.text, l: [T('Step', n + 1, n === 4 ? 'reason for war' : `${n + 2} of 5`, 0)] }] : null, note: cb ? `It holds until ${dateStr(cb.until)}.` : null });
    if (n === 4) this.claimCard(cl);
  },
  // four steps are done: the way on is a decision, so the clock stops
  claimCard(cl) {
    const n = claimName(cl), v = Math.round(claimVote(cl)), path = cl.path, hs = claimHexes(cl), u = Math.round(hs.reduce((s, h) => s + G.unrest[h], 0) / (hs.length || 1)); cl.path = 'war'; const w = this.claimWhen(cl); cl.path = path;
    UI.eventCard({ kind: 'politics', title: `Our claim on ${n} is ripe`, hex: hs[0] ?? -1, text: `Four of five steps are done, and ${cname(cl.t)} knows it. How do we go on? As long as we wait, new rights for our people there can set the claim back.`,
      options: [{ label: 'Demand a referendum', effect: `They answer in 20 days. A vote now: about ${v}% for joining us. If they refuse, we have a reason for war.`, fn: deed('claimPath', cl.id, 'vote') },
        { label: 'Back a breakaway', effect: `They act in 60 days. It works best where unrest is high (now ${u}).`, fn: deed('claimPath', cl.id, 'break') },
        { label: 'Prepare to intervene', effect: `A reason for war ${w ? w.text : 'later'}. New rights there can still set it back.`, fn: deed('claimPath', cl.id, 'war') },
        { label: 'Decide later', effect: 'The three ways stay open in Diplomacy.', fn: () => { } }] });
  },
  claimPath(cl, how) {
    if (!G.dip.claims.includes(cl) || cl.step !== 4 || Ops.find(o => ['askvote', 'vote2', 'breakaway'].includes(o.k) && o.cl === cl.id)) return; cl.path = how;
    if (how === 'vote') Ops.start({ k: 'askvote', c: cl.c, t: cl.t, cl: cl.id, days: 20 }); else if (how === 'break') Ops.start({ k: 'breakaway', c: cl.c, t: cl.t, cl: cl.id, days: 60 }); else cl.prog = 0;
  },
  // hold a referendum in land we occupy (during or after a war)
  referendum(cl) {
    let held = 0, s = 0; const take = [];
    for (const h of M.playable) if (inClaim(cl, h) && G.owner[h] === cl.t && G.ctrl[h] === cl.c) { held++; s += kinShare(cl.c, h); take.push(h); }
    if (!held) return { ok: false, why: 'You must hold land in the claimed area first' };
    const share = s / held + (cl.support || 0);
    const pass = share >= 45 || rnd() < share / 100;
    if (pass) {
      for (const h of take) { G.owner[h] = cl.c; G.integ[h] = 20; }
      this.addRel(cl.c, cl.t, -40, -30); this.allAddRel(cl.c, -15, k => G.pol[k] && G.pol[k].gov === 'dem'); tense(8); dirtyMap = true;
      News.tell('vote', [cl.c, cl.t], `${cname(cl.c)} annexes the parts of ${claimName(cl)} (${cname(cl.t)}) that it holds: ${hexesTxt(take.length)}. Reason: a vote under its army, ${Math.round(share)}% of its people live there. Most countries do not recognise it`, take[0], { quiet: cl.c === G.player, k: cl.t === G.player ? 'bad' : 'info' });
    } else this.addRel(cl.c, cl.t, -10);
    return { ok: pass, share };
  },
  // would the owner allow a vote on leaving?
  voteAcceptance(cl) {
    const c = cl.c, t = cl.t; const r = this.rel(t, c); const v = claimVote(cl);
    let p = 0.12 + (r + 100) / 500 + (Pol.influence(c, t) || 0) / 400;
    if (G.pol[t].gov === 'dem') p += 0.12; if (G.pol[t].gov === 'aut') p -= 0.15;
    if (this.fam(t) === 'nat') p -= 0.2; if (this.fam(t) === 'lib' || this.fam(t) === 'green') p += 0.06;
    if (this.seenPower(t, c) > this.power(t) * 2) p += 0.15;   // better a vote than a war
    if (v > 65) p -= 0.15;                               // they would lose it
    if (claimScope(cl) === 'country') p -= 0.3; if (claimScope(cl) === 'district') p += 0.08;
    return Math.max(0.02, Math.min(0.85, p));
  },
  // a peaceful transfer after an agreed vote
  agreedVote(cl, rigged) {
    let v = Math.max(0, Math.min(100, claimVote(cl) + (rnd() - 0.5) * 10 + (rigged ? 12 : 0)));
    const exposed = rigged && rnd() < 0.35;
    if (exposed) v = 0;
    const hs = claimHexes(cl);
    const pass = v >= 50 && hs.length > 0;
    if (pass) {
      const whole = claimScope(cl) === 'country';
      for (const h of hs) { G.owner[h] = cl.c; G.ctrl[h] = cl.c; G.integ[h] = 45; if (G.unrest) G.unrest[h] = Math.max(0, G.unrest[h] - 20); }
      rebuildIndex();
      for (const u of G.units) if (u.c === cl.t && G.ctrl[u.h] !== cl.t) { const h = nearestOwn(cl.t, u.h); if (h >= 0) { moveUnit(u, h); u.ord = null; u.path = null; } }
      this.addRel(cl.c, cl.t, -20, -10); demRel(cl.c, 3); dirtyMap = true;
      if (whole && G.wars) for (const w of [...G.wars]) if (w.a === cl.t || w.b === cl.t) G.wars = G.wars.filter(x => x !== w);
      News.tell('vote', [cl.c, cl.t], `${claimName(cl)} leaves ${cname(cl.t)} for ${cname(cl.c)}: ${Math.round(v)}% voted for it, and ${hexesTxt(hs.length)} change${hs.length === 1 ? 's' : ''} hands`, hs[0], { quiet: true, k: cl.c === G.player ? 'good' : cl.t === G.player ? 'bad' : 'info' });
    } else {
      this.addRel(cl.c, cl.t, exposed ? -20 : 6);
      if (exposed) { this.allAddRel(cl.c, -15); if (G.pol[cl.c]) G.pol[cl.c].legit -= 10; }
      logMsg(exposed ? `Observers expose vote rigging by ${cname(cl.c)} in ${claimName(cl)}; the result is thrown out` : `${claimScope(cl) === 'country' ? cname(cl.t) : claimName(cl)} votes against joining ${cname(cl.c)} (${Math.round(v)}% for)`, cl.c === G.player ? 'bad' : 'info', hs[0] ?? -1);
    }
    G.dip.claims = G.dip.claims.filter(x => x !== cl);
    if (!pass) Ops.setCool('claim:' + cl.c + ':' + cl.t, 540);
    if (typeof Soc !== 'undefined' && G.so[cl.c]) grp(cl.c, 5, pass ? 10 : -6);
    return { ok: pass, v: Math.round(v), exposed };
  },
  refusedVote(cl) {
    cl.step = LADDER.length; cl.refused = true; cl.path = 'war';
    G.dip.cb.push({ c: cl.c, t: cl.t, region: claimScope(cl) === 'country' ? -1 : cl.region, scope: claimScope(cl), dist: cl.dist, until: G.day + 730, refused: true });
    demRel(cl.c, 2); this.addRel(cl.t, cl.c, -6);
    logMsg(`${cname(cl.t)} refuses a referendum in ${claimName(cl)}. ${cname(cl.c)} now has a reason for war.`, cl.c === G.player || cl.t === G.player ? 'bad' : 'info', -1);
  },
  // a breakaway state that we back but do not annex: a frozen conflict
  breakaway(cl) {
    const hs = claimHexes(cl).filter(h => G.ctrl[h] === cl.t && kinShare(cl.c, h) >= 35);
    if (hs.length < hexesOf(2)) return { ok: false, why: `Too few of our people live in ${claimName(cl)} to hold a breakaway` };
    const unrest = hs.reduce((a, h) => a + G.unrest[h], 0) / hs.length;
    if (unrest < 35 && rnd() < 0.6) return { ok: false, why: `Not enough anger in ${claimName(cl)} yet (unrest ${Math.round(unrest)}). Fund groups and media or run a media campaign first.` };
    if (NC() >= 118) return { ok: false, why: 'The map cannot hold another state' };
    const base = claimScope(cl) === 'district' ? (M.districts[cl.dist] || { n: 'Free' }).n : (M.regions[cl.region] || { n: 'Free' }).n;
    const name = `${base.replace(/ (Oblast|Region|Province|County|Krai)$/i, '')} People's Republic`;
    hs.sort((a, b) => G.pop[b] - G.pop[a]);
    const i = addCountry({ parent: cl.t, name, col: '#7a5f4a', cap: hs[0], pop: Math.round(hs.reduce((a, h) => a + G.pop[h], 0)), cul: natCul(cl.c), gov: 'hyb', kind: 'breakaway', gdpShare: Math.max(0.005, hs.length / Math.max(1, M.countries[cl.t].hexes) * 0.6), leaderTitle: 'Leader', leader: makeName(cl.c), party: name + ' Front', fam: 'nat' });
    if (i < 0) return { ok: false, why: 'The breakaway failed to organise' };
    for (const h of hs) { G.owner[h] = i; G.ctrl[h] = i; G.integ[h] = 60; G.unrest[h] = Math.max(0, G.unrest[h] - 30); }
    rebuildIndex();
    for (const u of G.units) if (u.c === cl.t && G.ctrl[u.h] === i) { const h = nearestOwn(cl.t, u.h); if (h >= 0) { moveUnit(u, h); u.ord = null; u.path = null; } }
    const n = Math.max(1, Math.min(5, Math.round(hs.length * STEP * STEP / 4)));
    for (let k = 0; k < n; k++) addUnit(i, 'infantry', hs[k % hs.length], { men: 3500, org: 0.85, exp: 0.15 });
    G.cs[i].mp = 15000;
    this.setBase(i, cl.t, -75); this.setBase(i, cl.c, 85);
    G.dip.allies.push([cl.c, i]);
    G.dip.recog = G.dip.recog || []; G.dip.recog.push([cl.c, i]);
    G.dip.frozen = G.dip.frozen || []; G.dip.frozen.push({ b: i, p: cl.t, s: cl.c, d: G.day });
    G.dip.cb.push({ c: cl.t, t: i, region: -1, scope: 'country', until: G.day + 3650 });
    this.addRel(cl.c, cl.t, -30, -15, 'Breakaway'); demRel(cl.c, -6); G.dip.tension = Math.min(100, G.dip.tension + 5);
    G.dip.claims = G.dip.claims.filter(x => x !== cl);
    dirtyMap = true;
    News.tell('born', [cl.t, cl.c], `${name} breaks away from ${cname(cl.t)} with ${hexesTxt(hs.length)}. Reason: unrest of ${Math.round(unrest)}, and ${cname(cl.c)} backs it. The front is frozen`, hs[0], { quiet: true, k: cl.t === G.player ? 'bad' : cl.c === G.player ? 'good' : 'info' });
    if (cl.t === G.player) UI.eventCard({ kind: 'war', title: `${name} breaks away`, hex: hs[0], text: `Backed by ${cname(cl.c)}, ${hs.length} of our hexes have declared independence as ${name}. ${cname(cl.c)} guarantees it. Nobody is shooting yet.`,
      options: [{ label: 'Accept the frozen front for now', effect: 'No war. We keep a reason for war to take it back for ten years.', fn: () => { } },
        { label: 'Retake it by force', effect: `War with ${name}, and most likely with ${cname(cl.c)}, which guarantees it.`, fn: deed('declare', i) }] });
    return { ok: true, i, n: hs.length };
  },
  // a breakaway we back can vote to join us after a year
  unionVote(s, b) {
    const f = (G.dip.frozen || []).find(x => x.b === b && x.s === s); if (!f) return { ok: false, why: 'Not a breakaway we back' };
    const hs = M.playable.filter(h => G.owner[h] === b);
    for (const h of hs) { G.owner[h] = s; if (G.ctrl[h] === b) G.ctrl[h] = s; G.integ[h] = 40; }
    for (const u of G.units) if (u.c === b) u.c = s;
    for (const w of G.wars) { if (w.a === b) w.a = s; if (w.b === b) w.b = s; }
    G.dip.frozen = G.dip.frozen.filter(x => x !== f);
    G.dip.cb.push({ c: f.p, t: s, region: -1, scope: 'country', until: G.day + 3650 });
    this.addRel(s, f.p, -25, -15); this.allAddRel(s, -10, k => k !== b); G.dip.tension = Math.min(100, G.dip.tension + 6);
    rebuildIndex(); dirtyMap = true;
    News.tell('vote', [s, f.p], `${cname(b)} joins ${cname(s)}, which has backed it since it broke away from ${cname(f.p)}. ${hexesTxt(hs.length)} change${hs.length === 1 ? 's' : ''} hands. Most of Europe calls it an annexation`, hs[0] ?? -1, { quiet: s === G.player, k: f.p === G.player ? 'bad' : 'info' });
    return { ok: true, n: hs.length };
  },
  // AI claimants choose their path at the crossroads
  aiCrossroads(cl) {
    const c = cl.c, t = cl.t; const strong = this.power(c) > this.seenPower(c, t) * 1.6; const fam = this.fam(c);
    const unrest = (() => { const hs = claimHexes(cl).filter(h => kinShare(c, h) >= 35); return hs.length ? hs.reduce((a, h) => a + G.unrest[h], 0) / hs.length : 0; })();
    let path = 'vote';
    if (strong && (fam === 'nat' || G.pol[c].gov === 'aut') && rnd() < 0.6) path = 'war';
    else if (unrest > 45 && rnd() < 0.5 && (G.pol[c].gov !== 'dem' || (typeof World2 !== 'undefined' && World2.flash(c, t)))) path = 'break';
    cl.path = path;
    if (path === 'vote') Ops.start({ k: 'askvote', c, t, cl: cl.id, days: 25 + rnd() * 15 });
    if (path === 'break') Ops.start({ k: 'breakaway', c, t, cl: cl.id, days: 50 + rnd() * 30 });
  },
  /* ------------------------------------------------ foreign investment buys influence */
  influence(c, t) { return (G.dip.inv && G.dip.inv[c] && G.dip.inv[c][t]) || 0; },
  addInfluence(c, t, v) { G.dip.inv = G.dip.inv || {}; const o = G.dip.inv[c] = G.dip.inv[c] || {}; o[t] = Math.max(0, Math.min(100, (o[t] || 0) + v)); },
});

/* ---------------------------------------------------------------- operations for claims */
Object.assign(OPX, {
  askvote: {
    label: o => { const cl = G.dip.claims.find(x => x.id === o.cl); return `Asking ${cname(o.t)} for a referendum in ${cl ? claimName(cl) : 'the claimed area'}`; },
    run(o) {
      const cl = G.dip.claims.find(x => x.id === o.cl); if (!cl) return;
      if (atWar(o.c, o.t)) return Ops.say(o, 'Talks about a referendum ended: you are at war', 'bad');
      if (o.t === G.player) {
        const v = Math.round(claimVote(cl));
        return UI.eventCard({ kind: 'diplomacy', title: `${cname(o.c)} demands a referendum`, text: `${cname(o.c)} wants a vote in ${claimName(cl)} on joining it. Polls give about ${v}% for leaving.`,
          options: [{ label: 'Allow the vote', effect: v >= 50 ? 'We will probably lose the area, but peacefully and with credit abroad.' : 'We will probably win it, and the claim ends.', fn: deed('allowVote', o.c, cl.id) },
            { label: 'Refuse', effect: `${cname(o.c)} gets a reason for war over ${claimName(cl)}.`, fn: deed('refuseVote', cl.id) }], hex: claimHexes(cl)[0] ?? -1 });
      }
      if (rnd() < Pol.voteAcceptance(cl)) {
        if (o.c === G.player) Res.done(`Referendum in ${claimName(cl)}: they agree`, null, null, 't', { c: o.t, h: claimHexes(cl)[0], l: [{ k: 't', n: 'Their answer', from: '', to: 'yes', g: 1 }], w: [{ t: `vote on ${dateStr(G.day + 30)}, about`, l: [{ k: 'cul', n: 'Votes for us', to: claimVote(cl), g: claimVote(cl) >= 50 ? 1 : -1 }] }] });
        Ops.say(o, `${cname(o.t)} agrees to a referendum in ${claimName(cl)}. The vote is in 30 days.`, 'good', claimHexes(cl)[0]);
        Ops.start({ k: 'vote2', c: o.c, t: o.t, cl: cl.id, days: 30 });
        if (o.c !== G.player) logMsg(`${cname(o.t)} agrees to a referendum in ${claimName(cl)} demanded by ${cname(o.c)}`, 'info', -1);
      } else {
        Pol.refusedVote(cl);
        if (o.c === G.player) Res.done(`Referendum in ${claimName(cl)}: they refuse`, null, null, 't', { c: o.t, h: claimHexes(cl)[0], bad: true, l: [{ k: 't', n: 'Their answer', from: '', to: 'no', g: -1 }, { k: 't', n: 'Reason for war', from: 'no', to: 'yes', g: 1 }], note: `It holds until ${dateStr(G.day + 730)}.` });
        Ops.say(o, `${cname(o.t)} refuses a referendum in ${claimName(cl)}. You now have a reason for war over it for two years.`, 'bad', claimHexes(cl)[0]);
      }
    },
  },
  vote2: {
    label: o => { const cl = G.dip.claims.find(x => x.id === o.cl); return `Referendum in ${cl ? claimName(cl) : 'the claimed area'}`; },
    run(o) {
      const cl = G.dip.claims.find(x => x.id === o.cl); if (!cl) return;
      const us = o.c === G.player || o.t === G.player, name = claimName(cl), h = claimHexes(cl)[0], a = us ? Res.snap({ c: o.c === G.player ? o.t : o.c }) : null, r = Pol.agreedVote(cl, o.rig);
      if (us) {
        const mine = o.c === G.player; hexListsDirty(); Res.done(`Vote in ${name}: ${r.exposed ? 'thrown out' : `${r.v}% for ${mine ? 'us' : cname(o.c)}`}`, a, Res.snap({ c: mine ? o.t : o.c }), 'hexes', { h, bad: r.ok !== mine });
        UI.eventCard({ kind: r.ok === mine ? 'good' : 'bad', title: r.exposed ? 'Vote rigging exposed' : r.ok ? `${claimName(cl)} votes to leave` : `${claimName(cl)} votes to stay`,
          text: r.exposed ? 'International observers caught our people stuffing ballots. The result is void, and the world is angry.' : `${r.v}% voted to join ${cname(o.c)}. ${r.ok ? `The area passes peacefully to ${cname(o.c)}.` : `It stays in ${cname(o.t)} and the claim ends.`}`,
          options: [{ label: 'Understood', effect: '', fn: () => { } }], hex: -1 });
      }
    },
  },
  breakaway: {
    label: o => { const cl = G.dip.claims.find(x => x.id === o.cl); return `Organising a breakaway in ${cl ? claimName(cl) : 'the claimed area'}`; },
    run(o) {
      const cl = G.dip.claims.find(x => x.id === o.cl); if (!cl) return;
      const a = o.c === G.player ? Pol.claimLook(cl) : null, their = ownHexes(cl.t).length, r = Pol.breakaway(cl);
      if (!r.ok) { cl.path = null; if (a) Res.done(`Breakaway in ${claimName(cl)}: it failed`, null, null, 't', { c: cl.t, h: claimHexes(cl)[0], bad: true, l: [], note: `${r.why}.`.replace(/\.\.$/, '.') }); return Ops.say(o, r.why, 'bad', claimHexes(cl)[0]); }
      if (a) Res.done(`${cname(r.i)} breaks away`, null, null, 't', { c: r.i, h: M.countries[r.i].cap, l: [{ k: 't', n: 'Their land, hexes', from: `${their}`, to: `${their - r.n}`, g: 1 }, { k: 'rel:' + cl.t, from: a.r, to: Pol.rel(o.c, cl.t) }, { k: 'tension', from: a.t, to: G.dip.tension }], note: 'We guarantee it. After a year it can vote to join us.' });
      Ops.say(o, `${cname(r.i)} has declared independence with our backing (${hexesTxt(r.n)}). We guarantee it; the front is frozen.`, 'good', M.countries[r.i].cap);
    },
  },
  finvest: {
    label: o => `Investing in ${cname(o.t)}`,
    run(o) {
      if (atWar(o.c, o.t)) return Ops.say(o, `The investment in ${cname(o.t)} was cancelled: you are at war`, 'bad');
      const i0 = Pol.influence(o.c, o.t), r0 = Pol.rel(o.c, o.t); const V = DEEDV.invest; Pol.addInfluence(o.c, o.t, V.influence); Pol.addRel(o.c, o.t, V.relations, V.stays, 'Investment');
      if (G.ec[o.t]) G.ec[o.t].prod *= 1 + V.output;
      if (o.c === G.player) Res.done(`Investment in ${cname(o.t)} is done`, null, null, 'infl2', { c: o.t, h: M.countries[o.t].cap, l: [{ k: 'infl2', from: i0, to: Pol.influence(o.c, o.t) }, { k: 'rel:' + o.t, from: r0, to: Pol.rel(o.c, o.t) }], note: 'Influence helps votes, deals and claims. It fades by 0.6 a month.' });
      Ops.say(o, `Our investment in ${cname(o.t)} is done. Influence there: ${Math.round(Pol.influence(o.c, o.t))}.`, 'good', M.countries[o.t].cap);
    },
  },
  union: {
    label: o => `Union vote in ${cname(o.t)}`,
    run(o) { const a = o.c === G.player ? Res.snap() : null, h = M.countries[o.t].cap, r = Pol.unionVote(o.c, o.t); if (r.ok && a) { hexListsDirty(); Res.done(`${cname(o.t)} joins us`, a, Res.snap(), 'hexes', { h }); } if (r.ok) Ops.say(o, `${cname(o.t)} has joined us (${hexesTxt(r.n)}). Expect anger abroad.`, 'good', h); },
  },
});

// a media campaign for our kin: a spy operation that only works where we press a claim
(function () {
  const plan = Pol.spyPlan.bind(Pol), resolve = Pol.spyResolve.bind(Pol);
  Pol.spyPlan = function (c, t, kind) {
    const p = plan(c, t, kind);
    if (kind === 'kin' && p.ok && !G.dip.claims.some(x => x.c === c && x.t === t)) { p.ok = false; p.why = 'You need a claim on them first'; }
    return p;
  };
  Pol.spyResolve = function (o, quiet) {
    if (o.a !== 'kin') return resolve(o, quiet);
    const ok = rnd() < o.ch; const caught = rnd() < o.risk;
    const cls = G.dip.claims.filter(x => x.c === o.c && x.t === o.t);
    let msg;
    if (ok && cls.length) {
      for (const cl of cls) { cl.support = Math.min(25, (cl.support || 0) + 6); if (cl.step < LADDER.length && !(cl.step === 4 && cl.path !== 'war')) cl.prog = Math.min(0.99, cl.prog + 0.3); for (const h of claimHexes(cl)) if (kinShare(o.c, h) >= 15) G.unrest[h] = Math.min(100, G.unrest[h] + 6); }
      msg = `Our media campaign in ${cname(o.t)} works: support for joining us in ${cls.map(claimName).join(', ')} rises`;
    } else msg = `The media campaign in ${cname(o.t)} fell flat`;
    if (caught) { Pol.addRel(o.c, o.t, -12); if (o.c === G.player) G.dip.spy[o.c].net[o.t] = Math.max(0, (G.dip.spy[o.c].net[o.t] || 0) - 25); msg += `. ${cname(o.t)} exposed the people behind it`; }
    if (o.c === G.player && !quiet) logMsg(msg, ok ? 'good' : 'bad');
    return { ok, caught, msg };
  };
})();

// influence fades slowly; frozen conflicts wake up now and then
const ClaimsMonthly = function () {
  const inv = G.dip.inv || {};
  for (const c in inv) for (const t in inv[c]) inv[c][t] = Math.max(0, inv[c][t] - 0.6);
  // a finished claim stays a reason for war as long as it is pressed
  for (const cl of G.dip.claims) if (cl.c === G.player && cl.step >= LADDER.length) { const cb = G.dip.cb.find(x => x.c === cl.c && x.t === cl.t && x.region === (claimScope(cl) === 'country' ? -1 : cl.region) && x.dist === cl.dist); if (cb) cb.until = Math.max(cb.until, G.day + 60); else G.dip.cb.push({ c: cl.c, t: cl.t, region: claimScope(cl) === 'country' ? -1 : cl.region, scope: claimScope(cl), dist: cl.dist, until: G.day + 60 }); }
  // the size of a new state is known from the day after it is founded
  G.dip.frozen = (G.dip.frozen || []).filter(f => f.b < NC() && M.countries[f.b] && ownHexes(f.b).length > 0);
  for (const cl of [...G.dip.claims]) if (!claimHexes(cl).length && !G.ops.some(o => o.cl === cl.id)) {
    G.dip.claims = G.dip.claims.filter(x => x !== cl);
    if (cl.c === G.player) UI.notify(`Our claim on ${claimName(cl)} is settled: ${cname(cl.t)} holds nothing there any more`, 'good');
  }
};
