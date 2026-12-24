/* Europe 2026 — commanders, drawn fronts, capitulation and richer peace terms
   (whole districts, a friendly government, a change of regime). Loaded after society2.js. */
'use strict';

const GENTRAIT = {
  Offensive: 'Attacks 12% harder.',
  Defensive: 'Defends 12% better.',
  Logistics: 'Brigades recover organisation faster and fight 4% better.',
  Mountains: 'Fights 20% better in hills and mountains.',
  Forests: 'Fights 20% better in forests and marsh.',
  Cities: 'Fights 20% better in cities.',
};
const GENKEYS = Object.keys(GENTRAIT);
function newGeneral(c) { const n = makeName(c); return { n: n.split(' ').slice(-1)[0] === n ? n : n, t: GENKEYS[Math.floor(rnd() * GENKEYS.length)], xp: 0, rank: 1 }; }
// what a unit's commander adds in a battle in hex h
function genMul(u, h, att) {
  let g = null;
  if (u.army && G.armies) { const a = G.armies.find(x => x.id === u.army); if (a) g = a.gen; }
  if (!g && G.chief && u.c !== G.player) g = G.chief[u.c];
  if (!g) return 1;
  const ter = M.terrain[h]; let m = 1;
  if (g.t === 'Offensive' && att) m += 0.12;
  if (g.t === 'Defensive' && !att) m += 0.12;
  if (g.t === 'Logistics') m += 0.04;
  if (g.t === 'Mountains' && (ter === 2 || ter === 3)) m += 0.2;
  if (g.t === 'Forests' && (ter === 1 || ter === 4)) m += 0.2;
  if (g.t === 'Cities' && ter === 5) m += 0.2;
  return m * (1 + 0.03 * ((g.rank || 1) - 1));
}
// an army holds only the stretch of front drawn with a finger
function drawnFront(a, pts) {
  const P = G.player; if (pts.length < 2) { UI.notify('Draw a longer line along the front', 'info'); return; }
  const near = new Set();
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (M.HEX * 0.5)));
    for (let k = 0; k <= n; k++) { const h = worldToHex(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); if (h >= 0) near.add(h); }
  }
  // widen by two rings
  for (let r = 0; r < 2; r++) for (const h of [...near]) for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0) near.add(j); }
  const zone = [...near].filter(h => G.ctrl[h] === P || friendly(P, G.ctrl[h]));
  const foes = {}; for (const h of near) { const k = G.ctrl[h]; if (k !== P && atWar(P, k)) foes[k] = (foes[k] || 0) + 1; }
  const e = Object.keys(foes).sort((x, y) => foes[y] - foes[x])[0];
  if (!zone.length || e == null) { UI.notify('The line must run along a front with a country you are at war with', 'info'); return; }
  a.mode = 'front'; a.enemy = +e; a.zone = zone; a.fl = pts.length > 40 ? pts.filter((_, i) => i % Math.ceil(pts.length / 40) === 0 || i === pts.length - 1) : pts; a.last = -99;
  UI.notify(`${a.name} holds the drawn front against ${cname(+e)} (${zone.length} hexes)`, 'good'); dirtyMap = true; R.ovDirty = true; UI.render();
}

const Mil2 = {
  ensure() {
    if (!G.chief) { G.chief = {}; for (let c = 0; c < NC(); c++) if (G.ec[c] && c !== G.player) G.chief[c] = newGeneral(c); }
    for (const a of G.armies || []) if (!a.gen) a.gen = newGeneral(G.player);
  },
  monthly() {
    this.ensure(); const P = G.player;
    if (G.puppet) for (const t in G.puppet) if (G.puppet[t].until <= G.day) { delete G.puppet[t]; if (G.client && G.client[t] != null) delete G.client[t]; logMsg(`${cname(+t)} is free of its imposed government`, 'info'); }
    // commanders learn in battle and get promoted
    const fought = new Map();
    for (const u of G.units) if (u._foughtM) { const key = u.army && u.c === P ? 'a' + u.army : 'c' + u.c; fought.set(key, (fought.get(key) || 0) + 1); u._foughtM = 0; }
    for (const [key, n] of fought) {
      const g = key[0] === 'a' ? (G.armies.find(a => 'a' + a.id === key) || {}).gen : G.chief[+key.slice(1)]; if (!g) continue;
      g.xp += Math.min(30, n * 1.5);
      const need = [0, 40, 120, 260, 500][g.rank] || 1e9;
      if (g.xp >= need && g.rank < 4) { g.rank++; if (key[0] === 'a') { const a = G.armies.find(x => 'a' + x.id === key); UI.notify(`General ${g.n} of ${a.name} is promoted`, 'good'); logMsg(`General ${g.n} (${a.name}) is promoted`, 'good'); } }
    }
    // logistics generals: their brigades recover faster
    for (const u of G.units) { if (u.sail) continue; let g = null; if (u.army && u.c === P) { const a = G.armies.find(x => x.id === u.army); g = a && a.gen; } else g = G.chief[u.c]; if (g && g.t === 'Logistics') u.org = Math.min(typeOf(u).org, u.org + typeOf(u).org * 0.05); }
    this.capitulations();
  },
  // a country whose capital has fallen, much of whose land is lost and whose people are exhausted gives up
  capitulations() {
    const P = G.player;
    for (const w of [...G.wars]) {
      if (w.civil || w.rebel) continue;
      for (const [L, W] of [[w.a, w.b], [w.b, w.a]]) {
        if (!G.ec[L] || M.countries[L].dyn) continue;
        const capLost = G.ctrl[M.countries[L].cap] !== L; const lost = occupiedShareOf(w, L) || 0; const exh = G.cs[L].exh;
        if (!(capLost && lost >= 0.3 && exh >= 55)) continue;
        if (L === P) {
          if (w.capAsked && w.capAsked > G.day) continue; w.capAsked = G.day + 60;
          UI.eventCard({ kind: 'bad', title: 'We cannot go on', hex: M.countries[L].cap, text: `The capital has fallen, ${pct(lost)} of our land is occupied and the country is exhausted. The generals say the war is lost.`,
            options: [{ label: 'Capitulate', effect: `${cname(W)} keeps what it holds.`, fn: () => makePeace(L, W, 'keep') }, { label: 'Fight on from the provinces', effect: 'Stability −10. The generals will ask again in two months.', fn: () => { stab(L, -10); } }] });
          continue;
        }
        if (W === P) { if (w.capOffered) continue; w.capOffered = true; peaceTermsDialog(L, true); continue; }
        // AI against AI: the winner sets terms
        const term = G.pol[W].gov !== 'dem' && rnd() < 0.35 ? 'puppet' : rnd() < 0.5 ? 'districts' : 'keep';
        makePeace(W, L, term);
        logMsg(`${cname(L)} capitulates to ${cname(W)}`, 'info', M.countries[L].cap);
      }
    }
  },
};

/* ---------------------------------------------------------------- peace terms */
const PEACE = {
  keep: ['Each keeps what it holds', 'Hexes you occupy become yours (integration starts at 0%). Hexes they occupy become theirs.'],
  districts: ['Take whole districts', 'Every district where you hold half or more of its hexes becomes yours entirely; you give back the rest.'],
  puppet: ['Install a friendly government', 'Borders go back to before the war, but a government friendly to us takes over for ten years: it sides with us in wars and deals.'],
  regime: ['Impose a new regime', 'Borders go back to before the war, and they must adopt a regime like ours.'],
  white: ['White peace', 'Everyone goes back to the borders before the war.'],
};
(function () {
  const peace = makePeace;
  makePeace = function (a, b, kind) {
    if (kind === 'districts') {
      const w = findWar(a, b); if (!w) return;
      // what changes hands is held by its new owner, everything else goes back; then each keeps what it holds
      for (const [h, o] of peaceMap(a, b, 'districts')) G.ctrl[h] = o;
      return peace(a, b, 'keep');
    }
    if (kind === 'puppet' || kind === 'regime') {
      const winner = (wsFor(findWar(a, b), a) || 0) >= 0 ? a : b, loser = winner === a ? b : a;
      peace(a, b, 'white');
      if (kind === 'puppet') installPuppet(winner, loser); else imposeRegime(winner, loser);
      return;
    }
    return peace(a, b, kind);
  };
  const acc = peaceAcceptance;
  peaceAcceptance = function (from, to, kind) {
    if (kind === 'districts') { const r = acc(from, to, 'keep'); const s = r.score - 8; return { ok: s >= 0, score: s }; }
    if (kind === 'puppet' || kind === 'regime') {
      const w = findWar(from, to); if (!w) return { ok: false, score: -99 };
      const capFall = capFallen(to); const lost = occupiedShareOf(w, to) * 100; const ws = wsFor(w, from) || 0;
      let s = ws * 0.8 + G.cs[to].exh * 0.5 + (capFall ? 35 : 0) + lost * 0.6 - (kind === 'puppet' ? 75 : 60);
      return { ok: s >= 0, score: Math.round(s) };
    }
    return acc(from, to, kind);
  };
  onDay(16, () => { if (G.so) Mil2.monthly(); });
  // battles teach commanders: mark brigades that fought this month
  const rb = resolveBattles;
  resolveBattles = function () { rb(); if (!battles.size) return; const by = new Set(); for (const b of battles.values()) { for (const id of b.att) by.add(id); for (const id of b.def) by.add(id); } for (const u of G.units) if (by.has(u.id)) u._foughtM = 1; };
})();
function installPuppet(c, t) {
  const p = G.pol[t];
  const f = Pol.fam(c); let x = p.parties.find(y => y.f === f && y.n !== 'Others');
  if (!x) { x = { n: `${cname(t)} Unity Government`, f, s: 25, ln: makeName(t) }; p.parties.unshift(x); }
  p.parties.forEach(y => y.g = 0); x.g = 1; p.lead = p.parties.indexOf(x); p.leader = { t: p.leader.t, n: x.ln || makeName(t) }; Pol.normalise(t);
  G.client = G.client || {}; G.client[t] = c; G.puppet = G.puppet || {}; G.puppet[t] = { by: c, until: G.day + 3650 };
  Pol.setBase(c, t, 60); G.pol[t].legit = Math.min(G.pol[t].legit, 35); stab(t, -10);
  demRel(c, -6); World2.addGrudge(t, c, 30);
  logMsg(`${cname(c)} installs a friendly government in ${cname(t)}`, c === G.player || t === G.player ? 'bad' : 'info', M.countries[t].cap);
}
function imposeRegime(c, t) {
  const r = Regime.of(c); const to = REGIMES[r].gov === 'dem' ? 'democracy' : r === 'theocracy' ? 'theocracy' : r === 'onepartyL' ? 'onepartyL' : 'hybrid';
  Regime.set(t, to, `imposed by ${cname(c)} after the war`); Pol.addRel(c, t, 10); World2.addGrudge(t, c, 20);
}
// who owns each hex after a peace of this kind (only hexes that are occupied now or change hands)
function peaceMap(a, b, kind) {
  const out = new Map();
  for (const i of M.playable) { const o = G.owner[i], c = G.ctrl[i]; if ((o === a && c === b) || (o === b && c === a)) out.set(i, kind === 'keep' ? c : o); }
  if (kind === 'districts') for (const [x, y] of [[a, b], [b, a]]) {
    const by = new Map();
    for (const h of M.playable) if (G.owner[h] === y) { const d = M.district[h]; let o = by.get(d); if (!o) by.set(d, o = { n: 0, held: 0 }); o.n++; if (G.ctrl[h] === x) o.held++; }
    const win = new Set(); for (const [d, o] of by) if (o.held > 0 && o.held * 2 >= o.n) win.add(d);
    if (win.size) for (const h of M.playable) if (G.owner[h] === y && win.has(M.district[h])) out.set(h, x);
  }
  return out;
}
const popAt = h => G.pop ? G.pop[h] : M.pop[h];
const fmtPop = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
// what a peace means for us, in a line or two
function peaceSummary(P, m) {
  let gain = 0, gp = 0, lose = 0, lp = 0, back = 0, regain = 0;
  for (const [h, o] of m) {
    const was = G.owner[h];
    if (o === P && was !== P) { gain++; gp += popAt(h); }
    else if (o !== P && was === P) { lose++; lp += popAt(h); }
    else if (o !== P && G.ctrl[h] === P) back++;
    else if (o === P && G.ctrl[h] !== P) regain++;
  }
  const cities = M.places.filter(p => m.get(p.i) === P && G.owner[p.i] !== P).sort((x, y) => y.p - x.p).slice(0, 2).map(p => p.n);
  const lostC = M.places.filter(p => G.owner[p.i] === P && m.has(p.i) && m.get(p.i) !== P).sort((x, y) => y.p - x.p).slice(0, 2).map(p => p.n);
  const out = [];
  if (gain) out.push(`<b class="good">You gain ${gain} hex${gain > 1 ? 'es' : ''} · ${fmtPop(gp)} people${cities.length ? ' (' + cities.map(esc).join(', ') + ')' : ''}</b>`);
  if (lose) out.push(`<b class="bad">You lose ${lose} hex${lose > 1 ? 'es' : ''} · ${fmtPop(lp)} people${lostC.length ? ' (' + lostC.map(esc).join(', ') + ')' : ''}</b>`);
  if (back) out.push(`You hand back ${back} hex${back > 1 ? 'es' : ''} you hold`);
  if (regain) out.push(`They hand back ${regain} of your hexes`);
  if (!out.length) out.push('No border changes');
  return { html: out.join('<br>'), gain, lose };
}
// the stretch of map a peace is about: occupied land and what changes hands, with some room around it
function peaceArea(a, b, maps) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  const add = h => { const x = hx(h), y = hy(h); if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; n++; };
  for (const m of maps) for (const h of m.keys()) add(h);
  if (!n) { const sm = ownHexes(a).length <= ownHexes(b).length ? a : b; for (const h of ownHexes(sm)) add(h); }
  if (!n) return null;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.3 + 3 * M.HEX;
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
// a small map of the borders after a peace
function peaceThumb(cv, a, b, m, area) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  let [x0, y0, x1, y1] = area;
  const asp = W / H; if ((x1 - x0) / (y1 - y0) < asp) { const cx = (x0 + x1) / 2, w = (y1 - y0) * asp; x0 = cx - w / 2; x1 = cx + w / 2; } else { const cy = (y0 + y1) / 2, h = (x1 - x0) / asp; y0 = cy - h / 2; y1 = cy + h / 2; }
  const k = W / (x1 - x0);
  ctx.fillStyle = '#18303f'; ctx.fillRect(0, 0, W, H);
  const r0 = Math.max(0, Math.floor(y0 / M.DY) - 1), r1 = Math.min(M.rows - 1, Math.ceil(y1 / M.DY) + 1), c0 = Math.max(0, Math.floor(x0 / M.HEX) - 1), c1 = Math.min(M.cols - 1, Math.ceil(x1 / M.HEX) + 1);
  const cw = M.HEX * k + 0.9, ch = M.DY * k + 0.9;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * M.cols + c; if (M.ctype[i] !== 2) continue;
    const o = m.has(i) ? m.get(i) : G.ctrl[i], ch2 = m.has(i) && m.get(i) !== G.owner[i];
    ctx.fillStyle = o === a || o === b ? rgbOf(o, ch2 ? 1.32 : 1) : rgbOf(o, 0.5);
    ctx.fillRect((hx(i) - x0) * k - cw / 2, (hy(i) - y0) * k - ch / 2, cw, ch);
  }
  // hexes that change hands: a light hatch
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, W / 140);
  for (const [i, o] of m) { if (o === G.owner[i]) continue; const x = (hx(i) - x0) * k, y = (hy(i) - y0) * k; if (x < -cw || y < -ch || x > W + cw || y > H + ch) continue; ctx.beginPath(); ctx.moveTo(x - cw / 2, y + ch / 2); ctx.lineTo(x + cw / 2, y - ch / 2); ctx.stroke(); }
  ctx.restore();
  for (const c of [a, b]) { const cap = M.countries[c].cap; if (cap == null || cap < 0) continue; const x = (hx(cap) - x0) * k, y = (hy(cap) - y0) * k; if (x < 0 || y < 0 || x > W || y > H) continue; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, W / 60), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
}
// show the borders after a peace on the main map
const PeacePreview = {
  resume: 0,
  show(c, k, capitulated) {
    const P = G.player, m = peaceMap(P, c, k), area = peaceArea(P, c, [m]);
    R.preview = m; R.chg = [...m].filter(([h, o]) => o !== G.owner[h]).map(([h]) => h); dirtyMap = true;
    if (!UI.paused) { this.resume = G.speed || 2; setSpeed(0); }
    UI.closeDialog(); UI.close(); if (typeof hideCard === 'function') hideCard();
    if (area) { const [x0, y0, x1, y1] = area, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; View.s = Math.max(View.minS, Math.min(View.maxS, Math.min(View.w / (x1 - x0), View.h * 0.82 / (y1 - y0)))); View.x = cx - View.w / 2 / View.s; View.y = cy - View.h * 0.45 / View.s; clampView(); R.dirty = true; }
    const s = peaceSummary(P, m), bar = $('pvbar');
    bar.innerHTML = `<div class="t"><b>${PEACE[k][0]}</b>${s.html}<small>Striped hexes change hands</small></div><button id="pvback">Back</button><button id="pvgo" class="pri">${capitulated ? 'Choose' : 'Propose'}</button>`;
    bar.classList.add('on'); document.documentElement.classList.add('pv');
    bar.querySelector('#pvback').onclick = () => { this.hide(); if (findWar(P, c)) peaceTermsDialog(c, capitulated); };
    bar.querySelector('#pvgo').onclick = () => { this.hide(); peaceChoose(c, k, capitulated); };
  },
  hide() {
    R.preview = null; R.chg = null; dirtyMap = true; $('pvbar').classList.remove('on'); document.documentElement.classList.remove('pv');
    if (this.resume) { const s = this.resume; this.resume = 0; setSpeed(s); }
  },
};
function peaceChoose(c, k, capitulated) {
  const P = G.player; if (!findWar(P, c)) return;
  if (capitulated) { makePeace(P, c, k); UI.notify(`Peace with ${cname(c)}: ${PEACE[k][0].toLowerCase()}`, 'good'); Snd.play('goal'); UI.render(); return; }
  Ops.start({ k: 'peace', c: P, t: c, kind: k, days: 6 + rnd() * 5 });
  UI.notify(`Envoys meet ${cname(c)}'s negotiators. An answer comes in about a week; fighting goes on meanwhile.`, 'info'); UI.render();
}
function peaceTermsDialog(c, capitulated) {
  const P = G.player, w = findWar(P, c); if (!w) return;
  const keys = ['keep', 'districts', 'puppet', 'regime', 'white'];
  const maps = {}; for (const k of keys) maps[k] = k === 'keep' || k === 'districts' ? peaceMap(P, c, k) : peaceMap(P, c, 'white');
  const area = peaceArea(P, c, [maps.keep, maps.districts]);
  UI.dialog(`<h2>${capitulated ? `${esc(cname(c))} capitulates` : `Peace with ${esc(cname(c))}`}</h2><p class="muted" style="font-size:13px">War score ${Math.round(wsFor(w, P) || 0)}. Their exhaustion ${Math.round(G.cs[c].exh)}. You hold ${pct(occupiedShareOf(w, c) || 0)} of their land.${capitulated ? ' They will accept any terms.' : ''} Each small map shows the borders after that peace; tap it to see it on the big map.</p>` +
    keys.map(k => { const r = capitulated ? { ok: true } : peaceAcceptance(P, c, k); const s = peaceSummary(P, maps[k]);
      return `<div class="opt pv">${area ? `<canvas class="pvc" width="216" height="144" data-m="${k}"></canvas>` : ''}<div class="pvx"><b>${PEACE[k][0]}</b><span>${PEACE[k][1]}</span><span class="pvs">${s.html}</span><span>${r.ok ? 'They would likely accept.' : 'They would refuse for now.'}</span><div class="btns"><button data-m="${k}">See on map</button><button class="pri" data-k="${k}">${capitulated ? 'Choose' : 'Propose'}</button></div></div></div>`; }).join('') +
    `<button class="opt" id="no"><b>Keep fighting</b></button>`, box => {
    if (area) box.querySelectorAll('canvas[data-m]').forEach(cv => peaceThumb(cv, P, c, maps[cv.dataset.m], area));
    box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => PeacePreview.show(c, b.dataset.m, capitulated));
    box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { UI.closeDialog(); peaceChoose(c, b.dataset.k, capitulated); });
    box.querySelector('#no').onclick = () => UI.closeDialog();
  });
}
