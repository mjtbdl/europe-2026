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
  ensure() { if (!G.ops) G.ops = []; if (!G.cool) G.cool = {}; if (!G.opSeq) G.opSeq = 1; if (G.res && !G.res.sl && G.ec && G.ec[G.player]) Slow.see(); },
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
      case 'proj': return `${PROJECTS[o.p].n} ${atPlace(o.h)}`;
      case 'refer': { const cl = G.dip.claims.find(x => x.id === o.cl); return `Referendum in ${cl ? claimName(cl) : 'the region'}`; }
      case 'peace': return `Peace talks with ${cname(t)}`;
      case 'retort': return `${cname(t)} is deciding how to answer`;
      default: return o.k;
    }
  },
  tick() {
    this.ensure(); Slow.daily(); Parties.votes();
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
      else this.say(o, `${cname(t)} turns down ${DEAL[o.deal][0]}: ${r.why}`, 'bad', M.countries[t].cap);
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
      const text = Pol.sanctionNow(c, t);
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
      return this.say(o, `A mercenary brigade has arrived ${atPlace(h)}`, 'good', h);
    }
    if (o.k === 'proj') {
      if (G.owner[o.h] !== c) return c === G.player && G.res && Res.find(`proj:${o.p}:${o.h}`) ? null : this.say(o, `Work on the ${PROJECTS[o.p].n.toLowerCase()} stopped: we lost the land`, 'bad');
      Econ.projectDone(c, o.p, o.h); dirtyMap = true;
      const text = `${PROJECTS[o.p].n} finished ${atPlace(o.h)}`; return c === G.player && G.res && Res.find(`proj:${o.p}:${o.h}`) ? logMsg(text, 'good', o.h) : this.say(o, text, 'good', o.h);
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
        if (r.ok) { Peace.apply(d); this.say(o, `Peace with ${cname(t)}: they accepted our terms`, 'good', M.countries[t].cap); Snd.play('goal'); }
        else this.say(o, `${cname(t)} rejected our terms (we asked ${Math.round(r.ask)}, they would give ${Math.round(r.give)}). The war goes on.`, 'bad', M.countries[t].cap);
        return;
      }
      const r = peaceAcceptance(c, t, o.kind);
      if (r.ok) { makePeace(c, t, o.kind); this.say(o, `Peace with ${cname(t)}: talks succeeded`, 'good', M.countries[t].cap); Snd.play('goal'); }
      else this.say(o, `${cname(t)} walked out of the talks. The war goes on.`, 'bad', M.countries[t].cap);
      return;
    }
    if (o.k === 'retort') return Pol.retort(t, c, o.why);
  },
};

/* ---------------------------------------------------------------- slow work of ours: what it promised, and what it brought
   An entry of G.res.run (Res.open) carries what is needed at the end: from, exp (promised), part (what the work itself gave), and how
   things stood at the start (st), so that the report can name what else pulled. Numbers come from the rules, none is written here. */
const Slow = {
  DAYS: 7,   // at most one window with reports in a week. What is finished meanwhile waits and comes together; the Journal has each at once
  SL: ['tax', 'mil', 'wel', 'edu', 'infra'], NAME: { tax: 'Taxes', mil: 'Military', wel: 'Welfare', edu: 'Education', infra: 'Infrastructure' },
  open(key, title, o) { return G.res ? Res.open(key, title, { ...o, part: 0, st: o.st && this.round(o.st) }) : null; },
  drop(key) { if (G.res) G.res.run = G.res.run.filter(y => y.key !== key); },
  round(x) { return typeof x === 'number' ? +x.toPrecision(5) : Array.isArray(x) ? x.map(v => this.round(v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, this.round(v)])) : x; },
  /* The work is over. o: { to: the value now, l: more rows, why: what else pulled, less: why our part is smaller than promised, first, last: sentences before and after the comparison, note: a sentence instead of it, bad } */
  close(key, o = {}) {
    const x = G.res && Res.find(key); if (!x) return null; this.drop(key); const to = o.to ?? null;
    const l = to == null || !x.main ? [] : [{ k: x.main, from: x.from, to, n: x.n }];
    return this.put({ d: G.day, t: o.t || x.end || x.t, main: x.main, l: [...l, ...(o.l || []).filter(y => y && !(l.length && y.k === x.main && x.main !== 't' && !y.n))].slice(0, 3), note: o.note ?? this.fit([o.first, this.words(x, to, o.why, o.less), o.last]), h: x.h, c: x.c, exp: x.exp, part: x.part || undefined, bad: o.bad, go: x.go }, x.sh || x.t);
  },
  // three lines of the slip hold about 110 letters: the last sentence goes first, then the first one
  fit(l) { l = l.filter(Boolean); while (l.length > 1 && l.join(' ').length > 110) l = l.length > 2 ? l.slice(0, -1) : [l.sort((a, b) => b.length - a.length)[0]]; return l.join(' '); },
  // "+0.9%" and "−$1.2 bn": a change in the words of its number
  plus(k, v) { const s = Res.words({ k, from: Math.abs(v), to: Math.abs(v) })[1].replace(/^[+−]?×?/, ''); return (v < 0 ? '−' : '+') + s; },
  // "Our part −12, as promised. Other things +7: less stability (tired of the war)."
  // less: why our own part became smaller than promised
  words(x, to, why, less) {
    if (to == null || x.from == null || x.exp == null) return ''; const N = num(x.main), st = N.step(x.from) || 0, want = x.want ?? x.exp - x.from, rest = to - x.from - x.part;   // want: our own part, when the promised number had other things in it
    const kept = this.plus(x.main, x.part) === this.plus(x.main, want) || Math.abs(x.part - want) <= Math.max(st, Math.abs(want) * 0.15), more = Math.abs(rest) >= st && this.plus(x.main, rest) !== this.plus(x.main, 0), r = more && why ? why(rest) : '';
    const zero = this.plus(x.main, 0), big = x.part * want > 0 && Math.abs(x.part) > Math.abs(want); if (this.plus(x.main, x.part).slice(1) === zero.slice(1) && this.plus(x.main, want).slice(1) === zero.slice(1)) return 'It changed nothing, as expected.' + (r ? ` Other things: ${r}.` : '');
    if (x.again && !kept) return `Our part after several changes ${this.plus(x.main, x.part)}.` + (more ? ` Other things ${this.plus(x.main, rest)}${r ? ': ' + r : ''}.` : '');   // the promise was made at the last change, the part counts from the first
    return `Our part ${x.again ? 'after several changes ' : ''}${this.plus(x.main, x.part)}, ${kept ? 'as promised' : (big ? 'more than the promised ' : 'promised ') + this.plus(x.main, want)}${!kept && !big && less ? ': ' + less : ''}.` + (more ? ` Other things ${this.plus(x.main, rest)}${r ? ': ' + r : ''}.` : '');
  },
  // the biggest of these [name, change] that pulls the same way as the rest, if it is worth naming
  most(l, rest) { const b = l.filter(x => x[0] && x[1] * rest > 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; return b && Math.abs(b[1]) >= Math.abs(rest) * 0.3 ? b[0] : ''; },
  // a report goes into the Journal at once. sh: a short name for the window that has several. During a tap it waits until the tap is over
  put(r, sh) {
    if (typeof Act !== 'undefined' && Act.on) { Act.on.late.push(() => this.put(r, sh)); return r; } r.l = Res.sort(r.l || [], r.main); if (!r.l.length && !r.note) r.note = 'Nothing changed.'; const x = r.l[0], w = x && Res.words(x);
    // in a window with several: what our part was, "Police, Hakkâri: unrest −12"
    const own = x && r.part && typeof x.to === 'number' && !r.bad, u = own ? { k: x.k, from: x.from, to: x.from + r.part } : x, of = !x || typeof x.to !== 'number' ? '' : this.OF[x.k] ?? Res.name({ k: x.k }).toLowerCase();
    Res.store(r); (G.res.wait = G.res.wait || []).push({ d: G.day, t: r.t, h: r.h, bad: r.bad, r: { k: 't', n: (sh || r.t) + (of ? ': ' + of : ''), from: own || !w || (r.bad && typeof x.to !== 'number') ? '' : w[0], to: r.bad && !(x && typeof x.to === 'number') ? 'stopped' : own ? this.plus(x.k, r.part) : w ? w[1] : 'done', g: u ? Res.side(u) : r.bad ? -1 : 1 } }); return r;
  },
  OF: { out: '', gdp: '', party: '', cul: 'our culture', growth: 'growth', research: 'research', train: 'speed', budget: '', energy: 'units', food: 'units', claimS: 'days' },
  // the same call as Res.close, for work that opened its report itself
  done(key, o) { const x = Res.find(key); if (x && o.note == null) o.note = Res.compare(x, o.to ?? null); return this.close(key, o); },
  show() {
    const w = G.res.wait; if (!w || !w.length || G.day - (G.res.win ?? -99) < this.DAYS) return; G.res.wait = []; G.res.win = G.day;
    const one = w.length === 1 && G.res.done.find(r => r.d === w[0].d && r.t === w[0].t); const x = one || { d: G.day, t: `${w.length} work${w.length > 1 ? 's are' : ' is'} finished`, main: 't', l: w.slice(0, 4).map(y => y.r), more: Math.max(0, w.length - 4), note: 'This is what each of them brought. The Journal says more.', bad: w.every(y => y.bad) || undefined, go: ['events', 'Results'] };
    this.last = x; if (typeof Slip !== 'undefined') Slip.report(x);
  },
  // once a day: what the player started since yesterday by a slider or a list that has no moment of its own
  daily() {
    if (!G.res || !G.ec) return; const P = G.player, e = Econ2.ensure(P); if (!e) return; const S = G.res.sl, L = e.lines; this.lost(); this.halt();
    if (S) {
      for (const k of this.SL) if (Math.abs(S[k] - e[k]) > 1e-6) this.moved(k, S[k], e[k]);
      if (Object.keys(LINES).some(k => Math.abs(S.lines[k] - L[k]) > 1e-6)) this.moved('lines', S.lines, L);
    }
    this.see(); Econ.watchTech(P); Parties.watchCampaign(P); if (!S && G.day > 1) for (const x of G.res.run) x.pre = 1; this.show();   // pre: begun before this version, nobody knows when
  },
  // our work on land that we lost ends today, and its payments with it. One line each says what is lost
  lost() {
    const P = G.player, none = (s, a) => !Local.hexes(P, s, a).length, stop = (key, t, note) => { this.drop(key); this.put({ d: G.day, t: t + ' stopped', l: [], note: 'We lost the land.' + note, bad: true }, t); };
    for (const p of G.ec[P].progs) if (p.left > 0 && !p.hexes.some(h => G.owner[h] === P)) { const paid = p.cost * (p.total - p.left) / 12; p.left = 0; stop('prog:' + p.id, Econ.progName(p), paid > 0 ? ` ${money(paid)} are gone, the payments stop.` : ' The payments stop.'); }
    for (const m of (G.local || []).filter(m => m.c === P && none(m.s, m.a))) { const L = LOCAL[m.k]; G.local = G.local.filter(y => y !== m); if (m.k === 'autonomy') delete G.auton[P + ':' + m.a]; if (!L.hidden) stop(`local:${m.k}:${m.a}`, `${L.n}, ${Local.place(m.s, m.a)}`, L.cost ? ' The payments stop.' : ''); }
    for (const o of this.mineLost(P, none)) { G.ops = G.ops.filter(y => y !== o); if (o.k === 'proj') Ops.resolve(o); else stop('', `${LOCAL[o.lk].n}, ${Local.place('region', o.a)}`, ''); }
  },
  // the enemy holds the place: the work stands still, day by day, until we are back
  held: o => o.k === 'proj' && G.owner[o.h] === o.c && G.ctrl[o.h] !== o.c,
  halt() {
    for (const o of Ops.mine(this.held)) { if (!o.wait) logMsg(`Work on the ${PROJECTS[o.p].n.toLowerCase()} ${atPlace(o.h)} stands still: ${cname(G.ctrl[o.h])} holds the land`, 'bad', o.h); o.wait = (o.wait || 0) + 1; o.s++; o.e++; const x = Res.find(`proj:${o.p}:${o.h}`); if (x) x.until = o.e; }
  },
  mineLost: (P, none) => Ops.mine(o => (o.k === 'proj' ? G.owner[o.h] !== P : o.k === 'local' && none('region', o.a))),
  see() { const e = Econ2.ensure(G.player); G.res.sl = { lines: { ...e.lines } }; for (const k of this.SL) G.res.sl[k] = e[k]; },
  // a card moved this budget, not the player: both the old and the new value of a running report move with it
  card(k, v) { const S = G.res && G.res.sl; if (!S || !(k in S)) return; S[k] += v; const x = Res.find('slide:' + k); if (x) { x.old += v; x.now += v; } },
  pc: v => +v.toFixed(1) + '%',
  // ---- sliders: a year later. One report for each slider; moved again, it starts its year again and keeps the first value (at most two years).
  // The growth trend follows a slider at once: its start is the trend with the old value, all other numbers have not moved yet
  moved(k, was, now) {
    const P = G.player, key = 'slide:' + k, x = Res.find(key), old = x ? x.old : was, e = G.ec[P]; if (k !== 'lines' && Math.abs(old - now) < 1e-6) return this.drop(key);
    const gap = Econ.gap(P, { [k]: old }, x && x.gap, 12), from = x ? x.v : { ...this.look(P), growth: Econ.trend(P, { ...e, [k]: old }) }, rows = Res.sort(Object.keys(gap).filter(q => q in NUM && q !== 'gdp').map(q => ({ k: q, from: from[q], to: from[q] + gap[q] }))); this.drop(key); if (!rows.length) return;
    const top = k === 'lines' ? Object.keys(LINES).sort((a, b) => Math.abs(now[b] - old[b]) - Math.abs(now[a] - old[a]))[0] : null, f = v => Math.round(v * 100) + '%';
    const nm = top ? LINES[top].n : this.NAME[k], t = top ? `${nm} ${f(old[top])} to ${f(now[top])}` : `${nm} ${this.pc(old)} to ${this.pc(now)}`, m = rows[0].k;
    this.open(key, t, { sh: nm, sl: k, old, now: k === 'lines' ? { ...now } : now, gap: x && x.gap, v: this.round(from), main: m, from: from[m], exp: rows[0].to, more: rows.slice(1, 3).map(r => r.k), until: Math.min(Econ.first(12), x ? x.s0 + 730 : 1e9), again: x ? 1 : undefined, st: x ? x.st : this.state(P), go: ['economy', k === 'lines' ? 'Industry and jobs' : 'Budget'] }).s0 = x ? x.s0 : G.day;
  },
  look(c) { const e = G.ec[c], so = G.so[c], v = { growth: Econ.trend(c, e), stab: so.stab, equip: e.equip, infl: e.infl, unemp: e.unemp, gdp: e.gdp }; so.grp.forEach((g, k) => { v['g' + k] = g; }); return v; },
  // how the country stands: all that stability is made of, and what the other numbers follow
  state(c) { const e = G.ec[c]; return { s: Soc.stabParts(c).map(x => x[1]), e: { tax: e.tax, wel: e.wel, mil: e.mil, edu: e.edu, infra: e.infra, infl: e.infl, sanctioned: e.sanctioned || 0, growth: e.growth || 0, trend: e.trend || 0, upk: e.upk, gdp: e.gdp }, adj: Econ2.growthAdj(c, e), g: this.moods(c), fam: Pol.fam(c), army: Econ.armyCost(c), war: enemiesOf(c).length ? 1 : 0, plans: e.plans.map(p => p.t) }; },
  // what the groups get from the plans, from recent decisions and cards, and from the state of emergency
  moods(c) { const so = G.so[c], e = G.ec[c], all = Soc.groupTarget(c, e), no = Soc.groupTarget(c, { ...e, plans: [] }), was = so.ohal; so.ohal = 0; let q; try { q = Soc.groupTarget(c, e); } finally { so.ohal = was; } return { plans: all.map((v, k) => v - no[k]), mod: all.map((_, k) => (so.grpMod || [])[k] || 0), ohal: all.map((v, k) => v - q[k]) }; },
  // what else pulled at one of our numbers since then. k: the number, but: the slider that is reported
  WHY: { tax: ['higher taxes', 'lower taxes'], wel: ['more welfare', 'less welfare'], mil: ['more military spending', 'less military spending'], edu: ['more education', 'less education'], infra: ['more infrastructure', 'less infrastructure'], infl: ['more inflation', 'less inflation'], sanctioned: ['sanctions on us', 'fewer sanctions on us'], growth: ['more growth', 'less growth'], gdp: ['a larger economy', 'a smaller economy'] },
  whyOf(c, k, at, but) {
    const e = G.ec[c], war = enemiesOf(c).length ? 1 : 0;
    if (k === 'stab') return rest => this.most(Soc.stabWhy(c, at.s), rest);
    const f = k === 'growth' ? q => Econ.trend(c, q) : k[0] === 'g' && k !== 'gdp' ? (m => q => Soc.groupTarget(c, q, m)[+k[1]])(Soc.minorityMood(c)) : k === 'research' ? q => Econ.researchRate(c, q) : k === 'unemp' ? q => Econ2.jobsTarget(c, q) : k === 'equip' ? q => { const L = Econ.budget(c, q, q.army); return Econ.equipTarget(L.milSpend, L.upkeepNeed); } : null; if (!f) return () => war > at.war ? 'war' : '';
    const now = f(e), l = Object.keys(this.WHY).filter(q => q !== but).map(q => [this.WHY[q][e[q] > at.e[q] ? 0 : 1], now - f({ ...e, [q]: at.e[q], ...(q === 'growth' ? { trend: at.e.trend } : {}) })]); if (k === 'equip') l.push([Econ.armyCost(c).brigs > at.army.brigs ? 'more brigades to pay' : 'fewer brigades to pay', now - f({ ...e, army: at.army })]);
    if (k === 'growth') l.push(['trade, raw materials and production', Econ2.growthAdj(c, e) - at.adj]);
    if (k[0] === 'g' && k !== 'growth') { const m = this.moods(c), i = +k[1]; l.push(['the national plans', m.plans[i] - at.g.plans[i]], ['decisions, goals and events', m.mod[i] - at.g.mod[i]], [m.ohal[i] ? 'the state of emergency' : 'the end of the emergency', m.ohal[i] - at.g.ohal[i]]); }
    return rest => this.most(l, rest) || (war !== at.war ? war ? 'war' : 'peace' : Pol.fam(c) !== at.fam ? 'the new government' : k === 'research' ? 'technology and other plans' : '');
  },
  // on the 7th, when the whole month is counted: the gap to a country with the old value grows by a month
  monthly() {
    const P = G.player; if (!G.res || !G.ec || !G.ec[P] || !G.so[P]) return;
    for (const x of G.res.run.filter(y => y.sl)) {
      if (G.day - x.s < 6) continue;   // no 1st since it was moved
      x.gap = this.round(Econ.gap(P, { [x.sl]: x.old }, x.gap, 1)); if (G.day < x.until) continue; const now = this.look(P); x.part = x.gap[x.main];
      const out = x.main === 'growth' ? x.gap.gdp * 100 : 0, m = Math.round((G.day - x.s0) / 30.4);
      this.close(x.key, { to: now[x.main], l: x.more.map(k => ({ k, from: x.v[k], to: now[k] })), first: m === 12 ? 'After a year.' : `After ${monthsTxt(m)}.`, why: this.whyOf(P, x.main, x.st, x.sl), last: Math.abs(out) >= 0.05 ? `Our output is ${Math.abs(out).toFixed(1)}% ${out > 0 ? 'larger' : 'smaller'} by it.` : '' });
    }
    Econ.plansMonth(P);
  },
};
onDay(7, () => Slow.monthly());

// numbers that only these reports use
Object.assign(NUM, {
  food: { n: 'Food, units', up: 1, step: () => 0.1, f: v => v.toFixed(1), go: ['economy', 'Trade'] },
  claimS: { n: 'All steps of a claim, days', up: -1, step: () => 10, f: signed, go: ['diplomacy', 'Your claims'] },
});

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
    reward: '300 research points; urban professionals +5', win(c) { Tell.points(c, 300); grp(c, 6, 5); } },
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
    reward: 'Legitimacy +3, intelligence budget +0.03% of GDP', win(c) { G.pol[c].legit += 3; Tell.bud(c, 'intel', 0.03); } },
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
