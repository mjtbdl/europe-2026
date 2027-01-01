// Every deed of a decision card runs from what a save holds (names and plain numbers), and changes the game. node tests/deeds_t.js FOLDER
const L = require('./lib.js'), dir = process.argv[2] || process.env.GAME_DIR || '.';
const ok = (c, t) => console.log((c ? 'PASS ' : 'FAIL ') + t);
(async () => {
  await L.boot(dir); const vm = require('vm'), E = s => vm.runInThisContext(s); L.start('TUR', 7); for (let i = 0; i < 20; i++) tickDay(); const s0 = serialize();
  Object.assign(UI, { opsChanged: false }); global.Guide = { start() { }, mem() { } }; global.peaceTermsDialog = () => { }; global.setTimeout = f => { f(); };
  const id = a => E(`cidx('${a}')`), GR = id('GRC'), BG = id('BGR'), P = E('G.player');
  const war = `declareWar(G.player,${BG});`, claim = `if(!G.dip.claims.length)throw 1;const cl=G.dip.claims.find(x=>x.c===G.player)||G.dip.claims[0];cl.step=4;`;
  const args = {
    rel: [GR, 5], claimPath: ['CL', 'break'], declare: [GR], allowVote: [GR, 'CL'], refuseVote: ['CL'], accuse: [GR], buyDrive: [0.1], closeLand: [GR], openLand: [GR, BG], seat: [E("[...M.playable].find(h=>G.ctrl[h]===G.player&&M.terrain[h]===5&&h!==M.countries[G.player].cap)"), true],
    oldBorders: [BG], joinAlly: [GR, BG], aidAlly: [GR, BG], defend: [GR, BG], abandon: [GR], tradeSpies: [GR], expel: [GR], doubleAgents: [GR], giveIn: ['democracy'], autonomy: [E('M.region[M.countries[G.player].cap]'), GR], standFirm: [GR], calmDown: [GR], want: [1], ally: [GR, BG], incSorry: ['INC'], incGuard: ['INC'], incExpel: ['INC'], incKind: ['INC', 'spy'], incLet: ['INC'], incYield: ['OURS'], incRefuse: ['OURS'],
  };
  // deals and crises of version 3.1: money for money's worth, a crisis with Greece from either side
  Object.assign(args, {
    landBack: [GR, P, [E("[...M.playable].find(h=>G.ctrl[h]===G.player&&G.owner[h]===G.player&&h!==M.countries[G.player].cap)")], true], dealSign: [{ a: GR, b: P, A: [{ k: 'money', v: 1, y: 0 }], B: [] }], dealOpen: [{ a: GR, b: P, A: [], B: [] }], promise: [GR, [{ k: 'money', v: 1, y: 0 }], true], callJoin: [GR, BG, []], callAid: [GR, BG], crisisWait: ['THEIRS'], crisisAnswer: ['THEIRS', true], crisisTake: [P, GR, [{ k: 'money', v: 1, y: 0 }]],
    stand: ['OTHERS', 'b'], warAsk: [GR], backDown: [GR], breakWord: [GR], joinSanc: [GR, BG], stayCalm: [GR], provokeBack: [GR], truth: ['court', P], forge: [GR, E(`M.region[M.countries[${GR}].cap]`)],
  });
  // ceasefire, prisoners and the peace table of version 3.2: Greece and we fight Bulgaria
  const both = war + `declareWar(${GR},${BG});G.dip.allies.push([G.player,${GR}]);Pow.add(G.player,${BG},1000);Pow.add(${BG},G.player,1000);`, sp = { preset: 'white', allies: true, table: 1 };
  Object.assign(args, { swapNow: [BG], ceaseYes: [BG], brokerYes: [GR, BG], yieldLead: [BG], terms: [BG], tableYes: [GR, BG, sp], tableAsk: [GR, BG, sp, 1], tableNo: [GR, BG, sp] });
  // an ambition, an answer in a story and an answer to the news of version 3.4
  Object.assign(args, { ambition: [E(`Next.list(G.player)[0].a`)], tale: ['shield', 'base', 0, -1], react: [E(`Object.keys(GOALV.reactions)[0]`), { kind: 'war', cs: [GR, BG] }] });
  // influence, parties, loans, secret deals and unions of version 4.0
  const lend = `Loan.places(${GR})[0]`, loan = `Loan.give({c:G.player,t:${GR},v:1,r:4,y:5,pl:${lend}});`;
  Object.assign(args, { swayYes: [GR, 'unsanc', null], guard: ['expel', GR, 'Test Party'], loan: [1, 'take'], loanTake: [{ c: GR, t: P, v: 1, r: 4, y: 5, pl: E(`(({k,h})=>({k,h}))(Loan.places(G.player)[0])`) }], loanSell: [1, BG], secretOut: [1], unionVote: [900, GR, false] });
  // trade of version 5.0
  Object.assign(args, { tapOff: [GR], tapYield: [GR, 'unsanc'], squeezeDo: [GR, { k: 'all' }], squeezeOff: [GR] });
  // who organises against us and how a civil war ends, version 5.20: the first rebels get the next free number
  Object.assign(args, { truce: ['share', E('NC()')] });
  const crisis = { THEIRS: [GR, P], OTHERS: [GR, BG] };
  const before = { truce: `Soc.civilWar(G.player);`, riftShare: `G.so[G.player].rift={k:2,v:50,up:5,h:M.countries[G.player].cap,said:1};`, tapYield: `Pol.sanction(G.player,${GR});`, swayYes: `Pol.sanction(G.player,${GR});Pol.addInfluence(${GR},G.player,60);`, guard: `Plant.list().push({c:${GR},t:G.player,n:'Test Party',m:2,s:0,heat:0});`, loan, loanSell: `Loan.list().length=0;`+loan, secretOut: `Secret.add({a:${GR},b:${BG},A:[{k:'money',v:1,y:0}],B:[]},99,G.day+900);`, unionVote: `G.dip.blocs.push({id:900,name:'T',kind:'union',members:[G.player,${GR}],lv:1,made:G.day});`, callJoin: `declareWar(${GR},${BG});`, callAid: `declareWar(${GR},${BG});`, joinSanc: `Pol.sanction(${GR},${BG});`, closeLand: `Pass.grant(${GR},G.player,null);Pass.grant(G.player,${GR},null);`, oldBorders: war, giveUp: war, seeTerms: war, swapNow: both, ceaseYes: war, brokerYes: war, yieldLead: war, terms: war, tableYes: both, tableAsk: both, tableNo: both };
  for (const k of E('Object.keys(DEED)')) {
    setG(deserialize(s0)); afterLoad(); let err = '';
    try {
      if (before[k]) E(before[k]); let a = args[k] || []; if (a.includes('CL')) { E(`G.dip.claims.length||G.dip.claims.push({id:99,c:G.player,t:${BG},step:4,prog:0,support:0,regions:[]})`); const c = E('G.dip.claims[0]'); if (k === 'claimPath') c.step = 4; a = a.map(x => (x === 'CL' ? c.id : x)); }
      // an incident that they caused, or that we caused
      const inc = (a0, v) => E(`Incident.make(${a0},${v},'border','a test',true).id`); if (a.includes('INC')) a = a.map(x => (x === 'INC' ? inc(GR, P) : x)); if (a.includes('OURS')) a = [inc(P, GR)];
      a = a.map(x => (crisis[x] ? E(`Crisis.start(${crisis[x]},[{k:'money',v:1,y:0}]).id`) : x));
      const was = serialize(), x = JSON.parse(JSON.stringify(E('deed')(k, ...a).deed)); E('deed')(...x)(); if (serialize() === was && !['guide', 'noGuide', 'seeTerms', 'terms', 'crush', 'dealOpen', 'warAsk', 'crisisWait', 'want', 'dangerGo'].includes(k)) err = 'nothing changed'; if (L.badNumbers(E('G')).length) err = 'bad numbers';
    } catch (e) { err = e.stack.split('\n').slice(0, 3).join(' '); }
    ok(!err, `${k} ${err}`);
  }
})();
