/* Europe 2026: danger that nobody can miss (5.11). What could end our country is said early, once, with numbers and with a way to the page that helps:
   a civil war, a bankruptcy. What our own ultimatum clock says stands in the line of the wars (warLine, ui.js) and its land on the map (Wanted.hold, ui6.js).
     Danger.civil(c)   { at, to, r: who organises against us (Rift, fall.js), m: months until they take up arms, near }      Danger.bust(c)   { ir, dr, m: months until the limit, near }
     G.dgr = { h: [[share of interest, debt in outputs], ...] the last months, civ, bust: the day of the last warning }
   The rules themselves are in fall.js (Rift) and econ.js (Econ.monthly): BUST repeats its limits, tests/r511_danger.js compares them */
'use strict';

const Danger = {
  BUST: { ir: 0.38, dr: 2.6 }, AGAIN: 365,
  mem() { return G.dgr || (G.dgr = { h: [] }); },
  // where stability goes, once a day is enough
  target(c) { const x = this._t; if (x && x.g === G && x.d === G.day && x.c === c) return x.v; const v = Math.max(0, Math.min(100, Soc.stabTarget(c))); this._t = { g: G, d: G.day, c, v }; return v; },
  civil(c = G.player) {
    const so = G.so[c], r = Rift.of(c); return { at: so.stab, to: this.target(c), r, m: Rift.months(c), near: !so.civil && !!r && r.up > 0 && r.v >= RIFTV.stages[0] };
  },
  bust(c = G.player) {
    const e = G.ec[c], L = Res.budget(c), ir = L.interest / Math.max(0.001, L.revenue), dr = Econ.owes(c, e) / e.gdp, B = this.BUST, h = c === G.player ? this.mem().h : [], a = h[Math.max(0, h.length - 6)], n = Math.min(5, h.length - 1);
    const left = (now, was, top) => (n > 1 && now > was ? (top - now) / ((now - was) / n) : null), l = a ? [left(ir, a[0], B.ir), left(dr, a[1], B.dr)].filter(x => x != null && x >= 0) : [], m = l.length ? Math.max(1, Math.round(Math.min(...l))) : null;
    const wait = Rating.waits(c), over = ir > B.ir || dr > B.dr;
    return { ir, dr, wait, over, was: a ? a[0] : ir, n, m, debt: (B.dr - dr) / B.dr < (B.ir - ir) / B.ir, near: !(e.bankrupt > 0) && (over || (m != null && m <= 12 && (ir > B.ir * 0.5 || dr > B.dr * 0.6))) };
  },
  // what pulls stability down, the worst first: [what, points, what helps, where]
  HELP: {
    'Interest groups': ['Unhappy groups', 'Do what they ask for', 'page|society|Stability'], Inflation: ['Prices rise', 'More consumer goods, less printed money', 'page|economy|Industry'], Growth: ['The economy shrinks', 'Investment programmes', 'page|economy|Investment'],
    Welfare: ['Little welfare', 'The welfare slider', 'page|economy|Budget|b_wel'], Poverty: ['Poverty', 'The welfare slider', 'page|economy|Budget|b_wel'], 'Too few consumer goods': ['Too few goods in the shops', 'More consumer goods', 'page|economy|Industry'], 'Tired of the war': ['Tired of the war', 'Peace', 'page|diplomacy|Your wars'],
    Unrest: ['Unrest in the regions', 'Local measures', 'page|society|Stability'], Legitimacy: ['Few believe in the government', 'Government actions', 'page|society|Government actions'], Bankruptcy: ['Bankruptcy', 'It passes with time', 'page|economy|Budget'], 'Families of soldiers': ['Too many soldiers away from home', 'A smaller draft, or peace', 'page|society|Conscription'],
  },
  pulls(c = G.player, n = 3) { return Soc.stabParts(c).filter(x => x[1] <= -1 && this.HELP[x[0]]).sort((a, b) => a[1] - b[1]).slice(0, n).map(([k, v]) => [this.HELP[k][0], Math.round(v), this.HELP[k][1], this.HELP[k][2]]); },
  text(c = G.player) { const s = this.civil(c), a = Math.round(s.at), b = Math.round(s.to); return b < 30 && b < a - 2 ? [`${a} → ${b}`, true] : [String(a), a < 30]; },

  /* -------- the cards */
  civilCard() {
    const s = this.civil(), l = this.pulls(G.player, 2), P = G.player, r = s.r, on = G.so[P].ohal > 0;
    UI.eventCard({ kind: 'bad', title: 'A civil war is near', hex: r.h, text: `${Rift.name(r.k)} organise against us ${atPlace(r.h)}. ${s.m ? `If nothing changes, they take up arms in about ${monthsTxt(s.m)}.` : ''} Stability ${Math.round(s.at)}${Math.round(s.to) < Math.round(s.at) ? `, falling to ${Math.round(s.to)}` : ''}.`,
      list: l.map(x => [`${x[0]} ${Cards_num(x[1])}`, `What helps: ${lowFirst(x[2])}`]),
      options: [...l.slice(0, 1).map(x => ({ label: `Show us: ${lowFirst(x[0])}`, pri: 1, effect: '', look: 1, fn: deed('dangerGo', x[3]) })), { label: 'Share the power', effect: `The opposition joins the government. Legitimacy −${RIFTV.share.price}.`, fn: deed('riftShare') }, ...(on ? [] : [{ label: 'State of emergency', effect: 'Shows its price first.', look: 1, fn: deed('dangerGo', 'page|society|Conscription') }]), { label: 'We know', effect: '', look: 1, fn: deed('dangerGo', '') }] });
  },
  bustCard() {
    const b = this.bust(), P = G.player, e = G.ec[P], L = Res.budget(P), p = x => Math.round(100 * x);
    UI.eventCard({ kind: 'bad', title: 'We will be bankrupt', hex: -1, text: `${b.debt ? `Our debt is ${p(b.dr)}% of our output. At ${p(this.BUST.dr)}% nobody lends to us any more` : `Interest takes ${p(b.ir)}% of the money of the state${b.n > 1 && p(b.was) < p(b.ir) ? `, ${monthsTxt(b.n)} ago it was ${p(b.was)}%` : ''}. At ${p(this.BUST.ir)}% nobody lends to us any more`}${b.wait ? '. They wait only because we were attacked: after the war that ends' : b.over ? '' : `: in about ${monthsTxt(b.m)}, if nothing changes`}.`,
      list: [['Every year we miss', money(Math.max(0, -L.balance))], ['What bankruptcy means', 'Half the debt is gone, but stability −25, output −8%, and dear loans until lenders trust us again.']],
      options: [{ label: 'Open the budget', pri: 1, effect: '', look: 1, fn: deed('dangerGo', 'page|economy|Budget') }, { label: 'We know', effect: '', look: 1, fn: deed('dangerGo', '') }] });
  },
  month() {
    const P = G.player, e = G.ec[P], so = G.so[P], m = this.mem(); if (!e || !so) return; const b = this.bust(); m.h.push([+b.ir.toFixed(4), +b.dr.toFixed(4)]); if (m.h.length > 8) m.h.shift(); if (G.day < 40) return;
    const c = this.civil(), free = d => d == null || G.day - d >= this.AGAIN; if (!c.r && m.civ != null) m.civ = null;   // it was good again: the next fall is news
    if (c.near && (free(m.civ) || (c.r.v >= RIFTV.stages[1] && !m.civ2))) { m.civ = G.day; m.civ2 = c.r.v >= RIFTV.stages[1] ? 1 : 0; this.civilCard(); } if (!c.r) m.civ2 = 0; const n = this.bust(); if (n.near && free(m.bust)) { m.bust = G.day; this.bustCard(); }
  },
};
const Cards_num = v => (v < 0 ? '−' + -v : '+' + v);
DEED.dangerGo = to => { if (to && typeof Go !== 'undefined') setTimeout(() => Go.to(to), 0); };
onDay(11, () => { if (G.so && G.ec && G.pol) Danger.month(); });

// a state that cannot pay: for us a card with the numbers, not a line that goes by
{
  const f = Econ.default; Econ.default = function (c) {
    if (c !== G.player) return f.call(this, c); const e = G.ec[c], was = { d: e.debt, s: G.so[c].stab, y: e.gdp }, say = UI.notify; UI.notify = () => { }; try { f.call(this, c); } finally { UI.notify = say; }
    UI.eventCard({ kind: 'bad', title: 'We are bankrupt', hex: -1, text: 'Half of what we owe is written off, and everybody at home pays for it. Lenders come back step by step, twice as fast if we spend no more than we have.', list: [['Debt', `${money(was.d)} → ${money(e.debt)}`], ['Stability', `${Math.round(was.s)} → ${Math.round(G.so[c].stab)}`], ['Output', '−8%']],
      options: [{ label: 'Open the budget', pri: 1, effect: '', look: 1, fn: deed('dangerGo', 'page|economy|Budget') }, { label: 'Continue', effect: '', look: 1, fn: deed('dangerGo', '') }] });
  };
}
// our biggest problems name what could end the country, first
{
  const f = Worry.list; Worry.list = function (c = G.player) {
    const l = f.call(this, c), s = Danger.civil(c), a = Math.round(s.at), b = Math.round(s.to), x = Danger.pulls(c, 1)[0]; if (!G.so[c].civil && s.r && s.r.v >= 10) l.push({ v: s.near ? 40 : 16, t: `${Rift.name(s.r.k)} organise against us: ${Math.round(s.r.v)} of 100`, d: `${atPlace(s.r.h).replace(/^./, x => x.toUpperCase())}. At 100 they take up arms${s.m ? `, in about ${monthsTxt(s.m)}` : ''}`, go: ['society', 'Stability'] }); else if (!G.so[c].civil && (a < 30 || b < 25)) l.push({ v: 14, t: b < a - 2 ? `Stability ${a}, falling to ${b}` : `Stability is only ${a}`, d: `Below ${RIFTV.calm} people organise against the government${x ? `. Most against it: ${lowFirst(x[0])}` : ''}`, go: ['society', 'Stability'] });
    return l.sort((p, q) => q.v - p.v);
  };
}
// a step of our ambition is reached: one moment that belongs to it, with what it brings and where it goes on
{
  const f = Path.reached; Path.reached = function (c, k, next) {
    const us = c === G.player && typeof Slip !== 'undefined', r = us && Slip.report; if (us) Slip.report = () => { }; try { f.call(this, c, k, next); } finally { if (us) Slip.report = r; } if (c !== G.player) return; const S = GOALV.steps[k], a = G.amb[c], L = this.steps(c, a), i = L.indexOf(k), n = next && this.one(c, next), w = next && typeof GoalLine !== 'undefined' ? GoalLine.way(next) : null;
    UI.eventCard({ kind: 'goal', moment: 1, title: S.name, hex: -1, text: `Step ${i + 1} of ${L.length} is done. ${a.text}`, list: [['What it brings', Gift.text(S.gives)], ...(n ? [[`Next: ${n.S.name}`, n.text]] : [])], options: [...(w ? [{ label: w[1], pri: 1, effect: '', look: 1, fn: deed('dangerGo', w[0]) }] : []), { label: 'Continue', effect: '', look: 1, fn: deed('dangerGo', '') }] });
  };
}
