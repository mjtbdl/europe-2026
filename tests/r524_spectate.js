// version 5.24: watching. Every country is led by the computer, the empty seat of the watcher touches nothing, and a save keeps it
const L = require('./lib.js'), vm = require('vm'), dir = process.argv[2] || require('path').resolve(__dirname, '..'), run = s => vm.runInThisContext(s), ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
(async () => {
  await L.boot(dir); run('Spec.begin(7)'); const base = run('M.baseCount');
  ok(run('G.spec===1&&!isState(G.player)&&ownHexes(G.player).length===0&&!G.units.some(u=>u.c===G.player)'), 'the watcher has no land, no brigades and is no state');
  ok(run('G.units.every(u=>!u.army)&&!G.armies.length&&!!G.amb[cidx("ISL")]'), 'no country is left with the orders of a player');
  run('var says=[];{const o=logMsg;logMsg=function(t,...a){says.push(t);return o(t,...a)}}'); const own0 = run('G.ctrl.slice()');
  for (let d = 0; d < 500; d++) run('tickDay()');
  ok(run('G.day') === 500 && !L.seen.errors.length, `500 days without an error ${L.seen.errors.slice(0, 2)}`); ok(!L.badNumbers(run('G')).length, 'all numbers are numbers');
  ok(own0.some((c, h) => c !== run('G').ctrl[h]), 'the world moves'); ok(!L.seen.cards.length, `no card ${[...new Set(L.seen.cards)]}`); ok(L.seen.notes.length > 10 && L.seen.notes.length <= 18 * 6, `messages: ${L.seen.notes.length}`);
  const P = run('G.player'), D = run('G.dip'), two = [...D.allies, ...D.sanc, ...D.nap, ...D.trade, ...D.guar].some(x => x[0] === P || x[1] === P), rest = [...D.claims, ...D.cb].some(x => x.c === P || x.t === P) || run('G.wars').some(w => w.a === P || w.b === P) || D.blocs.some(b => b.members.includes(P));
  ok(!two && !rest && run('G.rank[G.player]') === undefined, 'nobody deals with the watcher, and it has no rank'); ok(!run('G.over') && !run('G.gone[G.player]'), 'the game does not end for it');
  const ours = run('says').filter(t => /^(we|our|you)\b|\. We are|Nobody /i.test(t)); ok(!ours.length, `no line speaks to a player ${ours.slice(0, 3)}`);
  const y = run('G.hist.y'); ok(y.length > 14 && y[y.length - 1][2] > 1000 && y[y.length - 1][4] > 40, `the film counts Europe ${y[y.length - 1]}`);
  run('{const s=serialize();G=deserialize(s);afterLoad()}'); ok(run('G.spec===1&&!isState(G.player)&&M.countries[G.player].kind==="watch"') && P === base, 'a save keeps it'); for (let d = 0; d < 40; d++) run('tickDay()'); ok(!L.seen.errors.length, 'and it goes on');
  run('newGame("TUR","normal",7)'); ok(run('!G.spec&&M.countries.length===M.baseCount&&G.player===cidx("TUR")'), 'a usual game after it is a usual game');
})();
