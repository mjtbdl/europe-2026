/* Europe 2026 — passage rights: brigades on the land of friends, front lines abroad, and going home again */
'use strict';

const Pass = {
  GRACE: 30,          // days to leave once a country is closed to us
  _c: null, _abroad: null, guests: new Set(),   // guests: hexes where a brigade stands on a friend's land
  list() { if (!G.dip.acc) this.bases(); return G.dip.acc; },   // { h: host, g: guest, until: day or null, grace, base }
  // brigades that stand abroad when the game starts are bases: their agreement has no end and the AI leaves them there
  bases() {
    const d = G.dip; d.acc = []; d.garr = [];
    for (const u of G.units) { const k = G.ctrl[u.h]; if (u.sail || k === u.c || k === 255 || atWar(u.c, k)) continue; if (u.c !== G.player) d.garr.push(u.id); if (!d.acc.some(x => x.h === k && x.g === u.c)) d.acc.push({ h: k, g: u.c, until: null, base: 1 }); }
    this.dirty();
  },
  isBase(u) { const b = G.dip && G.dip.garr; return !!b && b.length > 0 && b.includes(u.id); },
  dirty() { this._c = null; this._abroad = null; },
  // countries that let brigades in without asking: allies, defence pacts, and governments that depend on us or we on them
  auto(g, h) {
    if (Pol.allied(g, h)) return true;
    const pu = G.puppet, cl = G.client;
    return !!((pu && ((pu[h] && pu[h].by === g) || (pu[g] && pu[g].by === h))) || (cl && (cl[h] === g || cl[g] === h)));
  },
  row(g) {
    const d = G.dip, a = this.list();
    let C = this._c;
    if (!C || C.day !== G.day || C.G !== G || C.w !== G.wars || C.wn !== G.wars.length || C.al !== d.allies || C.an !== d.allies.length || C.ac !== a || C.cn !== a.length)
      C = this._c = { day: G.day, G, w: G.wars, wn: G.wars.length, al: d.allies, an: d.allies.length, ac: a, cn: a.length, m: new Map() };
    let r = C.m.get(g); if (r) return r;
    C.m.set(g, r = new Uint8Array(256));
    for (let h = 0; h < NC(); h++) if (h !== g && G.ec[h] && !atWar(g, h) && this.auto(g, h)) r[h] = 1;
    for (const x of a) if (x.g === g && !atWar(g, x.h) && (x.until == null || x.until > G.day)) r[x.h] = 1;
    return r;
  },
  ok(g, h) { return g !== h && h !== 255 && g !== 255 && !!G.dip && this.row(g)[h] === 1; },
  hosts(g) { const r = this.row(g), o = []; for (let h = 0; h < NC(); h++) if (r[h]) o.push(h); return o; },
  // does this country have brigades outside the land it holds? (then friends' roads carry its supply too)
  abroad(c) {
    if (!this._abroad || this._abroad.day !== G.day || this._abroad.G !== G) { const s = new Set(); for (const u of G.units) if (!u.sail && G.ctrl[u.h] !== u.c) s.add(u.c); this._abroad = { day: G.day, G, s }; }
    return this._abroad.s.has(c);
  },
  // friends whose land our brigades have used in the last months: their cities and roads carry our supply
  roads(c) { const r = G.dip.road || {}; return this.hosts(c).filter(h => r[c + ':' + h] > G.day - 180); },
  // how long the way is open, in words
  term(g, h) {
    if (Pol.allied(g, h)) return 'allies'; if (this.auto(g, h)) return 'friendly government';
    const x = this.list().filter(a => a.g === g && a.h === h).sort((a, b) => (b.until ?? 1e9) - (a.until ?? 1e9))[0];
    return !x ? '' : x.grace ? `leave by ${dateStr(x.until)}` : x.base ? 'base agreement' : x.until == null ? 'until we close it' : `until ${dateStr(x.until)}`;
  },

  // ways from g to c: open already, or the fewest countries to ask, by land and over the sea
  ways(g, c) {
    const r = this.row(g), W = new Map();
    // a closed country counts more when it would refuse
    const shut = k => { if (k === g || k === c || r[k]) return 0; if (!W.has(k)) W.set(k, this.accept(g, k).ok ? 1 : 1.8); return W.get(k); };
    const no = k => !G.ec[k] || atWar(g, k) || atWar(c, k) || M.countries[k].kind === 'rebel' || (k !== c && !r[k] && Pol.rel(c, k) <= -40);   // their enemies will not let us through to them
    // cheapest chain of neighbours from a set of starts to c, counting the closed countries on it
    const search = starts => {
      const D = new Map(), from = new Map(), Q = [];
      for (const s of starts) { D.set(s, shut(s)); Q.push(s); }
      while (Q.length) {
        Q.sort((a, b) => D.get(b) - D.get(a)); const x = Q.pop(); if (x === c) break;
        for (const k of Pol.neighbours(x)) { if (no(k)) continue; const n = D.get(x) + shut(k) + 0.01; if (!D.has(k) || n < D.get(k) - 1e-9) { D.set(k, n); from.set(k, x); if (!Q.includes(k)) Q.push(k); } }
      }
      if (!D.has(c)) return null; const path = []; let x = c; for (;;) { path.unshift(x); if (!from.has(x)) break; x = from.get(x); } return { ask: path.filter(shut), at: path[0], n: D.get(c) };
    };
    const land = search([g]); if (land && !land.ask.length) return { open: true };
    let sea = null; const ports = ctrlHexes(g).filter(h => M.flags[h] & 2);
    if (ports.length) {
      const ok = Sea.reach(ports, g), near = k => ctrlHexes(k).some(h => (M.flags[h] & 1) && ok(h));
      const st = []; for (let k = 0; k < NC(); k++) if (k !== g && !no(k) && ctrlHexes(k).some(h => M.flags[h] & 1) && near(k)) st.push(k);
      sea = st.length ? search(st) : null;
    }
    return { land: land && land.ask.length <= 3 ? land : null, sea: sea && sea.ask.length <= 3 ? sea : null };
  },

  /* -------------------------------- asking and granting */
  accept(g, h) {
    const r = Pol.rel(g, h), num = v => (v < 0 ? '−' + -v : v);
    if (atWar(g, h)) return { ok: false, why: 'You are at war' };
    if (this.ok(g, h) && !this.list().some(x => x.g === g && x.h === h && x.grace)) return { ok: false, why: 'Their land is already open to us' };
    if (G.dip.claims.some(x => x.c === g && x.t === h)) return { ok: false, why: 'They will not let in an army that claims their land' };
    const foes = enemiesOf(g), common = foes.some(e => atWar(h, e));
    const friend = foes.find(e => Pol.allied(h, e)); if (friend != null) return { ok: false, why: `They are allied with ${cname(friend)}` };
    if (common) return { ok: r >= -10, why: r >= -10 ? '' : `Even against a common enemy they want relations of −10 or more (now ${num(r)})` };
    const big = foes.find(e => r < 70 && Pol.seenPower(h, e) > 2 * Pol.power(h) && Pol.neighbours(h).includes(e));
    if (big != null) return { ok: false, why: `They fear how ${cname(big)} would answer` };
    const need = !foes.length ? 30 : foes.some(e => Pol.rel(h, e) <= -40) ? 20 : 40;
    return { ok: r >= need, why: r >= need ? '' : `They want relations of ${need} or more (now ${num(r)})` };
  },
  grant(h, g, days) { const a = this.list(); G.dip.acc = a.filter(x => !(x.h === h && x.g === g)); G.dip.acc.push({ h, g, until: days == null ? null : G.day + days }); this.dirty(); },
  // the host shows them the door
  close(h, g) { if (!this.list().some(x => x.h === h && x.g === g && !x.grace)) return; G.dip.acc = this.list().filter(x => !(x.h === h && x.g === g)); Pol.addRel(h, g, DEEDV.passageEnds); if (G.dip.garr) { const own = new Set(G.units.filter(u => u.c === g && G.ctrl[u.h] === h).map(u => u.id)); G.dip.garr = G.dip.garr.filter(id => !own.has(id)); } this.dirty(); this.notice(h, g); },
  // brigades still there get a month to leave
  notice(h, g) {
    if (this.ok(g, h) || !G.units.some(u => u.c === g && !u.sail && G.ctrl[u.h] === h)) return;
    G.dip.acc.push({ h, g, until: G.day + this.GRACE, grace: 1 }); this.dirty();
    if (g === G.player) { const t = `${cname(h)} is no longer open to our brigades. They have ${this.GRACE} days to leave`; UI.notify(t, 'bad', M.countries[h].cap); logMsg(t, 'bad', M.countries[h].cap); }
    else if (h === G.player) logMsg(`${cname(g)}'s brigades have ${this.GRACE} days to leave our land`, 'info');
  },

  /* -------------------------------- fronts on friends' land */
  // hexes of friendly countries that face one of these enemies; the AI goes only where the host fights too, or where it asked
  hostFront(c, enemies, all) {
    const es = new Set(enemies), out = [], asked = new Set(this.list().filter(x => x.g === c && !x.grace).map(x => x.h));
    for (const h of this.hosts(c)) {
      if (!all && !asked.has(h) && !enemies.some(e => atWar(h, e))) continue;
      for (const i of facing(h, es)) out.push(i);
    }
    return out;
  },
  _hf: { G: null, m: {} },
  // which brigades of an AI country go abroad, and where: as many as it can spare from its own front, kept together
  expedition(c, mine, own, en) {
    if (this._hf.G !== G) this._hf = { G, m: {} };
    let H = this._hf.m[c];
    if (!H || G.day - H.day >= 5 || H.day > G.day) { const at = H && H.no > G.day ? H.no : 0, near = at ? null : this.reach(c); if (near) for (const u of mine) if (!u.sail && G.ctrl[u.h] !== c && this.ok(c, G.ctrl[u.h])) near.add(G.ctrl[u.h]); /* they came by ship */ H = this._hf.m[c] = { day: G.day, no: at, l: near && near.size ? this.hostFront(c, en).filter(h => near.has(G.ctrl[h])) : [] }; }
    const front = H.l.filter(h => this.ok(c, G.ctrl[h]));
    if (!front.length) return null;
    const out = u => this.ok(c, G.ctrl[u.h]) || (u.path && u.path.length && u.goal != null && this.ok(c, G.ctrl[u.goal]));
    const spare = own.length ? (mine.length - 1.3 * STEP * own.length) * 0.5 : mine.length * 0.5;
    const quota = Math.min(16, Math.floor(spare), Math.ceil(front.length * 1.5 * STEP));
    let team = mine.filter(out);
    if (quota < 1 && !team.length) return null;
    // stay near the brigades already there; otherwise start at the stretch closest to home
    const base = team.length ? team[0].h : M.countries[c].cap;
    front.sort((a, b) => hexDist(a, base) - hexDist(b, base));
    if (team.length > quota + 2) { team.sort((a, b) => hexDist(a.h, front[0]) - hexDist(b.h, front[0])); team = team.slice(0, Math.max(0, quota)); }
    else if (team.length < quota) {
      const T = new Set(team), at = front[0];
      const add = mine.filter(u => !T.has(u) && !(u.path && u.path.length) && !(u.ord && u.ord.k === 'attack') && !isEngagedDefender(u) && u.org > typeOf(u).org * 0.6 && u.men > fullMen(u) * 0.6 && !nearFoe(c, u.h) && hexDist(u.h, at) * STEP <= 70)
        .sort((a, b) => hexDist(a.h, at) - hexDist(b.h, at)).slice(0, Math.min(4, quota - team.length));
      team = team.concat(add);
    }
    if (!team.length) return null;
    return { team: new Set(team), front: front.slice(0, Math.max(2, Math.ceil(team.length / (1.5 * STEP)))), fail: () => { H.no = G.day + 40; H.l = []; } };   // no road there: try again later
  },
  // friends that can be reached overland, from one friend's land to the next
  reach(c) { const r = this.row(c), s = new Set(); let q = [c]; while (q.length) { const x = q.pop(); for (const k of Pol.neighbours(x)) if (r[k] && !s.has(k)) { s.add(k); q.push(k); } } return s; },

  /* -------------------------------- what follows from letting an army through */
  WARN: 30,   // days between the threat and the war on a country that lets an army through
  // an attack from a country that is not in the war: its neighbour holds it responsible
  used(h, g, foe) {
    const w = findWar(g, foe); if (!w) return; const v = w.via || (w.via = {}); if (v[h]) return; v[h] = [G.day, g, foe];
    Pol.addRel(h, foe, -30, -10);
    G.dip.cb.push({ c: foe, t: h, region: -1, scope: 'country', until: G.day + 730, via: g });
    const t = `${cname(g)} attacks ${cname(foe)} from ${cname(h)}'s land: ${cname(foe)} now has a reason for war against ${cname(h)}`;
    const mine = [h, g, foe].includes(G.player); logMsg(t, mine && g !== G.player ? 'bad' : 'info', M.countries[h].cap); if (mine) UI.notify(t, g === G.player ? 'info' : 'bad', M.countries[h].cap);
  },
  daily() {
    const d = G.dip; if (!d) return; const was = d.pu || {};
    // agreements that run out: renewed while both still want it, otherwise a month to leave
    for (const x of this.list().filter(x => x.until != null && x.until <= G.day)) {
      d.acc = d.acc.filter(y => y !== x); this.dirty();
      if (x.grace) delete was[x.g + ':' + x.h];   // the month is over
      if (x.grace || !G.ec[x.h] || !G.ec[x.g]) continue;
      if (x.h !== G.player && this.accept(x.g, x.h).ok) { d.acc.push({ h: x.h, g: x.g, until: G.day + 365 }); this.dirty(); if (x.g === G.player) logMsg(`${cname(x.h)} renews passage for our brigades for a year`, 'info'); }
      else this.notice(x.h, x.g);
    }
    // everyone standing on foreign land: friends stay, others leave
    const now = {}; this.guests = new Set(); let sent = null;
    for (const u of G.units) {
      if (u.sail) continue; const k = G.ctrl[u.h]; if (k === u.c || atWar(u.c, k)) continue;
      const key = u.c + ':' + k;
      if (!this.ok(u.c, k) && was[key]) this.notice(k, u.c);
      if (this.ok(u.c, k)) {
        if (!this.isBase(u)) { this.guests.add(u.h); (d.road = d.road || {})[key] = G.day; }   // bases are no supply line and no threat
        if (!now[key]) {
          now[key] = 1;
          if (!was[key] && k === G.player && !Ops.cool('guest:' + u.c)) { Ops.setCool('guest:' + u.c, 180); const t = `${cname(u.c)}'s brigades enter our land${enemiesOf(u.c).length ? ` to fight ${cname(enemiesOf(u.c).find(e => atWar(k, e)) ?? enemiesOf(u.c)[0])}` : ''}`; UI.notify(t, 'info', u.h); logMsg(t, 'info', u.h); }
        }
        continue;
      }
      this.sendHome(u); (sent = sent || {})[key] = (sent[key] || 0) + 1;
    }
    d.pu = now;
    if (sent) { this.dirty(); rebuildIndex(); dirtyMap = true; for (const k in sent) { const [c, h] = k.split(':').map(Number); if (c === G.player) { const n = sent[k], t = `${n} brigade${n > 1 ? 's' : ''} had to leave ${cname(h)} in a hurry and returned home, short of organisation`; UI.notify(t, 'bad'); logMsg(t, 'bad'); } } }
    if (G.day % 5 === 0 && this.guests.size) this.walkHome();
  },
  sendHome(u) {
    moveUnit(u, wayHome(u.c, u.h)); u.path = null; u.ord = null; u.prog = 0; u.ent = 0; u.landing = false; u.goal = undefined; u.org = Math.min(u.org, typeOf(u).org * 0.4);
  },
  // AI brigades abroad with nothing left to fight march home
  walkHome() {
    let n = 8; const need = {};
    for (const u of G.units) {
      if (n <= 0) break; if (u.c === G.player || u.sail || (u.path && u.path.length) || (u.ord && u.ord.k === 'attack')) continue;
      const k = G.ctrl[u.h]; if (k === u.c || !this.ok(u.c, k)) continue;
      if (this.isBase(u)) continue;
      if (need[u.c] === undefined) { const en = enemiesOf(u.c); need[u.c] = en.length > 0 && this.hostFront(u.c, en).length > 0; }
      if (need[u.c] && !this.list().some(x => x.grace && x.g === u.c && x.h === k)) continue;
      n--; const to = nearestOwn(u.c, u.h), p = to >= 0 ? findPath(u.c, u.h, to, 14000, true) : null;
      if (p && p.length) { u.path = p; u.ord = { k: 'move' }; u.prog = 0; u.goal = to; } else if (!Landing.bring(u.c, [u])) this.sendHome(u);
    }
  },
  monthly() {
    const d = G.dip, P = G.player;
    // a country attacked from its neighbour's land may strike back at the neighbour, but it threatens first: v[3] is the day on which it means war
    for (const w of [...G.wars]) for (const hs in w.via || {}) {
      const h = +hs, v = w.via[hs], [day, g, foe, due] = v;
      if (foe === P || !G.ec[h] || !G.ec[g] || !G.ec[foe] || atWar(foe, h) || Pol.allied(foe, h) || truceOn(foe, h) || G.day - day > 730) continue;
      const strong = Pol.power(foe) > 0.8 * Pol.seenPower(foe, h), open = this.auto(g, h) || this.list().some(x => x.h === h && x.g === g && !x.grace);
      if (due == null) { if (strong && rnd() < 0.1) { v[3] = G.day + this.WARN; this.threat(foe, h, g, v); } continue; }
      if (!open || !strong) { v.length = 3; News.tell('troops', [foe, h], `${cname(foe)} drops its threat against ${h === P ? 'us' : cname(h)}. Reason: ${strong ? `the way for ${g === P ? 'our' : cname(g) + "'s"} brigades is closed` : `it is no longer strong enough`}`, M.countries[h].cap, { k: h === P ? 'good' : 'info', to: h === P ? undefined : 'log' }); continue; }
      if (G.day >= due) Pol.declare(foe, h);
    }
    // AI countries at war that cannot reach their enemy ask a neighbour for the way
    for (let c = 0; c < NC(); c++) {
      if (c === P || !G.ec[c] || M.countries[c].kind === 'rebel' || M.countries[c].kind === 'civil') continue;
      const en = enemiesOf(c).filter(e => M.countries[e].kind !== 'rebel' && M.countries[e].kind !== 'civil'); if (!en.length || rnd() > 0.5) continue;
      const nb = Pol.neighbours(c); if (en.some(e => nb.includes(e)) || this.hostFront(c, en).length) continue;
      for (const h of nb) {
        const e = en.find(x => x !== h && Pol.neighbours(h).includes(x)); if (e == null || atWar(c, h) || this.ok(c, h)) continue;
        if (h === P) { if (!Ops.cool('askpass:' + c)) { Ops.setCool('askpass:' + c, 240); this.askCard(c, e); } break; }
        if (this.accept(c, h).ok) { this.grant(h, c, 365); Pol.addRel(h, e, -10); logMsg(`${cname(h)} lets ${cname(c)}'s brigades through to fight ${cname(e)}`, e === P ? 'bad' : 'info', M.countries[h].cap); break; }
      }
    }
  },
  // "Close your land to them, or it means war". A weak country without an alliance with the guest gives in half of the time
  threat(foe, h, g, v) {
    const P = G.player, us = h === P, bound = this.auto(g, h), t = `${cname(foe)} threatens ${us ? 'us' : cname(h)} with war in ${this.WARN} days. Reason: ${g === P ? 'our' : cname(g) + "'s"} brigades attack it from ${us ? 'our' : 'that'} land`;
    News.tell('troops', [foe, h], t, M.countries[h].cap, { k: us ? 'bad' : 'info', s: 3.5, quiet: us });
    if (!us) { if (!bound && Pol.seenPower(h, foe) > Pol.power(h) * 1.5 && rnd() < 0.5) this.close(h, g); return; }
    UI.eventCard({ kind: 'war', title: `${cname(foe)} threatens us with war`, hex: M.countries[foe].cap, text: `${cname(g)}'s brigades attack ${cname(foe)} from our land. ${cname(foe)} gives us until ${dateStr(v[3])} to stop it.${bound ? ` ${cname(g)} is our ally: its brigades may cross our land as long as the alliance lasts.` : ''}`,
      options: [...(bound ? [] : [{ label: `Close our land to ${cname(g)}`, effect: `Relations with ${cname(g)} −10. Its brigades have a month to leave. The threat ends.`, fn: deed('closeLand', g) }]), { label: bound ? 'Let them come' : 'Refuse', effect: `${cname(foe)} attacks after ${dateStr(v[3])}, if it is still strong enough.`, fn: () => { } }] });
  },
  askCard(c, e) {
    const P = G.player;
    UI.eventCard({ kind: 'diplomacy', title: `${cname(c)} asks for passage`, hex: M.countries[c].cap,
      text: `${cname(c)} is at war with ${cname(e)} and cannot reach it. Its government asks us to let its brigades march through our land.`,
      options: [
        { label: 'Open our land to them', effect: `Relations with ${cname(c)} +12, with ${cname(e)} −20. If they attack from our land, ${cname(e)} gets a reason for war against us. We can close it again on their page.`, fn: deed('openLand', c, e) },
        { label: 'Refuse', effect: `Relations with ${cname(c)} −5.`, fn: deed('rel', c, -5) },
      ] });
  },
};
{
  const wa = Pol.wouldAccept.bind(Pol), pr = Pol.propose.bind(Pol);
  Pol.wouldAccept = function (from, to, kind) {
    if (kind === 'pass') return Pass.accept(from, to);
    const r = wa(from, to, kind);
    // a country that fears a stronger neighbour looks for protection sooner
    if (!r.ok && kind === 'join' && !atWar(from, to)) {
      const rel = Pol.rel(from, to), foe = Pol.neighbours(to).find(k => k !== from && G.ec[k] && Pol.rel(to, k) <= -40 && Pol.seenPower(to, k) > Pol.power(to));
      if (foe != null) return rel >= 20 ? { ok: true, why: '' } : { ok: false, why: `They fear ${cname(foe)} and would join at relations of 20 or more (now ${rel < 0 ? '−' + -rel : rel})` };
    }
    return r;
  };
  Pol.propose = function (from, to, kind, bloc) {
    if (kind !== 'pass') { const r = pr(from, to, kind, bloc); Pass.dirty(); return r; }
    const r = Pass.accept(from, to); if (!r.ok) { this.addRel(from, to, -2); return r; }
    Pass.grant(to, from, 365); this.addRel(from, to, 3); for (const e of enemiesOf(from)) this.addRel(to, e, -10);
    logMsg(`${cname(to)} opens its land to ${cname(from)}'s brigades for a year`, 'info'); return r;
  };
  // the answer to our envoy: what the treaty brings, from what to what, or what is missing
  const ask = Pol.propose;
  Pol.propose = function (from, to, kind, bloc) {
    if (from !== G.player) return ask.call(this, from, to, kind, bloc); const look = () => ({ r: this.rel(from, to), u: this.unionBonus(from), t: G.dip.trade.filter(x => x.includes(from)).length, a: this.defenders(from).length, m: bloc ? bloc.members.length : 0 }), a = look(), r = ask.call(this, from, to, kind, bloc), b = look(), T = (n, x, y, g) => ({ k: 't', n, from: x, to: y, g }), pc = v => `+${(v * 100).toFixed(1)}%`;
    const what = { trade: 'Trade deal', nap: 'Pact', alliance: 'Alliance', join: bloc ? bloc.name : 'Bloc', pass: 'Passage' }[kind], l = [{ k: 'rel:' + to, from: a.r, to: b.r }];
    if (r.ok) l.unshift(...{ trade: [T('Our trade deals', a.t, b.t, 1)], nap: [T('No attack until', '', dateStr(G.day + 1825), 1)], alliance: [T('Who defends us', a.a, b.a, 1)], join: [T('Members', a.m, b.m, 1)], pass: [T('Their land', 'closed', 'open', 1)] }[kind]);
    if (r.ok && Math.abs(b.u - a.u) > 5e-4) l.push(T('Treaty bonus', pc(a.u), pc(b.u), Math.sign(b.u - a.u)));
    Res.done(`${what}, ${cname(to)}: ${r.ok ? 'signed' : 'no'}`, null, null, r.ok ? 't' : 'rel:' + to, { l, c: to, h: M.countries[to].cap, bad: !r.ok, note: !r.ok ? `${r.why}.` : kind === 'pass' ? `Our brigades may cross it until ${dateStr(G.day + 365)}.` : Math.abs(b.u - a.u) > 5e-4 ? 'The bonus counts for our output.' : null }); return r;
  };
  // war between host and guest: the guests are driven out, nobody starts a war from inside the other's capital
  const dw = declareWar;
  declareWar = function (a, b, text) {
    const was = !atWar(a, b) && a !== b, r = dw(a, b, text);
    if (was && G.dip) {
      let n = 0; for (const u of G.units) if (!u.sail && ((u.c === a && G.ctrl[u.h] === b) || (u.c === b && G.ctrl[u.h] === a))) { Pass.sendHome(u); n++; }
      G.dip.acc = Pass.list().filter(x => !((x.h === a && x.g === b) || (x.h === b && x.g === a))); Pass.dirty(); if (n) rebuildIndex();
    }
    return r;
  };
}
onDay(18, () => Pass.monthly());
