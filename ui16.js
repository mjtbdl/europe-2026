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

/* ---------------------------------------------------------------- a drawing on the cards: places, no real persons. Made by tools/draw.py, kept in data/art.
   Only a card that has room for it gets one: the answers never leave the screen for a picture */
const Art = {
  // A drawing only where all of it fits the card: these titles and no others. Every other card has none: better none than a wrong one
  KEY: [
    ['fire', /^Wildfires in /], ['flood', /^Floods in /], ['ruins', /^(Earthquake near |Civil war$|The war is lost$)/], ['field', /^(Drought|A record harvest)$/],
    // snow lies in this one
    ['night', /^The grid is failing$/, () => [11, 0, 1].includes(month())],
    ['bank', /^(Banking crisis|We are bankrupt|We will be bankrupt)$/], ['factory', /^General strike$/], ['road', /^Refugees from /],
    ['vote', /^(Election results|Election on .+|The promised elections|Scotland wants another vote)$| demands a referendum$/],
    ['square', /^(Mass protests|Opposition rally|Families of soldiers protest|Veterans demand pensions|Revolution in the streets)$/],
    ['border', / (declares war|threatens us with war|calls us to war|is attacked)$|^The coalition is arming$/],
    ['peace', / offers to exchange prisoners$/],
    ['table', /^(Summit in |Talks on |Peace conference: |A new trade union in Europe$)| (asks for an alliance|proposes an alliance|proposes a trade agreement|offers a non-aggression pact|offers a deal|offers a ceasefire|asks for peace|offers peace|offers to make peace|wants to end the war)$/]],
  of(ev) { if (ev.page || ev.html || ev.moment || ev.list) return ''; for (const [n, r, when] of this.KEY) if (r.test(ev.title) && (!when || when())) return n; return ''; },
  put(box, ev) {
    const n = this.of(ev); if (!n) return; const a = document.createElement('div'); a.className = 'art'; a.style.backgroundImage = `url(data/art/${n}.svg)`; box.prepend(a);
    if (box.scrollHeight > box.clientHeight + 1) { a.classList.add('low'); if (box.scrollHeight > box.clientHeight + 1) a.remove(); }
  },
};
