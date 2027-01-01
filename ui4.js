/* Europe 2026 — peace screens: terms with small maps, your own deal built on the map, the other side's offers and demands,
   truce warnings, and treaty notes on hexes, diplomacy and the economy */

const PeaceUI = {
  resume: 0, held: 0, late: 0,
  view: null, eye: null,   // view: a deal is shown on the map, the clock stands still until it is answered. eye: where the map was before
  pause() { if (UI.resumeTo) { this.resume = UI.resumeTo; UI.resumeTo = 0; } if (!UI.paused && !this.resume) { this.resume = G.speed || 2; setSpeed(0); } },   // resumeTo: the card with the offer has stopped the clock already
  unpause() { if (this.resume) { const s = this.resume; this.resume = 0; setSpeed(s); } },
  // the map shows the borders of a deal: owner colours, stripes where land changes hands, a freed nation lighter, thin lines over a demilitarised zone
  show(deal) {
    R.preview = deal.land;
    R.chg = [...deal.land].filter(([h, o]) => o !== G.owner[h]).map(([h]) => h);
    R.hi = deal.rel ? deal.rel.hexes : null;
    R.dmzv = deal.dmz ? Peace.zoneHexes(deal.x, deal.y, deal.land) : null;
    dirtyMap = true;
  },
  clear() { R.preview = null; R.chg = null; R.hi = null; R.dmzv = null; dirtyMap = true; },
  fit(deal, rightPx) {
    const area = peaceArea(deal.x, deal.y, [deal.land]); if (!area) return; this.eye = this.eye || [View.x, View.y, View.s];
    const [x0, y0, x1, y1] = area, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const W = Math.max(200, View.w - (rightPx || 0) * View.dpr);
    View.s = Math.max(View.minS, Math.min(View.maxS, Math.min(W / (x1 - x0), View.h * 0.82 / (y1 - y0))));
    View.x = cx - W / 2 / View.s; View.y = cy - View.h * 0.47 / View.s; clampView(); R.dirty = true;
  },
  eyeBack() { if (!this.eye) return; [View.x, View.y, View.s] = this.eye; this.eye = null; clampView(); R.dirty = true; wake(); },
  later: info => `up to +${info.later.toFixed(info.later < 10 ? 1 : 0)}%`,   // all of it ours and calm
  infoLine(info) {
    if (!info) return '';
    return `<br><small class="muted">unrest risk ${info.risk}${info.later >= 0.3 ? ` · output ${this.later(info)} in ${info.years} year${info.years === 1 ? '' : 's'}` : ''}</small>`;
  },
  aimLine(deal) { return Peace.aims(deal).map(a => `<br><small class="${a.got ? 'muted' : 'bad'}">${esc(a.t)}</small>`).join(''); },
  legend(deal) { return `Striped land changes hands.${deal.rel ? ` Light: ${esc(deal.rel.name)}.` : ''}${deal.dmz ? ' Thin lines: no brigades.' : ''}`; },
  // the borders of one deal on the big map, with a bar to go back or go ahead
  preview(deal, o) {
    this.show(deal); this.pause(); this.view = { offer: o.offer };
    UI.closeDialog(); UI.close(); hideCard(); this.fit(deal, $('mbox').offsetWidth || 344);
    const P = G.player, s = peaceSummary(P, deal.land), bar = $('pvbar');
    bar.innerHTML = `<div class="t"><b>${esc(o.title)}</b>${s.html}<small>${this.legend(deal)}</small></div><button id="pvback">Back</button><button id="pvgo" class="pri">${esc(o.goLabel)}</button>`;
    bar.classList.add('on'); document.documentElement.classList.add('pv');
    const done = () => { this.clear(); bar.classList.remove('on'); document.documentElement.classList.remove('pv'); this.view = null; this.eyeBack(); };
    // first the answer, then the clock: the offer opens again before a day can pass
    const end = fn => { done(); fn(); if (UI.cardOpen || UI.cards.length) { UI.resumeTo = UI.resumeTo || this.resume; this.resume = 0; } else this.unpause(); setTimeout(() => UI.cardSoon(), 150); };
    bar.querySelector('#pvback').onclick = () => end(o.back);
    bar.querySelector('#pvgo').onclick = () => end(o.go);
  },
  // why they refuse a deal, in a few words: the one thing that weighs most
  whyNot(c, ev) {
    if (ev.veto) return `${cname(ev.veto.k)} leads our side and says no: ${lowFirst(worst(ev.veto.L))}.`;
    const w = findWar(G.player, c); if (ev.ok || !w) return '';
    if (ev.s === -99) return 'They are ahead and want to keep more.';
    const top = ev.items.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0], will = Math.round(Will.inWar(w, c));
    if (top && top[1] >= 10) return `Too much for them: ${lowFirst(top[0]).replace(/^land you/, 'the land we')}.`;
    return will > WILL.idle ? `Their will to fight is still ${will}.` : 'Ask a little less.';
  },
  // propose (or, after a capitulation, impose) a deal
  choose(c, spec, capitulated, counter) {
    const P = G.player; if (!findWar(P, c)) return; if (spec.rep) spec = { ...spec, amt: Peace.repAmt(c, spec.rep) };   // the promise of today holds until they answer
    if (capitulated) { this.sign(`Peace with ${cname(c)}`, c, () => Peace.apply(Peace.build(P, c, Object.assign({}, spec, { cap: true })))); Snd.play('goal'); UI.render(); return; }
    Act.run({ t: `Our ${counter ? 'counter-offer' : 'terms'} to ${cname(c)}`, c, note: 'Fighting goes on meanwhile.' }, () => Ops.start({ k: 'peace', c: P, t: c, spec: JSON.parse(JSON.stringify(spec)), ...(counter ? { counter: 1 } : {}), days: counter ? 2 + rnd() * 2 : 6 + rnd() * 5 }));   // who made an offer sits at the table already UI.render();
  },

  // the day of a peace: what we won or lost with it
  sign(t, c, fn) { return Act.run({ t, c, at: { c }, main: 'hexes', keep: true, go: ['diplomacy', 'Treaties'] }, fn); },

  /* ---------------------------------------------------------------- the other side's offers and demands */
  offerCard(c, mode, x, y, spec) {
    if (!findWar(x, y)) return;
    const P = G.player, deal = Peace.build(x, y, spec), ask = mode === 'ask', say = Peace.words(c, mode);
    const s = peaceSummary(P, deal.land);
    const ev = {
      kind: ask ? 'good' : 'war', hex: -1,   // the card has a map of its own
      title: say.title, text: say.text, remake: ['offer', c, mode, x, y, spec],
      html: `<ul class="terms">${Peace.terms(deal).map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="pvrow"><canvas class="pvc" width="216" height="144"></canvas><div class="pvx"><span class="pvs">${s.html}${this.infoLine(Peace.landInfo(P, deal.land))}</span></div></div>`,
      after(box) { const cv = box.querySelector('canvas.pvc'), area = peaceArea(x, y, [deal.land]); if (cv && area) peaceThumb(cv, x, y, deal.land, area); },
      options: [
        { label: ask ? 'Accept' : 'Accept their terms', effect: ask ? 'The war ends on these terms.' : 'The war ends; we give way.', fn: () => { if (findWar(x, y)) Peace.apply(Peace.build(x, y, spec)); } },
        { label: 'See it on the map', look: 1, effect: 'Look at the new borders first, then decide.', fn: () => this.preview(Peace.build(x, y, spec), { title: ev.title, goLabel: 'Accept', offer: ['offer', c, mode, x, y, spec], back: () => this.offerCard(c, mode, x, y, spec), go: () => { if (findWar(x, y)) this.sign(`Peace with ${cname(c)}`, c, () => Peace.apply(Peace.build(x, y, spec))); } }) },
        { label: 'Make a counter-offer', look: 1, effect: 'Change the terms and see if they would agree.', fn: () => this.openDeal(c, false, ask ? { d: {}, gov: null, rep: 0, dmz: false, rel: null, ...JSON.parse(JSON.stringify(spec)) } : null, [c, mode, x, y, spec]) },
        { label: ask ? 'Fight on' : 'Refuse', effect: 'The war goes on. They may try again later.', fn: () => { } },
      ],
    };
    UI.eventCard(ev);
  },

  /* ---------------------------------------------------------------- your own deal */
  // from: the offer of c that this deal answers. It comes back when we send nothing
  openDeal(c, capitulated, spec, from) {
    const P = G.player; if (!findWar(P, c)) return;
    UI.closeDialog(); UI.close(); hideCard(); R.sel.clear();
    UI.deal = { c, from, cap: !!capitulated, spec: spec || { preset: 'keep', d: {}, gov: null, rep: 0, dmz: false, rel: null, allies: true } };
    this.pause();
    $('deal').classList.add('on'); document.documentElement.classList.add('pv');
    $('dealt').textContent = `${from ? 'Counter-offer to' : capitulated ? 'Terms for' : 'Peace with'} ${cname(c)}`;
    const deal = this.renderDeal();
    if (deal) this.fit(deal, $('deal').offsetWidth);
  },
  closeDeal(sent) {
    const from = UI.deal && UI.deal.from; UI.deal = null; this.clear(); this.eyeBack();
    $('deal').classList.remove('on'); document.documentElement.classList.remove('pv'); if (!from) { this.unpause(); return; }
    // the offer opens again before a day can pass, and so do other cards that waited
    if (!sent) this.offerCard(...from); if (UI.cardOpen || UI.cards.length) { UI.resumeTo = UI.resumeTo || this.resume; this.resume = 0; } else this.unpause(); setTimeout(() => UI.cardSoon(), 150);
  },
  renderDeal() {
    const D = UI.deal, P = G.player, c = D.c, sp = D.spec;
    if (!findWar(P, c)) { this.closeDeal(); return null; }
    const deal = Peace.build(P, c, Object.assign({}, sp, { cap: D.cap })), ev = Peace.evaluate(deal);
    this.show(deal);
    const s = peaceSummary(P, deal.land), info = Peace.landInfo(P, deal.land);
    const chip = (grp, val, label, on) => `<button data-g="${grp}" data-v="${val}" class="${on ? 'on' : ''}">${label}</button>`;
    const allies = Peace.coBelligerents(P, c), rels = Peace.releasable(c, Peace.build(P, c, Object.assign({}, sp, { rel: null })).land);
    const giveP = Math.max(0, Math.round(ev.give)), askP = Math.max(0, Math.round(ev.ask)), top = Math.max(giveP, askP, 1);
    let h = '';
    if (D.cap) h += `<div class="dv ok cap"><b>They gave up: they accept these terms, but only our share is ours to take</b></div>`;
    else h += `<div class="dv ${ev.ok ? 'ok' : 'no'}"><b>${ev.ok ? 'They would accept' : ev.veto ? 'Our own side says no' : 'They would refuse'}</b><small>You ask ${askP} · they would give ${giveP}.${ev.ok ? '' : ' ' + this.whyNot(c, ev)}</small>
      <div class="dbar"><i class="g" style="width:${Math.round(100 * giveP / top)}%"></i><i class="a" style="width:${Math.round(100 * askP / top)}%"></i></div></div>`;
    h += `<div class="dsum">${s.html}${this.infoLine(info)}${this.aimLine(deal)}</div>`;
    h += `<h3>Land</h3><div class="chips">${chip('preset', 'keep', 'Each keeps what it holds', sp.preset === 'keep')}${chip('preset', 'districts', 'Whole districts', sp.preset === 'districts')}${chip('preset', 'white', 'Borders as before', sp.preset === 'white')}</div>
      <p class="hint">Tap their districts on the map to demand them, once more ${allies.length ? 'to give them to an ally' : 'to drop them'}. Where our people live, one more tap asks for a vote. Tap your own districts they hold to take them back or let them keep them.${Object.keys(sp.d || {}).length ? ' <button class="link" data-g="clear">Undo district changes</button>' : ''}</p>`;
    h += `<h3>Government</h3><div class="chips">${chip('gov', '', 'Leave it', !sp.gov)}${chip('gov', 'puppet', 'Friendly government', sp.gov === 'puppet')}${chip('gov', 'regime', 'Regime like ours', sp.gov === 'regime')}</div>`;
    h += `<h3>Reparations</h3><div class="chips">${chip('rep', 0, 'None', !sp.rep)}${chip('rep', 1, `${money(Peace.repAmt(c, 1))} a year`, sp.rep === 1)}${chip('rep', 2, `${money(Peace.repAmt(c, 2))} a year`, sp.rep === 2)}</div><p class="hint">Paid to us for ten years.</p>`;
    h += `<h3>Demilitarised zone</h3><div class="chips">${chip('dmz', 0, 'No', !sp.dmz)}${chip('dmz', 1, 'Yes', !!sp.dmz)}</div><p class="hint">Their brigades stay out of a strip two hexes deep along the border for ten years.</p>`;
    h += TableUI.chips(chip, sp, c, deal);
    if (rels.length || sp.rel != null) h += `<h3>Set a nation free</h3><div class="chips">${chip('rel', '', 'No', sp.rel == null)}${rels.map(r => chip('rel', r.cul, `${esc(r.name)} · ${hexesTxt(r.hexes.length)}`, sp.rel === r.cul)).join('')}</div><p class="hint">A new state, friendly to us, from their land where that people is the majority.</p>`;
    if (allies.length) h += `<h3>Allies in this war</h3><div class="chips">${chip('allies', 1, `Peace for ${esc(allies.map(cname).join(', '))} too`, !!sp.allies)}${chip('allies', 0, 'Separate peace', !sp.allies)}</div><p class="hint">${sp.allies ? 'Everybody who fought them sits at one table.' : 'They fight on alone and resent it: relations −20.'}</p>` + TableUI.seats(chip, sp, c, deal);
    h += `<h3>Terms</h3><ul class="terms">${Peace.terms(deal).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    h += `<div class="btns dgo"><button class="pri" data-g="go" ${no(D.cap && ev.veto ? `${cname(ev.veto.k)} says no` : '')}>${D.cap ? 'Sign these terms' : ev.ok ? 'Propose' : 'Propose anyway'}</button><button data-g="cancel">${D.from ? 'Back to their offer' : 'Cancel'}</button></div>`;
    const body = $('dealb'), st = body.scrollTop; $('dealy').innerHTML = DealTop.html(c, ev, deal, D.cap); { const i = h.lastIndexOf('<div class="btns dgo">'); $('dealf').innerHTML = h.slice(i); h = h.slice(0, i); } body.innerHTML = h; Tap.scroll(body, st);
    $('deal').querySelectorAll('[data-g]').forEach(b => b.onclick = e => {
      e.stopPropagation(); const g = b.dataset.g, v = b.dataset.v;
      if (g === 'go') { const spec = Object.assign({}, sp), cap = D.cap; this.closeDeal(true); this.choose(c, spec, cap, D.from); return; }
      if (g === 'cancel') { this.closeDeal(); return; }
      if (g === 'clear') { sp.d = {}; sp.who = {}; }
      else if (TableUI.set(sp, g, v)) { }
      else if (g === 'preset') { sp.preset = v; sp.d = {}; sp.who = {}; }
      else if (g === 'gov') sp.gov = v || null;
      else if (g === 'rep') sp.rep = +v;
      else if (g === 'dmz') sp.dmz = v === '1';
      else if (g === 'rel') sp.rel = v === '' ? null : +v;
      else if (g === 'allies') sp.allies = v === '1';
      this.renderDeal();
    });
    // the meter, legend and buttons fit in the corner of the map too
    $('dealleg').innerHTML = this.legend(deal);
    return deal;
  },
  tapDeal(h) {
    const D = UI.deal, P = G.player, c = D.c;
    if (h < 0 || M.ctype[h] !== 2) return;
    const d = M.district[h], dn = (M.districts[d] || { n: 'that' }).n;
    const deal = Peace.build(P, c, D.spec); D.spec.d = D.spec.d || {};
    if (G.owner[h] === c) {
      const hs = Peace.distHexes(d).filter(x => G.owner[x] === c);
      const all = D.spec.d[d] === 3 || hs.every(x => deal.land.has(x) && deal.land.get(x) !== c);
      const shut = !all && Peace.closed(P, c, d); if (shut) { UI.notify(shut, 'info'); return; }
      TableUI.tap(D, deal, d, c, hs);
    } else if (G.owner[h] === P && G.ctrl[h] === c) {
      const hs = Peace.distHexes(d).filter(x => G.owner[x] === P && G.ctrl[x] === c);
      const kept = hs.some(x => deal.land.get(x) === c);
      D.spec.d[d] = kept ? 0 : 2;
      UI.notify(kept ? `Taking back ${dn}` : `${cname(c)} keeps ${dn}`, 'info');
    } else { UI.notify(`Tap ${cname(c)}'s land to demand it`, 'info'); return; }
    this.renderDeal();
  },

  /* ---------------------------------------------------------------- notes */
  hexNote(h) {
    const own = G.owner[h], P = G.player; let n = '';
    if (own < NC() && M.countries[own] && M.countries[own].cap === h) n += `<div class="sub">Seat of government of ${esc(cname(own))}${G.caph && G.caph[own] != null && G.caph[own] !== h ? ' (for now)' : ''}</div>`;
    else if (G.caph && G.caph[own] === h && M.countries[own].cap !== h) n += `<div class="sub">Capital of ${esc(cname(own))}; the government sits in ${esc(hexName(M.countries[own].cap))} for now</div>`;
    if (G.dip && G.dip.dmz) for (const z of G.dip.dmz) if (z.until > G.day && Peace.zoneSet(z).has(h)) n += `<div class="sub">Demilitarised zone: no ${esc(cname(z.c))} brigades until ${dateStr(z.until)}</div>`;
    return n;
  },
  treaties() {
    const P = G.player; if (!G.dip) return ''; Peace.ensure();
    const rows = [];
    for (const t of G.dip.truce) if (t.until > G.day && (t.a === P || t.b === P)) { const o = t.a === P ? t.b : t.a; rows.push(`${flag(o)} Truce with ${esc(cname(o))} until ${dateStr(t.until)}<small>Declaring war before then breaks it: stability −10, relations fall everywhere.</small>`); }
    for (const z of G.dip.dmz) if (z.until > G.day && (z.c === P || z.by === P)) rows.push(z.c === P ? `Demilitarised zone along the border with ${esc(cname(z.by))}<small>Our brigades stay out of ${hexesTxt(z.hexes.length)} until ${dateStr(z.until)}.</small>` : `${flag(z.c)} ${esc(cname(z.c))} keeps its brigades away from our border<small>${hexesTxt(z.hexes.length)}, until ${dateStr(z.until)}.</small>`);
    const pay = r => (r.court ? 'The judgment on 2025' : r.deal ? 'By our deal,' : 'Reparations'); for (const r of G.dip.rep) if (r.until > G.day && (r.f === P || r.t === P)) rows.push(r.t === P ? `${flag(r.f)} ${esc(cname(r.f))} pays us ${money(r.amt)} a year<small>${pay(r)} until ${dateStr(r.until)}.</small>` : `We pay ${esc(cname(r.t))} ${money(r.amt)} a year<small>${pay(r)} until ${dateStr(r.until)}.</small>`);
    if (!rows.length) return '';
    return `<h3>Treaties</h3>` + rows.map(r => `<div class="row"><div class="grow">${r}</div></div>`).join('');
  },
};

/* ---------------------------------------------------------------- the end of our war */
// Will.tellEnd (peace.js) gives the story, this is its card: as wide as the screen, with a map on which the land changes hands
const WarEnd = {
  day: -1,   // on this day the card says it: no message and no slip beside it
  on() { return UI.cards.some(c => c.page) || (UI.cardOpen && !!UI.cur.page); },
  long: d => (d < 45 ? daysTxt(d) : d < 700 ? `${monthsTxt(Math.round(d / 30.4))}` : `${(d / 365).toFixed(1)} years`),
  title: s => (s.how === 'won' ? `Victory over ${cname(s.foe)}` : s.how === 'lost' ? `The war with ${cname(s.foe)} is over` : `Peace with ${cname(s.foe)}`),
  open(s) {
    this.day = G.day; Slip.waiting = Slip.waiting.filter(x => x.d !== G.day); const peace = m => /peace with/i.test(m[0] || ''); UI.held = UI.held.filter(m => !peace(m)); UI.later = UI.later.filter(x => !peace(x.m)); for (const t of [...$('toasts').children]) if (t._d && peace(t._d)) t.remove();
    const at = s.hex >= 0 && M.ctype[s.hex] === 2 ? s.hex : -1;
    UI.eventCard({ title: this.title(s), kind: s.how === 'won' ? 'good' : 'info', sound: s.how === 'won' ? 'goal' : 'card', hex: -1, text: '', remake: ['warEnd', s], page: this.html(s), after: box => this.play(box, s),
      options: [{ label: 'Continue', pri: 1, look: 1, fn: () => { } }, ...(at >= 0 ? [{ label: s.moved && s.moved.length ? 'Show the land on the map' : 'Show the front on the map', look: 1, fn: () => { UI.close(); centerOn(at, Math.max(View.s, 16 * STEP * View.dpr / M.HEX)); } }] : [])] });
  },
  html(s) {
    const P = G.player, H = s.hexes || {}, N = s.people || {}, m = s.men, max = m ? Math.max(1, m.we, m.they) : 1, big = [], rows = (s.home || []).filter(r => Res.shows(r)).slice(0, 3);
    const land = (n, p, sign, a, b) => { if (n) big.push([sign, n, `hex${n === 1 ? '' : 'es'} ${a}`]); if (n && p >= 1000) big.push([sign, p, b]); };
    // the bigger side first, with its people
    const sides = [[H.won, N.won, '+', 'won', 'people more'], [H.lost, N.lost, '−', 'lost', 'people fewer']], less = (H.lost - H.won || N.lost - N.won) > 0, [one, two] = less ? sides.reverse() : sides;
    if (one[0] && two[0]) {   // land went both ways: both counts, and the people of the two together
      for (const q of [one, two]) land(q[0], 0, q[2], q[3]); const n = (N.won || 0) - (N.lost || 0); if (Math.abs(n) >= 1000) big.push([n > 0 ? '+' : '−', Math.abs(n), n > 0 ? 'people more' : 'people fewer']);
    } else { land(...one); land(...two); }
    if (!big.length) big.push(['', 0, 'hexes changed hands']);
    const pl = s.places || {}, few = (pl.won || []).length && (pl.lost || []).length ? 3 : 6, list = l => (l.length > few ? `${l.slice(0, few).join(', ')} and ${l.length - few} more` : l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]), where = [pl.won && pl.won.length ? `<b>Ours now:</b> ${esc(list(pl.won))}` : '', pl.lost && pl.lost.length ? `<b>Lost:</b> ${esc(list(pl.lost))}` : ''][less ? 'reverse' : 'slice']().filter(Boolean).join('<br>');
    const bar = (n, v, c) => `<div class="wb${c === P ? '' : ' they'}"><span>${n}</span><i style="width:${Math.max(2, Math.round(100 * v / max * 0.62))}%"></i><b>${menOf(v)}</b></div>`;
    return `<div class="wh ${s.how}" style="--art:${Art.url(s.how === 'won' ? 'victory' : s.how === 'lost' ? 'fallen' : 'home')}">${flag(P)}${flag(s.foe)}<div><h2>${esc(this.title(s))}</h2><p>${esc(s.about || '')}</p></div><div class="wd"><b>${this.long(s.days)}</b><span>${s.from > 0 ? dateStr(s.from) + ' to ' : 'until '}${dateStr(G.day)}</span></div></div>
      <div class="wg"><div><canvas class="wm"></canvas><p class="wq">${where || 'The borders are as they were before the war.'}</p>${s.note ? `<p class="wq">${esc(s.note)}</p>` : ''}</div><div>
      <div class="wn">${big.map(([q, v, t]) => `<div><b data-n="${v}" data-q="${q}">${q}${menTxt(v)}</b><span>${t}</span></div>`).join('')}</div>
      ${m ? `<h4>Men lost</h4>${bar('We', m.we, P)}${bar('They', m.they, s.foe)}` : ''}
      <h4>At home, since the war began</h4>${rows.length ? rows.map((r, i) => Slip.row(r, i, true)).join('') : '<p class="wq">Nothing has changed much.</p>'}</div></div>`;
  },
  // the map: every hex that changed hands turns from the old colour to the new one, the first ones where they are closest to its new owner
  play(box, s) {
    const cv = box.querySelector('.wm'), d = Math.min(3, devicePixelRatio || 1), W = cv.width = cv.clientWidth * d, H = cv.height = cv.clientHeight * d, c = cv.getContext('2d'), mv = new Map(s.moved || []), still = matchMedia('(prefers-reduced-motion: reduce)').matches || !mv.size;
    const hs = mv.size ? [...mv.keys()] : [s.hex >= 0 ? s.hex : M.countries[G.player].cap], X = hs.map(hx), Y = hs.map(hy), pad = mv.size ? 80 : 180, x0 = Math.min(...X) - pad, x1 = Math.max(...X) + pad, y0 = Math.min(...Y) - pad, y1 = Math.max(...Y) + pad;
    const k = Math.min(W / (x1 - x0), H / (y1 - y0), 2.2 * d), ox = W / 2 - (x0 + x1) / 2 * k, oy = H / 2 - (y0 + y1) / 2 * k, r = M.HEX * k / Math.sqrt(3) * 1.05, P = G.player, us = new Set([P, s.foe, ...(s.foes || [])]);
    const at = h => [ox + hx(h) * k, oy + hy(h) * k];
    const base = document.createElement('canvas'); base.width = W; base.height = H; const live = c, b = base.getContext('2d');
    b.fillStyle = '#435d72'; b.fillRect(0, 0, W, H); const hexOn = (g, h, col, q = r) => { const [x, y] = at(h); g.fillStyle = col; g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
    for (const h of M.playable) { const [x, y] = at(h); if (x < -r || y < -r || x > W + r || y > H + r) continue; const o = mv.get(h) ?? G.owner[h]; hexOn(b, h, rgbOf(o, us.has(o) ? 1 : 0.8)); }
    // the day of each hex in the film: how far it lies from the land that its new owner had before
    const far = new Map(); { let ring = hs.filter(h => { for (let i = 0; i < 6; i++) { const j = M.nb[h * 6 + i]; if (j >= 0 && !mv.has(j) && G.owner[j] === G.owner[h]) return true; } return false; }), n = 0; if (!ring.length) ring = hs.slice(0, 1); for (const h of ring) far.set(h, 0); while (ring.length) { n++; const next = []; for (const h of ring) for (let i = 0; i < 6; i++) { const j = M.nb[h * 6 + i]; if (j >= 0 && mv.has(j) && !far.has(j)) { far.set(j, n); next.push(j); } } ring = next; } }
    const last = Math.max(1, ...far.values()), names = [...(s.places && s.places.won || []), ...(s.places && s.places.lost || [])].map(n => M.places.find(p => (p.n === n || p.n0 === n) && mv.has(p.i))).filter(Boolean).slice(0, 3), big = [...box.querySelectorAll('[data-n]')], t0 = performance.now() + 350, T = 1500;
    const frame = () => {
      if (!cv.isConnected) return; const t = still ? 2 : (performance.now() - t0) / T; live.drawImage(base, 0, 0); if (mv.size) {
        for (const h of hs) { const q = Math.max(0, Math.min(1, (t - 0.75 * (far.get(h) ?? last) / last) / 0.25)); if (!q) continue; hexOn(live, h, rgbOf(G.owner[h], 1), r); if (q < 1) hexOn(live, h, `rgba(243,241,236,${0.85 * (1 - q)})`, r); }
        if (t > 0.9) {   // a line around the land that changed hands
          live.globalAlpha = Math.min(1, (t - 0.9) * 5); live.strokeStyle = INK; live.lineWidth = 2 * d; live.lineCap = 'round'; live.beginPath();
          for (const h of hs) { const [x, y] = at(h); for (let i = 0; i < 6; i++) { const j = M.nb[h * 6 + i]; if (j >= 0 && mv.has(j)) continue; const a = i * Math.PI / 3, e = r / 1.05; live.moveTo(x + Math.cos(a - Math.PI / 6) * e, y + Math.sin(a - Math.PI / 6) * e); live.lineTo(x + Math.cos(a + Math.PI / 6) * e, y + Math.sin(a + Math.PI / 6) * e); } }
          live.stroke(); live.font = `500 ${13 * d}px ${MAPF}`; live.textAlign = 'center'; live.textBaseline = 'middle'; live.lineJoin = 'round'; const put = [];
          for (const p of names) { const [x, y] = at(p.i), w = live.measureText(p.n).width / 2, X = Math.max(w + 4 * d, Math.min(W - w - 4 * d, x)), Y = y + 11 * d; if (put.some(q => Math.abs(q[0] - X) < q[2] + w && Math.abs(q[1] - Y) < 14 * d)) continue; put.push([X, Y, w]); live.fillStyle = '#fff'; live.beginPath(); live.arc(x, y, 2.4 * d, 0, 7); live.fill(); live.lineWidth = 3 * d; live.strokeStyle = 'rgba(23,25,28,.8)'; live.strokeText(p.n, X, Y); live.fillText(p.n, X, Y); }
          live.globalAlpha = 1;
        }
      }
      const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); for (const n of big) n.textContent = n.dataset.q + menTxt(t >= 1 ? +n.dataset.n : Math.round(n.dataset.n * e)); if (t < 1.2) requestAnimationFrame(frame);
    }; frame();
  },
};
UI.warEnd = s => WarEnd.open(s);
// which hexes changed hands, and whose they were: for the map of the card
if (typeof Will !== 'undefined' && Will.story) { const st = Will.story; Will.story = function (E, ...a) { const s = st.call(this, E, ...a); if (s && E.own && !s.moved) s.moved = [...M.playable].filter(h => E.own[h] !== G.owner[h] && (E.own[h] === G.player || G.owner[h] === G.player)).map(h => [h, E.own[h]]); return s; }; }

/* ---------------------------------------------------------------- the peace terms dialog, rebuilt around deals */
// a row for each offer: what it does to the land, their answer, ›. A tap opens its card. open: the offer whose card opens at once, after a look at the map
peaceTermsDialog = function (c, capitulated, open) {
  // when a country gives up the simulation opens this window: like a card it stops the clock and waits until no finger is on the screen
  const late = capitulated ? Tap.wait() : 0;
  if (late) { if (!UI.paused) { PeaceUI.held = G.speed; setSpeed(0); } clearTimeout(PeaceUI.late); PeaceUI.late = setTimeout(() => peaceTermsDialog(c, true), late); return; }
  if (PeaceUI.held) { const s = PeaceUI.held; PeaceUI.held = 0; setSpeed(s); }
  const P = G.player, w = findWar(P, c); if (!w) return;
  const allies = Peace.coBelligerents(P, c);
  const presets = [
    ['keep', { preset: 'keep' }], ['districts', { preset: 'districts' }], ['puppet', { preset: 'white', gov: 'puppet' }], ['regime', { preset: 'white', gov: 'regime' }], ['white', { preset: 'white' }],
  ].map(([k, s]) => [k, Object.assign({ d: {}, rep: 0, dmz: false, rel: null, allies: true, gov: null }, s)]);
  const deals = presets.map(([k, s]) => [k, s, Peace.build(P, c, Object.assign({}, s, { cap: !!capitulated }))]);
  // an offer that changes nothing is no offer: their regime is that one already, or somebody else settles their government
  const shown = deals.filter(([k, s, d]) => !s.gov || (d.gov && !(s.gov === 'regime' && Regime.of(c) === regimeFrom(P))));
  const says = new Map(shown.map(([k, , d]) => [k, capitulated ? { ok: true } : Peace.evaluate(d)])), none = [...says.values()].every(r => !r.ok), name = k => PEACE[k][0];
  // what it does to the land, in a few words
  const land = d => { const z = peaceSummary(P, d.land), l = [z.gain && `<span class="good">win ${z.gain}</span>`, z.lose && `<span class="bad">lose ${z.lose}</span>`, z.regain && `<span class="good">get back ${z.regain}</span>`, z.back && `hand back ${z.back}`].filter(Boolean); return l.length ? `${l.join(', ')} hex${l.length === 1 && / 1</.test(l[0]) ? '' : 'es'}` : 'No border changes'; };
  // the card of one offer: their answer, the map, at most four numbers, what it costs beside the land
  const card = k => {
    const [, s, d] = deals.find(x => x[0] === k), r = says.get(k), z = peaceSummary(P, d.land), i = Peace.landInfo(P, d.land), area = peaceArea(P, c, [d.land]), n = (v, p) => `${hexesTxt(v)}${p >= 1000 ? `, ${fmtPop(p)} people` : ''}`, go = capitulated ? 'Sign' : 'Propose';
    const l = [z.gain && ['We win', n(z.gain, z.gp)], z.lose && ['We lose', n(z.lose, z.lp), 1], z.regain && ['We get back', n(z.regain)], z.back && ['We hand back', n(z.back)], i && ['Unrest risk', i.risk, i.risk === 'high'], i && i.later >= 0.3 && [`Output, in ${i.years} year${i.years === 1 ? '' : 's'}`, PeaceUI.later(i)]].filter(Boolean).slice(0, 4);
    const gov = s.gov === 'puppet' ? 'Friendly to us for ten years. Democracies like us less. ' : s.gov ? `They become a ${lowFirst(REGIMES[regimeFrom(P)].n)}. ` : '';
    UI.dialog(`<h2>${flag(c)}${name(k)}</h2><div class="pa">${area ? '<button class="pm" id="pmap"><canvas class="pvc" width="216" height="144"></canvas><span>See on map</span></button>' : ''}<div>${capitulated ? '<b class="good">They accept</b>' : `<b class="${r.ok ? 'good' : 'bad'}">${r.ok ? 'Likely yes' : 'Likely no'}</b>${r.ok ? '' : `<span>${esc(PeaceUI.whyNot(c, r))}</span>`}`}</div></div>
      ${l.length ? `<div class="cl">${l.map(([t, v, bad]) => `<div><span>${t}</span><b class="${bad ? 'bad' : ''}">${v}</b></div>`).join('')}</div>` : ''}${[...Peace.aims(d).filter(a => a.got < a.n).map(a => a.t), ...(d.no || [])].map(t => `<p class="bad pn">${esc(t)}</p>`).join('')}
      <p class="cs">${gov}${capitulated ? 'The war ends today' : 'Answer in about 8 days'}. Truce: 5 years.</p><div class="keys k3"><button id="no">Cancel</button><button id="edit">Adjust</button><button id="yes" class="pri">${go}</button></div>`, box => {
      const m = box.querySelector('#pmap'); if (m) { peaceThumb(m.firstChild, P, c, d.land, area); m.onclick = () => PeaceUI.preview(Peace.build(P, c, d.spec), { title: name(k), goLabel: go, back: () => peaceTermsDialog(c, capitulated, k), go: () => PeaceUI.choose(c, s, capitulated) }); }
      box.querySelector('#edit').onclick = () => PeaceUI.openDeal(c, capitulated, JSON.parse(JSON.stringify(s)));
      box.querySelector('#yes').onclick = () => { UI.closeDialog(); PeaceUI.choose(c, s, capitulated); };
    });
  };
  const head = [WillUI.on(c) ? WillUI.brief(c) : `Their exhaustion ${Math.round(G.cs[c].exh)}`, capitulated ? 'They accept terms for our share' : none ? 'They refuse all of these for now' : '', allies.length ? `With us at the table: ${esc(allies.map(cname).join(', '))}` : ''].filter(Boolean);
  UI.dialog(`<h2>${capitulated ? `${esc(cname(c))} capitulates` : `Peace with ${esc(cname(c))}`}</h2><p class="muted">${head.join('<br>')}</p>` +
    (Will.giveUp() ? `<button class="opt warn" id="giveup"><b>Give up</b><span>This always works.</span></button>` : '') +
    shown.map(([k, , d]) => Cards.row(k, `${name(k)}<small class="cap">${land(d)}</small>`, capitulated ? '' : Cards.yes(says.get(k)), { data: `data-k="${k}"` })).join('') + Cards.row('own', 'Build your own deal', '', { data: 'id="own"' }), box => {
    box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => card(b.dataset.k));
    box.querySelector('#own').onclick = () => PeaceUI.openDeal(c, capitulated);
    const gu = box.querySelector('#giveup'); if (gu) gu.onclick = () => giveUpDialog(() => peaceTermsDialog(c, capitulated));
  });
  if (open && says.has(open)) card(open);
};

// giving up needs a second thought. The same end as on the card "We cannot go on"
function giveUpDialog(back) {
  const P = G.player, t = Will.giveUp(); if (!t) return; let n = 0; for (const h of ownHexes(P)) if (G.ctrl[h] !== P && atWar(P, G.ctrl[h])) n++;
  UI.dialog(`<h2>Give up?</h2><p>${esc(t)}</p><p class="muted">We lose ${hexesTxt(n)} for good and keep ${ownHexes(P).length - n}.</p>
    <button class="opt warn" id="yes"><b>Give up</b><span>The war ends today</span></button><button class="opt" id="no"><b>Fight on</b></button>`, box => {
    box.querySelector('#yes').onclick = () => { UI.closeDialog(); if (Will.giveUp()) Act.run({ t: 'We gave up', main: 'hexes', bad: true, keep: true, go: ['diplomacy', 'Treaties'] }, () => Will.end()); else UI.notify('We stand again: no need to give up', 'info'); UI.render(); dirtyMap = true; };
    box.querySelector('#no').onclick = () => { UI.closeDialog(); if (back) back(); };
  });
}

/* ---------------------------------------------------------------- hooks */
(function () {
  // map taps build the deal while the deal sheet is open
  const tp = tap;
  tap = function (h) { if (UI.deal) return PeaceUI.tapDeal(h); return tp(h); };
  // breaking a truce needs a second thought
  const aw = ACT.war;
  ACT.war = function (d) {
    const c = +d.c, t = Peace.truce(G.player, c);
    if (!t) return aw.call(ACT, d);
    UI.dialog(`<h2>Break the truce with ${esc(cname(c))}?</h2><p>You signed a truce with ${esc(cname(c))} that lasts until ${dateStr(t.until)}.</p><p class="muted">Breaking it: stability −10, legitimacy −8, relations −30 with them and −15 with everyone else. Any demilitarised zone between you ends.</p>
      <button class="opt" id="yes"><b>Break the truce</b><span>Next: the price of the war</span></button><button class="opt" id="no"><b>Keep the truce</b></button>`, box => {
      box.querySelector('#yes').onclick = () => aw.call(ACT, d);
      box.querySelector('#no').onclick = () => UI.closeDialog();
    });
  };
  // treaties in the diplomacy panel, reparations in the economy panel
  const pd = UI.p_diplomacy.bind(UI);
  UI.p_diplomacy = function () {
    const h = pd(), t = PeaceUI.treaties(); if (!t) return h;
    const i = h.indexOf('<h3>Your wars</h3>'), j = i >= 0 ? h.indexOf('<h3>', i + 5) : h.indexOf('<h3>');
    return j >= 0 ? h.slice(0, j) + t + h.slice(j) : h + t;
  };
  const pe = UI.p_economy.bind(UI);
  UI.p_economy = function () {
    const h = pe(), e = G.ec[G.player];
    const own = Stake.all(G.player), mine = own ? `<div class="row"><div class="grow"><b>Our companies abroad</b><small>Worth ${money(own)}, they bring ${money(Stake.income(G.player))} a year</small></div></div>` : '';
    const r = Peace.reps(G.player); if (!e || (!r.in && !r.out)) return mine + h;
    return mine + `<div class="row"><div class="grow"><b>Payments between states</b><small>${r.in ? `Received ${money(r.in)} a year` : ''}${r.in && r.out ? ' · ' : ''}${r.out ? `Paid ${money(r.out)} a year` : ''}</small></div></div>` + h;
  };
  setTimeout(() => { const b = $('dealb'); if (b && typeof rotScroll === 'function') rotScroll(b); const x = $('dealx'); if (x) x.onclick = () => PeaceUI.closeDeal(); }, 0);
})();
