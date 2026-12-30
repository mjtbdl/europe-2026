/* Europe 2026: the screens of the economy at home (version 5.1): our biggest problems, who pays the taxes, plans with their price, stopping early,
   railways and pipelines drawn with a finger, how many people we have and where they move, and the places we follow. Rules: home.js */
'use strict';

const HomeUI = {
  all: false, TX: ['workers', 'companies', 'farmers', 'the rich'],
  /* ------------------------------------------------ the page Budget begins with what hurts most */
  worries() {
    const l = Worry.list(), n = this.all ? l.length : 4; if (!l.length) return '<h3>Our biggest problems</h3><div class="muted">None. Our house is in order.</div>';
    return `<h3>Our biggest problems</h3>${l.slice(0, n).map((x, i) => `<div class="row" data-act="worry" data-p="${x.go[0]}" data-s="${esc(x.go[1])}"><span class="pno">${i + 1}</span><div class="grow"><b class="${x.v >= 8 ? 'bad' : ''}">${esc(x.t)}</b><small>${esc(x.d)}.</small></div>${OPENS}</div>`).join('')}${l.length > 4 ? `<div class="btns"><button data-act="worries">${this.all ? 'Show fewer' : `Show ${l.length - 4} more`}</button></div>` : ''}`;
  },
  /* ------------------------------------------------ who pays (ECO-18) */
  payers(P, e) {
    const u = Tax.usual(P, e), now = Tax.parts(P, e), lost = Tax.leak(P, e) * e.gdp / 100;
    return PAYERS.map((k, i) => {
      const V = HOMEV.payers[k], id = 'b_tx' + i, v = Slide.at(id), g = +Object.keys(V.groups)[0], m = G.so[P].grp[g], span = Math.max(1.5, Math.min(6, u[i] * 0.6)), r = x => Math.round(x * 10) / 10;
      return sliderRow(id, `${V.n} pay`, v, Math.max(0, r(Math.min(u[i] - span, now[i]))), r(Math.max(u[i] + span, now[i]) + 0.05), 0.1, `${V.d}. Usual ${u[i].toFixed(1)}%. ${GROUPS[g]} are ${m < -25 ? '<span class="bad">angry</span>' : m > 25 ? 'content' : 'calm'} (${sgn(Math.round(m))})`) + Slide.taxKeys(id);
    }).join('') + `<div class="muted">All in percent of our output. Whoever pays more is angrier. Companies and farmers grow slower, and money of the rich leaves the country.${lost > 0.005 ? ` <span class="bad">${money(lost)} a year is hidden from us now.</span>` : ''}</div>`;
  },
  /* ------------------------------------------------ national plans (ECO-17) */
  plans(P, e) {
    const most = PlanCost.most(), full = e.plans.length >= most ? `All ${most === 3 ? 'three' : most} places are taken: drop one first` : '', all = PlanCost.all(P, e);
    return `<h3>National plan · ${e.plans.length} of ${most}</h3><div class="muted">Choose what matters most. A plan costs money every year, and its bonus grows over two years. Dropping it before five years has a price.${all > 0 ? ` Our plans cost ${money(all)} a year.` : ''}</div>${Object.keys(PLANS).map(k => {
      const on = e.plans.find(p => p.t === k), c = PlanCost.year(P, k, e);
      return `<div class="row"><div class="grow"><b>${PLANS[k].n}</b>${on ? ` <span class="tag">${Math.round(planRamp(P, k) * 100)}%</span>` : ''}<small>${PLANS[k].d}. Downside: ${PLANS[k].down}.</small><small>${c > 0 ? `Costs ${money(c)} a year` : 'Costs nothing'}${on && PlanCost.early(on) ? `. To drop it now: ${c > 0 ? money(PlanCost.stop(P, k)) + ' and ' : ''}stability −4` : ''}</small>${!on && full ? `<small class="bad">${full}</small>` : ''}</div><button data-act="plan" data-k="${k}" class="${on ? 'pri' : ''}" ${on ? '' : no(full)}>${on ? 'Drop' : 'Add'}</button></div>`;
    }).join('')}`;
  },
  tradeEnd(P, c, opt) { const x = Stop.tradeLoss(P, c); return opt('tradeend', 'End our trade deal', `The price: relations −${HOMEV.stop.trade}, trust in our word −${HOMEV.stop.tradeTrust}. ${TradeUI.hurts(x.a, x.b)}.`, { cls: 'warn' }); },
};

/* ---------------------------------------------------------------- railways and pipelines (ECO-21) */
const LineUI = {
  DRAW: -1, hs: null,
  page(P) {
    const l = Line.list().filter(L => L.c === P), w = l.some(L => Line.building(L));
    return `<h3>Railways and pipelines</h3><div class="muted">Draw a line from town to town. Towns along it earn more and draw people. A pipeline also brings energy from a field, a port or a friendly border. Enemies on the line cut it.</div>${l.map(L => {
      const b = Line.building(L), x = Line.cut(L), gain = b ? 0 : Line.plan(P, L.k, L.hs) && L.hs.reduce((s, h) => s + (G.owner[h] === P ? Econ.placeOut([h], P) * Line.weight(h) : 0), 0) * L.f * Line.ramp(L);
      return `<div class="row"><div class="grow" data-act="lineSee" data-id="${L.id}"><b>${esc(Line.name(L))}</b><small>${b ? `Ready ${dateStr(L.e)} · ${money(L.cost / L.m * 12)} a year until then` : `Brings about ${money(gain)} a year${Line.ramp(L) < 1 ? ', and grows' : ''}`}</small>${x >= 0 ? `<small class="bad">Cut ${esc(atPlace(x))}: ${b ? 'work stands still' : 'it brings nothing'}</small>` : ''}${b ? Win.meter((G.day - L.s) / Math.max(1, L.e - L.s)) : ''}</div>${b ? `<button data-act="lineStop" data-id="${L.id}">Stop</button>` : ''}</div>`;
    }).join('')}<div class="btns"><button data-act="lineDraw" class="${w ? '' : 'pri'}">Draw a new line</button></div>`;
  },
  draw(c, d) {
    const px = M.HEX * View.s; if (px < 3 * d && !this.hs) return; const P = G.player, way = hs => { c.beginPath(); hs.forEach((h, i) => { const a = hs[Math.max(0, i - 1)], b = hs[Math.min(hs.length - 1, i + 1)], e = !i || i === hs.length - 1, [x, y] = w2s(e ? hx(h) : (hx(a) + 2 * hx(h) + hx(b)) / 4, e ? hy(h) : (hy(a) + 2 * hy(h) + hy(b)) / 4); i ? c.lineTo(x, y) : c.moveTo(x, y); }); }, one = (hs, k, thin, a) => {
      c.save(); c.globalAlpha = a; c.lineJoin = 'round'; c.lineCap = 'butt'; const w = Math.max(1.6, Math.min(3.4, px / d * 0.12)) * d; way(hs); c.strokeStyle = DARK; c.lineWidth = w + 1.6 * d; c.stroke(); way(hs); c.strokeStyle = k === 'pipe' ? '#e0a93b' : INK; c.lineWidth = w; if (k === 'rail' || thin) c.setLineDash(thin ? [2.5 * d, 4 * d] : [6 * d, 4.5 * d]); c.stroke(); c.restore();
    };
    for (const L of G.lines || []) { if (L.c !== P && px < 9 * d) continue; one(L.hs, L.k, Line.building(L), L.c === P ? 1 : 0.55); if (L.c !== P) continue; const x = Line.cut(L); if (x >= 0) { const [X, Y] = w2s(hx(x), hy(x)), r = 5 * d; c.save(); c.strokeStyle = WAR; c.lineWidth = 3 * d; c.beginPath(); c.moveTo(X - r, Y - r); c.lineTo(X + r, Y + r); c.moveTo(X + r, Y - r); c.lineTo(X - r, Y + r); c.stroke(); c.restore(); } }
    if (this.hs && this.hs.length > 1) one(this.hs, 'rail', true, 1);
  },
  begin() { UI.closeDialog(); UI.arrowArmy = 0; UI.frontArmy = this.DRAW; this.hs = null; UI.close(); hideCard(); UI.notify('Draw the line: put your finger on a town of ours and drag it to another one', 'info'); },
  drawn(pts) {
    $('toasts').innerHTML = ''; const P = G.player, hs = pts.length > 1 ? Line.along(pts) : []; if (hs.length < 2) return UI.notify('Too short. Tap here to draw again', 'info', -1, () => this.begin());
    this.hs = hs; R.ovDirty = true; const both = ['rail', 'pipe'].map(k => Line.plan(P, k, hs)), names = both[0].towns.filter(h => M.placeAt.has(h)).map(h => M.placeAt.get(h).n), opt = p => {
      const V = Line.V(p.k), what = p.k === 'pipe' ? `, ${money(p.saves)} of it from cheaper energy` : '';
      return Win.opt('lineGo', `Build a ${V.n.toLowerCase()}: ${money(p.price)}`, `${money(p.year)} a year until ${dateStr(p.day)}. Then about +${money(p.gain)} a year, in full after two more years${what}.${p.gain > 0 ? ` Paid back in about ${Math.max(2, Math.round(p.price / p.gain))} years.` : ''}`, { data: `data-k="${p.k}"`, off: p.no, cls: p.k === 'rail' && !p.no ? 'pri' : '' });
    };
    Win.open(`<h2>A new line</h2><p>${Math.round(hs.length * STEP * 20)} km${names.length ? ` through ${esc(listTxt(names, 5))}` : ''}. Mountains make it dearer. If an enemy takes a place on it, or a battle is fought there, it stands still.</p>${both.map(opt).join('')}${Win.opt('lineDraw', 'Draw it again', 'Another way.')}${Win.opt('lineNo', 'Not now', '')}`);
  },
  over() { this.hs = null; R.ovDirty = true; },
};
{ const f = UI.closeDialog; UI.closeDialog = function () { if (LineUI.hs) LineUI.over(); return f.apply(this, arguments); }; }

/* ---------------------------------------------------------------- our people (SOC-6, SOC-8) */
const PeopleUI = {
  n: v => menTxt(Math.abs(Math.round(v))), s(v) { return `<span class="${v < 0 ? 'bad' : 'good'}">${v < 0 ? '−' : '+'}${this.n(v)}</span>`; },
  page() {
    const P = G.player, y = People.year(P), d = People.door(P), at = n => People.later(P, n), yr = yearNow(), side = l => esc(listTxt(l.slice(0, 3).map(([c, v]) => `${cname(c)} ${this.n(v)}`), 3));
    const row = (t, v, sub) => `<div class="row"><div class="grow">${t}${sub ? `<small>${sub}</small>` : ''}</div>${this.s(v)}</div>`, sum = l => l.reduce((s, x) => s + x[1], 0);
    let h = `<h3>Our people · ${menTxt(y.pop)}</h3><div class="muted">A year from now: ${this.s(y.sum)}. More people mean more output and more soldiers.</div>`;
    h += row('Births less deaths', y.births, enemiesOf(P).length && Will.lost(P) > 0.01 ? 'The war makes families wait' : '') + row('The usual coming and going', y.world) + row('More who come from Europe', sum(y.inn), side(y.inn) || 'Nobody at the moment') + row('More who leave for Europe', -sum(y.out), side(y.out) || 'Nobody at the moment');
    h += `<div class="muted">People leave a place where life gets worse, and go where it gets better: income, jobs, calm, peace, taxes. For us it is ${People.now(P) > 0.5 ? '<span class="good">better</span>' : People.now(P) < -0.5 ? '<span class="bad">worse</span>' : 'the same'} than people are used to.</div>`;
    h += `${this.chart(P)}<div class="muted">${yr + 10}: about ${menTxt(at(10))}. ${yr + 30}: about ${menTxt(at(30))}. From the forecast of the United Nations and what happens in the game.</div>`;
    return h + `<h3>Our people: who may come</h3>${HOMEV.move.doors.map((D, v) => { const x = v === d ? y : People.year(P, v), g = Object.keys(D.g); return `<button class="opt ${v === d ? 'pri' : ''}" data-act="door" data-v="${v}"><b>${D.n}${v === d ? ', as now' : ''}</b><span>${this.s(x.sum)} people a year.${g.length ? ` ${esc(g.map(k => `${GROUPS[k]} ${sgn(D.g[k])}`).join(', '))}.` : ''}</span></button>`; }).join('')}`;
  },
  chart(c) { const l = []; for (let y = 0; y <= 30; y += 3) l.push([G.day + y * 365, People.later(c, y)]); return Chart.svg(l, 'People in the next 30 years', menTxt); },
};

/* ---------------------------------------------------------------- a line of values over time: [[day, value], ...] */
const Chart = {
  svg(l, name, txt = v => String(Math.round(v)), lo0 = Infinity) {
    if (l.length < 2) return '<div class="muted">The first line appears in three months.</div>'; const v = l.map(x => x[1]), a = Math.min(...v, lo0), b = Math.max(...v), pad = Math.max((b - a) * 0.12, Math.abs(b) * 0.004, 1e-6), lo = a - pad, hi = b + pad, d0 = l[0][0], d1 = l[l.length - 1][0], X = d => 4 + (d - d0) * 292 / Math.max(1, d1 - d0), Y = q => 46 - (q - lo) / (hi - lo) * 40;
    return `<svg viewBox="0 0 300 52" style="width:100%;height:56px;display:block" role="img" aria-label="${esc(name)}"><path d="M4 ${Y(v[0]).toFixed(1)}H296" stroke="currentColor" opacity=".3" stroke-dasharray="3 4"/><path d="${l.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><div class="chx"><span>${dateStr(d0)}: ${txt(v[0])}</span><span>${dateStr(d1)}: ${txt(v[v.length - 1])}</span></div>`;
  },
};

/* ---------------------------------------------------------------- places we follow (MAP-16) */
const PlaceUI = {
  key: h => `<button data-c="follow" class="${Follow.of(h) ? 'pri' : ''}">${Follow.of(h) ? 'Its story' : 'Follow'}</button>`,
  grown(x) { const a = x.l[0], v = G.pop[x.h] / Math.max(1, a[1]) - 1; return Math.abs(v) < 0.001 ? '' : `${signed1(100 * v, '%')}`; },
  since(h) { const x = Follow.of(h), g = x && this.grown(x); return g ? ` (${g} since ${yearOf(x.l[0][0])})` : ''; },
  tap(h) { if (Follow.of(h)) return this.open(h); const w = Follow.no(h); if (w) return UI.notify(w, 'info'); Follow.add(h); UI.notify(`We follow ${placeOf(h)}. Tap here for its story`, 'good', -1, () => Go.to('page|events|Places')); showHex(h); },
  page() {
    const l = Follow.list(); return `<h3>Places we follow · ${l.length} of ${HOMEV.follow.most}</h3><div class="muted">Tap a place on the map, then Follow, to see how its people, unrest and output change over the years.</div>${l.map(x => { const o = Econ.placeOut([x.h]), g = this.grown(x); return `<div class="row" data-act="place" data-h="${x.h}">${flag(G.ctrl[x.h])}<div class="grow"><b>${esc(placeOf(x.h))}</b><small>${menTxt(G.pop[x.h])} people${g ? ` (${g})` : ''} · unrest ${Math.round(G.unrest[x.h])} · output ${money(o)} a year</small></div>${OPENS}</div>`; }).join('')}`;
  },
  open(h) {
    const x = Follow.of(h); if (!x) return; const l = [...x.l, Follow.look(h)].filter((p, i, a) => !i || p[0] > a[i - 1][0]), part = (t, i, f, lo) => `<h3 class="dh">${t}</h3>${Chart.svg(l.map(p => [p[0], p[i]]), t, f, lo)}`;
    Win.open(`<h2>${esc(placeOf(h))}</h2><p class="muted">${esc(G.ctrl[h] === G.player ? 'Ours' : cname(G.ctrl[h]))}. We follow it since ${dateStr(x.l[0][0])}.</p>${part('People', 1, menTxt)}${part('Unrest', 2, v => String(Math.round(v)), 0)}${part('Output a year', 3, money)}${Win.opt('goHexClose', 'Show it on the map', '', { data: `data-h="${h}"` })}${Win.opt('placeDrop', 'Stop following it', 'Its story is lost.', { data: `data-h="${h}"` })}`);
  },
};
const yearOf = d => dateOf(d).getUTCFullYear();

/* ---------------------------------------------------------------- the buttons */
Object.assign(ACT, {
  worries() { HomeUI.all = !HomeUI.all; UI.render(); },
  worry(d) { const n = UI.pageOf(d.p, d.s); if (UI.tab !== d.p) UI.open(d.p, d.s); else if (UI.page !== n) { UI.page = n; $('pbody').scrollTop = 0; UI.render(); } const h = [...$('pbody').querySelectorAll('h3')].find(x => x.offsetParent && x.textContent.startsWith(d.s)); if (h) h.scrollIntoView({ block: 'start' }); },
  progStop(d) { Stop.prog(G.player, +d.id); UI.render(); },
  lineDraw() { LineUI.begin(); }, lineNo() { UI.closeDialog(); },
  lineGo(d) { const L = LineUI.hs && Line.start(G.player, d.k, LineUI.hs); UI.closeDialog(); return L; },
  lineStop(d) { const L = Line.list().find(x => x.id === +d.id); if (L && Line.building(L)) Line.stop(L); R.ovDirty = true; UI.render(); },
  lineSee(d) { const L = Line.list().find(x => x.id === +d.id); if (L) centerOn(L.hs[L.hs.length >> 1], Math.max(View.s, 14 * STEP * View.dpr / M.HEX)); },
  door(d) { People.setDoor(G.player, +d.v); UI.render(); },
  place(d) { PlaceUI.open(+d.h); }, placeDrop(d) { Follow.drop(+d.h); UI.closeDialog(); UI.render(); if (R.selHex === +d.h) showHex(+d.h); },
});
Object.assign(DO, {
  progStop: d => { const p = G.ec[G.player].progs.find(x => x.id === +d.id); return p && { t: `Stopped: ${Econ.progName(p)}`, main: 'cost', go: ['economy', 'Investment programmes'], note: 'What it built stays.' }; },
  lineGo: d => { const p = LineUI.hs && Line.plan(G.player, d.k, LineUI.hs); return p && !p.no ? { t: `${Line.V(d.k).n} begun`, h: p.hs[0], main: 'budget', go: ['economy', 'Railways'], w: () => [by(`ready ${dateStr(p.day)}`), by('two years later, about', T('Output a year', '', '+' + money(p.gain), 1))] } : null; },
  lineStop: d => { const L = Line.list().find(x => x.id === +d.id); return L && { t: `Stopped: ${Line.name(L)}`, main: 'cost', go: ['economy', 'Railways'] }; },
  door: d => { if (+d.v === People.door(G.player)) return null; const P = G.player, a = People.year(P), b = People.year(P, +d.v), n = v => `${v < 0 ? '−' : '+'}${PeopleUI.n(v)}`; return { t: `Who may come: ${HOMEV.move.doors[+d.v].n.toLowerCase()}`, key: 'door', go: ['society', 'Our people'], l: () => [T('People a year', n(a.sum), n(b.sum), Math.sign(b.sum - a.sum))], note: Object.entries(HOMEV.move.doors[+d.v].g).map(([k, v]) => `${GROUPS[k]} ${sgn(v)}`).join(', ') || null }; },
});
CDO.fundstop = c => { const b = Stop.fund(G.player, c); return { t: `No more money for ${b ? b.p : 'the party'}`, tab: 'Politics', main: 'cost' }; };
CDO.tradeend = c => ({ t: `Trade deal with ${cname(c)} ended`, main: 'rel:' + c });
Object.assign(CountryExtra.on, {
  fundstop(c) { const b = Stop.fund(G.player, c); return b && Stop.party(G.player, c) ? { t: `We stop paying ${b.p}.`, k: 'info' } : null; },
  tradeend(c) { return Stop.trade(G.player, c) ? { t: `Our trade deal with ${cname(c)} ended.`, k: 'info' } : null; },
});
{ const f = UI.p_society; UI.p_society = function () { return f.call(this) + PeopleUI.page(); }; }
{ const f = UI.p_events; UI.p_events = function () { return f.call(this) + PlaceUI.page(); }; }
