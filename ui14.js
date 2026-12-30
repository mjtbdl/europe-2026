/* Europe 2026: forward buttons (version 5.4). A text that sends you somewhere is a row with ›: it opens the exact thing, and a first row "‹ Armenia,
   Claims" brings you back to the same page and the same place in it. Every such way goes through Go: also a tap on a result.
   A place is written as a text:
     page|diplomacy|Your claims|claim5     a page, the heading, and what is lit there: a data-row, a slider or a data-act
     country|12|Spies|act                  the page of a country, its tab, and the button that is lit there
     claim|5    hex|1234    region|33      one of our claims, a place on the map */
'use strict';

const Go = {
  road: [], here: null, busy: false, MOST: 4,   // road: the places we came from, the last one is where Back goes. here: where the road led

  /* -------- rows and links */
  row: (to, label, sub = '') => `<button class="fwd" data-go="${esc(to)}"><span class="grow"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${OPENS}</button>`,
  rows: l => l.map(x => Go.row(...x)).join(''),
  claim: cl => Go.row('claim|' + cl.id, `Our claim: ${claimName(cl)}`),

  /* -------- where are we? */
  place() {
    const page = UI.tab ? { p: UI.tab, i: UI.page, y: $('pbody').scrollTop, n: `${$('ptitle').textContent}, ${UI.PAGES[UI.tab][UI.page][0]}` } : null;
    const on = $('modal').classList.contains('show') && !UI.cardOpen && $('mbox').querySelector('.ctabs button.on'); if (!on) return page;
    return { c: UI.cdC, tab: on.dataset.t, y: $('mbox').scrollTop, n: `${cname(UI.cdC)}, ${on.textContent}`, under: page };
  },
  same: (a, b) => !!a && !!b && (a.c != null ? a.c === b.c && a.tab === b.tab : b.c == null && a.p === b.p && a.i === b.i),
  clear() { this.road = []; this.here = null; },
  /* one step on: fn goes there. Whoever left the road by himself has no way back any more */
  via(fn) {
    if (this.busy) return fn(); const from = this.place(); if (!this.same(from, this.here)) this.clear();
    this.busy = true; try { fn(); } finally { this.busy = false; }
    const to = this.place(); if (!to) return this.clear(); if (from && !this.same(from, to)) this.road = [...this.road, from].slice(-this.MOST); this.here = this.road.length ? to : null; this.put(to);
  },
  to(t) { this.via(() => this.open(t)); },
  open(t) {
    const [k, a, b, q] = String(t).split('|');
    if (k === 'page') Slip.page(a, b);
    else if (k === 'claim') { Slip.page('diplomacy', 'Your claims'); return this.light($('pbody'), 'claim' + a); }
    else if (k === 'country') { if (!G.ec[+a]) return; if (b) UI.cdTab = b; countryDialog(+a); $('mbox').scrollTop = 0; }
    else if (k === 'region') { UI.closeDialog(); UI.close(); return ACT.goRegion({ r: a }); }
    else if (k === 'hex') return Slip.hex(+a);
    if (q) this.light(k === 'country' ? $('mbox') : $('pbody'), q);
  },
  // the thing itself comes to the top and is lit for some seconds
  light(box, q) {
    const e = [...box.querySelectorAll(`[data-row="${q}"],[data-slider="${q}"],[data-act="${q}"],[data-a="${q}"]`)].find(x => x.offsetParent); if (!e) return; const r = e.closest('.row') || e, tabs = box.querySelector('.ctabs');
    box.querySelectorAll('.gp').forEach(x => x.classList.remove('gp')); if (!tabs || r.offsetTop + r.offsetHeight > box.clientHeight - 60) box.scrollTop = Math.max(0, r.offsetTop - (box.contains(r.offsetParent) ? 0 : box.offsetTop) - 8 - (tabs ? tabs.offsetHeight : 0));
    r.classList.add('gp'); setTimeout(() => r.classList.remove('gp'), 4400);
  },

  /* -------- the way back */
  html() { const p = this.road[this.road.length - 1]; return p ? `<button class="back" data-go="back">${sign('back')}<span>${esc(p.n)}</span></button>` : ''; },
  // puts the row on the page we came to, without a new drawing: what is lit stays lit
  put(at) {
    const h = this.html(); if (!h) return; const box = at.c != null ? $('mbox') : $('pbody'), y = box.scrollTop, tabs = at.c != null && box.querySelector('.ctabs'); box.querySelectorAll('.back').forEach(e => e.remove());
    if (tabs) tabs.insertAdjacentHTML('afterend', h); else box.insertAdjacentHTML('afterbegin', h); box.scrollTop = y;
  },
  // a page is drawn again: the row is there as long as it is the same page
  again(c, tab) { if (this.busy || !this.here) return ''; const at = c != null ? { c, tab } : { p: UI.tab, i: UI.page }; if (this.same(this.here, at)) return this.html(); if ((c != null) === (this.here.c != null)) this.clear(); return ''; },
  back() {
    const p = this.road.pop(); if (!p) return; this.busy = true;
    try {
      const page = x => { if (UI.tab !== x.p) UI.open(x.p); UI.page = x.i; UI.render(); $('pbody').scrollTop = x.y; };
      if (p.c == null) { UI.closeDialog(); page(p); } else if (G.ec[p.c]) { if (p.under) page(p.under); else UI.close(); UI.cdTab = p.tab; countryDialog(p.c); $('mbox').scrollTop = p.y; } else { UI.closeDialog(); this.road = []; }
    } finally { this.busy = false; }
    this.here = this.road.length ? p : null; if (!this.here) return; const box = p.c != null ? $('mbox') : $('pbody'); this.put(p); box.scrollTop = p.y;
  },
  tap(t) { if (t === 'back') this.back(); else this.to(t); },
};
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-go]'); if (b && !b.disabled && G) Go.tap(b.dataset.go); });

// closing a page, or going to another one by its key, ends the road
{ const f = UI.close; UI.close = function () { if (!Go.busy && Go.here && Go.here.c == null) Go.clear(); return f.apply(this, arguments); }; }
{ const f = UI.closeDialog; UI.closeDialog = function () { if (!Go.busy && Go.here && Go.here.c != null) Go.clear(); return f.apply(this, arguments); }; }
{ const f = UI.reset; UI.reset = function () { Go.clear(); return f.apply(this, arguments); }; }
// results and the list of our problems use the same way
{ const f = Slip.go; Slip.go = function (x, i) { if (i == null && x.fw) return Go.to(x.fw[0]); Go.via(() => f.call(this, x, i)); }; }
{ const f = ACT.worry; ACT.worry = function (d) { Go.via(() => f.call(ACT, d)); }; }

/* ---------------------------------------------------------------- goals: where to work on them. d: the goal's numbers. Gives rows [place, words] */
const GoalWay = {
  budget: () => [['page|economy|Budget', 'Taxes, welfare and military sliders']],
  taxcut: () => [['page|economy|Budget|b_tax', 'Tax slider']],
  welfare: () => [['page|economy|Budget|b_wel', 'Welfare slider']],
  milspend: () => [['page|economy|Budget|b_mil', 'Military gear slider']],
  friend: d => [[`country|${d.t}|Diplomacy`, `${cname(d.t)}: Relations`]],
  market: () => [['page|diplomacy|Countries', 'Choose a country']],
  army: () => [['page|military|Training', 'Train brigades'], ['page|society|Conscription', 'Conscription']],
  science: () => [['page|economy|Research', 'Research']],
  eyes: d => [['page|economy|Budget|b_intel', 'Intelligence budget'], [`country|${d.t}|Spies|spy+`, `${cname(d.t)}: Spies`]],
  order: d => [[`region|${d.r}`, `${M.regions[d.r].n} on the map`]],
  rights: d => [[`region|${d.r}`, `${M.regions[d.r].n} on the map`]],
  take: d => [[`hex|${d.h}`, `${nearPlaceName(d.h)} on the map`]],
  election: () => [['page|society|Parties', 'Campaigns']],
  truth: () => [['page|diplomacy|Espionage|probe', 'Investigate']],
  bloc: () => [['page|diplomacy|Blocs', 'Join or found a bloc']],
  invest: () => [['page|economy|Investment', 'Investment programmes']],
  // our claim that has come the furthest, or the neighbours with our people
  claim() {
    const P = G.player, cl = G.dip.claims.filter(x => x.c === P).sort((a, b) => b.step - a.step)[0]; if (cl) return [['claim|' + cl.id, `Our claim: ${claimName(cl)}`]];
    return Pol.neighbours(P).filter(t => isState(t) && Pol.kinRegions(P, t).length).slice(0, 2).map(t => [`country|${t}|Claims`, `${cname(t)}: Claims`]);
  },
  html(g) { return typeof this[g.k] === 'function' && g.k !== 'html' ? Go.rows(this[g.k](g.d || {})) : ''; },
};
