// version 5.18: every card gets the drawing that fits its title, or none
//   node tests/r518_art.js [FOLDER]
const fs = require('fs'), path = require('path'), D = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { bad += !c; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const src = fs.readFileSync(path.join(D, 'ui16.js'), 'utf8'), i = src.indexOf('const Art = {'); let now = 0; const Art = new Function('month', src.slice(i) + '\nreturn Art;')(() => now);
const is = (t, n) => { const g = Art.of({ title: t }); ok(g === n, `${t}: ${n || 'no drawing'}${g === n ? '' : ', but got ' + (g || 'none')}`); };
for (const [t, n] of [['Floods in Lyon', 'flood'], ['Wildfires in Attica', 'fire'], ['Earthquake near İzmir', 'ruins'], ['Drought', 'field'], ['The grid is failing', 'night'], ['Banking crisis', 'bank'], ['General strike', 'factory'], ['Refugees from Ukraine', 'road'],
  ['Mass protests', 'square'], ['Election on 3 May 2027', 'vote'], ['Russia declares war', 'border'], ['Azerbaijan proposes an alliance', 'table'], ['Greece asks for peace', 'table'], ['Greece offers to exchange prisoners', 'peace']]) is(t, n);
// wrong in 5.18: strikers, snow, a run on the bank, crowds or tanks where nothing of the kind happens
for (const t of ['A big investment offer', 'Greece gives up', 'Car makers cut jobs', 'War profits', 'Long queues at the job centres', 'Energy prices jump', 'Oil prices fall', 'Another pipeline is cut', 'The truth about the sabotage', 'Russia threatens to stop our energy', 'Money from abroad', 'An arms dealer calls',
  'Italy offers a loan', 'Italy does not pay', 'Italy wants to buy a loan', 'The young are leaving', 'Heatwave', 'Pension reform', 'Corruption scandal', 'Coalition crisis', 'The king is dead', 'A new regime: Monarchy', 'We cannot go on', 'The generals want more', 'Soldiers are deserting', 'An officer from Russia defects',
  'Poland asks for help', 'Poland refuses', 'Poland demands an apology', 'Our secret deal is out', 'A civil war is near', 'After the failed coup', 'A new party: Forward', 'Both sides are worn out', 'United Kingdom makes demands', 'A journalist goes too far']) is(t, '');
now = 6; is('The grid is failing', ''); now = 9; is('The grid is failing', ''); now = 11; is('The grid is failing', 'night');
// every title in the list still belongs to a card of the game
{ const all = fs.readdirSync(D).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(D, f), 'utf8')).join('\n').split('const Art = {'); const code = all[0] + all[1].slice(all[1].indexOf('put(box, ev)'));
  for (const w of Art.KEY.flatMap(k => k[1].source.match(/[A-Za-z][A-Za-z -]{5,}/g).map(x => x.trim()))) ok(code.includes(w), `the game has a card "${w}"`); }
ok(Art.of({ title: 'Floods in Lyon', page: 1 }) === '', 'a page never has a drawing');
const sw = fs.readFileSync(path.join(D, 'sw.js'), 'utf8');
for (const n of new Set(Art.KEY.map(k => k[0]))) { const f = `data/art/${n}.svg`, p = path.join(D, f), s = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; ok(s.startsWith('<svg') && s.length < 40000 && sw.includes(f), `${f} is there, small, and in the offline copy (${(s.length / 1024).toFixed(0)} KB)`); }
console.log('errors', bad);
