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
    let top = `<h3>Government</h3><div class="row"><div class="grow"><b>${esc(p.leader.t)}: ${esc(p.leader.n)}</b><small>${esc(typeof Regime !== 'undefined' ? Regime.name(P) : '')} · ${FAM[Pol.fam(P)]} government${Parties.majority(P) ? ' · majority of its own' : p.parties.filter(x => x.g).length > 1 ? ' · coalition' : ''} · legitimacy ${Math.round(p.legit)}${p.susp ? ' · elections suspended' : p.next >= 0 && p.gov !== 'aut' ? ' · next election ' + dateStr(p.next) : ''}</small><small>Leader: ${Parties.traits(P).map(t => `<b>${t}</b> (${esc(TRAITS[t])})`).join(' ')}</small></div></div>`;
    const acts = Parties.actsFor(P);
    if (acts.length) { top += `<h3>Government actions${Parties.majority(P) ? ' · 50% stronger with a majority' : ''}</h3>`; for (const k of acts) { const ok = Parties.canAct(P, k); top += `<div class="row"><div class="grow"><b>${FAMACT[k].n}</b><small>${esc(FAMACT[k].d)}${ok.ok ? '' : ' · ' + esc(ok.why)}</small></div><button data-act="famact" data-k="${k}" ${ok.ok ? '' : no(ok.why)}>${ok.ok ? 'Do it' : 'Wait'}</button></div>`; } }
    if (typeof Regime !== 'undefined') top += Regime.panel(P);
    top += `<h3>Parties</h3>`;
    const camp = p.campaign && p.campaign.left > 0 ? p.campaign : null;
    for (let i = 0; i < p.parties.length; i++) {
      const x = p.parties[i]; if (p.gov === 'aut' && !x.g) continue;
      top += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(x.n)}</b> <span class="muted">${FAM[x.f]}${x.rad ? ` · far ${x.rad}${x.founded ? '' : ' (PopuList)'}` : ''}</span>${x.g ? ' <span class="tag">in government</span>' : ''}<small>${x.s.toFixed(1)}%${x.ln ? ' · leader ' + esc(x.ln) : ''}${camp && camp.p === i ? ` · our campaign: ${camp.left} months left` : camp && p.gov !== 'aut' && x.n !== 'Others' ? ' · One campaign at a time' : ''}</small>${x.n !== 'Others' ? `<small>If it governs: ${esc(Parties.agenda(x.f))}</small>` : ''}<div class="meter"><i style="width:${x.s}%;background:${x.g ? 'var(--acc)' : '#888'}"></i></div></div>${p.gov !== 'aut' && x.n !== 'Others' ? `<button data-act="campaign" data-i="${i}" ${camp ? no(camp.p === i ? `our campaign: ${camp.left} months left` : 'One campaign at a time') : ''} class="${camp && camp.p === i ? 'pri' : ''}">${camp && camp.p === i ? 'Running' : 'Campaign'}</button>` : ''}</div>`;
    }
    const foreign = G.backing.filter(b => b.t === P);
    for (const b of foreign) top += `<div class="row"><div class="grow"><b style="color:var(--bad)">${esc(cname(b.c))} funds ${esc(b.p)}</b><small>Until ${dateStr(b.until)}. Sanctions or counter-intelligence can make them think twice.</small></div></div>`;
    const tail = h.slice(cut);
    // drop the old government row and party list from the old panel
    const oldMedia = h.indexOf('<div class="btns"><button data-act="media"');
    const mediaPart = oldMedia >= 0 ? h.slice(oldMedia, cut) : '';
    return top + mediaPart + tail;
  };
})();
Object.assign(ACT, {
  famact(d) { const r = Parties.act(G.player, d.k); UI.notify(r.ok ? `${FAMACT[d.k].n}: done` : r.why, r.ok ? 'good' : 'info'); UI.render(); },
});

/* ---------------------------------------------------------------- regime panel */
Regime.panel = function (P) {
  const r = Regime.of(P), so = G.so[P]; let h = `<h3>Regime: ${esc(REGIMES[r].n)}</h3><div class="muted" style="font-size:12.5px;margin-bottom:6px">${esc(REGIMES[r].d)}${r === 'junta' && G.pol[P].juntaUntil ? ` Elections promised by ${dateStr(G.pol[P].juntaUntil)}.` : ''}${G.pol[P].fac ? ` Hardliners hold ${Math.round(G.pol[P].fac.hard)}% of the party.` : ''}</div>`;
  for (const k of Regime.acts(P)) { const ok = Regime.canAct(P, k); h += `<div class="row"><div class="grow"><b>${REGACT[k].n}</b><small>${esc(REGACT[k].d)}${ok.ok ? '' : ' · ' + esc(ok.why)}</small></div><button data-act="regact" data-k="${k}" ${ok.ok ? '' : no(ok.why)}>${ok.ok ? 'Do it' : 'Wait'}</button></div>`; }
  const tw = so.total; const twNeed = REGIMES[r].gov === 'dem' ? 75 : REGIMES[r].gov === 'hyb' ? 55 : 30;
  const twNo = tw ? '' : !enemiesOf(P).length ? 'Only while at war' : so.warSup < twNeed ? `War support must be ${twNeed} or more (now ${Math.round(so.warSup)})` : '';
  h += `<div class="row"><div class="grow"><b>Total war${tw ? ': in force' : ''}</b><small>Conscription up to 15–20%, an arms economy. Growth and stability drain each month. Needs war support of ${twNeed}${enemiesOf(P).length ? '' : ' and a war'}.</small>${twNo ? `<small class="bad">${esc(twNo)}</small>` : ''}</div><button data-act="totalwar" class="${tw ? 'pri' : 'warn'}" ${no(twNo)}>${tw ? 'End it' : 'Declare'}</button></div>`;
  const op = Ops.find(o => o.k === 'regime' && o.c === P);
  if (op) h += `<div class="row"><div class="grow"><b>${esc(Ops.label(op))}</b><small>${Ops.left(op)} days left · chance ${pct(op.ch)}</small><div class="meter"><i style="width:${pct(Ops.frac(op))}"></i></div></div></div>`;
  else if (UI.showConst) { h += `<div class="muted" style="font-size:12px;margin:4px 0">A failed change costs stability and legitimacy. Chances depend on your interest groups.</div>`; for (const rt of Regime.routes(P)) h += `<div class="row"><div class="grow"><b>${esc(REGIMES[rt.to].n)}</b><small>${esc(rt.d)} Chance ${pct(rt.chance)}.</small></div><button data-act="constit" data-to="${rt.to}">Try</button></div>`; }
  else h += `<div class="btns"><button data-act="constit">Change the constitution…</button></div>`;
  return h;
};
Object.assign(ACT, {
  regact(d) { const r = Regime.act(G.player, d.k); UI.notify(r.ok ? `${REGACT[d.k].n}: done` : r.why, r.ok ? 'good' : 'info'); UI.render(); },
  totalwar() { const on = !G.so[G.player].total; const r = Regime.totalWar(G.player, on); UI.notify(r.ok ? (on ? 'Total war: the whole country works for the front' : 'Total war ends') : r.why, r.ok ? 'good' : 'info'); UI.render(); },
  constit(d) { if (!d.to) { UI.showConst = !UI.showConst; UI.render(); return; } const r = Regime.start(G.player, d.to); UI.showConst = false; UI.notify(r.ok ? `The change goes before parliament, courts and street: an answer in ${REGIMES[Regime.of(G.player)].gov === 'dem' ? 'four' : 'two'} months` : r.why, r.ok ? 'info' : 'bad'); UI.render(); },
});

/* ---------------------------------------------------------------- extra sections in the country window */
const volNo = (busy, side) => (side === G.player ? 'This is our own side' : busy ? `Volunteers on their way: ${Ops.left(busy)} days` : G.cs[G.player].mp < 3000 ? 'Not enough men: 3,000 needed' : '');
const CountryExtra = {
  html(c) {
    const P = G.player; let h = '';
    const cs = civilSides(c);
    if (cs) {
      const busy = Ops.find(o => o.k === 'volunteers' && o.c === P);
      h += `<h3 class="dh">Civil war: ${esc(cname(cs.gov))} against ${esc(cname(cs.reb))}</h3>`;
      for (const side of [cs.gov, cs.reb]) h += `<button class="opt" data-a="vol" data-s="${side}" ${no(volNo(busy, side))}><b>Send volunteers to ${esc(cname(side))}</b><span>${volNo(busy, side) || `A brigade of 3,000 from our reserves arrives in about 3 weeks. Costs ${money(G.ec[P].gdp * 0.0005)}. Relations with ${esc(cname(side === cs.gov ? cs.reb : cs.gov))} −25.`}</span></button>`;
    }
    // an ally (or friend) at war: send volunteers
    if (!cs && c !== P && !atWar(P, c) && (Pol.allied(P, c) || Pol.rel(P, c) >= 40)) {
      const foes = enemiesOf(c).filter(k => k !== P && !atWar(P, k) && !M.countries[k].dyn);
      if (foes.length) { const busy = Ops.find(o => o.k === 'volunteers' && o.c === P); const foe = foes[0];
        h += `<h3 class="dh">Their war with ${esc(cname(foe))}</h3><button class="opt" data-a="vol" data-s="${c}" data-f="${foe}" ${no(volNo(busy, c))}><b>Send volunteers to ${esc(cname(c))}</b><span>${volNo(busy, c) || `A brigade of 3,000 from our reserves fights under their flag; we stay out of the war. Arrives in about 3 weeks. Costs ${money(G.ec[P].gdp * 0.0005)}. Relations with ${esc(cname(foe))} −25.`}</span></button>`; }
    }
    const R = Regime.of(c); if (R !== 'democracy') h += `<div class="muted" style="font-size:12.5px;margin:4px 0">Regime: ${esc(REGIMES[R].n)}.</div>`;
    if (G.client && G.client[c] != null && G.client[c] !== P) h += `<div class="muted" style="font-size:12.5px;margin:4px 0">Friendly government of ${esc(cname(G.client[c]))}.</div>`;
    return h;
  },
  on: {
    vol(c, b) { const P = G.player, s = +b.dataset.s, cs = civilSides(c); const foe = b.dataset.f != null ? +b.dataset.f : cs ? (s === cs.gov ? cs.reb : cs.gov) : -1; if (foe < 0) return { t: 'Nobody to fight.', k: 'info' }; if (G.cs[P].mp < 3000) return { t: 'Not enough reserves for volunteers.', k: 'info' }; G.cs[P].mp -= 3000; G.ec[P].debt += G.ec[P].gdp * 0.0005; Ops.start({ k: 'volunteers', c: P, t: s, foe, days: 21 }); return { t: `Volunteers leave for ${cname(s)}.`, k: 'good' }; },
  },
};

/* ---------------------------------------------------------------- military: drawn fronts, generals, peace terms */
(function () {
  const an = ACT.armyNew; ACT.armyNew = function (d) { const r = an.call(ACT, d); Mil2.ensure(); UI.render(); return r; };
  ACT.peace = function (d) {
    const c = +d.c, P = G.player; const talks = Ops.find(o => o.k === 'peace' && o.c === P && o.t === c);
    if (talks) { UI.notify(`Peace talks with ${cname(c)} are under way: ${Ops.left(talks)} days left`, 'info'); return; }
    peaceTermsDialog(c, false);
  };
  ACT.armyDraw = function (d) {
    const a = G.armies.find(x => x.id === +d.id); if (!a) return;
    if (!enemiesOf(G.player).length) { UI.notify('You are not at war. Declare war in Diplomacy first.', 'info'); return; }
    UI.frontArmy = a.id; UI.arrowArmy = 0; UI.close(); hideCard();
    UI.notify(`Draw ${a.name}'s front: drag a finger along the stretch of border it should hold`, 'info');
  };
})();

/* ---------------------------------------------------------------- economy: production lines and unemployment */
(function () {
  const old = UI.p_economy.bind(UI);
  UI.p_economy = function () {
    const P = G.player, e = Econ2.ensure(P); const inp = e.inp || Econ2.inputs(P);
    let h = `<h3>Industry and jobs</h3><div class="row"><div class="grow"><b>Unemployment ${e.unemp.toFixed(1)}%</b><small>Recessions, sanctions and bankruptcy raise it; growth, programmes, the army and the war economy lower it. Above 8% workers and stability suffer and radical parties grow.</small></div></div>`;
    for (const k of ['mil', 'cons', 'exp']) h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${LINES[k].n}</b> <span class="muted" id="ln_${k}_v">${Math.round(e.lines[k] * 100)}% of industry</span><small>${esc(LINES[k].d)} Inputs (${LINES[k].needs.join(', ')}): ${pct(inp[k])}${inp[k] < 0.75 ? ', short: own mines, trade deals and lifting sanctions help' : ''}.</small></div><input type="range" min="0.05" max="0.8" step="0.05" value="${e.lines[k]}" style="width:100%;accent-color:var(--acc)" data-line="${k}"></div>`;
    const o = old(); const i = o.indexOf('<h3>Budget</h3>');
    return i >= 0 ? o.slice(0, i) + h + o.slice(i) : o + h;
  };
  document.addEventListener('change', ev => {
    const el = ev.target; if (!el.dataset || !el.dataset.line || !G) return;
    Econ2.setLine(G.player, el.dataset.line, +el.value); UI.render();
  });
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
    const own = c === G.player, w = Will.report(c), col = w.will >= WILL.weak ? 'var(--good)' : w.will > WILL.worn ? 'var(--acc)' : 'var(--bad)', open = UI.showWill === c, many = w.start.parts.length > 1;
    const row = (t, v, c2 = '') => `<div><span>${esc(t)}</span><b style="${c2 && `color:var(--${c2})`}">${c2 || v < 0 ? sgn(v) : v}</b></div>`;
    return `<div class="will"><div class="wt"><b>${own ? 'Our' : 'Their'} will to fight</b><b style="color:${col}">${w.will}</b></div><div class="meter"><i style="width:${w.will}%;background:${col}"></i></div>
      <div class="wl"><div><span>${esc(w.start.text)}${many ? ` <button class="link" data-${own ? 'act' : 'a'}="will" data-c="${c}">${open ? 'Hide' : 'Why?'}</button>` : ''}</span><b>${w.start.v}</b></div>
      ${open && many ? `<div class="wp">${w.start.parts.map(([t, v], i) => row(t, i ? sgn(v) : v)).join('')}</div>` : ''}${w.lines.map(x => row(x.text, x.v, x.v > 0 ? 'good' : 'bad') + (x.sub ? `<div class="wp"><div><span>${esc(x.sub)}</span></div></div>` : '')).join('')}</div>
      ${w.cut ? `<small>It stays between 0 and 100.</small>` : ''}<small>${own ? 'We are asked to give up when' : 'They give up when'} ${w.line}% of ${own ? 'the' : 'their'} country is lost (now ${w.lost}%).${w.will < WILL.weak ? ` ${own ? 'Our' : 'Their'} brigades fight worse.` : ''}</small>
      ${w.sign ? `<small><b>${esc(w.sign)}.</b></small>` : ''}</div>`;
  },
};
ACT.will = d => { UI.showWill = UI.showWill === +d.c ? -1 : +d.c; UI.render(); };
