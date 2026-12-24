// Speed: the average game day of two versions, played in turns on the same machine.
// node tests/speed.js FOLDER [FOLDER_BEFORE] [limit]   Without a second folder it only reports.
// With one: FAIL when the day costs more than limit (1 = as much as before).
const { spawnSync } = require('child_process');
if (process.argv[2] === '--one') {
  const { boot, start } = require('./lib.js'), [, , , dir, a3, seed] = process.argv;
  (async () => {
    await boot(dir, { cards: 'last' }); start(a3, +seed); for (let d = 0; d < 60; d++) tickDay();
    const all = [], t0 = process.cpuUsage(); for (let d = 0; d < 670; d++) { const t = process.hrtime.bigint(); tickDay(); all.push(Number(process.hrtime.bigint() - t) / 1e6); }
    const u = process.cpuUsage(t0); all.sort((a, b) => a - b);
    console.log(JSON.stringify({ day: (u.user + u.system) / 1000 / 670, median: all[335], p95: all[636], max: all[669] }));
  })();
} else {
  require('./lib.js');
  const [, , a, b, limit = 1] = process.argv, G = [['TUR', 7], ['TUR', 991], ['DEU', 7]], sum = {};
  for (const [c, s] of G) for (const d of b ? [b, a] : [a]) {
    const r = JSON.parse(spawnSync(process.execPath, [__filename, '--one', d, c, s], { encoding: 'utf8' }).stdout.trim().split('\n').pop());
    const S = sum[d] = sum[d] || { day: 0, median: 0, p95: 0, max: 0 }; for (const k in S) S[k] += r[k] / G.length;
  }
  const f = d => `${sum[d].day.toFixed(1)} ms of work a day (median ${sum[d].median.toFixed(1)}, slow day ${sum[d].p95.toFixed(1)}, slowest ${sum[d].max.toFixed(0)})`;
  if (b) console.log('before: ' + f(b)); console.log('now:    ' + f(a));
  if (b) { const q = sum[a].day / sum[b].day; console.log(`${q <= +limit ? 'PASS' : 'FAIL'} a day costs ${Math.round(q * 100)}% of before (limit ${Math.round(limit * 100)}%)`); }
}
