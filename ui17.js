/* Europe 2026: the screen of who only watches (spectate.js). Two pages instead of four, a window about a country without anything to press, no cards */
'use strict';

const SpecUI = {
  NOMAP: [2, 5],   // kinds of map that are about our own country: Supply, Relations
  by: 'rank', PAGES: {
    military: [['Wars', /^Wars/], ['Tensions', /^Tensions/]], diplomacy: [['Countries', /^Countries/], ['Alliances', /^Alliances/]],
    events: [['News', /^News/]], menu: UI.PAGES.menu,
  },
  NAMES: { military: 'Wars', diplomacy: 'Countries' }, own: UI.PAGES,
  // the keys for this game: called before its first picture
  dress() {
    const on = !!G.spec; document.documentElement.classList.toggle('spec', on); UI.PAGES = on ? this.PAGES : this.own; UI._stats = UI._nav = null; $('stats').innerHTML = '';
    $('k1').lastElementChild.textContent = on ? 'Wars' : 'Army'; $('k2').lastElementChild.textContent = on ? 'Countries' : 'Diplomacy'; if (on) { $('war').innerHTML = $('goal').innerHTML = UI._war = ''; GoalLine._k = 0; }
  },
  top() {
    const v = [['Wars', G.wars.length, 'military', 0], ['Countries', Spec.states().length, 'diplomacy', 0], ['Tension', `${Math.round(G.dip.tension)} of 100`, 'military', 1]], s = 'spec' + v.map(x => x[1]).join('|');
    if (s !== UI._stats) { UI._stats = s; const b = $('stats'); b.className = ''; b.innerHTML = v.map(([n, x], i) => `<button class="st" data-i="${i}"><i>${n}</i><b class="ask">${x}</b></button>`).join(''); b.onclick = e => { const k = e.target.closest('[data-i]'); if (!k) return; const [, , tab, page] = v[+k.dataset.i]; if (UI.tab !== tab) UI.open(tab); UI.page = page; UI.render(); $('pbody').scrollTop = 0; }; }
    $('front').style.display = G.wars.length ? '' : 'none'; const n = G.news.n || 0, e = $('news').querySelector('.n'); e.textContent = Math.min(99, n); e.className = 'n' + (n ? '' : ' none');
    if (UI._pl !== 'spec') { UI._pl = 'spec'; $('pflag').innerHTML = sign('eye'); $('plate').setAttribute('aria-label', 'The game'); }
  },
  // where the fighting is, the biggest first. w: only this war
  fights(w) {
    const v = new Map(), add = (h, n) => v.set(h, (v.get(h) || 0) + n), out = [], of = (a, b) => !w || (w.a === a && w.b === b) || (w.a === b && w.b === a); for (const [h, b] of battles) if (of(b.ac, b.dc)) add(h, 20 + b.att.length + b.def.length);
    for (const x of w ? [w] : G.wars) for (const h of facing(x.a, [x.b])) add(h, 1 + uAt(h).length);
    for (const [h] of [...v].sort((a, b) => b[1] - a[1])) if (out.length < (w ? 1 : 8) && out.every(o => hexDist(o, h) * STEP > 12)) out.push(h);
    return out.length ? out : w ? [homeCap(w.b)] : G.wars.slice(0, 1).map(x => homeCap(x.b));
  },

  /* -------- pages */
  pair: (a, b, mid) => `${flag(a)} ${esc(cname(a))} <span class="muted">${mid}</span> ${flag(b)} ${esc(cname(b))}`,
  wars() {
    const lost = w => (w.ca || 0) + (w.cb || 0), held = (c, e, v) => (v >= 0.005 ? `${cname(c)} holds ${pct(v)} of ${cname(e)}` : ''), l = G.wars.map((w, i) => [w, i]).sort((x, y) => lost(y[0]) - lost(x[0]));
    const war = ([w, i]) => `<div class="row" data-act="specWar" data-i="${i}"><div class="grow"><b>${this.pair(w.a, w.b, 'against')}</b><small>${[w.start >= 0 ? `Day ${G.day - w.start}` : `Since ${dateStr(w.start)}`, held(w.a, w.b, occupiedShareOf(w, w.b) || 0), held(w.b, w.a, occupiedShareOf(w, w.a) || 0)].filter(Boolean).map(esc).join(' · ')}</small>${lost(w) ? `<small>Men lost${w.start < 0 ? ' since the game began' : ''}: ${esc(cname(w.a))} ${menOf(w.ca || 0)}, ${esc(cname(w.b))} ${menOf(w.cb || 0)}</small>` : ''}${Cease.on(w.a, w.b) ? '<small>A ceasefire holds</small>' : ''}</div>${OPENS}</div>`;
    const U = Crisis.list(), D = (G.dip.fp || []).filter(f => f.heat >= 15 && isState(f.a) && isState(f.b) && !atWar(f.a, f.b)).sort((a, b) => b.heat - a.heat).slice(0, 20);
    return `<h3>Wars</h3>${l.map(war).join('') || '<div class="muted">Nobody is at war.</div>'}<h3>Tensions</h3>${U.map(x => `<div class="row" data-act="country" data-c="${x.b}"><div class="grow"><b>${this.pair(x.a, x.b, 'threatens')}</b><small>Ultimatum: ${esc(Alarm.land(x) || 'its demands')}, ${daysTxt(Math.max(1, x.until - G.day))} left</small></div>${OPENS}</div>`).join('')}${D.map(f => `<div class="row" data-act="country" data-c="${f.a}"><div class="grow"><b>${this.pair(f.a, f.b, 'and')}</b><small>${esc(f.place)}: ${Math.round(f.heat)} of 100</small><div class="meter"><i style="width:${Math.round(f.heat)}%"></i></div></div>${OPENS}</div>`).join('')}${U.length + D.length ? '' : '<div class="muted">No dispute is close to a war.</div>'}`;
  },
  SORT: { rank: 'Power', gdp: 'Output', army: 'Army', land: 'Land' },
  countries() {
    const n = new Map(); for (const u of G.units) n.set(u.c, (n.get(u.c) || 0) + 1); const won = c => M.countries[c].dyn ? 0 : ownHexes(c).length - M.countries[c].hexes0, V = { rank: c => -((G.rank || {})[c] || 999), gdp: c => G.ec[c].gdp, army: c => n.get(c) || 0, land: won }[this.by];
    const l = Spec.states().sort((a, b) => V(b) - V(a)), d = G.dip, B = d.blocs.filter(b => b.members.length > 1), A = d.allies.filter(([a, b]) => isState(a) && isState(b));
    return `<h3>Countries</h3><div class="seg" role="group" aria-label="Order">${Object.entries(this.SORT).map(([k, t]) => `<button data-act="specSort" data-k="${k}" class="${this.by === k ? 'on' : ''}" aria-pressed="${this.by === k}">${t}</button>`).join('')}</div>${l.map((c, i) => `<div class="row" data-act="country" data-c="${c}">${flag(c)}<div class="grow"><b>${i + 1}. ${esc(cname(c))}</b>${enemiesOf(c).length ? ' <span class="tag war">At war</span>' : ''}<small>${money(G.ec[c].gdp)} · ${n.get(c) || 0} brigades · stability ${Math.round(G.so[c].stab)}${won(c) ? ` · land ${won(c) > 0 ? '+' : '−'}${hexesTxt(Math.abs(won(c)))}` : ''}</small></div>${OPENS}</div>`).join('')}
      <h3>Alliances</h3>${B.map(b => `<div class="row"><div class="grow"><b>${esc(b.name)}</b><small>${esc(b.members.map(cname).join(', '))}</small></div></div>`).join('')}${A.map(([a, b]) => `<div class="row" data-act="country" data-c="${a}"><div class="grow"><b>${this.pair(a, b, 'and')}</b></div>${OPENS}</div>`).join('')}${B.length + A.length ? '' : '<div class="muted">No alliances yet.</div>'}`;
  },
  all: false,
  news() {
    let head = null; const z = Gazette.load(), l = G.log.slice(0, this.all ? 200 : 40);
    return `<h3>News</h3><div class="btns"><button data-act="gazette" class="${z.l.length && !z.seen ? 'pri' : ''}">${GOALV.gazette.name}${z.n ? `, issue ${z.n}` : ''}</button><button data-act="film">Film of Europe</button></div>${l.map(e => { const d = e.d === head ? '' : `<small>${dateStr(head = e.d)}</small>`; return `<div class="row news near" ${e.h >= 0 ? `data-act="goHex" data-h="${e.h}"` : ''}><div class="grow">${d}${esc(e.t)}</div>${e.h >= 0 ? OPENS : ''}</div>`; }).join('')}${G.log.length > 40 ? `<div class="btns"><button data-act="specNews">${this.all ? 'Show fewer' : 'Show more'}</button></div>` : ''}`;
  },
  menu(h) {
    const cut = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); return i < 0 || j < 0 ? t : t.slice(0, i) + t.slice(j); };
    return cut(cut(h, '<h3>Difficulty', '<h3>Controls'), '<h3>Controls', '<h3>Data').replace('<h3>Data', '<h3>Controls</h3><div class="row"><div class="grow note"><b>Map</b>: drag to move, pinch to zoom, tap a place or a name to see it.<br><b>Front</b>: goes to the biggest battles, one after another.<br><b>Clock</b>: tap the date for the speed.</div></div><h3>Data');
  },

  /* -------- a country: how it stands, nothing to press */
  country(c) {
    if (!G.ec[c] || !G.pol[c]) return; UI.cdOpen(c); const p = G.pol[c], e = G.ec[c], so = G.so[c], W = G.wars.filter(w => w.a === c || w.b === c), row = (n, v) => `<div class="row"><div class="grow">${n}</div><b>${v}</b></div>`, sg = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%`, list = l => esc(l.map(cname).join(', '));
    const rel = Spec.states().filter(k => k !== c).map(k => [k, Pol.rel(c, k)]).sort((a, b) => b[1] - a[1]), good = rel.filter(x => x[1] >= 30).slice(0, 4).map(x => x[0]), bad = rel.filter(x => x[1] <= -30).reverse().slice(0, 4).map(x => x[0]), a = G.amb && G.amb[c], bal = Res.budget(c).balance, aims = Aims.text(c);
    let h = `<h2>${flag(c)}${esc(cname(c))}</h2><div class="spc"><p class="muted">${esc(p.leader.t)}: ${esc(p.leader.n)} · ${FAM[Pol.fam(c)]} · ${{ dem: 'democracy', hyb: 'hybrid regime', aut: 'authoritarian' }[p.gov]}${G.rank[c] ? ` · rank ${G.rank[c]} of ${G.rankN}` : ''}</p>${aims ? `<p class="aims">${esc(aims)}</p>` : ''}${Friends.html(c)}`;
    for (const w of W) { const o = w.a === c ? w.b : w.a; h += `<button class="fwd" data-w="${G.wars.indexOf(w)}"><span class="grow"><b>War with ${esc(cname(o))}</b><small>Holds ${pct(occupiedShareOf(w, o) || 0)} of their land, lost ${pct(occupiedShareOf(w, c) || 0)} of its own</small></span>${OPENS}</button>`; }
    if (a && isState(c)) h += `<h3 class="dh">Goal</h3><div class="row"><div class="grow"><b>${esc(a.text.replace(/\bus\b/g, 'it').replace(/\bour\b/g, 'its'))}</b><small>${a.done ? `Fulfilled on ${dateStr(a.done)}` : `${pct(Ambition.progress(c))} done`}</small></div></div>`;
    h += `<h3 class="dh">Army</h3>${row('Brigades', esc(Army.sizeText(c).replace(/ brigades?/, '')))}${row('Men ready to be called up', fmt(G.cs[c].mp))}${G.cs[c].cas ? row('Men lost in wars', fmt(G.cs[c].cas)) : ''}`;
    h += `<h3 class="dh">Economy</h3>${row('Output a year', money(e.gdp))}${row('Growth', sg(e.growth || 0))}${row('Budget a year', (bal > 0 ? '+' : '') + money(bal))}${row('Debt, of output', pct(e.debt / e.gdp))}${row('Inflation', sg(e.infl))}`;
    h += `<h3 class="dh">At home</h3>${row('Stability, out of 100', Math.round(so.stab))}${row('Legitimacy, out of 100', Math.round(p.legit))}${p.parties.filter(x => x.n !== 'Others' && x.s >= 2).sort((x, y) => y.s - x.s).slice(0, 5).map(x => row(`${esc(x.n)}${x.g ? ' <span class="muted">governs</span>' : ''}`, `${x.s.toFixed(0)}%`)).join('')}`;
    if (good.length + bad.length) h += `<h3 class="dh">Relations</h3>${good.length ? `<div class="row"><div class="grow">Best with<small>${list(good)}</small></div></div>` : ''}${bad.length ? `<div class="row"><div class="grow">Worst with<small>${list(bad)}</small></div></div>` : ''}`;
    const bind = box => box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => this.war(G.wars[+b.dataset.w])); bind.land = 1; UI.dialog(h + '</div>', bind); Wanted.country(c);
  },
  war(w) { if (!w) return; UI.closeDialog(); UI.close(); ACT.goHex({ h: this.fights(w)[0] }); },
};
Object.assign(ACT, { specWar: d => SpecUI.war(G.wars[+d.i]), specSort: d => { SpecUI.by = d.k; UI.render(); }, specNews: () => { SpecUI.all = !SpecUI.all; UI.render(); } });
Tap.LOOK += ',[data-act=specWar],[data-act=specSort],[data-act=specNews]';
{
  const over = (k, f) => { const was = UI[k]; UI[k] = function (...a) { return G && G.spec ? f.call(this, () => was.apply(this, a), ...a) : was.apply(this, a); }; };
  over('p_military', () => SpecUI.wars()); over('p_diplomacy', () => SpecUI.countries()); over('p_events', () => SpecUI.news()); over('p_menu', old => SpecUI.menu(old()));
  over('render', old => { old(); if (SpecUI.NAMES[UI.tab]) $('ptitle').textContent = SpecUI.NAMES[UI.tab]; });
  // nothing stops the clock, and cards are for who leads a country: what happens in Europe comes as a message (Spec.daily)
  over('autoPause', () => { }); over('eventCard', () => { });
  const cd = countryDialog; countryDialog = function (c, f) { return G.spec ? SpecUI.country(c) : cd(c, f); };
  const key = PlaceUI.key; PlaceUI.key = function (h) { return G.spec ? '' : key.call(this, h); };
}
