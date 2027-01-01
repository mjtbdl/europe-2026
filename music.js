/* Europe 2026 — music: quiet tracks in the background, calm ones and others while our country is at war, with silence between them */
'use strict';

const Music = {
  LIST: { calm: ['calm-1', 'calm-2'], war: ['war-1', 'war-2'] },
  STORE: 'eu2026music-1',          // where fetched tracks stay on the phone. Not "eu2026-...": sw.js clears those with every version
  LOUD: 0.6, FADE: 4,              // volume; seconds to fade when the mood changes
  GAP: [60, 120], FIRST: 4,        // seconds of silence between two tracks, and before the first one
  on: true, ctx: null, out: null, src: null, mood: '', name: '', turn: { calm: 0, war: 0 }, next: 0, busy: 0, timer: 0,
  init() {
    try { this.on = localStorage.getItem(STORE + '-music') !== '0'; } catch (e) { }
    // a phone lets a page play only after a finger has touched it
    for (const k of ['click', 'touchend']) addEventListener(k, () => this.touch(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.seen());
  },
  set(v) {
    this.on = v; try { localStorage.setItem(STORE + '-music', v ? '1' : '0'); } catch (e) { }
    if (v) { this.touch(); this.mood = this.want(); this.next = 0; if (this.ctx) this.look(); } else this.stop(0.6);
  },
  // the mood of now: nothing on the start screen
  want() { return !this.on || !G || Start.on ? '' : G.wars.some(w => w.a === G.player || w.b === G.player) ? 'war' : 'calm'; },
  touch() {
    if (!this.on) return;
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { }   // iPhone: other music goes on, and the silent switch counts
      try { this.ctx = new A(); } catch (e) { return; }
      this.seen();
    }
    if (this.ctx.state !== 'running' && (this.src || !this.woken)) { this.woken = true; this.run(true); }
  },
  seen() { clearInterval(this.timer); if (!this.ctx) return; if (document.hidden) this.run(false); else { this.timer = setInterval(() => this.look(), 1000); if (this.src) this.run(true); } },
  // the sound system costs battery even when silent: it only runs while a track plays
  run(v) { try { const p = v ? this.ctx.resume() : this.ctx.suspend(); if (p && p.catch) p.catch(() => { }); } catch (e) { } },
  look() {
    const m = this.want(), now = Date.now();
    if (m !== this.mood) { const first = !this.mood; this.mood = m; this.busy++; this.loading = false; this.stop(this.FADE); this.next = now + 1000 * (first ? this.FIRST : this.FADE + 1); return; }
    if (m && !this.src && !this.loading && now >= this.next) this.play(m);
  },
  async play(m) {
    const id = ++this.busy, l = this.LIST[m], n = l[this.turn[m]++ % l.length]; this.loading = true;
    try {
      const buf = await this.sound(n); if (id !== this.busy || !this.on || document.hidden) return;
      const a = this.ctx, src = a.createBufferSource(), out = a.createGain(); src.buffer = buf; src.connect(out); out.connect(a.destination); out.gain.value = this.LOUD;
      src.onended = () => { out.disconnect(); if (this.src !== src) return; this.src = this.out = null; this.name = ''; this.rest(); this.run(false); };
      this.src = src; this.out = out; this.name = n; this.run(true); src.start();
    } catch (e) { if (id === this.busy) this.rest(); }   // no internet and not on the phone yet: silence, and a new try later
    finally { if (id === this.busy) this.loading = false; }
  },
  rest() { const [a, b] = this.GAP; this.next = Date.now() + 1000 * (a + (b - a) * (Date.now() % 1000) / 1000); },
  stop(s) {
    this.busy++; this.loading = false; const { src, out, ctx } = this; if (!src) return; this.src = this.out = null; this.name = '';
    try { const t = ctx.currentTime; out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + s); src.stop(t + s); } catch (e) { }
    src.onended = () => { out.disconnect(); if (!this.src) this.run(false); };
  },
  async sound(n) {
    const url = `music/${n}.mp3`; let box = null, r = null;
    try { box = await caches.open(this.STORE); r = await box.match(url); } catch (e) { }
    if (!r) {
      r = await fetch(url); if (r.status !== 200) throw new Error(url);
      if (box) { try { await box.put(url, r.clone()); for (const k of await caches.keys()) if (k.startsWith('eu2026music') && k !== this.STORE) caches.delete(k); } catch (e) { } }
    }
    const data = await r.arrayBuffer(), O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    // unpacked at 24 kHz a track takes half the memory, and nothing in these tracks is higher
    try { return await new O(2, 1, 24000).decodeAudioData(data.slice(0)); } catch (e) { return this.ctx.decodeAudioData(data); }
  },
};
if (typeof document !== 'undefined' && typeof addEventListener === 'function') Music.init();
