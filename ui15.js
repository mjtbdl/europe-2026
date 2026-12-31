/* Europe 2026: a card before you act (version 5.5). Everything that cannot be taken back for free asks first: a card says what it does in at most five
   numbers and one sentence, Cancel is on the left, and the right key names the deed and its price. The page itself keeps only the name, one short fact and ›.
     CCARD   the cards of the page of a country: (c, d) => card.   ASK (ui5.js, and below)   the cards of all other pages: d => card
     a card  { t: title, flag: country, l: [[name, value, bad?]], s: sentence, y: the right key, war: it is red, off: why it is not possible yet,
               c: [{ v, n, f }] things to choose from, v: the chosen one, ask: the words above them }. d.v is what was chosen last.
   The numbers come from the same rules that the deed uses (DEEDV, HOMEV, INFV, forecasts), never from here */
'use strict';

const Cards = {
  MOST: 5, on: null, last: null,   // on: the card that is open. last: the window that was drawn last, to bring it back after Cancel

  /* -------- rows of a page: name, one short fact, › */
  // off: why it is not possible yet. The row turns grey and its card can still be read, unless dead: then nothing opens
  row(a, name, fact = '', o = {}) {
    const say = o.dead && !fact && o.off ? `<i class="why2">${esc(o.off)}</i>` : ''; return `<button class="ln${o.off ? ' off' : ''}${o.run ? ' run' : ''}${o.on != null ? ' pick' : ''}${o.on ? ' on' : ''}" ${o.act ? 'data-act' : 'data-a'}="${a}" ${o.data || ''} ${o.dead ? no(o.off || '') : ''}>${o.flag != null ? flag(o.flag) : ''}<span class="grow">${name}${o.sub ? ` <i class="gn">${o.sub}</i>` : ''}${say}</span>${o.raw ? fact : fact ? `<i>${fact}</i>` : ''}${o.col ? `<i class="c2">${o.col}</i>` : ''}${o.on != null || o.dead ? '' : OPENS}</button>`;
  },
  act: (a, name, fact, data = '', o = {}) => Cards.row(a, name, fact, { ...o, act: 1, data }),
  // the few words that a grey row has room for
  miss(why) { const t = String(why), n = /influence of (\d+)/.exec(t), k = /network of (\d+)/.exec(t), d = /(\d+ (?:days?|months?))/.exec(t); return n ? `influence ${n[1]}` : k ? `network ${k[1]}` : d ? d[1] : 'not yet'; },
  yes: a => (a.ok ? '<span class="good">likely yes</span>' : '<span class="bad">likely no</span>'),

  // the words over a list whose rows have a number at the right
  head: (l, r, m = '') => `<div class="lh"><span>${l}</span>${m ? `<i>${m}</i>` : ''}<i>${r}</i></div>`,
  /* -------- numbers */
  num: v => { const r = Math.round(v); return r < 0 ? '−' + -r : String(r); },
  ch(a, b) { const f = this.num, x = Math.max(-100, Math.min(100, b)); return f(a) === f(x) ? f(a) : `${f(a)} → ${f(x)}`; },
  plus: (v, u = '', n = 1) => (Math.abs(v) < 0.5 * 10 ** -n ? 'no change' : `${v < 0 ? '−' : '+'}${Math.abs(+v.toFixed(n))}${u}`),
  rel(c, v) { const r = Pol.rel(G.player, c); return [`Relations with ${cname(c)}`, this.ch(r, r + v), v < 0]; },
  /* numbers out of a text of the rules, "Growth +0.6 points, industry programmes 20% cheaper". Gives { l: rows, s: what is left as words } */
  fx(t) {
    const l = [], rest = []; let last = ''; const cap = x => x[0].toUpperCase() + x.slice(1);
    for (const p of String(t).replace(/\.\s*$/, '').split(/[,;]\s+(?=\D)|\.\s+| and (?=[^,;.]*[+−\d])/).map(x => x.trim()).filter(Boolean)) {
      let m = /^Costs ([\d.]+)% of GDP$/.exec(p); if (m) { l.push(['Price', money(G.ec[G.player].gdp * m[1] / 100)]); continue; }
      m = /^(.*?)\s*([+−]\d[\d.]*%?(?: points?)?(?: of (?:GDP|our demand))?)(.*)$/.exec(p); if (m) { let n = m[1] || last; const j = n.lastIndexOf(': '); if (j >= 0) { rest.push(n.slice(0, j)); n = n.slice(j + 2); } if (m[1]) last = m[1]; l.push([cap(n + (m[3] ? ' ' + m[3].trim() : '')), m[2], m[2][0] === '−' && !/unrest|debt|inflation|interest|spending|upkeep/i.test(n)]); continue; }
      m = /^(.+?) (?:(a third|\d+%) (faster|cheaper)|(twice) as (fast))(.*)$/.exec(p); if (m) { l.push([cap(m[1] + m[6]), m[4] ? '×2' : `${m[2] === 'a third' ? '⅓' : m[2]} ${m[3]}`]); continue; }
      m = /^(.+?) take (\d+%) less time$/.exec(p); if (m) { l.push([m[1], `${m[2]} less time`]); continue; }
      if (!/^nothing/.test(p)) rest.push(p);
    }
    return { l, s: rest.map(cap).join('. ') + (rest.length ? '.' : '') };
  },
  // the first number of such a text, short: "growth +0.6"
  main(t) { const x = this.fx(t).l[0]; return x ? `${lowFirst(x[0])} ${x[1].replace(/ points?$/, '').replace(/ of our demand$/, '')}` : ''; },

  /* -------- the card */
  html(q) {
    const l = (q.l || []).filter(Boolean).slice(0, this.MOST), on = q.c && q.c.find(x => String(x.v) === String(q.v)); return `<h2>${q.flag != null ? flag(q.flag) : ''}${esc(q.t)}</h2>${on ? `<button class="ln chs" hidden><span class="grow">${esc(q.ask || 'Choose')}</span><i>${on.n}</i>${OPENS}</button>` : ''}<div class="cf">${l.length ? `<div class="cl">${l.map(([n, v, bad]) => `<div><span>${esc(n)}</span><b class="${bad ? 'bad' : ''}">${v}</b></div>`).join('')}</div>` : ''}${q.off ? `<p class="bad">${esc(String(q.off).replace(/\.?$/, '.'))}</p>` : ''}${q.s && String(q.off || '').length < 90 ? `<p class="cs">${esc(q.s)}</p>` : ''}</div>`
      + (q.c ? `<div class="cc"><h3 class="dh">${esc(q.ask || 'Choose')}</h3>${q.c.map((x, i) => this.row('pick', x.n, x.f || '', { act: 1, data: `data-i="${i}"`, on: String(x.v) === String(q.v), off: x.off })).join('')}</div>` : '')
      + `<div class="keys"><button id="no">Cancel</button><button id="yes" class="${q.war ? 'warn' : 'pri'}" ${q.off ? 'disabled' : ''}>${q.off ? 'Not possible yet' : esc(q.y)}</button></div>`;
  },
  /* a card with things to choose from that is longer than the sheet: one row under the title names the choice, a tap on it opens the list in the place of the numbers.
     So the choice, its numbers and the two keys are always in sight together */
  fold(box, back) {
    const row = box.querySelector('.chs'), a = box.querySelector('.cf'), b = box.querySelector('.cc'), k = box.querySelector('.keys'); if (!row || box.scrollHeight <= box.clientHeight + 1) return;
    const no = k.children[0], yes = k.children[1], out = no.onclick; row.hidden = false; b.hidden = true;
    row.onclick = () => { row.hidden = a.hidden = yes.hidden = true; b.hidden = false; no.textContent = 'Back'; no.onclick = back; const on = b.querySelector('.on'); box.scrollTop = 0; if (on && on.offsetTop + on.offsetHeight > box.clientHeight - k.offsetHeight) on.scrollIntoView({ block: 'center' }); };
    return out;
  },
  // make: d => card, drawn again after every choice. go: d => the deed
  show(make, d, go) {
    d = { ...d }; const first = make(d); if (!first) return false; const from = this.place(), at = performance.now(), me = this.on = {};
    const draw = q => { if (q.c && d.v == null) d.v = q.v; UI.dialog(this.html(q), box => {
      if (this.on !== me) return; UI.openedAt = Math.max(UI.openedAt || 0, at);
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { d.v = q.c[+b.dataset.i].v; draw(make(d)); });
      box.querySelector('#no').onclick = () => this.back(from); box.querySelector('#yes').onclick = () => { if (!q.off) this.go(from, () => go(d)); }; this.fold(box, () => draw(make(d)));
    }); if (q.land && q.land.length) Wanted.lay(new Map([...q.land].map(h => [h, G.player])), [], -1, [...q.land]); };
    draw(first); this.on = me; return true;
  },
  place() {
    const b = $('mbox'); if (!$('modal').classList.contains('show') || UI.cardOpen) return null; const on = b.querySelector('.ctabs button.on');
    return on ? { c: UI.cdC, tab: on.dataset.t, y: b.scrollTop } : { win: this.last, y: b.scrollTop };
  },
  // back to the same place: the page of the country with its tab, the window before, or the page under it
  back(p) {
    this.on = null; if (!p) return UI.closeDialog(); UI.openedAt = performance.now();
    if (p.c != null) { if (!G.ec[p.c]) return UI.closeDialog(); UI.cdTab = p.tab; countryDialog(p.c); } else if (p.win) UI.dialog(...p.win); else return UI.closeDialog(); $('mbox').scrollTop = p.y;
  },
  // the deed. Its numbers were on the card, so no slip repeats them: the Journal keeps them, and an end that takes time gets its report
  go(p, fn) {
    this.on = null; const n = this.n; Act.asked = true; try { fn(); } finally { Act.asked = false; } if (this.on || !$('modal').classList.contains('show')) return; if (UI.cardOpen) return;
    if (p && p.c != null) { if (this.n === n) this.back(p); else if ($('mbox').querySelector('.ctabs') && UI.cdC === p.c) $('mbox').scrollTop = p.y; } else if (this.n === n) UI.closeDialog();
  },
  n: 0, from: null,
  // the two keys under a sheet that has more than a card: what stands in the tag of each, the deed, why not (a space: the sheet says it already)
  foot: (out, tag, name, off = '', cls = 'pri') => `${off.trim() ? `<p class="bad">${esc(off)}.</p>` : ''}<div class="keys"><button ${out}>Cancel</button><button ${tag} class="${cls}" ${off ? 'disabled' : ''}>${off ? 'Not possible yet' : esc(name)}</button></div>`,
  // a button of the page of a country. deed: (name of the deed, its data)
  country(a, c, d, deed) {
    const [k, w] = a.startsWith('sway_') ? ['sway', a.slice(5)] : a.startsWith('strait_') ? ['strait', a.slice(7)] : [a], P = G.player, page = { tariff: 'tariffSet', stopsell: 'stopSet', strait: 'straitSet' }[k];
    if (page) return this.show(ASK[page], { c, s: w }, x => ACT[page]({ ...x }));
    return !!CCARD[k] && this.show(x => CCARD[k](c, k === 'sway' ? w : x), d, x => {
      if (k === 'party') return deed(x.v === 'spy' ? 'actv' : 'backp', x); if (k === 'plant') return ACT.plantGo({ c, f: x.v || Plant.families(P, c)[0] });
      if (k === 'act' && SpyUI.KINDS.includes(x.k)) { const v = x.v ?? SpyUI.places(c, x.k)[0].v; return x.k === 'tech' ? ACT.spyTech({ c, id: v }) : SpyUI.go(c, x.k, +v); } deed(a, x);
    });
  },
  /* a question of the older kind (TableUI.ask): one deed and a way out are the two keys, more deeds stay a list with the way out under it */
  keys(box, b) {
    const out = b.findIndex(x => !x[2]), n = b.length; if (out < 0 || n < 2) return; const el = i => box.querySelector(`[data-n="${i}"]`), k = document.createElement('div'); k.className = 'keys'; const o = el(out); o.className = ''; o.id = 'no'; o.textContent = n > 2 ? 'Close' : 'Cancel'; k.append(o);
    if (n === 2) { const i = 1 - out, x = b[i], y = el(i); if (x[1] || x[4]) { const p = document.createElement('p'); p.className = x[4] ? 'bad' : 'cs'; p.innerHTML = x[4] ? esc(x[4]) + '.' : x[1]; box.append(p); } y.className = x[3] === 'warn' ? 'warn' : b[out][3] === 'pri' ? '' : 'pri'; if (b[out][3] === 'pri') o.className = 'pri'; y.innerHTML = x[4] ? 'Not possible yet' : x[0]; k.append(y); } box.append(k);
  },
  /* the two keys of every older question stand in the same order: Cancel left, the deed right */
  same(box) {
    const no = box.querySelector('.opt#no'), yes = box.querySelector('.opt#yes'); if (!no || !yes) return; const say = yes.querySelector('span:not(.flag)'), k = document.createElement('div'); k.className = 'keys';
    if (say && say.textContent.trim()) { const p = document.createElement('p'); p.className = 'cs'; p.textContent = say.textContent.replace(/\.?$/, '.'); box.append(p); } no.className = ''; no.textContent = 'Cancel'; yes.className = yes.classList.contains('warn') ? 'warn' : 'pri'; yes.textContent = yes.querySelector('b').textContent; k.append(no, yes); box.append(k);
  },
};
// a window with the two keys that is no card: its Cancel goes back to where it was opened, too
{
  const f = UI.dialog; UI.dialog = function (html, bind) {
    const box = $('mbox'), open = $('modal').classList.contains('show'), from = Cards.on ? null : open && box.querySelector('.keys') ? Cards.from : Cards.place(); Cards.n++; if (!Cards.on) { Cards.last = [html, bind]; Cards.from = from; }
    const r = f.call(this, html, bind); Cards.same(box); const ks = box.querySelector('.keys'); if (ks) box.style.setProperty('--kh', ks.offsetHeight + 'px'); const k = Cards.on ? null : box.querySelector('.keys button'), old = k && k.onclick; if (k && (from || !old)) k.onclick = () => { if (old) old(); Cards.back(from); }; return r;
  };
}

/* ---------------------------------------------------------------- the page of a country */
const claimMonths = (c, cl) => { const P = G.player; return Math.max(1, Math.round(LADDER.reduce((x, l) => x + l.days, 0) / Pol.claimSpeed(P, { c: P, t: c, ...cl }) / 30)); };
const spyDo = { intel: 'Start', tech: 'Steal it', sabotage: 'Sabotage', opp: 'Fund them', rebels: 'Fund them', vote: 'Help them', frame: 'Blame them', coup: 'Start the coup', kin: 'Start it', stir: 'Stir up trouble' };
const CCARD = {
  /* deals: what they would say now, and the price of a no */
  envoy(c, k, B) {
    const P = G.player, a = Pol.wouldAccept(P, c, k), V = DEEDV, up = V.signed[k], q = Trade.now(), w = Pol.pactWar(c), l = [['Their answer', Cards.yes(a)], ['It comes in', `about ${daysTxt(DEAL[k][1])}`]];
    if (k === 'trade' && q && P < q.n && c < q.n) { const z = Trade.whatIf(d => { d.trade = [...d.trade, [P, c]]; }), g = (x, n) => l.push([n, Cards.plus(-Trade.loss(x, z, q), '%', 2)]); g(P, 'Our output'); g(c, 'Their output'); }
    if (up) l.push(['Relations, if they sign', Cards.ch(Pol.rel(P, c), Pol.rel(P, c) + up)]); l.push(['Relations, if they refuse', Cards.ch(Pol.rel(P, c), Pol.rel(P, c) + V.refused), true]);
    const s = { trade: 'Sanctions between us would end it.', nap: 'For five years neither may attack. Who breaks it is trusted less by all.', alliance: `We defend each other: their wars become ours. ${w || ''}`.trim(), join: B ? (B.kind === 'defence' ? `An attack on one is an attack on all. ${w || ''}`.trim() : 'Trade and growth for all members.') : '', pass: 'For a year our brigades may cross and are supplied there. If we attack somebody from their land, they are drawn in.' }[k];
    const t = { trade: 'Propose a trade deal', nap: 'Propose a non-aggression pact', alliance: 'Propose an alliance', pass: 'Ask for passage', join: B ? `Invite them to ${B.name}` : '' }[k];
    return { t, flag: c, l, s: `${a.ok ? '' : `Against it: ${lowFirst(a.why)}. `}${s}`, y: 'Send the envoy', off: Pol.blocked(k, c, B) };
  },
  trade: c => CCARD.envoy(c, 'trade'), nap: c => CCARD.envoy(c, 'nap'), alliance: c => CCARD.envoy(c, 'alliance'), pass: c => CCARD.envoy(c, 'pass'), invite: (c, d) => CCARD.envoy(c, 'join', G.dip.blocs.find(b => b.id === +d.b)),
  tradeend: c => { const x = Stop.tradeLoss(G.player, c), V = HOMEV.stop; return { t: 'End our trade deal?', flag: c, l: [Cards.rel(c, -V.trade), ['Trust in our word', `−${V.tradeTrust}`, true], ['Our output', TradeUI.loss(G.player, x.a), x.a > 0.005], ['Their output', TradeUI.loss(c, x.b)]], s: 'A new deal needs their yes again.', y: 'End the deal', war: 1 }; },
  passout: c => ({ t: 'Close our land to them?', flag: c, l: [Cards.rel(c, DEEDV.passageEnds), ['They must leave within', 'a month']], s: 'If they need the way for a war, they will remember it.', y: 'Close our land', war: 1 }),
  guarantee(c) {
    const P = G.player, on = G.dip.guar.some(x => x[0] === P && x[1] === c), V = DEEDV.guarantee, n = G.dip.guar.filter(x => x[0] === P).length, t = Math.round(Trust.of(P));
    if (on) return { t: 'Withdraw our guarantee?', flag: c, l: [Cards.rel(c, V.end)], s: 'We no longer have to defend them.', y: 'Withdraw it', war: 1 };
    return { t: 'Guarantee their independence', flag: c, l: [Cards.rel(c, V.start), ['Trust in our word', `${t}`, t < TRUSTV.usual], ['We protect already', String(n), n > 1]], s: `If somebody attacks them, we are asked to join the war. Staying out costs trust everywhere.${n ? ' Every further promise is believed less.' : ''}`, y: 'Guarantee them', off: Pol.blocked('guarantee', c) };
  },
  aidup(c) { const P = G.player, on = G.dip.aid.find(x => x.f === P && x.t === c), v = Econ.aid(P, c), e = G.ec[c]; return on && { t: 'Send them more', flag: c, l: [['Price', `${money(on.amt)} → ${money(v)} a year`], ['Influence there', `up to ${Math.round(Sway.aidLevel(c, v))} while we pay`], ['Of it weapons', `${money(on.amt * WARAID.weapons)} → ${money(v * WARAID.weapons)}`]], s: 'Weapons repair their gear and replace what they lose.', y: `Send ${money(v)} a year` }; },
  aid(c, d = {}) {
    const P = G.player, on = G.dip.aid.find(x => x.f === P && x.t === c), V = DEEDV.aid; if (on) return { t: `Stop our aid?`, flag: c, l: [['We save', `${money(on.amt)} a year`], Cards.rel(c, V.end)], s: 'Aid also earned us influence and favours. That ends too.', y: 'Stop the aid', war: 1 };
    const war = enemiesOf(c).length > 0, k = +(d.v ?? 1), v = Econ.aid(P, c, k); return { t: `Send aid`, flag: c, l: [['Price', `${money(v)} a year`], Cards.rel(c, V.start), ['Influence there', `up to ${Math.round(Sway.aidLevel(c, v))} while we pay`], war && ['Of it weapons', `${money(v * WARAID.weapons)} a year`]], s: `We pay until we stop it, and stopping costs ${-V.end} relations.`, ...(war ? {} : { c: ['A little', 'Usual', 'A lot'].map((n, i) => ({ v: i, n, f: `${money(Econ.aid(P, c, i))} a year` })), v: k, ask: 'How much?' }), y: `Send ${money(v)} a year`, off: Pol.blocked('aid', c) };
  },
  recog(c) { const par = M.countries[c].dyn ? M.countries[c].parent : cidx(defOf(c).brokeFrom), V = DEEDV.recognise.relations; return { t: 'Recognise their independence', flag: c, l: [Cards.rel(c, V), par >= 0 && Cards.rel(par, -V)], s: 'It cannot be taken back.', y: 'Recognise them' }; },
  union: c => { const fz = (G.dip.frozen || []).find(f => f.b === c && f.s === G.player), n = fz ? fz.d + 365 - G.day : 0; return { t: 'They vote on joining us', flag: c, l: [['The result in', 'a month']], s: `They become a part of ${cname(G.player)}. ${fz ? `${cname(fz.p)} and most` : 'Most'} of Europe will be angry.`, y: 'Hold the vote', off: n > 0 ? `They declared independence recently. Possible in ${daysTxt(n)}` : '' }; },
  sanction(c) {
    const P = G.player, V = DEEDV.sanction; if (Pol.sanctions(P, c)) return { t: 'Lift our sanctions?', flag: c, l: [Cards.rel(c, V.lift)], s: 'Trade between us begins again. New sanctions take three weeks.', y: 'Lift the sanctions' };
    const z = Pol.goodsLoss(P, c), o = Pol.sanctionLoss(c, Pol.sanctionWeight(c), Pol.sanctionWeight(c, P)) + z.b, inv = Ops.find(x => x.k === 'finvest' && x.c === P && x.t === c), own = Stake.of(P, c);
    return { t: 'Impose sanctions', flag: c, l: [Cards.rel(c, V.announce + V.force), ['Their output', Cards.plus(-o, '%')], z.a >= 0.05 && ['Our output', Cards.plus(-z.a, '%'), true], Pol.hasTrade(P, c) && ['Our trade deal', 'ends', true], ['In force in', 'about 3 weeks']], s: `${Pol.canAnswer(c, P) ? 'They are big enough to answer with sanctions on us.' : 'They may expel our ambassador.'}${inv ? ` Our investment there ends, the ${money(inv.cost)} are gone.` : ''}${own ? ` What we own there, ${money(own)}, brings no profit while they last.` : ''}`, y: 'Impose sanctions', war: 1, off: Pol.blocked('sanction', c) };
  },
  provoke(c) {
    const l = Provoke.look(c, G.player), V = PROVOKEV, n = Provoke.count(G.player, c), s = { war: 'They would strike first. The world blames them, and our friends are bound to help.', incident: 'They would do something to us, but not start a war. It counts toward a reason for war.', calm: 'They would stay calm, and we would look like the bully.' }[l.how];
    return { t: 'Provoke them', flag: c, l: [Cards.rel(c, V.relations), ['Tension', `+${V.tension}`, true], [GROUPS[5], `+${Math.max(1, Math.round(V.home / (n + 1)))}`]], s, y: 'Provoke them', war: 1, off: Pol.blocked('provoke', c) };
  },
  /* claims: how long, how angry. What they lose in relations comes step by step */
  claimOf(c, cl, name, says) {
    const P = G.player, sc = cl.scope, m = SCOPE[sc].rel * CLAIMK[cl.kind].rel, v = LADDER.reduce((s, L) => s + Math.round(L.rel * m), 0), n = claimMonths(c, cl), all = (sc === 'country' || cl.kind === 'any') ? -2 * LADDER.length : 0;
    return { t: `Claim ${name}`, flag: c, l: [['A reason for war in', `about ${n} month${n > 1 ? 's' : ''}`], [`Relations with ${cname(c)}`, Cards.ch(Pol.rel(P, c), Pol.rel(P, c) + v), true], all && ['Relations with all others', Cards.num(all), true]], land: claimHexes({ c: P, t: c, ...cl }, c), s: `${says} The world sees it, and they may look for friends against us.`, y: 'Start the claim', off: Pol.blocked('claim', c) };
  },
  claim: (c, d) => { const k = Pol.kinRegions(G.player, c).find(x => x.r === +d.r); return CCARD.claimOf(c, { kind: 'kin', scope: 'region', region: +d.r }, M.regions[+d.r].n, `${k ? Math.round(k.share) : 0}% of its people are ours.`); },
  dclaim: (c, d) => CCARD.claimOf(c, { kind: 'kin', scope: 'district', dist: +d.d }, `${(M.districts[+d.d] || { n: 'the' }).n} district`, 'A smaller claim is faster and angers them less.'),
  cclaim: c => CCARD.claimOf(c, { kind: (Pol.kinRegions(G.player, c)[0] || { share: 0 }).share >= 50 ? 'kin' : 'any', scope: 'country' }, `all of ${cname(c)}`, 'The biggest claim there is.'),
  hclaim: (c, d) => { const P = G.player, r = +d.r, kind = ClaimAI.kind(P, c, r), past = ClaimAI.past(P).some(x => x[0] === r); return CCARD.claimOf(c, { kind, scope: 'region', region: r }, M.regions[r].n, `Reason: ${kind === 'history' && !past ? 'our national ambition asks for it' : lowFirst(CLAIMK[kind].n)}.`); },
  /* money */
  finvest(c) {
    const P = G.player, V = DEEDV.invest, v = Stake.price(c), i = Pol.influence(P, c), o = Stake.run(P, c), own = Stake.share(P, c);
    return { t: o ? 'We invest there' : `Invest in ${cname(c)}`, flag: c, l: [['Price', `${money(o ? o.cost : v)} now`], ['Influence there', Cards.ch(i, i + Stake.gain(P, c))], ['Profit for us', `${money(v * V.profit)} a year`], ['Their output', `+${money(v * V.output)} a year`], ['Done in', daysTxt(o ? Ops.left(o) : V.days)]], s: `${own ? `We own ${money(Stake.of(P, c))} there already, so each new step brings less. ` : ''}Their government gets none of it. A war between us ends it and the money is gone, and sanctions stop the profit.`, y: `Invest ${money(v)}`, off: Pol.blocked('finvest', c) };
  },
  /* a party there: openly with money, or in secret with our agents */
  party(c, d) {
    const P = G.player, i = +d.i, x = G.pol[c].parties[i], bk = Stop.fund(P, c), V = DEEDV.party, y = Parties.price(c), spy = Pol.spyPlan(P, c, 'vote'), help = Parties.help(P, c), v = d.v || (bk || Pol.fundBlocked(P, c) ? 'spy' : 'open'), q = { t: x.n, flag: c, c: [{ v: 'open', n: 'Openly, with money', f: `${money(y)} a month` }, { v: 'spy', n: 'In secret, by our agents', f: spy.ok ? `chance ${pct(spy.ch)}` : Cards.miss(spy.why), off: spy.why }], v, ask: 'How do we help them?' }, end = ' If it wins, its government is grateful. A friend it is only where we have influence too.';
    return v === 'open' ? { ...q, l: [['Votes in six months', `${x.s.toFixed(1)} → about ${(x.s + Parties.plan(c, x.n, help, V.months)).toFixed(1)}%`], ['Price in all', money(y * V.months)], !x.g && [`Relations with ${cname(c)}`, Cards.ch(Pol.rel(P, c), Pol.rel(P, c) + V.relations - V.months), true]], s: `Everybody knows of it.${end}`, y: `Fund it, ${money(y)} a month`, off: bk ? `We fund ${bk.p} there already` : Pol.fundBlocked(P, c) }
      : { ...q, l: [['Votes', `+${V.secret} once`], ['Chance', pct(spy.ch)], ['Risk to be caught', pct(spy.risk), spy.risk >= 0.3], ['Our network', Cards.ch(spy.net, Math.max(0, spy.net - SPY_ACTS.vote.net * DEEDV.spies.used))]], s: `It counts at the next vote.${end}`, y: `Help it, ${money(spy.cost)}`, off: spy.why };
  },
  fundstop: c => { const b = Stop.fund(G.player, c); return b && { t: `Stop funding ${b.p}?`, flag: c, l: [['Price', money(Stop.fundPrice(c))], ['Their votes', `−${HOMEV.stop.votes}`, true]], s: 'The payments of the months to come end today.', y: `Stop, pay ${money(Stop.fundPrice(c))}`, war: 1 }; },
  vol(c, d) {
    const P = G.player, s = +d.s, cs = civilSides(c), foe = d.f != null ? +d.f : cs ? (s === cs.gov ? cs.reb : cs.gov) : -1, V = DEEDV.volunteers, v = G.ec[P].gdp * V.cost; if (foe < 0) return null;
    return { t: `Volunteers for ${cname(s)}`, flag: s, l: [['Men from our reserves', V.men.toLocaleString('en')], ['They arrive in', 'about 3 weeks'], Cards.rel(s, V.friend), Cards.rel(foe, V.relations)], s: 'They fight under the flag of the others and do not come back. We stay out of the war.', y: `Send them, ${money(v)}`, off: volNo(Ops.find(o => o.k === 'volunteers' && o.c === P), s) };
  },
  /* spies. A place is chosen in the list: a tap marks it, the key acts */
  act(c, d) {
    const P = G.player, k = d.k, A = SPY_ACTS[k], p = Pol.spyPlan(P, c, k), busy = Ops.find(o => o.k === 'spy' && o.c === P && o.t === c), use = A.net * DEEDV.spies.used;
    const q = { t: A.n, flag: c, l: [['Chance', pct(p.ch), p.ch < 0.4], ['Risk to be caught', pct(p.risk), p.risk >= 0.3], ['Ready in', daysTxt(busy && busy.a === k ? Ops.left(busy) : SPY_DAYS[k])], ['Our network', p.net >= A.net ? Cards.ch(p.net, p.net - use) : `${Cards.num(p.net)} of ${A.net} needed`, p.net < A.net]], s: `${A.d} If they catch us, relations suffer.`, y: `${spyDo[k] || 'Start'}, ${money(p.cost)}`, war: ['sabotage', 'coup', 'frame', 'rebels'].includes(k), off: p.why };
    if (!SpyUI.KINDS.includes(k) || p.why) return q; const L = SpyUI.places(c, k); if (!L.length) return { ...q, off: 'There is nobody' }; const v = L.some(x => String(x.v) === String(d.v)) ? d.v : L[0].v, on = L.find(x => String(x.v) === String(v));
    return { ...q, l: [...on.l, ...q.l.filter(x => x[0] !== 'Ready in')], s: 'If they catch us, relations suffer.', c: L, v, ask: k === 'tech' ? 'Which technology?' : k === 'stir' ? 'Against whom?' : 'Where?', y: `${k === 'sabotage' ? `Sabotage ${on.name}` : k === 'rebels' ? `Fund rebels in ${on.name}` : k === 'tech' ? 'Steal it' : `Turn them against ${on.name}`}, ${money(p.cost)}` };
  },
  /* what they want: help or block it, or ask them to join */
  side(c, d) {
    const P = G.player, v = +d.v, H = v > 0 ? GOALV.sides.help : GOALV.sides.block, F = Side.foes(c).filter(k => k !== P), n = v * H.foes / (F.length > 2 ? 2 : 1);
    if (Side.of(P, c) === v) return { t: v > 0 ? 'Stop our help?' : 'Stop blocking them?', flag: c, l: [Cards.rel(c, v > 0 ? -Math.min(6, Side.warm(Side.all()[P * 256 + c])) : Math.min(4, Side.warm(Side.all()[P * 256 + c])))], s: v > 0 ? 'We pay nothing more.' : 'They may go on with their goal.', y: 'Stop it' };
    return { t: v > 0 ? 'Help their goal' : 'Block their goal', flag: c, l: [v > 0 && ['Price', `${money(Side.money(P, c) * 12)} a year`], v > 0 ? [`Relations with ${cname(c)}`, `+${H.warm} in time`] : Cards.rel(c, -H.relations), ...F.slice(0, 2).map(f => Cards.rel(f, -n))], s: v > 0 ? `It warms them month by month. They owe us favours${F.length ? ' and dare more' : ''}.` : F.length ? 'A war for it gets less likely, the stronger we are.' : 'Their economy grows a little slower.', y: v > 0 ? `Help, ${money(Side.money(P, c) * 12)} a year` : 'Block it', war: v < 0, off: Side.no(P, c, v) };
  },
  unite(c) { const P = G.player, off = Unite.no(P, c), L = Unite.why(P, c), s = Causes.sum(L); return { t: 'Ask them to join us', flag: c, l: [['Their answer', Cards.yes({ ok: s > 0 })], ['The result in', daysTxt(GOALV.unite.days)], ['Relations, if they refuse', Cards.ch(Pol.rel(P, c), Pol.rel(P, c) - 4), true]], s: `${s > 0 ? 'For' : 'Against'} it: ${lowFirst(s > 0 ? best1(L) : worst(L))}. Their land, brigades and debts become ours. After a no we cannot ask again for a year and a half.`, y: 'Ask for the vote', off }; },
  /* a party of our own there */
  plant(c, d) {
    const P = G.player, V = INFV.party, off = Plant.no(P, c), l = Plant.families(P, c), v = l.includes(d.v) ? d.v : l[0], pay = G.ec[c].gdp * V.cost, fit = Plant.fit(P, c, v);
    return { t: 'Found a party there', flag: c, l: [['Price', money(pay)], ['Then', `about ${money(Plant.cost(c, 2))} a year`], ['It starts at', `about ${Plant.first(P, c, v).toFixed(0)}%`], ['Votes from the mood', signed1(fit, ' a month'), fit < 0]], s: 'In parliament it brings influence, in power a friendly government. It can come out that we pay it.', c: l.map(f => ({ v: f, n: esc(Plant.name(P, c, f)), f: FAM[f] })), v, ask: 'What does it stand for?', y: `Found it, ${money(pay)}`, off };
  },
  /* a wish: it uses influence */
  sway(c, w) {
    const P = G.player, fr = w === 'friend', x = SwayUI.FOE.includes(w) ? SwayUI.foe(c) : undefined, L = fr ? Sway.friendWhy(P, c, false) : Sway.why(P, c, w, x), A = fr ? { cost: INFV.friend.cost, d: 'It helps us when we are attacked, lets our brigades pass and signs almost every deal.' } : INFV.asks[w], s = Causes.sum(L), i = Pol.influence(P, c);
    return { t: fr ? 'Ask them to stand with us' : Sway.label(w, x), flag: c, l: [['Their answer', Cards.yes({ ok: s > 0 })], ['Influence, if they do it', Cards.ch(i, i - A.cost), true], ['Influence, if they refuse', Cards.ch(i, i - INFV.ask.no), true], ['It comes in', `about ${daysTxt(fr ? INFV.friend.days : INFV.ask.days)}`]], s: `${s > 0 ? 'For' : 'Against'} it: ${lowFirst(SwayUI.main(L))}. ${A.d}`, y: 'Ask them', off: SwayUI.busy(c) || (fr ? Sway.friendNo(P, c) : '') };
  },
};

/* ---------------------------------------------------------------- the cards of the pages */
{
  const P = () => G.player, half = 6;   // half: a state of emergency lasts six months
  const deedText = (t, A, ok, y) => { const x = Cards.fx(A.d); return { t, l: x.l, s: `${x.s}${Parties.majority(P()) && FAMACT[y] ? ' Our majority makes most of it 50% stronger.' : ''} Possible again in ${daysTxt(A.cool)}.`.trim(), y: `${A.n}${x.l[0] && x.l[0][0] === 'Price' ? `, ${x.l[0][1]}` : ''}`, off: ok.ok ? '' : ok.why }; };
  const claimQ = (d, t, l, s, y, o = {}) => { const cl = claim(d); return cl && { t, flag: cl.t, l: [['Our claim', esc(claimName(cl))], ...l(cl)], s: typeof s === 'function' ? s(cl) : s, y, ...o }; };
  const vote = cl => ['For joining us today', `about ${Math.round(claimVote(cl))}%`, claimVote(cl) < 50], anger = cl => { const hs = claimHexes(cl), u = Math.round(hs.reduce((s, h) => s + G.unrest[h], 0) / (hs.length || 1)); return ['Unrest there', String(u), u < 35]; };
  Object.assign(ASK, {
    /* -------- economy */
    // two purses: the country earns more, and the state gets its taxes from it
    taxes: v => v > 0 && ['Taxes from it', `+${money(v * Tax.comes(P()) / 100)} a year`],
    plan(d) {
      const k = d.k, e = G.ec[P()], on = e.plans.find(x => x.t === k), V = PLANS[k], v = PlanCost.year(P(), k), up = Cards.fx(V.d), down = Cards.fx(V.down);
      if (on) { const early = PlanCost.early(on), l = GROUPS.filter((_, i) => V.g[i] > 0), p = PlanCost.stop(P(), k); return { t: `Drop ${V.n}?`, l: [['We save', `${money(v)} a year`], early && ['Broken contracts', money(p), true], early && ['Stability', '−4', true], early && l.length && [listTxt(l, 2), '−8', true]], s: `Its bonus ends today.${early ? ' After five years stopping costs nothing.' : ''}`, y: early && p > 0 ? `Drop it, ${money(p)}` : 'Drop it', war: 1 }; }
      const most = PlanCost.most(); return { t: V.n, l: [['Price', v > 0 ? `${money(v)} a year` : 'nothing'], ...up.l, ...down.l.map(x => [x[0], x[1], true])], s: `${[up.s, down.s].filter(Boolean).join(' ')} In full after two years. Dropping it within five years costs money and stability.`.trim(), y: v > 0 ? `Start it, ${money(v)} a year` : 'Start it', off: e.plans.length >= most ? `All ${most} places are taken: drop one first` : '' };
    },
    prog(d) {
      const h = selArea(), mine = G.owner[h] === P(), c = [{ v: 'national', n: 'Whole country' }, ...(mine ? [{ v: 'region', n: esc(M.regions[M.region[h]].n), a: M.region[h] }, { v: 'district', n: `${esc((M.districts[M.district[h]] || { n: '?' }).n)} district`, a: M.district[h] }] : [])].map(x => ({ ...x, r: Econ.canProg(P(), d.t, x.v, x.a) })).map(x => ({ ...x, off: x.r.why, f: x.r.ok ? '' : Cards.miss(x.r.why) }));
      const v = d.v || (c.find(x => x.r.ok) || c[0]).v, on = c.find(x => x.v === v) || c[0]; d.s = on.v; if (on.a === undefined) delete d.a; else d.a = String(on.a); const f = Forecast.prog(d.t, on.v, on.a), x = f && f.rows[0], w = f && f.rows.find(q => q.k === 'unrest');
      return { t: PROG[d.t].n, l: f ? [x.k === 'energy' ? ['Energy a year', `+${Math.max(1, Math.round(x.to - x.from))} units, ${money(f.saves)}`] : ['Output', `+${money(Math.max(0, x.to - x.from))} a year`], x.k !== 'energy' && ASK.taxes(x.to - x.from), ['Ready', dateStr(f.day).slice(-8)], w && Res.shows(w) && ['Unrest there', Cards.ch(w.from, w.to)]] : [], s: `We pay a part each month until it is ready.${f && f.few ? ' Few places there suit it.' : ''}`, c, v, ask: mine ? 'Where?' : 'Where? Tap a hex of ours on the map for a region', y: f ? `Build it, ${money(f.total)}` : 'Build it', off: f ? on.off : on.off || 'Nothing to invest in there' };
    },
    proj(d) {
      const h = +d.h, k = d.k, can = Econ.canProject(P(), k, h), v = Econ.projectCost(P(), k); if (k === 'fac') return ASK.facPick(d); const rows = can.ok ? Econ.whatIf(P(), { proj: k, h }).rows.filter(x => Res.shows(x)).slice(0, 2).map(x => { const [a, b] = Res.words(x); return [Res.name(x), esc(`${a ? a + ' → ' : ''}${b}`)]; }) : [], W = can.ok ? Econ.projWay(P(), k, h) : null, tx = W && k !== 'fort' && k !== 'port' ? ASK.taxes(W.then.out - W.now.out) : false;
      return { t: `${PROJECTS[k].n} ${atPlace(h)}`, l: [['Price', money(v)], ['Ready in', daysTxt(PROJ_DAYS[k])], ...rows, tx, k === 'univ' && Econ.unis(P()) >= UNIS - 2 && ['Universities', `${Econ.unis(P())} of ${UNIS}`]], s: `${k === 'mine' && can.ok ? '' : PROJECTS[k].d.replace(/\.?$/, '. ')}Who takes the place takes it too.`, y: `Build it, ${money(v)}`, off: can.why === 'Built' ? 'It stands there already' : can.why };
    },
    facPick(d) {
      const h = +d.h, can = Econ.canProject(P(), 'fac', h), v = Econ.projectCost(P(), 'fac'), q = { t: `A factory ${atPlace(h)}`, s: 'Who takes the town takes the factory.', y: `Build it, ${money(v)}`, off: can.why }; if (!can.ok) return { ...q, l: [['Price', money(v)], ['Ready in', daysTxt(PROJ_DAYS.fac)]] };
      const l = Works.best(P(), h), g = d.v || d.g || l[0].g, X = GOODS[g], inp = Works.inputs(P(), g); d.g = g; d.k = 'fac';
      return { ...q, l: [['Price', money(v)], ['Output a year', `about ${Cards.gain(Works.gain(P(), g))}`, Works.gain(P(), g) < 0], ASK.taxes(Works.gain(P(), g)), ['Ready in', daysTxt(PROJ_DAYS.fac)], inp < 0.985 && ['Missing of what it needs', pct(1 - inp), true]], s: `Needs ${listTxt(Object.keys(X.from).map(x => lowFirst(GOODS[x].n)), 3)}. ${q.s}`, c: l.map(x => ({ v: x.g, n: Works.name(x.g), f: Cards.gain(Works.gain(P(), x.g)) })), v: g, ask: 'What does it make?' };
    },
    print() { const e = G.ec[P()]; if (e.print) return null; e.print = true; let b, i; try { b = Res.budget(P()).balance; i = Forecast.infl(6); } finally { e.print = false; } const a = Res.budget(P()).balance; return { t: 'Print money', l: [['Budget a year', moneyPair(a, b, true).join(' → ')], ['Inflation in six months', `${e.infl.toFixed(1)} → about ${i.toFixed(1)}%`, true]], s: 'It pays bills now and makes life dearer every month. We can stop it, but the prices do not come down by themselves.', y: 'Print money', war: 1 }; },
    merc() { const e = G.ec[P()], n = yearNow() === e.mercYear ? e.mercN || 0 : 0, v = FORCEV.mercs.hire; return { t: 'Hire mercenaries', l: [['Price', money(v)], ['Then', `${money(FORCEV.mercs.year)} a year`], ['They arrive in', 'about 3 weeks'], ['Hired this year', `${n} of 3`]], s: 'One brigade, and no men of ours. Who is not paid leaves, and democracies do not like it.', y: `Hire them, ${money(v)}`, off: n >= 3 ? `The next in ${yearNow() + 1}` : '' }; },
    progStop(d) { const p = G.ec[P()].progs.find(x => x.id === +d.id); if (!p) return null; const v = Stop.progPrice(p); return { t: `Stop: ${Econ.progName(p)}?`, l: [['The builders get', money(v)], ['We save', `${money(p.cost)} a year`], ['It would run for', monthsTxt(p.left)]], s: 'What it built stays. The places under it are calmed no more.', y: `Stop it, ${money(v)}`, war: 1 }; },
    lineStop(d) { const L = Line.list().find(x => x.id === +d.id); return L && { t: `Stop: ${Line.name(L)}?`, l: [['The builders get', money(Line.stopPrice(L))]], s: 'What is built so far is lost.', y: `Stop it, ${money(Line.stopPrice(L))}`, war: 1 }; },
    /* -------- politics */
    campaign(d) { const p = G.pol[P()], x = p.parties[+d.i], V = DEEDV.campaign, v = G.ec[P()].gdp * V.cost, on = p.campaign && p.campaign.left > 0; return { t: x.n, l: [['Votes in six months', `${x.s.toFixed(1)} → about ${(x.s + Parties.plan(P(), x.n, Parties.CAMP, V.months)).toFixed(1)}%`], ['Price', money(v)]], s: `If it governs: ${Parties.agenda(x.f) || 'little changes'}.`, y: `Campaign, ${money(v)}`, off: on ? `One campaign at a time: ${monthsTxt(p.campaign.left)} left` : '' }; },
    media() { const V = DEEDV.media, p = G.pol[P()], w = Ops.cool('media'), n = Regime.of(P()) === 'hybrid' ? V.hybrid : V.legitimacy; return { t: 'Press the media', l: [['Each party in government', `+${V.governing}%`], ['Every other party', `−${-V.others}%`], ['Legitimacy', Cards.ch(p.legit, p.legit - n), true], [GROUPS[6], Cards.num(V.professionals), true]], s: `It cannot be taken back. Possible again in ${daysTxt(V.days)}.`, y: 'Press them', war: 1, off: w ? `Possible again in ${daysTxt(w)}` : '' }; },
    rig() { const p = G.pol[P()]; return { t: 'Rig the next election', l: [['The parties in government', '+8%'], ['The vote', p.next > 0 ? dateStr(p.next) : 'not set']], s: 'It can come out. Then protests follow, and it cannot be called off.', y: 'Rig it', war: 1, off: p.rigNext ? 'The next election will be rigged already' : '' }; },
    law(d) {
      const i = +d.i, so = G.so[P()], lop = Ops.find(o => o.k === 'law' && o.c === P()), ok = Soc.canChangeLaw(P(), i), m = Soc.lawMen(P(), i), n = v => `${v < 0 ? '−' : '+'}${(Math.round(Math.abs(v) / 1000) * 1000).toLocaleString('en')}`, days = lawDays(P(), i);
      return { t: LAWS[i].n, l: i === so.law ? [] : [['Men', n(m.now)], Math.abs(m.all - m.now) >= 1000 && ['Later', n(m.all - m.now)], Soc.lawPrice(P(), i) && ['Stability', Cards.ch(so.stab, so.stab - Soc.lawPrice(P(), i)), true], ['The vote in', daysTxt(days)]], s: i === so.law ? 'This is our law today.' : 'The vote fails if support drops until then.', y: 'Put it to the vote', off: i === so.law ? 'In force' : lop ? `Parliament debates: ${LAWS[lop.to].n}, ${daysTxt(Ops.left(lop))}` : ok.ok ? '' : ok.why };
    },
    ohal() {
      const so = G.so[P()], was = so.ohal; if (was) return { t: 'End the state of emergency?', l: [['It would last', monthsTxt(was)]], s: 'The legitimacy that it cost does not come back, and unrest can rise again.', y: 'End it' }; const own = ownHexes(P()), look = () => [Econ.nextGdp(P()), Res.budget(P()).balance, Soc.unrestWay(P(), own).target], a = look(); so.ohal = half; let b; try { b = look(); } finally { so.ohal = was; } const v = Soc.ohalPrice(P()), L = G.pol[P()].legit;
      return { t: 'Declare a state of emergency', l: [['Unrest in six months', `${Math.round(a[2])} → ${Math.round(b[2])}`], ['Legitimacy', Cards.ch(L, L - v), true], ['Then, each month', '−1', true], ['Our output', moneyPair(a[0], b[0]).join(' → '), true], ['Budget a year', moneyPair(a[1], b[1], true).join(' → '), true]], s: 'It ends after six months, and any conscription law can pass. Urban professionals and business are angry, tourists stay away.', y: 'Declare it', war: 1 };
    },
    mobilise() {
      const c = P(), so = G.so[c], no = CallUp.no(c), n = CallUp.size(c), v = CallUp.stability(c, n); return { t: 'Call up the reserves', l: no ? [] : [['Price', money(CallUp.price(c, n))], ['Infantry brigades', `+${n}`], ['They come', `${dateStr(G.day + CallUp.days(0, n)).replace(/ \d+$/, '')} to ${dateStr(G.day + CallUp.days(n - 1, n))}`], ['Stability', Cards.ch(so.stab, so.stab - v), true], ['Their wages and repair', `${money(n * Force.year(c, 'infantry').all)} a year`, true]],
        s: `They are missing at work, and everybody sees it. Every further call-up costs more.${CallUp.side(c) === 'attack' ? ' We attacked: it costs three times the stability of a defence.' : ''}`, y: 'Call them up', war: 1, off: no };
    },
    famact: d => deedText(FAMACT[d.k].n, FAMACT[d.k], Parties.canAct(P(), d.k), d.k), regact: d => deedText(REGACT[d.k].n, REGACT[d.k], Regime.canAct(P(), d.k), ''),
    totalwar() { const so = G.so[P()], need = warNeed(P()), mp = M.countries[P()].pop * 0.004; if (so.total) return { t: 'End total war?', l: [], s: 'No more extra men and equipment. Growth and stability stop falling because of it.', y: 'End it' }; return { t: 'Declare total war', l: [['Men a month', `+${menOf(mp)}`], ['Equipment a month', '+1%, up to +50%'], ['War support', `${Math.round(so.warSup)}, needs ${need}`, so.warSup < need]], s: 'Growth and stability fall every month until we end it.', y: 'Declare total war', war: 1, off: Regime.warNo(P()) }; },
    constit(d) {
      const R = Regime.routes(P()), op = Ops.find(o => o.k === 'regime' && o.c === P()), cd = Ops.cool('regime:' + P()); if (!R.length) return { t: 'Change the constitution', l: [], s: '', off: 'There is no way to another form of state now' }; const v = d.v || R[0].to, r = R.find(x => x.to === v); d.to = v;
      return { t: 'Change the constitution', l: [['Chance', pct(r.chance), r.chance < 0.4], ['Stability, if it fails', '−8', true], ['Legitimacy, if it fails', '−10', true], ['Decided in', daysTxt(REGIMES[Regime.of(P())].gov === 'dem' ? 120 : 60)]], s: r.d, c: R.map(x => ({ v: x.to, n: esc(REGIMES[x.to].n), f: pct(x.chance) })), v, ask: 'To what?', y: 'Try it', war: 1, off: op ? `It is under way: ${daysTxt(Ops.left(op))} left` : cd ? `The last attempt failed. Try again in ${daysTxt(cd)}` : '' };
    },
    /* -------- our claims */
    rush: d => { const cl = claim(d), V = DEEDV.rush; return !cl || cl.rush ? null : claimQ(d, 'Rush this claim', () => [['Speed', `×${V.speed}`], ['Relations with all, each step', Cards.num(V.relations), true]], 'Everybody notices. We can go back to the normal pace, not get the relations back.', 'Rush it'); },
    cvote: d => claimQ(d, 'Demand a referendum', cl => [vote(cl), ['Their answer in', '20 days']], 'If they refuse, we have a reason for war. If we lose the vote, the claim is lost. The other two ways are closed then.', 'Demand it'),
    cbreak: d => claimQ(d, 'Back a breakaway', cl => [anger(cl), ['They act in', '60 days']], 'It works best where unrest is 35 or more. The other two ways are closed then.', 'Back it', { war: 1 }),
    cwar: d => claimQ(d, 'Prepare to intervene', cl => { const was = cl.path; cl.path = 'war'; const w = Pol.claimWhen(cl); cl.path = was; return [['A reason for war', w ? esc(w.text) : 'later']]; }, 'New rights for our people there can still set it back. The other two ways are closed then.', 'Prepare it', { war: 1 }),
    referendum: d => claimQ(d, 'Hold a referendum there', cl => [vote(cl), ['The vote in', '30 days'], Cards.rel(cl.t, -40)], 'It is held under our army, and most countries will not recognise it.', 'Hold it', { war: 1 }),
    dropClaim: d => { const cl = claim(d); if (!cl) return null; const done = cl.step >= LADDER.length, m = Math.max(1, Math.round(LADDER.reduce((s, l) => s + l.days, 0) / Pol.claimSpeed(P(), { ...cl, rush: false }) / 30)); return claimQ(d, 'Drop this claim?', () => [['Reached', done ? 'reason for war' : `step ${claimStep(cl)} of 5`], ['A new one takes', `about ${monthsTxt(m)}`]], done ? 'Our reason for war goes with it.' : 'What we have reached is lost.', 'Drop the claim', { war: 1 }); },
    counter(d) { const cl = claim(d); if (!cl) return null; const V = DEEDV.counter, so = G.so[P()], cc = Ops.cool('counter:' + cl.id); return { t: 'Grant minority rights', flag: cl.c, l: [['Their claim', `step ${claimStep(cl)} → ${Math.max(1, claimStep(cl) - 1)} of 5`], [GROUPS[7], Cards.ch(so.grp[7], so.grp[7] + V.minorities)], [GROUPS[5], Cards.ch(so.grp[5], so.grp[5] + V.nationalists), true], Cards.rel(cl.c, V.relations)], s: 'It stops their claim for a while, not for good.', y: 'Grant them', off: cl.step >= LADDER.length ? 'Their claim is finished, new rights come too late' : cc ? `Possible again in ${daysTxt(cc)}` : '' }; },
    /* -------- blocs, spies, others */
    probe() { const p = Pol.spyPlan(P(), P(), 'probe'), m = G.dip.mystery; return { t: 'The sabotage of 2025', l: [['We know', `${Math.min(100, Math.round(m.prog[P()] || 0))}%`], ['Findings in', `about ${daysTxt(SPY_DAYS.probe)}`]], s: Pol.probeText().replace(/\.?$/, '.'), y: `Investigate, ${money(p.cost)}`, off: p.why }; },
    joinBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); if (!B) return null; const a = Pol.blocAnswer(P(), B), o = Ops.find(x => x.k === 'askJoin' && x.c === P() && x.b === B.id), w = B.kind === 'defence' ? Pol.pactWar(B.members) : ''; return { t: `Join ${B.name}`, l: [['Their answer', Cards.yes(a)], ['It comes in', 'about 2 weeks'], ['Members', String(B.members.length)], B.kind === 'union' && ['Output of each member', `+${(100 * Union.output(B)).toFixed(1)}%`]], s: `${a.ok ? '' : `Against it: ${lowFirst(a.why)}. `}${B.kind === 'defence' ? `An attack on one is an attack on all. ${w || ''}` : 'Every member must agree. Members decide tariffs together later.'}`.trim(), y: 'Ask to join', off: o ? `Answer in ${daysTxt(Ops.left(o))}` : '' }; },
    leaveBloc(d) { const B = G.dip.blocs.find(b => b.id === +d.id); return B && { t: `Leave ${B.name}?`, l: [['Relations with each member', Cards.num(DEEDV.leaveBloc), true], ['Members who defend us', String(B.members.length - 1), true]], s: 'They will not defend us any more. To come back, every member must agree.', y: 'Leave it', war: 1 }; },
    newBloc(d) { return { t: d.k === 'union' ? 'Found an economic union' : 'Found a defence pact', l: [['Members', 'only us at first']], s: d.k === 'union' ? 'Then invite others: trade and growth for all members.' : 'Then invite others: an attack on one is an attack on all.', y: 'Found it', off: Pol.canFound(P(), d.k) }; },
    inviteList(d) {
      const B = G.dip.blocs.find(b => b.id === +d.id); if (!B) return null; const L = []; for (let c = 0; c < NC(); c++) if (c !== P() && G.ec[c] && ownHexes(c).length && !B.members.includes(c) && !atWar(P(), c) && !['rebel', 'civil'].includes(M.countries[c].kind)) L.push({ c, r: Pol.rel(P(), c), a: Pol.wouldAccept(P(), c, 'join') }); L.sort((x, y) => (y.a.ok - x.a.ok) || y.r - x.r); if (!L.length) return { t: `Invite to ${B.name}`, l: [], s: '', off: 'Nobody is left' };
      const v = d.v != null ? +d.v : L[0].c, q = CCARD.envoy(v, 'join', B); return { ...q, t: `Invite to ${B.name}`, flag: undefined, l: q.l.slice(0, 2), c: L.slice(0, 16).map(x => ({ v: x.c, n: `${flag(x.c)} ${esc(cname(x.c))}`, f: Cards.yes(x.a) })), v, ask: 'Whom?', y: `Invite ${cname(v)}` };
    },
    crisisNo(d) { const x = Crisis.get(+d.id); if (!x) return null; const r = Crisis.odds(x).ratio; return { t: `Refuse ${cname(x.a)}?`, flag: x.a, l: [['Strength with all friends', `${r >= 1 ? `${r.toFixed(1)} to 1 for them` : `${(1 / Math.max(0.05, r)).toFixed(1)} to 1 for us`}`, r > 1]], s: `They demand: ${Crisis.words(x)}. They decide at once: war, or they back down and look weak.`, y: 'Refuse', war: 1 }; },
    backDown(d) { const L = G.pol[P()].legit, g = G.so[P()].grp[5]; return { t: 'Back down?', flag: +d.c, l: [['Legitimacy', Cards.ch(L, L - 5), true], [GROUPS[5], Cards.ch(g, g - 8), true]], s: 'Our next threat is believed less.', y: 'Back down', war: 1 }; },
    loanBuy(d) { const x = Loan.get(+d.id); if (!x) return null; const L = Loan.sellWhy(P(), x), v = Loan.price(x), s = Causes.sum(L); return { t: `Buy the debt of ${cname(x.t)}`, flag: x.t, l: [['Price', money(v)], ['They owe', money(x.v)], [`Would ${cname(x.c)} sell it?`, Cards.yes({ ok: s > 0 })], ['Influence there', '+3']], s: `${s > 0 ? 'For' : 'Against'} it: ${lowFirst(SwayUI.main(L))}.${x.late ? ' They have stopped paying.' : ''}`, y: `Offer ${money(v)}`, off: Loan.sellNo(P(), x) }; },
    guardBan() { const V = INFV.guard.ban, L = G.pol[P()].legit; return { t: 'Forbid money from abroad', l: [['Legitimacy', Cards.ch(L, L + V.legit), true], [GROUPS[6], Cards.num(V.groups.urban), true], ['Relations with all who pay', Cards.num(V.relations), true], ['The vote in', daysTxt(V.days)]], s: 'Open payments to parties end. Secret ones bring half as many votes.', y: 'Put it to the vote', off: Guard.no(P(), 'ban') }; },
    guardWin(d) {
      const c = +d.c, m = Guard.list(P()).find(x => x.c === c && x.p === d.p); if (!m) return null; const V = INFV.guard, k = Guard.known(m), L = G.pol[P()].legit, st = G.so[P()].stab, hows = [['expose', 'Show who pays'], ...(k ? [['expel', 'Expel their diplomats'], ['forbid', 'Forbid the party']] : [])], v = d.v || 'expose'; d.k = v; const price = G.ec[P()].gdp * V.expose.cost;
      const q = { t: d.p, flag: k ? c : undefined, c: hows.map(([h, n]) => ({ v: h, n, off: Guard.no(P(), h, m) })), v, ask: `${k ? `${cname(c)} pays it` : 'Somebody abroad may pay it'}. What do we do?`, off: Guard.no(P(), v, m) };
      if (v === 'expel') return { ...q, l: [Cards.rel(c, V.expel.relations), ['Its influence here', `−${V.expel.influence}`], ['It sends ours home too', `chance ${pct(V.expel.back)}`, true]], s: 'Its money and its spies lose their help.', y: 'Expel them', war: 1 };
      if (v === 'forbid') return { ...q, l: [['Legitimacy', Cards.ch(L, L + V.forbid.legit), true], ['Stability', Cards.ch(st, st + V.forbid.stability), true], Cards.rel(c, V.forbid.relations)], s: 'Its voters go elsewhere. It cannot be taken back.', y: 'Forbid it', war: 1 };
      return { ...q, l: [['Chance', pct(Guard.chance(P(), m))], ['It loses', 'a quarter of its votes'], ['Without proof it gains', `${V.expose.victim}%`, true], ['Ready in', `about ${daysTxt(V.expose.days)}`]], s: 'Our prosecutor looks for proof.', y: `Look into it, ${money(price)}` };
    },
    partyEnd(d) { const o = Plant.of(P(), +d.c); return o && { t: `Leave ${o.n} alone?`, flag: +d.c, l: [['Paid until now', money(o.paid || 0)], ['We save', `${money(Plant.cost(+d.c, o.m))} a year`]], s: 'We pay nothing more. A party that has no 3% yet falls apart.', y: 'Leave it alone', war: 1 }; },
    unionLeave(d) { const B = Union.get(+d.id), V = INFV.unions.leave, n = B && Union.lv(B); return B && { t: `Leave ${B.name}?`, l: [['Relations with each member', Cards.num(V.relations - 2 * (n - 1)), true], n > 1 && ['Our output, for a year', `−${Math.abs(100 * V.output * (n - 1)).toFixed(1)}%`, true]], s: 'To come back, every member must agree.', y: 'Leave it', war: 1 }; },
    unionGo(d) { const B = Union.get(+d.id); if (!B) return null; const n = Union.lv(B), S = Union.STEPS()[n], off = Union.no(B), L = off ? [] : Union.look(B, P()), no1 = L.filter(x => x.s <= 0), g = Union.gdp(B); return { t: `Propose ${S.n.toLowerCase()}`, l: [['The vote in', `about ${daysTxt(INFV.unions.days)}`], !off && ['For it', `${L.length - no1.length} of ${L.length}`, no1.length > 0], ['Output of each member', `+${(100 * Union.output(B, g, n)).toFixed(1)} → +${(100 * Union.output(B, g, n + 1)).toFixed(1)}%`], ...Object.entries(S.groups || {}).slice(0, 2).map(([k, v]) => { const i = GROUPS.findIndex((x, j) => String(j) === k || (Gift.G && Gift.G[k] === j)); return i >= 0 && [GROUPS[i], `${v < 0 ? '−' : '+'}${Math.abs(v)}`, v < 0]; })], s: 'Every member must agree.', y: 'Propose it', off }; },
    dropLand(d) { const L = Lands.all().find(x => x.id === +d.id), V = GOALV.lands.drop, p = G.pol[P()].legit, g = G.so[P()].grp[5]; return L && { t: 'Give this goal up?', l: L.st ? [] : [['Legitimacy', Cards.ch(p, p - V.legit), true], [GROUPS[5], Cards.ch(g, g - V.nationalists), true]], s: `${Lands.name(L)}.${L.st ? ' Nothing is lost.' : ''}`, y: 'Give it up', war: 1 }; },
    // a measure in a district or a region (local.js)
    local(d) {
      const L = LOCAL[d.k === 'revoke' ? 'autonomy' : d.k], nm = d.s === 'district' ? (M.districts[d.a] || { n: '?' }).n : M.regions[d.a].n; if (d.k === 'revoke') return { t: `Revoke autonomy: ${nm}?`, l: [], s: 'Anger there for four months, and minorities everywhere take note.', y: 'Revoke it', war: 1 };
      const ok = Local.can(P(), d.k, d.s, d.a), f = ok.ok ? Local.whatIf(P(), d.k, d.s, d.a) : null, u = f && f.rows.find(x => x.k === 'unrest'), pay = f && f.price > 0;
      return { t: `${L.n}: ${nm}`, l: [pay && ['Price', `${money(f.price)} a year`], u && [`Unrest there on ${dateStr(f.day)}`, `${Cards.num(u.from)} → about ${Cards.num(u.to)}`, u.to > u.from], !L.perm && ['It takes', daysTxt(L.days)], f && f.later && ['Half a year after it ends', `about ${Cards.num(f.later.unrest)}`]], s: L.d, y: pay ? `Start it, ${money(f.price)} a year` : 'Start it', off: ok.ok ? '' : ok.why, war: ['arrests', 'assimilate', 'curfew'].includes(d.k) };
    },
    /* -------- trade: the steps of a tariff, an embargo, a strait */
    tariffSet(d) {
      const c = +d.c, now = Tariff.own(P(), c), S = TRADEV.tariff.steps, v = d.v != null ? +d.v : S[Math.min(S.length - 1, S.indexOf(now) + 1)], i = S.indexOf(v) - S.indexOf(now), x = v === now ? null : Tariff.loss(P(), c, v), r = i > 0 ? -i * TRADEV.tariff.relations : -i * TRADEV.tariff.relations / 2, B = G.dip.blocs.find(b => b.kind === 'union' && (b.lv || 1) >= 2 && b.members.includes(P())); d.v = v;
      return { t: `Tariff on goods of ${cname(c)}`, flag: c, l: x ? [['For the state', Math.abs(x.gets) < 0.0005 ? 'nothing' : `${Cards.gain(x.gets)} a year`, x.gets < 0], ['Our output', TradeUI.loss(P(), x.a), x.a > 0.005], ['Their output', TradeUI.loss(c, x.b)], Cards.rel(c, r)] : [], s: `They may answer: they take ${pct(Tariff.of(c, P()))} on ours.${B ? ` The highest tariff of ${B.name} counts.` : ''}`, c: S.map(s => ({ v: s, n: `${pct(s)}${s === TRADEV.tariff.usual ? ', the usual one' : s === 0 ? ', free trade' : ''}`, f: s === now ? 'now' : '' })), v, ask: 'How high?', y: `Take ${pct(v)}`, off: v === now ? 'So it is now' : '' };
    },
    stopSet(d) {
      const c = +d.c, E = TRADEV.embargo, L = Object.keys(E), has = g => Trade.sells(P(), g).some(x => x[0] === c), any = q => (q === 'all' ? Trade.between(P(), c) > 0 : GK.some(g => (GOODS[g].group === q || g === q) && has(g))), k = d.v || L.find(any) || L[0], on = Tariff.get(P(), c, k), x = on ? null : Tariff.stopLoss(P(), c, k); d.k = k;
      return { t: `Stop selling to ${cname(c)}`, flag: c, l: on ? [Cards.rel(c, 6)] : [['Our output', TradeUI.loss(P(), x.a), x.a > 0.005], ['Their output', TradeUI.loss(c, x.b)], Cards.rel(c, E[k].relations), k === 'all' && Pol.hasTrade(P(), c) && ['Our trade deal', 'ends', true]], s: on ? 'They can buy from us again.' : 'They look for other sellers, and that takes months. Who stops is trusted less as a seller.', c: L.map(q => ({ v: q, n: q === 'all' ? 'All trade, both ways' : TradeUI.cap(E[q].n), f: Tariff.get(P(), c, q) ? 'stopped' : any(q) ? '' : 'none now' })), v: k, ask: 'What?', y: on ? `Sell them ${E[k].n} again` : k === 'all' ? 'Stop all trade' : `Sell them no ${E[k].n}`, war: !on };
    },
    straitSet(d) {
      const s = d.s, c = +d.c, now = Strait.rule(P(), s, c), V = TRADEV.strait, v = d.v != null ? +d.v : now ? 0 : 1, r = v === now ? 0 : v === 0 ? V.open : v === 1 ? (now < 1 ? V.limit.relations : 0) : V.close.relations, z = v === now ? null : (b => ({ a: Trade.loss(P(), b, Trade.now()), b: Trade.loss(c, b, Trade.now()) }))(Trade.whatIf(TradeUI.setTo(P(), s, c, v))); d.v = v;
      return { t: `${TradeUI.cap(Strait.name(s))}: ${cname(c)}`, flag: c, l: z ? [['Our output', TradeUI.loss(P(), z.a), z.a > 0.005], ['Their output', TradeUI.loss(c, z.b)], r && Cards.rel(c, r), v === 1 && ['Our toll', pct(TRADEV.ways.toll)], v === 2 && ['Tension', `+${V.close.tension}`, true]] : [], s: `${money(Strait.through(s, c) * (G.ec[c].cal || 1))} of its trade goes through in a year.${Strait.promised(P(), s, c) ? ' We promised to keep it open: closing it breaks our word.' : ''}`, c: [['Open', 'goods and brigades'], ['Goods only', 'for a toll'], ['Closed', 'nothing passes']].map(([n, f], i) => ({ v: i, n, f: i === now ? 'now' : f })), v, ask: 'Who may pass?', y: ['Open it', 'Goods only', 'Close it'][v], war: v === 2, off: atWar(P(), c) ? 'We are at war: it is closed to them' : v === now ? 'So it is now' : '' };
    },
    /* -------- a line that was drawn */
    lineGo(d) {
      const both = ['rail', 'pipe'].map(k => Line.plan(P(), k, LineUI.hs)), v = d.v || (both.find(p => !p.no) || both[0]).k, p = both.find(x => x.k === v); d.k = v;
      return { t: 'A new line', l: [['Price', money(p.price)], ['Ready', dateStr(p.day)], ['Gain a year', `about ${Cards.gain(p.gain)}`, p.gain < 0], p.k === 'pipe' && ['Of it cheaper energy', money(p.saves)], p.gain > 0 && ['Paid back in', `about ${Math.max(2, Math.round(p.price / p.gain))} years`]], s: `${Math.round(LineUI.hs.length * STEP * 20)} km. If an enemy takes a place on it, it stands still.`, c: both.map(x => ({ v: x.k, n: Line.V(x.k).n, f: x.no ? '' : money(x.price), off: x.no })), v, ask: 'What do we build?', y: `Build it, ${money(p.price)}`, off: p.no };
    },
    speech(d) { const V = GOALV.speech, L = d.id && Lands.all().find(x => x.id === +d.id), a = L ? L : G.amb[P()], g = G.pol[P()].legit; return { t: 'Make the case for it', l: [['Every party', `+${V.adds} points`], ['Legitimacy', Cards.ch(g, g - V.legit), true], ['It takes', daysTxt(V.days)]], s: 'What the speeches bring fades slowly.', y: 'Hold the speeches', off: Backing.canSpeak(a) }; },
    armyNew: () => { const l = fromArmies(selUnits()).filter(x => x[1] > x[2] / 2); return l.length ? { t: 'A new army from these?', l: l.slice(0, 4).map(([a, k, n]) => [a.name, `${k} of ${n} brigade${n === 1 ? ' leaves' : 's leave'}`, true]), s: 'Those who stay go on with their orders. The new army has none at first.', y: 'Make the new army' } : null; },
  });
}
Object.assign(Cards, { gain: v => `${v < 0 ? '−' : '+'}${money(Math.abs(v))}` });
// how long parliament needs, and what total war asks for
const lawDays = (c, to) => { const g = G.pol[c].gov; return G.so[c].ohal ? 4 : to < G.so[c].law ? 10 : g === 'dem' ? 30 : g === 'hyb' ? 14 : 7; };
const warNeed = c => { const g = REGIMES[Regime.of(c)].gov; return g === 'dem' ? 75 : g === 'hyb' ? 55 : 30; };
Regime.warNo = c => (G.so[c].total ? '' : !enemiesOf(c).length ? 'Only while at war' : G.so[c].warSup < warNeed(c) ? `War support must be ${warNeed(c)} or more (now ${Math.round(G.so[c].warSup)})` : '');
Tap.LOOK += ',.ln.pick';   // a choice on a card changes nothing yet
