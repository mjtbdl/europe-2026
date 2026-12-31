/* Europe 2026 — a short guide for the first game: seven steps, each done by doing it */
'use strict';

const Guide = {
  KEY: STORE + '.guide', i: -1, wait: 0,
  steps: [
    { k: 'hex', t: 'The map', x: 'Drag to move, pinch to zoom. Tap any hex to see who lives there and who holds it.', go: 'Tap a hex on the map.' },
    { k: 'order', t: 'Your brigades', x: 'Tap a stack of your brigades, then tap a hex to send it there. Allied land is open to them too.', go: 'Send a stack somewhere.',
      on() { const h = Guide.stack(); if (h >= 0) { centerOn(h, Math.max(View.s, 1.3 * View.dpr)); R.selHex = h; } } },
    { k: 'country', t: 'Other countries', x: 'Tap the name of a country on the map. Its page has treaties, pressure, claims, spies and war.', go: 'Open another country\'s page.',
      on() { centerOn(M.countries[G.player].cap, 0.3 * View.dpr); R.selHex = -1; } },
    { k: 'home', t: 'Money and people', x: 'Economy sets taxes, spending and the national plan. Politics shows your parties, groups and stability.', go: 'Open Economy or Politics.', el: '[data-tab=economy],[data-tab=society]' },
    { k: '', t: 'Going to war', x: 'Find a reason first, or everyone turns on you. A claim gives you one, and so does an ally at war. Before every attack you see the chance to win, and why.' },
    { k: 'time', t: 'Time', x: 'Nothing happens while the game is paused. Press Play to start and to pause. A tap on the date shows five speeds. Decisions pause it for you.', go: 'Start the clock.', el: '#sp0' },
    { k: 'journal', t: 'Goals and news', x: 'The line under the top bar is the next step of what our country wants. Tap it to go there. The key News keeps the goals, the news and the results of what you did.', go: 'Open News.', el: '[data-tab=events]' },
  ],
  mem(v) { try { if (v === undefined) return localStorage.getItem(this.KEY); localStorage.setItem(this.KEY, v); } catch (e) { return this._m = v ?? this._m ?? null; } },
  get on() { return this.i >= 0; },
  // a stack of ours that is easy to see: a big one near the capital, but not under a city's name
  stack() {
    const by = {}; for (const u of G.units) if (u.c === G.player && !u.sail) by[u.h] = (by[u.h] || 0) + 1;
    const cap = M.countries[G.player].cap, score = h => hexDist(h, cap) * STEP - by[h] * 4 + (M.flags[h] & 4 ? 6 : 0);
    let best = -1, bs = 1e9; for (const k in by) { const v = score(+k); if (v < bs) { bs = v; best = +k; } } return best;
  },
  start(i = 0) { UI.close(); UI.closeDialog(); this.go(i); },
  go(i) {
    clearTimeout(this.wait); this.wait = 0; this.mark(null);
    if (this.steps[i] && this.steps[i].k === 'order' && this.stack() < 0) i++;   // a country without an army
    if (i >= this.steps.length) return this.end(true);
    this.i = i; this.mem(String(i)); const s = this.steps[i];
    // a clean start for every step: nothing selected, no cards in the way
    R.sel.clear(); UI.seaMode = false; R.path = null; hideCard();
    if (s.on) s.on(); dirtyMap = true; this.draw(); if (s.el) this.mark(s.el); wake();
  },
  end(done) { clearTimeout(this.wait); this.wait = 0; this.i = -1; this.mem('done'); this.mark(null); $('guide').classList.remove('on'); $('guide').innerHTML = ''; document.documentElement.style.removeProperty('--gh'); if (done) UI.notify('That is all you need to start. The guide is under the flag, on the page Help, if you want it again.', 'good'); },
  mark(sel) { document.querySelectorAll('.gp').forEach(e => e.classList.remove('gp')); if (sel) document.querySelectorAll(sel).forEach(e => e.classList.add('gp')); },
  draw(ok) {
    const s = this.steps[this.i], n = this.steps.length, last = this.i === n - 1, b = $('guide');
    b.innerHTML = `<div class="gh"><b>${s.t}</b><span>${this.i + 1} of ${n}</span></div><p>${s.x}</p>${s.go ? `<p class="do${ok ? ' ok' : ''}">${ok ? 'Done' : s.go}</p>` : ''}<div class="gb"><button data-g="end">Close guide</button><button data-g="next" class="${ok || !s.k ? 'pri' : ''}">${last ? 'Finish' : s.k && !ok ? 'Skip' : 'Next'}</button></div>`;
    b.classList.add('on'); document.documentElement.style.setProperty('--gh', b.offsetHeight + 'px');
    b.querySelector('[data-g=end]').onclick = () => this.end(false); b.querySelector('[data-g=next]').onclick = () => this.go(this.i + 1);
  },
  // the player did something: tick the step off and move on by itself
  did(k) { if (!this.on || this.wait || this.steps[this.i].k !== k) return; this.mark(null); this.draw(true); const i = this.i; this.wait = setTimeout(() => this.next(i), 1300); },
  // not while a page or decision card is open: the next step waits behind it
  next(i) { if (this.i !== i) return; if ($('modal').classList.contains('show') || UI.cardOpen) { this.wait = setTimeout(() => this.next(i), 400); return; } this.go(i + 1); },
};
{
  const sh = showHex; showHex = function (h) { sh(h); if (h >= 0) Guide.did('hex'); };
  const ss = showSel; showSel = function () { ss(); if (R.sel.size) Guide.did('hex'); };   // a stack tapped by chance counts too: brigades come next
  const ot = orderTo; orderTo = function (h, preview, sure) { const r = ot(h, preview, sure); if (!preview && r) Guide.did('order'); return r; };
  const cd = countryDialog; countryDialog = function (c, f) { cd(c, f); if (c !== G.player) Guide.did('country'); };
  const op = UI.open; UI.open = function (t, sec) { op.call(this, t, sec); if (this.tab === 'economy' || this.tab === 'society') Guide.did('home'); if (this.tab === 'events') Guide.did('journal'); };
  const sp = setSpeed; setSpeed = function (s) { sp(s); if (s > 0) Guide.did('time'); };
  const rs = UI.reset; UI.reset = function () { rs.call(this); if (Guide.on) { Guide.i = -1; Guide.mark(null); $('guide').classList.remove('on'); clearTimeout(Guide.wait); Guide.wait = 0; } };
  ACT.guide = () => Guide.start(0);
}
