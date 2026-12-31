/* Europe 2026 — results on the screen: the slip under the reading line, the numbers around every tap, forecasts of sliders, reports, the Journal.
   The numbers and their names: res.js. Loaded after the other screen files. */
'use strict';

const CLOCK = svgI('<circle cx="10" cy="10" r="7"/><path d="M10 6v4.3l2.8 1.7"/>', 1.6);
// good, bad, a price or a choice: the shape says it first, the colour second
const MARK = {
  1: '<svg class="mk" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.6" fill="#f3f1ec"/><path d="M6 10.4l2.8 2.8 5.2-5.8" fill="none" stroke="#2b2d2f" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '-1': '<svg class="mk" viewBox="0 0 20 20"><path d="M10 2.4l8.2 14.8H1.8z" fill="none" stroke="#f3f1ec" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 7.6v4.6M10 14.6v.2" stroke="#f3f1ec" stroke-width="2.1" stroke-linecap="round"/></svg>',
  0: '<svg class="mk" viewBox="0 0 20 20"><path d="M5 10h10" stroke="#c8c7c2" stroke-width="2.2" stroke-linecap="round"/></svg>',
};
const PAGESIGN = { military: 'army', economy: 'econ', society: 'poli', diplomacy: 'dipl' };

const Slip = {
  open: null, folded: [], waiting: [], timer: 0, held: false, live: null, told: null,
  MS: 5000, ROW: 1000, OWN: 3000, FAST: 3000,   // how long a slip stays, more for each row, how long a report waits behind our own result, and how long everything stays at speeds 4 and 5, in a war at speed 3 too
  fast() { return (UI.paused ? UI.resumeTo || PeaceUI.resume : G.speed) >= (UI.tight() ? 3 : 4); },   // a card has stopped the clock: the speed that comes back after it
  row(x, i, small) {
    if (x.same) return `<div class="rr same" data-i="${i}">${MARK[0]}<span class="rn">${esc(Res.name(x))}</span><span class="rv"><i>${esc(Res.words(x)[1])}</i></span></div>`;
    const [a, b] = Res.words(x), g = Res.side(x), t = typeof x.to !== 'number', full = Res.name(x), name = full.length * 6.5 + (a ? a.length + 3 : 0) * 7.5 + b.length * 9.5 > (small ? 330 : 208) ? Res.short(x) || full : full;   // a long name loses its first words, not the country
    return `<div class="rr s${g < 0 ? 'b' : g > 0 ? 'g' : 'n'}${t ? ' tx' : ''}" data-i="${i}">${MARK[g]}<span class="rn">${esc(name)}</span><span class="rv">${a === '' || a == null ? '' : `<i>${esc(a)}</i><u>to</u>`}<b>${esc(b ?? '')}</b></span></div>`;
  },
  icon(x) { if (SG[x.ic]) return svgI(`<path d="${SG[x.ic]}"/>`, 1.6); if (ICON[x.ic]) return ICON[x.ic]; const g = x.go && x.go[0] || (x.main && num(x.main).go[0]) || 'events'; return PAGESIGN[g] ? sign(PAGESIGN[g]) : ICON.k_goal; },
  // at most three numbers now, four with what comes later
  html(x, word, undo) {
    const later = (x.w || []).filter(s => s.l && s.l.length), now = later.length ? 3 : 4, rest = x.l.length - now + (x.more || 0); let left = x.full ? 99 : Math.max(later.length ? 1 : 0, (word ? 5 : 4) - Math.min(now, x.l.length));   // full: a fixed list, see Slide.ROWS
    return `<div class="rh">${this.icon(x)}<b>${esc(x.t)}</b>${word ? `<em>${word}</em>` : ''}${undo ? this.UNDO : ''}</div>` + x.l.slice(0, now).map((r, i) => this.row(r, i)).join('') + (rest > 0 ? `<div class="rm">and ${rest} more</div>` : '')
      + (x.w || []).map((s, j) => { if (s.l && s.l.length && left <= 0) return ''; const l = (s.l || []).slice(0, left); left -= l.length; return `<div class="rt">${CLOCK}<span>${esc(s.t)}</span></div>` + l.map((r, i) => this.row(r, `${j}.${i}`)).join(''); }).join('')
      + (x.note ? `<div class="rx">${esc(x.note)}</div>` : '') + this.fw(x);
  },
  // the way on: x.fw = [place, words], see Go in ui14.js. A tap on the slip that is not on a number goes there
  fw: x => (x.fw ? `<div class="fw"><b>${esc(x.fw[1])}</b>${OPENS}</div>` : ''),
  UNDO: '<span class="ud" role="button">Undo</span>', BACK: 10000,   // marches and orders to armies can be taken back for ten seconds
  line(x, undo) {
    if (x.week) { const n = String((x.l[0] || {}).to).match(/\d+/g) || [0, 0], none = !+n[0] && !+n[1]; return `<div class="rh">${MARK[Res.side(x.l[0] || { k: 't' })]}<b>This week</b><span class="rv"><b>${none ? 'no land moved' : `${n[0]} hex${+n[0] === 1 ? '' : 'es'} won, ${n[1]} lost`}</b></span></div>`; }
    const r = x.l[0] || (x.w || []).flatMap(s => s.l || []).find(y => !y.same); const [a, b] = r ? Res.words(r) : ['', '']; return `<div class="rh">${r ? MARK[Res.side(r)] : this.icon(x)}<b>${esc(x.t)}</b>${undo ? this.UNDO : r ? `<span class="rv"><u>${esc(Res.name(r).replace(/ (a year|there|with .*)$|, .*$/, ''))}</u><b>${esc(b ?? '')}</b></span>` : ''}</div>`; },
  // a slip opens on top, the one before folds to one line. More than two folded ones: the oldest is in the Journal only
  show(x, o = {}) {
    if (this.live) this.drop(this.live, true); UI.foldToast();
    const el = document.createElement('div'), rows = x.l.length + (x.w || []).reduce((n, s) => n + 1 + (s.l || []).length, 0), s = { x, el, ms: o.ms || this.MS + this.ROW * Math.min(5, rows), t: performance.now(), own: !!o.own, key: o.key, act: o.act, undo: o.undo }; if (this.fast()) s.ms = this.FAST; if (s.undo) { s.brief = this.fast(); s.ms = Math.max(s.ms, this.BACK); } s.left = s.ms;   // brief: it folds to its line with Undo after three seconds
    el.className = 'rs rc'; el.innerHTML = this.html(x, o.word, s.undo) + '<div class="rb"></div>'; this.hands(s);
    if (o.over && this.open === o.over) { o.over.el.replaceWith(el); el.classList.add('still'); } else { this.fold(); $('res').prepend(el); }
    this.open = s; const r = x.l.find(y => Res.side(y)) || (x.w || []).flatMap(w => w.l || []).find(y => Res.side(y)), g = x.bad ? -1 : r ? Res.side(r) : 0; if (!o.quiet && g) Snd.play(g > 0 ? 'good' : 'bad');
    this.lit(); resRoom(); this.run(); return s;
  },
  fold() {
    const s = this.open; if (!s) return; this.open = null; s.el.className = 'rs rc fold'; s.el.innerHTML = this.line(s.x, s.undo); s.left = Math.min(s.left, s.undo ? this.BACK : 6000); this.folded.unshift(s);
    this.trim();
  },
  // nothing of them stands lower than the keys at the left: first the oldest lines go, then the last numbers of the open slip ("3 more"). While a slider moves its forecast has the room of the page
  room() {
    const k = $('selt'), box = $('res'); if (!k || !k.offsetTop || this.live || !box.firstChild) return; const over = () => box.offsetTop + box.offsetHeight > k.offsetTop - 6;
    while (over()) {
      const old = [...this.folded].reverse().find(s => !s.undo) || (this.folded.length > 1 && this.folded[this.folded.length - 1]); if (old) { this.folded = this.folded.filter(s => s !== old); old.el.remove(); this.dot(true); continue; }
      const s = this.open; if (!s) return; const el = s.el, l = [...el.children].filter(e => e.matches('.rr,.rt,.rx,.rm')), e = l.pop(); if (!e || (e.matches('.rr') && l.filter(x => x.matches('.rr')).length < 1)) return;
      const n = e.matches('.rr') ? 1 : e.matches('.rm') ? +(/\d+/.exec(e.textContent) || [0])[0] : 0; e.remove(); if (!n) continue; s.cut = (s.cut || 0) + n; let m = el.querySelector('.mo'); if (!m) { m = document.createElement('em'); m.className = 'mo'; const u = el.querySelector('.ud'), h = el.querySelector('.rh'); u ? h.insertBefore(m, u) : h.append(m); } m.textContent = `${s.cut} more`;
    }
  },
  trim() { const war = UI.tight(), n = war ? 1 : 2; if (war) $('toasts').querySelectorAll('.fold').forEach(t => t.remove()); while (this.folded.length > n) { this.drop([...this.folded].reverse().find(s => !s.undo) || this.folded[n], true); this.dot(true); } resRoom(); },   // a line with Undo stays
  /* The weekly report of our wars is one folded line, five seconds long at every speed. A tap opens it. By itself it opens only when something big
     happened: a city, three hexes, a new enemy, five points of a will. Without a city only when men were lost, and not two weeks in a row. And never while an order is drawn or a card of a hex or of brigades is open */
  big: new WeakSet(), last: null,
  week(x) {
    const P = G.player, foes = new Set(enemiesOf(P)), city = new Set(M.playable.filter(h => M.terrain[h] === 5 && G.ctrl[h] === P)), w = this.last && this.last.g === G ? this.last : null, other = (a, b) => [...a].some(y => !b.has(y)), fell = x.city || (w && (other(city, w.city) || other(w.city, city))); this.last = { g: G, foes, city, up: w && w.up };
    if ((fell || (x.men && G.day - ((w && w.up) ?? -99) >= 10)) && (x.big || (String((x.l[0] || {}).to).match(/\d+/g) || []).some(n => +n >= hexesOf(3)) || (!x.calm && x.l.some(r => /will/i.test(r.n || '') && Math.abs(r.to - r.from) >= 5)) || (w && other(foes, w.foes)) || fell)) { this.last.up = G.day; this.big.add(x); this.waiting.push(x); this.next(); this.run(); }
    else this.flat(x);
  },
  flat(x) { const el = document.createElement('div'), ms = this.fast() ? this.FAST : this.MS, s = { x, el, ms, left: ms, t: performance.now() }; el.className = 'rs rc fold'; el.innerHTML = this.line(x); this.hands(s); if (this.open) this.open.el.after(el); else $('res').prepend(el); this.folded.unshift(s); this.trim(); resRoom(); this.run(); },
  drop(s, now) {
    if (this.open === s) this.open = null; if (this.live === s) this.live = null; this.folded = this.folded.filter(y => y !== s); if (this.told && this.told.s === s) this.told = null;
    if (now) s.el.remove(); else { s.el.classList.add('out'); setTimeout(() => { s.el.remove(); resRoom(); }, 220); } this.lit(); resRoom(); if (Slide.draft && s.key !== 'live') setTimeout(() => Slide.keep(), 0);
  },
  // the time of a slip stands still while a finger is on it or a decision is open
  run() {
    if (this.timer) return; let t = performance.now();
    this.timer = setInterval(() => {
      const n = performance.now(), dt = Math.min(1000, n - t); t = n; if (this.held || UI.cardOpen) return; this.room();
      if (this.open && this.open.brief && this.open.ms - this.open.left >= this.FAST) this.fold();
      for (const s of [this.open, ...this.folded].filter(Boolean)) { s.left -= dt; if (s.left <= 0) this.drop(s); else if (s === this.open) { const b = s.el.querySelector('.rb'); if (b) b.style.transform = `scaleX(${(s.left / s.ms).toFixed(3)})`; } }
      this.next(); UI.pump(); if (!this.open && !this.folded.length && !this.waiting.length) { clearInterval(this.timer); this.timer = 0; }
    }, 100);
  },
  // a report of work that is finished: behind the results of our own taps
  report(x) {
    this.told = x.h != null ? { d: G.day, h: x.h, t: x.t } : this.told; if (x.h != null) { const same = m => m[2] === x.h && this.tells(x.t, m[2], UI.isBig(m)); for (const t of [...$('toasts').children]) if (t._d && same(t._d)) t.remove(); UI.held = UI.held.filter(m => !same(m)); }   // the slip says it better than the message
    if (WarEnd.on() || (WarEnd.day === G.day && /^Peace with/.test(x.t))) return this.dot(true);   // the card at the end of a war says it
    if (x.week) return this.week(x);
    this.waiting.push(x); if (this.waiting.length > (UI.tight() ? 2 : 4)) { this.waiting.shift(); this.dot(true); } this.next(); this.run();
  },
  next() {
    if (!this.waiting.length || UI.cardOpen || (this.live && !this.live.rest) || this.held || UI.drawing() || (UI.tight() && UI.toast())) return; const s = this.open;
    if (s && performance.now() - s.t < (s.undo ? this.BACK : s.own ? this.OWN : 1200)) return;
    const x = this.waiting.shift(); if (x.week && UI.handsOn()) this.flat(x); else this.show(x, x.week ? { ms: this.MS } : {});
  },
  says(hex, big) { return hex >= 0 && this.told && this.told.d === G.day && this.told.h === hex && this.tells(this.told.t, hex, big); },
  tells: (t, hex, big) => !big || /^Attack on .*: won$/.test(t) && t.includes(hexName(hex)),   // a city that fell needs a report that says so
  // a tap goes to the place where the number lives, a swipe to the left puts the slip away
  hands(s) {
    const el = s.el; let p = null;
    el.addEventListener('pointerdown', e => { p = loc(e.clientX, e.clientY); this.held = true; try { el.setPointerCapture(e.pointerId); } catch (_) { } });
    el.addEventListener('pointermove', e => { if (!p) return; const dx = Math.min(0, loc(e.clientX, e.clientY)[0] - p[0]); el.style.transform = dx < -6 ? `translateX(${dx}px)` : ''; });
    const end = e => { this.held = false; if (!p) return; const dx = loc(e.clientX, e.clientY)[0] - p[0]; p = null; if (dx < -40) { s.gone = true; el.style.transform = 'translateX(-110%)'; this.drop(s); } else el.style.transform = ''; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { this.held = false; p = null; el.style.transform = ''; });
    el.onclick = e => { if (s.gone || UI.cardOpen) return; const u = s.undo && el.querySelector('.ud'), r = u && u.getBoundingClientRect(); if (r && e.clientX > r.left - 13 && e.clientX < r.right + 13 && e.clientY > r.top - 13 && e.clientY < r.bottom + 13) { this.drop(s, true); const no = s.undo(); if (!no) G.res.done = G.res.done.filter(y => y !== s.x); UI.say(no || `Taken back: ${s.x.t}`, 'info', -1); return; } if (s.x.week && el.classList.contains('fold')) { this.drop(s, true); this.show(s.x, { quiet: true }); return; } const at = document.elementsFromPoint(e.clientX, e.clientY).find(q => q.dataset && q.dataset.i != null && el.contains(q)); this.go(s.x, at ? at.dataset.i : null); this.drop(s); };
  },
  pick(x, i) { if (i != null) { const [a, b] = String(i).split('.'); return b == null ? x.l[+a] : x.w[+a].l[+b]; } return x.l.find(y => y.k === x.main) || x.l[0]; },
  go(x, i) {
    const y = this.pick(x, i), k = y ? y.k.split(':') : [''], page = y && y.k !== 't' && num(y.k).go;
    if (k[0] === 'rel' && k[1] != null) return this.country(+k[1]);
    if (x.c != null && G.ec[x.c] && (!y || ['net', 'agents', 'free', 'infl2', 'party', 't'].includes(k[0]))) return this.country(x.c, { net: 'Spies', agents: 'Spies', free: 'Spies', party: 'Politics' }[k[0]] || x.tab);
    if (y && y.r != null) { ACT.goRegion({ r: y.r }); UI.closeDialog(); return; }
    if (x.h != null && (!y || !page || ['unrest', 'out', 'integ', 'cul', 'def', 't'].includes(k[0]))) return this.hex(x.h);
    this.page(...(page && y ? page : x.go || ['events', 'Results']));
  },
  hex(h) { UI.closeDialog(); UI.close(); R.sel.clear(); centerOn(h, Math.max(View.s, 1.2 * View.dpr)); R.selHex = h; dirtyMap = true; showHex(h); },
  country(c, tab) { UI.close(); if (tab) UI.cdTab = tab; countryDialog(c); $('mbox').scrollTop = 0; },
  page(tab, sec) {
    UI.closeDialog(); hideCard(); if (UI.tab !== tab) UI.open(tab, sec); else { UI.page = UI.pageOf(tab, sec); UI.render(); } const b = $('pbody'), h = [...b.querySelectorAll('h3')].find(q => q.textContent.trim().startsWith(sec) && sec); b.scrollTop = 0; if (!h) return;
    b.scrollTop = h.offsetTop - b.offsetTop - 4; const n = h.nextElementSibling; if (n) { n.classList.add('gp'); setTimeout(() => n.classList.remove('gp'), 4400); }
  },
  // the same number in the reading line is lit as long as the slip is open
  lit() { const s = this.open || this.live, l = s ? [...s.x.l, ...(s === this.live ? (s.x.w[0] || { l: [] }).l : [])].filter(y => !y.same).map(y => y.k) : []; for (const [k, q] of [['stab', 'stab'], ['budget', 'money'], ['men', 'men'], ['brigades', 'brig']]) { const e = $('stats').querySelector('.' + q); if (e) e.classList.toggle('lit', l.includes(k)); } },
  dot(on) { const b = document.querySelector('#tabs [data-tab=events]'); if (b) b.classList.toggle('dot', on && UI.tab !== 'events'); },
  clear() { for (const s of [this.open, this.live, ...this.folded]) if (s) s.el.remove(); this.open = this.live = this.told = null; this.folded = []; this.waiting = []; this.held = false; this.dot(false); resRoom(); },
};

/* ---------------------------------------------------------------- the numbers around a tap */
const nextMonth = (n = 1) => monthOn(n);
const T = (n, from, to, g = 0) => ({ k: 't', n, from, to: String(to), g });
const by = (t, ...l) => ({ t, l: l.flat().filter(Boolean) });
const Act = {
  on: null,
  // the numbers before the first tap, moved by what happened by itself between the last tap and this one: what is left belongs to the taps
  moved(v, was, now) {
    if (typeof v === 'number') return typeof was === 'number' && typeof now === 'number' ? v + now - was : v; if (!v || !was || !now) return v;
    if (typeof v !== 'object') return was === now ? v : now; if (Array.isArray(v)) return v.map((x, i) => this.moved(x, was[i], now[i])); return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.moved(x, was[k], now[k])]));
  },
  // One action of the player: numbers before, the action, numbers after, all in the same moment, so the whole difference belongs to it.
  // S: { t: title, key: the same action again within 3 s changes the open slip, at: place for Res.snap, main: the number it is about,
  //   l: () => more rows, w: () => what comes later, note: sentence or () => sentence, h, c, tab, ic, go, keep: messages of the rules are shown too }
  run(S, fn) {
    if (this.on || !G || !G.res) return fn(); wholeDay();
    const g = G, P = G.player, o = Slip.open && Slip.open.act && S.key && Slip.open.key === S.key && performance.now() - Slip.open.t < 3000 ? Slip.open : null;
    const a = Res.snap(S.at), A = o ? { ...o.act, n: o.act.n + 1, snap: this.moved(o.act.snap, o.act.last, a) } : { snap: a, seq: G.opSeq || 1, n: 1, out: 0 }, on = this.on = { done: [], said: [], late: [] }; A.next = Econ.nextGdp(P); let r;
    try { r = fn(); if (G === g && G.so) Soc.limits(); if (S.undo && S.undo.after) S.undo.after(); } finally { this.on = null; }
    if (G !== g || G.player !== P) return r;
    for (const f of on.late) f();   // reports of older work that this tap ended: a row of their own in the Journal, the slip has only what the tap changes
    if (S.keep) for (const m of on.said) UI.notify(...m);
    const x = this.sum(S, A, on, r); if (!x) return r;
    if (S.bad || on.said.some(m => S.rep && m[1] === 'bad')) x.bad = true; if (S.rep) { Res.store(x, true); return r; }
    if (o) G.res.done = G.res.done.filter(y => y !== o.x); Res.store(x);
    // the card at the end of a war says more than the slip
    if (WarEnd.on() || (this.asked && !S.undo)) Slip.dot(true); else Slip.show(x, { own: true, key: S.key, act: A, over: o, undo: S.undo && S.undo.after ? S.undo.with(o && o.undo) : (o && o.undo) || S.undo }); if (this.asked && S.undo) Slip.fold(); updateTop(); return r;
  },
  sum(S, A, on, r) {
    const a = A.snap, b = A.last = Res.snap(S.at), P = G.player, val = f => (typeof f === 'function' ? f(r, A.n, a, b) : f), own = [...(val(S.l) || []), ...on.done.flatMap(d => d.l)].filter(Boolean);
    let l = [...own, ...Res.diff(a, b).filter(x => !(x.k === 'out' && x.r != null) && !own.some(y => y.k === x.k && x.k !== 't'))]; const main = val(S.main) || (on.done[0] || {}).main; l = Res.sort(l, main);
    if (main && l[0] && l[0].k === main && !Res.shows(l[0])) l.shift();
    let w = [...(val(S.w) || []), ...on.done.flatMap(d => d.w || [])].filter(Boolean);
    for (const o of (G.ops || []).filter(o => o.id >= A.seq && o.c === P && OPWHEN[o.k])) { w.push(by(`${OPWHEN[o.k]} ${dateStr(o.e)}`, opRows(o))); opOpen(o); }
    // Output is counted on the next 1st: what it will be then with the tap, less what it would be without it. base: what the taps of this month bring together
    const month = [G.seed0, P, dateStr(G.day).slice(-8)].join(), y = Econ.nextGdp(P) - A.next, g = G.ec[P].gdp; if (!this.base || this.base.k !== month) this.base = { k: month, v: 0 }; this.base.v += y; A.out += y;
    if (Math.abs(A.out) > g * 5e-4 && !l.some(x => x.k === 'out') && !w.some(s => (s.l || []).some(x => x.k === 'out' || x.k === 'gdp'))) { const i = w.findIndex(s => /^over on/.test(s.t)); w.splice(i < 0 ? w.length : i, 0, by(`by ${dateStr(nextMonth())}, about`, { k: 'gdp', from: g + this.base.v - A.out, to: g + this.base.v })); }   // the loss first, then the day on which it is over
    w = w.filter(s => { const n = (s.l || []).length; s.l = (s.l || []).filter(x => Res.shows(x)); return s.l.length || !n; });   // a date without rows may stand alone, a heading over nothing not
    const said = [...on.said.map(m => m[0]), ...(r && r.t ? [r.t] : [])].filter(Boolean); let note = val(S.note) || on.done.map(d => d.note).filter(Boolean).join(' ');
    if (S.tell && !note) note = said.map(s => s.replace(/\.?$/, '.')).join(' ') || null;
    if (!l.length && !w.length && !note) { if (!said.length && S.none == null) return null; note = (said.length ? '' : S.none) + [...new Set(said)].map(s => s.replace(/\.?$/, '.')).join(' '); }
    return { d: G.day, t: val(S.t), main, l, w: w.length ? w : null, note: note || null, h: val(S.h), c: S.c, tab: S.tab, ic: S.ic, go: S.go, fw: val(S.fw) || (on.done[0] || {}).fw };
  },
  // a button of a page
  tap(name, d, el) {
    if (ASK[name] && !(d && d.sure) && Cards.show(ASK[name], d || {}, x => this.tap(name, { ...x, sure: 1 }, el))) return;   // it asks first (ui15.js)
    const S = DO[name] && DO[name](d, el); return S ? this.run(S, () => ACT[name](d, el)) : ACT[name](d, el);
  },
};

/* A tap on a plan, a programme or a law can be taken back while its slip is there. What the tap added goes, what it dropped comes back, and stability,
   groups and relations get back exactly what it cost. What the days between have done stays */
function takeBack() {
  const P = G.player, rows = ['rel', 'base'], look = () => ({ stab: [G.so[P].stab], grp: [...G.so[P].grp], mod: [...(G.so[P].grpMod || [])], rel: M.countries.map((_, k) => G.dip.rel[P * 128 + k]), base: M.countries.map((_, k) => G.dip.base[P * 128 + k]), next: [Econ.nextGdp(P)], debt: [G.ec[P].debt], plans: [...G.ec[P].plans], progs: [...G.ec[P].progs], run: [...G.res.run], ops: [...G.ops] });
  const a = look(), more = (x, y) => x.filter(z => !y.includes(z)); let b = null;
  const undo = () => {
    const e = G.ec[P], so = G.so[P], add = k => more(b[k], a[k]), gone = k => more(a[k], b[k]), d = (k, i) => (b[k][i] || 0) - (a[k][i] || 0), cut = (v, lo = -100) => Math.max(lo, Math.min(100, v));
    if (add('ops').some(o => !G.ops.includes(o))) return 'Too late: it is decided already';
    const plans = more(e.plans, add('plans')), old = gone('plans').filter(p => !plans.some(q => q.t === p.t)); if (plans.length + old.length > PlanCost.most()) return 'Not taken back: other plans have taken the places';
    e.plans = [...plans, ...old]; e.progs = more(e.progs, add('progs')); G.ops = more(G.ops, add('ops')); const run = more(G.res.run, add('run')); G.res.run = [...run, ...gone('run').filter(x => !run.some(y => y.key === x.key))];
    e.debt -= d('debt', 0); so.stab = cut(so.stab - d('stab', 0), 0); so.grp = so.grp.map((v, i) => cut(v - d('grp', i))); if (so.grpMod) for (let i = 0; i < 8; i++) if (d('mod', i)) so.grpMod[i] = (so.grpMod[i] || 0) - d('mod', i);
    for (const k of rows) M.countries.forEach((_, i) => { const v = d(k, i); if (v) G.dip[k][P * 128 + i] = G.dip[k][i * 128 + P] = cut(G.dip[k][P * 128 + i] - v); });
    if (Act.base) Act.base.v -= d('next', 0); Soc.limits(); UI.opsChanged = true; UI.render(); updateTop(); return '';
  };
  undo.after = () => { b = look(); };
  // nothing happened: nothing to take back. was: the same button was pressed just before, on the same slip: both go together
  undo.with = was => { const same = ['plans', 'progs', 'ops'].every(k => !more(b[k], a[k]).length && !more(a[k], b[k]).length); if (same) return was; return was ? () => undo() || was() : undo; };
  return undo;
}

/* ---------------------------------------------------------------- work that takes time: its date, and what it will bring */
const OPWHEN = { envoy: 'answer on', askJoin: 'answer on', askvote: 'answer on', peace: 'answer on', sanc: 'in force on', law: 'vote on', refer: 'vote on', vote2: 'vote on', union: 'vote on', merc: 'arrives on', volunteers: 'arrive on', proj: 'ready on', spy: 'result on', finvest: 'done on', breakaway: 'they act on', regime: 'decided on', local: 'done on' };
const PNAME = { fort: 'Fort', port: 'Port', mine: 'Mine', univ: 'University', fac: 'Factory' };
const projRows = (p, h, g) => Econ.whatIf(G.player, { proj: p, h, g }).rows;   // what a project brings in its hex
function opRows(o) {
  const P = G.player, likely = a => T('Their answer', '', a.ok ? 'likely yes' : 'likely no', a.ok ? 1 : -1);
  switch (o.k) {
    case 'envoy': return [likely(Pol.wouldAccept(P, o.t, o.deal))];
    case 'law': { const m = Soc.lawMen(P, o.to), s = G.so[P].stab; return [{ k: 'men', from: G.cs[P].mp, to: Math.max(0, G.cs[P].mp + m.now) }, { k: 'stab', from: s, to: s - Soc.lawPrice(P, o.to) }].filter(x => Res.shows(x)); }
    case 'merc': { const n = G.units.filter(u => u.c === P).length, k = Ops.mine(x => x.k === 'merc').length; return [{ k: 'brigades', from: n, to: n + k }]; }
    case 'spy': return o.a === 'probe' ? [] : [T('Chance', '', pct(o.ch), o.ch >= 0.5 ? 1 : 0), T('Risk to be caught', '', pct(o.risk), o.risk >= 0.3 ? -1 : 0)];
    case 'peace': { if (!o.spec) return []; const d = Peace.build(P, o.t, o.spec), r = Peace.evaluate(d), n = ownHexes(P).length; let to = n; for (const [h, c] of d.land) to += (c === P) - (G.owner[h] === P); return [likely(r), { k: 'hexes', from: n, to }].filter(x => Res.shows(x)); }
    case 'proj': return projRows(o.p, o.h, o.g);
    case 'finvest': { const i = Pol.influence(P, o.t); return [{ k: 'infl2', from: i, to: Math.min(100, i + Stake.gain(P, o.t)) }]; }
    case 'regime': return [T('Chance', '', pct(o.ch), o.ch >= 0.5 ? 1 : 0)];
    case 'local': return Local.whatIf(P, o.lk, 'region', o.a).rows;
    default: return [];
  }
}
// work with a number at its end gets a report (Res.close, below)
function opOpen(o) {
  if (o.k !== 'proj' || o.p === 'fac' || Res.find(`proj:${o.p}:${o.h}`)) return; const w = projRows(o.p, o.h, o.g)[0], n = typeof w.to === 'number', t = `${PNAME[o.p]} ${atPlace(o.h)}`;
  Res.open(`proj:${o.p}:${o.h}`, t, { main: n ? w.k : null, from: n ? w.from : null, exp: n ? w.to : null, until: o.e, h: o.h, cost: Econ.projectCost(o.c, o.p), end: t + ' is ready', st: w.k === 'research' ? Slow.round(Slow.state(o.c)) : w.k === 'out' ? Slow.round(Econ.outParts([o.h], o.c)) : null });
}
// other work of ours that ends: its numbers before and after, and the sentence of the rules
const REPORTS = {
  law: o => ({ t: `Vote on: ${LAWS[o.to].n}`, main: 't:law', go: ['society', 'Conscription'] }),
  merc: () => ({ t: 'The mercenaries are here', main: 'brigades', go: ['military', 'Forces'] }),
  local: o => ({ t: `${LOCAL[o.lk].n}: ${M.regions[o.a].n}`, at: { r: o.a }, main: 'unrest', h: Local.hexes(o.c, 'region', o.a)[0] }),
  askJoin: o => ({ t: `Answer of ${(G.dip.blocs.find(b => b.id === o.b) || { name: 'the bloc' }).name}`, go: ['diplomacy', 'Blocs'] }),
  volunteers: o => ({ t: `Volunteers in ${cname(o.t)}` }),
};
{
  // a finished fort, port, mine or university: the numbers directly before and after
  const rs = Ops.resolve; Ops.resolve = function (o) {
    if (o.c === G.player && G.res && REPORTS[o.k]) { const S = REPORTS[o.k](o); return Act.run(Object.assign({ rep: 1, tell: 1, c: o.t !== G.player ? o.t : null }, S), () => rs.call(this, o)); }
    if (o.k !== 'proj' || o.c !== G.player || !G.res) return rs.call(this, o);
    // a factory: its goods count from the next 1st on
    if (o.p === 'fac') { const n = o.g ? Works.name(o.g) : PNAME.fac, mine = G.owner[o.h] === o.c, r = rs.call(this, o); Res.done(`${n} ${atPlace(o.h)} ${mine ? 'is ready' : 'stopped'}`, null, null, 't:fac', { h: o.h, bad: !mine, go: ['economy', 'Factories'], l: mine ? [T('It brings about', '', `+${money(Math.max(0, Works.gain(o.c, o.g || Works.best(o.c, o.h)[0].g)))} a year`, 1)] : [], note: mine ? '' : 'We lost the land, and the money is gone.' }); return r; }
    const key = `proj:${o.p}:${o.h}`, now = () => { const e = G.ec[o.c]; return { out: Res.out([o.h]), research: Learn.rate(o.c), def: G.fort[o.h] ? PROJECTS.fort.def : 1, rel: 0 }; }, a = now(); if (!Res.find(key)) opOpen(o);   // an old save: work that began before there were results
    const r = rs.call(this, o), b = now(), x = Res.find(key);
    if (G.owner[o.h] !== o.c) { Slow.done(key, { t: (x ? x.t : PNAME[o.p]) + ' stopped', note: `We lost the land.${x && x.cost ? ` The ${money(x.cost)} are gone.` : ''}`, bad: true }); return r; }
    if (x && x.main) x.part = b[x.main] - a[x.main];   // in one moment: all of it is ours. What else moved the number since the start is named
    Slow.close(key, { to: x && x.main ? b[x.main] : null, why: x && x.st ? (x.main === 'out' ? Econ.outWhy([o.h], o.c, x.st) : Slow.whyOf(o.c, x.main, x.st)) : null, l: [o.p === 'port' ? T('Brigades can sail', 'no', 'yes', 1) : null, o.p === 'univ' ? { k: 'out', from: a.out, to: b.out } : null].filter(Boolean), last: o.wait ? `The enemy held the land for ${daysTxt(o.wait)}, the work stood still.` : '' }); return r;
  };
}

/* ---------------------------------------------------------------- what every button does, for its slip */
const claim = d => G.dip.claims.find(x => x.id === +d.id), army = d => G.armies.find(x => x.id === +d.id), orders = a => (a.mode === 'front' ? (a.pz != null ? 'at the border' : (a.zone ? 'part of front' : 'front')) : a.mode === 'reserve' ? 'in reserve' : a.push ? 'push to a line' : a.mode === 'offensive' ? 'offensive' : 'none');
const inArmy = a => G.units.filter(u => u.army === a.id).length;
// the day the last n brigades in the queue are ready, or null when somebody has to wait for a place first
function trainedOn(n) {
  const P = G.player, sp = trainSpeed(P), free = Array(trainingSlots(P)).fill(0); let last = 0;
  for (const q of G.cs[P].queue) { if (q.r) continue; const i = free.indexOf(Math.min(...free)); free[i] += q.left / sp; last = free[i]; } return G.day + Math.ceil(last);
}
// the armies that lose brigades when the selected ones leave: [army, how many, of how many]
const fromArmies = us => { const n = new Map(); for (const u of us) { const a = u.army && G.armies.find(x => x.id === u.army); if (a) n.set(a, (n.get(a) || 0) + 1); } return [...n].map(([a, k]) => [a, k, inArmy(a)]); };
const ASK = {};   // the cards of the pages: ui15.js
const claimW = cl => [cl && Pol.claimWhen(cl) ? by(Pol.claimWhen(cl).text, T('Step', cl.step + 1, cl.step === 4 ? 'reason for war' : `${cl.step + 2} of 5`)) : null];
const DO = {
  train: d => ({ t: (r, n) => (n > 1 ? `${n} × ` : '') + `${TYPES[d.t].n} ordered`, key: 'train' + d.t, main: 'men', go: ['military', 'Training'], w: (r, n) => { const b = G.units.filter(u => u.c === G.player).length, q = G.cs[G.player].queue.length; return [by(`ready on ${dateStr(trainedOn())}`, { k: 'brigades', from: b, to: b + q })]; } }),
  untrain: () => ({ t: 'Training cancelled', key: 'untrain', main: 'men', go: ['military', 'Training'] }),
  trainCap: () => trainSpec(M.countries[G.player].cap),
  armyNew: () => { const from = fromArmies(selUnits()).map(([a, k, n]) => T(`From the ${a.name}`, '', `${k} of ${n}`, -1)); return { undo: undoOf(selUnits(), null, 'new'), t: () => `${G.armies[G.armies.length - 1].name} formed`, main: 'armies', go: ['military', 'Armies'], l: () => { const a = G.armies[G.armies.length - 1]; return [T('Brigades in it', '', inArmy(a), 1), ...from, a.gen && T('General', '', a.gen.n), a.gen && T('Strength', '', a.gen.t)]; }, note: 'Give it a front or an offensive.' }; },
  armyStop: d => { const a = army(d), was = orders(a); return { t: `${a.name}: no orders`, key: 'army' + d.id, undo: undoOf(armyUnits(a), a), go: ['military', 'Armies'], l: () => [T('Orders', was, orders(a))], note: `${inArmy(a)} brigade${inArmy(a) === 1 ? ' stays' : 's stay'} where they are.` }; },
  armyDel: d => { const a = army(d), n = inArmy(a); return { t: `${a.name} disbanded`, main: 'armies', undo: undoOf(armyUnits(a), a, 'gone'), go: ['military', 'Armies'], note: `Its ${n} brigade${n === 1 ? ' stays' : 's stay'} where they are, without orders.` }; },
  diff: d => { const was = DIFF[G.diff].n; return { t: 'Difficulty', go: ['menu', 'Difficulty'], l: () => (DIFF[G.diff].n === was ? [] : [T('Difficulty', was, DIFF[G.diff].n)]), note: `Computer brigades think ${DIFF[d.d].every === 1 ? 'every day' : `every ${DIFF[d.d].every} days`} and attack when their chance to win is ${pct(DIFF[d.d].thr)} or more.` }; },
  print: () => { const on = !G.ec[G.player].print; return { t: on ? 'Printing money' : 'Printing money stopped', main: 'budget', w: () => [by('in six months, about', { k: 'infl', from: G.ec[G.player].infl, to: Forecast.infl(6) })] }; },
  merc: () => ({ t: 'Mercenaries hired', main: 'cost', l: () => [T('Hired this year', '', `${G.ec[G.player].mercN} of 3`)] }),
  plan: d => { const on = G.ec[G.player].plans.some(p => p.t === d.k); return { undo: takeBack(), t: `${PLANS[d.k].n}: ${on ? 'dropped' : 'added'}`, key: 'plan' + d.k, go: ['economy', 'National plan'], w: () => (on ? null : [by(`in full on ${dateStr(G.day + 720)}`)]), note: on ? 'Its bonus ends today.' : `${PLANS[d.k].d}. It costs ${money(PlanCost.year(G.player, d.k))} a year.` }; },
  prog: d => ({ undo: takeBack(), t: `${PROG[d.t].n} programme${d.s === 'national' ? '' : ', ' + (d.s === 'region' ? M.regions[+d.a].n : M.districts[+d.a].n)}`, main: 'budget', go: ['economy', 'Investment programmes'], w: () => { const f = Forecast.prog(d.t, d.s, d.a); return f ? [by(`by ${dateStr(f.day)}, about`, f.rows)] : null; }, note: () => { const f = Forecast.prog(d.t, d.s, d.a); return f && f.few ? 'Few places there suit it.' : null; } }),
  proj: d => ({ t: `${d.g ? Works.name(d.g) : PNAME[d.k]} ${atPlace(+d.h)}`, main: 'cost', h: +d.h, ic: d.k }),
  autores: () => ({ t: 'Research', key: 'autores', go: ['economy', 'Research'], l: () => [T('Chosen by', G.autoResearch ? 'you' : 'the game', G.autoResearch ? 'the game' : 'you')] }),
  campaign: d => { const x = G.pol[G.player].parties[+d.i]; return { t: `Campaign for ${x.n}`, main: 'cost', go: ['society', 'Parties'], w: () => { const k = G.pol[G.player].campaign; return k ? [by('in six months, about', { k: 'party', n: x.n, from: x.s, to: x.s + Parties.plan(G.player, x.n, Parties.CAMP, k.left), g: x.g ? 1 : 0 })] : null; } }; },
  media: () => ({ t: 'Pressure on the media', main: 'govs', go: ['society', 'Parties'], note: 'Possible again in 120 days.' }),
  rig: () => ({ t: 'Vote will be rigged', go: ['society', 'Parties'], l: () => [T('Next election', 'fair', 'rigged', -1)], w: () => [G.pol[G.player].next > 0 ? by(`vote on ${dateStr(G.pol[G.player].next)}`) : null], note: 'It can come out. Then protests follow.' }),
  law: d => ({ undo: takeBack(), t: LAWS[+d.i].n, go: ['society', 'Conscription'], note: 'It can still fail if support drops.' }),
  ohal: () => { const on = !G.so[G.player].ohal; return { t: on ? 'State of emergency' : 'State of emergency ends', main: 'legit', go: ['society', 'Conscription'], w: () => [by('in six months, about', Forecast.calm())] }; },
  mobilise: () => ({ t: 'Reserves called up', main: 'stab', go: ['military', 'Training'], w: () => { const n = G.cs[G.player].queue.filter(q => q.r).length, b = G.units.filter(u => u.c === G.player).length; return [n ? by(`all ready by ${dateStr(G.day + CALLV.days[1])}`, { k: 'brigades', from: b, to: b + n }) : null]; } }),
  rush: d => { const cl = claim(d); return { t: `${cl.rush ? 'Normal pace' : 'Rush'}: ${claimName(cl)}`, key: 'rush' + d.id, go: ['diplomacy', 'Your claims'], l: () => [T('Speed', cl.rush ? '×1' : '×2', cl.rush ? '×2' : '×1', cl.rush ? 1 : 0)], w: () => claimW(cl), note: cl.rush ? null : 'Everyone notices: relations −4 with all at each step.' }; },
  referendum: d => ({ t: `Referendum in ${claimName(claim(d))}`, go: ['diplomacy', 'Your claims'], note: `Today about ${Math.round(claimVote(claim(d)))}% are for joining us.` }),
  cvote: d => ({ t: 'We ask for a referendum', go: ['diplomacy', 'Your claims'], note: `${claimName(claim(d))}: today about ${Math.round(claimVote(claim(d)))}% are for us. If they refuse, we have a reason for war.` }),
  cbreak: d => ({ t: 'A breakaway is prepared', go: ['diplomacy', 'Your claims'], note: `${claimName(claim(d))}. It works best where unrest is high.` }),
  cwar: d => ({ t: 'We prepare to intervene', go: ['diplomacy', 'Your claims'], w: () => claimW(claim(d)) }),
  dropClaim: d => ({ t: `Claim on ${claimName(claim(d))} dropped`, go: ['diplomacy', 'Your claims'], main: 'claims', note: 'A reason for war from it is gone too.' }),
  counter: d => { const cl = claim(d), s = claimStep(cl); return { t: 'Minority rights granted', c: cl.c, at: { c: cl.c }, l: () => [T('Their claim, step', s, `${cl.step + 1} of 5`, 1)] }; },
  probe: () => ({ t: 'Investigation of 2025', main: 'cost', go: ['diplomacy', 'Espionage'] }),
  joinBloc: d => ({ t: `We ask to join ${G.dip.blocs.find(b => b.id === +d.id).name}`, go: ['diplomacy', 'Blocs'], note: () => { const B = G.dip.blocs.find(b => b.id === +d.id); return ('Every member must agree. ' + (B.kind === 'defence' ? Pol.pactWar(B.members) : '')).trim(); } }),
  leaveBloc: d => ({ t: `We left ${G.dip.blocs.find(b => b.id === +d.id).name}`, main: 'relN', go: ['diplomacy', 'Blocs'], l: () => [T('Member', 'yes', 'no')] }),
  newBloc: d => ({ t: () => (G.dip.blocs.find(b => b.members.length === 1 && b.members[0] === G.player) || { name: 'A new bloc' }).name, go: ['diplomacy', 'Blocs'], note: `${d.k === 'union' ? 'An economic union' : 'A defence pact'} with one member: us.`, fw: () => { const B = G.dip.blocs.find(b => b.members.length === 1 && b.members[0] === G.player); return B && [`page|diplomacy|Blocs|bloc${B.id}`, 'Invite others']; } }),
  famact: d => ({ t: FAMACT[d.k].n, go: ['society', 'Government actions'], note: fadeNote() }),
  regact: d => ({ t: REGACT[d.k].n, go: ['society', 'Regime'], note: fadeNote() }),
  totalwar: () => { const on = !G.so[G.player].total; return { t: on ? 'Total war' : 'Total war ends', go: ['society', 'Regime'], l: () => [T('Total war', on ? 'no' : 'yes', on ? 'in force' : 'no')], note: on ? 'More men and arms. Growth and stability fall each month.' : null }; },
  constit: d => (d.to ? { t: `Towards: ${REGIMES[d.to].n}`, go: ['society', 'Regime'], note: 'If it fails: stability −8, legitimacy −10.' } : null),
  giveup: () => null,
};
// calm that an action brings at once goes away by at least a point in five days: how long that takes where it is largest
const fadeNote = () => { const was = G.unrest.slice(); return () => { let m = 0; for (const h of ownHexes(G.player)) m = Math.max(m, was[h] - G.unrest[h]); return m >= 1 ? `The calm fades within ${['', 'a month', 'two months', 'three months', 'four months', 'five months'][Math.min(5, Math.ceil(m * 5 / 30))]}.` : null; }; };
function trainSpec(h) { const was = G.rally != null && !canTrainAt(G.player, G.rally) ? G.rally : M.countries[G.player].cap, nm = q => nearPlaceName(q); return { t: 'Training place', key: 'rally', go: ['military', 'Training'], h, l: () => [T('New brigades', nm(was), nm(h), 0)], note: 'Counts for brigades you order from now on.' }; }

/* the country page: a: the button, c: the country, b: the button element */
const CDO = {
  improve: c => (G.dip.improve.some(x => x.a === G.player && x.b === c) ? null : { t: `Diplomats to ${cname(c)}`, w: () => Forecast.diplomats(c) }),
  passout: () => ({ t: 'Our land is closed to them', note: 'Their brigades have a month to leave.' }),
  guarantee: c => { const on = G.dip.guar.some(x => x[0] === G.player && x[1] === c); return { t: on ? 'Guarantee withdrawn' : `We guarantee ${cname(c)}`, note: on ? null : 'If they are attacked, we are asked to join.' }; },
  sanction: c => { const on = Pol.sanctions(G.player, c); return { t: on ? `Sanctions on ${cname(c)} lifted` : `Sanctions on ${cname(c)}`, note: on ? null : Pol.sanctionText(G.player, c) }; },
  aid: c => { const on = G.dip.aid.some(x => x.f === G.player && x.t === c); return { t: on ? `Aid to ${cname(c)} stopped` : `Aid to ${cname(c)}` }; },
  recog: c => ({ t: `We recognise ${cname(c)}`, l: () => [T('Recognised', 'no', 'yes')] }),
  backp: (c, b) => { const x = G.pol[c].parties[+b.dataset.i]; return { t: `Money for ${x.n}`, tab: 'Politics', main: 'rel:' + c, w: () => { const k = G.backing.find(y => y.c === G.player && y.t === c); const r = k && Res.find('back:' + c); return r ? [by(`by ${dateStr(k.until)}, about`, { k: 'party', n: x.n, from: r.from, to: r.exp, g: 1 })] : null; }, l: () => [T('Price a month', '', money(Parties.price(c)))] }; },
  actv: (c, b) => ({ t: `Secret help: ${G.pol[c].parties[+b.dataset.i].n}`, main: 'net', tab: 'Politics' }),
  act: (c, b) => ({ t: SPY_ACTS[b.dataset.k].n, main: 'net', tab: 'Spies' }),
  finvest: c => ({ t: `Investment in ${cname(c)}`, main: 'cost' }),
  union: c => ({ t: `Union vote in ${cname(c)}` }),
  vol: (c, b) => ({ t: `Volunteers to ${cname(+b.dataset.s)}`, main: 'men' }),
};
for (const a of ['trade', 'nap', 'alliance', 'invite', 'pass']) CDO[a] = c => ({ t: `Envoy to ${cname(c)}`, l: () => [a === 'pass' ? T('Request', '', 'passage') : T('Offer', '', DEAL[a === 'invite' ? 'join' : a][0].replace(/^an? /, ''))] });
for (const a of ['claim', 'hclaim', 'dclaim', 'cclaim']) CDO[a] = c => ({ t: () => { const cl = G.dip.claims[G.dip.claims.length - 1]; return cl ? `Claim on ${claimName(cl)}` : 'Claim'; }, tab: 'Claims', main: 'claims', fw: () => { const cl = G.dip.claims[G.dip.claims.length - 1]; return cl && ['claim|' + cl.id, 'Our claim']; }, w: () => claimW(G.dip.claims[G.dip.claims.length - 1]) });
for (const a of ['spy+', 'spy-', 'spy5']) CDO[a] = c => ({ t: `Agents in ${cname(c)}`, key: 'agents' + c, main: 'agents', tab: 'Spies', w: () => { const s = G.dip.spy[G.player], n = s.net[c] || 0; return [by('in six months, about', { k: 'net', from: n, to: Forecast.net(c, 6) })]; } });
Act.country = (a, c, b, fn) => { const S = CDO[a] && CDO[a](c, b); return S ? Act.run(Object.assign({ at: { c }, c, main: 'rel:' + c }, S), fn) : fn(); };

/* ---------------------------------------------------------------- forecasts: now, after, when. They ask the rules (whatIf, unrestWay) and change nothing */
const Forecast = {
  infl(n) { const e = G.ec[G.player]; let v = e.infl; for (let i = 0; i < n; i++) v = Math.max(-1, v + Econ.inflStep(G.player, { ...e, infl: v })); return v; },
  net(c, months) { const s = G.dip.spy[G.player], n = s.net[c] || 0, a = (s.as || {})[c] || 0; return a ? Math.min(100, n + months * a * 1.5 * (1 - (G.dip.spy[c] ? G.dip.spy[c].ci : 0.3) * 0.5)) : Math.max(0, n - months * 0.5); },
  diplomats(c) { const w = Pol.improveWay(G.player, c); return [by(`by ${dateStr(w.day)}, about`, { k: 'rel:' + c, from: w.now, to: w.then })]; },
  calm() { const w = Soc.unrestWay(G.player, ownHexes(G.player)); return { k: 'unrest', from: w.now, to: w.target }; },   // half a year is enough to get there
  // a programme only calms: where unrest rises all the same, other things raise it
  prog(t, s, a) { const f = Econ.whatIf(G.player, { prog: t, scope: s, area: a === undefined ? undefined : +a }); if (f) f.rows = f.rows.filter(x => x.k !== 'unrest' || x.to < x.from); return f; },
  /* before the tap: one small line for the row of the button, "Unrest there 64 to about 41 by 29 Apr 2027, without it 53" */
  words(x) { const [a, b] = Res.words(x); return `${a === '' ? '' : a + ' to '}${typeof x.to === 'number' ? 'about ' : ''}${b}`; },
  line(f, n = 1) {
    const l = f ? f.rows.filter(x => Res.shows(x)).slice(0, n) : []; if (!l.length) return '';
    return `<small class="fl">${esc(l.map(x => `${Res.name(x)} ${this.words(x)}`).join(', '))} by ${dateStr(f.day)}${f.without && l.some(x => x.k === 'unrest') && Math.abs(f.without.unrest - f.then.unrest) >= 3 ? `, without it ${signed(f.without.unrest)}` : ''}</small>`;
  },
  // The programmes: up to 15 forecasts of 5 to 80 ms. They are worked out one after another when the page is open, and kept for a month
  kept: new Map(), last: new Map(), queue: [],
  progLine(t, s, a, name) {
    const e = G.ec[G.player], k = [G.seed0, dateStr(G.day).slice(-8), t, s, a, e.progs.filter(p => p.left > 0).map(p => p.id), e.plans.length].join('|'), got = this.kept.get(k); if (this.kept.size > 90) this.kept.clear();
    if (got === undefined) { this.queue.push([k, t, s, a, name]); if (this.queue.length === 1) setTimeout(() => this.work(), 60); } return `<span class="fcs" data-fc="${k}">${got ?? this.last.get(`${t}|${s}|${a}`) ?? '<i>…</i><i class="c2">…</i>'}</span>`;
  },
  // the whole price of a programme, and what it brings a year once it is ready: two columns
  progText(f) {
    if (!f) return '<i></i><i class="c2"></i>'; const x = f.rows[0], m = v => money(v).replace('.0 ', ' '); return `<i>${m(f.total)}</i><i class="c2">+${m(x.k === 'energy' ? f.saves : Math.max(0, x.to - x.from))}</i>`;
  },
  work() {
    const q = this.queue[0]; if (!q || UI.tab !== 'economy') { this.queue = []; return; } const [k, t, s, a, name] = q; this.queue.shift();
    if (!Slide.hand && !this.kept.has(k)) { const f = this.prog(t, s, a), x = f && f.rows[0]; const txt = this.progText(f, name); this.kept.set(k, txt); this.last.set(`${t}|${s}|${a}`, txt); document.querySelectorAll(`[data-fc="${k}"]`).forEach(el => { el.innerHTML = txt; }); }
    else if (Slide.hand) this.queue.push(q);
    if (this.queue.length) setTimeout(() => this.work(), 30);
  },
};

/* ---------------------------------------------------------------- local measures (local.js starts them, for the player with a slip) */
function localSpec(k, sc, a, off) {
  const L = LOCAL[k], P = G.player, hs = Local.hexes(P, sc, a), nm = sc === 'district' ? (M.districts[a] || { n: '?' }).n : M.regions[a].n; let f = null; const old = off ? null : Local.whatIf(P, k, sc, a), way = () => (f = f || Local.whatIf(P, k, sc, a));   // old: before the tap, it knows the way without the measure
  return {
    t: `${off ? 'No more autonomy' : L.n}: ${nm}`, at: sc === 'district' ? { d: a } : { r: a }, main: 'unrest', h: hs[0],
    l: () => (L.cost && !off ? [T('Price a year', '', money(way().price))] : null), w: () => (off || L.once ? null : [by(`by ${dateStr(way().day)}, about`, way().rows)]),
    note: () => { if (off) return 'Anger there for four months.'; const w = old, l = []; if (Math.abs(w.without.unrest - w.then.unrest) >= 1) l.push(`Without it, unrest ${signed(w.without.unrest)}.`); if (w.bad) l.push(`One time in three it goes wrong: then ${signed(w.bad.unrest)}.`); return l.join(' ') || null; },
  };
}
{
  const st = Local.start, rv = Local.revoke;
  Local.start = function (c, k, sc, a) { return c !== G.player || Act.on || !LOCAL[k] ? st.call(this, c, k, sc, a) : Act.run(localSpec(k, sc, a), () => { const r = st.call(this, c, k, sc, a); if (!r.ok) UI.notify(r.why); return r; }); };
  Local.revoke = function (c, r) { return c !== G.player || Act.on ? rv.call(this, c, r) : Act.run(localSpec('autonomy', 'region', r, true), () => rv.call(this, c, r)); };
  // a goal that is reached or missed: what it brought
  const ge = Goals.end; Goals.end = function (g, how) { return how === 'gone' ? ge.call(this, g, how) : Act.run({ t: `${how === 'won' ? 'Goal achieved' : 'Goal missed'}: ${GOALS[g.k].n}`, ic: 'k_goal', go: ['events', 'Goals'], rep: 1, bad: how !== 'won' }, () => ge.call(this, g, how)); };
}

/* ---------------------------------------------------------------- orders on the map */
Act.tell = (x, key, undo) => { const o = Slip.open && Slip.open.key === key ? Slip.open : null; Slip.show({ l: [], ...x }, { own: true, key, over: o, quiet: !!o, undo }); };   // no row in the Journal: orders are given again and again
const armySpec = a => { const was = orders(a); return { t: `${a.name}`, key: 'army' + a.id, undo: undoOf(armyUnits(a), a), go: ['military', 'Armies'], l: () => (a.last !== -99 || a.mode === 'none' ? null : [T('Orders', was, orders(a), 1), a.mode === 'reserve' ? null : a.mode === 'front' ? T('Against', '', a.pz != null ? cname(a.pz) : Army.against(a)) : T('Goal', '', nearPlaceName(a.target)), a.mode === 'reserve' ? null : a.mode === 'front' ? T('Front', '', hexesTxt((a.zone || facing(G.player, a.pz != null ? [a.pz] : Army.foes(a))).length)) : T('Distance', '', `${Math.round(hexDist(G.units.filter(u => u.army === a.id && !u.sail).map(u => u.h).sort((x, y) => hexDist(x, a.target) - hexDist(y, a.target))[0] ?? a.target, a.target) * M.HEX)} km`), T('Brigades', '', inArmy(a))]) }; };

/* ---------------------------------------------------------------- sliders: the forecast follows the finger */
const Slide = {
  KEY: { b_tax: ['tax', 'Taxes'], b_mil: ['mil', 'Military gear'], b_wel: ['wel', 'Welfare'], b_edu: ['edu', 'Education'], b_rnd: ['rnd', 'Research'], b_infra: ['infra', 'Infrastructure'], b_intel: ['intel', 'Intelligence'], b_tx0: ['tx', 'Taxes on workers'], b_tx1: ['tx', 'Taxes on companies'], b_tx2: ['tx', 'Taxes on farmers'], b_tx3: ['tx', 'Taxes on the rich'] },
  // what the card of a slider shows: always these rows in this order, so that nothing jumps under the finger; a number that stays the same is grey.
  // Chosen by measuring what each slider moves in 12 countries. The first list counts from the 1st, the second in a year
  ROWS: { ln: ['', 'growth unemp infl equip stab g2 g6'], b_tax: ['budget', 'growth stab g1 g2 g3 g6'], b_tx0: ['budget', 'g2 g1 growth stab'], b_tx1: ['budget', 'g1 g2 growth unemp stab'], b_tx2: ['budget', 'g3 growth stab'], b_tx3: ['budget', 'g1 g6 g2 growth'], b_mil: ['budget', 'equip g0 stab'], b_wel: ['budget', 'g2 g3 g6 g7 growth stab'], b_edu: ['budget', 'g6 growth research'], b_rnd: ['budget research', ''], b_infra: ['budget', 'growth'], b_intel: ['budget t', ''] },
  was: {}, cur: null, hand: null, draft: null,   // draft: { id, v } taxes that are chosen but not set yet
  isTax: id => id === 'b_tax' || id.startsWith('b_tx'), at(id) { return this.draft && this.draft.id === id ? this.draft.v : this.val(id); },
  KNOB: 26, NEAR: 22, SIDE: 8,
  // the value a slider had when its page was opened stays marked until the page closes
  html(id, v, min, max, step, attr) {
    const q = x => ((x - min) / (max - min)).toFixed(4), w = this.was[id];
    return `<div class="sld" style="--p:${q(v)}"><i class="tr"></i><i class="fi"></i>${w != null && w !== v ? `<i class="ol" style="--p:${q(w)}"></i>` : ''}<i class="kn"></i><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" ${attr}></div>`;
  },
  pct: (id, v) => +v.toFixed(id === 'b_intel' || id === 'b_rnd' ? 2 : 1) + '%',
  txt(id, v) { const w = this.was[id]; return w != null && Math.abs(w - v) > 1e-6 ? `${this.pct(id, w)} <u>to</u> <b>${this.pct(id, v)}</b>` : this.pct(id, v); },
  val(id) { const e = G.ec[G.player]; return id.startsWith('b_tx') ? Tax.parts(G.player, e)[+id[4]] : e[this.KEY[id][0]]; },
  forget() { this.was = {}; this.lines = null; this.cur = this.draft = null; Slip.forecast(null); },
  // while a tax waits for its key its card stays on the map
  keep() { const D = this.draft; if (!D || this.hand || UI.cardOpen || (Slip.open && !Slip.live)) return; Slip.forecast(this.result({ id: D.id, v: D.v, base: null }).card); Slip.live.rest = 1; },   // rest: nothing has to wait for it
  leave() { if (this.draft) { delete this.was[this.draft.id]; this.draft = null; Slip.forecast(null); } },   // another page of the panel
  /* Taxes are set with a key of their own: the finger chooses, the card on the map says what it would bring, and "Set taxes" decides. Until the 1st,
     when they count, one key takes them back. G.res.tax: { was: the taxes before, tx: who paid them, until: that 1st } */
  taxBack() { const b = G.res.tax, e = G.ec[G.player]; return b && b.until > G.day && (Math.abs(b.was - e.tax) > 1e-6 || JSON.stringify(b.tx || null) !== JSON.stringify(e.tx || null)) ? b : null; },
  taxKeys(id) {
    const e = G.ec[G.player], b = this.taxBack(), p = v => this.pct('b_tax', v), key = (a, t, k = '') => `<button data-act="${a}" class="${k}">${t}</button>`;
    if (!this.draft || this.draft.id !== id) return b && !this.draft && id === 'b_tax' ? `<div class="btns">${key('taxBack', Math.abs(b.was - e.tax) > 1e-6 ? `Take it back, stay at ${p(b.was)}` : 'Take it back')}</div><div class="muted">Decided. It counts from ${dateStr(b.until)}.</div>` : '';
    setTimeout(() => this.keep(), 0);
    return `<div class="btns">${key('taxDrop', `Stay at ${p(this.val(id))}`)}${key('taxSet', `Set ${id === 'b_tax' ? 'taxes' : 'them'} to ${p(this.draft.v)}`, 'pri')}</div>`;
  },
  // the finger moved the knob
  move(el) {
    const id = el.id, v = +el.value; if (this.was[id] == null) { this.was[id] = +this.val(id).toFixed(2); }
    if (!this.cur || this.cur.id !== id) this.cur = { id, t: -1e9, base: null };
    const c = this.cur; c.v = v; const box = el.closest('.sld'), lab = $(id + '_v'); if (box) { box.style.setProperty('--p', ((v - el.min) / (el.max - el.min)).toFixed(4)); if (!box.querySelector('.ol')) box.insertAdjacentHTML('beforeend', `<i class="ol" style="--p:${((this.was[id] - el.min) / (el.max - el.min)).toFixed(4)}"></i>`); }
    if (lab) lab.innerHTML = this.txt(id, v);
    this.soon();
  },
  soon() { const c = this.cur, n = performance.now(); clearTimeout(c.wait); if (n - c.t >= 100) this.show(); else c.wait = setTimeout(() => this.show(), 100 - (n - c.t)); },   // ten times a second
  show() { const c = this.cur; if (!c) return; c.t = performance.now(); Slip.forecast(this.result(c).card); },
  change(c, v) { return c.line ? { lines: Split.lines(v) } : c.id.startsWith('b_tx') ? Tax.moved(G.player, +c.id[4], v) : { [this.KEY[c.id][0]]: v }; },
  result(c) {
    const P = G.player, e = Econ2.ensure(P), w = this.was[c.id];
    // the same parts as in Econ.whatIf, but the way with the old value is worked out only once for each finger
    const way = x => { const q = { ...e, ...x }; return { bal: Res.budget(P, q).balance, research: Learn.rate(P, q), year: Econ.inYear(P, x, c.base.army, c.base.t0) }; };
    if (!c.base) { c.base = { army: Econ.armyCost(P), t0: Econ.trend(P, e) }; Object.assign(c.base, way(c.line ? { lines: this.lines } : this.change(c, w))); }
    const a = c.base, b = way(this.change(c, c.v)), first = [{ k: 'budget', from: a.bal, to: b.bal }], A = a.year, B = b.year, l = B.grp.map((v, k) => ({ k: 'g' + k, from: A.grp[k], to: v }));
    if (c.id === 'b_intel') { const was = e.intel, n = v => { e.intel = v; const x = Pol.agents(P); e.intel = was; return x; }, x = n(w), y = n(c.v); first.push({ ...T('Agents', x, y, Math.sign(y - x)), same: x === y }); }
    if (c.id === 'b_rnd') first.push({ k: 'research', from: a.research, to: b.research }); if (c.id === 'b_edu') l.push({ k: 'research', from: A.research, to: B.research });
    // the old value and the new one, both a year from now, and shown from today's number: only what the slider brings
    for (const [k, q] of [['growth', 'trend'], ['stab'], ['equip'], ['infl'], ['unemp']]) l.push({ k, from: A[q || k], to: B[q || k] });
    const so = G.so[P], day = k => (k === 'growth' ? a.t0 : k === 'stab' ? so.stab : k[0] === 'g' ? so.grp[+k[1]] : e[k]); for (const x of l) { const d = x.to - x.from; x.from = x.k === 'research' ? a.research : day(x.k); x.to = x.from + d; }
    const nm = c.line ? 'Industry' : this.KEY[c.id][1], rows = Res.sort(l.slice()).slice(0, 3); let note = null;
    if (c.id === 'b_mil') { const y = Res.budget(P, { ...e, mil: c.v }), aim = Econ.equipTarget(y); if (aim < 0.95) note = `Too little for our brigades: equipment falls to about ${Math.round(aim * 100)}%.`; }
    { const x = !c.line && Word.broken(this.KEY[c.id][0], c.v); if (x) note = `We promised this on a card. ${GROUPS[x.g]} −${Math.round(x.n * 1.3)}, legitimacy −2.`; }
    const same = c.line ? w.join() === c.v.join() : Math.abs(w - c.v) < 1e-6, p = v => this.pct(c.id, v), date = `from ${dateStr(nextMonth())}`, year = 'in a year, about';
    // the card: the fixed list. Rows made by T() (agents) have the key t
    const [r1, r2] = this.ROWS[c.id].map(q => q.split(' ').filter(Boolean)), all = (ks, from) => ks.map(k => { const x = from.find(y => y.k === k); return !x ? null : { ...x, ...(k === 'budget' ? { n: 'Budget' } : {}), ...(same || x.same || !Res.shows(x) ? { to: x.from, same: 1 } : {}) }; }).filter(Boolean);
    const card = { t: nm, l: [], w: [r1.length ? by(date, all(r1, first)) : null, r2.length ? by(year, all(r2, l)) : null].filter(Boolean), note, full: 1, go: ['economy', c.line ? 'Industry and jobs' : 'Budget'] };
    return { d: G.day, t: c.line ? `Industry: ${LINEKEYS.map((k, i) => (w[i] !== c.v[i] ? `${LINES[k].n.split(' ')[0].toLowerCase()} ${w[i]}% to ${c.v[i]}%` : '')).filter(Boolean).join(', ')}` : same ? `${nm} ${p(w)}` : `${nm} ${p(w)} to ${p(c.v)}`, l: [], w: same ? [] : [c.line ? null : by(date, first.filter(x => !x.same && Res.shows(x))), rows.length ? by(year, rows) : null].filter(Boolean), note: same ? 'No change.' : note, go: card.go, key: `slider:${c.id}:${dateStr(G.day).slice(-8)}`, same, card };
  },
  // finger up: the change is set. Taxes wait for their key
  set(el) {
    if (this.isTax(el.id)) { if (this.draft && this.draft.id !== el.id) delete this.was[this.draft.id]; if (!this.cur || this.cur.id !== el.id) this.move(el); clearTimeout(this.cur.wait); this.cur = null; const v = +el.value, now = this.val(el.id); this.draft = Math.abs(v - now) < (el.id === 'b_tax' ? 1e-6 : 0.04) ? null : { id: el.id, v }; if (!this.draft) { delete this.was[el.id]; Slip.forecast(null); } return UI.render(); }
    this.put(el);
  },
  // sure: "Set taxes" was pressed
  taxSet() {
    const e = G.ec[G.player], D = this.draft, b = this.taxBack(); if (!D) return; const { id, v } = D; G.res.tax = { was: b ? b.was : e.tax, tx: b ? b.tx : e.tx || null, until: nextMonth() }; this.was[id] = +this.val(id).toFixed(2); this.draft = null; this.cur = { id, t: 0, base: null };
    this.put({ id, value: v }); delete this.was[id]; UI.render();
  },
  taxBackNow() {
    const b = this.taxBack(); if (!b) return; const e = G.ec[G.player]; e.tax = b.was; if (b.tx) e.tx = b.tx; else delete e.tx; G.res.tax = null; this.forget(); G.res.done = G.res.done.filter(z => !(z.key || '').startsWith('slider:b_t') || !z.key.endsWith(dateStr(G.day).slice(-8)));
    Slip.show({ d: G.day, t: `Taxes stay at ${this.pct('b_tax', b.was)}`, l: [], note: 'Taken back before it counted.', go: ['economy', 'Budget'] }, { own: true, key: 'b_tax', quiet: true, over: Slip.open && Slip.open.key === 'b_tax' ? Slip.open : null }); UI.render(); updateTop();
  },
  put(el) {
    if (!this.cur || this.cur.id !== el.id) this.move(el); const c = this.cur, P = G.player; clearTimeout(c.wait); if (el.value != null) c.v = +el.value; const x = this.result(c);
    if (c.line) { Econ2.setLines(P, this.change(c, c.v).lines); if (x.same) G.ec[P].lines = { ...this.lines }; } else Object.assign(G.ec[P], this.change(c, c.v));
    this.cur = null; const { same, card, ...y } = x; G.res.done = G.res.done.filter(z => z.key !== y.key); if (!same) Res.store(y);
    Slip.forecast(null); if (same) { if (Slip.open && Slip.open.key === c.id) Slip.drop(Slip.open, true); } else Slip.show(card, { own: true, key: c.id, word: 'set', ms: 8000 }); UI.render(); updateTop();
  },
  /* the finger: the knob moves when the finger starts near it, or goes sideways first. Up or down first: the page scrolls and the value stays */
  down(e) {
    if (!e.target.closest || this.hand) return; if (e.target.closest('.split')) return Split.down(e); const s = e.target.closest('.sld'); if (!s) return; const el = s.querySelector('input'), r = s.getBoundingClientRect(), [x, y] = loc(e.clientX, e.clientY), L = ROT.on ? r.top : r.left, W = (ROT.on ? r.height : r.width) - this.KNOB;
    const at = L + this.KNOB / 2 + W * (el.value - el.min) / (el.max - el.min); this.hand = { id: e.pointerId, s, el, x, y, L: L + this.KNOB / 2, W, off: x - at, v0: el.value, on: false }; if (Math.abs(x - at) <= this.NEAR) this.grab(e);
  },
  grab(e) { const h = this.hand; h.on = true; (h.grip || h.s).classList.add('on'); try { h.s.setPointerCapture(e.pointerId); } catch (_) { } },
  drag(e) {
    const h = this.hand; if (!h || e.pointerId !== h.id) return; const [x, y] = loc(e.clientX, e.clientY), dx = Math.abs(x - h.x), dy = Math.abs(y - h.y);
    if (!h.on) { if (dy > this.SIDE && dy >= dx) { this.hand = null; return; } if (dx < this.SIDE) return; this.grab(e); }
    e.stopPropagation(); if (h.grip) return Split.drag(h, x); const el = h.el, st = +el.step, v = Math.max(+el.min, Math.min(+el.max, +el.min + Math.round((x - h.off - h.L) / h.W * (el.max - el.min) / st) * st)); if (Math.abs(v - el.value) < st / 2) return; el.value = v; h.moved = true; this.move(el);
  },
  up(e, lost) { const h = this.hand; if (!h || e.pointerId !== h.id) return; this.hand = null; (h.grip || h.s).classList.remove('on'); if (!h.moved) return; if (h.grip) return Split.up(h, lost); if (lost) { h.el.value = h.v0; this.cur = null; Slip.forecast(null); UI.render(); } else this.set(h.el); },
};

/* ---------------------------------------------------------------- Industry: one bar in three parts, always 100%. A handle moves the border between its two neighbours,
   the third part stays. In whole percent: [weapons, consumer goods, export goods] */
const LINEKEYS = ['mil', 'cons', 'exp'];
const Split = {
  LO: 5, HI: 80, GRIP: 12, NEAR: 24, now: null,   // LO, HI: as in Econ2.moved
  parts: L => { const a = Math.round(L.mil * 100), b = Math.round(L.cons * 100); return [a, b, 100 - a - b]; },
  lines: v => ({ mil: v[0] / 100, cons: v[1] / 100, exp: v[2] / 100 }),
  // where the handles stand: a share of the bar without the two handles, and how many handles are to the left
  cut: (v, i) => (i ? v[0] + v[1] : v[0]), left(v, i) { return `calc((100% - ${2 * this.GRIP}px) * ${this.cut(v, i) / 100} + ${i * this.GRIP}px)`; },
  html(v) {
    const w = Slide.was.ln, part = (k, i) => `<i class="pt ${k}" style="${this.wide(v, i)}"></i>`, grip = (i, n) => `<i class="grip" data-g="${i}" role="slider" tabindex="0" aria-label="${n}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${this.cut(v, i)}" style="left:${this.left(v, i)}"></i>`;
    return `<div class="split" data-row="split">${LINEKEYS.map(part).join('')}${[0, 1].map(i => `<i class="old" style="left:${this.left(w || v, i)}"${w && this.cut(w, i) !== this.cut(v, i) ? '' : ' hidden'}></i>`).join('')}${grip(0, 'Between weapons factories and consumer goods')}${grip(1, 'Between consumer goods and export goods')}</div>`;
  },
  wide(v, i) { const g = this.GRIP; return `left:${i ? `calc(${this.left(v, i - 1).slice(5, -1)} + ${g}px)` : 0};width:calc((100% - ${2 * g}px) * ${v[i] / 100})`; },
  txt(v, i) { const w = Slide.was.ln; return w && w[i] !== v[i] ? `${w[i]}% <u>to</u> <b>${v[i]}%</b>` : v[i] + '%'; },
  // the border i at c percent, as far as both neighbours allow
  to(v, i, c) { const s = i ? 100 - v[0] : v[0] + v[1], x = Math.max(this.LO, s - this.HI), y = Math.min(this.HI, s - this.LO), a = Math.max(x, Math.min(y, Math.round(i ? c - v[0] : c))); return i ? [v[0], a, s - a] : [a, s - a, v[2]]; },
  // the nearest handle: at once when the finger is on it, else when it goes sideways
  down(e) {
    const s = e.target.closest('.split'), r = s.getBoundingClientRect(), [x, y] = loc(e.clientX, e.clientY), v = this.parts(Econ2.ensure(G.player).lines), L = (ROT.on ? r.top : r.left) + this.GRIP / 2, W = ((ROT.on ? r.height : r.width) - 2 * this.GRIP) / 100;
    const off = [0, 1].map(i => x - L - i * this.GRIP - W * this.cut(v, i)), i = Math.abs(off[0]) <= Math.abs(off[1]) ? 0 : 1; Slide.hand = { id: e.pointerId, s, grip: s.querySelectorAll('.grip')[i], i, x, y, L, W, off: off[i], v0: v, v, on: false }; if (Math.abs(off[i]) <= this.NEAR) Slide.grab(e);
  },
  drag(h, x) { const v = this.to(h.v, h.i, (x - h.off - h.L - h.i * this.GRIP) / h.W); if (v.join() === h.v.join()) return; h.v = v; h.moved = true; this.show(h.s, v); },
  show(s, v) {
    if (!Slide.was.ln) { Slide.lines = { ...G.ec[G.player].lines }; Slide.was.ln = this.parts(Slide.lines); } if (!Slide.cur || Slide.cur.id !== 'ln') Slide.cur = { id: 'ln', line: 1, t: -1e9, base: null }; Slide.cur.v = v;
    const w = Slide.was.ln; s.querySelectorAll('.pt').forEach((q, i) => { q.style.cssText = this.wide(v, i); }); s.querySelectorAll('.grip').forEach((q, i) => { q.style.left = this.left(v, i); q.setAttribute('aria-valuenow', this.cut(v, i)); }); s.querySelectorAll('.old').forEach((q, i) => { q.hidden = this.cut(w, i) === this.cut(v, i); q.style.left = this.left(w, i); });
    v.forEach((_, i) => { const q = $(`ln_${i}_v`); if (q) q.innerHTML = this.txt(v, i); }); Slide.soon();
  },
  up(h, lost) { clearTimeout(Slide.cur.wait); if (lost || h.v.join() === h.v0.join()) { Slide.cur = null; Slip.forecast(null); UI.render(); } else Slide.put({ id: 'ln' }); },
  key(e) { const g = e.target.closest && e.target.closest('.grip'), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!g || !d) return; e.preventDefault(); e.stopPropagation(); const i = +g.dataset.g, v0 = this.parts(Econ2.ensure(G.player).lines), v = this.to(v0, i, this.cut(v0, i) + d); if (v.join() === v0.join()) return; this.show(g.closest('.split'), v); Slide.put({ id: 'ln' }); const q = document.querySelectorAll('.split .grip')[i]; if (q) q.focus(); },
};
document.addEventListener('keydown', e => Split.key(e), true);
document.addEventListener('pointerdown', e => Slide.down(e), true); document.addEventListener('pointermove', e => Slide.drag(e), true);
document.addEventListener('pointerup', e => Slide.up(e), true); document.addEventListener('pointercancel', e => Slide.up(e, true), true);
Object.assign(ACT, { taxSet() { Slide.taxSet(); }, taxDrop() { Slide.forget(); UI.render(); }, taxBack() { Slide.taxBackNow(); } });
// keys on a keyboard move the same sliders
document.addEventListener('input', e => { if (G && e.target.dataset && e.target.dataset.slider) Slide.move(e.target); });
document.addEventListener('change', e => { if (G && e.target.dataset && e.target.dataset.slider) Slide.set(e.target); });
// the slip while the finger moves: a dashed edge, the word "forecast"
Slip.forecast = function (x) {
  if (!x) { if (this.live) this.drop(this.live, true); return; }
  if (!this.live) { const el = document.createElement('div'); el.className = 'rs rc live'; UI.foldToast(); if (this.open && this.open.own && SLIDERKEY.test(this.open.key || '')) this.drop(this.open, true); else this.fold(); $('res').prepend(el); this.live = { x, el, key: 'live' }; }
  this.live.x = x; this.live.el.innerHTML = this.html(x, 'forecast'); const n = x.w.map(s => s.l.length).join() + !!x.note; if (n !== this.live.n) { this.live.n = n; this.lit(); resRoom(); }   // the height changes only with the number of rows
};
const SLIDERKEY = /^(b_|ln)/;

/* ---------------------------------------------------------------- the Journal */
const Journal = {
  FEW: 8,
  one(x, i) {
    const l = x.l || [], rows = (a, j) => a.map((r, k) => Slip.row(r, `${j}${k}`, true)).join('');
    return `<div class="row jr" data-act="resGo" data-i="${i}"><div class="grow"><div class="rh">${Slip.icon(x)}<b>${esc(x.t)}</b><em>${dateStr(x.d)}</em></div>${rows(l, '')}${x.more ? `<div class="rm">and ${x.more} more</div>` : ''}${(x.w || []).map((s, j) => `<div class="rt">${CLOCK}<span>${esc(s.t)}</span></div>${rows(s.l || [], j + '.')}`).join('')}${x.note ? `<div class="rx">${esc(x.note)}</div>` : ''}${Slip.fw(x)}</div></div>`;
  },
  html() {
    const l = G.res ? G.res.done : [], all = UI.allRes ? l.length : this.FEW;
    return '<h3>Results</h3>' + (l.length ? l.slice(0, all).map((x, i) => this.one(x, i)).join('') + (l.length > this.FEW ? `<div class="btns"><button data-act="resAll">${UI.allRes ? 'Show fewer' : `Show all ${l.length}`}</button></div>` : '') : '<div class="muted">What your actions change shows up here, with the numbers before and after.</div>');
  },
  // work under way that has no row of its own: how far it is
  running() { const tech = Learn.ready(G.player), end = x => (/^tech:/.test(x.key) ? tech[x.id] && monthOn(tech[x.id]) : x.until); return (G.res ? G.res.run : []).filter(x => !/^(proj|train|diplomats)\b/.test(x.key)).map(x => { const now = x.land ? Taken.look(Taken.hexes(x.land)).i : x.exp; return `<div class="row"><div class="grow">${esc(x.t)}<small>Since ${dateStr(x.s)}${end(x) ? ` · ${/^tech:/.test(x.key) ? 'ready about' : 'until'} ${dateStr(end(x))}` : ''}${x.at ? ` · next report at ${x.at}%` : ''}</small>${now != null && x.main ? Slip.row({ k: x.main, n: x.n, from: x.from, to: now }, 0, true) : ''}</div></div>`; }).join(''); },
  // what work under way will bring, for its row
  expect(o) {
    if (o.k === 'improve') { const w = Pol.improveWay(G.player, o.t); return Slip.row({ k: 'rel:' + o.t, from: w.now, to: w.then }, 0, true); }   // from today on
    const x = o.k === 'proj' && Res.find(`proj:${o.p}:${o.h}`); return x && x.main ? Slip.row({ k: x.main, from: x.from, to: x.exp }, 0) : ''; },
};
Object.assign(ACT, { resGo(d) { const x = G.res.done[+d.i]; if (x) Slip.go(x, null); }, resAll() { UI.allRes = !UI.allRes; UI.render(); } });
{ const old = UI.p_events.bind(UI); UI.p_events = function () { Slip.dot(false); const h = old(), i = h.indexOf('<h3>Our place in the world'); return h.slice(0, i) + Journal.html() + h.slice(i); }; }
