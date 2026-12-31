/* Europe 2026 — production lines (military equipment, consumer goods, exports) with input chains,
   unemployment, programmes that speed up integration, and redrawing districts for integrated land.
   Loaded after military2.js. */
'use strict';

let LINES;

let LINEV;   // what goods for export and for our own people do
let JOBSTEP;   // the part of its way that unemployment goes in a month
fromData(({ rules: { economy: E } }) => { LINES = E.lines; JOBSTEP = E.jobStep; LINEV = E.goods; });
const Econ2 = {
  ensure(c) { const e = G.ec[c]; if (!e) return null; if (!e.lines) e.lines = { mil: 0.15, cons: 0.55, exp: 0.3 }; if (e.unemp == null) e.unemp = (defOf(c).economy || NODEF).unemployment ?? DATA.rules.countryDefaults.economy.unemployment; if (e.exp0 == null) e.exp0 = e.expU = (e.l1 || e.lines).exp; return e; },
  // how well each line's inputs are covered. The old rule below counts only before the first market of a game
  inputs(c, have, n) {
    if (Trade.ready()) { const out = {}; for (const k in LINES) out[k] = Math.max(0.3, Math.min(1, Trade.cover(c, k))); return out; }   // what came in this month (trade.js)
    const e = G.ec[c]; if (!have) { have = {}; n = 0; for (const h of M.playable) if (G.ctrl[h] === c) { n++; for (let k = 0; k < M.resNames.length; k++) if (M.res[h * M.resNames.length + k]) have[M.resNames[k]] = (have[M.resNames[k]] || 0) + 1; } }
    const trade = G.dip ? G.dip.trade.filter(x => x[0] === c || x[1] === c).length : 0;
    const sanc = e.sanctioned || 0; const out = {};
    for (const k in LINES) {
      // most inputs come from the world market; our own mines and trade deals cover the rest, sanctions and dear energy cut supply
      let own = 0; for (const r of LINES[k].needs) own += Math.min(1, (have[r] || 0) / Math.max(2 / STEP ** 2, n * 0.008));
      own /= LINES[k].needs.length;
      const s = 0.68 + own * 0.25 + Math.min(0.1, trade * 0.03) - sanc * 0.4 - Math.max(0, (G.world.ePrice || 1) - 1) * 0.15 * (e.eBal < 0 ? 1 : 0);
      out[k] = Math.max(0.3, Math.min(1, s));
    }
    return out;
  },
  // the lines count on the 1st (output, stability) and on the 6th (equipment, prices, jobs). Both times those of the 1st count, so that moving
  // a slider in between brings nothing
  keep(e) { if (!e.l1 && dateOf(G.day).getUTCDate() < 6) e.l1 = e.lines; },
  // the slider that was moved stays where it was put (5% to 80%); the other two share the rest as they did before
  setLine(c, k, v) { const e = this.ensure(c); this.keep(e); e.lines = this.moved(e.lines, k, v); },
  moved(L, k, v) {
    const [a, b] = Object.keys(LINES).filter(x => x !== k); v = Math.max(0.05, Math.min(0.8, v));
    const rest = 1 - v, x = Math.max(0.05, Math.min(rest - 0.05, rest * L[a] / (L[a] + L[b] || 1)));
    return { ...L, [k]: v, [a]: x, [b]: rest - x };
  },
  // ---- parts of the monthly round that only read and answer, for the round itself and for a forecast with a changed copy of e
  // equipment above what the budget buys, and how many consumer goods there are above (or below) what people need
  goods(e, L = e.lines, inp = e.inp || { mil: 0.7, cons: 0.7, exp: 0.7 }) { return { lineEq: Math.max(0, (L.mil - 0.1) * 0.6 * inp.mil), consX: (L.cons - 0.5) * inp.cons }; },
  // what consumer goods above (or below) the need do in a month: points for [workers, urban professionals], and prices
  goodsMood(x, g) { return x > 0 ? [g[2] < 20 ? x * 2 : 0, g[6] < 20 ? x * 1.5 : 0] : x < -LINEV.missed ? [(x + LINEV.missed) * LINEV.anger, (x + LINEV.missed) * LINEV.anger * 0.7] : [0, 0]; },
  goodsPrice: x => x * (x < 0 ? LINEV.dear : 0.15),
  usualJobs: c => (defOf(c).economy || NODEF).unemployment ?? DATA.rules.countryDefaults.economy.unemployment,   // people without work in this country in usual times
  jobsMood(u, c) { const m = Math.max(8, c == null ? 0 : this.usualJobs(c) + 0.5); return u > m ? [-(u - m) * 0.12, -(u - m) * 0.04] : [0, 0]; },   // what unemployment above 8% costs a month: points of the workers, and stability
  // unemployment it moves toward: growth, sanctions, programmes, war and the lines
  jobsTarget(c, e = G.ec[c], L = e.lines) {
    const progs = e.progs.filter(p => p.left > 0).length + (G.lines ? G.lines.filter(x => x.c === c && Line.building(x)).length : 0), mob = enemiesOf(c).length ? 1.5 : 0, gr = felt(c, e);
    return this.usualJobs(c) + Math.max(0, -gr) * 1.2 - Math.max(0, gr - 2) * 0.5 + (e.bankrupt > 0 ? 6 : 0) + (e.sanctioned || 0) * 8 - progs * 0.3 - mob - (L.mil - 0.15) * 6 + Tax.jobs(c, e) + (e.inp && e.inp.exp < 0.6 ? 1 : 0);
  },
  // a month of integration by a programme in these hexes
  join(c, p, hexes) { const n = part((p.scope === 'district' ? 2 : p.scope === 'region' ? 1.5 : 0.3) * (p.w ?? 1)); if (n) for (const h of hexes) if (G.owner[h] === c && G.integ[h] < 100) G.integ[h] = Math.min(100, G.integ[h] + n); },
  setLines(c, l) { const e = this.ensure(c); const t = l.mil + l.cons + l.exp || 1; this.keep(e); e.lines = { mil: l.mil / t, cons: l.cons / t, exp: l.exp / t }; },
  monthly() {
    const nC = NC(), R = M.resNames.length; const have = Array.from({ length: nC }, () => ({})), cnt = new Int32Array(nC);
    for (const h of M.playable) { const c = G.ctrl[h]; if (c >= nC) continue; cnt[c]++; for (let k = 0; k < R; k++) if (M.res[h * R + k]) { const o = have[c]; o[M.resNames[k]] = (o[M.resNames[k]] || 0) + 1; } }
    for (let c = 0; c < nC; c++) {
      const e = this.ensure(c), so = G.so[c]; if (!e || !so) continue;
            const inp = this.inputs(c, have[c], cnt[c]); e.inp = inp; const L = e.l1 || e.lines; delete e.l1; this.getUsed(e, L);
      // military line: equipment above what the budget buys. Consumer line: content consumers, lower prices
      const { lineEq, consX: cons } = this.goods(e, L, inp); e.lineEq = lineEq;
      const [w, u] = this.goodsMood(cons, so.grp); if (w) grp(c, 2, w); if (u) grp(c, 6, u);
      e.infl = Math.max(-1, e.infl - this.goodsPrice(cons));
      e.unemp = Math.max(1.5, Math.min(35, e.unemp + (this.jobsTarget(c, e, L) - e.unemp) * JOBSTEP));
      const [a, s] = this.jobsMood(e.unemp, c); if (a) { grp(c, 2, a); so.stab = Math.max(0, so.stab + s); }
      // programmes speed up integration of the land they cover
      for (const p of e.progs) if (p.left > 0 && p.hexes) this.join(c, p, p.hexes);
      // AI: lines follow the situation
      if (c !== G.player && rnd() < 0.1) { const war = enemiesOf(c).length > 0 || (G.aiPlan && G.aiPlan[c]); this.setLines(c, war ? { mil: 0.35, cons: 0.4, exp: 0.25 } : { mil: 0.15, cons: 0.5, exp: 0.35 }); }
      // AI redraws integrated land into its own districts now and then
      if (c !== G.player && rnd() < 0.05) for (const h of ownHexes(c)) if (G.owner[h] === c && this.canRedraw(c, h)) { this.redraw(c, h, this.redrawTarget(c, h)); break; }
    }
  },
  // export growth, read by the economy each month. Above half of industry each point brings less than a third
  getUsed(e, L = e.lines) { e.expU += (L.exp - e.expU) * LINEV.used; },
  // The world buys more from us once, not every year anew: most of a change is only felt until everybody is used to it (e.expU follows the slider, e.exp0 is where the country began)
  growthAdj(c, e = G.ec[c]) {
    if (!e || !e.lines) return 0; const f = x => Math.min(x, 0.5) - 0.3 + Math.max(0, x - 0.5) * 0.3, x = e.lines.exp, V = LINEV, u = e.expU ?? x, s = e.exp0 ?? x;
    return (V.stays * f(x) + (1 - V.stays) * (f(s) + f(x) - f(u))) * 4 * (e.inp ? e.inp.exp : 0.7) - (e.lines.mil - 0.15) * 1.5;
  },
  /* ------------------------------------------------ redrawing districts */
  canRedraw(c, h) { return G.owner[h] === c && G.ctrl[h] === c && G.integ[h] >= 100 && M.country[h] !== c && !(G.distx && G.distx[h] != null && this.isOurs(c, G.distx[h])); },
  isOurs(c, d) { return M.playable.some(x => M.district[x] === d && M.country[x] === c) || (G.newDist || []).some(n => n.id === d && n.c === c); },
  redrawTarget(c, h) {
    for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q]; if (j >= 0 && G.owner[j] === c && this.isOurs(c, M.district[j])) return M.district[j]; }
    // no own district next door: if enough integrated land lies together, found a new district
    const grpH = [h]; const seen = new Set([h]);
    for (let i = 0; i < grpH.length && grpH.length < hexesOf(12); i++) for (let q = 0; q < 6; q++) { const j = M.nb[grpH[i] * 6 + q]; if (j >= 0 && !seen.has(j) && G.owner[j] === c && G.integ[j] >= 100 && M.country[j] !== c) { seen.add(j); grpH.push(j); } }
    return grpH.length >= hexesOf(6) ? -1 : null;
  },
  redraw(c, h, d) {
    if (d == null) return false;
    G.distx = G.distx || {}; G.newDist = G.newDist || [];
    if (d === -1) {
      const nm = (M.placeAt.get(h) || { n: nearPlaceName(h).replace(/^(near|in) /, '') }).n;
      M.districts.push({ n: `New ${nm}`, c }); d = M.districts.length - 1; G.newDist.push({ n: M.districts[d].n, c, id: d });
      const grpH = [h]; const seen = new Set([h]);
      for (let i = 0; i < grpH.length && grpH.length < hexesOf(12); i++) for (let q = 0; q < 6; q++) { const j = M.nb[grpH[i] * 6 + q]; if (j >= 0 && !seen.has(j) && G.owner[j] === c && G.integ[j] >= 100 && M.country[j] !== c) { seen.add(j); grpH.push(j); } }
      for (const x of grpH) { M.district[x] = d; G.distx[x] = d; G.unrest[x] = Math.max(0, G.unrest[x] - 10); }
    } else { M.district[h] = d; G.distx[h] = d; G.unrest[h] = Math.max(0, G.unrest[h] - 8); }
    if (typeof dirtyMap !== 'undefined') dirtyMap = true;
    return true;
  },
  /* the player moves land himself (MAP-11). patch: all land around h that could move; choices: our districts next to it */
  patch(c, h) { if (!this.canRedraw(c, h)) return []; const l = [h], seen = new Set(l); for (let i = 0; i < l.length; i++) for (let q = 0; q < 6; q++) { const j = M.nb[l[i] * 6 + q]; if (j >= 0 && !seen.has(j) && this.canRedraw(c, j)) { seen.add(j); l.push(j); } } return l; },
  choices(c, hs) { const s = new Set(), no = new Set(); for (const h of hs) for (let q = 0; q < 6; q++) { const j = M.nb[h * 6 + q], d = j >= 0 && G.owner[j] === c ? M.district[j] : -1; if (d < 0 || s.has(d) || no.has(d)) continue; (this.isOurs(c, d) ? s : no).add(d); } return [...s]; },
  // d: one of our districts, or -1 with a name for a new one
  move(c, hs, d, name) {
    G.distx = G.distx || {}; G.newDist = G.newDist || []; if (d === -1) { if (hs.length < hexesOf(6)) return false; M.districts.push({ n: name, c }); d = M.districts.length - 1; G.newDist.push({ n: name, c, id: d }); }
    for (const h of hs) { M.district[h] = d; G.distx[h] = d; G.unrest[h] = Math.max(0, G.unrest[h] - 8); } if (typeof dirtyMap !== 'undefined') dirtyMap = true; return true;
  },
  // restore district changes from a save
  pristine() { if (!M.district_0) { M.district_0 = M.district.slice(); M.nDist0 = M.districts.length; } },
  load() { this.pristine(); M.district.set(M.district_0); M.districts.length = M.nDist0; for (const nd of G.newDist || []) { M.districts[nd.id] = { n: nd.n, c: nd.c }; } for (const k in G.distx || {}) M.district[+k] = G.distx[k]; },
  reset() { this.pristine(); M.district.set(M.district_0); M.districts.length = M.nDist0; },
};

(function () {
  onDay(6, () => { if (G.so) Econ2.monthly(); });
  const ld = Local.load.bind(Local), rs = Local.reset.bind(Local);
  Local.load = function () { ld(); Econ2.load(); };
  Local.reset = function () { rs(); Econ2.reset(); };
  // unemployment feeds radical parties
  const cr = Parties.crisis.bind(Parties);
  Parties.crisis = function (c) { const e = G.ec[c]; return cr(c) + (e && e.unemp > Math.max(9, Econ2.usualJobs(c) + 1) ? (e.unemp - Math.max(9, Econ2.usualJobs(c) + 1)) / 6 : 0); };
})();
