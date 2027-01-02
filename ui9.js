/* Europe 2026: screens of version 3.4. The path of the national ambition, goals of our own, bigger countries, what others want, the Gazette,
   the film of our history and new districts. The rules are in paths.js, stories.js and history.js */
'use strict';

// a window whose buttons are the same as on the pages (data-act)
const Win = {
  back: null,
  open(html, back) { this.back = back || null; UI.dialog(html + (back ? '<button class="opt" data-back><b>Back</b></button>' : ''), box => { box.querySelectorAll('[data-act]').forEach(e => e.onclick = ev => { ev.stopPropagation(); Act.tap(e.dataset.act, e.dataset, e); }); const b = box.querySelector('[data-back]'); if (b) b.onclick = () => back(); }); },
  opt: (act, label, sub, o = {}) => `<button class="opt ${o.cls || ''}" data-act="${act}" ${o.data || ''} ${no(o.off || '')}><b>${label}</b><span>${o.off ? esc(o.off) + '.' : sub}</span></button>`,
  meter: v => `<div class="meter"><i style="width:${pct(within(v, 0, 1))}"></i></div>`,
  name(title, value, sub, go) { UI.dialog(`<h2>${title}</h2><p class="muted">${sub}</p><div class="nm-in"><input id="nm" maxlength="28" autocomplete="off" value="${esc(value)}"></div><button class="opt pri" data-y><b>Agree</b></button><button class="opt" data-n><b>Not now</b></button>`, box => { box.querySelector('[data-y]').onclick = () => { const v = box.querySelector('#nm').value.trim(); if (!v) return; UI.closeDialog(); go(v); UI.render(); }; box.querySelector('[data-n]').onclick = () => UI.closeDialog(); }); },
};
// "party of the government" and the others: who is for it, who is against it
const PartyRows = (P, a) => G.pol[P].gov === 'aut' ? `<div class="muted">Nobody votes here. What counts is our legitimacy: ${Math.round(G.pol[P].legit)}.</div>` : Backing.parties(P, a).map(p => `<div class="row"><div class="grow"><b>${esc(p.x.n)}</b> ${p.x.s.toFixed(0)}%${p.x.g ? ' <span class="muted">governs</span>' : ''}<small>${esc((p.side < 0 ? worst(p.L) : best1(p.L)))}</small></div><b class="${p.side > 0 ? 'good' : p.side < 0 ? 'bad' : ''}">${p.side > 0 ? 'for it' : p.side < 0 ? 'against' : 'undecided'} ${WhyUI.num(p.s)}</b></div>`).join('');

/* the one line under the top bar: the open step of our ambition, and a tap goes to the place where we can act */
const GoalLine = {
  // where a step is done: the same places as the rows with › (Go)
  way(k) {
    const P = G.player, a = G.amb[P], ts = Ambition.targets(P).filter(t => isState(t) && t !== P), cl = G.dip.claims.filter(x => x.c === P && ts.includes(x.t)).sort((x, y) => y.step - x.step)[0], open = ts.filter(t => !Ambition.inCamp(P, t)).sort((x, y) => Pol.rel(P, y) - Pol.rel(P, x));
    const claim = () => (cl ? ['claim|' + cl.id, `Our claim: ${claimName(cl)}`] : ts.length ? [`country|${(ts.find(t => Pol.kinRegions(P, t).length) ?? ts[0])}|Claims`, 'Open a claim'] : null), friend = l => (l.length ? [`country|${l[0]}|Diplomacy`, `${cname(l[0])}: Relations`] : ['page|diplomacy|Countries', 'Choose a country']);
    const near = l => (l || Array.from({ length: NC() }, (_, t) => t)).filter(t => t !== P && isState(t) && G.ec[t]).sort((x, y) => Pol.rel(P, y) - Pol.rel(P, x));   // our best friends first
    if (k === 'strong') return ['page|military|Training', 'Train brigades']; if (k === 'budget') return ['page|economy|Budget', 'Budget']; if (k === 'science') return ['page|economy|Research', 'Research']; if (k === 'first') return ['page|economy|Investment', 'Investment programmes'];
    if (k === 'ties') return friend(near(a.k === 'union' ? a.t : null).filter(t => Pol.rel(P, t) < GOALV.steps.ties.from)); if (k === 'friends') return friend(near()); if (k === 'claim') return claim(); if (k === 'found') return ['page|diplomacy|Blocs', 'Blocs']; if (k === 'people') return null;
    if (['part', 'third', 'half', 'all'].includes(k)) { if (['kin', 'take', 'land'].includes(a.k)) return claim(); if (['restore', 'dominate'].includes(a.k)) return friend(open); if (a.k === 'bloc') return ['page|diplomacy|Blocs', 'Blocs']; if (a.k === 'economy' || a.k === 'top') return ['page|economy|Investment', 'Investment programmes']; if (enemiesOf(P).length) return ['page|diplomacy|Your wars', 'Our wars']; }
    return null;
  },
  row(k) { const w = this.way(k); return w ? Go.row(w[0], w[1], this.why(k, w)) : ''; },
  // why this place, in one line: a step that is about a country names it and says what it takes
  why(k, w) {
    const P = G.player, m = /^country\|(\d+)/.exec(w[0]), c = m ? +m[1] : -1, S = GOALV.steps; if (c < 0) return '';
    const r = Math.round(Pol.rel(P, c)); if (k === 'ties') return `Closest to ${S.ties.from}: relations ${sgn(r)}`; if (k === 'friends') return `Our best friend: relations ${sgn(r)}`; if (w[1] === 'Open a claim') return `Our people live in ${cname(c)}`; return `Part of our ambition: relations ${sgn(r)}`;
  },
  // where we stand, in two or three words
  state(x) {
    const P = G.player, a = G.amb[P], S = x.S, C = Path.CHECK[x.k], w = d => dateStr(G.day + Math.ceil(d)), aut = G.pol[P].gov === 'aut';
    switch (x.k) {
      case 'people': return aut ? `legitimacy ${Math.round(G.pol[P].legit)}, goal ${S.need}` : `votes ${Math.round(100 * Backing.share(P, a))}%, goal ${S.need}%`; case 'strong': case 'first': return `${Math.floor(100 * x.p)}%`;
      case 'budget': return `deficit ${deficitNow(P).toFixed(1)}%, goal ${S.need}%`; case 'science': return `${C.n(P, a)} of ${S.need}`; case 'ties': return `${C.n(P, a, S)} of ${C.need(a, S)}`; case 'found': return `${blocSize(P)} of ${S.need} members`; case 'friends': return 'no ally yet';
      case 'claim': { const cl = G.dip.claims.filter(c => c.c === P && Ambition.targets(P).includes(c.t)).sort((p, q) => q.step + q.prog - p.step - p.prog)[0]; if (!cl) return 'no claim yet'; let d = 0; for (let i = cl.step; i < S.need - 1; i++) d += LADDER[i].days * (i === cl.step ? 1 - (cl.prog || 0) : 1); const v = Pol.claimSpeed(P, cl); return `step ${claimStep(cl)} of ${S.need}${v > 0 && d > 0 ? ` · ${w(d / v)}` : ''}`; }
    }
    const left = a.k === 'hold' ? S.need * 1825 - (a.days || 0) : a.k === 'top' && a.days ? S.need * 730 - a.days : 0;
    if (left > 0 && (a.k !== 'hold' || G.so[P].stab >= 60)) return w(left); if (a.k === 'hold') return `stability ${Math.round(G.so[P].stab)}, goal 60`; return `${Math.floor(100 * Ambition.progress(P))}%${S.need < 1 ? `, goal ${Math.round(100 * S.need)}%` : ''}`;
  },
  step() { const P = G.player, k = G.amb && G.amb[P] && G.ec[P] && G.ambAsk != null ? Path.at(P) : null; return k ? Path.one(P, k) : null; },
  draw() {
    const e = $('goal'), t = performance.now(), key = G.day + '|' + G.player; if (key === this._k && t - this._t < 400) return; this._k = key; this._t = t; let h = ''; try { const x = this.step(); if (x) h = `${sign('goal')}<b>${esc(x.S.name)}</b><span>${esc(this.state(x))}</span>${OPENS}`; } catch (er) { console.error(er); }
    if (h !== this._h) { this._h = h; e.innerHTML = h; }
  },
  tap() { const x = this.step(); if (!x) return; const w = this.way(x.k); if (!w) return GoalUI.path(); Go.to(w[0]); const y = this.why(x.k, w); if (y) UI.notify(`${x.S.name}. ${y}`, 'info'); },
};

const GoalUI = {
  /* -------- the page Goals */
  ambition() {
    const P = G.player, a = G.amb[P]; if (!a) return ''; const at = Path.at(P), L = Path.list(P), s = at && L.find(x => x.k === at), n = L.filter(x => x.day != null).length, sides = Side.list(P), names = v => sides.filter(x => x[1] === v).map(x => cname(x[0]));
    return `<div class="row" data-act="path"><div class="grow"><b>National ambition${a.done ? ': fulfilled' : ''}</b><small>${esc(a.text)}</small>${s ? `<small>Step ${n + 1} of ${L.length}: ${esc(s.S.name)}. ${esc(s.now)}</small>${Win.meter(s.p)}` : a.done ? '<small>Choose what our country wants next.</small>' : ''}${names(-1).length ? `<small class="bad">In our way: ${esc(listTxt(names(-1)))}</small>` : ''}${names(1).length ? `<small class="good">They help us: ${esc(listTxt(names(1)))}</small>` : ''}</div>${OPENS}</div>`;
  },
  land() {
    const l = (G.lands || []); return l.map(L => { const k = Lands.look(L); return `<div class="row" data-act="land" data-id="${L.id}"><div class="grow"><b>${esc(Lands.title(L))}</b><small>${L.src === 'claim' ? 'From our claim' : 'Our own goal'} · step ${L.st + 1} of 3 · ${esc(k.now)}</small>${Win.meter(k.p)}</div>${OPENS}</div>`; }).join('');
  },
  bigger() { const P = G.player, l = Found.open(P), r = l.find(u => Found.ready(P, u)); return `<div class="row" data-act="found"><div class="grow"><b>${r ? `We can found ${esc(r.name)}` : 'Found a bigger country'}</b><small>${r ? 'All its land is ours and at home with us.' : l.length ? `${esc(l[0].name)}: ${pct(Found.share(P, l[0]))} of it is done` : 'Unite lands, then give them one name.'}</small></div>${OPENS}</div>`; },
  goal(g, i) {
    const D = GOALS[g.k]; return `<div class="row"><div class="grow"><b>${esc(D.n)}</b><small>${esc(D.text(g.d))}</small><small>${g.src ? `Asked for by ${esc(Goals.from(g))} · ` : ''}${esc(Goals.due(g))}${D.hint ? ' · ' + esc(D.hint) : ''}</small><small>Reward: ${esc(D.reward)}</small><small>If we miss it: ${esc(lowFirst(Goals.miss(g)))}</small>${Win.meter(Goals.progress(g))}</div><button data-act="refuse" data-k="${g.k}">Refuse</button></div>${GoalWay.html(g)}`;
  },
  /* -------- the path */
  path() {
    const P = G.player, a = G.amb[P], at = Path.at(P), share = Backing.share(P, a), off = Backing.canSpeak(a), rift = Backing.rift(P, a), speech = Win.opt('speech', 'Make the case for it', `Speeches for ${GOALV.speech.days} days: every party +${GOALV.speech.adds} points, fading slowly. Legitimacy −${GOALV.speech.legit}.`, { off });
    Win.open(`<h2>Our national ambition</h2><p>${esc(a.text)}</p>${Win.meter(Ambition.progress(P))}${!at || a.done ? '' : at === 'people' ? speech : GoalLine.row(at)}<h3 class="dh">The way there</h3>${Path.list(P).map(x => { const on = x.k === at, ok = x.day != null; return `<div class="row"><div class="grow"><b class="${ok ? 'good' : ''}">${ok ? '✓ ' : ''}${esc(x.S.name)}</b> <span class="muted">${x.S.where === 'home' ? 'at home' : 'abroad'}</span><small>${esc(x.text)}${ok ? (x.day > 0 ? ` Reached on ${dateStr(x.day)}.` : x.day === -2 ? ' We did not need it.' : ' True from the start.') : ` ${esc(x.now)}`}</small>${on ? Win.meter(x.p) : ''}${ok ? '' : `<small>Brings: ${esc(lowFirst(Gift.text(x.S.gives)))}</small>`}</div>${ok || on ? '' : '<span class="tag">later</span>'}</div>`; }).join('')}
      ${a.done ? '' : `<h3 class="dh">What the parties say: ${pct(share)} of the votes behind it</h3>${PartyRows(P, a)}<p class="muted">${this.backText(P, a)}</p>${rift.length ? `<p class="bad">${esc(listTxt(rift.map(x => x.x.n)))} governs with us and is against it: legitimacy −${GOALV.backing.rift} a month.</p>` : ''}
      ${at === 'people' ? '' : speech}`}
      ${this.sides(P)}<h3 class="dh">Another ambition</h3>${Win.opt('ambs', a.done ? 'Choose the next ambition' : 'Choose another ambition', a.done ? 'A bigger one can begin now.' : this.priceText('Giving this one up'), { cls: a.done ? 'pri' : '' })}`);
  },
  backText(P, a) { return Backing.LAND.includes(a.k) ? `With this support our claims climb ${pct(Math.abs(1 + GOALV.backing.claims * (Backing.share(P, a) - 0.5) - 1))} ${Backing.share(P, a) >= 0.5 ? 'faster' : 'slower'}, and a war for it begins with war support ${signed1(Math.round(GOALV.backing.war * (Backing.share(P, a) - 0.5)))}.` : 'When it is reached, the parties behind it win votes. When we give it up, the government loses some.'; },
  sides(c, head = true) { const l = Side.list(c); return l.length ? `${head ? '<h3 class="dh">Who takes a side</h3>' : ''}${l.map(([k, v]) => `<div class="row">${flag(k)}<div class="grow"><b class="${v > 0 ? 'good' : 'bad'}">${k === G.player ? 'We' : esc(cname(k))} ${v > 0 ? (k === G.player ? 'help' : 'helps') : (k === G.player ? 'stand in the way' : 'stands in the way')}</b><small>${esc(v > 0 ? best1(Side.why(k, c, 1)) : best1(Side.why(k, c, -1)))}</small></div></div>`).join('')}` : ''; },
  priceText: t => (Next.free(G.player) ? 'Another one costs nothing now.' : `${t}: ${esc(lowFirst(Gift.text(Next.price(G.player))))}.`),
  ambitions() {
    const P = G.player, l = Next.list(P); this.l = l; Win.open(`<h2>What should our country want?</h2>${G.amb[P].done ? '' : `<p class="muted">Now: ${esc(G.amb[P].text)} ${this.priceText('Giving it up')}</p>`}${l.map((o, i) => `<button class="opt" data-act="amb1" data-i="${i}"><b>${esc(o.name)}</b><span>${esc(o.a.text)}<br>${o.share != null ? `${pct(o.share)} of the votes · ` : ''}for it: ${esc(lowFirst(best1(o.L)))} · against: ${esc(lowFirst(worst(o.L)))}</span></button>`).join('')}`, () => this.path());
  },
  one(i) {
    const P = G.player, o = this.l[i], a = o.a, was = G.amb[P], b = { ...a, gdp0: G.ec[P].gdp, n0: ownHexes(P).length, tech0: G.ec[P].tech.length, st: {} }; let steps; G.amb[P] = b; Ambition._m = null; try { steps = Path.list(P); } finally { G.amb[P] = was; Ambition._m = null; }
    Win.open(`<h2>${esc(o.name)}</h2><p>${esc(a.text)}</p>${WhyUI.list(o.L)}<h3 class="dh">The way there</h3>${steps.map(x => `<div class="row"><div class="grow"><b>${esc(x.S.name)}</b><small>${esc(x.text)} ${esc(x.now)}</small></div></div>`).join('')}<h3 class="dh">What the parties say</h3>${PartyRows(P, a)}${Win.opt('ambGo', 'This is what we want', was.done || Next.free(P) ? 'It begins today.' : this.priceText('The old ambition ends'), { cls: 'pri', data: `data-i="${i}"` })}`, () => this.ambitions());
  },
  /* -------- goals on land */
  landWin(id) {
    const P = G.player, L = Lands.all().find(x => x.id === id); if (!L) return; const k = Lands.look(L), a = Lands.aim(L), V = GOALV.lands, off = Backing.canSpeak(L);
    Win.open(`<h2>${esc(Lands.title(L))}</h2><p>${esc(k.text)}</p><p class="muted">${esc(k.now)}</p>${Win.meter(k.p)}<h3 class="dh">The way there</h3>${Lands.STEP.map((s, i) => `<div class="row"><div class="grow"><b class="${i < L.st ? 'good' : ''}">${i < L.st ? '✓ ' : ''}${V[s].name} ${esc(Lands.name(L))}</b><small>${['By a deal, a vote or a war.', 'All of it, for a year.', `Unrest under ${V.people.unrest}, integration ${V.people.integration}% or more.`][i]} Brings: ${esc(lowFirst(Gift.text(V[s].gives)))}</small></div></div>`).join('')}
      ${L.st ? '' : `<h3 class="dh">What the parties say: ${pct(Backing.share(P, a))} of the votes behind it</h3>${PartyRows(P, a)}<p class="muted">${this.backText(P, a)}</p>${L.src === 'own' ? Win.opt('speech', 'Make the case for it', `Speeches for ${GOALV.speech.days} days: every party +${GOALV.speech.adds} points, fading slowly. Legitimacy −${GOALV.speech.legit}.`, { off, data: `data-id="${id}"` }) : ''}`}
      ${Win.opt('goLand', 'Show it on the map', '', { data: `data-h="${Lands.hexes(L)[0]}"` })}${!L.st && isState(L.t) ? Win.opt('country', `Open ${esc(cname(L.t))}`, 'Deals, claims, pressure and war.', { data: `data-c="${L.t}"` }) : ''}${L.src === 'own' ? Win.opt('dropLand', 'Give this goal up', L.st ? 'Nothing is lost.' : `Legitimacy −${V.drop.legit}, nationalists −${V.drop.nationalists}.`, { cls: 'warn', data: `data-id="${id}"` }) : `<p class="muted">This goal ends when we give up the claim.</p>${(cl => (cl ? Go.claim(cl) : ''))(G.dip.claims.find(x => x.c === P && Lands.same(L, { scope: claimScope(x), region: x.region, dist: x.dist, t: x.t })))}`}`);
  },
  // from the card of a hex: which land, and what follows
  setWin(h, scope) {
    const P = G.player, t = G.owner[h], o = { scope, region: M.region[h], dist: M.district[h], t: scope === 'country' ? (isState(M.country[h]) ? M.country[h] : t) : t }, off = Lands.no(o), S = GOALV.lands.say, name = Lands.name(o), hs = M.playable.filter(x => Lands.in(o, x)), a = { k: 'own', t: [o.t], hs, own: true, id: 'n' + scope + h }, s = Backing.share(P, a), fear = Causes.odds(P, o.t);
    Win.open(`<h2>${flag(t)}A goal of our own</h2><div class="btns">${[['district', 'District'], ['region', 'Region'], ['country', 'Country']].map(([k, n]) => `<button data-act="setLand" data-h="${h}" data-k="${k}" class="${scope === k ? 'pri' : ''}">${n}</button>`).join('')}</div><p style="margin-top:8px"><b>${esc(name)}</b>: ${hexesTxt(hs.length)}${isState(t) ? `, held by ${esc(cname(t))}` : ''}.</p>
      ${off ? `<p class="muted">${esc(off)}.</p>` : `<h3 class="dh">What the parties say: ${pct(s)} of the votes behind it</h3>${PartyRows(P, a)}<p class="muted">${this.backText(P, a)}</p><h3 class="dh">What follows</h3>${[isState(o.t) && repRow(`Relations with ${cname(o.t)}`, Pol.rel(P, o.t), Math.max(-100, Pol.rel(P, o.t) - S.relations), -1), repRow('World tension', Math.round(G.dip.tension), Math.round(Math.min(100, G.dip.tension + S.tension)), -1), isState(o.t) && repRow('Our army against theirs', '', fear.ratio >= 1 ? `${Math.min(9, fear.ratio).toFixed(1)} to 1` : `1 to ${Math.min(99, 1 / Math.max(0.01, fear.ratio)).toFixed(1)}`, Math.sign(fear.ratio - 1))].filter(Boolean).map((x, i) => Slip.row(x, i, true)).join('')}<p class="muted">They will look for friends against us. The goal is no claim and no reason for war.</p>`}
      ${Win.opt('setGo', 'This is our goal', 'Then: take it, hold it for a year, win its people.', { cls: 'pri', off, data: `data-h="${h}" data-k="${scope}"` })}`);
  },
  /* -------- choosing goals */
  offers() { const l = Goals.offers(); Win.open(`<h2>Choose a goal</h2><p class="muted">Each goal pays when it is reached. A promise that we miss costs more than a no.</p>${l.length ? l.map(g => { const D = GOALS[g.k]; return `<button class="opt" data-act="takeGoal" data-k="${g.k}"><b>${esc(D.n)}</b><span>Asked for by ${esc(Goals.from(g))}. ${esc(D.text(g.d))}<br>Reward: ${esc(D.reward)}</span></button>`; }).join('') : '<div class="muted">Nobody asks for anything new this month.</div>'}`); },
  refuse(k) { const g = G.goals.find(x => x.k === k); if (!g) return; const p = Gift.text(Goals.price(g)); TableUI.ask(`Refuse ‘${esc(GOALS[k].n)}’?`, `<p>${esc(Goals.from(g)[0].toUpperCase() + Goals.from(g).slice(1))} asked for it.</p><p class="muted">${p ? esc(p) + '.' : 'It costs nothing.'}${g.src === 'party' ? ` Our leading party loses about ${+(LETDOWN / 2).toFixed(1)} points at the next vote.` : ''} Another goal can take its place.</p>`, [['Refuse it', '', () => Act.run({ t: `Goal refused: ${GOALS[k].n}`, main: 'legit' }, () => Goals.refuse(g)), 'warn'], ['Keep it', '']]); },
  /* -------- a bigger country */
  found() {
    const P = G.player, l = Found.open(P), own = Found.get('own'), all = [...l, ...[own, Found.get('europe')].filter(u => ((G.found || {})[P] || {}).id !== u.id)];
    Win.open(`<h2>A bigger country</h2><p class="muted">Unite the lands by deals, votes, a common will or war. When their people are at home with us, we give the new country its name.</p>${all.map(u => { const n = Found.needs(P, u), ok = Found.ready(P, u); return `<h3 class="dh">${esc(u.id === 'own' ? 'A country of our own making' : u.name)}</h3>${u.text ? `<div class="muted">${esc(u.text)}</div>` : ''}${n.map(x => `<div class="row"><div class="grow"><b class="${x.ok ? 'good' : ''}">${x.ok ? '✓ ' : ''}${esc(x.n)}</b><small>${esc(x.now)}</small>${x.ok ? '' : Win.meter(x.v)}</div>${!x.ok && x.whole && isState(x.k) && x.k !== P ? `<button data-act="uniteAsk" data-c="${x.k}">Ask them to join</button>` : ''}</div>`).join('')}${ok ? Win.opt('foundIt', `Found ${esc(u.id === 'own' ? 'it' : u.name)}`, 'See what follows.', { cls: 'pri', data: `data-id="${u.id}"` }) : ''}`; }).join('')}`);
  },
  foundIt(id) {
    const P = G.player, u = Found.get(id), F = GOALV.found, foes = Found.next(P, u), go = n => Act.run({ t: `${n} is founded` }, () => { Found.now(P, id, n); if (G.amb[P].done) setTimeout(() => this.ambitions(), 400); });
    Win.name(`Found ${esc(u.name || 'a new country')}`, u.name || `Greater ${cname(P)}`, `${esc(Gift.text(Found.gifts()))}, integration +${F.integrationGives}% in all new land.${foes.length ? ` ${esc(listTxt(foes.map(cname)))} will fear to be next: relations −${F.relations}.` : ''} Afterwards our country can choose a bigger ambition. What shall its name be?`, go);
  },
  /* -------- another country: what it wants, and we help or block it */
  country(c) {
    const P = G.player, a = G.amb && G.amb[c]; if (!a) return ''; const me = Side.of(P, c), about = Ambition.targets(c).includes(P), no2 = Unite.no(P, c), row = (v, l, on) => (me === v ? Cards.row('side', on, '', { data: `data-v="${v}"` }) : Cards.row('side', l, Side.no(P, c, v) ? Cards.miss(Side.no(P, c, v)) : v > 0 ? `${money(Side.money(P, c) * 12)} a year` : '', { data: `data-v="${v}"`, off: Side.no(P, c, v) }));
    return `<h3 class="dh">Goal</h3><div class="row"><div class="grow"><b class="${about && !a.done ? 'bad' : ''}">${esc(a.text)}</b><small>${a.done ? `Fulfilled on ${dateStr(a.done)}` : `${pct(Ambition.progress(c))} done`}</small>${a.done ? '' : Win.meter(Ambition.progress(c))}</div></div>${this.sides(c, false)}${a.done ? '' : row(1, 'Help their goal', 'Stop helping their goal') + row(-1, 'Block their goal', 'Stop blocking their goal')}${Cards.row('unite', 'Ask them to join us', no2 ? Cards.miss(no2) : Cards.yes({ ok: Causes.sum(Unite.why(P, c)) > 0 }), { off: no2 })}`;
  },
  /* -------- districts */
  district(h) {
    const P = G.player, all = Econ2.patch(P, h), one = this.whole === false ? [h] : all, ds = Econ2.choices(P, one), nm = `New ${(M.placeAt.get(h) || { n: placeOf(h) }).n}`; this.dh = [h, one];
    Win.open(`<h2>Another district</h2><p>This land is fully integrated. It can become a part of our own districts.</p>${all.length > 1 ? `<div class="btns"><button data-act="distAll" data-h="${h}" data-v="1" class="${one.length > 1 ? 'pri' : ''}">All ${hexesTxt(all.length)}</button><button data-act="distAll" data-h="${h}" data-v="" class="${one.length > 1 ? '' : 'pri'}">Only this hex</button></div>` : ''}${ds.map(d => Win.opt('distGo', `${esc((M.districts[d] || { n: '?' }).n)} district`, `Unrest there −8. A claim on its old district no longer covers it.`, { data: `data-d="${d}"` })).join('')}${ds.length ? '' : '<p class="muted">None of our own districts lies next to it.</p>'}${Win.opt('distGo', `A new district: ${esc(nm)}`, 'Unrest there −8.', { data: 'data-d="-1"', off: one.length < hexesOf(6) ? `A new district needs ${hexesOf(6)} hexes together, here are ${one.length}` : '' })}`);
  },
  /* -------- the Gazette */
  gazette() {
    const z = Gazette.load(), V = GOALV.gazette; if (!z.l.length) return Win.open(`<h2>${V.name}</h2><p class="muted">The first issue comes on the 1st of next month.</p>`); z.seen = 1; const kind = x => V.kinds[x.kind] || { money: 'Economy', mood: 'Europe' }[x.kind] || 'News';
    Win.open(`<h2>News of the month</h2><div class="gz"><div class="gzh">${V.name}</div><div class="gzd">Issue ${z.n} · ${dateStr(z.d)}</div>${z.l.map((x, i) => { const [t, ...more] = x.t.split(/(?<=[a-z0-9])\. (?=[A-Z])/); return `<div class="gza ${i ? '' : 'lead'}"><small>${esc(kind(x))}${x.quiet ? '' : ' · ' + dateStr(x.d)}</small><b>${x.cs.length ? flag(x.cs[0]) : ''}${esc(t)}</b>${more.length ? `<p>${esc(more.join('. '))}.</p>`.replace('..', '.') : ''}${x.re ? `<small class="good">We said: ${esc(React.label(x.re, x))}</small>` : React.can(x).length ? `<div class="btns">${React.can(x).map(k => `<button data-act="react" data-i="${i}" data-k="${k}">${esc(React.label(k, x))}</button>`).join('')}</div>` : ''}${x.h >= 0 ? `<button class="link" data-act="goLand" data-h="${x.h}">Show the place</button>` : ''}</div>`; }).join('')}</div>`);
  },
};

/* ---------------------------------------------------------------- the film of our history: who held which land, month by month */
const Film = {
  on: false, t: 0, timer: 0,
  open() {
    if (!History._l || (G.hist && !G.hist.y.length)) History.record(); const H = History.load(); this.H = H; this.months = H.y.length ? H.y : [[G.day, G.player, G.ec[G.player].gdp, G.so[G.player].stab, ownHexes(G.player).length, 0]]; this.i = 0; this.at = 0; this.a = null;
    Win.open(`<h2>${G.spec ? 'The history of Europe' : 'Our history'}</h2><div class="film"><canvas id="fc"></canvas></div><div class="btns"><button data-act="filmPlay" class="pri" id="fp">Play</button><b id="fd" style="align-self:center;flex:1;text-align:right"></b></div><input type="range" id="fs" min="0" max="${this.months.length - 1}" value="0" aria-label="Month" style="width:100%"><div id="fn"></div><h3 class="dh">Output and stability</h3><canvas id="fg"></canvas><div class="muted" id="fl"></div><h3 class="dh">What happened</h3><div id="fe"></div>`);
    $('mbox').classList.add('film1'); this.fit(); $('fs').oninput = e => { this.stop(); this.show(+e.target.value); }; this.show(this.months.length - 1); $('fs').value = this.months.length - 1;
  },
  fit() {
    const c = $('fc'), P = G.player, hs = M.playable; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (const h of hs) { x0 = Math.min(x0, M.X[h]); x1 = Math.max(x1, M.X[h]); y0 = Math.min(y0, M.Y[h]); y1 = Math.max(y1, M.Y[h]); } const w = c.clientWidth || 300, k = w * 2 / (x1 - x0 + M.HEX * 2), H = Math.round((y1 - y0 + M.HEX * 2) * k); c.width = w * 2; c.height = H; c.style.height = H / 2 + 'px'; this.k = k; this.x0 = x0 - M.HEX; this.y0 = y0 - M.HEX; this.a = null;
  },
  // only hexes that change are drawn again
  map(day) {
    const D = this.H.d, x = $('fc').getContext('2d'), s = Math.max(2, M.HEX * this.k * 1.2), dot = (h, o) => { const c = M.colRGB[o] || [120, 120, 120]; x.fillStyle = o === G.player ? '#d2694a' : `rgb(${c.map(v => Math.round(v * 0.82)).join()})`; x.fillRect((M.X[h] - this.x0) * this.k - s / 2, (M.Y[h] - this.y0) * this.k - s / 2, s, s); };
    if (!this.a || day < this.day) { this.a = History.first(); this.n = 0; x.fillStyle = '#1f2b33'; x.fillRect(0, 0, 1e4, 1e4); for (; this.n < D.length && D[this.n][0] <= day; this.n++) History.play(this.a, D[this.n]); for (const h of M.playable) dot(h, this.a[h]); }
    else for (; this.n < D.length && D[this.n][0] <= day; this.n++) { const d = D[this.n]; History.play(this.a, d); for (let i = 1; i < d.length; i += 3) for (let q = 0; q < d[i + 1]; q++) dot(d[i] + q, d[i + 2]); } this.day = day;
  },
  graph() {
    const c = $('fg'), l = this.months, w = c.clientWidth || 300; c.width = w * 2; c.height = 160; c.style.height = '80px'; const x = c.getContext('2d'), g = l.map(m => m[2]), a = Math.min(...g) * 0.98, b = Math.max(...g) * 1.02, X = i => (l.length < 2 ? w : i / (l.length - 1) * (w * 2 - 8) + 4), line = (f, col) => { x.strokeStyle = col; x.lineWidth = 4; x.beginPath(); l.forEach((m, i) => (i ? x.lineTo : x.moveTo).call(x, X(i), 152 - f(m) * 144)); x.stroke(); };
    x.clearRect(0, 0, 1e4, 1e4); line(m => m[3] / 100, '#7fa3b8'); line(m => (m[2] - a) / Math.max(1e-6, b - a), '#f3f1ec'); x.fillStyle = '#ffffff66'; x.fillRect(X(this.i) - 1, 0, 2, 160);
  },
  show(i) {
    if (!$('fc')) return this.stop(); this.i = i; const m = this.months[i], day = i ? m[0] : Math.min(m[0], this.months.length > 1 ? m[0] : 1e9), l = this.H.ev.filter(e => e[0] <= day && e[0] > day - 366).slice(-6).reverse(), f = this.months[0]; this.map(day); this.graph(); $('fd').textContent = dateStr(day); $('fs').value = i;
    $('fl').innerHTML = `<span style="color:#f3f1ec">■</span> Output ${money(m[2])}, <span style="color:#7fa3b8">■</span> stability ${m[3]}`; $('fn').innerHTML = `<div class="muted">${G.spec ? `Countries: ${m[4]}` : `${esc(cname(m[1]))}: ${hexesTxt(m[4])}`}${!G.spec && m[4] !== f[4] ? ` (${signed1(m[4] - f[4])} since the start)` : ''}${m[5] ? ` · place ${m[5]} in Europe` : ''}</div>`;
    $('fe').innerHTML = l.length ? l.map(e => `<div class="row"><div class="grow"><small>${dateStr(e[0])}</small>${esc(e[1])}</div></div>`).join('') : '<div class="muted">A quiet year.</div>';
  },
  play() { if (this.timer) return this.stop(); if (this.i >= this.months.length - 1) this.show(0); $('fp').textContent = 'Pause'; const step = Math.max(60, Math.min(500, 20000 / this.months.length)); this.timer = setInterval(() => { if (!$('fc') || !$('modal').classList.contains('show') || this.i >= this.months.length - 1) return this.stop(); this.show(this.i + 1); }, step); },
  stop() { clearInterval(this.timer); this.timer = 0; const b = $('fp'); if (b) b.textContent = 'Play'; },
};

Object.assign(ACT, {
  path: () => GoalUI.path(), ambs: () => GoalUI.ambitions(), amb1: d => GoalUI.one(+d.i), ambGo: d => { const o = GoalUI.l[+d.i]; UI.closeDialog(); Act.run({ t: 'A new national ambition', main: 'legit', note: o.a.text }, () => Next.take(G.player, o.a)); UI.render(); },
  speech: d => { UI.closeDialog(); Act.run({ t: 'We make the case for our goal', main: 'legit' }, () => { const L = d.id && Lands.all().find(x => x.id === +d.id); Gift.run(G.player, { legit: -GOALV.speech.legit }); Ops.start({ k: 'speech', c: G.player, t: G.player, ...(L ? { l: L.id, n: Lands.name(L) } : {}), days: GOALV.speech.days }); }); UI.render(); },
  land: d => GoalUI.landWin(+d.id), dropLand: d => { const L = Lands.all().find(x => x.id === +d.id); UI.closeDialog(); if (L) Act.run({ t: `Goal given up: ${Lands.name(L)}`, main: 'legit' }, () => Lands.drop(L, L.st > 0)); UI.render(); },
  setLand: d => GoalUI.setWin(+d.h, d.k), setGo: d => { const h = +d.h, t = G.owner[h], o = { scope: d.k, region: M.region[h], dist: M.district[h], t: d.k === 'country' && isState(M.country[h]) ? M.country[h] : t }; UI.closeDialog(); if (!Lands.no(o)) Act.run({ t: `Our goal: ${Lands.name(o)}`, c: o.t, fw: ['page|events|Goals', 'All our goals'] }, () => Lands.set(o)); UI.render(); },
  goLand: d => { UI.closeDialog(); UI.close(); ACT.goHex(d); }, offers: () => GoalUI.offers(), takeGoal: d => { UI.closeDialog(); const g = Goals.take(d.k); UI.notify(g ? `New goal: ${GOALS[g.k].n}` : 'This goal is not possible any more', 'info'); UI.render(); }, refuse: d => GoalUI.refuse(d.k),
  found: () => GoalUI.found(), foundIt: d => GoalUI.foundIt(d.id), uniteAsk: d => Cards.show(() => CCARD.unite(+d.c), {}, () => { CountryExtra.on.unite(+d.c); UI.render(); }), gazette: () => { GoalUI.gazette(); UI.render(); }, react: d => { const x = Gazette.load().l[+d.i]; TableUI.ask(esc(React.label(d.k, x)), `<p>${esc(x.t)}.</p><p class="muted">${esc(React.effect(d.k, x))}</p>`.replace('..', '.'), [['Say it', '', () => { Act.run({ t: React.label(d.k, x) }, () => Gazette.react(+d.i, d.k)); }, 'pri'], ['Say nothing', '']]); },
  film: () => Film.open(), filmPlay: () => Film.play(),
  distWin: d => { GoalUI.whole = true; GoalUI.district(+d.h); }, distAll: d => { GoalUI.whole = !!d.v; GoalUI.district(+d.h); }, distGo: d => { const [h, hs] = GoalUI.dh, k = +d.d, go = n => { Act.run({ t: `${hexesTxt(hs.length)} move${hs.length > 1 ? '' : 's'} to ${n || M.districts[k].n}`, main: 'unrest' }, () => Econ2.move(G.player, hs, k, n)); showHex(h); }; if (k < 0) Win.name('A new district', `New ${(M.placeAt.get(h) || { n: placeOf(h) }).n}`, `${hexesTxt(hs.length)}. What shall it be called?`, go); else { UI.closeDialog(); go(); } },
});
for (const k of ['path', 'ambs', 'amb1', 'land', 'setLand', 'offers', 'refuse', 'found', 'foundIt', 'gazette', 'react', 'film', 'filmPlay', 'distWin', 'distAll', 'goLand']) Tap.LOOK += `,[data-act=${k}]`;
{ const sh = showHex; showHex = function (h) { sh(h); const card = $('card'), P = G.player; if (h < 0 || M.ctype[h] !== 2 || !card.classList.contains('show')) return; const l = []; if (G.spec) return; if (G.owner[h] !== P) l.push(['Make it our goal', () => GoalUI.setWin(h, 'region')]); else if (Econ2.canRedraw(P, h)) l.push(['Another district', () => ACT.distWin({ h })]); for (const [t, f] of l) { const d = document.createElement('div'); d.className = 'btns'; d.innerHTML = `<button>${t}</button>`; d.firstChild.onclick = f; card.appendChild(d); } }; }
Object.assign(CountryExtra.on, {
  side(c, b) { const P = G.player, v = +b.dataset.v, on = Side.of(P, c) === v; Act.run({ t: on ? `We stop ${v > 0 ? 'our help' : 'blocking them'}` : v > 0 ? `We help ${cname(c)}` : `We stand in the way of ${cname(c)}`, c }, () => (on ? Side.stop(P, c) : Side.start(P, c, v))); return null; },
  unite(c) { Act.run({ t: `${cname(c)} will vote on joining us`, c }, () => Unite.ask(G.player, c)); return null; },
});
