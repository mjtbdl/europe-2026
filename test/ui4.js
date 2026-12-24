/* Europe 2026 — peace screens: terms with small maps, your own deal built on the map, the other side's offers and demands,
   truce warnings, and treaty notes on hexes, diplomacy and the economy */

const PeaceUI = {
  resume: 0, held: 0, late: 0,
  pause() { if (!UI.paused && !this.resume) { this.resume = G.speed || 2; setSpeed(0); } },
  unpause() { if (this.resume) { const s = this.resume; this.resume = 0; setSpeed(s); } },
  // the map shows the borders of a deal: owner colours, stripes where land changes hands, gold for a freed nation, dark stripes for a demilitarised zone
  show(deal) {
    R.preview = deal.land;
    R.chg = [...deal.land].filter(([h, o]) => o !== G.owner[h]).map(([h]) => h);
    R.hi = deal.rel ? deal.rel.hexes : null;
    R.dmzv = deal.dmz ? Peace.zoneHexes(deal.x, deal.y, deal.land) : null;
    dirtyMap = true;
  },
  clear() { R.preview = null; R.chg = null; R.hi = null; R.dmzv = null; dirtyMap = true; },
  fit(deal, rightPx) {
    const area = peaceArea(deal.x, deal.y, [deal.land]); if (!area) return;
    const [x0, y0, x1, y1] = area, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const W = Math.max(200, View.w - (rightPx || 0) * View.dpr);
    View.s = Math.max(View.minS, Math.min(View.maxS, Math.min(W / (x1 - x0), View.h * 0.82 / (y1 - y0))));
    View.x = cx - W / 2 / View.s; View.y = cy - View.h * 0.47 / View.s; clampView(); R.dirty = true;
  },
  infoLine(info) {
    if (!info) return '';
    return `<br><small class="muted">${info.cultures.map(esc).join(', ')} · unrest risk ${info.risk}${info.out >= 0.5 ? ` · output +${info.out.toFixed(info.out < 10 ? 1 : 0)}%` : ''}${info.res.length ? ' · ' + info.res.join(', ') : ''}</small>`;
  },
  legend(deal) { return `Striped hexes change hands${deal.rel ? ' · gold: ' + esc(deal.rel.name) : ''}${deal.dmz ? ' · dark stripes: demilitarised zone' : ''}`; },
  // the borders of one deal on the big map, with a bar to go back or go ahead
  preview(deal, o) {
    this.show(deal); this.pause();
    UI.closeDialog(); UI.close(); hideCard(); this.fit(deal, 0);
    const P = G.player, s = peaceSummary(P, deal.land), bar = $('pvbar');
    bar.innerHTML = `<div class="t"><b>${esc(o.title)}</b>${s.html}${this.infoLine(Peace.landInfo(P, deal.land))}<small>${this.legend(deal)}</small></div><button id="pvback">Back</button><button id="pvgo" class="pri">${esc(o.goLabel)}</button>`;
    bar.classList.add('on'); document.documentElement.classList.add('pv');
    const done = () => { this.clear(); bar.classList.remove('on'); document.documentElement.classList.remove('pv'); this.unpause(); };
    bar.querySelector('#pvback').onclick = () => { done(); o.back(); };
    bar.querySelector('#pvgo').onclick = () => { done(); o.go(); };
  },
  // why they refuse a deal, in one or two short sentences: what would have to change
  whyNot(c, ev) {
    const w = findWar(G.player, c), l = []; if (ev.ok || !w) return '';
    if (ev.s === -99) return `${cname(c)} is ahead and wants to keep more of what it holds.`;
    const top = ev.items.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0], will = Math.round(Will.inWar(w, c));
    if (top && top[1] >= 10) l.push(`Too much for them: ${top[0][0].toLowerCase() + top[0].slice(1)}.`);
    if (will > WILL.idle) l.push(`Their will to fight is still ${will}. They sign more when it falls.`);
    return l.join(' ') || 'A little less, or a little more war, and they may agree.';
  },
  // propose (or, after a capitulation, impose) a deal
  choose(c, spec, capitulated) {
    const P = G.player; if (!findWar(P, c)) return;
    if (capitulated) { Peace.apply(Peace.build(P, c, Object.assign({}, spec, { cap: true }))); UI.notify(`Peace with ${cname(c)}: our terms are signed`, 'good'); Snd.play('goal'); UI.render(); return; }
    Ops.start({ k: 'peace', c: P, t: c, spec: JSON.parse(JSON.stringify(spec)), days: 6 + rnd() * 5 });
    UI.notify(`Envoys meet ${cname(c)}'s negotiators. An answer comes in about a week; fighting goes on meanwhile.`, 'info'); UI.render();
  },

  /* ---------------------------------------------------------------- the other side's offers and demands */
  offerCard(c, mode, x, y, spec) {
    if (!findWar(x, y)) return;
    const P = G.player, deal = Peace.build(x, y, spec), ask = mode === 'ask', w = findWar(x, y), tired = Will.counts(w) && Will.inWar(w, P) <= WILL.worn && Will.inWar(w, c) <= WILL.worn;
    const s = peaceSummary(P, deal.land);
    const ev = {
      kind: ask ? 'good' : 'war', hex: homeCap(c),
      title: tired ? 'Both sides are worn out' : ask ? `${cname(c)} asks for peace` : `${cname(c)} demands terms`,
      text: ask ? `${cname(c)} has lost ground and its people are tired of war. Its government offers peace on these terms:` : `${cname(c)} holds the upper hand and offers to end the war on its terms:`,
      html: `<ul class="terms">${Peace.terms(deal).map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="pvrow"><canvas class="pvc" width="216" height="144"></canvas><div class="pvx"><span class="pvs">${s.html}${this.infoLine(Peace.landInfo(P, deal.land))}</span></div></div>`,
      after(box) { const cv = box.querySelector('canvas.pvc'), area = peaceArea(x, y, [deal.land]); if (cv && area) peaceThumb(cv, x, y, deal.land, area); },
      options: [
        { label: ask ? 'Accept' : 'Accept their terms', effect: ask ? 'The war ends on these terms.' : 'The war ends; we give way.', fn: () => { if (findWar(x, y)) Peace.apply(Peace.build(x, y, spec)); } },
        { label: 'See it on the map', effect: 'Look at the new borders first, then decide.', fn: () => this.preview(Peace.build(x, y, spec), { title: ev.title, goLabel: 'Accept', back: () => this.offerCard(c, mode, x, y, spec), go: () => { if (findWar(x, y)) Peace.apply(Peace.build(x, y, spec)); } }) },
        { label: ask ? 'Fight on' : 'Refuse', effect: 'The war goes on. They may try again later.', fn: () => { } },
      ],
    };
    UI.eventCard(ev);
  },

  /* ---------------------------------------------------------------- your own deal */
  openDeal(c, capitulated, spec) {
    const P = G.player; if (!findWar(P, c)) return;
    UI.closeDialog(); UI.close(); hideCard(); R.sel.clear();
    UI.deal = { c, cap: !!capitulated, spec: spec || { preset: 'keep', d: {}, gov: null, rep: 0, dmz: false, rel: null, allies: true } };
    this.pause();
    $('deal').classList.add('on'); document.documentElement.classList.add('pv');
    $('dealt').textContent = `${capitulated ? 'Terms for' : 'Peace with'} ${cname(c)}`;
    const deal = this.renderDeal();
    if (deal) this.fit(deal, $('deal').offsetWidth + 12);
  },
  closeDeal() {
    UI.deal = null; this.clear();
    $('deal').classList.remove('on'); document.documentElement.classList.remove('pv'); this.unpause();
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
    if (D.cap) h += `<div class="dv ok"><b>They gave up: they accept these terms, but only our share is ours to take</b></div>`;
    else h += `<div class="dv ${ev.ok ? 'ok' : 'no'}"><b>${ev.ok ? 'They would accept' : 'They would refuse'}</b><small>You ask ${askP} · they would give ${giveP}. Winning battles, holding land, their capital and ${WillUI.on(c) ? 'a low will to fight' : 'their exhaustion'} make them give more.${ev.ok ? '' : ' ' + this.whyNot(c, ev)}</small>
      <div class="dbar"><i class="g" style="width:${Math.round(100 * giveP / top)}%"></i><i class="a" style="width:${Math.round(100 * askP / top)}%"></i></div></div>`;
    h += `<div class="dsum">${s.html}${this.infoLine(info)}</div>`;
    h += `<h3>Land</h3><div class="chips">${chip('preset', 'keep', 'Each keeps what it holds', sp.preset === 'keep')}${chip('preset', 'districts', 'Whole districts', sp.preset === 'districts')}${chip('preset', 'white', 'Borders as before', sp.preset === 'white')}</div>
      <p class="hint">Tap their districts on the map to demand them or drop them. Tap your own districts they hold to take them back or let them keep them.${Object.keys(sp.d || {}).length ? ' <button class="link" data-g="clear">Undo district changes</button>' : ''}</p>`;
    h += `<h3>Government</h3><div class="chips">${chip('gov', '', 'Leave it', !sp.gov)}${chip('gov', 'puppet', 'Friendly government', sp.gov === 'puppet')}${chip('gov', 'regime', 'Regime like ours', sp.gov === 'regime')}</div>`;
    h += `<h3>Reparations</h3><div class="chips">${chip('rep', 0, 'None', !sp.rep)}${chip('rep', 1, `${money(Peace.repAmt(c, 1))} a year`, sp.rep === 1)}${chip('rep', 2, `${money(Peace.repAmt(c, 2))} a year`, sp.rep === 2)}</div><p class="hint">Paid to us for ten years.</p>`;
    h += `<h3>Demilitarised zone</h3><div class="chips">${chip('dmz', 0, 'No', !sp.dmz)}${chip('dmz', 1, 'Yes', !!sp.dmz)}</div><p class="hint">Their brigades stay out of a strip two hexes deep along the border for ten years.</p>`;
    if (rels.length || sp.rel != null) h += `<h3>Set a nation free</h3><div class="chips">${chip('rel', '', 'No', sp.rel == null)}${rels.map(r => chip('rel', r.cul, `${esc(r.name)} · ${r.hexes.length} hexes`, sp.rel === r.cul)).join('')}</div><p class="hint">A new state, friendly to us, from their land where that people is the majority.</p>`;
    if (allies.length) h += `<h3>Allies in this war</h3><div class="chips">${chip('allies', 1, `Peace for ${esc(allies.map(cname).join(', '))} too`, !!sp.allies)}${chip('allies', 0, 'Separate peace', !sp.allies)}</div><p class="hint">${sp.allies ? 'They keep what they hold.' : 'They fight on alone and resent it: relations −20.'}</p>`;
    h += `<h3>Terms</h3><ul class="terms">${Peace.terms(deal).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    h += `<div class="btns dgo"><button class="pri" data-g="go">${D.cap ? 'Sign these terms' : ev.ok ? 'Propose' : 'Propose anyway'}</button><button data-g="cancel">Cancel</button></div>`;
    const body = $('dealb'), st = body.scrollTop; body.innerHTML = h; Tap.scroll(body, st);
    body.querySelectorAll('[data-g]').forEach(b => b.onclick = e => {
      e.stopPropagation(); const g = b.dataset.g, v = b.dataset.v;
      if (g === 'go') { const spec = Object.assign({}, sp), cap = D.cap; this.closeDeal(); this.choose(c, spec, cap); return; }
      if (g === 'cancel') { this.closeDeal(); return; }
      if (g === 'clear') sp.d = {};
      else if (g === 'preset') { sp.preset = v; sp.d = {}; }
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
      const all = hs.every(x => deal.land.get(x) === P);
      const shut = !all && Peace.closed(P, c, d); if (shut) { UI.notify(shut, 'info'); return; }
      D.spec.d[d] = all ? 0 : 1;
      UI.notify(all ? `Dropped ${dn}` : `Demanding all of ${dn}`, 'info');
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
    if (own < NC() && M.countries[own] && M.countries[own].cap === h) n += `<div class="sub" style="margin-top:6px">Seat of government of ${esc(cname(own))}${G.caph && G.caph[own] != null && G.caph[own] !== h ? ' (for now)' : ''}</div>`;
    else if (G.caph && G.caph[own] === h && M.countries[own].cap !== h) n += `<div class="sub" style="margin-top:6px">Capital of ${esc(cname(own))}; the government sits in ${esc(hexName(M.countries[own].cap))} for now</div>`;
    if (G.dip && G.dip.dmz) for (const z of G.dip.dmz) if (z.until > G.day && Peace.zoneSet(z).has(h)) n += `<div class="sub" style="margin-top:6px">Demilitarised zone: no ${esc(cname(z.c))} brigades until ${dateStr(z.until)}</div>`;
    return n;
  },
  treaties() {
    const P = G.player; if (!G.dip) return ''; Peace.ensure();
    const rows = [];
    for (const t of G.dip.truce) if (t.until > G.day && (t.a === P || t.b === P)) { const o = t.a === P ? t.b : t.a; rows.push(`${flag(o)} Truce with ${esc(cname(o))} until ${dateStr(t.until)}<small>Declaring war before then breaks it: stability −10, relations fall everywhere.</small>`); }
    for (const z of G.dip.dmz) if (z.until > G.day && (z.c === P || z.by === P)) rows.push(z.c === P ? `Demilitarised zone along the border with ${esc(cname(z.by))}<small>Our brigades stay out of ${z.hexes.length} hexes until ${dateStr(z.until)}.</small>` : `${flag(z.c)} ${esc(cname(z.c))} keeps its brigades away from our border<small>${z.hexes.length} hexes, until ${dateStr(z.until)}.</small>`);
    for (const r of G.dip.rep) if (r.until > G.day && (r.f === P || r.t === P)) rows.push(r.t === P ? `${flag(r.f)} ${esc(cname(r.f))} pays us ${money(r.amt)} a year<small>Reparations until ${dateStr(r.until)}.</small>` : `We pay ${esc(cname(r.t))} ${money(r.amt)} a year<small>Reparations until ${dateStr(r.until)}.</small>`);
    if (!rows.length) return '';
    return `<h3>Treaties</h3>` + rows.map(r => `<div class="row"><div class="grow">${r}</div></div>`).join('');
  },
};

/* ---------------------------------------------------------------- the peace terms dialog, rebuilt around deals */
peaceTermsDialog = function (c, capitulated) {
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
  const area = peaceArea(P, c, deals.slice(0, 2).map(x => x[2].land));
  const allyLine = allies.length ? ` Our allies at war with them (${esc(allies.map(cname).join(', '))}) make peace too and keep what they hold.` : '';
  UI.dialog(`<h2>${capitulated ? `${esc(cname(c))} capitulates` : `Peace with ${esc(cname(c))}`}</h2><p class="muted" style="font-size:13px">War score ${Math.round(wsFor(w, P) || 0)}. ${WillUI.on(c) ? WillUI.brief(c) : `Their exhaustion ${Math.round(G.cs[c].exh)}`}. You hold ${pct(occupiedShareOf(w, c) || 0)} of their land.${capitulated ? ' They accept our terms for our share: districts in which we hold land, and our own claims.' : ''}${allyLine} Every peace brings a five-year truce.</p>` +
    (Will.giveUp() ? `<button class="opt warn" id="giveup"><b>Give up</b><span>We have lost ${Math.round(Will.lost(P) * 100)}% of the country, too much to go on. ${esc(Will.giveUp())} This always works.</span></button>` : '') +
    `<button class="opt pri" id="own"><b>Build your own deal</b><span>Pick districts on the map, reparations, a demilitarised zone, a freed nation, and more.</span></button>` +
    deals.map(([k, s, d]) => { const r = capitulated ? { ok: true } : Peace.evaluate(d); const sm = peaceSummary(P, d.land);
      return `<div class="opt pv">${area ? `<canvas class="pvc" width="216" height="144" data-m="${k}"></canvas>` : ''}<div class="pvx"><b>${PEACE[k][0]}</b><span>${PEACE[k][1]}</span><span class="pvs">${sm.html}${PeaceUI.infoLine(Peace.landInfo(P, d.land))}</span><span>${r.ok ? 'They would likely accept.' : `They would refuse for now. ${esc(PeaceUI.whyNot(c, r))}`}</span><div class="btns"><button data-m="${k}">See on map</button><button data-e="${k}">Adjust</button><button class="pri" data-k="${k}">${capitulated ? 'Choose' : 'Propose'}</button></div></div></div>`; }).join('') +
    `<button class="opt" id="no"><b>Keep fighting</b></button>`, box => {
    const spec = k => presets.find(x => x[0] === k)[1], deal = k => deals.find(x => x[0] === k)[2];
    if (area) box.querySelectorAll('canvas[data-m]').forEach(cv => peaceThumb(cv, P, c, deal(cv.dataset.m).land, area));
    box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const k = b.dataset.m; PeaceUI.preview(Peace.build(P, c, spec(k)), { title: PEACE[k][0], goLabel: capitulated ? 'Choose' : 'Propose', back: () => peaceTermsDialog(c, capitulated), go: () => PeaceUI.choose(c, spec(k), capitulated) }); });
    box.querySelectorAll('[data-e]').forEach(b => b.onclick = () => PeaceUI.openDeal(c, capitulated, JSON.parse(JSON.stringify(spec(b.dataset.e)))));
    box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { UI.closeDialog(); PeaceUI.choose(c, spec(b.dataset.k), capitulated); });
    box.querySelector('#own').onclick = () => PeaceUI.openDeal(c, capitulated);
    const gu = box.querySelector('#giveup'); if (gu) gu.onclick = () => giveUpDialog(() => peaceTermsDialog(c, capitulated));
    box.querySelector('#no').onclick = () => UI.closeDialog();
  });
};

// giving up needs a second thought. The same end as on the card "We cannot go on"
function giveUpDialog(back) {
  const P = G.player, t = Will.giveUp(); if (!t) return; let n = 0; for (const h of ownHexes(P)) if (G.ctrl[h] !== P && atWar(P, G.ctrl[h])) n++;
  UI.dialog(`<h2>Give up?</h2><p>${esc(t)}</p><p class="muted" style="font-size:13px">We lose ${n} hexes for good and keep ${ownHexes(P).length - n}.</p>
    <button class="opt warn" id="yes"><b>Give up</b><span>The war ends today</span></button><button class="opt" id="no"><b>Fight on</b></button>`, box => {
    box.querySelector('#yes').onclick = () => { UI.closeDialog(); if (Will.giveUp()) Will.end(); else UI.notify('We stand again: no need to give up', 'info'); UI.render(); dirtyMap = true; };
    box.querySelector('#no').onclick = () => { UI.closeDialog(); if (back) back(); };
  });
}

/* ---------------------------------------------------------------- hooks */
(function () {
  // map taps build the deal while the deal sheet is open
  const tp = tap;
  tap = function (h) { if (UI.deal) return PeaceUI.tapDeal(h); return tp(h); };
  const tl = tapLabel;
  tapLabel = function (cx, cy) { if (UI.deal) return false; return tl(cx, cy); };
  // breaking a truce needs a second thought
  const aw = ACT.war;
  ACT.war = function (d) {
    const c = +d.c, t = Peace.truce(G.player, c);
    if (!t) return aw.call(ACT, d);
    UI.dialog(`<h2>Break the truce with ${esc(cname(c))}?</h2><p>You signed a truce with ${esc(cname(c))} that lasts until ${dateStr(t.until)}.</p><p class="muted" style="font-size:13px">Breaking it: stability −10, legitimacy −8, relations −30 with them and −15 with everyone else. Any demilitarised zone between you ends.</p>
      <button class="opt warn" id="yes"><b>Break the truce</b><span>Then decide on war</span></button><button class="opt" id="no"><b>Keep the truce</b></button>`, box => {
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
    if (!e || (!e.repIn && !e.repOut)) return h;
    return `<div class="row"><div class="grow"><b>Reparations</b><small>${e.repIn ? `Received ${money(e.repIn)} a year` : ''}${e.repIn && e.repOut ? ' · ' : ''}${e.repOut ? `Paid ${money(e.repOut)} a year` : ''}</small></div></div>` + h;
  };
  setTimeout(() => { const b = $('dealb'); if (b && typeof rotScroll === 'function') rotScroll(b); const x = $('dealx'); if (x) x.onclick = () => PeaceUI.closeDeal(); }, 0);
})();
