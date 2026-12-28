/* Europe 2026, the start screen. The map is the screen: press a country, it lights up, and the panel says what game it is.
   It uses the canvas, the view and the fingers of the game (render.js, ui.js); while Start.on is true there is no game (G is null) */
'use strict';

// One sentence for every country: what kind of game it is. Written from the numbers of the first day (relations, brigades, output, prices)
const STORY = {
  UKR: 'At war with Russia since 2022. Hold the line, and find money and friends.',
  TUR: 'The third largest army in Europe. But prices rise 30% a year, and Greece is cold.',
  DEU: 'The largest economy in Europe, and only 20 brigades to guard it.',
  SRB: 'A small country with old quarrels: Kosovo, Croatia, Albania.',
  POL: 'Between Germany and Russia. It gets on well with Ukraine and Lithuania.',
  RUS: 'The largest army by far. At war with Ukraine, and with few friends left.',
  GBR: 'Rich, and safe behind the sea. No longer in any alliance.',
  FRA: 'Rich and strong, with good neighbours. The debt is larger than the economy.',
  ITA: 'A large army and a long coast. The debt is the heaviest load.',
  ESP: 'A quiet corner of Europe, with time to build.',
  NLD: 'Small and rich, with four brigades and no quarrel nearby.',
  CHE: 'Rich, with two brigades and no quarrel.',
  SWE: 'Rich, with close friends all around and only two brigades.',
  GRC: 'A good army for its size. Türkiye is across the water, and the debt is high.',
  NOR: 'Rich and friendly, with a border to Russia in the far north.',
  IRL: 'Rich, with one brigade and one neighbour.',
  BEL: 'Good neighbours on every side, and a heavy debt.',
  AUT: 'In the middle of everything, with an army of two brigades.',
  ROU: 'Eight brigades beside the war. Moldova is close, Hungary is not.',
  DNK: 'Rich and calm. One brigade guards the way into the Baltic.',
  FIN: 'A long border with Russia, three brigades, and good friends in the west.',
  CZE: 'No border with an enemy. Slovakia is its closest friend.',
  PRT: 'The far end of Europe. Only Spain is near.',
  HUN: 'On good terms with Serbia, on bad terms with Ukraine.',
  BGR: 'Four brigades between larger armies, and a quarrel with North Macedonia.',
  SVK: 'Small and calm, close to Czechia. The war is next door.',
  BLR: 'Russia is the only friend. Every other neighbour is cold.',
  LTU: 'Two brigades between Russia and Belarus. Poland is close.',
  HRV: 'A long coast to defend, and an old quarrel with Serbia.',
  AZE: 'Eight brigades, no democracy, and an old enemy: Armenia.',
  LUX: 'Very rich for its size, with one brigade.',
  SVN: 'Four neighbours and no quarrel.',
  LVA: 'One brigade, and Russia behind the border.',
  ISL: 'No army and no neighbours.',
  EST: 'One brigade on the border of Russia.',
  GEO: 'Two parts of the country broke away, and Russia stands behind them.',
  CYP: 'An island cut in two. Türkiye stands behind the north.',
  BIH: 'One brigade in the middle of old quarrels.',
  ARM: 'Between Azerbaijan and Türkiye, and cold with both.',
  ALB: 'One brigade. Kosovo is family, Serbia is not.',
  MLT: 'One island, one brigade, and nobody near.',
  MDA: 'Transnistria broke away. Romania and Ukraine are friends.',
  MKD: 'Small, and in a quarrel with Bulgaria.',
  KOS: 'Serbia is hostile. Albania is the closest friend.',
  MNE: 'One brigade, five neighbours.',
  LIE: 'No army. Switzerland is the friend.',
  MCO: 'One town with no army. France is close.',
  CYN: 'A small state on half an island. Prices rise 30% a year.',
  AND: 'No army, between France and Spain, friends with both.',
  PMR: 'A strip of land that broke away from Moldova.',
  SMR: 'A few hills inside Italy, and no army.',
  ABK: 'Broke away from Georgia. Russia is the only friend.',
  SOS: 'The smallest economy of all. Russia is the only friend.',
};
const FIRST = [['UKR', 'At war for its land'], ['TUR', 'A big army, a weak currency'], ['DEU', 'Rich, with a small army'], ['SRB', 'Small, with old quarrels'], ['POL', 'On guard against Russia']];
// what happened before the first day
const BEFORE = [['2025', 'Somebody cuts cables and gas pipes in the Baltic and the North Sea. Nobody knows who.'], ['Early 2026', 'NATO splits over how to answer. The USA turns away, and NATO is gone.'], ['2026', 'Energy runs short. Countries accuse each other of cheating. The euro splits, and the EU is gone.'], ['Dec 2026', 'Hard times. Old border disputes are back, and the war in Ukraine goes on.']];
const LEVEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

const Start = {
  on: true, ready: false, stack: ['home'], pick: -1, diff: 'normal', saved: null, note: 'Loading the map', wait: false, broken: false, turned: -1e9,

  /* ---------------- the first day, for the numbers in the panel. A game is made and thrown away: it takes a few hundredths of a second */
  day0() {
    if (this.R) return this.R; newGame('UKR', 'normal', 1); const nb = M.countries.map(() => new Set()), brig = M.countries.map(() => 0);
    for (const h of M.playable) for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && M.ctype[j] === 2 && G.ctrl[j] !== G.ctrl[h]) nb[G.ctrl[h]].add(G.ctrl[j]); }
    for (const u of G.units) brig[u.c]++;
    const at = i => G.wars.filter(w => w.a === i || w.b === i).map(w => (w.a === i ? w.b : w.a));
    this.R = M.countries.map((c, i) => ({ gdp: G.ec[i].gdp, brig: brig[i], stab: Math.round(G.so[i].stab), rank: G.rank[i], war: at(i), cold: [...nb[i]].map(j => [j, Math.round(Pol.rel(i, j))]).filter(n => n[1] <= -30 && n[1] > -100).sort((a, b) => a[1] - b[1]).map(n => n[0]) }));
    G = null; return this.R;
  },

  /* ---------------- the pages of the panel */
  key: (a, v, ic, t, s = '') => `<button class="act" data-a="${a}" data-v="${v}">${ic}<span>${t}${s ? `<small>${s}</small>` : ''}</span>${sign('next', 'nx')}</button>`,
  row: (n, v) => `<div class="row"><span>${n}</span><b>${v}</b></div>`,
  names(l) { if (!l.length) return 'Nobody'; const n = l.map(cname), k = n.length > 1 && (n[0] + n[1]).length < 16 ? 2 : 1; return esc(n.slice(0, k).join(', ')) + (n.length > k ? ` and ${n.length - k} more` : ''); },
  people: n => (n >= 1e6 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)}M people` : `${Math.round(n / 1e3)}k people`),
  output: v => (v >= 1000 ? `$${(v / 1000).toFixed(1)} tn` : v < 1 ? `$${Math.round(v * 1000)}M` : `$${Math.round(v)} bn`),
  // what is known of the saved game: older saves do not say its name or its difficulty
  old() { const s = this.saved, c = M.countries[s.player]; return { n: s.name || (c ? c.n : ''), flag: c && c.a3 && s.player < M.baseCount ? flag(s.player) : '', when: dateStr(s.day) + (LEVEL[s.diff] ? ', ' + LEVEL[s.diff].toLowerCase() : '') }; },
  PAGES: {
    home() {
      const S = Start, s = S.saved && S.old();
      return { name: 1, title: 'Europe 2026', sub: s ? 'Go on, or lead another country' : 'Press a country on the map, or choose here',
        body: `<div class="list">${FIRST.slice(0, s ? 4 : 5).map(([a, t]) => S.key('pick', cidx(a), flag(cidx(a)), esc(cname(cidx(a))), t)).join('')}</div><button class="act flat" data-a="push" data-v="all"><span>All ${M.baseCount} countries</span>${sign('next', 'nx')}</button>`,
        go: s ? `<button class="go paper two" data-a="continue" ${S.wait || S.broken ? 'disabled' : ''}>${s.flag}<span>${S.wait ? 'Loading' : S.broken ? 'The save could not be read' : `Continue${s.n ? ' as ' + esc(s.n) : ''}`}<small>${s.when}</small></span></button>` : '' };
    },
    country() {
      const S = Start, i = S.pick, c = M.countries[i], r = S.day0()[i];
      return { title: flag(i) + `<span>${esc(c.n)}</span>`, sub: `${S.people(c.pop)}, rank ${r.rank} of ${M.baseCount}`,
        body: `<p class="story">${esc(STORY[c.a3] || '')}</p>` + S.row('Output a year', S.output(r.gdp)) + S.row('Brigades', r.brig || 'None') + S.row('Stability, out of 100', r.stab) + (r.war.length ? S.row('At war with', S.names(r.war)) : S.row('Cold with', S.names(r.cold))),
        go: `<div class="seg" role="group" aria-label="Difficulty">${Object.entries(LEVEL).map(([k, t]) => `<button data-a="diff" data-v="${k}" class="${S.diff === k ? 'on' : ''}" aria-pressed="${S.diff === k}">${t}</button>`).join('')}</div><p class="note mid">Harder: smarter enemies, not stronger</p><button class="go paper" data-a="lead">Lead ${esc(c.n)}</button>` };
    },
    // a new game writes over the old one: said before it happens, and the key that does it is not where the finger was
    replace() {
      const S = Start, n = esc(cname(S.pick)), s = S.old();
      return { title: 'Your old game ends', sub: 'There is room for one game', body: `<p class="story">If you start as ${n}, your game${s.n ? ' as ' + esc(s.n) : ''} from ${dateStr(S.saved.day)} is gone.</p>`,
        go: `<button class="go plain" data-a="play">Start as ${n}</button><button class="go paper" data-a="back">Keep my game</button>` };
    },
    before: () => ({ title: 'What happened', sub: 'Before the first day, 20 December 2026', body: BEFORE.map(([d, t]) => `<div class="ev"><b>${d}</b><p>${t}</p></div>`).join('') }),
    all: () => ({ wide: true, title: 'All countries', sub: 'Press one to see it', body: `<div class="grid">${M.countries.slice(0, M.baseCount).map((c, i) => [c.n, i]).sort((a, b) => a[0].localeCompare(b[0], 'en')).map(([n, i]) => `<button data-a="pick" data-v="${i}">${flag(i)}<span>${esc(n)}</span></button>`).join('')}</div>` }),
  },
  render() {
    if (!this.on) return; const id = this.stack[this.stack.length - 1], p = this.ready ? this.PAGES[id]() : { name: 1, title: 'Europe 2026', sub: this.note, body: '' }, key = id + this.pick, b = $('sbody');
    $('spanel').classList.toggle('wide', !!p.wide); $('shd').className = p.name ? 'name' : ''; $('kstory').classList.toggle('on', id === 'before');
    $('shd').innerHTML = `${this.stack.length > 1 ? `<button class="x" data-a="back" aria-label="Back">${sign('back')}</button>` : ''}<div><h2>${p.title}</h2><small>${p.sub}</small></div>`;
    if (b._html !== p.body) { const t = b._key === key ? b.scrollTop : 0; b.innerHTML = b._html = p.body; b.scrollTop = t; } if (b._key && b._key !== key) this.turned = performance.now(); b._key = key;
    $('sgo').innerHTML = p.go || ''; more(b); R.ovDirty = true; if (booted) wake();
  },
  say(t) { this.note = t; this.render(); },

  /* ---------------- the map */
  // what the map shows (render.js asks): the first day, no brigades
  sync() { mapColours(); R.kind = null; Look2.palette(R.col); Look2.setTint(null); Look2.setState({ owner: Uint8Array.from(M.country), ctrl: Uint8Array.from(M.controller0), wars: M.wars0.map(w => ({ a: w[0], b: w[1], att: w[0] })), player: -1, day: 0, tk: null }); },
  scene: () => ({ groups: [], fights: [], minCells: View.s / View.dpr < 0.3 ? 14 : 3, noTowns: [], noFlags: true, caps: new Map() }),
  // the points beside the panel: the land may lie under it
  free() { const w = $('spanel').offsetLeft; return w > 0 ? w : View.w / View.dpr; },
  clamp() { const W = M.cols * M.HEX, H = M.rows * M.DY, w = this.free() * View.dpr / View.s, h = View.h / View.s; View.x = w > W ? (W - w) / 2 : Math.max(0, Math.min(W - w, View.x)); View.y = h > H ? (H - h) / 2 : Math.max(0, Math.min(H - h, View.y)); },
  // Europe in the part that the panel leaves free
  europe(now) { this.fly(2330, 2650, 0.126 * View.h / View.dpr / 390, now); },
  land(i) {   // where the land of a country lies, without far islands
    const X = [], Y = [], q = (l, k) => l[Math.round((l.length - 1) * k)], up = (a, b) => a - b; for (const h of M.playable) if (M.country[h] === i) { X.push(hx(h)); Y.push(hy(h)); } if (!X.length) return this.europe(); X.sort(up); Y.sort(up); const a = q(X, 0.01), b = q(Y, 0.01), c = q(X, 0.99), d = q(Y, 0.99);
    this.fly((a + c) / 2, (b + d) / 2, Math.max(0.15, Math.min(0.85, (this.free() - 90) / (c - a + 40), (View.h / View.dpr - 100) / (d - b + 40))));
  },
  fly(x, y, s, now) {
    if (!booted) return; const d = View.dpr, w = this.free() * d, h = View.h, s0 = View.s, s1 = Math.max(View.minS, Math.min(View.maxS, s * d)), x0 = View.x + w / 2 / s0, y0 = View.y + h / 2 / s0, t0 = performance.now(), T = now || matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 420; cancelAnimationFrame(this.raf);
    const f = () => { const u = T ? Math.min(1, (performance.now() - t0) / T) : 1, e = 1 - (1 - u) ** 3; View.s = s0 * (s1 / s0) ** e; const m = s1 === s0 ? e : (1 / s0 - 1 / View.s) / (1 / s0 - 1 / s1), X = x0 + (x - x0) * m, Y = y0 + (y - y0) * m; View.x = X - w / 2 / View.s; View.y = Y - h / 2 / View.s; this.clamp(); R.dirty = true; if (u === 1) R.jump = true; wake(); if (u < 1) this.raf = requestAnimationFrame(f); }; f();
  },
  // the chosen country lights up, all others step back
  light(i) {
    this.pick = i; if (i >= 0) Look2.pick = Look2.code(i); const from = Look2.fade, to = i >= 0 ? 1 : 0, t0 = performance.now(); cancelAnimationFrame(this.lit); if (from === to) { R.dirty = true; return; }
    const f = () => { const u = Math.min(1, (performance.now() - t0) / 420); Look2.fade = from + (to - from) * u; R.dirty = true; wake(); if (u < 1 && this.on) this.lit = requestAnimationFrame(f); }; f();
  },
  tap(cx, cy) {   // a very small country is found near the finger too
    if (!R.ready) return; const [lx, ly] = loc(cx, cy), who = (dx, dy) => { const [x, y] = s2w((lx + dx) * View.dpr, (ly + dy) * View.dpr), c = Look2.cid(Look2.who(x, y, 0)); return c >= 0 && c < M.baseCount ? c : -1; };
    let c = who(0, 0); for (const r of [7, 14]) for (let k = 0; k < 8 && c < 0; k++) c = who(r * Math.cos(k * Math.PI / 4), r * Math.sin(k * Math.PI / 4)); if (c >= 0) this.DO.pick(c);
  },

  /* ---------------- the keys */
  DO: {
    pick(v) { const S = Start; S.stack = ['home', 'country']; S.light(+v); S.render(); S.land(+v); },
    push(v) { Start.stack.push(v); Start.render(); },
    back() { const S = Start; S.stack.pop(); if (S.stack.length === 1 && S.pick >= 0) { S.light(-1); S.render(); S.europe(); } else S.render(); },
    story() { const S = Start; if (S.stack[S.stack.length - 1] === 'before') S.stack.pop(); else S.stack.push('before'); S.render(); },
    europe() { Start.europe(); },
    diff(v) { Start.diff = v; Start.render(); },
    lead() { const S = Start; if (S.saved) { S.stack.push('replace'); S.render(); } else S.DO.play(); },
    play() { newGame(M.countries[Start.pick].a3, Start.diff); enterGame(true); },
    async continue() {
      const S = Start, s = S.saved; S.wait = true; S.render();
      try { const t = await unpackString(s.data); Save.from = s; G = deserialize(t); afterLoad(); enterGame(); } catch (e) { console.error(e); G = null; S.broken = true; } finally { S.wait = false; S.render(); }
    },
  },
  listen() {
    $('kstory').innerHTML = sign('news') + '<span>Story</span>'; $('kmap').innerHTML = sign('map') + '<span>Europe</span>'; $('sver').textContent = `Version ${VERSION}`;
    // a second quick tap must not press what has just come under the finger
    $('start').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !this.ready || performance.now() - this.turned < 300) return; Snd.play('tap'); this.DO[b.dataset.a](b.dataset.v); });
    addEventListener('keydown', e => { if (this.on && e.key === 'Escape' && this.stack.length > 1) this.DO.back(); });
  },
  // the saved game of the phone shows at once, a newer one from the account follows
  async find() { this.saved = null; this.broken = false; this.offer(Save.readLocal()); this.offer(await Save.readCloud()); },
  offer(s) { if (!this.on || !s || (this.saved && this.saved.t >= s.t)) return; this.saved = s; this.broken = false; this.render(); },
  open() {
    UI.reset(); G = null; resetDynamic(); Object.assign(this, { on: true, stack: ['home'], pick: -1, diff: 'normal', wait: false }); Look2.fade = 0; R.sel.clear(); R.selHex = -1; View.mode = 0; R.preview = null; document.documentElement.classList.add('start'); $('start').hidden = false; dirtyMap = true; this.render(); if (booted) { resize(); this.europe(true); } this.find();
  },
  close() { this.on = false; cancelAnimationFrame(this.raf); cancelAnimationFrame(this.lit); Look2.fade = 0; document.documentElement.classList.remove('start'); $('start').hidden = true; $('sbody').innerHTML = $('sbody')._html = ''; resize(); },
};
