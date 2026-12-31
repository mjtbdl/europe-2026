/* Europe 2026: the hand on the map. Flick and glide, double tap, looking around while a card is open, and the view that comes back when the game is opened again.
   Loaded after ui.js, which has the fingers themselves (setupInput) and the loop */
'use strict';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The map moves by itself: it glides on after a flick, or comes closer after a double tap. The loop asks for the next step before each picture.
// A finger on the screen ends it, and so does anything else that moves the map
const Glide = {
  on: false, SLOW: 325, ZOOM: 200, GO: 320, trail: [],
  // the way of the finger in the last moments
  mark(x, y) { const t = performance.now(); this.trail.push([t, x, y]); while (this.trail.length > 2 && t - this.trail[0][0] > 80) this.trail.shift(); },
  flick() {
    const l = this.trail, a = l[0], b = l[l.length - 1]; this.trail = []; if (l.length < 2 || calm() || performance.now() - b[0] > 50) return;   // the finger had stopped before it left
    const dt = Math.max(8, b[0] - a[0]), v = Math.hypot(b[1] - a[1], b[2] - a[2]) / dt, k = Math.min(1, 3 / v) / dt; if (v < 0.2) return;
    this.start({ vx: (b[1] - a[1]) * k, vy: (b[2] - a[2]) * k });
  },
  // x, y: the place on the screen (CSS px) that stays where it is
  closer(x, y) { const f = Math.min(2, View.maxS / View.s); if (f < 1.01) return; if (calm()) return zoomAt(x * View.dpr, y * View.dpr, f); this.start({ x, y, f, u: 0 }); },
  // the map moves to the left by so many device pixels
  aside(d) { if (calm()) { View.x += d / View.s; clampView(); R.dirty = true; return wake(); } this.start({ d, u: 0 }); },
  // to = [x, y, scale] of the view: a short way there. Gives back the place where it will end
  to(v) { const o = [View.x, View.y, View.s]; [View.x, View.y, View.s] = v; clampView(); v = [View.x, View.y, View.s]; R.dirty = R.jump = true; if (calm()) { this.stop(); wake(); return v; } [View.x, View.y, View.s] = o; this.start({ to: v, from: o, u: 0 }); return v; },
  // the view as it is, or where a glide is about to end, and whether nobody has moved the map since it went to a
  view() { return this.on && this.m.to ? [...this.m.to] : [View.x, View.y, View.s]; },
  stayed(a) { return (this.on && this.m.to === a) || [View.x, View.y, View.s].every((v, i) => Math.abs(v - a[i]) < 1e-6); },
  start(m) { this.m = m; this.on = true; this.t = performance.now(); this.keep(); wake(); },
  keep() { this.at = [View.x, View.y, View.s]; },
  stop() { const was = this.on; this.on = false; this.trail = []; return was; },
  step() {
    if (!this.on) return; const m = this.m, now = performance.now(), dt = Math.min(50, now - this.t), a = this.at; this.t = now; if (a[0] !== View.x || a[1] !== View.y || a[2] !== View.s) return this.stop();
    if (m.to) {   // the middle of the screen goes straight, the scale by equal steps
      const u = m.u = Math.min(1, m.u + dt / this.GO), e = u * u * (3 - 2 * u), [a0, b0, s0] = m.from, [a1, b1, s1] = m.to, s = s0 * (s1 / s0) ** e, W = View.w / 2, H = View.h / 2, x = a0 + W / s0 + (a1 + W / s1 - a0 - W / s0) * e, y = b0 + H / s0 + (b1 + H / s1 - b0 - H / s0) * e;
      if (u >= 1) { [View.x, View.y, View.s] = m.to; this.stop(); R.ovDirty = true; } else { View.s = s; View.x = x - W / s; View.y = y - H / s; clampView(); } R.dirty = true; return this.keep();
    }
    if (m.f) { const e = u => 1 - (1 - u) ** 3, u = Math.min(1, m.u + dt / this.ZOOM); zoomAt(m.x * View.dpr, m.y * View.dpr, m.f ** (e(u) - e(m.u))); m.u = u; if (u >= 1) this.stop(); return this.keep(); }
    if (m.d) { const e = u => 1 - (1 - u) ** 3, u = Math.min(1, m.u + dt / this.ZOOM); View.x += m.d * (e(u) - e(m.u)) / View.s; clampView(); R.dirty = true; m.u = u; if (u >= 1) { this.stop(); R.ovDirty = true; } return this.keep(); }
    const k = Math.exp(-dt / this.SLOW), way = this.SLOW * (1 - k) * View.dpr / View.s, x = View.x - m.vx * way, y = View.y - m.vy * way; View.x = x; View.y = y; clampView(); R.dirty = true;
    if (View.x !== x) m.vx = 0; if (View.y !== y) m.vy = 0; m.vx *= k; m.vy *= k; this.keep(); if (Math.hypot(m.vx, m.vy) < 0.02) { this.stop(); R.ovDirty = true; }   // at the edge of the map it stops
  },
};

/* One tap or two. The first tap acts at once, and a second one at the same place takes that back and brings the map closer. Only a tap that puts
   something over that place (a page, a card at the right) waits to see if a second one comes */
const Twice = {
  MS: 260, NEAR: 30, last: null, wait: null,
  // a finger goes down. True: it may be the second tap
  down(x, y) {
    const l = this.last, two = !!l && performance.now() - l.t < this.MS + 40 && Math.hypot(x - l.x, y - l.y) < this.NEAR; clearTimeout(this.timer);
    if (!two) { this.last = null; this.now(); } return two;
  },
  now() { const f = this.wait; this.wait = null; if (f) f(); },
  // act: what one tap does. late: it covers the place. back: what a second tap takes back
  tap(x, y, act, late, back) {
    this.last = { x, y, t: performance.now(), back, view: 0 }; if (late) { this.wait = act; this.timer = setTimeout(() => this.now(), this.MS); return; }
    act(); if (this.last) this.last.view = [View.x, View.y, View.s].join();
  },
  second(x, y) { const l = this.last; this.last = null; if (this.wait) this.wait = null; else if (l && l.back) l.back(); Glide.closer(x, y); },
  // the tap itself moved the map, or it chose brigades: then the next tap is a tap of its own
  fits() { const l = this.last; return !!this.wait || !!l && !R.sel.size && l.view === [View.x, View.y, View.s].join(); },
};

/* While a card or a page is open the map can still be moved, brought closer and shown in its other kinds. On a decision card the key with the map
   puts the card aside: then the whole map is free, and a tap says what is there. Orders wait until the decision is made */
const Aside = {
  // a card or a page stands over the map. Not the wide card at the end of a war, which leaves no map
  open: () => $('modal').classList.contains('show') && !$('mbox').classList.contains('big'),
  on: () => $('modal').classList.contains('fold'),
  fold() { if (!UI.cardOpen) return; const m = $('modal'); m.classList.add('fold'); $('mback').classList.add('on'); UI.pops(null); if (UI.tab) UI.close(); hideCard(); R.selHex = -1; R.ovDirty = true; wake(); },
  // the card is there again, exactly as it was left
  back() { if (!this.on()) return; this.off(); UI.openedAt = performance.now(); hideCard(); R.selHex = -1; if (R.sel.size) showSel(); dirtyMap = true; wake(); },
  off() { $('modal').classList.remove('fold'); $('mback').classList.remove('on'); },
  // a tap on the map while something is open: a name opens that country, a place says what it is, beside a page the tap closes it
  tap(c, h) {
    if (performance.now() - UI.openedAt < 350) return; if (c >= 0) { UI.cdTab = null; if (this.on()) { hideCard(); R.selHex = -1; } return countryDialog(c); }
    if (this.on()) { const land = h >= 0 && M.ctype[h] === 2; R.selHex = land ? h : -1; dirtyMap = true; if (land) showHex(h); else hideCard(); } else if (!UI.cardOpen) UI.closeDialog();
  },
};

/* The game opens where it was left: the same place in the middle, as near, and the same kind of map. It is written down when the map has come to rest */
const Here = {
  KEY: STORE + '-view', key: '',
  keep() {
    if (!G || Start.on || Glide.on || ptrs.size || R.preview || PeaceUI.view) return; const [x, y, s] = Look.was || Wanted.was || [View.x, View.y, View.s];   // a decision showed its place: the view from before is ours
    const v = [G.created, Math.round(x + View.w / 2 / s), Math.round(y + View.h / 2 / s), +(s / View.dpr).toFixed(4), View.mode], k = v.join(); if (k === this.key) return; this.key = k; try { localStorage.setItem(this.KEY, JSON.stringify(v)); } catch (e) { }
  },
  // true: the view of this game is back
  back() {
    let v = null; try { v = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { } if (!Array.isArray(v) || v[0] !== G.created || !v.slice(1).every(Number.isFinite)) return false;
    View.s = Math.max(View.minS, Math.min(View.maxS, v[3] * View.dpr)); View.x = v[1] - View.w / 2 / View.s; View.y = v[2] - View.h / 2 / View.s; clampView(); setMode(MODES[v[4]] ? v[4] : 0); R.dirty = R.jump = true; return true;
  },
};
