/* Europe 2026: screens of version 3.2. Ceasefire, prisoners and the peace table, occupied land, rebuilding, and what stays after a war.
   The rules are in talks.js and after.js. Every window shows the same list of reasons that the computer countries decide with */
'use strict';

const TableUI = {
  num: v => `<span class="${v > 0 ? 'good' : 'bad'}">${WhyUI.num(v) || 0}</span>`,
  // a window with a question, its reasons, and buttons. b: [[label, note, function, class, why not]]
  ask(title, body, b) { UI.dialog(`<h2>${title}</h2>${body}${b.map(([l, n, , c, off], i) => `<button class="opt ${c || ''}" data-n="${i}" ${no(off || '')}><b>${l}</b>${off || n ? `<span>${off ? esc(off) + '.' : n}</span>` : ''}</button>`).join('')}`, box => { Cards.keys(box, b); box.querySelectorAll('[data-n]').forEach(e => e.onclick = () => { UI.closeDialog(); const f = b[+e.dataset.n][2]; if (f) f(); UI.render(); }); }); },
  verdict: (c, s) => `<p><b class="${s > 0 ? 'good' : 'bad'}">${esc(cname(c))} would ${s > 0 ? 'agree' : 'refuse'} (${Math.round(s) || 0})</b></p>`,

  /* -------- our war with e, in the page Diplomacy */
  line(e) {
    const P = G.player, w = findWar(P, e), l = []; if (!w || !Will.counts(w)) return ''; const x = Cease.find(P, e); if (x) l.push(`<b class="good">Ceasefire since ${dateStr(x.s)}</b>. Each month of it makes a peace easier`); const p = Pow.text(e); if (p) l.push(esc(p));
    const S = Table.side(P, e); if (S.length > 1) { const R = Table.shares(e, S), n = Table.leader(e, S); l.push(`Together with ${esc(others(S.slice(1)))}. ${n === P ? 'We lead' : `${esc(cname(n))} leads`} the talks: our part of the war is ${pct(R.find(r => r.k === P).s)}`); }
    for (const [c, o] of [[P, e], [e, P]]) { const h = (G.dip.hold || {})[c * 256 + o]; if (h && h.s >= 10 && h.n) l.push(c === P ? `Resistance in the land we hold: ${Math.round(h.s)} of 100${h.men ? `, ${menOf(h.men)} men lost` : ''}` : `Our people resist in the land they hold: ${Math.round(h.s)} of 100`); } return l.length ? '<br>' + l.join('<br>') : '';
  },
  buttons(e) {
    const P = G.player, w = findWar(P, e); if (!w || !Will.counts(w)) return ''; const b = (a, t, off = '') => `<button data-act="${a}" data-c="${e}" ${no(off)}>${t}</button>`, on = Cease.on(P, e), op = Ops.find(o => o.k === 'cease' && o.c === P && o.t === e), n = Resist.land(P, e).length;
    return b('cease', on ? 'Break the ceasefire' : op ? `Ceasefire: answer in ${daysTxt(Ops.left(op))}` : 'Ceasefire', op ? 'Our envoys are on their way' : '') + (Pow.of(P, e) || Pow.of(e, P) ? b('swap', 'Prisoners') : '') + (Table.side(P, e).length > 1 ? b('table', 'Who did what') : '') + (n ? b('hold', 'Occupied land') : '');
  },
  cease(e) {
    const P = G.player, S = Table.side(P, e), Z = Table.side(e, P); if (!findWar(P, e)) return; if (Cease.on(P, e)) return this.ask(`Break the ceasefire with ${esc(cname(e))}?`, `<p>Our brigades may attack again from today.</p><p class="muted">Trust in our word −${TRUSTV.cease}, relations with all others −${-CEASEV.relations}, legitimacy −4. They will not soon agree to another one.</p>`, [['Keep the ceasefire', ''], ['Break it', '', () => Act.run({ t: `The war with ${cname(e)} goes on`, c: e, bad: true, main: 'legit' }, () => Cease.break(P, e)), 'warn']]);
    const L = Cease.why(e, P), s = Causes.sum(L), off = Cease.no(P, e); this.ask(`${flag(e)}Ceasefire with ${esc(cname(e))}`, `<p>Everybody stays where they are. Nobody attacks, and nobody takes land. Each month makes a peace easier, and either side can break it.</p>${S.length + Z.length > 2 ? `<p class="muted">It holds for ${esc(others([...S.slice(1), ...Z.slice(1)]))} too.</p>` : ''}${this.verdict(e, s)}${WhyUI.list(L)}`, [['Offer it', `Answer in about ${CEASEV.days} days.`, () => Act.run({ t: `Ceasefire offered to ${cname(e)}`, c: e }, () => Ops.start({ k: 'cease', c: P, t: e, days: CEASEV.days })), 'pri', off], ['Not now', '']]);
  },
  swap(e) {
    const P = G.player, L = Pow.swapWhy(e, P), off = Ops.find(o => o.k === 'swap' && o.c === P && o.t === e) ? 'Our envoys are on their way' : Pow.swapNo(P, e), n = Math.min(Pow.of(P, e), Pow.of(e, P)); this.ask(`${flag(e)}Prisoners`, `<p>We hold <b>${menTxt(Pow.of(P, e))}</b> of their men. They hold <b>${menTxt(Pow.of(e, P))}</b> of ours.</p><p class="muted">Surrounded brigades give up. In a peace all prisoners go home, and theirs make our terms cheaper.</p>${off ? '' : this.verdict(e, Causes.sum(L)) + WhyUI.list(L)}`, [['Offer an exchange, man for man', `${menTxt(n * POWV.back)} men come back to our reserves. Answer in about 5 days.`, () => Act.run({ t: `Prisoner exchange offered to ${cname(e)}`, c: e }, () => Ops.start({ k: 'swap', c: P, t: e, days: 5 })), 'pri', off], ['Close', '']]);
  },
  KIND: { main: 'its own war', partner: 'partner: wants land', support: 'supporter: wants a reward' },
  // the bars: what each country did
  shares(e, S, R = Table.shares(e, S)) { const lead = Table.leader(e, S), P = G.player; return R.map(r => { const k = Table.kind(r.k, e), l = Table.helps(r.k, e) ?? lead; return `<div class="row">${flag(r.k)}<div class="grow"><b>${r.k === P ? 'We' : esc(cname(r.k))}</b> <span class="muted">${r.k === lead ? (r.k === P ? 'lead the talks' : 'leads the talks') : (r.k === P ? 'as ' : '') + this.KIND[k]}${k === 'support' ? `: ${Table.REW[Table.wants(r.k, l, e)].toLowerCase()}` : ''}</span><div class="meter"><i style="width:${pct(r.s)}"></i></div><small>${pct(r.s)} of the war: ${pct(r.land)} of the land taken, ${pct(r.hits)} of their losses, ${pct(r.own)} of our side's losses</small></div></div>`; }).join(''); },
  table(e) {
    const P = G.player, S = Table.side(P, e), w = findWar(P, e); if (!w) return; const h = Table.helps(P, e), lead = Table.leader(e, S), b = []; if (h !== undefined) { const kind = Table.kind(P, e); if (kind !== 'partner') b.push(['Fight as a partner', 'We want land of our own at the peace table.', () => { w.part = 'partner'; }]); for (const k of Table.rewards(P, h)) if (kind !== 'support' || Table.wants(P, h, e) !== k) b.push([`Fight as a supporter: ${Table.REW[k].toLowerCase()}`, { money: `What we take goes to ${esc(cname(lead))}. It pays us, now ${money(Table.pay(lead, Table.shares(e, S).find(r => r.k === P).s))}.`, favours: `${esc(cname(lead))} owes us favours, now ${Math.round(Table.fav(Table.shares(e, S).find(r => r.k === P).s))}.`, base: `Our brigades may stand in ${esc(cname(lead))} for ${TERMV.years} years.`, claim: `${esc(cname(lead))} backs our strongest claim: it moves ${Math.round((REWV.claim - 1) * 100)}% faster.` }[k], () => { w.part = 'support'; w.want = k; }]); }
    if (w.yield) b.push(['Take the lead back', 'If we did the most, we lead the talks again.', () => { delete w.yield; }]); this.ask(`The war with ${esc(cname(e))}: who did what`, `<p class="muted">At the peace table each country wants what its part of the war was worth. The one that did the most leads the talks.</p>${this.shares(e, S)}`, [...b, ['Close', '']]);
  },
  hold(e) {
    const P = G.player, x = Resist.of(P, e), hs = Resist.land(P, e), opt = m => { const L = Resist.why(P, e, m, hs), s = within(Causes.sum(L), 0, 100); return [`${Resist.WAY[m]} rule${x.m === m ? ' (now)' : ''}`, `Resistance goes to ${Math.round(s)}. ${m === 'mild' ? `Costs ${money(Resist.cost(P, hs))} a year.` : m === 'harsh' ? 'Democracies dislike it, and the people will want revenge.' : 'No extra cost.'}`, () => Resist.set(P, e, m), x.m === m ? 'pri' : '']; };
    this.ask(`${flag(e)}Occupied land of ${esc(cname(e))}`, `<p>${hexesTxt(hs.length)} under us. Resistance <b>${Math.round(x.s)}</b> of 100${x.men ? `, ${menOf(x.men)} men lost to it` : ''}. It damages towns and costs men. From ${OCCV.rising} on, places without our brigades can rise.</p>${WhyUI.list(Resist.why(P, e, x.m, hs))}`, [opt('mild'), opt('normal'), opt('harsh'), ['Close', '']]);
  },

  /* -------- somebody else's war: we bring them together */
  broker(a, b) {
    const P = G.player, off = Broker.no(P, a, b), r = off ? null : Broker.look(P, a, b); this.ask(`${flag(a)}${flag(b)}Peace between ${esc(cname(a))} and ${esc(cname(b))}`, `<p>Our diplomats talk to both sides for ${BROKV.days} days.</p>${r ? `<p><b class="${r.ok ? 'good' : 'bad'}">${r.ok ? (r.what === 'peace' ? 'Both would sign a peace now.' : 'Both would agree to a ceasefire now.') : 'It would fail now.'}</b></p><p class="muted">Success: both like us more (+${BROKV.friend}) and owe us favours, legitimacy +${BROKV.legit}. Failure: legitimacy −${BROKV.legit}, and our next talks count for less.</p>${[a, b].map(c => `<h3>${esc(cname(c))}: a ceasefire? ${this.num(Causes.sum(r.L[c]))}</h3>${WhyUI.list(r.L[c])}`).join('')}` : ''}`, [['Begin the talks', `Answer in ${BROKV.days} days.`, () => Act.run({ t: `Talks between ${cname(a)} and ${cname(b)}`, c: a }, () => Ops.start({ k: 'broker', c: P, t: a, foe: b, days: BROKV.days })), 'pri', off], ['Not now', '']]);
  },
  mediate(w) { return Will.counts(w) && isState(w.a) && isState(w.b) && Will.leader(w.a, w.b) === w.a && Will.leader(w.b, w.a) === w.b && !Broker.no(G.player, w.a, w.b) ? `<button data-act="broker" data-a="${w.a}" data-b="${w.b}">Make peace</button>` : ''; },
  other(w) { const x = Cease.find(w.a, w.b); return x ? ` · <b>ceasefire since ${dateStr(x.s)}</b>` : ''; },

  /* -------- the terms of our own deal (the panel beside the map) */
  chips(chip, sp, c, deal) {
    const P = G.player, n = Causes.brigades(c), lim = Bind.limit(c), fr = Bind.friends(c), gas = Bind.gas(P, c), pow = Pow.of(P, c), us = Pow.of(c, P); let h = '';
    if (lim < n) h += `<h3>Their army</h3><div class="chips">${chip('arm', 0, 'No limit', !sp.arm)}${chip('arm', 1, `At most ${lim} brigade${lim === 1 ? '' : 's'}`, !!sp.arm)}</div><p class="hint">They have ${n} now. For ${TERMV.years} years. If they break it, we have a reason for war.</p>`;
    if (fr.length) h += `<h3>Their alliances</h3><div class="chips">${chip('out', 0, 'Keep them', !sp.out)}${chip('out', 1, `Leave ${esc(listTxt(fr.map(cname), 2))}`, !!sp.out)}</div><p class="hint">And no new ones for ${TERMV.years} years.</p>`;
    if (gas > 0) h += `<h3>Their energy</h3><div class="chips">${chip('gas', 0, 'No', !sp.gas)}${chip('gas', 1, `${gas} a year for us`, !!sp.gas)}</div><p class="hint">For ${TERMV.years} years, for nothing.</p>`;
    if (pow || us) h += `<h3>Prisoners</h3><div class="chips">${chip('pow', 'all', 'All go home', sp.pow !== 'pay')}${pow ? chip('pow', 'pay', `They pay ${money(Math.max(0.01, Math.round(pow * POWV.price * 100) / 100))}`, sp.pow === 'pay') : ''}</div><p class="hint">We hold ${menTxt(pow)}, they hold ${menTxt(us)}. Sending theirs home for nothing makes our terms cheaper.</p>`;
    if (deal.votes.length) h += `<h3>Referendums</h3>${deal.votes.map(d => `<div class="row"><div class="grow">${esc(M.districts[d].n)}<small>About ${pct(Bind.poll(d, c, P).v)} would vote for us in half a year</small></div></div>`).join('')}`; return h;
  },
  // everybody at the table: what each did, what it gets, what it thinks
  seats(chip, sp, c, deal) {
    if (!deal.allies.length) return ''; const P = G.player, S = [P, ...deal.allies], R = Table.shares(c, S), v = Table.veto(deal), N = {}; for (const [h, o] of deal.land) if (G.owner[h] === c && S.includes(o)) N[o] = (N[o] || 0) + 1; let h = '<h3>At the table</h3>';
    if (v) h += `<div class="dv ${v.no ? 'no' : 'ok'}"><b>${esc(cname(v.k))} leads the talks: it ${v.no ? 'says no' : 'agrees'}</b><small>It did the most in this war. ${esc(v.no ? worst(v.L) : best1(v.L))}.</small></div>`; else h += '<p class="hint">We did the most in this war, so we lead the talks.</p>';
    h += `<div class="chips">${chip('split', 'hold', 'Each keeps what it holds', sp.split !== 'fair')}${chip('split', 'fair', 'Share by what each did', sp.split === 'fair')}</div>`;
    for (const r of R) { const k = r.k; if (k === P) { h += `<div class="row">${flag(P)}<div class="grow"><b>We</b> <span class="muted">${pct(r.s)} of the war</span><small>${N[P] ? `get ${hexesTxt(N[P])}` : 'get no land'}</small></div></div>`; continue; } const L = Table.opinion(deal, k, R), s = Causes.sum(L), sup = Table.kind(k, c) === 'support', un = (sp.unpaid || []).includes(k); h += `<div class="row" style="flex-wrap:wrap">${flag(k)}<div class="grow"><b>${esc(cname(k))}</b> <span class="muted">${pct(r.s)} of the war</span> ${this.num(s)}<small>${sup ? `Supporter: ${un ? 'no reward' : `gets ${Table.REW[Table.wants(k, P, c)].toLowerCase()}`}` : N[k] ? `gets ${hexesTxt(N[k])}` : 'gets no land'}. ${esc(s >= 0 ? best1(L) : worst(L))}</small></div>${sup ? `<button data-g="unpaid" data-v="${k}">${un ? 'Reward it' : 'No reward'}</button>` : ''}</div>`; }
    return h + '<p class="hint">Below zero: relations fall, and it holds a grudge against us.</p>';
  },
  // a tap on the panel. True when it was one of ours
  set(sp, g, v) { if (['arm', 'out', 'gas'].includes(g)) sp[g] = +v; else if (g === 'pow' || g === 'split') sp[g] = v; else if (g === 'unpaid') { const l = sp.unpaid || []; sp.unpaid = l.includes(+v) ? l.filter(x => x !== +v) : [...l, +v]; } else return false; return true; },
  // one more tap on a district of theirs: we, then each partner at the table, then a vote of its people, then nobody
  tap(D, deal, d, c, hs) {
    const P = G.player, sp = D.spec, n = M.districts[d].n, W = [P, ...deal.allies.filter(k => Table.kind(k, c) !== 'support')], to = deal.land.get(hs[0]), all = hs.every(h => deal.land.get(h) === to) && W.includes(to), i = sp.d[d] === 3 ? W.length : all ? W.indexOf(to) : -1; sp.who = sp.who || {}; let j = i + 1; const seat = hs.includes(homeCap(c)); if (j === W.length && (seat || !Bind.kinDistricts(P, c).includes(d))) j++;
    if (j < W.length) { sp.d[d] = 1; sp.who[d] = W[j]; UI.notify(W[j] === P ? `Demanding all of ${n}` : `${n} goes to ${cname(W[j])}`, 'info'); } else if (j === W.length) { sp.d[d] = 3; delete sp.who[d]; UI.notify(`The people of ${n} vote in half a year: about ${pct(Bind.poll(d, c, P).v)} for us`, 'info'); } else { sp.d[d] = 0; delete sp.who[d]; UI.notify(`Dropped ${n}`, 'info'); }
  },

  /* -------- the leader of our side shows its deal */
  card(x, y, spec) {
    if (!findWar(x, y)) return; const P = G.player, d = Peace.build(x, y, spec), S = [x, ...d.allies], R = Table.shares(y, S), me = R.find(r => r.k === P), s = peaceSummary(P, d.land), L = Table.opinion(d, P, R), t = Causes.reasons(L, 1)[0], o = Table.options(d), look = { label: 'See it on the map', look: 1, effect: 'Look at the new borders first, then decide.', fn: () => PeaceUI.preview(Peace.build(x, y, spec), { title: `Peace with ${cname(y)}`, goLabel: 'Sign', offer: ['table', x, y, spec], back: () => this.card(x, y, spec), go: () => { if (findWar(x, y)) PeaceUI.sign(`Peace with ${cname(y)}`, y, () => Peace.apply(Peace.build(x, y, spec))); } }) };
    UI.eventCard({ kind: 'war', hex: -1, title: `Peace conference: ${cname(y)}`, text: `${cname(x)} leads the talks and offers these terms. We did ${me ? pct(me.s) : 'little'} of the fighting.${t ? ` ${t[0].replace(/^It gets/, 'We get').replace(/^Its /, 'Our ').replace(/^It likes/, 'We like')}.` : ''}`, remake: ['table', x, y, spec],
      html: `<ul class="terms">${Peace.terms(d).map(q => `<li>${esc(q)}</li>`).join('')}</ul><div class="pvrow"><canvas class="pvc" width="216" height="144"></canvas><div class="pvx"><span class="pvs">${s.html}${PeaceUI.infoLine(Peace.landInfo(P, d.land))}</span></div></div>`,
      after(box) { const cv = box.querySelector('canvas.pvc'), a = peaceArea(x, y, [d.land]); if (cv && a) peaceThumb(cv, x, y, d.land, a); }, options: [o[0], look, ...o.slice(1)] });
  },

  /* -------- what runs on after a war */
  treaties() {
    const P = G.player, l = []; for (const b of G.dip.bind || []) if (b.c === P || b.by === P) { const o = b.c === P ? b.by : b.c; l.push(`<div class="row">${flag(o)}<div class="grow">${b.c === P ? 'We may' : `${esc(cname(o))} may`} ${b.k === 'arm' ? `have at most ${b.n} brigade${b.n === 1 ? '' : 's'} (now ${Causes.brigades(b.c)})` : 'join no alliance'}<small>By the peace with ${b.c === P ? esc(cname(o)) : 'us'}, until ${dateStr(b.until)}</small></div>${b.c === P ? `<button data-act="unbind" data-k="${b.k}" data-c="${o}">Break it</button>` : ''}</div>`); }
    for (const v of G.dip.votes || []) if (v.f === P || v.t === P) l.push(`<div class="row"><div class="grow">${esc(M.districts[v.d].n)} votes on ${dateStr(v.on)}<small>${v.t === P ? `About ${pct(Bind.poll(v.d, v.f, P).v)} would join us` : `About ${pct(Bind.poll(v.d, P, v.t).v)} would join ${esc(cname(v.t))}`}. Trouble there and legitimacy change it.</small></div></div>`);
    for (const [o, n] of Flight.at(P)) l.push(`<div class="row">${flag(o)}<div class="grow">${menTxt(n)} refugees from ${esc(cname(o))}<small>All refugees cost us ${money(Flight.cost(P))} a year. After their war they go home bit by bit.</small></div></div>`); { const n = Flight.from(P); if (n >= 500) l.push(`<div class="row"><div class="grow">${menTxt(n)} of our people fled abroad<small>They come home when our wars are over.</small></div></div>`); }
    for (const k in G.dip.rev || {}) if ((k & 255) === P && G.dip.rev[k] >= 10) l.push(`<div class="row" data-act="country" data-c="${k >> 8}">${flag(k >> 8)}<div class="grow">${esc(cname(k >> 8))} wants revenge: ${Math.round(G.dip.rev[k])} of 100<small>It counts when they think about a war. It fades slowly.</small></div>${OPENS}</div>`); return l.length ? `<h3>After the war</h3>${l.join('')}` : '';
  },
  rebuild() { const P = G.player, r = Rebuild.look(P), on = Rebuild.on(P); return !r.n && !on ? '' : `<div class="row"><div class="grow"><b>War damage</b><small>${hexesTxt(r.n)}, ${(r.share * 100).toFixed(1)}% of our output is missing. It heals by itself, about ${Dmg.HEAL} points a month.${r.n ? ` Rebuilding: ${Dmg.HEAL + REBV.points} points a month for about ${money(r.cost)} a month, done in ${monthsTxt(r.months)}.` : ''}</small></div><button data-act="rebuild" class="${on ? 'pri' : ''}">${on ? 'Rebuilding' : 'Rebuild'}</button></div>`; },
  voters(v) { return v ? `<h4>Our voters</h4><p class="wq">${v.party ? `${esc(v.party)} ${plus(v.votes)} points, legitimacy ${plus(v.legit)}.` : ''} ${v.L.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5).map(x => `${esc(x[0])} ${this.num(x[1])}`).join(' · ')}</p>` : ''; },
};
Object.assign(ACT, {
  cease: d => TableUI.cease(+d.c), swap: d => TableUI.swap(+d.c), table: d => TableUI.table(+d.c), hold: d => TableUI.hold(+d.c), broker: d => TableUI.broker(+d.a, +d.b),
  unbind(d) { const P = G.player, x = Bind.list().find(b => b.c === P && b.by === +d.c && b.k === d.k); if (x) TableUI.ask(`Break the peace terms with ${esc(cname(x.by))}?`, `<p class="muted">Trust in our word −${TRUSTV.terms}, relations with them −25, and they have a reason for war against us.</p>`, [['Keep our word', ''], ['Break them', '', () => Act.run({ t: `We break the terms with ${cname(x.by)}`, c: x.by, bad: true }, () => Bind.break(x)), 'warn']]); },
  rebuild() { const P = G.player; Rebuild.set(P, !Rebuild.on(P)); UI.notify(Rebuild.on(P) ? 'We rebuild what the war broke' : 'Rebuilding stops', 'info'); UI.render(); },
});
Object.assign(OPWHEN, { cease: 'answer on', swap: 'answer on', broker: 'answer on' });
REMAKE.table = (x, y, spec) => TableUI.card(x, y, spec);
(function () {
  const op = TermsUI.open; TermsUI.open = function (a, c, b) { if (['cease', 'swap', 'table', 'hold'].includes(a)) { TableUI[a](c); return true; } if (a === 'broker') { TableUI.broker(+b.dataset.x, +b.dataset.y); return true; } return op.call(this, a, c, b); };
  // the country window: our war with it, or its wars with others
  const ex = CountryExtra.html; CountryExtra.html = function (c) {
    const P = G.player; let h = ex.call(this, c); if (c === P || !isState(c)) return h; const R = TermsUI.row;
    if (!atWar(P, c)) { const l = Will.wars(c).filter(w => TableUI.mediate(w)); if (l.length) h += `<h3 class="dh">Make peace between others</h3>${l.slice(0, 3).map(w => R('broker', `Talks between ${esc(cname(w.a))} and ${esc(cname(w.b))}`, 'See what both sides think, before our diplomats begin.').replace('data-a="broker"', `data-a="broker" data-x="${w.a}" data-y="${w.b}"`)).join('')}`; } return h;
  };
  const tr = PeaceUI.treaties; PeaceUI.treaties = function () { return tr.call(this) + TableUI.treaties(); };
  const pe = UI.p_economy.bind(UI); UI.p_economy = function () { return TableUI.rebuild() + pe(); };
  const tn = ACT.train; ACT.train = function (d) { const t = Bind.why(G.player); return t ? UI.notify(t, 'bad') : tn.call(ACT, d); };
  if (ACT.merc) { const mc = ACT.merc; ACT.merc = function (d) { const t = Bind.why(G.player); return t ? UI.notify(t, 'bad') : mc.call(ACT, d); }; }
  const ht = WarEnd.html; WarEnd.html = function (s) { const h = ht.call(this, s); return s.voters ? h.replace(/<h4>At home/, TableUI.voters(s.voters) + '<h4>At home') : h; };
  if (Will.story) { const st = Will.tellEnd; Will.tellEnd = function (...a) { Will.vote = After.ours(); try { return st.apply(this, a); } finally { Will.vote = null; } }; const sy = Will.story; Will.story = function (E, ...a) { const s = sy.call(this, E, ...a); if (s && Will.vote && E.a == null) s.voters = Will.vote; return s; }; }
})();
