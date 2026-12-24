// Node test harness: run the simulation without a browser
const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs = require('fs'), path = require('path');
global.window = {}; global.atob = s => Buffer.from(s, 'base64').toString('binary'); global.btoa = s => Buffer.from(s, 'binary').toString('base64');
global.UI = { notify(){}, autoPause(){}, eventCard(ev){ global.lastEvent = ev; }, onLog(){}, refreshSaveState(){} };
global.localStorage = { getItem(){return null}, setItem(){}, removeItem(){} };
const G_ = {};
const code = ['core.js','sim.js','ai.js'].map(f => fs.readFileSync(path.join(GAME, f), 'utf8')).join('\n');
global.fetch = async () => ({ ok: true, text: async () => fs.readFileSync(GAME+'/map.json', 'utf8') });
const vm = require('vm'); vm.runInThisContext(code + '\n;global.__api={loadMap,newGame,tickDay,declareWar,makePeace,cidx,G:()=>G,M,battles:()=>battles,serialize,deserialize,peaceAcceptance,findWar,wsFor};');
(async () => {
  const A = global.__api; await A.loadMap();
  A.newGame('TUR', 'normal');
  const G = A.G(), M = A.M;
  const ru = A.cidx('RUS'), ua = A.cidx('UKR'), tr = A.cidx('TUR'), gr = A.cidx('GRC'), bg = A.cidx('BGR');
  const held = () => { let r = 0; for (const i of M.playable) if (G.owner[i] === ua && G.ctrl[i] === ru) r++; return r; };
  console.log('units', G.units.length, 'RU-held UA hexes', held());
  let t0 = Date.now();
  for (let d = 1; d <= 120; d++) { A.tickDay(); if (d % 30 === 0) console.log('day', d, 'RU-held', held(), 'battles', A.battles().size, 'units', A.G().units.length, 'ms/day', ((Date.now()-t0)/d).toFixed(1)); }
  // Türkiye attacks Greece and Bulgaria to test player-side mechanics with AI defending
  A.declareWar(tr, gr);
  const trU = A.G().units.filter(u => u.c === tr);
  console.log('TR units', trU.length);
  // simple: make an army of all TR units and order an offensive toward Athens
  const ath = M.countries[gr].cap;
  A.G().armies.push({ id: 1, name: '1st Army', mode: 'offensive', enemy: gr, target: M.countries[gr].cap, last: -99 });
  for (const u of trU) u.army = 1;
  t0 = Date.now();
  for (let d = 1; d <= 180; d++) {
    A.tickDay();
    if (d % 30 === 0) {
      let grHeld = 0; for (const i of M.playable) if (A.G().owner[i] === gr && A.G().ctrl[i] === tr) grHeld++;
      const w = A.findWar(tr, gr);
      console.log('war day', d, 'TR holds GR hexes', grHeld, 'ws', Math.round(w ? w.ws : 0), 'battles', A.battles().size, 'TR units', A.G().units.filter(u=>u.c===tr).length, 'GR units', A.G().units.filter(u=>u.c===gr).length, 'RU-held', held(), 'ms/day', ((Date.now()-t0)/d).toFixed(1), 'army mode', A.G().armies[0].mode);
    }
  }
  const L = A.G().log; const sur = {}; for (const e of L) if (e.t.includes('surrendered')) { const k = e.t.split(' ')[0]; sur[k] = (sur[k]||0)+1; }
  console.log('surrenders by country', JSON.stringify(sur));
  console.log('cas TR', Math.round(A.G().cs[tr].cas), 'GR', Math.round(A.G().cs[gr].cas), 'exh TR', Math.round(A.G().cs[tr].exh), 'GR', Math.round(A.G().cs[gr].exh), 'RU exh', Math.round(A.G().cs[ru].exh), 'UA exh', Math.round(A.G().cs[ua].exh));
  console.log('TR out of supply', A.G().units.filter(u=>u.c===tr&&u.out).length);
  console.log('peace?', JSON.stringify(A.peaceAcceptance(tr, gr, 'keep')));
  const s = A.serialize(); console.log('save size', s.length);
  const o = A.deserialize(s); console.log('roundtrip units', o.units.length);
  if (global.lastEvent) console.log('event', global.lastEvent.title);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
