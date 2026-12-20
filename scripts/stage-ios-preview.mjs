import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Copy an already-built iOS package for loopback-only simulator use; does not publish. */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(
  fs.readFileSync(path.join(root, 'dist-ios/app.json'), 'utf8'),
);
if (config.appid !== 'plugin_live' || config.type !== 'app')
  throw new Error('Unexpected target identity');
Object.assign(config, {
  appUrlConfig: 'http://127.0.0.1:18766/app.json',
  zipUrl: 'http://127.0.0.1:18766/dist.dgz',
});
const preview = path.join(root, '.htyf-migration/preview');
fs.mkdirSync(preview, { recursive: true });
fs.copyFileSync(
  path.join(root, 'dist-ios/dist.dgz'),
  path.join(preview, 'dist.dgz'),
);
fs.writeFileSync(
  path.join(preview, 'app.json'),
  JSON.stringify(config, null, 2) + '\n',
);
console.log(`Staged Simple Live ${config.version} at ${config.appUrlConfig}`);
