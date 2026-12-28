// Shared by the tests that need no screen. It reads the list of game files from index.html,
// so a new game file is found by itself, and it gives a real fail code.
const fs = require('fs'), path = require('path'), vm = require('vm');

// files that draw the screen: the rules must run without them
const SCREEN = /^(flags|look|marks|render|icons|ui\d*|guide|signs|start)\.js$/;
const scripts = dir => [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const files = dir => scripts(dir).filter(f => !SCREEN.test(f));

// every line that says FAIL, CRASH or ERR, or counts errors, makes the script end with code 1
const say = console.log.bind(console);
console.log = (...a) => {
  const t = a.map(String).join(' ');
  if (/^\s*(FAIL|CRASH|ERR)\b/.test(t) || /^errors [1-9]/.test(t)) process.exitCode = 1;
  say(...a);
};
process.on('unhandledRejection', e => { say('CRASH', e && e.stack || e); process.exit(1); });

// a number from 0 to 1 made from a seed, the same as seedShare() in politics.js.
// The live game takes its 2025 culprit from Math.random, the new one from the seed: with this both take the same.
const share = s => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0; s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0; return ((s ^ (s >>> 15)) >>> 0) / 4294967296; };

// Loads a game folder into this process. After it, all names of the game can be used directly (G, M, tickDay ...).
// cards: which answer a card gets: 'first', 'last' or 'none'
const seen = { cards: [], notes: [], errors: [], cardErrors: [] };
const opt = { cards: 'first' };
async function boot(dir, o = {}) {
  Object.assign(opt, o);
  global.window = {}; global.atob = s => Buffer.from(s, 'base64').toString('binary'); global.btoa = s => Buffer.from(s, 'binary').toString('base64');
  global.UI = { notify(t, k, h) { seen.notes.push([typeof G !== 'undefined' && G ? G.day : 0, t]); }, autoPause() { }, onLog() { }, refreshSaveState() { }, render() { }, dialog() { }, closeDialog() { }, gameOver() { },
    eventCard(ev) { seen.cards.push(ev.title); if (opt.cards === 'none') return; const l = ev.options, b = opt.cards === 'last' ? l[l.length - 1] : l[0]; try { b.fn(); } catch (e) { seen.cardErrors.push(ev.title + ': ' + e.message); } } };
  global.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
  global.esc = s => String(s); global.pct = x => Math.round(x * 100) + '%'; global.fmt = n => String(Math.round(n)); global.flag = () => '';   // small helpers of ui.js that dialogs in the rule files use
  global.fetch = async u => ({ ok: true, text: async () => fs.readFileSync(path.join(dir, u), 'utf8'), json: async () => JSON.parse(fs.readFileSync(path.join(dir, u), 'utf8')) });
  console.error = (...a) => seen.errors.push(a.map(x => x && x.stack ? x.stack.split('\n').slice(0, 3).join(' ') : String(x)).join(' '));
  let src = files(dir).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  if (!/seed0/.test(src)) src = src.replace('seed: 2026,', 'seed: globalThis.SEED ?? 2026,');   // the live game of December 2026 starts every game with the same number
  vm.runInThisContext(src + '\n;globalThis.setG=g=>{G=g};globalThis.getG=()=>G;');
  await vm.runInThisContext('loadMap()'); await vm.runInThisContext('loadWorld()');
}
// starts a game with a fixed seed, in the live game too
function start(a3, seed = 2026, diff = 'normal') {
  const r = Math.random; Math.random = () => share(seed); globalThis.SEED = seed; seen.cards.length = seen.notes.length = 0;
  try { vm.runInThisContext(`newGame(${JSON.stringify(a3)}, ${JSON.stringify(diff)}, ${seed})`); } finally { Math.random = r; }
}
// all numbers that are not finite, with their place in the state
function badNumbers(o, max = 20) {
  const bad = [], done = new Set();
  const walk = (v, p) => {
    if (bad.length >= max) return;
    if (typeof v === 'number') { if (!Number.isFinite(v)) bad.push(p); return; }
    if (!v || typeof v !== 'object' || done.has(v)) return; done.add(v);
    if (ArrayBuffer.isView(v)) { for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) { bad.push(p + '[' + i + ']'); return; } return; }
    if (v instanceof Map) { for (const [k, x] of v) walk(x, p + '.' + k); return; }
    for (const k in v) walk(v[k], p + '.' + k);
  };
  walk(o, 'G'); return bad;
}
// do the lists of hexes by country agree with the map? They are kept from day to day, so nobody may sort or change them
function listsRight() {
  for (const key of ['ctrl', 'owner']) {
    const L = landLists(key), n = M.countries.length, l = Array.from({ length: n }, () => []); for (const h of M.playable) if (l[G[key][h]]) l[G[key][h]].push(h);
    for (let c = 0; c < n; c++) if (l[c].length !== L.l[c].length || l[c].some((h, i) => h !== L.l[c][i])) return false;
    if (key === 'ctrl') for (let c = 0; c < n; c++) { const b = borderHexes(L, c), r = l[c].filter(h => { for (let k = 0; k < 6; k++) { const j = M.nb[h * 6 + k]; if (j >= 0 && G.ctrl[j] !== c) return true; } return false; }); if (b.length !== r.length || r.some((h, i) => h !== b[i])) return false; }
  }
  return true;
}
module.exports = { listsRight, scripts, files, boot, start, seen, opt, share, badNumbers };
