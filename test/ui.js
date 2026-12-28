/* Europe 2026 — interface, input, game loop, boot */
'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
const pct = x => Math.round(x * 100) + '%';
const flag = c => `<span class="flag" style="background:${esc(M.countries[c].col)}"></span>`;
const MODES = ['Political', 'Terrain', 'Supply', 'Culture', 'Unrest', 'Relations', 'Resources', 'Spies'];
const svgI = (d, w = 1.7) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  brig: svgI('<path d="M10 2.5l6 2.5v4.5c0 4-2.7 6.6-6 8-3.3-1.4-6-4-6-8V5z"/>'),
  men: svgI('<circle cx="7" cy="7" r="2.6"/><circle cx="13.5" cy="8" r="2.2"/><path d="M2.5 16c.5-3 2.5-4.5 4.5-4.5s4 1.5 4.5 4.5M11 12.2c2.6-.6 5 .8 5.5 3.8"/>'),
  stab: svgI('<path d="M10 3v14M5 17h10M4 6h12M4 6l-2 5a2.5 2.5 0 0 0 5 0zM16 6l-2 5a2.5 2.5 0 0 0 5 0z"/>'),
  money: svgI('<circle cx="10" cy="10" r="7"/><path d="M12.5 7.2c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.4-2.6-1.2M10 4.5v11"/>'),
  war: svgI('<path d="M4 4l9 9M13 13l2.5-.5L16 16l-3.5-.5zM16 4l-9 9M7 13l-2.5-.5L4 16l3.5-.5z"/>'),
  k_war: svgI('<path d="M3 3l10 10M13 13l3-.5.5 3.5-3.5-.5zM17 3L7 13M7 13l-3-.5L3.5 16l3.5-.5z"/>', 1.6),
  k_bad: svgI('<path d="M10 3l8 14H2z"/><path d="M10 8v4M10 14.5v.5"/>', 1.6),
  k_disaster: svgI('<path d="M10 2c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-7.5z"/>', 1.6),
  k_economy: svgI('<path d="M3 16h14M4 12l4-4 3 3 5-6M13 5h3v3"/>', 1.6),
  k_politics: svgI('<path d="M3 8l7-4.5L17 8M4.5 8v7M8 8v7M12 8v7M15.5 8v7M3 16.5h14"/>', 1.6),
  k_diplomacy: svgI('<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c3 3 3 11 0 14M10 3c-3 3-3 11 0 14"/>', 1.5),
  k_story: svgI('<circle cx="8.5" cy="8.5" r="5"/><path d="M12.5 12.5L17 17"/>', 1.7),
  k_good: svgI('<circle cx="10" cy="10" r="3.5"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>', 1.6),
  k_goal: svgI('<path d="M5 17V3M5 4h10l-2 3.5L15 11H5"/>', 1.6),
  k_info: svgI('<circle cx="10" cy="10" r="7"/><path d="M10 9v5M10 6.2v.3"/>', 1.6),
};

/* ---------------------------------------------------------------- fingers and quick taps */
// Two rules. After a tap that changes the game, a second tap counts only if the finger goes down 0.4 s later, so it never presses what
// has moved under it. And a card opens only when no finger is on the screen.
const Tap = {
  HOLD: 400, FREE: 300,
  down: new Set(), t0: -1e9, up: -1e9, seen: -1e9,        // fingers on the screen; when the last one went down, went up, moved
  lock: -1e9, wide: false, at: [0, 0], last: null, btn: -1e9,
  WIN: '#panel,#modal,#card,#deal,#pvbar',
  LOOK: '#pnav button,.ctabs button,[data-act=legend],[data-act=armySel],[data-a=why],[data-act=will],[data-a=will]',          // these only change what we see
  SHUT: '.mx,#pclose,#card .x,.toast,.rs',
  // ms until a card may open. A finger that is not on the map and gives no sign for four seconds is a lost one. After a tap on a button
  // there is nothing to wait for: the card may be the answer to it, and the second tap is caught anyway
  wait() { const now = performance.now(); if (this.down.size && (ptrs.size || now - this.seen < 4000)) return 100; return this.btn >= this.up ? 0 : Math.max(0, this.up + this.FREE - now); },
  early(x, y, win) { return this.t0 < this.lock + this.HOLD && ((win && this.wide) || Math.hypot(x - this.at[0], y - this.at[1]) < 40); },
  key: b => b.id + JSON.stringify(b.dataset),
  same(box, k) { return [...box.querySelectorAll('button')].find(b => this.key(b) === k); },
  stays(box) { const l = this.last; return l && performance.now() - l.t < 250 && !l.k.endsWith('{}') ? this.same(box, l.k) : null; },
  // after a redraw the page scrolls so that the button we pressed stays where it was. A page too short for that gets room below
  scroll(box, st) {
    const b = this.stays(box); if (!b) { box.scrollTop = st; return; }
    for (let i = 0; i < 4; i++) {   // the room makes a small window higher, and that moves it once more
      const to = Math.max(0, st + b.offsetTop - this.last.y); box.scrollTop = to; const miss = to - box.scrollTop; if (miss < 1) return;
      const d = document.createElement('div'); d.style.height = Math.ceil(miss) + 'px'; box.appendChild(d);
    }
  },
  // the tap that opened a page, or one meant for the map when a card pops up, must not press or close anything on it
  opening: e => performance.now() - UI.openedAt < 350 || (e.isTrusted && Tap.t0 < UI.openedAt + 350),
  click(e) {
    const el = e.target; if (!el.closest || el.closest('#start') || (el.closest('#modal') && this.opening(e))) return;
    for (let n = el; n; n = n.parentElement) if (n._swallow && performance.now() - n._swallow < 350) return;   // the end of a scroll by hand (rotScroll)
    const win = el.closest(this.WIN), slip = el.closest('.rs,.toast'); if (e.isTrusted && slip && !slip.contains(this.on)) { e.stopPropagation(); e.preventDefault(); return; }   // the tap began on the map: it opened a card and the slip moved under the finger
    if (e.isTrusted && this.early(e.clientX, e.clientY, win)) { e.stopPropagation(); e.preventDefault(); return; }
    const b = el.closest('button,.toast.go,.rs') || (el.id === 'modal' ? el : null); if (!b || b.disabled) return;
    const now = performance.now(); this.btn = now; if (el.closest('#top') || b.matches(this.LOOK)) return;
    this.lock = now; this.at = [e.clientX, e.clientY]; this.wide = !!win && b !== el.closest('#modal') && !b.matches(this.SHUT);
    if (!this.wide) return;
    const k = this.key(b), id = win.id; this.last = { k, y: b.offsetTop, t: now };
    setTimeout(() => { const n = b.isConnected ? b : this.same($(id), k); if (n) { n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), this.HOLD); } }, 0);
  },
};
{
  const on = (ev, fn) => addEventListener(ev, fn, { capture: true, passive: true });
  on('pointerdown', e => { Tap.on = e.target; if (e.isPrimary) Tap.down.clear(); Tap.down.add(e.pointerId); Tap.t0 = Tap.seen = performance.now(); });
  on('pointermove', e => { if (Tap.down.has(e.pointerId)) Tap.seen = performance.now(); });
  for (const ev of ['pointerup', 'pointercancel']) on(ev, e => { Tap.down.delete(e.pointerId); Tap.up = Tap.seen = performance.now(); });
  addEventListener('click', e => Tap.click(e), true);
}

// A decision card with a place. The map goes there only when the place is ours or part of our war, and shows it beside the card, not under it.
// With the answer the old view comes back
const Look = {
  hex: -1, was: null, at: null,
  place(ev) {
    const h = ev.hex ?? -1, P = G.player; if (h < 0 || M.ctype[h] !== 2) return -1; const who = / declares war$/.test(ev.title) ? M.countries.findIndex((_, c) => cname(c) + ' declares war' === ev.title) : -1, by = who >= 0 ? borderHex(P, who) : -1; if (by >= 0) return by;
    if (G.owner[h] === P || G.ctrl[h] === P) return h;
    // trouble with a neighbour is shown on our side of the border, not in their capital
    if (/^Trouble over|makes demands$|threatens us|coalition/.test(ev.title)) return borderHex(P, G.owner[h]);
    return atWar(P, G.ctrl[h]) && G.units.some(u => u.c === P && !u.sail && hexDist(u.h, h) <= 8) ? h : -1;
  },
  show(h, box) {
    this.hex = h; $('modal').classList.toggle('place', h >= 0); R.ovDirty = true; if (h < 0) return;
    const d = View.dpr, x0 = $('tools').offsetLeft, x1 = box.offsetLeft - 6, y0 = 48, y1 = View.h / d - 24, [x, y] = w2s(hx(h), hy(h)).map(v => v / d); if (x1 - x0 < 80) return;
    const s = Math.max(View.s, 14 * d / M.HEX); if (s === View.s && x > x0 + 24 && x < x1 - 24 && y > y0 + 24 && y < y1 - 24) return;   // it can be seen already
    this.was = this.was || [View.x, View.y, View.s]; this.centre(h, (x0 + x1) / 2, (y0 + y1) / 2 + 14, s); this.at = [View.x, View.y, View.s];
  },
  // the hex h at this place of the screen (CSS px)
  centre(h, x, y, s) { View.s = Math.max(View.minS, Math.min(View.maxS, s)); View.x = hx(h) - x * View.dpr / View.s; View.y = hy(h) - y * View.dpr / View.s; clampView(); R.dirty = true; wake(); },
  back() {
    this.hex = -1; $('modal').classList.remove('place'); R.ovDirty = true; const w = this.was, a = this.at; this.was = this.at = null;
    if (w && a[0] === View.x && a[1] === View.y && a[2] === View.s) { [View.x, View.y, View.s] = w; clampView(); R.dirty = true; wake(); }   // the answer itself did not move the map
  },
};

const UI = {
  tab: null, seaMode: false, arrowArmy: 0, paused: true, lastToast: {},
  held: [],
  // o: { big: 1 for a city, a capital: it goes first and is never dropped, ok: () => is it still true }
  notify(text, kind = 'info', hex = -1, go = null, o = null) {
    const m = [text, kind, hex, go, o], big = this.isBig(m); if (Act.on) { Act.on.said.push(m); return; }   // the slip of this tap says it
    if (Slip.says(hex, big) || (WarEnd.day === G.day && /peace with/i.test(text))) return;   // a report or the card at the end of a war has said it already
    // while a decision card is open, messages wait so they never cover it
    if (this.cardOpen || $('modal').classList.contains('show')) { this.held.push(m); if (this.held.length > 4) this.held.splice(Math.max(0, this.held.findIndex(x => !this.isBig(x))), 1); return; }
    if (performance.now() - this.lastToast[text] < 4000) return;
    if (this.ticking && this.tight() && (big ? this.mustWait() : this.busy())) this.queue(m); else this.say(...m);
  },
  // In a war the left side holds at most one open slip or message and one folded line. What a tap says comes at once, what the clock brings waits
  // for its turn: three at most, the less important go to the Journal first. A big one goes before the others and takes the place of a report. What is
  // no longer true when its turn comes is not said any more
  ticking: false, later: [],
  tight() { return !!G && enemiesOf(G.player).length > 0; },
  toast() { return $('toasts').querySelector('.toast:not(.out):not(.fold)'); },
  busy() { return !!(Slip.open || Slip.live || this.toast()); },
  isBig: m => !!(m[4] && m[4].big), old: m => !!(m[4] && m[4].ok && !m[4].big && !m[4].ok()),
  // for a big message: only the result of the player's own tap, and another big one, get their first seconds
  mustWait() { const s = Slip.open, t = this.toast(), n = performance.now(); return !!Slip.live || !!(s && s.own && n - s.t < Slip.OWN) || !!(t && this.isBig(t._d) && n - t._t < 2500); },
  queue(m) {
    const L = this.later, x = { m, t: performance.now() }, i = this.isBig(m) ? L.findIndex(y => !this.isBig(y.m)) : -1; L.splice(i < 0 ? L.length : i, 0, x);
    const l = L.filter(y => !this.isBig(y.m)); if (L.length > 3 && l.length) { const y = l.find(z => z.m[1] === 'info') || l[0]; L.splice(L.indexOf(y), 1); this.miss(y.m); }
  },
  miss([text, kind, hex]) { if (!G.log.slice(0, 60).some(l => l.t === text)) logMsg(text, kind, hex); },
  pump() {
    if (this.cardOpen || $('modal').classList.contains('show')) return;
    while (this.later.length) {
      const x = this.later[0], big = this.isBig(x.m); if (this.old(x.m)) { this.later.shift(); this.miss(x.m); continue; } if (!big && performance.now() - x.t >= 12000) { this.later.shift(); this.miss(x.m); continue; }
      if (this.tight() && (big ? this.mustWait() : this.busy())) return; this.later.shift(); this.say(...x.m);
    }
  },
  // a slip opens in a war: the message on the screen folds to one line
  foldToast() { if (!this.tight()) return; const l = [...$('toasts').children].filter(t => !t.classList.contains('out')); if (!l.length) return; if (Slip.folded.some(s => s.undo)) return l.forEach(t => t.remove()); l.slice(1).forEach(t => t.remove()); l[0].classList.add('fold'); for (const s of [...Slip.folded]) Slip.drop(s, true); },
  // an order is being drawn, or a card of a hex or of brigades is open
  drawing() { return !!(this.arrowArmy || this.frontArmy || (gesture && gesture.kind !== 'pan')); },
  handsOn() { return this.drawing() || !!this.boxSel || $('card').classList.contains('show'); },
  say(text, kind, hex, go, o) {
    this.lastToast[text] = performance.now(); if (this.tight()) { const t = this.toast(); Slip.fold(); if (t && this.isBig(t._d)) this.foldToast(); else $('toasts').innerHTML = ''; }   // a big one folds to a line
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
    t._d = [text, kind, hex, go, o]; t._t = performance.now(); const gone = () => { t.remove(); Slip.next(); this.pump(); };
    if (go) { t.classList.add('go'); t.onclick = () => { gone(); go(); }; } else
    if (hex >= 0) { t.classList.add('go'); t.onclick = () => { centerOn(hex, Math.max(View.s, 1.2 * View.dpr)); }; }
    const box = $('toasts'); box.prepend(t);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(gone, 300); }, Slip.fast() ? Slip.FAST - 300 : 4200 + Math.min(this.tight() ? 800 : 3000, text.length * 25));
    if (kind === 'good') Snd.play('good'); else if (kind === 'bad') Snd.play('bad');
  },
  // text: what happened, in the same message
  autoPause(reason, text, hex) {
    if (reason === 'event') { if (!this.paused) { this.resumeTo = G.speed || 2; setSpeed(0); } return; }
    this.resumeTo = 0;
    if (!this.paused) { setSpeed(0); if (text) this.notify('Paused: ' + text[0].toLowerCase() + text.slice(1), 'bad', hex, null, { big: 1 }); else this.notify('Paused: ' + ({ encircled: 'a brigade is cut off', capital: 'a capital has fallen', war: 'war declared' }[reason] || reason), 'info'); }
  },
  onLog() { if (this.tab === 'events') this.render(); },
  refreshSaveState() { SaveWatch.look(); if (this.tab === 'menu') this.render(); },
  // an open or waiting decision goes into the save when it can be made again: from the list of events, or as plain text when its only button
  // does nothing. Any other card has buttons that a save cannot hold: while it waits, the last save is not written over (Save.save below)
  desk() {
    if (PeaceUI.view && PeaceUI.view.offer) return null;   // an offer is being looked at on the map
    const l = [this.cardOpen ? this.cur : null, ...this.cards].filter(Boolean), out = [];
    for (const ev of l) {
      const src = ev.src && Events.source(ev), o = ev.options[0];
      if (src) out.push({ day: G.day, title: ev.title, src });
      else if (ev.options.length === 1 && !ev.html && !ev.after && /=>\s*\{\s*\}$/.test(String(o.fn))) out.push({ day: G.day, title: ev.title, txt: [ev.kind, ev.text, ev.hex ?? -1, o.label, o.effect || '', ev.list || null] });
      else return null;
    }
    return out;
  },
  // after loading: the same cards in the same order, and the clock stands still
  deskBack() {
    const l = G.desk || []; delete G.desk;
    for (const x of l) {
      const t = x.txt, ev = t ? { title: x.title, kind: t[0], text: t[1], hex: t[2], options: [{ label: t[3], effect: t[4], fn: () => { } }] } : Events.again(x.src);
      if (t && t[5]) ev.list = t[5];
      if (ev) this.eventCard(ev); else this.notify(`The decision of ${dateStr(x.day)} is gone. Nothing was chosen.`, 'info');
    }
  },
  // decision cards wait in a queue, so two at once never overwrite each other
  cards: [], cardOpen: false, openedAt: -1e9,
  eventCard(ev) {
    G.lastCard = G.day;   // news about others gives no card for some days after another one
    this.cards.push(ev); this.autoPause(ev.kind === 'war' && /declares war/.test(ev.title) ? 'war' : 'event');
    this.cardSoon();
  },
  // The clock stops at once, but the card waits until the screen is free. So an order goes where the finger is, and the map does not jump
  // under it
  cardSoon() {
    clearTimeout(this.cardT); if (this.cardOpen || PeaceUI.view || $('modal').classList.contains('show')) return;
    const w = this.cards.length ? Tap.wait() : 0;
    if (w) this.cardT = setTimeout(() => this.cardSoon(), w); else this.nextCard();
  },
  nextCard() {
    const ev = this.cards.shift();
    if (!ev) {
      if (Save.owed) { Save.owed = false; Save.save({ cloud: false }); }
      const held = this.held.splice(0), tell = x => { const k = this.ticking; this.ticking = true; try { this.notify(...x); } finally { this.ticking = k; } };   // they wait for their turn like those of the clock
      const big = held.filter(this.isBig), rest = held.filter(x => !this.isBig(x)), n = Math.max(0, Math.max(1, 3 - $('toasts').children.length) - big.length), l = rest.filter(x => !this.old(x)).slice(n ? -n : rest.length);
      for (const x of rest) if (!l.includes(x)) this.miss(x); [...big, ...l].forEach((x, i) => setTimeout(() => tell(x), 120 * i)); this.pump();
      if (this.resumeTo && !$('modal').classList.contains('show')) { const s = this.resumeTo; this.resumeTo = 0; setSpeed(s); }
      return;
    }
    this.cardOpen = true; this.cur = ev; this.openedAt = performance.now(); Snd.play(ev.sound || (ev.kind === 'war' ? 'war' : 'card'));
    // messages on the screen stay beside the card for the rest of their time. Each is shown once
    const box = $('mbox'); const kind = ICON['k_' + ev.kind] ? ev.kind : 'info';
    const head = `<div class="evart k-${kind}">${ICON['k_' + kind]}<div><div class="evhead">${flag(G.player)} ${esc(cname(G.player))} · ${dateStr(G.day)}${this.cards.length ? ` · ${this.cards.length} more waiting` : ''}</div><h2>${esc(ev.title)}</h2></div></div>`;
    const list = ev.list ? `<div class="evlist">${ev.list.map(r => `<div class="row"><div class="grow"><b>${esc(r[0])}</b><small>${esc(r[1])}</small><small>${esc(r[2] || '')}</small></div></div>`).join('')}</div>` : '';
    box.classList.toggle('big', !!ev.page);   // page: a card as wide as the screen that draws its own head
    box.innerHTML = (ev.page || head + `<p>${esc(ev.text)}</p>` + list + (ev.html || '')) + ev.options.map((o, i) =>
      `<button class="opt ${ev.options.length === 1 || o.pri ? 'pri' : ''}" data-i="${i}" ${o.off ? no(o.effect) : ''}><b>${esc(o.label)}</b><span>${esc(o.effect || '')}</span></button>`).join('');
    box.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      $('modal').classList.remove('show'); this.cardOpen = false;
      const o = ev.options[+b.dataset.i], many = ev.options.length > 1, fn = () => { try { o.fn(); } catch (e) { console.error(e); } };
      if (o.look) fn(); else Act.run({ t: many ? (o.label.length < 12 ? `${ev.title}: ${o.label}` : o.label) : ev.title, none: many ? (/=>\s*\{\s*\}$/.test(String(o.fn)) ? 'Nothing changed. ' + (o.effect || '').replace(/^(Nothing changes|No effect)\.?$/, '') : 'No number moves today. ' + (o.effect || '')) : null, h: ev.hex >= 0 ? ev.hex : null, ic: 'k_' + (ICON['k_' + ev.kind] ? ev.kind : 'info') }, fn);
      Look.back();
      logMsg(`${ev.title}: ${ev.options[+b.dataset.i].label}`, 'info', ev.hex ?? -1);
      dirtyMap = true; UI.opsChanged = true; UI.render(); updateTop();
      setTimeout(() => this.cardSoon(), this.cards.length && Slip.open && Slip.open.own ? Slip.OWN : 180);   // first the result, then the next card
    });
    $('modal').classList.add('show'); box.scrollTop = 0; if (ev.after) try { ev.after(box); } catch (e) { console.error(e); }
    Look.show(Look.place(ev), box);
  },
  dialog(html, bind) { if (this.cardOpen) { this.cards.unshift(this.cur); this.cardOpen = false; Look.back(); } $('mbox').classList.remove('big');   // a decision card that was open comes back after the dialog
    const box = $('mbox'); const same = $('modal').classList.contains('show'); if (!same) this.openedAt = performance.now(); const st = box.scrollTop; box.innerHTML = `<button class="mx" aria-label="Close"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>` + html; box.querySelector('.mx').onclick = () => UI.closeDialog(); $('modal').classList.add('show'); if (same && ((bind && bind.keep) || Tap.stays(box))) Tap.scroll(box, st); else box.scrollTop = 0; bind && bind(box); },
  closeDialog() { $('modal').classList.remove('show'); setTimeout(() => this.cardSoon(), 150); },
  // a clean desk for another game
  reset() {
    this.cdTab = null; this.cdC = -1; WarEnd.day = -1; PeaceUI.view = PeaceUI.eye = null; PeaceUI.resume = 0; Look.was = null; Look.hex = -1; $('modal').classList.remove('place'); Slip.clear(); Slide.forget(); clearTimeout(this.cardT); clearTimeout(PeaceUI.late); PeaceUI.held = 0; this.cards.length = 0; this.held.length = 0; this.later.length = 0; this.cardOpen = false; this.resumeTo = 0; this.pickTrain = false; this.seaMode = false; this.arrowArmy = 0; this.frontArmy = 0; this.showWhy = -1; this._pl = null; this._tray = null;
    $('modal').classList.remove('show'); $('toasts').innerHTML = '';
    if (this.boxSel) setBoxSel(false); if (this.deal) PeaceUI.closeDeal();
    $('pvbar').classList.remove('on'); document.documentElement.classList.remove('pv');
    R.preview = R.chg = R.hi = R.dmzv = R.path = R.arrow = R.fline = R.box = null;
  },
  open(tab) {
    if (this.tab === tab) { this.close(); return; }
    this.tab = tab; Slide.forget(); this.fresh = 0; if (tab === 'events' && G.news) { this.fresh = G.news.n || 0; G.news.n = 0; }   // news that came without a message since the last look
    $('panel').classList.add('open'); $('pbody').scrollTop = 0; drawTray();
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    this.render();
  },
  close() { this.tab = null; Slide.forget(); $('panel').classList.remove('open'); document.querySelectorAll('#tabs button').forEach(b => b.classList.remove('on')); drawTray(); },
  render() {
    if (!this.tab || !G) return;
    const T = { military: 'Military', diplomacy: 'Diplomacy', economy: 'Economy', society: 'Politics and society', events: 'Journal', menu: 'Game' };
    $('ptitle').textContent = T[this.tab];
    const body = $('pbody'); const st = body.scrollTop;
    body.innerHTML = this['p_' + this.tab]();
    Tap.scroll(body, st); this.nav(body);
    body.querySelectorAll('[data-act]').forEach(el => el.onclick = (e) => { e.stopPropagation(); Act.tap(el.dataset.act, el.dataset, el); });
  },

  // long panels get a row of chips that jump to their sections
  nav(body) {
    const nav = $('pnav'), hs = [...body.querySelectorAll('h3')], names = hs.map(x => x.firstChild.textContent.split(/ · |: /)[0].trim());
    const key = hs.length > 3 ? this.tab + '|' + names.join('|') : '';
    if (key === this._nav) return; this._nav = key;
    nav.classList.toggle('on', !!key); nav.scrollLeft = 0;
    nav.innerHTML = key ? names.map((n, i) => `<button data-i="${i}">${esc(n)}</button>`).join('') : '';
    nav.querySelectorAll('button').forEach(b => b.onclick = () => { const h = body.querySelectorAll('h3')[+b.dataset.i]; if (h) { UI.lastScroll = performance.now(); body.scrollTop = h.offsetTop - body.offsetTop - 4; } });
  },

  /* -------------------------------------------------------------- panels */
  p_military() {
    const P = G.player, cs = G.cs[P];
    const mine = G.units.filter(u => u.c === P);
    const slots = trainingSlots(P);
    let h = `<h3>Forces</h3><div class="row"><div class="grow"><b>${mine.length} brigades</b><small>${fmt(mine.reduce((a, u) => a + u.men, 0))} soldiers · manpower pool ${fmt(cs.mp)}</small><small>${TYPE_KEYS.map(k => [k, mine.filter(u => u.t === k).length]).filter(x => x[1]).map(([k, n]) => `${n} ${TYPES[k].n.toLowerCase()} (${money(n * TYPES[k].upk * G.ec[P].upk)})`).join(', ')} a year</small></div></div>`;
    h += `<h3>Armies <button class="link" data-act="legend">${UI.showLegend ? 'Hide the marks' : 'What do the marks mean?'}</button></h3>`;
    if (UI.showLegend) h += `<div class="muted" style="font-size:12px;margin:-2px 0 8px;line-height:1.6">Marks on brigades: <b style="color:#ff6b57">●</b> fighting or cut off · <b style="color:#ff9f43">◀</b> retreating or pulling back · <b style="color:#ff9f43">●</b> advancing to attack · <b style="color:#e8c25a">●</b> recovering · <b style="color:#c9a0ff">●</b> fire support. No mark: holding, dug in or moving. Tap a hex for details.</div>`;
    if (!G.armies.length) h += `<div class="muted" style="font-size:13px;margin-bottom:6px">Select brigades on the map, then make them an army to give fronts and offensives.</div>`;
    const calm = enemiesOf(P).length ? '' : 'Fronts and offensives need a war';
    if (calm && G.armies.length) h += `<div class="muted" style="font-size:12px;margin:-2px 0 6px">${calm}. In peace, send your brigades by hand.</div>`;
    for (const a of G.armies) {
      const n = G.units.filter(u => u.army === a.id).length;
      const mode = a.mode === 'front' ? `Holding ${a.zone ? 'a drawn front' : 'the front'} against ${esc(cname(a.enemy))}` : a.mode === 'offensive' ? `Offensive toward ${esc(nearPlaceName(a.target).replace(/^near /, ''))}` : 'No orders';
      const gen = a.gen ? `General ${esc(a.gen.n)} (${esc(a.gen.t)}, ${['', 'one star', 'two stars', 'three stars', 'four stars'][a.gen.rank] || 'one star'}, ${Math.round(a.gen.xp)} xp)` : 'No general';
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(a.name)}</b><small>${n} brigades · ${mode}</small>${AI.waitText(a) ? `<small class="bad">${esc(AI.waitText(a))}</small>` : ''}<small>${gen}${a.gen ? ' · ' + esc(GENTRAIT[a.gen.t]) : ''}</small></div>
        <div class="btns" style="width:100%;margin:2px 0 0">
          <button data-act="armySel" data-id="${a.id}">Select</button>
          <button data-act="armyFront" data-id="${a.id}" ${no(calm)}>Hold front</button>
          <button data-act="armyDraw" data-id="${a.id}" ${no(calm)}>Draw front</button>
          <button data-act="armyOff" data-id="${a.id}" ${no(calm)}>Offensive</button>
          <button data-act="armyStop" data-id="${a.id}">No orders</button>
          <button data-act="armyDel" data-id="${a.id}">Disband</button></div></div>`;
    }
    if (R.sel.size) h += `<div class="btns"><button class="pri" data-act="armyNew">New army from ${R.sel.size} selected</button></div>`;
    h += `<h3>Training · ${Math.min(cs.queue.filter(q => !q.r).length, slots)} of ${slots} slots busy</h3>`;
    { const ownPlace = G.rally != null && !canTrainAt(P, G.rally); if (G.rally != null && !ownPlace && G.owner[G.rally] !== P) G.rally = null;
      h += `<div class="row"><div class="grow">New brigades are trained <b>${esc(atPlace(ownPlace ? G.rally : M.countries[P].cap))}</b><small>Applies to brigades you order from now on.</small></div>${ownPlace ? '<button data-act="trainCap">Capital</button>' : ''}<button data-act="trainPick">Change</button></div>`; }
    for (const k of TYPE_KEYS) {
      const T = TYPES[k], short = cs.mp < T.men ? `Not enough men: ${T.men.toLocaleString('en')} needed, ${Math.max(0, Math.round(cs.mp)).toLocaleString('en')} left to call up` : '';
      h += `<div class="row"><div class="grow"><b>${T.n}</b><small>${T.days} days · ${T.men.toLocaleString('en')} men · ${money(trainCost(P, k))}, then ${money(G.ec[P].upk * T.upk)}/year</small><small>Attack ${T.atk}, defence ${T.def}, speed ${T.spd}</small>${short ? `<small class="bad">${esc(short)}</small>` : ''}</div><button data-act="train" data-t="${k}" ${no(short)}>Train</button></div>`;
    }
    let place = 0;
    cs.queue.forEach((q, i) => {
      if (q.r) { h += `<div class="row"><div class="grow">${TYPES[q.t].n}, reservists<small>${daysTxt(q.left)} left · ${esc(atPlace(M.countries[P].cap))}</small><div class="meter"><i style="width:${pct(1 - q.left / q.total)}"></i></div></div></div>`; return; }
      const run = place++ < slots;
      h += `<div class="row"><div class="grow">${TYPES[q.t].n}<small>${run ? daysTxt(q.left / trainSpeed(P)) + ' left' : 'waiting for a slot'} · ${esc(atPlace(q.at ?? M.countries[P].cap))}</small><div class="meter"><i style="width:${pct(1 - q.left / q.total)}"></i></div></div><button data-act="untrain" data-i="${i}">Cancel</button></div>`;
    });
    { const open = Pass.hosts(P), guests = {}; for (const u of G.units) if (u.c !== P && !u.sail && G.ctrl[u.h] === P && !atWar(P, u.c)) guests[u.c] = (guests[u.c] || 0) + 1;
      h += `<h3>Passage</h3><div class="row"><div class="grow">${open.length ? `Open to our brigades<small>${open.map(k => `${esc(cname(k))} (${esc(Pass.term(P, k))})`).join(', ')}</small>` : 'No other country is open to our brigades<small>Allies let us through. Others can be asked on their page, under Diplomacy.</small>'}</div></div>`;
      for (const k in guests) h += `<div class="row"><div class="grow">${flag(+k)} ${esc(cname(+k))}'s brigades are on our land<small>${guests[k]} brigade${guests[k] > 1 ? 's' : ''} · ${esc(Pass.term(+k, P))}</small></div><button data-act="country" data-c="${k}">Page</button></div>`; }
    h += `<h3>Where your brigades are</h3>`;
    const stacks = new Map(); for (const u of mine) { if (u.sail) continue; let a = stacks.get(u.h); if (!a) stacks.set(u.h, a = []); a.push(u); }
    const list = [...stacks.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 40);
    for (const [hx_, us] of list) {
      const cut = us.some(u => u.out); const fight = us.some(u => u.ord && u.ord.k === 'attack') || battles.has(hx_);
      h += `<div class="row" data-act="goStack" data-h="${hx_}"><div class="grow">${esc(nearPlaceName(hx_))}<small>${us.length} brigade${us.length > 1 ? 's' : ''}${G.ctrl[hx_] !== P ? ` · in ${esc(cname(G.ctrl[hx_]))}` : ''}${fight ? ' · in battle' : ''}${cut ? ' · cut off' : ''}</small></div><span class="tag">Select</span></div>`;
    }
    const sailing = mine.filter(u => u.sail);
    if (sailing.length) h += `<div class="row"><div class="grow">At sea<small>${sailing.length} brigade(s) in transit</small></div></div>`;
    return h;
  },
  p_diplomacy() {
    const P = G.player;
    const nbs = new Set();
    for (const i of M.playable) if (G.ctrl[i] === P) for (let k = 0; k < 6; k++) { const j = M.nb[i * 6 + k]; if (j >= 0 && G.ctrl[j] !== P) nbs.add(G.ctrl[j]); }
    const rows = M.countries.map((c, ci) => ci).filter(ci => ci !== P && M.countries[ci].hexes > 0);
    rows.sort((a, b) => (atWar(P, b) - atWar(P, a)) || (nbs.has(b) - nbs.has(a)) || M.countries[a].n.localeCompare(M.countries[b].n));
    let h = `<div class="muted" style="font-size:12.5px;margin-bottom:8px">Relations, claims, alliances and spies come in the diplomacy phase. For now you can declare war and negotiate peace.</div>`;
    const wars = G.wars.filter(w => w.a === P || w.b === P);
    if (wars.length) h += `<h3>Your wars</h3>`;
    for (const w of wars) {
      const e = w.a === P ? w.b : w.a;
      const ws = Math.round(wsFor(w, P) || 0);
      h += `<div class="row" style="flex-wrap:wrap"><div class="grow">${flag(e)} <b>${esc(cname(e))}</b><small>War score ${ws > 0 ? '+' : ''}${ws} · you hold ${pct(occupiedShareOf(w, e) || 0)} of their land · they hold ${pct(occupiedShareOf(w, P) || 0)} of yours</small></div>
        <div class="btns" style="width:100%;margin:2px 0 0"><button class="pri" data-act="peace" data-c="${e}">Negotiate peace</button></div></div>`;
    }
    const others = G.wars.filter(w => w.a !== P && w.b !== P);
    if (others.length) { h += `<h3>Other wars</h3>`; for (const w of others) h += `<div class="row"><div class="grow">${flag(w.a)} ${esc(cname(w.a))} <span class="muted">vs</span> ${flag(w.b)} ${esc(cname(w.b))}<small>War score ${Math.round(w.ws || 0)} for ${esc(cname(w.a))}</small></div></div>`; }
    h += `<h3>Countries</h3>`;
    for (const ci of rows) {
      const war = atWar(P, ci);
      const n = G.units.filter(u => u.c === ci).length;
      h += `<div class="row">${flag(ci)}<div class="grow"><b>${esc(M.countries[ci].n)}</b><small>${nbs.has(ci) ? 'Neighbour · ' : ''}${n} brigades · ${fmt(M.countries[ci].pop)} people</small></div>${war ? '<span class="tag war">At war</span>' : `<button data-act="war" data-c="${ci}">Declare war</button>`}</div>`;
    }
    return h;
  },
  p_economy() {
    return `<h3>Coming in the economy phase</h3><div class="row"><div class="grow">Real 2026 GDP, budget and debt; output from every hex; programmes at national, regional and district level; national plans; trade, the world market and blockades; borrowing and bankruptcy.</div></div>
      <div class="muted" style="font-size:12.5px">For now, armies are limited by manpower and training slots only.</div>`;
  },
  p_society() {
    return `<h3>Coming in the society phase</h3><div class="row"><div class="grow">Culture mix per hex, interest groups, unrest and rebels, civil wars and coups, education, religion and nationalism, refugees.</div></div>
      <h3>Already in</h3><div class="row"><div class="grow">Integration: land you take starts at 0% and integrates over time. Tap a hex to see it.</div></div>`;
  },
  p_events() {
    const P = G.player; let h = '';
    const ops = Ops.mine().sort((a, b) => a.e - b.e);
    const imp = G.dip.improve.filter(x => x.a === P);
    const prog = G.ec[P].progs.filter(p => p.left > 0);
    const q = G.cs[P].queue;
    h += `<h3>Under way</h3>`;
    if (!ops.length && !imp.length && !prog.length && !q.length) h += `<div class="muted" style="font-size:12.5px;margin-bottom:6px">Nothing running. Envoys, spy operations, building projects, law changes and peace talks all take time and show up here.</div>`;
    for (const o of ops) h += `<div class="row"><div class="grow">${esc(Ops.label(o))}<small>${daysTxt(Ops.left(o))} left · done ${dateStr(o.e)}</small>${Journal.expect(o)}<div class="meter"><i style="width:${pct(Ops.frac(o))}"></i></div></div></div>`;
    for (const x of imp) h += `<div class="row"><div class="grow">Improving relations with ${esc(cname(x.b))}<small>${monthsTxt(x.left)} left · relations now ${sgn(Pol.rel(P, x.b))}</small>${Journal.expect({ k: 'improve', t: x.b })}<div class="meter"><i style="width:${pct(1 - x.left / 6)}"></i></div></div></div>`;
    if (prog.length) h += `<div class="row"><div class="grow">${prog.length} investment programme${prog.length > 1 ? 's' : ''}<small>See Economy</small></div></div>`;
    if (q.length) h += `<div class="row"><div class="grow">${q.length} brigade${q.length > 1 ? 's' : ''} in training<small>Next ready in ${daysTxt(Math.min(...q.filter(x => x.r).map(x => x.left), ...q.filter(x => !x.r).slice(0, trainingSlots(P)).map(x => x.left / trainSpeed(P))))}</small></div></div>`;
    h += Journal.running(); Goals.ensure(); World2.ensure();
    { const aim = G.aim || {}; const A = AIMS[aim.k]; const am = G.amb[P]; const rk = G.rank[P];
      h += `<h3>Our place in the world</h3>`;
      h += `<div class="row"><div class="grow"><b>${rk ? `Rank ${rk} of ${G.rankN}: ${RANKN[rankTier(rk)]}` : 'Ranking after the first month'}</b><small>${rk ? esc(RANKB[rankTier(rk)]) : 'Power counts the economy, the army, land and allies.'}</small></div></div>`;
      if (am) h += `<div class="row"><div class="grow"><b>National ambition${am.done ? ': fulfilled' : ''}</b><small>${esc(am.text)}</small><div class="meter"><i style="width:${pct(Ambition.progress(P))};background:#d8b15a"></i></div></div></div>`;
      h += `<div class="row"><div class="grow"><b>Aim: ${A ? esc(A.n) : 'not chosen'}${aim.won ? ' · achieved' : ''}</b><small>${A ? esc(`${A.d} ${A.now(P)}`.trim()) : 'Choose what winning means for you.'}</small>${A && aim.k !== 'sandbox' ? `<div class="meter"><i style="width:${pct(Math.min(1, A.prog(P)))};background:var(--good)"></i></div>` : ''}</div><button data-act="aim">${A ? 'Change' : 'Choose'}</button></div>`;
      const fps = (G.dip.fp || []).filter(f => (f.a === P || f.b === P) && f.heat >= 15).sort((x, y) => y.heat - x.heat);
      for (const f of fps) { const o = f.a === P ? f.b : f.a; h += `<div class="row" data-act="country" data-c="${o}"><div class="grow"><b>Tension over ${esc(f.place)}</b><small>With ${esc(cname(o))}: ${Math.round(f.heat)} of 100${f.heat >= 75 ? ' · troops on alert' : ''}</small><div class="meter"><i style="width:${Math.round(f.heat)}%;background:var(--bad)"></i></div></div><span class="tag">Open</span></div>`; }
      for (const B of G.dip.blocs.filter(b => b.vs === P)) h += `<div class="row"><div class="grow"><b>${esc(B.name)}</b><small>${B.members.map(cname).map(esc).join(', ')}. It falls apart after calm years.</small></div></div>`;
      for (const x of Mass.warnings()) h += `<div class="row" data-act="country" data-c="${x.c}">${warnMark(x)}<div class="grow"><b class="bad">${esc(cname(x.c))} gathers brigades at our border</b><small>${esc(x.signs.join(', '))}</small></div><span class="tag">Open</span></div>`;
    }
    h += `<h3>Goals · ${G.goalsWon || 0} achieved so far</h3>`;
    if (!G.goals.length) h += `<div class="muted" style="font-size:12.5px;margin-bottom:6px">New goals arrive every few weeks.</div>`;
    for (const g of G.goals) { const D = GOALS[g.k]; h += `<div class="row"><div class="grow"><b>${esc(D.n)}</b><small>${esc(D.text(g.d))}</small><small>${esc(Goals.due(g))}${D.hint ? ' · ' + esc(D.hint) : ''}</small><small>Reward: ${esc(D.reward)}</small><div class="meter"><i style="width:${pct(Goals.progress(g))};background:var(--good)"></i></div></div></div>`; }
    h += `<h3>News${UI.fresh ? ` · ${UI.fresh} new` : ''}</h3>`;
    if (!G.log.length) return h + '<div class="muted">Nothing yet.</div>';
    return h + G.log.slice(0, 120).map(e => `<div class="row news ${e.k}" ${e.h >= 0 ? `data-act="goHex" data-h="${e.h}"` : ''}><div class="grow">${esc(e.t)}<small>${dateStr(e.d)}</small></div>${e.h >= 0 ? '<span class="tag">Show</span>' : ''}</div>`).join('');
  },
  p_menu() {
    const cl = Save.cloudState;
    const cloudTxt = cl === 'ready' ? (Save.lastCloud ? 'Saved to your account ' + timeAgo(Save.lastCloud) : 'Connected to your account') : cl === 'offline' ? 'Offline: saving on this phone, will sync when back online' : cl === 'connecting' ? 'Connecting…' : cl === 'error' ? 'Cloud save failed; saved on this phone' : 'Cloud save unavailable here; saving on this phone';
    return SaveWatch.row() + `${window.__newVersion ? `<div class="row"><div class="grow"><b>A new version is ready</b><small>Your game is saved first.</small></div><button class="pri" data-act="update">Update now</button></div>` : ''}<h3>Save</h3><div class="row"><div class="grow">${esc(cloudTxt)}<small>${Save.lastLocal ? 'On this phone ' + timeAgo(Save.lastLocal) : 'Not saved yet'} · autosaves every month in game</small></div><button class="pri" data-act="save">Save now</button></div>
      <h3>Sound</h3><div class="btns"><button data-act="sound" class="${Snd.on ? 'pri' : ''}">${Snd.on ? 'Sound on' : 'Sound off'}</button></div>
      <h3>Map</h3><div class="btns"><button data-act="signs" class="${Signs.show ? 'pri' : ''}">${Signs.show ? 'Signs on' : 'Signs off'}</button><button data-act="signKey">What do the signs mean?</button></div>
      <h3>Difficulty</h3><div class="btns">${Object.keys(DIFF).map(k => `<button data-act="diff" data-d="${k}" class="${G.diff === k ? 'pri' : ''}">${DIFF[k].n}</button>`).join('')}</div>
      <h3>Controls</h3><div class="row"><div class="grow"><b>Guide</b><small>Seven short steps through the basics, in this game.</small></div><button class="pri" data-act="guide">Start the guide</button></div><div class="row"><div class="grow" style="font-size:13px">
      Drag to move the map, pinch to zoom.<br>Tap your brigades to select them, then tap a hex to move or attack. You can also drag from selected brigades to the target.<br>
      Make an army from selected brigades in Military, then order it to hold a front or draw an offensive arrow. In a war the button Front takes you to the fighting.<br>Artillery can give fire support to battles next to it.<br>Brigades in a port can sail to another coast.<br>
      Economy: budget sliders, national plan, programmes (tap a hex first to target its region), research.<br>Diplomacy: tap a country for treaties, sanctions, claims and spies. Envoys, spy operations, sanctions, law changes, building projects and peace talks take days or weeks.<br>Every action shows what it changed in a slip at the top left: tap a number to go where it lives, swipe the slip to the left to put it away.<br>Journal: what is under way, the results of your actions, your goals with their rewards, and the news. Chips under the tabs show the next operations to finish.<br>Politics and society: parties, elections, interest groups, conscription and the state of emergency.</div></div>
      <h3>Data</h3><div class="row"><div class="grow" style="font-size:12.5px">Borders, provinces and towns: Natural Earth. Terrain: Natural Earth shaded relief and NASA Blue Marble. Army sizes: IISS Military Balance. GDP and debt: IMF via Wikipedia. Leaders and governing parties: Wikipedia, December 2026. The Ukraine front line, party support, culture shares, resources, spending shares and relations are approximate.</div></div>
      <h3>Game</h3><div class="muted">Version ${VERSION}</div><div class="btns"><button data-act="newgame" class="warn">Start a new game</button></div>`;
  },
};
// a button that cannot be used now: the reason stands on the page next to it, and in the button itself
const no = why => (why ? `disabled title="${esc(why)}"` : '');
// The page of a country opens on the tab that was used last only when it is the same country again. UI.cdTab = 'War' before the call asks for a tab
{ let tab = null, asked = false; Object.defineProperty(UI, 'cdTab', { get: () => tab, set(t) { tab = t; asked = true; } }); UI.cdOpen = c => { if (c !== UI.cdC && !asked) tab = null; UI.cdC = c; asked = false; }; }
// while an order is drawn, slips and messages let the finger through (class "draw")
for (const k of ['arrowArmy', 'frontArmy']) { let v = 0; Object.defineProperty(UI, k, { get: () => v, set(x) { v = x; document.documentElement.classList.toggle('draw', !!(UI.arrowArmy || UI.frontArmy)); } }); }
// what stands at the top left pushes the messages and the hex card down
function resRoom() { const h = $('res').offsetHeight; document.documentElement.style.setProperty('--rh', h ? h + 6 + 'px' : '0px'); }
// Did the last save reach the phone? Save.save (core.js) runs UI.refreshSaveState at its end: then the newest save (lastSnapshot) must be the
// one that was written (Save.lastLocal). A failed cloud save is only a line on the Game page.
const SaveWatch = {
  why: '', t: 0, timer: 0, slip: null,
  look() { if (!lastSnapshot) return; if (lastSnapshot.t !== Save.lastLocal) this.bad(); else if (this.why && lastSnapshot.t > this.t) this.good(); },
  // a short text still fits when the phone is only full
  reason() { try { localStorage.setItem(STORE + '-try', '1'); localStorage.removeItem(STORE + '-try'); return 'The phone has no room for the save.'; } catch (e) { return 'The browser does not allow saving.'; } },
  last() { const r = Save.readLocal(); return r ? `Last save: ${timeAgo(r.t)}` : 'Nothing is saved yet'; },
  bad(why) {
    const first = !this.why; this.why = why || this.reason(); this.t = lastSnapshot ? lastSnapshot.t : 0; Save.savedDay = null;   // so the next pause tries again
    clearTimeout(this.timer); this.timer = setTimeout(() => { if (G && $('start').style.display === 'none') Save.save({ cloud: false }); }, 60000);
    this.mark(); if (!first) return; Snd.play('bad');
    const t = this.slip = document.createElement('div'); t.className = 'rs save'; t.innerHTML = `${ICON.k_bad}<span><b>The game could not be saved.</b> ${this.last()}.</span>`;
    t.onclick = () => { this.shut(); if (UI.cardOpen) return; UI.closeDialog(); if (UI.tab !== 'menu') UI.open('menu'); $('pbody').scrollTop = 0; }; $('res').prepend(t); resRoom();
  },
  shut() { if (this.slip) this.slip.remove(); this.slip = null; resRoom(); },
  good() { this.why = ''; clearTimeout(this.timer); this.shut(); this.mark(); UI.notify('Saved again.', 'good'); },
  mark() { document.querySelector('#tabs [data-tab=menu]').classList.toggle('alarm', !!this.why); },
  row() {
    if (!this.why) return ''; const r = Save.readLocal(), d = r && new Date(r.t), two = n => String(n).padStart(2, '0');
    return `<h3>Saving does not work</h3><div class="row"><div class="grow"><b>${this.why}</b><small>${r ? `Last save: ${dateStr(r.day)} in the game, made ${d.toDateString() === new Date().toDateString() ? 'today' : `on ${d.getDate()} ${MONTHS[d.getMonth()]}`} at ${two(d.getHours())}:${two(d.getMinutes())}.` : 'Nothing is saved yet.'} It stays as it is. The game tries again every minute.</small></div><button class="pri" data-act="save">Try again</button></div>`;
  },
};
{ const sz = serialize; serialize = function () { const l = UI.desk(); if (!l || !l.length) return sz(); G.desk = l; try { return sz(); } finally { delete G.desk; } }; }
{ const sv = Save.save; Save.save = function (o) {
  if (G && !UI.desk()) { this.owed = true; this.savedDay = G.day; return Promise.resolve(); }   // saved as soon as the card is answered
  return sv.call(this, o).catch(e => { console.error(e); SaveWatch.bad('The save could not be made.'); });
}; }
function timeAgo(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago'; }

/* ---------------------------------------------------------------- actions */
const ACT = {
  train(d) { const P = G.player, cs = G.cs[P], T = TYPES[d.t]; if (cs.mp < T.men) return; cs.mp -= T.men; const cost = trainCost(P, d.t); G.ec[P].debt += cost; const q = { t: d.t, left: T.days, total: T.days, cost }; if (G.rally != null && !canTrainAt(P, G.rally)) q.at = G.rally; cs.queue.push(q); UI.render(); },
  trainPick() { UI.pickTrain = true; UI.close(); R.sel.clear(); hideCard(); UI.notify('Tap one of our hexes: new brigades will be trained there', 'info'); dirtyMap = true; },
  trainCap() { G.rally = null; UI.render(); },
  untrain(d) { const cs = G.cs[G.player]; const q = cs.queue.splice(+d.i, 1)[0]; if (q) { cs.mp += TYPES[q.t].men; if (q.cost && q.left === q.total) G.ec[G.player].debt -= q.cost; } UI.render(); },
  goStack(d) { const h = +d.h; R.sel = new Set(uAt(h).filter(u => u.c === G.player).map(u => u.id)); centerOn(h, Math.max(View.s, 1.6 * View.dpr)); dirtyMap = true; showSel(); },
  aim() { aimCard(); },
  legend() { UI.showLegend = !UI.showLegend; UI.render(); },
  spymap() { setMode(7); UI.close(); },
  goHex(d) { centerOn(+d.h, Math.max(View.s, 1.2 * View.dpr)); R.selHex = +d.h; dirtyMap = true; },
  armyNew() {
    const id = (G.armies.reduce((m, a) => Math.max(m, a.id), 0) || 0) + 1;
    const a = { id, name: armyName(), mode: 'none', enemy: -1, target: -1 };
    G.armies.push(a);
    for (const u of G.units) if (R.sel.has(u.id)) u.army = id;
    UI.render(); showSel();
  },
  armySel(d) { const id = +d.id; R.sel = new Set(G.units.filter(u => u.army === id).map(u => u.id)); dirtyMap = true; showSel(); const u = G.units.find(x => x.army === id && !x.sail); if (u) centerOn(u.h); },
  armyFront(d) {
    const a = G.armies.find(x => x.id === +d.id); const en = enemiesOf(G.player);
    if (!en.length) { UI.notify('You are not at war. Declare war in Diplomacy first.', 'info'); return; }
    if (en.length === 1) { setFront(a, en[0]); return; }
    UI.dialog(`<h2>${esc(a.name)}: hold the front against</h2>` + en.map(e => `<button class="opt" data-e="${e}"><b>${esc(cname(e))}</b></button>`).join('') + `<button class="opt" id="cx"><b>Cancel</b></button>`, box => {
      box.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { UI.closeDialog(); setFront(a, +b.dataset.e); }); box.querySelector('#cx').onclick = () => UI.closeDialog();
    });
  },
  armyOff(d) {
    const a = G.armies.find(x => x.id === +d.id);
    if (!enemiesOf(G.player).length) { UI.notify('You are not at war. Declare war in Diplomacy first.', 'info'); return; }
    UI.arrowArmy = a.id; UI.close(); UI.notify(`Draw the offensive: drag from ${a.name} to its objective in enemy land`, 'info');
    R.sel = new Set(G.units.filter(u => u.army === a.id).map(u => u.id)); dirtyMap = true; hideCard();
  },
  armyStop(d) { const a = G.armies.find(x => x.id === +d.id); a.mode = 'none'; for (const u of G.units) if (u.army === a.id) { if (!(u.ord && u.ord.k === 'attack')) { u.path = null; u.ord = null; } } UI.render(); },
  armyDel(d) { const id = +d.id; for (const u of G.units) if (u.army === id) u.army = 0; G.armies = G.armies.filter(a => a.id !== id); UI.render(); },
  war(d) {
    const c = +d.c, P = G.player;
    const theirs = G.units.filter(u => u.c === c).length, mine = G.units.filter(u => u.c === P).length;
    const cb = Pol.hasCB(P, c), nap = Pol.nap(P, c);
    const helpers = Pol.defenders(c).filter(k => k !== P && !atWar(k, P)).map(cname);
    UI.dialog(`<h2>Declare war on ${esc(cname(c))}?</h2><p>${esc(cname(c))} has ${theirs} brigades. You have ${mine}.</p>
      <p class="muted" style="font-size:13px">${cb ? `Reason for war: ${esc(cbText(cb))}. Most of the world will accept it.` : 'You have no reason for war: relations with everyone fall sharply, democracies may sanction you and world tension rises.'}${nap ? ' You also break your non-aggression pact with them.' : ''}${helpers.length ? ' Likely to join them: ' + esc(helpers.join(', ')) + '.' : ''}</p>
      <button class="opt warn" id="yes"><b>Declare war</b><span>Their brigades will move to the border and fight back.</span></button><button class="opt" id="no"><b>Cancel</b></button>`, box => {
      box.querySelector('#yes').onclick = () => { UI.closeDialog(); Act.run({ t: `War on ${cname(c)}`, at: { c }, c, main: 'wars', bad: true, keep: true, go: ['diplomacy', 'Your wars'] }, () => Pol.declare(P, c)); UI.render(); };
      box.querySelector('#no').onclick = () => UI.closeDialog();
    });
  },
  peace(d) {
    const c = +d.c, P = G.player, w = findWar(P, c);
    const talks = Ops.find(o => o.k === 'peace' && o.c === P && o.t === c);
    if (talks) { UI.notify(`Peace talks with ${cname(c)} are under way: ${daysTxt(Ops.left(talks))} left`, 'info'); return; }
    const opts = [['keep', 'Each keeps what it holds', 'Hexes you occupy become yours (integration starts at 0%). Hexes they occupy become theirs.'], ['white', 'White peace', 'Everyone goes back to the borders before the war.']];
    UI.dialog(`<h2>Peace with ${esc(cname(c))}</h2><p class="muted" style="font-size:13px">War score ${Math.round(wsFor(w, P) || 0)}.</p>` +
      opts.map(([k, t, e]) => { const r = peaceAcceptance(P, c, k); return `<button class="opt" data-k="${k}"><b>${t}</b><span>${e}<br>${r.ok ? 'They would likely accept.' : 'They would refuse for now.'}</span></button>`; }).join('') +
      `<button class="opt" id="no"><b>Keep fighting</b></button>`, box => {
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        UI.closeDialog(); const k = b.dataset.k;
        Ops.start({ k: 'peace', c: P, t: c, kind: k, days: 6 + rnd() * 5 });
        UI.notify(`Envoys meet ${cname(c)}'s negotiators. An answer comes in about a week; fighting goes on meanwhile.`, 'info');
        UI.render();
      });
      box.querySelector('#no').onclick = () => UI.closeDialog();
    });
  },
  save() { Save.save(); if (Save.owed) UI.notify('The game saves when the open decision is made', 'info'); else if (!SaveWatch.why) UI.notify('Saving…'); },
  async update() { setSpeed(0); await Save.save(); if (!SaveWatch.why) location.reload(); },   // not without a save: the warning says why
  sound() { Snd.set(!Snd.on); if (Snd.on) Snd.play('good'); UI.render(); },
  signs() { Signs.set(!Signs.show); UI.render(); },
  signKey() { showKey(); },
  diff(d) { G.diff = d.d; UI.render(); },
  newgame() {
    UI.dialog(`<h2>Start a new game?</h2><p>You go back to the start screen to choose a country and a difficulty. ${SaveWatch.why ? 'Saving does not work now: what you played since the last save will be lost.' : 'Your game is saved first. You can still continue it, until a new one starts.'}</p><button class="opt warn" id="yes"><b>Go to the start screen</b></button><button class="opt" id="no"><b>Cancel</b></button>`, box => {
      box.querySelector('#yes').onclick = () => { UI.closeDialog(); toStart(); };
      box.querySelector('#no').onclick = () => UI.closeDialog();
    });
  },
};
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
// the first number that no army has now
function armyName() { let n = 1; while (G.armies.some(a => a.name === ordinal(n) + ' Army')) n++; return ordinal(n) + ' Army'; }
function setFront(a, e) { Act.run(armySpec(a), () => { a.mode = 'front'; a.enemy = e; a.last = -99; }); UI.render(); unselect(); }
// after an order to an army nothing is selected any more: the next tap on the map must not send its brigades away
function unselect() { R.sel.clear(); R.selHex = -1; R.path = null; dirtyMap = true; hideCard(); }
// Takes back what a tap changed in brigades and armies. us: the brigades, a: their army, how: 'new' or 'gone', the army was made or disbanded
function undoOf(us, a, how) {
  const was = us.map(u => [u, u.h, u.path, u.ord, u.prog, u.army]), old = a && { ...a }, id = Math.max(0, ...G.armies.map(x => x.id)) + 1, sel = [...R.sel];
  return () => {
    if (how === 'new') G.armies = G.armies.filter(x => x.id !== id); const back = how === 'gone' && !G.armies.includes(a);
    if (a) { for (const k in a) if (!(k in old)) delete a[k]; Object.assign(a, old); if (a.mode !== 'none') a.last = -99; }
    if (back) { if (G.armies.some(x => x.id === a.id)) a.id = Math.max(...G.armies.map(x => x.id)) + 1; if (G.armies.some(x => x.name === a.name)) a.name = armyName(); G.armies.push(a); }   // its number or its name may belong to a newer army
    // a brigade that has moved meanwhile stays where it is; its army gives it a new order
    for (const [u, h, path, ord, prog, army] of was) { if (!G.units.includes(u) || u.sail) continue; const same = u.h === h, mine = a && army === old.id ? a.id : army; u.army = G.armies.some(x => x.id === mine) ? mine : 0; u.path = same ? path : null; u.ord = same ? ord : null; u.prog = same ? prog : 0; }
    R.sel = new Set(a ? [] : sel.filter(i => G.units.some(u => u.id === i))); dirtyMap = true; if (R.sel.size) showSel(); else hideCard(); UI.render(); updateTop();
  };
}
const armyUnits = a => G.units.filter(u => u.army === a.id);

/* ---------------------------------------------------------------- selection card */
function selUnits() { return G.units.filter(u => R.sel.has(u.id)); }
// the selection tool: drag a box, tap stacks to add or remove them
function setBoxSel(on) {
  UI.boxSel = on; $('selt').classList.toggle('on', on); $('selbar').style.display = on ? 'flex' : 'none';
  if (on) { UI.close(); UI.notify('Drag a box around brigades, or tap stacks to add or remove them. Then tap a hex to send them.', 'info'); }
  R.box = null; R.ovDirty = true;
}
function onScreen(h) { const [x, y] = w2s(hx(h), hy(h)); return x >= 0 && y >= 0 && x <= View.w && y <= View.h; }
function boxSelect(b) {
  const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1);
  let n = 0;
  for (const u of G.units) { if (u.c !== G.player || u.sail) continue; const [x, y] = w2s(hx(u.h), hy(u.h)); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { R.sel.add(u.id); n++; } }
  UI.notify(n ? `${R.sel.size} brigades selected. Tap a hex to send them there.` : 'No brigades of ours in that box', 'info');
  dirtyMap = true; showSel();
}
function hideCard() { $('card').classList.remove('show'); }
function showSel() {
  const us = selUnits();
  if (!us.length) { R.sel.clear(); hideCard(); return; }
  const card = $('card');
  const here = new Set(us.map(u => u.h));
  const loc = here.size === 1 ? nearPlaceName(us[0].h) : `${here.size} places`;
  const P = G.player;
  const anyArt = us.some(u => u.t === 'artillery');
  const inPort = us.every(u => !u.sail && (M.flags[u.h] & 2) && (G.ctrl[u.h] === P || friendly(P, G.ctrl[u.h])));
  const stackAll = here.size === 1 ? uAt(us[0].h).filter(u => u.c === P) : us;
  let h = `<h4>${flag(P)} ${us.length} brigade${us.length > 1 ? 's' : ''}<button class="x" data-c="desel" aria-label="Deselect"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></h4><div class="sub">${esc(loc)}${UI.seaMode ? ' · tap a coast to sail to' : ''}</div><div class="btns"><button data-c="hold">Hold</button>${anyArt ? '<button data-c="support">Fire support</button>' : ''}${inPort ? `<button data-c="sea" class="${UI.seaMode ? 'pri' : ''}">Sea transport</button>` : ''}<button data-c="army">Make army</button></div><div class="ulist">`;
  if (here.size > 1) {
    // many places: a short summary keeps the map visible
    const byT = {}; for (const u of us) byT[u.t] = (byT[u.t] || 0) + 1;
    const men = us.reduce((a, u) => a + u.men, 0) / us.reduce((a, u) => a + fullMen(u), 0), org = us.reduce((a, u) => a + Math.max(0, u.org) / TYPES[u.t].org, 0) / us.length;
    const sc = {}; for (const u of us) { const k = unitState(u); sc[k] = (sc[k] || 0) + 1; }
    h += `<div class="urow"><span class="nm">${Object.entries(byT).map(([t, n]) => `${n} ${TYPES[t].n.toLowerCase()}`).join(', ')}<br><small class="muted">${Object.entries(sc).map(([k, n]) => `<b style="color:${USTATE[k][1]}">●</b> ${n} ${USTATE[k][0].toLowerCase()}`).join(' · ')}</small></span>
      <span class="m2"><small class="muted">men</small><div class="meter"><i style="width:${pct(men)};background:#2f9e44"></i></div></span>
      <span class="m2"><small class="muted">org</small><div class="meter"><i style="width:${pct(org)};background:#e8a317"></i></div></span></div>`;
  } else for (const u of stackAll) {
    const on = R.sel.has(u.id);
    const sk = unitState(u); const st = `<b style="color:${USTATE[sk][1]}">●</b> ${USTATE[sk][0].toLowerCase()}`;
    const arm = u.army ? (G.armies.find(a => a.id === u.army) || {}).name : '';
    h += `<div class="urow ${on ? '' : 'off'}" data-u="${u.id}"><span class="nm">${TYPES[u.t].n}<br><small class="muted">${st}${arm ? ' · ' + esc(arm) : ''}${overrunRisk(u) != null ? `<br><span class="bad">If beaten again now: ${pct(overrunRisk(u))} destroyed</span>` : ''}${sk === 'defend' ? `<br>${esc(pullOut(u).text)}` : ''}</small></span>
      <span class="m2"><small class="muted">men</small><div class="meter"><i style="width:${pct(u.men / fullMen(u))};background:#2f9e44"></i></div></span>
      <span class="m2"><small class="muted">org</small><div class="meter"><i style="width:${pct(Math.max(0, u.org) / TYPES[u.t].org)};background:#e8a317"></i></div></span></div>`;
  }
  h += `</div><div class="hint">${UI.seaMode ? 'Tap a coastal hex to sail there. Landing on an enemy coast is costly.' : here.size > 1 ? 'Tap a hex to send them all: they spread over it and the hexes around it.' : 'Tap a hex to move or attack, or drag from the brigades to the target.'}${UI.boxSel ? ' Two fingers move the map while selecting.' : ''}</div>`;
  card.innerHTML = h; card.classList.add('show');
  card.querySelectorAll('[data-u]').forEach(el => el.onclick = () => { const id = +el.dataset.u; if (R.sel.has(id)) R.sel.delete(id); else R.sel.add(id); dirtyMap = true; showSel(); });
  card.querySelectorAll('[data-c]').forEach(el => el.onclick = () => {
    const c = el.dataset.c;
    if (c === 'desel') { R.sel.clear(); UI.seaMode = false; R.path = null; dirtyMap = true; hideCard(); }
    const l = selUnits(), dug = () => Math.round(100 * l.reduce((a, u) => a + u.ent, 0) / Math.max(1, l.length));
    if (c === 'hold') { for (const u of l) { u.path = null; u.ord = null; detach(u); } Act.tell({ t: `${l.length} brigade${l.length > 1 ? 's' : ''} hold${l.length > 1 ? '' : 's'}`, l: [T('Dug in', '', dug() + '%')], note: dug() >= 50 ? 'Deeper is not possible.' : 'Defence +1% each day, up to 50%.', go: ['military', 'Forces'] }, 'order'); showSel(); }
    if (c === 'support') { const n = l.filter(u => u.t === 'artillery').length; for (const u of l) if (u.t === 'artillery') { u.path = null; u.ord = { k: 'support' }; } Act.tell({ t: 'Fire support', l: [T('Artillery brigades', '', n, 1)], note: 'They fire in every battle next to them.', go: ['military', 'Forces'] }, 'order'); showSel(); }
    if (c === 'sea') { UI.seaMode = !UI.seaMode; showSel(); }
    if (c === 'army') Act.tap('armyNew', {});
  });
}
function detach(u) {
  if (!u.army) return; const a = G.armies.find(x => x.id === u.army);
  if (a && a.mode !== 'none') { u.army = 0; }
}
function showHex(h) {
  const card = $('card');
  if (h < 0 || M.ctype[h] !== 2) { hideCard(); return; }
  const own = G.owner[h], ctl = G.ctrl[h];
  const reg = M.regions[M.region[h]], dis = M.districts[M.district[h]];
  const name = M.placeAt.get(h) ? M.placeAt.get(h).n : (dis ? dis.n + ' district' : 'Hex');
  const P = G.player;
  let h2 = `<h4>${flag(ctl)} ${esc(name)}<button class="x" data-c="close" aria-label="Close"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></h4><div class="sub">${esc([dis && dis.n, reg && reg.n, cname(own)].filter(Boolean).join(' · '))}</div><div class="kv">
    <span>Terrain</span><span>${TERRAIN[M.terrain[h]].n}${(M.flags[h] & 2) ? ' · port' : (M.flags[h] & 1) ? ' · coast' : ''}${(M.flags[h] & 4) ? ' · capital' : ''}</span>
    <span>Population</span><span>${fmt(G.pop ? G.pop[h] : M.pop[h])}</span>
    <span>Owner</span><span>${esc(cname(own))}</span>
    <span>Held by</span><span>${esc(cname(ctl))}${ctl !== own ? ' (occupied)' : ''}</span>
    ${ctl !== P && friendly(P, ctl) ? `<span>Our brigades</span><span>May cross here (${esc(Pass.term(P, ctl))})</span>` : ''}
    <span>Integration</span><span>${G.integ[h]}%</span>
    <span>People</span><span>${esc(M.csh[h] >= 99 || M.cul1[h] === M.cul2[h] ? culName(M.cul1[h]) : `${M.csh[h]}% ${culName(M.cul1[h])}, ${100 - M.csh[h]}% ${culName(M.cul2[h])}`)}</span>
    <span>Unrest</span><span>${G.unrest ? G.unrest[h] : 0}</span>
    <span>Output</span><span>${money(Res.out([h]))} a year</span>
    ${(() => { const rs = M.resNames.map((n, k) => M.res[h * M.resNames.length + k] ? n : null).filter(Boolean); return rs.length ? `<span>Resources</span><span>${rs.join(', ')}</span>` : ''; })()}
    `;
  // a surrounded city lives on its stores: ours, and those of an enemy
  const left = stores(h); if (ctl === P || (left >= 0 && atWar(P, ctl))) h2 += `<span>Supply</span><span>${left >= 0 ? `Surrounded: stores for ${daysTxt(left)}` : inSupply(P, h) ? 'In supply' : 'No supply'}</span>`;
  // in fog nothing of it: who takes a hex, and who stands next to it, are brigades too
  if (G.occ[h] && (G.occ[h].c === P || seesHex(h) || spiesIn(G.occ[h].c))) { const o = G.occ[h], dl = Math.max(1, Math.ceil(o.d)); if (o.st && o.c !== P && !seesAround(h) && !spiesIn(ctl)) h2 += `<span>Taking it</span><span>${esc(cname(o.c))}</span>`; else h2 += `<span>Taking it</span><span>${esc(cname(o.c))}, ${dl} day${dl > 1 ? 's' : ''} left${o.st === 2 ? `<br><small class="bad">Stopped: ${esc(cname(ctl))} has ${o.n} brigade${o.n > 1 ? 's' : ''} next to it, more than ${o.c === P ? 'we have there. Push them back or bring more.' : `${esc(cname(o.c))} has there.`}</small>` : o.st === 1 ? `<br><small class="muted">Slowed by ${o.n} ${esc(cname(ctl))} brigade${o.n > 1 ? 's' : ''} next to it: takes twice as long</small>` : ''}</span>`; }
  h2 += `</div>`;
  h2 += Signs.words(h).map(([k, t]) => `<div class="sgw">${Signs.icon(k)}<span>${esc(t)}</span></div>`).join('');
  const b = battles.get(h), known = seesHex(h);
  if (b && !known) h2 += `<div class="sub" style="margin-top:8px"><b>Battle, day ${b.days}</b> · ${esc(cname(b.ac))} attacks ${esc(cname(b.dc))}. Their strength is not known.</div>`;
  else if (b) {
    const A = b.att.map(id => G.units.find(u => u.id === id)).filter(Boolean), D = b.def.map(id => G.units.find(u => u.id === id)).filter(Boolean);
    const gname = us => { for (const u of us) { const a = u.army && u.c === G.player ? G.armies.find(x => x.id === u.army) : null; const g = a ? a.gen : G.chief && G.chief[u.c]; if (g) return `General ${g.n} (${g.t})`; } return 'no general'; };
    const sup = us => us.length ? (us.every(u => inSupply(u.c, u.h)) ? 'supplied' : 'short of supply') : '';
    const pr = Math.max(0, Math.min(1, 1 - avgOrg(D) / Math.max(0.05, avgOrg(D) + avgOrg(A))));
    h2 += `<div class="sub" style="margin-top:8px"><b>Battle, day ${b.days}</b> · odds ${b.R.toFixed(2)} : 1 for ${esc(cname(b.ac))} · ${TERRAIN[M.terrain[h]].n.toLowerCase()} (defence ×${TERRAIN[M.terrain[h]].def})</div><div class="meter" style="margin:4px 0"><i style="width:${pct(pr)};background:var(--bad)"></i></div>
      <div class="kv"><span>Attacking</span><span>${esc([b.ac, ...new Set(A.map(u => u.c))].filter((c, i, l) => l.indexOf(c) === i).map(cname).join(' and '))}: ${A.length} brigade${A.length === 1 ? '' : 's'}, organisation ${pct(avgOrg(A))}, ${sup(A)}, losses ${fmt(Math.round(b.casA || 0))}; ${esc(gname(A))}</span><span>Defending</span><span>${esc([b.dc, ...new Set(D.map(u => u.c))].filter((c, i, l) => l.indexOf(c) === i).map(cname).join(' and '))}: ${D.length} brigade${D.length === 1 ? '' : 's'}, organisation ${pct(avgOrg(D))}, ${sup(D)}, losses ${fmt(Math.round(b.casD || 0))}; ${esc(gname(D))}</span></div>`;
  }
  // the same rule as the map. In fog the text is the same with and without brigades
  const us = seenUnits(h);
  if (!known && !us.length && !spiesIn(ctl)) h2 += `<div class="sub" style="margin-top:8px">Brigades: not known. Spies or our brigades nearby would show them.</div>`;
  if (us.length) {
    const by = {}; for (const u of us) (by[u.c] = by[u.c] || []).push(u);
    h2 += `<div class="sub" style="margin-top:8px">${Object.entries(by).map(([c, l]) => { const sc = {}; for (const u of l) { const k = unitState(u); sc[k] = (sc[k] || 0) + 1; } return `${flag(+c)} ${esc(cname(+c))}: ${l.length} brigade${l.length > 1 ? 's' : ''} · ${Object.entries(sc).map(([k, n]) => `<b style="color:${USTATE[k][1]}">●</b> ${n > 1 || l.length > 1 ? n + ' ' : ''}${USTATE[k][0].toLowerCase()}`).join(', ')}`; }).join('<br>')}</div>`;
  }
  if (own === P && ctl === P) h2 += `<div class="btns" style="margin-top:8px"><button data-c="local">Local measures</button>${canTrainAt(P, h) ? '' : `<button data-c="train" class="${G.rally === h ? 'pri' : ''}">${G.rally === h ? 'Training here' : 'Train here'}</button>`}</div>`;
  if (typeof PeaceUI !== 'undefined') h2 += PeaceUI.hexNote(h);
  card.innerHTML = h2; card.classList.add('show');
  const tb = card.querySelector('[data-c=train]'); if (tb) tb.onclick = () => setTrain(G.rally === h ? null : h);
  const lb = card.querySelector('[data-c=local]'); if (lb) lb.onclick = () => localDialog(h);
  card.querySelector('[data-c=close]').onclick = () => { R.selHex = -1; dirtyMap = true; hideCard(); };
}
// The map mode. Resources has a key for its colours at the bottom right as long as it is on
function setMode(m) {
  View.mode = m; $('mode').querySelector('span').textContent = MODES[m]; dirtyMap = true; const k = $('mkey'); k.classList.toggle('on', m === 6);
  if (m === 6 && !k.innerHTML) k.innerHTML = '<h4>Resources</h4><div>' + RESCOL.map(([n, ...c]) => `<span><i style="background:rgb(${c})"></i>${n}</span>`).join('') + '</div>';
}
// "To the front": where our wars are fought. The next tap goes to the next place
const Front = {
  i: 0, t: -1e9,
  places() {
    const P = G.player, es = enemiesOf(P), v = new Map(), add = (h, n) => v.set(h, (v.get(h) || 0) + n), out = []; if (!es.length) return out;
    for (const [h, b] of battles) if (b.ac === P || b.dc === P) add(h, 20 + b.att.length + b.def.length);
    for (const h of frontHexes(P, es)) add(h, 1 + 3 * uAt(h).filter(u => u.c === P).length);
    for (const [h] of [...v].sort((a, b) => b[1] - a[1])) if (out.length < 4 && out.every(o => hexDist(o, h) > 9)) out.push(h);
    if (out.length) return out;
    // nobody faces anybody: the brigade of ours closest to an enemy capital, else that capital
    const caps = es.map(e => homeCap(e)), us = G.units.filter(u => u.c === P && !u.sail), d = u => Math.min(...caps.map(c => hexDist(u.h, c))); return [us.length ? us.reduce((a, u) => (d(u) < d(a) ? u : a)).h : caps[0]];
  },
  go() { const l = this.places(); if (!l.length) return; this.i = performance.now() - this.t < 6000 ? this.i + 1 : 0; this.t = performance.now(); UI.close(); centerOn(l[this.i % l.length], Math.max(View.s, 22 * View.dpr / M.HEX)); },
};
// what the signs on the map mean, at the right side until the map is touched
function showKey() { UI.close(); hideCard(); Signs.key($('key')); $('key').classList.add('on'); }
// the place where new brigades are trained
function setTrain(h) {
  Act.run(trainSpec(h ?? M.countries[G.player].cap), () => { G.rally = h; }); dirtyMap = true;
  if (R.selHex >= 0) showHex(R.selHex); if (UI.tab === 'military') UI.render();
}
function avgOrg(us) { if (!us.length) return 0; return us.reduce((a, u) => a + Math.max(0, u.org) / TYPES[u.t].org, 0) / us.length; }
function refreshCard() { if (R.sel.size) showSel(); else if (R.selHex >= 0) showHex(R.selHex); }

/* ---------------------------------------------------------------- orders */
// sure: the player has said yes to brigades leaving their army
function orderTo(target, preview, sure) {
  const P = G.player; const us = selUnits().filter(u => !u.sail && u.c === P);
  if (!us.length || target < 0 || M.ctype[target] !== 2) return null;
  if (UI.seaMode && !preview) return sailTo(us, target);
  const k = G.ctrl[target];
  const hostile = uAt(target).some(x => atWar(P, x.c));
  if (k !== P && !atWar(P, k) && !friendly(P, k) && !(hostile && us.some(u => isAdj(u.h, target)))) { if (!preview) UI.notify(`${cname(k)} is closed to our brigades. Tap here to ask for passage.`, 'info', -1, () => { UI.cdTab = 'Diplomacy'; countryDialog(k); }); return null; }
  let moved = 0, attack = 0, days = 0, path0 = null;
  // more brigades than fit in one hex: fill the target, then the hexes around it, nearest first
  const dest = new Map();
  if (!preview && us.length > 1) {
    const ok = h => canEnter(P, h);
    const room = new Map(); const free = h => { if (!room.has(h)) room.set(h, STACK - uAt(h).filter(x => x.c === P && !us.includes(x)).length); return room.get(h); };
    const ring = [target]; const seen = new Set([target]);
    for (let i = 0; i < ring.length && ring.length < 60; i++) for (let q = 0; q < 6; q++) { const j = M.nb[ring[i] * 6 + q]; if (j >= 0 && !seen.has(j) && ok(j)) { seen.add(j); ring.push(j); } }
    const slots = hostile ? ring.filter(h => h !== target && !uAt(h).some(x => atWar(P, x.c)) && (G.ctrl[h] === P || friendly(P, G.ctrl[h]))) : ring;
    const movers = us.filter(u => u.h !== target && !(hostile && isAdj(u.h, target))).sort((a, b) => hexDist(a.h, target) - hexDist(b.h, target));
    if (hostile) { let n = us.filter(u => isAdj(u.h, target)).length; for (const u of movers) if (n < STACK) { dest.set(u.id, target); n++; } }
    for (const u of movers) { if (dest.has(u.id)) continue; const s = slots.find(h => free(h) > 0); if (s == null) break; dest.set(u.id, s); room.set(s, free(s) - 1); }
  }
  const plan = [], leave = new Map(), go = (u, ord, p) => { plan.push([u, ord, p]); const a = ord && u.army && G.armies.find(x => x.id === u.army); if (a && a.mode !== 'none') leave.set(a, (leave.get(a) || 0) + 1); };
  for (const u of us) {
    if (u.h === target) { go(u, null); continue; }
    const adj = isAdj(u.h, target);
    if (hostile && adj) { attack++; go(u, { k: 'attack', h: target }); continue; }
    const to = dest.get(u.id) ?? target;
    if (to === u.h) { go(u, null); continue; }
    const p = findPath(P, u.h, to, 40000);
    if (!p) continue;
    path0 = path0 || p;
    let cost = 0; for (const h of p) cost += TERRAIN[M.terrain[h]].cost * (G.ctrl[h] === P || friendly(P, G.ctrl[h]) ? 1 : 1.4);
    days = Math.max(days, Math.ceil(cost / TYPES[u.t].spd));
    go(u, { k: 'move' }, p); moved++;
  }
  if (preview) return path0;
  if (moved && !sure && [...leave].some(([a, n]) => n > armyUnits(a).length / 2 || days > 20)) { askLeave(target, leave, days); return null; }
  const undo = undoOf(us), left = [...leave].map(([a, n]) => T(`Left the ${a.name}`, '', `${n} of ${armyUnits(a).length}`, -1));
  for (const [u, ord, p] of plan) { u.path = p || null; u.ord = ord; if (p) u.prog = 0; if (ord) detach(u); }
  if (attack) {
    const att = us.filter(u => u.ord && u.ord.k === 'attack');
    const o = battleOdds(att, target, uAt(target).filter(x => atWar(P, x.c)));
    Act.tell({ t: `Attack ${atPlace(target)}`, h: target, l: [T('Odds', '', `${o.R.toFixed(2)} : 1`, o.R >= 1.2 ? 1 : o.R >= 0.9 ? 0 : -1), T('Brigades', '', `${attack} against ${uAt(target).filter(x => atWar(P, x.c)).length}`), ...left], w: moved ? [by(`${moved} more on the way, ${daysTxt(days)}`)] : null, note: o.R >= 1.2 ? 'The odds favour us.' : o.R >= 0.9 ? 'An even fight.' : 'The odds favour them.' }, 'order', undo);
  } else if (moved) { const lost = us.filter(u => u.h !== target).length - moved; Act.tell({ t: `March to ${nearPlaceName(target).replace(/^near /, '')}`, h: target, l: [T('Brigades', '', moved, 0), T('Arrive', '', dateStr(G.day + days).replace(/ \d+$/, '') + ', ' + daysTxt(days), 0), ...left], note: lost > 0 ? `${lost} of ${moved + lost} have no way there.` : dest.size && new Set(dest.values()).size > 1 ? 'They spread over the hexes around it.' : null }, 'order', undo); }
  if (!moved && !attack) UI.notify('No route there', 'info');
  R.path = null; dirtyMap = true; showSel();
  return true;
}
// a march that empties an army or takes long: one question first
function askLeave(target, leave, days) {
  const l = [...leave], n = l.reduce((s, x) => s + x[1], 0), many = n > 1, to = nearPlaceName(target).replace(/^near /, ''), [a, k] = l[0], rest = armyUnits(a).length - k; R.path = null;
  UI.dialog(`<h2>March to ${esc(to)}?</h2><p>${n} brigade${many ? 's leave' : ' leaves'} the ${esc(l.map(x => x[0].name).join(' and the '))} and march${many ? '' : 'es'} ${daysTxt(days)}.</p><p class="muted" style="font-size:13px">${l.length > 1 ? 'What is left of these armies goes on with their orders.' : `${esc(a.name)}: ${rest ? `${rest} brigade${rest > 1 ? 's stay and go' : ' stays and goes'} on` : 'nobody is left'} ${a.mode === 'offensive' ? `${rest ? 'with' : 'for'} the offensive toward ${esc(nearPlaceName(a.target).replace(/^near /, ''))}` : `${rest ? 'holding' : 'to hold'} the front`}.`}</p>
    <button class="opt pri" id="no"><b>Stay with the army</b></button><button class="opt" id="yes"><b>March</b><span>They follow only your own orders then.</span></button>`, box => {
    box.querySelector('#yes').onclick = () => { UI.closeDialog(); if (orderTo(target, false, true) && UI.boxSel) setBoxSel(false); };
    box.querySelector('#no').onclick = () => UI.closeDialog();
  });
}
function isAdj(a, b) { for (let k = 0; k < 6; k++) if (M.nb[a * 6 + k] === b) return true; return false; }
function sailTo(us, t) {
  const P = G.player;
  if (!(M.flags[t] & 1)) { UI.notify('Pick a coastal hex', 'info'); return null; }
  const k = G.ctrl[t];
  if (k !== P && !atWar(P, k) && !friendly(P, k)) { UI.notify(`${cname(k)} is closed to our brigades. Tap here to ask for passage.`, 'info', -1, () => { UI.cdTab = 'Diplomacy'; countryDialog(k); }); return null; }
  const plan = Sea.plan(us, t); if (!plan.go.length) { UI.notify(plan.why, 'info'); return null; }
  // the clock stands still meanwhile, so what is asked is what is paid
  R.path = null; UI.autoPause('event');
  UI.dialog(`<h2>Sail to ${esc(nearPlaceName(t).replace(/^near /, ''))}?</h2><p>${esc(Sea.ask(plan, t))}</p>${atWar(P, k) ? '<p class="muted" style="font-size:13px">Landing on an enemy coast is costly: the brigades are weaker in the first days.</p>' : ''}
    <button class="opt pri" id="yes"><b>Sail</b><span>${money(plan.cost)} is added to our debt</span></button><button class="opt" id="no"><b>Cancel</b><span>The brigades stay in port</span></button>`, box => {
    box.querySelector('#yes').onclick = () => { UI.closeDialog(); sailNow(plan, t); };
    box.querySelector('#no').onclick = () => UI.closeDialog();
  });
  return null;
}
function sailNow(plan, t) {
  const land = Sea.landing(G.player, t).ok; let n = 0;
  Act.run({ t: `Sail to ${nearPlaceName(t).replace(/^near /, '')}`, main: 'cost', h: t, l: () => [T('Brigades', '', n)], w: () => [by(`land on ${dateStr(G.day + plan.days)}`, T('Supply there', '', land ? 'yes' : 'no', land ? 1 : -1))], note: [plan.men ? `About ${plan.men.toLocaleString('en')} men lost on the way out of the battle.` : '', plan.stay ? plan.why + '.' : ''].filter(Boolean).join(' ') || null }, () => { for (const x of plan.go) detach(x.u); n = Sea.send(plan); });
  UI.seaMode = false;
  R.sel.clear(); if (UI.boxSel) setBoxSel(false); dirtyMap = true; hideCard(); updateTop();
}

/* ---------------------------------------------------------------- input */
const ptrs = new Map(); let gesture = null;
// the game always shows in landscape: held upright, the whole page is turned a quarter turn
const ROT = { on: false };
function orient() {
  const p = innerHeight > innerWidth; ROT.on = p;
  const de = document.documentElement; de.classList.toggle('portrait', p);
  const W = p ? innerHeight : innerWidth, H = p ? innerWidth : innerHeight;
  de.classList.toggle('nw1100', W <= 1100); de.classList.toggle('nw860', W <= 860); de.classList.toggle('nw600', W <= 600); de.classList.toggle('nh430', H <= 430); de.classList.toggle('nh340', H <= 340);
  const r = document.getElementById('root'); if (!r) return;
  // iOS keeps a strip at the bottom of Home Screen apps where a page cannot draw: stay out of it, and drop the margin for the home bar, which lies in it
  de.classList.toggle('strip', p && navigator.standalone === true && !!screen && Math.max(screen.width, screen.height) - innerHeight > 20);
  if (p) { r.style.width = innerHeight + 'px'; r.style.height = innerWidth + 'px'; } else { r.style.width = ''; r.style.height = ''; }
}
function loc(cx, cy) { return ROT.on ? [cy, innerWidth - cx] : [cx, cy]; }
// when the game is turned, phones cannot scroll turned panels by themselves: scroll them by hand, with momentum
function rotScroll(el, horiz) {
  if (!el || el._rot) return; el._rot = true; let st = null;
  el.addEventListener('pointerdown', e => {
    if (!ROT.on || e.target.closest('input,textarea,select')) return;
    const [x, y] = loc(e.clientX, e.clientY); const now = performance.now();
    st = { id: e.pointerId, x, y, sx: el.scrollLeft, sy: el.scrollTop, moved: false, v: 0, lp: horiz ? x : y, lt: now };
    cancelAnimationFrame(el._inert);
  });
  el.addEventListener('pointermove', e => {
    if (!st || e.pointerId !== st.id) return;
    const [x, y] = loc(e.clientX, e.clientY); const d = horiz ? x - st.x : y - st.y;
    if (!st.moved && Math.abs(d) > 6) { st.moved = true; try { el.setPointerCapture(e.pointerId); } catch (_) { } }
    if (!st.moved) return;
    if (horiz) el.scrollLeft = st.sx - d; else el.scrollTop = st.sy - d;
    const now = performance.now(), p = horiz ? x : y; st.v = (p - st.lp) / Math.max(1, now - st.lt); st.lp = p; st.lt = now; UI.lastScroll = now;
  });
  const end = e => {
    if (!st || e.pointerId !== st.id) return; const s = st; st = null; if (!s.moved) return;
    el._swallow = performance.now(); let v = -s.v * 16;
    const step = () => { if (Math.abs(v) < 0.4) return; if (horiz) el.scrollLeft += v; else el.scrollTop += v; v *= 0.94; UI.lastScroll = performance.now(); el._inert = requestAnimationFrame(step); };
    el._inert = requestAnimationFrame(step);
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (el._swallow && performance.now() - el._swallow < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
}
function setupRotScroll() { rotScroll($('pbody')); rotScroll($('mbox')); rotScroll($('card')); rotScroll(document.querySelector('#start .side')); rotScroll($('picker'), true); rotScroll($('pnav'), true); }
function hexAtScreen(cx, cy) {
  const [lx, ly] = loc(cx, cy);
  const [wx, wy] = s2w(lx * View.dpr, ly * View.dpr);
  return worldToHex(wx, wy);
}
// the brigade box at a place on the screen (below 44 px hex width a box can stand for several hexes)
function boxAt(cx, cy) {
  if (!R.boxHits || UI.deal || UI.pickTrain) return null; const [lx, ly] = loc(cx, cy), x = lx * View.dpr, y = ly * View.dpr, m = 4 * View.dpr;
  const l = R.boxHits.filter(b => x >= b.x0 - m && x <= b.x1 + m && y >= b.y0 - m && y <= b.y1 + m); if (!l.length) return null;
  const d = b => Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2); return l.reduce((a, b) => d(b) < d(a) ? b : a).b;
}
// a tap on a box. True: it was for the box, not for the hex under the finger
function tapBox(b) {
  if (!b) return false; const mine = b.c === G.player;
  if (R.sel.size && !mine) return false;               // with brigades selected the tap is an order to that very hex
  if (b.hexes.length === 1) { tap(b.h); return true; }
  if (mine && UI.boxSel) { const all = b.list.every(u => R.sel.has(u.id)); for (const u of b.list) all ? R.sel.delete(u.id) : R.sel.add(u.id); R.selHex = -1; dirtyMap = true; showSel(); return true; }
  // several stacks: closer, until each has its own box. That is so from 20 px hex width
  const s = View.s; centerOn(b.h, Math.max(View.s * 1.3, 22 * View.dpr / M.HEX));
  View.x += b.hexes.reduce((a, h) => a + hx(h) - hx(b.h), 0) / b.hexes.length; View.y += b.hexes.reduce((a, h) => a + hy(h) - hy(b.h), 0) / b.hexes.length; clampView();
  return View.s > s;
}
function setupInput() {
  const c = $('map');
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId);
    const [EX, EY] = loc(e.clientX, e.clientY);
    ptrs.set(e.pointerId, { x: EX, y: EY });
    if (ptrs.size === 1) {
      const h = hexAtScreen(e.clientX, e.clientY);
      const bx = R.sel.size ? boxAt(e.clientX, e.clientY) : null, onSel = R.sel.size && (selUnits().some(u => u.h === h) || !!(bx && bx.list.some(u => R.sel.has(u.id))));
      gesture = { kind: UI.frontArmy ? 'fline' : UI.arrowArmy ? 'arrow' : UI.boxSel ? 'box' : onSel ? 'order' : 'pan', x0: EX, y0: EY, t0: performance.now(), moved: 0, h0: h, early: Tap.early(e.clientX, e.clientY, true) };
      if (gesture.kind === 'box') R.box = { x0: EX * View.dpr, y0: EY * View.dpr, x1: EX * View.dpr, y1: EY * View.dpr };
      if (gesture.kind === 'fline') { const [wx, wy] = s2w(...toCanvas(e)); R.fline = [[wx, wy]]; }
      if (gesture.kind === 'arrow') { const [wx, wy] = s2w(...toCanvas(e)); R.arrow = { x0: wx, y0: wy, x1: wx, y1: wy }; }
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gesture = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, moved: 99 };
      R.arrow = null; R.path = null;
    }
  });
  c.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || !gesture) return;
    const [EX, EY] = loc(e.clientX, e.clientY);
    const dx = EX - p.x, dy = EY - p.y; p.x = EX; p.y = EY;
    if (gesture.kind === 'pinch' && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      View.x -= (mx - gesture.mx) * View.dpr / View.s; View.y -= (my - gesture.my) * View.dpr / View.s;
      zoomAt(mx * View.dpr, my * View.dpr, d / gesture.d0);
      gesture.d0 = d; gesture.mx = mx; gesture.my = my; return;
    }
    gesture.moved = Math.max(gesture.moved, Math.hypot(EX - gesture.x0, EY - gesture.y0));
    if (gesture.kind === 'pan') { View.x -= dx * View.dpr / View.s; View.y -= dy * View.dpr / View.s; clampView(); R.dirty = true; }
    else if (gesture.kind === 'order' && gesture.moved > 8) {
      const h = hexAtScreen(e.clientX, e.clientY);
      if (h !== gesture.hLast) { gesture.hLast = h; R.path = orderTo(h, true); dirtyMap = true; }
    } else if (gesture.kind === 'arrow') { const [wx, wy] = s2w(...toCanvas(e)); R.arrow.x1 = wx; R.arrow.y1 = wy; R.ovDirty = true; }
    else if (gesture.kind === 'box') { R.box.x1 = EX * View.dpr; R.box.y1 = EY * View.dpr; R.ovDirty = true; }
    else if (gesture.kind === 'fline') { const [wx, wy] = s2w(...toCanvas(e)); const l = R.fline[R.fline.length - 1]; if (Math.hypot(wx - l[0], wy - l[1]) > M.HEX * 0.4) R.fline.push([wx, wy]); R.ovDirty = true; }
  });
  const end = e => {
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.kind === 'pinch') { if (ptrs.size === 0) gesture = null; else { const q = [...ptrs.values()][0]; gesture = { kind: 'pan', x0: q.x, y0: q.y, t0: 0, moved: 99 }; } return; }
    const g = gesture; gesture = null;
    if (g.early && g.moved < 9) { R.box = R.fline = R.arrow = null; R.ovDirty = true; return; }   // a quick second tap after a button
    if (g.kind === 'box') { const b = R.box; R.box = null; R.ovDirty = true; if (g.moved >= 9 && b) { boxSelect(b); return; } }
    if (g.kind === 'fline') { const pts = R.fline || []; R.fline = null; R.ovDirty = true; const a = G.armies.find(x => x.id === UI.frontArmy); UI.frontArmy = 0; if (a) { a.last = 0; $('toasts').innerHTML = ''; Act.run(armySpec(a), () => drawnFront(a, pts)); unselect(); } return; }
    if (g.kind === 'arrow') {
      const h = hexAtScreen(e.clientX, e.clientY); R.arrow = null; R.ovDirty = true;
      const a = G.armies.find(x => x.id === UI.arrowArmy); UI.arrowArmy = 0;
      if (!a) return; unselect(); $('toasts').innerHTML = '';   // "Draw the offensive" is done
      const k = h >= 0 ? G.ctrl[h] : -1;
      if (h < 0 || !atWar(G.player, k)) { UI.notify('The objective must be in land held by a country you are at war with', 'info'); return; }
      Act.run(armySpec(a), () => { a.mode = 'offensive'; a.enemy = k; a.target = h; a.last = -99; }); R.ovDirty = true; return;
    }
    if (g.kind === 'order' && g.moved > 8) { const h = hexAtScreen(e.clientX, e.clientY); orderTo(h, false); return; }
    if (g.moved < 9 && performance.now() - g.t0 < 500) { if (!tapBox(boxAt(e.clientX, e.clientY)) && !tapLabel(e.clientX, e.clientY)) tap(hexAtScreen(e.clientX, e.clientY)); }
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); gesture = null; R.arrow = null; R.path = null; dirtyMap = true; });
  c.addEventListener('wheel', e => { e.preventDefault(); const [lx, ly] = loc(e.clientX, e.clientY); zoomAt(lx * View.dpr, ly * View.dpr, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function toCanvas(e) { const [lx, ly] = loc(e.clientX, e.clientY); return [lx * View.dpr, ly * View.dpr]; }
function tapLabel(cx, cy) {
  if (R.sel.size || !R.labelHits) return false;
  const [lx, ly] = loc(cx, cy), x = lx * View.dpr, y = ly * View.dpr;
  const hit = R.labelHits.find(b => x >= b[1] && x <= b[3] && y >= b[2] && y <= b[4]);
  if (!hit || hit[0] === G.player) return false;
  countryDialog(hit[0]); return true;
}
function tap(h) {
  if (UI.pickTrain) {
    if (h < 0 || M.ctype[h] !== 2) return; const no = canTrainAt(G.player, h); if (no) { UI.notify(no, 'info'); return; }
    UI.pickTrain = false; $('toasts').innerHTML = ''; setTrain(h); UI.open('military'); return;
  }
  if (h < 0 || M.ctype[h] !== 2) { if (!R.sel.size || !UI.seaMode) { R.sel.clear(); R.selHex = -1; hideCard(); dirtyMap = true; } if (h < 0) return; }
  const P = G.player;
  const mineHere = uAt(h).filter(u => u.c === P);
  if (UI.boxSel && mineHere.length) { const all = mineHere.every(u => R.sel.has(u.id)); for (const u of mineHere) all ? R.sel.delete(u.id) : R.sel.add(u.id); R.selHex = -1; dirtyMap = true; showSel(); return; }
  if (R.sel.size) {
    const selHere = selUnits().some(u => u.h === h);
    if (mineHere.length && !UI.seaMode) {
      if (selHere) { R.sel.clear(); hideCard(); dirtyMap = true; R.selHex = h; showHex(h); return; }
      R.sel = new Set(mineHere.map(u => u.id)); R.selHex = -1; dirtyMap = true; showSel(); return;
    }
    if (M.ctype[h] === 2) { if (orderTo(h, false) && UI.boxSel) setBoxSel(false); return; }
    return;
  }
  if (mineHere.length) { R.sel = new Set(mineHere.map(u => u.id)); R.selHex = -1; dirtyMap = true; showSel(); return; }
  R.selHex = M.ctype[h] === 2 ? h : -1; dirtyMap = true; showHex(R.selHex);
}

/* ---------------------------------------------------------------- top bar, speed, loop */
function setSpeed(s) {
  if (s && PeaceUI.view) { PeaceUI.resume = s; const b = $('pvbar'); b.classList.remove('hey'); void b.offsetWidth; b.classList.add('hey'); return; }   // the clock waits for the answer to the offer
  if (s === 0) { UI.paused = true; } else { UI.paused = false; G.speed = s; if (UI.cards.length) UI.cardSoon(); }
  for (let i = 0; i <= 5; i++) $('sp' + i).classList.toggle('on', i === 0 ? UI.paused : (!UI.paused && G.speed === i));
  // pausing saves, but not again and again within the same day or a few seconds
  if (UI.paused && Save.savedDay !== G.day && Date.now() - Save.lastLocal > 15000) Save.save({ cloud: false });
  updateTop(); wake();
}
// The numbers in the top bar; a tap opens their page. If they do not fit, they move closer together, then the reserves go. The brigades always stay.
const STATS = [['brig', 'military', 'Brigades'], ['men', 'military', 'Reserves'], ['stab', 'society', 'Stability'], ['money', 'economy', 'Budget balance a year'], ['war', 'diplomacy', 'Wars']];
const moneyTop = v => { const a = Math.abs(v), t = a >= 995 ? (a / 1000).toFixed(1) + ' tn' : a >= 9.95 ? Math.round(a) + ' bn' : a >= 0.995 ? a.toFixed(1) + ' bn' : Math.round(a * 1000) + ' m'; return (v < 0 && !/^0 /.test(t) ? '−' : '+') + '$' + t; };
function topStats(v, col) {
  const box = $('stats'), s = STATS.map(x => v[x[0]]).join('|') + col + innerWidth; if (s === UI._stats) return; UI._stats = s;
  // the buttons stay, only their words change: a number that changes under the finger must not swallow the tap
  if (!box.children.length) { box.innerHTML = STATS.map(([k, go, t]) => `<button class="st ${k}" data-go="${go}" title="${t}">${ICON[k]}<span></span></button>`).join(''); box.onclick = ev => { const b = ev.target.closest('[data-go]'); if (!b) return; if (UI.tab !== b.dataset.go) UI.open(b.dataset.go); $('pbody').scrollTop = 0; }; }
  STATS.forEach(([k, , t], i) => { const b = box.children[i]; b.style.display = v[k] === '' ? 'none' : ''; b.lastChild.textContent = v[k]; b.setAttribute('aria-label', t + ' ' + v[k]); });
  box.querySelector('.money').style.color = col;
  box.className = ''; for (const c of ['tight', 'nomen']) if (box.scrollWidth > box.clientWidth) box.classList.add(c);
}
function updateTop() {
  if (!G) return;
  $('date').textContent = dateStr(G.day); $('date').classList.toggle('paused', UI.paused);
  const P = G.player, cs = G.cs[P];
  const e = G.ec && G.ec[P], so = G.so && G.so[P], wars = enemiesOf(P).length, bal = e ? Res.budget(P).balance : 0;
  topStats({ brig: G.units.filter(u => u.c === P).length, men: cs.mp >= 1e6 ? (cs.mp / 1e6).toFixed(1) + 'M' : fmt(cs.mp), stab: so ? Math.round(so.stab) : '', money: e ? moneyTop(bal) : '', war: wars || '' },
    e && bal / e.gdp < -0.03 ? 'var(--bad)' : bal >= 0 ? 'var(--good)' : '');
  $('front').style.display = wars ? '' : 'none';
  if (UI._pl !== P) { UI._pl = P; $('pflag').style.background = M.countries[P].col; $('pname').textContent = cname(P); }
  drawTray();
}
// small chips on the map for operations under way; tap to open the Journal
function drawTray() {
  if (!G || !G.ops) return;
  const ops = Ops.mine(o => o.k !== 'retort').sort((a, b) => a.e - b.e);
  const key = ops.map(o => o.id + ':' + Ops.left(o)).join(',') + '|' + (UI.tab ? 1 : 0);
  if (key === UI._tray) return; UI._tray = key;
  const box = $('optray'), room = () => document.documentElement.style.setProperty('--th', box.offsetHeight ? box.offsetHeight + 6 + 'px' : '0px');   // messages beside a card stay below these
  if (!ops.length || UI.tab) { box.innerHTML = ''; room(); return; }
  const show = ops.slice(0, 2);
  box.innerHTML = show.map(o => `<button data-tray><span>${esc(Ops.label(o))}</span> <b>${Ops.left(o)}d</b><i style="width:${pct(Ops.frac(o))}"></i></button>`).join('') + (ops.length > 2 ? `<button data-tray>+${ops.length - 2} more under way</button>` : '');
  box.querySelectorAll('[data-tray]').forEach(b => b.onclick = () => UI.open('events')); room();
}
// The loop only runs when there is something to do: every frame while the map is touched or needs drawing,
// otherwise it sleeps until the next game day, and almost entirely while paused. This saves most of the battery.
let loopTimer = 0, loopRaf = 0, lastActive = 0, sleepMs = 0;
function wake() {
  lastActive = performance.now();
  if (loopRaf || !booted) return;
  if (loopTimer) { clearTimeout(loopTimer); loopTimer = 0; }
  loopRaf = requestAnimationFrame(loop);
}
let acc = 0, lastT = 0, tickCount = 0, lastPanel = 0, panelTouch = false, lastCard = 0, cardTouch = false;
function loop(t) {
  loopRaf = 0;
  const dt = Math.max(0, Math.min(0.25 + sleepMs / 1000, (t - lastT) / 1000 || 0)); lastT = t; sleepMs = 0;
  const running = G && !UI.paused && !$('modal').classList.contains('show') && $('start').style.display === 'none';
  if (running) {
    acc += dt; const len = SPEEDS[G.speed] || 3.3; let n = 0;
    while (acc >= len && n < 3) {
      acc -= len; n++;
      UI.ticking = true; try { tickDay(); } catch (err) { console.error(err); UI.notify('Simulation error: ' + err.message, 'bad'); setSpeed(0); break; } finally { UI.ticking = false; }
    }
    // the hex data goes to the graphics chip again only when borders, marks or the shown map layer changed
    if (n) { R.ovDirty = true; if (FX.flips.length || R.sel.size || View.mode >= 2 || dateOf(G.day).getUTCDate() === 1) dirtyMap = true; FX.flips = []; updateTop(); if (t - lastCard > 700 && !cardTouch) { lastCard = t; refreshCard(); } if (UI.tab && UI.tab !== 'menu' && t - lastPanel > 1000 && !panelTouch && t - (UI.lastScroll || 0) > 1500) { lastPanel = t; UI.render(); } }
    if (acc > len * 3) acc = 0;
  } else acc = 0;
  if (G && $('start').style.display === 'none') draw();
  if (loopRaf) return;                              // something woke the loop meanwhile
  if (document.hidden) return;                      // waking up again is handled when the game comes back to the front
  if (ptrs.size || t - lastActive < 350 || R.dirty || R.ovDirty || dirtyMap) { loopRaf = requestAnimationFrame(loop); return; }
  sleepMs = running ? Math.max(16, Math.min(1000, ((SPEEDS[G.speed] || 3.3) - acc) * 1000)) : 500;
  loopTimer = setTimeout(() => { loopTimer = 0; loopRaf = requestAnimationFrame(loop); }, sleepMs);
}

/* ---------------------------------------------------------------- start screen art */
function drawStartArt(sel = -1) {
  const cv = $('startArt'); const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.max(1, cv.clientWidth * dpr); cv.height = Math.max(1, cv.clientHeight * dpr);
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(cv.width * .45, cv.height * .45, 10, cv.width * .5, cv.height * .5, Math.max(cv.width, cv.height) * .75);
  g.addColorStop(0, '#12293a'); g.addColorStop(1, '#070e15'); ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  const W = M.cols * M.HEX, H = M.rows * M.DY;
  let s = Math.max(cv.width / (W * 0.8), cv.height / (H * 0.8)), ox = -W * 0.13 * s, oy = -H * 0.14 * s;
  if (sel >= 0) {   // zoom toward the chosen country
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const i of M.playable) if (M.country[i] === sel) { x0 = Math.min(x0, hx(i)); x1 = Math.max(x1, hx(i)); y0 = Math.min(y0, hy(i)); y1 = Math.max(y1, hy(i)); }
    const span = Math.max(x1 - x0, (y1 - y0) * cv.width / cv.height, 900);
    s = Math.min(cv.width / (span * 2.2), s * 2.2); ox = cv.width / 2 - (x0 + x1) / 2 * s; oy = cv.height / 2 - (y0 + y1) / 2 * s;
  }
  const hexR = M.HEX * s / Math.sqrt(3) * 1.04, cos = [], sin = [];
  for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; cos.push(Math.cos(a) * hexR); sin.push(Math.sin(a) * hexR); }
  const tone = c => c.map(v => Math.round(Math.pow(v / 255, 1.22) * 1.04 * 255));
  const paths = new Map();
  for (const i of M.playable) {
    const x = ox + hx(i) * s, y = oy + hy(i) * s; if (x < -hexR || y < -hexR || x > cv.width + hexR || y > cv.height + hexR) continue;
    const c = M.controller0[i]; let p = paths.get(c); if (!p) paths.set(c, p = new Path2D());
    p.moveTo(x + cos[0], y + sin[0]); for (let k = 1; k < 6; k++) p.lineTo(x + cos[k], y + sin[k]); p.closePath();
  }
  for (const [c, p] of paths) {
    const t = tone(M.colRGB[c]); const dim = sel >= 0 && c !== sel ? 0.5 : 1;
    ctx.fillStyle = `rgb(${t[0] * dim},${t[1] * dim},${t[2] * dim})`; ctx.fill(p);
  }
  if (sel >= 0 && paths.get(sel)) {
    ctx.save(); ctx.shadowColor = 'rgba(227,166,59,.8)'; ctx.shadowBlur = 18 * dpr; ctx.strokeStyle = 'rgba(227,166,59,.9)'; ctx.lineWidth = 1.2 * dpr; ctx.stroke(paths.get(sel)); ctx.restore();
    const t = tone(M.colRGB[sel]); ctx.fillStyle = `rgb(${t[0]},${t[1]},${t[2]})`; ctx.fill(paths.get(sel));
  }
  const L = M.countries[sel >= 0 ? sel : -1];
  if (L) {
    const cap = L.cap; const x = ox + hx(cap) * s, y = oy + hy(cap) * s;
    ctx.font = `700 ${Math.round(22 * dpr)}px "Barlow Condensed","Arial Narrow",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(2 * dpr)}px`;
    ctx.lineJoin = 'round'; ctx.lineWidth = 5 * dpr; ctx.strokeStyle = 'rgba(5,10,15,.7)'; ctx.strokeText(L.n.toUpperCase(), x, y); ctx.fillStyle = '#fff'; ctx.fillText(L.n.toUpperCase(), x, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
}

/* ---------------------------------------------------------------- boot */
let booted = false;
async function boot(hotData) {
  Snd.init(); orient(); setupRotScroll(); addEventListener('resize', orient); addEventListener('orientationchange', () => setTimeout(orient, 50));
  try {
    await loadMap(got => { $('load').textContent = `Loading the map… ${(got / 1e6).toFixed(1)} MB`; });
  } catch (e) { $('load').textContent = 'Could not load the map. Check the connection and reload.'; return; }
  try { await loadWorld(); } catch (e) { $('load').textContent = 'Could not load the world data. Check the connection and reload.'; return; }
  $('load').textContent = ''; $('ver').textContent = `Version ${VERSION}`;
  let pick = -1;
  drawStartArt(pick); addEventListener('resize', () => { if ($('start').style.display !== 'none') drawStartArt(pick); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawStartArt(pick); R.ovDirty = true; UI._stats = null; updateTop(); });
  let diff = 'normal';
  $('diff').querySelectorAll('button').forEach(b => b.onclick = () => { diff = b.dataset.d; $('diff').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  setupPicker(i => { pick = i; $('newgame').disabled = false; $('newgame').textContent = `Start as ${M.countries[i].n}`; drawStartArt(pick); });
  $('newgame').onclick = () => { if (pick >= 0) startNew(diff, M.countries[pick].a3); };
  // a republish reload hands back the game in memory
  if (hotData && hotData.raw) { try { G = deserialize(hotData.raw); afterLoad(); enterGame(); Save.init(); return; } catch (e) { } }
  Save.init().then(() => findSave());
  findSave();
}
let foundSave = null;
async function findSave() { offerSave(Save.readLocal()); offerSave(await Save.readCloud()); }   // the phone's save shows at once, a newer one from the account follows
function offerSave(best) {
  if (!best || (foundSave && foundSave.t >= best.t)) return;
  foundSave = best;
  const b = $('cont'); b.style.display = ''; b.disabled = false; b.textContent = `Continue${best.player != null && M.countries[best.player] ? ' as ' + M.countries[best.player].n : ''} · ${dateStr(best.day)}`;
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Loading…';
    try { Save.from = foundSave; G = deserialize(await unpackString(foundSave.data)); afterLoad(); enterGame(); }
    catch (e) { b.disabled = false; b.textContent = 'Save could not be read'; }
  };
}
// back to the start screen: another country, another difficulty, or on with the saved game
async function toStart() {
  setSpeed(0); UI.close(); hideCard(); Slip.clear();
  const known = SaveWatch.why; if (!G.over) { UI.notify('Saving…'); await Save.save({ cloud: false }); if (Save.owed) { UI.notify('Answer the open decision first. Then the game can be saved', 'info'); return; } }
  if (SaveWatch.why && !known) return;   // stay in the game with the warning
  if (!G.over) Save.save();   // the account follows while the start screen is open
  $('start').style.display = ''; drawStartArt(-1); foundSave = null; findSave();
}
// our country is gone: lead another one, or start over
UI.gameOver = by => {
  const P = G.player, cand = [by, ...Object.keys(G.rank || {}).map(Number).sort((a, b) => G.rank[a] - G.rank[b])].filter((c, i, l) => c >= 0 && c !== P && G.ec[c] && !M.countries[c].dyn && M.countries[c].hexes > 0 && l.indexOf(c) === i).slice(0, 3);
  UI.eventCard({ kind: 'bad', title: `The end of ${cname(P)}`, hex: M.countries[P].cap, text: `We have lost our last land. ${cname(P)} lasted until ${dateStr(G.day)}. History goes on without it, but you do not have to stop here.`,
    options: [...cand.map((c, i) => ({ label: `Lead ${cname(c)}`, effect: i === 0 && c === by ? 'The country that took our land.' : `Rank ${G.rank[c] || '–'} in the world today.`, fn: () => { Nation.lead(c); UI._pl = null; R.sel.clear(); refreshPalette(); centerOn(M.countries[c].cap, 0.6 * View.dpr); } })),
      { label: 'Start a new game', look: 1, effect: 'Back to the start screen.', fn: () => { setTimeout(toStart, 50); } }] });
};
function startNew(diff, a3) {
  newGame(a3 || 'TUR', diff);
  enterGame(true);
}
function enterGame(fresh) {
  $('start').style.display = 'none';
  if (!booted) {
    booted = true;
    initRender($('map'), $('ov'));
    resize(); addEventListener('resize', () => { resize(); });
    setupInput();
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => UI.open(b.dataset.tab));
    $('modal').addEventListener('click', e => { if (Tap.opening(e)) { e.stopPropagation(); e.preventDefault(); } }, true);
    $('modal').addEventListener('click', e => { if (e.target === $('modal') && !UI.cardOpen) UI.closeDialog(); });
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.disabled) Snd.play('tap'); }, true);
    $('pclose').onclick = () => UI.close();
    $('pbody').addEventListener('pointerdown', () => { panelTouch = true; });
    // while the panel is being scrolled (and its momentum runs) it is not redrawn, so the scroll is never cut short
    $('pbody').addEventListener('scroll', () => { UI.lastScroll = performance.now(); }, { passive: true });
    addEventListener('pointercancel', () => { setTimeout(() => { panelTouch = false; cardTouch = false; }, 900); });
    // the panel header scrolls the panel too
    { const hd = $('panel').querySelector('header'); let y0 = null;
      hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = loc(e.clientX, e.clientY)[1]; hd.setPointerCapture(e.pointerId); });
      hd.addEventListener('pointermove', e => { if (y0 == null) return; const y = loc(e.clientX, e.clientY)[1]; $('pbody').scrollTop -= y - y0; y0 = y; });
      const up = () => { y0 = null; }; hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up); } $('card').addEventListener('pointerdown', () => { cardTouch = true; }); addEventListener('pointerup', () => { setTimeout(() => { panelTouch = false; cardTouch = false; }, 600); });
    $('date').onclick = () => setSpeed(UI.paused ? (G.speed || 2) : 0);
    $('sp0').onclick = () => setSpeed(0);
    for (let i = 1; i <= 5; i++) $('sp' + i).onclick = () => setSpeed(i);
    const modes = $('modes');
    const drawModes = () => { modes.innerHTML = MODES.map((m, i) => `<button data-m="${i}" class="${View.mode === i ? 'on' : ''}">${m}</button>`).join('') + `<button data-sg="show">Signs: ${Signs.show ? 'on' : 'off'}</button><button data-sg="key">What do the signs mean?</button>`;
      modes.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { if (b.dataset.sg === 'show') { Signs.set(!Signs.show); drawModes(); } else { modes.classList.remove('show'); showKey(); } });
      modes.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { setMode(+b.dataset.m); modes.classList.remove('show'); }); };
    $('mode').onclick = () => { drawModes(); modes.classList.toggle('show'); };
    $('map').addEventListener('pointerdown', () => { modes.classList.remove('show'); $('key').classList.remove('on'); });
    $('home').onclick = () => centerOn(M.countries[G.player].cap, 0.55 * View.dpr);
    $('home').setAttribute('aria-label', 'Go to ' + cname(G.player));
    $('front').onclick = () => Front.go();
    $('find').onclick = openSearch;
    $('selt').onclick = () => setBoxSel(!UI.boxSel);
    $('selbar').querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
      const k = b.dataset.s, P = G.player;
      if (k === 'done') { setBoxSel(false); return; }
      if (k === 'none') { R.sel.clear(); hideCard(); dirtyMap = true; return; }
      let add = [];
      if (k === 'screen') add = G.units.filter(u => u.c === P && !u.sail && onScreen(u.h));
      if (k === 'idle') add = G.units.filter(u => u.c === P && !u.sail && !(u.path && u.path.length) && !u.ord && !(u.army && (G.armies.find(a => a.id === u.army) || {}).mode !== 'none'));
      for (const u of add) R.sel.add(u.id);
      UI.notify(add.length ? `${R.sel.size} brigades selected. Tap a hex to send them there.` : 'No brigades found', 'info'); dirtyMap = true; showSel();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G) Save.save(); Snd.sleep(); } else { lastT = performance.now(); dirtyMap = true; wake(); } });
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown', 'input', 'click']) addEventListener(ev, wake, { capture: true, passive: true });
    addEventListener('resize', () => { updateTop(); wake(); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // ask the phone not to clear the save
    lastT = performance.now(); wake();
    if (window.claude && window.claude.hot) { try { window.claude.hot.snapshot(() => G ? { raw: serialize() } : {}); } catch (e) { } }
  } else UI.reset();
  refreshPalette(); R.xInit = false; supplyCache = new Map();
  G.speed = G.speed || 2;
  UI.close(); R.sel.clear(); R.selHex = -1; hideCard();
  Save.savedDay = null; dirtyMap = true; rebuildIndex();
  G.armies.forEach((a, i) => { if (G.armies.findIndex(x => x.name === a.name) < i) a.name = armyName(); });   // an older save can have two armies with one name
  centerOn(M.countries[G.player].cap, 0.5 * View.dpr);
  setSpeed(0);
  if (G.over) UI.gameOver(G.owner[homeCap(G.player)]); else UI.deskBack();
  if (fresh) {
    UI.eventCard({
      title: `You lead ${cname(G.player)}`, kind: 'story',
      text: `December 2026. NATO and the EU are gone, Russia and Ukraine are still at war, and old disputes are waking up. ${G.pol[G.player].leader.t} ${G.pol[G.player].leader.n} governs a ${FAM[Pol.fam(G.player)]} government. Someone cut Europe's undersea cables and pipelines in 2025, and nobody knows who.`,
      options: Guide.mem() === 'done' ? [{ label: 'Take command', effect: 'The game starts paused. Press 2 for normal speed.', fn: () => { } }] : [{ label: 'Show me how to play', look: 1, effect: 'Seven short steps on the map. You can close them at any time.', fn: () => setTimeout(() => Guide.start(0), 250) }, { label: 'Take command', look: 1, effect: 'The game starts paused. Press 2 for normal speed. The guide is in the Game menu.', fn: () => Guide.mem('done') }], hex: M.countries[G.player].cap,
    });
    Save.save();
  } else if (!G.over && /^\d$/.test(Guide.mem() || '')) setTimeout(() => Guide.start(+Guide.mem()), 400);   // the guide was still open when the game was closed
}
function openSearch() {
  UI.dialog(`<h2>Find a place</h2><input id="q" placeholder="City, region or country" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--chip);color:var(--ink)" autocomplete="off"><div id="found" style="margin-top:8px"></div>`, box => {
    const q = box.querySelector('#q'), res = box.querySelector('#found');
    const items = [];
    for (const p of M.places) items.push({ n: p.n, sub: cname(M.country[p.i]), h: p.i, w: p.p });
    M.regions.forEach((r, i) => { let h = -1; for (const j of M.playable) if (M.region[j] === i) { h = j; break; } if (h >= 0) items.push({ n: r.n, sub: 'Region · ' + cname(r.c), h, w: 5e5 }); });
    M.countries.forEach((c, i) => items.push({ n: c.n, sub: 'Country', h: c.cap, w: 1e9 }));
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    const run = () => {
      const s = norm(q.value.trim()); if (!s) { res.innerHTML = ''; return; }
      const hits = items.filter(it => norm(it.n).includes(s)).sort((a, b) => (norm(a.n).startsWith(s) ? 0 : 1) - (norm(b.n).startsWith(s) ? 0 : 1) || b.w - a.w).slice(0, 8);
      res.innerHTML = hits.map((it, k) => `<button class="opt" data-k="${k}"><b>${esc(it.n)}</b><span>${esc(it.sub)}</span></button>`).join('') || '<div class="muted">No match</div>';
      res.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const it = hits[+b.dataset.k]; UI.closeDialog(); centerOn(it.h, Math.max(View.s, 0.9 * View.dpr)); R.selHex = it.h; dirtyMap = true; showHex(it.h); });
    };
    q.oninput = run; setTimeout(() => q.focus(), 50);
  });
}
let bootStarted = false;
function bootOnce(d) { if (bootStarted) return; bootStarted = true; boot(d || {}); }
(function () {
  const h = window.claude && window.claude.hot;
  if (h && h.ready) { try { h.ready(d => bootOnce(d)); } catch (e) { } setTimeout(() => bootOnce(h.data), 2500); return; }
  bootOnce(h && h.data);
})();
