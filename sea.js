/* Europe 2026 — the sea: routes around the land, days of a transport, and where the brigades land.
   Nothing here changes the game: the screen asks, and sends the brigades. */
'use strict';

let SEAV;   // values of the sea: longest transport and speed (km, km a day), boarding from a beach, landings
fromData(({ rules: R }) => { SEAV = R.sea; });
const Sea = {
  get KM() { return SEAV.km; }, get SPEED() { return SEAV.speed; },
  _t: null,
  // the sea hexes next to every hex, and links over narrow waters that are smaller than a hex:
  // the Bosphorus, and inlets with a harbour that the map draws as a lake (fjords, the Forth, the Gulf of Corinth)
  net() {
    if (this._t && this._t.map === M.ctype) return this._t;
    const N = M.N, nb = new Int32Array(N * 6).fill(-1), part = new Int32Array(N).fill(-1), waters = [];
    for (let i = 0; i < N; i++) {
      if (M.ctype[i] === 1) continue;
      const r = (i / M.cols) | 0, c = i % M.cols, o = r & 1, D = [[0, 1], [1, o], [1, o - 1], [0, -1], [-1, o - 1], [-1, o]];
      for (let k = 0; k < 6; k++) { const r2 = r + D[k][0], c2 = c + D[k][1]; if (r2 < 0 || r2 >= M.rows || c2 < 0 || c2 >= M.cols) continue; const j = r2 * M.cols + c2; if (M.ctype[j] === 0) nb[i * 6 + k] = j; }
    }
    for (let i = 0; i < N; i++) if (M.ctype[i] === 0 && part[i] < 0) { const q = [i], w = waters.length; part[i] = w; for (let x = 0; x < q.length; x++) for (let k = 0; k < 6; k++) { const j = nb[q[x] * 6 + k]; if (j >= 0 && part[j] < 0) { part[j] = w; q.push(j); } } waters.push(q); }
    const link = new Map(), tie = (a, b) => { const d = Math.max(1, Math.round(hexDist(a, b))); for (const [x, y] of [[a, b], [b, a]]) { if (!link.has(x)) link.set(x, []); link.get(x).push([y, d]); } };
    const near = (h, ok) => { let b = -1, bd = 1e9; for (let i = 0; i < N; i++) if (part[i] >= 0 && ok(part[i])) { const d = hexDist(h, i); if (d < bd) { bd = d; b = i; } } return b; };
    const open = w => waters[w].length >= hexesOf(500);
    waters.forEach((q, w) => { if (open(w)) return; let a = -1, b = -1, bd = 7 / STEP; for (const h of q) { const j = near(h, open), d = hexDist(h, j); if (d < bd) { bd = d; a = h; b = j; } } if (a >= 0) tie(a, b); });
    // straits: a town beside the strait, and a town on the sea behind it. Wide hexes can close the way past Copenhagen as well
    const at = re => (M.places.find(p => re.test(Cities.old(p))) || {}).i;
    for (const [town, behind] of [[/^Istanbul/, /^Trabzon/], [/^København/, /^Stockholm/]]) {
      const s = at(town), b = at(behind); if (s == null || b == null) continue; const inner = part[near(b, open)], x = near(s, w => w === inner), y = near(s, w => open(w) && w !== inner);
      if (x >= 0 && y >= 0 && hexDist(s, y) * M.HEX < 300) tie(x, y);
    }
    return this._t = { map: M.ctype, nb, link, open: h => open(part[h]), D: new Uint16Array(N), from: new Int32Array(N) };
  },
  // steps of one hex over the sea from any of these coast hexes, up to max; stops at the coast hex goal. Returns the steps to goal, or -1
  // c: whose brigades. A strait that is closed to them is no way
  search(starts, max, goal = -1, c = -1) {
    const { nb, link, D, from } = this.net(), wall = Strait.wall(c), B = [], put = (d, h, f) => { if (d >= D[h] || d > max || (wall && wall.has(h))) return; D[h] = d; from[h] = f; (B[d] || (B[d] = [])).push(h); }; D.fill(65535);
    const end = new Set(); if (goal >= 0) { for (let k = 0; k < 6; k++) { const j = nb[goal * 6 + k]; if (j >= 0) end.add(j); } if (!end.size) return -1; }
    for (const s of starts) for (let k = 0; k < 6; k++) { const j = nb[s * 6 + k]; if (j >= 0) put(1, j, s); }
    for (let d = 1; d < B.length; d++) if (B[d]) for (const h of B[d]) {
      if (D[h] !== d) continue; if (end.has(h)) { this.last = h; return d + 1; }
      for (let k = h * 6, e = k + 6; k < e; k++) if (nb[k] >= 0) put(d + 1, nb[k], h);
      const l = link.get(h); if (l) for (const [j, w] of l) put(d + w, j, h);
    }
    return -1;
  },
  _r: new Map(),
  // the way from a port to a landing hex: { km, path: [hexes from the port to the landing] }, or null when no sea joins them
  route(a, b, c = -1) {
    const w = c >= 0 && Strait.wall(c) ? Strait.sig(c) : '', key = a * 100000 + b + w; if (this._r.map !== M.ctype) { this._r.clear(); this._r.map = M.ctype; } if (this._r.has(key)) return this._r.get(key);
    const n = a === b ? -1 : this.search([a], 60000, b, c); let r = null;
    if (n > 0) { const path = [b]; let x = this.last; const from = this._t.from; while (x !== a) { path.push(x); x = from[x]; } path.push(a); r = { km: Math.round(n * M.HEX), path: path.reverse() }; }
    if (this._r.size > 300) this._r.clear(); this._r.set(key, r); return r;
  },
  // days at sea for so many km. from: where they board. Without a port boats bring them to the ships, which takes longer and costs more
  days(c, km, from = -1) { return Math.ceil(km / (this.SPEED * (1 + (G.ec && G.ec[c] ? techFx(c, 'sea') : 0)))) + 1 + (from >= 0 && !this.port(from) ? SEAV.beach.days : 0); },
  port: h => (M.flags[h] & 2) !== 0,
  // may a brigade board here? Every coast that we or a friend hold
  canBoard(u) { return !u.sail && (M.flags[u.h] & 1) !== 0 && (G.ctrl[u.h] === u.c || friendly(u.c, G.ctrl[u.h]) || G.occ[u.h] != null && G.occ[u.h].c === u.c); },
  // the coast hexes that ships from these ports can reach
  reach(ports, c = -1) { this.search(ports, Math.floor(this.KM / M.HEX) - 1, -1, c); const { nb, D } = this._t; return h => { for (let k = h * 6, e = k + 6; k < e; k++) if (nb[k] >= 0 && D[nb[k]] < 65535) return true; return false; }; },
  // brigades of c already on their way to a hex
  coming(c, h) { let n = 0; for (const u of G.units) if (u.c === c && u.sail && u.sail.to === h) n++; return n; },
  // who can sail to the coast hex t, and where each brigade lands: STACK brigades a hex, the others up to two hexes further along the coast.
  // { go: [{ u, to, km, days, path, cost }], stay, km, days (of the longest trip), cost in $bn, men: lost on the way out of a battle, why: why nobody, or not everybody, sails }
  plan(us, t) {
    const list = us.filter(u => this.canBoard(u)), out = { go: [], stay: list.length, km: 0, days: 0, cost: 0, men: 0, why: '' };
    if (!list.length) { out.why = 'Brigades board at a coast that we hold'; return out; }
    const c = list[0].c, taken = new Map(), left = h => room(c, h) - this.coming(c, h) - (taken.get(h) || 0);
    const beach = this.ring(t, 2).filter(h => h === t || ((M.flags[h] & 1) && canEnter(c, h) && (G.ctrl[h] === c || G.ctrl[h] === G.ctrl[t]) && !uAt(h).some(x => atWar(c, x.c))));
    let far = 0, none = 0, full = 0, ships = Ships.cap(c) - Ships.used(c), few = 0;
    for (const u of list) {
      const r0 = this.route(u.h, t, c); if (!r0) { none++; continue; } if (r0.km > this.KM) { far = Math.max(far, r0.km); continue; } if (ships <= 0) { few++; continue; }
      const to = beach.find(h => left(h) > 0 && this.route(u.h, h, c) && this.route(u.h, h, c).km <= this.KM); if (to == null) { full++; continue; }
      const r = this.route(u.h, to, c); ships--; taken.set(to, (taken.get(to) || 0) + 1); out.stay--;
      const cost = this.fare(u, r.km), foe = closeFoes(u), held = isEngagedDefender(u); out.cost += cost; if (held || foe.length) out.men += Math.round(u.men * rearguard(u, foe, held).men);
      out.go.push({ u, to, km: r.km, days: this.days(c, r.km, u.h), path: r.path, cost, beach: !this.port(u.h) }); out.km = Math.max(out.km, r.km); out.days = Math.max(out.days, this.days(c, r.km, u.h));
    }
    if (few) out.why = `${out.go.length ? `${out.go.length} sail, ${out.stay} stay` : 'Nobody sails'}: our ships carry ${Ships.cap(c)} brigades at the same time${Ships.used(c) ? `, ${Ships.used(c)} are at sea now` : ''}`;
    else if (full) out.why = `${out.go.length ? `${out.go.length} sail, ${out.stay} stay` : 'Nobody sails'}: the hex is full`;
    else if (far) out.why = `Too far: ${far.toLocaleString('en')} km by sea, limit ${this.KM.toLocaleString('en')} km`;
    else if (none) out.why = this.shutTo(c, list[0].h, t) || 'No way by sea';
    return out;
  },
  // what a trip costs: ships have one price for everybody. For every 1,000 km, and at least a fifth of it
  fare(u, km) { const e = G.ec && G.ec[u.c]; return e ? FORCEV.ship * Math.max(0.2, km / 1000) * (this.port(u.h) ? 1 : SEAV.beach.cost) * (1 - techFx(u.c, 'sea')) : 0; },
  // puts the brigades of a plan on their ships. The price goes on the debt, and whoever leaves a battle pays like on land
  send(plan) {
    for (const x of plan.go) {
      const foe = closeFoes(x.u), held = isEngagedDefender(x.u); if (held || foe.length) payRearguard(x.u, foe, held);
      if (G.ec[x.u.c]) G.ec[x.u.c].debt += x.cost; x.u.sail = { to: x.to, d: x.days, d0: x.days, km: x.km }; x.u.path = null; x.u.ord = null;
    }
    if (plan.go.length) rebuildIndex(); return plan.go.length;
  },
  // the question before sailing, in words: distance, days, price, what a battle costs, and supply at the other end
  ask(plan, t) {
    const n = plan.go.length; if (!n) return plan.why; const c = plan.go[0].u.c, L = this.landing(c, t);
    let s = `${n} brigade${n > 1 ? 's' : ''} to ${nearPlaceName(t)}: ${plan.km.toLocaleString('en')} km, ${plan.days} days, ${money(plan.cost)}.`;
    if (plan.go.some(x => x.beach)) s += ` There is no port here: boarding takes ${SEAV.beach.days} days longer and costs more.`;
    if (plan.men) s += ` They leave the enemy behind them: about ${plan.men.toLocaleString('en')} men lost.`;
    if (!L.ok) s += ` No port or city there: ships bring supply over the beach, enough for the coast and about ${L.beach} km inland.${L.port >= 0 ? ` Nearest port or city: ${nearPlaceName(L.port).replace(/^near /, '')}, ${L.km} km.` : ''}`;
    return s + (plan.stay ? ` ${plan.why}.` : '');
  },
  // will brigades be supplied where they land? { ok, port: the nearest city or port, km } for the question before sailing
  landing(c, t) {
    const good = h => isHub(c, h) || (M.flags[h] & 2) !== 0; if (G.ctrl[t] === c || friendly(c, G.ctrl[t]) || this.ring(t, 1).some(good)) return { ok: true };
    const h = this.ring(t, ringsOf(12)).find(good); return { ok: false, beach: Math.round(SEAV.beach.supply / 4) * Math.round(M.HEX), port: h ?? -1, km: h == null ? 0 : Math.round(hexDist(t, h) * M.HEX) };
  },
  // there would be a way, but a strait is closed to c
  shutTo(c, a, b) { const l = Strait.keys().filter(x => Strait.state(x, c)); return l.length && !this.route(a, b, c) && this.route(a, b) ? `Closed to our ships: ${Strait.name(l[0])}` : ''; },
  // hexes around a place, nearest first. ring0: water too
  ring0(h, n) { const l = []; for (let i = 0; i < M.N; i++) if (hexDist(i, h) <= n) l.push(i); return l; },
  ring(h, n) { const l = [h], seen = new Set(l); let from = 0; for (let d = 0; d < n; d++) { const to = l.length; for (; from < to; from++) for (let k = 0; k < 6; k++) { const j = M.nb[l[from] * 6 + k]; if (j >= 0 && !seen.has(j)) { seen.add(j); l.push(j); } } } return l; },
  // where a brigade that arrives now comes ashore: its hex, or the nearest coast hex with room
  shore(c, t) { return room(c, t) > 0 ? t : this.ring(t, 2).find(h => (M.flags[h] & 1) && room(c, h) > 0 && canEnter(c, h) && !uAt(h).some(x => atWar(c, x.c))) ?? this.further(c, t); },
  // all full there: further along the coast, else home
  further(c, t) { const h = this.ring(t, ringsOf(12)).find(h => (M.flags[h] & 1) && room(c, h) > 0 && (G.ctrl[h] === c || friendly(c, G.ctrl[h])) && !uAt(h).some(x => atWar(c, x.c))); return h ?? wayHome(c, t); },
};
