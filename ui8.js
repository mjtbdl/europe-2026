/* Europe 2026: screens of version 3.3. The chance to win before an attack, what enemy brigades are, armies and their orders, attacks over the sea,
   plans with allies, and brigades that go home. The rules are in battle.js, armies.js and landing.js */
'use strict';

const placeOf = h => nearPlaceName(h).replace(/^near /, '');
const Fight = {
  tone: p => (p >= 0.6 ? 'good' : p < 0.4 ? 'bad' : ''),
  // the forecast in a window: chance, days, losses, what would work better (tip), reasons
  html(f, t, us = true, tip = '') {
    const men = n => menOf(Math.round(n)); return `<p><b class="${this.tone(us ? f.p : 1 - f.p)}">Chance to win: ${Battle.text(us ? f.p : 1 - f.p)}</b></p><div class="meter"><i style="width:${pct(us ? f.p : 1 - f.p)}"></i></div>
      <p class="muted">About ${daysTxt(f.days)}. We lose about ${men(us ? f.casA : f.casD)} men, they lose about ${men(us ? f.casD : f.casA)}.</p>${tip}${WhyUI.list(Battle.why(f, t, us).slice(0, 8))}<p class="muted">Above zero speaks for ${us ? 'the attack' : 'them'}. Luck decides the rest.</p>`;
  },
  defs: t => uAt(t).filter(x => fights(G.player, x.c)),
  // the question before an attack. go: what "Attack" does. more: a line about armies that lose brigades
  ask(att, t, go, more = '') {
    const f = Battle.forecast(att, t, this.defs(t), { blind: !seesHex(t) }), n = att.length; R.path = null; UI.autoPause('event');
    TableUI.ask(`Attack ${esc(atPlace(t))}?`, `<p>${n} brigade${n === 1 ? '' : 's'} of ours against ${this.defs(t).length}.${more ? ' ' + esc(more) : ''}</p>${this.html(f, t, true, f.p < 0.475 ? `<p>${Battle.evenText(G.player, t, this.defs(t))}</p>` : '')}`, [['Attack', '', go, f.p >= 0.5 ? 'pri' : ''], ['Not now', '', null, f.p >= 0.5 ? '' : 'pri']]);
  },
  // those who would go: as many of the strongest next to it as there is room for. The button and the question count the same brigades
  best(t) { return Battle.near(G.player, t).slice().sort((a, b) => attackPower(b, t) - attackPower(a, t)).slice(0, Math.round(BATTLE.width * STEP)); },
  // the button on the card of an enemy hex: everybody who stands next to it
  now(t) {
    const att = this.best(t); if (!att.length || !this.defs(t).length) return;
    this.ask(att, t, () => { R.sel = new Set(att.map(u => u.id)); orderTo(t, false, true); R.sel.clear(); dirtyMap = true; showHex(t); });
  },
  // what the brigades of one country in a hex are: a line for each kind
  brigades(l) {
    const by = {}; for (const u of l) (by[u.t] = by[u.t] || []).push(u); const avg = (us, g) => us.reduce((s, u) => s + g(u), 0) / us.length;
    return Object.entries(by).map(([t, us]) => { const dug = avg(us, u => u.ent), out = us.filter(u => u.out).length; return `<br><small class="muted">${us.length} ${TYPES[t].n.toLowerCase()}: men ${pct(avg(us, u => u.men / fullMen(u)))}, organisation ${pct(avg(us, u => Math.max(0, u.org) / TYPES[u.t].org))}${dug >= 0.05 ? `, dug in ${pct(dug)}` : ''}${out ? `, <span class="bad">${out === us.length ? '' : out + ' '}without supply</span>` : ''}</small>`; }).join('');
  },
  // a battle that runs, on the card of its hex
  running(t, b) { const P = G.player, f = Battle.now(t); if (!f) return ''; const us = b.ac === P || friendly(P, b.ac), def = !us && (b.dc === P || friendly(P, b.dc)), p = def ? 1 - f.p : f.p; return `${us || def ? 'our chance to win' : `chance of ${esc(cname(b.ac))} to win`}: <b class="${us || def ? this.tone(p) : ''}">${Battle.text(p)}</b>, about ${daysTxt(f.days)} more`; },
  // the buttons on the card of a hex
  buttons(h) {
    const P = G.player, k = G.ctrl[h], b = [], hostile = fights(P, k); if (!enemiesOf(P).length) return '';
    if (hostile && seesHex(h)) { const d = this.defs(h), att = d.length ? this.best(h) : []; if (att.length) b.push(`<button data-c="fight">Attack (chance: ${Battle.pct(Battle.forecast(att, h, d).p)})</button>`); }
    if (hostile ? Plans.friends(k).length : (k === P || friendly(P, k)) && nearFoe(P, h) && enemiesOf(P).some(e => Plans.friends(e).length)) b.push(`<button data-c="allies">${hostile ? 'Ask an ally to attack here' : 'Ask an ally to hold this'}</button>`);
    return b.length ? `<div class="btns" style="margin-top:8px">${b.join('')}</div>` : '';
  },
};

/* ---------------------------------------------------------------- plans with allies */
const PlanUI = {
  ask(h) {
    const P = G.player, how = fights(P, G.ctrl[h]) ? 'attack' : 'hold', l = [...new Set((how === 'attack' ? [G.ctrl[h]] : enemiesOf(P)).flatMap(e => Plans.friends(e)))].map(k => { const no = Plans.no(k, h, how), L = no ? [] : Plans.why(k, h, how); return { k, no, L, s: Causes.sum(L) }; }).sort((a, b) => !!a.no - !!b.no || b.s - a.s);
    TableUI.ask(`Who should ${how} ${how === 'attack' ? esc(atPlace(h)) : esc(placeOf(h))}?`, '', [...l.slice(0, 6).map(x => [`${flag(x.k)} ${esc(cname(x.k))}`, `${x.s > 0 ? 'Would agree' : 'Would refuse'}. ${esc(x.L.length ? (x.s > 0 ? best1(x.L) : worst(x.L)) : '')}`, () => this.one(x.k, h, how), '', x.no]), ['Close', '']]);
  },
  one(k, h, how) {
    const L = Plans.why(k, h, how), s = Causes.sum(L), N = cname(k); TableUI.ask(`${flag(k)}${esc(N)}: ${how} ${esc(how === 'attack' ? atPlace(h) : placeOf(h))}`, `<p>About ${pct(ARMYV.plan.team)} of its brigades would go there for ${ARMYV.plan.days} days. We would owe it a favour of ${ARMYV.plan.favour}.</p>${TableUI.verdict(k, s)}${WhyUI.list(L)}`,
      [['Ask for it', '', () => { const r = Plans.ask(k, h, how); UI.notify(r.ok ? `${N} agrees. Its brigades set out for ${placeOf(h)}` : `${N} refuses: ${lowFirst(worst(r.L))}`, r.ok ? 'good' : 'bad', h); dirtyMap = true; R.ovDirty = true; }, 'pri'], ['Not now', '']]);
  },
  html() { const l = Plans.list().filter(p => p.a === G.player); return l.length ? `<h3>Plans with allies</h3>${l.map(p => `<div class="row">${flag(p.k)}<div class="grow"><b>${esc(cname(p.k))}</b><small>${esc(Plans.text(p))}</small></div><button data-act="goHex" data-h="${p.h}">Show</button><button data-act="planEnd" data-k="${p.k}">End</button></div>`).join('')}` : ''; },
  // from where the arrow of a plan starts: the middle of the brigades that go there. Counted once a day
  from(p) { if (p._d !== G.day) { const l = Plans.team(p.k, p.h).slice(0, 6).map(x => x[0]); Object.defineProperty(p, '_d', { value: G.day, writable: true, configurable: true }); Object.defineProperty(p, '_f', { value: l.length ? [l.reduce((s, u) => s + hx(u.h), 0) / l.length, l.reduce((s, u) => s + hy(u.h), 0) / l.length] : null, writable: true, configurable: true }); } return p._f; },
};

/* ---------------------------------------------------------------- armies */
const ArmyUI = {
  mode(a) {
    if (a.push) return `${Push.text(a)}${enemiesOf(G.player).some(e => fights(G.player, e)) ? '' : '. Waits while the ceasefire holds'}`;
    if (a.mode === 'offensive') { const x = a.sea && Landing.list().find(y => y.id === a.sea); return `Goal: ${placeOf(a.target)}${x ? `. ${Landing.text(x)}` : !fights(G.player, a.enemy) && atWar(G.player, a.enemy) ? '. Waits while the ceasefire holds' : ''}`; }
    if (a.mode === 'front') return a.pz != null ? `Stands at the border with ${cname(a.pz)}` : a.past ? 'Waits at its line: the front has moved on' : `Holds ${a.zone ? 'a part of the front' : 'the front'} against ${Army.against(a)}`; return a.mode === 'reserve' ? 'In reserve: it fills gaps in the front by itself' : 'No orders';
  },
  row(a) {
    const l = Army.units(a), n = l.length, wait = AI.waitText(a), avg = g => (n ? l.reduce((s, u) => s + g(u), 0) / n : 0), g = a.gen, res = l.filter(u => u.res).length;
    return `<div class="row ${(this.on() || {}).id === a.id ? 'in' : ''}" style="flex-wrap:wrap" data-act="armySel" data-id="${a.id}"><div class="grow"><b>${esc(a.name)}</b><small>${n} brigade${n === 1 ? '' : 's'}${n ? `, men ${pct(avg(u => u.men / fullMen(u)))}, organisation ${pct(avg(u => Math.max(0, u.org) / typeOf(u).org))}` : ''}${res && a.mode !== 'reserve' ? `, ${res} in reserve` : ''}</small><small class="${a.mode === 'none' && enemiesOf(G.player).length ? 'bad' : ''}">${esc(this.mode(a))}</small>${wait ? `<small class="bad">${esc(wait)}</small>` : ''}<small>${g ? `General ${esc(g.n)}, ${esc(g.t.toLowerCase())}, ${['', 'one star', 'two stars', 'three stars', 'four stars'][g.rank] || 'one star'}` : 'No general'}${g ? `. ${esc(GENTRAIT[g.t])}` : ''}</small></div>
      <div class="btns" style="width:100%;margin:2px 0 0"><button class="${a.mode === 'none' ? 'pri' : ''}" data-act="armyOrders" data-id="${a.id}">Orders</button><button data-act="armyEdit" data-id="${a.id}">Edit</button><button data-act="armyMore" data-id="${a.id}">More</button></div></div>`;
  },
  html() {
    const n = Army.idle().length, war = enemiesOf(G.player).length; return `<div class="muted">Tap an army to see its brigades and its front in yellow on the map.</div>${war && n ? `<div class="btns"><button class="pri" data-act="defendAll">Defend the front: ${n} brigade${n === 1 ? '' : 's'} without orders</button></div>` : ''}${G.armies.map(a => this.row(a)).join('')}`;
  },
  // the army stays chosen, so that its new order can be seen
  give(a, o) { Act.run(armySpec(a), () => Army.order(a, o)); this.keep(a); },
  keep(a) { if (G.armies.includes(a)) this.show(a.id); dirtyMap = true; UI.render(); },
  orders(id) {
    const a = Army.get(id); if (!a) return; const P = G.player, en = enemiesOf(P), b = [], on = f => (f ? 'pri' : ''); if (!Army.units(a).length) return UI.notify(`${a.name} has no brigades`, 'info'); this.pickArmy(id);
    if (en.length) {
      b.push(['Take a place', 'Then tap the goal on the map. If no road leads there, the army goes by ship.', () => ACT.armyOff({ id })], ['Push to a line', 'Draw it in enemy land. The army goes forward over the whole width, then holds the line.', () => ACT.armyDraw({ id, push: 1 }), on(!!a.push)], [`Hold the front${en.length > 1 ? ' against all our enemies' : ` against ${esc(cname(en[0]))}`}`, 'It spreads over the border and drives out who comes over it.', () => this.give(a, { mode: 'front', enemy: -1 }), on(a.mode === 'front' && !a.zone)]);
      if (en.length > 1) for (const e of en.slice(0, 4)) b.push([`Only against ${esc(cname(e))}`, '', () => this.give(a, { mode: 'front', enemy: e })]);
      b.push(['Hold a part of the front', 'Draw it along the front as it is now. The army stays on our side.', () => ACT.armyDraw({ id })], ['Wait in reserve', 'It stays behind the front, fills gaps there, and drives out enemies who come near it.', () => this.give(a, { mode: 'reserve' }), on(a.mode === 'reserve')]);
    } else for (const k of Pol.neighbours(P).filter(k => isState(k) && facing(P, [k]).length).sort((x, y) => Pol.rel(P, x) - Pol.rel(P, y)).slice(0, 6)) b.push([`Stand at the border with ${esc(cname(k))}`, `Relations ${WhyUI.num(Pol.rel(P, k)) || 0}. It will see our brigades there.`, () => this.give(a, { mode: 'front', pz: k }), on(a.pz === k)]);
    if (a.mode !== 'none') b.push(['No orders', 'The brigades stay where they are.', () => Act.tap('armyStop', { id: String(id) })]); this.ask(`${esc(a.name)}: orders`, `<p class="muted">Now: ${esc(lowFirst(this.mode(a)))}.</p>`, [...b, ['Close', '']]);
  },
  ask: (...x) => TableUI.ask(...x),
  bold(id) { const a = Army.get(id); if (a) this.pickArmy(id); if (a) this.ask(`${esc(a.name)}: how bold?`, '<p class="muted">On the way to its goal an army attacks when the chance to win is good enough. Bold armies are faster and lose more men.</p>', [...Army.BOLD.map(([n, p], i) => [n, `Attacks from a chance of ${pct(p)}.`, () => { a.bold = i; UI.notify(`${a.name}: ${n.toLowerCase()}, attacks from ${pct(p)}`, 'info'); }, i === (a.bold ?? 1) ? 'pri' : '']), ['Close', '']]); },
  more(id) { const a = Army.get(id); if (!a) return; this.pickArmy(id); const us = Army.units(a); this.ask(esc(a.name), '', [['Rename', 'Give the army a name of your own.', () => this.rename(id)], ['Boldness', `${Army.BOLD[a.bold ?? 1][0]}: attacks from a chance of ${pct(Army.BOLD[a.bold ?? 1][1])}.`, () => this.bold(id)], ...this.moves(us, a), ['Disband the army', 'Its brigades stay where they are, without orders.', () => Act.tap('armyDel', { id: String(id) })], ['Close', '']]); },
  rename(id) {
    const a = Army.get(id); if (!a) return; UI.dialog(`<h2>Rename the ${esc(a.name)}</h2><div class="nm-in"><input type="text" maxlength="${Cities.MAX}" value="${esc(a.name)}" aria-label="Name of the army" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="pri" disabled>Save</button></div><p class="muted" data-no></p>`, box => {
      const t = box.querySelector('input'), b = box.querySelector('.nm-in button'), say = box.querySelector('[data-no]'), same = () => Cities.clean(t.value) === a.name;
      const give = () => { const was = a.name; if (!Army.rename(a, t.value)) return; t.blur(); UI.closeDialog(); if (this.on()) showSel(); UI.render(); R.ovDirty = true; Slip.show({ d: G.day, t: `${was} is now ${a.name}`, l: [], note: null }, { own: true, key: 'army' + id }); };
      t.oninput = () => { const n = Army.nameNo(a, t.value); b.disabled = !!n || same(); say.textContent = n; }; b.onclick = give; t.onkeydown = e => { if (e.key === 'Enter' && !b.disabled) give(); }; t.onblur = () => scrollTo(0, 0);   // the keyboard of the phone leaves the page pushed up
    });
  },
  // what a group of brigades can do besides marching. a: the whole army
  moves(us, a) {
    const war = enemiesOf(G.player).length > 0, no = Army.homeNo(us), at = us.length > 0 && us.every(u => u.res); return [
      ...(war ? [['Retreat', 'They go back to safe land with supply, and wait there in reserve.', () => this.retreat(us, a), '', us.length ? '' : 'No brigades']] : []),
      ...(war && !a ? [[at ? 'End the reserve' : 'Wait in reserve here', at ? 'They stay here and guard their place.' : 'They fill gaps in the front near them, guard their place, and come back.', () => { const n = us.length, undo = undoOf(us); Army.reserve(us, !at); Act.tell({ t: at ? 'No longer in reserve' : 'In reserve', l: [T('Brigades', '', n)], note: at ? null : 'They fill gaps in the front near them.' }, 'order', undo); showSel(); }]] : []),
      ...(a ? [] : this.joins(us)),
      ['Send home', 'The men go back to work, and the upkeep ends.', () => this.home(us), '', no]];
  },
  // brigades of the map and their armies: into another one, out of theirs, or a new one of their own
  joins(us) {
    const land = us.filter(u => !u.sail), mine = new Set(us.map(u => u.army).filter(i => Army.get(i))), one = mine.size === 1 ? [...mine][0] : 0, all = us.every(u => Army.get(u.army)), to = G.armies.filter(a => a.id !== one || !all); return [
      ...(to.length && land.length ? [['Add to an army', '', () => this.pick(land, to)]] : []),
      ...(mine.size ? [[one ? `Take out of the ${esc(Army.get(one).name)}` : 'Take out of their armies', 'They stay here and guard their place.', () => this.change(null, us)]] : []),
      ...(all && us.length ? [['New army from these', '', () => Act.tap('armyNew', {})]] : [])];
  },
  pick(us, to) {
    const near = a => { const l = Army.units(a).filter(u => !u.sail); return l.length ? Math.min(...l.map(u => hexDist(u.h, us[0].h))) : 1e9; }, n = us.length;
    this.ask(`Add ${n} brigade${n === 1 ? '' : 's'} to`, '', [...to.map(a => [a, near(a)]).sort((x, y) => x[1] - y[1]).map(([a]) => { const k = Army.units(a).length; return [esc(a.name), `${k} brigade${k === 1 ? '' : 's'}. ${esc(this.mode(a))}`, () => this.change(a, us)]; }), ['Close', '']]);
  },
  // a: the army they join, null: none. out: brigades that leave a at the same time. One slip, and Undo brings everything back
  change(a, us, out = []) {
    us = us.filter(u => u.army !== (a ? a.id : 0)); const all = [...us, ...out]; if (!all.length) return; const from = fromArmies(us), back = undoOf(all, a), ids = Landing.list().map(x => [x, x.ids]);
    Army.move(us, a); Army.move(out, null); dirtyMap = true;
    Act.tell({ t: a ? a.name : `${us.length} brigade${us.length === 1 ? '' : 's'} without an army`, l: [us.length && a && T('Added', '', us.length, 1), out.length && T('Taken out', '', out.length, -1), ...from.map(([x, k, n]) => T(`Left the ${x.name}`, '', `${k} of ${n}`, -1)), a && T('Brigades in it', '', inArmy(a))].filter(Boolean), go: ['military', 'Armies'] }, 'order', () => { for (const [x, l] of ids) x.ids = l; back(); });
    if (a) this.show(a.id); else if (R.sel.size) showSel();
  },

  /* ------------------------------------------------ an army on the map, and which brigades are in it */
  // v: { id, edit, sel: the selection it made, was: its brigades when the choosing began, at: the brigades tapped last }. Another selection, or none, ends it by itself
  v: null,
  on() { const v = this.v; return v && G && R.sel === v.sel && (R.sel.size || v.none) && Army.get(v.id) ? v : null; },
  end() { this.v = null; },
  // single brigades of one army are chosen: the rest of it is yellow too
  kin() { if (!R.sel.size || this.on()) return null; const l = selUnits(), i = l.length && l[0].army; return i && l.every(u => u.army === i) && Army.get(i) ? { id: i, kin: 1 } : null; },
  // an army with an order goes where Orders says: a tap or a finger on the map does not send it away
  bound() { const v = this.on(); return !!v && !UI.seaMode && (v.edit || Army.get(v.id).mode !== 'none'); },
  // the army is chosen, on the map and in the list, while the page stays open
  pickArmy(id) { const v = this.on(); if ((v && v.id === id && !v.edit) || !Army.units(Army.get(id)).length) return; this.fit(this.show(id)); },
  editing() { const v = this.on(); return v && v.edit ? v : null; },
  set(id, edit) { const us = Army.units(Army.get(id)), ids = us.map(u => u.id); R.sel = new Set(ids); R.selHex = -1; R.path = null; UI.seaMode = false; this.v = { id, edit, sel: R.sel, was: new Set(ids), at: [], none: edit && !ids.length }; dirtyMap = true; showSel(); return us; },
  show(id) { if (!Army.units(Army.get(id)).length) { unselect(); return []; } if (UI.boxSel) setBoxSel(false); return this.set(id, false); },
  // the whole army in the part of the map that is free
  fit(us) {
    const v = this.on(), z = (v && Army.get(v.id).zone) || [], l = us.filter(u => !u.sail).map(u => u.h).concat(z), d = View.dpr; if (!l.length) return; const x = l.map(hx), y = l.map(hy), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), w = freeWidth(), L = ($('sp0').offsetLeft + (v && v.edit ? 36 : 84)) * d, T = 52 * d, B = (v && v.edit ? 92 : 40) * d, r = 34 * d;
    View.s = Math.max(View.minS, ZOOM.mid * d, Math.min(1.7 * d, (w - L - r) / Math.max(1, x1 - x0), (View.h - T - B) / Math.max(1, y1 - y0))); View.x = (x0 + x1) / 2 - (L + w - r) / 2 / View.s; View.y = (y0 + y1) / 2 - (T + View.h - B) / 2 / View.s; clampView(); R.dirty = R.jump = true; wake();
  },
  edit(id) { const a = Army.get(id); if (!a) return; const old = this.on(), same = old && old.id === id; if (UI.boxSel) setBoxSel(false); const us = this.set(id, true); if (!same) this.fit(us); },
  diff(v = this.v) { const a = Army.get(v.id), sel = selUnits(); return { a, add: sel.filter(u => u.army !== v.id), out: Army.units(a).filter(u => !R.sel.has(u.id)) }; },
  // tapped while its brigades are chosen: all of them in, or all of them out
  toggle(us, at = us.map(u => u.id)) { const v = this.on(), all = us.every(u => R.sel.has(u.id)); for (const u of us) all ? R.sel.delete(u.id) : R.sel.add(u.id); v.none = !R.sel.size; v.at = at; dirtyMap = true; showSel(); },
  tap(b, h) {
    if (UI.tab) UI.close(); const mine = u => u.c === G.player && !u.sail;
    if (b && b.c === G.player) return this.toggle(b.list); const l = h >= 0 ? uAt(h).filter(mine) : []; if (l.length) this.toggle(l);
  },
  done() { const { a, add, out } = this.diff(); this.change(a, add, out); },
  card() {
    const v = this.on(), a = Army.get(v.id), card = $('card'), now = Army.units(a);
    if (!v.edit) { if (!now.length) { this.end(); return false; } R.sel.clear(); for (const u of now) R.sel.add(u.id); }   // new brigades join it, others fall
    else for (const u of now) if (u.sail || !v.was.has(u.id)) { v.was.add(u.id); R.sel.add(u.id); }   // new ones since the choosing began, and those at sea, which nobody can tap
    const us = selUnits(), n = us.length, sea = us.filter(u => u.sail).length, count = `<div class="sub"><i class="aw"></i>${n} brigade${n === 1 ? '' : 's'}${sea ? `, ${sea} at sea` : ''}, yellow on the map</div>`, avg = f => (n ? us.reduce((s, u) => s + f(u), 0) / n : 0), by = {}; for (const u of us) by[u.t] = (by[u.t] || 0) + 1;
    const bars = (m, o) => `<span class="m2"><small class="muted">men</small><div class="meter"><i style="width:${pct(m)}"></i></div></span><span class="m2"><small class="muted">org</small><div class="meter"><i style="width:${pct(o)}"></i></div></span>`, org = u => Math.max(0, u.org) / typeOf(u).org, men = u => u.men / fullMen(u);
    let h = `<h4>${flag(G.player)}<span class="t">${esc(a.name)}${v.edit ? ': edit' : ''}</span><button class="x" data-v="name" aria-label="Rename the army">${sign('pen')}</button><button class="x" data-v="x" aria-label="Close">${sign('x')}</button></h4>${count}`;
    if (v.edit) {
      const { add, out } = this.diff(), ch = [add.length ? `+${add.length}` : '', out.length ? `−${out.length}` : ''].filter(Boolean).join(' '), here = G.units.filter(u => v.at.includes(u.id) && !u.sail);
      h += `<div class="btns"><button data-v="no">Cancel</button><button data-v="yes" class="pri" ${no(!n ? 'An army needs a brigade' : ch ? '' : 'Nothing is changed yet')}>Save${ch ? ' ' + ch : ''}</button></div><div class="hint">${here.length > 1 ? 'Single brigades of the stack you tapped:' : 'Tap brigades on the map: + adds them, − takes them out.'}</div>`;
      if (here.length > 1) h += `<div class="ulist">${here.map(u => { const on = R.sel.has(u.id), x = Army.get(u.army); return `<div class="urow ${on ? 'in' : ''}" data-u="${u.id}"><span class="nm">${typeOf(u).n}<br><small class="muted">${x ? esc(x.name) : 'no army'}</small></span>${bars(men(u), org(u))}<b class="pm">${on ? '−' : '+'}</b></div>`; }).join('')}</div>`;
    } else {
      const wait = AI.waitText(a), port = us.every(u => Sea.canBoard(u)); h += `<div class="sub ${a.mode === 'none' && enemiesOf(G.player).length ? 'bad' : ''}">${esc(this.mode(a))}</div>${wait ? `<div class="sub bad">${esc(wait)}</div>` : ''}<div class="btns"><button data-v="orders" class="${a.mode === 'none' ? 'pri' : ''}">Orders</button><button data-v="edit">Edit</button>${port ? `<button data-v="sea" class="${UI.seaMode ? 'pri' : ''}">Sea transport</button>` : ''}<button data-v="more">More</button></div>
        <div class="ulist"><div class="urow"><span class="nm">${Object.entries(by).map(([t, k]) => `${k} ${TYPES[t].n.toLowerCase()}`).join(', ')}</span>${bars(avg(men), avg(org))}</div></div>${UI.seaMode ? '<div class="hint">Tap a coastal hex to sail there. Landing on an enemy coast is costly.</div>' : a.mode === 'none' ? '<div class="hint">Tap a hex to send them all.</div>' : ''}`;
    }
    card.innerHTML = h; card.classList.add('show');
    const D = { x: () => { this.end(); unselect(); UI.seaMode = false; if (UI.boxSel) setBoxSel(false); }, no: () => (now.length ? this.show(v.id) : unselect()), yes: () => this.done(), orders: () => this.orders(v.id), edit: () => this.edit(v.id), more: () => this.more(v.id), name: () => this.rename(v.id), sea: () => { UI.seaMode = !UI.seaMode; showSel(); } };
    card.querySelectorAll('[data-v]').forEach(e => e.onclick = () => D[e.dataset.v]()); card.querySelectorAll('[data-u]').forEach(e => e.onclick = () => { const u = G.units.find(y => y.id === +e.dataset.u); if (u) this.toggle([u], v.at); }); return true;
  },
  retreat(us, a) { const undo = undoOf(us, a); if (a) Army.order(a, { mode: 'none' }); const n = Army.retreat(us); dirtyMap = true; if (!n) { undo(); return UI.notify('No free way back to land with supply', 'bad'); } Act.tell({ t: 'Retreat', l: [T('Brigades', '', `${n} of ${us.length}`)], note: 'They wait in reserve where they arrive.', go: ['military', 'Armies'] }, 'order', undo); if (R.sel.size) showSel(); },
  home(us) {
    const s = Army.homeSum(us), n = us.length, l = [`${menOf(s.men)} men go back to work and to the reserves.`, `We save ${money(s.wages)} of wages and ${money(s.repair)} of repair a year.${s.money > 0.0005 ? ` Sold equipment brings ${money(s.money)}.` : ''}`, s.calm.length ? `${others(s.calm.slice(0, 4))} ${s.calm.length > 1 ? 'feel' : 'feels'} safer, and relations get better.` : ''].filter(Boolean);
    this.ask(`Send ${n} brigade${n === 1 ? '' : 's'} home?`, `<p>${l.map(esc).join('<br>')}</p>${s.dare.length ? `<p class="bad">Strong neighbours see that we get weaker: ${s.dare.slice(0, 3).map(([k, x, y]) => `${esc(cname(k))} has ${x.toFixed(1)} times our strength, then ${y > 99 ? 'far more' : y.toFixed(1) + ' times'}`).join('; ')}.</p>` : ''}`, [['Keep them', '', null, 'pri'], ['Send them home', 'This cannot be undone. New brigades need time and money.', () => { Act.run({ t: `${n} brigade${n === 1 ? '' : 's'} sent home`, keep: true, go: ['military', 'Forces'] }, () => Army.goHome(us)); R.sel.clear(); hideCard(); updateTop(); }, 'warn']]);
  },
  // The goal of an army is chosen on the map. Over land it goes at once; over the sea it says first where it lands
  goal(a, h) {
    const P = G.player, e = G.ctrl[h], us = Army.units(a).filter(u => !u.sail), l = us.slice().sort((p, q) => hexDist(p.h, h) - hexDist(q.h, h)), u = l[l.length >> 2]; if (!u) return UI.notify(`${a.name} has no brigades on land`, 'info');
    if (findPath(P, u.h, h, 60000)) return this.give(a, { mode: 'offensive', enemy: e, target: h });
    const from = Landing.board(P, us, h), S = from < 0 ? [] : Landing.places(P, e, h, us, from).map(x => ({ ...x, r: Sea.route(from, x.h, P) })).filter(x => x.r && x.r.km <= Sea.KM), pick = []; for (const x of S) if (pick.length < 3 && pick.every(y => hexDist(x.h, y.h) > 2)) pick.push(x); UI.autoPause('event');
    if (!pick.length) return this.ask(`No way to ${esc(placeOf(h))}`, `<p>No road leads there, and ${from < 0 ? 'we hold no coast that is free of enemies' : `no coast of ${esc(cname(e))} near it can be reached by ship`}.</p>`, [['Close', '']]);
    const cost = x => us.reduce((s, u) => s + Sea.fare({ ...u, h: from }, x.r.km), 0), go = x => { Act.run(armySpec(a), () => { Army.order(a, { mode: 'offensive', enemy: e, target: h }); const r = Landing.begin(P, us, h, e, { army: a.id, to: x.h }); if (typeof r === 'string') a.wait = { k: 'sea', why: r }; else { r.fix = 1; a.sea = r.id; } a.way = h; }); this.keep(a); };
    this.ask(`By ship to ${esc(placeOf(h))}`, `<p>No road leads there. ${us.length} brigade${us.length === 1 ? ' gathers' : 's gather'} ${esc(atPlace(from))}, sail, land and go on to the goal by themselves. Where should they land?</p><p class="muted">The best place, ${esc(placeOf(pick[0].h))}:</p>${WhyUI.list(pick[0].L.slice().sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 6))}`,
      [...pick.map((x, i) => [`Land ${esc(atPlace(x.h))}`, `${x.r.km.toLocaleString('en')} km, ${daysTxt(Sea.days(P, x.r.km, from))} at sea, ${money(cost(x))}. ${x.f ? `Chance to win the landing: ${Battle.text(x.f.p)}.` : 'Nobody defends it now.'}`, () => go(x), i ? '' : 'pri']), ['Not now', '']]);
  },
};
Object.assign(ACT, {
  armyEdit: d => { UI.close(); ArmyUI.edit(+d.id); }, armyOrders: d => ArmyUI.orders(+d.id), armyBold: d => ArmyUI.bold(+d.id), armyMore: d => ArmyUI.more(+d.id),
  defendAll() { const n = Army.defend(); Act.tell({ t: 'Our brigades go to the front', l: [T('Brigades', '', n, 1)], go: ['military', 'Armies'] }, 'order'); dirtyMap = true; UI.render(); },
  planEnd(d) { const p = Plans.of(+d.k); if (p) { Plans.end(p); UI.notify(`The plan with ${cname(p.k)} is over`, 'info'); } R.ovDirty = true; UI.render(); },
});
// soldiers and their families, on the page of the laws
function familiesHtml(P) {
  const f = Soc.families(P), n = v => (100 * v).toFixed(1) + '%'; return `<div class="row"><div class="grow"><b>${menOf(f.men)} soldiers, ${n(f.share)} of our workers</b><small>${n(f.usual)} is what people are used to.${f.out > 0.0005 ? ` The others are missing at work: output −${n(f.out)}.` : f.out < -0.0005 ? ` More men are at work: output +${n(-f.out)}.` : ''}</small>${f.anger >= 1 ? `<small class="bad">Families are angry (${Math.round(f.anger)})${f.dead > 0 ? ': men are missing at home, and many have died' : ': too many men are missing at home'}. Workers and youth like us less, and stability falls.${f.home ? ' Less than usual, because we defend our own land.' : ''}</small>` : ''}</div></div>`;
}
