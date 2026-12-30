/* Europe 2026 — panels for parties, regimes and the new systems. Loaded last. */
'use strict';

/* ---------------------------------------------------------------- the Politics tab, rebuilt */
(function () {
  const old = UI.p_society.bind(UI);
  UI.p_society = function () {
    const P = G.player, p = G.pol[P]; Parties.ensure();
    let h = old();
    // insert parties with agendas after the government row
    const cut = h.indexOf('<h3>Stability');
    let top = `<h3>Government</h3><div class="row"><div class="grow"><b>${esc(p.leader.t)}: ${esc(p.leader.n)}</b><small>${esc(typeof Regime !== 'undefined' ? Regime.name(P) : '')} · ${FAM[Pol.fam(P)]} government${Parties.majority(P) ? ' · majority of its own' : p.parties.filter(x => x.g).length > 1 ? ' · coalition' : ''} · legitimacy ${Math.round(p.legit)}${p.susp ? ' · elections suspended' : p.next >= 0 && p.gov !== 'aut' ? ' · next election ' + dateStr(p.next) : ''}</small>${Parties.handText(P) ? `<small>${esc(Parties.handText(P))}</small>` : ''}<small>${Parties.traits(P).map(t => `${t}: ${esc(TRAITS[t]).replace(/\.$/, '')}`).join('. ')}</small></div></div>`;
    const acts = Parties.actsFor(P);
    if (acts.length) { top += `<h3>Government actions</h3>`; for (const k of acts) { const ok = Parties.canAct(P, k); top += Cards.act('famact', FAMACT[k].n, ok.ok ? Cards.main(FAMACT[k].d) : Cards.miss(ok.why), `data-k="${k}"`, { off: ok.why }); } }
    if (typeof Regime !== 'undefined') top += Regime.panel(P);
    top += `<h3>Parties</h3>${p.gov === 'aut' ? '' : Cards.head('Tap one to campaign for it', 'Votes')}`;
    const camp = p.campaign && p.campaign.left > 0 ? p.campaign : null;
    for (let i = 0; i < p.parties.length; i++) {
      const x = p.parties[i]; if (p.gov === 'aut' && !x.g) continue;
      const on = camp && camp.p === i, fam = `${FAM[x.f]}${x.rad ? `, far ${x.rad}` : ''}`, say = `${x.s.toFixed(1)}%${x.g ? ', governs' : ''}`; top += p.gov === 'aut' || x.n === 'Others' ? `<div class="row"><div class="grow">${esc(x.n)}</div><span class="muted">${say}</span></div>` : Cards.act('campaign', esc(x.n), on ? `${say}, ${monthsTxt(camp.left)} left` : say, `data-i="${i}"`, { sub: fam, off: camp && !on ? 'busy' : '', on: on || null });
    }
    const foreign = G.backing.filter(b => b.t === P);
    for (const b of foreign) top += `<div class="row"><div class="grow"><b>${esc(cname(b.c))} funds ${esc(b.p)}</b><small>Until ${dateStr(b.until)}</small></div></div>`;
    const tail = h.slice(cut);
    // drop the old government row and party list from the old panel
    const oldMedia = h.indexOf('<h3>Press and elections');
    const mediaPart = oldMedia >= 0 ? h.slice(oldMedia, cut) : '';
    return top + mediaPart + tail;
  };
})();
Object.assign(ACT, {
  famact(d) { const r = Parties.act(G.player, d.k); if (!r.ok) UI.notify(r.why, 'info'); UI.render(); },
});

/* ---------------------------------------------------------------- regime panel */
Regime.panel = function (P) {
  const r = Regime.of(P), so = G.so[P]; let h = `<h3>Regime: ${esc(REGIMES[r].n)}</h3><div class="muted">${esc(REGIMES[r].d)}${r === 'junta' && G.pol[P].juntaUntil ? ` Elections promised by ${dateStr(G.pol[P].juntaUntil)}.` : ''}${G.pol[P].fac ? ` Hardliners hold ${Math.round(G.pol[P].fac.hard)}% of the party.` : ''}</div>`;
  for (const k of Regime.acts(P)) { const ok = Regime.canAct(P, k); h += Cards.act('regact', REGACT[k].n, ok.ok ? Cards.main(REGACT[k].d) : Cards.miss(ok.why), `data-k="${k}"`, { off: ok.why }); }
  const tw = Regime.warNo(P); h += Cards.act('totalwar', so.total ? 'End total war' : 'Total war', so.total ? 'in force' : tw ? (enemiesOf(P).length ? `support ${warNeed(P)}` : 'in a war') : '', '', { off: tw });
  const op = Ops.find(o => o.k === 'regime' && o.c === P);
  if (op) h += `<div class="row"><div class="grow"><b>${esc(Ops.label(op))}</b><small>${daysTxt(Ops.left(op))} left · chance ${pct(op.ch)}</small><div class="meter"><i style="width:${pct(Ops.frac(op))}"></i></div></div></div>`; else h += Cards.act('constit', 'Change the constitution');
  return h;
};
Object.assign(ACT, {
  regact(d) { const r = Regime.act(G.player, d.k); if (!r.ok) UI.notify(r.why, 'info'); UI.render(); },
  totalwar() { const on = !G.so[G.player].total; const r = Regime.totalWar(G.player, on); if (!r.ok) UI.notify(r.why, 'info'); UI.render(); },
  constit(d) { const r = Regime.start(G.player, d.to); if (!r.ok) UI.notify(r.why, 'bad'); UI.render(); },
});

/* ---------------------------------------------------------------- extra sections in the country window */
const volNo = (busy, side) => (side === G.player ? 'This is our own side' : busy ? `Volunteers on their way: ${daysTxt(Ops.left(busy))}` : G.cs[G.player].mp < DEEDV.volunteers.men ? `Not enough men: ${DEEDV.volunteers.men.toLocaleString('en')} needed` : '');
const CountryExtra = {
  html(c) {
    const P = G.player; let h = '';
    const cs = civilSides(c);
    if (cs) {
      const busy = Ops.find(o => o.k === 'volunteers' && o.c === P);
      h += `<h3 class="dh">Civil war: ${esc(cname(cs.gov))} against ${esc(cname(cs.reb))}</h3>`;
      for (const side of [cs.gov, cs.reb]) if (side !== P) h += Cards.row('vol', `Volunteers for ${esc(cname(side))}`, busy ? `${daysTxt(Ops.left(busy))} left` : money(G.ec[P].gdp * DEEDV.volunteers.cost), { data: `data-s="${side}"`, off: volNo(busy, side) });
    }
    // an ally (or friend) at war: send volunteers
    if (!cs && c !== P && !atWar(P, c) && (Pol.allied(P, c) || Pol.rel(P, c) >= 40)) {
      const foes = enemiesOf(c).filter(k => k !== P && !atWar(P, k) && !M.countries[k].dyn);
      if (foes.length) { const busy = Ops.find(o => o.k === 'volunteers' && o.c === P); const foe = foes[0];
        h += `<h3 class="dh">Their war with ${esc(cname(foe))}</h3>${Cards.row('vol', `Volunteers for ${esc(cname(c))}`, busy ? `${daysTxt(Ops.left(busy))} left` : money(G.ec[P].gdp * DEEDV.volunteers.cost), { data: `data-s="${c}" data-f="${foe}"`, off: volNo(busy, c) })}`; }
    }
    if (G.client && G.client[c] != null && G.client[c] !== P) h += `<div class="muted">Friendly government of ${esc(cname(G.client[c]))}.</div>`;
    return h;
  },
  on: {
    vol(c, b) { const P = G.player, s = +b.dataset.s, cs = civilSides(c); const foe = b.dataset.f != null ? +b.dataset.f : cs ? (s === cs.gov ? cs.reb : cs.gov) : -1; if (foe < 0) return { t: 'Nobody to fight.', k: 'info' }; const V = DEEDV.volunteers; if (G.cs[P].mp < V.men) return { t: 'Not enough reserves for volunteers.', k: 'info' }; G.cs[P].mp -= V.men; G.ec[P].debt += G.ec[P].gdp * V.cost; Ops.start({ k: 'volunteers', c: P, t: s, foe, days: V.days }); if (!cs) Fav.add(P, s, FAVV.volunteers); return { t: `Volunteers leave for ${cname(s)}.`, k: 'good' }; },
  },
};

/* ---------------------------------------------------------------- military: drawn fronts, generals, peace terms */
(function () {
  const an = ACT.armyNew; ACT.armyNew = function (d) { const r = an.call(ACT, d); Mil2.ensure(); UI.render(); return r; };
  ACT.peace = function (d) {
    const c = +d.c, P = G.player; const talks = Ops.find(o => o.k === 'peace' && o.c === P && o.t === c);
    if (talks) { UI.notify(`Peace talks with ${cname(c)} are under way: ${daysTxt(Ops.left(talks))} left`, 'info'); return; }
    peaceTermsDialog(c, false);
  };
  ACT.armyDraw = function (d) {
    const a = G.armies.find(x => x.id === +d.id); if (!a) return;
    if (!enemiesOf(G.player).length) { UI.notify('You are not at war. Tap here to choose a country', 'info', -1, () => Go.to('page|diplomacy|Countries')); return; }
    UI.frontArmy = a.id; UI.pushArmy = !!d.push; UI.arrowArmy = 0; UI.close(); ArmyUI.show(a.id); hideCard();
    UI.notify(d.push ? `Draw the line in enemy land that ${a.name} should push to` : `Draw ${a.name}'s front: drag a finger along the stretch of border it should hold`, 'info');
  };
})();

/* ---------------------------------------------------------------- economy: production lines and unemployment */
(function () {
  const old = UI.p_economy.bind(UI);
  UI.p_economy = function () {
    const P = G.player, e = Econ2.ensure(P); const inp = e.inp || Econ2.inputs(P);
    let h = `<h3>Industry and jobs</h3><div class="row"><div class="grow"><b>Unemployment ${e.unemp.toFixed(1)}%</b>${e.unemp > 8 ? '<small class="bad">Above 8% stability falls and radical parties grow</small>' : ''}</div></div>`;
    for (const k of ['mil', 'cons', 'exp']) h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><span class="sv" id="ln_${k}_v">${Slide.txt('ln_' + k, Math.round(e.lines[k] * 100))}</span><b>${LINES[k].n}</b><small>${esc(LINES[k].d)} <span class="${inp[k] < 0.75 ? 'bad' : ''}">Has ${pct(inp[k])} of the ${LINES[k].needs.map(g => (GOODS[g] ? lowFirst(GOODS[g].n) : g)).join(', ')} it needs.</span></small></div>${Slide.html('ln_' + k, Math.round(e.lines[k] * 100), 5, 80, 1, `data-slider="${k}" data-line="${k}"`)}</div>`;
    const o = old(); const i = o.indexOf('<h3>Budget</h3>');
    return i >= 0 ? o.slice(0, i) + h + o.slice(i) : o + h;
  };
})();

/* ---------------------------------------------------------------- journal: where each goal comes from */
(function () {
  const old = UI.p_events.bind(UI);
  UI.p_events = function () {
    let h = old();
    for (const g of G.goals || []) { const D = GOALS[g.k]; if (!D || !g.src) continue; h = h.replace(`<b>${esc(D.n)}</b>`, `<b>${esc(D.n)}</b> <span class="muted">from ${esc(Goals.from(g))}${g.src === 'group' ? ' · bonus: ' + esc(GROUPBONUS[g.grp]) : ''}</span>`); }
    return h;
  };
})();

/* ---------------------------------------------------------------- the will to fight: ours and theirs (rules and words: Will in peace.js) */
const WillUI = {
  on: c => Will.atWar(c),
  now: c => Math.round(Will.sum(Will.lines(c))),
  brief: e => `Will to fight: we ${WillUI.now(G.player)}, they ${WillUI.now(e)}`,
  html(c) {
    const own = c === G.player, w = Will.report(c), open = UI.showWill === c, many = w.start.parts.length > 1;
    const row = (t, v, c2 = '') => `<div><span>${esc(t)}</span><b>${c2 || v < 0 ? sgn(v) : v}</b></div>`;
    return `<div class="will"><div class="wt"><b>${own ? 'Our' : 'Their'} will to fight</b><b>${w.will}</b></div><div class="meter"><i style="width:${w.will}%"></i></div>
      <div class="wl"><div><span>${esc(w.start.text)}${many ? ` <button class="link" data-${own ? 'act' : 'a'}="will" data-c="${c}">${open ? 'Hide' : 'Why?'}</button>` : ''}</span><b>${w.start.v}</b></div>
      ${open && many ? `<div class="wp">${w.start.parts.map(([t, v], i) => row(t, i ? sgn(v) : v)).join('')}</div>` : ''}${w.lines.map(x => row(x.text, x.v, x.v > 0 ? 'good' : 'bad') + (x.sub ? `<div class="wp"><div><span>${esc(x.sub)}</span></div></div>` : '')).join('')}</div>
      ${w.cut ? `<small>It stays between 0 and 100.</small>` : ''}<small>${own ? 'We are asked to give up when' : 'They give up when'} ${w.line}% of ${own ? 'the' : 'their'} country is lost (now ${w.lost}%).${w.will < WILL.weak ? ` ${own ? 'Our' : 'Their'} brigades fight worse.` : ''}</small>
      ${w.sign ? `<small><b>${esc(w.sign)}.</b></small>` : ''}</div>`;
  },
};
ACT.will = d => { UI.showWill = UI.showWill === +d.c ? -1 : +d.c; UI.render(); };
