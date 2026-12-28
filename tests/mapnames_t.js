// The names on the map (MAP-15): the file loads, every line is complete, and well-known places land in the right country or sea.
// node tests/mapnames_t.js [FOLDER WITH map.json] [mapnames.json]
const fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || path.resolve(__dirname, '..')), file = process.argv[3] || path.join(dir, 'data/mapnames.json'), ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) process.exitCode = 1; };
const N = JSON.parse(fs.readFileSync(file, 'utf8')), M = JSON.parse(fs.readFileSync(path.join(dir, 'map.json'), 'utf8')), C = JSON.parse(fs.readFileSync(path.join(dir, 'data/countries.json'), 'utf8'));
const type = Buffer.from(M.ctype, 'base64'), land = Buffer.from(M.country, 'base64'), DY = 1.5 * M.hex / Math.sqrt(3), all = Object.values(N).flat(), bad = [], seen = new Set();
for (const [k, l] of Object.entries(N)) for (const e of l) {
  if (!e.name || ![1, 2, 3, 4].includes(e.level) || !(e.x >= 0 && e.x <= M.cols * M.hex && e.y >= 0 && e.y <= M.rows * DY)) bad.push(e.name);
  if (k !== 'peaks' && !(e.length > 0)) bad.push(e.name + ' length'); if (e.angle && Math.abs(e.angle) > 75) bad.push(e.name + ' angle');
  if (seen.has(e.name)) bad.push(e.name + ' twice'); seen.add(e.name);
}
ok(!bad.length, `${all.length} names are complete and on the map ${bad.join(', ')}`);
const taken = [...Object.values(C).map(c => c.name), ...M.places.map(p => p.n)].filter(n => seen.has(n)); ok(!taken.length, `no name is also a country or a town ${taken.join(', ')}`);
function at(name) {   // the country there, or "sea"
  const e = all.find(e => e.name === name); if (!e) return 'nowhere'; let best = 1e9, h = -1;
  for (let r = 0; r < M.rows; r++) { if (Math.abs(r * DY - e.y) > M.hex) continue; for (let c = 0; c < M.cols; c++) { const d = Math.hypot(c * M.hex + (r & 1) * M.hex / 2 - e.x, r * DY - e.y); if (d < best) { best = d; h = r * M.cols + c; } } }
  return type[h] === 0 ? 'sea' : land[h] < 255 ? M.countries[land[h]].a3 : 'other';
}
const known = { 'North Sea': 'sea', 'Black Sea': 'sea', 'Adriatic Sea': 'sea', 'English Channel': 'sea', 'Gulf of Finland': 'sea', Bavaria: 'DEU', Catalonia: 'ESP', Scotland: 'GBR', Sicily: 'ITA', Crete: 'GRC', Donbas: 'UKR', Crimea: 'UKR', Transylvania: 'ROU', Brittany: 'FRA', Silesia: 'POL', Bohemia: 'CZE', Karelia: 'RUS', 'Mount Olympus': 'GRC', 'Mount Etna': 'ITA', 'Mount Ararat': 'TUR', 'Ben Nevis': 'GBR', Kebnekaise: 'SWE', 'Massif Central': 'FRA' };
const wrong = Object.entries(known).filter(([n, c]) => at(n) !== c).map(([n]) => `${n}: ${at(n)}`); ok(!wrong.length, `${Object.keys(known).length} well-known places land where they should, hexes of ${M.hex} km ${wrong.join(', ')}`);
