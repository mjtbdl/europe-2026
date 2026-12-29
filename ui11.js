/* Europe 2026: the screens of trade (version 5.0): the page Trade in Economy with prices, partners, contracts, factories, straits and ships, the page Trade
   of another country with tariffs, embargoes and threats, the choice of a good for a new factory, and goods and straits in a deal. Rules: trade.js, ways.js, tradewar.js */
'use strict';

const TradeUI = {
  who: c => (c < 0 ? 'the world market' : cname(c)), cap: s => s[0].toUpperCase() + s.slice(1),
  part: v => (v >= 0.995 ? 'all' : v < 0.01 ? 'less than 1%' : pct(v)),
  change(g, months = 12) { const h = (G.world.ph || []), i = GK.indexOf(g), a = h[Math.max(0, h.length - 1 - months)]; return a ? Trade.price(g) / a[i] - 1 : 0; },
  lost: v => (Math.abs(v) < 0.005 ? 'nothing' : `${v > 0 ? '−' : '+'}${Math.abs(v).toFixed(Math.abs(v) < 1 ? 2 : 1)}%`),
  hurts: (us, them) => `Output: ours ${TradeUI.lost(us)}, theirs ${TradeUI.lost(them)}`,
  row: (act, data, title, sub, right = '') => `<div class="row" data-act="${act}" ${data}><div class="grow"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right ? `<span class="muted">${right}</span>` : ''}${OPENS}</div>`,
  // the names of those we buy from, or sell to, with their part
  names(l, most = 3) { const s = l.reduce((a, x) => a + x[1], 0), m = new Map(); for (const [c, v] of l) m.set(c, (m.get(c) || 0) + v); return listTxt([...m].filter(x => x[1] / s >= 0.02).slice(0, most).map(([c, v]) => `${this.who(c)} ${pct(v / s)}`), most); },

  /* ------------------------------------------------ the page Trade in Economy */
  page() {
    const P = G.player, e = G.ec[P], q = Trade.now(); if (!q || P >= q.n) return '<h3>Trade</h3><div class="muted">The markets open on the first of the month.</div>';
    const m = q.m, V = Trade.tab(q).V; let buy = 0, sell = 0; for (let k = 0; k <= q.n; k++) { sell += V[P * m + k]; buy += V[k * m + P]; } const customs = Tariff.income(P), pain = q.pain[P] * (e.cal || 1), toll = q.toll[P] * (e.cal || 1);
    let h = `<h3>Trade</h3><div class="row"><div class="grow">We sell goods for ${money(sell * (e.cal || 1))} a year and buy for ${money(buy * (e.cal || 1))}<small>${[customs > 0.01 ? `Higher tariffs bring ${money(customs)}` : '', toll > 0.01 ? `Tolls at our straits bring ${money(toll)}` : '', e.sanctioned > 0 ? 'Sanctions stand in the way of our banks and goods' : ''].filter(Boolean).join(' · ') || 'What we sell makes our economy grow, what we buy keeps the factories running.'}</small>${pain > e.gdp * 2e-4 ? `<small class="bad">Sellers or customers are lost. Until we are used to new ones it costs ${money(pain)} a year.</small>` : ''}</div></div>`;
    const dep = Trade.partners(P).map(x => [x[0], Trade.energy(P, x[0])]).filter(x => x[1] >= 0.05).sort((a, b) => b[1] - a[1]); if (dep.length) h += `<div class="muted${dep[0][1] > 0.3 && Pol.rel(P, dep[0][0]) < 0 ? ' bad' : ''}">Part of our energy that we get from others: ${esc(listTxt(dep.map(x => `${cname(x[0])} ${pct(x[1])}`), 3))}. Whoever sells it can also stop.</div>`;
    h += '<h3>Prices</h3><div class="muted">They move every month with what is made and needed. 100% is a normal price.</div>';
    for (const gr in TRADEV.groups) h += GK.filter(g => GOODS[g].group === gr).map(g => this.good(g, q, P)).join('');
    const l = Trade.partners(P).slice(0, 7); h += `<h3>Trade partners</h3>${l.map(([c, v]) => this.row('tradeWith', `data-c="${c}"`, `${flag(c)}${esc(cname(c))}`, `We sell ${money(Trade.sold(P, c) * (e.cal || 1))}, we buy ${money(Trade.sold(c, P) * (e.cal || 1))}${Pol.hasTrade(P, c) ? ' · trade deal' : ''}`)).join('') || '<div class="muted">We trade with nobody but the world market.</div>'}`;
    const con = Deal.list().filter(D => D.l.some(i => i.k === 'gas' && (i.f === P || i.t === P))); h += `<h3>Contracts</h3>${con.map(D => TermsUI.deal(D, 'data-act')).join('') || '<div class="muted">None. A contract fixes the sale of a good for some years. Open a country, then Trade.</div>'}`;
    const F = Works.of(P), mine = Ops.mine(o => o.k === 'proj' && o.p === 'fac'); h += `<h3>Factories</h3>${this.row('facs', '', `${F.length} ${F.length === 1 ? 'factory' : 'factories'}`, `They make goods for ${money(F.reduce((s, f) => s + Works.out(f, P), 0) * (e.cal || 1))} a year${mine.length ? ` · ${mine.length} more under construction` : ''}. Build new ones in a town, under Build.`)}`;
    h += `<h3>Straits</h3>${Strait.keys().map(s => this.strait(s, P, q)).join('')}`;
    const cap = Ships.cap(P), used = Ships.used(P); return h + (hasPort(P) ? `<h3>Shipping</h3><div class="row"><div class="grow">${used} of ${cap} brigades at sea<small>Our ships carry ${cap} brigades at the same time. A bigger economy has more ships.${used ? ' Until they are back, our goods travel at a higher price.' : ''}</small>${Win.meter(used / cap)}</div></div>` : '');
  },
  good(g, q, P) {
    const X = GOODS[g], p = Trade.price(g), d = this.change(g), need = q.N[g][P], made = q.S0[g][P] + (q.out[g] ? q.out[g][P] : 0), cv = q.cov[g][P], from = Trade.buys(P, g, q);
    const sub = need <= 1e-6 && made <= 1e-6 ? 'We neither make nor need it' : `We make ${need > 1e-6 ? (made / need > 9.95 ? 'far more than' : pct(made / need) + ' of what') : 'more than'} we need${from.length && need > 1e-6 && made < need * 1.05 ? ` · from ${esc(this.names(from, 2))}` : ''}`;
    return `<div class="row" data-act="good" data-g="${g}"><div class="grow"><b>${X.n}</b><small>${sub}</small>${cv < 0.985 ? `<small class="bad">${pct(1 - cv)} of it is missing</small>` : ''}</div><span><b>${pct(p)}</b>${Math.abs(d) >= 0.015 ? ` <span class="${d > 0 ? 'bad' : 'good'}">${signed1(100 * d, '%')}</span>` : ''}</span>${OPENS}</div>`;
  },
  strait(s, c, q) {
    const H = Strait.holders(s), mine = H.includes(c), v = Strait.state(s, c), t = Strait.through(s, c, q) * (G.ec[c].cal || 1), shut = Strait.list().filter(x => x[0] === c && x[1] === s).length;
    return this.row('strait', `data-s="${s}"`, esc(this.cap(Strait.name(s))), `${mine ? (H.length > 1 ? 'We hold one side' : 'We hold it') + (shut ? `, not open for ${shut}` : ', open for all') : `${esc(listTxt(H.map(cname), 2))} hold${H.length > 1 ? '' : 's'} it`}${t >= 0.01 ? ` · ${money(t)} of our trade goes through` : ''}${v ? `<br><span class="bad">For us: ${Strait.text(v)}</span>` : ''}`);
  },

  /* ------------------------------------------------ one good */
  chart(g) {
    const i = GK.indexOf(g), l = [...(G.world.ph || []).map(x => x[i])]; if (l.length < 3) return ''; const lo = Math.min(1, ...l) - 0.02, hi = Math.max(1, ...l) + 0.02, X = k => 4 + k * 292 / (l.length - 1), Y = v => 46 - (v - lo) / (hi - lo) * 40;
    return `<svg viewBox="0 0 300 52" style="width:100%;height:56px;display:block" role="img" aria-label="Price of the last ${l.length} months"><path d="M4 ${Y(1).toFixed(1)}H296" stroke="currentColor" opacity=".3" stroke-dasharray="3 4"/><path d="${l.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><div class="muted">The last ${l.length} months. The broken line is a normal price.</div>`;
  },
  goodWin(g) {
    const P = G.player, q = Trade.now(), X = GOODS[g], k = G.ec[P].cal || 1, val = v => money(v * X.value * Trade.price(g) * k), need = q.N[g][P], made = q.S0[g][P] + (q.out[g] ? q.out[g][P] : 0), W = q.world[g], w0 = (G.world.w0 || {})[g] || 0, from = Trade.buys(P, g, q), to = Trade.sells(P, g, q), line = ([c, v, con]) => `<div class="row"${c >= 0 ? ` data-act="tradeWith" data-c="${c}"` : ''}>${c >= 0 ? flag(c) : ''}<div class="grow"><b>${esc(this.cap(this.who(c)))}</b>${con ? '<small>By contract</small>' : c >= 0 ? `<small>${esc(Ways.text(...(from.some(x => x[0] === c && x[1] === v) ? [c, P] : [P, c])))}</small>` : ''}</div><span>${val(v)}</span>${c >= 0 ? OPENS : ''}</div>`;
    const top = f => { const l = []; for (let c = 0; c < q.n; c++) if (G.ec[c]) l.push([c, f(c)]); return l.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => cname(x[0])); };
    const uses = GK.filter(x => GOODS[x].from && GOODS[x].from[g]).map(x => lowFirst(GOODS[x].n)), sum = W.net - w0, shock = G.world.ePrice / (G.world.em || 1) - 1;
    Win.open(`<h2>${X.n}: ${pct(Trade.price(g))}</h2>${this.chart(g)}<p>Europe gets ${W.net > 0 ? `${pct(W.net)} of it from the rest of the world` : 'nothing from the rest of the world, it sells what is left'}${Math.abs(sum) >= 0.005 ? `, ${pct(Math.abs(sum))} ${sum > 0 ? 'more' : 'less'} than at the start: ${sum > 0 ? 'so it gets dearer' : 'so it gets cheaper'}` : ''}.${W.lost > W.tot * 0.005 ? ' Some of it cannot be sold, because no way is open.' : ''}${X.group === 'energy' && shock > 0.03 ? ` The crises of the last years make all energy ${pct(shock)} dearer. That fades.` : ''}</p>
      <div class="row"><div class="grow">We make ${val(made)} and need ${val(need)} a year${q.cov[g][P] < 0.985 ? `<small class="bad">${pct(1 - q.cov[g][P])} of it is missing</small>` : ''}${X.from ? `<small>Made from ${esc(listTxt(Object.keys(X.from).map(x => lowFirst(GOODS[x].n)), 5))}</small>` : ''}${uses.length ? `<small>Needed for ${esc(listTxt(uses, 5))}</small>` : ''}</div></div>
      ${from.length ? `<h3 class="dh">We buy it from</h3>${from.slice(0, 6).map(line).join('')}` : ''}${to.length ? `<h3 class="dh">We sell it to</h3>${to.slice(0, 6).map(line).join('')}` : ''}<h3 class="dh">In Europe</h3><div class="muted">Most is made in ${esc(listTxt(top(c => q.S0[g][c] + (q.out[g] ? q.out[g][c] : 0)), 4) || 'no country')}.<br>Most is bought by ${esc(listTxt(top(c => Math.max(0, q.N[g][c] - q.S0[g][c] - (q.out[g] ? q.out[g][c] : 0))), 4) || 'no country')}.</div>`);
  },

  /* ------------------------------------------------ factories */
  facs() {
    const P = G.player, k = G.ec[P].cal || 1, l = Works.of(P).map(f => [f, Works.out(f, P), f[2] ? Works.out(f, P) / f[2] : 0, Works.inputs(P, f[1])]).sort((a, b) => b[1] - a[1]);
    Win.open(`<h2>Our factories</h2><p class="muted">Whoever holds the town has the factory. War, damage and unrest slow it, and so does every good that does not arrive.</p>${l.map(([f, v, share, inp]) => `<div class="row" data-act="goHexClose" data-h="${f[0]}"><div class="grow"><b>${Works.name(f[1])}</b><small>${esc(this.cap(atPlace(f[0])))}${share < 0.9 ? ` · works at ${pct(share)}` : ''}${inp < 0.985 ? ` · ${pct(1 - inp)} of what it needs is missing` : ''}</small></div><span>${money(v * k)}</span>${OPENS}</div>`).join('') || '<p>We have none.</p>'}`);
  },
  // which good the new factory should make
  pick(h) {
    const P = G.player, can = Econ.canProject(P, 'fac', h), l = Works.best(P, h), here = Works.at(h); if (!can.ok) return UI.notify(can.why, 'info');
    Win.open(`<h2>A new factory ${esc(atPlace(h))}</h2><p class="muted">It costs ${money(Econ.projectCost(P, 'fac'))} and is ready on ${dateStr(G.day + PROJ_DAYS.fac)}. An enemy who takes the town takes the factory.${here.length ? ` Here already: ${esc(listTxt(here.map(f => lowFirst(Works.name(f[1]))), 3))}.` : ''}</p>${l.map(({ g }, i) => { const X = GOODS[g], v = Works.gain(P, g), fit = Works.fit(g, h), inp = Works.inputs(P, g); return `<button class="opt ${i ? '' : 'pri'}" data-act="proj" data-k="fac" data-h="${h}" data-g="${g}"><b>${Works.name(g)}</b><span>About ${v >= 0 ? '+' : ''}${money(v)} a year. Price of ${lowFirst(X.n)} ${pct(Trade.price(g))}. Needs ${esc(listTxt(Object.keys(X.from).map(x => lowFirst(GOODS[x].n)), 3))}${inp < 0.985 ? `, of which ${pct(1 - inp)} is missing` : ''}.${fit > 1.05 ? ' This is a good place for it.' : ''}</span></button>`; }).join('')}`);
  },

  /* ------------------------------------------------ straits */
  straitWin(s) {
    const P = G.player, H = Strait.holders(s), mine = H.includes(P), q = Trade.now(), v = Strait.state(s, P), N = this.cap(Strait.name(s)), at = Strait.at(s)[0]; let l = []; for (let c = 0; c < NC(); c++) if (c !== P && isState(c) && G.ec[c]) l.push([c, Strait.through(s, c, q) * (G.ec[c].cal || 1), Strait.state(s, c)]);
    l = l.filter(x => x[1] > 0.005 || x[2] || H.includes(x[0]) && !mine).sort((a, b) => b[2] - a[2] || b[1] - a[1]).slice(0, 24);
    Win.open(`<h2>${esc(N)}</h2><p>${mine ? `${H.length > 1 ? `We hold one side, ${esc(listTxt(H.filter(x => x !== P).map(cname), 2))} the other` : 'We hold it'}. We decide who may pass: ships with goods, and brigades. In a war it is closed to the enemy.` : `${esc(listTxt(H.map(cname), 2))} hold${H.length > 1 ? '' : 's'} it and decide${H.length > 1 ? '' : 's'} who may pass. For us it is ${Strait.text(v)}.`} Whoever takes the town beside it takes the strait.</p>${v ? `<button class="opt pri" data-act="straitAsk" data-s="${s}"><b>Ask ${esc(cname(Strait.who(s, P)[0] ?? H[0]))} to open it</b><span>A deal: offer money, goods or a treaty for it.</span></button>` : ''}<button class="opt" data-act="goHexClose" data-h="${at}"><b>Show it on the map</b></button>
      <h3 class="dh">Who needs it</h3>${l.map(([c, t, r]) => `<div class="row" ${mine && !H.includes(c) ? `data-act="straitFor" data-s="${s}" data-c="${c}"` : ''}>${flag(c)}<div class="grow"><b>${esc(cname(c))}</b><small>${t > 0.005 ? `${money(t)} of its trade a year` : 'Nothing goes through now'}${H.includes(c) ? ' · holds it' : ''}</small></div><span class="${r ? 'bad' : 'good'}">${r === 1 ? 'toll' : Strait.text(r)}</span>${mine && !H.includes(c) ? OPENS : ''}</div>`).join('') || '<div class="muted">Nobody at the moment.</div>'}`);
  },
  straitFor(s, c) {
    const P = G.player, C = esc(cname(c)), now = Strait.rule(P, s, c), V = TRADEV.strait, was = atWar(P, c) ? 'We are at war: it is closed to them' : '', w = Strait.promised(P, s, c), eff = v => { const a = Trade.whatIf(this.setTo(P, s, c, v)), z = Trade.now(); return `${this.hurts(Trade.loss(P, a, z), Trade.loss(c, a, z))}.`; };
    const o = (v, t, d) => Win.opt('straitSet', t, `${d} ${v === now ? '' : eff(v)}`, { data: `data-s="${s}" data-c="${c}" data-v="${v}"`, off: was || (v === now ? 'So it is now' : ''), cls: v === 2 ? 'warn' : '' });
    Win.open(`<h2>${flag(c)}${esc(this.cap(Strait.name(s)))}: ${C}</h2><p class="muted">${money(Strait.through(s, c) * (G.ec[c].cal || 1))} of its trade goes through in a year.${w ? ' We promised to keep it open: closing it breaks our word.' : ''}</p>${o(0, 'Open', `Goods and brigades may pass.${now ? ` Relations +${V.open}.` : ''}`)}${o(1, 'Goods only, for a toll', `We take ${pct(TRADEV.ways.toll)} of the value. No brigades.${now < 1 ? ` Relations ${signed(V.limit.relations)}.` : ''}`)}${o(2, 'Closed', `Nothing may pass.${now < 2 ? ` Relations ${signed(V.close.relations)}, tension +${V.close.tension}.` : ''}`)}`, () => this.straitWin(s));
  },
  setTo: (h, s, t, v) => d => { d.close = d.close.filter(x => !(x[0] === h && x[1] === s && x[2] === t)); if (v) d.close.push([h, s, t, v, G.day]); },

  /* ------------------------------------------------ the page Trade of another country */
  country(c) {
    const P = G.player, q = Trade.now(); if (!q || c === P || !isState(c) || !G.ec[c] || c >= q.n) return ''; const k = G.ec[P].cal || 1, a = Trade.sold(P, c), b = Trade.sold(c, P), us = Trade.energy(P, c), them = Trade.energy(c, P), sell = GK.filter(g => q.F[g][P * q.m + c] > 0 || Trade.sells(P, g).some(x => x[0] === c && x[2])), buy = GK.filter(g => q.F[g][c * q.m + P] > 0 || Trade.buys(P, g).some(x => x[0] === c && x[2])), big = (l, i, j) => l.map(g => [g, (q.F[g][i * q.m + j] || 0) * GOODS[g].value]).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => lowFirst(GOODS[x[0]].n));
    let h = '<h3 class="dh">Trade</h3>'; if (atWar(P, c)) return h + '<div class="muted">We are at war. Nothing is traded, and what goes through their land or their straits has to find another way.</div>';
    h += `<div class="row"><div class="grow">We sell them goods for ${money(a * k)} a year${sell.length ? `<small>Mostly ${esc(listTxt(big(sell, P, c), 3))}</small>` : ''}</div></div><div class="row"><div class="grow">They sell us goods for ${money(b * k)} a year${buy.length ? `<small>Mostly ${esc(listTxt(big(buy, c, P), 3))}</small>` : ''}</div></div>`;
    if (us >= 0.01 || them >= 0.01) h += `<div class="muted">${us >= 0.01 ? `<span class="${us > 0.2 ? 'bad' : ''}">We get ${pct(us)} of our energy from them.</span> ` : ''}${them >= 0.01 ? `They get ${pct(them)} of their energy from us: it gives us influence.` : ''}</div>`; h += `<div class="muted">The way: ${esc(lowFirst(Ways.text(P, c)))}.</div>`;
    const st = (G.dip.emb || []).filter(x => x[0] === c && x[1] === P), t2 = Tariff.of(c, P); if (st.length) h += `<div class="muted bad">They sell us ${st.some(x => x[2] === 'all') ? 'nothing' : 'no ' + esc(listTxt(st.map(x => TRADEV.embargo[x[2]].n)))} any more.</div>`;
    const free = Tariff.union(P, c) ? 'None between members of a union' : Pol.hasTrade(P, c) ? 'None: our trade deal ended them' : ''; h += SwayUI.row('tariff', `Tariff on their goods: ${pct(Tariff.of(P, c))}`, `They take ${pct(t2)} on ours. Higher tariffs bring money and protect our factories, but make life dearer.`, free);
    h += SwayUI.row('contract', 'Make a contract', 'Buy or sell gas, food, steel or any other good for some years, in a deal.', GK.some(g => Deal.spare(P, g) > 0 || Deal.spare(c, g) > 0) ? '' : 'Nobody has anything to spare');
    const mine = (G.dip.emb || []).filter(x => x[0] === P && x[1] === c); h += SwayUI.row('stopsell', mine.length ? `We sell them no ${esc(listTxt(mine.map(x => TRADEV.embargo[x[2]].n)))}` : 'Stop selling to them', 'Energy, food, arms, or everything. See first what it costs both sides.', '', mine.length ? 'warn' : '');
    const op = Ops.find(o => o.k === 'squeeze' && o.c === P && o.t === c); h += SwayUI.row('squeeze', 'Threaten them with trade', 'Do what we want, or we stop our energy, our trade or their ships.', op ? `They think about it: ${daysTxt(Ops.left(op))}` : Squeeze.levers(P, c).length ? '' : 'They need nothing from us');
    for (const s of Strait.of(P)) if (!Strait.holders(s).includes(c)) h += SwayUI.row('strait_' + s, `${esc(this.cap(Strait.name(s)))}: ${Strait.text(Strait.rule(P, s, c))}`, 'Open it, limit it or close it to their ships and brigades.');
    for (const s of Strait.of(c)) if (Strait.rule(c, s, P) && Strait.state(s, P)) h += SwayUI.row('askstrait_' + s, `Ask them to open ${esc(Strait.name(s))}`, `For us it is ${Strait.text(Strait.rule(c, s, P))}.`); return h;
  },
  tariff(c) {
    const P = G.player, now = Tariff.own(P, c), B = G.dip.blocs.find(b => b.kind === 'union' && (b.lv || 1) >= 2 && b.members.includes(P));
    Win.open(`<h2>${flag(c)}Tariff on goods from ${esc(cname(c))}</h2><p class="muted">They sell us goods for ${money(Trade.sold(c, P) * (G.ec[P].cal || 1))} a year and take ${pct(Tariff.of(c, P))} on ours. They may answer.${B ? ` ${esc(B.name)} has one border: the highest tariff of its members counts.` : ''}</p>${TRADEV.tariff.steps.map(v => { const x = v === now ? null : Tariff.loss(P, c, v), i = TRADEV.tariff.steps.indexOf(v) - TRADEV.tariff.steps.indexOf(now), r = i > 0 ? -i * TRADEV.tariff.relations : -i * TRADEV.tariff.relations / 2; return Win.opt('tariffSet', `${pct(v)}${v === TRADEV.tariff.usual ? ', the usual one' : v === 0 ? ', free trade' : ''}`, x ? `${this.hurts(x.a, x.b)}. ${Math.abs(x.gets) >= 0.005 ? `For the state ${x.gets > 0 ? '+' : ''}${money(x.gets)} a year. ` : ''}Relations ${signed1(r)}.` : '', { data: `data-c="${c}" data-v="${v}"`, off: v === now ? 'So it is now' : '' }); }).join('')}`, SwayUI.back(c));
  },
  stops(c) {
    const P = G.player, E = TRADEV.embargo, has = k => Trade.sells(P, k).some(x => x[0] === c);
    Win.open(`<h2>${flag(c)}Stop selling to ${esc(cname(c))}</h2><p class="muted">They look for other sellers. That takes months and costs more. Who stops is trusted less as a seller.</p>${Object.keys(E).map(k => { const on = Tariff.get(P, c, k), any = k === 'all' ? Trade.between(P, c) > 0 : GK.some(g => (GOODS[g].group === k || g === k) && has(g)), x = on ? null : Tariff.stopLoss(P, c, k); return Win.opt('stopSet', on ? `Sell them ${E[k].n} again` : k === 'all' ? 'Stop all trade, both ways' : `Sell them no ${E[k].n}`, on ? 'Relations +6.' : `${any ? this.hurts(x.a, x.b) + '. ' : 'We sell them none now. '}Relations ${signed(E[k].relations)}.${k === 'all' && Pol.hasTrade(P, c) ? ' It ends our trade deal.' : ''}`, { data: `data-c="${c}" data-k="${k}"`, cls: on ? '' : k === 'all' ? 'warn' : '' }); }).join('')}`, SwayUI.back(c));
  },
  /* ------------------------------------------------ a threat */
  threat(c, S = {}) {
    const P = G.player, L = Squeeze.levers(P, c); if (!L.length) return UI.notify('They need nothing from us', 'info'); const i = Math.min(S.i || 0, L.length - 1), v = L[i], x = SwayUI.foe(c), xs = w => (SwayUI.FOE.includes(w) ? x : undefined), W = TRADEV.squeeze.asks.filter(w => !Squeeze.no(P, c, w, xs(w)) && (!SwayUI.FOE.includes(w) || x != null)), w = W.includes(S.w) ? S.w : W[0], z = Squeeze.loss(P, c, v); this.S = { c, i, w, x: w && xs(w) };
    const b = (act, on, t, d) => `<button data-act="${act}" ${d} class="${on ? 'pri' : ''}">${t}</button>`, l = w ? Squeeze.why(P, c, v, w, xs(w)) : [];
    Win.open(`<h2>${flag(c)}Threaten ${esc(cname(c))}</h2><p class="muted">If they refuse and we do nothing, our next threat is believed less.</p><h3 class="dh">Or else</h3><div class="btns">${L.map((y, n) => b('threatI', n === i, esc(Squeeze.label(y)), `data-i="${n}"`)).join('')}</div><p class="muted">${this.hurts(z.a, z.b)}.</p><h3 class="dh">We want</h3>${W.length ? `<div class="btns">${W.map(y => b('threatW', y === w, esc(Sway.label(y, xs(y))), `data-w="${y}"`)).join('')}</div>${Verdict.html(l, 'They would give in', 'They would refuse')}<button class="opt pri" data-act="threatGo"><b>Send the threat</b><span>An answer in about ${TRADEV.squeeze.days} days. Relations −3 if they give in, ${signed(TRADEV.squeeze.no)} if not.</span></button>` : '<p>There is nothing that we could ask for.</p>'}`, SwayUI.back(c));
  },
};

/* ---------------------------------------------------------------- goods and straits in the sheet of a deal */
{
  Object.assign(Terms.NAME, { gas: 'Goods', strait: 'Open a strait', shut: 'Close a strait to others' });
  // energy and food are counted in units, everything else in money
  const units = g => GOODS[g].group === 'energy' || g === 'food', spare = (f, t, g) => `${Trade.amount(g, Deal.spare(f, g))} a year to spare${units(g) ? `, worth ${money(Deal.spare(f, g) * Deal.unit(t, g))}` : ''}`;
  const T = Terms, goods = f => GK.filter(g => Deal.spare(f, g) > 0 && (GOODS[g].group !== 'energy' || Deal.spare(f, g) >= 1)), open = (f, t) => Strait.of(f).map(s => ({ k: 'strait', s, y: 5 })).filter(i => !Deal.no(i, f, t));
  // the countries that somebody could want to be shut out: enemies first, then those who are disliked
  const shut = (f, t) => { const l = []; for (const s of Strait.of(f)) for (let x = 0; x < NC(); x++) if (isState(x) && x !== f && x !== t && (enemiesOf(t).includes(x) || Pol.rel(t, x) < -20) && !Deal.no({ k: 'shut', s, x, y: 1 }, f, t)) l.push({ k: 'shut', s, x, y: 1 }); return l.sort((a, b) => enemiesOf(t).includes(b.x) - enemiesOf(t).includes(a.x) || Strait.through(b.s, b.x) - Strait.through(a.s, a.x)).slice(0, 16); };
  const kinds = T.kinds, add = T.add, step = T.step, year = T.year, choose = T.chooser, tap = T.tap, item = T.item, first = (f, g) => { const s = Deal.spare(f, g); return GOODS[g].group === 'energy' ? Math.min(s, 20) : +(s / 2).toPrecision(2); };
  T.kinds = function (side) { const { mode, D } = this.s, [f, t] = this.ends(side), l = kinds.call(this, side).filter(k => !['gas', 'strait', 'shut'].includes(k)); if (mode === 'call') return l; if (goods(f).some(g => !D[side].some(x => x.k === 'gas' && (x.g || 'gas') === g))) l.push('gas'); if (open(f, t).some(i => !D[side].some(x => x.k === 'strait' && x.s === i.s))) l.push('strait'); if (shut(f, t).length) l.push('shut'); return l; };
  T.add = function (side, k) {
    const S = this.s, [f, t] = this.ends(side), had = S.D[side]; if (!['gas', 'strait', 'shut'].includes(k)) return add.call(this, side, k); const l = k === 'gas' ? goods(f).filter(g => !had.some(x => x.k === 'gas' && (x.g || 'gas') === g)).map(g => ({ k, g, v: first(f, g), y: 5 })) : k === 'strait' ? open(f, t).filter(i => !had.some(x => x.k === 'strait' && x.s === i.s)) : shut(f, t); if (l.length === 1) { had.push(l[0]); return this.draw(); } S.pick = { side, k, l }; this.draw(true);
  };
  T.chooser = function () {
    const p = this.s.pick; if (!p.l) return choose.call(this); const [f, t] = this.ends(p.side), us = f === G.player, k = G.ec[t].cal || 1;
    return `<h2>${p.k === 'gas' ? `Which good do ${us ? 'we' : 'they'} sell?` : p.k === 'strait' ? 'Which strait?' : 'Closed to whom?'}</h2>${p.k === 'gas' ? '<p class="muted">A contract runs for years. The buyer can count on it, and comes to depend on it.</p>' : ''}${p.l.map((i, n) => `<button class="opt" data-t="take" data-i="${n}"><b>${p.k === 'gas' ? Trade.name(i.g) : p.k === 'strait' ? esc(TradeUI.cap(Strait.name(i.s))) : `${flag(i.x)}${esc(cname(i.x))}: ${esc(Strait.name(i.s))}`}</b><span>${p.k === 'gas' ? `${us ? 'We' : 'They'} have ${spare(f, t, i.g)}.` : `${money(Strait.through(i.s, p.k === 'strait' ? t : i.x) * k)} of ${p.k === 'strait' ? (us ? 'their' : 'our') : 'its'} trade goes through.`}</span></button>`).join('')}<button class="opt" data-t="back"><b>Back</b></button>`;
  };
  T.step = function (side, i, up) { const it = this.s.D[side][i], [f] = this.ends(side), g = it.g || 'gas'; if (it.k !== 'gas' || GOODS[g].group === 'energy') { if (it.k === 'gas') { const l = this.GAS, n = l.findIndex(s => s >= it.v), s = Math.max(1, Deal.spare(f, g)); it.v = up > 0 && it.v < s ? Math.min(s, l[Math.min(l.length - 1, n < 0 ? l.length - 1 : l[n] > it.v ? n : n + 1)]) : up < 0 ? Math.min(s, l[Math.max(0, (n < 0 ? l.length : n) - 1)]) : it.v; return this.draw(); } return step.call(this, side, i, up); } const s = Deal.spare(f, g), S = [0.05, 0.1, 0.25, 0.5, 0.75, 1], n = S.findIndex(x => x * s >= it.v * 0.97), j = within((n < 0 ? S.length - 1 : n) + up, 0, S.length - 1); it.v = Math.min(s, +(S[j] * s).toPrecision(2)); this.draw(); };
  T.year = function (side, i) { const it = this.s.D[side][i]; if (!['strait', 'shut'].includes(it.k)) return year.call(this, side, i); const l = [1, 3, 5, 10]; it.y = l[(l.indexOf(it.y) + 1) % l.length]; this.draw(); };
  T.item = function (side, it, i) {
    if (!['gas', 'strait', 'shut'].includes(it.k)) return item.call(this, side, it, i); const [f, t] = this.ends(side), no = Deal.no(it, f, t), g = it.g || 'gas', b = (k, x) => `<button data-t="${k}" data-s="${side}" data-i="${i}">${x}</button>`;
    return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(Deal.text(it, f, t))}</b>${no ? `<small class="bad">${esc(no)}.</small>` : it.k === 'gas' ? `<small>${units(g) ? `Worth ${money(it.v * Deal.unit(t, g))} a year. ` : ''}${f === G.player ? 'We' : 'They'} have ${spare(f, t, g)}</small>` : ''}</div><button data-t="del" data-s="${side}" data-i="${i}" aria-label="Take it out">✕</button><div class="btns" style="width:100%;margin:2px 0 0">${it.k === 'gas' ? b('less', 'Less') + b('more', 'More') : ''}${b('year', `${it.y} year${it.y > 1 ? 's' : ''}`)}</div></div>`;
  };
  T.tap = function (d) { const S = this.s; if (d.t === 'take' && S.pick && S.pick.l) { S.D[S.pick.side].push(S.pick.l[+d.i]); S.pick = null; return this.draw(true); } return tap.call(this, d); };
}

/* ---------------------------------------------------------------- buttons */
{
  const on = TermsUI.open; TermsUI.open = function (a, c, b) {
    if (on.call(this, a, c, b)) return true; const P = G.player; if (a === 'tariff') TradeUI.tariff(c); else if (a === 'contract') { Terms.open('deal', c); Terms.add(GK.some(g => Deal.spare(c, g) > 0) ? 'B' : 'A', 'gas'); } else if (a === 'stopsell') TradeUI.stops(c); else if (a === 'squeeze') TradeUI.threat(c); else if (a.startsWith('strait_')) TradeUI.straitFor(a.slice(7), c); else if (a.startsWith('askstrait_')) Terms.open('deal', c, { D: { a: P, b: c, A: [], B: [{ k: 'strait', s: a.slice(10), y: 5 }] } }); else return false; return true;
  };
  const goal = GoalUI.country; GoalUI.country = function (c) { return TradeUI.country(c) + goal.call(this, c); };
  // of a new factory we know what it will make
  const proj = ACT.proj; ACT.proj = d => { if (d.k === 'fac') UI.closeDialog(); proj(d); };
}
Object.assign(ACT, {
  good: d => TradeUI.goodWin(d.g), facs: () => TradeUI.facs(), facPick: d => TradeUI.pick(+d.h), tradeWith: d => { UI.cdTab = 'Trade'; countryDialog(+d.c); }, strait: d => TradeUI.straitWin(d.s), straitFor: d => TradeUI.straitFor(d.s, +d.c),
  goHexClose: d => { UI.closeDialog(); UI.close(); ACT.goHex(d); },
  straitAsk: d => { const P = G.player, h = Strait.who(d.s, P)[0]; if (h == null) return; if (atWar(P, h)) return UI.notify('We are at war with them. It opens with the peace', 'info'); Terms.open('deal', h, { D: { a: P, b: h, A: [], B: [{ k: 'strait', s: d.s, y: 5 }] } }); },
  straitSet: d => { const P = G.player, c = +d.c, v = +d.v; UI.closeDialog(); if (atWar(P, c)) return; Act.run({ t: `${TradeUI.cap(Strait.name(d.s))}: ${Strait.text(v)} for ${cname(c)}`, c, at: { c }, main: 'rel:' + c, bad: v === 2, go: ['economy', 'Straits'], h: Strait.at(d.s)[0] }, () => Strait.set(P, d.s, c, v)); UI.render(); updateTop(); },
  tariffSet: d => { const P = G.player, c = +d.c, v = +d.v; UI.closeDialog(); Act.run({ t: `Tariff on goods from ${cname(c)}: ${pct(v)}`, c, at: { c }, main: 'rel:' + c, go: ['economy', 'Trade'], note: v > TRADEV.tariff.usual ? 'They may answer with a tariff of their own.' : '' }, () => Tariff.set(P, c, v)); UI.render(); countryDialog(c); },
  stopSet: d => { const P = G.player, c = +d.c, k = d.k, on = Tariff.get(P, c, k), n = TRADEV.embargo[k].n; UI.closeDialog(); Act.run({ t: on ? `We sell ${n} to ${cname(c)} again` : k === 'all' ? `No more trade with ${cname(c)}` : `No more ${n} for ${cname(c)}`, c, at: { c }, main: 'rel:' + c, bad: !on, go: ['economy', 'Trade'] }, () => (on ? Tariff.lift(P, c, k) : Tariff.stop(P, c, k))); UI.render(); countryDialog(c); },
  threatI: d => TradeUI.threat(TradeUI.S.c, { ...TradeUI.S, i: +d.i }), threatW: d => TradeUI.threat(TradeUI.S.c, { ...TradeUI.S, w: d.w }),
  threatGo: () => { const P = G.player, { c, i, w, x } = TradeUI.S, v = Squeeze.levers(P, c)[i]; UI.closeDialog(); if (!v || !w) return; Act.run({ t: `We threaten ${cname(c)}`, c, at: { c }, bad: true, note: `${Squeeze.label(v)}, or: ${lowFirst(Sway.label(w, x))}.`, go: ['economy', 'Trade'] }, () => Squeeze.start(P, c, v, w, x)); countryDialog(c); },
});
Object.assign(OPWHEN, { squeeze: 'answer on' });
for (const k of ['good', 'facs', 'facPick', 'tradeWith', 'strait', 'straitFor', 'straitAsk', 'goHexClose', 'threatI', 'threatW']) Tap.LOOK += `,[data-act=${k}]`;
