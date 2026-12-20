import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const AdmZip = require('adm-zip');
const outputDirectory = path.join(root, 'dist-ios');

/** CLI can return zero and ZIP a partial folder after Repack compilation errors. */
function verify(output) {
  if (/Compilation failed|ERROR in|compiled with \d+ errors/i.test(output)) throw new Error('iOS compilation failed; partial package rejected');
  const config = JSON.parse(fs.readFileSync(path.join(outputDirectory, 'app.json'), 'utf8'));
  const zip = new AdmZip(path.join(outputDirectory, 'dist.dgz'));
  const name = `${config.appid}_v${config.version.replaceAll('.', '_')}.bundle`;
  const entry = zip.getEntry(name);
  if (!entry || entry.getData().length < 100) throw new Error('iOS package is missing its business bundle');
  const inner = JSON.parse(zip.readAsText('app.json'));
  if (inner.appid !== config.appid || inner.version !== config.version) throw new Error('iOS package metadata mismatch');
  console.log(`Verified iOS package ${config.appid} ${config.version}`);
}

try {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/run-ios-cli.mjs'), ...process.argv.slice(2)], {
    cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  process.stdout.write(result.stdout || ''); process.stderr.write(result.stderr || '');
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`iOS build exited ${result.status}`);
  verify((result.stdout || '') + (result.stderr || ''));
} catch (error) { console.error(error.message); process.exitCode = 1; }
