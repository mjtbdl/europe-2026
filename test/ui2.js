/* Europe 2026 — interface for economy, politics, society, diplomacy, espionage; country picker */
'use strict';

const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
// a high value is good news (green) unless bad is set: tension and unrest turn red as they rise
function bar(v, min = -100, max = 100, bad = false) { const p = (v - min) / (max - min); const col = bad ? (p >= 0.6 ? '#d9480f' : p >= 0.35 ? '#d8a13a' : '#2f9e44') : v >= 0 ? '#2f9e44' : '#d9480f'; return `<div class="meter"><i style="width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%;background:${col}"></i></div>`; }
function sliderRow(id, label, val, min, max, step, hint) {
  return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${label}</b> <span class="muted" id="${id}_v">${val.toFixed(1)}%</span><small>${hint || ''}</small></div>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="width:100%;accent-color:var(--acc)" data-slider="${id}"></div>`;
}
function selArea() { const h = R.selHex >= 0 ? R.selHex : M.countries[G.player].cap; return h; }

Object.assign(UI, {
  p_economy() {
    const P = G.player, e = G.ec[P], L = e.last || {};
    let h = `<h3>Overview</h3><div class="row"><div class="grow"><b>GDP ${money(e.gdp)}</b><small>Output ${Math.abs(e.growth || 0).toFixed(1)}% ${(e.growth || 0) < 0 ? 'lower' : 'higher'} than a year ago · trend ${(e.trend ?? e.growth ?? 0).toFixed(1)}% a year · inflation ${e.infl.toFixed(1)}% · ${Econ.debtText(P)} · rating ${e.rating}</small></div></div>
      <div class="row"><div class="grow">Budget ${(L.balance || 0) >= 0 ? 'surplus' : 'deficit'} ${money(Math.abs(L.balance || 0))} a year (${Math.abs((L.balance || 0) / e.gdp * 100).toFixed(1)}% of GDP)<small>Revenue ${money(L.revenue || 0)} · spending ${money(L.spend || 0)} · interest ${money(L.interest || 0)} at ${(L.rate || e.rate).toFixed(1)}%${L.aid ? ' · aid received ' + money(L.aid) : ''}${L.aidOut ? ' · aid paid ' + money(L.aidOut) : ''}</small></div></div>
      <div class="row"><div class="grow">Army upkeep ${money(L.upkeepNeed || 0)} a year, military budget ${money(L.milSpend || 0)}<small>Equipment level ${Math.round(e.equip * 100)}%. Below 100% your brigades fight worse.</small></div></div>`;
    h += `<h3>Budget</h3>` +
      sliderRow('b_tax', 'Taxes', e.tax, Math.max(10, e.tax0 - 10), e.tax0 + 10, 0.5, 'Higher taxes slow growth and anger business') +
      sliderRow('b_mil', 'Military', e.mil, 0.3, Math.max(10, e.mil0 * 2), 0.1, 'Pays brigade upkeep and equipment') +
      sliderRow('b_wel', 'Welfare', e.wel, 3, e.wel0 + 10, 0.5, `Each point: workers 4. Below ${e.wel0.toFixed(1)}% the first 3 points cost 0.5 stability each, the next 5 cost 1, every further point 1.5. Above it +0.4 each`) +
      sliderRow('b_edu', 'Education', e.edu, 2, 8, 0.1, 'Research speed and urban professionals') +
      sliderRow('b_infra', 'Infrastructure', e.infra, 0.5, 6, 0.1, 'Growth') +
      sliderRow('b_intel', 'Intelligence', e.intel, 0, 1, 0.05, `Spies: ${Pol.agents(P)} agents`);
    const mop = Ops.mine(o => o.k === 'merc'), mfull = yearNow() === e.mercYear && (e.mercN || 0) >= 3 ? `Three mercenary brigades were hired this year. The next in ${yearNow() + 1}` : '';
    h += `<div class="btns"><button data-act="print" class="${e.print ? 'pri' : ''}">${e.print ? 'Printing money: stop' : 'Print money'}</button><button data-act="merc" ${no(mfull)}>Hire mercenaries (${money(e.upk * 1.5)}, 3 weeks)</button></div>${mfull ? `<div class="muted" style="font-size:12px">${mfull}.</div>` : ''}${mop.map(o => `<div class="row"><div class="grow">Mercenary brigade on its way<small>Arrives in ${Ops.left(o)} days</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`).join('')}
      <div class="muted" style="font-size:12px">Printing money pays bills now but drives inflation. Mercenaries cost money instead of manpower and anger democracies.</div>`;
    // trade
    h += `<h3>Trade</h3><div class="row"><div class="grow">Energy ${e.eBal >= 0 ? 'surplus' : 'shortfall'} ${Math.abs(e.eBal).toFixed(0)} units · food ${e.fBal >= 0 ? 'surplus' : 'shortfall'} ${Math.abs(e.fBal).toFixed(1)} units<small>World energy price ${Math.round(G.world.ePrice * 100)}% of normal, world food price ${Math.round(G.world.fPrice * 100)}%. Net trade ${money(e.trade)} a year.${e.sanctioned > 0 ? ' Sanctions cut your trade by ' + Math.round(e.sanctioned * 60) + '%.' : ''}</small></div></div>`;
    // national plans
    h += `<h3>National plan · ${e.plans.length} of 5 priorities</h3><div class="muted" style="font-size:12px;margin-bottom:5px">Bonuses grow over two years. Dropping a priority early costs stability and angers the groups it helped.</div>`;
    const full = e.plans.length >= 5 ? 'All five places are taken: drop one first' : '';
    for (const k in PLANS) {
      const on = e.plans.some(p => p.t === k); const ramp = on ? Math.round(planRamp(P, k) * 100) : 0;
      h += `<div class="row"><div class="grow"><b>${PLANS[k].n}</b>${on ? ` <span class="tag">${ramp}%</span>` : ''}<small>${PLANS[k].d}. Downside: ${PLANS[k].down}.</small>${!on && full ? `<small class="bad">${full}</small>` : ''}</div><button data-act="plan" data-k="${k}" class="${on ? 'pri' : ''}" ${on ? '' : no(full)}>${on ? 'Drop' : 'Add'}</button></div>`;
    }
    // programmes
    const sh = selArea(); const reg = M.region[sh], dis = M.district[sh];
    const ownSel = G.owner[sh] === P;
    h += `<h3>Investment programmes</h3><div class="muted" style="font-size:12px;margin-bottom:5px">Each hex gains by how well it fits. Tap a hex on the map first to target its region or district (now: ${esc(ownSel ? M.regions[reg].n : 'your capital region')}).</div>`;
    for (const t in PROG) {
      const can = [['national', 'National'], ...(ownSel ? [['region', 'Region', reg], ['district', 'District', dis]] : [])].map(([s, n, a]) => ({ s, n, a, r: Econ.canProg(P, t, s, a) }));
      const why = [...new Set(can.filter(x => !x.r.ok).map(x => x.r.why))].join(' · ');
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${PROG[t].n}</b>${why ? `<small>${esc(why)}</small>` : ''}</div><div class="btns" style="margin:0">${can.map(x => `<button data-act="prog" data-t="${t}" data-s="${x.s}" ${x.a !== undefined ? `data-a="${x.a}"` : ''} ${x.r.ok ? '' : no(x.r.why)}>${x.n}</button>`).join('')}</div></div>`;
    }
    const act = e.progs.filter(p => p.left > 0);
    for (const p of act) h += `<div class="row"><div class="grow">${PROG[p.type].n} · ${p.scope === 'national' ? 'national' : esc(p.scope === 'region' ? M.regions[p.area].n : M.districts[p.area].n)}<small>${p.left} months left · ${money(p.cost)} a year</small><div class="meter"><i style="width:${pct(1 - p.left / p.total)}"></i></div></div></div>`;
    const pops = Ops.mine(o => o.k === 'proj');
    if (ownSel && R.selHex >= 0) {
      h += `<h3>Projects in ${esc(nearPlaceName(sh))}</h3>` + Object.entries(PROJECTS).map(([k, p]) => { const busy = pops.find(o => o.h === sh && o.p === k), can = Econ.canProject(P, k, sh);
        return `<div class="row"><div class="grow"><b>${p.n}</b><small>${esc(Econ.projText(P, k, sh))} · ${money(Econ.projectCost(P, k))} · ${PROJ_DAYS[k]} days to build${busy || can.ok || can.why === 'Built' ? '' : ' · ' + esc(can.why)}</small></div><button data-act="proj" data-k="${k}" data-h="${sh}" ${can.ok ? '' : no(busy ? 'Ready in ' + Ops.left(busy) + ' days' : can.why)}>${busy ? Ops.left(busy) + ' days' : can.why === 'Built' ? 'Built' : 'Build'}</button></div>`; }).join('');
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
      h += `<div class="row"><div class="grow">${t.n}<small>${t.d ? t.d + ' · ' : ''}${t.tree === 'mil' ? 'Military' : 'Economy'} · ${t.cost} points${t.doc ? ' · choose one doctrine' : ''}</small></div>${done ? '<span class="tag">Done</span>' : `<button data-act="tech" data-id="${t.id}" class="${e.research === t.id ? 'pri' : ''}">${e.research === t.id ? 'Researching' : 'Research'}</button>`}</div>`;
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
      h += `<div class="row"><div class="grow">${esc(x.n)} <span class="muted">${FAM[x.f]}</span>${x.g ? ' <span class="tag">in government</span>' : ''}<small>${x.s.toFixed(1)}%${camp && camp.p === i ? ` · our campaign: ${camp.left} months left` : ''}</small><div class="meter"><i style="width:${x.s}%;background:${x.g ? 'var(--acc)' : '#888'}"></i></div></div>${p.gov !== 'aut' ? `<button data-act="campaign" data-i="${i}" ${camp ? no('One campaign at a time') : ''} class="${camp && camp.p === i ? 'pri' : ''}">${camp && camp.p === i ? 'Running' : 'Campaign'}</button>` : ''}</div>`;
    }
    const mcool = Ops.cool('media');
    if (p.gov !== 'aut') h += `<div class="btns"><button data-act="media" ${mcool ? no(`wait ${mcool} days`) : ''}>${mcool ? `Media pressed: wait ${mcool} days` : 'Pressure the media'}</button>${p.gov !== 'dem' || so.ohal ? `<button data-act="rig" ${p.rigNext ? no('Next election will be rigged') : ''}>${p.rigNext ? 'Next election will be rigged' : 'Rig the next election'}</button>` : ''}</div><div class="muted" style="font-size:12px">A campaign costs money and helps one party for six months. Media pressure and rigging work better but cost legitimacy, and can spark protests.</div>`;
    h += `<h3>Stability ${Math.round(so.stab)} · war support ${Math.round(so.warSup)} · nationalism ${Math.round(so.nation)}</h3>${bar(so.stab, 0, 100)}<div class="muted" style="font-size:12px">It moves toward ${Math.round(Math.max(0, Math.min(100, Soc.stabParts(P).reduce((s, x) => s + x[1], 0))))}: ${Soc.stabParts(P).filter(x => Math.abs(x[1]) >= 0.5).map(x => `${x[0]} ${x[0] === 'Base' ? x[1] : sgn(Math.round(x[1]))}`).join(', ')}.</div>`;
    h += `<h3>Interest groups</h3>`;
    GROUPS.forEach((g, k) => { const m = Math.round((so.grpMod || [])[k] || 0); h += `<div class="row"><div class="grow">${g} <span class="muted">${sgn(Math.round(so.grp[k])).replace('+', '')}</span>${m ? `<small>${sgn(m)} from recent decisions, fading</small>` : ''}${bar(so.grp[k])}</div></div>`; });
    const lop = Ops.find(o => o.k === 'law' && o.c === P);
    const lawNo = LAWS.map((L, i) => { const ok = Soc.canChangeLaw(P, i); return so.law === i ? 'In force' : lop ? 'Parliament debates' : ok.ok ? '' : ok.why; });
    h += `<h3>Conscription · ${LAWS[so.law].n}</h3>`;
    if (lop) h += `<div class="row"><div class="grow">Parliament debates: ${LAWS[lop.to].n}<small>Vote in ${Ops.left(lop)} days. It can still fail if support drops.</small><div class="meter"><i style="width:${pct(Ops.frac(lop))}"></i></div></div></div>`;
    h += `<div class="btns">` + LAWS.map((L, i) => `<button data-act="law" data-i="${i}" class="${so.law === i ? 'pri' : ''}" ${no(lawNo[i])}>${L.n}</button>`).join('') + `</div><div class="muted" style="font-size:12px">A change goes to a vote: about a month in a democracy, two weeks otherwise, a few days under a state of emergency.${LAWS.map((L, i) => `<br>${L.n}: ${i === so.law ? 'In force' : Soc.lawText(P, i) + (lawNo[i] && !lop ? `. <span class="bad">Not now: ${esc(lawNo[i])}</span>` : '')}`).join('')}</div>`;
    if (!lop && !so.ohal && lawNo.some((w, i) => w && i !== so.law)) h += `<div class="muted" style="font-size:12px">A state of emergency lets you change it anyway.</div>`;
    const mobNo = so.mobil > 0 ? `Reserves were called up. Possible again in ${so.mobil} ${so.mobil === 1 ? 'month' : 'months'}` : Soc.reserves(P) < 1 ? 'No trained reservists are left for a call-up' : '';
    h += `<div class="btns"><button data-act="ohal" class="${so.ohal ? 'pri' : 'warn'}">${so.ohal ? `End state of emergency (${so.ohal} months left)` : 'Declare a state of emergency'}</button><button data-act="mobilise" ${no(mobNo)}>Mobilise reserves</button></div><div class="muted" style="font-size:12px">${mobNo ? mobNo + '.' : `Calling up reserves: ${Soc.reserves(P)} infantry brigades on ${dateStr(G.day + 30)}. Stability −3, output −3% for a year.`}</div>
      <div class="muted" style="font-size:12px">A state of emergency suppresses unrest and allows any conscription law, but costs about 3% of GDP, halves tourism, angers urban professionals and business, and lowers legitimacy every month.</div>`;
    // unrest hotspots
    const byR = new Map(); for (const hh of M.playable) if (G.owner[hh] === P) { const r = M.region[hh]; const o = byR.get(r) || { s: 0, n: 0 }; o.s += G.unrest[hh]; o.n++; byR.set(r, o); }
    const hot = [...byR.entries()].map(([r, o]) => ({ r, u: o.s / o.n })).sort((a, b) => b.u - a.u).slice(0, 6);
    h += `<h3>Most restless regions</h3>` + hot.map(o => `<div class="row" data-act="goRegion" data-r="${o.r}"><div class="grow">${esc(M.regions[o.r].n)}<small>Unrest ${Math.round(o.u)}</small>${bar(o.u, 0, 100, true)}</div></div>`).join('');
    return h;
  },
  p_diplomacy() {
    const P = G.player, d = G.dip;
    let h = `<div class="row"><div class="grow"><b>World tension ${Math.round(d.tension)}</b><small>High tension makes everyone quicker to fight.</small>${bar(d.tension, 0, 100, true)}</div></div>`;
    const wars = G.wars.filter(w => w.a === P || w.b === P);
    if (wars.length) h += `<h3>Your wars</h3>${WillUI.on(P) ? WillUI.html(P) : ''}${Will.giveUp() ? `<div class="row"><div class="grow"><b class="bad">We have lost too much to go on</b><small>${esc(Will.giveUp())}</small></div><button class="warn" data-act="giveup">Give up</button></div>` : ''}`;
    for (const w of wars) {
      const e = w.a === P ? w.b : w.a; const ws = Math.round(wsFor(w, P) || 0);
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow">${flag(e)} <b>${esc(cname(e))}</b><small>War score ${ws > 0 ? '+' : ''}${ws} · you hold ${pct(occupiedShareOf(w, e) || 0)} of their land · they hold ${pct(occupiedShareOf(w, P) || 0)} of yours · ${WillUI.on(e) ? WillUI.brief(e) : `exhaustion you ${Math.round(G.cs[P].exh)}, them ${Math.round(G.cs[e].exh)}`}<br>Brigades destroyed: theirs ${(w.a === P ? w.kB : w.kA) || 0} · ours ${(w.a === P ? w.kA : w.kB) || 0}${(w.a === P ? w.hA : w.hB) ? ` (${w.a === P ? w.hA : w.hB} by hunger)` : ''}</small></div>
        <div class="btns" style="width:100%;margin:2px 0 0">${(t => `<button class="pri" data-act="peace" data-c="${e}" ${t ? no(`Answer in ${daysTxt(Ops.left(t))}`) : ''}>${t ? `Peace talks: Answer in ${daysTxt(Ops.left(t))}` : 'Negotiate peace'}</button>`)(Ops.find(o => o.k === 'peace' && o.c === P && o.t === e))}</div></div>`;
    }
    // my claims
    const cls = d.claims.filter(x => x.c === P);
    if (cls.length) h += `<h3>Your claims</h3>`;
    for (const cl of cls) {
      const done = cl.step >= LADDER.length; const L = LADDER[Math.min(cl.step, LADDER.length - 1)];
      const fork = cl.step === 4 && cl.path !== 'war'; const pend = Ops.find(o => (o.k === 'askvote' || o.k === 'vote2' || o.k === 'breakaway') && o.cl === cl.id);
      const vote = Math.round(claimVote(cl));
      const status = done ? `${cl.refused ? 'They refused a vote. ' : ''}Finished: a reason for war against ${cname(cl.t)}` : pend ? `${Ops.label(pend)}: ${Ops.left(pend)} days left` : fork ? `Autonomy push done. Choose the next step. A vote now: about ${vote}% for joining us` : `Step ${cl.step + 1} of 5: ${L.n}. Not a reason for war yet`;
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(claimName(cl))}</b> <span class="muted">${esc(cname(cl.t))} · ${SCOPE[claimScope(cl)].n}</span><small>${esc(status)}</small>${done || fork ? '' : `<div class="meter"><i style="width:${pct(cl.prog)}"></i></div>`}</div>
        <div class="btns" style="width:100%;margin:2px 0 0">${fork && !pend ? `<button class="pri" data-act="cvote" data-id="${cl.id}" title="">Demand a referendum</button><button data-act="cbreak" data-id="${cl.id}">Back a breakaway</button><button data-act="cwar" data-id="${cl.id}">Prepare to intervene</button>` : ''}${done || fork ? '' : `<button data-act="rush" data-id="${cl.id}" class="${cl.rush ? 'pri' : ''}">${cl.rush ? 'Rushing' : 'Rush'}</button>`}${cl.step >= 3 ? (() => { const ro = Ops.find(o => o.k === 'refer' && o.cl === cl.id); if (!ro && !claimHexes(cl).some(x => G.ctrl[x] === P)) return ''; return `<button data-act="referendum" data-id="${cl.id}" ${ro ? no(`Referendum in ${Ops.left(ro)} days`) : ''}>${ro ? `Referendum in ${Ops.left(ro)} days` : 'Hold a referendum in the land we hold (30 days)'}</button>`; })() : ''}<button data-act="dropClaim" data-id="${cl.id}">Drop</button></div></div>`;
    }
    const against = d.claims.filter(x => x.t === P);
    for (const cl of against) { const cc = Ops.cool('counter:' + cl.id); h += `<div class="row"><div class="grow">${esc(cname(cl.c))} presses a claim on ${esc(claimName(cl))}<small>Step ${Math.min(5, cl.step + 1)} of 5${cc ? ` · rights granted, can act again in ${cc} days` : ''}</small></div><button data-act="counter" data-id="${cl.id}" ${cc ? no(`can act again in ${cc} days`) : ''}>Grant minority rights</button></div>`; }
    // blocs
    h += `<h3>Blocs and alliances</h3>`;
    const myBlocs = d.blocs.filter(b => b.members.includes(P));
    for (const B of d.blocs) {
      const mine = B.members.includes(P);
      const ask = Ops.find(o => o.k === 'askJoin' && o.c === P && o.b === B.id);
      h += `<div class="row"><div class="grow"><b>${esc(B.name)}</b> <span class="muted">${B.kind === 'union' ? 'economic union' : 'defence pact'}</span><small>${B.members.map(cname).map(esc).join(', ')}</small></div>${mine ? `<button class="pri" data-act="inviteList" data-id="${B.id}">Invite</button><button data-act="leaveBloc" data-id="${B.id}">Leave</button>` : `<button data-act="joinBloc" data-id="${B.id}" ${ask ? no(`Answer in ${Ops.left(ask)} days`) : ''}>${ask ? `Answer in ${Ops.left(ask)} days` : 'Ask to join'}</button>`}</div>`;
    }
    { const nf = ['defence', 'union'].map(k => Pol.canFound(P, k)); h += `<div class="btns"><button data-act="newBloc" data-k="defence" ${no(nf[0])}>Found a defence pact</button><button data-act="newBloc" data-k="union" ${no(nf[1])}>Found an economic union</button></div>${nf.filter(Boolean).map(t => `<div class="muted" style="font-size:12px;margin-bottom:6px">${esc(t)}.</div>`).join('')}`; }
    const al = d.allies.filter(x => x[0] === P || x[1] === P).map(x => x[0] === P ? x[1] : x[0]);
    if (al.length) h += `<div class="row"><div class="grow">Allies: ${al.map(cname).map(esc).join(', ')}</div></div>`;
    // espionage and mystery
    const m = d.mystery;
    const pr = Ops.find(o => o.k === 'spy' && o.c === P && o.a === 'probe');
    h += `<h3>Espionage · ${Pol.agents(P)} agents</h3><div class="row"><div class="grow">The 2025 sabotage<small>${m.revealed ? `Solved: ${esc(cname(m.culprit))} was behind it.` : `Our investigation ${Math.min(100, Math.round(m.prog[P] || 0))}%${pr ? ` · next findings in ${Ops.left(pr)} days` : ' · each round takes about a month'}. ${esc(Pol.probeText())}`}</small>${m.revealed ? '' : `<div class="meter"><i style="width:${Math.min(100, Math.round(m.prog[P] || 0))}%"></i></div>`}</div>${m.revealed ? '' : `<button data-act="probe" ${pr ? no(`next findings in ${Ops.left(pr)} days`) : ''}>${pr ? 'Working' : 'Investigate'}</button>`}</div>`;
    // where our agents are
    const sp = d.spy[P] || { net: {}, as: {} }; sp.as = sp.as || {};
    const nets = Object.keys(Object.assign({}, sp.net, sp.as)).map(Number).filter(t => (sp.as[t] || 0) > 0 || (sp.net[t] || 0) >= 1).sort((a, b) => (sp.net[b] || 0) - (sp.net[a] || 0));
    const usedA = Object.values(sp.as).reduce((x, y) => x + y, 0);
    h += `<div class="row"><div class="grow">Our agents<small>${usedA} of ${Pol.agents(P)} placed abroad · counter-intelligence ${Math.round((sp.ci || 0) * 100)}% · the Spies map shows our networks</small></div><button data-act="spymap">Spies map</button></div>`;
    if (!nets.length) h += `<div class="muted" style="font-size:12.5px;margin-bottom:6px">No networks yet. Open a country and send agents there; the network grows every month.</div>`;
    for (const t of nets) { const run = Ops.find(o => o.k === 'spy' && o.c === P && o.t === t); h += `<div class="row" data-act="country" data-c="${t}">${flag(t)}<div class="grow"><b>${esc(cname(t))}</b><small>${sp.as[t] || 0} agent${sp.as[t] === 1 ? '' : 's'} · network ${Math.round(sp.net[t] || 0)}%${sp.as[t] ? '' : ' · fading, no agents left'}${run ? ' · ' + esc(Ops.label(run)) + ', ' + Ops.left(run) + ' days left' : ''}</small><div class="meter"><i style="width:${Math.round(sp.net[t] || 0)}%;background:#9b7ad8"></i></div></div><span class="tag">Open</span></div>`; }
    // countries
    const nbs = new Set(Pol.neighbours(P));
    const rows = M.countries.map((c, ci) => ci).filter(ci => ci !== P && ctrlHexes(ci).length && G.ec[ci]);
    rows.sort((a, b) => (atWar(P, b) - atWar(P, a)) || (nbs.has(b) - nbs.has(a)) || Pol.rel(P, a) - Pol.rel(P, b));
    h += `<h3>Countries</h3>`;
    const warn = new Map(Mass.warnings().map(x => [x.c, x])); rows.sort((a, b) => atWar(P, b) - atWar(P, a) || warn.has(b) - warn.has(a));
    for (const ci of rows) {
      const war = atWar(P, ci), r = Pol.rel(P, ci), mw = warn.get(ci);
      const tags = [mw ? warnMark(mw) : '', war ? '<span class="tag war">At war</span>' : '', Pol.allied(P, ci) ? '<span class="tag">Ally</span>' : '', d.sanc.some(s => s[0] === P && s[1] === ci) ? '<span class="tag">Sanctioned</span>' : ''].join('');
      h += `<div class="row" data-act="country" data-c="${ci}">${flag(ci)}<div class="grow"><b>${esc(M.countries[ci].n)}</b> ${tags}<small>${nbs.has(ci) ? 'Neighbour · ' : ''}relations ${sgn(r)} · ${esc(FAM[Pol.fam(ci)] || '')} government</small>${mw ? `<small class="bad">${esc(mw.signs[0])}</small>` : ''}</div><span class="tag">Open</span></div>`;
    }
    return h;
  },
});

// the small mark of a country that gathers brigades at our border: red when it is a big part of its army, or when our spies know the plan
const warnRed = x => x.sure || x.share >= 0.4;
const warnMark = x => `<span class="wm${warnRed(x) ? ' red' : ''}">${ICON.k_bad}</span>`;

/* ---------------------------------------------------------------- country dialog */
// where a reason for war comes from, in words
function cbText(cb) {
  if (cb.ally != null) return `our ally ${cname(cb.ally)} is at war with them`;
  const cl = G.dip.claims.find(x => x.c === cb.c && x.t === cb.t && x.step >= LADDER.length && x.region === cb.region && x.dist === cb.dist) || (cb.region === -1 ? G.dip.claims.find(x => x.c === cb.c && x.t === cb.t && x.step >= LADDER.length && claimScope(x) === 'country') : null);
  if (cl) return `our finished claim on ${claimName(cl)}`;
  if (cb.region >= 0 && M.regions[cb.region]) return `our claim on ${M.regions[cb.region].n}`;
  return `what they did to us, until ${dateStr(cb.until)}`;
}
// an ally we cannot march to: which countries to ask, by land or over the sea
function reachRow(c) {
  const P = G.player; const w = Pass.ways(P, c); if (w.open) return '';
  const nm = l => l.map(k => `${cname(k)}${Pol.wouldAccept(P, k, 'pass').ok ? ' (would agree)' : ` (relations ${sgn(Pol.rel(P, k))})`}`).join(' and ');
  const t = [];
  if (w.sea) t.push(w.sea.ask.length ? `By sea: ask ${nm(w.sea.ask)} for passage, sail to ${cname(w.sea.at)} and march on.` : `By sea: sail to ${w.sea.at === c ? 'their coast' : cname(w.sea.at) + ' and march on'}.`);
  if (w.land) t.push(`By land: ask ${nm(w.land.ask)} for passage.`);
  const go = [...new Set([...(w.sea ? w.sea.ask : []), ...(w.land ? w.land.ask : [])])].slice(0, 4);
  return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>How our brigades can reach them</b>${t.length ? t.map(x => `<small>${esc(x)}</small>`).join('') : '<small>There is no way there now. Aid and volunteers still help them.</small>'}</div>${go.length ? `<div class="btns" style="width:100%;margin:2px 0 0">${go.map(k => `<button data-a="goto" data-t="${k}">${esc(cname(k))}</button>`).join('')}</div>` : ''}</div>`;
}
// the long page about a country, split into tabs by its headings; what is under way stays on top
function countryTabs(h, note = '') {
  const parts = h.split('<h3 class="dh">'); let head = parts[0]; const tabs = new Map();
  for (const s of parts.slice(1)) {
    const i = s.indexOf('</h3>'), t = s.slice(0, i), body = s.slice(i + 5);
    if (t === 'Under way') { head += `<h3 class="dh">Under way</h3>` + body; continue; }
    const k = /^Their politics/.test(t) ? 'Politics' : /^(Civil war|Their war)/.test(t) ? 'War' : t === 'Espionage' ? 'Spies' : t;
    if (!body.trim()) continue;
    tabs.set(k, (tabs.get(k) || '') + (k === t || k === 'Spies' || (k === 'Politics' && t === 'Their politics') ? '' : `<h3 class="dh">${t}</h3>`) + body);
  }
  const keys = [...tabs.keys()]; const on = keys.includes(UI.cdTab) ? UI.cdTab : keys[0];
  return head + `<div class="ctabs">${keys.map(k => `<button data-a="tab" data-t="${k}" class="${k === on ? 'on' : ''}">${k}</button>`).join('')}</div>` + note + (tabs.get(on) || '');
}
// flash = { t: text, k: 'good' | 'bad' | 'info' } shows the result of the last action below the tabs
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
  const opt = (a, label, sub, o = {}) => `<button class="opt ${o.cls || ''}" data-a="${a}" ${o.data || ''} ${o.off ? no(sub.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')) : ''}><b>${label}</b><span>${sub}</span>${o.meter != null ? `<span class="meter"><i style="width:${pct(o.meter)}"></i></span>` : ''}</button>`;
  const ties = [war ? '<span class="tag war">At war</span>' : '', ally ? '<span class="tag">Ally</span>' : '', !ally && Pass.ok(P, c) ? `<span class="tag">Our brigades may cross</span>` : '', nap ? `<span class="tag">Pact to ${dateOf(nap[2]).getUTCFullYear()}</span>` : '', trade ? '<span class="tag">Trade deal</span>' : '', guar ? '<span class="tag">You guarantee them</span>' : '', aid ? '<span class="tag">You send aid</span>' : '', sanc ? '<span class="tag">You sanction them</span>' : '', theySanc ? '<span class="tag">They sanction you</span>' : '', recog ? '<span class="tag">Recognised</span>' : ''].join(' ');
  const relCol = r >= 30 ? 'var(--good)' : r <= -30 ? 'var(--bad)' : 'var(--ink)';
  let h = `<h2>${flag(c)} ${esc(M.countries[c].n)}</h2>
    <p class="muted" style="font-size:13px;margin-bottom:6px">${esc(p.leader.t)}: ${esc(p.leader.n)} · ${FAM[Pol.fam(c)]} · ${{ dem: 'democracy', hyb: 'hybrid regime', aut: 'authoritarian' }[p.gov]} · GDP ${money(e.gdp)} · ${brig} brigade${brig === 1 ? '' : 's'} · stability ${Math.round(so.stab)}</p>
    <div class="relbox"><div><span class="muted">Relations</span> <b style="color:${relCol}">${sgn(r)}</b> <button class="link" data-a="why">Why?</button></div>${bar(r)}<div class="tags">${ties}</div></div>`;
  const also = UI.showWhy === c ? relAlso(P, c) : []; if (UI.showWhy === c) h += `<div class="why">${relReasons(P, c).map(([t, v]) => `<div><span>${esc(t)}</span><b style="color:${v > 0 ? 'var(--good)' : v < 0 ? 'var(--bad)' : 'var(--ink)'}">${sgn(Math.round(v))}</b></div>`).join('')}<div class="sum"><b>Sum</b><b style="color:${relCol}">${sgn(r)}</b></div><div class="muted" style="font-size:11.5px;margin-top:3px">Recent actions fade by about 3% a month. A tie counts as long as it lasts.${also.length ? `<br>These also shape how they act: ${also.map(esc).join(' · ')}.` : ''}</div></div>`;
  { const fl = World2.flash(P, c); const op = World2.pub(P, c); const tier = G.rank[c] ? `${RANKN[rankTier(G.rank[c])]}, rank ${G.rank[c]}` : '';
    h += `<p class="muted" style="font-size:12.5px;margin:4px 0 6px">Our public's view of them ${sgn(op)}${fl ? ` · tension over ${esc(fl.place)} ${Math.round(fl.heat)} of 100` : ''}${tier ? ' · ' + tier : ''}${G.aiPlan && G.aiPlan[c] && intel ? ` · <b style="color:var(--bad)">preparing war on ${esc(cname(G.aiPlan[c].t))}</b>` : ''}</p>`; }
  { const mw = Mass.warn(c); if (mw) h += `<div class="row">${warnMark(mw)}<div class="grow"><b class="bad">Brigades gather at our border</b><small>${esc(mw.signs.join(', '))}</small></div></div>`; }
  if (intel) h += `<div class="row"><div class="grow">Intelligence<small>${esc(Pol.intentOf(c))}</small></div></div>`;
  const under = ops.filter(o => o.k !== 'spy');
  if (under.length || imp) {
    h += `<h3 class="dh">Under way</h3>`;
    for (const o of under) h += `<div class="row"><div class="grow">${esc(Ops.label(o))}<small>${Ops.left(o)} days left</small><div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`;
    if (imp) h += `<div class="row"><div class="grow">Diplomats improving relations<small>${imp.left} of 6 months left. ${esc(Pol.improveText(P, c))}</small><div class="meter"><i style="width:${pct(1 - imp.left / 6)}"></i></div></div></div>`;
  }
  if (!war) {
    const bl = (act, x) => Pol.blocked(act, c, x);
    h += `<h3 class="dh">Diplomacy</h3>`;
    if (ally) h += reachRow(c);
    // while something runs, its row stays in its place and says so: nothing moves under the finger
    h += imp ? opt('improve', 'Improving relations', `${imp.left} of 6 months left, +2 a month.`, { off: true }) : bl('improve') ? opt('improve', 'Improve relations', esc(bl('improve')) + '.', { off: true }) : opt('improve', 'Improve relations', '+2 a month for six months. Half of it stays.');
    const busy = envoy ? `Our envoy is there ${envoy.deal ? 'with ' + DEAL[envoy.deal][0] : 'now'}. Answer in ${daysTxt(Ops.left(envoy))}.` : '';
    for (const k of ['trade', 'nap', 'alliance']) {
      const have = k === 'trade' ? trade : k === 'nap' ? nap : ally;
      const a = Pol.wouldAccept(P, c, k);
      const name = { trade: 'Propose a trade agreement', nap: 'Propose a non-aggression pact', alliance: 'Propose an alliance' }[k];
      if (have || (k === 'nap' && ally)) continue;   // allies need no promise not to attack
      const what = k === 'alliance' ? 'Only between us two: we defend each other and open our land to each other. ' : '';
      h += envoy ? opt(k, name, busy, { off: true }) : opt(k, name, `${what}An envoy takes about ${DEAL[k][1]} days. ${a.ok ? 'They would likely accept.' : 'They would refuse now: ' + esc(a.why) + '.'}`);
    }
    if (Pass.ok(P, c)) h += `<div class="row"><div class="grow">Our brigades may cross their land<small>${esc(Pass.term(P, c))[0].toUpperCase() + esc(Pass.term(P, c)).slice(1)} · they supply us there</small></div></div>`;
    else if (envoy) h += opt('pass', 'Ask for passage', busy, { off: true });
    else { const a = Pol.wouldAccept(P, c, 'pass'); h += opt('pass', 'Ask for passage', `Our brigades may cross their land and are supplied there, for a year. Attacking a third country from it drags them in. ${a.ok ? 'They would likely accept.' : 'They would refuse now: ' + esc(a.why) + '.'}`); }
    if (Pass.list().some(x => x.h === P && x.g === c && !x.grace)) h += opt('passout', 'Close our land to their brigades', 'Relations −10. They get a month to leave.');
    for (const B of d.blocs.filter(b => b.members.includes(P) && !b.members.includes(c))) { const a = Pol.wouldAccept(P, c, 'join'); h += envoy ? opt('invite', `Invite them to ${esc(B.name)}`, busy, { off: true, data: `data-b="${B.id}"` }) : opt('invite', `Invite them to ${esc(B.name)}`, `${B.kind === 'defence' ? `The whole group (${B.members.length} ${B.members.length === 1 ? 'member' : 'members'}): an attack on one is an attack on all.` : 'An economic union: trade and growth for all members.'} An envoy takes about two weeks. ${esc(Pol.partnerText(P, c))}. ${a.ok ? 'They would likely accept.' : 'They would refuse now: ' + esc(a.why) + '.'}`, { data: `data-b="${B.id}"` }); }
    h += guar ? opt('guarantee', 'Withdraw your guarantee', 'Relations −15. You no longer have to defend them.') : opt('guarantee', 'Guarantee their independence', 'Relations +10. If they are attacked, you will be asked to join the war.');
    h += aid ? opt('aid', `Stop aid (${money(aid.amt)} a year)`, 'Relations −10.') : bl('aid') ? opt('aid', 'Send aid', esc(bl('aid')) + '.', { off: true }) : opt('aid', 'Send aid', `${money(Econ.aid(P))} a year. Relations +8 now and they stay grateful.`);
    if (M.countries[c].dyn || ['ABK', 'SOS', 'PMR', 'CYN', 'KOS'].includes(M.countries[c].a3)) h += recog ? opt('recog', 'Recognised', 'You recognise their independence.', { off: true }) : opt('recog', 'Recognise their independence', 'They love it (+30). The country they broke from does not (−30).');
    { const inv = ops.find(o => o.k === 'finvest'); const infl = Math.round(Pol.influence(P, c)); const blocked = sanc || d.sanc.some(s2 => s2[0] === c && s2[1] === P);
      h += inv ? opt('finvest', `Investing in ${esc(cname(c))}`, `Done in ${Ops.left(inv)} days.`, { off: true }) : opt('finvest', `Invest in their economy${infl ? ` (influence ${infl})` : ''}`, blocked ? 'Not while sanctions are in force.' : `Our companies put ${money(G.ec[P].gdp * 0.001)} into their economy over three months. Influence +15, relations +4. Influence helps referendums, deals and claims.`, { off: !!blocked }); }
    { const fz = (d.frozen || []).find(f => f.b === c && f.s === P); if (fz) { const un = ops.find(o => o.k === 'union'); const wait = fz.d + 365 - G.day;
      h += un ? opt('union', 'Union vote under way', `Result in ${Ops.left(un)} days.`, { off: true }) : opt('union', 'Hold a union vote: they join us', wait > 0 ? `They declared independence recently. Possible in ${wait} days.` : `Takes a month. They become part of ${esc(cname(P))}. ${esc(cname(fz.p))} and most of Europe will be angry.`, { off: wait > 0 }); } }
    if (M.countries[P].a3 === 'TUR') h += d.straits.includes(c) ? opt('straits', 'Reopen the straits to them', 'Their ships may pass again. Relations +10.') : opt('straits', 'Close the Bosporus and Dardanelles to them', 'Hurts Black Sea trade. Relations −30, tension +3.');
    h += `<h3 class="dh">Pressure</h3>`;
    h += sancOp ? opt('sanction', 'Sanctions on the way', `They take effect in ${daysTxt(Ops.left(sancOp))}.`, { off: true }) : sanc ? opt('sanction', 'Lift sanctions', 'Relations +5. Trade resumes.') : opt('sanction', 'Impose sanctions', `Takes effect in about three weeks. Relations −20 in all. ${esc(Pol.sanctionText(P, c))} They may answer in kind.`);
    h += ins ? opt('insult', 'Insult and provoke', `You did this recently. You can do it again in ${ins} days.`, { off: true }) : opt('insult', 'Insult and provoke', 'Relations −25, world tension +3, nationalists approve. Expect an answer.');
    h += `<h3 class="dh">Claims</h3>`;
    const hasCl = (sc, r, ds) => d.claims.some(x => x.c === P && x.t === c && (x.scope || 'region') === sc && (sc === 'country' || (sc === 'district' ? x.dist === ds : x.region === r)));
    const clCool = Ops.cool('claim:' + P + ':' + c);
    if (clCool) h += opt('claim', 'Claims on them', `A vote went against us. You can press a new claim in ${clCool} days.`, { off: true });
    else for (const k of kr.slice(0, 3)) { const has = hasCl('region', k.r); h += opt('claim', `${esc(M.regions[k.r].n)}: ${Math.round(k.share)}% ${esc(culName(natCul(P)))}`, has ? 'You press this claim: see Diplomacy.' : 'Start the "protect our people" ladder for this region. Five steps over months.', { data: `data-r="${k.r}"`, off: has });
      // the district inside it where our people are strongest: smaller, faster, less noticed
      const dm = new Map(); for (const hh of M.playable) if (G.owner[hh] === c && M.region[hh] === k.r) { const ks = kinShare(P, hh); const o = dm.get(M.district[hh]) || { s: 0, n: 0 }; o.s += ks; o.n++; dm.set(M.district[hh], o); }
      let bd = -1, bs = 0; for (const [dd, o] of dm) if (o.n >= 2 && o.s / o.n > bs && dm.size > 1) { bs = o.s / o.n; bd = dd; }
      if (bd >= 0 && bs >= 30) { const hd = hasCl('district', 0, bd); h += opt('dclaim', `Only ${esc((M.districts[bd] || { n: '?' }).n)} district: ${Math.round(bs)}% ${esc(culName(natCul(P)))}`, hd ? 'You press this claim: see Diplomacy.' : 'A smaller claim: the ladder runs faster and angers fewer countries.', { data: `data-d="${bd}"`, off: hd }); }
    }
    if (!clCool && M.countries[c].hexes >= 2) { const hc = hasCl('country'); h += opt('cclaim', `Claim all of ${esc(cname(c))}`, hc ? 'You press this claim: see Diplomacy.' : 'The biggest claim there is. Very slow, and it angers everyone. A refused vote or a won war can still make it real.', { off: hc }); }
    const adj = new Set(); for (const hh of M.playable) if (G.owner[hh] === c) for (let q = 0; q < 6; q++) { const j = M.nb[hh * 6 + q]; if (j >= 0 && G.ctrl[j] === P) adj.add(M.region[hh]); }
    if (!clCool) for (const rr of [...adj].filter(x => !kr.some(k => k.r === x)).slice(0, 2)) { const has = hasCl('region', rr); h += opt('hclaim', `Historical claim on ${esc(M.regions[rr].n)}`, has ? 'You press this claim: see Diplomacy.' : 'No kin there: the ladder runs half as fast and looks worse.', { data: `data-r="${rr}"`, off: has }); }
    const cb = Pol.hasCB(P, c);
    h += `<h3 class="dh">War</h3>`;
    h += bl('war') ? opt('war', 'Declare war', esc(bl('war')) + '.', { off: true, cls: 'warn' }) : opt('war', cb && cb.ally != null ? `Join ${esc(cname(cb.ally))}'s war` : 'Declare war', cb ? (cb.ally != null ? `You stand by your ally ${esc(cname(cb.ally))}, which is already at war with them: the world accepts this as a reason.` : `Reason for war: ${esc(cbText(cb))}. The world will mostly accept it.`) : 'No reason for war: relations with everyone fall sharply, sanctions likely, tension rises.', { cls: 'warn' });
  } else {
    const talks = ops.find(o => o.k === 'peace');
    h += `<h3 class="dh">War</h3>${WillUI.on(c) ? WillUI.html(c) : ''}${hasPort(c) ? '<div class="muted" style="font-size:12.5px;margin-bottom:6px">Supplied by sea: their port cities never run out.</div>' : ''}`;
    h += talks ? opt('peace', 'Peace talks under way', `An answer in ${daysTxt(Ops.left(talks))}. Fighting goes on meanwhile.`, { off: true }) : opt('peace', 'Negotiate peace', 'Talks take about a week. Fighting goes on meanwhile.', { cls: 'pri' });
  }
  // their politics: back a party openly or in secret
  if (p.gov !== 'aut') {
    const bk = G.backing.find(b => b.c === P && b.t === c); const cl = G.client && G.client[c] === P;
    h += `<h3 class="dh">Their politics${cl ? ' · friendly government' : ''}</h3>`;
    if (cl) h += `<div class="muted" style="font-size:12.5px;margin-bottom:6px">The party we backed governs here: they help us when we are attacked and accept deals more easily.</div>`;
    if (Pol.secretText(P, c)) h += `<div class="muted" style="font-size:12.5px;margin-bottom:6px">${esc(Pol.secretText(P, c))}.</div>`;
    const vno = spyOp ? `Our agents are busy with another operation for ${daysTxt(Ops.left(spyOp))}` : Pol.spyPlan(P, c, 'vote').why || '';
    for (let i = 0; i < p.parties.length; i++) { const x = p.parties[i]; if (x.n === 'Others' || x.s < 2) continue;
      h += `<div class="row"><div class="grow"><b>${esc(x.n)}</b> <span class="muted">${FAM[x.f]}${x.rad ? ' · far ' + x.rad : ''}</span>${x.g ? ' <span class="tag">governs</span>' : ''}<small>${x.s.toFixed(1)}%${x.ln ? ' · ' + esc(x.ln) : ''}${bk && bk.p === x.n ? ` · we fund them until ${dateStr(bk.until)}` : ''}${p.lead === i ? ' · They already govern. Relations +5 if they win again.' : ''}</small></div>${bk ? '' : `<button data-a="backp" data-i="${i}">Fund</button>`}<button data-a="actv" data-i="${i}" ${no(vno)}>Secretly</button></div>`; }
    if (vno) h += `<div style="font-size:12px;margin-bottom:4px"><span class="bad">Secret help is not possible now: ${esc(vno)}.</span></div>`;
    h += `<div class="muted" style="font-size:12px;margin-bottom:4px">Funding is open: about 1 point a month for six months, costs a little, and annoys their government if you back the opposition. Secret help is a spy operation (+5 points once, network of 30). It counts like open funding at the next vote, unless our agents are caught. If our help brings a party to power that did not lead before, its government is friendly to us.</div>`;
  }
  if (typeof CountryExtra !== 'undefined') h += CountryExtra.html(c);
  // espionage
  const free = Pol.agents(P) - Object.values(spy.as).reduce((x, y) => x + y, 0);
  const rate = assigned * 1.5 * (1 - (G.dip.spy[c] ? G.dip.spy[c].ci : 0.3) * 0.5);
  h += `<h3 class="dh">Espionage</h3><div class="row"><div class="grow">Network ${net} of 100<small>${assigned} agent${assigned === 1 ? '' : 's'} here · ${free ? free + ' free' : 'none free: all our agents are placed'} · ${assigned ? `grows about ${rate.toFixed(1)} a month` : 'assign agents to build a network'}</small><div class="meter"><i style="width:${net}%"></i></div></div><button data-a="spy-" ${assigned ? '' : no('0 agents here')}>−</button><button data-a="spy+" ${free > 0 ? '' : no('all our agents are placed')}>+1</button><button data-a="spy5" ${free > 0 ? '' : no('all our agents are placed')}>+5</button></div>`;
  const runs = o => `Under way: ${daysTxt(Ops.left(o))} left · chance ${pct(o.ch)} · risk of exposure ${pct(o.risk)}`;
  if (spyOp && spyOp.a === 'vote') h += opt('act', esc(SPY_ACTS.vote.n), runs(spyOp), { data: 'data-k="vote"', off: true, meter: Ops.frac(spyOp) });
  for (const k in SPY_ACTS) {
    const A = SPY_ACTS[k]; if (A.self || k === 'vote') continue;
    if (spyOp) { h += opt('act', A.n, spyOp.a === k ? runs(spyOp) : `Our agents are busy with another operation for ${daysTxt(Ops.left(spyOp))}.`, { data: `data-k="${k}"`, off: true, meter: spyOp.a === k ? Ops.frac(spyOp) : null }); continue; }
    const pl = Pol.spyPlan(P, c, k);
    h += opt('act', A.n, `${esc(A.d)} ${pl.ok ? `About ${SPY_DAYS[k]} days · chance ${pct(pl.ch)} · risk ${pct(pl.risk)} · ${money(pl.cost)}` : esc(pl.why)}.`, { data: `data-k="${k}"`, off: !pl.ok });
  }
  h = countryTabs(h, flash ? `<div class="flash ${flash.k || 'info'}">${esc(flash.t)}</div>` : '');
  const bind = box => {
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a; let f = null;
      if (a === 'tab') { UI.cdTab = b.dataset.t; countryDialog(c); box.scrollTop = 0; return; }
      const r0 = Pol.rel(P, c);
      const relTxt = () => { const r1 = Pol.rel(P, c); return r1 !== r0 ? ` Relations ${sgn(r0)} → ${sgn(r1)}.` : ''; };
      if (a === 'close') { UI.closeDialog(); return; }
      if (a === 'goto') { UI.cdTab = 'Diplomacy'; countryDialog(+b.dataset.t); box.scrollTop = 0; return; }
      if (a === 'will') { UI.showWill = UI.showWill === c ? -1 : c; countryDialog(c); return; }
      if (a === 'why') { UI.showWhy = UI.showWhy === c ? -1 : c; countryDialog(c); return; }
      if (a === 'improve') {
        const why = Pol.blocked('improve', c); if (why) f = { t: why + '.', k: 'info' };
        else { d.improve.push({ a: P, b: c, left: 6 }); f = { t: `Diplomats start work in ${cname(c)}. ${Pol.improveText(P, c)}.`, k: 'good' }; }
      }
      if (a === 'passout') { Pass.close(P, c); f = { t: `Our land is closed to ${cname(c)}'s brigades. They have a month to leave.` + relTxt(), k: 'info' }; }
      if (a === 'trade' || a === 'nap' || a === 'alliance' || a === 'invite' || a === 'pass') {
        const deal = a === 'invite' ? 'join' : a; const days = DEAL[deal][1] * (0.8 + rnd() * 0.4);
        Ops.start({ k: 'envoy', c: P, t: c, deal, b: a === 'invite' ? +b.dataset.b : 0, days });
        f = { t: `Envoy sent to ${cname(c)} with ${DEAL[deal][0]}. Answer in about ${Math.round(days)} days.`, k: 'info' };
      }
      if (a === 'guarantee') {
        if (guar) { d.guar = d.guar.filter(x => !(x[0] === P && x[1] === c)); Pol.addRel(P, c, -15, 0, 'Guarantee withdrawn'); f = { t: 'Guarantee withdrawn.' + relTxt(), k: 'bad' }; }
        else { d.guar.push([P, c]); Pol.addRel(P, c, 10, 0, 'Guarantee'); f = { t: `You guarantee ${cname(c)}'s independence.` + relTxt(), k: 'good' }; }
      }
      if (a === 'sanction') {
        if (sanc) { d.sanc = d.sanc.filter(s => !(s[0] === P && s[1] === c)); Pol.addRel(P, c, 5, 0, 'Sanctions lifted'); f = { t: 'Sanctions lifted.' + relTxt(), k: 'good' }; }
        else { Pol.addRel(P, c, -5, 0, 'Sanctions announced'); Ops.start({ k: 'sanc', c: P, t: c, days: 18 + rnd() * 8 }); f = { t: `Sanctions announced. Lawyers draft them; they take effect in about three weeks.` + relTxt(), k: 'info' }; }
      }
      if (a === 'aid') {
        if (aid) { d.aid = d.aid.filter(x => x !== aid); Pol.addRel(P, c, -10, 0, 'Aid stopped'); f = { t: 'Aid stopped.' + relTxt(), k: 'bad' }; }
        else { d.aid.push({ f: P, t: c, amt: Econ.aid(P) }); Pol.addRel(P, c, 8, 0, 'Aid'); f = { t: `Aid to ${cname(c)} starts: ${money(Econ.aid(P))} a year.` + relTxt(), k: 'good' }; }
        Pol.recompute();
      }
      if (a === 'insult') {
        Pol.addRel(P, c, -25, 0, 'Insult'); d.tension = Math.min(100, d.tension + 3); G.so[P].grp[5] += 4; Ops.setCool('insult:' + c, 90);
        Ops.start({ k: 'retort', c: P, t: c, why: 'insult', days: 2 + rnd() * 5 });
        f = { t: `Your foreign minister calls ${cname(c)}'s government a disgrace.` + relTxt() + ' They will answer within days.', k: 'bad' };
      }
      if (a === 'recog') {
        Pol.addRel(P, c, 30, 15, 'Recognition'); const par = M.countries[c].dyn ? M.countries[c].parent : cidx({ ABK: 'GEO', SOS: 'GEO', PMR: 'MDA', CYN: 'CYP', KOS: 'SRB' }[M.countries[c].a3]);
        if (par >= 0) Pol.addRel(P, par, -30, -15, `We recognised ${cname(c)}`); d.recog.push([P, c]);
        f = { t: `You recognise ${cname(c)}.` + relTxt() + (par >= 0 ? ` ${cname(par)} is furious.` : ''), k: 'good' };
      }
      if (a === 'straits') {
        if (d.straits.includes(c)) { d.straits = d.straits.filter(x => x !== c); Pol.addRel(P, c, 10, 0, 'Straits open again'); f = { t: 'The straits are open to them again.' + relTxt(), k: 'good' }; }
        else { d.straits.push(c); Pol.addRel(P, c, -30, 0, 'Straits closed'); tense(3); f = { t: `The Bosporus and Dardanelles are closed to ${cname(c)}'s ships.` + relTxt(), k: 'bad' }; }
      }
      if (a === 'war') { UI.closeDialog(); ACT.war({ c }); return; }
      if (a === 'peace') { UI.closeDialog(); ACT.peace({ c }); return; }
      if (a === 'dclaim' || a === 'cclaim') { const cl = a === 'dclaim' ? Pol.startClaim(P, c, 0, false, 'district', +b.dataset.d) : Pol.startClaim(P, c, -1, kr.length === 0 || kr[0].share < 50, 'country'); f = cl ? { t: `Claim on ${claimName(cl)} started. Step 1, "${LADDER[0].n}". Follow it in Diplomacy.`, k: 'info' } : { t: 'You already press this claim.', k: 'info' }; }
      if (typeof CountryExtra !== 'undefined' && CountryExtra.on[a]) f = CountryExtra.on[a](c, b);
      if (a === 'backp') { const x = p.parties[+b.dataset.i]; if (x && Parties.back(P, c, x.n)) f = { t: `We now fund ${x.n} in ${cname(c)} for six months.` + relTxt(), k: 'good' }; }
      if (a === 'actv') { const res = Pol.spyStart(P, c, 'vote', +b.dataset.i); f = res.ok ? { t: `Our agents start helping ${p.parties[+b.dataset.i].n}. About ${Math.round(Ops.left(res.op))} days; chance ${pct(res.ch)}, risk ${pct(res.risk)}.`, k: 'info' } : { t: res.why, k: 'info' }; }
      if (a === 'finvest') { const r = d.sanc.some(s2 => (s2[0] === P && s2[1] === c) || (s2[0] === c && s2[1] === P)); if (!r && !ops.find(o => o.k === 'finvest')) { G.ec[P].debt += G.ec[P].gdp * 0.001; Ops.start({ k: 'finvest', c: P, t: c, days: 90 }); f = { t: `Investment in ${cname(c)} under way: done in about three months.`, k: 'good' }; } }
      if (a === 'union') { if (!ops.find(o => o.k === 'union')) { Ops.start({ k: 'union', c: P, t: c, days: 30 }); f = { t: `${cname(c)} holds a vote on joining us in 30 days.`, k: 'info' }; } }
      if (a === 'claim' || a === 'hclaim') { const cl = Pol.startClaim(P, c, +b.dataset.r, a === 'hclaim'); f = cl ? { t: `Claim on ${claimName(cl)} started. Step 1, "${LADDER[0].n}", takes about ${LADDER[0].days} days. Follow it in Diplomacy.`, k: 'info' } : { t: 'You already press this claim.', k: 'info' }; }
      if (a === 'spy+' || a === 'spy-' || a === 'spy5') { Pol.spyAssign(P, c, assigned + (a === 'spy+' ? 1 : a === 'spy5' ? Math.min(5, free) : -1)); f = { t: `${spy.as[c]} agent${spy.as[c] === 1 ? '' : 's'} now work${spy.as[c] === 1 ? 's' : ''} in ${cname(c)}. The network grows every month.`, k: 'info' }; }
      if (a === 'act') {
        const k = b.dataset.k; let arg;
        if (k === 'vote') arg = G.pol[c].parties.findIndex(x => !x.g);
        if (k === 'stir') { const ns = Pol.neighbours(c).filter(k2 => k2 !== P && k2 < NC() && G.ec[k2] && !atWar(c, k2)); if (!ns.length) { f = { t: 'They have no neighbour to quarrel with.', k: 'info' }; countryDialog(c, f); return; } arg = ns.reduce((x, k2) => Pol.rel(c, k2) < Pol.rel(c, x) ? k2 : x, ns[0]); }
        if (k === 'sabotage' || k === 'rebels') { const own = M.playable.filter(hh => G.owner[hh] === c); const best = k === 'rebels' ? own.sort((x, y) => G.unrest[y] - G.unrest[x])[0] : own.sort((x, y) => M.out[y] - M.out[x])[0]; arg = M.region[best]; }
        const res = Pol.spyStart(P, c, k, arg);
        f = res.ok ? { t: `${SPY_ACTS[k].n} started${arg != null && (k === 'sabotage' || k === 'rebels') ? ' in ' + M.regions[arg].n : k === 'stir' ? ': against ' + cname(arg) : ''}. About ${Math.round(Ops.left(res.op))} days; chance ${pct(res.ch)}, risk of exposure ${pct(res.risk)}.`, k: 'info' } : { t: res.why, k: 'info' };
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
  prog(d) { const p = Econ.startProg(G.player, d.t, d.s, d.a !== undefined ? +d.a : undefined); UI.notify(p ? `${PROG[d.t].n} programme started: ${money(p.cost)} a year for ${p.total} months` : Econ.canProg(G.player, d.t, d.s, d.a !== undefined ? +d.a : undefined).why || 'Nothing to invest in there', p ? 'good' : 'info'); UI.render(); },
  proj(d) {
    const P = G.player, k = d.k, h = +d.h;
    const can = Econ.canProject(P, k, h); if (!can.ok) { UI.notify(can.why, 'info'); return; }
    const cost = Econ.projectCost(P, k); G.ec[P].debt += cost;
    Ops.start({ k: 'proj', c: P, p: k, h, days: PROJ_DAYS[k] });
    UI.notify(`${PROJECTS[k].n} at ${nearPlaceName(h)}: work starts, ${PROJ_DAYS[k]} days, ${money(cost)}`, 'good', h); dirtyMap = true; UI.render();
  },
  tech(d) { const e = G.ec[G.player]; if (e.research !== d.id) { e.rpBank = (e.rpBank || 0) + e.rp * 0.5; e.rp = 0; } e.research = d.id; UI.notify(`Researching ${TECHI[d.id].n}`, 'info'); UI.render(); },
  autores() { G.autoResearch = !G.autoResearch; UI.render(); },
  campaign(d) { const P = G.player, e = G.ec[P], p = G.pol[P]; if (p.campaign && p.campaign.left > 0) return; e.debt += e.gdp * 0.0005; p.campaign = { p: +d.i, left: 6 }; UI.notify(`Campaign for ${p.parties[+d.i].n}: six months, ${money(e.gdp * 0.0005)}`, 'good'); UI.render(); },
  media() { if (Ops.cool('media')) return; const p = G.pol[G.player]; for (const x of p.parties) x.s += x.g ? 1.5 : -1; Pol.normalise(G.player); const cost = Regime.of(G.player) === 'hybrid' ? 3 : 6; p.legit -= cost; G.so[G.player].grp[6] -= 6; Ops.setCool('media', 120); UI.notify(`Editors are told to back the government: governing parties +1.5 points, legitimacy −${cost}`, 'bad'); UI.render(); },
  rig() { const p = G.pol[G.player]; p.rigNext = true; UI.notify('Officials will rig the next election. If it leaks, protests follow.', 'bad'); UI.render(); },
  law(d) {
    const P = G.player, to = +d.i; const ok = Soc.canChangeLaw(P, to); if (!ok.ok) { UI.notify(ok.why, 'info'); return; }
    if (Ops.find(o => o.k === 'law' && o.c === P)) return;
    const gov = G.pol[P].gov, days = G.so[P].ohal ? 4 : to < G.so[P].law ? 10 : gov === 'dem' ? 30 : gov === 'hyb' ? 14 : 7;
    Ops.start({ k: 'law', c: P, to, days });
    UI.notify(`${LAWS[to].n} goes to a vote in ${days} days`, 'info'); UI.render();
  },
  ohal() { const so = G.so[G.player]; const on = !so.ohal; Soc.setOhal(G.player, on); UI.notify(on ? 'State of emergency declared for six months' : 'State of emergency ended', on ? 'bad' : 'good'); UI.render(); },
  mobilise() { const m = Soc.mobilise(G.player); UI.notify(m || `${G.cs[G.player].queue.filter(q => q.r).length} brigades of reservists arrive on ${dateStr(G.day + 30)}. Stability −3, output −3% for a year`, m ? 'info' : 'good'); UI.render(); },
  goRegion(d) { const r = +d.r; const h = M.playable.find(x => M.region[x] === r); if (h !== undefined) { centerOn(h, Math.max(View.s, 0.9 * View.dpr)); R.selHex = h; dirtyMap = true; showHex(h); } },
  country(d) { countryDialog(+d.c); },
  rush(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (cl) { cl.rush = !cl.rush; UI.notify(cl.rush ? 'Rushing: the ladder climbs twice as fast, but everyone notices' : 'Back to a normal pace', 'info'); } UI.render(); },
  referendum(d) {
    const cl = G.dip.claims.find(x => x.id === +d.id); if (!cl || Ops.find(o => o.k === 'refer' && o.cl === cl.id)) return;
    Ops.start({ k: 'refer', c: G.player, t: cl.t, cl: cl.id, days: 30 });
    UI.notify(`A referendum in ${claimName(cl)} is organised for 30 days from now`, 'info'); UI.render();
  },
  cvote(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (!cl) return; cl.path = 'vote'; Ops.start({ k: 'askvote', c: G.player, t: cl.t, cl: cl.id, days: 20 }); UI.notify(`Our envoy asks ${cname(cl.t)} to allow a referendum in ${claimName(cl)}. An answer in about 20 days. If they refuse, you get a reason for war.`, 'info'); UI.render(); },
  cbreak(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (!cl) return; cl.path = 'break'; Ops.start({ k: 'breakaway', c: G.player, t: cl.t, cl: cl.id, days: 60 }); UI.notify(`Our people in ${claimName(cl)} prepare to declare independence in about 60 days. It works best where unrest is high.`, 'info'); UI.render(); },
  cwar(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (!cl) return; cl.path = 'war'; cl.prog = 0; UI.notify(`Preparing to intervene in ${claimName(cl)}: a reason for war in about a month`, 'info'); UI.render(); },
  dropClaim(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (cl) G.dip.cb = G.dip.cb.filter(x => !(x.c === cl.c && x.t === cl.t && x.region === (claimScope(cl) === 'country' ? -1 : cl.region) && x.dist === cl.dist && (x.scope || 'region') === claimScope(cl))); G.dip.claims = G.dip.claims.filter(x => x.id !== +d.id); UI.notify('Claim dropped', 'info'); UI.render(); },
  counter(d) { const cl = G.dip.claims.find(x => x.id === +d.id); if (cl && !Ops.cool('counter:' + cl.id)) { Pol.counterClaim(G.player, cl); Ops.setCool('counter:' + cl.id, 180); UI.notify('Minority rights granted: their claim slips back a step', 'good'); } UI.render(); },
  giveup() { giveUpDialog(); },
  probe() { const r = Pol.spyStart(G.player, G.player, 'probe'); UI.notify(r.ok ? `Investigators get to work: findings in about ${Ops.left(r.op)} days` : r.why, 'info'); UI.render(); },
  joinBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); if (!B || Ops.find(o => o.k === 'askJoin' && o.b === B.id)) return; const days = 12 + rnd() * 6; Ops.start({ k: 'askJoin', c: G.player, b: B.id, days }); UI.notify(`Members of ${B.name} will decide in about ${Math.round(days)} days`, 'info'); UI.render(); },
  // everyone who could join, the willing first
  inviteList(d) {
    const P = G.player, B = G.dip.blocs.find(b => b.id === +d.id); if (!B) return;
    const L = []; for (let c = 0; c < NC(); c++) if (c !== P && G.ec[c] && ownHexes(c).length && !B.members.includes(c) && !atWar(P, c) && !['rebel', 'civil'].includes(M.countries[c].kind)) L.push({ c, r: Pol.rel(P, c), a: Pol.wouldAccept(P, c, 'join'), e: Ops.find(o => o.k === 'envoy' && o.c === P && o.t === c) });
    L.sort((x, y) => (y.a.ok - x.a.ok) || y.r - x.r);
    UI.dialog(`<h2>Invite to ${esc(B.name)}</h2><p class="muted" style="font-size:13px">An envoy takes about two weeks. Better relations make more countries willing.</p>` + L.slice(0, 16).map(x => `<button class="opt" data-c="${x.c}" ${x.e ? no(`Our envoy is there: ${Ops.left(x.e)} days left`) : x.a.ok ? '' : no(x.a.why)}><b>${flag(x.c)} ${esc(cname(x.c))} <span class="muted" style="display:inline">${sgn(x.r)}</span></b><span>${x.e ? `Our envoy is there: ${Ops.left(x.e)} days left` : x.a.ok ? 'Would likely accept' : esc(x.a.why)}</span></button>`).join(''), box => box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const c = +b.dataset.c, days = DEAL.join[1] * (0.8 + rnd() * 0.4); Ops.start({ k: 'envoy', c: P, t: c, deal: 'join', b: B.id, days }); UI.closeDialog(); UI.render(); UI.notify(`Envoy sent to ${cname(c)}. Answer in about ${Math.round(days)} days.`, 'info');
    }));
  },
  leaveBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); B.members = B.members.filter(m => m !== G.player); for (const m of B.members) Pol.addRel(G.player, m, -10); UI.notify(`You left ${B.name}. Its members are offended.`, 'bad'); UI.render(); },
  newBloc(d) { const why = Pol.canFound(G.player, d.k); if (why) { UI.notify(why, 'info'); return; } const id = G.dip.blocs.reduce((m, b) => Math.max(m, b.id), 0) + 1; const cap = hexName(M.countries[G.player].cap); G.dip.blocs.push({ id, name: `${cap} ${d.k === 'union' ? 'Economic Union' : 'Pact'}`, kind: d.k, members: [G.player] }); UI.notify('Bloc founded: invite members from their country page', 'good'); UI.render(); },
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
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');   // "turkiye" finds Türkiye
  const draw = (q) => {
    const s = plain((q || '').trim());
    box.innerHTML = list.filter(x => !s || plain(x.c.n).includes(s)).map(x => `<button class="pk ${x.i === sel ? 'on' : ''}" data-i="${x.i}"><span class="flag" style="background:${esc(x.c.col)}"></span><b>${esc(x.c.n)}</b><small>${money(x.c.w.gdp)} · ${fmt(x.c.pop)} people</small></button>`).join('');
    box.querySelectorAll('.pk').forEach(b => b.onclick = () => { sel = +b.dataset.i; onPick(sel); draw(document.getElementById('pq').value); });
  };
  document.getElementById('pq').oninput = ev => draw(ev.target.value);
  draw('');
}
function G_DUMMY_OK(i) { const a3 = M.countries[i].a3; return !['MCO', 'SMR', 'LIE', 'AND'].includes(a3) || true; }
