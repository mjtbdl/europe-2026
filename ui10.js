/* Europe 2026: the screens of parties, influence and spies (version 4.0): the ladder of influence with what we can ask for, a party of our own abroad,
   foreign money at home, loans against a pledge, secret deals, the steps of a union, and where our spies strike. Rules: influence.js, loans.js, unions.js */
'use strict';

const yesNo = (s, yes = 'They would do it', nope = 'They would refuse') => `<span class="${s > 0 ? 'good' : 'bad'}">${s > 0 ? yes : nope} (${WhyUI.num(s) || 0})</span>`;
const perMonth = v => `${signed1(v)} a month`;
// a list of small numbers a month, with two digits
const Months = L => `<div class="why">${L.map(([t, v]) => `<div><span>${esc(t)}</span>${v ? `<b>${signed1(v)}</b>` : ''}</div>`).join('')}</div>`;

/* ---------------------------------------------------------------- the page of a country: influence, at the top of Politics */
const SwayUI = {
  FOE: ['refuse', 'sanc'],
  html(c) {
    const P = G.player, V = INFV.steps, i = Pol.influence(P, c), s = Sway.step(P, c), M0 = Sway.month(P, c), sum = i > 0 || M0.length > 1 ? M0.reduce((x, y) => x + y[1], 0) : 0, over = Sway.over(c).filter(x => x[0] !== P).slice(0, 4), foe = this.foe(c);
    let h = `<h3 class="dh">Influence</h3><div class="row"><div class="grow">Influence ${Math.round(i)} of 100${i >= 1 ? ` <i class="gn">${perMonth(sum)}</i>` : ''}${Win.meter(i / 100)}</div><button data-a="swayWhy">Why?</button></div>`;
    if (over.length) h += `<div class="muted">Others: ${over.map(x => `${esc(cname(x[0]))} ${Math.round(x[1])}`).join(', ')}.</div>`; const busy = this.busy(c), ask = (w, t, L) => Cards.row('sway_' + w, esc(t), busy ? '' : Cards.yes({ ok: Causes.sum(L) > 0 }), { off: busy });
    if (busy) h += `<div class="muted">${esc(busy)}.</div>`; if (s === 4) h += this.row('friendWhy', '<span class="good">Their government is our friend</span>'); else if (s === 3) { const why = Sway.friendNo(P, c); h += ask('friend', 'Ask them to stand with us', why ? [] : Sway.friendWhy(P, c, false)); }
    for (const w in INFV.asks) { const x = this.FOE.includes(w) ? foe : undefined; if (!Sway.no(P, c, w, x)) h += ask(w, Sway.label(w, x), Sway.why(P, c, w, x)); } return h;
  },
  // what we could ask for with more influence
  later(c) { const P = G.player, V = INFV.steps, l = {}; for (const w in INFV.asks) if (Sway.no(P, c, w, this.FOE.includes(w) ? this.foe(c) : undefined).startsWith('Needs influence')) (l[INFV.asks[w].step] = l[INFV.asks[w].step] || []).push(lowFirst(INFV.asks[w].n)); return Object.keys(l).map(k => `<p class="muted">With ${V[k].from} we could ask them to ${esc(listTxt(l[k], 9))}.</p>`).join(''); },
  foe(c) { return Sway.foes(G.player, c).sort((a, b) => Pol.neighbours(c).includes(b) - Pol.neighbours(c).includes(a) || Causes.brigades(b) - Causes.brigades(a))[0]; },
  main: L => (Causes.sum(L) > 0 ? best1(L) : worst(L)),
  busy(c) { const o = Ops.find(x => x.k === 'sway' && x.c === G.player && x.t === c); return o ? `They think about our last wish: ${daysTxt(Ops.left(o))}` : ''; },
  row: (a, label, fact, off) => TermsUI.row(a, label, fact, off),
  back: c => () => countryDialog(c),
  why(c) { const P = G.player, L = Sway.month(P, c); Win.open(`<h2>${flag(c)}Our influence in ${esc(cname(c))}</h2><p>${Math.round(Pol.influence(P, c))} of 100. A month:</p>${Months(L)}<p class="muted">Investments, loans, trade, aid, a party of ours, a common union and help for their ambition make it grow. Every wish that they fulfil uses some of it.</p>${INFV.steps.map((s, i) => `<div class="row"><div class="grow"><b>${s.n}</b><small>${s.d}.</small></div><span class="muted">${i === 4 ? 'they must agree' : s.from}</span></div>`).join('')}${this.later(c)}`, this.back(c)); },
  friend(c) { const L = Sway.friendWhy(G.player, c); Win.open(`<h2>${flag(c)}A friendly government</h2>${Verdict.html(L, 'It stays our friend', 'It will leave us soon')}`, this.back(c)); },
  // one wish: the card asked already (CCARD.sway)
  ask(c, w) { const P = G.player, x = this.FOE.includes(w) ? this.foe(c) : undefined; Act.run({ t: `Our wish in ${cname(c)}`, c, at: { c }, tab: 'Politics', note: `${w === 'friend' ? `We ask ${cname(c)} to stand with us` : Sway.label(w, x)}.` }, () => Sway.start(P, c, w, x)); countryDialog(c); },

  /* ------------------------------------------------ a party of our own there */
  party(c) {
    const P = G.player, o = Plant.of(P, c), op = Ops.find(x => x.k === 'plant' && x.c === P && x.t === c), V = INFV.party; if (G.pol[c].gov === 'aut') return ''; let h = '<h3 class="dh">Our own party there</h3>'; if (op) return h + `<div class="muted">Our people found it now. ${daysTxt(Ops.left(op))} left.</div>`;
    if (!o) { const why = Plant.no(P, c); return h + Cards.row('plant', 'Found a party', why ? Cards.miss(why) : money(G.ec[c].gdp * V.cost), { off: why }); }
    const x = Plant.party(o); if (!x) return ''; const g = Plant.gain(o), r = Plant.risk(o);
    return h + `<div class="row"><div class="grow"><b>${esc(x.n)}</b> <span class="muted">${FAM[x.f]} · ${esc(x.ln || '')}</span>${x.g ? ' <span class="tag">governs</span>' : ''}<small>${x.s.toFixed(1)}%, <span class="${g >= 0 ? 'good' : 'bad'}">${signed1(g, ' points')} a month</span> · ${money(Plant.cost(c, o.m))} a year</small><small>${o.out ? 'Everybody knows that we pay it' : r < 0.0005 ? 'Nobody asks where its money comes from' : `Chance that it comes out: ${(100 * r).toFixed(1)}% a month`}</small>${Win.meter(x.s / 100)}</div><button data-a="partyWhy">Why?</button></div><div class="btns">${V.payName.map((n, i) => `<button data-a="partyPay" data-m="${i}" class="${o.m === i ? 'pri' : ''}">${n}</button>`).join('')}</div>`;
  },
  partyWhy(c) { const P = G.player, o = Plant.of(P, c), x = Plant.party(o); Win.open(`<h2>${esc(x.n)}</h2><p>${x.s.toFixed(1)}% of the votes. A month:</p>${Months(Plant.grow(o))}<p class="muted">${o.paid ? `Paid until now: ${money(o.paid)}. ` : ''}More money brings more votes, and more people who ask where it comes from.</p>${Cards.act('partyEnd', 'Leave the party alone', '', `data-c="${c}"`)}`, this.back(c)); },

  /* ------------------------------------------------ our own country: who pays parties here (page Politics, Parties) */
  home() {
    const P = G.player, p = G.pol[P], l = Guard.list(P).filter(m => Guard.known(m) || Guard.suspect(m)), over = Sway.over(P).slice(0, 5), law = Ops.find(o => o.k === 'moneylaw' && o.c === P), case1 = Ops.find(o => o.k === 'expose' && o.c === P); if (p.gov === 'aut') return ''; let h = '<h3>Parties paid from abroad</h3>'; if (!l.length) h += '<div class="muted">We know of nobody.</div>';
    for (const m of l) { const k = Guard.known(m), v = Guard.votes(P, m); h += Cards.act('guardWin', esc(m.p), `${v.toFixed(1)}%`, `data-c="${m.c}" data-p="${esc(m.p)}"`, { sub: k ? `paid by ${esc(cname(m.c))}` : 'paid by somebody?' }); }
    if (case1) h += `<div class="muted">Our prosecutor looks into ${esc(case1.p)}: ${daysTxt(Ops.left(case1))} left.</div>`;
    h += law ? Cards.act('', 'Money from abroad', `vote in ${daysTxt(Ops.left(law))}`, '', { off: 'vote', dead: 1 }) : p.noMoney ? '<div class="row"><div class="grow">Money from abroad is forbidden</div><button data-act="guardFree">Allow it</button></div>' : Cards.act('guardBan', 'Forbid money from abroad');
    if (over.length) h += `<div class="muted">Who has a say in our country: ${over.map(x => `${esc(cname(x[0]))} ${Math.round(x[1])}`).join(', ')}.</div>`; return h;
  },
};

/* ---------------------------------------------------------------- loans. S: { c: lender, t: who gets it, ask: we are the one who asks, v, r, y: places in the lists, p: place of the pledge } */
const LoanUI = {
  s: null,
  // rows on the page of a country
  html(c) {
    const P = G.player, l = Loan.list().filter(x => (x.c === P && x.t === c) || (x.c === c && x.t === P)), o = Ops.find(x => x.k === 'loan' && x.c === P && x.t === c), busy = o ? `They think about it: ${daysTxt(Ops.left(o))}` : '', need = Loan.need(c); let h = '<h3 class="dh">Money</h3>'; for (const x of l) h += this.line(x, 'data-a');
    h += SwayUI.row('loan', 'Lend them money', need > 14 ? 'they need it badly' : need > 6 ? 'they could use it' : '', busy || (Loan.places(c).length ? '' : 'They have nothing left to pledge')); h += SwayUI.row('borrow', 'Borrow from them', '', busy || (Loan.places(P).length ? '' : 'We have nothing left to pledge')); return h;
  },
  line(x, at) {
    const P = G.player, us = x.c === P, o = us ? x.t : x.c, y = Math.max(1, Math.round(x.v / Math.max(1e-9, x.pay))), a = (w, t, cls = '') => `<button ${at}="loanDo" data-id="${x.id}" data-w="${w}" class="${cls}">${t}</button>`;
    return `<div class="row" style="flex-wrap:wrap">${flag(o)}<div class="grow"><b>${us ? `${esc(cname(o))} owes us` : `We owe ${esc(cname(o))}`} ${money(x.v)}</b><small>${money(x.pay)} a year at ${x.r}%, about ${y} year${y > 1 ? 's' : ''} more · pledge: ${esc(lowFirst(Loan.place(x.pl)))}</small>${x.late ? `<small class="bad">${us ? 'They have' : 'We have'} not paid for ${x.late} month${x.late > 1 ? 's' : ''}</small>` : ''}</div>${us ? (x.late ? `<div class="btns" style="width:100%;margin:2px 0 0">${a('wait', 'Give time')}${x.pl.k === 'none' ? '' : a('take', 'Take the pledge', 'warn')}${a('ally', 'Demand an alliance')}</div>` : a('why', 'Will they pay?')) : `<div class="btns" style="width:100%;margin:2px 0 0">${a('pay', `Pay it all back`)}${a(x.stop ? 'go' : 'stop', x.stop ? 'Pay again' : 'Stop paying')}</div>`}</div>`;
  },
  do(id, w) {
    const x = Loan.get(id), P = G.player; if (!x) return; const T = cname(x.t), C = cname(x.c), run = (t, f, o = {}) => { UI.closeDialog(); Act.run({ t, c: x.c === P ? x.t : x.c, main: 'infl2', go: ['diplomacy', 'Loans'], ...o }, f); UI.render(); };
    if (w === 'why') return Win.open(`<h2>${flag(x.t)}Will they pay?</h2>${Verdict.html(Loan.payWhy(x), 'They go on paying', 'They will stop paying')}`); if (w === 'wait') return run(`${T} gets time to pay`, () => Loan.wait(x), { at: { c: x.t } }); if (w === 'pay') return run(`Loan of ${C} paid back`, () => Loan.payOff(x), { main: 'cost', at: { c: x.c } }); if (w === 'go') return run('We pay again', () => Loan.stopPaying(x, false), { note: 'From next month on.' });
    if (w === 'stop') return TableUI.ask('Stop paying?', `<p>We owe ${esc(C)} ${money(x.v)}. The pledge: ${esc(lowFirst(Loan.place(x.pl)))}.</p><p class="muted">Relations −8, trust in our word −6. After two months they give us time, want an alliance, or take the pledge. For five years others lend to us less gladly.</p>`, [['Go on paying', ''], ['Stop paying', '', () => run(`We stop paying ${C}`, () => Loan.stopPaying(x, true), { bad: true, at: { c: x.c } }), 'warn']]);
    if (w === 'take') return TableUI.ask('Take the pledge?', `<p>${esc(Loan.place(x.pl))}. ${esc(Loan.takeText(x))}</p><p class="muted">Relations with ${esc(T)} ${signed(INFV.loans.take.relations)}, its nationalists are angry.</p>`, [['Not now', ''], ['Take it', '', () => run(Loan.place(x.pl), () => Loan.take(x), { at: { c: x.t }, h: x.pl.h, main: 'rel:' + x.t, note: Loan.takeText(x) }), 'pri']]);
    const L = Loan.allyWhy(x); TableUI.ask(`${flag(x.t)}An alliance for the debt?`, `<p class="muted">They sign an alliance with us, and we forgive ${money(x.v)}.</p>${Verdict.html(L, 'They would sign', 'They would refuse')}`, [['Demand it', '', () => run(Causes.sum(L) > 0 ? `${T} signs an alliance` : `${T} refuses`, () => { const r = Loan.ally(x); if (!r.ok) Pol.addRel(P, x.t, -4, 0, 'Our demand'); }, { at: { c: x.t }, main: 'rel:' + x.t, bad: Causes.sum(L) <= 0, note: Causes.sum(L) > 0 ? null : `Reason: ${lowFirst(worst(L))}.` }), 'pri', Pol.allied(P, x.t) ? 'We are allies already' : ''], ['Not now', '']]);
  },
  /* ------------------------------------------------ the sheet */
  open(c, ask) { const P = G.player, S = this.s = { c: ask ? c : P, t: ask ? P : c, ask, v: 2, r: 3, y: 2, p: 0 }, R = INFV.loans.rates, m = Loan.market(S.t); S.r = Math.max(0, R.findIndex(r => r >= m - 1)); while (S.v > 0 && this.sum() > Loan.most(S.c, S.t)) S.v--; this.draw(true); },
  sum() { return +(G.ec[this.s.t].gdp * INFV.loans.sizes[this.s.v]).toPrecision(2); },
  deal() { const S = this.s, pl = Loan.places(S.t)[S.p]; return { c: S.c, t: S.t, v: this.sum(), r: INFV.loans.rates[S.r], y: INFV.loans.years[S.y], pl: pl && { k: pl.k, h: pl.h } }; },
  draw(top) {
    const S = this.s, D = this.deal(), o = S.ask ? S.c : S.t, no1 = Loan.no(D), L = no1 ? [] : S.ask ? Loan.lendWhy(D) : Loan.why(D), pay = Loan.yearly(D.v, D.r, D.y), pl = Loan.places(S.t), them = S.ask ? 'we' : 'they', line = (t, sub, k) => `<div class="row"><div class="grow"><b>${t}</b><small>${sub}</small></div><button data-t="${k}" data-v="-1" aria-label="Less">−</button><button data-t="${k}" data-v="1" aria-label="More">+</button></div>`;
    const bind = box => { if (top) box.scrollTop = 0; box.querySelectorAll("[data-t]").forEach(b => b.onclick = () => this.tap(b.dataset)); }; bind.keep = true;
    UI.dialog(`<h2>${flag(o)}${S.ask ? `A loan from ${esc(cname(o))}` : `A loan for ${esc(cname(o))}`}</h2>${no1 ? '' : Verdict.line(L, S.ask ? 'They would lend it' : 'They would take it', 'They would refuse')}${line(money(D.v), `${(100 * D.v / G.ec[S.t].gdp).toFixed(1)}% of ${S.ask ? 'our' : 'their'} output`, 'v')}${line(`${D.r}% interest`, `The banks take ${Loan.market(S.t).toFixed(1)}% from ${S.ask ? 'us' : `them, and ${Loan.market(S.c).toFixed(1)}% from us`}`, 'r')}${line(`${D.y} years`, `${S.ask ? 'We' : 'They'} pay ${money(pay)} a year, ${money(pay * D.y)} in all`, 'y')}
      <h3 class="dh">The pledge if ${them} stop paying</h3><div class="btns">${pl.map((p, i) => `<button data-t="p" data-v="${i}" class="${i === S.p ? 'pri' : ''}">${esc(Loan.place(p))}</button>`).join('')}</div>${D.pl ? `<p class="muted">${D.pl.k === 'base' ? `Brigades of ${esc(cname(S.c))} may stand in the country.` : `Whoever runs it earns ${money(Loan.income(D.pl))} a year.`}</p>` : ''}${no1 ? `<p class="muted">${esc(no1)}.</p>` : Verdict.html(L, S.ask ? 'They would lend it' : 'They would take it', 'They would refuse')}<p class="muted">${S.ask ? 'Their influence here' : 'Our influence there'} +3 now and about ${signed1(Math.min(INFV.month.loanMost, 100 * D.v / G.ec[S.t].gdp * INFV.month.loan))} a month while the money is owed.</p>${Cards.foot('data-t="back"', 'data-t="go"', S.ask ? `Ask for ${money(D.v)}` : `Offer ${money(D.v)}`, no1 ? ' ' : '')}`, bind);
  },
  tap(d) {
    const S = this.s, V = INFV.loans, v = +d.v, move = (k, n) => { S[k] = within(S[k] + v, 0, n - 1); }; if (d.t === 'p') S.p = v; else if (d.t === 'v') { move('v', V.sizes.length); while (S.v > 0 && this.sum() > Loan.most(S.c, S.t)) S.v--; } else if (d.t === 'r') move('r', V.rates.length); else if (d.t === 'y') move('y', V.years.length); else if (d.t === 'back') return countryDialog(S.ask ? S.c : S.t);
    else if (d.t === 'go') { const D = this.deal(), o = S.ask ? S.c : S.t; UI.closeDialog(); Act.run({ t: S.ask ? `We ask ${cname(o)} for a loan` : `A loan for ${cname(o)}`, c: o, at: { c: o }, note: Loan.words(D) + '.', go: ['diplomacy', 'Loans'] }, () => Ops.start({ k: 'loan', c: G.player, t: o, D, ask: S.ask ? 1 : 0, days: 5 + rnd() * 4 })); UI.render(); updateTop(); return; } this.draw();
  },
  // the page Deals: what runs, what others owe each other, pledges that were taken
  page() {
    const P = G.player, l = Loan.list(), mine = l.filter(x => x.c === P || x.t === P), rest = l.filter(x => x.c !== P && x.t !== P).sort((a, b) => b.v - a.v), held = (G.dip.held || []).filter(h => h.c === P || h.t === P); let h = '<h3>Loans</h3>'; for (const x of mine) h += this.line(x, 'data-act'); if (!mine.length) h += `<div class="muted">Nobody owes us money, and we owe nobody.</div>${Go.row('page|diplomacy|Countries', 'Choose a country, then Politics, to lend')}`;
    for (const x of held) h += `<div class="row" data-act="goHex" data-h="${x.h}"><div class="grow">${esc(Loan.place(x))}<small>${x.c === P ? `We run it: a pledge of ${esc(cname(x.t))}` : `${esc(cname(x.c))} runs it: our pledge`}, until ${dateStr(x.until)}</small></div>${OPENS}</div>`; if (rest.length) h += `<div class="row"><div class="grow">Loans between others: ${rest.length}<small>Who holds the debt has a say in the country. It can be bought.</small></div><button data-act="loansOf">Look</button></div>`; return h;
  },
  others() { const P = G.player, l = Loan.list().filter(x => x.c !== P && x.t !== P).sort((a, b) => b.v - a.v); Win.open(`<h2>Loans between others</h2>${l.slice(0, 20).map(x => { const o = Ops.find(y => y.k === 'buyloan' && y.c === P && y.l === x.id), why = o ? `Answer in ${daysTxt(Ops.left(o))}` : Loan.sellNo(P, x), L = why ? [] : Loan.sellWhy(P, x); return `<div class="row">${flag(x.t)}<div class="grow"><b>${esc(cname(x.t))} owes ${esc(cname(x.c))} ${money(x.v)}</b><small>${x.late ? '<span class="bad">It has stopped paying.</span> ' : ''}${why ? esc(why) + '.' : `${yesNo(Causes.sum(L), 'They would sell', 'They would keep it')}. ${esc(SwayUI.main(L))}.`}</small></div></div>${why ? '' : Cards.act('loanBuy', 'Buy it', money(Loan.price(x)), `data-id="${x.id}"`)}`; }).join('')}`); },
};

/* ---------------------------------------------------------------- secret deals on the page Deals */
const SecretUI = {
  page() {
    const P = G.player, l = Secret.list().filter(x => x.a === P || x.b === P || x.known); if (!l.length) return ''; return `<h3>Secret deals</h3>${l.map(x => { const us = x.a === P || x.b === P, twice = Secret.hurt(x).some(h => h[2] === INFV.secret.both); return `<div class="row"><div class="grow"><b>${us ? `With ${esc(cname(x.a === P ? x.b : x.a))}` : `${esc(cname(x.a))} and ${esc(cname(x.b))}`}</b><small>${esc(Deal.words({ a: x.a, b: x.b, A: x.A, B: x.B }, !us))}</small><small>${us ? `Chance that it comes out: ${(100 * Secret.risk(x).p).toFixed(1)}% a month${twice ? '. <span class="bad">The same land is promised to another country</span>' : ''}` : 'Our spies found it'}</small></div>${us ? '' : `<button data-act="secretTell" data-id="${x.id}">Tell all</button>`}</div>`; }).join('')}`;
  },
  // the switch in the sheet of a deal
  row() { const S = Terms.s, D = S.D, l = D.secret ? [...new Set(Secret.hurt(D).map(h => cname(h[0])))] : [], n = D.secret ? Secret.risk({ ...D }) : null; return `<div class="row"><div class="grow"><b>${D.secret ? 'A secret deal' : 'A deal that everybody may know'}</b><small>${D.secret ? `Nobody hears of it. Chance that it comes out: ${(100 * n.p).toFixed(1)}% a month.${l.length ? ` Then ${esc(listTxt(l, 3))} ${l.length > 1 ? 'are' : 'is'} furious.` : ''}` : 'In secret, others cannot answer it. Money, passage and promises can stay secret.'}</small></div><button data-t="secret" class="${D.secret ? 'pri' : ''}">${D.secret ? 'Make it open' : 'Make it secret'}</button></div>`; },
};

/* ---------------------------------------------------------------- unions: the steps */
const UnionUI = {
  row(B) { const n = Union.lv(B); return `<small>Step ${n} of 5: ${Union.name(n).toLowerCase()} · output of each member +${(100 * Union.output(B)).toFixed(1)}%</small>`; },
  open(id) {
    const P = G.player, B = Union.get(id); if (!B) return; const n = Union.lv(B), S = Union.STEPS(), in1 = B.members.includes(P), why = Union.no(B), l = !why && in1 ? Union.look(B, P) : [], g = Union.gdp(B);
    Win.open(`<h2>${esc(B.name)}</h2><p class="muted">${esc(listTxt(B.members.map(cname), 12))}.</p>${S.map((s, i) => `<div class="row"><div class="grow"><b class="${i < n ? 'good' : ''}">${i < n ? '✓ ' : ''}${s.n}</b><small>${s.d}</small></div><span class="muted">+${(100 * Union.output(B, g, i + 1)).toFixed(1)}%</span></div>`).join('')}
      ${n < 5 && in1 ? `<h3 class="dh">Next: ${S[n].n.toLowerCase()}</h3>${l.map(x => `<div class="row">${flag(x.m)}<div class="grow"><b>${esc(cname(x.m))}</b><small>${yesNo(x.s, 'For it', 'Against it')}. ${esc(SwayUI.main(x.L))}</small></div><button data-act="unionWhy" data-id="${id}" data-m="${x.m}">Why?</button></div>`).join('')}` : ''}${in1 && n < 5 ? Cards.act('unionGo', `Propose ${S[n].n.toLowerCase()}`, Cards.yes({ ok: !why && l.every(x => x.s > 0) }), `data-id="${id}"`, { off: why }) : ''}${in1 ? Cards.act('unionLeave', 'Leave the union', '', `data-id="${B.id}"`) : ''}`);
  },
  why(id, m) { const B = Union.get(id); Win.open(`<h2>${flag(m)}${esc(cname(m))}: ${Union.STEPS()[Union.lv(B)].n.toLowerCase()}</h2>${Verdict.html(Union.why(B, m, G.player), 'For it', 'Against it', 9)}`, () => this.open(id)); },
};

/* ---------------------------------------------------------------- spies: where they strike, and against whom they turn a country (DIP-26) */
const SpyUI = {
  KINDS: ['sabotage', 'rebels', 'stir'],
  regions(c) { const R = new Map(); for (const h of ownHexes(c)) { const r = M.region[h]; let x = R.get(r); if (!x) R.set(r, x = { r, hs: [], u: 0 }); x.hs.push(h); x.u += G.unrest[h]; } const all = G.ec[c].gdp; return [...R.values()].map(x => ({ ...x, u: x.u / x.hs.length, out: Econ.placeOut(x.hs, c), all, kin: x.hs.reduce((s, h) => s + kinShare(G.player, h), 0) / x.hs.length })); },
  // the places for the card, the best one first: [{ v, name, n: how it looks in the list, f: one fact, l: its rows on the card }]
  places(c, k) {
    const P = G.player; if (k === 'stir') return Pol.neighbours(c).filter(x => x !== P && isState(x) && !atWar(c, x)).sort((a, b) => Pol.rel(c, a) - Pol.rel(c, b)).map(x => { const f = World2.flash(c, x), r = Pol.rel(c, x); return { v: x, name: cname(x), n: `${flag(x)}${esc(cname(x))}`, f: Cards.num(r), l: [['Relations between them', Cards.num(r)], f && [`Tension over ${f.place}`, `${Math.round(f.heat)} of 100`]] }; });
    const m = x => money(x).replace('.0 ', ' '); return this.regions(c).sort((a, b) => (k === 'sabotage' ? b.out - a.out : b.u - a.u || b.kin - a.kin)).slice(0, 30).map(x => ({ v: x.r, name: M.regions[x.r].n, n: esc(M.regions[x.r].n), ...(k === 'sabotage' ? { f: `−${m(x.out * Pol.sabotage(c, x.r) / 2)}`, l: [['They lose in six months', `about ${money(x.out * Pol.sabotage(c, x.r) / 2)}`], ['Its part of their output', pct(x.out / x.all)]] } : { f: `unrest ${Math.round(x.u)}`, l: [['Unrest there', Cards.ch(x.u, x.u + 25)], x.kin >= 5 && ['Our people there', pct(x.kin / 100)]] }) }));
  },
  go(c, k, v) { const P = G.player, S = CDO.act(c, { dataset: { k } }), n = k === 'stir' ? cname(v) : M.regions[v].n; UI.closeDialog(); Act.run({ at: { c }, c, main: 'net', ...S, note: k === 'stir' ? `Against ${n}.` : `In ${n}.` }, () => { const r = Pol.spyStart(P, c, k, v); return r.ok ? null : { t: r.why }; }); dirtyMap = true; UI.render(); updateTop(); countryDialog(c); },
};

/* ---------------------------------------------------------------- buttons */
{
  // on the page of a country
  const on = TermsUI.open; TermsUI.open = function (a, c, b) {
    const P = G.player; if (on.call(this, a, c, b)) return true; if (a.startsWith('sway_')) SwayUI.ask(c, a.slice(5)); else if (a === 'swayWhy') SwayUI.why(c); else if (a === 'friendWhy') SwayUI.friend(c); else if (a === 'partyWhy') SwayUI.partyWhy(c); else if (a === 'loan') LoanUI.open(c, false); else if (a === 'borrow') LoanUI.open(c, true); else if (a === 'loanDo') LoanUI.do(+b.dataset.id, b.dataset.w);
    else if (a === 'partyPay') { const o = Plant.of(P, c), m = +b.dataset.m; if (o && o.m !== m) { Act.run({ t: `${o.n}: ${['no money', 'little money', 'enough money', 'a lot of money'][m]}`, key: 'party' + c, c, tab: 'Politics', l: () => [T('Votes a month', '', signed1(Plant.gain(o, m), ' points'), Math.sign(Plant.gain(o, m))), T('Price a year', '', money(Plant.cost(c, m)))] }, () => { o.m = m; }); countryDialog(c); } }
    else return false; return true;
  };
  const page = TermsUI.page; TermsUI.page = function () { return page.call(this) + SecretUI.page() + LoanUI.page(); };
  const soc = UI.p_society.bind(UI); UI.p_society = function () { return soc().replace(/<h3>Stability /, m => SwayUI.home() + m); };
}
Object.assign(ACT, {
  plantGo: d => { const P = G.player, c = +d.c, f = d.f; UI.closeDialog(); if (Plant.no(P, c)) return; Act.run({ t: `A new party in ${cname(c)}`, c, at: { c }, main: 'cost', tab: 'Politics', note: `${Plant.name(P, c, f)}, ${FAM[f]}.` }, () => Plant.start(P, c, f)); countryDialog(c); },
  partyEnd: d => { const o = Plant.of(G.player, +d.c); UI.closeDialog(); if (o) Act.run({ t: `We leave ${o.n} alone`, c: o.t, tab: 'Politics', note: 'We pay nothing more.' }, () => Plant.close(o)); countryDialog(+d.c); },
  guardWin: d => { const c = +d.c, t = { expel: `Diplomats of ${cname(c)} expelled`, expose: `Our prosecutor looks into ${d.p}`, forbid: `${d.p} is forbidden`, ban: 'A law against foreign money' }[d.k]; Act.run({ t, c, at: { c }, go: ['society', 'Parties'], main: d.k === 'expel' ? 'rel:' + c : 'legit' }, () => Guard.act(d.k, c, d.p)); UI.render(); },
  guardBan: () => { Act.run({ t: 'A law against foreign money', go: ['society', 'Parties'] }, () => Guard.act('ban')); UI.render(); }, guardFree: () => { Act.run({ t: 'Money from abroad is allowed again', go: ['society', 'Parties'], note: 'Everybody can pay parties here openly.' }, () => Guard.act('allow')); UI.render(); },
  loanDo: d => LoanUI.do(+d.id, d.w), loansOf: () => LoanUI.others(), loanBuy: d => { const x = Loan.get(+d.id); UI.closeDialog(); if (x) Act.run({ t: `We want to buy a loan of ${cname(x.t)}`, c: x.c, note: `${money(Loan.price(x))} to ${cname(x.c)}.`, go: ['diplomacy', 'Loans'] }, () => Ops.start({ k: 'buyloan', c: G.player, t: x.c, l: x.id, days: 6 + rnd() * 4 })); UI.render(); },
  secretTell: d => { const x = Secret.get(+d.id); if (x) TableUI.ask('Tell everybody?', `<p>${esc(cname(x.a))} and ${esc(cname(x.b))}: ${esc(Deal.words({ a: x.a, b: x.b, A: x.A, B: x.B }, true))}</p><p class="muted">Both governments lose trust and legitimacy, and whoever it was hidden from is furious with them. Relations with both −10.</p>`, [['Tell everybody', '', () => Act.run({ t: 'We tell of a secret deal', main: 'rel:' + x.a, at: { c: x.a } }, () => Secret.tell(x)), 'pri'], ['Keep it for us', '']]); },
  unionWin: d => UnionUI.open(+d.id), unionWhy: d => UnionUI.why(+d.id, +d.m), unionGo: d => { const B = Union.get(+d.id); UI.closeDialog(); if (B && !Union.no(B)) Act.run({ t: `${B.name}: ${Union.name(Union.lv(B) + 1).toLowerCase()}?`, go: ['diplomacy', 'Blocs'], note: 'Every member must agree.' }, () => Union.propose(B, G.player)); UI.render(); },
  unionLeave: d => { const B = Union.get(+d.id); if (B) Act.run({ t: `We left ${B.name}`, bad: true, main: 'relN', go: ['diplomacy', 'Blocs'] }, () => Union.leave(G.player, B)); UI.render(); },
});
Object.assign(OPWHEN, { sway: 'answer on', plant: 'founded on', moneylaw: 'vote on', expose: 'done by', loan: 'answer on', buyloan: 'answer on', unionvote: 'vote on' });
for (const k of ['loansOf', 'unionWin', 'unionWhy', 'secretTell']) Tap.LOOK += `,[data-act=${k}]`;
