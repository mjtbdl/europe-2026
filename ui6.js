/* Europe 2026: the screens for deals and pressure (version 3.1): one sheet to put together a deal, an ultimatum or a call for help,
   the crises that go on, who would join our sanctions, and what runs between us and others. The rules are in deals.js and pressure.js */
'use strict';

// a sum of points as a verdict, with what counts most below it
const Verdict = {
  // the same in one line, for the top of a sheet
  line: (L, yes, no) => { const s = Causes.sum(L); return `<p style="margin:2px 0 0"><b class="${s > 0 ? 'good' : 'bad'}">${s > 0 ? yes : no}</b> (${WhyUI.num(s) || 0})</p>`; },
  html(L, yes, no, most = 7) {
    const s = Causes.sum(L), l = [...L].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), rest = l.slice(most).reduce((x, y) => x + y[1], 0); return `<p style="margin-top:10px"><b class="${s > 0 ? 'good' : 'bad'}">${s > 0 ? yes : no}</b>. Together ${WhyUI.num(s) || '0'} points, above 0 means yes.</p>${WhyUI.list([...l.slice(0, most), ...(Math.abs(rest) >= 0.5 ? [['Everything else', rest]] : [])])}`;
  },
};

// a district by the name that the list shows: a region that is one district goes by the name of the region
const landName = d => { const l = Peace.distHexes(d), r = l.length ? M.region[l[0]] : -1; if (!landName.m || landName.of !== M) { landName.of = M; const m = landName.m = new Map(); for (const h of M.playable) { let s = m.get(M.region[h]); if (!s) m.set(M.region[h], s = new Set()); s.add(M.district[h]); } } return r >= 0 && landName.m.get(r).size === 1 ? M.regions[r].n : (M.districts[d] || { n: '?' }).n; };

/* ---------------------------------------------------------------- the land of a demand or a deal on the map, while the sheet or the card is open: striped in the colour of
   the country that would get it, as taken land in a war. The region that is open in the list, not chosen yet, has thin stripes, as land that was taken only now. The view goes there, and back when the sheet closes */
const Wanted = {
  was: null, at: null, c: -1, tab: null,
  // the hexes of one thing: for a deal only what the giver really holds, for land that must be won first all that the owner has
  hexes: (it, own, won) => (won ? it.d.flatMap(d => Peace.distHexes(d)).filter(h => G.owner[h] === own) : Deal.hexes(it, own)),
  // S: the sheet. look: hexes of the open region, not chosen. to: who would get them. go: hexes to move to, or nothing
  show(S, look, to, go) {
    const land = new Map(); for (const side of ['A', 'B']) { const [, t, own] = Terms.ends(side); for (const it of S.D[side]) if (it.k === 'land' || it.k === 'promise') for (const h of this.hexes(it, it.k === 'promise' ? it.x : own, it.k === 'promise' || S.mode === 'call')) land.set(h, t); }
    this.lay(land, look, to, go);
  },
  // the land that an ultimatum to us asks for, in the colour of the country that sent it
  crisis(x) { const land = new Map(); for (const it of x.B) if (it.k === 'land') for (const h of Deal.hexes(it, x.b)) land.set(h, x.a); if (land.size) this.lay(land, [], -1, [...land.keys()]); },
  // the same for a decision card. The land is found through its answers, which a save keeps. True: some land is striped
  card(ev) {
    const land = new Map(), put = (hs, to) => { for (const h of hs) land.set(h, to); }, deal = (D, won) => { for (const [L, f, t] of [[D.A, D.a, D.b], [D.B, D.b, D.a]]) for (const it of L || []) if (it.k === 'land') put(Deal.hexes(it, f), t); else if (it.k === 'promise') put(this.hexes(it, it.x, 1), t); };
    for (const o of ev.options) {
      const [k, a, b, c] = (o.fn && o.fn.deed) || [], x = k === 'crisisAnswer' || k === 'stand' ? Crisis.get(a) : null, cl = k === 'claimPath' || k === 'refuseVote' ? G.dip.claims.find(q => q.id === a) : null;
      if (x) deal({ a: x.a, b: x.b, B: x.B }); else if (cl) put(claimHexes(cl), cl.c); else if (k === 'crisisTake') deal({ a, b, B: c }); else if (k === 'dealSign') deal(a); else if (k === 'landBack') put(c, a); else if (k === 'promise') deal({ a: G.player, b: a, A: b }); if (land.size) break;
    }
    if (land.size) this.lay(land, [], -1, [...land.keys()]); return land.size > 0;
  },
  // the window of a country: the map goes there, unless its capital is in sight. Under Claims the claimed land is striped. Its other tabs leave the map alone
  country(c) {
    const box = $('mbox'), on = box.querySelector('.ctabs button.on'), tab = on ? on.dataset.t : '', land = new Map(), P = G.player, first = this.c !== c; if (!first && this.tab === tab) return;
    if (tab === 'Claims') for (const cl of G.dip.claims) if ((cl.c === P && cl.t === c) || (cl.c === c && cl.t === P)) for (const h of claimHexes(cl)) land.set(h, cl.c);
    if (land.size || R.want) this.lay(land, [], -1, [...land.keys()]); if (first && !land.size) { const l = this.main(c); if (l.length) this.fit(l, M.countries[c].cap); } this.c = c; this.tab = tab;
  },
  // its land in one piece with the capital, without what lies far away
  main(c) { const h0 = M.countries[c].cap, l = [h0], S = new Set(l); if (G.owner[h0] !== c) return M.playable.filter(h => G.owner[h] === c); for (const h of l) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && !S.has(j) && G.owner[j] === c) { S.add(j); l.push(j); } } return l; },
  // land: hex -> who would get it
  lay(land, look, to, go) {
    R.want = land.size ? land : null; const byHex = [1, 2, 3, 4, 6].includes(View.mode), hi = byHex ? [...land.keys(), ...look] : []; R.hi = hi.length ? hi : null; R.lit = look.length ? new Map(look.map(h => [h, to])) : null;   // a map with a colour for each hex has no stripes
    dirtyMap = true; if (go && go.length) this.fit(go); wake();
  },
  // the land in the middle of the free part of the screen, with some country round it. If it can be seen well already, the map stays
  // eye: one hex that is enough to be seen, for a whole country
  fit(hs, eye = -1) {
    const d = View.dpr, x0 = $('sp0').offsetLeft, x1 = $('mbox').offsetLeft - 6, y0 = 36, y1 = View.h / d - 64; if (x1 - x0 < 80) return;
    let a = 1e9, b = 1e9, e = -1e9, f = -1e9; for (const h of hs) { const x = hx(h), y = hy(h); a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); }
    const r = M.HEX * 0.6, near = ZOOM.near * 1.3 * d, all = Math.min((x1 - x0) * d / (e - a + 6 * M.HEX), (y1 - y0) * d / (f - b + 4 * M.HEX)), s = Math.max(View.minS, Math.min(View.maxS, near, all)), at = (x, y) => w2s(x, y).map(v => v / d), [p, q] = at(a - r, b - r), [u, v] = at(e + r, f + r);
    if (eye >= 0) { const [ex, ey] = at(hx(eye), hy(eye)); if (ex > x0 + 24 && ex < x1 - 24 && ey > y0 + 24 && ey < y1 - 24) return; }
    if (p > x0 && u < x1 && q > y0 && v < y1 && View.s > s * 0.7) return;
    const k = View.s > s && View.s <= Math.min(all, near * 2) ? View.s : s, to = [(a + e) / 2 - (x0 + x1) / 2 * d / k, (b + f) / 2 - (y0 + y1) / 2 * d / k, k];
    if (this.at && !Glide.stayed(this.at)) this.was = null; this.was = this.was || Glide.view(); this.at = Glide.to(to);
  },
  // an ultimatum that runs: its land stays striped, while no window shows something else
  hold(x) {
    if (!x) { if (this.held && R.want === this.held) this.clear(); this.held = null; return; } if (R.want || R.lit || R.preview || R.hi || $('modal').classList.contains('show') || $('deal').classList.contains('on') || [1, 2, 3, 4, 6].includes(View.mode)) return;
    const land = new Map(); for (const it of x.B) if (it.k === 'land') for (const h of Deal.hexes(it, x.b)) land.set(h, x.a); if (land.size) { this.lay(land, [], -1); this.held = R.want; }
  },
  // another window over it: no stripes, but the map stays where it is until everything is closed
  clear() { this.tab = null; if (R.want || R.lit || R.hi) { R.want = R.lit = R.hi = null; dirtyMap = true; } },
  // everything is closed. The view comes back if no finger has moved the map
  off() { this.clear(); this.c = -1; const w = this.was, a = this.at; this.was = this.at = null; if (w && a && Glide.stayed(a)) Glide.to(w); wake(); },
};

/* ---------------------------------------------------------------- the sheet. S: { mode: 'deal' | 'ultimatum' | 'call', D: { a: us, b: them, A, B }, foe, what: 'fight' | 'money', pick: { side, k } while something is chosen } */
const Terms = {
  s: null, STEPS: [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10], GAS: [5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 600, 800], YEARS: [0, 1, 3, 5, 10],
  NAME: { land: 'Land', promise: 'Promise land of others', money: 'Money', gas: 'Gas', pass: 'Passage', recog: 'Recognition', drop: 'Give up claims', unsanc: 'End sanctions', leave: 'Leave a country alone' },
  open(mode, c, o = {}) { const P = G.player; this.s = { mode, D: { a: P, b: c, A: [], B: [] }, what: 'fight', ...o }; this.go = 'all'; this.draw(); },
  // a deal that somebody offered, from our side
  change(D) { const P = G.player, turn = D.b === P; this.s = { mode: 'deal', D: turn ? { ...(D.secret ? { secret: 1 } : {}), a: P, b: D.a, A: D.B.map(x => ({ ...x })), B: D.A.map(x => ({ ...x })) } : { ...D, A: D.A.map(x => ({ ...x })), B: D.B.map(x => ({ ...x })) } }; this.go = 'all'; this.draw(); },
  ends(side) { const { D, mode, foe } = this.s; return side === 'A' ? [D.a, D.b, mode === 'call' ? foe : D.a] : [D.b, D.a, D.b]; },   // who gives, who gets, whose land it is
  // the states whose independence can be recognised by f, and the countries that f could leave alone
  // the countries whose land f could promise to t
  owners(f, t) { const s = new Set([...enemiesOf(f), ...Ambition.targets(f), ...Pol.neighbours(f), ...Pol.neighbours(t)]); return [...s].filter(x => x !== f && x !== t && isState(x)); },
  states(f) { const l = []; for (let x = 0; x < NC(); x++) if (G.ec[x] && Deal.parent(x) >= 0 && !Deal.no({ k: 'recog', x }, f, this.s.D.a === f ? this.s.D.b : this.s.D.a)) l.push(x); return l; },
  alone(f, t) { const s = new Set(enemiesOf(f)); for (const x of G.dip.claims) if (x.c === f) s.add(x.t); for (const x of G.dip.fp || []) if (x.a === f) s.add(x.b); else if (x.b === f) s.add(x.a); for (const x of Ambition.targets(f)) s.add(x); return [...s].filter(x => isState(x) && !Deal.no({ k: 'leave', x }, f, t)); },
  kinds(side) {
    const { mode, D, what } = this.s, [f, t, own] = this.ends(side), has = k => D[side].some(x => x.k === k); if (mode === 'call') return ['money', ...(what === 'fight' ? ['land'] : [])].filter(k => !has(k));
    return Deal.KINDS.filter(k => (!has(k) || k === 'leave' || k === 'promise') && (k === 'land' ? Deal.districts(own).size > 1 : k === 'promise' ? !(side === 'A' && mode === 'ultimatum') && this.owners(f, t).length : k === 'money' ? !(side === 'A' ? D.B : D.A).some(x => x.k === 'money' && !x.y) : k === 'gas' ? Deal.spare(f) >= 1 : k === 'recog' ? this.states(f).length : k === 'leave' ? this.alone(f, t).length && !(side === 'A' && mode === 'ultimatum') : !Deal.no({ k, y: 1 }, f, t)));
  },
  add(side, k) {
    const S = this.s, [f, t] = this.ends(side), l = S.D[side], g = G.ec[f].gdp; if (['land', 'promise', 'recog', 'leave'].includes(k)) { S.pick = { side, k }; return this.draw(true); }
    l.push(k === 'money' ? { k, v: this.cash(f, 5, 0), y: 0 } : k === 'gas' ? { k, v: Math.min(Deal.spare(f), 20), y: 5 } : k === 'pass' ? { k, y: 1 } : { k }); this.draw();
  },
  cash(f, i, y) { const v = Math.min(G.ec[f].gdp * this.STEPS[i] / 100, Deal.most(f, y)); return +v.toPrecision(2); },
  // one step more or less of money or gas
  step(side, i, up) {
    const it = this.s.D[side][i], [f] = this.ends(side); if (it.k === 'money') { const g = G.ec[f].gdp / 100, n = this.STEPS.findIndex(s => s * g >= it.v * 0.97), j = Math.max(0, Math.min(this.STEPS.length - 1, (n < 0 ? this.STEPS.length - 1 : n) + up)); it.v = this.cash(f, j, it.y); } else { const n = this.GAS.findIndex(s => s >= it.v), j = Math.max(0, Math.min(this.GAS.length - 1, (n < 0 ? this.GAS.length - 1 : n) + up)); it.v = Math.min(this.GAS[j], Math.max(1, Deal.spare(f))); } this.draw();
  },
  year(side, i) { const it = this.s.D[side][i], l = it.k === 'money' && this.s.mode !== 'call' ? this.YEARS : it.k === 'pass' ? [1, 3, 5] : [3, 5, 10], [f] = this.ends(side); it.y = l[(l.indexOf(it.y) + 1) % l.length]; if (it.k === 'money') it.v = +Math.min(it.v, Deal.most(f, it.y)).toPrecision(2); this.draw(); },

  item(side, it, i) {
    const [f, t, own] = this.ends(side), mode = this.s.mode, no = mode === 'call' && it.k === 'land' ? '' : Deal.no(it, f, t), ld = it.k === 'land', txt = ld ? `Land: ${it.d.length} district${it.d.length > 1 ? 's' : ''}, ${hexesTxt(Deal.hexes(it, own).length || Wanted.hexes(it, own, 1).length)}` : Deal.text(it, f, t), pm = it.k === 'money' || it.k === 'gas', yr = pm && !(mode === 'call') || it.k === 'pass';
    return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(txt)}</b>${no ? `<small class="bad">${esc(no)}.</small>` : it.k === 'money' ? `<small>${(100 * it.v / G.ec[f].gdp).toFixed(it.v / G.ec[f].gdp < 0.001 ? 2 : 1)}% of ${f === G.player ? 'our' : 'their'} output</small>` : it.k === 'gas' ? `<small>Worth ${money(it.v * Deal.unit(t))} a year. They have ${f === G.player ? 'and we have' : ''} ${Deal.spare(f)} to spare</small>`.replace('They have and we have', 'We have') : ''}</div><button data-t="del" data-s="${side}" data-i="${i}" aria-label="Take it out">✕</button>
      ${pm || yr || it.k === 'land' ? `<div class="btns" style="width:100%;margin:2px 0 0">${pm ? `<button data-t="less" data-s="${side}" data-i="${i}">Less</button><button data-t="more" data-s="${side}" data-i="${i}">More</button>` : ''}${yr ? `<button data-t="year" data-s="${side}" data-i="${i}">${it.y ? `${it.y} year${it.y > 1 ? 's' : ''}` : 'At once'}</button>` : ''}${ld ? `${it.d.slice(0, 8).map(d => `<button data-t="undist" data-s="${side}" data-i="${i}" data-k="${d}" aria-label="Take out ${esc(landName(d))}">${esc(landName(d))} ✕</button>`).join('')}<button data-t="land" data-s="${side}">${it.d.length > 8 ? `${it.d.length - 8} more, + More land` : '+ More land'}</button>` : ''}</div>` : ''}</div>`;
  },
  side(side, title) { const l = this.s.D[side], k = this.kinds(side); return `<h3 class="dh">${title}</h3>${l.length ? l.map((x, i) => this.item(side, x, i)).join('') : '<div class="muted">Nothing yet.</div>'}${k.length ? `<div class="btns">${k.map(x => `<button data-t="add" data-s="${side}" data-k="${x}">+ ${this.NAME[x]}</button>`).join('')}</div>` : ''}`; },
  html() {
    const S = this.s, { mode, D, foe } = S, c = D.b, C = esc(cname(c)), P = G.player; if (S.pick) return this.chooser();
    if (mode === 'deal') {
      const r = Deal.ask(c, D), busy = Ops.find(o => o.k === 'deal' && o.c === P && o.t === c), eff = Deal.effect(D), fav = Fav.text(c);
      return `<h2>${flag(c)}Deal with ${C}</h2>${r.no ? '' : Verdict.line(r.L, 'They would sign', 'They would refuse')}${fav ? `<p class="muted">${esc(fav)}.</p>` : ''}${this.side('A', 'We give')}${this.side('B', 'They give')}${SecretUI.row()}${r.no ? `<p class="muted" style="margin-top:10px">${esc(r.no)}.</p>` : Verdict.html(r.L, 'They would sign', 'They would refuse')}${eff ? `<p class="muted">For us: ${esc(eff)}</p>` : ''}
        ${!r.no && !r.ok ? `<button class="opt" data-t="price"><b>What would they want?</b><span>Finds the smallest payment with which they sign.</span></button>` : ''}${Cards.foot('data-t="quit"', 'data-t="send"', 'Send the envoy', busy ? `Our envoy is there already: ${daysTxt(Ops.left(busy))}` : r.no ? ' ' : '')}`;
    }
    if (mode === 'ultimatum') {
      const why = Crisis.blocked(P, c) || (D.B.length ? D.B.map(x => Deal.no(x, c, P)).find(Boolean) : 'Choose what we demand'), x = { a: P, b: c, B: D.B, S: {} };
      return `<h2>${flag(c)}Ultimatum to ${C}</h2>${why ? '' : Verdict.line(Crisis.why(x), 'They would give in today', 'They would refuse today')}<p class="muted">"Do it, or we fight." About ${CRISISV.days} days in which both sides look for supporters. If they refuse and we do nothing, our next threat is believed less.</p>${this.side('B', 'We demand')}${why ? `<p class="muted" style="margin-top:10px">${esc(why)}.</p>` : Verdict.html(Crisis.why(x), 'They would give in today', 'They would refuse today')}
        <p class="muted">Sending it: relations −15, tension +3.${Pol.nap(P, c) ? ` It breaks our non-aggression pact: trust in our word −${TRUSTV.pact}.` : ''} Brigades at their border and countries that stand with us make it more believable. Later it is no surprise attack.</p>${Cards.foot('data-t="quit"', 'data-t="ult"', 'Send the ultimatum', why ? ' ' : '', 'warn')}`;
    }
    const w = S.what, why = Call.no(c, P, foe, w), busy = Ops.find(o => o.k === 'call' && o.c === P && o.t === c), L = why ? [] : Call.why(c, P, foe, w, D.A), foes = enemiesOf(P).filter(isState);
    return `<h2>${flag(c)}Ask ${C} for help</h2>${why ? '' : Verdict.line(L, w === 'fight' ? 'They would join' : 'They would pay', 'They would refuse')}<div class="btns"><button data-t="what" data-k="fight" class="${w === 'fight' ? 'pri' : ''}">Join the war</button><button data-t="what" data-k="money" class="${w === 'money' ? 'pri' : ''}">Send money</button></div>${foes.length > 1 ? `<div class="btns">${foes.map(f => `<button data-t="foe" data-k="${f}" class="${f === foe ? 'pri' : ''}">Against ${esc(cname(f))}</button>`).join('')}</div>` : ''}<p class="muted">${esc(Fav.text(c) || 'Nobody owes anybody a favour')}. Help costs ${w === 'fight' ? FAVV.war : FAVV.aid * 4} favours: what they do not owe us, we owe them.</p>${this.side('A', 'We promise for it')}${w === 'fight' ? `<p class="muted">Money is paid when they join. Land of ${esc(cname(foe))} is given when the war is won. A broken promise costs trust everywhere.</p>` : ''}
      ${why ? `<p class="muted">${esc(why)}.</p>` : Verdict.html(L, w === 'fight' ? 'They would join' : 'They would pay', 'They would refuse')}${Cards.foot('data-t="quit"', 'data-t="call"', 'Ask them', busy ? `We asked already: answer in ${daysTxt(Ops.left(busy))}` : why ? ' ' : '')}`;
  },
  // choosing land, or a country
  chooser() {
    const { side, k, reg, x: owner } = this.s.pick, [f, t, own0] = this.ends(side), own = owner ?? own0, it = this.s.D[side].find(x => x.k === k && (k === 'land' || x.x === owner)), on = new Set(it ? it.d : []);
    if (k === 'promise' && owner == null) return `<h2>Whose land ${f === G.player ? 'do we' : 'do they'} promise?</h2><p class="muted">It is given when the land is won. The same land can be promised to more than one country, as long as nobody finds out.</p>${this.owners(f, t).map(x => `<button class="opt" data-t="owner" data-k="${x}"><b>${flag(x)}${esc(cname(x))}</b></button>`).join('')}<button class="opt" data-t="back"><b>Back</b></button>`;
    if (k !== 'land' && k !== 'promise') return `<h2>${k === 'recog' ? 'Recognise which state?' : `Whom must ${esc(cname(f))} leave alone?`}</h2>${(k === 'recog' ? this.states(f) : this.alone(f, t)).map(x => `<button class="opt" data-t="who" data-k="${x}"><b>${flag(x)}${esc(cname(x))}</b>${k === 'recog' ? `<span>It broke away from ${esc(cname(Deal.parent(x)))}.</span>` : ''}</button>`).join('')}<button class="opt" data-t="back"><b>Back</b></button>`;
    const R = new Map(), cap = M.district[M.countries[own].cap]; for (const d of Deal.districts(own)) { const hs = Peace.distHexes(d).filter(h => G.owner[h] === own), r = M.region[hs[0]]; let x = R.get(r); if (!x) R.set(r, x = []); const n = hs.length || 1; x.push({ d, n, kin: hs.reduce((s, h) => s + kinShare(t, h), 0) / n, near: hs.some(h => { for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && G.ctrl[j] === t) return true; } return false; }) }); }
    const l = [...R].map(([r, x]) => ({ r, x, near: x.some(y => y.near), kin: Math.max(...x.map(y => y.kin)), on: x.filter(y => on.has(y.d)).length })).sort((a, b) => b.near - a.near || b.kin - a.kin || M.regions[a.r].n.localeCompare(M.regions[b.r].n)), us = t === G.player ? 'our' : 'their';
    const n = on.size, free = d => !(d === cap && this.s.mode !== 'call' && k !== 'promise'), name = d => esc((M.districts[d] || { n: '?' }).n), all = [...on].reduce((s, d) => s + Peace.distHexes(d).filter(h => G.owner[h] === own).length, 0);
    return `<h2>Land of ${esc(cname(own))}</h2><p class="muted">Tap as many as you like, tap again to take one out. Next to ${us} land comes first.</p><button class="opt pri" data-t="back"><b>${n ? `Done: ${n} district${n > 1 ? 's' : ''}, ${hexesTxt(all)}` : 'Back'}</b></button>${l.map(o => { const one = o.x.length === 1, y = o.x[0], open = reg === o.r && !one, shut = one && !free(y.d);
      return `<button class="opt${o.on ? ' on' : ''}" ${one ? `data-t="dist" data-k="${y.d}" ${no(shut ? 'The seat of government is not for sale' : '')}` : `data-t="reg" data-k="${o.r}" aria-expanded="${open}"`}><b>${o.on ? '✓ ' : ''}${esc(M.regions[o.r].n)}</b><span>${one ? hexesTxt(y.n) : o.on ? `${o.on} of ${o.x.length} districts chosen` : `${o.x.length} districts`}${o.near ? `, next to ${us} land` : ''}${o.kin >= 5 ? `, up to ${Math.round(o.kin)}% ${us} people` : ''}</span></button>${open ? `<div class="btns">${o.x.filter(y => free(y.d)).length > 1 ? `<button data-t="whole" data-k="${o.x.filter(y => free(y.d)).map(y => y.d).join()}">${o.x.every(y => on.has(y.d) || !free(y.d)) ? 'None of it' : 'All of it'}</button>` : ''}${o.x.map(y => `<button data-t="dist" data-k="${y.d}" class="${on.has(y.d) ? 'pri' : ''}" ${no(free(y.d) ? '' : 'The seat of government is not for sale')}>${on.has(y.d) ? '✓ ' : ''}${name(y.d)} (${hexesTxt(y.n)})</button>`).join('')}</div>` : ''}`; }).join('')}`;
  },
  draw(top) { const bind = box => { if (top) box.scrollTop = 0; box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => this.tap(b.dataset, b)); }; bind.keep = bind.land = true; UI.dialog(this.html(), bind); this.map(); },
  // what the map shows beside the sheet, and where it goes: to the place that was just touched, or to all of the land when the sheet itself is open
  map() {
    const S = this.s, p = S.pick, go = this.go; this.go = null; let look = []; if (p && p.reg >= 0 && (p.k === 'land' || p.k === 'promise')) { const own = p.x ?? this.ends(p.side)[2]; look = (landLists('owner').l[own] || []).filter(h => M.region[h] === p.reg && (p.k === 'promise' || G.ctrl[h] === own)); }
    const had = new Set(); for (const l of [S.D.A, S.D.B]) for (const it of l) if (it.k === 'land' || it.k === 'promise') for (const d of it.d) for (const h of Peace.distHexes(d)) had.add(h);
    Wanted.show(S, look.filter(h => !had.has(h)), p ? this.ends(p.side)[1] : -1, go === 'region' ? look : go === 'all' ? [...had] : go ? go.flatMap(d => Peace.distHexes(d)) : null);
  },
  // put districts in or take them out of what is being chosen
  pickLand(l, inn) { const S = this.s, D = S.D, { side, k, x } = S.pick, q = D[side]; let it = q.find(y => y.k === k && (k === 'land' || y.x === x)); if (!it) q.push(it = k === 'land' ? { k, d: [] } : { k, d: [], x }); it.d = it.d.filter(d => !l.includes(d)); if (inn) it.d.push(...l); if (!it.d.length) D[side] = q.filter(y => y !== it); if (inn) this.go = l; this.draw(); },
  tap(d) {
    const S = this.s, D = S.D, P = G.player, c = D.b, i = +d.i; if (!G.ec[c]) return UI.closeDialog();
    switch (d.t) {
      case 'quit': return countryDialog(c);
      case 'add': return this.add(d.s, d.k); case 'del': D[d.s].splice(i, 1); return this.draw(); case 'less': case 'more': return this.step(d.s, i, d.t === 'more' ? 1 : -1); case 'year': return this.year(d.s, i);
      case 'land': S.pick = { side: d.s, k: 'land' }; return this.draw(true); case 'reg': S.pick.reg = S.pick.reg === +d.k ? -1 : +d.k; this.go = 'region'; return this.draw();
      case 'owner': S.pick.x = +d.k; return this.draw(true); case 'secret': if (D.secret) delete D.secret; else D.secret = 1; return this.draw();
      case 'dist': { const { side, k, x } = S.pick, it = D[side].find(y => y.k === k && (k === 'land' || y.x === x)); return this.pickLand([+d.k], !(it && it.d.includes(+d.k))); }
      case 'whole': { const { side, k, x } = S.pick, it = D[side].find(y => y.k === k && (k === 'land' || y.x === x)), l = d.k.split(',').map(Number); return this.pickLand(l, !(it && l.every(q => it.d.includes(q)))); }
      case 'undist': { const it = D[d.s][i]; it.d = it.d.filter(x => x !== +d.k); if (!it.d.length) D[d.s].splice(i, 1); return this.draw(); }
      case 'who': D[S.pick.side].push({ k: S.pick.k, x: +d.k }); S.pick = null; return this.draw(true); case 'back': S.pick = null; this.go = 'all'; return this.draw(true);
      case 'what': S.what = d.k; if (d.k === 'money') D.A = D.A.filter(x => x.k !== 'land'); return this.draw(); case 'foe': S.foe = +d.k; D.A = D.A.filter(x => x.k !== 'land'); return this.draw();
      case 'price': { const y = (D.A.find(x => x.k === 'money') || { y: 0 }).y, p = Deal.price(D, P, y) || (y ? null : Deal.price(D, P, 5)); if (p) { S.D = p.D; UI.notify(p.v ? `They would sign for ${money(p.v)}${p.D.A.find(x => x.k === 'money').y ? ' a year' : ''}` : 'They would sign without our money', 'info'); } else UI.notify('No sum that we can pay makes them sign', 'bad'); return this.draw(); }
      case 'send': return this.act({ t: `Envoy to ${cname(c)}: a deal`, note: Deal.words(D), ic: 'rel' }, () => Ops.start({ k: 'deal', c: P, t: c, D: JSON.parse(JSON.stringify(D)), days: DEALV.days * (0.8 + rnd() * 0.4) }));
      case 'ult': return this.act({ t: `Ultimatum to ${cname(c)}`, bad: true, note: `They must answer by ${dateStr(G.day + CRISISV.days)}.`, go: ['diplomacy', 'Crises'], fw: ['page|diplomacy|Crises', 'Look for supporters'] }, () => { Crisis.start(P, c, D.B); });
      case 'call': return this.act({ t: `We ask ${cname(c)} for help` }, () => Ops.start({ k: 'call', c: P, t: c, foe: S.foe, w: S.what, A: D.A, days: 4 + rnd() * 3 }));
    }
  },
  act(spec, fn) { UI.closeDialog(); const c = this.s.D.b; Act.run({ at: { c }, c, main: 'rel:' + c, go: ['diplomacy', 'Deals'], ...spec }, fn); this.s = null; dirtyMap = true; UI.render(); updateTop(); },
};

/* ---------------------------------------------------------------- lists: who would stand with us, who would join our sanctions */
const Asks = {
  crisis(id) {
    const P = G.player, x = Crisis.get(id); if (!x) return; const side = x.a === P ? 'a' : 'b', l = []; for (let k = 0; k < NC(); k++) if (Crisis.canStand(k, x)) { const L = Crisis.standWhy(k, x, side); l.push({ k, L, s: Causes.sum(L) }); } l.sort((a, b) => (b.s + Math.min(20, Causes.brigades(b.k))) - (a.s + Math.min(20, Causes.brigades(a.k))));
    const row = o => { const op = Ops.find(y => y.k === 'stand' && y.c === P && y.t === o.k); return `<div class="row">${flag(o.k)}<div class="grow"><b>${esc(cname(o.k))}</b> <span class="muted">${WhyUI.brig(Causes.brigades(o.k))}</span><small><span class="${o.s > 0 ? 'good' : 'bad'}">${o.s > 0 ? 'Would stand with us' : 'Would stay out'} (${WhyUI.num(o.s) || 0})</span>. ${esc(o.s > 0 ? best1(o.L) : worst(o.L))}</small></div><button data-k="${o.k}" ${no(op ? `Answer in ${daysTxt(Ops.left(op))}` : '')}>${op ? 'Asked' : 'Ask'}</button></div>`; }, bind = box => box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = +b.dataset.k; Ops.start({ k: 'stand', c: P, t: k, id2: id, days: 3 + rnd() * 4 }); UI.render(); this.crisis(id); }); bind.keep = true;
    UI.dialog(`<h2>Who stands with us?</h2><p class="muted">Against ${esc(cname(side === 'a' ? x.b : x.a))}. Who promises it is expected to fight when war comes. An answer takes about five days.</p>${l.slice(0, 16).map(row).join('') || '<p>Nobody is left to ask.</p>'}`, bind);
  },
  sanctions(t) {
    const P = G.player, op = Ops.find(o => o.k === 'jsanc' && o.c === P && o.t === t), l = Joint.look(P, t), yes = l.filter(x => x.s > 0), w = Pol.sanctionWeight(t); let w1 = w; for (const x of yes) w1 += G.ec[x.k].gdp / (Pol.europeGDP || 1) * (Pol.neighbours(t).includes(x.k) ? 4 : 1.5);
    UI.dialog(`<h2>${flag(t)}Ask for sanctions on ${esc(cname(t))}</h2><p><b class="${yes.length ? 'good' : 'bad'}">${yes.length} countr${yes.length === 1 ? 'y' : 'ies'} would join us.</b> ${yes.length ? `Their output −${Pol.sanctionLoss(t, w, Math.min(0.8, w1)).toFixed(1)}%.` : ''}</p><p class="muted">We owe each country that joins a small favour.</p>${l.slice(0, 24).map(x => `<div class="row">${flag(x.k)}<div class="grow"><b>${esc(cname(x.k))}</b> <span class="${x.s > 0 ? 'good' : 'bad'}">${x.s > 0 ? 'yes' : 'no'} (${WhyUI.num(x.s) || 0})</span><small>${esc(Joint.reason(x))}</small></div></div>`).join('')}${Cards.foot('id="no"', 'id="go"', 'Ask them all', op ? `Answers in ${daysTxt(Ops.left(op))}` : '')}`, box => { box.querySelector('#no').onclick = () => countryDialog(t); box.querySelector('#go').onclick = () => { UI.closeDialog(); Act.run({ t: `We ask others for sanctions on ${cname(t)}`, at: { c: t }, c: t }, () => Ops.start({ k: 'jsanc', c: P, t, days: JOINTV.days * (0.8 + rnd() * 0.4) })); UI.render(); }; });
  },
  historians(c) {
    const P = G.player, l = ClaimAI.regions(c).filter(r => !Archive.proof(P, r)), past = new Set(ClaimAI.past(P).filter(x => x[1] === c).map(x => x[0])), claimed = new Set(G.dip.claims.filter(x => x.c === P && x.t === c).map(x => x.region)), busy = Ops.find(o => o.k === 'archive' && o.c === P), v = G.ec[P].gdp * ARCHV.cost; l.sort((a, b) => (claimed.has(b) * 2 + past.has(b)) - (claimed.has(a) * 2 + past.has(a)) || M.regions[a].n.localeCompare(M.regions[b].n));
    Cards.show(d => ({ t: 'Historians to the archives', flag: c, l: [['Price', money(v)], ['Done in', 'about two months']], s: 'If the land was really ours once, a claim on it moves as fast as one for our own people. If not, we can tell the truth or forge a map.', c: l.map(r => ({ v: r, n: esc(M.regions[r].n), f: claimed.has(r) ? 'we claim it' : past.has(r) ? 'it was ours' : '' })), v: d.v ?? l[0], ask: 'Which land?', y: `Send them, ${money(v)}`, off: busy ? `They are at work already: ${daysTxt(Ops.left(busy))}` : l.length ? '' : 'There is nothing left to search for' }), {}, d => { const r = +(d.v ?? l[0]); Act.run({ t: `Historians search for ${M.regions[r].n}`, main: 'cost', at: { c }, c, go: ['diplomacy', 'Your claims'] }, () => Archive.start(P, c, r)); countryDialog(c); });
  },
};

/* ---------------------------------------------------------------- the country page: rows of this version. Called by countryDialog (ui2.js) */
const TermsUI = {
  row: (a, label, fact = '', off = '') => Cards.row(a, label, fact, off ? { off, dead: 1 } : {}),
  diplomacy(c) {
    const P = G.player, f = Fav.text(c), D = Deal.list().filter(x => (x.a === P && x.b === c) || (x.b === P && x.a === c)), foes = enemiesOf(P).filter(k => isState(k) && k !== c); let h = '';
    if (f) h += `<div class="row"><div class="grow">${esc(f)}</div></div>`; for (const x of D) h += this.deal(x, 'data-a');
    h += this.row('deal', 'Make a deal'); if (foes.length) h += this.row('call', 'Ask for help in our war'); return h;
  },
  // what each side still gives in a deal that runs
  deal(x, at) { const P = G.player, o = x.a === P ? x.b : x.a, mine = x.l.filter(i => i.f === P), t = i => `${i.f === P ? 'We' : 'They'}: ${lowFirst(Deal.text(['gas', 'strait', 'shut'].includes(i.k) ? { ...i, y: Math.max(1, Math.round((i.until - G.day) / 365)) } : i, i.f, i.t))}`; return `<div class="row"><div class="grow">Deal with ${esc(cname(o))}<small>${x.l.map(i => esc(t(i))).join('<br>')}<br>Until ${dateStr(x.until)}</small></div>${mine.length ? `<button ${at}="stopdeal" data-id="${x.id}">Break it</button>` : ''}</div>`; },
  pressure(c) {
    const P = G.player, x = Crisis.between(P, c), no1 = Crisis.blocked(P, c), op = Ops.find(o => o.k === 'provoke' && o.c === P && o.t === c), n = Provoke.count(P, c), an = G.dip.answers; let h = '';
    h += this.row('ultimatum', 'Send an ultimatum', '', no1); if (x) h += Go.row(`page|diplomacy|Crises|crisis${x.id}`, `Our crisis with ${cname(c)}`);
    if (Pol.sanctions(P, c)) { h += this.row('jsanc', 'Ask others to join our sanctions'); if (an && an.t === c) h += `<div class="muted">Asked on ${dateStr(an.d)}: ${listTxt(an.l.filter(x => x[1]).map(x => cname(x[0])), 4) || 'nobody'} joined, ${an.l.filter(x => !x[1]).length} said no.</div>`; }
    h += op ? this.row('', 'Provoke them', '', `They answer in ${daysTxt(Ops.left(op))}`) : Cards.row('provoke', 'Provoke them', n >= 0.5 ? `${n.toFixed(0)} time${n >= 1.5 ? 's' : ''} lately` : '', { off: Pol.blocked('provoke', c) }); return h;
  },
  claims(c) { return this.row('historians', 'Send historians to the archives'); },
  // rows that open a window of their own. True when it did
  open(a, c, b) {
    const P = G.player; if (a === 'deal') Terms.open('deal', c); else if (a === 'ultimatum') Terms.open('ultimatum', c); else if (a === 'call') Terms.open('call', c, { foe: enemiesOf(P).find(k => isState(k) && k !== c) }); else if (a === 'jsanc') Asks.sanctions(c); else if (a === 'historians') Asks.historians(c); else if (a === 'stopdeal') this.stop(+b.dataset.id); else return false; return true;
  },
  stop(id) {
    const P = G.player, D = Deal.list().find(x => x.id === id); if (!D) return; const o = D.a === P ? D.b : D.a; UI.dialog(`<h2>Break the deal with ${esc(cname(o))}?</h2><p>${D.l.map(i => esc(`${i.f === P ? 'We' : 'They'}: ${lowFirst(Deal.text(i, i.f, i.t))}`)).join('<br>')}</p><p class="muted">Trust in our word −${TRUSTV.deal}, relations with them −20. It counts toward a reason for war against us, and they stop giving their part too.</p><button class="opt" id="no"><b>Keep our word</b></button><button class="opt warn" id="yes"><b>Break it</b></button>`, box => { box.querySelector('#no').onclick = () => UI.closeDialog(); box.querySelector('#yes').onclick = () => { UI.closeDialog(); Act.run({ t: `We break the deal with ${cname(o)}`, bad: true, at: { c: o }, c: o, main: 'rel:' + o }, () => Deal.break(P, D)); UI.render(); }; });
  },
  /* the page "Deals" in Diplomacy */
  page() {
    const P = G.player, d = G.dip; let h = '<h3>Crises</h3>'; const cr = Crisis.list(), T = (d.threat || []).filter(t => t.a === P), run = Deal.list().filter(x => x.a === P || x.b === P), pr = Call.proms().filter(p => p.f === P || p.t === P), fv = Object.keys(d.fav || {}).map(Number).filter(q => q >> 8 === P || (q & 255) === P);
    if (!cr.length && !T.length) h += `<div class="muted">No ultimatum is open.</div>${Go.row('page|diplomacy|Countries', 'Choose a country, then Pressure')}`;
    for (const x of cr) {
      const us = x.a === P || x.b === P, o = x.a === P ? x.b : x.a, L = x.b === P ? null : Crisis.why(x), s = L && Causes.sum(L), r = Crisis.odds(x).ratio, S = Crisis.sides(x); h += `<div class="row" data-row="crisis${x.id}" style="flex-wrap:wrap">${flag(x.a)}<div class="grow"><b>${esc(cname(x.a))} threatens ${esc(x.b === P ? 'us' : cname(x.b))}</b><small>Demand: ${esc(Crisis.words(x))}<br>Until ${dateStr(x.until)} · strength with all friends ${Crisis.odd(r)}${esc(r >= 1 ? cname(x.a) : cname(x.b))}${S ? '<br>' + esc(S) : ''}${L ? `<br><span class="${s > 0 ? 'good' : 'bad'}">${s > 0 ? 'They would give in' : 'They would refuse'} (${WhyUI.num(s) || 0})</span>. For it: ${esc(lowFirst(best1(L)))}. Against it: ${esc(lowFirst(worst(L)))}` : ''}</small></div>${us ? `<div class="btns" style="width:100%;margin:2px 0 0"><button class="pri" data-act="askStand" data-id="${x.id}">Look for supporters</button>${x.b === P ? `<button data-act="crisisYes" data-id="${x.id}">Give in</button><button data-act="crisisNo" data-id="${x.id}">Refuse</button>` : ''}</div>` : ''}</div>`;
    }
    for (const t of T) h += `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(cname(t.b))} refused our demand</b><small>Without a war by ${dateStr(t.until)} it counts as backing down.</small></div><div class="btns" style="width:100%;margin:2px 0 0"><button class="warn" data-act="war" data-c="${t.b}">Go to war</button><button data-act="backDown" data-c="${t.b}">Back down</button></div></div>`;
    h += `<h3>Deals</h3>${run.length ? run.map(x => this.deal(x, 'data-act')).join('') : `<div class="muted">Nothing runs.</div>${Go.row('page|diplomacy|Countries', 'Choose a country to make a deal')}`}`; for (const p of pr) h += `<div class="row"><div class="grow">${p.f === P ? `We promised ${esc(cname(p.t))}` : `${esc(cname(p.f))} promised us`}<small>${p.A.map(i => esc(lowFirst(i.k === 'land' ? `Land: ${listTxt(i.d.map(k => (M.districts[k] || { n: '?' }).n), 3)}` : Deal.text(i, p.f, p.t)))).join(', ')}, when the war with ${esc(cname(p.foe))} is won</small></div></div>`;
    if (fv.length) h += `<h3>Favours</h3>${fv.sort((a, b) => d.fav[b] - d.fav[a]).map(q => { const we = q >> 8 === P, o = we ? q & 255 : q >> 8; return `<div class="row" data-act="country" data-c="${o}">${flag(o)}<div class="grow">${esc(cname(o))}<small>${we ? 'owes us' : 'we owe them'} ${Math.round(d.fav[q])}</small></div>${OPENS}</div>`; }).join('')}`; return h;
  },
};
Object.assign(ACT, {
  askStand: d => Asks.crisis(+d.id),
  crisisYes(d) { const x = Crisis.get(+d.id); if (!x) return; UI.dialog(`<h2>Give in to ${esc(cname(x.a))}?</h2><p>We give: ${esc(Crisis.words(x))}.</p><p class="muted">Relations −10, legitimacy −5, nationalists −8. ${esc(Deal.effect({ a: x.a, b: x.b, A: [], B: x.B }))} Then a non-aggression pact of two years.</p><button class="opt" id="no"><b>Not now</b></button><button class="opt warn" id="yes"><b>Give in</b></button>`, box => { box.querySelector('#no').onclick = () => UI.closeDialog(); box.querySelector('#yes').onclick = () => { UI.closeDialog(); Crisis.answer(x, true); UI.render(); }; }); Wanted.crisis(x); },
  crisisNo(d) { const x = Crisis.get(+d.id); if (x) Crisis.answer(x, false); UI.render(); },
  backDown(d) { Act.run({ t: `We back down: ${cname(+d.c)}`, bad: true, main: 'legit' }, () => Crisis.backDown(G.player, +d.c)); UI.render(); },
  stopdeal: d => TermsUI.stop(+d.id),
});
{ const old = UI.p_diplomacy.bind(UI); UI.p_diplomacy = function () { return old() + TermsUI.page(); }; }
Object.assign(OPWHEN, { deal: 'answer on', call: 'answer on', stand: 'answer on', jsanc: 'answers on', provoke: 'they answer by', archive: 'done about', court: 'judgment on' });
CDO.provoke = c => ({ t: `We provoke ${cname(c)}`, bad: true });
