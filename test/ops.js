/* Europe 2026 — timed operations, cooldowns, goals, story beats and sound */
'use strict';

/* ---------------------------------------------------------------- sound: small synthesised cues, no files */
const Snd = {
  ctx: null, on: true,
  init() { try { this.on = localStorage.getItem(STORE + '-sound') !== '0'; } catch (e) { } },
  set(v) { this.on = v; try { localStorage.setItem(STORE + '-sound', v ? '1' : '0'); } catch (e) { } },
  ac() {
    if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.ctx = new A(); }
    if (this.ctx.state !== 'running') this.ctx.resume();
    // the sound system costs battery even when silent: switch it off a few seconds after the last sound
    clearTimeout(this.off); this.off = setTimeout(() => this.sleep(), 4000);
    return this.ctx;
  },
  sleep() { clearTimeout(this.off); if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  tone(f, t0, dur, type, vol, f2) {
    const a = this.ctx, now = a.currentTime + t0;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now); if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + dur);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(vol, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(a.destination); o.start(now); o.stop(now + dur + 0.03);
  },
  play(k) {
    if (!this.on || typeof window === 'undefined') return;
    try {
      if (!this.ac()) return;
      if (k === 'tap') this.tone(1250, 0, 0.035, 'sine', 0.02);
      else if (k === 'good') { this.tone(660, 0, 0.11, 'triangle', 0.05); this.tone(990, 0.08, 0.2, 'triangle', 0.045); }
      else if (k === 'bad') this.tone(320, 0, 0.26, 'sawtooth', 0.02, 170);
      else if (k === 'card') { this.tone(523, 0, 0.14, 'triangle', 0.045); this.tone(784, 0.1, 0.24, 'triangle', 0.04); }
      else if (k === 'start') this.tone(520, 0, 0.09, 'triangle', 0.035, 700);
      else if (k === 'war') { this.tone(110, 0, 0.4, 'sine', 0.14, 55); this.tone(82, 0.3, 0.5, 'sine', 0.12, 45); }
      else if (k === 'goal') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.085, 0.22, 'triangle', 0.045));
    } catch (e) { }
  },
};

/* ---------------------------------------------------------------- timed operations */
const SPY_DAYS = { intel: 20, tech: 60, sabotage: 45, opp: 60, rebels: 75, vote: 45, frame: 90, coup: 120, probe: 30 };
const PROJ_DAYS = { fort: 90, port: 150, mine: 210, univ: 300 };
const DEAL = { trade: ['a trade agreement', 10], nap: ['a non-aggression pact', 14], alliance: ['an alliance', 21], join: ['bloc membership', 14] };
const Ops = {
  ensure() { if (!G.ops) G.ops = []; if (!G.cool) G.cool = {}; if (!G.opSeq) G.opSeq = 1; },
  start(o) {
    this.ensure();
    o.id = G.opSeq++; o.s = G.day; o.e = G.day + Math.max(1, Math.round(o.days)); delete o.days;
    G.ops.push(o);
    if (o.c === G.player) { Snd.play('start'); UI.opsChanged = true; }
    return o;
  },
  mine(pred) { return (G.ops || []).filter(o => o.c === G.player && (!pred || pred(o))); },
  find(pred) { return (G.ops || []).find(pred); },
  left(o) { return Math.max(0, o.e - G.day); },
  frac(o) { return Math.min(1, Math.max(0, (G.day - o.s) / Math.max(1, o.e - o.s))); },
  cool(key) { const t = (G.cool || {})[key]; return t && t > G.day ? t - G.day : 0; },
  setCool(key, days) { this.ensure(); G.cool[key] = G.day + days; },
  label(o) {
    const t = o.t;
    switch (o.k) {
      case 'spy': return o.a === 'probe' ? 'Investigating the 2025 sabotage' : `${SPY_ACTS[o.a].n}: ${cname(t)}`;
      case 'envoy': return `Envoy to ${cname(t)}: ${DEAL[o.deal][0]}`;
      case 'askJoin': { const B = G.dip.blocs.find(b => b.id === o.b); return `Asking to join ${B ? B.name : 'a bloc'}`; }
      case 'sanc': return `Preparing sanctions on ${cname(t)}`;
      case 'law': return `Parliament debates: ${LAWS[o.to].n}`;
      case 'merc': return 'Mercenary brigade on its way';
      case 'proj': return `${PROJECTS[o.p].n} at ${nearPlaceName(o.h)}`;
      case 'refer': { const cl = G.dip.claims.find(x => x.id === o.cl); return `Referendum in ${cl ? claimName(cl) : 'the region'}`; }
      case 'peace': return `Peace talks with ${cname(t)}`;
      case 'retort': return `${cname(t)} is deciding how to answer`;
      default: return o.k;
    }
  },
  tick() {
    this.ensure(); Parties.votes();
    if (!G.ops.length) return;
    const due = G.ops.filter(o => o.e <= G.day);
    if (!due.length) return;
    G.ops = G.ops.filter(o => o.e > G.day);
    for (const o of due) { try { this.resolve(o); } catch (e) { console.error('op', o.k, e); } }
    UI.opsChanged = true;
    if (UI.tab) UI.render();
  },
  say(o, text, kind, hex = -1) {
    if (o.c !== G.player) return;
    UI.notify(text, kind, hex); logMsg(text, kind === 'bad' ? 'bad' : kind === 'good' ? 'good' : 'info', hex);
  },
  resolve(o) {
    const c = o.c, t = o.t;
    if (o.k === 'spy') return Pol.spyResolve(o);
    if (o.k === 'envoy') {
      if (atWar(c, t)) return this.say(o, `Talks with ${cname(t)} ended: you are at war`, 'bad');
      const B = o.b ? G.dip.blocs.find(b => b.id === o.b) : null;
      const r = Pol.propose(c, t, o.deal, B);
      if (r.ok) this.say(o, `${cname(t)} accepts ${DEAL[o.deal][0]}${B ? ' in ' + B.name : ''}`, 'good', M.countries[t].cap);
      else this.say(o, `${cname(t)} turns down ${DEAL[o.deal][0]}: ${r.why}`, 'bad');
      return;
    }
    if (o.k === 'askJoin') {
      const B = G.dip.blocs.find(b => b.id === o.b); if (!B) return;
      const need = B.kind === 'union' ? 30 : 45;
      const no = B.members.filter(m => Pol.rel(c, m) < need);
      if (!no.length && !B.members.some(m => atWar(c, m))) { B.members.push(c); const fresh = B.members.filter(m => m !== c && Pol.newPartner(c, m)); for (const m of fresh) Pol.addRel(c, m, 5, 0, 'Partners in ' + B.name); this.say(o, `You joined ${B.name}${fresh.length ? '. Relations +5 with ' + fresh.map(cname).join(', ') : '. No new relations: you were partners less than five years ago'}`, 'good'); }
      else this.say(o, `${B.name} said no: ${no.map(cname).join(', ')} want relations of ${need} or more`, 'bad');
      return;
    }
    if (o.k === 'sanc') {
      const text = Pol.sanction(c, t) || `Sanctions on ${cname(t)} are in force`; Pol.addRel(c, t, -15, 0, 'Sanctions');
      this.say(o, text, 'good', M.countries[t].cap);
      if (c === G.player) Ops.start({ k: 'retort', c, t, why: 'sanc', days: 4 + rnd() * 8 });
      return;
    }
    if (o.k === 'law') {
      const ok = Soc.canChangeLaw(c, o.to);
      if (ok.ok) { const men = Soc.lawText(c, o.to); Soc.setLaw(c, o.to); this.say(o, `Parliament approved: ${LAWS[o.to].n}${men ? '. ' + men : ''}`, 'good'); }
      else { if (G.so[c]) stab(c, -2); this.say(o, `Parliament rejected ${LAWS[o.to].n}: ${ok.why}`, 'bad'); }
      return;
    }
    if (o.k === 'merc') {
      const h = trainHex(c, c === G.player ? G.rally : null); if (h < 0) return this.say(o, 'The mercenaries found nowhere to land', 'bad');
      const u = addUnit(c, 'infantry', h, { org: 0.85, exp: 0.4 }); u.merc = 1;
      if (G.dip) for (let k = 0; k < NC(); k++) if (k !== c && G.pol[k] && G.pol[k].gov === 'dem') Pol.addRel(c, k, -2);
      dirtyMap = true;
      return this.say(o, `A mercenary brigade has arrived at ${nearPlaceName(h)}`, 'good', h);
    }
    if (o.k === 'proj') {
      if (G.owner[o.h] !== c) return this.say(o, `Work on the ${PROJECTS[o.p].n.toLowerCase()} stopped: we lost the land`, 'bad');
      Econ.projectDone(c, o.p, o.h); dirtyMap = true;
      return this.say(o, `${PROJECTS[o.p].n} finished at ${nearPlaceName(o.h)}`, 'good', o.h);
    }
    if (o.k === 'refer') {
      const cl = G.dip.claims.find(x => x.id === o.cl); if (!cl) return;
      const r = Pol.referendum(cl); dirtyMap = true;
      if (r.ok) this.say(o, `Referendum passed in ${claimName(cl)} (${Math.round(r.share || 0)}% of our people there). The land you hold is annexed.`, 'good');
      else this.say(o, r.why || `The referendum in ${claimName(cl)} failed`, 'bad');
      return;
    }
    if (o.k === 'peace') {
      if (!findWar(c, t)) return;
      if (o.spec && typeof Peace !== 'undefined') {
        const d = Peace.build(c, t, o.spec), r = Peace.evaluate(d);
        if (r.ok) { Peace.apply(d); this.say(o, `Peace with ${cname(t)}: they accepted our terms`, 'good'); Snd.play('goal'); }
        else this.say(o, `${cname(t)} rejected our terms (we asked ${Math.round(r.ask)}, they would give ${Math.round(r.give)}). The war goes on.`, 'bad');
        return;
      }
      const r = peaceAcceptance(c, t, o.kind);
      if (r.ok) { makePeace(c, t, o.kind); this.say(o, `Peace with ${cname(t)}: talks succeeded`, 'good'); Snd.play('goal'); }
      else this.say(o, `${cname(t)} walked out of the talks. The war goes on.`, 'bad');
      return;
    }
    if (o.k === 'retort') return Pol.retort(t, c, o.why);
  },
};

/* ---------------------------------------------------------------- goals: short missions with rewards */
function myHexCount(c) { let n = 0; for (const h of M.playable) if (G.ctrl[h] === c) n++; return n; }
function regionUnrest(c, r) { let s = 0, n = 0; for (const h of M.playable) if (M.region[h] === r && G.owner[h] === c) { s += G.unrest[h]; n++; } return n ? s / n : 0; }
const deficitNow = (c = G.player) => -(G.ec[c].last.balance || 0) / G.ec[c].gdp * 100;   // in percent of GDP
const GOALS = {
  friend: { n: 'Win a friend', days: 300,
    setup(c) { const ns = Pol.neighbours(c).filter(k => !atWar(c, k) && Pol.rel(c, k) > -15 && Pol.rel(c, k) < 55 && M.countries[k].hexes > 20); if (!ns.length) return null; const t = ns[Math.floor(rnd() * ns.length)]; const r = Pol.rel(c, t); return { t, from: r, to: Math.min(85, r + 25) }; },
    text: d => `Raise relations with ${cname(d.t)} to ${d.to} (now ${Pol.rel(G.player, d.t)})`, hint: 'Improve relations, trade, aid',
    prog: (c, d) => (Pol.rel(c, d.t) - d.from) / (d.to - d.from),
    reward: 'Legitimacy +4, and they stay friendlier for good', win(c, d) { G.pol[c].legit += 4; Pol.addRel(c, d.t, 0, 10); } },
  market: { n: 'Open new markets', days: 240,
    setup(c) { const n = G.dip.trade.filter(x => x[0] === c || x[1] === c).length; return n < 6 ? { from: n } : null; },
    text: () => 'Sign a trade agreement with any country', hint: 'Countries need relations of 15 or more',
    prog: (c, d) => G.dip.trade.filter(x => x[0] === c || x[1] === c).length > d.from ? 1 : 0,
    reward: 'Industry and business +6, output +0.5%', win(c) { grp(c, 1, 6); G.ec[c].prod *= 1.005; } },
  budget: { n: 'Fix the budget', days: 365, hold: 180, val: () => `the deficit is ${deficitNow().toFixed(1)}% of GDP`,
    setup(c) { const b = -deficitNow(c); return b < -3 ? { from: b } : null; },
    text: () => `Bring the deficit under 3% of GDP and hold it there for six months (now ${deficitNow().toFixed(1)}%)`, hint: 'Taxes, welfare and military sliders in Economy',
    prog: (c, d) => (-deficitNow(c) - d.from) / (-3 - d.from),
    reward: 'Stability +3, legitimacy +3, business +5', win(c) { stab(c, 3); G.pol[c].legit += 3; grp(c, 1, 5); } },
  calm: { n: 'Calm the country', days: 300,
    setup(c) { const s = G.so[c].stab; return s < 66 ? { from: s, to: Math.min(75, Math.round(s + 10)) } : null; },
    text: d => `Raise stability to ${d.to} (now ${Math.round(G.so[G.player].stab)})`, hint: 'Welfare, fewer protests, keep groups happy',
    prog: (c, d) => (G.so[c].stab - d.from) / (d.to - d.from),
    reward: 'Legitimacy +5', win(c) { G.pol[c].legit += 5; } },
  army: { n: 'Strengthen the army', days: 270,
    setup(c) { const n = G.units.filter(u => u.c === c).length; return { from: n, to: n + Math.max(2, Math.round(n * 0.12)) }; },
    text: d => `Field ${d.to} brigades (now ${G.units.filter(u => u.c === G.player).length})`, hint: 'Train in Military; manpower comes from conscription',
    prog: (c, d) => (G.units.filter(u => u.c === c).length - d.from) / (d.to - d.from),
    reward: 'All brigades gain experience; armed forces +6', win(c) { for (const u of G.units) if (u.c === c) u.exp = Math.min(1, u.exp + 0.06); grp(c, 0, 6); } },
  science: { n: 'Lead in technology', days: 420,
    setup(c) { return { from: G.ec[c].tech.length }; },
    text: d => `Finish 2 technologies (${G.ec[G.player].tech.length - d.from} of 2)`, hint: 'Education spending speeds research',
    prog: (c, d) => (G.ec[c].tech.length - d.from) / 2,
    reward: 'Free research points; urban professionals +5', win(c) { G.ec[c].rpBank = (G.ec[c].rpBank || 0) + 300; grp(c, 6, 5); } },
  eyes: { n: 'Eyes abroad', days: 240,
    setup(c) { const ns = Pol.neighbours(c).filter(k => M.countries[k].hexes > 20).sort((a, b) => Pol.rel(c, a) - Pol.rel(c, b)); const t = ns[0]; if (t === undefined) return null; const net = (G.dip.spy[c].net[t] || 0); return net < 30 ? { t } : null; },
    text: d => `Build a spy network of 40 in ${cname(d.t)} (now ${Math.round(G.dip.spy[G.player].net[d.t] || 0)})`, hint: 'Intelligence budget, then assign agents on their page',
    prog: (c, d) => (G.dip.spy[c].net[d.t] || 0) / 40,
    reward: 'A full intelligence picture of them for a year', win(c, d) { (G.intel = G.intel || {})[d.t] = G.day + 365; } },
  order: { n: 'Restore order', days: 300,
    setup(c) { const byR = new Map(); for (const h of M.playable) if (G.owner[h] === c && G.ctrl[h] === c) { const r = M.region[h]; const o = byR.get(r) || [0, 0]; o[0] += G.unrest[h]; o[1]++; byR.set(r, o); } let best = -1, bu = 28; for (const [r, o] of byR) if (o[1] >= 3 && o[0] / o[1] > bu) { bu = o[0] / o[1]; best = r; } return best >= 0 ? { r: best, from: bu } : null; },
    text: d => `Bring unrest in ${M.regions[d.r].n} under 15 (now ${Math.round(regionUnrest(G.player, d.r))})`, hint: 'An investment programme there, a state of emergency, the National unity plan, higher stability',
    prog: (c, d) => (d.from - regionUnrest(c, d.r)) / (d.from - 15),
    reward: 'Stability +3 and faster integration there', win(c, d) { stab(c, 3); for (const h of M.playable) if (M.region[h] === d.r && G.owner[h] === c) G.integ[h] = Math.min(100, G.integ[h] + 15); } },
  hold: { n: 'Hold the line', days: 120, atEnd: true,
    setup(c) { return enemiesOf(c).length ? { from: myHexCount(c) } : null; },
    text: d => `Lose no more than 2% of the land you hold for 4 months (${Math.round((1 - myHexCount(G.player) / d.from) * 1000) / 10}% lost)`, hint: 'Armies holding the front, forts',
    prog: () => 0, ok: (c, d) => myHexCount(c) >= d.from * 0.98,
    reward: 'War support +10, legitimacy +3', win(c) { G.so[c].warSup = Math.min(100, G.so[c].warSup + 10); G.pol[c].legit += 3; } },
  take: { n: 'Take a city', days: 150,
    setup(c) {
      const en = new Set(enemiesOf(c)); if (!en.size) return null;
      const front = []; for (const h of M.playable) if (en.has(G.ctrl[h]) && M.terrain[h] === 5) { let near = false; for (let k = 0; k < 6 && !near; k++) { const j = M.nb[h * 6 + k]; if (j >= 0) for (let q = 0; q < 6; q++) { const z = M.nb[j * 6 + q]; if (z >= 0 && G.ctrl[z] === c) { near = true; break; } } } if (near) front.push(h); }
      if (!front.length) return null; return { h: front[Math.floor(rnd() * front.length)] };
    },
    text: d => `Capture ${nearPlaceName(d.h)}`, hint: 'Select brigades and attack, or draw an offensive',
    prog: (c, d) => G.ctrl[d.h] === c ? 1 : 0,
    reward: 'War support +8, legitimacy +4, nationalists +5', win(c) { G.so[c].warSup = Math.min(100, G.so[c].warSup + 8); G.pol[c].legit += 4; grp(c, 5, 5); } },
  election: { n: 'Win the election', atEnd: true,   // judged by the vote itself, on whatever day it is held
    setup(c) { const p = G.pol[c]; if (p.gov === 'aut' || p.susp || p.next < 0 || p.next - G.day < 60 || p.next - G.day > 420) return null; return { party: p.parties[p.lead].n, end: p.next }; },
    text: d => `Keep ${d.party} in power at the election on ${dateStr(G.pol[G.player].next)}`, hint: 'Growth, stability, campaigns in Politics',
    prog: () => 0,
    judge(c, d, g) {
      const p = G.pol[c]; if (p.last && p.last.d > g.s) return p.parties[p.lead] && p.parties[p.lead].n === d.party ? 'won' : 'missed';
      if (p.gov === 'aut' || p.susp || p.next < 0) return 'gone'; g.e = p.next; return null;
    },
    said: (c, d, how, l) => { const p = G.pol[c], r = p.last && p.last.res.find(x => x.n === d.party), v = r ? ` with ${r.v}%` : ''; return how === 'gone' ? 'there is no election any more' : how === 'won' ? `${d.party} stays in government${v}. Legitimacy ${l} to ${Math.round(p.legit)}` : `${d.party} lost the election${v}`; },
    reward: 'Legitimacy +6', win(c) { G.pol[c].legit += 6; } },
  growth: { n: 'Grow the economy', days: 365,
    setup(c) { return { from: G.ec[c].gdp }; },
    text: d => `Grow GDP by 3% (now ${((G.ec[G.player].gdp / d.from - 1) * 100).toFixed(1)}%)`, hint: 'Infrastructure, programmes, low inflation',
    prog: (c, d) => (G.ec[c].gdp / d.from - 1) / 0.03,
    reward: 'Business +5, legitimacy +3', win(c) { grp(c, 1, 5); G.pol[c].legit += 3; } },
  truth: { n: 'Find the saboteur', days: 360,
    setup(c) { const m = G.dip.mystery; if (m.revealed) return null; const p = m.prog[c] || 0; return p < 80 ? { from: p, to: Math.min(100, Math.round(p + 30)) } : null; },
    text: d => `Take the investigation of the 2025 sabotage to ${d.to}% (now ${Math.round(G.dip.mystery.prog[G.player] || 0)}%)`, hint: 'Investigate in Diplomacy',
    prog: (c, d) => ((G.dip.mystery.prog[c] || 0) - d.from) / (d.to - d.from),
    reward: 'Legitimacy +3, counter-intelligence improves', win(c) { G.pol[c].legit += 3; G.ec[c].intel += 0.03; } },
  bloc: { n: 'Find partners', days: 300,
    setup(c) { return G.dip.blocs.some(b => b.members.includes(c)) ? null : {}; },
    text: () => 'Join or found a bloc with at least one other member', hint: 'Diplomacy: ask to join, or found one and invite',
    prog: c => G.dip.blocs.some(b => b.members.includes(c) && b.members.length >= 2) ? 1 : 0,
    reward: 'Stability +2, members like you more', win(c) { stab(c, 2); for (const B of G.dip.blocs) if (B.members.includes(c)) for (const m of B.members) Pol.addRel(c, m, 6); } },
  invest: { n: 'Invest at home', days: 180,
    setup(c) { return { from: G.ec[c].progs.length }; },
    text: d => `Start 2 investment programmes (${G.ec[G.player].progs.length - d.from} of 2)`, hint: 'Economy: programmes',
    prog: (c, d) => (G.ec[c].progs.length - d.from) / 2,
    reward: 'Workers +5, stability +2', win(c) { grp(c, 2, 5); stab(c, 2); } },
};
const Goals = {
  ensure() { if (!G.goals) { G.goals = []; G.goalNext = 2; G.goalCd = {}; G.goalFirst = 0; } },
  add(silent) {
    const P = G.player; const keys = Object.keys(GOALS).filter(k => !G.goals.some(g => g.k === k) && !((G.goalCd[k] || 0) > G.day));
    for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
    for (const k of keys) {
      let d = null; try { d = GOALS[k].setup(P); } catch (e) { d = null; }
      if (!d) continue;
      const g = { k, d, s: G.day, e: d.end || G.day + GOALS[k].days };
      G.goals.push(g);
      if (!silent) { UI.notify(`New goal: ${GOALS[k].n}`, 'info'); Snd.play('start'); }
      return g;
    }
    return null;
  },
  // how far a goal is, 0 to 1. A goal that must be held shows the days held
  progress(g) {
    const D = GOALS[g.k]; if (D.atEnd) return Ops.frac({ s: g.s, e: g.e });
    if (D.hold) return Math.min(1, this.held(g) / D.hold);
    try { return Math.max(0, Math.min(1, D.prog(G.player, g.d))); } catch (e) { return 0; }
  },
  met(g) { try { return GOALS[g.k].prog(G.player, g.d) >= 1 - 1e-9; } catch (e) { return false; } },
  held(g) { return g.d.since == null ? 0 : Math.max(0, G.day - g.d.since); },   // days without a break
  // the line about time in the Journal
  due(g) {
    const D = GOALS[g.k]; if (!D.hold) return `By ${dateStr(g.e)}`;
    return g.d.since == null ? `Reach it by ${dateStr(g.e)}, then hold it for six months` : `Held for ${this.held(g)} of ${D.hold} days. Hold it until ${dateStr(g.d.since + D.hold)}`;
  },
  // how it stands: 'won', 'missed', 'gone' (no reward, no price) or null. A goal that is being held is not missed at its date
  verdict(g) {
    const D = GOALS[g.k], P = G.player, over = G.day >= g.e;
    try {
      if (D.judge) return D.judge(P, g.d, g);
      if (D.atEnd) return over ? D.ok(P, g.d) ? 'won' : 'missed' : null;
      if (!D.hold) return this.met(g) ? 'won' : over ? 'missed' : null;
    } catch (e) { return 'gone'; }
    const met = this.met(g), d = g.d;
    if (met && d.since == null) { d.since = G.day; UI.notify(`Target reached: ${D.val(d)}. Hold it until ${dateStr(G.day + D.hold)}`, 'good'); UI.opsChanged = true; }
    if (!met && d.since != null) { d.since = null; UI.notify(`‘${D.n}’ starts again: ${D.val(d, true)}`, 'bad'); UI.opsChanged = true; }
    return met ? G.day - d.since >= D.hold ? 'won' : null : over ? 'missed' : null;
  },
  end(g, how) {
    const D = GOALS[g.k], P = G.player, legit = Math.round(G.pol[P].legit), won = how === 'won';
    G.goals = G.goals.filter(x => x !== g); G.goalCd[g.k] = G.day + (won ? 365 : 240); G.goalNext = G.day + 15 + Math.floor(rnd() * 20);
    if (won) { try { D.win(P, g.d); } catch (e) { } G.goalsWon = (G.goalsWon || 0) + 1; Snd.play('goal'); }
    if (how === 'missed') G.pol[P].legit -= 1;
    const said = D.said ? D.said(P, g.d, how, legit) : '', kind = won ? 'good' : how === 'missed' ? 'bad' : 'info';
    const text = (how === 'gone' ? `The goal ‘${D.n}’ is gone` : `Goal ${won ? 'achieved' : 'missed'}: ${D.n}`) + (said ? (how === 'gone' ? ': ' : '. ') + said : '');
    UI.notify(won && !said ? `${text}. ${D.reward}` : text, kind); logMsg(text, kind); UI.opsChanged = true;
  },
  tick() {
    this.ensure();
    for (const g of [...G.goals]) { const how = this.verdict(g); if (how) this.end(g, how); }
    if (!G.goalFirst && G.day >= 2) {
      G.goalFirst = 1; const got = []; for (let i = 0; i < 3; i++) { const g = this.add(true); if (g) got.push(g); }
      if (got.length) UI.eventCard({ title: 'Your cabinet sets priorities', kind: 'goal', text: 'Ministers agree on what to deliver first. Each goal has a deadline and a reward. You can follow them in the Journal.',
        list: got.map(g => [GOALS[g.k].n, GOALS[g.k].text(g.d) + ' · by ' + dateStr(g.e), 'Reward: ' + GOALS[g.k].reward]),
        options: [{ label: 'Get to work', effect: 'Goals are in the Journal tab.', fn: () => { } }] });
      return;
    }
    if (G.goals.length < 3 && G.day >= G.goalNext) { this.add(false); G.goalNext = G.day + 10; }
  },
};

/* ---------------------------------------------------------------- story: the 2025 sabotage */
const Story = {
  tick() {
    const m = G.dip && G.dip.mystery; if (!m) return; G.story = G.story || {};
    const S = G.story, P = G.player, p = m.prog[P] || 0;
    if (m.revealed) return;
    if (!S.brief && G.day >= 14) {
      S.brief = 1;
      UI.eventCard({ title: 'Who cut the cables?', kind: 'story', text: 'A year after the cables and pipelines were cut, nobody has been named. Our security services ask for a task force. Whoever proves the truth first will shape what Europe does next.',
        options: [{ label: 'Set up a task force', effect: 'An investigation starts now and takes about a month. Costs a little money.', fn: () => { G.ec[P].debt += G.ec[P].gdp * 0.0001; Ops.start({ k: 'spy', c: P, t: P, a: 'probe', ch: 1, risk: 0, days: 30 }); } },
          { label: 'Not our problem', effect: 'You can still investigate later from Diplomacy.', fn: () => { } }] });
    }
    if (p >= 25 && !S.s25) {
      S.s25 = 1;
      UI.eventCard({ title: 'Anchor marks on the seabed', kind: 'story', text: 'Divers found long drag marks next to a cut cable: a ship dragged its anchor for kilometres. Its tracking signal was switched off that night.',
        options: [{ label: 'Share the find with Europe', effect: 'Countries hit by the attacks like us more.', fn: () => { for (const a3 of ['SWE', 'FIN', 'DNK', 'NOR', 'DEU', 'POL', 'EST', 'LVA', 'LTU']) { const k = cidx(a3); if (k >= 0 && k !== P) Pol.addRel(P, k, 4); } } },
          { label: 'Keep it secret and dig deeper', effect: 'Investigation +8%.', fn: () => { m.prog[P] = (m.prog[P] || 0) + 8; } }] });
    }
    if (p >= 50 && !S.s50) {
      S.s50 = 1;
      const pool = MYSTERY_POOL.map(cidx).filter(x => x >= 0 && x !== m.culprit && x !== P);
      const decoy = pool[Math.floor(rnd() * pool.length)];
      const two = rnd() < 0.5 ? [m.culprit, decoy] : [decoy, m.culprit];
      const accuse = k => () => {
        if (k === m.culprit) { Pol.reveal(P); G.pol[P].legit += 6; }
        else { Pol.addRel(P, k, -35, -15); Pol.allAddRel(P, -6); G.pol[P].legit -= 6; UI.notify(`Our accusation against ${cname(k)} fell apart`, 'bad'); logMsg(`${cname(P)} wrongly accuses ${cname(k)} of the 2025 sabotage`, 'bad'); }
      };
      UI.eventCard({ title: 'Two suspects', kind: 'story', text: `The ship was chartered through shell companies. The money trail leads to two governments: ${cname(two[0])} or ${cname(two[1])}. We could accuse one now, or keep digging.`,
        options: [{ label: `Accuse ${cname(two[0])}`, effect: 'If we are right, the world turns on them. If wrong, on us.', fn: accuse(two[0]) },
          { label: `Accuse ${cname(two[1])}`, effect: 'If we are right, the world turns on them. If wrong, on us.', fn: accuse(two[1]) },
          { label: 'Keep investigating', effect: 'Safer, but someone else may get there first.', fn: () => { } }] });
    }
    if (p >= 75 && !S.s75) {
      S.s75 = 1; const cost = Math.max(0.05, G.ec[P].gdp * 0.0004);
      UI.eventCard({ title: 'A man with a hard drive', kind: 'story', text: 'A former intelligence officer offers recordings of the planning calls, for a price. He may be genuine. He may be a plant.',
        options: [{ label: `Pay him (${money(cost)})`, effect: 'Investigation +20%.', fn: () => { G.ec[P].debt += cost; m.prog[P] += 20; if (m.prog[P] >= 100) Pol.reveal(P); } },
          { label: 'Send him away', effect: 'No cost.', fn: () => { } }] });
    }
  },
};
