/* Europe 2026, flags: our own simplified drawings on a 30 x 20 field (data/countries.json), for texts (SVG) and for the map (canvas). A country that is born in the game gets a plain one in its own colour */
'use strict';
const Flag = (() => {
  const star = (x, y, r, n = 5, q = .4, a0 = -Math.PI / 2) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, k = i % 2 ? r * q : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * k).toFixed(2) + ' ' + (y + Math.sin(a) * k).toFixed(2); } return d + 'Z'; };
  const born = new Map();   // countries born in the game: a band of their own colour with a star
  const of = (a, col) => { const d = DATA.countries[a]; if (d) return d.flag; const k = a + col; let f = born.get(k); if (!f) born.set(k, f = [['r', 0, 0, 30, 20, col || '#777'], ['r', 0, 14, 30, 6, '#f3f1ec'], ['p', star(15, 7.2, 4), '#f3f1ec']]); return f; };
  return {
    // a: the short name of the country. col: its colour, for a country without a flag of its own
    svg(a, col) { return `<svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${of(a, col).map(o => o[0] === 'r' ? `<rect x="${+o[1].toFixed(2)}" y="${+o[2].toFixed(2)}" width="${+o[3].toFixed(2)}" height="${+o[4].toFixed(2)}" fill="${o[5]}"/>` : o[0] === 'p' ? `<path d="${o[1]}" fill="${o[2]}"/>` : `<path d="${o[1]}" fill="none" stroke="${o[2]}" stroke-width="${o[3]}"/>`).join('')}</svg>`; },
    draw(ctx, a, x, y, w, h, col) {      // left top corner, size in canvas pixels
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); ctx.scale(w / 30, h / 20);
      for (const o of of(a, col)) { if (o[0] === 'r') { ctx.fillStyle = o[5]; ctx.fillRect(o[1], o[2], o[3], o[4]); } else if (o[0] === 'p') { ctx.fillStyle = o[2]; ctx.fill(new Path2D(o[1])); } else { ctx.strokeStyle = o[2]; ctx.lineWidth = o[3]; ctx.stroke(new Path2D(o[1])); } }
      ctx.restore();
    },
  };
})();
