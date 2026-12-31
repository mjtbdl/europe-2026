// version 5.18: every card gets the drawing that fits its title, or none
//   node tests/r518_art.js [FOLDER]
const fs = require('fs'), path = require('path'), D = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const src = fs.readFileSync(path.join(D, 'ui16.js'), 'utf8'), i = src.indexOf('const Art = {'); const Art = new Function(src.slice(i) + '\nreturn Art;')();
const is = (t, n) => { const g = Art.of({ title: t }); ok(g === n, `${t}: ${n || 'no drawing'}${g === n ? '' : ', but got ' + (g || 'none')}`); };
for (const [t, n] of [['Floods in Lyon', 'flood'], ['Wildfires', 'fire'], ['Earthquake near İzmir', 'ruins'], ['Drought', 'field'], ['The grid is failing', 'night'], ['Banking crisis', 'bank'], ['General strike', 'factory'], ['The young are leaving', 'road'],
  ['Coalition crisis', 'square'], ['War profits', 'factory'], ['Soldiers are deserting', 'border'], ['Azerbaijan proposes an alliance', 'table'], ['A research breakthrough', ''], ['Gas found offshore', ''], ['Boats in the sea', ''], ['A journalist goes too far', ''], ['United Kingdom makes demands', ''], ['The king is dead', 'square'], ['Greece asks for peace', 'peace'], ['Uprising in Moldova', 'ruins']]) is(t, n);
ok(Art.of({ title: 'Floods', page: 1 }) === '', 'a page never has a drawing');
const sw = fs.readFileSync(path.join(D, 'sw.js'), 'utf8');
for (const n of new Set(Art.KEY.map(k => k[0]))) { const f = `data/art/${n}.svg`, p = path.join(D, f), s = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; ok(s.startsWith('<svg') && s.length < 40000 && sw.includes(f), `${f} is there, small, and in the offline copy (${(s.length / 1024).toFixed(0)} KB)`); }
console.log('errors', bad);
