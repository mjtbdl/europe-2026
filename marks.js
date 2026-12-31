/* Europe 2026, everything that is drawn over the land: names, towns, rivers, the front, flags, brigades. All sizes in points of the phone.
   render.js says what there is (Marks2.scene): groups of brigades, battles, capitals, and what it draws itself between them (under, mid, after). */
'use strict';
// The three levels of the map, in points of the phone per km. Top: names of countries. From mid: brigades, signs, large regions, big cities. From near: every town and all details.
// half: the second half of the middle level, where cities of middle size and the signs of all countries join. What a level brings fades in over the first tenth of it
const ZOOM = { mid: .3, half: .6, near: 1.2, in: (s, from) => Math.max(0, Math.min(1, (s / from - 1) * 10)) };
const Marks2 = (() => {
  const L = Look2, F = '"Fira Sans",system-ui,sans-serif', INK = '#15181c', RED = '#d42a1e', WHITE = '#fbfaf6', LINE = '#17191c', ARMY = '#ffcf33';
  const O = { scene: {}, boxes: [], seg: [], names: new Map() };
  let c, d;
  const P = (x, y) => [L.sx(x), L.sy(y)], at = h => P(L.hx(h), L.hy(h));
  // what is free: a coarse picture of the screen (cells of 3 points): the country whose land lies there, 0 where water, a sign or a box is
  const Q = 3; let mask = null, mw = 0, mh = 0;
  function makeMask() { mw = Math.ceil(L.vw / Q); mh = Math.ceil(L.vh / Q); mask = new Uint8Array(mw * mh); const deep = L.s < ZOOM.mid ? 108 : 125; for (let y = 0, i = 0; y < mh; y++) for (let x = 0; x < mw; x++, i++) { const X = (x + .5) * Q / L.s + L.x, Y = (y + .5) * Q / L.s + L.y, a = (X - 1) / 2 + .5 | 0, b = (Y - 1) / 2 + .5 | 0; if (a < 0 || b < 0 || a >= L.M.w || b >= L.M.h) continue; const j = b * L.M.w + a; const lake = L.s >= .3 && L.s < .7 && L.M.mid[Math.min(L.M.gh - 1, Y / 4 | 0) * L.M.gw + Math.min(L.M.gw - 1, X / 4 | 0)] < 130;   // in the middle view the rounder coast is what one sees
    mask[i] = lake || L.M.wet[j] < deep || L.dyn[j * 4] !== L.dyn[j * 4 + 1] ? 0 : L.dyn[j * 4]; } }   // no country name on land that somebody else holds
  let wetm = null;   // cells with a river: a country name goes round them when it can
  const onRiver = (x, y) => { const a = x / d / Q | 0, b = y / d / Q | 0; return wetm && a >= 0 && b >= 0 && a < mw && b < mh ? wetm[b * mw + a] : 0; };
  const own = (x, y) => { const a = x / d / Q | 0, b = y / d / Q | 0; return a < 0 || b < 0 || a >= mw || b >= mh ? 0 : mask[b * mw + a]; };
  const add = (x, y, w, h, k) => { O.boxes.push([x, y, w, h, k]); const x0 = Math.max(0, x / d / Q | 0), y0 = Math.max(0, y / d / Q | 0), x1 = Math.min(mw - 1, (x + w) / d / Q | 0), y1 = Math.min(mh - 1, (y + h) / d / Q | 0); for (let b = y0; b <= y1; b++) mask.fill(0, b * mw + x0, b * mw + Math.max(x0, x1 + 1)); };
  const hit = (x, y, w, h, but) => { for (const b of O.boxes) if (b[4] !== but && x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return true; return false; };
  const inside = (x, y, w, h, m = 4) => x >= m * d && y >= m * d && x + w <= (L.vw - m) * d && y + h <= (L.vh - m) * d;
  const rgb = i => (L.M.rgb[i] || [130, 128, 122]), code = L.code, css = (q, a = 1) => `rgba(${q[0]},${q[1]},${q[2]},${a})`;
  // the colour of the land at a point, as the shader paints it (paint and ground)
  const paintRGB = (x, y) => { const o = L.cid(L.who(x, y, 0)); if (o < 0) return null; let p = rgb(o); if (L.tint) { const h = L.hexAt(x, y) * 4; if (h >= 0 && L.tint[h + 3]) p = [L.tint[h], L.tint[h + 1], L.tint[h + 2]]; } const z = L.s, t = Math.max(0, Math.min(1, (z - .45) / 1.95)), k = (.05 + .38 * t * t * (3 - 2 * t)) * (L.tint ? .4 : .9), g = L.M.green, i = (Math.min(g.h - 1, Math.max(0, y / 4 | 0)) * g.w + Math.min(g.w - 1, Math.max(0, x / 4 | 0))) * 4, f = Math.max(0, Math.min(1, (g.d[i / 4] / 255 - .15) / .6)); return [0, 1, 2].map(j => Math.round(p[j] * (1 - k) + k * ([163, 147, 116][j] * (1 - f) + [122, 138, 105][j] * f))); };
  // and as it looks while the friends and enemies of a country are lit
  const landRGB = (x, y) => { const p = paintRGB(x, y); if (!p || !L.ties) return p; const r = L.M.roles && L.M.roles[L.cid(L.who(x, y, 0))] || 0, g = .3 * p[0] + .59 * p[1] + .11 * p[2], q = r === 1 ? p : r ? [[79, 128, 168], [139, 176, 195], [168, 66, 46]][r - 2] : p.map(v => (g + (v - g) * .28) * .88); return p.map((v, i) => Math.round(v + (q[i] - v) * L.ties)); };

  /* ---------------- the front: a dark line with a white edge. The teeth point at the enemy, as on a weather map */
  function pathOf(p, loop) { const q = new Path2D(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); if (loop) q.closePath(); return q; }
  function front(f) {
    const G = L.G, me = G.player, ours = f.a === me || f.b === me, p = (L.s < .3 ? f.far : f.pts).map(q => P(...q)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const m = 20 * d; if (x1 < -m || y1 < -m || x0 > L.vw * d + m || y0 > L.vh * d + m) return;
    const far = L.s < .3, k = (ours ? 1 : far ? .62 : .8) * d, att = ours ? me : (f.w.att != null ? f.w.att : f.a), s = (att === f.a ? 1 : -1) * f.side;   // the attacker's land lies on this side of the way
    const line = pathOf(p, f.loop), teeth = new Path2D(), step = (far ? 17 : 13) * k, h = 5.6 * k, w = 3.7 * k; let need = step / 2;
    for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay); if (!l) continue; const ux = (bx - ax) / l, uy = (by - ay) / l; let t = need; while (t <= l) { const x = ax + ux * t, y = ay + uy * t, nx = -uy * s, ny = ux * s; teeth.moveTo(x - ux * w, y - uy * w); teeth.lineTo(x + nx * h, y + ny * h); teeth.lineTo(x + ux * w, y + uy * w); teeth.closePath(); add(x - 5 * d, y - 5 * d, 10 * d, 10 * d, 'front'); t += step; } need = t - l; }
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = WHITE; c.lineWidth = 5.4 * k; c.stroke(line); c.lineWidth = 2.8 * k; c.stroke(teeth);
    c.strokeStyle = c.fillStyle = LINE; c.lineWidth = 2.6 * k; c.stroke(line); c.fill(teeth); if (ours) for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], q = 90 * d; if (Math.max(ax, bx) < -q || Math.max(ay, by) < -q || Math.min(ax, bx) > L.vw * d + q || Math.min(ay, by) > L.vh * d + q) continue; const vx = bx - ax, vy = by - ay, l = Math.hypot(vx, vy) || 1; O.seg.push({ ax, ay, vx, vy, l2: l * l, nx: vy / l * f.side, ny: -vx / l * f.side, a: f.a, b: f.b }); }
  }

  // fighting now: crossed swords, white on red (drawing of the UI/UX Designer, the same as on the Front key)
  const SW = new Path2D('M2.6 2.6 5.6 3.2 14.6 12.2 12.2 14.6 3.2 5.6zM19.4 2.6 16.4 3.2 7.4 12.2 9.8 14.6 18.8 5.6z'), SW2 = new Path2D('M10.9 16.6 16.6 10.9M11.1 16.6 5.4 10.9M14.6 14.6 18.6 18.6M7.4 14.6 3.4 18.6');
  function swords(x, y, k) { c.save(); c.translate(x, y); c.scale(d * k, d * k); c.translate(-11, -11); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; c.fill(SW); c.lineWidth = 2.3; c.stroke(SW2); c.restore(); }
  function duel(x, y, f) {
    const r = 12.4 * d, a = -Math.PI / 2, m = a - Math.max(0.06, Math.min(0.94, f.me)) * 2 * Math.PI; c.lineCap = 'butt';
    if (f.beat != null) for (const k of [0, 1]) { const w = f.beat * 2.4 + k * 2.6, q = [x + 18.5 * d * Math.cos(w), y + 18.5 * d * Math.sin(w)]; for (const p of [[LINE, 3.4], [k ? '#ffd76a' : WHITE, 1.7]]) { c.beginPath(); for (let i = 0; i < 4; i++) { const v = w + i * Math.PI / 4; c.moveTo(q[0] - 3.2 * d * Math.cos(v), q[1] - 3.2 * d * Math.sin(v)); c.lineTo(q[0] + 3.2 * d * Math.cos(v), q[1] + 3.2 * d * Math.sin(v)); } c.strokeStyle = p[0]; c.lineWidth = p[1] * d; c.stroke(); } }
    c.beginPath(); c.arc(x, y, r + 2.6 * d, 0, 7); c.fillStyle = LINE; c.fill();
    c.lineWidth = 4 * d; c.beginPath(); c.arc(x, y, r, m, a, false); c.strokeStyle = WHITE; c.stroke(); c.beginPath(); c.arc(x, y, r, a, m, false); c.strokeStyle = RED; c.stroke(); swords(x, y, .68);
  }
  // me: a battle of ours and our part of the strength that is left, from 0 to 1. The light part of the ring is ours, the red one theirs.
  // Two sparks change their place from day to day: the map is drawn every day anyway, so this costs nothing and stops when time stops
  function fight(x, y, f = {}) { if (f.me != null) return duel(x, y, f); const r = 9.2 * d; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = RED; c.fill(); c.strokeStyle = WHITE; c.lineWidth = 1.6 * d; c.stroke(); swords(x, y, .7); }

  /* ---------------- brigades: a plate with flag and number. Ours light, all others dark */
  const PW = 35, PH = 20;
  function plate(b) {
    const mine = b.c === L.G.player, av = mine && O.scene.army, edit = av && av.edit, w = (PW + (b.n > 99 ? 14 : b.n > 9 ? 7 : 0)) * d, h = PH * d, x = b.x - w / 2, y = b.y - h / 2, r = 4 * d; c.lineJoin = 'round'; c.save(); if (av && !b.sel && !edit && !av.kin) c.globalAlpha = .5;   // an army is shown: its brigades are yellow, our others fade
    c.beginPath(); c.roundRect(x, y, w, h, r); if (b.sel) { c.strokeStyle = LINE; c.lineWidth = 6.5 * d; c.stroke(); c.strokeStyle = WHITE; c.lineWidth = 4 * d; c.stroke(); c.strokeStyle = LINE; c.lineWidth = 1.2 * d; c.stroke(); } else { c.strokeStyle = mine ? LINE : WHITE; c.lineWidth = (mine ? 2 : 2.2) * d; c.stroke(); }
    c.fillStyle = av && (av.kin ? b.kin : b.sel) ? ARMY : mine ? '#f7f5ef' : '#24282e'; c.fill();
    const fw = 13.5 * d, fh = 9 * d, fx = x + 4 * d, fy = b.y - fh / 2; flag(b.c, fx, fy, fw, fh, mine);
    c.fillStyle = mine ? '#15181c' : '#fff'; c.font = `700 ${14 * d}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(String(b.n), x + w - (b.n > 99 ? 16 : b.n > 9 ? 12.4 : 9) * d, b.y + 4.9 * d);
    if (b.str != null && b.str < .85) { const bw = w - 8 * d; c.fillStyle = mine ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.25)'; c.fillRect(x + 4 * d, y + h - 3.4 * d, bw, 1.6 * d); c.fillStyle = mine ? '#15181c' : '#fff'; c.fillRect(x + 4 * d, y + h - 3.4 * d, bw * b.str, 1.6 * d); }
    if (b.bad) { c.beginPath(); c.arc(x + 1 * d, y + 1 * d, 5 * d, 0, 7); c.fillStyle = '#c62f1f'; c.fill(); c.strokeStyle = WHITE; c.lineWidth = 1.2 * d; c.stroke(); c.fillStyle = '#fff'; c.fillRect(x + .2 * d, y - 2.1 * d, 1.6 * d, 3.8 * d); c.fillRect(x + .2 * d, y + 2.5 * d, 1.6 * d, 1.5 * d); }
    // while its brigades are chosen: what a tap does
    if (edit) { const q = x + w - 1 * d, s = 3.6 * d; c.beginPath(); c.arc(q, y, 7 * d, 0, 7); c.fillStyle = '#17191c'; c.fill(); c.strokeStyle = b.sel ? ARMY : WHITE; c.lineWidth = 1.4 * d; c.stroke(); c.lineWidth = 2 * d; c.lineCap = 'butt'; c.beginPath(); c.moveTo(q - s, y); c.lineTo(q + s, y); if (!b.sel) { c.moveTo(q, y - s); c.lineTo(q, y + s); } c.stroke(); }
    c.restore(); add(x - 2 * d, y - 2 * d, w + 4 * d, h + 4 * d, 'plate');
  }
  function flag(ci, x, y, w, h) { c.drawImage(cloth(ci), x, y, w, h); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .5 * d; c.strokeRect(x, y, w, h); }
  // brigades close together become one plate with the sum, at the place where most of them are. Then every plate steps back from the front, so that the line stays whole
  const near = (x, y) => { let best = null, bd = 1e18, bx = 0, by = 0; for (const g of O.seg) { let t = ((x - g.ax) * g.vx + (y - g.ay) * g.vy) / g.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = g.ax + g.vx * t, qy = g.ay + g.vy * t, e = (x - qx) ** 2 + (y - qy) ** 2; if (e < bd) { bd = e; best = g; bx = qx; by = qy; } } return best && { d: Math.sqrt(bd), x: bx, y: by, nx: best.nx, ny: best.ny, a: best.a, b: best.b }; };   // n points to the land of a
  function stacks(moving) {
    const sc = O.scene, groups = sc.groups || [], old = O.last;
    // while the map moves the plates keep their places, so that nothing jumps under the finger
    if (moving && old && old.groups === groups && Math.abs(L.s / old.s - 1) < .12 && Math.abs(L.x - old.x) * L.s < 110 && Math.abs(L.y - old.y) * L.s < 110) { for (const s of old.keep) { [s.x0, s.y0] = at(s.h); s.x = s.x0 + s.dx * d; s.y = s.y0 + s.dy * d; } return old.keep; }
    const m = 130 * d, w0 = L.vw * d + m, h0 = L.vh * d + m, l = []; for (const g of groups) { const [x, y] = at(g.h); if (x < -m || y < -m || x > w0 || y > h0) continue; l.push({ c: g.c, h: g.h, n: g.list.length, men: g.men, full: g.full, list: g.list, x, y, kin: g.kin, sel: g.sel, bad: g.bad, hs: [g.h] }); }
    const [mw, mh] = (sc.merge || [PW + 3, PH + 4]).map(v => v * d), keep = []; for (const s of l.sort((a, b) => b.sel - a.sel || b.n - a.n || a.h - b.h)) { const o = keep.find(o => o.sel === s.sel && o.kin === s.kin && o.c === s.c && Math.abs(o.x - s.x) < mw && Math.abs(o.y - s.y) < mh); if (o) { o.n += s.n; o.men += s.men; o.full += s.full; o.bad = o.bad || s.bad; o.hs.push(s.h); o.list = o.list.concat(s.list); } else keep.push(s); }
    for (const s of keep) { s.x0 = s.x; s.y0 = s.y; }
    const gap = 10 * d, w = (PW + 7) * d, h = (PH + 7) * d; keep.sort((a, b) => a.x - b.x);
    for (let r = 0; r < 60; r++) { let mv = 0;
      if (O.seg.length) for (const s of keep) { if (s.still === r - 1 && r % 6) { s.still = r; continue; } const f = near(s.x, s.y), own = !f ? 0 : s.c === f.a ? 1 : s.c === f.b ? -1 : 0; if (!own) { s.still = r; continue; } const nx = f.nx * own, ny = f.ny * own, side = Math.sign((s.x - f.x) * nx + (s.y - f.y) * ny) || 1, need = gap + Math.abs(nx) * PW / 2 * d + Math.abs(ny) * PH / 2 * d, have = f.d * side; if (have < need && have > -30 * d) { const q = Math.min(need - have, 4 * d); s.x += nx * q; s.y += ny * q; mv = 1; } else if (f.d > need * 2) s.still = r; }
      for (let i = 0; i < keep.length; i++) for (let j = i + 1; j < keep.length; j++) { const a = keep[i], b = keep[j]; if (b.x - a.x > w * 3) break; const ox = w - Math.abs(a.x - b.x), oy = h - Math.abs(a.y - b.y); if (ox <= 0 || oy <= 0) continue; mv = 1; a.still = b.still = -9; const fa = a.sel ? .15 : b.sel ? .85 : .5; if (oy < ox) { const q = (a.y <= b.y ? -1 : 1) * oy * .6; a.y += q * fa; b.y -= q * (1 - fa); } else { const q = (a.x <= b.x ? -1 : 1) * ox * .6; a.x += q * fa; b.x -= q * (1 - fa); } }
      for (const s of keep) for (const [fx, fy] of O.fg) { const ox = (PW / 2 + 13) * d - Math.abs(s.x - fx), oy = (PH / 2 + 13) * d - Math.abs(s.y - fy); if (ox <= 0 || oy <= 0) continue; mv = 1; s.still = -9; if (ox < oy) s.x += (s.x < fx ? -1 : 1) * Math.min(ox, 3 * d); else s.y += (s.y < fy ? -1 : 1) * Math.min(oy, 3 * d); }
      for (const s of keep) for (const b of O.bn) { const cx = b.x + (FW / 2) * d, cy = b.y - POLE / 2 * d, ox = (PW / 2 + FW / 2 + 5) * d - Math.abs(s.x - cx), oy = (PH / 2 + POLE / 2 + 5) * d - Math.abs(s.y - cy); if (ox <= 0 || oy <= 0) continue; mv = 1; s.still = -9; if (ox < oy) s.x += (s.x < cx ? -1 : 1) * Math.min(ox, 3 * d); else s.y += (s.y < cy ? -1 : 1) * Math.min(oy, 3 * d); }
      if (!mv) break; }
    for (const s of keep) { s.str = s.full ? s.men / s.full : 1; const e = Math.hypot(s.x - s.x0, s.y - s.y0), m = 70 * d; if (e > m) { s.x = s.x0 + (s.x - s.x0) * m / e; s.y = s.y0 + (s.y - s.y0) * m / e; } s.dx = (s.x - s.x0) / d; s.dy = (s.y - s.y0) / d; }
    O.last = { groups, s: L.s, x: L.x, y: L.y, keep }; return keep;
  }
  // a thin stem from a plate to its real place, when it stepped back far
  function stem(s) { const e = Math.hypot(s.x - s.x0, s.y - s.y0); if (e < 25 * d) return; const mine = s.c === L.G.player; for (const [q, w] of [[mine ? LINE : WHITE, 2.6], [mine ? '#f7f5ef' : '#24282e', 1.2]]) { c.strokeStyle = q; c.lineWidth = w * d; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x0, s.y0); c.stroke(); } c.beginPath(); c.arc(s.x0, s.y0, 2.2 * d, 0, 7); c.fillStyle = mine ? '#f7f5ef' : '#24282e'; c.fill(); c.strokeStyle = mine ? LINE : WHITE; c.lineWidth = 1 * d; c.stroke(); }

  /* ---------------- names of countries: capitals, wide, set along the shape of the land */
  function spaced(t, fs, sp, wt) { c.font = `${wt} ${fs}px ${F}`; const w = [...t].map(q => c.measureText(q).width); let s = 0; const o = w.map(q => { const x = s + q / 2; s += q + sp; return x; }); return { ch: [...t], mid: o, len: s - sp }; }
  // a curved base line: middle, direction, bend (how far the ends lie below the middle, in shares of the length)
  const curve = (cx, cy, a, bend, len) => u => { const t = u / (len / 2), x = u, y = bend * len * t * t, ca = Math.cos(a), sa = Math.sin(a), k = Math.atan(4 * bend * t); return [cx + x * ca - y * sa, cy + x * sa + y * ca, a + k]; };
  // never larger than 7% of the height of the screen, and smaller when one is near: then the towns are what one reads
  const nameMax = () => { const k = Math.max(0, Math.min(1, (L.s - .5) / 1.1)), top = Math.max(17, Math.min(30, L.vh * .07)); return top + (Math.min(top, 17) - top) * k; };
  // the middle of some land and the direction in which it lies
  function lie(cells) {
    let mx = 0, my = 0; for (const q of cells) { mx += q[0]; my += q[1]; } mx /= cells.length; my /= cells.length;
    let xx = 0, yy = 0, xy = 0; for (const [x, y] of cells) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); } let ang = .5 * Math.atan2(2 * xy, xx - yy); const rat = Math.sqrt((xx + yy + Math.hypot(xx - yy, 2 * xy)) / Math.max(1, xx + yy - Math.hypot(xx - yy, 2 * xy))); if (ang > 1.25) ang -= Math.PI; const lim = .42; ang = Math.abs(ang) > 1.05 ? 0 : Math.max(-lim, Math.min(lim, ang * Math.min(1, (rat - 1) * 1.1)));
    return [mx, my, ang];
  }
  function placeName(ci, cells) {
    const me = ci === L.G.player, n0 = L.M.countries[ci].n, t = n0.toLocaleUpperCase(n0 === 'Türkiye' ? 'tr' : 'en'), wt = me ? 600 : 500; const [mx, my, ang] = lie(cells);
    const area = Math.sqrt(cells.length) * L.M.HEX * L.s, max = Math.min(nameMax() * (me ? 1 : .88), area * .15 + 4), wide = L.vw * d * .45, st = Math.max(1, cells.length / 160 | 0); let best = null;
    for (let fs = Math.max(12, max); fs >= 12; fs -= fs > 18 ? 2 : 1) { for (const sp of fs < 14 ? [.16, .05] : [.32, .2, .12]) { const g = spaced(t, fs * d, fs * d * sp, wt), allow = fs <= 13 && L.s < .3 ? 4 : 0; let bs = -1e9; best = null; if (g.len > wide && fs > 12) continue; const half = g.len / 2 + fs * d * .25, K = Math.max(4, Math.ceil(half / (9 * d)));
        for (const a of [...new Set([0, ang * .5, ang])]) for (const bend of [0, .035, -.035, .07, -.07]) { const q0 = curve(0, 0, a, bend, g.len), pr = []; for (let k = -K; k <= K; k++) { const [x, y, r] = q0(k / K * half), nx = -Math.sin(r), ny = Math.cos(r); for (const v of [-.64, -.32, 0, .32, .64]) pr.push(x + nx * v * fs * d, y + ny * v * fs * d); }
          for (let i = 0; i < cells.length; i += st) { const [cx, cy] = cells[i]; let miss = 0; for (let k = 0; k < pr.length && miss <= allow; k += 2) if (own(cx + pr[k], cy + pr[k + 1]) !== code(ci)) miss++; if (miss > allow) continue; let riv = 0; for (let k = 0; k < pr.length; k += 2) riv += onRiver(cx + pr[k], cy + pr[k + 1]);
            const sc = -miss - riv * 1.1 - Math.hypot(cx - mx, (cy - my) * 1.4) / (13 * d) - Math.abs(bend) * 18 - Math.abs(a) * 22; if (sc > bs) { bs = sc; best = { ci, fs, wt, g, q: curve(cx, cy, a, bend, g.len), a, bend, cx, cy }; } } }
        if (best) return best; } }
    return null;
  }
  // is there room for the name of a country on the top level? If not, it stands on the middle level. Asked again only when the country has grown or shrunk
  const room = new Map(); let roomOf = null, land = null;
  function roomOnTop(ci) {
    if (roomOf !== L.G.owner) { roomOf = L.G.owner; land = new Map(); for (const h of L.M.playable) { const o = roomOf[h], l = land.get(o); if (l) l.push(h); else land.set(o, [h]); } }
    const l = land.get(ci) || [], was = room.get(ci); if (was && was.n === l.length) return was.ok;
    const s = ZOOM.mid * .97, fs = 12, n0 = L.M.countries[ci].n, g = spaced(n0.toLocaleUpperCase(n0 === 'Türkiye' ? 'tr' : 'en'), fs, fs * .05, 500), half = g.len / 2 + fs * .25, K = Math.max(4, Math.ceil(half / 9)), me = code(ci); let ok = false;
    if (l.length >= 14) { const ang = lie(l.map(h => [L.hx(h), L.hy(h)]))[2]; search: for (const a of new Set([0, ang * .5, ang])) for (const bend of [0, .035, -.035, .07, -.07]) {
      const q = curve(0, 0, a, bend, g.len), pr = []; for (let k = -K; k <= K; k++) { const [x, y, r] = q(k / K * half); for (const v of [-.64, -.32, 0, .32, .64]) pr.push((x - Math.sin(r) * v * fs) / s, (y + Math.cos(r) * v * fs) / s); }
      for (const h of l) { let miss = 0; for (let k = 0; k < pr.length && miss <= 3; k += 2) if (L.who(L.hx(h) + pr[k], L.hy(h) + pr[k + 1], 0) !== me) miss++; if (miss <= 3) { ok = true; break search; } }
    } }
    room.set(ci, { n: l.length, ok }); return ok;
  }
  O.roomOnTop = roomOnTop;
  // how strongly the name of a country is drawn: it goes when the middle level begins, that of a small country when the close level begins
  const nameSeen = O.seen = ci => !O.scene.levels || L.s <= ZOOM.mid ? 1 : L.s >= ZOOM.near * 1.1 ? 0 : 1 - ZOOM.in(L.s, roomOnTop(ci) ? ZOOM.mid : ZOOM.near);
  function drawName(b) { const { g, q, fs, wt, ci } = b, l = landRGB(b.cx / (L.s * d) + L.x, b.cy / (L.s * d) + L.y) || rgb(ci); c.font = `${wt} ${fs * d}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const pass of [-1, 0, 1]) g.ch.forEach((ch, i) => { const [x, y, r] = q(g.mid[i] - g.len / 2); c.save(); c.translate(x, y); c.rotate(r); if (pass < 0) clearUnder(() => c.strokeText(ch, 0, fs * .36 * d), 5); else if (!pass) { c.strokeStyle = css(l, .4); c.lineWidth = 2.4 * d; c.lineJoin = 'round'; c.strokeText(ch, 0, fs * .36 * d); } else { c.fillStyle = `rgba(21,24,28,${fs >= 18 ? .78 : .95})`; c.fillText(ch, 0, fs * .36 * d); } c.restore(); }); const e = b.box = [1e9, 1e9, -1e9, -1e9], m = fs * .6 * d; for (let k = -5; k <= 5; k++) { const [x, y] = q(k / 5 * g.len / 2); e[0] = Math.min(e[0], x - m); e[1] = Math.min(e[1], y - m); e[2] = Math.max(e[2], x + m); e[3] = Math.max(e[3], y + m); add(x - fs * .55 * d, y - fs * .6 * d, fs * 1.1 * d, fs * 1.2 * d, 'name'); } }
  function countryCells() { const by = new Map(), G = L.G; for (const i of L.M.playable) { const [x, y] = at(i); if (x < 0 || y < 0 || x > L.vw * d || y > L.vh * d) continue; const o = G.owner[i]; if (G.ctrl[i] !== o) continue; let l = by.get(o); if (!l) by.set(o, l = []); l.push(i); }
    const out = []; for (const [o, l] of by) { const s = new Set(l); let big = []; while (s.size) { const a = s.values().next().value; s.delete(a); const g = [a]; for (let i = 0; i < g.length; i++) for (let k = 0; k < 6; k++) { const j = L.nb(g[i], k); if (s.has(j)) { s.delete(j); g.push(j); } } if (g.length > big.length) big = g; } out.push([o, big.map(at)]); } return out.sort((a, b) => b[1].length - a[1].length); }

  /* ---------------- towns */
  function towns() {
    const s = L.s, sc = O.scene, l = [], from = p => p >= 1e6 ? ZOOM.mid : p >= 3e5 ? ZOOM.half : ZOOM.near; for (const p of L.M.places) { const cap = sc.caps ? sc.caps.has(p.i) : false; const taken = (sc.towns || []).includes(p.n) || p.p >= minTown() && L.G.ctrl[p.i] !== L.G.owner[p.i] && L.atWar(L.G.owner[p.i], L.G.ctrl[p.i]), a = taken ? 1 : ZOOM.in(s, cap ? ZOOM.mid : from(p.p)); if (!a || (sc.noTowns || []).includes(p.n)) continue; const [x, y] = at(p.i); if (x < 8 * d || y < 8 * d || x > (L.vw - 8) * d || y > (L.vh - 8) * d) continue; l.push({ p, cap, x, y, a }); }
    return l.sort((a, b) => b.cap - a.cap || b.p.p - a.p.p);
  }
  // the bigger the town, the bigger its sign, as in an atlas: point, larger point, ring, double ring
  function townDot(t) { const p = t.p.p, own = css(landRGB(L.hx(t.p.i), L.hy(t.p.i)) || [150, 148, 140], .75), ring = (r, w, col) => { c.beginPath(); c.arc(t.x, t.y, r * d, 0, 7); c.strokeStyle = col; c.lineWidth = w * d; c.stroke(); }; if (!t.cap && p > 1e6) { const r = p > 5e6 ? 5.2 : 4; ring(r, 3.4, own); c.fillStyle = 'rgba(251,250,246,.55)'; c.beginPath(); c.arc(t.x, t.y, r * d, 0, 7); c.fill(); ring(r, 1.2, INK); if (p > 5e6) ring(3, .9, INK); }
    const r = (t.cap ? 2.9 : p > 1e6 ? 1.7 : p > 3e5 ? 2.6 : 2.1) * d; c.fillStyle = INK; c.strokeStyle = own; c.lineWidth = 2 * d; c.beginPath(); if (t.cap) c.rect(t.x - r, t.y - r, 2 * r, 2 * r); else c.arc(t.x, t.y, r, 0, 7); if (t.cap || p <= 1e6) c.stroke(); c.fill(); }
  // a brigade that stands in a large town covers its dot: then the name stands beside the brigade
  function townName(t) {
    const m = t.p.p > 5e6, fs = (t.cap || m ? 14 : 13) * d; c.font = `${t.cap || m ? 600 : 500} ${fs}px ${F}`; const w = c.measureText(t.p.n).width, h = 14 * d, g = (!t.cap && t.p.p > 1e6 ? 8 : 6) * d, b = t.under && O.stacks.find(s => Math.abs(s.x - t.x) < 24 * d && Math.abs(s.y - t.y) < 17 * d), pos = b ? [[b.x + 23 * d, b.y], [b.x - 23 * d - w, b.y], [b.x - w / 2, b.y - 20 * d], [b.x - w / 2, b.y + 20 * d]] : [[t.x + g, t.y], [t.x - g - w, t.y], [t.x - w / 2, t.y - 11.5 * d], [t.x - w / 2, t.y + 12.5 * d], [t.x + g * .7, t.y - 9 * d], [t.x + g * .7, t.y + 9 * d], [t.x - g * .7 - w, t.y - 9 * d], [t.x - g * .7 - w, t.y + 9 * d]], own = code(L.G.owner[t.p.i]); let best = null, bs = 1e9; const want = (O.scene.side || {})[t.p.n];
    pos.forEach(([x, y], i) => { if (hit(x - d, y - h / 2, w + 2 * d, h, 'dot' + t.p.n) || !inside(x, y - h / 2, w, h)) return; let on = 0; const v = []; for (let k = 0; k <= 6; k++) v.push(L.who((x + w * k / 6) / (L.s * d) + L.x, y / (L.s * d) + L.y, 0)); for (let k = 0; k <= 6; k++) { if (v[k] !== own) on += v[k] ? 1 : .35; if (k && v[k] !== v[k - 1]) on += 1.2; } const sc = on + i * .35 + (want === i ? -30 : 0); if (sc < bs) { bs = sc; best = [x, y]; } });
    if (!best) return false; const [x, y] = best, mid = landRGB((x + w / 2) / (L.s * d) + L.x, y / (L.s * d) + L.y), sea = !mid && !L.who((x + w / 2) / (L.s * d) + L.x, y / (L.s * d) + L.y, 0); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; const e = mid || rgb(L.G.owner[t.p.i]); c.strokeStyle = css(e, sea ? .92 : .8); c.lineWidth = (sea ? 4 : 3.2) * d; clearUnder(() => c.strokeText(t.p.n, x, y + 4.7 * d), 4.4); c.strokeText(t.p.n, x, y + 4.7 * d); c.fillStyle = INK; c.fillText(t.p.n, x, y + 4.7 * d); add(x - 2 * d, y - h / 2, w + 4 * d, h, 'town'); return true;
  }
  // names of seas: they stand on water, in the width that the sea has
  function seas() {
    const s = L.s, fine = s < ZOOM.mid ? 1 : s < ZOOM.half ? 2 : s < ZOOM.near ? 3 : 4; let n = 0;
    for (const q of L.M.names.seas) {
      if (q.level > fine) continue; const [x, y] = P(q.x, q.y); if (x < 0 || y < 0 || x > L.vw * d || y > L.vh * d) continue; const rot = (q.angle || 0) * Math.PI / 180, fs = (q.level === 1 ? 15 : 13) * d, sp = fs * (q.level === 1 ? .3 : q.level < 4 ? .16 : .05);
      c.save(); c.font = `italic 400 ${fs}px ${F}`; c.letterSpacing = sp + 'px'; const tw = c.measureText(q.name).width; if (tw > q.length * s * d * 1.15 || !along(x, y, rot, tw / 2 + 4 * d, 7 * d, (X, Y) => !hit(X - 7 * d, Y - 7 * d, 14 * d, 14 * d) && inside(X - 7 * d, Y - 7 * d, 14 * d, 14 * d, 6) && !who(X, Y))) { c.restore(); continue; }
      c.translate(x, y); c.rotate(rot); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(208,221,230,.95)'; c.fillText(q.name, sp / 2, 0); c.restore(); along(x, y, rot, tw / 2, 7 * d, (X, Y) => (add(X - 7 * d, Y - 7 * d, 14 * d, 14 * d, 'sea'), true)); if (++n >= 3 && s > .3) break;
    }
  }
  const who = (x, y) => L.who(x / (L.s * d) + L.x, y / (L.s * d) + L.y, 0);
  // f at points along a line of text, close enough for boxes of the size r: true when it is true at all of them
  function along(x, y, rot, half, r, f) { const n = Math.max(1, Math.ceil(half / (r * 1.4))), a = Math.cos(rot) * half / n, b = Math.sin(rot) * half / n; for (let k = -n; k <= n; k++) if (!f(x + a * k, y + b * k)) return false; return true; }

  /* ---------------- names of regions, islands, mountains and peaks: small and quiet, and only a few at a time. They come last and take what is free.
     While the map moves they keep their place on the land, as the names of the rivers do */
  const GEO = { mountains: { max: 4, from: [ZOOM.mid, ZOOM.half, ZOOM.near, 1.6], font: 'italic 400', ink: 'rgba(48,34,24,.95)', sp: .1 }, regions: { max: 12, from: [ZOOM.mid, ZOOM.mid, ZOOM.half, ZOOM.near], font: '400', ink: 'rgba(21,24,28,.8)', sp: .07 }, islands: { max: 5, from: [ZOOM.mid, ZOOM.mid, ZOOM.half, ZOOM.near], font: '400', ink: 'rgba(21,24,28,.8)', sp: .04 }, peaks: { max: 3, from: [ZOOM.near, ZOOM.near, 1.6, 2.2], font: '400', ink: 'rgba(56,42,30,.9)', sp: 0 } };
  function geoNames(moving) {
    if (!O.scene.geo || L.s < ZOOM.mid) { O.gn = null; return; }
    const fs = 12.5 * d, r = 6.5 * d, free = (X, Y) => !hit(X - r, Y - r, 2 * r, 2 * r) && inside(X - r, Y - r, 2 * r, 2 * r, 6);
    if (!moving || !O.gn) {
      const was = new Set((O.gn || []).map(g => g.q)), out = [], roomy = L.vw * L.vh > 2e5 ? 1 : .6;
      for (const kind of ['mountains', 'regions', 'islands', 'peaks']) {
        const K = GEO[kind]; let n = 0; const l = L.M.names[kind].filter(q => L.s > K.from[q.level - 1] && q.x > L.x && q.y > L.y && q.x < L.x + L.vw / L.s && q.y < L.y + L.vh / L.s).sort((a, b) => was.has(b) - was.has(a) || a.level - b.level || (b.length || 0) - (a.length || 0));
        for (const q of l) {
          if (n >= Math.ceil(K.max * roomy)) break; c.font = `${K.font} ${fs}px ${F}`; const tw = c.measureText(q.name).width + q.name.length * K.sp * fs, [x0, y0] = P(q.x, q.y); let at_ = null;
          if (kind === 'peaks') { if (hit(x0 - 6 * d, y0 - 6 * d, 12 * d, 12 * d)) continue; for (const sx of [1, -1]) { const x = x0 + sx * (tw / 2 + 8 * d); if (along(x, y0, 0, tw / 2, r, free)) { at_ = { x, y: y0, rot: 0 }; break; } } }
          else {
            const room = q.length * L.s * d; if (tw > room * 1.05) continue; const a0 = (q.angle || 0) * Math.PI / 180, slack = Math.min(60 * d, room * .16), own = who(x0, y0);
            // a region keeps inside one country, a mountain range may cross a border. An island may hang over its coast a little
            const land = kind === 'mountains' ? (X, Y) => who(X, Y) > 0 : kind === 'regions' ? (X, Y) => who(X, Y) === own : () => true; if (kind !== 'islands' && !own) continue;
            search: for (const rot of kind === 'mountains' || !a0 ? [a0] : Math.abs(a0) < .8 ? [a0, 0] : [0, a0]) for (const [u, v] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1], [1, -1], [-1, 1]]) { const p = u * slack, w = v * Math.max(16 * d, slack * .6), x = x0 + p * Math.cos(rot) - w * Math.sin(rot), y = y0 + p * Math.sin(rot) + w * Math.cos(rot); if (along(x, y, rot, tw / 2 + 3 * d, r, (X, Y) => free(X, Y) && land(X, Y))) { at_ = { x, y, rot }; break search; } }
          }
          if (!at_) continue; n++; const g = { q, kind, tw, rot: at_.rot, mx: at_.x / (L.s * d) + L.x, my: at_.y / (L.s * d) + L.y, side: Math.sign(at_.x - x0) }; out.push(g); along(at_.x, at_.y, at_.rot, tw / 2 + 8 * d, r, (X, Y) => (add(X - r - 2 * d, Y - r - 2 * d, 2 * r + 4 * d, 2 * r + 4 * d, 'geo'), true));
        }
      }
      O.gn = out;
    }
    for (const g of O.gn) {
      const K = GEO[g.kind], [px, py] = P(g.q.x, g.q.y), peak = g.kind === 'peaks'; let [x, y] = P(g.mx, g.my); if (peak) { x = px + g.side * (g.tw / 2 + 8 * d); y = py; } if (moving && (g.tw > g.q.length * L.s * d * 1.4 || !along(x, y, g.rot, g.tw / 2, r, (X, Y) => !hit(X - r, Y - r, 2 * r, 2 * r, 'geo')))) continue;
      const l = landRGB(g.mx, g.my); c.save(); c.globalAlpha = ZOOM.in(L.s, K.from[g.q.level - 1]); c.lineJoin = 'round'; if (peak) { c.beginPath(); c.moveTo(px, py - 4.6 * d); c.lineTo(px + 4.6 * d, py + 3.4 * d); c.lineTo(px - 4.6 * d, py + 3.4 * d); c.closePath(); c.strokeStyle = css(l || [150, 148, 140], .7); c.lineWidth = 2.4 * d; c.stroke(); c.fillStyle = K.ink; c.fill(); }
      c.translate(x, y); c.rotate(g.rot); c.font = `${K.font} ${fs}px ${F}`; c.letterSpacing = K.sp * fs + 'px'; c.textAlign = 'center'; c.textBaseline = 'middle'; clearUnder(() => c.strokeText(g.q.name, K.sp * fs / 2, 0), 3.4); c.strokeStyle = css(l || [146, 150, 146], l ? .5 : .85); c.lineWidth = 2.6 * d; c.strokeText(g.q.name, K.sp * fs / 2, 0); c.fillStyle = K.ink; c.fillText(g.q.name, K.sp * fs / 2, 0); c.restore();
    }
  }

  /* ---------------- rivers: the real ones. The nearer you are, the smaller the rivers that appear. In the colour of the sea */
  const RV = k => k <= 4 ? [.30, 1.55] : k <= 6 ? [.42, 1.35] : k === 7 ? [.62, 1.2] : k <= 9 ? [.85, 1.05] : k === 10 ? [1.2, .95] : k === 11 ? [1.8, .8] : [2.3, .7];   // [zoom from which it is there, width in points]
  const seen = r => { const [z] = RV(r.k), a = Math.max(0, Math.min(1, (L.s / z - 1) / .3)); if (!a) return 0; const b = r.box, m = 12 / L.s; return b[2] < L.x - m || b[0] > L.x + L.vw / L.s + m || b[3] < L.y - m || b[1] > L.y + L.vh / L.s + m ? 0 : a; };
  const round = (z, p) => { const n = p.length; z.moveTo(p[0][0], p[0][1]); for (let i = 1; i < n - 1; i++) z.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); z.lineTo(p[n - 1][0], p[n - 1][1]); };
  // a river is drawn as a border only while two countries meet there
  const borders = r => { if (r.of === L.G.owner) return r.live; r.of = L.G.owner; r.live = false; for (let k = 1; k < 8 && !r.live; k++) { const i = Math.max(1, Math.min(r.p.length - 1, Math.round(r.p.length * k / 8))), [ax, ay] = r.p[i - 1], [bx, by] = r.p[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * 5, ny = (bx - ax) / l * 5, x = (ax + bx) / 2, y = (ay + by) / 2, a = L.who(x + nx, y + ny, 0), b = L.who(x - nx, y - ny, 0); if (a && b && a !== b) r.live = true; } return r.live; };
  function rivers() {
    wetm = new Uint8Array(mw * mh);
    const sets = new Map(), m = 60 * d, w = L.vw * d, h = L.vh * d; let fb = null; for (const { ax: x, ay: y } of O.seg) { if (!fb) fb = [x, y, x, y]; fb[0] = Math.min(fb[0], x); fb[1] = Math.min(fb[1], y); fb[2] = Math.max(fb[2], x); fb[3] = Math.max(fb[3], y); }
    for (const r of L.M.rivers) { const a = seen(r); if (!a) continue; const edge = r.border && borders(r), key = r.k + (edge ? 'b' : ''); let z = sets.get(key); if (!z) sets.set(key, z = { k: r.k, a, border: edge, path: new Path2D() });
      let cur = []; const end = () => { if (cur.length > 1) round(z.path, cur); cur = []; }; let px = 0, py = 0, was = false, first = true;
      for (const q of L.s < 1 ? r.far : r.p) { const x = L.sx(q[0]), y = L.sy(q[1]), on = x > -m && y > -m && x < w + m && y < h + m; if (!on) { if (was) cur.push([x, y]); end(); px = x; py = y; was = false; first = false; continue; } if (!was && !first) cur.push([px, py]);
        if (fb && x > fb[0] - 6 * d && x < fb[2] + 6 * d && y > fb[1] - 6 * d && y < fb[3] + 6 * d) { const n = near(x, y); if (n && n.d < 3.4 * d) { end(); was = false; first = true; continue; } }
        { const l = Math.max(Math.abs(x - px), Math.abs(y - py)), n = was ? Math.min(40, Math.ceil(l / (Q * d))) : 1; for (let k = 1; k <= n; k++) { const a = (was ? px + (x - px) * k / n : x) / d / Q | 0, b = (was ? py + (y - py) * k / n : y) / d / Q | 0; if (a >= 0 && b >= 0 && a < mw && b < mh) wetm[b * mw + a] = 1; } } cur.push([x, y]); px = x; py = y; was = true; first = false; } end(); }
    c.lineJoin = c.lineCap = 'round'; const g = Math.min(1.45, .78 + L.s * .22) * d;
    for (const z of [...sets.values()].sort((a, b) => b.k - a.k)) { const wd = RV(z.k)[1] * g; if (z.border) { c.strokeStyle = `rgba(27,30,33,${.9 * z.a})`; c.lineWidth = wd + 1.3 * d; c.stroke(z.path); } }
    for (const z of [...sets.values()].sort((a, b) => b.k - a.k)) { c.strokeStyle = z.border ? `rgba(92,124,148,${z.a})` : `rgba(66,94,115,${.95 * z.a})`; c.lineWidth = RV(z.k)[1] * g; c.stroke(z.path); }
  }
  // names of rivers, only from near and only a few: along the straightest free piece, just above the water
  function riverNames(moving) {
    if (L.s <= ZOOM.near) { O.rn = null; return; } let l = O.rn; const fs = 12 * d;
    if (!moving || !l) { l = []; const used = new Set(), max = L.vw * L.vh > 2e5 ? 6 : 4;
      for (const r of [...L.M.rivers].filter(r => r.n && r.k <= (L.s < 1.9 ? 10 : 11) && seen(r) > .5).sort((a, b) => a.k - b.k)) { if (l.length >= max) break; if (used.has(r.n)) continue; c.font = `italic 400 ${fs}px ${F}`; const tw = c.measureText(r.n).width + r.n.length * .6 * d, pt = r.p.map(q => P(...q)); let best = null, bs = 1e9;
        for (let i = 0; i < pt.length - 1; i++) { const [ax, ay] = pt[i]; if (!inside(ax - 5 * d, ay - 5 * d, 10 * d, 10 * d, 8)) continue; let j = i + 1; while (j < pt.length - 1 && Math.hypot(pt[j][0] - ax, pt[j][1] - ay) < tw * 1.08) j++; const [bx, by] = pt[j], len = Math.hypot(bx - ax, by - ay); if (len < tw || len > tw * 1.9) continue; let off = 0; for (let k = i + 1; k < j; k++) off = Math.max(off, Math.abs((pt[k][0] - ax) * (by - ay) - (pt[k][1] - ay) * (bx - ax)) / len); let rot = Math.atan2(by - ay, bx - ax); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI; if (off > 7 * d || Math.abs(rot) > 1.15) continue;
          const up = off + 8.5 * d, x = (ax + bx) / 2 + Math.sin(rot) * up, y = (ay + by) / 2 - Math.cos(rot) * up, bw = tw / 2 + 2 * d; const who0 = L.who(x / (L.s * d) + L.x, y / (L.s * d) + L.y, 0); let ok = !!who0; for (let k = -4; k <= 4 && ok; k++) { const X = x + Math.cos(rot) * bw * k / 4, Y = y + Math.sin(rot) * bw * k / 4; if (hit(X - 6 * d, Y - 6 * d, 12 * d, 12 * d) || !inside(X - 6 * d, Y - 6 * d, 12 * d, 12 * d) || L.who(X / (L.s * d) + L.x, Y / (L.s * d) + L.y, 0) !== who0) ok = false; } if (!ok) continue; const sc = off / d + Math.abs(rot) * 6; if (sc < bs) { bs = sc; best = { n: r.n, mx: x / (L.s * d) + L.x, my: y / (L.s * d) + L.y, rot, bw }; } }
        if (best) { used.add(r.n); l.push(best); const [x, y] = P(best.mx, best.my); for (let k = -4; k <= 4; k++) add(x + Math.cos(best.rot) * best.bw * k / 4 - 7 * d, y + Math.sin(best.rot) * best.bw * k / 4 - 7 * d, 14 * d, 14 * d, 'river'); } } O.rn = l; }
    for (const q of l) { const [x, y] = P(q.mx, q.my); if (moving && hit(x - 14 * d, y - 8 * d, 28 * d, 16 * d, 'river')) continue; c.save(); c.globalAlpha = ZOOM.in(L.s, ZOOM.near); c.translate(x, y); c.rotate(q.rot); c.font = `italic 400 ${fs}px ${F}`; c.letterSpacing = .6 * d + 'px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; clearUnder(() => c.strokeText(q.n, 0, 0), 3.4); c.strokeStyle = css(landRGB(q.mx, q.my) || [140, 140, 130], .55); c.lineWidth = 2.6 * d; c.strokeText(q.n, 0, 0); c.fillStyle = '#1f3547'; c.fillText(q.n, 0, 0); c.restore(); }
  }
  // a letter never stands on a line: the river is taken away under it, as in an atlas
  const clearUnder = (f, w) => { c.save(); c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#000'; c.lineWidth = w * d; c.lineJoin = 'round'; f(); c.restore(); };

  /* ---------------- the flag over taken land. It stands over every town that was taken (from far: only over the largest of an area), or in the middle of an area without a town.
     Only in our own wars. It rises when the place is taken and comes down when the land is signed over: then it is simply our land */
  const FW = 22, FH = 14.6, POLE = 27, art = new Map();
  const cloth = ci => { let k = art.get(ci); if (!k) { k = document.createElement('canvas'); k.width = 132; k.height = 88; Flag.draw(k.getContext('2d'), L.M.countries[ci].a3, 0, 0, 132, 88, css(rgb(ci))); art.set(ci, k); } return k; };
  function areas() {
    if (O.as === L.G) return O.al; const G = L.G, me = G.player, left = new Set(L.taken.filter(h => (G.owner[h] === me || G.ctrl[h] === me) && L.atWar(G.owner[h], G.ctrl[h]))), at_ = new Map(L.M.places.map(p => [p.i, p])), out = [];
    while (left.size) { const a = left.values().next().value, g = [a]; left.delete(a); for (let i = 0; i < g.length; i++) for (let k = 0; k < 6; k++) { const j = L.nb(g[i], k); if (left.has(j) && G.ctrl[j] === G.ctrl[a] && G.owner[j] === G.owner[a]) { left.delete(j); g.push(j); } }
      const tw = g.filter(h => at_.has(h)).map(h => at_.get(h)).sort((x, y) => y.p - x.p); let mx = 0, my = 0; for (const h of g) { mx += L.hx(h) / g.length; my += L.hy(h) / g.length; } const old = (O.al || []).find(o => o.c === G.ctrl[a] && g.includes(o.mid)); const mid = old ? old.mid : g.reduce((b, h) => Math.hypot(L.hx(h) - mx, L.hy(h) - my) < Math.hypot(L.hx(b) - mx, L.hy(b) - my) ? h : b, a); out.push({ c: G.ctrl[a], g, tw, mid }); }
    O.as = G; return O.al = out;
  }
  const minTown = () => L.s < .6 ? 1e9 : L.s < .9 ? 1e5 : L.s < 1.6 ? 5e4 : 3e4;
  function banners() {
    const l = []; if (O.scene.noFlags) return l; for (const a of areas()) { let hs = a.tw.filter(p => p.p >= minTown()).map(p => p.i); if (!hs.length && a.tw.length) hs = [a.tw[0].i]; if (!hs.length && a.g.length > 2) hs = [a.mid]; for (const h of hs) { const [x, y] = at(h); if (x < 14 * d || y < (POLE + 6) * d || x > (L.vw - 30) * d || y > (L.vh - 6) * d) continue; if (L.free.some(b => x + 26 * d > b[0] * d && x - 4 * d < (b[0] + b[2]) * d && y > b[1] * d && y - 32 * d < (b[1] + b[3]) * d)) continue; const G = L.prev, isNew = !G || G.ctrl[h] !== a.c; l.push({ h, c: a.c, x, y, k: isNew ? L.k : 1, town: a.tw.some(p => p.i === h) }); } }
    return l.sort((p, q) => p.y - q.y);
  }
  function banner(b) {
    const up = (O.down || 0) ? 1 - O.down : b.k, x = b.x, y = b.y, top = y - POLE * d, e = 1 - (1 - up) ** 3, fy = y - (FH + 2) * d - (POLE - FH - 3) * d * e, w = FW * d, h = FH * d, t = O.wave || 0, N = 11, off = i => Math.sin(i / N * 5.2 - t) * 1.15 * d * i / N; if (up <= 0) return;
    c.lineCap = 'round'; c.globalAlpha = Math.min(1, up * 4); c.strokeStyle = WHITE; c.lineWidth = 3.6 * d; c.beginPath(); c.moveTo(x, y); c.lineTo(x, top); c.stroke();
    const edge = new Path2D(); for (let i = 0; i <= N; i++) edge[i ? 'lineTo' : 'moveTo'](x + w * i / N, fy + off(i)); for (let i = N; i >= 0; i--) edge.lineTo(x + w * i / N, fy + h + off(i)); edge.closePath(); c.lineJoin = 'round'; c.lineWidth = 3 * d; c.stroke(edge);
    const im = cloth(b.c); c.save(); c.clip(edge); for (let i = 0; i < N; i++) { const o = (off(i) + off(i + 1)) / 2; c.drawImage(im, im.width * i / N, 0, im.width / N, im.height, x + w * i / N - .3, fy + o - .4 * d, w / N + .9, h + .8 * d); const sl = Math.cos((i + .5) / N * 5.2 - t); c.fillStyle = sl > 0 ? `rgba(0,0,0,${.13 * sl})` : `rgba(255,255,255,${-.12 * sl})`; c.fillRect(x + w * i / N, fy - 3 * d, w / N + .5, h + 6 * d); } c.restore();
    c.strokeStyle = 'rgba(23,25,28,.75)'; c.lineWidth = .7 * d; c.stroke(edge); c.strokeStyle = LINE; c.lineWidth = 1.7 * d; c.beginPath(); c.moveTo(x, y); c.lineTo(x, top); c.stroke(); c.fillStyle = LINE; c.beginPath(); c.arc(x, top, 1.7 * d, 0, 7); c.fill(); if (!b.town) { c.beginPath(); c.arc(x, y, 2 * d, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
  // draw(true): while a finger moves the map. The names keep the place on their land that they got when the map last stood still; draw() finds the best places anew
  function draw(moving) {
    c = L.ctx; d = L.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, L.vw * d, L.vh * d); if (!L.G) return; O.boxes = []; O.seg = []; O.fg = []; makeMask(); const sc = O.scene, t0 = performance.now(); for (const b of L.free || []) add(...b.map(v => v * d), 'frame');
    const fronts = () => { const k = L.k == null ? 1 : L.k; if (k < 1) { c.globalAlpha = 1 - k; for (const f of L.oldFront) front(f); c.globalAlpha = k; O.seg = []; } for (const f of L.front) front(f); c.globalAlpha = 1; };
    fronts(); c.clearRect(0, 0, L.vw * d, L.vh * d); rivers(); if (sc.under) sc.under(c, d); O.boxes = O.boxes.filter(b => b[4] !== 'front'); O.seg = [];
    fronts();
    for (const f of sc.fights || []) { const [x, y] = at(f.h), n = near(x, y); f.p = n && n.d < 60 * d ? [n.x, n.y] : [x, y]; O.fg = (O.fg || []).concat([f.p]); }
    const bn = O.bn = banners(); const st = stacks(moving); O.stacks = st; for (const s of st) add(s.x - PW / 2 * d, s.y - PH / 2 * d, PW * d, PH * d, 'plate');
    for (const f of sc.fights || []) { { const q = f.me != null ? 15 : 11; add(f.p[0] - q * d, f.p[1] - q * d, 2 * q * d, 2 * q * d, 'fight'); } }
    for (const b of bn) add(b.x - 3 * d, b.y - (POLE + 2) * d, (FW + 6) * d, (POLE + 2 - 5) * d, 'flag');
    const T = towns(); for (const t of T) { t.free = !hit(t.x - 3 * d, t.y - 3 * d, 6 * d, 6 * d); t.under = !t.free && (t.cap || t.p.p > 1e6) && st.some(s => Math.abs(s.x - t.x) < 24 * d && Math.abs(s.y - t.y) < 17 * d); if (t.free) add(t.x - 5 * d, t.y - 5 * d, 10 * d, 10 * d, 'dot' + t.p.n); }
    const cc = countryCells().filter(q => q[1].length >= (sc.minCells || 5) && !(sc.noName || []).includes(L.M.countries[q[0]].a3)), big = [], small = [];
    for (const q of cc) (Math.sqrt(q[1].length) * L.M.HEX * L.s > 120 ? big : small).push(q);
    const keep = moving && O.nst === L.G.owner, old = O.names; O.names = keep ? old : new Map(); O.nst = L.G.owner; O.ns = L.s; if (!keep) { O.tried = new Set(); O.top = L.s <= ZOOM.mid; } let fresh = 3;
    const name = q0 => { const q = q0, a = nameSeen(q[0]); let b; if (!a) return; if (keep) { b = old.get(q[0]);
      // back to the top level under a moving finger: the names come at once, a few in each picture
      if (!b) { if (O.top || L.s > ZOOM.mid * 1.1 || !fresh || O.tried.has(q[0])) return; O.tried.add(q[0]); fresh--; b = placeName(...q); if (!b) return; b.q0 = b.q; b.x0 = b.cx; b.y0 = b.cy; b.mx = b.cx / (L.s * d) + L.x; b.my = b.cy / (L.s * d) + L.y; } if (b.fs > nameMax() * 1.15) { old.delete(q[0]); return; } const [X, Y] = P(b.mx, b.my), ox = X - b.x0, oy = Y - b.y0, f = b.q0; b.cx = X; b.cy = Y; b.q = u => { const r = f(u); return [r[0] + ox, r[1] + oy, r[2]]; }; const under = [...Array(11).keys()].some(i => { const [x, y] = b.q((i / 5 - 1) * b.g.len / 2), h = b.fs * .5 * d; return O.boxes.some(q => (q[4] === 'front' || q[4] === 'plate' || q[4] === 'flag' || q[4] === 'fight') && x - h < q[0] + q[2] && x + h > q[0] && y - h < q[1] + q[3] && y + h > q[1]); }); if (under || L.who(b.mx, b.my, 0) !== L.who(b.mx, b.my, 1)) { b = placeName(...q0); if (!b) { old.delete(q0[0]); return; } b.q0 = b.q; b.x0 = b.cx; b.y0 = b.cy; b.mx = b.cx / (L.s * d) + L.x; b.my = b.cy / (L.s * d) + L.y; } O.names.set(q0[0], b); } else { b = placeName(...q); if (!b) return; b.q0 = b.q; b.x0 = b.cx; b.y0 = b.cy; b.mx = b.cx / (L.s * d) + L.x; b.my = b.cy / (L.s * d) + L.y; O.names.set(q[0], b); } c.globalAlpha = a; drawName(b); c.globalAlpha = 1; }, town = t => { if (!t.free && !t.under) return; c.globalAlpha = t.a; t.ok = townName(t); if (t.ok && t.free) townDot(t); c.globalAlpha = 1; };
    big.forEach(name); T.filter(t => t.cap).forEach(town); small.forEach(name); T.filter(t => !t.cap).forEach(town); seas(); riverNames(moving); geoNames(moving); if (sc.signs) sc.signs(c, d, O.boxes); for (const b of bn) banner(b);
    if (sc.mid) sc.mid(c, d); for (const s of st) stem(s); for (const s of st) plate(s); for (const f of sc.fights || []) fight(...f.p, f);
    if (sc.after) sc.after(c, d); O.ms = performance.now() - t0;
  }
  return Object.assign(O, { draw, landRGB });
})();
