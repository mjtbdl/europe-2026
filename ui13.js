/* Europe 2026: the screens of research (version 5.2): the page Research, one card for each technology with the reasons for its price, who has it on the map,
   and teaching, licences and joint projects in the sheet of a deal. Rules: research.js */
'use strict';

const ResearchUI = {
  map: null,   // the technology whose owners the map shows, null: how much each country knows
  pts: v => (v < 10 ? (+v.toFixed(1)).toString() : Math.round(v).toLocaleString('en')),
  perc: v => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`,
  // may we know whether k has it? Weapons of others only from allies, close friends, our spies, or on a battlefield where all can see them
  sees: (k, t) => t.tree === 'eco' || k === G.player || Pol.allied(G.player, k) || Pol.rel(G.player, k) >= 40 || enemiesOf(k).some(isState) || !!(G.intel && G.intel[k] > G.day) || (G.dip.spy[G.player].net[k] || 0) >= 30,
  names(id) { const t = TECHI[id], l = Learn.from(G.player, id), s = l.filter(k => this.sees(k, t)).map(cname); return { l, t: s.length ? listTxt(s, 2) : l.length ? 'Others' : '' }; },
  /* ------------------------------------------------ the page */
  page(P) {
    const e = G.ec[P], run = Learn.run(e), r = Learn.ready(P), pts = Learn.rate(P), all = e.rnd + Learn.firms(P, e), aim = Learn.sciAim(P, e), b = (a, t, id, on) => `<button data-act="${a}" data-id="${id}" class="${on ? 'pri' : ''}">${t}</button>`, best = Learn.best(P).filter(x => !run.includes(x.t.id) && x.v > 0);
    const under = run.map(id => { const t = TECHI[id]; return `<div class="row"><div class="grow" data-act="techWin" data-id="${id}"><b>${t.n}</b><small>${pct(Learn.at(P, id))} done${r[id] ? ` · ready about ${dateStr(monthOn(r[id]))}` : ' · it waits for points'}</small>${Win.meter(Learn.at(P, id))}</div>${run.length > 1 ? b('techFirst', 'First', id, e.top === id) : ''}${b('techStop', 'Stop', id)}</div>`; }).join('');
    const good = best.slice(0, 3).map(x => { const n = this.names(x.t.id), off = 1 - x.p.v / (x.t.cost * (1 + LEARNV.price.early * x.p.early)); return `<div class="row"><div class="grow" data-act="techWin" data-id="${x.t.id}"><b>${x.t.n}</b><small>${esc(x.L.length ? x.L[0][0] : this.gives(P, x.t))}. ${n.t ? `${esc(n.t)} know${n.l.length === 1 && n.t !== 'Others' ? 's' : ''} it` : 'Nobody near us knows it'}${off > 0.04 ? `, ${pct(off)} cheaper` : ''}</small></div>${b('techGo', 'Start', x.t.id, !run.length)}</div>`; }).join('');
    const fit = Object.keys(e.fit || {}), into = fit.map(id => { const t = TECHI[id], v = Learn.fit(e, id), over = e.lic && e.lic[id] === 0, f = !over && Learn.full(P, id); return `<div class="row" data-act="techWin" data-id="${id}"><div class="grow"><b>${t.n}</b><small>${t.tree === 'mil' ? `In ${pct(v)} of the army` : `In ${pct(v)} of the economy`}${over ? '. The licence is over, it wears out' : `, everywhere about ${dateStr(f)}`}</small>${Win.meter(v)}</div></div>`; }).join('');
    return `<h3>Research · ${this.pts(pts)} points a month</h3>
      <div class="row"><div class="grow">Money <b>${all.toFixed(1)}%</b> of output · Scientists <b>${Math.round(e.sci * 100)}</b>, ${aim > e.sci * 1.01 ? 'rising' : aim < e.sci * 0.99 ? 'falling' : 'steady'}<small>The state pays ${e.rnd.toFixed(2)}%, companies the rest. Good schools bring scientists, slowly: 100 is usual.</small></div><button data-act="worry" data-p="economy" data-s="Budget">Change</button></div>
      <h3>Under way</h3>${under || `<div class="muted">${G.autoResearch ? 'The game chooses on the 1st, or start something yourself.' : 'Nothing. Start something below.'}${e.rpBank >= 1 ? ` ${this.pts(e.rpBank)} points wait for a project.` : ''}</div>`}
      <h3>Good for us now</h3>${good || '<div class="muted">We know all that would help us today.</div>'}
      <div class="btns"><button data-act="autores" class="${G.autoResearch ? 'pri' : ''}">Let the game choose: ${G.autoResearch ? 'on' : 'off'}</button><button data-act="techMap" data-id="">Show on map</button></div>
      ${into ? `<h3>Coming into use</h3><div class="muted">The army takes over new things with the money that is left after its upkeep. A small army is faster than a huge one.</div>${into}` : ''}
      <h3>All fields · ${e.tech.length} of ${TECH.length} known</h3>${Object.keys(FIELDS).map(k => { const l = TECH.filter(t => t.field === k), n = l.filter(t => e.tech.includes(t.id)).length, p = e.prac && e.prac[k]; return `<div class="row" data-act="techField" data-k="${k}"><div class="grow"><b>${FIELDS[k]}</b> ${n} of ${l.length}${p > 0.1 ? `<small>Practice makes it ${pct(p * LEARNV.price.practice)} cheaper</small>` : ''}</div>${OPENS}</div>`; }).join('')}`;
  },
  gives: (P, t) => (t.d ? t.d : Learn.rows(P, t).map(r => `${r.n} ${ResearchUI.plus(t, r.n)}`).join(', ') || 'Shows us all brigades'),
  plus(t, n) { const k = Object.keys(t.fx).find(x => TECHFX[x] === n), v = t.fx[k]; return k === 'rate' ? String(v).replace('-', '−') : this.perc(v); },
  state(P, t) { const e = G.ec[P]; return e.tech.includes(t.id) ? (e.fit && e.fit[t.id] != null && !(t.doc && e.doc !== t.id) ? `In use ${pct(Learn.fit(e, t.id))}` : t.doc && e.doc && e.doc !== t.id ? 'Not used' : 'Known') : e.lic && e.lic[t.id] ? 'Licence' : Learn.run(e).includes(t.id) ? `${pct(Learn.at(P, t.id))} done` : ''; },
  field(k) {
    const P = G.player; Win.open(`<h2>${FIELDS[k]}</h2>${TECH.filter(t => t.field === k).sort((a, b) => a.lv - b.lv).map(t => { const s = this.state(P, t), o = Learn.open(P, t); return `<div class="row" data-act="techWin" data-id="${t.id}"><div class="grow"><b>${t.n}</b><small>${this.gives(P, t)}</small>${s ? '' : `<small>${o ? `${this.pts(Learn.price(P, t).v * (1 - Learn.at(P, t.id)))} points` : `Needs first: ${TECHI[t.req].n}`}</small>`}</div>${s ? `<span class="tag">${s}</span>` : ''}${OPENS}</div>`; }).join('')}`);
  },
  /* ------------------------------------------------ one technology */
  reasons(P, t, p) {
    const V = LEARNV.price, L = [], n = this.names(t.id), out = Learn.outside(t), add = (s, v) => { if (Math.abs(v) >= 0.01) L.push(`<div class="row"><div class="grow">${esc(s)}</div><b class="${v < 0 ? 'good' : 'bad'}">${this.perc(v)}</b></div>`); };
    const tut = Learn.deals(P, 'teach').find(i => i.id === t.id); add(tut ? `${cname(tut.f)} teaches us` : n.l.length ? `${n.t === 'Others' ? 'Countries around us know' : n.t + (n.l.length === 1 ? ' knows' : ' know')} it${out > 0.1 ? ', and the world outside Europe' : ''}` : 'The world outside Europe knows it', -V.known * p.known); add(`It is early: most expect it in ${t.y}`, V.early * p.early); add(`Our practice: ${FIELDS[t.field].toLowerCase()}`, -V.practice * p.prac); return L.join('');
  },
  win(id, back) {
    const P = G.player, e = G.ec[P], t = TECHI[id], p = Learn.price(P, t), known = e.tech.includes(id), open = Learn.open(P, t), on = Learn.run(e).includes(id), d = `data-id="${id}"`, day = open && Learn.day(P, id), need = t.req && !Learn.uses(P, t.req), w = Learn.worth(P, t), s = this.state(P, t);
    const rows = Learn.rows(P, t).map((r, i) => Slip.row(known ? { ...r, from: '', to: this.plus(t, r.n) } : r, i, true)).join('');
    Win.open(`<h2>${t.n}</h2><p class="muted">${FIELDS[t.field]}, step ${t.lv} of 3.${t.d ? ' ' + t.d + '.' : ''}${t.fx.fog ? ' We see all brigades of other countries.' : ''}${t.doc ? ' An army follows one doctrine. A new one comes in as the old one goes, so a change in a war is a risk.' : ''}</p>${s ? `<p><b>${s}</b>${e.old && e.old.includes(id) ? '. Our figures of today have it in them already.' : ''}</p>` : ''}${rows}
      ${known ? '' : `<h3 class="dh">Price: ${this.pts(p.v)} points</h3><p class="muted">Usually ${this.pts(t.cost)}. We make ${this.pts(Learn.rate(P))} a month, and all projects share them.${Learn.at(P, id) > 0.005 ? ` ${pct(Learn.at(P, id))} is done.` : ''}</p>${this.reasons(P, t, p)}${w.L.length ? `<h3 class="dh">Why we would want it</h3><p>${w.L.slice(0, 3).map(x => esc(x[0])).join('. ')}.</p>` : ''}`}
      ${known ? '' : on ? Win.opt('techStop', 'Stop it', 'What is done stays.', { data: d }) + (e.top !== id && e.run.length > 1 ? Win.opt('techFirst', 'Do it first', 'It gets the points that it can use before the others.', { data: d }) : '') : Win.opt('techGo', 'Start', day ? `Ready about ${dateStr(day)} next to what is under way.` : 'It would take more than 20 years with the points that are left.', { cls: 'pri', data: d, off: need ? `Needs first: ${TECHI[t.req].n}` : '' })}
      ${known && t.doc && e.doc !== id ? Win.opt('techDoc', 'Follow this doctrine', `The army changes over in about ${monthsTxt(Math.ceil(Learn.span(P, t)))}.`, { data: d }) : ''}${known ? '' : this.asks(P, t)}${Win.opt('techMap', 'Show on the map', 'Who has it, and who works on it.', { data: d })}`, back);
  },
  // friends who could teach it, sell a licence, or work on it with us
  asks(P, t) {
    if (t.req && !Learn.uses(P, t.req)) return ''; const opt = (c, it, a, s) => { const r = Deal.ask(c, { a: P, b: c, A: [], B: [it] }); return Win.opt('techAsk', `${flag(c)}${a} ${esc(cname(c))}`, `${s} ${r.ok ? 'They would agree today.' : 'They want something for it.'}`, { data: `data-c="${c}" data-k="${it.k}" data-id="${t.id}"` }); }, V = LEARNV.deal, may = (c, it) => !Deal.no(it, c, P) && isState(c) && !atWar(P, c), out = [];
    const l = Learn.from(P, t.id).filter(c => G.ec[c].tech.includes(t.id)); { const it = { k: 'lic', id: t.id, y: V.licence }, c = l.find(x => may(x, it)); if (c != null) out.push(opt(c, it, 'A licence from', 'We may use it at once and only bring it in.')); } { const it = { k: 'teach', id: t.id, y: V.teach }, c = l.find(x => may(x, it)); if (c != null && Learn.known(P, t.id) < 0.9) out.push(opt(c, it, 'Lessons from', `It costs us a quarter for ${V.teach} years.`)); }
    { const it = { k: 'joint', id: t.id, y: V.joint }, c = Learn.ties(P).map(x => x[0]).filter(x => may(x, it)).sort((a, b) => Learn.rate(b) - Learn.rate(a))[0]; if (c != null) out.push(opt(c, it, 'A joint project with', `The points of both count for both. They make ${this.pts(Learn.rate(c))} a month.`)); } return out.length ? `<h3 class="dh">With others</h3>${out.join('')}` : '';
  },
  /* ------------------------------------------------ the map */
  key() { return this.map ? [['#4f7a78', 'Uses it'], ['#a9b8a2', 'Works on it'], ['#b7a88a', 'Does not know it'], ['#8f8b84', 'We cannot see it']] : [['#e4dcc8', 'Knows little'], ['#9db3a8', 'About half'], ['#3f6f74', 'Knows most']]; },
  colour(c, k) { const e = G.ec[c]; if (!e) return k[0]; if (this.map) { const t = TECHI[this.map]; return !this.sees(c, t) ? k[3] : Learn.uses(c, t.id) ? k[0] : Learn.run(e).includes(t.id) ? k[1] : k[2]; } const v = Math.min(1, e.tech.length / Math.max(8, ...G.ec.map(x => (x ? x.tech.length : 0)))); return v < 0.5 ? blend(k[0], k[1], v * 2) : blend(k[1], k[2], v * 2 - 1); },
  show(id) { this.map = id || null; UI.closeDialog(); UI.close(); setMode(MODES.indexOf('Research')); },
};

/* ---------------------------------------------------------------- teaching, licences and joint projects in the sheet of a deal */
{
  const T = Terms, KH = Deal.KNOW, kinds = T.kinds, add = T.add, year = T.year, choose = T.chooser, tap = T.tap, item = T.item; Object.assign(T.NAME, { teach: 'Teach', lic: 'Licence', joint: 'Joint project' });
  const list = (S, side, k, f, t) => TECH.map(x => ({ k, id: x.id, y: LEARNV.deal[k === 'teach' ? 'teach' : k === 'lic' ? 'licence' : 'joint'] })).filter(i => !Deal.no(i, f, t) && ![...S.D.A, ...S.D.B].some(x => KH.includes(x.k) && x.id === i.id)).sort((a, b) => Learn.worth(t, TECHI[b.id]).v - Learn.worth(t, TECHI[a.id]).v);
  T.kinds = function (side) { const l = kinds.call(this, side).filter(k => !KH.includes(k)), [f, t] = this.ends(side); return this.s.mode === 'call' ? l : [...l, ...KH.filter(k => (k !== 'joint' || (side === 'B' && this.s.mode === 'deal')) && list(this.s, side, k, f, t).length)]; };
  T.add = function (side, k) { if (!KH.includes(k)) return add.call(this, side, k); const [f, t] = this.ends(side); this.s.pick = { side, k, know: list(this.s, side, k, f, t) }; this.draw(true); };
  T.chooser = function () {
    const p = this.s.pick; if (!p.know) return choose.call(this); const [f, t] = this.ends(p.side), who = t === G.player ? 'us' : 'them';
    return `<h2>${{ teach: 'Teach which technology?', lic: 'A licence for what?', joint: 'Work together on what?' }[p.k]}</h2><p class="muted">${{ teach: `For three years it costs ${who} only a quarter.`, lic: `At once in use, and only to be brought in. It ends with the contract, with a war or with sanctions.`, joint: 'The points of both count for both, and both get it.' }[p.k]}</p>${p.know.map((i, n) => `<button class="opt" data-t="know" data-i="${n}"><b>${TECHI[i.id].n}</b><span>${esc(ResearchUI.gives(t, TECHI[i.id]))}</span></button>`).join('')}<button class="opt" data-t="back"><b>Back</b></button>`;
  };
  T.year = function (side, i) { const it = this.s.D[side][i]; if (!KH.includes(it.k)) return year.call(this, side, i); const l = LEARNV.deal.years; it.y = l[(l.indexOf(it.y) + 1) % l.length]; this.draw(); };
  T.item = function (side, it, i) { if (!KH.includes(it.k)) return item.call(this, side, it, i); const [f, t] = this.ends(side), no = Deal.no(it, f, t); return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(Deal.text(it, f, t))}</b>${no ? `<small class="bad">${esc(no)}.</small>` : `<small>${esc(ResearchUI.gives(t, TECHI[it.id]))}</small>`}</div><button data-t="del" data-s="${side}" data-i="${i}" aria-label="Take it out">✕</button><div class="btns" style="width:100%;margin:2px 0 0"><button data-t="year" data-s="${side}" data-i="${i}">${it.y} year${it.y > 1 ? 's' : ''}</button></div></div>`; };
  T.tap = function (d) { const S = this.s; if (d.t === 'know' && S.pick && S.pick.know) { S.D[S.pick.side].push(S.pick.know[+d.i]); S.pick = null; return this.draw(true); } return tap.call(this, d); };
}
/* ---------------------------------------------------------------- spies choose what they steal */
{
  SpyUI.KINDS.push('tech'); const pick = SpyUI.pick, go = SpyUI.go;
  SpyUI.pick = function (c, k) {
    if (k !== 'tech') return pick.call(this, c, k); const P = G.player, A = SPY_ACTS.tech, pl = Pol.spyPlan(P, c, k), l = Pol.loot(P, c);
    Win.open(`<h2>${flag(c)}Steal which technology?</h2><p class="muted">Half of the way for us. About ${SPY_DAYS.tech} days · chance ${pct(pl.ch)} · risk ${pct(pl.risk)} · ${money(pl.cost)}.</p>${l.map(id => `<button class="opt" data-act="spyTech" data-c="${c}" data-id="${id}"><b>${TECHI[id].n}</b><span>${esc(ResearchUI.gives(P, TECHI[id]))}. ${pct(Learn.at(P, id))} done, then ${pct(Math.min(1, Learn.at(P, id) + LEARNV.steal))}.</span></button>`).join('') || '<p>They have nothing that we could use now.</p>'}`, SwayUI.back(c));
  };
  ACT.spyTech = d => { const P = G.player, c = +d.c; UI.closeDialog(); Act.run({ at: { c }, c, main: 'net', ...CDO.act(c, { dataset: { k: 'tech' } }), note: `${TECHI[d.id].n}.` }, () => { const r = Pol.spyStart(P, c, 'tech', d.id); return r.ok ? null : { t: r.why }; }); UI.render(); updateTop(); countryDialog(c); };
}

/* ---------------------------------------------------------------- the buttons */
{
  const upd = d => { UI.closeDialog(); UI.render(); };
  Object.assign(ACT, {
    techGo(d) { Learn.add(G.player, d.id); G.autoResearch = false; upd(d); }, techStop(d) { Learn.stop(G.player, d.id); G.autoResearch = false; upd(d); }, techFirst(d) { const e = G.ec[G.player]; e.top = e.top === d.id ? null : d.id; upd(d); },
    techDoc(d) { Learn.doctrine(G.player, d.id); upd(d); }, techWin(d) { ResearchUI.win(d.id); }, techField(d) { ResearchUI.field(d.k); }, techMap(d) { ResearchUI.show(d.id); },
    techAsk(d) { Terms.open('deal', +d.c, { D: { a: G.player, b: +d.c, A: [], B: [{ k: d.k, id: d.id, y: LEARNV.deal[{ teach: 'teach', lic: 'licence', joint: 'joint' }[d.k]] }] } }); },
  });
  const go = ['economy', 'Research'], N = d => TECHI[d.id].n;
  Object.assign(DO, {
    techGo: d => { const day = Learn.day(G.player, d.id), t = TECHI[d.id]; return { t: `Research: ${t.n}`, key: 'tech' + d.id, go, note: G.autoResearch ? 'From now on we choose ourselves.' : null, w: () => [by(day ? `about ${dateStr(day)}, then slowly into use` : 'in many years', Learn.rows(G.player, t))] }; },
    techStop: d => ({ t: `Stopped: ${N(d)}`, key: 'tech' + d.id, go, note: 'What is done stays, and it can go on later.' }),
    techFirst: d => ({ t: G.ec[G.player].top === d.id ? `No project comes first` : `First: ${N(d)}`, key: 'techfirst', go, w: () => { const day = Learn.day(G.player, d.id); return day ? [by(`ready about ${dateStr(day)}`)] : null; } }),
    techDoc: d => ({ t: N(d), go, note: `In full about ${dateStr(G.day + Math.round(30.4 * Learn.span(G.player, TECHI[d.id])))}. The old one goes meanwhile.` }),
  });
  for (const k of ['techWin', 'techField', 'techMap', 'techAsk']) Tap.LOOK += `,[data-act=${k}]`;
}
