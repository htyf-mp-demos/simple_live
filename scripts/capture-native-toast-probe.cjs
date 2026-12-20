/* Read-only diagnostic-case observer. A screenshot is accepted only when
 * runID/index are unchanged before and after capture; no UI calls or VM. */
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const [cachePath, output] = process.argv.slice(2);
if (!output || fs.existsSync(output)) throw Error('Choose a fresh report');
const report = { scope: 'Owned AB simulator Toast fixture; stable case snapshots only', cases: [], rejected: [] };
const observed = new Set();
let pendingKey, stableSince;
const started = Date.now();
function write() { fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n'); }
const interval = setInterval(() => {
  if (Date.now() - started > 150000 || report.cases.length === 6) { clearInterval(interval); report.finished = true; write(); return; }
  if (!fs.existsSync(cachePath)) return;
  let before;
  try { before = JSON.parse(fs.readFileSync(cachePath)); } catch { return; }
  if (!before.runID || observed.has(`${before.runID}:${before.index}`)) return;
  if (JSON.stringify(before.root) !== JSON.stringify([0, 0, 402, 874]) || before.ratio !== 3) {
    report.error = 'Mismatched viewport/origin'; clearInterval(interval); write(); return;
  }
  const key = `${before.runID}:${before.index}`;
  if(pendingKey!==key){pendingKey=key;stableSince=Date.now();return;}
  if(Date.now()-stableSince<500)return;
  if (!/^toast-probe[1-5]$/.test(before.revision)) throw Error('Unknown owned fixture');
  const prefix = path.resolve(path.dirname(output), `${before.revision}-${before.name}`);
  const png = prefix + '.png';
  try {
    cp.execFileSync('xcrun', ['simctl', 'io', 'AB4E10C5-F32B-4620-8EC1-91BE45468080', 'screenshot', png], { stdio: 'ignore', timeout: 8000 });
    const after = JSON.parse(fs.readFileSync(cachePath));
    if (after.runID !== before.runID || after.index !== before.index) {
      report.rejected.push({ before, after, png, reason: 'Case changed during capture' }); write(); return;
    }
    observed.add(key);
    fs.writeFileSync(prefix + '.json', JSON.stringify(before, null, 2) + '\n');
    report.cases.push({ ...before, png, meta: prefix + '.json' }); write();
  } catch (error) { report.error = error.message; write(); }
}, 100);
write();
