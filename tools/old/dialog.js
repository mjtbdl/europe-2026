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
  h += `<h3 class="dh">Espionage</h3><div class="row"><div class="grow">Network ${net} of 100<small>${assigned} agents here · ${free} free · ${assigned ? `grows about ${rate.toFixed(1)} a month` : 'assign agents to build a network'}</small><div class="meter"><i style="width:${net}%"></i></div></div><button data-a="spy-" ${assigned ? '' : 'disabled'}>−</button><button data-a="spy+" ${free > 0 ? '' : 'disabled'}>+</button></div>`;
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
      if (a === 'spy+' || a === 'spy-') { Pol.spyAssign(P, c, assigned + (a === 'spy+' ? 1 : -1)); f = { t: `${spy.as[c]} agents now work in ${cname(c)}.`, k: 'info' }; }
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

