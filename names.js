/* Europe 2026 — names for new leaders, generals and rebel commanders, from data/cultures.json.
   They are common first names and surnames of each culture, combined at random,
   so every name is fictional. */
'use strict';

function femSurname(s, rule) {
  if (rule === 'ov') return /(ov|ev|in)$/.test(s) ? s + 'a' : s.replace(/sky$/, 'skaya');
  if (rule === 'ski') return s.replace(/ski$/, 'ska').replace(/cki$/, 'cka').replace(/dzki$/, 'dzka');
  if (rule === 'cz') return /ý$/.test(s) ? s.replace(/ý$/, 'á') : /a$/.test(s) ? s.replace(/a$/, 'ová') : /(á|é|ě|í|o|u|ů)$/.test(s) ? s : /ek$/.test(s) ? s.replace(/ek$/, 'ková') : s + 'ová';
  if (rule === 'lt') return s.replace(/(as|is|us|ys)$/, 'ienė');
  if (rule === 'lv') return s.replace(/š$/, 'a').replace(/s$/, 'a');
  if (rule === 'mk') return s.replace(/ski$/, 'ska');
  return s;
}
// a fictional name that sounds right for a country (or a culture index)
function makeName(c, cul) {
  const k = cul != null ? cul : natCul(c);
  const all = DATA.cultures.names, pool = all[(M.cultures[k] || {}).names] || all.en;
  const pick = s => { const a = s.split(' '); return a[Math.floor(rnd() * a.length)]; };
  const woman = rnd() < 0.38;
  let sur = pick(pool.surnames).replace(/_/g, ' ');
  if (pool.rule === 'is') sur += woman ? 'dóttir' : 'son';
  else if (woman) sur = femSurname(sur, pool.rule);
  return pick(woman ? pool.women : pool.men) + ' ' + sur;
}
