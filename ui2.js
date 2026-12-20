/* Europe 2026 — interface for economy, politics, society, diplomacy, espionage; country picker */
'use strict';

const sgn = v => (v > 0 ? '+' : '') + v;
function bar(v, min = -100, max = 100) { const p = (v - min) / (max - min); const col = v >= 0 ? '#2f9e44' : '#d9480f'; return `<div class="meter"><i style="width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%;background:${col}"></i></div>`; }
function sliderRow(id, label, val, min, max, step, hint) {
  return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${label}</b> <span class="muted" id="${id}_v">${val.toFixed(1)}%</span><small>${hint || ''}</small></div>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="width:100%;accent-color:var(--acc)" data-slider="${id}"></div>`;
}
function selArea() { const h = R.selHex >= 0 ? R.selHex : M.countries[G.player].cap; return h; }

Object.assign(UI, {
  p_economy() {
    const P = G.player, e = G.ec[P], L = e.last || {};
    const debtPct = e.debt / e.gdp * 100;
    let h = `<h3>Overview</h3><div class="row"><div class="grow"><b>GDP ${money(e.gdp)}</b><small>Growth ${(e.growth || 0).toFixed(1)}% a year · inflation ${e.infl.toFixed(1)}% · debt ${debtPct.toFixed(0)}% of GDP · rating ${e.rating}</small></div></div>
      <div class="row"><div class="grow">Budget ${L.balance >= 0 ? 'surplus' : 'deficit'} ${money(L.balance || 0)} a year (${((L.balance || 0) / e.gdp * 100).toFixed(1)}% of GDP)<small>Revenue ${money(L.revenue || 0)} · spending ${money(L.spend || 0)} · interest ${money(L.interest || 0)} at ${(L.rate || e.rate).toFixed(1)}%${L.aid ? ' · aid received ' + money(L.aid) : ''}</small></div></div>
      <div class="row"><div class="grow">Army upkeep ${money(L.upkeepNeed || 0)} a year, military budget ${money(L.milSpend || 0)}<small>Equipment level ${Math.round(e.equip * 100)}%. Below 100% your brigades fight worse.</small></div></div>`;
    h += `<h3>Budget</h3>` +
      sliderRow('b_tax', 'Taxes', e.tax, Math.max(10, e.tax0 - 10), e.tax0 + 10, 0.5, 'Higher taxes slow growth and anger business') +
      sliderRow('b_mil', 'Military', e.mil, 0.3, Math.max(10, e.mil0 * 2), 0.1, 'Pays brigade upkeep and equipment') +
      sliderRow('b_wel', 'Welfare', e.wel, 3, e.wel0 + 10, 0.5, 'Workers and stability') +
      sliderRow('b_edu', 'Education', e.edu, 2, 8, 0.1, 'Research speed and urban professionals') +
      sliderRow('b_infra', 'Infrastructure', e.infra, 0.5, 6, 0.1, 'Growth') +
      sliderRow('b_intel', 'Intelligence', e.intel, 0, 1, 0.05, `Spies: ${Pol.agents(P)} agents`);
    const mop = Ops.mine(o => o.k === 'merc');
    h += `<div class="btns"><button data-act="print" class="${e.print ? 'pri' : ''}">${e.print ? 'Printing money: stop' : 'Print money'}</button><button data-act="merc">Hire mercenaries (${money(e.upk * 1.5)}, 3 weeks)</button></div>${mop.map(o => `<div class="row"><div class="grow">Mercenary brigade on its way<small>Arrives in ${Ops.left(o)} days</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`).join('')}
      <div class="muted" style="font-size:12px">Printing money pays bills now but drives inflation. Mercenaries cost money instead of manpower and anger democracies.</div>`;
    // trade
    h += `<h3>Trade</h3><div class="row"><div class="grow">Energy ${e.eBal >= 0 ? 'surplus' : 'shortfall'} ${Math.abs(e.eBal).toFixed(0)} units · food ${e.fBal >= 0 ? 'surplus' : 'shortfall'} ${Math.abs(e.fBal).toFixed(1)} units<small>World energy price ${Math.round(G.world.ePrice * 100)}% of normal. Net trade ${money(e.trade)} a year.${e.sanctioned > 0 ? ' Sanctions cut your trade by ' + Math.round(e.sanctioned * 60) + '%.' : ''}</small></div></div>`;
    // national plans
    h += `<h3>National plan · ${e.plans.length} of 5 priorities</h3><div class="muted" style="font-size:12px;margin-bottom:5px">Bonuses grow over two years. Dropping a priority early costs stability and angers the groups it helped.</div>`;
    for (const k in PLANS) {
      const on = e.plans.some(p => p.t === k); const ramp = on ? Math.round(planRamp(P, k) * 100) : 0;
      h += `<div class="row"><div class="grow"><b>${PLANS[k].n}</b>${on ? ` <span class="tag">${ramp}%</span>` : ''}<small>${PLANS[k].d}. Downside: ${PLANS[k].down}.</small></div><button data-act="plan" data-k="${k}" class="${on ? 'pri' : ''}" ${!on && e.plans.length >= 5 ? 'disabled' : ''}>${on ? 'Drop' : 'Add'}</button></div>`;
    }
    // programmes
    const sh = selArea(); const reg = M.region[sh], dis = M.district[sh];
    const ownSel = G.owner[sh] === P;
    h += `<h3>Investment programmes</h3><div class="muted" style="font-size:12px;margin-bottom:5px">Each hex gains by how well it fits. Tap a hex on the map first to target its region or district (now: ${esc(ownSel ? M.regions[reg].n : 'your capital region')}).</div>`;
    for (const t in PROG) {
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${PROG[t].n}</b></div><div class="btns" style="margin:0"><button data-act="prog" data-t="${t}" data-s="national">National</button>${ownSel ? `<button data-act="prog" data-t="${t}" data-s="region" data-a="${reg}">Region</button><button data-act="prog" data-t="${t}" data-s="district" data-a="${dis}">District</button>` : ''}</div></div>`;
    }
    const act = e.progs.filter(p => p.left > 0);
    for (const p of act) h += `<div class="row"><div class="grow">${PROG[p.type].n} · ${p.scope === 'national' ? 'national' : esc(p.scope === 'region' ? M.regions[p.area].n : M.districts[p.area].n)}<small>${p.left} months left · ${money(p.cost)} a year</small><div class="meter"><i style="width:${pct(1 - p.left / p.total)}"></i></div></div></div>`;
    const pops = Ops.mine(o => o.k === 'proj');
    if (ownSel && R.selHex >= 0) {
      h += `<h3>Projects in ${esc(nearPlaceName(sh))}</h3>` + Object.entries(PROJECTS).map(([k, p]) => { const busy = pops.find(o => o.h === sh && o.p === k); const built = (k === 'fort' && G.fort[sh]) || (k === 'port' && (M.flags[sh] & 2));
        return `<div class="row"><div class="grow"><b>${p.n}</b><small>${esc(p.d)} · ${money(Econ.projectCost(P, k))} · ${PROJ_DAYS[k]} days to build</small></div><button data-act="proj" data-k="${k}" data-h="${sh}" ${busy || built ? 'disabled' : ''}>${busy ? Ops.left(busy) + ' days' : built ? 'Built' : 'Build'}</button></div>`; }).join('');
    } else h += `<div class="muted" style="font-size:12px;margin:6px 0">Tap one of your hexes on the map to build a fort, port, mine or university there.</div>`;
    if (pops.length) h += `<h3>Under construction</h3>` + pops.map(o => `<div class="row" data-act="goHex" data-h="${o.h}"><div class="grow">${PROJECTS[o.p].n} at ${esc(nearPlaceName(o.h))}<small>${Ops.left(o)} days left</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`).join('');
    // research
    const cur = e.research ? TECHI[e.research] : null;
    h += `<h3>Research · ${Math.round(e.rpRate || 0)} points a month · ${e.tech.length} of ${TECH.length} done</h3>`;
    if (cur) h += `<div class="row"><div class="grow"><b>${cur.n}</b><small>${Math.round(e.rp)} of ${cur.cost} points</small><div class="meter"><i style="width:${pct(e.rp / cur.cost)}"></i></div></div></div>`;
    h += `<div class="btns"><button data-act="autores" class="${G.autoResearch ? 'pri' : ''}">${G.autoResearch ? 'Auto-research on' : 'Auto-research off'}</button></div>`;
    for (const t of TECH) {
      const done = e.tech.includes(t.id), av = Econ.available(P, t);
      if (!done && !av) continue;
      h += `<div class="row"><div class="grow">${t.n}<small>${t.tree === 'mil' ? 'Military' : 'Economy'} · ${t.cost} points${t.doc ? ' · choose one doctrine' : ''}</small></div>${done ? '<span class="tag">Done</span>' : `<button data-act="tech" data-id="${t.id}" class="${e.research === t.id ? 'pri' : ''}">${e.research === t.id ? 'Researching' : 'Research'}</button>`}</div>`;
    }
    const later = TECH.filter(t => !e.tech.includes(t.id) && !Econ.available(P, t));
    if (later.length) h += `<div class="muted" style="font-size:12px">${later.length} more technologies open later (by year or prerequisite).</div>`;
    return h;
  },
  p_society() {
    const P = G.player, so = G.so[P], p = G.pol[P];
    const fam = Pol.fam(P);
    let h = `<h3>Government</h3><div class="row"><div class="grow"><b>${esc(p.leader.t)}: ${esc(p.leader.n)}</b><small>${{ dem: 'Democracy', hyb: 'Hybrid regime', aut: 'Authoritarian' }[p.gov]} · ${FAM[fam]} government · legitimacy ${Math.round(p.legit)}${p.susp ? ' · elections suspended' : p.next >= 0 ? ' · next election ' + dateStr(p.next) : ''}${p.note ? ' · ' + esc(p.note) : ''}</small></div></div>`;
    for (let i = 0; i < p.parties.length; i++) {
      const x = p.parties[i];
      const camp = p.campaign && p.campaign.left > 0 ? p.campaign : null;
      h += `<div class="row"><div class="grow">${esc(x.n)} <span class="muted">${FAM[x.f]}</span>${x.g ? ' <span class="tag">in government</span>' : ''}<small>${x.s.toFixed(1)}%${camp && camp.p === i ? ` · our campaign: ${camp.left} months left` : ''}</small><div class="meter"><i style="width:${x.s}%;background:${x.g ? 'var(--acc)' : '#888'}"></i></div></div>${p.gov !== 'aut' ? `<button data-act="campaign" data-i="${i}" ${camp ? 'disabled' : ''} class="${camp && camp.p === i ? 'pri' : ''}">${camp && camp.p === i ? 'Running' : 'Campaign'}</button>` : ''}</div>`;
    }
    const mcool = Ops.cool('media');
    if (p.gov !== 'aut') h += `<div class="btns"><button data-act="media" ${mcool ? 'disabled' : ''}>${mcool ? `Media pressed: wait ${mcool} days` : 'Pressure the media'}</button>${p.gov !== 'dem' || so.ohal ? `<button data-act="rig" ${p.rigNext ? 'disabled' : ''}>${p.rigNext ? 'Next election will be rigged' : 'Rig the next election'}</button>` : ''}</div><div class="muted" style="font-size:12px">A campaign costs money and helps one party for six months. Media pressure and rigging work better but cost legitimacy, and can spark protests.</div>`;
    h += `<h3>Stability ${Math.round(so.stab)} · war support ${Math.round(so.warSup)} · nationalism ${Math.round(so.nation)}</h3>${bar(so.stab, 0, 100)}`;
    h += `<h3>Interest groups</h3>`;
    GROUPS.forEach((g, k) => { h += `<div class="row"><div class="grow">${g} <span class="muted">${Math.round(so.grp[k])}</span>${bar(so.grp[k])}</div></div>`; });
    const lop = Ops.find(o => o.k === 'law' && o.c === P);
    h += `<h3>Conscription · ${LAWS[so.law].n}</h3>`;
    if (lop) h += `<div class="row"><div class="grow">Parliament debates: ${LAWS[lop.to].n}<small>Vote in ${Ops.left(lop)} days. It can still fail if support drops.</small><div class="meter"><i style="width:${pct(Ops.frac(lop))}"></i></div></div></div>`;
    h += `<div class="btns">` + LAWS.map((L, i) => { const ok = Soc.canChangeLaw(P, i); return `<button data-act="law" data-i="${i}" class="${so.law === i ? 'pri' : ''}" ${so.law === i || lop || !ok.ok ? 'disabled' : ''}>${L.n}</button>`; }).join('') + `</div><div class="muted" style="font-size:12px">A change goes to a vote: about a month in a democracy, two weeks otherwise, a few days under a state of emergency.</div>`;
    const nextLaw = Math.min(3, so.law + 1); const why = Soc.canChangeLaw(P, nextLaw);
    if (so.law < 3 && !why.ok) h += `<div class="muted" style="font-size:12px">${esc(why.why)}. A state of emergency lets you change it anyway.</div>`;
    h += `<div class="btns"><button data-act="ohal" class="${so.ohal ? 'pri' : 'warn'}">${so.ohal ? `End state of emergency (${so.ohal} months left)` : 'Declare a state of emergency'}</button><button data-act="mobilise">Mobilise reserves</button></div>
      <div class="muted" style="font-size:12px">A state of emergency suppresses unrest and allows any conscription law, but costs about 3% of GDP, halves tourism, angers urban professionals and business, and lowers legitimacy every month.</div>`;
    // unrest hotspots
    const byR = new Map(); for (const hh of M.playable) if (G.owner[hh] === P) { const r = M.region[hh]; const o = byR.get(r) || { s: 0, n: 0 }; o.s += G.unrest[hh]; o.n++; byR.set(r, o); }
    const hot = [...byR.entries()].map(([r, o]) => ({ r, u: o.s / o.n })).sort((a, b) => b.u - a.u).slice(0, 6);
    h += `<h3>Most restless regions</h3>` + hot.map(o => `<div class="row" data-act="goRegion" data-r="${o.r}"><div class="grow">${esc(M.regions[o.r].n)}<small>Unrest ${Math.round(o.u)}</small>${bar(o.u, 0, 100)}</div></div>`).join('');
    return h;
  },
  p_diplomacy() {
    const P = G.player, d = G.dip;
    let h = `<div class="row"><div class="grow"><b>World tension ${Math.round(d.tension)}</b><small>High tension makes everyone quicker to fight.</small>${bar(d.tension, 0, 100)}</div></div>`;
    const wars = G.wars.filter(w => w.a === P || w.b === P);
    if (wars.length) h += `<h3>Your wars</h3>`;
    for (const w of wars) {
      const e = w.a === P ? w.b : w.a; const ws = Math.round(wsFor(w, P) || 0);
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow">${flag(e)} <b>${esc(cname(e))}</b><small>War score ${ws > 0 ? '+' : ''}${ws} · you hold ${pct(occupiedShareOf(w, e) || 0)} of their land · they hold ${pct(occupiedShareOf(w, P) || 0)} of yours · exhaustion you ${Math.round(G.cs[P].exh)}, them ${Math.round(G.cs[e].exh)}</small></div>
        <div class="btns" style="width:100%;margin:2px 0 0"><button class="pri" data-act="peace" data-c="${e}">Negotiate peace</button></div></div>`;
    }
    // my claims
    const cls = d.claims.filter(x => x.c === P);
    if (cls.length) h += `<h3>Your claims</h3>`;
    for (const cl of cls) {
      const done = cl.step >= LADDER.length; const L = LADDER[Math.min(cl.step, LADDER.length - 1)];
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(M.regions[cl.region].n)}</b> <span class="muted">${esc(cname(cl.t))}</span><small>${done ? 'Reason for war ready' : `Step ${cl.step + 1} of 5: ${L.n}`}</small>${done ? '' : `<div class="meter"><i style="width:${pct(cl.prog)}"></i></div>`}</div>
        <div class="btns" style="width:100%;margin:2px 0 0">${done ? '' : `<button data-act="rush" data-id="${cl.id}" class="${cl.rush ? 'pri' : ''}">${cl.rush ? 'Rushing' : 'Rush'}</button>`}${cl.step >= 3 ? (() => { const ro = Ops.find(o => o.k === 'refer' && o.cl === cl.id); return `<button data-act="referendum" data-id="${cl.id}" ${ro ? 'disabled' : ''}>${ro ? `Referendum in ${Ops.left(ro)} days` : 'Hold referendum (30 days)'}</button>`; })() : ''}<button data-act="dropClaim" data-id="${cl.id}">Drop</button></div></div>`;
    }
    const against = d.claims.filter(x => x.t === P);
    for (const cl of against) { const cc = Ops.cool('counter:' + cl.id); h += `<div class="row"><div class="grow">${esc(cname(cl.c))} presses a claim on ${esc(M.regions[cl.region].n)}<small>Step ${Math.min(5, cl.step + 1)} of 5${cc ? ` · rights granted, can act again in ${cc} days` : ''}</small></div><button data-act="counter" data-id="${cl.id}" ${cc ? 'disabled' : ''}>Grant minority rights</button></div>`; }
    // blocs
    h += `<h3>Blocs and alliances</h3>`;
    const myBlocs = d.blocs.filter(b => b.members.includes(P));
    for (const B of d.blocs) {
      const mine = B.members.includes(P);
      const ask = Ops.find(o => o.k === 'askJoin' && o.c === P && o.b === B.id);
      h += `<div class="row"><div class="grow"><b>${esc(B.name)}</b> <span class="muted">${B.kind === 'union' ? 'economic union' : 'defence pact'}</span><small>${B.members.map(cname).map(esc).join(', ')}</small></div>${mine ? `<button data-act="leaveBloc" data-id="${B.id}">Leave</button>` : `<button data-act="joinBloc" data-id="${B.id}" ${ask ? 'disabled' : ''}>${ask ? `Answer in ${Ops.left(ask)} days` : 'Ask to join'}</button>`}</div>`;
    }
    if (!myBlocs.length) h += `<div class="btns"><button data-act="newBloc" data-k="defence">Found a defence pact</button><button data-act="newBloc" data-k="union">Found an economic union</button></div>`;
    const al = d.allies.filter(x => x[0] === P || x[1] === P).map(x => x[0] === P ? x[1] : x[0]);
    if (al.length) h += `<div class="row"><div class="grow">Allies: ${al.map(cname).map(esc).join(', ')}</div></div>`;
    // espionage and mystery
    const m = d.mystery;
    const pr = Ops.find(o => o.k === 'spy' && o.c === P && o.a === 'probe');
    h += `<h3>Espionage · ${Pol.agents(P)} agents</h3><div class="row"><div class="grow">The 2025 sabotage<small>${m.revealed ? `Solved: ${esc(cname(m.culprit))} was behind it.` : `Our investigation ${Math.min(100, Math.round(m.prog[P] || 0))}%${pr ? ` · next findings in ${Ops.left(pr)} days` : ' · each round takes about a month'}`}</small>${m.revealed ? '' : `<div class="meter"><i style="width:${Math.min(100, Math.round(m.prog[P] || 0))}%"></i></div>`}</div>${m.revealed ? '' : `<button data-act="probe" ${pr ? 'disabled' : ''}>${pr ? 'Working' : 'Investigate'}</button>`}</div>`;
    // countries
    const nbs = new Set(Pol.neighbours(P));
    const rows = M.countries.map((c, ci) => ci).filter(ci => ci !== P && M.playable.some(x => G.ctrl[x] === ci));
    rows.sort((a, b) => (atWar(P, b) - atWar(P, a)) || (nbs.has(b) - nbs.has(a)) || Pol.rel(P, a) - Pol.rel(P, b));
    h += `<h3>Countries</h3>`;
    for (const ci of rows) {
      const war = atWar(P, ci), r = Pol.rel(P, ci);
      const tags = [war ? '<span class="tag war">At war</span>' : '', Pol.allied(P, ci) ? '<span class="tag">Ally</span>' : '', d.sanc.some(s => s[0] === P && s[1] === ci) ? '<span class="tag">Sanctioned</span>' : ''].join('');
      h += `<div class="row" data-act="country" data-c="${ci}">${flag(ci)}<div class="grow"><b>${esc(M.countries[ci].n)}</b> ${tags}<small>${nbs.has(ci) ? 'Neighbour · ' : ''}relations ${sgn(r)} · ${esc(FAM[Pol.fam(ci)] || '')} government</small></div><span class="tag">Open</span></div>`;
    }
    return h;
  },
});

/* ---------------------------------------------------------------- country dialog */
// flash = { t: text, k: 'good' | 'bad' | 'info' } shows the result of the last action at the top
function countryDialog(c, flash) {
  const P = G.player, d = G.dip, r = Pol.rel(P, c), p = G.pol[c], e = G.ec[c], so = G.so[c];
  const war = atWar(P, c);
  const spy = d.spy[P]; spy.as = spy.as || {};
  const net = Math.round(spy.net[c] || 0), assigned = spy.as[c] || 0;
  const intel = (G.intel && G.intel[c] > G.day);
  const kr = Pol.kinRegions(P, c);
  const sanc = d.sanc.some(s => s[0] === P && s[1] === c), theySanc = d.sanc.some(s => s[0] === c && s[1] === P);
  const brig = G.units.filter(u => u.c === c).length;
  const ops = Ops.mine(o => o.t === c && o.k !== 'retort');
  const imp = d.improve.find(x => x.a === P && x.b === c);
  const envoy = ops.find(o => o.k === 'envoy'), sancOp = ops.find(o => o.k === 'sanc'), spyOp = ops.find(o => o.k === 'spy');
  const guar = d.guar.some(x => x[0] === P && x[1] === c), aid = d.aid.find(x => x.f === P && x.t === c);
  const recog = d.recog.some(x => x[0] === P && x[1] === c);
  const nap = Pol.nap(P, c), ally = Pol.allied(P, c), trade = d.trade.some(x => (x[0] === P && x[1] === c) || (x[0] === c && x[1] === P));
  const ins = Ops.cool('insult:' + c);
  const opt = (a, label, sub, o = {}) => `<button class="opt ${o.cls || ''}" data-a="${a}" ${o.data || ''} ${o.off ? 'disabled' : ''}><b>${label}</b><span>${sub}</span>${o.meter != null ? `<span class="meter"><i style="width:${pct(o.meter)}"></i></span>` : ''}</button>`;
  const ties = [war ? '<span class="tag war">At war</span>' : '', ally ? '<span class="tag">Ally</span>' : '', nap ? `<span class="tag">Pact to ${dateOf(nap[2]).getUTCFullYear()}</span>` : '', trade ? '<span class="tag">Trade deal</span>' : '', guar ? '<span class="tag">You guarantee them</span>' : '', aid ? '<span class="tag">You send aid</span>' : '', sanc ? '<span class="tag">You sanction them</span>' : '', theySanc ? '<span class="tag">They sanction you</span>' : '', recog ? '<span class="tag">Recognised</span>' : ''].join(' ');
  const relCol = r >= 30 ? 'var(--good)' : r <= -30 ? 'var(--bad)' : 'var(--ink)';
  let h = `<h2>${flag(c)} ${esc(M.countries[c].n)}</h2>
    <p class="muted" style="font-size:13px;margin-bottom:6px">${esc(p.leader.t)}: ${esc(p.leader.n)} · ${FAM[Pol.fam(c)]} · ${{ dem: 'democracy', hyb: 'hybrid regime', aut: 'authoritarian' }[p.gov]} · GDP ${money(e.gdp)} · ${brig} brigades · stability ${Math.round(so.stab)}</p>
    <div class="relbox"><div><span class="muted">Relations</span> <b style="color:${relCol}">${sgn(r)}</b></div>${bar(r)}<div class="tags">${ties}</div></div>`;
  if (flash) h += `<div class="flash ${flash.k || 'info'}">${esc(flash.t)}</div>`;
  if (intel) h += `<div class="row"><div class="grow">Intelligence<small>${esc(Pol.intentOf(c))}</small></div></div>`;
  const under = ops.filter(o => o.k !== 'spy');
  if (under.length || imp) {
    h += `<h3 class="dh">Under way</h3>`;
    for (const o of under) h += `<div class="row"><div class="grow">${esc(Ops.label(o))}<small>${Ops.left(o)} days left</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`;
    if (imp) h += `<div class="row"><div class="grow">Diplomats improving relations<small>${imp.left} of 6 months left, +2 a month</small><div class="meter"><i style="width:${pct(1 - imp.left / 6)}"></i></div></div></div>`;
  }
  if (!war) {
    h += `<h3 class="dh">Diplomacy</h3>`;
    h += imp ? '' : opt('improve', 'Improve relations', '+2 a month for six months, for a small cost.');
    if (envoy) h += '';
    else for (const k of ['trade', 'nap', 'alliance']) {
      const have = k === 'trade' ? trade : k === 'nap' ? nap : ally;
      const a = Pol.wouldAccept(P, c, k);
      const name = { trade: 'Propose a trade agreement', nap: 'Propose a non-aggression pact', alliance: 'Propose an alliance' }[k];
      if (have) continue;
      h += opt(k, name, `An envoy takes about ${DEAL[k][1]} days. ${a.ok ? 'They would likely accept.' : 'They would refuse now: ' + esc(a.why) + '.'}`);
    }
    if (!envoy) for (const B of d.blocs.filter(b => b.members.includes(P) && !b.members.includes(c))) { const a = Pol.wouldAccept(P, c, 'join'); h += opt('invite', `Invite them to ${esc(B.name)}`, `An envoy takes about two weeks. ${a.ok ? 'They would likely accept.' : esc(a.why) + '.'}`, { data: `data-b="${B.id}"` }); }
    h += guar ? opt('guarantee', 'Withdraw your guarantee', 'Relations −15. You no longer have to defend them.') : opt('guarantee', 'Guarantee their independence', 'Relations +10. If they are attacked, you will be asked to join the war.');
    h += aid ? opt('aid', `Stop aid (${money(aid.amt)} a year)`, 'Relations −10.') : opt('aid', 'Send aid', `${money(G.ec[P].gdp * 0.001)} a year. Relations +8 now and they stay grateful.`);
    if (M.countries[c].dyn || ['ABK', 'SOS', 'PMR', 'CYN', 'KOS'].includes(M.countries[c].a3)) h += recog ? opt('recog', 'Recognised', 'You recognise their independence.', { off: true }) : opt('recog', 'Recognise their independence', 'They love it (+30). The country they broke from does not (−30).');
    if (M.countries[P].a3 === 'TUR') h += d.straits.includes(c) ? opt('straits', 'Reopen the straits to them', 'Their ships may pass again. Relations +10.') : opt('straits', 'Close the Bosporus and Dardanelles to them', 'Hurts Black Sea trade. Relations −30, tension +3.');
    h += `<h3 class="dh">Pressure</h3>`;
    h += sancOp ? '' : sanc ? opt('sanction', 'Lift sanctions', 'Relations +5. Trade resumes.') : opt('sanction', 'Impose sanctions', 'Takes effect in about three weeks. Relations −20 in all, cuts their trade. They may answer in kind.');
    h += ins ? opt('insult', 'Insult and provoke', `You did this recently. You can do it again in ${ins} days.`, { off: true }) : opt('insult', 'Insult and provoke', 'Relations −25, world tension +3, nationalists approve. Expect an answer.');
    for (const k of kr.slice(0, 3)) { const has = d.claims.some(x => x.c === P && x.region === k.r); h += opt('claim', `${esc(M.regions[k.r].n)}: ${Math.round(k.share)}% ${esc(culName(natCul(P)))}`, has ? 'You press this claim: see Diplomacy.' : 'Start the "protect our people" ladder for this region. Five steps over months.', { data: `data-r="${k.r}"`, off: has }); }
    const adj = new Set(); for (const hh of M.playable) if (G.owner[hh] === c) for (let q = 0; q < 6; q++) { const j = M.nb[hh * 6 + q]; if (j >= 0 && G.ctrl[j] === P) adj.add(M.region[hh]); }
    for (const rr of [...adj].filter(x => !kr.some(k => k.r === x)).slice(0, 2)) { const has = d.claims.some(x => x.c === P && x.region === rr); h += opt('hclaim', `Historical claim on ${esc(M.regions[rr].n)}`, has ? 'You press this claim: see Diplomacy.' : 'No kin there: the ladder runs half as fast and looks worse.', { data: `data-r="${rr}"`, off: has }); }
    const cb = Pol.hasCB(P, c);
    h += opt('war', 'Declare war', cb ? 'You have a reason for war: the world will mostly accept it.' : 'No reason for war: relations with everyone fall sharply, sanctions likely, tension rises.', { cls: 'warn' });
  } else {
    const talks = ops.find(o => o.k === 'peace');
    h += talks ? '' : opt('peace', 'Negotiate peace', 'Talks take about a week. Fighting goes on meanwhile.', { cls: 'pri' });
  }
  // espionage
  const free = Pol.agents(P) - Object.values(spy.as).reduce((x, y) => x + y, 0);
  const rate = assigned * 1.5 * (1 - (G.dip.spy[c] ? G.dip.spy[c].ci : 0.3) * 0.5);
  h += `<h3 class="dh">Espionage</h3><div class="row"><div class="grow">Network ${net} of 100<small>${assigned} agent${assigned === 1 ? '' : 's'} here · ${free} free · ${assigned ? `grows about ${rate.toFixed(1)} a month` : 'assign agents to build a network'}</small><div class="meter"><i style="width:${net}%"></i></div></div><button data-a="spy-" ${assigned ? '' : 'disabled'}>−</button><button data-a="spy+" ${free > 0 ? '' : 'disabled'}>+1</button><button data-a="spy5" ${free > 0 ? '' : 'disabled'}>+5</button></div>`;
  if (spyOp) h += `<div class="row"><div class="grow"><b>${esc(SPY_ACTS[spyOp.a].n)}</b> under way<small>${Ops.left(spyOp)} days left · chance ${pct(spyOp.ch)} · risk of exposure ${pct(spyOp.risk)}</small><div class="meter"><i style="width:${pct(Ops.frac(spyOp))}"></i></div></div></div>`;
  else for (const k in SPY_ACTS) {
    const A = SPY_ACTS[k]; if (A.self) continue;
    const pl = Pol.spyPlan(P, c, k);
    h += opt('act', A.n, `${esc(A.d)} ${pl.ok ? `About ${SPY_DAYS[k]} days · chance ${pct(pl.ch)} · risk ${pct(pl.risk)} · ${money(pl.cost)}` : esc(pl.why)}.`, { data: `data-k="${k}"`, off: !pl.ok });
  }
  h += `<button class="opt" data-a="close"><b>Close</b></button>`;
  const bind = box => {
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a; let f = null;
      const r0 = Pol.rel(P, c);
      const relTxt = () => { const r1 = Pol.rel(P, c); return r1 !== r0 ? ` Relations ${sgn(r0)} → ${sgn(r1)}.` : ''; };
      if (a === 'close') { UI.closeDialog(); return; }
      if (a === 'improve') {
        if (d.improve.filter(x => x.a === P).length >= 3) f = { t: 'You already run three improvement efforts. Wait for one to finish.', k: 'info' };
        else { d.improve.push({ a: P, b: c, left: 6 }); f = { t: `Diplomats start work in ${cname(c)}: +2 a month for six months.`, k: 'good' }; }
      }
      if (a === 'trade' || a === 'nap' || a === 'alliance' || a === 'invite') {
        const deal = a === 'invite' ? 'join' : a; const days = DEAL[deal][1] * (0.8 + rnd() * 0.4);
        Ops.start({ k: 'envoy', c: P, t: c, deal, b: a === 'invite' ? +b.dataset.b : 0, days });
        f = { t: `Envoy sent to ${cname(c)} with ${DEAL[deal][0]}. Answer in about ${Math.round(days)} days.`, k: 'info' };
      }
      if (a === 'guarantee') {
        if (guar) { d.guar = d.guar.filter(x => !(x[0] === P && x[1] === c)); Pol.addRel(P, c, -15); f = { t: 'Guarantee withdrawn.' + relTxt(), k: 'bad' }; }
        else { d.guar.push([P, c]); Pol.addRel(P, c, 10); f = { t: `You guarantee ${cname(c)}'s independence.` + relTxt(), k: 'good' }; }
      }
      if (a === 'sanction') {
        if (sanc) { d.sanc = d.sanc.filter(s => !(s[0] === P && s[1] === c)); Pol.addRel(P, c, 5); f = { t: 'Sanctions lifted.' + relTxt(), k: 'good' }; }
        else { Pol.addRel(P, c, -5); Ops.start({ k: 'sanc', c: P, t: c, days: 18 + rnd() * 8 }); f = { t: `Sanctions announced. Lawyers draft them; they take effect in about three weeks.` + relTxt(), k: 'info' }; }
      }
      if (a === 'aid') {
        if (aid) { d.aid = d.aid.filter(x => x !== aid); Pol.addRel(P, c, -10); f = { t: 'Aid stopped.' + relTxt(), k: 'bad' }; }
        else { d.aid.push({ f: P, t: c, amt: G.ec[P].gdp * 0.001 }); Pol.addRel(P, c, 8); f = { t: `Aid to ${cname(c)} starts: ${money(G.ec[P].gdp * 0.001)} a year.` + relTxt(), k: 'good' }; }
        Pol.recompute();
      }
      if (a === 'insult') {
        Pol.addRel(P, c, -25); d.tension = Math.min(100, d.tension + 3); G.so[P].grp[5] += 4; Ops.setCool('insult:' + c, 90);
        Ops.start({ k: 'retort', c: P, t: c, why: 'insult', days: 2 + rnd() * 5 });
        f = { t: `Your foreign minister calls ${cname(c)}'s government a disgrace.` + relTxt() + ' They will answer within days.', k: 'bad' };
      }
      if (a === 'recog') {
        Pol.addRel(P, c, 30, 15); const par = M.countries[c].dyn ? M.countries[c].parent : cidx({ ABK: 'GEO', SOS: 'GEO', PMR: 'MDA', CYN: 'CYP', KOS: 'SRB' }[M.countries[c].a3]);
        if (par >= 0) Pol.addRel(P, par, -30, -15); d.recog.push([P, c]);
        f = { t: `You recognise ${cname(c)}.` + relTxt() + (par >= 0 ? ` ${cname(par)} is furious.` : ''), k: 'good' };
      }
      if (a === 'straits') {
        if (d.straits.includes(c)) { d.straits = d.straits.filter(x => x !== c); Pol.addRel(P, c, 10); f = { t: 'The straits are open to them again.' + relTxt(), k: 'good' }; }
        else { d.straits.push(c); Pol.addRel(P, c, -30); d.tension += 3; f = { t: `The Bosporus and Dardanelles are closed to ${cname(c)}'s ships.` + relTxt(), k: 'bad' }; }
      }
      if (a === 'war') { UI.closeDialog(); ACT.war({ c }); return; }
      if (a === 'peace') { UI.closeDialog(); ACT.peace({ c }); return; }
      if (a === 'claim' || a === 'hclaim') { const cl = Pol.startClaim(P, c, +b.dataset.r, a === 'hclaim'); f = cl ? { t: `Claim on ${M.regions[cl.region].n} started. Step 1, "${LADDER[0].n}", takes about ${LADDER[0].days} days. Follow it in Diplomacy.`, k: 'info' } : { t: 'You already press this claim.', k: 'info' }; }
      if (a === 'spy+' || a === 'spy-' || a === 'spy5') { Pol.spyAssign(P, c, assigned + (a === 'spy+' ? 1 : a === 'spy5' ? Math.min(5, free) : -1)); f = { t: `${spy.as[c]} agent${spy.as[c] === 1 ? '' : 's'} now work${spy.as[c] === 1 ? 's' : ''} in ${cname(c)}. The network grows every month.`, k: 'info' }; }
      if (a === 'act') {
        const k = b.dataset.k; let arg;
        if (k === 'vote') arg = G.pol[c].parties.findIndex(x => !x.g);
        if (k === 'sabotage' || k === 'rebels') { const own = M.playable.filter(hh => G.owner[hh] === c); const best = k === 'rebels' ? own.sort((x, y) => G.unrest[y] - G.unrest[x])[0] : own.sort((x, y) => M.out[y] - M.out[x])[0]; arg = M.region[best]; }
        const res = Pol.spyStart(P, c, k, arg);
        f = res.ok ? { t: `${SPY_ACTS[k].n} started${arg != null && (k === 'sabotage' || k === 'rebels') ? ' in ' + M.regions[arg].n : ''}. About ${Math.round(Ops.left(res.op))} days; chance ${pct(res.ch)}, risk of exposure ${pct(res.risk)}.`, k: 'info' } : { t: res.why, k: 'info' };
      }
      if (f) Snd.play(f.k === 'good' ? 'good' : f.k === 'bad' ? 'bad' : 'start');
      dirtyMap = true; UI.render(); updateTop();
      countryDialog(c, f);
    });
  };
  bind.keep = true;
  UI.dialog(h, bind);
}

/* ---------------------------------------------------------------- actions for the new panels */
Object.assign(ACT, {
  print() { const e = G.ec[G.player]; e.print = !e.print; UI.notify(e.print ? 'The central bank prints money: bills get paid, inflation will rise' : 'Money printing stopped', e.print ? 'bad' : 'good'); UI.render(); },
  merc() {
    const P = G.player, e = G.ec[P];
    if (yearNow() !== e.mercYear) { e.mercYear = yearNow(); e.mercN = 0; }
    if ((e.mercN || 0) >= 3) { UI.notify('You can hire at most 3 mercenary brigades a year', 'info'); return; }
    e.debt += e.upk * 1.5; e.merc++; e.mercN = (e.mercN || 0) + 1;
    const days = 18 + rnd() * 8; Ops.start({ k: 'merc', c: P, days });
    UI.notify(`Contract signed: a mercenary brigade arrives in about ${Math.round(days)} days`, 'good'); UI.render();
  },
  plan(d) { const e = G.ec[G.player]; const cur = e.plans.map(p => p.t); const k = d.k; const on = cur.includes(k); Econ.setPlans(G.player, on ? cur.filter(x => x !== k) : cur.concat([k]).slice(0, 5)); UI.notify(on ? `${PLANS[k].n} dropped from the national plan` : `${PLANS[k].n} added: its bonus builds up over two years`, on ? 'bad' : 'good'); UI.render(); },
  prog(d) { const p = Econ.startProg(G.player, d.t, d.s, d.a !== undefined ? +d.a : undefined); UI.notify(p ? `${PROG[d.t].n} programme started: ${money(p.cost)} a year for ${p.total} months` : 'Nothing to invest in there', p ? 'good' : 'info'); UI.render(); },
  proj(d) {
    const P = G.player, k = d.k, h = +d.h;
    if (Ops.find(o => o.k === 'proj' && o.h === h && o.p === k)) return;
    const cost = Econ.projectCost(P, k); G.ec[P].debt += cost;
    Ops.start({ k: 'proj', c: P, p: k, h, days: PROJ_DAYS[k] });
    UI.notify(`${PROJECTS[k].n} at ${nearPlaceName(h)}: work starts, ${PROJ_DAYS[k]} days, ${money(cost)}`, 'good', h); dirtyMap = true; UI.render();
  },
  tech(d) { const e = G.ec[G.player]; if (e.research !== d.id) { e.rpBank = (e.rpBank || 0) + e.rp * 0.5; e.rp = 0; } e.research = d.id; UI.notify(`Researching ${TECHI[d.id].n}`, 'info'); UI.render(); },
  autores() { G.autoResearch = !G.autoResearch; UI.render(); },
  campaign(d) { const P = G.player, e = G.ec[P], p = G.pol[P]; if (p.campaign && p.campaign.left > 0) return; e.debt += e.gdp * 0.0005; p.campaign = { p: +d.i, left: 6 }; UI.notify(`Campaign for ${p.parties[+d.i].n}: six months, ${money(e.gdp * 0.0005)}`, 'good'); UI.render(); },
  media() { if (Ops.cool('media')) return; const p = G.pol[G.player]; for (const x of p.parties) x.s += x.g ? 1.5 : -1; Pol.normalise(G.player); p.legit -= 6; G.so[G.player].grp[6] -= 6; Ops.setCool('media', 120); UI.notify('Editors are told to back the government: governing parties +1.5 points, legitimacy −6', 'bad'); UI.render(); },
  rig() { const p = G.pol[G.player]; p.rigNext = true; UI.notify('Officials will rig the next election. If it leaks, protests follow.', 'bad'); UI.render(); },
  law(d) {
    const P = G.player, to = +d.i; const ok = Soc.canChangeLaw(P, to); if (!ok.ok) { UI.notify(ok.why, 'info'); return; }
    if (Ops.find(o => o.k === 'law' && o.c === P)) return;
    const gov = G.pol[P].gov, days = G.so[P].ohal ? 4 : to < G.so[P].law ? 10 : gov === 'dem' ? 30 : gov === 'hyb' ? 14 : 7;
    Ops.start({ k: 'law', c: P, to, days });
    UI.notify(`${LAWS[to].n} goes to a vote in ${days} days`, 'info'); UI.render();
  },
  ohal() { const so = G.so[G.player]; const on = !so.ohal; Soc.setOhal(G.player, on); UI.notify(on ? 'State of emergency declared for six months' : 'State of emergency ended', on ? 'bad' : 'good'); UI.render(); },
  mobilise() { const m = Soc.mobilise(G.player); UI.notify(m || 'Reserves are being called up: brigades will be ready in about a month', m ? 'info' : 'good'); UI.render(); },
  goRegion(d) { const r = +d.r; const h = M.playable.find(x => M.region[x] === r); if (h !== undefined) { centerOn(h, Math.max(View.s, 0.9 * View.dpr)); R.selHex = h; dirtyMap = true; showHex(h); } },
  country(d) { countryDialog(+d.c); },
  rush(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (cl) { cl.rush = !cl.rush; UI.notify(cl.rush ? 'Rushing: the ladder climbs twice as fast, but everyone notices' : 'Back to a normal pace', 'info'); } UI.render(); },
  referendum(d) {
    const cl = G.dip.claims.find(x => x.id === +d.id); if (!cl || Ops.find(o => o.k === 'refer' && o.cl === cl.id)) return;
    Ops.start({ k: 'refer', c: G.player, t: cl.t, cl: cl.id, days: 30 });
    UI.notify(`A referendum in ${M.regions[cl.region].n} is organised for 30 days from now`, 'info'); UI.render();
  },
  dropClaim(d) { G.dip.claims = G.dip.claims.filter(x => x.id !== +d.id); UI.notify('Claim dropped', 'info'); UI.render(); },
  counter(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (cl && !Ops.cool('counter:' + cl.id)) { Pol.counterClaim(G.player, cl); Ops.setCool('counter:' + cl.id, 180); UI.notify('Minority rights granted: their claim slips back a step', 'good'); } UI.render(); },
  probe() { const r = Pol.spyStart(G.player, G.player, 'probe'); UI.notify(r.ok ? `Investigators get to work: findings in about ${Ops.left(r.op)} days` : r.why, 'info'); UI.render(); },
  joinBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); if (!B || Ops.find(o => o.k === 'askJoin' && o.b === B.id)) return; const days = 12 + rnd() * 6; Ops.start({ k: 'askJoin', c: G.player, b: B.id, days }); UI.notify(`Members of ${B.name} will decide in about ${Math.round(days)} days`, 'info'); UI.render(); },
  leaveBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); B.members = B.members.filter(m => m !== G.player); for (const m of B.members) Pol.addRel(G.player, m, -10); UI.notify(`You left ${B.name}. Its members are offended.`, 'bad'); UI.render(); },
  newBloc(d) { const id = G.dip.blocs.reduce((m, b) => Math.max(m, b.id), 0) + 1; const cap = hexName(M.countries[G.player].cap); G.dip.blocs.push({ id, name: `${cap} ${d.k === 'union' ? 'Economic Union' : 'Pact'}`, kind: d.k, members: [G.player] }); UI.notify('Bloc founded: invite members from their country page', 'good'); UI.render(); },
});

/* ---------------------------------------------------------------- sliders */
document.addEventListener('input', ev => {
  const el = ev.target; if (!el.dataset || !el.dataset.slider || !G) return;
  const e = G.ec[G.player]; const v = +el.value;
  const key = { b_tax: 'tax', b_mil: 'mil', b_wel: 'wel', b_edu: 'edu', b_infra: 'infra', b_intel: 'intel' }[el.dataset.slider];
  e[key] = v; const lab = document.getElementById(el.id + '_v'); if (lab) lab.textContent = v.toFixed(1) + '%';
});

/* ---------------------------------------------------------------- country picker on the start screen */
function setupPicker(onPick) {
  const box = document.getElementById('picker');
  const list = M.countries.map((c, i) => ({ i, c })).filter(x => x.c.hexes > 0 && G_DUMMY_OK(x.i)).sort((a, b) => (b.c.w.gdp - a.c.w.gdp));
  let sel = -1;
  const draw = (q) => {
    const s = (q || '').toLowerCase();
    box.innerHTML = list.filter(x => !s || x.c.n.toLowerCase().includes(s)).map(x => `<button class="pk ${x.i === sel ? 'on' : ''}" data-i="${x.i}"><span class="flag" style="background:${esc(x.c.col)}"></span><b>${esc(x.c.n)}</b><small>${money(x.c.w.gdp)} · ${fmt(x.c.pop)} people</small></button>`).join('');
    box.querySelectorAll('.pk').forEach(b => b.onclick = () => { sel = +b.dataset.i; onPick(sel); draw(document.getElementById('pq').value); });
  };
  document.getElementById('pq').oninput = ev => draw(ev.target.value);
  draw('');
}
function G_DUMMY_OK(i) { const a3 = M.countries[i].a3; return !['MCO', 'SMR', 'LIE', 'AND'].includes(a3) || true; }
