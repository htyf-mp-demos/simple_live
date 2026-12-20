import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const udid = '4D0D795C-3C06-4265-B9C1-B7A836CAE851';
const bundleId = 'com.dagouzhi.app.hongtangyun.ios.pro';
const configUrl = 'http://127.0.0.1:18766/app.json';

/** Operates only on this project's dedicated simulator; never targets `booted`. */
function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 30000 });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(result.stderr || result.stdout || `${command} failed`);
  return result.stdout.trim();
}

try {
  const response = await fetch(configUrl, {
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Preview config HTTP ${response.status}`);
  const config = await response.json();
  const built = JSON.parse(
    fs.readFileSync(path.join(root, 'dist-ios/app.json'), 'utf8'),
  );
  if (
    config.appid !== 'plugin_live' ||
    config.appUrlConfig !== configUrl ||
    config.version !== built.version
  ) {
    throw new Error(
      'Port 18766 is not serving the current Simple Live build. Restage the preview; leave any unrelated server unchanged.',
    );
  }
  const devices = JSON.parse(
    run('xcrun', ['simctl', 'list', 'devices', 'available', '-j']),
  );
  const device = Object.values(devices.devices)
    .flat()
    .find(value => value.udid === udid);
  if (!device?.isAvailable)
    throw new Error(`Dedicated simulator ${udid} is unavailable`);
  if (device.state !== 'Booted') run('xcrun', ['simctl', 'boot', udid]);
  run('xcrun', ['simctl', 'get_app_container', udid, bundleId, 'app']);
  if (!process.argv.includes('--check')) {
    run('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', udid]);
    run('xcrun', [
      'simctl',
      'openurl',
      udid,
      `htyf://mp?data=${encodeURIComponent(JSON.stringify(config))}`,
    ]);
  }
  console.log(
    JSON.stringify(
      {
        udid,
        name: device.name,
        version: config.version,
        configUrl,
        status: 'launch requested; verify the rendered UI separately',
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
