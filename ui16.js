/* Europe 2026, 5.13: pages that begin with what we can do (5.13). The sliders of the Budget before its reports, news in three sizes, who says yes on top of
   the peace table, what a country wants and fears, and the border after a declaration of war */
'use strict';

/* ---------------------------------------------------------------- Budget: sliders first, then our problems, then the reports */
const BudgetUI = {
  // the parts of a page: [heading or '', html]
  parts(h) { return h.split(/(?=<h3)/).map(s => [(/^<h3[^>]*>([^<]*)/.exec(s) || [, ''])[1], s]); },
  order(h) {
    const l = this.parts(h), pick = n => { const i = l.findIndex(x => x[0].startsWith(n)); return i < 0 ? '' : l.splice(i, 1)[0][1]; }, bud = pick('Budget'), bad = pick('Our biggest'), over = pick('Overview'), first = l.length && !l[0][0] ? l.shift()[1] : '';
    if (!bud) return h; const head = bud.indexOf('</h3>') + 5;
    return bud.slice(0, head) + this.sum() + bud.slice(head) + bad + over + first + l.map(x => x[1]).join('');
  },
  // the result of all sliders in one line, and the way down to the problems
  sum() {
    const P = G.player, e = G.ec[P], b = Res.budget(P).balance || 0, n = Worry.list().length;
    return `<div class="row bsum"><div class="grow"><b class="${b < 0 && -b / e.gdp > 0.03 ? 'bad' : ''}">${b >= 0 ? 'Surplus' : 'Deficit'} ${money(Math.abs(b))} a year</b><small>${Math.abs(b / e.gdp * 100).toFixed(1)}% of GDP</small></div>${n ? `<button data-act="worryTo">${n} problem${n > 1 ? 's' : ''}</button>` : ''}</div>`;
  },
};
{ const f = UI.p_economy; UI.p_economy = function () { return BudgetUI.order(f.call(this)); }; }
ACT.worryTo = () => { const h = [...$('pbody').querySelectorAll('h3')].find(x => x.textContent.startsWith('Our biggest')); if (h) h.scrollIntoView({ block: 'start' }); };

/* ---------------------------------------------------------------- News: ours large, next door as before, the rest of Europe small */
const NewsUI = {
  all: {}, MOST: { ours: 12, near: 8, far: 8 }, NAME: { ours: 'Our country', near: 'Next door', far: 'Europe' },
  // who a line is about, from its words: lines of old saves have nothing else
  where(e, S) { const c = S.by.exec(e.t); if (S.us.test(c ? c[0] : e.t)) return 'ours'; return S.near.test(e.t) ? 'near' : 'far'; },
  names() {
    const P = G.player, x = l => l.map(c => cname(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), near = Array.from({ length: NC() }, (_, c) => c).filter(c => c !== P && isState(c) && News.how([c]) === 'near');
    return { by: new RegExp(`^(${x(Array.from({ length: NC() }, (_, c) => c).filter(c => c !== P))}):`, 'u'), us: new RegExp(`\\b(we|us|our|ours)\\b|(^|[^\\p{L}])(${x([P])})(?![\\p{L}])`, 'iu'), near: near.length ? new RegExp(`(^|[^\\p{L}])(${x(near)})(?![\\p{L}])`, 'u') : /$^/ };
  },
  html() {
    if (!G.log.length) return '<div class="muted">Nothing yet.</div>'; const S = this.names(), L = { ours: [], near: [], far: [] }; for (const e of G.log.slice(0, 200)) L[this.where(e, S)].push(e);
    return Object.keys(L).filter(k => L[k].length).map(k => {
      let head = null; const l = L[k], n = this.all[k] ? l.length : this.MOST[k];
      return `<h4 class="nh">${this.NAME[k]}</h4>${l.slice(0, n).map(e => { const d = e.d === head ? '' : `<small>${dateStr(head = e.d)}</small>`; return `<div class="row news ${k} ${e.k}" ${e.h >= 0 ? `data-act="goHex" data-h="${e.h}"` : ''}><div class="grow">${d}${esc(e.t)}</div>${e.h >= 0 ? OPENS : ''}</div>`; }).join('')}${l.length > this.MOST[k] ? `<div class="btns"><button data-act="newsAll" data-k="${k}">${this.all[k] ? 'Show fewer' : `Show ${l.length - n} more`}</button></div>` : ''}`;
    }).join('');
  },
};
ACT.newsAll = d => { NewsUI.all[d.k] = !NewsUI.all[d.k]; UI.render(); };

/* ---------------------------------------------------------------- the peace table: who says yes, always in sight */
const DealTop = {
  html(c, ev, deal, cap) {
    const P = G.player, one = (k, ok, t = '') => `<div class="dw ${ok ? 'ok' : 'no'}">${flag(k)}<b>${ok ? 'Yes' : 'No'}</b>${t}</div>`;
    const S = deal.allies || [], R = S.length ? Table.shares(c, [P, ...S]) : [], veto = ev.veto && ev.veto.no ? ev.veto.k : -1;
    return `<div class="dws">${one(c, cap || ev.ok || (ev.veto && ev.veto.no && Peace.evaluate({ ...deal, allies: [] }).ok))}${S.map(k => one(k, k !== veto && (Table.kind(k, c) === 'support' || Causes.sum(Table.opinion(deal, k, R)) >= 0))).join('')}</div>`;
  },
};

/* ---------------------------------------------------------------- what a country wants, and whom it fears */
const Aims = {
  text(c) {
    if (!isState(c)) return ''; const P = G.player, cl = G.dip.claims.filter(x => x.c === c).sort((a, b) => b.step - a.step), w = [...new Set(cl.map(claimName))].slice(0, 2), f = Causes.fear(c), n = k => (k === P ? 'us' : cname(k)), l = [];
    if (w.length) l.push(`Wants ${listTxt(w)}.`); if (f && f.v >= 0.6 && Pol.rel(c, f.k) < 25) l.push(`Fears ${n(f.k)}.`); return l.join(' ');
  },
};

/* ---------------------------------------------------------------- the declaration of war ends at the border */
const Border = {
  // the middle of the border with e, else the place of ours that is closest to it
  at(e) {
    const P = G.player, b = borderHex(P, e), xs = ownHexes(P); if (b >= 0) return b; if (!xs.length) return -1;
    const cap = homeCap(e), d = h => hexDist(h, cap); return xs.reduce((a, h) => (d(h) < d(a) ? h : a));
  },
  show(e) { const h = this.at(e); if (h < 0) return; UI.close(); hideCard(); Wanted.was = Wanted.at = null; Look.was = Look.at = null; centerOn(h, Math.max(View.s, 22 * STEP * View.dpr / M.HEX)); Front.t = -1e9; dirtyMap = true; },
};

/* ---------------------------------------------------------------- a picture on the cards: scenes, no real persons. Made with ElevenLabs, kept in data/art.
   Only a card that has room for it gets one: the answers never leave the screen for a picture */
const Art = {
  // The title of a card says which picture it gets. Every other card has none: better none than a wrong one
  KEY: [
    // war and peace
    ['border', / (declares war|is attacked)$|^Shots at the border$/], ['farewell', / (calls us to war|calls for help|counts on us)$/],
    ['arming', /^The coalition is arming$|^A coalition forms against us$/],
    ['ultimatum', /^(Ultimatum of |The last day: ultimatum of |A broken deal$|Broken peace terms$)| (threatens us with war|threatens to stop our energy|makes demands|demands an apology|provokes us|refuses|does not give in)$/],
    ['passage', / asks for passage$/], ['aid', / asks for help$/], ['prisoners', / offers to exchange prisoners$/],
    // snow lies in this one
    ['deserters', /^Soldiers are deserting$/, () => [10, 11, 0, 1, 2].includes(month())], ['generals', /^(The generals want more|Soldiers are deserting|After the failed coup)$/],
    ['ceasefire', /^(Both sides are worn out|The rebels have no soldiers left)$| (offers a ceasefire|asks for peace|gives up|wants to go home|want to go home|wants to end the war)$/],
    ['conference', /^Peace conference: | (offers peace|demands terms|offers to make peace)$/],
    ['fallen', / has fallen$|^(The war is lost|We cannot go on|The government leaves the capital)$|^The end of /], ['arms', /^(War profits|An arms dealer calls)$/],
    // other countries
    ['alliance', / (asks for an alliance|proposes an alliance|offers a non-aggression pact|asks us to stand with it)$/], ['trade', / proposes a trade agreement$/],
    ['talks', /^Talks (on|with) | (offers a deal|offers something else|has a wish|wants its land back|waits for its reward)$/],
    ['assembly', /^A new trade union in Europe$| asks for sanctions on |: (free trade|customs union|common market|common money|common defence)\?$/],
    ['loan', / (offers a loan|wants to buy a loan|does not pay)$/], ['secret', /^(A secret deal|Our secret deal is out|Money for protests)$|^An officer from | pays /],
    ['spies', /^(Our agents arrested in |We caught spies from |Two suspects$|A man with a hard drive$|Spies caught$|Citizens arrested$)/],
    ['cable', /^(Who cut the cables\?|Anchor marks on the seabed|A cable is cut|The truth about the sabotage)$/], ['pipeline', /^(Another pipeline is cut|Sabotage)$/],
    ['jets', /^Jets in the airspace$/], ['drones', /^A drone strike$/], ['cyber', /^Cyber attack$/], ['seized', /^A ship is seized$/], ['proof', /^We found who did it$/], ['kin', /^Our people in /], ['archive', /^The archives are silent$/], ['fall', /^We have fallen to /],
    ['refugees', /^(Refugees from |Migrants pushed over the border$)/], ['boats', /^Boats in the sea$/],
    // the state
    ['office', /^You lead |^(What does our country want\?|Your cabinet sets a priority|A new capital)$|^A new regime: |^Our claim on .+ is ripe$/], ['goal', /^(Our national ambition is fulfilled$|We are now a )/],
    ['election', /^(Election results|Election on .+|The promised elections|Scotland wants another vote)$|^A new government: | (demands a referendum|votes to stay|stays in power)$/],
    ['rally', /^Opposition rally$|^A new party: | leaders want language rights$/], ['parliament', /^(Coalition crisis|Pension reform|The constitutional change failed)$/],
    ['scandal', /^(Corruption scandal|Vote rigging exposed)$/], ['journalist', /^A journalist goes too far$/], ['throne', /^(The king is dead|Calls to bring back the king)$/],
    ['coup', /^(The army takes power|Rival officers take over|A plot is crushed)$/], ['civilwar', /^(Civil war|A civil war is near)$|^Uprising in /], ['revolution', /^Revolution in the streets$/],
    ['independence', / (breaks away|votes to leave)$|^Catalonia pushes again$/], ['protest', /^(Mass protests|Families of soldiers protest|Veterans demand pensions)$/],
    // life at home
    ['strike', /^General strike$/], ['prices', /^Energy prices jump$/], ['bank', /^(Banking crisis|We are bankrupt|We will be bankrupt)$/], ['layoffs', /^(Car makers cut jobs|Long queues at the job centres)$/], ['leaving', /^The young are leaving$/],
    ['flood', /^Floods in /], ['fire', /^Wildfires in /], ['quake', /^Earthquake near /], ['drought', /^Drought$/], ['harvest', /^A record harvest$/], ['flu', /^A new flu spreads$/],
    // snow here too
    ['blackout', /^The grid is failing$/, () => [11, 0, 1].includes(month())],
    ['invest', /^A big investment offer$/], ['tourists', /^Tourists are back$/], ['lab', /^A research breakthrough$/], ['gas', /^Gas found offshore$/]],
  // news about others: the kind of news says it, its title is a whole sentence
  NEWS: { war: t => (/ declares? war/.test(t) ? 'border' : 'ultimatum'), born: () => 'independence', union: () => 'assembly' },
  of(ev) {
    if (ev.page) return ''; if (ev.moment) return 'goal'; if (ev.gaz) return this.NEWS[ev.gaz] ? this.NEWS[ev.gaz](ev.title) : '';
    for (const [n, r, when] of this.KEY) if (r.test(ev.title) && (!when || when())) return n; return '';
  },
  url: n => `url(data/art/${n}.webp)`,
  // three sizes: high, low, and behind the title. None of them may push an answer off the screen; a card that is longer than the screen anyway has it behind the title
  put(box, ev) {
    const n = this.of(ev); if (!n) return; const over = () => box.scrollHeight > box.clientHeight + 1, more = box.scrollHeight - box.clientHeight, long = more > 1, a = document.createElement('div'); a.className = long ? `art behind${more > 60 ? '' : ' thin'}` : 'art'; a.style.backgroundImage = this.url(n); box.prepend(a); if (long) return;
    for (const size of ['low', 'behind', 'behind thin', '']) { if (!over()) return; a.className = `art ${size}`; if (!size) a.remove(); }
  },
};
