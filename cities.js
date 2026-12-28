/* Europe 2026: new names for cities we take. Only the name changes, no rule reads it.
   data/citynames.json has the names that the peoples of Europe use for each other's cities: { language: { name on the map: name in that language } }.
   A name in the save, G.cities[hex] = { n, c }, counts as long as the country that gave it owns the city. Without that country the old name is back */
'use strict';

const Cities = {
  MAX: 24,
  // every name as the map has it, before another game is opened
  plain() { for (const p of M.places) if (p.n0 != null) { p.n = p.n0; delete p.n0; } for (const d of M.districts) if (d.n0 != null) { d.n = d.n0; delete d.n0; } },
  apply() {
    this.plain();
    for (const h in G.cities || {}) {
      const p = M.placeAt.get(+h), x = G.cities[h], d = M.districts[M.district[+h]]; if (!p || G.owner[h] !== x.c) continue;
      if (d && d.n === p.n) { d.n0 = d.n; d.n = x.n; } p.n0 = p.n; p.n = x.n;   // the district around a city has its name
    }
    this.key = this.now(); dirtyMap = true;
  },
  now() { let k = ''; for (const h in G.cities || {}) k += h + ':' + G.owner[h] + ','; return k; },
  daily() { if (G.cities && this.key !== this.now()) this.apply(); },
  old(p) { return p.n0 ?? p.n; },
  // a city that we own and hold and that was not ours at the start
  can(h) { const P = G.player; return M.placeAt.has(h) && G.owner[h] === P && G.ctrl[h] === P && M.country[h] !== P; },
  // what our people call it, or ''
  ours(h) {
    const D = DATA.citynames, k = (M.cultures[natCul(G.player)] || {}).names, l = D[D.sameAs[k] || k] || {}, n = this.old(M.placeAt.get(h));
    return l[`${n} ${M.countries[M.country[h]].a3}`] || l[n] || '';
  },
  // letters, numbers and the signs that names have
  clean(t) { return String(t).normalize('NFC').replace(/[^\p{L}\p{M}\d .'’\-/]/gu, '').replace(/\s+/g, ' ').trim().slice(0, this.MAX).trim(); },
  // an empty name, or the old one: the old name is back
  name(h, t) {
    const p = M.placeAt.get(h), was = p.n, n = this.clean(t), all = { ...G.cities }; delete all[h]; if (n && n !== this.old(p)) all[h] = { n, c: G.player };
    G.cities = all; this.apply(); if (p.n !== was) logMsg(`${was} is now called ${p.n}`, 'info', h); return p.n;
  },
};

// the window with the names. h: the hex of the city
function cityDialog(h) {
  const p = M.placeAt.get(h), old = Cities.old(p), ours = Cities.ours(h), l = [];
  if (ours && ours !== p.n) l.push([ours, `Its name in ${culName(natCul(G.player)).replace(/ \(.*/, '')}`]); if (p.n !== old) l.push([old, 'The name it had before']);
  UI.dialog(`<h2>A new name for ${esc(p.n)}</h2><p class="muted">Only the name changes. If we lose the city, its old name comes back.</p>${l.map(([n, t], i) => `<button class="opt" data-i="${i}"><b>${esc(n)}</b><span>${esc(t)}</span></button>`).join('')}
    <div class="nm-in"><input type="text" maxlength="${Cities.MAX}" placeholder="Your own name" aria-label="Your own name" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="pri" disabled>Give name</button></div>`, box => {
    const t = box.querySelector('.nm-in input'), b = box.querySelector('.nm-in button');
    const give = n => { const was = p.n; t.blur(); UI.closeDialog(); if (!Cities.can(h)) return; const now = Cities.name(h, n); R.ovDirty = true; if (R.selHex === h) showHex(h); if (now !== was) Slip.show({ d: G.day, t: `${was} is now ${now}`, l: [], note: null, h }, { own: true, key: 'city' + h }); };
    box.querySelectorAll('[data-i]').forEach(x => { x.onclick = () => give(l[+x.dataset.i][0]); });
    t.oninput = () => { b.disabled = !Cities.clean(t.value); }; b.onclick = () => give(t.value); t.onkeydown = e => { if (e.key === 'Enter' && !b.disabled) give(t.value); };
    t.onblur = () => scrollTo(0, 0);   // the keyboard of the phone pushes the page up, and leaves it there
  });
}
